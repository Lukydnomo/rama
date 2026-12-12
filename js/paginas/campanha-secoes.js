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
         numa lista que a outra acabou de trocar. */
      var emAndamento = Promise.resolve();
      function emOrdem(fn) {
        emAndamento = emAndamento.then(fn, fn);
        return emAndamento;
      }

      function carregar(maisUma) {
        return emOrdem(async function () {
          var cursor = maisUma ? estado.cursor : null;
          var r = await global.RAMAApi.listarRolagens(ctx.campanhaId, { cursor: cursor, limite: 25 });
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

          pintar();
        });
      }

      /* Mudança vinda da sincronização da campanha (rolagem nova,
         histórico limpo): busca de novo do começo, do tamanho do que já
         estava aberto (até 200), em segundo plano. Sem tela de
         carregamento, e uma falha não troca a lista por um erro — a
         próxima mudança tenta de novo. */
      function atualizar() {
        return emOrdem(async function () {
          if (!estado.carregado || !document.body.contains(lista)) return;
          var limite = Math.min(200, Math.max(25, estado.linhas.length));
          var r = await global.RAMAApi.listarRolagens(ctx.campanhaId, { pulo: 0, limite: limite }, { segundoPlano: true });
          if (!r.ok || !document.body.contains(lista)) return;

          estado.linhas = r.dados.rolagens;
          estado.cursor = r.dados.proximo || null;
          estado.fim = r.dados.fim || !r.dados.proximo;

          pintar();
        });
      }

      ctx.aoAtualizar("rolagens", atualizar);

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
        ctx.ehMestre() ? rolagemLivre(ctx, function () { carregar(false); }) : null,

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
                carregar(false);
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
  function linhaDeRolagem(r) {
    var res = r.resultado || {};
    var faces = global.RAMARolagens && global.RAMARolagens.textoDasFaces && Array.isArray(res.marcas)
      ? global.RAMARolagens.textoDasFaces(res.rolagens || [], res.marcas)
      : (res.rolagens || []).join(", ");
    var AR = global.RAMAAparenciaRolagem || null;
    var aparencia = res.aparencia || null;

    var linha = el("div.rolagem-linha", { class: [r.oculta ? "rolagem-linha--oculta" : "", AR ? "rolagem-linha--com-dado" : ""].filter(Boolean).join(" ") }, [
      AR ? AR.icone(aparencia, "linha") : null,
      el("div.rolagem-linha__corpo", {}, [
        el("div.rolagem-linha__topo", {}, [
          el("span.t-forte", { texto: r.nome || "Rolagem" }),
          el("span.rolagem-linha__total", { texto: res.totalTexto ? String(res.totalTexto) : String(res.total !== null && res.total !== undefined ? res.total : "—") }),
        ]),
        el("p.t-mini", {
          texto: [r.autor, res.expressao, faces ? "[" + faces + "]" : "", U.horaCurta(r.criadoEm)]
            .filter(Boolean).join(" · "),
        }),
        r.oculta ? el("span.r-etiqueta.r-etiqueta--para", { texto: "Oculta" }) : null,
      ]),
    ]);
    if (AR && aparencia) AR.aplicar(linha, aparencia);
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
      if (!f.ok) return f;
      f.detalhe = f.parcelas.map(function (p) { return (f.parcelas.length > 1 ? p.rotulo + ": " : "") + (p.detalhe || p.valor); }).join(" · ");
      return f;
    }

    async function rolar() {
      var texto = U.aparar(campo.entrada.value);
      if (!texto) { campo.marcarErro("Escreva uma expressão: 1d20, 4d6d1…"); return; }
      var r = rolarExpressao(texto);
      if (!r.ok) { campo.marcarErro(r.mensagem || "Não deu para ler essa expressão."); return; }
      campo.marcarErro("");

      U.trocar(saida, [
        el("p.rolagem-livre__total", { texto: r.totalTexto ? String(r.totalTexto) : String(r.total) }),
        el("p.t-mini", { texto: r.detalhe }),
      ]);

      /* Registrada UMA vez, com o resultado que já apareceu na tela.
         Se a gravação falhar, o histórico central repete o ENVIO — nunca
         o sorteio. */
      var id = "rol-" + U.uuid();
      var g = await global.RAMAApi.registrarRolagem(ctx.campanhaId, {
        id: id, personagemId: "", tipo: "livre", nome: "Rolagem livre",
        dados: {
          expressao: r.expressao, rolagens: (r.rolagens || []).slice(0, 200),
          natural: r.natural !== undefined ? r.natural : null, total: r.total, selecao: r.selecao || null, parcelas: r.parcelas || [],
          marcas: Array.isArray(r.marcas) ? r.marcas.slice(0, 60) : undefined,
          totalTexto: r.totalTexto || undefined,
        },
      });

      if (!g.ok) UI.avisoAtencao("A rolagem saiu, mas não entrou no histórico.");
      else if (aoRolar) aoRolar();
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
      var emAndamento = Promise.resolve();

      /* Sem argumento (ou com qualquer coisa que não seja `true`, como o
         evento de um clique): busca de primeiro plano. */
      function carregar(segundoPlano) {
        var fundo = segundoPlano === true;
        var passo = function () { return buscar(fundo); };
        emAndamento = emAndamento.then(passo, passo);
        return emAndamento;
      }

      async function buscar(segundoPlano) {
        /* A atualização automática só atualiza uma lista que já está na
           tela. A que falhou tem o próprio botão de tentar de novo. */
        if (segundoPlano && (!carregado || !document.body.contains(lista))) return;

        var r = await global.RAMAApi.listarDocumentos(ctx.campanhaId, segundoPlano ? { segundoPlano: true } : null);
        if (!r.ok) {
          /* Em segundo plano, uma falha não apaga o que está na tela. */
          if (segundoPlano) return;
          cartoes = {};
          carregado = false;
          U.trocar(lista, UI.erroDeTela(r, function () { carregar(); }));
          return;
        }

        carregado = true;
        pintar(r.dados || [], segundoPlano);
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
      ctx.aoAtualizar("documentos", function () { carregar(true); });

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
    var corpo = el("div.pilha--curta", { class: "pilha" }, [
      d.descricao ? el("p", { texto: d.descricao, estilo: { whiteSpace: "pre-wrap" } }) : null,
      el("div.documento__imagem", {}, [UI.carregando("Carregando imagem", { forma: "imagem", legado: function () { return el("p.t-mini", { texto: "Carregando imagem…" }); } })]),
    ]);

    var imagemCaixa = U.$(".documento__imagem", corpo);

    global.RAMAApi.lerImagemDocumento(ctx.campanhaId, d.id, o.segundoPlano ? { segundoPlano: true } : null).then(function (r) {
      if (!r.ok || !r.dados.imagem) { U.trocar(imagemCaixa, []); return; }
      U.trocar(imagemCaixa, el("img", {
        src: r.dados.imagem,
        alt: "Imagem de " + d.nome,
        estilo: { maxWidth: "100%", border: "1px solid var(--cor-traco-fraca)" },
      }));
    });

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
          var r = await global.RAMAApi.excluirDocumento(ctx.campanhaId, d.id);
          if (!r.ok) { UI.avisoDeFalha(r, "exclusão"); return; }
          recarregar();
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
            var valor = nome.entrada.value.trim();
            if (!valor) { nome.marcarErro("Informe um nome."); return; }

            var r = await global.RAMAApi.salvarDocumento(ctx.campanhaId, {
              id: criando ? null : documento.id,
              nome: valor,
              descricao: descricao.entrada.value,
              visiveis: Object.keys(escolhidos),
            }, criando ? null : documento.rev);

            if (!r.ok) { UI.avisoDeFalha(r, "gravação do documento"); return; }
            fechar();
            recarregar();
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  /* Documento: imagem inteira por padrão, recorte livre se a pessoa
     quiser (v2.27). Sobe com o editor aberto, em "Usar imagem". */
  async function trocarImagem(ctx, documento, recarregar) {
    var r = await global.RAMAEditorImagem.escolher("documento", {
      contexto: "envio da imagem",
      aoUsar: function (img) { return global.RAMAApi.salvarImagemDocumento(ctx.campanhaId, documento.id, img.imagem); },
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
            var r = await global.RAMAApi.excluirNotaMestre(ctx.campanhaId, n.id);
            if (!r.ok) { UI.avisoDeFalha(r, "exclusão"); return; }
            recarregar();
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
            var valor = titulo.entrada.value.trim();
            if (!valor) { titulo.marcarErro("Informe um título."); return; }

            var r = await global.RAMAApi.salvarNotaMestre(ctx.campanhaId, {
              id: criando ? null : nota.id,
              titulo: valor,
              pasta: pasta.entrada.value.trim(),
              conteudo: conteudo.entrada.value,
              personagemId: personagem.entrada.value || "",
            });

            if (!r.ok) { UI.avisoDeFalha(r, "gravação da nota"); return; }
            fechar();
            recarregar();
          },
        },
      ],
    });

    titulo.entrada.focus();
  }
})(window);
