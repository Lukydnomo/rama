/* =====================================================================
   R.A.M.A. — aba Progressão da ficha Universal (módulo opcional)
   ---------------------------------------------------------------------
   Resumo dos eixos e contadores, evoluções disponíveis e escolhas
   pendentes, catálogo de melhorias, etapas futuras e histórico — e, para
   quem edita, a configuração do modelo. O motor é js/progressao.js; aqui
   só se desenha e se pede confirmação.

   Permissões: quem só lê consulta tudo (descrições inclusive). Evoluir,
   comprar, escolher, lançar e desfazer pedem acesso de edição — o mestre
   também. Configurar o modelo pede o modo edição. O servidor confere de
   novo a cada gravação; nada aqui chama o Apps Script por tecla ou
   recálculo: cada confirmação muda a ficha e a gravação de sempre leva.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;
  function P() { return global.RAMAProgressao; }
  function E() { return global.RAMAProgressaoEditor; }

  function podeAgir(ctx) { return !ctx.podeEditar || ctx.podeEditar(); }
  function configura(ctx) { return podeAgir(ctx) && ctx.emEdicao(); }
  function quem() { var a = global.RAMAAuth && global.RAMAAuth.agente && global.RAMAAuth.agente(); return (a && a.nome) || ""; }
  function opcoes(extra) { return Object.assign({ autor: quem() }, extra || {}); }
  function feito(ctx) { ctx.alterou(); ctx.redesenhar(); }

  function botao(texto, aoClicar, op) {
    var o = op || {};
    return el("button.r-botao.r-botao--mini", { type: "button", texto: texto, class: o.classe || "", title: o.dica || null, "aria-label": o.rotulo || null, disabled: o.desligado || null, onclick: aoClicar });
  }
  function texto(t, classe) { return t ? el("div.prog-texto", { class: classe || "", texto: String(t) }) : null; }
  function descricao(t, rotulo) {
    if (!t) return null;
    return el("details.prog-descricao", {}, [el("summary.t-mini", { texto: rotulo || "Descrição" }), texto(t)]);
  }
  function etiqueta(n) { return E() ? E().etiqueta(n) : el("span.etiqueta", { texto: n }); }
  function quando(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  var MOTIVOS = { contador: "pelo contador", requisitos: "requisitos cumpridos", manual: "avanço manual", compra: "compra", adocao: "ao adotar o modelo" };

  /* =================================================================
     A ABA
     ================================================================= */

  function aba(ctx) {
    if (!P()) return el("p.r-aviso", { texto: "O módulo de progressão não carregou nesta página. Nada foi alterado: recarregue para tentar de novo." });
    var m = P().modeloDe(ctx.ficha);
    if (!m) return semModelo(ctx);
    var sit = P().situacao(ctx.ficha);
    return el("div.pilha.prog-aba", {}, [
      cabecalho(ctx, sit),
      resumo(ctx, sit),
      sit.pendentes.length ? painelPendentes(ctx, sit) : null,
      sit.compras.length ? painelMelhorias(ctx, sit) : null,
      painelFuturas(ctx, sit),
      painelHistorico(ctx),
    ]);
  }

  function semModelo(ctx) {
    var pode = configura(ctx);
    return UI.painel("Progressão personalizada", el("div.pilha", {}, [
      UI.vazio({ titulo: "Nenhum modelo de progressão", texto: pode
        ? "Monte eixos (nível, exposição, círculo…), contadores (XP, pontos), etapas, ganhos e melhorias — ou use um modelo salvo no Homebrew. Nada é aplicado sem conferência."
        : (podeAgir(ctx) ? "No modo edição, crie um modelo ou traga um da biblioteca." : "Esta ficha ainda não tem modelo de progressão.") }),
      pode ? el("div.faixa.faixa--centro", {}, [
        el("button.r-botao.r-botao--principal", { type: "button", texto: "Criar modelo", onclick: function () { criarModelo(ctx); } }),
        el("button.r-botao", { type: "button", texto: "Usar modelo da biblioteca", onclick: function () { abrirBiblioteca(ctx); } }),
      ]) : null,
    ]));
  }

  /* ---------------- cabeçalho: o modelo ---------------- */

  function cabecalho(ctx, sit) {
    var m = sit.modelo;
    var erros = sit.validacao.filter(function (p) { return p.nivel === "erro"; });
    var acoes = configura(ctx) ? [
      botao("Editar modelo", function () { editarModelo(ctx); }),
      botao("Salvar na biblioteca", function () { salvarNaBiblioteca(ctx); }),
      m.fonte ? botao("Procurar atualização", function () { procurarAtualizacao(ctx); }, { dica: "Compara com a versão do Homebrew de onde este modelo veio" }) : null,
      botao("Usar outro modelo", function () { abrirBiblioteca(ctx); }, { classe: "r-botao--fantasma" }),
    ].filter(Boolean) : [];
    return UI.painel(m.nome, el("div.pilha.pilha--curta", {}, [
      el("div.faixa", {}, [
        m.manual ? el("span.etiqueta.prog-etiqueta--manual", { texto: "Só texto / aplicação manual" }) : null,
        m.fonte ? el("span.t-mini", { texto: "Do Homebrew: " + (m.fonte.nome || "modelo") + (m.fonte.rev ? " · versão " + m.fonte.rev : "") }) : null,
      ]),
      m.descricao ? descricao(m.descricao, "Como esta progressão funciona") : null,
      erros.length ? el("div.r-aviso.prog-aviso", { role: "status" }, [
        el("strong", { texto: erros.length + " problema(s) no modelo" }),
        el("ul.prog-problemas", {}, erros.slice(0, 6).map(function (p) { return el("li", { texto: p.onde + ": " + p.mensagem }); })),
        el("p.t-mini", { texto: "Onde há problema, a evolução ou a compra fica impedida — sem efeito parcial." + (configura(ctx) ? " Corrija em Editar modelo." : "") }),
      ]) : null,
    ]), { acoes: acoes, classe: "prog-cabecalho" });
  }

  /* ---------------- resumo: eixos e contadores ---------------- */

  function resumo(ctx, sit) {
    var cartoes = sit.eixos.map(function (x) { return cartaoEixo(ctx, x); }).concat(sit.contadores.map(function (x) { return cartaoContador(ctx, x); }));
    if (!cartoes.length) return UI.painel("Resumo", el("p.t-mini", { texto: "O modelo ainda não tem eixos nem contadores." }));
    return UI.painel("Resumo", el("div.prog-resumo", {}, cartoes));
  }

  function cartaoEixo(ctx, x) {
    var e = x.eixo, plano = x.plano;
    var prox = P().proximaPosicao(e, x.valor);
    var barra = null;
    if (x.contador && prox !== null) {
      var lim = P().limiarDe(e, prox);
      if (lim !== null && lim > 0) {
        var tem = P().valorDoContador(ctx.ficha, x.contador.id);
        var frac = Math.max(0, Math.min(1, tem / lim));
        barra = el("div.prog-barra", { role: "progressbar", "aria-valuemin": "0", "aria-valuemax": String(lim), "aria-valuenow": String(Math.min(tem, lim)), "aria-label": x.contador.nome + " para " + P().nomeDaPosicao(e, prox) }, [
          el("span.prog-barra__cheio", { style: "width:" + Math.round(frac * 100) + "%" }),
          el("span.prog-barra__texto", { texto: P().rotuloDoContador(x.contador, tem) + " / " + P().rotuloDoContador(x.contador, lim) }),
        ]);
      }
    }
    var disponivel = plano.ok && plano.passos.length && plano.passos[0].motivo !== "manual";
    var acoes = [];
    if (podeAgir(ctx) && disponivel) acoes.push(el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: plano.passos.length > 1 ? "Evoluir (" + plano.passos.length + " etapas)" : "Evoluir", onclick: function () { conferirEvolucao(ctx, e.id, {}); } }));
    if (podeAgir(ctx) && e.avanco.manual && prox !== null && !disponivel) acoes.push(botao("Avançar à mão", function () { conferirEvolucao(ctx, e.id, { manual: true }); }, { dica: "Libera a próxima etapa sem o contador (sem custo)" }));
    var situacaoTexto = disponivel ? (plano.passos.length > 1 ? plano.passos.length + " etapas disponíveis" : "Evolução disponível: " + plano.passos[0].nome)
      : plano.impedimentos.length ? plano.impedimentos[0] : (plano.proxima ? plano.proxima.texto : (prox === null ? "No máximo." : ""));
    return el("article.prog-eixo-cartao", { class: disponivel ? "prog-eixo-cartao--disponivel" : "" }, [
      el("div.prog-eixo-cartao__topo", {}, [el("span.t-rotulo", { texto: e.nome }), el("span.t-mini", { texto: "@" + e.sigla })]),
      el("div.prog-eixo-cartao__valor", {}, [el("span.prog-numero", { texto: x.rotulo }), x.nome ? el("span.prog-eixo-cartao__nome", { texto: x.nome }) : null]),
      barra,
      el("p.t-mini.prog-situacao", { class: plano.impedimentos.length ? "prog-situacao--impedida" : "", texto: situacaoTexto }),
      descricao(e.descricao),
      acoes.length ? el("div.faixa", {}, acoes) : null,
    ]);
  }

  function cartaoContador(ctx, x) {
    var c = x.contador;
    return el("article.prog-eixo-cartao.prog-contador-cartao", {}, [
      el("div.prog-eixo-cartao__topo", {}, [el("span.t-rotulo", { texto: c.nome }), el("span.t-mini", { texto: "@" + c.sigla + " · " + (c.modo === "saldo" ? "saldo" : "acumulado") })]),
      el("div.prog-eixo-cartao__valor", {}, [el("span.prog-numero", { texto: P().rotuloDoContador(c, x.valor) })]),
      descricao(c.descricao),
      podeAgir(ctx) ? el("div.faixa", {}, [botao("Lançar", function () { lancar(ctx, c); }, { rotulo: "Lançar em " + c.nome })]) : null,
    ]);
  }

  /* ---------------- escolhas pendentes ---------------- */

  function painelPendentes(ctx, sit) {
    return UI.painel("Escolhas pendentes", el("ul.prog-lista", {}, sit.pendentes.map(function (p) {
      return el("li.prog-item.prog-item--pendente", {}, [
        el("div.prog-item__topo", {}, [etiqueta("escolha"), el("strong", { texto: p.registro.nome || p.registro.resumo || "Escolha" }), el("span.t-mini", { texto: p.aquisicao.nome })]),
        p.ganho ? el("p.t-mini", { texto: P().descreverGanho(ctx.ficha, p.ganho) }) : el("p.r-aviso", { texto: "O modelo não tem mais esta escolha. Registre à mão ou corrija o modelo." }),
        p.ganho ? descricao(p.ganho.descricao) : null,
        podeAgir(ctx) && p.ganho ? el("div.faixa", {}, [el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Escolher", onclick: function () { escolher(ctx, p.aquisicao.id, p.registro.ref, false); } })]) : null,
      ]);
    })), { classe: "prog-pendentes" });
  }

  /* ---------------- melhorias ---------------- */

  function painelMelhorias(ctx, sit) {
    return UI.painel("Melhorias", el("ul.prog-lista", {}, sit.compras.map(function (c) {
      var mel = c.melhoria, plano = c.plano;
      var cont = mel.contadorId ? P().contadorDe(sit.modelo, mel.contadorId) : null;
      var meta = [mel.custo ? "Custo " + P().rotuloDoContador(cont, mel.custo) + (cont ? " de " + cont.nome : "") : "Sem custo",
        mel.limite ? "comprada " + c.vezes + " de " + mel.limite : (c.vezes ? "comprada " + c.vezes + " vez(es)" : ""),
        mel.requisitos ? "Requisito: " + P().descreverRequisito(ctx.ficha, mel.requisitos) : ""].filter(Boolean).join(" · ");
      return el("li.prog-item", { class: plano.ok ? "prog-item--disponivel" : "" }, [
        el("div.prog-item__topo", {}, [el("strong", { texto: mel.nome }), mel.manual ? etiqueta("manual") : null, plano.ok ? el("span.etiqueta.prog-etiqueta--ok", { texto: "Disponível" }) : null]),
        el("p.t-mini", { texto: meta }),
        listaDeGanhos(plano.passos[0] ? plano.passos[0].ganhos : []),
        descricao(mel.descricao),
        !plano.ok && plano.impedimentos.length ? el("p.t-mini.prog-situacao--impedida", { texto: plano.impedimentos[0] }) : null,
        podeAgir(ctx) ? el("div.faixa", {}, [botao("Comprar", function () { conferirCompra(ctx, mel.id); }, { desligado: !plano.ok, classe: plano.ok ? "r-botao--principal" : "" })]) : null,
      ]);
    })), { classe: "prog-melhorias" });
  }

  function listaDeGanhos(ganhos) {
    if (!ganhos || !ganhos.length) return null;
    return el("ul.prog-ganhos-lista", {}, ganhos.map(function (g) {
      return el("li", {}, [etiqueta(g.natureza), el("span", { texto: " " + g.texto }), g.resultado ? el("span.t-mini", { texto: " · " + g.resultado }) : null, g.rola ? el("span.t-mini", { texto: " · " + g.rola }) : null,
        g.previa && !g.resultado ? el("span.t-mini", { texto: " · " + g.previa }) : null, g.ganho && g.ganho.descricao ? texto(g.ganho.descricao, "prog-texto--ganho") : null]);
    }));
  }

  /* ---------------- etapas futuras ---------------- */

  function painelFuturas(ctx, sit) {
    var blocos = sit.eixos.filter(function (x) { return x.futuras.length; }).map(function (x) {
      return el("details.prog-futuras", { dataset: { secao: "futuras-" + x.eixo.id } }, [
        el("summary", {}, [el("strong", { texto: x.eixo.nome }), el("span.t-mini", { texto: " — próximas " + x.futuras.length + " etapa(s)" })]),
        el("ol.prog-lista", {}, x.futuras.map(function (f) {
          return el("li.prog-item", {}, [
            el("div.prog-item__topo", {}, [el("strong", { texto: f.nome }), f.limiar !== null && x.contador ? el("span.t-mini", { texto: P().rotuloDoContador(x.contador, f.limiar) + " de " + x.contador.nome }) : null]),
            f.requisito ? el("p.t-mini", { texto: "Requisito: " + f.requisito }) : null,
            f.etapa && f.etapa.manual ? etiqueta("manual") : null,
            listaDeGanhos(f.ganhos),
            f.etapa ? descricao(f.etapa.descricao) : null,
          ]);
        })),
      ]);
    });
    if (!blocos.length) return null;
    return UI.painel("Etapas futuras", el("div.pilha.pilha--curta", {}, blocos), { classe: "prog-futuras-painel" });
  }

  /* ---------------- histórico ---------------- */

  function painelHistorico(ctx) {
    var linhas = P().historico(ctx.ficha);
    var arquivados = (P().estadoDe(ctx.ficha).arquivados || []);
    if (!linhas.length && !arquivados.length) return UI.painel("Histórico", el("p.t-mini", { texto: "Nada registrado ainda. Cada evolução, compra, escolha e lançamento aparece aqui, com quem e quando." }), { classe: "prog-historico" });
    var m = P().modeloDe(ctx.ficha);
    var vinculos = P().vinculosDeEstorno(ctx.ficha);
    return UI.painel("Histórico", el("div.pilha.pilha--curta", {}, [el("ol.prog-lista.prog-historico__lista", {}, linhas.slice(0, 200).map(function (l) { return linhaDoHistorico(ctx, m, l, vinculos); }))].concat(arquivados.map(function (a) {
      return el("details.prog-futuras", {}, [el("summary.t-mini", { texto: "Histórico do modelo anterior: " + a.modeloNome + " (" + a.aquisicoes.length + " aquisição(ões))" }),
        el("ul.prog-lista", {}, a.aquisicoes.map(function (q) { return el("li.t-mini", { texto: q.nome + (q.ativa ? "" : " (desfeita)") + " · " + quando(q.em) }); }))]);
    }))), { classe: "prog-historico" });
  }

  function linhaDoHistorico(ctx, m, l, vinculos) {
    var assinatura = [l.autor, quando(l.em)].filter(Boolean).join(" · ");
    if (l.tipo === "lancamento") {
      var ln = l.lancamento;
      /* quem estorna quem vem do vínculo (estornoDe), nunca do motivo */
      var v = (vinculos || {})[ln.id] || {};
      var estado = v.estornadoPor ? "estornado" : v.estornoDe ? "estorno" : v.semVinculo ? "estorno antigo sem vínculo verificável com o lançamento original" : "";
      return el("li.prog-item.prog-item--lancamento", { class: v.estornadoPor ? "prog-item--inativa" : "" }, [
        el("div.prog-item__topo", {}, [el("strong", { texto: (ln.valor > 0 ? "+" : "") + String(ln.valor).replace(".", ",") + " " + (l.contador ? l.contador.nome : "(contador removido)") }), el("span.t-mini", { texto: assinatura })]),
        ln.motivo || estado ? el("p.t-mini", { texto: [ln.motivo, estado].filter(Boolean).join(" · ") }) : null,
        v.ambiguo ? el("p.t-mini.prog-nota", { texto: "Há um estorno antigo do mesmo valor sem vínculo verificável: ele pode ser deste lançamento. Confira antes de estornar." }) : null,
        podeAgir(ctx) && !v.estornadoPor && !v.estornoDe && !v.semVinculo
          ? el("div.faixa", {}, [botao("Estornar", function () { estornar(ctx, ln, v.ambiguo); }, { classe: "r-botao--fantasma" })]) : null,
      ]);
    }
    var a = l.aquisicao;
    if (l.tipo === "desfeita") return el("li.prog-item.prog-item--desfeita", {}, [el("div.prog-item__topo", {}, [el("strong", { texto: "Desfeita: " + a.nome }), el("span.t-mini", { texto: assinatura })]), a.desfeita && a.desfeita.motivo ? el("p.t-mini", { texto: a.desfeita.motivo }) : null]);
    if (l.tipo === "revisao") return el("li.prog-item", {}, [el("div.prog-item__topo", {}, [el("strong", { texto: "Escolha revisada: " + a.nome }), el("span.t-mini", { texto: assinatura })]),
      el("p.t-mini", { texto: "Antes: " + nomesEscolhidos(m, l.revisao.antes) + (l.revisao.motivo ? " · " + l.revisao.motivo : "") })]);
    var eixo = a.tipo === "etapa" ? P().eixoDe(m, a.eixoId) : null;
    var meta = [a.tipo === "compra" ? "Compra" : (eixo ? eixo.nome + " " + P().rotuloDoValor(eixo, a.valor) : "Etapa"), MOTIVOS[a.motivo] || "", a.modo === "incorporado" ? "ganhos já incorporados" : "",
      a.custo ? "custo " + String(a.custo.valor).replace(".", ",") : "", a.ativa ? "" : "desfeita"].filter(Boolean).join(" · ");
    return el("li.prog-item", { class: a.ativa ? "" : "prog-item--inativa" }, [
      el("div.prog-item__topo", {}, [el("strong", { texto: a.nome }), el("span.t-mini", { texto: assinatura })]),
      el("p.t-mini", { texto: meta }),
      a.ganhos.length ? el("ul.prog-ganhos-lista", {}, a.ganhos.map(function (g) {
        var est = { aplicado: "automatico", concluida: "escolha", pendente: "escolha", manual: "manual", incorporado: "manual" }[g.estado];
        var rotuloEstado = { pendente: "escolha pendente", concluida: "escolhido: " + nomesEscolhidos(m, g), incorporado: "já incorporado", manual: "aplicação manual" }[g.estado] || "";
        /* A descrição do ganho (a instrução de um ganho manual, por
           exemplo) continua consultável depois, no modelo atual. */
        var defG = (P().ganhoPorRef(m, g.ref) || {}).ganho;
        var desc = defG && defG.descricao ? (g.estado === "manual" ? texto(defG.descricao, "prog-texto--ganho") : descricao(defG.descricao)) : null;
        return el("li", {}, [etiqueta(est), el("span", { texto: " " + (g.resumo || g.nome || "Ganho") }), rotuloEstado ? el("span.t-mini", { texto: " · " + rotuloEstado }) : null,
          g.efeitos.filter(function (ef) { return ef.rolagem; }).map(function (ef) { return el("span.t-mini", { texto: " · rolou " + ef.rolagem.formula + " = " + ef.rolagem.total }); }),
          /* o que entrou de fato, quando o limite do recurso cortou (+5 em 19/20 entrou +1) */
          g.efeitos.filter(function (ef) { return typeof ef.delta === "number" && typeof ef.valor === "number" && ef.alvo && ef.alvo.tipo !== "contador" && Math.round(ef.valor) !== ef.delta; }).map(function (ef) {
            return el("span.t-mini", { texto: " · entrou " + (ef.delta < 0 ? "−" + Math.abs(ef.delta) : "+" + ef.delta) + " (" + (ef.resultado - ef.delta) + " → " + ef.resultado + ")" });
          }),
          a.ativa && g.estado === "concluida" && podeAgir(ctx) ? botao("Revisar", function () { escolher(ctx, a.id, g.ref, true); }, { classe: "r-botao--fantasma", rotulo: "Revisar a escolha " + (g.nome || "") }) : null,
          a.ativa && g.estado === "pendente" && podeAgir(ctx) ? botao("Escolher", function () { escolher(ctx, a.id, g.ref, false); }) : null, desc]);
      })) : null,
      a.ativa && podeAgir(ctx) ? el("div.faixa", {}, [botao("Desfazer", function () { desfazer(ctx, a.id); }, { classe: "r-botao--fantasma", rotulo: "Desfazer " + a.nome })]) : null,
    ]);
  }

  function nomesEscolhidos(m, reg) {
    if (!reg) return "—";
    var achado = P().ganhoPorRef(m, reg.ref);
    var g = achado && achado.ganho;
    if (reg.escolhidas && reg.escolhidas.length) return reg.escolhidas.map(function (id) { var alt = g && U.porId(g.alternativas, id); return alt ? alt.nome : "(alternativa removida)"; }).join(", ");
    if (reg.distribuicao) return Object.keys(reg.distribuicao).map(function (id) { var op = g && U.porId(g.opcoes, id); return (op ? op.nome || "alvo" : "(alvo removido)") + " ×" + reg.distribuicao[id]; }).join(", ");
    return "—";
  }

  /* =================================================================
     CONFERÊNCIA — antes de toda evolução e compra
     ================================================================= */

  function seletorDeEscolha(ctx, g, sel, aoMudar) {
    if (g.tipo === "escolha") {
      var multiplo = g.quantidade > 1;
      var nome = "esc-" + g.id + "-" + U.uuid().slice(0, 6);
      return el("fieldset.prog-escolher", {}, [el("legend", { texto: (g.nome || "Escolha") + " — escolha " + g.quantidade })].concat(g.alternativas.map(function (alt) {
        var marcado = (sel.alternativas || []).indexOf(alt.id) >= 0;
        return el("label.prog-alternativa-opcao", {}, [
          el("input", { type: multiplo ? "checkbox" : "radio", name: nome, checked: marcado, dataset: { foco: g.id + ":" + alt.id }, onchange: function (ev) {
            var l = (sel.alternativas || []).filter(function (x) { return x !== alt.id; });
            if (ev.target.checked) l = multiplo ? l.concat([alt.id]) : [alt.id];
            sel.alternativas = l; aoMudar();
          } }),
          el("span.pilha.pilha--curta", {}, [el("strong", { texto: alt.nome }), alt.ganhos.length ? el("span.t-mini", { texto: alt.ganhos.map(function (x) {
            /* o número de agora de uma fórmula (+@FOR → "@FOR = 4") */
            var manual = x.manual || x.tipo === "texto", pv = manual || x.tipo !== "fixo" || x.operacao === "conceder" ? "" : P().previaDoValor(ctx.ficha, x.valor);
            return P().descreverGanho(ctx.ficha, x) + (pv ? " (" + pv + ")" : "") + (manual ? " (manual)" : "");
          }).join(" · ") }) : null, texto(alt.descricao)]),
        ]);
      })));
    }
    sel.distribuicao = sel.distribuicao || {};
    var total = function () { return g.opcoes.reduce(function (s, o) { return s + (U.inteiro(sel.distribuicao[o.id], 0) * o.custo); }, 0); };
    var placar = el("p.t-mini", { texto: "" });
    function atualizar() { placar.textContent = total() + " de " + g.pontos + " ponto(s)"; }
    var caixa = el("fieldset.prog-escolher", {}, [el("legend", { texto: (g.nome || "Distribuição") + " — " + g.pontos + " ponto(s)" })].concat(g.opcoes.map(function (o) {
      var x = el("input.r-entrada.r-entrada--numero", { type: "number", min: "0", max: o.maximo ? String(o.maximo) : null, step: "1", value: String(U.inteiro(sel.distribuicao[o.id], 0)), dataset: { foco: g.id + ":" + o.id }, "aria-label": "Pontos em " + (o.nome || P().rotuloDoAlvo(ctx.ficha, o.alvo)) });
      x.addEventListener("input", function () { sel.distribuicao[o.id] = Math.max(0, U.inteiro(x.value, 0)); atualizar(); aoMudar(); });
      var pv = P().previaDoValor(ctx.ficha, o.valor);
      return el("label.faixa.prog-distribuir", {}, [x, el("span", { texto: (o.nome || P().rotuloDoAlvo(ctx.ficha, o.alvo)) + " (+" + o.valor + (pv ? ", " + pv : "") + " por ponto" + (o.custo > 1 ? ", custa " + o.custo : "") + (o.maximo ? ", até " + o.maximo : "") + ")" })]);
    }), [placar]));
    atualizar();
    return caixa;
  }

  /* A conferência mostra um plano e é ESSE plano que o botão confirma
     (cortado em "Confirmar até"). Uma escolha feita aqui refaz a prévia
     — as etapas seguintes contam com ela. Se a ficha mudou a ponto de
     mudar o que estava na tela (outra aba comprou, o ganho foi de +5
     para +9), o motor recusa e a janela mostra a conferência nova. */
  function selecoesFeitas(escolhas) {
    var sel = {};
    Object.keys(escolhas).forEach(function (k) { if (escolhas[k] && (escolhas[k].alternativas || escolhas[k].distribuicao)) sel[k] = JSON.parse(JSON.stringify(escolhas[k])); });
    return sel;
  }

  function conferir(ctx, gerarPlano, titulo, rotuloConfirmar) {
    var escolhas = {};
    var plano = gerarPlano({});
    var ate = plano.passos.length - 1;
    var corpo = el("div.pilha.prog-conferencia", {});
    var m = P().modeloDe(ctx.ficha);
    var recado = null;
    /* o que a tela mostra de um plano: se não mudou, não redesenha (o
       foco e o que está sendo digitado ficam onde estão) */
    function retrato(pl) {
      return JSON.stringify([P().assinatura(pl.passos), pl.passos.map(function (p) { return [p.depende, p.ganhos.map(function (g) { return [g.texto, g.resultado, g.previa, g.rola]; })]; }), pl.impedimentos, pl.proxima || null]);
    }
    function replanejar(foco) {
      var novo = gerarPlano(selecoesFeitas(escolhas));
      if (retrato(novo) === retrato(plano)) { plano = novo; pintarAvisoDeEscolha(); return; }
      plano = novo;
      m = P().modeloDe(ctx.ficha);
      if (ate > plano.passos.length - 1) ate = plano.passos.length - 1;
      pintar();
      if (foco) { var alvo = corpo.querySelector('[data-foco="' + foco + '"]'); if (alvo) alvo.focus(); }
    }

    function pintar() {
      var passos = plano.passos.slice(0, ate + 1);
      var partes = [];
      /* situação atual e resultado previsto */
      var linhas = [];
      if (plano.tipo === "etapa") {
        var e = P().eixoDe(m, plano.eixoId);
        linhas.push(e.nome + ": " + P().rotuloDoValor(e, plano.atual) + " → " + (passos.length ? P().rotuloDoValor(e, passos[passos.length - 1].valor) : "—"));
      }
      var gasto = {};
      passos.forEach(function (p) { if (p.custo) gasto[p.custo.contadorId] = (gasto[p.custo.contadorId] || 0) + p.custo.valor; });
      Object.keys(gasto).forEach(function (cid) {
        var c = P().contadorDe(m, cid), v = P().valorDoContador(ctx.ficha, cid);
        linhas.push(c.nome + ": " + P().rotuloDoContador(c, v) + " → " + P().rotuloDoContador(c, Math.round((v - gasto[cid]) * 100) / 100));
      });
      if (recado) partes.push(el("div.r-aviso", { role: "alert" }, [el("strong", { texto: "A conferência foi refeita" }), el("p", { texto: recado })]));
      if (!plano.passos.length) partes.push(el("p", { texto: (plano.proxima && plano.proxima.texto) || "Não há nada para confirmar agora." }));
      partes.push(el("div.prog-previsto", {}, [el("p.t-rotulo", { texto: "Situação atual → resultado previsto" })].concat(linhas.map(function (l) { return el("p", { texto: l }); }))));
      if (plano.passos.length > 1) {
        partes.push(el("label.r-campo", {}, [el("span.r-rotulo", { texto: "Confirmar até" }), el("select.r-selecao", { onchange: function (ev) { ate = U.inteiro(ev.target.value, ate); pintar(); } }, plano.passos.map(function (p, i) {
          return el("option", { value: String(i), texto: p.nome + (i === plano.passos.length - 1 ? " (todas)" : ""), selected: i === ate });
        }))]));
      }
      passos.forEach(function (p) {
        partes.push(el("section.prog-passo", {}, [
          el("div.prog-item__topo", {}, [el("strong", { texto: p.nome }), el("span.t-mini", { texto: [MOTIVOS[p.motivo], p.custo ? "custa " + P().rotuloDoContador(P().contadorDe(m, p.custo.contadorId), p.custo.valor) : ""].filter(Boolean).join(" · ") }), p.manual ? etiqueta("manual") : null]),
          p.requisito ? el("p.t-mini", { texto: "Requisito: " + p.requisito.texto }) : null,
          texto(p.descricao),
          p.repeticoes && p.repeticoes.length ? el("p.t-mini", { texto: "Também: " + p.repeticoes.map(function (r) { return r.nome; }).join(", ") }) : null,
          p.depende && p.depende.length ? el("p.t-mini.prog-nota", { texto: "A prévia desta etapa ainda não conta " + p.depende.join("; ") + ". Ao confirmar, o requisito e o custo dela são conferidos com o resultado; se não cumprir, a evolução para antes dela." }) : null,
          p.ganhos.length ? el("ul.prog-ganhos-lista", {}, p.ganhos.map(function (g) {
            var chave = p.id + "|" + g.ref;
            var item = [etiqueta(g.natureza), el("span", { texto: " " + g.texto }), g.resultado ? el("span.t-mini", { texto: " · " + g.resultado }) : null, g.rola ? el("span.t-mini", { texto: " · " + g.rola }) : null,
              g.previa && !g.resultado ? el("span.t-mini", { texto: " · " + g.previa }) : null, g.ganho.descricao ? texto(g.ganho.descricao, "prog-texto--ganho") : null];
            if (g.natureza === "escolha") {
              escolhas[chave] = escolhas[chave] || {};
              item.push(seletorDeEscolha(ctx, g.ganho, escolhas[chave], function () {
                var ativo = global.document && global.document.activeElement;
                replanejar(ativo && ativo.dataset ? ativo.dataset.foco : "");
              }));
            }
            return el("li", {}, item);
          })) : el("p.t-mini", { texto: "Sem ganhos estruturados." }),
        ]));
      });
      partes.push(avisoDeEscolha);
      if (plano.passos.length && plano.proxima && plano.proxima.depende && plano.proxima.depende.length) partes.push(el("p.t-mini.prog-nota", { texto: "Depois daqui: " + plano.proxima.texto }));
      if (plano.impedimentos.length) partes.push(el("div.r-aviso", { role: "alert" }, [el("strong", { texto: "Não dá para confirmar" }), el("ul", {}, plano.impedimentos.map(function (i) { return el("li", { texto: i }); }))]));
      U.trocar(corpo, partes);
      pintarAvisoDeEscolha();
    }
    var avisoDeEscolha = el("p.t-mini.prog-aviso-escolha", { role: "status" });
    function pintarAvisoDeEscolha() {
      var pend = 0;
      plano.passos.slice(0, ate + 1).forEach(function (p) {
        p.ganhos.forEach(function (g) { if (g.natureza === "escolha" && !P().selecaoCompleta(g.ganho, escolhas[p.id + "|" + g.ref])) pend++; });
      });
      avisoDeEscolha.textContent = pend ? pend + " escolha(s) ficam pendentes se você confirmar agora — nada é escolhido sozinho; resolva depois em Escolhas pendentes." : "";
    }
    pintar();
    UI.modal({
      titulo: titulo, largo: true, classe: "prog-janela", conteudo: corpo,
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: rotuloConfirmar, classe: "r-botao--principal", aoClicar: function (fechar) {
          if (!podeAgir(ctx)) { fechar(); return; }
          if (!plano.passos.length) { fechar(); return; }
          /* o plano da tela, até onde "Confirmar até" cortou */
          var sub = Object.assign({}, plano, { passos: plano.passos.slice(0, ate + 1) });
          var r = P().confirmar(ctx.ficha, sub, opcoes({ escolhas: selecoesFeitas(escolhas) }));
          if (!r.ok && r.repetida) { UI.avisoAtencao(r.mensagem); fechar(); ctx.redesenhar(); return; }
          if (!r.ok && r.mudou) {
            /* nada foi aplicado: a janela mostra a conferência de agora */
            var cortado = plano.passos[ate];
            recado = r.mensagem;
            plano = gerarPlano(selecoesFeitas(escolhas));
            m = P().modeloDe(ctx.ficha);
            ate = plano.passos.length - 1;
            plano.passos.forEach(function (p, i) { if (cortado && p.valor !== undefined && Math.abs(p.valor - cortado.valor) < 0.005) ate = i; });
            pintar();
            return;
          }
          if (!r.ok) { UI.avisoErro(r.mensagem); return; }
          fechar();
          feito(ctx);
          var feito1 = plano.tipo === "compra" ? "Compra registrada." : (r.aquisicoes.length > 1 ? r.aquisicoes.length + " etapas registradas." : "Evolução registrada.");
          var pend = r.pendentes ? " " + r.pendentes + " escolha(s) pendente(s)." : "";
          /* a rolagem de uma etapa deixou a seguinte sem requisito ou sem
             saldo: o que entrou entrou, e a tela diz onde parou e por quê */
          if (r.parou) UI.avisoAtencao(feito1 + " " + r.parou + pend, { duracao: 15000 });
          else UI.avisoOk(feito1 + pend);
        } },
      ],
    });
  }

  function conferirEvolucao(ctx, eixoId, op) {
    var e = P().eixoDe(P().modeloDe(ctx.ficha), eixoId);
    conferir(ctx, function (escolhas) { return P().planejarEvolucao(ctx.ficha, eixoId, Object.assign({}, op, { escolhas: escolhas })); }, "Evoluir " + e.nome, "Confirmar evolução");
  }
  function conferirCompra(ctx, melhoriaId) {
    var mel = P().melhoriaDe(P().modeloDe(ctx.ficha), melhoriaId);
    conferir(ctx, function (escolhas) { return P().planejarCompra(ctx.ficha, melhoriaId, { escolhas: escolhas }); }, "Comprar " + mel.nome, "Confirmar compra");
  }

  /* ---------------- escolher / revisar uma escolha ---------------- */

  function escolher(ctx, aquisicaoId, ref, revisar) {
    var m = P().modeloDe(ctx.ficha);
    var achado = P().ganhoPorRef(m, ref);
    if (!achado || !achado.ganho) { UI.avisoErro("O modelo não tem mais esta escolha."); return; }
    var g = achado.ganho;
    var sel = {};
    var motivo = "";
    var corpo = el("div.pilha", {}, [
      el("p", { texto: P().descreverGanho(ctx.ficha, g) }),
      texto(g.descricao),
      seletorDeEscolha(ctx, g, sel, function () {}),
      revisar ? el("label.r-campo", {}, [el("span.r-rotulo", { texto: "Motivo da revisão (opcional)" }), el("input.r-entrada", { type: "text", maxlength: 200, oninput: function (ev) { motivo = ev.target.value; } })]) : null,
      revisar ? el("p.t-mini", { texto: "Revisar volta o que a escolha anterior aplicou e aplica a nova. O registro anterior fica no histórico." }) : null,
    ]);
    UI.modal({
      titulo: revisar ? "Revisar escolha" : "Escolher", conteudo: corpo, classe: "prog-janela",
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: revisar ? "Revisar" : "Confirmar escolha", classe: "r-botao--principal", aoClicar: function (fechar) {
        if (!P().selecaoCompleta(g, sel)) { UI.avisoErro(g.tipo === "escolha" ? "Escolha exatamente " + g.quantidade + " alternativa(s)." : "Distribua exatamente " + g.pontos + " ponto(s), dentro dos limites."); return; }
        var r = revisar ? P().revisarEscolha(ctx.ficha, aquisicaoId, ref, sel, opcoes({ motivo: motivo })) : P().resolverEscolha(ctx.ficha, aquisicaoId, ref, sel, opcoes());
        if (!r.ok) { UI.avisoErro(r.mensagem); if (r.repetida) { fechar(); ctx.redesenhar(); } return; }
        fechar(); feito(ctx);
        UI.avisoOk(revisar ? "Escolha revisada." : "Escolha registrada.");
        if (r.notas && r.notas.length) UI.avisoAtencao(r.notas.join(" · "));
      } }],
    });
  }

  /* ---------------- desfazer ---------------- */

  function desfazer(ctx, aquisicaoId) {
    var imp = P().impactoDeDesfazer(ctx.ficha, aquisicaoId);
    var aq = P().aquisicoes(ctx.ficha).filter(function (a) { return a.id === aquisicaoId; })[0];
    var motivo = "";
    UI.modal({
      titulo: "Desfazer " + (aq ? aq.nome : "aquisição"), classe: "prog-janela",
      conteudo: el("div.pilha", {}, [
        imp.impedimentos.length ? el("div.r-aviso", { role: "alert" }, imp.impedimentos.map(function (i) { return el("p", { texto: i }); })) : null,
        el("p.t-rotulo", { texto: "O que muda" }),
        el("ul.prog-ganhos-lista", {}, imp.efeitos.length ? imp.efeitos.map(function (e) { return el("li", { class: e.nota ? "prog-nota" : "", texto: e.texto }); }) : [el("li", { texto: "Nenhum número muda (só o registro)." })]),
        imp.avisos.length ? el("div.prog-avisos", {}, imp.avisos.map(function (a) { return el("p.t-mini", { texto: a }); })) : null,
        el("p.t-mini", { texto: "Ajustes à mão e outros ganhos ficam como estão. A aquisição continua no histórico, marcada como desfeita." }),
        el("label.r-campo", {}, [el("span.r-rotulo", { texto: "Motivo (opcional)" }), el("input.r-entrada", { type: "text", maxlength: 200, oninput: function (ev) { motivo = ev.target.value; } })]),
      ]),
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }].concat(imp.ok ? [{ rotulo: "Desfazer", classe: "r-botao--perigo", aoClicar: function (fechar) {
        var r = P().desfazer(ctx.ficha, aquisicaoId, opcoes({ motivo: motivo }));
        if (!r.ok) { UI.avisoErro(r.mensagem); return; }
        fechar(); feito(ctx); UI.avisoOk("Desfeita.");
      } }] : []),
    });
  }

  /* ---------------- lançar e estornar ---------------- */

  function lancar(ctx, c) {
    var valor = "", motivo = "";
    var id = U.uuid();
    UI.modal({
      titulo: "Lançar em " + c.nome, classe: "prog-janela",
      conteudo: el("div.pilha", {}, [
        el("p.t-mini", { texto: "Valor atual: " + P().rotuloDoContador(c, P().valorDoContador(ctx.ficha, c.id)) + ". Use um número negativo para tirar." }),
        el("label.r-campo", {}, [el("span.r-rotulo", { texto: "Valor" }), el("input.r-entrada", { type: "text", inputmode: "decimal", maxlength: 10, oninput: function (ev) { valor = ev.target.value; } })]),
        el("label.r-campo", {}, [el("span.r-rotulo", { texto: "Motivo (opcional)" }), el("input.r-entrada", { type: "text", maxlength: 200, oninput: function (ev) { motivo = ev.target.value; } })]),
      ]),
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Lançar", classe: "r-botao--principal", aoClicar: function (fechar) {
        var r = P().lancar(ctx.ficha, c.id, String(valor).replace(",", "."), motivo, opcoes({ id: id }));
        if (!r.ok && !r.repetida) { UI.avisoErro(r.mensagem); return; }
        fechar(); feito(ctx); UI.avisoOk(c.nome + ": " + P().rotuloDoContador(c, P().valorDoContador(ctx.ficha, c.id)) + ".");
      } }],
    });
  }

  function estornar(ctx, ln, ambiguo) {
    UI.confirmar({ titulo: "Estornar o lançamento?", texto: "Entra um lançamento de " + String(-ln.valor).replace(".", ",") + " com o motivo “Estorno”, ligado a este. O original fica no histórico." +
      (ambiguo ? " Atenção: há um estorno antigo do mesmo valor sem vínculo verificável — se ele já desfez este lançamento, não estorne de novo." : ""), rotuloConfirmar: "Estornar" }).then(function (sim) {
      if (!sim) return;
      var r = P().estornar(ctx.ficha, ln.id, opcoes());
      if (!r.ok) { (r.repetida ? UI.avisoAtencao : UI.avisoErro)(r.mensagem); if (r.repetida) ctx.redesenhar(); return; }
      feito(ctx);
    });
  }

  /* =================================================================
     CONFIGURAÇÃO (modo edição)
     ================================================================= */

  function criarModelo(ctx) {
    var m = P().modeloVazio("Progressão de " + (ctx.ficha.nome || "personagem"));
    m.eixos.push({ id: U.uuid(), nome: "Patamar", sigla: "PAT", inicial: 1, passo: 1, maximo: null, avanco: { manual: true, contadorId: "", limiarInicial: 0, limiarPasso: 0 }, etapas: [], repeticoes: [] });
    E().abrir({ modelo: m, ficha: ctx.ficha, novo: true, titulo: "Novo modelo de progressão", rotuloSalvar: "Criar modelo",
      ajuda: "Os nomes, os passos, os limites e os textos são seus — nada pressupõe níveis de 1 a 20, porcentagens ou treinamento.",
      naFicha: true,
      aoSalvar: function (modelo, rascunho) {
        return mudar(ctx, Object.assign({ aplicar: function (f) { P().iniciar(f, modelo); return { ok: true }; } }, rascunho), "Modelo criado. O personagem começa no estado inicial.");
      } });
  }

  /* Toda troca de modelo passa por aqui: o que as fórmulas da ficha citam
     continua sendo o mesmo eixo ou contador, e o que não puder continuar é
     perguntado antes (js/paginas/ficha-referencias.js). Promete false
     quando nada mudou, para a janela de quem chamou continuar aberta. */
  function mudar(ctx, o, recado) {
    if (!configura(ctx)) return Promise.resolve(false);
    return global.RAMAReferencias.mudarModelo(ctx, o).then(function (r) {
      if (!r) return false;
      if (!r.ok) { (r.repetida || r.mudou ? UI.avisoAtencao : UI.avisoErro)(r.mensagem); if (r.repetida) ctx.redesenhar(); if (o.aoRecusar) o.aoRecusar(r); return !!r.repetida; }
      feito(ctx);
      UI.avisoOk(recado + (r.seguiram ? " " + (r.seguiram === 1 ? "Uma fórmula da ficha acompanhou" : r.seguiram + " fórmulas da ficha acompanharam") + " a mudança." : ""));
      return true;
    });
  }

  function editarModelo(ctx) {
    var atual = P().modeloDe(ctx.ficha), base = U.copiar(ctx.ficha);
    E().abrir({ modelo: atual, ficha: ctx.ficha, naFicha: true, titulo: "Editar modelo · " + atual.nome,
      ajuda: "Mudar o modelo não reaplica nem retira o que já foi aplicado: as aquisições guardam o que deram. Etapas novas ou alteradas valem daqui para a frente.",
      aoSalvar: function (modelo, rascunho) {
        if (!P().modeloDe(ctx.ficha)) { UI.avisoErro("Esta ficha não tem mais um modelo de progressão. Nada foi mudado."); return false; }
        return mudar(ctx, Object.assign({ base: base, aplicar: function (f) {
          var b = f.progressao, antes = b.modelo;
          modelo.id = antes.id;
          if (antes.fonte) modelo.fonte = antes.fonte;
          b.modelo = P().religarModelo(modelo, f).modelo;
          return { ok: true };
        } }, rascunho), "Modelo salvo nesta ficha.");
      } });
  }

  /* ---------------- biblioteca (Homebrew) ---------------- */

  function registroDoModelo(m, id) {
    var def = JSON.parse(JSON.stringify(m));
    delete def.fonte;
    var reg = { tipo: "progressao", nome: m.nome, descricao: m.descricao || "", sistema: "universal", modelo: { sistema: "universal", grupo: "estrutural", subtipo: "progressao", def: def } };
    if (id) reg.id = id; else reg.visibilidade = "privado";
    return reg;
  }

  function salvarNaBiblioteca(ctx) {
    var fonte = P().modeloDe(ctx.ficha).fonte;
    /* `id`: o que se atualiza (sem ele, "Salvar como novo"). `gravacao`: só
       pelo botão do aviso (`retomar`, da resposta). Vai o modelo como está na
       ficha agora. */
    function gravar(id, fechar, gravacao) {
      var g = gravacao || global.RAMAApi.gravacaoDaFicha(ctx.personagemId + "|progressao|" + (id || "novo"));
      var m = P().religarModelo(P().modeloDe(ctx.ficha), ctx.ficha).modelo;
      return global.RAMAApi.salvarHomebrew(registroDoModelo(m, id), g).then(function (r) {
        if (!r.ok) { UI.avisoDeFalha(r, "salvar o modelo", { daFicha: true, nome: m.nome, tentarDeNovo: function () { gravar(id, fechar, r.retomar); } }); return; }
        /* Editado lá depois deste envio: o da ficha é o que foi, e "Procurar
           atualização" mostra o de agora. */
        P().modeloDe(ctx.ficha).fonte = { homebrewId: r.dados.id, rev: r.editada ? r.tentativa : U.inteiro(r.rev, 1), nome: m.nome };
        feito(ctx);
        UI.avisoDeGuardado(r, m.nome, id && r.dados.id === id ? "Modelo atualizado na biblioteca. As outras fichas veem a versão nova em Procurar atualização." : "Modelo salvo na sua biblioteca (Homebrew · Universal). Ele nasce privado.");
        fechar();
      });
    }
    UI.modal({
      titulo: "Salvar na biblioteca", classe: "prog-janela",
      conteudo: el("div.pilha", {}, [
        el("p", { texto: "Vai a definição do modelo — eixos, contadores, etapas, ganhos, melhorias e descrições. O estado deste personagem (patamares, pontos, histórico) fica só aqui." }),
        el("p.t-mini", { texto: "Os alvos vão com o nome (Energia, FOR…): noutra ficha, a prévia mostra a qual campo cada um foi ligado antes de aplicar." }),
      ]),
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }]
        .concat(fonte ? [{ rotulo: "Atualizar “" + (fonte.nome || "modelo") + "”", aoClicar: function (fechar) { return gravar(fonte.homebrewId, fechar); } }] : [])
        .concat([{ rotulo: fonte ? "Salvar como novo" : "Salvar", classe: "r-botao--principal", aoClicar: function (fechar) { return gravar(null, fechar); } }]),
    });
  }

  function lerModeloDaBiblioteca(id) {
    return global.RAMAApi.lerHomebrew(id).then(function (r) {
      if (!r.ok) return r;
      var reg = r.dados || {};
      var def = reg.modelo && reg.modelo.def;
      if (!def) return { ok: false, mensagem: "Este registro não traz um modelo de progressão." };
      var modelo = P().normalizarModelo(def);
      modelo.fonte = { homebrewId: reg.id, rev: U.inteiro(r.rev, 0), nome: reg.nome };
      return { ok: true, modelo: modelo, registro: reg, rev: U.inteiro(r.rev, 0) };
    });
  }

  /* Por que a biblioteca não abriu. Os textos de falta de resposta foram
     escritos para gravações (“o envio se repete”); aqui só se lia. */
  function motivoDaFalha(r) {
    var Api = global.RAMAApi, f = Api.frase(r);
    return Api.semResposta(r) || r.erro === "ocupado" ? f.titulo.toLowerCase() + "." : f.texto;
  }

  function abrirBiblioteca(ctx) {
    var lista = el("div.pilha", {}, [el("p.t-mini", { texto: "Carregando a biblioteca…" })]);
    var janela = UI.modal({ titulo: "Usar modelo da biblioteca", classe: "prog-janela", conteudo: lista, fundoFecha: true, botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }] });
    global.RAMAApi.listarHomebrew({ escopo: "todos", tipos: ["progressao"], resumo: true }).then(function (r) {
      if (!r.ok) {
        console.warn("[R.A.M.A.] lista dos modelos falhou:", r);
        U.trocar(lista, [el("p.r-aviso", { role: "alert", texto: "Não deu para abrir a lista de modelos: " + motivoDaFalha(r) + " Nada mudou na ficha. Para tentar de novo, feche esta janela e abra outra vez." })]);
        return;
      }
      var regs = (r.dados || []).filter(function (x) { return x && x.tipo === "progressao"; });
      if (!regs.length) { U.trocar(lista, [UI.vazio({ titulo: "Nenhum modelo de progressão", texto: "Crie um aqui (Criar modelo) e salve na biblioteca, ou crie no Homebrew · Universal · Modelo de progressão." })]); return; }
      U.trocar(lista, regs.map(function (x) {
        /* A janela só fecha com o modelo lido: se a leitura falhar, a escolha
           continua na frente da pessoa. */
        return el("button.r-botao.r-botao--bloco.prog-biblioteca", { type: "button", onclick: function (ev) {
          UI.recado("");
          UI.ocupar(ev.currentTarget, function () { return lerModeloDaBiblioteca(x.id); }, { rotulo: "Abrindo…" }).then(function (lido) {
            if (lido.ignorado || !janela.janela.isConnected) return;
            if (!lido.ok) { UI.recado(lido.erro ? "“" + x.nome + "” não abriu: " + motivoDaFalha(lido) + " Nada mudou na ficha. Escolha de novo para tentar outra vez." : lido.mensagem); return; }
            janela.fechar();
            var atual = P().modeloDe(ctx.ficha);
            if (atual && atual.fonte && atual.fonte.homebrewId === x.id) { mostrarAtualizacao(ctx, lido); return; }
            adotar(ctx, lido.modelo);
          });
        } }, [el("span.t-secao", { texto: x.nome }), el("span.t-mini", { texto: (x.meu ? "Seu" : "Público") + (x.descricao ? " · " + String(x.descricao).slice(0, 140) : "") })]);
      }));
    });
  }

  /* ---------------- adotar: patamar e ganhos anteriores ---------------- */

  function adotar(ctx, modelo) {
    var patamares = {}, modo = "incorporados";
    var corpo = el("div.pilha.prog-adocao", {});
    var plano = null;
    function pintar() {
      plano = P().planejarAdocao(ctx.ficha, modelo, { patamares: patamares, modo: modo });
      var avancado = plano.passos.length > 0;
      U.trocar(corpo, [
        texto(plano.modelo.descricao),
        plano.substitui ? el("p.r-aviso", { texto: "Esta ficha já tem a progressão “" + P().modeloDe(ctx.ficha).nome + "”." + (plano.arquiva ? " O histórico dela vai para o arquivo (continua consultável)." : "") + " Os valores da ficha ficam como estão." }) : null,
        el("p.t-rotulo", { texto: "Em que patamar o personagem começa?" }),
        el("div.prog-grade", {}, plano.modelo.eixos.map(function (e) {
          var ops = [], v = e.inicial;
          for (var n = 0; v !== null && n < 60; n++, v = P().proximaPosicao(e, v)) ops.push({ valor: v, rotulo: P().rotuloDoValor(e, v) + (P().etapaNa(e, v) && P().etapaNa(e, v).nome ? " — " + P().etapaNa(e, v).nome : "") });
          var atual = patamares[e.id] !== undefined ? patamares[e.id] : e.inicial;
          return el("label.r-campo", {}, [el("span.r-rotulo", { texto: e.nome }), el("select.r-selecao", { onchange: function (ev) { patamares[e.id] = Number(ev.target.value); pintar(); } }, ops.map(function (o) { return el("option", { value: String(o.valor), texto: o.rotulo, selected: Math.abs(o.valor - atual) < 0.005 }); }))]);
        })),
        avancado ? el("fieldset.prog-escolher", {}, [el("legend", { texto: "Os ganhos das etapas anteriores…" }),
          el("label.prog-alternativa-opcao", {}, [el("input", { type: "radio", name: "prog-modo", checked: modo === "incorporados", onchange: function () { modo = "incorporados"; pintar(); } }), el("span", { texto: "já estão na ficha — só registrar (nenhum número muda)" })]),
          el("label.prog-alternativa-opcao", {}, [el("input", { type: "radio", name: "prog-modo", checked: modo === "aplicar", onchange: function () { modo = "aplicar"; pintar(); } }), el("span", { texto: "devem ser aplicados agora (escolhas ficam pendentes; sem custo)" })]),
        ]) : el("p.t-mini", { texto: "Começa no estado inicial: nenhuma etapa registrada, contadores no valor inicial." }),
        plano.religados.length ? el("details.prog-descricao", { open: true }, [el("summary.t-mini", { texto: plano.religados.length + " alvo(s) ligados pelo nome nesta ficha" }),
          el("ul.prog-ganhos-lista", {}, plano.religados.map(function (r) { return el("li.t-mini", { texto: r.onde + ": “" + r.chave + "” → " + r.para }); }))]) : null,
        plano.faltando.length ? el("div.r-aviso", {}, [el("strong", { texto: plano.faltando.length + " alvo(s) não existem nesta ficha" }),
          el("ul", {}, plano.faltando.slice(0, 12).map(function (f) { return el("li", { texto: f.onde + ": “" + f.chave + "”" }); })),
          el("p.t-mini", { texto: "Nada é redirecionado sozinho. Crie o campo na ficha ou ajuste o modelo depois; enquanto isso, o ganho fica impedido." })]) : null,
        avancado ? el("details.prog-descricao", { open: true }, [el("summary.t-mini", { texto: "Prévia: " + plano.passos.length + " etapa(s) " + (modo === "aplicar" ? "aplicadas agora" : "registradas como incorporadas") }),
          el("ol.prog-lista", {}, plano.passos.map(function (p) { return el("li", {}, [el("strong", { texto: p.nome }), modo === "aplicar" ? listaDeGanhos(p.ganhos) : el("span.t-mini", { texto: " — " + (p.ganhos.length ? p.ganhos.length + " ganho(s), já na ficha" : "sem ganhos") })]); }))]) : null,
        plano.impedimentos.length ? el("div.r-aviso", { role: "alert" }, [el("strong", { texto: "Não dá para aplicar assim" }), el("ul", {}, plano.impedimentos.slice(0, 10).map(function (i) { return el("li", { texto: i }); }))]) : null,
      ]);
    }
    pintar();
    UI.modal({ titulo: "Aplicar “" + modelo.nome + "”", largo: true, classe: "prog-janela", conteudo: corpo, botoes: [
      { rotulo: "Cancelar", classe: "r-botao--fantasma" },
      { rotulo: "Aplicar modelo", classe: "r-botao--principal", aoClicar: function (fechar) {
        if (!configura(ctx)) { fechar(); return null; }
        /* a prévia que está na tela, não uma nova: reenviar não aplica de novo */
        var visto = plano;
        return mudar(ctx, { exclusivo: true, sugerir: true, rotuloCancelar: "Voltar à prévia", aplicar: function (f) { return P().adotar(f, visto, opcoes()); },
          aoRecusar: function (r) { if (r.mudou) pintar(); } }, "Modelo aplicado.").then(function (sim) { if (sim) fechar(); });
      } },
    ] });
  }

  /* ---------------- atualização de um modelo reutilizado ---------------- */

  function procurarAtualizacao(ctx) {
    var fonte = P().modeloDe(ctx.ficha).fonte;
    if (!fonte) return;
    lerModeloDaBiblioteca(fonte.homebrewId).then(function (lido) {
      if (!lido.ok) { if (lido.erro) UI.avisoDeFalha(lido, "procurar a atualização"); else UI.avisoErro(lido.mensagem); return; }
      if (lido.rev <= (fonte.rev || 0)) { UI.avisoOk("Esta ficha já usa a versão mais recente de “" + (fonte.nome || lido.registro.nome) + "”."); return; }
      mostrarAtualizacao(ctx, lido);
    });
  }

  function mostrarAtualizacao(ctx, lido) {
    var imp = P().impactoDeAtualizacao(ctx.ficha, lido.modelo);
    var erros = imp.problemas.filter(function (p) { return p.nivel === "erro"; });
    UI.modal({
      titulo: "Atualizar para a versão " + lido.rev + " de “" + lido.registro.nome + "”", largo: true, classe: "prog-janela",
      conteudo: el("div.pilha", {}, [
        el("p.t-mini", { texto: "Atualizar troca a definição. O que já foi aplicado nesta ficha fica como está — nada é reaplicado nem retirado." }),
        el("p.t-rotulo", { texto: "O que mudou" }),
        el("ul.prog-ganhos-lista", {}, imp.mudancas.length ? imp.mudancas.map(function (x) { return el("li", { texto: x.texto }); }) : [el("li", { texto: "Nada de estrutura (talvez só textos de exibição)." })]),
        imp.avisos.length ? el("div.prog-avisos", {}, [el("p.t-rotulo", { texto: "Nesta ficha" })].concat(imp.avisos.map(function (a) { return el("p.t-mini", { texto: a }); }))) : null,
        imp.liberadas.length ? el("p.t-mini", { texto: imp.liberadas.join(" · ") }) : null,
        imp.faltando.length ? el("p.r-aviso", { texto: imp.faltando.length + " alvo(s) do modelo novo não existem nesta ficha: " + imp.faltando.slice(0, 6).map(function (f) { return "“" + f.chave + "”"; }).join(", ") + "." }) : null,
        erros.length ? el("div.r-aviso", { role: "alert" }, [el("strong", { texto: "O modelo novo tem problemas" }), el("ul", {}, erros.slice(0, 8).map(function (p) { return el("li", { texto: p.onde + ": " + p.mensagem }); }))]) : null,
      ]),
      botoes: [{ rotulo: "Manter a versão atual", classe: "r-botao--fantasma" }].concat(imp.ok && configura(ctx) ? [{ rotulo: "Aplicar atualização", classe: "r-botao--principal", aoClicar: function (fechar) {
        return mudar(ctx, { exclusivo: true, rotuloCancelar: "Manter a versão atual", aplicar: function (f) {
          var r = P().atualizarModelo(f, imp);
          if (r.ok) P().modeloDe(f).fonte = { homebrewId: lido.registro.id, rev: lido.rev, nome: lido.registro.nome };
          return r;
        } }, "Modelo atualizado.").then(function (sim) { if (sim) fechar(); });
      } }] : []),
    });
  }

  /* A mescla entre abas recusou uma aquisição desta aba (saldo, requisito
     ou a oferta mudou noutro aparelho): o aviso traz a ação de conferir
     a oferta de agora. Nada é confirmado sozinho. */
  function avisarRecusas(ctx, m) {
    var r = (m.reconferir || [])[0];
    var mod = P() && ctx.ficha ? P().modeloDe(ctx.ficha) : null;
    var pode = r && mod && podeAgir(ctx) && (r.tipo === "compra" ? !!P().melhoriaDe(mod, r.melhoriaId) : !!P().eixoDe(mod, r.eixoId));
    UI.avisoAtencao(m.avisos.join(" "), pode ? { duracao: 20000, acao: { rotulo: "Conferir de novo", aoClicar: function () {
      if (r.tipo === "compra") conferirCompra(ctx, r.melhoriaId); else conferirEvolucao(ctx, r.eixoId, {});
    } } } : { duracao: 15000 });
  }

  global.RAMASecaoProgressao = { aba: aba, criarModelo: criarModelo, abrirBiblioteca: abrirBiblioteca, avisarRecusas: avisarRecusas };
})(window);
