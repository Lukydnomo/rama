/* =====================================================================
   R.A.M.A. — página Ajuda
   ---------------------------------------------------------------------
   Busca por tarefa no alto; depois, aprender praticando (tutorial
   inicial e percursos por sistema), consultar um guia (por área),
   perguntas frequentes e o Feedback. O conteúdo é o de js/ajuda/artigos.js — o mesmo que o
   "Ajuda desta tela" e o tutorial inicial usam.

   Endereços: ajuda/?guia=<id> abre um artigo; ajuda/?busca=<texto>
   abre com a busca feita. A navegação dentro da página usa o histórico
   do navegador (voltar e avançar funcionam, e o link copiado abre o
   mesmo artigo).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function A() { return global.RAMAAjuda; }

  var raiz = null;
  var campoBusca = null;
  var areaResultados = null;

  global.RAMAApp.iniciar("ajuda", async function () {
    raiz = U.$("#painel-ajuda");
    /* Cada artigo começa do topo; voltar não herda a rolagem de outro. */
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    global.addEventListener("popstate", function () { pintarPeloEndereco(false); });
    pintarPeloEndereco(false);
  });

  function enderecoPara(params) {
    var q = Object.keys(params).filter(function (k) { return params[k]; })
      .map(function (k) { return k + "=" + encodeURIComponent(params[k]); }).join("&");
    return U.url("ajuda/" + (q ? "?" + q : ""));
  }

  function navegar(params, trocar) {
    var url = enderecoPara(params);
    if (trocar) history.replaceState(null, "", url); else history.pushState(null, "", url);
    pintarPeloEndereco(true);
  }

  function pintarPeloEndereco(focar) {
    var guia = U.parametro("guia");
    var a = guia ? A().artigo(guia) : null;
    if (guia && !a) {
      U.trocar(raiz, [cabecalho(), UI.vazio({
        titulo: "Guia não encontrado",
        texto: "O endereço aponta para um guia que não existe (ou mudou de nome). Use a busca ou as áreas abaixo.",
        acao: { rotulo: "Ir para a Ajuda", aoClicar: function () { navegar({}); } },
      })]);
      return;
    }
    if (a) pintarArtigo(a, focar);
    else pintarInicio(U.parametro("busca"), focar);
    if (!focar) global.scrollTo(0, 0);
    if (!a) voltarAoResultado();
  }

  /* A busca mora no endereço desde a primeira letra (sem esperar Enter):
     abrir um resultado e voltar devolve o termo e a lista. A entrada do
     histórico só é trocada, nunca empilhada letra a letra. */
  function guardarBusca(texto) {
    var q = String(texto || "").trim();
    var url = enderecoPara(q ? { busca: q } : {});
    if (U.parametro("busca") === q || (!q && !U.parametro("busca"))) return;
    history.replaceState(null, "", url);
  }

  /* De volta da leitura: o guia que estava aberto recebe o foco, à vista. */
  function voltarAoResultado() {
    var id = history.state && history.state.resultado;
    if (!id) return;
    var alvo = U.$$("a.ajuda-link", raiz).filter(function (x) { return x.getAttribute("href") === enderecoPara({ guia: id }); })[0];
    if (!alvo) return;
    try { alvo.focus({ preventScroll: true }); } catch (e) { alvo.focus(); }
    if (alvo.scrollIntoView) alvo.scrollIntoView({ block: "center" });
  }

  /* ---------------- partes comuns ---------------- */

  function cabecalho() {
    return global.RAMAApp.titulo({ titulo: "Ajuda", trilha: ["Guias", A().ARTIGOS.length + " artigos", "busca por tarefa"] });
  }

  function linkDoArtigo(a, extra, texto, rotulo) {
    return el("a.ajuda-link", {
      "aria-label": rotulo ? texto + ": " + rotulo : null,
      href: enderecoPara({ guia: a.id }),
      onclick: function (ev) {
        if (ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.button !== 0) return;
        ev.preventDefault();
        /* A entrada de onde se sai lembra o resultado aberto (e a busca,
           que já está no endereço). */
        if (campoBusca && campoBusca.isConnected) guardarBusca(campoBusca.value);
        history.replaceState({ resultado: a.id }, "", location.href);
        navegar({ guia: a.id });
      },
    }, [el("span.ajuda-link__titulo", { texto: texto || a.titulo })].concat(extra || []));
  }

  function etiquetas(a) {
    var area = A().AREAS.filter(function (x) { return x.chave === a.area; })[0];
    return el("span.ajuda-etiquetas", {}, [
      area ? el("span.etiqueta", { texto: area.nome }) : null,
      a.sistema ? el("span.etiqueta.etiqueta--sistema", { texto: A().SISTEMAS[a.sistema] }) : null,
    ]);
  }

  function itemDeResultado(a) {
    return el("li.ajuda-resultado", {}, [
      linkDoArtigo(a, [el("span.ajuda-link__resumo", { texto: a.resumo }), etiquetas(a)]),
    ]);
  }

  function blocoFeedback() {
    return el("section.ajuda-secao.ajuda-feedback", { "aria-labelledby": "ajuda-fb" }, [
      el("h2.ajuda-secao__titulo", { id: "ajuda-fb", texto: "Não resolveu?" }),
      el("p", { texto: "Envie um Feedback para quem administra o R.A.M.A. Diga o que aconteceu, onde e o que você esperava. Nada é enviado antes de você confirmar." }),
      global.RAMAFeedback
        ? el("button.r-botao", { type: "button", texto: "Abrir Feedback", onclick: function () { global.RAMAFeedback.abrir(); } })
        : el("p.t-mini", { texto: "O Feedback fica no menu do agente (⋯), no cabeçalho." }),
    ]);
  }

  /* ---------------- início e busca ---------------- */

  var BUSCAS = ["criar personagem", "compartilhar ficha", "não consigo editar", "importar ficha", "rolar dados", "suplemento"];
  var indice = null;

  function atalhosDeBusca(lista) {
    return el("div.ajuda-sugestoes", {}, lista.map(function (s) {
      return el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: s, onclick: function () { campoBusca.value = s; pintarResultados(s); guardarBusca(s); } });
    }));
  }

  function pintarInicio(busca, focar) {
    campoBusca = el("input.r-entrada.ajuda-busca__campo", {
      type: "search", value: busca || "", id: "ajuda-busca",
      placeholder: "Ex.: compartilhar com o mestre",
      "aria-describedby": "ajuda-busca-dica",
      oninput: function () { pintarResultados(campoBusca.value); guardarBusca(campoBusca.value); },
      onkeydown: function (ev) { if (ev.key === "Enter") { ev.preventDefault(); navegar({ busca: campoBusca.value.trim() }, true); } },
    });
    areaResultados = el("div.ajuda-resultados", { "aria-live": "polite" });
    indice = el("div.ajuda-indice", {}, [secaoPraticar(), secaoGuias(), secaoFaq()]);

    U.trocar(raiz, [
      cabecalho(),
      el("section.ajuda-busca", { role: "search" }, [
        el("label.ajuda-busca__rotulo", { for: "ajuda-busca", texto: "O que você quer fazer?" }),
        el("div.r-busca", {}, [el("span.r-busca__marca", {}, [UI.simbolo("busca")]), campoBusca]),
        el("p.t-mini", { id: "ajuda-busca-dica", texto: "Descreva a tarefa, o problema ou o nome de um botão." }),
        areaResultados,
      ]),
      indice,
      blocoFeedback(),
    ]);
    pintarResultados(busca || "");
    if (focar && !busca) campoBusca.focus();
  }

  /* Com resultados, o índice dá lugar a eles; sem busca (ou sem achar
     nada), ele volta. */
  function pintarResultados(q) {
    if (!areaResultados) return;
    var texto = String(q || "").trim();
    var lista = texto ? A().buscar(texto) : [];
    indice.hidden = lista.length > 0;
    if (!texto) { U.trocar(areaResultados, [atalhosDeBusca(BUSCAS)]); return; }
    if (lista.length) {
      U.trocar(areaResultados, [
        el("p.t-mini", { texto: lista.length === 1 ? "1 guia encontrado" : lista.length + " guias encontrados" }),
        el("ul.ajuda-lista", {}, lista.map(itemDeResultado)),
      ]);
      return;
    }
    U.trocar(areaResultados, [
      el("div.ajuda-nada", {}, [
        el("p", { texto: "Nada encontrado para “" + texto + "”. Tente outras palavras ou uma destas buscas:" }),
        atalhosDeBusca(BUSCAS),
      ]),
    ]);
  }

  function secao(id, titulo, apoio, conteudo) {
    return el("section.ajuda-secao", { "aria-labelledby": id }, [
      el("div.ajuda-secao__topo", {}, [el("h2.ajuda-secao__titulo", { id: id, texto: titulo }), apoio ? el("p", { texto: apoio }) : null]),
    ].concat(conteudo));
  }

  /* A pose que apresenta o tutorial; sem arte, o cartão fica só com o texto. */
  function figuraDoAssistente() {
    var X = global.RAMAAssistente;
    var pose = X ? X.resolver(X.atual(), "falar") : "";
    if (!pose) return null;
    return el("img.ajuda-tutorial__figura", {
      src: U.url(X.atual().poses[pose].arquivo), alt: "", decoding: "async",
      onerror: function (ev) { ev.target.remove(); },
    });
  }

  /* Os capítulos de um tutorial, com o que a conta já fez. O endereço abre
     sem esperar: a situação chega depois, no lugar. */
  function capitulosDe(id) {
    var lista = A().CAPITULOS[id];
    var P = global.RAMAProgressoTutorial;
    if (!lista || !P) return null;
    var caixa = el("div", { "aria-busy": "true" }, [P.cartoes(id, lista, { capitulos: {} })]);
    P.listar(id).then(function (estado) {
      U.trocar(caixa, [P.cartoes(id, lista, estado),
        estado.online ? null : el("p.t-mini", { texto: "Não deu para consultar a conta agora. Aparece só o que está guardado neste aparelho." })]);
      caixa.removeAttribute("aria-busy");
    }).catch(function () { caixa.removeAttribute("aria-busy"); });
    return caixa;
  }

  /* Percurso com capítulos: o cartão continua de onde a pessoa parou. */
  function retomar(id, botao) {
    var P = global.RAMAProgressoTutorial;
    if (!P || !A().CAPITULOS[id]) return;
    P.listar(id).then(function (estado) {
      var aberto = Object.keys(estado.capitulos).map(function (k) { return estado.capitulos[k]; })
        .filter(function (c) { return c.situacao !== "concluida"; })
        .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); })[0];
      var cap = aberto && A().CAPITULOS[id].filter(function (c) { return c.id === aberto.capitulo; })[0];
      if (!cap) return;
      botao.href = U.url("ficha/?demo=" + id + "&capitulo=" + cap.id);
      botao.textContent = "Continuar";
      botao.setAttribute("aria-label", "Continuar o tutorial: " + A().SISTEMAS[id] + ", " + cap.nome);
    }).catch(function () { /* fica "Abrir percurso" */ });
  }

  /* Aprender praticando: o tutorial inicial e os percursos que já existem. */
  function secaoPraticar() {
    var agente = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
    var jaFez = !!(agente && agente.tutorial && agente.tutorial.inicial);
    var lista = A().ARTIGOS.filter(function (a) { return a.area === "sistemas"; });
    var C = global.RAMACapaSistema;
    return secao("ajuda-praticar", "Aprender praticando", "Você usa os controles numa ficha de exemplo. Suas fichas não mudam.", [
      el("div.ajuda-tutorial", {}, [
        figuraDoAssistente(),
        el("div.ajuda-tutorial__texto", {}, [
          el("h3", { texto: "Tutorial inicial" }),
          el("p", { texto: "O básico, um passo por vez: gastar recursos, rolar, consultar a ficha, dar acesso a alguém e achar ajuda." }),
          el("a.r-botao.r-botao--principal", { href: U.url("ficha/?tutorial=inicial&revisao=1"), texto: jaFez ? "Refazer tutorial inicial" : "Começar tutorial inicial" }),
        ]),
      ]),
      el("h3.ajuda-sub", { texto: "Percursos por sistema" }),
      el("ul.ajuda-sistemas", {}, lista.map(function (a) {
        var principal = (a.acoes || [])[0];
        var nome = A().SISTEMAS[a.sistema] || a.titulo;
        var abrir = principal ? el("a.r-botao.r-botao--mini", { href: U.url(principal.href), texto: "Abrir percurso", "aria-label": "Abrir percurso: " + nome }) : null;
        if (a.capitulos && abrir) retomar(a.capitulos, abrir);
        return el("li.ajuda-sistema", {}, [
          C && a.sistema !== "universal" ? C.elemento(a.sistema, { tamanho: "p" }) : el("span.ajuda-sistema__sem-capa", { "aria-hidden": "true", texto: "U" }),
          el("div.ajuda-sistema__texto", {}, [
            el("strong", { texto: nome }),
            el("div.ajuda-sistema__acoes", {}, [
              abrir,
              linkDoArtigo(a, [], "Ler o guia", nome),
            ]),
          ]),
        ]);
      })),
    ]);
  }

  /* Guias por área: os gerais à vista; os de um sistema só, recolhidos. */
  function secaoGuias() {
    var areas = A().AREAS.filter(function (x) { return x.chave !== "sistemas" && x.chave !== "faq"; });
    function lista(artigos) {
      return el("ul.ajuda-guias", {}, artigos.map(function (a) { return el("li", {}, [linkDoArtigo(a)]); }));
    }
    return secao("ajuda-guias", "Consultar um guia", "Passo a passo curto, por área do R.A.M.A.", [
      el("div.ajuda-areas", {}, areas.map(function (ar) {
        var todos = A().ARTIGOS.filter(function (a) { return a.area === ar.chave && a.id !== "refazer-tutorial"; });
        var gerais = todos.filter(function (a) { return !a.sistema; });
        var doSistema = todos.filter(function (a) { return a.sistema; });
        return el("section.ajuda-area", { class: todos.length > 8 ? "ajuda-area--larga" : "" }, [
          el("h3.ajuda-area__titulo", { texto: ar.nome }),
          ar.resumo ? el("p.ajuda-area__resumo", { texto: ar.resumo }) : null,
          lista(gerais),
          doSistema.length ? el("details.ajuda-mais", {}, [
            el("summary", { texto: doSistema.length === 1 ? "1 guia de um sistema" : doSistema.length + " guias de um sistema" }), lista(doSistema),
          ]) : null,
        ]);
      })),
    ]);
  }

  function secaoFaq() {
    var lista = A().ARTIGOS.filter(function (a) { return a.area === "faq"; });
    return secao("ajuda-faq", "Perguntas frequentes", "", [
      el("ul.ajuda-lista.ajuda-lista--dupla", {}, lista.map(itemDeResultado)),
    ]);
  }

  /* ---------------- o artigo ---------------- */

  function pintarArtigo(a, focar) {
    var area = A().AREAS.filter(function (x) { return x.chave === a.area; })[0];
    var titulo = el("h1.t-titulo", { texto: a.titulo, tabindex: "-1" });
    var corpo = (a.blocos || []).map(function (b) {
      return el("section.ajuda-bloco", {}, [
        b.titulo ? el("h2.ajuda-bloco__titulo", { texto: b.titulo }) : null,
      ].concat((b.texto || []).map(function (t) { return el("p", { texto: t }); }))
        .concat(b.lista ? [el("ul.ajuda-bloco__lista", {}, b.lista.map(function (t) { return el("li", { texto: t }); }))] : [])
        .concat(b.passos ? [el("ol.ajuda-bloco__passos", {}, b.passos.map(function (t) { return el("li", { texto: t }); }))] : [])
        .concat([el("p.ajuda-fonte", { class: b.fonte && b.fonte.rama ? "ajuda-fonte--rama" : (b.fonte && (b.fonte.fa || b.fonte.interpretacao) ? "ajuda-fonte--aviso" : "") }, [
          el("span.ajuda-fonte__icone", { "aria-hidden": "true", texto: b.fonte && b.fonte.rama ? "◆" : "§" }),
          el("span", { texto: A().textoDaFonte(b.fonte) }),
        ])]));
    });
    var relacionados = (a.relacionados || []).map(function (id) { return A().artigo(id); }).filter(Boolean);
    var voltar = el("a.r-botao.r-botao--mini.r-botao--fantasma", {
      href: enderecoPara({}), texto: "← Ajuda",
      onclick: function (ev) { if (ev.button !== 0 || ev.ctrlKey || ev.metaKey) return; ev.preventDefault(); navegar({}); },
    });

    U.trocar(raiz, [
      el("nav.ajuda-trilha", { "aria-label": "Você está em" }, [voltar, area ? el("span.t-mini", { texto: area.nome }) : null]),
      el("article.ajuda-artigo", { "aria-labelledby": "ajuda-artigo-titulo" }, [
        el("header.ajuda-artigo__topo", {}, [titulo, etiquetas(a), el("p.ajuda-artigo__resumo", { texto: a.resumo })]),
        /* Num curso em capítulos, o destaque é do capítulo a fazer (o
           Continuar, quando há tentativa): o atalho do topo fica comum. */
        (a.acoes || []).length ? el("div.faixa.ajuda-acoes", {}, a.acoes.map(function (x) {
          return el("a.r-botao" + (x.principal && !a.capitulos ? ".r-botao--principal" : ""), { href: U.url(x.href), texto: x.rotulo });
        })) : null,
        a.capitulos ? el("section.ajuda-bloco", { "aria-label": "Capítulos" }, [capitulosDe(a.capitulos)]) : null,
      ].concat(corpo).concat([
        relacionados.length ? el("section.ajuda-secao", { "aria-labelledby": "ajuda-rel" }, [
          el("h2.t-secao", { id: "ajuda-rel", texto: "Veja também" }),
          el("ul.ajuda-lista", {}, relacionados.map(itemDeResultado)),
        ]) : null,
        blocoFeedback(),
      ])),
    ]);
    titulo.id = "ajuda-artigo-titulo";
    document.title = a.titulo + " — Ajuda — R.A.M.A.";
    if (focar) { try { titulo.focus({ preventScroll: false }); } catch (e) { titulo.focus(); } global.scrollTo(0, 0); }
  }
})(window);
