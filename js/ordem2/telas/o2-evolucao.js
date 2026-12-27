/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · progressão
   A tabela do Playtest Gamma (p. 110) é o padrão; "por marcos" é uma
   regra experimental do R.A.M.A., à escolha da mesa
   ---------------------------------------------------------------------
   Um caminho só para o nível mudar depois da criação: as operações da
   mesa (js/ordem2/evolucao.js). Nada aqui escreve em `nivel`.

     no topo da ficha   ao lado do NÍVEL: "Ver progressão" ou a ação
                        pendente ("Escolher melhoria para o nível 4")
     aba Evolução       nível atual e próximo, o estado e UMA ação
                        principal; a escolha com prévia específica
                        ("Mente d8 → d10", "PV máx. 16 → 18; PV atuais
                        continuam 9"); a trilha 1–10 em lista; o
                        histórico com desfazer (o último aplicável); o
                        modo (ficha avulsa) e o NEX em detalhes
     na mesa do Mestre  liberar o marco, aprovar/recusar a habilidade,
                        cancelar o marco, definir nível (livre), desfazer;
                        e a configuração da campanha

   Quem não pode agir vê o estado, sem controles. Ficha vinculada a uma
   campanha que ainda carrega (ou que não abriu a mesa de Ordem II) não
   ganha controles locais.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function UI() { return global.RAMAUI; }
  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function T() { return global.RAMAOrdem2Tela; }
  function J() { return global.RAMAOrdem2Jogo; }
  function EV() { return global.RAMAOrdem2Evolucao; }
  function botao(t, fn, o) { return T().botao(t, fn, o); }
  function linha(t) { return el("p.t-mini", { texto: t }); }
  function data(q) { return String(q || "").slice(0, 10).split("-").reverse().join("/"); }
  var SELO = "Progressão experimental do RAMA";

  /* =================================================================
     O CONTEXTO: quem pode o quê nesta ficha, agora
     ================================================================= */
  function contexto(ctx) {
    var x = ctx.ficha.ordem2;
    var m = J().modo(ctx);
    var vinculada = !!(ctx.ficha.campanhaId);
    var bloqueado = vinculada && (m === "carregando" || m === "outra");
    var e = m === "carregando" ? null : J().estado(ctx);
    var cfg = EV().configDaMesa(e || {});
    var mestre = m === "campanha" && J().ehMestre(ctx);
    var local = m === "local";
    var dono = ctx.podeEditar();
    return {
      x: x, evo: x.evolucao, cfg: cfg, modo: m, bloqueado: bloqueado, local: local, campanha: m === "campanha",
      mestre: mestre, dono: dono,
      /* quem conduz o marco (subir, definir, cancelar, desfazer) */
      conduz: !bloqueado && (local ? dono : mestre),
      /* quem escolhe a melhoria */
      escolhe: !bloqueado && (dono || mestre),
    };
  }
  function pid(ctx) { return J().pid(ctx); }
  /* Uma ação de progressão. Um rádio ou campo desta aba com foco faz a
     ficha achar que há edição em curso e não recarregar a versão do
     servidor: o foco sai dele antes e vai para o estado depois. */
  function operar(ctx, op, opcoes) {
    var a = document.activeElement;
    if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && a.closest(".o2-evolucao")) a.blur();
    return J().operar(ctx, op, opcoes).then(function (r) {
      setTimeout(function () { var e = document.querySelector(".o2-evo-topo__estado"); if (e && r && r.ok !== false) e.focus(); }, 400);
      return r;
    });
  }
  function irParaAba(ctx) { if (ctx.irParaAba) ctx.irParaAba("evolucao"); }

  /* A revisão mexe na ficha: só quem pode editá-la. */
  function ctxPodeRevisar(c) { return c.dono; }
  /* O estado em uma frase, e a ação principal. */
  function situacao(c) {
    var x = c.x, p = c.evo.pendente;
    if (c.bloqueado) return { texto: c.modo === "carregando" ? "Abrindo a mesa da campanha…" : "A campanha desta ficha não abriu a mesa de Ordem II: a progressão fica parada até ela abrir.", acao: null };
    if (p && p.proposta) return { texto: "Nível " + p.nivelAntes + " → " + p.nivelDepois + " · Aguardando aprovação do Mestre (" + p.proposta.rotulo + ").", acao: null, pendente: true };
    if (p) return { texto: "Nível " + p.nivelAntes + " → " + p.nivelDepois + " · " + (p.config.modo === "gamma" ? K().NIVEIS[p.nivelDepois].nome : "Escolher uma melhoria") + ".", acao: c.escolhe ? (p.config.modo === "gamma" ? "Fazer as escolhas do nível " : "Escolher melhoria para o nível ") + p.nivelDepois : null, pendente: true };
    if (x.nivel >= 10) return { texto: "Nível máximo atingido.", acao: null };
    if (c.cfg.modo === "livre") return { texto: c.local ? "Modo livre: você define o nível (fica registrado, sem ganhos automáticos)." : "Modo livre: o Mestre define o nível.", acao: null };
    if (c.cfg.modo === "gamma") {
      if (x.progressao !== "gamma") return { texto: "Esta ficha é de antes do Playtest Gamma e continua valendo como está. Para subir pela tabela nova, faça a revisão assistida.", acao: c.escolhe && ctxPodeRevisar(c) ? "Revisar a ficha…" : null, revisar: true };
      var prox = "Próximo nível: " + K().NIVEIS[x.nivel + 1].nome.toLowerCase() + ".";
      if (c.local) return { texto: prox + " Suba quando a missão terminar.", acao: c.conduz ? "Subir ao nível " + (x.nivel + 1) : null };
      return { texto: prox + (c.mestre ? " Libere ao fim da missão." : " O Mestre libera ao fim da missão."), acao: c.mestre ? "Liberar o nível " + (x.nivel + 1) : null };
    }
    if (c.local) return { texto: "Por marcos: quando a história pedir, suba de nível e escolha uma melhoria.", acao: c.conduz ? "Subir de nível" : null };
    return { texto: c.mestre ? "Por marcos: libere o marco quando a história pedir." : "Aguardando o próximo marco do Mestre.", acao: c.mestre ? "Liberar o marco (nível " + x.nivel + " → " + (x.nivel + 1) + ")" : null };
  }

  /* =================================================================
     NO TOPO E NA ABA FICHA
     ================================================================= */
  function acaoNoTopo(ctx) {
    var c = contexto(ctx), s = situacao(c);
    var rot = s.pendente && s.acao ? s.acao : "Ver progressão";
    return el("button.o2-nivel__acao" + (s.pendente ? ".o2-nivel__acao--pendente" : ""), { type: "button", onclick: function () { irParaAba(ctx); } }, [el("span", { texto: rot })]);
  }
  function cartao(ctx) {
    var c = contexto(ctx), s = situacao(c), x = c.x;
    return el("section.o2-evo-cartao", { "aria-label": "Nível e progressão" }, [
      el("p.o2-evo-cartao__niveis", {}, [el("strong", { texto: "Nível " + x.nivel }), el("span", { texto: x.nivel < 10 ? " · próximo: " + (x.nivel + 1) : " · máximo" })]),
      el("p.t-mini", { texto: s.texto }),
      botao(s.pendente && s.acao ? s.acao : "Ver progressão", function () { irParaAba(ctx); }, { classe: s.pendente ? "r-botao--principal" : "" }),
    ]);
  }

  /* =================================================================
     A ABA EVOLUÇÃO
     ================================================================= */
  function aba(ctx) {
    var c = contexto(ctx);
    if (c.modo === "carregando" && ctx.ficha.campanhaId) return UI().carregando("Abrindo a mesa", { forma: "painel", secoes: 1, tamanho: "curto" });
    var x = c.x, s = situacao(c);
    var partes = [];
    partes.push(el("section.o2-evo-topo", { "aria-label": "Situação" }, [
      el("div.o2-evo-topo__niveis", {}, [
        el("div.o2-evo-nivel", {}, [el("span.o2-evo-nivel__rotulo", { texto: "Nível atual" }), el("span.o2-evo-nivel__valor", { texto: String(x.nivel) })]),
        el("div.o2-evo-nivel", {}, [el("span.o2-evo-nivel__rotulo", { texto: "Próximo" }), el("span.o2-evo-nivel__valor", { texto: x.nivel < 10 ? String(x.nivel + 1) : "—" })]),
      ]),
      el("p.o2-evo-topo__estado", { role: "status", tabindex: "-1", texto: s.texto }),
      acaoPrincipal(ctx, c, s),
    ]));
    if (c.evo.pendente && !c.evo.pendente.proposta && c.escolhe && !c.bloqueado) partes.push(c.evo.pendente.config.modo === "gamma" ? escolhaGamma(ctx, c) : escolha(ctx, c));
    partes.push(pendencias(ctx, c));
    if (c.evo.pendente && c.mestre) partes.push(el("div.faixa", {}, [
      c.evo.pendente.proposta ? botao("Aprovar a habilidade", function () { operar(ctx, { tipo: "aprovarHabilidade", personagem: pid(ctx), pendente: c.evo.pendente.id }); }, { classe: "r-botao--principal" }) : null,
      c.evo.pendente.proposta ? botao("Recusar (volta para a escolha)", function () { operar(ctx, { tipo: "aprovarHabilidade", personagem: pid(ctx), pendente: c.evo.pendente.id, aprovar: false }); }) : null,
      botao("Cancelar o marco", function () { cancelar(ctx, c); }),
    ]));
    if (c.evo.pendente && c.local && c.conduz) partes.push(el("div.faixa", {}, [botao("Cancelar o marco (volta ao nível " + c.evo.pendente.nivelAntes + ", sem ganhos)", function () { cancelar(ctx, c); })]));
    if (R().presetDesatualizado(x) && ctx.podeEditar() && !c.bloqueado) partes.push(el("div.o2-aviso", {}, [el("span", { texto: "Os dados da ficha pronta mudaram depois da cópia. " }), botao("Ver a atualização…", function () { abrirAtualizacao(ctx); })]));
    partes.push(trilha(ctx, c));
    partes.push(historico(ctx, c));
    partes.push(modo(ctx, c));
    partes.push(UI().recolhivel({ titulo: "NEX (anotação)", conteudo: el("div.pilha", {}, [
      linha("NEX não existe nos playtests: fica como anotação, sem efeito nas regras."),
      UI().campo({ rotulo: "NEX (anotação)", valor: c.evo.nex, limite: 20, desabilitado: !(ctx.podeEditar() || c.mestre) || c.bloqueado, aoMudar: function (v) { operar(ctx, { tipo: "nex", valor: v }, { silencioso: true }); } }),
    ]) }));
    return el("div.o2-aba.o2-evolucao", {}, partes);
  }

  /* Atualizar da ficha pronta: só com prévia e confirmação; os registros
     de evolução ficam (v9.2). */
  function abrirAtualizacao(ctx) {
    var x = ctx.ficha.ordem2;
    var p = EV().previaAtualizacao(x);
    if (!p.ok) { UI().avisoAtencao(p.motivo); return; }
    UI().modal({ titulo: "Atualizar da ficha pronta", classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      linha("Os valores impressos passam para a versão nova. Registros de evolução, histórico, dano, lesões e itens ficam como estão; a mudança vai para o histórico."),
      p.diferencas.length ? el("ul", {}, p.diferencas.map(function (t) { return el("li", { texto: t }); })) : linha("Sem diferenças nos números."),
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Atualizar", classe: "r-botao--principal", aoClicar: function (f) { var r = EV().aplicarAtualizacao(x, true); f(); if (!r.ok) { UI().avisoAtencao(r.motivo); return; } ctx.alterou(); ctx.redesenhar(); UI().avisoOk("Ficha atualizada; registros preservados."); } }] });
  }

  function acaoPrincipal(ctx, c, s) {
    var x = c.x;
    if (!s.acao || c.bloqueado) return null;
    if (c.evo.pendente) return botao(s.acao, function () { var alvo = document.getElementById("o2-evo-escolha"); if (alvo) { alvo.scrollIntoView({ block: "start" }); var f = alvo.querySelector("input, select, button"); if (f) f.focus(); } }, { classe: "r-botao--principal", grande: true });
    if (s.revisar) return botao(s.acao, function () { global.RAMAOrdem2Revisao.abrir(ctx); }, { classe: "r-botao--principal", grande: true });
    return botao(s.acao, function () {
      UI().confirmar({ titulo: s.acao, texto: "Nível " + x.nivel + " → " + (x.nivel + 1) + ". O nível só muda quando as escolhas forem confirmadas; cancelar não concede nada.", rotuloConfirmar: c.local ? "Subir" : "Liberar" }).then(function (ok) { if (ok) operar(ctx, { tipo: "subirNivel", personagem: pid(ctx), nivelAntes: x.nivel }); });
    }, { classe: "r-botao--principal", grande: true });
  }
  function cancelar(ctx, c) {
    UI().confirmar({ titulo: "Cancelar o marco", texto: "Volta ao estado anterior, sem conceder nada.", rotuloConfirmar: "Cancelar o marco" }).then(function (ok) { if (ok) operar(ctx, { tipo: "cancelarSubida", personagem: pid(ctx), pendente: c.evo.pendente.id }); });
  }

  /* A escolha: opções legíveis, prévia específica, indisponível com o
     motivo escrito na própria opção. */
  function escolha(ctx, c) {
    var x = c.x, pend = c.evo.pendente, cfg = pend.config;
    /* v9.4: um catálogo só — as de perfil com o efeito mais recente. */
    var st = { tipo: "", chave: "", habilidade: { ref: "", nome: "", texto: "" } };
    var area = el("div.pilha");
    var raiz = el("section.o2-evo-escolha", { id: "o2-evo-escolha", "aria-label": "Escolher uma melhoria" }, [area]);
    function opcao(tipo, chave, rotulo, desc) {
      var pv = EV().previa(x, { tipo: tipo, chave: chave, habilidade: st.habilidade }, cfg);
      var marcado = st.tipo === tipo && (st.chave === chave || tipo === "pv" || tipo === "pd");
      var id = "o2-op-" + tipo + "-" + String(chave).replace(/[^a-z0-9]/gi, "");
      return el("label.o2-evo-opcao" + (pv.ok ? "" : ".o2-evo-opcao--indisponivel"), { for: id }, [
        el("input", { type: "radio", name: "o2-evo-op", id: id, checked: marcado, disabled: !pv.ok, onchange: function () { st.tipo = tipo; st.chave = chave; desenhar(id); } }),
        el("span.o2-evo-opcao__texto", {}, [el("strong", { texto: rotulo }), el("span.t-mini", { texto: pv.ok ? " — " + pv.rotulo : " — indisponível: " + pv.motivo }), desc ? el("span.t-mini", { texto: " " + desc }) : null]),
      ]);
    }
    function desenhar(foco) {
      var pv = st.tipo ? EV().previa(x, st, cfg) : null;
      var pericias = x.base.pericias.map(function (p) { var k = EV().chaveDaPericia(p); var q = EV().previa(x, { tipo: "pericia", chave: k }, cfg); return { valor: k, rotulo: R().nomeDaPericia(x, p) + (q.ok ? ": " + q.rotulo.split(": ").slice(1).join(": ") : " d" + EV().permanentePericia(x, p) + " — no teto (d" + cfg.teto + ")"), ok: q.ok }; });
      U.trocar(area, [
        el("h3.o2-tag-titulo", { texto: "Nível " + pend.nivelAntes + " → " + pend.nivelDepois + " · Escolher uma melhoria" }),
        linha(SELO + ": uma melhoria por marco. Os passos param no teto d" + cfg.teto + " (o valor permanente, sem bônus temporários) e nunca chegam a d20; aumentar um máximo não recupera os pontos atuais."),
        el("fieldset.o2-evo-grupo", {}, [el("legend", { texto: "Atributo (+1 passo)" })].concat(K().ORDEM_ATRIBUTOS.map(function (k) { return opcao("atributo", k, K().ATRIBUTOS[k].nome); }))),
        el("fieldset.o2-evo-grupo", {}, [
          el("legend", { texto: "Perícia (+1 passo)" }),
          UI().campo({ rotulo: "Perícia", tipo: "selecao", valor: st.tipo === "pericia" ? st.chave : "", opcoes: [{ valor: "", rotulo: "Escolha uma perícia…" }].concat(pericias.map(function (p) { return { valor: p.valor, rotulo: p.rotulo }; })), aoMudar: function (v) { var p = pericias.filter(function (q) { return q.valor === v; })[0]; if (p && !p.ok) { UI().avisoAtencao("Essa perícia já está no teto."); return; } st.tipo = v ? "pericia" : ""; st.chave = v; desenhar(); } }),
        ]),
        el("fieldset.o2-evo-grupo", {}, [el("legend", { texto: "Recursos" }), opcao("pv", "", "+" + cfg.pvPorEscolha + " PV máximos"), opcao("pd", "", "+" + cfg.pdPorEscolha + " PD máximos")]),
        el("fieldset.o2-evo-grupo", {}, [
          el("legend", { texto: "Habilidade" + (c.local || c.mestre ? "" : " (o Mestre aprova)") }),
          el("label.r-marca", {}, [el("input", { type: "radio", name: "o2-evo-op", checked: st.tipo === "habilidade", onchange: function () { st.tipo = "habilidade"; st.chave = ""; desenhar(); } }), el("span", { texto: "Uma habilidade nova" })]),
          st.tipo === "habilidade" ? el("div.o2-criar__campos", {}, [
            UI().campo({ rotulo: "Do catálogo", tipo: "selecao", valor: st.habilidade.ref, opcoes: [{ valor: "", rotulo: "Uma personalizada…" }].concat(habilidadesParaEscolher(x)), aoMudar: function (v) { st.habilidade.ref = v; desenhar(); } }),
            !st.habilidade.ref ? UI().campo({ rotulo: "Nome", valor: st.habilidade.nome, limite: 80, aoDigitar: true, aoMudar: function (v) { st.habilidade.nome = v; } }) : null,
            !st.habilidade.ref ? UI().campo({ rotulo: "Efeito", tipo: "area", linhas: 2, valor: st.habilidade.texto, limite: 1200, aoDigitar: true, aoMudar: function (v) { st.habilidade.texto = v; } }) : null,
            st.habilidade.ref ? linha(K().HABILIDADES[st.habilidade.ref].texto + (K().HABILIDADES[st.habilidade.ref].motor ? " (com automação)" : "")) : linha("Uma personalizada só automatiza o que estiver estruturado; o resto é narrativo."),
          ]) : null,
        ]),
        pv ? (pv.ok ? el("p.o2-antes-depois", { role: "status", texto: "Prévia: " + pv.rotulo + (pv.precisaAprovar && !(c.local || c.mestre) ? " — vai para a aprovação do Mestre" : "") }) : el("p.o2-motivo", { role: "status", texto: pv.motivo })) : linha("Escolha uma opção para ver a prévia."),
        botao(st.tipo === "habilidade" && !(c.local || c.mestre) ? "Propor ao Mestre" : "Confirmar a melhoria", function () {
          var v = EV().previa(x, st, cfg);
          if (!v.ok) { UI().avisoAtencao(v.motivo); return; }
          operar(ctx, { tipo: "escolherMelhoria", pendente: pend.id, escolha: { tipo: st.tipo, chave: st.chave, habilidade: st.habilidade } });
        }, { classe: "r-botao--principal", motivo: !st.tipo ? "Escolha uma opção." : "" }),
      ]);
      if (foco) { var f = document.getElementById(foco); if (f) f.focus(); }
    }
    desenhar();
    return raiz;
  }

  /* O nível pela tabela do Gamma (p. 110): PV e PD da natureza, o patamar
     e o ganho do nível. A prévia vem do motor; nada muda até confirmar. */
  function habilidadesParaEscolher(x) {
    return Object.keys(K().HABILIDADES).filter(function (k) { return k.indexOf("voc_") !== 0 && ["impeto", "avaliacao", "prontidao"].indexOf(k) < 0 && !x.habilidades.some(function (y) { return y.ref === k; }); })
      .map(function (k) { return { valor: k, rotulo: K().HABILIDADES[k].nome + (K().HABILIDADES[k].ficha ? " (" + K().HABILIDADES[k].ficha + ")" : "") }; });
  }
  function campoHabilidade(x, h, mudou) {
    return el("div.o2-criar__campos", {}, [
      UI().campo({ rotulo: "Habilidade", tipo: "selecao", valor: h.ref, ajuda: "As das fichas prontas, ou uma combinada com o Mestre.", opcoes: [{ valor: "", rotulo: "Personalizada…" }].concat(habilidadesParaEscolher(x)), aoMudar: function (v) { h.ref = v; mudou(true); } }),
      !h.ref ? UI().campo({ rotulo: "Nome", valor: h.nome, limite: 80, aoDigitar: true, aoMudar: function (v) { h.nome = v; mudou(); } }) : null,
      !h.ref ? UI().campo({ rotulo: "Efeito", tipo: "area", linhas: 2, valor: h.texto, limite: 1200, aoDigitar: true, aoMudar: function (v) { h.texto = v; mudou(); } }) : linha(K().HABILIDADES[h.ref].texto),
    ]);
  }
  /* O distribuidor de passos: +1/−1 por perícia, com o limite do patamar. */
  function distribuidor(x, passos, total, limite, mudou, desenhar) {
    function usados() { return Object.keys(passos).reduce(function (n, k) { return n + passos[k]; }, 0); }
    function mexer(k, d) { var n = (passos[k] || 0) + d; if (n <= 0) delete passos[k]; else passos[k] = n; mudou(); desenhar(k + (d > 0 ? "+" : "-")); }
    var livres = total - usados(), st = { nova: "" };
    function linhaDe(k, nome, de) {
      var n = passos[k] || 0, para = de;
      for (var i = 0; i < n; i++) para = R().passoDado(para, 1, false);
      return el("li.o2-assist__pericia" + (n ? ".o2-assist__pericia--melhorada" : ""), {}, [
        el("span.o2-assist__pericia-nome", { texto: nome }),
        T().dado(para, { rotulo: nome + " d" + para }),
        el("button.r-botao", { type: "button", disabled: !n, dataset: { foco: k + "-" }, "aria-label": "Tirar um passo de " + nome, texto: "−", onclick: function () { mexer(k, -1); } }),
        el("button.r-botao", { type: "button", disabled: livres <= 0 || para >= limite, dataset: { foco: k + "+" }, "aria-label": "Dar um passo a " + nome, texto: "+", onclick: function () { mexer(k, 1); } }),
        el("span.t-mini", { texto: n ? "d" + de + " → d" + para : para >= limite ? "no limite" : "" }),
      ]);
    }
    var novas = Object.keys(passos).filter(function (k) { return k.indexOf("aptidao:") === 0 && !x.base.pericias.some(function (p) { return EV().chaveDaPericia(p) === k.toLowerCase(); }); });
    return el("div.pilha", {}, [
      el("p.o2-contador.o2-assist__contador.o2-assist__contador--preso", { role: "status", "aria-live": "polite", texto: livres + " de " + total + " passos livres · limite d" + limite }),
      el("ul.o2-assist__pericias", {}, x.base.pericias.map(function (p) { return linhaDe(EV().chaveDaPericia(p), R().nomeDaPericia(x, p), EV().permanentePericia(x, p)); })
        .concat(novas.map(function (k) { return linhaDe(k, "Aptidão (" + k.slice(8) + ")", 4); }))),
      el("div.o2-criar__campos", {}, [
        UI().campo({ rotulo: "Outra especialização de Aptidão", limite: 40, aoDigitar: true, aoMudar: function (v) { st.nova = v; } }),
        botao("Treinar", function () { var n = String(st.nova).trim(); if (!n) return; if (livres <= 0) { UI().avisoAtencao("Sem passos livres."); return; } passos["aptidao:" + n] = 1; mudou(); desenhar(); }),
      ]),
    ]);
  }
  function escolhaGamma(ctx, c) {
    var x = c.x, pend = c.evo.pendente, n = pend.nivelDepois, info = K().NIVEIS[n];
    var pat = K().patamarDoNivel(n);
    var st = { natureza: x.natureza, passos: {}, especializacao: x.especializacao || "", habilidade: { ref: "", nome: "", texto: "" }, pendente: false };
    var area = el("div.pilha"), alvo = el("div.o2-evo-previa", { role: "status", "aria-live": "polite" });
    var raiz = el("section.o2-evo-escolha", { id: "o2-evo-escolha", "aria-label": "Escolhas do nível " + n }, [area]);
    function previa() {
      var pv = EV().previa(x, st, pend.config);
      U.trocar(alvo, [pv.ok ? el("p.o2-antes-depois", { texto: "Prévia: " + pv.rotulo + "." + (pv.precisaAprovar && !(c.local || c.mestre) ? " Vai para a aprovação do Mestre." : "") }) : el("p.o2-motivo", { texto: pv.motivo })].concat((pv.avisos || []).map(linha)));
      return pv;
    }
    function desenhar(foco) {
      U.trocar(area, [
        el("h3.o2-tag-titulo", { texto: "Nível " + pend.nivelAntes + " → " + n + " · " + info.nome }),
        linha("Patamar " + K().PATAMARES[pat].nome + ": atributos até d" + K().PATAMARES[pat].maxAtributo + ", perícias até d" + K().PATAMARES[pat].maxPericia + ", +" + K().PATAMARES[pat].bonus + " em lesão e trauma. Aumentar o máximo não recupera os pontos atuais."),
        x.natureza ? null : UI().campo({ rotulo: "Natureza", tipo: "selecao", valor: st.natureza, ajuda: "Diz quantos PV e PD cada nível dá. Fica na ficha.", opcoes: [{ valor: "", rotulo: "Escolha…" }].concat(K().ORDEM_NATUREZAS.map(function (k) { return { valor: k, rotulo: K().NATUREZAS[k].nome + ": " + K().NATUREZAS[k].texto }; })), aoMudar: function (v) { st.natureza = v; previa(); } }),
        info.ganho === "treino" ? distribuidor(x, st.passos, EV().passosPorTreino(x), K().PATAMARES[pat].maxPericia, previa, desenhar) : null,
        info.ganho === "especializacao" && !x.especializacao ? UI().campo({ rotulo: "Especialização", valor: st.especializacao, limite: 80, aoDigitar: true, ajuda: "O playtest ainda não publica a lista: escreva a combinada com o Mestre.", aoMudar: function (v) { st.especializacao = v; previa(); } }) : null,
        info.ganho !== "treino" ? el("div.pilha", {}, [
          linha("O Playtest Gamma ainda não publica " + (info.ganho === "geral" ? "os poderes gerais" : "as habilidades de especialização") + ". Escolha uma das fichas prontas, escreva uma personalizada ou deixe pendente."),
          el("label.r-marca", {}, [el("input", { type: "checkbox", checked: st.pendente, onchange: function (ev) { st.pendente = ev.currentTarget.checked; desenhar(); } }), el("span", { texto: "Deixar pendente e subir mesmo assim" })]),
          st.pendente ? null : campoHabilidade(x, st.habilidade, function (tudo) { if (tudo) desenhar(); else previa(); }),
        ]) : null,
        alvo,
        botao(info.ganho !== "treino" && !st.pendente && !(c.local || c.mestre) ? "Propor ao Mestre" : "Confirmar o nível " + n, function () {
          var pv = previa();
          if (!pv.ok) { UI().avisoAtencao(pv.motivo); return; }
          operar(ctx, { tipo: "escolherMelhoria", pendente: pend.id, escolha: JSON.parse(JSON.stringify(st)) });
        }, { classe: "r-botao--principal" }),
      ]);
      previa();
      if (typeof foco === "string") { var f = Array.prototype.filter.call(area.querySelectorAll("[data-foco]"), function (y) { return y.dataset.foco === foco; })[0]; if (f && !f.disabled) f.focus(); else if (f) { var irmao = f.parentNode.querySelector("[data-foco]:not([disabled])"); if (irmao) irmao.focus(); } }
    }
    desenhar();
    return raiz;
  }

  /* O que ficou em aberto: passos de perícia e poderes sem conteúdo. */
  function pendencias(ctx, c) {
    var x = c.x, l = EV().pendencias(x);
    if (!l.length || c.bloqueado) return null;
    return UI().painel("Em aberto", el("ul.pilha.pilha--curta", {}, l.map(function (p) {
      var prop = p.proposta;
      return el("li.o2-evo-aberta", {}, [
        el("span", { texto: p.texto + (prop ? " — proposta: " + prop.nome : "") + " " }),
        p.tipo === "passos" ? (c.escolhe ? botao("Distribuir…", function () { abrirPassos(ctx, c, p.n); }) : null)
          : prop && c.mestre ? el("span.faixa", {}, [botao("Aprovar", function () { operar(ctx, { tipo: "preencherLacuna", lacuna: p.id, aprovar: true }); }), botao("Recusar", function () { operar(ctx, { tipo: "preencherLacuna", lacuna: p.id, recusar: true }); })])
            : c.escolhe && !(p.tipo === "talentoso" && !(c.local || c.mestre)) ? botao(prop ? "Trocar a proposta…" : "Escolher…", function () { abrirLacuna(ctx, c, p); }) : null,
      ]);
    })));
  }
  function abrirPassos(ctx, c, total) {
    var x = c.x, passos = {}, corpo = el("div.pilha");
    var limite = K().PATAMARES[R().patamarDe(x)].maxPericia;
    function desenhar(foco) { U.trocar(corpo, [distribuidor(x, passos, total, limite, function () {}, desenhar)]); if (typeof foco === "string") { var f = Array.prototype.filter.call(corpo.querySelectorAll("[data-foco]"), function (y) { return y.dataset.foco === foco && !y.disabled; })[0]; if (f) f.focus(); } }
    desenhar();
    UI().modal({ titulo: "Passos de perícia", classe: "o2-janela", largo: true, conteudo: [corpo], botoes: [{ rotulo: "Depois", classe: "r-botao--fantasma" },
      { rotulo: "Confirmar", classe: "r-botao--principal", aoClicar: function (f) { return operar(ctx, { tipo: "distribuirPassos", passos: passos }).then(T().seValeu(f)); } }] });
  }
  function abrirLacuna(ctx, c, p) {
    var h = { ref: "", nome: "", texto: "" }, corpo = el("div.pilha");
    function desenhar() { U.trocar(corpo, [linha(p.texto + "."), campoHabilidade(c.x, h, function (tudo) { if (tudo) desenhar(); })]); }
    desenhar();
    UI().modal({ titulo: "Preencher a pendência", classe: "o2-janela", conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" },
      { rotulo: c.local || c.mestre ? "Registrar" : "Propor ao Mestre", classe: "r-botao--principal", aoClicar: function (f) { return operar(ctx, { tipo: "preencherLacuna", lacuna: p.id, habilidade: h }).then(T().seValeu(f)); } }] });
  }

  /* A trilha 1–10, um nível por linha (sem rolagem lateral). */
  function trilha(ctx, c) {
    var x = c.x;
    var itens = EV().trilha(x).map(function (t) {
      var txt;
      if (t.registro) txt = t.registro.ganhos.length ? t.registro.ganhos.map(function (g) { return EV().rotuloGanho(g, x); }).join("; ") : (t.registro.nota || "nível definido (sem ganhos automáticos)");
      else if (t.estado === "passado" || t.estado === "atual") txt = t.nivel === 1 ? "Perfil, vocação e ocupação" : "Já na ficha antes dos registros (valores impressos ou da criação)";
      else if (t.estado === "pendente") txt = c.cfg.modo === "gamma" ? t.ganhoNome + " (liberado: faça as escolhas)" : "Marco liberado: escolher uma melhoria";
      else if (c.cfg.modo === "gamma") txt = t.ganhoNome;
      else txt = c.cfg.modo === "marcos" ? (t.nivel === 10 ? "Última melhoria à escolha; nível máximo" : "Uma melhoria à escolha") : "O Mestre define (modo livre)";
      var marca = { passado: "✓", atual: "▶", pendente: "…", futuro: "○" }[t.estado];
      var nome = { passado: "concluído", atual: "atual", pendente: "pendente", futuro: "a seguir" }[t.estado];
      return el("li.o2-trilha-nivel.o2-trilha-nivel--" + t.estado, { "aria-current": t.estado === "atual" ? "step" : null }, [
        el("span.o2-trilha-nivel__n", { "aria-hidden": "true", texto: marca + " " + t.nivel }),
        el("span.o2-trilha-nivel__txt", {}, [el("strong", { texto: "Nível " + t.nivel + (c.cfg.modo === "gamma" ? " · " + K().PATAMARES[t.patamar].nome : "") + " (" + nome + "): " }), el("span", { texto: txt }), t.abertas.length ? el("span.r-etiqueta.r-etiqueta--aviso", { texto: t.abertas.length + " em aberto" }) : null]),
      ]);
    });
    return UI().painel(c.cfg.modo === "gamma" ? "Níveis e patamares" : SELO, el("div.pilha", {}, [
      linha(c.cfg.modo === "gamma" ? "Playtest Gamma: cada missão concluída, um nível. PV e PD vêm da natureza" + (x.natureza ? " (" + K().NATUREZAS[x.natureza].nome.toLowerCase() + ": " + K().NATUREZAS[x.natureza].pv + " PV e " + K().NATUREZAS[x.natureza].pd + " PD" + ")" : "") + "." : (c.cfg.modo === "marcos" ? "Por marcos: de 2 a 10, cada subida dá uma melhoria à escolha — +1 passo num atributo, +1 passo numa perícia, +" + c.cfg.pvPorEscolha + " PV máx., +" + c.cfg.pdPorEscolha + " PD máx. ou uma habilidade aprovada." : "Modo livre: as mudanças de nível são explícitas e registradas, sem ganhos automáticos.")),
      el("ol.o2-trilha-niveis", {}, itens),
    ]));
  }

  function historico(ctx, c) {
    var x = c.x, regs = c.evo.registros.slice().reverse();
    var alvo = c.evo.pendente ? null : EV().desfazivel(x);
    return UI().painel("Histórico", regs.length ? el("ol.o2-registros", {}, regs.map(function (r) {
      var origem = r.modo === "gamma" ? "tabela do Gamma" + (/aprovada/.test(r.procedencia) ? " (aprovada pelo Mestre)" : "") : r.modo === "marcos" ? "por marcos" + (r.procedencia && r.procedencia !== "marcos" ? " (" + r.procedencia + ")" : "") : "modo livre";
      return el("li.o2-registro" + (r.desfeito ? ".o2-registro--desfeito" : ""), {}, [
        el("strong", { texto: (r.nivelAntes === r.nivelDepois ? "Nível " + r.nivelDepois + (r.passe === "retro" ? " · passos de perícia" : "") : "Nível " + r.nivelAntes + " → " + r.nivelDepois) + (r.desfeito ? " (desfeito em " + data(r.desfeitoEm) + ")" : "") }),
        el("span", { texto: " · " + (r.ganhos.map(function (g) { return EV().rotuloGanho(g, x); }).join("; ") || r.nota || "sem ganhos") }),
        el("span.t-mini", { texto: " · " + data(r.quando) + " · " + origem }),
        c.conduz && alvo && alvo.id === r.id ? botao("Desfazer…", function () { desfazer(ctx, c, r); }) : null,
      ]);
    })) : linha("Nenhuma mudança de nível registrada ainda."));
  }
  function desfazer(ctx, c, r) {
    var x = c.x;
    var linhas = r.ganhos.map(function (g) {
      if (g.tipo === "pv" || g.tipo === "pd") { var atual = x.recursos[g.tipo].atual, max = Number(g.de); return g.tipo.toUpperCase() + " máx. " + g.para + " → " + g.de + (atual > max ? "; atuais " + atual + " → " + max : "; atuais continuam " + atual); }
      if (g.tipo === "habilidade") return "Sai a habilidade " + g.para;
      return EV().rotuloGanho(g, x).replace(/(d\d+) → (d\d+)/, "$2 → $1");
    });
    UI().modal({ titulo: "Desfazer nível " + r.nivelAntes + " → " + r.nivelDepois, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      el("ul", {}, (linhas.length ? linhas : ["Só o nível"]).map(function (t) { return el("li", { texto: t }); }).concat([el("li", { texto: "Nível " + r.nivelDepois + " → " + r.nivelAntes })])),
      linha("Desfazer tira só os ganhos deste registro. Não recupera dano, PD gastos nem estados antigos."),
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Desfazer", classe: "r-botao--perigo", aoClicar: function (f) { return operar(ctx, { tipo: "desfazerEvolucao", personagem: pid(ctx), registro: r.id }).then(T().seValeu(f)); } }] });
  }

  function modo(ctx, c) {
    var x = c.x;
    if (!c.local) return UI().painel("Modo de evolução", el("div.pilha", {}, [
      linha(EV().MODOS[c.cfg.modo] + ". O Mestre define na configuração da campanha."),
      c.mestre && c.cfg.modo === "livre" ? nivelLivre(ctx, c) : null,
    ]));
    var pode = c.conduz;
    return UI().painel("Modo de evolução (ficha sem campanha)", el("div.pilha", {}, [
      pode ? UI().campo({ rotulo: "Modo", tipo: "selecao", valor: c.cfg.modo, desabilitado: !!c.evo.pendente, ajuda: c.evo.pendente ? "Há um nível pendente: resolva ou cancele antes." : "A tabela do Gamma é a recomendada.", opcoes: Object.keys(EV().MODOS).map(function (k) { return { valor: k, rotulo: EV().MODOS[k] }; }), aoMudar: function (v) { operar(ctx, { tipo: "evolucaoConfigurar", config: { modo: v } }); } }) : linha("Modo: " + EV().MODOS[c.cfg.modo] + "."),
      c.cfg.modo === "livre" && pode ? nivelLivre(ctx, c) : null,
      linha("Mudar o modo não mexe num marco pendente: ele segue a configuração do momento em que foi liberado."),
    ]));
  }
  function nivelLivre(ctx, c) {
    var x = c.x, st = { n: x.nivel, nota: "" };
    return el("div.o2-criar__campos", {}, [
      UI().campo({ rotulo: "Definir o nível (registrado, sem ganhos)", tipo: "selecao", valor: String(x.nivel), opcoes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return { valor: String(n), rotulo: String(n) }; }), aoMudar: function (v) { st.n = Number(v); } }),
      UI().campo({ rotulo: "Nota (o que muda na ficha)", limite: 300, aoDigitar: true, aoMudar: function (v) { st.nota = v; } }),
      botao("Definir", function () { if (st.n === x.nivel) { UI().avisoAtencao("O nível já é " + x.nivel + "."); return; } operar(ctx, { tipo: "definirNivel", personagem: pid(ctx), nivel: st.n, nota: st.nota }); }, { motivo: c.evo.pendente ? "Há um marco pendente: resolva ou cancele antes." : "" }),
    ]);
  }

  /* =================================================================
     NA MESA DO MESTRE   m = { estado, mestre, pcs, operar }
     ================================================================= */
  function mestrePersonagem(m, p) {
    var x = p.resumo || {};
    var evo = x.evolucao || { registros: [] };
    var cfg = EV().configDaMesa(m.estado);
    var pend = evo.pendente;
    var nivel = x.nivel || 1;
    var partes = [];
    var estado = pend ? (pend.proposta ? "Nível " + pend.nivelAntes + " → " + pend.nivelDepois + " · habilidade proposta: " + pend.proposta : "Nível " + pend.nivelAntes + " → " + pend.nivelDepois + " · aguardando a escolha de quem joga")
      : nivel >= 10 ? "Nível máximo atingido." : cfg.modo === "gamma" && x.progressao !== "gamma" ? "Nível " + nivel + " · ficha de antes do Gamma: a revisão assistida fica na aba Evolução dela." : cfg.modo === "gamma" ? "Nível " + nivel + " · próximo: " + K().NIVEIS[nivel + 1].nome.toLowerCase() + "." : cfg.modo === "marcos" ? "Nível " + nivel + " · sem marco pendente." : "Nível " + nivel + " · modo livre.";
    partes.push(el("p.t-mini.o2-mesa__evo-estado", { role: "status", texto: "Progressão: " + estado }));
    partes.push(el("div.faixa", {}, [
      !pend && cfg.modo !== "livre" && nivel < 10 && (cfg.modo === "marcos" || x.progressao === "gamma") ? botao((cfg.modo === "gamma" ? "Missão concluída: liberar o nível (" : "Liberar o marco (") + nivel + " → " + (nivel + 1) + ")", function () { m.operar({ tipo: "subirNivel", personagem: p.id, nivelAntes: nivel }); }) : null,
      !pend && cfg.modo === "livre" ? botao("Definir nível…", function () { definirNivel(m, p, nivel); }) : null,
      pend && pend.proposta ? botao("Aprovar", function () { m.operar({ tipo: "aprovarHabilidade", personagem: p.id, pendente: pend.id }); }, { classe: "r-botao--principal" }) : null,
      pend && pend.proposta ? botao("Recusar", function () { m.operar({ tipo: "aprovarHabilidade", personagem: p.id, pendente: pend.id, aprovar: false }); }) : null,
      pend ? botao("Cancelar o marco", function () { UI().confirmar({ titulo: "Cancelar o marco de " + p.nome, texto: "Volta ao estado anterior, sem conceder nada.", rotuloConfirmar: "Cancelar o marco" }).then(function (ok) { if (ok) m.operar({ tipo: "cancelarSubida", personagem: p.id, pendente: pend.id }); }); }) : null,
    ]));
    (evo.abertas || []).forEach(function (a) {
      partes.push(el("div.faixa.o2-evo-aberta", {}, [el("span.t-mini", { texto: a.texto + (a.proposta ? " · proposta: " + a.proposta : "") }),
        a.proposta ? botao("Aprovar", function () { m.operar({ tipo: "preencherLacuna", personagem: p.id, quem: p.id, lacuna: a.id, aprovar: true }); }, { classe: "r-botao--principal" }) : null,
        a.proposta ? botao("Recusar", function () { m.operar({ tipo: "preencherLacuna", personagem: p.id, quem: p.id, lacuna: a.id, recusar: true }); }) : null]));
    });
    var regs = (evo.registros || []).slice().reverse();
    if (regs.length) partes.push(UI().recolhivel({ titulo: "Histórico de evolução (" + regs.length + ")", conteudo: el("ul.pilha.pilha--curta", {}, regs.map(function (r) {
      return el("li", {}, [el("span", { texto: "Nível " + r.nivelAntes + " → " + r.nivelDepois + (r.desfeito ? " (desfeito)" : "") + ": " + (r.ganhos || "—") + " · " + data(r.quando) + " " }),
        !pend && evo.desfazivel === r.id ? botao("Desfazer…", function () { UI().confirmar({ titulo: "Desfazer nível " + r.nivelAntes + " → " + r.nivelDepois, texto: "Tira só os ganhos deste registro (" + (r.ganhos || "nenhum") + "). PV/PD atuais param no novo máximo; dano e PD gastos não voltam.", rotuloConfirmar: "Desfazer", perigo: true }).then(function (ok) { if (ok) m.operar({ tipo: "desfazerEvolucao", personagem: p.id, registro: r.id }); }); }) : null]);
    })) }));
    return el("div.pilha.pilha--curta.o2-mesa__evolucao", {}, partes);
  }
  function definirNivel(m, p, atual) {
    var st = { n: atual, nota: "" };
    UI().modal({ titulo: "Nível de " + p.nome + " (modo livre)", classe: "o2-janela", conteudo: [el("div.pilha", {}, [
      UI().campo({ rotulo: "Nível", tipo: "selecao", valor: String(atual), opcoes: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(function (n) { return { valor: String(n), rotulo: String(n) }; }), aoMudar: function (v) { st.n = Number(v); } }),
      UI().campo({ rotulo: "Nota (o que muda na ficha)", limite: 300, aoDigitar: true, aoMudar: function (v) { st.nota = v; } }),
      linha("Modo livre: só o nível e a nota ficam registrados; as mudanças na ficha são feitas à mão."),
    ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Definir", classe: "r-botao--principal", aoClicar: function (f) { return m.operar({ tipo: "definirNivel", personagem: p.id, nivel: st.n, nota: st.nota }).then(T().seValeu(f)); } }] });
  }
  function mestreConfig(m) {
    var cfg = EV().configDaMesa(m.estado);
    var st = JSON.parse(JSON.stringify(cfg));
    return UI().painel("Evolução", el("div.pilha", {}, [
      linha("Pela tabela do Gamma, você libera um nível ao fim de cada missão e quem joga faz as escolhas. NEX é só anotação."),
      el("div.o2-criar__campos", {}, [
        UI().campo({ rotulo: "Modo", tipo: "selecao", valor: st.modo, opcoes: Object.keys(EV().MODOS).map(function (k) { return { valor: k, rotulo: EV().MODOS[k] }; }), aoMudar: function (v) { st.modo = v; } }),
        UI().campo({ rotulo: "PV por escolha", tipo: "numero", valor: String(st.pvPorEscolha), aoDigitar: true, aoMudar: function (v) { st.pvPorEscolha = U.inteiro(v, 2); } }),
        UI().campo({ rotulo: "PD por escolha", tipo: "numero", valor: String(st.pdPorEscolha), aoDigitar: true, aoMudar: function (v) { st.pdPorEscolha = U.inteiro(v, 2); } }),
        UI().campo({ rotulo: "Teto do passo", tipo: "selecao", valor: String(st.teto), opcoes: [8, 10, 12].map(function (n) { return { valor: String(n), rotulo: "d" + n }; }), aoMudar: function (v) { st.teto = Number(v); } }),
      ]),
      linha("PV, PD e teto por escolha valem só no modo por marcos (experimental do R.A.M.A.). Mudar a configuração não mexe nos marcos já liberados: cada um segue a configuração do momento em que foi liberado."),
      botao("Salvar evolução", function () { m.operar({ tipo: "evolucaoConfigurar", config: st }); }),
    ]));
  }

  global.RAMAOrdem2EvolucaoTela = {
    contexto: contexto, situacao: situacao,
    ficha: { aba: aba, acaoNoTopo: acaoNoTopo, cartao: cartao },
    mestre: { personagem: mestrePersonagem, config: mestreConfig },
  };
  /* =================================================================
     A REVISÃO ASSISTIDA (fichas de antes do Gamma)
     A ficha antiga vale como está. Aqui a pessoa escolhe o que o playtest
     novo separou; nada é deduzido, e o antes/depois aparece antes.
     ================================================================= */
  function revisar(ctx) {
    var x = ctx.ficha.ordem2;
    var st = { vocacaoId: x.vocacao.id || "", escolhas: Object.assign({}, x.vocacao.escolhas), natureza: x.natureza || "", riqueza: String(x.riqueza.categoria || ""), seguirGamma: x.progressao === "gamma" };
    var corpo = el("div.pilha");
    function pedido() { return { vocacaoId: st.vocacaoId && st.vocacaoId !== x.vocacao.id || JSON.stringify(st.escolhas) !== JSON.stringify(x.vocacao.escolhas) ? st.vocacaoId : "", escolhas: st.escolhas, natureza: st.natureza, riqueza: st.riqueza === "" ? undefined : Number(st.riqueza), seguirGamma: st.seguirGamma }; }
    function desenhar() {
      var v = K().vocacao(st.vocacaoId), pede = v ? R().escolhaDaVocacao(v.id) : "";
      var depois = R().revisar(R().normalizar(JSON.parse(JSON.stringify(x))), pedido());
      var patA = R().patamarDe(x), patD = R().patamarDe(depois), difs = [];
      function dif(rot, a, d) { if (String(a) !== String(d)) difs.push(rot + ": " + (a || "—") + " → " + (d || "—")); }
      dif("PV máximos", R().pvMax(x), R().pvMax(depois)); dif("PD máximos", R().pdMax(x), R().pdMax(depois));
      dif("Patamar", patA ? K().PATAMARES[patA].nome : "", patD ? K().PATAMARES[patD].nome : "");
      var antesH = x.habilidades.map(function (h) { return h.nome; }), depoisH = depois.habilidades.map(function (h) { return h.nome; });
      depoisH.filter(function (h) { return antesH.indexOf(h) < 0; }).forEach(function (h) { difs.push("Entra a habilidade " + h); });
      antesH.filter(function (h) { return depoisH.indexOf(h) < 0; }).forEach(function (h) { difs.push("Sai a habilidade " + h); });
      x.base.pericias.forEach(function (p) { var q = depois.base.pericias.filter(function (y) { return y.id === p.id; })[0]; if (q) dif(R().nomeDaPericia(x, p), "d" + R().dadoDaPericia(x, p), "d" + R().dadoDaPericia(depois, q)); });
      U.trocar(corpo, [
        linha("Escolha só o que quiser definir. Atributos, perícias, itens, histórico e evolução ficam como estão."),
        x.vocacao.nome && !x.vocacao.id ? linha("Vocação anotada hoje: " + x.vocacao.nome + ".") : null,
        UI().campo({ rotulo: "Vocação", tipo: "selecao", valor: st.vocacaoId, opcoes: [{ valor: "", rotulo: x.vocacao.nome || "Não definir" }].concat(K().VOCACOES.map(function (y) { return { valor: y.id, rotulo: y.nome + " — " + y.resumo }; })), aoMudar: function (y) { st.vocacaoId = y; st.escolhas = {}; desenhar(); } }),
        v && K().HABILIDADES[v.habilidade] ? linha(K().HABILIDADES[v.habilidade].texto) : null,
        pede === "atributo" ? UI().campo({ rotulo: "Atributo", tipo: "selecao", valor: st.escolhas.atributo || "", opcoes: [{ valor: "", rotulo: "Escolha…" }].concat(K().ORDEM_ATRIBUTOS.map(function (k) { return { valor: k, rotulo: K().ATRIBUTOS[k].nome }; })), aoMudar: function (y) { st.escolhas = { atributo: y }; desenhar(); } }) : null,
        pede === "proficiencia" ? UI().campo({ rotulo: "Proficiência", tipo: "selecao", valor: st.escolhas.proficiencia || "", opcoes: [{ valor: "", rotulo: "Escolha…" }, { valor: "historica", rotulo: "Armas históricas" }, { valor: "tatica", rotulo: "Armas táticas" }], aoMudar: function (y) { st.escolhas = { proficiencia: y }; desenhar(); } }) : null,
        pede === "pericia" ? UI().campo({ rotulo: "Perícia", tipo: "selecao", valor: st.escolhas.pericia || "", opcoes: [{ valor: "", rotulo: "Escolha…" }].concat(x.base.pericias.map(function (p) { return { valor: EV().chaveDaPericia(p), rotulo: R().nomeDaPericia(x, p) }; })), aoMudar: function (y) { st.escolhas = { pericia: y }; desenhar(); } }) : null,
        UI().campo({ rotulo: "Natureza", tipo: "selecao", valor: st.natureza, ajuda: "Vale do próximo nível em diante; não muda PV e PD de agora.", opcoes: [{ valor: "", rotulo: "Definir depois" }].concat(K().ORDEM_NATUREZAS.map(function (k) { return { valor: k, rotulo: K().NATUREZAS[k].nome + ": " + K().NATUREZAS[k].texto }; })), aoMudar: function (y) { st.natureza = y; desenhar(); } }),
        UI().campo({ rotulo: "Riqueza", tipo: "selecao", valor: st.riqueza, opcoes: [{ valor: "", rotulo: "Definir depois" }].concat([1, 2, 3, 4, 5, 6, 7].map(function (n) { return { valor: String(n), rotulo: K().RIQUEZAS[n].nome }; })), aoMudar: function (y) { st.riqueza = y; desenhar(); } }),
        el("label.r-marca", {}, [el("input", { type: "checkbox", checked: st.seguirGamma, onchange: function (ev) { st.seguirGamma = ev.currentTarget.checked; desenhar(); } }), el("span", { texto: "Seguir a tabela de níveis do Gamma (o patamar passa a vir do nível)" })]),
        el("h4.t-secao", { texto: "O que muda agora" }),
        difs.length ? el("ul", {}, difs.map(function (t) { return el("li", { texto: t }); })) : linha("Nenhum número da ficha muda."),
      ]);
    }
    desenhar();
    UI().modal({ titulo: "Revisar para o Playtest Gamma", classe: "o2-janela", largo: true, conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (f) {
      var v = K().vocacao(st.vocacaoId), pede = v ? R().escolhaDaVocacao(v.id) : "", e = st.escolhas;
      if ((pede === "atributo" && !e.atributo) || (pede === "proficiencia" && !e.proficiencia) || (pede === "pericia" && !e.pericia)) { UI().avisoAtencao("Complete a escolha da vocação."); return; }
      R().revisar(x, pedido()); f(); ctx.alterou(); ctx.redesenhar(); UI().avisoOk("Ficha revisada. O registro ficou no histórico.");
    } }] });
  }
  global.RAMAOrdem2Revisao = { abrir: revisar };
  global.RAMASecaoOrdem2Evolucao = { aba: aba };
})(window);
