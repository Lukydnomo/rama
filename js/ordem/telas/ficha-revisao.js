/* =====================================================================
   R.A.M.A. — Ordem Paranormal I · as telas de exceções e revisões
   ---------------------------------------------------------------------
   Três coisas, e uma só forma de confirmar:

     a revisão em andamento   no modo edição, atributos e graus mudam num
                              RASCUNHO. A barra junta tudo; confirmar abre
                              um resumo só, com o que as regras diriam, o
                              que fica fora delas e as escolhas afetadas.
                              Sair da edição com algo por confirmar pergunta.
     as perícias da criação   a origem, a classe e as livres, cada uma no
                              seu grupo, revistas numa janela.
     os registros do sistema  a seção das Anotações: o que diverge agora e
                              o histórico, que ninguém edita nem apaga.

   O resto das mudanças de construção (uma escolha da Progressão, um
   ajuste da mesa, a origem trocada) vira registro sozinho na gravação
   seguinte: antesDeGravar compara a ficha com a última foto. Prévia,
   redesenho e campo sendo digitado não gravam, e não viram registro. No
   modo edição a comparação espera a saída, para a revisão ser uma só.

   A conta é de js/ordem/revisao.js; o registro, de js/registros.js.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  function C() { return global.RAMAOrdemCatalogo; }
  function R() { return global.RAMAOrdemRegras; }
  function E() { return global.RAMAOrdemProgressao; }
  function RV() { return global.RAMAOrdemRevisao; }
  function RG() { return global.RAMARegistros; }

  function ordemDe(ctx) { return ctx && ctx.ficha && ctx.ficha.tipoFicha === "ordem" ? ctx.ficha.ordem : null; }
  function contextoDe(ctx) { return contextoDaFicha(ctx.ficha); }
  function contextoDaFicha(f) { return { inventario: f.inventario, rituais: f.rituais ? f.rituais.itens : [], aliados: f.aliados }; }
  function copiar(v) { return JSON.parse(JSON.stringify(v)); }

  function salvar(ctx) {
    var o = ordemDe(ctx);
    R().aparar(o, R().maximosDosRecursos(o));
    ctx.alterou();
    ctx.redesenhar();
  }

  /* =================================================================
     O MARCO — a última foto da construção que já virou registro
     ================================================================= */

  var marco = null;

  function novoMarco(ctx) {
    var o = ordemDe(ctx);
    if (!o) return null;
    var ativas = {};
    RV().ativas(o, contextoDe(ctx)).forEach(function (d) { ativas[d.codigo] = d; });
    return { id: ctx.personagemId, foto: RV().foto(o, contextoDe(ctx)), ativas: ativas };
  }

  /* A ficha abriu, ou chegou inteira do servidor: nada antes disto vira
     registro. Uma ficha antiga começa sem histórico. */
  function iniciar(ctx) {
    rascunho = null;
    marco = novoMarco(ctx);
  }

  /* A conciliação trouxe o que outro aparelho mudou — e já registrou. O que
     estava por registrar AQUI continua por registrar. */
  function aoConciliar(ctx, antes) {
    if (!marco || !ordemDe(ctx)) { iniciar(ctx); return; }
    var fotoAntes = antes && antes.ordem ? RV().foto(antes.ordem, contextoDaFicha(antes)) : {};
    var velho = marco.foto;
    var novo = novoMarco(ctx);
    Object.keys(Object.assign({}, velho, fotoAntes)).forEach(function (k) {
      if (((velho[k] || {}).v) === ((fotoAntes[k] || {}).v)) return;
      if (velho[k]) novo.foto[k] = velho[k]; else delete novo.foto[k];
    });
    marco = novo;
  }

  function acrescentar(ctx, dados) {
    var o = ordemDe(ctx);
    var r = RG().acrescentar(ctx.ficha, Object.assign({ etapa: R().trilho(o).rotulo }, dados));
    marco = novoMarco(ctx);
    return r;
  }

  function semResolver(d) { return { codigo: d.codigo, regra: d.regra, esperado: d.esperado, escolhido: d.escolhido, fonte: d.fonte }; }

  /* O que deixou de divergir entra no registro: é o que liga a correção à
     exceção aceita antes. */
  function resolvidas(antes, agora) {
    var valem = {};
    agora.forEach(function (d) { valem[d.codigo] = true; });
    return Object.keys(antes).filter(function (k) { return !valem[k]; }).map(function (k) {
      return { alvo: "resolvida:" + k, rotulo: "Resolvida — " + antes[k].regra.replace(/\.$/, ""), de: antes[k].escolhido, para: "dentro das regras" };
    });
  }

  /* O que mudou na construção desde o marco vira UM registro. Chamado na
     hora de gravar; `forcar` fecha também a revisão do modo edição. */
  function antesDeGravar(ctx, forcar) {
    var o = ordemDe(ctx);
    if (!o || !marco || marco.id !== ctx.personagemId || !RG()) return false;
    if (!forcar && ctx.emEdicao() && global.document.visibilityState !== "hidden") return false;
    var mudancas = RV().diferencas(marco.foto, RV().foto(o, contextoDe(ctx)), o);
    if (!mudancas.length) return false;
    var agora = RV().ativas(o, contextoDe(ctx));
    var novas = agora.filter(function (d) { var x = marco.ativas[d.codigo]; return !x || x.escolhido !== d.escolhido; });
    var evolucao = mudancas.every(function (m) { return /^(escolha:|trilha$)/.test(m.alvo) && m.de === "em aberto"; });
    /* Só ajustes e regras da mesa (e a modalidade de herança): registro
       do tipo "Ajuste da mesa". */
    var daMesa = mudancas.every(function (m) { return /^(ajuste|heranca):/.test(m.alvo); });
    var titulo = mudancas.length === 1 ? mudancas[0].rotulo : (evolucao ? "Escolhas da progressão" : daMesa ? "Regras da mesa" : "Revisão da ficha") + " (" + mudancas.length + " mudanças)";
    mudancas = mudancas.concat(resolvidas(marco.ativas, agora));
    acrescentar(ctx, {
      tipo: evolucao ? "evolucao" : (daMesa ? "ajuste" : "revisao"),
      titulo: titulo,
      mudancas: mudancas, divergencias: novas.map(semResolver),
    });
    return true;
  }

  /* Minimizar ou fechar com a edição aberta: a revisão não fica sem
     registro por causa disso. */
  var ctxAtual = null;
  global.document.addEventListener("visibilitychange", function () {
    if (global.document.visibilityState !== "hidden" || !ctxAtual || !ctxAtual.podeEditar()) return;
    if (antesDeGravar(ctxAtual, true)) {
      ctxAtual.alterou();
      if (global.RAMAFichaPainel) global.RAMAFichaPainel.salvarAgora();
    }
  }, true);

  /* =================================================================
     A REVISÃO EM ANDAMENTO
     ================================================================= */

  var rascunho = null;

  function doRascunho(ctx) {
    if (!rascunho || rascunho.id !== ctx.personagemId) rascunho = { id: ctx.personagemId, atributos: {}, graus: {} };
    return rascunho;
  }
  function quantas(ctx) {
    if (!rascunho || rascunho.id !== ctx.personagemId) return 0;
    return Object.keys(rascunho.atributos).length + Object.keys(rascunho.graus).length;
  }
  function pendente(ctx) { return quantas(ctx) > 0; }

  function grau(ctx, chave, atual) { var r = doRascunho(ctx); return r.graus[chave] || atual; }
  function atributo(ctx, chave, atual) { var r = doRascunho(ctx); return r.atributos[chave] === undefined ? atual : r.atributos[chave]; }

  function repintar(ctx, foco) {
    setTimeout(function () {
      ctx.redesenhar();
      var alvo = foco && global.document.querySelector('[data-foco="' + foco + '"]');
      if (alvo) alvo.focus({ preventScroll: true });
    }, 0);
  }

  function definirGrau(ctx, chave, novo, atual, foco) {
    var r = doRascunho(ctx);
    if (novo === atual) delete r.graus[chave]; else r.graus[chave] = novo;
    repintar(ctx, foco);
  }
  function definirAtributo(ctx, chave, novo, atual, foco) {
    var r = doRascunho(ctx);
    if (novo === atual) delete r.atributos[chave]; else r.atributos[chave] = novo;
    repintar(ctx, foco);
  }

  function resumoDoRascunho(ctx, o) {
    var r = doRascunho(ctx);
    return Object.keys(r.atributos).map(function (k) { return RV().nomeDoAtributo(k) + " " + R().atributoBase(o, k) + " → " + r.atributos[k]; })
      .concat(Object.keys(r.graus).map(function (k) { return RV().nome(k) + " " + RV().nomeDoGrau(R().grauDaPericia(o, k)) + " → " + RV().nomeDoGrau(r.graus[k]); }));
  }

  function barra(ctx) {
    var o = ordemDe(ctx);
    if (!o || !ctx.emEdicao() || !pendente(ctx)) return null;
    var itens = resumoDoRascunho(ctx, o);
    return el("div.revisao-barra", { role: "status" }, [
      el("div.revisao-barra__texto", {}, [
        el("strong", { texto: "Revisão a confirmar (" + itens.length + ")" }),
        el("span.t-mini", { texto: itens.join(" · ") }),
      ]),
      el("div.faixa", {}, [
        el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Descartar", onclick: function () { rascunho = null; ctx.redesenhar(); } }),
        el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Revisar e confirmar", onclick: function () { confirmarRascunho(ctx); } }),
      ]),
    ]);
  }

  /* A ficha como ficaria, numa cópia: é ela que diz as divergências e o
     impacto, e é dela que os campos voltam ao confirmar. */
  var CAMPOS = ["atributos", "criacao", "pericias", "periciasDaOrigem", "grausRevisados", "excecoes", "extras", "escolhas", "idade"];
  function transferir(de, para) {
    CAMPOS.forEach(function (k) { if (de[k] === undefined) delete para[k]; else para[k] = de[k]; });
  }

  function comRascunho(ctx) {
    var o = ordemDe(ctx), r = doRascunho(ctx), copia = copiar(o);
    if (Object.keys(r.atributos).length) RV().revisarAtributos(copia, r.atributos);
    Object.keys(r.graus).forEach(function (k) { E().revisarGrau(copia, k, r.graus[k], contextoDe(ctx)); });
    return copia;
  }

  function confirmarRascunho(ctx, aoFim) {
    var r = doRascunho(ctx);
    var copia = comRascunho(ctx);
    var soGraus = !Object.keys(r.atributos).length;
    abrirConfirmacao(ctx, {
      titulo: "Confirmar a revisão", copia: copia,
      tituloDoRegistro: Object.keys(r.atributos).length && Object.keys(r.graus).length ? "Atributos e graus revisados" : (soGraus ? "Grau de perícia revisado" : "Atributos revisados"),
      cancelar: aoFim ? "Continuar editando" : "Voltar",
      aoConfirmar: function () { rascunho = null; if (aoFim) aoFim(); },
      aoDescartar: aoFim ? function () { rascunho = null; aoFim(); } : null,
    });
  }

  /* Sair do modo edição com a revisão por confirmar: pergunta antes. */
  function aoSairDaEdicao(ctx, continuar) {
    if (!ordemDe(ctx)) { continuar(); return; }
    function sair() { if (antesDeGravar(ctx, true)) ctx.alterou(); continuar(); }
    if (!pendente(ctx)) { sair(); return; }
    confirmarRascunho(ctx, sair);
  }

  /* =================================================================
     O RESUMO DE UMA REVISÃO — a única janela de confirmação
     ================================================================= */

  function linhaDeDivergencia(d) {
    return el("li.revisao-divergencia", {}, [
      el("span", { texto: d.regra }),
      el("span.t-mini", { texto: (d.esperado ? "Pelas regras: " + d.esperado + " · " : "") + (d.escolhido ? "Escolhido: " + d.escolhido : "") + (d.fonte ? " · " + d.fonte : "") }),
    ]);
  }

  /* o: { copia, conteudo?, titulo, tituloDoRegistro, aoConfirmar, aoDescartar } */
  function partesDoResumo(ctx, copia) {
    var o = ordemDe(ctx);
    var contexto = contextoDe(ctx);
    var antes = {};
    RV().ativas(o, contexto).forEach(function (d) { antes[d.codigo] = d; });
    var imp = RV().impacto(o, copia, contexto);
    var agora = RV().ativas(copia, contexto);
    var novas = agora.filter(function (d) { var x = antes[d.codigo]; return !x || x.escolhido !== d.escolhido; });
    /* Num grau, "pelas regras → Treinado" não diz quanto mudou. */
    function grauEm(ordem, chave) {
      return RV().nomeDoGrau(R().grauPermanente(ordem, chave)) + (ordem.grausRevisados && ordem.grausRevisados[chave] ? "" : " (pelas regras)");
    }
    var mudancas = RV().diferencas(RV().foto(o, contexto), RV().foto(copia, contexto), copia);
    mudancas.forEach(function (m) {
      if (m.alvo.indexOf("grau:") !== 0) return;
      var k = m.alvo.slice(5);
      m.de = grauEm(o, k);
      m.para = grauEm(copia, k);
    });
    if (mudancas.length) mudancas = mudancas.concat(resolvidas(antes, agora));
    return { mudancas: mudancas, novas: novas, impacto: imp };
  }

  function desenharResumo(p, marcado, aoMarcar) {
    var aceitaveis = p.impacto.filter(function (x) { return x.aceitavel; });
    return [
      el("h4.t-secao", { texto: p.mudancas.length ? "O que muda" : "Nada muda" }),
      p.mudancas.length ? el("ul.revisao-lista", {}, p.mudancas.map(function (m) {
        return el("li", {}, [el("strong", { texto: m.rotulo + ": " }), el("span", { texto: m.de + " → " + m.para })]);
      })) : null,
      p.novas.length ? el("div.revisao-fora", {}, [
        el("h4.t-secao.t-aviso", { texto: "Fora das regras (" + p.novas.length + ")" }),
        el("ul.revisao-lista", {}, p.novas.map(linhaDeDivergencia)),
      ]) : (p.mudancas.length ? el("p.t-mini", { texto: "Dentro das regras." }) : null),
      p.impacto.length ? el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao.t-aviso", { texto: "Escolhas afetadas (" + p.impacto.length + ")" }),
        el("ul.revisao-lista", {}, p.impacto.map(function (x) {
          return el("li", {}, [el("strong", { texto: x.nome + (x.etapa ? " (" + x.etapa + ")" : "") + ": " }), el("span", { texto: x.motivos.join(" ") })]);
        })),
        aceitaveis.length ? el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: marcado, onchange: function (ev) { aoMarcar(ev.target.checked); } }),
          el("span", { texto: "Manter estas escolhas como exceção da mesa. Sem marcar, elas param de valer até serem corrigidas na Progressão." }),
        ]) : el("p.t-mini", { texto: "Elas ficam guardadas na Progressão até serem corrigidas." }),
      ]) : null,
    ];
  }

  function aplicar(ctx, copia, p, manter, motivo, titulo, tipo) {
    var o = ordemDe(ctx);
    var divergencias = p.novas.slice();
    if (manter && p.impacto.length) {
      RV().aceitarImpacto(copia, p.impacto);
      p.impacto.filter(function (x) { return x.aceitavel; }).forEach(function (x) {
        divergencias.push({ regra: x.motivos.join(" "), esperado: "cumprir a regra", escolhido: x.nome + (x.etapa ? " (" + x.etapa + ")" : "") + " mantida", fonte: "" });
      });
    }
    /* O que a edição já mudou e ainda não virou registro fecha antes: o
       registro desta revisão refaz o marco e engoliria essas mudanças. */
    antesDeGravar(ctx, true);
    transferir(copia, o);
    acrescentar(ctx, { tipo: tipo || "revisao", titulo: titulo, motivo: motivo, mudancas: p.mudancas, divergencias: divergencias.map(semResolver) });
    salvar(ctx);
  }

  function campoDoMotivo() {
    return UI.campo({ rotulo: "Motivo (opcional)", limite: 300, dica: "O que a mesa combinou", ajuda: "Fica no registro, junto com o que mudou." });
  }

  function abrirConfirmacao(ctx, op) {
    var p = partesDoResumo(ctx, op.copia);
    var manter = false;
    var motivo = campoDoMotivo();
    var botoes = [{ rotulo: op.cancelar || "Voltar", classe: "r-botao--fantasma" }];
    if (op.aoDescartar) botoes.push({ rotulo: "Descartar alterações", classe: "r-botao--fantasma", aoClicar: function (fechar) { fechar(); op.aoDescartar(); } });
    botoes.push({
      rotulo: p.novas.length ? "Confirmar mesmo assim" : "Confirmar revisão", classe: "r-botao--principal",
      aoClicar: function (fechar) {
        fechar();
        if (op.aoConfirmar) { var fim = op.aoConfirmar; rascunho = null; aplicar(ctx, op.copia, p, manter, motivo.entrada.value.trim(), op.tituloDoRegistro, op.tipo); fim(); return; }
        aplicar(ctx, op.copia, p, manter, motivo.entrada.value.trim(), op.tituloDoRegistro, op.tipo);
      },
    });
    return UI.modal({
      titulo: op.titulo, largo: true, botoes: botoes,
      conteudo: [el("div.pilha", {}, desenharResumo(p, false, function (v) { manter = v; }).concat([
        motivo,
        el("p.t-mini", { texto: "Fica nos registros do sistema, nas Anotações, com a data e quem confirmou." }),
      ]))],
    });
  }

  /* Voltar ao cálculo das regras (um grau) ou ao valor da criação. */
  function restaurarGrau(ctx, chave) {
    var copia = copiar(ordemDe(ctx));
    if (!E().restaurarGrau(copia, chave)) return;
    if (rascunho) delete rascunho.graus[chave];
    abrirConfirmacao(ctx, { titulo: "Voltar ao cálculo de " + RV().nome(chave), copia: copia, tituloDoRegistro: "Cálculo de " + RV().nome(chave) + " restaurado", tipo: "restauracao" });
  }
  function restaurarAtributo(ctx, chave) {
    var o = ordemDe(ctx), copia = copiar(o), v = {};
    v[chave] = RV().atributoDaCriacao(o, chave);
    if (v[chave] === null) return;
    if (rascunho) delete rascunho.atributos[chave];
    RV().revisarAtributos(copia, v);
    abrirConfirmacao(ctx, { titulo: "Voltar ao valor da criação de " + RV().nomeDoAtributo(chave), copia: copia, tituloDoRegistro: RV().nomeDoAtributo(chave) + " de volta ao valor da criação", tipo: "restauracao" });
  }

  /* =================================================================
     AS PERÍCIAS DA CRIAÇÃO
     ================================================================= */

  /* Os nomes delas, para a linha da Progressão. */
  function periciasDaCriacao(o) {
    var p = RV().procedencia(o), vistas = {};
    return p.origem.concat(p.classe, p.livres).filter(function (k) { return vistas[k] ? false : (vistas[k] = true); })
      .map(function (k) { return (C().pericia(k) || { nome: k }).nome; }).join(", ");
  }

  function abrirPericias(ctx) {
    var o = ordemDe(ctx);
    var p = RV().procedencia(o);
    var deduzida = p.deduzida;
    var manter = false, partes = null, copia = null;
    var corpo = el("div.pilha");
    var motivo = campoDoMotivo();
    var org = C().origem(o.origem);
    var cl = C().classe(R().faseDe(o).anterior || o.classe);
    var rc = RV().regraDaClasse(o);

    var m = UI.modal({
      titulo: "Revisar as perícias da criação", largo: true, conteudo: [corpo, motivo],
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Confirmar revisão", classe: "r-botao--principal", aoClicar: function (fechar) {
          if (!partes.mudancas.length) { fechar(); return; }
          fechar();
          aplicar(ctx, copia, partes, manter, motivo.entrada.value.trim(), "Perícias da criação revisadas");
          UI.avisoOk("Perícias revisadas. O registro está nas Anotações.");
        } },
      ],
    });
    var botao = m.janela.querySelector(".r-modal__rodape .r-botao--principal");

    function grupo(chave, titulo, previsto) {
      var atuais = p[chave];
      var livres = C().PERICIAS.filter(function (x) { return atuais.indexOf(x.chave) < 0; });
      var id = "revisao-" + chave;
      return el("section.revisao-grupo", { "aria-label": titulo }, [
        el("h4.t-secao", { texto: titulo + " (" + atuais.length + ")" }),
        el("p.t-mini", { texto: previsto }),
        el("div.faixa", {}, atuais.map(function (k) {
          var outra = ["origem", "classe", "livres"].filter(function (g) { return g !== chave && p[g].indexOf(k) >= 0; })[0];
          return el("button.revisao-ficha", {
            type: "button", "aria-label": "Tirar " + RV().nome(k) + " de " + titulo, dataset: { foco: "rv-" + chave + "-" + k },
            title: outra ? "Também vem de outra fonte: tirar daqui não destreina." : "",
            onclick: function () { p[chave] = atuais.filter(function (x) { return x !== k; }); pintar(id); },
          }, [el("span", { texto: RV().nome(k) + (outra ? " · repetida" : "") }), el("span", { "aria-hidden": "true", texto: "×" })]);
        })),
        el("select.r-selecao", { id: id, "aria-label": "Acrescentar perícia: " + titulo, onchange: function (ev) {
          if (!ev.target.value) return;
          p[chave] = atuais.concat([ev.target.value]);
          pintar(id);
        } }, [el("option", { value: "", texto: "Acrescentar perícia…" })].concat(livres.map(function (x) {
          var jaTem = ["origem", "classe", "livres"].some(function (g) { return p[g].indexOf(x.chave) >= 0; });
          return el("option", { value: x.chave, texto: x.nome + (jaTem ? " (já treinada)" : "") });
        }))),
      ]);
    }

    function pintar(foco) {
      copia = copiar(o);
      RV().aplicarPericias(copia, p);
      partes = partesDoResumo(ctx, copia);
      var livresPrevistas = RV().quantasLivres(o);
      var deClasse = (rc.periciasFixas || []).map(RV().nome).concat((rc.periciasEscolhaObrigatoria || []).map(function (par) { return par.entre.map(RV().nome).join(" ou "); }));
      U.trocar(corpo, [
        el("p.t-mini", { texto: "Trocar uma escolha só tira o treino que nenhuma outra fonte dá. Graus ganhos na progressão, recursos e inventário ficam como estão." }),
        deduzida ? el("p.t-mini.t-aviso", { texto: "Esta ficha não guardou de onde veio cada perícia: a separação abaixo foi deduzida da origem e da classe." }) : null,
        grupo("origem", "Da origem" + (org ? ": " + org.nome : ""), org ? "Prevê " + ((org.pericias || []).map(RV().nome).join(" e ") || "nenhuma fixa") + (org.periciasAEscolher ? " e mais " + org.periciasAEscolher + " à escolha" : "") + "." : "Sem origem."),
        grupo("classe", "Da classe" + (cl ? ": " + cl.nome : ""), deClasse.length ? "Prevê " + deClasse.join("; ") + "." : "A classe não dá perícias fixas."),
        grupo("livres", "Escolhas livres", "Prevê " + livresPrevistas + " com o Intelecto da ficha."),
      ].concat(partes.mudancas.length ? desenharResumo(partes, manter, function (v) { manter = v; }) : []));
      botao.disabled = !partes.mudancas.length;
      botao.textContent = partes.novas.length ? "Confirmar mesmo assim" : "Confirmar revisão";
      var alvo = foco && global.document.getElementById(foco);
      if (alvo) alvo.focus({ preventScroll: true });
    }

    pintar();
    return m;
  }

  /* =================================================================
     OS REGISTROS DO SISTEMA (Anotações)
     ================================================================= */

  var mostrados = 15;

  function dataDe(iso) {
    if (!iso) return "";
    var d = new Date(iso);
    return isNaN(d.getTime()) ? "" : d.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  }

  function resolverDe(ctx, o, d) {
    var x = d.resolver;
    if (!x || !ctx.podeEditar()) return null;
    function botao(texto, acao) { return el("button.r-botao.r-botao--mini", { type: "button", texto: texto, "aria-label": texto + ": " + d.regra, onclick: acao }); }
    if (x.tipo === "grau") return botao("Voltar ao cálculo", function () { restaurarGrau(ctx, x.chave); });
    if (x.tipo === "pericias") return botao("Revisar perícias", function () { abrirPericias(ctx); });
    if (x.tipo === "carga") return botao("Voltar ao limite", function () {
      var copia = copiar(o);
      E().definirExcecao(copia, "carga", false);
      abrirConfirmacao(ctx, { titulo: "Voltar ao limite de carga", copia: copia, tituloDoRegistro: "Limite de carga restaurado", tipo: "restauracao" });
    });
    if (x.tipo === "companheiro") return botao("Ver aliados", function () { ctx.irParaAba("aliados"); });
    if (x.tipo === "origem" || x.tipo === "idade") return botao("Ver na ficha", function () { ctx.irParaAba(x.tipo === "idade" ? "geral" : "habilidades"); });
    if (x.tipo === "atributo" && RV().atributoDaCriacao(o, x.chave) !== null && RV().atributoDaCriacao(o, x.chave) !== R().atributoBase(o, x.chave)) {
      return botao("Voltar ao da criação", function () { restaurarAtributo(ctx, x.chave); });
    }
    if (x.tipo === "atributo" || x.tipo === "atributos") return botao("Ver atributos", function () { ctx.irParaAba("geral"); });
    return botao("Ver na Progressão", function () { ctx.irParaAba("progressao"); });
  }

  function cartaoDeRegistro(r, porRef) {
    var fora = (r.divergencias || []).length;
    var confirmado = RG().confirmado(r);
    var quem = confirmado ? (r.autor || "Conta desconhecida") + (r.papel ? " · " + RG().PAPEIS[r.papel] : "") : "Será assinado ao gravar";
    return el("details.evento", { dataset: { registro: r.ref } }, [
      el("summary.evento__cabeca", {}, [
        el("span.evento__titulo", { texto: r.titulo }),
        el("span.evento__etiquetas", {}, [
          el("span.r-etiqueta", { texto: RG().TIPOS[r.tipo] }),
          fora ? el("span.r-etiqueta.evento__fora", { texto: "Fora das regras" }) : null,
          confirmado ? null : el("span.r-etiqueta", { texto: "Aguardando gravação" }),
          r.importado ? el("span.r-etiqueta", { texto: "Importado" }) : null,
          r.copiadoDe ? el("span.r-etiqueta", { texto: "Da ficha original" }) : null,
        ]),
        el("span.evento__meta.t-mini", { texto: [dataDe(r.em || r.quando), quem, r.etapa].filter(Boolean).join(" · ") }),
      ]),
      el("div.evento__corpo", {}, [
        (r.mudancas || []).length ? el("ul.revisao-lista", {}, r.mudancas.map(function (m) {
          return el("li", {}, [el("strong", { texto: m.rotulo + ": " }), el("span", { texto: m.de + " → " + m.para })]);
        })) : null,
        fora ? el("div.revisao-fora", {}, [el("h5.t-secao", { texto: "Fora das regras" }), el("ul.revisao-lista", {}, r.divergencias.map(linhaDeDivergencia))]) : null,
        r.motivo ? el("p", { texto: "Motivo: " + r.motivo }) : null,
        r.importado ? el("p.t-mini", { texto: "Veio de um arquivo importado, que dizia: " + [dataDe(r.importado.em) || "sem data", r.importado.autor || "sem autoria"].join(", ") + ". Este R.A.M.A. não confirmou esse dado; a data e o nome acima são da importação." }) : null,
        r.copiadoDe ? el("p.t-mini", { texto: "Confirmado na ficha " + r.copiadoDe + ", antes da cópia." }) : null,
        (r.relacionados || []).map(function (k) { return porRef[k]; }).filter(Boolean).length
          ? el("p.t-mini", { texto: "Continua: " + r.relacionados.map(function (k) { return porRef[k]; }).filter(Boolean).map(function (x) { return x.titulo + " (" + (dataDe(x.em || x.quando) || "sem data") + ")"; }).join("; ") + "." })
          : null,
      ]),
    ]);
  }

  function painelDeRegistros(ctx) {
    var o = ordemDe(ctx);
    var todos = RG() ? RG().normalizarLista(ctx.ficha.registrosDoSistema) : [];
    if (!o && !todos.length) return null;
    var porRef = {};
    todos.forEach(function (r) { porRef[r.ref] = r; });
    var ordenados = todos.map(function (r, i) { return { r: r, i: i, t: String(r.em || r.quando || "") }; })
      .sort(function (a, b) { return a.t < b.t ? 1 : a.t > b.t ? -1 : b.i - a.i; }).map(function (x) { return x.r; });
    var divergencias = o ? RV().ativas(o, contextoDe(ctx)) : [];
    return UI.painel("Registros do sistema", el("div.pilha", {}, [
      o ? el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Situação atual" }),
        divergencias.length
          ? el("ul.revisao-lista.revisao-lista--situacao", {}, divergencias.map(function (d) {
              var li = linhaDeDivergencia(d), b = resolverDe(ctx, o, d);
              if (b) li.appendChild(b);
              return li;
            }))
          : el("p.t-mini", { texto: "Nada fora das regras." }),
      ]) : null,
      el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Histórico" + (todos.length ? " (" + todos.length + ")" : "") }),
        el("p.t-mini", { texto: "Exceções aceitas e revisões da ficha. Ninguém edita nem apaga: corrigir acrescenta outro registro." }),
        ordenados.length ? el("div.eventos", {}, ordenados.slice(0, mostrados).map(function (r) { return cartaoDeRegistro(r, porRef); })) : el("p.t-mini", { texto: "Nenhum registro ainda." }),
        ordenados.length > mostrados ? el("button.r-botao.r-botao--mini", { type: "button", texto: "Mostrar mais " + Math.min(15, ordenados.length - mostrados), onclick: function () { mostrados += 15; ctx.redesenhar(); } }) : null,
      ]),
    ]));
  }

  global.RAMAFichaRevisao = {
    iniciar: function (ctx) { ctxAtual = ctx; iniciar(ctx); },
    aoConciliar: aoConciliar, antesDeGravar: antesDeGravar, aoSairDaEdicao: aoSairDaEdicao,
    barra: barra, pendente: pendente, grau: grau, atributo: atributo, definirGrau: definirGrau, definirAtributo: definirAtributo,
    restaurarGrau: restaurarGrau, restaurarAtributo: restaurarAtributo, abrirPericias: abrirPericias, periciasDaCriacao: periciasDaCriacao,
    acrescentar: acrescentar, painelDeRegistros: painelDeRegistros, linhaDeDivergencia: linhaDeDivergencia,
  };
})(window);
