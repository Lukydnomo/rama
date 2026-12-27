/* =====================================================================
   R.A.M.A. — Hora de Aventura · a ficha (RAMAHdA)
   ---------------------------------------------------------------------
   O bloco `ficha.hda`. Separa as quatro categorias do domínio:

     DEFINIÇÃO   tipo, identificação, tamanho, atributos (os da criação
                 e ajustes manuais), proezas (com origem e identidade),
                 defeito, equipamento, magia (escola, foco, encantamentos
                 guardados), XP (lançamentos e compras) e a criação
     ESTADO      `estado`: dano, PH, estados, formas, marcadores, usos de
                 PH, tempo local — a MESMA cópia vale na ficha avulsa e
                 na campanha (a mesa grava aqui pelo diário de operações)
     COMPARTILHADO  mora na campanha (CAMPANHA_HDA), não aqui
     DERIVADOS   derivados(): recalculados a cada leitura, nunca gravados

   Compras de XP não reescrevem a definição: o valor efetivo de um
   atributo é o da criação + as compras ativas; uma proeza trocada fica
   guardada como inativa "por" aquela compra. Desfazer uma compra tira só
   o que ela trouxe.

   Copiado para backend/HoraDeAventura.gs (testes/gerar-hda-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  var VERSAO = 1;
  function M() { return global.RAMAHdAMotor; }
  function K() { return global.RAMAHdACatalogo || {}; }

  function texto(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 400); }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function inteiro(v, p) { var n = Math.trunc(Number(v)); return isFinite(n) ? n : (p || 0); }
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var ID = /^[A-Za-z0-9_.:-]{1,80}$/;
  function idValido(v) { v = texto(v, 80); return ID.test(v) ? v : ""; }

  /* O registro mecânico (compras, mesa) é só leitura: guarda os últimos
     MAX_REGISTRO. Nada que entra em conta mora nele. */
  var MAX_REGISTRO = 120;
  var MAX_OPERACOES = 200;

  /* Limites dos textos: os MESMOS na tela (limite do campo) e na
     gravação — o que a pessoa digitou cabe inteiro. */
  var LIMITES_TEXTO = { conceito: 300, ocupacao: 200, familia: 300, aparencia: 2000, historico: 6000, conhecidos: 6000, notas: 6000, diario: 12000 };

  /* Coleções que entram em conta (saldo, atributos, proezas, objetos,
     feitiços): a normalização nunca corta nada delas. O limite é de
     armazenamento e vale na ENTRADA — `cabeMais` recusa a inclusão antes
     de gravar, com o motivo; nada antigo sai sozinho. */
  var LIMITES = { lancamentos: 2000, compras: 600, proezas: 150, equipamento: 200, encantamentos: 120, proezasHomebrew: 80 };
  var NOMES_DE_COLECAO = { lancamentos: "lançamentos de XP", compras: "compras com XP", proezas: "proezas", equipamento: "objetos", encantamentos: "feitiços guardados", proezasHomebrew: "proezas Homebrew copiadas" };

  function atributosBase() {
    var a = {};
    M().ATRIBUTOS.forEach(function (k) { a[k] = M().BASE_ATRIBUTO; });
    return a;
  }

  function estadoVazio() {
    return {
      dano: 0, danoEspecial: 0, ph: 0, saudeTemporaria: 0, derrotado: false,
      estados: [], formas: [], tamanhoAtual: "", marcadores: [], usosPH: [],
      temporarios: [], tempo: { aventura: 1, sessao: 1, cena: 1, rodada: 0, turno: 0 },
    };
  }

  function fichaVazia() {
    return {
      versao: VERSAO,
      tipo: "heroi",
      /* historico é a BIOGRAFIA (texto da pessoa); o registro mecânico
         das compras e da mesa mora em `registro`. */
      conceito: "", ocupacao: "", historico: "", aparencia: "", conhecidos: "", familia: "", notas: "", diario: "",
      tamanho: "medio",
      modoCriacao: "padrao", mestreAutorizou6: false,
      atributos: atributosBase(),
      proezas: [],
      proezasHomebrew: {},
      defeito: null,
      equipamento: [],
      magia: { escola: "", foco: { nome: "", disponivel: true }, encantamentos: [] },
      xp: { lancamentos: [], compras: [] },
      criacao: { concluida: false, etapa: 0, equipamentoInicial: "um-por-atributo", objetos: {}, objetoUnico: { atributo: "", nome: "" }, narrativos: [], beneficiosAplicados: false, concluidaEm: "" },
      estado: estadoVazio(),
      local: null,
      registro: [],
      operacoes: [],
    };
  }

  /* ------------------------------------------------------------------
     Normalização
     ------------------------------------------------------------------ */
  function normalizarDuracao(d) { return M().duracaoNormalizada(d); }

  function normalizarEstadoAtivo(e, i) {
    e = obj(e);
    var chave = texto(e.chave, 40);
    if (!chave) return null;
    var out = {
      id: idValido(e.id) || ("e" + (i + 1)),
      chave: chave,
      parametro: texto(e.parametro, 80),
      duracao: normalizarDuracao(e.duracao),
      turnoAplicado: e.turnoAplicado == null ? null : texto(e.turnoAplicado, 80),
      origem: texto(e.origem, 160),
      magico: !!e.magico,
      intensidade: limitar(inteiro(e.intensidade), 0, 9),
      ordem: Math.max(0, inteiro(e.ordem)),
    };
    if (e.suspenso) out.suspenso = { turno: e.suspenso.turno == null ? null : texto(e.suspenso.turno, 80) };
    if (e.homebrew) { out.homebrew = registrarEstadoHomebrew(Object.assign({}, e.homebrew, { chave: chave })); out.chave = out.homebrew.chave; }
    return out;
  }

  function normalizarProeza(p, i) {
    p = obj(p);
    var chave = texto(p.chave, 60);
    if (!chave) return null;
    var out = {
      id: idValido(p.id) || ("p" + (i + 1)),
      chave: chave,
      especificacao: texto(p.especificacao, 200),
      origem: ["criacao", "xp", "manual", "homebrew", "temporaria"].indexOf(p.origem) >= 0 ? p.origem : "manual",
      compra: idValido(p.compra) || null,
      notas: texto(p.notas, 400),
    };
    if (p.inativa && p.inativa.porCompra) out.inativa = { porCompra: idValido(p.inativa.porCompra) };
    if (p.anulada) out.anulada = { motivo: texto(p.anulada.motivo || "", 160) };
    if (p.atributo) out.atributo = texto(p.atributo, 20);
    if (p.expira) out.expira = { tipo: texto(p.expira.tipo, 12), usos: p.expira.usos == null ? null : Math.max(0, inteiro(p.expira.usos)) };
    return out;
  }

  var TIPOS_DE_ITEM = ["arma", "armadura", "capacete", "ferramenta", "narrativo", "pocao", "especial", "temporario", "foco"];
  function normalizarItem(x, i) {
    x = obj(x);
    var nome = texto(x.nome, 120);
    if (!nome && !x.chave) return null;
    var out = {
      id: idValido(x.id) || ("i" + (i + 1)),
      nome: nome || texto(x.chave, 60),
      chave: texto(x.chave, 60),
      tipo: TIPOS_DE_ITEM.indexOf(x.tipo) >= 0 ? x.tipo : "narrativo",
      atributo: texto(x.atributo, 20),
      bonus: limitar(inteiro(x.bonus), -3, 3),
      automaticos: limitar(inteiro(x.automaticos), 0, 3),
      acoes: lista(x.acoes).map(function (a) { return texto(a, 30); }).filter(Boolean).slice(0, 12),
      equipado: x.equipado !== false,
      disponivel: x.disponivel !== false,
      origem: ["criacao", "manual", "acao", "catalogo", "homebrew"].indexOf(x.origem) >= 0 ? x.origem : "manual",
      notas: texto(x.notas, 400),
    };
    if (x.pocao) {
      var p = obj(x.pocao);
      out.pocao = { nome: texto(p.nome, 120), escola: texto(p.escola, 20), nivel: limitar(inteiro(p.nivel), 0, 9), teimosia: limitar(inteiro(p.teimosia, 2), 0, 12), efeito: texto(p.efeito, 400), preparador: texto(p.preparador, 120), consumida: !!p.consumida };
    }
    if (x.expira) out.expira = { tipo: texto(x.expira.tipo, 12) };
    if (x.proeza) out.proeza = texto(x.proeza, 60);
    if (x.efeitos) out.efeitos = lista(x.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_ITEM); }).filter(Boolean).slice(0, 12);
    if (x.homebrewId) out.homebrewId = texto(x.homebrewId, 80);
    return out;
  }

  /* ------------------------------------------------------------------
     Homebrew: proezas, estados, ações, defeitos, objetos e criaturas
     ------------------------------------------------------------------
     A definição vem da biblioteca de quem criou; a ficha (e a mesa)
     guardam a CÓPIA, com chave versionada <prefixo><id>-<hash do
     conteúdo>: editar na biblioteca cria outra versão e não muda nada em
     jogo sem a pessoa atualizar. Os efeitos são DECLARATIVOS — só os
     tipos e campos abaixo passam, com limites; o resto some. Nenhum
     texto vira código. */
  var EFEITOS_DE_PROEZA = ["bonus", "automatico", "substituir", "limiar", "ignoraEstado", "saude", "protecao", "narrativo"];
  var EFEITOS_DE_ITEM = ["bonus", "automatico", "limiar", "protecao", "saude", "atributo", "narrativo"];
  var EFEITOS_DE_ESTADO = ["bonus", "limiar", "narrativo"];
  var APLICACOES = ["automatico", "condicional", "assistido"];
  function hbEstavel(v) {
    if (Array.isArray(v)) return "[" + v.map(hbEstavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + hbEstavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function hbHash(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36).slice(0, 6); }
  function hbChave(prefixo, d) {
    var sem = Object.assign({}, d); delete sem.chave;
    return prefixo + (String(d.homebrewId || "local").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "local") + "-" + hbHash(hbEstavel(sem));
  }
  function chaveHomebrew(prefixo, k) { return new RegExp("^" + prefixo + "[a-z0-9]{1,10}-[a-z0-9]{1,6}$").test(String(k || "")) ? String(k) : ""; }
  function validas(l, mapa, max) { return lista(l).map(String).filter(function (k, i, arr) { return !!mapa[k] && arr.indexOf(k) === i; }).slice(0, max || 20); }

  function normalizarEfeitoHomebrew(e, permitidos) {
    e = obj(e);
    if ((permitidos || EFEITOS_DE_PROEZA).indexOf(e.tipo) < 0) return null;
    var acoesK = Object.assign({ conjurar: true }, K().ACAO_POR_CHAVE || {}), atK = K().ATRIBUTO_POR_CHAVE || {}, estK = K().ESTADO_POR_CHAVE || {};
    var out = { tipo: e.tipo };
    if (e.tipo === "narrativo") return { tipo: "narrativo", aplicacao: "assistido", texto: texto(e.texto, 400), condicao: texto(e.condicao, 200) };
    if (e.tipo === "ignoraEstado") { out.estados = validas(e.estados, estK, 10); return out.estados.length ? out : null; }
    if (e.tipo === "saude") { out.valor = limitar(inteiro(e.valor, 1), 1, 3); return out; }
    if (e.tipo === "protecao") { out.reduz = limitar(inteiro(e.reduz, 1), 1, 3); if (["ataque", "naoMagico", "todos"].indexOf(e.contraDano) >= 0) out.contraDano = e.contraDano; return out; }
    if (e.tipo === "atributo") { if (!atK[e.atributo]) return null; out.atributo = e.atributo; out.valor = limitar(inteiro(e.valor, 1), -2, 2); return out.valor ? out : null; }
    /* Sem aplicação = automático; sem "em" = ações (como no motor). */
    if (APLICACOES.indexOf(e.aplicacao) >= 0) out.aplicacao = e.aplicacao;
    var cond = texto(e.condicao, 200); if (cond) out.condicao = cond;
    if (e.padrao) out.padrao = true;
    if (["acoes", "reacoes", "ambos"].indexOf(e.em) >= 0) out.em = e.em;
    var acoes = validas(e.acoes, acoesK, 20); if (acoes.length) out.acoes = acoes;
    var exceto = validas(e.exceto, acoesK, 20); if (exceto.length) out.exceto = exceto;
    if (e.porContra) out.porContra = true;
    var atribs = validas(e.atributos, atK, 9); if (atribs.length) out.atributos = atribs;
    if (["fisica", "mental", "social"].indexOf(e.escopo) >= 0) out.escopo = e.escopo;
    var contra = validas(e.contra, acoesK, 20); if (contra.length) out.contra = contra;
    if (e.tipo === "bonus") { out.valor = limitar(inteiro(e.valor, 1), -3, 3); if (!out.valor) return null; }
    if (e.tipo === "automatico") out.valor = limitar(inteiro(e.valor, 1), 1, 3);
    if (e.tipo === "limiar") out.modo = e.modo === "dificulta" ? "dificulta" : "facilita";
    if (e.tipo === "substituir") {
      if (!atK[e.atributo] || !out.acoes) return null;
      out.atributo = e.atributo; out.troca = atK[e.troca] ? e.troca : "*";
    }
    return out;
  }

  function normalizarProezaHomebrew(bruto) {
    var b = obj(bruto);
    var d = {
      chave: chaveHomebrew("hbp-", b.chave), nome: texto(b.nome, 60).trim() || "Proeza Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      atributo: M().ATRIBUTOS.indexOf(b.atributo) >= 0 ? b.atributo : "teimosia",
      poderosa: !!b.poderosa, magica: !!b.magica, especificar: !!b.especificar, especificacao: b.especificar ? texto(b.especificacao, 120) : "",
      resumo: texto(b.resumo, 800).trim(),
      efeitos: lista(b.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_PROEZA); }).filter(Boolean).slice(0, 8),
    };
    if (!d.chave) d.chave = hbChave("hbp-", d);
    return d;
  }
  function normalizarEstadoHomebrew(bruto) {
    var b = obj(bruto);
    var d = {
      chave: chaveHomebrew("hbe-", b.chave), nome: texto(b.nome, 60).trim() || "Estado Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      resumo: texto(b.resumo, 800).trim(),
      efeitos: lista(b.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_ESTADO); }).filter(Boolean).slice(0, 4),
      ignora: [], cancela: [], foraDeCombate: !!b.foraDeCombate,
    };
    var dano = limitar(inteiro(obj(b.porTurno).dano), 0, 1);
    if (dano) d.porTurno = { dano: 1 };
    if (!d.chave) d.chave = hbChave("hbe-", d);
    return d;
  }
  /* Um estado Homebrew que chega numa ficha ou na mesa fica conhecido
     do motor (chave versionada: a mesma chave é sempre o mesmo conteúdo). */
  function registrarEstadoHomebrew(def) {
    var d = normalizarEstadoHomebrew(def);
    var k = K();
    k.ESTADOS_HOMEBREW = k.ESTADOS_HOMEBREW || {};
    if (!k.ESTADOS_HOMEBREW[d.chave]) k.ESTADOS_HOMEBREW[d.chave] = d;
    return k.ESTADOS_HOMEBREW[d.chave];
  }
  function normalizarAcaoHomebrew(bruto) {
    var b = obj(bruto), at = M().ATRIBUTOS;
    var d = {
      chave: chaveHomebrew("hba-", b.chave), nome: texto(b.nome, 60).trim() || "Ação Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      tipo: ["fisica", "mental", "social"].indexOf(b.tipo) >= 0 ? b.tipo : "fisica",
      atributo: at.indexOf(b.atributo) >= 0 ? b.atributo : "teimosia",
      reacao: at.indexOf(b.reacao) >= 0 ? b.reacao : "",
      cooperativa: !!b.cooperativa, cena: !!b.cena,
      sucesso: texto(b.sucesso, 600).trim(),
      dificuldades: lista(b.dificuldades).map(function (x) { x = obj(x); var t = texto(x.texto, 160).trim(); return t ? { valor: limitar(inteiro(x.valor), 0, 9), texto: t } : null; }).filter(Boolean).slice(0, 6),
      magnificos: lista(b.magnificos).map(function (x) { x = obj(x); var t = texto(x.texto, 200).trim(); return t ? { custo: limitar(inteiro(x.custo, 1), 1, 3), texto: t } : null; }).filter(Boolean).slice(0, 6),
    };
    if (!d.chave) d.chave = hbChave("hba-", d);
    return d;
  }
  function normalizarDefeitoHomebrew(bruto) {
    var b = obj(bruto);
    return { chave: chaveHomebrew("hbd-", b.chave) || hbChave("hbd-", { nome: b.nome, homebrewId: b.homebrewId, gatilho: b.gatilho, consequencia: b.consequencia, enfrentamento: b.enfrentamento }),
      nome: texto(b.nome, 60).trim() || "Defeito Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      parametro: texto(b.parametro, 80).trim() || "Descrição", gatilho: texto(b.gatilho, 400).trim(), consequencia: texto(b.consequencia, 400).trim(), enfrentamento: texto(b.enfrentamento, 400).trim(), ph: 1 };
  }
  /* Objeto Homebrew → item da ficha (origem homebrew). */
  function itemHomebrew(bruto) {
    var b = obj(bruto);
    var tipo = ["ferramenta", "arma", "armadura", "narrativo", "especial"].indexOf(b.tipo) >= 0 ? b.tipo : "ferramenta";
    var efeitos = lista(b.efeitos).slice();
    if (tipo === "armadura" && inteiro(b.protecao)) efeitos.push({ tipo: "protecao", reduz: inteiro(b.protecao), contraDano: "ataque" });
    return normalizarItem({ nome: texto(b.nome, 120) || "Objeto Homebrew", tipo: tipo, atributo: b.atributo, bonus: b.bonus, automaticos: b.automaticos,
      acoes: validas(b.acoes, K().ACAO_POR_CHAVE || {}, 12), notas: texto(b.notas, 400), origem: "homebrew", homebrewId: b.homebrewId, efeitos: efeitos }, 0);
  }
  /* Um modelo (do bestiário ou Homebrew) vira o bloco de uma ficha
     pronta: classificação, tamanho, atributos, proezas, o ajuste de saúde
     e o defeito em texto. */
  function blocoDoModelo(mod, classe) {
    mod = obj(mod);
    var b = fichaVazia();
    b.tipo = M().tipoValido(classe || mod.tipo);
    b.tamanho = M().tamanhoValido(mod.tamanho);
    Object.keys(obj(mod.atributos)).forEach(function (a) { if (b.atributos[a] != null) b.atributos[a] = inteiro(mod.atributos[a], 2); });
    b.proezas = lista(mod.proezas).map(function (p, i) { return { id: "m" + (i + 1), chave: p.proeza, especificacao: p.especificacao || "", origem: "manual" }; });
    b.estado.saudeTemporaria = 0;
    if (mod.ajusteSaude) b.estado.saudeTemporaria = inteiro(mod.ajusteSaude);
    if (mod.defeito) b.defeito = { tipo: "personalizado", descricao: String(mod.defeito) };
    b.conceito = texto(mod.nome, 120);
    b.criacao.concluida = true; b.criacao.beneficiosAplicados = true;
    return normalizar(b);
  }
  function saudeDoModelo(mod) { return derivados(blocoDoModelo(mod)).saude.capacidade; }

  /* Criatura Homebrew: um modelo no formato do bestiário (só proezas do
     livro; o resto vai nas notas). */
  function normalizarCriaturaHomebrew(bruto) {
    var b = obj(bruto), at = {}, base = obj(b.atributos);
    M().ATRIBUTOS.forEach(function (a) { var v = inteiro(base[a], 2); if (v !== 2) at[a] = limitar(v, 0, 8); });
    var d = {
      chave: chaveHomebrew("hbc-", b.chave), nome: texto(b.nome, 80).trim() || "Criatura Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      tipo: ["principal", "secundaria", "figurante"].indexOf(b.tipo) >= 0 ? b.tipo : "figurante",
      tamanho: M().tamanhoValido(b.tamanho), atributos: at,
      proezas: lista(b.proezas).map(function (p) { p = obj(p); return (K().PROEZA_POR_CHAVE || {})[p.proeza] ? { proeza: p.proeza, especificacao: texto(p.especificacao, 120) } : null; }).filter(Boolean).slice(0, 12),
      ajusteSaude: limitar(inteiro(b.ajusteSaude), -2, 6), defeito: texto(b.defeito, 200), resumo: texto(b.resumo, 800).trim(),
    };
    if (!d.chave) d.chave = hbChave("hbc-", d);
    return d;
  }

  function normalizarEncantamento(e, i) {
    e = obj(e);
    var nome = texto(e.nome, 120);
    if (!nome) return null;
    return { id: idValido(e.id) || ("m" + (i + 1)), nome: nome, escola: texto(e.escola, 20), nivel: limitar(inteiro(e.nivel), 0, M().NIVEL_MAXIMO_MAGIA),
      efeito: texto(e.efeito, 600), modificadores: lista(e.modificadores).map(function (m) { return texto(m, 30); }).slice(0, 4), notas: texto(e.notas, 400) };
  }

  function normalizarLancamento(l, i) {
    l = obj(l);
    var valor = inteiro(l.valor);
    if (!valor) return null;
    var out = { id: idValido(l.id) || ("x" + (i + 1)), valor: limitar(valor, -500, 500), motivo: texto(l.motivo, 200), autor: texto(l.autor, 80), em: texto(l.em, 40), sessao: texto(l.sessao, 60) };
    if (l.anulado) out.anulado = true;
    if (l.criterios) out.criterios = copiar(obj(l.criterios));
    return out;
  }

  var TIPOS_DE_COMPRA = ["phInstantaneo", "trocarProeza", "proezaPoderosa", "novaProeza", "atributo", "novoAtributo"];
  function normalizarCompra(c, i) {
    c = obj(c);
    if (TIPOS_DE_COMPRA.indexOf(c.tipo) < 0) return null;
    var out = { id: idValido(c.id) || ("c" + (i + 1)), tipo: c.tipo, custo: Math.max(0, inteiro(c.custo)), em: texto(c.em, 40), autor: texto(c.autor, 80),
      atributo: texto(c.atributo, 20), proezaNova: idValido(c.proezaNova) || null, proezaAntiga: idValido(c.proezaAntiga) || null, mestreAprovou: !!c.mestreAprovou, nota: texto(c.nota, 200) };
    if (c.desfeita) out.desfeita = { em: texto(c.desfeita.em, 40), autor: texto(c.desfeita.autor, 80) };
    return out;
  }

  /* Uma linha do registro mecânico. Só texto vira texto: um objeto
     estranho sai, em vez de virar "[object Object]". */
  function normalizarRegistro(h) {
    h = obj(h);
    if (typeof h.texto !== "string" || !h.texto.trim()) return null;
    return { id: idValido(h.id) || "", em: texto(h.em, 40), tipo: texto(h.tipo, 30), texto: texto(h.texto, 400), autor: typeof h.autor === "string" ? texto(h.autor, 80) : "" };
  }

  function normalizarEstado(e) {
    e = obj(e);
    var v = estadoVazio();
    v.dano = Math.max(0, inteiro(e.dano));
    v.danoEspecial = Math.max(0, Math.min(v.dano, inteiro(e.danoEspecial)));
    v.ph = Math.max(0, inteiro(e.ph));
    v.saudeTemporaria = limitar(inteiro(e.saudeTemporaria), -10, 20);
    v.derrotado = !!e.derrotado;
    v.estados = lista(e.estados).map(normalizarEstadoAtivo).filter(Boolean).slice(0, 12);
    v.formas = lista(e.formas).map(function (f) { f = obj(f); return f.proeza ? { proeza: texto(f.proeza, 60), desde: texto(f.desde, 40) } : null; }).filter(Boolean).slice(0, 4);
    v.tamanhoAtual = TAMANHO_VALIDO(e.tamanhoAtual) ? e.tamanhoAtual : "";
    v.marcadores = lista(e.marcadores).map(function (m) { m = obj(m); return m.chave ? { chave: texto(m.chave, 30), dificuldade: limitar(inteiro(m.dificuldade), 0, 9), ateTurno: m.ateTurno == null ? null : texto(m.ateTurno, 80) } : null; }).filter(Boolean).slice(0, 8);
    v.usosPH = lista(e.usosPH).map(function (u) { u = obj(u); return u.finalidade ? { turno: u.turno == null ? null : texto(u.turno, 80), finalidade: texto(u.finalidade, 30), detalhe: texto(u.detalhe, 60) } : null; }).filter(Boolean).slice(-20);
    v.temporarios = lista(e.temporarios).map(function (t) { t = obj(t); return t.tipo ? copiar(t) : null; }).filter(Boolean).slice(0, 12);
    var t = obj(e.tempo);
    v.tempo = { aventura: Math.max(1, inteiro(t.aventura, 1)), sessao: Math.max(1, inteiro(t.sessao, 1)), cena: Math.max(1, inteiro(t.cena, 1)), rodada: Math.max(0, inteiro(t.rodada)), turno: Math.max(0, inteiro(t.turno)) };
    return v;
  }
  function TAMANHO_VALIDO(t) { return !!t && Object.prototype.hasOwnProperty.call(M().TAMANHOS, t); }

  function normalizar(bruto) {
    var b = obj(bruto), v = fichaVazia();
    v.tipo = M().tipoValido(b.tipo);
    /* Biografia e textos da ficha: só string conta (o histórico antigo
       era a lista do registro — ela vai para `registro`, abaixo). */
    Object.keys(LIMITES_TEXTO).forEach(function (k) { v[k] = typeof b[k] === "string" ? texto(b[k], LIMITES_TEXTO[k]) : ""; });
    v.tamanho = M().tamanhoValido(b.tamanho);
    v.modoCriacao = b.modoCriacao === "alternativa" ? "alternativa" : "padrao";
    v.mestreAutorizou6 = !!b.mestreAutorizou6;
    var at = obj(b.atributos);
    M().ATRIBUTOS.forEach(function (k) { v.atributos[k] = limitar(inteiro(at[k], 2), 0, 12); });
    var vistos = {};
    v.proezas = lista(b.proezas).map(normalizarProeza).filter(function (p) { if (!p || vistos[p.id]) return false; vistos[p.id] = true; return true; });
    v.proezasHomebrew = {};
    Object.keys(obj(b.proezasHomebrew)).forEach(function (k) {
      var d = normalizarProezaHomebrew(b.proezasHomebrew[k]);
      v.proezasHomebrew[d.chave] = d;
    });
    if (b.defeito && (b.defeito.tipo || b.defeito.descricao)) {
      v.defeito = { tipo: texto(b.defeito.tipo, 40) || "personalizado", descricao: texto(b.defeito.descricao, 600), acao: texto(b.defeito.acao, 30), nome: texto(b.defeito.nome, 80),
        /* O defeito personalizado registra o que os do livro já trazem (p. 26). */
        gatilho: texto(b.defeito.gatilho, 400), consequencia: texto(b.defeito.consequencia, 400), enfrentamento: texto(b.defeito.enfrentamento, 400) };
      /* O defeito copiado da biblioteca guarda de onde veio (a cópia é editável). */
      if (b.defeito.homebrewId) v.defeito.homebrewId = texto(b.defeito.homebrewId, 80);
    }
    vistos = {};
    v.equipamento = lista(b.equipamento).map(normalizarItem).filter(function (x) { if (!x || vistos[x.id]) return false; vistos[x.id] = true; return true; });
    var mg = obj(b.magia), foco = obj(mg.foco);
    v.magia = { escola: texto(mg.escola, 20), foco: { nome: texto(foco.nome, 120), disponivel: foco.disponivel !== false }, encantamentos: lista(mg.encantamentos).map(normalizarEncantamento).filter(Boolean) };
    var xp = obj(b.xp);
    /* Lançamentos e compras ficam TODOS: o saldo e os atributos saem
       deles. (Antes os mais antigos caíam e o saldo mudava sozinho.) */
    v.xp = { lancamentos: lista(xp.lancamentos).map(normalizarLancamento).filter(Boolean), compras: lista(xp.compras).map(normalizarCompra).filter(Boolean) };
    var cr = obj(b.criacao);
    v.criacao = {
      concluida: !!cr.concluida, etapa: limitar(inteiro(cr.etapa), 0, 9),
      equipamentoInicial: cr.equipamentoInicial === "unico" ? "unico" : "um-por-atributo",
      objetos: copiar(obj(cr.objetos)), objetoUnico: { atributo: texto(obj(cr.objetoUnico).atributo, 20), nome: texto(obj(cr.objetoUnico).nome, 120) },
      narrativos: lista(cr.narrativos).map(function (n) { return texto(n, 120); }).filter(Boolean).slice(0, 12),
      beneficiosAplicados: !!cr.beneficiosAplicados, concluidaEm: texto(cr.concluidaEm, 40),
    };
    v.estado = normalizarEstado(b.estado);
    v.local = b.local && typeof b.local === "object" ? copiar(b.local) : null;
    v.registro = lista(Array.isArray(b.registro) ? b.registro : Array.isArray(b.historico) ? b.historico : []).map(normalizarRegistro).filter(Boolean).slice(-MAX_REGISTRO);
    v.operacoes = lista(b.operacoes).map(function (o) { return texto(o, 90); }).filter(Boolean).slice(-MAX_OPERACOES);
    return v;
  }

  /* ------------------------------------------------------------------
     Leituras
     ------------------------------------------------------------------ */
  function defProeza(bloco, chave) {
    var hb = obj(bloco && bloco.proezasHomebrew)[chave];
    return hb || (K().PROEZA_POR_CHAVE || {})[chave] || null;
  }
  function proezasAtivas(bloco) {
    return lista(bloco && bloco.proezas).filter(function (p) { return !p.inativa && !p.anulada; });
  }
  function temProeza(bloco, chave) { return proezasAtivas(bloco).some(function (p) { return p.chave === chave; }); }
  function compraAtiva(c) { return !!c && !c.desfeita; }

  /* Valor efetivo de cada atributo: criação/ajustes + compras ativas. */
  function atributosDaDefinicao(bloco) {
    var out = {}, base = obj(bloco && bloco.atributos);
    M().ATRIBUTOS.forEach(function (k) { out[k] = inteiro(base[k], 2); });
    lista(bloco && bloco.xp && bloco.xp.compras).filter(compraAtiva).forEach(function (c) {
      if (c.tipo === "atributo" && out[c.atributo] != null) out[c.atributo] += 1;
      if (c.tipo === "novoAtributo" && out[c.atributo] != null) out[c.atributo] = Math.max(out[c.atributo], 3);
    });
    return out;
  }
  function emDestaque(bloco, atributo) { return atributosDaDefinicao(bloco)[atributo] > M().BASE_ATRIBUTO; }

  function formasAtivas(bloco) {
    var out = [];
    lista(bloco && bloco.estado && bloco.estado.formas).forEach(function (f) {
      var p = proezasAtivas(bloco).filter(function (x) { return x.chave === f.proeza; })[0];
      var def = p && defProeza(bloco, p.chave);
      var ef = def && lista(def.efeitos).filter(function (e) { return e.tipo === "forma"; })[0];
      if (ef) out.push({ proeza: p.chave, nome: def.nome, efeito: ef });
    });
    return out;
  }

  function tamanhoAtual(bloco) {
    var e = obj(bloco && bloco.estado);
    var porForma = formasAtivas(bloco).map(function (f) { return f.efeito.tamanho; }).filter(Boolean)[0];
    return porForma || (TAMANHO_VALIDO(e.tamanhoAtual) ? e.tamanhoAtual : M().tamanhoValido(bloco && bloco.tamanho));
  }

  function atributosEfetivos(bloco) {
    var a = atributosDaDefinicao(bloco);
    formasAtivas(bloco).forEach(function (f) {
      Object.keys(obj(f.efeito.atributos)).forEach(function (k) { if (a[k] != null) a[k] = Math.max(0, a[k] + inteiro(f.efeito.atributos[k])); });
    });
    return a;
  }

  function capacidade(bloco) {
    var extras = [];
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      lista(def && def.efeitos).forEach(function (e) { if (e.tipo === "saude") extras.push({ origem: "proeza", texto: def.nome, valor: inteiro(e.valor) }); });
    });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      lista(it.efeitos).forEach(function (e) { if (e.tipo === "saude") extras.push({ origem: "equipamento", texto: it.nome, valor: inteiro(e.valor) }); });
    });
    var tmp = inteiro(bloco && bloco.estado && bloco.estado.saudeTemporaria);
    if (tmp) extras.push({ origem: "temporario", texto: "Temporária", valor: tmp });
    var tipo = bloco && bloco.tipo;
    return M().capacidadeDeSaude(tipo, tamanhoAtual(bloco), extras);
  }

  function capacidadeDeEstados(bloco) { return M().TIPOS[M().tipoValido(bloco && bloco.tipo)].estados; }

  function saldoXP(bloco) { return M().saldoDeXP(bloco && bloco.xp); }

  /* Espaços de proeza da criação, por atributo. */
  function espacos(bloco) {
    var out = {};
    M().ATRIBUTOS.forEach(function (a) {
      var total = M().espacosDoAtributo(inteiro(obj(bloco && bloco.atributos)[a], 2));
      var usados = 0;
      lista(bloco && bloco.proezas).forEach(function (p) {
        if (p.origem !== "criacao") return;
        var def = defProeza(bloco, p.chave);
        if (def && (p.atributo || def.atributo) === a) usados += M().custoDaProeza(def);
      });
      out[a] = { total: total, usados: usados, livres: total - usados };
    });
    return out;
  }

  /* Acrescenta uma proeza À FICHA COMO ELA ESTÁ AGORA. Quem escolhe numa
     janela passa o bloco lido na hora de confirmar, nunca o da abertura:
     a ficha pode ter mudado no meio (outra escolha, a mesa, outra aba), e
     gravar em cima da cópia antiga apagava o que entrou depois (a proeza
     Astuto do pedido 3 sumiu assim). Devolve { ok, bloco } ou { ok:false,
     motivo }; o bloco recebido não é alterado. */
  function acrescentarProeza(bloco, p) {
    p = obj(p);
    var b = normalizar(copiar(bloco));
    /* Uma proeza da biblioteca Homebrew entra como cópia (p.copia, já
       normalizada): ela vai para o bloco junto com a escolha. */
    if (p.copia && p.copia.chave && p.copia.chave === p.chave && !defProeza(b, p.chave)) {
      b.proezasHomebrew = obj(b.proezasHomebrew);
      b.proezasHomebrew[p.copia.chave] = normalizarProezaHomebrew(p.copia);
    }
    var def = defProeza(b, p.chave);
    if (!def) return { ok: false, motivo: "Proeza desconhecida." };
    var atributo = texto(p.atributo, 20) || def.atributo;
    var especificacao = texto(p.especificacao, 200).trim();
    if (def.especificar && !especificacao) return { ok: false, motivo: "Falta especificar " + def.nome + "." };
    if (!def.especificar && temProeza(b, def.chave)) return { ok: false, motivo: def.nome + " já está na ficha." };
    var origem = ["criacao", "xp", "manual", "homebrew", "temporaria"].indexOf(p.origem) >= 0 ? p.origem : (b.criacao.concluida ? "manual" : "criacao");
    if (origem === "criacao") {
      var e = espacos(b)[atributo];
      if (!e || e.usados + M().custoDaProeza(def) > e.total) return { ok: false, motivo: "Sem espaço em " + M().rotuloAtributo(atributo) + ": " + (e ? e.usados : 0) + " de " + (e ? e.total : 0) + "." };
    }
    var id = idValido(p.id) || ("p" + (b.proezas.length + 1));
    while (b.proezas.some(function (x) { return x.id === id; })) id = id + "x";
    b.proezas.push({ id: id, chave: def.chave, especificacao: especificacao, origem: origem, atributo: atributo });
    return { ok: true, bloco: normalizar(b), id: id };
  }

  /* Os efeitos que valem agora: proezas, estados, equipamento, formas e
     tamanho, cada um com a origem (para a explicação da conta). */
  function efeitosAtivos(bloco, opcoes) {
    opcoes = opcoes || {};
    var out = [];
    var ignorados = {};
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      if (!def) return;
      lista(def.efeitos).forEach(function (ef, i) {
        if (ef.tipo === "ignoraEstado") lista(ef.estados).forEach(function (k) { ignorados[k] = def.nome; });
        out.push({ id: "proeza:" + p.id + ":" + i, origem: "proeza", texto: def.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), efeito: ef, proeza: p.chave });
      });
    });
    lista(bloco && bloco.estado && bloco.estado.estados).forEach(function (e) {
      if (!M().estadoAtivo(e)) return;
      var def = M().defEstado(e.chave);
      lista(def.efeitos).forEach(function (ef, i) {
        var copia = ef;
        if (ef.intensidade && e.intensidade) copia = Object.assign({}, ef, { valor: inteiro(ef.valor) + (inteiro(ef.valor) < 0 ? -e.intensidade : e.intensidade) });
        out.push({ id: "estado:" + e.id + ":" + i, origem: "estado", texto: def.nome + (e.parametro ? " (" + e.parametro + ")" : ""), efeito: copia, estado: e });
      });
    });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      efeitosDoItem(it).forEach(function (ef, i) { out.push({ id: "item:" + it.id + ":" + i, origem: "equipamento", texto: it.nome, efeito: ef, item: it.id }); });
      /* A proeza que o objeto dá (p. 104, 108): só com ele em uso, e só
         nos testes em que a pessoa diz que o usou. */
      var dp = proezaDoItem(bloco, it);
      lista(dp && dp.efeitos).forEach(function (ef, i) {
        if (["bonus", "automatico", "limiar"].indexOf(ef.tipo) < 0) return;
        out.push({ id: "item:" + it.id + ":p" + i, origem: "equipamento", texto: dp.nome + " (" + it.nome + ")", item: it.id, proezaDoItem: dp.chave,
          efeito: Object.assign({}, ef, { aplicacao: ef.aplicacao === "assistido" ? "assistido" : "condicional", padrao: false, condicao: "usando " + it.nome + (ef.condicao ? " e " + ef.condicao : "") }) });
      });
    });
    formasAtivas(bloco).forEach(function (f) {
      Object.keys(obj(f.efeito.acoes)).forEach(function (a) { out.push({ id: "forma:" + f.proeza + ":" + a, origem: "forma", texto: f.nome, efeito: { tipo: "bonus", valor: inteiro(f.efeito.acoes[a]), acoes: [a], em: "acoes" } }); });
      Object.keys(obj(f.efeito.reacoes)).forEach(function (a) { out.push({ id: "forma:" + f.proeza + ":r:" + a, origem: "forma", texto: f.nome, efeito: { tipo: "bonus", valor: inteiro(f.efeito.reacoes[a]), em: "reacoes", contra: [a] } }); });
    });
    var z = M().TAMANHOS[tamanhoAtual(bloco)];
    if (z.furtividade) out.push({ id: "tamanho:furtividade", origem: "tamanho", texto: z.rotulo, efeito: { tipo: "bonus", valor: z.furtividade, acoes: K().ACOES_DE_FURTIVIDADE, em: "acoes" } });
    if (z.forca) out.push({ id: "tamanho:forca", origem: "tamanho", texto: z.rotulo, efeito: { tipo: "bonus", valor: z.forca, acoes: K().ACOES_DE_FORCA, em: "acoes" } });
    if (opcoes.comIgnorados) out.ignorados = ignorados;
    return out;
  }

  /* Onde o objeto está. Pôr em uso, guardar, ficar para trás e voltar são
     coisas diferentes: o que volta à mão entra na MOCHILA, e pôr em uso é
     outra decisão. Nada disso mexe no dano marcado: a saúde máxima sai
     dos objetos em uso a cada conta, e as marcas continuam as mesmas. */
  function lugarDoItem(it) {
    if (it.pocao) return it.pocao.consumida ? "usada" : it.disponivel ? "pocao" : "fora";
    return !it.disponivel ? "fora" : it.equipado ? "uso" : "mochila";
  }
  function porItem(it, lugar) {
    if (it.pocao && it.pocao.consumida) return it;
    it.disponivel = lugar !== "fora";
    /* A poção não se "põe em uso": ou está à mão, ou não está. */
    it.equipado = it.pocao ? it.equipado : lugar === "uso";
    return it;
  }

  /* A proeza que um objeto dá. Quem já a tem não soma duas vezes. */
  function proezaDoItem(bloco, it) {
    var ch = it && it.proeza;
    return ch && !temProeza(bloco, ch) ? defProeza(bloco, ch) : null;
  }

  /* Equipamento → efeitos: arma (ação/reação), armadura (penalidade nas
     físicas, bônus de reação), capacete (sentidos), ferramenta/objeto
     inicial (+N só nas ações apropriadas — condicional). */
  function efeitosDoItem(it) {
    var k = K(), out = [];
    var arma = it.tipo === "arma" && (k.ARMA_POR_CHAVE || {})[it.chave];
    if (arma) {
      if (arma.acao) out.push({ tipo: "bonus", valor: arma.acao, acoes: arma.acoes, em: "acoes", aplicacao: "condicional", padrao: true, condicao: "usando " + arma.nome });
      if (arma.reacao) out.push({ tipo: "bonus", valor: arma.reacao, em: "reacoes", contra: arma.reacaoContra, aplicacao: "condicional", padrao: true, condicao: "defendendo com " + arma.nome });
      return out;
    }
    var arm = (it.tipo === "armadura" || it.tipo === "capacete") && (k.ARMADURA_POR_CHAVE || {})[it.chave];
    if (arm) {
      if (arm.reacao) out.push({ tipo: "bonus", valor: arm.reacao, em: "reacoes", contra: arm.reacaoContra });
      if (arm.penalidade) out.push({ tipo: "bonus", valor: -arm.penalidade, em: "acoes", escopo: "fisica" });
      if (arm.penalidadeSentidos) {
        out.push({ tipo: "bonus", valor: -arm.penalidadeSentidos, acoes: ["buscar", "perceber"], em: "acoes" });
        out.push({ tipo: "bonus", valor: -arm.penalidadeSentidos, em: "reacoes", contra: ["espreitar", "esconder"] });
      }
      return out;
    }
    if (it.bonus || it.automaticos) {
      var base = { aplicacao: "condicional", padrao: false, condicao: "usando " + it.nome + " de forma apropriada" };
      if (it.acoes && it.acoes.length) base.acoes = it.acoes;
      else if (it.atributo) base.atributos = [it.atributo];
      if (it.bonus) out.push(Object.assign({ tipo: "bonus", valor: it.bonus, em: "acoes" }, base));
      if (it.automaticos) out.push(Object.assign({ tipo: "automatico", valor: it.automaticos, em: "acoes" }, base));
    }
    lista(it.efeitos).forEach(function (e) { if (e.tipo !== "saude") out.push(e); });
    return out;
  }

  /* Proteções do personagem para a composição do dano (p. 78). */
  function protecoes(bloco, ataque) {
    ataque = ataque || {};
    var out = [];
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      var arm = (K().ARMADURA_POR_CHAVE || {})[it.chave];
      if (arm && arm.protecao && !ataque.ignoraArmadura && (!arm.protegeContra || arm.protegeContra.indexOf(ataque.acao) >= 0)) out.push({ texto: it.nome, reduz: arm.protecao, origem: "armadura" });
      lista(it.efeitos).forEach(function (e) { if (e.tipo === "protecao") out.push({ texto: it.nome, reduz: e.reduz, origem: "objeto", contraDano: e.contraDano }); });
    });
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      lista(def && def.efeitos).forEach(function (e) {
        if (e.tipo !== "protecao") return;
        var vale = true;
        if (e.contraDano === "naoMagico") vale = !ataque.magico;
        if (e.contraDano === "ataque") vale = ataque.acao === "atacar" || ataque.acao === "lancar" || ataque.ataque === true;
        if (e.contraDano === "especificado" || e.contraDano === "elemento") vale = !!ataque.tipoEspecificado && ataque.tipoEspecificado === p.id;
        if (e.contraDano === "contundente") vale = !!ataque.contundente;
        if (e.proeza && lista(ataque.ignoraProezas).indexOf(e.proeza) >= 0) vale = false;
        if (vale) out.push({ texto: def.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), reduz: e.reduz, origem: "proeza", proeza: p.chave });
      });
    });
    return out;
  }

  /* Atributos possíveis num teste: o da ação e as substituições
     válidas das proezas (condicionais pedem confirmação). */
  function atributosPossiveis(bloco, acao, papel, contraAcao) {
    var a = (K().ACAO_POR_CHAVE || {})[acao];
    var padrao = papel === "reacao" ? (a ? a.reacao : null) : (a ? a.atributo : null);
    var out = [];
    if (padrao) out.push({ atributo: padrao, origem: "acao", texto: "Atributo da ação" });
    var fontes = proezasAtivas(bloco).map(function (p) { return { p: p, def: defProeza(bloco, p.chave), usando: "" }; });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      var d = it.equipado && it.disponivel ? proezaDoItem(bloco, it) : null;
      if (d) fontes.push({ p: { chave: d.chave, especificacao: "" }, def: d, usando: "usando " + it.nome });
    });
    fontes.forEach(function (fonte) {
      var p = fonte.p, def = fonte.def;
      lista(def && def.efeitos).forEach(function (ef) {
        if (ef.tipo !== "substituir") return;
        var em = ef.em || "acoes";
        if (papel === "reacao" && em === "acoes") return;
        if (papel !== "reacao" && em === "reacoes") return;
        var lista_ = ef.acoes === "especificacao" ? acoesDaEspecificacao(p) : ef.acoes;
        var alvoAcao = papel === "reacao" ? contraAcao : acao;
        if (papel === "reacao") {
          var contra = ef.contra || lista_;
          if (contra && contra.indexOf(alvoAcao) < 0) return;
        } else if (lista_ && lista_.indexOf(acao) < 0) return;
        if (ef.troca !== "*" && padrao && ef.troca !== padrao) return;
        if (out.some(function (x) { return x.atributo === ef.atributo && x.proeza === p.chave; })) return;
        out.push({ atributo: ef.atributo, origem: "proeza", proeza: p.chave, texto: def.nome, condicao: [fonte.usando, ef.condicao || ""].filter(Boolean).join(" e "), condicional: !!fonte.usando || ef.aplicacao === "condicional", custoPH: inteiro(ef.custoPH), ignoraEstados: !!ef.ignoraEstados });
      });
    });
    return out;
  }
  function acoesDaEspecificacao(p) {
    var txt = M().chaveDe(p.especificacao || "");
    return (K().ACOES || []).map(function (a) { return a.chave; }).filter(function (k) { return txt.indexOf(M().chaveDe(k)) >= 0; });
  }

  /* Prepara a reserva de um teste para RAMAHdAMotor.reserva. */
  function prepararTeste(bloco, p) {
    p = p || {};
    /* A ação Homebrew vem como cópia (p.acaoHomebrew); o teste improvisado
       diz o tipo (p.tipoDaAcao). */
    var acao = (K().ACAO_POR_CHAVE || {})[p.acao] || (p.acao === "conjurar" ? K().CONJURAR : null) || (p.acaoHomebrew ? normalizarAcaoHomebrew(p.acaoHomebrew) : null);
    var papel = p.papel === "reacao" ? "reacao" : "acao";
    var contra = papel === "reacao" ? (K().ACAO_POR_CHAVE || {})[p.contraAcao] : null;
    var atributos = atributosEfetivos(bloco);
    var atributo = p.atributo || (papel === "reacao" ? (contra && contra.reacao) : (acao && acao.atributo)) || "teimosia";
    var efeitos = efeitosAtivos(bloco).filter(function (it) { return it.efeito.tipo !== "substituir"; });
    var ativos = obj(p.ativos), incompetente = false;
    var itens = efeitos.map(function (it) {
      var ef = it.efeito;
      var ativo = ativos[it.id] != null ? !!ativos[it.id] : !!ef.padrao;
      if (ef.relacao === "parametro") {
        var outro = M().chaveDe(p.outro || "");
        var par = M().chaveDe(it.estado && it.estado.parametro || "");
        if (outro && par) {
          if (outro !== par) return null;
          return Object.assign({}, it, { efeito: Object.assign({}, ef, { aplicacao: "automatico" }) });
        }
        return Object.assign({}, it, { efeito: Object.assign({}, ef, { aplicacao: "condicional" }), ativo: ativo, condicao: "o outro lado é " + (it.estado && it.estado.parametro || "o personagem do estado") });
      }
      if (ef.condicaoSaude) {
        var cap = capacidade(bloco).total, livres = Math.max(0, cap - inteiro(bloco.estado && bloco.estado.dano));
        if (ef.condicaoSaude === "ultima" && livres !== 1) return null;
        if (ef.condicaoSaude === "zerada" && livres !== 0) return null;
      }
      if (ef.tipo === "concentrado") {
        var naTarefa = ativos[it.id] != null ? !!ativos[it.id] : false;
        return Object.assign({}, it, { efeito: { tipo: "bonus", valor: naTarefa ? 0 : -2, em: "ambos", minimoZero: true }, ativo: true, concentrado: true, naTarefa: naTarefa,
          texto: it.texto + (naTarefa ? ": repete as falhas uma vez" : ": −2 fora da tarefa") });
      }
      return Object.assign({}, it, { ativo: ativo });
    }).filter(Boolean);
    /* Defeitos: Incompetência (a ação) e Suscetível (reações à ação). */
    var def = bloco && bloco.defeito;
    var limiarExtra = [];
    var dadosFixos = null;
    if (def && def.acao) {
      if (def.tipo === "incompetencia" && papel === "acao" && def.acao === p.acao) { incompetente = true; dadosFixos = 1; limiarExtra.push({ modo: "dificulta", texto: "Incompetência" }); }
      if (def.tipo === "suscetivel" && papel === "reacao" && def.acao === p.contraAcao) { incompetente = true; dadosFixos = 1; limiarExtra.push({ modo: "dificulta", texto: "Suscetível" }); }
    }
    var paraBaixo = lista(bloco && bloco.estado && bloco.estado.estados).some(function (e) { return e.chave === "para-baixo" && M().estadoAtivo(e); });
    var ctx = {
      acao: p.acao, papel: papel, contraAcao: p.contraAcao, atributo: atributo, atributos: atributos,
      tipoDaAcao: acao ? acao.tipo : (["fisica", "mental", "social"].indexOf(p.tipoDaAcao) >= 0 ? p.tipoDaAcao : "fisica"), tipoDaContra: contra ? contra.tipo : (p.tipoDaContra || ""),
      efeitos: itens, circunstancia: p.circunstancia, dadosDePH: p.dadosDePH, paraBaixo: paraBaixo,
    };
    if (p.ignoraEstados) ctx.efeitos = itens.filter(function (it) { return it.origem !== "estado"; });
    var r = M().reserva(ctx);
    if (dadosFixos != null) {
      r.partes = [{ origem: "defeito", texto: incompetente ? "Defeito: 1 dado, sucesso só com 5 ou 6" : "", valor: 1 }];
      r.dados = 1 + (inteiro(p.dadosDePH) || 0);
      r.limiares = r.limiares.concat(limiarExtra);
      r.limiar = M().limiar(r.limiares);
    }
    r.efeitosConsiderados = itens;
    r.acao = acao ? acao.chave : p.acao;
    r.papel = papel;
    r.somarExtra = proezasAtivas(bloco).some(function (pz) {
      var d = defProeza(bloco, pz.chave);
      return lista(d && d.efeitos).some(function (e) { return e.tipo === "somarExtra" && lista(e.acoes).indexOf(p.acao) >= 0; });
    });
    return r;
  }

  /* ------------------------------------------------------------------
     Auditoria: como cada efeito de proeza chega à mesa
     ------------------------------------------------------------------
     automatico  — o motor aplica sozinho, sem decisão de ninguém;
     condicional — o motor aplica quando a condição é marcada no teste
                   (com o padrão do livro quando há um);
     assistido   — o motor registra e oferece a decisão (ponto de Herói,
                   escolha, mestre) ou o efeito é só narrativo.
     Um efeito marcado no catálogo (aplicacao) vale sobre o tipo. */
  var APLICACAO_POR_TIPO = {
    bonus: "automatico", limiar: "automatico", automatico: "automatico", substituir: "automatico", protecao: "automatico",
    saude: "automatico", somarExtra: "automatico", ignoraEstado: "automatico", ignoraArmadura: "automatico", regeneracao: "automatico",
    iniciativa: "automatico", rebelde: "automatico", contraAtaque: "automatico", reiDoDrama: "automatico", phDados: "automatico",
    magia: "automatico", xpExtra: "automatico", birrento: "automatico", dano: "automatico",
    tamanho: "assistido", forma: "assistido", ativacao: "assistido", insistente: "assistido", trocaPorFurioso: "assistido",
    elemental: "assistido", narrativo: "assistido",
  };
  function aplicacaoDoEfeito(ef) {
    if (!ef) return "assistido";
    if (ef.aplicacao === "condicional" || ef.aplicacao === "assistido") return ef.aplicacao;
    if (ef.tipo === "movimento") return inteiro(ef.areas) > 1 || ef.voa ? "automatico" : "assistido";
    return APLICACAO_POR_TIPO[ef.tipo] || "assistido";
  }
  /* Contagem real do catálogo (efeitos e proezas). Uma proeza é
     automática se todos os efeitos são; assistida se algum é; senão,
     condicional. */
  function auditoriaDeProezas(lst) {
    var efeitos = { automatico: 0, condicional: 0, assistido: 0 }, proezas = { automatico: 0, condicional: 0, assistido: 0 }, desconhecidos = [];
    lista(lst || K().PROEZAS).forEach(function (p) {
      var classes = lista(p.efeitos).map(function (e) {
        if (e && e.tipo && !APLICACAO_POR_TIPO[e.tipo] && e.tipo !== "movimento") desconhecidos.push(p.chave + ":" + e.tipo);
        var c = aplicacaoDoEfeito(e); efeitos[c] += 1; return c;
      });
      var c = !classes.length || classes.indexOf("assistido") >= 0 ? "assistido" : classes.indexOf("condicional") >= 0 ? "condicional" : "automatico";
      proezas[c] += 1;
    });
    return { efeitos: efeitos, proezas: proezas, desconhecidos: desconhecidos };
  }

  /* Tudo que a ficha precisa mostrar, calculado. */
  function derivados(bloco) {
    var cap = capacidade(bloco);
    var dano = inteiro(bloco && bloco.estado && bloco.estado.dano);
    var at = atributosEfetivos(bloco);
    var def = atributosDaDefinicao(bloco);
    var temMago = temProeza(bloco, "mago");
    return {
      atributos: at, atributosDefinicao: def,
      destaque: M().ATRIBUTOS.filter(function (a) { return def[a] > M().BASE_ATRIBUTO; }),
      tamanho: tamanhoAtual(bloco), tamanhoOriginal: M().tamanhoValido(bloco && bloco.tamanho),
      saude: { capacidade: cap.total, partes: cap.partes, dano: Math.min(dano, cap.total), livres: Math.max(0, cap.total - dano), excedente: Math.max(0, dano - cap.total) },
      capacidadeDeEstados: capacidadeDeEstados(bloco),
      xp: saldoXP(bloco),
      espacos: espacos(bloco),
      formas: formasAtivas(bloco),
      magia: { mago: temMago, escola: bloco && bloco.magia && bloco.magia.escola, focoDisponivel: !!(bloco && bloco.magia && bloco.magia.foco && bloco.magia.foco.disponivel), podeConjurar: temMago && !!(bloco && bloco.magia && bloco.magia.foco && bloco.magia.foco.disponivel) },
      rapido: temProeza(bloco, "rapido"),
      foraDeCombate: !!(bloco && bloco.estado && bloco.estado.derrotado) || lista(bloco && bloco.estado && bloco.estado.estados).some(function (e) { return (M().defEstado(e.chave) || {}).foraDeCombate; }),
    };
  }

  /* ------------------------------------------------------------------
     Criação (p. 19–30)
     ------------------------------------------------------------------ */
  function paraValidacao(bloco) {
    return {
      modo: bloco.modoCriacao, atributos: bloco.atributos, tipo: bloco.tipo, mestreAutorizou6: bloco.mestreAutorizou6,
      defeito: bloco.defeito ? { nome: bloco.defeito.descricao || bloco.defeito.tipo, tipo: bloco.defeito.tipo } : null,
      proezas: lista(bloco.proezas).filter(function (p) { return p.origem === "criacao"; }).map(function (p) {
        var d = defProeza(bloco, p.chave) || {};
        return { chave: p.chave, nome: d.nome, atributo: p.atributo || d.atributo, poderosa: !!d.poderosa, precisaEspecificar: !!d.especificar, especificacao: p.especificacao, origem: "criacao" };
      }),
    };
  }
  function validarCriacao(bloco) {
    var r = M().validarCriacao(paraValidacao(bloco));
    if (bloco.defeito && (bloco.defeito.tipo === "incompetencia" || bloco.defeito.tipo === "suscetivel") && !bloco.defeito.acao) r.erros.push("Escolha a ação do defeito."), r.ok = false;
    if (temProeza(bloco, "mago") && !bloco.magia.escola) r.erros.push("Escolha a escola de magia do Mago."), r.ok = false;
    if (temProeza(bloco, "mago") && !bloco.magia.foco.nome) r.erros.push("Dê um nome ao foco do Mago."), r.ok = false;
    if (bloco.criacao.equipamentoInicial === "unico" && !bloco.criacao.objetoUnico.atributo) r.erros.push("Escolha o atributo do objeto +2."), r.ok = false;
    else if (bloco.criacao.equipamentoInicial === "unico" && inteiro(bloco.atributos[bloco.criacao.objetoUnico.atributo], 2) <= M().BASE_ATRIBUTO) r.erros.push("O objeto +2 precisa ser de um atributo em destaque."), r.ok = false;
    return r;
  }

  /* Objetos iniciais com identidade derivada da criação: concluir duas
     vezes (ou reabrir e concluir) nunca duplica nada. */
  function objetosIniciais(bloco) {
    var cr = bloco.criacao, out = [];
    var destaque = M().ATRIBUTOS.filter(function (a) { return inteiro(bloco.atributos[a], 2) > 2; });
    if (cr.equipamentoInicial === "unico") {
      if (cr.objetoUnico.atributo) out.push({ id: "ini-unico", nome: cr.objetoUnico.nome || "Objeto especial", tipo: "ferramenta", atributo: cr.objetoUnico.atributo, bonus: 2, origem: "criacao" });
    } else {
      destaque.forEach(function (a) {
        var o = obj(cr.objetos[a]);
        out.push({ id: "ini-" + a, nome: texto(o.nome, 120) || ("Objeto de " + M().rotuloAtributo(a)), tipo: "ferramenta", atributo: a, bonus: 1, acoes: lista(o.acoes), origem: "criacao" });
      });
    }
    cr.narrativos.forEach(function (n, i) { out.push({ id: "ini-n" + (i + 1), nome: n, tipo: "narrativo", origem: "criacao" }); });
    return out.map(normalizarItem);
  }

  /* Concluir (ou concluir de novo depois de voltar a uma etapa): os
     objetos da criação são sincronizados pela identidade — um objeto que
     deixou de ser escolhido sai, o que continua é atualizado no lugar e
     nada se duplica. Os 5 PH iniciais entram uma vez só. */
  function concluirCriacao(blocoOriginal, agora) {
    var bloco = normalizar(blocoOriginal);
    var v = validarCriacao(bloco);
    if (!v.ok) return { ok: false, motivo: v.erros[0], erros: v.erros, bloco: bloco };
    var novos = objetosIniciais(bloco);
    var ids = novos.map(function (it) { return it.id; });
    bloco.equipamento = bloco.equipamento.filter(function (it) { return it.origem !== "criacao" || ids.indexOf(it.id) >= 0; });
    novos.forEach(function (n) {
      var atual = bloco.equipamento.filter(function (it) { return it.id === n.id; })[0];
      if (!atual) { bloco.equipamento.push(n); return; }
      ["nome", "tipo", "atributo", "bonus", "acoes"].forEach(function (k) { atual[k] = copiar(n[k]); });
    });
    if (!bloco.criacao.beneficiosAplicados) {
      if (M().TIPOS[bloco.tipo].ph) bloco.estado.ph = 5;
      bloco.criacao.beneficiosAplicados = true;
    }
    bloco.criacao.concluida = true;
    bloco.criacao.concluidaEm = bloco.criacao.concluidaEm || texto(agora, 40);
    return { ok: true, bloco: bloco };
  }

  /* ------------------------------------------------------------------
     Rascunho da criação (a janela de criação, retomada ou reaberta)
     ------------------------------------------------------------------
     A janela trabalha numa CÓPIA. Ao gravar, só o que a criação define e
     que a pessoa MUDOU no rascunho (comparado com a foto de quando a
     janela abriu) vai para a ficha de AGORA; o resto — estado da sessão,
     pontos de Herói, XP, compras, proezas e objetos comprados, registro,
     operações — fica como está na ficha. Concluir passa por
     concluirCriacao: os benefícios iniciais entram uma vez só e os
     objetos da criação são sincronizados pela identidade. Se uma compra
     de experiência deixaria de valer, nada é gravado. */
  var CAMPOS_DA_CRIACAO = ["tipo", "tamanho", "conceito", "ocupacao", "familia", "aparencia", "historico", "conhecidos", "modoCriacao", "mestreAutorizou6", "atributos", "defeito"];
  function igualJSON(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function aplicarRascunhoDeCriacao(atualOriginal, rascunhoOriginal, opcoes) {
    var o = opcoes || {};
    var atual = normalizar(atualOriginal), rasc = normalizar(rascunhoOriginal);
    var inicial = o.inicial ? normalizar(o.inicial) : atual;
    var out = copiar(atual);
    CAMPOS_DA_CRIACAO.forEach(function (k) { if (!igualJSON(rasc[k], inicial[k])) out[k] = copiar(rasc[k]); });
    if (!igualJSON(rasc.magia.escola, inicial.magia.escola)) out.magia.escola = rasc.magia.escola;
    ["nome", "disponivel"].forEach(function (k) { if (!igualJSON(rasc.magia.foco[k], inicial.magia.foco[k])) out.magia.foco[k] = rasc.magia.foco[k]; });
    var daCriacao = function (b) { return b.proezas.filter(function (p) { return p.origem === "criacao"; }); };
    if (!igualJSON(daCriacao(rasc), daCriacao(inicial))) {
      /* Proeza a proeza, pela identidade: a que o rascunho tirou sai; a
         que ele acrescentou ou mudou entra; a que só mudou na ficha
         (outra janela, uma compra que a guardou) fica como está agora. */
      var porId = function (l) { var o = {}; l.forEach(function (p) { o[p.id] = p; }); return o; };
      var doRasc = porId(daCriacao(rasc)), doInicio = porId(daCriacao(inicial));
      out.proezas = out.proezas.filter(function (p) { return p.origem !== "criacao" || doRasc[p.id] || !doInicio[p.id]; }).map(function (p) {
        var r = p.origem === "criacao" && doRasc[p.id], i = doInicio[p.id];
        if (!r || (i && igualJSON(r, i))) return p;
        var nova = copiar(r);
        delete nova.inativa;
        if (p.inativa) nova.inativa = p.inativa;
        return nova;
      });
      var naFicha = porId(out.proezas);
      daCriacao(rasc).forEach(function (p) { if (!naFicha[p.id] && !doInicio[p.id]) out.proezas.push(copiar(p)); });
      out.proezasHomebrew = Object.assign({}, rasc.proezasHomebrew, out.proezasHomebrew);
    }
    var cr = copiar(rasc.criacao);
    /* As escolhas de equipamento da criação que o rascunho não tocou
       ficam como estão na ficha de agora. */
    ["equipamentoInicial", "objetos", "objetoUnico", "narrativos"].forEach(function (k) { if (igualJSON(rasc.criacao[k], inicial.criacao[k])) cr[k] = copiar(atual.criacao[k]); });
    cr.beneficiosAplicados = atual.criacao.beneficiosAplicados;
    cr.concluidaEm = atual.criacao.concluidaEm;
    cr.concluida = atual.criacao.concluida;
    out.criacao = cr;
    out = normalizar(out);
    var inval = comprasInvalidas(out, {});
    if (inval.length) return { ok: false, motivo: "A criação mudou algo de que uma compra de experiência depende (" + inval.map(function (x) { var c = out.xp.compras.filter(function (z) { return z.id === x.id; })[0]; return (c ? descricaoDaCompra(out, c) : x.id) + (x.motivo ? ": " + x.motivo : ""); }).join("; ") + "). Desfaça a compra na aba Experiência antes; nada foi gravado.", compras: inval };
    var jaConcluida = atual.criacao.concluida;
    if (o.concluir || jaConcluida) {
      /* Já concluída e sem mudança nos objetos da criação: valida, mas
         não ressincroniza o equipamento — um objeto inicial perdido ou
         entregue em jogo não volta sozinho. */
      var mudaramObjetos = !igualJSON(objetosIniciais(normalizar(rasc)), objetosIniciais(normalizar(inicial)));
      if (jaConcluida && atual.criacao.beneficiosAplicados && !mudaramObjetos) {
        var v = validarCriacao(out);
        if (!v.ok) return { ok: false, motivo: v.erros[0], erros: v.erros, bloco: out };
        out.criacao.concluida = true;
      } else {
        var r = concluirCriacao(out, o.agora || "");
        if (!r.ok) return r;
        out = r.bloco;
      }
    } else out.criacao.concluida = false;
    return { ok: true, bloco: out };
  }

  /* O que mudar um atributo faria com as proezas da criação, ANTES de
     mudar: as que deixariam de caber nos espaços (as mais recentes
     primeiro) e as que perderiam o atributo em destaque. Não muda nada. */
  function impactoDeAtributo(bloco, atributo, valor) {
    var b = normalizar(bloco);
    var daCriacao = b.proezas.filter(function (p) {
      var d = defProeza(b, p.chave);
      return p.origem === "criacao" && d && (p.atributo || d.atributo) === atributo;
    });
    var espacos = M().espacosDoAtributo(valor);
    var usados = 0, excedentes = [];
    daCriacao.forEach(function (p) {
      var d = defProeza(b, p.chave), custo = M().custoDaProeza(d);
      if (valor <= M().BASE_ATRIBUTO || usados + custo > espacos) excedentes.push({ id: p.id, chave: p.chave, nome: d.nome, custo: custo });
      else usados += custo;
    });
    return { atributo: atributo, de: inteiro(b.atributos[atributo], 2), para: valor, espacos: espacos, excedentes: excedentes,
      semEspaco: excedentes.reduce(function (s, x) { return s + x.custo; }, 0), perdeDestaque: valor <= M().BASE_ATRIBUTO && inteiro(b.atributos[atributo], 2) > M().BASE_ATRIBUTO };
  }

  /* ------------------------------------------------------------------
     Experiência: oferta e compra (p. 92–93)
     ------------------------------------------------------------------ */
  /* A assinatura cobre o que a compra depende: o saldo, o atributo, as
     proezas envolvidas (a que sai, com a especificação e se ainda vale; a
     que entra, se já está na ficha e se o atributo dela é de destaque) e
     a DEFINIÇÃO das duas (uma cópia Homebrew pode trocar de versão).
     Diário, dano, estados, nome: nada disso muda a oferta. */
  function resumoDaDefinicao(bloco, chave) {
    var d = chave && defProeza(bloco, chave);
    return d ? [d.chave, d.nome, d.atributo, d.poderosa ? "p" : "", d.especificar ? "e" : "", hbHash(JSON.stringify([d.resumo || "", d.efeitos || []]))].join(":") : "-";
  }
  function assinatura(bloco, pedido) {
    var at = atributosDaDefinicao(bloco);
    var partes = [saldoXP(bloco).saldo, pedido.tipo, pedido.atributo || "", at[pedido.atributo] == null ? "" : at[pedido.atributo], pedido.proezaAntiga || "", pedido.proezaNova || "", texto(pedido.especificacao, 200).trim(), pedido.mestreAprovou ? "m" : ""];
    var antiga = pedido.proezaAntiga && lista(bloco.proezas).filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
    partes.push(antiga ? (antiga.chave + ":" + (antiga.inativa ? "i" : antiga.anulada ? "n" : "a") + ":" + (antiga.especificacao || "")) : "-", antiga ? resumoDaDefinicao(bloco, antiga.chave) : "-");
    var nova = pedido.proezaNova && defProeza(bloco, pedido.proezaNova);
    partes.push(resumoDaDefinicao(bloco, pedido.proezaNova), nova ? (at[nova.atributo] > M().BASE_ATRIBUTO ? "d" : "s") + (temProeza(bloco, nova.chave) ? "t" : "") : "-");
    return partes.join("|");
  }

  /* opcoes.semSaldo: só a validade do pedido (para refazer a sequência
     de compras; o saldo é conferido no fim). */
  function ofertaDeCompra(bloco, pedido, opcoes) {
    pedido = obj(pedido);
    var custos = M().CUSTOS_XP, custo = custos[pedido.tipo];
    if (custo == null) return { ok: false, motivo: "Melhoria desconhecida." };
    var saldo = saldoXP(bloco).saldo;
    var oferta = { ok: true, tipo: pedido.tipo, custo: custo, saldoAntes: saldo, saldoDepois: saldo - custo, beneficio: "", saem: [], avisos: [], assinatura: assinatura(bloco, pedido) };
    if (saldo < custo && !(opcoes && opcoes.semSaldo)) return Object.assign(oferta, { ok: false, motivo: "XP insuficiente: " + saldo + " de " + custo + "." });
    var at = atributosDaDefinicao(bloco);
    var antiga = pedido.proezaAntiga && proezasAtivas(bloco).filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
    var defAntiga = antiga && defProeza(bloco, antiga.chave);
    var defNova = pedido.proezaNova && defProeza(bloco, pedido.proezaNova);
    function exigirNova(poderosa) {
      if (!defNova) return "Escolha a proeza nova.";
      if (!!defNova.poderosa !== poderosa) return poderosa ? "A proeza nova precisa ser poderosa." : "A proeza nova precisa ser normal.";
      if (defNova.especificar && !texto(pedido.especificacao)) return "Falta especificar " + defNova.nome + ".";
      if (temProeza(bloco, defNova.chave) && !defNova.especificar && (!antiga || antiga.chave !== defNova.chave)) return "A personagem já tem " + defNova.nome + ".";
      if (at[defNova.atributo] <= 2) oferta.avisos.push(defNova.nome + " é de " + M().rotuloAtributo(defNova.atributo) + ", que não está em destaque: precisa da aprovação do mestre.");
      return "";
    }
    var erro = "";
    switch (pedido.tipo) {
      case "phInstantaneo":
        oferta.beneficio = "1 ponto de Herói para usar agora (não fica guardado).";
        break;
      case "trocarProeza":
        if (!antiga) { erro = "Escolha a proeza que sai."; break; }
        erro = exigirNova(!!defAntiga.poderosa);
        oferta.beneficio = "Troca " + defAntiga.nome + " por " + (defNova ? defNova.nome : "?") + ".";
        oferta.saem.push(defAntiga.nome + " e os efeitos dela (os mesmos efeitos vindos de outras fontes continuam).");
        break;
      case "proezaPoderosa":
        if (!antiga) { erro = "Escolha a proeza normal que vira poderosa."; break; }
        if (defAntiga.poderosa) { erro = "Escolha uma proeza normal."; break; }
        erro = exigirNova(true);
        oferta.beneficio = "Troca " + defAntiga.nome + " por " + (defNova ? defNova.nome : "?") + " (poderosa), sem precisar de espaço.";
        oferta.saem.push(defAntiga.nome + " e os efeitos dela.");
        break;
      case "novaProeza":
        erro = exigirNova(false);
        oferta.beneficio = "Acrescenta " + (defNova ? defNova.nome : "?") + ".";
        break;
      case "atributo":
        if (!at[pedido.atributo] || at[pedido.atributo] <= 2) { erro = "Escolha um atributo em destaque."; break; }
        oferta.beneficio = M().rotuloAtributo(pedido.atributo) + " " + at[pedido.atributo] + " → " + (at[pedido.atributo] + 1) + " (sem proeza nova).";
        break;
      case "novoAtributo":
        if (at[pedido.atributo] == null || at[pedido.atributo] > 2) { erro = "Escolha um atributo sem destaque."; break; }
        if (!pedido.mestreAprovou) { erro = "Um atributo novo em destaque precisa da aprovação do mestre."; break; }
        if (!defNova) { erro = "Escolha a proeza normal (ou mágica) do novo atributo."; break; }
        if (defNova.poderosa) { erro = "A proeza do novo atributo não pode ser poderosa."; break; }
        if (defNova.atributo !== pedido.atributo) { erro = "A proeza precisa ser de " + M().rotuloAtributo(pedido.atributo) + "."; break; }
        if (defNova.especificar && !texto(pedido.especificacao)) { erro = "Falta especificar " + defNova.nome + "."; break; }
        oferta.beneficio = M().rotuloAtributo(pedido.atributo) + " passa a 3 em destaque, com " + defNova.nome + ".";
        break;
    }
    if (erro) return Object.assign(oferta, { ok: false, motivo: erro });
    return oferta;
  }

  /* Confirma uma compra. `assinatura` é a da oferta que a pessoa viu: se
     o que importa mudou, recusa (e a tela mostra a oferta nova). */
  function comprar(blocoOriginal, pedido, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    if (!idValido(id)) return { ok: false, motivo: "Compra sem identidade." };
    if (lista(bloco.xp.compras).some(function (c) { return c.id === id; })) return { ok: true, repetida: true, bloco: bloco };
    var oferta = ofertaDeCompra(bloco, pedido);
    if (!oferta.ok) return { ok: false, motivo: oferta.motivo, oferta: oferta };
    if (pedido.assinatura && pedido.assinatura !== oferta.assinatura) return { ok: false, mudou: true, motivo: "A ficha mudou desde a oferta: confira de novo.", oferta: oferta };
    if (pedido.tipo === "phInstantaneo" && !pedido.dentroDeGasto) return { ok: false, motivo: "O ponto de 2 XP só existe para gastar na hora: compre ao usar o ponto de Herói." };
    var cabe = cabeMais(bloco, "compras");
    if (cabe.ok && pedido.proezaNova) cabe = cabeMais(bloco, "proezas");
    if (!cabe.ok) return { ok: false, motivo: cabe.motivo };
    var compra = { id: id, tipo: pedido.tipo, custo: oferta.custo, em: texto(agora, 40), autor: texto(autor, 80), atributo: pedido.atributo || "", proezaNova: null, proezaAntiga: pedido.proezaAntiga || null, mestreAprovou: !!pedido.mestreAprovou };
    if (pedido.proezaNova) {
      var nova = { id: "px-" + id, chave: pedido.proezaNova, especificacao: texto(pedido.especificacao, 200), origem: "xp", compra: id };
      bloco.proezas.push(normalizarProeza(nova, bloco.proezas.length));
      compra.proezaNova = nova.id;
    }
    if (pedido.proezaAntiga) {
      bloco.proezas.forEach(function (p) { if (p.id === pedido.proezaAntiga) p.inativa = { porCompra: id }; });
    }
    bloco.xp.compras.push(normalizarCompra(compra, bloco.xp.compras.length));
    registrar(bloco, { id: "h-" + id, em: agora, tipo: "xp", texto: "Comprou: " + oferta.beneficio + " (" + oferta.custo + " XP)", autor: autor });
    return { ok: true, bloco: bloco, compra: compra, oferta: oferta };
  }

  /* ------------------------------------------------------------------
     Dependências entre compras
     ------------------------------------------------------------------
     Uma compra vale se o que ela exigia continua valendo quando ela é
     refeita, na ordem, sobre a ficha sem as compras (a criação e os
     ajustes à mão continuam). Repassar a sequência responde às duas
     perguntas difíceis com a mesma conta: o que depende de uma compra
     (refaz sem ela) e o que não cabe numa mescla de duas abas (refaz as
     do servidor antes das desta aba). */
  function pedidoDaCompra(bloco, c) {
    var nova = c.proezaNova ? lista(bloco.proezas).filter(function (p) { return p.id === c.proezaNova; })[0] : null;
    return { tipo: c.tipo, atributo: c.atributo || "", proezaAntiga: c.proezaAntiga || null, proezaNova: nova ? nova.chave : (c.proezaNova ? "?" : null),
      especificacao: nova ? nova.especificacao : "", mestreAprovou: !!c.mestreAprovou, proezaTrazida: nova || null };
  }
  /* Marca de "inativa" refeita a partir das compras ativas (uma mescla
     de listas pode deixar a marca de uma compra que saiu). */
  function reconstruirInativas(bloco) {
    lista(bloco.proezas).forEach(function (p) { if (p.inativa) delete p.inativa; });
    lista(bloco.xp && bloco.xp.compras).filter(compraAtiva).forEach(function (c) {
      if (!c.proezaAntiga) return;
      lista(bloco.proezas).forEach(function (p) { if (p.id === c.proezaAntiga && !p.inativa) p.inativa = { porCompra: c.id }; });
    });
    return bloco;
  }
  /* ordem: ids das compras na ordem de refazer (as que faltarem vão no
     fim, na ordem da ficha). Devolve [{ id, motivo }] das que não valem. */
  function comprasInvalidas(blocoOriginal, opcoes) {
    opcoes = opcoes || {};
    var base = normalizar(blocoOriginal);
    var ativas = base.xp.compras.filter(function (c) { return compraAtiva(c) && c.id !== opcoes.sem; });
    if (opcoes.ordem) {
      var pos = {}; lista(opcoes.ordem).forEach(function (id, i) { pos[id] = i; });
      ativas = ativas.map(function (c, i) { return { c: c, k: pos[c.id] != null ? pos[c.id] : 1e6 + i }; }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.c; });
    }
    var limpo = copiar(base);
    limpo.xp.compras = base.xp.compras.filter(function (c) { return !compraAtiva(c); });
    limpo.proezas = base.proezas.filter(function (p) { return !p.compra; });
    limpo.proezas.forEach(function (p) { if (p.inativa) delete p.inativa; });
    var invalidas = [];
    ativas.forEach(function (c) {
      var ped = pedidoDaCompra(base, c);
      var oferta = c.tipo === "phInstantaneo" ? { ok: true } : (c.proezaNova && !ped.proezaTrazida) ? { ok: false, motivo: "A proeza que ela trouxe não está mais na ficha." } : ofertaDeCompra(limpo, ped, { semSaldo: true });
      if (!oferta.ok) { invalidas.push({ id: c.id, motivo: oferta.motivo }); return; }
      limpo.xp.compras.push(copiar(c));
      if (ped.proezaTrazida) limpo.proezas.push(copiar(ped.proezaTrazida));
      if (c.proezaAntiga) limpo.proezas.forEach(function (p) { if (p.id === c.proezaAntiga) p.inativa = { porCompra: c.id }; });
    });
    return invalidas;
  }
  function descricaoDaCompra(bloco, c) {
    var nova = c.proezaNova && lista(bloco.proezas).filter(function (p) { return p.id === c.proezaNova; })[0];
    var antiga = c.proezaAntiga && lista(bloco.proezas).filter(function (p) { return p.id === c.proezaAntiga; })[0];
    var nome = function (p) { var d = p && defProeza(bloco, p.chave); return d ? d.nome : (p ? p.chave : "?"); };
    var at = c.atributo ? M().rotuloAtributo(c.atributo) : "";
    var t = { phInstantaneo: "ponto de Herói na hora", atributo: at + " +1", novoAtributo: at + " em destaque", novaProeza: "nova proeza " + nome(nova),
      trocarProeza: "troca de " + nome(antiga) + " por " + nome(nova), proezaPoderosa: nome(antiga) + " → " + nome(nova) + " (poderosa)" }[c.tipo] || c.tipo;
    return t + " (" + c.custo + " XP)";
  }

  /* As compras ativas que deixariam de valer sem esta (desfaça-as antes). */
  function dependentes(bloco, id) {
    var b = normalizar(bloco);
    var c = b.xp.compras.filter(function (x) { return x.id === id; })[0];
    if (!c || !compraAtiva(c)) return [];
    var depois = false, posteriores = {};
    b.xp.compras.forEach(function (x) { if (x.id === id) depois = true; else if (depois) posteriores[x.id] = true; });
    var inval = comprasInvalidas(b, { sem: id });
    return b.xp.compras.filter(function (x) { return compraAtiva(x) && inval.some(function (i) { return i.id === x.id; }) && (posteriores[x.id] || x.proezaAntiga === c.proezaNova); });
  }
  /* Desfaz uma compra: só o que ela trouxe sai. Se outra compra ativa
     depende dela, recusa e diz qual desfazer antes. */
  function desfazerCompra(blocoOriginal, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    var c = lista(bloco.xp.compras).filter(function (x) { return x.id === id; })[0];
    if (!c) return { ok: false, motivo: "Compra não encontrada." };
    if (c.desfeita) return { ok: true, repetida: true, bloco: bloco };
    if (c.tipo === "phInstantaneo") return { ok: false, motivo: "O ponto instantâneo já foi usado: não há o que desfazer." };
    var dep = dependentes(bloco, id);
    if (dep.length) return { ok: false, motivo: "Outra compra depende desta. Desfaça antes: " + dep.map(function (d) { return descricaoDaCompra(bloco, d); }).join("; ") + ".", dependentes: dep.map(function (d) { return d.id; }) };
    bloco.proezas = bloco.proezas.filter(function (p) { return p.compra !== id; });
    c.desfeita = { em: texto(agora, 40), autor: texto(autor, 80) };
    reconstruirInativas(bloco);
    registrar(bloco, { id: "hd-" + id, em: agora, tipo: "xp", texto: "Desfez: " + descricaoDaCompra(blocoOriginal && blocoOriginal.proezas ? normalizar(blocoOriginal) : bloco, c) + ".", autor: autor });
    return { ok: true, bloco: bloco };
  }

  /* Na mescla de duas cópias (js/sync.js). As compras do servidor
     valem primeiro; as que só existem nesta aba (`local`) são refeitas
     depois delas, uma a uma: a que não vale mais (a proeza já foi
     trocada pela outra aba, o atributo já está em destaque, a proeza já
     existe, o requisito sumiu, o saldo não cobre) sai INTEIRA — com o
     que trouxe — e as que dependiam dela caem na mesma conta. Um
     "desfazer" desta aba que tiraria o requisito de uma compra do
     servidor é que volta atrás. As edições à mão ficam como estavam. */
  function validarMescla(mesclado, base, local, servidor) {
    var bloco = normalizar(mesclado);
    var avisos = [];
    var doServidor = {}, ordemServidor = [];
    lista(servidor && servidor.xp && servidor.xp.compras).forEach(function (c) { if (c && c.id) { doServidor[c.id] = c; ordemServidor.push(c.id); } });
    var soLocais = lista(local && local.xp && local.xp.compras).map(function (c) { return c.id; }).filter(function (id) { return !doServidor[id]; });
    var ehLocal = {}; soLocais.forEach(function (id) { ehLocal[id] = true; });
    var ordem = ordemServidor.concat(soLocais);
    function tirar(id, motivo) {
      bloco.proezas = bloco.proezas.filter(function (p) { return p.compra !== id; });
      bloco.xp.compras = bloco.xp.compras.filter(function (c) { return c.id !== id; });
      bloco.registro = bloco.registro.filter(function (h) { return h.id !== "h-" + id; });
      reconstruirInativas(bloco);
      avisos.push(motivo);
    }
    reconstruirInativas(bloco);
    /* O atributo que a pessoa viu ("Esperteza 3 → 4") é o que ela
       confirmou: se a outra aba já o subiu, a compra desta aba viraria
       "4 → 5" sem ninguém ter visto. Ela sai, e o aviso diz. */
    var daquiAntes = normalizar(local);
    function antesDaCompra(b, compras, id, atributo) {
      var fatia = [];
      for (var i = 0; i < compras.length; i++) { if (compras[i].id === id) break; fatia.push(compras[i]); }
      return atributosDaDefinicao(Object.assign({}, b, { xp: { lancamentos: [], compras: fatia } }))[atributo];
    }
    soLocais.forEach(function (id) {
      var c = bloco.xp.compras.filter(function (x) { return x.id === id; })[0];
      if (!c || !compraAtiva(c) || c.tipo !== "atributo") return;
      var naOrdem = ordem.map(function (k) { return bloco.xp.compras.filter(function (x) { return x.id === k; })[0]; }).filter(Boolean);
      var viu = antesDaCompra(daquiAntes, daquiAntes.xp.compras, id, c.atributo), agora = antesDaCompra(bloco, naOrdem, id, c.atributo);
      if (viu === agora) return;
      tirar(id, "A compra de " + M().rotuloAtributo(c.atributo) + " " + viu + " → " + (viu + 1) + " feita nesta aba não foi gravada: em outro aparelho, " + M().rotuloAtributo(c.atributo) + " já está em " + agora + ". O XP voltou ao saldo; confira a oferta nova na aba Experiência.");
    });
    for (var volta = 0; volta < 200; volta++) {
      var inval = comprasInvalidas(bloco, { ordem: ordem });
      var daqui = inval.filter(function (x) { return ehLocal[x.id]; })[0];
      if (daqui) { tirar(daqui.id, "Uma compra feita nesta aba não vale mais depois do que a outra aba gravou (" + (daqui.motivo || "conflito") + "): ela foi desfeita por inteiro."); continue; }
      if (inval.length) {
        /* Uma compra do servidor perdeu o requisito por um "desfazer"
           desta aba: o desfazer volta atrás. */
        var desfeitasAqui = bloco.xp.compras.filter(function (c) { return c.desfeita && doServidor[c.id] && !doServidor[c.id].desfeita; });
        if (!desfeitasAqui.length) break;
        desfeitasAqui.forEach(function (c) {
          delete c.desfeita;
          lista(servidor.proezas).forEach(function (p) { if (p.compra === c.id && !bloco.proezas.some(function (x) { return x.id === p.id; })) bloco.proezas.push(normalizarProeza(p, bloco.proezas.length)); });
        });
        reconstruirInativas(bloco);
        avisos.push("A outra aba usou uma compra que esta aba tinha desfeito: o desfazer foi cancelado.");
        continue;
      }
      if (saldoXP(bloco).saldo < 0) {
        var ultima = soLocais.slice().reverse().filter(function (id) { var c = bloco.xp.compras.filter(function (x) { return x.id === id; })[0]; return c && compraAtiva(c) && !dependentes(bloco, id).length; })[0];
        if (!ultima) break;
        var cu = bloco.xp.compras.filter(function (x) { return x.id === ultima; })[0];
        tirar(ultima, "Uma compra de " + cu.custo + " XP feita nesta aba não cabia mais no saldo (outra aba gastou antes) e foi desfeita.");
        continue;
      }
      break;
    }
    return { bloco: bloco, avisos: avisos };
  }
  /* Uma inclusão numa coleção que entra em conta: cabe? (motivo antes de
     gravar, nunca corte depois). */
  function tamanhoDaColecao(bloco, colecao) {
    if (colecao === "lancamentos" || colecao === "compras") return lista(bloco && bloco.xp && bloco.xp[colecao]).length;
    if (colecao === "encantamentos") return lista(bloco && bloco.magia && bloco.magia.encantamentos).length;
    if (colecao === "proezasHomebrew") return Object.keys(obj(bloco && bloco.proezasHomebrew)).length;
    return lista(bloco && bloco[colecao]).length;
  }
  function cabeMais(bloco, colecao, quantos) {
    var max = LIMITES[colecao];
    var atual = tamanhoDaColecao(bloco, colecao);
    if (!max || atual + Math.max(1, inteiro(quantos, 1)) <= max) return { ok: true, atual: atual, max: max || null };
    return { ok: false, atual: atual, max: max, motivo: "A ficha chegou ao limite de " + max + " " + NOMES_DE_COLECAO[colecao] + ": nada foi gravado." + (colecao === "lancamentos" ? " Junte os lançamentos antigos em um só (Experiência → Juntar lançamentos antigos): o saldo não muda." : " Remova o que não usa mais para abrir espaço.") };
  }
  /* Junta os `quantos` lançamentos mais antigos (não anulados) em um só,
     com a MESMA soma. Explícito (a pessoa pede) e registrado. */
  function consolidarLancamentos(blocoOriginal, quantos, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    if (!idValido(id)) return { ok: false, motivo: "Sem identidade." };
    if (bloco.xp.lancamentos.some(function (l) { return l.id === id; })) return { ok: true, repetida: true, bloco: bloco };
    var validos = bloco.xp.lancamentos.filter(function (l) { return !l.anulado; });
    var n = Math.min(validos.length, Math.max(2, inteiro(quantos, 100)));
    if (n < 2) return { ok: false, motivo: "Não há lançamentos para juntar." };
    var juntar = validos.slice(0, n), ids = {};
    juntar.forEach(function (l) { ids[l.id] = true; });
    var soma = juntar.reduce(function (s, l) { return s + Math.max(0, inteiro(l.valor)); }, 0);
    var antes = saldoXP(bloco).saldo;
    var pos = bloco.xp.lancamentos.indexOf(juntar[0]);
    bloco.xp.lancamentos = bloco.xp.lancamentos.filter(function (l) { return !ids[l.id]; });
    bloco.xp.lancamentos.splice(Math.max(0, pos), 0, { id: id, valor: soma, motivo: n + " lançamentos anteriores (" + (juntar[0].em || "?").slice(0, 10) + " a " + (juntar[n - 1].em || "?").slice(0, 10) + ")", autor: texto(autor, 80), em: texto(agora, 40), consolidado: n });
    if (saldoXP(bloco).saldo !== antes) return { ok: false, motivo: "A soma não bateu: nada foi mudado." };
    registrar(bloco, { id: "hc-" + id, em: agora, tipo: "xp", texto: "Juntou " + n + " lançamentos antigos em um (" + soma + " XP); o saldo continua " + antes + ".", autor: autor });
    return { ok: true, bloco: bloco, juntados: n, soma: soma };
  }
  /* Um objeto ou encantamento tirado em outro aparelho e editado aqui
     volta (a mescla não joga trabalho fora) — e a pessoa fica sabendo. */
  function voltaramPelaEdicao(bloco, base, servidor) {
    function idsDe(l) { var o = {}; lista(l).forEach(function (z) { if (z && z.id) o[z.id] = true; }); return o; }
    function achar(agora, antes, la, oQue) {
      var A = idsDe(antes), S = idsDe(la);
      return lista(agora).filter(function (z) { return A[z.id] && !S[z.id]; }).map(function (z) {
        return "“" + z.nome + "” tinha sido tirado em outro aparelho, mas foi mudado aqui: " + oQue + " voltou à ficha com a sua mudança. Se não era para ficar, tire de novo.";
      });
    }
    if (!servidor || !base) return [];
    return achar(bloco.equipamento, base.equipamento, servidor.equipamento, "o objeto")
      .concat(achar(bloco.magia.encantamentos, obj(base.magia).encantamentos, obj(servidor.magia).encantamentos, "o encantamento"));
  }
  /* Para o esquema da ficha (js/sync.js): mexe na ficha mesclada. */
  function validarMesclaDaFicha(fichaMesclada, base, local, servidor) {
    if (!fichaMesclada || !fichaMesclada.hda) return null;
    var r = validarMescla(fichaMesclada.hda, base && base.hda, local && local.hda, servidor && servidor.hda);
    /* As operações já aplicadas valem dos dois lados (js/sync.js mantém
       as do servidor; aqui entram as desta aba). */
    lista(local && local.hda && local.hda.operacoes).forEach(function (op) { marcarOperacao(r.bloco, op); });
    fichaMesclada.hda = r.bloco;
    return { avisos: r.avisos.concat(voltaramPelaEdicao(r.bloco, obj(base).hda, obj(servidor).hda)), reconferir: [] };
  }

  /* ------------------------------------------------------------------
     Histórico e operações
     ------------------------------------------------------------------ */
  /* O registro mecânico (só leitura): guarda os últimos MAX_REGISTRO. */
  function registrar(bloco, h) {
    var n = normalizarRegistro(h);
    if (!n) return;
    if (!Array.isArray(bloco.registro)) bloco.registro = [];
    if (n.id && bloco.registro.some(function (x) { return x.id === n.id; })) return;
    bloco.registro.push(n);
    if (bloco.registro.length > MAX_REGISTRO) bloco.registro = bloco.registro.slice(-MAX_REGISTRO);
  }
  function jaAplicou(bloco, opId) { return lista(bloco && bloco.operacoes).indexOf(opId) >= 0; }
  function marcarOperacao(bloco, opId) {
    if (!opId || jaAplicou(bloco, opId)) return;
    bloco.operacoes.push(opId);
    if (bloco.operacoes.length > MAX_OPERACOES) bloco.operacoes = bloco.operacoes.slice(-MAX_OPERACOES);
  }

  /* Resumo para cartões, listas e a mesa. */
  function resumo(bloco) {
    var b = normalizar(bloco), d = derivados(b);
    return {
      tipo: b.tipo, conceito: b.conceito, tamanho: d.tamanho,
      destaque: d.destaque.map(function (a) { return { atributo: a, valor: d.atributos[a] }; }),
      saude: d.saude, ph: b.estado.ph, xp: d.xp.saldo,
      estados: b.estado.estados.map(function (e) { return { chave: e.chave, parametro: e.parametro, duracao: M().rotuloDaDuracao(e.duracao) }; }),
      proezas: proezasAtivas(b).map(function (p) { var x = defProeza(b, p.chave); return x ? x.nome : p.chave; }),
      mago: d.magia.mago, escola: b.magia.escola, criacaoConcluida: b.criacao.concluida, foraDeCombate: d.foraDeCombate,
    };
  }

  global.RAMAHdA = {
    VERSAO: VERSAO,
    fichaVazia: fichaVazia, estadoVazio: estadoVazio, normalizar: normalizar, normalizarEstado: normalizarEstado,
    normalizarItem: normalizarItem, normalizarProeza: normalizarProeza, normalizarEstadoAtivo: normalizarEstadoAtivo, normalizarEncantamento: normalizarEncantamento,
    defProeza: defProeza, proezasAtivas: proezasAtivas, temProeza: temProeza,
    atributosDaDefinicao: atributosDaDefinicao, atributosEfetivos: atributosEfetivos, emDestaque: emDestaque,
    formasAtivas: formasAtivas, tamanhoAtual: tamanhoAtual, capacidade: capacidade, capacidadeDeEstados: capacidadeDeEstados,
    saldoXP: saldoXP, espacos: espacos, efeitosAtivos: efeitosAtivos, efeitosDoItem: efeitosDoItem, proezaDoItem: proezaDoItem, lugarDoItem: lugarDoItem, porItem: porItem, protecoes: protecoes,
    atributosPossiveis: atributosPossiveis, prepararTeste: prepararTeste, derivados: derivados, acrescentarProeza: acrescentarProeza,
    validarCriacao: validarCriacao, objetosIniciais: objetosIniciais, concluirCriacao: concluirCriacao, impactoDeAtributo: impactoDeAtributo,
    ofertaDeCompra: ofertaDeCompra, comprar: comprar, desfazerCompra: desfazerCompra, dependentes: dependentes, validarMescla: validarMescla, validarMesclaDaFicha: validarMesclaDaFicha,
    comprasInvalidas: comprasInvalidas, descricaoDaCompra: descricaoDaCompra, reconstruirInativas: reconstruirInativas,
    LIMITES: LIMITES, LIMITES_TEXTO: LIMITES_TEXTO, cabeMais: cabeMais, consolidarLancamentos: consolidarLancamentos,
    APLICACAO_POR_TIPO: APLICACAO_POR_TIPO, aplicacaoDoEfeito: aplicacaoDoEfeito, auditoriaDeProezas: auditoriaDeProezas,
    aplicarRascunhoDeCriacao: aplicarRascunhoDeCriacao, CAMPOS_DA_CRIACAO: CAMPOS_DA_CRIACAO,
    normalizarEfeitoHomebrew: normalizarEfeitoHomebrew, normalizarProezaHomebrew: normalizarProezaHomebrew, normalizarEstadoHomebrew: normalizarEstadoHomebrew, registrarEstadoHomebrew: registrarEstadoHomebrew,
    blocoDoModelo: blocoDoModelo, saudeDoModelo: saudeDoModelo,
    normalizarAcaoHomebrew: normalizarAcaoHomebrew, normalizarDefeitoHomebrew: normalizarDefeitoHomebrew, itemHomebrew: itemHomebrew, normalizarCriaturaHomebrew: normalizarCriaturaHomebrew,
    registrar: registrar, jaAplicou: jaAplicou, marcarOperacao: marcarOperacao, resumo: resumo, resumoParaMesa: resumo, copiar: copiar,
  };
})(typeof window !== "undefined" ? window : globalThis);
