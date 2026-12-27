/* =====================================================================
   R.A.M.A. — Ordem Paranormal · telas de escolha
   =====================================================================
   A janela que resolve uma pendência de progressão. É a MESMA na
   criação guiada e na aba Progressão: as duas entregam um objeto
   `ordem`, e esta tela registra a decisão nele pelo motor de
   progressão. Quem chamou decide o que fazer depois — a ficha salva, a
   criação só redesenha o resumo.

   ---------------------------------------------------------------------
   O QUE ESTA TELA PROMETE
   ---------------------------------------------------------------------

     · só mostra opções pertinentes à vaga: poder de classe numa vaga
       de poder de classe, perícias treinadas num grau de treinamento;
     · toda opção indisponível continua visível, com o motivo escrito;
     · o botão de confirmar só acende quando a decisão está completa e
       válida — e a própria tela diz o que falta;
     · trocar uma escolha mostra ANTES o que sai, o que entra e o que
       deixa de valer por causa disso;
     · nada é digitado à mão onde existe catálogo.

   A validação não é refeita aqui: cada mudança pergunta ao motor
   (`simular`), que usa exatamente a conta que a ficha vai usar.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var C = global.RAMAOrdemCatalogo;
  var P = global.RAMAOrdemPoderes;
  var E = global.RAMAOrdemProgressao;
  var OP = global.RAMAOrdemOpcionais;
  function A() { return global.RAMAOrdemAprendizado; }
  function RT() { return global.RAMAOrdemRituais; }
  function BIB() { return global.RAMABibliotecaDeRituais; }
  var el = U.el;

  var ROTULO_FONTE = C.mapaDosLivros("curto");

  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  function registroDaVaga(ordem, idVaga) {
    return (ordem.escolhas || []).filter(function (r) { return r.etapa === idVaga; })[0] || null;
  }

  function vagaPorId(ordem, idVaga) {
    return E.vagas(ordem).filter(function (v) { return v.id === idVaga; })[0] || null;
  }

  /* =================================================================
     ETIQUETAS
     ================================================================= */

  function etiquetaAutomacao(automacao) {
    if (automacao === "calculo") return el("span.etiqueta.etiqueta--calculo", { texto: "entra na conta" });
    if (automacao === "parcial") return el("span.etiqueta.etiqueta--parcial", { texto: "parte na conta" });
    return el("span.etiqueta", { texto: "anotação" });
  }

  function rotuloTipoPoder(e, classe) {
    if (e.tipo === "geral") return "Poder geral";
    if (e.tipo === "paranormal") {
      var el2 = e.elemento ? C.elemento(e.elemento) : null;
      return "Poder paranormal" + (el2 ? " · " + el2.nome : "");
    }
    if (e.tipo === "trilha") {
      var tr = C.trilha(e.trilha);
      return "Trilha " + (tr ? tr.nome : "") + " · NEX " + e.nex + "%";
    }
    if (e.tipo === "classe") {
      if (classe && e.classes.indexOf(classe) < 0 && e.geral) return "Poder geral (antes de " + e.classes.map(nomeDaClasse).join(" e ") + ")";
      return "Poder de " + e.classes.map(nomeDaClasse).join(", ").toLowerCase();
    }
    return "";
  }

  function nomeDaClasse(k) { var c = C.classe(k); return c ? c.nome : k; }
  function nomeDaPericia(k) { var p = C.pericia(k); return p ? p.nome : k; }

  /* =================================================================
     CARTÃO DE PODER
     ================================================================= */

  /* O que as regras recusam a mesa pode aceitar: a opção diz o motivo, pode
     ser escolhida e a confirmação avisa. Bloqueado é só o que não tem como
     valer — conteúdo sem acesso, ou um valor que não existe. */
  function motivoVisivel(cand) {
    return (cand.bloqueado ? "Indisponível. " : "Fora das regras. ") + cand.motivos.join(" ");
  }

  function cartaoDePoder(cand, escolhido, aoEscolher, classe) {
    var e = cand.entrada;
    var indisponivel = !cand.disponivel;

    var marcas = [
      el("span.etiqueta", { texto: rotuloTipoPoder(e, classe) }),
      el("span.etiqueta", { texto: C.ehHomebrew(e) ? "Homebrew" : ROTULO_FONTE[e.fonte] || e.fonte }),
      etiquetaAutomacao(e.automacao),
    ];
    if (cand.segundaComAfinidade) marcas.push(el("span.etiqueta.etiqueta--calculo", { texto: "2ª escolha: afinidade" }));
    if (cand.jaComAfinidade) marcas.push(el("span.etiqueta.etiqueta--calculo", { texto: "vem com a afinidade" }));
    if (e.repetivel) marcas.push(el("span.etiqueta", { texto: "repetível" }));
    var tidas = cand.repeticoes ? cand.repeticoes.aquisicoes.length : 0;
    if (tidas) marcas.push(el("span.etiqueta", { texto: "você tem " + tidas }));

    var requisitos = (cand.requisitos || []).filter(function (r) { return r.texto; });

    return el("button.criacao-opcao.escolha-cartao", {
      type: "button",
      class: (escolhido ? "criacao-opcao--escolhida " : "") + (indisponivel ? (cand.bloqueado ? "escolha-cartao--indisponivel" : "escolha-cartao--fora") : ""),
      "aria-pressed": String(!!escolhido),
      "aria-disabled": cand.bloqueado ? "true" : null,
      "aria-label": e.nome + (indisponivel ? ", " + motivoVisivel(cand) : "") + ". " + e.resumo,
      onclick: function () {
        if (cand.bloqueado) {
          UI.avisoAtencao(e.nome + ": " + cand.motivos.join(" "));
          return;
        }
        aoEscolher(e.chave);
      },
    }, [
      el("span.criacao-opcao__nome", { texto: e.nome }),
      el("span.escolha-marcas", {}, marcas),
      el("span.criacao-opcao__texto.escolha-cartao__resumo", { texto: e.resumo }),
      P.temAfinidade(e) ? el("span.criacao-opcao__texto", { texto: "Afinidade: " + P.textoDaAfinidade(e) }) : null,
      requisitos.length
        ? el("span.escolha-requisitos", {}, requisitos.map(function (r) {
            return el("span.escolha-requisito", { class: r.ok ? "escolha-requisito--ok" : "escolha-requisito--falta" }, [
              el("span", { "aria-hidden": "true", texto: r.ok ? "✓ " : "✗ " }),
              el("span.so-leitor", { texto: r.ok ? "cumprido: " : "não cumprido: " }),
              el("span", { texto: r.texto }),
            ]);
          }))
        : null,
      indisponivel ? el("span.escolha-motivo", { texto: motivoVisivel(cand) }) : null,
      e.nota ? el("span.criacao-opcao__fonte", { texto: e.nota }) : null,
      el("span.criacao-opcao__fonte", { texto: P.referencia(e, classe) }),
    ]);
  }

  /* =================================================================
     FILTRO DE LIVRO
     -----------------------------------------------------------------
     O mesmo seletor suspenso em todas as listas de escolha: "Todos" é só
     o oficial, e o Homebrew é uma opção à parte (C.noLivro).
       entradas    tudo o que a lista pode oferecer, sem a busca
       valor       o filtro atual ("" é Todos)
       contar      opcional: o número ao lado de cada opção
       semLivros   só separa oficial e Homebrew
     Sem nada a separar, devolve null.
     ================================================================= */

  function seletorDeLivro(o) {
    var valor = C.livroDoFiltro(o.entradas, o.valor);
    var livros = o.semLivros ? [] : C.livrosDoFiltro(o.entradas);
    var opcoes = [];
    if (!o.entradas.every(C.ehHomebrew)) opcoes.push({ v: "", r: o.todos || "Todos os livros" });
    if (livros.length > 1) livros.forEach(function (l) { opcoes.push({ v: l.sigla, r: l.curto }); });
    if (o.entradas.some(C.ehHomebrew)) opcoes.push({ v: C.LIVRO_HOMEBREW, r: "Homebrew" });
    if (opcoes.length < 2) return null;
    return el("label.ordenacao", {}, [
      el("span.ordenacao__rotulo", { texto: o.rotulo || "Livro" }),
      el("select.r-selecao", {
        "aria-label": o.rotulo || "Livro", dataset: { foco: "filtro-livro" },
        onchange: function (ev) { o.aoMudar(ev.target.value); },
      }, opcoes.map(function (x) {
        return el("option", { value: x.v, texto: x.r + (o.contar ? " (" + o.contar(x.v) + ")" : ""), selected: x.v === valor });
      })),
    ]);
  }

  /* Depois de redesenhar, o foco volta para o seletor. */
  function focarFiltroDeLivro(raiz) {
    var s = raiz && raiz.querySelector('[data-foco="filtro-livro"]');
    if (s) s.focus();
  }

  /* A escolha que o filtro ou a busca escondeu continua escolhida — e
     identificada, fora dos resultados. */
  function escolhaForaDaLista(entrada, nome) {
    return el("p.t-mini", { role: "status", texto: "Escolha atual: " + (nome || entrada.nome) + (C.ehHomebrew(entrada) ? " (Homebrew)" : "") + " — fora da lista mostrada, continua escolhida." });
  }

  /* Uma lista de trilhas (ou habilidades delas) separada em oficial e
     Homebrew. `filtros` guarda a opção entre um desenho e outro. */
  function listaComHomebrew(filtros, chave, itens, trilhaDe, escolhido, cartao, aoMudar) {
    var entradas = itens.map(trilhaDe);
    var livro = C.livroDoFiltro(entradas, filtros[chave]);
    var visiveis = itens.filter(function (c) { return C.noLivro(trilhaDe(c), livro); });
    var fora = itens.filter(function (c) { return escolhido(c) && visiveis.indexOf(c) < 0; })[0];
    return el("div.pilha--curta", { class: "pilha" }, [
      seletorDeLivro({ entradas: entradas, valor: livro, todos: "Todas", rotulo: "Trilhas", semLivros: true,
        aoMudar: function (v) { filtros[chave] = v; aoMudar(); } }),
      fora ? escolhaForaDaLista(trilhaDe(fora), fora.habilidade ? fora.habilidade.nome : "") : null,
      el("div.criacao-lista.escolha-lista", {}, visiveis.map(cartao)),
    ]);
  }

  /* =================================================================
     LISTA DE PODERES, COM BUSCA E FILTROS
     -----------------------------------------------------------------
     A busca e os filtros vivem fora do desenho: redesenhar a janela
     depois de uma escolha não pode zerar o que a pessoa digitou.
     ================================================================= */

  function seletorDePoder(sessao, chaveFiltro, candidatos, valorAtual, aoEscolher, opcoes) {
    var o = opcoes || {};
    var f = sessao.filtros[chaveFiltro] || (sessao.filtros[chaveFiltro] = { busca: "", fonte: "", elemento: "", soDisponiveis: false });

    var lista = el("div.criacao-lista.escolha-lista", { role: "list" });
    var foraDaLista = el("div");

    /* O livro decide primeiro o que está em jogo: sem escolher Homebrew,
       ele não entra na busca, na contagem nem nos outros filtros. */
    var entradas = candidatos.map(function (c) { return c.entrada; });
    f.fonte = C.livroDoFiltro(entradas, f.fonte);
    var noFiltro = candidatos.filter(function (c) { return C.noLivro(c.entrada, f.fonte); });

    function pintarLista() {
      var termo = U.chaveDeBusca(f.busca);
      var visiveis = noFiltro.filter(function (c) {
        var e = c.entrada;
        if (termo && U.chaveDeBusca(e.nome + " " + e.resumo).indexOf(termo) < 0) return false;
        if (f.elemento && (e.elemento || "sem") !== f.elemento) return false;
        if (f.soDisponiveis && !c.disponivel) return false;
        return true;
      }).sort(function (a, b) {
        /* A escolhida fica onde está: levá-la ao topo tirava a lista do
           lugar em que a pessoa estava procurando. */
        if (a.disponivel !== b.disponivel) return a.disponivel ? -1 : 1;
        return a.entrada.nome.localeCompare(b.entrada.nome, "pt-BR");
      });

      var disponiveis = noFiltro.filter(function (c) { return c.disponivel; }).length;

      U.trocar(lista, visiveis.length
        ? visiveis.map(function (c) {
            return el("div", { role: "listitem" }, [cartaoDePoder(c, c.entrada.chave === valorAtual, aoEscolher, sessao.ordem.classe)]);
          })
        : el("p.t-mini", { texto: "Nada corresponde aos filtros." }));

      contagem.textContent = visiveis.length + " mostrado(s) · " + disponiveis + " dentro das regras, de " + noFiltro.length;
      var atual = candidatos.filter(function (c) { return c.entrada.chave === valorAtual; })[0];
      U.trocar(foraDaLista, atual && visiveis.indexOf(atual) < 0 ? escolhaForaDaLista(atual.entrada) : null);
    }

    var contagem = el("p.t-mini", { "aria-live": "polite" });

    var busca = el("input.r-entrada", {
      type: "search", placeholder: "Buscar por nome ou efeito", "aria-label": "Buscar",
      value: f.busca,
      oninput: function (ev) { f.busca = ev.target.value; pintarLista(); },
    });

    function botaoFiltro(rotulo, ativo, aoClicar) {
      return el("button.filtro", { type: "button", texto: rotulo, "aria-pressed": String(ativo), onclick: aoClicar });
    }

    /* Só os livros e elementos que têm alguma opção nesta vaga (o filtro
       escolhido continua à vista, para poder desmarcar). Com um só, o
       grupo some: um filtro de uma opção é ruído. */
    var elementosComConteudo = {};
    noFiltro.forEach(function (c) { elementosComConteudo[c.entrada.elemento || "sem"] = true; });
    var grupoFonte = seletorDeLivro({ entradas: entradas, valor: f.fonte, aoMudar: function (v) {
      f.fonte = v;
      sessao.pintar();
      focarFiltroDeLivro(sessao.raiz);
    } });

    var elementosVisiveis = [{ v: "conhecimento", r: "Conhecimento" }, { v: "energia", r: "Energia" },
      { v: "morte", r: "Morte" }, { v: "sangue", r: "Sangue" }, { v: "sem", r: "Sem elemento fixo" }]
      .filter(function (x) { return elementosComConteudo[x.v] || f.elemento === x.v; });
    var grupoElemento = o.porElemento && (elementosVisiveis.length > 1 || f.elemento)
      ? el("div.filtros__grupo", { role: "group", "aria-label": "Elemento" },
          [{ v: "", r: "Todos os elementos" }].concat(elementosVisiveis)
            .map(function (x) {
              return botaoFiltro(x.r, f.elemento === x.v, function () { f.elemento = x.v; sessao.pintar(); });
            }))
      : null;

    var soDisponiveis = el("label.r-marca", {}, [
      el("input", { type: "checkbox", checked: f.soDisponiveis, onchange: function (ev) { f.soDisponiveis = ev.target.checked; pintarLista(); } }),
      el("span", { texto: "Só as que cumprem as regras" }),
    ]);

    pintarLista();

    /* Vaga com uma opção só — o Possuído, que só transcende — não
       precisa de busca, filtros nem contagem. */
    if (candidatos.length < 2) return el("div.pilha--curta.escolha-seletor", { class: "pilha" }, [lista]);

    return el("div.pilha--curta.escolha-seletor", { class: "pilha" }, [
      el("div.r-busca", {}, [el("span.r-busca__marca", {}, [UI.simbolo("busca")]), busca]),
      el("div.filtros", {}, [grupoFonte, grupoElemento]),
      soDisponiveis,
      contagem,
      foraDaLista,
      lista,
    ]);
  }

  /* =================================================================
     GRADES DE PERÍCIA, ATRIBUTO E ELEMENTO
     ================================================================= */

  /* `umaSo`: escolher outra troca a marcada. */
  function gradeDePericias(candidatos, selecionadas, maximo, aoAlternar, umaSo) {
    return el("div.criacao-pericias", { role: "group" }, candidatos.map(function (c) {
      var marcada = selecionadas.indexOf(c.pericia.chave) >= 0;
      var amais = !marcada && !umaSo && maximo && selecionadas.length >= maximo;
      var bloqueada = !!c.bloqueado && !marcada;
      var motivo = !c.disponivel ? c.motivos.join(" ") : (amais ? "A mais: são " + maximo + " pelas regras." : "");
      return el("button.criacao-pericia", {
        type: "button",
        "aria-pressed": String(marcada),
        "aria-disabled": bloqueada ? "true" : null,
        "aria-label": c.pericia.nome + ", " + c.grau + (c.novoGrau && c.novoGrau !== c.grau ? " para " + c.novoGrau : "") + (motivo ? ". " + motivo : ""),
        class: (marcada ? "criacao-pericia--marcada " : "") + (bloqueada ? "criacao-pericia--bloqueada" : (motivo ? "criacao-pericia--fora" : "")),
        title: motivo,
        onclick: function () {
          if (bloqueada) { UI.avisoAtencao(motivo); return; }
          aoAlternar(c.pericia.chave);
        },
      }, [
        el("span.criacao-pericia__nome", { texto: c.pericia.nome }),
        el("span.criacao-pericia__atrib", {
          texto: c.grau + (c.novoGrau && c.novoGrau !== c.grau ? " → " + c.novoGrau : ""),
        }),
        motivo ? el("span.criacao-pericia__motivo", { texto: motivo }) : null,
      ]);
    }));
  }

  function botoesDeEscolha(itens, atual, aoEscolher) {
    return el("div.faixa.escolha-botoes", { role: "group" }, itens.map(function (x) {
      return el("button.r-botao.r-botao--mini", {
        type: "button",
        class: (atual === x.valor ? "r-botao--principal" : "r-botao--fantasma") + (x.motivo ? " escolha-botao--fora" : ""),
        "aria-pressed": String(atual === x.valor),
        title: x.motivo ? "Fora das regras. " + x.motivo : (x.ajuda || ""),
        texto: x.rotulo,
        onclick: function () { aoEscolher(x.valor); },
      });
    }));
  }

  /* =================================================================
     ADQUIRIR DE NOVO OU DESENVOLVER A AFINIDADE
     -----------------------------------------------------------------
     Um poder paranormal que se repete por inteiro: cada escolha é uma
     aquisição independente. Com a regra opcional ligada, a escolha também
     pode desenvolver a afinidade de uma aquisição que a ficha já tem — e
     diz de qual. Com a afinidade automática não há o que perguntar.

     `destino` é onde a escolha mora: { valor, opcoes, aprimora?, nova?,
     duvida? } (ou o extra). Devolve null quando o poder não se repete
     assim — menos para uma aquisição de antes de ele deixar de se repetir,
     que se resolve aqui.
     ================================================================= */

  var radios = 0;

  function painelDeRepeticao(sessao, cand, destino) {
    var r = cand && (cand.repeticoes || (destino.nova || destino.aprimora || destino.duvida ? cand.declaradas : null));
    var duvida = destino.duvida || "";
    if (!r || (!r.aquisicoes.length && !destino.aprimora && !duvida)) return null;
    var e = cand.entrada;
    if (!destino.aprimora && !duvida) destino.nova = true;

    if (!destino.aprimora && !duvida && (r.automatica || !r.temAfinidade)) {
      if (r.incompativel) return el("p.t-mini.t-aviso", { texto: "Esta escolha é mais uma aquisição de " + e.nome + ", separada de " + r.aquisicoes.map(function (a) { return a.nome; }).join(", ") + ". A definição atual do poder não o deixa se repetir: ela fica guardada como está até o poder voltar a se repetir, a mesa a manter ou você escolher outro." });
      return el("p.t-mini", { texto: "A ficha já tem " + r.aquisicoes.map(function (a) { return a.nome; }).join(", ") + ". Esta é mais uma aquisição, com os efeitos básicos dela" +
        (r.temAfinidade ? " e, com a afinidade desenvolvida, a versão com afinidade dela." : ".") });
    }

    var grupo = "repetir-" + (++radios);
    function opcao(nomeDoGrupo, foco, marcada, impedida, nome, textos, aoMarcar) {
      return el("label.escolha-sistema__opcao.escolha-repetir", { class: impedida ? "escolha-repetir--impedida" : "" }, [
        el("input.escolha-sistema__radio", { type: "radio", name: nomeDoGrupo, checked: marcada, disabled: impedida && !marcada, dataset: { foco: foco },
          onchange: function () { aoMarcar(); sessao.pintar(); focar(sessao, foco); } }),
        el("span.escolha-sistema__textos", {}, [el("span.escolha-sistema__nome", { texto: nome })].concat(textos.filter(Boolean).map(function (t) {
          return el("span.escolha-sistema__resumo", { texto: t });
        }))),
      ]);
    }
    function desenvolver(id) { destino.aprimora = id; destino.opcoes = {}; delete destino.nova; delete destino.duvida; }

    var impedida = !r.elegiveis.length;
    var alvo = r.aquisicoes.filter(function (a) { return a.id === destino.aprimora; })[0] || null;
    var partes = [
      el("legend.t-rotulo", { texto: "O que esta escolha faz" }),
      duvida ? el("p.t-mini.t-aviso", { texto: "Ela ficou guardada das duas formas ao mesmo tempo. Marque a que vale; até lá ela não soma nada." }) : null,
      el("div.escolha-sistema__opcoes", {}, [
        opcao(grupo, "repetir-nova", !destino.aprimora && !duvida, false, r.incompativel ? "Continuar como aquisição separada" : "Adquirir novamente",
          ["Mais uma aquisição de " + e.nome + ", independente das outras, com os efeitos básicos dela.",
           r.incompativel ? "A definição atual do poder não o deixa se repetir: assim ela só vale se a mesa a mantiver, ou quando ele voltar a se repetir." : ""],
          function () { delete destino.aprimora; delete destino.duvida; destino.nova = true; }),
        opcao(grupo, "repetir-desenvolver", !!destino.aprimora, impedida, "Desenvolver afinidade",
          ["Uma aquisição que a ficha já tem recebe: " + P.textoDaAfinidade(e), impedida ? r.motivo : ""],
          function () { desenvolver((r.elegiveis.filter(function (a) { return a.id === duvida; })[0] || r.elegiveis[0]).id); }),
      ]),
    ];
    if (destino.aprimora) {
      partes.push(el("fieldset.escolha-sistema.escolha-ocorrencias", {}, [
        el("legend.t-rotulo", { texto: "Qual aquisição" }),
        alvo ? null : el("p.t-mini.t-aviso", { texto: "A aquisição que esta escolha desenvolvia não está mais na ficha antes desta etapa." }),
        el("div.escolha-sistema__opcoes", {}, r.aquisicoes.map(function (a) {
          return opcao(grupo + "-qual", "repetir-" + a.id, a.id === destino.aprimora, !a.elegivel, a.nome,
            [a.detalhe, a.desligada ? "Os efeitos desta aquisição estão desativados: a afinidade dela também fica fora da conta." : "",
             a.elegivel ? (a.desligada ? "" : "Só com os efeitos básicos.") : (a.motivo ? "Esta aquisição " + a.motivo + "." : r.motivo)],
            function () { desenvolver(a.id); });
        })),
      ]));
      if (r.automatica) partes.push(el("p.t-mini.t-aviso", { texto: "Com a afinidade automática, a aquisição já recebe este benefício sozinha, e esta escolha não soma nada. Ela volta a valer se a regra opcional Afinidade pela segunda escolha for religada." }));
    }
    return el("fieldset.escolha-sistema.escolha-aninhada.escolha-repeticao", {}, partes);
  }

  /* Redesenhar troca os controles: o foco volta para o mesmo. */
  function focar(sessao, foco) {
    var x = U.$$("[data-foco]", sessao.raiz).filter(function (n) { return n.dataset.foco === foco; })[0];
    if (x) x.focus();
  }

  /* =================================================================
     RITUAIS DENTRO DE UMA ESCOLHA
     -----------------------------------------------------------------
     O ritual que uma escolha de poder aprende fica PROVISÓRIO na janela
     até a confirmação: `sessao.novos` guarda as cópias montadas e ainda
     fora da ficha, e o contexto da simulação as enxerga como se já
     estivessem lá — é a mesma conta que a gravação vai fazer.
     ================================================================= */

  function contextoComNovos(sessao) {
    var novos = Object.keys(sessao.novos).map(function (k) { return sessao.novos[k]; });
    return Object.assign({}, sessao.contextoBase || {}, { rituais: (sessao.rituais || []).concat(novos) });
  }

  function abrirBibliotecaDeAquisicao(sessao, pedido, focoChave, aoEscolher) {
    if (!BIB() || !sessao.ctx) {
      UI.avisoAtencao("A biblioteca de rituais não está disponível nesta tela.");
      return;
    }
    BIB().abrir(sessao.ctx, {
      aquisicao: pedido,
      contexto: sessao.contextoBase,
      aoEscolher: function (pick) {
        if (!pick || !pick.ritual) return;
        if (pick.novo) sessao.novos[pick.ritual.id] = pick.ritual;
        aoEscolher(pick);
        sessao.contexto = contextoComNovos(sessao);
        sessao.pintar();
        /* O botão que abriu a biblioteca foi redesenhado: o foco volta
           para o novo, e não para o fim da página. */
        setTimeout(function () {
          var alvo = sessao.raiz ? sessao.raiz.querySelector('[data-foco="' + focoChave + '"]') : null;
          if (alvo) alvo.focus();
        }, 0);
      },
    });
  }

  function cartaoDoRitualEscolhido(vinculo, novo) {
    var elemento = vinculo.elemento && RT() ? RT().nomeDoElemento(vinculo.elemento) : "";
    return el("div.escolha-ritual__escolhido", {}, [
      el("strong", { texto: vinculo.nome || "(sem nome)" }),
      el("span.t-mini", {
        texto: " · " + (vinculo.circulo ? vinculo.circulo + "º círculo" : "círculo não informado") + (elemento ? " · " + elemento : ""),
      }),
      el("p.t-mini", {
        texto: novo
          ? "Cópia nova — entra na aba Rituais só quando esta escolha for confirmada."
          : "Já está na aba Rituais: nenhuma cópia é criada.",
      }),
    ]);
  }

  /* Os vínculos de ritual de um candidato, onde quer que estejam. */
  function vinculosDoCandidato(valor, saida, prof) {
    var lista = saida || [];
    if ((prof || 0) > 10 || !valor || typeof valor !== "object") return lista;
    if (Array.isArray(valor)) {
      valor.forEach(function (x) { vinculosDoCandidato(x, lista, (prof || 0) + 1); });
      return lista;
    }
    Object.keys(valor).forEach(function (k) {
      var v = valor[k];
      if ((k === "aprendido" || k === "entra") && v && typeof v === "object" && v.id) lista.push(v);
      else vinculosDoCandidato(v, lista, (prof || 0) + 1);
    });
    return lista;
  }

  /* =================================================================
     OPÇÕES INTERNAS
     ================================================================= */

  function painelDeOpcoes(sessao, schema, valores, prefixo, prof) {
    var prof2 = prof || 0;
    return el("div.pilha.escolha-opcoes", {}, (schema || []).map(function (op) {
      return el("div.pilha--curta.escolha-opcao", { class: "pilha" }, [
        el("h4.t-secao", { texto: op.rotulo + (op.opcional ? " (opcional)" : "") }),
        op.ajuda ? el("p.t-mini", { texto: op.ajuda }) : null,
        controleDeOpcao(sessao, op, valores, prefixo + "." + op.chave, prof2),
      ]);
    }));
  }

  function controleDeOpcao(sessao, op, valores, caminho, prof) {
    var ordem = sessao.ordem;
    var vagaId = sessao.vaga.id;
    var contexto = sessao.contexto;
    var atual = valores[op.chave];

    switch (op.tipo) {
      case "pericia": {
        var modo = op.modo || (sessao.entradaAtual && sessao.entradaAtual.chave === "focoEmPericia" ? "treinada" : "livre");
        /* "Originalmente baseada em…": o atributo do catálogo. */
        var entre = op.entre || (op.atributosOriginais
          ? C.PERICIAS.filter(function (pe) { return op.atributosOriginais.indexOf(pe.atributo) >= 0; }).map(function (pe) { return pe.chave; })
          : undefined);
        var cands = E.candidatosPericia(ordem, vagaId, contexto, modo, { entre: entre, exceto: op.exceto });
        return gradeDePericias(cands, atual ? [atual] : [], 1, function (k) {
          valores[op.chave] = atual === k ? "" : k;
          sessao.pintar();
        }, true);
      }

      case "pericias": {
        var lista = Array.isArray(atual) ? atual : [];
        var cands2 = E.candidatosPericia(ordem, vagaId, contexto, op.modo || "livre", { entre: op.entre, exceto: op.exceto });
        return el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini", { texto: "Escolhidas: " + lista.length + " de " + op.quantidade + "." }),
          gradeDePericias(cands2, lista, op.quantidade, function (k) {
            var i = lista.indexOf(k);
            var nova = lista.slice();
            if (i >= 0) nova.splice(i, 1); else nova.push(k);
            valores[op.chave] = nova;
            sessao.pintar();
          }),
        ]);
      }

      case "atributo":
        return botoesDeEscolha(C.ATRIBUTOS.map(function (a) {
          return { valor: a.chave, rotulo: a.nome, motivo: op.exceto && op.exceto.indexOf(a.chave) >= 0 ? a.nome + " não pode ser escolhido aqui." : "" };
        }), atual, function (v) { valores[op.chave] = v; sessao.pintar(); });

      case "elemento": {
        var lista3 = E.ELEMENTOS_PODER.concat(op.comMedo ? ["medo"] : []);
        /* v9.25: os elementos Homebrew da mesa, onde a regra aceita. */
        var ELz = global.RAMAOrdemElementos;
        if (op.aceitaHomebrew && ELz) ELz.paraSelecao().forEach(function (e) { if (!e.oficial) lista3.push(e.chave); });
        /* Aprender Ritual conta como poder do elemento do ritual
           escolhido (OPRPG p.114): com o ritual escolhido, o elemento
           dele é o único que cabe. O motor confere o mesmo. */
        var ritualDoPoder = op.doRitual && valores[op.doRitual] && typeof valores[op.doRitual] === "object" ? valores[op.doRitual] : null;
        var elementoFixo = ritualDoPoder && ritualDoPoder.elemento ? ritualDoPoder.elemento : "";
        var nomeFixo = elementoFixo && C.elemento(elementoFixo) ? C.elemento(elementoFixo).nome : elementoFixo;
        var botoesEl = botoesDeEscolha(lista3.map(function (k) {
          var e = C.elemento(k);
          return {
            valor: k, rotulo: e ? e.nome + (e.homebrew ? " (Homebrew)" : "") : k, ajuda: e ? (e.homebrew ? (e.resumo || "Elemento Homebrew da sua mesa.") + " Sem efeitos de elemento do livro." : e.resumo) : "",
            motivo: elementoFixo && k !== elementoFixo
              ? "Este poder conta como poder do elemento do ritual escolhido: " + (ritualDoPoder.nome || "o ritual") + " é de " + nomeFixo + " (OPRPG p.114)."
              : "",
          };
        }), atual, function (v) { valores[op.chave] = v; sessao.pintar(); });
        if (!elementoFixo) return botoesEl;
        return el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini", { texto: "Vem do ritual escolhido: " + (ritualDoPoder.nome || "o ritual") + " é de " + nomeFixo + "." }),
          botoesEl,
        ]);
      }

      case "escolha":
        return botoesDeEscolha((op.valores || []).map(function (v) {
          return { valor: v, rotulo: v.charAt(0).toUpperCase() + v.slice(1) };
        }), atual, function (v) { valores[op.chave] = v; sessao.pintar(); });

      /* Um ritual do catálogo que NÃO é aprendido (o invento do Inventor
         Paranormal): a lista do catálogo, só daquele círculo. Escolher
         aqui não põe nada na aba Rituais. */
      case "ritualCatalogo": {
        var caixa = el("div.pilha--curta", { class: "pilha" }, [UI.carregando("Carregando o catálogo de rituais", { forma: "lista", plana: true, retrato: "quadrado", etiquetas: 2, tamanho: "medio", legado: function () { return el("p.t-mini", { texto: "Carregando o catálogo de rituais…" }); } })]);
        var RTc = global.RAMAOrdemRituais;
        if (!RTc) return el("p.t-mini.t-aviso", { texto: "O catálogo de rituais não está disponível nesta página." });
        RTc.carregar().then(function (cat) {
          var busca = "";
          var lista = el("div.escolha-lista-ritual");
          function pintarLista() {
            var itens = RTc.filtrar(cat, { circulo: op.circulo || "", busca: busca });
            U.trocar(lista, botoesDeEscolha(itens.map(function (e) {
              return { valor: e.id, rotulo: e.nome + " (" + RTc.nomeDoElemento(e.elemento) + ")" };
            }), atual && atual.catalogo, function (id) {
              var e = itens.filter(function (x) { return x.id === id; })[0];
              valores[op.chave] = e ? { catalogo: e.id, nome: e.nome, circulo: e.circulo, elemento: e.elemento } : null;
              sessao.pintar();
            }));
          }
          var campoBusca = el("input.r-entrada", { type: "search", placeholder: "Buscar ritual", "aria-label": "Buscar ritual do invento",
            oninput: function (ev) { busca = ev.target.value; pintarLista(); } });
          pintarLista();
          U.trocar(caixa, [
            el("p.t-mini", { texto: "O ritual fica preso ao invento: não é aprendido, não vai para a aba Rituais e não conta em limite de rituais." }),
            atual && atual.nome ? el("p.t-mini", { texto: "Escolhido: " + atual.nome + "." }) : null,
            campoBusca, lista,
          ]);
        }, function () {
          U.trocar(caixa, [el("p.t-mini.t-erro", { texto: "Não foi possível carregar o catálogo de rituais." })]);
        });
        return caixa;
      }

      case "texto": {
        var campo = UI.campo({ rotulo: op.rotulo, valor: atual || "", limite: op.limite || 80, dica: op.dica });
        campo.entrada.addEventListener("input", function () {
          valores[op.chave] = campo.entrada.value.trim();
          sessao.atualizarStatus();
        });
        return campo;
      }

      /* Aprender Ritual (OPRPG p.114). A escolha abre a MESMA biblioteca
         da aba Rituais, no contexto desta aquisição: o círculo que o
         poder alcança nesta etapa, o limite por Intelecto e os rituais
         da ficha que podem ocupá-la sem virar cópia. A biblioteca
         devolve o ritual escolhido e NÃO grava nada: a cópia só entra na
         ficha quando esta escolha inteira for confirmada. */
      case "ritualAprendido": {
        var escolhidoAp = (atual && typeof atual === "object" && atual.id) ? atual : null;
        var ctxAp = E.contextoDeAquisicao(ordem, { tipo: "aprenderRitual", vaga: vagaId }, sessao.contexto);
        return el("div.pilha--curta.escolha-ritual", { class: "pilha" }, [
          ctxAp ? el("p.t-mini", { texto: ctxAp.explicacao }) : null,
          ctxAp && ctxAp.limite && ctxAp.limite.esgotado ? el("p.t-mini.t-aviso", { texto: ctxAp.limite.motivo }) : null,
          escolhidoAp
            ? cartaoDoRitualEscolhido(escolhidoAp, sessao.novos[escolhidoAp.id])
            : el("p.t-mini", { texto: "Nenhum ritual escolhido ainda." }),
          el("div.faixa", {}, [
            el("button.r-botao.r-botao--mini", {
              type: "button",
              class: escolhidoAp ? "" : "r-botao--principal",
              texto: escolhidoAp ? "Trocar o ritual" : "Escolher na biblioteca",
              "data-foco": caminho,
              onclick: function () {
                abrirBibliotecaDeAquisicao(sessao, { tipo: "aprenderRitual", vaga: vagaId }, caminho, function (pick) {
                  var vinculo = E.vinculoDeRitual(pick.ritual);
                  valores[op.chave] = vinculo;
                  /* O elemento do poder é o do ritual (OPRPG p.114). */
                  if (vinculo && vinculo.elemento) valores.elemento = vinculo.elemento;
                });
              },
            }),
            escolhidoAp ? el("button.r-botao.r-botao--mini.r-botao--fantasma", {
              type: "button", texto: "Tirar o ritual",
              onclick: function () { valores[op.chave] = undefined; sessao.pintar(); },
            }) : null,
          ]),

          /* O texto que as fichas anteriores guardavam. Ele fica à
             vista até alguém prendê-lo a um ritual de verdade — apagar
             seria perder a única informação que sobrou, e adivinhar o
             ritual pelo nome seria inventar um vínculo. */
          (typeof valores.ritual === "string" && valores.ritual.trim())
            ? el("p.t-mini.t-aviso", {
                texto: "Ficha anterior: este Aprender Ritual guarda só o nome “" + valores.ritual +
                       "”. Escolher acima prende a escolha a um ritual de verdade; o nome continua guardado.",
              })
            : null,
        ]);
      }

      /* A troca que Aprender Ritual permite: um ritual conhecido sai, e
         outro entra no lugar dele. Opcional. */
      case "substituicaoDeRitual": {
        var sub = (atual && typeof atual === "object") ? atual : {};
        var conhecidos = E.conhecidosAntes(ordem, vagaId, sessao.contexto);
        var saiId = sub.sai && sub.sai.id ? String(sub.sai.id) : "";
        var partesSub = [];

        if (valores.substituido && typeof valores.substituido === "object" && valores.substituido.id) {
          partesSub.push(el("p.t-mini.t-aviso", {
            texto: "Registro anterior: esta escolha marcava " + (valores.substituido.nome || "um ritual") +
                   " como substituído, sem dizer o que entrou no lugar. Complete a troca abaixo, ou deixe em branco para não trocar nada.",
          }));
        }

        if (!conhecidos.length) {
          partesSub.push(el("p.t-mini", { texto: "Nenhum ritual conhecido antes desta etapa — não há o que trocar." }));
          return el("div.pilha--curta", { class: "pilha" }, partesSub);
        }

        partesSub.push(el("p.t-rotulo", { texto: "Sai" }));
        partesSub.push(botoesDeEscolha(conhecidos.map(function (k) {
          return { valor: k.id, rotulo: k.nome + " · " + k.nomePoder + ", " + k.rotuloEtapa };
        }), saiId, function (vid) {
          delete valores.substituido;
          if (saiId === vid) {
            valores[op.chave] = undefined;
          } else {
            var k = conhecidos.filter(function (x) { return x.id === vid; })[0];
            valores[op.chave] = { sai: { id: k.id, nome: k.nome } };
          }
          sessao.pintar();
        }));

        if (saiId) {
          var ctxSub = E.contextoDeAquisicao(ordem, { tipo: "substituicao", vaga: vagaId, sai: saiId }, sessao.contexto);
          partesSub.push(el("p.t-rotulo", { texto: "Entra" }));
          if (ctxSub) partesSub.push(el("p.t-mini", { texto: ctxSub.explicacao }));
          partesSub.push(sub.entra && sub.entra.id
            ? cartaoDoRitualEscolhido(sub.entra, sessao.novos[sub.entra.id])
            : el("p.t-mini.t-aviso", { texto: "Falta escolher o ritual que entra — ou desmarque o que sai para não trocar." }));
          partesSub.push(el("div.faixa", {}, [
            el("button.r-botao.r-botao--mini", {
              type: "button",
              class: sub.entra ? "" : "r-botao--principal",
              texto: sub.entra ? "Trocar o que entra" : "Escolher o que entra",
              "data-foco": caminho,
              onclick: function () {
                abrirBibliotecaDeAquisicao(sessao, { tipo: "substituicao", vaga: vagaId, sai: saiId }, caminho, function (pick) {
                  valores[op.chave] = { sai: { id: sub.sai.id, nome: sub.sai.nome }, entra: E.vinculoDeRitual(pick.ritual) };
                });
              },
            }),
            el("button.r-botao.r-botao--mini.r-botao--fantasma", {
              type: "button", texto: "Não trocar",
              onclick: function () { delete valores.substituido; valores[op.chave] = undefined; sessao.pintar(); },
            }),
          ]));
        }
        return el("div.pilha--curta", { class: "pilha" }, partesSub);
      }

      case "ritual": {
        var rituais = sessao.rituais || [];
        var campoR = UI.campo({
          rotulo: "Nome do ritual", valor: atual || "", limite: 80,
          ajuda: rituais.length ? "Escolha um ritual da ficha ou escreva o nome." : "Escreva o nome do ritual. Ele fica anotado; o ritual em si vai na aba de rituais.",
        });
        campoR.entrada.addEventListener("input", function () {
          valores[op.chave] = campoR.entrada.value.trim();
          sessao.atualizarStatus();
        });
        return el("div.pilha--curta", { class: "pilha" }, [
          rituais.length
            ? botoesDeEscolha(rituais.map(function (r) { return { valor: r.nome, rotulo: r.nome }; }), atual, function (v) {
                valores[op.chave] = v;
                sessao.pintar();
              })
            : null,
          campoR,
        ]);
      }

      case "item":
      case "itens": {
        var itens = contexto && contexto.inventario ? (contexto.inventario.itens || []) : null;
        if (!itens) {
          return el("p.t-mini", { texto: "Esta opção escolhe um item do inventário. Resolva depois de criar o personagem e adicionar o item — a pendência fica aberta até lá." });
        }
        var I = global.RAMAOrdemInventario;
        var elegiveis = itens.filter(function (i) {
          if (!i) return false;
          if (op.excetoArmas && i.tipo === "arma") return false;
          if (op.apenasArmas && i.tipo !== "arma") return false;
          if (op.grupo && I && I.dadosDoItem(i).grupo !== op.grupo) return false;
          return true;
        });
        if (!elegiveis.length) {
          return el("p.t-mini", {
            texto: op.grupo === "paranormal"
              ? "Nenhum item marcado como paranormal no inventário. Marque o grupo do item no inventário e volte aqui."
              : (op.apenasArmas ? "Nenhuma arma no inventário ainda." : "Nenhum item elegível no inventário ainda."),
          });
        }
        if (op.tipo === "item") {
          return botoesDeEscolha(elegiveis.map(function (i) { return { valor: i.id, rotulo: i.nome }; }), atual, function (v) {
            valores[op.chave] = v;
            sessao.pintar();
          });
        }
        var marcados = Array.isArray(atual) ? atual : [];
        return el("div.pilha--curta", { class: "pilha" }, elegiveis.map(function (i) {
          return el("label.r-marca", {}, [
            el("input", {
              type: "checkbox", checked: marcados.indexOf(i.id) >= 0,
              onchange: function (ev) {
                var nova = marcados.filter(function (x) { return x !== i.id; });
                if (ev.target.checked) nova.push(i.id);
                valores[op.chave] = nova;
                sessao.pintar();
              },
            }),
            el("span", { texto: i.nome }),
          ]);
        }));
      }

      case "origem": {
        var campoO = UI.campo({
          rotulo: op.rotulo, tipo: "selecao", valor: atual || "",
          opcoes: [{ valor: "", rotulo: "Escolha uma origem" }].concat(C.ORIGENS.filter(function (x) {
            return x.chave !== ordem.origem && (x.chave === atual || !C.fonteLiberada || C.fonteLiberada(x));
          }).map(function (x) { return { valor: x.chave, rotulo: x.nome + " — " + x.poder }; })),
          aoMudar: function (v) { valores[op.chave] = v; sessao.pintar(); },
        });
        var org = C.origem(atual);
        return el("div.pilha--curta", { class: "pilha" }, [
          campoO,
          org ? el("p.t-mini", { texto: org.poder + ": " + org.resumo }) : null,
          org ? etiquetaAutomacao(org.automacao) : null,
        ]);
      }

      case "poderParanormal":
      case "poderOutraClasse":
      case "poderDaClasse": {
        var sub = atual && typeof atual === "object" ? atual : null;
        var candidatos = op.tipo === "poderParanormal"
          ? E.candidatosParanormais(ordem, vagaId, contexto)
          : (op.tipo === "poderOutraClasse" ? E.candidatosOutraClasse(ordem, vagaId, contexto) : E.candidatosPoderClasse(ordem, vagaId, contexto));
        var escolhida = sub && sub.valor ? P.poder(sub.valor) : null;
        var doEscolhido = escolhida ? candidatos.filter(function (c) { return c.entrada.chave === sub.valor; })[0] : null;
        return el("div.pilha", {}, [
          seletorDePoder(sessao, caminho, candidatos, sub ? sub.valor : "", function (k) {
            if (sub && sub.valor === k) return;
            valores[op.chave] = { valor: k, opcoes: {} };
            sessao.pintar();
          }, { porElemento: op.tipo === "poderParanormal" }),
          sub ? painelDeRepeticao(sessao, doEscolhido, sub) : null,
          escolhida && escolhida.opcoes.length && !sub.aprimora && prof < 3
            ? el("div.escolha-aninhada", {}, [
                el("p.t-secao", { texto: "Opções de " + escolhida.nome }),
                painelDeOpcoes(sessao, escolhida.opcoes, sub.opcoes, caminho, prof + 1),
              ])
            : null,
        ]);
      }

      case "trilhaOutra": {
        var subT = atual && typeof atual === "object" ? atual : null;
        var trilhas = E.candidatosTrilha(ordem, vagaId, contexto, true);
        var tr = subT && subT.valor ? C.trilha(subT.valor) : null;
        var primeira = tr ? P.primeiraDaTrilha(tr.chave) : null;
        return el("div.pilha", {}, [
          listaComHomebrew(sessao.filtros, caminho + ".livro", trilhas, function (c) { return c.trilha; }, function (c) { return !!subT && subT.valor === c.trilha.chave; }, function (c) {
            var h = c.primeira;
            return cartaoDeTrilha(c, subT && subT.valor === c.trilha.chave, function () {
              valores[op.chave] = { valor: c.trilha.chave, opcoes: {} };
              sessao.pintar();
            }, h ? "Primeiro poder: " + h.nome + " — " + h.resumo : "", ordem.classe);
          }, sessao.pintar),
          primeira && primeira.opcoes.length && prof < 3
            ? el("div.escolha-aninhada", {}, [
                el("p.t-secao", { texto: "Opções de " + primeira.nome }),
                painelDeOpcoes(sessao, primeira.opcoes, subT.opcoes, caminho, prof + 1),
              ])
            : null,
        ]);
      }

      /* Dominar Habilidade Ritualística (AS2 p. 75): as habilidades das
         trilhas da classe, com o porquê de cada uma indisponível. */
      case "habilidadeDeTrilha": {
        var subH = atual && typeof atual === "object" ? atual : null;
        var candH = E.candidatosHabilidadeDeTrilha(ordem, vagaId, contexto, op.classe);
        var escolhidaH = subH && subH.valor ? P.poder(subH.valor) : null;
        return el("div.pilha", {}, [
          listaComHomebrew(sessao.filtros, caminho + ".livro", candH, function (c) { return c.trilha; }, function (c) { return !!subH && subH.valor === c.habilidade.chave; }, function (c) {
            var h = c.habilidade;
            var marcada = !!(subH && subH.valor === h.chave);
            return el("button.criacao-opcao", {
              type: "button", "aria-pressed": String(marcada),
              class: (marcada ? "criacao-opcao--escolhida " : "") + (c.disponivel ? "" : (c.bloqueado ? "escolha-cartao--indisponivel" : "escolha-cartao--fora")),
              "aria-disabled": c.bloqueado ? "true" : null,
              onclick: function () { if (c.bloqueado) { UI.avisoAtencao(h.nome + ": " + c.motivos.join(" ")); return; } valores[op.chave] = { valor: h.chave, opcoes: {} }; sessao.pintar(); },
            }, [
              el("span.criacao-opcao__nome", { texto: h.nome + " · " + c.trilha.nome + " · NEX " + h.nex + "%" }),
              el("span.criacao-opcao__texto", { texto: h.resumo }),
              c.disponivel ? null : el("span.criacao-opcao__fonte.t-aviso", { texto: motivoVisivel(c) }),
              el("span.criacao-opcao__fonte", { texto: P.referencia(h) }),
            ]);
          }, sessao.pintar),
          escolhidaH && escolhidaH.opcoes.length && prof < 3
            ? el("div.escolha-aninhada", {}, [
                el("p.t-secao", { texto: "Opções de " + escolhidaH.nome }),
                painelDeOpcoes(sessao, escolhidaH.opcoes, subH.opcoes, caminho, prof + 1),
              ])
            : null,
        ]);
      }

      case "caminho": {
        var subC = atual && typeof atual === "object" ? atual : null;
        var cam = subC ? (op.caminhos || []).filter(function (c) { return c.valor === subC.valor; })[0] : null;
        var ponte = {};
        if (cam) {
          Object.defineProperty(ponte, cam.opcao.chave, {
            enumerable: true,
            get: function () { return valores[op.chave].sub; },
            set: function (v) { valores[op.chave].sub = v; },
          });
        }
        return el("div.pilha", {}, [
          botoesDeEscolha((op.caminhos || []).map(function (c) { return { valor: c.valor, rotulo: c.rotulo }; }),
            subC ? subC.valor : "", function (v) {
              valores[op.chave] = { valor: v, sub: undefined };
              sessao.pintar();
            }),
          cam ? controleDeOpcao(sessao, cam.opcao, ponte, caminho + "." + cam.valor, prof + 1) : null,
        ]);
      }

      default:
        return el("p.t-mini", { texto: "Opção sem tela: " + op.tipo });
    }
  }

  function cartaoDeTrilha(c, escolhida, aoEscolher, extra, classe) {
    var tr = Object.assign({}, c.trilha, { nome: C.nomeDaTrilha(c.trilha, classe || c.trilha.classe) });
    return el("button.criacao-opcao.escolha-cartao", {
      type: "button",
      class: (escolhida ? "criacao-opcao--escolhida " : "") + (c.disponivel ? "" : (c.bloqueado ? "escolha-cartao--indisponivel" : "escolha-cartao--fora")),
      "aria-pressed": String(!!escolhida),
      "aria-disabled": c.bloqueado ? "true" : null,
      "aria-label": tr.nome + (c.disponivel ? "" : ", " + motivoVisivel(c)) + ". " + tr.resumo,
      onclick: function () {
        if (c.bloqueado) { UI.avisoAtencao(tr.nome + ": " + c.motivos.join(" ")); return; }
        aoEscolher();
      },
    }, [
      el("span.criacao-opcao__nome", { texto: tr.nome }),
      el("span.escolha-marcas", {}, [el("span.etiqueta", { texto: C.ehHomebrew(tr) ? "Homebrew" : ROTULO_FONTE[tr.fonte || "OPRPG"] })]),
      el("span.criacao-opcao__texto", { texto: tr.resumo }),
      extra ? el("span.criacao-opcao__texto", { texto: extra }) : null,
      tr.especial ? el("span.criacao-opcao__texto", { texto: "Especial: " + tr.especial }) : null,
      (c.requisitos || []).length
        ? el("span.escolha-requisitos", {}, c.requisitos.map(function (r) {
            return el("span.escolha-requisito", { class: r.ok ? "escolha-requisito--ok" : "escolha-requisito--falta", texto: (r.ok ? "✓ " : "✗ ") + r.texto });
          }))
        : null,
      tr.requisitoNota ? el("span.criacao-opcao__fonte", { texto: tr.requisitoNota }) : null,
      c.disponivel ? null : el("span.escolha-motivo", { texto: motivoVisivel(c) }),
      el("span.criacao-opcao__fonte", { texto: C.referencia(tr) }),
    ]);
  }

  /* =================================================================
     A JANELA DE ESCOLHA
     ================================================================= */

  function abrir(opcoes) {
    var o = opcoes || {};
    var ordem = o.ordem;
    var vaga = vagaPorId(ordem, o.vagaId);

    if (!vaga) {
      UI.avisoErro("Esta etapa não faz mais parte da progressão do personagem.");
      return null;
    }
    /* Idade Variada: benefícios da origem e O Peso da Idade (ficha-idade.js). */
    if (vaga.tipo === "idade") return global.RAMAFichaIdade ? global.RAMAFichaIdade.abrirDecisao(o, vaga) : null;
    if (vaga.tipo === "afinidade") return abrirAfinidade(o);
    if (vaga.tipo === "trilha") return abrirTrilha(o, vaga);
    if (vaga.tipo === "rituais") return abrirRituais(o, vaga);

    var existente = registroDaVaga(ordem, vaga.id);
    var candidato = existente
      ? { valor: existente.valor, opcoes: copiar(existente.opcoes) || {} }
      : { valor: "", opcoes: {} };

    var corpo = el("div.pilha.escolha-corpo");
    var status = el("div.escolha-status", { "aria-live": "polite" });

    /* v9.16: reconstruir uma etapa do retrato importado. A escolha é a
       mesma janela; a conferência e a gravação passam pela reconstrução
       (a base devolve o que a escolha passa a dar), e os poderes ainda
       "etapa desconhecida" não barram a si mesmos na lista. */
    var historica = !!o.reconstruir;
    var sessao = {
      ordem: ordem,
      vaga: vaga,
      contextoBase: historica ? Object.assign({}, o.contexto || {}, { semImportadas: true }) : (o.contexto || {}),
      contexto: null,
      /* A ficha inteira, quando quem chamou a tem: é por ela que a
         biblioteca de rituais entra em cima desta janela. */
      ctx: o.ctx || null,
      /* A lista VIVA de rituais da ficha: é nela que a confirmação põe
         as cópias novas. */
      rituais: o.rituais || (o.contexto && o.contexto.rituais) || [],
      novos: {},
      raiz: corpo,
      filtros: {},
      entradaAtual: null,
      pintar: pintar,
      atualizarStatus: atualizarStatus,
    };
    sessao.contexto = contextoComNovos(sessao);
    var gravando = false;
    /* v9.25: os elementos Homebrew da biblioteca entram nas opções de
       elemento (uma consulta; a janela repinta quando chegar). */
    var HOb = global.RAMAOrdemHomebrew;
    var quantosHb = function () { var ELq = global.RAMAOrdemElementos, POq = global.RAMAOrdemPoderes; return (ELq ? ELq.paraSelecao().filter(function (e) { return !e.oficial; }).length : 0) + (POq && POq.paranormaisDisponiveis ? POq.paranormaisDisponiveis().length : 0) + (POq && POq.poderesClasseHomebrew ? POq.poderesClasseHomebrew().length : 0); };
    var hbAntes = quantosHb();
    if (HOb && HOb.carregarBiblioteca) HOb.carregarBiblioteca().then(function () { if (corpo.isConnected && quantosHb() > hbAntes) pintar(); }, function () {});

    var m = UI.modal({
      titulo: vaga.rotulo + " — " + vaga.rotuloEtapa,
      largo: true,
      conteudo: [corpo, status],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: existente ? "Trocar escolha" : "Confirmar", classe: "r-botao--principal", aoClicar: confirmar },
      ],
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    function pintar() {
      /* U.trocar mantém a janela e as listas de dentro no lugar. */
      U.trocar(corpo, desenhar());
      atualizarStatus();
    }

    function desenhar() {
      var partes = [el("p", { texto: vaga.explicacao })];

      switch (vaga.tipo) {
        case "poderClasse": {
          var e = candidato.valor ? P.poder(candidato.valor) : null;
          sessao.entradaAtual = e;
          partes.push(seletorDePoder(sessao, "raiz", E.candidatosPoderClasse(ordem, vaga.id, sessao.contexto), candidato.valor, function (k) {
            if (candidato.valor === k) return;
            candidato.valor = k;
            candidato.opcoes = {};
            pintar();
          }));
          if (e && e.opcoes.length) {
            partes.push(el("div.escolha-aninhada", {}, [
              el("p.t-secao", { texto: "Opções de " + e.nome }),
              painelDeOpcoes(sessao, e.opcoes, candidato.opcoes, "raiz", 0),
            ]));
          }
          break;
        }

        /* Evolução por Patentes: a 3ª ou a 4ª habilidade da trilha, em
           agente de elite (SAH p. 110-112). */
        case "trilhaElite": {
          var trEl = C.trilha(ordem.trilha);
          var opsEl = trEl ? E.opcoesDeElite(trEl.chave) : [];
          if (!opsEl.length) {
            partes.push(el("p.t-mini.t-aviso", { texto: "Escolha a trilha (na vaga de agente especial) para ver as duas habilidades." }));
            break;
          }
          partes.push(el("div.criacao-lista.escolha-lista", {}, opsEl.map(function (h, i) {
            var marcada = candidato.valor === h.chave;
            return el("button.criacao-opcao.escolha-cartao", {
              type: "button", class: marcada ? "criacao-opcao--escolhida" : "", "aria-pressed": String(marcada),
              dataset: { foco: "trilha-elite-" + h.chave },
              onclick: function () { if (candidato.valor === h.chave) return; candidato.valor = h.chave; candidato.opcoes = {}; pintar(); },
            }, [
              el("span.criacao-opcao__nome", { texto: h.nome }),
              el("span.criacao-opcao__texto", { texto: h.resumo }),
              el("span.criacao-opcao__meta", { texto: (i === 0 ? "3ª" : "4ª") + " habilidade de " + C.nomeDaTrilha(trEl, ordem.classe) + " (NEX " + h.nex + "% na progressão comum)" }),
              el("span.criacao-opcao__fonte", { texto: P.referencia ? P.referencia(h) : "" }),
            ]);
          })));
          partes.push(el("p.t-mini", { texto: "A outra não chega: com Evolução por Patentes, o agente de elite tem três habilidades de trilha (Sobrevivendo ao Horror, p. 108)." }));
          break;
        }
        case "trilhaSobrevivente":
          partes.push(el("div.criacao-lista.escolha-lista", {}, C.TRILHAS_SOBREVIVENTE.map(function (ts) {
            var marcada = candidato.valor === ts.chave;
            var habs = P.habilidadesDaTrilhaSobrevivente(ts.chave);
            return el("button.criacao-opcao.escolha-cartao", {
              type: "button",
              class: marcada ? "criacao-opcao--escolhida" : "",
              "aria-pressed": String(marcada),
              dataset: { foco: "trilha-sobrevivente-" + ts.chave },
              onclick: function () {
                if (candidato.valor === ts.chave) return;
                candidato.valor = ts.chave;
                candidato.opcoes = {};
                pintar();
              },
            }, [
              el("span.criacao-opcao__nome", { texto: ts.nome }),
              el("span.criacao-opcao__texto", { texto: ts.resumo }),
              el("span.criacao-opcao__meta", { texto: habs.map(function (h) { return h.estagio + "º estágio: " + h.nome; }).join(" · ") }),
              el("span.criacao-opcao__fonte", { texto: "Sobrevivendo ao Horror, p. " + ts.pagina }),
            ]);
          })));
          if (existente && candidato.valor && candidato.valor !== existente.valor) {
            partes.push(el("p.t-mini.t-aviso", { texto: "Trocar de trilha tira as habilidades da trilha antiga; as escolhas feitas nelas ficam guardadas, sem efeito." }));
          }
          break;

        case "versatilidade":
          /* Evolução Modular (AS6 p. 80): só o primeiro poder de outra trilha. */
          partes.push(botoesDeEscolha((vaga.modular ? [] : [
            { valor: "poderClasse", rotulo: vaga.soTranscender ? "Transcender, no lugar do poder de ocultista" : "Um poder de classe" },
          ]).concat([
            { valor: "trilha", rotulo: "O primeiro poder de outra trilha" },
          ]), candidato.valor, function (v) {
            if (candidato.valor === v) return;
            candidato.valor = v;
            candidato.opcoes = {};
            pintar();
          }));
          if (candidato.valor === "poderClasse") {
            partes.push(painelDeOpcoes(sessao, [{ chave: "poder", tipo: "poderDaClasse", rotulo: "Poder de classe" }], candidato.opcoes, "raiz", 0));
          } else if (candidato.valor === "trilha") {
            partes.push(painelDeOpcoes(sessao, [{ chave: "trilha", tipo: "trilhaOutra", rotulo: "Trilha" }], candidato.opcoes, "raiz", 0));
          }
          break;

        case "atributo": {
          var cands = E.candidatosAtributo(ordem, vaga.id, sessao.contexto);
          partes.push(el("div.escolha-atributos", { role: "group", "aria-label": "Atributo" }, cands.map(function (c) {
            var marcado = candidato.valor === c.atributo.chave;
            return el("button.criacao-opcao.escolha-cartao", {
              type: "button",
              class: (marcado ? "criacao-opcao--escolhida " : "") + (c.disponivel ? "" : (c.bloqueado ? "escolha-cartao--indisponivel" : "escolha-cartao--fora")),
              "aria-pressed": String(marcado),
              "aria-disabled": c.bloqueado ? "true" : null,
              "aria-label": c.atributo.nome + ", de " + c.atual + " para " + c.novo + (c.disponivel ? "" : ", " + motivoVisivel(c)),
              onclick: function () {
                if (c.bloqueado) { UI.avisoAtencao(c.motivos.join(" ")); return; }
                candidato.valor = c.atributo.chave;
                if (c.atributo.chave !== "int") candidato.opcoes = {};
                pintar();
              },
            }, [
              el("span.criacao-opcao__nome", { texto: c.atributo.nome }),
              el("span.escolha-atributo__valor", { texto: c.atual + " → " + c.novo }),
              c.disponivel ? null : el("span.escolha-motivo", { texto: motivoVisivel(c) }),
            ]);
          })));
          if (candidato.valor === "int") {
            partes.push(el("div.escolha-aninhada", {}, [
              el("p.t-secao", { texto: "Perícia do novo ponto de Intelecto" }),
              el("p.t-mini", { texto: "“Caso seu Intelecto aumente, você aprende uma perícia adicional para cada ponto” (Ordem Paranormal RPG, p. 15)." }),
              gradeDePericias(E.candidatosPericia(ordem, vaga.id, sessao.contexto, "treinar"),
                candidato.opcoes.pericia ? [candidato.opcoes.pericia] : [], 1, function (k) {
                  candidato.opcoes.pericia = candidato.opcoes.pericia === k ? "" : k;
                  pintar();
                }, true),
            ]));
          }
          partes.push(el("p.criacao-fonte", { texto: vaga.fonteTexto || "Ordem Paranormal RPG, p. 26" }));
          break;
        }

        case "grauTreinamento": {
          var q = E.quantasNoGrau(ordem, vaga.id, sessao.contexto);
          var sel = Array.isArray(candidato.opcoes.pericias) ? candidato.opcoes.pericias : [];
          partes.push(el("p.t-secao", { texto: "Escolha " + q.total + " perícia(s): " + q.base + " da classe + Intelecto " + q.intelecto + ". Escolhidas: " + sel.length + "." }));
          partes.push(gradeDePericias(E.candidatosPericia(ordem, vaga.id, sessao.contexto, "grau"), sel, q.total, function (k) {
            var i = sel.indexOf(k);
            var nova = sel.slice();
            if (i >= 0) nova.splice(i, 1); else nova.push(k);
            candidato.opcoes.pericias = nova;
            pintar();
          }));
          partes.push(el("p.criacao-fonte", { texto: "Ordem Paranormal RPG, p. 26, 30 e 34 · veterano a partir de NEX 35%, expert a partir de 70%" }));
          break;
        }

        case "perito": {
          var selP = Array.isArray(candidato.opcoes.pericias) ? candidato.opcoes.pericias : [];
          partes.push(el("p.t-secao", { texto: "Escolhidas: " + selP.length + " de 2." }));
          partes.push(gradeDePericias(E.candidatosPericia(ordem, vaga.id, sessao.contexto, "perito"), selP, 2, function (k) {
            var i = selP.indexOf(k);
            var nova = selP.slice();
            if (i >= 0) nova.splice(i, 1); else nova.push(k);
            candidato.opcoes.pericias = nova;
            pintar();
          }));
          partes.push(el("p.criacao-fonte", { texto: "Ordem Paranormal RPG, p. 28" }));
          break;
        }

        case "opcoesBeneficio":
        case "alteracao": {
          var h = P.poder(vaga.beneficio);
          if (h) {
            partes.push(el("div.criacao-opcao", {}, [
              el("span.criacao-opcao__nome", { texto: h.nome }),
              el("span.criacao-opcao__texto", { texto: h.resumo }),
              etiquetaAutomacao(h.automacao),
              h.nota ? el("span.criacao-opcao__fonte", { texto: h.nota }) : null,
              el("span.criacao-opcao__fonte", { texto: P.referencia(h) }),
            ]));
            partes.push(painelDeOpcoes(sessao, h.opcoes, candidato.opcoes, "raiz", 0));
          }
          break;
        }

        case "poderOrigem": {
          var org = C.origem(vaga.origem);
          var esquemaOrg = C.escolhasDaOrigem(org, global.RAMAOrdemRegras.trilho(ordem).nexEquivalente);
          if (org && esquemaOrg.length) {
            partes.push(el("div.criacao-opcao", {}, [
              el("span.criacao-opcao__nome", { texto: org.poder + " · " + org.nome }),
              org.nota ? el("span.criacao-opcao__fonte", { texto: org.nota }) : null,
              el("span.criacao-opcao__fonte", { texto: C.referencia(org) }),
            ]));
            partes.push(painelDeOpcoes(sessao, esquemaOrg, candidato.opcoes, "raiz", 0));
          }
          break;
        }

        case "transcenderExposicao":
          partes.push(el("p.t-mini", { texto: "Sobrevivendo ao Horror, p. 98: com NEX & Experiência, Transcender não é poder de classe. Ele é recebido nos valores de NEX em que o personagem sofre alteração, e não custa Sanidade." }));
          partes.push(botoesDeEscolha([
            { valor: "transcender", rotulo: "Transcender agora" },
            { valor: "nao", rotulo: "Não transcender neste NEX" },
          ], candidato.valor, function (v) {
            candidato.valor = v;
            if (v === "nao") candidato.opcoes = {};
            pintar();
          }));
          if (candidato.valor === "transcender") {
            partes.push(painelDeOpcoes(sessao, [{ chave: "poder", tipo: "poderParanormal", rotulo: "Poder paranormal" }], candidato.opcoes, "raiz", 0));
          }
          break;

        /* Transcender com Itens (regra opcional, AS1 p. 56-57). */
        case "transcenderItem": {
          partes.push(el("p.t-mini", { texto: "Arquivos Secretos 1, p. 56-57: numa cena de interlúdio, o personagem se posiciona num símbolo de Transcender empunhando o item amaldiçoado, revive memórias ligadas a ele e responde com sinceridade a uma pergunta da entidade. Depois, recebe um poder paranormal do elemento do item, cumprindo os requisitos dele; o item perde os efeitos e vira mundano. Um poder por intervalo de NEX." }));
          partes.push(botoesDeEscolha([
            { valor: "transcender", rotulo: "Transcender com um item" },
            { valor: "nao", rotulo: "Não neste intervalo" },
          ], candidato.valor, function (v) {
            candidato.valor = v;
            if (v === "nao") candidato.opcoes = {};
            pintar();
          }));
          if (candidato.valor === "transcender") {
            var invT = sessao.contexto && sessao.contexto.inventario ? (sessao.contexto.inventario.itens || []) : null;
            var IT = global.RAMAOrdemInventario;
            var dadosT = function (i) { return IT ? IT.dadosDoItem(i) : (i.ordem || {}); };
            var amaldicoados = (invT || []).filter(function (i) { var d = dadosT(i); return i && (d.grupo === "amaldicoado" || d.amaldicoado === true); });
            if (!invT) {
              partes.push(el("p.t-mini", { texto: "O item vem do inventário. Resolva depois de criar o personagem e adicionar o item." }));
            } else if (!amaldicoados.length) {
              partes.push(el("p.t-mini", { texto: "Nenhum item amaldiçoado no inventário. Adicione o item (ou marque o grupo dele como amaldiçoado) e volte aqui." }));
            } else {
              partes.push(el("p.t-secao", { texto: "Item amaldiçoado" }));
              partes.push(botoesDeEscolha(amaldicoados.map(function (i) {
                var elI = dadosT(i).elemento;
                return { valor: i.id, rotulo: i.nome + (elI ? " · " + (C.elemento(elI) || { nome: elI }).nome : "") };
              }), candidato.opcoes.item, function (v) {
                var it = amaldicoados.filter(function (i) { return i.id === v; })[0];
                candidato.opcoes.item = v;
                candidato.opcoes.itemNome = it ? String(it.nome || "").slice(0, 80) : "";
                var elIt = it ? dadosT(it).elemento : "";
                if (elIt) candidato.opcoes.itemElemento = elIt;
                pintar();
              }));
              var escolhidoT = amaldicoados.filter(function (i) { return i.id === candidato.opcoes.item; })[0];
              if (escolhidoT && !dadosT(escolhidoT).elemento) {
                partes.push(painelDeOpcoes(sessao, [{ chave: "itemElemento", tipo: "elemento", rotulo: "Elemento do item (o item não informa)" }], candidato.opcoes, "raiz", 0));
              }
            }
            partes.push(painelDeOpcoes(sessao, [{ chave: "poder", tipo: "poderParanormal", rotulo: "Poder paranormal (do elemento do item)" }], candidato.opcoes, "raiz", 0));
          }
          break;
        }

        default:
          partes.push(el("p.t-mini", { texto: "Esta etapa não tem tela de escolha." }));
      }

      return partes;
    }

    function simular(cand) {
      if (!historica) return E.simular(ordem, vaga, cand, sessao.contexto);
      var copia = JSON.parse(JSON.stringify(ordem));
      var rs = E.reconstruirVaga(copia, vaga.id, cand, { aquisicoes: importadasDoCandidato(copia), simulacao: true }, sessao.contexto);
      return { avaliacao: rs.ok && rs.avaliacao ? rs.avaliacao : { completo: false, valido: false, faltam: [], motivos: [rs.motivo || "Não foi possível conferir."] }, diferencas: rs.diferencas || [] };
    }
    /* Passa pelas regras, ou só não passa por causa delas? No segundo caso a
       escolha pode ser confirmada como exceção da mesa (`excecao`), e vale de
       verdade: é o ignorarRequisitos que a Progressão já conhece. */
    function simularNaSessao() {
      candidato.ignorarRequisitos = false;
      var sim = simular(candidato);
      var a = sim.avaliacao;
      if (a.completo && a.valido) return { sim: sim, pronto: true, excecao: null };
      var algo = !!candidato.valor || Object.keys(candidato.opcoes || {}).some(function (k) { var v = candidato.opcoes[k]; return Array.isArray(v) ? v.length > 0 : !!v; });
      var fora = algo ? E.divergenciasAceitaveis(a) : null;
      if (!fora) return { sim: sim, pronto: false, excecao: null };
      var aceito = simular(Object.assign({}, candidato, { ignorarRequisitos: true }));
      if (!aceito.avaliacao.completo || !aceito.avaliacao.valido) return { sim: sim, pronto: false, excecao: null };
      candidato.ignorarRequisitos = true;
      return { sim: aceito, pronto: true, excecao: fora };
    }
    /* Os poderes importados ("etapa desconhecida") que esta escolha
       representa: saem da conta como importados — uma fonte só. */
    function importadasDoCandidato(ord) {
      var chaves = [];
      (function andar(v, prof) {
        if (prof > 9 || v === null || v === undefined) return;
        if (typeof v === "string") { if (P.poder(v)) chaves.push(v); return; }
        if (typeof v === "object") Object.keys(v).forEach(function (k) { andar(v[k], prof + 1); });
      })([candidato.valor, candidato.opcoes], 0);
      var usadas = {};
      return chaves.map(function (k) {
        var a = ((ord.importacao && ord.importacao.aquisicoes) || []).filter(function (x) { return x.representacao === "importada" && x.chave === k && !usadas[x.ref]; })[0];
        if (a) usadas[a.ref] = true;
        return a ? a.ref : null;
      }).filter(Boolean);
    }

    function atualizarStatus() {
      var res = simularNaSessao();
      var sim = res.sim;
      var a = sim.avaliacao;
      var pronto = res.pronto;
      botao.disabled = !pronto;
      botao.textContent = res.excecao ? "Confirmar mesmo assim" : (existente ? "Trocar escolha" : "Confirmar");

      var linhas = [];
      if (res.excecao) {
        linhas.push(el("div.revisao-fora", {}, [
          el("strong.t-mini.t-aviso", { texto: "Fora das regras" }),
          el("p.t-mini", { texto: res.excecao.map(function (x) { return /[.!?]$/.test(x) ? x : x + "."; }).join(" ") }),
          el("p.t-mini", { texto: "Vale mesmo assim se você confirmar, e fica registrado nas Anotações." }),
        ]));
      }
      if (!res.excecao && a.faltam && a.faltam.length) {
        linhas.push(el("p.t-mini.t-aviso", { texto: "Falta: " + a.faltam.join("; ") + "." }));
      }
      if (!res.excecao && a.motivos && a.motivos.length) {
        linhas.push(el("p.t-mini.t-erro", { texto: a.motivos.join(" ") }));
      }
      if (a.avisos && a.avisos.length) linhas.push(el("p.t-mini.t-aviso", { texto: a.avisos.join(" ") }));
      if (historica) {
        linhas.push(el("p.t-mini", { texto: "Etapa do histórico importado: o valor que a ficha já tem não muda — a base de criação devolve o que esta escolha passa a dar." }));
        /* Pela metade, a escolha ainda não dá nada: a diferença seria só isso. */
        (a.completo ? sim.diferencas || [] : []).forEach(function (df) { linhas.push(el("p.t-mini.t-aviso", { texto: df.nome + " ficaria " + df.obtido + " (hoje " + df.esperado + "): confira a base ou outra etapa." })); });
      }
      if (pronto) {
        linhas.push(el("p.t-mini", { texto: "Pronto: " + (E.descrever(ordem, { tipo: vaga.tipo, valor: candidato.valor, opcoes: candidato.opcoes }) || "escolha completa") + "." }));
        /* O resumo dos rituais, antes de gravar: qual ritual, se é
           cópia nova ou já está na ficha, e a que aquisição fica preso. */
        vinculosDoCandidato(candidato.opcoes).forEach(function (vinc) {
          linhas.push(el("p.t-mini", {
            texto: "Ritual: " + (vinc.nome || "(sem nome)") + (vinc.circulo ? " (" + vinc.circulo + "º círculo)" : "") + " — " +
                   (sessao.novos[vinc.id] ? "cópia nova, entra na aba Rituais ao confirmar" : "já está na ficha, sem cópia") +
                   ", vinculado a esta escolha de " + vaga.rotuloEtapa + ".",
          }));
        });
        if (existente && !historica) {
          var imp = E.impacto(ordem, vaga, candidato, sessao.contexto);
          if (imp.saem.length) linhas.push(el("p.t-mini", { texto: "Sai: " + imp.saem.join(", ") + "." }));
          if (imp.entram.length) linhas.push(el("p.t-mini", { texto: "Entra: " + imp.entram.join(", ") + "." }));
          imp.invalidados.forEach(function (x) {
            linhas.push(el("p.t-mini.t-aviso", {
              texto: "Deixa de valer: " + ((x.registro && x.registro.nome) || "uma escolha posterior") + " — " + x.motivos.join(" "),
            }));
          });
          if (imp.invalidados.length) {
            linhas.push(el("p.t-mini", { texto: "Nada é apagado: as escolhas afetadas ficam marcadas na Progressão para você revisar." }));
          }
        }
      }
      U.trocar(status, linhas);
    }

    /* A confirmação é UMA operação: o motor refaz a conta com as
       cópias que vão entrar, recusa se algo não fechar e só então troca
       as escolhas e põe as cópias na ficha. Nada fica pela metade — nem
       ritual sem aquisição, nem poder sem o ritual. */
    function confirmar(fechar) {
      if (gravando) return;
      if (!simularNaSessao().pronto) { atualizarStatus(); return; }
      if (historica) {
        var rs = E.reconstruirVaga(ordem, vaga.id, candidato, { aquisicoes: importadasDoCandidato(ordem), procedencia: "reconstrucao" }, sessao.contexto);
        if (!rs.ok) { U.trocar(status, [el("p.t-mini.t-erro", { role: "alert", texto: "Não foi gravado: " + rs.motivo })]); return; }
        fechar();
        if (o.aoRegistrar) o.aoRegistrar(rs.registro);
        return;
      }

      var usados = vinculosDoCandidato(candidato.opcoes).map(function (v) { return v.id; });
      var novos = usados.filter(function (idR) { return !!sessao.novos[idR]; }).map(function (idR) { return sessao.novos[idR]; });

      gravando = true;
      botao.disabled = true;
      var r = E.confirmarAquisicao
        ? E.confirmarAquisicao(ordem, sessao.rituais, { tipo: "escolha", vaga: vaga.id, candidato: candidato, novos: novos }, sessao.contextoBase)
        : { ok: true, legado: E.registrar(ordem, vaga, candidato) };
      gravando = false;
      botao.disabled = false;

      if (!r.ok) {
        U.trocar(status, [el("p.t-mini.t-erro", { role: "alert", texto: "Não foi gravado: " + (r.motivos || []).join(" ") })]);
        return;
      }
      var registro = registroDaVaga(ordem, vaga.id) || r.legado || null;
      fechar();
      if (o.aoRegistrar) o.aoRegistrar(registro);
    }

    pintar();
    return m;
  }

  /* =================================================================
     RITUAIS
     -----------------------------------------------------------------
     Esta vaga não tem tela própria: ela ABRE A BIBLIOTECA no contexto
     da concessão. É a mesma janela de "Da biblioteca" — mesma busca,
     mesmos filtros, mesma prévia —, com o topo dizendo de onde o
     benefício veio e quantos rituais faltam.
     ================================================================= */

  function abrirRituais(o, vaga) {
    if (!BIB() || !o.ctx) {
      UI.avisoAtencao("A escolha de rituais precisa da aba Rituais da ficha. Abra o personagem para resolvê-la.");
      return null;
    }
    return BIB().abrir(o.ctx, {
      aquisicao: { tipo: "concessao", vaga: vaga.id },
      contexto: o.contexto || null,
      aoConfirmar: o.aoMudarRituais || o.aoRegistrar || null,
    });
  }

  /* =================================================================
     TRILHA
     ================================================================= */

  function abrirTrilha(o, vaga) {
    var ordem = o.ordem;
    var escolhida = ordem.trilha;
    var anterior = ordem.trilha;
    var filtros = {};

    var corpo = el("div.pilha");
    var status = el("div.escolha-status", { "aria-live": "polite" });

    var m = UI.modal({
      titulo: "Trilha — " + vaga.rotuloEtapa,
      largo: true,
      conteudo: [corpo, status],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: anterior ? "Trocar trilha" : "Confirmar", classe: "r-botao--principal", aoClicar: confirmar },
      ],
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    function pintar() {
      var cands = E.candidatosTrilha(ordem, vaga.id, o.contexto, false);
      U.trocar(corpo, [
        el("p", { texto: vaga.explicacao }),
        listaComHomebrew(filtros, "livro", cands, function (c) { return c.trilha; }, function (c) { return c.trilha.chave === escolhida; }, function (c) {
          var poderes = P.habilidadesDaTrilha(c.trilha.chave).map(function (h) { return "NEX " + h.nex + "% " + h.nome; }).join(" · ");
          return cartaoDeTrilha(c, escolhida === c.trilha.chave, function () { escolhida = c.trilha.chave; pintar(); }, poderes, ordem.classe);
        }, function () { pintar(); focarFiltroDeLivro(corpo); }),
      ]);
      var cand = cands.filter(function (c) { return c.trilha.chave === escolhida; })[0];
      var fora = !!cand && !cand.disponivel;
      botao.disabled = !cand || !!cand.bloqueado || escolhida === anterior;
      botao.textContent = fora ? "Confirmar mesmo assim" : (anterior ? "Trocar trilha" : "Confirmar");
      var linhas = [];
      if (fora && !cand.bloqueado && escolhida !== anterior) {
        linhas.push(el("p.t-mini.t-aviso", { texto: "Fora das regras. " + cand.motivos.join(" ") + " Vale mesmo assim se você confirmar, e fica registrado nas Anotações." }));
      }
      if (anterior && escolhida && escolhida !== anterior) {
        linhas.push(el("p.t-mini.t-aviso", {
          texto: "Trocar de trilha tira os poderes de " + C.trilha(anterior).nome + " e dá os de " + C.trilha(escolhida).nome +
                 ". As opções já escolhidas nos poderes da trilha antiga ficam guardadas, sem efeito.",
        }));
      }
      U.trocar(status, linhas);
    }

    function confirmar(fechar) {
      if (!escolhida) return;
      var cand = E.candidatosTrilha(ordem, vaga.id, o.contexto, false).filter(function (c) { return c.trilha.chave === escolhida; })[0];
      if (!cand || cand.bloqueado) return;
      ordem.trilha = escolhida;
      E.definirExcecao(ordem, "trilha", cand.disponivel ? "" : escolhida);
      /* v9.9: Trilha Homebrew — a ficha guarda a sua cópia. */
      if (global.RAMAOrdemHomebrew) global.RAMAOrdemHomebrew.embutir(ordem, escolhida);
      fechar();
      if (o.aoRegistrar) o.aoRegistrar(null);
    }

    pintar();
    return m;
  }

  /* =================================================================
     AFINIDADE
     -----------------------------------------------------------------
     OPRPG p.110 e p.114. A tela separa as duas coisas que o livro
     separa: ESCOLHER o elemento (a conexão, em NEX 50%) e TER a
     afinidade (que se desenvolve na primeira vez que transcende depois
     disso). Escolher não aplica efeito mecânico nenhum.
     ================================================================= */

  function abrirAfinidade(opcoes) {
    var o = opcoes || {};
    var ordem = o.ordem;
    var atual = ordem.afinidade || { elemento: "", nomeOutro: "", adiada: false };
    var revisao = !!atual.elemento;
    var escolha = atual.elemento || "";
    var nomeOutro = atual.nomeOutro || "";
    var decidido = false;

    var corpo = el("div.pilha");
    var status = el("div.escolha-status", { "aria-live": "polite" });

    var botoes = [];
    if (!revisao) {
      botoes.push({
        rotulo: "Decidir depois", classe: "r-botao--fantasma",
        aoClicar: function (fechar) {
          decidido = true;
          if (!ordem.afinidade) ordem.afinidade = { elemento: "", nomeOutro: "", adiada: false };
          ordem.afinidade.adiada = true;
          fechar();
          if (o.aoAdiar) o.aoAdiar();
        },
      });
    } else {
      botoes.push({ rotulo: "Cancelar", classe: "r-botao--fantasma" });
    }
    botoes.push({ rotulo: revisao ? "Trocar afinidade" : "Confirmar", classe: "r-botao--principal", aoClicar: confirmar });

    var m = UI.modal({
      titulo: revisao ? "Revisar afinidade" : "Afinidade elemental",
      largo: true,
      conteudo: [corpo, status],
      botoes: botoes,
      aoFechar: function () {
        /* Fechar no X ou no Esc numa primeira escolha também é adiar:
           a janela não pode voltar sozinha a cada recálculo. */
        if (!decidido && !revisao && o.aoFecharSemDecidir) o.aoFecharSemDecidir();
      },
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    var campoOutro = UI.campo({
      rotulo: "Nome do elemento (Homebrew)", valor: nomeOutro, limite: 60,
      ajuda: "Obrigatório para “Outro”. O R.A.M.A. não atribui a ele efeitos de outro elemento.",
    });
    campoOutro.entrada.addEventListener("input", function () {
      nomeOutro = campoOutro.entrada.value;
      atualizar();
    });

    function pintar() {
      var cartoes = C.ELEMENTOS_AFINIDADE.map(function (k) {
        var e = C.elemento(k);
        return cartaoElemento(k, e.nome, e.resumo);
      });
      /* v9.8: elementos Homebrew de Ordem que a mesa marcou como possíveis
         afinidades — sem efeitos mecânicos de elemento oficial. */
      var ELx = global.RAMAOrdemElementos;
      if (ELx) ELx.paraSelecao({ afinidade: true }).filter(function (e) { return !e.oficial; }).forEach(function (e) {
        cartoes.push(cartaoElemento(e.chave, e.nome + " (Homebrew)", (ELx.def(e.chave).descricao || "Elemento Homebrew da sua mesa.") + " Sem efeitos automáticos."));
      });
      cartoes.push(cartaoElemento("outro", "Outro", "Um elemento Homebrew da sua mesa. Sem efeitos automáticos."));

      U.trocar(corpo, [
        el("p", {
          texto: "Com NEX 50%, você se conecta a uma entidade. Escolher o elemento não tem efeito imediato: a afinidade se desenvolve na primeira vez que você transcender depois disso.",
        }),
        el("p.t-mini", {
          texto: "Com afinidade: rituais do elemento sem componentes, +2 dados contra efeitos do seu elemento e –2 dados contra o elemento que o oprime, e " +
            (global.RAMAOrdemOpcionais && global.RAMAOrdemOpcionais.ligada(ordem, "afinidadeSegundaEscolha")
              ? "poderes paranormais do seu elemento podem ser escolhidos uma segunda vez para receber a linha “Afinidade” (num poder que se repete, cada aquisição é desenvolvida por uma escolha)."
              : "os poderes paranormais do seu elemento passam sozinhos para a versão com afinidade."),
        }),
        el("p.criacao-fonte", { texto: "Ordem Paranormal RPG, p. 110 e p. 114" }),
        revisao
          ? el("p.t-mini.t-aviso", {
              texto: "O livro diz que esta escolha não pode ser alterada (p. 110). Trocar aqui é uma decisão da mesa, registrada como qualquer outra.",
            })
          : null,
        el("div.criacao-lista.escolha-lista", { role: "group", "aria-label": "Elemento" }, cartoes),
        escolha === "outro" ? campoOutro : null,
      ]);
      atualizar();
    }

    function cartaoElemento(chave, nome, resumo) {
      var marcado = escolha === chave;
      return el("button.criacao-opcao.escolha-cartao", {
        type: "button",
        class: marcado ? "criacao-opcao--escolhida" : "",
        "aria-pressed": String(marcado),
        "aria-label": nome + ". " + resumo,
        onclick: function () { escolha = chave; pintar(); if (chave === "outro") campoOutro.entrada.focus(); },
      }, [
        el("span.criacao-opcao__nome", { texto: nome }),
        el("span.criacao-opcao__texto", { texto: resumo }),
      ]);
    }

    function atualizar() {
      var nome = String(nomeOutro || "").trim();
      var completo = !!escolha && (escolha !== "outro" || !!nome);
      var mudou = escolha !== atual.elemento || (escolha === "outro" && nome !== (atual.nomeOutro || ""));
      botao.disabled = !completo || (revisao && !mudou);

      var linhas = [];
      if (escolha === "outro" && !nome) {
        campoOutro.marcarErro("Escreva o nome do elemento.");
        linhas.push(el("p.t-mini.t-aviso", { texto: "Falta o nome do elemento Homebrew." }));
      } else {
        campoOutro.marcarErro("");
      }

      if (completo && mudou && revisao) {
        var antes = E.estado(ordem, o.contexto || null);
        var copia = JSON.parse(JSON.stringify(ordem));
        copia.afinidade = { elemento: escolha, nomeOutro: escolha === "outro" ? nome : (atual.nomeOutro || ""), adiada: false };
        var depois = E.estado(copia, o.contexto || null);
        var perdidos = [];
        Object.keys(depois.avaliacoes).forEach(function (id) {
          var a = antes.avaliacoes[id];
          var d = depois.avaliacoes[id];
          if (a && a.valido && d && !d.valido) {
            var r = (ordem.escolhas || []).filter(function (x) { return x.id === id; })[0];
            perdidos.push(r ? r.nome : "uma escolha");
          }
        });
        var comAfinidade = antes.adquiridos.filter(function (x) { return x.valido && (x.afinidade || x.comAfinidade); }).map(function (x) { return x.nome; });
        linhas.push(el("p.t-mini", {
          texto: "Ao trocar, o sistema recalcula: os benefícios de afinidade ligados ao elemento antigo" +
                 (comAfinidade.length ? " (" + comAfinidade.join(", ") + ")" : "") +
                 " deixam de valer, e as escolhas que dependiam dele ficam marcadas para revisão.",
        }));
        if (perdidos.length) linhas.push(el("p.t-mini.t-aviso", { texto: "Ficam marcadas: " + perdidos.join(", ") + "." }));
        if (atual.elemento === "outro" && escolha !== "outro") {
          linhas.push(el("p.t-mini", { texto: "O nome Homebrew “" + (atual.nomeOutro || "") + "” continua guardado, caso você volte para “Outro”." }));
        }
      }
      if (completo && !revisao) {
        linhas.push(el("p.t-mini", { texto: "Pronto para confirmar." }));
      }
      U.trocar(status, linhas);
    }

    function confirmar(fechar) {
      var nome = String(nomeOutro || "").trim();
      if (!escolha || (escolha === "outro" && !nome)) { atualizar(); return; }
      decidido = true;
      ordem.afinidade = {
        elemento: escolha,
        /* O nome Homebrew é preservado mesmo trocando para outro
           elemento — nada é apagado em silêncio. */
        nomeOutro: escolha === "outro" ? nome : (atual.nomeOutro || ""),
        adiada: false,
      };
      /* Elemento Homebrew: a definição fica copiada na ficha. */
      var ELy = global.RAMAOrdemElementos, HO = global.RAMAOrdemHomebrew;
      if (ELy && HO && ELy.ehHomebrew(escolha) && ELy.def(escolha)) HO.guardarNaFicha(ordem, "elemento", ELy.def(escolha));
      fechar();
      if (o.aoConfirmar) o.aoConfirmar(ordem.afinidade);
    }

    pintar();
    return m;
  }

  /* =================================================================
     CARTÃO DE PENDÊNCIA
     ================================================================= */

  function cartaoDePendencia(p, aoResolver) {
    var detalhe = [];
    if (p.situacao === "aberta") detalhe.push(p.explicacao);
    /* A concessão de rituais conta em voz alta: permitido, escolhido e
       o que falta, como manda o pedido da tela. */
    if (p.aprendizado) {
      detalhe.push("Escolhidos: " + p.aprendizado.escolhidos + " de " + p.aprendizado.quantidade +
        (p.aprendizado.restantes ? " · faltam " + p.aprendizado.restantes : "") + ".");
      if (p.situacao !== "aberta" && p.vaga && p.vaga.concessao) detalhe.push(p.explicacao);
    }
    if (p.faltam && p.faltam.length) detalhe.push("Falta: " + p.faltam.join("; ") + ".");
    if (p.motivos && p.motivos.length) detalhe.push(p.motivos.join(" "));
    if (p.adiada) detalhe.push("Adiada: fica aqui até você decidir.");
    if (p.opcional) detalhe.push("Opcional: dá para recusar.");

    return el("div.ordem-pendencia", { dataset: { situacao: p.situacao } }, [
      el("span.ordem-pendencia__nex", { texto: p.rotuloEtapa }),
      el("div.ordem-pendencia__corpo", {}, [
        el("span.ordem-pendencia__rotulo", { texto: p.rotulo }),
        p.aprendizado ? el("span.escolha-marcas", {}, [
          el("span.etiqueta", { texto: p.aprendizado.concessao.origem === "trilha" ? "Trilha" : "Classe" }),
          el("span.etiqueta", { texto: p.aprendizado.concessao.nomePoder }),
          p.aprendizado.concessao.fixo ? el("span.etiqueta", { texto: "automática" }) : null,
          p.aprendizado.concessao.destino === "grimorio" ? el("span.etiqueta.etiqueta--parcial", { texto: "grimório" }) : null,
        ]) : null,
        detalhe.length ? el("span.t-mini", { texto: detalhe.join(" ") }) : null,
      ]),
      aoResolver
        ? el("button.r-botao.r-botao--mini", {
            type: "button",
            class: p.situacao === "invalida" ? "" : "r-botao--principal",
            texto: p.verbo,
            "aria-label": p.verbo + ": " + p.rotulo + ", " + p.rotuloEtapa,
            onclick: function () { aoResolver(p); },
          })
        : null,
    ]);
  }

  /* =================================================================
     AQUISIÇÃO EXTRA (v9.16)
     -----------------------------------------------------------------
     O que veio fora das vagas normais. Mesma lista de poderes, mesmas
     opções internas, conferidas no personagem da etapa informada (ou no
     atual, se a etapa não é conhecida). O extra não fica válido só por
     ser extra: ignorar um requisito é uma exceção, com motivo.
     ================================================================= */

  function abrirExtra(opcoes) {
    var o = opcoes || {};
    var ordem = o.ordem;
    var R = global.RAMAOrdemRegras;
    var existente = o.ref ? ((ordem.extras || []).filter(function (x) { return x.ref === o.ref; })[0] || null) : null;
    var x = existente ? copiar(existente) : { ref: "x" + String(U.uuid()).replace(/[^A-Za-z0-9]/g, "").slice(0, 20), tipo: "poder", chave: o.chave && P.poder(o.chave) ? o.chave : "", opcoes: {}, procedencia: "", quando: null, depende: null, excecao: o.excecao || null };
    var corpo = el("div.pilha.escolha-corpo");
    var status = el("div.escolha-status", { "aria-live": "polite" });
    var t = R.trilho(ordem);
    var sessao = { ordem: ordem, vaga: null, contextoBase: o.contexto || {}, contexto: null, ctx: o.ctx || null, rituais: o.rituais || (o.contexto && o.contexto.rituais) || [],
      novos: {}, raiz: corpo, filtros: {}, entradaAtual: null, pintar: pintar, atualizarStatus: atualizarStatus };
    sessao.contexto = contextoComNovos(sessao);
    function vagaDaSessao() {
      return { id: "extra:" + x.ref + "@" + (x.quando ? x.quando.degrau : ""), tipo: "extra", rotulo: "Aquisição extra", rotuloEtapa: x.quando ? E.rotuloDoDegrau(x.quando.degrau, t.separado) : "etapa desconhecida", explicacao: "" };
    }
    var m = UI.modal({
      titulo: existente ? "Aquisição extra — " + (existente.nome || "editar") : "Nova aquisição extra",
      largo: true,
      conteudo: [corpo, status],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: existente ? "Salvar" : "Registrar extra", classe: "r-botao--principal", aoClicar: confirmar },
      ],
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    function pintar() {
      sessao.vaga = vagaDaSessao();
      U.trocar(corpo, desenhar());
      atualizarStatus();
    }

    function campo(id, rotulo, controle, ajuda) {
      return el("div.r-campo", {}, [el("label", { for: id, texto: rotulo }), ajuda ? el("p.t-mini", { texto: ajuda }) : null, controle]);
    }

    function desenhar() {
      var partes = [el("p", { texto: "Um benefício recebido fora das vagas normais: recompensa da campanha, treinamento especial, concessão do mestre, efeito permanente ou poder de item. Não ocupa vaga de progressão." })];
      partes.push(botoesDeEscolha([{ valor: "poder", rotulo: "Poder ou habilidade" }, { valor: "atributo", rotulo: "Atributo" }, { valor: "treino", rotulo: "Treino em perícia" }], x.tipo, function (v) {
        if (x.tipo === v) return;
        x.tipo = v; x.chave = ""; x.opcoes = {}; delete x.aprimora; delete x.nova; delete x.duvida; delete x.atributo; delete x.pericia;
        if (v === "atributo") { x.atributo = ""; x.valor = 1; }
        if (v === "treino") { x.pericia = ""; x.grau = "treinado"; }
        pintar();
      }));
      var etapas = [];
      for (var d = 1; d <= t.passos; d++) etapas.push(d);
      var selQ = el("select.r-selecao", { id: "extra-quando" }, [el("option", { value: "", texto: "Não sei quando (confere no personagem atual)" })].concat(etapas.map(function (n) {
        return el("option", { value: String(n), texto: E.rotuloDoDegrau(n, t.separado), selected: !!(x.quando && x.quando.degrau === n) });
      })));
      selQ.addEventListener("change", function () { x.quando = selQ.value ? { degrau: Number(selQ.value) } : null; pintar(); });
      if (x.tipo === "poder") {
        var e = x.chave ? P.poder(x.chave) : null;
        sessao.entradaAtual = e;
        var candidatosX = E.candidatosExtra(ordem, x.ref, sessao.contexto, x.quando);
        partes.push(seletorDePoder(sessao, "raiz", candidatosX, x.chave, function (k) {
          if (x.chave === k) return;
          x.chave = k; x.opcoes = {}; delete x.aprimora; delete x.nova; delete x.duvida;
          pintar();
        }));
        if (e) partes.push(painelDeRepeticao(sessao, candidatosX.filter(function (c) { return c.entrada.chave === x.chave; })[0], x));
        if (e && e.opcoes.length && !x.aprimora) {
          partes.push(el("div.escolha-aninhada", {}, [el("p.t-secao", { texto: "Opções de " + e.nome }), painelDeOpcoes(sessao, e.opcoes, x.opcoes, "raiz", 0)]));
        }
      } else if (x.tipo === "atributo") {
        partes.push(botoesDeEscolha(C.ATRIBUTOS.map(function (a) { return { valor: a.chave, rotulo: a.nome }; }), x.atributo, function (v) { x.atributo = v; pintar(); }));
        var valorA = el("input.r-entrada", { type: "number", id: "extra-valor", min: "-5", max: "5", step: "1", value: String(x.valor || 1) });
        valorA.addEventListener("change", function () { x.valor = Math.max(-5, Math.min(5, parseInt(valorA.value, 10) || 1)); atualizarStatus(); });
        partes.push(campo("extra-valor", "Quanto muda", valorA));
      } else {
        partes.push(botoesDeEscolha(C.PERICIAS.map(function (pe) { return { valor: pe.chave, rotulo: pe.nome }; }), x.pericia, function (v) { x.pericia = v; pintar(); }));
        partes.push(botoesDeEscolha([{ valor: "treinado", rotulo: "Treinado" }, { valor: "veterano", rotulo: "Veterano" }, { valor: "expert", rotulo: "Expert" }], x.grau, function (v) { x.grau = v; pintar(); }));
      }
      var just = el("input.r-entrada", { type: "text", id: "extra-proc", maxlength: "200", value: x.procedencia || "", placeholder: "Ex.: recompensa da missão 3; treinamento com a Ordem" });
      just.addEventListener("input", function () { x.procedencia = just.value; });
      partes.push(campo("extra-proc", "Procedência ou justificativa", just));
      partes.push(campo("extra-quando", "Quando foi adquirido", selQ, "Os requisitos são conferidos no personagem daquela etapa."));
      var itens = (o.contexto && o.contexto.inventario && o.contexto.inventario.itens) || [];
      var dep = x.depende || {};
      var selD = el("select.r-selecao", { id: "extra-dep" }, [el("option", { value: "", texto: "Não depende de nada" })]
        .concat(itens.map(function (i) { return el("option", { value: "item:" + i.id, texto: "Item: " + i.nome, selected: dep.tipo === "item" && dep.item === i.id }); }))
        .concat([el("option", { value: "condicao", texto: "Uma condição (descrever)", selected: dep.tipo === "condicao" })]));
      selD.addEventListener("change", function () {
        if (!selD.value) x.depende = null;
        else if (selD.value === "condicao") x.depende = { tipo: "condicao", texto: dep.texto || "", ativa: true };
        else x.depende = { tipo: "item", item: selD.value.slice(5), emUso: true };
        pintar();
      });
      partes.push(campo("extra-dep", "Depende de", selD));
      if (dep.tipo === "item") {
        var uso = el("input", { type: "checkbox", id: "extra-uso", checked: dep.emUso !== false });
        uso.addEventListener("change", function () { x.depende.emUso = uso.checked; atualizarStatus(); });
        partes.push(el("label.ordem-caixa", { for: "extra-uso" }, [uso, el("span", { texto: " Só enquanto o item estiver em uso" })]));
      }
      if (dep.tipo === "condicao") {
        var txC = el("input.r-entrada", { type: "text", id: "extra-cond", maxlength: "200", value: dep.texto || "" });
        txC.addEventListener("input", function () { x.depende.texto = txC.value; atualizarStatus(); });
        var atv = el("input", { type: "checkbox", id: "extra-ativa", checked: dep.ativa !== false });
        atv.addEventListener("change", function () { x.depende.ativa = atv.checked; atualizarStatus(); });
        partes.push(campo("extra-cond", "Condição", txC), el("label.ordem-caixa", { for: "extra-ativa" }, [atv, el("span", { texto: " A condição vale agora" })]));
      }
      return partes;
    }

    /* Fora dos requisitos, o extra vale como exceção da mesa. O motivo é
       opcional; uma exceção que já existia continua, mesmo se agora os
       requisitos são cumpridos. */
    var motivo = el("input.r-entrada", { type: "text", id: "extra-excm", maxlength: "300", value: x.excecao ? x.excecao.motivo : "", placeholder: "O que a mesa combinou" });
    var campoDaExcecao = campo("extra-excm", "Motivo da exceção (opcional)", motivo);
    function excecaoDoExtra() { return { motivo: U.aparar(motivo.value, 300) || "Aceito pela mesa sem cumprir os requisitos" }; }
    function semExcecao() { var b = brutoDoExtra(); b.excecao = null; return b; }
    function brutoDoExtra() {
      var bruto = copiar(x);
      if (bruto.depende && bruto.depende.tipo === "condicao" && !U.aparar(bruto.depende.texto || "")) bruto.depende = null;
      return bruto;
    }
    /* { sim, pronto, excecao }: excecao = as regras que ele contraria. */
    function situacaoDoExtra() {
      var sim = E.simularExtra(ordem, semExcecao(), sessao.contexto);
      var a = sim.avaliacao;
      if (a && a.completo && a.valido) return { sim: sim, pronto: true, excecao: null };
      var fora = a && a.completo ? E.divergenciasAceitaveis(a) : null;
      if (!fora) return { sim: sim, pronto: false, excecao: null };
      var b = brutoDoExtra();
      b.excecao = excecaoDoExtra();
      var aceito = E.simularExtra(ordem, b, sessao.contexto);
      return aceito.avaliacao && aceito.avaliacao.valido ? { sim: aceito, pronto: true, excecao: fora } : { sim: sim, pronto: false, excecao: null };
    }

    function atualizarStatus() {
      var res = situacaoDoExtra();
      var sim = res.sim;
      var a = sim.avaliacao;
      var linhas = [];
      var pronto = res.pronto;
      botao.textContent = res.excecao ? (existente ? "Salvar mesmo assim" : "Registrar mesmo assim") : (existente ? "Salvar" : "Registrar extra");
      if (res.excecao) linhas.push(el("div.revisao-fora", {}, [
        el("strong.t-mini.t-aviso", { texto: "Fora das regras" }),
        el("p.t-mini", { texto: res.excecao.join(" ") + " Vale mesmo assim se você confirmar." }),
        campoDaExcecao,
      ]));
      if (a && !res.excecao && a.faltam.length) linhas.push(el("p.t-mini.t-aviso", { texto: "Falta: " + a.faltam.join("; ") + "." }));
      if (a && !res.excecao && a.motivos.length) linhas.push(el("p.t-mini.t-erro", { texto: a.motivos.join(" ") }));
      if (a && a.suspenso) linhas.push(el("p.t-mini.t-aviso", { texto: a.dependencia + " Fica registrado, sem efeito, até voltar a valer." }));
      if (pronto) linhas.push(el("p.t-mini", { texto: "Pronto: " + (sim.extra ? sim.extra.nome : "") + " — " + (a.etapa && a.etapa.conhecida ? a.etapa.rotulo : "etapa desconhecida") + "." }));
      botao.disabled = !pronto;
      U.trocar(status, linhas);
    }

    function confirmar(fechar) {
      var res = situacaoDoExtra();
      if (!res.pronto) { atualizarStatus(); return; }
      var bruto = brutoDoExtra();
      bruto.procedencia = U.aparar(bruto.procedencia || "", 200);
      if (res.excecao) bruto.excecao = excecaoDoExtra();
      var gravado = E.gravarExtra(ordem, bruto);
      if (!gravado) return;
      fechar();
      if (o.aoGravar) o.aoGravar(gravado);
    }

    pintar();
    return m;
  }

  global.RAMAOrdemEscolhas = {
    seletorDeLivro: seletorDeLivro,
    focarFiltroDeLivro: focarFiltroDeLivro,
    escolhaForaDaLista: escolhaForaDaLista,
    abrirExtra: abrirExtra,
    abrir: abrir,
    abrirAfinidade: abrirAfinidade,
    abrirRituais: abrirRituais,
    cartaoDePendencia: cartaoDePendencia,
    etiquetaAutomacao: etiquetaAutomacao,
    rotuloTipoPoder: rotuloTipoPoder,
  };
})(window);
