/* =====================================================================
   R.A.M.A. — os itens da biblioteca de Homebrew
   ---------------------------------------------------------------------
   O que cada item é, o que se pode fazer com ele e como ele aparece, na
   lista e na grade. Quem decide o que mostrar é js/homebrew-biblioteca.js.

   UM ITEM
     { chave, nome, estado, registro, tipo, sistema, resumo, autor, quando,
       etiqueta, local: { id, nome, caminho } | null, dentro: { pastas,
       itens, todos }, previas: [registro…], estrela: true | false (só em
       Públicas: é favorito? ) }
     estado: "pasta" · "privada" · "publica" (próprias) · "favorito" (de
     outra conta, acessível) · "alheia" (de outra conta, em Públicas, sem
     ser favorita) · "indisponivel" (a referência sem o original)

   AS AÇÕES (`acoes`) saem de uma conta só: o menu ⋯, o botão direito, o
   toque longo e a barra da seleção perguntam a ela. O servidor confere de
   novo cada uma.

   Os nós não têm evento próprio: a lista escuta por todos, e `conciliar`
   reaproveita os que não mudaram (a miniatura carregada, o foco).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  function el(a, b, c) { return U.el(a, b, c); }

  /* =================================================================
     O QUE DÁ PARA FAZER
     -----------------------------------------------------------------
     x: { estado }
     em: { area: "meus" | "favoritos" | "publicos", completa (o servidor
           conhece a biblioteca nova), disponivel (as pastas), pasta (onde
           o item está; "" na raiz), aqui (a pasta aberta, ou null fora de
           uma), haPastas, reordena, sozinho (não há com quem trocar de
           lugar) }
     ================================================================= */

  function acoes(x, em) {
    var p = x.estado === "pasta", meu = x.estado === "privada" || x.estado === "publica", outro = x.estado === "favorito" || x.estado === "alheia";
    var naBiblioteca = x.estado !== "alheia", organiza = em.disponivel && naBiblioteca, l = [];
    function por(id, vale) { if (vale) l.push(id); }

    por("abrir", p || meu || outro);
    por("conferir", x.estado === "indisponivel");
    por("subpasta", p && em.completa);
    por("renomear", p);
    por("editar", meu);
    por("duplicar", meu);
    por("copiar", outro);
    por("favoritar", x.estado === "alheia" && em.completa);
    por("favoritarEm", x.estado === "alheia" && em.completa && em.haPastas);
    por("localizar", naBiblioteca && em.aqui !== em.pasta);
    por("mover", organiza && (em.completa || !p));
    por("retirar", organiza && !p && !!em.pasta && em.completa);
    por("posicao", !!em.reordena && !em.sozinho && em.completa);
    por("selecionar", em.completa);
    por("publicar", x.estado === "privada" && em.completa);
    por("privar", x.estado === "publica" && em.completa);
    por("exportar", meu || outro);
    por("desfavoritar", em.completa && (x.estado === "favorito" || x.estado === "indisponivel"));
    por("excluir", p || meu);
    return l;
  }

  /* O que uma seleção inteira aceita. `t`: { pastas, criacoes, favoritos }. */
  function acoesDoConjunto(t, em) {
    var n = t.pastas + t.criacoes + t.favoritos, l = [];
    if (!n || !em.completa) return l;
    if (em.area === "publicos") return t.pastas || t.criacoes ? l : ["favoritar"];
    l.push("mover");
    if (t.favoritos + t.criacoes === n && em.emPasta) l.push("retirar");
    l.push(t.favoritos === n ? "desfavoritar" : "excluir");
    return l;
  }

  var ROTULOS = {
    pasta: "pasta", privada: "privada", publica: "pública", favorito: "favorito", alheia: "de outra conta", indisponivel: "favorito indisponível",
  };
  var SIMBOLOS = { privada: "cadeado", publica: "globo", favorito: "estrela", alheia: "globo", indisponivel: "indisponivel" };

  function itens(n) { return n + (n === 1 ? " item" : " itens"); }
  function quantosDentro(d) { return d.pastas + d.itens ? [d.pastas ? d.pastas + (d.pastas === 1 ? " pasta" : " pastas") : "", d.itens ? itens(d.itens) : ""].filter(Boolean).join(", ") : "vazia"; }

  /* Tudo o que o desenho mostra, em uma frase, para quem ouve a tela. */
  function dizer(x) {
    return [x.nome, x.estado === "pasta" ? "pasta, " + quantosDentro(x.dentro) : [x.tipo, x.sistema].filter(Boolean).join(", "),
      x.estado === "pasta" ? "" : ROTULOS[x.estado], x.autor ? "criação de " + x.autor : "", x.local ? "em " + x.local.nome : ""].filter(Boolean).join(", ");
  }

  /* =================================================================
     O DESENHO
     -----------------------------------------------------------------
     c: { miniatura(registro) → nó, previa(registro) → nó }
     ================================================================= */

  function marca(x) {
    return el("label.hbb-item__marca", {}, [el("input", { type: "checkbox", tabindex: "-1", "aria-label": "Selecionar " + x.nome })]);
  }
  function opcoes(x) {
    return el("button.r-icone.hbb-item__menu", { type: "button", tabindex: "-1", "aria-haspopup": "menu", "aria-label": "Opções de " + x.nome, dataset: { foco: "menu-" + x.chave } }, [UI.simbolo("tresPontos", 16)]);
  }
  function selo(x, tamanho) {
    return SIMBOLOS[x.estado] ? el("span.hbb-selo.hbb-selo--" + x.estado, { title: ROTULOS[x.estado].charAt(0).toUpperCase() + ROTULOS[x.estado].slice(1), "aria-hidden": "true" }, [UI.simbolo(SIMBOLOS[x.estado], tamanho)]) : null;
  }
  function local(x) {
    return x.local ? el("button.hbb-item__local", { type: "button", tabindex: "-1", dataset: { ir: x.local.id }, title: x.local.caminho, "aria-label": "Abrir a pasta onde está: " + x.local.caminho }, [UI.simbolo("pasta", 12), el("span", { texto: x.local.nome })]) : null;
  }
  /* Em Públicas, favoritar é um toque: a estrela fica no lugar do selo. */
  function estrela(x) {
    var nome = x.estrela ? "Remover " + x.nome + " dos favoritos" : "Favoritar " + x.nome;
    return el("button.r-icone.hbb-item__estrela", { type: "button", tabindex: "-1", "aria-pressed": String(x.estrela), "aria-label": nome, title: x.estrela ? "Remover dos favoritos" : "Favoritar", dataset: { foco: "estrela-" + x.chave } }, [UI.simbolo("estrela", 16)]);
  }
  function pedaco(classe, texto) { return texto ? el("span." + classe, { texto: texto }) : null; }

  function linha(x, c) {
    var pasta = x.estado === "pasta", fora = x.estado === "indisponivel";
    var quadro = pasta ? el("span.hbb-item__quadro.hbb-item__quadro--pasta", {}, [UI.simbolo("pasta", 20)])
      : el("span.hbb-item__quadro", {}, [fora ? UI.simbolo("indisponivel", 20) : c.miniatura(x.registro)]);
    return el("li.hbb-item.hbb-linha", { class: "hbb-item--" + x.estado, dataset: { chave: x.chave } }, [
      marca(x), quadro,
      el("span.hbb-item__texto", {}, [
        el("span.hbb-item__cabeca", {}, [
          el("button.hbb-item__nome", { type: "button", tabindex: "-1", texto: x.nome, title: x.nome, "aria-label": dizer(x), dataset: { foco: "abrir-" + x.chave } }),
          pasta || x.estrela !== undefined ? null : selo(x, 13),
          UI.etiquetaColorida(x.etiqueta),
        ]),
        el("span.hbb-item__sub", {}, [
          pasta ? pedaco("hbb-item__resumo", quantosDentro(x.dentro)) : null,
          pedaco("hbb-item__dito", [x.tipo, x.sistema].filter(Boolean).join(" · ")),
          pedaco("hbb-item__autor", x.autor ? "de " + x.autor : ""),
          local(x),
          pedaco("hbb-item__resumo", x.resumo),
        ]),
      ]),
      el("span.hbb-item__col.hbb-col--tipo", { "aria-hidden": "true", texto: x.tipo || (pasta ? "Pasta" : "—") }),
      el("span.hbb-item__col.hbb-col--sistema", { "aria-hidden": "true", texto: x.sistema || "—" }),
      el("span.hbb-item__col.hbb-col--quando", { "aria-hidden": "true", texto: x.quando || "—" }),
      el("span.hbb-item__fim", {}, [x.estrela !== undefined ? estrela(x) : null, opcoes(x)]),
    ]);
  }

  /* Na grade, o quadrado diz quase tudo: a imagem (ou o símbolo do tipo), o
     canto com o estado e o nome embaixo. */
  function quadro(x, c) {
    var dentro;
    if (x.estado === "pasta") {
      var n = x.previas.length;
      dentro = [
        el("span.pasta-icone__caixa", {}, [
          n ? el("span.pasta-icone__minis.pasta-icone__minis--" + n, {}, x.previas.map(c.previa)) : x.dentro.pastas ? UI.simbolo("pasta", 26) : el("span.pasta-icone__marca", {}, [UI.simbolo("semPasta", 20)]),
          x.dentro.todos ? el("span.pasta-icone__n", { texto: String(x.dentro.todos) }) : null,
        ]),
        el("span.pasta-icone__nome.hbb-quadro__nome", { texto: x.nome }),
      ];
    } else {
      dentro = [
        el("span.hbb-item__quadro", {}, [x.estado === "indisponivel" ? UI.simbolo("indisponivel", 30) : c.miniatura(x.registro), x.estrela !== undefined ? null : selo(x, 12)]),
        el("span.hbb-quadro__nome", { texto: x.nome }),
        el("span.hbb-quadro__sub", { texto: x.local ? "em " + x.local.nome : x.autor ? "de " + x.autor : x.tipo || "" }),
      ];
    }
    return el("li.hbb-item.hbb-quadro", { class: "hbb-item--" + x.estado, dataset: { chave: x.chave } }, [
      el("button.hbb-item__nome", { type: "button", tabindex: "-1", title: x.nome, "aria-label": dizer(x), class: x.estado === "pasta" ? "pasta-icone" + (x.dentro.pastas + x.dentro.itens ? "" : " pasta-icone--vazia") : "", dataset: { foco: "abrir-" + x.chave } }, dentro),
      marca(x), opcoes(x), x.estrela !== undefined ? el("span.hbb-quadro__canto", {}, [estrela(x)]) : null,
    ]);
  }

  /* O que um item mostra: igual a antes, o nó de antes serve. */
  function sinal(x, modo) {
    var r = x.registro || {};
    return [modo, x.nome, x.estado, x.estrela, x.tipo, x.sistema, x.resumo, x.autor, x.quando, x.etiqueta ? x.etiqueta.texto + x.etiqueta.cor : "", r.atualizadoEm || "", x.local ? x.local.id + x.local.nome : "",
      x.dentro ? x.dentro.pastas + "/" + x.dentro.itens + "/" + x.dentro.todos : "", (x.previas || []).map(function (p) { return p.id + p.atualizadoEm; }).join(",")].join("|");
  }

  /* =================================================================
     A LISTA QUE MUDA SEM PISCAR
     -----------------------------------------------------------------
     `chaves` inteiras; `montar(chave)` → { sinal, fazer() }. Só os nós que
     mudaram são refeitos; a ordem se acerta movendo o mínimo. Centenas de
     itens entram aos poucos: `lote` agora e o resto em seguida, sem gesto
     nenhum. `ate`: quantos já têm de estar na tela (a rolagem de volta).
     ================================================================= */

  var LOTE = 60;

  function conciliar(caixa, chaves, montar, ate) {
    var nos = caixa._nos || {}, prontos = Math.max(ate || 0, Math.min(caixa._prontos || 0, chaves.length), LOTE), novos = {};
    clearTimeout(caixa._resto);
    var fim = Math.min(prontos, chaves.length), i, vez = caixa.firstChild;
    var quer = {};
    chaves.slice(0, fim).forEach(function (k) { quer[k] = true; });
    Object.keys(nos).forEach(function (k) {
      if (quer[k]) return;
      if (vez === nos[k]) vez = vez.nextSibling;
      if (nos[k].parentNode === caixa) caixa.removeChild(nos[k]);
    });
    for (i = 0; i < fim; i++) {
      var k = chaves[i], m = montar(k), no = nos[k];
      if (!no || no._sinal !== m.sinal) {
        var feito = m.fazer();
        feito._sinal = m.sinal;
        if (no && no.parentNode === caixa) { if (vez === no) vez = no.nextSibling; caixa.removeChild(no); }
        no = feito;
      }
      novos[k] = no;
      if (no === vez) vez = vez.nextSibling; else caixa.insertBefore(no, vez);
    }
    while (vez) { var depois = vez.nextSibling; caixa.removeChild(vez); vez = depois; }
    caixa._nos = novos;
    caixa._prontos = fim;
    caixa._faltam = chaves.length - fim;
    if (!caixa._faltam) return;
    caixa._resto = setTimeout(function () { if (caixa.isConnected) conciliar(caixa, chaves, montar, fim + LOTE); if (caixa._aoCompletar) caixa._aoCompletar(); }, 16);
  }
  /* Todos agora: um item lá embaixo precisa aparecer já. */
  function completar(caixa, chaves, montar) { if (caixa._faltam) conciliar(caixa, chaves, montar, chaves.length); }

  global.RAMAItensHomebrew = {
    acoes: acoes, acoesDoConjunto: acoesDoConjunto, dizer: dizer, quantosDentro: quantosDentro, SIMBOLOS: SIMBOLOS, ROTULOS: ROTULOS,
    linha: linha, quadro: quadro, sinal: sinal, conciliar: conciliar, completar: completar,
  };
})(typeof window !== "undefined" ? window : globalThis);
