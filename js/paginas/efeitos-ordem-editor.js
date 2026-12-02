/* =====================================================================
   R.A.M.A. — editor de "Efeitos na conta" de Ordem Paranormal
   ---------------------------------------------------------------------
   A mesma lista fechada de efeitos das origens, trilhas e poderes
   Homebrew (RAMAOrdemHomebrew.EFEITOS: Defesa, Esquiva, Bloqueio,
   Deslocamento, Atributo, PV/PE/SAN, limite de PE, resistência, bônus em
   perícia), para as habilidades criadas à mão (na ficha e na biblioteca).
   Só dados: nada escrito no texto é interpretado.

     var b = RAMAEditorDeEfeitosOrdem.bloco({ efeitos, titulo, ajuda });
     b.el        o fieldset
     b.valor()   a lista normalizada (vazia = sem efeito)
   Opções: tipos (as chaves permitidas; omitido = todas), normalizar
   (a função que limpa a lista; omitido = normalizarEfeitos) e aoMudar
   (chamada a cada mudança, com a lista normalizada).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function H() { return global.RAMAOrdemHomebrew; }
  function C() { return global.RAMAOrdemCatalogo; }

  var contador = 0;

  function bloco(opcoes) {
    var o = opcoes || {};
    var lista = (o.efeitos || []).map(function (e) { return JSON.parse(JSON.stringify(e)); });
    var raiz = el("fieldset.r-campo.hbo-efeitos");
    var id = "efo" + (++contador);
    if (!H() || !H().EFEITOS) {
      raiz.appendChild(el("p.t-mini", { texto: "Os efeitos de Ordem não carregaram nesta página." }));
      return { el: raiz, valor: function () { return lista; } };
    }

    function sel(sid, rotulo, pares, valor, ao) {
      return el("div.r-campo", {}, [el("label", { for: sid, texto: rotulo }), el("select.r-selecao", { id: sid, onchange: function (ev) { ao(ev.target.value); pintar(); } },
        pares.map(function (p) { return el("option", { value: p[0], texto: p[1], selected: String(p[0]) === String(valor === undefined ? "" : valor) }); }))]);
    }

    var permitidos = H().EFEITOS.filter(function (e) { return !o.tipos || o.tipos.indexOf(e.chave) >= 0; });
    var normalizar = o.normalizar || H().normalizarEfeitos;
    function avisar() { if (o.aoMudar) o.aoMudar(normalizar(lista)); }

    var pintado = false;
    function pintar() {
      if (pintado) avisar();
      pintado = true;
      var tipos = permitidos.map(function (e) { return [e.chave, e.rotulo]; });
      U.trocar(raiz, [el("legend.r-rotulo", { texto: o.titulo || "Efeito na conta da ficha (opcional)" })].concat(lista.map(function (ef, i) {
        var spec = permitidos.filter(function (e) { return e.chave === ef.tipo; })[0] || permitidos[0];
        var valor = el("input.r-entrada.r-entrada--numero", { id: id + "-v" + i, inputmode: "numeric", maxlength: 3, value: String(ef.valor === undefined ? "" : ef.valor),
          oninput: function (ev) { ef.valor = Number(ev.target.value) || 0; avisar(); } });
        return el("div.faixa.hbc-par", {}, [
          sel(id + "-t" + i, "Efeito", tipos, ef.tipo, function (v) {
            ef.tipo = v;
            if (v === "bonusPericia" && !ef.pericias) ef.pericias = ["atletismo"];
            if (v === "atributo" && !ef.atributo) ef.atributo = "vig";
            if (v === "resistenciaDano" && !ef.dano) { ef.dano = "impacto"; if (!(ef.valor > 0)) ef.valor = 5; }
          }),
          el("div.r-campo", {}, [el("label", { for: id + "-v" + i, texto: ef.tipo === "deslocamento" ? "Metros" : "Valor" }), valor]),
          spec.pericia ? sel(id + "-p" + i, "Perícia", C().PERICIAS.map(function (p) { return [p.chave, p.nome]; }), (ef.pericias || [])[0], function (v) { ef.pericias = [v]; }) : null,
          spec.atributo ? sel(id + "-a" + i, "Atributo", Object.keys(H().NOMES_ATRIBUTO).map(function (k) { return [k, H().NOMES_ATRIBUTO[k]]; }), ef.atributo, function (v) { ef.atributo = v; }) : null,
          spec.dano ? sel(id + "-d" + i, "Tipo de dano", H().DANOS, ef.dano, function (v) { ef.dano = v; }) : null,
          el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Remover", onclick: function () { lista.splice(i, 1); pintar(); } }),
        ]);
      })).concat([
        lista.length < 4 ? el("button.r-botao.r-botao--mini", { type: "button", texto: "+ Efeito", onclick: function () { lista.push({ tipo: permitidos[0].chave, valor: 1 }); pintar(); } }) : null,
        el("p.r-ajuda", { texto: o.ajuda || "Entra nos números da ficha de Ordem enquanto a habilidade estiver nela, com o nome dela como origem. Sem efeito, a habilidade é só texto." }),
      ]));
    }
    pintar();
    return { el: raiz, valor: function () { return normalizar(lista); } };
  }

  global.RAMAEditorDeEfeitosOrdem = { bloco: bloco };
})(window);
