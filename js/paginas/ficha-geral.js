/* =====================================================================
   R.A.M.A. — ficha · bloco superior e aba Geral
   ---------------------------------------------------------------------
   Foto, atributos, status e defesa ficam sempre à vista, acima das
   abas. É o que a mesa consulta e mexe a cada turno: esconder PV atrás
   de uma aba custaria um clique em toda perda de vida.

   A separação entre os dois modos aparece inteira aqui:

     normal  — clicar num atributo ROLA. O valor e o dado são leitura.
               Nos status, só o ATUAL se mexe.
     edição  — nada rola. Cada componente vira um resumo: o valor muda
               ali mesmo, na hora, e "Editar" abre a janela só dele, com
               o que é básico antes do que é avançado. A janela trabalha
               num rascunho (js/paginas/ficha-edicao.js).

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
  var E = global.RAMAEdicaoUniversal;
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
    return el("div.ficha-geral", { class: temBlocos ? (resumoRecolhido() ? "ficha-geral--recolhida" : "") : "ficha-geral--sem-modulos" }, [
      el("div.ficha-identidade", {}, [foto(ctx), identidade(ctx, temBlocos)]),
      temBlocos ? el("div.pilha--larga", { class: "pilha", id: "ficha-resumo" }, [
        F.moduloAtivo(ctx.ficha, "atributos") ? UI.painel("Atributos", atributos(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Atributo", dataset: { foco: "atributo-adicionar" }, onclick: function () { editarAtributo(ctx, null); },
          }),
        ] : null }) : null,
        F.moduloAtivo(ctx.ficha, "status") ? UI.painel("Status", status(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Status", dataset: { foco: "status-adicionar" }, onclick: function () { editarStatus(ctx, null); },
          }),
        ] : null }) : null,
        F.moduloAtivo(ctx.ficha, "defesa") ? UI.painel("Defesa", defesa(ctx), { acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "+ Campo", dataset: { foco: "defesa-adicionar" }, onclick: function () { editarCampoDeDefesa(ctx, null); },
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
    var foi = null, r = await global.RAMAEditorImagem.escolher("retrato", {
      contexto: "envio da foto",
      aoUsar: async function (img) { foi = await ctx.salvarFoto(img.imagem); return foi.resolvida ? { ok: true } : foi; },
    });
    if (r.ok && foi && foi.ok) UI.avisoOk("Foto atualizada.");
  }

  /* =================================================================
     IDENTIDADE
     ================================================================= */

  /* -------- recolher o resumo (tela estreita) --------
     Atributos, Status e Defesa ficam antes das abas; no celular, quem está
     em Perícias passa por eles toda vez. Um botão só recolhe os três; o nome,
     a classe e a origem continuam no cabeçalho da ficha. É uma preferência deste aparelho: não entra
     na ficha, não salva nada, e na tela larga (em que o resumo fica ao
     lado) não faz efeito. */
  var CHAVE_RESUMO = "rama.ficha.resumo";
  var recolhido = null;
  function resumoRecolhido() {
    if (recolhido === null) {
      try { recolhido = global.localStorage.getItem(CHAVE_RESUMO) === "recolhido"; } catch (e) { recolhido = false; }
    }
    return recolhido;
  }
  function botaoDoResumo() {
    var b = el("button.r-botao.r-botao--mini.ficha-resumo-botao", {
      type: "button", "aria-controls": "ficha-resumo", dataset: { foco: "resumo-da-ficha" },
      onclick: function () {
        recolhido = !resumoRecolhido();
        try { global.localStorage.setItem(CHAVE_RESUMO, recolhido ? "recolhido" : "aberto"); } catch (e) { /* vale até fechar a página */ }
        var bloco = b.closest(".ficha-geral");
        if (bloco) bloco.classList.toggle("ficha-geral--recolhida", recolhido);
        escrever();
      },
    });
    function escrever() {
      b.textContent = resumoRecolhido() ? "Mostrar resumo" : "Recolher resumo";
      b.setAttribute("aria-expanded", String(!resumoRecolhido()));
      b.title = "Atributos, Status e Defesa";
    }
    escrever();
    return b;
  }

  function identidade(ctx, temBlocos) {
    var atalhos = el("div.ficha-atalhos", {}, [temBlocos ? botaoDoResumo() : null, atalhoDasSecoes()]);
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
        atalhos,
      ]);
    }

    return el("div.ficha-identidade__texto", {}, [
      el("dl.r-dados", {}, [
        el("dt", { texto: "Nome" }), el("dd", { texto: ctx.ficha.nome }),
        el("dt", { texto: "Classe" }), el("dd", { texto: ctx.ficha.classe || "—" }),
        el("dt", { texto: "Origem" }), el("dd", { texto: ctx.ficha.origem || "—" }),
        el("dt", { texto: "Campanha" }), el("dd", { texto: ctx.nomeDaCampanha() || "—" }),
      ]),
      el("div.faixa", {}, [E.botaoEditar("identidade", "ficha", "a identidade: nome, classe, origem e campanha", function () { editarIdentidade(ctx); })]),
      atalhos,
    ]);
  }

  function editarIdentidade(ctx) {
    E.editar(ctx, {
      titulo: "Editar identidade", foco: "editar-identidade-ficha",
      montar: function (ed) {
        var f = ed.ficha;
        function texto(rotulo, chave) {
          return ed.entrada({ rotulo: rotulo, foco: "id-" + chave, valor: f[chave] || "", limite: 60,
            validar: function (v) { return { ok: true, valor: U.aparar(v, 60) }; }, gravar: function (v) { f[chave] = v; } });
        }
        return [
          ed.entrada({ rotulo: "Nome", foco: "id-nome", valor: f.nome, limite: 80, validar: function (v) { return V.nome(v, 80); }, gravar: function (v) { f.nome = v; } }),
          el("div.eu-linha", {}, [texto("Classe", "classe"), texto("Origem", "origem")]),
          campoCampanha(ed.ctx),
        ];
      },
      /* A campanha tem caminho próprio: o histórico e as regras da mesa
         acompanham a troca (e ela já grava a ficha). */
      aplicado: function (c, base) {
        if ((base.campanhaId || null) === (c.ficha.campanhaId || null) || !c.definirCampanha) return false;
        c.definirCampanha(c.ficha.campanhaId || "");
        return true;
      },
    });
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

    if (ctx.emEdicao()) return atributosEmEdicao(ctx);
    return el("div.atributos", {}, ctx.ficha.atributos.map(function (a) { return atributoNormal(ctx, a); }));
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

  /* -------- edição -------- */

  var AJUDA_DA_FORMULA = [
    "Exemplos: @FOR d20 (o valor de FOR como quantidade) · 1d20 + @FOR · (@FOR/2 + 1)d6 · teto(@AGI/2)d10 + @{Nome do atributo}.",
    "@ é o VALOR do atributo; rolar(@AGI) é uma rolagem nova dele e ultimo(@AGI), o último resultado.",
    "Funções: piso, teto, arred, min, max, abs. Divisões arredondam para baixo no fim.",
  ];
  var ROTULOS_DE_CONTAGEM = {
    maior: "O maior dado",
    menor: "O menor dado",
    soma: "A soma dos dados",
  };
  function contagemDe(a) { return F.temFormula(a) ? D.contagemValida(a.contagem) : T.contagemDoDado(a); }
  function regrasLigadas(d) { return (d.regras || []).filter(function (r) { return r.ativa; }); }

  function atributosEmEdicao(ctx) {
    var resumos = [];
    var lista = ctx.ficha.atributos;
    return el("ul.eu-atributos", { "aria-label": "Atributos (edição)" }, lista.map(function (a, i) {
      return cartaoDeAtributo(ctx, a, i, lista.length, resumos);
    }));
  }

  /* O resumo: a sigla, o valor (muda na hora) e o que ele rola. */
  function cartaoDeAtributo(ctx, a, i, total, resumos) {
    var rola = el("p.eu-atributo__rola");
    function resumir() {
      var p = F.previaDoAtributo(ctx.ficha, a), conta = contagemDe(a);
      U.trocar(rola, p.ok ? [el("span", { texto: "Rola " }), el("strong", { texto: p.texto }), conta === "maior" ? null : el("span", { texto: conta === "menor" ? ", vale o menor" : ", soma" })].filter(Boolean)
        : [el("span.t-erro", { texto: "Não rola: " + p.mensagem })]);
    }
    resumos.push(resumir);
    resumir();
    var valor = UI.passo({ valor: a.valor, minimo: -99, maximo: 999, rotulo: "Valor de " + a.nome,
      aoMudar: function (v, como) {
        if (v === a.valor) return;
        a.valor = v;
        if (como && como.digitado) totalDigitado(ctx, a, "valor");
        ctx.alterou();
        resumos.forEach(function (f) { f(); });
      } });
    U.$("input", valor).dataset.foco = "valor-atributo-" + a.id;
    function mover(d) { E.mover(ctx, ctx.ficha.atributos, a.id, d, "menu-atributo-" + a.id); }
    return el("li.eu-atributo", {}, [
      el("div.eu-atributo__topo", {}, [
        el("span.eu-atributo__nome", {}, [el("strong", { texto: a.sigla }), el("span", { texto: a.nome })]),
        E.menu("atributo", a.id, a.nome, [
          i > 0 ? { rotulo: "Mover para antes", aoClicar: function () { mover(-1); } } : null,
          i < total - 1 ? { rotulo: "Mover para depois", aoClicar: function () { mover(1); } } : null,
          { rotulo: "Regras em blocos…", aoClicar: function () { editarAtributo(ctx, a.id, true); } },
          "separador",
          { rotulo: "Remover atributo…", perigo: true, aoClicar: function () { removerAtributo(ctx, a.id); } },
        ]),
      ]),
      valor,
      rola,
      E.marcas([colisaoDe(ctx.ficha, a) ? { erro: "sigla repetida", dica: avisoDeColisao(ctx.ficha, a) } : "", F.temFormula(a) ? "fórmula" : "", regrasLigadas(a).length ? "automação" : ""]),
      E.botaoEditar("atributo", a.id, a.nome, function () { editarAtributo(ctx, a.id); }),
    ]);
  }

  /* Quem mais atende pela sigla ou pelo nome deste atributo, na mesma
     comparação das fórmulas (sem acento nem maiúsculas). `original`: só o
     que for novo — uma repetição que a ficha já tinha não prende a edição
     do resto. */
  function colisaoDe(ficha, a, original) {
    var ja = original ? [U.chaveDeBusca(original.sigla), U.chaveDeBusca(original.nome)] : [];
    return ["sigla", "nome"].map(function (k) {
      var outro = ja.indexOf(U.chaveDeBusca(a[k])) < 0 ? T.quemAtende(ficha, a.id, a[k]) : null;
      return outro ? { campo: k, texto: a[k], outro: outro } : null;
    }).filter(Boolean)[0] || null;
  }
  function deQuemE(c) {
    return c.outro.tipo === "vinculado" ? "“" + c.texto + "” já quer dizer o atributo vinculado à perícia, nas fórmulas."
      : "“" + c.texto + "” já é " + (c.outro.por === "sigla" ? "a sigla" : "o nome") + " de " + c.outro.nome + (c.outro.tipo === "progressao" ? ", na Progressão" : "") + ".";
  }
  function avisoDeColisao(ficha, a) {
    var c = colisaoDe(ficha, a), d = c && T.donoDe(T.nomesDe(ficha), c.texto);
    return c ? deQuemE(c) + (d ? " Numa fórmula, @" + c.texto + " vale " + (d.id === a.id ? a.nome : d.nome) + "." : "") : "";
  }

  function editarAtributo(ctx, idAtual, nasRegras) {
    var id = idAtual || U.uuid();
    var original = idAtual ? U.copiar(U.porId(ctx.ficha.atributos, id)) : null;
    if (idAtual && !original) return;
    /* Com que nomes as fórmulas do rascunho estão escritas. Cada uma segue
       o atributo que cita, não o texto da sigla. */
    var nomes = T.nomesDe(ctx.ficha);
    /* De quem a pessoa disse que é cada referência em dúvida. */
    var escolhidos = Object.create(null);

    /* Enquanto o nome escrito é o de outro, nada acompanha: ele vai mudar
       (aplicar recusa), e as fórmulas dos dois não se misturam. */
    function acompanhar(ed) {
      var a = ed.item();
      longas = [];
      if (colisaoDe(ed.ficha, a, original)) return;
      var agora = T.nomesDe(ed.ficha);
      /* Uma que não caiba no limite segura todas: ou a troca inteira
         acontece, ou nenhuma. */
      longas = T.reescrever(ed.ficha, nomes, agora).longas;
      if (!longas.length) nomes = agora;
    }
    var longas = [];
    function naoCabe() {
      return "Com " + (longas.length === 1 ? "esse nome uma fórmula não cabe" : "esse nome " + longas.length + " fórmulas não cabem") + ". " + longas.slice(0, 3).map(T.explicarLonga).join(" ") +
        (longas.length > 3 ? " E mais " + (longas.length - 3) + "." : "");
    }
    function referenciasSoltas(ed) {
      var em = T.adotadas(ed.base, ed.ficha, id);
      return em.length ? el("p.t-mini.t-aviso", { texto: (em.length === 1 ? "“" + em[0] + "” cita um atributo que não existe mais e passaria" : em.length + " fórmulas (" + em.slice(0, 4).join(", ") + (em.length > 4 ? "…" : "") + ") citam um atributo que não existe mais e passariam") + " a valer este. Se não for o caso, escolha outro texto." }) : null;
    }

    /* A sigla que já era de dois: as fórmulas que a citam, uma a uma, com
       quem vale hoje. O vínculo só muda se a pessoa disser. */
    var duvidas = original ? T.emDuvida(ctx.ficha, id) : [];
    function grupoDaDuvida(ed) {
      if (!duvidas.length) return null;
      var agora = Object.create(null);
      T.formulas(ed.ficha).forEach(function (x) { agora[x.lugar] = x.onde[x.chave]; });
      return E.grupo("De quem são estas fórmulas?", [
        el("p.t-mini", { texto: "Dois atributos atendem por “" + duvidas[0].nome + "”. Hoje cada fórmula vale o que está escolhido; mude só se ela era do outro." }),
      ].concat(duvidas.map(function (d, n) {
        var c = ed.entrada({ rotulo: d.em + (duvidas.filter(function (x) { return x.lugar === d.lugar; }).length > 1 ? " (" + (d.i + 1) + "ª referência)" : ""), foco: "at-dono-" + n, tipo: "selecao",
          valor: escolhidos[n] || d.dono, ajuda: "Fórmula: " + (agora[d.lugar] || d.texto),
          opcoes: d.atendem.map(function (x) { var y = U.porId(ed.ficha.atributos, x.id) || x; return { valor: x.id, rotulo: y.nome + " (vale " + y.valor + ")" }; }),
          gravar: function (v) {
            acompanhar(ed);
            escolhidos[n] = v;
            T.apontar(ed.ficha, d.lugar, d.i, v);
            setTimeout(function () { ed.pintar(); }, 0);
          } });
        return c;
      })));
    }

    var ed = E.editar(ctx, {
      titulo: original ? "Editar " + original.nome : "Novo atributo",
      foco: "editar-atributo-" + id,
      achar: function (f) { return U.porId(f.atributos, id); },
      criar: original ? null : function (f) {
        f.atributos.push({ id: id, natureza: F.NATUREZA.ROLAVEL, nome: "", sigla: "", valor: 0, dado: F.DADO_PADRAO, formula: "", contagem: "maior" });
      },
      montar: function (ed) {
        var a = ed.item();
        var formula = campoDaFormula(ed, a);
        function seguir() { acompanhar(ed); formula.definir(a.formula || ""); ed.mexeu(); }
        var conta = ed.entrada({ rotulo: "Como os dados contam", foco: "at-contagem", tipo: "selecao", valor: contagemDe(a),
          opcoes: D.CONTAGENS.map(function (c) { return { valor: c, rotulo: ROTULOS_DE_CONTAGEM[c] }; }),
          gravar: function (v) {
            a.contagem = D.contagemValida(v);
            /* "-2d20" era a escrita de "vale o menor": escolhida aqui a
               contagem, o sinal não manda mais. */
            a.dado = a.dado.replace(/^\s*-/, "");
            dado.definir(a.dado);
          } });
        var dado = ed.entrada({ rotulo: "Dado", foco: "at-dado", valor: a.dado, limite: 12, ajuda: "Como 1d20 ou 3d6.", semCorretor: true, validar: V.dado,
          gravar: function (v) { a.dado = v; if (/^-/.test(v)) { a.contagem = "menor"; conta.definir("menor"); } } });
        return [
          E.grupo("Identificação", [
            el("div.eu-linha", {}, [
              ed.entrada({ rotulo: "Nome", foco: "at-nome", valor: a.nome, limite: 40, dica: "ex.: Força", validar: function (v) { return V.nome(v, 40); },
                gravar: function (v) { a.nome = v; }, aoConfirmar: seguir }),
              ed.entrada({ rotulo: "Sigla", foco: "at-sigla", valor: a.sigla, limite: 6, dica: "ex.: FOR", semCorretor: true,
                validar: function (v) { var s = U.aparar(v, 6).toUpperCase(); return s ? { ok: true, valor: s } : { ok: false, mensagem: "Informe uma sigla." }; },
                gravar: function (v) { a.sigla = v; }, aoConfirmar: seguir }),
              ed.entrada({ rotulo: "Valor", foco: "at-valor", tipo: "numero", valor: a.valor, limite: 4, validar: V.valorDeAtributo, gravar: function (v) { ed.total(a, "valor", original && original.valor); a.valor = v; } }),
            ]),
            ed.viva(function () {
              var nova = colisaoDe(ed.ficha, a, original), solta = nova ? null : referenciasSoltas(ed);
              if (solta) return solta;
              if (longas.length) return el("p.t-mini.t-aviso", { texto: naoCabe() + " Use um texto mais curto." });
              if (nova) return el("p.t-mini.t-aviso", { texto: deQuemE(nova) + " Escolha outro texto: numa fórmula, @" + nova.texto + " não saberia qual dos dois é." });
              if (colisaoDe(ed.ficha, a)) return el("p.t-mini.t-aviso", { texto: avisoDeColisao(ed.ficha, a) + " Dê uma sigla só dele para separar os dois." });
              if (!original) return el("p.t-mini", { texto: "A sigla é como as fórmulas chamam o atributo: @" + (a.sigla || "SIGLA") + "." });
              var n = F.formulasQueUsam(ed.base, original).length;
              if (a.sigla === original.sigla) return n ? el("p.t-mini", { texto: (n === 1 ? "1 fórmula cita este atributo e acompanha" : n + " fórmulas citam este atributo e acompanham") + " se você mudar a sigla ou o nome." }) : null;
              /* A sigla era de dois: só mudam as fórmulas que são deste. */
              if (duvidas.length) {
                var dele = F.formulasQueUsam(ed.ficha, a).length;
                return el("p.t-mini", { texto: "@" + a.sigla + " fica só para " + a.nome + ". " + (dele ? "Ao aplicar, " + (dele === 1 ? "1 fórmula passa" : dele + " fórmulas passam") + " a citar assim" : "Nenhuma fórmula é dele por enquanto") + "; as do outro continuam como estão." });
              }
              return el("p.t-mini", { texto: "Ao aplicar, @" + original.sigla + " vira @" + a.sigla + (n ? " em " + n + (n === 1 ? " fórmula." : " fórmulas.") : " nas fórmulas.") });
            }),
          ]),
          grupoDaDuvida(ed),
          E.grupo("Rolagem", [
            el("div.eu-linha", {}, [dado, conta]),
            ed.viva(function () {
              var p = F.previaDoAtributo(ed.ficha, a);
              return [
                el("p.eu-agora", {}, [el("span", { texto: "Rola agora: " }), el("strong", { class: p.ok ? "" : "t-erro", texto: p.ok ? p.texto : "não rola" })]),
                F.temFormula(a) ? el("p.t-mini.t-aviso", { texto: "A fórmula está no lugar do dado. O " + a.dado + " continua guardado e volta a rolar se você apagar a fórmula." }) : null,
              ];
            }),
          ]),
          E.grupo("Fórmula no lugar do dado", [
            formula,
            previaDaFormula(ed, formula, { atributo: a }),
            A.inserirReferencia(ed.ctx, formula),
            ajudaDaFormula(),
          ], { recolhe: true, aberto: F.temFormula(a), ligado: F.temFormula(a), resumo: F.temFormula(a) ? "em uso" : "opcional" }),
          grupoDeRegras(ed, a, "atributo"),
        ];
      },
      validar: function (ed) {
        var r = recusar(ed.ficha, ed.item());
        if (r) return r;
        acompanhar(ed);
        if (longas.length) {
          var a = ed.item();
          return { foco: original && a.sigla !== original.sigla && a.nome === original.nome ? "at-sigla" : "at-nome",
            mensagem: naoCabe() + " Nada foi gravado, e o que você escreveu continua aqui: use um nome ou uma sigla mais curta, ou diminua a fórmula antes." };
        }
        return null;
      },
      antes: function (ed) {
        acompanhar(ed);
        /* A sigla ficou só dele: o que foi apontado pelo nome pode citar a
           sigla, como o resto. */
        Object.keys(escolhidos).forEach(function (n) { T.apontar(ed.ficha, duvidas[n].lugar, duvidas[n].i, escolhidos[n]); });
      },
      /* A sigla escolhida aqui pode ter sido tomada enquanto isso. */
      conferir: function (f) { var a = U.porId(f.atributos, id); return a ? recusar(f, a) : null; },
      rebaseado: function (ed) { nomes = T.nomesDe(ed.ficha); },
      remover: { rotulo: "Remover atributo…", aoClicar: function (fechar) { removerAtributo(ctx, id, fechar); } },
    });
    function recusar(f, a) {
      var c = colisaoDe(f, a, original);
      return c ? { foco: "at-" + c.campo, mensagem: deQuemE(c) + " Com dois, as fórmulas que citam @" + c.texto + " ficariam ambíguas. Escolha outr" + (c.campo === "sigla" ? "a sigla" : "o nome") + "; o que você já escreveu continua aqui." } : null;
    }
    if (nasRegras) A.abrir(ed.ctx, ed.item(), "atributo");
  }

  function campoDaFormula(ed, a) {
    return ed.entrada({ rotulo: "Fórmula", foco: "at-formula", valor: a.formula || "", limite: 1000, dica: "ex.: 1d20 + @" + (a.sigla || "FOR"), ajuda: "Vazia: rola o dado.", semCorretor: true,
      validar: D.formulaDigitada, gravar: function (v) { a.formula = v; } });
  }

  /* A conta com os valores de agora, enquanto se digita. Uma fórmula com
     erro pode ser aplicada (dá para terminar depois), e o resumo avisa. */
  function previaDaFormula(ed, campo, onde) {
    return ed.viva(function () {
      var texto = U.aparar(campo.entrada.value);
      if (!texto) return null;
      var r = T.previaDeTexto(ed.ficha, texto, onde);
      return el("p.t-mini", { class: r.ok ? "" : "t-erro", texto: r.ok ? "Com os valores de agora: " + r.texto : r.mensagem });
    });
  }

  function ajudaDaFormula() {
    return el("details.teste-inserir", {}, [el("summary.t-mini", { texto: "Como escrever a fórmula" })].concat(AJUDA_DA_FORMULA.map(function (t) { return el("p.t-mini", { texto: t }); })));
  }

  /* As regras em blocos ficam numa janela própria, que trabalha neste
     mesmo rascunho. */
  function grupoDeRegras(ed, dono, tipo) {
    var ligadas = regrasLigadas(dono);
    return E.grupo("Automação", [
      ligadas.length ? null : el("p.t-mini", { texto: "Regras que mudam a rolagem conforme uma condição, como um campo marcado ou o valor de outro atributo." }),
    ].concat(ligadas.map(function (r) {
      return el("div.teste-explica", {}, [el("strong", { texto: r.nome })].concat(T.explicarRegra(ed.ficha, r).map(function (l) { return el("p.t-mini", { texto: l }); })));
    })).concat([
      el("button.r-botao.r-botao--mini", { type: "button", texto: "Regras em blocos…", dataset: { foco: "ed-regras" }, "aria-label": "Avançado: regras em blocos", onclick: function () { A.abrir(ed.ctx, dono, tipo); } }),
    ]), { recolhe: true, aberto: ligadas.length > 0, ligado: ligadas.length > 0, resumo: ligadas.length ? ligadas.length + (ligadas.length === 1 ? " regra ativa" : " regras ativas") : "opcional" });
  }

  async function removerAtributo(ctx, id, depois) {
    var a = U.porId(ctx.ficha.atributos, id);
    if (!a) return;
    if (ctx.ficha.atributos.length <= 1) {
      UI.avisoErro("A ficha precisa de pelo menos um atributo.");
      return;
    }
    /* Com fórmula, o vínculo é só rótulo: a perícia fica sem atributo e
       continua rolando. Sem fórmula, vai para o primeiro da lista. */
    var primeiro = ctx.ficha.atributos.filter(function (x) { return x.id !== id; })[0];
    var dependentes = ctx.ficha.pericias.filter(function (p) { return p.atributoId === id && !p.paiId && !F.temFormula(p); });
    var citam = F.formulasQueUsam(ctx.ficha, a);
    var regras = T.regrasQueConsultam(ctx.ficha, id);
    /* As fórmulas que, sem ele, passariam a valer outro de mesmo nome. */
    function semEle(f) { var d = U.copiar(f); d.atributos = d.atributos.filter(function (x) { return x.id !== id; }); return d; }
    function tomadas(f) { return T.pendenciasDaTroca(f, semEle(f)).filter(function (p) { return p.longa || p.perdidas.some(function (x) { return x.agora; }); }); }

    var certeza = await UI.confirmar({
      titulo: "Remover " + a.nome + "?",
      texto: [
        dependentes.length
          ? dependentes.length + " perícia(s) usam este atributo e passarão a usar " + primeiro.nome + "."
          : "O atributo será removido da ficha.",
        citam.length
          ? citam.length + " fórmula(s) citam @" + a.sigla + " (" + citam.slice(0, 4).map(function (p) { return p.nome; }).join(", ") + (citam.length > 4 ? "…" : "") + ")" + (tomadas(ctx.ficha).length ? ". Outro atributo atende pelo mesmo nome: a seguir você escolhe o que cada uma passa a valer." : " e vão parar de rolar até serem corrigidas.")
          : "",
        regras.length
          ? regras.length + " regra(s) consultam este atributo (" + regras.slice(0, 4).map(function (r) { return r.nome; }).join(", ") + (regras.length > 4 ? "…" : "") + ") e param de rodar até a condição ser trocada."
          : "",
      ].filter(Boolean).join(" "),
      detalhe: "Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Remover",
      perigo: true,
    });

    /* A ficha pode ter mudado enquanto a pergunta estava aberta. */
    if (!certeza || !ctx.podeEditar() || !U.porId(ctx.ficha.atributos, id) || ctx.ficha.atributos.length <= 1) return;

    var duvidas = tomadas(ctx.ficha), respostas = null, vista = U.copiar(ctx.ficha);
    if (duvidas.length) {
      respostas = await global.RAMAReferencias.perguntarFormulas({ formulas: duvidas, ficha: semEle(ctx.ficha), rotuloCancelar: "Não remover", rotuloConfirmar: "Remover assim",
        titulo: "O que estas fórmulas passam a valer?", texto: "Elas citam " + a.nome + " por um nome que outro atributo também tem. Sem escolher, passariam a valer o outro.",
        saiu: function () { return "É ele que está saindo."; } });
      if (!respostas || !ctx.podeEditar()) return;
      if (!U.iguais(vista.atributos, ctx.ficha.atributos) || !U.iguais(T.formulas(vista).map(texto), T.formulas(ctx.ficha).map(texto))) {
        UI.avisoAtencao("A ficha mudou enquanto a janela estava aberta. Nada foi removido: tente de novo.");
        return;
      }
    }
    function texto(x) { return x.lugar + "=" + x.onde[x.chave]; }

    var de = T.nomesDe(ctx.ficha);
    ctx.ficha.atributos = ctx.ficha.atributos.filter(function (x) { return x.id !== id; });
    T.reescrever(ctx.ficha, de, T.nomesDe(ctx.ficha));
    if (respostas) T.formulas(ctx.ficha).forEach(function (x) { if (respostas.textos[x.lugar] !== undefined) x.onde[x.chave] = respostas.textos[x.lugar]; });
    var novo = ctx.ficha.atributos[0].id;

    ctx.ficha.pericias.forEach(function (p) {
      if (p.atributoId === id && p.paiId) { p.atributoId = null; A.definirModo(p, "atributo", ""); }
      if (p.atributoId === id) p.atributoId = F.temFormula(p) ? null : novo;
      if (p.atributosPermitidos) {
        p.atributosPermitidos = p.atributosPermitidos.filter(function (x) { return x !== id; });
        if (p.atributosPermitidos.length < 2) delete p.atributosPermitidos;
      }
    });

    ctx.alterou();
    if (depois) depois();
    ctx.redesenhar();
  }

  /* =================================================================
     STATUS
     ================================================================= */

  function status(ctx) {
    if (!ctx.ficha.status.length) {
      return el("p.t-mini", { texto: "Nenhum status. Acrescente um no modo edição." });
    }
    return el("div.status-lista", {}, ctx.ficha.status.map(function (s, i, l) {
      return ctx.emEdicao() ? statusEmEdicao(ctx, s, i, l.length) : statusNormal(ctx, s);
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

  /* -------- edição: a mesma caixa, com o máximo à mão -------- */

  function statusEmEdicao(ctx, s, i, total) {
    var caixa = el("div.status.eu-status", {});
    var barra = el("div.status__preenche");
    function pintar() { var r = F.resumoDeStatus(s); caixa.dataset.nivel = r.nivel; barra.style.width = r.porcentagem + "%"; }
    function mudou(chave, digitado) { if (digitado) totalDigitado(ctx, s, chave); ctx.alterou(); pintar(); }
    var atual = UI.passo({ valor: s.atual, minimo: -9999, maximo: 999999, rotulo: s.nome + ", atual",
      aoMudar: function (v, como) { if (v === s.atual) return; s.atual = v; mudou("atual", como && como.digitado); } });
    U.$("input", atual).dataset.foco = "atual-status-" + s.id;
    function mover(d) { E.mover(ctx, ctx.ficha.status, s.id, d, "menu-status-" + s.id); }
    U.anexar(caixa, [
      el("div.status__topo", {}, [
        el("span.status__nome", { texto: s.nome }),
        E.menu("status", s.id, s.nome, [
          i > 0 ? { rotulo: "Mover para antes", aoClicar: function () { mover(-1); } } : null,
          i < total - 1 ? { rotulo: "Mover para depois", aoClicar: function () { mover(1); } } : null,
          total > 1 ? "separador" : null,
          { rotulo: "Remover status…", perigo: true, aoClicar: function () { removerStatus(ctx, s.id); } },
        ]),
      ]),
      el("div.eu-status__valores", {}, [
        atual,
        el("label.eu-status__maximo", {}, [
          el("span", { "aria-hidden": "true", texto: "de" }),
          E.numeroRapido({ rotulo: s.nome + ", máximo", foco: "maximo-status-" + s.id, valor: s.maximo, validar: maximoDeStatus, gravar: function (v) { s.maximo = v; mudou("maximo", true); } }),
        ]),
      ]),
      el("div.status__barra", { "aria-hidden": "true" }, [barra]),
      E.botaoEditar("status", s.id, s.nome, function () { editarStatus(ctx, s.id); }),
    ]);
    pintar();
    return caixa;
  }

  function maximoDeStatus(v) {
    var r = V.valorDeStatus(v);
    return r.ok && r.valor < 0 ? { ok: false, mensagem: "O máximo não pode ser negativo." } : r;
  }

  function editarStatus(ctx, idAtual) {
    var id = idAtual || U.uuid();
    var original = idAtual ? U.porId(ctx.ficha.status, id) : null;
    if (idAtual && !original) return;
    E.editar(ctx, {
      titulo: original ? "Editar " + original.nome : "Novo status",
      foco: "editar-status-" + id,
      achar: function (f) { return U.porId(f.status, id); },
      criar: original ? null : function (f) { f.status.push({ id: id, nome: "", atual: 0, maximo: 0 }); },
      montar: function (ed) {
        var s = ed.item();
        function numero(rotulo, chave, validar) {
          return ed.entrada({ rotulo: rotulo, foco: "st-" + chave, tipo: "numero", valor: s[chave], limite: 7, validar: validar,
            gravar: function (v) { ed.total(s, chave, original && original[chave]); s[chave] = v; } });
        }
        return [
          ed.entrada({ rotulo: "Nome", foco: "st-nome", valor: s.nome, limite: 40, dica: "ex.: Pontos de Vida, Sanidade, Fôlego", validar: function (v) { return V.nome(v, 40); }, gravar: function (v) { s.nome = v; } }),
          el("div.eu-linha", {}, [numero("Atual", "atual", V.valorDeStatus), numero("Máximo", "maximo", maximoDeStatus)]),
          el("p.t-mini", { texto: "Na sessão, só o atual muda. Com máximo 0, a barra não aparece cheia nem vazia." }),
        ];
      },
      remover: { rotulo: "Remover status…", aoClicar: function (fechar) { removerStatus(ctx, id, fechar); } },
    });
  }

  async function removerStatus(ctx, id, depois) {
    var s = U.porId(ctx.ficha.status, id);
    if (!s) return;
    var certeza = await UI.confirmar({
      titulo: "Remover " + s.nome + "?",
      texto: "O status será removido desta ficha.",
      detalhe: "Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Remover",
      perigo: true,
    });
    if (!certeza || !ctx.podeEditar()) return;
    ctx.ficha.status = ctx.ficha.status.filter(function (x) { return x.id !== id; });
    ctx.alterou();
    if (depois) depois();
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
     e volta por "Mostrar"), e a ficha pode ter campos próprios — nome e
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
      };
    });
    var proprios = d.campos.map(function (c) {
      return {
        rotulo: c.nome, id: c.id, proprio: true,
        ler: function () { return c.valor; },
        gravar: function (v) { c.valor = v; },
        alvo: function () { return c; }, chaveDoValor: "valor",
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
        return campoDeDefesaEmEdicao(ctx, c);
      })) : el("p.t-mini", {
        texto: ctx.emEdicao() ? "Nenhum campo de defesa à vista. Use “+ Campo” para criar um." : "Nenhum campo de defesa nesta ficha.",
      }),

      ctx.emEdicao() ? defesasEscondidas(ctx) : null,

      /* As armaduras somam um número, mas ele não entra na defesa
         sozinho: quem decide como a armadura conta é a mesa. Fica como
         informação ao lado. */
      armaduras ? el("p.t-mini", {
        texto: "As armaduras no inventário somam " + armaduras + " de defesa. " +
               "Some onde a sua mesa usa — o R.A.M.A. não calcula isso sozinho.",
      }) : null,
    ]);
  }

  function validarDefesa(rotulo) { return function (v) { return V.inteiroEntre(v, -999, 999, rotulo); }; }

  /* Um campo de defesa: o valor muda ali mesmo. Os quatro de sempre só se
     escondem (o valor fica guardado); os criados na ficha se editam e se
     excluem de verdade. */
  function campoDeDefesaEmEdicao(ctx, c) {
    var chave = c.proprio ? c.id : c.chave;
    var proprios = ctx.ficha.defesa.campos, i = c.proprio ? U.indiceDe(proprios, c.id) : -1;
    function mover(d) { E.mover(ctx, ctx.ficha.defesa.campos, c.id, d, "menu-defesa-" + c.id); }
    return el("div.defesa__item.eu-defesa", {}, [
      el("div.eu-defesa__topo", {}, [
        el("span.t-rotulo", { texto: c.rotulo }),
        E.menu("defesa", chave, c.rotulo, c.proprio ? [
          i > 0 ? { rotulo: "Mover para antes", aoClicar: function () { mover(-1); } } : null,
          i < proprios.length - 1 ? { rotulo: "Mover para depois", aoClicar: function () { mover(1); } } : null,
          proprios.length > 1 ? "separador" : null,
          { rotulo: "Excluir campo…", perigo: true, aoClicar: function () { excluirCampoDeDefesa(ctx, c.id); } },
        ] : [{ rotulo: "Esconder desta ficha", aoClicar: function () { esconderDefesa(ctx, c, true); } }]),
      ]),
      E.numeroRapido({ rotulo: c.rotulo, foco: "valor-defesa-" + chave, valor: c.ler(), validar: validarDefesa(c.rotulo),
        gravar: function (v) { c.gravar(v); totalDigitado(ctx, c.alvo(), c.chaveDoValor); ctx.alterou(); } }),
      c.proprio ? E.botaoEditar("defesa", c.id, c.rotulo, function () { editarCampoDeDefesa(ctx, c.id); }) : null,
    ]);
  }

  function defesasEscondidas(ctx) {
    var d = ctx.ficha.defesa;
    var escondidas = CAMPOS_DEFESA.filter(function (c) { return d.ocultos.indexOf(c.chave) >= 0; });
    if (!escondidas.length) return null;
    return el("div.eu-escondidas", {}, [el("span.t-mini", { texto: "Escondidos nesta ficha, com o valor guardado:" })].concat(escondidas.map(function (c) {
      return el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Mostrar " + c.rotulo + " (" + d[c.chave] + ")", dataset: { foco: "mostrar-defesa-" + c.chave },
        onclick: function () { esconderDefesa(ctx, c, false); } });
    })));
  }

  function esconderDefesa(ctx, c, esconder) {
    var d = ctx.ficha.defesa;
    d.ocultos = d.ocultos.filter(function (k) { return k !== c.chave; });
    if (esconder) d.ocultos.push(c.chave);
    ctx.alterou();
    ctx.redesenhar();
    E.focar(esconder ? "mostrar-defesa-" + c.chave : "valor-defesa-" + c.chave);
  }

  var MAX_CAMPOS_DEFESA = 30;
  function editarCampoDeDefesa(ctx, idAtual) {
    var id = idAtual || U.uuid();
    var lista = ctx.ficha.defesa.campos || [];
    var original = idAtual ? U.porId(lista, id) : null;
    if (idAtual && !original) return;
    if (!original && lista.length >= MAX_CAMPOS_DEFESA) { UI.avisoErro("A defesa aceita até " + MAX_CAMPOS_DEFESA + " campos próprios."); return; }
    E.editar(ctx, {
      titulo: original ? "Editar " + original.nome : "Novo campo de defesa",
      foco: "editar-defesa-" + id,
      achar: function (f) { return U.porId(f.defesa.campos, id); },
      criar: original ? null : function (f) {
        if (!Array.isArray(f.defesa.campos)) f.defesa.campos = [];
        f.defesa.campos.push({ id: id, nome: "", valor: 0 });
      },
      montar: function (ed) {
        var c = ed.item();
        return [el("div.eu-linha", {}, [
          ed.entrada({ rotulo: "Nome do campo", foco: "df-nome", valor: c.nome, limite: 40, dica: "ex.: Armadura, Reflexo, CA", validar: function (v) { return V.nome(v, 40); }, gravar: function (v) { c.nome = v; } }),
          ed.entrada({ rotulo: "Valor", foco: "df-valor", tipo: "numero", valor: c.valor, limite: 5, validar: validarDefesa("O valor"), gravar: function (v) { ed.total(c, "valor", original && original.valor); c.valor = v; } }),
        ])];
      },
      remover: { rotulo: "Excluir campo…", aoClicar: function (fechar) { excluirCampoDeDefesa(ctx, id, fechar); } },
    });
  }

  async function excluirCampoDeDefesa(ctx, id, depois) {
    var c = U.porId(ctx.ficha.defesa.campos, id);
    if (!c) return;
    var certeza = await UI.confirmar({
      titulo: "Excluir " + c.nome + "?",
      texto: "O campo e o valor dele (" + c.valor + ") saem desta ficha.",
      detalhe: "Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Excluir",
      perigo: true,
    });
    if (!certeza || !ctx.podeEditar()) return;
    ctx.ficha.defesa.campos = ctx.ficha.defesa.campos.filter(function (x) { return x.id !== id; });
    ctx.alterou();
    if (depois) depois();
    ctx.redesenhar();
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
            onclick: function () { escolherTipo(ctx, function (tipo) { editarCampo(ctx, null, tipo); }); },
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
    { chave: "formula", nome: "Rolagem por fórmula", texto: "Uma rolagem pronta, como 2d6 + @FOR. Na sessão, um botão rola." },
    { chave: "rolavel", nome: "Rolável", texto: "Um valor e um dado, como um atributo à parte." },
    { chave: "contador", nome: "Contador", texto: "Um número que sobe e desce, com ou sem limites: falhas, dias, munição." },
    { chave: "recurso", nome: "Recurso", texto: "Atual e máximo, com barra: energia, fôlego, cargas." },
    { chave: "informacao", nome: "Anotação", texto: "Um texto curto que fica à vista: juramento, idioma, aparência." },
    { chave: "marcador", nome: "Marcador", texto: "Ligado ou desligado: inspirado, montado, amaldiçoado." },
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
        el("ul.eu-campos", { "aria-label": "Campos personalizados (edição)" }, campos.map(function (c, i) { return campoEmEdicao(ctx, c, i, campos.length); })),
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

  /* -------- edição: um resumo por campo, com o que se muda na hora -------- */

  function resumoDoCampo(ctx, c) {
    if (c.natureza === F.NATUREZA.FORMULA) {
      if (!c.formula) return el("span.t-erro", { texto: "falta a fórmula" });
      var p = T.previaDaFormula(ctx.ficha, c.formula);
      return el("span", { class: p.ok ? "" : "t-erro", texto: p.ok ? c.formula + (p.texto !== c.formula ? " → " + p.texto : "") : p.mensagem });
    }
    if (c.natureza === F.NATUREZA.ROLAVEL) return el("span", { texto: "valor " + c.valor + ", rola " + c.dado });
    if (c.natureza === F.NATUREZA.CONTADOR && (c.minimo !== null || c.maximo !== null)) {
      return el("span", { texto: c.minimo !== null && c.maximo !== null ? "de " + c.minimo + " a " + c.maximo : c.maximo !== null ? "até " + c.maximo : "a partir de " + c.minimo });
    }
    if (c.natureza === F.NATUREZA.RECURSO) return el("span", { texto: "máximo " + (c.maximo || 0) });
    if (c.natureza === F.NATUREZA.INFORMACAO) return el("span.eu-campo__trecho", { texto: U.texto(c.valor) || "vazia" });
    return null;
  }

  function campoEmEdicao(ctx, c, i, total) {
    var rapido = null;
    if (c.natureza === F.NATUREZA.CONTADOR || c.natureza === F.NATUREZA.RECURSO) {
      var recurso = c.natureza === F.NATUREZA.RECURSO;
      rapido = UI.passo({ valor: c.valor, rotulo: c.nome + ", atual",
        minimo: recurso ? 0 : (c.minimo === null ? -99999 : c.minimo), maximo: recurso ? Math.max(0, c.maximo || 0) : (c.maximo === null ? 99999 : c.maximo),
        aoMudar: function (v, como) { if (v === c.valor) return; c.valor = v; if (como && como.digitado) totalDigitado(ctx, c, "valor"); ctx.alterou(); } });
      rapido.classList.add("r-passo--mini");
      U.$("input", rapido).dataset.foco = "valor-campo-" + c.id;
    }
    if (c.natureza === F.NATUREZA.MARCADOR) {
      rapido = el("label.r-marca", {}, [
        el("input", { type: "checkbox", checked: !!c.marcado, "aria-label": c.nome, dataset: { foco: "valor-campo-" + c.id }, onchange: function (ev) { c.marcado = ev.target.checked; estado.textContent = c.marcado ? "Ligado" : "Desligado"; ctx.alterou(); } }),
      ]);
      var estado = el("span", { texto: c.marcado ? "Ligado" : "Desligado" });
      rapido.appendChild(estado);
    }
    function mover(d) { E.mover(ctx, ctx.ficha.camposCustomizados, c.id, d, "menu-campo-" + c.id); }
    return el("li.eu-campo", {}, [
      el("div.eu-campo__texto", {}, [
        el("strong.eu-campo__nome", { texto: c.nome }),
        el("span.eu-campo__tipo", {}, [el("span", { texto: nomeDoTipo(c.natureza) }), resumoDoCampo(ctx, c)]),
      ]),
      rapido ? el("div.eu-campo__rapido", {}, [rapido]) : null,
      el("div.eu-campo__acoes", {}, [
        E.botaoEditar("campo", c.id, c.nome, function () { editarCampo(ctx, c.id); }),
        E.menu("campo", c.id, c.nome, [
          i > 0 ? { rotulo: "Subir", aoClicar: function () { mover(-1); } } : null,
          i < total - 1 ? { rotulo: "Descer", aoClicar: function () { mover(1); } } : null,
          total > 1 ? "separador" : null,
          { rotulo: "Excluir campo…", perigo: true, aoClicar: function () { excluirCampo(ctx, c.id); } },
        ]),
      ]),
    ]);
  }

  /* Primeiro para que serve, depois os campos do tipo escolhido. */
  function escolherTipo(ctx, aoEscolher, atual) {
    var m = UI.modal({
      titulo: atual ? "Trocar o tipo do campo" : "Novo campo: para que serve?", fundoFecha: true, classe: "eu-janela",
      conteudo: el("div.criacao-lista.eu-tipos", {}, TIPOS_CAMPO.filter(function (t) { return t.chave !== atual; }).map(function (t) {
        return el("button.criacao-opcao", { type: "button", dataset: { foco: "tipo-" + t.chave }, onclick: function () { m.fechar(); aoEscolher(t.chave); } }, [
          el("span.criacao-opcao__nome", { texto: t.nome }), el("span.criacao-opcao__texto", { texto: t.texto }),
        ]);
      })),
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
    });
  }

  /* O campo no tipo novo: o que serve aos dois vai junto (o valor de um
     contador num recurso), o resto não tem onde ficar. */
  function converterCampo(c, tipo) {
    var N = F.NATUREZA, numeros = [N.ROLAVEL, N.CONTADOR, N.RECURSO], limites = [N.CONTADOR, N.RECURSO];
    var novo = F.criarCampo(tipo, { id: c.id, nome: c.nome || "Novo campo" });
    if (numeros.indexOf(c.natureza) >= 0 && numeros.indexOf(tipo) >= 0) novo.valor = c.valor;
    if (limites.indexOf(c.natureza) >= 0 && limites.indexOf(tipo) >= 0 && c.maximo !== null) novo.maximo = c.maximo;
    else if (tipo === N.RECURSO && novo.valor > novo.maximo) novo.maximo = novo.valor;
    novo = F.normalizarCampo(novo);
    novo.nome = c.nome;
    return novo;
  }
  function perdasDoCampo(c, novo) {
    var ROTULOS = { formula: "a fórmula", dado: "o dado", valor: c.natureza === F.NATUREZA.INFORMACAO ? "o texto" : "o valor", minimo: "o mínimo", maximo: "o máximo", marcado: "a marca" };
    return Object.keys(ROTULOS).filter(function (k) {
      var v = c[k];
      return v !== undefined && v !== null && v !== "" && v !== false && !(k === "valor" && v === 0) && novo[k] !== v;
    }).map(function (k) {
      var v = U.texto(c[k]);
      return ROTULOS[k] + (k === "marcado" ? "" : " “" + (v.length > 60 ? v.slice(0, 60) + "…" : v) + "”");
    });
  }

  function editarCampo(ctx, idAtual, tipoNovo) {
    var id = idAtual || U.uuid();
    var original = idAtual ? U.porId(ctx.ficha.camposCustomizados, id) : null;
    if (idAtual && !original) return;
    /* O que cada tipo tinha antes de uma troca: voltar atrás na mesma
       janela devolve tudo. */
    var guardados = Object.create(null);
    var ed;

    function trocarPara(tipo) {
      var c = ed.item();
      var nova = guardados[tipo] ? Object.assign({}, guardados[tipo], { nome: c.nome }) : converterCampo(c, tipo);
      function trocar() {
        guardados[c.natureza] = U.copiar(c);
        Object.keys(c).forEach(function (k) { delete c[k]; });
        Object.assign(c, nova);
        ed.mexeu();
        ed.pintar();
        E.focar("cp-tipo");
      }
      var perdas = perdasDoCampo(c, nova);
      var regras = original ? T.regrasQueConsultam(ed.ficha, id) : [];
      if (!perdas.length && !regras.length) { trocar(); return; }
      UI.confirmar({
        titulo: "Virar " + nomeDoTipo(tipo) + "?",
        texto: (perdas.length ? nomeDoTipo(tipo) + " não tem onde guardar " + perdas.join(", ").replace(/, ([^,]*)$/, " e $1") + ". Ao aplicar, isso se perde." : "") +
          (regras.length ? " " + regras.length + " regra(s) consultam este campo (" + regras.slice(0, 4).map(function (r) { return r.nome; }).join(", ") + ") e podem parar de rodar com o tipo novo." : ""),
        detalhe: "Até aplicar, dá para voltar ao tipo anterior sem perder nada.",
        rotuloConfirmar: "Trocar o tipo", rotuloCancelar: "Manter " + nomeDoTipo(c.natureza), perigo: true,
      }).then(function (sim) { if (sim) trocar(); });
    }

    ed = E.editar(ctx, {
      titulo: original ? "Editar " + original.nome : "Novo campo",
      foco: "editar-campo-" + id,
      achar: function (f) { return U.porId(f.camposCustomizados, id); },
      criar: original ? null : function (f) {
        if (!Array.isArray(f.camposCustomizados)) f.camposCustomizados = [];
        f.camposCustomizados.push(Object.assign(F.criarCampo(tipoNovo, { id: id }), { nome: "" }));
      },
      montar: function (ed) {
        var c = ed.item(), N = F.NATUREZA;
        function limite(v, rotulo) {
          if (U.aparar(v) === "") return { ok: true, valor: null };
          return V.inteiroEntre(v, -99999, 99999, rotulo);
        }
        function numero(rotulo, chave, op) {
          var p = op || {};
          return ed.entrada({ rotulo: rotulo, foco: "cp-" + chave, tipo: "numero", valor: c[chave], limite: 6, ajuda: p.ajuda,
            validar: p.vazio ? function (v) { return limite(v, rotulo); } : function (v) { return V.inteiroEntre(v, p.min === undefined ? -99999 : p.min, p.max || 99999, rotulo); },
            gravar: function (v) { if (chave === "valor") ed.total(c, "valor", original && original.valor); c[chave] = v; } });
        }
        var proprios = [];
        if (c.natureza === N.FORMULA) {
          var formula = ed.entrada({ rotulo: "Fórmula", foco: "cp-formula", valor: c.formula || "", limite: 1000, dica: "1d20 + @FOR", semCorretor: true,
            validar: D.formulaDigitada, gravar: function (v) { c.formula = v; } });
          proprios = [formula, ed.viva(function () {
            var texto = U.aparar(formula.entrada.value);
            if (!texto) return el("p.t-mini.t-aviso", { texto: "Sem fórmula, o campo não rola." });
            var r = T.previaDaFormula(ed.ficha, texto);
            return el("p.t-mini", { class: r.ok ? "" : "t-erro", texto: r.ok ? "Com os valores de agora: " + r.texto : r.mensagem });
          }), A.inserirReferencia(ed.ctx, formula), el("details.teste-inserir", {}, [
            el("summary.t-mini", { texto: "Como escrever a fórmula" }),
            el("p.t-mini", { texto: "A sintaxe do Rollem (" + D.EXEMPLOS_DA_SINTAXE + "). @FOR é o valor do atributo; rolar(@FOR), uma rolagem nova dele; ultimo(@FOR), o último resultado." }),
          ])];
        }
        if (c.natureza === N.ROLAVEL) proprios = [el("div.eu-linha", {}, [
          numero("Valor", "valor", { min: -9999, max: 999999 }),
          ed.entrada({ rotulo: "Dado", foco: "cp-dado", valor: c.dado, limite: 12, ajuda: "Como 1d20 ou 3d6.", semCorretor: true, validar: V.dado, gravar: function (v) { c.dado = v; } }),
        ])];
        if (c.natureza === N.CONTADOR) proprios = [el("div.eu-linha", {}, [
          numero("Atual", "valor"), numero("Mínimo", "minimo", { vazio: true, ajuda: "Vazio: sem mínimo." }), numero("Máximo", "maximo", { vazio: true, ajuda: "Vazio: sem máximo." }),
        ])];
        if (c.natureza === N.RECURSO) proprios = [el("div.eu-linha", {}, [numero("Atual", "valor", { min: 0 }), numero("Máximo", "maximo", { min: 0 })])];
        if (c.natureza === N.INFORMACAO) proprios = [ed.entrada({ rotulo: "Texto", foco: "cp-valor", tipo: "area", linhas: 4, limite: 2000, valor: c.valor || "",
          validar: function (v) { return { ok: true, valor: U.aparar(v, 2000) }; }, gravar: function (v) { c.valor = v; } })];
        if (c.natureza === N.MARCADOR) proprios = [el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: !!c.marcado, dataset: { foco: "cp-marcado" }, onchange: function (ev) { c.marcado = ev.target.checked; ed.mexeu(); } }), el("span", { texto: "Começa ligado" })])];
        var t = TIPOS_CAMPO.filter(function (x) { return x.chave === c.natureza; })[0] || TIPOS_CAMPO[4];
        return [
          ed.entrada({ rotulo: "Nome", foco: "cp-nome", valor: c.nome, limite: 60, validar: function (v) { return V.nome(v, 60); }, gravar: function (v) { c.nome = v; } }),
        ].concat(proprios, [
          el("div.eu-tipo", {}, [
            el("p.t-mini", {}, [el("strong", { texto: t.nome + ". " }), t.texto]),
            el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Trocar tipo…", dataset: { foco: "cp-tipo" }, onclick: function () { escolherTipo(ctx, trocarPara, c.natureza); } }),
          ]),
        ]);
      },
      validar: function (ed) {
        var c = ed.item(), N = F.NATUREZA;
        if (c.natureza === N.CONTADOR && c.minimo !== null && c.maximo !== null && c.maximo < c.minimo) return { foco: "cp-maximo", mensagem: "O máximo não pode ser menor que o mínimo." };
        if (c.natureza === N.CONTADOR && c.minimo !== null && c.valor < c.minimo) return { foco: "cp-valor", mensagem: "O atual não pode ser menor que o mínimo (" + c.minimo + ")." };
        if ((c.natureza === N.CONTADOR || c.natureza === N.RECURSO) && c.maximo !== null && c.valor > c.maximo) return { foco: "cp-valor", mensagem: "O atual não pode passar do máximo (" + c.maximo + ")." };
        return null;
      },
      remover: { rotulo: "Excluir campo…", aoClicar: function (fechar) { excluirCampo(ctx, id, fechar); } },
    });
  }

  async function excluirCampo(ctx, id, depois) {
    var c = U.porId(ctx.ficha.camposCustomizados, id);
    if (!c) return;
    var regras = T.regrasQueConsultam(ctx.ficha, id);
    var sim = await UI.confirmar({ titulo: "Excluir " + c.nome + "?",
      texto: "O valor guardado nele se perde." + (regras.length ? " " + regras.length + " regra(s) consultam este campo (" + regras.slice(0, 4).map(function (r) { return r.nome; }).join(", ") + ") e param de rodar até a condição ser trocada." : ""),
      detalhe: "Esta ação não pode ser desfeita.", rotuloConfirmar: "Excluir", perigo: true });
    if (!sim || !ctx.podeEditar()) return;
    ctx.ficha.camposCustomizados = ctx.ficha.camposCustomizados.filter(function (x) { return x.id !== id; });
    ctx.alterou();
    if (depois) depois();
    ctx.redesenhar();
  }

  global.RAMASecaoGeral = { blocoSuperior: blocoSuperior, aba: aba, foto: foto, campoCampanha: campoCampanha, campoNome: campoNome };
})(window);
