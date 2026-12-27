/* =====================================================================
   R.A.M.A. — ficha de Ordem Paranormal
   =====================================================================
   As seções que só a ficha de Ordem tem: Geral, Perícias, Progressão e
   Regras — e os complementos de Ordem do inventário (carga e
   capacidade) e das habilidades (poderes e habilidades das regras).

   Habilidades, Rituais, Inventário e Anotações são as MESMAS da ficha
   universal. Um ritual é um ritual; duplicar a seção só para trocar o
   cabeçalho seria manter dois códigos iguais e corrigir bug em um só.
   O inventário recebe daqui só o que é de Ordem: espaços, quantidade,
   categoria e a carga.

   ---------------------------------------------------------------------
   CALCULADO, ESCOLHIDO E AJUSTADO SÃO VISUALMENTE DIFERENTES
   ---------------------------------------------------------------------

     valor calculado   tem o símbolo de conta ao lado e abre a
                       composição no clique
     ajuste manual     aparece na composição com o motivo e a marca de
                       ajuste da mesa
     recurso atual     é editável, porque é o que a pessoa gastou

   ---------------------------------------------------------------------
   O QUE ESTA TELA NUNCA FAZ
   ---------------------------------------------------------------------

   Escolher sozinha. Uma pendência aparece com o botão que abre a
   escolha certa, e espera. Uma escolha que deixou de cumprir requisito
   não é apagada: é marcada, com o motivo, e quem joga decide.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var C = global.RAMAOrdemCatalogo;
  var R = global.RAMAOrdemRegras;
  var OP = global.RAMAOrdemOpcionais;
  var E = global.RAMAOrdemProgressao;
  var P = global.RAMAOrdemPoderes;
  var I = global.RAMAOrdemInventario;
  var ES = global.RAMAOrdemEscolhas;
  var D = global.RAMADados;
  var el = U.el;

  /* v9.13: o retrato em uso (js/retratos.js), como na foto da aba. */
  function fotoDaCabeca(ctx) {
    var caixa = el("div.ordem-cabeca__foto", { "aria-hidden": "true", dataset: { retratoFicha: "1" } });
    var vazio = function () { return el("span.ordem-cabeca__sem-foto", {}, [UI.marca(28)]); };
    if (global.RAMARetratos && global.RAMAImagensFicha) global.RAMARetratos.preencher(ctx, caixa, { vazio: vazio, alt: "" });
    else caixa.appendChild(ctx.foto ? el("img", { src: ctx.foto, alt: "" }) : vazio());
    return caixa;
  }

  function ordemDe(ctx) {
    if (!ctx.ficha.ordem) ctx.ficha.ordem = R.fichaVazia();
    return ctx.ficha.ordem;
  }

  /* O contexto que o motor de progressão recebe. Os rituais entram
     porque as concessões de aprendizado conferem CÍRCULO e ELEMENTO —
     e quem sabe o círculo de um ritual da ficha é a ficha, não o que
     ficou guardado junto da escolha. */
  function contextoDe(ctx) {
    return { inventario: ctx.ficha.inventario, rituais: rituaisDe(ctx) };
  }

  function rituaisDe(ctx) {
    return (ctx.ficha.rituais && ctx.ficha.rituais.itens) || [];
  }

  function calculo(ctx) {
    return R.calcular(ordemDe(ctx), ctx.ficha.inventario);
  }

  function estadoDe(ctx) {
    return E.estado(ordemDe(ctx), contextoDe(ctx));
  }

  /* =================================================================
     O NÚMERO CALCULADO, COM A CONTA ATRÁS
     ================================================================= */

  /* opcoes (v6.4): `curto` é o rótulo à vista quando o completo não cabe
     ("máx" no recurso) — o leitor de tela continua ouvindo o completo;
     `classe` escolhe a variante (calculado--linha, calculado--inline). */
  function valorCalculado(rotulo, conta, extra, opcoes) {
    var op = opcoes || {};
    return el("button.calculado", {
      type: "button",
      class: op.classe || "",
      "aria-label": "Como " + rotulo + " foi calculado: " + conta.total + (extra ? " " + extra : ""),
      title: "Ver a composição",
      dataset: op.foco ? { foco: op.foco } : {},
      onclick: function () { abrirComposicao(rotulo, conta); },
    }, [
      el("span.calculado__rotulo", { texto: op.curto || rotulo }),
      el("span.calculado__valor", { texto: String(conta.total) }),
      extra ? el("span.calculado__extra", { texto: extra }) : null,
      el("span.calculado__marca", { "aria-hidden": "true", texto: "=" }),
    ]);
  }

  /* Decisões da mesa ou da ficha (ajuste manual, bônus extra) ficam
     marcadas à parte do que as regras produziram. */
  var ORIGENS_MANUAIS = ["ajuste da mesa", "bônus extra", "ajuste da ficha", "regra da campanha"];

  /* As regras da mesa: multiplicar e fórmula dizem o antes e o
     depois; a fórmula marca o que ela substituiu (a soma continua
     fechando: a parcela dela é a diferença). */
  function linhasDaComposicao(conta) {
    return conta.parcelas.map(function (p) {
      var mesa = p.mesa && p.mesa.operacao !== "somar" ? " (" + U.texto(p.mesa.antes) + " → " + U.texto(p.mesa.depois) + ")" : "";
      return el("div.composicao__linha", {
        class: [ORIGENS_MANUAIS.indexOf(p.origem) >= 0 ? "composicao__linha--manual" : "", p.substituida ? "composicao__linha--substituida" : ""].join(" ").trim(),
      }, [
        el("span.composicao__rotulo", { texto: p.rotulo }),
        el("span.composicao__origem", { texto: (p.origem || "") + mesa + (p.substituida ? (p.origem ? " · " : "") + "substituída pela fórmula" : "") }),
        el("span.composicao__valor", { texto: U.comSinal(p.valor) }),
      ]);
    });
  }

  /* =================================================================
     DEFESA, BLOQUEIO E ESQUIVA COM BÔNUS EXTRA
     -----------------------------------------------------------------
     O botão mostra o total; a janela mostra a composição e o campo do
     bônus extra daquela estatística. O número e a explicação vêm da mesma
     conta (R.defesa, R.bloqueio, R.esquiva, via R.calcular) e a janela se
     redesenha depois de cada mudança.

     O campo não exige o modo edição: é um ajuste de mesa usado durante a
     sessão. Quem não pode editar a ficha vê o valor, sem o campo.
     ================================================================= */

  var EXPLICACOES = {
    defesa: "",
    bloqueio: "Bloqueio usa o valor de Fortitude — o bônus da perícia, sem rolar os dados — mais o bônus extra de Bloqueio. O bônus em testes de resistência não entra: bloquear não é resistir.",
    esquiva: "Esquiva usa a Defesa final, já com todos os modificadores e o bônus extra de Defesa, mais o valor de Reflexos e o bônus extra de Esquiva. As parcelas da Defesa não são somadas de novo.",
  };

  var NOMES_EXTRA = { defesa: "Defesa", bloqueio: "Bloqueio", esquiva: "Esquiva" };

  function valorComExtra(ctx, o, c, qual, classe) {
    var conta = c[qual];
    return el("button.calculado", {
      type: "button",
      class: classe || "",
      "aria-label": "Como " + NOMES_EXTRA[qual] + " foi calculado: " + conta.total,
      title: "Ver a composição",
      dataset: { estatistica: qual, foco: "calculado-" + qual },
      onclick: function () { abrirComposicaoComExtra(ctx, o, qual); },
    }, [
      el("span.calculado__rotulo", { texto: NOMES_EXTRA[qual] }),
      el("span.calculado__valor", { texto: String(conta.total) }),
      R.bonusExtra(o, qual)
        ? el("span.calculado__extra", { texto: "extra " + U.comSinal(R.bonusExtra(o, qual)) })
        : null,
      el("span.calculado__marca", { "aria-hidden": "true", texto: "=" }),
    ]);
  }

  function abrirComposicaoComExtra(ctx, o, qual) {
    var nome = NOMES_EXTRA[qual];
    var corpo = el("div.pilha");

    function pintar(foco) {
      var conta = calculo(ctx)[qual];
      var atual = R.bonusExtra(o, qual);

      U.trocar(corpo, [
        el("p.t-mini", { texto: "De onde vem cada parte deste número." }),
        EXPLICACOES[qual] ? el("p.t-mini", { texto: EXPLICACOES[qual] }) : null,
        el("div.composicao", {}, linhasDaComposicao(conta)),
        el("div.composicao__total", { "aria-live": "polite" }, [
          el("span", { texto: "Total" }),
          el("span", { texto: String(conta.total) }),
        ]),
        (conta.avisos || []).length
          ? el("div.pilha--curta", { class: "pilha" }, conta.avisos.map(function (a) { return el("p.t-mini.t-aviso", { texto: a }); }))
          : null,
        campoDeExtra(atual),
      ]);

      if (foco) {
        var alvo = corpo.querySelector("input.composicao-extra__entrada");
        if (alvo) { alvo.focus(); alvo.select(); }
      }
    }

    function campoDeExtra(atual) {
      var rotulo = "Bônus extra de " + nome;
      if (!ctx.podeEditar()) {
        return el("p.t-mini", { texto: rotulo + ": " + U.comSinal(atual) + " (só leitura)." });
      }

      var id = "extra-" + qual + "-" + U.uuid().slice(0, 6);
      var erro = el("p.t-mini.t-erro", { role: "alert" });
      var entrada = el("input.r-entrada.composicao-extra__entrada", {
        id: id, type: "text", inputmode: "numeric", value: String(atual), maxlength: 4,
      });

      function aplicar() {
        var v = validarExtra(entrada.value);
        if (!v.ok) {
          entrada.setAttribute("aria-invalid", "true");
          erro.textContent = v.mensagem;
          entrada.focus();
          return;
        }
        if (v.valor === atual) { erro.textContent = ""; entrada.removeAttribute("aria-invalid"); return; }
        R.definirBonusExtra(o, qual, v.valor);
        aoMudarOrdem(ctx);
        pintar(true);
      }

      entrada.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter") { ev.preventDefault(); aplicar(); }
      });

      return el("div.composicao-extra", {}, [
        el("label", { for: id, texto: rotulo }),
        el("div.composicao-extra__linha", {}, [
          entrada,
          el("button.r-botao.r-botao--mini", { type: "button", texto: "Aplicar", onclick: aplicar }),
          el("button.r-botao.r-botao--mini.r-botao--fantasma", {
            type: "button", texto: "Zerar", disabled: atual === 0,
            "aria-label": "Zerar o bônus extra de " + nome,
            onclick: function () {
              R.definirBonusExtra(o, qual, 0);
              aoMudarOrdem(ctx);
              pintar(true);
            },
          }),
        ]),
        erro,
        el("p.r-ajuda", {
          texto: "De −" + R.LIMITE_EXTRA + " a +" + R.LIMITE_EXTRA + ". Fica guardado na ficha até alguém mudar ou zerar — não mexe em atributos, equipamentos nem valores-base.",
        }),
      ]);
    }

    pintar(false);

    UI.modal({
      titulo: nome,
      conteudo: corpo,
      botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }],
    });
  }

  /* Um inteiro de −99 a +99. Vazio ou texto é recusado — nunca vira 0. */
  function validarExtra(texto) {
    var bruto = U.texto(texto).trim().replace("−", "-").replace(/^\+/, "");
    if (!bruto) return { ok: false, mensagem: "Digite um número (0 para nenhum bônus)." };
    if (!/^-?\d+$/.test(bruto)) return { ok: false, mensagem: "Use um número inteiro, como 2 ou -1." };
    var n = parseInt(bruto, 10);
    if (Math.abs(n) > R.LIMITE_EXTRA) return { ok: false, mensagem: "Use um valor entre −" + R.LIMITE_EXTRA + " e +" + R.LIMITE_EXTRA + "." };
    return { ok: true, valor: n };
  }

  /* Os dados do teste, abertos, quando uma condição ou efeito os muda. */
  function composicaoDosDados(o, chave) {
    var dados = R.dadosDoTeste(o, chave);
    if (dados.parcelas.length < 2) return null;
    return el("div.pilha--curta", { class: "pilha" }, [
      el("p.t-rotulo", { texto: "Dados" }),
      el("div.composicao", {}, linhasDaComposicao(dados)),
      el("p.t-mini", { texto: "Rola " + dados.expressao + (dados.quantos < 1 ? ": com menos de um dado, rolam-se mais e fica o pior (OPRPG p. 9)." : ".") }),
    ]);
  }

  function abrirComposicao(rotulo, conta, extra) {
    UI.modal({
      titulo: rotulo,
      conteudo: [
        el("p.t-mini", { texto: "De onde vem cada parte deste número." }),
        el("div.composicao", {}, linhasDaComposicao(conta)),
        el("div.composicao__total", {}, [
          el("span", { texto: "Total" }),
          el("span", { texto: String(conta.total) }),
        ]),
        /* O que NÃO entrou e por quê — uma proteção guardada, por
           exemplo. Não é parcela: não soma nada. */
        (conta.avisos || []).length
          ? el("div.pilha--curta", { class: "pilha" }, conta.avisos.map(function (a) { return el("p.t-mini.t-aviso", { texto: a }); }))
          : null,
        extra || null,
      ],
      botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }],
    });
  }

  /* =================================================================
     GERAL
     ================================================================= */

  var SecaoGeral = {
    /* v6.4: acima das abas fica só a identificação e o resumo da sessão,
       numa linha. Os painéis completos moram na aba Geral, onde são
       usados — abrir Rituais ou Inventário não exige mais atravessar
       atributos, recursos, condições e defesa. Nada aqui altera a ficha:
       cada item do resumo é um atalho para o lugar onde aquilo se muda. */
    blocoSuperior: function (ctx) {
      var o = ordemDe(ctx);
      var c = calculo(ctx);

      return el("div.ordem-cabeca", {}, [
        fotoDaCabeca(ctx),
        identidadeCurta(ctx, o, c),
        resumoDeSessao(ctx, o, c),
      ]);
    },

    /* A aba Geral (v6.4) é a visão de jogo, montada como a página 1 da
       ficha de papel: atributos, recursos e defesa de um lado; condições,
       ataques e perícias do outro. Embaixo, na largura toda, quem o
       personagem é. Os ajustes da mesa foram para a aba Regras, com o que
       se prepara fora da sessão. */
    aba: function (ctx) {
      var o = ordemDe(ctx);
      var c = calculo(ctx);
      /* As regras opcionais de consumo aparecem só ligadas. Desligar
         esconde o painel, mas guarda saldos e registros. */
      var CS = global.RAMAOrdemConsumo;
      var SC = global.RAMASecaoConsumo;
      var condicoes = CD() ? painelDeCondicoes(ctx, o, c) : null;
      var critico = !!(condicoes && condicoes.dataset.critico === "sim");

      var personagem = [
        painelIdentidade(ctx, o, c),
        painelCicatrizado(ctx, o, c),
        CS && SC && CS.ligada(o, "controleComponentes") ? SC.painelComponentes(ctx, c) : null,
      ].filter(Boolean);

      return el("div.ordem-geral", {}, [
        critico ? condicoes : null,
        el("div.ordem-sessao", {}, [
          el("div.ordem-sessao__coluna.ordem-sessao__folha", {}, [
            painelAtributos(ctx, o),
            UI.painel("Recursos", painelRecursosCorpo(ctx, o, c), { classe: "ordem-painel-recursos" }),
            painelDefesa(ctx, o, c),
            painelResistencias(ctx, o, c),
            /* Personagens de Idade Variada: ações assistidas (Tosse, Gota na
               esquiva, Pulmão Ruim na investida) e lembretes. */
            global.RAMAFichaIdade ? global.RAMAFichaIdade.painel(ctx, o) : null,
          ]),
          el("div.ordem-sessao__coluna.ordem-sessao__jogo", {}, [
            rolagemLivre(o),
            critico ? null : condicoes,
            painelAtaques(ctx, o),
            CS && SC && CS.ligada(o, "contagemMunicao") ? SC.painelMunicao(ctx) : null,
            painelPericiasRapidas(ctx, o),
            painelCamposPersonalizados(ctx, o),
          ]),
        ]),
        el("section.ordem-personagem", { "aria-labelledby": "ordem-personagem-titulo" }, [
          el("h2.t-secao.ordem-personagem__titulo", { id: "ordem-personagem-titulo", texto: "Personagem" }),
          el("div.ordem-personagem__grade", {}, personagem),
        ]),
      ]);
    },
  };

  /* Classe, origem, NEX ou nível, estágio e patente — numa linha. A
     patente só aparece com a regra ligada e aplicada: desligada, ela não
     volta como campo por causa do resumo. */
  function identidadeCurta(ctx, o, c) {
    var classe = C.classe(o.classe);
    var origem = C.origem(o.origem);
    var sobrevivente = c.fase && c.fase.perfil === "sobrevivente";
    var pares = [
      ["Classe", classe ? classe.nome : "—"],
      ["Origem", origem ? origem.nome : "—"],
      sobrevivente ? ["Estágio", String(c.fase.estagio)] : null,
      /* Evolução por Patentes: a patente é a progressão, e o NEX vira exposição. */
      c.trilho.porPatente ? ["Patente", c.trilho.rotulo] : [c.trilho.separado ? "Nível" : "NEX", c.trilho.separado ? c.trilho.curto.replace(/^Nv /, "") : c.trilho.curto],
      c.trilho.porPatente ? ["NEX", c.exposicao + "%"] : null,
      !c.trilho.porPatente && !c.patente.semPatente && c.patente.aplicada ? ["Patente", c.patente.patente.nome] : null,
    ].filter(Boolean);
    return el("dl.ordem-cabeca__identidade", {}, pares.map(function (p) {
      return el("div.ordem-cabeca__par", {}, [el("dt", { texto: p[0] }), el("dd", { texto: p[1] })]);
    }));
  }

  /* Os recursos em jogo, na ordem da ficha: PV e PD com "Jogando sem
     Sanidade"; PV, PE e SAN fora dela. A MESMA lista do painel de
     recursos e do resumo. */
  function recursosEmJogo(c) {
    var itens = [{ chave: "pv", nome: "Pontos de vida", curto: "PV", conta: c.pv, atual: c.atual.pv }];
    if (c.determinacao) {
      itens.push({ chave: "pd", nome: "Pontos de determinação", curto: "PD", conta: c.pd, atual: c.atual.pd });
    } else {
      itens.push({ chave: "pe", nome: "Pontos de esforço", curto: "PE", conta: c.pe, atual: c.atual.pe });
      itens.push({ chave: "san", nome: "Sanidade", curto: "SAN", conta: c.san, atual: c.atual.san });
    }
    return itens;
  }

  /* Até a metade, "baixo"; com um quarto ou menos (ou zerado),
     "critico". A barra e o resumo leem daqui. */
  function nivelDoRecurso(atual, maximo) {
    if (maximo <= 0) return atual <= 0 ? "critico" : "cheio";
    if (atual <= 0 || atual / maximo <= 0.25) return "critico";
    if (atual / maximo <= 0.5) return "baixo";
    return "cheio";
  }

  /* As condições que exigem atenção agora, para o resumo e para subir o
     painel de condições ao topo da Geral. */
  function condicoesCriticas(o, c) {
    if (!CD()) return [];
    if (!o.condicoes || !o.condicoes.morrendo) o.condicoes = CD().normalizar(o.condicoes);
    var cond = o.condicoes;
    var saida = [];
    ["morrendo", "enlouquecendo"].forEach(function (chave) {
      var e = CD().estado(cond, chave, { pd: c.determinacao });
      if (e.ativa) saida.push({ chave: chave, nome: e.nome, texto: e.limite ? e.contagem + "/" + e.limite : String(e.contagem), limite: !!e.atingiu });
    });
    if (cond.inconsciente && cond.inconsciente.ativa) saida.push({ chave: "inconsciente", nome: "Inconsciente", texto: "" });
    if (c.determinacao && cond.perturbado && cond.perturbado.ativa) saida.push({ chave: "perturbado", nome: "Perturbado", texto: "" });
    return saida;
  }

  /* Leva à aba Geral e põe o foco no controle pedido. Se a Geral já está
     aberta, só o foco (e a rolagem até ele) muda. */
  function irPara(ctx, foco) {
    var seletor = '[data-foco="' + foco + '"]';
    var jaNaTela = document.querySelector('[data-regiao="conteudo"] ' + seletor);
    if (!jaNaTela && ctx.irParaAba) ctx.irParaAba("geral");
    setTimeout(function () {
      var alvo = document.querySelector('[data-foco="' + foco + '"]');
      if (!alvo) return;
      try { alvo.focus({ preventScroll: true }); } catch (e) { alvo.focus(); }
      if (alvo.scrollIntoView) alvo.scrollIntoView({ block: "center", behavior: "auto" });
    }, 0);
  }

  function resumoDeSessao(ctx, o, c) {
    var itens = recursosEmJogo(c).map(function (r) {
      var maximo = r.conta.total;
      return el("button.ordem-resumo__item", {
        type: "button",
        dataset: { resumoRecurso: r.chave, nivel: nivelDoRecurso(r.atual, maximo) },
        "aria-label": r.nome + ": " + r.atual + " de " + maximo + ". Ir para o recurso.",
        onclick: function () { irPara(ctx, "recurso-" + r.chave); },
      }, [
        el("span.ordem-resumo__rotulo", { texto: r.curto }),
        el("span.ordem-resumo__valor", {}, [
          el("span.ordem-resumo__atual", { texto: String(r.atual) }),
          el("span.ordem-resumo__max", { texto: "/" + maximo }),
          el("span.ordem-resumo__temp", { texto: temporarioDe(o, r.chave) ? "+" + temporarioDe(o, r.chave) : "", title: "Temporários" }),
        ]),
      ]);
    });

    itens.push(el("button.ordem-resumo__item", {
      type: "button",
      dataset: { resumoDefesa: "sim" },
      "aria-label": "Defesa: " + c.defesa.total + ". Ir para Defesa e movimento.",
      onclick: function () { irPara(ctx, "calculado-defesa"); },
    }, [
      el("span.ordem-resumo__rotulo", { texto: "DEF" }),
      el("span.ordem-resumo__valor", {}, [el("span.ordem-resumo__atual", { texto: String(c.defesa.total) })]),
    ]));

    var alertas = condicoesCriticas(o, c).map(function (x) {
      var foco = x.chave === "morrendo" || x.chave === "enlouquecendo" ? x.chave + "-mais"
        : (x.chave === "inconsciente" ? "inconsciente-encerrar" : "perturbado-encerrar");
      return el("button.ordem-resumo__alerta", {
        type: "button",
        class: x.limite ? "ordem-resumo__alerta--limite" : "",
        "aria-label": x.nome + (x.texto ? ", " + x.texto + " inícios de turno nesta cena" : "") + ". Ir para as condições.",
        onclick: function () { irPara(ctx, foco); },
      }, [el("span", { texto: x.nome }), x.texto ? el("span.ordem-resumo__contagem", { texto: x.texto }) : null]);
    });

    var ativos = EF() && o.condicoes && Array.isArray(o.condicoes.efeitos)
      ? o.condicoes.efeitos.filter(function (x) { return EF().ativa(x); }).length : 0;
    if (ativos) {
      alertas.push(el("button.ordem-resumo__efeitos", {
        type: "button",
        "aria-label": ativos + (ativos === 1 ? " condição ou efeito ativo" : " condições ou efeitos ativos") + ". Ir para as condições.",
        onclick: function () { irPara(ctx, "efeitos-adicionar"); },
      }, [el("span", { texto: ativos === 1 ? "1 efeito ativo" : ativos + " efeitos ativos" })]));
    }

    /* Arquivos Secretos 7: só o que pede ação hoje (o procedimento do dia,
       o teste da infecção) e "submerso". */
    (global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.alertasDoResumo(ctx) : []).forEach(function (x) {
      alertas.push(el("button.ordem-resumo__pendencias", {
        type: "button",
        "aria-label": x.texto + ". Ir para " + (x.aba === "habilidades" ? "Habilidades" : "Geral") + ".",
        onclick: function () {
          if (ctx.irParaAba) ctx.irParaAba(x.aba);
          if (x.foco) setTimeout(function () { var a = document.querySelector('[data-foco="' + x.foco + '"]'); if (a) { a.focus(); if (a.scrollIntoView) a.scrollIntoView({ block: "center" }); } }, 0);
        },
      }, [el("span", { texto: x.texto })]));
    });

    var est = c.estado;
    var pendentes = est ? est.pendencias.length : 0;
    if (pendentes) {
      alertas.push(el("button.ordem-resumo__pendencias", {
        type: "button",
        "aria-label": (pendentes === 1 ? "1 escolha de progressão esperando decisão" : pendentes + " escolhas de progressão esperando decisão") + ". Ver na Progressão.",
        onclick: function () { if (ctx.irParaAba) ctx.irParaAba("progressao"); },
      }, [el("span", { texto: pendentes === 1 ? "1 escolha pendente" : pendentes + " escolhas pendentes" })]));
    }

    return el("div.ordem-resumo", { role: "group", "aria-label": "Resumo da sessão", dataset: { resumoSessao: "sim" } }, [
      el("div.ordem-resumo__numeros", {}, itens),
      alertas.length ? el("div.ordem-resumo__alertas", {}, alertas) : null,
    ]);
  }

  /* O ajuste manual de um recurso não redesenha a ficha (o foco fica no
     campo). O resumo do bloco e a barra do recurso acompanham aqui, no
     lugar — os números vêm do mesmo cálculo. */
  function sincronizarRecursos(ctx) {
    var c = calculo(ctx);
    recursosEmJogo(c).forEach(function (r) {
      var maximo = r.conta.total;
      var nivel = nivelDoRecurso(r.atual, maximo);
      var item = document.querySelector('[data-resumo-recurso="' + r.chave + '"]');
      if (item) {
        item.dataset.nivel = nivel;
        item.setAttribute("aria-label", r.nome + ": " + r.atual + " de " + maximo + ". Ir para o recurso.");
        var tempEl = item.querySelector(".ordem-resumo__temp");
        if (tempEl) tempEl.textContent = temporarioDe(ordemDe(ctx), r.chave) ? "+" + temporarioDe(ordemDe(ctx), r.chave) : "";
        var atual = item.querySelector(".ordem-resumo__atual");
        if (atual && atual.textContent !== String(r.atual)) {
          atual.textContent = String(r.atual);
          /* v9.17: o número novo já está escrito; o destaque só chama o olho. */
          if (global.RAMAMovimento) global.RAMAMovimento.destacar(atual);
        }
      }
      var barra = document.querySelector('.ordem-recurso[data-recurso="' + r.chave + '"] .ordem-recurso__barra');
      if (barra) {
        barra.dataset.nivel = nivel;
        var preenche = barra.firstElementChild;
        if (preenche) preenche.style.width = porcentagem(r.atual, maximo) + "%";
      }
    });
  }

  function porcentagem(atual, maximo) {
    if (maximo <= 0) return 0;
    return Math.max(0, Math.min(100, Math.round((atual / maximo) * 100)));
  }

  function painelIdentidade(ctx, o, c) {
    var classe = C.classe(o.classe);
    var origem = C.origem(o.origem);
    var trilha = C.trilha(o.trilha);
    var est = c.estado;

    var fase = c.fase || {};
    var linhas = [
      ["Classe", c.rotulo || (classe ? classe.nome : "—")],
      ["Origem", origem ? origem.nome : "—"],
    ];
    if (fase.perfil === "sobrevivente") {
      var ts = C.trilhaSobrevivente(E.trilhaSobreviventeDe(o));
      linhas.push(["Estágio", fase.estagio + " de " + C.ESTAGIO_MAXIMO]);
      linhas.push(["Trilha de sobrevivente", ts ? ts.nome : (fase.estagio >= 2 ? "a escolher" : "a partir do 2º estágio")]);
    } else if (!fase.comum) {
      linhas.push(["Trilha", trilha ? C.nomeDaTrilha(trilha, o.classe) : "—"]);
    }
    linhas.push([c.trilho.porPatente ? "Patente (Evolução por Patentes)" : (c.trilho.separado ? "Nível de experiência" : "NEX"), c.trilho.rotulo + (c.trilho.porPatente ? " · " + o.prestigio + " PP" : "")]);
    if (fase.transicao) linhas.push(["Trajetória", textoDaTrajetoria(fase)]);
    if (fase.trajetoriaSemEfeito) {
      linhas.push(["Trajetória", "guardada, sem efeito: a classe foi trocada depois da transição"]);
    }

    if (c.trilho.separado || c.trilho.porPatente) linhas.push(["NEX por exposição", c.exposicao + "%"]);

    if (est && est.afinidade.gatilho) {
      linhas.push(["Afinidade", textoAfinidade(est.afinidade)]);
    }

    if (c.patente.semPatente) {
      linhas.push(["Patente", "sem patente — " + (classe ? classe.nome : "") + " não usa o sistema de patentes (Ordem Paranormal RPG, p. 171)"]);
      if (c.patente.aplicada) linhas.push(["Equipamento", "um item de categoria I e itens de categoria 0 que a origem permita"]);
    } else if (c.patente.aplicada) {
      if (!c.trilho.porPatente) linhas.push(["Patente", c.patente.patente.nome]);
      linhas.push(["Limite de crédito", c.patente.credito + (c.patente.creditoElevado ? " (elevado)" : "")]);
    } else if (!c.trilho.porPatente) {
      linhas.push(["Patente", "Regra de patente desligada"]);
    }

    /* A campanha: no modo edição vira o mesmo seletor da ficha
       universal (RAMASecaoGeral.campoCampanha). */
    var editarCampanha = ctx.emEdicao() && global.RAMASecaoGeral && global.RAMASecaoGeral.campoCampanha;
    if (!editarCampanha) linhas.push(["Campanha", ctx.nomeDaCampanha() || "—"]);

    /* A foto em tamanho de verdade e o nome: no modo edição, aqui (v6.4),
       e não mais no bloco de cima — lá fica só a miniatura. */
    var G = global.RAMASecaoGeral;
    var edicaoDaIdentidade = ctx.emEdicao() && G
      ? el("div.ordem-identidade__edicao", {}, [
          G.foto ? G.foto(ctx) : null,
          G.campoNome ? G.campoNome(ctx) : null,
        ])
      : null;

    return UI.painel("Identidade", el("div.pilha", {}, [
      edicaoDaIdentidade,
      el("dl.r-dados", {}, linhas.reduce(function (saida, par) {
        return saida.concat([el("dt", { texto: par[0] }), el("dd", { texto: par[1] })]);
      }, [])),
      avisoDeSuplementos(ctx),
      editarCampanha ? global.RAMASecaoGeral.campoCampanha(ctx) : null,
      /* Trocar a origem (v2.23): no modo edição, com as perícias mostradas
         antes de confirmar. O poder mora na aba Habilidades (v2.22). */
      ctx.emEdicao() && global.RAMASecaoOrigens
        ? el("div.faixa", {}, [el("button.r-botao.r-botao--mini", {
            type: "button", texto: origem ? "Trocar origem" : "Escolher origem", dataset: { foco: "trocar-origem" },
            onclick: function () { global.RAMASecaoOrigens.trocarOrigem(ctx); },
          })])
        : null,
    ]));
  }

  /* Suplementos (v6.1): o que a ficha usa de um suplemento desligado
     continua valendo — o aviso diz o quê e por quê, sem tirar nada. */
  function avisoDeSuplementos(ctx) {
    var FU = global.RAMAOrdemFontesEmUso;
    if (!FU) return null;
    var l = FU.desligadosEmUso(ctx.ficha);
    if (!l.length) return null;
    return el("div.suplementos-em-uso", { role: "note" }, [
      el("p.t-mini", { texto: "Em uso, de suplemento desligado para novas escolhas (continua valendo):" }),
      el("ul.suplementos-em-uso__lista", {}, l.map(function (x) {
        return el("li.t-mini", {}, [el("strong", { texto: x.nome + ": " }), el("span", { texto: x.itens.join("; ") })]);
      })),
    ]);
  }

  /* =================================================================
     CICATRIZADO — SAH p. 31
     -----------------------------------------------------------------
     O trauma é um lembrete: –1 dado em testes de resistência contra
     AQUELE perigo, que a mesa reconhece — a ficha não sabe de onde vem
     cada teste e não aplica sozinha. Os sacrifícios são "uma vez por
     sessão de jogo" (não por cena): a sessão tem o próprio marcador,
     separado da cena das condições. Cada sacrifício tira 1 do máximo,
     para sempre, e fica listado com a data e o motivo.
     ================================================================= */

  var MOTIVOS_DE_SACRIFICIO = {
    danoMental: { recurso: "pv", rotulo: "1 PV para ignorar um dano mental" },
    gastoPe: { recurso: "pv", rotulo: "1 PV para ignorar um gasto de PE" },
    danoFisico: { recurso: "pe", rotulo: "1 PE para reduzir um dano físico à metade" },
  };

  function painelCicatrizado(ctx, o, c) {
    var est = c.estado;
    var cic = est ? est.adquiridos.filter(function (a) { return a.chave === "cicatrizado" && a.valido !== false; })[0] : null;
    if (!cic) return null;
    var op = cic.opcoes || {};
    var elemento = op.elemento ? ((C.elemento(op.elemento) || {}).nome || op.elemento) : "";
    if (!o.sessao) o.sessao = { id: "", iniciadaEm: "" };
    var sessao = o.sessao.id;
    var sacrificios = o.sacrificios || [];
    var nestaSessao = sacrificios.filter(function (x) { return x.sessao === sessao; });
    var usado = nestaSessao.length > 0;
    var qualPe = c.determinacao ? "PD" : "PE";

    var botoes = Object.keys(MOTIVOS_DE_SACRIFICIO).map(function (k) {
      var m = MOTIVOS_DE_SACRIFICIO[k];
      return el("button.r-botao.r-botao--mini", {
        type: "button", disabled: usado,
        texto: "Sacrificar " + m.rotulo.replace(" PE para", " " + qualPe + " para"),
        title: usado ? "Já usado nesta sessão." : "",
        dataset: { foco: "sacrificio-" + k },
        onclick: function () { sacrificar(ctx, o, k); },
      });
    });

    return UI.painel("Cicatrizado", el("div.pilha", {}, [
      el("p.t-mini", { texto: P.poder("cicatrizado").resumo }),
      el("dl.r-dados", {}, [
        el("dt", { texto: "Trauma" }),
        el("dd", { texto: (op.perigo || "perigo a registrar") + (elemento ? " (" + elemento + ")" : "") + " — –1 dado em testes de resistência contra ele, quando a mesa reconhecer" }),
        el("dt", { texto: "Sessão" }),
        el("dd", { texto: sessao ? "iniciada em " + U.dataHora(o.sessao.iniciadaEm) : "nenhuma marcada — os usos contam juntos até alguém marcar uma sessão" }),
        el("dt", { texto: "Nesta sessão" }),
        el("dd", { texto: usado ? "já usado" + (MOTIVOS_DE_SACRIFICIO[nestaSessao[0].motivo] ? " (" + MOTIVOS_DE_SACRIFICIO[nestaSessao[0].motivo].rotulo + ")" : "") : "disponível — uma vez por sessão, como reação" }),
        el("dt", { texto: "Sacrifícios permanentes" }),
        el("dd", { texto: sacrificios.length ? sacrificios.filter(function (x) { return x.recurso === "pv"; }).length + " PV · " +
          sacrificios.filter(function (x) { return x.recurso === "pe"; }).length + " " + qualPe + " — já descontados do máximo" : "nenhum" }),
      ]),
      el("div.faixa", {}, botoes),
      el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Nova sessão de jogo", dataset: { foco: "nova-sessao" },
          title: "Marca o começo de uma sessão: o uso de Cicatrizado volta a ficar disponível. Não muda a cena das condições.",
          onclick: function () { novaSessao(ctx, o); },
        }),
        sacrificios.length ? el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Desfazer o último sacrifício",
          onclick: function () { desfazerSacrificio(ctx, o); },
        }) : null,
      ]),
      sacrificios.length ? el("details", {}, [
        el("summary.t-mini", { texto: "Registro (" + sacrificios.length + ")" }),
        el("ul.bib-lista-textos", {}, sacrificios.slice().reverse().map(function (x) {
          var m = MOTIVOS_DE_SACRIFICIO[x.motivo];
          return el("li.t-mini", { texto: (x.em ? U.dataHora(x.em) + " · " : "") + (m ? m.rotulo : "1 " + x.recurso.toUpperCase()) });
        })),
      ]) : null,
      el("p.criacao-fonte", { texto: "Sobrevivendo ao Horror, p. 31" }),
    ]));
  }

  function sacrificar(ctx, o, motivo) {
    var m = MOTIVOS_DE_SACRIFICIO[motivo];
    if (!m) return;
    if (!o.sessao) o.sessao = { id: "", iniciadaEm: "" };
    var ja = (o.sacrificios || []).some(function (x) { return x.sessao === o.sessao.id; });
    if (ja) { UI.avisoAtencao("Cicatrizado já foi usado nesta sessão."); return; }
    UI.confirmar({
      titulo: "Sacrificar " + m.rotulo + "?",
      texto: "O sacrifício é permanente: o máximo de " + (m.recurso === "pv" ? "PV" : "PE") + " cai 1 para sempre. O efeito (ignorar o dano, reduzir à metade) é aplicado por você, no próprio dano ou gasto.",
      rotuloConfirmar: "Sacrificar",
    }).then(function (ok) {
      if (!ok) return;
      if (!Array.isArray(o.sacrificios)) o.sacrificios = [];
      o.sacrificios.push({ id: "sac-" + U.uuid(), recurso: m.recurso, motivo: motivo, sessao: o.sessao.id, em: new Date().toISOString(), nota: "" });
      aoMudarOrdem(ctx);
      UI.avisoOk("Sacrifício registrado: o máximo já está menor.");
    });
  }

  function novaSessao(ctx, o) {
    o.sessao = { id: "ses-" + U.uuid(), iniciadaEm: new Date().toISOString() };
    aoMudarOrdem(ctx);
    UI.aviso("Nova sessão marcada. O uso de Cicatrizado está disponível.");
  }

  function desfazerSacrificio(ctx, o) {
    UI.confirmar({
      titulo: "Desfazer o último sacrifício?",
      texto: "Para corrigir um registro feito por engano. O máximo volta a subir 1.",
      rotuloConfirmar: "Desfazer",
    }).then(function (ok) {
      if (!ok || !o.sacrificios || !o.sacrificios.length) return;
      o.sacrificios.pop();
      aoMudarOrdem(ctx);
    });
  }

  function textoDaTrajetoria(fase) {
    var tr = fase.transicao;
    var de = C.classe(tr.de);
    var para = C.classe(tr.para);
    var t = C.TRANSICOES[tr.de];
    return (de ? de.nome : tr.de) + (tr.de === "sobrevivente" ? " (estágio " + tr.estagio + ")" : "") + " → " +
      (para ? para.nome : tr.para) + " · " + (t ? t.titulo : "treinamento") + (tr.em ? " em " + U.dataHora(tr.em) : "");
  }

  function textoAfinidade(af) {
    if (!af.escolhida) return af.adiada ? "a decidir (adiada)" : "a decidir";
    /* v9.8: "Outro" usa o nome livre; um elemento Homebrew de Ordem, o nome do catálogo. */
    var hbNome = af.elemento && af.elemento !== "outro" && C.elemento(af.elemento) ? C.elemento(af.elemento).nome : af.nomeOutro;
    var nome = af.homebrew ? hbNome + " (Homebrew)" : ((C.elemento(af.elemento) || {}).nome || af.elemento);
    return nome + (af.ativa ? " — afinidade desenvolvida" : " — conexão; a afinidade vem ao transcender");
  }

  /* =================================================================
     PODERES E HABILIDADES
     -----------------------------------------------------------------
     Tudo o que o personagem já recebeu: as automáticas da classe, os
     poderes da trilha, os escolhidos. Cada um diz de onde veio, se está
     completo e o que o sistema faz com ele. A lista não tem painel
     próprio: entra na aba Habilidades, na mesma lista das habilidades
     criadas à mão.
     ================================================================= */

  /* As habilidades das regras que a ficha tem (origem, automáticas e
     escolhidas), já na ordem da aba e sem as excluídas. A aba
     Habilidades monta os cartões com elas; a exportação em PDF/PNG
     (js/exportar/modelo-ordem.js) lê a mesma lista. */
  function aquisicoesDasRegras(o, est) {
    var aquisicoes = [];

    /* O poder da origem (v2.22): um cartão só, com id estável ligado à
       origem — trocar a origem troca o cartão, e recarregar não cria
       cópia. É APRESENTAÇÃO: o efeito numérico da origem continua vindo
       do catálogo, na camada de cálculo, e a opção interna (quando há)
       continua sendo decidida na Progressão. Excluir ou personalizar o
       cartão não mexe no cálculo. */
    var orgDaFicha = C.origem(o.origem);
    if (orgDaFicha) {
      var regOrigem = (o.escolhas || []).filter(function (r) { return r.etapa === "b.origem." + orgDaFicha.chave; })[0];
      /* Idade Variada: o poder não escolhido como benefício da origem
         (Página em Branco, Anos de Formação) não vale. */
      var IDo = global.RAMAOrdemIdade;
      var semPoderPorIdade = IDo && !IDo.recebePoderDeOrigem(o)
        ? (o.idade && o.idade.beneficiosOrigem ? "Idade (" + (IDo.faixaDaCriacao(o) || { nome: "" }).nome + "): o poder da origem não foi escolhido como benefício da origem — não vale enquanto a regra Personagens de Idade Variada estiver ligada."
          : "Idade: escolha os benefícios da origem na aba Progressão — até lá, o poder da origem não vale.")
        : "";
      var pendOrigem = est.pendencias.filter(function (p) { return p.id === "b.origem." + orgDaFicha.chave; })[0];
      var textoEscolha = "";
      if (orgDaFicha.escolha) {
        textoEscolha = pendOrigem ? "escolha pendente na Progressão"
          : (regOrigem ? (E.descrever(o, { tipo: "poderOrigem", valor: regOrigem.valor, opcoes: regOrigem.opcoes }) || "escolha registrada") : "");
      }
      aquisicoes.push({
        id: "orig|" + orgDaFicha.chave,
        chave: "origem:" + orgDaFicha.chave,
        origemChave: orgDaFicha.chave,
        nome: orgDaFicha.poder,
        estagio: textoEscolha,
        resumo: orgDaFicha.resumo,
        nota: orgDaFicha.nota || "",
        origem: "Origem · " + orgDaFicha.nome,
        automacao: orgDaFicha.automacao,
        referencia: C.referencia(orgDaFicha),
        situacao: semPoderPorIdade ? "suspensa" : (pendOrigem ? "incompleta" : "ok"),
        motivos: semPoderPorIdade ? [semPoderPorIdade] : (pendOrigem ? ["A escolha deste poder está pendente na aba Progressão."] : []),
        temEfeitos: false,
      });
    }

    E.automaticas(o).forEach(function (a) {
      aquisicoes.push({
        id: a.id,
        chave: a.entrada.chave,
        nome: a.entrada.nome,
        estagio: a.estagio,
        resumo: a.entrada.resumo,
        origem: a.preservada ? "Mantida da fase de Sobrevivente" : "Automática da classe",
        automacao: a.entrada.automacao,
        referencia: P.referencia(a.entrada, a.preservada ? "sobrevivente" : o.classe),
        situacao: "ok",
        /* As automáticas de classe não têm efeito na conta: são gasto de
           PE e anotação. Não há o que desativar. */
        temEfeitos: false,
      });
    });

    est.adquiridos.forEach(function (a) {
      /* A habilidade característica de classe Homebrew com escolha chega
         também pela vaga da escolha; o cartão é o das automáticas (com o
         estágio e a pendência), um só. */
      if (a.entrada && a.entrada.habilidadeClasse) return;
      if (a.tipo === "escolhaPerito") {
        aquisicoes.push({
          id: a.id, chave: a.chave, nome: a.nome, resumo: "As perícias escolhidas para usar com Perito.",
          origem: "Escolha · " + a.rotuloEtapa, automacao: "informacao", situacao: "ok", temEfeitos: false,
          registroId: a.registroId || "", rotuloEtapa: a.rotuloEtapa || "",
        });
        return;
      }
      var e = a.entrada;
      if (!e) {
        var org = a.tipo === "origem" ? C.origem(String(a.chave).replace(/^origem:/, "")) : null;
        aquisicoes.push({
          id: a.id, chave: a.chave, nome: a.nome, resumo: a.resumo || "",
          origem: "Escolha · " + (a.rotuloEtapa || ""), automacao: a.automacao || "informacao",
          referencia: a.fonteRef || "", situacao: "ok",
          temEfeitos: !!(org && org.efeito), efeitosDesativados: !!a.efeitosDesativados,
          registroId: a.registroId || "", rotuloEtapa: a.rotuloEtapa || "",
        });
        return;
      }
      aquisicoes.push({
        id: a.id,
        chave: e.chave,
        nome: a.nome + (a.substituida ? " (substituída)" : ""),
        resumo: a.aprimora ? "" : a.substituida ? a.substituida + " " + e.resumo : e.resumo,
        afinidade: a.afinidade || a.comAfinidade ? P.textoDaAfinidade(e) : "",
        redundante: !!a.redundante, semAfinidade: !P.temAfinidade(e),
        ocorrencia: ocorrenciaDe(o, est, a),
        origem: rotuloDaVia(a) + (a.rotuloEtapa ? " · " + a.rotuloEtapa : ""),
        automacao: e.automacao,
        nota: e.nota,
        referencia: P.referencia(e, o.classe),
        situacao: !a.valido ? "suspensa" : (a.completo === false ? "incompleta" : "ok"),
        motivos: a.motivos,
        temEfeitos: (!a.redundante || a.efeitosDesativados) && ((a.afinidade ? e.efeitosAfinidade : e.efeitos.concat(a.comAfinidade ? e.efeitosAfinidade : [])) || []).length > 0,
        efeitosDesativados: !!a.efeitosDesativados,
        /* Habilidade de trilha com opção interna (A Favorita) e alteração
           por NEX chegam sozinhas: o registro delas guarda só a opção.
           Desfazê-lo não tiraria a habilidade — então, para excluir,
           elas contam como automáticas. */
        registroId: (a.via === "opcoesBeneficio" || a.via === "alteracao") ? "" : (a.registroId || ""),
        rotuloEtapa: a.rotuloEtapa || "",
      });
    });

    /* Para a ordem "de adição": uma habilidade escolhida entrou quando a
       escolha foi registrada; uma automática não tem data e vem antes. */
    var registradoEm = {};
    (o.escolhas || []).forEach(function (r) { if (r && r.id) registradoEm[r.id] = r.registradoEm || ""; });
    aquisicoes.forEach(function (aq) { aq.adicionadoEm = aq.registroId ? (registradoEm[aq.registroId] || "") : ""; });

    /* A ordem personalizada das habilidades das regras: a guardada em
       `organizacao.habilidades.regras`, e as que ainda não estão lá no
       fim, na ordem da progressão. */
    var ativas = aquisicoes.filter(function (aq) { return !(PZ() && PZ().excluida(o, aq.id)); });
    var guardada = (Organizacao.dados(o).habilidades.regras || []);
    var posicao = {};
    guardada.forEach(function (id, i) { posicao[id] = i; });
    ativas = ativas.map(function (aq, i) { return { aq: aq, i: i }; }).sort(function (a, b) {
      var pa = posicao[a.aq.id] === undefined ? guardada.length + a.i : posicao[a.aq.id];
      var pb = posicao[b.aq.id] === undefined ? guardada.length + b.i : posicao[b.aq.id];
      return pa - pb;
    }).map(function (x) { return x.aq; });
    return { aquisicoes: aquisicoes, ativas: ativas };
  }

  /* Um poder que se repete por inteiro: o que separa este cartão dos
     outros iguais — com afinidade, só o básico, desligado — e a ligação
     entre a aquisição e a escolha que a desenvolveu. null nos demais. */
  function ocorrenciaDe(o, est, a) {
    var e = a.entrada;
    if (a.aprimora) {
      var alvo = est.adquiridos.filter(function (x) { return x.id === a.aprimora; })[0];
      var pz = alvo && PZ() ? PZ().daAquisicao(o, alvo.id) : null;
      var qual = alvo ? (pz ? pz.nome : alvo.nome) + " (" + alvo.rotuloEtapa + ")" : "uma aquisição que saiu da ficha";
      return { marca: a.efeitosDesativados ? "efeitos desativados" : a.redundante ? "não soma nada agora" : "desenvolve a afinidade", texto: "Desenvolve a afinidade de " + qual + "." +
        (alvo && alvo.efeitosDesativados ? " Aquela aquisição está com os efeitos desativados, e este benefício fica fora da conta com ela." : "") +
        (a.redundante && !a.efeitosDesativados ? (P.temAfinidade(e) ? " A afinidade automática já dá isto a ela, e esta escolha não soma de novo." : " Este poder não tem versão com afinidade cadastrada, e a escolha não soma nada.") : "") };
    }
    if (e.tipo !== "paranormal" || !e.repetivel || e.repeticaoPorOpcao || !P.temAfinidade(e) || !a.valido) return null;
    var d = a.desenvolvida;
    if (a.efeitosDesativados) return { marca: "efeitos desativados", texto: "" };
    if (d && d.desligada) return { marca: "só o básico", texto: "A afinidade desta aquisição foi desligada na escolha de " + d.etapa + "." };
    if (a.afinidade || a.comAfinidade) return { marca: "com afinidade", texto: "", com: P.textoDaAfinidade(e) };
    if (d) return { marca: "com afinidade", texto: "Afinidade desenvolvida na escolha de " + d.etapa + ".", com: P.textoDaAfinidade(e) };
    return { marca: "só o básico", texto: "Esta aquisição está só com os efeitos básicos: a afinidade dela ainda não se desenvolveu." };
  }

  /* Os aprimoramentos presos às aquisições que vão sair: ficam na ficha,
     sem aquisição, e a Progressão pede para resolver cada um. */
  function avisoDeAprimoramentos(est, ids) {
    var presos = est.adquiridos.filter(function (a) { return a.aprimora && ids.indexOf(a.aprimora) >= 0 && ids.indexOf(a.id) < 0; });
    if (!presos.length) return "";
    return (presos.length > 1 ? "As escolhas de " : "A escolha de ") + presos.map(function (a) { return a.rotuloEtapa; }).join(" e ") +
      (presos.length > 1 ? " desenvolviam" : " desenvolvia") + " a afinidade desta aquisição e " + (presos.length > 1 ? "ficam" : "fica") +
      " sem ela: a Progressão vai pedir outra aquisição para desenvolver, ou outro poder. Nenhuma outra aquisição muda.";
  }

  function poderesDasRegras(ctx, o, c) {
    var est = c.estado;
    if (!est || (!C.classe(o.classe) && !C.origem(o.origem))) {
      return {
        itens: [],
        fim: cartoesSemAquisicao(ctx, o, []),
        aviso: "Escolha uma classe na aba Geral para ver as habilidades das regras.",
        biblioteca: { classe: "", nomes: nomesPersonalizados(o) },
      };
    }

    var lista = aquisicoesDasRegras(o, est);
    var aquisicoes = lista.aquisicoes, ativas = lista.ativas;
    var ordemAtual = ativas.map(function (aq) { return aq.id; });

    var nomes = [];
    /* Cada habilidade das regras vai para a aba como um DESCRITOR: a aba
       decide em que pasta ela aparece e em que posição, e monta o cartão
       com a alça e com Subir/Descer daquela pasta. Arrastar uma delas
       grava só isso — lugar e posição, em `organizacao.habilidades` —, e
       a aquisição, o texto e a personalização ficam como estavam. */
    var regras = [];
    ativas.forEach(function (aq) {
      /* Excluída da ficha: não aparece na lista, e o motor já tirou os
         efeitos dela da conta. Fica na seção de excluídas, no fim. */
      var pz = PZ() ? PZ().daAquisicao(o, aq.id) : null;
      nomes.push(aq.nome);
      if (pz) nomes.push(pz.nome);
      regras.push({
        id: aq.id,
        nome: pz ? pz.nome : aq.nome + (aq.estagio ? " · " + aq.estagio : ""),
        adicionado: aq.adicionadoEm || "",
        criar: function (opcoes) { return cartaoDeAquisicao(ctx, o, aq, pz, opcoes); },
      });
    });

    var idsAtuais = aquisicoes.map(function (aq) { return aq.id; });
    /* O que não é habilidade ativa vai para o FIM da lista, depois das
       criadas à mão: versões sem aquisição e as excluídas. */
    var fim = cartoesSemAquisicao(ctx, o, idsAtuais);
    var secaoExcluidas = cartaoDeExcluidas(ctx, o, idsAtuais);
    if (secaoExcluidas) fim.push(secaoExcluidas);

    return {
      regras: regras,
      ordemDasRegras: ordemAtual,
      org: Organizacao.dados(o).habilidades,
      arrastar: Organizacao.podeArrastar(ctx, "habilidades"),
      fim: fim,
      ordenacao: { modo: Organizacao.modo(ctx, "habilidades"), barra: Organizacao.barra(ctx, "habilidades") },
      biblioteca: { classe: o.classe, nomes: nomes.concat(nomesPersonalizados(o)),
        registrarExtra: C.classe(o.classe) && ctx.podeEditar && ctx.podeEditar() ? function (chave, jaTem, aoGravar) { trazerPoder(ctx, o, chave, jaTem, aoGravar); } : null },
      aviso: !C.classe(o.classe)
        ? "O poder da origem já aparece aqui. Escolha uma classe para ver as outras habilidades das regras."
        : regras.length
        ? "“Entra na conta”: o efeito já está nos números da ficha. “Parte na conta”: uma parte está, o resto é aplicado na cena. “Anotação”: o efeito depende da cena ou de gasto de PE. As que vêm das regras são escolhidas na aba Progressão; no modo edição, o menu de cada uma cria uma versão personalizada só desta ficha."
        : "",
    };
  }

  /* "Da biblioteca": o poder entra como aquisição extra, já valendo. Só
     abre janela quando ele pede uma escolha (um elemento, uma perícia).
     Sem cumprir os requisitos (ou já tendo o poder), pergunta se é isso
     mesmo; confirmado, entra com a exceção registrada. */
  async function trazerPoder(ctx, o, chave, jaTem, aoGravar) {
    var bruto = { ref: "x" + U.uuid().replace(/[^A-Za-z0-9]/g, "").slice(0, 20), tipo: "poder", chave: chave, opcoes: {}, procedencia: "Da biblioteca" };
    var a = E.simularExtra(o, bruto, contextoDe(ctx)).avaliacao;
    var fora = a && a.motivos.length ? a.motivos.join(" ").replace(/Requisito: /g, "").replace(/ [(][^()]*etapa[^()]*[)]/g, "") : "";
    if (fora || jaTem) {
      var nome = global.RAMAOrdemPoderes.poder(chave).nome;
      var certeza = await UI.confirmar({
        titulo: fora && !jaTem ? "Você não cumpre os requisitos" : "Você já tem " + nome,
        texto: (fora ? fora + " " : "") + "Tem certeza de que quer trazer " + nome + (jaTem ? " de novo" : "") + "?",
        rotuloConfirmar: "Trazer mesmo assim",
      });
      if (!certeza) return;
    }
    if (fora) bruto.excecao = { motivo: "Trazido da biblioteca, confirmado sem cumprir os requisitos" };
    function gravado(x) {
      if (aoGravar) aoGravar();
      aoMudarOrdem(ctx);
      UI.avisoOk(x.nome + " entrou na ficha.");
    }
    if (a && a.faltam.length) {
      ES.abrirExtra({ ordem: o, contexto: contextoDe(ctx), rituais: rituaisDe(ctx), ctx: ctx, chave: chave, excecao: bruto.excecao, aoGravar: gravado });
      return;
    }
    var x = E.gravarExtra(o, bruto);
    if (x) gravado(x);
  }

  function PZ() { return global.RAMAOrdemPersonalizacao || null; }

  function nomesPersonalizados(o) {
    return (Array.isArray(o.personalizacoes) ? o.personalizacoes : []).map(function (p) { return p && p.nome; }).filter(Boolean);
  }

  function rotuloDaVia(a) {
    if (a.via === "trilha") return "Trilha";
    if (a.via === "estagio") return "Sobrevivente";
    if (a.via === "opcoesBeneficio") {
      if (a.entrada && a.entrada.tipo === "sobrevivente") return "Sobrevivente";
      if (a.entrada && a.entrada.tipo === "treinamento") return "Transição";
      if (a.entrada && a.entrada.tipo === "afinidade") return "Conhecimento";
      return "Trilha";
    }
    /* Evolução Modular (AS6): a vaga diz o grupo — e que é da regra. */
    if (a.via === "poderClasse" && /\.poderCombate$/.test(a.etapaId || "")) return "Poder de combate (modular)";
    if (a.via === "poderClasse" && /\.poderUtilidade$/.test(a.etapaId || "")) return "Poder de utilidade (modular)";
    if (a.via === "poderClasse") return "Poder de classe";
    if (a.via === "versatilidade") return "Versatilidade";
    if (a.via === "transcenderExposicao") return "Transcender";
    if (a.via === "transcenderItem") return "Transcender com item";
    if (a.via === "poderOrigem") return "Origem";
    if (a.via === "alteracao") return "Alteração por NEX";
    return "Escolha";
  }

  function rotuloDaAutomacao(automacao) {
    if (automacao === "calculo") return "entra na conta";
    if (automacao === "parcial") return "parte na conta";
    return "anotação";
  }

  /* =================================================================
     VERSÃO PERSONALIZADA DE UMA HABILIDADE OFICIAL
     -----------------------------------------------------------------
     Uma aquisição mostra UMA habilidade: a oficial ou, se a mesa
     personalizou, a versão desta ficha — nunca as duas. A versão é
     apresentação (personalizacao.js); o que entra na conta continua
     vindo do motor de progressão, e só muda se a pessoa desligar os
     efeitos daquela ocorrência explicitamente.
     ================================================================= */

  /* opcoes = { acoesDeOrdem: [itens de menu], alca: elemento } — quem
     sabe em que pasta o cartão mora é a aba Habilidades. */
  function cartaoDeAquisicao(ctx, o, aq, pz, opcoes) {
    var op = opcoes || {};
    var situacaoExtra = aq.situacao === "suspensa" ? "suspenso" : (aq.situacao === "incompleta" ? "incompleto" : "");
    var nomeOficial = aq.nome + (aq.estagio ? " · " + aq.estagio : "");
    var titulo = pz ? pz.nome : nomeOficial;

    var acoes = null;
    if (ctx.emEdicao() && PZ()) {
      var opcoes = [{
        rotulo: pz ? "Editar versão personalizada" : "Editar",
        aoClicar: function () { editarAquisicao(ctx, o, aq, pz); },
      }];
      if (pz) {
        opcoes.push({ rotulo: "Salvar na minha biblioteca Homebrew", aoClicar: function () { salvarPersonalizadaNaBiblioteca(ctx, o, aq, pz); } });
      }
      (op.acoesDeOrdem || []).forEach(function (x) { opcoes.push(x); });
      opcoes.push("separador");
      if (pz) {
        opcoes.push({ rotulo: "Restaurar versão oficial", perigo: true, aoClicar: function () { restaurarOficial(ctx, o, aq, pz); } });
      }
      opcoes.push({ rotulo: "Excluir", perigo: true, aoClicar: function () { excluirAquisicao(ctx, o, aq, pz); } });
      acoes = [UI.menu(opcoes, { rotulo: "Opções de " + titulo, icone: "tresPontos" })];
    }

    var avisos = [
      aq.situacao === "suspensa" ? el("p.t-mini.t-erro", { texto: "Efeitos suspensos: " + (aq.motivos || []).join(" ") }) : null,
      aq.situacao === "incompleta" ? el("p.t-mini.t-aviso", { texto: "Incompleto: resolva a opção na aba Progressão. Os efeitos entram depois disso." }) : null,
    ];

    var conteudo;
    if (pz) {
      conteudo = [
        el("p.t-mini", { texto: pz.origem || aq.origem }),
        el("p.habilidade__texto", { class: pz.negrito ? "habilidade__texto--negrito" : "", texto: pz.texto || "Sem descrição." }),
        aq.estagio ? el("p.t-mini", { texto: "Estágio atual pelas regras: " + aq.estagio }) : null,
        aq.ocorrencia && aq.ocorrencia.texto ? el("p.t-mini", { texto: aq.ocorrencia.texto }) : null,
        el("p.ordem-personalizada", {}, [
          el("span.etiqueta", { texto: "personalizada" }),
          el("span.t-mini", { texto: "Versão desta ficha, baseada em " + aq.nome + " (" + aq.origem + "). O catálogo oficial não mudou." }),
        ]),
        linhaDeAutomacao(aq, pz),
      ].concat(avisos, [
        aq.referencia ? el("p.criacao-fonte", { texto: "Original: " + aq.referencia }) : null,
      ]);
    } else {
      conteudo = [
        el("p.t-mini", { texto: aq.origem }),
        aq.resumo ? el("p", { texto: aq.resumo }) : null,
        aq.afinidade ? el("p.t-mini", { texto: "Com afinidade: " + aq.afinidade }) : null,
        aq.ocorrencia && aq.ocorrencia.com && !aq.afinidade ? el("p.t-mini", { texto: "Com afinidade: " + aq.ocorrencia.com }) : null,
        aq.ocorrencia && aq.ocorrencia.texto ? el("p.t-mini", { texto: aq.ocorrencia.texto }) : null,
        aq.redundante && !(aq.ocorrencia && !aq.efeitosDesativados) ? el("p.t-mini", { texto: aq.semAfinidade ? "Segunda escolha: este poder não tem versão com afinidade cadastrada, e ela não soma nada."
          : aq.efeitosDesativados ? "Segunda escolha com os efeitos desativados: o benefício da afinidade fica fora da conta deste poder."
          : "Segunda escolha: a afinidade já dá isto sozinha ao poder, e esta não soma de novo." }) : null,
        aq.ocorrencia && aq.ocorrencia.marca === "não soma nada agora" ? null : linhaDeAutomacao(aq, null),
        aq.nota ? el("p.t-mini", { texto: aq.nota }) : null,
        /* O poder da origem que se usa: os controles dele. */
        aq.origemChave && global.RAMASecaoOrigens ? global.RAMASecaoOrigens.controles(ctx, C.origem(aq.origemChave)) : null,
        /* Os poderes que são uma ação registrável (Arquivos Secretos 1). */
        !aq.origemChave && aq.situacao === "ok" && global.RAMASecaoOrigens && global.RAMASecaoOrigens.controlesDePoder
          ? global.RAMASecaoOrigens.controlesDePoder(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo2 ? global.RAMAFichaArquivo2.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo4 ? global.RAMAFichaArquivo4.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.controles(ctx, aq) : null,
        !aq.origemChave && aq.situacao === "ok" && global.RAMAFichaArquivo9 ? global.RAMAFichaArquivo9.controles(ctx, aq) : null,
      ].concat(avisos, [
        aq.referencia ? el("p.criacao-fonte", { texto: aq.referencia }) : null,
      ]);
    }

    var etiqueta = pz ? UI.etiquetaColorida(pz.etiqueta) : null;
    var caixa = UI.recolhivel({
      titulo: titulo,
      subtitulo: etiqueta ? [etiqueta] : null,
      extra: situacaoExtra || (pz ? (pz.origem || aq.origem) : aq.origem) + (aq.ocorrencia ? " · " + aq.ocorrencia.marca : ""),
      classe: "ordem-poder ordem-poder--" + aq.situacao + (pz ? " ordem-poder--personalizada" : ""),
      conteudo: el("div.pilha--curta", { class: "pilha" }, conteudo),
      acoes: acoes,
      alca: op.alca || null,
    });
    caixa.dataset.aquisicao = aq.id;
    caixa.dataset.adicionado = aq.adicionadoEm || "";
    if (pz && pz.cor) {
      caixa.dataset.cor = "sim";
      caixa.style.setProperty("border-left-color", pz.cor);
    }
    return caixa;
  }

  /* O que a ficha faz com a habilidade — sem deixar um texto novo
     parecer uma mecânica nova. */
  function linhaDeAutomacao(aq, pz) {
    if (pz && aq.temEfeitos && aq.efeitosDesativados) {
      return el("p.ordem-automacao", {}, [
        el("span.etiqueta.etiqueta--desligada", { texto: "efeitos desativados" }),
        el("span.t-mini", { texto: "Nesta versão os efeitos automáticos do original não entram na conta." }),
      ]);
    }
    if (pz) {
      return el("p.ordem-automacao", {}, [
        ES.etiquetaAutomacao(aq.automacao),
        el("span.t-mini", {
          texto: aq.temEfeitos
            ? "Automação herdada do original. O texto desta versão não cria nem muda efeitos."
            : "Como o original, sem efeito automático na conta.",
        }),
      ]);
    }
    return ES.etiquetaAutomacao(aq.automacao);
  }

  function textoOficial(aq) {
    return [aq.resumo, aq.afinidade ? "Com afinidade: " + aq.afinidade : ""].filter(Boolean).join("\n\n");
  }

  function editarAquisicao(ctx, o, aq, pz) {
    var desativar = !!(pz && pz.efeitos === "desativados");

    var atual = pz || {
      nome: aq.nome,
      origem: aq.origem,
      texto: textoOficial(aq),
      cor: "",
      negrito: false,
    };

    var aviso = el("p.t-mini.ordem-personalizacao-aviso", {
      texto: pz
        ? "Versão personalizada de " + aq.nome + ", só nesta ficha."
        : "Ao salvar, esta ficha passa a mostrar uma versão personalizada de " + aq.nome + ". O catálogo oficial e as outras fichas não mudam.",
    });

    var automacao;
    if (aq.temEfeitos) {
      automacao = el("div.ordem-personalizacao-automacao", {}, [
        el("p.t-mini", {
          texto: "Automação herdada do original: " + rotuloDaAutomacao(aq.automacao) +
            ". Mudar nome, texto, cor ou etiqueta não muda o que entra na conta, e um texto novo não cria efeito novo.",
        }),
        el("label.r-marca", {}, [
          el("input", {
            type: "checkbox", checked: desativar,
            onchange: function (ev) { desativar = ev.target.checked; },
          }),
          el("span", { texto: "Desativar os efeitos automáticos desta ocorrência" }),
        ]),
        el("p.r-ajuda", {
          texto: "Tira da conta só o que vem desta aquisição. Bônus de outras fontes e ajustes manuais continuam. A escolha na Progressão não muda.",
        }),
      ]);
    } else {
      automacao = el("p.t-mini.ordem-personalizacao-automacao", {
        texto: "O original não tem efeito automático na conta: é aplicado na hora do jogo. Esta versão também não terá.",
      });
    }

    global.RAMASecaoHabilidades.editorDeHabilidade({
      titulo: pz ? "Editar versão personalizada" : "Personalizar " + aq.nome,
      atual: atual,
      antes: [aviso],
      depois: [automacao],
      rotuloSalvar: "Salvar",
      aoSalvar: function (dados, fechar) {
        var gravada = PZ().salvar(o, aq.id, aq.chave, Object.assign({}, dados, {
          efeitos: aq.temEfeitos && desativar ? "desativados" : "herdados",
        }));
        if (!gravada) { UI.avisoErro("A versão personalizada precisa de um nome."); return; }
        fechar();
        /* Os efeitos podem ter mudado: recalcula e apara os recursos. */
        aoMudarOrdem(ctx);
        UI.avisoOk(pz ? "Versão personalizada atualizada." : gravada.nome + " agora é uma versão personalizada desta ficha.");
      },
    });
  }

  async function restaurarOficial(ctx, o, aq, pz) {
    var certeza = await UI.confirmar({
      titulo: "Restaurar a versão oficial?",
      texto: "O nome, o texto, a cor e a etiqueta personalizados desta ocorrência (" + pz.nome + ") serão substituídos pela versão oficial de " + aq.nome + ".",
      detalhe: "A habilidade volta ao texto ATUAL do catálogo do R.A.M.A. — não a uma cópia de quando foi personalizada — e os efeitos automáticos voltam a valer. A cópia salva na biblioteca, se houver, continua lá.",
      rotuloConfirmar: "Restaurar",
      perigo: true,
    });
    if (!certeza) return;
    PZ().restaurar(o, aq.id);
    aoMudarOrdem(ctx);
    UI.avisoOk(aq.nome + " voltou à versão oficial.");
  }

  /* `gravacao`: só pelo botão do aviso (`retomar`, da resposta). Vai a
     versão como está na ficha agora. */
  async function salvarPersonalizadaNaBiblioteca(ctx, o, aq, pz, gravacao) {
    var g = gravacao || global.RAMAApi.gravacaoDaFicha(ctx.personagemId + "|personalizada|" + aq.id);
    o = ctx.ficha.ordem || o;
    pz = PZ().daAquisicao(o, aq.id) || pz;
    var r = await global.RAMASecaoHabilidades.paraBibliotecaPrivada({
      nome: pz.nome, origem: pz.origem, texto: pz.texto, cor: pz.cor, negrito: pz.negrito, etiqueta: pz.etiqueta,
    }, pz.homebrewId, g, function (retomar) { salvarPersonalizadaNaBiblioteca(ctx, o, aq, pz, retomar); });
    if (!r) return;
    if (pz.homebrewId !== r.dados.id) {
      PZ().marcarHomebrew(o, aq.id, r.dados.id);
      ctx.alterou();
    }
    UI.avisoDeGuardado(r, pz.nome, pz.nome + " foi guardada na sua biblioteca Homebrew, como privada. A ficha continua com a própria cópia.");
  }

  /* Personalizações cuja aquisição não existe mais: a classe, a trilha
     ou uma escolha mudou. Aparecem, sem conceder nada, para recuperar
     ou excluir — nunca somem sozinhas. */
  function cartoesSemAquisicao(ctx, o, idsAtuais) {
    if (!PZ()) return [];
    return PZ().semAquisicao(o, idsAtuais).map(function (pz) {
      var poder = P.poder(pz.poder);
      var acoes = ctx.emEdicao() ? [UI.menu([
        { rotulo: "Transformar em habilidade comum", aoClicar: function () {
            var comum = PZ().comoHabilidade(pz);
            comum.adicionadoEm = U.agoraISO();
            H().inserir(ctx.ficha.habilidades, comum, null);
            PZ().restaurar(o, pz.aquisicao);
            aoMudarOrdem(ctx);
            UI.avisoOk(pz.nome + " agora é uma habilidade comum da ficha.");
          } },
        "separador",
        { rotulo: "Excluir versão personalizada", perigo: true, aoClicar: async function () {
            var certeza = await UI.confirmar({
              titulo: "Excluir " + pz.nome + "?",
              texto: "A versão personalizada sai da ficha. Ela não tem aquisição correspondente e não concede nenhum efeito.",
              rotuloConfirmar: "Excluir", perigo: true,
            });
            if (!certeza) return;
            PZ().restaurar(o, pz.aquisicao);
            aoMudarOrdem(ctx);
          } },
      ], { rotulo: "Opções de " + pz.nome, icone: "tresPontos" })] : null;

      var etiqueta = UI.etiquetaColorida(pz.etiqueta);
      return UI.recolhivel({
        titulo: pz.nome,
        subtitulo: etiqueta ? [etiqueta] : null,
        extra: "sem aquisição",
        classe: "ordem-poder ordem-poder--orfa",
        conteudo: el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini.t-aviso", {
            texto: "A aquisição desta versão personalizada não existe mais na ficha (a classe, a trilha ou uma escolha da progressão mudou). Ela não concede nenhum efeito. Se a mesma aquisição voltar, ela volta a valer.",
          }),
          el("p.habilidade__texto", { class: pz.negrito ? "habilidade__texto--negrito" : "", texto: pz.texto || "Sem descrição." }),
          el("p.criacao-fonte", { texto: "Baseada em " + (poder ? poder.nome : pz.poder || "habilidade oficial") }),
        ]),
        acoes: acoes,
      });
    });
  }

  function H() { return global.RAMAHabilidades; }

  /* =================================================================
     EXCLUIR UMA HABILIDADE OFICIAL
     -----------------------------------------------------------------
     Duas situações, e a tela diz qual antes de fazer:

       escolhida   (tem registro na progressão) — excluir DESFAZ a
                   escolha: a etapa volta a ficar pendente, para escolher
                   de novo, e os efeitos dela saem. É o mesmo "Desfazer"
                   da aba Progressão.
       automática  (classe, trilha) — não há escolha para desfazer. A
                   habilidade sai da lista, os efeitos deixam de entrar
                   na conta, e ela fica em "excluídas", restaurável.
     ================================================================= */

  async function excluirAquisicao(ctx, o, aq, pz) {
    if (aq.registroId) {
      var antes = E.estado(o, contextoDe(ctx));
      var registro = (o.escolhas || []).filter(function (r) { return r.id === aq.registroId; })[0];
      var mesmaEscolha = antes.adquiridos.filter(function (a) { return a.registroId === aq.registroId; });
      var junto = mesmaEscolha.filter(function (a) { return a.id !== aq.id; }).map(function (a) { return a.nome; });

      var copia = JSON.parse(JSON.stringify(o));
      E.remover(copia, aq.registroId);
      var depois = E.estado(copia, contextoDe(ctx));
      var afetados = [];
      Object.keys(depois.avaliacoes).forEach(function (id) {
        var a = antes.avaliacoes[id];
        var d = depois.avaliacoes[id];
        if (a && a.valido && d && !d.valido) {
          var x = (o.escolhas || []).filter(function (e) { return e.id === id; })[0];
          afetados.push(x ? x.nome : "uma escolha");
        }
      });

      var detalhes = [];
      if (junto.length) detalhes.push("Sai junto, por ser a mesma escolha: " + junto.join(", ") + ".");
      var presos = avisoDeAprimoramentos(antes, mesmaEscolha.map(function (a) { return a.id; }));
      if (presos) detalhes.push(presos);
      if (afetados.length) detalhes.push("Deixam de cumprir requisito (não são apagadas, ficam marcadas): " + afetados.join(", ") + ".");
      if (pz || mesmaEscolha.some(function (a) { return PZ() && PZ().daAquisicao(o, a.id); })) {
        detalhes.push("A versão personalizada desta escolha é apagada junto.");
      }

      var certeza = await UI.confirmar({
        titulo: "Excluir " + (pz ? pz.nome : aq.nome) + "?",
        texto: "Esta habilidade foi escolhida em " + (aq.rotuloEtapa || "uma etapa da progressão") +
          (registro && registro.nome ? " (" + registro.nome + ")" : "") +
          ". Excluir desfaz a escolha: a etapa volta a ficar pendente na aba Progressão, para escolher de novo, e os efeitos dela saem da conta.",
        detalhe: detalhes.join(" ") || "Nenhuma outra escolha é afetada.",
        rotuloConfirmar: "Excluir",
        perigo: true,
      });
      if (!certeza) return;

      E.remover(o, aq.registroId);
      if (PZ()) PZ().esquecerAquisicoes(o, mesmaEscolha.map(function (a) { return a.id; }));
      aoMudarOrdem(ctx);
      UI.avisoOk("Escolha desfeita. A etapa está pendente na aba Progressão.");
      return;
    }

    var ok = await UI.confirmar({
      titulo: "Excluir " + (pz ? pz.nome : aq.nome) + " da ficha?",
      texto: aq.nome + " vem sozinha pelas regras (" + aq.origem + "), então não há escolha para desfazer. Ela sai da lista de habilidades, e os efeitos automáticos dela deixam de entrar na conta.",
      detalhe: "Nada é apagado: ela fica em “Habilidades oficiais excluídas”, no fim da lista, e pode ser restaurada" +
        (pz ? " — com a versão personalizada" : "") + ". Para trocar de classe ou trilha, use as abas Geral e Progressão.",
      rotuloConfirmar: "Excluir",
      perigo: true,
    });
    if (!ok) return;

    PZ().excluir(o, aq.id, aq.chave, aq.nome);
    aoMudarOrdem(ctx);
    UI.avisoOk(aq.nome + " saiu da ficha. Dá para restaurar no fim da lista.");
  }

  function cartaoDeExcluidas(ctx, o, idsAtuais) {
    if (!PZ()) return null;
    var lista = Array.isArray(o.excluidas) ? o.excluidas : [];
    if (!lista.length) return null;
    var existe = {};
    idsAtuais.forEach(function (id) { existe[id] = true; });

    var linhas = lista.map(function (x) {
      var semAquisicao = !existe[x.aquisicao];
      return el("div.ordem-excluida", {}, [
        el("div.ordem-excluida__texto", {}, [
          el("span.t-forte", { texto: x.nome }),
          el("span.t-mini", {
            texto: semAquisicao
              ? "A aquisição não existe mais na ficha; não há o que restaurar."
              : "Excluída da ficha. Os efeitos automáticos não entram na conta.",
          }),
        ]),
        ctx.emEdicao()
          ? el("button.r-botao.r-botao--mini", {
              type: "button",
              texto: semAquisicao ? "Tirar da lista" : "Restaurar",
              "aria-label": (semAquisicao ? "Tirar da lista " : "Restaurar ") + x.nome,
              onclick: function () {
                PZ().reincluir(o, x.aquisicao);
                aoMudarOrdem(ctx);
                if (!semAquisicao) UI.avisoOk(x.nome + " voltou para a ficha.");
              },
            })
          : null,
      ]);
    });

    return UI.recolhivel({
      titulo: "Habilidades oficiais excluídas (" + lista.length + ")",
      extra: ctx.emEdicao() ? "restaurar" : "",
      classe: "ordem-poder ordem-poder--excluidas",
      conteudo: el("div.pilha--curta", { class: "pilha" }, [
        el("p.t-mini", { texto: "Habilidades que chegam sozinhas pelas regras e foram tiradas desta ficha. Nada foi apagado." }),
      ].concat(linhas, [
        ctx.emEdicao() ? null : el("p.t-mini", { texto: "Entre no modo edição para restaurar." }),
      ])),
    });
  }

  /* Um id de HTML por proficiência, sem duas iguais: "Teste A" e "Teste-A"
     são proficiências diferentes, e cada caractere fora de a–z e 0–9 vira o
     próprio código (o "_" também, então a troca não se confunde). */
  function idDeTela(prefixo, chave) {
    return prefixo + String(chave).replace(/[^a-z0-9]/g, function (c) { return "_" + c.charCodeAt(0).toString(16) + "_"; });
  }

  /* As escritas à mão que acabaram de ser desmarcadas: continuam na lista,
     para poder voltar atrás, até a edição terminar. Nada disto é salvo. */
  var desmarcadas = { ficha: "", textos: [] };
  function desmarcadasDe(ctx) {
    var ficha = String(ctx.personagemId || ctx.ficha.id || "");
    if (desmarcadas.ficha !== ficha) desmarcadas = { ficha: ficha, textos: [] };
    return desmarcadas.textos;
  }

  /* Proficiências e resistências no modo Edição. As proficiências são uma
     lista de marcar; cada resistência mostra de onde vem, o ajuste desta
     ficha (que soma ao que as regras dão) e o total. */
  function edicaoDeResistencias(ctx, o, c) {
    var r = c.resistencias;
    function mudou(foco, reserva) {
      aoMudarOrdem(ctx);
      if (foco) setTimeout(function () {
        var a = document.querySelector('[data-foco="' + foco + '"]') || (reserva && document.querySelector('[data-foco="' + reserva + '"]'));
        if (a) a.focus();
      }, 0);
    }

    /* A recusa fica escrita no painel (a tela não se refaz) e a caixa volta
       ao que a ficha tem. */
    var recusa = el("p.t-mini.t-aviso", { role: "alert", hidden: true });
    function recusar(texto) {
      recusa.hidden = false;
      recusa.textContent = "Nada mudou em “" + texto + "”: a ficha já tem " + R.MAX_PROFICIENCIAS_MANUAIS +
        " correções de proficiência, que é o máximo. Volte uma delas ao automático ou remova uma, e tente de novo.";
    }

    /* As caixas usam "prof-" + o nome da proficiência; o campo de incluir
       fica fora desse prefixo, para nenhum nome escrito cair no dele. */
    var CAMPO_DE_INCLUSAO = "proficiencia-nova";
    var soltas = desmarcadasDe(ctx);
    var lista = R.proficienciasParaEditar(o);
    var naLista = Object.create(null);
    lista.forEach(function (p) { naLista[p.id] = true; });
    soltas.forEach(function (p) { if (!naLista[p.id]) lista.push({ id: p.id, texto: p.texto, tem: false, fonte: "", correcao: "", solta: true }); });

    var marcas = lista.map(function (p) {
      var id = idDeTela("prof-", p.id);
      var nota = p.solta ? "fora da ficha; sai desta lista no fim da edição"
        : p.correcao === "retirada" ? (p.fonte ? p.fonte + ", retirada à mão" : "retirada à mão; hoje nenhuma regra dá")
          : p.correcao === "adicionada" ? (p.fonte ? p.fonte + ", e também à\u00a0mão" : "à\u00a0mão")
            : p.fonte;
      var escrita = p.correcao === "adicionada" && !p.fonte && !p.doLivro;
      return el("li", {}, [
        el("label.r-marca", { for: id }, [
          el("input", { id: id, type: "checkbox", checked: p.tem, dataset: { foco: id },
            onchange: function (ev) {
              var quer = ev.target.checked;
              if (!R.definirProficiencia(o, p.texto, quer)) { ev.target.checked = p.tem; recusar(p.texto); return; }
              for (var i = soltas.length - 1; i >= 0; i--) if (soltas[i].id === p.id) soltas.splice(i, 1);
              if (escrita && !quer) soltas.push({ id: p.id, texto: p.texto });
              mudou(id);
            } }),
          el("span", {}, [p.texto, nota ? el("span.t-mini", { texto: " " + nota }) : null]),
        ]),
        p.correcao ? el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: escrita ? "Remover" : "Voltar ao automático",
          "aria-label": (escrita ? "Remover " : "Voltar ao automático: ") + p.texto,
          onclick: function () { R.restaurarProficiencia(o, p.texto); mudou(id, CAMPO_DE_INCLUSAO); },
        }) : null,
      ]);
    });
    var corrigidas = (o.proficienciasManuais || []).length;

    var outra = UI.campo({ rotulo: "Outra proficiência", limite: 80 });
    outra.entrada.dataset.foco = CAMPO_DE_INCLUSAO;
    function adicionarOutra() {
      var t = U.texto(outra.entrada.value).trim();
      if (!t) { outra.marcarErro("Escreva a proficiência."); outra.entrada.focus(); return; }
      if (R.temProficiencia(o, t)) { outra.marcarErro("A ficha já tem essa proficiência."); outra.entrada.focus(); return; }
      if (!R.definirProficiencia(o, t, true)) { outra.marcarErro("A ficha já tem " + R.MAX_PROFICIENCIAS_MANUAIS + " correções de proficiência, que é o máximo. Remova uma para adicionar outra."); outra.entrada.focus(); return; }
      mudou(CAMPO_DE_INCLUSAO);
    }
    outra.entrada.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); adicionarOutra(); } });

    var linhas = r.dano.map(function (d) { return { alvo: "rd:" + d.tipo, nome: d.rotulo, conta: d.conta }; });
    if (r.testes.total || r.testes.mesa) linhas.push({ alvo: "resistencia:testes", nome: "Testes de resistência", conta: r.testes });
    if (r.testesParanormal.total || r.testesParanormal.mesa) linhas.push({ alvo: "resistencia:paranormal", nome: "Contra efeitos paranormais", conta: r.testesParanormal });

    var CHEIA = "A ficha já tem o máximo de operações da aba Regras. Remova uma para criar outra.";
    var FORA = {
      desligado: "O ajuste está desativado na aba Regras e não entra no total.",
      campanha: "O ajuste não entra no total: na aba Regras, este valor segue só as regras da campanha.",
      formula: "O ajuste não entra no total: uma fórmula da aba Regras substitui a conta inteira.",
    };

    /* De onde vem o total, numa linha: cada fonte com o que ela dá. */
    function origens(conta) {
      return (conta.parcelas || []).map(function (p) {
        var deCampanha = p.mesa && p.mesa.origem === "campanha";
        return p.rotulo + (deCampanha && !/campanha/i.test(p.rotulo) ? " (campanha)" : "") + " " + (p.substituida ? "substituída" : U.comSinal(p.valor));
      }).join(" · ");
    }

    function linha(l) {
      var foco = "resistencia-" + l.alvo.replace(":", "-");
      var atual = R.ajusteDeResistencia(o, l.alvo);
      var campo = UI.campo({ rotulo: "Ajuste", tipo: "numero", limite: 4, valor: String(atual),
        aoMudar: function (v) {
          var lido = validarExtra(v);
          if (!lido.ok) { campo.marcarErro(lido.mensagem); return; }
          campo.marcarErro("");
          if (lido.valor === atual) return;
          if (!R.definirAjusteDeResistencia(o, l.alvo, lido.valor)) { campo.entrada.value = String(atual); campo.marcarErro(CHEIA); return; }
          mudou();
        } });
      campo.entrada.dataset.foco = foco;
      campo.entrada.setAttribute("aria-label", "Ajuste em " + l.nome);
      var fora = FORA[R.situacaoDoAjusteDeResistencia(o, l.alvo, l.conta)];
      var deOnde = origens(l.conta);
      return el("li.resistencia-edicao", {}, [
        el("div.resistencia-edicao__nome", {}, [el("strong", { texto: l.nome }), deOnde ? el("span.t-mini", { texto: " " + deOnde }) : null]),
        campo,
        valorCalculado(l.nome, l.conta, "", { curto: "Total", foco: foco + "-total" }),
        el("button.r-botao", { type: "button", texto: "Tirar", disabled: !atual, "aria-label": "Tirar o ajuste em " + l.nome,
          onclick: function () { R.definirAjusteDeResistencia(o, l.alvo, 0); mudou(foco, "resistencia-nova"); } }),
        fora ? el("p.t-mini.t-aviso.resistencia-edicao__nota", { texto: fora }) : null,
      ]);
    }

    var ED = global.RAMAOrdemMesaEditor;
    var tem = {};
    linhas.forEach(function (l) { tem[l.alvo] = true; });
    var livres = (ED ? ED.alvosDisponiveis("campanha", o) : []).filter(function (a) { return a.grupo === "resistencias" && !tem[a.id]; })
      .sort(function (a, b) { return (a.id.indexOf("rd:") === 0 ? 0 : 1) - (b.id.indexOf("rd:") === 0 ? 0 : 1); });
    var qual = UI.campo({ rotulo: "Resistência", tipo: "selecao", opcoes: livres.map(function (a) { return { valor: a.id, rotulo: a.rotulo }; }) });
    qual.entrada.dataset.foco = "resistencia-nova";
    var quanto = UI.campo({ rotulo: "Valor", tipo: "numero", limite: 4, valor: "5" });
    function adicionar() {
      var lido = validarExtra(quanto.entrada.value);
      if (lido.ok && !lido.valor) lido = { ok: false, mensagem: "Use um valor diferente de 0." };
      if (!lido.ok) { quanto.marcarErro(lido.mensagem); quanto.entrada.focus(); return; }
      if (!R.definirAjusteDeResistencia(o, qual.entrada.value, lido.valor)) { quanto.marcarErro(CHEIA); return; }
      mudou("resistencia-nova");
    }
    quanto.entrada.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); adicionar(); } });

    return el("div.pilha", {}, [
      el("h3.t-secao", { texto: "Proficiências" }),
      el("ul.proficiencias-edicao", {}, marcas),
      recusa,
      corrigidas ? el("p.t-mini", { texto: "Correções à mão: " + corrigidas + " de " + R.MAX_PROFICIENCIAS_MANUAIS + ". As outras seguem a classe, a trilha e os poderes." }) : null,
      el("div.linha-de-adicao", {}, [outra, el("button.r-botao", { type: "button", texto: "Adicionar", "aria-label": "Adicionar proficiência", onclick: adicionarOutra })]),
      el("h3.t-secao", { texto: "Resistências" }),
      linhas.length ? el("ul.resistencias-edicao", {}, linhas.map(linha)) : el("p.t-mini", { texto: "Nenhuma resistência nesta ficha." }),
      livres.length ? el("div.linha-de-adicao", {}, [qual, quanto, el("button.r-botao", { type: "button", texto: "Adicionar", "aria-label": "Adicionar resistência", onclick: adicionar })]) : null,
      el("p.t-mini", { texto: "O ajuste soma ao que a classe, os poderes e os itens já dão. Ele também aparece na aba Regras." }),
    ]);
  }

  function painelResistencias(ctx, o, c) {
    var r = c.resistencias;
    if (ctx.emEdicao() && ctx.podeEditar()) {
      return UI.painel("Proficiências e resistências", el("div.pilha", {}, [
        edicaoDeResistencias(ctx, o, c),
        (r.vulnerabilidades || []).length
          ? el("p.t-mini", { texto: r.vulnerabilidades.map(function (v) { return "Vulnerabilidade a " + v.rotulo + ": " + v.fonte; }).join(". ") + "." })
          : null,
      ]));
    }
    desmarcadas = { ficha: "", textos: [] };
    var linhas = [];
    r.dano.forEach(function (d) {
      if (!d.conta.total) return; /* zerada por um ajuste: some da leitura */
      linhas.push(el("dt", { texto: "Resistência a " + d.rotulo.toLowerCase() }));
      linhas.push(el("dd", {}, [valorCalculado(d.rotulo, d.conta)]));
    });
    if (r.testes.total) {
      linhas.push(el("dt", { texto: "Testes de resistência" }));
      linhas.push(el("dd", {}, [valorCalculado("Testes de resistência", r.testes)]));
    }
    if (r.testesParanormal.total) {
      linhas.push(el("dt", { texto: "Contra efeitos paranormais" }));
      linhas.push(el("dd", {}, [valorCalculado("Resistência paranormal", r.testesParanormal)]));
    }
    (r.vulnerabilidades || []).forEach(function (v) {
      linhas.push(el("dt", { texto: "Vulnerabilidade a " + v.rotulo }));
      linhas.push(el("dd", { texto: v.fonte }));
    });

    return UI.painel("Proficiências e resistências", el("div.pilha", {}, [
      el("dl.r-dados", {}, [
        el("dt", { texto: "Proficiências" }),
        el("dd", { texto: c.proficiencias.map(function (p) { return p.texto; }).join(", ") || "—" }),
      ].concat(linhas)),
      r.testes.total
        ? el("p.t-mini", { texto: "O bônus em testes de resistência vale quando Fortitude, Reflexos ou Vontade são usados para resistir; por isso não entra no bônus geral dessas perícias." })
        : null,
    ]));
  }

  /* =================================================================
     ATRIBUTOS — o pentagrama (v6.4)
     -----------------------------------------------------------------
     AGI em cima, FOR à esquerda, INT à direita, PRE e VIG embaixo, em
     volta do centro — a composição da ficha oficial. O desenho (anel e
     raios) é decoração, com aria-hidden; o que se lê e se aperta são
     elementos de verdade, na ordem do catálogo: um grupo por atributo,
     com o botão de rolar e, ao lado (nunca dentro), o botão "conta".

     No modo edição o pentagrama vira uma grade de cartões: o controle
     de valor (− 2 +) não cabe num círculo, e editar não é jogar. Num
     espaço estreito demais a grade também é usada (container query no
     CSS).
     ================================================================= */

  function painelAtributos(ctx, o) {
    var edicao = ctx.emEdicao();
    var id = "ordem-atributos-titulo";

    var nos = C.ATRIBUTOS.map(function (a) {
      var efetivo = R.atributo(o, a.chave);
      var base = R.atributoBase(o, a.chave);
      var dadosDoTeste = R.dadoDeAtributo(o, a.chave);
      var expressao = dadosDoTeste.expressao;
      var composicao = R.composicaoDoAtributo(o, a.chave);
      var alterado = efetivo !== base;

      var conta = alterado
        ? el("button.ordem-atributo__conta", {
            type: "button",
            "aria-label": "Como " + a.nome + " foi calculado: " + efetivo + " (valor da ficha " + base + ")",
            title: "Ver a composição",
            dataset: { foco: "atributo-conta-" + a.chave },
            onclick: function () { abrirComposicao(a.nome, composicao); },
          }, [el("span", { texto: "conta" }), el("span.calculado__marca", { "aria-hidden": "true", texto: "=" })])
        : null;

      if (edicao) {
        /* O valor novo fica no rascunho da revisão até ser confirmado (barra
           acima); o livro para em 5, e passar disso é exceção da mesa. */
        var REV = global.RAMAFichaRevisao;
        var emRevisao = REV ? REV.atributo(ctx, a.chave, base) : base;
        var daCriacao = global.RAMAOrdemRevisao ? global.RAMAOrdemRevisao.atributoDaCriacao(o, a.chave) : null;
        var passo = UI.passo({
          valor: emRevisao, minimo: 0, maximo: R.ATRIBUTO_MAXIMO, rotulo: a.nome + " (valor da ficha)",
          aoMudar: function (v) {
            if (v === emRevisao) return;
            if (REV) { REV.definirAtributo(ctx, a.chave, v, base, "atributo-passo-" + a.chave); return; }
            o.atributos[a.chave] = v;
            aoMudarOrdem(ctx);
          },
        });
        passo.querySelector("input").dataset.foco = "atributo-passo-" + a.chave;
        return el("div.ordem-atributo.ordem-atributo--" + a.chave, { role: "group", "aria-label": a.nome, class: emRevisao !== base ? "ordem-atributo--revisao" : "" }, [
          el("span.ordem-atributo__sigla", { texto: a.sigla }),
          el("span.ordem-atributo__nome", { texto: a.nome }),
          passo,
          el("span.ordem-atributo__dado", { texto: emRevisao !== base ? "agora " + base : (alterado ? "efetivo " + efetivo : expressao) }),
          daCriacao !== null && daCriacao !== base && emRevisao === base && REV
            ? el("button.r-icone", { type: "button", "aria-label": "Voltar " + a.nome + " ao valor da criação (" + daCriacao + ")", title: "Voltar ao valor da criação (" + daCriacao + ")",
                onclick: function () { REV.restaurarAtributo(ctx, a.chave); } }, [el("span", { "aria-hidden": "true", texto: "↺" })])
            : null,
          conta,
        ]);
      }

      return el("div.ordem-atributo.ordem-atributo--" + a.chave, { role: "group", "aria-label": a.nome }, [
        el("button.ordem-atributo__rolar", {
          type: "button",
          "aria-label": "Rolar " + a.nome + ": " + efetivo + ", " + expressao,
          title: "Rolar " + expressao,
          dataset: { foco: "atributo-" + a.chave },
          onclick: function () { rolarAtributo(ctx, a, expressao, dadosDoTeste); },
        }, [
          el("span.ordem-atributo__nome", { texto: a.nome }),
          el("span.ordem-atributo__sigla", { texto: a.sigla }),
          el("span.ordem-atributo__valor", { texto: String(efetivo) }),
          el("span.ordem-atributo__dado", { texto: expressao }),
        ]),
        conta,
      ]);
    });

    return el("section.r-painel.ordem-painel-atributos", { "aria-labelledby": id }, [
      el("h2.r-painel__titulo", { id: id, texto: "Atributos" }),
      global.RAMAFichaRevisao ? global.RAMAFichaRevisao.barra(ctx) : null,
      el("div.ordem-pentagrama", { class: edicao ? "ordem-pentagrama--edicao" : "" }, [
        edicao ? null : desenhoDoPentagrama(),
        edicao ? null : el("div.ordem-pentagrama__centro", { "aria-hidden": "true" }, [el("span", { texto: "Atributos" })]),
      ].concat(nos)),
      el("p.t-mini.ordem-pentagrama__ajuda", {
        texto: edicao
          ? "Aqui se edita o valor da ficha (criação e ajustes à mão). Aumentos de atributo escolhidos na Progressão somam por cima, e aparecem em “conta”. As mudanças valem ao confirmar a revisão."
          : "Toque no atributo para rolar. “conta” mostra de onde vem um valor diferente do da ficha.",
      }),
    ]);
  }

  /* O anel que liga os cinco e os raios até o centro. Coordenadas no
     mesmo sistema de porcentagem que o CSS usa para pôr os círculos
     (viewBox 100 × 100). */
  var POSICOES_DO_PENTAGRAMA = { agi: [50, 17], int: [84, 42], vig: [71, 82], pre: [29, 82], for: [16, 42] };
  var CENTRO_DO_PENTAGRAMA = [50, 53];

  function desenhoDoPentagrama() {
    var svg = U.svg;
    var raios = Object.keys(POSICOES_DO_PENTAGRAMA).map(function (k) {
      var p = POSICOES_DO_PENTAGRAMA[k];
      return svg("line", { x1: String(CENTRO_DO_PENTAGRAMA[0]), y1: String(CENTRO_DO_PENTAGRAMA[1]), x2: String(p[0]), y2: String(p[1]), class: "ordem-pentagrama__raio" });
    });
    return svg("svg", {
      class: "ordem-pentagrama__desenho", viewBox: "0 0 100 100", preserveAspectRatio: "none",
      "aria-hidden": "true", focusable: "false",
    }, [
      svg("circle", { cx: "50", cy: "53", r: "36", class: "ordem-pentagrama__anel" }),
      svg("circle", { cx: "50", cy: "53", r: "29", class: "ordem-pentagrama__anel ordem-pentagrama__anel--fino" }),
    ].concat(raios));
  }

  function rolarAtributo(ctx, a, expressao, dadosDoTeste) {
    /* Arquivos Secretos 7: dados extras em testes do atributo (+1d6 de
       Ser Testado em Intelecto, +1d4 do Pé de Coelho). */
    var o7 = ordemDe(ctx);
    var mods7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.modificadoresDoTeste(ctx, o7, { atributo: a.chave, atributoPuro: true }) : [];
    /* Bônus e rolagens dos efeitos que valem em todos os testes ou neste. */
    var bonus = R.rolarConta(R.bonusDeAtributo(o7, a.chave));
    var doEfeito = bonus.parcelas.map(function (x) { return { rotulo: x.rotulo, valor: x.valor }; });
    if (mods7.length) {
      var rd = D.dependente({ expressao: expressao, sigla: a.sigla, nome: a.nome, bonus: bonus.total, modificadores: mods7 });
      if (!rd || !rd.ok) { UI.avisoErro("Expressão de dado inválida para " + a.nome + "."); return; }
      rd.parcelas = rd.parcelas.slice(0, 1).concat(doEfeito);
      var ajI7 = global.RAMAFichaIdade ? global.RAMAFichaIdade.ajusteDoAtributo(o7, a.chave) : null;
      if (ajI7) { rd.total += ajI7.valor; rd.parcelas.push({ rotulo: ajI7.rotulo, valor: ajI7.valor }); }
      var notas7 = global.RAMAFichaArquivo7.depoisDoTeste(ctx, rd, mods7);
      global.RAMARolagens.mostrar(Object.assign(rd, { tipo: "atributo", nome: a.nome }), { nome: a.nome, notas: notasDosDados(dadosDoTeste).concat(notas7), acoes: acoesDoAs11(ctx, o7, { nome: a.nome, chave: "" }, rd) });
      return;
    }
    var r = D.rolar(expressao);
    if (!r.ok) { UI.avisoErro("Expressão de dado inválida para " + a.nome + "."); return; }

    var resultado = {
      tipo: "atributo",
      nome: a.nome,
      expressao: r.expressao,
      rolagens: r.rolagens,
      natural: r.principal,
      total: r.principal + bonus.total,
      parcelas: doEfeito,
    };
    /* Idade Variada: Rabugento (–5 em testes de Presença) entra no total;
       Gota/Pulmão Ruim e Tosse ficam como ações. */
    var FI = global.RAMAFichaIdade;
    var ajI = FI ? FI.ajusteDoAtributo(o7, a.chave) : null;
    if (ajI) { resultado.total += ajI.valor; resultado.parcelas.push({ rotulo: ajI.rotulo, valor: ajI.valor }); }
    global.RAMARolagens.mostrar(resultado, { nome: a.nome, notas: notasDosDados(dadosDoTeste),
      acoes: acoesDoAs11(ctx, o7, { nome: a.nome, chave: "" }, resultado).concat(FI ? FI.acoesNoAtributo(ctx, o7, a.chave, resultado, a.nome) : []) });
  }
  /* Arquivos Secretos 11: Troca Tiro e Dá Porrada no resultado do teste. */
  function acoesDoAs11(ctx, o, p, r) {
    return global.RAMAFichaArquivo11 ? global.RAMAFichaArquivo11.acoesNoTeste(ctx, o, p, r) : [];
  }

  /* Os recursos: o que sobrou.

     O número editável é AJUSTE MANUAL: muda o valor e mais nada — ele
     não diz se foi dano, cura ou correção, e a ficha não inventa. As
     ações com origem ficam na linha de baixo: dano, cura, gasto, dano
     mental, recuperação. Só elas aplicam o que as regras ligam a cada
     uma (condicoes.js).

     Com "Jogando sem Sanidade" (SAH p.104), os recursos em jogo são PV e
     PD. PE e Sanidade continuam gravados, intactos, para quando a regra
     for desligada. */
  function CD() { return global.RAMAOrdemCondicoes || null; }

  var NOMES_DE_ACAO = {
    dano: "Dano", cura: "Cura", gastar: "Gastar", danoMental: "Dano mental", recuperar: "Recuperar",
  };

  /* v6.4: três camadas com rótulo escrito, para "ajustar" e "aplicar"
     nunca virarem o mesmo +/−:
       atual · ajuste manual   o número grande É o campo (− 12 +)
       máximo                  o calculado, com a composição
       aplicar com as regras   quantidade + Dano, Cura, Gastar…
     A barra é leitura periférica do que sobrou. */
  function painelRecursosCorpo(ctx, o, c) {
    var itens = recursosEmJogo(c);

    return el("div.pilha", {}, [
      el("div.ordem-recursos", {}, itens.map(function (item) {
        var maximo = item.conta.total;
        var passo = UI.passo({
          valor: item.atual, minimo: -99, maximo: maximo,
          rotulo: item.nome + " atual (ajuste manual)",
          aoMudar: function (v) {
            if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
            o.recursos[item.chave] = v;
            ctx.alterou();
            /* O ajuste não muda condição nenhuma. Só a sugestão do
               painel de condições (PV ou SAN em 0), o resumo do bloco e
               a barra acompanham — sem redesenhar a ficha, para o foco
               ficar no campo. */
            atualizarCondicoes(ctx);
            sincronizarRecursos(ctx);
          },
        });
        var campo = passo.querySelector("input");
        if (campo) campo.dataset.foco = "recurso-" + item.chave;
        var idRotulo = "recurso-rotulo-" + item.chave;

        /* data-recurso (v2.49): a cor do recurso no Modern20; o Legacy não lê. */
        return el("div.ordem-recurso", { dataset: { recurso: item.chave }, role: "group", "aria-labelledby": idRotulo }, [
          el("div.ordem-recurso__topo", {}, [
            el("span.ordem-recurso__nome", { id: idRotulo, texto: item.nome }),
            valorCalculado("Máximo de " + item.nome.toLowerCase(), item.conta, null, { curto: "máx", classe: "calculado--inline", foco: "maximo-" + item.chave }),
          ]),
          el("div.ordem-recurso__atual", {}, [
            el("span.ordem-recurso__legenda", { "aria-hidden": "true", texto: "Atual · ajuste manual" }),
            el("div.ordem-recurso__linha", {}, [
              passo,
              el("span.ordem-recurso__de", { "aria-hidden": "true", texto: "/ " + maximo }),
            ]),
            campoTemporario(ctx, o, item),
          ]),
          el("div.ordem-recurso__barra", { "aria-hidden": "true", dataset: { nivel: nivelDoRecurso(item.atual, maximo) } }, [
            el("span", { estilo: { width: porcentagem(item.atual, maximo) + "%" } }),
          ]),
          CD() ? acoesDoRecurso(ctx, o, c, item) : null,
        ]);
      })),
      c.determinacao
        ? el("p.t-mini", {
            texto: "Jogando sem Sanidade (SAH p. 104): PE e Sanidade viraram pontos de determinação. Custos em PE são pagos com PD, " +
                   "e o limite de PE por turno vale para PD. PE e Sanidade continuam gravados e voltam se a regra for desligada.",
          })
        : null,
      el("details.ordem-explica", {}, [
        el("summary", { texto: "Ajuste manual × aplicar com as regras" }),
        el("p.t-mini", {
          texto: "Os máximos são calculados. O número grande é ajuste manual: muda o valor e mais nada. “Aplicar com as regras” diz de onde veio a " +
                 "mudança (dano, cura, gasto…) — e só ele aplica as condições que as regras ligam a ela.",
        }),
      ]),
    ]);
  }

  function acoesDoRecurso(ctx, o, c, item) {
    var idQuanto = "acao-quanto-" + item.chave;
    var entrada = el("input.r-entrada.recurso-acoes__valor", {
      id: idQuanto,
      type: "text", inputmode: "numeric", maxlength: 4, value: "1",
      "aria-label": "Quanto, para as ações de " + item.nome.toLowerCase(),
      dataset: { foco: "acao-valor-" + item.chave },
      onkeydown: function (ev) { if (ev.key === "Enter") ev.preventDefault(); },
    });
    return el("div.recurso-acoes", { role: "group", "aria-label": "Aplicar com as regras em " + item.nome.toLowerCase() }, [
      el("span.recurso-acoes__rotulo", { "aria-hidden": "true", texto: "Aplicar com as regras" }),
      el("div.recurso-acoes__linha", {}, [entrada].concat(
        CD().ACOES[item.chave].map(function (acao) {
          return el("button.r-botao.r-botao--mini.recurso-acoes__acao", {
            type: "button",
            texto: NOMES_DE_ACAO[acao],
            dataset: { foco: "acao-" + item.chave + "-" + acao, acao: acao },
            onclick: function () { aplicarAcaoDeRecurso(ctx, o, c, item, acao, entrada.value); },
          });
        })
      )),
    ]);
  }

  /* Pontos temporários (v9.17.5): PV, PE e SAN a mais, por cima do
     atual, que PODEM passar do máximo. São perdidos e gastos antes dos
     normais (Dano, Dano mental e Gastar, em js/ordem/condicoes.js); cura
     e recuperação não os enchem. Ficam em ordem.temporarios, que a ficha
     já guardava. Com Jogando sem Sanidade, a PD não tem temporários. */
  var RECURSOS_COM_TEMPORARIO = { pv: true, pe: true, san: true };
  function temporarioDe(o, chave) {
    return RECURSOS_COM_TEMPORARIO[chave] && o.temporarios ? Math.max(0, Math.round(Number(o.temporarios[chave])) || 0) : 0;
  }
  function campoTemporario(ctx, o, item) {
    if (!RECURSOS_COM_TEMPORARIO[item.chave]) return null;
    var temp = temporarioDe(o, item.chave);
    var passoT = UI.passo({
      valor: temp, minimo: 0, maximo: 99999, vazioVale: 0,
      rotulo: item.nome + " temporários",
      aoMudar: function (v) {
        if (!o.temporarios) o.temporarios = { pv: 0, pe: 0, san: 0, defesa: 0, capacidade: 0 };
        o.temporarios[item.chave] = v;
        ctx.alterou();
        sincronizarRecursos(ctx);
        ajustarLargura();
      },
    });
    passoT.classList.add("r-passo--mini");
    var campo = passoT.querySelector("input");
    if (campo) {
      campo.dataset.foco = "temporario-" + item.chave;
      campo.maxLength = 5;
      campo.addEventListener("input", ajustarLargura);
    }
    /* v9.18.3: o campo acompanha o número, de 1 a 5 dígitos — nada corta. */
    function ajustarLargura() {
      if (!campo) return;
      var n = Math.max(1, Math.min(5, String(campo.value || "").length));
      campo.style.width = "calc(" + (n * 1.15).toFixed(2) + "ch + 1.5em)";
    }
    ajustarLargura();
    /* Compacto (v9.18.2): rótulo e controle numa linha só, sem texto de
       ajuda ao lado — ele alargava a coluna e espremia "Aplicar com as
       regras". A explicação fica na dica do rótulo. */
    var dica = "Temporários: somem primeiro e podem passar do máximo.";
    return el("div.ordem-recurso__temp", { title: dica }, [
      el("span.ordem-recurso__legenda", { "aria-hidden": "true", texto: "Temp." }),
      passoT,
    ]);
  }

  function aplicarAcaoDeRecurso(ctx, o, c0, item0, acao, valor) {
    /* O valor de AGORA: um ajuste manual não redesenha a ficha, então o
       que o botão guardou ao ser desenhado pode estar velho (v6.4). */
    var c = calculo(ctx);
    var item = recursosEmJogo(c).filter(function (x) { return x.chave === item0.chave; })[0] || item0;
    var r = CD().aplicarAcao(item.chave, acao, {
      cond: o.condicoes, temporarios: o.temporarios, atual: item.atual, maximo: item.conta.total, valor: valor, pd: c.determinacao,
    });
    if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
    if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
    o.recursos[item.chave] = r.valor;
    ctx.alterou();
    atualizarEstadoDeJogo(ctx);
    var foco = document.querySelector('[data-foco="acao-' + item.chave + "-" + acao + '"]');
    if (foco) foco.focus();
    if (r.mensagens.length) UI.avisoAtencao(r.mensagens.join(" "), { duracao: 9000 });
  }

  /* =================================================================
     CONDIÇÕES — morrendo, enlouquecendo e os contadores da mesa
     -----------------------------------------------------------------
     Três coisas separadas, e a tela mostra as três: o valor do recurso
     (acima), se a condição está ativa, e quantos inícios de turno ela
     já contou NESTA cena. Encerrar para a contagem sem apagá-la; só
     "Nova cena" recomeça. Nada aqui rola teste: Medicina e Diplomacia
     continuam sendo rolados por quem joga.
     ================================================================= */

  function atualizarCondicoes(ctx) {
    var alvo = document.querySelector("[data-painel-condicoes]");
    if (!alvo) return;
    var corpo = alvo.querySelector(".condicoes");
    if (!corpo) return;
    var novo = painelCondicoesCorpo(ctx, ordemDe(ctx), calculo(ctx));
    if (novo) U.manterLugar(alvo, function () { corpo.replaceWith(novo); });
  }

  /* v6.4: o que pede atenção vem primeiro e cheio (Morrendo,
     Enlouquecendo, Perturbado, a sugestão de PV/SAN em 0); o que está
     quieto vira uma linha. A cena fica embaixo, com "Nova cena" à vista
     e o resto (interlúdio, combate, imunidades) num recolhível — que
     nunca guarda uma condição crítica. */
  function painelCondicoesCorpo(ctx, o, c) {
    if (!CD()) return null;
    if (!o.condicoes || !o.condicoes.morrendo) o.condicoes = CD().normalizar(o.condicoes);
    var cond = o.condicoes;
    var partes = [];
    var quietas = [];

    ["morrendo", "enlouquecendo"].forEach(function (chave) {
      var linha = linhaDeCondicao(ctx, o, c, chave);
      if (linha) partes.push(linha);
      else quietas.push(chave);
    });
    if (c.determinacao && cond.perturbado.ativa) {
      partes.push(el("div.condicao.condicao--ativa.condicao--simples", { role: "group", "aria-label": "Perturbado" }, [
        el("span.condicao__nome", { texto: "Perturbado" }),
        el("span.t-mini", { texto: "O dano mental deixou os PD abaixo da metade (SAH p. 104)." }),
        botaoDeCondicao(ctx, "Encerrar", function () { return CD().marcar(cond, "perturbado", false); }, "perturbado-encerrar"),
      ]));
    }
    partes.push(linhaDaBarganha(ctx));
    partes.push(secaoDeEfeitos(ctx, o, c));
    if (quietas.length) {
      partes.push(el("div.condicoes__rastreadores", { role: "group", "aria-label": "Rastreadores que não estão ativos" }, [
        el("span.t-mini", { texto: quietas.length === 2 ? "Não está morrendo nem enlouquecendo." : (quietas[0] === "morrendo" ? "Não está morrendo." : "Não está enlouquecendo.") }),
        el("div.faixa", {}, quietas.map(function (chave) {
          return botaoDeCondicao(ctx, chave === "morrendo" ? "Ficar morrendo" : "Ficar enlouquecendo",
            function () { return CD().ativar(cond, chave); }, chave + "-ativar", { class: "r-botao--fantasma" });
        })),
      ]));
    }
    partes.push(linhaDaCena(ctx, cond));
    return el("div.pilha--curta.condicoes", { class: "pilha" }, partes);
  }

  /* v9.11.0: a rolagem livre, em cima de Condições e efeitos; @AGI,
     @FOR… (ou o nome) valem o atributo efetivo. */
  function rolagemLivre(o) {
    if (!global.RAMARolagens || !global.RAMARolagens.campoLivre) return null;
    return global.RAMARolagens.campoLivre({
      valorDe: function (nome) {
        var alvo = U.chaveDeBusca(nome);
        var a = C.ATRIBUTOS.filter(function (x) { return U.chaveDeBusca(x.sigla) === alvo || U.chaveDeBusca(x.nome) === alvo; })[0];
        return a ? R.atributo(o, a.chave) : undefined;
      },
    });
  }

  /* =================================================================
     CAMPOS PERSONALIZADOS (v9.22.0)
     -----------------------------------------------------------------
     Embaixo das perícias, o que a mesa inventar: uma rolagem (qualquer
     fórmula, com @AGI ou @Luta valendo o atributo ou o bônus da
     perícia), um contador, um recurso com máximo, uma anotação ou um
     marcador. Fora do modo edição, só se USA (rolar, contar, marcar);
     criar, renomear, configurar, reordenar e apagar ficam na edição.
     ================================================================= */

  var TIPOS_CAMPO = [
    { chave: "rolagem", nome: "Rolagem" },
    { chave: "contador", nome: "Contador (só atual, ou atual/máximo)" },
    { chave: "recurso", nome: "Recurso (atual/máximo)" },
    { chave: "anotacao", nome: "Anotação" },
    { chave: "marcador", nome: "Marcador" },
  ];

  /* @AGI, @Agilidade, @Luta, @{Profissão}…: o atributo efetivo ou o bônus
     total da perícia, como entram nas rolagens da ficha. */
  function valorDeReferenciaOrdem(ctx, o) {
    return function (nome) {
      var alvo = U.chaveDeBusca(nome);
      var a = C.ATRIBUTOS.filter(function (x) { return U.chaveDeBusca(x.sigla) === alvo || U.chaveDeBusca(x.nome) === alvo; })[0];
      if (a) return R.atributo(o, a.chave);
      var p = C.PERICIAS.filter(function (x) { return U.chaveDeBusca(x.chave) === alvo || U.chaveDeBusca(x.nome) === alvo; })[0];
      if (p) return R.bonusDePericia(o, p.chave, ctx.ficha.inventario).total;
      return undefined;
    };
  }

  function camposDe(o) {
    if (!Array.isArray(o.camposPersonalizados)) o.camposPersonalizados = [];
    return o.camposPersonalizados;
  }

  function rolarCampo(ctx, o, campo) {
    var D = global.RAMADados;
    if (!D || !global.RAMARolagens) return;
    var nome = campo.nome || "Rolagem";
    var r = D.formula({ nome: nome, formula: campo.formula, contagem: "soma", valorDe: valorDeReferenciaOrdem(ctx, o) });
    if (!r.ok) { UI.avisoAtencao(nome + ": " + (r.mensagem || "a fórmula não pôde ser lida.")); return; }
    global.RAMARolagens.mostrar(r, { nome: nome + " · " + r.expressao });
  }

  function usoDoCampo(ctx, o, campo) {
    var rotulo = campo.nome || TIPOS_CAMPO.filter(function (t) { return t.chave === campo.tipo; })[0].nome;
    if (campo.tipo === "rolagem") {
      var previa = global.RAMADados ? global.RAMADados.previaDaFormula(campo.formula, valorDeReferenciaOrdem(ctx, o)) : null;
      /* rolar() e ultimo() precisam de um atributo que rola sozinho — o da
         Universal. Aqui o aviso vem antes do clique, não depois. */
      if (previa && previa.ok && /\b(rolar|ultimo|último)\s*\(/i.test(campo.formula || "")) previa = { ok: false, mensagem: "rolar() e ultimo() são da ficha Universal. Aqui use @AGI (o atributo) ou @Luta (o bônus da perícia)." };
      return el("li.ordem-campo.ordem-campo--rolagem", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        el("span.ordem-campo__valor.t-mini", { texto: !campo.formula ? "sem fórmula" : previa && previa.ok ? previa.texto : campo.formula, title: previa && !previa.ok ? previa.mensagem : campo.formula }),
        el("button.r-icone", {
          type: "button", disabled: !campo.formula || (previa && !previa.ok),
          dataset: { foco: "campo-rolar-" + campo.id },
          "aria-label": "Rolar " + rotulo + (campo.formula ? ", " + campo.formula : ""),
          title: previa && !previa.ok ? previa.mensagem : "Rolar " + campo.formula,
          onclick: function () { rolarCampo(ctx, o, campo); },
        }, [UI.simbolo("dado", 16)]),
      ]);
    }
    if (campo.tipo === "contador") {
      var passo = UI.passo({
        valor: campo.valor, minimo: campo.minimo === null || campo.minimo === undefined ? -99999 : campo.minimo,
        maximo: campo.maximo === null || campo.maximo === undefined ? 99999 : campo.maximo,
        rotulo: rotulo,
        aoMudar: function (v) { campo.valor = v; ctx.alterou(); },
      });
      passo.classList.add("r-passo--mini");
      return el("li.ordem-campo.ordem-campo--contador", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        campo.maximo !== null && campo.maximo !== undefined ? el("span.ordem-campo__valor.t-mini", { texto: "de " + campo.maximo }) : el("span.ordem-campo__valor"),
        passo,
      ]);
    }
    if (campo.tipo === "recurso") {
      var barra = el("span.ordem-campo__preenche");
      function pintarBarra() { barra.style.width = (campo.maximo ? Math.round((campo.valor / campo.maximo) * 100) : 0) + "%"; }
      var passoR = UI.passo({
        valor: campo.valor, minimo: 0, maximo: Math.max(0, campo.maximo || 0), rotulo: rotulo + " atual",
        aoMudar: function (v) { campo.valor = v; pintarBarra(); ctx.alterou(); },
      });
      passoR.classList.add("r-passo--mini");
      pintarBarra();
      return el("li.ordem-campo.ordem-campo--recurso", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        el("span.ordem-campo__valor.t-mini", { texto: "de " + (campo.maximo || 0) }),
        passoR,
        el("span.ordem-campo__barra", { "aria-hidden": "true" }, [barra]),
      ]);
    }
    if (campo.tipo === "anotacao") {
      return el("li.ordem-campo.ordem-campo--anotacao", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        el("p.ordem-campo__texto", { texto: campo.texto || "—" }),
      ]);
    }
    var id = "campo-marcador-" + campo.id;
    return el("li.ordem-campo.ordem-campo--marcador", {}, [
      el("label.r-marca", { for: id }, [
        el("input", { id: id, type: "checkbox", checked: !!campo.marcado, dataset: { foco: id },
          onchange: function (ev) { campo.marcado = ev.target.checked; ctx.alterou(); } }),
        el("span", { texto: rotulo }),
      ]),
    ]);
  }

  function edicaoDoCampo(ctx, o, campo, i, total) {
    var lista = camposDe(o);
    function mudou(redesenhar) { ctx.alterou(); if (redesenhar) ctx.redesenhar(); }
    function entrada(rotulo, valor, chave, atributos) {
      return el("label.ordem-campo__opcao", {}, [
        el("span.t-mini", { texto: rotulo }),
        el("input.r-entrada", Object.assign({
          value: valor === null || valor === undefined ? "" : String(valor),
          dataset: { foco: "campo-" + chave + "-" + campo.id },
          onchange: function (ev) {
            var bruto = Object.assign({}, campo);
            bruto[chave] = ev.target.value;
            var limpo = R.normalizarCamposPersonalizados([bruto])[0];
            Object.keys(limpo).forEach(function (k) { campo[k] = limpo[k]; });
            mudou(chave !== "nome" && chave !== "formula" && chave !== "texto");
          },
        }, atributos || {})),
      ]);
    }
    var tipo = el("select.r-selecao", {
      "aria-label": "Tipo do campo",
      dataset: { foco: "campo-tipo-" + campo.id },
      onchange: function (ev) {
        var novo = R.normalizarCamposPersonalizados([{ id: campo.id, nome: campo.nome, tipo: ev.target.value }])[0];
        Object.keys(campo).forEach(function (k) { delete campo[k]; });
        Object.assign(campo, novo);
        mudou(true);
      },
    }, TIPOS_CAMPO.map(function (t) { return el("option", { value: t.chave, texto: t.nome, selected: t.chave === campo.tipo }); }));
    var config = [];
    if (campo.tipo === "rolagem") config.push(entrada("Fórmula (" + global.RAMADados.EXEMPLOS_DA_SINTAXE + ")", campo.formula, "formula", { type: "text", maxlength: global.RAMADados.MAX_FORMULA, placeholder: "1d20 + @Luta", title: global.RAMADados.AJUDA_DA_SINTAXE + " @AGI é o atributo; @Luta, o bônus da perícia." }));
    if (campo.tipo === "contador") {
      config.push(entrada("Mínimo (vazio: sem)", campo.minimo, "minimo", { type: "text", inputmode: "numeric" }));
      config.push(entrada("Máximo (vazio: sem)", campo.maximo, "maximo", { type: "text", inputmode: "numeric" }));
    }
    if (campo.tipo === "recurso") config.push(entrada("Máximo", campo.maximo, "maximo", { type: "text", inputmode: "numeric" }));
    if (campo.tipo === "anotacao") {
      config.push(el("label.ordem-campo__opcao.ordem-campo__opcao--larga", {}, [
        el("span.t-mini", { texto: "Texto" }),
        el("textarea.r-area", { rows: 3, maxlength: 2000, dataset: { foco: "campo-texto-" + campo.id }, texto: campo.texto || "",
          onchange: function (ev) { campo.texto = String(ev.target.value || "").slice(0, 2000); mudou(false); } }),
      ]));
    }
    function mover(d) {
      var j = i + d;
      if (j < 0 || j >= lista.length) return;
      lista.splice(j, 0, lista.splice(i, 1)[0]);
      mudou(true);
    }
    return el("li.ordem-campo-edicao", {}, [
      el("div.ordem-campo-edicao__linha", {}, [
        el("input.r-entrada.ordem-campo-edicao__nome", {
          value: campo.nome || "", maxlength: 60, placeholder: "Nome do campo", "aria-label": "Nome do campo",
          dataset: { foco: "campo-nome-" + campo.id },
          onchange: function (ev) { campo.nome = String(ev.target.value || "").trim().slice(0, 60); mudou(false); },
        }),
        tipo,
        el("button.r-icone", { type: "button", "aria-label": "Subir " + (campo.nome || "campo"), title: "Subir", disabled: i === 0, onclick: function () { mover(-1); } }, [el("span", { "aria-hidden": "true", texto: "↑" })]),
        el("button.r-icone", { type: "button", "aria-label": "Descer " + (campo.nome || "campo"), title: "Descer", disabled: i === total - 1, onclick: function () { mover(1); } }, [el("span", { "aria-hidden": "true", texto: "↓" })]),
        el("button.r-icone", {
          type: "button", "aria-label": "Apagar " + (campo.nome || "campo"), title: "Apagar",
          onclick: function () {
            UI.confirmar({ titulo: "Apagar campo", texto: "Apagar “" + (campo.nome || "campo sem nome") + "”? O valor guardado nele se perde.", rotuloConfirmar: "Apagar", perigo: true }).then(function (sim) {
              if (!sim) return;
              var k = lista.indexOf(campo);
              if (k >= 0) lista.splice(k, 1);
              mudou(true);
            });
          },
        }, [UI.simbolo("x", 12)]),
      ]),
      config.length ? el("div.ordem-campo-edicao__config", {}, config) : null,
    ]);
  }

  function painelCamposPersonalizados(ctx, o) {
    var lista = camposDe(o);
    var edicao = ctx.emEdicao();
    if (!edicao && !lista.length) return null;
    var corpo;
    if (edicao) {
      corpo = [
        lista.length
          ? el("ul.ordem-campos-edicao", { "aria-label": "Campos personalizados (edição)" }, lista.map(function (c, i) { return edicaoDoCampo(ctx, o, c, i, lista.length); }))
          : el("p.t-mini", { texto: "Nenhum campo ainda. Crie rolagens, contadores, recursos, anotações ou marcadores que esta ficha precise." }),
        el("div.faixa", {}, [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Campo", disabled: lista.length >= 30,
            dataset: { foco: "campo-adicionar" },
            onclick: function () {
              lista.push(R.normalizarCamposPersonalizados([{ tipo: "rolagem", nome: "", formula: "1d20" }])[0]);
              ctx.alterou();
              ctx.redesenhar();
            },
          }),
          el("span.t-mini", { texto: lista.length >= 30 ? "Até 30 campos." : "Rolagem: a sintaxe do Rollem (" + global.RAMADados.EXEMPLOS_DA_SINTAXE + "), com @AGI, @FOR… e o nome de uma perícia (@Luta)." }),
        ]),
      ];
    } else {
      corpo = [el("ul.ordem-campos", { "aria-label": "Campos personalizados" }, lista.map(function (c) { return usoDoCampo(ctx, o, c); }))];
    }
    return UI.painel("Campos personalizados", el("div.pilha--curta", { class: "pilha" }, corpo), { classe: "ordem-painel-campos" });
  }

  function painelDeCondicoes(ctx, o, c) {
    var criticas = condicoesCriticas(o, c);
    var painel = UI.painel(criticas.length ? "Condições — atenção" : "Condições e efeitos", painelCondicoesCorpo(ctx, o, c), {
      classe: "ordem-painel-condicoes" + (criticas.length ? " ordem-painel-condicoes--critico" : ""),
    });
    painel.dataset.painelCondicoes = "sim";
    painel.dataset.critico = criticas.length ? "sim" : "nao";
    return painel;
  }

  function mudarCondicao(ctx, fn, foco) {
    var r = fn();
    if (r && r.mudou === false) {
      if (r.mensagem) UI.avisoAtencao(r.mensagem);
      return;
    }
    ctx.alterou();
    atualizarEstadoDeJogo(ctx);
    if (foco) {
      var alvo = document.querySelector('[data-foco="' + foco + '"]');
      if (alvo) alvo.focus();
    }
  }

  function botaoDeCondicao(ctx, rotulo, fn, foco, extra) {
    return el("button.r-botao.r-botao--mini", Object.assign({
      type: "button", texto: rotulo, dataset: { foco: foco },
      onclick: function () { mudarCondicao(ctx, fn, foco); },
    }, extra || {}));
  }

  function linhaDaCena(ctx, cond) {
    var desde = cond.cena.iniciadaEm ? "desde " + U.dataHora(cond.cena.iniciadaEm) : "a primeira desta ficha";
    var imunes = (cond.imunidades || []).length;
    return el("div.condicoes__cena", {}, [
      el("div.condicoes__cena-linha", {}, [
        el("span.t-mini", { texto: "Cena atual: " + desde + (cond.cena.interludio ? " (interlúdio nº " + ((cond.interludio && cond.interludio.numero) || 0) + ")" : "") + "." }),
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Nova cena", dataset: { foco: "condicoes-nova-cena" },
          onclick: async function () {
            var certo = await UI.confirmar({
              titulo: "Começar uma nova cena?",
              texto: "Zera a contagem de inícios de turno de morrendo e enlouquecendo, e encerra os efeitos que duram até o fim da cena.",
              detalhe: "As condições ativas continuam ativas — morrendo não termina com a cena (OPRPG p. 88) —, e efeitos por turnos ou até serem removidos também continuam. Encerrar um combate não faz isto sozinho.",
              rotuloConfirmar: "Nova cena",
            });
            if (!certo) return;
            var fim = null;
            var avisos5 = [];
            mudarCondicao(ctx, function () {
              var cenaAntes = cond.cena && cond.cena.id;
              fim = CD().novaCena(cond);
              /* Arquivos Secretos 5: o que acaba com a cena (o ácido na arma
                 deixa a destruição pendente), na mesma gravação. */
              if (fim && fim.mudou !== false && global.RAMAFichaArquivo5) avisos5 = global.RAMAFichaArquivo5.aoTrocarDeCena(ctx, cenaAntes);
              /* Arquivos Secretos 6: a imunidade a medo da cena sai; o rebote. */
              if (fim && fim.mudou !== false && global.RAMAFichaArquivo6) avisos5 = avisos5.concat(global.RAMAFichaArquivo6.aoTrocarDeCena(ctx, cenaAntes));
              /* Arquivos Secretos 7: os corpos do Vampirismo encerram; PV
                 temporários de Ser Testado (Morte) na cena nova. */
              if (fim && fim.mudou !== false && global.RAMAFichaArquivo7) avisos5 = avisos5.concat(global.RAMAFichaArquivo7.aoTrocarDeCena(ctx, cenaAntes));
              return fim;
            }, "condicoes-nova-cena");
            if (fim && fim.encerradas && fim.encerradas.length) UI.aviso("Terminaram com a cena: " + fim.encerradas.join(", ") + ".");
            avisos5.forEach(function (a) { UI.aviso(a, { duracao: 9000 }); });
            resolverBarganhaDaCena(ctx);
          },
        }),
      ]),
      /* O que se usa de vez em quando: o interlúdio, a ligação com o
         combate da campanha e as imunidades. Recolhido não esconde nada
         que precise de atenção — as condições ativas ficam acima. */
      el("details.condicoes__mais", {}, [
        el("summary", { texto: "Cena, combate e imunidades" + (imunes ? " · " + imunes + (imunes === 1 ? " imunidade" : " imunidades") : "") }),
        el("div.pilha--curta", { class: "pilha" }, [
          /* Cena de interlúdio (v2.30): o que dura "até o início da próxima
             cena de interlúdio" (Sintonização Mental, Liturgia — AS2) vence
             aqui. */
          el("div.faixa", {}, [el("button.r-botao.r-botao--mini.r-botao--fantasma", {
            type: "button", texto: "Novo interlúdio", dataset: { foco: "condicoes-novo-interludio" },
            onclick: async function () {
              var certo = await UI.confirmar({
                titulo: "Começar uma cena de interlúdio?",
                texto: "É uma nova cena (como “Nova cena”), marcada como interlúdio. O que dura até o início da próxima cena de interlúdio termina agora.",
                rotuloConfirmar: "Novo interlúdio",
              });
              if (!certo) return;
              var fim = null;
              var vencidas = [];
              var avisos5 = [];
              mudarCondicao(ctx, function () {
                var cenaAntes = cond.cena && cond.cena.id;
                fim = CD().novaCena(cond, null, { interludio: true });
                if (fim && fim.mudou !== false && global.RAMAFichaArquivo5) avisos5 = global.RAMAFichaArquivo5.aoTrocarDeCena(ctx, cenaAntes);
                if (fim && fim.mudou !== false && global.RAMAFichaArquivo6) avisos5 = avisos5.concat(global.RAMAFichaArquivo6.aoTrocarDeCena(ctx, cenaAntes));
                if (fim && fim.mudou !== false && global.RAMAFichaArquivo7) avisos5 = avisos5.concat(global.RAMAFichaArquivo7.aoTrocarDeCena(ctx, cenaAntes));
                /* Quase Novo (AS4): as modificações temporárias saem aqui, na
                   mesma gravação do interlúdio. */
                if (fim && fim.mudou !== false && global.RAMAFichaArquivo4) vencidas = global.RAMAFichaArquivo4.aoNovoInterludio(ctx);
                /* Tática de Abordagem (AS9): os dados não gastos somem. */
                if (fim && fim.mudou !== false && global.RAMAFichaArquivo9) avisos5 = avisos5.concat(global.RAMAFichaArquivo9.aoNovoInterludio(ctx));
                return fim;
              }, "condicoes-novo-interludio");
              if (fim && fim.encerradas && fim.encerradas.length) UI.aviso("Terminaram com a cena: " + fim.encerradas.join(", ") + ".");
              if (vencidas.length) UI.aviso("Quase Novo: terminaram as modificações temporárias — " + vencidas.join("; ") + ".", { duracao: 8000 });
              avisos5.forEach(function (a) { UI.aviso(a, { duracao: 9000 }); });
              resolverBarganhaDaCena(ctx);
            },
          })]),
          botoesDeRecuperacao(ctx, ordemDe(ctx), cond),
          el("label.r-marca.condicoes__combate", {}, [
            el("input", {
              type: "checkbox", checked: cond.integrarCombate,
              dataset: { foco: "condicoes-combate" },
              onchange: function (ev) {
                var ligar = ev.target.checked;
                mudarCondicao(ctx, function () { cond.integrarCombate = ligar; return { mudou: true }; }, "condicoes-combate");
              },
            }),
            el("span.t-mini", { texto: "Contar pelos turnos do combate da campanha (os inícios de turno deste personagem, e a duração dos efeitos)" }),
          ]),
          linhaDeImunidades(ctx, ordemDe(ctx)),
        ]),
      ]),
    ]);
  }

  /* Barganha Insana (v2.41): as perdas de Sanidade permanente esperando
     o fim da cena. Ficam aqui, e não no cartão do ritual: tirar o ritual
     da ficha não apaga o que já foi conjurado. */
  function linhaDaBarganha(ctx) {
    var o = ordemDe(ctx);
    var b = o.barganhaInsana;
    var pendentes = b && Array.isArray(b.pendentes) ? b.pendentes : [];
    if (!pendentes.length) return null;
    var cena = R.cenaDe(o);
    var daCena = pendentes.filter(function (p) { return p.cena === cena; }).length;
    return el("div.faixa.condicoes__barganha", {}, [
      el("span.t-mini.t-aviso", { texto: "Barganha Insana: " + pendentes.length + " perda(s) de 1d4 de Sanidade permanente pendente(s)" +
        (daCena === pendentes.length ? " para o fim desta cena." : (daCena ? " (" + daCena + " desta cena)." : " de cena(s) que já terminaram.")) }),
      ctx.podeEditar && ctx.podeEditar() ? el("button.r-botao.r-botao--mini", {
        type: "button", texto: "A cena terminou: resolver",
        onclick: function () { if (global.RAMASecaoConsumo) global.RAMASecaoConsumo.resolverBarganha(ctx, {}); },
      }) : null,
    ]);
  }

  /* Mudou de cena: o que a Barganha deixou na cena anterior vence agora. */
  function resolverBarganhaDaCena(ctx) {
    if (global.RAMASecaoConsumo && global.RAMASecaoConsumo.resolverBarganha) {
      global.RAMASecaoConsumo.resolverBarganha(ctx, { soAsVencidas: true, silencioso: true });
    }
  }

  function marcadores(contagem, limite) {
    if (limite === null || limite === undefined) {
      return el("span.condicao__numero", { texto: String(contagem) });
    }
    var marcas = [];
    for (var i = 0; i < limite; i++) {
      marcas.push(el("span.condicao__marca", { class: i < contagem ? "condicao__marca--cheia" : "" }));
    }
    return el("span.condicao__marcas", { "aria-hidden": "true" }, marcas);
  }

  function descricaoDaContagem(e) {
    var n = e.contagem;
    var total = e.limite === null ? n + " início(s) de turno" : n + " de " + e.limite;
    var origem = n ? " (" + [e.doCombate ? e.doCombate + " pelo combate" : "", e.manuais ? e.manuais + " à mão" : ""].filter(Boolean).join(", ") + ")" : "";
    return total + " nesta cena" + origem;
  }

  /* Morrendo ou Enlouquecendo. Devolve null quando não há nada a mostrar
     além do botão de ativar (inativa, sem contagem na cena e sem
     sugestão): aí o painel junta as duas numa linha. */
  function linhaDeCondicao(ctx, o, c, chave) {
    var cond = o.condicoes;
    var e = CD().estado(cond, chave, { pd: c.determinacao });
    var nomeDoRecurso = chave === "morrendo" ? "PV" : (c.determinacao ? "PD" : "Sanidade");

    var sugestao = null;
    if (!e.ativa && chave === "morrendo" && c.atual.pv <= 0) {
      sugestao = "PV em " + c.atual.pv + ". Pela regra, quem é reduzido a 0 PV fica inconsciente e morrendo (OPRPG p. 88).";
    }
    if (!e.ativa && chave === "enlouquecendo" && !c.determinacao && c.atual.san <= 0) {
      sugestao = "Sanidade em " + c.atual.san + ". Pela regra, quem é reduzido a Sanidade 0 fica enlouquecendo (OPRPG p. 88).";
    }
    var inconscienteAtivo = chave === "morrendo" && cond.inconsciente.ativa;
    if (!e.ativa && !e.contagem && !sugestao && !inconscienteAtivo) return null;

    var estadoTexto = e.ativa
      ? e.nome + ": " + descricaoDaContagem(e)
      : (e.contagem
          ? "Encerrada. Nesta cena já contou " + e.contagem + (e.limite ? " de " + e.limite : "") + " — se voltar, a conta continua daí."
          : (chave === "morrendo" ? "Não está morrendo." : "Não está enlouquecendo."));

    var botoes = e.ativa
      ? [
          botaoDeCondicao(ctx, "+1 início de turno", function () { return CD().somarInicio(cond, chave); }, chave + "-mais",
            { disabled: e.atingiu, title: "Um início de turno do personagem com a condição, registrado à mão" }),
          botaoDeCondicao(ctx, "Encerrar", function () { return CD().encerrar(cond, chave); }, chave + "-encerrar"),
          botaoDeCondicao(ctx, "−1 corrigir", function () { return CD().corrigirMenos(cond, chave); }, chave + "-menos",
            { disabled: !e.contagem, class: "r-botao--fantasma" }),
        ]
      : [
          botaoDeCondicao(ctx, chave === "morrendo" ? "Ficar morrendo" : "Ficar enlouquecendo",
            function () { return CD().ativar(cond, chave); }, chave + "-ativar", sugestao ? { class: "r-botao--principal" } : {}),
          e.contagem ? botaoDeCondicao(ctx, "−1 corrigir", function () { return CD().corrigirMenos(cond, chave); }, chave + "-menos", { class: "r-botao--fantasma" }) : null,
        ];

    var inconsciente = null;
    if (chave === "morrendo" && (e.ativa || cond.inconsciente.ativa)) {
      inconsciente = el("div.condicao__sub", {}, [
        el("span.t-mini", { texto: cond.inconsciente.ativa ? "Inconsciente: sim." : "Inconsciente: não — curou PV, mas continua morrendo." }),
        cond.inconsciente.ativa
          ? botaoDeCondicao(ctx, "Encerrar inconsciência", function () { return CD().marcar(cond, "inconsciente", false); }, "inconsciente-encerrar")
          : botaoDeCondicao(ctx, "Marcar inconsciente", function () { return CD().marcar(cond, "inconsciente", true); }, "inconsciente-marcar", { class: "r-botao--fantasma" }),
      ]);
    }

    return el("div.condicao", {
      class: (e.ativa ? "condicao--ativa" : (sugestao ? "condicao--sugestao" : "condicao--encerrada")) + (e.atingiu && e.ativa ? " condicao--limite" : ""),
      role: "group", "aria-label": e.nome + (e.ativa ? ", ativa" : (sugestao ? ", sugerida" : ", encerrada")),
    }, [
      el("div.condicao__topo", {}, [
        el("span.condicao__nome", { texto: e.nome }),
        el("span.condicao__recurso", { texto: sugestao && !e.ativa ? "sugestão · ligada a " + nomeDoRecurso : "ligada a " + nomeDoRecurso }),
        marcadores(e.contagem, e.limite),
        el("span.so-leitor", { texto: e.contagem + (e.limite ? " de " + e.limite : "") + " inícios de turno nesta cena." }),
      ]),
      el("p.t-mini", { texto: estadoTexto }),
      e.ativa && e.atingiu ? el("p.condicao__resultado", { role: "status", texto: e.resultado }) : null,
      sugestao ? el("p.t-mini.t-aviso", { texto: sugestao }) : null,
      el("div.faixa.condicao__botoes", {}, botoes),
      inconsciente,
      e.ativa ? el("p.t-mini", { texto: e.encerra }) : null,
    ]);
  }

  /* =================================================================
     CONDIÇÕES E EFEITOS APLICADOS (v2.20)
     -----------------------------------------------------------------
     As condições do livro e os efeitos (rituais, itens, efeitos da
     mesa) aplicados neste personagem — cada um uma aplicação própria,
     em `condicoes.efeitos`. Funciona fora do modo edição: administrar as
     condições do próprio personagem é jogar, não montar a ficha. As
     contas (perícias, dados, ataque, Defesa, deslocamento) leem daqui
     pelo js/ordem/regras.js; encerrar uma aplicação tira só a parte dela.
     ================================================================= */

  function EF() { return global.RAMAOrdemEfeitos || null; }
  function JE() { return global.RAMAJanelaDeEfeitos || null; }

  function quemAplica(ctx) {
    var ag = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
    return { id: ag ? ag.id : "", nome: ag ? (ag.nome || ag.usuario || "") : "", papel: ctx.ehDono && !ctx.ehDono() ? "mestre" : "jogador" };
  }

  function adicionarCondicao(ctx, o) {
    if (!JE() || !EF()) return;
    var cond = o.condicoes;
    JE().abrir({
      alvoNome: ctx.ficha.nome,
      cond: cond,
      /* Como a ficha os mostra: um ritual de elemento Dinâmico chega sem
         elemento, e a janela pede a escolha. */
      rituaisDaFicha: ((ctx.ficha.rituais && ctx.ficha.rituais.itens) || []).map(function (r) {
        return global.RAMAOrdemRituais ? global.RAMAOrdemRituais.naVisao(r, ctx.ficha.ordem) : r;
      }),
      alvosDeArma: R.alvosDeVinculo(ctx.ficha.inventario),
      cena: cond.cena.id,
      aplicadoPor: quemAplica(ctx),
      /* Condições com registro próprio de suplemento (AS7: a Apóstata). */
      especiais: global.RAMAFichaArquivo7 && global.RAMAFichaArquivo7.condicoesEspeciais ? global.RAMAFichaArquivo7.condicoesEspeciais(ctx) : [],
      aoRastreador: function (chave) {
        var r = CD().ativar(cond, chave);
        if (!r.mudou) return { ok: false, motivo: "Já está ativa." };
        ctx.alterou();
        ctx.redesenhar();
        UI.aviso(CD().OFICIAIS[chave] ? CD().OFICIAIS[chave].nome + ": contador ligado." : "Condição marcada.");
        return { ok: true };
      },
      aoConfirmar: function (inst, modo) {
        var r = EF().aplicar(cond, inst, modo);
        if (!r.ok) return r;
        if (r.acao === "rastreador") CD().ativar(cond, r.rastreador);
        ctx.alterou();
        ctx.redesenhar();
        var feito = r.acao === "renovada" ? inst.nome + ": duração renovada."
          : (r.acao === "repetida" ? r.encerrada.nome + " virou " + r.instancia.nome + "."
            : (r.acao === "rastreador" ? r.encerrada.nome + " terminou: o personagem fica " + r.rastreador + "." : inst.nome + " aplicada."));
        UI.aviso(feito);
        focarEm("efeitos-adicionar");
        return { ok: true };
      },
    });
  }

  function editarAplicacao(ctx, o, inst) {
    if (!JE() || !EF()) return;
    JE().abrir({
      inicial: inst,
      alvoNome: ctx.ficha.nome,
      alvosDeArma: R.alvosDeVinculo(ctx.ficha.inventario),
      cena: o.condicoes.cena.id,
      aoConfirmar: function (editada) {
        var r = EF().editar(o.condicoes, inst.id, editada);
        if (r.mudou) { ctx.alterou(); ctx.redesenhar(); }
        return { ok: true };
      },
    });
  }

  function focarEm(chave) {
    setTimeout(function () {
      var alvo = document.querySelector('[data-foco="' + chave + '"]');
      if (alvo) alvo.focus();
    }, 0);
  }

  function mudarEfeito(ctx, fn, foco) {
    var r = fn();
    if (r && r.mudou === false) {
      if (r.mensagem) UI.avisoAtencao(r.mensagem);
      return;
    }
    ctx.alterou();
    ctx.redesenhar();
    if (foco) focarEm(foco);
  }

  function secaoDeEfeitos(ctx, o, c) {
    if (!EF()) return null;
    var cond = o.condicoes;
    var resumo = c.efeitos || { condicoes: [], restricoes: [], acoes: [], contextuais: [], automaticas: [] };
    var todas = cond.efeitos || [];
    var ativas = todas.filter(function (x) { return EF().ativa(x); });
    var terminadas = todas.filter(function (x) { return !EF().ativa(x); }).slice(-12).reverse();

    /* As que só estão valendo porque outra as traz (exausto → lento). */
    var derivadas = resumo.condicoes.filter(function (e) {
      return !e.instancias.length && e.derivada && ["morrendo", "enlouquecendo", "inconsciente", "perturbado"].indexOf(e.chave) < 0;
    });

    var partes = [
      /* O título é o do painel (v6.4): aqui só as ações de aplicar. */
      el("div.condicoes__efeitos-topo", {}, [
        el("div.faixa", {}, [
          el("button.r-botao.r-botao--mini.r-botao--principal", {
            type: "button", texto: "+ Adicionar condição", dataset: { foco: "efeitos-adicionar" },
            onclick: function () { adicionarCondicao(ctx, o); },
          }),
        ].concat(global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.botoesDeCondicoes(ctx) : [],
          global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.botoesDeCondicoes(ctx) : [])),
      ]),
      /* Arquivos Secretos 6: doenças e venenos, só quando há algum. */
      global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.condicoes(ctx) : null,
      /* Arquivos Secretos 7: debaixo d'água (com a Pressão) e a infecção da Apóstata. */
      global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.condicoes(ctx) : null,
      /* Arquivos Secretos 9: dados de tática, alvo-prioritário, Ripostar. */
      global.RAMAFichaArquivo9 ? global.RAMAFichaArquivo9.condicoes(ctx) : null,
    ].filter(Boolean);

    if (resumo.automaticas.length) {
      partes.push(el("ul.efeitos-automaticas", { "aria-label": "Condições automáticas" }, resumo.automaticas.map(function (a) {
        return el("li.efeitos-chip", { title: "Automática: aparece sozinha, pelo recurso." }, [
          el("span", { texto: a.nome }), el("span.t-mini", { texto: " · " + a.motivo }),
        ]);
      })));
    }

    if (!ativas.length && !derivadas.length) {
      partes.push(el("p.t-mini.condicoes__vazio", { texto: "Nenhuma condição nem efeito aplicado." }));
    }

    ativas.forEach(function (inst) { partes.push(cartaoDeEfeito(ctx, o, inst)); });

    if (derivadas.length) {
      partes.push(el("ul.efeitos-derivadas", { "aria-label": "Condições trazidas por outras" }, derivadas.map(function (e) {
        return el("li.efeitos-chip", { class: e.imune ? "efeitos-chip--imune" : "" }, [
          el("span", { texto: e.nome }),
          el("span.t-mini", { texto: e.imune ? " · imune" : " · por " + e.fontes.join(", ") }),
        ]);
      })));
    }

    if (resumo.contextuais.length) {
      partes.push(el("p.t-mini", { texto: "Depende do contexto: " + resumo.contextuais.map(function (x) { return x.nome + " " + valorContextual(x); }).join("; ") + "." }));
      var aRolar = resumo.contextuais.filter(function (x) { return x.sorteio; });
      if (aRolar.length) partes.push(el("div.faixa.efeitos-acoes", {}, aRolar.map(function (x) {
        return el("button.r-botao.r-botao--mini", { type: "button", texto: "Rolar " + EF().textoDaRolagem(x.sorteio) + " · " + x.nome,
          onclick: function () { rolarContinuo(x.nome, /^defesa:/.test(x.alvo) ? c.defesa : null, x.sorteio); } });
      })));
    }

    if (resumo.restricoes.length) {
      partes.push(el("div.efeitos-restricoes", {}, [el("p.t-rotulo", { texto: "Enquanto valerem" })].concat(
        resumo.restricoes.map(function (r) { return el("p.t-mini", { texto: r.texto + " (" + r.fonte + ")" }); }))));
    }

    if (resumo.acoes.length) {
      partes.push(el("div.faixa.efeitos-acoes", { role: "group", "aria-label": "Rolagens pedidas pelas condições" },
        resumo.acoes.map(function (a) {
          return el("button.r-botao.r-botao--mini", {
            type: "button", texto: a.rotulo + " · " + a.fonte,
            title: "Pedido pela condição " + a.fonte + ", " + a.quando + ". A ficha só rola quando você manda.",
            onclick: function () { rolarAcaoDeCondicao(ctx, o, a); },
          });
        })));
      partes.push(el("p.t-mini", { texto: "Estas rolagens são pedidas pelas condições, mas o resultado é da mesa: a ficha não encerra nem aplica nada sozinha." }));
    }

    if (terminadas.length) {
      partes.push(el("details.efeitos-terminados", {}, [
        el("summary", { texto: "Terminados (" + terminadas.length + ")" }),
        el("div.pilha--curta", { class: "pilha" }, terminadas.map(function (inst) { return linhaDeTerminado(ctx, o, inst); })),
      ]));
    }

    return el("div.pilha--curta.condicoes__efeitos", { class: "pilha", dataset: { secaoEfeitos: "sim" } }, partes);
  }

  function valorContextual(x) {
    return (x.sorteio ? EF().textoDaRolagem(x.sorteio) + " a cada uso" : U.comSinal(x.valor)) + " (" + x.fonte + ")";
  }

  /* Um valor contínuo com rolagem "a cada uso": não há um momento de uso
     que a ficha perceba, então quem joga manda rolar. Nada é gravado. */
  function rolarContinuo(nome, conta, sorteio) {
    var base = R.rolarConta(conta || { parcelas: [], total: 0 });
    var parcelas = base.parcelas.map(function (x) { return { rotulo: x.rotulo, valor: x.valor }; });
    var total = base.total;
    if (sorteio) {
      var p = EF().rolarUso(sorteio);
      parcelas.push({ rotulo: p.rotulo, valor: p.valor });
      total += p.valor;
    }
    global.RAMARolagens.mostrar({ ok: true, tipo: "soma", nome: nome, expressao: "", total: total, rolagens: [], parcelas: parcelas }, { nome: nome });
  }

  function cartaoDeEfeito(ctx, o, inst) {
    var cond = o.condicoes;
    var turnos = inst.duracao.tipo === "turnos";
    var base = inst.tipo === "condicao" ? EF().condicao(inst.modelo.slice(5)) : null;
    var origem = [EF().NOMES_DE_ORIGEM[inst.origem.tipo], inst.origem.nome].filter(Boolean).join(" · ");
    var por = inst.aplicadoPor && inst.aplicadoPor.nome ? "aplicado por " + inst.aplicadoPor.nome + (inst.aplicadoPor.papel === "mestre" ? " (mestre)" : "") : "";
    var mods = inst.modificadores.map(function (m) { return JE() ? JE().textoDoModificador(m) : ""; }).filter(Boolean);
    return el("div.efeito", { role: "group", "aria-label": inst.nome, dataset: { efeitoId: inst.id } }, [
      el("div.efeito__topo", {}, [
        el("span.efeito__nome", { texto: inst.nome }),
        el("span.r-etiqueta", { texto: inst.tipo === "condicao" ? "condição" : "efeito" }),
        inst.personalizado ? el("span.r-etiqueta", { texto: "ajustada", title: "Diferente do modelo da biblioteca, que continua igual." }) : null,
        global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.etiquetaDoEfeito(ctx, o, inst) : null,
        turnos ? marcadores(inst.eventos.length, inst.duracao.turnos) : null,
      ]),
      el("p.t-mini", { texto: [origem, por].filter(Boolean).join(" — ") }),
      el("p.t-mini.efeito__duracao", { texto: "Duração: " + EF().textoDaDuracao(inst) }),
      mods.length ? el("p.t-mini.efeito__mods", { texto: mods.join(" · ") }) : null,
      inst.vinculo ? el("p.t-mini", { class: inst.vinculo.item ? "" : "t-aviso", texto: inst.vinculo.item
        ? "Só em: " + inst.vinculo.nome + "." : "Escolha a arma em Editar: sem ela, o efeito não entra em nenhuma conta." }) : null,
      inst.inclui.length ? el("p.t-mini", { texto: "Traz junto: " + inst.inclui.map(function (k) { return EF().condicao(k).nome; }).join(", ") + "." }) : null,
      inst.descricao ? el("details.efeito__descricao", {}, [el("summary", { texto: "Descrição" }), el("p.t-mini", { texto: inst.descricao })]) : null,
      base && base.repeticao ? el("p.t-mini", { texto: "Se acontecer de novo: " + EF().condicao(base.repeticao).nome.toLowerCase() + " (OPRPG p. " + base.pagina + ")." }) : null,
      el("div.faixa.efeito__botoes", {}, [
        turnos ? botaoDeEfeito("+1 turno", function () { return EF().somarTurno(cond, inst.id); }, ctx, "efeito-mais-" + inst.id,
          { title: "Um turno de duração que passou fora do combate" }) : null,
        botaoDeEfeito("Encerrar", function () { return EF().encerrar(cond, inst.id, "manual", quemAplica(ctx).nome); }, ctx, "efeitos-adicionar"),
        turnos && inst.eventos.length ? botaoDeEfeito("−1 corrigir", function () { return EF().corrigirTurno(cond, inst.id); }, ctx, "efeito-menos-" + inst.id, { class: "r-botao--fantasma" }) : null,
        el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Editar", dataset: { foco: "efeito-editar-" + inst.id },
          onclick: function () { editarAplicacao(ctx, o, inst); },
        }),
        /* Ruído de Comunicação (AS5): inverter um efeito sobre dados. */
        global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.botaoDoEfeito(ctx, o, inst) : null,
      ]),
    ]);
  }

  function botaoDeEfeito(rotulo, fn, ctx, foco, extra) {
    return el("button.r-botao.r-botao--mini", Object.assign({
      type: "button", texto: rotulo, dataset: { foco: foco },
      onclick: function () { mudarEfeito(ctx, fn, foco); },
    }, extra || {}));
  }

  var MOTIVOS_DE_FIM = { manual: "encerrado", cena: "fim da cena", duracao: "duração", repeticao: "virou outra condição" };

  function linhaDeTerminado(ctx, o, inst) {
    var cond = o.condicoes;
    var motivo = inst.encerrado ? MOTIVOS_DE_FIM[inst.encerrado.motivo] || "encerrado" : "a duração terminou";
    return el("div.efeito.efeito--terminado", { dataset: { efeitoId: inst.id } }, [
      el("div.efeito__topo", {}, [
        el("span.efeito__nome", { texto: inst.nome }),
        el("span.t-mini", { texto: motivo }),
      ]),
      el("div.faixa.efeito__botoes", {}, [
        EF().expirou(inst)
          ? botaoDeEfeito("−1 corrigir", function () { return EF().corrigirTurno(cond, inst.id); }, ctx, "efeitos-adicionar",
              { title: "Tira o último turno contado: a aplicação volta a valer", class: "r-botao--fantasma" })
          : botaoDeEfeito("Reativar", function () { return EF().reativar(cond, inst.id); }, ctx, "efeitos-adicionar", { class: "r-botao--fantasma" }),
        botaoDeEfeito("Remover da lista", function () {
          if (EF().ativa(inst)) return { mudou: false };
          if (inst.encerrado === null && EF().expirou(inst)) EF().encerrar(cond, inst.id, "duracao");
          return EF().remover(cond, inst.id);
        }, ctx, "efeitos-adicionar", { class: "r-botao--fantasma" }),
      ]),
    ]);
  }

  function linhaDeImunidades(ctx, o) {
    var cond = o.condicoes;
    var lista = cond.imunidades || [];
    var nomes = lista.map(function (k) {
      var m = /^categoria:(.+)$/.exec(k);
      return m ? EF().CATEGORIAS[m[1]] : (EF().condicao(k) ? EF().condicao(k).nome : k);
    });
    return el("div.condicoes__imunidades", {}, [
      el("span.t-mini", { texto: "Imunidades: " + (nomes.length ? nomes.join(", ") : "nenhuma") + "." }),
      el("button.r-botao.r-botao--mini.r-botao--fantasma", {
        type: "button", texto: "Editar imunidades", dataset: { foco: "efeitos-imunidades" },
        onclick: function () { editarImunidades(ctx, o); },
      }),
    ]);
  }

  function editarImunidades(ctx, o) {
    var cond = o.condicoes;
    var marcadas = {};
    (cond.imunidades || []).forEach(function (k) { marcadas[k] = true; });
    var caixas = [];
    var grupos = Object.keys(EF().CATEGORIAS).map(function (cat) {
      var chave = "categoria:" + cat;
      var cb = el("input", { type: "checkbox", checked: !!marcadas[chave], dataset: { imunidade: chave } });
      caixas.push(cb);
      return el("label.r-marca", {}, [cb, el("span", { texto: EF().CATEGORIAS[cat] + " (todas)" })]);
    });
    var individuais = EF().CONDICOES.filter(function (c) { return !c.automatica && !c.rastreador; }).map(function (c) {
      var cb = el("input", { type: "checkbox", checked: !!marcadas[c.chave], dataset: { imunidade: c.chave } });
      caixas.push(cb);
      return el("label.r-marca", {}, [cb, el("span", { texto: c.nome })]);
    });
    UI.modal({
      titulo: "Imunidades a condições",
      conteudo: [
        el("p.t-mini", { texto: "De habilidades, itens ou decisões da mesa. Uma condição imune não pode ser aplicada, e a que viria junto de outra não vale." }),
        el("div.efeitos-imunidades", {}, grupos),
        el("div.efeitos-imunidades", {}, individuais),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Salvar", classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var novas = caixas.filter(function (cb) { return cb.checked; }).map(function (cb) { return cb.dataset.imunidade; });
            var antes = JSON.stringify(cond.imunidades || []);
            cond.imunidades = EF().normalizarImunidades(novas);
            fechar();
            if (antes !== JSON.stringify(cond.imunidades)) { ctx.alterou(); ctx.redesenhar(); focarEm("efeitos-imunidades"); }
          },
        },
      ],
    });
  }

  /* A rolagem que uma condição pede (sangrando: Vigor DT 20). Só quando
     a pessoa manda; o resultado não encerra nem aplica nada sozinho. */
  function rolarAcaoDeCondicao(ctx, o, a) {
    if (a.atributo) {
      var dados = R.dadoDeAtributo(o, a.atributo);
      var r = D.rolar(dados.expressao);
      if (!r.ok) return;
      global.RAMARolagens.mostrar({
        tipo: "atributo", nome: a.rotulo, expressao: r.expressao, rolagens: r.rolagens,
        natural: r.principal, total: r.principal, parcelas: [],
      }, { nome: a.fonte + " · " + a.rotulo, notas: notasDosDados(dados) });
      return;
    }
    var d = D.rolar(a.expressao);
    if (!d.ok) return;
    global.RAMARolagens.mostrar({
      tipo: a.dano ? "dano" : "livre", nome: a.rotulo, expressao: d.expressao, rolagens: d.rolagens,
      natural: d.principal, total: d.total !== undefined ? d.total : d.principal, parcelas: [],
    }, { nome: a.fonte + " · " + a.rotulo });
  }

  /* O que mudou nos dados de um teste, para o resultado dizer: "2 dados
     de AGI, −1 de Abalado → 1d20". */
  function notasDosDados(dados) {
    if (!dados || !dados.parcelas || dados.parcelas.length < 2) return [];
    var partes = dados.parcelas.map(function (x, i) {
      if (i === 0) return x.valor + " " + (x.valor === 1 ? "dado" : "dados") + " (" + x.rotulo.replace(/^Dados de /, "") + ")";
      return (x.valor > 0 ? "+" : "") + x.valor + " " + x.rotulo;
    });
    return ["Dados: " + partes.join(", ") + " → " + dados.expressao + (dados.quantos < 1 ? " (fica com o pior)" : "")];
  }

  /* =================================================================
     DEFESA E MOVIMENTO (v6.4)
     -----------------------------------------------------------------
     A Defesa em destaque, como o escudo da ficha de papel; Bloqueio,
     Esquiva, deslocamento e limite por turno numa coluna de linhas, sem
     um cartão para cada. Os números e as janelas são os mesmos de antes
     (valorComExtra, valorCalculado); só o peso mudou.
     ================================================================= */

  function painelDefesa(ctx, o, c) {
    var carga = c.carga;
    var uso = R.protecaoEmUso(ctx.ficha.inventario);
    var protecoes = [uso.item, uso.escudo].filter(Boolean);
    var ajustes = (o.ajustes || []).length;

    return UI.painel("Defesa e movimento", el("div.pilha", {}, [
      c.defesa.contextuais && c.defesa.contextuais.length
        ? el("p.t-mini.ordem-derivados__nota", {
            texto: "Defesa, conforme quem ataca: " + c.defesa.contextuais.map(function (x) {
              return x.nome.replace(/^Defesa /, "") + " " + valorContextual(x);
            }).join("; ") + ".",
          })
        : null,
      R.rolagensDaConta(c.defesa).length
        ? el("div.faixa", {}, [el("button.r-botao.r-botao--mini", {
            type: "button", texto: "Rolar Defesa (" + R.textoDasRolagens(c.defesa) + ")",
            onclick: function () { rolarContinuo("Defesa", c.defesa, null); },
          })])
        : null,
      el("div.ordem-defesa", {}, [
        el("div.ordem-defesa__principal", {}, [valorComExtra(ctx, o, c, "defesa", "calculado--destaque")]),
        el("div.ordem-derivados", {}, [
          valorComExtra(ctx, o, c, "bloqueio", "calculado--linha"),
          valorComExtra(ctx, o, c, "esquiva", "calculado--linha"),
          valorCalculado("Deslocamento", c.deslocamento, "metros", { classe: "calculado--linha", foco: "calculado-deslocamento" }),
          valorCalculado(c.determinacao ? "Limite de PD por turno" : "Limite de PE por turno", c.limitePe, null, { classe: "calculado--linha", foco: "calculado-limite" }),
        ]),
      ]),
      c.limitePe.excecao ? el("p.t-mini.ordem-derivados__nota", { texto: c.limitePe.excecao }) : null,
      c.pd && c.pd.semTabela ? el("p.t-mini.ordem-derivados__nota", { texto: c.pd.semTabela }) : null,

      el("dl.ordem-defesa__fatos", {}, [
        el("div", {}, [
          el("dt", { texto: "Proteção" }),
          el("dd", { texto: protecoes.length
            ? protecoes.map(function (i) { return i.nome + " (" + U.comSinal(R.defesaDaProtecao(i).total) + ")"; }).join(" + ")
            : "nenhuma em uso" }),
        ]),
        el("div.ordem-defesa__carga", {}, [
          el("dt", { texto: "Carga" }),
          el("dd", {}, [
            el("span", { texto: I.rotuloEspacos(carga.ocupado) + " / " + carga.final + " espaços" }),
            carga.temporario ? el("span.t-mini", { texto: " (" + carga.calculada + " " + U.comSinal(carga.temporario) + " temporário)" }) : null,
            carga.sobrecarregado
              ? el("span.t-erro.t-mini.ordem-defesa__alerta", {
                  texto: carga.acimaDoMaximo
                    ? "Acima do máximo de " + carga.maximo + " espaços."
                    : "Sobrecarregado: −5 Defesa, −5 nas perícias de carga, −3m de deslocamento.",
                })
              : null,
          ]),
        ]),
        c.rituais.circuloMaximo
          ? el("div", {}, [
              el("dt", { texto: "Rituais" }),
              el("dd", { texto: "Conjura até o " + c.rituais.circuloMaximo + "º círculo. Pode aprender até " + c.rituais.limitePorIntelecto + " ritual(is) pelo poder Aprender Ritual." }),
            ])
          : null,
      ]),
      ajustes
        ? el("p.t-mini.ordem-defesa__ajustes", {}, [
            el("span", { texto: (ajustes === 1 ? "1 ajuste da mesa" : ajustes + " ajustes da mesa") + " nos números da ficha. " }),
            el("button.r-link", {
              type: "button", texto: "Ver em Regras",
              onclick: function () { if (ctx.irParaAba) ctx.irParaAba("regras"); },
            }),
          ])
        : null,
    ]), { classe: "ordem-painel-defesa" });
  }

  /* =================================================================
     ATAQUES (v6.4)
     -----------------------------------------------------------------
     As armas do inventário, com o teste, o dano e o crítico efetivos —
     a linha "Ataques" da ficha de papel. Não há cadastro aqui: os
     botões são os do cartão da arma no Inventário
     (SecaoInventarioOrdem.botoesDaArma), com a mesma munição, as mesmas
     perguntas dos Arquivos Secretos e o mesmo mostrador.
     ================================================================= */

  function painelAtaques(ctx, o) {
    var armas = ((ctx.ficha.inventario && ctx.ficha.inventario.itens) || []).filter(function (i) { return i && i.tipo === "arma"; });
    var corpo;
    if (!armas.length) {
      corpo = el("div.ordem-ataques__vazio", {}, [
        el("p.t-mini", { texto: "Nenhuma arma no inventário." }),
        el("button.r-link", {
          type: "button", texto: "Ir para o Inventário",
          onclick: function () { if (ctx.irParaAba) ctx.irParaAba("inventario"); },
        }),
      ]);
    } else {
      corpo = el("ul.ordem-ataques", {}, armas.map(function (arma) {
        var ef = R.armaEfetiva(o, ctx.ficha.inventario, arma, ctx.ficha.pericias);
        var dados = I.dadosDoItem(arma).arma || {};
        var detalhes = [
          ["Teste", ef.pericia ? ef.periciaNome + " " + ef.dado + " " + U.comSinal(ef.ataque.total) : "perícia não escolhida"],
          ["Dano", textoDoDano(ef) + (dados.tipoDano ? " " + dados.tipoDano.toLowerCase() : "")],
          ["Crítico", criticoCurto(ef.margem, ef.multiplicador)],
          ef.alcance ? ["Alcance", rotuloAlcance(ef.alcance)] : null,
        ].filter(Boolean);
        return el("li.ordem-ataque", { dataset: { armaId: arma.id || "" } }, [
          el("div.ordem-ataque__dados", {}, [
            el("span.ordem-ataque__nome", { texto: arma.nome || "Arma sem nome" }),
            el("dl.ordem-ataque__numeros", {}, detalhes.map(function (d) {
              return el("div", {}, [el("dt", { texto: d[0] }), el("dd", { texto: d[1] })]);
            })),
          ]),
          botoesDeAtaque(ctx, arma),
        ]);
      }));
    }
    return UI.painel("Ataques", corpo, { classe: "ordem-painel-ataques" });
  }

  /* Os botões do cartão da arma, com o Ataque em destaque: na visão de
     jogo ele é a ação principal da linha. */
  function botoesDeAtaque(ctx, arma) {
    var faixa = SecaoInventarioOrdem.botoesDaArma(ctx, arma);
    var primeiro = faixa.querySelector(".r-botao");
    if (primeiro) primeiro.classList.add("r-botao--principal");
    return faixa;
  }

  /* =================================================================
     PERÍCIAS — consulta rápida (v6.4)
     -----------------------------------------------------------------
     Ao lado dos atributos, como na ficha de papel: o nome abre os usos,
     o total abre a conta e o dado rola. São os mesmos manipuladores da
     aba Perícias (botaoDoNome, abrirComposicao, rolarPericia) e a mesma
     ordem escolhida lá. Grau, atributo e extra se editam só na aba
     Perícias — aqui não há formulário.
     ================================================================= */

  function painelPericiasRapidas(ctx, o) {
    var org = organizacaoDasPericias(o);
    var bonusPorChave = {};
    C.PERICIAS.forEach(function (p) { bonusPorChave[p.chave] = R.bonusDePericia(o, p.chave, ctx.ficha.inventario); });
    var ordenadas = global.RAMAOrganizar
      ? global.RAMAOrganizar.ordenarPericias(C.PERICIAS, org.modo, function (p) { return bonusPorChave[p.chave].total; }, org.ordem)
      : C.PERICIAS.slice();

    var linhas = ordenadas.map(function (p0) {
      var p = p0;
      if (p.chave === "profissao" && R.especialidadesDeProfissao) {
        var esp = R.especialidadesDeProfissao(o);
        if (esp.length) p = Object.assign({}, p, { nome: "Profissão (" + esp.map(function (x) { return x.nome; }).join(", ") + ")" });
      }
      var bonus = bonusPorChave[p.chave];
      var dado = R.dadoDePericia(o, p.chave);
      var g = R.grauDaPericia(o, p.chave);
      var atributo = R.atributoDaPericia(o, p.chave);
      var podeRolar = !(p.treinada && g === "destreinado");
      return el("li.ordem-rapida", { class: g === "destreinado" ? "ordem-rapida--destreinada" : "" }, [
        el("span.ordem-rapida__nome", {}, [botaoDoNome(p, g, "rapida-usos-")]),
        el("span.ordem-rapida__atrib", { texto: siglaDe(atributo) }),
        el("span.ordem-rapida__grau.grau--" + g, { title: C.grau(g).nome, texto: C.grau(g).nome.charAt(0) }),
        el("button.ordem-rapida__total", {
          type: "button",
          "aria-label": "Total de " + p.nome + ": " + U.comSinal(bonus.total) + ". Ver a composição",
          title: "Ver a composição",
          dataset: { foco: "rapida-total-" + p.chave },
          onclick: function () { abrirComposicao("Bônus de " + p.nome, bonus, composicaoDosDados(o, p.chave)); },
        }, [el("span", { texto: U.comSinal(bonus.total) })]),
        podeRolar
          ? el("button.r-icone.ordem-rapida__rolar", {
              type: "button",
              dataset: { foco: "rapida-rolar-" + p.chave },
              "aria-label": "Rolar " + p.nome + ", " + dado + " " + U.comSinal(bonus.total),
              title: "Rolar " + dado + " " + U.comSinal(bonus.total),
              onclick: function () { rolarPericia(ctx, o, p, dado, bonus, atributo); },
            }, [UI.simbolo("dado", 16)])
          : el("span.ordem-rapida__travada", { texto: "só treinada", title: "Esta perícia exige treinamento para ser usada." }),
      ]);
    });

    return UI.painel("Perícias", el("div.pilha--curta", { class: "pilha" }, [
      el("ul.ordem-rapidas", { "aria-label": "Perícias: consulta e rolagem" }, linhas),
      el("div.faixa.faixa--entre.ordem-rapidas__rodape", {}, [
        el("span.t-mini", { texto: "Nome: usos · total: conta · dado: rolar. D, T, V, E: destreinado, treinado, veterano, expert." }),
        el("button.r-link", {
          type: "button", texto: ctx.emEdicao() ? "Editar graus na aba Perícias" : "Abrir a aba Perícias",
          onclick: function () { if (ctx.irParaAba) ctx.irParaAba("pericias"); },
        }),
      ]),
    ]), { classe: "ordem-painel-pericias" });
  }

  /* =================================================================
     CARGA E CAPACIDADE
     -----------------------------------------------------------------
     "Capacidade calculada + ajuste temporário = capacidade final",
     escrito assim, na tela. O ajuste é um número com sinal que fica
     até alguém mudá-lo ou tirá-lo: nenhuma duração é inventada.
     ================================================================= */

  function painelCarga(ctx, o, c) {
    var carga = c.carga;

    var equacao = el("div.ordem-equacao", { "aria-label": "Composição da capacidade" }, [
      el("span.ordem-equacao__termo", {}, [
        el("span.t-mini", { texto: "Capacidade calculada" }),
        el("button.calculado__valor.ordem-equacao__valor", {
          type: "button", texto: String(carga.calculada), title: "Ver a composição",
          "aria-label": "Capacidade calculada: " + carga.calculada + ". Ver a composição.",
          onclick: function () { abrirComposicao("Capacidade calculada", carga.composicao); },
        }),
      ]),
      el("span.ordem-equacao__sinal", { "aria-hidden": "true", texto: "+" }),
      el("span.ordem-equacao__termo", {}, [
        el("span.t-mini", { texto: "Ajuste temporário" }),
        el("span.ordem-equacao__valor", { texto: U.comSinal(carga.temporario) }),
      ]),
      el("span.ordem-equacao__sinal", { "aria-hidden": "true", texto: "=" }),
      el("span.ordem-equacao__termo", {}, [
        el("span.t-mini", { texto: carga.grade ? "Limite normal (B)" : "Capacidade final" }),
        el("span.ordem-equacao__valor", { texto: String(carga.grade ? carga.grade.B : carga.final) }),
      ]),
      carga.grade && carga.grade.somaMochilas ? el("span.ordem-equacao__sinal", { "aria-hidden": "true", texto: "+" }) : null,
      carga.grade && carga.grade.somaMochilas ? el("span.ordem-equacao__termo", {}, [
        el("span.t-mini", { texto: "Mochilas (grades próprias)" }),
        el("span.ordem-equacao__valor", { texto: String(carga.grade.S) }),
      ]) : null,
    ]);

    var controle = null;
    if (ctx.emEdicao()) {
      var campo = UI.campo({
        rotulo: "Bônus temporário de capacidade (espaços)",
        valor: carga.temporario ? U.comSinal(carga.temporario) : "0",
        limite: 4,
        ajuda: "Com sinal: +5 aumenta, -2 reduz, 0 mantém a calculada. Não mexe na carga dos itens, na Força nem nos limites por categoria.",
        aoMudar: function (v) {
          var r = I.validarAjusteTemporario(v);
          if (!r.ok) { campo.marcarErro(r.mensagem); return; }
          campo.marcarErro("");
          if (!o.temporarios) o.temporarios = { pv: 0, pe: 0, san: 0, defesa: 0, capacidade: 0 };
          o.temporarios.capacidade = r.valor;
          aoMudarOrdem(ctx);
        },
      });
      controle = campo;
    }

    var remover = carga.temporario
      ? el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Remover ajuste temporário",
          onclick: function () {
            o.temporarios.capacidade = 0;
            aoMudarOrdem(ctx);
            UI.aviso("Ajuste temporário removido. A capacidade voltou a " + carga.calculada + ".");
          },
        })
      : null;

    var uso = c.categorias;
    var cats = [0, 1, 2, 3, 4].map(function (n) { return uso.categorias[n]; });

    /* Na tela larga, a conta (capacidade e ocupação) e os limites por
       categoria lado a lado: as duas leituras andam juntas e o painel não
       empurra a lista de itens meia tela para baixo. */
    return UI.painel("Carga e capacidade", el("div.pilha", {}, [
      el("div.ordem-carga", {}, [
      el("div.pilha.ordem-carga__conta", {}, [
      equacao,
      carga.abaixoDeZero
        ? el("p.t-mini.t-aviso", { texto: "O ajuste temporário levaria a capacidade a " + (carga.calculada + carga.temporario) + ". A capacidade final fica em 0." })
        : null,
      el("div.faixa", {}, [controle, remover]),
      el("dl.r-dados", {}, [
        el("dt", { texto: "Ocupado" }), el("dd", { texto: I.rotuloEspacos(carga.ocupado) + " espaços" }),
        el("dt", { texto: "Sem penalidade até" }), el("dd", { texto: carga.final + " espaços" }),
        el("dt", { texto: "Máximo absoluto" }), el("dd", { texto: carga.maximo + (carga.grade ? " espaços (2 × B + mochilas)" : " espaços (o dobro)") }),
      ]),
      carga.sobrecarregado
        ? el("p.t-mini.t-erro", {
            texto: carga.acimaDoMaximo
              ? "Acima do máximo: o personagem não consegue carregar tudo isto (OPRPG p.53)."
              : "Sobrecarregado: −5 Defesa, −5 nas perícias afetadas por carga e −3m de deslocamento (OPRPG p.53).",
          })
        : null,
      ]),
      el("div.pilha.ordem-carga__categorias", {}, [
      el("h4.t-secao", { texto: "Itens por categoria" }),
      el("p.t-mini", {
        texto: uso.aplicada
          ? "Limites da patente. Categoria 0 não tem limite. Cada unidade conta como um item."
          : "Limites definidos pela mesa (a regra de patente está desligada). Cada unidade conta como um item.",
      }),
      el("div.ordem-categorias", {}, cats.map(function (cat) {
        return el("div.ordem-categoria", { class: cat.excedido ? "ordem-categoria--excedida" : "" }, [
          el("span.ordem-categoria__rotulo", { texto: "Cat. " + cat.rotulo }),
          el("span.ordem-categoria__valor", { texto: cat.usados + " / " + (cat.limite === null ? "sem limite" : cat.limite) }),
          cat.excedido ? el("span.t-mini.t-erro", { texto: "acima do limite" }) : null,
        ]);
      })),
      uso.semCategoria.length
        ? el("p.t-mini.t-aviso", { texto: "Sem categoria informada (não contam em nenhum limite): " + uso.semCategoria.map(function (i) { return i.nome; }).join(", ") + "." })
        : null,
      uso.foraDoLimite && uso.foraDoLimite.length
        ? el("p.t-mini", { texto: "Fora do limite de itens (Meus Bebês, AS4 p. 69; continuam ocupando espaço): " + uso.foraDoLimite.map(function (i) { return i.nome; }).join(", ") + "." })
        : null,
      uso.acimaDeIV && uso.acimaDeIV.length
        ? el("p.t-mini.t-erro", {
            texto: "Acima de IV (não podem ser requisitados sem habilidades que reduzam a categoria, OPRPG p.53): " +
              uso.acimaDeIV.map(function (i) { return i.nome + " (" + I.rotuloCategoria(i.efetiva) + ")"; }).join(", ") + ".",
          })
        : null,
      ]),
      ]),
      avisoDeAmaldicoados(ctx, o, uso),
      precoDasMaldicoes(ctx),
      el("p.t-mini", { texto: "Espaços, quantidade e categoria de cada item são editados no próprio item, na lista abaixo." }),
    ]));
  }

  /* Itens amaldiçoados e patente: "liberados apenas para agentes
     especiais, oficiais de operações e agentes de elite" (OPRPG p.144).
     Aviso, não bloqueio — e só com a regra de patente ligada. */
  function temMaldicao(item) {
    var d = I.dadosDoItem(item);
    return !!(d.amaldicoado || (d.modificacoes || []).some(function (m) { return m.natureza === "maldicao"; }));
  }

  function avisoDeAmaldicoados(ctx, o, uso) {
    if (!uso.aplicada) return null;
    var pat = R.patente(o).patente;
    if (["recruta", "operador"].indexOf(pat.chave) < 0) return null;
    var amaldicoados = (ctx.ficha.inventario.itens || []).filter(function (i) { return i && temMaldicao(i); });
    if (!amaldicoados.length) return null;
    return el("p.t-mini.t-aviso", {
      texto: "Itens amaldiçoados só são liberados a partir de agente especial (OPRPG p.144); a patente atual é " + pat.nome + ": " +
        amaldicoados.map(function (i) { return i.nome; }).join(", ") + ".",
    });
  }

  /* O preço de cada elemento, contado nos itens: cada maldição aplicada
     conta uma; cada item amaldiçoado especial conta como uma maldição do
     elemento dele (OPRPG p.145 e 148). Só mostrado — ninguém perde
     Sanidade sozinho. */
  function precoDasMaldicoes(ctx) {
    var IT = global.RAMAOrdemItens;
    if (!IT) return null;
    var contagem = {};
    (ctx.ficha.inventario.itens || []).forEach(function (item) {
      if (!item) return;
      var d = I.dadosDoItem(item);
      if (d.amaldicoado && d.elemento && IT.PRECO_DA_MALDICAO[d.elemento]) contagem[d.elemento] = (contagem[d.elemento] || 0) + d.quantidade;
      (d.modificacoes || []).forEach(function (m) {
        if (m.natureza === "maldicao" && m.elemento && IT.PRECO_DA_MALDICAO[m.elemento]) contagem[m.elemento] = (contagem[m.elemento] || 0) + d.quantidade;
      });
    });
    var elementos = Object.keys(contagem);
    if (!elementos.length) return null;
    return el("div.pilha--curta", { class: "pilha" }, [
      el("h4.t-secao", { texto: "Preço das maldições" }),
      el("ul.bib-lista-textos.t-mini", {}, elementos.map(function (k) {
        return el("li", { texto: IT.ELEMENTOS[k] + " ×" + contagem[k] + ": " + IT.PRECO_DA_MALDICAO[k] }); })),
      el("p.t-mini", { texto: "Controle manual: a ficha mostra o preço, mas não desconta Sanidade." }),
    ]);
  }

  /* =================================================================
     REGRAS DA MESA (operações sobre valores calculados)
     -----------------------------------------------------------------
     O editor mora em js/ordem/telas/mesa-editor.js: as regras que a
     ficha recebe da campanha (só leitura), as desta ficha (os ajustes
     antigos e os do CRIS entre elas, somando como sempre), a modalidade
     de cada valor e a prévia. A ficha guarda só a configuração
     (ordem.ajustes, ordem.heranca); a revisão vira registro na gravação.
     ================================================================= */

  function painelDeRegrasDaMesa(ctx, o) {
    var ED = global.RAMAOrdemMesaEditor;
    if (!ED) return el("p.t-mini", { texto: "O editor das regras da mesa não carregou nesta página." });
    return ED.painelDaFicha({
      ordem: o,
      inventario: ctx.ficha.inventario,
      rituais: ctx.ficha.rituais && Array.isArray(ctx.ficha.rituais.itens) ? ctx.ficha.rituais.itens : [],
      emEdicao: ctx.emEdicao(),
      aoMudar: function () { aoMudarOrdem(ctx); },
    });
  }

  /* =================================================================
     PERÍCIAS
     ================================================================= */

  /* A ordem das perícias (v2.19): alfabética, pelo total — o MESMO total
     que a linha mostra, de R.bonusDePericia, com treino, extra, poderes,
     carga e ajustes; nunca dado extra nem quantidade de dados —, ou a
     personalizada, pelas chaves do catálogo. Empate desempata pelo nome.
     O catálogo e as regras das perícias não mudam: é só a tela. */
  var ROTULOS_DE_ORDEM_DE_PERICIA = {
    az: "Alfabética",
    maior: "Maior bônus primeiro",
    menor: "Menor bônus primeiro",
    personalizada: "Personalizada",
  };

  function organizacaoDasPericias(o) {
    return Organizacao.dados(o).pericias;
  }

  function definirModoDasPericias(ctx, o, modo, ordemAtual) {
    var org = organizacaoDasPericias(o);
    if (org.modo === modo) return;
    /* A primeira vez na personalizada começa da ordem que está na tela,
       para nada pular. Uma personalizada já guardada nunca é tocada. */
    if (modo === "personalizada" && !org.ordem.length) org.ordem = ordemAtual.slice();
    org.modo = modo;
    ctx.alterou();
    ctx.redesenhar();
    var s = document.querySelector('[data-foco="ordem-pericias"]');
    if (s) s.focus();
  }

  function barraDasPericias(ctx, o, ordemAtual) {
    var org = organizacaoDasPericias(o);
    var id = "ordem-pericias-" + U.uuid().slice(0, 6);
    return el("div.pilha--curta", { class: "pilha" }, [
      el("div.ordenacao-barra", {}, [
        el("span.ordenacao", {}, [
          el("label.ordenacao__rotulo", { for: id, texto: "Ordenar" }),
          el("select.r-selecao.ordenacao__selecao", {
            id: id,
            dataset: { foco: "ordem-pericias" },
            onchange: function (ev) { definirModoDasPericias(ctx, o, ev.target.value, ordemAtual); },
          }, R.MODOS_DE_PERICIA.map(function (m) {
            return el("option", { value: m, selected: m === org.modo, texto: ROTULOS_DE_ORDEM_DE_PERICIA[m] });
          })),
        ]),
      ]),
      ctx.emEdicao()
        ? (org.modo === "personalizada"
            ? el("span.t-mini", { texto: "Arraste pela alça para mudar esta ordem — ou, com o foco na alça, use ↑ e ↓." })
            : el("div.ordenacao-arrastar", {}, [
                el("span.t-mini", { texto: "Esta ordem é automática. Para arrastar, use a ordem personalizada — a guardada continua como estava." }),
                el("button.r-botao.r-botao--mini", {
                  type: "button", texto: "Usar ordem personalizada",
                  onclick: function () { definirModoDasPericias(ctx, o, "personalizada", ordemAtual); },
                }),
              ]))
        : null,
    ]);
  }

  var SecaoPericias = {
    aba: function (ctx) {
      var o = ordemDe(ctx);
      var edicao = ctx.emEdicao();
      var org = organizacaoDasPericias(o);

      /* O total de cada perícia, calculado UMA vez: é o número da coluna
         Total e é o que a ordem por bônus compara. */
      var bonusPorChave = {};
      C.PERICIAS.forEach(function (p) { bonusPorChave[p.chave] = R.bonusDePericia(o, p.chave, ctx.ficha.inventario); });
      var ordenadas = global.RAMAOrganizar
        ? global.RAMAOrganizar.ordenarPericias(C.PERICIAS, org.modo, function (p) { return bonusPorChave[p.chave].total; }, org.ordem)
        : C.PERICIAS.slice();
      var ordemAtual = ordenadas.map(function (p) { return p.chave; });
      var arrastar = edicao && org.modo === "personalizada" && !!global.RAMAArrastar;

      var linhas = ordenadas.map(function (p) {
        var linha = linhaDePericia(ctx, o, p, bonusPorChave[p.chave], arrastar);
        linha.dataset.arrastarItem = p.chave;
        linha.dataset.arrastarRotulo = p.nome;
        return linha;
      });

      var tabela = el("div.ordem-pericias", { role: "table", "aria-label": "Perícias", class: edicao ? "ordem-pericias--edicao" : "" }, [
        el("div.ordem-pericia.ordem-pericia--cabecalho", { role: "row" }, [
          el("span", { role: "columnheader", texto: "Perícia" }),
          el("span", { role: "columnheader", texto: "Atributo" }),
          el("span", { role: "columnheader", texto: "Grau" }),
          el("span", { role: "columnheader", texto: "Treino" }),
          el("span", { role: "columnheader", texto: "Extra" }),
          el("span", { role: "columnheader", texto: "Total" }),
          el("span", { role: "columnheader" }, [el("span.so-leitor", { texto: "Rolar" })]),
          el("span", { role: "columnheader", texto: "Notas" }),
        ]),
        el("div.ordem-pericias__corpo", { role: "rowgroup", dataset: { arrastarLista: "pericias" } }, linhas),
      ]);
      if (arrastar) ligarArrasteDasPericias(ctx, o, tabela, ordemAtual);

      return el("div.pilha--larga", { class: "pilha" }, [
        UI.painel("Perícias", el("div.pilha", {}, [
          global.RAMAFichaRevisao ? global.RAMAFichaRevisao.barra(ctx) : null,
          barraDasPericias(ctx, o, ordemAtual),
          edicao && o.classe && global.RAMAFichaRevisao
            ? el("div.faixa", {}, [el("button.r-botao.r-botao--mini", { type: "button", texto: "Revisar perícias da criação", onclick: function () { global.RAMAFichaRevisao.abrirPericias(ctx); } })])
            : null,
          tabela,
          el("p.t-mini", {
            texto: "Treino: Destreinado 0 · Treinado +5 · Veterano +10 · Expert +15. Total = treino + extra + outros modificadores (poderes, carga, ajustes da mesa) — toque no total para ver a conta. " +
                   "“Só treinada” exige treinamento para ser usada.",
          }),
          edicao
            ? el("p.t-mini", {
                texto: "No modo edição: o seletor aceita qualquer grau. O escolhido vira o novo ponto de partida da perícia, e só os graus ganhos depois somam por cima; ↺ volta ao cálculo. Trocar o atributo muda os dados da rolagem, não o grau nem o bônus. O extra é um bônus fixo desta perícia.",
              })
            : null,
          campoDeEspecialidades(ctx, o, edicao),
        ])),
      ]);
    },
  };

  /* Arrastar uma perícia muda só `organizacao.pericias.ordem` — a lista
     de chaves. Grau, atributo, extra e rolagem não são tocados. */
  function ligarArrasteDasPericias(ctx, o, tabela, ordemAtual) {
    var O = global.RAMAOrganizar;
    function aplicar(mudou) {
      if (!mudou) return false;
      ctx.alterou();
      ctx.redesenhar();
      return true;
    }
    global.RAMAArrastar.ligar(tabela, {
      podeSoltar: function () { return { ok: true }; },
      aoSoltar: function (item, destino) {
        var org = organizacaoDasPericias(o);
        org.ordem = ordemAtual.slice();
        aplicar(O.reposicionar(org.ordem, item.id, destino.indice));
      },
      aoTeclado: function (item, direcao) {
        var org = organizacaoDasPericias(o);
        org.ordem = ordemAtual.slice();
        if (!aplicar(O.passo(org.ordem, item.id, direcao))) {
          return { ok: false, motivo: direcao < 0 ? "Já é a primeira." : "Já é a última." };
        }
        return { ok: true };
      },
    });
  }

  /* As especialidades de Profissão: a da origem vem sozinha; as outras
     (de um poder, da mesa) ficam anotadas aqui, separadas por vírgula. */
  function campoDeEspecialidades(ctx, o, edicao) {
    var lista = R.especialidadesDeProfissao ? R.especialidadesDeProfissao(o) : [];
    var texto = lista.length
      ? "Profissão: treinamento vale para " + lista.map(function (x) { return x.nome + " (" + x.fonte.toLowerCase() + ")"; }).join(", ") + " — não para todas as profissões."
      : "";
    if (!edicao) return texto ? el("p.t-mini", { texto: texto }) : null;
    return el("div.pilha--curta", { class: "pilha" }, [
      texto ? el("p.t-mini", { texto: texto }) : null,
      UI.campo({
        rotulo: "Outras especialidades de Profissão (separadas por vírgula)", valor: (o.especialidades || []).join(", "), limite: 200,
        aoMudar: function (v) {
          o.especialidades = String(v || "").split(",").map(function (x) { return x.trim().slice(0, 40); })
            .filter(function (x, i, l) { return x && l.indexOf(x) === i; }).slice(0, 12);
          aoMudarOrdem(ctx);
        },
      }),
    ]);
  }

  function linhaDePericia(ctx, o, p, bonusPronto, arrastar) {
    var edicao = ctx.emEdicao();
    /* Profissão com as especialidades da ficha — "Profissão (cozinheiro)"
       —, para ninguém ler o treinamento como valendo para todas. */
    if (p.chave === "profissao" && R.especialidadesDeProfissao) {
      var esp = R.especialidadesDeProfissao(o);
      if (esp.length) p = Object.assign({}, p, { nome: "Profissão (" + esp.map(function (x) { return x.nome; }).join(", ") + ")" });
    }
    var bonus = bonusPronto || R.bonusDePericia(o, p.chave, ctx.ficha.inventario);
    var dado = R.dadoDePericia(o, p.chave);
    var g = R.grauDaPericia(o, p.chave);
    var grau = C.grau(g);
    var fontes = R.fontesDoGrau(o, p.chave);
    var destreinada = g === "destreinado";
    var atributo = R.atributoDaPericia(o, p.chave);
    var padrao = R.atributoPadraoDaPericia(o, p.chave);
    var ajuste = R.ajusteDePericia(o, p.chave);
    var trocado = atributo !== padrao;
    var outros = bonus.total - grau.bonus - ajuste.extra;
    var podeRolar = !(p.treinada && destreinada);

    /* ---- atributo ---- */
    var celulaAtributo;
    if (edicao) {
      celulaAtributo = el("span.ordem-pericia__atrib-edicao", {}, [
        el("select.r-selecao.ordem-pericia__seletor", {
          "aria-label": "Atributo de " + p.nome,
          dataset: { foco: "atrib-" + p.chave },
          onchange: function (ev) {
            R.definirAjusteDePericia(o, p.chave, { atributo: ev.target.value === padrao ? "" : ev.target.value });
            mudouPericia(ctx, "atrib-" + p.chave);
          },
        }, C.ATRIBUTOS.map(function (a) {
          return el("option", {
            value: a.chave, selected: a.chave === atributo,
            texto: a.sigla + (a.chave === padrao ? " (padrão)" : ""),
          });
        })),
        trocado
          ? el("button.r-icone.ordem-pericia__restaurar", {
              type: "button",
              "aria-label": "Restaurar atributo padrão de " + p.nome + " (" + siglaDe(padrao) + ")",
              title: "Restaurar atributo padrão (" + siglaDe(padrao) + ")",
              dataset: { foco: "rest-" + p.chave },
              onclick: function () {
                R.definirAjusteDePericia(o, p.chave, { atributo: "" });
                mudouPericia(ctx, "atrib-" + p.chave);
              },
            }, [el("span", { "aria-hidden": "true", texto: "↺" })])
          : null,
      ]);
    } else {
      celulaAtributo = el("span.ordem-pericia__atrib", {
        class: trocado ? "ordem-pericia__atrib--trocado" : "",
        title: trocado ? "Atributo trocado nesta ficha. Padrão: " + siglaDe(padrao) + "." : (padrao !== p.atributo ? "Atributo trocado por um poder." : ""),
      }, [
        el("span", { texto: siglaDe(atributo) }),
        trocado ? el("span.so-leitor", { texto: " (trocado; padrão " + siglaDe(padrao) + ")" }) : null,
      ]);
    }

    /* ---- grau ---- */
    /* O seletor mostra o grau que a perícia TEM e aceita qualquer grau. A
       escolha fica no rascunho da revisão (barra acima) até ser confirmada;
       aí vira o novo ponto de partida — ver "Graus revisados" em
       progressao.js. Um grau que vale só por um tempo (efeito, transmissão)
       não é o da ficha: a revisão parte do permanente. */
    var REVp = global.RAMAFichaRevisao;
    var permanente = edicao ? R.grauPermanente(o, p.chave) : g;
    var emRevisao = edicao && REVp ? REVp.grau(ctx, p.chave, permanente) : permanente;
    var revisada = !!(o.grausRevisados && o.grausRevisados[p.chave]);
    var celulaGrau = edicao
      ? el("span.ordem-pericia__grau-edicao", {}, [
          el("select.r-selecao.ordem-pericia__seletor", {
            class: emRevisao !== permanente ? "ordem-pericia__seletor--revisao" : "",
            "aria-label": "Grau de " + p.nome + " na ficha",
            dataset: { foco: "grau-" + p.chave },
            onchange: function (ev) { REVp.definirGrau(ctx, p.chave, ev.target.value, permanente, "grau-" + p.chave); },
          }, C.GRAUS.map(function (x) { return el("option", { value: x.chave, selected: x.chave === emRevisao, texto: x.nome }); })),
          revisada ? el("button.r-icone.ordem-pericia__restaurar", {
            type: "button", "aria-label": "Voltar " + p.nome + " ao cálculo das regras", title: "Grau ajustado pela mesa. Voltar ao cálculo das regras",
            dataset: { foco: "grau-rest-" + p.chave },
            onclick: function () { REVp.restaurarGrau(ctx, p.chave); },
          }, [el("span", { "aria-hidden": "true", texto: "↺" })]) : null,
        ])
      : el("span.ordem-pericia__grau.grau--" + g, {
          texto: grau.nome,
          title: fontes.length ? fontes.map(function (f) { return f.fonte + " (" + f.detalhe + ")"; }).join("; ") : "",
        });

    /* ---- extra ---- */
    var celulaExtra = edicao
      ? el("input.r-entrada.ordem-pericia__extra-entrada", {
          type: "text", inputmode: "numeric", maxlength: 4, value: String(ajuste.extra),
          "aria-label": "Bônus extra de " + p.nome,
          dataset: { foco: "extra-" + p.chave },
          onkeydown: function (ev) { if (ev.key === "Enter") { ev.preventDefault(); ev.target.blur(); } },
          onchange: function (ev) {
            var v = validarExtra(ev.target.value);
            if (!v.ok) {
              ev.target.setAttribute("aria-invalid", "true");
              UI.avisoErro(p.nome + ": " + v.mensagem);
              ev.target.value = String(ajuste.extra);
              return;
            }
            R.definirAjusteDePericia(o, p.chave, { extra: v.valor });
            /* Confirmado (Enter ou saída do campo): só agora a linha pode
               mudar de lugar, e o foco vai para onde a pessoa foi — ou
               volta a este campo, no Enter. */
            mudouPericia(ctx, "extra-" + p.chave, true);
          },
        })
      : el("span.ordem-pericia__extra", { class: ajuste.extra ? "" : "ordem-pericia__extra--zero", texto: U.comSinal(ajuste.extra) });

    return el("div.ordem-pericia", {
      role: "row",
      class: (destreinada ? "ordem-pericia--destreinada" : ""),
    }, [
      arrastar
        ? el("span.ordem-pericia__nome.ordem-pericia__nome--alca", { role: "rowheader", title: p.nome }, [
            global.RAMAArrastar.alca({ id: p.chave, rotulo: p.nome }),
            botaoDoNome(p, g),
          ])
        : el("span.ordem-pericia__nome", { role: "rowheader", title: p.nome }, [botaoDoNome(p, g)]),
      el("span.ordem-pericia__celula.ordem-pericia__c-atrib", { role: "cell", "data-rotulo": "Atributo" }, [celulaAtributo]),
      el("span.ordem-pericia__celula.ordem-pericia__c-grau", { role: "cell", "data-rotulo": "Grau" }, [celulaGrau]),
      el("span.ordem-pericia__celula.ordem-pericia__c-treino", { role: "cell", "data-rotulo": "Treino" }, [
        el("span.ordem-pericia__treino.grau--" + g, { texto: U.comSinal(grau.bonus) }),
      ]),
      el("span.ordem-pericia__celula.ordem-pericia__c-extra", { role: "cell", "data-rotulo": "Extra" }, [celulaExtra]),
      el("span.ordem-pericia__celula.ordem-pericia__c-total", { role: "cell", "data-rotulo": "Total" }, [
        el("button.ordem-pericia__bonus", {
          type: "button",
          dataset: { foco: "total-" + p.chave },
          "aria-label": "Total de " + p.nome + ": " + U.comSinal(bonus.total) + (outros ? ", inclui outros modificadores" : "") + ". Ver a composição",
          title: "Ver a composição",
          onclick: function () { abrirComposicao("Bônus de " + p.nome, bonus, composicaoDosDados(o, p.chave)); },
        }, [
          el("span", { texto: U.comSinal(bonus.total) }),
          outros ? el("span.ordem-pericia__outros", { "aria-hidden": "true", texto: "*" }) : null,
        ]),
      ]),
      el("span.ordem-pericia__celula.ordem-pericia__c-rolar", { role: "cell" }, [
        podeRolar
          ? el("button.r-icone.ordem-pericia__rolar", {
              type: "button",
              dataset: { foco: "rolar-" + p.chave },
              "aria-label": "Rolar " + p.nome + ", " + dado + " " + U.comSinal(bonus.total),
              title: "Rolar " + dado + " " + U.comSinal(bonus.total),
              onclick: function () { rolarPericia(ctx, o, p, dado, bonus, atributo); },
            }, [UI.simbolo("dado", 18)])
          : el("span.ordem-pericia__travada", {
              texto: "só treinada",
              title: "Esta perícia exige treinamento para ser usada.",
            }),
      ]),
      el("span.ordem-pericia__celula.ordem-pericia__marcas", { role: "cell" }, [p.carga ? el("span.r-etiqueta", { texto: "carga", title: "Sofre a penalidade de carga." }) : null,
        p.kit ? el("span.r-etiqueta", { texto: "kit", title: "Precisa de um kit." }) : null]),
    ]);
  }

  /* O nome da perícia abre a consulta dos usos dela (só leitura:
     js/ordem/telas/pericia-consulta.js). Pela CHAVE — Profissão com as
     especialidades no nome continua achando o texto. */
  function botaoDoNome(p, grau, prefixo) {
    if (!global.RAMAConsultaPericia) return el("span", { texto: p.nome });
    return el("button.ordem-pericia__consultar", {
      type: "button",
      texto: p.nome,
      "aria-label": p.nome + ": ver a descrição e os usos",
      dataset: { foco: (prefixo || "usos-") + p.chave },
      onclick: function () { global.RAMAConsultaPericia.abrir(p.chave, { nome: p.nome, grau: grau }); },
    });
  }

  /* Recalcula e devolve o foco ao controle que mudou — redesenhar a aba
     recria os elementos, e quem usa teclado não pode perder o lugar.

     O redesenho espera o navegador terminar de mover o foco (Tab): com a
     ordem pelo bônus, a linha editada pode ir para outro lugar, e o foco
     vai para o controle aonde a pessoa estava indo — nunca se perde. */
  function mudouPericia(ctx, foco, preferirOAtivo) {
    setTimeout(function () {
      var ativo = document.activeElement;
      var doAtivo = ativo && ativo !== document.body && ativo.dataset ? (ativo.dataset.foco || "") : "";
      var destino = preferirOAtivo && doAtivo ? doAtivo : (foco || doAtivo);
      aoMudarOrdem(ctx);
      if (!destino) return;
      var alvo = document.querySelector('[data-foco="' + destino + '"]');
      if (alvo) alvo.focus();
    }, 0);
  }

  /* A rolagem de perícia usa o motor central — o mesmo `dependente` da
     ficha universal — e o mesmo mostrador, que sobe para o histórico. */
  function rolarPericia(ctx, o, p, dado, bonus, atributo) {
    /* As rolagens "a cada uso" dos efeitos: um sorteio por teste. */
    bonus = R.rolarConta(bonus);
    /* Arquivos Secretos 5 (v2.48): o que muda o teste ANTES de rolar —
       Treinado nas Telas armado (Intelecto no lugar da Agilidade, 2 PE) e
       Transmissão de Perícia (os valores permanentes do outro ser). */
    var notas5 = [];
    if (global.RAMAFichaArquivo5) {
      var antes5 = global.RAMAFichaArquivo5.antesDoTeste(ctx, o, p, dado, bonus, atributo);
      if (antes5) { dado = antes5.dado; bonus = antes5.bonus; atributo = antes5.atributo; notas5 = antes5.notas || []; }
    }
    /* Arquivos Secretos 7: os DADOS que entram na rolagem (+1d6 de Ser
       Testado, +1d4 do Pé de Coelho) — não são bônus fixo. */
    var mods7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.modificadoresDoTeste(ctx, o, { pericia: p.chave, atributo: atributo }) : [];
    var r = D.dependente({
      expressao: dado,
      sigla: siglaDe(atributo),
      nome: p.nome,
      bonus: bonus.total,
      modificadores: mods7,
    });

    if (!r || !r.ok) { UI.avisoErro("Expressão de dado inválida para " + p.nome + "."); return; }

    /* As parcelas do bônus aparecem abertas no resultado: grau, poder,
       penalidade de carga — em vez de um "+15" sem explicação. */
    r.parcelas = [r.parcelas[0]].concat(bonus.parcelas.map(function (x) { return { rotulo: x.rotulo, valor: x.valor }; }));
    var notas7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.depoisDoTeste(ctx, r, mods7) : [];
    var dados = R.dadosDoTeste(o, p.chave);
    var restr = restricoesDaPericia(ctx, p.chave);
    global.RAMARolagens.mostrar(Object.assign(r, { tipo: "pericia", nome: p.nome }), {
      nome: p.nome,
      notas: notasDosDados(dados).concat(restr, notas5, notas7, global.RAMAFichaIdade ? global.RAMAFichaIdade.notasDoTeste(ctx, o, p, atributo) : []),
      acoes: [acaoDeEmpenho(ctx, o, p, r)].concat(global.RAMASecaoOrigens ? global.RAMASecaoOrigens.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        /* Idade Variada: Gota e Pulmão Ruim pelo atributo usado; Tosse. */
        global.RAMAFichaIdade ? global.RAMAFichaIdade.acoesNoTeste(ctx, o, p, r, atributo) : [],
        global.RAMAFichaArquivo2 ? global.RAMAFichaArquivo2.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo4 ? global.RAMAFichaArquivo4.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        global.RAMAFichaArquivo9 ? global.RAMAFichaArquivo9.acoesNoTeste(ctx, o, p, r, dado, bonus, atributo) : [],
        acoesDoAs11(ctx, o, p, r),
        /* Habilidades características da classe Homebrew (Perito, Eclético…). */
        global.RAMAFichaHabilidadesClasse ? global.RAMAFichaHabilidadesClasse.acoesNoTeste(ctx, o, p, r) : []).filter(Boolean),
    });
  }

  /* Empenho (OPRPG p. 172; SAH p. 31): "quando faz um teste de perícia,
     você pode gastar 1 PE para receber +2 nesse teste". A ficha oferece
     no resultado; usar gasta 1 PE (ou PD) e mostra o MESMO teste com +2
     — sem rolar de novo e sem virar bônus permanente em perícia nenhuma.
     Um uso por resultado. */
  function acaoDeEmpenho(ctx, o, p, r) {
    var tem = E.automaticas(o).some(function (a) { return a.entrada.chave === "empenho"; });
    if (!tem) return null;
    var usado = false;
    return {
      rotulo: "Empenho: +2 (1 " + (R.usaDeterminacao(o) ? "PD" : "PE") + ")",
      aoClicar: function (cartao, botaoUsado) {
        if (usado) return;
        var c = calculo(ctx);
        var qual = c.determinacao ? "pd" : "pe";
        var maximo = qual === "pd" ? c.pd.total : c.pe.total;
        var atual = c.atual[qual];
        var gasto = CD() ? CD().aplicarAcao(qual, "gastar", { cond: o.condicoes, temporarios: o.temporarios, atual: atual, maximo: maximo, valor: 1, pd: c.determinacao }) : null;
        if (!gasto || !gasto.ok) { UI.avisoAtencao((gasto && gasto.motivo) || "Sem " + qual.toUpperCase() + " para o Empenho."); return; }
        usado = true;
        if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
        o.recursos[qual] = gasto.valor;
        ctx.alterou();
        ctx.redesenhar();
        var botao = botaoUsado || (cartao && cartao.querySelector(".rolagem__acao.r-botao"));
        if (botao) botao.disabled = true;
        var novo = Object.assign({}, r, {
          total: r.total + 2,
          parcelas: (r.parcelas || []).concat([{ rotulo: "Empenho", valor: 2 }]),
        });
        global.RAMARolagens.mostrar(novo, {
          nome: p.nome + " · com Empenho",
          notas: ["Mesmo teste, +2 do Empenho. Gastou 1 " + qual.toUpperCase() + " (" + atual + " → " + gasto.valor + ")."],
        });
      },
    };
  }

  /* Uma restrição de condição que fala desta perícia ("não faz testes
     de Percepção para observar") aparece no resultado — como aviso. */
  function restricoesDaPericia(ctx, chave) {
    var c = calculo(ctx);
    if (!c.efeitos) return [];
    var nome = C.pericia(chave) ? U.chaveDeBusca(C.pericia(chave).nome) : "";
    return c.efeitos.restricoes.filter(function (x) { return nome && U.chaveDeBusca(x.texto).indexOf(nome) >= 0; })
      .map(function (x) { return "Atenção: " + x.texto + " (" + x.fonte + ")"; });
  }

  /* =================================================================
     PROGRESSÃO
     ================================================================= */

  var SecaoProgressao = {
    aba: function (ctx) {
      var o = ordemDe(ctx);
      var c = calculo(ctx);
      var est = estadoDe(ctx);

      return el("div.pilha--larga", { class: "pilha" }, [
        painelNivel(ctx, o, c),
        painelVersoesHomebrew(ctx, o),
        global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.painelDeProgressao(ctx) : null,
        /* As decisões de verdade (o que o NEX abriu e falta escolher) logo
           abaixo do NEX que as abre; o planejador vem depois delas. */
        painelPendencias(ctx, o, c, est),
        /* Ramificação (v9.5): o planejador, separado dos avanços reais. Só o dono. */
        global.RAMAFichaRamificacao ? global.RAMAFichaRamificacao.painel(ctx) : null,
        painelImportacao(ctx, o, c, est),
        painelAprendizado(ctx, o, c, est),
        painelExtras(ctx, o, est),
        painelAfinidade(ctx, o, c, est),
        painelEscolhas(ctx, o, c, est),
        painelForaDaProgressao(ctx, o, est),
        painelLegado(ctx, o, est),
        painelDegraus(ctx, o, c),
      ]);
    },

    /* Chamado uma vez depois de abrir a ficha. Se o personagem chegou a
       NEX 50% e ainda não tem afinidade — e ninguém adiou —, a escolha
       abre sozinha. Nunca a cada recálculo, nunca a cada salvamento. */
    verificarAfinidade: function (ctx) {
      var o = ordemDe(ctx);
      var est = estadoDe(ctx);
      if (!est || !est.afinidade.gatilho || est.afinidade.escolhida || est.afinidade.adiada) return false;
      ES.abrirAfinidade({
        ordem: o,
        contexto: contextoDe(ctx),
        aoConfirmar: function () { aoMudarOrdem(ctx); UI.avisoOk("Afinidade registrada."); },
        aoAdiar: function () { aoMudarOrdem(ctx); UI.aviso("Afinidade adiada. Ela fica na aba Progressão até você decidir."); },
        aoFecharSemDecidir: function () {
          if (!o.afinidade) o.afinidade = { elemento: "", nomeOutro: "", adiada: false };
          o.afinidade.adiada = true;
          aoMudarOrdem(ctx);
        },
      });
      return true;
    },
  };

  function painelNivel(ctx, o, c) {
    if (c.fase && c.fase.comum) return painelFaseComum(ctx, o, c);
    if (c.trilho.porPatente) return painelPatente(ctx, o, c);
    var separado = c.trilho.separado;
    var campos = [];

    if (separado) {
      campos.push(UI.campo({
        rotulo: "Nível de experiência", tipo: "numero", valor: String(o.nivel), limite: 2,
        ajuda: "Manda na progressão: PV, PE, Sanidade e habilidades de classe.",
        aoMudar: function (v) {
          var nivel = Math.max(1, Math.min(20, U.inteiro(v, 1)));
          if (recusaAbaixoDoMarco(o, "nivel", nivel)) { ctx.redesenhar(); return; }
          o.nivel = nivel;
          aoMudarOrdem(ctx);
        },
      }));
      campos.push(UI.campo({
        rotulo: "NEX por exposição (%)", tipo: "numero", valor: String(o.nex), limite: 2,
        ajuda: "Mede só a exposição ao Outro Lado. Vale para poderes paranormais e afinidade elemental.",
        aoMudar: function (v) {
          if (recusaAbaixoDoMarco(o, "nex", R.nexValido(v))) { ctx.redesenhar(); return; }
          o.nex = R.nexValido(v);
          aoMudarOrdem(ctx);
        },
      }));
    } else {
      campos.push(UI.campo({
        rotulo: "NEX (%)", tipo: "selecao", valor: String(o.nex),
        opcoes: opcoesDeNex(),
        aoMudar: function (v) {
          if (recusaAbaixoDoMarco(o, "nex", R.nexValido(v))) { ctx.redesenhar(); return; }
          o.nex = R.nexValido(v);
          aoMudarOrdem(ctx);
        },
      }));
    }

    /* Pontos de prestígio só com "Aplicar regras de patente" ligada
       (v5.2.1). Desligada, o campo some inteiro — o valor continua em
       `o.prestigio` e volta como estava ao religar (aba Regras). Não é a
       regra opcional "Evolução por Patentes". */
    if (R.regraDePatente(o)) {
      campos.push(UI.campo({
        rotulo: "Pontos de prestígio", tipo: "numero", valor: String(o.prestigio), limite: 4,
        ajuda: "A patente vem daqui. Perder PP rebaixa.",
        aoMudar: function (v) { o.prestigio = Math.max(0, U.inteiro(v, 0)); aoMudarOrdem(ctx); },
      }));
    }

    return UI.painel(separado ? "Nível e exposição" : "Exposição paranormal", el("div.pilha", {}, [
      separado
        ? el("p.t-mini", {
            texto: "A regra “NEX & Experiência” está ligada: nível e NEX andam separados. " +
                   "O nível manda na progressão; o NEX mede o contato com o Outro Lado.",
          })
        : null,
      el("p.t-mini", { texto: "Baixar o NEX não apaga escolha nenhuma: as das etapas acima ficam guardadas, sem efeito, e voltam a valer se o personagem chegar lá de novo." }),
      el("div.editar-grade", {}, campos),
    ]));
  }

  /* Evolução por Patentes (SAH p. 108-112): a patente é o trilho. Os PP
     promovem sozinhos — várias patentes de uma vez, se for o caso — e a
     patente conquistada fica guardada: perder PP não rebaixa. O NEX
     continua na ficha, só como exposição. Os PP daqui existem mesmo com
     "Aplicar regras de patente" desligada: são eles que promovem; o
     cartão de crédito e equipamento é que depende daquela chave. */
  function painelPatente(ctx, o, c) {
    var pt = R.patenteDeProgressao(o);
    var EP = C.EVOLUCAO_PATENTES;
    var campos = [UI.campo({
      rotulo: "Pontos de prestígio", tipo: "numero", valor: String(o.prestigio), limite: 4,
      ajuda: "Chegar aos PP de uma patente promove. Perder PP não rebaixa (Sobrevivendo ao Horror, p. 109).",
      dataset: { foco: "patente-pp" },
      aoMudar: function (v) {
        o.prestigio = Math.max(0, U.inteiro(v, 0));
        var ganhas = R.registrarPromocao(o);
        aoMudarOrdem(ctx);
        if (ganhas.length) {
          UI.avisoOk("Promovido a " + ganhas.map(function (x) { return x.nome; }).join(", depois a ") + ". As escolhas " + (ganhas.length > 1 ? "dessas patentes" : "da patente") + " estão em Falta decidir.", { duracao: 9000 });
        }
      },
    }), UI.campo({
      rotulo: "NEX por exposição (%)", tipo: "numero", valor: String(o.nex), limite: 2,
      ajuda: "Mede só a exposição ao Outro Lado: poderes paranormais, afinidade elemental e Presença Perturbadora.",
      aoMudar: function (v) {
        if (recusaAbaixoDoMarco(o, "nex", R.nexValido(v))) { ctx.redesenhar(); return; }
        o.nex = R.nexValido(v);
        aoMudarOrdem(ctx);
      },
    })];
    /* Correção da mesa: a única forma de baixar a patente conquistada. */
    if (ctx.emEdicao()) {
      campos.push(UI.campo({
        rotulo: "Patente conquistada (correção da mesa)", tipo: "selecao", valor: String(o.patenteConquistada || 0),
        opcoes: EP.patentes.map(function (x) { return { valor: String(x.indice), rotulo: x.nome + " (" + x.pp + " PP)" }; }),
        ajuda: "Só para corrigir um engano: os PP atuais ainda promovem até a patente que alcançam.",
        aoMudar: function (v) { o.patenteConquistada = Math.max(0, Math.min(4, U.inteiro(v, 0))); aoMudarOrdem(ctx); },
      }));
    }
    var linhas = [
      ["Patente", pt.nome + (pt.abaixoDoMinimo ? " — com " + pt.prestigio + " PP, abaixo dos " + pt.minimo + " da patente; não é rebaixado" : "")],
      ["Limite de PD por turno", String(pt.limitePd) + " (também o nível para pré-requisitos e efeitos de origem e classe)"],
      ["Recuperação", "+" + pt.recuperacao + " PV ao dormir · +" + pt.recuperacao + " PD ao relaxar"],
      ["Próxima patente", pt.proxima ? pt.proxima.nome + " em " + pt.proxima.pp + " PP (faltam " + pt.proxima.faltam + ")" : "nenhuma — agente de elite é a mais alta"],
    ];
    return UI.painel("Patente e exposição", el("div.pilha", {}, [
      el("p.t-mini", { texto: "A regra opcional “Evolução por Patentes” está ligada: a patente é a progressão, e o NEX mede só a exposição (Sobrevivendo ao Horror, p. 108-109)." }),
      el("dl.r-dados", {}, linhas.reduce(function (l, x) { l.push(el("dt", { texto: x[0] })); l.push(el("dd", { texto: x[1] })); return l; }, [])),
      el("div.editar-grade", {}, campos),
      el("p.t-mini", { texto: "Baixar os PP ou a patente não apaga escolha nenhuma: as das patentes acima ficam guardadas, sem efeito, e voltam a valer." }),
    ]));
  }

  /* Evolução por Patentes: "ao usar uma ação para dormir ou relaxar, o
     personagem recupera 1 PV ou 1 PD por patente atingida" (SAH p. 109)
     — a coluna de recuperação, não o limite de PD. Só numa cena de
     interlúdio; a mesa decide se a ação foi feita. */
  function botoesDeRecuperacao(ctx, o, cond) {
    if (!R.porPatente(o)) return null;
    var pt = R.patenteDeProgressao(o);
    var noInterludio = !!(cond && cond.cena && cond.cena.interludio);
    function recuperar(qual, rotulo) {
      var c = calculo(ctx);
      var maximo = qual === "pv" ? c.pv.total : c.pd.total;
      var atual = c.atual[qual];
      var r = CD().aplicarAcao(qual, qual === "pv" ? "cura" : "recuperar", { cond: o.condicoes, temporarios: o.temporarios, atual: atual, maximo: maximo, valor: pt.recuperacao, pd: qual === "pd" });
      if (!r || !r.ok) { UI.avisoAtencao((r && r.motivo) || "Não deu para recuperar."); return; }
      if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
      o.recursos[qual] = r.valor;
      aoMudarOrdem(ctx);
      UI.avisoOk(rotulo + ": " + qual.toUpperCase() + " " + atual + " → " + r.valor + " (recuperação de " + pt.nome + ").");
    }
    return el("div.pilha--curta", { class: "pilha" }, [
      el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Dormir (+" + pt.recuperacao + " PV)", disabled: !noInterludio,
          title: noInterludio ? "" : "Só numa cena de interlúdio.", dataset: { foco: "patente-dormir" }, onclick: function () { recuperar("pv", "Dormir"); } }),
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Relaxar (+" + pt.recuperacao + " PD)", disabled: !noInterludio,
          title: noInterludio ? "" : "Só numa cena de interlúdio.", dataset: { foco: "patente-relaxar" }, onclick: function () { recuperar("pd", "Relaxar"); } }),
      ]),
      el("p.t-mini", { texto: "Evolução por Patentes: dormir e relaxar recuperam " + pt.recuperacao + " pela patente (" + pt.nome + "), não pelo limite de PD (Sobrevivendo ao Horror, p. 109)." }),
    ]);
  }

  /* Mundano e Sobrevivente: NEX 0% fixo (nível 0 com NEX & Experiência),
     o estágio do Sobrevivente e a porta para virar agente. */
  function painelFaseComum(ctx, o, c) {
    var fase = c.fase;
    var separado = c.trilho.separado;
    var partes = [];
    if (fase.perfil === "sobrevivente") {
      partes.push(el("p.t-mini", {
        texto: "O Sobrevivente fica em " + (separado ? "nível 0" : "NEX 0%") + " e evolui em estágios, de 1 a 5 — normalmente um por missão " +
               "concluída. Subir de estágio não dá NEX. Os ganhos de cada estágio são fixos (Sobrevivendo ao Horror, p. 30-31).",
      }));
      partes.push(el("div.ordem-estagio", {}, [
        el("span.t-secao", { texto: "Estágio" }),
        UI.passo({
          valor: fase.estagio, minimo: 1, maximo: C.ESTAGIO_MAXIMO, rotulo: "Estágio do sobrevivente",
          aoMudar: function (v) {
            if (recusaAbaixoDoMarco(o, "estagio", R.estagioValido(v))) { ctx.redesenhar(); return; }
            o.estagio = R.estagioValido(v);
            aoMudarOrdem(ctx);
          },
        }),
      ]));
      partes.push(el("p.t-mini", {
        texto: "Baixar o estágio não apaga escolha nenhuma: as dos estágios acima ficam guardadas, sem efeito, e voltam se o estágio voltar.",
      }));
    } else {
      partes.push(el("p.t-mini", {
        texto: "O Mundano é uma pessoa comum, de " + (separado ? "nível 0" : "NEX 0%") + " (Ordem Paranormal RPG, p. 171). Ele não evolui como " +
               "mundano: ao atingir NEX 5%, escolhe uma classe e treina com um agente experiente.",
      }));
    }
    if (separado) {
      partes.push(el("div.editar-grade", {}, [UI.campo({
        rotulo: "NEX por exposição (%)", tipo: "numero", valor: String(o.nex), limite: 2,
        ajuda: "Com NEX & Experiência, a exposição anda sozinha: contato com o paranormal e rituais aprendidos. O nível continua 0.",
        aoMudar: function (v) { if (recusaAbaixoDoMarco(o, "nex", R.nexValido(v))) { ctx.redesenhar(); return; } o.nex = R.nexValido(v); aoMudarOrdem(ctx); },
      })]));
    }
    if (OP.ligada(o, "evolucaoPatentes")) {
      partes.push(el("p.t-mini.t-aviso", { texto: "“Evolução por Patentes” está ligada, mas " + C.classe(o.classe).nome + " não usa patente: " + (fase.perfil === "sobrevivente" ? "os estágios continuam valendo." : "o NEX continua 0%.") }));
    }
    var t = C.TRANSICOES[fase.perfil];
    partes.push(el("div.faixa", {}, [
      el("button.r-botao", {
        type: "button",
        texto: fase.perfil === "sobrevivente" ? "Treinamento Especial — virar agente" : "Atingir NEX 5% — virar agente",
        dataset: { foco: "virar-agente" },
        onclick: function () { abrirTransicao(ctx); },
      }),
    ]));
    partes.push(el("p.t-mini", {
      texto: fase.perfil === "sobrevivente"
        ? "Não é decisão de quem joga: depende da história — a Ordem acolher e treinar o personagem. A transição toma o lugar da próxima subida de estágio (" + (t ? "Sobrevivendo ao Horror, p. " + t.pagina : "") + ")."
        : "Depende do treinamento com um agente de NEX 20% ou mais, pelo tempo que o mestre decidir (" + (t ? "Ordem Paranormal RPG, p. " + t.pagina : "") + ").",
    }));
    return UI.painel(fase.perfil === "sobrevivente" ? "Estágio e treinamento" : "NEX 0% e treinamento", el("div.pilha", {}, partes));
  }

  /* =================================================================
     VIRAR AGENTE
     -----------------------------------------------------------------
     Uma janela: a classe, o resumo do que muda — ganhos, recursos, o
     que fica e o que vai faltar decidir — e a confirmação. Cancelar não
     aplica nada. O id da operação nasce ao abrir: confirmar duas vezes
     (clique duplo, outra aba com a mesma ficha) aplica uma vez.
     ================================================================= */

  function abrirTransicao(ctx) {
    var o = ordemDe(ctx);
    var fase = R.faseDe(o);
    if (!fase.comum) { UI.avisoAtencao("Esta ficha já é de agente."); return; }
    var idOperacao = "tr-" + U.uuid();
    var escolhida = "";
    var corpo = el("div.pilha.transicao");
    var gravando = false;

    var m = UI.modal({
      titulo: C.TRANSICOES[fase.perfil].titulo,
      largo: true,
      conteudo: [corpo],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Confirmar a transição", classe: "r-botao--principal", aoClicar: confirmar },
      ],
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    /* v9.23: as Classes Homebrew — as já registradas e as da biblioteca
       (as suas e as públicas), uma vez cada. */
    var HO = global.RAMAOrdemHomebrew, bibliotecaHb = HO ? null : { classes: [] };
    if (HO) HO.carregarBiblioteca().then(function (b) { bibliotecaHb = b || { classes: [] }; pintar(); }, function () { bibliotecaHb = { classes: [] }; pintar(); });
    function classesHb() {
      var vistas = {}, lista = [];
      (C.classesHomebrew ? C.classesHomebrew() : []).concat((bibliotecaHb && bibliotecaHb.classes) || []).forEach(function (d) {
        if (!d || !d.chave || vistas[d.chave]) return;
        vistas[d.chave] = true; lista.push(d);
      });
      return lista;
    }

    function pintar() {
      var partes = [el("p", {
        texto: fase.perfil === "sobrevivente"
          ? "Acolhido e treinado pela Ordem, o sobrevivente vira um personagem de NEX 5% da classe escolhida, no lugar da próxima subida de estágio, e mantém tudo o que já tinha (Sobrevivendo ao Horror, p. 32)."
          : "Depois do treinamento, o mundano recebe 1 ponto de atributo (sem passar de 3) e o que a classe escolhida dá (Ordem Paranormal RPG, p. 172).",
      })];
      var cartao = function (cl) {
        var hb = !!cl.homebrew;
        var disp = hb && HO ? HO.disponivelNoTrilho(cl, R.trilho(o)) : { ok: true };
        var g = C.TRANSICOES[fase.perfil].classes[cl.chave] || C.ganhosDeTransicao(cl, fase.perfil);
        var ganhos = [];
        if (g.pv) ganhos.push("+" + g.pv + " PV");
        if (g.pe) ganhos.push("+" + g.pe + " PE");
        if (g.san) ganhos.push("+" + g.san + " SAN");
        return el("button.criacao-opcao", {
          type: "button", "aria-pressed": String(escolhida === cl.chave),
          class: escolhida === cl.chave ? "criacao-opcao--escolhida" : "",
          dataset: { foco: "transicao-" + cl.chave },
          disabled: !disp.ok || null,
          onclick: function () {
            if (!disp.ok) return;
            /* A Classe Homebrew entra no catálogo ao ser escolhida (como na
               criação); a cópia vai para a ficha ao confirmar. */
            if (hb) C.registrarClasseHomebrew(cl);
            escolhida = cl.chave; pintar();
          },
        }, [
          el("span.criacao-opcao__nome", { texto: cl.nome + (hb ? " (Homebrew)" : "") }),
          el("span.criacao-opcao__meta", { texto: ganhos.join(" · ") || "sem ganho de recursos" }),
          el("span.criacao-opcao__texto", { texto: "Proficiências: " + (g.proficiencias.join(", ") || "nenhuma") + ". Habilidades: " + (g.habilidades.join(", ") || "nenhuma") + "." }),
          !disp.ok ? el("span.criacao-opcao__texto.t-aviso", { texto: disp.motivo }) : null,
        ]);
      };
      /* As Homebrew numa seção própria, como na criação. */
      var doHomebrew = classesHb();
      partes.push(el("div.criacao-lista.transicao__classes", {}, C.classesDeAgente().map(cartao)));
      if (doHomebrew.length) {
        partes.push(el("h4.t-secao", { texto: "Classes Homebrew" }));
        partes.push(el("div.criacao-lista.transicao__classes", {}, doHomebrew.map(cartao)));
      }
      if (bibliotecaHb === null) partes.push(UI.carregando("Consultando as Classes Homebrew", { forma: "lista", plana: true, retrato: false, linhas: 1, tamanho: "curto", legado: function () { return el("p.t-mini", { texto: "Consultando as Classes Homebrew…" }); } }));
      if (escolhida) partes.push(resumoDoPlano(E.planoDeTransicao(o, escolhida, contextoDe(ctx))));
      U.trocar(corpo, partes);
      botao.disabled = !escolhida;
    }

    function resumoDoPlano(pl) {
      if (!pl.ok) return el("p.t-erro", { texto: pl.motivo });
      var nomes = { pv: "Pontos de vida", pe: "Pontos de esforço", san: "Sanidade", pd: "Pontos de determinação" };
      var linhas = Object.keys(pl.recursos).map(function (q) {
        var r = pl.recursos[q];
        return el("li", { texto: nomes[q] + ": máximo " + r.maximoAntes + " → " + r.maximoDepois + "; atual " + r.atual + " (não muda)" });
      });
      return el("div.pilha--curta.transicao__resumo", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Depois: " + pl.rotuloDepois }),
        el("ul.bib-lista-textos", {}, linhas),
        pl.atributo ? el("p.t-mini", { texto: "+" + pl.atributo.pontos + " ponto de atributo, sem passar de " + pl.atributo.maximo + " — a escolher em “Falta decidir”." }) : null,
        pl.substituicoes.length ? el("p.t-mini", { texto: "Substituições: " + pl.substituicoes.join(" ") }) : null,
        pl.pendencias.length ? el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-secao", { texto: "Vai faltar decidir (" + pl.pendencias.length + ")" }),
          el("ul.bib-lista-textos", {}, pl.pendencias.map(function (p) { return el("li.t-mini", { texto: p.rotulo + " — " + p.rotuloEtapa }); })),
        ]) : null,
        el("ul.bib-lista-textos.transicao__avisos", {}, pl.avisos.map(function (a) { return el("li.t-mini", { texto: a }); })),
        el("p.criacao-fonte", { texto: pl.referencia }),
      ]);
    }

    function confirmar(fechar) {
      if (gravando || !escolhida) return;
      gravando = true;
      var r = E.transicionar(o, escolhida, { id: idOperacao, contexto: contextoDe(ctx) });
      gravando = false;
      if (!r.ok) { UI.avisoErro(r.motivo); return; }
      /* v9.23: a ficha guarda a cópia da Classe Homebrew escolhida. */
      if (HO && /^hbc-/.test(escolhida)) HO.embutir(o, escolhida);
      /* O nome da classe que a ficha mostra no topo acompanha. */
      var cl = C.classe(o.classe);
      if (cl) ctx.ficha.classe = cl.nome;
      fechar();
      aoMudarOrdem(ctx);
      UI.avisoOk(r.repetida ? "A transição já estava registrada." : "Agora " + R.rotuloDeProgressao(o) + ". O que falta decidir está na Progressão.");
      if (ctx.irParaAba) ctx.irParaAba("progressao");
    }

    pintar();
    return m;
  }

  function opcoesDeNex() {
    var lista = [];
    for (var n = C.REGRAS.nexMinimo; n <= 95; n += C.REGRAS.passoNex) {
      lista.push({ valor: String(n), rotulo: n + "%" });
    }
    lista.push({ valor: "99", rotulo: "99%" });
    return lista;
  }

  function resolver(ctx, p) {
    var o = ordemDe(ctx);
    ES.abrir({
      ordem: o,
      contexto: contextoDe(ctx),
      rituais: rituaisDe(ctx),
      ctx: ctx,
      vagaId: p.id,
      aoRegistrar: function () { aoMudarOrdem(ctx); UI.avisoOk("Escolha registrada."); },
      aoConfirmar: function () { aoMudarOrdem(ctx); UI.avisoOk("Afinidade registrada."); },
      /* A janela de rituais fica aberta enquanto a pessoa escolhe: cada
         ritual preso já é uma mudança gravada, e um aviso por clique
         seria barulho. */
      aoMudarRituais: function () { aoMudarOrdem(ctx); },
      aoAdiar: function () { aoMudarOrdem(ctx); },
    });
  }

  /* =================================================================
     FICHA IMPORTADA (v2.34)
     -----------------------------------------------------------------
     O marco: abaixo dele as etapas não têm histórico (as escolhas foram
     feitas fora do R.A.M.A.) e não pedem decisão; acima, a progressão
     segue normal. Baixar NEX, nível ou estágio para baixo do marco é
     recusado com o motivo — a ficha não teria como recompor as etapas.
     ================================================================= */
  function rotuloDoMarco(m) {
    if (m.modo === "nivel") return "nível " + m.nivel + " (exposição " + m.nex + "%)";
    if (m.modo === "estagio") return m.estagio + "º estágio";
    return "NEX " + m.nex + "%";
  }

  function recusaAbaixoDoMarco(o, campo, valor) {
    var m = R.minimoDoMarco ? R.minimoDoMarco(o) : null;
    if (!m) return false;
    var minimo = campo === "nivel" ? m.nivel : (campo === "estagio" ? m.estagio : m.nex);
    if (typeof minimo !== "number" || valor >= minimo) return false;
    var nome = campo === "nivel" ? "o nível" : (campo === "estagio" ? "o estágio" : "o NEX");
    UI.avisoAtencao("Esta ficha foi importada em " + rotuloDoMarco(m) + ". Abaixo desse marco não há histórico para recompor as etapas, então " +
      nome + " não desce além de " + (campo === "nex" ? minimo + "%" : minimo) + ". Acima dele a progressão segue normal.");
    return true;
  }

  var REPRESENTACAO_IMPORTADA = {
    importada: "etapa desconhecida, efeito aplicado", regras: "já vem das regras", item: "concedido por item (sem efeito fora dele)", texto: "só texto",
    progressao: "escolha de uma etapa reconstruída", extra: "aquisição extra", parte: "parte de outra aquisição",
  };

  var SITUACAO_DO_HISTORICO = {
    reconstruida: "Reconstruída", invalida: "Não vale (veja o motivo)", incompleta: "Incompleta",
    vazia: "Não preenchida (pendência normal)", desconhecida: "Etapa desconhecida",
  };

  /* v9.16: reconstruir uma etapa do retrato pela janela de escolha de
     sempre. O valor final não muda: a base devolve o que a escolha dá. */
  function reconstruirEtapa(ctx, h) {
    var o = ordemDe(ctx);
    ES.abrir({
      ordem: o, contexto: contextoDe(ctx), rituais: rituaisDe(ctx), ctx: ctx, vagaId: h.id, reconstruir: true,
      aoRegistrar: function () { aoMudarOrdem(ctx); UI.avisoOk("Etapa reconstruída: " + h.rotuloEtapa + " · " + h.rotulo + "."); },
      aoMudarRituais: function () { aoMudarOrdem(ctx); },
      aoConfirmar: function () { aoMudarOrdem(ctx); },
    });
  }

  function linhaDoHistorico(ctx, o, h) {
    var pode = ctx.podeEditar && ctx.podeEditar();
    var botoes = [];
    if (pode && h.situacao === "desconhecida") {
      botoes.push(el("button.r-botao.r-botao--mini", { type: "button", texto: "Reconstruir", "aria-label": "Reconstruir " + h.rotuloEtapa + ", " + h.rotulo, onclick: function () { reconstruirEtapa(ctx, h); } }));
      botoes.push(el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Não preenchida", "aria-label": h.rotuloEtapa + ", " + h.rotulo + ": não preenchida",
        onclick: function () { E.marcarVaga(o, h.id, "vazia", contextoDe(ctx)); aoMudarOrdem(ctx); } }));
    } else if (pode && h.situacao === "vazia") {
      botoes.push(el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Voltar a desconhecida", onclick: function () { E.marcarVaga(o, h.id, "desconhecida", contextoDe(ctx)); aoMudarOrdem(ctx); } }));
    } else if (pode && h.registro) {
      botoes.push(el("button.r-botao.r-botao--mini", { type: "button", texto: "Trocar", "aria-label": "Trocar a escolha de " + h.rotuloEtapa, onclick: function () { reconstruirEtapa(ctx, h); } }));
      botoes.push(el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Desfazer", "aria-label": "Desfazer a reconstrução de " + h.rotuloEtapa,
        onclick: function () {
          UI.confirmar({ titulo: "Desfazer a reconstrução?", texto: h.rotuloEtapa + " · " + h.rotulo + " volta a ser etapa desconhecida. A base de criação recebe de volta o que esta escolha dava; o valor final continua o mesmo.", rotuloConfirmar: "Desfazer" })
            .then(function (ok) { if (ok) { E.desfazerReconstrucao(o, h.id, contextoDe(ctx)); aoMudarOrdem(ctx); } });
        } }));
    }
    var motivos = h.avaliacao ? (h.avaliacao.motivos || []).concat((h.avaliacao.faltam || []).map(function (f) { return "Falta: " + f; })) : [];
    return el("li.ordem-historico", { dataset: { situacao: h.situacao } }, [
      el("span.ordem-historico__etapa", { texto: h.rotuloEtapa + " · " + h.rotulo }),
      el("span.ordem-historico__oque", { texto: h.descricao || "" }),
      el("span.etiqueta" + (h.situacao === "reconstruida" ? ".etiqueta--calculo" : (h.situacao === "invalida" || h.situacao === "incompleta" ? ".etiqueta--parcial" : "")), { texto: SITUACAO_DO_HISTORICO[h.situacao] || h.situacao }),
      motivos.length ? el("span.t-mini.t-aviso.ordem-historico__motivo", { texto: motivos.join(" ") }) : null,
      botoes.length ? el("span.faixa.ordem-historico__acoes", {}, botoes) : null,
    ]);
  }

  /* Aquisições extras (v9.16): fora das vagas normais, com a etapa (se
     conhecida), a procedência e a situação — valendo, suspensa pela
     dependência, sem requisito ou mantida por exceção. */
  function painelExtras(ctx, o, est) {
    var lista = (est && est.extras) || [];
    var pode = ctx.podeEditar && ctx.podeEditar();
    if (!lista.length && !pode) return null;
    if (!C.classe(o.classe)) return null;
    function abrirX(ref) {
      ES.abrirExtra({ ordem: o, contexto: contextoDe(ctx), rituais: rituaisDe(ctx), ctx: ctx, ref: ref || "",
        aoGravar: function (x) { aoMudarOrdem(ctx); UI.avisoOk("Aquisição extra registrada: " + x.nome + "."); } });
    }
    var linhas = lista.map(function (x) {
      var sit = x.vale ? (x.mantidaPorExcecao ? "Vale por exceção da mesa" : "Vale") : (x.suspenso ? "Suspensa" : (!x.completo ? "Incompleta" : "Não vale"));
      var det = [];
      if (x.extra.procedencia) det.push(x.extra.procedencia);
      if (x.dependencia) det.push(x.dependencia);
      if (x.mantidaPorExcecao && x.extra.excecao) det.push("Exceção: " + x.extra.excecao.motivo);
      var problemas = (x.motivos || []).concat((x.faltam || []).map(function (f) { return "Falta: " + f; }));
      return el("li.ordem-historico", { dataset: { situacao: x.vale ? "reconstruida" : "invalida" } }, [
        el("span.ordem-historico__etapa", { texto: x.nome }),
        el("span.ordem-historico__oque", { texto: x.rotuloEtapa + (det.length ? " · " + det.join(" · ") : "") }),
        el("span.etiqueta" + (x.vale ? ".etiqueta--calculo" : ".etiqueta--parcial"), { texto: sit }),
        !x.vale && problemas.length ? el("span.t-mini.t-aviso.ordem-historico__motivo", { texto: problemas.join(" ") + (x.suspenso ? "" : " Um extra não vale só por ser extra: corrija ou registre a exceção com o motivo.") }) : null,
        pode ? el("span.faixa.ordem-historico__acoes", {}, [
          el("button.r-botao.r-botao--mini", { type: "button", texto: "Editar", "aria-label": "Editar " + x.nome, onclick: function () { abrirX(x.ref); } }),
          el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Remover", "aria-label": "Remover " + x.nome, onclick: function () {
            UI.confirmar({ titulo: "Remover a aquisição extra?", texto: x.nome + " sai da ficha, com o que ela dava. Se veio da importação, volta a ser um poder importado de etapa desconhecida.",
              detalhe: avisoDeAprimoramentos(est, est.adquiridos.filter(function (a) { return a.extra === x.ref; }).map(function (a) { return a.id; })), rotuloConfirmar: "Remover", perigo: true })
              .then(function (ok) { if (ok) { E.removerExtra(o, x.ref); aoMudarOrdem(ctx); } });
          } }),
        ]) : null,
      ]);
    });
    return UI.painel("Aquisições extras" + (lista.length ? " (" + lista.length + ")" : ""), el("div.pilha", {}, [
      el("p.t-mini", { texto: "Benefícios fora das vagas normais: recompensas da campanha, treinamento especial, concessões do mestre, efeitos permanentes e poderes de item. Não ocupam vaga; os requisitos são conferidos na etapa informada. Não confundir com o suplemento Extras (conteúdo avulso de Ordem), que é uma fonte de poderes e origens." }),
      lista.length ? el("ul.ordem-historicos", {}, linhas) : null,
      pode ? el("div.faixa", {}, [el("button.r-botao.r-botao--mini", { type: "button", texto: "Adicionar aquisição extra", onclick: function () { abrirX(""); } })]) : null,
    ]));
  }

  function painelImportacao(ctx, o, c, est) {
    var imp = o.importacao;
    if (!imp || !imp.marco) return null;
    var fonte = imp.fonte || {};
    var quando = fonte.lidoEm ? new Date(fonte.lidoEm) : null;
    var historico = (est && est.historicoImportado) || [];
    var deLado = (est && est.importadasDeLado) || [];
    var completa = !!(imp.reconstrucao && E.reconstrucaoCompleta && E.reconstrucaoCompleta(o, contextoDe(ctx)));
    var partes = [
      el("p.t-mini", {
        texto: "Importada " + (imp.sistema === "cris" ? "do CRIS" : "") + (quando && !isNaN(quando) ? " em " + quando.toLocaleDateString("pt-BR") : "") +
               ", no marco " + rotuloDoMarco(imp.marco) + ". " + (completa
                 ? "A progressão foi reconstruída por inteiro: a ficha funciona como uma criada no R.A.M.A., e o marco fica só como procedência."
                 : "As etapas até o marco que ninguém reconstruiu aparecem como etapa desconhecida e não pedem escolha. Reconstruir uma etapa registra a escolha de verdade: a base de criação devolve o que ela dá, e o valor final não muda.") +
               " Acima do marco, a progressão segue normal. A importação é pontual: nada sincroniza com a origem.",
      }),
    ];
    var etapasH = E.etapasDoHistorico ? E.etapasDoHistorico(o, contextoDe(ctx)) : [];
    if (etapasH.length) {
      var abertas = etapasH.filter(function (h) { return h.situacao === "desconhecida"; }).length;
      partes.push(el("details.ordem-detalhes", { open: historico.length && abertas < etapasH.length ? true : null }, [
        el("summary", { texto: "Etapas do histórico importado (" + etapasH.length + (abertas ? ", " + abertas + " desconhecida" + (abertas === 1 ? "" : "s") : "") + ")" }),
        el("ul.ordem-historicos", {}, etapasH.map(function (h) { return linhaDoHistorico(ctx, o, h); })),
      ]));
    }
    var aq = imp.aquisicoes || [];
    if (aq.length) {
      partes.push(el("details.ordem-detalhes", {}, [
        el("summary", { texto: "Poderes e habilidades importados (" + aq.length + ")" }),
        el("ul.pilha.pilha--curta", {}, aq.map(function (a) {
          var posto = deLado.some(function (x) { return x.aquisicao && x.aquisicao.ref === a.ref; });
          return el("li.t-mini", { texto: (a.nome || a.nomeOriginal || "?") + " — " + (posto ? "já vem das regras da ficha" : (REPRESENTACAO_IMPORTADA[a.representacao] || a.representacao)) +
            (a.procedencia ? " · procedência: " + a.procedencia : "") });
        })),
      ]));
    }
    if ((imp.criticos || []).length) {
      partes.push(el("p.t-mini", { texto: "Críticos: " + imp.criticos.map(function (x) { return x.item + " (R.A.M.A. " + x.rama + "; na origem " + x.origem + ")"; }).join("; ") + "." }));
    }
    return UI.painel("Ficha importada", el("div.pilha", {}, partes));
  }

  /* As escolhas em aberto, cada uma com o botão que abre a escolha certa.
     Resolver não exige o modo edição: decidir um poder é jogar, não
     mexer na estrutura da ficha. */
  function painelPendencias(ctx, o, c, est) {
    if (!est) return null;
    var lista = est.pendencias;

    if (!C.classe(o.classe)) {
      return UI.painel("Escolhas pendentes", el("p.t-mini", { texto: "Escolha uma classe para ver a progressão." }));
    }

    if (!lista.length) {
      return UI.painel("Escolhas pendentes",
        el("p.t-mini", { texto: "Nenhuma. Tudo o que " + c.trilho.rotulo + " abre já foi decidido." }));
    }

    return UI.painel("Escolhas pendentes (" + lista.length + ")", el("div.pilha", {}, [
      el("p.t-mini", {
        texto: "O R.A.M.A. não decide isto por você. Cada item abre a escolha certa, mostra só as opções que cabem e explica as que não cabem.",
      }),
      el("div.pilha--curta", { class: "pilha" }, lista.map(function (p) {
        return ES.cartaoDePendencia(p, function () { resolver(ctx, p); });
      })),
    ]));
  }

  /* O aprendizado de rituais, reunido: de onde cada concessão vem, o
     que ela dá, o que já foi escolhido e o que falta. As pendências
     continuam aparecendo acima, junto das outras — este painel é o
     lugar de VER a progressão inteira, inclusive o que já foi
     resolvido. */
  function painelAprendizado(ctx, o, c, est) {
    if (!est || !est.rituais) return null;
    var a = est.rituais;
    var foraDaProgressao = a.aprendizados.filter(function (x) { return (x.origem === "poder" || x.registroDeRitual) && !x.substituidoEm; });
    if (!a.concessoes.length && !foraDaProgressao.length && !a.registros.length && !a.avisos.length) return null;
    var abertas = a.concessoes.filter(function (x) { return !x.completa; });

    var linhas = a.concessoes.map(function (x) {
      return el("div.ordem-pendencia", { dataset: { situacao: x.completa ? "ok" : "aberta" } }, [
        el("span.ordem-pendencia__nex", { texto: x.rotuloEtapa }),
        el("div.ordem-pendencia__corpo", {}, [
          el("span.ordem-pendencia__rotulo", { texto: x.rotulo }),
          el("span.escolha-marcas", {}, [
            el("span.etiqueta", { texto: x.origem === "trilha" ? "Trilha" : "Classe" }),
            el("span.etiqueta", { texto: x.nomePoder }),
            x.fixo ? el("span.etiqueta", { texto: "automática" }) : null,
            x.destino === "grimorio" ? el("span.etiqueta.etiqueta--parcial", { texto: "grimório" }) : null,
            x.opcional ? el("span.etiqueta", { texto: "opcional" }) : null,
          ]),
          el("span.t-mini", {
            texto: "Escolhidos: " + x.escolhidos.length + " de " + x.quantidade +
                   (x.escolhidos.length ? " — " + x.escolhidos.map(function (i) { return i.nome || "(sem nome)"; }).join(", ") : "") + ".",
          }),
          x.escolhidos.some(function (i) { return i.excecao; })
            ? el("span.t-mini.t-aviso", { texto: "Há ritual mantido pela mesa fora da regra desta concessão." })
            : null,
        ]),
        el("button.r-botao.r-botao--mini", {
          type: "button",
          class: x.completa ? "" : "r-botao--principal",
          texto: x.completa ? "Revisar" : (x.fixo ? "Trazer ritual" : "Escolher rituais"),
          "aria-label": (x.completa ? "Revisar " : "Escolher rituais de ") + x.rotulo + ", " + x.rotuloEtapa,
          onclick: function () { resolver(ctx, { id: x.id }); },
        }),
      ]);
    });

    var limite = a.limite;
    /* Os avisos das regras ligadas saem do motor, os mesmos da aba
       Rituais: Patentes (não calculadas), aprendizado em campo e lento,
       e o NEX que sobe ao aprender com NEX & Experiência (SAH p.99). */
    var avisos = a.avisos.slice();
    if (limite.excedido) {
      avisos.push("Aprender Ritual foi escolhido " + limite.usados + " vezes, e o limite é o Intelecto (" + limite.total + "). " +
        "Nada foi apagado: reveja as escolhas na lista acima ou combine a exceção com a mesa.");
    }

    return UI.painel("Aprendizado de rituais" + (abertas.length ? " (" + abertas.length + " em aberto)" : ""),
      el("div.pilha--curta", { class: "pilha" }, [
        el("p.t-mini", {
          texto: "Os rituais que a classe e a trilha concedem. Cada botão abre a biblioteca presa àquela concessão: " +
                 "o que não cabe nela aparece com o motivo, e escolher menos agora é permitido.",
        }),
        el("p.t-mini", {
          texto: "Limite de rituais conhecidos (Intelecto): " + limite.usados + " de " + limite.total +
                 " — só Aprender Ritual conta nele (Ordem Paranormal RPG, p. 119).",
        }),
      ].concat(avisos.map(function (x) { return el("p.t-mini.t-aviso", { texto: x }); }))
       .concat([el("div.pilha--curta", { class: "pilha" }, linhas)])
       /* O que foi aprendido FORA das concessões: Aprender Ritual, estudo
          em campo e concessão da mesa — cada um com a própria origem. */
       .concat(foraDaProgressao.length ? [
         el("h4.t-rotulo", { texto: "Aprendidos por outras aquisições" }),
         el("ul.bib-lista-textos", {}, foraDaProgressao.map(function (x) {
           return el("li.t-mini", { texto: (x.nome || "(sem nome)") + " — " + x.nomePoder + ", " + x.rotuloEtapa +
             (x.contaNoLimite ? " · conta no limite" : "") + (x.origem === "mesa" ? " · exceção da mesa" : "") });
         })),
       ] : [])));
  }

  function painelAfinidade(ctx, o, c, est) {
    if (!est || !est.afinidade.gatilho) return null;
    var af = est.afinidade;

    var linhas = [
      el("p", { texto: textoAfinidade(af) }),
      el("p.t-mini", {
        texto: c.trilho.separado
          ? "Com NEX & Experiência, a afinidade olha o NEX de exposição, não o nível (Sobrevivendo ao Horror, p. 98)."
          : "A conexão acontece em NEX 50%. A afinidade — e os benefícios dela — vêm na primeira vez que o personagem transcende a partir daí (Ordem Paranormal RPG, p. 110 e 114).",
      }),
    ];
    if (!af.homebrew && af.escolhida) {
      var levados = est.adquiridos.filter(function (a) { return a.valido !== false && a.comAfinidade; }).map(function (a) { return a.nome; });
      linhas.push(el("p.t-mini", {
        texto: !af.automatica
          ? "Regra Afinidade pela segunda escolha ligada: um poder deste elemento recebe a versão com afinidade ao ser escolhido de novo. Num poder que se repete, a escolha diz se é mais uma aquisição ou qual delas desenvolve."
          : af.ativa
            ? "Os poderes deste elemento ficam sozinhos na versão com afinidade" + (levados.length ? ": " + levados.join(", ") + "." : ".")
            : "Quando a afinidade se desenvolver, os poderes deste elemento passam sozinhos para a versão com afinidade.",
      }));
    }
    if (af.homebrew) linhas.push(el("p.t-mini", { texto: "Elemento Homebrew: nenhum efeito mecânico é aplicado automaticamente." }));
    if (af.conflito) linhas.push(el("p.t-mini.t-aviso", { texto: af.conflito }));

    if (af.escolhida && ctx.emEdicao()) {
      linhas.push(el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Revisar afinidade",
        onclick: function () {
          ES.abrirAfinidade({
            ordem: o, contexto: contextoDe(ctx),
            aoConfirmar: function () { aoMudarOrdem(ctx); UI.avisoOk("Afinidade atualizada."); },
          });
        },
      }));
    } else if (af.escolhida) {
      linhas.push(el("p.t-mini", { texto: "Para revisar, entre no modo edição." }));
    }

    return UI.painel("Afinidade elemental", el("div.pilha--curta", { class: "pilha" }, linhas));
  }

  /* As escolhas feitas, na ordem das etapas. No modo edição, cada uma
     pode ser revisada; as que perderam requisito mostram o motivo e
     deixam a mesa manter mesmo assim. */
  function painelEscolhas(ctx, o, c, est) {
    if (!est) return null;
    var vagas = est.vagas;
    var registros = (o.escolhas || []).filter(function (r) {
      var a = est.avaliacoes[r.id];
      return a && a.vaga;
    }).sort(function (a, b) {
      return est.avaliacoes[a.id].vaga.ordem - est.avaliacoes[b.id].vaga.ordem;
    });

    var trilha = C.trilha(o.trilha);
    var vagaTrilha = vagas.filter(function (v) { return v.tipo === "trilha"; })[0];

    var itens = [];

    /* As perícias da criação são a primeira etapa, antes de qualquer marco. */
    var REV = global.RAMAFichaRevisao;
    if (REV && o.classe) {
      itens.push({ ordem: -1, elemento: linhaDeEscolha({
        etapa: "Criação",
        rotulo: "Perícias da criação",
        descricao: REV.periciasDaCriacao(o) || "nenhuma",
        situacao: "ok",
        acoes: ctx.emEdicao() ? [botaoRevisar("Revisar", function () { REV.abrirPericias(ctx); }, false, "Perícias da criação")] : [],
      }) });
    }

    /* A trilha não é um registro — ela mora em `ordem.trilha` —, mas é
       uma escolha feita, e entra na lista na posição da etapa dela. */
    if (trilha && vagaTrilha) {
      itens.push({ ordem: vagaTrilha.ordem, elemento: linhaDeEscolha({
        etapa: vagaTrilha.rotuloEtapa,
        rotulo: "Trilha",
        descricao: C.nomeDaTrilha(trilha, o.classe),
        situacao: est.pendencias.some(function (p) { return p.id === vagaTrilha.id; }) ? "invalida" : "ok",
        motivos: (est.pendencias.filter(function (p) { return p.id === vagaTrilha.id; })[0] || {}).motivos || [],
        acoes: ctx.emEdicao() ? [botaoRevisar("Revisar", function () { resolver(ctx, { id: vagaTrilha.id }); }, false, "Trilha, " + vagaTrilha.rotuloEtapa)] : [],
      }) });
    }

    registros.forEach(function (r) {
      var a = est.avaliacoes[r.id];
      var v = a.vaga;
      var situacao = a.mantidaPelaMesa ? "mantida" : (!a.valido ? "invalida" : (!a.completo ? "incompleta" : "ok"));
      var acoes = [];
      var contextoAria = v.rotulo + ", " + v.rotuloEtapa;
      if (ctx.emEdicao()) {
        acoes.push(botaoRevisar("Revisar", function () { resolver(ctx, { id: v.id }); }, false, contextoAria));
        if (situacao === "invalida" && a.completo) {
          acoes.push(botaoRevisar("Manter mesmo assim", function () {
            E.definirIgnorarRequisitos(o, r.id, true);
            aoMudarOrdem(ctx);
            UI.aviso("A escolha vale por decisão da mesa. Os problemas continuam listados.");
          }));
        }
        if (situacao === "mantida") {
          acoes.push(botaoRevisar("Voltar a exigir os requisitos", function () {
            E.definirIgnorarRequisitos(o, r.id, false);
            aoMudarOrdem(ctx);
          }));
        }
        acoes.push(botaoRevisar("Desfazer", function () { desfazer(ctx, o, r, v); }, true, contextoAria));
      }
      itens.push({ ordem: v.ordem, elemento: linhaDeEscolha({
        etapa: v.rotuloEtapa,
        rotulo: v.rotulo,
        descricao: E.descrever(o, r) || r.nome || "—",
        situacao: situacao,
        motivos: a.motivos,
        faltam: a.faltam,
        avisos: a.avisos,
        procedencia: r.procedencia || "",
        acoes: acoes,
      }) });
    });

    itens.sort(function (a, b) { return a.ordem - b.ordem; });

    return UI.painel("Escolhas feitas", el("div.pilha", {}, [
      itens.length
        ? el("div.pilha--curta", { class: "pilha" }, itens.map(function (x) { return x.elemento; }))
        : el("p.t-mini", { texto: "Nenhuma escolha registrada ainda." }),
      ctx.emEdicao()
        ? el("p.t-mini", { texto: "Revisar troca só esta escolha: os efeitos dela saem, os da nova entram, e os ajustes da mesa ficam. A tela mostra antes o que muda." })
        : el("p.t-mini", { texto: "Para revisar uma escolha feita, entre no modo edição." }),
    ]));
  }

  function botaoRevisar(rotulo, aoClicar, perigo, contexto) {
    return el("button.r-botao.r-botao--mini", {
      type: "button", texto: rotulo, class: perigo ? "r-botao--fantasma" : "", onclick: aoClicar,
      "aria-label": contexto ? rotulo + ": " + contexto : null,
    });
  }

  function linhaDeEscolha(d) {
    var rotuloSituacao = {
      ok: "", incompleta: "incompleta", invalida: "requisito não cumprido", mantida: "mantida pela mesa",
    }[d.situacao];
    return el("div.ordem-escolha", { dataset: { situacao: d.situacao } }, [
      el("span.ordem-pendencia__nex", { texto: d.etapa }),
      el("div.ordem-pendencia__corpo", {}, [
        el("span.ordem-escolha__rotulo", { texto: d.rotulo + ": " + d.descricao }),
        rotuloSituacao ? el("span.etiqueta", { texto: rotuloSituacao }) : null,
        (d.motivos && d.motivos.length) ? el("span.t-mini" + (d.situacao === "mantida" ? "" : ".t-erro"), { texto: d.motivos.join(" ") }) : null,
        (d.faltam && d.faltam.length) ? el("span.t-mini.t-aviso", { texto: "Falta: " + d.faltam.join("; ") + "." }) : null,
        (d.avisos && d.avisos.length) ? el("span.t-mini", { texto: d.avisos.join(" ") }) : null,
        d.procedencia ? el("span.t-mini", { texto: "Procedência: " + d.procedencia }) : null,
      ]),
      d.acoes && d.acoes.length ? el("div.faixa", {}, d.acoes) : null,
    ]);
  }

  async function desfazer(ctx, o, r, v) {
    var antes = E.estado(o, contextoDe(ctx));
    var copia = JSON.parse(JSON.stringify(o));
    E.remover(copia, r.id);
    var depois = E.estado(copia, contextoDe(ctx));
    var afetados = [];
    Object.keys(depois.avaliacoes).forEach(function (id) {
      var a = antes.avaliacoes[id];
      var d = depois.avaliacoes[id];
      if (a && a.valido && d && !d.valido) {
        var x = (o.escolhas || []).filter(function (e) { return e.id === id; })[0];
        afetados.push(x ? x.nome : "uma escolha");
      }
    });

    var presos = avisoDeAprimoramentos(antes, antes.adquiridos.filter(function (a) { return a.registroId === r.id; }).map(function (a) { return a.id; }));

    var certeza = await UI.confirmar({
      titulo: "Desfazer esta escolha?",
      texto: v.rotulo + " em " + v.rotuloEtapa + " volta a ficar pendente, e só os efeitos dela saem da ficha.",
      detalhe: (presos ? presos + " " : "") + (afetados.length
        ? "Isto faz outras escolhas deixarem de cumprir requisito: " + afetados.join(", ") + ". Elas não são apagadas; ficam marcadas."
        : presos ? "" : "Nenhuma outra escolha é afetada."),
      rotuloConfirmar: "Desfazer",
    });
    if (!certeza) return;

    E.remover(o, r.id);
    aoMudarOrdem(ctx);
  }

  /* Escolhas guardadas de etapas que o personagem não alcança mais. */
  function painelForaDaProgressao(ctx, o, est) {
    if (!est || !est.fora.length) return null;
    return UI.painel("Escolhas guardadas fora da progressão atual", el("div.pilha--curta", { class: "pilha" }, [
      el("p.t-mini", { texto: "Nada aqui tem efeito agora. Nada foi apagado." }),
    ].concat(est.fora.map(function (f) {
      return linhaDeEscolha({
        etapa: f.registro.etapa,
        rotulo: f.registro.nome || f.registro.tipo,
        descricao: "",
        situacao: "invalida",
        motivos: f.motivos,
        acoes: ctx.emEdicao() ? [botaoRevisar("Descartar", async function () {
          var ok = await UI.confirmar({
            titulo: "Descartar esta escolha guardada?",
            texto: "Ela sai da ficha de vez. Hoje ela não tem efeito nenhum.",
            rotuloConfirmar: "Descartar",
            perigo: true,
          });
          if (!ok) return;
          E.remover(o, f.registro.id);
          aoMudarOrdem(ctx);
        }, true)] : [],
      });
    }))));
  }

  /* Os registros de texto livre da v2.3. Contam como decisão tomada — a
     pessoa escreveu o que decidiu — e podem ser trocados por uma
     escolha do catálogo quando ela quiser. */
  function painelLegado(ctx, o, est) {
    if (!est || !est.legado.length) return null;
    return UI.painel("Registros escritos à mão", el("div.pilha--curta", { class: "pilha" }, [
      el("p.t-mini", {
        texto: "Anotações de versões anteriores do R.A.M.A., quando o catálogo de poderes ainda não existia. Elas contam como escolha feita, mas não têm efeito na conta. Escolher pelo catálogo substitui a anotação para os cálculos; o texto continua guardado.",
      }),
    ].concat(est.legado.map(function (l) {
      return linhaDeEscolha({
        etapa: "NEX " + l.nex + "%",
        rotulo: l.rotulo,
        descricao: "“" + l.texto + "”",
        situacao: "ok",
        acoes: [botaoRevisar("Escolher pelo catálogo", function () { resolver(ctx, { id: l.id }); })],
      });
    }))));
  }

  function painelDegraus(ctx, o, c) {
    var estagio = E.estagioDaFase(o);
    if (c.fase && c.fase.comum && c.fase.perfil === "mundano") {
      return UI.painel("Progressão do Mundano", el("p.t-mini", {
        texto: "O Mundano não tem progressão própria: fica em NEX 0% com Empenho até o treinamento que o torna agente (Ordem Paranormal RPG, p. 172).",
      }));
    }
    var tabelaEstagios = estagio ? el("div.pilha--curta", { class: "pilha" }, [
      c.fase && !c.fase.comum ? el("p.t-secao", { texto: "Antes de virar agente: Sobrevivente, até o " + estagio + "º estágio" }) : null,
      el("div.ordem-degraus", {}, C.ESTAGIOS_SOBREVIVENTE.map(function (s) {
        return el("div.ordem-degrau", { class: s.estagio <= estagio ? "ordem-degrau--alcancado" : "" }, [
          el("span.ordem-degrau__nex", { texto: "Est. " + s.estagio }),
          el("span.ordem-degrau__texto", { texto: s.rotulos.join(" · ") }),
        ]);
      })),
      el("p.t-mini", { texto: "Sobrevivendo ao Horror, p. 31 · limite de PE sempre 1" }),
    ]) : null;
    if (c.fase && c.fase.comum) return UI.painel("Progressão do Sobrevivente", tabelaEstagios);
    if (c.trilho.porPatente) {
      var tabEp = C.EVOLUCAO_PATENTES.classes[o.classe];
      if (tabEp) {
        return UI.painel("Progressão por patente", el("div.pilha", {}, [
          tabelaEstagios,
          el("div.ordem-degraus", {}, tabEp.patentes.map(function (pt, i) {
            var pat = C.patenteDaEvolucao(i);
            return el("div.ordem-degrau", { class: i <= c.trilho.patente ? "ordem-degrau--alcancado" : "" }, [
              el("span.ordem-degrau__nex", { texto: pat.nome }),
              el("span.ordem-degrau__texto", { texto: pat.pp + " PP · limite " + pat.limitePd + " PD · " + pt.rotulos.join(" · ") }),
            ]);
          })),
          el("p.t-mini", { texto: "Sobrevivendo ao Horror, p. 108 e " + tabEp.pagina + " (" + tabEp.tabela + ")" }),
        ]));
      }
    }
    var progressao = C.progressaoDaClasse(o.classe);
    if (!progressao.length) {
      return UI.painel("Progressão", el("p.t-mini", { texto: "Escolha uma classe para ver a progressão." }));
    }

    return UI.painel("Progressão da classe", el("div.pilha", {}, [
      tabelaEstagios,
      el("div.ordem-degraus", {}, progressao.map(function (degrau) {
        var alcancado = degrau.nex <= c.trilho.nexEquivalente;
        return el("div.ordem-degrau", {
          class: alcancado ? "ordem-degrau--alcancado" : "",
        }, [
          el("span.ordem-degrau__nex", {
            texto: c.trilho.separado ? "Nv " + E.degrauDoNex(degrau.nex) : degrau.nex + "%",
          }),
          el("span.ordem-degrau__texto", { texto: degrau.rotulos.join(" · ") }),
        ]);
      })),
      el("p.t-mini", {
        texto: c.trilho.separado
          ? "Com nível e NEX separados, os degraus são lidos em nível: 1 nível equivale a 5% de NEX."
          : "Os degraus em destaque são os que este NEX já alcançou. As habilidades de trilha chegam sozinhas; só a trilha em si é escolhida.",
      }),
    ]));
  }

  /* =================================================================
     REGRAS
     ================================================================= */

  /* As regras em categorias temáticas (v2.48.3), do registro único de
     js/ordem/opcionais.js (OP.CATEGORIAS): cada uma numa gaveta, com
     busca e filtro de estado no alto. A categoria é só apresentação.

     O que está aberto, a busca e o filtro são estado de TELA, por
     ficha: não sobem, não marcam a ficha como alterada e sobrevivem aos
     redesenhos (ligar uma chave redesenha a aba). Busca e filtro não
     redesenham nada: escondem e mostram cartões que já estão na tela. */
  var telaDasRegras = {};

  function telaDe(ctx) {
    var id = (ctx && ctx.personagemId) || "local";
    if (!telaDasRegras[id]) telaDasRegras[id] = { gavetas: {}, temporarias: {}, cartoes: {}, busca: "", filtro: "todas" };
    return telaDasRegras[id];
  }

  var FILTROS_DE_ESTADO = [
    { chave: "todas", rotulo: "Todas" },
    { chave: "ligadas", rotulo: "Ligadas" },
    { chave: "desligadas", rotulo: "Desligadas" },
  ];
  var NATUREZAS = {
    configuracao: "configuração da ficha",
    calculo: "muda a ficha",
    mesa: "regra de mesa: não muda contas",
  };

  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }

  var SecaoRegras = {
    aba: function (ctx) {
      var o = ordemDe(ctx);
      var tela = telaDe(ctx);

      /* Cada cartão com o que a busca e o filtro precisam saber dele. */
      var cartoes = {};
      cartoes.patente = cartaoDePatente(ctx, o);
      OP.REGRAS.forEach(function (r) { cartoes[r.chave] = cartaoDeRegra(ctx, o, r); });

      var grupos = OP.categorizar(Object.keys(cartoes)).map(function (g) {
        return gavetaDeCategoria(tela, g, g.regras.map(function (k) { return cartoes[k]; }));
      });

      var busca = el("input.r-entrada", {
        type: "search", value: tela.busca, placeholder: "Buscar regra…", "aria-label": "Buscar regra por nome, resumo ou fonte",
        dataset: { foco: "regras-busca" },
        oninput: function (ev) { tela.busca = ev.target.value; aplicar(); },
        onkeydown: function (ev) {
          if (ev.key === "Escape" && tela.busca) { ev.preventDefault(); ev.target.value = ""; tela.busca = ""; aplicar(); }
        },
      });
      var botoesDeFiltro = FILTROS_DE_ESTADO.map(function (f) {
        return el("button.filtro", {
          type: "button", texto: f.rotulo, "aria-pressed": String(tela.filtro === f.chave),
          dataset: { foco: "regras-filtro-" + f.chave },
          onclick: function () {
            tela.filtro = f.chave;
            botoesDeFiltro.forEach(function (b, i) { b.setAttribute("aria-pressed", String(FILTROS_DE_ESTADO[i].chave === f.chave)); });
            aplicar();
          },
        });
      });
      var contagem = el("p.t-mini", { role: "status", "aria-live": "polite" });
      var vazio = el("div.pilha--curta.ordem-regras__vazio", { class: "pilha", hidden: true }, [
        el("p.t-mini", { texto: "Nenhuma regra corresponde à busca e ao filtro." }),
        el("div.faixa", {}, [el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Limpar busca e filtro", dataset: { foco: "regras-limpar" },
          onclick: function () { limparFiltros(true); },
        })]),
      ]);

      function filtrando() { return !!U.chaveDeBusca(tela.busca).trim() || tela.filtro !== "todas"; }

      function limparFiltros(focar) {
        tela.busca = "";
        tela.filtro = "todas";
        busca.value = "";
        botoesDeFiltro.forEach(function (b, i) { b.setAttribute("aria-pressed", String(i === 0)); });
        aplicar();
        if (focar) busca.focus();
      }

      /* Esconde e mostra, conta, e abre as categorias com resultado só
         enquanto há filtro — sem tocar na escolha guardada. */
      function aplicar() {
        var termo = U.chaveDeBusca(tela.busca).trim();
        var ativo = filtrando();
        if (!ativo) tela.temporarias = {};
        var exibidas = 0;
        grupos.forEach(function (g) {
          var n = 0;
          g.cartoes.forEach(function (c) {
            var passa = (!termo || c.texto.indexOf(termo) >= 0) &&
              (tela.filtro === "todas" || (tela.filtro === "ligadas") === c.ligada);
            c.elemento.hidden = !passa;
            if (passa) n++;
          });
          exibidas += n;
          g.caixa.hidden = ativo && n === 0;
          g.exibidas.textContent = ativo ? " · " + plural(n, "exibida", "exibidas") : "";
          var aberta = ativo
            ? (g.chave in tela.temporarias ? tela.temporarias[g.chave] : true)
            : gavetaAberta(tela, g.chave);
          if (g.caixa.open !== aberta) g.caixa.open = aberta;
        });
        vazio.hidden = !(ativo && exibidas === 0);
        contagem.textContent = ativo
          ? plural(exibidas, "regra exibida", "regras exibidas") + " com a busca e o filtro."
          : "";
      }

      function todas(abrir) {
        grupos.forEach(function (g) {
          tela.gavetas[g.chave] = abrir;
          if (filtrando()) tela.temporarias[g.chave] = abrir;
        });
        aplicar();
      }

      grupos.forEach(function (g) { g.aoAlternar = function (aberta) {
        if (filtrando()) tela.temporarias[g.chave] = aberta;
        else tela.gavetas[g.chave] = aberta;
      }; });

      aplicar();

      return el("div.pilha--larga.ordem-regras-aba", { class: "pilha" }, [
        el("div.pilha--curta", { class: "pilha" }, [
          el("div.filtros", {}, [
            el("div.r-busca", {}, [el("span.r-busca__marca", {}, [UI.simbolo("busca")]), busca]),
            el("div.filtros__grupo", { role: "group", "aria-label": "Filtrar regras pelo estado" }, botoesDeFiltro),
          ]),
          el("div.faixa.faixa--entre", {}, [
            el("p.t-mini", { texto: "Cada regra vale só para esta ficha e começa desligada; nenhuma liga mecânica da campanha. Abra um cartão para ver efeito, fonte e consequências." }),
            el("div.faixa", {}, [
              el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Expandir categorias", onclick: function () { todas(true); } }),
              el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Recolher categorias", onclick: function () { todas(false); } }),
            ]),
          ]),
          contagem,
        ]),
        vazio,
      ].concat(grupos.map(function (g) { return g.caixa; }), [
        /* v6.4: os ajustes da mesa moram com o que se prepara fora da
           sessão. A composição de cada número continua mostrando o
           ajuste, com o motivo, onde ele pesa. */
        UI.painel("Regras da mesa", painelDeRegrasDaMesa(ctx, o), { classe: "ordem-painel-ajustes" }),
      ]));
    },
  };

  function gavetaAberta(tela, chave) {
    return chave in tela.gavetas ? tela.gavetas[chave] : chave === OP.CATEGORIA_PADRAO;
  }

  /* Uma categoria: a gaveta de sempre (o painel com a etiqueta no traço
     de cima, que abre e fecha), com o total e quantas estão ligadas. A
     escolha de abrir é guardada pelo CLIQUE no resumo (mouse, Enter ou
     Espaço) — abrir pelo código, durante uma busca, não conta. */
  function gavetaDeCategoria(tela, g, cartoes) {
    var ligadas = cartoes.filter(function (c) { return c.ligada; }).length;
    var exibidas = el("span.r-gaveta__exibidas");
    var resumo = el("summary.r-gaveta__topo", {}, [
      el("span.r-painel__titulo.r-gaveta__titulo", {}, [
        el("span.r-gaveta__seta", { "aria-hidden": "true" }),
        el("span", { texto: g.nome }),
      ]),
      el("span.r-gaveta__resumo", {}, [
        el("span", { texto: plural(cartoes.length, "regra", "regras") + " · " + plural(ligadas, "ligada", "ligadas") }),
        exibidas,
      ]),
    ]);
    var caixa = el("details.r-painel.r-gaveta", { dataset: { gaveta: g.chave } }, [
      resumo,
      el("div.r-gaveta__corpo", {}, [el("div.ordem-regras", {}, cartoes.map(function (c) { return c.elemento; }))]),
    ]);
    var grupo = { chave: g.chave, caixa: caixa, cartoes: cartoes, exibidas: exibidas, aoAlternar: null };
    resumo.addEventListener("click", function () {
      var aberta = !caixa.open;
      if (grupo.aoAlternar) grupo.aoAlternar(aberta);
    });
    return grupo;
  }

  /* O cartão compacto de uma regra: fechado, nome, resumo e a chave;
     aberto, o resto. A chave fica fora do clique que abre o cartão.
     Devolve o elemento e o que a busca e o filtro leem. */
  function cartaoCompacto(ctx, id, titulo, linhas, chave, corpo, ligada, abertoPorPadrao, procura) {
    var tela = telaDe(ctx);
    var memoria = tela.cartoes[id];
    var elemento = UI.recolhivel({
      titulo: titulo,
      subtitulo: linhas.filter(Boolean),
      acoes: [chave],
      classe: "ordem-regra-cartao" + (ligada ? " ordem-regra-cartao--ligada" : ""),
      aberto: memoria === undefined ? !!abertoPorPadrao : memoria,
      aoAlternar: function (aberto) { tela.cartoes[id] = aberto; },
      conteudo: corpo.filter(Boolean),
    });
    elemento.dataset.regra = id;
    return { elemento: elemento, ligada: !!ligada, texto: U.chaveDeBusca([titulo].concat(procura || []).join(" ")) };
  }

  /* Fonte e natureza, discretas, na linha de baixo do cartão fechado. */
  function linhaDeOrigem(chave, fonte) {
    return el("span.t-mini.ordem-regra-cartao__origem", { texto: fonte + " · " + NATUREZAS[OP.natureza(chave)] });
  }

  /* Depois de ligar ou desligar: o foco volta à chave (data-foco) ou, se
     o filtro tirou o cartão da tela, ao filtro em uso. */
  function focoDepoisDeAlternar(ctx, id) {
    setTimeout(function () {
      var alvo = document.querySelector('[data-foco="regra:' + id + '"]');
      if (alvo && !alvo.closest("[hidden]")) {
        if (document.activeElement !== alvo) { try { alvo.focus({ preventScroll: true }); } catch (e) { alvo.focus(); } }
        return;
      }
      var f = document.querySelector('[data-foco="regras-filtro-' + telaDe(ctx).filtro + '"]') || document.querySelector('[data-foco="regras-busca"]');
      if (f) { try { f.focus({ preventScroll: true }); } catch (e) { f.focus(); } }
    }, 0);
  }

  function textoDosLimites(limites) {
    return [0, 1, 2, 3, 4].map(function (n) {
      var l = limites[n].limite;
      return C.CATEGORIAS_ITEM[n].rotulo + ": " + (l === null ? "sem limite" : l);
    }).join(" · ");
  }

  /* A chave "Aplicar regras de patente" e, com ela desligada, os
     limites manuais por categoria. */
  function cartaoDePatente(ctx, o) {
    var aplicada = R.regraDePatente(o);
    var pat = R.patente(o);

    var chave = el("button.r-interruptor", {
      type: "button",
      role: "switch",
      "aria-checked": String(aplicada),
      "aria-label": (aplicada ? "Desligar" : "Ligar") + " as regras de patente",
      class: aplicada ? "r-interruptor--ligado" : "",
      dataset: { foco: "regra:patente" },
      onclick: function () { alternarPatente(ctx, o, !aplicada); },
    }, [el("span.r-interruptor__bola", { "aria-hidden": "true" })]);

    var corpo = [
      el("p.t-mini", {
        texto: "Ligada, a patente sai dos pontos de prestígio e controla o limite de crédito e o limite de itens por categoria (Ordem Paranormal RPG, p. 51-53). Desligada, nenhum dos três é calculado: os limites por categoria passam a ser os que a mesa definir.",
      }),
      el("p.t-mini", { texto: "Alternar a chave não apaga item nenhum e não perde os limites manuais, que ficam guardados para a próxima vez." }),
    ];

    var cats = [0, 1, 2, 3, 4];

    if (aplicada) {
      corpo.push(el("dl.r-dados", {}, [
        el("dt", { texto: "Patente" }), el("dd", { texto: pat.patente.nome + " (" + pat.prestigio + " PP)" }),
        el("dt", { texto: "Limite de crédito" }), el("dd", { texto: pat.credito + (pat.creditoElevado ? " (elevado)" : "") }),
        el("dt", { texto: "Itens por categoria" }),
        el("dd", { texto: cats.map(function (n) {
          var l = pat.limites[n].limite;
          return C.CATEGORIAS_ITEM[n].rotulo + ": " + (l === null ? "sem limite" : l);
        }).join(" · ") }),
        el("dt", { texto: "Origem dos limites" }), el("dd", { texto: "Tabela 3.1, " + pat.patente.nome + " — Ordem Paranormal RPG, p. 52" }),
      ]));
    } else {
      var limites = pat.limites;
      if (ctx.emEdicao()) {
        corpo.push(el("div.ordem-limites", {}, cats.map(function (n) {
          return controleDeLimite(ctx, o, n, limites[n].limite);
        })));
        corpo.push(el("p.t-mini", { texto: "“Sem limite” é diferente de 0: 0 quer dizer que nenhum item daquela categoria é permitido." }));
      } else {
        corpo.push(el("dl.r-dados", {}, [
          el("dt", { texto: "Itens por categoria (definidos pela mesa)" }),
          el("dd", { texto: cats.map(function (n) {
            var l = limites[n].limite;
            return C.CATEGORIAS_ITEM[n].rotulo + ": " + (l === null ? "sem limite" : l);
          }).join(" · ") }),
        ]));
        corpo.push(el("p.t-mini", { texto: "Entre no modo edição para mudar os limites." }));
      }
    }

    var resumo = aplicada
      ? pat.patente.nome + " (" + pat.prestigio + " PP) · crédito " + pat.credito + (pat.creditoElevado ? " (elevado)" : "")
      : "Desligada: itens por categoria definidos pela mesa — " + textoDosLimites(pat.limites);
    /* No modo edição, com a regra desligada, os limites se editam aqui:
       o cartão já vem aberto. */
    var fonte = global.RAMAOrdemCatalogo.nomeDoLivro("OPRPG") + ", p. 51-53";
    return cartaoCompacto(ctx, "patente", "Aplicar regras de patente", [el("span.t-mini", { texto: resumo }), linhaDeOrigem("patente", fonte)],
      chave, corpo, aplicada, !aplicada && ctx.emEdicao(), [resumo, "patente prestígio crédito limite de itens", fonte, "OPRPG"]);
  }

  function controleDeLimite(ctx, o, n, atual) {
    var rotulo = "Categoria " + C.CATEGORIAS_ITEM[n].rotulo;
    var semLimite = atual === null;
    var campo = UI.campo({
      rotulo: rotulo, tipo: "numero", valor: semLimite ? "" : String(atual), limite: 2,
      desabilitado: semLimite,
      aoMudar: function (v) {
        var r = I.validarLimite(v, false);
        if (!r.ok) { campo.marcarErro(r.mensagem); return; }
        campo.marcarErro("");
        gravarLimite(ctx, o, n, r.valor);
      },
    });
    var marca = el("label.r-marca", {}, [
      el("input", {
        type: "checkbox", checked: semLimite,
        onchange: function (ev) { gravarLimite(ctx, o, n, ev.target.checked ? null : 0); },
      }),
      el("span", { texto: "sem limite" }),
    ]);
    return el("div.ordem-limite", {}, [campo, marca]);
  }

  function gravarLimite(ctx, o, n, valor) {
    if (!o.patente) o.patente = { aplicar: false, limites: null };
    if (!o.patente.limites) o.patente.limites = R.limitesDaTabela(o);
    o.patente.limites[String(n)] = valor;
    aoMudarOrdem(ctx);
  }

  /* v9.18.4: na hora, sem confirmação — nada é apagado e os limites
     manuais ficam guardados nos dois sentidos. */
  function alternarPatente(ctx, o, aplicar) {
    var r = R.definirRegraDePatente(o, aplicar);
    if (r.aviso) UI.aviso(r.aviso);
    aoMudarOrdem(ctx);
    focoDepoisDeAlternar(ctx, "patente");
  }

  function cartaoDeRegra(ctx, o, r) {
    var ligada = OP.ligada(o, r.chave);
    var problemas = OP.conflitos(o, r.chave, true);
    var bloqueada = !ligada && problemas.length > 0;

    var chave = el("button.r-interruptor", {
      type: "button",
      role: "switch",
      "aria-checked": String(ligada),
      "aria-label": (ligada ? "Desligar" : "Ligar") + " " + r.nome,
      disabled: bloqueada,
      class: ligada ? "r-interruptor--ligado" : "",
      dataset: { foco: "regra:" + r.chave },
      onclick: function () { alternarRegra(ctx, o, r, !ligada); },
    }, [el("span.r-interruptor__bola", { "aria-hidden": "true" })]);

    /* Duas alternativas com nome (Fixo | Dinâmico), no lugar do interruptor. */
    if (r.alternativas) {
      chave = el("span.ordem-alternativas", { role: "group", "aria-label": r.nome }, r.alternativas.map(function (a) {
        var atual = a.valor === ligada;
        return el("button.r-botao.r-botao--mini", {
          type: "button", texto: a.nome, "aria-pressed": String(atual),
          class: atual ? "r-botao--principal" : "r-botao--fantasma",
          dataset: atual ? { foco: "regra:" + r.chave } : {},
          onclick: function () { if (!atual) alternarRegra(ctx, o, r, a.valor); },
        });
      }));
    }

    var corpo = [
      r.alternativas ? el("dl.r-dados", {}, [].concat.apply([], r.alternativas.map(function (a) {
        return [el("dt", { texto: a.nome + (a.valor === ligada ? " (em uso)" : "") }), el("dd", { texto: a.texto })];
      }))) : null,
      el("p.t-mini", { texto: r.efeito }),
      ES.etiquetaAutomacao(r.automacao),
      el("p.criacao-fonte", {
        texto: global.RAMAOrdemCatalogo.nomeDoLivro(r.fonte) + (r.pagina ? ", p. " + r.pagina : "") + (r.fa ? " · conteúdo de fã (" + r.fa.autor + "), não oficial" : "") +
          (r.naoOficial ? " · não oficial e não canônica (" + r.naoOficial.procedencia + ")" : ""),
      }),
      /* Arquivos Secretos 6: Evolução Modular — associar as escolhas e
         reclassificar os ambíguos. */
      global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.corpoDaRegra(ctx, o, r) : null,
      /* Personagens de Idade Variada: a idade (editável mesmo desligada),
         a faixa, as desvantagens e o que vale (js/ordem/telas/ficha-idade.js). */
      global.RAMAFichaIdade ? global.RAMAFichaIdade.corpoDaRegra(ctx, o, r) : null,
    ];

    if (bloqueada) {
      corpo.push(el("p.t-mini.t-erro", { texto: problemas.map(function (p) { return p.texto; }).join(" ") }));
    }

    /* O que o interruptor faz, escrito aqui em vez de numa janela. */
    var muda = r.afetaFicha ? OP.consequenciasDe(o, r.chave, !ligada) : [];
    if (r.alternativas) {
      corpo.push(el("div.ordem-regra__muda", {}, r.consequencias.map(function (t) { return el("p.t-mini", { texto: t }); })));
    } else if (muda.length) {
      corpo.push(el("div.ordem-regra__muda", {}, [
        el("p.t-mini", {}, [el("strong", { texto: ligada ? "Ao desligar: " : "Ao ligar: " }), el("span", { texto: muda.join(" ") })]),
      ]));
    }

    /* Arquivos Secretos 2 (v2.31): dados de antes, guardados — avisar,
       nunca ligar sozinho. */
    var A2 = global.RAMAOrdemArquivo2;
    var qualA2 = { poderesDeIntencao: "intencao", formasSupremas: "forma", participacaoHexatombe: "hexatombe" }[r.chave];
    var guardados = !ligada && qualA2 && A2 && A2.dadosGuardados && A2.dadosGuardados(o, qualA2);
    var qualA5 = { poderesDeTransmissao: "transmissao", beneficiosDeAliados: "aliados" }[r.chave];
    var A5 = global.RAMAOrdemArquivo5;
    if (!ligada && qualA5 && A5 && A5.dadosGuardados(o, qualA5)) guardados = true;
    if (guardados) {
      corpo.push(el("p.t-mini.t-aviso", { texto: "Esta ficha tem dados desta regra guardados. Eles não valem enquanto ela estiver desligada; ligar volta a aplicá-los, sem conceder nada de novo." }));
    }

    if (ligada && r.parametros.length) {
      corpo.push(el("div.editar-grade", {}, r.parametros.map(function (par) {
        return UI.campo({
          rotulo: par.rotulo,
          tipo: "numero",
          valor: String(o[par.chave] !== undefined ? o[par.chave] : ""),
          limite: 3,
          ajuda: par.ajuda,
          aoMudar: function (v) {
            var n = U.inteiro(v, par.minimo);
            o[par.chave] = Math.max(par.minimo, Math.min(par.maximo, n));
            aoMudarOrdem(ctx);
          },
        });
      })));
    }

    /* Fechado, o cartão ainda diz o que importa: o resumo, por que não
       dá para ligar e se há dados guardados. */
    var fonte = global.RAMAOrdemCatalogo.nomeDoLivro(r.fonte) + (r.pagina ? ", p. " + r.pagina : "");
    return cartaoCompacto(ctx, "regra:" + r.chave, r.nome, [
      el("span.t-mini", { texto: r.resumo }),
      r.fa ? el("span.t-mini.t-aviso", { texto: "Conteúdo de fã: não oficial e não canônico (" + r.fa.autor + ")." }) : null,
      r.naoOficial ? el("span.t-mini.t-aviso", { texto: r.naoOficial.aviso }) : null,
      bloqueada ? el("span.t-mini.t-erro", { texto: "Não dá para ligar agora — abra para ver por quê." }) : null,
      guardados ? el("span.t-mini.t-aviso", { texto: "Há dados desta regra guardados." }) : null,
      linhaDeOrigem(r.chave, fonte),
    ], chave, corpo, ligada, false, [r.resumo, fonte, r.fonte]);
  }

  /* v9.18.4: o interruptor liga e desliga na hora, sem janela de
     confirmação — nenhuma regra converte, apaga ou reconfigura nada, e
     desligar devolve tudo como estava. O que muda está escrito no próprio
     cartão ("Ao ligar" / "Ao desligar"). */
  function alternarRegra(ctx, o, r, ligar) {
    /* Personagens de Idade Variada: o bônus inicial de Maduro/Idoso está
       no NEX (ou no nível) gravado; trocar qualquer regra passa por aqui
       para ele nunca somar duas vezes (js/ordem/idade.js). */
    var IDr = global.RAMAOrdemIdade;
    var resultado = IDr ? IDr.alternarRegra(o, r.chave, ligar, function () { return OP.definir(o, r.chave, ligar); }) : OP.definir(o, r.chave, ligar);

    if (!resultado.ok) {
      UI.avisoErro((resultado.problemas || []).map(function (p) { return p.texto; }).join(" ") ||
        "Não foi possível mudar esta regra.");
      return;
    }

    if (resultado.aviso) UI.aviso(resultado.aviso);
    aoMudarOrdem(ctx);
    focoDepoisDeAlternar(ctx, r.chave);
  }

  /* =================================================================
     INVENTÁRIO — o complemento de Ordem
     -----------------------------------------------------------------
     A seção de inventário é a universal. Numa ficha de Ordem ela pede a
     este objeto o que é de Ordem: o cabeçalho de carga, os campos de
     espaços, quantidade, categoria e grupo, e as linhas de detalhe.
     ================================================================= */

  function efetivoDe(item, efetivos) {
    var ef = efetivos && efetivos.porId ? efetivos.porId[item.id] : null;
    if (ef) return ef;
    /* Sem o cálculo em mãos (item fora do inventário): os valores-base,
       sem modificador nenhum. */
    var d = I.dadosDoItem(item);
    var e = I.espacosDoItem(item);
    var total = Math.round(e.unitario * d.quantidade * 100) / 100;
    return {
      id: item.id, nome: item.nome, quantidade: d.quantidade,
      espacos: { unitario: e.unitario, unitarioEfetivo: e.unitario, padrao: e.padrao, totalBase: total, total: total, modificado: false, notas: [] },
      categoria: { base: d.categoria, efetiva: d.categoria, reducoes: [], acrescimos: [], acimaDeIV: false },
    };
  }

  /* Uma proteção vestida e um escudo em uso (OPRPG p.62): marcar uma
     proteção desmarca as outras proteções; marcar um escudo desmarca os
     outros escudos. O valor-base do item (a Defesa cadastrada) nunca é
     tocado — só o estado de uso. */
  function definirProtecaoEmUso(ctx, alvo, usar) {
    var ehEscudo = R.tipoDeProtecao(alvo) === "escudo";
    /* Inventário em grade: usar = vestir no slot (peitoral; escudo na
       mão); tirar de uso = guardar no primeiro lugar que couber. O estado
       "em uso" sai do lugar, como no arraste. */
    var GR = global.RAMAOrdemGrade, FG = global.RAMAFichaGrade;
    if (GR && FG && R.gradeLigada(ordemDe(ctx))) {
      var o = ordemDe(ctx);
      var est = FG.montar(o, ctx.ficha.inventario);
      var ref = est.unidades.filter(function (u) { return u.item === alvo; })[0];
      if (!ref) return;
      var destino = null;
      if (usar) {
        var opcoes = ehEscudo ? ["maoEsquerda", "maoDireita"] : ["peitoral"].concat(GR.slotsDaParte(o.inventarioGrade, "peitoral").filter(function (s) { return !s.base; }).map(function (s) { return s.id; }));
        var livre = opcoes.filter(function (s) { return GR.cabe(est, ref, { local: "corpo", slot: s }).ok; })[0];
        if (!livre) { UI.avisoAtencao((ehEscudo ? "As duas mãos estão ocupadas." : "O peitoral está ocupado.") + " Libere o slot ou crie um slot extra (clique direito ou toque prolongado no corpo)."); return; }
        destino = { local: "corpo", slot: livre };
      } else {
        destino = GR.primeiroEncaixe(est, ref);
        if (!destino) { UI.avisoAtencao("Não há lugar na grade para guardar " + (alvo.nome || "a proteção") + ". Arraste-a para onde couber ou abra espaço."); return; }
      }
      var antes = JSON.stringify(alvo.ordem.grade || null);
      var ocupadoAntes = est.capacidade.ocupado;
      var r = GR.mover(est, ref, destino);
      if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
      GR.sincronizar(alvo);
      var depois = R.capacidade(o, ctx.ficha.inventario);
      if (depois.acimaDoMaximo && depois.ocupado > ocupadoAntes && !(o.excecoes && o.excecoes.carga)) {
        alvo.ordem.grade = JSON.parse(antes); GR.sincronizar(alvo);
        UI.avisoAtencao("A carga passaria do máximo. " + (alvo.nome || "A proteção") + " ficou onde estava.");
        return;
      }
      aoMudarOrdem(ctx);
      ctx.redesenhar();
      return;
    }
    (ctx.ficha.inventario.itens || []).forEach(function (i) {
      if (!i || i.tipo !== "armadura") return;
      if ((R.tipoDeProtecao(i) === "escudo") !== ehEscudo) return;
      /* Usar troca a peça; tirar de uso mexe só na que saiu — outra que
         também esteja marcada continua marcada, e passa a valer. */
      if (!usar && i !== alvo) return;
      if (!i.ordem || typeof i.ordem !== "object") i.ordem = I.normalizarDados(i.ordem, i.tipo);
      var deveUsar = usar && i === alvo;
      if (deveUsar) i.ordem.emUso = true;
      else delete i.ordem.emUso;
    });
    aoMudarOrdem(ctx);
  }

  /* ---------- arma: textos com os valores efetivos ---------- */

  function IT() { return global.RAMAOrdemItens || null; }

  /* Fechar a janela cancela o dano: nada foi rolado. */
  function perguntarMunicao(arma, pacotes, seguir) {
    UI.modal({
      titulo: "Qual munição foi usada?",
      conteudo: [el("p", { texto: "A ficha não sabe de qual pacote saiu o tiro de " + arma.nome + "." })],
      botoes: [{ rotulo: "Munição comum", classe: "r-botao--fantasma", aoClicar: function (f) { f(); seguir([]); } }].concat(pacotes.map(function (x) {
        return { rotulo: x.nome + " (" + x.efeito + ")", classe: "r-botao--principal", aoClicar: function (f) { f(); seguir([x.id]); } };
      })),
    });
  }

  function textoDoDano(ef, alternativo) {
    if (!ef.dano && ef.tabelaD6) return "1d6: " + ef.tabelaD6.join(" / ");
    var dados = alternativo && ef.alternativo ? ef.alternativo.dano : ef.dano;
    if (!dados) return "—";
    var texto = dados;
    if (ef.extra.total) texto += (ef.extra.total > 0 ? "+" : "−") + Math.abs(ef.extra.total);
    texto += R.textoDasRolagens(ef.extra);
    var manual = String(ef.danoExtraManual || "").trim();
    if (manual) texto += (/^[+-]/.test(manual) ? "" : "+") + manual;
    return texto;
  }

  function criticoCurto(margem, multiplicador) {
    if (!margem) return "—";
    return (margem >= 20 ? "x" : margem + "/x") + multiplicador;
  }

  function rotuloAlcance(chave) {
    var rotulos = IT() ? IT().ROTULO_ALCANCE : {};
    return rotulos[chave] || chave;
  }

  /* Como o item APARECE no inventário é de js/ordem/telas/ficha-item.js;
     aqui ficam a carga, o uso das proteções e as rolagens. */
  var SecaoInventarioOrdem = {
    /* No lugar do peso, o painel inteiro de carga e capacidade: a conta,
       o ajuste temporário e os itens por categoria, logo acima dos itens
       que eles contam. */
    emGrade: function (ctx) { return !!global.RAMAFichaGrade && R.gradeLigada(ordemDe(ctx)); },

    cabecalho: function (ctx, acoes) {
      var o = ordemDe(ctx);
      var carga = painelCarga(ctx, o, calculo(ctx));
      /* v9.23.0: com o Inventário em grade (Extras), o corpo, as grades
         e as mochilas logo abaixo da carga; a lista de itens (criar,
         editar, biblioteca, atacar, usar) continua embaixo. */
      if (!R.gradeLigada(o) || !global.RAMAFichaGrade) return carga;
      return el("div.pilha", {}, [carga, global.RAMAFichaGrade.painel(ctx, {
        o: o,
        aoMudar: function () { aoMudarOrdem(ctx); },
        redesenhar: function () { ctx.redesenhar(); },
        acoes: acoes || null,
      })]);
    },

    /* Inventário em grade: pode entrar este item novo? (null = pode) */
    motivoParaRecusar: function (ctx, item) {
      return global.RAMAFichaGrade ? global.RAMAFichaGrade.motivoParaRecusar(ctx, ordemDe(ctx), item) : null;
    },

    /* Mochila é peso; Ordem não usa peso. Uma mochila de verdade em
       Ordem é um item com "aumenta a capacidade". */
    tiposPermitidos: ["item", "arma", "armadura"],

    /* Os valores efetivos de todos os itens, calculados UMA vez por
       desenho do inventário (R.itensEfetivos) e entregues ao cabeçalho e
       aos detalhes de cada cartão. */
    preparar: function (ctx) {
      return R.itensEfetivos(ordemDe(ctx), ctx.ficha.inventario);
    },

    /* O que o cartão do item (ficha-item.js) usa daqui: os mesmos textos
       da aba Geral e a mesma troca de proteção em uso. */
    efetivoDe: efetivoDe,
    definirProtecaoEmUso: definirProtecaoEmUso,
    textos: { dano: textoDoDano, alcance: rotuloAlcance },

    /* Ataque e Dano da ficha de Ordem: rolam com os números de Ordem (a
       perícia com grau e poderes, o atributo efetivo, as modificações),
       pelo mesmo motor de dados e o mesmo mostrador da ficha universal. */
    botoesDaArma: function (ctx, arma) {
      var ef = R.armaEfetiva(ordemDe(ctx), ctx.ficha.inventario, arma, ctx.ficha.pericias);
      var temDano = !!(ef.dano || ef.tabelaD6);
      return el("div.item__acoes.item__acoes--fora", {}, [
        el("button.r-botao", {
          type: "button", texto: "Ataque",
          title: ef.pericia ? ef.periciaNome + ": " + ef.dado + " " + U.comSinal(ef.ataque.total) : "Escolha a perícia de ataque no modo edição",
          "aria-label": "Atacar com " + arma.nome + (ef.periciaNome ? " (" + ef.periciaNome + ")" : ""),
          onclick: function () { SecaoInventarioOrdem.atacar(ctx, arma); },
        }),
        el("button.r-botao", {
          type: "button", texto: "Dano",
          disabled: !temDano,
          title: temDano ? "Rolar " + textoDoDano(ef) : "Configure o dano no modo edição",
          "aria-label": "Rolar dano de " + arma.nome,
          onclick: function () { SecaoInventarioOrdem.rolarDano(ctx, arma, false); },
        }),
        ef.alternativo ? el("button.r-botao", {
          type: "button", texto: "Dano · " + ef.alternativo.rotulo,
          title: "Rolar " + textoDoDano(ef, true),
          "aria-label": "Rolar dano de " + arma.nome + " (" + ef.alternativo.rotulo + ")",
          onclick: function () { SecaoInventarioOrdem.rolarDano(ctx, arma, false, true); },
        }) : null,
      ]);
    },

    /* Com "Contagem de munição" ligada, a arma que usa munição passa
       antes pela confirmação compacta (js/ordem/telas/ficha-consumo.js): o
       gasto pertence ao ATAQUE, acertando ou errando. O dano rolado
       depois não gasta de novo. */
    atacar: function (ctx, arma) {
      if (R.metadeAcoplada && R.metadeAcoplada(arma)) {
        UI.avisoAtencao(arma.nome + " está acoplada: o par ataca pela outra arma (Acoplável, Arquivos Secretos 2, p. 71).");
        return;
      }
      /* Lança-granadas (AS4): contra um ponto nem há teste de ataque — a
         escolha vem antes da perícia. */
      if (global.RAMAFichaArquivo4 && global.RAMAFichaArquivo4.interceptaAtaque(ctx, arma)) return;
      var ef = R.armaEfetiva(ordemDe(ctx), ctx.ficha.inventario, arma, ctx.ficha.pericias);
      if (!ef.pericia) { UI.avisoErro(ef.avisos[0] || "Escolha a perícia de ataque no modo edição."); return; }
      var CS = global.RAMAOrdemConsumo;
      if (CS && global.RAMASecaoConsumo && CS.ligada(ordemDe(ctx), "contagemMunicao") && CS.usaMunicao(arma)) {
        global.RAMASecaoConsumo.confirmarAtaque(ctx, arma, function (res) { SecaoInventarioOrdem.rolarAtaque(ctx, arma, res); });
        return;
      }
      SecaoInventarioOrdem.rolarAtaque(ctx, arma, null);
    },

    /* modo.modo: "unico" | "rajada" | "doisCanos". Rajada: −1 dado no
       ataque (anulado por Compensador) e +1 dado de dano — +2 com a
       contagem de munição (OPRPG p. 59 e 174). Dois canos: −1 dado no
       ataque e dano 6d6 (SAH, Espingarda de Cano Duplo). */
    rolarAtaque: function (ctx, arma, modo) {
      /* Lança-granadas (AS4): o ataque é o da granada carregada. */
      if (global.RAMAFichaArquivo4 && global.RAMAFichaArquivo4.interceptaAtaque(ctx, arma)) return;
      var ef = R.armaEfetiva(ordemDe(ctx), ctx.ficha.inventario, arma, ctx.ficha.pericias);
      var m = modo || {};
      var notas = [];
      var dado = ef.dado;
      var menos = 0;
      if (m.modo === "rajada") {
        var compensador = (ef.modificacoes || []).some(function (x) { return x.id === "op.mod.arma.compensador" || /compensador/i.test(x.nome || ""); });
        if (compensador) notas.push("Rajada: o Compensador anula a penalidade no ataque.");
        else { menos = 1; notas.push("Rajada: −1 dado no ataque (OPRPG p. 59)."); }
      } else if (m.modo === "doisCanos") {
        menos = 1;
        notas.push("Dois canos: −1 dado no ataque; o dano vira 6d6.");
      }
      if (menos && ef.atributoDoTeste) dado = R.expressaoComDados(ctx.ficha.ordem, ef.dados, -menos);
      notas = notasDosDados(ef.dados).concat(notas);
      if (m.nota) notas.push(m.nota);

      /* Arquivos Secretos 2: o que se decide ANTES de rolar (Especialista
         em Matar, Disparo da Morte) e o "próximo ataque" guardado (Arte
         da Música Macabra). `m.as2` vem da janela de opções. */
      var as2 = m.as2 || { ataque: 0, margem: 0, dano: 0, notas: [] };
      if (!m.as2 && global.RAMAFichaArquivo2 && global.RAMAFichaArquivo2.precisaPerguntar(ctx, arma, ef)) {
        global.RAMAFichaArquivo2.perguntarAntesDoAtaque(ctx, arma, ef, function (escolha) {
          SecaoInventarioOrdem.rolarAtaque(ctx, arma, Object.assign({}, m, { as2: escolha }));
        });
        return;
      }
      var pendAtaque = global.RAMAFichaArquivo2 ? global.RAMAFichaArquivo2.gastarNoAtaque(ctx) : { ataque: 0, margem: 0, notas: [] };
      var bonusAS2 = (as2.ataque || 0) + pendAtaque.ataque;
      var margemAS2 = (as2.margem || 0) + pendAtaque.margem;
      notas = notas.concat(as2.notas || [], pendAtaque.notas);

      /* Arquivos Secretos 7: +1d6 de Ser Testado (Energia), +1d8 do braço
         de Sangue (corpo a corpo), +1d4 do Pé de Coelho. */
      var tipoArma = (I.dadosDoItem(arma).arma || {}).tipo;
      var mods7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.modificadoresDoTeste(ctx, ordemDe(ctx),
        { pericia: ef.pericia, atributo: ef.atributoDoTeste, ataque: tipoArma === "corpoACorpo" ? "corpo" : "distancia" }) : [];
      /* As rolagens "a cada uso" dos efeitos: um sorteio por ataque. */
      ef.ataque = R.rolarConta(ef.ataque);
      var r = D.dependente({
        expressao: dado,
        sigla: siglaDe(ef.atributoDoTeste),
        nome: arma.nome,
        bonus: ef.ataque.total + bonusAS2,
        modificadores: mods7,
      });
      if (!r || !r.ok) { UI.avisoErro("O dado de ataque de " + arma.nome + " não é válido."); return; }

      r.parcelas = [r.parcelas[0]].concat(ef.ataque.parcelas.map(function (x) { return { rotulo: x.rotulo, valor: x.valor }; }));
      if (bonusAS2) r.parcelas.push({ rotulo: "Arquivos Secretos 2", valor: bonusAS2 });
      if (global.RAMAFichaArquivo7) notas = notas.concat(global.RAMAFichaArquivo7.depoisDoTeste(ctx, r, mods7));
      /* O crítico olha o natural principal, com a margem EFETIVA. */
      var margemDoAtaque = margemAS2 && ef.margem ? Math.max(1, ef.margem - margemAS2) : ef.margem;
      var critico = D.ehCritico(r.natural, margemDoAtaque);
      var temDano = !!(ef.dano || ef.tabelaD6);
      /* Arquivos Secretos 3: Rítmo Contagiante conta o crítico; Frase de
         Efeito oferece o multiplicador do dano deste crítico. */
      var as3 = global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.acoesNoAtaque(ctx, arma, r, critico, ef) : { acoes: [], notas: [] };
      /* Arquivos Secretos 9: Full Metal Jacket, Tiro Intuitivo, CQB,
         alvo-prioritário, Ripostar, Metralhar Tudo e o dado de tática —
         cada um mostra o ataque de novo, com o crítico conferido. */
      var as9 = global.RAMAFichaArquivo9 ? global.RAMAFichaArquivo9.acoesNoAtaque(ctx, arma, r, critico, ef, {
        margem: margemDoAtaque, pericia: ef.pericia, distancia: tipoArma !== "corpoACorpo",
        rolarDano: temDano ? function (crit) { SecaoInventarioOrdem.rolarDano(ctx, arma, crit, false, m.modo, { dano: as2.dano || 0, ignoraRd: as2.ignoraRd || 0 }); } : null,
      }) : { acoes: [], notas: [] };

      /* Origem Gaudério Abutre (v9.15): o +2 contra o agressor, por clique. */
      var orgAtk = global.RAMASecaoOrigens && global.RAMASecaoOrigens.acoesNoAtaque ? global.RAMASecaoOrigens.acoesNoAtaque(ctx, arma, r) : { acoes: [], notas: [] };
      as9 = { acoes: as9.acoes.concat(orgAtk.acoes), notas: as9.notas.concat(orgAtk.notas) };
      /* Habilidades características da classe Homebrew (Ataque Especial…). */
      if (global.RAMAFichaHabilidadesClasse) as9.acoes = as9.acoes.concat(global.RAMAFichaHabilidadesClasse.acoesNoAtaque(ctx, arma, r, critico));
      /* Idade Variada: Pequeno (mãos), manobras e Gota/Pulmão Ruim. */
      if (global.RAMAFichaIdade) {
        as9.notas = as9.notas.concat(global.RAMAFichaIdade.notasDoAtaque(ctx, arma, ef));
        as9.acoes = as9.acoes.concat(global.RAMAFichaIdade.acoesNoAtaque(ctx, arma, ef));
      }
      global.RAMARolagens.mostrar(r, {
        nome: arma.nome + " · Ataque (" + ef.periciaNome + ")" + (m.modo === "rajada" ? " · rajada" : m.modo === "doisCanos" ? " · dois canos" : ""),
        critico: critico,
        notas: notas.concat(as3.notas, as9.notas),
        acoes: [temDano ? {
          rotulo: critico ? "Rolar dano crítico" : "Rolar dano",
          aoClicar: function () { SecaoInventarioOrdem.rolarDano(ctx, arma, critico, false, m.modo, { dano: as2.dano || 0, ignoraRd: as2.ignoraRd || 0 }); },
        } : null].concat(as3.acoes, as9.acoes).filter(Boolean),
      });

      if (ef.proficiencia.proficiente === false) UI.avisoAtencao(ef.proficiencia.texto);
    },

    rolarDano: function (ctx, arma, critico, alternativo, modo, extras) {
      /* Munição com efeito (Amaldiçoar Arma): a ficha só presume o pacote
         quando sabe de qual o tiro saiu; senão, pergunta antes de tudo. */
      if (!extras || !extras.municoes) {
        var pacotes = R.municoesVinculadas(ordemDe(ctx), ctx.ficha.inventario, arma);
        var comMunicao = function (ids) {
          SecaoInventarioOrdem.rolarDano(ctx, arma, critico, alternativo, modo, Object.assign({}, extras || {}, { municoes: ids }));
        };
        if (pacotes.some(function (x) { return !x.certa; })) perguntarMunicao(arma, pacotes, comMunicao);
        else comMunicao(pacotes.map(function (x) { return x.id; }));
        return;
      }
      /* Chuva de Balas (AS4): os pacotes sacrificados entram ANTES da
         rolagem; a pergunta vem uma vez só (extras.as4 marca a resposta). */
      if (global.RAMAFichaArquivo4 && !(extras && extras.as4)) {
        global.RAMAFichaArquivo4.antesDoDano(ctx, arma, function (maisDados, notasAs4) {
          SecaoInventarioOrdem.rolarDano(ctx, arma, critico, alternativo, modo, Object.assign({}, extras || {}, { as4: { dados: maisDados, notas: notasAs4 } }));
        });
        return;
      }
      var as4 = (extras && extras.as4) || { dados: 0, notas: [] };
      var ef = R.armaEfetiva(ordemDe(ctx), ctx.ficha.inventario, arma, ctx.ficha.pericias, { municoes: extras.municoes });
      var dano = alternativo && ef.alternativo ? ef.alternativo.dano : ef.dano;
      var escolhaD6 = 0;
      var nota = "";

      /* Arma de dano variável (Arcabuz dos Moretti): 1d6 escolhe o dano
         da tabela, pelo mesmo motor. */
      if (!dano && ef.tabelaD6) {
        var d6 = D.rolar("1d6");
        escolhaD6 = d6.principal;
        dano = ef.tabelaD6[d6.principal - 1];
      }
      if (!dano) { UI.avisoErro(arma.nome + " não tem dano configurado."); return; }
      if (modo === "rajada") {
        var comContagem = global.RAMAOrdemConsumo && global.RAMAOrdemConsumo.ligada(ordemDe(ctx), "contagemMunicao");
        dano = R.aumentarDados(dano, comContagem ? 2 : 1);
        nota = comContagem ? "Rajada: +2 dados de dano (contagem de munição, OPRPG p. 174)." : "Rajada: +1 dado de dano (OPRPG p. 59).";
      } else if (modo === "doisCanos") {
        dano = "6d6";
        nota = "Dois canos: dano 6d6.";
      }
      if (as4.dados) dano = R.aumentarDados(dano, as4.dados);

      /* Frase de Efeito (AS3 p. 119): o multiplicador guardado no crítico. */
      var multFrase = global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.multiplicadorNoDano(ctx, !!critico) : 0;
      var r = D.dano({
        nome: arma.nome,
        dano: dano,
        danoExtra: ef.danoExtraManual,
        critico: !!critico,
        multiplicador: multFrase || ef.multiplicador,
        extraMultiplica: ef.extraMultiplica,
      });
      if (!r.ok) { UI.avisoErro("O dano de " + arma.nome + " (" + dano + ") não é válido."); return; }
      var notasAS2 = global.RAMAFichaArquivo2 ? global.RAMAFichaArquivo2.noDano(ctx, arma, r, ef, extras) : [];
      if (multFrase) notasAS2.push("Frase de Efeito: multiplicador ×" + multFrase + ".");
      if (global.RAMAFichaArquivo3) notasAS2 = notasAS2.concat(global.RAMAFichaArquivo3.noDano(ctx, arma, r, ef));
      /* Arquivos Secretos 9: Metralhar Tudo armado (+2d8), alvo-prioritário. */
      if (global.RAMAFichaArquivo9) notasAS2 = notasAS2.concat(global.RAMAFichaArquivo9.noDano(ctx, arma, r, ef));
      notasAS2 = notasAS2.concat(as4.notas || []);
      /* Ácido Corrosivo (AS5): os bônus já estão na conta; o tipo vira químico. */
      if (ef.acido) notasAS2.push(ef.acido);
      /* Arquivos Secretos 7 · Ser Testado (Sangue): dados de Sangue a mais,
         fora da multiplicação do crítico. */
      var extra7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.danoExtraDoAtaque(ctx, ordemDe(ctx)) : null;
      if (extra7) {
        var d7 = D.dano({ nome: arma.nome, dano: extra7.expressao, danoExtra: "", critico: false });
        if (d7 && d7.ok) {
          r.parcelas.push({ rotulo: extra7.rotulo, valor: d7.total });
          r.total += d7.total;
          notasAS2.push(extra7.rotulo + ": " + d7.total + " de dano de Sangue (não multiplica no crítico).");
        }
      }

      /* Atributo e modificações: parcelas próprias, fora da multiplicação
         do crítico, como qualquer bônus numérico (OPRPG p.54). */
      R.rolarConta(ef.extra).parcelas.forEach(function (x) {
        if (!x.valor) return;
        r.parcelas.push({ rotulo: x.rotulo, valor: x.valor });
        r.total += x.valor;
      });

      global.RAMARolagens.mostrar(r, {
        nome: arma.nome + (critico ? " · Dano crítico" : " · Dano") +
          (alternativo && ef.alternativo ? " (" + ef.alternativo.rotulo + ")" : "") +
          (escolhaD6 ? " · 1d6 = " + escolhaD6 + " → " + dano : ""),
        critico: !!critico,
        notas: (nota ? [nota] : []).concat(notasAS2),
        acoes: (global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.acoesNoDano(ctx, arma, r) : [])
          .concat(global.RAMAFichaArquivo4 ? global.RAMAFichaArquivo4.acoesNoDano(ctx, arma, r) : [])
          .concat(global.RAMAFichaArquivo9 ? global.RAMAFichaArquivo9.acoesNoDano(ctx, arma, r) : [])
          .concat(global.RAMAFichaHabilidadesClasse ? global.RAMAFichaHabilidadesClasse.acoesNoDano(ctx, arma, r) : []),
      });
    },

    campos: function (ctx, atual) {
      var d = I.dadosDoItem(atual);

      var espacos = UI.campo({
        rotulo: "Espaços por unidade", valor: d.espacos === null ? "" : String(d.espacos).replace(".", ","), limite: 8,
        dica: String(I.espacosPadrao(atual.tipo)),
        ajuda: "Vazio usa o padrão do livro: 1 espaço. Duas mãos e proteção leve: 2. Proteção pesada: 5. Aceita qualquer número, como 0,5 ou 0,1.",
      });
      var quantidade = UI.campo({
        rotulo: "Quantidade", valor: String(d.quantidade), limite: 3,
        ajuda: "Unidades deste item. Cada unidade conta contra o limite da categoria.",
      });
      var categoria = UI.campo({
        rotulo: "Categoria (0 a IV)", tipo: "selecao", valor: d.categoria === null ? "" : String(d.categoria),
        opcoes: [{ valor: "", rotulo: "Não informada" }].concat(C.CATEGORIAS_ITEM.map(function (c) {
          return { valor: String(c.valor), rotulo: "Categoria " + c.rotulo };
        })),
        ajuda: "A categoria do livro, antes de qualquer redução por habilidade.",
      });
      var grupo = UI.campo({
        rotulo: "Grupo", tipo: "selecao", valor: d.grupo,
        opcoes: I.GRUPOS.map(function (g) { return { valor: g.valor, rotulo: g.rotulo }; }),
        ajuda: "Usado por habilidades como Remendão (equipamento geral) e Ferramentas Paranormais (item paranormal).",
      });
      var capacidade = UI.campo({
        rotulo: "Aumenta a capacidade em (espaços)", valor: String(d.capacidade || 0), limite: 2,
        ajuda: "Para itens como a Mochila Militar (+2). Conta uma vez por item.",
      });

      var elementos = [
        el("h4.t-secao", { texto: "Ordem Paranormal" }),
        el("div.editar-grade", {}, [espacos, quantidade]),
        el("div.editar-grade", {}, [categoria, grupo]),
        capacidade,
      ];

      /* ---- arma: como ela ataca ---- */
      var camposArma = null;
      if (atual.tipo === "arma") {
        var a = d.arma || {};
        var opcoes = function (mapa, vazio) {
          return [{ valor: "", rotulo: vazio }].concat(Object.keys(mapa).map(function (k) { return { valor: k, rotulo: mapa[k] }; }));
        };
        var nomes = IT() ? IT() : { PROFICIENCIAS: {}, TIPOS_ARMA: {}, EMPUNHADURAS: {}, ROTULO_ALCANCE: {} };
        camposArma = {
          pericia: UI.campo({
            /* Sem perícia conhecida fica "Não informada": salvar o editor
               de uma arma antiga não pode escolher Luta por ela. */
            rotulo: "Perícia de ataque", tipo: "selecao", valor: R.periciaDaArma(atual, ctx.ficha.pericias) || "",
            opcoes: [{ valor: "", rotulo: "Não informada" }].concat(C.PERICIAS.map(function (p) { return { valor: p.chave, rotulo: p.nome }; })),
            ajuda: "Corpo a corpo ataca com Luta; à distância, com Pontaria (OPRPG p.54). Grau e poderes da perícia entram no botão Ataque.",
          }),
          proficiencia: UI.campo({ rotulo: "Proficiência", tipo: "selecao", valor: a.proficiencia || "", opcoes: opcoes(nomes.PROFICIENCIAS, "Não informada") }),
          tipoArma: UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: a.tipo || "", opcoes: opcoes(nomes.TIPOS_ARMA, "Não informado") }),
          empunhadura: UI.campo({ rotulo: "Empunhadura", tipo: "selecao", valor: a.empunhadura || "", opcoes: opcoes(nomes.EMPUNHADURAS, "Não informada") }),
          alcance: UI.campo({ rotulo: "Alcance", tipo: "selecao", valor: a.alcance || "", opcoes: opcoes(nomes.ROTULO_ALCANCE, "Sem alcance") }),
          tipoDano: UI.campo({ rotulo: "Tipo de dano", valor: a.tipoDano || "", limite: 20, dica: "Corte, Balístico…" }),
          municao: UI.campo({ rotulo: "Munição", valor: a.municao || "", limite: 80, dica: "Balas curtas…" }),
          atributoDano: UI.campo({
            rotulo: "Atributo somado ao dano", tipo: "selecao", valor: a.atributoDano || "",
            opcoes: [
              { valor: "", rotulo: "Nenhum (disparo e fogo)" },
              { valor: "for", rotulo: "Força (corpo a corpo e arremesso)" },
              { valor: "melhor", rotulo: "O maior entre Força e Agilidade (arma ágil)" },
              { valor: "agi", rotulo: "Agilidade" },
            ],
          }),
          agil: a.agil === true,
          automatica: a.automatica === true,
        };
        var marcaAgil = el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: camposArma.agil, onchange: function (ev) { camposArma.agil = ev.target.checked; } }),
          el("span", { texto: "Arma ágil (pode usar Agilidade no ataque)" }),
        ]);
        var marcaAutomatica = el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: camposArma.automatica, onchange: function (ev) { camposArma.automatica = ev.target.checked; } }),
          el("span", { texto: "Automática (rajadas)" }),
        ]);
        elementos.push(el("h4.t-secao", { texto: "Como a arma ataca" }));
        elementos.push(camposArma.pericia);
        elementos.push(el("div.editar-grade", {}, [camposArma.proficiencia, camposArma.tipoArma]));
        elementos.push(el("div.editar-grade", {}, [camposArma.empunhadura, camposArma.alcance]));
        elementos.push(el("div.editar-grade", {}, [camposArma.tipoDano, camposArma.municao]));
        elementos.push(camposArma.atributoDano);
        elementos.push(el("div.faixa", {}, [marcaAgil, marcaAutomatica]));
      }

      /* ---- proteção: vestida ou escudo ---- */
      var campoProtecao = null;
      if (atual.tipo === "armadura") {
        campoProtecao = UI.campo({
          rotulo: "Tipo de proteção", tipo: "selecao", valor: d.protecao ? d.protecao.tipo : "",
          opcoes: [
            { valor: "", rotulo: "Não informado (conta como vestida)" },
            { valor: "leve", rotulo: "Proteção leve" },
            { valor: "pesada", rotulo: "Proteção pesada (−5 nas perícias de carga, em uso)" },
            { valor: "escudo", rotulo: "Escudo (acumula com a proteção)" },
          ],
        });
        elementos.push(campoProtecao);
      }

      /* ---- modificações e maldições aplicadas ---- */
      var modificacoes = (d.modificacoes || []).map(function (m) { return JSON.parse(JSON.stringify(m)); });
      var listaMods = el("div.pilha--curta", { class: "pilha" });
      function pintarMods() {
        U.trocar(listaMods, modificacoes.length
          ? modificacoes.map(function (m) {
              return el("div.faixa.faixa--entre.item-modificacao", {}, [
                el("span.t-mini", { texto: m.nome + (m.natureza === "maldicao" ? " (maldição)" : " (modificação)") + (m.resumo ? " — " + m.resumo : "") }),
                el("button.r-botao.r-botao--mini.r-botao--perigo", {
                  type: "button", texto: "Remover", "aria-label": "Remover " + m.nome + " deste item",
                  onclick: function () {
                    modificacoes = modificacoes.filter(function (x) { return x.id !== m.id; });
                    pintarMods();
                  },
                }),
              ]);
            })
          : [el("p.t-mini", { texto: "Nenhuma. Aplique pelo menu do item, em “Modificações e maldições…”." })]);
      }
      /* As diferenças que a importação do CRIS gravou no item (ataque,
         dano, Defesa, espaços…): editáveis; zero tira a parcela. */
      var AJ_ROTULOS = { categoria: "Categoria", espacos: "Espaços", defesa: "Defesa", ataque: "Bônus no teste de ataque", dano: "Dano (parte fixa)", dadosDano: "Dados de dano", margem: "Margem de ameaça", multiplicador: "Multiplicador de crítico" };
      var ajImp = d.ajustesImportados && typeof d.ajustesImportados === "object" ? d.ajustesImportados : null;
      var camposAjuste = null, motivoAjuste = null;
      if (ajImp) {
        var dimensoes = ["categoria", "espacos"].concat(atual.tipo === "arma" ? ["ataque", "dano", "dadosDano", "margem", "multiplicador"] : []).concat(atual.tipo === "armadura" ? ["defesa"] : []);
        Object.keys(ajImp).forEach(function (k) { if (k !== "motivo" && dimensoes.indexOf(k) < 0) dimensoes.push(k); });
        camposAjuste = {};
        dimensoes.forEach(function (k) {
          camposAjuste[k] = UI.campo({ rotulo: AJ_ROTULOS[k] || k, tipo: "numero", valor: String(ajImp[k] || 0), limite: 4 });
        });
        motivoAjuste = UI.campo({ rotulo: "Motivo", valor: ajImp.motivo || "", limite: 300 });
        elementos.push(el("h4.t-secao", { texto: "Ajustes da importação (CRIS)" }));
        elementos.push(el("p.t-mini", { texto: "Diferenças entre o item no CRIS e a conta do R.A.M.A., somadas como parcela. Corrija ou zere o que não fizer mais sentido." }));
        elementos.push(el("div.editar-grade", {}, Object.keys(camposAjuste).map(function (k) { return camposAjuste[k]; })));
        elementos.push(motivoAjuste);
      }

      if (atual.id && (modificacoes.length || atual.tipo === "arma" || atual.tipo === "armadura")) {
        pintarMods();
        elementos.push(el("h4.t-secao", { texto: "Modificações e maldições" }));
        elementos.push(listaMods);
      }

      return {
        elementos: elementos,
        coletar: function () {
          var ok = true;
          var rE = I.validarEspacos(espacos.entrada.value);
          espacos.marcarErro(rE.ok ? "" : rE.mensagem); if (!rE.ok) ok = false;
          var rQ = I.validarQuantidade(quantidade.entrada.value);
          quantidade.marcarErro(rQ.ok ? "" : rQ.mensagem); if (!rQ.ok) ok = false;
          var rC = I.validarCapacidadeItem(capacidade.entrada.value);
          capacidade.marcarErro(rC.ok ? "" : rC.mensagem); if (!rC.ok) ok = false;
          if (!ok) return null;

          /* O que o editor não mostra — fonte, marcadores, elemento,
             dados especiais da arma — continua como estava. */
          var saida = Object.assign({}, d, {
            espacos: rE.valor,
            quantidade: rQ.valor,
            categoria: categoria.entrada.value === "" ? null : parseInt(categoria.entrada.value, 10),
            grupo: grupo.entrada.value,
            capacidade: rC.valor,
            /* Editar a proteção não a tira de uso. */
            emUso: d.emUso === true,
          });
          if (!saida.emUso) delete saida.emUso;

          if (camposArma) {
            var arma = Object.assign({}, d.arma || {}, {
              proficiencia: camposArma.proficiencia.entrada.value || undefined,
              tipo: camposArma.tipoArma.entrada.value || undefined,
              empunhadura: camposArma.empunhadura.entrada.value || undefined,
              alcance: camposArma.alcance.entrada.value || undefined,
              tipoDano: camposArma.tipoDano.entrada.value.trim() || undefined,
              municao: camposArma.municao.entrada.value.trim() || undefined,
              atributoDano: camposArma.atributoDano.entrada.value || undefined,
              agil: camposArma.agil || undefined,
              automatica: camposArma.automatica || undefined,
            });
            saida.arma = arma;
            saida.pericia = camposArma.pericia.entrada.value || undefined;
          }
          if (campoProtecao) {
            if (campoProtecao.entrada.value) saida.protecao = { tipo: campoProtecao.entrada.value };
            else delete saida.protecao;
          }
          if (modificacoes.length) saida.modificacoes = modificacoes;
          else delete saida.modificacoes;
          if (camposAjuste) {
            var aj = {};
            Object.keys(camposAjuste).forEach(function (k) {
              var v = parseInt(String(camposAjuste[k].entrada.value).replace("−", "-"), 10);
              if (isFinite(v) && v) aj[k] = v;
            });
            if (Object.keys(aj).length) { aj.motivo = motivoAjuste.entrada.value.trim().slice(0, 300) || "Importação: diferença observada"; saida.ajustesImportados = aj; }
            else delete saida.ajustesImportados;
          }
          return saida;
        },
      };
    },
  };

  /* =================================================================
     HABILIDADES — o complemento de Ordem
     -----------------------------------------------------------------
     A aba Habilidades é a universal, com a árvore de habilidades que a
     mesa cria à mão. Numa ficha de Ordem a MESMA lista abre com o que as
     regras entregaram: habilidades automáticas, poderes da trilha e
     poderes escolhidos na Progressão. Um painel só, sem separar.
     ================================================================= */

  /* =================================================================
     ORGANIZAÇÃO DAS LISTAS
     -----------------------------------------------------------------
     Habilidades, Rituais e Inventário ordenam a exibição por um de
     quatro modos (U.ordenarLista): personalizada, de adição, A–Z e
     Z–A. O modo é da FICHA — fica em `ordem.organizacao` e vale em
     qualquer aparelho. Só a tela ordena; nada na lista guardada é
     reescrito por escolher um modo. As três abas são compartilhadas com
     a ficha universal e perguntam aqui se há um modo a aplicar.
     ================================================================= */

  var Organizacao = {
    ativa: function (ctx) {
      return !!(ctx && ctx.ficha && global.RAMAFicha && global.RAMAFicha.ehDeOrdem(ctx.ficha));
    },

    dados: function (o) {
      var org = o.organizacao;
      if (!org || !org.habilidades || !org.rituais || !org.inventario || !org.pericias ||
          !org.habilidades.lugares || !org.habilidades.ordem || !Array.isArray(org.rituais.criterios)) {
        o.organizacao = R.normalizarOrganizacao(o.organizacao);
      }
      return o.organizacao;
    },

    /* Arrastar muda a ordem PERSONALIZADA. Com um modo automático na
       tela, o arraste não é aceito para depois ser desfeito: a alça
       fica desligada e a barra oferece trocar de modo. */
    podeArrastar: function (ctx, aba) {
      if (!ctx.emEdicao()) return false;
      return Organizacao.modo(ctx, aba) === "personalizada";
    },

    /* Os critérios de círculo e elemento da aba Rituais, na ordem de
       prioridade. */
    criterios: function (ctx) {
      if (!Organizacao.ativa(ctx)) return [];
      return Organizacao.dados(ordemDe(ctx)).rituais.criterios.slice();
    },

    definirCriterios: function (ctx, lista) {
      var org = Organizacao.dados(ordemDe(ctx));
      var limpa = (lista || []).filter(function (c, i, xs) { return R.CRITERIOS_DE_RITUAL.indexOf(c) >= 0 && xs.indexOf(c) === i; });
      if (JSON.stringify(limpa) === JSON.stringify(org.rituais.criterios)) return;
      org.rituais.criterios = limpa;
      ctx.alterou();
      ctx.redesenhar();
    },

    modo: function (ctx, aba) {
      if (!Organizacao.ativa(ctx)) return "personalizada";
      var org = Organizacao.dados(ordemDe(ctx));
      return U.modoDeOrdem(org[aba] && org[aba].modo);
    },

    definir: function (ctx, aba, modo) {
      var org = Organizacao.dados(ordemDe(ctx));
      if (org[aba].modo === modo) return;
      org[aba].modo = U.modoDeOrdem(modo);
      ctx.alterou();
      ctx.redesenhar();
      /* Redesenhar recria o seletor: o foco volta para ele, para quem
         troca de modo pelo teclado não se perder na página. */
      var novo = document.querySelector('[data-ordenacao="' + aba + '"] select');
      if (novo) novo.focus();
    },

    barra: function (ctx, aba) {
      if (!Organizacao.ativa(ctx)) return null;
      var modo = Organizacao.modo(ctx, aba);
      return el("div.pilha--curta", { class: "pilha" }, [
        el("div.ordenacao-barra", { dataset: { ordenacao: aba } }, [
          UI.seletorDeOrdem({
            valor: modo,
            rotulo: aba === "rituais" ? "Ordem base" : "Ordenar",
            aoMudar: function (m) { Organizacao.definir(ctx, aba, m); },
          }),
          aba === "rituais" ? Organizacao.controlesDeCriterio(ctx) : null,
        ]),
        Organizacao.avisoDeArraste(ctx, aba, modo),
        modo === "adicao" ? el("span.t-mini", { texto: "O mais antigo primeiro. O que entrou antes da v2.7 vem no topo, na ordem guardada." }) : null,
      ]);
    },

    /* O que o modo de agora permite fazer com a alça — e, num modo
       automático, o comando para voltar à ordem personalizada. Trocar
       de modo não apaga a ordem personalizada guardada. */
    avisoDeArraste: function (ctx, aba, modo) {
      if (!ctx.emEdicao()) return null;
      if (modo === "personalizada") {
        return el("span.t-mini", {
          texto: aba === "rituais" && Organizacao.criterios(ctx).length
            ? "Arraste pela alça para mudar a ordem dentro de cada grupo; círculo e elemento vêm do ritual, e Conhecidos, Grimório e Registros não trocam entre si."
            : "Arraste pela alça para mudar esta ordem — ou, com o foco na alça, use ↑ e ↓. Subir e Descer continuam no menu de cada um.",
        });
      }
      return el("div.ordenacao-arrastar", {}, [
        el("span.t-mini", { texto: "Esta ordem é automática. Para arrastar, use a ordem personalizada — ela continua guardada como estava." }),
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Usar ordem personalizada",
          onclick: function () { Organizacao.definir(ctx, aba, "personalizada"); },
        }),
      ]);
    },

    /* Círculo e elemento: dois interruptores independentes, e a ordem de
       prioridade quando os dois estão ligados — o primeiro agrupa, o
       segundo organiza dentro de cada grupo. O padrão de prioridade é o
       círculo. */
    controlesDeCriterio: function (ctx) {
      var atuais = Organizacao.criterios(ctx);
      function alternar(c) {
        var novos = atuais.indexOf(c) >= 0
          ? atuais.filter(function (x) { return x !== c; })
          : (c === "circulo" ? ["circulo"].concat(atuais) : atuais.concat(["elemento"]));
        Organizacao.definirCriterios(ctx, novos);
        var botao = document.querySelector('[data-foco="criterio-' + c + '"]');
        if (botao) botao.focus();
      }
      var botoes = el("span.filtros__grupo", { role: "group", "aria-label": "Agrupar rituais por" }, [
        el("span.ordenacao__rotulo", { texto: "Agrupar" }),
      ].concat(["circulo", "elemento"].map(function (c) {
        return el("button.filtro", {
          type: "button",
          "aria-pressed": String(atuais.indexOf(c) >= 0),
          dataset: { foco: "criterio-" + c },
          texto: c === "circulo" ? "Círculo" : "Elemento",
          onclick: function () { alternar(c); },
        });
      })));
      if (atuais.length < 2) return botoes;
      return el("span.faixa", {}, [
        botoes,
        el("label.ordenacao", {}, [
          el("span.ordenacao__rotulo", { texto: "Prioridade" }),
          el("select.r-selecao.ordenacao__selecao", {
            "aria-label": "Qual critério agrupa primeiro",
            dataset: { foco: "criterio-prioridade" },
            onchange: function (ev) {
              Organizacao.definirCriterios(ctx, ev.target.value === "elemento" ? ["elemento", "circulo"] : ["circulo", "elemento"]);
              var s = document.querySelector('[data-foco="criterio-prioridade"]');
              if (s) s.focus();
            },
          }, [
            el("option", { value: "circulo", selected: atuais[0] === "circulo", texto: "Círculo, depois elemento" }),
            el("option", { value: "elemento", selected: atuais[0] === "elemento", texto: "Elemento, depois círculo" }),
          ]),
        ]),
      ]);
    },
  };

  var SecaoHabilidadesOrdem = {
    aba: function (ctx) {
      var dasRegras = poderesDasRegras(ctx, ordemDe(ctx), calculo(ctx));
      /* Arquivos Secretos 2: Intenção, forma suprema e o Hexatombe. */
      var topo2 = global.RAMAFichaArquivo2 ? global.RAMAFichaArquivo2.painel(ctx) : null;
      /* Arquivos Secretos 3: cronologia, sacrifício, regras e itens. */
      var topo3 = global.RAMAFichaArquivo3 ? global.RAMAFichaArquivo3.painel(ctx) : null;
      /* Arquivos Secretos 4: missão, rituais guardados, chamariz, timers. */
      var topo4 = global.RAMAFichaArquivo4 ? global.RAMAFichaArquivo4.painel(ctx) : null;
      /* Arquivos Secretos 5: rodada, o que foi recebido de aliados,
         Transmissão, selos e o que está valendo na cena. */
      var topo5 = global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.painel(ctx) : null;
      /* Arquivos Secretos 6: Salto de Dados, Grilhões, Hesitação Forçada,
         o recebido de Grão-Mestre e o rebote do Aplicador. */
      var topo6 = global.RAMAFichaArquivo6 ? global.RAMAFichaArquivo6.painel(ctx) : null;
      var topos = [topo2, topo3, topo4, topo5, topo6].filter(Boolean);
      dasRegras.topo = topos.length > 1 ? U.el("div.pilha--curta", { class: "pilha" }, topos) : (topos[0] || null);
      return global.RAMASecaoHabilidades.aba(ctx, dasRegras);
    },
  };

  /* =================================================================
     AUXILIARES
     ================================================================= */

  /* Uma mudança nas escolhas muda os máximos. Os recursos gastos são
     aparados para baixo quando o máximo cai — e NUNCA repostos quando
     ele sobe. */
  /* v2.46: uma mudança no bloco de Ordem refaz o bloco superior e a
     seção aberta (os dois leem o mesmo cálculo, feito uma vez no ciclo);
     cabeçalho, avisos e a tira de abas ficam. */
  /* v9.15: as cópias Homebrew da ficha e a atualização de versão. */
  function painelVersoesHomebrew(ctx, o) {
    var HO = global.RAMAOrdemHomebrew, V = global.RAMAHomebrewVersoes;
    if (!HO || !HO.copiasDaFicha || !V || !HO.copiasDaFicha(o).length) return null;
    return el("section.pilha--curta", { class: "pilha", "aria-label": "Homebrew desta ficha" }, [
      el("h3.t-secao", { texto: "Homebrew desta ficha" }),
      V.painel({
        copias: function () { return HO.copiasDaFicha(ordemDe(ctx)); },
        carregar: function () { return HO.carregarBiblioteca(true); },
        novas: function (bib) { return HO.versoesNovas(ordemDe(ctx), bib); },
        aplicar: function (item) { HO.atualizarVersao(ordemDe(ctx), item); var cl = C.classe(ordemDe(ctx).classe); if (cl) ctx.ficha.classe = cl.nome;
          aoMudarOrdem(ctx);
          var paradas = item.tipo === "poder" ? E.independentesParadas(ordemDe(ctx), item.def.chave) : 0;
          if (paradas) UI.avisoAtencao(item.def.nome + " não se repete mais. " + (paradas === 1 ? "Uma aquisição ficou guardada, sem valer: decida" : paradas + " aquisições ficaram guardadas, sem valer: decida") + " na Progressão.");
        },
        podeEditar: !ctx.podeEditar || !!ctx.podeEditar(),
      }),
    ]);
  }

  function aoMudarOrdem(ctx) {
    var o = ordemDe(ctx);
    R.aparar(o, R.maximosDosRecursos(o));
    ctx.alterou();
    atualizarEstadoDeJogo(ctx);
    /* Um avanço REAL (NEX, nível, PP, estágio) pode disparar o plano
       ativo da Ramificação — só no navegador do dono, e só se passou do
       que já foi conferido. */
    if (global.RAMAFichaRamificacao) global.RAMAFichaRamificacao.aoMudarOrdem(ctx);
  }

  function atualizarEstadoDeJogo(ctx) {
    if (ctx.atualizar) { ctx.atualizar(); if (ctx.atualizarTitulo) ctx.atualizarTitulo(); }
    else ctx.redesenhar();
  }

  function siglaDe(chave) {
    var a = C.ATRIBUTOS.filter(function (x) { return x.chave === chave; })[0];
    return a ? a.sigla : chave;
  }

  /* Rolar uma perícia pela chave, com o nome que o resultado mostra —
     as trocas de perícia dos poderes de origem usam (ficha-origens.js). */
  global.RAMAOrdemRolarPericia = function (ctx, chave, rotulo) {
    var o = ordemDe(ctx);
    var p = C.pericia(chave);
    if (!p) return;
    rolarPericia(ctx, o, Object.assign({}, p, { nome: rotulo || p.nome }), R.dadoDePericia(o, chave),
      R.bonusDePericia(o, chave, ctx.ficha.inventario), R.atributoDaPericia(o, chave));
  };

  global.RAMASecaoOrdemGeral = SecaoGeral;
  global.RAMASecaoOrdemPericias = SecaoPericias;
  global.RAMASecaoOrdemProgressao = SecaoProgressao;
  global.RAMASecaoOrdemRegras = SecaoRegras;
  global.RAMASecaoOrdemInventario = SecaoInventarioOrdem;
  global.RAMASecaoOrdemHabilidades = SecaoHabilidadesOrdem;
  global.RAMAOrdemOrganizacao = Organizacao;
  /* Para a exportação: as habilidades das regras, com a versão
     personalizada de cada uma (quando há). */
  global.RAMAOrdemHabilidadesDaFicha = function (o, inventario) {
    var c = R.calcular(o, inventario);
    if (!c.estado || (!C.classe(o.classe) && !C.origem(o.origem))) return [];
    return aquisicoesDasRegras(o, c.estado).ativas.map(function (aq) {
      return { aq: aq, pz: PZ() ? PZ().daAquisicao(o, aq.id) : null };
    });
  };
})(window);
