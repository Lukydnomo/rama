/* =====================================================================
   R.A.M.A. — Campanhas
   ---------------------------------------------------------------------
   A base, e só a base.

   Não existe ainda especificação para o lado do mestre — iniciativa,
   combate, monstros, convites, permissões. Inventar tudo isso agora
   significaria construir um sistema inteiro que depois teria de ser
   desfeito para caber no que a mesa realmente usa.

   O que existe aqui é o suficiente para o resto do sistema funcionar:
   uma campanha tem nome, descrição, data e os personagens que estão
   nela. A estrutura guarda `dadosJson`, então acrescentar sessões,
   NPCs ou o que vier não vai exigir mexer na planilha.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  var campanhas = [];
  var personagens = [];
  var painel = null;

  /* As excluídas que ainda têm o que tirar da planilha, como o servidor diz:
     [{ id, nome }]. `vez` é a das consultas que terminam isso. */
  var saida = { lista: [], vez: 0, andando: false };

  global.RAMAApp.iniciar("campanhas", async function () {
    painel = U.$("#painel-campanhas");
    await carregar();
  });

  async function carregar() {
    U.trocar(painel, [cabecalho(), UI.carregando("Consultando arquivo", { forma: "cartoes", capa: true, tamanho: "medio" })]);

    var [rc, rp] = await Promise.all([
      global.RAMAApi.listarCampanhas(),
      global.RAMAApi.listarPersonagens(),
    ]);

    if (!rc.ok) { U.trocar(painel, [cabecalho(), UI.erroDeTela(rc, carregar)]); return; }

    campanhas = rc.dados || [];
    personagens = (rp.ok && rp.dados) || [];
    saida.lista = rc.excluindo || [];
    desenhar();
    terminarExclusoes();
    /* v9.17: primeira apresentação, uma vez (js/movimento.js). */
    if (global.RAMAMovimento) global.RAMAMovimento.apresentar(painel.querySelector(".registros"));
  }

  function cabecalho() {
    return global.RAMAApp.titulo({
      titulo: "Campanhas",
      trilha: ["Arquivo // " + campanhas.length + " registro(s)"],
      acoes: [
        el("button.r-botao.r-botao--principal", {
          type: "button", texto: "+ Nova campanha", onclick: function () { editar(null); },
        }),
      ],
    });
  }

  /* =================================================================
     EXCLUSÃO QUE NÃO COUBE NUM PEDIDO SÓ
     -----------------------------------------------------------------
     Aceita a exclusão, a campanha já não existe para ninguém. O que era dela
     sai em pedaços, um a cada consulta da lista: enquanto houver o que tirar,
     esta página pede o seguinte. Fechar a página não perde nada, e a próxima
     visita, em qualquer aparelho, continua.
     ================================================================= */

  var MAX_VOLTAS = 40;

  async function terminarExclusoes() {
    var vez = ++saida.vez;
    for (var volta = 0; saida.lista.length && volta < MAX_VOLTAS; volta++) {
      saida.andando = true;
      desenharSaida();
      await new Promise(function (r) { setTimeout(r, 1200); });
      if (vez !== saida.vez) return;
      var r = await global.RAMAApi.listarCampanhas();
      if (vez !== saida.vez) return;
      if (!r.ok) break;
      saida.lista = r.excluindo || [];
    }
    saida.andando = false;
    desenharSaida();
  }

  function desenharSaida() {
    var lugar = painel.querySelector(".campanhas-saida"), nomes = saida.lista.map(function (c) { return "“" + c.nome + "”"; }).join(", ");
    if (!lugar) return;
    lugar.hidden = !nomes;
    U.trocar(lugar, !nomes ? null : [
      el("p", { texto: saida.andando ? "Terminando de excluir " + nomes + "…"
        : "Falta tirar uma parte do que era de " + nomes + ". A exclusão vale desde já, e a próxima visita a esta página continua." }),
      saida.andando ? null : el("button.r-botao.r-botao--mini", { type: "button", texto: "Continuar agora", onclick: terminarExclusoes }),
    ]);
  }

  function desenhar() {
    U.trocar(painel, [
      cabecalho(),
      el("div.campanhas-saida", { role: "status", hidden: true }),
      campanhas.length
        ? el("div.registros.registros--campanhas", {}, campanhas.map(cartao))
        : UI.vazio({
            titulo: "Nenhuma campanha",
            texto: "Crie uma campanha para reunir personagens, guardar documentos, acompanhar as rolagens da mesa e montar combates.",
            acao: { rotulo: "+ Nova campanha", aoClicar: function () { editar(null); } },
          }),
    ]);
  }

  function cartao(c) {
    var doGrupo = personagens.filter(function (p) { return p.campanhaId === c.id; });
    var destino = U.url("campanha/?id=" + encodeURIComponent(c.id));

    /* A capa da campanha no lugar das iniciais, quando ela existe. A
       listagem manda só a VERSÃO da imagem; quem desenha pede em lote e
       reaproveita o que o aparelho já tem — ver js/imagens.js. */
    function capaOuIniciais(campanha) {
      var caixa = el("span.r-avatar.r-avatar--quadrado", {
        "aria-hidden": "true", texto: U.iniciais(campanha.nome),
      });
      if (campanha.capaVersao && global.RAMAImagens) {
        global.RAMAImagens.aplicar(caixa, { tipo: "capa", id: campanha.id, versao: campanha.capaVersao });
      }
      return caixa;
    }

    /* Papel e visibilidade ficam à vista na lista: saber de cara se
       você é o mestre de uma mesa ou só um jogador nela evita abrir a
       campanha errada. */
    /* O sistema da campanha (v4.0), pelo registro: quem conduz tem o nome
       que o sistema dá (Mestre, Testemunha). Quem não participa de uma
       campanha pública não tem papel: a etiqueta "Pública" e a linha de
       contexto já dizem isso (antes saíam duas etiquetas "Pública"). */
    var doSistema = global.RAMASistemas.daCampanha(c).sistema;
    var espectador = c.papel === "espectador";
    var etiquetas = [
      el("span.r-etiqueta", { texto: doSistema.curto }),
      espectador ? null : el("span.r-etiqueta", {
        class: c.mestre ? "r-etiqueta--forte" : "",
        texto: c.papel === "mestre" ? doSistema.campanha.mestre : "Jogador",
      }),
      c.visibilidade === "publico"
        ? el("span.r-etiqueta", { texto: "Pública" })
        : null,
    ];

    /* O contexto diz o que falta a quem joga (vincular um personagem); a
       quem conduz, só quando há personagem dele na mesa. Ausência não
       vira texto. */
    var contexto = espectador
      ? "Você não participa"
      : (doGrupo.length
          ? doGrupo.length + " personagem(ns) seu(s) nesta campanha"
          : (c.mestre ? "" : "Nenhum personagem seu vinculado"));

    return el("div.r-cartao.registro", { estilo: { position: "relative" } }, [
      el("a.registro__link", { href: destino, "aria-label": "Abrir " + c.nome }),

      capaOuIniciais(c),

      /* Nome, sistema e papel identificam; o contexto vem logo abaixo; a
         descrição recua (duas linhas — inteira na Visão geral); data e
         código de registro por último, menores. */
      el("div.registro__corpo", {}, [
        el("span.registro__nome", { texto: c.nome }),
        el("div.registro__marcas", {}, etiquetas),
        contexto ? el("span.registro__campanha", { texto: contexto }) : null,
        c.descricao ? el("span.registro__descricao", { texto: c.descricao }) : null,
      ]),

      el("span.registro__data", {}, [
        el("span", { texto: U.dataCurta(c.criadoEm) }),
        el("span.registro__codigo", { texto: "Linha // " + U.codigoCurto(c.id) }),
      ]),

      c.mestre
        ? UI.menu([
            { rotulo: "Abrir", aoClicar: function () { location.href = destino; } },
            { rotulo: "Renomear", aoClicar: function () { editar(c); } },
            "separador",
            { rotulo: "Excluir", perigo: true, aoClicar: function () { excluir(c); } },
          ], { rotulo: "Opções de " + c.nome, icone: "tresPontos" })
        : null,
    ]);
  }

  /* =================================================================
     CRIAR E EDITAR
     ================================================================= */

  function editar(campanha) {
    var criando = !campanha;

    var nome = UI.campo({ rotulo: "Nome", valor: criando ? "" : campanha.nome, limite: 120 });
    var descricao = UI.campo({
      rotulo: "Descrição", tipo: "area", linhas: 3, limite: 4000,
      valor: criando ? "" : (campanha.descricao || ""),
      ajuda: "Opcional.",
    });

    var visibilidade = criando ? "privado" : campanha.visibilidade;
    /* O sistema é escolhido na criação, nunca suposto (v4.0). Trocar
       depois é em Configurações da campanha, com os impactos explicados. */
    var escolha = criando ? escolhaDeSistema() : null;

    /* Uma janela cria uma campanha só, e editar não passa por cima do que
       outra tela gravou enquanto ela estava aberta (UI.janelaDeRegistro). */
    var janela = UI.janelaDeRegistro({
      registro: campanha,
      campos: [
        { chave: "nome", rotulo: "Nome", valor: function () { return nome.entrada.value.trim(); } },
        { chave: "descricao", rotulo: "Descrição", valor: function () { return descricao.entrada.value.trim(); } },
        { chave: "visibilidade", rotulo: "Visibilidade", valor: function () { return visibilidade; }, mostrar: function (v) { return v === "publico" ? "Pública" : "Privada"; } },
        escolha ? { chave: "sistema", rotulo: "Sistema", valor: escolha.valor, mostrar: function (id) { return global.RAMASistemas.de(id).nome; } } : null,
      ],
      ler: function (c) {
        var v = { nome: c.nome || "", descricao: c.descricao || "", visibilidade: c.visibilidade === "publico" ? "publico" : "privado" };
        if (escolha) v.sistema = c.sistema;
        return v;
      },
      criar: function (v, operacao) { return global.RAMAApi.criarCampanha(v, operacao); },
      /* Ao criar, é o envio anterior desta janela, que tinha chegado. */
      gravar: async function (v, visto) {
        var decisao = global.RAMAApi.novaDecisao(visto.id, "config", null);
        var r = await global.RAMAApi.salvarCampanha(visto.id, visto.rev, v, decisao);
        return r.ok ? Object.assign({}, r, { dados: Object.assign({}, r.dados, { id: visto.id }) }) : r;
      },
      sumiu: criando ? { titulo: "Esta campanha foi excluída", texto: "Ela tinha sido criada por esta janela, e outra tela a excluiu. Criar outra, com o que está escrito aqui?" } : null,
    });

    var seletor = el("div.filtros__grupo", { role: "group", "aria-label": "Visibilidade" },
      [{ v: "privado", r: "Privada" }, { v: "publico", r: "Pública" }].map(function (op) {
        return el("button.filtro", {
          type: "button",
          "aria-pressed": String(visibilidade === op.v),
          texto: op.r,
          onclick: function (ev) {
            visibilidade = op.v;
            U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
              b.setAttribute("aria-pressed", String(b === ev.target));
            });
          },
        });
      })
    );

    UI.modal({
      titulo: criando ? "Nova campanha" : "Editar campanha",
      largo: criando,
      conteudo: el("div.pilha", {}, [
        nome,
        escolha ? escolha.elemento : null,
        descricao,
        el("div.r-campo", {}, [
          el("span.r-rotulo", { texto: "Visibilidade" }),
          seletor,
          el("p.r-ajuda", {
            texto: "Privada: só você e quem convidar. Pública: qualquer agente encontra a campanha — mas documentos, rolagens e combates continuam restritos a quem você escolher.",
          }),
        ]),
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar",
          classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            if (!nome.entrada.value.trim()) { nome.marcarErro("Informe um nome."); nome.entrada.focus(); return; }
            if (escolha && !escolha.valor()) { escolha.marcarErro(); return; }

            var r = await janela.salvar();
            if (!r.ok) {
              janela.falhou(r, criando ? "criação de campanha" : "gravação");
              /* Excluída, ou de outra conta agora: a lista diz o que há. */
              if (r.erro === "nao_encontrado" || r.erro === "sem_permissao") { fechar(); carregar(); }
              return;
            }

            fechar();

            /* Campanha nova abre direto: o passo seguinte é sempre
               convidar gente, e ele mora lá dentro. */
            if (criando && r.dados && r.dados.id) {
              location.href = U.url("campanha/?id=" + encodeURIComponent(r.dados.id));
              return;
            }

            await carregar();
            UI.avisoOk("Campanha atualizada.");
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  /* O grupo de escolha do sistema: um rádio por sistema do registro,
     com a capa e o que a campanha dele oferece. Nenhum vem marcado. */
  function escolhaDeSistema() {
    var erro = el("p.r-ajuda.r-ajuda--erro", { hidden: true, role: "alert", texto: "Escolha o sistema da campanha." });
    var opcoes = global.RAMASistemas.lista().map(function (s) {
      return el("label.escolha-sistema__opcao", { dataset: { sistema: s.id } }, [
        el("input.escolha-sistema__radio", {
          type: "radio", name: "sistema-da-campanha", value: s.id,
          onchange: function () { erro.hidden = true; },
        }),
        global.RAMACapaSistema ? global.RAMACapaSistema.elemento(s, { tamanho: "p" }) : null,
        el("span.escolha-sistema__textos", {}, [
          el("span.escolha-sistema__nome", { texto: s.nome }),
          el("span.escolha-sistema__resumo", { texto: s.campanha.descricao }),
        ]),
      ]);
    });
    var grupo = el("fieldset.r-campo.escolha-sistema", {}, [
      el("legend.r-rotulo", { texto: "Sistema de RPG" }),
      el("div.escolha-sistema__opcoes", {}, opcoes),
      el("p.r-ajuda", { texto: "Decide as ferramentas e as regras da mesa. Dá para trocar depois, em Configurações: nada é apagado nem convertido." }),
      erro,
    ]);
    return {
      elemento: grupo,
      valor: function () {
        var marcado = grupo.querySelector("input:checked");
        return marcado ? marcado.value : "";
      },
      marcarErro: function () {
        erro.hidden = false;
        var primeiro = grupo.querySelector("input");
        if (primeiro) primeiro.focus();
      },
    };
  }

  /* =================================================================
     EXCLUIR
     ================================================================= */

  /* “Tentar de novo” continua esta mesma exclusão; uma campanha já excluída
     não é excluída outra vez. */
  async function excluir(c) {
    var doGrupo = personagens.filter(function (p) { return p.campanhaId === c.id; });

    var certeza = await UI.confirmar({
      titulo: "Excluir " + c.nome + "?",
      texto: "Participantes, rolagens, documentos, notas, combates, a capa e o que as ferramentas de cada sistema guardaram nesta campanha serão removidos.",
      detalhe: (doGrupo.length ? doGrupo.length + " personagem(ns) seu(s) e os dos outros jogadores ficam sem campanha, com as fichas intactas." : "As fichas dos jogadores continuam intactas, apenas sem campanha.") +
        " Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Excluir",
      perigo: true,
    });

    if (!certeza) return;

    var Api = global.RAMAApi, decisao = Api.novaDecisao(c.id, "exclusao", null);
    async function enviar(mandar) {
      var r = await mandar();
      if (r.superada) return;
      if (!r.ok && r.erro !== "nao_encontrado") {
        UI.avisoDeFalha(r, "exclusão", {
          daCampanha: true, nome: "Excluir " + c.nome,
          tentarDeNovo: r.retomar ? function () { return enviar(function () { return Api.repetirDecisao(r.retomar); }); } : null,
        });
        return;
      }
      UI.avisoOk(r.ok ? c.nome + " foi removida." : c.nome + " já tinha sido removida.");
      await carregar();
    }
    return enviar(function () { return Api.excluirCampanha(c.id, decisao); });
  }
})(window);
