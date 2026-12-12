/* =====================================================================
   R.A.M.A. — ficha · bloco superior e aba Geral
   ---------------------------------------------------------------------
   Foto, atributos, status e defesa ficam sempre à vista, acima das
   abas. É o que a mesa consulta e mexe a cada turno: esconder PV atrás
   de uma aba custaria um clique em toda perda de vida.

   A separação entre os dois modos aparece inteira aqui:

     normal  — clicar num atributo ROLA. O valor e o dado são leitura.
               Nos status, só o ATUAL se mexe.
     edição  — nada rola. Tudo vira campo: valor, dado, nome, máximo, e
               atributos e status podem nascer e morrer.

   O valor e o dado de um atributo são informações DIFERENTES. Vigor 2
   não quer dizer 2d20 — pode ser um Vigor 2 que rola 3d20. Por isso
   são dois campos, e não um só derivando do outro.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var F = global.RAMAFicha;
  var V = global.RAMAValidacao;
  var D = global.RAMADados;
  var T = global.RAMATestes;
  var A = global.RAMARegrasDeTeste;
  var el = U.el;

  /* Um número DIGITADO num campo que a Progressão personalizada também
     altera vale como total dali em diante: desfazer uma compra anterior
     não tira dele o que ela tinha somado. Os botões − e + são ajuste
     relativo e não passam por aqui. */
  function totalDigitado(ctx, obj, chave) {
    var P = global.RAMAProgressao;
    if (P && P.marcarTotal) P.marcarTotal(ctx.ficha, obj, chave);
  }

  /* =================================================================
     BLOCO SUPERIOR
     ================================================================= */

  function blocoSuperior(ctx) {
    var temBlocos = ["atributos", "status", "defesa"].some(function (k) { return F.moduloAtivo(ctx.ficha, k); });
    return el("div.ficha-geral", { class: temBlocos ? "" : "ficha-geral--sem-modulos" }, [
      el("div.ficha-identidade", {}, [foto(ctx), identidade(ctx)]),
      temBlocos ? el("div.pilha--larga", { class: "pilha" }, [
        F.moduloAtivo(ctx.ficha, "atributos") ? UI.painel("Atributos", atributos(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Atributo", onclick: function () { novoAtributo(ctx); },
          }),
        ] : null }) : null,
        F.moduloAtivo(ctx.ficha, "status") ? UI.painel("Status", status(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Status", onclick: function () { novoStatus(ctx); },
          }),
        ] : null }) : null,
        F.moduloAtivo(ctx.ficha, "defesa") ? UI.painel("Defesa", defesa(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Campo", onclick: function () { novoCampoDeDefesa(ctx); },
          }),
        ] : null }) : null,
      ]) : null,
    ]);
  }

  /* =================================================================
     FOTO
     ================================================================= */

  /* v9.13: a foto é o RETRATO EM USO (js/retratos.js) — o do conjunto
     ativo, pelo estado da ficha ou fixado —, e a foto de sempre enquanto
     ele não chega ou quando não há conjunto. No modo edição, clicar na
     foto abre Retratos do personagem. */
  function foto(ctx) {
    var caixa = el("div.ficha-foto", { dataset: { retratoFicha: "1" } });
    var RT = global.RAMARetratos;
    var edicao = ctx.emEdicao() && ctx.podeEditar && ctx.podeEditar();
    var botao = edicao ? el("button.ficha-foto__trocar", {
      type: "button",
      texto: RT ? "Retratos" : (ctx.foto ? "Trocar foto" : "Adicionar foto"),
      "aria-label": RT ? "Retratos do personagem" : null,
      onclick: function () { if (RT) RT.abrir(ctx); else trocarFoto(ctx); },
    }) : null;
    var vazio = function () { return el("div.ficha-foto__vazio", {}, [UI.marca(48)]); };

    if (RT && global.RAMAImagensFicha) {
      RT.preencher(ctx, caixa, { vazio: vazio, extras: botao ? [botao] : [] });
    } else {
      caixa.appendChild(ctx.foto ? el("img", { src: ctx.foto, alt: "Foto de " + ctx.ficha.nome }) : vazio());
      if (botao) caixa.appendChild(botao);
    }
    if (edicao && RT) {
      caixa.classList.add("ficha-foto--clicavel");
      caixa.addEventListener("click", function (ev) { if (ev.target === caixa || ev.target.tagName === "IMG") RT.abrir(ctx); });
    }
    return caixa;
  }

  /* A foto anda fora da ficha e sobe sozinha — com o editor de recorte
     aberto (v2.27): só em "Usar imagem", e uma falha mantém o
     enquadramento para tentar de novo. */
  async function trocarFoto(ctx) {
    var r = await global.RAMAEditorImagem.escolher("retrato", {
      contexto: "envio da foto",
      aoUsar: function (img) { return global.RAMAApi.salvarFoto(ctx.personagemId, img.imagem); },
    });
    if (!r.ok) return;

    ctx.definirFoto(r.imagem);
    UI.avisoOk("Foto atualizada.");
  }

  /* =================================================================
     IDENTIDADE
     ================================================================= */

  function identidade(ctx) {
    if (!ctx.emEdicao()) {
      return el("div.ficha-identidade__texto", {}, [
        el("dl.r-dados", {}, [
          el("dt", { texto: "Classe" }),
          el("dd", { texto: ctx.ficha.classe || "—" }),
          el("dt", { texto: "Origem" }),
          el("dd", { texto: ctx.ficha.origem || "—" }),
          el("dt", { texto: "Campanha" }),
          el("dd", { texto: ctx.nomeDaCampanha() || "—" }),
        ]),
        atalhoDasSecoes(),
      ]);
    }

    return el("div.pilha--curta", { class: "pilha" }, [
      campoNome(ctx),
      UI.campo({
        rotulo: "Classe", valor: ctx.ficha.classe, limite: 60,
        aoMudar: function (v) { ctx.ficha.classe = U.aparar(v, 60); ctx.alterou(); ctx.atualizarTitulo(); },
      }),
      UI.campo({
        rotulo: "Origem", valor: ctx.ficha.origem, limite: 60,
        aoMudar: function (v) { ctx.ficha.origem = U.aparar(v, 60); ctx.alterou(); ctx.atualizarTitulo(); },
      }),
      campoCampanha(ctx),
    ]);
  }

  /* No celular, atributos, status e defesa vêm antes das abas — e uma
     ficha completa as empurrava para depois da primeira tela. O atalho
     (só na tela estreita) leva à aba aberta, com o foco nela: dali as
     setas trocam de seção como sempre. */
  function atalhoDasSecoes() {
    return el("button.r-botao.r-botao--mini.r-botao--fantasma.ficha-ir-secoes", {
      type: "button", texto: "Ir para as seções ↓", "aria-label": "Ir para as seções da ficha (Perícias, Inventário e as outras abas)",
      onclick: function () {
        var aba = U.$(".ficha-abas [aria-selected=\"true\"]") || U.$(".ficha-abas [role=\"tab\"]");
        if (!aba) return;
        aba.scrollIntoView({ block: "start", behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
        aba.focus({ preventScroll: true });
      },
    });
  }

  function campoNome(ctx) {
    return UI.campo({ rotulo: "Nome", valor: ctx.ficha.nome, limite: 80,
      aoMudar: function (v, entrada) {
        var r = V.nome(v, 80);
        if (!r.ok) { entrada.value = ctx.ficha.nome; UI.avisoErro(r.mensagem); return; }
        ctx.ficha.nome = r.valor; ctx.alterou(); ctx.atualizarTitulo();
      },
    });
  }

  /* =================================================================
     CAMPANHA
     -----------------------------------------------------------------
     O mesmo controle nas fichas universal e de Ordem.

     Só entram as campanhas em que a conta é mestre ou jogadora — é o
     que o servidor aceita. Oferecer uma campanha que a pessoa só
     observa faria a escolha sumir em silêncio na gravação.

     Quem abriu como mestre vê a campanha, mas não troca: para onde o
     personagem vai é decisão do dono. O servidor mantém a campanha de
     uma ficha salva por quem não é dono, com ou sem este controle.
     ================================================================= */

  function campoCampanha(ctx) {
    var atual = ctx.ficha.campanhaId || "";

    if (ctx.ehDono && !ctx.ehDono()) {
      return UI.campo({
        rotulo: "Campanha",
        valor: ctx.nomeDaCampanha() || (atual ? "Campanha atual" : "Sem campanha"),
        desabilitado: true,
        ajuda: "Só o dono do personagem troca a campanha da ficha.",
      });
    }

    /* O sistema de cada campanha vai ao lado do nome (v4.0): uma ficha
       pode entrar numa campanha de outro sistema — ela não muda nada —,
       mas é bom saber antes que as ferramentas daquela mesa são de outro
       jogo. */
    var S = global.RAMASistemas;
    var meuSistema = S ? global.RAMAFicha.sistemaDe(ctx.ficha).id : "";
    var opcoes = [{ valor: "", rotulo: "Sem campanha" }];
    var achouAtual = !atual;
    ctx.campanhas.forEach(function (c) {
      var joga = c.papel === "mestre" || c.papel === "jogador";
      if (!joga && c.id !== atual) return;
      if (c.id === atual) achouAtual = true;
      var sis = S ? S.daCampanha(c) : null;
      var rotulo = sis ? c.nome + " · " + sis.sistema.curto + (sis.id !== meuSistema ? " (outro sistema)" : "") : c.nome;
      opcoes.push({ valor: c.id, rotulo: rotulo });
    });
    /* Uma campanha que não está mais na lista (a pessoa saiu dela) não
       some do seletor: mostrar "Sem campanha" ali seria dizer uma coisa
       e gravar outra. */
    if (!achouAtual) opcoes.push({ valor: atual, rotulo: "Campanha fora do seu alcance" });

    return UI.campo({
      rotulo: "Campanha",
      tipo: "selecao",
      valor: atual,
      opcoes: opcoes,
      ajuda: "Aparecem as campanhas em que você é mestre ou jogador, com o sistema de cada uma. Numa campanha de outro sistema a ficha não muda, mas as ferramentas daquela mesa não valem para ela. Também dá para adicionar pela aba Personagens da campanha.",
      aoMudar: function (v) {
        if (ctx.definirCampanha) ctx.definirCampanha(v);
        else { ctx.ficha.campanhaId = v || null; ctx.alterou(); ctx.atualizarTitulo(); }
      },
    });
  }

  /* =================================================================
     ATRIBUTOS
     ================================================================= */

  function atributos(ctx) {
    if (!ctx.ficha.atributos.length) {
      return el("p.t-mini", { texto: "Nenhum atributo. Acrescente um no modo edição." });
    }

    var grade = el("div.atributos", {}, ctx.ficha.atributos.map(function (a) {
      return ctx.emEdicao() ? atributoEmEdicao(ctx, a) : atributoNormal(ctx, a);
    }));
    /* A explicação da fórmula aparece uma vez, acima da grade: repetida
       em cada coluna estreita, viraria uma parede de texto. */
    if (!ctx.emEdicao()) return grade;
    return el("div.pilha--curta", { class: "pilha" }, [el("p.t-mini.atributos__ajuda", { texto: AJUDA_DA_FORMULA }), grade]);
  }

  function atributoNormal(ctx, a) {
    /* v7.1: com fórmula, a caixa mostra o que ela rola com os valores de
       agora ("2d20 + 3"); com erro, diz isso — e o clique explica. */
    var formula = F.temFormula(a);
    var previa = F.previaDoAtributo(ctx.ficha, a);
    var titulo = formula
      ? (previa.ok ? "Rolar " + previa.texto + " (fórmula: " + a.formula + ")" : "Fórmula com erro: " + previa.mensagem)
      : "Rolar " + a.dado;
    return el("div.atributo", {}, [
      el("button.atributo__caixa", {
        type: "button",
        class: formula && !previa.ok ? "atributo__caixa--erro" : "",
        "aria-label": "Rolar " + a.nome + ", " + (previa.ok ? previa.texto : "fórmula com erro"),
        title: titulo,
        onclick: function () { rolarAtributo(ctx, a); },
      }, [
        el("span.atributo__sigla", { texto: a.sigla }),
        el("span.atributo__valor", { texto: String(a.valor) }),
        el("span.atributo__dado", { class: formula ? "atributo__dado--formula" : "", texto: previa.ok ? previa.texto : "fórmula com erro" }),
      ]),
      el("span.t-mini", { texto: a.nome, estilo: { textAlign: "center" } }),
    ]);
  }

  function rolarAtributo(ctx, a) {
    var r = F.rolarAtributo(ctx.ficha, a);
    if (!r.ok) {
      UI.avisoErro(F.temFormula(a) ? a.nome + ": " + r.mensagem : r.mensagem);
      return;
    }
    global.RAMARolagens.mostrar(r, { nome: a.nome + (F.temFormula(a) ? " (" + a.sigla + ")" : "") });
  }

  /* A fórmula do atributo (v7.1): o mesmo campo das perícias — prévia
     com os valores de agora enquanto digita, erro embaixo sem apagar o
     que foi escrito, e "como os dados contam" quando há fórmula. */
  var AJUDA_DA_FORMULA = "Fórmula (opcional, em cada atributo): vazia, ele rola o dado. Exemplos: @FOR d20 (o valor de FOR como quantidade) · " +
    "1d20 + @FOR · (@FOR/2 + 1)d6 · teto(@AGI/2)d10 + @{Nome do atributo}. @ é o VALOR do atributo; rolar(@AGI) é uma rolagem nova dele e ultimo(@AGI), o último resultado. " +
    "Funções: piso, teto, arred, min, max, abs. Divisões arredondam para baixo no fim. " +
    "“Como os dados contam” vale para o dado e para a fórmula (maior e menor: só o primeiro grupo de dados), e para as perícias que usam o atributo.";
  var ROTULOS_DE_CONTAGEM = {
    maior: "O maior dado",
    menor: "O menor dado",
    soma: "A soma dos dados",
  };

  function campoDaFormula(ctx, a) {
    var previa = el("p.t-mini.atributo__previa", { "aria-live": "polite" });
    var campo = UI.campo({
      rotulo: "Fórmula (opcional)",
      valor: a.formula || "",
      limite: D.MAX_FORMULA,
      dica: "ex.: 1d20 + @" + a.sigla,
      ajuda: "Vazia: rola o dado.",
      aoMudar: function (v) {
        var antes = !!U.aparar(a.formula);
        a.formula = U.aparar(v, D.MAX_FORMULA);
        ctx.alterou();
        if (antes !== !!a.formula) ctx.redesenhar();
      },
    });
    campo.entrada.setAttribute("spellcheck", "false");
    campo.entrada.setAttribute("autocapitalize", "off");

    function atualizar() {
      var texto = U.aparar(campo.entrada.value);
      if (!texto) { campo.marcarErro(""); previa.textContent = ""; return; }
      var r = T.previaDeTexto(ctx.ficha, texto, { atributo: a });
      campo.marcarErro(r.ok ? "" : r.mensagem);
      previa.textContent = r.ok ? "Com os valores de agora: " + r.texto : "";
    }
    campo.entrada.addEventListener("input", atualizar);
    atualizar();

    /* Vale para o dado e para a fórmula: preencher ou apagar a fórmula não
       muda a escolha. */
    var partes = [campo, previa, A.inserirReferencia(ctx, campo), UI.campo({
      rotulo: "Como os dados contam",
      tipo: "selecao",
      valor: F.temFormula(a) ? D.contagemValida(a.contagem) : T.contagemDoDado(a),
      opcoes: D.CONTAGENS.map(function (c) { return { valor: c, rotulo: ROTULOS_DE_CONTAGEM[c] }; }),
      aoMudar: function (v) {
        a.contagem = D.contagemValida(v);
        /* "-2d20" era a escrita de "vale o menor": escolhida aqui a
           contagem, o sinal não manda mais. */
        a.dado = a.dado.replace(/^\s*-/, "");
        ctx.alterou(); ctx.redesenhar();
      },
    }), el("button.r-botao.r-botao--mini", {
      type: "button", texto: "Avançado…" + ((a.regras || []).some(function (r) { return r.ativa; }) ? " (automação ativa)" : ""),
      "aria-label": "Avançado de " + a.nome + ": regras em blocos", onclick: function () { A.abrir(ctx, a, "atributo"); },
    })];
    return el("div.pilha--curta.atributo__formula", { class: "pilha" }, partes);
  }

  function atributoEmEdicao(ctx, a) {
    return el("div.atributo", {}, [
      el("div.atributo__edicao", {}, [
        UI.campo({
          rotulo: "Nome", valor: a.nome, limite: 40,
          aoMudar: function (v) {
            var antigo = a.nome;
            a.nome = U.aparar(v, 40) || a.nome;
            /* As fórmulas que citam o atributo pelo nome acompanham (v2.43). */
            if (antigo !== a.nome) F.renomearReferencia(ctx.ficha, antigo, a.nome);
            ctx.alterou(); ctx.redesenhar();
          },
        }),
        UI.campo({
          rotulo: "Sigla", valor: a.sigla, limite: 6,
          aoMudar: function (v) {
            var antiga = a.sigla;
            a.sigla = (U.aparar(v, 6) || a.sigla).toUpperCase();
            /* "@FOR" nas fórmulas vira a sigla nova (v2.43). */
            if (antiga !== a.sigla) F.renomearReferencia(ctx.ficha, antiga, a.sigla);
            ctx.alterou(); ctx.redesenhar();
          },
        }),
        UI.campo({
          rotulo: "Valor", tipo: "numero", valor: a.valor,
          aoMudar: function (v, entrada) {
            var r = V.valorDeAtributo(v);
            if (!r.ok) { entrada.value = String(a.valor); UI.avisoErro(r.mensagem); return; }
            a.valor = r.valor; totalDigitado(ctx, a, "valor"); ctx.alterou();
          },
        }),
        UI.campo({
          rotulo: "Dado", valor: a.dado, limite: 12, ajuda: F.temFormula(a) ? "Com fórmula, o dado fica guardado e não rola." : "NdX, ex. 2d20 ou -2d20",
          aoMudar: function (v, entrada) {
            var r = V.dado(v);
            if (!r.ok) { entrada.value = a.dado; UI.avisoErro(r.mensagem); return; }
            a.dado = r.valor; entrada.value = r.valor;
            if (/^-/.test(r.valor)) a.contagem = "menor";
            ctx.alterou(); ctx.redesenhar();
          },
        }),
        campoDaFormula(ctx, a),
        el("button.r-botao.r-botao--mini.r-botao--perigo", {
          type: "button", texto: "Remover",
          onclick: function () { removerAtributo(ctx, a); },
        }),
      ]),
    ]);
  }

  function novoAtributo(ctx) {
    ctx.ficha.atributos.push({
      id: U.uuid(),
      natureza: F.NATUREZA.ROLAVEL,
      nome: "Novo atributo",
      sigla: "NOV",
      valor: 0,
      dado: F.DADO_PADRAO,
      formula: "",
      contagem: "maior",
    });
    ctx.alterou();
    ctx.redesenhar();
  }

  async function removerAtributo(ctx, a) {
    /* Uma perícia sem atributo rola no vazio. Melhor dizer quantas
       serão afetadas antes, do que consertar 28 vínculos depois. */
    /* Com fórmula, o vínculo é só rótulo: a perícia fica sem atributo e
       continua rolando. Sem fórmula, vai para o primeiro da lista. */
    var dependentes = ctx.ficha.pericias.filter(function (p) { return p.atributoId === a.id && !F.temFormula(p); });
    var citam = F.formulasQueUsam(ctx.ficha, a);
    var regras = T.regrasQueConsultam(ctx.ficha, a.id);

    if (ctx.ficha.atributos.length <= 1) {
      UI.avisoErro("A ficha precisa de pelo menos um atributo.");
      return;
    }

    var certeza = await UI.confirmar({
      titulo: "Remover " + a.nome + "?",
      texto: [
        dependentes.length
          ? dependentes.length + " perícia(s) usam este atributo e passarão a usar o primeiro da lista."
          : "O atributo será removido da ficha.",
        citam.length
          ? citam.length + " fórmula(s) citam @" + a.sigla + " (" + citam.slice(0, 4).map(function (p) { return p.nome; }).join(", ") + (citam.length > 4 ? "…" : "") + ") e vão parar de rolar até serem corrigidas."
          : "",
        regras.length
          ? regras.length + " regra(s) consultam este atributo (" + regras.slice(0, 4).map(function (r) { return r.nome; }).join(", ") + (regras.length > 4 ? "…" : "") + ") e param de rodar até a condição ser trocada."
          : "",
      ].filter(Boolean).join(" "),
      detalhe: "Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Remover",
      perigo: true,
    });

    if (!certeza) return;

    ctx.ficha.atributos = ctx.ficha.atributos.filter(function (x) { return x.id !== a.id; });
    var primeiro = ctx.ficha.atributos[0].id;

    ctx.ficha.pericias.forEach(function (p) {
      if (p.atributoId === a.id && p.paiId) { p.atributoId = null; A.definirModo(p, "atributo", ""); }
      if (p.atributoId === a.id) p.atributoId = F.temFormula(p) ? null : primeiro;
      if (p.atributosPermitidos) {
        p.atributosPermitidos = p.atributosPermitidos.filter(function (id) { return id !== a.id; });
        if (p.atributosPermitidos.length < 2) delete p.atributosPermitidos;
      }
    });

    ctx.alterou();
    ctx.redesenhar();
  }

  /* =================================================================
     STATUS
     ================================================================= */

  function status(ctx) {
    if (!ctx.ficha.status.length) {
      return el("p.t-mini", { texto: "Nenhum status. Acrescente um no modo edição." });
    }
    return el("div.status-lista", {}, ctx.ficha.status.map(function (s) {
      return ctx.emEdicao() ? statusEmEdicao(ctx, s) : statusNormal(ctx, s);
    }));
  }

  function statusNormal(ctx, s) {
    var resumo = F.resumoDeStatus(s);

    var caixa = el("div.status", { dataset: { nivel: resumo.nivel } }, [
      el("div.status__topo", {}, [
        el("span.status__nome", { texto: s.nome }),
        el("span.status__maximo", { texto: "/ " + s.maximo }),
      ]),
      UI.passo({
        valor: s.atual,
        minimo: -9999,
        maximo: s.maximo > 0 ? s.maximo : 999999,
        rotulo: s.nome,
        aoMudar: function (v, como) {
          s.atual = v;
          if (como && como.digitado) totalDigitado(ctx, s, "atual");
          ctx.alterou();
          /* A barra e o nível acompanham sem redesenhar a ficha
             inteira: redesenhar tiraria o foco de quem está digitando
             no campo ao lado. */
          var novo = F.resumoDeStatus(s);
          caixa.dataset.nivel = novo.nivel;
          var barra = U.$(".status__preenche", caixa);
          if (barra) barra.style.width = novo.porcentagem + "%";
        },
      }),
      el("div.status__barra", { "aria-hidden": "true" }, [
        el("div.status__preenche", { estilo: { width: resumo.porcentagem + "%" } }),
      ]),
    ]);

    return caixa;
  }

  function statusEmEdicao(ctx, s) {
    return el("div.status", {}, [
      UI.campo({
        rotulo: "Nome", valor: s.nome, limite: 40,
        aoMudar: function (v) { s.nome = U.aparar(v, 40) || s.nome; ctx.alterou(); ctx.redesenhar(); },
      }),
      el("div.editar-grade", {}, [
        UI.campo({
          rotulo: "Atual", tipo: "numero", valor: s.atual,
          aoMudar: function (v, entrada) {
            var r = V.valorDeStatus(v);
            if (!r.ok) { entrada.value = String(s.atual); UI.avisoErro(r.mensagem); return; }
            s.atual = r.valor; totalDigitado(ctx, s, "atual"); ctx.alterou();
          },
        }),
        UI.campo({
          rotulo: "Máximo", tipo: "numero", valor: s.maximo,
          aoMudar: function (v, entrada) {
            var r = V.valorDeStatus(v);
            if (!r.ok || r.valor < 0) { entrada.value = String(s.maximo); UI.avisoErro(r.mensagem || "O máximo não pode ser negativo."); return; }
            s.maximo = r.valor; totalDigitado(ctx, s, "maximo"); ctx.alterou();
          },
        }),
      ]),
      el("button.r-botao.r-botao--mini.r-botao--perigo", {
        type: "button", texto: "Remover",
        onclick: function () { removerStatus(ctx, s); },
      }),
    ]);
  }

  function novoStatus(ctx) {
    ctx.ficha.status.push({ id: U.uuid(), nome: "Novo status", atual: 0, maximo: 0 });
    ctx.alterou();
    ctx.redesenhar();
  }

  async function removerStatus(ctx, s) {
    var certeza = await UI.confirmar({
      titulo: "Remover " + s.nome + "?",
      texto: "O status será removido desta ficha.",
      detalhe: "Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Remover",
      perigo: true,
    });
    if (!certeza) return;
    ctx.ficha.status = ctx.ficha.status.filter(function (x) { return x.id !== s.id; });
    ctx.alterou();
    ctx.redesenhar();
  }

  /* =================================================================
     DEFESA
     -----------------------------------------------------------------
     Valores configuráveis, sem fórmula automática. Cada mesa calcula
     defesa de um jeito, e um número calculado sozinho que não bate com
     a mesa é pior do que um número digitado à mão.
     ================================================================= */

  var CAMPOS_DEFESA = [
    { chave: "dt", rotulo: "DT" },
    { chave: "esquiva", rotulo: "Esquiva" },
    { chave: "bloqueio", rotulo: "Bloqueio" },
    { chave: "resistencia", rotulo: "Resistência" },
  ];

  /* v2.45: os quatro de sempre podem sair da tela (o valor fica guardado
     e volta pelo "+ Campo"), e a ficha pode ter campos próprios — nome e
     número, criados e removidos no modo edição. */
  function camposVisiveisDeDefesa(ctx) {
    var d = ctx.ficha.defesa;
    if (!Array.isArray(d.campos)) d.campos = [];
    if (!Array.isArray(d.ocultos)) d.ocultos = [];
    var padrao = CAMPOS_DEFESA.filter(function (c) { return d.ocultos.indexOf(c.chave) < 0; }).map(function (c) {
      return {
        rotulo: c.rotulo, chave: c.chave,
        ler: function () { return d[c.chave]; },
        gravar: function (v) { d[c.chave] = v; },
        alvo: function () { return d; }, chaveDoValor: c.chave,
        remover: function () { d.ocultos.push(c.chave); },
      };
    });
    var proprios = d.campos.map(function (c) {
      return {
        rotulo: c.nome, id: c.id, proprio: true,
        ler: function () { return c.valor; },
        gravar: function (v) { c.valor = v; },
        alvo: function () { return c; }, chaveDoValor: "valor",
        renomear: function (n) { c.nome = n; },
        remover: function () { d.campos = d.campos.filter(function (x) { return x.id !== c.id; }); },
      };
    });
    return padrao.concat(proprios);
  }

  function defesa(ctx) {
    var armaduras = F.defesaDeArmaduras(ctx.ficha.inventario);
    var campos = camposVisiveisDeDefesa(ctx);

    return el("div.pilha--curta", { class: "pilha" }, [
      campos.length ? el("div.defesa", {}, campos.map(function (c) {
        if (!ctx.emEdicao()) {
          return el("div.defesa__item", {}, [
            el("span.t-rotulo", { texto: c.rotulo }),
            el("span.defesa__valor", { texto: String(c.ler()) }),
          ]);
        }
        return el("div.defesa__item.defesa__item--edicao", {}, [
          c.proprio ? UI.campo({
            rotulo: "Nome", valor: c.rotulo, limite: 40,
            aoMudar: function (v, entrada) {
              var n = U.aparar(v, 40);
              if (!n) { entrada.value = c.rotulo; UI.avisoErro("O campo precisa de um nome."); return; }
              c.renomear(n); ctx.alterou();
            },
          }) : null,
          UI.campo({
            rotulo: c.proprio ? "Valor" : c.rotulo, tipo: "numero", valor: c.ler(),
            aoMudar: function (v, entrada) {
              var r = V.inteiroEntre(v, -999, 999, c.rotulo);
              if (!r.ok) { entrada.value = String(c.ler()); UI.avisoErro(r.mensagem); return; }
              c.gravar(r.valor); totalDigitado(ctx, c.alvo(), c.chaveDoValor); ctx.alterou();
            },
          }),
          el("button.r-icone", {
            type: "button", "aria-label": "Remover " + c.rotulo,
            onclick: function () { removerCampoDeDefesa(ctx, c); },
          }, [UI.simbolo("lixeira")]),
        ]);
      })) : el("p.t-mini", {
        texto: ctx.emEdicao() ? "Nenhum campo de defesa. Use “+ Campo” para criar um." : "Nenhum campo de defesa nesta ficha.",
      }),

      /* As armaduras somam um número, mas ele não entra na defesa
         sozinho: quem decide como a armadura conta é a mesa. Fica como
         informação ao lado. */
      armaduras ? el("p.t-mini", {
        texto: "As armaduras no inventário somam " + armaduras + " de defesa. " +
               "Some onde a sua mesa usa — o R.A.M.A. não calcula isso sozinho.",
      }) : null,
    ]);
  }

  /* Os de sempre só saem da tela (o valor fica, e volta pelo "+ Campo");
     um campo criado na ficha é apagado de verdade, e por isso pergunta. */
  async function removerCampoDeDefesa(ctx, c) {
    if (c.proprio) {
      var certeza = await UI.confirmar({
        titulo: "Remover " + c.rotulo + "?",
        texto: "O campo e o valor dele saem desta ficha.",
        rotuloConfirmar: "Remover",
        perigo: true,
      });
      if (!certeza) return;
    }
    c.remover();
    ctx.alterou();
    ctx.redesenhar();
    if (!c.proprio) UI.aviso(c.rotulo + " saiu da defesa. O valor ficou guardado — “+ Campo” traz de volta.");
  }

  function novoCampoDeDefesa(ctx) {
    var d = ctx.ficha.defesa;
    if (!Array.isArray(d.campos)) d.campos = [];
    if (!Array.isArray(d.ocultos)) d.ocultos = [];
    var nome = UI.campo({ rotulo: "Nome do campo", limite: 40, dica: "ex.: Armadura, Reflexo, CA" });
    var valor = UI.campo({ rotulo: "Valor", tipo: "numero", valor: 0 });
    var ocultos = CAMPOS_DEFESA.filter(function (c) { return d.ocultos.indexOf(c.chave) >= 0; });

    UI.modal({
      titulo: "Novo campo de defesa",
      conteudo: [
        nome,
        valor,
        ocultos.length ? el("div.pilha--curta", { class: "pilha" }, [
          el("span.r-rotulo", { texto: "Ou volte a mostrar" }),
          el("div.faixa", {}, ocultos.map(function (c) {
            return el("button.r-botao.r-botao--mini", {
              type: "button", texto: c.rotulo + " (" + d[c.chave] + ")",
              onclick: function () {
                d.ocultos = d.ocultos.filter(function (k) { return k !== c.chave; });
                ctx.alterou();
                var aberta = document.querySelector(".r-modal [aria-label='Fechar']");
                if (aberta) aberta.click();
                ctx.redesenhar();
              },
            });
          })),
        ]) : null,
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Criar",
          classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var n = U.aparar(nome.entrada.value, 40);
            if (!n) { nome.marcarErro("Dê um nome ao campo."); return; }
            if (d.campos.length >= 30) { nome.marcarErro("A defesa aceita até 30 campos próprios."); return; }
            var r = V.inteiroEntre(valor.entrada.value || "0", -999, 999, "O valor");
            if (!r.ok) { valor.marcarErro(r.mensagem); return; }
            d.campos.push({ id: U.uuid(), nome: n, valor: r.valor });
            ctx.alterou();
            fechar();
            ctx.redesenhar();
          },
        },
      ],
    });
  }

  /* =================================================================
     ABA GERAL — campos personalizados
     ================================================================= */

  /* O que se usa na sessão (os campos) vem antes do que só se consulta de
     vez em quando (o registro: código, datas e revisão). */
  function aba(ctx) {
    return el("div.pilha--larga", { class: "pilha" }, [
      UI.painel("Campos personalizados", camposPersonalizados(ctx), {
        acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Campo", dataset: { foco: "campo-adicionar" },
            onclick: function () { novoCampo(ctx, F.NATUREZA.FORMULA); },
          }),
        ] : null,
      }),

      UI.painel("Registro", el("dl.r-dados.ficha-registro", {}, [
        el("dt", { texto: "Registro" }),
        el("dd", { texto: U.codigoCurto(ctx.personagemId) }),
        el("dt", { texto: "Criado em" }),
        el("dd", { texto: U.dataHora(ctx.ficha.criadoEm) }),
        el("dt", { texto: "Atualizado" }),
        el("dd", { texto: U.dataHora(ctx.ficha.atualizadoEm) }),
        el("dt", { texto: "Revisão" }),
        el("dd", { texto: String(ctx.revisao()) }),
      ])),
    ]);
  }

  /* Os tipos dos campos personalizados (schema 40): os mesmos de Ordem —
     rolagem por fórmula, contador, recurso, anotação e marcador — mais o
     rolável de sempre (um valor e um dado, como um atributo). Fora do modo
     edição só se USA (rolar, contar, marcar); criar, configurar, trocar o
     tipo, reordenar e apagar ficam na edição. Visual compartilhado com o
     painel de Ordem (`.ordem-campo`, css/ficha.css). */
  var TIPOS_CAMPO = [
    { chave: "formula", nome: "Rolagem (fórmula)" },
    { chave: "rolavel", nome: "Rolável (valor e dado)" },
    { chave: "contador", nome: "Contador (só atual, ou atual/máximo)" },
    { chave: "recurso", nome: "Recurso (atual/máximo)" },
    { chave: "informacao", nome: "Anotação (texto)" },
    { chave: "marcador", nome: "Marcador" },
  ];
  function nomeDoTipo(chave) { return (TIPOS_CAMPO.filter(function (t) { return t.chave === chave; })[0] || TIPOS_CAMPO[4]).nome; }

  function camposPersonalizados(ctx) {
    var campos = ctx.ficha.camposCustomizados || [];
    if (!campos.length) {
      return el("p.t-mini", {
        texto: ctx.emEdicao()
          ? "Nenhum campo ainda. Crie rolagens, roláveis, contadores, recursos, anotações ou marcadores que esta ficha precise."
          : "Nenhum campo personalizado nesta ficha.",
      });
    }
    if (ctx.emEdicao()) {
      return el("div.pilha--curta", { class: "pilha" }, [
        el("ul.ordem-campos-edicao", { "aria-label": "Campos personalizados (edição)" }, campos.map(function (c, i) { return campoEmEdicao(ctx, c, i, campos.length); })),
        el("p.t-mini", { texto: "Rolagem: a sintaxe do Rollem (" + D.EXEMPLOS_DA_SINTAXE + "). @FOR é o valor do atributo; rolar(@FOR), uma rolagem nova dele; ultimo(@FOR), o último resultado." }),
      ]);
    }
    return el("ul.ordem-campos.campos-pers--grade", { "aria-label": "Campos personalizados" }, campos.map(function (c) { return campoNormal(ctx, c); }));
  }

  function rolarCampo(ctx, c) {
    var r;
    if (c.natureza === F.NATUREZA.ROLAVEL) {
      /* O rolável rola como um atributo sem fórmula: o mesmo caminho. */
      r = F.rolarAtributo(ctx.ficha, { id: c.id, nome: c.nome, sigla: c.nome, valor: c.valor, dado: c.dado });
    } else {
      r = T.rolarFormula(ctx.ficha, c.nome, c.formula);
    }
    if (!r || !r.ok) { UI.avisoAtencao(c.nome + ": " + ((r && r.mensagem) || "a fórmula não pôde ser lida.")); return; }
    global.RAMARolagens.mostrar(r, { nome: c.nome });
  }

  function campoNormal(ctx, c) {
    var rotulo = c.nome || nomeDoTipo(c.natureza);
    if (c.natureza === F.NATUREZA.ROLAVEL || c.natureza === F.NATUREZA.FORMULA) {
      var formula = c.natureza === F.NATUREZA.FORMULA;
      var previa = formula && c.formula ? T.previaDaFormula(ctx.ficha, c.formula) : null;
      var invalida = formula && (!c.formula || (previa && !previa.ok));
      var texto = formula ? (!c.formula ? "sem fórmula" : previa && previa.ok ? previa.texto : c.formula) : (c.valor ? (c.valor > 0 ? "+" : "") + c.valor + " · " : "") + c.dado;
      return el("li.ordem-campo.ordem-campo--rolagem", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        el("span.ordem-campo__valor.t-mini", { texto: texto, title: previa && !previa.ok ? previa.mensagem : (formula ? c.formula : c.dado) }),
        el("button.r-icone", {
          type: "button", disabled: invalida,
          dataset: { foco: "campo-rolar-" + c.id },
          "aria-label": "Rolar " + rotulo + ", " + (formula ? c.formula || "sem fórmula" : c.dado),
          title: previa && !previa.ok ? previa.mensagem : "Rolar " + (formula ? c.formula : c.dado),
          onclick: function () { rolarCampo(ctx, c); },
        }, [UI.simbolo("dado", 16)]),
      ]);
    }
    if (c.natureza === F.NATUREZA.CONTADOR) {
      var passo = UI.passo({
        valor: c.valor, minimo: c.minimo === null ? -99999 : c.minimo, maximo: c.maximo === null ? 99999 : c.maximo,
        rotulo: rotulo, aoMudar: function (v, como) { c.valor = v; if (como && como.digitado) totalDigitado(ctx, c, "valor"); ctx.alterou(); },
      });
      passo.classList.add("r-passo--mini");
      return el("li.ordem-campo.ordem-campo--contador", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        c.maximo !== null ? el("span.ordem-campo__valor.t-mini", { texto: "de " + c.maximo }) : el("span.ordem-campo__valor"),
        passo,
      ]);
    }
    if (c.natureza === F.NATUREZA.RECURSO) {
      var barra = el("span.ordem-campo__preenche");
      var pintar = function () { barra.style.width = (c.maximo ? Math.round((c.valor / c.maximo) * 100) : 0) + "%"; };
      var passoR = UI.passo({
        valor: c.valor, minimo: 0, maximo: Math.max(0, c.maximo || 0), rotulo: rotulo + " atual",
        aoMudar: function (v, como) { c.valor = v; if (como && como.digitado) totalDigitado(ctx, c, "valor"); pintar(); ctx.alterou(); },
      });
      passoR.classList.add("r-passo--mini");
      pintar();
      return el("li.ordem-campo.ordem-campo--recurso", {}, [
        el("span.ordem-campo__nome", { texto: rotulo }),
        el("span.ordem-campo__valor.t-mini", { texto: "de " + (c.maximo || 0) }),
        passoR,
        el("span.ordem-campo__barra", { "aria-hidden": "true" }, [barra]),
      ]);
    }
    if (c.natureza === F.NATUREZA.MARCADOR) {
      var id = "campo-marcador-" + c.id;
      return el("li.ordem-campo.ordem-campo--marcador", {}, [
        el("label.r-marca", { for: id }, [
          el("input", { id: id, type: "checkbox", checked: !!c.marcado, dataset: { foco: id },
            onchange: function (ev) { c.marcado = ev.target.checked; ctx.alterou(); } }),
          el("span", { texto: rotulo }),
        ]),
      ]);
    }
    return el("li.ordem-campo.ordem-campo--anotacao", {}, [
      el("span.ordem-campo__nome", { texto: rotulo }),
      el("p.ordem-campo__texto", { texto: U.texto(c.valor) || "—" }),
    ]);
  }

  function campoEmEdicao(ctx, c, i, total) {
    var lista = ctx.ficha.camposCustomizados;
    function mudou(redesenhar) { ctx.alterou(); if (redesenhar) ctx.redesenhar(); }
    /* Uma configuração: o valor passa pela normalização da ficha (limites,
       mínimo ≤ máximo, atual dentro do intervalo) antes de ficar. */
    function entrada(rotulo, chave, atributos, redesenha) {
      return el("label.ordem-campo__opcao", {}, [
        el("span.t-mini", { texto: rotulo }),
        el("input.r-entrada", Object.assign({
          value: c[chave] === null || c[chave] === undefined ? "" : String(c[chave]),
          dataset: { foco: "campo-" + chave + "-" + c.id },
          onchange: function (ev) {
            var bruto = Object.assign({}, c);
            bruto[chave] = ev.target.value;
            var limpo = F.normalizarCampo(bruto);
            if (!limpo) return;
            Object.keys(limpo).forEach(function (k) { c[k] = limpo[k]; });
            mudou(redesenha !== false);
          },
        }, atributos || {})),
      ]);
    }
    var config = [];
    if (c.natureza === F.NATUREZA.FORMULA) config.push(entrada("Fórmula (" + D.EXEMPLOS_DA_SINTAXE + ")", "formula", { type: "text", maxlength: D.MAX_FORMULA, placeholder: "1d20 + @FOR", title: D.AJUDA_DA_SINTAXE + " @FOR é o valor; rolar(@FOR), uma rolagem nova; ultimo(@FOR), o último resultado." }, false));
    if (c.natureza === F.NATUREZA.ROLAVEL) {
      config.push(UI.campo({
        rotulo: "Valor", tipo: "numero", valor: c.valor,
        aoMudar: function (v, ent) {
          var r = V.inteiroEntre(v, -9999, 999999, "O valor");
          if (!r.ok) { ent.value = String(c.valor); UI.avisoErro(r.mensagem); return; }
          c.valor = r.valor; totalDigitado(ctx, c, "valor"); ctx.alterou();
        },
      }));
      config.push(UI.campo({
        rotulo: "Dado", valor: c.dado, limite: 12,
        aoMudar: function (v, ent) {
          var r = V.dado(v);
          if (!r.ok) { ent.value = c.dado; UI.avisoErro(r.mensagem); return; }
          c.dado = r.valor; ent.value = r.valor; ctx.alterou();
        },
      }));
    }
    if (c.natureza === F.NATUREZA.CONTADOR) {
      config.push(entrada("Mínimo (vazio: sem)", "minimo", { type: "text", inputmode: "numeric" }));
      config.push(entrada("Máximo (vazio: sem)", "maximo", { type: "text", inputmode: "numeric" }));
      config.push(entrada("Atual", "valor", { type: "text", inputmode: "numeric" }));
    }
    if (c.natureza === F.NATUREZA.RECURSO) {
      config.push(entrada("Máximo", "maximo", { type: "text", inputmode: "numeric" }));
      config.push(entrada("Atual", "valor", { type: "text", inputmode: "numeric" }));
    }
    if (c.natureza === F.NATUREZA.INFORMACAO) {
      config.push(el("label.ordem-campo__opcao.ordem-campo__opcao--larga", {}, [
        el("span.t-mini", { texto: "Texto" }),
        el("textarea.r-area", { rows: 3, maxlength: 2000, dataset: { foco: "campo-texto-" + c.id }, texto: c.valor || "",
          onchange: function (ev) { c.valor = U.aparar(ev.target.value, 2000); mudou(false); } }),
      ]));
    }
    function mover(d) {
      var j = i + d;
      if (j < 0 || j >= lista.length) return;
      lista.splice(j, 0, lista.splice(i, 1)[0]);
      mudou(true);
    }
    var tipo = el("select.r-selecao", {
      "aria-label": "Tipo de " + c.nome,
      dataset: { foco: "campo-tipo-" + c.id },
      onchange: function (ev) {
        var novo = F.criarCampo(ev.target.value, c);
        Object.keys(c).forEach(function (k) { delete c[k]; });
        Object.assign(c, novo);
        mudou(true);
      },
    }, TIPOS_CAMPO.map(function (t) { return el("option", { value: t.chave, texto: t.nome, selected: t.chave === c.natureza }); }));
    return el("li.ordem-campo-edicao", {}, [
      el("div.ordem-campo-edicao__linha", {}, [
        el("input.r-entrada.ordem-campo-edicao__nome", {
          value: c.nome, maxlength: 60, placeholder: "Nome do campo", "aria-label": "Nome do campo",
          dataset: { foco: "campo-nome-" + c.id },
          onchange: function (ev) { c.nome = U.aparar(ev.target.value, 60) || c.nome; ev.target.value = c.nome; mudou(false); },
        }),
        tipo,
        el("button.r-icone", { type: "button", "aria-label": "Subir " + c.nome, title: "Subir", disabled: i === 0, onclick: function () { mover(-1); } }, [el("span", { "aria-hidden": "true", texto: "↑" })]),
        el("button.r-icone", { type: "button", "aria-label": "Descer " + c.nome, title: "Descer", disabled: i === total - 1, onclick: function () { mover(1); } }, [el("span", { "aria-hidden": "true", texto: "↓" })]),
        el("button.r-icone", {
          type: "button", "aria-label": "Apagar " + c.nome, title: "Apagar",
          onclick: function () {
            UI.confirmar({ titulo: "Apagar campo", texto: "Apagar “" + c.nome + "”? O valor guardado nele se perde.", rotuloConfirmar: "Apagar", perigo: true }).then(function (sim) {
              if (!sim) return;
              ctx.ficha.camposCustomizados = ctx.ficha.camposCustomizados.filter(function (x) { return x.id !== c.id; });
              mudou(true);
            });
          },
        }, [UI.simbolo("x", 12)]),
      ]),
      config.length ? el("div.ordem-campo-edicao__config", {}, config) : null,
    ]);
  }

  function novoCampo(ctx, natureza) {
    if (!Array.isArray(ctx.ficha.camposCustomizados)) ctx.ficha.camposCustomizados = [];
    ctx.ficha.camposCustomizados.push(F.criarCampo(natureza));
    ctx.alterou();
    ctx.redesenhar();
  }

  global.RAMASecaoGeral = { blocoSuperior: blocoSuperior, aba: aba, foto: foto, campoCampanha: campoCampanha, campoNome: campoNome };
})(window);
