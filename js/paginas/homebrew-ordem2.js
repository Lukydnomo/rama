/* =====================================================================
   R.A.M.A. — Homebrew · Perfil, Vocação e Ocupação de Ordem Paranormal RPG II
   ---------------------------------------------------------------------
   Uma etapa cada, na moldura dos editores de T20 (ferramentas de
   js/paginas/homebrew-origem-divindade-t20.js). Experimental, como a
   edição: a habilidade é uma do catálogo de Ordem II.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function K() { return global.RAMAOrdem2Catalogo; }
  function H() { return global.RAMAOrdem2Homebrew; }
  function F() { return global.RAMAHomebrewT20Estruturais.ferramentas; }
  function copia(x) { return JSON.parse(JSON.stringify(x)); }

  function editor(tipo, opcoes) {
    var o = opcoes || {};
    var reg = o.registro || null;
    var d = reg && reg.modelo && reg.modelo.def ? copia(reg.modelo.def) : { habilidade: "", ambientacoes: [] };
    d.ambientacoes = d.ambientacoes || [];
    var P = K().PERICIAS_GAMMA.filter(function (k) { return k !== "aptidao"; });
    function nomeP(k) { return K().nomeDaPericia(null, k); }
    var DADOS = [4, 6, 8, 10, 12].map(function (n) { return [n, "d" + n]; });
    var r = F().rascunho(reg);
    if (!r.descricao && d.texto) r.descricao = d.texto;
    var m;
    function mudou(rep) { r.sujo = true; if (rep) m.pintar(); else m.pintarLado(); }
    var c = F().controles(mudou);
    var rot = { perfil: "Perfil", vocacao: "Vocação", ocupacao: "Ocupação" }[tipo], pre = { perfil: "de perfil", vocacao: "da vocação", ocupacao: "de ocupação" }[tipo];
    function def() { var x = copia(d); x.nome = r.nome || rot + " Homebrew"; x.texto = r.descricao; x.homebrewId = reg ? reg.id : "rascunho"; x.chave = ""; x.id = ""; return K().normalizarHomebrew(tipo, x); }
    var habs = Object.keys(K().HABILIDADES).map(function (k) { return [k, K().HABILIDADES[k].nome]; }).sort(function (a, b) { return a[1].localeCompare(b[1]); });
    /* Os números impressos nas ocupações da criação rápida. */
    function numeros() {
      if (tipo !== "ocupacao") return [];
      var tem = !!d.atributos;
      var saida = [el("label.r-marca", {}, [el("input", { type: "checkbox", id: "hbo2ocupacao-num", checked: tem, onchange: function (ev) {
        if (ev.target.checked) { d.atributos = { fisico: 6, mente: 8, emocao: 6 }; d.pv = 9; d.pd = 9; d.natureza = "equilibrada"; d.pericias = []; d.aptidoes = []; }
        else ["atributos", "pv", "pd", "natureza", "pericias", "aptidoes"].forEach(function (k) { delete d[k]; });
        mudou(true);
      } }), el("span", { texto: "Entra na criação rápida (com dados, PV, PD e perícias)" })])];
      if (!tem) return saida;
      return saida.concat([
        el("div.faixa.hbc-par", {}, K().ORDEM_ATRIBUTOS.map(function (k) { return c.sel("hbo2oc-" + k, K().ATRIBUTOS[k].nome, DADOS, d.atributos[k], function (v) { d.atributos[k] = Number(v); }); })),
        el("div.faixa.hbc-par", {}, [
          c.num("hbo2oc-pv", "PV no 1º nível", d.pv, function (v) { d.pv = v; }), c.num("hbo2oc-pd", "PD no 1º nível", d.pd, function (v) { d.pd = v; }),
          c.sel("hbo2oc-nat", "Natureza", K().ORDEM_NATUREZAS.map(function (k) { return [k, K().NATUREZAS[k].nome]; }), d.natureza, function (v) { d.natureza = v; }),
        ]),
        c.marcas("hbo2oc-per", "Perícias em d6", P.map(function (k) { return [k, nomeP(k)]; }), d.pericias || [], function (k, on) { d.pericias = (d.pericias || []).filter(function (x) { return x !== k; }).concat(on ? [k] : []); }),
        c.txt("hbo2oc-apt", "Aptidões em d6", (d.aptidoes || []).join(", "), function (v) { d.aptidoes = v.split(",").map(function (x) { return x.trim(); }).filter(Boolean); }, 160, "Separe por vírgula. Ex.: Exatas, Burocracia."),
      ]);
    }
    function passo() {
      return el("div.pc-editor__passo", {}, [
        el("p.t-mini", { texto: "Ordem Paranormal RPG II é experimental: perfil, vocação e ocupação seguem o formato do Playtest Gamma. O que você criar aqui é conteúdo da mesa, não da edição." }),
        c.txt("hbo2" + tipo + "-nome", "Nome", r.nome, function (v) { r.nome = v; }, tipo === "ocupacao" ? 60 : 40),
        c.txt("hbo2" + tipo + "-desc", "Texto", r.descricao, function (v) { r.descricao = v; }, tipo === "vocacao" ? 600 : 300, tipo === "perfil" ? "Como os do playtest: \"Age primeiro e insiste até conseguir.\"" : null, true),
        tipo === "vocacao" ? c.txt("hbo2vocacao-res", "Em uma linha", d.resumo, function (v) { d.resumo = v; }, 120, "O que aparece no cartão da criação.") : null,
        c.sel("hbo2" + tipo + "-hab", "Habilidade " + pre, [["", tipo === "vocacao" ? "Só o texto acima" : "Nenhuma"]].concat(habs), d.habilidade, function (v) { d.habilidade = v; }, tipo === "vocacao" ? "A ficha usa a habilidade escolhida; sem nenhuma, o texto vira a habilidade e a mesa aplica." : "Entra na criação de personagens, como as do catálogo."),
        tipo === "ocupacao" ? c.marcas("hbo2ocupacao-amb", "Sugerida em", Object.keys(K().AMBIENTACOES).map(function (a) { return [a, K().AMBIENTACOES[a].nome]; }), d.ambientacoes, function (k, on) { var i = d.ambientacoes.indexOf(k); if (on && i < 0) d.ambientacoes.push(k); if (!on && i >= 0) d.ambientacoes.splice(i, 1); }) : null,
      ].concat(numeros(), [
        el("p.t-rotulo", { texto: "Prévia" }),
        el("ul.hbe-mini", {}, H().previa(tipo, def()).map(function (t) { return el("li", { texto: t }); })),
        m ? m.visibilidade() : null,
      ]));
    }
    m = F().moldura({ r: r, reg: reg, pref: "hbo2" + tipo, rotulo: rot.toLowerCase(), subtipo: tipo, sistema: "ordem2", aoSalvar: o.aoSalvar,
      titulo: (reg ? "Editar " : "Novo · ") + rot + " · Ordem II", rotuloSalvar: reg ? "Salvar" : "Criar " + rot.toLowerCase(),
      passos: [[rot, passo]],
      previa: function () { return H().previa(tipo, def()); },
      paraGravar: function () { var x = def(); ["chave", "id", "homebrewId", "homebrew", "nome", "texto", "vistas"].forEach(function (k) { delete x[k]; }); return x; },
      recarregar: function () { if (H()) H().carregarBiblioteca(true); },
      okCriar: rot + " criado(a). Aparece na criação de personagens de Ordem II.",
      okEditar: rot + " atualizado(a). As fichas que já usam continuam com a versão delas." });
    m.pintar();
    return m.janela;
  }

  global.RAMAHomebrewOrdem2 = { perfil: function (o) { return editor("perfil", o); }, vocacao: function (o) { return editor("vocacao", o); }, ocupacao: function (o) { return editor("ocupacao", o); } };
})(typeof window !== "undefined" ? window : globalThis);
