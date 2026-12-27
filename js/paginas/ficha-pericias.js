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

   EDIÇÃO. A lista continua uma lista: cada perícia é uma linha com o
   nome, o que ela tem de especial por escrito e o bônus fixo, que muda
   ali mesmo. Tocar no nome abre a janela só dela, sobre um rascunho
   (js/paginas/ficha-edicao.js).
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

  function aba(ctx) {
    return el("div.pilha--larga", { class: "pilha" }, [
      UI.painel("Perícias", corpo(ctx), {
        acoes: ctx.emEdicao() ? [
          el("button.r-botao.r-botao--mini", {
            type: "button", texto: "Adicionar perícia", dataset: { foco: "pericia-adicionar" }, onclick: function () { nova(ctx); },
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
      return listaEmEdicao(ctx, barra, grupos);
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

  /* O que se procurou na lista, enquanto a ficha é a mesma. */
  var procura = { ficha: "", texto: "" };
  var MINIMO_PARA_PROCURAR = 12;

  function listaEmEdicao(ctx, barra, grupos) {
    var arrastar = modoDe(ctx) === "personalizada" && !!global.RAMAArrastar && !!global.RAMAOrganizar;
    var lista = el("div.eu-pericias", { class: arrastar ? "eu-pericias--arrastar" : "", dataset: { arrastarLista: "pericias" } }, grupos.map(function (g) {
      return el("div.eu-pericia-grupo", { dataset: { arrastarItem: g.p.id, arrastarRotulo: g.p.nome } }, [linhaEmEdicao(ctx, g.p, arrastar)].concat(g.subs.map(function (x) { return linhaEmEdicao(ctx, x, false); })));
    }));
    if (arrastar) ligarArraste(ctx, lista, grupos.map(function (g) { return g.p.id; }));

    var busca = null, vazio = el("p.t-mini", { role: "status", hidden: true });
    if (ctx.ficha.pericias.length >= MINIMO_PARA_PROCURAR) {
      var dona = String(ctx.personagemId || "");
      if (procura.ficha !== dona) procura = { ficha: dona, texto: "" };
      busca = el("input.r-entrada", { type: "search", value: procura.texto, placeholder: "Localizar perícia", "aria-label": "Localizar perícia", dataset: { foco: "pericia-localizar" },
        oninput: function (ev) { procura.texto = ev.target.value; filtrar(); } });
      filtrar();
    }
    function filtrar() {
      var q = U.chaveDeBusca(procura.texto), achou = 0;
      grupos.forEach(function (g, i) {
        var tem = !q || [g.p].concat(g.subs).some(function (x) { return U.chaveDeBusca(x.nome).indexOf(q) >= 0; });
        lista.children[i].hidden = !tem;
        if (tem) achou++;
      });
      vazio.hidden = achou > 0;
      vazio.textContent = achou ? "" : "Nenhuma perícia com “" + procura.texto.trim() + "”.";
    }
    return el("div.pilha--curta", { class: "pilha" }, [
      el("div.eu-barra", {}, [busca, barra]),
      el("p.t-mini", { texto: "Toque no nome para configurar a perícia. O número ao lado é o bônus fixo, e muda na hora." }),
      lista,
      vazio,
    ]);
  }

  /* O que a perícia tem além do bônus e do atributo, por escrito. */
  function marcasDa(ctx, p, pai, previa) {
    var ficha = ctx.ficha;
    var l = [previa.ok ? "" : { erro: "não rola", dica: previa.mensagem }];
    if (pai) {
      var proprias = [["atributo", "atributo"], ["bonus", "bônus"], ["dados", "dados extras"], ["formula", "rolagem"]].filter(function (x) { return T.modo(p, x[0]) !== "herdar"; }).map(function (x) { return x[1]; });
      l.push(proprias.length ? "própria: " + proprias.join(", ") : "herda tudo");
    } else {
      if (F.temFormula(p)) l.push("fórmula");
      (p.dadosExtras || []).forEach(function (m) { l.push((m.operacao === "-" ? "−" : "+") + m.dado); });
    }
    if (p.bonusTemporario && (!pai || T.modo(p, "bonus") !== "herdar")) l.push("temporário " + U.comSinal(p.bonusTemporario));
    if ((p.regras || []).some(function (r) { return r.ativa; })) l.push("automação");
    var padroes = pai ? [] : T.padroesQueValem(ficha, p);
    if (padroes.length) l.push("padrão " + padroes.map(function (x) { return x.nome; }).join(", "));
    return E.marcas(l);
  }

  function linhaEmEdicao(ctx, p, arrastar) {
    var pai = T.principalDe(ctx.ficha, p);
    var c = T.compor(ctx.ficha, p);
    var previa = T.previaDaPericia(ctx.ficha, p, c);
    var nome = T.rotulo(ctx.ficha, p);
    var herda = pai && T.modo(p, "bonus") === "herdar";
    var personalizada = modoDe(ctx) === "personalizada" && global.RAMAOrganizar;
    function mover(d) {
      var irmas = ordenar(ctx).filter(function (x) { return (x.paiId || "") === (p.paiId || ""); }).map(function (x) { return x.id; });
      if (!global.RAMAOrganizar.passo(ctx.ficha.pericias, p.id, d, irmas)) return;
      organizacao(ctx).arrumada = true;
      ctx.alterou(); ctx.redesenhar(); E.focar("menu-pericia-" + p.id);
    }
    return el("div.eu-pericia", { class: pai ? "eu-pericia--sub" : "" }, [
      arrastar ? global.RAMAArrastar.alca({ id: p.id, rotulo: p.nome }) : null,
      el("button.eu-pericia__abrir", { type: "button", "aria-label": "Editar " + nome, dataset: { foco: "editar-pericia-" + p.id }, onclick: function () { editarPericia(ctx, p.id); } }, [
        el("span.eu-pericia__nome", {}, [el("strong", { texto: p.nome }), c.atributo ? el("span.pericia__attr", { texto: "(" + c.atributo.sigla + ")" }) : null]),
        marcasDa(ctx, p, pai, previa),
        el("span.eu-pericia__editar", { "aria-hidden": "true" }, [UI.simbolo("lapis", 12), el("span", { texto: "Editar" })]),
      ]),
      herda
        ? el("span.eu-pericia__herdado", { title: "Herdado de " + pai.nome, texto: U.comSinal(bonusHerdavel(c)) })
        : E.numeroRapido({ rotulo: "Bônus de " + nome, foco: "bonus-pericia-" + p.id, valor: p.bonus, validar: V.bonus,
            gravar: function (v) { p.bonus = v; marcarTotal(ctx, p, "bonus"); ctx.alterou(); if (!pai) atualizarHerdados(ctx, p); } }),
      E.menu("pericia", p.id, nome, [
        pai ? null : { rotulo: "Criar subperícia…", aoClicar: function () { editarPericia(ctx, null, { paiId: p.id }); } },
        { rotulo: "Duplicar", aoClicar: function () { duplicar(ctx, p); } },
        { rotulo: "Regras, campos e padrões…", aoClicar: function () { editarPericia(ctx, p.id, { regras: true }); } },
        personalizada ? { rotulo: "Subir", aoClicar: function () { mover(-1); } } : null,
        personalizada ? { rotulo: "Descer", aoClicar: function () { mover(1); } } : null,
        "separador",
        { rotulo: "Remover…", perigo: true, aoClicar: function () { remover(ctx, p.id); } },
      ]),
    ]);
  }

  /* O bônus mostrado nas subperícias que herdam acompanha o da principal. */
  function atualizarHerdados(ctx, p) {
    T.subsDe(ctx.ficha, p).forEach(function (x) {
      var b = U.$$("[data-foco]").filter(function (n) { return n.dataset.foco === "editar-pericia-" + x.id; })[0];
      var alvo = b && U.$(".eu-pericia__herdado", b.parentNode);
      if (alvo) alvo.textContent = U.comSinal(F.bonusDaPericia(x, ctx.ficha));
    });
  }

  /* um total digitado (ver ficha-geral: totalDigitado) */
  function marcarTotal(ctx, p, chave) {
    var P = global.RAMAProgressao;
    if (P && P.marcarTotal) P.marcarTotal(ctx.ficha, p, chave);
  }

  /* =================================================================
     A JANELA DE UMA PERÍCIA
     ================================================================= */

  function editarPericia(ctx, idAtual, opcoes) {
    var op = opcoes || {};
    var id = idAtual || U.uuid();
    var original = idAtual ? U.porId(ctx.ficha.pericias, id) : null;
    if (idAtual && !original) return;
    var principal = op.paiId ? U.porId(ctx.ficha.pericias, op.paiId) : null;
    var ed = E.editar(ctx, {
      titulo: original ? "Editar " + T.rotulo(ctx.ficha, original) : principal ? "Nova subperícia de " + (principal.nome || "perícia sem nome") : "Nova perícia",
      largo: true,
      foco: "editar-pericia-" + id,
      achar: function (f) { return U.porId(f.pericias, id); },
      criar: original ? null : function (f) {
        if (principal) {
          var pai = U.porId(f.pericias, principal.id);
          f.pericias.splice(f.pericias.indexOf(pai) + 1 + T.subsDe(f, pai).length, 0, Object.assign(T.novaSubpericia(pai), { id: id, nome: "" }));
        } else {
          f.pericias.push({ id: id, natureza: F.NATUREZA.DEPENDENTE, nome: "", atributoId: f.atributos[0].id, bonus: 0, bonusTemporario: 0, dadosExtras: [], formula: "", contagem: "soma" });
        }
      },
      montar: function (ed) { return montarEditor(ed, original); },
      remover: { rotulo: "Remover…", aoClicar: function (fechar) { remover(ctx, id, fechar); } },
    });
    if (op.regras) A.abrir(ed.ctx, ed.item(), "pericia");
  }

  function montarEditor(ed, original) {
    var p = ed.item(), ficha = ed.ficha, pai = T.principalDe(ficha, p);
    var nome = ed.entrada({ rotulo: "Nome", foco: "pe-nome", valor: p.nome, limite: 60, dica: pai ? "ex.: Rastrear" : "ex.: Sobrevivência", validar: function (v) { return V.nome(v, 60); }, gravar: function (v) { p.nome = v; } });
    var agora = E.grupo("Como rola agora", [ed.viva(function () { return A.composicao(ed.ctx, p).el; })]);
    if (pai) return [nome, heranca(ed, p, pai, original), agora, grupoDaDescricao(ed, p), grupoDaAutomacao(ed, p)];
    return [
      E.grupo("Básico", [
        nome,
        el("div.eu-linha", {}, [campoDoAtributo(ed, p), campoDeBonus(ed, p, "bonus", "Bônus", original), campoDeBonus(ed, p, "bonusTemporario", "Temporário", original)]),
        atributosAceitos(ed, p),
      ]),
      agora,
      E.grupo("Dados extras", [dadosExtras(ed, p)]),
      E.grupo("Fórmula no lugar do dado", campoDaFormula(ed, p), { recolhe: true, aberto: F.temFormula(p), ligado: F.temFormula(p), resumo: F.temFormula(p) ? "em uso" : "opcional" }),
      grupoDasSubpericias(ed, p),
      grupoDaDescricao(ed, p),
      grupoDaAutomacao(ed, p),
    ];
  }

  function opcoesDeAtributo(l) { return l.map(function (a) { return { valor: a.id, rotulo: a.nome + " (" + a.sigla + ")" }; }); }

  function campoDoAtributo(ed, p) {
    var limitada = p.atributosPermitidos && p.atributosPermitidos.length > 1;
    var l = limitada ? ed.ficha.atributos.filter(function (a) { return p.atributosPermitidos.indexOf(a.id) >= 0; }) : ed.ficha.atributos;
    return ed.entrada({ rotulo: "Atributo vinculado", foco: "pe-atributo", tipo: "selecao", valor: p.atributoId || "",
      opcoes: [{ valor: "", rotulo: "Nenhum (só a fórmula)" }].concat(opcoesDeAtributo(l)),
      gravar: function (v) { p.atributoId = v || null; } });
  }

  /* Algumas perícias só aceitam certos atributos (Sobrevivência:
     Intelecto ou Presença). A lista limita o que o campo oferece. */
  function atributosAceitos(ed, p) {
    var todos = ed.ficha.atributos;
    if (todos.length < 3 && !p.atributosPermitidos) return null;
    var aceita = function (a) { return !p.atributosPermitidos || p.atributosPermitidos.indexOf(a.id) >= 0; };
    var nomes = todos.filter(aceita).map(function (a) { return a.sigla; });
    return E.grupo("Atributos aceitos", [
      el("p.t-mini", { texto: "Limita as opções do atributo vinculado. Precisam ficar pelo menos dois, contando o que está em uso." }),
      el("div.eu-aceitos", {}, todos.map(function (a) {
        return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: aceita(a), disabled: a.id === p.atributoId, dataset: { foco: "aceita-" + a.id },
          onchange: function (ev) {
            var ids = todos.filter(function (x) { return x.id === a.id ? ev.target.checked : aceita(x); }).map(function (x) { return x.id; });
            if (ids.length < 2) { ev.target.checked = true; ed.aviso("Deixe pelo menos dois atributos aceitos."); return; }
            if (ids.length === todos.length) delete p.atributosPermitidos; else p.atributosPermitidos = ids;
            ed.mexeu(); ed.pintar();
          } }), el("span", { texto: a.nome })]);
      })),
    ], { recolhe: true, ligado: !!p.atributosPermitidos, resumo: p.atributosPermitidos ? "só " + nomes.join(", ") : "todos" });
  }

  function campoDeBonus(ed, p, chave, rotulo, original) {
    return ed.entrada({ rotulo: rotulo, foco: "pe-" + chave, tipo: "numero", valor: p[chave], limite: 4, validar: V.bonus,
      gravar: function (v) { ed.total(p, chave, original && original[chave]); p[chave] = v; } });
  }

  /* -------- o que a subperícia herda e o que é dela --------
     Cada propriedade diz de onde vem o que vale agora. Só quem
     personaliza vê os próprios campos: um número escrito que não vale
     nada confundiria. O escrito continua guardado se voltar a herdar. */
  /* O fixo e o temporário. O que vem das regras e dos padrões entra na
     conta por conta própria, herde a subperícia o bônus ou não. */
  function bonusHerdavel(c) {
    return c.bonus.concat(c.temporario).reduce(function (s, x) { return s + x.valor; }, 0);
  }

  function heranca(ed, p, pai, original) {
    var ficha = ed.ficha, doPai = T.compor(ficha, pai);
    function linha(chave, titulo, opcoes, daPrincipal, campos, valor, gravar) {
      var m = T.modo(p, chave), herda = m === "herdar";
      return el("div.eu-heranca", { class: herda ? "" : "eu-heranca--propria" }, [
        ed.entrada({ rotulo: titulo, foco: "he-" + chave, tipo: "selecao", valor: valor === undefined ? m : valor, opcoes: opcoes,
          gravar: gravar || function (v) { A.definirModo(p, chave, v === "herdar" ? "" : v); }, aoConfirmar: function () { ed.pintar(); } }),
        el("p.eu-heranca__origem", {}, herda
          ? [el("span.etiqueta", { texto: "herdado" }), el("span", { texto: " " + daPrincipal + ", de " + pai.nome })]
          : [el("span.etiqueta.etiqueta--calculo", { texto: m === "somar" ? "soma" : "próprio" }), el("span", { texto: m === "somar" ? " ao de " + pai.nome + " (" + daPrincipal + ")" : " em " + pai.nome + ": " + daPrincipal })]),
        herda ? null : campos(),
      ]);
    }
    var tres = [{ valor: "herdar", rotulo: "Herdar de " + pai.nome }, { valor: "somar", rotulo: "Somar ao de " + pai.nome }, { valor: "substituir", rotulo: "Usar só o desta subperícia" }];
    return E.grupo("O que ela herda de " + pai.nome, [
      linha("atributo", "Atributo", [{ valor: "", rotulo: "Herdar de " + pai.nome }].concat(opcoesDeAtributo(ficha.atributos)), doPai.atributo ? doPai.atributo.nome : "nenhum atributo", function () { return null; },
        T.modo(p, "atributo") === "herdar" ? "" : p.atributoId || "", function (v) { A.definirModo(p, "atributo", v ? "proprio" : ""); p.atributoId = v || null; }),
      linha("bonus", "Bônus", tres, U.comSinal(bonusHerdavel(doPai)), function () {
        return el("div.eu-linha", {}, [campoDeBonus(ed, p, "bonus", "Bônus dela", original), campoDeBonus(ed, p, "bonusTemporario", "Temporário dela", original)]);
      }),
      linha("dados", "Dados extras", tres, doPai.dados.map(function (m) { return (m.operacao === "-" ? "−" : "+") + m.dado; }).join(" ") || "nenhum dado extra", function () { return dadosExtras(ed, p); }),
      linha("formula", "Rolagem", [{ valor: "herdar", rotulo: "Herdar de " + pai.nome }, { valor: "propria", rotulo: "Personalizar (fórmula ou atributo dela)" }], doPai.formula || (doPai.atributo ? "o dado de " + doPai.atributo.nome : "nenhuma"), function () {
        return el("div.pilha--curta", { class: "pilha" }, campoDaFormula(ed, p));
      }),
    ]);
  }

  function grupoDaDescricao(ed, p) {
    return E.grupo("Descrição", [ed.entrada({ rotulo: "Descrição de " + (p.nome || "perícia"), foco: "pe-descricao", tipo: "area", linhas: 3, limite: T.MAX.descricao, valor: p.descricao || "",
      ajuda: "Aparece no “?” ao lado da perícia, no modo normal.",
      validar: function (v) { return { ok: true, valor: U.aparar(v, T.MAX.descricao) }; },
      gravar: function (v) { if (v) p.descricao = v; else delete p.descricao; } })], { recolhe: true, aberto: !!p.descricao, resumo: p.descricao ? "" : "opcional" });
  }

  function grupoDaAutomacao(ed, p) {
    var ativas = A.regrasAtivas(ed.ctx, p), padroes = T.padroesQueValem(ed.ficha, p);
    var ligado = ativas.length > 0 || padroes.length > 0;
    return E.grupo("Automação e padrões", [
      ligado ? null : el("p.t-mini", { texto: "Regras em blocos (SE isto, ENTÃO aquilo), campos como “Treinada” e padrões que valem para várias perícias." }),
      padroes.length ? el("p.t-mini", { texto: "Padrões que valem aqui: " + padroes.map(function (x) { return x.nome; }).join(", ") + "." }) : null,
    ].concat(ativas.map(function (x) {
      return el("div.teste-explica", {}, [el("strong", { texto: x.regra.nome + (x.origem ? " (de " + x.origem + ")" : "") })].concat(T.explicarRegra(ed.ficha, x.regra).map(function (t) { return el("p.t-mini", { texto: t }); })));
    })).concat([
      el("button.r-botao.r-botao--mini", { type: "button", texto: "Regras, campos e padrões…", "aria-label": "Avançado: regras em blocos, campos e padrões", dataset: { foco: "ed-regras" }, onclick: function () { A.abrir(ed.ctx, p, "pericia"); } }),
    ]), { recolhe: true, aberto: ligado, ligado: ligado, resumo: ativas.length ? ativas.length + (ativas.length === 1 ? " regra ativa" : " regras ativas") : padroes.length ? "padrão em uso" : "opcional" });
  }

  function grupoDasSubpericias(ed, p) {
    var subs = T.subsDe(ed.ficha, p);
    return E.grupo("Subperícias", [
      subs.length ? el("ul.eu-subs", {}, subs.map(function (x) {
        return el("li.eu-sub", {}, [
          el("span.eu-sub__nome", {}, [el("strong", { texto: x.nome }), marcasDa(ed.ctx, x, p, T.previaDaPericia(ed.ficha, x))]),
          E.botaoEditar("pericia", x.id, x.nome, function () { editarPericia(ed.ctx, x.id); }),
        ]);
      })) : el("p.t-mini", { texto: "Uma especialidade desta perícia. Ela herda tudo, e você muda só o que for diferente." }),
      el("button.r-botao.r-botao--mini", { type: "button", texto: "+ Subperícia", dataset: { foco: "ed-subpericia" }, "aria-label": "Criar subperícia de " + (p.nome || "esta perícia"), onclick: function () { editarPericia(ed.ctx, null, { paiId: p.id }); } }),
    ], { recolhe: true, aberto: subs.length > 0, resumo: subs.length ? String(subs.length) : "opcional" });
  }

  /* =================================================================
     FÓRMULA DOS DADOS (v2.43)
     -----------------------------------------------------------------
     Vazia, a perícia rola o dado do atributo vinculado — o de sempre.
     Escrita, ela manda: a prévia mostra a conta com os valores de agora
     ("3d6 + 2"), e o erro aparece embaixo do campo, sem apagar o que foi
     digitado.
     ================================================================= */

  var AJUDA_DA_FORMULA = [
    "Exemplos: @FOR d6 (o valor de FOR como quantidade) · (@FOR/2 + 1)d6 + @INT · 1d20 + @ATRIBUTO (o vinculado) · rolar(@FOR) + 2 (uma rolagem nova de FOR) · ultimo(@FOR) + 2 (o último resultado, sem rolar).",
    "Funções: piso, teto, arred, min, max, abs. Divisões arredondam para baixo no fim.",
    "“Maior” e “menor” elegem um dado do primeiro grupo da fórmula (como 2d20 de atributo) e decidem o crítico; os outros dados somam. Vale para os dados escritos aqui: rolar() e ultimo() já chegam contados.",
  ];

  var ROTULOS_DE_CONTAGEM = {
    soma: "Somar todos os dados",
    maior: "Valer o maior dado (do primeiro grupo)",
    menor: "Valer o menor dado (do primeiro grupo)",
  };

  function campoDaFormula(ed, p) {
    var campo = ed.entrada({ rotulo: "Fórmula dos dados", foco: "pe-formula", valor: p.formula || "", limite: 1000, dica: "ex.: (@FOR/2 + 1)d6 + @INT", ajuda: "Vazia: rola o que o atributo rola.", semCorretor: true,
      validar: D.formulaDigitada, gravar: function (v) { p.formula = v; } });
    var conta = ed.entrada({ rotulo: "Como os dados contam", foco: "pe-contagem", tipo: "selecao", valor: D.contagemValida(p.contagem),
      opcoes: D.CONTAGENS.map(function (c) { return { valor: c, rotulo: ROTULOS_DE_CONTAGEM[c] }; }), gravar: function (v) { p.contagem = D.contagemValida(v); } });
    return [campo, ed.viva(function () {
      var texto = U.aparar(campo.entrada.value);
      conta.hidden = !texto;
      if (!texto) return null;
      var r = T.previaDeTexto(ed.ficha, texto, { pericia: p });
      return [el("p.t-mini", { class: r.ok ? "" : "t-erro", texto: r.ok ? "Com os valores de agora: " + r.texto : r.mensagem }),
        r.ok ? el("p.t-mini", { texto: "A fórmula está no lugar do dado do atributo. Bônus e dados extras continuam somando." }) : null];
    }), conta, A.inserirReferencia(ed.ctx, campo, { vinculado: true }),
      el("details.teste-inserir", {}, [el("summary.t-mini", { texto: "Como escrever a fórmula" })].concat(AJUDA_DA_FORMULA.map(function (t) { return el("p.t-mini", { texto: t }); })))];
  }

  /* =================================================================
     DADOS EXTRAS
     -----------------------------------------------------------------
     Cada modificador é guardado inteiro e separado — operação e
     expressão — e não achatado num texto tipo "+1d6-1d4". Achatado,
     seria preciso reinterpretar a string toda vez que alguém quisesse
     tirar só um deles.
     ================================================================= */

  function dadosExtras(ed, p) {
    var lista = p.dadosExtras || [];
    var sinal = el("select.r-selecao.eu-sinal", { "aria-label": "Somar ou subtrair o dado", dataset: { foco: "dx-sinal" } }, [el("option", { value: "+", texto: "Somar" }), el("option", { value: "-", texto: "Subtrair" })]);
    var campo = UI.campo({ rotulo: "Novo dado extra", limite: 12, dica: "1d6" });
    campo.entrada.dataset.foco = "dx-dado";
    campo.entrada.dataset.enter = "proprio";
    campo.entrada.addEventListener("keydown", function (ev) { if (ev.key === "Enter") { ev.preventDefault(); acrescentar(); } });
    function acrescentar() {
      var r = V.dado(campo.entrada.value);
      if (!U.aparar(campo.entrada.value) || !r.ok) { campo.marcarErro(r.ok ? "Escreva um dado, como 1d6." : r.mensagem); campo.entrada.focus(); return; }
      if (!Array.isArray(p.dadosExtras)) p.dadosExtras = [];
      p.dadosExtras.push({ id: U.uuid(), operacao: sinal.value, dado: r.valor });
      ed.mexeu(); ed.pintar();
    }
    return el("div.pilha--curta", { class: "pilha" }, [
      lista.length ? el("div.dados-extras", {}, lista.map(function (m) {
        return el("span.dado-extra", { class: m.operacao === "-" ? "dado-extra--menos" : "dado-extra--mais" }, [
          el("span", { texto: (m.operacao === "-" ? "−" : "+") + m.dado }),
          el("button.r-icone.eu-tirar", { type: "button", "aria-label": "Tirar o dado extra " + m.dado, dataset: { foco: "dx-tirar-" + m.id },
            onclick: function () { p.dadosExtras = p.dadosExtras.filter(function (x) { return x.id !== m.id; }); ed.mexeu(); ed.pintar(); } }, [UI.simbolo("x", 12)]),
        ]);
      })) : null,
      el("div.eu-dado", {}, [sinal, campo, el("button.r-botao", { type: "button", texto: "Acrescentar", dataset: { foco: "dx-mais" }, onclick: acrescentar })]),
      el("p.r-ajuda", { texto: "Rolados junto com a perícia e somados (ou subtraídos) do resultado principal." }),
    ]);
  }

  /* =================================================================
     CRIAR E REMOVER
     ================================================================= */

  function nova(ctx) {
    if (!ctx.ficha.atributos.length) {
      UI.avisoErro("Crie um atributo antes de acrescentar perícias.");
      return;
    }
    editarPericia(ctx, null);
  }

  function tirar(ctx, ids, depois) {
    ctx.ficha.pericias = ctx.ficha.pericias.filter(function (x) { return ids.indexOf(x.id) < 0; });
    ctx.alterou();
    if (depois) depois();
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

  async function remover(ctx, id, depois) {
    var p = U.porId(ctx.ficha.pericias, id);
    if (!p) return;
    var subs = T.subsDe(ctx.ficha, p);
    if (!subs.length) {
      var certeza = await UI.confirmar({
        titulo: "Remover " + T.rotulo(ctx.ficha, p) + "?",
        texto: "A perícia será removida desta ficha. " + impacto(ctx, [p]),
        detalhe: "Esta ação não pode ser desfeita.",
        rotuloConfirmar: "Remover",
        perigo: true,
      });
      if (certeza && ctx.podeEditar()) tirar(ctx, [id], depois);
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
        { rotulo: "Remover tudo", classe: "r-botao--perigo", aoClicar: function (f) { f(); if (ctx.podeEditar()) tirar(ctx, [p].concat(subs).map(function (x) { return x.id; }), depois); } },
        { rotulo: "Manter as subperícias", classe: "r-botao--principal", aoClicar: function (f) {
          f();
          if (!ctx.podeEditar()) return;
          /* Os objetos de agora: a ficha pode ter sido trocada por uma
             versão nova enquanto a pergunta estava aberta. */
          T.subsDe(ctx.ficha, p).slice().forEach(function (s) { T.tornarIndependente(ctx.ficha, s); });
          tirar(ctx, [id], depois);
        } },
      ],
    });
  }

  function duplicar(ctx, p) {
    var subs = T.subsDe(ctx.ficha, p);
    function fazer(comSubs) {
      var atual = U.porId(ctx.ficha.pericias, p.id);
      if (!atual || !ctx.podeEditar()) return;
      var nova = T.duplicarPericia(ctx.ficha, atual, comSubs);
      ctx.alterou();
      ctx.redesenhar();
      E.focar("editar-pericia-" + nova.id);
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
