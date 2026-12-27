/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · procedimentos
   de cena
   ---------------------------------------------------------------------
   O que o site resolve numa cena — contadores, testes e efeitos —
   enquanto o Mestre decide narrativa e revelações. Tudo é montado na
   mesa, pelo Mestre: nenhuma missão pronta vem com o site. Entra pela
   MESMA porta (RAMAOrdem2Mesa.aplicar), registrado aqui como operações e
   ganchos; o servidor roda esta cópia com o rolador dele.

     quadro        revelar uma pista a personagens ou ao grupo e, se o
                   Mestre pedir, compartilhar o documento ligado a ela
     desafios      destrancar (senha secreta, alto/baixo/exato), arrombar
                   (1 PV, RA até a PA), alcançar seguro/arriscado,
                   sustentar (1 PV, −1 passo por rodada), equilíbrio (2d10
                   e reserva de d4), escalar (acumular), hack técnico e
                   social, pergunta e resposta
     ferramentas   posse, cargas, leitura por ponto, laser, rádio
                   (Tecnologia tira os falsos), laboratório (4–6 dados em
                   sequência, fora do teto de 4) e o compêndio
     rodadas       sobrecarga por ambiente, uma vez por rodada, com
                   suspensão; afogamento; ondas; perseguição; esconderijo —
                   encerrar a rodada leva o número dela
     preparados    efeitos em grupo e encontros em etapas, com ondas
     ameaças       ações especiais e efeitos das criaturas do catálogo

   Uma pista não revelada, uma senha, uma resposta certa e os bastidores
   do encontro nunca entram na VISTA do jogador.
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function M() { return global.RAMAOrdem2Motor; }
  function ME() { return global.RAMAOrdem2Mesa; }
  function A() { return global.RAMAOrdem2Ameacas; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { return R().inteiro(v, a, b, p); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }
  function agora(ctx) { return ctx && ctx.agora ? new Date(ctx.agora) : new Date(); }

  var VERSAO = 1;

  /* ---------------------------------------------------------------
     O ESTADO (e.proc)
     --------------------------------------------------------------- */
  function procVazio() {
    return {
      versao: VERSAO,
      rodada: 1, encerradas: [], presentes: [], grupo: [],
      ferramentas: { posse: {}, cargas: {}, disponiveis: [] },
      compendium: { portador: "", permitidos: [] },
      desafios: [], tabelas: [], agarres: [], tributos: [],
      encontro: null, perseguicao: null, esconderijo: null, relatorio: {},
      preparados: { efeitos: [], encontros: [] },
    };
  }
  /* Uma mesa guardada quando havia missões prontas perde aqui o que era
     delas (desafios, tabelas, encontro, perseguição e furtividade que o
     Mestre não montou). O resto fica, e abrir de novo não tira mais nada. */
  function normalizarProc(bruto) {
    var b = obj(bruto), v = procVazio();
    v.rodada = inteiro(b.rodada, 1, 100000, 1);
    v.encerradas = lista(b.encerradas).map(function (n) { return inteiro(n, 0, 100000, 0); }).slice(-60);
    v.presentes = lista(b.presentes).map(String).slice(0, 12);
    v.grupo = lista(b.grupo).map(function (x) { var o = obj(x); return { id: texto(o.id, 80) || id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80), documentoId: texto(o.documentoId, 80) }; }).slice(-120);
    var fe = obj(b.ferramentas);
    v.ferramentas = { posse: {}, cargas: {}, disponiveis: lista(fe.disponiveis).filter(function (f) { return K().FERRAMENTAS[f]; }) };
    Object.keys(obj(fe.posse)).forEach(function (f) { if (K().FERRAMENTAS[f]) v.ferramentas.posse[f] = texto(fe.posse[f], 80); });
    Object.keys(obj(fe.cargas)).forEach(function (f) { if (K().FERRAMENTAS[f]) v.ferramentas.cargas[f] = inteiro(fe.cargas[f], 0, 99, 0); });
    var co = obj(b.compendium);
    v.compendium = { portador: texto(co.portador, 80), permitidos: lista(co.permitidos).map(String).slice(0, 12) };
    v.desafios = lista(b.desafios).map(normalizarDesafio).filter(Boolean).slice(0, 60);
    v.tabelas = lista(b.tabelas).filter(function (t) { return obj(t).id === "sobrecarga-gamma"; }).map(normalizarTabela).filter(Boolean).slice(0, 1);
    v.agarres = lista(b.agarres).map(function (x) { var o = obj(x); return o.vitima && o.por ? { vitima: texto(o.vitima, 80), por: texto(o.por, 80), desde: inteiro(o.desde, 0, 100000, 0), dano: lista(o.dano).length ? [inteiro(o.dano[0], 1, 9, 1), inteiro(o.dano[1], 2, 20, 6)] : [1, 6], soltouEm: inteiro(o.soltouEm, 0, 100000, 0) } : null; }).filter(Boolean).slice(0, 20);
    v.tributos = lista(b.tributos).map(function (t) { return texto(t, 100); }).slice(-20);
    Object.keys(obj(b.relatorio)).forEach(function (k) { if (K().RELATORIO.some(function (r) { return r.id === k; })) { var q = obj(b.relatorio[k]); v.relatorio[k] = { texto: texto(q.texto, 3000), v: inteiro(q.v, 0, 1000000, 0), por: texto(q.por, 120) }; } });
    v.encontro = obj(obj(b.encontro).config).proprio === true ? copiar(b.encontro) : null;
    if (v.encontro) delete v.encontro.daCena;
    v.perseguicao = obj(obj(b.perseguicao).config).regra === "gamma" ? copiar(b.perseguicao) : null;
    v.esconderijo = obj(b.esconderijo).algoz ? copiar(b.esconderijo) : null;
    v.preparados = normalizarPreparados(b.preparados);
    return v;
  }
  function normalizarDesafio(x) {
    var d = obj(x);
    if (!ACOES_DESAFIO[d.tipo] || (d.tipo !== "laboratorio" && obj(d.config).regra !== "gamma")) return null;
    return {
      id: texto(d.id, 80) || id(), tipo: texto(d.tipo, 30), nome: texto(d.nome, 120) || "Desafio",
      ponto: texto(d.ponto, 80), publico: d.publico === true,
      estado: ["aberto", "vencido", "danificado", "bloqueado", "encerrado"].indexOf(d.estado) >= 0 ? d.estado : "aberto",
      config: copiar(obj(d.config)), segredo: copiar(obj(d.segredo)), por: copiar(obj(d.por)), dados: copiar(obj(d.dados)),
      historico: lista(d.historico).map(function (h) { return texto(h, 300); }).slice(-30),
    };
  }
  /* ---------------------------------------------------------------
     O QUE O MESTRE PREPARA (e.proc.preparados)
     Efeitos em grupo e encontros em etapas, montados na mesa e
     guardados na campanha. Só o Mestre recebe; usar é copiar: mudar o
     preparado não mexe no que já começou.
     --------------------------------------------------------------- */
  var MAX_EFEITOS = 12, MAX_ENCONTROS = 6, MAX_ETAPAS = 8, MAX_FICHAS = 3;
  /* A mesa inteira mora numa célula: o preparado não pode tomar o lugar dela. */
  var MAX_PREPARADOS = 10000;
  /* "2d6", "1d4+1" ou um número; qualquer outra coisa não é dano. */
  function dadoValido(v) {
    var t = texto(v, 20).replace(/\s/g, "").toLowerCase();
    if (/^0+$/.test(t)) return "";
    var m = /^(\d{0,2})d(\d{1,3})([+-]\d{1,2})?$/.exec(t);
    if (m) return (m[1] === "" || (Number(m[1]) >= 1 && Number(m[1]) <= 20)) && Number(m[2]) >= 2 && Number(m[2]) <= 100 ? t : "";
    return /^\d{1,3}$/.test(t) ? t : "";
  }
  function normalizarEfeito(x) {
    var o = obj(x);
    return {
      id: texto(o.id, 80) || id(), versao: inteiro(o.versao, 0, 1000000, 0), nome: texto(o.nome, 80).trim(),
      pericia: o.pericia && K().pericia(null, texto(o.pericia, 60)) ? texto(o.pericia, 60) : "", dt: inteiro(o.dt, 0, 40, 10),
      dano: dadoValido(o.dano), danoTipo: o.danoTipo === "emocional" ? "emocional" : "fisico",
      sucesso: ["metade", "inteiro"].indexOf(o.sucesso) >= 0 ? o.sucesso : "nada",
      caido: o.caido === true, perdeAcao: o.perdeAcao === true, pavor: o.pavor === true,
      abrigo: [4, 6, 8, 10, 12].indexOf(Number(o.abrigo)) >= 0 ? Number(o.abrigo) : 0,
    };
  }
  /* O preparado, na forma que `efeitoEmGrupo` aplica. */
  function motorDoEfeito(ef) {
    var dano = { dano: ef.dano || null, danoTipo: ef.danoTipo };
    return {
      nome: ef.nome, pericia: ef.pericia, dt: ef.dt, danoTipo: ef.danoTipo,
      falha: Object.assign({ caido: ef.caido, perdeAcao: ef.perdeAcao, pavor: ef.pavor }, dano),
      sucesso: ef.sucesso === "nada" ? {} : Object.assign({ metade: ef.sucesso === "metade" }, dano),
      abrigo: ef.abrigo ? { bonus: ef.abrigo } : null,
    };
  }
  function normalizarOndas(x) {
    var o = obj(x);
    if (!o.ameaca) return null;
    return {
      ameaca: texto(o.ameaca, 80), contagem: ["metade", "fixa"].indexOf(o.contagem) >= 0 ? o.contagem : "porPersonagem",
      quantidade: inteiro(o.quantidade, 1, 12, 1), crescente: o.crescente === true,
      primeira: inteiro(o.primeira, 1, 99, 1), intervalo: inteiro(o.intervalo, 1, 99, 2),
      chegada: inteiro(o.chegada, 0, 9, 1), maximo: inteiro(o.maximo, 0, 99, 0),
    };
  }
  function normalizarEncontro(x) {
    var o = obj(x), ids = {}, usadas = {};
    var v = { id: texto(o.id, 80) || id(), versao: inteiro(o.versao, 0, 1000000, 0), nome: texto(o.nome, 80).trim(), etapas: [], fichas: {} };
    lista(o.etapas).slice(0, MAX_ETAPAS).forEach(function (y) {
      var t = obj(y), chave = texto(t.id, 40);
      if (!chave || ids[chave]) chave = id();
      ids[chave] = true;
      var ondas = normalizarOndas(t.ondas);
      if (ondas) usadas[ondas.ameaca] = true;
      v.etapas.push({ id: chave, nome: texto(t.nome, 80).trim(), texto: texto(t.texto, 400), avanco: ["rodadas", "derrotados"].indexOf(t.avanco) >= 0 ? t.avanco : "mestre", rodadas: inteiro(t.rodadas, 1, 99, 3), ondas: ondas });
    });
    /* As ameaças do Homebrew vão junto: a ficha de lá pode mudar ou sumir. */
    Object.keys(obj(o.fichas)).forEach(function (k) {
      if (!usadas[k] || Object.keys(v.fichas).length >= MAX_FICHAS) return;
      var f = obj(o.fichas[k]);
      v.fichas[texto(k, 80)] = { nome: texto(f.nome, 80) || "Ameaça", ordem2: A().normalizar(f.ordem2) };
    });
    return v;
  }
  function normalizarPreparados(b) {
    var p = obj(b);
    return { efeitos: lista(p.efeitos).slice(0, MAX_EFEITOS).map(normalizarEfeito), encontros: lista(p.encontros).slice(0, MAX_ENCONTROS).map(normalizarEncontro) };
  }
  /* A ameaça de uma onda: a do catálogo, pelo id, ou a cópia que veio no encontro. */
  function ameacaDaOnda(config, ref) {
    var f = obj(obj(config).fichas)[ref];
    return f ? { id: texto(ref, 60), nome: f.nome, ordem2: f.ordem2 } : A().porId(ref);
  }
  function conferirEfeito(n, bruto) {
    if (!n.nome) return "Dê um nome ao efeito.";
    if (String(obj(bruto).dano || "").trim() && !n.dano && !/^\s*0+\s*$/.test(String(bruto.dano))) return "O dano precisa ser um número ou dados, como 2d6 ou 1d4+1.";
    if (!n.dano && !n.caido && !n.perdeAcao && !n.pavor) return "Diga o que o efeito causa: dano, queda, pavor ou a perda da ação.";
    return "";
  }
  function conferirEncontro(n) {
    if (!n.nome) return "Dê um nome ao encontro.";
    if (!n.etapas.length) return "O encontro precisa de ao menos uma etapa.";
    for (var i = 0; i < n.etapas.length; i++) {
      var et = n.etapas[i];
      if (!et.nome) return "Dê um nome à etapa " + (i + 1) + ".";
      if (et.ondas) { var am = ameacaDaOnda(n, et.ondas.ameaca); if (!am || !A().paraNpc(am.ordem2, "x")) return "A ameaça das ondas de " + et.nome + " não tem ficha para o combate."; }
    }
    return "";
  }
  var PREPARADOS = { efeito: { em: "efeitos", max: MAX_EFEITOS, normalizar: normalizarEfeito, conferir: conferirEfeito, cheio: "Já são " + MAX_EFEITOS + " efeitos guardados: remova um antes." },
    encontro: { em: "encontros", max: MAX_ENCONTROS, normalizar: normalizarEncontro, conferir: conferirEncontro, cheio: "Já são " + MAX_ENCONTROS + " encontros guardados: remova um antes." } };
  function preparado(e, que, idP) {
    var t = PREPARADOS[que];
    return t ? e.proc.preparados[t.em].filter(function (x) { return x.id === idP; })[0] || null : null;
  }
  OP("preparadoSalvar", function (e, fichas, o, papel, rolar, s) {
    var t = PREPARADOS[o.que];
    if (!t) return { ok: false, motivo: "Escolha o que guardar." };
    var n = t.normalizar(o.dado), motivo = t.conferir(n, o.dado);
    if (motivo) return { ok: false, motivo: motivo };
    var l = e.proc.preparados[t.em], i = l.map(function (x) { return x.id; }).indexOf(n.id);
    if (i < 0 && l.length >= t.max) return { ok: false, motivo: t.cheio };
    n.versao = i < 0 ? 1 : l[i].versao + 1;
    if (i < 0) l.push(n); else l[i] = n;
    if (JSON.stringify(e.proc.preparados).length > MAX_PREPARADOS) return { ok: false, motivo: "Os efeitos e encontros guardados passaram do espaço da mesa: encurte os textos ou remova um que não usa mais." };
    ev(s, n.nome + " guardado.", true);
    s.resultado.preparado = n.id;
  }, { mestre: true, semFicha: true });
  OP("preparadoRemover", function (e, fichas, o, papel, rolar, s) {
    var x = preparado(e, o.que, o.id);
    if (!x) return { ok: false, motivo: "Isso já não está guardado." };
    var em = PREPARADOS[o.que].em;
    e.proc.preparados[em] = e.proc.preparados[em].filter(function (y) { return y !== x; });
    ev(s, x.nome + " removido.", true);
  }, { mestre: true, semFicha: true });

  function normalizarTabela(x) {
    var t = obj(x);
    if (!lista(t.linhas).length) return null;
    return {
      id: texto(t.id, 60) || id(), nome: texto(t.nome, 120) || "Tabela",
      linhas: lista(t.linhas).slice(0, 30).map(function (l) { var o = obj(l); return { de: inteiro(o.de, 0, 999, 1), ate: o.ate === null || o.ate === undefined ? 999 : inteiro(o.ate, 0, 999, 999), pd: texto(o.pd, 12) }; }),
      inicio: inteiro(t.inicio, 0, 100000, 1), ativa: t.ativa === true, suspensa: t.suspensa === true,
      aplicadas: lista(t.aplicadas).map(function (n) { return inteiro(n, 0, 100000, 0); }).slice(-60),
      isentos: copiar(obj(t.isentos)), fonte: texto(t.fonte, 80),
    };
  }

  /* ---------------------------------------------------------------
     UTILITÁRIOS
     --------------------------------------------------------------- */
  function log(e, t, privado) { ME().log(e, t, privado); }
  function ev(s, t, privado) { s.eventos.push({ texto: String(t), privado: !!privado }); }
  function nomeDe(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }
  function bloco(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  function podeAgir(papel, pid) { return !!papel.mestre || lista(papel.pode).indexOf(pid) >= 0; }
  /* A rodada da atividade em curso: a do combate, se houver; senão a da
     cena. A sobrecarga conta rodadas da cena: o
     combate avança o mesmo contador (v9.4), sem aplicar duas vezes. */
  function rodadaAtual(e) { return e.combate.ativo ? e.combate.rodada : e.proc.rodada; }
  /* "1", "1d4", "2d6+1" → { total, faces[] } */
  function rolarExpr(expr, rolar) {
    var t = String(expr === undefined || expr === null ? "0" : expr).replace(/\s/g, "").toLowerCase();
    if (Array.isArray(expr)) t = expr[0] + "d" + expr[1];
    var m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(t);
    if (!m) { var n = parseInt(t, 10); return { total: Number.isFinite(n) ? Math.max(0, n) : 0, faces: [], expr: String(Number.isFinite(n) ? n : 0) }; }
    var q = Math.max(1, Math.min(20, parseInt(m[1] || "1", 10))), f = Math.max(2, Math.min(100, parseInt(m[2], 10)));
    var faces = []; for (var i = 0; i < q; i++) faces.push(rolar(f));
    var total = faces.reduce(function (a, b) { return a + b; }, 0) + (m[3] ? parseInt(m[3], 10) : 0);
    return { total: Math.max(0, total), faces: faces, expr: q + "d" + f + (m[3] || "") };
  }
  function descreverRolagem(r) { return r.faces.length ? r.expr + " [" + r.faces.join(", ") + "] = " + r.total : String(r.total); }
  function presentes(e, fichas) {
    var todos = Object.keys(fichas);
    var p = lista(e.proc.presentes).filter(function (x) { return todos.indexOf(x) >= 0; });
    return (p.length ? p : todos).filter(function (pid) { var b = bloco(fichas, pid); return b && !b.estado.morto && !b.estado.colapso; });
  }
  function presentesEntre(fichas, pids) { return pids.filter(function (pid, i) { var b = bloco(fichas, pid); return b && pids.indexOf(pid) === i && !b.estado.morto && !b.estado.colapso; }); }
  function semAcento(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function sortear(lista_, rolar) { return lista_.length ? lista_[(rolar(lista_.length) - 1) % lista_.length] : null; }
  function embaralhar(l, rolar) { var a = l.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rolar(i + 1) - 1; var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* Uma perícia com especialização ("aptidao:exatas"): sem ela, d4. */
  function periciaEsp(b, chave) {
    var c = String(chave || "").split(":");
    var ch = K().ALIASES[c[0]] || c[0];
    var l = lista(b.base.pericias).filter(function (p) { return p.chave === ch; });
    var p = c[1] ? l.filter(function (q) { return semAcento(q.especializacao) === semAcento(c[1]); })[0] : l[0];
    return { per: p || null, faces: p ? R().dadoDaPericia(b, p) : 4 };
  }

  function instanciarDesafio(def, rolar) {
    var d = normalizarDesafio(def);
    var cf = d.config;
    if (d.tipo === "destrancar") {
      var senha = lista(obj(def.segredo).senha).length ? def.segredo.senha.map(Number) : null;
      if (!senha) { senha = []; for (var i = 0; i < inteiro(cf.dados, 1, 8, 3); i++) senha.push(rolar(inteiro(cf.faces, 2, 20, 6))); }
      d.segredo = { senha: senha };
      cf.dados = senha.length;
    }
    d.historico = [];
    return d;
  }

  OP("configurarCena", function (e, fichas, o, papel, rolar, s) {
    if (o.presentes) e.proc.presentes = lista(o.presentes).map(String).slice(0, 12);
    if (o.rodada !== undefined) e.proc.rodada = inteiro(o.rodada, 1, 100000, 1);
    ev(s, "Cena configurada.", true);
  }, { mestre: true, semFicha: true });

  /* ---------------------------------------------------------------
     O QUADRO: pistas e revelação manual
     --------------------------------------------------------------- */
  function jaSabe(e, pid, pistaId) {
    if (!pistaId) return false;
    return lista(e.investigacao.descobertas[pid]).some(function (d) { return d.pista === pistaId; }) || e.proc.grupo.some(function (d) { return d.pista === pistaId; });
  }
  /* O que o grupo já sabe não rende de novo a um personagem. */
  ME().gancho("pistaBloqueada", function (e, pid, q) { return !!e.proc && e.proc.grupo.some(function (d) { return d.pista === q.id; }); });
  function acharPista(e, pontoId, pistaId) {
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === pontoId; })[0];
    var q = ponto ? ponto.pistas.filter(function (x) { return x.id === pistaId; })[0] : null;
    return { ponto: ponto, pista: q };
  }
  /* O documento ligado à pista só passa a ser visto por quem recebe se o
     Mestre mandar, sobre o documento que a tela dele mostrava. Quem grava o
     acesso, e em nome de quem, é o servidor. */
  function compartilhar(s, q, o, personagens) {
    if (o.compartilhar !== true) return null;
    if (!q || !q.documentoId) return { ok: false, motivo: "Essa pista não tem documento ligado." };
    if (String(o.documentoId || "") !== q.documentoId) return { ok: false, conflito: true, motivo: "O documento dessa pista mudou em outra tela." };
    s.documentos.push({ documentoId: q.documentoId, personagens: personagens });
    return null;
  }
  OP("compartilharDocumento", function (e, fichas, o, papel, rolar, s) {
    var q = acharPista(e, o.ponto, o.pista).pista;
    if (!q) return { ok: false, motivo: "Pista não encontrada no quadro." };
    var para = lista(o.para).map(String).filter(function (pid) { return fichas[pid] && jaSabe(e, pid, q.id); });
    if (!para.length) return { ok: false, motivo: "Escolha quem já tem essa pista." };
    var falta = compartilhar(s, q, Object.assign({}, o, { compartilhar: true }), para);
    if (falta) return falta;
    ev(s, "Documento compartilhado com quem conduz " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".", true);
  }, { mestre: true });
  /* O Mestre revela uma pista (do quadro ou livre) a personagens ou ao grupo. */
  OP("revelarPista", function (e, fichas, o, papel, rolar, s) {
    var achado = o.pista ? acharPista(e, o.ponto, o.pista) : { ponto: null, pista: null };
    if (o.pista && !achado.pista) return { ok: false, motivo: "Pista não encontrada no quadro." };
    var txt = achado.pista ? achado.pista.texto : texto(o.texto, 1200);
    if (!txt) return { ok: false, motivo: "Escreva a pista." };
    var como = texto(o.como, 80) || "Mestre";
    var doc = achado.pista ? achado.pista.documentoId : "", falta;
    if (o.para === "grupo") {
      if (achado.pista && e.proc.grupo.some(function (d) { return d.pista === achado.pista.id; })) return { ok: false, motivo: "O grupo já tem essa pista." };
      falta = compartilhar(s, achado.pista, o, Object.keys(fichas));
      if (falta) return falta;
      e.proc.grupo.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto, 80), texto: txt, como: como, documentoId: doc });
      ev(s, "O Mestre revela uma pista ao grupo.");
      log(e, "Pista para o grupo (" + como + ").");
      return;
    }
    var para = lista(o.para).map(String).filter(function (pid) { return fichas[pid]; });
    if (!para.length) return { ok: false, motivo: "Escolha para quem." };
    falta = compartilhar(s, achado.pista, o, para);
    if (falta) return falta;
    var dados = 0;
    para.forEach(function (pid) {
      if (achado.pista && jaSabe(e, pid, achado.pista.id)) return;
      var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
      ds.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto, 80), texto: txt, como: como, critico: false, documentoId: doc });
      dados++;
    });
    if (!dados) return { ok: false, motivo: "Quem foi escolhido já tem essa pista." };
    ev(s, "O Mestre revela uma pista para " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".");
    log(e, "Pista revelada (" + como + ") para " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".");
  }, { mestre: true });

  /* Recapitular, Compartilhar e Interagir: depois do sucesso (ou da
     interação), o Mestre confirma a coerência escolhendo a pista nova. */
  OP("concederPista", function (e, fichas, o, papel, rolar, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === o.solicitacao; })[0];
    if (!sol) return { ok: false, motivo: "Solicitação não encontrada." };
    if (sol.concedida) return { ok: false, motivo: "Essa solicitação já rendeu a pista dela." };
    /* Interagir e o crítico examinando (v9.4): o Mestre decide; sem teste. */
    var semTeste = sol.tipo === "interagir" || sol.tipo === "critico";
    var ok = semTeste ? ["pendente", "resolvida"].indexOf(sol.estado) >= 0 : sol.estado === "sucesso";
    if (!ok) return { ok: false, motivo: semTeste ? "Já fechada." : "Só depois de um teste bem-sucedido." };
    var pid = sol.tipo === "compartilhar" ? sol.aliado : sol.quem;
    var achado = o.pista ? acharPista(e, o.ponto, o.pista) : { pista: null };
    if (o.pista && !achado.pista) return { ok: false, motivo: "Pista não encontrada." };
    if (achado.pista && jaSabe(e, pid, achado.pista.id)) return { ok: false, motivo: nomeDe(fichas, pid) + " já tem essa pista: escolha uma nova." };
    var txt = achado.pista ? achado.pista.texto : texto(o.texto, 1200);
    if (!txt) return { ok: false, motivo: "Escolha ou escreva a pista." };
    var falta = compartilhar(s, achado.pista, o, [pid]);
    if (falta) return falta;
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var como = { recapitular: "Recapitular", compartilhar: "Compartilhar", interagir: "Interagir" }[sol.tipo];
    ds.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto || sol.ponto, 80), texto: txt, como: como, critico: false, documentoId: achado.pista ? achado.pista.documentoId : "" });
    sol.concedida = true;
    if (sol.tipo === "interagir") { sol.estado = "resolvida"; if (o.resposta) sol.resposta = texto(o.resposta, 1200); }
    ev(s, nomeDe(fichas, pid) + " recebe a pista nova (" + como + ").");
    log(e, nomeDe(fichas, pid) + ": pista nova por " + como + ".");
  }, { mestre: true });

  /* ---------------------------------------------------------------
     DESAFIOS
     --------------------------------------------------------------- */
  function desafio(e, idD) { return e.proc.desafios.filter(function (d) { return d.id === idD; })[0] || null; }
  function hist(d, t) { d.historico.push(String(t).slice(0, 300)); d.historico = d.historico.slice(-30); }
  function vencer(e, d, s, pid, texto_) {
    d.estado = "vencido";
    hist(d, texto_ || "Vencido.");
    ev(s, d.nome + ": " + (texto_ || "vencido") + ".");
    log(e, d.nome + ": " + (texto_ || "vencido") + ".");
  }
  function por(d, pid) { return d.por[pid] || (d.por[pid] = {}); }
  function testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, pedido, extra) {
    var pid = String(o.quem || "");
    return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: pedido, contexto: { proc: Object.assign({ tipo: "desafio", desafio: d.id }, extra || {}) }, confirmar: o.confirmar, aguardar: o.aguardar }, papel, rolar, s, ctx);
  }
  function exigirAgente(fichas, papel, o) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    return { ok: true, pid: pid, b: b };
  }
  var ACOES_DESAFIO = {};
  OP("desafioAgir", function (e, fichas, o, papel, rolar, s, ctx) {
    var d = desafio(e, o.id);
    if (!d) return { ok: false, motivo: "Desafio não encontrado." };
    if (!papel.mestre && (!d.publico || (d.ponto && e.investigacao.pontos.some(function (x) { return x.id === d.ponto && !x.revelado; })))) return { ok: false, motivo: "Desafio não encontrado." };
    var ag = exigirAgente(fichas, papel, o);
    if (!ag.ok) return ag;
    var h = (ACOES_DESAFIO[d.tipo] || {})[o.acao];
    if (!h) return { ok: false, motivo: "Ação desconhecida para " + d.nome + "." };
    if (["vencido", "encerrado"].indexOf(d.estado) >= 0 && !h.depois) return { ok: false, motivo: d.nome + ": já resolvido." };
    return h.fn(e, fichas, o, papel, rolar, s, ctx, d, ag.pid, ag.b);
  });
  OP("desafioMestre", function (e, fichas, o, papel, rolar, s, ctx) {
    var d = desafio(e, o.id);
    if (o.acao === "criar") {
      var od = obj(o.desafio), nd = od.tipo === "laboratorio" ? null : normalizarDesafio(Object.assign({ publico: false }, od, { config: Object.assign({}, obj(od.config), { regra: "gamma" }) }));
      if (!nd) return { ok: false, motivo: "Desafio inválido." };
      if (nd.tipo === "resposta") { var falta = prepararResposta(nd); if (falta) return { ok: false, motivo: falta }; }
      nd.config.regra = "gamma";
      e.proc.desafios.push(instanciarDesafio(nd, rolar));
      ev(s, "Desafio criado: " + nd.nome + ".", true);
      return;
    }
    if (!d) return { ok: false, motivo: "Desafio não encontrado." };
    if (o.acao === "anunciar") d.publico = o.valor !== false;
    else if (o.acao === "resolver") vencer(e, d, s, String(o.personagem || ""), "resolvido pelo Mestre");
    else if (o.acao === "reabrir") { d.estado = "aberto"; if (d.tipo === "resposta") d.dados = {}; hist(d, "Reaberto pelo Mestre."); }
    else if (o.acao === "danificar") { d.estado = "danificado"; hist(d, "Danificado (Mestre)."); }
    else if (o.acao === "ajustar") {
      var cf = obj(o.config);
      ["dt", "pa", "max", "meta", "sucessos", "necessarias", "segundos"].forEach(function (k) { if (cf[k] !== undefined && cf[k] !== null && cf[k] !== "") d.config[k] = inteiro(cf[k], 0, 999, 0); });
      hist(d, "Ajustado pelo Mestre.");
    }
    else if (o.acao === "aceitarResposta") {
      var x = por(d, String(o.personagem || ""));
      x.acertos = (x.acertos || 0) + 1;
      hist(d, "O Mestre aceita uma resposta de " + nomeDe(fichas, o.personagem) + ".");
      checarHackSocial(e, fichas, d, String(o.personagem || ""), s);
    }
    else if (o.acao === "remover") e.proc.desafios = e.proc.desafios.filter(function (x) { return x.id !== d.id; });
    else return { ok: false, motivo: "Ação desconhecida." };
    ev(s, d.nome + ": " + o.acao + ".", true);
  }, { mestre: true });

  /* DESTRANCAR (Alpha p. 24; Beta p. 16) */
  ACOES_DESAFIO.destrancar = {
    tentar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.estado === "danificado") return { ok: false, motivo: d.nome + ": a fechadura foi danificada — só na força." };
      var cf = d.config, senha = lista(d.segredo.senha);
      var faces = inteiro(cf.faces, 2, 20, 6);
      var t = lista(o.valores).map(function (v) { return inteiro(v, 1, faces, 1); });
      if (t.length !== senha.length) return { ok: false, motivo: "Ponha " + senha.length + " dados." };
      var crime = periciaEsp(b, "crime");
      var porRodada = M().tentativasDeDestrancar(crime.faces);
      var x = por(d, pid), r = rodadaAtual(e);
      if (x.rodada !== r) { x.rodada = r; x.n = 0; }
      if (x.n >= porRodada) return { ok: false, motivo: "Crime d" + crime.faces + ": " + porRodada + " tentativa(s) por rodada — já usadas." };
      var max = cf.max === null || cf.max === undefined || cf.max === "" ? null : inteiro(cf.max, 1, 99, 3);
      d.dados.total = inteiro(d.dados.total, 0, 999, 0);
      if (max !== null && d.dados.total >= max) { d.estado = "danificado"; return { ok: false, motivo: "A fechadura já foi danificada." }; }
      x.n++; d.dados.total++;
      var resp = M().respostaDaFechadura(senha, t);
      var acertou = resp.every(function (z) { return z === "exato"; });
      x.ultimas = (x.ultimas || []).concat([{ t: t, r: resp }]).slice(-12);
      var linha = nomeDe(fichas, pid) + " tenta " + t.join("-") + ": " + resp.join(", ") + ".";
      hist(d, linha);
      s.resultado.resposta = resp;
      if (acertou) { vencer(e, d, s, pid, "destrancado por " + nomeDe(fichas, pid)); return; }
      ev(s, linha);
      log(e, d.nome + ": " + linha);
      if (max !== null && d.dados.total >= max) { d.estado = "danificado"; hist(d, "Máximo de tentativas: a fechadura foi danificada."); ev(s, d.nome + ": o máximo de tentativas acabou — a fechadura foi danificada (só na força)."); }
    } },
  };
  /* ARROMBAR: 1 PV, Atletismo contra a DT, RA até a PA. */
  ACOES_DESAFIO.arrombar = {
    tentar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var custo = inteiro(d.config.custoPv, 0, 9, 1);
      var pg = M().pagarCustos(b, { pv: custo }); if (!pg.ok) return { ok: false, motivo: "Arrombar custa " + custo + " PV." };
      ev(s, nomeDe(fichas, pid) + " gasta " + custo + " PV no esforço (" + d.nome + ").");
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Arrombar: " + d.nome }), { acao: "arrombar" });
    } },
  };
  /* ALCANÇAR (Alpha p. 25; Beta p. 17): seguro (2 ações) ou arriscado. */
  ACOES_DESAFIO.alcancar = {
    seguro: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid);
      if (x.alcancou) return { ok: false, motivo: "Você já alcançou." };
      /* Gamma p. 77: duas ações seguidas e UM teste no fim da segunda. */
      var rA = rodadaAtual(e);
      if (x.etapa !== 1 || (x.rodada !== undefined && rA > x.rodada + 1)) { x.etapa = 1; x.rodada = rA; hist(d, nomeDe(fichas, pid) + " começa a se esticar com cuidado."); ev(s, nomeDe(fichas, pid) + ": primeira ação; o teste vem no fim da segunda, em seguida."); return; }
      if (x.rodada === rA && !papel.mestre) return { ok: false, motivo: "A segunda ação é na próxima rodada." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "acrobacia", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: d.nome + " — seguro (2/2)" }), { acao: "seguro" });
    } },
    arriscado: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (por(d, pid).alcancou) return { ok: false, motivo: "Você já alcançou." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "acrobacia", dt: inteiro(d.config.dt, 0, 40, 7) + K().DESAFIOS.alcancar.arriscadoDt, rotulo: d.nome + " — arriscado" }), { acao: "arriscado" });
    } },
  };
  /* SUSTENTAR: erguer (1 PV + Atletismo); fim de cada rodada, novo teste
     com −1 passo por rodada já sustentada; quem passa embaixo/por ela. */
  ACOES_DESAFIO.sustentar = {
    erguer: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.dados.sustentador) return { ok: false, motivo: nomeDe(fichas, d.dados.sustentador) + " já está sustentando." };
      var custo = inteiro(d.config.custoPv, 0, 9, 1);
      var pg = M().pagarCustos(b, { pv: custo }); if (!pg.ok) return { ok: false, motivo: "Sustentar custa " + custo + " PV." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Sustentar: " + d.nome }), { acao: "erguer" });
    } },
    soltar: { depois: true, fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (d.dados.sustentador !== pid) return { ok: false, motivo: "Você não está sustentando." };
      d.dados.sustentador = ""; d.dados.rodadas = 0;
      hist(d, nomeDe(fichas, pid) + " solta."); ev(s, nomeDe(fichas, pid) + " solta " + d.nome + ".");
    } },
    passar: { depois: true, fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (!d.dados.sustentador) return { ok: false, motivo: "Ninguém está sustentando." };
      var r = rodadaAtual(e);
      d.dados.passando = lista(d.dados.passando).filter(function (p) { return p.rodada === r; });
      var limite = inteiro(d.config.porRodada, 0, 12, 0);
      if (limite && d.dados.passando.length >= limite) return { ok: false, motivo: "Só " + limite + " pessoa(s) por rodada." };
      if (d.dados.passando.some(function (p) { return p.pid === pid; })) return { ok: false, motivo: "Você já está passando nesta rodada." };
      d.dados.passando.push({ pid: pid, rodada: r });
      hist(d, nomeDe(fichas, pid) + " passa por baixo/pela abertura."); ev(s, nomeDe(fichas, pid) + " passa (" + d.nome + "); se a sustentação falhar no fim da rodada, sofre o dano.");
    } },
  };
  /* EQUILÍBRIO (Beta p. 17). */
  function reservaInicial(b) { var a = periciaEsp(b, "acrobacia"); return M().dadosDeEquilibrio(a.faces); }
  ACOES_DESAFIO.equilibrio = {
    rolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (x.caindo) return { ok: false, motivo: "Você está caindo: gaste um dado de equilíbrio ou caia." };
      if (x.concluido) return { ok: false, motivo: "Você já atravessou." };
      if (x.reserva === undefined) x.reserva = reservaInicial(b);
      var r = rodadaAtual(e);
      if (d.config.porRodada !== false && x.rodada === r) return { ok: false, motivo: "Uma rolagem de equilíbrio por rodada." };
      x.rodada = r;
      x.d10 = [rolar(10), rolar(10)];
      x.gastos = [];
      return conferirEquilibrio(e, fichas, d, pid, x, s, rolar);
    } },
    gastar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid);
      if (!x.caindo) return { ok: false, motivo: "Você não está caindo." };
      if (!x.reserva) return { ok: false, motivo: "Sem dados de equilíbrio." };
      var i = inteiro(o.dado, 0, 1, 0);
      var v = rolar(4);
      x.reserva--; x.d10[i] += v; x.gastos = (x.gastos || []).concat([v]);
      ev(s, nomeDe(fichas, pid) + " gasta um dado de equilíbrio: d4 = " + v + " → " + x.d10.join(" e ") + ".");
      return conferirEquilibrio(e, fichas, d, pid, x, s, rolar);
    } },
    cair: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (!x.caindo) return { ok: false, motivo: "Você não está caindo." };
      x.caindo = false;
      var f = obj(d.config.falha);
      var dn = rolarExpr(f.dano || "0", rolar);
      if (dn.total) M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + ": " + y.texto); });
      if (f.recomecar !== false) x.sucessos = 0;
      var linha = nomeDe(fichas, pid) + " cai (" + d.nome + ")" + (dn.total ? ": " + descreverRolagem(dn) + " de dano" : "") + (f.texto ? " — " + f.texto : "") + ".";
      hist(d, linha); ev(s, linha); log(e, d.nome + ": " + linha);
    } },
  };
  function conferirEquilibrio(e, fichas, d, pid, x, s) {
    var ok = M().equilibrado(x.d10[0], x.d10[1]);
    var linha = nomeDe(fichas, pid) + " · equilíbrio: " + x.d10.join(" e ");
    s.resultado.equilibrio = { d10: x.d10.slice(), reserva: x.reserva, equilibrado: ok };
    if (ok) {
      x.caindo = false;
      x.sucessos = (x.sucessos || 0) + 1;
      var meta = inteiro(d.config.sucessos, 1, 99, 1);
      linha += " — equilibrado" + (meta < 99 ? " (" + x.sucessos + "/" + meta + ")" : "") + ".";
      if (x.sucessos >= meta) { x.concluido = true; x.reserva = undefined; linha += " Travessia concluída (os dados de equilíbrio voltam)."; }
    } else { x.caindo = true; linha += " — caindo! (" + x.reserva + " dado(s) de equilíbrio)"; }
    hist(d, linha); ev(s, linha);
  }
  /* ESCALAR / ACUMULAR (Beta p. 41). */
  ACOES_DESAFIO.acumular = {
    acao: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var modo = lista(d.config.modos).filter(function (m) { return m.id === o.modo; })[0];
      if (!modo) return { ok: false, motivo: "Escolha o jeito." };
      if (por(d, pid).chegou) return { ok: false, motivo: "Você já chegou." };
      if (d.config.descendo === true && por(d, pid).pontos === undefined) por(d, pid).pontos = inteiro(d.config.meta, 1, 99, 10);
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: modo.pericia || d.config.pericia || "atletismo", dt: inteiro(modo.dt, 0, 40, 7), rotulo: d.nome + " — " + (modo.nome || modo.id) }), { acao: "acumular", modo: modo.id });
    } },
  };
  /* HACK TÉCNICO (Gamma p. 79): a sequência de dados. O primeiro é
     d4; cada um pode subir quantos passos quiser, até a Mente, e não pode
     sair menor que o anterior. A Tecnologia dá novas rolagens. */
  function dadosDoHack(d) { var sg = K().SEGURANCA[d.config.seguranca]; return sg ? sg.dados : inteiro(d.config.dados, 1, 12, 4); }
  ACOES_DESAFIO.hackDados = {
    rolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid), r = rodadaAtual(e), nome = nomeDe(fichas, pid), n = dadosDoHack(d);
      if (!x.seq) {
        if (x.rodada === r && !papel.mestre) return { ok: false, motivo: "A tentativa falhou: tente de novo na próxima rodada." };
        x.rodada = r; x.seq = []; x.caiu = false;
        x.rerrolar = K().DESAFIOS.hackDados.rerrolarPorDado[periciaEsp(b, "tecnologia").faces] || 0;
        x.max = R().dadoDoAtributo(b, "mente");
      }
      if (x.caiu) return { ok: false, motivo: "A sequência caiu: role de novo esse dado ou desista." };
      var ant = x.seq[x.seq.length - 1], f = ant ? R().faces(o.faces, ant.faces) : 4;
      if (ant && f < ant.faces) return { ok: false, motivo: "O dado só sobe." };
      if (f > x.max) return { ok: false, motivo: "O limite é a sua Mente (d" + x.max + ")." };
      x.seq.push({ faces: f, valor: rolar(f) });
      return conferirHack(e, d, pid, x, s, nome, n);
    } },
    rerrolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid), u = x.seq && x.seq[x.seq.length - 1];
      if (!u) return { ok: false, motivo: "Role o primeiro dado." };
      if (!x.rerrolar) return { ok: false, motivo: "Sem novas rolagens (Tecnologia)." };
      x.rerrolar--; u.valor = rolar(u.faces); x.caiu = false;
      return conferirHack(e, d, pid, x, s, nomeDe(fichas, pid) + " (nova rolagem)", dadosDoHack(d));
    } },
    desistir: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) { var x = por(d, pid); if (!x.seq) return { ok: false, motivo: "Nada em andamento." }; falharHack(e, d, x, s, nomeDe(fichas, pid)); } },
  };
  function conferirHack(e, d, pid, x, s, nome, n) {
    var vs = x.seq.map(function (q) { return q.valor; }), u = x.seq[x.seq.length - 1];
    var linha = nome + ": d" + u.faces + " = " + u.valor + " → " + vs.join("-");
    x.caiu = !M().sequenciaCresce(vs);
    if (x.caiu) linha += " — menor que o anterior" + (x.rerrolar ? "; " + x.rerrolar + " nova(s) rolagem(ns)" : "") + ".";
    else linha += " (" + x.seq.length + "/" + n + ").";
    hist(d, linha); ev(s, d.nome + " · " + linha);
    s.resultado.hack = { seq: copiar(x.seq), caiu: x.caiu, rerrolar: x.rerrolar };
    if (x.caiu && !x.rerrolar) { falharHack(e, d, x, s, nome); return; }
    if (!x.caiu && x.seq.length >= n) vencer(e, d, s, pid, "invadido por " + nome);
  }
  function falharHack(e, d, x, s, nome) {
    x.seq = null; x.caiu = false;
    hist(d, nome + " falha na tentativa.");
    ev(s, nome + ": a tentativa de hack falhou (dá para tentar na próxima rodada)." + (d.config.falha ? " " + texto(d.config.falha, 200) : ""));
    log(e, d.nome + ": tentativa de hack falhou.");
  }

  /* HACK SOCIAL (Gamma p. 79): sem teste; as tentativas vêm da Intuição. */
  ACOES_DESAFIO.hackSocial = {
    responder: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (x.bloqueado) return { ok: false, motivo: "Você não conseguiu adivinhar: outra pessoa ainda pode tentar." };
      if (x.tentativas === undefined) x.tentativas = K().DESAFIOS.hackSocial.tentativasPorDado[periciaEsp(b, "intuicao").faces] || 5;
      var i = inteiro(o.pergunta, 0, 30, 0);
      var pergunta = lista(d.config.perguntas)[i];
      if (!pergunta) return { ok: false, motivo: "Pergunta inválida." };
      x.respondidas = x.respondidas || [];
      if (x.respondidas.indexOf(i) >= 0) return { ok: false, motivo: "Essa já foi respondida." };
      var aceitas = lista(lista(d.segredo.respostas)[i]).map(function (a) { return semAcento(a).replace(/\s/g, ""); });
      var dada = semAcento(o.resposta).replace(/\s/g, "");
      var certo = !!dada && aceitas.indexOf(dada) >= 0;
      if (certo) { x.respondidas.push(i); x.acertos = (x.acertos || 0) + 1; } else x.erros = (x.erros || 0) + 1;
      var linha = nomeDe(fichas, pid) + " · " + pergunta + " → " + texto(o.resposta, 60) + ": " + (certo ? "certo" : "errado") + ".";
      hist(d, linha); ev(s, linha);
      checarHackSocial(e, fichas, d, pid, s);
    } },
  };
  function checarHackSocial(e, fichas, d, pid, s) {
    var x = por(d, pid);
    if ((x.acertos || 0) >= inteiro(d.config.necessarias, 1, 20, Math.max(1, lista(d.config.perguntas).length))) { vencer(e, d, s, pid, "senha descoberta por " + nomeDe(fichas, pid)); return; }
    if ((x.erros || 0) >= x.tentativas) { x.bloqueado = true; hist(d, nomeDe(fichas, pid) + " esgota as tentativas."); ev(s, nomeDe(fichas, pid) + " esgotou as tentativas (" + x.tentativas + "): outra pessoa ainda pode tentar."); }
  }
  /* RESPOSTA: a pergunta do Mestre, conferida pela mesa. Escrita (senha,
     charada, conta) ou montada com as opções dadas, em ordem ou não. */
  function mesmaResposta(a, b) {
    var junto = function (v) { return String(v === undefined || v === null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, ""); };
    return junto(a) === junto(b) || (!!semAcento(a) && !/\d/.test(a + b) && semAcento(a) === semAcento(b));
  }
  function textosUnicos(l, n, max) {
    var v = [];
    lista(l).forEach(function (x) { var t = texto(x, n).trim(); if (t && !v.some(function (y) { return mesmaResposta(y, t); })) v.push(t); });
    return v.slice(0, max);
  }
  function prepararResposta(d) {
    var c = d.config, bl = obj(c.bloqueio), f = obj(c.falha), dano = dadoValido(f.dano);
    var v = {
      modo: c.modo === "opcoes" ? "opcoes" : "livre", pergunta: texto(c.pergunta, 600).trim(), ordenado: c.ordenado === true,
      max: c.max === null || c.max === undefined || c.max === "" ? null : inteiro(c.max, 1, 99, 3),
      bloqueio: inteiro(bl.erros, 0, 99, 0) ? { erros: inteiro(bl.erros, 1, 99, 3), rodadas: inteiro(bl.rodadas, 1, 20, 1) } : null,
      falha: { dano: dano, tipo: f.tipo === "emocional" ? "emocional" : "fisico", texto: texto(f.texto, 200).trim() },
      aoResolver: texto(c.aoResolver, 200).trim(),
    };
    if (!v.pergunta) return "Escreva a pergunta que os jogadores vão ver.";
    if (String(f.dano || "").trim() && !dano && !/^\s*0+\s*$/.test(String(f.dano))) return "O dano do erro precisa ser um número ou dados, como 1d6.";
    if (v.modo === "opcoes") {
      v.opcoes = textosUnicos(c.opcoes, 80, 12);
      var certas = textosUnicos(d.segredo.certas, 80, 12).map(function (x) { return v.opcoes.filter(function (y) { return mesmaResposta(x, y); })[0] || ""; });
      if (v.opcoes.length < 2) return "Escreva ao menos duas opções, uma por linha.";
      if (!certas.length) return "Diga qual é a combinação certa.";
      if (certas.indexOf("") >= 0) return "A combinação certa só pode usar as opções da lista.";
      d.segredo = { certas: certas };
    } else {
      var aceitas = textosUnicos(d.segredo.aceitas, 120, 12);
      if (!aceitas.length) return "Escreva ao menos uma resposta certa.";
      d.segredo = { aceitas: aceitas };
    }
    d.config = v; d.dados = {}; d.por = {};
    return "";
  }
  /* Até que rodada da cena está travado (0: livre). A cena nova recomeça a contagem e solta. */
  function respostaTravadaAte(e, d) { return d.dados.ate && d.dados.cena === e.cena.numero && e.proc.rodada <= d.dados.ate ? d.dados.ate : 0; }
  ACOES_DESAFIO.resposta = {
    responder: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.estado === "bloqueado") return { ok: false, motivo: d.nome + ": as tentativas acabaram." };
      var travado = respostaTravadaAte(e, d);
      if (travado) return { ok: false, motivo: d.nome + ": travado até o fim da rodada " + travado + "." };
      var c = d.config, certo, dado;
      if (c.modo === "opcoes") {
        dado = lista(o.escolhas).filter(function (x, i, l) { return lista(c.opcoes).indexOf(x) >= 0 && l.indexOf(x) === i; });
        if (!dado.length) return { ok: false, motivo: "Escolha ao menos uma opção." };
        var certas = lista(d.segredo.certas);
        certo = dado.length === certas.length && dado.every(function (x, i) { return c.ordenado ? certas[i] === x : certas.indexOf(x) >= 0; });
      } else {
        dado = [texto(o.texto, 120).trim()];
        if (!dado[0]) return { ok: false, motivo: "Escreva a resposta." };
        certo = lista(d.segredo.aceitas).some(function (x) { return mesmaResposta(x, dado[0]); });
      }
      var linha = nomeDe(fichas, pid) + " responde: " + dado.join(c.ordenado ? " → " : ", ") + ".";
      if (certo) { hist(d, linha); vencer(e, d, s, pid, c.aoResolver || "resolvido por " + nomeDe(fichas, pid)); return; }
      d.dados.erros = inteiro(d.dados.erros, 0, 999, 0) + 1;
      linha += " Não é isso.";
      var f = obj(c.falha), dn = rolarExpr(f.dano || "0", rolar);
      if (f.texto) linha += " " + f.texto;
      if (dn.total) M().aplicarDano(b, { valor: dn.total, tipo: f.tipo, externo: true }).forEach(function (y) { linha += " " + descreverRolagem(dn) + ": " + y.texto; });
      if (c.max && d.dados.erros >= c.max) { d.estado = "bloqueado"; linha += " As tentativas acabaram."; }
      else if (c.bloqueio && d.dados.erros % c.bloqueio.erros === 0) { d.dados.cena = e.cena.numero; d.dados.ate = e.proc.rodada + c.bloqueio.rodadas; linha += " Travado até o fim da rodada " + d.dados.ate + "."; }
      hist(d, linha); ev(s, linha); log(e, d.nome + ": " + linha);
    } },
  };
  /* A análise anda pela operação `laboratorio`. */
  ACOES_DESAFIO.laboratorio = {};

  /* O teste de um desafio VALEU (depois das escolhas pós-rolagem). */
  ME().gancho("aoFinalizar", function (e, fichas, t, res, s, rolar, ctx) {
    var cx = obj(t.contexto.proc);
    if (cx.tipo === "desafio") concluirDesafio(e, fichas, t, res, s, rolar, ctx, cx);
    if (cx.tipo === "perseguicao") concluirAvanco(e, fichas, t, res, s, rolar, cx);
    if (cx.tipo === "esconderijo") concluirEsconderijo(e, fichas, t, res, s, rolar, cx);
    if (cx.tipo === "radio") concluirRadio(e, fichas, t, res, s, rolar, cx);
  });
  function pontos(res) { return M().pontuacao(res); }
  function concluirDesafio(e, fichas, t, res, s, rolar, ctx, cx) {
    var d = desafio(e, cx.desafio);
    if (!d) return;
    var pid = t.quem, b = bloco(fichas, pid), nome = t.nome, x = por(d, pid);
    var cf = d.config;
    function dano(valor, tipo, porque) { if (!valor) return; M().aplicarDano(b, { valor: valor, tipo: tipo || "fisico", externo: true }).forEach(function (y) { ev(s, nome + ": " + y.texto); }); hist(d, nome + ": " + valor + " de dano (" + porque + ")."); }
    if (cx.acao === "arrombar") {
      if (res.sucesso) {
        var pts = pontos(res, b);
        d.dados.pa = inteiro(d.dados.pa, 0, 999, 0) + pts;
        var linha = nome + " soma " + pts + (res.critico ? " (crítico: duas maiores)" : "") + " → " + d.dados.pa + "/" + inteiro(cf.pa, 1, 999, 10) + ".";
        hist(d, linha); ev(s, linha);
        if (d.dados.pa >= inteiro(cf.pa, 1, 999, 10)) vencer(e, d, s, pid, "arrombado" + (cf.consequencia ? " — " + cf.consequencia : ""));
      } else { hist(d, nome + " não consegue (" + res.total + ")."); ev(s, nome + " não consegue arrombar desta vez."); }
    }
    if (cx.acao === "seguro") {
      if (res.sucesso) {
        x.alcancou = true; x.etapa = 0; hist(d, nome + " alcança (seguro)."); ev(s, nome + " alcança " + d.nome + " do jeito seguro.");
      } else { x.etapa = 0; dano(res.rb, "fisico", "falha no jeito seguro: RB"); ev(s, nome + " falha: dano igual à RB (" + res.rb + ") e recomeça."); }
    }
    if (cx.acao === "arriscado") {
      if (res.sucesso) { x.alcancou = true; hist(d, nome + " alcança (arriscado)."); ev(s, nome + " alcança " + d.nome + " do jeito arriscado."); }
      else { dano(res.ra, "fisico", "falha no jeito arriscado: RA"); ev(s, nome + " falha: dano igual à RA (" + res.ra + ")."); }
    }
    if (cx.acao === "erguer") {
      if (res.sucesso) { d.dados.sustentador = pid; d.dados.rodadas = 0; d.dados.desde = rodadaAtual(e); hist(d, nome + " ergue e sustenta."); ev(s, nome + " sustenta " + d.nome + " (novo teste no fim de cada rodada, −1 passo por rodada)."); }
      else { hist(d, nome + " não consegue erguer."); ev(s, nome + " não consegue erguer " + d.nome + "."); }
    }
    if (cx.acao === "acumular") {
      var modo = lista(cf.modos).filter(function (m) { return m.id === cx.modo; })[0] || {};
      if (res.sucesso) {
        var soma = modo.soma === "rb" ? res.rb : pontos(res, b);
        var meta = inteiro(cf.meta, 1, 99, 10), desce = cf.descendo === true;
        x.pontos = desce ? Math.max(0, x.pontos - soma) : (x.pontos || 0) + soma;
        var l2 = nome + (desce ? " desce " + soma + " → faltam " + x.pontos + "." : " soma " + soma + " → " + x.pontos + "/" + meta + ".");
        if (desce ? x.pontos <= 0 : x.pontos >= meta) { x.chegou = true; l2 += " Chegou!"; }
        hist(d, l2); ev(s, l2);
      } else if (!res.falhaCritica && res.dt - res.total < 3) { hist(d, nome + " não avança (" + res.total + ")."); ev(s, nome + " não avança desta vez, mas não cai."); }
      else { var caiu = x.pontos || 0; x.pontos = cf.descendo === true ? undefined : 0; if (cf.descendo === true) x.chegou = true; dano(caiu, "fisico", "queda: os pontos acumulados"); ev(s, nome + " cai" + (caiu ? " e sofre " + caiu + " de dano (o acumulado)" : "") + "."); }
    }
  }

  /* ---------------------------------------------------------------
     FERRAMENTAS (Alpha pp. 65–76)
     --------------------------------------------------------------- */
  OP("ferramentaPosse", function (e, fichas, o, papel, rolar, s) {
    var f = String(o.ferramenta || "");
    if (!K().FERRAMENTAS[f]) return { ok: false, motivo: "Ferramenta desconhecida." };
    if (e.proc.ferramentas.disponiveis.indexOf(f) < 0) e.proc.ferramentas.disponiveis.push(f);
    e.proc.ferramentas.posse[f] = o.personagem && fichas[o.personagem] ? String(o.personagem) : "";
    if (f === "compendium") e.proc.compendium.portador = e.proc.ferramentas.posse[f];
    if (o.cargas !== undefined) e.proc.ferramentas.cargas[f] = inteiro(o.cargas, 0, 99, 0);
    ev(s, K().FERRAMENTAS[f].nome + (e.proc.ferramentas.posse[f] ? " com " + nomeDe(fichas, e.proc.ferramentas.posse[f]) : " sem dono") + ".");
    log(e, K().FERRAMENTAS[f].nome + (e.proc.ferramentas.posse[f] ? " com " + nomeDe(fichas, e.proc.ferramentas.posse[f]) : " sem dono") + ".");
  }, { mestre: true });
  OP("passarFerramenta", function (e, fichas, o, papel, rolar, s) {
    var f = String(o.ferramenta || ""), de = e.proc.ferramentas.posse[f];
    if (!de || !podeAgir(papel, de)) return { ok: false, motivo: "A ferramenta não está com você." };
    if (!fichas[o.para]) return { ok: false, motivo: "Para quem?" };
    e.proc.ferramentas.posse[f] = String(o.para);
    if (f === "compendium") e.proc.compendium.portador = String(o.para);
    ev(s, nomeDe(fichas, de) + " empresta " + K().FERRAMENTAS[f].nome + " para " + nomeDe(fichas, o.para) + ".");
    log(e, s.eventos[s.eventos.length - 1].texto);
  });
  function leitura(e, pid, ponto, f, txt, extra) {
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var d = Object.assign({ id: id(), pista: "ferr:" + f + ":" + (ponto ? ponto.id : "area"), ponto: ponto ? ponto.id : "", texto: txt, como: K().FERRAMENTAS[f].nome, critico: false, ferramenta: f }, extra || {});
    ds.push(d);
    return d;
  }
  OP("usarFerramenta", function (e, fichas, o, papel, rolar, s, ctx) {
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, b = ag.b, f = String(o.ferramenta || "");
    var def = K().FERRAMENTAS[f];
    if (!def) return { ok: false, motivo: "Ferramenta desconhecida." };
    /* A ferramenta pode ser da cena (posse) ou um item da própria ficha. */
    var minha = lista(b.itens).filter(function (i) { return i.ferramentaOrdo === f && i.quantidade !== 0; })[0] || null;
    if (e.proc.ferramentas.posse[f] !== pid && !minha && !papel.mestre) return { ok: false, motivo: def.nome + " não está com você (peça emprestada)." };
    var nome = nomeDe(fichas, pid);
    if (f === "compendium") return { ok: false, motivo: "O compêndio se consulta na aba Investigação." };
    /* O laser varre o ambiente: diz quais pontos anunciados reagem às outras. */
    if (f === "laser") {
      var reagem = e.investigacao.pontos.filter(function (p) { return p.revelado && Object.keys(obj(p.ferramentas)).length; }).map(function (p) { return p.nome; });
      s.resultado.leitura = leitura(e, pid, null, f, "Varredura do ambiente: " + (reagem.length ? reagem.join("; ") : "nenhuma distorção") + ".");
      ev(s, nome + " ativa o laser de varredura.");
      log(e, nome + ": laser de varredura.");
      return;
    }
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === o.ponto && p.revelado; })[0];
    if (!ponto) return { ok: false, motivo: "Escolha um ponto de interesse anunciado." };
    var cfg = obj(ponto.ferramentas[f]);
    if (def.cargas && minha && minha.cargas) {
      if (minha.cargas.atual <= 0) return { ok: false, motivo: def.nome + ": sem cargas." };
      minha.cargas.atual--; e.proc.ferramentas.cargas[f] = minha.cargas.atual;
    } else if (def.cargas) {
      var c = e.proc.ferramentas.cargas[f];
      if (c === undefined) c = def.cargas;
      if (c <= 0) return { ok: false, motivo: def.nome + ": sem cargas." };
      e.proc.ferramentas.cargas[f] = c - 1;
    }
    if (f === "laboratorio") {
      if (!cfg.sequencia) { var dn = leitura(e, pid, ponto, f, "Laboratório em " + ponto.nome + ": " + (cfg.texto || "nada a analisar (sem reação).")); ev(s, nome + ": laboratório em " + ponto.nome + "."); s.resultado.leitura = dn; return; }
      return iniciarLaboratorio(e, fichas, pid, b, ponto, cfg, s);
    }
    if (f === "radio") {
      if (!lista(cfg.conjuntos).length) { var dr = leitura(e, pid, ponto, f, "Rádio em " + ponto.nome + ": " + (cfg.texto || "só estática.")); ev(s, nome + " liga o rádio em " + ponto.nome + "."); s.resultado.leitura = dr; return; }
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "tecnologia", semDt: true, dt: null, rotulo: "Rádio modificado em " + ponto.nome }), contexto: { proc: { tipo: "radio", ponto: ponto.id } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    var txt = cfg.texto || "Sem reação (" + def.nome + " em " + ponto.nome + ").";
    var d = leitura(e, pid, ponto, f, def.nome + " — " + ponto.nome + ": " + txt);
    ev(s, nome + " usa " + def.nome + " em " + ponto.nome + (def.cargas ? " (" + e.proc.ferramentas.cargas[f] + " carga(s) restantes)" : "") + ".");
    log(e, nome + ": " + def.nome + " em " + ponto.nome + ".");
    s.resultado.leitura = d;
  });
  function concluirRadio(e, fichas, t, res, s, rolar, cx) {
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === cx.ponto; })[0];
    if (!ponto) return;
    var cfg = obj(ponto.ferramentas.radio);
    var falsos = lista(cfg.falsos), todos = lista(cfg.conjuntos).concat(falsos);
    var remover = K().falsosDoRadio(res.total);
    var tirar = remover === "todos" ? falsos.slice() : embaralhar(falsos, rolar).slice(0, remover);
    var ficam = embaralhar(todos.filter(function (c) { return tirar.indexOf(c) < 0; }), rolar);
    var txt = "Rádio em " + ponto.nome + " (" + res.total + ": " + (remover === "todos" ? "todos os falsos saem" : remover + " falso(s) a menos") + "): " + ficam.join(" · ");
    leitura(e, t.quem, ponto, "radio", txt, { conjuntos: ficam });
    ev(s, t.nome + " sintoniza o rádio em " + ponto.nome + ": " + ficam.length + " conjunto(s) para ordenar.");
  }

  /* LABORATÓRIO: d4, d6… até a Aptidão (Exatas); não decrescente. */
  function iniciarLaboratorio(e, fichas, pid, b, ponto, cfg, s) {
    var apt = periciaEsp(b, "aptidao:exatas");
    var mente = R().dadoDoAtributo(b, "mente");
    var n = inteiro(cfg.sequencia, 4, 6, 4);
    var faces = [], f = 4;
    for (var i = 0; i < n; i++) { faces.push(Math.min(f, apt.faces)); f = R().passoDado(f, 1, false); }
    var lab = { id: "lab-" + id(), tipo: "laboratorio", nome: "Laboratório: " + ponto.nome, ponto: ponto.id, publico: true, estado: "aberto", config: { faces: faces, rerrolagens: Math.floor(mente / 2), ponto: ponto.id }, segredo: {}, por: {}, dados: { quem: pid, valores: [], rerrolagens: Math.floor(mente / 2) }, historico: [] };
    e.proc.desafios.push(normalizarDesafio(lab));
    ev(s, nomeDe(fichas, pid) + " abre o laboratório em " + ponto.nome + ": " + n + " dados (" + faces.map(function (x) { return "d" + x; }).join(", ") + "), " + lab.dados.rerrolagens + " nova(s) rolagem(ns).");
    s.resultado.laboratorio = lab.id;
  }
  OP("laboratorio", function (e, fichas, o, papel, rolar, s) {
    var d = desafio(e, o.id);
    if (!d || d.tipo !== "laboratorio") return { ok: false, motivo: "Análise não encontrada." };
    var pid = d.dados.quem;
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "A análise é de " + nomeDe(fichas, pid) + "." };
    if (d.estado !== "aberto") return { ok: false, motivo: "A análise acabou." };
    var faces = lista(d.config.faces), v = d.dados.valores;
    var nome = nomeDe(fichas, pid);
    if (o.acao === "rolar") {
      if (v.length >= faces.length) return { ok: false, motivo: "Todos os dados já saíram: conclua." };
      var x = rolar(faces[v.length]);
      v.push(x);
      hist(d, "d" + faces[v.length - 1] + " = " + x);
      ev(s, nome + " · laboratório: d" + faces[v.length - 1] + " = " + x + (v.length > 1 && x < v[v.length - 2] ? " (menor que o anterior!)" : "") + ".");
    } else if (o.acao === "rerrolar") {
      var i = inteiro(o.indice, 0, v.length - 1, 0);
      if (!d.dados.rerrolagens) return { ok: false, motivo: "Sem novas rolagens." };
      if (i >= v.length) return { ok: false, motivo: "Esse dado ainda não saiu." };
      var antes = v[i];
      v[i] = rolar(faces[i]);
      d.dados.rerrolagens--;
      hist(d, "nova rolagem do " + (i + 1) + "º: " + antes + " → " + v[i]);
      ev(s, nome + " rola de novo o " + (i + 1) + "º dado: " + antes + " → " + v[i] + " (" + d.dados.rerrolagens + " restante(s)).");
    } else if (o.acao === "concluir") {
      if (v.length < faces.length) return { ok: false, motivo: "Faltam dados." };
      var ok = v.every(function (val, k) { return k === 0 || val >= v[k - 1]; });
      d.estado = "encerrado";
      var ponto = e.investigacao.pontos.filter(function (p) { return p.id === d.config.ponto; })[0];
      var cfg = ponto ? obj(ponto.ferramentas.laboratorio) : {};
      var txt = ok ? "Laboratório em " + (ponto ? ponto.nome : "?") + " [" + v.join(", ") + "]: " + (cfg.texto || "análise concluída.") : "Laboratório em " + (ponto ? ponto.nome : "?") + " [" + v.join(", ") + "]: a sequência quebrou — amostra inconclusiva.";
      if (ponto) leitura(e, pid, ponto, "laboratorio", txt, { sucesso: ok });
      hist(d, ok ? "Sequência válida." : "Sequência quebrada.");
      ev(s, nome + " · laboratório: " + (ok ? "sequência não decrescente — resultado revelado." : "a sequência caiu: inconclusivo."));
      log(e, nome + ": laboratório " + (ok ? "concluído" : "inconclusivo") + ".");
      s.resultado.sucesso = ok;
    } else return { ok: false, motivo: "Ação desconhecida." };
  });

  /* O COMPÊNDIO: quem carrega, e quem ele deixa consultar. */
  OP("compendium", function (e, fichas, o, papel, rolar, s) {
    var c = e.proc.compendium;
    if (o.acao === "permitir") {
      if (!c.portador || !podeAgir(papel, c.portador)) return { ok: false, motivo: "Só quem carrega o compêndio permite a consulta." };
      var alvo = String(o.personagem || "");
      if (!fichas[alvo]) return { ok: false, motivo: "Quem?" };
      c.permitidos = c.permitidos.filter(function (p) { return p !== alvo; });
      if (o.valor !== false) c.permitidos.push(alvo);
      ev(s, nomeDe(fichas, c.portador) + (o.valor !== false ? " deixa " : " não deixa mais ") + nomeDe(fichas, alvo) + " consultar o compêndio.");
      return;
    }
    return { ok: false, motivo: "Ação desconhecida." };
  });

  /* RELATÓRIO de campo: o registro de evidências do grupo, igual para
     todos. Cada campo tem versão: quem salva por cima de um texto mais novo
     recebe o conflito, e nada se perde. */
  OP("relatorio", function (e, fichas, o, papel, rolar, s) {
    var campo = K().RELATORIO.filter(function (r) { return r.id === o.campo; })[0];
    if (!campo) return { ok: false, motivo: "Campo desconhecido." };
    var pid = String(o.quem || "");
    if (!papel.mestre && !podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
    var a = e.proc.relatorio[campo.id] || { texto: "", v: 0, por: "" };
    if (o.v !== undefined && Number(o.v) !== a.v) return { ok: false, conflito: true, motivo: campo.nome + ": outra pessoa editou este campo. Atualize e junte os textos." };
    e.proc.relatorio[campo.id] = { texto: texto(o.texto, 3000), v: a.v + 1, por: fichas[pid] ? nomeDe(fichas, pid) : "Mestre" };
    ev(s, "Relatório: " + campo.nome + " atualizado.");
  });

  /* ---------------------------------------------------------------
     TABELA POR RODADA: a sobrecarga do ambiente (Gamma p. 74)
     --------------------------------------------------------------- */
  OP("tabela", function (e, fichas, o, papel, rolar, s) {
    var t = e.proc.tabelas.filter(function (x) { return x.id === o.id; })[0];
    if (o.acao === "sobrecarga") {
      /* Tabela pronta de cada ambiente (Gamma p. 74), já ativa. */
      var am = K().SOBRECARGA_AMBIENTES[o.ambiente];
      if (!am) return { ok: false, motivo: "Escolha o ambiente." };
      e.proc.tabelas = e.proc.tabelas.filter(function (x) { return x.id !== "sobrecarga-gamma"; });
      e.proc.tabelas.push(normalizarTabela({ id: "sobrecarga-gamma", nome: "Sobrecarga mental — " + am.nome, linhas: am.linhas.map(function (l) { return { de: l.de, ate: l.ate || 999, pd: l.pd }; }), inicio: e.proc.rodada, ativa: true, fonte: "Gamma p. 74" }));
      ev(s, "Sobrecarga mental: ambiente " + am.nome.toLowerCase() + "."); log(e, "Sobrecarga mental ativa (" + am.nome.toLowerCase() + ").");
      return;
    }
    if (o.acao === "remover") { e.proc.tabelas = e.proc.tabelas.filter(function (x) { return x !== t; }); ev(s, "Tabela removida.", true); return; }
    if (!t) return { ok: false, motivo: "Tabela não encontrada." };
    if (o.acao === "ativar") { t.ativa = o.valor !== false; if (t.ativa && o.inicio !== undefined) t.inicio = inteiro(o.inicio, 0, 100000, e.proc.rodada); else if (t.ativa && o.agora) t.inicio = e.proc.rodada; }
    else if (o.acao === "suspender") t.suspensa = o.valor !== false;
    else if (o.acao === "isentar") { var r = String(inteiro(o.rodada, 0, 100000, e.proc.rodada)); t.isentos[r] = lista(t.isentos[r]).filter(function (p) { return p !== o.personagem; }); if (o.valor !== false) t.isentos[r].push(String(o.personagem)); }
    else return { ok: false, motivo: "Ação desconhecida." };
    log(e, t.nome + ": " + (t.ativa ? (t.suspensa ? "suspensa" : "ativa desde a rodada " + t.inicio) : "desligada") + ".");
    ev(s, t.nome + ": " + o.acao + ".");
  }, { mestre: true, semFicha: true });
  function linhaDaTabela(t, rodadaCena) {
    var n = rodadaCena - t.inicio + 1;
    return lista(t.linhas).filter(function (l) { return n >= l.de && n <= l.ate; })[0] || null;
  }
  function aplicarTabelas(e, fichas, r, rolar, s) {
    e.proc.tabelas.forEach(function (t) {
      if (!t.ativa || t.suspensa || t.aplicadas.indexOf(r) >= 0) return;
      var l = linhaDaTabela(t, r);
      t.aplicadas.push(r);
      if (!l) return;
      if (!l.pd) return;
      var isentos = lista(t.isentos[String(r)]);
      presentes(e, fichas).forEach(function (pid) {
        var b = bloco(fichas, pid);
        if (isentos.indexOf(pid) >= 0) { ev(s, nomeDe(fichas, pid) + ": isento de " + t.nome + " nesta rodada."); return; }
        var dn = rolarExpr(l.pd, rolar);
        if (!dn.total) return;
        M().aplicarDano(b, { valor: dn.total, tipo: "emocional", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " · " + t.nome + " (" + descreverRolagem(dn) + "): " + y.texto); log(e, nomeDe(fichas, pid) + " · " + t.nome + ": " + y.texto); });
      });
    });
  }

  /* ---------------------------------------------------------------
     ENCERRAR A RODADA (fora do combate) — e o que vem com ela
     --------------------------------------------------------------- */
  function fimDeRodadaComum(e, fichas, r, rolar, s) {
    aplicarTabelas(e, fichas, e.proc.rodada, rolar, s);
    /* Sustentar: novo teste para quem não soltou. */
    e.proc.desafios.filter(function (d) { return d.tipo === "sustentar" && d.dados.sustentador; }).forEach(function (d) {
      var pid = d.dados.sustentador, b = bloco(fichas, pid);
      if (!b) { d.dados.sustentador = ""; return; }
      d.dados.rodadas = inteiro(d.dados.rodadas, 0, 99, 0) + 1;
      var mt = M().montar(b, { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Sustentar (fim da rodada " + r + ")", passos: [{ alvo: "pericia", n: -Math.min(4, d.dados.rodadas), fonte: "Cansaço (" + d.dados.rodadas + " rodada(s))" }] }, {});
      if (!mt.ok) return;
      var res = M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {});
      ME().registrarRolagem(e, pid, nomeDe(fichas, pid), mt.montagem, res, s);
      var passando = lista(d.dados.passando).filter(function (p) { return p.rodada === r; });
      if (res.sucesso) { ev(s, nomeDe(fichas, pid) + " segura " + d.nome + " (" + ME().descreverResultado(res) + ")."); hist(d, "Fim da rodada " + r + ": segura."); }
      else {
        d.dados.sustentador = ""; d.dados.rodadas = 0;
        var cons = obj(d.config.consequencia);
        ev(s, nomeDe(fichas, pid) + " não segura " + d.nome + " (" + ME().descreverResultado(res) + ")!");
        hist(d, "Fim da rodada " + r + ": soltou.");
        passando.forEach(function (p) {
          var bp = bloco(fichas, p.pid);
          var dn = rolarExpr(cons.dano || "1d4", rolar);
          if (bp && dn.total) M().aplicarDano(bp, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, p.pid) + " é esmagado(a) (" + descreverRolagem(dn) + "): " + y.texto); });
        });
      }
      log(e, d.nome + ": fim da rodada " + r + (res.sucesso ? " — segura." : " — soltou."));
    });
    perseguicaoFimDeRodada(e, fichas, r, rolar, s);
    esconderijoFimDeRodada(e, fichas, r, rolar, s);
  }
  OP("encerrarRodada", function (e, fichas, o, papel, rolar, s, ctx) {
    if (e.combate.ativo) return ME().OPERACOES.proximaRodada(e, fichas, o, papel, rolar, s, ctx);
    var r = e.proc.rodada;
    if (o.rodada !== undefined && o.rodada !== null && Number(o.rodada) !== r) return { ok: false, motivo: "A rodada " + o.rodada + " já foi encerrada." };
    if (e.proc.encerradas.indexOf(r) >= 0) return { ok: false, motivo: "A rodada " + r + " já foi encerrada." };
    fimDeRodadaComum(e, fichas, r, rolar, s);
    presentes(e, fichas).forEach(function (pid) { M().fimDeRodada(bloco(fichas, pid), r, rolar).forEach(function (y) { ev(s, nomeDe(fichas, pid) + ": " + y.texto); log(e, nomeDe(fichas, pid) + ": " + y.texto); }); });
    e.proc.encerradas.push(r);
    e.proc.rodada = r + 1;
    e.proc.encerradas = e.proc.encerradas.slice(-60);
    log(e, "Fim da rodada " + r + " da cena.");
    ev(s, "Rodada " + e.proc.rodada + ".");
  }, { mestre: true });
  /* Em combate: a mesa chama estes ganchos em proximaRodada. */
  ME().gancho("fimDeRodadaCombate", function (e, fichas, r, rolar, s) {
    if (!e.proc) return;
    /* Afogamento: perde o dano no fim de cada rodada (Beta pp. 32–33). */
    e.proc.agarres.forEach(function (a) {
      if (a.soltouEm === r) return;
      var pa = ME().participante(e, a.vitima), b = pa ? ME().blocoDoAtor(e, fichas, pa) : null;
      if (!b) return;
      var dn = rolarExpr(a.dano, rolar);
      M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, pa.nome + " está sendo afogado(a) (" + descreverRolagem(dn) + "): " + y.texto); log(e, pa.nome + " (afogando): " + y.texto); });
    });
    e.proc.agarres = e.proc.agarres.filter(function (a) { var por_ = ME().participante(e, a.por); return a.soltouEm !== r && por_ && !ME().foraDeCombate(ME().blocoDoAtor(e, fichas, por_)); });
    fimDeRodadaComum(e, fichas, r, rolar, s);
    /* A rodada de combate também é uma rodada da cena (tabelas). */
    if (e.proc.encerradas.indexOf(e.proc.rodada) < 0) e.proc.encerradas.push(e.proc.rodada);
    e.proc.rodada++;
    e.proc.encerradas = e.proc.encerradas.slice(-60);
  });
  ME().gancho("inicioDeRodadaCombate", function (e, fichas, r, rolar, s) {
    if (!e.proc) return;
    avancarEtapa(e, fichas, r, rolar, s);
    ondasNoInicio(e, fichas, r, rolar, s);
    tributoNoInicio(e, fichas, r, rolar, s);
  });
  ME().gancho("novaCena", function (e) {
    if (!e.proc) return;
    e.proc.rodada = 1; e.proc.encerradas = []; e.proc.agarres = []; e.proc.tributos = [];
    e.proc.perseguicao = null; e.proc.esconderijo = null;
    encerrarEncontro(e);
  });
  ME().gancho("aoDano", function (e, fichas, alvoPa, b, x, s) {
    if (!e.proc || !x.ator || !x.valor) return;
    /* Atordoar: perde a próxima ação. */
    if (x.atordoa && b && M().pontos(b, "pv") > 0) { b.estado.perdeAcao = 2; ev(s, alvoPa.nome + " fica atordoado(a) por 1 rodada."); }
    /* Objeto destruído: o que ele prendia. */
    if (alvoPa && alvoPa.tipo === "npc" && b.recursos.pv.atual <= 0 && lista(alvoPa.aoDestruir).length && !alvoPa.destruido) {
      alvoPa.destruido = true;
      aoDestruir(e, fichas, alvoPa, s);
    }
  });
  function aoDestruir(e, fichas, pa, s) {
    pa.aoDestruir.forEach(function (efeito) {
      var m = /^(atordoar|tirarRd):(.+)$/.exec(efeito);
      if (!m) return;
      var alvos = e.combate.participantes.filter(function (p) { return p.ameaca === m[2] || p.id === m[2]; });
      if (m[1] === "atordoar") alvos.forEach(function (p) { if (p.bloco.estado.perdeAcao !== 2) { p.bloco.estado.perdeAcao = 2; ev(s, p.nome + " fica atordoado(a) por 1 rodada."); } });
      if (m[1] === "tirarRd") alvos.forEach(function (p) { p.rd = 0; ev(s, p.nome + " perde a redução de dano."); });
    });
    log(e, pa.nome + " foi destruído(a).");
  }

  /* ---------------------------------------------------------------
     AFOGAR e ESCAPAR (Beta p. 33)
     --------------------------------------------------------------- */
  ME().gancho("aoAtaque", function (e, fichas, d, at, alvo, rolar, s, momento, arma) {
    if (!e.proc) return false;
    if (momento === "acerto" && arma && lista(arma.efeitos).indexOf("afogar") >= 0) {
      var esp = lista(at.especiais).filter(function (x) { return x.motor && x.motor.tipo === "afogar"; })[0];
      e.proc.agarres = e.proc.agarres.filter(function (a) { return a.vitima !== alvo.id; });
      e.proc.agarres.push({ vitima: alvo.id, por: at.id, desde: e.combate.rodada, dano: esp && esp.motor.dano ? esp.motor.dano : [1, 6], soltouEm: 0 });
      ev(s, at.nome + " agarra " + alvo.nome + " e o(a) afoga: só pode tentar escapar; perde " + (esp && esp.motor.dano ? esp.motor.dano.join("d") : "1d6") + " PV no fim de cada rodada.");
      log(e, at.nome + " afoga " + alvo.nome + ".");
      return true;
    }
    if (momento === "escapar") {
      var ator = ME().participante(e, d.ator);
      var vitimaId = d.alvo && e.proc.agarres.some(function (a) { return a.vitima === d.alvo; }) ? d.alvo : d.ator;
      var ag = e.proc.agarres.filter(function (a) { return a.vitima === vitimaId; })[0];
      if (!ag) { ev(s, d.nome + ": ninguém está agarrado(a)."); return false; }
      var por_ = ME().participante(e, ag.por);
      var bPor = ME().blocoDoAtor(e, fichas, por_);
      if (!bPor) return false;
      var mt = M().montar(bPor, { pericia: "luta", tipo: "oposto", dt: null, rotulo: "Luta (segurar)" }, {});
      var rr = mt.ok ? M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
      if (mt.ok) ME().registrarRolagem(e, por_.id, por_.nome, mt.montagem, rr, s);
      var v = M().opor(d.resultado, rr, rolar);
      var vit = ME().participante(e, vitimaId);
      if (v === "a") { ag.soltouEm = e.combate.rodada; e.proc.agarres = e.proc.agarres.filter(function (a) { return a !== ag; }); e.proc.agarres.push(ag); ev(s, (ator.id === vitimaId ? ator.nome + " escapa" : ator.nome + " solta " + (vit ? vit.nome : "?")) + " de " + por_.nome + " (" + d.resultado.total + " × " + rr.total + "): sem o dano desta rodada."); }
      else ev(s, (ator.id === vitimaId ? ator.nome : ator.nome + " (ajudando)") + " não consegue soltar (" + d.resultado.total + " × " + rr.total + ").");
      return false;
    }
    return false;
  });
  ME().gancho("validarDeclaracao", function (e, fichas, pa, d) {
    if (!e.proc) return "";
    /* Ondas: quem chegou nesta rodada gasta a ação chegando. */
    if (pa.tipo === "npc" && pa.chegaEm && e.combate.rodada < pa.chegaEm) return pa.nome + " ainda está chegando (age a partir da rodada " + pa.chegaEm + ").";
    var ag = e.proc.agarres.filter(function (a) { return a.vitima === pa.id && a.soltouEm !== e.combate.rodada; })[0];
    if (ag && d.acao !== "escapar") return pa.nome + " está sendo afogado(a): só pode tentar escapar.";
    if (pa.tipo === "npc" && e.proc.agarres.some(function (a) { return a.por === pa.id && a.soltouEm !== e.combate.rodada; }) && d.acao !== "outra") return pa.nome + " está agarrando alguém e não faz outra coisa.";
    if (d.acao === "escapar" && !ag && !lista(e.combate.presos).some(function (a) { return a.vitima === pa.id || (d.alvo && a.vitima === d.alvo); }) && !(d.alvo && e.proc.agarres.some(function (a) { return a.vitima === d.alvo; }))) return "Escapar: escolha o aliado agarrado como alvo (ou ser você o agarrado).";
    return "";
  });
  ME().gancho("passosDeclaracao", function (e, fichas, pa, d) {
    var l = [];
    if (!e.proc) return l;
    if (d.acao === "escapar" && e.proc.agarres.some(function (a) { return a.vitima === pa.id; })) l.push({ n: -1, fonte: "Escapar sendo afogado (−1 passo)" });
    return l;
  });

  /* ---------------------------------------------------------------
     ENCONTROS: etapas, ondas, tributo, efeitos em grupo
     --------------------------------------------------------------- */
  /* O que cabe num combate (a mesa normaliza no mesmo limite). */
  var MAX_PARTICIPANTES = 30;
  function pcsNoCombate(e) { return e.combate.participantes.filter(function (p) { return p.tipo === "pc"; }); }
  function contagemDaOnda(cfg, n, numeroOnda) {
    var q = inteiro(cfg.quantidade, 1, 12, 1);
    return Math.max(1, Math.min(MAX_PARTICIPANTES, (cfg.contagem === "fixa" ? q : cfg.contagem === "metade" ? Math.floor(n / 2) : q * n) * (cfg.crescente ? numeroOnda : 1)));
  }
  /* As ondas contam da rodada em que a etapa começou (`desde`). */
  function rodadaDeOnda(cfg, r) {
    r = r - inteiro(cfg.desde, 0, 100000, 1) + 1;
    var primeira = inteiro(cfg.primeira, 0, 999, 2), intervalo = inteiro(cfg.intervalo, 1, 99, 2);
    return r >= primeira && (r - primeira) % intervalo === 0;
  }
  function adicionarOcorrencias(e, ameacaId, quantos, extra, s) {
    var am = ameacaId && typeof ameacaId === "object" ? ameacaId : A().porId(ameacaId);
    if (!am) return [];
    var ids = [], iguais = e.combate.participantes.filter(function (p) { return p.ameaca === am.id; });
    var ja = iguais.reduce(function (a, p) { var m = / (\d+)$/.exec(p.nome); return m ? Math.max(a, Number(m[1])) : a; }, iguais.length);
    for (var i = 0; i < quantos; i++) {
      var base = A().paraNpc(am.ordem2, am.nome + " " + (ja + i + 1));
      if (!base) break;
      var npc = ME().novoNpc(Object.assign({}, base, { ameaca: am.id }, extra || {}));
      if (npc) { e.combate.participantes.push(npc); ids.push(npc.id); }
    }
    return ids;
  }
  /* Quantas ocorrências cabem. Sem lugar, saem primeiro os caídos de ondas anteriores. */
  function vagasParaOnda(e, n, s) {
    var c = e.combate, sobra = c.participantes.length + n - MAX_PARTICIPANTES;
    if (sobra > 0) {
      var fora = c.participantes.filter(function (p) { return p.tipo === "npc" && p.onda && ME().foraDeCombate(p.bloco); }).slice(0, sobra).map(function (p) { return p.id; });
      c.participantes = c.participantes.filter(function (p) { return fora.indexOf(p.id) < 0; });
      c.declaracoes = c.declaracoes.filter(function (d) { return fora.indexOf(d.ator) < 0; });
    }
    var cabem = Math.max(0, Math.min(n, MAX_PARTICIPANTES - c.participantes.length));
    if (cabem < n) ev(s, "O combate comporta " + MAX_PARTICIPANTES + " participantes: " + (cabem ? "só " + cabem + " de " + n + " entram." : "ninguém mais entra até alguém sair."), true);
    return cabem;
  }
  function ondasNoInicio(e, fichas, r, rolar, s) {
    var en = e.proc.encontro;
    if (!en || !en.ativo || !en.ondas || en.ondas.paradas) return;
    var cfg = en.ondas;
    if (!rodadaDeOnda(cfg, r)) return;
    cfg.geradas = lista(cfg.geradas);
    if (cfg.maximo && cfg.geradas.length >= cfg.maximo) return;
    if (cfg.geradas.some(function (g) { return g.rodada === r; })) return;
    var numero = cfg.geradas.length + 1;
    var n = vagasParaOnda(e, contagemDaOnda(cfg, pcsNoCombate(e).length || 1, numero), s);
    if (!n) return;
    var am = ameacaDaOnda(en.config, cfg.ameaca);
    var ids = adicionarOcorrencias(e, am, n, { chegaEm: r + inteiro(cfg.chegada, 0, 9, 0), onda: numero }, s);
    cfg.geradas.push({ rodada: r, ids: ids, n: ids.length });
    ev(s, "Onda " + numero + ": " + ids.length + " " + (am || { nome: cfg.ameaca }).nome + "(s)" + (cfg.chegada ? " — agem a partir da rodada " + (r + cfg.chegada) : "") + ".");
    log(e, "Onda " + numero + " (" + ids.length + ").");
  }
  function tributoNoInicio(e, fichas, r, rolar, s) {
    e.combate.participantes.filter(function (p) { return p.tipo === "npc" && !ME().foraDeCombate(p.bloco); }).forEach(function (chefe) {
      lista(chefe.especiais).filter(function (x) { return x.motor.tipo === "tributo"; }).forEach(function (esp) {
        if (chefe.bloco.recursos.pv.atual > inteiro(esp.motor.limite, 0, 999, 20)) return;
        var chave = chefe.id + ":" + r;
        if (e.proc.tributos.indexOf(chave) >= 0) return;
        e.proc.tributos.push(chave);
        var lacaios = e.combate.participantes.filter(function (p) { return p.ameaca === esp.motor.ameaca && !ME().foraDeCombate(p.bloco) && (!p.chegaEm || p.chegaEm <= r); });
        if (!lacaios.length) return;
        var cura = lacaios.length * inteiro(esp.motor.cura, 0, 99, 10);
        e.combate.participantes = e.combate.participantes.filter(function (p) { return lacaios.indexOf(p) < 0; });
        chefe.bloco.recursos.pv.atual = Math.min(chefe.bloco.recursos.pv.max, chefe.bloco.recursos.pv.atual + cura);
        ev(s, esp.nome + ": " + lacaios.length + " " + lacaios[0].nome.replace(/\s\d+$/, "") + "(s) explodem em lodo — " + chefe.nome + " recupera " + cura + " PV.");
        log(e, esp.nome + ": " + chefe.nome + " +" + cura + " PV.");
      });
    });
  }
  function encerrarEncontro(e) { e.proc.encontro = null; }
  function etapaDoEncontro(en) { return lista(obj(en.config).etapas).filter(function (x) { return x.id === en.etapa; })[0] || null; }
  /* No começo da rodada: a etapa que cumpriu a condição passa para a seguinte. */
  function avancarEtapa(e, fichas, r, rolar, s) {
    var en = e.proc.encontro;
    if (!en || !en.ativo) return;
    var et = etapaDoEncontro(en), etapas = en.config.etapas;
    if (!et || et.avanco === "mestre") return;
    if (et.avanco === "rodadas" && r - en.etapaInicio < et.rodadas) return;
    if (et.avanco === "derrotados") {
      var inimigos = e.combate.participantes.filter(function (p) { return p.tipo === "npc" && !p.objeto; });
      if (inimigos.some(function (p) { return !ME().foraDeCombate(p.bloco); })) return;
      if (en.ondas && !en.ondas.paradas ? lista(en.ondas.geradas).length < Math.max(1, en.ondas.maximo) : !inimigos.length) return;
    }
    var proxima = etapas[etapas.indexOf(et) + 1];
    if (proxima) { en.etapa = proxima.id; iniciarEtapa(e, fichas, en, s, rolar); return; }
    encerrarEncontro(e);
    ev(s, "O encontro chegou ao fim: " + en.config.nome + "."); log(e, "Encontro encerrado: " + en.config.nome + ".");
  }
  OP("encontro", function (e, fichas, o, papel, rolar, s) {
    var en = e.proc.encontro;
    if (o.acao === "iniciar") {
      var pr = preparado(e, "encontro", o.preparado);
      if (!pr) return { ok: false, motivo: "Esse encontro já não está guardado." };
      if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes: as ondas entram nele." };
      if (en && en.ativo) return { ok: false, motivo: "Encerre o encontro em andamento antes de começar outro." };
      en = e.proc.encontro = { config: Object.assign({ proprio: true }, copiar(pr)), ativo: true, etapa: pr.etapas[0].id, ondas: null };
      log(e, "Encontro: " + pr.nome + ".", true); /* em jogo, só o nome da etapa é público */
      iniciarEtapa(e, fichas, en, s, rolar);
      return;
    }
    if (!en || !en.ativo || !e.combate.ativo) return { ok: false, motivo: "Não há encontro em andamento." };
    var cfg = obj(en.config);
    if (o.acao === "etapa" && !cfg.etapas.some(function (x) { return x.id === o.etapa; })) return { ok: false, motivo: "Essa etapa não existe neste encontro." };
    if (o.acao === "etapa") { en.etapa = texto(o.etapa, 40); iniciarEtapa(e, fichas, en, s, rolar); return; }
    if (o.acao === "ondas") { if (!en.ondas) return { ok: false, motivo: "Este encontro não tem ondas." }; en.ondas.paradas = o.valor === false; ev(s, en.ondas.paradas ? "Ondas paradas pelo Mestre." : "Ondas retomadas."); log(e, s.eventos[0].texto); return; }
    if (o.acao === "ondaAgora") {
      if (!en.ondas) return { ok: false, motivo: "Este encontro não tem ondas." };
      var numero = lista(en.ondas.geradas).length + 1;
      var cabem = vagasParaOnda(e, contagemDaOnda(en.ondas, pcsNoCombate(e).length || 1, numero), s);
      if (!cabem) return { ok: false, motivo: "O combate já está com " + MAX_PARTICIPANTES + " participantes: tire alguém antes." };
      var ids = adicionarOcorrencias(e, ameacaDaOnda(cfg, en.ondas.ameaca), cabem, { chegaEm: e.combate.rodada + inteiro(en.ondas.chegada, 0, 9, 0), onda: numero }, s);
      en.ondas.geradas.push({ rodada: e.combate.rodada, ids: ids, n: ids.length, manual: true });
      ev(s, "Onda " + numero + " (Mestre): " + ids.length + ".");
      return;
    }
    if (o.acao === "encerrar") { encerrarEncontro(e); ev(s, "Encontro encerrado."); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  }, { mestre: true });
  function iniciarEtapa(e, fichas, en, s, rolar) {
    var et = etapaDoEncontro(en);
    en.ondas = et.ondas ? Object.assign({ geradas: [], paradas: false }, copiar(et.ondas)) : null;
    en.etapaInicio = rodadaAtual(e);
    ev(s, "Etapa: " + et.nome + (et.avanco === "rodadas" ? " (" + et.rodadas + " rodada(s))" : "") + ".");
    log(e, "Encontro — " + et.nome + ".");
    if (et.texto) ev(s, et.texto, true);
    /* A primeira onda pode vir na própria rodada em que a etapa começa. */
    if (en.ondas) { en.ondas.desde = en.etapaInicio; ondasNoInicio(e, fichas, en.etapaInicio, rolar, s); }
  }
  /* Adicionar ocorrências de uma ameaça do catálogo (cada uma com PV e ações próprios). */
  OP("adicionarAmeaca", function (e, fichas, o, papel, rolar, s) {
    if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes." };
    /* Do catálogo (id) ou do Homebrew (a ficha nativa copiada na hora). */
    var am = o.ficha ? { id: "hb-" + texto(o.homebrewId || "homebrew", 40), nome: texto(o.nome, 80) || "Ameaça", ordem2: A().normalizar(o.ficha) } : A().porId(o.ameaca);
    if (!am) return { ok: false, motivo: "Ameaça não encontrada." };
    if (am.ordem2.semFicha) return { ok: false, motivo: am.nome + " não tem ficha nos arquivos (só efeitos)." };
    var extra = { oculto: o.oculto === true };
    if (o.rd !== undefined && o.rd !== null && o.rd !== "") extra.rd = inteiro(o.rd, 0, 99, 0);
    if (o.aoDestruir) extra.aoDestruir = lista(o.aoDestruir);
    var ids = adicionarOcorrencias(e, o.ficha ? am : am.id, inteiro(o.quantidade, 1, 20, 1), extra, s);
    ev(s, ids.length + " " + am.nome + "(s) no combate.", o.oculto === true);
  }, { mestre: true, semFicha: true });
  /* Um objeto de cena atacável, com PV e RD próprios. */
  OP("adicionarObjeto", function (e, fichas, o, papel, rolar, s) {
    if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes." };
    var npc = ME().novoNpc({ nome: texto(o.nome, 80) || "Objeto", pv: inteiro(o.pv, 1, 999, 5), rd: o.rd, objeto: true, aoDestruir: lista(o.aoDestruir), atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: { acrobacia: 4 }, ataques: [{ nome: "—", alcance: "corpo", dano: 0 }] });
    npc.armaduraAuto = false;
    e.combate.participantes.push(npc);
    ev(s, npc.nome + " pode ser atacado (PV " + npc.bloco.recursos.pv.max + (npc.rd ? ", RD " + npc.rd : "") + ").");
  }, { mestre: true, semFicha: true });

  /* Efeito em grupo: todos testam ao mesmo tempo (decisão: rola direto). */
  OP("efeitoEmGrupo", function (e, fichas, o, papel, rolar, s) {
    var pr = preparado(e, "efeito", o.efeito);
    if (!pr) return { ok: false, motivo: "Efeito não encontrado." };
    /* Atinge quem o Mestre marcou: ninguém marcado não vira todos. */
    var alvos = presentesEntre(fichas, lista(o.alvos).map(String));
    if (!alvos.length) return { ok: false, motivo: "Escolha quem o efeito atinge." };
    efeitoNosAlvos(e, fichas, motorDoEfeito(pr), alvos, lista(o.abrigo).map(String), rolar, s);
  }, { mestre: true });
  function efeitoNosAlvos(e, fichas, ef, alvos, abrigados, rolar, s) {
    var nomeEf = ef.nome || "Efeito";
    alvos.forEach(function (pid) {
      var b = bloco(fichas, pid), nome = nomeDe(fichas, pid);
      var res = null;
      if (ef.pericia) {
        var bonus = abrigados.indexOf(pid) >= 0 && ef.abrigo ? [{ faces: inteiro(ef.abrigo.bonus, 4, 12, 6), fonte: "Abrigo" }] : [];
        var mt = M().montar(b, { pericia: ef.pericia, dt: inteiro(ef.dt, 0, 40, 10), rotulo: nomeEf + " (" + K().nomeDaPericia(null, ef.pericia) + ")", bonus: bonus }, {});
        if (mt.ok) { res = M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {}); ME().registrarRolagem(e, pid, nome, mt.montagem, res, s); M().aposTeste(b, mt.montagem, res); }
      }
      var passou = res ? res.sucesso === true : false;
      var parte = passou ? obj(ef.sucesso) : obj(ef.falha);
      var exprDano = parte.dano || ef.dano;
      if (passou && abrigados.indexOf(pid) >= 0 && ef.abrigo && ef.abrigo.semDanoNoSucesso) exprDano = null;
      var linha = nome + " · " + nomeEf + (res ? ": " + ME().descreverResultado(res) : "");
      if (exprDano) {
        var dn = rolarExpr(exprDano, rolar);
        var valor = passou && parte.metade ? Math.floor(dn.total / 2) : dn.total;
        if (valor) { var tipo = (parte.danoTipo || ef.danoTipo) === "emocional" ? "emocional" : "fisico"; M().aplicarDano(b, { valor: valor, tipo: tipo, externo: true }).forEach(function (y) { linha += " — " + descreverRolagem(dn) + (passou && parte.metade ? " ÷ 2" : "") + ": " + y.texto; }); }
      } else if (passou && abrigados.indexOf(pid) >= 0) linha += " — abrigado(a), sem dano";
      [["pv", "fisico"], ["pd", "emocional"]].forEach(function (par) {
        if (!parte[par[0]]) return;
        var dz = rolarExpr(parte[par[0]], rolar);
        if (dz.total) M().aplicarDano(b, { valor: dz.total, tipo: par[1], externo: true }).forEach(function (y) { linha += " — " + descreverRolagem(dz) + " " + par[0].toUpperCase() + ": " + y.texto; });
      });
      if (parte.caido) { b.estado.caido = true; linha += " Fica caído(a)."; }
      if (parte.pavor) M().darPavor(b).forEach(function (y) { linha += " " + y.texto; });
      if (parte.perdeAcao) { b.estado.perdeAcao = 2; linha += " Perde a próxima rodada."; }
      ev(s, linha); log(e, linha);
    });
  }
  /* Ação especial de uma ocorrência (Investida Equina, Derrubar, Enxurrada…). */
  OP("acaoEspecial", function (e, fichas, o, papel, rolar, s, ctx) {
    var pa = ME().participante(e, o.ator);
    if (!pa || pa.tipo !== "npc") return { ok: false, motivo: "Escolha a ameaça." };
    var esp = lista(pa.especiais).filter(function (x) { return x.id === o.especial; })[0];
    if (!esp) return { ok: false, motivo: "Esta ocorrência não tem essa ação." };
    var mo = esp.motor;
    if (mo.tipo === "area") {
      if (mo.acoes === 2 && !o.concluir) {
        pa.preparando = { especial: esp.id, rodada: e.combate.rodada };
        ev(s, pa.nome + " começa " + esp.nome + "… (quem gastar a ação procurando abrigo agora recebe +d" + (mo.abrigo ? mo.abrigo.bonus : 6) + ").");
        log(e, pa.nome + " começa " + esp.nome + ".");
        return;
      }
      pa.preparando = null;
      var abrigados = e.combate.declaracoes.filter(function (d) { return d.acao === "abrigo" && d.rodada >= e.combate.rodada - 1; }).map(function (d) { var p = ME().participante(e, d.ator); return p ? p.personagemId : ""; }).filter(Boolean).concat(lista(o.abrigo).map(String));
      var atingidos = pcsNoCombate(e).map(function (p) { return p.personagemId; }).filter(function (pid) { return fichas[pid]; });
      efeitoNosAlvos(e, fichas, Object.assign({ nome: esp.nome }, mo), atingidos.length ? atingidos : presentes(e, fichas), abrigados, rolar, s);
      return;
    }
    if (mo.tipo === "oposto") {
      var alvo = ME().participante(e, o.alvo);
      if (!alvo) return { ok: false, motivo: "Escolha o alvo." };
      var bA = ME().blocoDoAtor(e, fichas, alvo);
      var mA = M().montar(pa.bloco, { pericia: mo.pericia, tipo: "oposto", dt: null, rotulo: esp.nome }, {});
      var mD = M().montar(bA, { pericia: mo.contra, tipo: "oposto", dt: null, rotulo: "Contra " + esp.nome, bonus: o.esquivou && mo.bonusSeEsquivou ? [{ faces: mo.bonusSeEsquivou, fonte: "Esquivou" }] : [] }, {});
      if (!mA.ok || !mD.ok) return { ok: false, motivo: (mA.motivo || mD.motivo) };
      var rA = M().resolver(mA.montagem, M().rolar(mA.montagem, rolar), {}), rD = M().resolver(mD.montagem, M().rolar(mD.montagem, rolar), {});
      ME().registrarRolagem(e, pa.id, pa.nome, mA.montagem, rA, s);
      ME().registrarRolagem(e, alvo.id, alvo.nome, mD.montagem, rD, s);
      var v = M().opor(rA, rD, rolar);
      var linha = pa.nome + " · " + esp.nome + " em " + alvo.nome + ": " + rA.total + " × " + rD.total;
      if (v === "a") {
        if (mo.dano !== null && mo.dano !== undefined) { var dn = M().dano(rA, { dano: mo.dano }, [], true); M().aplicarDano(bA, { valor: dn.valor, tipo: "fisico", externo: true }).forEach(function (y) { linha += " — " + dn.valor + " de dano: " + y.texto; }); }
        lista(mo.condicoes).forEach(function (c) { if (c === "caido") { bA.estado.caido = true; linha += " Caído(a)."; } if (c === "atordoado") { bA.estado.perdeAcao = 2; linha += " Atordoado(a) 1 rodada."; } });
      } else linha += " — " + alvo.nome + " resiste.";
      ev(s, linha); log(e, linha);
      e.combate.agiu[pa.id] = (e.combate.agiu[pa.id] || 0) + 1;
      return;
    }
    return { ok: false, motivo: "Esta ação é narrada pelo Mestre." };
  }, { mestre: true });

  /* ---------------------------------------------------------------
     PERSEGUIÇÃO (Gamma pp. 80–81)
     --------------------------------------------------------------- */
  function folegoInicial(b, cfg, vigor) {
    if (cfg.veiculo) return 0;
    if (R().condicao(b, "exausto")) return 0;
    return Math.max(0, Math.floor(vigor / 2) - (R().condicao(b, "fatigado") ? 2 : 0));
  }
  OP("perseguicao", function (e, fichas, o, papel, rolar, s) {
    if (o.acao === "encerrar") { if (e.proc.perseguicao) e.proc.perseguicao.ativa = false; ev(s, "Perseguição encerrada."); return; }
    if (o.acao !== "iniciar") return { ok: false, motivo: "Ação desconhecida." };
    if (!o.nova || typeof o.nova !== "object") return { ok: false, motivo: "Monte a perseguição antes de começar." };
    var cfg = perseguicaoGamma(o.nova);
    var p = { ativa: true, inicio: Math.max(1, e.proc.rodada), config: cfg, por: {}, aplicadas: [] };
    presentes(e, fichas).forEach(function (pid) {
      var vigor = periciaEsp(bloco(fichas, pid), "vigor");
      p.por[pid] = { pa: 0, folego: folegoInicial(bloco(fichas, pid), cfg, vigor.faces), esforcos: 0, rodadaAgiu: 0 };
    });
    e.proc.perseguicao = p;
    e.proc.rodada = p.inicio;
    ev(s, "Perseguição: " + inteiro(cfg.rodadas, 1, 20, 4) + " rodadas.");
    log(e, "Perseguição iniciada.");
  }, { mestre: true });
  /* Uma perseguição montada pelo Mestre (Gamma p. 80): quem corre, o
     terreno, as metas acumuladas de cada rodada e o que acontece a quem
     fica abaixo. */
  function perseguicaoGamma(x) {
    var c = obj(x), adv = obj(c.adversario), n = inteiro(c.rodadas, 1, 20, 4), por = inteiro(c.metaPorRodada, 0, 99, 5), metas = [];
    for (var i = 1; i <= n; i++) metas.push({ rodada: i, minimo: lista(c.metas)[i - 1] !== undefined && lista(c.metas)[i - 1] !== "" ? inteiro(c.metas[i - 1], 0, 999, por * i) : por * i });
    return {
      regra: "gamma", nome: texto(c.nome, 120), papel: c.papel === "cacadores" ? "cacadores" : "presas", rodadas: n, limiares: metas, dt: inteiro(c.dt, 0, 40, 10),
      pericia: texto(c.pericia, 40) || "atletismo", veiculo: c.veiculo === true, escala: ["rapidos", "lentos"].indexOf(c.escala) >= 0 ? c.escala : "igual",
      cortar: c.cortar !== false, falha: { dano: texto(obj(c.falha).dano, 12), tipo: obj(c.falha).tipo === "emocional" ? "emocional" : "fisico", texto: texto(obj(c.falha).texto, 200) },
      adversario: { nome: texto(adv.nome, 80) || "o adversário", fisico: R().faces(adv.fisico, 6), pericia: R().faces(adv.pericia, 6) },
    };
  }
  function metaDaRodada(p, r) {
    var l = lista(p.config.limiares).filter(function (x) { return x.rodada === r; })[0];
    return l ? Math.max(0, l.minimo - inteiro(p.reducao, 0, 9999, 0)) : null;
  }
  function rodadaDaPerseguicao(e) { var p = e.proc.perseguicao; return p ? e.proc.rodada - p.inicio + 1 : 0; }
  OP("perseguir", function (e, fichas, o, papel, rolar, s, ctx) {
    var p = e.proc.perseguicao;
    if (!p || !p.ativa) return { ok: false, motivo: "Não há perseguição." };
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, x = p.por[pid];
    if (!x) return { ok: false, motivo: "Você não está na perseguição." };
    var r = rodadaDaPerseguicao(e);
    if (x.rodadaAgiu === r) return { ok: false, motivo: "Uma ação por rodada." };
    if (x.carregadoEm === r && o.acao === "avancar") return { ok: false, motivo: "Carregado(a) nesta rodada: não avança por si." };
    var cfg = p.config;
    var acao = String(o.acao || "avancar");
    if (acao === "recuperar") { x.folego += 2; x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " recupera o fôlego (+2 dados)."); return; }
    if (acao === "outra") { x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " faz outra coisa e não avança nesta rodada."); return; }
    if (acao === "consertar") { if (!x.avariado) return { ok: false, motivo: "Nada a consertar." }; x.avariado = 0; x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " conserta o veículo (ou deixa a montaria descansar)."); return; }
    if (acao === "atrapalhar") {
      if (p.atrapalhada) return { ok: false, motivo: "Atrapalhar já deu certo nesta cena." };
      if (!R().pericia(ag.b, o.pericia || "atletismo")) return { ok: false, motivo: "Escolha a perícia." };
      var rt = ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: texto(o.pericia, 60) || "atletismo", tipo: "oposto", dt: null, rotulo: "Atrapalhar (perseguição)" }), contexto: { proc: { tipo: "perseguicao", acao: "atrapalhar", rodada: r } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
      if (rt && rt.ok === false) return rt;
      x.rodadaAgiu = r;
      return rt;
    }
    if (!(acao === "avancar" || acao === "carregar" || (acao === "cortar" && cfg.cortar) || (acao === "sabotar" && cfg.papel === "presas"))) return { ok: false, motivo: acao === "cortar" ? "Não há como cortar caminho aqui." : "Ação desconhecida." };
    var pericia = texto(o.pericia, 40) || cfg.pericia || "atletismo";
    var alvo = null;
    if (acao === "carregar") {
      alvo = String(o.alvo || "");
      var y = p.por[alvo];
      if (!y || alvo === pid) return { ok: false, motivo: "Escolha quem carregar." };
    }
    if (acao === "sabotar") {
      alvo = String(o.alvo || "");
      if (!p.por[alvo] || alvo === pid) return { ok: false, motivo: "Escolha quem sabotar." };
    }
    var folego = inteiro(o.folego, 0, x.folego, 0);
    var bonus = []; for (var i = 0; i < folego; i++) bonus.push({ faces: 6, fonte: "Fôlego" });
    var passos = [];
    if (o.esforco) passos.push({ alvo: "pericia", n: 1, fonte: "Esforço extra" });
    if (acao === "carregar") passos.push({ alvo: "pericia", n: -1, fonte: "Carregando outro" });
    if (acao === "cortar") passos.push({ alvo: "pericia", n: -2, fonte: "Cortar caminho" });
    if (acao === "sabotar") passos.push({ alvo: "pericia", n: -1, fonte: "Sabotando" });
    if (cfg.escala !== "igual") passos.push({ alvo: "pericia", n: cfg.escala === "rapidos" ? 2 : -2, fonte: "Escala de velocidade" });
    if (x.avariado && r > x.avariado) passos.push({ alvo: "pericia", n: -2, fonte: "Veículo avariado" });
    if (x.sabotado === r) passos.push({ alvo: "pericia", n: -2, fonte: "Sabotado(a)" });
    var r0 = ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: pericia, dt: inteiro(cfg.dt, 0, 40, 10), rotulo: (acao === "carregar" ? "Carregar " + nomeDe(fichas, alvo) : acao === "cortar" ? "Cortar caminho" : acao === "sabotar" ? "Avançar sabotando " + nomeDe(fichas, alvo) : "Avançar") + " (perseguição, rodada " + r + ")", bonus: bonus, passos: passos }), contexto: { proc: { tipo: "perseguicao", acao: acao, alvo: alvo, esforco: !!o.esforco, folego: folego, pericia: pericia, rodada: r } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    if (r0 && r0.ok === false) return r0;
    x.folego -= folego;
    x.rodadaAgiu = r;
    return r0;
  });
  function concluirAvanco(e, fichas, t, res, s, rolar, cx) {
    var p = e.proc.perseguicao;
    if (!p) return;
    var pid = t.quem, x = p.por[pid], b = bloco(fichas, pid);
    if (!x) return;
    if (cx.acao === "atrapalhar") {
      var adv = obj(p.config.adversario), ds = [rolar(R().faces(adv.fisico, 6)), rolar(R().faces(adv.pericia, 6))];
      var rAdv = M().resolver({ dados: [{ faces: R().faces(adv.fisico, 6), fonte: "Físico", tipo: "atributo" }, { faces: R().faces(adv.pericia, 6), fonte: "Atletismo ou Acrobacia", tipo: "pericia" }], dt: null, modificador: 0, criticoMin: 6 }, { faces: ds, pavor: 0 }, {});
      var venceu = M().opor(res, rAdv, rolar) === "a";
      if (venceu) { p.reducao = inteiro(p.reducao, 0, 9999, 0) + res.rb; p.atrapalhada = true; }
      ev(s, t.nome + " atrapalha " + adv.nome + " (" + res.total + " × " + rAdv.total + "): " + (venceu ? "as metas caem " + res.rb + "." : "não funciona.")); log(e, s.eventos[s.eventos.length - 1].texto);
      return;
    }
    if (cx.esforco && p.config.veiculo) {
      if (res.dados.some(function (d) { return d.valor <= 2; })) { x.avariado = cx.rodada; ev(s, t.nome + ": o esforço estraga o veículo (ou cansa a montaria) — −2 passos a partir da próxima rodada, até consertar."); }
    } else if (cx.esforco) {
      x.esforcos++;
      var dn = rolarExpr(x.esforcos + "d4", rolar);
      M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: false }).forEach(function (y) { ev(s, t.nome + " · esforço extra (" + descreverRolagem(dn) + "): " + y.texto); });
    }
    var ganho = res.sucesso ? (cx.acao === "cortar" ? res.duasMaiores : M().pontuacao(res)) : res.rb;
    if (cx.acao === "sabotar" && cx.alvo && fichas[cx.alvo]) {
      var bv = bloco(fichas, cx.alvo), pf = ["luta", "acrobacia"].map(function (k) { return { k: k, f: periciaEsp(bv, k).faces }; }).sort(function (a, c) { return c.f - a.f; })[0].k;
      var m1 = M().montar(b, { pericia: "luta", tipo: "oposto", dt: null, rotulo: "Sabotar" }, {}), m2 = M().montar(bv, { pericia: pf, tipo: "oposto", dt: null, rotulo: "Resistir à sabotagem" }, {});
      if (m1.ok && m2.ok) {
        var s1 = M().resolver(m1.montagem, M().rolar(m1.montagem, rolar), {}), s2 = M().resolver(m2.montagem, M().rolar(m2.montagem, rolar), {});
        ME().registrarRolagem(e, pid, t.nome, m1.montagem, s1, s); ME().registrarRolagem(e, cx.alvo, nomeDe(fichas, cx.alvo), m2.montagem, s2, s);
        var sab = M().opor(s1, s2, rolar) === "a", jaFoi = p.por[cx.alvo].rodadaAgiu === cx.rodada;
        if (sab && !jaFoi) p.por[cx.alvo].sabotado = cx.rodada;
        ev(s, t.nome + " sabota " + nomeDe(fichas, cx.alvo) + " (" + s1.total + " × " + s2.total + "): " + (!sab ? "não consegue." : jaFoi ? "consegue, mas o alvo já tinha avançado." : "−2 passos no teste do alvo nesta rodada."));
      }
    }
    if (cx.acao === "carregar" && cx.alvo && p.por[cx.alvo]) {
      var y = p.por[cx.alvo];
      if (y.pa < x.pa) x.pa = y.pa;
      x.pa += ganho;
      if (x.pa > y.pa) y.pa = x.pa;
      y.carregadoEm = cx.rodada;
      ev(s, t.nome + " carrega " + nomeDe(fichas, cx.alvo) + ": os dois com " + x.pa + " PA.");
    } else { x.pa += ganho; ev(s, t.nome + " avança " + ganho + " (" + (res.sucesso ? "sucesso: " + (res.critico || cx.acao === "cortar" ? "duas maiores" : "RA") : "falha: RB") + ") → " + x.pa + " PA."); }
    log(e, t.nome + ": " + x.pa + " PA na perseguição.");
  }
  function perseguicaoFimDeRodada(e, fichas, rCena, rolar, s) {
    var p = e.proc.perseguicao;
    if (!p || !p.ativa) return;
    var r = rCena - p.inicio + 1;
    if (p.aplicadas.indexOf(r) >= 0) return;
    p.aplicadas.push(r);
    var cfg = p.config;
    var lim = lista(cfg.limiares).filter(function (l) { return l.rodada === r; })[0];
    if (lim) {
      var meta = metaDaRodada(p, r), fa = obj(cfg.falha), nomeAdv = obj(cfg.adversario).nome;
      Object.keys(p.por).forEach(function (pid) {
        var x = p.por[pid], bp = bloco(fichas, pid);
        if (!bp) return;
        if (x.pa >= meta) { ev(s, nomeDe(fichas, pid) + " cumpre a meta da rodada (" + x.pa + "/" + meta + ")."); return; }
        var ln = nomeDe(fichas, pid) + " fica abaixo da meta (" + x.pa + "/" + meta + ")";
        ln += cfg.papel === "cacadores" ? ": " + nomeAdv + " ganha distância." : ": " + nomeAdv + " o(a) alcança.";
        if (fa.texto) ln += " " + fa.texto;
        ev(s, ln); log(e, ln);
        var dn = rolarExpr(fa.dano || "0", rolar);
        if (dn.total) M().aplicarDano(bp, { valor: dn.total, tipo: fa.tipo, externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " (" + descreverRolagem(dn) + "): " + y.texto); });
      });
    }
    if (r >= inteiro(cfg.rodadas, 1, 20, 4)) {
      p.ativa = false;
      ev(s, "Fim da perseguição.");
      log(e, "Fim da perseguição.");
    }
  }
  /* ---------------------------------------------------------------
     ESCONDERIJO (Gamma pp. 70–72): quem procura rola a própria Percepção
     --------------------------------------------------------------- */
  OP("esconderijo", function (e, fichas, o, papel, rolar, s) {
    if (o.acao === "iniciar") {
      var alg = obj(o.algoz), meta = inteiro(o.rodadas, 0, 50, 0);
      e.proc.esconderijo = {
        ativo: true, por: {}, distrair: 0, rolagens: [],
        algoz: { nome: texto(alg.nome, 80) || "o algoz", percepcao: R().faces(alg.percepcao, 6), mente: R().faces(alg.mente, 6), intuicao: R().faces(alg.intuicao, 6), presenca: texto(alg.presenca, 12) },
        meta: o.semMeta === true ? 0 : meta || rolar(4) + rolar(4), inicio: rodadaAtual(e),
      };
      if (!e.combate.ativo) e.cena.tipo = "furtividade";
      ev(s, "Objetivo: " + (e.proc.esconderijo.meta ? e.proc.esconderijo.meta + " rodada(s) sem ninguém ser encontrado." : "definido pelo Mestre."), true);
      (lista(o.personagens).length ? lista(o.personagens).map(String).filter(function (p) { return fichas[p]; }) : presentes(e, fichas)).forEach(function (pid) { e.proc.esconderijo.por[pid] = { dados: [], inicial: false, descoberto: false, chegou: false, parado: false, esconderUsos: 0, sopro: false }; });
      ev(s, "Furtividade: cada personagem faz o teste de esconderijo.");
      log(e, "Esconderijo iniciado.");
      return;
    }
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return { ok: false, motivo: "Não há cena de furtividade." };
    if (o.acao === "criaturas") return faseDasCriaturas(e, fichas, h, o, rolar, s);
    if (o.acao === "chegou") { var x = h.por[o.personagem]; if (!x) return { ok: false, motivo: "Quem?" }; x.chegou = o.valor !== false; ev(s, nomeDe(fichas, o.personagem) + (x.chegou ? " chegou em segurança." : " ainda não chegou.")); return; }
    if (o.acao === "encerrar") { h.ativo = false; ev(s, "Cena de furtividade encerrada."); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  }, { mestre: true });
  function maiorDado(x) { return lista(x.dados).reduce(function (m, d) { return Math.max(m, d.faces); }, 0); }
  function descartarIguais(h, pid, valores, fichas, s, motivo) {
    var x = h.por[pid];
    if (!x || x.chegou || x.parado) return 0;
    var antes = x.dados.length;
    x.dados = x.dados.filter(function (d) { return valores.indexOf(d.valor) < 0; });
    var perdeu = antes - x.dados.length;
    if (perdeu) ev(s, nomeDe(fichas, pid) + " perde " + perdeu + " dado(s) de esconderijo (" + motivo + ").");
    if (antes && !x.dados.length && !x.descoberto) { x.descoberto = true; ev(s, nomeDe(fichas, pid) + " foi encontrado(a)" + " por " + h.algoz.nome + "!"); }
    return perdeu;
  }
  function faseDasCriaturas(e, fichas, h, o, rolar, s) {
    var r = rodadaAtual(e);
    if (lista(h.rolagens).some(function (x) { return x.rodada === r; }) && !o.repetir) return { ok: false, motivo: "Já houve procura nesta rodada." };
    var d10 = o.d10 ? inteiro(o.d10, 1, 10, 10) : rolar(10);
    var linha = K().ALGOZ[d10], quemP = h.algoz.nome.charAt(0).toUpperCase() + h.algoz.nome.slice(1);
    function rolarAlgoz(q) { var fc = R().passoDado(h.algoz.percepcao, q.passos, false), l = []; for (var i = 0; i < q.n; i++) l.push(rolar(fc)); return { rotulo: q.n + "d" + fc, vs: l }; }
    var reg = { rodada: r, d10: d10, valores: [] };
    h.rolagens = lista(h.rolagens).concat([reg]).slice(-20);
    ev(s, "Fase do algoz: d10 = " + d10 + " — " + linha.texto);
    var alvos = Object.keys(h.por).filter(function (pid) { var x = h.por[pid]; return !x.chegou && !x.parado && fichas[pid]; });
    if (linha.tipo === "numeros") {
      var nums = lista(o.numeros).map(function (n) { return inteiro(n, 1, 20, 1); }).slice(0, 2);
      if (nums.length < 2) { reg.pendente = "numeros"; ev(s, "O Mestre escolhe dois números.", true); return; }
      reg.valores = nums;
      alvos.forEach(function (pid) { descartarIguais(h, pid, nums, fichas, s, "números " + nums.join(" e ")); });
    }
    if (linha.tipo === "sopro") {
      var quem = sortear(alvos, rolar);
      if (quem) { h.por[quem].sopro = true; reg.alvo = quem; ev(s, "Sopro na nuca: " + nomeDe(fichas, quem) + " — ficar parado (" + (h.algoz.presenca || "2d6") + " PD) ou sair de perto (fica só um dado)?"); }
    }
    if (linha.tipo === "todos") {
      var vals = rolarAlgoz(linha).vs;
      reg.valores = vals;
      ev(s, quemP + " rola: " + vals.join(", ") + ".");
      alvos.forEach(function (pid) { descartarIguais(h, pid, vals, fichas, s, "procurados: " + vals.join(", ")); });
    }
    if (linha.tipo === "um") {
      var alvo = sortear(alvos, rolar);
      if (alvo) {
        var mx = maiorDado(h.por[alvo]);
        var par2 = mx >= 12 ? linha.porMaior[12] : mx >= 10 ? linha.porMaior[10] : linha.porMaior[0];
        var ra2 = rolarAlgoz(par2), vs = ra2.vs;
        reg.valores = vs; reg.alvo = alvo;
        ev(s, quemP + " procura " + nomeDe(fichas, alvo) + ": " + ra2.rotulo + " = " + vs.join(", ") + ".");
        descartarIguais(h, alvo, vs, fichas, s, "procurado(a)");
      }
    }
    log(e, "Fase do algoz (d10 " + d10 + ")" + (reg.valores.length ? ": " + reg.valores.join(", ") : "") + ".");
  }
  OP("esconder", function (e, fichas, o, papel, rolar, s, ctx) {
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return { ok: false, motivo: "Não há cena de furtividade." };
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, x = h.por[pid], b = ag.b;
    if (!x) return { ok: false, motivo: "Você não está nesta cena." };
    var acao = String(o.acao || "");
    var cfgE = K().DESAFIOS.esconderijo;
    if (acao === "inicial") {
      if (x.inicial) return { ok: false, motivo: "O teste de esconderijo já foi feito." };
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: texto(o.pericia, 40) || cfgE.pericia, semDt: true, dt: null, rotulo: "Teste de esconderijo", passos: lista(obj(o.pedido).passos).concat(o.mesmoLugar === true ? [{ alvo: "pericia", n: -1, fonte: "Mesmo esconderijo" }] : []) }), contexto: { proc: { tipo: "esconderijo", acao: "inicial" } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "esconderSe") {
      var dt = cfgE.esconderDt + cfgE.passoDt * x.esconderUsos;
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "furtividade", dt: dt, rotulo: "Esconder-se (DT " + dt + ")" }), contexto: { proc: { tipo: "esconderijo", acao: "esconderSe", dado: o.dado } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "distrair") {
      var para = o.para && h.por[o.para] ? String(o.para) : pid;
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "enganacao", tipo: "oposto", dt: null, rotulo: "Distrair " + h.algoz.nome }), contexto: { proc: { tipo: "esconderijo", acao: "distrair", para: para, dado: o.dado } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "discreta") {
      if (!b.efeitos.some(function (f) { return f.fonte === "Ação discreta"; })) b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: -1, faces: 0, expira: "rodada", fonte: "Ação discreta", d20: false });
      ev(s, nomeDe(fichas, pid) + " age com discrição: −1 passo em todos os testes nesta rodada.");
      return;
    }
    if (acao === "chamativa") {
      if (!x.dados.length) return { ok: false, motivo: "Sem dados de esconderijo." };
      x.dados.splice(inteiro(o.dado, 0, x.dados.length - 1, 0), 1);
      if (!x.dados.length) { x.descoberto = true; ev(s, nomeDe(fichas, pid) + " foi encontrado(a)!"); }
      ev(s, nomeDe(fichas, pid) + " faz algo chamativo e descarta um dado de esconderijo.");
      return;
    }
    if (acao === "sopro") {
      if (!x.sopro) return { ok: false, motivo: "Ninguém está perto de você." };
      x.sopro = false;
      if (o.escolha === "parado") { var dn = rolarExpr(h.algoz.presenca || "2d6", rolar); M().aplicarDano(b, { valor: dn.total, tipo: "emocional", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " fica imóvel (" + descreverRolagem(dn) + "): " + y.texto); }); }
      else { var fica = x.dados.length > 1 ? [x.dados[inteiro(o.dado, 0, x.dados.length - 1, 0)]] : []; x.dados = fica; if (!fica.length) x.descoberto = true; ev(s, nomeDe(fichas, pid) + (fica.length ? " sai de perto e fica com um dado de esconderijo (" + fica[0].valor + ")." : " sai de perto e é encontrado(a)!")); }
      return;
    }
    if (acao === "parar") { x.parado = o.valor !== false; ev(s, nomeDe(fichas, pid) + (x.parado ? " fica parado(a) em segurança (não age, não perde dados)." : " volta a agir.")); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  });
  function concluirEsconderijo(e, fichas, t, res, s, rolar, cx) {
    var h = e.proc.esconderijo;
    if (!h) return;
    var x = h.por[t.quem];
    if (!x) return;
    var vivos = res.dados.filter(function (d) { return !d.anulado; });
    if (cx.acao === "inicial") {
      x.dados = vivos.map(function (d) { return { faces: d.faces, valor: d.valor }; });
      if (res.critico) { var mx = vivos.reduce(function (m, d) { return Math.max(m, d.faces); }, 4); var v = rolar(mx); x.dados.push({ faces: mx, valor: v }); ev(s, t.nome + ": crítico — um d" + mx + " extra (" + v + ")."); }
      x.inicial = true; x.descoberto = !x.dados.length;
      ev(s, t.nome + " se esconde com " + x.dados.length + " dado(s): " + x.dados.map(function (d) { return "d" + d.faces + "=" + d.valor; }).join(", ") + ".");
      return;
    }
    var i = inteiro(cx.dado, 0, Math.max(0, vivos.length - 1), 0);
    var escolhido = vivos.slice().sort(function (a, b) { return b.valor - a.valor; })[i] || vivos[0];
    if (cx.acao === "esconderSe") {
      x.esconderUsos++;
      if (res.sucesso && escolhido) { x.dados.push({ faces: escolhido.faces, valor: escolhido.valor }); x.descoberto = false; ev(s, t.nome + " se esconde melhor: +d" + escolhido.faces + " (" + escolhido.valor + ")."); }
      else { ev(s, t.nome + " não consegue se esconder melhor."); perderUm(h, t.quem, t.nome, s); }
    }
    if (cx.acao === "distrair") {
      h.distrair++;
      var al = h.por[cx.para] || x;
      /* Oposto à Intuição do algoz; cada distração anterior soma +3. */
      var a1 = rolar(h.algoz.mente), a2 = rolar(h.algoz.intuicao), extra = K().DESAFIOS.esconderijo.passoDt * (h.distrair - 1);
      var rAl = M().resolver({ dados: [{ faces: h.algoz.mente, fonte: "Mente", tipo: "atributo" }, { faces: h.algoz.intuicao, fonte: "Intuição", tipo: "pericia" }], dt: null, modificador: extra, criticoMin: 6 }, { faces: [a1, a2], pavor: 0 }, {});
      var passou = M().opor(res, rAl, rolar) === "a";
      ev(s, t.nome + " distrai " + h.algoz.nome + ": " + res.total + " × " + rAl.total + (extra ? " (com +" + extra + ")" : "") + ".");
      if (passou && escolhido) { al.dados.push({ faces: escolhido.faces, valor: escolhido.valor }); al.descoberto = false; ev(s, t.nome + " engana quem procura: " + nomeDe(fichas, cx.para) + " ganha d" + escolhido.faces + " (" + escolhido.valor + ")."); }
      else { ev(s, t.nome + " não engana ninguém."); perderUm(h, t.quem, t.nome, s); }
    }
  }
  /* Falhar custa um dado de esconderijo (o menor). */
  function perderUm(h, pid, nome, s) {
    var x = h.por[pid];
    if (!x || !x.dados.length) return;
    x.dados = x.dados.slice().sort(function (a, b) { return b.faces - a.faces; }).slice(0, -1);
    ev(s, nome + " descarta um dado de esconderijo.");
    if (!x.dados.length) { x.descoberto = true; ev(s, nome + " foi encontrado(a)!"); }
  }
  function esconderijoFimDeRodada(e, fichas, r, rolar, s) {
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return;
    h.danos = lista(h.danos);
    if (h.danos.indexOf(r) >= 0) return;
    h.danos.push(r);
    var feitas = r - inteiro(h.inicio, 0, 100000, r) + 1;
    if (h.meta && feitas >= h.meta) { h.ativo = false; ev(s, "Fim da cena de furtividade: " + h.algoz.nome + " desiste. " + (Object.keys(h.por).some(function (q) { return h.por[q].descoberto; }) ? "Houve quem fosse encontrado." : "Ninguém foi encontrado.")); log(e, "Fim da cena de furtividade."); }
  }

  /* ---------------------------------------------------------------
     A VISTA DO JOGADOR
     --------------------------------------------------------------- */
  function vistaDesafio(d, e, meus) {
    var v = { id: d.id, tipo: d.tipo, nome: d.nome, ponto: d.ponto, estado: d.estado, historico: d.historico.slice(-8) };
    var cf = d.config;
    var pub = {};
    ["dados", "faces", "max", "dt", "pa", "pericia", "meta", "sucessos", "necessarias", "porRodada", "custoPv", "seguranca", "descendo", "pergunta", "modo", "ordenado"].forEach(function (k) { if (cf[k] !== undefined) pub[k] = cf[k]; });
    if (cf.modos) pub.modos = cf.modos;
    if (cf.perguntas) pub.perguntas = cf.perguntas;
    if (cf.opcoes) pub.opcoes = cf.opcoes;
    if (cf.faces && d.tipo === "laboratorio") { pub.faces = cf.faces; }
    if (d.tipo === "laboratorio") v.dados = { quem: d.dados.quem, valores: d.dados.valores, rerrolagens: d.dados.rerrolagens };
    if (d.tipo === "destrancar") v.dados = { total: d.dados.total || 0 };
    if (d.tipo === "resposta") v.dados = { erros: d.dados.erros || 0, ate: respostaTravadaAte(e, d) };
    if (d.tipo === "arrombar") v.dados = { pa: d.dados.pa || 0 };
    if (d.tipo === "sustentar") v.dados = { sustentador: d.dados.sustentador || "", rodadas: d.dados.rodadas || 0 };
    v.config = pub;
    v.por = {};
    meus.forEach(function (pid) { if (d.por[pid]) { var x = copiar(d.por[pid]); v.por[pid] = x; } });
    return v;
  }
  ME().gancho("vista", function (v, e, papel, ctx) {
    if (!e.proc) return;
    var meus = lista(papel.pode);
    var p = e.proc;
    var vp = { versao: p.versao, rodada: p.rodada };
    /* Um desafio de um ponto ainda oculto também fica oculto. */
    function pontoVisivel(pid_) { if (!pid_) return true; var pt = e.investigacao.pontos.filter(function (x) { return x.id === pid_; })[0]; return !pt || pt.revelado === true; }
    vp.desafios = p.desafios.filter(function (d) { return (d.publico && pontoVisivel(d.ponto)) || (d.tipo === "laboratorio" && meus.indexOf(d.dados.quem) >= 0); }).map(function (d) { return vistaDesafio(d, e, meus); });
    vp.grupo = p.grupo.map(function (d) { return ME().pistaParaJogador(e, d, ctx); });
    vp.ferramentas = { posse: copiar(p.ferramentas.posse), cargas: copiar(p.ferramentas.cargas), disponiveis: p.ferramentas.disponiveis.slice() };
    vp.compendium = { portador: p.compendium.portador, permitidos: p.compendium.permitidos.slice(), acesso: meus.some(function (pid) { return p.compendium.portador === pid || p.compendium.permitidos.indexOf(pid) >= 0; }) };
    vp.tabelas = p.tabelas.filter(function (t) { return t.ativa; }).map(function (t) { return { id: t.id, nome: t.nome, suspensa: t.suspensa, rodadaNaTabela: p.rodada - t.inicio + 1, linhaAtual: copiar(linhaDaTabela(t, p.rodada)) }; });
    vp.agarres = p.agarres.map(function (a) { return { vitima: a.vitima, por: ME().participante(e, a.por) && !ME().participante(e, a.por).oculto ? a.por : "" }; });
    if (p.perseguicao) { var pe = copiar(p.perseguicao), pc = pe.config; vp.perseguicao = { ativa: pe.ativa, rodada: rodadaDaPerseguicao(e), rodadas: pc.rodadas, limiares: pc.limiares, por: pe.por, papel: pc.papel, cortar: !!pc.cortar, veiculo: !!pc.veiculo, dt: pc.dt, pericia: pc.pericia, reducao: pe.reducao || 0, atrapalhada: !!pe.atrapalhada, adversario: obj(pc.adversario).nome || "", nome: pc.nome || "" }; }
    if (p.esconderijo) { var h = p.esconderijo; vp.esconderijo = { ativo: h.ativo, distrair: h.distrair, por: {}, algoz: h.algoz.nome }; Object.keys(h.por).forEach(function (pid) { var x = h.por[pid]; vp.esconderijo.por[pid] = meus.indexOf(pid) >= 0 ? copiar(x) : { quantos: x.dados.length, descoberto: x.descoberto, chegou: x.chegou, parado: x.parado }; }); vp.esconderijo.ultima = lista(h.rolagens).slice(-1).map(function (x) { return { rodada: x.rodada, d10: x.d10, valores: x.valores }; })[0] || null; }
    vp.relatorio = copiar(p.relatorio || {});
    if (p.encontro && p.encontro.ativo) vp.encontro = { ativo: true, etapa: (lista(obj(p.encontro.config).etapas).filter(function (x) { return x.id === p.encontro.etapa; })[0] || {}).nome || "" };
    v.proc = vp;
    /* Os pontos do jogador ganham os desafios anunciados. */
    v.investigacao.pontos = v.investigacao.pontos.map(function (vp2) {
      var orig = e.investigacao.pontos.filter(function (x) { return x.id === vp2.id; })[0] || {};
      vp2.desafios = lista(orig.desafios).filter(function (did) { var d = desafio(e, did); return d && d.publico; });
      vp2.pericias = lista(vp2.pericias).filter(function (k) { return k !== "mestre"; });
      return vp2;
    });
  });

  /* ---------------------------------------------------------------
     REGISTRO
     --------------------------------------------------------------- */
  function OP(nome, fn, o) { ME().registrarOperacao(nome, function (e, fichas, op, papel, rolar, s, ctx) {
    if (!e.proc) e.proc = procVazio();
    return fn(e, fichas, op, papel, rolar, s, ctx || {});
  }, o); }
  /* O encontro do Mestre vive dentro do combate em que começou. */
  ["iniciarCombate", "encerrarCombate"].forEach(function (nome) {
    var orig = ME().OPERACOES[nome];
    ME().OPERACOES[nome] = function (e, fichas, o, papel, rolar, s) {
      var r = orig.apply(null, arguments), en = e.proc && e.proc.encontro;
      if ((!r || r.ok !== false) && en && en.ativo) { encerrarEncontro(e); ev(s, "Encontro encerrado com o combate: " + en.config.nome + "."); }
      return r;
    };
  });
  ME().gancho("normalizar", function (v, b) { v.proc = normalizarProc(b.proc); });

  global.RAMAOrdem2Proc = {
    VERSAO: VERSAO, procVazio: procVazio, normalizar: normalizarProc,
    rolarExpr: rolarExpr, periciaEsp: periciaEsp, linhaDaTabela: linhaDaTabela,
    normalizarEfeito: normalizarEfeito, normalizarEncontro: normalizarEncontro, MAX_ETAPAS: MAX_ETAPAS,
    perseguicaoGamma: perseguicaoGamma, metaDaRodada: metaDaRodada, dadosDoHack: dadosDoHack, contagemDaOnda: contagemDaOnda, rodadaDeOnda: rodadaDeOnda,
  };
})(typeof window !== "undefined" ? window : globalThis);
