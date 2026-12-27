/* =====================================================================
   R.A.M.A. — ficha de Ordem · munição, componentes e "Usar ritual"
   =====================================================================
   A tela das duas regras opcionais de consumo (js/ordem/consumo.js):

     · na aba Geral, os painéis "Munição" e "Componentes ritualísticos",
       cada um só com a sua regra ligada;
     · no ataque com arma que usa munição, a confirmação compacta do
       gasto — uma janela só, com o saldo depois e a opção de atacar sem
       registrar;
     · "Usar ritual", com a versão, o custo, os componentes e o que vai
       ser gasto, antes de confirmar.

   Tudo o que é gasto passa por ctx.alterou() e sobe pelo salvador de
   sempre; cada uso confirmado leva um id, e o mesmo id não gasta duas
   vezes. Cancelar antes de confirmar não gasta nada.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  function CS() { return global.RAMAOrdemConsumo; }
  function R() { return global.RAMAOrdemRegras; }
  function RT() { return global.RAMAOrdemRituais || null; }
  function EF() { return global.RAMAOrdemEfeitos || null; }
  function OPC() { return global.RAMAOrdemOpcionais || null; }

  function ordemDe(ctx) { return ctx.ficha.ordem; }
  function afinidadeDe(o) { return (o.afinidade && o.afinidade.elemento) || ""; }
  function inventario(ctx) { return ctx.ficha.inventario; }

  function novoOpId(tipo) { return tipo + "-" + U.uuid().replace(/[^A-Za-z0-9_-]/g, ""); }

  function feito(ctx, foco) {
    ctx.alterou();
    ctx.redesenhar();
    if (foco) setTimeout(function () {
      var alvo = document.querySelector('[data-foco="' + foco + '"]');
      if (alvo) alvo.focus();
    }, 0);
  }

  function pedirNumero(titulo, rotulo, valor, aoConfirmar) {
    UI.pedirTexto({ titulo: titulo, rotulo: rotulo, valor: String(valor), limite: 5 }).then(function (t) {
      if (t === null || t === undefined) return;
      var n = Number(String(t).trim().replace(",", "."));
      if (!isFinite(n)) { UI.avisoAtencao("Informe um número."); return; }
      aoConfirmar(Math.round(n));
    });
  }

  /* =================================================================
     PAINEL DE MUNIÇÃO (aba Geral)
     ================================================================= */

  function painelMunicao(ctx) {
    var o = ordemDe(ctx);
    var inv = inventario(ctx);
    var itens = (inv && inv.itens) || [];
    var armas = itens.filter(function (i) { return CS().usaMunicao(i); });
    var municoes = itens.filter(function (i) { return CS().ehMunicao(i); });

    var partes = [
      el("p.t-mini", { texto: "Contagem de munição (Ordem Paranormal RPG, p. 174): cada pacote tem munição para 20 ataques (foguete: 1). " +
        "O que está carregado já saiu da reserva. Recarregar é uma ação de movimento." }),
    ];

    if (!armas.length && !municoes.length) {
      partes.push(el("p.t-mini", { texto: "Nenhuma arma de disparo ou de fogo, nem munição, no inventário." }));
    }

    armas.forEach(function (arma) { partes.push(linhaDeArma(ctx, o, inv, arma, municoes)); });
    municoes.forEach(function (m) { partes.push(linhaDeMunicao(ctx, o, m)); });
    partes.push(registroDeConsumo(o, ["ataque", "recarga", "reposicao", "ajuste"]));
    return UI.painel("Munição", el("div.pilha--curta.consumo", { class: "pilha", dataset: { painelMunicao: "sim" } }, partes));
  }

  function linhaDeArma(ctx, o, inv, arma, municoes) {
    var cap = CS().capacidade(arma);
    var achada = CS().municaoDaArma(inv, arma);
    var seletor = el("select.r-selecao", {
      "aria-label": "Munição de " + arma.nome, dataset: { foco: "municao-de-" + arma.id },
      onchange: function (ev) {
        var r = CS().associar(arma, ev.target.value);
        if (r.mudou) feito(ctx, "municao-de-" + arma.id);
      },
    }, [el("option", { value: "", texto: municoes.length ? "— escolher —" : "sem munição no inventário" })].concat(
      municoes.map(function (m) {
        return el("option", { value: m.id, texto: m.nome, selected: achada.item && achada.item.id === m.id });
      })));

    var estado = cap
      ? "Carregadas: " + CS().carregada(arma) + " de " + cap
      : "Sem carregador: atira direto da reserva";
    return el("div.consumo-item", { dataset: { armaId: arma.id } }, [
      el("div.consumo-item__topo", {}, [
        el("span.consumo-item__nome", { texto: arma.nome }),
        el("span.t-mini", { texto: estado }),
      ]),
      el("div.faixa.consumo-item__botoes", {}, [
        el("label.t-mini.consumo-item__rotulo", {}, [el("span", { texto: "Munição " }), seletor]),
        achada.sugerida ? el("span.t-mini", { texto: "(pelo nome da arma)" }) : null,
        cap ? el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Recarregar", dataset: { foco: "recarregar-" + arma.id },
          onclick: function () { recarregar(ctx, arma); },
        }) : null,
        cap ? el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Ajustar carregadas",
          onclick: function () {
            pedirNumero("Balas carregadas em " + arma.nome, "Quantas estão na arma (0 a " + cap + ")", CS().carregada(arma), function (n) {
              var r = CS().ajustarCarregada(o, arma, n, novoOpId("ajuste"));
              if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
              feito(ctx, "recarregar-" + arma.id);
            });
          },
        }) : null,
      ]),
    ]);
  }

  function recarregar(ctx, arma) {
    var o = ordemDe(ctx);
    var plano = CS().planoDeRecarga(inventario(ctx), arma, ordemDe(ctx));
    if (!plano.ok) { UI.avisoAtencao(plano.motivo); return; }
    var r = CS().recarregar(o, inventario(ctx), arma, novoOpId("recarga"));
    if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
    UI.aviso(arma.nome + ": recarregou " + plano.quanto + " (" + plano.carregadaDepois + " de " + plano.capacidade + "). Reserva: " +
      plano.reservaDepois + "." + (plano.incompleta ? " A reserva não bastou para encher." : "") + " Recarregar gasta uma ação de movimento.");
    feito(ctx, "recarregar-" + arma.id);
  }

  function linhaDeMunicao(ctx, o, m) {
    var d = global.RAMAOrdemInventario.dadosDoItem(m);
    var reserva = CS().reserva(m, ordemDe(ctx));
    var vazios = CS().pacotesVazios(m, ordemDe(ctx));
    return el("div.consumo-item", { dataset: { municaoId: m.id } }, [
      el("div.consumo-item__topo", {}, [
        el("span.consumo-item__nome", { texto: m.nome }),
        el("span.consumo-item__saldo", { texto: reserva + " na reserva" }),
        el("span.t-mini", { texto: (d.quantidade || 1) + " pacote(s) de " + CS().porPacote(m, ordemDe(ctx)) + (vazios ? " · " + vazios + " vazio(s)" : "") }),
      ]),
      el("div.faixa.consumo-item__botoes", {}, [
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "+ Pacote", dataset: { foco: "repor-" + m.id },
          onclick: function () {
            var r = CS().repor(o, m, 1, novoOpId("reposicao"));
            if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
            feito(ctx, "repor-" + m.id);
          },
        }),
        el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Ajustar reserva",
          onclick: function () {
            pedirNumero("Reserva de " + m.nome, "Quantos ataques restam na reserva", reserva, function (n) {
              var r = CS().ajustarReserva(o, m, n, novoOpId("ajuste"));
              if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
              feito(ctx, "repor-" + m.id);
            });
          },
        }),
        el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Ataques por pacote",
          title: "Para munição Homebrew ou de outra regra. O livro: 20 (foguete: 1).",
          onclick: function () {
            pedirNumero("Ataques por pacote de " + m.nome, "Quantos ataques cada pacote dá", CS().porPacote(m), function (n) {
              if (n < 1 || n > 999) { UI.avisoAtencao("De 1 a 999."); return; }
              if (!m.ordem || typeof m.ordem !== "object") m.ordem = {};
              if (!m.ordem.contagem || typeof m.ordem.contagem !== "object") m.ordem.contagem = {};
              m.ordem.contagem.porPacote = n;
              feito(ctx, "repor-" + m.id);
            });
          },
        }),
        vazios && vazios < (d.quantidade || 1) ? el("button.r-botao.r-botao--mini.r-botao--fantasma", {
          type: "button", texto: "Descartar vazios",
          onclick: function () {
            var r = CS().descartarVazios(m, ordemDe(ctx));
            if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
            feito(ctx, "repor-" + m.id);
          },
        }) : null,
      ]),
    ]);
  }

  function registroDeConsumo(o, tipos) {
    var lista = (o.consumos || []).filter(function (x) { return tipos.indexOf(x.tipo) >= 0; }).slice(-8).reverse();
    if (!lista.length) return null;
    return el("details.consumo-registro", {}, [
      el("summary", { texto: "Últimos registros (" + lista.length + ")" }),
      el("ul", {}, lista.map(function (x) {
        return el("li.t-mini", { texto: (x.em ? U.dataHora(x.em) + " · " : "") + x.resumo });
      })),
    ]);
  }

  /* =================================================================
     A CONFIRMAÇÃO DO ATAQUE
     -----------------------------------------------------------------
     Uma janela só: o modo (tiro, rajada, dois canos), o que será gasto e
     o saldo depois. "Atacar e registrar" gasta e rola; "Atacar sem
     registrar" só rola; Cancelar não faz nada. O dano rolado depois não
     gasta de novo — ele pertence ao mesmo ataque.
     ================================================================= */

  function confirmarAtaque(ctx, arma, aoAtacar) {
    var o = ordemDe(ctx);
    var inv = inventario(ctx);
    var d = global.RAMAOrdemInventario.dadosDoItem(arma);
    var automatica = !!(d.arma && d.arma.automatica) || !!(R().armaEfetiva(o, inv, arma, ctx.ficha.pericias).automatica);
    var caneDuplo = arma.origemCatalogoId === CS().CANO_DUPLO;
    var modos = [{ chave: "unico", rotulo: "Ataque normal" }];
    if (automatica) modos.push({ chave: "rajada", rotulo: "Rajada: 10 balas, −1 dado no ataque, +2 dados de dano" });
    if (caneDuplo) modos.push({ chave: "doisCanos", rotulo: "Dois canos: 2 cartuchos, −1 dado no ataque, dano 6d6" });
    var escolhido = "unico";
    var opId = novoOpId("ataque");
    var usado = false;
    var resumo = el("div.consumo-confirmacao__resumo", { "aria-live": "polite" });
    var botoesDoResumo = el("div.faixa.consumo-confirmacao__botoes");
    var janela = null;

    function pintar() {
      var plano = CS().planoDeAtaque(inv, arma, escolhido, ordemDe(ctx));
      var linhas = [];
      if (plano.municao) linhas.push(el("p", { texto: "Munição: " + plano.municao.nome + (plano.sugerida ? " (pelo nome da arma)" : "") }));
      if (plano.ok) {
        linhas.push(el("p.consumo-confirmacao__gasto", {
          texto: "Gasta " + plano.gasto + (plano.gasto === 1 ? " disparo" : " disparos") + " · " +
                 (plano.deOnde === "carregada" ? "carregadas " : "reserva ") + plano.antes + " → " + plano.depois,
        }));
      } else {
        linhas.push(el("p.t-aviso", { texto: plano.motivo }));
      }
      U.trocar(resumo, linhas);

      var botoes = [];
      if (plano.ok) {
        botoes.push(el("button.r-botao.r-botao--principal", {
          type: "button", texto: "Atacar e registrar", dataset: { foco: "ataque-registrar" },
          onclick: function () { concluir(true, plano); },
        }));
      } else if (plano.acao === "recarregar") {
        botoes.push(el("button.r-botao.r-botao--principal", {
          type: "button", texto: "Recarregar (ação de movimento)",
          onclick: function () {
            var r = CS().recarregar(o, inv, arma, novoOpId("recarga"));
            if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
            ctx.alterou();
            UI.aviso(arma.nome + ": recarregada (" + r.plano.carregadaDepois + " de " + r.plano.capacidade + ").");
            pintar();
          },
        }));
      } else if (plano.acao === "associar") {
        botoes.push(el("p.t-mini", { texto: "Escolha a munição da arma no painel Munição, na aba Geral." }));
      } else if (plano.acao === "semMunicao") {
        botoes.push(el("p.t-mini", { texto: "Reponha pacotes ou ajuste a reserva no painel Munição, na aba Geral." }));
      }
      botoes.push(el("button.r-botao", {
        type: "button", texto: "Atacar sem registrar",
        title: "Rola o ataque sem mexer na munição — para regularizar à mão depois, se for o caso.",
        onclick: function () { concluir(false, plano); },
      }));
      botoes.push(el("button.r-botao.r-botao--fantasma", { type: "button", texto: "Cancelar", onclick: function () { janela.fechar(); } }));
      U.trocar(botoesDoResumo, botoes);
    }

    function concluir(registrar, plano) {
      if (usado) return;
      usado = true;
      var nota = "";
      if (registrar) {
        var r = CS().aplicarAtaque(o, inv, arma, plano, opId);
        if (!r.ok) { usado = false; UI.avisoAtencao(r.motivo); pintar(); return; }
        if (!r.repetido) {
          ctx.alterou();
          nota = "Munição: " + r.plano.gasto + " · sobram " + r.plano.depois + (r.plano.deOnde === "carregada" ? " carregadas" : " na reserva");
        }
      } else {
        nota = "Ataque sem registro de munição.";
      }
      janela.fechar();
      ctx.redesenhar();
      aoAtacar({ modo: escolhido, registrou: registrar, nota: nota, opId: opId });
    }

    var modosEl = modos.length > 1
      ? el("div.filtros__grupo", { role: "group", "aria-label": "Tipo de ataque" }, modos.map(function (m) {
          var b = el("button.filtro", {
            type: "button", "aria-pressed": String(m.chave === escolhido), texto: m.rotulo, dataset: { modo: m.chave },
            onclick: function () {
              escolhido = m.chave;
              U.$$(".filtro", modosEl).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
              pintar();
            },
          });
          return b;
        }))
      : null;

    janela = UI.modal({
      titulo: "Ataque com " + arma.nome,
      conteudo: [el("div.pilha--curta.consumo-confirmacao", { class: "pilha" }, [modosEl, resumo, botoesDoResumo])],

    });
    pintar();
  }

  /* =================================================================
     PAINEL DE COMPONENTES (aba Geral)
     ================================================================= */

  function painelComponentes(ctx, c) {
    var o = ordemDe(ctx);
    if (!o.componentes || !o.componentes.elementos) o.componentes = CS().normalizarControle(o.componentes);
    var inv = inventario(ctx);
    var af = afinidadeDe(o);

    var partes = [
      el("p.t-mini", { texto: "Pelo livro, conjurar pede componentes do elemento do ritual (Ordem Paranormal RPG, p. 119), exceto rituais de Medo, " +
        "e a afinidade dispensa os do seu elemento (p. 114). Eles não se gastam ao conjurar: o livro só diz que é preciso tê-los. " +
        "Catalisadores se gastam (Sobrevivendo ao Horror, p. 44). Contar usos é uma escolha da mesa." }),
    ];
    CS().ELEMENTOS.forEach(function (elemento) { partes.push(linhaDeElemento(ctx, o, inv, elemento, af)); });

    var cats = CS().catalisadores(inv, "");
    if (cats.length) {
      partes.push(el("p.t-mini", {
        texto: "Catalisadores no inventário: " + cats.map(function (x) {
          return x.nome + " ×" + (global.RAMAOrdemInventario.dadosDoItem(x).quantidade || 1);
        }).join(", ") + ". Um por ritual, gasto ao ser usado (SAH p. 44).",
      }));
    }

    o.componentes.extras.forEach(function (x) { partes.push(linhaDeExtra(ctx, o, x)); });
    partes.push(el("button.r-botao.r-botao--mini.r-botao--fantasma", {
      type: "button", texto: "+ Elemento ou conjunto da mesa", dataset: { foco: "componente-extra" },
      onclick: function () {
        UI.pedirTexto({ titulo: "Componentes de um elemento da mesa", rotulo: "Nome (um elemento Homebrew, um conjunto específico…)", valor: "", limite: 60 }).then(function (nome) {
          if (!nome || !nome.trim()) return;
          o.componentes.extras.push({ id: "cx-" + U.uuid().slice(0, 12), nome: nome.trim(), modo: "posse", tem: true, quantidade: 0, unidade: "usos", porUso: 1 });
          feito(ctx, "componente-extra");
        });
      },
    }));
    partes.push(registroDeConsumo(o, ["ritual"]));
    return UI.painel("Componentes ritualísticos", el("div.pilha--curta.consumo", { class: "pilha", dataset: { painelComponentes: "sim" } }, partes));
  }

  function controlesDeModo(ctx, alvo, rotulo, foco, aoMudarQuantidade) {
    var modo = el("select.r-selecao", {
      "aria-label": "Como acompanhar " + rotulo, dataset: { foco: foco + "-modo" },
      onchange: function (ev) { alvo.modo = ev.target.value === "quantidade" ? "quantidade" : "posse"; feito(ctx, foco + "-modo"); },
    }, [
      el("option", { value: "posse", texto: "Pelo livro: tem ou não tem", selected: alvo.modo !== "quantidade" }),
      el("option", { value: "quantidade", texto: "Regra da mesa: contar usos", selected: alvo.modo === "quantidade" }),
    ]);
    var extra = [];
    if (alvo.modo === "quantidade") {
      extra.push(UI.passo({
        valor: alvo.quantidade, minimo: 0, maximo: 9999, rotulo: rotulo + ": quantidade (" + alvo.unidade + ")",
        aoMudar: function (v) { alvo.quantidade = v; ctx.alterou(); if (aoMudarQuantidade) aoMudarQuantidade(); },
      }));
      extra.push(el("button.r-botao.r-botao--mini.r-botao--fantasma", {
        type: "button", texto: "Unidade: " + alvo.unidade + " · gasta " + alvo.porUso + " por uso",
        onclick: function () {
          UI.pedirTexto({ titulo: "Unidade acompanhada", rotulo: "Unidade (ex.: usos, frascos, velas)", valor: alvo.unidade, limite: 30 }).then(function (u) {
            if (u === null || u === undefined) return;
            alvo.unidade = String(u).trim() || "usos";
            pedirNumero("Quanto cada uso gasta", "Quantos " + alvo.unidade + " por uso (1 a 99)", alvo.porUso, function (n) {
              if (n < 1 || n > 99) { UI.avisoAtencao("De 1 a 99."); return; }
              alvo.porUso = n;
              feito(ctx, foco + "-modo");
            });
          });
        },
      }));
    }
    return el("div.faixa.consumo-item__botoes", {}, [modo].concat(extra));
  }

  function linhaDeElemento(ctx, o, inv, elemento, afinidade) {
    var alvo = o.componentes.elementos[elemento];
    var sit = CS().situacaoDoElemento(o.componentes, inv, elemento);
    var nome = CS().NOMES_ELEMENTOS[elemento];
    var rotuloEstado = el("span.t-mini");
    function pintarEstado() {
      var sit = CS().situacaoDoElemento(o.componentes, inv, elemento);
      var estado;
      if (sit.modo === "quantidade") {
        estado = sit.quantidade + " " + sit.unidade + " (regra da mesa: cada uso gasta " + sit.porUso + ")";
      } else if (sit.itens.length) {
        estado = "tem — " + sit.itens.map(function (i) { return i.nome; }).join(", ");
      } else {
        estado = sit.tem ? "tem (marcado à mão)" : "não tem";
      }
      rotuloEstado.textContent = estado;
      rotuloEstado.classList.toggle("t-aviso", !sit.tem);
    }
    pintarEstado();
    return el("div.consumo-item", { dataset: { componente: elemento } }, [
      el("div.consumo-item__topo", {}, [
        el("span.consumo-item__nome", { texto: nome }),
        rotuloEstado,
        afinidade === elemento ? el("span.r-etiqueta", { texto: "afinidade: dispensa" }) : null,
      ]),
      controlesDeModo(ctx, alvo, "componentes de " + nome, "componente-" + elemento, pintarEstado),
      sit.modo === "posse" && !sit.itens.length
        ? el("label.r-marca.t-mini", {}, [
            el("input", {
              type: "checkbox", checked: alvo.tem, dataset: { foco: "componente-" + elemento + "-tem" },
              onchange: function (ev) { alvo.tem = ev.target.checked; feito(ctx, "componente-" + elemento + "-tem"); },
            }),
            el("span", { texto: "Tem componentes de " + nome + " (sem item no inventário)" }),
          ])
        : null,
    ]);
  }

  function linhaDeExtra(ctx, o, x) {
    var rotuloEstado = el("span.t-mini");
    function pintarEstado() { rotuloEstado.textContent = x.modo === "quantidade" ? x.quantidade + " " + x.unidade : (x.tem ? "tem" : "não tem"); }
    pintarEstado();
    return el("div.consumo-item", {}, [
      el("div.consumo-item__topo", {}, [
        el("span.consumo-item__nome", { texto: x.nome }),
        el("span.r-etiqueta", { texto: "da mesa" }),
        rotuloEstado,
        el("button.r-icone", {
          type: "button", "aria-label": "Tirar " + x.nome,
          onclick: function () {
            o.componentes.extras = o.componentes.extras.filter(function (y) { return y.id !== x.id; });
            feito(ctx, "componente-extra");
          },
        }, [UI.simbolo("x")]),
      ]),
      controlesDeModo(ctx, x, x.nome, "componente-" + x.id, pintarEstado),
      x.modo === "posse" ? el("label.r-marca.t-mini", {}, [
        el("input", { type: "checkbox", checked: x.tem, onchange: function (ev) { x.tem = ev.target.checked; feito(ctx); } }),
        el("span", { texto: "Tem" }),
      ]) : null,
    ]);
  }

  /* =================================================================
     USAR RITUAL
     -----------------------------------------------------------------
     Escolher a versão, ver o custo e o que vai ser gasto, confirmar.
     Consultar, aprender ou acrescentar um ritual nunca passa por aqui;
     rolar o dano depois não gasta de novo. Funciona para ritual sem
     rolagem (Coincidência Forçada) — e, se o efeito dele é conhecido,
     oferece registrá-lo na própria ficha.
     ================================================================= */

  function elementoDoRitual(ritual) {
    var d = RT() ? RT().dadosDoRitual(ritual) : (ritual.ordem || {});
    if (d.elemento) return d.elemento;
    var bruto = U.chaveDeBusca(ritual.elemento || "");
    var achado = ["sangue", "morte", "conhecimento", "energia", "medo"].filter(function (e) { return bruto === e; })[0];
    return achado || "";
  }

  /* opcoes.selo (AS5, v2.48): o uso de um Selo Paranormal — { plano (de
     RAMAOrdemArquivo5.planoDeUso), itemId }. O ritual sai do selo: sem o
     PE do círculo (OPRPG p. 151), sem componentes, e o selo é consumido
     uma vez só, junto com a confirmação. */
  function usarRitual(ctx, ritual, opcoes) {
    var op5 = opcoes || {};
    var selo = op5.selo || null;
    var o = ordemDe(ctx);
    var inv = inventario(ctx);
    var c = R().calcular(o, inv);
    var comPd = !!c.determinacao;
    var recurso = comPd ? "pd" : "pe";
    var atual = comPd ? c.atual.pd : c.atual.pe;
    var controle = CS().ligada(o, "controleComponentes");
    var complexa = OPC() && OPC().ligada(o, "conjuracaoComplexa");
    var afinidade = afinidadeDe(o);
    /* Amaldiçoar Arma (js/ordem/rituais.js): no modo Dinâmico, o elemento
       é desta conjuração; no Fixo, só se pergunta quando falta. Daqui em
       diante `ritual` é a cópia com o elemento escolhido — o guardado na
       ficha não muda com o uso. */
    var modoEl = RT() && RT().modoDoElemento ? RT().modoDoElemento(ritual, o) : "";
    var guardado = ritual;
    var elemento = modoEl === "dinamico" ? "" : elementoDoRitual(ritual);
    var escolherElemento = !!modoEl && !elemento;
    if (escolherElemento) ritual = RT().naVisao(ritual, o);
    var versoes = (ritual.versoes && ritual.versoes.length) ? ritual.versoes : [{ nome: "Normal" }];
    /* Selo de um ritual que o usuário não conhece: só a versão normal
       (as avançadas pedem conhecer o ritual — OPRPG p. 151 —, salvo Selo
       Supremo do autor). */
    if (selo && !selo.plano.podeAvancado) versoes = versoes.slice(0, 1);
    var custoPeExtra = 0;
    (c.efeitos ? c.efeitos.contextuais : []).forEach(function (x) { if (x.alvo === "custoPe") custoPeExtra += x.valor; });
    /* Custo que se rola a cada uso: quem conjura manda rolar, uma vez. */
    var custoARolar = (c.efeitos ? c.efeitos.contextuais : []).filter(function (x) { return x.alvo === "custoPe" && x.sorteio; });
    /* Arquivos Secretos 3: Torvo tira 1 PE dos rituais de Sangue; o Poder
       do Flagelo paga PE com PV (js/ordem/telas/ficha-arquivo3.js). */
    var AS3 = global.RAMAFichaArquivo3 || null;
    var ajuste3, ajuste4, ajuste5, ajuste7;
    function ajustar() {
      ajuste3 = AS3 ? AS3.ajusteDoRitual(ctx, elemento) : { menosPe: 0, notas: [] };
      /* Arquivos Secretos 4: Explorador da Névoa tira 1 PE nesta cena. */
      ajuste4 = global.RAMAFichaArquivo4 ? global.RAMAFichaArquivo4.ajusteDoRitual(ctx, elemento) : { menosPe: 0, notas: [] };
      /* Arquivos Secretos 5: Paralinguística Ampliada tira 1 PE de
         Compreensão Paranormal já conhecida (uma vez, nunca somado). */
      ajuste5 = global.RAMAFichaArquivo5 ? global.RAMAFichaArquivo5.ajusteDoRitual(ctx, elemento, ritual) : { menosPe: 0, notas: [] };
      if (selo) ajuste5 = { menosPe: 0, notas: [] };
      /* Arquivos Secretos 7: Tatuagem Ritualística ampliada (marcados na
         pele), o Cajado da Cruz de Sangue e Cicatrização de Ser Rasgado. */
      ajuste7 = global.RAMAFichaArquivo7 ? global.RAMAFichaArquivo7.ajusteDoRitual(ctx, elemento, ritual) : { menosPe: 0, notas: [] };
    }
    ajustar();
    var estado7 = { alvo: "", rasgado: false };
    var estado3 = { peComPv: 0 };
    /* Arquivos Secretos 6: Grão-Mestre em Elemento soma +1 PE por um efeito. */
    var estado6 = { ligado: false, maisPe: 0, elemento: "", alvo: "aliado" };

    var efeito = efeitoConhecido(ritual);
    var barganha = ehBarganha(ritual);

    /* Arquivos Secretos 1 (v2.29): o que muda o uso deste ritual. */
    var as1 = extrasDoArquivo(o, c, ritual, inv);
    var estado = { versao: 0, gastar: true, dispensa: selo ? "selo" : "", entregar: false, catalisador: "", emMim: false,
      macula: false, reter: false, negativo: false, placas: !!as1.placas, sofisticado: "", naAntena: false, barganhaExtras: {} };
    var opId = novoOpId("ritual");
    var usado = false;
    var corpo = el("div.pilha--curta.consumo-confirmacao", { class: "pilha" });
    var janela = UI.modal({ titulo: (selo ? "Usar selo — " : "Usar ") + ritual.nome, conteudo: [corpo] });

    /* O elemento desta conjuração: tudo o que depende dele é refeito, e o
       que estava marcado por causa do anterior é desmarcado. */
    function definirElemento(k) {
      elemento = k;
      ritual = k ? RT().comElemento(guardado, k) : RT().naVisao(guardado, o);
      ajustar();
      as1 = extrasDoArquivo(o, c, ritual, inv);
      estado.placas = !!as1.placas;
      estado.catalisador = "";
      estado.entregar = false;
      estado7 = { alvo: "", rasgado: false };
      estado6 = { ligado: false, maisPe: 0, elemento: "", alvo: "aliado" };
      estado.marca = k && modoEl === "dinamico" ? " (" + RT().nomeDoElemento(k) + ")" : "";
      pintar();
      var campo = corpo.querySelector('[data-foco="usar-ritual-elemento"]');
      if (campo) campo.focus();
    }

    function campoDoElemento() {
      return el("label.ordenacao", {}, [
        el("span.ordenacao__rotulo", { texto: modoEl === "dinamico" ? "Elemento desta conjuração" : "Elemento do ritual" }),
        el("select.r-selecao", { dataset: { foco: "usar-ritual-elemento" }, onchange: function (ev) { definirElemento(ev.target.value); } },
          [el("option", { value: "", texto: "Escolha…", selected: !elemento })].concat(RT().ELEMENTOS_DE_AMALDICOAR.map(function (k) {
            return el("option", { value: k, texto: RT().nomeDoElemento(k), selected: k === elemento });
          }))),
      ]);
    }

    /* O que a versão exige, com a afinidade conferida no elemento DESTA
       conjuração. Aviso, como os outros: quem decide é a mesa. */
    function linhasDoRequisito(v) {
      if (!modoEl || !v.requisito || !elemento) return [];
      var nome = RT().nomeDoElemento(elemento);
      var linhas = [el("p.t-mini", { texto: v.nome + " requer " + v.requisito + (/afinidade/i.test(v.requisito) ? " com " + nome : "") + "." })];
      if (/afinidade/i.test(v.requisito) && afinidade !== elemento) {
        linhas.push(el("p.t-aviso", { texto: (afinidade ? "A afinidade desta ficha é com " + RT().nomeDoElemento(afinidade) : "Esta ficha não tem afinidade") +
          ": falta a afinidade com " + nome + " para a versão " + v.nome + "." }));
      }
      return linhas;
    }

    function plano() {
      var v = versoes[estado.versao];
      var custo = RT() ? RT().custoDaVersao(ritual, v) : null;
      /* Mácula Ritualística: sem o PE do círculo; a forma avançada ainda
         custa o que acrescenta (AS1 p. 43). */
      var semBase = estado.macula && custo ? custo.base : 0;
      /* Selo: o círculo já foi pago na fabricação; com Selo Supremo do
         autor, nem o adicional da forma avançada. */
      if (selo && custo) semBase = selo.plano.semCustoAvancado ? custo.total : custo.base;
      return {
        v: v,
        custo: custo,
        semBase: semBase,
        p: CS().planoDeRitual({
          elemento: elemento, afinidade: afinidade, controle: o.componentes, inventario: inv,
          controleLigado: controle, dispensa: estado.dispensa, entregar: complexa && estado.entregar,
          catalisadorId: estado.catalisador, custo: custo ? Math.max(0, custo.total - semBase - ajuste3.menosPe - ajuste4.menosPe - ajuste5.menosPe - ajuste7.menosPe) + (estado6.maisPe || 0) : 0, acrescimoPe: custoPeExtra,
        }),
      };
    }

    function pintar() {
      var pl = plano();
      var partes = [];
      if (versoes.length > 1) {
        partes.push(el("label.ordenacao", {}, [
          el("span.ordenacao__rotulo", { texto: "Versão" }),
          el("select.r-selecao", {
            onchange: function (ev) { estado.versao = Number(ev.target.value) || 0; pintar(); },
          }, versoes.map(function (v, i) {
            var cv = RT() ? RT().custoDaVersao(ritual, v) : null;
            return el("option", { value: String(i), selected: i === estado.versao, texto: v.nome + (cv ? " (" + cv.total + " PE)" : "") });
          })),
        ]));
      }
      if (escolherElemento) {
        partes.push(campoDoElemento());
        partes.push(el("p.t-mini", { texto: modoEl === "dinamico"
          ? "Dinâmico (adaptação da mesa): vale só para esta conjuração."
          : "Este ritual ainda não tem elemento. A escolha fica guardada nele e vale para as próximas conjurações (Ordem Paranormal RPG, p. 124)." }));
      }
      if (escolherElemento && !elemento) {
        partes.push(el("p.t-aviso", { texto: "Escolha o elemento para ver o custo e os componentes e poder conjurar." }));
        partes.push(botoes(pl));
        U.trocar(corpo, partes);
        return;
      }
      partes = partes.concat(linhasDoRequisito(pl.v));
      if (pl.custo) {
        var total = pl.p.custo;
        var detalhes = [pl.custo.base + " do círculo"];
        if (pl.custo.adicional) detalhes.push("+" + pl.custo.adicional + " da versão");
        if (custoPeExtra) detalhes.push((custoPeExtra > 0 ? "+" : "") + custoPeExtra + " de condições e efeitos");
        if (pl.semBase && !selo) detalhes.push("–" + pl.semBase + " da Mácula Ritualística");
        if (estado.dispensa === "camuflar") detalhes.push("+2 de Camuflar Ocultismo");
        if (ajuste3.menosPe && pl.custo) detalhes.push("–" + ajuste3.menosPe + " de Torvo");
        if (ajuste4.menosPe && pl.custo) detalhes.push("–" + ajuste4.menosPe + " do Explorador da Névoa");
        if (ajuste5.menosPe && pl.custo) detalhes.push("–" + ajuste5.menosPe + " da Paralinguística Ampliada");
        if (ajuste7.menosPe && pl.custo) detalhes.push("–" + ajuste7.menosPe + " do Arquivos Secretos 7");
        if (estado6.maisPe && pl.custo) detalhes.push("+" + estado6.maisPe + " do Grão-Mestre em Elemento");
        if (selo && pl.semBase) detalhes.push("–" + pl.semBase + (selo.plano.semCustoAvancado ? " (Selo Supremo: sem o círculo nem o adicional)" : " do selo (o círculo foi pago na fabricação)"));
        if (estado3.peComPv > total) estado3.peComPv = total;
        var peDeVerdade = total - estado3.peComPv;
        partes.push(el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: estado.gastar, onchange: function (ev) { estado.gastar = ev.target.checked; } }),
          el("span", { texto: "Gastar " + peDeVerdade + " " + recurso.toUpperCase() + " (" + detalhes.join(", ") + (estado3.peComPv ? "; " + estado3.peComPv + " pagos com PV" : "") + ") — " + recurso.toUpperCase() + " " + atual + " → " + (atual - peDeVerdade) }),
        ]));
        if (peDeVerdade > atual) partes.push(el("p.t-aviso", { texto: "Não há " + recurso.toUpperCase() + " suficientes para o custo." }));
        if (AS3) partes = partes.concat(AS3.opcoesNoRitual(ctx, estado3, total, pintar));
        ajuste3.notas.concat(ajuste4.notas, ajuste5.notas, ajuste7.notas).forEach(function (n) { partes.push(el("p.t-mini", { texto: n })); });
      } else {
        partes.push(el("p.t-mini", { texto: "O custo deste ritual não está nos dados dele: registre o gasto à mão, nos recursos." }));
      }

      custoARolar.forEach(function (x) {
        partes.push(el("button.r-botao.r-botao--mini", { type: "button", texto: "Rolar o custo: " + EF().textoDaRolagem(x.sorteio) + " " + recurso.toUpperCase() + " (" + x.fonte + ")",
          onclick: function () { custoPeExtra += EF().rolarUso(x.sorteio).valor; custoARolar.splice(custoARolar.indexOf(x), 1); pintar(); } }));
      });

      if (controle) {
        partes.push(el("p.t-mini", { texto: pl.p.exigencia.motivo }));
        if (pl.p.exigencia.precisa) {
          partes.push(el("label.ordenacao", {}, [
            el("span.ordenacao__rotulo", { texto: "Dispensa" }),
            el("select.r-selecao", { onchange: function (ev) { estado.dispensa = ev.target.value; pintar(); } },
              CS().DISPENSAS.map(function (d) { return el("option", { value: d.chave, texto: d.nome, selected: d.chave === estado.dispensa }); })),
          ]));
        }
        if (pl.p.situacao) {
          var s = pl.p.situacao;
          partes.push(el("p.t-mini", { texto: s.modo === "quantidade"
            ? "Componentes: " + s.quantidade + " " + s.unidade + " (regra da mesa)."
            : "Componentes: " + (s.tem ? "tem" : "não tem") + ". Pelo livro, não se gastam." }));
        }
        if (complexa && pl.p.exigencia.precisa && !estado.dispensa) {
          partes.push(el("label.r-marca", {}, [
            el("input", { type: "checkbox", checked: estado.entregar, onchange: function (ev) { estado.entregar = ev.target.checked; pintar(); } }),
            el("span", { texto: "Entregar os componentes à entidade: eles se perdem, +1 dado no teste de Ocultismo (Conjuração Complexa, SAH p. 115)" }),
          ]));
        }
        var cats = elemento && elemento !== "medo" ? CS().catalisadores(inv, elemento) : [];
        if (cats.length) {
          partes.push(el("label.ordenacao", {}, [
            el("span.ordenacao__rotulo", { texto: "Catalisador" }),
            el("select.r-selecao", { onchange: function (ev) { estado.catalisador = ev.target.value; pintar(); } },
              [el("option", { value: "", texto: "Nenhum" })].concat(cats.map(function (x) {
                return el("option", { value: x.id, selected: x.id === estado.catalisador, texto: x.nome + " (é gasto)" });
              }))),
          ]));
        }
        pl.p.avisos.forEach(function (a) { partes.push(el("p.t-aviso", { texto: a })); });
        var gasta = [];
        if (pl.p.consumirComponentes && pl.p.situacao) {
          gasta.push("componentes de " + (CS().NOMES_ELEMENTOS[elemento] || elemento) + ", " + pl.p.consumirComponentes + " de " +
            pl.p.situacao.quantidade + " " + pl.p.situacao.unidade + " (regra da mesa)");
        }
        if (pl.p.consumirItem) gasta.push(pl.p.consumirItem.nome);
        if (pl.p.consumirCatalisador) gasta.push(pl.p.consumirCatalisador.nome);
        partes.push(el("p.consumo-confirmacao__gasto", { texto: gasta.length ? "Será gasto: " + gasta.join(", ") + "." : "Nenhum componente será gasto." }));
      }

      if (elemento === "medo") {
        partes.push(el("p.t-mini", { texto: "Ritual de Medo: cada conjuração custa Sanidade permanente e dano mental (OPRPG p. 119). Isso não é descontado aqui — registre na ficha." }));
      }
      if (selo && global.RAMAFichaArquivo5) partes = partes.concat(global.RAMAFichaArquivo5.linhasDoSelo(ctx, selo.plano));
      if (global.RAMAFichaArquivo6 && pl.custo) partes = partes.concat(global.RAMAFichaArquivo6.opcoesNoRitual(ctx, estado6, ritual, pintar));
      if (global.RAMAFichaArquivo7) partes = partes.concat(global.RAMAFichaArquivo7.opcoesNoRitual(ctx, estado7, ritual, pintar));
      partes = partes.concat(opcoesDoArquivo(as1, estado, pl, pintar));
      if (barganha) partes.push(blocoDaBarganha(o, c, recurso, estado));
      if (efeito) {
        partes.push(el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: estado.emMim, dataset: { foco: "usar-ritual-em-mim" }, onchange: function (ev) { estado.emMim = ev.target.checked; } }),
          el("span", { texto: "Registrar o efeito em " + (ctx.ficha.nome || "mim") + " (se este personagem for o alvo). Em outro personagem, quem registra é o alvo ou o mestre." }),
        ]));
        if (efeito.dados.vinculo) {
          var alvosDeArma = R().alvosDeVinculo(inv);
          partes.push(el("label.ordenacao", {}, [
            el("span.ordenacao__rotulo", { texto: "Arma ou munição" }),
            el("select.r-selecao", { onchange: function (ev) {
              var x = alvosDeArma.filter(function (a) { return a.id === ev.target.value; })[0];
              estado.vinculo = x ? { tipo: x.tipo, item: x.id, nome: x.nome } : null;
              /* A arma é desta ficha: escolhê-la já é dizer onde o efeito fica. */
              if (x && !estado.emMim) {
                estado.emMim = true;
                var marca = corpo.querySelector('[data-foco="usar-ritual-em-mim"]');
                if (marca) marca.checked = true;
              }
            } }, [el("option", { value: "", texto: "Escolher depois" })].concat(alvosDeArma.map(function (x) {
              return el("option", { value: x.id, texto: x.nome + (x.tipo === "municao" ? " (munição)" : ""), selected: !!(estado.vinculo && estado.vinculo.item === x.id) });
            }))),
          ]));
        }
      }

      partes.push(botoes(pl));
      U.trocar(corpo, partes);
    }

    function botoes(pl) {
      return el("div.faixa.consumo-confirmacao__botoes", {}, [
        el("button.r-botao.r-botao--principal", {
          type: "button", texto: "Usar ritual", dataset: { foco: "usar-ritual-confirmar" },
          disabled: escolherElemento && !elemento,
          onclick: function () { concluir(pl); },
        }),
        el("button.r-botao.r-botao--fantasma", { type: "button", texto: "Cancelar", onclick: function () { janela.fechar(); } }),
      ]);
    }

    /* O uso confirmado: gasta o que a pessoa viu e marcou, uma vez só.
       O mesmo opId, se o clique se repetir, não gasta de novo. */
    function concluir(pl) {
      if (usado || (escolherElemento && !elemento)) return;
      usado = true;
      var peComPv = estado.gastar && pl.custo ? Math.min(estado3.peComPv, pl.p.custo) : 0;
      var planoPago = peComPv ? Object.assign({}, pl.p, { custo: pl.p.custo - peComPv }) : pl.p;
      if (selo && global.RAMAFichaArquivo5 && !global.RAMAFichaArquivo5.seloDisponivel(ctx, selo.itemId, opId)) {
        usado = false; UI.avisoAtencao("O selo não está mais no inventário."); return;
      }
      var r = CS().aplicarRitual(o, inv, ritual.nome, planoPago, {
        gastar: estado.gastar && !!pl.custo, recurso: recurso, atual: atual, elemento: elemento, versao: pl.v.nome,
      }, opId);
      if (!r.ok) { usado = false; UI.avisoAtencao(r.motivo); return; }
      /* O selo é consumido pela MESMA operação do uso: um clique repetido
         (ou uma resposta perdida) não gasta dois selos. */
      if (selo && global.RAMAFichaArquivo5) global.RAMAFichaArquivo5.consumirSelo(ctx, selo.itemId, opId, ritual.nome);
      if (!r.repetido && peComPv && AS3) {
        var flag = AS3.pagarFlagelo(ctx, peComPv);
        if (flag) r.partes = (r.partes || []).concat([flag]);
      }
      /* Modo Fixo sem elemento: a escolha passa a ser a do ritual. */
      if (!r.repetido && escolherElemento && modoEl === "fixo" && ctx.ficha.rituais) {
        RT().fixarElemento((ctx.ficha.rituais.itens || []).filter(function (x) { return x && x.id === guardado.id; })[0], elemento);
      }
      var registro = "";
      if (!r.repetido && efeito && estado.emMim && !estado.naAntena) registro = registrarEfeito(ctx, ritual, efeito, pl.v.nome, estado.vinculo);
      if (!r.repetido) {
        var extras = aplicarDoArquivo(ctx, o, c, ritual, as1, estado, pl, recurso);
        if (extras) registro = (registro ? registro + " " : "") + extras;
      }
      if (!r.repetido && global.RAMAFichaArquivo6 && estado6.ligado) {
        var gm = global.RAMAFichaArquivo6.aplicarNoRitual(ctx, estado6, ritual);
        if (gm) registro = (registro ? registro + " " : "") + gm;
      }
      /* Arquivos Secretos 7: o corpo do Vampirismo e a ação de Ser Rasgado
         — uma vez, junto com este uso (o mesmo opId não repete). */
      if (!r.repetido && global.RAMAFichaArquivo7) {
        var a7 = global.RAMAFichaArquivo7.aplicarNoRitual(ctx, estado7, ritual, pl.v.nome, estado.gastar && pl.custo ? pl.p.custo : 0);
        if (a7) registro = (registro ? registro + " " : "") + a7;
      }
      /* Barganha Insana: a restauração vem DEPOIS do custo — os PE voltam
         ao máximo, e o custo não é descontado de novo. N'A Antena, o
         ritual fica contido e não faz efeito agora. */
      if (!r.repetido && barganha && !estado.naAntena) {
        registro = (registro ? registro + " " : "") + aplicarBarganha(ctx, o, c, recurso, estado, opId);
      }
      janela.fechar();
      if (!r.repetido) ctx.alterou();
      ctx.redesenhar();
      var gasto = r.partes && r.partes.length ? "Gasto: " + r.partes.join("; ") + "." : "Nenhum gasto registrado.";
      UI.avisoOk(ritual.nome + " (" + pl.v.nome + (estado.marca ? ", " + RT().nomeDoElemento(elemento) : "") + ") usado. " + gasto + (registro ? " " + registro : ""), { duracao: 7000 });
    }

    pintar();
  }

  /* =================================================================
     ARQUIVOS SECRETOS 1 NO USO DE UM RITUAL (v2.29)
     -----------------------------------------------------------------
     macula   Mácula Ritualística (Ferido por Ritual, p. 43): o ritual da
              origem, uma vez por cena, sem o PE do círculo
     reter    Reter Ritual (regra opcional, p. 58): duração cena vira
              retida — os PE gastos saem também do máximo, e 1 de
              Sanidade vai embora
     placas   Placas Sanguinolentas (p. 47): ritual de Sangue dá Defesa
              igual ao círculo (+2 com afinidade) até o próximo turno
     ================================================================= */

  function extrasDoArquivo(o, c, ritual, inv) {
    var est = c && c.estado;
    var dados = RT() ? RT().dadosDoRitual(ritual) : {};
    var circulo = Number(dados.circulo) || 0;
    var elementos = Array.isArray(dados.elementos) && dados.todosOsElementos ? dados.elementos : [dados.elemento || elementoDoRitual(ritual)];
    var vindo = est && est.rituais ? est.rituais.porRitual[ritual.id] : null;
    var cena = R().cenaDe ? R().cenaDe(o) : "inicial";
    var feridoEstado = (o.estadoDasOrigens && o.estadoDasOrigens.feridoPorRitual) || {};
    var adq = est ? est.adquiridos.filter(function (a) { return a.valido !== false; }) : [];
    var placas = adq.filter(function (a) { return a.chave === "placasSanguinolentas"; });
    var placasAf = placas.some(function (a) { return a.afinidade || a.comAfinidade; });
    var x = {
      circulo: circulo,
      macula: !!(vindo && vindo.poder === "maculaRitualistica" && o.origem === "feridoPorRitual"),
      maculaUsada: feridoEstado.cena === cena,
      cena: cena,
      reter: !!(OPC() && OPC().ligada(o, "reterRitual") && /^\s*cena\b/i.test(String(ritual.duracao || ""))),
      placas: placas.length && elementos.indexOf("sangue") >= 0 && circulo
        ? { valor: circulo + (placasAf ? 2 : 0), afinidade: placasAf }
        : null,
    };
    /* Arquivos Secretos 2: o Catalisador Sofisticado e Horrorizado (3d6
       por cena, 1d6 por ritual, p. 75) e A Antena (um ritual contido,
       p. 67). */
    var itens = (inv && inv.itens) || [];
    var sofisticado = itens.filter(function (i) { return i && i.origemCatalogoId === "as2.paranormal.catalisador-sofisticado"; })[0];
    if (sofisticado && global.RAMAOrdemArquivo2) {
      var res = (o.reservas || []).filter(function (r) { return r.fonte === "catalisador" && r.cena === cena; })[0];
      x.sofisticado = { restantes: res ? res.total - res.gastos : 3 };
    }
    var antena = itens.filter(function (i) { return i && i.origemCatalogoId === "as2.amaldicoado.a-antena"; })[0];
    if (antena) x.antena = { item: antena, ocupada: !!(antena.ordem && antena.ordem.antena) };
    return x;
  }

  function opcoesDoArquivo(x, estado, pl, pintar) {
    var partes = [];
    if (x.macula) {
      partes.push(el("label.r-marca", {}, [
        el("input", { type: "checkbox", checked: estado.macula, disabled: x.maculaUsada && !estado.macula,
          onchange: function (ev) { estado.macula = ev.target.checked; pintar(); } }),
        el("span", { texto: x.maculaUsada
          ? "Mácula Ritualística: já usada nesta cena (uma vez por cena)."
          : "Mácula Ritualística: conjurar sem o PE do círculo (uma vez por cena; formas avançadas ainda custam) — Arquivos Secretos 1, p. 43" }),
      ]));
    }
    if (x.reter) {
      partes.push(el("label.r-marca", {}, [
        el("input", { type: "checkbox", checked: estado.reter, onchange: function (ev) { estado.reter = ev.target.checked; pintar(); } }),
        el("span", { texto: "Reter: a duração vira retida. Os " + (pl.p ? pl.p.custo : 0) + " PE gastos também saem do máximo enquanto o ritual for mantido, e você perde 1 de Sanidade (Reter Ritual, Arquivos Secretos 1, p. 58)." }),
      ]));
      if (estado.reter) {
        partes.push(el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: estado.negativo, onchange: function (ev) { estado.negativo = ev.target.checked; } }),
          el("span", { texto: "O ritual afeta um alvo negativamente (precisa mantê-lo na linha de efeito)." }),
        ]));
      }
    }
    if (x.sofisticado) {
      partes.push(el("label.ordenacao", {}, [
        el("span.ordenacao__rotulo", { texto: "Catalisador sofisticado (" + x.sofisticado.restantes + "d6 nesta cena)" }),
        el("select.r-selecao", { disabled: x.sofisticado.restantes <= 0, onchange: function (ev) { estado.sofisticado = ev.target.value; } }, [
          el("option", { value: "", texto: x.sofisticado.restantes > 0 ? "Não gastar" : "Os 3d6 da cena já foram" }),
          el("option", { value: "dano", texto: "+1d6 no dano" }),
          el("option", { value: "cura", texto: "+1d6 na cura" }),
          el("option", { value: "dt", texto: "+1d6 na DT" }),
        ]),
      ]));
    }
    if (x.antena) {
      partes.push(el("label.r-marca", {}, [
        el("input", { type: "checkbox", checked: estado.naAntena, disabled: x.antena.ocupada, onchange: function (ev) { estado.naAntena = ev.target.checked; } }),
        el("span", { texto: x.antena.ocupada
          ? "A Antena já contém um ritual (liberte-o antes, pelo menu do item)."
          : "Conjurar n’A Antena: o ritual não faz efeito agora e fica contido; uma ação padrão o liberta depois, sem ações nem PE (Arquivos Secretos 2, p. 67)." }),
      ]));
    }
    if (x.placas) {
      partes.push(el("label.r-marca", {}, [
        el("input", { type: "checkbox", checked: estado.placas, onchange: function (ev) { estado.placas = ev.target.checked; } }),
        el("span", { texto: "Placas Sanguinolentas: +" + x.placas.valor + " na Defesa até o início do seu próximo turno" + (x.placas.afinidade ? " (com afinidade)" : "") + " — Arquivos Secretos 1, p. 47" }),
      ]));
    }
    return partes;
  }

  function aplicarDoArquivo(ctx, o, c, ritual, x, estado, pl, recurso) {
    var notas = [];
    if (x.macula && estado.macula) {
      if (!o.estadoDasOrigens || typeof o.estadoDasOrigens !== "object") o.estadoDasOrigens = {};
      o.estadoDasOrigens.feridoPorRitual = Object.assign({}, o.estadoDasOrigens.feridoPorRitual || {}, { cena: x.cena });
      notas.push("Mácula Ritualística usada nesta cena.");
    }
    if (x.reter && estado.reter) {
      if (!Array.isArray(o.retencoes)) o.retencoes = [];
      var pe = pl.p ? Math.max(0, pl.p.custo) : 0;
      o.retencoes.push({
        id: novoOpId("retido"), ritualId: ritual.id, nome: ritual.nome + (estado.marca || ""), versao: pl.v.nome, pe: pe, circulo: x.circulo,
        recurso: recurso, negativo: !!estado.negativo, cena: x.cena, desde: new Date().toISOString(),
      });
      /* "sempre que retiver um ritual, você perde 1 SAN" — com Jogando
         sem Sanidade, referências a Sanidade são ignoradas (SAH p. 104). */
      if (!c.determinacao) {
        if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
        o.recursos.san = Math.max(0, (c.atual.san || 0) - 1);
        notas.push("Retido: " + pe + " PE presos no máximo e –1 de Sanidade.");
      } else {
        notas.push("Retido: " + pe + " PD presos no máximo.");
      }
    }
    if (x.sofisticado && estado.sofisticado && global.RAMAOrdemArquivo2) {
      var gasto = global.RAMAOrdemArquivo2.gastarDaReserva(o, "catalisador", "rit-" + ritual.id + "-" + Date.now());
      if (gasto.ok) {
        var dado = global.RAMADados && global.RAMADados.total ? global.RAMADados.total("1d6") : null;
        var n = dado && dado.ok ? dado.total : 0;
        notas.push("Catalisador sofisticado: +" + n + " " + (estado.sofisticado === "dano" ? "no dano" : estado.sofisticado === "cura" ? "na cura" : "na DT") +
          " deste ritual (1d6; restam " + gasto.restantes + "d6 na cena).");
      } else notas.push(gasto.motivo);
    }
    if (x.antena && estado.naAntena && !x.antena.ocupada) {
      if (!x.antena.item.ordem) x.antena.item.ordem = {};
      x.antena.item.ordem.antena = { ritualId: ritual.id, nome: ritual.nome + (estado.marca || ""), versao: pl.v.nome, custo: pl.p ? pl.p.custo : 0, em: new Date().toISOString() };
      notas.push(ritual.nome + " ficou contido n’A Antena: o efeito acontece quando você o libertar.");
    }
    if (x.placas && estado.placas && EF()) {
      var ag = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
      var inst = EF().criarInstancia({
        modelo: "poder:placasSanguinolentas", nome: "Placas Sanguinolentas",
        descricao: "+" + x.placas.valor + " na Defesa até o início do seu próximo turno (Arquivos Secretos 1, p. 47).",
        origem: { tipo: "habilidade", nome: "Placas Sanguinolentas" },
        modificadores: [{ alvo: "defesa", tipo: "bonus", valor: x.placas.valor }],
        duracao: { tipo: "turnos", turnos: 1 }, alvoNome: ctx.ficha.nome, cena: x.cena,
        aplicadoPor: { id: ag ? ag.id : "", nome: ag ? (ag.nome || ag.usuario || "") : "", papel: "jogador" },
      });
      var av = EF().avaliarAplicacao(o.condicoes, inst);
      var r = EF().aplicar(o.condicoes, inst, av.ok && av.conflito ? "renovar" : "nova");
      if (r && r.ok) notas.push("Placas Sanguinolentas: +" + x.placas.valor + " na Defesa.");
    }
    return notas.join(" ");
  }

  /* =================================================================
     BARGANHA INSANA (v2.41)
     -----------------------------------------------------------------
     No "Usar ritual", DEPOIS de pagar o custo: os PV e os PE (os PD,
     com Jogando sem Sanidade) voltam ao máximo efetivo — os máximos não
     mudam e nada temporário entra — e terminam as condições negativas.
     O resto da ficha fica: efeitos que não são condição (um ritual a
     favor, um poder) não saem; um efeito sem classificação que
     atrapalha aparece para a pessoa marcar, se for uma condição
     negativa. A perda de 1d4 de Sanidade permanente fica pendente para o
     fim da cena (js/ordem/regras.js, "BARGANHA INSANA").
     ================================================================= */

  var CONDICOES_RASTREADAS = [
    { chave: "morrendo", nome: "Morrendo" }, { chave: "enlouquecendo", nome: "Enlouquecendo" },
    { chave: "inconsciente", nome: "Inconsciente" }, { chave: "perturbado", nome: "Perturbado" },
  ];

  function ehBarganha(ritual) {
    return !!(ritual && R().ID_BARGANHA && ritual.origemCatalogoId === R().ID_BARGANHA);
  }

  /* O que a Barganha encerra: as condições do livro (as rastreadas e as
     aplicações de condição) sozinhas; efeitos sem classificação com algum
     modificador negativo, só se a pessoa marcar. */
  function condicoesDaBarganha(o) {
    var cond = o.condicoes || {};
    var auto = [];
    var duvidosos = [];
    CONDICOES_RASTREADAS.forEach(function (x) {
      if (cond[x.chave] && cond[x.chave].ativa) auto.push({ rastreada: x.chave, nome: x.nome });
    });
    (cond.efeitos || []).forEach(function (inst) {
      if (!EF() || !EF().ativa(inst)) return;
      if (inst.tipo === "condicao" || /^cond:/.test(inst.modelo || "")) { auto.push({ instancia: inst.id, nome: inst.nome }); return; }
      var negativo = (inst.modificadores || []).some(function (m) { return Number(m.valor) < 0; });
      if (negativo) duvidosos.push({ instancia: inst.id, nome: inst.nome + (inst.origem && inst.origem.nome ? " (" + inst.origem.nome + ")" : "") });
    });
    return { auto: auto, duvidosos: duvidosos };
  }

  function blocoDaBarganha(o, c, recurso, estado) {
    var lista = condicoesDaBarganha(o);
    var partes = [
      el("p.t-mini", { texto: "Barganha Insana: depois de pagar o custo, os PV (" + c.atual.pv + "/" + c.pv.total + ") e os " + recurso.toUpperCase() + " voltam ao máximo efetivo e terminam as condições negativas. Os máximos não mudam e a Sanidade não é recuperada." }),
      el("p.t-mini", { texto: lista.auto.length ? "Condições que terminam: " + lista.auto.map(function (x) { return x.nome; }).join(", ") + "." : "Nenhuma condição negativa ativa agora." }),
    ];
    if (lista.duvidosos.length) {
      partes.push(el("p.t-mini", { texto: "Estes efeitos atrapalham, mas não estão classificados como condição. Marque só os que forem condições negativas:" }));
      lista.duvidosos.forEach(function (x) {
        partes.push(el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: !!estado.barganhaExtras[x.instancia], onchange: function (ev) { estado.barganhaExtras[x.instancia] = ev.target.checked; } }),
          el("span", { texto: x.nome }),
        ]));
      });
    }
    partes.push(el("p.t-aviso", { texto: c.determinacao
      ? "Jogando sem Sanidade: a perda de 1d4 de Sanidade permanente não se aplica (SAH p. 104) — fica registrada a conjuração."
      : "No fim da cena: perde 1d4 de Sanidade permanente. A perda fica pendente agora e é rolada quando a cena terminar." }));
    return el("div.pilha--curta.consumo-barganha", { class: "pilha" }, partes);
  }

  function aplicarBarganha(ctx, o, c, recurso, estado, opId) {
    if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
    /* null é "cheio": acompanha o máximo efetivo, sem número fixo. */
    o.recursos.pv = null;
    o.recursos[recurso] = null;
    var cond = o.condicoes || {};
    var lista = condicoesDaBarganha(o);
    var encerradas = [];
    lista.auto.concat(lista.duvidosos.filter(function (x) { return estado.barganhaExtras[x.instancia]; })).forEach(function (x) {
      if (x.rastreada) {
        var rr = global.RAMAOrdemCondicoes ? global.RAMAOrdemCondicoes.encerrar(cond, x.rastreada) : null;
        if (rr && rr.mudou) encerradas.push(x.nome);
      } else if (EF()) {
        var re = EF().encerrar(cond, x.instancia, "manual", "Barganha Insana");
        if (re && re.mudou) encerradas.push(x.nome);
      }
    });
    var cena = R().cenaDe ? R().cenaDe(o) : "inicial";
    var reg = R().registrarBarganha(o, opId, cena, !!c.determinacao);
    return "Barganha Insana: PV e " + recurso.toUpperCase() + " no máximo" +
      (encerradas.length ? "; terminaram " + encerradas.join(", ") : "") + "." +
      (reg.ignorada ? " Sem Sanidade, nenhuma perda." : " 1d4 de Sanidade permanente pendente para o fim da cena.");
  }

  /* O fim da cena da Barganha: uma rolagem de 1d4 por conjuração
     pendente, mostrada pelo mostrador de sempre e aplicada no máximo da
     Sanidade. O 1d4 fica guardado assim que sai: se a gravação falhar,
     ninguém rola de novo. `soAsVencidas`: só as de cenas que já
     terminaram (o aviso que aparece ao mudar de cena). */
  function resolverBarganha(ctx, opcoes) {
    var op = opcoes || {};
    var o = ordemDe(ctx);
    if (!R().barganhaInsana) return;
    var cena = R().cenaDe ? R().cenaDe(o) : "inicial";
    var b = R().barganhaInsana(o);
    var lista = b.pendentes.filter(function (p) { return !op.soAsVencidas || p.cena !== cena; });
    if (!lista.length) { if (!op.silencioso) UI.aviso("Nenhuma perda da Barganha Insana pendente."); return; }
    if (ctx.podeEditar && !ctx.podeEditar()) return;
    var c = R().calcular(o, inventario(ctx));
    UI.modal({
      titulo: "Barganha Insana — fim da cena",
      conteudo: [el("div.pilha--curta", { class: "pilha" }, [
        el("p", { texto: lista.length === 1
          ? "Uma conjuração pendente: perde 1d4 de Sanidade permanentemente."
          : lista.length + " conjurações pendentes: 1d4 de Sanidade permanente por conjuração." }),
        c.determinacao ? el("p.t-mini", { texto: "Jogando sem Sanidade: a perda não se aplica (SAH p. 104); as conjurações ficam registradas sem perda." }) : null,
        lista.some(function (p) { return p.d4; }) ? el("p.t-mini", { texto: "Já rolado e guardado: " + lista.filter(function (p) { return p.d4; }).map(function (p) { return p.d4; }).join(", ") + " (não rola de novo)." }) : null,
        el("p.t-mini", { texto: "A perda tira do máximo da Sanidade; a atual acompanha se ficar acima dele." }),
      ])],
      botoes: [
        { rotulo: "Depois", classe: "r-botao--fantasma" },
        { rotulo: c.determinacao ? "Registrar" : "Rolar e aplicar", classe: "r-botao--principal", aoClicar: function (fechar) {
          var total = 0;
          lista.forEach(function (p) {
            if (c.determinacao) { R().ignorarBarganha(o, p.id); return; }
            var antes = p.d4;
            var dado = global.RAMADados && global.RAMADados.total ? global.RAMADados.total("1d4", { nome: "Barganha Insana" }) : null;
            var s = R().sortearBarganha(o, p.id, dado && dado.ok ? dado.total : 1 + Math.floor(Math.random() * 4));
            if (!s.ok) return;
            var resultado = { tipo: "soma", nome: "Barganha Insana", expressao: "1d4", rolagens: [s.d4], total: s.d4,
              parcelas: [{ rotulo: "Sanidade permanente", valor: -s.d4 }] };
            var nota = { nome: "Barganha Insana · Sanidade permanente", notas: ["Fim da cena: −" + s.d4 + " de Sanidade máxima, para sempre."] };
            if (global.RAMARolagens) {
              /* Já rolado antes (gravação que falhou): só mostra de novo. */
              if (antes) global.RAMARolagens.exibir(resultado, nota, null);
              else global.RAMARolagens.mostrar(resultado, nota);
            }
            var r = R().resolverBarganha(o, p.id);
            if (r.ok && !r.repetida) total += r.perda;
          });
          fechar();
          ctx.alterou();
          ctx.redesenhar();
          UI.aviso(c.determinacao ? "Barganha Insana registrada, sem perda (Jogando sem Sanidade)." : "Barganha Insana: −" + total + " de Sanidade permanente.", { duracao: 7000 });
        } },
      ],
    });
  }

  function efeitoConhecido(ritual) {
    if (!EF()) return null;
    var id = ritual.origemCatalogoId || "";
    return id && EF().ritualComEfeito(id) ? { id: id, dados: EF().ritualComEfeito(id) } : null;
  }

  /* Registra o efeito estruturado do ritual nesta ficha. O mesmo ritual
     não se soma a si mesmo: na mesma versão, a aplicação é renovada; em
     outra versão, a anterior é encerrada e a nova entra. */
  function registrarEfeito(ctx, ritual, efeito, versao, vinculo) {
    var o = ordemDe(ctx);
    var chaveEl = elementoDoRitual(ritual);
    var elemento = (efeito.dados.elementos || []).filter(function (x) { return U.chaveDeBusca(x) === chaveEl; })[0] || "";
    var mods = EF().modificadoresDoRitual(efeito.id, versao, elemento);
    var dur = EF().duracaoDoRitual(ritual.duracao) || { tipo: "cena" };
    var ag = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
    var inst = EF().criarInstancia({
      modelo: "ritual:" + efeito.id, nome: ritual.nome, versao: versao,
      descricao: U.texto(ritual.efeito || ritual.descricao || "").slice(0, 1000),
      origem: { tipo: "ritual", nome: ritual.nome }, modificadores: mods, vinculo: vinculo || undefined,
      acumula: !!efeito.dados.acumulaComRituais, duracao: dur, alvoNome: ctx.ficha.nome, cena: o.condicoes.cena.id,
      aplicadoPor: { id: ag ? ag.id : "", nome: ag ? (ag.nome || ag.usuario || "") : "", papel: ctx.ehDono && !ctx.ehDono() ? "mestre" : "jogador" },
    });
    var av = EF().avaliarAplicacao(o.condicoes, inst);
    var modo = "nova";
    if (av.ok && av.conflito) {
      if (av.conflito.existente.versao === versao && !av.conflito.substitui) modo = "renovar";
      /* Outro elemento é outra conjuração: a anterior segue com o dela até
         acabar. No dano não somam — vale uma (js/ordem/efeitos.js). */
      else if (av.conflito.outroElemento) modo = "nova";
      else EF().encerrar(o.condicoes, av.conflito.existente.id, "manual", inst.aplicadoPor.nome || "");
    }
    var r = EF().aplicar(o.condicoes, inst, modo);
    if (!r.ok) return "O efeito não foi registrado: " + r.motivo;
    return r.acao === "renovada" ? "Efeito renovado nas condições." : "Efeito registrado nas condições.";
  }

  global.RAMASecaoConsumo = {
    painelMunicao: painelMunicao,
    painelComponentes: painelComponentes,
    confirmarAtaque: confirmarAtaque,
    usarRitual: usarRitual,
    resolverBarganha: resolverBarganha,
    elementoDoRitual: elementoDoRitual,
  };
})(window);
