/* =====================================================================
   R.A.M.A. — ficha · habilidades
   ---------------------------------------------------------------------
   A árvore de pastas e as habilidades dentro dela.

   Habilidade é INFORMAÇÃO: clicar nela abre o texto, não rola dado
   nenhum. Quem quiser rolar algo tem atributos, perícias e armas — e
   misturar as duas naturezas faria a ficha disparar dados por engano no
   meio de uma leitura.

   A árvore é desenhada por recursão, do mesmo jeito que é modelada.
   Desenhar dois níveis fixos aqui desmentiria o modelo na primeira
   subpasta de subpasta.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var H = global.RAMAHabilidades;
  var el = U.el;

  /* O que a janela "Da biblioteca" oferece além da Homebrew. Só a ficha
     de Ordem preenche; a universal zera a cada desenho da aba. */
  var bibliotecaOficial = null;

  /* Como a árvore é ordenada na tela (U.ordenarLista). Só a ficha de
     Ordem escolhe outro modo; na universal é sempre a ordem guardada. */
  var modoDaArvore = "personalizada";

  /* `dasRegras` só vem da ficha de Ordem: { regras, org, arrastar,
     aviso, biblioteca } com o que as regras entregaram. Elas entram na
     MESMA lista que a árvore — na raiz ou dentro de uma pasta, onde a
     pessoa as pôs — e mudam pela Progressão, não por aqui. `biblioteca`
     ({ classe, nomes }) liga os livros de Ordem na janela "Da
     biblioteca". */
  function aba(ctx, dasRegras) {
    bibliotecaOficial = (dasRegras && dasRegras.biblioteca) || null;
    modoDaArvore = (dasRegras && dasRegras.ordenacao && dasRegras.ordenacao.modo) || "personalizada";
    var arvore = ctx.ficha.habilidades;
    var total = H.contar(arvore);
    var regras = (dasRegras && dasRegras.regras) || [];
    var quantas = total.habilidades + regras.length;

    return el("div.pilha--larga", { class: "pilha" }, [
      UI.painel("Habilidades", corpo(ctx, arvore, dasRegras), {
        acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Pasta", onclick: function () { novaPasta(ctx, null); },
          }),
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Habilidade", onclick: function () { editar(ctx, null, null); },
          }),
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "Da biblioteca", onclick: function () { daBiblioteca(ctx, null); },
          }),
        ] : null,
      }),

      quantas
        ? el("p.t-mini", {
            texto: quantas + " habilidade(s)" + (total.pastas ? " · " + total.pastas + " pasta(s)" : "") + ".",
          })
        : null,
    ]);
  }

  function corpo(ctx, arvore, dasRegras) {
    var regras = (dasRegras && dasRegras.regras) || [];
    var fim = (dasRegras && dasRegras.fim) || [];
    var aviso = dasRegras && dasRegras.aviso ? el("p.t-mini", { texto: dasRegras.aviso }) : null;
    var topo = dasRegras && dasRegras.topo ? dasRegras.topo : null;
    var tela = novaTela(ctx, arvore, dasRegras);

    if (dasRegras && (regras.length || fim.length || arvore.filhos.length)) {
      return el("div.pilha", {}, [
        topo,
        dasRegras.ordenacao ? dasRegras.ordenacao.barra : null,
        aviso,
        ligarArraste(tela, el("div.arvore-hab", { dataset: { arrastarLista: RAIZ } }, conteiner(tela, "", 0))),
        fim.length ? el("div.arvore-hab", {}, fim) : null,
      ]);
    }

    if (!arvore.filhos.length) {
      if (aviso) {
        return el("div.pilha", {}, [
          topo,
          aviso,
          UI.vazio({
            titulo: "Nenhuma habilidade",
            texto: ctx.emEdicao()
              ? "Crie uma habilidade, ou traga uma da biblioteca: dos livros de Ordem ou da Homebrew."
              : "Entre no modo edição para acrescentar habilidades.",
            acao: ctx.emEdicao()
              ? { rotulo: "+ Habilidade", aoClicar: function () { editar(ctx, null, null); } }
              : null,
          }),
        ]);
      }
      return UI.vazio({
        titulo: "Nenhuma habilidade",
        texto: ctx.emEdicao()
          ? "Crie uma habilidade, ou traga uma da sua biblioteca. Pastas podem conter outras pastas, quantas forem necessárias."
          : "Entre no modo edição para acrescentar habilidades.",
        acao: ctx.emEdicao()
          ? { rotulo: "+ Habilidade", aoClicar: function () { editar(ctx, null, null); } }
          : null,
      });
    }

    return ligarArraste(tela, el("div.arvore-hab", { dataset: { arrastarLista: RAIZ } }, conteiner(tela, "", 0)));
  }

  /* =================================================================
     A TELA DA ÁRVORE
     -----------------------------------------------------------------
     Cada pasta — e a raiz — é um CONTÊINER: os nós da árvore que moram
     nela e, na ficha de Ordem, as habilidades das regras que a pessoa
     pôs ali. Na ordem personalizada, a posição vem de
     RAMAOrganizar.entradasDoConteiner (a árvore manda entre os nós; a
     posição guardada, entre as das regras). Nos outros modos, as duas
     viram uma lista só, ordenada pelo nome que o cartão mostra — pastas
     antes em A–Z e Z–A.

     A árvore é desenhada por recursão, do mesmo jeito que é modelada.
     ================================================================= */

  var RAIZ = "*";

  function O() { return global.RAMAOrganizar || null; }
  function A() { return global.RAMAArrastar || null; }

  function novaTela(ctx, arvore, dasRegras) {
    var regras = (dasRegras && dasRegras.regras) || [];
    var porId = {};
    regras.forEach(function (r) { porId[r.id] = r; });
    var org = dasRegras ? dasRegras.org || null : null;
    var tela = {
      ctx: ctx,
      arvore: arvore,
      regras: regras,
      porId: porId,
      org: org,
      /* Arrastar: na universal, no modo edição; na de Ordem, também só
         com a ordem personalizada na tela. */
      arrastar: !!(A() && O() && (dasRegras ? dasRegras.arrastar : ctx.emEdicao())),
    };
    /* Uma pasta que não existe mais devolve a habilidade para a raiz —
       sem apagar a preferência, que volta a valer se a pasta voltar. */
    tela.lugarDe = function (aqId) {
      var p = org && org.lugares ? org.lugares[aqId] : "";
      if (!p) return "";
      var achado = H.achar(arvore, p);
      return achado && achado.no.tipo === H.TIPO_PASTA ? p : "";
    };
    tela.regrasDe = function (pastaId) {
      return regras.filter(function (r) { return tela.lugarDe(r.id) === (pastaId || ""); }).map(function (r) { return r.id; });
    };
    return tela;
  }

  function nosDe(tela, pastaId) {
    if (!pastaId) return tela.arvore.filhos || [];
    var achado = H.achar(tela.arvore, pastaId);
    return achado && achado.no.filhos ? achado.no.filhos : [];
  }

  /* As entradas de um contêiner, na ordem da tela. */
  function entradas(tela, pastaId) {
    var nos = nosDe(tela, pastaId);
    var ids = tela.regrasDe(pastaId);
    if (modoDaArvore === "personalizada") {
      if (!O()) return nos.map(function (n) { return { tipo: "no", id: n.id, no: n }; });
      return O().entradasDoConteiner(nos, ids, tela.org && tela.org.ordem ? tela.org.ordem[pastaId || RAIZ] : null, !pastaId);
    }
    var lista = ids.map(function (id) {
      var r = tela.porId[id];
      return { tipo: "regra", id: id, nome: r.nome, adicionado: r.adicionado, pasta: false };
    }).concat(nos.map(function (n) {
      return { tipo: "no", id: n.id, no: n, nome: n.nome, adicionado: n.adicionadoEm, pasta: n.tipo === H.TIPO_PASTA };
    }));
    return U.ordenarLista(lista, modoDaArvore, {
      nome: function (e) { return e.nome; },
      adicionado: function (e) { return e.adicionado; },
      grupo: function (e) { return e.pasta ? 0 : 1; },
    });
  }

  function conteiner(tela, pastaId, profundidade) {
    return entradas(tela, pastaId).map(function (e) {
      var elemento;
      if (e.tipo === "regra") {
        elemento = tela.porId[e.id].criar({
          acoesDeOrdem: opcoesDeOrdem(tela, { tipo: "regra", id: e.id }, tela.porId[e.id].nome),
          alca: tela.arrastar ? A().alca({ id: e.id, rotulo: tela.porId[e.id].nome }) : null,
        });
        elemento.dataset.arrastarItem = e.id;
        elemento.dataset.arrastarTipo = "regra";
        elemento.dataset.arrastarRotulo = tela.porId[e.id].nome;
        return elemento;
      }
      elemento = e.no.tipo === H.TIPO_PASTA ? pasta(tela, e.no, profundidade) : habilidade(tela, e.no, profundidade);
      elemento.dataset.arrastarItem = e.no.id;
      elemento.dataset.arrastarTipo = "no";
      elemento.dataset.arrastarRotulo = e.no.nome;
      return elemento;
    });
  }

  function pasta(tela, no, profundidade) {
    var ctx = tela.ctx;
    var conteudo = H.conteudoDaPasta(no);
    var regrasAqui = tela.regrasDe(no.id).length;

    var acoes = ctx.emEdicao() ? [
      UI.menu([
        { rotulo: "Nova habilidade aqui", aoClicar: function () { editar(ctx, null, no.id); } },
        { rotulo: "Da biblioteca", aoClicar: function () { daBiblioteca(ctx, no.id); } },
        { rotulo: "Nova subpasta", aoClicar: function () { novaPasta(ctx, no.id); } },
        "separador",
        { rotulo: "Renomear", aoClicar: function () { renomear(ctx, no); } },
        { rotulo: "Mover", aoClicar: function () { mover(ctx, no); } },
      ].concat(opcoesDeOrdem(tela, { tipo: "no", id: no.id }, no.nome), [
        "separador",
        { rotulo: "Excluir pasta", perigo: true, aoClicar: function () { excluirPasta(ctx, no); } },
      ]), { rotulo: "Opções da pasta " + no.nome, icone: "tresPontos" }),
    ] : null;

    var dentro = conteiner(tela, no.id, profundidade + 1);
    var lista = el("div.arvore-hab__lista", { dataset: { arrastarLista: no.id } },
      dentro.length ? dentro : [el("p.t-mini.arvore-hab__vazia", { texto: tela.arrastar ? "Pasta vazia. Solte uma habilidade aqui." : "Pasta vazia." })]);

    var caixa = UI.recolhivel({
      titulo: no.nome,
      extra: (conteudo.habilidades + regrasAqui) + (conteudo.pastas ? " · " + conteudo.pastas + " pasta(s)" : ""),
      aberto: no.aberta !== false,
      classe: "recolhivel--pasta",
      conteudo: [lista],
      acoes: acoes,
      alca: tela.arrastar ? A().alca({ id: no.id, rotulo: "a pasta " + no.nome }) : null,
      /* O estado aberto/fechado é da ficha, e sobe junto: quem organizou
         a árvore em pastas fechadas não quer encontrá-las abertas no
         outro aparelho. */
      aoAlternar: function (aberta) {
        if (no.aberta === aberta) return;
        no.aberta = aberta;
        ctx.alterou();
      },
    });
    /* Soltar no NOME da pasta põe dentro dela, no fim. */
    var topo = caixa.querySelector("summary");
    if (topo) topo.dataset.arrastarPasta = no.id;

    return caixa;
  }

  /* Subir e Descer mexem na ordem personalizada — a mesma conta do
     arraste e das setas. Com a tela em A–Z, Z–A ou por adição, eles não
     mudariam nada que se visse — então só aparecem na personalizada. As
     habilidades das regras ganham também "Mover para pasta". */
  function opcoesDeOrdem(tela, entrada, nome) {
    if (modoDaArvore !== "personalizada" || !tela.ctx.emEdicao()) return [];
    var itens = [
      { rotulo: "Subir", aoClicar: function () { passoNaTela(tela, entrada, -1); } },
      { rotulo: "Descer", aoClicar: function () { passoNaTela(tela, entrada, 1); } },
    ];
    if (entrada.tipo === "regra" && tela.org) {
      itens.push({ rotulo: "Mover para pasta…", aoClicar: function () { moverRegraParaPasta(tela, entrada.id, nome); } });
    }
    return itens;
  }

  function pastaAtualDe(tela, entrada) {
    if (entrada.tipo === "regra") return tela.lugarDe(entrada.id);
    var achado = H.achar(tela.arvore, entrada.id);
    return achado && achado.pai ? achado.pai.id : "";
  }

  /* Mover na tela: a árvore (nós da mesa) e a preferência de lugar e
     posição (habilidades das regras), numa operação só. */
  function moverNaTela(tela, entrada, pastaId, indice) {
    var r;
    if (tela.org && O()) {
      r = O().moverNaApresentacao({
        arvore: tela.arvore, org: tela.org,
        regrasDe: tela.regrasDe,
        pastaDaRegra: tela.lugarDe,
      }, entrada, pastaId, indice);
    } else if (O()) {
      r = entrada.tipo === "no" ? O().moverNaArvore(tela.arvore, entrada.id, pastaId, indice) : { ok: false, motivo: "" };
    } else {
      r = { ok: false, motivo: "" };
    }
    if (!r.ok) {
      if (r.motivo) UI.avisoAtencao(r.motivo);
      return r;
    }
    tela.ctx.alterou();
    tela.ctx.redesenhar();
    return r;
  }

  function passoNaTela(tela, entrada, direcao) {
    var pastaId = pastaAtualDe(tela, entrada);
    var lista = entradas(tela, pastaId);
    var i = -1;
    lista.forEach(function (e, k) { if (e.tipo === entrada.tipo && e.id === entrada.id) i = k; });
    var j = i + (direcao < 0 ? -1 : 1);
    if (i < 0 || j < 0 || j >= lista.length) {
      return { ok: false, motivo: direcao < 0 ? "Já é o primeiro desta pasta." : "Já é o último desta pasta." };
    }
    return moverNaTela(tela, entrada, pastaId, j);
  }

  function moverRegraParaPasta(tela, aqId, nome) {
    var destinos = H.destinosPossiveis(tela.arvore, null);
    var atual = tela.lugarDe(aqId);
    var escolhido = atual;
    var seletor = UI.campo({
      rotulo: "Mostrar em",
      tipo: "selecao",
      valor: atual || "",
      opcoes: destinos.map(function (d) { return { valor: d.id || "", rotulo: d.caminho }; }),
      aoMudar: function (v) { escolhido = v; },
    });
    UI.modal({
      titulo: "Mover " + nome,
      conteudo: [
        seletor,
        el("p.t-mini", { texto: "Muda só onde esta habilidade aparece. A aquisição, os efeitos e a versão personalizada continuam como estão." }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Mover", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var destino = escolhido || seletor.entrada.value || "";
            fechar();
            moverNaTela(tela, { tipo: "regra", id: aqId }, destino, entradas(tela, destino).length);
          },
        },
      ],
    });
  }

  /* O arraste na árvore inteira: um nó da mesa vai para qualquer pasta
     que o aceite (nunca para dentro de si mesmo ou de um descendente, e
     nunca mais fundo do que o modelo guarda); uma habilidade das regras,
     para qualquer pasta. */
  function ligarArraste(tela, raiz) {
    if (!tela.arrastar) return raiz;
    return A().ligar(raiz, {
      podeSoltar: function (item, destino) {
        var pastaId = destino.lista === RAIZ ? "" : destino.lista;
        if (item.tipo === "no") return O().podeMoverNaArvore(tela.arvore, item.id, pastaId);
        if (item.tipo === "regra") {
          if (!tela.org) return { ok: false, motivo: "" };
          if (pastaId && !H.achar(tela.arvore, pastaId)) return { ok: false, motivo: "A pasta não existe mais." };
          return { ok: true };
        }
        return { ok: false, motivo: "" };
      },
      aoSoltar: function (item, destino) {
        moverNaTela(tela, { tipo: item.tipo, id: item.id }, destino.lista === RAIZ ? "" : destino.lista, destino.indice);
      },
      aoTeclado: function (item, direcao) {
        return passoNaTela(tela, { tipo: item.tipo, id: item.id }, direcao);
      },
    });
  }

  function habilidade(tela, no, profundidade) {
    var ctx = tela.ctx;
    var acoes = ctx.emEdicao() ? [
      UI.menu([
        { rotulo: "Editar", aoClicar: function () { editar(ctx, no, null); } },
        { rotulo: "Mover", aoClicar: function () { mover(ctx, no); } },
      ].concat(opcoesDeOrdem(tela, { tipo: "no", id: no.id }, no.nome), [
        { rotulo: "Enviar à biblioteca", aoClicar: function () { paraBiblioteca(ctx, no); } },
        "separador",
        { rotulo: "Remover", perigo: true, aoClicar: function () { remover(ctx, no); } },
      ]), { rotulo: "Opções de " + no.nome, icone: "tresPontos" }),
    ] : null;

    var texto = el("p.habilidade__texto", {
      class: no.negrito ? "habilidade__texto--negrito" : "",
      texto: no.texto || "Sem descrição.",
    });

    var etiqueta = UI.etiquetaColorida(no.etiqueta);
    var caixa = UI.recolhivel({
      titulo: no.nome,
      /* A etiqueta fica logo abaixo do nome, à vista com o cartão
         fechado, e antes do texto. */
      subtitulo: etiqueta ? [etiqueta] : null,
      extra: no.origem || "",
      conteudo: [texto],
      acoes: acoes,
      alca: tela.arrastar ? A().alca({ id: no.id, rotulo: no.nome }) : null,
    });

    /* A cor é aplicada como VALOR de propriedade, nunca concatenada
       numa string de CSS — e já veio validada como hexadecimal pelo
       modelo. É o que impede um texto vindo de importação de virar
       declaração de estilo. */
    if (no.cor) {
      caixa.dataset.cor = "sim";
      caixa.style.setProperty("border-left-color", no.cor);
    }

    return caixa;
  }

  /* =================================================================
     PASTAS
     ================================================================= */

  async function novaPasta(ctx, paiId) {
    var nome = await UI.pedirTexto({
      titulo: "Nova pasta", rotulo: "Nome da pasta", valor: "", limite: 80,
    });
    if (nome === null) return;

    H.inserir(ctx.ficha.habilidades, H.criarPasta(nome || "Nova pasta"), paiId);
    ctx.alterou();
    ctx.redesenhar();
  }

  async function renomear(ctx, no) {
    var nome = await UI.pedirTexto({
      titulo: "Renomear", rotulo: "Nome", valor: no.nome, limite: 80,
    });
    if (nome === null) return;
    no.nome = U.aparar(nome, 80) || no.nome;
    ctx.alterou();
    ctx.redesenhar();
  }

  /* Excluir pasta com conteúdo NÃO apaga em silêncio. A janela diz
     quantas habilidades estão lá dentro e oferece manter. */
  async function excluirPasta(ctx, no) {
    var conteudo = H.conteudoDaPasta(no);

    if (!conteudo.habilidades && !conteudo.pastas) {
      var vazia = await UI.confirmar({
        titulo: "Excluir " + no.nome + "?",
        texto: "A pasta está vazia e será removida.",
        rotuloConfirmar: "Excluir", perigo: true,
      });
      if (!vazia) return;
      H.remover(ctx.ficha.habilidades, no.id);
      ctx.alterou();
      ctx.redesenhar();
      return;
    }

    UI.modal({
      titulo: "Excluir " + no.nome + "?",
      conteudo: [
        el("p", {
          texto: "Esta pasta tem " + conteudo.habilidades + " habilidade(s)" +
                 (conteudo.pastas ? " e " + conteudo.pastas + " subpasta(s)" : "") + ".",
        }),
        el("p.t-mini", { texto: "Você pode manter o conteúdo, que sobe um nível, ou apagar tudo junto." }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Apagar tudo", classe: "r-botao--perigo",
          aoClicar: function (fechar) {
            H.remover(ctx.ficha.habilidades, no.id);
            fechar(); ctx.alterou(); ctx.redesenhar();
          },
        },
        {
          rotulo: "Manter conteúdo", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            H.esvaziarPara(ctx.ficha.habilidades, no.id);
            fechar(); ctx.alterou(); ctx.redesenhar();
          },
        },
      ],
    });
  }

  /* =================================================================
     MOVER E REORDENAR
     ================================================================= */

  function mover(ctx, no) {
    var destinos = H.destinosPossiveis(ctx.ficha.habilidades, no.id);
    var escolhido = "";

    var seletor = UI.campo({
      rotulo: "Mover para",
      tipo: "selecao",
      valor: "",
      opcoes: destinos.map(function (d) {
        return { valor: d.id || "", rotulo: d.caminho };
      }),
      aoMudar: function (v) { escolhido = v; },
    });

    UI.modal({
      titulo: "Mover " + no.nome,
      conteudo: [
        seletor,
        el("p.t-mini", {
          texto: "Uma pasta não aparece na lista se for ela mesma ou algo dentro dela — mover para lá desligaria o ramo da árvore.",
        }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Mover", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var destino = escolhido || seletor.entrada.value;
            if (!H.mover(ctx.ficha.habilidades, no.id, destino || null)) {
              UI.avisoErro("Não foi possível mover para lá.");
              return;
            }
            fechar(); ctx.alterou(); ctx.redesenhar();
          },
        },
      ],
    });
  }


  /* =================================================================
     CRIAR E EDITAR
     ================================================================= */

  /* O formulário de habilidade. Serve para criar e editar habilidades da
     árvore e — na ficha de Ordem — para personalizar uma habilidade
     oficial. Um formulário só: dois iguais seriam duas listas de campos
     para manter em sincronia.

     opcoes: { titulo, atual, antes, depois, rotuloSalvar, aoSalvar }
     `aoSalvar(dados, fechar)` recebe { nome, origem, texto, cor,
     negrito, etiqueta } e decide o que fazer. Cancelar não chama nada:
     nenhum objeto é tocado antes de "Salvar". */
  function editorDeHabilidade(opcoes) {
    var o = opcoes || {};
    var atual = o.atual || {};
    var cor = H.corValida(atual.cor);
    var negrito = !!atual.negrito;
    var etiqueta = U.normalizarEtiqueta(atual.etiqueta);

    var nome = UI.campo({ rotulo: "Nome", valor: atual.nome, limite: 120 });
    var origem = UI.campo({
      rotulo: "Origem", valor: atual.origem, limite: 60,
      ajuda: "De onde ela vem: classe, trilha, item, ritual… Texto livre.",
    });
    var texto = UI.campo({
      rotulo: "Texto", tipo: "area", valor: atual.texto, linhas: 6, limite: 8000,
    });

    var campoEtiqueta = UI.campoEtiqueta({
      valor: etiqueta,
      aoMudar: function (v) { etiqueta = v; },
    });

    var seletorCor = UI.seletorDeCor({
      rotulo: "Cor de contorno",
      valor: cor,
      aoMudar: function (v) { cor = v; },
    });

    var marcaNegrito = el("label.r-marca", {}, [
      el("input", {
        type: "checkbox", checked: negrito,
        onchange: function (ev) { negrito = ev.target.checked; },
      }),
      el("span", { texto: "Texto em negrito" }),
    ]);

    /* Ficha de Ordem: os efeitos na conta (Defesa, atributo, Esquiva…). */
    var blocoEfeitos = o.comEfeitosOrdem && global.RAMAEditorDeEfeitosOrdem ? global.RAMAEditorDeEfeitosOrdem.bloco({ efeitos: atual.efeitosOrdem || [] }) : null;

    var salvando = false;

    UI.modal({
      titulo: o.titulo || "Editar habilidade",
      largo: true,
      conteudo: el("div.pilha", {}, [].concat(o.antes || [], [
        nome,
        campoEtiqueta,
        origem,
        texto,
        blocoEfeitos ? blocoEfeitos.el : null,
        marcaNegrito,
        seletorCor,
        el("p.t-mini", {
          texto: "A cor é um detalhe de contorno. Ela nunca é a única forma de identificar a habilidade — nome e origem continuam valendo.",
        }),
      ], o.depois || [])),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: o.rotuloSalvar || "Salvar",
          classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            if (salvando) return;
            var valor = nome.entrada.value.trim();
            if (!valor) { nome.marcarErro("Informe um nome."); nome.entrada.focus(); return; }
            nome.marcarErro("");

            salvando = true;
            try {
              await o.aoSalvar({
                nome: valor,
                origem: origem.entrada.value.trim(),
                texto: texto.entrada.value,
                cor: cor,
                negrito: negrito,
                etiqueta: etiqueta,
                efeitosOrdem: blocoEfeitos ? blocoEfeitos.valor() : (atual.efeitosOrdem || []),
              }, fechar);
            } finally {
              salvando = false;
            }
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  function editar(ctx, no, pastaId) {
    var criando = !no;
    var atual = no || H.criarHabilidade({});
    var base = U.copiar(atual);

    var guardarNaBiblioteca = criando;
    var marcaBiblioteca = criando ? el("label.r-marca", {}, [
      el("input", {
        type: "checkbox", checked: true,
        onchange: function (ev) { guardarNaBiblioteca = ev.target.checked; },
      }),
      el("span", { texto: "Guardar também na biblioteca Homebrew" }),
    ]) : null;

    editorDeHabilidade({
      titulo: criando ? "Nova habilidade" : "Editar habilidade",
      atual: atual,
      comEfeitosOrdem: !!(global.RAMAFicha && global.RAMAFicha.ehDeOrdem(ctx.ficha)),
      depois: [marcaBiblioteca],
      rotuloSalvar: criando ? "Criar" : "Salvar",
      aoSalvar: async function (dados, fechar) {
        if (ctx.podeEditar && !ctx.podeEditar()) { UI.avisoAtencao("Você não pode mais editar esta ficha. Nada foi gravado.", { duracao: 12000 }); return; }
        var montada = Object.assign({}, dados, { origemHabilidadeId: atual.origemHabilidadeId || null });

        if (criando) {
          var nova = H.criarHabilidade(montada);
          nova.adicionadoEm = U.agoraISO();
          H.inserir(ctx.ficha.habilidades, nova, pastaId);
          ctx.alterou();
          fechar();
          ctx.redesenhar();
          if (guardarNaBiblioteca) await paraBiblioteca(ctx, nova, true);
          return;
        }

        /* A etiqueta só existe quando tem texto: tirá-la precisa apagar
           o campo, e Object.assign sozinho não apaga nada. */
        var achado = H.achar(ctx.ficha.habilidades, base.id);
        if (!achado) { UI.avisoAtencao("A habilidade foi removida em outro lugar enquanto você editava. Nada foi gravado.", { duracao: 12000 }); return; }
        var vivo = achado.no;
        var pronta = H.criarHabilidade(montada);
        if (!("etiqueta" in pronta)) pronta.etiqueta = undefined;
        pronta = U.juntarEdicao(base, pronta, vivo);
        delete vivo.etiqueta;
        Object.assign(vivo, pronta, { id: vivo.id });
        if (vivo.etiqueta === undefined) delete vivo.etiqueta;
        ctx.alterou();
        fechar();
        ctx.redesenhar();
      },
    });
  }

  async function remover(ctx, no) {
    var certeza = await UI.confirmar({
      titulo: "Remover " + no.nome + "?",
      texto: "A habilidade sai desta ficha.",
      detalhe: "A cópia guardada na biblioteca, se houver, continua lá.",
      rotuloConfirmar: "Remover", perigo: true,
    });
    if (!certeza) return;

    H.remover(ctx.ficha.habilidades, no.id);
    ctx.alterou();
    ctx.redesenhar();
  }

  /* =================================================================
     BIBLIOTECA
     -----------------------------------------------------------------
     Mesma relação que já vale para o inventário: MODELO e CÓPIA. O que
     entra na ficha tem id próprio e guarda só o rastro de onde veio.
     ================================================================= */

  /* `gravacao`: só pelo botão do aviso (`retomar`, da resposta). Vai a
     habilidade como está na ficha agora. */
  async function paraBiblioteca(ctx, no, silencioso, gravacao) {
    var g = gravacao || global.RAMAApi.gravacaoDaFicha(ctx.personagemId + "|habilidade|" + no.id);
    no = (H.achar(ctx.ficha.habilidades, no.id) || {}).no || no;
    var registro = H.normalizarHabilidade(no);
    registro.tipo = "habilidade";
    if (no.origemHabilidadeId) registro.id = no.origemHabilidadeId; else delete registro.id;

    var r = await global.RAMAApi.salvarHomebrew(registro, g);
    if (!r.ok) {
      if (!silencioso || r.gravacaoIncerta) UI.avisoDeFalha(r, "envio para a biblioteca", { daFicha: true, nome: no.nome, tentarDeNovo: function () { paraBiblioteca(ctx, no, false, r.retomar); } });
      return;
    }

    var id = r.dados.id, naFicha = (H.achar(ctx.ficha.habilidades, no.id) || {}).no;
    if (naFicha && naFicha.origemHabilidadeId !== id) {
      naFicha.origemHabilidadeId = id;
      ctx.alterou();
    }

    if (!silencioso) UI.avisoDeGuardado(r, no.nome, no.nome + " foi guardada na biblioteca.");
  }

  /* Grava uma habilidade na biblioteca Homebrew da conta, SEMPRE
     privada, e devolve o id do registro (ou null). É o "Salvar na minha
     biblioteca" de uma versão personalizada: a ficha continua com a
     própria cópia, e editar o registro depois não muda a ficha.
     `gravacao` é a de RAMAApi.gravacaoDaFicha; `tentarDeNovo(retomar)`, o
     que o botão do aviso faz. */
  async function paraBibliotecaPrivada(dados, idExistente, gravacao, tentarDeNovo) {
    var registro = H.normalizarHabilidade(H.criarHabilidade(dados));
    registro.tipo = "habilidade";
    registro.visibilidade = "privado";
    registro.origemHabilidadeId = null;
    if (idExistente) registro.id = idExistente; else delete registro.id;

    var r = await global.RAMAApi.salvarHomebrew(registro, gravacao);
    if (!r.ok) { UI.avisoDeFalha(r, "envio para a biblioteca", { daFicha: true, nome: registro.nome, tentarDeNovo: function () { tentarDeNovo(r.retomar); } }); return null; }
    return r;
  }

  /* Na ficha de Ordem a janela tem duas origens: os livros e a Homebrew.
     Na universal, só a Homebrew — o R.A.M.A. não traz catálogo pronto
     para nenhum outro sistema. */
  function daBiblioteca(ctx, pastaId) {
    if (bibliotecaOficial && global.RAMAOrdemBiblioteca) {
      daBibliotecaDeOrdem(ctx, pastaId, bibliotecaOficial);
      return;
    }
    daHomebrew(ctx, pastaId);
  }

  async function lerHomebrew() {
    var [minhas, publicas] = await Promise.all([
      global.RAMAApi.listarHomebrew({ escopo: "meus", tipo: "habilidade" }),
      global.RAMAApi.listarHomebrew({ escopo: "publicos", tipo: "habilidade" }),
    ]);

    if (!minhas.ok) return { falha: minhas };

    return {
      registros: (minhas.dados || []).map(function (h) { return Object.assign({ escopo: "minha" }, h); })
        .concat(((publicas.ok && publicas.dados) || []).map(function (h) { return Object.assign({ escopo: "geral" }, h); })),
    };
  }

  async function daHomebrew(ctx, pastaId) {
    var aviso = UI.aviso("Consultando biblioteca…", { duracao: 30000 });
    var lido = await lerHomebrew();
    aviso();

    if (lido.falha) { UI.avisoDeFalha(lido.falha, "leitura da biblioteca"); return; }

    if (!lido.registros.length) {
      UI.modal({
        titulo: "Nenhuma habilidade disponível",
        conteudo: [
          el("p", { texto: "Você ainda não guardou habilidades na biblioteca, e nenhuma foi publicada." }),
          el("p.t-mini", {
            texto: "As habilidades GERAIS são as que outras contas publicaram. O R.A.M.A. não traz nenhuma pronta — o catálogo é o que vocês criarem.",
          }),
        ],
        botoes: [{ rotulo: "Entendi", classe: "r-botao--principal" }],
      });
      return;
    }

    var m = UI.modal({
      titulo: "Trazer da biblioteca",
      largo: true,
      conteudo: listaDeHomebrew(ctx, lido.registros, pastaId, function () { m.fechar(); }),
      botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }],
    });
  }

  /* Busca, escopo e a lista de registros da Homebrew. */
  function listaDeHomebrew(ctx, registros, pastaId, fechar) {
    var filtro = "";
    var escopo = "";
    var lista = el("div.pilha--curta", { class: "pilha" });

    function pintar() {
      var chave = U.chaveDeBusca(filtro);
      var visiveis = registros.filter(function (h) {
        if (escopo && h.escopo !== escopo) return false;
        if (!chave) return true;
        return U.chaveDeBusca(h.nome + " " + (h.origem || "")).indexOf(chave) >= 0;
      });

      U.trocar(lista, visiveis.length
        ? visiveis.map(function (h) {
            return el("button.r-cartao", {
              type: "button",
              estilo: { textAlign: "left", width: "100%", cursor: "pointer" },
              onclick: function () { trazer(ctx, h, pastaId); fechar(); },
            }, [
              el("div.faixa.faixa--entre", {}, [
                el("span.t-forte", { texto: h.nome }),
                el("span.r-etiqueta", { texto: h.escopo === "geral" ? "Geral" : "Minha" }),
              ]),
              h.origem ? el("p.t-mini", { texto: h.origem }) : null,
              h.texto ? el("p.t-mini", { texto: String(h.texto).slice(0, 160) }) : null,
            ]);
          })
        : el("p.t-mini", { texto: "Nada corresponde à busca." })
      );
    }

    pintar();

    return el("div.pilha", {}, [
      el("div.filtros", {}, [
        el("div.r-busca", {}, [
          el("span.r-busca__marca", {}, [UI.simbolo("busca")]),
          el("input.r-entrada", {
            type: "search", placeholder: "Buscar habilidade", "aria-label": "Buscar habilidade",
            oninput: function (ev) { filtro = ev.target.value; pintar(); },
          }),
        ]),
        el("div.filtros__grupo", { role: "group", "aria-label": "Escopo" },
          [{ v: "", r: "Todas" }, { v: "minha", r: "Minhas" }, { v: "geral", r: "Gerais" }].map(function (op) {
            return el("button.filtro", {
              type: "button",
              "aria-pressed": String(escopo === op.v),
              texto: op.r,
              onclick: function (ev) {
                escopo = op.v;
                U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
                  b.setAttribute("aria-pressed", String(b === ev.target));
                });
                pintar();
              },
            });
          })
        ),
      ]),
      lista,
      el("p.t-mini", {
        texto: "A habilidade entra na ficha como cópia. Editá-la aqui não muda o modelo, e editar o modelo não muda esta ficha.",
      }),
    ]);
  }

  /* =================================================================
     BIBLIOTECA DE ORDEM PARANORMAL
     -----------------------------------------------------------------
     Duas origens no topo — os livros e a Homebrew — e, nos livros, uma
     aba por classe, os poderes gerais e os paranormais. A aba da classe
     da ficha abre primeiro.

     Poderes de classe, gerais, paranormais e de trilha entram VALENDO, como
     aquisição extra. O resto dos livros entra como cópia de texto; a
     janela diz isso, e avisa quando a habilidade já está na ficha.
     ================================================================= */

  function daBibliotecaDeOrdem(ctx, pastaId, fonte) {
    var B = global.RAMAOrdemBiblioteca;
    var P = global.RAMAOrdemPoderes;
    var estado = { origem: "oficial", aba: B.abaInicial(fonte.classe), busca: "", filtros: {}, rolagemAbas: 0, focarAba: false };
    var homebrew = null;
    var janela = el("div.pilha.biblioteca");
    var m;

    function fechar() { m.fechar(); }

    /* Nome → de onde ele já está na ficha: pelas regras ou à mão. */
    function nomesNaFicha() {
      var mapa = {};
      (function andar(filhos) {
        (filhos || []).forEach(function (no) {
          if (no.tipo === H.TIPO_PASTA) andar(no.filhos);
          else mapa[U.chaveDeBusca(no.nome)] = "arvore";
        });
      })(ctx.ficha.habilidades.filhos);
      (fonte.nomes || []).forEach(function (n) { mapa[U.chaveDeBusca(n)] = "regras"; });
      /* Poderes concedidos pelo fluxo de Intenção (v2.31): a cópia de
         texto não os concede de novo. */
      var o = ctx.ficha.ordem;
      ((o && o.intencao && o.intencao.poderes) || []).forEach(function (pi) {
        var e = P.poder(pi.chave);
        if (e) mapa[U.chaveDeBusca(e.nome)] = "intencao";
      });
      /* O poder de Sacrifício concedido pelo estigma (v2.33). */
      var ps = o && global.RAMAOrdemArquivo3 ? global.RAMAOrdemArquivo3.poderDeSacrificio(o) : null;
      if (ps) mapa[U.chaveDeBusca(ps.entrada.nome)] = "sacrificio";
      return mapa;
    }

    var ROTULO_JA = { regras: "já vem pelas regras", arvore: "já na ficha", intencao: "concedido na Intenção", sacrificio: "concedido pelo estigma" };

    function pintar() {
      U.trocar(janela, [
        el("div.biblioteca-origens", { role: "group", "aria-label": "Origem das habilidades" }, [
          botaoOrigem("oficial", "Ordem Paranormal"),
          botaoOrigem("homebrew", "Homebrew"),
        ]),
        estado.origem === "oficial" ? painelOficial() : painelHomebrew(),
      ]);
    }

    function botaoOrigem(chave, rotulo) {
      return el("button.biblioteca-origem", {
        type: "button",
        "aria-pressed": String(estado.origem === chave),
        texto: rotulo,
        onclick: function () {
          if (estado.origem === chave) return;
          estado.origem = chave;
          pintar();
        },
      });
    }

    function painelOficial() {
      var naFicha = nomesNaFicha();
      var lista = el("div.biblioteca-lista");
      var contagem = el("p.t-mini", { "aria-live": "polite" });
      var todas = B.secoes(estado.aba);
      var opcoes = B.opcoesDeFiltro(todas);
      /* Trocar de aba mantém só as seleções que existem nesta aba. */
      estado.filtros = B.filtrosCompativeis(estado.filtros, opcoes);

      function filtrando() {
        return !!(estado.busca || Object.keys(estado.filtros).some(function (k) { return estado.filtros[k]; }));
      }

      function limpar() {
        estado.busca = "";
        estado.filtros = {};
        busca.value = "";
        U.$$("select", seletores).forEach(function (s) { s.value = ""; });
        pintarLista();
        busca.focus();
      }

      function pintarLista() {
        var rolagem = lista.scrollTop;
        var secoes = B.filtrar(todas, estado.busca, estado.filtros);
        var total = secoes.reduce(function (n, s) { return n + s.entradas.length; }, 0);
        contagem.textContent = total + " habilidade(s)" + (filtrando() ? " com a busca e os filtros nesta aba." : " nesta aba.");
        botaoLimpar.hidden = !filtrando();
        U.trocar(lista, secoes.length
          ? secoes.map(function (s) { return secao(s, naFicha); })
          : el("div.pilha--curta.biblioteca-vazio", { class: "pilha" }, [
              el("p.t-mini", { texto: "Nada corresponde à busca e aos filtros nesta aba." }),
              filtrando() ? el("button.r-botao.r-botao--mini", { type: "button", texto: "Limpar busca e filtros", onclick: limpar }) : null,
            ]));
        lista.scrollTop = rolagem;
      }

      var abas = el("div.r-abas.r-abas--rolavel.biblioteca-abas", { role: "group", "aria-label": "Categoria" },
        B.ABAS.map(function (a, i) {
          return el("button.r-aba", {
            type: "button",
            "aria-pressed": String(a.chave === estado.aba),
            "data-aba": a.chave,
            texto: a.rotulo,
            onclick: function () { trocarAba(a.chave); },
            onkeydown: function (ev) {
              /* Setas e Home/End andam pelas categorias. */
              var alvo = ev.key === "ArrowRight" ? i + 1 : ev.key === "ArrowLeft" ? i - 1 : ev.key === "Home" ? 0 : ev.key === "End" ? B.ABAS.length - 1 : null;
              if (alvo === null || alvo < 0 || alvo >= B.ABAS.length) return;
              ev.preventDefault();
              trocarAba(B.ABAS[alvo].chave);
            },
          });
        }));
      abas.addEventListener("scroll", function () { estado.rolagemAbas = abas.scrollLeft; }, { passive: true });

      function trocarAba(chave) {
        estado.rolagemAbas = abas.scrollLeft;
        if (estado.aba === chave) return;
        estado.aba = chave;
        estado.focarAba = true;
        pintar();
      }

      var busca = el("input.r-entrada", {
        type: "search", placeholder: estado.aba === "origens" ? "Buscar por poder ou origem" : "Buscar por nome ou efeito", "aria-label": "Buscar habilidade oficial",
        value: estado.busca,
        oninput: function (ev) { estado.busca = ev.target.value; pintarLista(); },
      });

      function seletor(chave, rotulo, lista0, todosRotulo) {
        if (!lista0 || lista0.length < 2 && !(lista0.length === 1 && estado.filtros[chave])) return null;
        return el("label.ordenacao", {}, [
          el("span.ordenacao__rotulo", { texto: rotulo }),
          el("select.r-selecao", {
            "aria-label": rotulo,
            onchange: function (ev) { estado.filtros[chave] = ev.target.value; pintarLista(); },
          }, [el("option", { value: "", texto: todosRotulo })].concat(lista0.map(function (o) {
            return el("option", { value: o.valor, texto: o.rotulo, selected: estado.filtros[chave] === o.valor });
          }))),
        ]);
      }

      var seletores = el("div.faixa.biblioteca-filtros", { role: "group", "aria-label": "Filtros" }, [
        seletor("livro", "Livro", opcoes.livro, "Todos os livros"),
        seletor("elemento", "Elemento", opcoes.elemento, "Todos os elementos"),
        seletor("tipo", "Tipo", opcoes.tipo, "Todos os tipos"),
        seletor("trilha", "Trilha", opcoes.trilha, "Todas"),
      ].filter(Boolean));
      var botaoLimpar = el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Limpar busca e filtros", onclick: limpar });

      pintarLista();

      /* Depois de montar: a faixa volta à posição de antes e a categoria
         escolhida fica visível (e com o foco, se veio do teclado). */
      setTimeout(function () {
        abas.scrollLeft = estado.rolagemAbas;
        var ativa = abas.querySelector('[aria-pressed="true"]');
        if (ativa) {
          /* Pelas caixas na tela: offsetLeft depende de quem é o pai
             posicionado, e a faixa não é. */
          var ca = ativa.getBoundingClientRect(), cf = abas.getBoundingClientRect();
          if (ca.left < cf.left || ca.right > cf.right) {
            abas.scrollLeft += (ca.left - cf.left) - (cf.width - ca.width) / 2;
          }
          estado.rolagemAbas = abas.scrollLeft;
          if (estado.focarAba) { ativa.focus({ preventScroll: true }); estado.focarAba = false; }
        }
      }, 0);

      return el("div.pilha", {}, [
        abas,
        el("div.r-busca", {}, [el("span.r-busca__marca", {}, [UI.simbolo("busca")]), busca]),
        seletores.childNodes.length ? seletores : null,
        el("p.t-mini", {
          texto: estado.aba === "sacrificio"
              ? "Consulta e cópia de texto. Trazer daqui NÃO concede o poder: ele vem do estigma registrado pela mesa no painel do Arquivos Secretos 3 (regra opcional Poderes de Sacrifício)."
              : "Poderes de classe, gerais, paranormais e de trilha entram valendo, sem ocupar vaga da Progressão. O resto entra como texto, para consulta.",
        }),
        el("div.faixa.faixa--entre", {}, [contagem, botaoLimpar]),
        lista,
      ]);
    }

    function secao(s, naFicha) {
      return el("section.biblioteca-secao", {}, [
        el("h3.t-rotulo", { texto: s.titulo }),
        s.nota ? el("p.t-mini", { texto: s.nota }) : null,
        el("div.biblioteca-grade", {}, s.entradas.map(function (x) { return cartao(x, naFicha); })),
      ]);
    }

    function cartao(x, naFicha) {
      var p = x.entrada;
      var ja = naFicha[U.chaveDeBusca(p.nome)] || "";
      var reqs = B.requisitos(p);
      var niveis = B.estagios(p);

      return el("button.criacao-opcao.escolha-cartao", {
        type: "button",
        "aria-label": "Trazer " + p.nome + (ja ? ", já está na ficha" : "") + ". " + p.resumo,
        onclick: function () { escolher(x, ja); },
      }, [
        el("span.criacao-opcao__nome", { texto: p.nome }),
        el("span.escolha-marcas", {}, [
          el("span.etiqueta", { texto: B.origem(p, x.classe) }),
          el("span.etiqueta", { texto: B.ROTULO_FONTE[p.fonte] || p.fonte }),
          ja ? el("span.etiqueta.etiqueta--calculo", { texto: ROTULO_JA[ja] || "já na ficha" }) : null,
        ]),
        el("span.criacao-opcao__texto.escolha-cartao__resumo", { texto: p.resumo }),
        p.intencao ? el("span.criacao-opcao__texto", { texto: B.detalhesDeIntencao(p).join(" ") }) : null,
        p.sacrificio && B.detalhesDeSacrificio ? el("span.criacao-opcao__texto", { texto: B.detalhesDeSacrificio(p).join(" ") }) : null,
        niveis.length ? el("span.criacao-opcao__texto", { texto: niveis.join(" · ") }) : null,
        P.temAfinidade(p) ? el("span.criacao-opcao__texto", { texto: "Afinidade: " + P.textoDaAfinidade(p) }) : null,
        reqs.length ? el("span.criacao-opcao__fonte", { texto: "Pré-requisitos: " + reqs.join("; ") }) : null,
        el("span.criacao-opcao__fonte", { texto: P.referencia(p, x.classe) }),
      ]);
    }

    async function escolher(x, ja) {
      /* Um poder dos livros entra sempre valendo. Se só havia a
         cópia de texto dele, intacta, o poder de verdade toma o lugar. */
      if ((!ja || ja === "arvore" || ja === "regras") && fonte.registrarExtra && ["classe", "geral", "paranormal", "trilha"].indexOf(x.entrada.tipo) >= 0) {
        fechar();
        fonte.registrarExtra(x.entrada.chave, ja === "regras", function () {
          var modelo = B.modelo(x.entrada, x.classe);
          H.todasAsHabilidades(ctx.ficha.habilidades).forEach(function (h) {
            if (h.nome === modelo.nome && U.aparar(h.texto) === U.aparar(modelo.texto)) H.remover(ctx.ficha.habilidades, h.id);
          });
        });
        return;
      }
      if (x.entrada.tipo === "sacrificio" && !ja) {
        var okS = await UI.confirmar({
          titulo: "Trazer " + x.entrada.nome + "?",
          texto: "Entra uma cópia de texto, para consulta. Ela NÃO concede o poder e não soma nada nas contas.",
          detalhe: "O poder com efeito vem do estigma registrado pela mesa no painel do Arquivos Secretos 3, com a regra opcional Poderes de Sacrifício ligada.",
          rotuloConfirmar: "Trazer a cópia",
        });
        if (!okS) return;
      }
      if (x.entrada.tipo === "intencao" && !ja) {
        var okI = await UI.confirmar({
          titulo: "Trazer " + x.entrada.nome + "?",
          texto: "Entra uma cópia de texto, para consulta. Ela NÃO concede o poder, NÃO registra o contato com a Coroa de Espinhos e não soma nada nas contas.",
          detalhe: "O poder com efeito é concedido pela mesa na seção Intenção da aba Habilidades, com a regra opcional Poderes de Intenção ligada.",
          rotuloConfirmar: "Trazer a cópia",
        });
        if (!okI) return;
      }
      if (x.entrada.tipo === "origem" && !ja) {
        var ok = await UI.confirmar({
          titulo: "Trazer " + x.entrada.nome + "?",
          texto: "Entra uma cópia de texto, para consulta ou personalização. Ela NÃO troca a origem do personagem nem concede o benefício de " +
            x.entrada.origemNome + " — o poder que vale é o da origem escolhida na aba Geral.",
          rotuloConfirmar: "Trazer a cópia",
        });
        if (!ok) return;
      }
      if (ja) {
        var certeza = await UI.confirmar({
          titulo: "Trazer " + x.entrada.nome + " de novo?",
          texto: ja === "regras"
            ? "Ela já está na lista pelas regras da ficha (aba Progressão). A cópia seria só texto, repetido."
            : ja === "intencao"
              ? "Este poder já foi concedido pela seção Intenção. A cópia seria só texto: não concede de novo nem duplica os efeitos."
              : ja === "sacrificio"
                ? "Este poder já vem do estigma da ficha. A cópia seria só texto: não concede de novo nem duplica os efeitos."
              : "Já existe uma habilidade com esse nome na ficha.",
          rotuloConfirmar: "Trazer mesmo assim",
        });
        if (!certeza) return;
      }
      fechar();
      trazer(ctx, B.modelo(x.entrada, x.classe), pastaId);
    }

    function painelHomebrew() {
      if (!homebrew) {
        homebrew = { carregando: true };
        lerHomebrew().then(function (r) {
          homebrew = r;
          if (estado.origem === "homebrew") pintar();
        });
      }
      if (homebrew.carregando) return UI.carregando("Consultando biblioteca", { forma: "lista", plana: true, retrato: false, linhas: 1, tamanho: "medio" });

      if (homebrew.falha) {
        return UI.erroDeTela(homebrew.falha, function () { homebrew = null; pintar(); });
      }

      if (!homebrew.registros.length) {
        return UI.vazio({
          titulo: "Nenhuma habilidade na Homebrew",
          texto: "Você ainda não guardou habilidades na biblioteca, e nenhuma foi publicada por outras contas.",
        });
      }

      return listaDeHomebrew(ctx, homebrew.registros, pastaId, fechar);
    }

    pintar();

    m = UI.modal({
      titulo: "Trazer da biblioteca",
      largo: true,
      conteudo: janela,
      botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }],
    });
  }

  function trazer(ctx, registro, pastaId) {
    var copia = H.copiarParaFicha(registro);
    if (!copia) { UI.avisoErro("Esta habilidade não pôde ser lida."); return; }
    /* Entrou na ficha agora — o carimbo do modelo, se houver, não vale. */
    copia.adicionadoEm = U.agoraISO();

    H.inserir(ctx.ficha.habilidades, copia, pastaId);
    ctx.alterou();
    ctx.redesenhar();
    UI.avisoOk(copia.nome + " entrou na ficha.");
  }

  global.RAMASecaoHabilidades = { aba: aba, editorDeHabilidade: editorDeHabilidade, paraBibliotecaPrivada: paraBibliotecaPrivada };
})(window);
