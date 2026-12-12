/* =====================================================================
   R.A.M.A. — ficha · perícias
   ---------------------------------------------------------------------
   A perícia é o exemplo puro de rolagem dependente: ela não tem dado
   próprio. Rola o dado do atributo vinculado, pega o principal e só
   nele aplica o que é seu — bônus fixo, bônus temporário e os dados
   extras.

   O nome sempre aparece com a sigla do atributo ao lado. ACROBACIA
   sozinho não diz por qual dado ela rola; ACROBACIA (AGI) diz.

   Trocar o atributo de uma perícia é mexer na estrutura da ficha, e
   por isso só acontece no modo edição. Sobrevivência é a exceção
   prevista: ela aceita Intelecto ou Presença, e cada ficha escolhe o
   seu — a escolha continua sendo de edição, mas a lista já vem
   limitada aos dois.

   FÓRMULA (v2.43). Outros sistemas contam os dados de outro jeito: o
   atributo como quantidade, metade dele mais alguma coisa. A perícia
   pode ter uma fórmula ("(@FOR/2+1)d6 + @INT") que substitui o dado do
   atributo, e então o atributo vinculado é opcional. Bônus, temporário
   e dados extras somam por cima, como sempre. A conta é do motor de
   dados (js/dados.js); aqui só se escreve e se mostra.

   SUBPERÍCIAS (schema 39). Uma perícia pode ter subperícias, que herdam
   dela o que não personalizarem: cada componente diz se herda, soma ou
   substitui. Regras em blocos, campos e padrões são opcionais e moram na
   janela Avançado (js/paginas/ficha-regras-teste.js). Quem monta o teste
   é js/testes-universais.js — aqui nenhuma conta é feita.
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

  function aba(ctx) {
    return el("div.pilha--larga", { class: "pilha" }, [
      UI.painel("Perícias", corpo(ctx), {
        acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "Adicionar perícia", onclick: function () { nova(ctx); },
          }),
        ] : null,
      }),
    ]);
  }

  function corpo(ctx) {
    var pericias = ctx.ficha.pericias || [];

    if (!pericias.length) {
      return UI.vazio({
        titulo: "Nenhuma perícia",
        texto: ctx.emEdicao()
          ? "Acrescente perícias para esta ficha."
          : "Entre no modo edição para acrescentar perícias.",
      });
    }

    var ordenadas = ordenar(ctx);
    var barra = barraDeOrdem(ctx);
    /* Cada principal com as subperícias dela, na mesma ordem. */
    var grupos = ordenadas.filter(function (p) { return !T.principalDe(ctx.ficha, p); }).map(function (p) {
      return { p: p, subs: ordenadas.filter(function (s) { return s.paiId === p.id; }) };
    });

    if (ctx.emEdicao()) {
      var arrastar = modoDe(ctx) === "personalizada" && !!global.RAMAArrastar && !!global.RAMAOrganizar;
      var lista = el("div.pilha--curta", { class: "pilha", dataset: { arrastarLista: "pericias" } }, grupos.map(function (g) {
        var cartao = emEdicao(ctx, g.p, arrastar, g.subs);
        cartao.dataset.arrastarItem = g.p.id;
        cartao.dataset.arrastarRotulo = g.p.nome;
        return cartao;
      }));
      if (arrastar) ligarArraste(ctx, lista, grupos.map(function (g) { return g.p.id; }));
      return el("div.pilha--curta", { class: "pilha" }, [barra, lista]);
    }

    return el("div.pilha--curta", { class: "pilha" }, [
      barra,
      el("div.pericias.pericias--colunas", {}, grupos.map(function (g) {
        return el("div.pericia-grupo", {}, [normal(ctx, g.p)].concat(g.subs.map(function (s) { return normal(ctx, s); })));
      })),
    ]);
  }

  /* =================================================================
     ORDEM (v2.42) — a mesma escolha da ficha de Ordem
     -----------------------------------------------------------------
     Alfabética (o padrão: procurar "Percepção" é a operação mais
     frequente da aba), pelo bônus — o mesmo número que o botão mostra,
     bônus fixo + temporário, sem os dados extras — ou personalizada. A
     personalizada é a ordem da própria lista `pericias`: arrastar mexe
     só nela, e trocar de modo não a perde. Empate desempata pelo nome.
     ================================================================= */

  var ROTULOS_DE_ORDEM = {
    az: "Alfabética",
    maior: "Maior bônus primeiro",
    menor: "Menor bônus primeiro",
    personalizada: "Personalizada",
  };

  function organizacao(ctx) {
    if (!ctx.ficha.organizacao || typeof ctx.ficha.organizacao !== "object") ctx.ficha.organizacao = F.normalizarOrganizacao(null);
    if (!ctx.ficha.organizacao.pericias) ctx.ficha.organizacao.pericias = F.normalizarOrganizacao(null).pericias;
    return ctx.ficha.organizacao.pericias;
  }

  function modoDe(ctx) {
    var m = organizacao(ctx).modo;
    return F.MODOS_DE_PERICIA.indexOf(m) >= 0 ? m : "az";
  }

  function ordenar(ctx) {
    var modo = modoDe(ctx);
    var pericias = ctx.ficha.pericias || [];
    if (modo === "personalizada") return pericias.slice();
    var nome = function (a, b) {
      return U.compararNomes(a.nome, b.nome) || (a.id < b.id ? -1 : (a.id > b.id ? 1 : 0));
    };
    if (modo === "maior" || modo === "menor") {
      var sinal = modo === "maior" ? -1 : 1;
      var bonus = {};
      pericias.forEach(function (p) { bonus[p.id] = F.bonusDaPericia(p, ctx.ficha); });
      return pericias.slice().sort(function (a, b) {
        return (sinal * (bonus[a.id] - bonus[b.id])) || nome(a, b);
      });
    }
    return pericias.slice().sort(nome);
  }

  function definirModo(ctx, modo) {
    var org = organizacao(ctx);
    if (org.modo === modo || F.MODOS_DE_PERICIA.indexOf(modo) < 0) return;
    org.modo = modo;
    ctx.alterou();
    ctx.redesenhar();
    var s = document.querySelector('[data-foco="ordem-pericias-universal"]');
    if (s) s.focus();
  }

  /* A primeira vez na personalizada começa da ordem que está na tela,
     para nada pular. Uma personalizada já arrumada nunca é tocada: ela
     só existe enquanto alguém arrastou. */
  function usarPersonalizada(ctx) {
    var org = organizacao(ctx);
    if (!org.arrumada) {
      ctx.ficha.pericias = ordenar(ctx);
      org.arrumada = true;
    }
    definirModo(ctx, "personalizada");
  }

  function barraDeOrdem(ctx) {
    var modo = modoDe(ctx);
    var id = "ordem-pericias-" + U.uuid().slice(0, 6);
    return el("div.pilha--curta", { class: "pilha" }, [
      el("div.ordenacao-barra", {}, [
        el("span.ordenacao", {}, [
          el("label.ordenacao__rotulo", { for: id, texto: "Ordenar" }),
          el("select.r-selecao.ordenacao__selecao", {
            id: id,
            dataset: { foco: "ordem-pericias-universal" },
            onchange: function (ev) {
              if (ev.target.value === "personalizada") usarPersonalizada(ctx);
              else definirModo(ctx, ev.target.value);
            },
          }, F.MODOS_DE_PERICIA.map(function (m) {
            return el("option", { value: m, selected: m === modo, texto: ROTULOS_DE_ORDEM[m] });
          })),
        ]),
      ]),
      ctx.emEdicao()
        ? (modo === "personalizada"
            ? el("span.t-mini", { texto: "Arraste pela alça para mudar esta ordem — ou, com o foco na alça, use ↑ e ↓." })
            : el("div.ordenacao-arrastar", {}, [
                el("span.t-mini", { texto: "Esta ordem é automática. Para arrastar, use a ordem personalizada — a guardada continua como estava." }),
                el("button.r-botao.r-botao--mini", {
                  type: "button", texto: "Usar ordem personalizada",
                  onclick: function () { usarPersonalizada(ctx); },
                }),
              ]))
        : null,
    ]);
  }

  /* Arrastar muda só a posição na lista `pericias`: nome, bônus,
     atributo e dados extras não são tocados. */
  function ligarArraste(ctx, lista, ids) {
    var O = global.RAMAOrganizar;
    function aplicar(mudou) {
      if (!mudou) return false;
      organizacao(ctx).arrumada = true;
      ctx.alterou();
      ctx.redesenhar();
      return true;
    }
    global.RAMAArrastar.ligar(lista, {
      podeSoltar: function () { return { ok: true }; },
      aoSoltar: function (item, destino) { aplicar(O.reposicionar(ctx.ficha.pericias, item.id, destino.indice, ids)); },
      aoTeclado: function (item, direcao) {
        if (!aplicar(O.passo(ctx.ficha.pericias, item.id, direcao, ids))) {
          return { ok: false, motivo: direcao < 0 ? "Já é a primeira." : "Já é a última." };
        }
        return { ok: true };
      },
    });
  }

  /* =================================================================
     MODO NORMAL — um clique, uma rolagem
     ================================================================= */

  function normal(ctx, p) {
    var c = T.compor(ctx.ficha, p);
    var bonus = T.bonusTotal(c);
    var extras = T.dadosDaComposicao(c);
    var previa = T.previaDaPericia(ctx.ficha, p, c);
    var formula = !!c.formula;
    var atributo = c.atributo;
    var erro = !previa.ok;
    var titulo = erro ? "Não rola: " + previa.mensagem
      : formula ? "Rola " + previa.texto + " (fórmula: " + c.formula + ")" : "Rola " + previa.texto + " de " + atributo.nome;
    var automacao = A.regrasAtivas(ctx, p).length;

    var botao = el("button.pericia", {
      type: "button",
      class: [erro ? "pericia--erro" : "", p.paiId ? "pericia--sub" : ""].filter(Boolean).join(" "),
      "aria-label": "Rolar " + c.rotulo + (erro ? ", " + previa.texto : formula ? ", " + previa.texto : ", atributo " + atributo.nome),
      title: titulo,
      onclick: function () { rolar(ctx, p); },
    }, [
      el("span.pericia__nome", {}, [
        el("span", { texto: p.nome }),
        el("span.pericia__attr", {
          texto: "(" + (erro ? previa.texto : formula ? previa.texto : atributo.sigla) + ")",
        }),
      ]),
      el("span.pericia__bonus", {
        class: bonus === 0 && !extras.length ? "pericia__bonus--zero" : "",
        texto: rotuloDoBonus(bonus, extras),
      }),
    ]);

    /* A consulta fica FORA do botão de rolar: ler a descrição, no celular
       ou no teclado, nunca sorteia nada. */
    if (!p.descricao && !automacao) return botao;
    return el("div.pericia-linha", {}, [botao, el("button.r-icone.pericia__sobre", {
      type: "button", title: (p.descricao ? "Descrição" : "") + (p.descricao && automacao ? " e " : "") + (automacao ? "automação ativa" : ""),
      "aria-label": "Sobre " + c.rotulo + (automacao ? " (automação ativa)" : ""), class: automacao ? "pericia__sobre--auto" : "",
      onclick: function () { A.sobre(ctx, p, function () { rolar(ctx, p); }); },
    }, [UI.simbolo("ajuda")])]);
  }

  function rotuloDoBonus(bonus, extras) {
    var partes = [U.comSinal(bonus)];
    extras.forEach(function (m) { partes.push((m.operacao === "-" ? "−" : "+") + m.dado); });
    return partes.join(" ");
  }

  function rolar(ctx, p) {
    var r = F.rolarPericia(ctx.ficha, p);
    if (!r.ok) {
      UI.avisoErro(r.mensagem.indexOf(p.nome) === 0 ? r.mensagem : p.nome + ": " + r.mensagem);
      return;
    }
    global.RAMARolagens.mostrar(r, { nome: r.nome + (r.sigla ? " (" + r.sigla + ")" : ""), notas: r.notas });
  }

  /* =================================================================
     MODO EDIÇÃO
     ================================================================= */

  function emEdicao(ctx, p, arrastar, subs) {
    var pai = T.principalDe(ctx.ficha, p);
    var permitidos = p.atributosPermitidos && p.atributosPermitidos.length > 1
      ? ctx.ficha.atributos.filter(function (a) { return p.atributosPermitidos.indexOf(a.id) >= 0; })
      : ctx.ficha.atributos;
    function atributos(l) { return l.map(function (a) { return { valor: a.id, rotulo: a.nome + " (" + a.sigla + ")" }; }); }

    return el("div.pericia-edicao", { class: pai ? "pericia-edicao--sub" : "" }, [
      arrastar
        ? el("div.pericia-edicao__mover", {}, [
            global.RAMAArrastar.alca({ id: p.id, rotulo: p.nome }),
            el("span.t-mini", { texto: p.nome }),
          ])
        : null,
      el("div.pericia-edicao__linha", { class: pai ? "pericia-edicao__linha--sub" : "" }, [
        UI.campo({
          rotulo: pai ? "Subperícia de " + pai.nome : "Perícia", valor: p.nome, limite: 60,
          aoMudar: function (v, entrada) { p.nome = U.aparar(v, 60) || p.nome; entrada.value = p.nome; ctx.alterou(); },
        }),
        pai ? null : campoDeBonus(ctx, p, "bonus", "Bônus"),
        pai ? null : campoDeBonus(ctx, p, "bonusTemporario", "Temporário"),
        el("button.r-icone", {
          type: "button", "aria-label": "Remover " + T.rotulo(ctx.ficha, p),
          onclick: function () { remover(ctx, p); },
        }, [UI.simbolo("lixeira")]),
      ]),

      pai
        ? UI.campo({
            rotulo: "Atributo", tipo: "selecao",
            valor: T.modo(p, "atributo") === "herdar" ? "" : p.atributoId || "-",
            opcoes: [{ valor: "", rotulo: "Herdar" + (F.atributoDaPericia(ctx.ficha, pai) ? " (" + F.atributoDaPericia(ctx.ficha, pai).nome + ")" : "") }].concat(atributos(ctx.ficha.atributos)),
            aoMudar: function (v) { A.definirModo(p, "atributo", v ? "proprio" : ""); p.atributoId = v || null; ctx.alterou(); ctx.redesenhar(); },
          })
        : UI.campo({
            rotulo: "Atributo vinculado",
            tipo: "selecao",
            valor: p.atributoId || "",
            opcoes: [{ valor: "", rotulo: "Nenhum (só a fórmula)" }].concat(atributos(permitidos)),
            aoMudar: function (v) { p.atributoId = v || null; ctx.alterou(); ctx.redesenhar(); },
          }),

      p.atributosPermitidos && p.atributosPermitidos.length > 1
        ? el("p.t-mini", { texto: "Esta perícia aceita mais de um atributo. Escolha o que vale nesta ficha." })
        : null,

      pai ? heranca(ctx, p, pai, "bonus", "Bônus", U.comSinal(F.bonusDaPericia(pai, ctx.ficha)), function () {
        return el("div.editar-grade", {}, [campoDeBonus(ctx, p, "bonus", "Bônus dela"), campoDeBonus(ctx, p, "bonusTemporario", "Temporário dela")]);
      }) : null,
      pai ? heranca(ctx, p, pai, "dados", "Dados extras", T.compor(ctx.ficha, pai).dados.map(function (m) { return (m.operacao === "-" ? "−" : "+") + m.dado; }).join(" ") || "nenhum", function () { return dadosExtras(ctx, p); }) : null,

      pai
        ? UI.campo({
            rotulo: "Rolagem", tipo: "selecao", valor: T.modo(p, "formula"),
            opcoes: [{ valor: "herdar", rotulo: "Herdar da principal" }, { valor: "propria", rotulo: "Personalizar (fórmula ou atributo dela)" }],
            aoMudar: function (v) { A.definirModo(p, "formula", v === "herdar" ? "" : v); ctx.alterou(); ctx.redesenhar(); },
          })
        : null,
      !pai || T.modo(p, "formula") === "propria" ? campoDaFormula(ctx, p) : null,

      pai ? null : dadosExtras(ctx, p),
      campoDaDescricao(ctx, p),
      resumoDaAutomacao(ctx, p),
      acoes(ctx, p, pai),
      subs && subs.length
        ? el("div.pericia-edicao__subs", { role: "group", "aria-label": "Subperícias de " + p.nome }, subs.map(function (s) { return emEdicao(ctx, s, false, null); }))
        : null,
    ]);
  }

  function campoDeBonus(ctx, p, chave, rotulo) {
    return UI.campo({
      rotulo: rotulo, tipo: "numero", valor: p[chave],
      aoMudar: function (v, entrada) {
        var r = V.bonus(v);
        if (!r.ok) { entrada.value = String(p[chave]); UI.avisoErro(r.mensagem); return; }
        p[chave] = r.valor;
        /* um total digitado (ver ficha-geral: totalDigitado) */
        var P = global.RAMAProgressao;
        if (P && P.marcarTotal) P.marcarTotal(ctx.ficha, p, chave);
        ctx.alterou();
      },
    });
  }

  /* Herdar, somar ou substituir: só quem personaliza vê os próprios
     campos — um número escrito que não vale nada confundiria. */
  function heranca(ctx, p, pai, chave, nome, daPrincipal, campos) {
    var m = T.modo(p, chave);
    return el("div.pilha--curta", { class: "pilha" }, [
      UI.campo({
        rotulo: nome, tipo: "selecao", valor: m,
        opcoes: [
          { valor: "herdar", rotulo: "Herdar de " + pai.nome + " (" + daPrincipal + ")" },
          { valor: "somar", rotulo: "Somar ao de " + pai.nome },
          { valor: "substituir", rotulo: "Usar só o desta subperícia" },
        ],
        aoMudar: function (v) { A.definirModo(p, chave, v === "herdar" ? "" : v); ctx.alterou(); ctx.redesenhar(); },
      }),
      m === "herdar" ? null : campos(),
    ]);
  }

  function campoDaDescricao(ctx, p) {
    return el("details.teste-inserir", { open: p.descricao ? true : null }, [
      el("summary.t-mini", { texto: "Descrição (opcional)" }),
      UI.campo({
        rotulo: "Descrição de " + p.nome, tipo: "area", linhas: 3, limite: T.MAX.descricao, valor: p.descricao || "",
        ajuda: "Aparece no “?” ao lado da perícia, no modo normal.",
        aoMudar: function (v) { var t = U.aparar(v, T.MAX.descricao); if (t) p.descricao = t; else delete p.descricao; ctx.alterou(); },
      }),
    ]);
  }

  function resumoDaAutomacao(ctx, p) {
    var ativas = A.regrasAtivas(ctx, p);
    if (!ativas.length) return null;
    return el("details.teste-inserir.pericia-edicao__auto", {}, [
      el("summary", {}, [el("span.etiqueta.etiqueta--calculo", { texto: "automação ativa" }), el("span.t-mini", { texto: " " + ativas.map(function (x) { return x.regra.nome; }).join(", ") })]),
    ].concat(ativas.reduce(function (l, x) { return l.concat(T.explicarRegra(ctx.ficha, x.regra)); }, []).map(function (t) { return el("p.t-mini", { texto: t }); })));
  }

  function acoes(ctx, p, pai) {
    function b(texto, aoClicar, rotulo) { return el("button.r-botao.r-botao--mini", { type: "button", texto: texto, "aria-label": rotulo || null, onclick: aoClicar }); }
    function mover(d) {
      var irmas = ordenar(ctx).filter(function (x) { return x.paiId === p.paiId; }).map(function (x) { return x.id; });
      if (global.RAMAOrganizar.passo(ctx.ficha.pericias, p.id, d, irmas)) { ctx.alterou(); ctx.redesenhar(); }
    }
    var personalizada = pai && modoDe(ctx) === "personalizada" && global.RAMAOrganizar;
    return el("div.faixa", {}, [
      pai ? null : b("+ Subperícia", function () {
        ctx.ficha.pericias.splice(ctx.ficha.pericias.indexOf(p) + 1 + T.subsDe(ctx.ficha, p).length, 0, T.novaSubpericia(p));
        ctx.alterou(); ctx.redesenhar();
      }, "Criar subperícia de " + p.nome),
      personalizada ? b("↑", function () { mover(-1); }, "Subir " + p.nome) : null,
      personalizada ? b("↓", function () { mover(1); }, "Descer " + p.nome) : null,
      b("Duplicar", function () { duplicar(ctx, p); }, "Duplicar " + T.rotulo(ctx.ficha, p)),
      b("Avançado…", function () { A.abrir(ctx, p, "pericia"); }, "Avançado de " + T.rotulo(ctx.ficha, p) + ": regras em blocos, campos e padrões"),
    ]);
  }

  /* =================================================================
     FÓRMULA DOS DADOS (v2.43)
     -----------------------------------------------------------------
     Vazia, a perícia rola o dado do atributo vinculado — o de sempre.
     Escrita, ela manda: a prévia mostra a conta com os valores de agora
     ("3d6 + 2"), e o erro aparece embaixo do campo, sem apagar o que foi
     digitado. A prévia acompanha a digitação; gravar é no "change".
     ================================================================= */

  var AJUDA_DA_FORMULA = "Vazia: rola o que o atributo rola. Exemplos: @FOR d6 (o valor de FOR como quantidade) · " +
    "(@FOR/2 + 1)d6 + @INT · 1d20 + @ATRIBUTO (o vinculado) · rolar(@FOR) + 2 (uma rolagem nova de FOR) · ultimo(@FOR) + 2 (o último resultado, sem rolar). " +
    "Funções: piso, teto, arred, min, max, abs. Divisões arredondam para baixo no fim.";

  var ROTULOS_DE_CONTAGEM = {
    soma: "Somar todos os dados",
    maior: "Valer o maior dado (do primeiro grupo)",
    menor: "Valer o menor dado (do primeiro grupo)",
  };

  function campoDaFormula(ctx, p) {
    var previa = el("p.t-mini.pericia-edicao__previa", { "aria-live": "polite" });
    var campo = UI.campo({
      rotulo: "Fórmula dos dados (opcional)",
      valor: p.formula || "",
      limite: D.MAX_FORMULA,
      dica: "ex.: (@FOR/2 + 1)d6 + @INT",
      ajuda: AJUDA_DA_FORMULA,
      aoMudar: function (v) {
        var antes = !!U.aparar(p.formula);
        p.formula = U.aparar(v, D.MAX_FORMULA);
        ctx.alterou();
        /* Ligar ou desligar a fórmula muda o resto do bloco. */
        if (antes !== !!p.formula) ctx.redesenhar();
      },
    });
    campo.entrada.setAttribute("spellcheck", "false");
    campo.entrada.setAttribute("autocapitalize", "off");

    function atualizar() {
      var texto = U.aparar(campo.entrada.value);
      if (!texto) {
        campo.marcarErro("");
        var sem = T.previaDaPericia(ctx.ficha, p);
        previa.textContent = sem.ok ? "" : "Sem atributo e sem fórmula, esta perícia não rola.";
        previa.classList.toggle("t-erro", !sem.ok);
        return;
      }
      var r = T.previaDeTexto(ctx.ficha, texto, { pericia: p });
      campo.marcarErro(r.ok ? "" : r.mensagem);
      previa.classList.remove("t-erro");
      previa.textContent = r.ok ? "Com os valores de agora: " + r.texto : "";
    }
    campo.entrada.addEventListener("input", atualizar);
    atualizar();

    var partes = [campo, previa, A.inserirReferencia(ctx, campo, { vinculado: true })];
    if (U.aparar(p.formula)) {
      partes.push(UI.campo({
        rotulo: "Como os dados contam",
        tipo: "selecao",
        valor: D.contagemValida(p.contagem),
        opcoes: D.CONTAGENS.map(function (c) { return { valor: c, rotulo: ROTULOS_DE_CONTAGEM[c] }; }),
        ajuda: "“Maior” e “menor” elegem um dado do primeiro grupo da fórmula (como 2d20 de atributo) e decidem o crítico; os outros dados somam. Vale para os dados escritos aqui: rolar() e ultimo() já chegam contados.",
        aoMudar: function (v) { p.contagem = D.contagemValida(v); ctx.alterou(); },
      }));
    }
    return el("div.pilha--curta", { class: "pilha" }, partes);
  }

  /* =================================================================
     DADOS EXTRAS
     -----------------------------------------------------------------
     Cada modificador é guardado inteiro e separado — operação e
     expressão — e não achatado num texto tipo "+1d6-1d4". Achatado,
     seria preciso reinterpretar a string toda vez que alguém quisesse
     tirar só um deles.
     ================================================================= */

  function dadosExtras(ctx, p) {
    var lista = p.dadosExtras || [];

    return el("div.r-campo", {}, [
      el("span.r-rotulo", { texto: "Dados extras" }),
      el("div.dados-extras", {}, lista.map(function (m) {
        return el("span.dado-extra", {
          class: m.operacao === "-" ? "dado-extra--menos" : "dado-extra--mais",
        }, [
          el("span", { texto: (m.operacao === "-" ? "−" : "+") + m.dado }),
          el("button.r-icone", {
            type: "button",
            estilo: { width: "20px", height: "20px" },
            "aria-label": "Remover dado extra " + m.dado,
            onclick: function () {
              p.dadosExtras = p.dadosExtras.filter(function (x) { return x.id !== m.id; });
              ctx.alterou();
              ctx.redesenhar();
            },
          }, [UI.simbolo("x", 12)]),
        ]);
      }).concat([
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "+ Dado",
          onclick: function () { acrescentarDado(ctx, p); },
        }),
      ])),
      el("p.r-ajuda", { texto: "Rolados junto com a perícia e somados (ou subtraídos) do resultado principal." }),
    ]);
  }

  async function acrescentarDado(ctx, p) {
    var operacao = "+";

    var expressao = UI.campo({ rotulo: "Expressão", valor: "1d6", limite: 12, dica: "1d6, 2d4…" });

    var alternar = el("div.modo", {}, ["+", "-"].map(function (op) {
      return el("button.modo__opcao", {
        type: "button",
        texto: op === "+" ? "Somar" : "Subtrair",
        "aria-pressed": String(op === operacao),
        onclick: function (ev) {
          operacao = op;
          U.$$(".modo__opcao", ev.target.parentNode).forEach(function (b) {
            b.setAttribute("aria-pressed", String(b === ev.target));
          });
        },
      });
    }));

    UI.modal({
      titulo: "Dado extra",
      conteudo: [
        el("div.r-campo", {}, [el("span.r-rotulo", { texto: "Operação" }), alternar]),
        expressao,
        el("p.t-mini", { texto: "Todos os dados desta expressão são somados entre si, e o resultado entra no total da perícia." }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: "Acrescentar",
          classe: "r-botao--principal",
          aoClicar: function (fechar) {
            var r = V.dado(expressao.entrada.value);
            if (!r.ok) { expressao.marcarErro(r.mensagem); return; }

            if (!Array.isArray(p.dadosExtras)) p.dadosExtras = [];
            p.dadosExtras.push({ id: U.uuid(), operacao: operacao, dado: r.valor });

            ctx.alterou();
            fechar();
            ctx.redesenhar();
          },
        },
      ],
    });
  }

  /* =================================================================
     CRIAR E REMOVER
     ================================================================= */

  function nova(ctx) {
    if (!ctx.ficha.atributos.length) {
      UI.avisoErro("Crie um atributo antes de acrescentar perícias.");
      return;
    }
    ctx.ficha.pericias.push({
      id: U.uuid(),
      natureza: F.NATUREZA.DEPENDENTE,
      nome: "Nova perícia",
      atributoId: ctx.ficha.atributos[0].id,
      bonus: 0,
      bonusTemporario: 0,
      dadosExtras: [],
      formula: "",
      contagem: "soma",
    });
    ctx.alterou();
    ctx.redesenhar();
  }

  function tirar(ctx, ids) {
    ctx.ficha.pericias = ctx.ficha.pericias.filter(function (x) { return ids.indexOf(x.id) < 0; });
    ctx.alterou();
    ctx.redesenhar();
  }

  /* O que mais depende do que vai sair: ataques e regras. */
  function impacto(ctx, saem) {
    var ids = saem.map(function (x) { return x.id; });
    var ataques = ((ctx.ficha.inventario && ctx.ficha.inventario.itens) || []).filter(function (i) { return ids.indexOf(i.periciaId) >= 0; });
    var regras = ids.reduce(function (l, id) { return l.concat(T.regrasQueConsultam(ctx.ficha, id)); }, []).filter(function (r, i, l) { return l.indexOf(r) === i; });
    return [
      ataques.length ? "Ataques que ficam sem perícia: " + ataques.map(function (i) { return i.nome; }).join(", ") + "." : "",
      regras.length ? "Regras que param de rodar até a condição ser trocada: " + regras.map(function (r) { return r.nome; }).join(", ") + "." : "",
    ].filter(Boolean).join(" ");
  }

  async function remover(ctx, p) {
    var subs = T.subsDe(ctx.ficha, p);
    if (!subs.length) {
      var certeza = await UI.confirmar({
        titulo: "Remover " + T.rotulo(ctx.ficha, p) + "?",
        texto: "A perícia será removida desta ficha. " + impacto(ctx, [p]),
        detalhe: "Esta ação não pode ser desfeita.",
        rotuloConfirmar: "Remover",
        perigo: true,
      });
      if (certeza) tirar(ctx, [p.id]);
      return;
    }

    var tudo = impacto(ctx, [p].concat(subs)), so = impacto(ctx, [p]);
    UI.modal({
      titulo: "Remover " + p.nome + "?",
      conteudo: [
        el("p", { texto: p.nome + " tem " + subs.length + " subperícia(s): " + subs.map(function (s) { return s.nome; }).join(", ") + "." }),
        el("p.t-mini", { texto: "Manter: elas viram perícias independentes e continuam rolando o mesmo, com uma cópia do que herdavam." + (so ? " " + so : "") }),
        el("p.t-mini", { texto: "Remover tudo: elas saem junto." + (tudo ? " " + tudo : "") }),
        el("p.t-mini", { texto: "Esta ação não pode ser desfeita." }),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Remover tudo", classe: "r-botao--perigo", aoClicar: function (f) { f(); tirar(ctx, [p].concat(subs).map(function (x) { return x.id; })); } },
        { rotulo: "Manter as subperícias", classe: "r-botao--principal", aoClicar: function (f) {
          f();
          subs.forEach(function (s) { T.tornarIndependente(ctx.ficha, s); });
          tirar(ctx, [p.id]);
        } },
      ],
    });
  }

  function duplicar(ctx, p) {
    var subs = T.subsDe(ctx.ficha, p);
    function fazer(comSubs) {
      var nova = T.duplicarPericia(ctx.ficha, p, comSubs);
      ctx.alterou();
      ctx.redesenhar();
      UI.avisoOk("“" + nova.nome + "” foi criada com as mesmas configurações. Mudar uma não muda a outra.");
    }
    if (!subs.length) { fazer(false); return; }
    UI.modal({
      titulo: "Duplicar " + p.nome,
      conteudo: [el("p", { texto: "Incluir na cópia as " + subs.length + " subperícia(s)? " + subs.map(function (s) { return s.nome; }).join(", ") + "." })],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Só a perícia", aoClicar: function (f) { f(); fazer(false); } },
        { rotulo: "Com as subperícias", classe: "r-botao--principal", aoClicar: function (f) { f(); fazer(true); } },
      ],
    });
  }

  global.RAMASecaoPericias = { aba: aba, rolar: rolar };
})(window);
