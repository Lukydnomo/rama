/* =====================================================================
   R.A.M.A. — Hora de Aventura · criação guiada (p. 16–31)
   ---------------------------------------------------------------------
   Uma janela só, nas Personagens (e na ficha, para retomar ou reabrir),
   com as seis etapas do livro: Quem é, Atributos, Proezas e magia,
   Defeito, Equipamento e Revisão. A janela trabalha num RASCUNHO:

     abrir a janela ........ não grava nada
     Cancelar / X / Esc .... com mudança, pergunta antes; não cria nada
     Salvar sem concluir ... grava UMA personagem incompleta (etapa e
                             escolhas), sem os benefícios da conclusão
     Concluir a criação .... valida tudo, grava uma vez, aplica os
                             benefícios uma vez (RAMAHdA.concluirCriacao)
                             e abre a ficha

   Criar é o envio de todas as criações (RAMAUI.criacaoDeFicha): clique
   duplo ou resposta perdida não viram duas personagens. Retomada, a
   personagem já existe, e gravar atualiza a mesma.

     abrir({ campanhas, aoSalvar })   personagem nova (Personagens)
     abrir({ personagemId, aoSalvar }) retomar uma incompleta (Personagens)
     abrir({ ctx })                    na ficha: retomar a incompleta ou
                                       reabrir a concluída (rascunho à
                                       parte; cancelar não muda nada)
     reabrir(ctx)                      atalho de abrir({ ctx })

   Ao gravar na ficha, só o que a criação define e a pessoa mudou volta
   (RAMAHdA.aplicarRascunhoDeCriacao): estado da sessão, pontos de
   Herói, XP, compras e objetos comprados ficam como estão AGORA.
   Para o mestre, a criação rápida: um bloco do livro (ou criatura),
   pronto, sem o assistente.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function K() { return global.RAMAHdACatalogo; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function MS() { return global.RAMAHdAMesa; }
  function T() { return global.RAMAHdATela; }
  function FH() { return global.RAMAHdAFicha; }
  function UI() { return global.RAMAUI; }
  function HH() { return global.RAMAHdAHomebrew; }

  var ETAPAS = [
    { chave: "identidade", titulo: "Quem é", dica: "Um nome e uma frase já bastam para começar." },
    { chave: "atributos", titulo: "Atributos", dica: "No que esta personagem é boa de verdade?" },
    { chave: "proezas", titulo: "Proezas e magia", dica: "Os truques que só ela sabe fazer." },
    { chave: "defeito", titulo: "Defeito", dica: "O que atrapalha e, de vez em quando, rende pontos de Herói." },
    { chave: "equipamento", titulo: "Equipamento", dica: "O que ela leva na mochila." },
    { chave: "revisao", titulo: "Revisão", dica: "Confira tudo antes de sair pela Terra de Ooo." },
  ];
  var CLASSIFICACOES = ["heroi", "principal", "secundaria", "figurante"];

  /* A coluna "classe" da lista de Personagens diz o que é e se a
     criação ainda está aberta (o cartão oferece retomar na janela). */
  var MARCA_ANDAMENTO = "criação em andamento";
  function rotuloDaLista(b) { return M().TIPOS[M().tipoValido(b.tipo)].rotulo + (b.criacao && b.criacao.concluida ? "" : " — " + MARCA_ANDAMENTO); }
  function emAndamento(p) { return !!p && String(p.sistema || "") === "hda" && String(p.classe || "").indexOf(MARCA_ANDAMENTO) >= 0; }

  function blocoDe(ctx) { return ctx.ficha.hda; }
  function mudou(ctx) { ctx.alterou(); ctx.atualizar(["bloco", "conteudo"]); }

  /* O que falta em cada etapa (a trilha marca; a revisão leva até lá). */
  function problemas(b) {
    var v = R().validarCriacao(b);
    var por = { identidade: [], atributos: [], proezas: [], defeito: [], equipamento: [] };
    v.erros.forEach(function (e) {
      if (/defeito/i.test(e)) por.defeito.push(e);
      else if (/objeto/i.test(e)) por.equipamento.push(e);
      else if (/proeza|espaço|Mago|escola|foco|especificar/i.test(e)) por.proezas.push(e);
      else por.atributos.push(e);
    });
    return { por: por, avisos: v.avisos, ok: v.ok };
  }
  function erros(lista) {
    return lista && lista.length ? el("ul.hda-erros", { role: "status" }, lista.map(function (e) { return el("li", { texto: e }); })) : null;
  }

  /* =================================================================
     A JANELA
     ================================================================= */
  function abrir(opcoes) {
    var o = opcoes || {};
    var ctxFicha = o.ctx || null;
    /* As campanhas de Hora de Aventura primeiro; as de outro sistema
       continuam escolhíveis (a ficha usa então a mesa local). */
    var campanhas = (o.campanhas || []).slice().sort(function (a, b) { return (a.sistema === "hda" ? 0 : 1) - (b.sistema === "hda" ? 0 : 1); });
    var modelos = K().PERSONAGENS.concat(K().CRIATURAS);
    var s = {
      modelo: "", ocupado: false, carregando: !!o.personagemId, erroLeitura: "",
      registro: null,                                    /* { id } da que está sendo retomada */
      reabertura: false, foto: "",
    };
    /* O rascunho: uma ficha de mentira para as etapas (mesma interface
       do contexto da ficha), nunca a ficha de verdade. */
    var fichaR = { nome: "", campanhaId: "", hda: null };
    if (ctxFicha) {
      fichaR.nome = ctxFicha.ficha.nome || "";
      fichaR.campanhaId = ctxFicha.ficha.campanhaId || "";
      fichaR.hda = R().normalizar(JSON.parse(JSON.stringify(ctxFicha.ficha.hda)));
      s.reabertura = !!fichaR.hda.criacao.concluida;
      if (s.reabertura) fichaR.hda.criacao.etapa = ETAPAS.length - 1;
      /* Reabrir direto numa etapa (trocar o defeito pela folha). */
      var pedida = o.etapa ? ETAPAS.map(function (z) { return z.chave; }).indexOf(o.etapa) : -1;
      if (s.reabertura && pedida >= 0) fichaR.hda.criacao.etapa = pedida;
    } else if (!o.personagemId) {
      fichaR.hda = R().fichaVazia();
      fichaR.hda.tipo = "heroi";
    }
    var inicial = null;
    function foto() { return JSON.stringify({ nome: fichaR.nome, campanhaId: fichaR.campanhaId, hda: fichaR.hda, modelo: s.modelo }); }
    function sujo() { return !!inicial && foto() !== inicial; }
    if (fichaR.hda) inicial = foto();
    var nomeInicial = nomeValido();
    var fotoInicialDoBloco = fichaR.hda ? JSON.parse(JSON.stringify(fichaR.hda)) : null;

    var ctxR = {
      ficha: fichaR,
      /* O rascunho muda; nada é gravado. A prévia acompanha a escrita. */
      alterou: function () { pintarPrevia(); },
      atualizar: function () { desenhar(); },
      redesenhar: function () { desenhar(); },
      podeEditar: function () { return true; },
      irParaAba: function () {},
      atualizarTitulo: function () {},
      rascunho: true,
    };

    var corpo = el("div.hda-criar");
    var previa = el("div.hda-estreia", { role: "img" });
    var info = el("p.criacao-rodape__info.t-mini", { role: "status", "aria-live": "polite" });
    var titulo = ctxFicha ? (s.reabertura ? "Reabrir a criação" : "Continuar a criação") + " — Hora de Aventura" : o.personagemId ? "Continuar a criação — Hora de Aventura" : "Nova personagem — Hora de Aventura";

    /* A personagem tomando forma, em todas as etapas: rosto, nome, frase
       e os emblemas dos atributos em destaque. */
    function pintarPrevia() {
      var b = fichaR.hda;
      if (!b || !global.RAMAHdATela) return;
      var nome = String(fichaR.nome || "").trim();
      var destaque = M().ATRIBUTOS.filter(function (a) { return b.atributos[a] > M().BASE_ATRIBUTO; }).sort(function (x, y) { return b.atributos[y] - b.atributos[x]; });
      previa.setAttribute("aria-label", "Até aqui: " + [nome || "sem nome", M().TIPOS[b.tipo].rotulo, b.conceito].filter(Boolean).join(", ") + (destaque.length ? ". " + destaque.map(function (a) { return T().nomeAtributo(a) + " " + b.atributos[a]; }).join(", ") : ""));
      U.trocar(previa, [
        ctxFicha && FH() && FH().retrato ? FH().retrato(ctxFicha, { so: true, parado: true })
          /* Sem nome ainda, quem recebe é o BMO; com nome, a nuvem do
             retrato com as iniciais. */
          : (!nome && T().figura("ficha/bmo.svg", "hda-estreia__bmo")) || el("div.hda-retrato", {}, [
            el("span.hda-retrato__foto", {}, [el("span.hda-retrato__iniciais", { dataset: { letras: String(nome ? T().iniciais(nome).length : 1) }, texto: nome ? T().iniciais(nome) : "?" })]),
            T().figura("ficha/nuvem.svg", "hda-retrato__nuvem"),
          ]),
        el("div.hda-estreia__id", {}, [
          el("p.hda-estreia__nome", { texto: nome || "Quem vem aí?" }),
          el("p.hda-estreia__frase", { texto: b.conceito || M().TIPOS[b.tipo].rotulo }),
          destaque.length ? el("ul.hda-estreia__atributos", {}, destaque.map(function (a) { return el("li", {}, [T().emblema(a, b.atributos[a])]); })) : null,
        ]),
      ]);
    }

    function etapaAtual() { return fichaR.hda ? Math.max(0, Math.min(ETAPAS.length - 1, U.inteiro(fichaR.hda.criacao.etapa, 0))) : 0; }
    function irPara(i) {
      if (!fichaR.hda) return;
      fichaR.hda.criacao.etapa = Math.max(0, Math.min(ETAPAS.length - 1, i));
      desenhar();
      var c = m && m.corpo; if (c) c.scrollTop = 0;
      setTimeout(function () { var t = document.getElementById("hda-etapa-titulo"); if (t) t.focus(); }, 0);
    }

    /* Redesenhar (cada escolha) mantém a rolagem e o foco: quem escolhe
       com o teclado ou no meio de uma lista longa não volta ao topo. */
    function rotuloDe(x) {
      return x.tagName + "|" + (x.getAttribute("aria-label") || (x.labels && x.labels[0] ? x.labels[0].textContent : "") || (x.textContent || "").trim().slice(0, 80)) + "|" + (x.type === "radio" || x.type === "checkbox" ? x.name + "=" + x.value : "");
    }
    function focaveis() { return Array.prototype.slice.call(corpo.querySelectorAll("button, input, select, textarea, summary, [tabindex]:not([tabindex='-1'])")); }
    function lembrarFoco() {
      var a = document.activeElement;
      if (!a || !corpo.contains(a)) return null;
      return { i: focaveis().indexOf(a), rotulo: rotuloDe(a), tag: a.tagName };
    }
    function restaurarFoco(f) {
      if (!f) return;
      var lista = focaveis();
      var alvo = lista.filter(function (x) { return rotuloDe(x) === f.rotulo; })[0] || (lista[f.i] && lista[f.i].tagName === f.tag ? lista[f.i] : null);
      if (!alvo) return;
      try { alvo.focus({ preventScroll: true }); } catch (e) { alvo.focus(); }
    }
    function desenhar() {
      var rolavel = m && m.corpo, y = rolavel ? rolavel.scrollTop : 0, foco = lembrarFoco();
      desenharJa();
      if (rolavel) rolavel.scrollTop = y;
      restaurarFoco(foco);
    }
    function desenharJa() {
      if (s.carregando) { U.trocar(corpo, [UI().carregando("Abrindo a criação", { forma: "painel", secoes: 2 })]); atualizarRodape(); return; }
      if (s.erroLeitura) { U.trocar(corpo, [el("p.hda-aviso", { role: "alert", texto: s.erroLeitura })]); atualizarRodape(); return; }
      var b = fichaR.hda;
      var etapa = etapaAtual();
      var e = ETAPAS[etapa];
      var pr = problemas(b);
      var conteudo = s.modelo ? (e.chave === "identidade" ? etapaIdentidade(ctxR, b, pr) : e.chave === "revisao" ? etapaRevisao(ctxR, b, pr) : etapaDoModelo(b))
        : { identidade: etapaIdentidade, atributos: etapaAtributos, proezas: etapaProezas, defeito: etapaDefeito, equipamento: etapaEquipamento, revisao: etapaRevisao }[e.chave](ctxR, b, pr);
      pintarPrevia();
      var pendencias = s.modelo ? [] : [].concat(pr.por.atributos, pr.por.proezas, pr.por.defeito, pr.por.equipamento);
      if (!String(fichaR.nome || "").trim()) pendencias.unshift("Falta o nome.");
      U.trocar(corpo, [
        previa,
        trilha(etapa, pr),
        el("section.hda-criar__etapa", { "aria-labelledby": "hda-etapa-titulo" }, [
          el("header.hda-criar__titulo", {}, [
            el("h3.criacao-etapa__titulo", { id: "hda-etapa-titulo", tabindex: "-1", "aria-label": "Etapa " + (etapa + 1) + " de " + ETAPAS.length + ": " + e.titulo, texto: e.titulo }),
            el("p.hda-dica", { texto: "Etapa " + (etapa + 1) + " de " + ETAPAS.length + ". " + e.dica }),
          ]),
          conteudo,
        ]),
      ]);
      atualizarRodape(pendencias);
    }

    /* As seis etapas, num caminho: qualquer uma abre a qualquer hora. O
       que já passou diz se ficou pronto ou se falta algo. */
    function trilha(etapa, pr) {
      return el("ol.hda-trilha", { "aria-label": "Etapas da criação" }, ETAPAS.map(function (x, i) {
        var atual = i === etapa;
        var lista = s.modelo || x.chave === "revisao" ? [] : x.chave === "identidade" && !String(fichaR.nome || "").trim() ? ["Falta o nome."] : pr.por[x.chave] || [];
        var passou = i < etapa || s.reabertura;
        var estado = atual ? "atual" : passou ? (lista.length ? "falta" : "pronta") : "adiante";
        return el("li.hda-trilha__passo.hda-trilha__passo--" + estado, {}, [
          el("button.hda-trilha__ir", {
            type: "button", "aria-current": atual ? "step" : null, title: estado === "falta" ? lista.join(" ") : null,
            "aria-label": (i + 1) + ". " + x.titulo + (estado === "falta" ? " (com pendência)" : estado === "pronta" ? " (pronta)" : ""),
            onclick: function () { if (!atual) irPara(i); },
          }, [el("span.hda-trilha__no", { "aria-hidden": "true", texto: String(i + 1) }), el("span.hda-trilha__nome", { texto: x.titulo })]),
        ]);
      }));
    }

    /* ---------- gravar ---------- */
    function nomeValido() { return String(fichaR.nome || "").trim().slice(0, 80); }
    async function gravar(fechar, concluir) {
      if (s.ocupado || s.carregando || s.erroLeitura) return;
      var nome = nomeValido();
      if (!nome) { UI().avisoAtencao("Dê um nome à personagem."); irPara(0); return; }
      var agora = U.agoraISO ? U.agoraISO() : new Date().toISOString();
      var b = R().normalizar(JSON.parse(JSON.stringify(fichaR.hda)));
      if (concluir && !s.modelo) {
        var v = R().validarCriacao(b);
        if (!v.ok) {
          UI().avisoAtencao("Ainda falta: " + v.erros[0]);
          var pr = problemas(b), alvo = ETAPAS.map(function (x) { return x.chave; }).filter(function (k) { return pr.por[k] && pr.por[k].length; })[0];
          if (alvo) irPara(ETAPAS.map(function (x) { return x.chave; }).indexOf(alvo));
          return;
        }
      }
      s.ocupado = true;
      try {
        if (ctxFicha) return await gravarNaFicha(fechar, b, nome, concluir, agora);
        return await gravarNaLista(fechar, b, nome, concluir, agora);
      } finally { s.ocupado = false; atualizarRodape(); }
    }
    /* Na ficha aberta: o rascunho volta para a ficha de AGORA. */
    async function gravarNaFicha(fechar, b, nome, concluir, agora) {
      if (!T().podeGravar(ctxFicha)) return;
      await T().fichaFresca();
      var r = R().aplicarRascunhoDeCriacao(ctxFicha.ficha.hda, b, { inicial: fotoInicialDoBloco, concluir: concluir, agora: agora });
      if (!r.ok) { UI().avisoAtencao(r.motivo); return; }
      ctxFicha.ficha.hda = r.bloco;
      /* O nome só volta se foi mudado aqui: outra janela pode ter
         renomeado a personagem com a criação aberta. */
      if (nome !== nomeInicial) ctxFicha.ficha.nome = nome;
      ctxFicha.ficha.classe = rotuloDaLista(r.bloco);
      ctxFicha.alterou();
      if (ctxFicha.atualizarTitulo) ctxFicha.atualizarTitulo();
      if (global.RAMAFichaPainel && global.RAMAFichaPainel.salvarAgora) { try { await global.RAMAFichaPainel.salvarAgora(); } catch (e) { /* o salvamento automático tenta de novo */ } }
      inicial = foto();
      fechar();
      ctxFicha.redesenhar();
      UI().avisoOk(concluir ? (s.reabertura ? "Criação atualizada: o resto da ficha ficou como estava." : "Criação concluída. Boa aventura em Ooo!") : "Criação salva: continue quando quiser.");
    }
    /* O resumo que a Mesa de Ooo lê (o mesmo que a ficha calcula ao
       gravar, sistemas.js → resumo.campo). */
    function comResumo(dados) {
      try { return Object.assign({}, dados, { resumoHda: R().resumoParaMesa(R().normalizar(JSON.parse(JSON.stringify(dados.hda)))) }); }
      catch (e) { return dados; }
    }
    /* Na lista de Personagens: cria, ou atualiza a que está sendo retomada. */
    var envio = UI().criacaoDeFicha({ janela: function () { return m; }, contexto: "gravação da personagem" });
    /* O que a pessoa preencheu; a etapa em que está, não. */
    function preenchido(concluir) {
      return function () {
        var x = JSON.parse(foto());
        if (x.hda && x.hda.criacao) delete x.hda.criacao.etapa;
        return [x, concluir];
      };
    }
    async function gravarNaLista(fechar, b, nome, concluir, agora) {
      var api = global.RAMAApi;
      /* Retomada: a personagem já existe — nunca cria outra. */
      var id = (s.registro && s.registro.id) || o.personagemId || "";
      if (!id) return envio.enviar({
        botao: concluir ? "Concluir a criação" : "Salvar sem concluir",
        rascunho: preenchido(concluir),
        montar: function () {
          b = blocoFinal(b, concluir, agora);
          return b && comResumo(global.RAMAFicha.criarFicha({ nome: nome, tipoFicha: "hda", campanhaId: fichaR.campanhaId || null, hda: b, classe: rotuloDaLista(b) }));
        },
        aoCriar: concluir ? null : function (novo) { gravada(novo); },
      });
      b = blocoFinal(b, concluir, agora);
      if (!b) return;
      var lido = await api.lerPersonagem(id);
      if (!lido.ok) { UI().avisoDeFalha(lido, "gravação da personagem"); return; }
      var atual = lido.dados;
      var ap = R().aplicarRascunhoDeCriacao(atual.hda, b, { inicial: fotoInicialDoBloco, concluir: concluir && !s.modelo, agora: agora });
      if (!ap.ok) { UI().avisoAtencao(ap.motivo); return; }
      var novos = Object.assign({}, atual, { nome: nome !== nomeInicial ? nome : atual.nome, hda: s.modelo ? b : ap.bloco, classe: rotuloDaLista(s.modelo ? b : ap.bloco) });
      var sv = await api.salvarPersonagem(id, lido.rev, comResumo(novos));
      if (!sv.ok) { UI().avisoDeFalha(sv, "gravação da personagem"); return; }
      fotoInicialDoBloco = JSON.parse(JSON.stringify(b));
      nomeInicial = nome;
      inicial = foto();
      fechar();
      if (concluir) location.href = U.url("ficha/?id=" + encodeURIComponent(id));
      else gravada(id);
    }
    function gravada(id) {
      UI().avisoOk("Criação salva. Ela continua daqui, na lista de Personagens.");
      if (o.aoSalvar) o.aoSalvar(id);
    }
    /* O bloco como vai ser gravado: concluído, em andamento ou de um modelo. */
    function blocoFinal(b, concluir, agora) {
      if (s.modelo) { b.criacao.concluida = true; b.criacao.beneficiosAplicados = true; return b; }
      if (!concluir) { b.criacao.concluida = false; return b; }
      var rc = R().concluirCriacao(b, agora);
      if (!rc.ok) UI().avisoAtencao(rc.motivo);
      return rc.ok ? rc.bloco : null;
    }

    function atualizarRodape(pendencias) {
      if (!m) return;
      var rod = m.janela.querySelector(".r-modal__rodape");
      if (!rod) return;
      if (!info.parentNode) rod.insertBefore(info, rod.firstChild);
      var etapa = etapaAtual();
      var bt = function (cls) { return rod.querySelector("." + cls); };
      var voltar = bt("criacao-rodape__voltar"), seguir = bt("criacao-rodape__avancar"), salvar = bt("hda-criar__salvar"), concluir = bt("hda-criar__concluir");
      var travado = s.carregando || !!s.erroLeitura;
      if (voltar) voltar.disabled = travado || etapa === 0;
      var ultima = etapa === ETAPAS.length - 1;
      if (seguir) { seguir.disabled = travado || ultima; seguir.hidden = ultima; seguir.classList.toggle("r-botao--principal", !ultima); }
      if (salvar) { salvar.hidden = s.reabertura || !!s.modelo; salvar.disabled = travado; }
      /* O principal é o próximo passo: Continuar nas etapas, Concluir na
         revisão (e na criação rápida, que não tem etapas a preencher). */
      if (concluir) {
        concluir.disabled = travado; concluir.classList.toggle("r-botao--principal", ultima || !!s.modelo);
        /* No celular, Concluir antes da revisão sai do rodapé (ele cabe
           num toque só na última etapa); no computador continua ali. */
        concluir.classList.toggle("hda-criar__concluir--cedo", !ultima && !s.modelo && !s.reabertura);
      }
      var n = (pendencias || []).length;
      info.textContent = travado ? "" : n ? n + (n === 1 ? " pendência" : " pendências") + " para concluir." : s.registro ? "Gravada; as próximas gravações atualizam a mesma personagem." : "";
      info.className = "criacao-rodape__info t-mini" + (n ? " t-aviso" : "");
    }

    var m = UI().modal({
      titulo: titulo,
      classe: "criacao-janela hda-janela-criar " + (global.RAMAHdATela ? global.RAMAHdATela.classeTema() : ""),
      largo: true,
      conteudo: [corpo],
      podeFechar: function () {
        if (s.ocupado) return false;
        if (!sujo()) return true;
        UI().confirmar({ titulo: "Descartar o que mudou?", texto: s.registro || ctxFicha ? "O que foi mudado depois da última gravação se perde; a personagem fica como estava." : "Nada foi gravado: a personagem não será criada.", rotuloConfirmar: "Descartar", perigo: true })
          .then(function (ok) { if (ok) { inicial = foto(); m.fechar(); } });
        return false;
      },
      botoes: [
        { rotulo: "Voltar", classe: "r-botao--fantasma criacao-rodape__voltar", aoClicar: function () { irPara(etapaAtual() - 1); } },
        { rotulo: "Continuar", classe: "r-botao--principal criacao-rodape__avancar", aoClicar: function () { irPara(etapaAtual() + 1); } },
        { rotulo: "Salvar sem concluir", classe: "r-botao--fantasma hda-criar__salvar", aoClicar: function (f) { return gravar(f, false); } },
        { rotulo: "Concluir a criação", classe: "hda-criar__concluir", aoClicar: function (f) { return gravar(f, true); } },
      ],
    });
    /* O contexto completo ANTES do primeiro desenho (a campanha aparece
       logo na abertura). */
    ctxR.aplicarModelo = aplicarModelo;
    ctxR.modelo = function () { return s.modelo; };
    ctxR.modelos = modelos;
    ctxR.campanhas = !ctxFicha && !o.personagemId ? campanhas : null;
    ctxR.irPara = irPara;
    desenhar();

    /* Retomar da lista: lê a personagem incompleta (nada é gravado). */
    if (o.personagemId) {
      global.RAMAApi.lerPersonagem(o.personagemId).then(function (r) {
        s.carregando = false;
        if (!r || !r.ok || !r.dados || r.dados.tipoFicha !== "hda") { s.erroLeitura = "Não foi possível abrir a criação desta personagem. Feche e tente de novo."; desenhar(); return; }
        fichaR.nome = r.dados.nome || "";
        nomeInicial = nomeValido();
        fichaR.campanhaId = r.dados.campanhaId || "";
        fichaR.hda = R().normalizar(r.dados.hda);
        /* A leitura não traz o id dentro dos dados: o registro é o pedido. */
        s.registro = { id: o.personagemId };
        s.reabertura = !!fichaR.hda.criacao.concluida;
        fotoInicialDoBloco = JSON.parse(JSON.stringify(fichaR.hda));
        inicial = foto();
        desenhar();
      }, function () { s.carregando = false; s.erroLeitura = "Sem conexão: a criação não abriu. Feche e tente de novo."; desenhar(); });
    }

    /* ---------- a criação rápida (modelos do livro) ---------- */
    function aplicarModelo(chave) {
      var mod = modelos.filter(function (x) { return x.chave === chave; })[0];
      s.modelo = mod ? mod.chave : "";
      var tipo = fichaR.hda.tipo === "heroi" ? (mod ? mod.tipo : "principal") : fichaR.hda.tipo;
      if (mod) {
        fichaR.hda = MS().blocoDoModelo(mod, tipo);
        fichaR.hda.criacao.etapa = 0;
        if (!String(fichaR.nome || "").trim()) fichaR.nome = mod.nome;
      } else {
        fichaR.hda = R().fichaVazia();
        fichaR.hda.tipo = tipo;
      }
      desenhar();
    }
    return m;
  }
  function reabrir(ctx) { return abrir({ ctx: ctx }); }

  /* =================================================================
     AS ETAPAS (sobre o rascunho; a mesma interface do contexto da ficha)
     ================================================================= */

  /* Uma escolha entre poucas, em cartões: continua um botão de opção
     (setas do teclado, leitor de tela), com espaço para mostrar o que
     muda em cada uma. */
  function cartaoDeEscolha(grupo, marcado, aoEscolher, conteudo, valor) {
    return el("label.hda-escolha-cartao", {}, [
      el("input", { type: "radio", name: grupo, value: valor || null, checked: marcado, onchange: aoEscolher }),
      el("span.hda-escolha-cartao__texto", {}, conteudo),
    ]);
  }
  /* Espaços (ou pontos) usados: a bolinha cheia já foi, a vazia espera. */
  function espacosEm(usados, total, rotulo) {
    var n = Math.max(total, usados), v = [];
    for (var i = 0; i < n; i++) v.push(el("span.hda-espaco" + (i < usados ? ".hda-espaco--cheio" : "") + (i >= total ? ".hda-espaco--demais" : ""), { "aria-hidden": "true" }));
    return el("span.hda-espacos", {}, v.concat([el("span.hda-espacos__texto", { texto: rotulo })]));
  }

  /* ---------- 1. Quem é ---------- */
  function etapaIdentidade(ctx, b) {
    function campoTexto(chave, rotulo, area, limite, dica) {
      return UI().campo({ rotulo: rotulo, dica: dica || "", tipo: area ? "area" : null, linhas: area ? 3 : null, valor: b[chave], limite: limite || (area ? 2000 : 200), aoDigitar: true, aoMudar: function (v) { b[chave] = v; ctx.alterou(); } });
    }
    var z = (K().TAMANHO_POR_CHAVE || {})[b.tamanho] || {};
    var modelo = ctx.modelo ? ctx.modelo() : "";
    var mod = modelo && (ctx.modelos || []).filter(function (x) { return x.chave === modelo; })[0];
    return el("div.pilha", {}, [
      UI().campo({ rotulo: "Nome", valor: ctx.ficha.nome, limite: 80, dica: "Ex.: Marina Sopro-do-Norte", aoDigitar: true, aoMudar: function (v) { ctx.ficha.nome = v; ctx.alterou(); } }),
      mod ? null : campoTexto("conceito", "Conceito (quem é, numa frase)", false, 200, "Ex.: aprendiz de feiticeira que guarda tempestades em potes"),
      el("fieldset.hda-escolha-cartoes", {}, [el("legend", { texto: "Classificação (p. 16–17)" })].concat(CLASSIFICACOES.map(function (k) {
        var tk = M().TIPOS[k];
        return cartaoDeEscolha("hda-classificacao", b.tipo === k, function () { trocarClassificacao(ctx, k); }, [
          el("strong", { texto: tk.rotulo }),
          el("span.hda-escolha-cartao__coracoes", {}, Array.apply(null, Array(tk.saude)).map(function () { return T().coracao(true); }).concat([el("span.so-leitor", { texto: "saúde " + tk.saude })])),
          el("span.hda-dica", { texto: [tk.estados + " estado" + (tk.estados === 1 ? "" : "s"), tk.defeito ? "defeito" : "", tk.ph ? "pontos de Herói" : ""].filter(Boolean).join(" · ") }),
        ], k);
      }))),
      b.tipo !== "heroi" && ctx.aplicarModelo ? UI().campo({ rotulo: "Criação rápida do mestre: do livro", tipo: "selecao", valor: modelo, opcoes: [{ valor: "", rotulo: "Em branco, pelo assistente" }].concat((ctx.modelos || []).map(function (x) { return { valor: x.chave, rotulo: x.nome + " (" + M().TIPOS[x.tipo].rotulo.toLowerCase() + ", p. " + x.pagina + ")" }; })),
        aoMudar: function (v) { ctx.aplicarModelo(v); } }) : null,
      mod ? el("p.t-mini", { texto: "Atributos, proezas, tamanho e saúde do bloco da p. " + mod.pagina + ": a ficha fica pronta, sem as outras etapas; tudo continua editável depois." }) : null,
      ctx.campanhas && ctx.campanhas.length ? UI().campo({ rotulo: "Campanha", tipo: "selecao", valor: ctx.ficha.campanhaId, opcoes: [{ valor: "", rotulo: "Sem campanha (mesa local na ficha)" }].concat(ctx.campanhas.map(function (c) { return { valor: c.id, rotulo: c.nome + (c.sistema && c.sistema !== "hda" ? " (outro sistema: sem a Mesa de Ooo)" : "") }; })), aoMudar: function (v) { ctx.ficha.campanhaId = v; ctx.alterou(); } }) : null,
      !M().TIPOS[b.tipo].jogador && !mod ? el("p.t-mini", { texto: "Personagens do mestre não ganham pontos de Herói (p. 212)." }) : null,
      mod ? null : el("div.hda-criar__par", {}, [campoTexto("ocupacao", "Ocupação", false, 120, "O que faz da vida"), campoTexto("familia", "Família", false, 200, "Quem espera por ela em casa")]),
      mod ? null : el("div.hda-criar__campo-explicado", {}, [
        UI().campo({ rotulo: "Tamanho (p. 125–126)", tipo: "selecao", valor: b.tamanho, opcoes: K().TAMANHOS.map(function (t) { return { valor: t.chave, rotulo: t.nome }; }), aoMudar: function (v) { b.tamanho = v; mudou(ctx); } }),
        z.resumo ? el("p.hda-dica", { texto: z.resumo }) : null,
      ]),
      mod ? null : el("details.hda-criar__mais", {}, [
        el("summary", { texto: "Histórico, aparência e conhecidos (opcional)" }),
        campoTexto("historico", "Histórico", true, R().LIMITES_TEXTO.historico),
        campoTexto("aparencia", "Aparência", true, R().LIMITES_TEXTO.aparencia),
        campoTexto("conhecidos", "Personagens conhecidos", true, R().LIMITES_TEXTO.conhecidos),
      ]),
    ]);
  }
  function trocarClassificacao(ctx, v) {
    var b = blocoDe(ctx);
    var antes = M().TIPOS[b.tipo], depois = M().TIPOS[v];
    var perdas = [];
    if (antes.defeito && !depois.defeito && b.defeito) perdas.push("O defeito fica guardado, mas " + depois.rotulo.toLowerCase() + " não tem defeito: ele não vale enquanto a classificação for esta.");
    if (antes.ph && !depois.ph) perdas.push("Personagens do mestre não recebem os 5 pontos de Herói iniciais.");
    var aplicar = function () {
      b.tipo = v;
      if (v === "heroi" && ctx.modelo && ctx.modelo()) { ctx.aplicarModelo(""); blocoDe(ctx).tipo = "heroi"; }
      mudou(ctx);
    };
    if (!perdas.length) { aplicar(); return; }
    UI().confirmar({ titulo: "Mudar para " + depois.rotulo + "?", texto: perdas.join(" "), rotuloConfirmar: "Mudar" }).then(function (ok) { if (ok) aplicar(); else mudou(ctx); });
  }
  /* Um bloco do livro: as etapas de distribuição não se aplicam. */
  function etapaDoModelo(b) {
    var d = R().derivados(b);
    return el("div.pilha", {}, [
      el("p", { texto: "Esta personagem vem pronta de um bloco do livro: as etapas de distribuição não se aplicam." }),
      el("p.t-mini", { texto: "Atributos: " + M().ATRIBUTOS.filter(function (a) { return d.atributos[a] > M().BASE_ATRIBUTO; }).map(function (a) { return T().nomeAtributo(a) + " " + d.atributos[a]; }).join(" · ") + " · saúde " + d.saude.capacidade }),
    ]);
  }

  /* ---------- 2. Atributos ---------- */
  /* Mudar valores mostra antes as proezas que deixariam de caber. */
  function mudarAtributos(ctx, novos) {
    var b = blocoDe(ctx);
    var saem = [], perdeDestaque = [];
    M().ATRIBUTOS.forEach(function (a) {
      if (novos[a] === b.atributos[a]) return;
      var imp = R().impactoDeAtributo(b, a, novos[a]);
      imp.excedentes.forEach(function (x) { saem.push(x); });
      if (imp.perdeDestaque) perdeDestaque.push(T().nomeAtributo(a));
    });
    var aplicar = function () {
      var ids = saem.map(function (x) { return x.id; });
      b.atributos = Object.assign({}, b.atributos, novos);
      b.proezas = b.proezas.filter(function (p) { return ids.indexOf(p.id) < 0; });
      if (b.criacao.equipamentoInicial === "unico" && b.criacao.objetoUnico.atributo && novos[b.criacao.objetoUnico.atributo] <= M().BASE_ATRIBUTO) b.criacao.objetoUnico.atributo = "";
      ctx.ficha.hda = R().normalizar(b);
      mudou(ctx);
    };
    if (!saem.length) { aplicar(); return; }
    UI().confirmar({
      titulo: "Proezas que deixam de caber",
      texto: "Com essa mudança, sai" + (saem.length > 1 ? "m" : "") + ": " + saem.map(function (x) { return x.nome + (x.custo > 1 ? " (poderosa, 2 espaços)" : ""); }).join(", ") + ".",
      detalhe: perdeDestaque.length ? perdeDestaque.join(", ") + " deixa" + (perdeDestaque.length > 1 ? "m" : "") + " de estar em destaque." : "As outras escolhas continuam.",
      rotuloConfirmar: "Mudar e tirar", perigo: true,
    }).then(function (ok) { if (ok) aplicar(); else mudou(ctx); });
  }

  function etapaAtributos(ctx, b, pr) {
    var alternativa = b.modoCriacao === "alternativa";
    return el("div.pilha", {}, [
      el("fieldset.hda-escolha-cartoes.hda-escolha-cartoes--duas", {}, [el("legend", { texto: "Como distribuir" }),
        cartaoDeEscolha("hda-modo", !alternativa, function () { b.modoCriacao = "padrao"; mudou(ctx); }, [el("strong", { texto: "Padrão (p.\u00a019)" }), el("span.hda-dica", { texto: "Três atributos em 5, 4 e 3" })]),
        cartaoDeEscolha("hda-modo", alternativa, function () { b.modoCriacao = "alternativa"; mudou(ctx); }, [el("strong", { texto: "Alternativa (p.\u00a021)" }), el("span.hda-dica", { texto: "Seis pontos em dois a quatro atributos" })]),
      ]),
      alternativa ? atributosAlternativos(ctx, b) : atributosPadrao(ctx, b),
      erros(pr.por.atributos),
      el("p.hda-dica", { texto: "Cada ponto acima de 2 é um dado a mais nos testes e um espaço de proeza: 3 dá um, 4 dá dois, 5 dá três (e 6, com o mestre, quatro)." }),
    ]);
  }
  function atributosPadrao(ctx, b) {
    var slots = { 5: "", 4: "", 3: "" };
    M().ATRIBUTOS.forEach(function (a) { var v = b.atributos[a]; if (slots[v] === "") slots[v] = a; });
    function escolher(valor, a) {
      var novo = Object.assign({}, slots);
      [5, 4, 3].forEach(function (v) { if (v !== valor && novo[v] === a) novo[v] = slots[valor]; });
      novo[valor] = a;
      var mapa = {};
      M().ATRIBUTOS.forEach(function (x) { mapa[x] = M().BASE_ATRIBUTO; });
      [5, 4, 3].forEach(function (v) { if (novo[v]) mapa[novo[v]] = v; });
      mudarAtributos(ctx, mapa);
    }
    /* Três lugares e nove atributos: o próximo lugar vazio já vem
       marcado, e cada toque num atributo põe um valor (três toques e
       está feito). Para trocar, toque num lugar e depois no atributo. */
    var vazios = [5, 4, 3].filter(function (v) { return !slots[v]; });
    var lugar = ctx.lugar || vazios[0] || 0;
    function tocar(a) {
      var tem = [5, 4, 3].filter(function (v) { return slots[v] === a; })[0];
      if (!lugar) { if (tem) { ctx.lugar = tem; ctx.atualizar(["conteudo"]); } else UI().avisoAtencao("Os três lugares estão ocupados: toque num deles (5, 4 ou 3) e depois em " + T().nomeAtributo(a) + "."); return; }
      ctx.lugar = 0;
      if (tem !== lugar) escolher(lugar, a); else ctx.atualizar(["conteudo"]);
    }
    return el("div.hda-distribuir", {}, [
      el("div.hda-lugares", { role: "group", "aria-label": "Os três valores" }, [5, 4, 3].map(function (v) {
        var a = slots[v];
        return el("button.hda-lugar" + (a ? "" : ".hda-lugar--vazio"), { type: "button", "aria-pressed": String(lugar === v), "aria-label": "Lugar do " + v + ": " + (a ? T().nomeAtributo(a) : "vazio"), onclick: function () { ctx.lugar = lugar === v && a ? 0 : v; ctx.atualizar(["conteudo"]); } }, [
          a ? T().emblema(a, v) : el("span.hda-lugar__valor", { texto: String(v) }),
          el("span.hda-lugar__nome", { texto: a ? T().nomeAtributo(a) : "vazio" }),
        ]);
      })),
      el("p.hda-distribuir__guia", { role: "status", texto: lugar ? (slots[lugar] ? "Toque no atributo que fica com o " + lugar + " (os dois trocam de lugar)." : "Toque no atributo que fica com o " + lugar + ".") : "Tudo no lugar. Os outros seis ficam em 2." }),
      el("div.hda-tabuleiro-atributos", {}, K().ATRIBUTOS.map(function (a) {
        var v = b.atributos[a.chave], tem = v > M().BASE_ATRIBUTO;
        return el("button.hda-peca" + (tem ? ".hda-peca--posta" : ""), { type: "button", dataset: { atributo: a.chave }, "aria-label": a.nome + ", em " + v + (lugar && slots[lugar] !== a.chave ? ". Pôr o " + lugar + " aqui" : ""), onclick: function () { tocar(a.chave); } }, [
          T().glifo(a.chave),
          el("span.hda-peca__texto", {}, [el("strong", { texto: a.nome }), el("span.hda-dica", { texto: a.resumo })]),
          el("span.hda-peca__valor", { texto: String(v) }),
        ]);
      })),
    ]);
  }
  function atributosAlternativos(ctx, b) {
    var teto = b.mestreAutorizou6 ? 6 : 5;
    var extra = M().ATRIBUTOS.reduce(function (s, a) { return s + Math.max(0, b.atributos[a] - M().BASE_ATRIBUTO); }, 0);
    var destaques = M().ATRIBUTOS.filter(function (a) { return b.atributos[a] > M().BASE_ATRIBUTO; }).length;
    function passo(a, d) {
      var novo = Object.assign({}, b.atributos);
      novo[a] = Math.max(M().BASE_ATRIBUTO, Math.min(teto, novo[a] + d));
      if (novo[a] === b.atributos[a]) return;
      mudarAtributos(ctx, novo);
    }
    return el("div.pilha", {}, [
      el("p.hda-contador", { role: "status" }, [espacosEm(extra, 6, extra < 6 ? (6 - extra) + (extra === 5 ? " ponto para usar" : " pontos para usar") : "Os seis pontos foram usados"), el("span.hda-dica", { texto: destaques + " em destaque (de 2 a 4)" })]),
      el("div.hda-atributos-criacao", {}, K().ATRIBUTOS.map(function (a) {
        var v = b.atributos[a.chave];
        /* O nome e o controle (− valor +): sem espaço para os dois, o
           controle desce inteiro para a linha de baixo. */
        return el("div.hda-passo" + (v > M().BASE_ATRIBUTO ? ".hda-passo--destaque" : ""), { dataset: { atributo: a.chave } }, [
          T().glifo(a.chave),
          el("span.hda-passo__nome", { texto: a.nome, title: a.resumo }),
          el("span.hda-passo__controle", {}, [
            el("button.r-botao.r-botao--mini", { type: "button", texto: "−", "aria-label": "Diminuir " + a.nome, disabled: v <= M().BASE_ATRIBUTO, onclick: function () { passo(a.chave, -1); } }),
            el("strong.hda-passo__valor", { texto: String(v), "aria-live": "polite" }),
            el("button.r-botao.r-botao--mini", { type: "button", texto: "+", "aria-label": "Aumentar " + a.nome, disabled: v >= teto || extra >= 6, onclick: function () { passo(a.chave, 1); } }),
          ]),
        ]);
      })),
      el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: b.mestreAutorizou6, onchange: function (ev) {
        if (!ev.target.checked && M().ATRIBUTOS.some(function (a) { return b.atributos[a] > 5; })) {
          var novo = Object.assign({}, b.atributos);
          M().ATRIBUTOS.forEach(function (a) { if (novo[a] > 5) novo[a] = 5; });
          b.mestreAutorizou6 = false;
          mudarAtributos(ctx, novo);
          return;
        }
        b.mestreAutorizou6 = ev.target.checked; mudou(ctx);
      } }), el("span", { texto: "O mestre autorizou um atributo 6" })]),
    ]);
  }

  /* ---------- 3. Proezas e magia ---------- */
  function etapaProezas(ctx, b, pr) {
    var esp = R().espacos(b);
    var destaque = M().ATRIBUTOS.filter(function (a) { return b.atributos[a] > M().BASE_ATRIBUTO; });
    var daCriacao = b.proezas.filter(function (p) { return p.origem === "criacao"; });
    var orfas = daCriacao.filter(function (p) { var d = R().defProeza(b, p.chave); return !d || destaque.indexOf(p.atributo || d.atributo) < 0; });
    var mago = R().temProeza(b, "mago");
    var magicas = daCriacao.filter(function (p) { var d = R().defProeza(b, p.chave); return d && d.magica && p.chave !== "mago"; });
    return el("div.pilha", {}, [
      el("p.hda-dica", { texto: "Uma proeza normal ocupa um espaço; uma poderosa, dois. Ser mágica não muda o espaço." }),
      !destaque.length ? T().nada("As proezas moram nos atributos em destaque: escolha os atributos primeiro.", [T().botao("Ir para Atributos", function () { if (ctx.irPara) ctx.irPara(1); }, { mini: false })]) : null,
      el("div.hda-criar__grupos", {}, destaque.map(function (a) {
        var minhas = daCriacao.filter(function (p) { var d = R().defProeza(b, p.chave); return d && (p.atributo || d.atributo) === a; });
        var e = esp[a];
        return el("section.hda-grupo-proezas", {}, [
          el("header.hda-criar__grupo", {}, [
            T().emblema(a, b.atributos[a]), el("h4.hda-criar__grupo-nome", { texto: T().nomeAtributo(a) }),
            espacosEm(e.usados, e.total, e.usados > e.total ? "passou do limite" : e.livres ? e.livres + (e.livres === 1 ? " espaço livre" : " espaços livres") : "completo"),
          ]),
          minhas.length ? el("div.pilha", {}, minhas.map(function (p) { return proezaNaCriacao(ctx, b, p); })) : null,
          e.livres > 0 ? T().botao("+ Proeza de " + T().nomeAtributo(a), function () { FH().escolherProeza(ctx, a, { origem: "criacao" }); }, { mini: false, classe: "hda-vaga" }) : null,
        ]);
      })),
      orfas.length ? el("section.hda-grupo-proezas", {}, [
        el("h4.t-secao", { texto: "Sem atributo em destaque" }),
        el("p.hda-aviso", { texto: "Estas proezas são de atributos que deixaram de estar em destaque. Tire ou destaque o atributo de novo." }),
        el("div.pilha", {}, orfas.map(function (p) { return proezaNaCriacao(ctx, b, p); })),
      ]) : null,
      mago ? painelMago(ctx, b) : null,
      !mago && magicas.length ? el("p.t-mini", { texto: "Proezas mágicas (" + magicas.map(function (p) { return R().defProeza(b, p.chave).nome; }).join(", ") + ") funcionam sozinhas, mas não liberam a conjuração de encantamentos: isso exige Mago (p. 54, 82)." }) : null,
      erros(pr.por.proezas),
    ]);
  }
  function proezaNaCriacao(ctx, b, p) {
    var d = R().defProeza(b, p.chave) || { nome: p.chave, resumo: "" };
    return el("article.hda-proeza", { dataset: { proeza: p.chave } }, [
      el("header.hda-proeza__topo", {}, [el("strong", { texto: d.nome }), T().botao("Tirar", function () { b.proezas = b.proezas.filter(function (x) { return x.id !== p.id; }); mudou(ctx); }, { classe: "r-botao--fantasma", rotulo: "Tirar " + d.nome })]),
      el("div.hda-proeza__marcas", {}, FH().simbolos(Object.assign({}, d, { especificar: false })).concat([T().fonte(d.pagina)])),
      el("p", { texto: d.resumo }),
      d.especificar ? UI().campo({ rotulo: "Especificar: " + (d.especificacao || "o quê"), valor: p.especificacao, limite: 200, aoMudar: function (v) { p.especificacao = v; if (p.chave === "mago") escolaPelaEspecificacao(b, v); mudou(ctx); } }) : null,
    ]);
  }
  function escolaPelaEspecificacao(b, v) {
    var esc = K().ESCOLAS.filter(function (z) { return M().chaveDe(z.nome) === M().chaveDe(v); })[0];
    if (esc) b.magia.escola = esc.chave;
  }
  function painelMago(ctx, b) {
    var esc = (K().ESCOLA_POR_CHAVE || {})[b.magia.escola];
    return el("section.hda-grupo-proezas", {}, [
      el("header.hda-criar__grupo", {}, [el("h4.hda-criar__grupo-nome", { texto: "Magia" }), el("span.hda-dica", { texto: "Mago, p. 82–90" })]),
      UI().campo({ rotulo: "Escola", tipo: "selecao", valor: b.magia.escola, opcoes: [{ valor: "", rotulo: "—" }].concat(K().ESCOLAS.map(function (z) { return { valor: z.chave, rotulo: z.nome }; })), aoMudar: function (v) {
        b.magia.escola = v;
        var pm = b.proezas.filter(function (p) { return p.chave === "mago"; })[0];
        var z = (K().ESCOLA_POR_CHAVE || {})[v];
        if (pm && z) pm.especificacao = z.nome;
        mudou(ctx);
      } }),
      esc ? el("p.t-mini", { texto: esc.resumo + " Estados: " + esc.estados.map(function (k) { return T().nomeEstado(k); }).join(", ") + ". Escola oposta: " + (((K().ESCOLA_POR_CHAVE || {})[esc.oposta]) || {}).nome + "." }) : null,
      UI().campo({ rotulo: "Foco (o objeto mágico sem o qual não conjura)", valor: b.magia.foco.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { b.magia.foco.nome = v; ctx.alterou(); } }),
      el("p.t-mini", { texto: K().FOCO.resumo }),
    ]);
  }

  /* ---------- 4. Defeito ---------- */
  function etapaDefeito(ctx, b, pr) {
    var t = M().TIPOS[b.tipo];
    if (!t.defeito) return el("div.pilha", {}, [el("p", { texto: t.rotulo + " não tem defeito (p. 17). Pode seguir." }), b.defeito ? el("p.t-mini", { texto: "O defeito escolhido antes continua guardado, sem valer." }) : null]);
    var atual = b.defeito && b.defeito.tipo;
    var def = (K().DEFEITO_POR_CHAVE || {})[atual];
    /* Os defeitos Homebrew da conta (e os públicos) entram como cópia
       editável do defeito personalizado. */
    var H = HH();
    if (H && !H.pronta()) H.carregarBiblioteca().then(function () { if (H.daBiblioteca("defeito").length) ctx.atualizar(["conteudo"]); });
    var daBib = H ? H.daBiblioteca("defeito") : [];
    return el("div.pilha", {}, [
      el("p.t-mini", { texto: "Um defeito por personagem. Quando ele atrapalha de verdade — ou quando a personagem o enfrenta por um bem maior — o mestre dá um ponto de Herói (p. 26–28)." }),
      el("div.criacao-lista", { role: "radiogroup", "aria-label": "Defeito" }, K().DEFEITOS.map(function (d) {
        var sel = atual === d.chave && !(b.defeito && b.defeito.homebrewId);
        /* O que preencher aparece logo abaixo do defeito escolhido. */
        return [el("button.criacao-opcao" + (sel ? ".criacao-opcao--escolhida" : ""), { type: "button", role: "radio", "aria-checked": String(sel), onclick: function () {
          var antes = b.defeito || {};
          b.defeito = { tipo: d.chave, descricao: antes.tipo === d.chave ? antes.descricao : "", acao: d.parametroAcao && antes.tipo === d.chave ? antes.acao : "", nome: d.chave === "personalizado" ? (antes.nome || "") : "" };
          mudou(ctx);
        } }, [
          el("span.criacao-opcao__nome", { texto: d.nome }),
          el("span.criacao-opcao__texto", { texto: d.consequencia }),
          el("span.criacao-opcao__fonte", { texto: "p. " + d.pagina }),
        ]), sel ? detalheDoDefeito(ctx, b, def) : null];
      }).reduce(function (l, par) { return l.concat(par); }, [])),
      daBib.length ? el("div.pilha", {}, [el("h4.t-rotulo", { texto: "Da sua biblioteca (Homebrew)" }),
        el("div.criacao-lista", { role: "radiogroup", "aria-label": "Defeitos Homebrew" }, daBib.map(function (d) {
          var sel = !!(b.defeito && b.defeito.homebrewId && b.defeito.homebrewId === d.homebrewId);
          return el("button.criacao-opcao" + (sel ? ".criacao-opcao--escolhida" : ""), { type: "button", role: "radio", "aria-checked": String(sel), onclick: function () {
            b.defeito = { tipo: "personalizado", nome: d.nome, descricao: "", acao: "", gatilho: d.gatilho, consequencia: d.consequencia, enfrentamento: d.enfrentamento, homebrewId: d.homebrewId };
            mudou(ctx);
          } }, [
            el("span.criacao-opcao__nome", { texto: d.nome }),
            el("span.criacao-opcao__texto", { texto: d.consequencia }),
            el("span.criacao-opcao__fonte", { texto: "Homebrew" }),
          ]);
        })), b.defeito && b.defeito.homebrewId ? detalheDoDefeito(ctx, b, def) : null]) : b.defeito && b.defeito.homebrewId ? detalheDoDefeito(ctx, b, def) : null,
      erros(pr.por.defeito),
    ]);
  }
  function detalheDoDefeito(ctx, b, def) {
    return def ? el("div.pilha.hda-defeito", {}, [
        def.chave === "personalizado" ? UI().campo({ rotulo: "Nome do defeito", valor: b.defeito.nome, limite: 80, aoDigitar: true, aoMudar: function (v) { b.defeito.nome = v; ctx.alterou(); } }) : null,
        def.parametroAcao ? UI().campo({ rotulo: def.parametro, tipo: "selecao", valor: b.defeito.acao, opcoes: [{ valor: "", rotulo: "—" }].concat(K().ACOES.map(function (a) { return { valor: a.chave, rotulo: a.nome }; })), aoMudar: function (v) { b.defeito.acao = v; mudou(ctx); } })
          : UI().campo({ rotulo: def.parametro, valor: b.defeito.descricao, limite: 600, aoDigitar: true, aoMudar: function (v) { b.defeito.descricao = v; ctx.alterou(); } }),
        def.chave === "personalizado" ? el("div.pilha", {}, [
          UI().campo({ rotulo: "Gatilho (quando atrapalha)", tipo: "area", linhas: 2, valor: b.defeito.gatilho, limite: 400, aoDigitar: true, aoMudar: function (v) { b.defeito.gatilho = v; ctx.alterou(); } }),
          UI().campo({ rotulo: "Consequência", tipo: "area", linhas: 2, valor: b.defeito.consequencia, limite: 400, aoDigitar: true, aoMudar: function (v) { b.defeito.consequencia = v; ctx.alterou(); } }),
          UI().campo({ rotulo: "Enfrentar (o que rende o ponto de Herói)", tipo: "area", linhas: 2, valor: b.defeito.enfrentamento, limite: 400, aoDigitar: true, aoMudar: function (v) { b.defeito.enfrentamento = v; ctx.alterou(); } }),
        ]) : el("dl.hda-dl", {}, [
          el("dt", { texto: "Gatilho" }), el("dd", { texto: def.gatilho }),
          el("dt", { texto: "Consequência" }), el("dd", { texto: def.consequencia }),
          el("dt", { texto: "Enfrentar" }), el("dd", { texto: def.enfrentamento + " → +1 ponto de Herói" }),
        ]),
      ]) : null;
  }

  /* ---------- 5. Equipamento ---------- */
  function etapaEquipamento(ctx, b, pr) {
    var cr = b.criacao;
    var destaque = M().ATRIBUTOS.filter(function (a) { return b.atributos[a] > M().BASE_ATRIBUTO; });
    var unico = cr.equipamentoInicial === "unico";
    return el("div.pilha", {}, [
      el("fieldset.hda-escolha-cartoes.hda-escolha-cartoes--duas", {}, [el("legend", { texto: "Objetos iniciais (p. 29)" }),
        cartaoDeEscolha("hda-equip", !unico, function () { cr.equipamentoInicial = "um-por-atributo"; mudou(ctx); }, [el("strong", { texto: "Vários objetos" }), el("span.hda-dica", { texto: "Um para cada atributo em destaque, com +1 nas ações dele" })]),
        cartaoDeEscolha("hda-equip", unico, function () { cr.equipamentoInicial = "unico"; mudou(ctx); }, [el("strong", { texto: "Um objeto especial" }), el("span.hda-dica", { texto: "Um só, com +2 num atributo em destaque" })]),
      ]),
      unico ? el("div.faixa", {}, [
        UI().campo({ rotulo: "Atributo", tipo: "selecao", valor: cr.objetoUnico.atributo, opcoes: [{ valor: "", rotulo: "—" }].concat(destaque.map(function (a) { return { valor: a, rotulo: T().nomeAtributo(a) }; })), aoMudar: function (v) { cr.objetoUnico.atributo = v; mudou(ctx); } }),
        UI().campo({ rotulo: "Nome do objeto", valor: cr.objetoUnico.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { cr.objetoUnico.nome = v; ctx.alterou(); } }),
      ]) : el("div.hda-criar__grupos", {}, destaque.map(function (a) {
        var o = cr.objetos[a] || (cr.objetos[a] = { nome: "", acoes: [] });
        var acoesDoAtributo = K().ACOES.filter(function (x) { return x.atributo === a; });
        return el("section.hda-grupo-proezas", {}, [
          el("header.hda-criar__grupo", {}, [T().glifo(a), el("h4.hda-criar__grupo-nome", { texto: "+1 em " + T().nomeAtributo(a) })]),
          UI().campo({ rotulo: "Objeto de " + T().nomeAtributo(a), valor: o.nome, limite: 120, dica: "Ex.: espada, mochila, violão", aoDigitar: true, aoMudar: function (v) { o.nome = v; ctx.alterou(); } }),
          acoesDoAtributo.length ? el("fieldset.hda-marcas-cx", {}, [el("legend", { texto: "Em que ações ajuda? Sem marcar, o mestre decide." })].concat(acoesDoAtributo.map(function (x) {
            return el("label.hda-marca-cx", {}, [el("input", { type: "checkbox", checked: (o.acoes || []).indexOf(x.chave) >= 0, onchange: function (ev) { o.acoes = (o.acoes || []).filter(function (k) { return k !== x.chave; }); if (ev.target.checked) o.acoes.push(x.chave); ctx.alterou(); } }), el("span", { texto: x.nome })]);
          }))) : null,
        ]);
      })),
      el("section.hda-grupo-proezas", {}, [
        el("header.hda-criar__grupo", {}, [el("h4.hda-criar__grupo-nome", { texto: "O resto da mochila" }), el("span.hda-dica", { texto: "sem bônus, só história" })]),
        cr.narrativos.length ? el("ul.hda-narrativos", {}, cr.narrativos.map(function (n, i) {
          return el("li", {}, [el("span", { texto: n }), T().botao("Tirar", function () { cr.narrativos.splice(i, 1); mudou(ctx); }, { classe: "r-botao--fantasma", rotulo: "Tirar " + n })]);
        })) : null,
        cr.narrativos.length < 12 ? novoNarrativo(ctx, cr) : el("p.hda-dica", { texto: "A mochila está cheia (12 objetos)." }),
      ]),
      el("p.t-mini", { texto: "Os objetos entram na ficha ao concluir a criação. Na ficha, cada um tem posse (disponível), uso (em uso) e as ações em que ajuda." }),
      erros(pr.por.equipamento),
    ]);
  }

  /* Escrever e pôr na mochila, sem abrir outra janela por cima. */
  function novoNarrativo(ctx, cr) {
    var texto = ctx.narrativo || "";
    function por() {
      var t = texto.trim().slice(0, 120);
      if (!t) return;
      ctx.narrativo = ""; cr.narrativos.push(t); mudou(ctx);
    }
    var linha = el("div.hda-narrativo-novo", { onkeydown: function (ev) { if (ev.key === "Enter" && ev.target.tagName === "INPUT") { ev.preventDefault(); por(); } } }, [
      UI().campo({ rotulo: "Objeto narrativo", valor: texto, limite: 120, dica: "Ex.: mapa amassado, foto da família", aoDigitar: true, aoMudar: function (v) { texto = v; ctx.narrativo = v; } }),
      T().botao("Pôr na mochila", por, { mini: false }),
    ]);
    return linha;
  }

  /* ---------- 6. Revisão ---------- */
  function etapaRevisao(ctx, b, pr) {
    var destaque = M().ATRIBUTOS.filter(function (a) { return R().derivados(b).atributos[a] > M().BASE_ATRIBUTO; });
    var t = M().TIPOS[b.tipo];
    var modelo = ctx.modelo && ctx.modelo();
    var objetos = modelo ? b.equipamento : R().objetosIniciais(R().normalizar(b));
    var proezas = modelo ? R().proezasAtivas(b) : b.proezas.filter(function (p) { return p.origem === "criacao"; });
    function bloco(titulo, chave, conteudo) {
      var i = ETAPAS.map(function (e) { return e.chave; }).indexOf(chave);
      return el("section.criacao-revisao__bloco.hda-revisao__bloco", {}, [
        el("header.hda-criar__grupo", {}, [el("h4.hda-criar__grupo-nome", { texto: titulo }), modelo && chave !== "identidade" ? null : T().botao("Editar", function () { if (ctx.irPara) ctx.irPara(i); }, { rotulo: "Editar " + titulo, classe: "r-botao--fantasma" })]),
        conteudo,
        modelo ? null : erros(chave === "identidade" && !String(ctx.ficha.nome || "").trim() ? ["Falta o nome."] : titulo === "Magia" ? null : pr.por[chave]),
      ]);
    }
    return el("div.hda-criar__revisao", {}, [
      bloco("Quem é", "identidade", el("p", { texto: (String(ctx.ficha.nome || "").trim() || "(sem nome)") + " · " + t.rotulo + " · " + M().TAMANHOS[R().tamanhoAtual(b)].rotulo + (b.conceito ? " · " + b.conceito : "") })),
      bloco("Atributos", "atributos", el("p", { texto: destaque.map(function (a) { return T().nomeAtributo(a) + " " + R().derivados(b).atributos[a]; }).join(" · ") || "Nenhum em destaque" })),
      bloco("Proezas", "proezas", proezas.length ? el("ul", {}, proezas.map(function (p) { var d = R().defProeza(b, p.chave) || { nome: p.chave }; return el("li", { texto: d.nome + (p.especificacao ? " (" + p.especificacao + ")" : "") + (d.poderosa || d.magica ? " — " + [d.poderosa ? "poderosa" : "", d.magica ? "mágica" : ""].filter(Boolean).join(" e ") : "") }); })) : el("p.t-mini", { texto: "Nenhuma." })),
      R().temProeza(b, "mago") ? bloco("Magia", "proezas", el("p", { texto: "Escola: " + (((K().ESCOLA_POR_CHAVE || {})[b.magia.escola]) || { nome: "—" }).nome + " · foco: " + (b.magia.foco.nome || "—") })) : null,
      t.defeito && !modelo ? bloco("Defeito", "defeito", el("p", { texto: b.defeito ? FH().defeitoTexto(b.defeito) : "—" })) : null,
      bloco("Equipamento", "equipamento", objetos.length ? el("ul", {}, objetos.map(function (it) { return el("li", { texto: it.nome + (it.bonus ? " (+" + it.bonus + (it.atributo ? " em " + T().nomeAtributo(it.atributo) : "") + ")" : it.tipo === "narrativo" ? " (narrativo)" : "") }); })) : el("p.t-mini", { texto: "Nenhum." })),
      el("div.hda-conclusao", {}, [
        T().figura("ficha/bmo.svg", "hda-conclusao__bmo"),
        el("p", { texto: modelo ? "Ao concluir, a personagem do livro entra pronta, sem as etapas." : b.criacao.beneficiosAplicados ? "Os benefícios iniciais já foram aplicados: concluir de novo só atualiza o que a criação define (estado da sessão, XP e compras ficam como estão)." : (t.ph ? "Ao concluir: os objetos entram na ficha e a personagem recebe 5 pontos de Herói (uma vez só)." : "Ao concluir: os objetos entram na ficha.") }),
        pr.avisos.length && !modelo ? el("p.t-mini", { texto: pr.avisos.join(" · ") }) : null,
      ]),
    ]);
  }

  global.RAMAHdACriar = { abrir: abrir, reabrir: reabrir, problemas: problemas, ETAPAS: ETAPAS, emAndamento: emAndamento, rotuloDaLista: rotuloDaLista };
})(window);
