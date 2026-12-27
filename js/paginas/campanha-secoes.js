/* =====================================================================
   R.A.M.A. — campanha · seções
   ---------------------------------------------------------------------
   Rolagens, documentos e notas do mestre (Personagens tem arquivo
   próprio: js/paginas/campanha-personagens.js). Cada uma recebe
   o mesmo `ctx` da casca e não conhece nem API nem permissão: quando
   `ctx.ehMestre()` é falso, os controles administrativos simplesmente
   não são montados — e o servidor recusa de qualquer forma.

   Rolagens e Documentos se atualizam sozinhas quando a sincronização
   da campanha (js/sincronia.js) avisa que a parte delas mudou:
   buscam de novo em segundo plano, sem tela de carregamento, e uma
   falha nessa busca não apaga o que já está na tela.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  /* A aba Personagens mora em js/paginas/campanha-personagens.js. */

  /* =================================================================
     ROLAGENS
     ================================================================= */

  global.RAMACampanhaRolagens = {
    aba: function (ctx) {
      var lista = el("div.pilha--curta", { class: "pilha" }, [UI.carregando("Consultando histórico", { forma: "lista", plana: true, retrato: false, linhas: 1, tamanho: "medio" })]);
      /* `cursor` é o que o servidor devolveu como "continue daqui"
         (v2.16). Posição não servia: uma rolagem nova no topo empurrava
         tudo e a página seguinte repetia a última linha. */
      var estado = { cursor: null, fim: false, linhas: [], carregado: false };

      /* Uma busca por vez. "Carregar mais" e a atualização automática
         mexem na mesma lista: intercaladas, uma emendaria a página dela
         numa lista que a outra acabou de trocar. A limpeza começa outra fila:
         nada espera por uma resposta que já não serve, e o que estava na de
         antes não sai mais. */
      var fila = U.umPorVez(), paginando = 0;
      /* A atualização que espera a vez: uma só, por mais mudanças que cheguem
         antes dela. */
      var proxima = null;
      /* O tamanho que a pessoa pediu com "Carregar mais" e ainda não veio. */
      var pedidas = 0;

      function emOrdem(fn) {
        var minha = fila;
        return minha(function () { return fila === minha ? fn(function () { return fila !== minha; }) : null; });
      }

      /* A resposta que chega depois de a página saber de uma limpeza (AS
         ROLAGENS MAIS NOVAS, em campanha.js) não é desenhada: pode ter o que
         ela apagou. Quem soube da limpeza busca de novo. */
      function velha(limpezas) { return ctx.limpezasDasRolagens() !== limpezas; }

      function carregar(maisUma) {
        /* Se falhar por um motivo que passa, volta na pergunta seguinte da
           sincronização. Não conta como tentativa dela: a espera que cresce
           é a mesma do aviso, e uma busca continua servindo aos dois. */
        var fim = maisUma ? null : ctx.comecarBusca("rolagens:aba");
        if (maisUma) paginando++;
        var aoPedir = ctx.limpezasDasRolagens();
        return emOrdem(async function (largada) {
          var limpezas = ctx.limpezasDasRolagens();
          /* A página seguinte de uma lista que foi limpa enquanto esperava a
             vez: o cursor é de antes, e quem recomeça já está na fila. */
          if (maisUma && velha(aoPedir)) { paginando--; pedidas = estado.linhas.length + 25; return; }
          var r = await (maisUma ? global.RAMAApi.listarRolagens(ctx.campanhaId, { cursor: estado.cursor, limite: 25 }) : ctx.rolagensDoTopo(25, 0, true));
          if (maisUma && !largada()) paginando--;
          if (velha(limpezas)) {
            if (fim) fim("ocupada"); else if (!largada()) pedidas = estado.linhas.length + 25;
            return;
          }
          if (fim) fim(global.RAMASincronia.desfecho(r) === "veio" ? "veio" : "ocupada");
          if (!r.ok) { U.trocar(lista, UI.erroDeTela(r, function () { carregar(false); })); return; }

          /* O cursor não repete linha, mas a rede repete requisição: a
             conferência por id fica como rede de segurança. */
          var ja = {};
          var anteriores = maisUma ? estado.linhas : [];
          anteriores.forEach(function (l) { ja[l.id] = true; });

          estado.linhas = anteriores.concat(r.dados.rolagens.filter(function (l) { return !ja[l.id]; }));
          estado.cursor = r.dados.proximo || null;
          estado.fim = r.dados.fim || !r.dados.proximo;
          estado.carregado = true;
          pedidas = 0;

          pintar();
        });
      }

      /* A limpeza confirmada: o que está na tela já não existe. */
      function esvaziar() {
        fila = U.umPorVez();
        paginando = pedidas = 0;
        proxima = null;
        estado = { cursor: null, fim: false, linhas: [], carregado: false };
        U.trocar(lista, UI.carregando("Consultando histórico", { forma: "lista", plana: true, retrato: false, linhas: 1, tamanho: "medio" }));
        carregar(false);
      }
      ctx.aoAtualizar("rolagens:limpas", esvaziar);

      /* Mudança vinda da sincronização da campanha (rolagem nova,
         histórico limpo): busca de novo do começo, do tamanho do que já
         estava aberto (até 200), em segundo plano. Sem tela de
         carregamento, e uma falha não troca a lista por um erro — a
         próxima pergunta da sincronização tenta de novo. Só a aba que
         ainda não mostrou nada diz que falhou. */
      function quantas() { return Math.min(200, Math.max(25, estado.linhas.length, pedidas)); }

      function atualizar() {
        if (proxima) return proxima;
        var saiu = false;
        var esta = emOrdem(async function () {
          saiu = true;
          proxima = null;
          if (!document.body.contains(lista)) return null;
          var limpezas = ctx.limpezasDasRolagens();
          /* A mesma busca serve ao aviso de rolagem recebida (AS ROLAGENS
             MAIS NOVAS, em campanha.js). */
          var r = await ctx.rolagensDoTopo(quantas());
          if (!document.body.contains(lista)) return r;
          if (velha(limpezas)) return global.RAMASincronia.OCUPADA;
          if (!r.ok) {
            if (!estado.carregado) U.trocar(lista, UI.erroDeTela(r, function () { carregar(false); }));
            return r;
          }

          estado.carregado = true;
          pedidas = 0;
          estado.linhas = r.dados.rolagens;
          estado.cursor = r.dados.proximo || null;
          estado.fim = r.dados.fim || !r.dados.proximo;

          pintar();
          return r;
        });
        if (!saiu) proxima = esta;
        return esta;
      }

      ctx.aoAtualizar("rolagens", atualizar);
      /* Quantas a atualização que está na fila vai querer: a busca do aviso,
         se sair antes, já as traz. Com uma página vindo na frente não se sabe
         ainda, e o aviso fica com a consulta curta. */
      ctx.aoAtualizar("rolagens:esperando", function () { return proxima && !paginando ? quantas() : 0; });

      var avisoOculto = el("p.t-mini", { texto: "O mestre está rolando em segredo nesta campanha. As rolagens dele não aparecem aqui." });
      function pintarAvisoOculto() {
        avisoOculto.hidden = ctx.ehMestre() || !ctx.campanha.rolagensMestreOcultas;
      }
      pintarAvisoOculto();
      ctx.aoAtualizar("campanha", pintarAvisoOculto);

      function pintar() {
        U.trocar(lista, [
          estado.linhas.length
            ? el("div.pilha--curta", { class: "pilha" }, estado.linhas.map(linhaDeRolagem))
            : UI.vazio({
                titulo: "Nenhuma rolagem ainda",
                texto: "As rolagens feitas nas fichas vinculadas a esta campanha aparecem aqui.",
              }),

          /* Nada de baixar milhares de linhas de uma vez: o histórico
             cresce sem teto e a tela pede mais quando precisar. */
          /* Sem contar quantas faltam: contar exigiria varrer o
             histórico inteiro a cada página, que é justamente o que a
             paginação por cursor deixou de fazer. */
          !estado.fim
            ? el("button.r-botao.r-botao--bloco", {
                type: "button",
                texto: "Carregar mais",
                onclick: function () { carregar(true); },
              })
            : null,
        ]);
      }

      carregar(false);

      return el("div.pilha--larga", { class: "pilha" }, [
        /* A busca que saiu antes de ela entrar não a traz. */
        ctx.ehMestre() ? rolagemLivre(ctx, function () { ctx.recomecarRolagens(); carregar(false); }) : null,

        UI.painel("Histórico", lista, {
          acoes: ctx.ehMestre() ? [
            el("button.r-botao.r-botao--mini.r-botao--perigo", {
              type: "button", texto: "Limpar",
              onclick: async function () {
                var certeza = await UI.confirmar({
                  titulo: "Limpar o histórico?",
                  texto: "Todas as rolagens desta campanha serão apagadas.",
                  detalhe: "Só desta campanha. Esta ação não pode ser desfeita.",
                  rotuloConfirmar: "Limpar", perigo: true,
                });
                if (!certeza) return;
                var r = await global.RAMAApi.limparRolagens(ctx.campanhaId);
                if (!r.ok) { UI.avisoDeFalha(r, "limpeza"); return; }
                UI.avisoOk("Histórico limpo.");
                ctx.rolagensLimpas();
              },
            }),
          ] : null,
        }),

        avisoOculto,
      ]);
    },
  };

  /* A linha mostra a rolagem como ela foi feita (v2.40): o dado e as
     cores de quem rolou, guardados com o resultado. Uma troca de tema
     depois não muda o passado; rolagem antiga, sem aparência, fica com o
     tema da página. Só apresentação: nada aqui grava ou reenvia. */
  /* As linhas com os detalhes abertos: a lista é refeita quando chega
     rolagem nova, e a consulta não pode fechar sozinha por isso. */
  var detalhesAbertos = {};

  function linhaDeRolagem(r) {
    var RR = global.RAMARolagens;
    var res = global.RAMAHistorico.paraExibir(r.resultado, r.tipo);
    var lido = RR.linha(res);
    /* Repetida ou com faces demais: a linha mostra os resultados, e as
       faces ficam nos detalhes. */
    var faces = lido.casas ? "" : res.rolagens.length > 40 ? res.rolagens.length + " dados" : "[" + RR.textoDasFaces(res.rolagens, res.marcas, res.fate) + "]";
    if (faces === "[]") faces = "";
    var AR = global.RAMAAparenciaRolagem || null;
    var aparencia = (r.resultado && r.resultado.aparencia) || null;

    var lugar = el("div.rolagem-linha__detalhes", { hidden: true });
    var botao = lido.extensa ? el("button.r-botao.r-botao--mini.r-botao--fantasma.rolagem-linha__abrir", {
      type: "button", "aria-expanded": "false",
      "aria-label": "Detalhes de " + (r.nome || "Rolagem") + (r.autor ? ", de " + r.autor : ""),
      onclick: function () { abrirDetalhes(lugar.hidden); },
    }) : null;
    function abrirDetalhes(sim) {
      lugar.hidden = !sim;
      if (lido.casas) lido.casas.hidden = sim;
      botao.textContent = sim ? "Fechar detalhes" : "Detalhes";
      botao.setAttribute("aria-expanded", sim ? "true" : "false");
      if (!sim) { delete detalhesAbertos[r.id]; U.trocar(lugar, []); return; }
      detalhesAbertos[r.id] = true;
      /* O mesmo cartão da notificação, aberto e parado. */
      var cartao = RR.cartao(res, { nome: r.nome, autor: r.autor, critico: !!(r.resultado && r.resultado.critico), embutido: true }, aparencia);
      U.trocar(lugar, [cartao]);
      cartao.rolagem.abrir();
    }

    var linha = el("div.rolagem-linha", { class: [r.oculta ? "rolagem-linha--oculta" : "", AR ? "rolagem-linha--com-dado" : ""].filter(Boolean).join(" ") }, [
      AR ? AR.icone(aparencia, "linha") : null,
      el("div.rolagem-linha__corpo", {}, [
        el("div.rolagem-linha__topo", {}, [
          el("span.t-forte", { texto: r.nome || "Rolagem" }),
          el("span.rolagem-linha__total", { texto: lido.total }),
          lido.selo,
        ]),
        lido.casas,
        el("p.t-mini", {
          texto: [r.autor, res.expressao, faces, U.horaCurta(r.criadoEm)]
            .filter(Boolean).join(" · "),
        }),
        lugar,
        botao,
        r.oculta ? el("span.r-etiqueta.r-etiqueta--para", { texto: "Oculta" }) : null,
      ]),
    ]);
    if (AR && aparencia) AR.aplicar(linha, aparencia);
    if (botao) abrirDetalhes(!!detalhesAbertos[r.id]);
    return linha;
  }

  global.RAMACampanhaLinhaDeRolagem = linhaDeRolagem;

  /* A rolagem livre usa EXATAMENTE o mesmo motor da ficha. Não existe
     um segundo interpretador de expressão no sistema. */
  function rolagemLivre(ctx, aoRolar) {
    /* v9.21.0: a sintaxe inteira do Rollem, pelo leitor de fórmulas
       (RAMADados.formula, somando tudo) — o mesmo da rolagem livre da
       ficha: 2d20 soma; o maior e o menor são 2d20k1 e 2d20kl1. */
    var campo = UI.campo({
      rotulo: "Expressão", valor: "1d20", limite: global.RAMADados.MAX_FORMULA || 200,
      ajuda: "1d20+5, 2d20k1 (o maior), 4d6d1, 3d6!, 10d6 >> 4, 6#4d6d1, 1d20 >= 15, dF, d%… (a sintaxe do Rollem).",
    });

    var saida = el("div.rolagem-livre__saida");

    function rolarExpressao(texto) {
      var f = global.RAMADados.formula({ nome: "Rolagem livre", formula: texto, contagem: "soma" });
      return f;
    }

    function rolar() {
      var texto = U.aparar(campo.entrada.value);
      if (!texto) { campo.marcarErro("Escreva uma expressão: 1d20, 4d6d1…"); return; }
      var r = rolarExpressao(texto);
      if (!r.ok) { campo.marcarErro(r.mensagem || "Não deu para ler essa expressão."); return; }
      campo.marcarErro("");

      /* O cartão de sempre, parado aqui: sem tempo nem dispensar. */
      U.trocar(saida, [global.RAMARolagens.cartao(r, { nome: "Rolagem livre", embutido: true }, null)]);

      /* Registrada UMA vez, com o resultado que já apareceu na tela, e
         escondida se era isso que a tela dizia. Se a gravação falhar, o
         histórico central repete o ENVIO — nunca o sorteio. */
      global.RAMAHistorico.registrar(r, {
        tipo: "livre", nome: "Rolagem livre", personagemId: "",
        aoGravar: function () { if (aoRolar && document.body.contains(saida)) aoRolar(); },
      });
    }

    campo.entrada.addEventListener("keydown", function (ev) {
      if (ev.key === "Enter") { ev.preventDefault(); rolar(); }
    });

    /* O modo acompanha a campanha: outro mestre pode trocá-lo com esta
       aba aberta. */
    var modo = el("p.t-mini");
    function pintarModo() {
      var oculto = !!ctx.campanha.rolagensMestreOcultas;
      modo.classList.toggle("t-aviso", oculto);
      modo.textContent = oculto
        ? "Modo oculto: esta rolagem não chegará aos jogadores."
        : "Modo visível: esta rolagem aparecerá no histórico dos jogadores.";
    }
    pintarModo();
    ctx.aoAtualizar("campanha", pintarModo);

    return UI.painel("Rolagem livre", el("div.pilha--curta", { class: "pilha" }, [
      el("div.faixa", {}, [
        el("div", { estilo: { flex: "1", minWidth: "140px" } }, [campo]),
        el("button.r-botao.r-botao--principal", { type: "button", texto: "Rolar", onclick: rolar }),
      ]),
      saida,
      modo,
    ]));
  }

  /* =================================================================
     DOCUMENTOS
     ================================================================= */

  global.RAMACampanhaDocumentos = {
    aba: function (ctx) {
      var lista = el("div.pilha--curta.documentos-lista", { class: "pilha" }, [UI.carregando("Consultando documentos", { forma: "lista", retrato: "quadrado", linhas: 1, tamanho: "curto" })]);

      /* id → { chave, cartao }: os cartões na tela. Um documento que não
         mudou continua com o MESMO cartão — aberto ou fechado como
         estava, sem baixar a imagem de novo. */
      var cartoes = {};
      var carregado = false;
      var emOrdem = U.umPorVez();

      /* Sem argumento (ou com qualquer coisa que não seja `true`, como o
         evento de um clique): busca de primeiro plano. */
      function carregar(segundoPlano) {
        var fundo = segundoPlano === true;
        return emOrdem(function () { return buscar(fundo); });
      }

      async function buscar(segundoPlano) {
        /* A atualização automática só atualiza uma lista que já está na
           tela. A que falhou tem o próprio botão de tentar de novo. */
        if (segundoPlano && (!carregado || !document.body.contains(lista))) return null;

        var r = await global.RAMAApi.listarDocumentos(ctx.campanhaId, segundoPlano ? { segundoPlano: true } : null);
        if (!r.ok) {
          /* Em segundo plano, uma falha não apaga o que está na tela. */
          if (segundoPlano) return r;
          cartoes = {};
          carregado = false;
          U.trocar(lista, UI.erroDeTela(r, function () { carregar(); }));
          return r;
        }

        carregado = true;
        pintar(r.dados || [], segundoPlano);
        return r;
      }

      function pintar(documentos, segundoPlano) {
        if (!documentos.length) {
          cartoes = {};
          U.trocar(lista, UI.vazio({
            titulo: "Nenhum documento",
            texto: ctx.ehMestre()
              ? "Crie documentos e escolha exatamente quem pode vê-los."
              : "O mestre ainda não liberou nenhum documento para você.",
          }));
          return;
        }

        var novos = {};
        var nos = documentos.map(function (d) {
          var chave = [d.rev, d.atualizadoEm, d.nome, (d.visiveis || []).join(",")].join("|");
          var antes = cartoes[d.id];
          var cartao = antes && antes.chave === chave
            ? antes.cartao
            : cartaoDeDocumento(ctx, d, carregar, { aberto: !!(antes && antes.cartao.open), segundoPlano: segundoPlano });
          novos[d.id] = { chave: chave, cartao: cartao };
          return cartao;
        });
        cartoes = novos;

        /* Sai o que não é mais cartão (documento excluído ou que deixou de
           ser liberado, o aviso de lista vazia, o carregando); os cartões
           entram na ordem sem mexer em quem já está no lugar — mover um nó
           tira o foco de dentro dele. */
        Array.prototype.slice.call(lista.children).forEach(function (filho) {
          if (nos.indexOf(filho) < 0) lista.removeChild(filho);
        });
        nos.forEach(function (no, i) {
          if (lista.children[i] !== no) lista.insertBefore(no, lista.children[i] || null);
        });
      }

      /* Mudança vinda da sincronização da campanha: documento novo,
         editado, excluído, imagem trocada, ou a lista de quem pode ver
         mudou. O servidor manda só o que esta conta pode ver. */
      ctx.aoAtualizar("documentos", function () { return carregar(true); });

      carregar();

      return UI.painel("Documentos", lista, {
        acoes: ctx.ehMestre() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Documento",
            onclick: function () { editarDocumento(ctx, null, carregar); },
          }),
        ] : null,
      });
    },
  };

  /* opcoes: { aberto, segundoPlano } — o cartão que substitui outro na
     atualização automática nasce aberto se o anterior estava, e busca a
     imagem sem acender a barra de atividade. */
  function cartaoDeDocumento(ctx, d, recarregar, opcoes) {
    var o = opcoes || {};
    function carregando() { return UI.carregando("Carregando imagem", { forma: "imagem", legado: function () { return el("p.t-mini", { texto: "Carregando imagem…" }); } }); }
    var corpo = el("div.pilha--curta", { class: "pilha" }, [
      d.descricao ? el("p", { texto: d.descricao, estilo: { whiteSpace: "pre-wrap" } }) : null,
      el("div.documento__imagem", {}, [carregando()]),
    ]);

    var imagemCaixa = U.$(".documento__imagem", corpo);

    function buscarImagem() {
      global.RAMAApi.lerImagemDocumento(ctx.campanhaId, d.id, o.segundoPlano ? { segundoPlano: true } : null).then(function (r) {
        /* A leitura não terminou, mas a imagem continua lá: diz, e pede de novo. */
        if (!r.ok && (r.erro === "ocupado" || r.erro === "servidor_falhou")) {
          U.trocar(imagemCaixa, UI.erroDeTela(r, function () { U.trocar(imagemCaixa, carregando()); buscarImagem(); }));
          return;
        }
        if (!r.ok || !r.dados.imagem) { U.trocar(imagemCaixa, []); return; }
        U.trocar(imagemCaixa, el("img", {
          src: r.dados.imagem,
          alt: "Imagem de " + d.nome,
          estilo: { maxWidth: "100%", border: "1px solid var(--cor-traco-fraca)" },
        }));
      });
    }
    buscarImagem();

    var acoes = ctx.ehMestre() ? [
      UI.menu([
        { rotulo: "Editar", aoClicar: function () { editarDocumento(ctx, d, recarregar); } },
        { rotulo: "Trocar imagem", aoClicar: function () { trocarImagem(ctx, d, recarregar); } },
        "separador",
        { rotulo: "Excluir", perigo: true, aoClicar: async function () {
          var certeza = await UI.confirmar({
            titulo: "Excluir " + d.nome + "?",
            texto: "O documento e a imagem dele serão removidos.",
            rotuloConfirmar: "Excluir", perigo: true,
          });
          if (!certeza) return;
          depoisDeExcluir(await global.RAMAApi.excluirDocumento(ctx.campanhaId, d.id, d.rev), d.nome, recarregar);
        } },
      ], { rotulo: "Opções de " + d.nome, icone: "tresPontos" }),
    ] : null;

    return UI.recolhivel({
      titulo: d.nome,
      extra: ctx.ehMestre() ? quemVeDocumento(ctx, d.visiveis || []) : "",
      aberto: !!o.aberto,
      conteudo: [corpo],
      acoes: acoes,
    });
  }

  /* Excluir o que a pessoa tinha na frente: se mudou depois, o servidor não
     tira, e a lista mostra como está agora. */
  function depoisDeExcluir(r, nome, recarregar) {
    if (r.erro === "conflito") UI.avisoAtencao("“" + nome + "” mudou em outra tela depois do que estava à vista aqui. Nada foi excluído: confira e, se ainda quiser, exclua de novo.", { duracao: 12000 });
    /* O envio anterior tinha chegado, ou outra tela excluiu antes. */
    else if (r.erro === "nao_encontrado") UI.aviso("“" + nome + "” já não estava na campanha.");
    else if (!r.ok) { UI.avisoDeFalha(r, "exclusão"); return; }
    recarregar();
  }

  /* Quem recebe o documento, pelo nome (entrega em desenvolvimento): "2
     com acesso" não dizia se a carta tinha ido para a pessoa certa. A
     mesa inteira é dita como tal; nenhum marcado é só o mestre. */
  function quemVeDocumento(ctx, visiveis) {
    if (!visiveis.length) return "só você";
    var eu = global.RAMAAuth.agente();
    var outros = ctx.membros.filter(function (m) { return m.id !== (eu && eu.id) && m.papel !== "mestre"; });
    var nomes = visiveis.map(function (id) {
      var m = ctx.membros.filter(function (x) { return x.id === id; })[0];
      return m ? m.nome : null;
    }).filter(Boolean);
    var fora = visiveis.length - nomes.length;
    if (outros.length > 1 && !fora && outros.every(function (m) { return visiveis.indexOf(m.id) >= 0; })) return "toda a mesa";
    var texto = nomes.length > 3 ? nomes.slice(0, 3).join(", ") + " e mais " + (nomes.length - 3) : nomes.join(", ");
    if (fora) texto += (texto ? " · " : "") + fora + " fora da mesa";
    return "para " + texto;
  }

  function editarDocumento(ctx, documento, recarregar) {
    var criando = !documento;
    var nome = UI.campo({ rotulo: "Nome", valor: criando ? "" : documento.nome, limite: 120 });
    var descricao = UI.campo({
      rotulo: "Descrição", tipo: "area", linhas: 6, limite: 8000,
      valor: criando ? "" : documento.descricao,
    });

    var escolhidos = {};
    ((!criando && documento.visiveis) || []).forEach(function (id) { escolhidos[id] = true; });

    var eu = global.RAMAAuth.agente();
    var candidatos = ctx.membros.filter(function (m) { return m.id !== (eu && eu.id); });

    var permissoes = candidatos.length
      ? candidatos.map(function (m) {
          return el("label.r-marca", {}, [
            el("input", {
              type: "checkbox", checked: !!escolhidos[m.id],
              onchange: function (ev) {
                if (ev.target.checked) escolhidos[m.id] = true;
                else delete escolhidos[m.id];
              },
            }),
            el("span", { texto: m.nome }),
          ]);
        })
      : [el("p.t-mini", { texto: "Nenhum outro participante na campanha." })];

    var janela = UI.janelaDeRegistro({
      registro: documento,
      campos: [
        { chave: "nome", rotulo: "Nome", valor: function () { return nome.entrada.value.trim(); } },
        { chave: "descricao", rotulo: "Descrição", entrada: descricao.entrada },
        { chave: "visiveis", rotulo: "Quem pode ver", valor: function () { return Object.keys(escolhidos).sort(); }, mostrar: function (ids) { return quemVeDocumento(ctx, ids); } },
      ],
      ler: function (d) { return { nome: d.nome || "", descricao: d.descricao || "", visiveis: (d.visiveis || []).slice().sort() }; },
      criar: function (v, operacao) { return global.RAMAApi.salvarDocumento(ctx.campanhaId, Object.assign({ id: null }, v), null, operacao); },
      gravar: function (v, visto) { return global.RAMAApi.salvarDocumento(ctx.campanhaId, Object.assign({ id: visto.id }, v), visto.rev); },
      sumiu: { titulo: "Este documento foi excluído", texto: "Outra tela o excluiu, com a imagem, enquanto ele estava aberto aqui. Salvar o texto como um documento novo?" },
    });

    UI.modal({
      titulo: criando ? "Novo documento" : "Editar documento",
      largo: true,
      conteudo: el("div.pilha", {}, [
        nome,
        descricao,
        el("div.r-campo", {}, [
          el("span.r-rotulo", { texto: "Quem pode ver" }),
          el("div.pilha--curta", { class: "pilha" }, permissoes),
          el("p.r-ajuda", {
            texto: "Ninguém marcado quer dizer NINGUÉM além de você. Quem não estiver marcado não recebe título, descrição nem imagem — a resposta do servidor nem inclui o documento.",
          }),
        ]),
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar", classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            if (!nome.entrada.value.trim()) { nome.marcarErro("Informe um nome."); return; }
            var r = await janela.salvar();
            if (!r.ok) { janela.falhou(r, "gravação do documento"); return; }
            fechar();
            recarregar();
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  /* Documento: imagem inteira por padrão, recorte livre se a pessoa
     quiser (v2.27). Sobe com o editor aberto, em "Usar imagem". A imagem que
     outra tela pôs enquanto isso só sai se a pessoa, avisada, insistir. */
  async function trocarImagem(ctx, documento, recarregar) {
    var visto = documento.atualizadoEm;
    var r = await global.RAMAEditorImagem.escolher("documento", {
      contexto: "envio da imagem",
      aoUsar: async function (img) {
        var x = await global.RAMAApi.salvarImagemDocumento(ctx.campanhaId, documento.id, img.imagem, visto);
        if (x.erro !== "conflito" || !x.dados) return x;
        visto = x.dados.atualizadoEm;
        UI.recado("Outra tela trocou a imagem de “" + documento.nome + "” enquanto você escolhia esta. Nada foi enviado: usar de novo põe a sua no lugar.");
        return { ok: false, avisado: true };
      },
    });
    if (!r.ok) return;
    UI.avisoOk("Imagem atualizada.");
    recarregar();
  }

  /* =================================================================
     NOTAS DO MESTRE
     -----------------------------------------------------------------
     Esta aba só é montada para o mestre — e o servidor recusa a ação a
     qualquer outro papel, de modo que o conteúdo nunca sai da planilha
     para o navegador errado.
     ================================================================= */

  global.RAMACampanhaNotas = {
    aba: function (ctx) {
      var lista = el("div.pilha--curta", { class: "pilha" }, [UI.carregando("Consultando notas", { forma: "lista", retrato: false, linhas: 2, lado: false, tamanho: "curto" })]);

      async function carregar() {
        var r = await global.RAMAApi.listarNotasMestre(ctx.campanhaId);
        if (!r.ok) { U.trocar(lista, UI.erroDeTela(r, carregar)); return; }

        var gerais = r.dados.filter(function (n) { return !n.personagemId; });
        var porPersonagem = r.dados.filter(function (n) { return n.personagemId; });

        U.trocar(lista, [
          el("p.t-rotulo", { texto: "Gerais da campanha" }),
          gerais.length
            ? el("div.pilha--curta", { class: "pilha" }, gerais.map(function (n) { return cartaoDeNota(ctx, n, carregar); }))
            : el("p.t-mini", { texto: "Nenhuma nota geral." }),

          el("p.t-rotulo", { texto: "Sobre personagens" }),
          porPersonagem.length
            ? el("div.pilha--curta", { class: "pilha" }, porPersonagem.map(function (n) { return cartaoDeNota(ctx, n, carregar); }))
            : el("p.t-mini", { texto: "Nenhuma nota ligada a personagem." }),
        ]);
      }

      carregar();

      return UI.painel("Notas do mestre", el("div.pilha--curta", { class: "pilha" }, [
        el("p.t-mini", {
          texto: "Privadas. Nenhum jogador consegue listar, abrir, buscar ou descobrir a existência destas notas.",
        }),
        lista,
      ]), {
        acoes: [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Nota",
            onclick: function () { editarNota(ctx, null, carregar); },
          }),
        ],
      });
    },
  };

  function cartaoDeNota(ctx, n, recarregar) {
    var personagem = ctx.personagens.filter(function (p) { return p.id === n.personagemId; })[0];

    return UI.recolhivel({
      titulo: n.titulo,
      extra: personagem ? personagem.nome : (n.pasta || ""),
      conteudo: [
        el("p", { texto: n.conteudo || "Sem conteúdo.", estilo: { whiteSpace: "pre-wrap" } }),
        el("p.t-mini", { texto: "Atualizada " + U.dataHora(n.atualizadoEm) }),
      ],
      acoes: [
        UI.menu([
          { rotulo: "Editar", aoClicar: function () { editarNota(ctx, n, recarregar); } },
          "separador",
          { rotulo: "Excluir", perigo: true, aoClicar: async function () {
            var certeza = await UI.confirmar({
              titulo: "Excluir " + n.titulo + "?",
              texto: "A nota será removida.",
              rotuloConfirmar: "Excluir", perigo: true,
            });
            if (!certeza) return;
            depoisDeExcluir(await global.RAMAApi.excluirNotaMestre(ctx.campanhaId, n.id, n.atualizadoEm), n.titulo, recarregar);
          } },
        ], { rotulo: "Opções da nota", icone: "tresPontos" }),
      ],
    });
  }

  function editarNota(ctx, nota, recarregar) {
    var criando = !nota;

    var titulo = UI.campo({ rotulo: "Título", valor: criando ? "" : nota.titulo, limite: 160 });
    var pasta = UI.campo({
      rotulo: "Pasta", valor: criando ? "" : nota.pasta, limite: 80,
      ajuda: "Opcional, para agrupar.",
    });
    var conteudo = UI.campo({
      rotulo: "Conteúdo", tipo: "area", linhas: 10, limite: 20000,
      valor: criando ? "" : nota.conteudo,
    });

    var personagem = UI.campo({
      rotulo: "Sobre o personagem",
      tipo: "selecao",
      valor: criando ? "" : (nota.personagemId || ""),
      opcoes: [{ valor: "", rotulo: "Nota geral da campanha" }].concat(
        ctx.personagens.map(function (p) { return { valor: p.id, rotulo: p.nome }; })
      ),
    });

    var janela = UI.janelaDeRegistro({
      registro: nota,
      campos: [
        { chave: "titulo", rotulo: "Título", valor: function () { return titulo.entrada.value.trim(); } },
        { chave: "pasta", rotulo: "Pasta", valor: function () { return pasta.entrada.value.trim(); } },
        { chave: "conteudo", rotulo: "Conteúdo", entrada: conteudo.entrada },
        { chave: "personagemId", rotulo: "Sobre o personagem", entrada: personagem.entrada },
      ],
      ler: function (n) { return { titulo: n.titulo || "", pasta: n.pasta || "", conteudo: n.conteudo || "", personagemId: n.personagemId || "" }; },
      criar: function (v, operacao) { return global.RAMAApi.salvarNotaMestre(ctx.campanhaId, Object.assign({ id: null }, v), undefined, operacao); },
      gravar: function (v, visto) { return global.RAMAApi.salvarNotaMestre(ctx.campanhaId, Object.assign({ id: visto.id }, v), visto.atualizadoEm); },
      sumiu: { titulo: "Esta nota foi excluída", texto: "Outra tela a excluiu enquanto ela estava aberta aqui. Salvar o que está escrito como uma nota nova?" },
    });

    UI.modal({
      titulo: criando ? "Nova nota" : "Editar nota",
      largo: true,
      conteudo: el("div.pilha", {}, [
        titulo,
        el("div.editar-grade", {}, [personagem, pasta]),
        conteudo,
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar", classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            if (!titulo.entrada.value.trim()) { titulo.marcarErro("Informe um título."); return; }
            var r = await janela.salvar();
            if (!r.ok) { janela.falhou(r, "gravação da nota"); return; }
            fechar();
            recarregar();
          },
        },
      ],
    });

    titulo.entrada.focus();
  }
})(window);
