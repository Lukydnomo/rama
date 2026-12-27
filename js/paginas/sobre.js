/* =====================================================================
   R.A.M.A. — Sobre
   ---------------------------------------------------------------------
   A história do projeto, quem o faz, o uso de inteligência artificial e
   os sistemas de referência. Pessoas, ferramentas e referências vêm de
   js/creditos.js; a lista de sistemas, do registro (js/sistemas.js) e dos
   suplementos (js/suplementos.js). A sessão é conferida pela casca, como
   em toda página, e o agente que entrou não é usado aqui.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  var C = global.RAMACreditos;

  global.RAMAApp.iniciar("sobre", function () {
    U.trocar(U.$("#painel-sobre"), [
      apresentacao(), historia(), equipe(), inteligencia(), sistemas(), agradecimentos(),
    ]);
  });

  /* Uma seção numerada: o número é só desenho. */
  function secao(numero, id, titulo, intro, conteudo) {
    return el("section.sobre-secao.sobre-secao--" + id, { "aria-labelledby": "sobre-" + id }, [
      el("header.sobre-secao__cabeca", {}, [
        el("span.sobre-secao__numero", { "aria-hidden": "true", texto: numero }),
        el("h2.sobre-secao__titulo", { id: "sobre-" + id, texto: titulo }),
        intro ? el("p.sobre-secao__intro", { texto: intro }) : null,
      ]),
    ].concat(conteudo));
  }

  function paragrafos(textos, classe) {
    return textos.map(function (t) { return el("p" + (classe || ""), { texto: t }); });
  }

  /* ---------------- 1. apresentação ---------------- */

  function apresentacao() {
    return el("section.sobre-capa", { "aria-labelledby": "sobre-titulo" }, [
      el("div.sobre-capa__simbolo", { "aria-hidden": "true" }, [global.RAMAUI.marca(120)]),
      el("div.sobre-capa__texto", {}, [
        el("h1.sobre-capa__titulo", { id: "sobre-titulo", texto: "Sobre o R.A.M.A." }),
        el("p.sobre-capa__extenso", { texto: "Rede de Arquivamento Multiversal de Agentes" }),
        el("p.sobre-capa__resumo", { texto: "O R.A.M.A. é uma plataforma independente de RPG criada para reunir nossas fichas, campanhas, histórias e tudo aquilo que inventamos durante as sessões. Um projeto feito para a nossa mesa, que continua crescendo junto com ela." }),
      ]),
    ]);
  }

  /* ---------------- 2. como tudo começou ---------------- */

  var HISTORIA = [
    "Antes do R.A.M.A., a gente usava o antigo CRIS para jogar Ordem Paranormal. Com o tempo, algumas limitações começaram a frustrar a nossa mesa. Sentíamos falta de mais automações e de uma forma de utilizar os conteúdos que iam além do livro básico.",
    "Foi então que eu, Luky, e a bolo, minha esposa, decidimos criar a nossa própria plataforma de fichas. Assim nasceu a primeira versão do R.A.M.A., a 1.0.",
    "A ideia era simples. Queríamos uma ferramenta que funcionasse do jeito que a gente precisava para jogar.",
    "A cada sessão surgiam novas ideias, coisas que poderiam ser mais práticas e, inevitavelmente, mais alguma funcionalidade que eu queria adicionar. Aos poucos, o que começou como uma plataforma de fichas de Ordem Paranormal foi ganhando novos sistemas, ferramentas e possibilidades.",
    "Hoje, o R.A.M.A. continua sendo aquilo que sempre quisemos que fosse. Um projeto pessoal, feito para nós e para os nossos amigos. Um lugar para guardar as histórias que criamos juntos e facilitar as próximas que ainda vamos contar.",
    "Não tenho planos de abrir o projeto ao público. Enquanto a gente continuar jogando e tendo ideias, provavelmente ainda vai ter alguma coisa nova para colocar aqui.",
  ];

  /* À margem do relato, a primeira versão e a de agora — lidas do
     histórico de versões, nunca escritas aqui. */
  function marcos() {
    var lista = global.RAMAVersion ? global.RAMAVersion.changelog : [];
    if (lista.length < 2) return null;
    return el("ol.sobre-marcos", { "aria-label": "Versões" }, [
      ["A primeira versão", lista[lista.length - 1]], ["A versão de agora", lista[0]],
    ].map(function (m) {
      return el("li", {}, [
        el("span.sobre-marcos__numero", { texto: String(m[1].versao).replace(/^(\d+\.\d+)\.0$/, "$1") }),
        el("span.sobre-marcos__codinome", { texto: m[1].codinome }),
        el("span.sobre-marcos__nota", { texto: m[0] }),
      ]);
    }));
  }

  function historia() {
    return secao("01", "historia", "Como tudo começou", "", [
      el("div.sobre-carta", {}, [
        marcos(),
        el("div.sobre-carta__texto", {}, paragrafos(HISTORIA)),
        el("p.sobre-carta__assinatura", { texto: "— Luky" }),
      ]),
    ]);
  }

  /* ---------------- 3. quem faz ---------------- */

  function equipe() {
    return secao("02", "equipe", "Quem faz o R.A.M.A.",
      "As pessoas por trás das ideias, dos desenhos, das linhas de código e das sessões que ajudam a melhorar tudo isso.", [
        el("ul.sobre-equipe", {}, C.equipe().map(cartao)),
      ]);
  }

  function cartao(p) {
    var numero = ("00" + p.ordem).slice(-3);
    return el("li.sobre-agente", { class: p.nucleo ? "sobre-agente--nucleo" : "", dataset: { agente: p.id, trama: String((p.ordem - 1) % 4) } }, [
      el("p.sobre-agente__registro", {}, [
        el("span", { texto: "Agente" }),
        el("span.sobre-agente__barras", { "aria-hidden": "true", texto: "//" }),
        el("span", { texto: numero }),
      ]),
      retrato(p),
      el("div.sobre-agente__dados", {}, [
        el("h3.sobre-agente__nome", { texto: p.nome }),
        p.funcoes.length ? el("ul.sobre-agente__funcoes", { "aria-label": "Funções" }, p.funcoes.map(function (f) { return el("li", { texto: f }); })) : null,
        p.descricao ? el("p.sobre-agente__descricao", { texto: p.descricao }) : null,
        p.links.length ? el("ul.sobre-agente__links", { "aria-label": "Links de " + p.nome }, p.links.map(function (l) {
          return el("li", {}, [el("a", { href: l.url, target: "_blank", rel: "noopener noreferrer", texto: l.rotulo })]);
        })) : null,
      ]),
      p.mensagem ? el("figure.sobre-agente__recado", {}, [
        el("blockquote", {}, paragrafos(p.mensagem.split(/\n+/))),
        el("figcaption", { texto: "— " + p.nome }),
      ]) : null,
    ]);
  }

  /* As iniciais são a composição de quem não tem imagem, e a reserva de
     quem tem: arquivo que não abre volta a elas, sem ícone quebrado. */
  function retrato(p) {
    var iniciais = function () { return el("span.sobre-retrato__iniciais", { "aria-hidden": "true", texto: U.iniciais(p.nome) }); };
    var caixa = el("div.sobre-retrato");
    if (!p.imagem) { caixa.appendChild(iniciais()); return caixa; }
    caixa.classList.add("sobre-retrato--imagem");
    caixa.appendChild(el("img", {
      class: p.imagem.pixel ? "sobre-retrato__pixel" : "", alt: p.imagem.alt || "Imagem de " + p.nome, decoding: "async",
      onerror: function () { caixa.classList.remove("sobre-retrato--imagem"); U.trocar(caixa, [iniciais()]); },
      src: U.url(p.imagem.caminho),
    }));
    return caixa;
  }

  /* ---------------- 4. inteligência artificial ---------------- */

  function inteligencia() {
    return secao("03", "ia", "Desenvolvimento e inteligência artificial",
      "O R.A.M.A. é um projeto independente que utiliza inteligência artificial como parte do seu processo de desenvolvimento. Essas ferramentas participam de diferentes etapas, desde a organização das ideias até a implementação e revisão das funcionalidades.", [
        el("ul.sobre-ferramentas", {}, C.FERRAMENTAS.map(function (f) {
          return el("li.sobre-ferramenta", { dataset: { ferramenta: f.id } }, [
            el("h3.sobre-ferramenta__nome", { texto: f.nome }),
            el("dl.sobre-ferramenta__dados", {}, [
              el("div", {}, [el("dt", { texto: "Empresa" }), el("dd", { texto: f.empresa })]),
              el("div", {}, [el("dt", { texto: "Função" }), el("dd", { texto: f.funcao })]),
            ]),
            el("p", { texto: f.descricao }),
          ]);
        })),
        el("div.sobre-autoria", {}, [
          el("section.sobre-nota", { "aria-labelledby": "sobre-direcao" }, [
            el("h3.sobre-nota__titulo", { id: "sobre-direcao", texto: "Direção do projeto" }),
          ].concat(paragrafos([
            "As decisões sobre o que será desenvolvido, como a plataforma deve funcionar e quais caminhos o projeto seguirá são tomadas por seus responsáveis. As ferramentas de inteligência artificial fazem parte desse processo e suas contribuições são avaliadas durante o desenvolvimento.",
          ]))),
          el("section.sobre-nota.sobre-nota--arte", { "aria-labelledby": "sobre-arte" }, [
            el("h3.sobre-nota__titulo", { id: "sobre-arte", texto: "Arte e autoria" }),
          ].concat(paragrafos([
            "A utilização de inteligência artificial no desenvolvimento do R.A.M.A. não significa que todas as suas produções visuais tenham sido geradas por IA.",
            "As ilustrações originais produzidas pelos artistas que colaboram com o projeto são obras de sua própria autoria. A maior parte dessas ilustrações é feita por boloesquizo, que também participa das decisões de design e da identidade visual da plataforma.",
            "Os créditos dessas contribuições são mantidos separadamente das ferramentas utilizadas no desenvolvimento do código.",
          ]))),
        ]),
      ]);
  }

  /* ---------------- 5. sistemas e materiais ---------------- */

  function sistemas() {
    var todos = global.RAMASistemas.lista().map(function (s) { return { s: s, r: C.referencia(s.id) }; });
    var terceiros = todos.filter(function (x) { return !x.r.proprio; });
    var proprios = todos.filter(function (x) { return x.r.proprio; });
    return secao("04", "sistemas", "Sistemas e materiais de referência",
      "O R.A.M.A. reúne ferramentas para diferentes sistemas de RPG. Cada universo, sistema, livro e material de referência possui seus próprios criadores, autores e responsáveis.", [
        grupo("Sistemas de terceiros", terceiros.map(obra), terceiros.map(suplementos)),
        el("div.sobre-proprios", {}, [
          proprios.length ? grupo("Ferramenta do R.A.M.A.", proprios.map(function (x) {
            return el("li.sobre-obra", { dataset: { sistema: x.s.id } }, [
              global.RAMACapaSistema.elemento(x.s.id, { tamanho: "p" }),
              el("div.sobre-obra__dados", {}, [
                el("h4.sobre-obra__nome", { texto: x.s.nome }),
                el("p.sobre-obra__texto", { texto: "A ferramenta personalizável da plataforma. Não é um sistema publicado: atributos, perícias e regras são definidos pela mesa." }),
              ]),
            ]);
          })) : null,
          grupo("Conteúdo autoral", [
            el("li.sobre-obra", {}, [el("div.sobre-obra__dados", {}, [
              el("h4.sobre-obra__nome", { texto: "Ilustrações e Homebrew" }),
              el("p.sobre-obra__texto", { texto: "As ilustrações originais da equipe e o que a mesa cria no Homebrew. A autoria é de quem fez cada um." }),
            ])]),
          ]),
        ]),
        el("p.sobre-independente", { texto: "O R.A.M.A. é um projeto independente. A presença de um sistema aqui não indica parceria nem associação oficial com seus autores ou editoras." }),
      ]);
  }

  function grupo(titulo, itens, depois) {
    return el("div.sobre-grupo", {}, [el("h3.sobre-grupo__titulo", { texto: titulo }), el("ul.sobre-obras", {}, itens)].concat(depois || []));
  }

  /* Fora da grade e na largura toda: aberta, a lista não estica a linha
     das outras obras. */
  function suplementos(x) {
    var sups = global.RAMASuplementos ? global.RAMASuplementos.doSistema(x.s.id) : [];
    if (!sups.length) return null;
    return el("details.sobre-materiais", {}, [
      el("summary", { texto: x.s.nome + ": " + sups.length + " suplementos de referência" }),
      el("ul", {}, sups.map(function (s) { return el("li", { texto: s.nome }); })),
    ]);
  }

  /* Só o que está confirmado: a linha que falta não existe. */
  function obra(x) {
    var linhas = [
      ["Criação", x.r.criacao.join(", ")], ["Autoria", x.r.autores.join(", ")], ["Ilustração", x.r.arte.join(", ")],
      ["Publicação", x.r.publicacao], ["Edição", x.r.edicao || x.s.edicao],
    ].filter(function (l) { return !!l[1]; });
    return el("li.sobre-obra", { dataset: { sistema: x.s.id } }, [
      global.RAMACapaSistema.elemento(x.s.id, { tamanho: "p" }),
      el("div.sobre-obra__dados", {}, [
        el("h4.sobre-obra__nome", { texto: x.s.nome }),
        linhas.length ? el("dl.sobre-obra__ficha", {}, linhas.map(function (l) {
          return el("div", {}, [el("dt", { texto: l[0] }), el("dd", { texto: l[1] })]);
        })) : null,
        x.r.links.length ? el("div.sobre-obra__links", {}, x.r.links.map(function (l) {
          return el("a.sobre-obra__link", { href: l.url, target: "_blank", rel: "noopener noreferrer", texto: l.rotulo });
        })) : null,
      ]),
    ]);
  }

  /* ---------------- 6. agradecimentos ---------------- */

  function agradecimentos() {
    return el("section.sobre-fim", { "aria-labelledby": "sobre-obrigado" }, [
      el("h2.so-leitor", { id: "sobre-obrigado", texto: "Agradecimentos" }),
      el("p.sobre-fim__texto", { texto: "Obrigado a todo mundo que joga, testa, encontra bugs, sugere coisas e, principalmente, cria histórias com a gente." }),
      el("p.sobre-fim__destaque", { texto: "O R.A.M.A. existe porque temos uma mesa para compartilhar." }),
      el("div.faixa.sobre-fim__acoes", {}, [
        el("button.r-botao", { type: "button", texto: "Enviar feedback", onclick: function () { global.RAMAFeedback.abrir(); } }),
        el("button.r-botao.r-botao--fantasma", { type: "button", texto: "Histórico de versões", onclick: function () { global.RAMAApp.abrirChangelog(); } }),
      ]),
    ]);
  }
})(window);
