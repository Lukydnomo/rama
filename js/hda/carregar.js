/* =====================================================================
   R.A.M.A. — Hora de Aventura · carregar sob demanda
   ---------------------------------------------------------------------
   Páginas que só às vezes precisam de Hora de Aventura (a lista de
   personagens, que só cria) trazem este arquivo e nada mais: o catálogo,
   o motor e as telas vêm quando a pessoa pede. Páginas que desenham Hora
   de Aventura (ficha, campanha, Catálogo, Homebrew) carregam os arquivos
   direto, como os outros sistemas.

     garantir()  Promise: todos os arquivos (e o CSS) carregados, na
                 ordem; o que já está na página não carrega de novo
   ===================================================================== */

(function (global) {
  "use strict";

  var ARQUIVOS = [
    "js/hda/catalogo.js", "js/hda/acoes.js", "js/hda/proezas.js", "js/hda/bestiario.js",
    "js/hda/motor.js", "js/hda/regras.js", "js/hda/mesa.js", "js/hda/homebrew-hda.js",
    "js/hda/telas/hda-comum.js", "js/hda/telas/hda-rolagem.js", "js/hda/telas/hda-painel.js", "js/hda/telas/ficha-hda.js", "js/hda/telas/hda-criar.js",
  ];
  var ESTILOS = ["css/hda.css", "css/hda-ficha.css", "css/modern20/hda.css"];

  function url(caminho) { return global.RAMAUtil && global.RAMAUtil.url ? global.RAMAUtil.url(caminho) : "../" + caminho; }
  function versao() { return global.RAMAVersion ? "?v=" + encodeURIComponent(global.RAMAVersion.numero) : ""; }
  function jaTem(tag, atributo, caminho) {
    return Array.prototype.some.call(document.querySelectorAll(tag), function (n) { return String(n.getAttribute(atributo) || "").indexOf(caminho) >= 0; });
  }

  var emCurso = null;
  function um(caminho) {
    if (jaTem("script[src]", "src", caminho)) return Promise.resolve();
    return new Promise(function (ok, falha) {
      var s = document.createElement("script");
      s.src = url(caminho) + versao();
      s.async = false;
      s.onload = function () { ok(); };
      s.onerror = function () { s.remove(); falha(new Error("não carregou: " + caminho)); };
      document.head.appendChild(s);
    });
  }
  function estilos() {
    ESTILOS.forEach(function (c) {
      if (jaTem("link[rel=stylesheet]", "href", c)) return;
      var l = document.createElement("link");
      l.rel = "stylesheet"; l.href = url(c) + versao();
      document.head.appendChild(l);
    });
  }
  function garantir() {
    if (global.RAMAHdACriar && global.RAMAHdAMesa) return Promise.resolve();
    if (emCurso) return emCurso;
    estilos();
    emCurso = ARQUIVOS.reduce(function (p, c) { return p.then(function () { return um(c); }); }, Promise.resolve())
      .then(function () { emCurso = null; }, function (e) { emCurso = null; throw e; });
    return emCurso;
  }

  global.RAMAHdACarregar = { garantir: garantir, ARQUIVOS: ARQUIVOS };
})(window);
