/* =====================================================================
   R.A.M.A. — ficha de Ordem · Personagens de Idade Variada
   =====================================================================
   A tela da regra (as contas estão em js/ordem/idade.js):

     corpoDaRegra(ctx, o, r)  o cartão da regra na aba Regras: idade,
                              faixa, escopo, bônus inicial, traços,
                              desvantagens, avisos — e a idade editável
                              mesmo com a regra desligada (informativa)
     abrirDecisao(op, vaga)   a janela das vagas "i.desvantagens" e
                              "i.beneficiosOrigem" (ordem-escolhas.js
                              chama, na ficha e na criação)
     painel(ctx, o)           as ações assistidas na aba Geral, só
                              quando há desvantagem que precisa delas
     acoesNoTeste / notas…    Gota, Pulmão Ruim, Tosse e Rabugento no
                              resultado de um teste; Pequeno no ataque

   Nada aqui tira PV, rola dado ou aplica condição sem um clique, e cada
   botão de dano vale UMA vez por resultado.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  function ID() { return global.RAMAOrdemIdade; }
  function R() { return global.RAMAOrdemRegras; }
  function C() { return global.RAMAOrdemCatalogo; }
  function CD() { return global.RAMAOrdemCondicoes || null; }
  function EF() { return global.RAMAOrdemEfeitos || null; }
  function D() { return global.RAMADados; }

  function ordemDe(ctx) { return ctx.ficha.ordem; }
  function calc(ctx) { return R().calcular(ordemDe(ctx), ctx.ficha.inventario); }
  function pode(ctx) { return !ctx.podeEditar || !!ctx.podeEditar(); }

  function aoMudar(ctx) {
    var o = ordemDe(ctx);
    if (R().aparar && R().maximosDosRecursos) R().aparar(o, R().maximosDosRecursos(o));
    ctx.alterou();
    if (ctx.atualizar) { ctx.atualizar(); if (ctx.atualizarTitulo) ctx.atualizarTitulo(); }
    else ctx.redesenhar();
  }

  var ROTULO_AUTOMACAO = { calculo: "entra na conta", parcial: "parte na conta", assistido: "ação assistida", aviso: "lembrete", informacao: "anotação" };
  var CLASSE_AUTOMACAO = { calculo: "etiqueta--calculo", parcial: "etiqueta--parcial" };
  function etiqueta(automacao) {
    return el("span.etiqueta" + (CLASSE_AUTOMACAO[automacao] ? "." + CLASSE_AUTOMACAO[automacao] : ""), { texto: ROTULO_AUTOMACAO[automacao] || "anotação" });
  }

  /* =================================================================
     O CARTÃO DA REGRA
     ================================================================= */

  function corpoDaRegra(ctx, o, r) {
    if (!r || r.chave !== "idadeVariada" || !ID()) return null;
    var X = ID();
    var d = o.idade || {};
    var fa = X.faixaAtual(o), fc = X.faixaDaCriacao(o), esc = X.escopo(o), ligada = X.ligada(o);
    var partes = [];

    var campo = UI.campo({
      rotulo: "Idade (anos)", tipo: "numero", limite: 3,
      valor: d.anos === undefined || d.anos === null ? "" : String(d.anos),
      desabilitado: !pode(ctx),
      ajuda: "Opcional enquanto informativa. Com a regra ligada, a faixa decide os efeitos (9 anos ou mais).",
      aoMudar: function (v) { mudarIdade(ctx, o, v); },
    });
    partes.push(el("div.editar-grade", {}, [campo]));

    var dl = [];
    function linha(rot, txt) { dl.push(el("dt", { texto: rot })); dl.push(el("dd", { texto: txt })); }
    linha("Faixa", fa ? fa.nome + " (" + fa.de + (fa.ate < 150 ? "–" + fa.ate : "+") + " anos)" : (d.anos !== undefined && d.anos !== null ? "abaixo das faixas publicadas (9 anos)" : "—"));
    linha("Situação", !ligada ? "Informativa: a regra está desligada." : (!esc.mecanico ? esc.motivo : (fa ? "Valendo na ficha." : "Informe a idade para valer.")));
    if (fc) linha("Faixa da criação", fc.nome + (d.registradaNaFicha ? " (registrada na ficha)" : ""));
    var bonus = X.resumoDoBonus(o);
    if (bonus && X.ativaNaCriacao(o)) linha(bonus.modo === "nivel" ? "Nível inicial" : "NEX inicial", bonus.texto);
    else if (d.bonusInicial && d.bonusInicial.delta && !X.ativaNaCriacao(o)) linha("Bônus inicial", "Guardado, sem efeito agora.");
    partes.push(el("dl.r-dados", {}, dl));

    if (fa) {
      partes.push(el("h4.t-rotulo", { texto: "Traços de " + fa.nome }));
      partes.push(el("ul.bib-lista-textos", {}, fa.tracos.map(function (t) {
        return el("li.t-mini", {}, [el("strong", { texto: t.nome + ": " }), el("span", { texto: t.texto + " " }), etiqueta(t.automacao)]);
      })));
    }

    /* O Peso da Idade */
    var n = X.desvantagensCombinadas(o);
    var escolhidas = d.desvantagens || [];
    if (n || escolhidas.length) {
      partes.push(el("h4.t-rotulo", { texto: "O Peso da Idade (" + Math.min(escolhidas.length, n) + " de " + n + ")" }));
      if (escolhidas.length) {
        var valendo = X.desvantagensValendo(o);
        partes.push(el("ul.bib-lista-textos", {}, escolhidas.map(function (k) {
          var dv = X.desvantagem(k);
          var vale = valendo.indexOf(k) >= 0;
          return el("li.t-mini", {}, [el("strong", { texto: dv.nome + ": " }), el("span", { texto: dv.texto + " " }), etiqueta(dv.automacao),
            vale ? null : el("span.etiqueta", { texto: "guardada, sem efeito" })]);
        })));
      }
      if (pode(ctx) && n && ligada && esc.mecanico) partes.push(el("button.r-botao.r-botao--mini", { type: "button", texto: escolhidas.length ? "Trocar desvantagens…" : "Escolher desvantagens…",
        onclick: function () { abrirDecisao({ ordem: o, aoConfirmar: function () { aoMudar(ctx); UI.avisoOk("Desvantagens de idade registradas."); } }, vagaDe(o, "i.desvantagens")); } }));
    }

    /* Benefícios de origem (Criança e Adolescente) */
    if (X.limiteDeBeneficios(o)) {
      var b = d.beneficiosOrigem;
      var be = b ? (b.pericias || []).map(nomeDaPericia).concat(b.poder ? ["o poder da origem"] : []) : [];
      partes.push(el("p.t-mini", {}, [el("strong", { texto: "Benefícios da origem: " }), el("span", { texto: b ? (be.join(", ") || "nenhum") + "." : "a escolher (o poder da origem fica suspenso até lá)." })]));
      if (pode(ctx)) partes.push(el("button.r-botao.r-botao--mini", { type: "button", texto: "Benefícios da origem…",
        onclick: function () { abrirDecisao({ ordem: o, aoConfirmar: function () { aoMudar(ctx); UI.avisoOk("Benefícios da origem registrados."); } }, vagaDe(o, "i.beneficiosOrigem")); } }));
    }

    var av = X.avisos(o);
    if (av.length) partes.push(el("div.pilha--curta", { class: "pilha", role: "status" }, av.map(function (a) { return el("p.t-mini.t-aviso", { texto: a }); })));
    if ((d.historico || []).length) {
      partes.push(el("p.t-mini", { texto: "Envelheceu em jogo: " + d.historico.map(function (h) { return (X.faixa(h.de) || { nome: "?" }).nome + " → " + X.faixa(h.para).nome + " (" + (h.anos || "?") + " anos, degrau " + h.degrau + ")"; }).join("; ") + "." }));
    }
    partes.push(el("p.t-mini", { texto: "Mudar a idade de uma ficha pronta pergunta se foi envelhecimento em jogo (só desvantagens novas) ou correção da criação (os bônus iniciais acompanham, uma vez). Atributos nunca são redistribuídos sozinhos." }));
    return el("div.pilha--curta.ordem-idade", { class: "pilha" }, partes);
  }

  function nomeDaPericia(k) { var p = C().pericia(k); return p ? p.nome : k; }

  /* A vaga da progressão (para a janela), ou uma sintética. */
  function vagaDe(o, id) {
    var E = global.RAMAOrdemProgressao;
    var v = E ? E.vagas(o).filter(function (x) { return x.id === id; })[0] : null;
    return v || { id: id, tipo: "idade", idade: id === "i.desvantagens" ? "desvantagens" : "beneficiosOrigem", rotulo: id === "i.desvantagens" ? "O Peso da Idade" : "Benefícios da origem", rotuloEtapa: "Idade" };
  }

  /* Mudar a idade. Sem faixa da criação registrada (ou sem mudar de
     faixa), só a idade muda. Mudando de faixa numa ficha registrada, a
     pessoa diz o que aconteceu. */
  function mudarIdade(ctx, o, valor) {
    var X = ID();
    var novo = X.anosValidos(valor);
    if (!o.idade || typeof o.idade !== "object") o.idade = {};
    var d = o.idade;
    var de = X.faixaDe(d.anos), para = X.faixaDe(novo);
    if (!d.faixaCriacao || (de && para && de.chave === para.chave) || (!de && !para)) {
      if (novo === null) delete d.anos; else d.anos = novo;
      if (!Object.keys(d).length) delete o.idade;
      aoMudar(ctx);
      return;
    }
    var simEnv = JSON.parse(JSON.stringify(o)); X.envelhecer(simEnv, novo);
    var simCor = JSON.parse(JSON.stringify(o)); var sc = X.corrigirCriacao(simCor, novo);
    var nEnv = X.quantasDesvantagens(simEnv);
    var m = UI.modal({
      titulo: "A idade mudou de faixa: " + (de ? de.nome : "—") + " → " + (para ? para.nome : "sem faixa"),
      conteudo: [
        el("p", { texto: "O que aconteceu com o personagem?" }),
        el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini", {}, [el("strong", { texto: "Envelheceu durante o jogo: " }), el("span", { texto: "só a idade muda" + (nEnv > X.quantasDesvantagens(o) ? ", e " + (nEnv - X.quantasDesvantagens(o)) + " desvantagem nova fica pendente" : "") + ". Nenhum bônus inicial é refeito; a Decrepitude, se vier, vale para os aumentos recebidos daqui em diante." })]),
          el("p.t-mini", {}, [el("strong", { texto: "Corrigir a idade da criação: " }), el("span", { texto: "a faixa da criação passa a ser " + (para ? para.nome : "nenhuma") + ". " + (sc && sc.texto ? sc.texto + " " : "") + "Benefícios de origem e Vivência acompanham (como pendências). Os atributos não são redistribuídos: a ficha avisa o que ficar fora dos limites." })]),
        ]),
      ],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma", aoClicar: function (f) { f(); ctx.redesenhar(); } },
        { rotulo: "Corrigir a criação", aoClicar: function (f) {
          var r = X.corrigirCriacao(o, novo);
          f(); aoMudar(ctx);
          UI.aviso("Idade da criação corrigida" + (r && r.texto ? ". " + r.texto : "."), { duracao: 9000 });
        } },
        { rotulo: "Envelheceu em jogo", classe: "r-botao--principal", aoClicar: function (f) {
          X.envelhecer(o, novo);
          f(); aoMudar(ctx);
          UI.aviso("Envelheceu: " + (para ? para.nome : "") + ". Nenhum bônus inicial foi refeito.", { duracao: 7000 });
        } },
      ],
    });
    return m;
  }

  /* =================================================================
     A JANELA DAS DECISÕES DE IDADE
     ================================================================= */

  function abrirDecisao(op, vaga) {
    var X = ID();
    var o = op.ordem;
    var feito = op.aoConfirmar || op.aoRegistrar || function () {};
    if (!X || !vaga) return null;
    if (vaga.idade === "desvantagens") return janelaDesvantagens(o, vaga, feito);
    if (vaga.idade === "beneficiosOrigem") return janelaBeneficios(o, vaga, feito);
    return null;
  }

  function janelaDesvantagens(o, vaga, feito) {
    var X = ID();
    var n = X.quantasDesvantagens(o);
    var sel = ((o.idade && o.idade.desvantagens) || []).slice();
    var aceita = X.desvantagensCombinadas(o) !== n;
    var corpo = el("div.pilha", {});
    var status = el("p.t-mini", { "aria-live": "polite" });
    function pintar() {
      status.textContent = sel.length + " de " + n + " escolhida(s).";
      U.trocar(corpo, [
        el("p", { texto: vaga.explicacao || ("Escolha " + n + " desvantagem(ns) de idade, distintas.") }),
        el("div.criacao-lista.ordem-idade-desvantagens", { role: "group", "aria-label": "Desvantagens de idade" }, X.DESVANTAGENS.map(function (dv) {
          var marcada = sel.indexOf(dv.chave) >= 0;
          return el("button.criacao-opcao", {
            type: "button", "aria-pressed": String(marcada), class: marcada ? "criacao-opcao--escolhida" : "",
            onclick: function () {
              if (marcada) sel.splice(sel.indexOf(dv.chave), 1); else sel.push(dv.chave);
              pintar();
            },
          }, [el("span.criacao-opcao__nome", { texto: dv.nome }), el("span.criacao-opcao__texto", { texto: dv.texto }), etiqueta(dv.automacao)]);
        })),
        sel.length === n ? null : marcaDaMesa("Pelas regras são " + n + ". Valer com " + sel.length + ", como exceção da mesa.", aceita, function (v) { aceita = v; }),
        el("p.criacao-fonte", { texto: "Ordem Paranormal RPG, p. 173-174" }),
      ]);
    }
    pintar();
    return UI.modal({
      titulo: vaga.rotulo + " — " + (vaga.rotuloEtapa || "Idade"), largo: true,
      conteudo: [corpo, status],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Confirmar", classe: "r-botao--principal", aoClicar: function (f) {
          if (sel.length > n && !aceita) { status.textContent = "São " + n + " pelas regras: desmarque " + (sel.length - n) + " ou marque a exceção da mesa."; return; }
          X.definirDesvantagens(o, sel, aceita);
          f(); feito();
        } },
      ],
    });
  }

  function janelaBeneficios(o, vaga, feito) {
    var X = ID();
    var org = C().origem(o.origem);
    if (!org) { UI.avisoErro("Escolha a origem antes."); return null; }
    var limite = X.limiteDeBeneficios(o);
    var disp = X.periciasDaOrigem(o);
    var atual = (o.idade && o.idade.beneficiosOrigem) || { pericias: [], poder: false };
    var sel = { pericias: (atual.pericias || []).slice(), poder: !!atual.poder };
    var aceita = !!((o.idade && o.idade.mesa) || {}).beneficios;
    var corpo = el("div.pilha", {});
    var status = el("p.t-mini", { "aria-live": "polite" });
    function pintar() {
      var c = X.conferirBeneficios(limite, disp, sel);
      status.textContent = c.ok ? "Pronto." : c.motivo;
      U.trocar(corpo, [
        el("p", { texto: vaga.explicacao || "" }),
        seletorDeBeneficios(org, disp, limite, sel, pintar),
        c.ok ? null : marcaDaMesa("Valer assim, como exceção da mesa.", aceita, function (v) { aceita = v; }),
        el("p.t-mini", { texto: "A perícia da origem que ficar de fora conta como destreinada enquanto a regra valer (nada é apagado: desligar devolve). Se a classe também a treinava, ajuste à mão." }),
      ]);
    }
    pintar();
    return UI.modal({
      titulo: vaga.rotulo, largo: true, conteudo: [corpo, status],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Confirmar", classe: "r-botao--principal", aoClicar: function (f) {
          var c = X.conferirBeneficios(limite, disp, sel);
          if (!c.ok && !aceita) { status.textContent = c.motivo + " Ou marque a exceção da mesa."; return; }
          X.definirBeneficiosOrigem(o, sel, aceita);
          f(); feito();
        } },
      ],
    });
  }

  function marcaDaMesa(texto, marcada, aoMudarMarca) {
    return el("label.r-marca", {}, [
      el("input", { type: "checkbox", checked: marcada, onchange: function (ev) { aoMudarMarca(ev.target.checked); } }),
      el("span", { texto: texto }),
    ]);
  }

  /* Os botões de benefício (a criação usa o mesmo). `sel` é mudado aqui.
     Passar do limite é exceção: quem usa avisa e pede a confirmação. */
  function seletorDeBeneficios(org, disp, limite, sel, aoMudarSel) {
    var itens = disp.map(function (k) { return { tipo: "pericia", chave: k, nome: C().nomeComEspecialidade ? C().nomeComEspecialidade(org, k) : nomeDaPericia(k), texto: "Perícia treinada da origem" }; })
      .concat([{ tipo: "poder", chave: "poder", nome: org.poder, texto: "Poder da origem: " + (org.resumo || "") }]);
    var usados = sel.pericias.filter(function (k) { return disp.indexOf(k) >= 0; }).length + (sel.poder ? 1 : 0);
    return el("div.criacao-lista", { role: "group", "aria-label": "Benefícios da origem (" + usados + " de " + limite + ")" }, itens.map(function (it) {
      var marcado = it.tipo === "poder" ? sel.poder : sel.pericias.indexOf(it.chave) >= 0;
      return el("button.criacao-opcao", {
        type: "button", "aria-pressed": String(marcado), class: marcado ? "criacao-opcao--escolhida" : "",
        onclick: function () {
          if (it.tipo === "poder") sel.poder = !sel.poder;
          else if (marcado) sel.pericias.splice(sel.pericias.indexOf(it.chave), 1);
          else sel.pericias.push(it.chave);
          aoMudarSel();
        },
      }, [el("span.criacao-opcao__nome", { texto: it.nome }), el("span.criacao-opcao__texto", { texto: it.texto })]);
    }));
  }

  /* =================================================================
     AÇÕES ASSISTIDAS
     ================================================================= */

  function danoEmMim(ctx, valor, origem) {
    var o = ordemDe(ctx);
    var c = calc(ctx);
    if (!CD()) return null;
    var r = CD().aplicarAcao("pv", "dano", { cond: o.condicoes, temporarios: o.temporarios, atual: c.atual.pv, maximo: c.pv.total, valor: Math.max(1, valor) });
    if (!r || !r.ok) { UI.avisoAtencao((r && r.motivo) || "Não deu para aplicar o dano."); return null; }
    if (!o.recursos) o.recursos = { pv: null, pe: null, san: null, pd: null };
    var antes = c.atual.pv;
    o.recursos.pv = r.valor;
    aoMudar(ctx);
    if (r.mensagens && r.mensagens.length) UI.avisoAtencao(r.mensagens.join(" "), { duracao: 9000 });
    return { antes: antes, depois: r.valor, origem: origem };
  }

  /* Um botão de dano 1d6 que vale uma vez. */
  function acaoDeDano(ctx, x) {
    var usado = false;
    return {
      rotulo: x.nome + ": sofrer 1d6 de dano",
      aoClicar: function (cartao, botao) {
        if (usado) return;
        var rol = D().rolar("1d6");
        if (!rol || !rol.ok) return;
        usado = true;
        if (botao) botao.disabled = true;
        var res = danoEmMim(ctx, rol.principal, x.nome);
        if (!res) return;
        global.RAMARolagens.mostrar({ tipo: "dano", nome: x.nome, expressao: rol.expressao, rolagens: rol.rolagens, natural: rol.principal, total: rol.principal, parcelas: [] },
          { nome: x.nome + " · dano", notas: [x.texto, "PV " + res.antes + " → " + res.depois + "."] });
      },
    };
  }

  /* Tosse num teste de perícia baseada em Presença (interpretação): rola
     1d6; 1 = –5 naquele teste. Uma vez por resultado. */
  function acaoDeTosse(ctx, nome, r) {
    var usado = false;
    return {
      rotulo: "Tosse (interpretação): rolar 1d6",
      aoClicar: function (cartao, botao) {
        if (usado) return;
        var rol = D().rolar("1d6");
        if (!rol || !rol.ok) return;
        usado = true;
        if (botao) botao.disabled = true;
        if (rol.principal === 1) {
          global.RAMARolagens.mostrar(Object.assign({}, r, { total: r.total - 5, parcelas: (r.parcelas || []).concat([{ rotulo: "Tosse", valor: -5 }]) }),
            { nome: nome + " · com Tosse", notas: ["Tosse: 1 no d6 — –5 neste teste (Ordem Paranormal RPG, p. 174)."] });
        } else {
          UI.aviso("Tosse: " + rol.principal + " no d6 — o teste fica como está.");
        }
      },
    };
  }

  /* No resultado de um teste de perícia (o atributo é o que a perícia
     usou de fato). */
  function acoesNoTeste(ctx, o, p, r, atributo) {
    var X = ID();
    if (!X || !X.ativa(o)) return [];
    var l = X.danosNoTeste(o, atributo).map(function (x) { return acaoDeDano(ctx, x); });
    if (atributo === "pre" && X.temDesvantagem(o, "tosse")) l.push(acaoDeTosse(ctx, p.nome, r));
    return l;
  }
  function notasDoTeste(ctx, o, p, atributo) {
    var X = ID();
    if (!X || !X.ativa(o)) return [];
    var n = [];
    if (X.temDesvantagem(o, "teimoso")) n.push("Teimoso: não fornece nem recebe bônus por ajuda.");
    if (p && p.chave === "fortitude" && X.temDesvantagem(o, "pulmaoRuim")) n.push("Pulmão Ruim: prendendo a respiração, testa Fortitude desde a primeira rodada.");
    return n;
  }

  /* No teste de um atributo puro: Rabugento (Presença) entra no total. */
  function ajusteDoAtributo(o, atributo) {
    var X = ID();
    return X && X.ativa(o) ? X.modificadorDoAtributoPuro(o, atributo) : null;
  }
  function acoesNoAtributo(ctx, o, atributo, r, nome) {
    var X = ID();
    if (!X || !X.ativa(o)) return [];
    var l = X.danosNoTeste(o, atributo).map(function (x) { return acaoDeDano(ctx, x); });
    if (atributo === "pre" && X.temDesvantagem(o, "tosse")) l.push(acaoDeTosse(ctx, nome, r));
    return l;
  }

  /* No ataque: o tamanho Pequeno (mãos), a penalidade só de manobra e o
     dano de Gota/Pulmão Ruim pelo atributo do ataque. */
  function notasDoAtaque(ctx, arma, ef) {
    var X = ID();
    var o = ordemDe(ctx);
    if (!X || !X.ativa(o)) return [];
    var n = [];
    var I = global.RAMAOrdemInventario;
    var emp = ((I ? I.dadosDoItem(arma) : arma.ordem || {}).arma || {}).empunhadura;
    var rest = X.restricaoDeArma(o, emp);
    if (rest) n.push(rest.texto);
    var man = X.penalidadesDeManobra(o);
    if (man.length) n.push("Manobras de combate: " + man.map(function (m) { return m.fonte + " " + m.valor; }).join(", ") + " (só em manobras, não neste ataque comum).");
    if (X.temDesvantagem(o, "devagarJovem")) n.push("“Devagar, Jovem!”: não pode fazer investidas.");
    return n;
  }
  function acoesNoAtaque(ctx, arma, ef) {
    var X = ID();
    var o = ordemDe(ctx);
    if (!X || !X.ativa(o) || !ef) return [];
    return X.danosNoTeste(o, ef.atributoDoTeste).map(function (x) { return acaoDeDano(ctx, x); });
  }

  /* No cartão de uma arma do inventário. */
  function linhasDoItem(ctx, item) {
    var X = ID();
    var o = ordemDe(ctx);
    if (!X || !X.ativa(o) || !item || item.tipo !== "arma") return [];
    var I = global.RAMAOrdemInventario;
    var emp = ((I ? I.dadosDoItem(item) : item.ordem || {}).arma || {}).empunhadura;
    var rest = X.restricaoDeArma(o, emp);
    return rest ? [["Tamanho", rest.texto, { tom: rest.ok ? "condicao" : "restricao", aplicacao: "manual", curto: rest.ok ? "" : "Não pode ser empunhada" }]] : [];
  }

  /* As ações assistidas, na aba Geral, quando alguma desvantagem pede. */
  function painel(ctx, o) {
    var X = ID();
    if (!X || !X.ativa(o)) return null;
    var dv = X.desvantagensValendo(o);
    var fa = X.faixaAtual(o);
    var itens = [];
    if (dv.indexOf("tosse") >= 0) {
      itens.push(el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Tosse: rolar 1d6 (início da rodada)", onclick: function () {
          var rol = D().rolar("1d6");
          if (!rol || !rol.ok) return;
          global.RAMARolagens.mostrar({ tipo: "teste", nome: "Tosse", expressao: rol.expressao, rolagens: rol.rolagens, natural: rol.principal, total: rol.principal, parcelas: [] },
            { nome: "Tosse · início da rodada", notas: [rol.principal === 1 ? "1: perde o turno (cenas de ação e investigação)." : "Sem efeito nesta rodada."] });
        } }),
      ]));
    }
    if (dv.indexOf("gota") >= 0) {
      itens.push(el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Usei a esquiva: Gota (1d6 de dano)", onclick: function (ev) {
          var b = ev.currentTarget; if (b.disabled) return; b.disabled = true;
          var rol = D().rolar("1d6"); if (!rol || !rol.ok) { b.disabled = false; return; }
          var res = danoEmMim(ctx, rol.principal, "Gota");
          if (res) UI.aviso("Gota (esquiva): " + rol.principal + " de dano — PV " + res.antes + " → " + res.depois + ".");
        } }),
        el("span.t-mini", { texto: "Consultar a Esquiva não causa dano: só usar a reação." }),
      ]));
    }
    if (dv.indexOf("pulmaoRuim") >= 0) {
      itens.push(el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Fiz uma investida: Fatigado até o fim da cena", onclick: function () { fatigarPorInvestida(ctx); } }),
      ]));
    }
    var lembretes = [];
    if (dv.indexOf("distraido") >= 0) lembretes.push("Distraído: surpreendido na primeira rodada das cenas de ação; perde o primeiro turno nas de investigação.");
    if (dv.indexOf("sonoRuim") >= 0) lembretes.push("Sono Ruim: o descanso conta como uma categoria pior; se já seria ruim, não recupera PV nem PE.");
    if (dv.indexOf("teimoso") >= 0) lembretes.push("Teimoso: não fornece nem recebe bônus por ajuda.");
    if (dv.indexOf("devagarJovem") >= 0) lembretes.push("“Devagar, Jovem!”: não pode fazer investidas.");
    var man = X.penalidadesDeManobra(o);
    if (man.length) lembretes.push("Manobras de combate: " + man.map(function (m) { return m.fonte + " " + m.valor; }).join(", ") + ".");
    var pq = X.tamanhoPequeno(o);
    if (pq) lembretes.push(pq.fonte + ": tamanho Pequeno — armas leves com uma mão, de uma mão com duas, de duas mãos não.");
    if (!itens.length && !lembretes.length) return null;
    return UI.painel("Idade · " + fa.nome, el("div.pilha--curta", { class: "pilha" }, itens.concat(lembretes.map(function (t) { return el("p.t-mini", { texto: t }); }))));
  }

  function fatigarPorInvestida(ctx) {
    var o = ordemDe(ctx);
    if (!EF()) return;
    var inst = EF().criarInstancia({ modelo: "cond:fatigado", origem: { tipo: "habilidade", nome: "Pulmão Ruim (idade)" }, alvoNome: ctx.ficha.nome,
      cena: (o.condicoes && o.condicoes.cena && o.condicoes.cena.id) || "inicial", duracao: { tipo: "cena" } });
    var av = EF().avaliarAplicacao(o.condicoes, inst);
    /* Já fatigado por isso: renova (não empilha). */
    var r = EF().aplicar(o.condicoes, inst, av.ok && av.conflito ? "renovar" : "nova");
    if (!r.ok) { UI.avisoAtencao(r.motivo); return; }
    aoMudar(ctx);
    UI.aviso("Pulmão Ruim: Fatigado até o fim da cena.");
  }

  global.RAMAFichaIdade = {
    corpoDaRegra: corpoDaRegra, abrirDecisao: abrirDecisao, seletorDeBeneficios: seletorDeBeneficios,
    acoesNoTeste: acoesNoTeste, notasDoTeste: notasDoTeste, ajusteDoAtributo: ajusteDoAtributo, acoesNoAtributo: acoesNoAtributo,
    notasDoAtaque: notasDoAtaque, acoesNoAtaque: acoesNoAtaque, linhasDoItem: linhasDoItem, painel: painel,
  };
})(window);
