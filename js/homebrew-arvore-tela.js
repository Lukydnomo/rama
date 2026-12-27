/* =====================================================================
   R.A.M.A. — a árvore de pastas da biblioteca, na tela
   ---------------------------------------------------------------------
   Um componente só para dois lugares: a lateral da biblioteca (navegar,
   abrir o menu de uma pasta, receber o que se arrasta) e o seletor de
   destino (escolher para onde vai, com os lugares que não servem dizendo
   por quê).

   Só os ramos abertos existem no documento: uma conta com centenas de
   pastas não desenha centenas de linhas. Quem guarda o que está aberto é
   quem usa a árvore.

   Teclado, o de uma árvore de arquivos: ↑ ↓ andam, → abre o ramo ou entra
   nele, ← fecha ou volta à pasta de cima, Home e End, letras procuram pelo
   começo do nome, Enter escolhe, Shift+F10 abre o menu.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function A() { return global.RAMAArvoreHomebrew; }

  /* c.rotulo           o nome da árvore, para o leitor de tela
     c.raiz             o nome da raiz
     c.montagem()       RAMAArvoreHomebrew.montar
     c.aberta(id), c.abrir(id, sim)
     c.atual()          a pasta marcada ("" a raiz, null nenhuma)
     c.aoIr(id, teclado)            `teclado`: o foco deve continuar aqui
     c.filtro()         já normalizado, ou ""
     c.numero(id)       quantos mostrar ao lado do nome (0 não mostra)
     c.impede(id)       por que não serve de destino ("" serve)
     c.acoes(id, no)    o menu de uma pasta; sem ela não há ⋯
     c.tecla(ev, id)    teclas a mais; true se tratou */
  function criar(c) {
    var nos = {}, ordem = [], foco = "", digitado = "", digitadoEm = 0;
    var raiz = el("ul.hbb-arvore", { role: "tree", "aria-label": c.rotulo, onclick: clicar, onkeydown: teclado });

    function filhasDe(m, id) { return (m.ordem[id] || []).filter(A().ehPasta).map(A().idDa); }

    function visiveis() {
      var m = c.montagem(), saida = [], filtro = c.filtro ? c.filtro() : "", so = null;
      if (filtro) {
        so = {};
        Object.keys(m.info).forEach(function (id) {
          if (!id || U.chaveDeBusca(m.info[id].nome).indexOf(filtro) < 0) return;
          m.info[id].caminho.forEach(function (x) { so[x] = true; });
        });
      }
      (function por(id, nivel, lugar, total) {
        var filhas = filhasDe(m, id).filter(function (f) { return !so || so[f]; });
        var aberta = !!filhas.length && (!id || !!so || c.aberta(id));
        saida.push({ id: id, nome: id ? m.info[id].nome : c.raiz, nivel: nivel, lugar: lugar, total: total, tem: !!filhas.length, aberta: aberta });
        if (aberta) filhas.forEach(function (f, i) { por(f, nivel + 1, i + 1, filhas.length); });
      })("", 1, 1, 1);
      return saida;
    }

    function linha(x) {
      var n = c.numero ? c.numero(x.id) : 0, motivo = c.impede ? c.impede(x.id) : "", marcada = c.atual() === x.id;
      var no = el("li.hbb-no", {
        role: "treeitem", tabindex: "-1", title: x.nome,
        class: (marcada ? "hbb-no--atual " : "") + (motivo ? "hbb-no--impedida " : "") + (x.id ? "" : "hbb-no--raiz"),
        "aria-level": x.nivel, "aria-posinset": x.lugar, "aria-setsize": x.total,
        "aria-expanded": x.tem ? String(x.aberta) : null, "aria-selected": String(marcada), "aria-disabled": motivo ? "true" : null,
        "aria-label": x.nome + (n ? ", " + n + (n === 1 ? " item" : " itens") : "") + (motivo ? ", " + motivo : ""),
        dataset: { no: x.id, destino: x.id },
      }, [
        el("span.hbb-no__seta", { "aria-hidden": "true" }, x.tem && x.id ? [UI.simbolo("direita", 12)] : null),
        el("span.hbb-no__icone", { "aria-hidden": "true" }, [UI.simbolo(x.id ? "pasta" : "arquivo", 16)]),
        el("span.hbb-no__nome", { texto: x.nome }),
        motivo ? el("span.hbb-no__motivo", { texto: motivo }) : null,
        n ? el("span.hbb-no__n", { "aria-hidden": "true", title: n + (n === 1 ? " item" : " itens") + ", contando as subpastas", texto: String(n) }) : null,
        c.acoes ? el("button.r-icone.hbb-no__menu", { type: "button", tabindex: "-1", "aria-label": "Opções de " + x.nome }, [UI.simbolo("tresPontos", 14)]) : null,
      ]);
      no.style.setProperty("--nivel", x.nivel - 1);
      return no;
    }

    /* Só troca as linhas que mudaram: o foco e a rolagem ficam. */
    function atualizar() {
      var lista = visiveis(), novos = {}, comFoco = raiz.contains(document.activeElement), antes = raiz.firstChild;
      ordem = lista.map(function (x) { return x.id; });
      lista.forEach(function (x) {
        var sinal = [x.nome, x.nivel, x.lugar, x.total, x.tem, x.aberta, c.atual() === x.id, c.numero ? c.numero(x.id) : 0, c.impede ? c.impede(x.id) : ""].join("|");
        var no = nos[x.id];
        if (!no || no._sinal !== sinal) {
          var novo = linha(x);
          novo._sinal = sinal;
          if (no && no.parentNode) { if (antes === no) antes = no.nextSibling; raiz.removeChild(no); }
          no = novo;
        }
        novos[x.id] = no;
        if (no !== antes) raiz.insertBefore(no, antes); else antes = antes.nextSibling;
      });
      while (antes) { var resto = antes.nextSibling; raiz.removeChild(antes); antes = resto; }
      nos = novos;
      if (!nos[foco]) foco = nos[c.atual()] ? c.atual() : visivelAcima(foco);
      ordem.forEach(function (id) { nos[id].tabIndex = id === foco ? 0 : -1; });
      if (comFoco && !raiz.contains(document.activeElement) && nos[foco]) nos[foco].focus({ preventScroll: true });
    }
    /* A pasta que se recolheu por cima de uma leva o foco dela. */
    function visivelAcima(id) {
      var m = c.montagem(), l = m.info[id] && m.info[id].caminho ? m.info[id].caminho.slice().reverse() : [];
      return l.filter(function (x) { return nos[x]; })[0] || "";
    }

    function focar(id, rolar) {
      if (!nos[id]) return;
      if (nos[foco]) nos[foco].tabIndex = -1;
      foco = id;
      nos[id].tabIndex = 0;
      nos[id].focus({ preventScroll: true });
      if (rolar !== false) nos[id].scrollIntoView({ block: "nearest" });
    }

    /* Abre o caminho até ela e a deixa à vista. */
    function mostrar(id) {
      var m = c.montagem(), i = m.info[id];
      if (id && i) i.caminho.slice(0, -1).forEach(function (x) { if (!c.aberta(x)) c.abrir(x, true); });
      atualizar();
      if (nos[id]) nos[id].scrollIntoView({ block: "nearest" });
    }

    function noDe(ev) { var n = ev.target.closest ? ev.target.closest("[data-no]") : null; return n && raiz.contains(n) ? n : null; }
    function trocar(id, sim) { c.abrir(id, sim); atualizar(); }

    function clicar(ev) {
      var no = noDe(ev);
      if (!no) return;
      var id = no.dataset.no, tem = no.hasAttribute("aria-expanded"), aberta = no.getAttribute("aria-expanded") === "true";
      if (ev.target.closest(".hbb-no__menu")) { c.acoes(id, no); return; }
      if (tem && id && ev.target.closest(".hbb-no__seta")) { trocar(id, !aberta); focar(id, false); return; }
      foco = id;
      c.aoIr(id);
    }

    function teclado(ev) {
      var no = noDe(ev);
      if (!no || ev.altKey) return;
      var id = no.dataset.no, i = ordem.indexOf(id), tem = no.hasAttribute("aria-expanded"), aberta = no.getAttribute("aria-expanded") === "true", m = c.montagem();
      if (c.tecla && c.tecla(ev, id)) { ev.preventDefault(); return; }
      if (ev.ctrlKey || ev.metaKey) return;
      var para = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: ordem.length - 1 }[ev.key];
      if (para !== undefined) { ev.preventDefault(); if (ordem[para] !== undefined) focar(ordem[para]); return; }
      if (ev.key === "ArrowRight") { ev.preventDefault(); if (tem && !aberta) trocar(id, true); else if (aberta) focar(ordem[i + 1]); return; }
      if (ev.key === "ArrowLeft") { ev.preventDefault(); if (id && aberta && c.aberta(id)) trocar(id, false); else if (id) focar(m.info[id].pai); return; }
      if (ev.key === "Enter" || ev.key === " ") { if (ev.target !== no) return; ev.preventDefault(); c.aoIr(id, true); return; }
      if (ev.key.length !== 1) return;
      digitado = Date.now() - digitadoEm > 700 ? ev.key : digitado + ev.key;
      digitadoEm = Date.now();
      var chave = U.chaveDeBusca(digitado), daqui = ordem.slice(i + (digitado.length === 1 ? 1 : 0)).concat(ordem);
      var achou = daqui.filter(function (x) { return x && U.chaveDeBusca(m.info[x].nome).indexOf(chave) === 0; })[0];
      if (achou) { ev.preventDefault(); focar(achou); }
    }

    return {
      el: raiz, atualizar: atualizar, focar: focar, mostrar: mostrar,
      no: function (id) { return nos[id] || null; },
      /* A linha pela qual o Tab entra. */
      emFoco: function () { return foco; },
      quantas: function () { return ordem.length; },
    };
  }

  global.RAMAArvoreTela = { criar: criar };
})(window);
