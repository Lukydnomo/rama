/* =====================================================================
   R.A.M.A. — a biblioteca com a mão: o menu, o arraste e as setas
   ---------------------------------------------------------------------
   `menu`      o menu de um item, igual pelo ⋯, pelo botão direito e pelo
               toque longo. Um só aberto de cada vez.
   `arrastar`  a sessão de um arraste (de um item ou do conjunto marcado),
               para js/gesto-icones.js, que decide quando ele começa.
   `posicionar` o mesmo resultado sem arrastar: o item anda pelas setas e
               só grava em “Concluir”.

   Nenhum dos três sabe o que é gravar: devolvem onde a pessoa soltou, e
   js/homebrew-biblioteca.js pede a mudança.

   DESTINOS DO ARRASTE
     [data-destino]  uma pasta fora da lista: a árvore, o caminho e, no
                     celular, a faixa com as pastas de cima
     [data-chave]    um item da lista. No meio de uma pasta entra nela; na
                     beirada (ou sobre uma criação) cai entre os dois, se a
                     vista estiver na ordem personalizada
   O que não pode receber o conjunto diz por quê enquanto o dedo está em
   cima. Soltar fora, ou Esc, não muda nada.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  var ABRIR_RAMO = 650;
  function A() { return global.RAMAArvoreHomebrew; }
  function anunciar(t) { global.RAMAArrastar.anunciar(t); }

  /* =================================================================
     O MENU
     -----------------------------------------------------------------
     o: { titulo, detalhe, itens: [{ rotulo, icone, perigo, marcado (uma
     escolha entre várias), aoClicar } | "separador"], ponto: { x, y } (botão direito), escurecer, aoFechar }
     ================================================================= */

  var aberto = null;

  function semSobras(itens) {
    return itens.filter(Boolean).filter(function (x, i, l) { return x !== "separador" || (i && l[i - 1] !== "separador" && i < l.length - 1); });
  }

  function menu(no, o) {
    if (aberto) aberto.fechar(false);
    var ancora = o.ancora || no, botoes = [];
    var lista = el("ul.r-menu__lista.menu-icone__lista", { role: "menu", "aria-label": "Opções de " + o.titulo }, semSobras(o.itens).map(function (x) {
      if (x === "separador") return el("li.r-menu__separador", { role: "separator" });
      var escolha = x.marcado !== undefined;
      var b = el("button.r-menu__item", {
        type: "button", role: escolha ? "menuitemradio" : "menuitem", "aria-checked": escolha ? String(x.marcado) : null, tabindex: "-1", class: x.perigo ? "r-menu__item--perigo" : "",
        onclick: function () { fechar(true); x.aoClicar(); },
      }, [escolha ? el("span.hbb-menu__certo", { "aria-hidden": "true" }, x.marcado ? [UI.simbolo("certo", 14)] : null) : x.icone ? UI.simbolo(x.icone, 16) : null, el("span", { texto: x.rotulo })]);
      botoes.push(b);
      return el("li", { role: "none" }, [b]);
    }));
    var caixa = el("div.menu-icone.hbb-menu", {}, [
      o.semTitulo ? null : el("div.menu-icone__cab", {}, [el("strong", { texto: o.titulo }), o.detalhe ? el("span.t-mini", { texto: o.detalhe }) : null]),
      lista,
    ]);
    var veu = el("div.menu-icone__veu", {
      class: o.escurecer ? "" : "hbb-menu__fora",
      onclick: function (ev) { ev.stopPropagation(); fechar(true); }, oncontextmenu: function (ev) { ev.preventDefault(); fechar(true); },
    });
    var raiz = el("div.menu-icone__camada.hbb-camada", {}, [veu, caixa]);
    document.body.appendChild(raiz);
    no.classList.add("hbb-com-menu");
    /* No documento: ao levantar o dedo do toque longo, o navegador tira o
       foco do menu, e Esc e as setas têm de continuar valendo. */
    document.addEventListener("keydown", teclado, true);

    var r = ancora.getBoundingClientRect(), w = caixa.offsetWidth, h = caixa.offsetHeight, margem = 8;
    var x = o.ponto ? o.ponto.x : ancora === no ? r.left + r.width / 2 - w / 2 : r.right - w;
    var y = o.ponto ? o.ponto.y : r.bottom + 4;
    if (y + h > global.innerHeight - margem) y = Math.max(margem, o.ponto ? global.innerHeight - h - margem : r.top - h - 4 >= margem ? r.top - h - 4 : global.innerHeight - h - margem);
    x = Math.max(margem, Math.min(global.innerWidth - w - margem, x));
    caixa.style.left = Math.round(x) + "px";
    caixa.style.top = Math.round(y) + "px";
    caixa.style.transformOrigin = (o.ponto ? "0" : Math.round(r.left + r.width / 2 - x) + "px") + " " + (y >= r.top || o.ponto ? "0" : "100%");
    if (botoes[0]) botoes[0].focus({ preventScroll: true });

    function teclado(ev) {
      var i = botoes.indexOf(document.activeElement), t = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: botoes.length - 1 }[ev.key];
      if (ev.key === "Escape" || ev.key === "Tab") { ev.preventDefault(); ev.stopImmediatePropagation(); fechar(true); return; }
      if (t === undefined && i < 0 && (ev.key === "Enter" || ev.key === " ")) t = 0;
      if (t === undefined) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (i < 0) t = ev.key === "ArrowUp" || ev.key === "End" ? botoes.length - 1 : 0;
      botoes[(t + botoes.length) % botoes.length].focus();
    }
    function fechar(comFoco) {
      document.removeEventListener("keydown", teclado, true);
      if (!raiz.parentNode) return;
      raiz.parentNode.removeChild(raiz);
      no.classList.remove("hbb-com-menu");
      aberto = null;
      if (comFoco) U.devolverFoco(o.foco || ancora);
      if (o.aoFechar) o.aoFechar();
    }
    aberto = { fechar: fechar };
    return aberto;
  }

  /* =================================================================
     O ARRASTE
     -----------------------------------------------------------------
     o: { no, chaves, visual (o desenho que acompanha o ponteiro),
          caixa ([data-chave] dentro dela), visiveis (chaves na ordem),
          diretorio (a pasta aberta, ou null fora de uma), reordena,
          grade, arvore: { rolagem, abrir(id), fechada(id) } ou null,
          faixa (celular: as pastas de cima) ou null, topo(), base(),
          impede(id) → "" ou o código de js/homebrew-arvore.js,
          motivo(codigo, id) → o texto, nomeDoLugar(id),
          soltar(destino), acabou() }
     destino: { para } ou { para, antes, depois, lugar }
     ================================================================= */

  /* Onde um item cairia ao lado de `vizinho`: os dois de quem ele fica
     entre, sem contar os que estão na mão. */
  function entreQuem(visiveis, chaves, vizinho, depois) {
    var fica = visiveis.filter(function (k) { return chaves.indexOf(k) < 0; });
    var i;
    if (vizinho === null) i = fica.length;
    else if (chaves.indexOf(vizinho) < 0) i = fica.indexOf(vizinho) + (depois ? 1 : 0);
    else i = visiveis.slice(0, visiveis.indexOf(vizinho)).filter(function (k) { return chaves.indexOf(k) < 0; }).length;
    var a = fica[i] || null, d = fica[i - 1] || null;
    return { antes: a, depois: d, lugar: !d ? "inicio" : !a ? "fim" : "entre" };
  }
  /* Soltar ali deixaria tudo como está? */
  function mesmoLugar(visiveis, chaves, p) {
    if (chaves.some(function (k) { return visiveis.indexOf(k) < 0; })) return false;
    var fica = visiveis.filter(function (k) { return chaves.indexOf(k) < 0; });
    var i = p.antes ? fica.indexOf(p.antes) : fica.length;
    return fica.slice(0, i).concat(visiveis.filter(function (k) { return chaves.indexOf(k) >= 0; }), fica.slice(i)).join(" ") === visiveis.join(" ");
  }

  function arrastar(o) {
    var rotulo = el("span.icone-fantasma__rotulo"), n = o.chaves.length;
    var fantasma = el("div.icone-fantasma.hbb-fantasma", { "aria-hidden": "true" }, [
      el("div.icone-fantasma__corpo", {}, [o.visual, n > 1 ? el("span.hbb-fantasma__n", { texto: String(n) }) : null]), rotulo,
    ]);
    var traco = el("div.hbb-traco", { "aria-hidden": "true", hidden: true });
    document.body.appendChild(fantasma);
    document.body.appendChild(traco);
    if (o.faixa) document.body.appendChild(o.faixa);
    document.documentElement.classList.add("arrastando-icone", "hbb-arrastando");
    var maos = [];
    U.$$("[data-chave]", o.caixa).forEach(function (x) { if (o.chaves.indexOf(x.dataset.chave) >= 0) { x.classList.add("hbb-na-mao"); maos.push(x); } });
    anunciar("Movendo " + (n === 1 ? "um item" : n + " itens") + ".");

    var destino = null, marcado = null, ramo = "", espera = 0, px = 0, py = 0;

    function marcar(no, classe) {
      if (marcado && (marcado.no !== no || marcado.classe !== classe)) marcado.no.classList.remove(marcado.classe);
      marcado = no ? { no: no, classe: classe } : null;
      if (no) no.classList.add(classe);
    }
    function dizer(t, recusado) {
      if (rotulo.textContent !== t) rotulo.textContent = t;
      fantasma.classList.toggle("icone-fantasma--recusado", !!recusado);
      var meio = rotulo.offsetWidth / 2 + 6;
      rotulo.style.left = Math.round(Math.max(meio, Math.min(global.innerWidth - meio, px)) - px) + "px";
    }
    function nada(t, recusado) { destino = null; marcar(null); traco.hidden = true; dizer(t || "", recusado); }

    function dentro(id, no) {
      var recusa = o.impede(id);
      traco.hidden = true;
      destino = recusa ? null : { para: id };
      marcar(no, recusa ? "hbb-recusa" : "hbb-recebe");
      dizer(recusa ? o.motivo(recusa, id) : (n > 1 ? "Mover " + n + " para " : "Mover para ") + o.nomeDoLugar(id), !!recusa);
    }
    /* A linha de inserção: na horizontal numa lista, na vertical na grade. */
    function entre(no, depois) {
      var chave = no ? no.dataset.chave : null, p = entreQuem(o.visiveis, o.chaves, chave, depois);
      var recusa = o.impede(o.diretorio);
      if (recusa && recusa !== "aqui") { nada(o.motivo(recusa, o.diretorio), true); return; }
      if (mesmoLugar(o.visiveis, o.chaves, p)) { nada(""); return; }
      marcar(null);
      destino = Object.assign({ para: o.diretorio }, p);
      var r = (no || o.caixa).getBoundingClientRect();
      if (!no) traco.hidden = true;
      else {
        traco.hidden = false;
        traco.className = "hbb-traco" + (o.grade ? " hbb-traco--em-pe" : "");
        if (o.grade) { traco.style.left = Math.round(depois ? r.right + 3 : r.left - 5) + "px"; traco.style.top = Math.round(r.top) + "px"; traco.style.height = Math.round(r.height) + "px"; traco.style.width = ""; }
        else { traco.style.left = Math.round(r.left) + "px"; traco.style.top = Math.round(depois ? r.bottom - 1 : r.top - 1) + "px"; traco.style.width = Math.round(r.width) + "px"; traco.style.height = ""; }
      }
      dizer(n > 1 ? "Soltar os " + n + " aqui" : "Soltar aqui");
    }

    function abrirRamo(id) {
      if (ramo === id) return;
      ramo = id;
      clearTimeout(espera);
      if (id && o.arvore && o.arvore.fechada(id)) espera = setTimeout(function () { o.arvore.abrir(id); avaliar(); }, ABRIR_RAMO);
    }

    function avaliar() {
      var sob = document.elementFromPoint(px, py), alvo = sob && sob.closest ? sob.closest("[data-destino]") : null;
      if (alvo) {
        abrirRamo(alvo.hasAttribute("data-no") ? alvo.dataset.destino : "");
        dentro(alvo.dataset.destino, alvo);
        return;
      }
      abrirRamo("");
      var item = sob && sob.closest ? sob.closest("[data-chave]") : null;
      if (item && !o.caixa.contains(item)) item = null;
      if (!item) {
        /* O vazio depois do último item é o fim da pasta aberta. */
        var b = o.caixa.getBoundingClientRect();
        if (o.diretorio !== null && px >= b.left && px <= b.right && py > o.topo() && py >= b.top && sob && (o.caixa.contains(sob) || sob.contains(o.caixa))) {
          if (o.reordena && o.visiveis.length) { entre(null, true); return; }
          if (!o.impede(o.diretorio)) { dentro(o.diretorio, o.caixa); return; }
        }
        nada("Solte para cancelar", true);
        return;
      }
      var chave = item.dataset.chave, r = item.getBoundingClientRect(), rx = (px - r.left) / r.width, ry = (py - r.top) / r.height;
      var pasta = A().ehPasta(chave), naMao = o.chaves.indexOf(chave) >= 0, d = o.grade ? rx : ry;
      if (pasta && !naMao && (!o.reordena || (d > 0.26 && d < 0.74))) { dentro(A().idDa(chave), item); return; }
      if (o.reordena) { entre(item, d >= 0.5); return; }
      if (naMao) { nada(""); return; }
      nada(o.diretorio === null ? "Solte em uma pasta" : "Nesta ordem a posição não muda: solte em uma pasta", true);
    }

    function acabar() {
      clearTimeout(espera);
      marcar(null);
      traco.remove();
      fantasma.remove();
      if (o.faixa) o.faixa.remove();
      maos.forEach(function (x) { x.classList.remove("hbb-na-mao"); });
      document.documentElement.classList.remove("arrastando-icone", "hbb-arrastando");
    }

    return {
      mover: function (x, y) {
        px = Math.max(4, Math.min(global.innerWidth - 4, x));
        py = y;
        fantasma.style.transform = "translate(" + Math.round(px) + "px," + Math.round(y) + "px)";
        fantasma.classList.toggle("icone-fantasma--baixo", y < 118);
        avaliar();
      },
      soltar: function () {
        var d = destino, dito = rotulo.textContent;
        acabar();
        o.acabou();
        if (d) o.soltar(d);
        else anunciar((fantasma.classList.contains("icone-fantasma--recusado") && dito !== "Solte para cancelar" ? dito + ". " : "") + "Nada mudou.");
      },
      cancelar: function () { acabar(); o.acabou(); anunciar("Movimento cancelado: nada mudou."); },
      /* Perto da borda, rola a árvore (se o ponteiro está nela) ou a página. */
      rolagem: function () {
        var cx = o.arvore && o.arvore.rolagem, b = cx ? cx.getBoundingClientRect() : null;
        if (b && b.width && px >= b.left && px <= b.right && py >= b.top - 8 && py <= b.bottom + 8 && cx.scrollHeight > cx.clientHeight) {
          return { topo: b.top, base: b.bottom, rolar: function (dy) { var a = cx.scrollTop; cx.scrollTop += dy; return cx.scrollTop !== a; } };
        }
        return { topo: o.topo(), base: o.base(), rolar: function (dy) { var a = global.scrollY; global.scrollBy(0, dy); return global.scrollY !== a; } };
      },
    };
  }

  /* =================================================================
     MUDAR A POSIÇÃO, SEM ARRASTAR
     -----------------------------------------------------------------
     o: { chave, nome, caixa, visiveis, grade, terminou(destino | null) }
     ================================================================= */

  function posicionar(o) {
    var no = o.caixa.querySelector('[data-chave="' + o.chave + '"]'), ordem = o.visiveis.slice(), acabou = false;
    if (!no) return null;
    function botao(rotulo, simbolo, fn, classe) {
      return el("button.r-botao.r-botao--mini", { type: "button", class: classe || "", "aria-label": rotulo, onclick: fn }, simbolo ? [UI.simbolo(simbolo, 14)] : [rotulo]);
    }
    var barra = el("div.icones-barra.hbb-passo", { role: "toolbar", "aria-label": "Mudar a posição de " + o.nome }, [
      el("span.icones-barra__nome", { texto: "Movendo " + o.nome }),
      el("div.icones-barra__acoes", {}, [
        botao("Um lugar antes", o.grade ? "esquerda" : "subir", function () { andar(-1); }),
        botao("Um lugar depois", o.grade ? "direita" : "descer", function () { andar(1); }),
        botao("Cancelar", "", function () { terminar(false); }, "r-botao--fantasma"),
        botao("Concluir", "", function () { terminar(true); }, "r-botao--principal"),
      ]),
    ]);
    document.body.appendChild(barra);
    no.classList.add("hbb-item--movendo");
    document.addEventListener("keydown", teclado, true);
    /* Em “Concluir”: as setas andam, Enter termina. */
    barra.querySelectorAll("button")[3].focus({ preventScroll: true });
    no.scrollIntoView({ block: "nearest" });

    function andar(d) {
      var i = ordem.indexOf(o.chave), para = Math.max(0, Math.min(ordem.length - 1, i + d));
      if (para === i) return;
      ordem.splice(i, 1);
      ordem.splice(para, 0, o.chave);
      var seguinte = ordem[para + 1];
      o.caixa.insertBefore(no, seguinte ? o.caixa.querySelector('[data-chave="' + seguinte + '"]') : null);
      no.scrollIntoView({ block: "nearest" });
      anunciar("Lugar " + (para + 1) + " de " + ordem.length + ".");
    }
    function teclado(ev) {
      var linha = 1;
      if (o.grade) { var l = no.offsetWidth || 1; linha = Math.max(1, Math.round(o.caixa.clientWidth / l)); }
      var d = { ArrowLeft: o.grade ? -1 : undefined, ArrowRight: o.grade ? 1 : undefined, ArrowUp: -linha, ArrowDown: linha }[ev.key];
      if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); terminar(false); return; }
      if (ev.key === "Enter" && !(ev.target.closest && ev.target.closest("button"))) { ev.preventDefault(); ev.stopImmediatePropagation(); terminar(true); return; }
      if (d === undefined) return;
      ev.preventDefault();
      ev.stopImmediatePropagation();
      andar(d);
    }
    function terminar(gravar) {
      if (acabou) return;
      acabou = true;
      document.removeEventListener("keydown", teclado, true);
      barra.remove();
      no.classList.remove("hbb-item--movendo");
      var i = ordem.indexOf(o.chave), a = ordem[i + 1] || null, d = ordem[i - 1] || null;
      o.terminou(gravar && ordem.join(" ") !== o.visiveis.join(" ") ? { antes: a, depois: d, lugar: a && d ? "entre" : a ? "inicio" : "fim" } : null);
    }
    return { andar: andar, terminar: terminar };
  }

  global.RAMAGestosHomebrew = {
    menu: menu, menuAberto: function () { return !!aberto; }, fecharMenu: function (comFoco) { if (aberto) aberto.fechar(comFoco); },
    arrastar: arrastar, posicionar: posicionar, entreQuem: entreQuem, mesmoLugar: mesmoLugar,
  };
})(window);
