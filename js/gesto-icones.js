/* =====================================================================
   R.A.M.A. — gestos sobre ícones
   ---------------------------------------------------------------------
   Um dedo sobre um ícone pode querer quatro coisas, e este arquivo só
   decide QUAL delas foi:

     toque           soltou logo, sem sair do lugar — é o clique de
                     sempre, do navegador; aqui nada acontece
     rolagem         o dedo andou antes do tempo do toque longo: o gesto
                     é da página, e este arquivo sai do caminho
     toque longo     ficou parado: abre o menu do ícone (aoMenu)
     arraste         andou DEPOIS do toque longo, sem levantar o dedo: o
                     menu fecha e o ícone acompanha o dedo
   Com mouse, o arraste começa ao mover e o menu é o botão direito; a
   tecla de menu (ou Shift+F10) abre o mesmo menu.

   Não sabe o que é uma pasta: quem recebe o arraste é a sessão que
   `aoIniciar` devolve ({ mover(x, y), rolagem(), soltar(), cancelar() }).
   js/arrastar.js continua sendo o arraste por alça das listas.

   DURANTE UM ARRASTE a página não pode trocar o ícone de origem: com
   toque, os eventos continuam indo para ele. Quem desenha pergunta
   `ativo()` antes.
   ===================================================================== */

(function (global) {
  "use strict";

  var TOQUE_LONGO = 420;
  var FOLGA_TOQUE = 10, FOLGA_MOUSE = 6;
  var BORDA = 64, PASSO_MAX = 15;

  function ligar(o) {
    var g = null;            // { fase, id, tipo, x0, y0, x, y, no, timer, sessao, quadro }
    var engolirAte = 0;
    var doc = global.document;

    function icone(alvo) { return alvo && alvo.closest ? alvo.closest(o.seletor) : null; }

    function largar() {
      if (!g) return;
      clearTimeout(g.timer);
      if (g.quadro) global.cancelAnimationFrame(g.quadro);
      g = null;
    }
    function engolir() { engolirAte = Date.now() + 450; }

    function terminar(soltou) {
      var s = g && g.sessao;
      if (g && g.fase !== "apertado") engolir();
      largar();
      if (!s) return;
      if (soltou) s.soltar(); else s.cancelar();
    }

    function longo() {
      if (!g || g.fase !== "apertado") return;
      g.fase = "menu";
      try { if (global.navigator.vibrate) global.navigator.vibrate(12); } catch (e) { /* sem vibração */ }
      o.aoMenu(g.no, { x: g.x, y: g.y });
    }

    function iniciar() {
      o.fecharMenu();
      var s = o.aoIniciar(g.no, { x: g.x, y: g.y });
      if (!s) { g.fase = "parado"; return; }
      g.fase = "arraste";
      g.sessao = s;
      s.mover(g.x, g.y);
      g.quadro = global.requestAnimationFrame(rolar);
    }

    /* Perto da borda de cima ou de baixo, o lugar onde o ícone está rola
       sozinho — mais depressa quanto mais perto. */
    function rolar() {
      if (!g || g.fase !== "arraste") return;
      var r = g.sessao.rolagem(), dy = 0;
      if (r) {
        var borda = Math.min(BORDA, (r.base - r.topo) / 4);
        if (g.y < r.topo + borda) dy = -Math.ceil(PASSO_MAX * Math.min(1, (r.topo + borda - g.y) / borda));
        else if (g.y > r.base - borda) dy = Math.ceil(PASSO_MAX * Math.min(1, (g.y - r.base + borda) / borda));
        if (dy && r.rolar(dy)) g.sessao.mover(g.x, g.y);
      }
      g.quadro = global.requestAnimationFrame(rolar);
    }

    function apertar(ev) {
      /* Outro toque é outra intenção: o clique dele vale. */
      engolirAte = 0;
      /* Um segundo dedo desiste do gesto. */
      if (g) { if (ev.pointerId !== g.id) terminar(false); return; }
      if (ev.button !== 0 || ev.isPrimary === false || ev.ctrlKey || ev.metaKey || ev.shiftKey) return;
      var no = icone(ev.target);
      if (!no || !o.vale(no)) return;
      g = { fase: "apertado", id: ev.pointerId, tipo: ev.pointerType || "mouse", x0: ev.clientX, y0: ev.clientY, x: ev.clientX, y: ev.clientY, no: no };
      if (g.tipo !== "mouse") g.timer = setTimeout(longo, TOQUE_LONGO);
    }

    function andar(ev) {
      if (!g || ev.pointerId !== g.id) return;
      g.x = ev.clientX; g.y = ev.clientY;
      if (g.fase === "arraste") { g.sessao.mover(g.x, g.y); return; }
      var d = Math.max(Math.abs(g.x - g.x0), Math.abs(g.y - g.y0));
      if (g.fase === "apertado") {
        if (g.tipo === "mouse") { if (d > FOLGA_MOUSE) { if (o.podeArrastar(g.no)) iniciar(); else g.fase = "parado"; } }
        else if (d > FOLGA_TOQUE) largar();
      } else if (g.fase === "menu" && d > FOLGA_TOQUE && o.podeArrastar(g.no)) iniciar();
    }

    function soltar(ev) {
      if (!g || ev.pointerId !== g.id) return;
      g.x = ev.clientX; g.y = ev.clientY;
      terminar(true);
    }
    function interromper(ev) { if (g && (!ev || ev.pointerId === undefined || ev.pointerId === g.id)) terminar(false); }

    doc.addEventListener("pointerdown", apertar, true);
    doc.addEventListener("pointermove", andar, true);
    doc.addEventListener("pointerup", soltar, true);
    doc.addEventListener("pointercancel", interromper, true);

    /* Depois do toque longo o dedo é nosso: sem isto o navegador rolaria a
       página e cancelaria o gesto. Antes dele, a rolagem é livre. */
    doc.addEventListener("touchmove", function (ev) {
      if (g && g.tipo !== "mouse" && g.fase !== "apertado" && ev.cancelable) ev.preventDefault();
    }, { passive: false });

    /* O clique que o navegador manda ao levantar o dedo não abre nada: nem
       o ícone, nem a opção do menu que tenha aberto debaixo do dedo. */
    doc.addEventListener("click", function (ev) {
      if (Date.now() > engolirAte || !(icone(ev.target) || ev.target.closest(".menu-icone__camada"))) return;
      engolirAte = 0;
      ev.preventDefault();
      ev.stopPropagation();
    }, true);

    doc.addEventListener("contextmenu", function (ev) {
      var no = icone(ev.target);
      if (!no || !o.vale(no)) return;
      ev.preventDefault();
      if (g && g.tipo !== "mouse") { longo(); return; }
      largar();
      var r = no.getBoundingClientRect();
      o.aoMenu(no, ev.clientX || ev.clientY ? { x: ev.clientX, y: ev.clientY } : { x: r.left + r.width / 2, y: r.top + r.height / 2 });
    });
    doc.addEventListener("dragstart", function (ev) { if (icone(ev.target)) ev.preventDefault(); });

    /* Esc desiste do arraste, e só dele: a janela aberta continua. */
    doc.addEventListener("keydown", function (ev) {
      if (ev.key === "ContextMenu" || (ev.key === "F10" && ev.shiftKey)) {
        var no = g ? null : icone(ev.target);
        if (no && o.vale(no)) { ev.preventDefault(); o.aoMenu(no, null); }
        return;
      }
      if (ev.key !== "Escape" || !g || g.fase !== "arraste") return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      terminar(false);
    }, true);
    global.addEventListener("blur", function () { interromper(); });
    global.addEventListener("orientationchange", function () { interromper(); });
    var largura = global.innerWidth;
    global.addEventListener("resize", function () { if (global.innerWidth !== largura) { largura = global.innerWidth; interromper(); } });
    doc.addEventListener("visibilitychange", function () { if (doc.visibilityState !== "visible") interromper(); });

    return {
      ativo: function () { return !!(g && g.fase === "arraste"); },
      cancelar: function () { interromper(); },
    };
  }

  global.RAMAGestoIcones = { ligar: ligar };
})(typeof window !== "undefined" ? window : globalThis);
