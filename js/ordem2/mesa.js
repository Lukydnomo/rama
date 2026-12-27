/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · a mesa (v9.0)
   ---------------------------------------------------------------------
   O estado compartilhado de uma campanha (CAMPANHA_ORDEM2, uma linha) e
   a porta ÚNICA de toda ação: aplicar(estado, fichas, op, papel, rolar).
   O servidor (backend/Ordem2.gs) roda esta mesma função com o rolador
   dele; a ficha sem campanha roda aqui, com um estado local guardado no
   próprio bloco (`ordem2.local`).

     missão e cena     renovação de relações por missão; fim de cena
     pedidos           testes pedidos pelo Mestre e as respostas
     testes            um teste fica "aguardando" enquanto há escolhas
                       pós-rolagem (Análise, Prontidão, Olhar Infalível,
                       Mentoria, os três somados); só ao confirmar o efeito
                       é aplicado e o resultado final é registrado
     ajudas            quem ajudou quem, com passos, Mentoria e relação
     investigação      pontos de interesse com descrição pública, pistas
                       por perícia/limiar e nota privada; Investigar,
                       Observar, Examinar, Interagir, Recapitular e
                       Compartilhar (v9.4: um fluxo só)
     combate           fases configuráveis (Geral → Distância → Corpo a
                       corpo; quatro onde o encontro manda), declarar,
                       rolar, aplicar a fase de uma vez (simultaneidade).
                       v9.4: o conflito simplificado do Alpha não inicia
                       ações novas

   `fichas`: { personagemId: { nome, bloco } } — só as que a operação
   toca (fichasDaOperacao). O retorno diz quais blocos mudaram.
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function M() { return global.RAMAOrdem2Motor; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { return R().inteiro(v, a, b, p); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }

  var VERSAO = 1;
  var CENAS = ["livre", "investigacao", "combate", "acao", "furtividade", "perseguicao", "ambientacao", "interludio", "hiato"];
  var MAX_TESTES = 40, MAX_REGISTRO = 200, MAX_ROLAGENS = 60;

  /* Quem pode o quê. */
  var OPS_DO_MESTRE = ["configurar", "novaMissao", "novaCena", "pedirTeste", "fecharPedido", "dano", "curar", "pavor", "condicao", "corrigir",
    "iniciarCombate", "adicionarNpc", "removerParticipante", "configurarFases", "aplicarFase", "proximaRodada", "encerrarCombate",
    "ponto", "removerPonto", "revelarPonto", "resolverSolicitacao", "darPista", "conflitoAlpha", "temporarios", "estendido"];
  var OPS_DO_PERSONAGEM = ["teste", "resolverTeste", "usarHabilidade", "ajudar", "invocarRelacao", "investigar", "recapitular", "compartilhar",
    "declarar", "cancelarDeclaracao", "acaoLivre", "gastar", "redirecionar", "configurarParticipante", "equipar", "recarregar", "usarItem", "soltar", "testeEstendido", "prontidaoNpc"];
  /* As do Mestre que não tocam ficha nenhuma. */
  var OPS_SEM_FICHA = ["configurar", "pedirTeste", "fecharPedido", "ponto", "removerPonto", "revelarPonto", "resolverSolicitacao", "configurarFases", "adicionarNpc", "removerParticipante"];
  /* Configurações com `rev` (um estado velho não sobrescreve). */
  var OPS_COM_REV = ["configurar", "ponto", "removerPonto", "configurarFases"];

  /* Extensão (v9.1): js/ordem2/procedimentos.js registra operações e
     ganchos aqui — a porta continua uma só. */
  var GANCHOS = { normalizar: [], vista: [], pistaBloqueada: [], novaCena: [], fimDeRodadaCombate: [], inicioDeRodadaCombate: [], validarDeclaracao: [], passosDeclaracao: [], aoFinalizar: [], aoDano: [], aoAtaque: [] };
  function gancho(nome, fn) { if (GANCHOS[nome]) GANCHOS[nome].push(fn); }
  function registrarOperacao(nome, fn, o) {
    var x = o || {};
    OPERACOES[nome] = fn;
    (x.mestre ? OPS_DO_MESTRE : OPS_DO_PERSONAGEM).push(nome);
    if (x.semFicha) OPS_SEM_FICHA.push(nome);
    if (x.rev) OPS_COM_REV.push(nome);
  }

  /* `ambientacao` (ou um perfil antigo, que vira a ambientação dele). A
     regra é uma só (v9.4): `regras`/`versaoRegras`. */
  function estadoVazio(ambientacao) {
    return {
      versao: VERSAO,
      regras: K().REGRAS.id, versaoRegras: K().REGRAS.versao,
      ambientacao: K().ambientacaoValida(ambientacao),
      migracao: null,
      missao: { numero: 1, nome: "" },
      cena: { numero: 1, nome: "", tipo: "livre" },
      combate: combateVazio(),
      investigacao: { pontos: [], descobertas: {}, travas: { recapitular: false, compartilhar: false }, solicitacoes: [] },
      pedidos: [], ajudas: [], testes: [], estendidos: [], reservasGrupo: [],
      rolagens: [], registro: [], privado: [],
    };
  }
  function combateVazio() {
    return { id: "", ativo: false, rodada: 0, ordemFases: K().ORDEM_FASES_PADRAO.slice(), fase: 0, etapa: "declarar", participantes: [], declaracoes: [], agiu: {}, antecipados: [], corpoNaRodada: {}, corpoAnterior: {}, atacaramNaCena: {}, miras: [], fintas: [], presos: [], zonas: {} };
  }
  /* Mira vale na rodada seguinte; finta, até o fim da próxima rodada. */
  function marcasDeRodada(v) {
    return lista(v).map(function (x) { var o = obj(x); return { a: texto(o.a, 80), b: texto(o.b, 80), de: inteiro(o.de, 0, 100000), ate: inteiro(o.ate, 0, 100000) }; }).filter(function (x) { return x.a && x.b; }).slice(-30);
  }

  /* Também é a MIGRAÇÃO da mesa (v9.4), repetível: o `perfil` antigo vira
     legado (`migracao.de`), a ambientação fica; o que estava em curso
     (testes aguardando escolhas, declarações já roladas) segue com a
     montagem congelada e aparece ao Mestre como pendência. */
  function normalizar(bruto) {
    var b = obj(bruto);
    var legada = !(Number(b.versaoRegras) >= K().REGRAS.versao);
    var de = K().PERFIS_REGRAS[b.perfil] ? b.perfil : "";
    var v = estadoVazio(K().AMBIENTACOES[b.ambientacao] ? b.ambientacao : (de || "contemporaneo"));
    var mi = obj(b.missao), ce = obj(b.cena);
    v.missao = { numero: inteiro(mi.numero, 1, 100000, 1), nome: texto(mi.nome, 120) };
    v.cena = { numero: inteiro(ce.numero, 1, 100000, 1), nome: texto(ce.nome, 120), tipo: CENAS.indexOf(ce.tipo) >= 0 ? ce.tipo : "livre" };
    var c = obj(b.combate), cv = combateVazio();
    cv.id = texto(c.id, 80);
    cv.ativo = c.ativo === true;
    cv.rodada = inteiro(c.rodada, 0, 100000);
    var fases = lista(c.ordemFases).filter(function (f, i, t) { return K().FASES[f] && t.indexOf(f) === i; });
    cv.ordemFases = fases.length ? fases : K().ORDEM_FASES_PADRAO.slice();
    cv.fase = inteiro(c.fase, 0, cv.ordemFases.length);
    cv.etapa = c.etapa === "rolada" ? "rolada" : "declarar";
    cv.participantes = lista(c.participantes).map(normalizarParticipante).filter(Boolean).slice(0, 30);
    cv.declaracoes = lista(c.declaracoes).map(function (d) { return copiar(obj(d)); }).filter(function (d) { return d.id && d.ator; }).slice(0, 60);
    cv.agiu = obj(copiar(c.agiu)); cv.antecipados = lista(c.antecipados).map(String).slice(0, 30);
    cv.corpoNaRodada = obj(copiar(c.corpoNaRodada)); cv.corpoAnterior = obj(copiar(c.corpoAnterior)); cv.atacaramNaCena = obj(copiar(c.atacaramNaCena));
    cv.miras = marcasDeRodada(c.miras); cv.fintas = marcasDeRodada(c.fintas);
    cv.presos = lista(c.presos).map(function (x) { var o = obj(x); return { vitima: texto(o.vitima, 80), por: texto(o.por, 80) }; }).filter(function (x) { return x.vitima && x.por; }).slice(0, 20);
    Object.keys(obj(c.zonas)).slice(0, 30).forEach(function (k) { cv.zonas[texto(k, 80)] = inteiro(c.zonas[k], 1, 3, 1); });
    v.combate = cv;
    var inv = obj(b.investigacao);
    v.investigacao.pontos = lista(inv.pontos).map(normalizarPontoV91).slice(0, 80);
    Object.keys(obj(inv.descobertas)).forEach(function (pid) {
      v.investigacao.descobertas[texto(pid, 80)] = lista(inv.descobertas[pid]).map(function (x) { var o = obj(x); var d = { id: texto(o.id, 80) || id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80), critico: o.critico === true };
        /* O documento ligado, a ferramenta e os conjuntos do rádio. */
        if (o.documentoId) d.documentoId = texto(o.documentoId, 80);
        if (o.ferramenta) d.ferramenta = texto(o.ferramenta, 30);
        if (Array.isArray(o.conjuntos)) d.conjuntos = o.conjuntos.map(function (c) { return texto(c, 120); }).slice(0, 30);
        if (o.sucesso !== undefined) d.sucesso = o.sucesso === true;
        return d; }).slice(-120);
    });
    var tr = obj(inv.travas);
    v.investigacao.travas = { recapitular: tr.recapitular === true, compartilhar: tr.compartilhar === true };
    v.investigacao.solicitacoes = lista(inv.solicitacoes).map(function (s) { return copiar(obj(s)); }).filter(function (s) { return s.id; }).slice(-40);
    v.pedidos = lista(b.pedidos).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id; }).slice(-30);
    v.ajudas = lista(b.ajudas).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id; }).slice(-30);
    v.testes = lista(b.testes).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id && p.quem; }).slice(-MAX_TESTES);
    v.estendidos = lista(b.estendidos).map(normalizarEstendido).filter(Boolean).slice(-12);
    v.reservasGrupo = lista(b.reservasGrupo).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || id(), faces: R().faces(o.faces, 6), fonte: texto(o.fonte, 80) }; }).slice(0, 12);
    v.rolagens = lista(b.rolagens).map(function (p) { return copiar(obj(p)); }).slice(-MAX_ROLAGENS);
    v.registro = lista(b.registro).map(function (r) { var o = obj(r); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-MAX_REGISTRO);
    v.privado = lista(b.privado).map(function (r) { var o = obj(r); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-MAX_REGISTRO);
    GANCHOS.normalizar.forEach(function (fn) { fn(v, b); });
    var mg = obj(b.migracao);
    if (legada) {
      var pend = [];
      var ag = v.testes.filter(function (t) { return t.estado === "aguardando"; }).length;
      if (ag) pend.push(ag + " teste(s) aguardando escolhas: resolvem com a regra da montagem.");
      if (v.combate.ativo && v.combate.declaracoes.length) pend.push("Combate em andamento (rodada " + v.combate.rodada + "): as ações já declaradas seguem como foram montadas; as novas usam as regras unificadas.");
      v.migracao = { versao: K().REGRAS.versao, de: de, quando: new Date().toISOString(), pendencias: pend, visto: false };
    } else v.migracao = b.migracao ? { versao: R().inteiro(mg.versao, 0, 99), de: texto(mg.de, 40), quando: texto(mg.quando, 40), pendencias: lista(mg.pendencias).map(function (t) { return texto(t, 300); }).slice(0, 10), visto: mg.visto === true } : null;
    return v;
  }

  /* Teste estendido (Gamma p. 50): pontos até a meta, três falhas perdem.
     Em grupo, pontos e falhas são de todos; aberto, cada perícia vale uma
     vez (testando ou ajudando). */
  function normalizarEstendido(x) {
    var o = obj(x);
    if (!o.id) return null;
    return {
      id: texto(o.id, 80), nome: texto(o.nome, 120) || "Teste estendido", pericia: texto(o.pericia, 60), atributo: K().ATRIBUTOS[o.atributo] ? o.atributo : "",
      dt: inteiro(o.dt, 0, 40, 10), meta: inteiro(o.meta, 1, 999, 20), limite: inteiro(o.limite, 1, 20, 3), aberto: o.aberto === true, banal: o.banal === true,
      quem: lista(o.quem).map(String).slice(0, 12), pontos: inteiro(o.pontos, 0, 9999), falhas: inteiro(o.falhas, 0, 99),
      usadas: lista(o.usadas).map(function (u) { return texto(u, 60); }).slice(0, 60),
      estado: ["aberto", "vencido", "perdido", "encerrado"].indexOf(o.estado) >= 0 ? o.estado : "aberto",
      historico: lista(o.historico).map(function (h) { return texto(h, 300); }).slice(-30),
    };
  }

  function normalizarPonto(x) {
    var p = obj(x);
    return {
      id: texto(p.id, 80) || id(), nome: texto(p.nome, 120) || "Ponto de interesse", descricao: texto(p.descricao, 2000), revelado: p.revelado !== false,
      pistas: lista(p.pistas).map(function (q) {
        var o = obj(q);
        var pericias = lista(o.pericias).map(function (k) { return texto(k, 60).toLowerCase(); }).filter(Boolean);
        if (!pericias.length && o.pericia) pericias = [texto(o.pericia, 60).toLowerCase()];
        return { id: texto(o.id, 80) || id(), pericias: pericias.slice(0, 4), dt: inteiro(o.dt, 0, 40, 6), texto: texto(o.texto, 1200) };
      }).slice(0, 30),
      contextual: texto(p.contextual, 4000), notaPrivada: texto(p.notaPrivada, 2000),
    };
  }
  /* O que as ferramentas da Ordo Realitas leem num ponto. */
  function normalizarLeituras(x) {
    var v = {};
    K().ORDEM_FERRAMENTAS.filter(function (k) { return k !== "laser" && k !== "compendium"; }).forEach(function (k) {
      var o = obj(obj(x)[k]), c = { texto: texto(o.texto, 1200) };
      if (k === "laboratorio" && o.sequencia) c.sequencia = inteiro(o.sequencia, 4, 6, 4);
      if (k === "radio") {
        c.falsos = lista(o.falsos).map(function (t) { return texto(t, 120); }).filter(Boolean).slice(0, 12);
        c.conjuntos = lista(o.conjuntos).map(function (t) { return texto(t, 120); }).filter(function (t) { return t && c.falsos.indexOf(t) < 0; }).slice(0, 18);
      }
      if (c.texto || c.sequencia || (c.conjuntos && c.conjuntos.length)) v[k] = c;
    });
    return v;
  }
  /* Os desafios, a leitura das ferramentas e o documento da campanha ligado
     a cada pista (pelo id: renomear não desfaz a ligação).
     Um ponto de missão pronta que o Mestre tinha editado fica como dele, sem
     as leituras da missão. Se uma pista dependia de condição que não existe
     mais, ele volta oculto: quem decide revelar é o Mestre. */
  function normalizarPontoV91(x) {
    var p = obj(x);
    var n = normalizarPonto(p);
    n.desafios = lista(p.desafios).map(function (d) { return texto(d, 80); }).filter(Boolean).slice(0, 8);
    n.ferramentas = p.origem === "pacote" ? {} : normalizarLeituras(p.ferramentas);
    n.pistas.forEach(function (q, i) {
      var o = obj(lista(p.pistas)[i]);
      q.documentoId = texto(o.documentoId, 80);
      if (o.restricao || o.dtSe || lista(o.requer).length || lista(o.jogadores).length) n.revelado = false;
    });
    return n;
  }

  function normalizarParticipante(x) {
    var p = obj(x);
    if (!p.id) return null;
    var tipo = p.tipo === "npc" ? "npc" : "pc";
    var v = { id: texto(p.id, 80), tipo: tipo, personagemId: tipo === "pc" ? texto(p.personagemId, 80) : "", nome: texto(p.nome, 120) || "?", oculto: p.oculto === true, esquivaAuto: p.esquivaAuto === true,
      /* Gastar armadura é escolha de quem joga (os pontos não voltam no
         playtest); o NPC usa sempre que tiver. */
      armaduraAuto: tipo === "npc" ? p.armaduraAuto !== false : p.armaduraAuto === true };
    if (tipo === "npc") {
      v.bloco = R().normalizar(p.bloco);
      v.ataques = lista(p.ataques).map(function (a) { return R().normalizarItem(Object.assign({ tipo: "arma" }, obj(a))); }).slice(0, 6);
      v.notas = texto(p.notas, 1200);
      /* v9.1: ameaça de origem, RD (null = não impressa), especiais com
         motor, quando chega (ondas) e a quem está agarrando. */
      v.ameaca = texto(p.ameaca, 60);
      v.rd = p.rd === null || p.rd === undefined || p.rd === "" ? null : inteiro(p.rd, 0, 99, 0);
      v.especiais = lista(p.especiais).map(function (x) { var o = obj(x); return o.id && o.motor ? { id: texto(o.id, 40), nome: texto(o.nome, 80), motor: copiar(obj(o.motor)), fase: texto(o.fase, 20), dano: o.dano === null || o.dano === undefined ? null : inteiro(o.dano, -10, 50, 0) } : null; }).filter(Boolean).slice(0, 8);
      v.chegaEm = inteiro(p.chegaEm, 0, 100000, 0);
      v.onda = inteiro(p.onda, 0, 999, 0);
      v.aoDestruir = lista(p.aoDestruir).map(function (s) { return texto(s, 60); }).filter(Boolean).slice(0, 6);
      v.objeto = p.objeto === true;
      /* Objeto do Gamma (p. 69): a DT do ataque; 0 = em curto acerta sempre. */
      if (p.dtAtaque !== undefined && p.dtAtaque !== null && p.dtAtaque !== "") v.dtAtaque = inteiro(p.dtAtaque, 0, 40, 7);
    }
    return v;
  }

  /* ---------------------------------------------------------------
     UTILITÁRIOS
     --------------------------------------------------------------- */
  function agora() { return new Date().toISOString(); }
  function log(e, t, privado) { (privado ? e.privado : e.registro).push({ quando: agora(), texto: String(t).slice(0, 400) }); }
  function chaveDaMissao(e, local) { return local ? "l" + local : "m" + e.missao.numero; }
  function nomeDe(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }
  function bloco(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  /* Sem as que o servidor não conseguiu ler (ver aplicar). */
  function legiveis(fichas) { return Object.keys(fichas).filter(function (pid) { return !Object.getOwnPropertyDescriptor(fichas, pid).get; }); }

  function participante(e, idP) { return e.combate.participantes.filter(function (p) { return p.id === idP; })[0] || null; }
  function participanteDoPersonagem(e, pid) { return e.combate.participantes.filter(function (p) { return p.personagemId === pid; })[0] || null; }
  /* O bloco de um participante (ficha do PC ou o do NPC). */
  function blocoDoAtor(e, fichas, p) { return p ? (p.tipo === "pc" ? bloco(fichas, p.personagemId) : p.bloco) : null; }
  function foraDeCombate(b) { return !b || b.estado.morto || b.estado.colapso || b.estado.inconsciente || M().pontos(b, "pv") <= 0 && !b.estado.morteLenta; }

  /* A permissão de agir por um personagem: o Mestre, ou quem pode. */
  function podeAgir(papel, pid) { return !!papel.mestre || lista(papel.pode).indexOf(pid) >= 0; }

  function registrarRolagem(e, quem, nome, m, res, saida) {
    var r = { id: id(), quem: quem, nome: nome, rotulo: m.rotulo, dados: res.dados.map(function (d) { return { faces: d.faces, valor: d.valor, anulado: d.anulado, somado: d.somado, fonte: d.fonte }; }), pavor: res.pavor, total: res.total, dt: res.dt, ra: res.ra, rb: res.rb, critico: res.critico, falhaCritica: res.falhaCritica, sucesso: res.sucesso, quando: agora() };
    e.rolagens.push(r); e.rolagens = e.rolagens.slice(-MAX_ROLAGENS);
    if (saida) saida.rolagens.push(r);
    return r;
  }
  function descreverResultado(res) {
    var faces = res.dados.map(function (d) { return (d.anulado ? "~" : "") + d.valor + (d.somado ? "" : "*"); }).join(", ");
    var s = "[" + faces + "]" + (res.pavor ? " pavor " + res.pavor.valor : "") + " = " + res.total + (res.dt !== null && res.dt !== undefined ? " vs DT " + res.dt : "");
    if (res.critico) s += " · CRÍTICO";
    else if (res.falhaCritica) s += " · FALHA CRÍTICA";
    else if (res.sucesso === true) s += " · sucesso";
    else if (res.sucesso === false) s += " · falha";
    return s;
  }

  /* ---------------------------------------------------------------
     FICHAS QUE UMA OPERAÇÃO TOCA
     --------------------------------------------------------------- */
  /* Quase toda operação pode tocar outra ficha (Prontidão de um aliado,
     ajuda, relação, fase de combate): carrega as da campanha. As
     configurações do Mestre não tocam ficha nenhuma. */
  function fichasDaOperacao(e, op, todos) {
    var o = obj(op);
    if (OPS_SEM_FICHA.indexOf(o.tipo) >= 0) return [];
    return lista(todos).map(String);
  }

  /* ---------------------------------------------------------------
     A PORTA
     --------------------------------------------------------------- */
  /* Começar, avançar e encerrar partem do que a tela mostrava (`de`): se
     outra tela já fez isso, a ação não passa para o que veio depois. O mesmo
     vale para o que se grava inteiro: a cena e uma entrada da biblioteca. */
  function versaoNaBiblioteca(e, id) {
    var r = lista(obj(e.paranormal).biblioteca).filter(function (x) { return x.id === id; })[0];
    return r ? r.versao : 0;
  }
  function versaoDoPreparado(e, que, id) {
    var r = lista(obj(obj(e.proc).preparados)[que === "encontro" ? "encontros" : "efeitos"]).filter(function (x) { return x.id === id; })[0];
    return r ? r.versao : 0;
  }
  var PARTIDAS = {
    novaMissao: function (e) { return e.missao.numero; },
    novaCena: function (e) { return e.cena.numero; },
    iniciarCombate: function (e) { return e.combate.ativo; },
    aplicarFase: function (e) { return [e.combate.rodada, e.combate.fase, e.combate.etapa].join(); },
    configurarCena: function (e) { var p = obj(e.proc); return lista(p.presentes).join(); },
    preparadoSalvar: function (e, o) { return versaoDoPreparado(e, o.que, obj(o.dado).id); },
    preparadoRemover: function (e, o) { return versaoDoPreparado(e, o.que, o.id); },
    /* Começar, mudar de etapa ou chamar uma onda partem da etapa e das ondas à vista. */
    encontro: function (e) { var x = obj(obj(e.proc).encontro); return [x.ativo === true, x.etapa || "", x.etapaInicio || 0, lista(obj(x.ondas).geradas).length].join(); },
    ritualSalvar: function (e, o) { return versaoNaBiblioteca(e, obj(o.ritual).id); },
    ritualRemover: function (e, o) { return versaoNaBiblioteca(e, o.id); },
  };
  /* Qual combate está aberto ("": nenhum). Encerrar é o que se via: o de antes
     não encerra o que começou depois, nem com os mesmos participantes, e o fim
     da cena não leva um que ela não mostrava. O gravado antes de haver `id` diz
     só "combate". */
  function qualCombate(e) { return e.combate.ativo ? e.combate.id || "combate" : ""; }
  function outroCombate(e, o) {
    if (o.combate === undefined || (o.tipo !== "encerrarCombate" && o.tipo !== "novaCena")) return false;
    var agora = qualCombate(e);
    return agora !== String(o.combate) && (!!agora || o.tipo === "encerrarCombate");
  }
  function daqui(e, op) {
    return Object.assign(PARTIDAS[op.tipo] ? { de: String(PARTIDAS[op.tipo](e, op)) } : {}, op.tipo === "encerrarCombate" || op.tipo === "novaCena" ? { combate: qualCombate(e) } : {}, op);
  }

  function aplicar(e, fichas, op, papel, rolar, opcoes) {
    var o = obj(op);
    var ctx = Object.assign({ local: 0 }, obj(opcoes));
    var saida = { ok: true, eventos: [], rolagens: [], tocadas: [], resultado: {} };
    var antes = {}, faltou = "";
    Object.keys(fichas).forEach(function (pid) { antes[pid] = JSON.stringify(fichas[pid].bloco); });
    if (OPS_DO_MESTRE.indexOf(o.tipo) < 0 && OPS_DO_PERSONAGEM.indexOf(o.tipo) < 0) return { ok: false, motivo: "Operação desconhecida." };
    if (OPS_DO_MESTRE.indexOf(o.tipo) >= 0 && !papel.mestre) return { ok: false, motivo: "Só o Mestre pode fazer isso." };
    if (o.de !== undefined && PARTIDAS[o.tipo] && String(PARTIDAS[o.tipo](e, o)) !== String(o.de) || outroCombate(e, o)) return { ok: false, conflito: true, motivo: "A mesa já seguiu em outra tela." };
    var fn = OPERACOES[o.tipo];
    saida.documentos = [];
    /* `ilegiveis`: as que são da mesa e o servidor não conseguiu ler. A ação que
       precisa de uma delas para ali, sem valer para as outras. */
    lista(ctx.ilegiveis).forEach(function (pid) { Object.defineProperty(fichas, pid, { enumerable: true, configurable: true, get: function () { faltou = pid; throw new Error("Ficha ilegível."); } }); });
    var r;
    try { r = ctx.parou && obj(obj(ctx.inicio).pedido).tipo && !ctx.inicio.pedido.relacao ? retomarUso(e, fichas, o, papel, rolar, saida, ctx, fn) : fn(e, fichas, o, papel, rolar, saida, ctx); }
    catch (erro) { if (!faltou) throw erro; }
    finally { lista(ctx.ilegiveis).forEach(function (pid) { delete fichas[pid]; }); }
    if (faltou) return { ok: false, ilegivel: faltou };
    if (r && r.ok === false) return r;
    Object.keys(fichas).forEach(function (pid) { if (JSON.stringify(fichas[pid].bloco) !== antes[pid]) saida.tocadas.push(pid); });
    e.testes = e.testes.slice(-MAX_TESTES);
    e.registro = e.registro.slice(-MAX_REGISTRO);
    e.privado = e.privado.slice(-MAX_REGISTRO);
    return saida;
  }
  function ev(saida, t, privado) { saida.eventos.push({ texto: String(t), privado: !!privado }); }
  function evs(saida, lista_) { lista(lista_).forEach(function (x) { saida.eventos.push(x); }); }

  /* ---------------------------------------------------------------
     MISSÃO, CENA, CONFIGURAÇÃO
     --------------------------------------------------------------- */
  var OPERACOES = {};
  /* v9.4: só a ambientação. Um pedido de uma aba antiga com `perfil` não
     muda regra nenhuma (as regras são uma só). Trocar a ambientação não
     mexe em dados, habilidades, combate, pistas nem resultados. */
  OPERACOES.configurar = function (e, f, o, p, rolar, s) {
    if (o.ambientacao && K().AMBIENTACOES[o.ambientacao] && o.ambientacao !== e.ambientacao) {
      e.ambientacao = o.ambientacao;
      log(e, "Ambientação da campanha: " + K().AMBIENTACOES[e.ambientacao].nome + " (as regras são as mesmas).");
    }
    if (o.migracaoVista && e.migracao) e.migracao.visto = true;
    ev(s, "Configuração salva.");
  };
  OPERACOES.novaMissao = function (e, f, o, p, rolar, s) {
    Object.keys(f).forEach(function (pid) { M().fimDeMissao(f[pid].bloco).forEach(function (x) { ev(s, f[pid].nome + ": " + x.texto); }); });
    e.missao = { numero: e.missao.numero + 1, nome: texto(o.nome, 120) };
    log(e, "Missão " + e.missao.numero + (e.missao.nome ? " — " + e.missao.nome : "") + ": as relações podem ser invocadas de novo.");
    ev(s, "Nova missão: os usos de relação foram renovados.");
  };
  OPERACOES.novaCena = function (e, fichas, o, p, rolar, s) {
    Object.keys(fichas).forEach(function (pid) {
      var b = fichas[pid].bloco;
      M().fimDeCena(b).forEach(function (x) { s.eventos.push({ texto: fichas[pid].nome + ": " + x.texto, privado: false }); });
      /* Interlúdio e hiato encerram o que dura até lá (Gamma p. 56). */
      if (o.cenaTipo === "interludio" || o.cenaTipo === "hiato") {
        var ce = b.estado.condicoes.filter(function (c) { return c.expira === "interludio"; });
        if (ce.length) { b.estado.condicoes = b.estado.condicoes.filter(function (c) { return c.expira !== "interludio"; }); s.eventos.push({ texto: fichas[pid].nome + ": " + ce.map(function (c) { return K().CONDICOES[c.id].nome; }).join(", ") + " termina.", privado: false }); }
      }
    });
    e.estendidos = lista(e.estendidos).filter(function (x) { return x.estado === "aberto" && o.manterEstendidos === true; });
    e.combate = combateVazio();
    e.cena = { numero: e.cena.numero + 1, nome: texto(o.nome, 120), tipo: CENAS.indexOf(o.cenaTipo) >= 0 ? o.cenaTipo : "livre" };
    e.investigacao.travas = { recapitular: false, compartilhar: false };
    e.ajudas = []; e.reservasGrupo = [];
    e.pedidos.forEach(function (x) { x.aberto = false; });
    GANCHOS.novaCena.forEach(function (fn) { fn(e, fichas, o, s); });
    Object.keys(fichas).forEach(function (pid) {
      M().inicioDeCena(fichas[pid].bloco).forEach(function (x) { s.eventos.push({ texto: fichas[pid].nome + ": " + x.texto, privado: false }); });
    });
    log(e, "Cena " + e.cena.numero + (e.cena.nome ? " — " + e.cena.nome : "") + ".");
  };
  OPERACOES.pedirTeste = function (e, fichas, o, p, rolar, s) {
    var alvos = lista(o.alvos).map(String).slice(0, 12);
    if (!alvos.length) return { ok: false, motivo: "Escolha quem testa." };
    var pedido = { id: id(), rotulo: texto(o.rotulo, 120) || "Teste", atributo: K().ATRIBUTOS[o.atributo] ? o.atributo : "", pericia: texto(o.pericia, 40), dt: o.dt === null || o.dt === "" || o.dt === undefined ? null : inteiro(o.dt, 0, 40, 10), banal: o.banal === true, oculto: o.oculto === true, alvos: alvos, respostas: {}, aberto: true };
    e.pedidos.push(pedido);
    log(e, "O Mestre pede " + pedido.rotulo + (pedido.dt !== null && !pedido.oculto ? " (DT " + pedido.dt + ")" : "") + ".");
    s.resultado.pedido = pedido.id;
  };
  OPERACOES.fecharPedido = function (e, f, o) { e.pedidos.forEach(function (x) { if (x.id === o.id) x.aberto = false; }); };

  /* ---------------------------------------------------------------
     RECURSOS, PAVOR, CONDIÇÕES, CORREÇÕES (Mestre)
     --------------------------------------------------------------- */
  function alvoDoMestre(e, fichas, o) {
    if (o.personagem && bloco(fichas, o.personagem)) return { b: bloco(fichas, o.personagem), nome: nomeDe(fichas, o.personagem), pid: o.personagem };
    var pa = participante(e, o.participante);
    if (pa) return { b: blocoDoAtor(e, fichas, pa), nome: pa.nome, pid: pa.personagemId, participante: pa };
    return null;
  }
  OPERACOES.dano = function (e, fichas, o, p, rolar, s, ctx) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var evd = M().aplicarDano(a.b, { valor: o.valor, tipo: o.danoTipo, naoLetal: o.naoLetal === true, externo: o.externo !== false, armadura: o.armadura === true, tipoDano: texto(o.tipoDano, 20), deFogo: o.deFogo === true });
    evd.forEach(function (x) { ev(s, a.nome + ": " + x.texto); });
    log(e, a.nome + ": " + evd.map(function (x) { return x.texto; }).join(" "));
    /* v9.4: o Mestre pode dizer quem causou (isenções da cena, efeitos de autor). */
    var autor = o.ator ? participante(e, o.ator) : null;
    var vitima = o.participante ? participante(e, o.participante) : participanteDoPersonagem(e, o.personagem);
    if (autor && Number(o.valor) > 0) GANCHOS.aoDano.forEach(function (fn) { fn(e, fichas, vitima, a.b, { valor: Number(o.valor), ator: autor.id }, s); });
  };
  OPERACOES.curar = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var n = M().curar(a.b, o.recurso === "pd" ? "pd" : "pv", o.valor);
    ev(s, a.nome + " recupera " + n + " " + (o.recurso === "pd" ? "PD" : "PV") + ".");
    log(e, a.nome + " recupera " + n + " " + (o.recurso === "pd" ? "PD" : "PV") + ".");
  };
  OPERACOES.pavor = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    if (o.acao === "remover") { a.b.estado.pavor = 0; ev(s, a.nome + ": sem pavor."); }
    else if (o.acao === "definir") { a.b.estado.pavor = o.faces ? R().faces(o.faces, 6) : 0; ev(s, a.nome + ": pavor d" + a.b.estado.pavor + " (ajuste do Mestre)."); }
    else M().darPavor(a.b).forEach(function (x) { ev(s, a.nome + ": " + x.texto); });
    log(e, s.eventos.map(function (x) { return x.texto; }).join(" "));
  };
  OPERACOES.condicao = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var c = String(o.chave || "");
    var nome = R().NOMES_CONDICAO[c];
    if (["caido", "inconsciente", "moribundo", "morto", "perdeAcao"].indexOf(c) >= 0) a.b.estado[c] = c === "perdeAcao" ? (o.valor ? 2 : 0) : o.valor === true;
    else if (!K().CONDICOES[c]) return { ok: false, motivo: "Condição desconhecida." };
    else if (o.valor) {
      var r = R().darCondicao(a.b, c, { atributo: o.atributo, expira: o.expira, rodadas: o.rodadas, dano: o.dano, tipoDano: o.tipoDano, fonte: texto(o.fonte, 80) || "Mestre" });
      if (!r.ok) return r;
      nome = R().NOMES_CONDICAO[r.id] + (o.atributo && K().ATRIBUTOS[o.atributo] ? " (" + K().ATRIBUTOS[o.atributo].nome + ")" : "");
    } else if (!R().tirarCondicao(a.b, c, o.atributo)) return { ok: false, motivo: a.nome + " não está com essa condição." };
    if (c === "agarrado" && !o.valor && a.participante) e.combate.presos = e.combate.presos.filter(function (x) { return x.vitima !== a.participante.id; });
    ev(s, a.nome + ": " + nome + (o.valor ? " ✓" : " removido") + ".");
    log(e, s.eventos[0].texto);
  };
  /* Pontos temporários (Gamma p. 107): o Mestre dá; somam aos que há. */
  OPERACOES.temporarios = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var k = o.recurso === "pd" ? "pdTemp" : "pvTemp";
    a.b.recursos[k] = o.definir === true ? inteiro(o.valor, 0, 999) : Math.min(999, a.b.recursos[k] + inteiro(o.valor, 0, 999));
    ev(s, a.nome + ": " + a.b.recursos[k] + " " + (o.recurso === "pd" ? "PD" : "PV") + " temporário(s).");
    log(e, s.eventos[0].texto);
  };
  /* O Mestre corrige uma consequência grave (fica no histórico). */
  OPERACOES.corrigir = function (e, fichas, o, p, rolar, s) {
    var b = bloco(fichas, o.personagem);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    var nome = nomeDe(fichas, o.personagem), t = "";
    if (o.alvo === "lesao") { var l = b.estado.lesoes.filter(function (x) { return x.id === o.id; })[0]; if (!l) return { ok: false, motivo: "Lesão não encontrada." }; if (o.curar === true) l.curado = true; else b.estado.lesoes = b.estado.lesoes.filter(function (x) { return x.id !== o.id; }); t = "lesão " + (o.curar === true ? "curada" : "removida") + ": " + l.nome; }
    else if (o.alvo === "trauma") { var tr = b.estado.traumas.filter(function (x) { return x.id === o.id; })[0]; if (!tr) return { ok: false, motivo: "Trauma não encontrado." }; tr.curado = o.curar !== false; if (o.curar === "remover") b.estado.traumas = b.estado.traumas.filter(function (x) { return x.id !== o.id; }); t = "trauma " + (tr.curado ? "curado" : "reaberto") + ": " + tr.nome; }
    else if (o.alvo === "contadores") { b.estado.testesLesao = 0; b.estado.testesTrauma = 0; t = "contadores de lesão e trauma zerados"; }
    else if (o.alvo === "vida") { b.estado.morto = false; b.estado.colapso = false; b.estado.morteLenta = false; t = "morte/colapso desfeitos"; }
    else if (o.alvo === "pendente") { b.estado.pendentes = b.estado.pendentes.filter(function (x) { return x.id !== o.id; }); t = "teste pendente descartado"; }
    else return { ok: false, motivo: "Correção desconhecida." };
    M().registrar(b, "correcao", "Correção do Mestre: " + t + ".");
    b.historico[b.historico.length - 1].corrigido = true;
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, R().pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, R().pdMax(b));
    ev(s, nome + ": " + t + ".");
    log(e, nome + ": correção do Mestre — " + t + ".");
  };

  /* ---------------------------------------------------------------
     TESTES
     --------------------------------------------------------------- */
  function ajudasPara(e, pid) { return e.ajudas.filter(function (a) { return a.alvo === pid && !a.consumida; }); }

  OPERACOES.teste = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || "");
    var b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (b.estado.morto || b.estado.colapso) return { ok: false, motivo: "Este personagem está fora de jogo." };
    var pedido = copiar(obj(o.pedido));
    var cx = obj(o.contexto);
    /* Teste pendente (lesão/trauma): o motor diz o teste. */
    if (cx.pendente) {
      var pend = b.estado.pendentes.filter(function (x) { return x.id === cx.pendente; })[0];
      if (!pend) return { ok: false, motivo: "Esse teste pendente não existe mais." };
      var base = M().pedidoDoPendente(b, pend);
      pedido = Object.assign(base, { usar: pedido.usar, passos: pedido.passos, alvoDosPassos: pedido.alvoDosPassos, bonus: base.bonus.concat(lista(pedido.bonus)) });
    }
    if (cx.pedido) {
      var pe = e.pedidos.filter(function (x) { return x.id === cx.pedido; })[0];
      if (!pe || !pe.aberto) return { ok: false, motivo: "O pedido foi encerrado." };
      if (pe.alvos.indexOf(pid) < 0) return { ok: false, motivo: "O pedido não é para este personagem." };
      if (pe.respostas[pid]) return { ok: false, motivo: "Já respondido." };
      pedido.rotulo = pe.rotulo; if (pe.dt !== null) pedido.dt = pe.dt;
      pedido.banal = pe.banal === true;
      if (!pedido.atributo && pe.atributo) pedido.atributo = pe.atributo;
      if (!pedido.pericia && pe.pericia) pedido.pericia = pe.pericia;
    }
    /* Ajudas declaradas para este personagem: passos e bônus. */
    var ajudas = ajudasPara(e, pid);
    pedido.passos = lista(pedido.passos);
    pedido.bonus = lista(pedido.bonus);
    ajudas.forEach(function (a) {
      if (a.passos) pedido.passos.push({ alvo: a.alvoPasso || "pericia", n: a.passos, fonte: "Ajuda de " + a.nomeAjudante });
      if (a.bonusRelacao) pedido.bonus.push({ faces: a.bonusRelacao, fonte: "Relação (ajuda de " + a.nomeAjudante + ")" });
    });
    /* Reserva de grupo (Plano Estratégico). */
    var grupo = lista(obj(pedido.usar).grupo).filter(function (gid) { return e.reservasGrupo.some(function (r) { return r.id === gid; }); });
    grupo.forEach(function (gid) { var r = e.reservasGrupo.filter(function (x) { return x.id === gid; })[0]; pedido.bonus.push({ faces: r.faces, fonte: r.fonte }); });
    var mt = M().montar(b, pedido, { permitir20: false });
    if (!mt.ok) return mt;
    var m = mt.montagem;
    /* O custo da habilidade que pede o teste sai junto: sem saldo para os
       dois, nada é gasto nem rolado. */
    var hab = inteiro(obj(cx.habilidade).pd, 0, 99, 0), falta = M().faltaPara(b, m.custos, hab);
    /* Refeita depois de parar no meio, a ficha que já gravou já pagou. */
    if (!jaGravou(ctx, pid)) {
      if (falta) return { ok: false, motivo: falta };
      M().pagarCustos(b, m.custos);
      if (hab) M().pagarCustos(b, { pd: hab });
    }
    e.reservasGrupo = e.reservasGrupo.filter(function (r) { return grupo.indexOf(r.id) < 0; });
    var rolagem = M().rolar(m, rolar);
    var t = { id: id(), quem: pid, nome: nomeDe(fichas, pid), montagem: m, rolagem: rolagem, pos: { ajustes: [], trocas: [], soma: [] }, usos: {}, contexto: hab ? Object.assign(copiar(cx), { habilidadePaga: true }) : copiar(cx), ajudas: ajudas.map(function (a) { return a.id; }), estado: "aguardando", quando: agora(), rodada: e.combate.ativo ? e.combate.rodada : null, aguardar: o.aguardar === true };
    ajudas.forEach(function (a) { a.consumida = true; });
    t.resultado = M().resolver(m, rolagem, t.pos);
    e.testes.push(t);
    s.resultado.teste = t.id;
    var opcoes = opcoesPos(e, fichas, t, papel);
    if (!opcoes.algum || o.confirmar === true) return finalizar(e, fichas, t, papel, rolar, s, ctx);
    s.resultado.aguardando = true;
    s.resultado.opcoes = opcoes;
    ev(s, t.nome + " · " + m.rotulo + ": " + descreverResultado(t.resultado) + " — escolhas pós-rolagem abertas.");
  };

  /* O que ainda pode mudar o teste antes de valer. */
  function opcoesPos(e, fichas, t, papel) {
    var b = bloco(fichas, t.quem);
    var o = { analise: 0, prontidao: [], olhar: false, social: null, mentoria: null, escolherSoma: false, algum: false };
    if (!b) return o;
    R().habilidadesDoTipo(b, "analise").forEach(function (h) { o.analise += h.estado.marcadores; });
    o.analise -= t.pos.ajustes.reduce(function (s, a) { return s + Math.abs(Number(a.delta) || 0); }, 0);
    o.analise = Math.max(0, o.analise);
    var faces = t.resultado.dados.map(function (d) { return d.valor; });
    var rerrolavel = faces.some(function (v) { return v !== 1; });
    /* Prontidão (Beta): a própria ou de outro ser em alcance curto. */
    legiveis(fichas).forEach(function (pid) {
      var bx = fichas[pid].bloco;
      R().habilidadesDoTipo(bx, "prontidao").forEach(function (h) {
        var chave = "rodada:prontidao:" + h.id;
        var usadoNoTeste = t.usos["prontidao:" + pid];
        var usadoNaRodada = t.rodada !== null && bx.estado.usos[chave] === t.rodada;
        if (!usadoNoTeste && !usadoNaRodada && M().pontos(bx, "pd") >= R().motorDe(h, bx).pd && rerrolavel) o.prontidao.push({ por: pid, nome: fichas[pid].nome, pd: R().motorDe(h, bx).pd, proprio: pid === t.quem });
      });
    });
    if (t.montagem.examinar && !t.usos.olhar) R().habilidadesDoTipo(b, "rerrolarExaminar").forEach(function (h) { if (M().pontos(b, "pd") >= R().motorDe(h, b).pd) o.olhar = { pd: R().motorDe(h, b).pd }; });
    /* Óculos escuros: uma vez por cena, um dado de um teste social. */
    if (t.montagem.social && !t.usos.social) lista(b.itens).forEach(function (i) { if (!o.social && i.efeitos.indexOf("rerrolarSocial") >= 0 && R().itemAtivo(b, i) && !b.estado.usos["cena:" + i.id]) o.social = { item: i.id, nome: i.nome }; });
    t.ajudas.forEach(function (aid) { var a = e.ajudas.filter(function (x) { return x.id === aid; })[0]; if (a && a.mentoria && !t.usos.mentoria) o.mentoria = { valor: a.mentoria, nome: a.nomeAjudante }; });
    var vivos = t.resultado.dados.filter(function (d) { return !d.anulado; }).length;
    o.escolherSoma = vivos > M().MAX_DADOS_SOMADOS;
    /* A Prontidão de um ALIADO só segura o teste quando quem rolou pediu
       para esperar reações, ou em combate (a fase espera o Mestre). */
    var esperaAliados = t.aguardar === true || !!(t.contexto && t.contexto.combate);
    var prontidaoQueSegura = o.prontidao.filter(function (x) { return x.proprio || esperaAliados; });
    o.algum = o.analise > 0 || prontidaoQueSegura.length > 0 || !!o.olhar || !!o.social || !!o.mentoria || o.escolherSoma;
    return o;
  }

  OPERACOES.resolverTeste = function (e, fichas, o, papel, rolar, s, ctx) {
    var t = e.testes.filter(function (x) { return x.id === o.testeId; })[0];
    if (!t) return { ok: false, motivo: "Teste não encontrado." };
    if (t.estado !== "aguardando") return { ok: false, motivo: "Este teste já valeu." };
    var b = bloco(fichas, t.quem);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    var donoDoTeste = podeAgir(papel, t.quem);
    if (!donoDoTeste && (o.mentoria || Array.isArray(o.soma) || o.confirmar)) return { ok: false, motivo: "Só quem rolou (ou o Mestre) decide a soma, a Mentoria e quando o teste vale." };
    /* Análise ±1 (Beta): só quem rolou. */
    if (lista(o.ajustes).length) {
      if (!donoDoTeste) return { ok: false, motivo: "Só quem rolou usa Análise." };
      var disp = opcoesPos(e, fichas, t, papel).analise;
      var pedidos = lista(o.ajustes).map(function (a) { return { indice: inteiro(a.indice, 0, 3), delta: Number(a.delta) > 0 ? 1 : -1 }; });
      if (pedidos.length > disp) return { ok: false, motivo: "Marcadores de análise insuficientes (" + disp + ")." };
      t.pos.ajustes = t.pos.ajustes.concat(pedidos);
    }
    /* Rolar de novo um dado: Prontidão (de quem a tem) ou Olhar Infalível. */
    if (o.rerrolar) {
      var rr = obj(o.rerrolar), i = inteiro(rr.indice, 0, 3);
      if (i >= t.montagem.dados.length) return { ok: false, motivo: "Dado inválido." };
      var atual = M().resolver(t.montagem, t.rolagem, t.pos).dados[i].valor;
      if (rr.fonte === "olhar") {
        if (!donoDoTeste) return { ok: false, motivo: "Só quem rolou usa Olhar Infalível." };
        var ho = R().habilidadesDoTipo(b, "rerrolarExaminar")[0];
        if (!ho || !t.montagem.examinar || t.usos.olhar) return { ok: false, motivo: "Olhar Infalível não se aplica aqui." };
        var c1 = M().pagarCustos(b, { pd: R().motorDe(ho, b).pd }); if (!c1.ok) return c1;
        t.usos.olhar = true;
      } else if (rr.fonte === "social") {
        var os = donoDoTeste ? opcoesPos(e, fichas, t, papel).social : null;
        if (!os) return { ok: false, motivo: "Nenhum item permite isso agora." };
        b.estado.usos["cena:" + os.item] = true;
        t.usos.social = os.nome;
      } else {
        var por = String(rr.por || t.quem);
        if (!podeAgir(papel, por)) return { ok: false, motivo: "Você não conduz quem tem a Prontidão." };
        var bp = bloco(fichas, por);
        var hp = bp ? R().habilidadesDoTipo(bp, "prontidao")[0] : null;
        if (!hp) return { ok: false, motivo: "Sem Prontidão." };
        if (atual === 1) return { ok: false, motivo: "Prontidão não rola de novo um dado que deu 1." };
        if (t.usos["prontidao:" + por] || (t.rodada !== null && bp.estado.usos["rodada:prontidao:" + hp.id] === t.rodada)) return { ok: false, motivo: "Prontidão já foi usada nesta rodada." };
        if (por !== t.quem && rr.alcanceCurto !== true) return { ok: false, motivo: "Confirme que o ser está em alcance curto." };
        var c2 = M().pagarCustos(bp, { pd: R().motorDe(hp, bp).pd }); if (!c2.ok) return c2;
        t.usos["prontidao:" + por] = true;
        if (t.rodada !== null) bp.estado.usos["rodada:prontidao:" + hp.id] = t.rodada;
      }
      var novo = rolar(t.montagem.dados[i].faces), fonteR = rr.fonte === "olhar" ? "Olhar Infalível" : rr.fonte === "social" ? t.usos.social : "Prontidão";
      t.pos.trocas.push({ indice: i, valor: novo, fonte: fonteR });
      ev(s, t.nome + ": " + fonteR + " — o dado " + (i + 1) + " sai de " + atual + " para " + novo + ".");
    }
    /* Mentoria: troca um dado pela RA de quem ajudou. */
    if (o.mentoria) {
      var op = opcoesPos(e, fichas, t, papel).mentoria;
      if (!op) return { ok: false, motivo: "Sem Mentoria disponível." };
      var im = inteiro(obj(o.mentoria).indice, 0, 3);
      t.pos.trocas.push({ indice: im, valor: Math.min(op.valor, t.montagem.dados[im].faces), fonte: "Mentoria de " + op.nome });
      t.usos.mentoria = true;
    }
    if (Array.isArray(o.soma)) t.pos.soma = o.soma.map(Number).slice(0, 3);
    t.resultado = M().resolver(t.montagem, t.rolagem, t.pos);
    if (o.confirmar) return finalizar(e, fichas, t, papel, rolar, s, ctx);
    s.resultado.teste = t.id;
    s.resultado.aguardando = true;
    s.resultado.opcoes = opcoesPos(e, fichas, t, papel);
  };

  /* O teste VALE: custos de marcador, Ímpeto, pavor e o efeito. */
  function finalizar(e, fichas, t, papel, rolar, s, ctx) {
    var b = bloco(fichas, t.quem);
    var res = t.resultado = M().resolver(t.montagem, t.rolagem, t.pos);
    /* Marcadores de Análise gastos. */
    var gastos = t.pos.ajustes.length;
    R().habilidadesDoTipo(b, "analise").forEach(function (h) { var tira = Math.min(h.estado.marcadores, gastos); h.estado.marcadores -= tira; gastos -= tira; });
    t.estado = "final";
    registrarRolagem(e, t.quem, t.nome, t.montagem, res, s);
    var linha = t.nome + " · " + t.montagem.rotulo + (t.montagem.atributoTrocado ? " (com " + K().ATRIBUTOS[t.montagem.atributo].nome + ")" : "") + ": " + descreverResultado(res);
    ev(s, linha);
    log(e, linha);
    M().aposTeste(b, t.montagem, res).forEach(function (x) { ev(s, t.nome + ": " + x.texto); });
    var cx = obj(t.contexto);
    if (cx.pendente) {
      var rp = M().resolverPendente(b, cx.pendente, res, rolar, e.combate.ativo ? e.combate.rodada : null);
      if (!rp.ok) return rp;
      if (rp.tabela) ev(s, t.nome + ": d20 na tabela → " + rp.tabela.rolagens.join(" e ") + (rp.tabela.bonus ? " +" + rp.tabela.bonus : "") + ".");
      rp.eventos.forEach(function (x) { ev(s, t.nome + ": " + x.texto); log(e, t.nome + ": " + x.texto); });
    }
    if (cx.pedido) {
      var pe = e.pedidos.filter(function (x) { return x.id === cx.pedido; })[0];
      if (pe) pe.respostas[t.quem] = { total: res.total, sucesso: res.sucesso, critico: res.critico, falhaCritica: res.falhaCritica, teste: t.id };
    }
    /* Mentor (veterano em diante): PD quando a pessoa ajudada passa. */
    if (res.sucesso && !t.montagem.banal) lista(t.ajudas).forEach(function (aid) {
      var a = e.ajudas.filter(function (x) { return x.id === aid; })[0], bm = a && a.recupera ? bloco(fichas, a.ajudante) : null;
      if (bm) { var nr = M().curar(bm, "pd", a.recupera); if (nr) ev(s, a.nomeAjudante + " · Mentor: recupera " + nr + " PD."); }
    });
    if (cx.estendido) concluirEstendido(e, fichas, t, res, s);
    if (cx.investigacao) concluirExaminar(e, fichas, t, res, s);
    if (cx.solicitacao) concluirSolicitacao(e, t, res, s);
    if (cx.proc) GANCHOS.aoFinalizar.forEach(function (fn) { fn(e, fichas, t, res, s, rolar, ctx); });
    if (cx.habilidade) concluirHabilidade(e, fichas, t, res, s, rolar, ctx);
    if (cx.combate) {
      var d = e.combate.declaracoes.filter(function (x) { return x.id === cx.combate; })[0];
      if (d) { d.teste = t.id; d.resultado = res; }
    }
    if (res.falhaCritica && cx.tabelaFalha !== false) ev(s, t.nome + ": falha crítica — o Mestre aplica a penalidade ou rola 1d8 na tabela (Gamma p. 52).");
    s.resultado.teste = t.id;
    s.resultado.final = true;
    s.resultado.resultado = res;
  }

  /* ---------------------------------------------------------------
     HABILIDADES
     --------------------------------------------------------------- */
  function habilidadeDaFicha(b, hid) { return lista(b.habilidades).filter(function (h) { return h.id === hid || h.ref === hid; })[0] || null; }

  OPERACOES.usarHabilidade = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var h = habilidadeDaFicha(b, o.habilidade);
    if (!h) return { ok: false, motivo: "Habilidade não encontrada." };
    var m = R().motorDe(h, b);
    if (!m) return { ok: false, motivo: "Esta habilidade não tem efeito automático: descreva e confirme com o Mestre." };
    var nome = nomeDe(fichas, pid);
    var f = HABILIDADES_ATIVAS[m.tipo];
    if (!f) return { ok: false, motivo: "Esta habilidade age sozinha (na hora certa) ou é narrativa." };
    return f(e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid);
  };

  /* Ações extras não se acumulam (Gamma p. 57). */
  var SO_UMA_EXTRA = "Só uma ação extra por rodada.";
  /* O que as habilidades de quem cura somam: { valor, partes: [{ fonte, valor }] }.
     Em PD entram só as que valem por efeito (a vocação Curandeiro, do Gamma):
     a Técnica Medicinal, do Alpha, diz "+1 PV por dado" e fica nos PV. O
     Curandeiro do Beta é outra coisa: um teste que cura a RA (curaPorTeste). */
  function curaExtraDe(b, dados, recurso) {
    var partes = R().habilidadesDoTipo(b, "curaExtra").map(function (h) {
      var m = R().motorDe(h, b), cat = K().HABILIDADES[h.ref], de = cat && K().FONTES[cat.fonte], cada = Number(m.valor) || 1;
      if (!m.porEfeito && recurso === "pd") return null;
      return { fonte: h.nome.replace(/ \(vocação\)$/, "") + (de ? " do " + de.curto.split(" ")[0] : ""), valor: cada * (m.porEfeito ? 1 : dados), porDado: m.porEfeito ? 0 : cada };
    }).filter(Boolean);
    return { valor: partes.reduce(function (x, p) { return x + p.valor; }, 0), partes: partes };
  }
  function textoDoBonus(p) { return p.fonte + (p.porDado ? ", +" + p.porDado + " por dado" : ""); }
  /* Os dados, cada bônus e o total de uma cura; e a rolagem dela, para o
     histórico. `n`: quanto a ficha recuperou (null: sem ficha, aplica-se à mão). */
  function contaDaCura(s, o) {
    var soma = o.dados.reduce(function (x, y) { return x + y; }, 0), total = soma + o.extra.valor;
    s.rolagens.push({ id: id(), quem: o.quem, nome: o.nome, rotulo: o.rotulo, dados: o.dados.map(function (v) { return { faces: o.faces, valor: v }; }), total: total, quando: agora(),
      cura: { recurso: o.recurso, para: o.para, partes: o.extra.partes, recuperou: o.n } });
    return o.dados.length + "d" + o.faces + " [" + o.dados.join(", ") + "]" + o.extra.partes.map(function (p) { return " + " + p.valor + " (" + textoDoBonus(p) + ")"; }).join("");
  }
  /* O que a ficha recuperou de fato. Refeita a ação, quem já tinha recebido
     fica como está, e vale o que foi anotado na primeira vez. */
  function jaGravou(ctx, pid) { return lista(obj(ctx).receberam).indexOf(pid) >= 0; }
  function curarUmaVez(b, pid, recurso, vale, s, ctx) {
    var ja = jaGravou(ctx, pid), antes = obj(obj(ctx.inicio).falta).recuperou;
    var n = !ja ? M().curar(b, recurso, vale) : typeof antes === "number" ? antes : vale;
    s.inicio = { falta: { recuperou: n } };
    return n;
  }
  function recuperou(n, total, recurso) { return " → recupera " + n + " " + recurso.toUpperCase() + (n < total ? " (de " + total + ": chegou ao máximo)" : ""); }
  /* Como o histórico da campanha mostra a cura. */
  function parcelasDaCura(r) {
    var c = r.cura, sigla = String(c.recurso).toUpperCase(), faces = lista(r.dados), soma = faces.reduce(function (x, d) { return x + d.valor; }, 0);
    return [{ rotulo: faces.length + "d" + (faces[0] || {}).faces, valor: soma, detalhe: faces.map(function (d) { return d.valor; }).join(" + ") }]
      .concat(lista(c.partes).map(function (p) { return { rotulo: textoDoBonus(p), valor: p.valor }; }),
        c.recuperou === null ? [{ rotulo: c.para + " recebe à mão, até o máximo (" + sigla + ")", valor: r.total, semSinal: true }]
          : [{ rotulo: c.para + " recuperou (" + sigla + ")" + (c.recuperou < r.total ? ", chegou ao máximo" : ""), valor: c.recuperou, semSinal: true, detalhe: c.recuperou ? "" : "nada" }]);
  }
  var HABILIDADES_ATIVAS = {
    sextoSentido: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      if (b.estado.usos["cena:" + h.id]) return { ok: false, motivo: h.nome + ": uma vez por cena." };
      if (M().pontos(b, "pd") < m.pd) return { ok: false, motivo: "PD insuficiente." };
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: { pericia: m.pericia || "intuicao", dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, contexto: { habilidade: { id: h.id, tipo: m.tipo, pd: m.pd, faces: m.faces } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    },
    analise: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var antes = h.estado.marcadores;
      h.estado.marcadores = Math.min(m.maximo, antes + m.ganho);
      ev(s, nome + " · " + h.nome + ": " + antes + " → " + h.estado.marcadores + " marcador(es) (máximo " + m.maximo + ").");
      log(e, s.eventos[s.eventos.length - 1].texto);
    },
    avaliacao: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var livres = m.maximo - h.estado.reserva.length;
      if (livres <= 0) return { ok: false, motivo: "Já tem " + m.maximo + " dados de " + h.nome + "." };
      var pg = M().pagarCustos(b, { pd: m.pd }); if (!pg.ok) return pg;
      var alvo = texto(o.alvo, 120) || "ser ou ambiente";
      for (var i = 0; i < Math.min(m.dados, livres); i++) h.estado.reserva.push({ id: id(), faces: m.faces, alvo: alvo });
      ev(s, nome + " · " + h.nome + " (" + m.pd + " PD): " + h.estado.reserva.length + " d" + m.faces + " para testes sobre " + alvo + ".");
      log(e, s.eventos[0].texto);
    },
    impeto: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var op = m.opcoes[inteiro(o.opcao, 0, 9)];
      if (!op || op.efeito === "dado") return { ok: false, motivo: "O dado do Ímpeto entra na hora do teste." };
      if (h.estado.espacos < op.custo) return { ok: false, motivo: "Faltam espaços de ímpeto." };
      if (op.soConflito && !e.combate.ativo && !o.conflito) return { ok: false, motivo: "Essa opção vale em cena de conflito." };
      h.estado.espacos -= op.custo;
      if (op.efeito === "passoAtributo") {
        if (!K().ATRIBUTOS[o.atributo]) return { ok: false, motivo: "Escolha o atributo." };
        b.efeitos.push({ id: id(), tipo: "passoAtributo", alvo: o.atributo, n: 1, faces: 0, expira: "cena", fonte: h.nome, d20: false });
        ev(s, nome + " · " + h.nome + ": " + K().ATRIBUTOS[o.atributo].nome + " +1 passo até o fim da cena.");
      } else if (op.efeito === "acaoExtra") {
        if (b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
        b.estado.acaoExtra = 1;
        ev(s, nome + " · " + h.nome + ": uma ação extra.");
      }
      log(e, s.eventos[0].texto);
    },
    acaoExtraPorPv: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      if (!e.combate.ativo && !o.conflito) return { ok: false, motivo: h.nome + " vale em cena de conflito." };
      var chave = "cena:" + h.id;
      if (b.estado.usos[chave]) return { ok: false, motivo: "Já usada nesta cena." };
      if (b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
      var pg = M().pagarCustos(b, { pv: m.pv }); if (!pg.ok) return pg;
      b.estado.usos[chave] = true; b.estado.acaoExtra = 1;
      ev(s, nome + " · " + h.nome + " (" + m.pv + " PV): uma ação extra.");
      log(e, s.eventos[0].texto);
    },
    rodadaAntecipada: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var c = e.combate;
      if (!c.ativo || c.rodada !== 0) return { ok: false, motivo: h.nome + " vale no início de um conflito (antes da 1ª rodada)." };
      var pa = participanteDoPersonagem(e, pid);
      if (!pa) return { ok: false, motivo: "Entre no combate primeiro." };
      if (c.antecipados.indexOf(pa.id) >= 0) return { ok: false, motivo: "Já antecipado." };
      var pg = M().pagarCustos(b, { pd: m.pd }); if (!pg.ok) return pg;
      c.antecipados.push(pa.id);
      ev(s, nome + " · " + h.nome + " (" + m.pd + " PD): age numa rodada antes dos demais.");
      log(e, s.eventos[0].texto);
    },
    consumiveis: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var it = lista(b.itens).filter(function (x) { return x.id === o.item; })[0];
      if (!it || !it.consumivel) return { ok: false, motivo: "Escolha o preparado." };
      if (it.quantidade !== null && it.quantidade <= 0) return { ok: false, motivo: it.nome + ": acabou." };
      var alvoPid = o.alvo ? String(o.alvo) : pid;
      if (!bloco(fichas, alvoPid)) return { ok: false, motivo: "Escolha um aliado desta mesa." };
      if (it.consumivel === "vespa") return { ok: false, motivo: "O pote de vespa é um ataque à distância: declare-o no combate (Sobrevivência, dano RA+1)." };
      if (it.consumivel !== "tonico" && it.consumivel !== "balsamo") return { ok: false, motivo: it.nome + " não é um preparado: use pelo inventário." };
      var u = novoUso(fichas, pid, alvoPid, it, it.quantidade !== null ? "unidade" : "");
      if (it.consumivel === "tonico") { u.efeito = "passo"; u.fim = "Físico +1 passo nesta cena."; }
      if (it.consumivel === "balsamo") { rolarCura(u, b, 2, 4, "pv", rolar); u.fim = alvoPid !== pid ? " (o alvo fica parado nesta rodada)" : ""; }
      usar(e, fichas, o, u, it, s, ctx);
    },
    curaPorTeste: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var alvo = String(o.alvo || pid);
      if (!bloco(fichas, alvo)) return { ok: false, motivo: "Escolha um aliado desta mesa." };
      var chave = "cena:" + h.id + ":" + alvo;
      if (b.estado.usos[chave] && !jaGravou(ctx, pid)) return { ok: false, motivo: h.nome + ": uma vez por cena em cada alvo." };
      var r = OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({ pericia: m.pericia, dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, {}), contexto: { habilidade: { id: h.id, tipo: m.tipo, alvo: alvo, pd: m.pd } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
      s.inicio = comecoDoUso(e, o, Object.assign({ nome: h.nome, para: nomeDe(fichas, alvo) }, obj(s.inicio).falta));
      return r;
    },
    reservaDeGrupo: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var per = lista(b.base.pericias).filter(function (p) { return p.chave === m.pericia && (!m.especializacao || p.especializacao === m.especializacao); })[0];
      if (!per) return { ok: false, motivo: "Falta a perícia " + m.pericia + (m.especializacao ? " (" + m.especializacao + ")" : "") + "." };
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: { pericia: per.id, dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, contexto: { habilidade: { id: h.id, tipo: m.tipo, pd: m.pd } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    },
    redirecionarAtaque: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      return OPERACOES.redirecionar(e, fichas, Object.assign({}, o, { quem: pid }), papel, rolar, s, ctx);
    },
  };

  /* Custos que vêm junto com o teste da habilidade. */
  function concluirHabilidade(e, fichas, t, res, s, rolar, ctx) {
    var hb = obj(t.contexto.habilidade);
    var b = bloco(fichas, t.quem);
    var h = habilidadeDaFicha(b, hb.id);
    if (!h) return;
    /* Um teste que já esperava escolhas antes desta regra ainda não pagou. */
    if (hb.pd && !t.contexto.habilidadePaga) M().pagarCustos(b, { pd: Math.min(hb.pd, M().pontos(b, "pd")) });
    if (hb.tipo === "sextoSentido") {
      b.estado.usos["cena:" + h.id] = true;
      if (res.sucesso) { b.estado.reservas.push({ id: id(), faces: R().faces(hb.faces, 10), fonte: h.nome, expira: "cena", alvo: "ou uma dica do Mestre" }); ev(s, t.nome + " · " + h.nome + ": o Mestre dá uma dica do perigo, ou fica 1d" + hb.faces + " para um teste até o fim da cena."); }
      else ev(s, t.nome + " · " + h.nome + ": nenhum pressentimento.");
    }
    if (hb.tipo === "curaPorTeste") {
      b.estado.usos["cena:" + h.id + ":" + hb.alvo] = true;
      if (res.sucesso) {
        var ba = bloco(fichas, hb.alvo);
        var extra = curaExtraDe(b, 1, "pv"), mh = R().motorDe(h, b);
        if (mh.perdeAcao && hb.alvo !== t.quem && aindaAqui(e, ctx)) { ba.estado.perdeAcao = e.combate.ativo ? 2 : 0; perderDeclaracao(e, hb.alvo, s, h.nome); }
        var n = curarUmaVez(ba, hb.alvo, "pv", res.ra + extra.valor, s, ctx);
        ev(s, t.nome + " · " + h.nome + ": " + (fichas[hb.alvo] ? fichas[hb.alvo].nome : "aliado") + " recupera " + n + " PV (RA " + res.ra + extra.partes.map(function (p) { return " + " + p.valor + " (" + p.fonte + ")"; }).join("") + ").");
      } else ev(s, t.nome + " · " + h.nome + ": não curou.");
    }
    if (hb.tipo === "reservaDeGrupo" && res.sucesso) {
      var n2 = 1 + Math.max(0, Math.floor((res.total - (t.montagem.dt || 7)) / 3));
      if (ctx.local) { for (var i = 0; i < n2; i++) b.estado.reservas.push({ id: id(), faces: 6, fonte: h.nome, expira: "cena", alvo: "" }); }
      else { for (var j = 0; j < n2; j++) e.reservasGrupo.push({ id: id(), faces: 6, fonte: h.nome + " de " + t.nome }); }
      ev(s, t.nome + " · " + h.nome + ": o grupo recebe " + n2 + "d6 para gastar em testes até o fim da cena.");
    }
    log(e, s.eventos[s.eventos.length - 1].texto);
  }

  /* Quem perde a ação nesta rodada perde a que já declarou e ainda não fez. */
  function perderDeclaracao(e, pid, s, fonte) {
    var pa = participanteDoPersonagem(e, pid);
    if (!pa) return;
    var d = e.combate.declaracoes.filter(function (x) { return x.ator === pa.id && x.rodada === e.combate.rodada && x.estado === "declarada"; })[0];
    if (d) { d.estado = "perdida"; ev(s, pa.nome + " fica parado(a) nesta rodada (" + fonte + ")."); }
  }

  /* ---------------------------------------------------------------
     TESTES ESTENDIDOS (Gamma p. 50)
     --------------------------------------------------------------- */
  OPERACOES.estendido = function (e, fichas, o, p, rolar, s) {
    if (o.acao === "criar") {
      var quem = lista(o.quem).map(String).filter(function (x) { return fichas[x]; });
      if (!quem.length) return { ok: false, motivo: "Escolha quem participa." };
      if (!o.aberto && !texto(o.pericia, 60)) return { ok: false, motivo: "Escolha a perícia (ou deixe o teste aberto)." };
      var n = normalizarEstendido({ id: id(), nome: o.nome, pericia: o.aberto ? "" : o.pericia, atributo: o.atributo, dt: o.dt, meta: o.meta, limite: o.limite, aberto: o.aberto === true, banal: o.banal === true, quem: quem });
      e.estendidos.push(n); e.estendidos = e.estendidos.slice(-12);
      log(e, "Teste estendido: " + n.nome + " (DT " + n.dt + ", meta " + n.meta + ").");
      ev(s, n.nome + ": meta " + n.meta + ", até " + n.limite + " falhas."); s.resultado.estendido = n.id;
      return;
    }
    var x = e.estendidos.filter(function (y) { return y.id === o.id; })[0];
    if (!x) return { ok: false, motivo: "Teste estendido não encontrado." };
    if (o.acao === "ajustar") { if (o.pontos !== undefined) x.pontos = inteiro(o.pontos, 0, 9999); if (o.falhas !== undefined) x.falhas = inteiro(o.falhas, 0, 99); if (o.estado === "aberto") x.estado = "aberto"; x.historico.push("Ajuste do Mestre."); }
    else if (o.acao === "encerrar") x.estado = "encerrado";
    else if (o.acao === "remover") e.estendidos = e.estendidos.filter(function (y) { return y !== x; });
    else return { ok: false, motivo: "Ação desconhecida." };
    ev(s, x.nome + ": " + (o.acao === "ajustar" ? x.pontos + "/" + x.meta + ", " + x.falhas + " falha(s)" : o.acao === "remover" ? "removido" : "encerrado") + ".");
  };
  OPERACOES.testeEstendido = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var x = lista(e.estendidos).filter(function (y) { return y.id === o.id; })[0];
    if (!x || x.estado !== "aberto") return { ok: false, motivo: "Este teste estendido já terminou." };
    if (x.quem.indexOf(pid) < 0) return { ok: false, motivo: "Você não está neste teste." };
    var pedido = copiar(obj(o.pedido)), per = R().pericia(b, x.aberto ? pedido.pericia : x.pericia);
    if (!per) return { ok: false, motivo: "Escolha a perícia." };
    var chave = R().chaveComEsp(per);
    if (x.aberto && x.usadas.indexOf(chave) >= 0) return { ok: false, motivo: R().nomeDaPericia(b, per) + " já foi usada neste teste." };
    pedido.pericia = per.id; pedido.dt = x.dt; pedido.tipo = "estendido"; pedido.banal = x.banal; pedido.rotulo = x.nome;
    if (!pedido.atributo && x.atributo) pedido.atributo = x.atributo;
    var r = OPERACOES.teste(e, fichas, { quem: pid, pedido: pedido, contexto: { estendido: x.id, jaqueta: o.jaqueta ? texto(o.jaqueta, 80) : "" }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    if (r && r.ok === false) return r;
    if (x.aberto) {
      x.usadas.push(chave);
      /* Ajudar também gasta a perícia de quem ajudou. */
      var t = e.testes[e.testes.length - 1];
      lista(t && t.ajudas).forEach(function (aid) { var a = e.ajudas.filter(function (y) { return y.id === aid; })[0]; if (a && x.usadas.indexOf(a.pericia) < 0) x.usadas.push(a.pericia); });
    }
    return r;
  };
  function concluirEstendido(e, fichas, t, res, s) {
    var x = lista(e.estendidos).filter(function (y) { return y.id === t.contexto.estendido; })[0];
    if (!x || x.estado !== "aberto") return;
    var linha;
    if (res.sucesso) {
      var pts = M().pontuacao(res), b = bloco(fichas, t.quem), j = t.contexto.jaqueta ? R().itemDe(b, t.contexto.jaqueta) : null;
      /* Jaqueta de couro: uma vez por cena, mais uma rolagem num teste social. */
      if (j && j.catalogo === "jaqueta_couro" && t.montagem.social && R().itemAtivo(b, j) && !b.estado.usos["cena:" + j.id]) { b.estado.usos["cena:" + j.id] = true; var v = res.dados.map(function (d) { return d.valor; }).sort(function (a, c) { return c - a; }); pts += v[res.critico ? 2 : 1] || 0; }
      x.pontos += pts; linha = t.nome + ": +" + pts + " → " + x.pontos + "/" + x.meta + ".";
    } else { x.falhas++; linha = t.nome + ": falha " + x.falhas + "/" + x.limite + "."; }
    if (x.pontos >= x.meta) { x.estado = "vencido"; linha += " Meta alcançada!"; } else if (x.falhas >= x.limite) { x.estado = "perdido"; linha += " O teste estendido falhou."; }
    x.historico.push(linha); x.historico = x.historico.slice(-30);
    ev(s, x.nome + " · " + linha); log(e, x.nome + " · " + linha);
  }

  /* ---------------------------------------------------------------
     ITENS EM JOGO (Gamma pp. 82–87)
     --------------------------------------------------------------- */
  /* Em combate, usar um item gasta a ação: aproveita a declarada (Usar
     habilidade ou item, Recarregar, Sacar) ou declara agora. */
  function gastarAcao(e, fichas, pa, acao, s) {
    var c = e.combate;
    if (!c.ativo || !pa) return "";
    var d = c.declaracoes.filter(function (x) { return x.ator === pa.id && x.rodada === c.rodada && x.acao === acao && !x.usada && x.estado !== "perdida"; })[0];
    if (!d) {
      var fase = K().faseDaAcao(acao, c.ordemFases), m = podeDeclarar(e, fichas, pa, fase);
      if (m) return m;
      d = { id: id(), ator: pa.id, nome: pa.nome, acao: acao, fase: fase, alvo: "", arma: "", opcoes: {}, descricao: "", estado: "declarada", rodada: c.rodada };
      c.declaracoes.push(d); c.agiu[pa.id] = acoesNaRodada(e, pa.id) + 1;
    }
    d.usada = true;
    return "";
  }
  /* Ação livre de sacar ou guardar: uma por rodada, com −1 passo; a
     bandoleira tira a redução uma vez por rodada. */
  function mexerNaMao(e, fichas, pa, pid, b, s) {
    var c = e.combate;
    if (!c.ativo || !pa) return "";
    if (c.declaracoes.some(function (x) { return x.ator === pa.id && x.rodada === c.rodada && x.acao === "sacar" && x.estado !== "perdida"; })) return "";
    if (b.estado.usos["rodada:sacar"]) return "Só uma ação livre de sacar ou guardar por rodada (ou gaste a ação Sacar).";
    b.estado.usos["rodada:sacar"] = true;
    var band = lista(b.itens).filter(function (i) { return i.efeitos.indexOf("saqueLivre") >= 0 && R().itemAtivo(b, i); })[0];
    if (band) { ev(s, nomeDe(fichas, pid) + ": " + band.nome + " — sem redução de passo."); return ""; }
    var a = K().ACOES_LIVRES.sacar;
    b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: a.passosNaRodada, faces: 0, expira: "rodada", fonte: a.nome + " (ação livre)", d20: false });
    ev(s, nomeDe(fichas, pid) + ": ação livre, −1 passo em todos os testes nesta rodada.");
    return "";
  }
  OPERACOES.equipar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var i = R().itemDe(b, String(o.item || ""));
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    var acao = ["empunhar", "guardar", "vestir", "despir"].indexOf(o.acao) >= 0 ? o.acao : "";
    if (!acao) return { ok: false, motivo: "Ação desconhecida." };
    var antes = JSON.stringify(b.itens);
    var r = acao === "empunhar" || acao === "guardar" ? R().empunhar(b, i.id, acao === "empunhar") : R().vestir(b, i.id, acao === "vestir");
    if (!r.ok) return r;
    if (JSON.stringify(b.itens) === antes) return;
    var m = mexerNaMao(e, fichas, participanteDoPersonagem(e, pid), pid, b, s);
    if (m) return { ok: false, motivo: m };
    ev(s, nomeDe(fichas, pid) + ": " + { empunhar: "empunha ", guardar: "guarda ", vestir: "veste ", despir: "tira " }[acao] + i.nome + "." + (r.semBeneficio ? " Dois itens vestidos já dão benefício: este fica sem efeito." : ""));
    log(e, s.eventos[s.eventos.length - 1].texto);
  };
  OPERACOES.recarregar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var arma = R().itemDe(b, String(o.item || ""));
    if (!arma || !arma.municao) return { ok: false, motivo: "Esta arma não usa munição." };
    var falta = arma.municao.capacidade - arma.municao.atual;
    if (!falta) return { ok: false, motivo: arma.nome + " já está cheia." };
    var pacotes = lista(b.itens).filter(function (i) { return i.municaoDe === arma.municao.tipo && i.quantidade !== 0 && i.cargas && i.cargas.atual > 0; });
    if (!pacotes.length) return { ok: false, motivo: "Sem " + ((K().MUNICOES[arma.municao.tipo] || "munição").toLowerCase()) + "." };
    if (lista(arma.props).indexOf("recargaLivre") < 0) { var m = gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "recarregar", s); if (m) return { ok: false, motivo: m }; }
    pacotes.forEach(function (i) {
      var n = Math.min(falta, i.cargas.atual);
      arma.municao.atual += n; i.cargas.atual -= n; falta -= n;
      if (!i.cargas.atual) { if (i.quantidade > 1) { i.quantidade--; i.cargas.atual = i.cargas.max; } else i.quantidade = 0; }
    });
    ev(s, nomeDe(fichas, pid) + " recarrega " + arma.nome + " (" + arma.municao.atual + "/" + arma.municao.capacidade + ").");
    log(e, s.eventos[s.eventos.length - 1].texto);
  };
  OPERACOES.usarItem = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var i = R().itemDe(b, String(o.item || ""));
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (i.quantidade === 0) return { ok: false, motivo: i.nome + " acabou." };
    var cat = i.catalogo ? K().equipamento(i.catalogo) : null, uso = i.uso || (cat && cat.uso);
    if (!uso) return { ok: false, motivo: "Este item não tem uso automático: descreva e combine com o Mestre." };
    if (R().motivoSemCarga(i)) return { ok: false, motivo: R().motivoSemCarga(i) };
    var alvoPid = o.alvo ? String(o.alvo) : pid, ba = bloco(fichas, alvoPid);
    if (!ba) return { ok: false, motivo: "Escolha um aliado desta mesa." };
    if (ba.estado.morto) return { ok: false, motivo: "Tarde demais." };
    var u = novoUso(fichas, pid, alvoPid, i, i.cargas && !i.municaoDe ? "carga" : "unidade");
    if (uso.tipo === "armaduraContra" && ba.estado.usos[u.chave]) return { ok: false, motivo: i.nome + ": só uma vez por cena em cada um." };
    var m = gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "habilidade", s);
    if (m) return { ok: false, motivo: m };
    u.acao = true;
    if (uso.tipo === "cura") rolarCura(u, b, uso.dados[0], uso.dados[1], uso.recurso === "pd" ? "pd" : "pv", rolar);
    else if (uso.tipo === "armaduraContra") { u.efeito = uso.tipo; u.contra = uso.contra.slice(); u.valor = uso.valor; u.fim = uso.valor + " pontos de armadura contra " + uso.contra.map(function (x) { return K().TIPOS_DANO[x].toLowerCase(); }).join(", ") + " até o fim da cena."; }
    else if (uso.tipo === "semAumentoLesao") { u.efeito = uso.tipo; u.fim = "a DT do próximo teste de lesão não sobe."; }
    else u.fim = i.descricao || (cat && cat.texto) || "o Mestre resolve o efeito.";
    usar(e, fichas, o, u, i, s, ctx);
  };

  /* USAR UM CONSUMÍVEL (item do inventário ou preparado)
     `u` diz tudo o que o uso faz, já rolado: quem, em quem, o item como estava,
     o que gasta ("unidade", "carga" ou nada) e o efeito. Vai na anotação do
     começo: se a gravação parar, a repetição termina por ele, sem depender do
     que ficou no inventário. */
  function novoUso(fichas, pid, alvoPid, i, gasta) {
    return { quem: pid, alvo: alvoPid, nome: nomeDe(fichas, pid), para: nomeDe(fichas, alvoPid), item: copiar(i), gasta: gasta, chave: "cena:item:" + (i.catalogo || i.nome), efeito: "", fim: "" };
  }
  function rolarCura(u, b, n, faces, recurso, rolar) {
    var vs = []; for (var k = 0; k < n; k++) vs.push(rolar(faces));
    u.efeito = "cura"; u.recurso = recurso; u.dados = vs; u.faces = faces; u.extra = curaExtraDe(b, n, recurso);
    u.vale = vs.reduce(function (x, y) { return x + y; }, 0) + u.extra.valor;
  }
  function usar(e, fichas, o, u, i, s, ctx) {
    var n = aplicarUso(bloco(fichas, u.alvo), u, s, ctx);
    gastarDoItem(i, u);
    contarUso(e, u, n, s, "");
    s.inicio = comecoDoUso(e, o, { nome: u.item.nome, para: u.para, uso: u, recuperou: n });
  }
  function aplicarUso(ba, u, s, ctx) {
    if (u.efeito === "cura") return curarUmaVez(ba, u.alvo, u.recurso, u.vale, s, ctx);
    if (jaGravou(ctx, u.alvo)) return null;
    if (u.efeito === "armaduraContra") { ba.estado.usos[u.chave] = true; ba.estado.armaduraTemp.push({ contra: u.contra.slice(), valor: u.valor, fonte: u.item.nome }); }
    if (u.efeito === "semAumentoLesao") ba.estado.semAumentoLesao = true;
    if (u.efeito === "passo") ba.efeitos.push({ id: id(), tipo: "passoAtributo", alvo: "fisico", n: 1, faces: 0, expira: "cena", fonte: u.item.nome, d20: false });
    return null;
  }
  function gastarDoItem(i, u) {
    if (!i || i.quantidade === 0) return;
    if (u.gasta === "carga" && i.cargas) {
      if (i.cargas.atual <= 0) return;
      i.cargas.atual--;
      /* A unidade acabou: a seguinte entra cheia. */
      if (!i.cargas.atual) { i.quantidade = Math.max(0, (i.quantidade || 1) - 1); if (i.quantidade) i.cargas.atual = i.cargas.max; }
    }
    else if (u.gasta) i.quantidade = Math.max(0, (i.quantidade === null ? 1 : i.quantidade) - 1);
  }
  /* A unidade (ou carga) que não valeu volta; o item que saiu da ficha também. */
  function devolverAoItem(b, u) {
    if (!u.gasta) return;
    var i = R().itemDe(b, u.item.id);
    if (!i) { i = R().normalizarItem(Object.assign(copiar(u.item), { quantidade: 0 })); if (i.cargas) i.cargas.atual = 0; b.itens.push(i); }
    if (u.gasta === "carga" && i.cargas) {
      /* Uma carga só. Sem lugar na unidade em uso, é da anterior, que tinha acabado. */
      if (i.quantidade === 0) { i.quantidade = 1; i.cargas.atual = 1; }
      else if (i.cargas.atual < i.cargas.max) i.cargas.atual++;
      else if (i.quantidade !== null && (u.item.cargas.atual === 1 || i.quantidade < u.item.quantidade)) { i.quantidade++; i.cargas.atual = 1; }
    }
    else if (i.quantidade !== null) i.quantidade++;
  }
  function contarUso(e, u, n, s, depois) {
    var linha = u.nome + " usa " + u.item.nome + (u.alvo === u.quem ? "" : " em " + u.para) + ": ";
    if (u.efeito === "cura") linha += contaDaCura(s, { quem: u.quem, nome: u.nome, rotulo: u.item.nome, dados: u.dados, faces: u.faces, extra: u.extra, recurso: u.recurso, para: u.para, n: n }) + recuperou(n, u.vale, u.recurso) + u.fim + ".";
    else linha += u.fim;
    ev(s, linha + depois); log(e, linha + depois);
  }

  OPERACOES.gastar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var recurso = o.recurso === "pv" ? "pv" : "pd";
    var n = inteiro(o.valor, 1, 99, 1);
    var pg = M().pagarCustos(b, recurso === "pv" ? { pv: n } : { pd: n });
    if (!pg.ok) return pg;
    ev(s, nomeDe(fichas, pid) + " gasta " + n + " " + recurso.toUpperCase() + (o.motivo ? " (" + texto(o.motivo, 80) + ")" : "") + ". Gasto voluntário: não dispara trauma.");
    log(e, s.eventos[0].texto);
  };

  /* ---------------------------------------------------------------
     AJUDA E RELAÇÕES
     --------------------------------------------------------------- */
  function passosDeAjuda(f) { return f >= 10 ? 2 : f >= 6 ? 1 : 0; }
  OPERACOES.ajudar = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var parada = o.relacao ? retomarInvocacao(e, fichas, o, b, pid, s, ctx) : null;
    if (parada) return parada;
    var alvo = String(o.alvo || "");
    if (!bloco(fichas, alvo) || alvo === pid) return { ok: false, motivo: "Escolha quem você ajuda." };
    var per = R().pericia(b, o.pericia);
    if (!per) return { ok: false, motivo: "Escolha a perícia coerente com a ajuda." };
    var f = R().dadoDaPericia(b, per);
    var passos = passosDeAjuda(f);
    if (!passos) return { ok: false, motivo: "Não dá para ajudar com perícia d4 (Gamma p. 53)." };
    var a = { id: id(), ajudante: pid, nomeAjudante: nomeDe(fichas, pid), alvo: alvo, pericia: per.chave, passos: passos, alvoPasso: o.alvoPasso === "atributo" ? "atributo" : "pericia", mentoria: 0, recupera: 0, bonusRelacao: 0, consumida: false };
    /* Mentoria: um teste da perícia contra DT 7; passando, a RA serve
       para trocar um dado do ajudado. */
    var hm = R().habilidadesDoTipo(b, "mentoria")[0];
    if (hm) {
      var mt = M().montar(b, { pericia: per.id, dt: R().motorDe(hm, b).dt, rotulo: hm.nome }, {});
      if (mt.ok) {
        var rl = M().rolar(mt.montagem, rolar), rs = M().resolver(mt.montagem, rl, {});
        registrarRolagem(e, pid, a.nomeAjudante, mt.montagem, rs, s);
        a.recupera = R().motorDe(hm, b).recupera || 0;
        if (rs.sucesso) a.mentoria = rs.ra;
        ev(s, a.nomeAjudante + " · " + hm.nome + ": " + descreverResultado(rs) + (rs.sucesso ? " — o ajudado pode trocar um dado por " + rs.ra + "." : "."));
      }
    }
    /* Relação com o ajudado: +dX na ajuda (invocada aqui). */
    if (o.relacao) {
      var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0];
      var inv = invocar(e, b, r, ctx);
      if (!inv.ok) return inv;
      a.bonusRelacao = K().GRAUS_RELACAO[r.grau].dado;
      ev(s, a.nomeAjudante + " invoca a relação com " + r.nome + ": +d" + a.bonusRelacao + " no teste ajudado.");
    }
    e.ajudas.push(a);
    ev(s, a.nomeAjudante + " ajuda " + nomeDe(fichas, alvo) + " com " + R().nomeDaPericia(b, per) + " (d" + f + "): +" + passos + " passo(s) no próximo teste (gasta a ação).");
    log(e, s.eventos[s.eventos.length - 1].texto);
    if (o.relacao) s.inicio = inicioDaInvocacao(e, o, { ajuda: a, rolagens: s.rolagens.slice(), linhas: linhasDe(s) });
  };

  function invocar(e, b, r, ctx) {
    if (!r) return { ok: false, motivo: "Relação não encontrada." };
    if (!r.grau) return { ok: false, motivo: "Escolha o grau da relação (Afinidade, Vínculo ou Devoção) antes de invocar — o rótulo da ficha não define grau." };
    var chave = chaveDaMissao(e, ctx.local ? b.estado.missaoLocal : 0);
    if (r.usadaEm === chave) return { ok: false, motivo: "Esta relação já foi invocada nesta missão (Gamma p. 108)." };
    r.usadaEm = chave;
    return { ok: true };
  }

  /* A INVOCAÇÃO QUE PAROU NO MEIO
     A relação é gasta na ficha, e a ajuda e o registro moram na mesa, gravada
     por último. O começo da ação guarda o pedido, onde ele valia e o que ainda
     falta entregar, já rolado: refeita, ela entrega isso, sem calcular de novo
     nem mexer no que a ficha já recebeu. Se a mesa seguiu, a ajuda não entra em
     outra cena ou combate, e a relação volta. Motivar não depende da cena: termina
     sempre, quem falta recebe. */
  var CAMPOS_DO_PEDIDO = ["tipo", "quem", "relacao", "beneficio", "alvo", "pericia", "alvoPasso"];
  function pedidoQueVolta(op) {
    var o = obj(op), p = {};
    if (o.relacao && (o.tipo === "ajudar" || o.tipo === "invocarRelacao")) {
      CAMPOS_DO_PEDIDO.forEach(function (k) { var v = texto(k === "beneficio" && o.tipo === "invocarRelacao" ? o[k] || "teste" : o[k], 80); if (v) p[k] = v; });
      return p;
    }
    /* O que gasta de uma ficha para valer em outra: itens, habilidades e rituais. */
    var usa = o.tipo === "usarItem" || (o.tipo === "usarHabilidade" && !o.usar), ritual = o.confirmar === true && !o.aguardar && (o.tipo === "conjurar" || o.tipo === "ritualEtapa");
    if (!usa && !ritual) return null;
    ["tipo", "quem", "habilidade", "item", "ritual", "etapa"].forEach(function (k) { var v = texto(o[k], 80); if (v) p[k] = v; });
    if (usa) p.alvo = texto(o.alvo || o.quem, 80);
    else { p.confirmar = true; p.alvos = lista(o.alvos).slice(0, 20).map(function (x) { return texto(x, 80); }); if (o.forcar) p.forcar = { dado: texto(obj(o.forcar).dado, 20) }; }
    return p;
  }
  function linhasDe(s) { return s.eventos.map(function (x) { return x.texto; }); }
  /* Missão, cena e combate; a ação extra e a ação de usar algo são de uma rodada. */
  function ondeVale(e, o) { return [e.missao.numero, e.cena.numero, qualCombate(e), (o.beneficio === "acaoExtra" || !o.relacao) && e.combate.ativo ? e.combate.rodada : 0]; }
  function inicioDaInvocacao(e, o, falta) { return { pedido: pedidoQueVolta(o), em: ondeVale(e, o), falta: falta || null }; }
  function marcaDaVolta(ctx) { return texto("volta:" + ctx.opId, 80); }

  /* O USO QUE PAROU NO MEIO
     Item, preparado, cura por teste ou ritual: gasta de uma ficha e vale em
     outra. Nenhuma ficha gravada: ou vale agora, no mesmo lugar e com os mesmos
     dados, ou não gastou nada e acaba aí. Alguma gravada: entra só o que falta.
     A cura vale em qualquer cena; o que dura até o fim da cena, só nela: se
     ainda não tinha chegado, o item volta, uma vez. */
  function comecoDoUso(e, o, falta) { return pedidoQueVolta(o) ? inicioDaInvocacao(e, o, falta) : { falta: falta }; }
  function mesmaCena(e, ctx) { var em = lista(obj(obj(ctx).inicio).em); return !em.length || (em[0] === e.missao.numero && em[1] === e.cena.numero); }
  /* Também o combate e a rodada. */
  function aindaAqui(e, ctx) { var i = obj(obj(ctx).inicio); return !lista(i.em).length || JSON.stringify(i.em) === JSON.stringify(ondeVale(e, obj(i.pedido))); }
  function repor(x, texto) { var de = JSON.parse(texto); Object.keys(x).forEach(function (k) { delete x[k]; }); Object.assign(x, de); }
  function retomarUso(e, fichas, o, papel, rolar, s, ctx, fn) {
    var falta = obj(ctx.inicio.falta), u = falta.uso, pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (!lista(ctx.receberam).length) {
      var r = { ok: false, motivo: "A mesa já seguiu." };
      if (aindaAqui(e, ctx)) {
        var mesa = JSON.stringify(e), blocos = {};
        Object.keys(fichas).forEach(function (k) { if (lista(ctx.ilegiveis).indexOf(k) < 0) blocos[k] = JSON.stringify(fichas[k].bloco); });
        r = fn(e, fichas, o, papel, rolar, s, ctx);
        if (!r || r.ok !== false) return r;
        repor(e, mesa); Object.keys(blocos).forEach(function (k) { repor(fichas[k].bloco, blocos[k]); });
        s.eventos = []; s.rolagens = []; s.resultado = {}; delete s.inicio;
      }
      ev(s, nomeDe(fichas, pid) + ": " + (falta.nome || "o uso") + " não chegou a valer, e nada foi gasto. " + (r.motivo || ""));
      return;
    }
    if (!u) return fn(e, fichas, o, papel, rolar, s, ctx);
    var ba = bloco(fichas, u.alvo), marca = marcaDaVolta(ctx), daCena = u.efeito !== "cura" && u.efeito !== "", n = null;
    var naoVale = jaGravou(ctx, u.alvo) ? "" : !ba ? "quem receberia saiu da mesa" : ba.estado.morto ? "quem receberia morreu" : daCena && !mesmaCena(e, ctx) ? "a cena já passou"
      : u.efeito === "armaduraContra" && ba.estado.usos[u.chave] ? "quem receberia já usou outro nesta cena" : b.operacoes.indexOf(marca) >= 0 ? "já tinha sido desfeito" : "";
    if (naoVale) {
      if (b.operacoes.indexOf(marca) < 0) { devolverAoItem(b, u); b.operacoes.push(marca); s.regravar = [pid]; }
      ev(s, u.nome + ": o uso de " + u.item.nome + " em " + u.para + " parou no meio e " + naoVale + ", então não vale mais." + (u.gasta ? " " + u.item.nome + " volta ao inventário." : ""));
      log(e, s.eventos[0].texto);
      return;
    }
    if (u.acao && aindaAqui(e, ctx)) gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "habilidade", s);
    if (ba) n = aplicarUso(ba, u, s, ctx); else if (u.efeito === "cura") n = typeof falta.recuperou === "number" ? falta.recuperou : u.vale;
    if (!jaGravou(ctx, pid)) gastarDoItem(R().itemDe(b, u.item.id), u);
    contarUso(e, u, n, s, daCena && !mesmaCena(e, ctx) ? " Valeu na cena em que foi usado." : "");
    ev(s, "Terminou o uso que tinha parado: nada foi gasto de novo.");
  }

  /* null: a ficha de quem invoca ainda não gravou, e a ação segue como nova. */
  function retomarInvocacao(e, fichas, o, b, pid, s, ctx) {
    if (!ctx.parou) return null;
    var i = obj(ctx.inicio), em = lista(i.em), falta = obj(i.falta), aqui = JSON.stringify(em) === JSON.stringify(ondeVale(e, o));
    if (lista(ctx.receberam).indexOf(pid) < 0) return aqui ? null : { ok: false, motivo: "A mesa seguiu antes de esta ação valer: nada foi gasto. Se ainda fizer sentido, faça de novo." };
    var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0], nome = nomeDe(fichas, pid), com = r ? " com " + r.nome : "";
    if (o.tipo === "invocarRelacao") {
      if (aqui) lista(falta.linhas).forEach(function (x) { ev(s, x); });
      if (!s.eventos.length) ev(s, nome + ": a relação" + com + " já tinha sido invocada, e a ficha recebeu o que era dela na cena em que valia.");
    } else if (aqui && falta.ajuda && bloco(fichas, falta.ajuda.alvo) && b.operacoes.indexOf(marcaDaVolta(ctx)) < 0) {
      e.ajudas.push(copiar(falta.ajuda));
      lista(falta.rolagens).forEach(function (x) { e.rolagens.push(copiar(x)); s.rolagens.push(copiar(x)); });
      e.rolagens = e.rolagens.slice(-MAX_ROLAGENS);
      lista(falta.linhas).forEach(function (x) { ev(s, x); });
    } else {
      /* Uma vez: a marca na ficha diz que já voltou. */
      var marca = marcaDaVolta(ctx), missao = "m" + (em.length ? em[0] : e.missao.numero);
      if (b.operacoes.indexOf(marca) < 0) {
        if (r && r.usadaEm === missao) r.usadaEm = "";
        b.operacoes.push(marca);
        s.regravar = [pid];
      }
      ev(s, nome + ": a ajuda parou no meio e " + (aqui ? "quem a receberia saiu da mesa" : "a cena ou o combate dela já passou") + ", então não vale mais. A relação" + com + " pode ser invocada de novo.");
    }
    log(e, s.eventos[s.eventos.length - 1].texto);
    return { ok: true };
  }
  OPERACOES.invocarRelacao = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0];
    var g = r && r.grau ? K().GRAUS_RELACAO[r.grau] : null;
    var ben = String(o.beneficio || "teste");
    var parada = ben === "teste" || ben === "acaoExtra" ? retomarInvocacao(e, fichas, o, b, pid, s, ctx) : null;
    if (parada) return parada;
    if (ben === "motivar" && (!g || !g.recuperar)) return { ok: false, motivo: "Motivar exige Vínculo ou Devoção." };
    if (ben === "acaoExtra" && (!g || !g.acaoExtra)) return { ok: false, motivo: "A ação extra é da Devoção." };
    if (ben === "ajuda") return { ok: false, motivo: "O bônus de ajuda entra na ação Ajudar." };
    if (ben === "acaoExtra" && b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
    /* Motivar grava duas fichas. Refeita depois de parar no meio, a relação
       já gasta por ESTA operação não a recusa: falta quem não recebeu. */
    var receberam = ben === "motivar" ? lista(ctx.receberam) : [];
    var inv = receberam.indexOf(pid) >= 0 ? { ok: !!r } : invocar(e, b, r, ctx);
    if (!inv.ok) return inv;
    var nome = nomeDe(fichas, pid);
    if (ben === "teste") {
      b.estado.reservas.push({ id: id(), faces: g.dado, fonte: "Relação: " + r.nome, expira: "cena", alvo: "teste ligado a " + r.nome });
      ev(s, nome + " invoca " + r.nome + " (" + g.nome + "): +d" + g.dado + " num teste diretamente ligado a essa pessoa.");
    }
    if (ben === "motivar") {
      var faces = Number(String(g.recuperar).split("d")[1]) || 4;
      var d1 = rolar(faces), d2 = rolar(faces);
      /* A cura é de quem motiva: a vocação que conta é a dele. */
      var cura = curaExtraDe(b, 2, "pd"), vale = d1 + d2 + cura.valor;
      var alvoB = r.alvoPersonagemId ? bloco(fichas, r.alvoPersonagemId) : null;
      var n = alvoB ? curarUmaVez(alvoB, r.alvoPersonagemId, "pd", vale, s, ctx) : null;
      var linha = nome + " motiva " + r.nome + " (" + g.nome + ", gasta a ação): " + contaDaCura(s, { quem: pid, nome: nome, rotulo: "Motivar " + r.nome, dados: [d1, d2], faces: faces, extra: cura, recurso: "pd", para: r.nome, n: n });
      if (alvoB) ev(s, linha + recuperou(n, vale, "pd") + ".");
      else ev(s, linha + " = " + vale + " PD para " + r.nome + " (a relação não está ligada a uma ficha desta mesa: aplique à mão, até o máximo).");
    }
    if (ben === "acaoExtra") { b.estado.acaoExtra = 1; ev(s, nome + " invoca " + r.nome + " (Devoção): uma ação extra para ajudar essa pessoa em perigo."); }
    log(e, s.eventos[s.eventos.length - 1].texto);
    s.inicio = inicioDaInvocacao(e, o, ben === "motivar" ? obj(s.inicio).falta : { linhas: linhasDe(s) });
  };

  /* ---------------------------------------------------------------
     INVESTIGAÇÃO (Gamma pp. 73–76)
     --------------------------------------------------------------- */
  function semAcentoEsp(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function pistaCabe(b, pista, per) {
    var ch = per.chave + (per.especializacao ? ":" + semAcentoEsp(per.especializacao) : "");
    return pista.pericias.some(function (k) {
      var kk = semAcentoEsp(K().ALIASES[k] || k);
      if (kk.indexOf("aptidao") === 0) return per.chave === "aptidao" && (kk === "aptidao" || kk === ch);
      return kk === per.chave;
    });
  }
  function revelar(e, pid, ponto, per, limite, b, como) {
    var ja = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var novas = [];
    ponto.pistas.forEach(function (q) {
      if (!pistaCabe(b, q, per)) return;
      if (q.dt > limite) return;
      if (ja.some(function (d) { return d.pista === q.id; })) return;
      if (GANCHOS.pistaBloqueada.some(function (fn) { return fn(e, pid, q); })) return;
      var d = { id: id(), pista: q.id, ponto: ponto.id, texto: q.texto, como: como, critico: false, documentoId: q.documentoId };
      ja.push(d);
      /* Volta para quem investigou: sem a ligação, que só a vista resolve. */
      novas.push({ id: d.id, pista: d.pista, ponto: d.ponto, texto: d.texto, como: d.como });
    });
    return novas;
  }
  function periciasDoPonto(ponto) {
    var l = [];
    ponto.pistas.forEach(function (q) { q.pericias.forEach(function (k) { if (l.indexOf(k) < 0) l.push(k); }); });
    return l;
  }

  OPERACOES.investigar = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var ponto = e.investigacao.pontos.filter(function (x) { return x.id === o.ponto && x.revelado; })[0];
    if (!ponto) return { ok: false, motivo: "Ponto de interesse não encontrado." };
    /* v9.4 — o fluxo mais recente (Beta pp. 13–15), para todos:
       Investigar entrega a passiva da perícia escolhida; depois, Observar
       (OUTRA perícia listada, passiva) ou Examinar (teste da escolhida;
       sem novidade, −1 PD); Interagir é a alternativa narrativa, sem
       passiva. Varredura Ampla: duas perícias na passiva e ainda pode
       Examinar — nunca três perícias na mesma ação. */
    var nome = nomeDe(fichas, pid);
    var modo = ["observar", "examinar", "nada", "interagir"].indexOf(o.modo) >= 0 ? o.modo : "examinar";
    function interagir() {
      var sol = { id: id(), tipo: "interagir", quem: pid, nome: nome, ponto: ponto.id, descricao: texto(o.descricao, 600), estado: "pendente" };
      e.investigacao.solicitacoes.push(sol);
      ev(s, nome + " interage com " + ponto.nome + ": " + (sol.descricao || "(sem descrição)") + " — o Mestre resolve pela descrição contextual.");
      log(e, s.eventos[s.eventos.length - 1].texto);
    }
    if (modo === "interagir") { interagir(); return; }
    var per = R().pericia(b, o.pericia);
    if (!per) return { ok: false, motivo: "Escolha uma perícia listada do ponto." };
    var face = R().dadoDaPericia(b, per);
    var novas = revelar(e, pid, ponto, per, face, b, R().nomeDaPericia(b, per) + " d" + face + " (passiva)");
    var linha = nome + " investiga " + ponto.nome + " com " + R().nomeDaPericia(b, per) + " d" + face + ": " + novas.length + " informação(ões) passiva(s).";
    /* Varredura Ampla (adaptação de integração): duas perícias na passiva. */
    if (o.segunda && modo !== "observar") {
      if (!R().habilidadesDoTipo(b, "duasPericias").length) return { ok: false, motivo: "Duas perícias na passiva é do Observador (ou da Varredura Ampla)." };
      var p2 = R().pericia(b, o.segunda);
      if (p2) { var f2 = R().dadoDaPericia(b, p2); var n2 = revelar(e, pid, ponto, p2, f2, b, R().nomeDaPericia(b, p2) + " d" + f2 + " (segunda perícia)"); novas = novas.concat(n2); linha += " Também com " + R().nomeDaPericia(b, p2) + ": +" + n2.length + "."; }
    }
    /* Observar com outra perícia (passiva). */
    if (modo === "observar") {
      var p3 = R().pericia(b, o.segunda);
      if (!p3 || p3.id === per.id) return { ok: false, motivo: "Observar usa OUTRA perícia listada." };
      var f3 = R().dadoDaPericia(b, p3);
      var n3 = revelar(e, pid, ponto, p3, f3, b, R().nomeDaPericia(b, p3) + " d" + f3 + " (observar)");
      novas = novas.concat(n3);
      linha += " Observa com " + R().nomeDaPericia(b, p3) + " d" + f3 + ": +" + n3.length + ".";
    }
    s.resultado.novas = novas;
    ev(s, linha);
    log(e, linha);
    if (modo === "examinar") {
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: per.id, dt: null, semDt: true, tipo: "simples", examinar: true, rotulo: "Examinar " + ponto.nome + " (" + R().nomeDaPericia(b, per) + ")" }), contexto: { investigacao: { ponto: ponto.id, pericia: per.id } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
  };

  function concluirExaminar(e, fichas, t, res, s) {
    var inv = t.contexto.investigacao;
    var b = bloco(fichas, t.quem);
    var ponto = e.investigacao.pontos.filter(function (x) { return x.id === inv.ponto; })[0];
    var per = R().pericia(b, inv.pericia);
    if (!ponto || !per) return;
    var limite = res.falhaCritica ? -1 : res.total;
    var novas = revelar(e, t.quem, ponto, per, limite, b, "Examinar (" + res.total + ")");
    /* Crítico examinando (Alpha p. 19): AVISO ao Mestre de que há direito a
       uma informação adicional — nada é fabricado nem revelado sozinho. */
    if (res.critico) {
      e.investigacao.solicitacoes.push({ id: id(), tipo: "critico", quem: t.quem, nome: t.nome, ponto: ponto.id, descricao: "Crítico examinando " + ponto.nome + ": o Mestre decide a informação adicional.", estado: "pendente" });
      ev(s, t.nome + ": crítico examinando " + ponto.nome + " — o Mestre decide uma informação adicional.", true);
    }
    if (novas.length) {
      ev(s, t.nome + " examina " + ponto.nome + ": " + novas.length + " informação(ões) nova(s).");
      R().habilidadesDoTipo(b, "pdAoDescobrir").forEach(function (h) { var n = M().curar(b, "pd", R().motorDe(h, b).pd); ev(s, t.nome + " · " + h.nome + ": +" + n + " PD."); });
    } else {
      if (M().pontos(b, "pd") > 0) M().gastar(b, "pd", Math.min(M().custoReal(b, 1), M().pontos(b, "pd")));
      ev(s, t.nome + " examina " + ponto.nome + " e não acha nada novo: perde 1 PD.");
    }
    s.resultado.novas = novas;
    log(e, s.eventos[s.eventos.length - 1].texto);
  }

  /* Recapitular e Compartilhar: aprovação narrativa do Mestre, DT 10 e
     trava na cena depois do sucesso. */
  OPERACOES.recapitular = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (e.investigacao.travas.recapitular) return { ok: false, motivo: "Alguém já recapitulou com sucesso nesta cena." };
    var sol = { id: id(), tipo: "recapitular", quem: pid, nome: nomeDe(fichas, pid), descricao: texto(o.descricao, 1200), estado: "pendente", pericia: "intuicao", dt: 10 };
    e.investigacao.solicitacoes.push(sol);
    ev(s, sol.nome + " recapitula o caso — aguardando o Mestre julgar a coerência.");
    log(e, s.eventos[0].texto);
  };
  OPERACOES.compartilhar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (e.investigacao.travas.compartilhar) return { ok: false, motivo: "Uma dedução por Compartilhar já saiu nesta cena." };
    var aliado = String(o.aliado || "");
    if (!fichas[aliado] || aliado === pid) return { ok: false, motivo: "Escolha o aliado que ouve." };
    var sol = { id: id(), tipo: "compartilhar", quem: pid, nome: nomeDe(fichas, pid), aliado: aliado, nomeAliado: nomeDe(fichas, aliado), descricao: texto(o.descricao, 1200), estado: "pendente", pericia: K().periciaDePesquisa(), dt: 10 };
    e.investigacao.solicitacoes.push(sol);
    ev(s, sol.nome + " compartilha uma pista com " + sol.nomeAliado + " — aguardando o Mestre.");
    log(e, s.eventos[0].texto);
  };
  OPERACOES.resolverSolicitacao = function (e, fichas, o, papel, rolar, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === o.id; })[0];
    if (!sol || sol.estado !== "pendente") return { ok: false, motivo: "Solicitação não encontrada." };
    sol.estado = o.aprovar ? "aprovada" : "recusada";
    if (o.pericia) sol.pericia = texto(o.pericia, 40);
    if (o.dt !== undefined && o.dt !== null && o.dt !== "") sol.dt = inteiro(o.dt, 0, 40, 10);
    if (sol.tipo === "interagir" || sol.tipo === "critico") { sol.estado = "resolvida"; sol.resposta = texto(o.resposta, 1200); }
    ev(s, (sol.tipo === "interagir" || sol.tipo === "critico" ? (sol.tipo === "critico" ? "Crítico de " : "Interação de ") + sol.nome + " resolvido(a)." : sol.nome + ": " + (o.aprovar ? "o Mestre aprova; teste de " + K().nomeDaPericia(null, sol.pericia) + " (DT " + sol.dt + ")" + (sol.tipo === "compartilhar" ? " por " + sol.nomeAliado + ", como ação livre" : "") + "." : "o Mestre não aprovou.")));
    log(e, s.eventos[0].texto);
  };
  function concluirSolicitacao(e, t, res, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === t.contexto.solicitacao; })[0];
    if (!sol) return;
    sol.estado = res.sucesso ? "sucesso" : "falha";
    if (res.sucesso) { e.investigacao.travas[sol.tipo] = true; ev(s, (sol.tipo === "recapitular" ? sol.nome : sol.nomeAliado) + " deduz uma nova pista — o Mestre a revela. " + (sol.tipo === "recapitular" ? "Recapitular" : "Compartilhar") + " fica travado nesta cena."); }
  }
  function solicitacaoDoTeste(e, cx, pid) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === cx.solicitacao; })[0];
    if (!sol || sol.estado !== "aprovada") return { ok: false, motivo: "Aguardando a aprovação do Mestre." };
    var quem = sol.tipo === "compartilhar" ? sol.aliado : sol.quem;
    if (quem !== pid) return { ok: false, motivo: "Quem testa é " + (sol.tipo === "compartilhar" ? sol.nomeAliado : sol.nome) + "." };
    return { ok: true, sol: sol };
  }
  /* O teste de uma solicitação aprovada usa a perícia e a DT dela. */
  var testeOriginal = OPERACOES.teste;
  OPERACOES.teste = function (e, fichas, o, papel, rolar, s, ctx) {
    var cx = obj(o.contexto);
    if (cx.solicitacao) {
      var ok = solicitacaoDoTeste(e, cx, String(o.quem || ""));
      if (!ok.ok) return ok;
      var b = bloco(fichas, o.quem);
      var per = R().pericia(b, ok.sol.pericia);
      o = Object.assign({}, o, { pedido: Object.assign({}, obj(o.pedido), { pericia: per ? per.id : ok.sol.pericia, dt: ok.sol.dt, rotulo: (ok.sol.tipo === "recapitular" ? "Recapitular" : "Compartilhar") + " (DT " + ok.sol.dt + ")" }) });
    }
    return testeOriginal(e, fichas, o, papel, rolar, s, ctx);
  };

  OPERACOES.ponto = function (e, f, o, p, rolar, s) {
    var n = normalizarPontoV91(o.ponto);
    var i = e.investigacao.pontos.map(function (x) { return x.id; }).indexOf(n.id);
    if (i >= 0) e.investigacao.pontos[i] = n; else e.investigacao.pontos.push(n);
    ev(s, "Ponto de interesse salvo: " + n.nome + ".", true);
    log(e, s.eventos[0].texto, true);
  };
  OPERACOES.removerPonto = function (e, f, o, p, rolar, s) {
    e.investigacao.pontos = e.investigacao.pontos.filter(function (x) { return x.id !== o.id; });
    ev(s, "Ponto removido.", true);
  };
  OPERACOES.revelarPonto = function (e, f, o, p, rolar, s) {
    var pt = e.investigacao.pontos.filter(function (x) { return x.id === o.id; })[0];
    if (!pt) return { ok: false, motivo: "Ponto não encontrado." };
    pt.revelado = o.revelado !== false;
    if (pt.revelado) log(e, "Ponto de interesse: " + pt.nome + ".");
  };
  OPERACOES.darPista = function (e, fichas, o, p, rolar, s) {
    var pid = String(o.personagem || "");
    if (!pid) return { ok: false, motivo: "Escolha o personagem." };
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    ds.push({ id: id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80) || "Mestre", critico: false });
    ev(s, "O Mestre revela uma pista para " + (fichas[pid] ? fichas[pid].nome : "o personagem") + ".");
  };

  /* ---------------------------------------------------------------
     COMBATE (Gamma pp. 65–69)
     --------------------------------------------------------------- */
  /* A ação extra é de uma rodada: a que sobrou não passa para outro combate. */
  function semAcaoExtra(fichas) { Object.keys(fichas).forEach(function (pid) { fichas[pid].bloco.estado.acaoExtra = 0; }); }
  OPERACOES.iniciarCombate = function (e, fichas, o, p, rolar, s) {
    var c = combateVazio();
    if (e.combate.ativo) semAcaoExtra(fichas);
    var ordem = lista(o.ordemFases).filter(function (x, i, t) { return K().FASES[x] && t.indexOf(x) === i; });
    if (ordem.length) c.ordemFases = ordem;
    c.id = id(); c.ativo = true; c.rodada = o.antecipar === false ? 1 : 0;
    lista(o.personagens).forEach(function (pid) { if (fichas[pid]) c.participantes.push({ id: "pc-" + pid, tipo: "pc", personagemId: pid, nome: fichas[pid].nome, oculto: false, esquivaAuto: false }); });
    lista(o.npcs).forEach(function (n) { var x = novoNpc(n); if (x) c.participantes.push(x); });
    e.combate = c;
    e.cena.tipo = "combate";
    log(e, "Combate! " + (c.rodada === 0 ? "Rodada antecipada (Antecipação Tática) antes da 1ª." : "Rodada 1.") + " Fases: " + c.ordemFases.map(function (f) { return K().FASES[f].nome; }).join(" → ") + ".");
    ev(s, "Combate iniciado.");
  };
  function novoNpc(n) {
    var o = obj(n);
    var at = obj(o.atributos), pe = obj(o.pericias);
    var pericias = Object.keys(pe).map(function (k) { return { chave: k, dado: pe[k] }; });
    var pv = inteiro(o.pv, 1, 999, 10);
    return normalizarParticipante({
      id: "npc-" + id(), tipo: "npc", nome: texto(o.nome, 120) || "NPC", oculto: o.oculto === true,
      bloco: { versaoRegras: K().REGRAS.versao, base: { atributos: { fisico: at.fisico || 6, mente: at.mente || 6, emocao: at.emocao || 6 }, pericias: pericias.length ? pericias : [{ chave: "luta", dado: 6 }, { chave: "pontaria", dado: 4 }, { chave: "acrobacia", dado: 4 }, { chave: "percepcao", dado: 4 }, { chave: "intuicao", dado: 4 }] }, recursos: { pv: { max: pv, atual: pv }, pd: { max: inteiro(o.pd, 1, 999, 10), atual: inteiro(o.pd, 1, 999, 10) } }, itens: o.armadura ? [{ nome: "Proteção", armadura: inteiro(o.armadura, 0, 20), vestido: true }] : [] },
      ataques: lista(o.ataques).length || o.objeto === true ? lista(o.ataques) : [{ nome: "Ataque", alcance: "corpo", dano: 1 }],
      notas: o.notas,
      ameaca: o.ameaca, rd: o.rd, especiais: o.especiais, chegaEm: o.chegaEm, onda: o.onda, aoDestruir: o.aoDestruir, objeto: o.objeto, dtAtaque: o.dtAtaque,
    });
  }
  OPERACOES.adicionarNpc = function (e, f, o, p, rolar, s) {
    var x = novoNpc(o.npc); if (!x) return { ok: false, motivo: "NPC inválido." };
    e.combate.participantes.push(x);
    ev(s, x.nome + " entra no combate.", x.oculto);
  };
  OPERACOES.removerParticipante = function (e, f, o) {
    e.combate.participantes = e.combate.participantes.filter(function (x) { return x.id !== o.id; });
    e.combate.declaracoes = e.combate.declaracoes.filter(function (d) { return d.ator !== o.id; });
  };
  OPERACOES.configurarFases = function (e, f, o, p, rolar, s) {
    var ordem = o.preset === "quatro" ? K().ORDEM_FASES_4.slice() : o.preset === "tres" ? K().ORDEM_FASES_PADRAO.slice() : lista(o.ordem).filter(function (x, i, t) { return K().FASES[x] && t.indexOf(x) === i; });
    if (!ordem.length) return { ok: false, motivo: "Escolha ao menos uma fase." };
    reordenarFases(e, ordem);
    log(e, "Ordem de fases: " + ordem.map(function (x) { return K().FASES[x].nome; }).join(" → ") + ".");
  };

  /* Trocar a ordem no meio da rodada (v9.1): cada declaração vai para a
     fase equivalente na ordem nova — a ação não se perde nem se repete;
     as já resolvidas ficam como estão; a posição segue a fase atual
     (ou a equivalente) e nada já aplicado volta a acontecer. */
  function equivalente(fase, ordem) {
    if (ordem.indexOf(fase) >= 0) return fase;
    if (fase === "geral") return ordem.indexOf("suporte") >= 0 ? "suporte" : ordem.indexOf("final") >= 0 ? "final" : "";
    if (fase === "suporte" || fase === "final") return ordem.indexOf("geral") >= 0 ? "geral" : "";
    return "";
  }
  function reordenarFases(e, ordem) {
    var c = e.combate;
    var antiga = c.ordemFases.slice();
    var atual = antiga[c.fase] || "";
    var feitas = antiga.slice(0, Math.min(c.fase, antiga.length));
    c.declaracoes.forEach(function (d) {
      if (d.rodada !== c.rodada || ordem.indexOf(d.fase) >= 0) return;
      d.faseAntes = d.fase;
      d.fase = K().faseDaAcao(d.acao, ordem);
    });
    c.ordemFases = ordem;
    var pos;
    if (c.fase >= antiga.length) pos = ordem.length;
    else {
      var eq = equivalente(atual, ordem);
      pos = eq ? ordem.indexOf(eq) : 0;
      /* "Geral" já aplicada vira "Suporte" feita; "Final" ainda vem. */
      while (pos < ordem.length && feitas.some(function (f) { return equivalente(f, ordem) === ordem[pos] && !(f === "geral" && ordem[pos] === "final"); })) pos++;
    }
    /* Uma declaração ainda não rolada que caiu numa fase já passada vem para a atual. */
    c.declaracoes.forEach(function (d) { if (d.rodada === c.rodada && d.estado === "declarada" && pos < ordem.length && ordem.indexOf(d.fase) < pos) d.fase = ordem[pos]; });
    if (ordem[pos] !== atual) c.etapa = "declarar";
    c.fase = pos;
  }
  function faseAtual(e) { return e.combate.ordemFases[e.combate.fase] || ""; }
  function acoesNaRodada(e, ator) { return Number(e.combate.agiu[ator] || 0); }
  /* Fazer uma ação geral numa fase seguinte saiu da Prontidão no Gamma;
     só quem tem a habilidade com esse efeito continua podendo. */
  function podeAtrasar(b) { return R().habilidadesDoTipo(b, "prontidao").some(function (h) { return R().motorDe(h, b).atrasar === true; }); }
  /* Os ataques que a ficha não pode fazer agora (arma guardada, sem
     munição, mão ocupada): a recusa vem na declaração, antes dos dados. */
  function motivoDoAtaque(e, fichas, pa, b, o) {
    var dist = o.acao === "agredirDistancia", corpo = o.acao === "agredirCorpo", manobra = !!K().ACOES_COMBATE[o.acao].manobra;
    if (o.acao === "mover" && R().condicao(b, "agarrado")) return "Agarrado(a), não dá para se movimentar.";
    if (!dist && !corpo && !manobra) return "";
    var alvo = participante(e, texto(o.alvo, 80)), z = e.combate.zonas;
    if (alvo && !dist && (z[pa.id] || 1) !== (z[alvo.id] || 1)) return alvo.nome + " está em outra zona: movimente-se antes.";
    if (pa.tipo !== "pc") return "";
    var arma = o.arma ? R().itemDe(b, String(o.arma)) : null;
    if (o.acao === "agarrar" && !presoPor(e, pa.id, o.alvo)) {
      if (R().maosLivres(b).livres < 1 && !lista(b.itens).some(function (i) { return i.empunhado && lista(i.props).indexOf("pequena") >= 0 && lista(i.props).indexOf("funcional") >= 0; })) return "Agarrar pede uma mão livre.";
    }
    if (!arma) return "";
    if (manobra) return arma.maos && !arma.empunhado ? "Empunhe " + arma.nome + " antes." : "";
    var mt = M().montar(b, { pericia: dist ? "pontaria" : "luta", tipo: "ataque", dt: 7, arma: arma.id, alcance: dist ? "distancia" : "corpo", arremesso: dist && !!arma.maos && arma.alcance === "corpo", rajada: obj(o.opcoes).rajada > 0 }, {});
    return mt.ok ? "" : mt.motivo;
  }
  function presoPor(e, por, vitima) { return lista(e.combate.presos).filter(function (x) { return x.por === por && (!vitima || x.vitima === vitima); })[0] || null; }
  function soltarPreso(e, fichas, vitimaId) {
    e.combate.presos = lista(e.combate.presos).filter(function (x) { return x.vitima !== vitimaId; });
    var b = blocoDoAtor(e, fichas, participante(e, vitimaId));
    if (b) R().tirarCondicao(b, "agarrado");
  }
  OPERACOES.soltar = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa || (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId))) return { ok: false, motivo: "Sem permissão." };
    var x = presoPor(e, pa.id, o.alvo);
    if (!x) return { ok: false, motivo: "Ninguém está agarrado(a) por " + pa.nome + "." };
    var v = participante(e, x.vitima);
    soltarPreso(e, fichas, x.vitima);
    ev(s, pa.nome + " solta " + (v ? v.nome : "?") + "."); log(e, s.eventos[0].texto);
  };

  function podeDeclarar(e, fichas, pa, fase) {
    var c = e.combate;
    var b = blocoDoAtor(e, fichas, pa);
    if (!b) return "Sem ficha.";
    if (foraDeCombate(b)) return pa.nome + " não pode agir (fora de combate).";
    if (pa.objeto && !lista(pa.ataques).length) return pa.nome + " é um objeto.";
    if (b.estado.perdeAcao === 1) return pa.nome + " perde a ação nesta rodada.";
    if (c.rodada === 0 && c.antecipados.indexOf(pa.id) < 0) return "Na rodada antecipada só age quem usou Antecipação Tática.";
    var parado = R().semAcao(b);
    if (parado) return pa.nome + " está " + parado.toLowerCase() + " e não age.";
    var extra = b.estado.acaoExtra ? 1 : 0;
    if (acoesNaRodada(e, pa.id) >= 1 + extra) return pa.nome + " já agiu nesta rodada.";
    var idx = c.ordemFases.indexOf(fase);
    var prontidao = podeAtrasar(b);
    if (idx < c.fase && !prontidao) return "Essa fase já passou.";
    if (idx === c.fase && c.etapa === "rolada" && !prontidao) return "As ações desta fase já foram roladas.";
    return "";
  }

  OPERACOES.declarar = function (e, fichas, o, papel, rolar, s, ctx) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa) return { ok: false, motivo: "Participante não encontrado." };
    if (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId)) return { ok: false, motivo: "Você não conduz este participante." };
    var acao = K().ACOES_COMBATE[o.acao];
    if (!acao) return { ok: false, motivo: "Ação desconhecida." };
    var fase = K().faseDaAcao(o.acao, c.ordemFases);
    /* Prontidão: uma ação geral feita numa fase posterior. */
    if (o.naFase && K().FASES[o.naFase] && o.naFase !== fase) {
      var bP = blocoDoAtor(e, fichas, pa);
      if (!podeAtrasar(bP)) return { ok: false, motivo: "Para agir depois, use Preparar: diga a ação e o que a dispara." };
      fase = o.naFase;
    }
    if (c.ordemFases.indexOf(fase) < 0) return { ok: false, motivo: K().FASES[fase].nome + " não está na ordem desta cena." };
    var motivo = podeDeclarar(e, fichas, pa, fase);
    if (motivo) return { ok: false, motivo: motivo };
    motivo = motivoDoAtaque(e, fichas, pa, blocoDoAtor(e, fichas, pa), o);
    if (motivo) return { ok: false, motivo: motivo };
    var proposta = { ator: pa.id, acao: o.acao, fase: fase, alvo: texto(o.alvo, 80), opcoes: obj(o.opcoes) };
    for (var gi = 0; gi < GANCHOS.validarDeclaracao.length; gi++) { var mg = GANCHOS.validarDeclaracao[gi](e, fichas, pa, proposta); if (mg) return { ok: false, motivo: mg }; }
    var d = { id: id(), ator: pa.id, nome: pa.nome, acao: o.acao, fase: fase, alvo: texto(o.alvo, 80), arma: texto(o.arma, 80), opcoes: copiar(obj(o.opcoes)), descricao: texto(o.descricao, 400), estado: "declarada", rodada: c.rodada };
    c.declaracoes.push(d);
    c.agiu[pa.id] = acoesNaRodada(e, pa.id) + 1;
    ev(s, pa.nome + " declara " + acao.nome + (d.alvo && participante(e, d.alvo) ? " contra " + participante(e, d.alvo).nome : "") + " (" + K().FASES[fase].nome + ").", pa.oculto);
    /* Declarada depois das rolagens (Prontidão): rola já. */
    if (c.etapa === "rolada" && c.ordemFases.indexOf(fase) === c.fase) rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx);
    s.resultado.declaracao = d.id;
  };
  OPERACOES.cancelarDeclaracao = function (e, fichas, o, papel) {
    var d = e.combate.declaracoes.filter(function (x) { return x.id === o.id; })[0];
    if (!d) return { ok: false, motivo: "Declaração não encontrada." };
    var pa = participante(e, d.ator);
    if (!papel.mestre && !(pa && pa.tipo === "pc" && podeAgir(papel, pa.personagemId))) return { ok: false, motivo: "Sem permissão." };
    if (d.estado !== "declarada") return { ok: false, motivo: "Já rolada." };
    e.combate.declaracoes = e.combate.declaracoes.filter(function (x) { return x.id !== o.id; });
    e.combate.agiu[d.ator] = Math.max(0, acoesNaRodada(e, d.ator) - 1);
  };
  OPERACOES.acaoLivre = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    var pid = pa ? pa.personagemId : String(o.quem || "");
    var b = pa ? blocoDoAtor(e, fichas, pa) : bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (pa && pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
    var a = K().ACOES_LIVRES[o.acao];
    if (a && e.combate.ativo && b.estado.usos["rodada:livre:" + o.acao]) return { ok: false, motivo: "Uma de cada ação livre por rodada." };
    if (a && a.levanta && !b.estado.caido) return { ok: false, motivo: "Já está de pé." };
    if (!a) return { ok: false, motivo: "Ação livre desconhecida." };
    if (a.passosNaRodada) b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: a.passosNaRodada, faces: 0, expira: "rodada", fonte: a.nome + " (ação livre)", d20: false });
    if (e.combate.ativo) b.estado.usos["rodada:livre:" + o.acao] = true;
    if (a.levanta) b.estado.caido = false;
    if (a.cai) b.estado.caido = true;
    ev(s, (pa ? pa.nome : nomeDe(fichas, pid)) + ": " + a.nome + (a.passosNaRodada ? " (−1 passo em todos os testes nesta rodada)" : "") + ".");
    log(e, s.eventos[0].texto);
  };
  /* Guardiã: tornar-se o alvo de um ataque contra aliado em curto. */
  OPERACOES.redirecionar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var h = R().habilidadesDoTipo(b, "redirecionarAtaque")[0];
    if (!h) return { ok: false, motivo: "Sem Guardiã." };
    var d = e.combate.declaracoes.filter(function (x) { return x.id === o.declaracao; })[0];
    if (!d || ["agredirCorpo", "agredirDistancia"].indexOf(d.acao) < 0) return { ok: false, motivo: "Escolha um ataque declarado." };
    var chave = "rodada:" + h.id;
    if (b.estado.usos[chave] === e.combate.rodada) return { ok: false, motivo: "Uma vez por rodada." };
    var pg = M().pagarCustos(b, { pd: R().motorDe(h, b).pd }); if (!pg.ok) return pg;
    b.estado.usos[chave] = e.combate.rodada;
    var eu = participanteDoPersonagem(e, pid);
    d.alvoOriginal = d.alvo; d.alvo = eu ? eu.id : d.alvo;
    ev(s, nomeDe(fichas, pid) + " · " + h.nome + " (2 PD): torna-se o alvo do ataque de " + d.nome + ".");
    log(e, s.eventos[0].texto);
  };

  /* Monta e rola UMA declaração (o teste do ator e, se houver, o do alvo
     que se opõe). NPC: o Mestre; PC: o teste fica com as escolhas
     pós-rolagem abertas até aplicar a fase. */
  function periciaDaAcao(acao, d) {
    if (acao === "agredirDistancia") return d.opcoes && d.opcoes.pericia ? d.opcoes.pericia : "pontaria";
    if (acao === "agredirCorpo" || K().ACOES_COMBATE[acao].manobra) return "luta";
    if (acao === "atrapalhar") return d.opcoes && d.opcoes.pericia ? d.opcoes.pericia : "enganacao";
    if (acao === "fintar") return "enganacao";
    if (acao === "defender") return d.opcoes && d.opcoes.comLuta ? "luta" : "acrobacia";
    if (acao === "escapar") return d.opcoes && d.opcoes.pericia === "luta" ? "luta" : "acrobacia";
    return "";
  }
  function rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx) {
    var pa = participante(e, d.ator);
    var b = blocoDoAtor(e, fichas, pa);
    var acao = K().ACOES_COMBATE[d.acao];
    d.estado = "rolada";
    var per = periciaDaAcao(d.acao, d);
    if (!per) { d.resultado = null; return; }
    var alvo = participante(e, d.alvo);
    var bAlvo = blocoDoAtor(e, fichas, alvo);
    var arma = null;
    if (pa.tipo === "pc") arma = lista(b.itens).filter(function (i) { return i.id === d.arma; })[0] || null;
    else arma = lista(pa.ataques).filter(function (i) { return i.id === d.arma; })[0] || lista(pa.ataques).filter(function (i) { return i.alcance === (d.acao === "agredirDistancia" ? "distancia" : "corpo"); })[0] || null;
    /* Pote de vespa (Arsenal de Herborista): ataque à distância com
       Sobrevivência, dano RA+1, uso único. */
    if (pa.tipo === "pc" && arma && arma.consumivel === "vespa") {
      if (arma.quantidade !== null && arma.quantidade <= 0) { d.estado = "declarada"; d.motivo = arma.nome + ": acabou."; return; }
      if (arma.quantidade !== null) arma.quantidade--;
      d.vespa = true; per = "sobrevivencia"; arma = null; d.opcoes.letal = true;
    }
    var pedido = { pericia: per, rotulo: acao.nome + (alvo ? " → " + alvo.nome : ""), usar: obj(d.opcoes.usar), passos: [], bonus: [] };
    if (d.acao === "defender") {
      pedido.bonus.push({ faces: 6, fonte: "Defender-se (+d6)" });
      /* Leitura de Combate: gastar a ação para se defender dá 1 marcador. */
      if (R().habilidadesDoTipo(b, "marcadorAoDefender").length) R().habilidadesDoTipo(b, "analise").forEach(function (h) { var mx = R().motorDe(h, b).maximo; if (h.estado.marcadores < mx) { h.estado.marcadores++; ev(s, pa.nome + " · Leitura de Combate: +1 marcador de Avaliação."); } });
    }
    if (d.acao === "agredirCorpo" || d.acao === "agredirDistancia" || acao.manobra) {
      pedido.tipo = acao.manobra ? "oposto" : "ataque"; pedido.manobra = !!acao.manobra; pedido.alcance = d.acao === "agredirDistancia" ? "distancia" : "corpo";
      if (arma && pa.tipo === "pc") pedido.arma = arma.id;
      var dist = d.acao === "agredirDistancia";
      pedido.longo = d.opcoes.alcance === "longo";
      if (dist && arma && arma.maos && arma.alcance === "corpo") pedido.arremesso = true;
      if (dist && arma && Number(d.opcoes.rajada) > 0) pedido.rajada = true;
      if (dist && alvo && (e.combate.zonas[pa.id] || 1) !== (e.combate.zonas[alvo.id] || 1)) { pedido.longo = true; d.opcoes.alcance = "longo"; }
      var c = e.combate;
      var finta = lista(c.fintas).filter(function (x) { return x.a === pa.id && x.b === d.alvo && c.rodada <= x.ate; })[0];
      if (finta) c.fintas = c.fintas.filter(function (x) { return x !== finta; });
      var mod = M().modificadoresDeAtaque({ alcance: d.opcoes.alcance, cobertura: d.opcoes.cobertura, alvoCaido: bAlvo && bAlvo.estado.caido, distancia: dist, vantagemTatica: d.opcoes.vantagemTatica, alvoInvisivel: bAlvo && !!R().condicao(bAlvo, "invisivel"), ocultacao: d.opcoes.ocultacao, atirandoEmCorpo: dist && alvo && (c.corpoAnterior[alvo.id] || []).length > 0, aceitarDesvio: d.opcoes.aceitarDesvio, fintado: !!finta });
      if (!mod.ok) { d.resultado = null; d.motivo = mod.motivo; return; }
      pedido.dt = acao.manobra ? null : mod.dt;
      if (alvo && alvo.dtAtaque !== undefined && !acao.manobra) { pedido.dt = alvo.dtAtaque === 0 && d.opcoes.alcance !== "longo" ? 0 : mod.dt - 7 + (alvo.dtAtaque || 7); if (d.opcoes.alvoEmMovimento) pedido.dt += 3; }
      if (mod.passos) pedido.passos.push({ alvo: "pericia", n: mod.passos, fonte: mod.partes.join(", ") });
      d.desvio = mod.rolarDesvio;
      /* Indefeso, paralisado ou inconsciente: +d10 para quem ataca. */
      if (bAlvo) { var ind = bAlvo.estado.inconsciente ? "Inconsciente" : ""; lista(bAlvo.estado.condicoes).forEach(function (x) { var ct = K().CONDICOES[x.id]; if (ct.contra && ct.contra.faces && !ind) ind = ct.nome; }); if (ind) pedido.bonus.push({ faces: 10, fonte: "Alvo " + ind.toLowerCase() }); }
      /* Mirar (na rodada anterior): +d6 à distância contra o alvo. */
      if (dist && lista(c.miras).some(function (x) { return x.a === pa.id && x.b === d.alvo && x.ate === c.rodada; })) pedido.bonus.push({ faces: 6, fonte: "Mirar (+d6)" });
      /* Não letal (Beta p. 23): desarmado já é; trocar o tipo custa −2 passos. */
      var desarmado = !arma;
      d.naoLetal = d.opcoes.naoLetal === true || (desarmado && d.opcoes.letal !== true);
      if ((d.opcoes.naoLetal === true && !desarmado) || (desarmado && d.opcoes.letal === true)) pedido.passos.push({ alvo: "pericia", n: -2, fonte: "Trocar dano letal/não letal (−2 passos)" });
      /* Lança de javali / lança de Sorcha: +1 passo. */
      if (arma && arma.efeitos.indexOf("passoPrimeiroAtaqueCena") >= 0 && !b.estado.usos["cena:primeiroAtaque:" + arma.id]) { pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (primeiro ataque da cena)" }); b.estado.usos["cena:primeiroAtaque:" + arma.id] = true; }
      if (arma && arma.efeitos.indexOf("passoContraQuemNaoAtacou") >= 0 && lista(e.combate.atacaramNaCena[d.alvo]).indexOf(pa.id) < 0) pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (alvo ainda não a atacou)" });
      /* Alongada: +1 passo no primeiro ataque contra quem não a atacou
         corpo a corpo nesta cena. */
      if (arma && !dist && lista(arma.props).indexOf("alongada") >= 0 && lista(c.atacaramNaCena[d.alvo]).indexOf(pa.id) < 0 && lista(c.atacaramNaCena[pa.id]).indexOf("corpo:" + d.alvo) < 0) pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (alongada)" });
      if (pa.tipo === "npc" && arma) d.danoArma = arma.dano;
      if (d.opcoes.pericia && dist && d.opcoes.pericia !== "pontaria") pedido.pericia = d.opcoes.pericia; /* pote de vespa: Sobrevivência */
    } else if (d.acao === "atrapalhar" || d.acao === "fintar") {
      pedido.tipo = "oposto"; pedido.dt = null;
    } else { pedido.tipo = "oposto"; pedido.dt = null; }
    if (d.acao === "escapar") { pedido.tipo = "oposto"; pedido.dt = null; pedido.manobra = !!d.ator && lista(e.combate.presos).some(function (x) { return x.vitima === d.ator; }); }
    GANCHOS.passosDeclaracao.forEach(function (fn) { lista(fn(e, fichas, pa, d)).forEach(function (x) { pedido.passos.push({ alvo: "pericia", n: x.n, fonte: x.fonte }); }); });
    /* Passos de rodada sobre o ator (atrapalhado, empurrado…). */
    if (pa.tipo === "pc") {
      var r0 = OPERACOES.teste(e, fichas, { quem: pa.personagemId, pedido: pedido, contexto: { combate: d.id }, confirmar: false }, { mestre: true, pode: [pa.personagemId] }, rolar, s, ctx);
      if (r0 && r0.ok === false) { d.estado = "declarada"; d.motivo = r0.motivo; return r0; }
      d.teste = s.resultado.teste;
      var t = e.testes.filter(function (x) { return x.id === d.teste; })[0];
      d.resultado = t ? t.resultado : null;
    } else {
      var mt = M().montar(b, pedido, {});
      if (!mt.ok) { d.motivo = mt.motivo; return; }
      var rl = M().rolar(mt.montagem, rolar);
      d.resultado = M().resolver(mt.montagem, rl, {});
      d.montagem = mt.montagem; d.rolagem = rl; d.trocas = [];
      registrarRolagem(e, pa.id, pa.nome, mt.montagem, d.resultado, s);
      ev(s, pa.nome + " · " + mt.montagem.rotulo + ": " + descreverResultado(d.resultado), pa.oculto);
    }
  }

  /* Prontidão sobre o dado de um NPC (Gamma p. 93): entre a rolagem e a
     aplicação da fase, em alcance curto, uma vez por rodada, e nunca um
     dado que deu 1. Só o servidor rola. */
  OPERACOES.prontidaoNpc = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid), c = e.combate;
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz quem tem a Prontidão." };
    var d = c.declaracoes.filter(function (x) { return x.id === o.declaracao; })[0], alvo = d ? participante(e, d.ator) : null;
    if (!c.ativo || !d || !alvo || alvo.tipo !== "npc" || (alvo.oculto && !papel.mestre) || d.rodada !== c.rodada || c.etapa !== "rolada" || d.estado !== "rolada" && d.estado !== "declarada" || !d.rolagem || !d.resultado) return { ok: false, motivo: "Esta rolagem não pode mais mudar." };
    var h = R().habilidadesDoTipo(b, "prontidao")[0];
    if (!h) return { ok: false, motivo: "Sem Prontidão." };
    if (b.estado.usos["rodada:prontidao:" + h.id] === c.rodada) return { ok: false, motivo: "Prontidão já foi usada nesta rodada." };
    if (o.alcanceCurto !== true) return { ok: false, motivo: "Confirme que o ser está em alcance curto." };
    var i = inteiro(o.indice, 0, d.montagem.dados.length - 1, 0), atual = d.resultado.dados[i].valor;
    if (atual === 1) return { ok: false, motivo: "Prontidão não rola de novo um dado que deu 1." };
    var pg = M().pagarCustos(b, { pd: R().motorDe(h, b).pd }); if (!pg.ok) return pg;
    b.estado.usos["rodada:prontidao:" + h.id] = c.rodada;
    var novo = rolar(d.montagem.dados[i].faces);
    d.trocas = lista(d.trocas).concat([{ indice: i, valor: novo, fonte: "Prontidão" }]);
    d.resultado = M().resolver(d.montagem, d.rolagem, { trocas: d.trocas });
    ev(s, nomeDe(fichas, pid) + ": Prontidão — o dado " + (i + 1) + " de " + alvo.nome + " sai de " + atual + " para " + novo + " (" + descreverResultado(d.resultado) + ").");
    log(e, s.eventos[s.eventos.length - 1].texto);
  };

  /* Aplicar a fase: 1ª chamada rola todas as declarações elegíveis; a
     2ª resolve tudo de uma vez (simultâneo) e passa à próxima fase. */
  OPERACOES.aplicarFase = function (e, fichas, o, papel, rolar, s, ctx) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var fase = faseAtual(e);
    if (!fase) return { ok: false, motivo: "Todas as fases desta rodada já passaram: avance a rodada." };
    var daFase = c.declaracoes.filter(function (d) { return d.fase === fase && d.rodada === c.rodada; });
    if (c.etapa === "declarar") {
      /* Elegibilidade no início da fase: quem caiu antes não age. */
      daFase.forEach(function (d) {
        var pa = participante(e, d.ator);
        var b = blocoDoAtor(e, fichas, pa);
        if (!pa || foraDeCombate(b)) { d.estado = "perdida"; ev(s, (pa ? pa.nome : "?") + " caiu antes da " + K().FASES[fase].nome + ": não age."); return; }
        if (d.estado === "declarada") rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx);
      });
      c.etapa = "rolada";
      ev(s, K().FASES[fase].nome + ": dados rolados. Escolhas pós-rolagem e Prontidão antes de aplicar.");
      log(e, "Rodada " + c.rodada + " · " + K().FASES[fase].nome + ": rolagens.");
      return;
    }
    /* Testes de PC ainda aguardando: valem como estão. */
    daFase.forEach(function (d) {
      if (!d.teste) return;
      var t = e.testes.filter(function (x) { return x.id === d.teste; })[0];
      if (t && t.estado === "aguardando") { finalizar(e, fichas, t, { mestre: true, pode: [t.quem] }, rolar, s, ctx); d.resultado = t.resultado; }
    });
    var danos = resolverFase(e, fichas, daFase, fase, rolar, s);
    /* Simultâneo: o dano de todos entra depois de todos resolvidos. */
    danos.forEach(function (x) {
      var pa = participante(e, x.alvo);
      var b = blocoDoAtor(e, fichas, pa);
      if (!b) return;
      var escolha = obj(o.armadura)[pa.id];
      var arm = (R().armaduraAtual(b) > 0 || R().armadurasContra(b, x.tipoDano, x.deFogo).length > 0) && (escolha === true || (escolha !== false && pa.armaduraAuto));
      var valorFinal = x.valor;
      if (pa.tipo === "npc" && pa.rd) { var ign = Math.min(pa.rd, x.ignoraRd || 0); var corte = pa.rd - ign; valorFinal = Math.max(0, x.valor - corte); if (corte || ign) ev(s, pa.nome + ": RD " + pa.rd + (ign ? " (" + ign + " ignorados)" : "") + " → " + valorFinal + " de dano.", pa.oculto); }
      var evd = M().aplicarDano(b, { valor: valorFinal, tipo: "fisico", tipoDano: x.tipoDano, deFogo: x.deFogo, naoLetal: x.naoLetal, externo: true, armadura: arm });
      evd.forEach(function (y) { ev(s, pa.nome + ": " + y.texto, pa.oculto); });
      log(e, pa.nome + ": " + evd.map(function (y) { return y.texto; }).join(" "), pa.oculto);
      if (x.vespa && M().pontos(b, "pv") > 0) {
        /* "Perde a próxima ação": a declarada mais adiante nesta rodada,
           ou a da rodada seguinte. */
        var adiante = c.declaracoes.filter(function (dd) { return dd.ator === pa.id && dd.rodada === c.rodada && dd.estado === "declarada" && c.ordemFases.indexOf(dd.fase) > c.fase; })[0];
        if (adiante) adiante.estado = "perdida"; else b.estado.perdeAcao = 2;
        ev(s, pa.nome + " perde a próxima ação espantando as vespas.", pa.oculto);
      }
      if (pa.tipo === "npc" && b.recursos.pv.atual <= 0) { b.estado.pendentes = []; b.estado.inconsciente = true; ev(s, pa.nome + (pa.objeto ? " foi destruído." : " está fora de combate."), pa.oculto); }
      GANCHOS.aoDano.forEach(function (fn) { fn(e, fichas, pa, b, x, s); });
    });
    /* Erguer-se e trocar de zona não têm teste. */
    daFase.forEach(function (d) {
      var pa = participante(e, d.ator), b = blocoDoAtor(e, fichas, pa);
      if (!b || d.estado !== "rolada") return;
      if (d.acao === "erguer" && b.estado.caido) { b.estado.caido = false; ev(s, pa.nome + " se levanta.", pa.oculto); }
    });
    daFase.forEach(function (d) { if (d.estado === "rolada") d.estado = "aplicada"; });
    c.fase++;
    c.etapa = "declarar";
    ev(s, K().FASES[fase].nome + " aplicada." + (c.fase >= c.ordemFases.length ? " Fim das fases desta rodada." : ""));
  };

  function resolverFase(e, fichas, daFase, fase, rolar, s) {
    var c = e.combate;
    var danos = [];
    var ataques = daFase.filter(function (d) { return d.resultado && (d.acao === "agredirCorpo" || d.acao === "agredirDistancia" || K().ACOES_COMBATE[d.acao].manobra) && d.estado !== "perdida"; });
    var defesas = c.declaracoes.filter(function (d) { return d.acao === "defender" && d.rodada === c.rodada && d.resultado; });
    var tratados = {};
    ataques.forEach(function (d) {
      if (tratados[d.id]) return;
      var at = participante(e, d.ator), alvo = participante(e, d.alvo);
      if (!at || !alvo) return;
      var bAt = blocoDoAtor(e, fichas, at), bAl = blocoDoAtor(e, fichas, alvo);
      var dt = K().ACOES_COMBATE[d.acao].manobra ? 0 : d.montagem ? d.montagem.dt : (testeDe(e, d) ? testeDe(e, d).montagem.dt : 7);
      var arma = armaDe(e, at, bAt, d);
      if (d.fase === "corpo") { (c.corpoNaRodada[at.id] = c.corpoNaRodada[at.id] || []).push(alvo.id); (c.corpoNaRodada[alvo.id] = c.corpoNaRodada[alvo.id] || []).push(at.id); }
      (c.atacaramNaCena[alvo.id] = c.atacaramNaCena[alvo.id] || []).push(at.id);
      if (d.fase === "corpo") c.atacaramNaCena[alvo.id].push("corpo:" + at.id);
      /* Desvio ao atirar em corpo a corpo (ímpar: o ataque vai para quem
         o alvo enfrentou na rodada anterior). */
      if (d.desvio) {
        var dd = rolar(6);
        if (dd % 2 === 1) { var outros = lista(c.corpoAnterior[alvo.id]); if (outros.length) { var novo = participante(e, outros[(rolar(outros.length) - 1) % outros.length]); if (novo) { ev(s, d.nome + ": d6 = " + dd + " (ímpar) — o disparo vai para " + novo.nome + "."); alvo = novo; bAl = blocoDoAtor(e, fichas, novo); } } }
      }
      /* Disparo contra quem está na manobra agarrar: um dado 1 ou 2 acerta o
         outro envolvido (Gamma p. 67). */
      if (d.fase === "distancia" && d.resultado.dados.some(function (x) { return x.valor <= 2; })) {
        var no = lista(c.presos).filter(function (x) { return x.vitima === alvo.id || x.por === alvo.id; })[0], outro = no ? participante(e, no.vitima === alvo.id ? no.por : no.vitima) : null;
        if (outro) { ev(s, d.nome + ": um dado 1 ou 2 — o disparo vai para " + outro.nome + "."); alvo = outro; bAl = blocoDoAtor(e, fichas, outro); }
      }
      if (at.tipo === "pc" && arma && arma.maos && arma.alcance === "corpo" && d.fase === "distancia") delete arma.empunhado;
      /* Ataque mútuo corpo a corpo: teste oposto. */
      var mutuo = d.fase === "corpo" ? ataques.filter(function (x) { return x.ator === alvo.id && x.alvo === at.id && x.fase === "corpo" && !tratados[x.id] && !K().ACOES_COMBATE[x.acao].manobra; })[0] : null;
      if (K().ACOES_COMBATE[d.acao].manobra) mutuo = null;
      if (mutuo) {
        tratados[mutuo.id] = true;
        var dtB = mutuo.montagem ? mutuo.montagem.dt : (testeDe(e, mutuo) ? testeDe(e, mutuo).montagem.dt : 7);
        var r = M().ataqueMutuo(d.resultado, mutuo.resultado, dt, dtB);
        ev(s, "Ataque mútuo: " + at.nome + " " + d.resultado.total + " × " + alvo.nome + " " + mutuo.resultado.total + (r.vencedor === "empate" ? " — empate" : " — vence " + (r.vencedor === "a" ? at.nome : alvo.nome)) + ".");
        if (r.acertaA) danos = danos.concat(golpe(e, fichas, d, at, bAt, alvo, bAl, arma, d.resultado, s, mutuo.resultado, rolar));
        if (r.acertaB) danos = danos.concat(golpe(e, fichas, mutuo, alvo, bAl, at, bAt, armaDe(e, alvo, bAl, mutuo), mutuo.resultado, s, d.resultado, rolar));
        if (!r.acertaA && !r.acertaB) ev(s, "Ninguém atinge a DT: os dois erram.");
        tratados[d.id] = true;
        return;
      }
      tratados[d.id] = true;
      /* Defender-se contra este ataque. */
      var def = defesas.filter(function (x) { return x.ator === alvo.id && (!x.alvo || x.alvo === at.id) && !(obj(x.opcoes).comLuta && d.fase !== "corpo"); })[0];
      if (def) {
        var v = M().opor(def.resultado, d.resultado, rolar);
        ev(s, alvo.nome + " se defende (" + def.resultado.total + " × " + d.resultado.total + ")" + (v === "a" ? ": evita o ataque." : ": não evita."));
        if (v === "a") return;
      }
      /* Esquiva (Rowan): uma vez por rodada, ação livre automática. */
      var hesq = bAl ? R().habilidadesDoTipo(bAl, "esquiva")[0] : null;
      if (hesq && alvo.esquivaAuto && bAl.estado.usos["rodada:" + hesq.id] !== c.rodada) {
        bAl.estado.usos["rodada:" + hesq.id] = c.rodada;
        var me = M().montar(bAl, { pericia: "acrobacia", tipo: "oposto", dt: null, rotulo: hesq.nome }, {});
        if (me.ok) {
          var re = M().resolver(me.montagem, M().rolar(me.montagem, rolar), {});
          registrarRolagem(e, alvo.id, alvo.nome, me.montagem, re, s);
          var ve = M().opor(re, d.resultado, rolar);
          ev(s, alvo.nome + " · " + hesq.nome + ": " + descreverResultado(re) + (ve === "a" ? " — evita o ataque." : " — não evita."));
          if (ve === "a") return;
        }
      }
      /* Quem se movimenta pode evitar um ataque corpo a corpo com Acrobacia
         ou Atletismo (Gamma p. 66): usa a melhor das duas. */
      if (d.fase === "corpo" && bAl && !foraDeCombate(bAl) && c.declaracoes.some(function (x) { return x.ator === alvo.id && x.rodada === c.rodada && x.acao === "mover" && x.estado !== "perdida"; })) {
        var melhor = ["acrobacia", "atletismo"].map(function (k) { var p = R().pericia(bAl, k); return { k: k, f: p ? R().dadoDaPericia(bAl, p) : 0 }; }).sort(function (x, y) { return y.f - x.f; })[0];
        var mv = M().montar(bAl, { pericia: melhor.k, tipo: "oposto", dt: null, rotulo: "Movimentar-se (evitar o ataque)" }, {});
        if (mv.ok) {
          var rv = M().resolver(mv.montagem, M().rolar(mv.montagem, rolar), {});
          registrarRolagem(e, alvo.id, alvo.nome, mv.montagem, rv, s);
          var vv = M().opor(rv, d.resultado, rolar);
          ev(s, alvo.nome + " em movimento: " + descreverResultado(rv) + (vv === "a" ? " — evita o ataque." : " — não evita."));
          if (vv === "a") return;
        }
      }
      var alcanca = K().ACOES_COMBATE[d.acao].manobra || d.resultado.critico || (!d.resultado.falhaCritica && d.resultado.total >= dt);
      if (!alcanca) { ev(s, at.nome + " erra " + alvo.nome + " (" + d.resultado.total + " vs DT " + dt + ")."); return; }
      if (K().ACOES_COMBATE[d.acao].manobra) {
        /* O alvo resiste com o próprio ataque corpo a corpo ou com a melhor
           entre Acrobacia e Luta. */
        var seu = daFase.filter(function (x) { return x.ator === alvo.id && x.alvo === at.id && x.resultado && x.fase === "corpo"; })[0];
        var resiste = ["acrobacia", "luta"].map(function (k) { var p = R().pericia(bAl, k); return { k: k, f: p ? R().dadoDaPericia(bAl, p) : 0 }; }).sort(function (x, y) { return y.f - x.f; })[0].k;
        var mo = seu ? { ok: false } : M().montar(bAl, { pericia: resiste, tipo: "oposto", dt: null, rotulo: "Resistir a " + K().ACOES_COMBATE[d.acao].nome }, {});
        var rm = seu ? seu.resultado : mo.ok ? M().resolver(mo.montagem, M().rolar(mo.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
        if (mo.ok) registrarRolagem(e, alvo.id, alvo.nome, mo.montagem, rm, s);
        var vm = M().opor(d.resultado, rm, rolar);
        ev(s, at.nome + " tenta " + K().ACOES_COMBATE[d.acao].nome + " em " + alvo.nome + " (" + d.resultado.total + " × " + rm.total + "): " + (vm === "a" ? "consegue." : "não consegue."));
        if (vm !== "a") return;
        var margem = d.resultado.total - rm.total;
        if (d.acao === "derrubar") { bAl.estado.caido = true; if (margem >= 5) danos.push({ alvo: alvo.id, valor: d.resultado.rb, naoLetal: false, tipoDano: "impacto" }); }
        if (d.acao === "empurrar" && margem >= 5) { bAl.estado.caido = true; ev(s, alvo.nome + " cai com o empurrão."); }
        if (d.acao === "agarrar") {
          if (presoPor(e, at.id, alvo.id)) danos.push({ alvo: alvo.id, valor: d.resultado.ra, naoLetal: false, tipoDano: "impacto", ator: at.id });
          else { soltarPreso(e, fichas, alvo.id); c.presos.push({ vitima: alvo.id, por: at.id }); R().darCondicao(bAl, "agarrado", { fonte: "Agarrado por " + at.nome }); ev(s, alvo.nome + " está agarrado(a) por " + at.nome + "."); }
        }
        if (d.acao === "desarmar") {
          var tira = lista(bAl.itens).filter(function (i) { return i.empunhado; })[0];
          if (tira) delete tira.empunhado;
          ev(s, alvo.nome + " larga " + (tira ? tira.nome : "o que empunhava") + (margem >= 5 ? "; " + at.nome + " pode pegar (com uma mão livre) ou arremessar." : "."));
        }
        if (d.acao === "quebrar") ev(s, "O item de " + alvo.nome + " sofre " + M().dano(d.resultado, arma, [], true).valor + " de dano.");
        return;
      }
      danos = danos.concat(golpe(e, fichas, d, at, bAt, alvo, bAl, arma, d.resultado, s, null, rolar));
    });
    /* Gerais: atrapalhar, fintar, mirar. */
    daFase.filter(function (d) { return d.resultado && (d.acao === "atrapalhar" || d.acao === "fintar"); }).forEach(function (d) {
      var alvo = participante(e, d.alvo), bAl = blocoDoAtor(e, fichas, alvo);
      if (!alvo || !bAl) return;
      var mo = M().montar(bAl, { pericia: d.acao === "atrapalhar" ? "percepcao" : "intuicao", tipo: "oposto", dt: null, rotulo: d.acao === "atrapalhar" ? "Percepção (resistir)" : "Intuição (resistir)" }, {});
      var rr = mo.ok ? M().resolver(mo.montagem, M().rolar(mo.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
      var v = M().opor(d.resultado, rr, rolar);
      if (v !== "a") { ev(s, d.nome + " não consegue " + (d.acao === "atrapalhar" ? "atrapalhar" : "fintar") + " " + alvo.nome + "."); return; }
      if (d.acao === "atrapalhar") { bAl.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: -1, faces: 0, expira: "rodada", fonte: "Atrapalhado por " + d.nome, d20: false }); ev(s, alvo.nome + " foi atrapalhado: −1 passo em todos os testes até o fim da rodada."); }
      else { c.fintas.push({ a: d.ator, b: d.alvo, de: c.rodada, ate: c.rodada + 1 }); ev(s, d.nome + " finta " + alvo.nome + ": +2 passos no próximo ataque contra ele (até o fim da próxima rodada)."); }
    });
    daFase.filter(function (d) { return d.acao === "mirar" && d.alvo; }).forEach(function (d) { c.miras.push({ a: d.ator, b: d.alvo, de: c.rodada, ate: c.rodada + 1 }); ev(s, d.nome + " mira: +d6 no ataque à distância na próxima rodada."); });
    /* Escapar (v9.1): os ganchos resolvem contra quem agarra. */
    daFase.filter(function (d) { return d.resultado && d.acao === "escapar"; }).forEach(function (d) {
      var preso = lista(c.presos).filter(function (x) { return x.vitima === d.ator || (d.alvo && x.vitima === d.alvo); })[0];
      if (preso) {
        var por = participante(e, preso.por), bPor = blocoDoAtor(e, fichas, por), vit = participante(e, preso.vitima);
        var ms = bPor ? M().montar(bPor, { pericia: "luta", tipo: "oposto", manobra: true, dt: null, rotulo: "Luta (segurar)" }, {}) : { ok: false };
        var rs = ms.ok ? M().resolver(ms.montagem, M().rolar(ms.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
        if (ms.ok) registrarRolagem(e, por.id, por.nome, ms.montagem, rs, s);
        var ganhou = M().opor(d.resultado, rs, rolar) === "a";
        if (ganhou) soltarPreso(e, fichas, preso.vitima);
        ev(s, d.nome + (ganhou ? " solta " : " não consegue soltar ") + (d.ator === preso.vitima ? "-se" : vit ? vit.nome : "?") + " (" + d.resultado.total + " × " + rs.total + ").");
        return;
      }
      GANCHOS.aoAtaque.forEach(function (fn) { fn(e, fichas, d, null, null, rolar, s, "escapar"); });
    });
    return danos;
  }
  function testeDe(e, d) { return d.teste ? e.testes.filter(function (x) { return x.id === d.teste; })[0] : null; }
  function armaDe(e, pa, b, d) {
    if (!pa || !b) return null;
    if (pa.tipo === "pc") return lista(b.itens).filter(function (i) { return i.id === d.arma; })[0] || null;
    return lista(pa.ataques).filter(function (i) { return i.id === d.arma; })[0] || lista(pa.ataques).filter(function (i) { return i.alcance === (d.fase === "distancia" ? "distancia" : "corpo"); })[0] || null;
  }
  /* O dano de um acerto: RA + arma (duas maiores no crítico Beta);
     Para Bellum; o escudo de Sorcha no oposto perdido. */
  function golpe(e, fichas, d, at, bAt, alvo, bAl, arma, res, s, resDoAlvo, rolar) {
    /* Ataque com efeito próprio (Afogar): o gancho decide; true = sem dano. */
    if (arma && lista(arma.efeitos).length && GANCHOS.aoAtaque.some(function (fn) { return fn(e, fichas, d, at, alvo, null, s, "acerto", arma) === true; })) return [];
    var extras = [];
    if (arma && arma.categoria) R().habilidadesDoTipo(bAt, "danoPorCategoria").forEach(function (h) { var m = R().motorDe(h, bAt); if (m.categoria === arma.categoria) extras.push({ valor: m.valor, fonte: h.nome }); });
    var props = arma ? lista(arma.props) : [];
    /* Rajada: os d4 escolhidos; um 1 faz o ataque errar (Gamma p. 84). */
    if (d.fase === "distancia" && Number(d.opcoes && d.opcoes.rajada) > 0 && props.indexOf("rajada") >= 0) {
      var rj = []; for (var q = 0; q < Math.min(10, Math.floor(Number(d.opcoes.rajada))); q++) rj.push(rolar(4));
      if (rj.indexOf(1) >= 0) { ev(s, at.nome + " · rajada: " + rj.join(", ") + " — saiu 1, o ataque erra."); return []; }
      extras.push({ valor: rj.reduce(function (x, y) { return x + y; }, 0), fonte: "rajada (" + rj.join(", ") + ")" });
    }
    if (res.critico && props.indexOf("cruel") >= 0) { var cr = rolar(6); extras.push({ valor: cr, fonte: "cruel" }); }
    if (props.indexOf("adaptavel") >= 0 && d.opcoes && d.opcoes.duasMaos === true) extras.push({ valor: 1, fonte: "duas mãos" });
    if (arma && arma.semDano) {
      if (arma.atordoa && bAl) {
        var ma = M().montar(bAl, { atributo: "fisico", pericia: "vigor", dt: arma.atordoa.dt, rotulo: "Resistir a " + arma.nome }, {});
        var rt = ma.ok ? M().resolver(ma.montagem, M().rolar(ma.montagem, rolar), {}) : { sucesso: false, total: 0 };
        if (ma.ok) registrarRolagem(e, alvo.id, alvo.nome, ma.montagem, rt, s);
        if (rt.sucesso) ev(s, at.nome + " acerta " + alvo.nome + " com " + arma.nome + ", que resiste (" + rt.total + " vs DT " + arma.atordoa.dt + ").");
        else { bAl.estado.perdeAcao = 2; ev(s, at.nome + " acerta " + alvo.nome + ": atordoado(a) por " + arma.atordoa.rodadas + " rodada."); }
      } else ev(s, at.nome + " acerta " + alvo.nome + ": sem dano.");
      return [];
    }
    var dn = M().dano(res, d.vespa ? { dano: 1 } : arma, extras, true);
    var valor = dn.valor;
    if (resDoAlvo && bAl && lista(bAl.itens).some(function (i) { return i.efeitos.indexOf("escudo") >= 0; }) && resDoAlvo.total >= 7) {
      valor = Math.max(0, valor - resDoAlvo.rb);
      ev(s, alvo.nome + " · Escudo: −" + resDoAlvo.rb + " (rolagem baixa) no dano.");
    }
    ev(s, at.nome + " acerta " + alvo.nome + ": " + (res.critico ? "duas maiores " + dn.base : "RA " + dn.base) + (dn.arma ? " + " + dn.arma : "") + (extras.length ? " + " + extras.map(function (x) { return x.valor + " " + x.fonte; }).join(" + ") : "") + " = " + valor + " de dano.");
    var ignora = arma ? lista(arma.efeitos).map(function (x) { var m = /^ignoraRd:(\d+)$/.exec(x); return m ? Number(m[1]) : 0; }).reduce(function (a, b) { return Math.max(a, b); }, 0) : 0;
    if (props.indexOf("pungente") >= 0) ignora += 5;
    return [{ alvo: alvo.id, valor: valor, tipoDano: arma ? arma.tipoDano || "" : d.vespa ? "" : "impacto", deFogo: props.indexOf("fogo") >= 0, naoLetal: !!d.naoLetal, vespa: !!d.vespa, ignoraRd: ignora, atordoa: !!(arma && lista(arma.efeitos).indexOf("atordoa") >= 0), ator: at.id, arma: arma ? arma.id : "" }];
  }

  OPERACOES.proximaRodada = function (e, fichas, o, p, rolar, s) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var rodada = c.rodada;
    /* A rodada pedida é a atual: o mesmo pedido de outra janela não encerra duas. */
    if (o.rodada !== undefined && o.rodada !== null && Number(o.rodada) !== rodada) return { ok: false, motivo: "A rodada " + o.rodada + " já foi encerrada." };
    GANCHOS.fimDeRodadaCombate.forEach(function (fn) { fn(e, fichas, rodada, rolar, s); });
    c.participantes.forEach(function (pa) {
      var b = blocoDoAtor(e, fichas, pa);
      if (!b) return;
      M().fimDeRodada(b, rodada, rolar).forEach(function (x) { ev(s, pa.nome + ": " + x.texto, pa.oculto); log(e, pa.nome + ": " + x.texto, pa.oculto); });
      if (pa.tipo === "npc" && b.recursos.pv.atual <= 0) { b.estado.pendentes = []; b.estado.inconsciente = true; }
      /* Agarre acaba se um dos dois cai ou sai. */
      lista(c.presos).slice().forEach(function (x) { if ((x.vitima === pa.id || x.por === pa.id) && foraDeCombate(b)) soltarPreso(e, fichas, x.vitima); });
    });
    /* Troca de zona: no fim da rodada, para quem se movimentou. */
    c.declaracoes.forEach(function (d) { if (d.rodada === rodada && d.acao === "mover" && d.estado !== "perdida" && Number(obj(d.opcoes).zona) >= 1) { c.zonas[d.ator] = inteiro(d.opcoes.zona, 1, 3, 1); var m = participante(e, d.ator); if (m) ev(s, m.nome + " chega à zona " + c.zonas[d.ator] + ".", m.oculto); } });
    c.corpoAnterior = c.corpoNaRodada; c.corpoNaRodada = {};
    c.rodada = rodada + 1; c.fase = 0; c.etapa = "declarar"; c.agiu = {};
    c.miras = c.miras.filter(function (x) { return x.ate >= c.rodada; });
    c.fintas = c.fintas.filter(function (x) { return x.ate >= c.rodada; });
    c.declaracoes = c.declaracoes.filter(function (d) { return d.rodada >= rodada; }).slice(-40);
    log(e, "Rodada " + c.rodada + ".");
    ev(s, "Rodada " + c.rodada + ".");
    c.participantes.forEach(function (pa) {
      var b = blocoDoAtor(e, fichas, pa);
      if (!b || foraDeCombate(b) || !R().condicao(b, "confuso")) return;
      var d6 = rolar(6);
      if (d6 === 6) R().tirarCondicao(b, "confuso");
      ev(s, pa.nome + " · confuso (d6 = " + d6 + "): " + K().CONFUSAO[d6], pa.oculto);
    });
    GANCHOS.inicioDeRodadaCombate.forEach(function (fn) { fn(e, fichas, c.rodada, rolar, s); });
  };
  /* As escolhas de quem joga sobre o próprio participante. */
  OPERACOES.configurarParticipante = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa) return { ok: false, motivo: "Participante não encontrado." };
    if (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId)) return { ok: false, motivo: "Sem permissão." };
    if (o.esquivaAuto !== undefined) pa.esquivaAuto = o.esquivaAuto === true;
    if (o.armaduraAuto !== undefined) pa.armaduraAuto = o.armaduraAuto === true;
    if (papel.mestre && o.oculto !== undefined) pa.oculto = o.oculto === true;
    if (papel.mestre && o.zona !== undefined) e.combate.zonas[pa.id] = inteiro(o.zona, 1, 3, 1);
    ev(s, pa.nome + ": preferências de combate salvas.");
  };
  OPERACOES.encerrarCombate = function (e, fichas, o, p, rolar, s) {
    lista(e.combate.presos).slice().forEach(function (x) { soltarPreso(e, fichas, x.vitima); });
    if (e.combate.ativo) semAcaoExtra(fichas);
    e.combate.ativo = false;
    log(e, "Fim do combate.");
    ev(s, "Fim do combate (os efeitos de cena seguem até a próxima cena).");
  };

  /* ---------------------------------------------------------------
     COMBATE · ALPHA SIMPLIFICADO (p. 26)
     --------------------------------------------------------------- */
  /* v9.4: o conflito simplificado do Alpha (p. 26) não inicia ações
     novas — nem chamado direto, nem por uma aba antiga. As cenas usam o
     combate em fases (três; quatro onde o encontro manda). */
  OPERACOES.conflitoAlpha = function () {
    return { ok: false, motivo: "O conflito simplificado do Alpha foi substituído pelo combate em fases das regras unificadas: inicie um combate." };
  };

  /* ---------------------------------------------------------------
     A VISTA DO JOGADOR — sem soluções nem notas privadas
     --------------------------------------------------------------- */
  /* `ctx.documentos`: { id: nome } dos que esta conta PODE ver. Fora dali a
     pista vai sem sinal nenhum de que há um documento. A ligação é a de agora
     (a do quadro); a guardada na pista vale quando o ponto já saiu. */
  function documentoDaPista(e, d) {
    var q = null;
    if (d.pista) e.investigacao.pontos.forEach(function (p) { lista(p.pistas).forEach(function (x) { if (x.id === d.pista) q = x; }); });
    return (q ? q.documentoId : d.documentoId) || "";
  }
  /* Os documentos que alguma pista cita: sem nenhum, ninguém precisa lê-los. */
  function documentosLigados(e) {
    var ids = {};
    function anotar(x) { if (x.documentoId) ids[x.documentoId] = true; }
    e.investigacao.pontos.forEach(function (p) { p.pistas.forEach(anotar); });
    Object.keys(e.investigacao.descobertas).forEach(function (pid) { e.investigacao.descobertas[pid].forEach(anotar); });
    lista(obj(e.proc).grupo).forEach(anotar);
    return Object.keys(ids);
  }
  function pistaParaJogador(e, d, ctx) {
    var v = copiar(d), docs = obj(obj(ctx).documentos), idD = documentoDaPista(e, d);
    delete v.documentoId;
    if (idD && Object.prototype.hasOwnProperty.call(docs, idD)) v.documento = { id: idD, nome: docs[idD] };
    return v;
  }
  function vista(e, papel, ctx) {
    var v = copiar(e);
    var meus = lista(papel.pode);
    v.privado = [];
    v.investigacao.pontos = e.investigacao.pontos.filter(function (p) { return p.revelado; }).map(function (p) {
      return { id: p.id, nome: p.nome, descricao: p.descricao, revelado: true, pericias: periciasDoPonto(p) };
    });
    var desc = {};
    meus.forEach(function (pid) { if (e.investigacao.descobertas[pid]) desc[pid] = e.investigacao.descobertas[pid].map(function (d) { return pistaParaJogador(e, d, ctx); }); });
    v.investigacao.descobertas = desc;
    v.investigacao.solicitacoes = e.investigacao.solicitacoes.filter(function (x) { return meus.indexOf(x.quem) >= 0 || meus.indexOf(x.aliado) >= 0; });
    v.pedidos = e.pedidos.map(function (p) { var q = copiar(p); if (q.oculto) q.dt = null; return q; });
    v.combate.participantes = e.combate.participantes.filter(function (p) { return !p.oculto; }).map(function (p) {
      if (p.tipo === "pc") return copiar(p);
      var b = p.bloco;
      var fora = foraDeCombate(b);
      return { id: p.id, tipo: "npc", nome: p.nome, oculto: false, situacao: fora ? "fora de combate" : b.estado.caido ? "caído" : b.recursos.pv.atual <= b.recursos.pv.max / 2 ? "ferido" : "de pé" };
    });
    var ocultos = e.combate.participantes.filter(function (p) { return p.oculto; }).map(function (p) { return p.id; });
    v.combate.declaracoes = e.combate.declaracoes.filter(function (d) { return ocultos.indexOf(d.ator) < 0; }).map(function (d) { var q = copiar(d); delete q.montagem; delete q.rolagem; return q; });
    v.combate.presos = lista(e.combate.presos).filter(function (x) { return ocultos.indexOf(x.vitima) < 0 && ocultos.indexOf(x.por) < 0; });
    Object.keys(v.combate.zonas || {}).forEach(function (k) { if (ocultos.indexOf(k) >= 0) delete v.combate.zonas[k]; });
    v.rolagens = e.rolagens.filter(function (r) { return ocultos.indexOf(r.quem) < 0; });
    GANCHOS.vista.forEach(function (fn) { fn(v, e, papel, ctx); });
    return v;
  }

  /* Um estado local (ficha sem campanha), na ambientação da ficha. */
  function local(ambientacao) { return estadoVazio(ambientacao); }

  global.RAMAOrdem2Mesa = {
    VERSAO: VERSAO,
    OPS_DO_MESTRE: OPS_DO_MESTRE, OPS_DO_PERSONAGEM: OPS_DO_PERSONAGEM, OPS_COM_REV: OPS_COM_REV,
    estadoVazio: estadoVazio, normalizar: normalizar, local: local,
    aplicar: aplicar, daqui: daqui, fichasDaOperacao: fichasDaOperacao, vista: vista, pistaParaJogador: pistaParaJogador, documentoDaPista: documentoDaPista, documentosLigados: documentosLigados, opcoesPos: opcoesPos,
    participante: participante, participanteDoPersonagem: participanteDoPersonagem, blocoDoAtor: blocoDoAtor,
    faseAtual: faseAtual, podeAtrasar: podeAtrasar, presoPor: presoPor, CENAS: CENAS, podeDeclarar: podeDeclarar, periciasDoPonto: periciasDoPonto, descreverResultado: descreverResultado,
    passosDeAjuda: passosDeAjuda, pedidoQueVolta: pedidoQueVolta, ondeVale: ondeVale, jaGravou: jaGravou, mesmaCena: mesmaCena, comecoDoUso: comecoDoUso, parcelasDaCura: parcelasDaCura,
    /* v9.1 */
    GANCHOS: GANCHOS, gancho: gancho, registrarOperacao: registrarOperacao, OPERACOES: OPERACOES,
    normalizarPonto: normalizarPontoV91, novoNpc: novoNpc, combateVazio: combateVazio, foraDeCombate: foraDeCombate, reordenarFases: reordenarFases,
    podeAgir: podeAgir, bloco: bloco, nomeDe: nomeDe, registrarRolagem: registrarRolagem, log: log, ev: ev, finalizar: finalizar,
    revelar: revelar, pistaCabe: pistaCabe, OPS_SEM_FICHA: OPS_SEM_FICHA,
  };
})(typeof window !== "undefined" ? window : globalThis);
