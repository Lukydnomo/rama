/* =====================================================================
   R.A.M.A. — progressão personalizada da ficha Universal (schema 41)
   ---------------------------------------------------------------------
   Um módulo opcional. A ficha que não o liga continua exatamente como
   era; desligar a aba depois só esconde — nada é apagado nem reaplicado.

   O bloco `ficha.progressao` tem duas metades que nunca se misturam:

     modelo   a DEFINIÇÃO (reutilizável entre fichas e no Homebrew):
              eixos, contadores, etapas, repetições, melhorias, ganhos,
              escolhas e descrições. Nada nele diz onde o personagem está.
     estado   o PERSONAGEM: os lançamentos dos contadores e o registro
              das aquisições (cada etapa alcançada, cada compra), com o
              que cada ganho escreveu na ficha.

   Nada aqui pressupõe níveis de 1 a 20, porcentagens, treinamento ou um
   sistema oficial: os nomes, os passos, os limites e os textos são da
   pessoa.

   OS GANHOS ESCREVEM NA FICHA. Um +5 no máximo de Energia vai para o
   campo do recurso, e a aquisição guarda exatamente o que escreveu (o
   delta, o valor anterior de uma substituição, o id do que foi
   concedido). Assim todo consumidor que já existe — testes, ataques,
   fórmulas, exportação — enxerga o valor sem saber que existe
   progressão, e desfazer volta só a parte que a aquisição colocou:
   ajustes à mão e outros ganhos ficam onde estão.

   IDEMPOTÊNCIA. A aquisição tem identidade calculada (o eixo, o patamar
   e a vez; a melhoria e o número da compra). Confirmar de novo, repetir
   um envio, recarregar ou sincronizar duas abas não cria uma segunda:
   a lista casa por id na mescla (js/sync.js) e o motor recusa repetir
   o que já está registrado. Os contadores não são guardados — são a
   conta do valor inicial, dos lançamentos e dos custos das aquisições
   ativas. Uma compra cobra uma vez porque o custo mora nela.

   PRÉVIA NÃO MEXE. planejar*() e validar() não concedem, não gastam e
   não sorteiam. O sorteio de um ganho com dado acontece na confirmação,
   e o resultado fica gravado: retomar ou desfazer não rola de novo.

   SEM EFEITO PARCIAL. A confirmação trabalha numa cópia da ficha e só
   devolve o resultado se todos os ganhos estruturados passarem; um
   alvo que sumiu, uma fórmula inválida ou um requisito incompleto
   viram um impedimento com frase de gente, e a ficha não muda.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var D = global.RAMADados;
  function T() { return global.RAMATestes; }
  function H() { return global.RAMAHabilidades; }

  var VERSAO = 1;
  var MAX = {
    eixos: 12, contadores: 12, etapas: 200, repeticoes: 40, melhorias: 200, ganhos: 40,
    alternativas: 20, opcoes: 30, rotulos: 200, aquisicoes: 3000, lancamentos: 3000,
    revisoes: 40, itensRequisito: 12, niveisRequisito: 3, texto: 8000, futuras: 12,
  };

  /* =================================================================
     UTILIDADES
     ================================================================= */

  function lista(x) { return Array.isArray(x) ? x : []; }
  function obj(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : {}; }
  function txt(v, limite) { return U.aparar(v, limite || 80); }
  /* Descrição: parágrafos preservados (só as pontas são aparadas). */
  function longo(v, limite) {
    var t = v === undefined || v === null ? "" : String(v).replace(/\r\n?/g, "\n");
    t = t.replace(/^\s+|\s+$/g, "");
    return t.slice(0, limite || MAX.texto);
  }
  function arred(n) { return Math.round(n * 100) / 100; }
  function num(v, padrao) {
    if (v === null || v === undefined || v === "") return padrao === undefined ? 0 : padrao;
    var n = U.numero(v, NaN);
    if (!Number.isFinite(n)) return padrao === undefined ? 0 : padrao;
    return arred(Math.max(-999999, Math.min(999999, n)));
  }
  function numOuNulo(v) { return v === null || v === undefined || v === "" ? null : num(v, null); }
  function porId(l, id) { return U.porId(lista(l), id); }
  function copia(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function sigla(v) { return U.aparar(v, 8).toUpperCase().replace(/[^A-Z0-9_À-ÖØ-Þ]/g, ""); }
  function chave(v) { return U.chaveDeBusca(v); }
  function agora(ctx) { return (ctx && ctx.em) || U.agoraISO(); }
  function autor(ctx) { return txt(ctx && ctx.autor, 80); }
  function idNovo() { return U.uuid(); }

  /* Identidade estável de uma aquisição ou do que ela concede: a mesma
     entrada dá o mesmo id em qualquer aba. FNV-1a, duas passadas. */
  function hash(s) {
    var a = 0x811c9dc5, b = 0x01000193 ^ 0x5bd1e995;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a ^= c; a = Math.imul(a, 0x01000193) >>> 0;
      b ^= c + i; b = Math.imul(b, 0x5bd1e995) >>> 0;
    }
    return (a.toString(36) + b.toString(36));
  }

  /* =================================================================
     ALVOS — o que um ganho pode mudar
     -----------------------------------------------------------------
     { tipo, id, parte, chave, periciaId }
     `id` é o vínculo dentro da ficha (renomear não rompe). `chave` é o
     nome ou a sigla, só para religar o modelo noutra ficha — sempre
     mostrado na prévia, nunca em silêncio.
     ================================================================= */

  var OPERACOES = {
    somar: "Aumentar em",
    definir: "Substituir por",
    conceder: "Conceder",
    recuperar: "Recuperar até o máximo",
  };

  var DEFESA_FIXA = { dt: "DT", esquiva: "Esquiva", bloqueio: "Bloqueio", resistencia: "Resistência" };

  var ALVOS = {
    atributo: { rotulo: "Atributo", partes: { valor: { rotulo: "valor", ops: ["somar", "definir"] }, componente: { rotulo: "componente de teste", ops: ["conceder"] } } },
    status: { rotulo: "Recurso", partes: { maximo: { rotulo: "máximo", ops: ["somar", "definir"] }, atual: { rotulo: "atual", ops: ["somar", "definir", "recuperar"] } } },
    defesa: { rotulo: "Defesa", partes: { valor: { rotulo: "valor", ops: ["somar", "definir"] } } },
    pericia: { rotulo: "Perícia", partes: {
      bonus: { rotulo: "bônus", ops: ["somar", "definir"] },
      dado: { rotulo: "dado extra", ops: ["conceder"] },
      componente: { rotulo: "componente de teste", ops: ["conceder"] },
      subpericia: { rotulo: "subperícia nova", ops: ["conceder"] },
    } },
    novaPericia: { rotulo: "Perícia nova", semId: true, partes: { pericia: { rotulo: "perícia", ops: ["conceder"] } } },
    habilidade: { rotulo: "Habilidade nova", semId: true, partes: { nova: { rotulo: "habilidade", ops: ["conceder"] } } },
    custom: { rotulo: "Campo personalizado", partes: {
      valor: { rotulo: "valor", ops: ["somar", "definir"] },
      maximo: { rotulo: "máximo", ops: ["somar", "definir"] },
      marcado: { rotulo: "marcador", ops: ["definir"] },
    } },
    campo: { rotulo: "Campo auxiliar dos testes", partes: { valor: { rotulo: "valor", ops: ["somar", "definir"] } } },
    contador: { rotulo: "Contador da progressão", partes: { valor: { rotulo: "valor", ops: ["somar"] } } },
  };

  function normalizarAlvo(a) {
    var b = obj(a);
    var tipo = ALVOS[b.tipo] ? b.tipo : "";
    if (!tipo) return { tipo: "", id: "", parte: "" };
    var partes = ALVOS[tipo].partes;
    var parte = partes[b.parte] ? b.parte : Object.keys(partes)[0];
    var s = { tipo: tipo, id: ALVOS[tipo].semId ? "" : txt(b.id, 80), parte: parte };
    var k = txt(b.chave, 80);
    if (k) s.chave = k;
    if (tipo === "campo" && b.periciaId) s.periciaId = txt(b.periciaId, 80);
    return s;
  }

  function normalizarConcessao(c) {
    var b = obj(c);
    var s = {};
    var nome = txt(b.nome, 120); if (nome) s.nome = nome;
    var texto = longo(b.texto, 8000); if (texto) s.texto = texto;
    if (b.atributoId) s.atributoId = txt(b.atributoId, 80);
    var chaveAt = txt(b.atributoChave, 40); if (chaveAt) s.atributoChave = chaveAt;
    var dado = D.normalizar(b.dado); if (dado) s.dado = dado;
    if (b.valor !== undefined && b.valor !== null && b.valor !== "") s.valor = txt(b.valor, 12);
    if (b.bonus !== undefined) s.bonus = num(b.bonus, 0);
    return s;
  }

  /* =================================================================
     REQUISITOS — a mesma forma das condições dos testes ({ op, itens }
     com até três níveis), com as fontes da progressão
     ================================================================= */

  var FONTES = [
    { valor: "eixo", rotulo: "Eixo da progressão", tipo: "numero" },
    { valor: "contador", rotulo: "Contador da progressão", tipo: "numero" },
    { valor: "aquisicao", rotulo: "Etapa ou melhoria já obtida", tipo: "marcador" },
    { valor: "atributo", rotulo: "Valor de um atributo", tipo: "numero" },
    { valor: "status", rotulo: "Máximo de um recurso", tipo: "numero" },
    { valor: "pericia", rotulo: "Bônus de uma perícia", tipo: "numero" },
    { valor: "custom", rotulo: "Campo personalizado", tipo: "custom" },
    { valor: "campo", rotulo: "Campo auxiliar dos testes", tipo: "campo" },
  ];
  var NUMERICAS = [["maiorIgual", "é pelo menos"], ["maior", "é maior que"], ["igual", "é igual a"], ["diferente", "é diferente de"], ["menorIgual", "é no máximo"], ["menor", "é menor que"]];
  var MARCADOR = [["ativo", "foi obtida"], ["inativo", "não foi obtida"]];

  function fonteDe(v) { return FONTES.filter(function (f) { return f.valor === v; })[0] || null; }

  function normalizarRequisito(c, nivel) {
    if (!c || typeof c !== "object") return null;
    if (Array.isArray(c.itens)) {
      if ((nivel || 0) >= MAX.niveisRequisito) return null;
      return { op: c.op === "ou" ? "ou" : "e", itens: c.itens.map(function (x) { return normalizarRequisito(x, (nivel || 0) + 1); }).filter(Boolean).slice(0, MAX.itensRequisito) };
    }
    if (!fonteDe(c.fonte)) return null;
    var s = { fonte: c.fonte, alvo: txt(c.alvo, 80), cmp: txt(c.cmp, 20) };
    var k = txt(c.chave, 80); if (k) s.chave = k;
    if (typeof c.valor === "number" && Number.isFinite(c.valor)) s.valor = c.valor;
    else if (c.valor !== undefined && c.valor !== null && typeof c.valor !== "object") s.valor = txt(c.valor, 200);
    return s;
  }
  /* Grupo vazio = sem requisito. */
  function requisitoOuNulo(c) {
    var r = normalizarRequisito(c, 0);
    if (!r) return null;
    if (Array.isArray(r.itens) && !r.itens.length) return null;
    if (!Array.isArray(r.itens)) r = { op: "e", itens: [r] };
    return r;
  }

  /* =================================================================
     NORMALIZAÇÃO DO MODELO
     ================================================================= */

  var TIPOS_DE_GANHO = ["fixo", "escolha", "distribuicao", "texto"];

  function normalizarGanho(g, nivel) {
    if (!g || typeof g !== "object") return null;
    var tipo = TIPOS_DE_GANHO.indexOf(g.tipo) >= 0 ? g.tipo : "fixo";
    if (nivel > 0 && (tipo === "escolha" || tipo === "distribuicao")) tipo = "fixo";
    var s = { id: txt(g.id, 80) || idNovo(), tipo: tipo };
    var nome = txt(g.nome, 120); if (nome) s.nome = nome;
    var descricao = longo(g.descricao, 4000); if (descricao) s.descricao = descricao;
    if (g.manual === true) s.manual = true;
    if (tipo === "fixo") {
      s.alvo = normalizarAlvo(g.alvo);
      var ops = s.alvo.tipo ? ALVOS[s.alvo.tipo].partes[s.alvo.parte].ops : [];
      s.operacao = ops.indexOf(g.operacao) >= 0 ? g.operacao : (ops[0] || "somar");
      s.valor = D.guardarFormula(g.valor === undefined || g.valor === null ? "" : String(g.valor));
      var conc = normalizarConcessao(g.concessao);
      if (Object.keys(conc).length) s.concessao = conc;
    } else if (tipo === "escolha") {
      s.alternativas = lista(g.alternativas).map(function (a) {
        if (!a || typeof a !== "object") return null;
        var alt = { id: txt(a.id, 80) || idNovo(), nome: txt(a.nome, 120) || "Alternativa" };
        var d = longo(a.descricao, 4000); if (d) alt.descricao = d;
        alt.ganhos = lista(a.ganhos).map(function (x) { return normalizarGanho(x, 1); }).filter(Boolean).slice(0, MAX.ganhos);
        return alt;
      }).filter(Boolean).slice(0, MAX.alternativas);
      s.quantidade = Math.max(1, Math.min(Math.max(1, s.alternativas.length), U.inteiro(g.quantidade, 1)));
    } else if (tipo === "distribuicao") {
      s.pontos = Math.max(1, Math.min(999, U.inteiro(g.pontos, 1)));
      s.opcoes = lista(g.opcoes).map(function (o) {
        if (!o || typeof o !== "object") return null;
        var op = { id: txt(o.id, 80) || idNovo(), alvo: normalizarAlvo(o.alvo), custo: Math.max(1, Math.min(999, U.inteiro(o.custo, 1))), valor: D.guardarFormula(o.valor === undefined || o.valor === null || o.valor === "" ? "1" : String(o.valor)) };
        var n = txt(o.nome, 80); if (n) op.nome = n;
        var mx = numOuNulo(o.maximo); if (mx !== null && mx >= 1) op.maximo = Math.floor(mx);
        return op;
      }).filter(Boolean).slice(0, MAX.opcoes);
    }
    return s;
  }
  function normalizarGanhos(l) { return lista(l).map(function (g) { return normalizarGanho(g, 0); }).filter(Boolean).slice(0, MAX.ganhos); }

  function normalizarEtapa(e) {
    if (!e || typeof e !== "object") return null;
    var s = { id: txt(e.id, 80) || idNovo(), valor: num(e.valor, 0) };
    var nome = txt(e.nome, 120); if (nome) s.nome = nome;
    var d = longo(e.descricao, MAX.texto); if (d) s.descricao = d;
    if (e.manual === true) s.manual = true;
    var lim = numOuNulo(e.limiar); if (lim !== null) s.limiar = Math.max(0, lim);
    var req = requisitoOuNulo(e.requisitos); if (req) s.requisitos = req;
    s.ganhos = normalizarGanhos(e.ganhos);
    return s;
  }

  function normalizarRepeticao(r) {
    if (!r || typeof r !== "object") return null;
    var s = { id: txt(r.id, 80) || idNovo(), inicio: num(r.inicio, 1), cada: Math.max(0.01, num(r.cada, 1)) };
    var fim = numOuNulo(r.fim); if (fim !== null) s.fim = fim;
    var nome = txt(r.nome, 120); if (nome) s.nome = nome;
    var d = longo(r.descricao, MAX.texto); if (d) s.descricao = d;
    if (r.manual === true) s.manual = true;
    s.ganhos = normalizarGanhos(r.ganhos);
    return s;
  }

  function normalizarEixo(e) {
    if (!e || typeof e !== "object") return null;
    var nome = txt(e.nome, 60) || "Eixo";
    var av = obj(e.avanco);
    var s = {
      id: txt(e.id, 80) || idNovo(), nome: nome, sigla: sigla(e.sigla) || sigla(nome.slice(0, 3)) || "EIXO",
      inicial: num(e.inicial, 0), passo: Math.max(0.01, num(e.passo, 1)),
      maximo: numOuNulo(e.maximo),
      avanco: { manual: av.manual === true, contadorId: txt(av.contadorId, 80), limiarInicial: Math.max(0, num(av.limiarInicial, 0)), limiarPasso: Math.max(0, num(av.limiarPasso, 0)) },
    };
    var d = longo(e.descricao, MAX.texto); if (d) s.descricao = d;
    var un = txt(e.unidade, 12); if (un) s.unidade = un;
    var rot = lista(e.rotulos).map(function (r) {
      if (!r || typeof r !== "object") return null;
      var t = txt(r.texto, 60);
      return t ? { id: txt(r.id, 80) || idNovo(), valor: num(r.valor, 0), texto: t } : null;
    }).filter(Boolean).slice(0, MAX.rotulos);
    if (rot.length) s.rotulos = rot;
    s.etapas = lista(e.etapas).map(normalizarEtapa).filter(Boolean).slice(0, MAX.etapas).sort(function (a, b) { return a.valor - b.valor; });
    s.repeticoes = lista(e.repeticoes).map(normalizarRepeticao).filter(Boolean).slice(0, MAX.repeticoes);
    return s;
  }

  function normalizarContador(c) {
    if (!c || typeof c !== "object") return null;
    var nome = txt(c.nome, 60) || "Contador";
    var s = { id: txt(c.id, 80) || idNovo(), nome: nome, sigla: sigla(c.sigla) || sigla(nome.slice(0, 3)) || "CONT", inicial: num(c.inicial, 0), modo: c.modo === "saldo" ? "saldo" : "acumulado" };
    var d = longo(c.descricao, MAX.texto); if (d) s.descricao = d;
    var un = txt(c.unidade, 12); if (un) s.unidade = un;
    return s;
  }

  function normalizarMelhoria(m) {
    if (!m || typeof m !== "object") return null;
    var s = { id: txt(m.id, 80) || idNovo(), nome: txt(m.nome, 120) || "Melhoria", custo: Math.max(0, num(m.custo, 0)), contadorId: txt(m.contadorId, 80) };
    var d = longo(m.descricao, MAX.texto); if (d) s.descricao = d;
    if (m.manual === true) s.manual = true;
    var lim = numOuNulo(m.limite); if (lim !== null && lim >= 1) s.limite = Math.floor(lim);
    var req = requisitoOuNulo(m.requisitos); if (req) s.requisitos = req;
    s.ganhos = normalizarGanhos(m.ganhos);
    return s;
  }

  function normalizarModelo(bruto) {
    if (!bruto || typeof bruto !== "object") return null;
    var m = {
      id: txt(bruto.id, 80) || idNovo(),
      nome: txt(bruto.nome, 80) || "Progressão",
      rev: Math.max(1, U.inteiro(bruto.rev, 1)),
    };
    var d = longo(bruto.descricao, MAX.texto); if (d) m.descricao = d;
    if (bruto.manual === true) m.manual = true;
    var f = obj(bruto.fonte);
    if (f.homebrewId) m.fonte = { homebrewId: txt(f.homebrewId, 80), rev: Math.max(0, U.inteiro(f.rev, 0)), nome: txt(f.nome, 80) };
    m.eixos = lista(bruto.eixos).map(normalizarEixo).filter(Boolean).slice(0, MAX.eixos);
    m.contadores = lista(bruto.contadores).map(normalizarContador).filter(Boolean).slice(0, MAX.contadores);
    m.melhorias = lista(bruto.melhorias).map(normalizarMelhoria).filter(Boolean).slice(0, MAX.melhorias);
    return m;
  }

  /* =================================================================
     NORMALIZAÇÃO DO ESTADO
     ================================================================= */

  var ESTADOS_DE_GANHO = ["aplicado", "pendente", "concluida", "manual", "incorporado"];

  function normalizarEfeito(e) {
    if (!e || typeof e !== "object") return null;
    var s = { alvo: normalizarAlvo(e.alvo), operacao: OPERACOES[e.operacao] ? e.operacao : "somar" };
    if (typeof e.delta === "number" && Number.isFinite(e.delta)) s.delta = arred(e.delta);
    /* o número que a soma deixou (desfazer reconhece se uma edição à mão
       veio entre ela e uma substituição posterior) */
    if (typeof e.resultado === "number" && Number.isFinite(e.resultado)) s.resultado = arred(e.resultado);
    if (e.anterior !== undefined) s.anterior = copia(e.anterior);
    if (e.novo !== undefined) s.novo = copia(e.novo);
    if (e.valor !== undefined) s.valor = typeof e.valor === "number" ? e.valor : txt(e.valor, 200);
    var cr = obj(e.criado);
    if (cr.id) s.criado = { tipo: txt(cr.tipo, 20), id: txt(cr.id, 80), donoId: txt(cr.donoId, 80), nome: txt(cr.nome, 120) };
    var r = obj(e.rolagem);
    if (r.formula) s.rolagem = { formula: txt(r.formula, 200), total: num(r.total, 0), detalhe: txt(r.detalhe, 400), rolagens: lista(r.rolagens).filter(function (x) { return typeof x === "number"; }).slice(0, 100) };
    var nota = txt(e.nota, 200); if (nota) s.nota = nota;
    /* um total foi digitado no número depois deste efeito (marcarTotal) */
    if (e.absorvido === true) s.absorvido = true;
    return s;
  }

  function normalizarGanhoAplicado(g) {
    if (!g || typeof g !== "object") return null;
    var s = { ref: txt(g.ref, 200), tipo: TIPOS_DE_GANHO.indexOf(g.tipo) >= 0 ? g.tipo : "fixo", estado: ESTADOS_DE_GANHO.indexOf(g.estado) >= 0 ? g.estado : "aplicado" };
    var n = txt(g.nome, 120); if (n) s.nome = n;
    var o = txt(g.origem, 120); if (o) s.origem = o;
    var r = txt(g.resumo, 300); if (r) s.resumo = r;
    if (Array.isArray(g.escolhidas)) s.escolhidas = g.escolhidas.map(function (x) { return txt(x, 80); }).filter(Boolean).slice(0, MAX.alternativas);
    if (g.distribuicao && typeof g.distribuicao === "object") {
      s.distribuicao = {};
      Object.keys(g.distribuicao).slice(0, MAX.opcoes).forEach(function (k) { var v = U.inteiro(g.distribuicao[k], 0); if (v > 0) s.distribuicao[txt(k, 80)] = v; });
    }
    s.efeitos = lista(g.efeitos).map(normalizarEfeito).filter(Boolean).slice(0, 200);
    return s;
  }

  function normalizarAquisicao(a) {
    if (!a || typeof a !== "object" || !a.id) return null;
    var tipo = a.tipo === "compra" ? "compra" : "etapa";
    var s = { id: txt(a.id, 80), tipo: tipo, nome: txt(a.nome, 160) || (tipo === "compra" ? "Compra" : "Etapa") };
    if (tipo === "etapa") { s.eixoId = txt(a.eixoId, 80); s.valor = num(a.valor, 0); s.geracao = Math.max(1, U.inteiro(a.geracao, 1)); }
    else { s.melhoriaId = txt(a.melhoriaId, 80); s.vez = Math.max(1, U.inteiro(a.vez, 1)); }
    var c = obj(a.custo);
    if (c.contadorId && num(c.valor, 0) > 0) s.custo = { contadorId: txt(c.contadorId, 80), valor: num(c.valor, 0) };
    s.modo = ["aplicado", "incorporado", "texto"].indexOf(a.modo) >= 0 ? a.modo : "aplicado";
    s.motivo = ["contador", "requisitos", "manual", "compra", "adocao"].indexOf(a.motivo) >= 0 ? a.motivo : (tipo === "compra" ? "compra" : "manual");
    s.ganhos = lista(a.ganhos).map(normalizarGanhoAplicado).filter(Boolean).slice(0, 400);
    s.autor = txt(a.autor, 80);
    s.em = txt(a.em, 40);
    s.modeloRev = Math.max(0, U.inteiro(a.modeloRev, 0));
    /* o que a pessoa autorizou (a digital do passo na confirmação): a
       mescla entre abas confere de novo contra o modelo do servidor */
    var dg = txt(a.digital, 40); if (dg) s.digital = dg;
    var dd = txt(a.digitalDef, 40); if (dd) s.digitalDef = dd;
    s.ativa = a.ativa !== false;
    var df = obj(a.desfeita);
    if (!s.ativa) s.desfeita = { autor: txt(df.autor, 80), em: txt(df.em, 40), motivo: txt(df.motivo, 300) };
    var rv = lista(a.revisoes).map(function (r) {
      if (!r || typeof r !== "object") return null;
      return { em: txt(r.em, 40), autor: txt(r.autor, 80), ref: txt(r.ref, 200), motivo: txt(r.motivo, 300), antes: normalizarGanhoAplicado(r.antes) };
    }).filter(Boolean).slice(-MAX.revisoes);
    if (rv.length) s.revisoes = rv;
    return s;
  }

  function normalizarLancamento(l) {
    if (!l || typeof l !== "object" || !l.id || !l.contadorId) return null;
    var v = num(l.valor, 0);
    if (!v) return null;
    var s = { id: txt(l.id, 80), contadorId: txt(l.contadorId, 80), valor: v, motivo: txt(l.motivo, 200), autor: txt(l.autor, 80), em: txt(l.em, 40) };
    /* O estorno aponta para o lançamento que desfaz pelo id — o vínculo
       que atravessa a exportação (o id é trocado dos dois lados). */
    var de = txt(l.estornoDe, 80); if (de && de !== s.id) s.estornoDe = de;
    return s;
  }

  /* Estorno anterior ao vínculo: o id dele é "est-" + hash(id do
     original). Onde a conta fecha, o vínculo é gravado; onde não fecha
     (uma cópia antiga que trocou os ids), fica sem vínculo — e a tela
     avisa, sem adivinhar pelo motivo nem pelo valor. */
  function vincularEstornosAntigos(lancs) {
    var porHash = null;
    lancs.forEach(function (l) {
      if (l.estornoDe || !/^est-/.test(l.id)) return;
      if (!porHash) { porHash = {}; lancs.forEach(function (o) { porHash["est-" + hash(o.id)] = o.id; }); }
      var orig = porHash[l.id];
      if (orig && orig !== l.id) l.estornoDe = orig;
    });
    return lancs;
  }

  function estadoVazio(modelo) {
    return { modeloId: modelo ? modelo.id : "", lancamentos: [], aquisicoes: [] };
  }

  function normalizarEstado(bruto, modelo) {
    var b = obj(bruto);
    var s = {
      modeloId: txt(b.modeloId, 80) || (modelo ? modelo.id : ""),
      lancamentos: vincularEstornosAntigos(lista(b.lancamentos).map(normalizarLancamento).filter(Boolean).slice(-MAX.lancamentos)),
      aquisicoes: lista(b.aquisicoes).map(normalizarAquisicao).filter(Boolean).slice(-MAX.aquisicoes),
    };
    /* A última adoção confirmada: reenviar a mesma não aplica de novo. */
    var ad = obj(b.adocao);
    if (ad.id) s.adocao = { id: txt(ad.id, 80), em: txt(ad.em, 40), autor: txt(ad.autor, 80) };
    /* O histórico de um modelo trocado continua consultável. */
    var arq = lista(b.arquivados).map(function (x) {
      if (!x || typeof x !== "object") return null;
      return { id: txt(x.id, 80) || idNovo(), modeloNome: txt(x.modeloNome, 80), em: txt(x.em, 40), autor: txt(x.autor, 80),
        lancamentos: lista(x.lancamentos).map(normalizarLancamento).filter(Boolean), aquisicoes: lista(x.aquisicoes).map(normalizarAquisicao).filter(Boolean) };
    }).filter(Boolean).slice(-10);
    if (arq.length) s.arquivados = arq;
    return s;
  }

  /* O bloco inteiro. Ausente continua ausente: a ficha sem progressão
     não ganha campo nenhum. */
  function normalizarBloco(bruto) {
    if (!bruto || typeof bruto !== "object") return null;
    var modelo = normalizarModelo(bruto.modelo);
    var estado = normalizarEstado(bruto.estado, modelo);
    if (!modelo && !estado.aquisicoes.length && !estado.lancamentos.length && !estado.arquivados) return null;
    return { versao: VERSAO, modelo: modelo, estado: estado };
  }

  /* =================================================================
     CONSULTAS
     ================================================================= */

  function bloco(ficha) { return ficha && ficha.progressao && typeof ficha.progressao === "object" ? ficha.progressao : null; }
  function modeloDe(ficha) { var b = bloco(ficha); return b ? b.modelo : null; }
  function estadoDe(ficha) { var b = bloco(ficha); return b ? b.estado : null; }
  function aquisicoes(ficha) { var e = estadoDe(ficha); return e ? lista(e.aquisicoes) : []; }
  function ativas(ficha) { return aquisicoes(ficha).filter(function (a) { return a.ativa !== false; }); }

  function eixoDe(m, id) { return m ? porId(m.eixos, id) : null; }
  function contadorDe(m, id) { return m ? porId(m.contadores, id) : null; }
  function melhoriaDe(m, id) { return m ? porId(m.melhorias, id) : null; }

  function valorDoEixo(ficha, id, projecao) {
    if (projecao && projecao.eixos && projecao.eixos[id] !== undefined) return projecao.eixos[id];
    var e = eixoDe(modeloDe(ficha), id);
    if (!e) return null;
    var v = e.inicial;
    ativas(ficha).forEach(function (a) { if (a.tipo === "etapa" && a.eixoId === id && a.valor > v) v = a.valor; });
    return v;
  }

  function valorDoContador(ficha, id, projecao) {
    var c = contadorDe(modeloDe(ficha), id);
    if (!c) return null;
    var v = c.inicial;
    lista(estadoDe(ficha).lancamentos).forEach(function (l) { if (l.contadorId === id) v += l.valor; });
    ativas(ficha).forEach(function (a) {
      if (c.modo === "saldo" && a.custo && a.custo.contadorId === id) v -= a.custo.valor;
      a.ganhos.forEach(function (g) { g.efeitos.forEach(function (e) { if (e.alvo.tipo === "contador" && e.alvo.id === id && typeof e.delta === "number") v += e.delta; }); });
    });
    if (projecao && projecao.gasto && projecao.gasto[id]) v -= projecao.gasto[id];
    return arred(v);
  }

  /* Os eixos e contadores como referências de fórmula (@NIV, @XP) e de
     condição de teste. Um atributo de mesma sigla vem antes — quem
     resolve é RAMATestes, que só pergunta aqui se não achou atributo. */
  function referencias(ficha) {
    var m = modeloDe(ficha);
    if (!m) return [];
    return m.eixos.map(function (e) { return { tipo: "eixo", id: e.id, sigla: e.sigla, nome: e.nome, valor: valorDoEixo(ficha, e.id) }; })
      .concat(m.contadores.map(function (c) { return { tipo: "contador", id: c.id, sigla: c.sigla, nome: c.nome, valor: valorDoContador(ficha, c.id) }; }));
  }
  function valorDeReferencia(ficha, nome) {
    var alvo = chave(nome);
    if (!alvo) return undefined;
    var r = referencias(ficha);
    var achado = r.filter(function (x) { return chave(x.sigla) === alvo; })[0] || r.filter(function (x) { return chave(x.nome) === alvo; })[0];
    return achado ? achado.valor : undefined;
  }
  function valorPorId(ficha, id) {
    var m = modeloDe(ficha);
    if (!m) return undefined;
    if (eixoDe(m, id)) return valorDoEixo(ficha, id);
    if (contadorDe(m, id)) return valorDoContador(ficha, id);
    return undefined;
  }

  function rotuloDoValor(eixo, v) {
    if (!eixo) return String(v);
    var r = lista(eixo.rotulos).filter(function (x) { return Math.abs(x.valor - v) < 0.005; })[0];
    if (r) return r.texto;
    return String(v).replace(".", ",") + (eixo.unidade ? (eixo.unidade.length > 2 ? " " : "") + eixo.unidade : "");
  }
  function rotuloDoContador(c, v) { return String(v).replace(".", ",") + (c && c.unidade ? " " + c.unidade : ""); }

  /* As posições de um eixo: inicial + k·passo, até o máximo. */
  function indiceDaPosicao(eixo, v) { return Math.round((v - eixo.inicial) / eixo.passo); }
  function naGrade(eixo, v) { return Math.abs(eixo.inicial + indiceDaPosicao(eixo, v) * eixo.passo - v) < 0.005; }
  function proximaPosicao(eixo, v) {
    var p = arred(v + eixo.passo);
    if (eixo.maximo !== null && p > eixo.maximo + 0.0001) return null;
    return p;
  }
  function etapaNa(eixo, v) { return lista(eixo.etapas).filter(function (e) { return Math.abs(e.valor - v) < 0.005; })[0] || null; }
  function repeticoesNa(eixo, v) {
    return lista(eixo.repeticoes).filter(function (r) {
      if (v < r.inicio - 0.0001) return false;
      if (r.fim !== undefined && v > r.fim + 0.0001) return false;
      var k = (v - r.inicio) / r.cada;
      return Math.abs(k - Math.round(k)) < 0.0001;
    });
  }
  function limiarDe(eixo, v) {
    var e = etapaNa(eixo, v);
    if (e && e.limiar !== undefined) return e.limiar;
    var av = eixo.avanco;
    if (!av.limiarInicial && !av.limiarPasso) return null;
    var k = indiceDaPosicao(eixo, v);
    return arred(av.limiarInicial + Math.max(0, k - 1) * av.limiarPasso);
  }
  function nomeDaPosicao(eixo, v) {
    var e = etapaNa(eixo, v);
    return (e && e.nome) || (eixo.nome + " " + rotuloDoValor(eixo, v));
  }

  /* =================================================================
     LER E ESCREVER OS ALVOS
     ================================================================= */

  function camposAux(ficha) { return lista(ficha && ficha.testes && ficha.testes.campos); }

  /* { obj, chave, tipo: "numero"|"texto"|"marcador"|"opcao", rotulo } ou null */
  function localDoAlvo(ficha, alvo) {
    if (!alvo || !alvo.tipo) return null;
    var x;
    if (alvo.tipo === "atributo" && alvo.parte === "valor") { x = porId(ficha.atributos, alvo.id); return x ? { obj: x, chave: "valor", tipo: "numero", rotulo: x.nome } : null; }
    if (alvo.tipo === "status") { x = porId(ficha.status, alvo.id); return x ? { obj: x, chave: alvo.parte === "atual" ? "atual" : "maximo", tipo: "numero", rotulo: x.nome + (alvo.parte === "atual" ? " (atual)" : " (máximo)"), status: x } : null; }
    if (alvo.tipo === "defesa") {
      var def = ficha.defesa || {};
      if (DEFESA_FIXA[alvo.id]) return { obj: def, chave: alvo.id, tipo: "numero", rotulo: "Defesa: " + DEFESA_FIXA[alvo.id] };
      x = porId(def.campos, alvo.id); return x ? { obj: x, chave: "valor", tipo: "numero", rotulo: "Defesa: " + x.nome } : null;
    }
    if (alvo.tipo === "pericia" && alvo.parte === "bonus") { x = porId(ficha.pericias, alvo.id); return x ? { obj: x, chave: "bonus", tipo: "numero", rotulo: x.nome + " (bônus)" } : null; }
    if (alvo.tipo === "custom") {
      x = porId(ficha.camposCustomizados, alvo.id);
      if (!x) return null;
      if (alvo.parte === "marcado") return x.natureza === "marcador" ? { obj: x, chave: "marcado", tipo: "marcador", rotulo: x.nome } : null;
      if (alvo.parte === "maximo") return x.natureza === "recurso" || x.natureza === "contador" ? { obj: x, chave: "maximo", tipo: "numero", rotulo: x.nome + " (máximo)" } : null;
      if (x.natureza === "marcador" || x.natureza === "formula") return null;
      return { obj: x, chave: "valor", tipo: ["rolavel", "contador", "recurso"].indexOf(x.natureza) >= 0 ? "numero" : "texto", rotulo: x.nome };
    }
    if (alvo.tipo === "campo") {
      x = porId(camposAux(ficha), alvo.id);
      if (!x) return null;
      if (x.escopo === "pericia" && alvo.periciaId) {
        var p = porId(ficha.pericias, alvo.periciaId);
        if (!p) return null;
        if (!p.campos || typeof p.campos !== "object") p.campos = {};
        if (p.campos[x.id] === undefined) p.campos[x.id] = x.valor;
        return { obj: p.campos, chave: x.id, tipo: x.tipo, campo: x, rotulo: x.nome + " de " + p.nome };
      }
      return { obj: x, chave: "valor", tipo: x.tipo, campo: x, rotulo: x.nome };
    }
    return null;
  }

  function existeAlvo(ficha, alvo) {
    if (!alvo || !alvo.tipo) return false;
    if (ALVOS[alvo.tipo] && ALVOS[alvo.tipo].semId) return true;
    if (alvo.tipo === "contador") return !!contadorDe(modeloDe(ficha), alvo.id);
    if (alvo.tipo === "atributo") return !!porId(ficha.atributos, alvo.id);
    if (alvo.tipo === "pericia") return !!porId(ficha.pericias, alvo.id);
    return !!localDoAlvo(ficha, alvo);
  }

  function rotuloDoAlvo(ficha, alvo, modelo) {
    if (!alvo || !alvo.tipo) return "(escolha o alvo)";
    var m = modelo || modeloDe(ficha);
    if (alvo.tipo === "contador") { var c = contadorDe(m, alvo.id); return c ? c.nome : "(contador que não existe mais)"; }
    if (alvo.tipo === "novaPericia") return "perícia nova";
    if (alvo.tipo === "habilidade") return "habilidade nova";
    var parte = ALVOS[alvo.tipo].partes[alvo.parte];
    if (alvo.tipo === "atributo" && alvo.parte === "componente") { var a = porId(ficha.atributos, alvo.id); return a ? "componente de teste de " + a.nome : falta(alvo); }
    if (alvo.tipo === "pericia" && alvo.parte !== "bonus") { var p = porId(ficha.pericias, alvo.id); return p ? parte.rotulo + " em " + p.nome : falta(alvo); }
    var l = localDoAlvo(ficha, alvo);
    return l ? l.rotulo : falta(alvo);
  }
  function falta(alvo) { return "(" + (alvo.chave || ALVOS[alvo.tipo].rotulo.toLowerCase()) + ": não existe nesta ficha)"; }

  /* As operações que fazem sentido para o alvo, conforme o tipo dele. */
  function operacoesDoAlvo(ficha, alvo) {
    if (!alvo || !alvo.tipo) return [];
    var ops = ALVOS[alvo.tipo].partes[alvo.parte].ops.slice();
    var l = localDoAlvo(ficha, alvo);
    if (l && (l.tipo === "texto" || l.tipo === "opcao" || l.tipo === "marcador")) ops = ops.filter(function (o) { return o === "definir"; });
    return ops;
  }

  function opcoesDeAlvo(ficha, modelo) {
    var m = modelo || modeloDe(ficha);
    function grupo(nome, itens) { return itens.length ? { grupo: nome, opcoes: itens } : null; }
    function op(a, rotulo) { return { valor: JSON.stringify(a), rotulo: rotulo, alvo: a }; }
    return [
      grupo("Atributos", lista(ficha.atributos).reduce(function (s, a) {
        return s.concat([op({ tipo: "atributo", id: a.id, parte: "valor", chave: a.sigla }, a.nome + " — valor"), op({ tipo: "atributo", id: a.id, parte: "componente", chave: a.sigla }, a.nome + " — componente de teste")]);
      }, [])),
      grupo("Recursos", lista(ficha.status).reduce(function (s, x) {
        return s.concat([op({ tipo: "status", id: x.id, parte: "maximo", chave: x.nome }, x.nome + " — máximo"), op({ tipo: "status", id: x.id, parte: "atual", chave: x.nome }, x.nome + " — atual")]);
      }, [])),
      grupo("Defesa", Object.keys(DEFESA_FIXA).map(function (k) { return op({ tipo: "defesa", id: k, parte: "valor", chave: DEFESA_FIXA[k] }, DEFESA_FIXA[k]); })
        .concat(lista(ficha.defesa && ficha.defesa.campos).map(function (c) { return op({ tipo: "defesa", id: c.id, parte: "valor", chave: c.nome }, c.nome); }))),
      grupo("Perícias", lista(ficha.pericias).reduce(function (s, p) {
        var n = (p.paiId ? "↳ " : "") + p.nome;
        return s.concat([op({ tipo: "pericia", id: p.id, parte: "bonus", chave: p.nome }, n + " — bônus"), op({ tipo: "pericia", id: p.id, parte: "dado", chave: p.nome }, n + " — dado extra"),
          op({ tipo: "pericia", id: p.id, parte: "componente", chave: p.nome }, n + " — componente de teste")].concat(p.paiId ? [] : [op({ tipo: "pericia", id: p.id, parte: "subpericia", chave: p.nome }, n + " — subperícia nova")]));
      }, []).concat([op({ tipo: "novaPericia", id: "", parte: "pericia" }, "Perícia nova")])),
      grupo("Habilidades", [op({ tipo: "habilidade", id: "", parte: "nova" }, "Habilidade nova")]),
      grupo("Campos personalizados", lista(ficha.camposCustomizados).reduce(function (s, c) {
        if (c.natureza === "marcador") return s.concat([op({ tipo: "custom", id: c.id, parte: "marcado", chave: c.nome }, c.nome + " — marcador")]);
        if (c.natureza === "formula") return s;
        var l = [op({ tipo: "custom", id: c.id, parte: "valor", chave: c.nome }, c.nome + (c.natureza === "recurso" ? " — atual" : " — valor"))];
        if (c.natureza === "recurso" || c.natureza === "contador") l.push(op({ tipo: "custom", id: c.id, parte: "maximo", chave: c.nome }, c.nome + " — máximo"));
        return s.concat(l);
      }, [])),
      grupo("Campos auxiliares dos testes", camposAux(ficha).filter(function (c) { return c.escopo === "ficha"; }).map(function (c) { return op({ tipo: "campo", id: c.id, parte: "valor", chave: c.nome }, c.nome); })),
      grupo("Contadores da progressão", lista(m && m.contadores).map(function (c) { return op({ tipo: "contador", id: c.id, parte: "valor", chave: c.sigla }, c.nome); })),
    ].filter(Boolean);
  }

  /* =================================================================
     REQUISITOS: AVALIAR E DESCREVER
     -----------------------------------------------------------------
     true, false ou null (incompleto: aponta para algo que não existe
     ou falta escolher). `projecao` deixa conferir a etapa seguinte de
     uma evolução em lote com os eixos já no patamar anterior.
     ================================================================= */

  function comparar(cmp, n, alvo) {
    if (!Number.isFinite(alvo)) return null;
    var r = { igual: n === alvo, diferente: n !== alvo, maior: n > alvo, maiorIgual: n >= alvo, menor: n < alvo, menorIgual: n <= alvo }[cmp];
    return r === undefined ? null : r;
  }

  function obtida(ficha, id, projecao) {
    if (projecao && projecao.obtidas && projecao.obtidas[id]) return true;
    var m = modeloDe(ficha);
    return ativas(ficha).some(function (a) {
      if (a.tipo === "compra") return a.melhoriaId === id;
      var e = eixoDe(m, a.eixoId);
      var et = e ? etapaNa(e, a.valor) : null;
      return !!(et && et.id === id);
    });
  }

  function avaliarRequisito(ficha, c, projecao) {
    if (!c) return true;
    if (Array.isArray(c.itens)) {
      if (!c.itens.length) return null;
      var r = c.itens.map(function (x) { return avaliarRequisito(ficha, x, projecao); });
      if (r.indexOf(null) >= 0) return null;
      return c.op === "ou" ? r.some(Boolean) : r.every(Boolean);
    }
    var m = modeloDe(ficha);
    var alvoNum = Number(c.valor);
    if (c.fonte === "eixo") { if (!eixoDe(m, c.alvo)) return null; return comparar(c.cmp, valorDoEixo(ficha, c.alvo, projecao), alvoNum); }
    if (c.fonte === "contador") { if (!contadorDe(m, c.alvo)) return null; return comparar(c.cmp, valorDoContador(ficha, c.alvo, projecao), alvoNum); }
    if (c.fonte === "aquisicao") {
      if (!melhoriaDe(m, c.alvo) && !etapaPorId(m, c.alvo)) return null;
      if (c.cmp !== "ativo" && c.cmp !== "inativo") return null;
      var tem = obtida(ficha, c.alvo, projecao);
      return c.cmp === "ativo" ? tem : !tem;
    }
    if (c.fonte === "status") { var s = porId(ficha.status, c.alvo); return s ? comparar(c.cmp, U.inteiro(s.maximo, 0), alvoNum) : null; }
    if (c.fonte === "pericia") { var p = porId(ficha.pericias, c.alvo); return p ? comparar(c.cmp, U.inteiro(p.bonus, 0), alvoNum) : null; }
    /* atributo, campo personalizado e campo auxiliar: a mesma conta das
       condições dos testes. */
    if (!T()) return null;
    return T().avaliarCondicao(ficha, { fonte: c.fonte, alvo: c.alvo, cmp: c.cmp, valor: c.valor }, {});
  }

  function etapaPorId(m, id) {
    var achada = null;
    lista(m && m.eixos).some(function (e) { achada = porId(e.etapas, id); if (achada) achada = { eixo: e, etapa: achada }; return !!achada; });
    return achada;
  }

  function tipoDoRequisito(ficha, c) {
    var f = fonteDe(c.fonte);
    if (!f) return "numero";
    if (f.tipo === "custom" || f.tipo === "campo") return T() ? T().tipoDaCondicao(ficha, { fonte: c.fonte, alvo: c.alvo }) : "texto";
    return f.tipo;
  }
  function comparacoesDe(ficha, c) {
    var tipo = tipoDoRequisito(ficha, c);
    if (tipo === "numero") return NUMERICAS;
    if (tipo === "marcador") return c.fonte === "aquisicao" ? MARCADOR : T().COMPARACOES.marcador;
    return T() ? T().COMPARACOES[tipo] || T().COMPARACOES.texto : NUMERICAS;
  }

  function nomeDaFonte(ficha, c, modelo) {
    var m = modelo || modeloDe(ficha), x;
    if (c.fonte === "eixo") { x = eixoDe(m, c.alvo); return x ? x.nome : "(eixo que não existe)"; }
    if (c.fonte === "contador") { x = contadorDe(m, c.alvo); return x ? x.nome : "(contador que não existe)"; }
    if (c.fonte === "aquisicao") {
      x = melhoriaDe(m, c.alvo); if (x) return "“" + x.nome + "”";
      x = etapaPorId(m, c.alvo); return x ? "“" + (x.etapa.nome || nomeDaPosicao(x.eixo, x.etapa.valor)) + "”" : "(etapa ou melhoria que não existe)";
    }
    var l = { atributo: ficha.atributos, status: ficha.status, pericia: ficha.pericias, custom: ficha.camposCustomizados, campo: camposAux(ficha) }[c.fonte];
    x = porId(l, c.alvo);
    return x ? x.nome : "(" + (c.chave || "escolha") + ": não existe nesta ficha)";
  }

  function descreverRequisito(ficha, c, modelo) {
    if (!c) return "sem requisito";
    if (Array.isArray(c.itens)) {
      if (!c.itens.length) return "(escolha uma condição)";
      return c.itens.map(function (x) {
        var t = descreverRequisito(ficha, x, modelo);
        return Array.isArray(x.itens) && x.itens.length > 1 ? "(" + t + ")" : t;
      }).join(c.op === "ou" ? " OU " : " E ");
    }
    var m = modelo || modeloDe(ficha);
    var cmp = comparacoesDe(ficha, c).filter(function (x) { return x[0] === c.cmp; })[0];
    var como = cmp ? cmp[1] : "(escolha a comparação)";
    var valor = c.valor === undefined || c.valor === "" ? "…" : String(c.valor);
    if (c.fonte === "eixo") { var e = eixoDe(m, c.alvo); if (e && Number.isFinite(Number(c.valor))) valor = rotuloDoValor(e, Number(c.valor)); }
    if (c.fonte === "campo") {
      var campo = porId(camposAux(ficha), c.alvo);
      if (campo && campo.tipo === "opcao") { var o = porId(campo.opcoes, c.valor); valor = o ? "“" + o.nome + "”" : "(escolha a opção)"; }
    }
    var semValor = ["ativo", "inativo", "vazio", "preenchido"].indexOf(c.cmp) >= 0;
    return nomeDaFonte(ficha, c, m) + " " + como + (semValor ? "" : " " + valor);
  }

  /* Estrutura completa? (não diz se está cumprido) */
  function requisitoCompleto(ficha, c, modelo) {
    if (!c) return true;
    if (Array.isArray(c.itens)) return c.itens.length > 0 && c.itens.every(function (x) { return requisitoCompleto(ficha, x, modelo); });
    var m = modelo || modeloDe(ficha);
    if (c.fonte === "eixo" && !eixoDe(m, c.alvo)) return false;
    if (c.fonte === "contador" && !contadorDe(m, c.alvo)) return false;
    if (c.fonte === "aquisicao" && !melhoriaDe(m, c.alvo) && !etapaPorId(m, c.alvo)) return false;
    var l = { atributo: ficha.atributos, status: ficha.status, pericia: ficha.pericias, custom: ficha.camposCustomizados, campo: camposAux(ficha) }[c.fonte];
    if (l && !porId(l, c.alvo)) return false;
    if (!comparacoesDe(ficha, c).some(function (x) { return x[0] === c.cmp; })) return false;
    var semValor = ["ativo", "inativo", "vazio", "preenchido"].indexOf(c.cmp) >= 0;
    if (!semValor && (c.valor === undefined || c.valor === "")) return false;
    if (!semValor && tipoDoRequisito(ficha, c) === "numero" && !Number.isFinite(Number(c.valor))) return false;
    return true;
  }

  function percorrerRequisito(c, fn) {
    if (!c) return;
    if (Array.isArray(c.itens)) { c.itens.forEach(function (x) { percorrerRequisito(x, fn); }); return; }
    fn(c);
  }

  /* =================================================================
     VALOR DE UM GANHO
     -----------------------------------------------------------------
     Número, fórmula sem dado (@NIV * 2) ou fórmula com dado (1d6 +
     @VIG). A prévia escreve; só a confirmação rola.
     ================================================================= */

  /* @FOR é o valor do atributo; @NIV, o do eixo. Um ganho não rola
     atributo (rolar(@FOR), ultimo(@FOR)): o número tem de ser o mesmo
     na prévia e na confirmação. */
  function leitor(ficha) {
    var ler = function (nome) {
      var a = T() ? T().acharAtributo(ficha, nome) : null;
      if (a) return U.inteiro(a.valor, 0);
      return valorDeReferencia(ficha, nome);
    };
    ler.previa = function () { throw new Error("Num ganho, use o valor (@FOR), sem rolar(@…) nem ultimo(@…)."); };
    return ler;
  }

  function analisarValor(ficha, texto) {
    var t = String(texto === undefined || texto === null ? "" : texto).trim();
    if (!t) return { ok: false, mensagem: "Falta o valor." };
    if (/^[+-]?\d+([.,]\d+)?$/.test(t)) return { ok: true, numero: num(t, 0), fixo: true, texto: t.replace(/^\+/, "") };
    var l = D.lerFormula(t);
    if (!l.ok) return { ok: false, mensagem: l.mensagem };
    var valorDe = leitor(ficha);
    if (l.dados) {
      var previa = D.previaDaFormula(t, valorDe);
      if (!previa.ok) return { ok: false, mensagem: previa.mensagem };
      return { ok: true, rola: true, formula: t, texto: previa.texto };
    }
    var r = D.contaSemDado(t, valorDe);
    if (!r.ok) return { ok: false, mensagem: r.mensagem };
    return { ok: true, numero: r.valor, formula: t, texto: String(r.valor) };
  }

  /* Na confirmação. `rolar(formula, valorDe)` pode ser trocado nos testes. */
  function resolverValor(ficha, texto, opcoes) {
    var a = analisarValor(ficha, texto);
    if (!a.ok) return a;
    if (!a.rola) return { ok: true, valor: a.numero };
    /* projeção da prévia: o dado não rola — o ganho fica fora da conta */
    if (opcoes && opcoes.simular) return { ok: true, valor: 0, semRolar: true };
    var rolar = (opcoes && opcoes.rolar) || function (formula, valorDe) { return D.formula({ formula: formula, contagem: "soma", valorDe: valorDe }); };
    var r = rolar(a.formula, leitor(ficha));
    if (!r || !r.ok) return { ok: false, mensagem: (r && r.mensagem) || "A rolagem falhou." };
    var det = r.parcelas && r.parcelas[0] ? r.parcelas[0].detalhe : "";
    return { ok: true, valor: arred(r.total), rolagem: { formula: a.formula, total: arred(r.total), detalhe: det, rolagens: lista(r.rolagens).slice(0, 100) } };
  }

  /* =================================================================
     DESCREVER UM GANHO
     ================================================================= */

  function ehManual(ganho, etapa, modelo) {
    return !!((modelo && modelo.manual) || (etapa && etapa.manual) || (ganho && (ganho.manual || ganho.tipo === "texto")));
  }

  function descreverFixo(ficha, g, modelo) {
    var a = g.alvo || {};
    if (!a.tipo) return "(escolha o alvo)";
    var c = g.concessao || {};
    if (g.operacao === "conceder") {
      if (a.tipo === "habilidade") return "Conceder a habilidade “" + (c.nome || g.nome || "Habilidade") + "”";
      if (a.tipo === "novaPericia") return "Conceder a perícia “" + (c.nome || g.nome || "Perícia") + "”";
      if (a.parte === "subpericia") return "Conceder a subperícia “" + (c.nome || g.nome || "Subperícia") + "” em " + rotuloDoAlvo(ficha, Object.assign({}, a, { parte: "bonus" }), modelo).replace(/ \(bônus\)$/, "");
      if (a.parte === "dado") return "Conceder " + (c.dado || "(falta o dado)") + " na " + rotuloDoAlvo(ficha, a, modelo).replace(/^dado extra em /, "perícia ");
      if (a.parte === "componente") return "Conceder o componente “" + (c.nome || g.nome || "Bônus") + "” " + (c.valor ? "+" + c.valor : "(falta o valor)") + " ao " + rotuloDoAlvo(ficha, a, modelo).replace(/^componente de teste (de|em) /, "teste de ");
    }
    var alvo = rotuloDoAlvo(ficha, a, modelo);
    var v = g.valor || "…";
    if (g.operacao === "recuperar") return "Recuperar " + alvo.replace(/ \(atual\)$/, "") + " até o máximo";
    if (g.operacao === "definir") {
      var l = localDoAlvo(ficha, a);
      if (l && l.tipo === "marcador") return (v === "false" || v === "0" ? "Desligar " : "Ligar ") + alvo;
      return "Substituir " + alvo + " por " + v;
    }
    var neg = /^-/.test(String(v));
    return (neg ? String(v).replace(/^-/, "−") : "+" + String(v).replace(/^\+/, "")) + " em " + alvo;
  }

  function descreverGanho(ficha, g, modelo) {
    if (!g) return "";
    if (g.tipo === "texto") return g.nome || "Aplicação manual";
    if (g.tipo === "escolha") return "Escolha " + g.quantidade + " entre " + g.alternativas.map(function (a) { return "“" + a.nome + "”"; }).join(", ");
    if (g.tipo === "distribuicao") return "Distribua " + g.pontos + " ponto(s) entre " + g.opcoes.map(function (o) { return o.nome || rotuloDoAlvo(ficha, o.alvo, modelo); }).join(", ");
    return descreverFixo(ficha, g, modelo);
  }

  /* "automatico" | "escolha" | "manual" — a etiqueta da tela. */
  function naturezaDoGanho(g, etapa, modelo) {
    if (ehManual(g, etapa, modelo)) return "manual";
    return g.tipo === "escolha" || g.tipo === "distribuicao" ? "escolha" : "automatico";
  }

  /* =================================================================
     VALIDAÇÃO DO MODELO
     -----------------------------------------------------------------
     [{ nivel: "erro"|"aviso", onde, mensagem }]. Com a ficha, confere
     também os alvos e as referências. Não muda nada.
     ================================================================= */

  function validarGanho(ficha, m, g, onde, problemas, manual) {
    function erro(msg) { problemas.push({ nivel: "erro", onde: onde, mensagem: msg }); }
    if (g.tipo === "texto" || manual || g.manual) return;
    if (g.tipo === "escolha") {
      if (!g.alternativas.length) erro("A escolha não tem alternativas.");
      if (g.quantidade > g.alternativas.length) erro("A escolha pede mais alternativas do que existem.");
      g.alternativas.forEach(function (a) { a.ganhos.forEach(function (x) { validarGanho(ficha, m, x, onde + " › " + a.nome, problemas, false); }); });
      return;
    }
    if (g.tipo === "distribuicao") {
      if (!g.opcoes.length) erro("A distribuição não tem alvos.");
      var possivel = g.opcoes.reduce(function (s, o) { return s + (o.maximo ? o.maximo * o.custo : Infinity); }, 0);
      if (possivel < g.pontos) erro("Os limites dos alvos não deixam gastar os " + g.pontos + " ponto(s).");
      g.opcoes.forEach(function (o) {
        if (!o.alvo.tipo) { erro("Um alvo da distribuição não foi escolhido."); return; }
        if (ficha && !existeAlvo(ficha, o.alvo)) erro((o.nome || o.alvo.chave || "Um alvo") + " não existe nesta ficha.");
        if (ALVOS[o.alvo.tipo].partes[o.alvo.parte].ops.indexOf("somar") < 0) erro((o.nome || "Um alvo") + " não aceita pontos (só soma).");
        var v = ficha ? analisarValor(ficha, o.valor) : { ok: true };
        if (!v.ok) erro((o.nome || "Valor por ponto") + ": " + v.mensagem);
        else if (v.rola) erro((o.nome || "Valor por ponto") + ": o valor por ponto não pode rolar dados.");
      });
      return;
    }
    var a = g.alvo || {};
    if (!a.tipo) { erro("Falta escolher o alvo do ganho."); return; }
    if (ALVOS[a.tipo].partes[a.parte].ops.indexOf(g.operacao) < 0) erro("Essa operação não serve para esse alvo.");
    if (a.tipo === "contador" && !contadorDe(m, a.id)) { erro("O contador do ganho não existe."); return; }
    if (ficha && a.tipo !== "contador" && !existeAlvo(ficha, a)) { erro("O alvo (" + (a.chave || ALVOS[a.tipo].rotulo) + ") não existe nesta ficha."); return; }
    var c = g.concessao || {};
    if (g.operacao === "conceder") {
      if ((a.tipo === "habilidade" || a.tipo === "novaPericia" || a.parte === "subpericia") && !(c.nome || g.nome)) erro("Dê um nome ao que é concedido.");
      if (a.parte === "dado" && !c.dado) erro("Falta o dado extra (por exemplo, 1d6).");
      if (a.parte === "componente" && (!c.valor || !T() || !/^\d+$|d/.test(String(c.valor)))) erro("Falta o valor do componente (por exemplo, 2 ou 1d4).");
      return;
    }
    if (g.operacao === "recuperar") return;
    var l = ficha ? localDoAlvo(ficha, a) : null;
    if (l && (l.tipo === "texto" || l.tipo === "opcao")) { if (!String(g.valor || "").length) erro("Falta o texto que substitui."); return; }
    if (l && l.tipo === "marcador") return;
    if (ficha) {
      var v = analisarValor(ficha, g.valor);
      if (!v.ok) erro(v.mensagem);
      else if (v.rola && g.operacao === "definir") problemas.push({ nivel: "aviso", onde: onde, mensagem: "O valor rola dados: o resultado é sorteado uma vez, na confirmação." });
    } else if (!String(g.valor || "").trim()) erro("Falta o valor.");
  }

  function validarModelo(modelo, ficha) {
    var m = modelo;
    var problemas = [];
    if (!m) return [{ nivel: "erro", onde: "Modelo", mensagem: "Não há modelo de progressão." }];
    function erro(onde, msg) { problemas.push({ nivel: "erro", onde: onde, mensagem: msg }); }
    function aviso(onde, msg) { problemas.push({ nivel: "aviso", onde: onde, mensagem: msg }); }
    /* referências identificáveis: sigla única entre eixos e contadores */
    var siglas = {};
    m.eixos.concat(m.contadores).forEach(function (x) {
      var k = chave(x.sigla);
      if (siglas[k]) erro(x.nome, "A sigla @" + x.sigla + " já é de " + siglas[k] + ".");
      siglas[k] = x.nome;
      if (ficha && lista(ficha.atributos).some(function (a) { return chave(a.sigla) === k; })) aviso(x.nome, "Um atributo também usa @" + x.sigla + "; nas fórmulas, o atributo vem antes.");
    });
    var ids = {};
    function conferirId(x, onde) { if (!x.id) return; if (ids[x.id]) erro(onde, "Identificador repetido no modelo; duplique pelo botão Duplicar."); ids[x.id] = true; }
    if (!m.eixos.length && !m.melhorias.length) aviso("Modelo", "Sem eixos nem melhorias, não há o que evoluir.");
    m.eixos.forEach(function (e) {
      conferirId(e, e.nome);
      var onde = e.nome;
      if (e.maximo !== null && e.maximo < e.inicial) erro(onde, "O máximo é menor que o valor inicial.");
      if (e.avanco.contadorId && !contadorDe(m, e.avanco.contadorId)) erro(onde, "O contador que faz o eixo avançar não existe.");
      var temForma = e.avanco.manual || e.avanco.contadorId || e.etapas.some(function (x) { return x.requisitos; });
      if (!temForma) aviso(onde, "O eixo não tem forma de avanço (manual, contador ou requisitos).");
      if (e.avanco.contadorId && (e.avanco.limiarInicial || e.avanco.limiarPasso) && !e.avanco.limiarPasso && e.maximo === null)
        aviso(onde, "O limiar não aumenta a cada etapa (+0) e o eixo não tem máximo: alcançado o limiar, o contador libera vários patamares de uma vez. Dê um valor a “A cada etapa, +”, um máximo ou um limiar próprio a cada etapa.");
      var vistos = {};
      e.etapas.forEach(function (et) {
        conferirId(et, onde);
        var o = onde + " › " + (et.nome || rotuloDoValor(e, et.valor));
        if (vistos[et.valor]) erro(o, "Duas etapas no mesmo patamar.");
        vistos[et.valor] = true;
        if (et.valor <= e.inicial + 0.0001) erro(o, "A etapa precisa ficar acima do valor inicial do eixo (" + rotuloDoValor(e, e.inicial) + ").");
        if (!naGrade(e, et.valor)) erro(o, "A etapa fica fora da sequência do eixo (de " + rotuloDoValor(e, e.inicial) + " em passos de " + String(e.passo).replace(".", ",") + ").");
        if (e.maximo !== null && et.valor > e.maximo + 0.0001) erro(o, "A etapa passa do máximo do eixo.");
        if (et.requisitos) {
          if (ficha && !requisitoCompleto(ficha, et.requisitos, m)) erro(o, "O requisito está incompleto ou aponta para algo que não existe.");
        }
        et.ganhos.forEach(function (g) { conferirId(g, o); validarGanho(ficha, m, g, o, problemas, m.manual || et.manual); });
      });
      e.repeticoes.forEach(function (r) {
        conferirId(r, onde);
        var o = onde + " › " + (r.nome || "repetição");
        if (r.fim !== undefined && r.fim < r.inicio) erro(o, "A repetição termina antes de começar.");
        if (!naGrade(e, r.inicio)) erro(o, "A repetição começa fora da sequência do eixo.");
        r.ganhos.forEach(function (g) { conferirId(g, o); validarGanho(ficha, m, g, o, problemas, m.manual || r.manual); });
      });
    });
    m.contadores.forEach(function (c) { conferirId(c, c.nome); });
    /* melhorias: custo, contador e ciclos entre si */
    m.melhorias.forEach(function (x) {
      conferirId(x, x.nome);
      var o = x.nome;
      if (x.custo > 0 && !x.contadorId) erro(o, "A melhoria tem custo, mas nenhum contador para pagar.");
      var c = x.contadorId ? contadorDe(m, x.contadorId) : null;
      if (x.contadorId && !c) erro(o, "O contador que paga a melhoria não existe.");
      if (c && x.custo > 0 && c.modo !== "saldo") erro(o, "“" + c.nome + "” é acumulado: só um contador de saldo paga compras.");
      if (x.requisitos) {
        if (ficha && !requisitoCompleto(ficha, x.requisitos, m)) erro(o, "O requisito está incompleto ou aponta para algo que não existe.");
      }
      x.ganhos.forEach(function (g) { conferirId(g, o); validarGanho(ficha, m, g, o, problemas, m.manual || x.manual); });
    });
    ciclosDeRequisito(m).forEach(function (c) { erro(c.onde, c.mensagem); });
    /* sem repetir o mesmo aviso */
    var vistos = {};
    return problemas.filter(function (p) { var k = p.nivel + p.onde + p.mensagem; if (vistos[k]) return false; vistos[k] = true; return true; });
  }
  function erros(problemas) { return problemas.filter(function (p) { return p.nivel === "erro"; }); }

  /* Ciclo de verdade é o que não tem porta de entrada. Parte-se do que
     pode ser obtido sem depender de outra aquisição e, a cada volta,
     soma-se o que passa a ser possível — um OU com uma alternativa já
     possível (Força ≥ 2, por exemplo) abre a porta. Condições sobre
     eixo, contador, atributo e campos contam como cumpríveis: só a
     dependência entre aquisições pode trancar. O que sobra fechado e
     cita outra aquisição é ciclo. Uma referência a algo que não existe
     é requisito incompleto (outro aviso), não ciclo.

     A PRÓPRIA ETAPA também tranca: "Nível ≥ 2" na etapa do nível 2 (ou
     a etapa exigindo a si mesma) só se cumpre depois dela. Numa folha
     dessas o requisito conta como impossível — e "Nível ≥ 2 OU Força ≥ 2"
     continua aberto pela outra alternativa. */
  function ciclosDeRequisito(m) {
    var nos = {};
    lista(m.melhorias).forEach(function (x) { if (x.requisitos) nos[x.id] = { onde: x.nome, req: x.requisitos, tipo: "melhoria" }; });
    lista(m.eixos).forEach(function (e) {
      e.etapas.forEach(function (et) {
        if (et.requisitos) nos[et.id] = { onde: e.nome + " › " + (et.nome || rotuloDoValor(e, et.valor)), req: et.requisitos, tipo: "etapa", eixo: e, etapa: et };
      });
    });
    var existe = function (id) { return !!(melhoriaDe(m, id) || etapaPorId(m, id)); };
    /* a folha só se cumpre com a própria etapa já alcançada */
    function propria(no, c) {
      if (!no.etapa) return false;
      if (c.fonte === "aquisicao" && c.cmp === "ativo" && c.alvo === no.etapa.id) return true;
      if (c.fonte !== "eixo" || c.alvo !== no.eixo.id) return false;
      var v = Number(c.valor), alvo = no.etapa.valor;
      if (!Number.isFinite(v)) return false;
      if (c.cmp === "maiorIgual" || c.cmp === "igual") return v >= alvo - 0.0001;
      if (c.cmp === "maior") return v > alvo - no.eixo.passo - 0.0001;
      return false;
    }
    var aberto = {};
    function possivel(c, no) {
      if (!c) return true;
      if (Array.isArray(c.itens)) {
        if (!c.itens.length) return true;
        var r = c.itens.map(function (x) { return possivel(x, no); });
        return c.op === "ou" ? r.some(Boolean) : r.every(Boolean);
      }
      if (propria(no, c)) return false;
      if (c.fonte === "aquisicao" && c.cmp === "ativo" && existe(c.alvo)) return !nos[c.alvo] || !!aberto[c.alvo];
      return true;
    }
    for (var volta = true; volta;) {
      volta = false;
      Object.keys(nos).forEach(function (id) { if (!aberto[id] && possivel(nos[id].req, nos[id])) { aberto[id] = true; volta = true; } });
    }
    var saida = [];
    Object.keys(nos).forEach(function (id) {
      if (aberto[id]) return;
      var no = nos[id], cita = false, si = false, patamar = false;
      percorrerRequisito(no.req, function (c) {
        if (propria(no, c)) { if (c.fonte === "eixo") patamar = true; else si = true; return; }
        if (c.fonte === "aquisicao" && c.cmp === "ativo" && nos[c.alvo]) cita = true;
      });
      if (!cita && !si && !patamar) return;
      var msg;
      if (no.tipo === "melhoria") msg = "Ciclo: as melhorias exigem umas às outras e nenhuma pode ser comprada primeiro. Dê a uma delas uma alternativa (OU) que não dependa das outras.";
      else if (patamar && !cita) msg = "Ciclo: a etapa exige o próprio patamar (ou um acima) para ser alcançada, e nenhuma alternativa (OU) abre caminho.";
      else if (si && !cita) msg = "Ciclo: a etapa exige a si mesma.";
      else msg = "Ciclo: a etapa depende de uma aquisição que, por sua vez, depende dela; nenhuma pode vir primeiro.";
      saida.push({ onde: no.onde, mensagem: msg });
    });
    return saida;
  }

  /* =================================================================
     O QUE CADA PATAMAR DÁ
     -----------------------------------------------------------------
     A referência de um ganho na aquisição diz de onde ele veio:
       e:<etapaId>:<ganhoId>   ganho da etapa
       r:<repeticaoId>:<id>    ganho repetido em intervalos
       m:<melhoriaId>:<id>     ganho de uma melhoria comprada
     ================================================================= */

  function ganhosDaPosicao(m, eixo, v) {
    var et = etapaNa(eixo, v);
    var saida = [];
    if (et) et.ganhos.forEach(function (g) { saida.push({ ref: "e:" + et.id + ":" + g.id, ganho: g, origem: et.nome || nomeDaPosicao(eixo, v), dono: et }); });
    repeticoesNa(eixo, v).forEach(function (r) {
      r.ganhos.forEach(function (g) { saida.push({ ref: "r:" + r.id + ":" + g.id, ganho: g, origem: r.nome || "Repetição", dono: r }); });
    });
    return { etapa: et, ganhos: saida };
  }

  function ganhoPorRef(m, ref) {
    var p = String(ref || "").split(":");
    if (p.length < 3 || !m) return null;
    var donoId = p[1], gid = p.slice(2).join(":");
    var dono = null;
    if (p[0] === "m") dono = melhoriaDe(m, donoId);
    else lista(m.eixos).some(function (e) { dono = p[0] === "e" ? porId(e.etapas, donoId) : porId(e.repeticoes, donoId); return !!dono; });
    return dono ? { ganho: porId(dono.ganhos, gid), dono: dono } : null;
  }

  function planejarGanho(ficha, m, item) {
    var g = item.ganho;
    var manual = ehManual(g, item.dono, m);
    var saida = { ref: item.ref, origem: item.origem, ganho: g, natureza: naturezaDoGanho(g, item.dono, m), manual: manual, texto: manual && g.tipo !== "texto" ? descreverGanho(ficha, g, m) + " (aplicação manual)" : descreverGanho(ficha, g, m) };
    if (!manual && g.tipo === "fixo" && g.operacao !== "conceder" && g.operacao !== "recuperar") {
      var l = localDoAlvo(ficha, g.alvo);
      if (!l || l.tipo === "numero" || g.alvo.tipo === "contador") {
        var v = analisarValor(ficha, g.valor);
        if (v.ok && v.rola) saida.rola = "rola " + v.texto + " na confirmação";
        else if (v.ok && v.formula) saida.previa = v.formula + " = " + v.texto;
        if (v.ok && !v.rola) saida.valorPrevisto = v.numero;
        if (v.ok && !v.rola && l && l.tipo === "numero") {
          var antes = U.numero(l.obj[l.chave], 0);
          saida.resultado = l.rotulo + ": " + antes + " → " + (g.operacao === "definir" ? Math.round(v.numero) : antes + Math.round(v.numero));
        }
      }
    }
    /* o número de cada alternativa e de cada opção por ponto, com a ficha
       de agora (+@FOR com Força 2 é 2): entra na digital da conferência —
       a Força mudou, o que a tela mostrava mudou */
    if (!manual && g.tipo === "escolha") saida.valores = g.alternativas.map(function (alt) { return alt.ganhos.map(function (x) { return valorNumerico(ficha, x); }); });
    if (!manual && g.tipo === "distribuicao") saida.valores = g.opcoes.map(function (o) { return valorNumerico(ficha, { tipo: "fixo", operacao: "somar", valor: o.valor }); });
    return saida;
  }

  /* O número de um ganho fixo que não rola dado (null se não há número). */
  function valorNumerico(ficha, x) {
    if (!x || x.tipo !== "fixo" || x.manual || x.operacao === "conceder" || x.operacao === "recuperar") return null;
    var v = analisarValor(ficha, x.valor);
    return v.ok && !v.rola ? v.numero : null;
  }
  /* "@FOR = 4" para a tela de escolha; "" para um número fixo. */
  function previaDoValor(ficha, texto) {
    var v = analisarValor(ficha, texto);
    if (!v.ok || v.fixo) return "";
    return v.rola ? "rola " + v.texto : v.formula + " = " + v.texto;
  }

  function impedimentosDosGanhos(ficha, m, itens) {
    var probs = [];
    itens.forEach(function (it) { validarGanho(ficha, m, it.ganho, it.origem, probs, ehManual(it.ganho, it.dono, m)); });
    return erros(probs).map(function (p) { return p.onde + ": " + p.mensagem; });
  }

  function idDaEtapa(ficha, eixoId, valor) {
    var g = aquisicoes(ficha).filter(function (a) { return a.tipo === "etapa" && a.eixoId === eixoId && Math.abs(a.valor - valor) < 0.005; }).length + 1;
    return { id: "aq-" + hash("etapa|" + eixoId + "|" + valor + "|" + g), geracao: g };
  }
  function idDaCompra(ficha, melhoriaId) {
    var n = aquisicoes(ficha).filter(function (a) { return a.tipo === "compra" && a.melhoriaId === melhoriaId; }).length + 1;
    return { id: "aq-" + hash("compra|" + melhoriaId + "|" + n), vez: n };
  }

  /* =================================================================
     PLANEJAR UMA EVOLUÇÃO
     -----------------------------------------------------------------
     opcoes = { manual: true (avançar à mão), ate: valor-alvo }
     Devolve todas as etapas seguidas que já estão liberadas — XP que
     atravessa três patamares mostra os três, com o que cada um dá e as
     escolhas de cada um. Não muda a ficha.

     A PRÉVIA É CUMULATIVA. Cada etapa é conferida numa cópia em que as
     anteriores já entraram: o requisito "Força 3" da etapa 3 enxerga o
     +1 de Força da etapa 2, e um +@NIV mostra 20 → 22 → 27, como a
     confirmação vai aplicar. opcoes.escolhas (as mesmas chaves de
     confirmar) entram na projeção; uma escolha ainda pendente ou um
     ganho que rola dado ficam fora da conta, e as etapas seguintes
     dizem isso em `depende` — a prévia não chuta resultado.
     ================================================================= */

  function planejarEvolucao(ficha, eixoId, opcoes) {
    var o = opcoes || {};
    var m = modeloDe(ficha);
    var e = eixoDe(m, eixoId);
    if (!e) return { ok: false, tipo: "etapa", eixoId: eixoId, passos: [], impedimentos: ["Este eixo não existe no modelo."] };
    var cont = e.avanco.contadorId ? contadorDe(m, e.avanco.contadorId) : null;
    var imp = [];
    if (e.avanco.contadorId && !cont) imp.push(e.nome + ": o contador que faz o eixo avançar não existe.");
    var passos = [], v = valorDoEixo(ficha, eixoId), parada = null;
    /* a cópia só nasce quando há o que projetar (a tela planeja a cada
       desenho; sem etapa liberada, nada é copiado) */
    var sim = ficha, copiada = false;
    var depende = [];
    while (passos.length < 60 && !imp.length) {
      var p = proximaPosicao(e, v);
      if (p === null) { parada = { motivo: "maximo", texto: "O eixo chegou ao máximo." }; break; }
      if (o.ate !== undefined && o.ate !== null && p > o.ate + 0.0001) break;
      var et = etapaNa(e, p);
      var req = et && et.requisitos ? avaliarRequisito(sim, et.requisitos) : true;
      var reqTexto = et && et.requisitos ? descreverRequisito(sim, et.requisitos, m) : "";
      if (req === null) { imp.push((et.nome || nomeDaPosicao(e, p)) + ": o requisito está incompleto ou aponta para algo que não existe (" + reqTexto + ")."); break; }
      var lim = cont ? limiarDe(e, p) : null;
      var saldo = cont ? valorDoContador(sim, cont.id) : null;
      var porContador = !!(cont && lim !== null && saldo >= lim);
      var porRequisito = !(cont && lim !== null) && !!(et && et.requisitos) && req === true;
      var porManual = !!(e.avanco.manual && o.manual);
      var incerto = depende.length ? " A prévia ainda não conta " + depende.join("; ") + "." : "";
      if (req === false) { parada = { motivo: "requisito", valor: p, texto: "Requisito de " + (et.nome || nomeDaPosicao(e, p)) + ": " + reqTexto + "." + incerto, depende: depende.slice() }; break; }
      if (!porContador && !porRequisito && !porManual) {
        if (cont && lim !== null) parada = { motivo: "falta", valor: p, falta: arred(lim - saldo), texto: "Faltam " + rotuloDoContador(cont, arred(lim - saldo)) + " de " + cont.nome + " para " + nomeDaPosicao(e, p) + "." + incerto, depende: depende.slice() };
        else parada = { motivo: e.avanco.manual ? "manual" : "sem_forma", valor: p, texto: e.avanco.manual ? "Avanço manual: quem edita libera a próxima etapa." : "Este eixo não tem forma de avanço configurada para " + nomeDaPosicao(e, p) + "." };
        break;
      }
      var motivo = porContador ? "contador" : (porRequisito ? "requisitos" : "manual");
      var custo = porContador && cont.modo === "saldo" && lim > 0 ? { contadorId: cont.id, valor: lim } : null;
      var gp = ganhosDaPosicao(m, e, p);
      var ids = idDaEtapa(sim, eixoId, p);
      var passo = {
        tipo: "etapa", id: ids.id, geracao: ids.geracao, eixoId: eixoId, valor: p, rotulo: rotuloDoValor(e, p), nome: nomeDaPosicao(e, p),
        etapaId: et ? et.id : "", descricao: et && et.descricao || "", manual: !!(m.manual || (et && et.manual)),
        limiar: lim, motivo: motivo, custo: custo, requisito: et && et.requisitos ? { texto: reqTexto, ok: true } : null,
        repeticoes: repeticoesNa(e, p).map(function (r) { return { id: r.id, nome: r.nome || "Repetição", descricao: r.descricao || "" }; }),
        ganhos: [], _itens: gp.ganhos, depende: depende.slice(),
      };
      passos.push(passo);
      var problemas = impedimentosDosGanhos(sim, m, gp.ganhos);
      if (problemas.length) {
        imp = imp.concat(problemas);
        passo.ganhos = gp.ganhos.map(function (it) { return planejarGanho(sim, m, it); });
        break;
      }
      /* a etapa entra na cópia, com o que ela dá, antes da próxima */
      if (!copiada) { sim = copia(ficha); copiada = true; }
      var previas = [];
      var r = registrarPasso(sim, m, passo, { escolhas: o.escolhas, simular: true, previas: previas });
      passo.ganhos = previas;
      if (!r.ok) { imp.push(r.mensagem); break; }
      r.aquisicao.ganhos.forEach(function (reg) {
        if (reg.estado === "pendente") depende.push("a escolha pendente “" + (reg.nome || reg.resumo) + "” (" + passo.nome + ")");
        if (reg.efeitos.some(function (ef) { return ef.rolagemPendente; })) depende.push("o dado de “" + (reg.nome || reg.resumo) + "”, que só rola na confirmação (" + passo.nome + ")");
      });
      v = p;
      if (motivo === "manual" && (o.ate === undefined || o.ate === null)) break;
    }
    var proxima = null;
    if (!passos.length && parada) proxima = parada;
    else if (passos.length && parada && parada.motivo !== "maximo") proxima = parada;
    var custoTotal = {};
    passos.forEach(function (x) { if (x.custo) custoTotal[x.custo.contadorId] = arred((custoTotal[x.custo.contadorId] || 0) + x.custo.valor); });
    passos.forEach(function (x) { x.digital = digitalDoPasso(x, ficha); });
    return {
      ok: passos.length > 0 && !imp.length, tipo: "etapa", eixoId: eixoId, manual: !!o.manual, atual: valorDoEixo(ficha, eixoId),
      passos: passos, custoTotal: custoTotal, impedimentos: imp, proxima: proxima,
      assinatura: assinatura(passos),
    };
  }

  /* A IMPRESSÃO DIGITAL de um passo: o que a pessoa autoriza ao
     confirmar — a identidade da aquisição, o custo e o contador, cada
     ganho como está definido (alvo, operação, valor, alternativas e
     opções de uma escolha) e o número que a prévia calculou. Mudar o +5
     para +9 com os mesmos ids, trocar o custo, o contador ou o alvo, ou
     uma alternativa da escolha muda a digital, e a confirmação pede
     conferência nova. Descrição, nome do modelo e o resto da ficha não
     entram: não mudam o resultado. */
  function semDescricao(x) {
    if (Array.isArray(x)) return x.map(semDescricao);
    if (x && typeof x === "object") {
      var o = {};
      Object.keys(x).sort().forEach(function (k) { if (k !== "descricao") o[k] = semDescricao(x[k]); });
      return o;
    }
    return x;
  }
  /* Duas digitais: `digitalDef` (a definição: identidade, custo, ganhos)
     e `digital` (a definição e os números calculados). Uma etapa que vem
     depois de um dado ou de uma escolha pendente só pode ser conferida
     pela definição — o número dela depende do que ainda não aconteceu. */
  /* O ganho sem os nomes que ele cita: "@NIV * 2" e "@EXC * 2" são a mesma
     oferta se NIV só mudou de sigla (ou FOR, de nome) em outro aparelho.
     Vale o id de quem é citado, e o do alvo. */
  function semNomes(ficha) {
    var tab = T() && ficha ? T().nomesDe(ficha) : null;
    return function limpar(x) {
      if (Array.isArray(x)) return x.map(limpar);
      if (!x || typeof x !== "object") return x;
      var o = {};
      Object.keys(x).forEach(function (k) {
        if (k === "chave" && x.id) return;
        o[k] = k === "valor" && tab && typeof x[k] === "string" && x[k].indexOf("@") >= 0
          ? D.mapearReferencias(x[k], function (nome) { var d = T().donoDe(tab, nome); return d ? { literal: "@{#" + d.id + "}" } : null; })
          : limpar(x[k]);
      });
      return o;
    };
  }
  function digitalDoPasso(p, ficha) {
    var puro = semNomes(ficha);
    var def = [
      p.tipo, p.id, p.tipo === "compra" ? p.vez : p.valor, p.motivo, p.custo ? [p.custo.contadorId, p.custo.valor] : null, !!p.manual,
      p._itens.map(function (i) { return [i.ref, semDescricao(puro(i.ganho)), ehManual(i.ganho, i.dono, null)]; }),
    ];
    p.digitalDef = hash(JSON.stringify(def));
    var previstos = lista(p.ganhos).map(function (g) { return g.valorPrevisto === undefined ? null : g.valorPrevisto; });
    /* `digitalVista`: o que a conferência mostrou, com os números de cada
       alternativa e de cada opção de distribuição. É a que a confirmação
       compara; a aquisição guarda só `digital` e `digitalDef` (a mescla
       confere as alternativas escolhidas aplicando de novo). */
    p.digitalVista = hash(JSON.stringify(def.concat([previstos, lista(p.ganhos).map(function (g) { return g.valores === undefined ? null : g.valores; })])));
    return hash(JSON.stringify(def.concat([previstos])));
  }
  function vistaDe(p) {
    if (!p.digitalVista) p.digital = digitalDoPasso(p);
    return p.digitalVista;
  }
  function assinatura(passos) {
    return passos.map(vistaDe).join(".");
  }

  /* =================================================================
     PLANEJAR UMA COMPRA
     ================================================================= */

  function planejarCompra(ficha, melhoriaId, opcoes) {
    var escolhas = opcoes && opcoes.escolhas;
    var m = modeloDe(ficha);
    var mel = melhoriaDe(m, melhoriaId);
    if (!mel) return { ok: false, tipo: "compra", melhoriaId: melhoriaId, passos: [], impedimentos: ["Esta melhoria não existe no modelo."] };
    var imp = [];
    var vezes = ativas(ficha).filter(function (a) { return a.tipo === "compra" && a.melhoriaId === mel.id; }).length;
    if (mel.limite && vezes >= mel.limite) imp.push("“" + mel.nome + "” já foi comprada " + vezes + " vez(es) — o limite é " + mel.limite + ".");
    var req = mel.requisitos ? avaliarRequisito(ficha, mel.requisitos) : true;
    var reqTexto = mel.requisitos ? descreverRequisito(ficha, mel.requisitos, m) : "";
    if (req === null) imp.push("O requisito de “" + mel.nome + "” está incompleto ou aponta para algo que não existe (" + reqTexto + ").");
    else if (req === false) imp.push("Requisito: " + reqTexto + ".");
    var cont = mel.contadorId ? contadorDe(m, mel.contadorId) : null;
    if (mel.contadorId && !cont) imp.push("O contador que paga “" + mel.nome + "” não existe.");
    var custo = cont && mel.custo > 0 ? { contadorId: cont.id, valor: mel.custo } : null;
    if (custo && cont.modo !== "saldo") { imp.push("“" + cont.nome + "” é acumulado e não paga compras."); custo = null; }
    if (custo) {
      var saldo = valorDoContador(ficha, cont.id);
      if (saldo < custo.valor) imp.push("Faltam " + rotuloDoContador(cont, arred(custo.valor - saldo)) + " de " + cont.nome + " (tem " + rotuloDoContador(cont, saldo) + ", custa " + rotuloDoContador(cont, custo.valor) + ").");
    }
    var itens = mel.ganhos.map(function (g) { return { ref: "m:" + mel.id + ":" + g.id, ganho: g, origem: mel.nome, dono: mel }; });
    imp = imp.concat(impedimentosDosGanhos(ficha, m, itens));
    var ids = idDaCompra(ficha, mel.id);
    var passo = {
      tipo: "compra", id: ids.id, vez: ids.vez, melhoriaId: mel.id, nome: mel.nome, descricao: mel.descricao || "", manual: !!(m.manual || mel.manual),
      motivo: "compra", custo: custo, requisito: mel.requisitos ? { texto: reqTexto, ok: req === true } : null,
      ganhos: itens.map(function (it) { return planejarGanho(ficha, m, it); }), _itens: itens, vezes: vezes,
    };
    /* Dois ou mais ganhos, ou uma escolha já feita na conferência: a
       prévia é cumulativa, na mesma ordem da confirmação (+5 e +5 em Vida
       20 mostram 20 → 25 → 30; a alternativa +@FOR escolhida mostra 20 →
       22). Uma cópia só quando há o que acumular; sem sortear. */
    var escolheu = !!escolhas && itens.some(function (it) { return escolhas[passo.id + "|" + it.ref]; });
    if ((itens.length > 1 || escolheu) && !imp.length) {
      var previas = [];
      var sim = registrarPasso(copia(ficha), m, passo, { simular: true, previas: previas, escolhas: escolhas });
      if (sim.ok) passo.ganhos = previas;
      else imp.push(sim.mensagem);
    }
    passo.digital = digitalDoPasso(passo, ficha);
    return { ok: !imp.length, tipo: "compra", melhoriaId: mel.id, passos: [passo], custoTotal: custo ? (function () { var x = {}; x[custo.contadorId] = custo.valor; return x; })() : {}, impedimentos: imp, assinatura: assinatura([passo]) };
  }

  /* =================================================================
     APLICAR E REVERTER UM GANHO ESTRUTURADO
     ================================================================= */

  function falha(mensagem) { return { ok: false, mensagem: mensagem }; }

  function valorDeComponente(v) {
    if (T() && T().normalizarEfeito) {
      var e = T().normalizarEfeito({ tipo: "componente", valor: v });
      return e ? e.valor : "";
    }
    return String(v || "");
  }

  function acharNo(arvore, id) {
    var achado = null;
    (function andar(filhos, pai) {
      lista(filhos).some(function (no, i) {
        if (no && no.id === id) { achado = { no: no, pai: filhos, i: i }; return true; }
        if (no && Array.isArray(no.filhos)) andar(no.filhos, no);
        return !!achado;
      });
    })(arvore && arvore.filhos, null);
    return achado;
  }

  function atributoDaConcessao(f, c) {
    if (c.atributoId && porId(f.atributos, c.atributoId)) return c.atributoId;
    if (c.atributoChave) {
      var k = chave(c.atributoChave);
      var a = lista(f.atributos).filter(function (x) { return chave(x.sigla) === k || chave(x.nome) === k; })[0];
      if (a) return a.id;
    }
    return null;
  }

  function conceder(f, g, base, ef) {
    var a = g.alvo, c = g.concessao || {};
    var id = "pg-" + hash(base + "|" + g.id);
    var nome = c.nome || g.nome;
    if (a.tipo === "habilidade") {
      if (!f.habilidades || !Array.isArray(f.habilidades.filhos)) f.habilidades = { filhos: [] };
      if (acharNo(f.habilidades, id)) return falha("A habilidade “" + nome + "” já foi concedida por esta aquisição.");
      var hab = H() ? H().criarHabilidade({ nome: nome, texto: c.texto || g.descricao || "", origem: "Progressão" }) : { tipo: "habilidade", nome: nome, texto: c.texto || "" };
      hab.id = id;
      f.habilidades.filhos.push(hab);
      ef.criado = { tipo: "habilidade", id: id, donoId: "", nome: hab.nome };
      return { ok: true, efeito: ef };
    }
    if (a.tipo === "novaPericia" || a.parte === "subpericia") {
      if (porId(f.pericias, id)) return falha("A perícia “" + nome + "” já foi concedida por esta aquisição.");
      var pai = a.parte === "subpericia" ? porId(f.pericias, a.id) : null;
      if (a.parte === "subpericia" && !pai) return falha("A perícia de “" + nome + "” não existe nesta ficha.");
      var nova = { id: id, natureza: "dependente", nome: nome, atributoId: pai ? pai.atributoId : atributoDaConcessao(f, c), bonus: Math.round(num(c.bonus, 0)), bonusTemporario: 0, dadosExtras: [], formula: "", contagem: "soma" };
      if (pai) nova.paiId = pai.id;
      if (!Array.isArray(f.pericias)) f.pericias = [];
      var pos = pai ? f.pericias.indexOf(pai) + 1 : f.pericias.length;
      while (pai && pos < f.pericias.length && f.pericias[pos].paiId === pai.id) pos++;
      f.pericias.splice(pos, 0, nova);
      ef.criado = { tipo: "pericia", id: id, donoId: pai ? pai.id : "", nome: nome };
      return { ok: true, efeito: ef };
    }
    if (a.parte === "dado") {
      var per = porId(f.pericias, a.id);
      if (!per) return falha("A perícia do dado extra não existe nesta ficha.");
      if (!c.dado) return falha("Falta o dado extra.");
      if (porId(per.dadosExtras, id)) return falha("O dado extra já foi concedido por esta aquisição.");
      per.dadosExtras = lista(per.dadosExtras).concat([{ id: id, operacao: "+", dado: c.dado }]);
      ef.criado = { tipo: "dadoExtra", id: id, donoId: per.id, nome: c.dado };
      return { ok: true, efeito: ef };
    }
    if (a.parte === "componente") {
      var dono = a.tipo === "atributo" ? porId(f.atributos, a.id) : porId(f.pericias, a.id);
      if (!dono) return falha("O dono do componente de teste não existe nesta ficha.");
      var valor = valorDeComponente(c.valor);
      if (!valor) return falha("O valor do componente “" + (nome || "Bônus") + "” não é válido.");
      if (porId(dono.regras, id)) return falha("O componente já foi concedido por esta aquisição.");
      var regra = { id: id, nome: (nome || "Bônus").slice(0, 60), ativa: true, sempre: true, concedida: "Progressão",
        ramos: [{ id: id + "-r", tipo: "se", condicao: { op: "e", itens: [] }, efeitos: [{ id: id + "-e", tipo: "componente", nome: (nome || "Bônus").slice(0, 60), operacao: "+", valor: valor }] }] };
      dono.regras = lista(dono.regras).concat([regra]);
      ef.criado = { tipo: "regra", id: id, donoId: dono.id, nome: regra.nome };
      return { ok: true, efeito: ef };
    }
    return falha("Esse alvo não aceita concessão.");
  }

  function aplicarFixo(f, g, base, opcoes) {
    var a = g.alvo || {};
    var ef = { alvo: copia(a), operacao: g.operacao };
    if (!a.tipo) return falha("Um ganho está sem alvo.");
    if (a.tipo === "contador") {
      if (!contadorDe(modeloDe(f), a.id)) return falha("O contador do ganho não existe.");
      var vc = resolverValor(f, g.valor, opcoes);
      if (!vc.ok) return falha(vc.mensagem);
      if (vc.semRolar) { ef.rolagemPendente = true; return { ok: true, efeito: ef }; }
      ef.delta = vc.valor; ef.valor = vc.valor;
      if (vc.rolagem) ef.rolagem = vc.rolagem;
      return { ok: true, efeito: ef };
    }
    if (g.operacao === "conceder") return conceder(f, g, base, ef);
    var l = localDoAlvo(f, a);
    if (!l) return falha("O alvo “" + (a.chave || ALVOS[a.tipo].rotulo) + "” não existe nesta ficha.");
    if (g.operacao === "recuperar") {
      if (!l.status) return falha("Só um recurso pode ser recuperado.");
      ef.anterior = U.inteiro(l.status.atual, 0);
      l.status.atual = U.inteiro(l.status.maximo, 0);
      ef.novo = l.status.atual;
      return { ok: true, efeito: ef };
    }
    if (l.tipo === "marcador") {
      var liga = !/^(false|0|não|nao|desligar)$/i.test(String(g.valor || "").trim());
      ef.anterior = l.obj[l.chave] === true; l.obj[l.chave] = liga; ef.novo = liga;
      return { ok: true, efeito: ef };
    }
    if (l.tipo === "texto" || l.tipo === "opcao") {
      var t = String(g.valor || "");
      if (l.tipo === "opcao") {
        var op = lista(l.campo && l.campo.opcoes).filter(function (x) { return x.id === t || chave(x.nome) === chave(t); })[0];
        if (!op) return falha("A opção “" + t + "” não existe em " + l.rotulo + ".");
        t = op.id;
      }
      ef.anterior = l.obj[l.chave] === undefined ? "" : l.obj[l.chave]; l.obj[l.chave] = t.slice(0, 2000); ef.novo = l.obj[l.chave];
      return { ok: true, efeito: ef };
    }
    var v = resolverValor(f, g.valor, opcoes);
    if (!v.ok) return falha(l.rotulo + ": " + v.mensagem);
    if (v.semRolar) { ef.rolagemPendente = true; return { ok: true, efeito: ef }; }
    var antes = U.numero(l.obj[l.chave], 0);
    var n = Math.round(v.valor);
    if (g.operacao === "definir") { ef.anterior = antes; l.obj[l.chave] = n; ef.novo = n; }
    else somarNoAlvo(l, n, ef);
    ef.valor = v.valor;
    if (v.rolagem) ef.rolagem = v.rolagem;
    return { ok: true, efeito: ef };
  }

  /* A soma num número: o atual de um recurso fica entre 0 e o máximo. O
     efeito guarda o que entrou de fato (`delta`: +5 em 19/20 entra +1) e o
     número que ficou (`resultado`); `valor` é o ganho autorizado. */
  function limiteDoAtual(l, v) {
    return l.status && l.chave === "atual" ? U.limitar(v, 0, Math.max(0, U.inteiro(l.status.maximo, 0))) : v;
  }
  function somarNoAlvo(l, n, ef) {
    var antes = U.numero(l.obj[l.chave], 0);
    var novo = limiteDoAtual(l, antes + n);
    l.obj[l.chave] = novo; ef.delta = arred(novo - antes); ef.resultado = novo;
  }
  /* O número antes e depois de um efeito numérico, pelo registro (null
     se o registro não diz). */
  function antesDoEfeito(ef) {
    if (typeof ef.delta === "number") return typeof ef.resultado === "number" ? arred(ef.resultado - ef.delta) : null;
    return typeof ef.anterior === "number" && typeof ef.novo === "number" ? ef.anterior : null;
  }
  function depoisDoEfeito(ef) {
    if (typeof ef.delta === "number") return typeof ef.resultado === "number" ? ef.resultado : null;
    return typeof ef.novo === "number" ? ef.novo : null;
  }

  /* Volta só o que o efeito colocou. Nunca falha: o que não dá para
     voltar (o alvo sumiu, o valor foi trocado à mão depois) vira nota.

     SUBSTITUIÇÕES EMPILHADAS. `ctx.depois` são as aquisições ativas
     registradas depois da que está sendo desfeita. Com Vida 20, A põe
     25 e B põe 30: desfazer A com B ativa deixa 30 e passa a B a
     lembrança do 20 (B.anterior = 20) — desfazer B depois volta a 20,
     não ao 25 de uma aquisição que já não vale. Na ordem inversa, B
     volta ao 25 e A ao 20. Somas registradas depois (+5 de outra
     aquisição) entram na conta; um ajuste à mão no meio do caminho
     interrompe a corrente e fica como está. */
  /* A primeira substituição ativa depois desta no mesmo alvo, com as
     somas que vieram entre as duas. */
  function seguinteDe(ctx, chave) {
    var somas = 0, achada = null;
    lista(ctx && ctx.depois).some(function (b) {
      b.ganhos.forEach(function (g) {
        g.efeitos.forEach(function (e2) {
          if (achada || !e2.alvo || e2.criado || chaveDoAlvo(e2.alvo) !== chave) return;
          if (typeof e2.delta === "number") somas += e2.delta;
          else if (e2.novo !== undefined) achada = { ef: e2, aq: b };
        });
      });
      return !!achada;
    });
    if (achada) achada.somas = arred(somas);
    return achada;
  }
  function somasDepois(ctx, chave) {
    var somas = 0;
    lista(ctx && ctx.depois).forEach(function (b) {
      b.ganhos.forEach(function (g) { g.efeitos.forEach(function (e2) {
        if (e2.alvo && !e2.criado && typeof e2.delta === "number" && chaveDoAlvo(e2.alvo) === chave) somas += e2.delta;
      }); });
    });
    return arred(somas);
  }
  /* A última substituição ativa ANTES desta no mesmo alvo: o valor que
     ela deixaria (novo + somas entre as duas) e o "antes" dela com as
     mesmas somas — se esta partiu do mesmo "antes", foi feita ao mesmo
     tempo, noutra aba. */
  function anteriorDe(ctx, chave) {
    var l = lista(ctx && ctx.antes), achada = null, somas = 0;
    for (var i = l.length - 1; i >= 0 && !achada; i--) {
      l[i].ganhos.forEach(function (g) { g.efeitos.slice().reverse().forEach(function (e2) {
        if (achada || !e2.alvo || e2.criado || chaveDoAlvo(e2.alvo) !== chave) return;
        if (typeof e2.delta === "number") somas += e2.delta;
        else if (e2.novo !== undefined) achada = { ef: e2, aq: l[i] };
      }); });
    }
    if (!achada) return null;
    var num = function (v) { return typeof v === "number" ? arred(v + somas) : v; };
    return { aq: achada.aq, esperado: num(achada.ef.novo), anteriorMais: num(achada.ef.anterior) };
  }

  /* CADEIA. Desfeita uma soma, o registro do que veio depois no mesmo
     número passa a contar sem ela: o `resultado` das somas seguintes e o
     "antes" da primeira substituição baixam o mesmo tanto. Com Vida 20,
     A +5, B +5 e C define 40: desfazer A deixa B em 25 e C voltando a 25;
     desfazer B depois, C volta a 20.
     Com uma substituição adiante, uma edição à mão no meio do caminho
     interrompe a corrente (25 → digitado 28 → C define 30: desfeita A, C
     continua voltando a 28). Sem substituição adiante, o número inteiro
     baixa, e com ele o registro de todas as somas seguintes. */
  function empurrarCadeia(ctx, chave, ef, ateSubstituicao) {
    var d = ef.delta, prev = typeof ef.resultado === "number" ? ef.resultado : null, inteira = true, parar = false;
    lista(ctx && ctx.depois).forEach(function (b) {
      b.ganhos.forEach(function (g) {
        g.efeitos.forEach(function (e2) {
          if (parar || !e2.alvo || e2.criado || chaveDoAlvo(e2.alvo) !== chave) return;
          var antes = antesDoEfeito(e2), depois = depoisDoEfeito(e2);
          if (ateSubstituicao && prev !== null && antes !== null && !U.iguais(antes, prev)) inteira = false;
          if (typeof e2.delta === "number") {
            if ((inteira || !ateSubstituicao) && typeof e2.resultado === "number") e2.resultado = arred(e2.resultado - d);
          } else if (e2.novo !== undefined) {
            if (inteira && typeof e2.anterior === "number") e2.anterior = arred(e2.anterior - d);
            parar = true;
            return;
          }
          prev = depois;
        });
      });
    });
  }

  /* Desfeita uma DEFINIÇÃO, o número muda d (A define 30, B soma +5:
     desfazer A leva 35 a 25). As somas registradas depois dela passam a
     estar em cima do número novo: o `resultado` delas anda o mesmo d —
     senão uma definição adquirida depois (C define 40, "antes" 25) veria
     em B uma edição à mão e, desfeita B, voltaria a 25 em vez de 20. Com
     uma substituição adiante, só as somas até ela. */
  function moverSomas(ctx, chave, d, ateSubstituicao) {
    if (!d) return;
    var parar = false;
    lista(ctx && ctx.depois).forEach(function (b) {
      b.ganhos.forEach(function (g) {
        g.efeitos.forEach(function (e2) {
          if (parar || !e2.alvo || e2.criado || chaveDoAlvo(e2.alvo) !== chave) return;
          if (typeof e2.delta === "number") { if (typeof e2.resultado === "number") e2.resultado = arred(e2.resultado + d); }
          else if (e2.novo !== undefined && ateSubstituicao) parar = true;
        });
      });
    });
  }

  function reverterEfeito(f, ef, ctx) {
    var a = ef.alvo || {};
    if (a.tipo === "contador") return { texto: "devolve " + (ef.delta > 0 ? "−" : "+") + Math.abs(ef.delta || 0) + " em " + rotuloDoAlvo(f, a) };
    if (ef.criado) {
      var cr = ef.criado;
      if (cr.tipo === "habilidade") {
        var no = acharNo(f.habilidades, cr.id);
        if (!no) return { texto: "a habilidade “" + cr.nome + "” já não estava na ficha", nota: true };
        no.pai.splice(no.i, 1);
        return { texto: "remove a habilidade “" + cr.nome + "”" };
      }
      if (cr.tipo === "pericia") {
        var i = lista(f.pericias).findIndex(function (p) { return p.id === cr.id; });
        if (i < 0) return { texto: "a perícia “" + cr.nome + "” já não estava na ficha", nota: true };
        if (f.pericias.some(function (p) { return p.paiId === cr.id; })) return { texto: "a perícia “" + cr.nome + "” ficou: há subperícias criadas nela depois", nota: true };
        f.pericias.splice(i, 1);
        return { texto: "remove a perícia “" + cr.nome + "”" };
      }
      if (cr.tipo === "dadoExtra" || cr.tipo === "regra") {
        var dono = porId(f.pericias, cr.donoId) || porId(f.atributos, cr.donoId);
        var campo = cr.tipo === "dadoExtra" ? "dadosExtras" : "regras";
        var j = dono ? lista(dono[campo]).findIndex(function (x) { return x.id === cr.id; }) : -1;
        if (j < 0) return { texto: (cr.tipo === "regra" ? "o componente “" : "o dado extra “") + cr.nome + "” já não estava na ficha", nota: true };
        dono[campo].splice(j, 1);
        if (campo === "regras" && !dono.regras.length) delete dono.regras;
        return { texto: (cr.tipo === "regra" ? "remove o componente “" : "remove o dado extra ") + cr.nome + (cr.tipo === "regra" ? "”" : "") + " de " + dono.nome };
      }
    }
    var l = localDoAlvo(f, a);
    if (!l) return { texto: (a.chave || "o alvo") + " não existe mais na ficha — nada a voltar", nota: true };
    var chave = chaveDoAlvo(a);
    /* Um total digitado depois (marcarTotal) estabeleceu o número a partir
       dali: desfazer não mexe nele nem no que veio depois. */
    if (ef.absorvido && (typeof ef.delta === "number" || ef.novo !== undefined))
      return { texto: l.rotulo + " fica " + String(l.obj[l.chave]) + ": o total digitado depois desta aquisição continua valendo" };
    if (typeof ef.delta === "number") {
      /* Uma substituição posterior (B define 30) decide o número: a soma
         desfeita sai do "antes" dela, e o número fica enquanto ela valer. */
      var sub = seguinteDe(ctx, chave);
      empurrarCadeia(ctx, chave, ef, !!sub);
      if (sub) return { texto: l.rotulo + " fica " + String(l.obj[l.chave]) + " enquanto “" + sub.aq.nome + "” estiver ativa; desfeita ela, volta a " + String(sub.ef.anterior) };
      var antes = U.numero(l.obj[l.chave], 0);
      var depois = limiteDoAtual(l, arred(antes - ef.delta));
      l.obj[l.chave] = depois;
      var extra = "";
      if (l.status && l.chave === "maximo" && U.inteiro(l.status.atual, 0) > Math.max(0, depois) && depois > 0) { l.status.atual = depois; extra = " (o atual baixa junto)"; }
      return { texto: l.rotulo + ": " + antes + " → " + l.obj[l.chave] + extra };
    }
    if (ef.novo !== undefined) {
      var numerico = typeof ef.novo === "number";
      var seguinte = seguinteDe(ctx, chave);
      var somas = seguinte ? seguinte.somas : somasDepois(ctx, chave);
      var esperado = numerico ? arred(ef.novo + somas) : ef.novo;
      var mais = function (v) { return numerico && typeof v === "number" ? arred(v + somas) : copia(v); };
      if (seguinte) {
        /* outra substituição veio depois: o número fica. Se ela foi feita
           em cima desta (o "antes" dela é o "depois" desta), herda o
           "antes" desta; se foi feita ao mesmo tempo, noutra aba (o "antes"
           dela é o mesmo desta), já volta ao lugar certo. */
        if (U.iguais(seguinte.ef.anterior, esperado)) {
          if (numerico && typeof ef.anterior === "number") moverSomas(ctx, chave, arred(mais(ef.anterior) - esperado), true);
          seguinte.ef.anterior = mais(ef.anterior);
        }
        else if (!U.iguais(seguinte.ef.anterior, mais(ef.anterior))) return { texto: l.rotulo + " foi alterado à mão antes de “" + seguinte.aq.nome + "”; fica como está", nota: true };
        return { texto: l.rotulo + " fica " + String(l.obj[l.chave]) + " enquanto “" + seguinte.aq.nome + "” estiver ativa; desfeita ela, volta a " + String(seguinte.ef.anterior) };
      }
      if (!U.iguais(l.obj[l.chave], esperado)) return { texto: l.rotulo + " foi alterado depois; fica como está", nota: true };
      /* Uma substituição ANTERIOR ainda ativa, feita ao mesmo tempo noutra
         aba (as duas partiram do mesmo "antes"): é ela que vale agora. */
      var volta = mais(ef.anterior);
      var previa = anteriorDe(ctx, chave);
      if (previa && !U.iguais(ef.anterior, previa.esperado) && U.iguais(ef.anterior, previa.anteriorMais)) {
        volta = numerico && typeof previa.esperado === "number" ? arred(previa.esperado + somas) : copia(previa.esperado);
        var eraP = l.obj[l.chave];
        l.obj[l.chave] = volta;
        if (typeof volta === "number" && typeof eraP === "number") moverSomas(ctx, chave, arred(volta - eraP), false);
        return { texto: l.rotulo + (U.iguais(eraP, volta) ? " fica " + String(volta) : ": " + String(eraP) + " → " + String(volta)) + " — “" + previa.aq.nome + "” continua ativa" };
      }
      var era = l.obj[l.chave];
      l.obj[l.chave] = volta;
      if (typeof volta === "number" && typeof era === "number") moverSomas(ctx, chave, arred(volta - era), false);
      return { texto: l.rotulo + ": " + String(era) + " → " + String(l.obj[l.chave]) };
    }
    return { texto: "nada a voltar em " + l.rotulo, nota: true };
  }

  /* =================================================================
     ESCOLHAS E DISTRIBUIÇÕES
     -----------------------------------------------------------------
     selecao = { alternativas: [ids] } ou { distribuicao: { opcaoId: n } }
     Incompleta não aplica nada: o ganho fica pendente e a tela pede.
     ================================================================= */

  function selecaoCompleta(g, sel) {
    var s = sel || {};
    if (g.tipo === "escolha") {
      var l = lista(s.alternativas);
      var unicos = l.filter(function (x, i) { return l.indexOf(x) === i && porId(g.alternativas, x); });
      return unicos.length === g.quantidade && l.length === g.quantidade;
    }
    if (g.tipo === "distribuicao") {
      var d = obj(s.distribuicao), total = 0, ok = true;
      Object.keys(d).forEach(function (k) {
        var o = porId(g.opcoes, k), n = U.inteiro(d[k], 0);
        if (n < 0 || (n > 0 && !o)) { ok = false; return; }
        if (!o || !n) return;
        if (o.maximo && n > o.maximo) ok = false;
        total += n * o.custo;
      });
      return ok && total === g.pontos;
    }
    return false;
  }

  function aplicarEscolha(f, g, sel, base, opcoes) {
    if (!selecaoCompleta(g, sel)) return falha("A escolha de “" + (g.nome || descreverGanho(f, g)) + "” está incompleta.");
    var efeitos = [];
    if (g.tipo === "escolha") {
      for (var i = 0; i < sel.alternativas.length; i++) {
        var alt = porId(g.alternativas, sel.alternativas[i]);
        for (var j = 0; j < alt.ganhos.length; j++) {
          var x = alt.ganhos[j];
          if (x.tipo === "texto" || x.manual) continue;
          var r = aplicarFixo(f, x, base + "|" + alt.id, opcoes);
          if (!r.ok) return r;
          efeitos.push(r.efeito);
        }
      }
      return { ok: true, efeitos: efeitos, escolhidas: sel.alternativas.slice() };
    }
    var d = {};
    Object.keys(sel.distribuicao).forEach(function (k) { var n = U.inteiro(sel.distribuicao[k], 0); if (n > 0) d[k] = n; });
    var chaves = Object.keys(d);
    for (var k = 0; k < chaves.length; k++) {
      var o = porId(g.opcoes, chaves[k]);
      var vp = analisarValor(f, o.valor);
      if (!vp.ok) return falha((o.nome || rotuloDoAlvo(f, o.alvo)) + ": " + vp.mensagem);
      if (vp.rola) return falha((o.nome || rotuloDoAlvo(f, o.alvo)) + ": o valor por ponto não pode rolar dados.");
      var total = arred(vp.numero * d[chaves[k]]);
      var r2 = aplicarFixo(f, { id: g.id + ":" + o.id, tipo: "fixo", alvo: o.alvo, operacao: "somar", valor: String(total) }, base, opcoes);
      if (!r2.ok) return r2;
      r2.efeito.nota = d[chaves[k]] + " ponto(s)";
      efeitos.push(r2.efeito);
    }
    return { ok: true, efeitos: efeitos, distribuicao: d };
  }

  /* =================================================================
     CONFIRMAR
     -----------------------------------------------------------------
     opcoes = { escolhas: { "<aquisicaoId>|<ref>": selecao }, autor, em,
                rolar(formula, valorDe) }
     Refaz o plano com a ficha de agora: se mudou (outra aba, envio
     repetido), recusa em vez de aplicar duas vezes. Trabalha numa cópia
     e só a devolve se tudo passar.
     ================================================================= */

  var PARTES_ESCRITAS = ["atributos", "status", "defesa", "pericias", "camposCustomizados", "testes", "habilidades", "progressao"];

  function devolver(ficha, trabalho) {
    PARTES_ESCRITAS.forEach(function (k) { if (trabalho[k] !== undefined) ficha[k] = trabalho[k]; });
  }

  function registrarPasso(f, m, passo, opcoes, motivoForcado) {
    var aq = {
      id: passo.id, tipo: passo.tipo, nome: passo.nome,
      modo: m.manual ? "texto" : "aplicado", motivo: motivoForcado || passo.motivo,
      ganhos: [], autor: autor(opcoes), em: agora(opcoes), modeloRev: m.rev, ativa: true,
    };
    if (passo.tipo === "etapa") { aq.eixoId = passo.eixoId; aq.valor = passo.valor; aq.geracao = passo.geracao; }
    else { aq.melhoriaId = passo.melhoriaId; aq.vez = passo.vez; }
    if (passo.custo && !motivoForcado) aq.custo = copia(passo.custo);
    /* entra antes dos ganhos: uma fórmula com @NIV já vê o patamar novo */
    f.progressao.estado.aquisicoes.push(aq);
    var incorporado = opcoes && opcoes.incorporado;
    if (incorporado) aq.modo = "incorporado";
    for (var i = 0; i < passo._itens.length; i++) {
      var it = passo._itens[i], g = it.ganho;
      /* prévia cumulativa: o ganho é descrito com a ficha como ela fica
         até aqui (as etapas anteriores e os ganhos de cima já entraram) */
      if (opcoes && opcoes.previas) opcoes.previas.push(planejarGanho(f, m, it));
      var reg = { ref: it.ref, tipo: g.tipo, origem: it.origem, resumo: descreverGanho(f, g, m), efeitos: [] };
      if (g.nome) reg.nome = g.nome;
      if (incorporado) reg.estado = "incorporado";
      else if (ehManual(g, it.dono, m)) reg.estado = "manual";
      else if (g.tipo === "fixo") {
        var r = aplicarFixo(f, g, aq.id + "|" + it.ref, opcoes);
        if (!r.ok) return falha(it.origem + ": " + r.mensagem);
        reg.efeitos = [r.efeito]; reg.estado = "aplicado";
      } else {
        var sel = opcoes && opcoes.escolhas ? opcoes.escolhas[passo.id + "|" + it.ref] : null;
        if (sel && selecaoCompleta(g, sel)) {
          var rs = aplicarEscolha(f, g, sel, aq.id + "|" + it.ref, opcoes);
          if (!rs.ok) return falha(it.origem + ": " + rs.mensagem);
          if (opcoes && opcoes.previas) {
            var mostrado = resultadoDosEfeitos(f, rs.efeitos);
            if (mostrado) opcoes.previas[opcoes.previas.length - 1].resultado = mostrado;
          }
          reg.estado = "concluida"; reg.efeitos = rs.efeitos;
          if (rs.escolhidas) reg.escolhidas = rs.escolhidas;
          if (rs.distribuicao) reg.distribuicao = rs.distribuicao;
        } else reg.estado = "pendente";
      }
      aq.ganhos.push(reg);
    }
    return { ok: true, aquisicao: aq };
  }

  /* "Vida (máximo): 20 → 24" para os efeitos numéricos de uma escolha. */
  function resultadoDosEfeitos(f, efeitos) {
    return efeitos.map(function (ef) {
      var a = depoisDoEfeito(ef), b = antesDoEfeito(ef);
      if (a === null || b === null || !ef.alvo || ef.alvo.tipo === "contador") return "";
      var l = localDoAlvo(f, ef.alvo);
      return l ? l.rotulo + ": " + b + " → " + a : "";
    }).filter(Boolean).join("; ");
  }
  /* "+4 em Vida (máximo)" — o ganho como entrou. */
  function descreverEfeito(f, ef) {
    var l = ef.alvo ? localDoAlvo(f, ef.alvo) : null;
    var rot = l ? l.rotulo : rotuloDoAlvo(f, ef.alvo || {});
    if (ef.novo !== undefined) return "Substituir " + rot + " por " + String(ef.novo);
    var v = typeof ef.valor === "number" ? Math.round(ef.valor) : ef.delta;
    return (v < 0 ? "−" + Math.abs(v) : "+" + v) + " em " + rot;
  }

  /* O plano que a pessoa conferiu é o que ela autoriza: a confirmação
     usa os passos dele (até onde "Confirmar até" cortou), não um plano
     novo gerado no clique. Já registrado (outra aba, reenvio): recusa.
     Mudou o que a conferência mostrava: recusa com `mudou` e a tela
     confere de novo. */
  function confirmar(ficha, plano, opcoes) {
    var o = opcoes || {};
    if (!plano || !plano.passos || !plano.passos.length) return falha("Não há nada para confirmar.");
    var m = modeloDe(ficha);
    if (!m) return falha("A ficha não tem modelo de progressão.");
    var registrada = plano.passos.filter(function (p) { return aquisicoes(ficha).some(function (a) { return a.id === p.id; }); })[0];
    if (registrada) return { ok: false, repetida: true, mensagem: plano.tipo === "compra"
      ? "Esta compra já foi registrada (talvez em outra aba) — nada foi cobrado nem aplicado de novo. Para comprar outra vez, abra uma conferência nova."
      : "“" + registrada.nome + "” já foi registrada (talvez em outra aba) — nada foi aplicado de novo." };
    if (plano.impedimentos && plano.impedimentos.length) return falha(plano.impedimentos[0]);
    var ultimo = plano.passos[plano.passos.length - 1];
    var novo = plano.tipo === "compra" ? planejarCompra(ficha, plano.melhoriaId, { escolhas: o.escolhas }) : planejarEvolucao(ficha, plano.eixoId, { manual: plano.manual, ate: ultimo.valor, escolhas: o.escolhas });
    if (!novo.ok) return { ok: false, mudou: true, mensagem: (novo.impedimentos[0] || (novo.proxima && novo.proxima.texto) || "A ficha mudou desde a conferência.") + " Nada foi aplicado; confira de novo." };
    if (!conferem(novo.passos, plano.passos)) return { ok: false, mudou: true, mensagem: "O que esta conferência mostrava mudou (ganho, custo, contador, alvo ou escolha). Nada foi aplicado; confira de novo antes de confirmar." };
    /* ETAPA A ETAPA. Cada etapa depois da primeira é planejada de novo com
       a ficha como as anteriores a deixaram de verdade (o dado já rolado,
       a escolha aplicada): requisito e custo valem com esse estado. Se a
       Força sorteada não cumpre mais "Força ≥ 3", a evolução para ali —
       a etapa e as seguintes ficam de fora, sem efeito e sem custo — e o
       motivo volta em `parou`. */
    var trabalho = copia(ficha);
    var feitas = [], parou = null;
    for (var i = 0; i < plano.passos.length; i++) {
      var visto = plano.passos[i], passo = novo.passos[i];
      if (i > 0 && plano.tipo !== "compra") {
        var re = planejarEvolucao(trabalho, plano.eixoId, { manual: plano.manual, ate: visto.valor, escolhas: o.escolhas });
        passo = re.passos[0];
        var porDef = visto.depende && visto.depende.length;
        if (!passo || re.impedimentos.length || passo.id !== visto.id || (porDef ? passo.digitalDef !== visto.digitalDef : vistaDe(passo) !== vistaDe(visto))) {
          var porque = re.impedimentos[0] || (re.proxima && re.proxima.texto) || "a etapa mudou com o resultado anterior.";
          parou = "A evolução parou em “" + feitas[feitas.length - 1].nome + "”. " + visto.nome + (plano.passos.length - i > 1 ? " e as seguintes ficaram" : " ficou") + " de fora, sem efeito nem custo. " + porque;
          break;
        }
      }
      var r = registrarPasso(trabalho, m, passo, o);
      if (!r.ok) return r;
      /* o que a pessoa autorizou: a definição do passo e os números que
         ele deu com a ficha de verdade (+@FOR com Força 2 é +2). A mescla
         entre abas confere de novo contra o modelo e a ficha do servidor. */
      r.aquisicao.digital = passo.digital;
      r.aquisicao.digitalDef = passo.digitalDef;
      feitas.push(r.aquisicao);
    }
    devolver(ficha, trabalho);
    var pendentes = feitas.reduce(function (s, a) { return s + a.ganhos.filter(function (g) { return g.estado === "pendente"; }).length; }, 0);
    var saida = { ok: true, aquisicoes: feitas.map(function (a) { return a.id; }), pendentes: pendentes };
    if (parou) saida.parou = parou;
    return saida;
  }

  /* O plano de agora confere com o que a pessoa viu? A etapa que a
     conferência marcou como dependente de dado ou escolha pendente é
     conferida pela definição; as outras, pela digital inteira. */
  function conferem(novos, vistos) {
    if (novos.length !== vistos.length) return false;
    return vistos.every(function (v, i) {
      var n = novos[i];
      if (!n || n.id !== v.id) return false;
      return v.depende && v.depende.length ? n.digitalDef === v.digitalDef : vistaDe(n) === vistaDe(v);
    });
  }

  function acharAtiva(ficha, id) { return ativas(ficha).filter(function (a) { return a.id === id; })[0] || null; }
  /* As aquisições ativas registradas depois desta, na ordem do registro. */
  function depoisDe(ficha, aq) {
    var l = aquisicoes(ficha), i = l.indexOf(aq);
    return i < 0 ? [] : l.slice(i + 1).filter(function (b) { return b.ativa !== false; });
  }
  /* As ativas antes e depois desta: o desfazer precisa das duas para
     saber o que ainda define o número. */
  function contextoDe(ficha, aq) {
    var l = aquisicoes(ficha), i = l.indexOf(aq);
    return {
      antes: i < 0 ? [] : l.slice(0, i).filter(function (b) { return b.ativa !== false; }),
      depois: depoisDe(ficha, aq),
    };
  }

  function resolverEscolha(ficha, aquisicaoId, ref, selecao, opcoes) {
    var m = modeloDe(ficha);
    var aq = acharAtiva(ficha, aquisicaoId);
    if (!aq) return falha("Esta aquisição não está mais ativa.");
    var reg = aq.ganhos.filter(function (g) { return g.ref === ref; })[0];
    if (!reg) return falha("Este ganho não existe na aquisição.");
    if (reg.estado !== "pendente") return { ok: false, repetida: true, mensagem: "Esta escolha já foi feita." };
    var achado = ganhoPorRef(m, ref);
    if (!achado || !achado.ganho) return falha("O modelo não tem mais esta escolha. Revise o modelo ou registre à mão.");
    var trabalho = copia(ficha);
    var aqT = acharAtiva(trabalho, aquisicaoId);
    var regT = aqT.ganhos.filter(function (g) { return g.ref === ref; })[0];
    var r = aplicarEscolha(trabalho, achado.ganho, selecao, aquisicaoId + "|" + ref, opcoes);
    if (!r.ok) return r;
    regT.estado = "concluida"; regT.efeitos = r.efeitos;
    if (r.escolhidas) regT.escolhidas = r.escolhidas;
    if (r.distribuicao) regT.distribuicao = r.distribuicao;
    devolver(ficha, trabalho);
    return { ok: true };
  }

  /* Correção de uma escolha já feita: volta o que ela pôs, guarda o
     registro anterior e aplica a nova. */
  function revisarEscolha(ficha, aquisicaoId, ref, selecao, opcoes) {
    var m = modeloDe(ficha);
    var aq = acharAtiva(ficha, aquisicaoId);
    if (!aq) return falha("Esta aquisição não está mais ativa.");
    var achado = ganhoPorRef(m, ref);
    if (!achado || !achado.ganho) return falha("O modelo não tem mais esta escolha.");
    var trabalho = copia(ficha);
    var aqT = acharAtiva(trabalho, aquisicaoId);
    var regT = aqT.ganhos.filter(function (g) { return g.ref === ref; })[0];
    if (!regT || regT.estado !== "concluida") return falha("Só uma escolha concluída pode ser revisada.");
    var antes = copia(regT);
    var ctxR = contextoDe(trabalho, aqT);
    var notas = regT.efeitos.slice().reverse().map(function (ef) { return reverterEfeito(trabalho, ef, ctxR); });
    var gen = (aqT.revisoes || []).filter(function (x) { return x.ref === ref; }).length + 1;
    var r = aplicarEscolha(trabalho, achado.ganho, selecao, aquisicaoId + "|" + ref + "|rev" + gen, opcoes);
    if (!r.ok) return r;
    aqT.revisoes = lista(aqT.revisoes).concat([{ em: agora(opcoes), autor: autor(opcoes), ref: ref, motivo: txt(opcoes && opcoes.motivo, 300), antes: antes }]).slice(-MAX.revisoes);
    regT.efeitos = r.efeitos;
    delete regT.escolhidas; delete regT.distribuicao;
    if (r.escolhidas) regT.escolhidas = r.escolhidas;
    if (r.distribuicao) regT.distribuicao = r.distribuicao;
    devolver(ficha, trabalho);
    return { ok: true, notas: notas.filter(function (n) { return n.nota; }).map(function (n) { return n.texto; }) };
  }

  /* =================================================================
     DESFAZER — com o impacto antes
     ================================================================= */

  function impactoDeDesfazer(ficha, aquisicaoId) {
    var m = modeloDe(ficha);
    var aq = acharAtiva(ficha, aquisicaoId);
    if (!aq) return { ok: false, impedimentos: ["Esta aquisição não está mais ativa."], efeitos: [], avisos: [] };
    var imp = [], avisos = [];
    if (aq.tipo === "etapa") {
      var depois = ativas(ficha).filter(function (a) { return a.tipo === "etapa" && a.eixoId === aq.eixoId && a.valor > aq.valor + 0.0001; });
      if (depois.length) imp.push("Desfaça antes " + depois.map(function (a) { return "“" + a.nome + "”"; }).join(", ") + ": as etapas voltam de cima para baixo.");
    }
    /* dependências: requisitos de outras aquisições que citam esta */
    var e = aq.tipo === "etapa" ? eixoDe(m, aq.eixoId) : null;
    var et = e ? etapaNa(e, aq.valor) : null;
    var idsDela = aq.tipo === "compra" ? [aq.melhoriaId] : (et ? [et.id] : []);
    ativas(ficha).forEach(function (b) {
      if (b.id === aq.id) return;
      var req = null;
      if (b.tipo === "compra") { var mb = melhoriaDe(m, b.melhoriaId); req = mb && mb.requisitos; }
      else { var eb = eixoDe(m, b.eixoId), etb = eb ? etapaNa(eb, b.valor) : null; req = etb && etb.requisitos; }
      var cita = false;
      percorrerRequisito(req, function (c) {
        if (c.fonte === "aquisicao" && idsDela.indexOf(c.alvo) >= 0) cita = true;
        if (aq.tipo === "etapa" && c.fonte === "eixo" && c.alvo === aq.eixoId && Number(c.valor) > (valorDoEixo(ficha, aq.eixoId) - (e ? e.passo : 1)) - 0.0001 && Number(c.valor) <= aq.valor + 0.0001) cita = true;
      });
      if (cita) avisos.push("“" + b.nome + "” dependia desta aquisição; ela continua registrada.");
    });
    var trabalho = copia(ficha);
    var efeitos = [];
    /* O patamar do eixo volta junto (é derivado das etapas ativas). */
    if (e) {
      var antesE = valorDoEixo(ficha, e.id);
      var tE = copia(ficha);
      acharAtiva(tE, aquisicaoId).ativa = false;
      var depoisE = valorDoEixo(tE, e.id);
      if (Math.abs(depoisE - antesE) > 0.0001) efeitos.push({ texto: e.nome + ": " + rotuloDoValor(e, antesE) + " → " + rotuloDoValor(e, depoisE) });
    }
    var aqCopia = acharAtiva(trabalho, aquisicaoId);
    var ctxI = contextoDe(trabalho, aqCopia);
    aqCopia.ganhos.slice().reverse().forEach(function (g) {
      if (g.estado === "pendente") { efeitos.push({ texto: "escolha pendente “" + (g.nome || g.resumo) + "” deixa de existir" }); return; }
      g.efeitos.slice().reverse().forEach(function (ef) { efeitos.push(reverterEfeito(trabalho, ef, ctxI)); });
    });
    if (aq.custo) {
      var c = contadorDe(m, aq.custo.contadorId);
      if (c) efeitos.push({ texto: "devolve " + rotuloDoContador(c, aq.custo.valor) + " a " + c.nome });
    }
    /* contador que ficaria negativo */
    var aqT = acharAtiva(trabalho, aquisicaoId);
    aqT.ativa = false;
    lista(m.contadores).forEach(function (c) {
      var v = valorDoContador(trabalho, c.id);
      if (v < 0 && valorDoContador(ficha, c.id) >= 0) avisos.push(c.nome + " fica negativo (" + rotuloDoContador(c, v) + "): os pontos que esta aquisição deu já foram gastos.");
    });
    return { ok: !imp.length, impedimentos: imp, efeitos: efeitos, avisos: avisos, notas: efeitos.filter(function (x) { return x.nota; }).map(function (x) { return x.texto; }) };
  }

  /* TOTAL DIGITADO. Os campos da ficha chamam isto quando a pessoa
     digita um número (UI.passo ao digitar, UI.campo): o número passa a
     valer daquele momento em diante. Cada efeito ativo que já mexeu nesse
     número fica `absorvido` — desfazer a aquisição depois devolve o custo
     e reverte o resto, mas não tira o +5 do 28 digitado. Os botões − e +
     são ajuste relativo e não chamam: desfazer tira a diferença. Um
     histórico sem a marca (antigo, ou editado por outro caminho) desfaz
     pela diferença, como antes. Devolve quantos efeitos marcou. */
  function marcarTotal(ficha, obj, chave) {
    if (!bloco(ficha) || !obj) return 0;
    var n = 0;
    ativas(ficha).forEach(function (aq) {
      aq.ganhos.forEach(function (g) {
        g.efeitos.forEach(function (ef) {
          if (!ef.alvo || ef.criado || ef.absorvido || ef.alvo.tipo === "contador") return;
          if (typeof ef.delta !== "number" && typeof ef.novo !== "number") return;
          var l = localDoAlvo(ficha, ef.alvo);
          if (l && l.obj === obj && l.chave === chave) { ef.absorvido = true; n++; }
        });
      });
    });
    return n;
  }

  function desfazer(ficha, aquisicaoId, opcoes) {
    var imp = impactoDeDesfazer(ficha, aquisicaoId);
    if (!imp.ok) return falha(imp.impedimentos[0]);
    var trabalho = copia(ficha);
    var aq = acharAtiva(trabalho, aquisicaoId);
    var ctxD = contextoDe(trabalho, aq);
    aq.ganhos.slice().reverse().forEach(function (g) { g.efeitos.slice().reverse().forEach(function (ef) { reverterEfeito(trabalho, ef, ctxD); }); });
    aq.ativa = false;
    aq.desfeita = { autor: autor(opcoes), em: agora(opcoes), motivo: txt(opcoes && opcoes.motivo, 300) };
    devolver(ficha, trabalho);
    return { ok: true, notas: imp.notas };
  }

  /* =================================================================
     LANÇAMENTOS DOS CONTADORES
     ================================================================= */

  function lancar(ficha, contadorId, valor, motivo, opcoes) {
    var m = modeloDe(ficha);
    var c = contadorDe(m, contadorId);
    if (!c) return falha("Este contador não existe.");
    var v = num(valor, 0);
    if (!v) return falha("Informe um valor diferente de zero.");
    var id = (opcoes && opcoes.id) || idNovo();
    var est = ficha.progressao.estado;
    if (est.lancamentos.some(function (l) { return l.id === id; })) return { ok: false, repetida: true, mensagem: "Este lançamento já foi registrado." };
    var novo = { id: id, contadorId: c.id, valor: v, motivo: txt(motivo, 200), autor: autor(opcoes), em: agora(opcoes) };
    if (opcoes && opcoes.estornoDe) novo.estornoDe = txt(opcoes.estornoDe, 80);
    est.lancamentos.push(novo);
    return { ok: true, id: id, valor: valorDoContador(ficha, c.id) };
  }

  /* Quem estorna quem, pelo vínculo (estornoDe). Dois créditos iguais,
     com o mesmo motivo, são dois lançamentos: estornar um não marca o
     outro. Um estorno antigo cujo vínculo não pode ser verificado (uma
     cópia que trocou os ids antes do vínculo existir) fica `semVinculo`,
     e os lançamentos que ele poderia desfazer ficam `ambiguo` — a tela
     avisa; nada é decidido pelo motivo nem pelo valor. */
  function vinculosDeEstorno(ficha) {
    var est = estadoDe(ficha);
    var l = est ? lista(est.lancamentos) : [];
    var saida = {};
    l.forEach(function (x) { saida[x.id] = { estornadoPor: null, estornoDe: x.estornoDe || null, semVinculo: false, ambiguo: false }; });
    l.forEach(function (x) { if (x.estornoDe && saida[x.estornoDe]) saida[x.estornoDe].estornadoPor = x.id; });
    var soltos = l.filter(function (x) { return !x.estornoDe && (/^est-/.test(x.id) || /^Estorno: /.test(x.motivo || "")); });
    soltos.forEach(function (x) { saida[x.id].semVinculo = true; });
    l.forEach(function (x) {
      var s = saida[x.id];
      if (s.semVinculo || s.estornoDe || s.estornadoPor) return;
      s.ambiguo = soltos.some(function (y) { return y.contadorId === x.contadorId && Math.abs(y.valor + x.valor) < 0.005; });
    });
    return saida;
  }

  /* Correção de um lançamento: um lançamento ao contrário, que deixa o
     original no histórico e aponta para ele (estornoDe). */
  function estornar(ficha, lancamentoId, opcoes) {
    var est = estadoDe(ficha);
    var l = est ? porId(est.lancamentos, lancamentoId) : null;
    if (!l) return falha("Lançamento não encontrado.");
    var v = vinculosDeEstorno(ficha)[l.id];
    if (v.estornoDe || v.semVinculo) return falha("Este lançamento já é um estorno. Para corrigi-lo, faça um lançamento novo.");
    var id = "est-" + hash(lancamentoId);
    if (v.estornadoPor || porId(est.lancamentos, id)) return { ok: false, repetida: true, mensagem: "Este lançamento já foi estornado." };
    return lancar(ficha, l.contadorId, -l.valor, "Estorno: " + (l.motivo || "lançamento de " + String(l.valor)), Object.assign({}, opcoes, { id: id, estornoDe: l.id }));
  }

  /* =================================================================
     RELIGAR UM MODELO A UMA FICHA
     -----------------------------------------------------------------
     O modelo guarda o id do alvo e o nome/sigla dele (`chave`). Na mesma
     ficha, o id vale (renomear não rompe). Noutra ficha — modelo vindo
     do Homebrew ou de outro personagem — o id não existe e o alvo é
     procurado pelo nome: o que for achado aparece na prévia ("Energia →
     recurso Energia desta ficha"); o que não for, também, como falta.
     Nada é redirecionado em silêncio.
     ================================================================= */

  function listaDoTipo(ficha, tipo) {
    return { atributo: ficha.atributos, status: ficha.status, pericia: ficha.pericias, custom: ficha.camposCustomizados, campo: camposAux(ficha), defesa: ficha.defesa && ficha.defesa.campos }[tipo];
  }
  function chaveDoItem(tipo, x) { return tipo === "atributo" ? x.sigla : x.nome; }
  function acharPorChave(ficha, tipo, k) {
    var alvo = chave(k);
    if (!alvo) return null;
    var l = lista(listaDoTipo(ficha, tipo));
    return l.filter(function (x) { return chave(chaveDoItem(tipo, x)) === alvo; })[0] || l.filter(function (x) { return chave(x.nome) === alvo; })[0] || null;
  }

  function percorrerAlvos(m, fn) {
    function ganhos(l, onde) {
      lista(l).forEach(function (g) {
        if (g.tipo === "fixo") fn(g.alvo, onde + " › " + (g.nome || "ganho"), g);
        if (g.tipo === "escolha") g.alternativas.forEach(function (a) { ganhos(a.ganhos, onde + " › " + a.nome); });
        if (g.tipo === "distribuicao") g.opcoes.forEach(function (o) { fn(o.alvo, onde + " › " + (o.nome || "distribuição"), null); });
      });
    }
    lista(m.eixos).forEach(function (e) {
      e.etapas.forEach(function (et) { ganhos(et.ganhos, e.nome + " › " + (et.nome || rotuloDoValor(e, et.valor))); });
      e.repeticoes.forEach(function (r) { ganhos(r.ganhos, e.nome + " › " + (r.nome || "repetição")); });
    });
    lista(m.melhorias).forEach(function (x) { ganhos(x.ganhos, x.nome); });
  }
  function percorrerRequisitos(m, fn) {
    lista(m.eixos).forEach(function (e) { e.etapas.forEach(function (et) { percorrerRequisito(et.requisitos, function (c) { fn(c, e.nome + " › " + (et.nome || rotuloDoValor(e, et.valor))); }); }); });
    lista(m.melhorias).forEach(function (x) { percorrerRequisito(x.requisitos, function (c) { fn(c, x.nome); }); });
  }

  function religarModelo(modelo, ficha) {
    var m = normalizarModelo(copia(modelo));
    var religados = [], faltando = [];
    function resolver(tipo, id, k, onde, aplicar) {
      if (tipo === "defesa" && DEFESA_FIXA[id]) return;
      var l = listaDoTipo(ficha, tipo);
      if (!l) return;
      var atual = porId(l, id);
      if (atual) { aplicar(atual.id, chaveDoItem(tipo, atual)); return; }
      var achado = acharPorChave(ficha, tipo, k);
      if (achado) { aplicar(achado.id, chaveDoItem(tipo, achado)); religados.push({ onde: onde, chave: k, para: achado.nome }); return; }
      faltando.push({ onde: onde, chave: k || "(sem nome)", tipo: tipo });
    }
    percorrerAlvos(m, function (a, onde, g) {
      if (!a || !a.tipo || ALVOS[a.tipo].semId || a.tipo === "contador") {
        if (g && a && a.tipo === "novaPericia" && g.concessao && (g.concessao.atributoId || g.concessao.atributoChave)) {
          resolver("atributo", g.concessao.atributoId, g.concessao.atributoChave, onde, function (id, k) { g.concessao.atributoId = id; g.concessao.atributoChave = k; });
        }
        return;
      }
      resolver(a.tipo, a.id, a.chave, onde, function (id, k) { a.id = id; a.chave = k; });
      if (a.tipo === "campo" && a.periciaId && !porId(ficha.pericias, a.periciaId)) delete a.periciaId;
    });
    percorrerRequisitos(m, function (c, onde) {
      if (["atributo", "status", "pericia", "custom", "campo"].indexOf(c.fonte) < 0) return;
      resolver(c.fonte, c.alvo, c.chave, onde, function (id, k) { c.alvo = id; c.chave = k; });
    });
    return { modelo: m, religados: religados, faltando: faltando };
  }

  /* As partes do modelo que citam um alvo da ficha — para a tela de
     excluir mostrar as dependências antes. */
  function dependenciasDoAlvo(ficha, id) {
    var m = modeloDe(ficha);
    if (!m || !id) return [];
    var saida = [];
    percorrerAlvos(m, function (a, onde) { if (a && (a.id === id || a.periciaId === id)) saida.push(onde); });
    percorrerRequisitos(m, function (c, onde) { if (c.alvo === id) saida.push(onde + " (requisito)"); });
    ativas(ficha).forEach(function (aq) {
      aq.ganhos.forEach(function (g) { g.efeitos.forEach(function (ef) { if (ef.alvo && ef.alvo.id === id && (typeof ef.delta === "number" || ef.novo !== undefined)) saida.push("Aquisição “" + aq.nome + "” (o que ela aplicou não poderá ser desfeito ali)"); }); });
    });
    return saida.filter(function (x, i, l) { return l.indexOf(x) === i; });
  }

  /* =================================================================
     ADOTAR UM MODELO (ficha nova, ficha existente ou patamar avançado)
     -----------------------------------------------------------------
     opcoes = { patamares: { eixoId: valor }, modo: "incorporados" |
                "aplicar", escolhas }
     "incorporados": a ficha já tem os ganhos anteriores — as etapas até
     o patamar ficam no histórico como incorporadas, sem tocar em número
     nenhum. "aplicar": os ganhos das etapas até o patamar entram agora
     (escolhas ficam pendentes, sem custo). A prévia vem antes; a ficha só
     muda em adotar().
     ================================================================= */

  function planejarAdocao(ficha, modelo, opcoes) {
    var o = opcoes || {};
    var r = religarModelo(modelo, ficha);
    var m = r.modelo;
    var anterior = modeloDe(ficha);
    var temHistorico = aquisicoes(ficha).length > 0 || lista(estadoDe(ficha) && estadoDe(ficha).lancamentos).length > 0;
    var simul = copia(ficha);
    simul.progressao = { versao: VERSAO, modelo: m, estado: estadoVazio(m) };
    var passos = [], imp = [];
    var problemas = erros(validarModelo(m, simul));
    m.eixos.forEach(function (e) {
      var alvo = o.patamares && o.patamares[e.id] !== undefined ? num(o.patamares[e.id], e.inicial) : e.inicial;
      if (alvo < e.inicial - 0.0001) { imp.push(e.nome + ": o patamar não pode ficar abaixo do inicial (" + rotuloDoValor(e, e.inicial) + ")."); return; }
      if (e.maximo !== null && alvo > e.maximo + 0.0001) { imp.push(e.nome + ": o patamar passa do máximo."); return; }
      if (!naGrade(e, alvo)) { imp.push(e.nome + ": o patamar " + rotuloDoValor(e, alvo) + " fica fora da sequência do eixo."); return; }
      for (var v = proximaPosicao(e, e.inicial); v !== null && v <= alvo + 0.0001; v = proximaPosicao(e, v)) {
        var gp = ganhosDaPosicao(m, e, v);
        var et = gp.etapa;
        var ids = { id: "aq-" + hash("etapa|" + e.id + "|" + v + "|1"), geracao: 1 };
        var passo = {
          tipo: "etapa", id: ids.id, geracao: 1, eixoId: e.id, valor: v, rotulo: rotuloDoValor(e, v), nome: nomeDaPosicao(e, v), etapaId: et ? et.id : "",
          descricao: et && et.descricao || "", manual: !!(m.manual || (et && et.manual)), motivo: "adocao", custo: null,
          ganhos: gp.ganhos.map(function (it) { return planejarGanho(simul, m, it); }), _itens: gp.ganhos,
        };
        passos.push(passo);
        if (o.modo === "aplicar") {
          var probl = impedimentosDosGanhos(simul, m, gp.ganhos);
          imp = imp.concat(probl);
          /* Aplicar os ganhos anteriores: cada etapa entra na cópia antes
             da próxima, na ordem em que adotar() aplica — @NIV do nível 2 já
             vê o nível 2, o +5 do nível 3 parte do que o nível 2 deixou
             (20 → 22 → 27). Sem sortear: o dado fica para a confirmação. */
          if (!probl.length) {
            var previas = [];
            var rs = registrarPasso(simul, m, passo, { simular: true, previas: previas }, "adocao");
            if (rs.ok) passo.ganhos = previas;
            else imp.push(rs.mensagem);
          }
        }
      }
    });
    if (o.modo === "aplicar") problemas.forEach(function (p) { if (passos.length) imp.push(p.onde + ": " + p.mensagem); });
    var vistos = {};
    imp = imp.filter(function (x) { if (vistos[x]) return false; vistos[x] = true; return true; });
    var modo = o.modo === "aplicar" ? "aplicar" : "incorporados";
    var antes = estadoAntesDaAdocao(ficha);
    return {
      id: "ad-" + hash(JSON.stringify([antes, m.id, m.rev, passos.map(function (p) { return p.id; }), modo, hash(JSON.stringify(semDescricao(m)))])), antes: antes,
      ok: !imp.length, modelo: m, modo: modo, passos: passos, impedimentos: imp,
      religados: r.religados, faltando: r.faltando, problemas: problemas,
      substitui: !!anterior, mesmoModelo: !!(anterior && anterior.id === m.id), arquiva: temHistorico,
    };
  }

  /* O que a prévia da adoção viu: o modelo em uso e o histórico dele.
     Muda depois de adotar — o reenvio da mesma prévia é reconhecido
     pelo id gravado em estado.adocao, antes desta conta. */
  function estadoAntesDaAdocao(ficha) {
    var b = bloco(ficha);
    if (!b) return "";
    return hash(JSON.stringify([b.modelo ? b.modelo.id : "", b.modelo ? b.modelo.rev : 0, aquisicoes(ficha).map(function (a) { return [a.id, a.ativa]; }),
      lista(b.estado && b.estado.lancamentos).map(function (l) { return l.id; }), b.estado && b.estado.adocao ? b.estado.adocao.id : ""]));
  }

  function adotar(ficha, plano, opcoes) {
    if (!plano || !plano.modelo) return falha("Não há modelo para aplicar.");
    var atual = estadoDe(ficha);
    if (plano.id && atual && atual.adocao && atual.adocao.id === plano.id) return { ok: false, repetida: true, mensagem: "Este modelo já foi aplicado com esta prévia — nada foi aplicado nem arquivado de novo." };
    if (plano.impedimentos && plano.impedimentos.length) return falha(plano.impedimentos[0]);
    if (plano.antes !== undefined && plano.antes !== estadoAntesDaAdocao(ficha)) return { ok: false, mudou: true, mensagem: "A progressão desta ficha mudou desde a prévia. Nada foi aplicado; confira de novo." };
    var trabalho = copia(ficha);
    var antes = bloco(trabalho);
    var estado = estadoVazio(plano.modelo);
    var arquivados = antes && antes.estado ? lista(antes.estado.arquivados).slice() : [];
    if (antes && antes.estado && (antes.estado.aquisicoes.length || antes.estado.lancamentos.length)) {
      arquivados.push({ id: plano.id ? "arq-" + hash(plano.id) : idNovo(), modeloNome: antes.modelo ? antes.modelo.nome : "Progressão", em: agora(opcoes), autor: autor(opcoes), lancamentos: antes.estado.lancamentos, aquisicoes: antes.estado.aquisicoes });
    }
    if (arquivados.length) estado.arquivados = arquivados.slice(-10);
    if (plano.id) estado.adocao = { id: plano.id, em: agora(opcoes), autor: autor(opcoes) };
    trabalho.progressao = { versao: VERSAO, modelo: copia(plano.modelo), estado: estado };
    var m = trabalho.progressao.modelo;
    var o = Object.assign({}, opcoes, { incorporado: plano.modo !== "aplicar" });
    for (var i = 0; i < plano.passos.length; i++) {
      var passo = plano.passos[i];
      var e = eixoDe(m, passo.eixoId);
      var gp = ganhosDaPosicao(m, e, passo.valor);
      var r = registrarPasso(trabalho, m, Object.assign({}, passo, { _itens: gp.ganhos }), o, "adocao");
      if (!r.ok) return r;
    }
    devolver(ficha, trabalho);
    return { ok: true, aquisicoes: plano.passos.length };
  }

  /* =================================================================
     ATUALIZAR UM MODELO REUTILIZADO
     -----------------------------------------------------------------
     O que já foi aplicado fica como está: mudar o modelo não reaplica
     nem retira nada. O impacto lista o que mudou e o que isso significa
     para esta ficha; a troca só acontece em atualizarModelo().
     ================================================================= */

  function diferencas(antigo, novo, ficha) {
    var saida = [];
    function nomes(l, f) { var x = {}; lista(l).forEach(function (i) { x[i.id] = f(i); }); return x; }
    function comparar(rotulo, la, ln, f) {
      var a = nomes(la, f), n = nomes(ln, f);
      Object.keys(n).forEach(function (id) { if (!a[id]) saida.push({ tipo: "novo", texto: rotulo + " nova: " + n[id] }); });
      Object.keys(a).forEach(function (id) { if (!n[id]) saida.push({ tipo: "removido", id: id, texto: rotulo + " removida: " + a[id] }); });
      lista(ln).forEach(function (x) {
        var y = porId(la, x.id);
        if (y && !U.iguais(y, x)) saida.push({ tipo: "alterado", id: x.id, texto: rotulo + " alterada: " + f(x) });
      });
    }
    var eixosA = lista(antigo && antigo.eixos), eixosN = lista(novo.eixos);
    comparar("Eixo", eixosA.map(function (e) { return Object.assign({}, e, { etapas: [], repeticoes: [] }); }), eixosN.map(function (e) { return Object.assign({}, e, { etapas: [], repeticoes: [] }); }), function (e) { return e.nome; });
    eixosN.concat(eixosA).forEach(function (e, i, l) {
      if (l.findIndex(function (x) { return x.id === e.id; }) !== i) return;
      var a = porId(eixosA, e.id), n = porId(eixosN, e.id);
      var ref = n || a;
      comparar("Etapa", a ? a.etapas : [], n ? n.etapas : [], function (et) { return ref.nome + " › " + (et.nome || rotuloDoValor(ref, et.valor)); });
      comparar("Repetição", a ? a.repeticoes : [], n ? n.repeticoes : [], function (r) { return ref.nome + " › " + (r.nome || "repetição"); });
    });
    comparar("Melhoria", antigo && antigo.melhorias, novo.melhorias, function (x) { return x.nome; });
    comparar("Contador", antigo && antigo.contadores, novo.contadores, function (x) { return x.nome; });
    if (antigo && (antigo.nome !== novo.nome || antigo.descricao !== novo.descricao || !!antigo.manual !== !!novo.manual)) saida.push({ tipo: "alterado", texto: "Nome, descrição ou modo do modelo" });
    return saida;
  }

  function impactoDeAtualizacao(ficha, modeloNovo) {
    var antigo = modeloDe(ficha);
    var r = religarModelo(modeloNovo, ficha);
    var novo = r.modelo;
    if (antigo) novo.id = antigo.id;
    var mud = diferencas(antigo, novo, ficha);
    var avisos = [];
    var alteradas = mud.filter(function (x) { return x.tipo !== "novo" && x.id; }).map(function (x) { return x.id; });
    ativas(ficha).forEach(function (aq) {
      var origem = null;
      if (aq.tipo === "compra") origem = aq.melhoriaId;
      else {
        if (!eixoDe(novo, aq.eixoId)) { avisos.push("“" + aq.nome + "”: o eixo saiu do modelo. A aquisição e o que ela aplicou ficam na ficha e no histórico."); return; }
        var e = eixoDe(antigo, aq.eixoId), et = e ? etapaNa(e, aq.valor) : null;
        origem = et ? et.id : null;
      }
      if (origem && alteradas.indexOf(origem) >= 0) avisos.push("“" + aq.nome + "” já foi aplicada com a versão anterior: o que ela deu continua igual. Para trocar, desfaça e aplique de novo.");
      if (aq.tipo === "compra" && !melhoriaDe(novo, aq.melhoriaId)) avisos.push("“" + aq.nome + "”: a melhoria saiu do modelo; a compra e o que ela deu ficam.");
    });
    lista(antigo && antigo.contadores).forEach(function (c) {
      if (!contadorDe(novo, c.id) && (lista(estadoDe(ficha).lancamentos).some(function (l) { return l.contadorId === c.id; }) || ativas(ficha).some(function (a) { return a.custo && a.custo.contadorId === c.id; })))
        avisos.push("O contador “" + c.nome + "” sai do modelo; os lançamentos dele ficam só no histórico.");
    });
    var simul = copia(ficha);
    simul.progressao.modelo = novo;
    var problemas = validarModelo(novo, simul);
    var liberadas = [];
    novo.eixos.forEach(function (e) {
      var antes = planejarEvolucao(ficha, e.id).passos.length;
      var depois = planejarEvolucao(simul, e.id).passos.length;
      if (depois > antes) liberadas.push(e.nome + ": " + (depois - antes) + " etapa(s) a mais ficam disponíveis");
    });
    return { ok: !erros(problemas).length, modelo: novo, mudancas: mud, avisos: avisos, liberadas: liberadas, religados: r.religados, faltando: r.faltando, problemas: problemas };
  }

  function atualizarModelo(ficha, impacto) {
    if (!impacto || !impacto.modelo) return falha("Confira o impacto antes de atualizar.");
    if (!impacto.ok) return falha("O modelo novo tem problemas: " + erros(impacto.problemas)[0].mensagem);
    var b = bloco(ficha);
    if (!b) return falha("A ficha não tem progressão.");
    var novo = copia(impacto.modelo);
    if (b.modelo) novo.id = b.modelo.id;
    b.modelo = novo;
    b.estado.modeloId = novo.id;
    return { ok: true };
  }

  /* =================================================================
     DUPLICAR — ids novos, referências internas refeitas
     ================================================================= */

  function duplicarModelo(modelo, opcoes) {
    var m = normalizarModelo(copia(modelo));
    var mapa = {};
    function novo(x) { var n = idNovo(); mapa[x.id] = n; x.id = n; }
    function ganhos(l) { lista(l).forEach(function (g) { novo(g); lista(g.alternativas).forEach(function (a) { novo(a); ganhos(a.ganhos); }); lista(g.opcoes).forEach(novo); }); }
    m.eixos.forEach(function (e) { novo(e); lista(e.rotulos).forEach(novo); e.etapas.forEach(function (et) { novo(et); ganhos(et.ganhos); }); e.repeticoes.forEach(function (r) { novo(r); ganhos(r.ganhos); }); });
    m.contadores.forEach(novo);
    m.melhorias.forEach(function (x) { novo(x); ganhos(x.ganhos); });
    function troca(id) { return mapa[id] || id; }
    m.eixos.forEach(function (e) { e.avanco.contadorId = troca(e.avanco.contadorId); });
    m.melhorias.forEach(function (x) { x.contadorId = troca(x.contadorId); });
    percorrerAlvos(m, function (a) { if (a && a.tipo === "contador") a.id = troca(a.id); });
    percorrerRequisitos(m, function (c) { if (["eixo", "contador", "aquisicao"].indexOf(c.fonte) >= 0) c.alvo = troca(c.alvo); });
    m.id = idNovo();
    m.rev = 1;
    delete m.fonte;
    if (!opcoes || opcoes.renomear !== false) m.nome = (m.nome + " (cópia)").slice(0, 80);
    return m;
  }

  /* Uma etapa, repetição, melhoria ou ganho copiados com ids próprios. */
  function duplicarParte(parte) {
    var x = copia(parte);
    function ganhos(l) { lista(l).forEach(function (g) { g.id = idNovo(); lista(g.alternativas).forEach(function (a) { a.id = idNovo(); ganhos(a.ganhos); }); lista(g.opcoes).forEach(function (o) { o.id = idNovo(); }); }); }
    x.id = idNovo();
    if (Array.isArray(x.ganhos)) ganhos(x.ganhos);
    if (Array.isArray(x.alternativas)) { x.alternativas.forEach(function (a) { a.id = idNovo(); ganhos(a.ganhos); }); }
    if (Array.isArray(x.opcoes)) x.opcoes.forEach(function (o) { o.id = idNovo(); });
    return x;
  }

  /* =================================================================
     MESCLA DE DUAS ABAS (chamada por RAMASync.mesclar)
     -----------------------------------------------------------------
     A lista de aquisições casa pelo id, mas os números que elas
     escreveram são folhas comuns: duas abas comprando melhorias
     diferentes que dão +5 e +3 no mesmo máximo virariam conflito, e a
     escolha de um lado deixaria a aquisição do outro sem o número dela.
     Aqui, antes da mescla, cada número tocado pela progressão é
     separado em base + o que as aquisições de cada lado puseram + o
     ajuste à mão de cada lado. Se no máximo um lado mexeu à mão, os dois
     lados recebem a soma — sem pergunta, sem duplicar a aquisição que as
     duas abas registraram (mesmo id: conta uma vez, e a do servidor
     vale, com o sorteio, as escolhas e o que ela criou). Ajuste à mão
     dos dois lados no mesmo número continua sendo conflito de verdade,
     para a pessoa decidir. Uma compra desta aba que não cabe no saldo
     que o servidor deixou é recusada inteira, com aviso (`avisos`).
     ================================================================= */

  function chaveDoAlvo(a) { return [a.tipo, a.id, a.parte, a.periciaId || ""].join("|"); }

  function contribuicoes(ficha) {
    var porAq = {};
    ativas(ficha).forEach(function (aq) {
      var c = {};
      aq.ganhos.forEach(function (g) {
        g.efeitos.forEach(function (ef) {
          if (typeof ef.delta !== "number" || !ef.alvo || ef.alvo.tipo === "contador") return;
          var k = chaveDoAlvo(ef.alvo);
          c[k] = { alvo: ef.alvo, delta: (c[k] ? c[k].delta : 0) + ef.delta };
        });
      });
      porAq[aq.id] = c;
    });
    return porAq;
  }

  /* Os efeitos que uma versão da aquisição mantém na ficha (desfeita: nenhum). */
  function efeitosVigentes(aq) {
    var l = [];
    if (aq && aq.ativa !== false) aq.ganhos.forEach(function (g) { g.efeitos.forEach(function (ef) { l.push(ef); }); });
    return l;
  }
  function contemEfeito(l, ef) { return l.some(function (x) { return U.iguais(x, ef); }); }

  /* Põe em L o que um efeito do servidor criou (habilidade, perícia,
     dado extra, componente), se L ainda não tiver. */
  function copiarCriado(L, S, cr) {
    if (cr.tipo === "habilidade") {
      var no = acharNo(S.habilidades, cr.id);
      if (!no || acharNo(L.habilidades, cr.id)) return;
      if (!L.habilidades || !Array.isArray(L.habilidades.filhos)) L.habilidades = { filhos: [] };
      L.habilidades.filhos.push(copia(no.no));
      return;
    }
    if (cr.tipo === "pericia") {
      var p = porId(S.pericias, cr.id);
      if (!p || porId(L.pericias, cr.id)) return;
      if (!Array.isArray(L.pericias)) L.pericias = [];
      var pai = p.paiId ? porId(L.pericias, p.paiId) : null;
      var pos = pai ? L.pericias.indexOf(pai) + 1 : L.pericias.length;
      while (pai && pos < L.pericias.length && L.pericias[pos].paiId === pai.id) pos++;
      L.pericias.splice(pos, 0, copia(p));
      return;
    }
    if (cr.tipo === "dadoExtra" || cr.tipo === "regra") {
      var campo = cr.tipo === "dadoExtra" ? "dadosExtras" : "regras";
      var donoS = porId(S.pericias, cr.donoId) || porId(S.atributos, cr.donoId);
      var donoL = porId(L.pericias, cr.donoId) || porId(L.atributos, cr.donoId);
      var item = donoS ? porId(donoS[campo], cr.id) : null;
      if (!item || !donoL || porId(donoL[campo], cr.id)) return;
      donoL[campo] = lista(donoL[campo]).concat([copia(item)]);
    }
  }

  /* A mesma aquisição nas duas abas, com versões diferentes: vale a do
     servidor (a confirmada primeiro). L passa a ter o que ela pôs na
     ficha — os números pela diferença das somas, o que só a versão
     local criou sai, o que só a do servidor criou entra —, para que a
     mescla não junte a habilidade escolhida aqui com a escolhida lá. */
  function adaptarAoServidor(L, S, al, as) {
    var cl = contribuicoes({ progressao: { estado: { aquisicoes: [al] } } })[al.id] || {};
    var cs = contribuicoes({ progressao: { estado: { aquisicoes: [as] } } })[as.id] || {};
    Object.keys(Object.assign({}, cl, cs)).forEach(function (k) {
      var l = localDoAlvo(L, (cs[k] || cl[k]).alvo);
      if (l && typeof l.obj[l.chave] === "number") l.obj[l.chave] += (cs[k] ? cs[k].delta : 0) - (cl[k] ? cl[k].delta : 0);
    });
    var vl = efeitosVigentes(al), vs = efeitosVigentes(as);
    vl.slice().reverse().forEach(function (ef) {
      if (typeof ef.delta === "number" || (ef.alvo && ef.alvo.tipo === "contador") || contemEfeito(vs, ef)) return;
      reverterEfeito(L, ef);
    });
    vs.forEach(function (ef) {
      if (typeof ef.delta === "number" || (ef.alvo && ef.alvo.tipo === "contador") || contemEfeito(vl, ef)) return;
      if (ef.criado) { copiarCriado(L, S, ef.criado); return; }
      if (ef.novo === undefined) return;
      var l = localDoAlvo(L, ef.alvo);
      if (l && U.iguais(l.obj[l.chave], ef.anterior)) l.obj[l.chave] = copia(ef.novo);
    });
  }

  function prepararMescla(base, local, servidor) {
    if (!bloco(local) || !bloco(servidor)) return null;
    var L = copia(local), S = copia(servidor), B = base && bloco(base) ? base : { progressao: { estado: { aquisicoes: [], lancamentos: [] } } };
    var mudou = false, avisos = [];
    var idxB = {}; aquisicoes(B).forEach(function (a) { idxB[a.id] = a; });
    var idxS = {}; aquisicoes(S).forEach(function (a) { idxS[a.id] = a; });
    var listaL = L.progressao.estado.aquisicoes;
    var m = modeloDe(S) || modeloDe(L);

    /* 1. a mesma aquisição mudada nas duas abas: vale a do servidor */
    aquisicoes(S).forEach(function (as) {
      var i = listaL.findIndex(function (a) { return a.id === as.id; });
      if (i < 0) return;
      var al = listaL[i], ab = idxB[as.id];
      if (U.iguais(al, as)) return;
      if (ab && (U.iguais(ab, al) || U.iguais(ab, as))) return;   // só um lado mexeu: a mescla comum resolve
      adaptarAoServidor(L, S, al, as);
      var outraEscolha = al.ganhos.some(function (g) {
        var gs = as.ganhos.filter(function (x) { return x.ref === g.ref; })[0];
        return gs && (!U.iguais(g.escolhidas, gs.escolhidas) || !U.iguais(g.distribuicao, gs.distribuicao));
      });
      if (outraEscolha) avisos.push("“" + as.nome + "” foi confirmada também em outro aparelho, com outra escolha. Ficou a registrada primeiro, com o que ela concedeu; a escolha feita aqui não entrou.");
      listaL[i] = copia(as);
      mudou = true;
    });

    /* 2. o que só esta aba tem (a compra por gravar) sai de L antes de
       casar os campos: o número em disputa é a edição à mão de cada lado.
       Ela volta na decisão final, conferida com os valores escolhidos
       (validarMescla). */
    var novas = novasDe(L, B, S);
    if (novas.length) {
      var idsN = novas.map(function (a) { return a.id; });
      tirarNovas(L, idsN, deslocaveis(local, idsN, base, servidor));
      mudou = true;
    }

    /* 3. cada número tocado: base + o que as aquisições de cada lado
       puseram + o ajuste à mão de um lado só */
    var cB = contribuicoes(B), cL = contribuicoes(L), cS = contribuicoes(S);
    var porChave = {};
    function juntar(fonte, lado) {
      Object.keys(fonte).forEach(function (aqId) {
        Object.keys(fonte[aqId]).forEach(function (k) {
          var x = porChave[k] || (porChave[k] = { alvo: fonte[aqId][k].alvo, por: {} });
          var p = x.por[aqId] || (x.por[aqId] = { B: 0, L: 0, S: 0 });
          p[lado] = fonte[aqId][k].delta;
        });
      });
    }
    juntar(cB, "B"); juntar(cL, "L"); juntar(cS, "S");
    Object.keys(porChave).forEach(function (k) {
      var x = porChave[k];
      var comum = 0, soL = 0, soS = 0, dL = 0, dS = 0;
      Object.keys(x.por).forEach(function (aqId) {
        var p = x.por[aqId], l = p.L - p.B, s = p.S - p.B;
        dL += l; dS += s;
        if (l === s) comum += l; else { soL += l; soS += s; }
      });
      if (!dL && !dS) return;
      var lb = localDoAlvo(B, x.alvo), ll = localDoAlvo(L, x.alvo), ls = localDoAlvo(S, x.alvo);
      if (!lb || !ll || !ls) return;
      var vb = U.numero(lb.obj[lb.chave], 0), vl = U.numero(ll.obj[ll.chave], 0), vs = U.numero(ls.obj[ls.chave], 0);
      /* duas compras diferentes de +5 deixam os dois lados em 25: não é
         "igual dos dois lados", é 20 + 5 + 5 */
      var mL = arred((vl - vb) - dL), mS = arred((vs - vb) - dS);
      if (mL && mS) return;   // ajuste à mão dos dois lados: conflito de verdade, para a pessoa
      var v = arred(vb + comum + soL + soS + mL + mS);
      if (v === vl && v === vs) return;
      ll.obj[ll.chave] = v; ls.obj[ls.chave] = v;
      mudou = true;
    });
    return mudou || avisos.length ? { local: L, servidor: S, avisos: avisos } : null;
  }

  /* A DECISÃO FINAL DA MESCLA. As aquisições que só esta aba tem (não
     estão na base nem no servidor: a compra ainda por gravar, mesmo
     depois de vários conflitos) saem da versão local ANTES de casar os
     campos (prepararMescla, tirarNovas) — o conflito de Vida mostra 21 ×
     40, a edição à mão contra a outra aba, sem o +5 da compra no meio. Só
     depois de tudo casado e das escolhas da pessoa (RAMASync: concluir)
     cada uma volta, na ordem do registro, conferida com a ficha como ela
     ficou — o modelo, o saldo, os requisitos e os valores do servidor ou
     escolhidos:

       · a oferta que a pessoa autorizou ainda é a de agora? A definição
         (`digitalDef`: +5 por 3 virou +9 por 4, o ganho ou o modelo
         inteiro passou a manual, a melhoria ou o contador saiu) e o valor
         efetivo (`digital`: +@FOR com Força 2 era +2; com Força 4 seria
         +4) precisam bater;
       · cabe no saldo e cumpre os requisitos?

     A aceita volta inteira, aplicada de novo pelas mesmas regras da
     confirmação sobre a ficha de agora (a soma depois de uma definição
     gravada antes dá 35, não 30; a cura de +5 em 19/20 entra +1), com as
     escolhas e o sorteio que já tinha e o que ela criou copiado desta
     aba (reaplicarNova); as edições à mão feitas entre as novas voltam no
     lugar delas (deslocaveis). A recusada não volta: fica sem custo, efeito, concessão e registro, e
     a tela oferece conferir de novo. A adoção de modelo não passa por
     aqui: ela troca o modelo inteiro. */
  function novasDe(F, base, servidor) {
    if (!bloco(F)) return [];
    var idB = {}, idS = {};
    if (base && bloco(base)) aquisicoes(base).forEach(function (a) { idB[a.id] = true; });
    if (servidor && bloco(servidor)) aquisicoes(servidor).forEach(function (a) { idS[a.id] = true; });
    return aquisicoes(F).filter(function (a) { return !idB[a.id] && !idS[a.id] && a.ativa !== false && a.motivo !== "adocao"; });
  }

  /* AS EDIÇÕES À MÃO NO MEIO DAS NOVAS. Para cada número que as novas
     tocam: o valor antes da primeira (`inicio`), o valor no fim (`fim`) e
     a edição à mão depois de cada aquisição, até o efeito seguinte das
     novas ou até o fim (A leva 20 a 25, a pessoa digita 28, D define 30:
     28 digitado depois de A). A edição guarda o NÚMERO digitado
     (`digitado`) e o valor de antes da aquisição (`antesAq`): volta como
     28 mesmo se A for recusada, deslocado só pelo que a outra aba mudou
     antes dela. `ultima`: a última edição vem depois de todas as novas.
     Só números com alguma edição e com o registro completo. */
  function cadeiasDasNovas(F, ids) {
    var porChave = {};
    aquisicoes(F).forEach(function (a) {
      if (ids.indexOf(a.id) < 0) return;
      a.ganhos.forEach(function (g, gi) {
        g.efeitos.forEach(function (ef, ei) {
          if (!ef.alvo || ef.criado || ef.alvo.tipo === "contador") return;
          var k = chaveDoAlvo(ef.alvo);
          (porChave[k] = porChave[k] || { alvo: ef.alvo, itens: [] }).itens.push({ pos: a.id + "|" + gi + ":" + ei, ef: ef });
        });
      });
    });
    var saida = {};
    Object.keys(porChave).forEach(function (k) {
      var c = porChave[k], l = localDoAlvo(F, c.alvo);
      var atual = l ? Number(l.obj[l.chave]) : NaN;
      if (!isFinite(atual) || !c.itens.every(function (it) { return antesDoEfeito(it.ef) !== null && depoisDoEfeito(it.ef) !== null; })) return;
      var ajustes = {}, ultima = false, primeiroDaAq = {};
      c.itens.forEach(function (it, i) {
        var aqId = it.pos.split("|")[0];
        if (!(aqId in primeiroDaAq)) primeiroDaAq[aqId] = antesDoEfeito(it.ef);
        var prox = i + 1 < c.itens.length ? antesDoEfeito(c.itens[i + 1].ef) : atual;
        if (U.iguais(arred(prox), depoisDoEfeito(it.ef))) return;
        /* depois de um total digitado o número vale como digitado; sem a
           marca (botões − e +, histórico antigo), vale a diferença */
        ajustes[it.pos] = { alvo: c.alvo, digitado: arred(prox), antesAq: primeiroDaAq[aqId], diferenca: arred(prox - depoisDoEfeito(it.ef)), absoluto: !!it.ef.absorvido };
        if (i === c.itens.length - 1) ultima = true;
      });
      if (Object.keys(ajustes).length) saida[k] = { alvo: c.alvo, inicio: antesDoEfeito(c.itens[0].ef), fim: atual, ajustes: ajustes, ultima: ultima };
    });
    return saida;
  }
  function somasPorChave(aqs) {
    var s = {}, c = contribuicoes({ progressao: { estado: { aquisicoes: aqs } } });
    Object.keys(c).forEach(function (id) { Object.keys(c[id]).forEach(function (k) { s[k] = arred((s[k] || 0) + c[id][k].delta); }); });
    return s;
  }
  /* Como cada número com edição à mão entre as novas entra na mescla. A
     decisão sai só da base, da versão local e da do servidor: a
     preparação e a decisão final chegam à mesma.
       · `desloca`: a outra aba não editou o número à mão e esta não mexeu
         nele por outra aquisição. A versão local entra com o valor de
         antes das novas, e cada edição volta, no lugar dela, na decisão
         final.
       · `absorve`: as duas abas editaram o número à mão e a última edição
         daqui veio depois das novas. O conflito mostra o número digitado
         (28) contra o da outra aba. Escolhido o daqui, ele fica — a
         compra aceita entra no histórico como foi feita aqui, a recusada
         sai, e o 28 não muda; escolhido o de lá, as novas entram sobre
         ele.
     Fora desses casos, a edição daqui vai toda para antes das novas (o
     número do conflito é o de agora sem o que as novas puseram). */
  function deslocaveis(local, ids, base, servidor) {
    var cad = cadeiasDasNovas(local, ids), chaves = Object.keys(cad), saida = { desloca: {}, absorve: {} };
    if (!chaves.length || !base || !bloco(base) || !servidor || !bloco(servidor)) return saida;
    var cL = somasPorChave(aquisicoes(local).filter(function (a) { return ids.indexOf(a.id) < 0; }));
    var cB = somasPorChave(aquisicoes(base)), cS = somasPorChave(aquisicoes(servidor));
    chaves.forEach(function (k) {
      var x = cad[k], lb = localDoAlvo(base, x.alvo), ls = localDoAlvo(servidor, x.alvo);
      if (!lb || !ls) return;
      var vb = Number(lb.obj[lb.chave]), vs = Number(ls.obj[ls.chave]);
      if (!isFinite(vb) || !isFinite(vs)) return;
      if (arred((cL[k] || 0) - (cB[k] || 0))) return;
      /* o que as aquisições da outra aba puseram no número */
      x.daOutra = arred((cS[k] || 0) - (cB[k] || 0));
      if (!arred((vs - vb) - ((cS[k] || 0) - (cB[k] || 0)))) saida.desloca[k] = x;
      else if (x.ultima) saida.absorve[k] = x;
    });
    return saida;
  }

  /* Tira de F as aquisições indicadas, da última para a primeira, e diz
     por id quais efeitos voltaram de fato (o que esta aba mudou à mão
     depois da aquisição fica no lugar e não é escrito de novo). Nos
     números de `desloca`, F fica com o valor de antes da primeira nova:
     as edições à mão do meio voltam, no lugar delas, na decisão final.
     Nos de `absorve`, F fica com o número digitado por último. */
  function tirarNovas(F, ids, classes) {
    var lista_ = F.progressao.estado.aquisicoes, voltou = {};
    var d = (classes && classes.desloca) || {}, ab = (classes && classes.absorve) || {}, antes = {}, digitado = {};
    Object.keys(d).forEach(function (k) { var l = localDoAlvo(F, d[k].alvo); if (l) antes[k] = Number(l.obj[l.chave]); });
    Object.keys(ab).forEach(function (k) { var l = localDoAlvo(F, ab[k].alvo); if (l) digitado[k] = copia(l.obj[l.chave]); });
    ids.slice().reverse().forEach(function (id) {
      var a = porId(lista_, id);
      if (!a) return;
      var ctx = contextoDe(F, a), marcas = {};
      for (var gi = a.ganhos.length - 1; gi >= 0; gi--) {
        for (var ei = a.ganhos[gi].efeitos.length - 1; ei >= 0; ei--) {
          var ef = a.ganhos[gi].efeitos[ei];
          var r = reverterEfeito(F, ef, ctx);
          marcas[gi + ":" + ei] = !(r && r.nota) || !!(ef.alvo && d[chaveDoAlvo(ef.alvo)]);
        }
      }
      voltou[id] = marcas;
      lista_.splice(lista_.indexOf(a), 1);
    });
    Object.keys(antes).forEach(function (k) {
      var l = localDoAlvo(F, d[k].alvo);
      if (l && isFinite(antes[k])) l.obj[l.chave] = arred(d[k].inicio + (antes[k] - d[k].fim));
    });
    Object.keys(digitado).forEach(function (k) { var l = localDoAlvo(F, ab[k].alvo); if (l) l.obj[l.chave] = digitado[k]; });
    return voltou;
  }

  function validarMescla(M, base, local, servidor) {
    if (!bloco(M) || !bloco(local) || !modeloDe(M)) return null;
    var novas = novasDe(local, base, servidor);
    if (!novas.length) return null;
    var ids = novas.map(function (a) { return a.id; });
    var classes = deslocaveis(local, ids, base, servidor);
    /* sem a preparação (uma mescla chamada sem ela), as novas ainda estão
       em M: saem primeiro, para valer a mesma conta */
    var presentes = ids.filter(function (id) { return porId(M.progressao.estado.aquisicoes, id); });
    if (presentes.length) tirarNovas(M, presentes, classes);
    var voltou = tirarNovas(copia(local), ids, classes);
    var ajustes = {};
    Object.keys(classes.desloca).forEach(function (k) { Object.assign(ajustes, classes.desloca[k].ajustes); });
    /* números em que a pessoa ficou, no conflito, com o digitado aqui: a
       revalidação parte do valor de antes das novas (a edição feita
       depois da compra não muda o ganho que ela autorizou), as edições
       voltam no lugar delas e, no fim, fica o número escolhido */
    var manter = {}, soltar = {};
    Object.keys(classes.absorve).forEach(function (k) {
      var x = classes.absorve[k], l = localDoAlvo(M, x.alvo);
      /* ficou o número da outra aba: o total digitado aqui foi descartado
         e as novas entram sobre o escolhido, sem a marca */
      if (!l || !U.iguais(Number(l.obj[l.chave]), x.fim)) { soltar[k] = true; return; }
      manter[k] = x;
      l.obj[l.chave] = x.inicio;
      Object.keys(x.ajustes).forEach(function (pos) { ajustes[pos] = Object.assign({}, x.ajustes[pos], { manter: true }); });
    });

    var recusadas = [], eixoRecusado = {};
    novas.forEach(function (a) {
      var motivo = eixoRecusado[a.eixoId] && a.tipo === "etapa"
        ? { texto: "dependia de “" + eixoRecusado[a.eixoId] + "”, que também foi recusada. Nada dela ficou na ficha." }
        : conferirNova(M, a);
      if (motivo.passo) motivo = reaplicarNova(M, local, a, motivo.passo, voltou[a.id], soltar);
      if (motivo) {
        recusadas.push({ aq: a, motivo: motivo });
        if (a.tipo === "etapa") eixoRecusado[a.eixoId] = eixoRecusado[a.eixoId] || a.nome;
      }
      /* a edição à mão feita depois dela volta, aceita ou não: o total
         digitado como o número digitado (mais o que as aquisições da
         outra aba puseram nele) — nunca deslocado pelo que uma compra
         recusada deixou de pôr —; o ajuste relativo, pela diferença */
      a.ganhos.forEach(function (g, gi) {
        g.efeitos.forEach(function (ef, ei) {
          var x = ajustes[a.id + "|" + gi + ":" + ei], l = x ? localDoAlvo(M, x.alvo) : null;
          if (!l) return;
          l.obj[l.chave] = x.absoluto ? arred(x.digitado + (x.manter ? 0 : (x.daOutra || 0))) : arred(U.numero(l.obj[l.chave], 0) + x.diferenca);
        });
      });
    });
    Object.keys(manter).forEach(function (k) { var l = localDoAlvo(M, manter[k].alvo); if (l) l.obj[l.chave] = manter[k].fim; });
    return {
      avisos: recusadas.map(function (r) { return "“" + r.aq.nome + "” não foi registrada: " + r.motivo.texto; }),
      reconferir: recusadas.filter(function (r) { return r.motivo.reconferir; }).map(function (r) {
        return r.aq.tipo === "compra" ? { tipo: "compra", melhoriaId: r.aq.melhoriaId, nome: r.aq.nome } : { tipo: "etapa", eixoId: r.aq.eixoId, nome: r.aq.nome };
      }),
    };
  }

  var SEM_NADA = " Nada dela ficou na ficha — confira de novo, se ainda quiser.";
  var OFERTA_NOVA = " Nada dela ficou na ficha — confira a oferta nova antes de confirmar.";

  /* { passo } = a aquisição continua valendo (o passo replanejado com a
     ficha de agora); senão, o motivo da recusa. W é a ficha mesclada sem
     ela (e com as anteriores aceitas). */
  function conferirNova(W, a) {
    var m = modeloDe(W);
    var plano, passo;
    if (a.tipo === "compra") {
      var mel = melhoriaDe(m, a.melhoriaId);
      if (!mel) return { texto: "a melhoria foi retirada do modelo em outro aparelho. Nada dela ficou na ficha." };
      plano = planejarCompra(W, a.melhoriaId, { escolhas: escolhasDe(a) });
      passo = plano.passos[0];
    } else {
      var e = eixoDe(m, a.eixoId);
      if (!e) return { texto: "o eixo foi retirado do modelo em outro aparelho. Nada dela ficou na ficha." };
      plano = planejarEvolucao(W, a.eixoId, { manual: a.motivo === "manual", ate: a.valor, escolhas: escolhasDe(a) });
      passo = plano.passos[0];
      if (!passo || Math.abs(passo.valor - a.valor) > 0.0001) {
        var t = plano.impedimentos[0] || (plano.proxima && plano.proxima.texto) || "o eixo já não chega a esta etapa.";
        return { texto: "com o que ficou na ficha, " + minuscula(t) + SEM_NADA, reconferir: true };
      }
    }
    if (!passo) return { texto: (plano.impedimentos[0] || "a oferta não existe mais.") + SEM_NADA, reconferir: true };
    /* o que foi autorizado; a aquisição antiga, sem digital, não tem com
       o que comparar e só passa pelo saldo e pelos requisitos */
    var cmp = Object.assign({}, passo, { id: a.id, vez: a.vez, valor: a.valor, motivo: a.motivo });
    var cheia = digitalDoPasso(cmp, W);
    /* a prévia é refeita COM as escolhas que a pessoa fez (a alternativa
       de +2 em Força alimenta o +@FOR seguinte, como a conferência
       mostrou). Uma escolha feita só depois da confirmação (pendente na
       hora) não estava na digital: a prévia sem escolhas também vale. O
       valor de cada efeito é conferido de novo na reaplicação. */
    var semEscolhas = null;
    if (a.digital && a.digital !== cheia && Object.keys(escolhasDe(a)).length) {
      var pSem = a.tipo === "compra" ? planejarCompra(W, a.melhoriaId).passos[0] : planejarEvolucao(W, a.eixoId, { manual: a.motivo === "manual", ate: a.valor }).passos[0];
      if (pSem) semEscolhas = digitalDoPasso(Object.assign({}, pSem, { id: a.id, vez: a.vez, valor: a.valor, motivo: a.motivo }), W);
    }
    if ((a.digitalDef && cmp.digitalDef !== a.digitalDef) || (!a.digitalDef && a.digital && a.digital !== cheia && a.digital !== cmp.digitalDef && a.digital !== semEscolhas))
      return { texto: "a oferta mudou em outro aparelho (ganho, custo, contador ou forma de aplicar)." + OFERTA_NOVA, reconferir: true };
    if (a.digital && a.digitalDef && a.digital !== cheia && a.digital !== semEscolhas) {
      var agora_ = passo.ganhos.map(function (g) { return g.texto + (g.resultado ? " (" + g.resultado + ")" : ""); }).join("; ");
      return { texto: "com o que veio de outro aparelho, o valor do ganho mudou — agora: " + agora_ + "." + OFERTA_NOVA, reconferir: true };
    }
    var cid = a.custo && a.custo.contadorId;
    var cont = cid ? contadorDe(m, cid) : null;
    if (cid && !cont) return { texto: "o contador que pagava foi retirado do modelo em outro aparelho." + SEM_NADA, reconferir: true };
    if (cont) {
      var saldo = valorDoContador(W, cid);
      if (saldo < a.custo.valor - 0.0001) return { texto: "em outro aparelho, " + cont.nome + " foi gasto antes e ficou em " + rotuloDoContador(cont, saldo) + ", menos que o custo (" + rotuloDoContador(cont, a.custo.valor) + ")." + SEM_NADA.replace("confira de novo", "confira e compre de novo") };
    }
    if (plano.impedimentos.length) return { texto: "com o que ficou na ficha: " + plano.impedimentos[0] + SEM_NADA, reconferir: true };
    return { passo: passo };
  }
  function minuscula(t) { return t ? t.charAt(0).toLowerCase() + t.slice(1) : t; }

  /* Põe de volta em M uma aquisição que passou na conferência, APLICADA
     DE NOVO pelas mesmas regras da confirmação, sobre a ficha como ela
     ficou: a cura de +5 em 19/20 entra +1; a recuperação vai até o máximo
     de agora; a soma depois de uma definição gravada antes soma em cima
     dela. As escolhas feitas e os dados já rolados são os registrados (o
     sorteio não é refeito). Se o ganho autorizado mudou com a ficha de
     agora (a alternativa +@FOR escolhida valia +2 e agora vale +4; a
     distribuição de 2 pontos ia de +4 a +8), ela é recusada inteira e a
     tela oferece conferir de novo. O que ela criou vem desta aba (com as
     edições feitas aqui); um efeito que esta aba já tinha mudado à mão
     depois não é reescrito. Devolve null (entrou) ou o motivo da recusa. */
  /* As escolhas e distribuições já feitas numa aquisição, na chave que
     confirmar e os planejadores usam. */
  function escolhasDe(a) {
    var e = {};
    a.ganhos.forEach(function (g) {
      if (g.estado !== "concluida") return;
      e[a.id + "|" + g.ref] = g.escolhidas ? { alternativas: g.escolhidas.slice() } : { distribuicao: copia(g.distribuicao) };
    });
    return e;
  }

  function reaplicarNova(M, L, a, passo, voltou, soltar) {
    var m = modeloDe(M), W = copia(M);
    var escolhas = escolhasDe(a);
    /* número com um total digitado depois desta aquisição: o efeito entra
       no histórico, mas o número fica como estava (o digitado volta logo
       depois, em validarMescla) */
    var segurar = {};
    a.ganhos.forEach(function (g) {
      g.efeitos.forEach(function (ef) {
        if (!ef.absorvido || !ef.alvo || ef.criado || (soltar && soltar[chaveDoAlvo(ef.alvo)])) return;
        var l = localDoAlvo(W, ef.alvo);
        if (l) segurar[chaveDoAlvo(ef.alvo)] = { alvo: ef.alvo, valor: copia(l.obj[l.chave]) };
      });
    });
    var fila = [];
    a.ganhos.forEach(function (g) { g.efeitos.forEach(function (ef) { if (ef.rolagem) fila.push(ef.rolagem); }); });
    var rolar = function () {
      var x = fila.shift();
      return x ? { ok: true, total: x.total, parcelas: [{ detalhe: x.detalhe || "" }], rolagens: lista(x.rolagens) } : { ok: false, mensagem: "o sorteio registrado não foi encontrado." };
    };
    var cmp = Object.assign({}, passo, { id: a.id, vez: a.vez, geracao: a.geracao, valor: a.valor, motivo: a.motivo });
    var r = registrarPasso(W, m, cmp, { escolhas: escolhas, rolar: rolar, autor: a.autor, em: a.em });
    if (!r.ok) return { texto: "com o que ficou na ficha: " + r.mensagem + SEM_NADA, reconferir: true };
    var nova = r.aquisicao, mudados = [], forma = nova.ganhos.length === a.ganhos.length;
    a.ganhos.forEach(function (ga, gi) {
      var gn = nova.ganhos[gi];
      if (!gn || gn.ref !== ga.ref || gn.efeitos.length !== ga.efeitos.length) { forma = false; return; }
      ga.efeitos.forEach(function (ea, ei) {
        var en = gn.efeitos[ei];
        if (typeof ea.valor === "number" && !(typeof en.valor === "number" && U.iguais(arred(ea.valor), arred(en.valor)))) mudados.push(en);
      });
    });
    if (!forma) return { texto: "a oferta mudou em outro aparelho (ganho, custo, contador ou forma de aplicar)." + OFERTA_NOVA, reconferir: true };
    if (mudados.length) return { texto: "com o que veio de outro aparelho, o valor do ganho mudou — agora: " + mudados.map(function (e) { return descreverEfeito(W, e); }).join("; ") + "." + OFERTA_NOVA, reconferir: true };
    var final = copia(a);
    final.ganhos.forEach(function (g, gi) {
      var gn = nova.ganhos[gi];
      g.efeitos = g.efeitos.map(function (ea, ei) {
        var en = gn.efeitos[ei], manteve = !(voltou && voltou[gi + ":" + ei] === false);
        if (ea.absorvido && !ea.criado && !(soltar && soltar[chaveDoAlvo(ea.alvo)])) en.absorvido = true;
        if (ea.criado || en.criado) {
          /* sai o que a reaplicação criou; volta o desta aba, como está aqui */
          if (en.criado) reverterEfeito(W, en);
          if (ea.criado && manteve) copiarCriado(W, L, ea.criado);
          return ea;
        }
        if (!manteve && en.novo !== undefined) { var l = localDoAlvo(W, en.alvo); if (l) l.obj[l.chave] = copia(en.anterior); }
        return en;
      });
    });
    Object.keys(segurar).forEach(function (k) { var l = localDoAlvo(W, segurar[k].alvo); if (l) l.obj[l.chave] = segurar[k].valor; });
    var lst = W.progressao.estado.aquisicoes;
    lst[lst.length - 1] = final;
    devolver(M, W);
    return null;
  }

  /* =================================================================
     A SITUAÇÃO PARA A TELA
     ================================================================= */

  function situacao(ficha) {
    var m = modeloDe(ficha);
    if (!m) return null;
    var eixos = m.eixos.map(function (e) {
      var v = valorDoEixo(ficha, e.id);
      var plano = planejarEvolucao(ficha, e.id);
      var cont = e.avanco.contadorId ? contadorDe(m, e.avanco.contadorId) : null;
      var futuras = [];
      for (var p = proximaPosicao(e, v), n = 0; p !== null && n < MAX.futuras; p = proximaPosicao(e, p), n++) {
        var gp = ganhosDaPosicao(m, e, p);
        if (!gp.ganhos.length && !gp.etapa && n > 2) continue;
        futuras.push({ valor: p, rotulo: rotuloDoValor(e, p), nome: nomeDaPosicao(e, p), etapa: gp.etapa, limiar: cont ? limiarDe(e, p) : null, requisito: gp.etapa && gp.etapa.requisitos ? descreverRequisito(ficha, gp.etapa.requisitos, m) : "", ganhos: gp.ganhos.map(function (it) { return planejarGanho(ficha, m, it); }) });
      }
      return { eixo: e, valor: v, rotulo: rotuloDoValor(e, v), nome: etapaNa(e, v) ? etapaNa(e, v).nome || "" : "", contador: cont, plano: plano, futuras: futuras };
    });
    var contadores = m.contadores.map(function (c) { return { contador: c, valor: valorDoContador(ficha, c.id) }; });
    var pendentes = [];
    ativas(ficha).forEach(function (aq) {
      aq.ganhos.forEach(function (g) {
        if (g.estado !== "pendente") return;
        var achado = ganhoPorRef(m, g.ref);
        pendentes.push({ aquisicao: aq, registro: g, ganho: achado ? achado.ganho : null });
      });
    });
    var compras = m.melhorias.map(function (x) {
      var plano = planejarCompra(ficha, x.id);
      return { melhoria: x, plano: plano, vezes: plano.passos.length ? plano.passos[0].vezes : 0 };
    });
    return { modelo: m, eixos: eixos, contadores: contadores, pendentes: pendentes, compras: compras, validacao: validarModelo(m, ficha) };
  }

  /* O histórico em ordem: aquisições, desfeitas, revisões e lançamentos. */
  function historico(ficha) {
    var est = estadoDe(ficha);
    if (!est) return [];
    var m = modeloDe(ficha);
    var linhas = [];
    est.aquisicoes.forEach(function (a) {
      linhas.push({ tipo: a.tipo, em: a.em, autor: a.autor, aquisicao: a });
      if (a.desfeita) linhas.push({ tipo: "desfeita", em: a.desfeita.em, autor: a.desfeita.autor, aquisicao: a });
      lista(a.revisoes).forEach(function (r) { linhas.push({ tipo: "revisao", em: r.em, autor: r.autor, aquisicao: a, revisao: r }); });
    });
    est.lancamentos.forEach(function (l) { linhas.push({ tipo: "lancamento", em: l.em, autor: l.autor, lancamento: l, contador: contadorDe(m, l.contadorId) }); });
    return linhas.sort(function (x, y) { return String(y.em).localeCompare(String(x.em)); });
  }

  function modeloVazio(nome) {
    return { id: idNovo(), nome: txt(nome, 80) || "Progressão", rev: 1, eixos: [], contadores: [], melhorias: [] };
  }

  /* Começar uma progressão nova na ficha (estado inicial). */
  function iniciar(ficha, modelo) {
    var m = normalizarModelo(modelo || modeloVazio());
    ficha.progressao = { versao: VERSAO, modelo: m, estado: estadoVazio(m) };
    return ficha.progressao;
  }

  global.RAMAProgressao = {
    VERSAO: VERSAO, MAX: MAX, ALVOS: ALVOS, OPERACOES: OPERACOES, FONTES: FONTES, NUMERICAS: NUMERICAS, MARCADOR: MARCADOR, DEFESA_FIXA: DEFESA_FIXA,
    normalizarBloco: normalizarBloco, normalizarModelo: normalizarModelo, normalizarEstado: normalizarEstado, normalizarGanho: normalizarGanho, normalizarEtapa: normalizarEtapa,
    normalizarEixo: normalizarEixo, normalizarContador: normalizarContador, normalizarMelhoria: normalizarMelhoria, normalizarRepeticao: normalizarRepeticao,
    normalizarRequisito: normalizarRequisito, requisitoOuNulo: requisitoOuNulo, normalizarAlvo: normalizarAlvo,
    estadoVazio: estadoVazio, modeloVazio: modeloVazio, iniciar: iniciar,
    modeloDe: modeloDe, estadoDe: estadoDe, aquisicoes: aquisicoes, ativas: ativas, eixoDe: eixoDe, contadorDe: contadorDe, melhoriaDe: melhoriaDe,
    valorDoEixo: valorDoEixo, valorDoContador: valorDoContador, referencias: referencias, valorDeReferencia: valorDeReferencia, valorPorId: valorPorId,
    rotuloDoValor: rotuloDoValor, rotuloDoContador: rotuloDoContador, proximaPosicao: proximaPosicao, etapaNa: etapaNa, repeticoesNa: repeticoesNa,
    limiarDe: limiarDe, nomeDaPosicao: nomeDaPosicao, naGrade: naGrade,
    localDoAlvo: localDoAlvo, existeAlvo: existeAlvo, rotuloDoAlvo: rotuloDoAlvo, operacoesDoAlvo: operacoesDoAlvo, opcoesDeAlvo: opcoesDeAlvo,
    avaliarRequisito: avaliarRequisito, descreverRequisito: descreverRequisito, requisitoCompleto: requisitoCompleto, comparacoesDe: comparacoesDe, tipoDoRequisito: tipoDoRequisito,
    analisarValor: analisarValor, descreverGanho: descreverGanho, naturezaDoGanho: naturezaDoGanho, ganhoPorRef: ganhoPorRef,
    validarModelo: validarModelo, erros: erros,
    planejarEvolucao: planejarEvolucao, planejarCompra: planejarCompra, confirmar: confirmar,
    selecaoCompleta: selecaoCompleta, resolverEscolha: resolverEscolha, revisarEscolha: revisarEscolha,
    impactoDeDesfazer: impactoDeDesfazer, desfazer: desfazer, lancar: lancar, estornar: estornar, vinculosDeEstorno: vinculosDeEstorno, assinatura: assinatura,
    religarModelo: religarModelo, dependenciasDoAlvo: dependenciasDoAlvo, planejarAdocao: planejarAdocao, adotar: adotar,
    impactoDeAtualizacao: impactoDeAtualizacao, atualizarModelo: atualizarModelo, duplicarModelo: duplicarModelo, duplicarParte: duplicarParte,
    prepararMescla: prepararMescla, validarMescla: validarMescla, previaDoValor: previaDoValor, marcarTotal: marcarTotal, situacao: situacao, historico: historico,
  };
})(typeof window !== "undefined" ? window : globalThis);
