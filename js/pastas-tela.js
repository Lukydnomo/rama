/* =====================================================================
   R.A.M.A. — pastas-tela.js
   A interface das pastas de Personagens: faixa (Abas), grade (Ícones),
   lateral, painel da pasta aberta, estante de sistemas, arraste, escolha
   por lista e os diálogos de criar, renomear e excluir. (A biblioteca de
   Homebrew tem subpastas e a tela dela: js/homebrew-biblioteca.js.)

   A CONTA (o que aparece em cada seleção) é de personagens-organizacao.js.
   O QUE se organiza é da página: ela diz os registros, a pasta de cada um,
   os textos, a miniatura, os filtros e a lista de resultados. Este arquivo
   não sabe o que é um personagem.

     var P = RAMAPastasTela.criar({
       O, painel(), registros(), pastas(), definirPastas(lista),
       organizacao(), estado, ocupados,
       pastaDe(r), porNaPasta(r, id),
       chaveDesktop, preferencia,        // onde fica a escolha de exibição
       atributo, seletorLista,           // data-<atributo> do registro; a lista
       emUso(),                          // a lista na tela é a que tem pastas?
       desenhar(), carregar(),
       cabecalhos(), aviso(), busca(), filtros(m), lista(filhos),
       resultado(m, verTodos), nenhum(), miniatura(r),
       sistemas(), sistemaAberto(), escolherSistema(id),
       filtrandoSistemas(), aoEscolherPasta(id), emFila(), procurando(),
       reconferir(),                     // relê registros e pastas, sem desenhar
       api: { criar(nome, operacaoId), renomear, excluir, mover }, textos,
       superficie,                       // opcional: quem desenha o modo
                                         // Ícones no lugar da grade daqui
                                         // (js/personagens-icones.js)
     });
     P.desenhar(m);                      // m = O.montar(...)
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  /* Ícones é coisa de celular; no computador, Abas ou Pastas laterais. */
  var ESTREITO = "(max-width: 760px)";
  var MAX_PREVIA = 4;
  function celular() { return !!(global.matchMedia && global.matchMedia(ESTREITO).matches); }
  function arrastando() { return !!(global.RAMAArrastar && global.RAMAArrastar.arrastando()); }

  function criar(c) {
    var O = c.O, T = c.textos, estado = c.estado, ocupados = c.ocupados;
    var arrasteLigado = false;
    /* A pasta aberta no modo Ícones: { chave, modal, corpo, acoes, resumo,
       foco } ou null. */
    var expansao = null;
    /* A pasta que estava aberta no painel quando a tela deixou de ser a do
       celular (o aparelho girou): volta a abrir se ela voltar. */
    var expansaoAoGirar = "";
    /* A rolagem lateral da estante e da fila de pastas entre um desenho e
       outro, e se a pessoa pediu todas as pastas. */
    var rolagens = {};
    var todasAsPastas = false;
    /* Quanto a página cresceu ao mostrar todas as pastas num arraste. */
    var alturaDoArraste = 0;
    var avisouPreferenciaLocal = false;
    /* A exibição do último desenho: a sessão pode confirmar a preferência
       antes da listagem. */
    var exibicaoDesenhada = null;
    var celularDesenhado = null;
    /* Sem preferencias.js, a escolha vale só nesta tela. */
    var exibicaoLocal = "abas";
    var exibicaoDesktopLocal = lerExibicaoDesktop();
    /* O que a troca de pasta na lateral leva de um desenho ao outro. */
    var rolagemLateral = 0;
    var indicadorLateral = null;
    var animarTrocaDePasta = false;
    var rolagemDuranteArraste = null;

    function ocupada(id) { return !!ocupados["pasta:" + id]; }
    function disponivel() { return !!c.organizacao().disponivel; }
    function pastasDisp() { return disponivel() ? c.pastas() : []; }
    function painel() { return c.painel(); }

    function pastaPorId(id) {
      return c.pastas().filter(function (p) { return p.id === id; })[0] || null;
    }
    function registroPorId(id) {
      return c.registros().filter(function (r) { return r.id === id; })[0] || null;
    }
    function ordenarPastas() {
      c.pastas().sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), "pt-BR", { sensitivity: "base" }); });
    }
    function nomeDoLugar(pastaId) {
      if (!pastaId) return "Sem pasta";
      var p = pastaPorId(pastaId);
      return p ? p.nome : "pasta";
    }
    function nomeDaSelecao(pastaId) {
      if (pastaId === O.TODOS) return T.todos;
      if (pastaId === O.SEM_PASTA) return "Sem pasta";
      return nomeDoLugar(pastaId);
    }

    /* Com um atalho de sistema que manda na seleção (Personagens), nenhuma
       pasta está escolhida. */
    function escolhida(m, id) { return m.pasta === id && !estado.porSistema; }

    function textoDeContagem(n, total, filtrando) { return filtrando ? n + " de " + total : String(total); }
    function rotuloDeContagem(n, total, filtrando) { return filtrando ? T.filtrados(n, total) : T.quantos(total); }

    /* =================================================================
       DESENHO
       ================================================================= */

    function trocar(nos) { U.trocar(painel(), nos); }

    function desenhar(m) {
      /* O foco volta ao mesmo controle depois de redesenhar: digitar na
         busca, trocar o sistema ou abrir uma pasta não perde o lugar. */
      var ativo = document.activeElement;
      var foco = ativo && painel().contains(ativo) && ativo.dataset ? ativo.dataset.foco : "";
      var cursor = null;
      try { cursor = foco && ativo.selectionStart !== undefined ? ativo.selectionStart : null; } catch (e) { cursor = null; }

      if (c.superficie && !naSuperficie()) c.superficie.sair();
      var animar = animarTrocaDePasta && !modoLateral();
      var icones = modoIcones();
      exibicaoDesenhada = exibicaoEfetiva();
      celularDesenhado = celular();
      if (modoLateral()) { painel().classList.remove("painel-celular"); desenharLateral(m, foco, cursor); return; }
      rolagemLateral = 0;
      indicadorLateral = null;
      animarTrocaDePasta = false;
      if (celularDesenhado) desenharNoCelular(m, icones);
      else {
        painel().classList.remove("painel-celular");
        trocar(c.cabecalhos().concat([
          temAlgo() ? barraDePastas(m) : null,
          c.aviso(),
          m.pasta !== O.TODOS && m.pasta !== O.SEM_PASTA ? pastaAberta(m) : null,
          temAlgo() ? c.filtros(m) : null,
          c.lista([c.resultado(m)]),
        ]));
      }
      restaurarFoco(foco, cursor);
      if (naSuperficie()) c.superficie.depoisDeDesenhar();
      atualizarExpansao();
      if (animar && celularDesenhado) entradaDaLista(painel().querySelector(c.seletorLista));
    }

    function naSuperficie() { return !!(c.superficie && c.superficie.ativa()); }

    function temAlgo() { return !!(c.registros().length || (c.organizacao().suportada !== false && c.pastas().length)); }

    /* A página no celular: busca, estante de sistemas, pastas e conteúdo. */
    function desenharNoCelular(m, icones) {
      rolagens = medirRolagens();
      painel().classList.add("painel-celular");
      if (naSuperficie()) {
        trocar(c.superficie.tela(m, { estante: temAlgo() ? estanteDeSistemas() : null, exibicao: controleDeExibicao() }));
        aplicarRolagens();
        return;
      }
      trocar(c.cabecalhos().concat([
        c.registros().length ? c.busca() : null,
        temAlgo() ? estanteDeSistemas() : null,
        temAlgo() ? pastasNoCelular(m, icones) : null,
        c.aviso(),
        c.abertoNoCelular && c.abertoNoCelular(m) ||
          (!icones && m.pasta !== O.TODOS && m.pasta !== O.SEM_PASTA ? pastaAberta(m) : null),
        c.registros().length ? c.filtros(m) : null,
        c.lista([icones ? resultadoEmIcones(m) : c.resultado(m)]),
      ]));
      aplicarRolagens();
    }

    /* As faixas que rolam de lado ([data-rolagem]) não voltam ao começo
       quando a página se redesenha. */
    function medirRolagens() {
      var r = Object.assign({}, rolagens);
      U.$$("[data-rolagem]", painel()).forEach(function (x) { r[x.dataset.rolagem] = x.scrollLeft; });
      return r;
    }

    function aplicarRolagens() {
      U.$$("[data-rolagem]", painel()).forEach(function (x) {
        x.scrollLeft = rolagens[x.dataset.rolagem] || 0;
        /* O escolhido fica à vista, com um pedaço do vizinho. */
        var ativo = x.querySelector('[aria-current="true"], [aria-pressed="true"]');
        if (!ativo) return;
        var cx = x.getBoundingClientRect(), a = ativo.getBoundingClientRect(), folga = 28;
        if (a.left < cx.left) x.scrollLeft -= cx.left - a.left + folga;
        else if (a.right > cx.right) x.scrollLeft += a.right - cx.right + folga;
      });
    }

    function restaurarFoco(foco, cursor) {
      if (!foco) return;
      var novo = painel().querySelector('[data-foco="' + foco + '"]');
      if (!novo || novo === document.activeElement) return;
      novo.focus({ preventScroll: true });
      if (cursor !== null) { try { novo.setSelectionRange(cursor, cursor); } catch (e) { /* não é texto */ } }
    }

    /* =================================================================
       ABAS
       ================================================================= */

    /* As pastas: Todos, Sem pasta e as da conta. Sem pasta e as pastas são
       também destinos de arraste (data-arrastar-pasta). */
    function barraDePastas(m) {
      if (!disponivel()) return null;
      var n = m.contagens, f = T.contagemFiltradaNasAbas ? m.filtradas : null;

      function botao(id, nome, total, passam, alvo) {
        var o = ocupada(id);
        return el("button.pasta", {
          type: "button",
          "aria-pressed": String(escolhida(m, id)),
          "aria-label": nome + ", " + rotuloDeContagem(passam, total, !!f) + (o ? ", ocupada" : ""),
          dataset: Object.assign({ foco: "pasta-" + id, pasta: id }, alvo ? { arrastarPasta: id } : {}),
          class: o ? "pasta--ocupada" : "",
          onclick: function () { abrirPasta(id); },
        }, [
          el("span.pasta__nome", { texto: nome }),
          el("span.pasta__n", { texto: textoDeContagem(passam, total, !!f) }),
        ]);
      }
      function daConta(p) { return botao(p.id, p.nome, n.porPasta[p.id] || 0, f && f.porPasta[p.id], true); }

      var d = pastasAVista(6);
      return el("nav.pastas", { "aria-label": "Pastas" }, [
        el("div.pastas__lista", { dataset: celular() ? { rolagem: "pastas" } : {} }, [
          botao(O.TODOS, T.todos, n.todos, f && f.todos, false),
          botao(O.SEM_PASTA, "Sem pasta", n.semPasta, f && f.semPasta, true),
        ].concat(d.visiveis.map(daConta)).concat(d.escondidas.map(function (p) {
          var b = daConta(p);
          b.classList.add("pasta--dobrada");
          return b;
        })).concat([
          botaoDeDobra(d, "pasta pasta--mais"),
          el("button.pasta.pasta--nova", {
            type: "button", texto: "+ Nova pasta", dataset: { foco: "nova-pasta" },
            onclick: function () { novaPasta(); },
          }),
        ])),
        c.registros().length && c.pastas().length ? ajudaDeMover() : null,
      ]);
    }

    /* Como mover fica à mão sem ocupar uma linha fixa entre as pastas e a
       busca: um <details> abre com clique, toque ou teclado. */
    function ajudaDeMover() {
      return el("details.r-ajuda-recolhida.pastas__ajuda", {}, [
        el("summary.t-mini", { texto: "Como mover para uma pasta" }),
        el("p.t-mini", { texto: T.comoMover }),
      ]);
    }

    function abrirPasta(id) {
      if (c.aoEscolherPasta) c.aoEscolherPasta(id);
      estado.pasta = id;
      c.desenhar();
    }

    /* O cabeçalho da pasta aberta: nome, quantos e as ações dela. */
    function pastaAberta(m) {
      var p = pastaPorId(m.pasta);
      if (!p) return null;
      return el("div.pasta-aberta", {}, [
        el("div.pasta-aberta__titulo", {}, [
          el("span.r-rotulo", { texto: "Pasta" }),
          el("h2.t-secao", { texto: p.nome }),
          el("span.t-mini", { texto: T.contagemFiltradaNasAbas
            ? rotuloDeContagem(m.visiveis.length, m.base.length, m.filtrando) : T.quantos(m.contagens.porPasta[p.id] || 0) }),
        ]),
        el("div.faixa", {}, acoesDaPasta(p)),
      ]);
    }

    function acoesDaPasta(p) {
      var o = ocupada(p.id);
      return [
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Renomear", disabled: o, dataset: { foco: "renomear-pasta" },
          onclick: function () { renomearPasta(p); },
        }),
        el("button.r-botao.r-botao--mini.r-botao--perigo", {
          type: "button", texto: o ? "Excluindo…" : "Excluir pasta", disabled: o, dataset: { foco: "excluir-pasta" },
          onclick: function () { excluirPasta(p); },
        }),
      ];
    }

    /* =================================================================
       EXIBIÇÃO — ABAS, ÍCONES OU PASTAS LATERAIS
       ================================================================= */

    function exibicao() {
      var P = global.RAMAPreferencias;
      return P ? P.valor(c.preferencia) : exibicaoLocal;
    }

    /* Ícones é do celular: a escolha só aparece na tela estreita, e no
       desktop vale a escolha do desktop mesmo com "Ícones" salvo na conta. */
    function exibicaoEfetiva() { return celular() ? exibicao() : exibicaoDesktopLocal; }
    function modoIcones() { return c.organizacao().suportada && exibicaoEfetiva() === "icones"; }
    /* Pastas laterais precisam de pastas: sem organização disponível, a
       lista simples das abas continua valendo. */
    function modoLateral() { return disponivel() && exibicaoEfetiva() === "lateral"; }

    function lerExibicaoDesktop() {
      try { return global.localStorage && global.localStorage.getItem(c.chaveDesktop) === "lateral" ? "lateral" : "abas"; }
      catch (e) { return "abas"; }
    }

    function trocarExibicaoDesktop(valor) {
      exibicaoDesktopLocal = valor === "lateral" ? "lateral" : "abas";
      if (c.aoTrocarDesktop) c.aoTrocarDesktop(exibicaoDesktopLocal);
      try { if (global.localStorage) global.localStorage.setItem(c.chaveDesktop, exibicaoDesktopLocal); }
      catch (e) { /* sem armazenamento: vale até recarregar */ }
      if (exibicaoEfetiva() !== exibicaoDesenhada) rearranjarExibicao(c.desenhar);
    }

    /* v9.18.9: trocar a exibição é a mesma página em outro arranjo — as
       pastas, os registros e os filtros deslizam do lugar antigo para o
       novo, e a pílula do seletor corre. No Legacy e com movimento
       reduzido, troca na hora. */
    var ARRANJO = "[data-pasta], [data-grupo-sistema], [data-" + c.atributo + "], [data-foco='nova-pasta'], .r-busca, .filtro-sistema, .filtros--personagens > label.r-marca, .exibicao";
    function chaveDoArranjo(x) {
      var d = x.dataset || {};
      if (d.pasta) return "pasta:" + d.pasta;
      if (d.grupoSistema) return "sistema:" + d.grupoSistema;
      if (d[c.atributo]) return "p:" + d[c.atributo];
      if (d.foco === "nova-pasta") return "nova-pasta";
      if (x.classList.contains("r-busca")) return "busca";
      if (x.classList.contains("filtro-sistema")) return "filtro-sistema";
      if (x.classList.contains("r-marca")) return "agrupar";
      if (x.classList.contains("exibicao")) return "exibicao";
      return null;
    }
    function rearranjarExibicao(mudar) {
      var M = global.RAMAMovimento;
      if (!M || !M.rearranjar || !painel()) { mudar(); return; }
      M.rearranjar(painel(), mudar, { seletor: ARRANJO, chave: chaveDoArranjo, pilula: ".exibicao__opcao[aria-pressed='true']" });
    }

    function mudouDeExibicao() { return exibicaoEfetiva() !== exibicaoDesenhada; }

    function ouvirTela() {
      if (!global.matchMedia) return;
      var mq = global.matchMedia(ESTREITO);
      var aoTrocar = function () {
        if (exibicaoEfetiva() !== "icones") {
          if (expansao) expansaoAoGirar = expansao.chave;
          fecharExpansao(true);
        }
        /* O seletor do cabeçalho também depende do lado do limite. */
        if (c.emUso() && (mudouDeExibicao() || celular() !== celularDesenhado)) c.desenhar();
        if (c.emUso() && modoIcones() && expansaoAoGirar) {
          var chave = expansaoAoGirar;
          expansaoAoGirar = "";
          if (estado.pasta === chave) abrirExpansao(chave, null);
        }
      };
      if (mq.addEventListener) mq.addEventListener("change", aoTrocar);
      else if (mq.addListener) mq.addListener(aoTrocar);
      /* Outra aba trocou a escolha do desktop. */
      global.addEventListener("storage", function (ev) {
        if (ev.key !== c.chaveDesktop) return;
        exibicaoDesktopLocal = lerExibicaoDesktop();
        if (c.emUso() && mudouDeExibicao()) c.desenhar();
      });
      global.addEventListener("resize", medirTopo);
      /* A fonte pixel muda a altura do cabeçalho quando chega. */
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { medirTopo(); posicionarIndicadorLateral(false); });
    }

    function ouvirPreferencias() {
      var P = global.RAMAPreferencias;
      if (!P) return;
      P.aoMudar(function (info) {
        if (info.chave !== c.preferencia) return;
        if (info.estado === "local" && !avisouPreferenciaLocal) {
          avisouPreferenciaLocal = true;
          UI.avisoAtencao("A exibição ficou guardada só neste aparelho: o servidor ainda não grava essa preferência. Atualize o Apps Script (Codigo.gs) para ela valer na conta.");
        } else if (info.estado === "erro") {
          UI.avisoErro("Não foi possível salvar a exibição na conta. Ela vale nesta tela até recarregar.");
        }
        /* Só redesenha quando a exibição mudou de fato (outra aba, a
           sessão confirmando outro valor): o resto é estado do salvamento. */
        if (info.valor !== "icones") fecharExpansao(true);
        if (c.emUso() && mudouDeExibicao()) c.desenhar();
      });
    }

    /* O seletor segmentado, o mesmo no celular (Abas | Ícones) e no
       desktop (Abas | Pastas laterais). */
    function seletorDeExibicao(o) {
      function opcao(op) {
        return el("button.exibicao__opcao", {
          type: "button",
          "aria-pressed": String(o.atual === op.valor),
          dataset: { foco: "exibicao-" + op.valor },
          onclick: function () { if (o.ler() !== op.valor) o.trocar(op.valor); },
        }, [UI.simbolo(op.simbolo, 14), el("span", { texto: op.rotulo })]);
      }
      return el("div.exibicao", { role: "group", "aria-labelledby": o.id, class: o.classe || "" }, [
        el("span.r-rotulo", { id: o.id, texto: "Exibição" }),
        el("div.exibicao__opcoes", {}, o.opcoes.map(opcao)),
      ]);
    }

    function controleDeExibicao() {
      return seletorDeExibicao({
        id: "rotulo-exibicao", atual: exibicao(), ler: exibicao, trocar: trocarExibicao,
        opcoes: [{ valor: "abas", rotulo: "Abas", simbolo: "abas" }, { valor: "icones", rotulo: "Ícones", simbolo: "grade" }],
      });
    }

    function controleDeExibicaoDesktop() {
      return seletorDeExibicao({
        id: "rotulo-exibicao-desktop", classe: "exibicao--desktop",
        atual: exibicaoDesktopLocal, ler: function () { return exibicaoDesktopLocal; }, trocar: trocarExibicaoDesktop,
        opcoes: [{ valor: "abas", rotulo: "Abas", simbolo: "abas" }, { valor: "lateral", rotulo: "Pastas laterais", simbolo: "lateral" }],
      });
    }

    /* A troca é imediata: pasta, busca e filtros ficam. */
    function trocarExibicao(valor) {
      /* Tudo dentro do rearranjo: salvar a preferência pode redesenhar na
         hora (o aviso de mudança da preferência). */
      rearranjarExibicao(function () {
        if (valor !== "icones") fecharExpansao(true);
        /* A tela inicial abre inteira, e não na pasta das Abas. */
        else if (c.superficie) estado.pasta = O.TODOS;
        if (global.RAMAPreferencias) global.RAMAPreferencias.salvar(c.preferencia, valor);
        else exibicaoLocal = valor;
        if (mudouDeExibicao()) c.desenhar();
      });
    }

    /* O esqueleto do Modern20 acompanha a exibição escolhida. */
    function esqueletoDaLista(extra) {
      var modo = exibicaoEfetiva();
      if (modo === "icones") return { forma: "icones", tamanho: "medio" };
      return Object.assign({ forma: "lista", filtros: true, etiquetas: 1, tamanho: "medio" }, modo === "lateral" ? { lateral: 8 } : { faixa: 6 }, extra || {});
    }

    /* =================================================================
       ÍCONES
       ================================================================= */

    /* As pastas no celular: o título, com a escolha de exibição, e a faixa
       das Abas ou a grade dos Ícones. Com um sistema aberto ou uma busca,
       uma fila só (a lista é o assunto). */
    function pastasNoCelular(m, icones) {
      if (!disponivel()) return null;
      return el("section.pastas-celular", {
        class: (c.emFila() ? "pastas-celular--fila" : "") + (todasAsPastas ? " pastas-celular--todas" : ""),
        "aria-labelledby": "pastas-titulo",
      }, [
        el("div.secao-celular__cab", {}, [
          el("h2.secao-celular__titulo", { id: "pastas-titulo", texto: "Pastas" }),
          controleDeExibicao(),
        ]),
        icones ? gradeDePastas(m) : barraDePastas(m),
      ]);
    }

    /* As que ficam à vista na grade ou na faixa. As dobradas continuam no
       lugar, escondidas: um arraste as mostra (abrirPastasParaArraste). */
    function pastasAVista(limite) {
      return celular() ? O.dobrar(c.pastas(), estado.pasta, limite, 3) : { visiveis: c.pastas(), escondidas: [] };
    }

    function botaoDeDobra(d, classe) {
      if (!d.escondidas.length) return null;
      return el("button", {
        type: "button", class: classe, dataset: { foco: "todas-as-pastas" }, "aria-expanded": String(todasAsPastas),
        texto: todasAsPastas ? "Mostrar menos" : "Mais " + d.escondidas.length + " pastas",
        onclick: function () { todasAsPastas = !todasAsPastas; c.desenhar(); },
      });
    }

    /* A grade: Todos, as pastas da conta e Nova pasta. "Sem pasta" não vira
       ícone: o que está fora de pasta fica na lista da página. */
    function gradeDePastas(m) {
      var n = m.contagens;
      var f = m.filtradas;
      function icone(id, nome, total, filtrado, alvo) {
        return iconeDePasta({
          chave: id, nome: nome, lista: O.daSelecao(m.passam, id), total: total, filtrado: f ? filtrado : null,
          selecionada: escolhida(m, id), alvo: alvo ? id : null,
          ocupada: ocupada(id),
          aoAbrir: function (botao) { abrirPastaEmIcone(id, botao); },
        });
      }
      function daConta(p) { return icone(p.id, p.nome, n.porPasta[p.id] || 0, f && f.porPasta[p.id], true); }
      var d = pastasAVista(18);
      var itens = [el("li", {}, [icone(O.TODOS, T.todos, n.todos, f && f.todos, false)])]
        .concat(d.visiveis.map(function (p) { return el("li", {}, [daConta(p)]); }))
        .concat(d.escondidas.map(function (p) { return el("li.pasta--dobrada", {}, [daConta(p)]); }))
        .concat([el("li", {}, [
          el("button.pasta-icone.pasta-icone--nova", {
            type: "button", dataset: { foco: "nova-pasta" },
            onclick: function () { novaPasta(); },
          }, [
            el("span.pasta-icone__caixa", { "aria-hidden": "true" }, [UI.simbolo("mais", 22), el("span.pasta-icone__marca")]),
            el("span.pasta-icone__nome", { texto: "Nova pasta" }),
          ]),
        ])]);
      return el("div.pastas-icones", {}, [
        el("ul.grade-pastas", { dataset: { rolagem: "pastas" } }, itens),
        botaoDeDobra(d, "r-botao r-botao--mini r-botao--fantasma pastas-icones__mais"),
        c.registros().length && c.pastas().length ? ajudaDeMover() : null,
      ]);
    }

    /* O ícone de uma pasta: a pasta, com as miniaturas dos primeiros de
       dentro — de uma a quatro, no tamanho que couber — e a contagem no
       canto. Todos não é pasta: é a pilha do arquivo inteiro. */
    function iconeDePasta(o) {
      var minis = O.previa(o.lista, MAX_PREVIA).itens.map(c.miniatura);
      var filtrando = o.filtrado !== null && o.filtrado !== undefined;
      var n = filtrando ? o.filtrado : o.total;
      var todos = o.chave === O.TODOS;
      var rotulo = (todos ? "" : "Pasta ") + o.nome + ", " + (o.total ? rotuloDeContagem(n, o.total, filtrando) : "vazia") +
        (o.selecionada ? ", escolhida" : "") + (o.ocupada ? ", sendo alterada" : "") + ". Abrir.";
      var botao = el("button.pasta-icone", {
        type: "button",
        title: o.nome,
        "aria-label": rotulo,
        "aria-haspopup": "dialog",
        "aria-current": o.selecionada ? "true" : null,
        class: [todos ? "pasta-icone--todos" : "", !o.total ? "pasta-icone--vazia" : !n ? "pasta-icone--sem-achado" : "",
          filtrando && o.total ? "pasta-icone--filtrada" : "", o.ocupada ? "pasta-icone--ocupada" : ""].join(" ").trim(),
        dataset: Object.assign({ foco: "pasta-" + o.chave, pasta: o.chave },
          o.alvo ? { arrastarPasta: o.alvo, arrastarPastaInteira: "1" } : {}),
      }, [
        el("span.pasta-icone__caixa", { "aria-hidden": "true" }, [
          minis.length ? el("span.pasta-icone__minis", { class: "pasta-icone__minis--" + minis.length }, minis) : el("span.pasta-icone__marca"),
          el("span.pasta-icone__n", { texto: textoDeContagem(n, o.total, filtrando) }),
        ]),
        el("span.pasta-icone__nome", { "aria-hidden": "true", texto: o.nome }),
      ]);
      botao.addEventListener("click", function () {
        /* O clique que o navegador manda no fim de um arraste não abre. */
        if (arrastando()) return;
        o.aoAbrir(botao);
      });
      return botao;
    }

    /* Enquanto algo é arrastado no celular, todas as pastas ficam à mostra:
       a fila e as dobradas se abrem, e a página compensa a altura para o
       que está sob o dedo não sair do lugar. (Do painel de uma pasta não
       precisa: ele sai da frente e nada mais se move.) */
    function abrirPastasParaArraste(abrir) {
      var raiz = document.documentElement;
      var s = painel() && painel().querySelector(".pastas-celular");
      if (abrir) {
        if (!s || !(s.classList.contains("pastas-celular--fila") || s.querySelector(".pasta--dobrada"))) return;
        var antes = s.offsetHeight;
        raiz.style.overflowAnchor = "none";
        s.classList.add("pastas-celular--arraste");
        alturaDoArraste = expansao ? 0 : s.offsetHeight - antes;
        if (alturaDoArraste) global.scrollBy(0, alturaDoArraste);
        return;
      }
      if (s) s.classList.remove("pastas-celular--arraste");
      if (alturaDoArraste) global.scrollBy(0, -alturaDoArraste);
      alturaDoArraste = 0;
      raiz.style.overflowAnchor = "";
    }

    /* Abaixo da grade: os achados, de qualquer pasta (busca, e os filtros
       que a página decidir); ou, sem nada procurado, o que está fora de
       pasta. */
    function resultadoEmIcones(m) {
      if (m.vazio === "nenhum") return c.nenhum();
      if (estado.porSistema) return c.resultado(m);
      if (c.procurando()) return achados();
      return soltos();
    }

    function achados() {
      var ma = O.montar(c.registros(), pastasDisp(), Object.assign({}, estado, { pasta: O.TODOS, agrupar: false }));
      return el("section.soltos", { "aria-labelledby": "soltos-titulo" }, [
        el("h2.soltos__titulo", { id: "soltos-titulo" }, [
          el("span", { texto: T.encontrados }),
          el("span.t-mini", { texto: T.achados(ma.visiveis.length, ma.base.length) }),
        ]),
        c.resultado(ma),
      ]);
    }

    /* O que está fora de pasta, na página e em lista: a mesma seleção "Sem
       pasta" das abas. O título recebe arraste (retirar da pasta). */
    function soltos() {
      var ms = O.montar(c.registros(), pastasDisp(), Object.assign({}, estado, { pasta: O.SEM_PASTA, agrupar: false }));
      var corpo;
      if (ms.vazio === "sem-pasta") corpo = el("p.t-mini.pastas__selecao", { texto: T.todosEmPastas });
      else corpo = c.resultado(ms, function () { abrirPastaEmIcone(O.TODOS, null); });
      if (!disponivel()) return el("section.soltos", { "aria-label": T.secao }, [corpo]);
      return el("section.soltos", { "aria-labelledby": "soltos-titulo" }, [
        el("h2.soltos__titulo", {
          id: "soltos-titulo",
          dataset: { pasta: O.SEM_PASTA, arrastarPasta: O.SEM_PASTA },
        }, [
          el("span", { texto: "Sem pasta" }),
          el("span.t-mini", { texto: rotuloDeContagem(ms.visiveis.length, ms.base.length, ms.filtrando) }),
          el("span.t-mini.soltos__soltar", { "aria-hidden": "true", texto: "Solte aqui para retirar da pasta" }),
        ]),
        corpo,
      ]);
    }

    function abrirPastaEmIcone(id, botao) {
      abrirPasta(id);
      var origem = botao && botao.isConnected ? botao : painel().querySelector('[data-foco="pasta-' + id + '"]');
      abrirExpansao(id, origem);
    }

    /* O painel por cima: o modal compartilhado (foco preso, Esc, fundo),
       com fechamento direto pelo fundo e saída curta. Uma pasta aberta de
       cada vez. */
    function abrirExpansao(chave, origem) {
      fecharExpansao(true);
      var resumo = el("p.t-mini.pasta-expansao__resumo", { role: "status" });
      var acoes = el("div.faixa.pasta-expansao__acoes");
      var corpo = el("div.pasta-expansao__corpo");
      var focoOrigem = origem && origem.dataset ? origem.dataset.foco : "";
      var registro = { chave: chave, resumo: resumo, acoes: acoes, corpo: corpo, foco: focoOrigem, silencioso: false };
      var m = UI.modal({
        titulo: " ",
        classe: "r-modal--pasta",
        largo: true,
        conteudo: [resumo, acoes, corpo],
        botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }],
        fundoFecha: true,
        saida: 160,
        aoFechar: function () {
          if (expansao === registro) expansao = null;
          if (registro.silencioso) return;
          var volta = registro.foco ? painel().querySelector('[data-foco="' + registro.foco + '"]') : null;
          if (!volta) volta = painel().querySelector('.pasta-icone[aria-current="true"]') || painel().querySelector(".pasta-icone");
          if (volta) volta.focus();
        },
      });
      registro.modal = m;
      expansao = registro;
      /* O último ponto de foco dentro do painel: uma janela empilhada (Mover
         para pasta, confirmar exclusão) devolve o foco para um elemento que
         o redesenho pode ter trocado. */
      m.janela.addEventListener("focusin", function (ev) {
        var t = ev.target;
        var ancora = t.closest ? t.closest("[data-foco]") : null;
        if (!ancora && t.closest && t.closest("[data-arrastar-item]")) ancora = t.closest("[data-arrastar-item]").querySelector('[data-foco^="menu-"]');
        if (ancora && ancora.dataset.foco) registro.ultimoFoco = ancora.dataset.foco;
      });
      /* A pasta cresce a partir do ícone que a abriu. */
      if (origem && origem.getBoundingClientRect) {
        var r = origem.getBoundingClientRect(), j = m.janela.getBoundingClientRect();
        m.janela.style.transformOrigin = Math.round(r.left + r.width / 2 - j.left) + "px " + Math.round(r.top + r.height / 2 - j.top) + "px";
      }
      preencherExpansao();
      var fechar = m.janela.querySelector('.r-modal__topo button[aria-label="Fechar"]');
      if (fechar) fechar.focus();
    }

    function fecharExpansao(silencioso) {
      if (!expansao) return;
      var e = expansao;
      e.silencioso = !!silencioso;
      expansao = null;
      e.modal.fechar();
    }

    /* O conteúdo do painel, sempre a partir do estado atual: mover,
       duplicar, excluir e renomear redesenham a página e o painel junto. */
    function preencherExpansao() {
      var e = expansao;
      if (!e) return;
      var mm = O.montar(c.registros(), pastasDisp(), Object.assign({}, estado, { pasta: e.chave, agrupar: false }));
      if (mm.pasta !== e.chave) {
        /* A pasta deixou de existir: o painel fecha e a seleção volta a
           uma que existe (O.montar já trocou). */
        e.foco = "pasta-" + estado.pasta;
        fecharExpansao(false);
        return;
      }
      var p = pastaPorId(e.chave);
      var resumo = (p ? "Pasta · " : "") + rotuloDeContagem(mm.visiveis.length, mm.base.length, mm.filtrando) + (mm.filtrando ? T.limparParaVer : ".");
      var acoes = p ? acoesDaPasta(p) : [];
      var conteudo = c.resultado(mm, function () { e.chave = O.TODOS; e.foco = "pasta-" + O.TODOS; estado.pasta = O.TODOS; c.desenhar(); });
      var janela = e.modal.janela;
      var ativo = document.activeElement;
      var dentro = ativo && janela.contains(ativo);
      var foco = dentro && ativo.dataset ? ativo.dataset.foco : "";
      var h = janela.querySelector(".r-modal__topo h2");
      if (h) h.textContent = estado.porSistema && e.chave === O.TODOS && c.nomeDoSistemaAberto ? c.nomeDoSistemaAberto() : nomeDaSelecao(e.chave);
      janela.setAttribute("aria-describedby", "pasta-expansao-resumo");
      e.resumo.id = "pasta-expansao-resumo";
      e.resumo.textContent = resumo;
      U.trocar(e.acoes, acoes);
      e.acoes.hidden = !acoes.length;
      U.trocar(e.corpo, [conteudo]);
      /* O foco volta ao mesmo ponto do painel; se ele sumiu (o registro
         saiu desta pasta), vai para "Fechar". */
      var perdido = !ativo || ativo === document.body || (dentro && !ativo.isConnected);
      if (perdido) {
        var chave = foco || e.ultimoFoco;
        var novo = chave ? janela.querySelector('[data-foco="' + chave + '"]') : null;
        (novo || janela.querySelector('.r-modal__topo button[aria-label="Fechar"]')).focus();
      }
    }

    function atualizarExpansao() {
      if (!expansao) return;
      if (!modoIcones()) { fecharExpansao(true); return; }
      preencherExpansao();
    }

    /* =================================================================
       PASTAS LATERAIS — só no desktop
       ================================================================= */

    function desenharLateral(m, foco, cursor) {
      var pn = painel();
      var animar = animarTrocaDePasta;
      animarTrocaDePasta = false;
      var rolagemAntes = pn.querySelector(".pastas-laterais__rolagem");
      if (rolagemAntes) rolagemLateral = rolagemAntes.scrollTop;
      var conteudoAntes = pn.querySelector(".pp-conteudo");
      var topoAntes = conteudoAntes ? conteudoAntes.getBoundingClientRect().top : null;
      var listaAntes = pn.querySelector(c.seletorLista);
      var alturaAntes = listaAntes ? listaAntes.offsetHeight : 0;
      if (!rolagemAntes) indicadorLateral = null;
      /* v9.17: interrompível — se o indicador ainda está deslizando, a troca
         nova parte de onde ele ESTÁ na tela, não do último destino. */
      var indAntes = pn.querySelector(".pastas-laterais__indicador");
      if (animar && indAntes && indicadorLateral && indAntes.parentNode) {
        var bAntes = indAntes.parentNode.getBoundingClientRect(), rAntes = indAntes.getBoundingClientRect();
        if (rAntes.height) indicadorLateral = { y: Math.round(rAntes.top - bAntes.top - indAntes.parentNode.clientTop), h: Math.round(rAntes.height) };
      }

      trocar(c.cabecalhos().concat([
        c.aviso(),
        el("div.pp-lateral", {}, [lateralDePastas(m), conteudoLateral(m)]),
      ]));
      medirTopo();

      var rolagem = pn.querySelector(".pastas-laterais__rolagem");
      if (rolagem) rolagem.scrollTop = rolagemLateral;
      posicionarIndicadorLateral(animar);
      restaurarFoco(foco, cursor);

      if (!animar) return;
      var lista = pn.querySelector(c.seletorLista);
      var conteudo = pn.querySelector(".pp-conteudo");
      /* Fundo de uma lista longa: a pasta nova começa à vista, logo abaixo
         do cabeçalho do site. Mais acima, a página fica onde estava. */
      var limite = alturaDoTopo() + 8;
      if (conteudo && topoAntes !== null && topoAntes < limite) {
        global.scrollBy(0, conteudo.getBoundingClientRect().top - limite);
      } else if (lista && alturaAntes) {
        /* A altura de antes segura a página durante a entrada. */
        lista.style.minHeight = alturaAntes + "px";
        setTimeout(function () { if (lista.isConnected) lista.style.minHeight = ""; }, 220);
      }
      entradaDaLista(lista);
    }

    /* v9.17: no Modern20 a entrada é a da família de movimento
       (js/movimento.js), cancelável por outra troca; no Legacy, a de
       sempre. */
    function entradaDaLista(lista) {
      if (!lista) return;
      var Mv = global.RAMAMovimento;
      if (Mv && Mv.ativo()) { Mv.entrar(lista); return; }
      lista.classList.add("pp-entrando");
      setTimeout(function () { if (lista.isConnected) lista.classList.remove("pp-entrando"); }, 220);
    }

    /* O cabeçalho do site é fixo: a lateral para logo abaixo dele. */
    function alturaDoTopo() {
      var topo = document.querySelector(".app-topo");
      return topo ? topo.offsetHeight : 0;
    }
    /* E o que vem depois das colunas (a margem e o rodapé): no fim da
       página, a lateral inteira ainda cabe abaixo do cabeçalho, sem
       entrar por baixo dele. */
    function medirTopo() {
      var pn = painel();
      if (!pn) return;
      pn.style.setProperty("--pp-topo", alturaDoTopo() + "px");
      var grade = pn.querySelector(".pp-lateral");
      if (!grade) return;
      var fim = grade.getBoundingClientRect().bottom + (global.scrollY || 0);
      var depois = Math.max(0, document.documentElement.scrollHeight - fim);
      pn.style.setProperty("--pp-depois", Math.ceil(depois) + "px");
    }

    function lateralDePastas(m) {
      var n = m.contagens;
      var f = m.filtradas;
      function linhaDePasta(id, nome, total, filtrado, simbolo) {
        var filtrando = !!f;
        var q = filtrando ? (filtrado || 0) : total;
        var o = ocupada(id);
        var aberta = escolhida(m, id);
        var botao = el("button.pasta-lateral", {
          type: "button",
          title: nome,
          "aria-current": aberta ? "true" : null,
          "aria-label": nome + ", " + rotuloDeContagem(q, total, filtrando) + (aberta ? ", pasta aberta" : "") + (o ? ", sendo alterada" : ""),
          class: o ? "pasta-lateral--ocupada" : "",
          dataset: { foco: "pasta-" + id, pasta: id, arrastarPasta: id, arrastarPastaInteira: "1" },
        }, [
          el("span.pasta-lateral__icone", { "aria-hidden": "true" }, [UI.simbolo(simbolo, 14)]),
          el("span.pasta-lateral__nome", { "aria-hidden": "true", texto: nome }),
          el("span.pasta-lateral__n", { "aria-hidden": "true", texto: textoDeContagem(q, total, filtrando) }),
        ]);
        botao.addEventListener("click", function () {
          /* O clique que o navegador manda no fim de um arraste não troca. */
          if (arrastando()) return;
          trocarPastaLateral(id);
        });
        return el("li", {}, [botao]);
      }

      /* Todos e Sem pasta ficam presos no alto: Sem pasta recebe o arraste
         (retirar da pasta) mesmo com a lista longa rolada. Todos é destino
         só para RECUSAR com o motivo (é só consulta). */
      var fixas = [
        linhaDePasta(O.TODOS, T.todosCurto, n.todos, f && f.todos, "grade"),
        linhaDePasta(O.SEM_PASTA, "Sem pasta", n.semPasta, f && f.semPasta, "semPasta"),
      ];
      var daConta = c.pastas().map(function (p) {
        return linhaDePasta(p.id, p.nome, n.porPasta[p.id] || 0, f && f.porPasta[p.id], "pasta");
      }).concat([
        el("li", {}, [el("button.pasta-lateral.pasta-lateral--nova", {
          type: "button", dataset: { foco: "nova-pasta" },
          onclick: function () { novaPasta(); },
        }, [
          el("span.pasta-lateral__icone", { "aria-hidden": "true" }, [UI.simbolo("mais", 14)]),
          el("span.pasta-lateral__nome", { texto: "Nova pasta" }),
        ])]),
      ]);

      return el("nav.pastas-laterais", { "aria-labelledby": "pastas-laterais-titulo" }, [
        el("h2.pastas-laterais__titulo", { id: "pastas-laterais-titulo", texto: "Pastas" }),
        el("div.pastas-laterais__corpo", { onkeydown: tecladoDaLateral }, [
          el("span.pastas-laterais__indicador", { "aria-hidden": "true" }),
          el("ul.pastas-laterais__lista.pastas-laterais__fixas", {}, fixas),
          el("div.pastas-laterais__rolagem", { onscroll: function () { posicionarIndicadorLateral(false, true); } }, [
            el("ul.pastas-laterais__lista", {}, daConta),
            atalhosDeSistema(),
          ]),
        ]),
        c.registros().length ? el("p.t-mini.pastas-laterais__dica", { texto: T.dicaLateral }) : null,
      ]);
    }

    /* Setas, Home e End andam entre as pastas; Enter/Espaço abrem. */
    function tecladoDaLateral(ev) {
      var teclas = { ArrowDown: 1, ArrowUp: -1, Home: "inicio", End: "fim" };
      if (!(ev.key in teclas)) return;
      var botoes = Array.prototype.slice.call(ev.currentTarget.querySelectorAll(".pasta-lateral"));
      var i = botoes.indexOf(document.activeElement);
      if (i < 0) return;
      ev.preventDefault();
      var t = teclas[ev.key];
      var j = t === "inicio" ? 0 : t === "fim" ? botoes.length - 1 : Math.max(0, Math.min(botoes.length - 1, i + t));
      botoes[j].focus();
    }

    /* O indicador mora no corpo da lateral (não rola) e é medido pela
       tela: acompanha a linha aberta, presa ou na lista que rola, e é
       cortado pela borda da rolagem. Na troca de pasta, sai de onde
       estava e desliza; nos outros desenhos e ao rolar, vai direto.
       `soRolagem`: chamado pela rolagem — não mexe na rolagem de volta. */
    function posicionarIndicadorLateral(animar, soRolagem) {
      var ind = painel() && painel().querySelector(".pastas-laterais__indicador");
      if (!ind) return;
      var corpo = ind.parentNode;
      var ativa = corpo.querySelector('.pasta-lateral[aria-current="true"]');
      if (!ativa) { ind.style.opacity = "0"; indicadorLateral = null; return; }
      var caixa = corpo.querySelector(".pastas-laterais__rolagem");
      var naRolagem = caixa && caixa.contains(ativa);
      /* A pasta aberta fica à vista dentro da lista que rola. */
      if (naRolagem && !soRolagem && caixa.clientHeight) {
        var oy = ativa.offsetTop, oh = ativa.offsetHeight;
        if (oy < caixa.scrollTop) caixa.scrollTop = oy;
        else if (oy + oh > caixa.scrollTop + caixa.clientHeight) caixa.scrollTop = oy + oh - caixa.clientHeight;
      }
      var base = corpo.getBoundingClientRect();
      var r = ativa.getBoundingClientRect();
      var cima = r.top, baixo = r.bottom;
      if (naRolagem) {
        var b = caixa.getBoundingClientRect();
        cima = Math.max(cima, b.top);
        baixo = Math.min(baixo, b.bottom);
      }
      var y = Math.round(cima - base.top - corpo.clientTop), h = Math.max(0, Math.round(baixo - cima));
      ind.style.opacity = h > 0 ? "1" : "0";
      if (animar && indicadorLateral) {
        ind.style.transition = "none";
        ind.style.transform = "translateY(" + indicadorLateral.y + "px)";
        ind.style.height = indicadorLateral.h + "px";
        void ind.offsetHeight;
        ind.style.transition = "";
      } else {
        ind.style.transition = "none";
      }
      ind.style.transform = "translateY(" + y + "px)";
      ind.style.height = h + "px";
      if (!animar) { void ind.offsetHeight; ind.style.transition = ""; }
      indicadorLateral = { y: y, h: h };
    }

    function trocarPastaLateral(id) {
      if (c.trocarPastaLateral && c.trocarPastaLateral(id)) return;
      if (id === estado.pasta && !estado.porSistema) return;
      if (c.aoEscolherPasta) c.aoEscolherPasta(id);
      estado.pasta = id;
      animarTrocaDePasta = true;
      c.desenhar();
    }

    /* À direita: a pasta aberta, os filtros e a lista de sempre. */
    function conteudoLateral(m) {
      var p = pastaPorId(m.pasta);
      var acoes = null;
      if (p && ocupada(p.id)) {
        acoes = el("span.registro__estado", { role: "status", texto: "Alterando a pasta…" });
      } else if (p) {
        acoes = UI.menu([
          { rotulo: "Renomear", icone: "lapis", aoClicar: function () { renomearPasta(p); } },
          "separador",
          { rotulo: "Excluir pasta", icone: "lixeira", perigo: true, aoClicar: function () { excluirPasta(p); } },
        ], { rotulo: "Opções da pasta " + p.nome, icone: "tresPontos" });
        var gatilho = acoes.querySelector("button");
        if (gatilho) gatilho.dataset.foco = "menu-pasta";
      }
      return el("section.pp-conteudo", { "aria-labelledby": "pp-pasta-titulo" }, [
        el("div.pp-conteudo__cab", {}, [
          el("div.pp-conteudo__titulo", {}, [
            p ? el("span.r-rotulo", { texto: "Pasta" }) : estado.porSistema ? el("span.r-rotulo", { texto: "Sistema" }) : null,
            el("h2.t-secao", { id: "pp-pasta-titulo", texto: estado.porSistema ? c.nomeDoSistemaAberto() : nomeDaSelecao(m.pasta) }),
            el("span.t-mini", { texto: estado.porSistema ? c.contagemDoAtalho(m) : rotuloDeContagem(m.visiveis.length, m.base.length, m.filtrando) }),
          ]),
          acoes,
        ]),
        c.registros().length || c.pastas().length ? c.filtros(m) : null,
        c.lista([c.resultado(m)]),
      ]);
    }

    /* Durante um arraste, a lista de pastas longa rola sozinha quando o
       ponteiro chega perto da borda dela (a página já rola em arrastar.js). */
    function iniciarRolagemDaLateral() {
      pararRolagemDaLateral();
      var caixa = painel() && painel().querySelector(".pastas-laterais__rolagem");
      if (!caixa || caixa.scrollHeight <= caixa.clientHeight) return;
      var r = { x: null, y: null, quadro: 0 };
      r.mover = function (ev) { r.x = ev.clientX; r.y = ev.clientY; };
      document.addEventListener("pointermove", r.mover, true);
      function passo() {
        if (rolagemDuranteArraste !== r) return;
        if (r.y !== null && caixa.isConnected) {
          var b = caixa.getBoundingClientRect(), borda = 32, dy = 0;
          if (r.x >= b.left && r.x <= b.right) {
            if (r.y < b.top + borda && r.y > b.top - borda) dy = -Math.ceil(10 * Math.min(1, (b.top + borda - r.y) / borda));
            else if (r.y > b.bottom - borda && r.y < b.bottom + borda) dy = Math.ceil(10 * Math.min(1, (r.y - b.bottom + borda) / borda));
          }
          if (dy) caixa.scrollTop += dy;
        }
        r.quadro = global.requestAnimationFrame(passo);
      }
      rolagemDuranteArraste = r;
      r.quadro = global.requestAnimationFrame(passo);
    }

    function pararRolagemDaLateral() {
      var r = rolagemDuranteArraste;
      if (!r) return;
      rolagemDuranteArraste = null;
      document.removeEventListener("pointermove", r.mover, true);
      if (r.quadro) global.cancelAnimationFrame(r.quadro);
    }

    /* =================================================================
       SISTEMAS — atalhos, não pastas: não recebem arraste
       ================================================================= */

    function atalhosLigados() { return disponivel() && (modoLateral() || celular()); }

    /* A estante do celular: as capas dos sistemas da pessoa numa fileira
       que rola de lado. Com um sistema só não há o que escolher, e a
       estante não aparece. */
    function estanteDeSistemas() {
      if (!atalhosLigados()) return null;
      var lista = c.sistemas(), atual = c.sistemaAberto();
      if (lista.length < 2 && !atual) return null;
      return el("section.estante-pessoal", { "aria-labelledby": "estante-titulo" }, [
        el("h2.secao-celular__titulo", { id: "estante-titulo", texto: "Por sistema" }),
        el("ul.estante-pessoal__fila", { dataset: { rolagem: "sistemas" } }, lista.map(function (a) {
          var s = a.sistema, aberto = atual === s.id, filtrando = c.filtrandoSistemas();
          return el("li", {}, [el("button.estante-pessoal__opcao", {
            type: "button",
            title: s.nome,
            "aria-pressed": String(aberto),
            "aria-label": "Sistema " + s.nome + ", " + rotuloDeContagem(a.n, a.total, filtrando) + (aberto ? ", aberto. Tocar de novo fecha." : ""),
            class: filtrando && !a.n ? "estante-pessoal__opcao--sem-achado" : "",
            dataset: { foco: "sistema-" + s.id, atalhoSistema: s.id },
            onclick: function () { animarTrocaDePasta = true; c.escolherSistema(aberto ? "" : s.id); },
          }, [
            capaDoSistema(s),
            aberto ? el("span.estante-pessoal__fechar", { "aria-hidden": "true" }, [UI.simbolo("x", 10)]) : null,
            el("span.estante-pessoal__nome", { "aria-hidden": "true", texto: nomeNaEstante(s) }),
            el("span.estante-pessoal__n", { "aria-hidden": "true", texto: textoDeContagem(a.n, a.total, filtrando) }),
          ])]);
        })),
      ]);
    }

    /* A capa do sistema (js/capa-sistema.js): a do livro, ou a lombada com
       a inicial quando ele não tem uma — Universal, um sistema futuro ou um
       que esta versão não conhece. */
    function capaDoSistema(s) {
      return global.RAMACapaSistema
        ? global.RAMACapaSistema.elemento(s.conhecido === false ? { id: s.id, nome: s.nome, curto: "?" } : s.id, { tamanho: "p" })
        : el("span", { "aria-hidden": "true" }, [UI.simbolo("dado", 22)]);
    }

    /* O nome inteiro quando cabe em duas linhas; senão, o curto — cortado,
       "Ordem Paranormal RPG II" viraria outro sistema. */
    function nomeNaEstante(s) { return String(s.nome).length <= 18 ? s.nome : s.curto; }

    /* Na lateral: o sistema aberto é a seleção (aria-current). */
    function atalhosDeSistema() {
      if (!atalhosLigados()) return null;
      var lista = c.sistemas(), atual = c.sistemaAberto();
      if (!lista.length) return null;
      return el("div.pastas-laterais__secao", {}, [
        el("h3.pastas-laterais__subtitulo", { id: "pastas-sistema-titulo", texto: "Por sistema" }),
        el("ul.pastas-laterais__lista", { "aria-labelledby": "pastas-sistema-titulo" }, lista.map(function (s) {
          var id = s.sistema.id, aberta = atual === id, filtrando = c.filtrandoSistemas();
          var botao = el("button.pasta-lateral.pasta-lateral--sistema", {
            type: "button",
            title: s.sistema.nome,
            "aria-current": aberta ? "true" : null,
            "aria-label": "Sistema " + s.sistema.nome + ", " + rotuloDeContagem(s.n, s.total, filtrando) +
              (aberta ? ", aberto" : ""),
            dataset: { foco: "sistema-" + id, atalhoSistema: id },
          }, [
            el("span.pasta-lateral__icone", { "aria-hidden": "true" }, [UI.simbolo("dado", 14)]),
            el("span.pasta-lateral__nome", { "aria-hidden": "true", texto: s.sistema.nome }),
            el("span.pasta-lateral__n", { "aria-hidden": "true", texto: textoDeContagem(s.n, s.total, filtrando) }),
          ]);
          botao.addEventListener("click", function () {
            if (arrastando()) return;
            if (aberta) return;
            animarTrocaDePasta = true;
            c.escolherSistema(id);
          });
          return el("li", {}, [botao]);
        })),
      ]);
    }

    /* =================================================================
       MOVER — arrastar, a lista e o "Retirar da pasta"
       ================================================================= */

    /* A alça do registro e os dois itens de menu. */
    function alca(r) {
      var movendo = !!ocupados["p:" + r.id];
      return el("button.arrastar-alca", {
        type: "button",
        "aria-label": "Mover " + (r.nome || T.item) + " para uma pasta. Arraste até uma pasta, ou pressione para escolher da lista.",
        title: movendo ? "Movendo…" : "Arraste até uma pasta · toque ou Enter para escolher da lista",
        "aria-disabled": movendo ? "true" : null,
        dataset: { arrastarAlca: r.id, foco: "alca-" + r.id },
        onclick: function () {
          if (arrastando()) return;
          escolherPasta(r);
        },
      }, [UI.simbolo("alca", 14)]);
    }

    function itensDeMenu(r) {
      var itens = [{ rotulo: "Mover para pasta…", aoClicar: function () { escolherPasta(r); } }];
      if (c.pastaDe(r)) itens.push({ rotulo: "Retirar da pasta", aoClicar: function () { mover(r.id, null); } });
      return itens;
    }

    function ligarArraste() {
      if (arrasteLigado || !global.RAMAArrastar || !painel()) return;
      arrasteLigado = true;
      function noPainel(sim) {
        var fundo = expansao && expansao.modal.janela.parentNode;
        if (fundo) fundo.classList.toggle("pasta-expansao--arrastando", sim);
      }
      /* No documento, e não só na página: no modo Ícones o registro sai do
         painel aberto (anexado ao body) para um ícone da página. */
      global.RAMAArrastar.ligar(document.body, {
        aoIniciar: function () { noPainel(true); abrirPastasParaArraste(true); iniciarRolagemDaLateral(); },
        aoTerminar: function () { noPainel(false); abrirPastasParaArraste(false); pararRolagemDaLateral(); },
        podeSoltar: function (item, destino) {
          var r = registroPorId(item.id);
          if (!r) return { ok: false, motivo: T.naoEncontrado };
          if (!destino.dentro) return { ok: false, motivo: "Solte sobre uma pasta." };
          if (destino.lista === O.TODOS) return { ok: false, motivo: "“" + T.todosCurto + "” é só para consulta: solte numa pasta ou em “Sem pasta”." };
          if (ocupados["p:" + r.id]) return { ok: false, motivo: T.jaMovendo };
          var alvo = destino.lista === O.SEM_PASTA ? null : destino.lista;
          if (alvo && !pastaPorId(alvo)) return { ok: false, motivo: "Esta pasta não está disponível." };
          if (alvo && ocupada(alvo)) return { ok: false, motivo: "Esta pasta está sendo alterada." };
          if ((c.pastaDe(r) || null) === alvo) return { ok: false, motivo: "Já está em “" + nomeDoLugar(alvo) + "”." };
          return { ok: true };
        },
        aoSoltar: function (item, destino) {
          mover(item.id, destino.lista === O.SEM_PASTA ? null : destino.lista);
        },
      });
    }

    function mover(id, pastaId) {
      if (c.superficie && c.superficie.assumirMovimento(id, pastaId || null)) return Promise.resolve(true);
      return moverAgora(id, pastaId);
    }

    /* Move UM registro. A tela só muda quando o servidor confirma. */
    async function moverAgora(id, pastaId) {
      var r = registroPorId(id);
      if (!r || ocupados["p:" + r.id]) return false;
      var destino = pastaId || null;
      if ((c.pastaDe(r) || null) === destino) {
        UI.aviso((r.nome || T.oItem) + " já está em “" + nomeDoLugar(destino) + "”.");
        return true;
      }
      if (destino && !pastaPorId(destino)) { UI.avisoAtencao("Esta pasta não está mais disponível."); return false; }

      ocupados["p:" + r.id] = true;
      c.desenhar();
      var resp = await c.api.mover(r.id, destino);
      if (await chegou(resp, function () { var x = registroPorId(id); return !!x && (c.pastaDe(x) || null) === destino; })) resp = { ok: true, dados: { pastaId: destino } };
      delete ocupados["p:" + r.id];

      if (!resp.ok) {
        falhou(resp, (r.nome || T.oItem) + " não foi " + T.movido, function () { moverAgora(id, pastaId); });
        if (resp.erro === "pasta_nao_encontrada" || resp.erro === "nao_encontrado") { await c.carregar(); return false; }
        c.desenhar();
        return false;
      }

      var atual = registroPorId(id);
      if (atual) c.porNaPasta(atual, (resp.dados && resp.dados.pastaId) || null);
      c.desenhar();
      destacar(destino || O.SEM_PASTA, id);
      UI.avisoOk((r.nome || T.Item) + (destino ? " " + T.movido + " para “" + nomeDoLugar(destino) + "”." : " " + T.retirado + " da pasta: agora em “Sem pasta”."));
      return true;
    }

    /* A resposta se perdeu no caminho: o pedido pode ter chegado. Relê a
       organização e pergunta a ela (`feito`), em vez de supor. */
    function semResposta(r) {
      var erro = r && r.erro;
      return !erro || erro === "sem_conexao" || erro === "prazo" || erro === "sem_resposta" || erro === "servidor_falhou";
    }
    async function chegou(r, feito) {
      if (r.ok || !semResposta(r) || !c.reconferir) return false;
      return !!(await c.reconferir()) && feito();
    }

    /* Uma operação de organização que não deu certo. A tela mostra o que o
       servidor confirmou por último; sem resposta, o aviso não afirma que
       nada mudou. Mover e excluir pasta não se repetem sozinhos: a pessoa
       decide. */
    function falhou(r, oQue, tentar) {
      var erro = r && r.erro;
      var passageira = !erro || erro === "sem_conexao" || erro === "prazo" ||
        erro === "servidor_falhou" || erro === "ocupado" || erro === "sem_resposta";
      if (!passageira) { UI.avisoDeFalha(r, oQue); return; }
      var f = global.RAMAApi.frase(r);
      UI.avisoErro(oQue + " — " + f.titulo + ". " + (semResposta(r) ? "O servidor não respondeu; se o pedido chegou lá, a mudança aparece ao recarregar." : "Nada mudou."), tentar
        ? { acao: { rotulo: "Tentar de novo", aoClicar: tentar }, duracao: 12000 }
        : null);
    }

    /* A confirmação visual: a pasta que recebeu pisca, e o registro também,
       se continuar à vista. */
    function destacar(pastaId, registroId) {
      var alvos = [
        pastaId ? painel().querySelector('[data-pasta="' + pastaId + '"]') : null,
        registroId ? painel().querySelector("[data-" + c.atributo + '="' + registroId + '"]') : null,
      ].filter(Boolean);
      alvos.forEach(function (a) { a.classList.add("organizacao-recebeu"); });
      setTimeout(function () { alvos.forEach(function (a) { a.classList.remove("organizacao-recebeu"); }); }, 1400);
      return alvos;
    }

    /* A escolha por lista: o caminho do teclado e do celular. */
    function escolherPasta(r) {
      if (!disponivel()) return;
      if (ocupados["p:" + r.id]) { UI.aviso(T.jaMovendo); return; }
      var atual = c.pastaDe(r) || null;

      var m;
      function opcao(id, nome) {
        var aqui = (atual || null) === (id || null);
        return el("button.pasta-opcao", {
          type: "button",
          disabled: aqui,
          "aria-current": aqui ? "true" : null,
          onclick: function () { m.fechar(); mover(r.id, id); },
        }, [
          el("span", { texto: nome }),
          aqui ? el("span.t-mini", { texto: "atual" }) : null,
        ]);
      }

      m = UI.modal({
        titulo: "Mover para pasta",
        conteudo: [
          el("p", { texto: "Para onde vai " + (r.nome || T.esteItem) + "?" }),
          el("div.pasta-opcoes", { role: "group", "aria-label": "Pastas" },
            [opcao(null, "Sem pasta")].concat(c.pastas().map(function (x) { return opcao(x.id, x.nome); }))),
          c.pastas().length ? null : el("p.t-mini", { texto: T.aindaSemPastas }),
        ],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          { rotulo: "+ Nova pasta", aoClicar: function (fechar) {
            fechar();
            novaPasta(function (nova) { mover(r.id, nova.id); });
          } },
        ],
      });
      var primeira = m && m.janela ? m.janela.querySelector(".pasta-opcao:not([disabled])") : null;
      if (primeira) primeira.focus();
    }

    /* =================================================================
       PASTAS — criar, renomear, excluir
       ================================================================= */

    function dialogoDeNome(o) {
      var campo = UI.campo({ rotulo: "Nome da pasta", limite: 60, valor: o.valor || "", dica: "Até 60 caracteres" });
      UI.modal({
        titulo: o.titulo,
        conteudo: [campo, o.texto ? el("p.t-mini", { texto: o.texto }) : null],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          {
            rotulo: o.rotulo,
            classe: "r-botao--principal",
            rotuloOcupado: o.rotuloOcupado,
            aoClicar: async function (fechar) {
              var nome = campo.entrada.value.replace(/\s+/g, " ").trim();
              if (!nome) { campo.marcarErro("Dê um nome à pasta."); campo.entrada.focus(); return; }
              var r = await o.enviar(nome);
              if (!r.ok) {
                if (o.aoFalhar && o.aoFalhar(r, fechar)) return;
                if (r.erro === "pasta_repetida" || r.erro === "dados_invalidos") {
                  campo.marcarErro(global.RAMAApi.frase(r).texto);
                  campo.entrada.focus();
                } else {
                  UI.avisoDeFalha(r, o.contexto);
                }
                return;
              }
              fechar();
              o.depois(r.dados);
            },
          },
        ],
      });
      campo.entrada.focus();
      if (o.selecionar) campo.entrada.select();
      campo.entrada.addEventListener("keydown", function (ev) {
        if (ev.key !== "Enter") return;
        ev.preventDefault();
        var b = campo.entrada.closest(".r-modal").querySelector(".r-modal__rodape .r-botao--principal");
        if (b) b.click();
      });
    }

    function novaPasta(depois) {
      if (!disponivel()) return;
      /* Um id por nome tentado: se a resposta se perder, repetir pelo mesmo
         botão devolve a pasta que a primeira criou. */
      var operacoes = {};
      dialogoDeNome({
        titulo: "Nova pasta",
        rotulo: "Criar pasta",
        rotuloOcupado: "Criando…",
        contexto: "criação de pasta",
        texto: T.novaPasta,
        enviar: function (nome) {
          if (!operacoes[nome]) operacoes[nome] = global.RAMAApi.novaOperacao();
          return c.api.criar(nome, operacoes[nome]);
        },
        depois: function (pasta) {
          if (!pastaPorId(pasta.id)) c.pastas().push(pasta);
          ordenarPastas();
          c.desenhar();
          destacar(pasta.id, "");
          UI.avisoOk("Pasta “" + pasta.nome + "” criada.");
          if (depois) depois(pasta);
        },
      });
    }

    function renomearPasta(p) {
      if (ocupada(p.id)) return;
      dialogoDeNome({
        titulo: "Renomear pasta",
        rotulo: "Renomear",
        rotuloOcupado: "Renomeando…",
        contexto: "renomear pasta",
        valor: p.nome,
        enviar: async function (nome) {
          ocupados["pasta:" + p.id] = true;
          try { return await c.api.renomear(p.id, nome); }
          finally { delete ocupados["pasta:" + p.id]; }
        },
        depois: function (pasta) {
          var atual = pastaPorId(pasta.id);
          if (atual) atual.nome = pasta.nome;
          ordenarPastas();
          c.desenhar();
          UI.avisoOk("Pasta renomeada para “" + pasta.nome + "”.");
        },
      });
    }

    async function excluirPasta(p) {
      if (ocupada(p.id)) return;
      var n = c.registros().filter(function (x) { return c.pastaDe(x) === p.id; }).length;
      var certeza = await UI.confirmar({
        titulo: "Excluir a pasta “" + p.nome + "”?",
        texto: n ? T.excluirCom(n) : T.excluirVazia,
        detalhe: T.excluirDetalhe,
        rotuloConfirmar: "Excluir pasta",
        perigo: true,
      });
      if (!certeza) return;

      ocupados["pasta:" + p.id] = true;
      c.desenhar();
      var r = await c.api.excluir(p.id);
      if (await chegou(r, function () { return !pastaPorId(p.id); })) r = { ok: true };
      delete ocupados["pasta:" + p.id];

      if (!r.ok) {
        falhou(r, "A pasta “" + p.nome + "” não foi excluída", null);
        if (r.erro === "nao_encontrado") { await c.carregar(); return; }
        c.desenhar();
        return;
      }

      c.definirPastas(c.pastas().filter(function (x) { return x.id !== p.id; }));
      c.registros().forEach(function (x) { if (c.pastaDe(x) === p.id) c.porNaPasta(x, null); });
      if (estado.pasta === p.id) estado.pasta = O.SEM_PASTA;
      c.desenhar();
      var liberados = (r.dados && r.dados.liberados) || 0;
      UI.avisoOk("Pasta “" + p.nome + "” excluída." + (liberados ? " " + T.liberados(liberados) : ""));
    }

    /* =================================================================
       O LUGAR — o que a página guarda ao sair e devolve ao voltar
       ================================================================= */

    function corpoDoPainel() { return expansao ? expansao.modal.janela.querySelector(".r-modal__corpo") : null; }

    function guardarLugar() {
      var corpo = corpoDoPainel();
      return {
        rolagem: global.scrollY || 0, rolagens: medirRolagens(), todasAsPastas: todasAsPastas,
        painel: expansao ? { chave: expansao.chave, rolagem: corpo ? corpo.scrollTop : 0 } : null,
      };
    }
    function prepararLugar(g) { rolagens = g.rolagens || {}; todasAsPastas = !!g.todasAsPastas; }
    function voltarAoLugar(g) {
      if (g.rolagem) global.scrollTo(0, g.rolagem);
      if (g.painel && modoIcones() && g.painel.chave === estado.pasta) {
        abrirExpansao(g.painel.chave, null);
        var corpo = corpoDoPainel();
        if (corpo) corpo.scrollTop = g.painel.rolagem || 0;
      }
    }

    return {
      desenhar: desenhar,
      celular: celular,
      modoIcones: modoIcones, modoLateral: modoLateral,
      atalhosLigados: atalhosLigados,
      controleDeExibicaoDesktop: controleDeExibicaoDesktop,
      esqueletoDaLista: esqueletoDaLista,
      ouvirTela: ouvirTela, ouvirPreferencias: ouvirPreferencias, ligarArraste: ligarArraste,
      pastaPorId: pastaPorId, registroPorId: registroPorId, nomeDoLugar: nomeDoLugar, ordenarPastas: ordenarPastas,
      abrirPasta: abrirPasta, fecharExpansao: fecharExpansao,
      alca: alca, itensDeMenu: itensDeMenu, escolherPasta: escolherPasta, destacar: destacar,
      novaPasta: novaPasta, semResposta: semResposta, falhou: falhou,
      disponivel: disponivel, ocupada: ocupada, iconeDePasta: iconeDePasta,
      dialogoDeNome: dialogoDeNome, renomearPasta: renomearPasta, excluirPasta: excluirPasta, moverAgora: moverAgora,
      guardarLugar: guardarLugar, prepararLugar: prepararLugar, voltarAoLugar: voltarAoLugar,
    };
  }

  global.RAMAPastasTela = { criar: criar };
})(typeof window !== "undefined" ? window : globalThis);
