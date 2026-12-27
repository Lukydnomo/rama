/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · a ficha
   ---------------------------------------------------------------------
   O bloco `ficha.ordem2`. Separado de propósito:

     base        os DADOS-BASE: atributos e perícias como estão na ficha
     efeitos     o que muda temporariamente (passos de Ímpeto, falha
                 crítica, contusão…), com expiração — nunca reescreve a base
     recursos    PV e PD (máximo impresso/decidido e atual), dano não letal
                 anotado à parte, pontos de armadura gastos
     estado      condições, lesões, traumas, pavor, contadores de cena,
                 testes pendentes, reservas de dados, usos
     procedencia de onde a ficha veio (preset, página, versão dos dados)
     escolhas    o que a criação distribuiu
     progressao  "gamma": o patamar vem do nível (Gamma p. 106); vazio:
                 ficha antiga, com o patamar que a pessoa informou

   PV e PD de uma ficha pronta são os IMPRESSOS. O que a vocação e o
   patamar dão (PV, PD, dados, pontos de relação) é CALCULADO na leitura
   e nunca somado em `recursos` ou em `base`: mudar de nível, de vocação
   ou normalizar de novo não acumula nada.

   v9.4: UMA regra (K().REGRAS, gravada em `regras`/`versaoRegras`); a
   ambientação (contemporâneo | vigília) só muda sugestões. Fichas antigas
   com `perfilRegras` migram aqui (normalizar), de forma repetível.
   (Histórico:) O perfil de regras (`alpha-contemporaneo` | `beta-vigilia`) era fixo
   na ficha; a campanha tem o dela, e a tela avisa quando divergem.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }

  var VERSAO = 1;
  var MAX_OPS = 120;

  function texto(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 400); }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function inteiro(v, min, max, padrao) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) n = padrao === undefined ? 0 : padrao;
    if (min !== undefined && n < min) n = min;
    if (max !== undefined && n > max) n = max;
    return n;
  }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  /* Ids: o mesmo bloco roda no navegador e no Apps Script. */
  function novoId() {
    if (global.RAMAUtil && global.RAMAUtil.uuid) return global.RAMAUtil.uuid();
    if (typeof Utilities !== "undefined" && Utilities.getUuid) return Utilities.getUuid();
    return "o2-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
  }

  var FACES = [4, 6, 8, 10, 12, 20];
  function faces(v, padrao) {
    var n = inteiro(v, 0, 20, padrao || 4);
    return FACES.indexOf(n) >= 0 ? n : (padrao || 4);
  }
  /* v9.4: a ambientação (ou um perfil antigo, que vira a ambientação dele). */
  function ambValida(a) { return K().ambientacaoValida(a); }

  /* ---------------------------------------------------------------
     O VAZIO E A NORMALIZAÇÃO
     --------------------------------------------------------------- */
  function periciasBase() {
    return K().listaDePericias().map(function (p) { return { id: novoId(), chave: p.chave, especializacao: "", dado: 4, rotuloImpresso: "", atributoImpresso: "", origens: [] }; });
  }

  /* `ambientacao`: "contemporaneo" (padrão) ou "vigilia"; um perfil antigo
     ("alpha-contemporaneo"/"beta-vigilia") é aceito e vira a ambientação
     dele. A REGRA é uma só (K().REGRAS), registrada na ficha. */
  function fichaVazia(ambientacao) {
    var amb = ambValida(ambientacao);
    return {
      versao: VERSAO,
      regras: K().REGRAS.id, versaoRegras: K().REGRAS.versao,
      ambientacao: amb,
      migracao: null,
      modoCriacao: "livre",
      procedencia: null,
      escolhas: null,
      perfil: "",
      vocacao: { id: "", nome: "", personalizada: false, escolhas: {} },
      ocupacao: { id: "", nome: "", personalizada: false },
      conceito: "",
      natureza: "",
      especializacao: "",
      progressao: "",
      nivel: 1,
      patamar: "",
      idade: "",
      resumo: "",
      historia: "",
      aparencia: "",
      base: { atributos: { fisico: 6, mente: 6, emocao: 6 }, pericias: periciasBase() },
      recursos: { pv: { max: 16, atual: 16 }, pd: { max: 12, atual: 12 }, naoLetal: 0, armaduraGasta: 0, pvTemp: 0, pdTemp: 0 },
      habilidades: [],
      proficiencias: [],
      riqueza: { categoria: 0, perdidos: [0, 0, 0, 0, 0, 0] },
      itens: [],
      relacoes: [],
      efeitos: [],
      estado: estadoVazio(),
      historico: [],
      local: null,
      operacoes: [],
      /* v9.2: registros de evolução (separados dos impressos) e o bloco
         paranormal experimental (rituais conhecidos, em andamento, ativos). */
      evolucao: { nex: "", pendente: null, registros: [], lacunas: [], retroDispensado: 0 },
      paranormal: { rituais: [], emAndamento: null, ativos: [], historico: [] },
    };
  }

  function estadoVazio() {
    return {
      inconsciente: false, moribundo: false, caido: false, morto: false, colapso: false,
      morteLenta: false, morteLentaRodada: null,
      lesoes: [], traumas: [],
      condicoes: [],
      armaduraTemp: [],
      semAumentoLesao: false,
      pavor: 0,
      testesLesao: 0, testesTrauma: 0,
      pendentes: [],
      reservas: [],
      acaoExtra: 0, perdeAcao: 0, /* 2: perde na próxima rodada; 1: nesta */
      usos: {},
      missaoLocal: 1,
    };
  }

  /* Aliases (v9.4): Bruxaria → Ocultismo, Inspecionar → `pesquisar`,
     Carisma → `persuasao`, Ofício → `metalurgia`. Quando a chave muda por alias, a de origem
     fica em `origens` — os ganhos de evolução antigos apontam para ela.
     `origens[0]` é o caminho principal (o dado dele é `dado`); os outros
     guardam o próprio dado impresso (ficha que tinha Pesquisar E
     Inspecionar: uma perícia só, com as duas origens). */
  var ROTULO_DE_ALIAS = { inspecionar: "Inspecionar", carisma: "Carisma", bruxaria: "Bruxaria", oficio: "Ofício", "ofício": "Ofício" };
  function normalizarPericia(x) {
    var p = obj(x);
    var original = texto(p.chave, 40).toLowerCase();
    var chave = K().chaveDePericia(original);
    if (!chave) return null;
    var dado = faces(p.dado, 4);
    var origens = lista(p.origens).map(function (o) { var q = obj(o); var c = texto(q.chave, 40).toLowerCase(); return c ? { chave: c, dado: faces(q.dado, 4) } : null; }).filter(Boolean).slice(0, 4);
    if (!origens.length && original !== chave) origens = [{ chave: original, dado: dado }];
    if (origens.length) origens[0].dado = dado;
    return {
      id: texto(p.id, 80) || novoId(),
      chave: chave,
      especializacao: texto(p.especializacao, 40),
      dado: dado,
      rotuloImpresso: texto(p.rotuloImpresso, 60) || (original !== chave && ROTULO_DE_ALIAS[original] ? ROTULO_DE_ALIAS[original] : ""),
      atributoImpresso: texto(p.atributoImpresso, 20),
      origens: origens,
    };
  }
  /* Junta as perícias de uma ficha num caminho só: aliases que colidem
     viram UMA perícia (o maior dado impresso é o principal; as origens
     ficam), sem somar passos. Toda perícia da lista única existe (as que
     faltam entram destreinadas, d4, com id fixo — sem reabrir a criação). */
  function unirPericias(brutas, avisos) {
    var l = [], porChave = {};
    lista(brutas).forEach(function (x) {
      var q = normalizarPericia(x);
      if (!q) return;
      var k = q.chave + (q.chave === "aptidao" ? ":" + q.especializacao.toLowerCase() : "");
      var ja = porChave[k];
      if (avisos && q.origens.length && q.origens[0].chave !== q.chave && (ROTULO_DE_ALIAS[q.origens[0].chave] || q.origens[0].chave) !== K().nomeDaPericia(null, q.chave)) { var t = (ROTULO_DE_ALIAS[q.origens[0].chave] || q.origens[0].chave) + " agora se chama " + K().nomeDaPericia(null, q.chave) + " (a mesma perícia; o valor e os ganhos ficam)."; if (avisos.indexOf(t) < 0) avisos.push(t); }
      if (!ja) { porChave[k] = q; l.push(q); return; }
      /* colisão por alias (ex.: Pesquisar + Inspecionar) */
      var oa = ja.origens.length ? ja.origens : [{ chave: ja.chave, dado: ja.dado }];
      var ob = q.origens.length ? q.origens : [{ chave: q.chave, dado: q.dado }];
      var todas = oa.concat(ob.filter(function (o) { return !oa.some(function (z) { return z.chave === o.chave; }); }));
      todas.sort(function (a, b) { return b.dado - a.dado; });
      ja.origens = todas.slice(0, 4);
      ja.dado = ja.origens[0].dado;
      if (!ja.rotuloImpresso && q.rotuloImpresso) ja.rotuloImpresso = q.rotuloImpresso;
      if (avisos) avisos.push(K().nomeDaPericia(null, ja.chave) + ": as entradas " + ja.origens.map(function (o) { return o.chave; }).join(" e ") + " viraram uma só (vale o melhor valor; nada somado).");
    });
    var faltam = [];
    K().listaDePericias().forEach(function (d) {
      if (l.some(function (q) { return q.chave === d.chave; })) return;
      l.push({ id: "o2p-" + d.chave, chave: d.chave, especializacao: "", dado: 4, rotuloImpresso: "", atributoImpresso: "", origens: [] });
      faltam.push(d.nome);
    });
    if (avisos && faltam.length && brutas && brutas.length) avisos.push("Perícias da lista única acrescentadas como destreinadas (d4): " + faltam.join(", ") + ".");
    return l.slice(0, 60);
  }

  function normalizarHabilidade(x) {
    var h = obj(x);
    var ref = texto(h.ref, 60);
    var cat = K().HABILIDADES[ref];
    var e = obj(h.estado);
    return {
      id: texto(h.id, 80) || novoId(),
      ref: cat ? ref : "",
      nome: texto(h.nome || (cat ? cat.nome : ""), 80),
      texto: texto(h.texto || (cat ? cat.texto : ""), 1200),
      param: obj(copiar(h.param)),
      personalizada: !cat,
      origemEvolucao: texto(h.origemEvolucao, 80),
      /* de onde veio: perfil | vocacao | talentoso | geral | especializacao */
      origem: texto(h.origem, 30),
      estado: {
        espacos: inteiro(e.espacos, 0, 20),
        marcadores: inteiro(e.marcadores, 0, 20),
        reserva: lista(e.reserva).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || novoId(), faces: faces(o.faces, 4), alvo: texto(o.alvo, 120) }; }).slice(0, 8),
        indisponivel: e.indisponivel === true,
      },
    };
  }

  function numerico(v, min, max) { var n = Number(v); return isFinite(n) ? Math.max(min, Math.min(max, n)) : null; }
  function normalizarItem(x) {
    var i = obj(x);
    var passos = {}, bonus = {};
    /* Alias no modificador do item; dois aliases do mesmo bônus não somam. */
    Object.keys(obj(i.passos)).forEach(function (k) { var c = K().chaveDePericia(texto(k, 40)); if (passos[c] === undefined) passos[c] = inteiro(i.passos[k], -4, 4); });
    Object.keys(obj(i.bonus)).forEach(function (k) { var c = K().chaveDePericia(texto(k, 40)); if (bonus[c] === undefined) bonus[c] = inteiro(i.bonus[k], -5, 5); });
    var o = {
      id: texto(i.id, 80) || novoId(),
      nome: texto(i.nome, 120) || "Item",
      tipo: i.tipo === "arma" ? "arma" : "item",
      alcance: i.alcance === "distancia" ? "distancia" : "corpo",
      dano: inteiro(i.dano, -10, 50),
      categoria: texto(i.categoria, 30),
      armadura: inteiro(i.armadura, 0, 20),
      passos: passos,
      vestido: i.vestido === true,
      quantidade: i.quantidade === undefined || i.quantidade === null ? null : inteiro(i.quantidade, 0, 999),
      consumivel: texto(i.consumivel, 30),
      efeitos: lista(i.efeitos).map(function (s) { return texto(s, 40); }).filter(Boolean).slice(0, 8),
      especial: texto(i.especial, 600),
      descricao: texto(i.descricao, 1200),
    };
    /* Gamma: só entram os campos que o item tem — um item antigo continua
       igual, sem preço nem espaço inventados. */
    var esp = i.espacos === undefined || i.espacos === null || i.espacos === "" ? null : numerico(i.espacos, 0, 99);
    if (esp !== null) o.espacos = Math.round(esp * 2) / 2;
    if (i.preco !== undefined && i.preco !== null && i.preco !== "") o.preco = inteiro(i.preco, 0, 6);
    if (i.compra) o.compra = inteiro(i.compra, 0, 6);
    if (Object.keys(bonus).length) o.bonus = bonus;
    ["catalogo", "treino", "tipoDano", "elemento", "ferramenta", "ferramentaOrdo", "municaoDe", "homebrewId"].forEach(function (k) { if (i[k]) o[k] = texto(i[k], 80); });
    if (o.treino && !K().TREINOS[o.treino]) delete o.treino;
    if (i.maos) o.maos = inteiro(i.maos, 1, 2, 1);
    if (Array.isArray(i.props)) { var pr = i.props.map(String).filter(function (p, n, t) { return !!K().PROPRIEDADES[p] && t.indexOf(p) === n; }); if (pr.length) o.props = pr; }
    if (Array.isArray(i.contra) && i.contra.length) { o.contra = i.contra.map(function (t) { return texto(t, 20); }).slice(0, 6); if (i.contraFogo === "so" || i.contraFogo === "nao") o.contraFogo = i.contraFogo; }
    if (i.armaduraGasta) o.armaduraGasta = inteiro(i.armaduraGasta, 0, 20);
    if (i.capacidade) o.capacidade = inteiro(i.capacidade, 0, 20);
    if (i.passoCurto) o.passoCurto = inteiro(i.passoCurto, 0, 2);
    if (i.municao && typeof i.municao === "object") { var mc = inteiro(i.municao.capacidade, 1, 200, 1); o.municao = { tipo: texto(i.municao.tipo, 30), capacidade: mc, atual: inteiro(i.municao.atual === undefined ? mc : i.municao.atual, 0, mc) }; }
    if (i.cargas && typeof i.cargas === "object") { var cm = inteiro(i.cargas.max, 1, 200, 1);
      /* Abaixo de zero só ficava pela conta antiga, que descia para a unidade seguinte sem enchê-la: as que restam estão cheias. */
      if (i.cargas.atual < 0 && o.quantidade > 0 && !i.municaoDe) o.cargas = { max: cm, atual: cm };
      else o.cargas = { max: cm, atual: inteiro(i.cargas.atual === undefined ? cm : i.cargas.atual, 0, cm) }; }
    if (i.dadoEm && typeof i.dadoEm === "object" && i.dadoEm.pericia) o.dadoEm = { pericia: K().chaveDePericia(texto(i.dadoEm.pericia, 40)), faces: faces(i.dadoEm.faces, 6), quando: texto(i.dadoEm.quando, 60), acabaNoUm: i.dadoEm.acabaNoUm === true };
    if (i.uso && typeof i.uso === "object" && ["cura", "armaduraContra", "semAumentoLesao", "narrativa"].indexOf(i.uso.tipo) >= 0) {
      var us = i.uso;
      o.uso = { tipo: us.tipo };
      if (us.tipo === "cura") { o.uso.recurso = us.recurso === "pd" ? "pd" : "pv"; o.uso.dados = [inteiro(lista(us.dados)[0], 1, 10, 1), faces(lista(us.dados)[1], 4)]; }
      if (us.tipo === "armaduraContra") { o.uso.contra = lista(us.contra).filter(function (t) { return !!K().TIPOS_DANO[t]; }).slice(0, 6); o.uso.valor = inteiro(us.valor, 1, 10, 1); }
    }
    if (i.atordoa && typeof i.atordoa === "object") o.atordoa = { rodadas: inteiro(i.atordoa.rodadas, 1, 10, 1), dt: inteiro(i.atordoa.dt, 1, 40, 13) };
    ["vestivel", "empunhado", "cosmetico", "semDano"].forEach(function (k) { if (i[k] === true) o[k] = true; });
    if (i.vestidoEm) o.vestidoEm = inteiro(i.vestidoEm, 0, 999999999);
    return o;
  }

  function normalizarRelacao(x) {
    var r = obj(x);
    return {
      id: texto(r.id, 80) || novoId(),
      nome: texto(r.nome, 80),
      alvoPersonagemId: texto(r.alvoPersonagemId, 80),
      rotulo: texto(r.rotulo, 60),
      descricao: texto(r.descricao, 600),
      grau: [0, 1, 2, 3].indexOf(Number(r.grau)) >= 0 ? Number(r.grau) : 0,
      usadaEm: texto(r.usadaEm, 80),
    };
  }

  var TIPOS_EFEITO = ["passoAtributo", "passoPericia", "passoTodos", "dado", "acaoExtra"];
  var EXPIRA = ["teste", "rodada", "cena", "missao", "permanente"];
  function normalizarEfeito(x) {
    var e = obj(x);
    if (TIPOS_EFEITO.indexOf(e.tipo) < 0) return null;
    return {
      id: texto(e.id, 80) || novoId(),
      tipo: e.tipo,
      alvo: e.tipo === "passoPericia" ? K().chaveDePericia(texto(e.alvo, 40)) : texto(e.alvo, 40),
      n: inteiro(e.n, -4, 4),
      faces: e.faces ? faces(e.faces, 4) : 0,
      expira: EXPIRA.indexOf(e.expira) >= 0 ? e.expira : "cena",
      fonte: texto(e.fonte, 80),
      d20: e.d20 === true,
    };
  }

  /* Uma condição do Gamma. As três que já eram estados (caído,
     inconsciente e moribundo) continuam nos campos próprios. */
  function normalizarCondicao(x) {
    var c = obj(x);
    var cat = K().CONDICOES[c.id];
    if (!cat || cat.estado) return null;
    return {
      id: c.id,
      atributo: K().ATRIBUTOS[c.atributo] ? c.atributo : "",
      expira: ["rodada", "cena", "interludio", "cura"].indexOf(c.expira) >= 0 ? c.expira : "cena",
      rodadas: inteiro(c.rodadas, 0, 99),
      dano: texto(c.dano, 20), tipoDano: texto(c.tipoDano, 20),
      fonte: texto(c.fonte, 80),
    };
  }
  function normalizarEstado(x) {
    var s = obj(x);
    var v = estadoVazio();
    ["inconsciente", "moribundo", "caido", "morto", "colapso", "morteLenta"].forEach(function (k) { v[k] = s[k] === true; });
    v.perdeAcao = s.perdeAcao === true ? 2 : inteiro(s.perdeAcao, 0, 2);
    v.condicoes = lista(s.condicoes).map(normalizarCondicao).filter(Boolean).slice(0, 30);
    v.armaduraTemp = lista(s.armaduraTemp).map(function (a) { var o = obj(a); return { contra: lista(o.contra).map(function (t) { return texto(t, 20); }).slice(0, 6), valor: inteiro(o.valor, 0, 20), fonte: texto(o.fonte, 80) }; }).filter(function (a) { return a.valor > 0; }).slice(0, 8);
    v.semAumentoLesao = s.semAumentoLesao === true;
    v.morteLentaRodada = s.morteLentaRodada === null || s.morteLentaRodada === undefined ? null : inteiro(s.morteLentaRodada, 0, 100000);
    v.lesoes = lista(s.lesoes).map(function (l) { var o = obj(l); return { id: texto(o.id, 80) || novoId(), ref: texto(o.ref, 40), nome: texto(o.nome, 80), curado: o.curado === true, quando: texto(o.quando, 40) }; }).slice(0, 40);
    v.traumas = lista(s.traumas).map(function (l) { var o = obj(l); return { id: texto(o.id, 80) || novoId(), ref: texto(o.ref, 40), nome: texto(o.nome, 80), curado: o.curado === true, quando: texto(o.quando, 40) }; }).slice(0, 40);
    v.pavor = s.pavor ? faces(s.pavor, 6) : 0;
    v.testesLesao = inteiro(s.testesLesao, 0, 50);
    v.testesTrauma = inteiro(s.testesTrauma, 0, 50);
    v.pendentes = lista(s.pendentes).map(function (p) {
      var o = obj(p);
      if (["lesao", "trauma", "vigorAlpha", "disciplinaAlpha"].indexOf(o.tipo) < 0) return null;
      return { id: texto(o.id, 80) || novoId(), tipo: o.tipo, dt: inteiro(o.dt, 0, 99, 7), naoLetal: o.naoLetal === true, motivo: texto(o.motivo, 120) };
    }).filter(Boolean).slice(0, 10);
    v.reservas = lista(s.reservas).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || novoId(), faces: faces(o.faces, 6), fonte: texto(o.fonte, 80), expira: EXPIRA.indexOf(o.expira) >= 0 ? o.expira : "cena", alvo: texto(o.alvo, 120) }; }).slice(0, 16);
    v.acaoExtra = inteiro(s.acaoExtra, 0, 5);
    v.usos = {};
    Object.keys(obj(s.usos)).forEach(function (k) { v.usos[texto(k, 60)] = copiar(s.usos[k]); });
    v.missaoLocal = inteiro(s.missaoLocal, 1, 100000, 1);
    return v;
  }

  function normalizarMigracao(x) {
    if (!x || typeof x !== "object") return null;
    return { versao: inteiro(x.versao, 0, 99), de: texto(x.de, 40), quando: texto(x.quando, 40), avisos: lista(x.avisos).map(function (t) { return texto(t, 400); }).slice(0, 20), visto: x.visto === true };
  }
  /* A habilidade de perfil antiga vira a unificada: mesmo id de instância,
     nome e texto personalizados preservados; reservas incompatíveis
     expiram (sem reembolso); barra compatível não passa do novo limite. */
  function migrarHabilidade(x, avisos, originais) {
    var h = obj(x);
    var leg = K().HABILIDADES_LEGADAS[texto(h.ref, 60)];
    if (!leg) return normalizarHabilidade(h);
    var nova = K().HABILIDADES[leg.nova];
    var m = copiar(h);
    if (leg.param && !Object.keys(obj(m.param)).length) m.param = copiar(leg.param);
    var limite = Object.assign({}, nova.motor, obj(m.param));
    m.ref = leg.nova;
    if (!m.nome || m.nome === leg.nome) m.nome = nova.nome;
    if (!m.texto || m.texto === leg.texto) m.texto = nova.texto;
    var e = obj(m.estado);
    var notas = [];
    if (lista(e.reserva).length) { notas.push(lista(e.reserva).length + " dado(s) de Avaliação guardado(s) pela regra antiga expiraram"); e.reserva = []; }
    if (nova.motor.tipo === "impeto" && Number(e.espacos) > limite.espacos) { e.espacos = limite.espacos; notas.push("barra limitada a " + limite.espacos); }
    if (nova.motor.tipo === "analise" && Number(e.marcadores) > nova.motor.maximo) e.marcadores = nova.motor.maximo;
    m.estado = e;
    if (originais && !originais.some(function (o) { return o.ref === h.ref; })) originais.push({ ref: h.ref, nome: leg.nome, texto: leg.texto, fonte: leg.fonte });
    if (avisos) avisos.push(nova.nome + (leg.nome !== nova.nome ? " (antes " + leg.nome + ")" : "") + ": agora com o efeito unificado — " + nova.texto + (notas.length ? " (" + notas.join("; ") + ".)" : ""));
    return normalizarHabilidade(m);
  }

  function normalizarProcedencia(x) {
    if (!x || typeof x !== "object") return null;
    var p = obj(x);
    var impressos = {};
    Object.keys(obj(p.atributosImpressos)).forEach(function (k) { impressos[texto(k, 40)] = texto(p.atributosImpressos[k], 30); });
    return {
      preset: texto(p.preset, 40), nome: texto(p.nome, 120), fonte: texto(p.fonte, 40), pagina: p.pagina ? inteiro(p.pagina, 1, 999) : null,
      versaoDados: inteiro(p.versaoDados, 0, 9999), copiadoEm: texto(p.copiadoEm, 40), atributosImpressos: impressos,
      /* v9.4: o playtest de origem (Fonte) e o texto ORIGINAL das
         habilidades que mudaram para o efeito unificado. */
      origem: ["alpha", "beta", "gamma"].indexOf(p.origem) >= 0 ? p.origem : "",
      habilidadesOriginais: lista(p.habilidadesOriginais).map(function (h) { var o = obj(h); return { ref: texto(o.ref, 60), nome: texto(o.nome, 80), texto: texto(o.texto, 1200), fonte: texto(o.fonte, 40) }; }).slice(0, 12),
    };
  }

  /* A normalização é também a MIGRAÇÃO (v9.4), repetível: uma ficha sem
     `versaoRegras` (v9.0–9.3, com `perfilRegras`) passa ao caminho único
     — a ambientação e a procedência ficam; o perfil antigo vai para
     `migracao.de`. Um pedido que traga o perfil antigo não muda regra
     nenhuma: o campo é só lido como legado. */
  /* v9.21: Perfil e Ocupação Homebrew vêm com a CÓPIA guardada na ficha
     (ou, escolhidos de uma lista da biblioteca, do catálogo). Sem cópia e
     sem catálogo, o perfil some e a ocupação fica como "própria" (o nome
     escrito continua). */
  function homebrewDaFicha(b, v) {
    var k = K();
    if (!k.ehHomebrew) return;
    var hb = obj(b.homebrew), saida = {};
    if (k.ehHomebrew("perfil", b.perfil)) {
      var cp = obj(obj(hb.perfis)[b.perfil]), cat = k.PERFIS[b.perfil];
      var def = Object.keys(cp).length ? k.normalizarHomebrew("perfil", Object.assign({}, cp, { chave: b.perfil })) : (cat && cat.homebrew ? copiar(cat) : null);
      if (def) { k.registrarHomebrew("perfil", def); (saida.perfis = {})[b.perfil] = def; }
    }
    var ocId = obj(b.ocupacao).id;
    if (k.ehHomebrew("ocupacao", ocId)) {
      var cpo = obj(obj(hb.ocupacoes)[ocId]), cato = k.ocupacao(ocId);
      var defo = Object.keys(cpo).length ? k.normalizarHomebrew("ocupacao", Object.assign({}, cpo, { id: ocId })) : (cato && cato.homebrew ? copiar(cato) : null);
      if (defo) { k.registrarHomebrew("ocupacao", defo); (saida.ocupacoes = {})[ocId] = defo; }
    }
    var vocId = obj(b.vocacao).id;
    if (k.ehVocacaoHomebrew && k.ehVocacaoHomebrew(vocId)) {
      var cv = obj(obj(hb.vocacoes)[vocId]), catv = k.vocacao(vocId);
      var defv = Object.keys(cv).length ? k.normalizarHomebrew("vocacao", Object.assign({}, cv, { id: vocId })) : (catv && catv.homebrew ? copiar(catv) : null);
      if (defv) { k.registrarHomebrew("vocacao", defv); (saida.vocacoes = {})[vocId] = defv; }
    }
    if (Object.keys(saida).length) v.homebrew = Object.assign({ versao: 1 }, saida);
  }

  function normalizarVocacao(x) {
    var o = obj(x), e = obj(o.escolhas), saida = {};
    if (K().ATRIBUTOS[e.atributo]) saida.atributo = e.atributo;
    if (e.pericia) saida.pericia = texto(e.pericia, 60);
    if (K().TREINOS[e.proficiencia]) saida.proficiencia = e.proficiencia;
    if (e.poder) saida.poder = texto(e.poder, 80);
    var id = texto(o.id, 40), cat = K().vocacao(id);
    return { id: id, nome: texto(o.nome || (cat ? cat.nome : ""), 80), personalizada: o.personalizada === true || (!!id && !cat), escolhas: saida };
  }
  function normalizarRiqueza(x) {
    var o = obj(x), p = lista(o.perdidos);
    return { categoria: inteiro(o.categoria, 0, 7), perdidos: [0, 1, 2, 3, 4, 5].map(function (i) { return inteiro(p[i], 0, 50); }) };
  }

  /* Avisos da passagem de regras 1 → 2 (Gamma). Só dizem o que mudou no
     que a ficha TEM; vocação, natureza e patamar não são deduzidos. */
  function avisosDoGamma(b, v, avisos) {
    if (!(Number(b.versaoRegras) >= 1) && !b.perfilRegras) return;
    var l = lista(obj(b.base).pericias);
    function tem(ch) { return l.some(function (p) { return p && p.chave === ch && Number(p.dado) > 4; }); }
    if (tem("persuasao")) avisos.push("Persuasão agora se chama Carisma (a mesma perícia; o valor e os ganhos ficam).");
    if (tem("pesquisar")) avisos.push("Pesquisar agora se chama Inspecionar (a mesma perícia; o valor e os ganhos ficam).");
    if (tem("animais")) avisos.push("Animais não está nas perícias do Gamma (o manejo ficou em Sobrevivência). A sua continua na ficha, com o mesmo valor.");
    if (!v.vocacao.id && !v.vocacao.nome) avisos.push("Perfil, vocação e ocupação agora são três escolhas. Esta ficha continua valendo como está; a revisão assistida, em Personagem, deixa escolher vocação, natureza e riqueza quando quiser.");
  }

  /* Ímpeto da regra unificada anterior (5 espaços e ação extra) → Gamma
     (3 espaços). A exceção documentada de Heitor (5 espaços e +d10 por 2)
     volta para as fichas que vieram dela. */
  function migrarImpeto(b, v, avisos) {
    v.habilidades.forEach(function (h) {
      if (h.ref !== "impeto") return;
      var leg = K().HABILIDADES_LEGADAS.impeto_alpha5;
      if (!Object.keys(h.param).length && v.procedencia && v.procedencia.habilidadesOriginais.some(function (o) { return o.ref === "impeto_alpha5"; })) h.param = copiar(leg.param);
      if (/ação extra/.test(h.texto) && /Barra com 5 espaços/.test(h.texto)) h.texto = Object.keys(h.param).length ? leg.textoAtual : K().HABILIDADES.impeto.texto;
      var max = Object.assign({}, K().HABILIDADES.impeto.motor, h.param).espacos;
      var corte = h.estado.espacos > max;
      if (corte) h.estado.espacos = max;
      avisos.push("Ímpeto segue o Playtest Gamma: " + max + " espaços" + (Object.keys(h.param).length ? " e +d10 por 2 (exceção da ficha de Heitor)" : "") + "; a ação extra saiu, e só falhas em testes relevantes enchem a barra." + (corte ? " A sua barra foi limitada a " + max + "." : ""));
    });
  }

  function normalizar(bruto) {
    var b = obj(bruto);
    var legada = !(Number(b.versaoRegras) >= K().REGRAS.versao);
    var de = K().PERFIS_REGRAS[b.perfilRegras] ? b.perfilRegras : "";
    var v = fichaVazia(K().AMBIENTACOES[b.ambientacao] ? b.ambientacao : (de || "contemporaneo"));
    var avisos = [], originais = [];
    v.modoCriacao = ["rapida", "pronta", "livre", "guiada"].indexOf(b.modoCriacao) >= 0 ? b.modoCriacao : "livre";
    v.procedencia = normalizarProcedencia(b.procedencia);
    v.escolhas = b.escolhas && typeof b.escolhas === "object" ? copiar(b.escolhas) : null;
    homebrewDaFicha(b, v);
    v.perfil = K().PERFIS[b.perfil] ? b.perfil : "";
    var oc = obj(b.ocupacao);
    v.ocupacao = { id: texto(oc.id, 40), nome: texto(oc.nome, 80), personalizada: oc.personalizada === true };
    if (K().ehHomebrew && K().ehHomebrew("ocupacao", v.ocupacao.id) && !(v.homebrew && v.homebrew.ocupacoes && v.homebrew.ocupacoes[v.ocupacao.id])) { v.ocupacao.id = ""; v.ocupacao.personalizada = true; }
    v.vocacao = normalizarVocacao(b.vocacao);
    v.conceito = texto(b.conceito, 300);
    v.natureza = K().NATUREZAS[b.natureza] ? b.natureza : "";
    v.especializacao = texto(b.especializacao, 80);
    v.progressao = b.progressao === "gamma" ? "gamma" : "";
    v.proficiencias = lista(b.proficiencias).filter(function (p, i, t) { return !!K().TREINOS[p] && p !== "simples" && t.indexOf(p) === i; });
    v.riqueza = normalizarRiqueza(b.riqueza);
    v.nivel = inteiro(b.nivel, 1, 10, 1);
    v.patamar = K().PATAMARES[b.patamar] ? b.patamar : "";
    v.idade = texto(b.idade, 20);
    v.resumo = texto(b.resumo, 600);
    v.historia = texto(b.historia, 6000);
    v.aparencia = texto(b.aparencia, 2000);
    var base = obj(b.base);
    var at = obj(base.atributos);
    v.base.atributos = { fisico: faces(at.fisico, 6), mente: faces(at.mente, 6), emocao: faces(at.emocao, 6) };
    v.base.pericias = unirPericias(Array.isArray(base.pericias) ? base.pericias : [], legada ? avisos : null);
    var r = obj(b.recursos);
    var pv = obj(r.pv), pd = obj(r.pd);
    v.recursos.pv.max = inteiro(pv.max, 1, 999, 16);
    v.recursos.pv.atual = inteiro(pv.atual === undefined ? v.recursos.pv.max : pv.atual, 0, 999);
    v.recursos.pd.max = inteiro(pd.max, 1, 999, 12);
    v.recursos.pd.atual = inteiro(pd.atual === undefined ? v.recursos.pd.max : pd.atual, 0, 999);
    v.recursos.naoLetal = inteiro(r.naoLetal, 0, 999);
    v.recursos.armaduraGasta = inteiro(r.armaduraGasta, 0, 99);
    v.recursos.pvTemp = inteiro(r.pvTemp, 0, 999);
    v.recursos.pdTemp = inteiro(r.pdTemp, 0, 999);
    v.habilidades = lista(b.habilidades).map(function (h) { return migrarHabilidade(h, avisos, originais); }).slice(0, 40);
    v.itens = lista(b.itens).map(normalizarItem).slice(0, 80);
    v.relacoes = lista(b.relacoes).map(normalizarRelacao).slice(0, 24);
    /* Dois aliases do mesmo efeito não aplicam duas vezes. */
    var chavesEf = {};
    v.efeitos = lista(b.efeitos).map(normalizarEfeito).filter(Boolean).filter(function (e) { var k = [e.tipo, e.alvo, e.n, e.expira, e.fonte].join("|"); if (chavesEf[k]) return false; chavesEf[k] = true; return true; }).slice(0, 40);
    v.estado = normalizarEstado(b.estado);
    v.historico = lista(b.historico).map(function (h) { var o = obj(h); return { quando: texto(o.quando, 40), tipo: texto(o.tipo, 30), texto: texto(o.texto, 400), corrigido: o.corrigido === true }; }).slice(-80);
    v.local = b.local && typeof b.local === "object" ? (global.RAMAOrdem2Mesa ? global.RAMAOrdem2Mesa.normalizar(b.local) : copiar(b.local)) : null;
    v.operacoes = lista(b.operacoes).map(function (x) { return texto(x, 80); }).filter(Boolean).slice(-MAX_OPS);
    v.evolucao = global.RAMAOrdem2Evolucao ? global.RAMAOrdem2Evolucao.normalizar(b.evolucao) : (b.evolucao && typeof b.evolucao === "object" ? copiar(b.evolucao) : v.evolucao);
    v.paranormal = global.RAMAOrdem2Paranormal ? global.RAMAOrdem2Paranormal.normalizarBloco(b.paranormal) : (b.paranormal && typeof b.paranormal === "object" ? copiar(b.paranormal) : v.paranormal);
    if (legada && Number(b.versaoRegras) === 1) migrarImpeto(b, v, avisos);
    if (legada) avisosDoGamma(b, v, avisos);
    if (originais.length) {
      if (!v.procedencia) v.procedencia = normalizarProcedencia({ nome: "", origem: de === "alpha-contemporaneo" ? "alpha" : de === "beta-vigilia" ? "beta" : "" });
      originais.forEach(function (o) { if (!v.procedencia.habilidadesOriginais.some(function (x) { return x.ref === o.ref; })) v.procedencia.habilidadesOriginais.push(o); });
    }
    if (v.procedencia && !v.procedencia.origem && de) v.procedencia.origem = de === "alpha-contemporaneo" ? "alpha" : "beta";
    var antes = normalizarMigracao(b.migracao);
    if (legada && antes && !antes.visto) antes.avisos.forEach(function (t) { if (avisos.indexOf(t) < 0) avisos.push(t); });
    v.migracao = legada
      ? { versao: K().REGRAS.versao, de: de || (antes ? antes.de : ""), quando: new Date().toISOString(), avisos: avisos.slice(0, 20), visto: !avisos.length }
      : antes;
    /* Atual nunca acima do máximo efetivo. */
    v.recursos.pv.atual = Math.min(v.recursos.pv.atual, pvMax(v));
    v.recursos.pd.atual = Math.min(v.recursos.pd.atual, pdMax(v));
    return v;
  }

  /* ---------------------------------------------------------------
     O QUE A FICHA É AGORA (base + efeitos + itens + estado)
     --------------------------------------------------------------- */
  function habilidadePorRef(b, ref) { return lista(b.habilidades).filter(function (h) { return h.ref === ref; })[0] || null; }
  function temHabilidade(b, ref) { return !!habilidadePorRef(b, ref); }
  /* Patamar (Gamma p. 106): pelo nível, em quem segue a tabela do Gamma;
     nas fichas antigas, o que a pessoa informou. */
  function patamarDe(b) { return b.progressao === "gamma" ? K().patamarDoNivel(b.nivel) : (b.patamar || ""); }
  /* O motor de uma habilidade, com o que muda por patamar e os parâmetros
     próprios da ficha (Foco Mental de Alan: 2 PD/+d4; de Amanda: 4 PD/+d8). */
  function motorDe(h, b) {
    var cat = K().HABILIDADES[h.ref];
    if (!cat || !cat.motor) return null;
    var m = copiar(cat.motor);
    if (m.porPatamar) {
      var linha = m.porPatamar[b ? Math.max(0, K().indiceDoPatamar(patamarDe(b))) : 0] || {};
      Object.keys(linha).forEach(function (k) { m[k] = linha[k]; });
    }
    Object.keys(obj(h.param)).forEach(function (k) { m[k] = h.param[k]; });
    return m;
  }
  function habilidadesDoTipo(b, tipo) {
    return lista(b.habilidades).filter(function (h) { var m = motorDe(h, b); return m && m.tipo === tipo; });
  }

  /* Por id, pela chave ou por um alias (inspecionar, bruxaria, ofício). */
  function pericia(b, idOuChave) {
    var l = lista(b.base.pericias);
    var c = K().chaveDePericia(idOuChave);
    /* "aptidao:exatas": a Aptidão naquela especialização. */
    if (String(idOuChave).indexOf("aptidao:") === 0) { var ce = String(idOuChave).toLowerCase(); return l.filter(function (p) { return chaveComEsp(p).toLowerCase() === ce; })[0] || null; }
    return l.filter(function (p) { return p.id === idOuChave; })[0] ||
      l.filter(function (p) { return p.chave === c; })[0] || null;
  }
  function atributoBase(b, chave) {
    var p = K().pericia(null, chave);
    return p ? p.atributo : "mente";
  }
  function nomeDaPericia(b, p) {
    var n = K().nomeDaPericia(null, p.chave);
    return p.especializacao && p.chave === "aptidao" ? n + " (" + p.especializacao + ")" : n;
  }

  function passoDado(f, n, permitir20) {
    var D = [4, 6, 8, 10, 12];
    if (f === 20) return n < 0 ? passoDado(12, n + 1, permitir20) : 20;
    var i = D.indexOf(f);
    if (i < 0) i = 0;
    var j = i + n;
    if (j < 0) j = 0;
    if (j > 4) return permitir20 ? 20 : 12;
    return D[j];
  }

  /* Passos permanentes de itens vestidos (cota: Furtividade −1; elmo:
     Percepção −1). */
  function passosDeItens(b, periciaChave) {
    var n = 0, ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) { if (i.vestido && i.passos && i.passos[periciaChave] && (i.passos[periciaChave] < 0 || ativos.indexOf(i.id) >= 0)) n += i.passos[periciaChave]; });
    return n;
  }
  /* Itens vestidos (Gamma p. 84): só dois dão benefício, os que foram
     vestidos primeiro. O terceiro continua vestido, sem efeito, até outro
     sair. Cosméticos não contam; penalidades valem sempre. */
  var MAX_VESTIDOS = 2;
  function daBeneficio(i) {
    if (i.cosmetico) return false;
    return i.vestivel === true || i.armadura > 0 || !!i.bonus || !!i.capacidade || lista(i.efeitos).length > 0 || Object.keys(obj(i.passos)).some(function (k) { return i.passos[k] > 0; });
  }
  function vestidosAtivos(b) {
    return lista(b.itens).map(function (i, n) { return { i: i, n: n }; })
      .filter(function (x) { return x.i.vestido && daBeneficio(x.i); })
      .sort(function (x, y) { return (x.i.vestidoEm || 0) - (y.i.vestidoEm || 0) || x.n - y.n; })
      .slice(0, MAX_VESTIDOS).map(function (x) { return x.i.id; });
  }
  /* Um item que dá efeito agora: vestido (entre os dois), empunhado ou só
     carregado, conforme o que ele é. */
  function itemAtivo(b, i) {
    if (i.quantidade === 0) return false;
    if (i.vestivel || i.vestido) return i.vestido && vestidosAtivos(b).indexOf(i.id) >= 0;
    return true;
  }
  function passosDeEfeitos(b, tipo, alvo) {
    var n = 0, d20 = false;
    lista(b.efeitos).forEach(function (e) {
      if (e.tipo === tipo && (e.alvo === alvo || !alvo)) { n += e.n; if (e.d20) d20 = true; }
    });
    return { n: n, d20: d20 };
  }
  /* Evolução (v9.2): os passos dos registros vivos entram como passos
     permanentes — o valor impresso em `base` não muda. */
  function EV() { return global.RAMAOrdem2Evolucao; }
  function dadoDoAtributo(b, chave) {
    var e = passosDeEfeitos(b, "passoAtributo", chave);
    var base = b.evolucao && EV() ? EV().permanenteAtributo(b, chave) : (b.base.atributos[chave] || 6);
    if (b.base.atributos[chave] === 20) base = 20;
    return passoDado(base, e.n + passosDeCondicaoNoAtributo(b, chave), e.d20);
  }
  function dadoDaPericia(b, p) {
    if (!p) return 4;
    var e = passosDeEfeitos(b, "passoPericia", p.chave);
    var base = b.evolucao && EV() && p.dado !== 20 ? EV().permanentePericia(b, p) : p.dado;
    base = Math.max(base, facesDoPerito(b, p));
    return passoDado(base, e.n + passosDeItens(b, p.chave), e.d20);
  }
  function chaveComEsp(p) { return p.chave + (p.especializacao ? ":" + String(p.especializacao).toLowerCase() : ""); }
  /* Perito (Gamma p. 95): a perícia escolhida nunca fica abaixo do dado
     do patamar, mesmo acima do limite dele. */
  function ehDoPerito(m, p) { var a = String(m.pericia || ""); return !!a && (a === chaveComEsp(p) || (a.indexOf(":") < 0 && K().chaveDePericia(a) === p.chave && !p.especializacao)); }
  function facesDoPerito(b, p) {
    return habilidadesDoTipo(b, "perito").reduce(function (n, h) { var m = motorDe(h, b); return ehDoPerito(m, p) ? Math.max(n, m.faces) : n; }, 0);
  }
  function bonusDoPerito(b, p) {
    return p ? habilidadesDoTipo(b, "perito").reduce(function (n, h) { var m = motorDe(h, b); return ehDoPerito(m, p) ? Math.max(n, m.bonus || 0) : n; }, 0) : 0;
  }

  /* ---------------- condições ---------------- */
  function condicao(b, id) { return lista(b.estado.condicoes).filter(function (c) { return c.id === id; })[0] || null; }
  function passosDeCondicaoNoAtributo(b, atributo) {
    var n = 0;
    lista(b.estado && b.estado.condicoes).forEach(function (c) {
      var cat = K().CONDICOES[c.id];
      if (cat.atributo && c.atributo === atributo) n = Math.min(n, cat.atributo);
      if (cat.fixo && cat.fixo.atributo === atributo) n = Math.min(n, cat.fixo.n);
    });
    return n;
  }
  /* As condições que valem agora, com as que a ficha impõe (carga). */
  function condicoesAtivas(b) {
    var l = lista(b.estado.condicoes).slice();
    if (carga(b).estado === "lento" && !condicao(b, "lento")) l.push({ id: "lento", atributo: "", expira: "carga", rodadas: 0, dano: "", tipoDano: "", fonte: "Carga acima do Físico" });
    return l;
  }
  /* Reduções de passo que o teste sofre: uma por condição. */
  function passosDeCondicoes(b, t) {
    var l = [];
    condicoesAtivas(b).forEach(function (c) {
      var cat = K().CONDICOES[c.id], n = 0;
      if (t.ataque && cat.ataque) n = cat.ataque;
      if (cat.pericias && cat.pericias[t.pericia]) n = Math.min(n, cat.pericias[t.pericia]);
      if (n) l.push({ n: n, fonte: cat.nome });
    });
    return l;
  }
  function semAcao(b) {
    var c = lista(b.estado.condicoes).filter(function (x) { return K().CONDICOES[x.id].semAcao; })[0];
    return c ? K().CONDICOES[c.id].nome : "";
  }
  /* Dá uma condição, com as escaladas do texto (enfraquecido duas vezes no
     mesmo atributo → debilitado; fatigado → exausto → inconsciente). */
  function darCondicao(b, id, o) {
    var cat = K().CONDICOES[id], d = obj(o);
    if (!cat) return { ok: false, motivo: "Condição desconhecida." };
    if (cat.estado) { b.estado[id] = true; if (id === "inconsciente") b.estado.caido = true; return { ok: true, id: id }; }
    if (cat.atributo && !K().ATRIBUTOS[d.atributo]) return { ok: false, motivo: "Escolha o atributo." };
    var l = b.estado.condicoes;
    if (id === "enfraquecido") {
      if (l.some(function (c) { return c.id === "debilitado" && c.atributo === d.atributo; })) return { ok: true, id: "debilitado", ja: true };
      if (l.some(function (c) { return c.id === "enfraquecido" && c.atributo === d.atributo; })) { b.estado.condicoes = l.filter(function (c) { return !(c.id === "enfraquecido" && c.atributo === d.atributo); }); return darCondicao(b, "debilitado", d); }
    }
    if (id === "fatigado") {
      if (condicao(b, "exausto")) return darCondicao(b, "inconsciente", d);
      if (condicao(b, "fatigado")) { tirarCondicao(b, "fatigado"); return darCondicao(b, "exausto", d); }
    }
    if (id === "exausto" && condicao(b, "exausto")) return darCondicao(b, "inconsciente", d);
    if (id === "exausto") tirarCondicao(b, "fatigado");
    b.estado.condicoes = b.estado.condicoes.filter(function (c) { return !(c.id === id && c.atributo === (d.atributo || "")); });
    b.estado.condicoes.push(normalizarCondicao(Object.assign({}, d, { id: id })));
    return { ok: true, id: id };
  }
  function tirarCondicao(b, id, atributo) {
    if (K().CONDICOES[id] && K().CONDICOES[id].estado) { var tinha = b.estado[id]; b.estado[id] = false; return !!tinha; }
    var antes = b.estado.condicoes.length;
    b.estado.condicoes = b.estado.condicoes.filter(function (c) { return !(c.id === id && (!atributo || c.atributo === atributo)); });
    return b.estado.condicoes.length < antes;
  }

  /* Modificadores NUMÉRICOS de lesões e traumas (ver DIVERGENCIAS). */
  function modificadorNumerico(b, periciaChave, atributo) {
    var n = 0, partes = [];
    lista(b.estado.lesoes).forEach(function (l) {
      if (l.curado) return;
      var t = K().LESOES.filter(function (x) { return x.id === l.ref; })[0];
      if (t && t.efeito && t.efeito.tipo === "modPericia" && t.efeito.pericias[periciaChave]) { n += t.efeito.pericias[periciaChave]; partes.push(t.nome); }
    });
    lista(b.estado.traumas).forEach(function (l) {
      if (l.curado) return;
      var t = K().TRAUMAS.filter(function (x) { return x.id === l.ref; })[0];
      if (!t || !t.efeito) return;
      if (t.efeito.tipo === "modPericia" && t.efeito.pericias[periciaChave]) { n += t.efeito.pericias[periciaChave]; partes.push(t.nome); }
      if (t.efeito.tipo === "modAtributo" && t.efeito.atributo === atributo) { n += t.efeito.valor; partes.push(t.nome); }
    });
    /* Bônus de itens (Gamma p. 52): os positivos param em +2 por teste; o
       +1 do Perito lendário fica fora desse limite. Penalidades somam. */
    var mais = 0, vistos = {};
    lista(b.itens).forEach(function (i) {
      var q = i.bonus && i.bonus[periciaChave];
      if (!q || vistos[i.catalogo || i.id] || !itemAtivo(b, i)) return;
      vistos[i.catalogo || i.id] = true;
      if (q > 0) mais += q; else n += q;
      partes.push(i.nome);
    });
    return { valor: n + Math.min(K().LIMITES.bonusNumerico, mais), positivo: Math.min(K().LIMITES.bonusNumerico, mais), negativo: n, fontes: partes };
  }

  /* Robusto e Resoluto: o total do patamar de agora, nunca acumulado. */
  function extraDaVocacao(b, recurso) {
    return habilidadesDoTipo(b, "recursoPorPatamar").reduce(function (n, h) { var m = motorDe(h, b); return m.recurso === recurso ? n + m.valor : n; }, 0);
  }
  function pvMax(b) {
    var n = b.recursos.pv.max + (b.evolucao && EV() ? EV().extra(b, "pv") : 0) + extraDaVocacao(b, "pv");
    lista(b.estado && b.estado.lesoes).forEach(function (l) { if (l.ref === "laceracao" && !l.curado) n -= 2; });
    return Math.max(1, n);
  }
  function pdMax(b) {
    var n = b.recursos.pd.max + (b.evolucao && EV() ? EV().extra(b, "pd") : 0) + extraDaVocacao(b, "pd");
    lista(b.estado && b.estado.traumas).forEach(function (l) { if (l.ref === "chaga" && !l.curado) n -= 2; });
    return Math.max(1, n);
  }
  /* Pontos de armadura gerais: os dos itens vestidos (+1 com Segredo do
     Aço). As proteções do Gamma valem só contra o tipo delas e guardam o
     próprio gasto (armadurasContra). */
  function armaduraMax(b) {
    var n = 0, vestindo = false, ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) { if (i.vestido && i.armadura > 0 && !i.contra && ativos.indexOf(i.id) >= 0) { n += i.armadura; vestindo = true; } });
    if (vestindo) habilidadesDoTipo(b, "armaduraExtra").forEach(function (h) { n += Number(motorDe(h, b).valor) || 1; });
    return n;
  }
  function armaduraAtual(b) { return Math.max(0, armaduraMax(b) - b.recursos.armaduraGasta); }
  /* As proteções que servem contra um dano: [{ item | temp, resta }]. */
  function armadurasContra(b, tipoDano, deFogo) {
    if (!tipoDano) return [];
    var l = [], ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) {
      if (!i.vestido || !i.contra || i.contra.indexOf(tipoDano) < 0 || ativos.indexOf(i.id) < 0) return;
      if ((i.contraFogo === "so" && !deFogo) || (i.contraFogo === "nao" && deFogo)) return;
      var resta = i.armadura - (i.armaduraGasta || 0);
      if (resta > 0) l.push({ item: i.id, nome: i.nome, resta: resta });
    });
    lista(b.estado.armaduraTemp).forEach(function (a, n) { if (a.contra.indexOf(tipoDano) >= 0 && a.valor > 0) l.push({ temp: n, nome: a.fonte, resta: a.valor }); });
    return l;
  }

  function condicoes(b) {
    var s = b.estado, l = [];
    if (s.morto) l.push("morto");
    if (s.colapso) l.push("colapso");
    if (s.morteLenta) l.push("morteLenta");
    if (s.moribundo) l.push("moribundo");
    if (s.inconsciente) l.push("inconsciente");
    if (s.caido) l.push("caido");
    if (s.pavor) l.push("pavor");
    if (s.perdeAcao) l.push("perdeAcao");
    condicoesAtivas(b).forEach(function (c) { if (l.indexOf(c.id) < 0) l.push(c.id); });
    return l;
  }
  var NOMES_CONDICAO = { morto: "Morto", colapso: "Colapso total", morteLenta: "Morte lenta", moribundo: "Moribundo", inconsciente: "Inconsciente", caido: "Caído", pavor: "Pavor", perdeAcao: "Perde a próxima ação" };
  Object.keys(K().CONDICOES).forEach(function (k) { if (!NOMES_CONDICAO[k]) NOMES_CONDICAO[k] = K().CONDICOES[k].nome; });

  /* ---------------------------------------------------------------
     CARGA, MÃOS E COMPRAS (Gamma pp. 82–84)
     --------------------------------------------------------------- */
  function capacidadeExtra(b) { var a = vestidosAtivos(b); return lista(b.itens).reduce(function (n, i) { return n + (i.capacidade && i.vestido && a.indexOf(i.id) >= 0 ? i.capacidade : 0); }, 0); }
  /* Item sem espaço informado (ficha antiga) não pesa: a tela mostra
     quantos faltam, para ninguém ficar lento sem saber por quê. */
  function carga(b) {
    var usados = 0, semEspaco = 0;
    lista(b.itens).forEach(function (i) {
      if (i.cosmetico || i.quantidade === 0) return;
      if (i.espacos === undefined) { semEspaco++; return; }
      usados += i.espacos * (i.quantidade || 1);
    });
    var fisico = dadoSemCarga(b), extra = capacidadeExtra(b);
    var limite = fisico + extra, max = fisico * 2 + extra;
    return { usados: usados, limite: limite, max: max, semEspaco: semEspaco, estado: usados > max ? "impossivel" : usados > limite ? "lento" : "livre" };
  }
  function dadoSemCarga(b) { return dadoDoAtributo(b, "fisico"); }

  function maosLivres(b) {
    var total = lista(b.estado.lesoes).some(function (l) { return l.ref === "semMao" && !l.curado; }) ? 1 : 2;
    var usadas = lista(b.itens).reduce(function (n, i) { return n + (i.empunhado ? (i.maos || 1) : 0); }, 0);
    return { total: total, usadas: usadas, livres: total - usadas };
  }
  /* A quantidade conta a unidade em uso, e as cargas são só dela: com unidades e
     sem carga, a que está em uso foi esvaziada à mão, ou por um defeito antigo.
     Não dá para saber qual, então não se recarrega nem se gasta outra sozinho. */
  function motivoSemCarga(i) { return i.cargas && !i.municaoDe && i.quantidade !== 0 && i.cargas.atual <= 0 ? i.nome + ": a unidade em uso está sem cargas. Ajuste as cargas ou a quantidade no modo Edição." : ""; }
  function itemDe(b, id) { return lista(b.itens).filter(function (i) { return i.id === id; })[0] || null; }
  function empunhar(b, id, ligar) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (!ligar) { delete i.empunhado; return { ok: true }; }
    if (i.empunhado) return { ok: true };
    if (i.quantidade === 0) return { ok: false, motivo: i.nome + " acabou." };
    var m = maosLivres(b);
    if ((i.maos || 1) > m.livres) return { ok: false, motivo: i.nome + " pede " + (i.maos || 1) + (i.maos === 2 ? " mãos" : " mão") + "; livres: " + Math.max(0, m.livres) + ". Guarde outro item antes." };
    i.empunhado = true;
    return { ok: true };
  }
  function vestir(b, id, ligar) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (!ligar) { i.vestido = false; delete i.vestidoEm; return { ok: true }; }
    if (i.vestido) return { ok: true };
    i.vestido = true;
    i.vestidoEm = 1 + lista(b.itens).reduce(function (n, x) { return Math.max(n, x.vestidoEm || 0); }, 0);
    delete i.empunhado;
    return { ok: true, semBeneficio: daBeneficio(i) && vestidosAtivos(b).indexOf(i.id) < 0 };
  }

  /* Proficiências: as da ficha, a do Marcial e as que vêm de habilidades
     de arma de fogo. Simples todo mundo sabe. */
  function proficiencias(b) {
    var l = lista(b.proficiencias).slice();
    lista(b.habilidades).forEach(function (h) { var p = obj(h.param).proficiencia; if (p && K().TREINOS[p] && l.indexOf(p) < 0) l.push(p); });
    if (temHabilidade(b, "segredo_do_aco") && l.indexOf("historica") < 0) l.push("historica");
    return l;
  }
  function ehDeFogo(i) { return !!i && (lista(i.props).indexOf("fogo") >= 0 || i.categoria === "fogo"); }
  function sabeUsar(b, i) {
    if (!i || !i.treino || i.treino === "simples") return true;
    if (proficiencias(b).indexOf(i.treino) >= 0) return true;
    return ehDeFogo(i) && (temHabilidade(b, "linha_de_tiro") || temHabilidade(b, "para_bellum"));
  }

  /* Espaços de compra por preço (1–6): total da categoria menos os
     perdidos; usados pelos itens comprados. */
  function espacosDeCompra(b) {
    var cat = K().RIQUEZAS[riquezaEfetiva(b)];
    return [1, 2, 3, 4, 5, 6].map(function (v) {
      var bruto = cat ? cat.espacos[v - 1] : 0;
      var total = bruto >= K().INFINITO ? bruto : Math.max(0, bruto - b.riqueza.perdidos[v - 1]);
      var usados = lista(b.itens).filter(function (i) { return i.compra === v; }).reduce(function (n, i) { return n + (i.quantidade === null || i.quantidade === undefined ? 1 : Math.max(1, i.quantidade)); }, 0);
      return { preco: v, romano: K().PRECOS[v].romano, total: total, usados: usados, livres: total >= K().INFINITO ? K().INFINITO : total - usados, infinito: total >= K().INFINITO };
    });
  }
  /* Herança (Beta): uma categoria acima. */
  function riquezaEfetiva(b) { var c = b.riqueza.categoria; return c ? Math.min(7, c + (temHabilidade(b, "heranca") ? 1 : 0)) : 0; }
  function espacoPara(b, preco) {
    if (!preco) return { preco: 0 };
    return espacosDeCompra(b).filter(function (e) { return e.preco >= preco && e.livres > 0; })[0] || null;
  }
  /* `modo`: "compra" gasta espaço; "recebido" não (cena, presente, van). */
  function receberItem(b, item, modo) {
    var i = normalizarItem(Object.assign({}, item, { id: novoId() }));
    delete i.compra;
    if (modo === "compra" && i.preco) {
      if (!b.riqueza.categoria) return { ok: false, motivo: "Escolha a categoria de riqueza antes de comprar." };
      var e = espacoPara(b, i.preco);
      if (!e) return { ok: false, motivo: "Sem espaço de compra " + K().PRECOS[i.preco].romano + " ou maior." };
      i.compra = e.preco;
    }
    b.itens.push(i);
    return { ok: true, item: i, espaco: i.compra || 0 };
  }
  /* Vender (ou devolver) libera o espaço que o item ocupava. */
  function venderItem(b, id) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    b.itens = b.itens.filter(function (x) { return x.id !== id; });
    return { ok: true, espaco: i.compra || 0, nome: i.nome };
  }

  /* Pontos de relação (Gamma p. 108): metade do dado de Emoção, mais os
     do Cativante. As fichas prontas trazem a distribuição delas. */
  function pontosDeRelacao(b) {
    var emo = b.evolucao && EV() ? EV().permanenteAtributo(b, "emocao") : b.base.atributos.emocao;
    var total = Math.floor(emo / 2), extra = habilidadesDoTipo(b, "relacoesExtra").reduce(function (n, h) { return n + motorDe(h, b).valor; }, 0);
    var gastos = lista(b.relacoes).reduce(function (n, r) { return n + (r.grau || 0); }, 0);
    var propria = !!(b.procedencia && b.procedencia.origem === "gamma" && gastos > total + extra);
    return { total: total + extra, base: total, extra: extra, gastos: gastos, livres: propria ? 0 : total + extra - gastos, propria: propria };
  }

  /* ---------------------------------------------------------------
     CRIAÇÃO
     --------------------------------------------------------------- */
  function habilidadeDoCatalogo(ref, param) {
    var cat = K().HABILIDADES[ref];
    return normalizarHabilidade({ id: novoId(), ref: ref, nome: cat ? cat.nome : ref, texto: cat ? cat.texto : "", param: param || {} });
  }

  /* Uma CÓPIA de um preset: ids próprios, procedência e os números
     impressos. Nada é recalculado. */
  function dePreset(id, agora) {
    var p = K().preset(id);
    if (!p) return null;
    var v = fichaVazia(K().PERFIS_REGRAS[p.perfilRegras].ambientacao);
    v.modoCriacao = "pronta";
    v.natureza = p.natureza || "";
    v.progressao = p.progressao || "";
    v.proficiencias = lista(p.proficiencias).slice();
    v.riqueza.categoria = p.riqueza || 0;
    if (p.vocacao) v.vocacao = { id: p.vocacao.id, nome: "", personalizada: false, escolhas: copiar(p.vocacao.escolhas || {}) };
    var originais = p.habilidades.filter(function (h) { return K().HABILIDADES_LEGADAS[h.id]; }).map(function (h) { var l = K().HABILIDADES_LEGADAS[h.id]; return { ref: h.id, nome: l.nome, texto: l.texto, fonte: l.fonte }; });
    v.procedencia = { preset: p.id, nome: p.nome, fonte: p.fonte, pagina: p.pagina || null, versaoDados: K().VERSAO_DADOS, copiadoEm: agora || new Date().toISOString(), atributosImpressos: copiar(p.atributosImpressos || {}), origem: K().PERFIS_REGRAS[p.perfilRegras].fonte, habilidadesOriginais: originais };
    v.perfil = p.perfil;
    var oc = K().OCUPACOES.filter(function (o) { return o.nome === p.ocupacao; })[0];
    v.ocupacao = { id: oc ? oc.id : "", nome: p.ocupacao, personalizada: !oc && !!p.ocupacao };
    v.nivel = p.nivel;
    v.idade = p.idade ? String(p.idade) : "";
    v.resumo = p.resumo || "";
    v.base.atributos = copiar(p.atributos);
    /* A chave já entra unificada (a cópia não precisa de "origens"); o
       rótulo impresso (Inspecionar, Ofício…) fica. */
    v.base.pericias = unirPericias(p.pericias.map(function (x) {
      var ch = K().chaveDePericia(x.chave);
      var e = normalizarPericia(Object.assign({ id: novoId() }, x, { chave: ch, rotuloImpresso: x.rotuloImpresso || (ch !== x.chave && ROTULO_DE_ALIAS[x.chave] ? ROTULO_DE_ALIAS[x.chave] : "") }));
      if (p.atributosImpressos && p.atributosImpressos[x.chave]) e.atributoImpresso = p.atributosImpressos[x.chave];
      return e;
    }), null);
    v.recursos = { pv: { max: p.pv, atual: p.pv }, pd: { max: p.pd, atual: p.pd }, naoLetal: 0, armaduraGasta: 0, pvTemp: 0, pdTemp: 0 };
    v.habilidades = p.habilidades.map(function (h) {
      var leg = K().HABILIDADES_LEGADAS[h.id], ref = K().refDeHabilidade(h.id);
      var hb = habilidadeDoCatalogo(ref, h.param || (leg && leg.param) || {});
      if (h.texto || (leg && leg.textoAtual)) hb.texto = h.texto || leg.textoAtual;
      hb.origem = ref === K().HABILIDADE_DE_PERFIL[p.perfil] ? "perfil" : K().HABILIDADES[ref].vocacao ? "vocacao" : "";
      return hb;
    });
    v.itens = p.itens.map(function (i) { return normalizarItem(Object.assign({ id: novoId() }, i)); });
    v.relacoes = p.relacoes.map(function (r) { return normalizarRelacao(Object.assign({ id: novoId() }, r)); });
    return normalizar(v);
  }

  /* ---------------------------------------------------------------
     PERFIL E VOCAÇÃO: trocar tira a habilidade da escolha anterior e põe
     a da nova. É a mesma função na criação, na ficha e na revisão.
     --------------------------------------------------------------- */
  function trocarHabilidade(b, origem, refAntes, ref, param) {
    var ja = lista(b.habilidades).filter(function (h) { return h.ref && h.ref === ref && (h.origem === origem || !h.origem); })[0];
    b.habilidades = lista(b.habilidades).filter(function (h) { return h === ja || !(h.origem === origem || (!h.origem && refAntes && h.ref === refAntes)); });
    if (!ref) return;
    if (ja) { ja.origem = origem; if (param) ja.param = Object.assign({}, ja.param, param); return; }
    var h = habilidadeDoCatalogo(ref, param || {});
    h.origem = origem;
    b.habilidades.push(h);
  }
  function definirPerfil(b, id) {
    var antes = K().HABILIDADE_DE_PERFIL[b.perfil] || "";
    b.perfil = K().PERFIS[id] ? id : "";
    trocarHabilidade(b, "perfil", antes, K().HABILIDADE_DE_PERFIL[b.perfil] || "");
    return b;
  }
  /* As escolhas de dentro da vocação: atributo (Focado), perícia (Perito)
     e proficiência (Marcial). Devolve o que falta. */
  function escolhaDaVocacao(id) {
    var v = K().vocacao(id), h = v && K().HABILIDADES[v.habilidade];
    return (h && h.motor && h.motor.escolha) || "";
  }
  function definirVocacao(b, id, escolhas) {
    var antes = K().vocacao(b.vocacao.id), v = K().vocacao(id), e = obj(escolhas);
    var pede = v ? escolhaDaVocacao(id) : "";
    var guarda = {}, param = {};
    if (pede === "atributo" && K().ATRIBUTOS[e.atributo]) { guarda.atributo = e.atributo; param.atributo = e.atributo; }
    if (pede === "proficiencia" && (e.proficiencia === "historica" || e.proficiencia === "tatica")) { guarda.proficiencia = e.proficiencia; param.proficiencia = e.proficiencia; }
    if (pede === "pericia" && e.pericia) { guarda.pericia = texto(e.pericia, 60); param.pericia = guarda.pericia; }
    b.vocacao = v ? { id: v.id, nome: v.nome, personalizada: false, escolhas: guarda } : { id: "", nome: texto(e.nome, 80), personalizada: !!e.nome, escolhas: {} };
    /* Os poderes do Talentoso só fazem sentido com ela. */
    if (!v || v.habilidade !== "voc_talentoso") b.habilidades = lista(b.habilidades).filter(function (h) { return h.origem !== "talentoso"; });
    trocarHabilidade(b, "vocacao", antes ? antes.habilidade : "", v ? v.habilidade : "", param);
    /* Vocação Homebrew sem uma habilidade do catálogo: vale o texto dela. */
    if (v && v.homebrew && !v.habilidade && v.texto) b.habilidades.push(normalizarHabilidade({ nome: v.nome, texto: v.texto, origem: "vocacao" }));
    return b;
  }

  /* ---------------------------------------------------------------
     CRIAÇÃO RÁPIDA (Gamma pp. 88–99). Função pura: a tela guarda só as
     escolhas e a ficha é montada do zero a cada vez — voltar e trocar
     uma delas não deixa resto da anterior.
     --------------------------------------------------------------- */
  function conferirRapida(o) {
    var erros = [], d = obj(o), e = obj(d.escolhas);
    var oc = K().ocupacao(d.ocupacaoId), v = K().vocacao(d.vocacaoId);
    if (!K().PERFIS[d.perfil]) erros.push("Escolha o perfil.");
    if (!v) erros.push("Escolha a vocação.");
    if (!oc || !oc.atributos) erros.push("Escolha a ocupação.");
    var pede = v ? escolhaDaVocacao(v.id) : "";
    if (pede === "atributo" && !K().ATRIBUTOS[e.atributo]) erros.push(v.nome + ": escolha o atributo.");
    if (pede === "pericia" && !e.pericia) erros.push(v.nome + ": escolha a perícia.");
    if (pede === "proficiencia" && ["historica", "tatica"].indexOf(e.proficiencia) < 0) erros.push(v.nome + ": escolha armas históricas ou táticas.");
    return { ok: !erros.length, erros: erros, pede: pede };
  }
  function deRapida(o) {
    var c = conferirRapida(o), d = obj(o);
    if (!c.ok) return { ok: false, erros: c.erros };
    var oc = K().ocupacao(d.ocupacaoId);
    var v = fichaVazia(d.ambientacao);
    v.modoCriacao = "rapida";
    v.progressao = "gamma";
    v.nivel = 1;
    v.conceito = texto(d.conceito, 300);
    v.idade = texto(d.idade, 20); v.historia = texto(d.historia, 6000); v.aparencia = texto(d.aparencia, 2000);
    v.ocupacao = { id: oc.id, nome: oc.nome, personalizada: false };
    v.natureza = oc.natureza;
    v.base.atributos = copiar(oc.atributos);
    v.base.pericias = unirPericias(lista(oc.pericias).map(function (ch) { return { chave: ch, dado: 6 }; }).concat(lista(oc.aptidoes).map(function (a) { return { chave: "aptidao", especializacao: a, dado: 6 }; })), null);
    v.recursos.pv = { max: oc.pv, atual: oc.pv };
    v.recursos.pd = { max: oc.pd, atual: oc.pd };
    v.riqueza.categoria = K().RIQUEZA_INICIAL;
    definirPerfil(v, d.perfil);
    if (oc.homebrew && oc.habilidade) { var ho = habilidadeDoCatalogo(oc.habilidade, {}); ho.origem = "ocupacao"; v.habilidades.push(ho); }
    var esc = obj(d.escolhas);
    /* Perito em Aptidão: a especialização pode ser nova. */
    if (c.pede === "pericia" && String(esc.pericia).indexOf("aptidao:") === 0) {
      var nomeEsp = texto(esc.especializacao || String(esc.pericia).slice(8), 40);
      if (!v.base.pericias.some(function (p) { return chaveComEsp(p) === "aptidao:" + nomeEsp.toLowerCase(); })) v.base.pericias.push(normalizarPericia({ chave: "aptidao", especializacao: nomeEsp, dado: 4 }));
      esc = Object.assign({}, esc, { pericia: "aptidao:" + nomeEsp.toLowerCase() });
    }
    definirVocacao(v, d.vocacaoId, esc);
    var poder = obj(d.poder);
    if (K().vocacao(d.vocacaoId).habilidade === "voc_talentoso" && texto(poder.nome, 80).trim()) {
      v.habilidades.push(normalizarHabilidade({ nome: poder.nome, texto: poder.texto, origem: "talentoso" }));
    }
    var falhas = [];
    lista(d.itens).forEach(function (id) { var it = K().itemDoCatalogo(id); if (!it) return; var r = receberItem(v, it, "compra"); if (!r.ok) falhas.push(it.nome + ": " + r.motivo); });
    if (falhas.length) return { ok: false, erros: falhas };
    /* Vestir e empunhar o que couber, na ordem escolhida. */
    if (d.equipar !== false) v.itens.forEach(function (i) {
      if (i.vestivel && vestidosAtivos(v).length < MAX_VESTIDOS) vestir(v, i.id, true);
      else if (i.tipo === "arma" && (i.maos || 1) <= maosLivres(v).livres) empunhar(v, i.id, true);
    });
    v.relacoes = lista(d.relacoes).map(function (r) { return normalizarRelacao(Object.assign({}, r, { id: novoId() })); }).slice(0, 24);
    v.escolhas = { modo: "rapida", perfil: d.perfil, vocacao: d.vocacaoId, ocupacao: d.ocupacaoId, menteInicial: v.base.atributos.mente, versaoDados: K().VERSAO_DADOS };
    v.recursos.pv.atual = pvMax(v);
    v.recursos.pd.atual = pdMax(v);
    return { ok: true, bloco: normalizar(v) };
  }

  /* Revisão assistida de uma ficha antiga: só aplica o que a pessoa
     escolheu. PV, PD, dados e investimentos já existentes ficam. */
  function revisar(b, o) {
    var d = obj(o);
    if (d.vocacaoId) definirVocacao(b, d.vocacaoId, d.escolhas);
    if (K().NATUREZAS[d.natureza]) b.natureza = d.natureza;
    if (d.riqueza !== undefined) b.riqueza.categoria = inteiro(d.riqueza, 0, 7, b.riqueza.categoria);
    if (d.seguirGamma === true) b.progressao = "gamma";
    if (d.seguirGamma === false) b.progressao = "";
    b.historico.push({ quando: new Date().toISOString(), tipo: "revisao", texto: "Revisão assistida para o Playtest Gamma" + (d.vocacaoId && b.vocacao.nome ? ": vocação " + b.vocacao.nome : "") + (d.natureza ? "; natureza " + K().NATUREZAS[d.natureza].nome : "") + ".", corrigido: false });
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, pdMax(b));
    return b;
  }

  /* ---------------------------------------------------------------
     O RESUMO QUE A MESA LÊ
     --------------------------------------------------------------- */
  function resumoParaMesa(bruto) {
    var b = normalizar(bruto);
    return {
      ambientacao: b.ambientacao,
      perfil: b.perfil, perfilNome: b.perfil ? K().PERFIS[b.perfil].nome : "",
      vocacao: b.vocacao.nome, natureza: b.natureza,
      ocupacao: b.ocupacao.nome, nivel: b.nivel, patamar: patamarDe(b), progressao: b.progressao,
      atributos: { fisico: dadoDoAtributo(b, "fisico"), mente: dadoDoAtributo(b, "mente"), emocao: dadoDoAtributo(b, "emocao") },
      pv: { atual: b.recursos.pv.atual, max: pvMax(b), naoLetal: b.recursos.naoLetal, temp: b.recursos.pvTemp },
      pd: { atual: b.recursos.pd.atual, max: pdMax(b), temp: b.recursos.pdTemp },
      carga: carga(b),
      armadura: { atual: armaduraAtual(b), max: armaduraMax(b) },
      pavor: b.estado.pavor,
      condicoes: condicoes(b),
      lesoes: b.estado.lesoes.length,
      traumas: b.estado.traumas.filter(function (t) { return !t.curado; }).length,
      preset: b.procedencia ? b.procedencia.preset : "",
      evolucao: global.RAMAOrdem2Evolucao ? global.RAMAOrdem2Evolucao.resumo(b) : null,
      paranormal: global.RAMAOrdem2Paranormal ? global.RAMAOrdem2Paranormal.resumo(b) : null,
    };
  }

  /* Uma alteração com id: repetir o mesmo id não aplica de novo. */
  function aplicarOperacao(b, opId, fn) {
    if (opId && b.operacoes.indexOf(opId) >= 0) return { ok: true, repetida: true, eventos: [] };
    var copia = copiar(b);
    var r = fn(copia) || { ok: true };
    if (r.ok === false) return r;
    Object.keys(copia).forEach(function (k) { b[k] = copia[k]; });
    if (opId) { b.operacoes.push(opId); b.operacoes = b.operacoes.slice(-MAX_OPS); }
    return r;
  }

  /* O preset mudou desde a cópia? Só para AVISAR — a ficha não muda. */
  function presetDesatualizado(b) {
    return !!(b.procedencia && b.procedencia.preset && b.procedencia.versaoDados && b.procedencia.versaoDados !== K().VERSAO_DADOS);
  }

  global.RAMAOrdem2 = {
    VERSAO: VERSAO,
    fichaVazia: fichaVazia,
    normalizar: normalizar,
    estadoVazio: estadoVazio,
    normalizarItem: normalizarItem, normalizarRelacao: normalizarRelacao, normalizarHabilidade: normalizarHabilidade, normalizarEfeito: normalizarEfeito, normalizarPericia: normalizarPericia,
    novoId: novoId, copiar: copiar, inteiro: inteiro, texto: texto, faces: faces,
    pericia: pericia, atributoBase: atributoBase, nomeDaPericia: nomeDaPericia,
    passoDado: passoDado, dadoDoAtributo: dadoDoAtributo, dadoDaPericia: dadoDaPericia,
    modificadorNumerico: modificadorNumerico,
    pvMax: pvMax, pdMax: pdMax, armaduraMax: armaduraMax, armaduraAtual: armaduraAtual,
    condicoes: condicoes, NOMES_CONDICAO: NOMES_CONDICAO,
    habilidadePorRef: habilidadePorRef, temHabilidade: temHabilidade, motorDe: motorDe, habilidadesDoTipo: habilidadesDoTipo,
    habilidadeDoCatalogo: habilidadeDoCatalogo,
    dePreset: dePreset, conferirRapida: conferirRapida, deRapida: deRapida, revisar: revisar,
    definirPerfil: definirPerfil, definirVocacao: definirVocacao, escolhaDaVocacao: escolhaDaVocacao,
    patamarDe: patamarDe, bonusDoPerito: bonusDoPerito, facesDoPerito: facesDoPerito, chaveComEsp: chaveComEsp,
    condicao: condicao, condicoesAtivas: condicoesAtivas, passosDeCondicoes: passosDeCondicoes, darCondicao: darCondicao, tirarCondicao: tirarCondicao, semAcao: semAcao,
    MAX_VESTIDOS: MAX_VESTIDOS, vestidosAtivos: vestidosAtivos, daBeneficio: daBeneficio, itemAtivo: itemAtivo, motivoSemCarga: motivoSemCarga, itemDe: itemDe, vestir: vestir, empunhar: empunhar, maosLivres: maosLivres,
    carga: carga, armadurasContra: armadurasContra, proficiencias: proficiencias, sabeUsar: sabeUsar, ehDeFogo: ehDeFogo,
    espacosDeCompra: espacosDeCompra, riquezaEfetiva: riquezaEfetiva, espacoPara: espacoPara, receberItem: receberItem, venderItem: venderItem, pontosDeRelacao: pontosDeRelacao,
    resumoParaMesa: resumoParaMesa, aplicarOperacao: aplicarOperacao, presetDesatualizado: presetDesatualizado,
  };
})(typeof window !== "undefined" ? window : globalThis);
