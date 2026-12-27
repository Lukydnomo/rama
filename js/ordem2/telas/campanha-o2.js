/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · a mesa da campanha (v9.0)
   ---------------------------------------------------------------------
   A ferramenta de toda campanha de Ordem II. O Mestre conduz; quem joga
   vê a VISTA (sem nota privada, contexto, DT nem pistas não descobertas;
   NPCs só com a situação; ocultos de fora) e age pela própria ficha.

     Cena          missão (renova relações), cena (fim de cena), testes
                   pedidos e as respostas, testes aguardando escolhas
     Personagens   dano físico/emocional (não letal, armadura), cura,
                   pavor, condições e correções que ficam no histórico
     Combate       Beta: participantes e NPCs, ordem das fases, declarar,
                   rolar a fase, aplicar de uma vez, próxima rodada;
                   (v9.4: regras unificadas; o conflito simplificado do
                   Alpha não inicia ações novas)
     Investigação  pontos de interesse (descrição pública, pistas por
                   perícia/limiar, contexto e nota privada), solicitações
                   (Recapitular, Compartilhar, Interagir), pistas dadas
     Paranormal    (v9.2) a biblioteca do Mestre, ensinar e as pendências
                   dos rituais — módulo experimental, desligado por padrão
     Registro e Configuração (perfil de regras da campanha; v9.2: modo
                   de evolução e o módulo paranormal)
     Personagens também ganha (v9.2): subir/definir nível, aprovar a
                   habilidade proposta, desfazer, encerrar efeitos ativos

   Cada ação: ordem2_operar (opId; `rev` nas configurações).
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil, UI = global.RAMAUI, el = U.el;
  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function ME() { return global.RAMAOrdem2Mesa; }
  function T() { return global.RAMAOrdem2Tela; }
  function PT() { return global.RAMAOrdem2ProcTela; }
  function PN() { return global.RAMAOrdem2ParanormalTela; }
  function EVT() { return global.RAMAOrdem2EvolucaoTela; }

  function botao(t, fn, o) { return T().botao(t, fn, o); }
  function linha(t) { return el("p.t-mini", { texto: t }); }
  /* `dados`: de quem é a caixa (U.manterRascunhos). */
  function marca(rotulo, marcado, aoMudar, dados) { return el("label.r-marca", {}, [el("input", { type: "checkbox", checked: !!marcado, dataset: dados || {}, onchange: function (ev) { aoMudar(ev.currentTarget.checked); } }), el("span", { texto: rotulo })]); }

  function aba(ctx) {
    var alvo = el("div.pilha.o2-mesa", {}, [UI.carregando("Abrindo a mesa de Ordem II", { forma: "mesa", recursos: 3 })]);
    var mem = { dados: null, ocupado: false, aba: "cena", editandoPonto: null, edicaoPonto: null, documentos: null, camposDeDocumento: [] };

    /* Leituras em ordem (U.ordemDeLeituras): a atrasada não volta a tela,
       a revisão nem o papel. */
    var leituras = U.ordemDeLeituras();
    async function carregar(segundoPlano) {
      var vez = leituras.pedir();
      var r = await global.RAMAApi.lerOrdem2(ctx.campanhaId, { segundoPlano: !!segundoPlano });
      if (!r.ok) { if (!segundoPlano) U.trocar(alvo, UI.erroDeTela(r, function () { carregar(); })); return r; }
      if (!leituras.aceitar(vez, r.dados && r.dados.rev)) return r;
      mem.dados = r.dados;
      if (segundoPlano) U.manterRascunhos(alvo, pintar); else pintar();
      return r;
    }
    /* Uma ação daqui em andamento: a leitura fica para depois dela. */
    function reler() { return mem.ocupado ? global.RAMASincronia.OCUPADA : carregar(true); }
    if (ctx.aoAtualizar) {
      ctx.aoAtualizar("mesaOrdem2", reler);
      ctx.aoAtualizar("fichas", reler);   /* os números delas vêm nesta leitura */
    }
    function estado() { return mem.dados ? (mem.dados.estado || mem.dados.vista) : null; }
    function mestre() { return !!(mem.dados && mem.dados.mestre); }
    function pcs() { return mem.dados ? mem.dados.personagens : []; }
    function nomePc(pid) { var p = pcs().filter(function (x) { return x.id === pid; })[0]; return p ? p.nome : "?"; }
    /* O pacote de dados das telas dos procedimentos (v9.1). */
    function m91() { return { estado: estado(), agora: estado, mestre: mestre(), pcs: pcs(), meus: pcs().filter(function (p) { return p.meu; }).map(function (p) { return p.id; }), operar: operar, campanhaId: ctx.campanhaId, documentos: (mem.dados && mem.dados.documentos) || [], membros: ctx.membros || [], atual: m91 }; }

    async function operar(op) {
      /* Antes de recusar: o campo que pediu a gravação grava sozinho. */
      U.tentarGravar(alvo);
      if (mem.ocupado) return { ok: false };
      /* Restaurar rascunhos não grava; o envio é o formulário de onde a
         ação partiu. */
      if (U.restaurandoRascunhos()) return { ok: false };
      var envio = U.prepararEnvio(alvo);
      mem.ocupado = true;
      try {
        var r = await global.RAMAApi.ordem2Operar(ctx.campanhaId, T().novaOperacao(), op, ME().OPS_COM_REV.indexOf(op.tipo) >= 0 ? mem.dados.rev : undefined);
        if (!r.ok) {
          if (r.erro === "conflito" && r.dados) { if (leituras.gravou(r.dados && r.dados.rev)) mem.dados = r.dados; U.manterRascunhos(alvo, pintar); UI.avisoAtencao("A mesa mudou em outra janela. A tela foi atualizada: confira e refaça."); return r; }
          if (r.motivo) UI.avisoAtencao(r.motivo); else UI.avisoDeFalha(r, "ação na mesa de Ordem II");
          return r;
        }
        /* Só uma revisão mais nova já aceita fica no lugar do estado desta confirmação. */
        if (leituras.gravou(r.dados && r.dados.rev)) mem.dados = r.dados;
        U.confirmarEnvio(envio);
        if (r.repetida) UI.avisoDeRepetida(r); else if (r.resultado) T().narrar(r.resultado.eventos);
        if (ctx.sincronizarAgora) ctx.sincronizarAgora();
        U.manterRascunhos(alvo, pintar, { envio: envio });
        return Object.assign({ ok: true }, r.resultado || {});
      } finally { mem.ocupado = false; }
    }
    /* A janela só fecha quando a ação valeu: o que se escolheu nela fica. */
    function naJanela(fechar, op) { return operar(op).then(T().seValeu(fechar)); }

    function pintar() {
      /* O escopo dos rascunhos: outra campanha, outra ferramenta ou outro
         papel não recebe o que foi digitado aqui. */
      alvo.setAttribute("data-rascunho-escopo", (ctx.campanhaId || "") + ":mesaOrdem2:" + (mestre() ? "mestre" : "jogador"));
      var y = global.scrollY;
      var e = estado();
      U.trocar(alvo, !e ? linha("A mesa ainda não abriu.") : mestre() ? vistaDoMestre(e) : vistaDoJogador(e));
      if (alvo.isConnected) global.scrollTo(0, y);
    }

    function topo(e) {
      return el("section.o2-mesa__topo", { "aria-label": "A mesa" }, [
        global.RAMACapaSistema ? global.RAMACapaSistema.elemento("ordem2", { tamanho: "m" }) : null,
        el("div.o2-mesa__textos", {}, [
          el("p.o2-mesa__titulo", { texto: "Missão " + e.missao.numero + (e.missao.nome ? " — " + e.missao.nome : "") + " · Cena " + e.cena.numero + (e.cena.nome ? " — " + e.cena.nome : "") }),
          el("p.t-mini", { texto: K().REGRAS.nome + " · " + K().AMBIENTACOES[e.ambientacao].nome + (e.combate.ativo ? " · COMBATE, rodada " + e.combate.rodada : "") }),
        ]),
      ]);
    }
    /* v9.4: a mesa gravada antes das regras unificadas — uma vez, com o que
       ainda está em curso (resolve pela montagem congelada). */
    function avisoDeMigracao(e) {
      var mg = e.migracao;
      if (!mg || mg.visto || !mg.de) return null;
      return el("div.o2-aviso.o2-aviso--migracao", { role: "status" }, [
        el("p", {}, [el("strong", { texto: "As regras de Ordem II agora seguem o Playtest Gamma." }), el("span", { texto: " A ambientação ficou (" + K().AMBIENTACOES[e.ambientacao].nome + "); nada foi rolado, cobrado ou apagado. Só as ações novas usam as regras novas." })]),
        mg.pendencias.length ? el("ul", {}, mg.pendencias.map(function (t) { return el("li.t-mini", { texto: t }); })) : linha("Nada em curso precisava de atenção."),
        botao("Entendi", function () { operar({ tipo: "configurar", migracaoVista: true }); }),
      ]);
    }
    function abas(lista) {
      return el("div.r-abas.o2-mesa__abas", { role: "tablist", "aria-label": "Mesa de Ordem II" }, lista.map(function (a) {
        var ativa = mem.aba === a[0];
        return el("button.r-aba", { type: "button", role: "tab", "aria-selected": String(ativa), dataset: { mesaAba: a[0] }, texto: a[1], onclick: function () { mem.aba = a[0]; pintar(); } });
      }));
    }

    /* =================================================================
       O MESTRE
       ================================================================= */
    function vistaDoMestre(e) {
      var lista = [["cena", "Cena"], ["personagens", "Personagens"], ["combate", "Combate"], ["investigacao", "Quadro"], ["desafios", "Desafios"], ["encontro", "Encontro"], ["paranormal", "Paranormal"], ["registro", "Registro"], ["config", "Configuração"]];
      if (!lista.some(function (a) { return a[0] === mem.aba; })) mem.aba = "cena";
      var conteudo = { cena: abaCena, personagens: abaPersonagens, combate: abaCombate, investigacao: abaInvestigacao, desafios: function () { return PT().mestre.desafios(m91()); }, encontro: function () { return PT().mestre.encontro(m91()); }, paranormal: function () { return PN() ? PN().mestre.biblioteca(m91()) : linha("Tela paranormal não carregada."); }, registro: abaRegistro, config: abaConfig }[mem.aba];
      return el("div.pilha", {}, [topo(e), avisoDeMigracao(e), abas(lista), conteudo(e)]);
    }

    function abaCena(e) {
      var st = { rotulo: "", pericia: "", atributo: "", dt: String(K().DT_COMUM), alvos: [], oculto: false, banal: false, cenaNome: "", cenaTipo: "livre", missaoNome: "" };
      var pericias = K().listaDePericias();
      return el("div.pilha", {}, [
        PT() ? PT().mestre.cena(m91()) : null,
        UI.painel("Pedir um teste", el("div.pilha", {}, [
          /* O formulário (data-formulario, sem caixa própria): os pedidos
             logo abaixo têm botões próprios, e o rascunho de cada campo é
             deste pedido — as caixas das personagens se repetem no
             "Iniciar combate". */
          el("div.formulario-contido", { dataset: { formulario: "pedir-teste" } }, [
          el("div.o2-criar__campos", {}, [
            UI.campo({ rotulo: "Rótulo", limite: 120, dica: "Escalar o paredão", aoMudar: function (v) { st.rotulo = v; } }),
            UI.campo({ rotulo: "Perícia", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "— a escolher —" }].concat(pericias.map(function (p) { return { valor: p.chave, rotulo: K().nomeDaPericia(null, p.chave, e.ambientacao) }; })), aoMudar: function (v) { st.pericia = v; } }),
            UI.campo({ rotulo: "Atributo (opcional: troca o da perícia)", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "O da perícia" }].concat(K().ORDEM_ATRIBUTOS.map(function (k) { return { valor: k, rotulo: K().ATRIBUTOS[k].nome }; })), aoMudar: function (v) { st.atributo = v; } }),
            UI.campo({ rotulo: "DT (vazio = oposto)", tipo: "numero", valor: String(K().DT_COMUM), aoMudar: function (v) { st.dt = v; } }),
          ]),
          linha("Dificuldades: " + K().DIFICULDADES.map(function (d) { return d.nome.toLowerCase() + " " + d.dt; }).join(" · ") + "."),
          el("div.faixa", {}, pcs().map(function (p) { return marca(p.nome, false, function (v) { st.alvos = st.alvos.filter(function (x) { return x !== p.id; }); if (v) st.alvos.push(p.id); }, { rascunho: "de:" + p.id }); }).concat([marca("DT oculta dos jogadores", false, function (v) { st.oculto = v; }), marca("Teste banal (não enche Ímpeto)", false, function (v) { st.banal = v; })])),
          botao("Pedir", function () { operar({ tipo: "pedirTeste", rotulo: st.rotulo, pericia: st.pericia, atributo: st.atributo, dt: String(st.dt).trim() === "" ? null : U.inteiro(st.dt, K().DT_COMUM), alvos: st.alvos, oculto: st.oculto, banal: st.banal }); }, { classe: "r-botao--principal" }),
          ]),
          pedidos(e, true),
        ])),
        estendidos(e, true),
        testesAguardando(e),
        UI.painel("Encerrar a cena · Cena " + e.cena.numero + (e.cena.nome ? " — " + e.cena.nome : ""), el("div.pilha", {}, [
          el("div.o2-criar__campos", {}, [
            UI.campo({ rotulo: "Nome da próxima cena", limite: 120, aoMudar: function (v) { st.cenaNome = v; } }),
            UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: "livre", opcoes: [{ valor: "livre", rotulo: "Livre" }, { valor: "investigacao", rotulo: "Investigação" }, { valor: "acao", rotulo: "Ação" }, { valor: "combate", rotulo: "Combate" }, { valor: "furtividade", rotulo: "Furtividade" }, { valor: "perseguicao", rotulo: "Perseguição" }, { valor: "ambientacao", rotulo: "Ambientação" }, { valor: "interludio", rotulo: "Interlúdio" }, { valor: "hiato", rotulo: "Hiato" }], aoMudar: function (v) { st.cenaTipo = v; } }),
            botao("Encerrar a cena e abrir a próxima", function () { UI.confirmar({ titulo: "Encerrar a cena " + e.cena.numero + (e.cena.nome ? " — " + e.cena.nome : "") + "?", texto: "Fim de cena para todos: Ímpeto e marcadores de Análise zeram, efeitos de cena terminam, os testes de lesão e trauma recomeçam na primeira DT, quem está vivo com 0 PV recupera 1 PV, e Recapitular/Compartilhar destravam.", detalhe: "Não dá para voltar à cena encerrada.", rotuloConfirmar: "Encerrar e abrir a próxima" }).then(function (s) { if (s) operar(ME().daqui(e, { tipo: "novaCena", nome: st.cenaNome, cenaTipo: st.cenaTipo })); }); }),
          ]),
          linha("Encerrar vale para todos: zera análise e ímpeto, termina os efeitos de cena e os contadores de lesão e trauma da cena, devolve 1 PV a quem está vivo com 0 e destrava Recapitular e Compartilhar. A confirmação repete a lista."),
          el("div.o2-criar__campos", {}, [
            UI.campo({ rotulo: "Nome da próxima missão", limite: 120, aoMudar: function (v) { st.missaoNome = v; } }),
            botao("Nova missão (renova as relações)", function () { operar(ME().daqui(e, { tipo: "novaMissao", nome: st.missaoNome })); }),
          ]),
        ])),
      ]);
    }
    /* Testes estendidos: o Mestre abre e ajusta; quem joga testa pela ficha. */
    function estendidos(e, comoMestre) {
      var l = (e.estendidos || []).slice().reverse();
      var st = { nome: "", pericia: "", aberto: false, dt: String(K().DT_COMUM), meta: "20", limite: "3", quem: [], banal: false };
      return UI.painel("Testes estendidos", el("div.pilha", {}, [
        l.length ? el("ul.o2-pedidos", {}, l.map(function (x) {
          return el("li.o2-pedido", {}, [
            el("strong", { texto: x.nome + " · " + (x.aberto ? "perícias livres" : K().nomeDaPericia(null, x.pericia, e.ambientacao)) + (x.dt !== null && x.dt !== undefined ? " · DT " + x.dt : "") }),
            el("progress.o2-progresso", { max: String(x.meta), value: String(Math.min(x.meta, x.pontos)), "aria-label": x.nome + ": " + x.pontos + " de " + x.meta + " pontos" }),
            el("span.t-mini", { texto: x.pontos + " de " + x.meta + " pontos · " + x.falhas + " de " + x.limite + " falhas · " + ({ aberto: "em curso", vencido: "meta alcançada", perdido: "falhou", encerrado: "encerrado" }[x.estado] || x.estado) + " · " + x.quem.map(nomePc).join(", ") }),
            x.historico && x.historico.length ? el("details", {}, [el("summary", { texto: "Rolagens (" + x.historico.length + ")" }), el("ul", {}, x.historico.map(function (t) { return el("li.t-mini", { texto: t }); }))]) : null,
            comoMestre ? el("div.faixa", {}, [
              x.estado === "aberto" ? botao("Ajustar…", function () { ajustarEstendido(x); }) : null,
              x.estado === "aberto" ? botao("Encerrar", function () { operar({ tipo: "estendido", acao: "encerrar", id: x.id }); }) : null,
              botao("Remover", function () { operar({ tipo: "estendido", acao: "remover", id: x.id }); }, { classe: "r-botao--fantasma" }),
            ]) : null,
          ]);
        })) : linha("Nenhum teste estendido."),
        comoMestre ? UI.recolhivel({ titulo: "Novo teste estendido", conteudo: el("div.pilha", { dataset: { formulario: "estendido" } }, [
          linha("Cada sucesso soma a RA; três falhas perdem o teste. No aberto, cada um usa uma perícia que o grupo ainda não usou."),
          el("div.o2-criar__campos", {}, [
            UI.campo({ rotulo: "Nome", limite: 120, dica: "Atravessar o pântano", aoMudar: function (v) { st.nome = v; } }),
            UI.campo({ rotulo: "Perícia", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Livre (teste aberto)" }].concat(K().listaDePericias().map(function (p) { return { valor: p.chave, rotulo: K().nomeDaPericia(null, p.chave, e.ambientacao) }; })), aoMudar: function (v) { st.pericia = v; } }),
            UI.campo({ rotulo: "DT", tipo: "numero", valor: st.dt, aoMudar: function (v) { st.dt = v; } }),
            UI.campo({ rotulo: "Meta de pontos", tipo: "numero", valor: st.meta, ajuda: "20 simples, 35 moderado, 50 complexo.", aoMudar: function (v) { st.meta = v; } }),
            UI.campo({ rotulo: "Falhas que perdem", tipo: "numero", valor: st.limite, aoMudar: function (v) { st.limite = v; } }),
          ]),
          el("div.faixa", {}, pcs().map(function (p) { return marca(p.nome, false, function (v) { st.quem = st.quem.filter(function (y) { return y !== p.id; }); if (v) st.quem.push(p.id); }, { rascunho: "est:" + p.id }); })),
          botao("Abrir o teste", function () { if (!st.quem.length) { UI.avisoAtencao("Escolha quem participa."); return; } operar({ tipo: "estendido", acao: "criar", nome: st.nome, pericia: st.pericia, aberto: !st.pericia, dt: U.inteiro(st.dt, K().DT_COMUM), meta: U.inteiro(st.meta, 20), limite: U.inteiro(st.limite, 3), quem: st.quem }); }, { classe: "r-botao--principal" }),
        ]) }) : linha("Teste pela ficha do personagem: o aviso aparece no topo dela."),
      ]));
    }
    function ajustarEstendido(x) {
      var st = { pontos: x.pontos, falhas: x.falhas };
      UI.modal({ titulo: "Ajustar " + x.nome, classe: "o2-janela", conteudo: [el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "Pontos", tipo: "numero", valor: String(x.pontos), aoDigitar: true, aoMudar: function (v) { st.pontos = U.inteiro(v, x.pontos); } }),
        UI.campo({ rotulo: "Falhas", tipo: "numero", valor: String(x.falhas), aoDigitar: true, aoMudar: function (v) { st.falhas = U.inteiro(v, x.falhas); } }),
      ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Ajustar", classe: "r-botao--principal", aoClicar: function (f) { return naJanela(f, { tipo: "estendido", acao: "ajustar", id: x.id, pontos: st.pontos, falhas: st.falhas }); } }] });
    }
    function pedidos(e, comoMestre) {
      var abertos = e.pedidos.slice().reverse().slice(0, 8);
      if (!abertos.length) return linha("Nenhum teste pedido.");
      return el("ul.o2-pedidos", {}, abertos.map(function (p) {
        return el("li.o2-pedido", {}, [
          el("strong", { texto: p.rotulo + (p.dt !== null && p.dt !== undefined ? " (DT " + p.dt + ")" : "") + (p.aberto ? "" : " · encerrado") }),
          el("ul", {}, p.alvos.map(function (a) { var r = p.respostas[a]; return el("li.t-mini", { texto: nomePc(a) + ": " + (r ? r.total + (r.critico ? " CRÍTICO" : r.falhaCritica ? " FALHA CRÍTICA" : r.sucesso === true ? " sucesso" : r.sucesso === false ? " falha" : "") : "aguardando") }); })),
          comoMestre && p.aberto ? botao("Encerrar", function () { operar({ tipo: "fecharPedido", id: p.id }); }) : null,
        ]);
      }));
    }
    function testesAguardando(e) {
      var l = (e.testes || []).filter(function (t) { return t.estado === "aguardando"; });
      return UI.painel("Testes aguardando escolhas pós-rolagem", l.length ? el("ul", {}, l.map(function (t) { return el("li", {}, [el("span", { texto: t.nome + " · " + t.montagem.rotulo + ": " + ME().descreverResultado(t.resultado) }), mestre() ? botao("Fazer valer como está", function () { operar({ tipo: "resolverTeste", testeId: t.id, confirmar: true }); }) : null]); })) : linha("Nenhum."));
    }

    function abaPersonagens(e) {
      if (!pcs().length) return linha("Nenhum personagem de Ordem II vinculado a esta campanha.");
      return el("div.o2-mesa__pcs", {}, pcs().map(function (p) {
        var x = p.resumo || {};
        var conds = (x.condicoes || []).filter(function (c) { return c !== "pavor"; }).map(function (c) { return R().NOMES_CONDICAO[c] || c; });
        return el("article.o2-mesa__pc", {}, [
          el("header", {}, [el("h3", { texto: p.nome }), el("span.t-mini", { texto: [x.perfilNome, x.vocacao, x.ocupacao, x.nivel ? "nível " + x.nivel : "", x.patamar ? K().PATAMARES[x.patamar].nome.toLowerCase() : "", x.ambientacao && x.ambientacao !== e.ambientacao ? "ambientação " + K().AMBIENTACOES[x.ambientacao].curto : ""].filter(Boolean).join(" · ") })]),
          x.pv ? el("p.o2-mesa__pc-rec", { texto: "PV " + x.pv.atual + "/" + x.pv.max + (x.pv.temp ? " +" + x.pv.temp + " temp." : "") + (x.pv.naoLetal ? " (" + x.pv.naoLetal + " NL)" : "") + " · PD " + x.pd.atual + "/" + x.pd.max + (x.pd.temp ? " +" + x.pd.temp + " temp." : "") + " · Armadura " + x.armadura.atual + "/" + x.armadura.max + (x.pavor ? " · Pavor d" + x.pavor : "") + (x.lesoes ? " · " + x.lesoes + " lesão(ões)" : "") + (x.traumas ? " · " + x.traumas + " trauma(s)" : "") }) : null,
          conds.length ? el("p", {}, conds.map(function (c) { return el("span.r-etiqueta.r-etiqueta--aviso", { texto: c }); })) : null,
          el("div.faixa", {}, [
            botao("Dano…", function () { abrirDano(p.id, p.nome); }, { classe: "r-botao--principal" }),
            botao("Curar…", function () { abrirCura(p.id, p.nome); }),
            botao(x.pavor ? "Pavor +1 passo" : "Dar pavor (d6)", function () { operar({ tipo: "pavor", personagem: p.id, acao: "dar" }); }),
            x.pavor ? botao("Tirar pavor", function () { operar({ tipo: "pavor", personagem: p.id, acao: "remover" }); }) : null,
            botao("Temporários…", function () { abrirTemporarios(p.id, p.nome); }),
            botao("Condições…", function () { abrirCondicoes(p.id, p.nome, x); }),
            botao("Zerar contadores de lesão/trauma", function () { operar({ tipo: "corrigir", personagem: p.id, alvo: "contadores" }); }),
          ]),
          EVT() ? EVT().mestre.personagem(m91(), p) : null,
          PN() ? PN().mestre.personagem(m91(), p) : null,
        ]);
      }));
    }
    function abrirDano(pid, nome, participante) {
      var st = { valor: 1, tipo: "fisico", naoLetal: false, armadura: false, externo: true, tipoDano: "", deFogo: false };
      UI.modal({ titulo: "Dano em " + nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
        UI.campo({ rotulo: "Quanto", tipo: "numero", valor: "1", aoDigitar: true, aoMudar: function (v) { st.valor = U.inteiro(v, 0); } }),
        UI.campo({ rotulo: "Tipo", tipo: "selecao", valor: "fisico", opcoes: [{ valor: "fisico", rotulo: "Físico (PV)" }, { valor: "emocional", rotulo: "Emocional (PD)" }], aoMudar: function (v) { st.tipo = v; } }),
        UI.campo({ rotulo: "Tipo de dano", tipo: "selecao", valor: "", ajuda: "Decide que armadura serve.", opcoes: [{ valor: "", rotulo: "Não informado" }].concat(Object.keys(K().TIPOS_DANO).filter(function (k) { return k !== "emocional"; }).map(function (k) { return { valor: k, rotulo: K().TIPOS_DANO[k] }; })), aoMudar: function (v) { st.tipoDano = v; } }),
        marca("Veio de arma de fogo", false, function (v) { st.deFogo = v; }),
        marca("Não letal (anotado à parte)", false, function (v) { st.naoLetal = v; }),
        marca("Gastar 1 ponto de armadura (−10)", false, function (v) { st.armadura = v; }),
        marca("Efeito externo (desmarque para gasto voluntário: sem trauma)", true, function (v) { st.externo = v; }),
      ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (f) { return naJanela(f, Object.assign({ tipo: "dano", valor: st.valor, danoTipo: st.tipo, naoLetal: st.naoLetal, armadura: st.armadura, externo: st.externo, tipoDano: st.tipoDano, deFogo: st.deFogo }, participante ? { participante: participante } : { personagem: pid })); } }] });
    }
    function abrirCura(pid, nome) {
      var st = { valor: 1, recurso: "pv" };
      UI.modal({ titulo: "Curar " + nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
        UI.campo({ rotulo: "Quanto", tipo: "numero", valor: "1", aoDigitar: true, aoMudar: function (v) { st.valor = U.inteiro(v, 0); } }),
        UI.campo({ rotulo: "Recurso", tipo: "selecao", valor: "pv", opcoes: [{ valor: "pv", rotulo: "PV" }, { valor: "pd", rotulo: "PD" }], aoMudar: function (v) { st.recurso = v; } }),
      ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Curar", classe: "r-botao--principal", aoClicar: function (f) { return naJanela(f, { tipo: "curar", personagem: pid, valor: st.valor, recurso: st.recurso }); } }] });
    }
    function abrirTemporarios(pid, nome) {
      var st = { valor: 3, recurso: "pv", definir: false };
      UI.modal({ titulo: "Pontos temporários de " + nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, [
        linha("São gastos antes dos normais e não voltam com cura."),
        UI.campo({ rotulo: "Quanto", tipo: "numero", valor: "3", aoDigitar: true, aoMudar: function (v) { st.valor = U.inteiro(v, 0); } }),
        UI.campo({ rotulo: "Recurso", tipo: "selecao", valor: "pv", opcoes: [{ valor: "pv", rotulo: "PV" }, { valor: "pd", rotulo: "PD" }], aoMudar: function (v) { st.recurso = v; } }),
        marca("Trocar o valor de agora (em vez de somar)", false, function (v) { st.definir = v; }),
      ])], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Dar", classe: "r-botao--principal", aoClicar: function (f) { return naJanela(f, { tipo: "temporarios", personagem: pid, valor: st.valor, recurso: st.recurso, definir: st.definir }); } }] });
    }
    /* Uma condição do Gamma, com o atributo e a duração, num personagem ou
       num participante do combate. */
    function darCondicao(alvo, atuais, mudou) {
      var st = { chave: "", atributo: "fisico", expira: "cena", rodadas: "1" }, area = el("div.pilha");
      function desenhar() {
        var d = K().CONDICOES[st.chave];
        U.trocar(area, [
          atuais().length ? el("div.faixa", {}, atuais().map(function (c) { return botao("Tirar " + (R().NOMES_CONDICAO[c.id] || c.id) + (c.atributo ? " (" + K().ATRIBUTOS[c.atributo].nome + ")" : ""), function () { operar(Object.assign({ tipo: "condicao", chave: c.id, atributo: c.atributo, valor: false }, alvo)).then(function (r) { if (r && r.ok) desenhar(); }); }); })) : linha("Nenhuma condição ativa."),
          UI.campo({ rotulo: "Dar uma condição", tipo: "selecao", valor: st.chave, opcoes: [{ valor: "", rotulo: "Escolha…" }].concat(Object.keys(K().CONDICOES).map(function (k) { return { valor: k, rotulo: K().CONDICOES[k].nome }; })), aoMudar: function (v) { st.chave = v; desenhar(); } }),
          d ? linha(d.texto) : null,
          d && d.atributo ? UI.campo({ rotulo: "Atributo", tipo: "selecao", valor: st.atributo, opcoes: K().ORDEM_ATRIBUTOS.map(function (k) { return { valor: k, rotulo: K().ATRIBUTOS[k].nome }; }), aoMudar: function (v) { st.atributo = v; } }) : null,
          d && !d.estado ? UI.campo({ rotulo: "Dura", tipo: "selecao", valor: st.expira, opcoes: [{ valor: "rodada", rotulo: "algumas rodadas" }, { valor: "cena", rotulo: "até o fim da cena" }, { valor: "missao", rotulo: "até o fim da missão" }, { valor: "permanente", rotulo: "até o Mestre tirar" }], aoMudar: function (v) { st.expira = v; desenhar(); } }) : null,
          d && st.expira === "rodada" ? UI.campo({ rotulo: "Rodadas", tipo: "numero", valor: st.rodadas, aoDigitar: true, aoMudar: function (v) { st.rodadas = v; } }) : null,
          d ? botao("Dar " + d.nome, function () { operar(Object.assign({ tipo: "condicao", chave: st.chave, valor: true, atributo: d.atributo ? st.atributo : undefined, expira: st.expira, rodadas: st.expira === "rodada" ? U.inteiro(st.rodadas, 1) : undefined }, alvo)).then(function (r) { if (r && r.ok) { st.chave = ""; desenhar(); } }); }, { classe: "r-botao--principal" }) : null,
        ]);
      }
      desenhar();
      return area;
    }
    function condicoesDoResumo(pid) {
      var p = pcs().filter(function (y) { return y.id === pid; })[0], l = (p && p.resumo && p.resumo.condicoes) || [];
      return l.filter(function (c) { return K().CONDICOES[c] && !K().CONDICOES[c].estado; }).map(function (c) { return { id: c }; });
    }
    function abrirCondicoes(pid, nome, x) {
      var atuais = x.condicoes || [];
      UI.modal({ titulo: "Condições de " + nome, classe: "o2-janela", conteudo: [el("div.pilha", {}, ["caido", "inconsciente", "moribundo", "perdeAcao", "morto"].map(function (c) {
        /* Sem o sim do servidor, a marca volta. */
        var m = marca(R().NOMES_CONDICAO[c], atuais.indexOf(c) >= 0, function (v) { operar({ tipo: "condicao", personagem: pid, chave: c, valor: v }).then(function (r) { if (!r || !r.ok) m.querySelector("input").checked = !v; }); });
        return m;
      }).concat([darCondicao({ personagem: pid }, function () { return condicoesDoResumo(pid); }), linha("Correções graves (desfazer morte/colapso) ficam no histórico da ficha."), botao("Desfazer morte/colapso", function () { operar({ tipo: "corrigir", personagem: pid, alvo: "vida" }); })]))], botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }] });
    }

    /* ---------------- COMBATE ---------------- */
    function abaCombate(e) {
      var c = e.combate;
      if (!c.ativo) return iniciarCombate(e);
      var fase = c.ordemFases[c.fase];
      var daFase = c.declaracoes.filter(function (d) { return d.rodada === c.rodada; });
      return el("div.pilha", {}, [
        UI.painel("Rodada " + c.rodada + (c.rodada === 0 ? " (antecipada: só quem usou Antecipação Tática)" : ""), el("div.pilha", {}, [
          el("ol.o2-fases", {}, c.ordemFases.map(function (f, i) { return el("li" + (i === c.fase ? ".o2-fases__atual" : i < c.fase ? ".o2-fases__feita" : ""), { "aria-current": i === c.fase ? "step" : null, texto: (i === c.fase ? "▶ " : i < c.fase ? "✓ " : "") + K().FASES[f].nome + (i === c.fase && c.etapa === "rolada" ? " (rolada)" : "") }); })),
          el("div.faixa", {}, [
            fase ? botao(c.etapa === "declarar" ? "Rolar a " + K().FASES[fase].nome : "Aplicar a " + K().FASES[fase].nome + " (simultâneo)", function () { operar(ME().daqui(e, { tipo: "aplicarFase" })); }, { classe: "r-botao--principal" }) : null,
            botao("Próxima rodada", function () { operar({ tipo: "proximaRodada", rodada: c.rodada }); }, { classe: fase ? "" : "r-botao--principal" }),
            botao("Encerrar combate", function () { operar(ME().daqui(e, { tipo: "encerrarCombate" })); }, { classe: "r-botao--fantasma" }),
          ]),
          linha("Ações na mesma fase acontecem ao mesmo tempo: quem cai nela ainda resolve a ação; quem cai antes de uma fase posterior não age nela."),
          e.proc && (e.proc.agarres || []).length ? el("p.o2-privado", { texto: "Sendo afogados: " + e.proc.agarres.map(function (a) { var v = ME().participante(e, a.vitima), q = ME().participante(e, a.por); return (v ? v.nome : "?") + (q ? " (por " + q.nome + ")" : ""); }).join(", ") + " — perdem o dano no fim da rodada; só podem escapar." }) : null,
          daFase.length ? el("ul.o2-declaracoes", {}, daFase.map(function (d) {
            var alvo = ME().participante(e, d.alvo);
            var res = d.resultado ? " — " + ME().descreverResultado(d.resultado) : "";
            return el("li", {}, [el("span", { texto: d.nome + ": " + K().ACOES_COMBATE[d.acao].nome + (alvo ? " → " + alvo.nome : "") + " · " + K().FASES[d.fase].nome + " · " + d.estado + res + (d.motivo ? " (" + d.motivo + ")" : "") }), d.estado === "declarada" ? botao("Cancelar", function () { operar({ tipo: "cancelarDeclaracao", id: d.id }); }) : null]);
          })) : linha("Nenhuma ação declarada nesta rodada."),
          declararNpc(e),
        ])),
        UI.painel("Participantes", el("ul.o2-participantes", {}, c.participantes.map(function (p) {
          var bl = p.tipo === "npc" ? p.bloco : null;
          var res = p.tipo === "pc" ? (pcs().filter(function (x) { return x.id === p.personagemId; })[0] || {}).resumo : null;
          return el("li.o2-participante", {}, [
            el("strong", { texto: p.nome + (p.oculto ? " (oculto)" : "") }),
            el("span.t-mini", { texto: bl ? " PV " + bl.recursos.pv.atual + "/" + bl.recursos.pv.max + (R().armaduraMax(bl) ? " · Armadura " + R().armaduraAtual(bl) : "") + (bl.estado.inconsciente ? " · fora de combate" : "") + (bl.estado.caido ? " · caído" : "") : res && res.pv ? " PV " + res.pv.atual + "/" + res.pv.max + " · PD " + res.pd.atual + "/" + res.pd.max : "" }),
            el("span.faixa", {}, (bl ? R().condicoes(bl) : res && res.condicoes || []).filter(function (k) { return K().CONDICOES[k]; }).map(function (k) { return el("span.r-etiqueta.r-etiqueta--aviso", { title: K().CONDICOES[k].texto, texto: K().CONDICOES[k].nome }); })),
            el("label.o2-participante__zona", {}, [el("span.t-mini", { texto: "Zona" }), el("select.r-entrada", { "aria-label": "Zona de " + p.nome, onchange: function (ev) { operar({ tipo: "configurarParticipante", ator: p.id, zona: Number(ev.currentTarget.value) }); } }, [1, 2, 3].map(function (n) { return el("option", { value: String(n), selected: ((c.zonas || {})[p.id] || 1) === n, texto: String(n) }); }))]),
            p.tipo === "npc" ? botao("Condições…", function () { UI.modal({ titulo: "Condições de " + p.nome, classe: "o2-janela", conteudo: [darCondicao({ participante: p.id }, function () { var q = ME().participante(estado(), p.id); return q && q.bloco ? q.bloco.estado.condicoes : []; })], botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }] }); }) : null,
            p.tipo === "npc" ? botao("Dano…", function () { abrirDano("", p.nome, p.id); }) : null,
            p.tipo === "npc" ? botao(p.oculto ? "Revelar" : "Ocultar", function () { operar({ tipo: "configurarParticipante", ator: p.id, oculto: !p.oculto }); }) : null,
            botao("Tirar", function () { operar({ tipo: "removerParticipante", id: p.id }); }, { classe: "r-botao--fantasma" }),
          ]);
        }).concat([el("li", {}, [formNpc(e)])]))),
        configurarFases(e),
      ]);
    }
    function iniciarCombate(e) {
      var st = { pcs: pcs().map(function (p) { return p.id; }), antecipar: false };
      return UI.painel("Iniciar combate", el("div.pilha", { dataset: { formulario: "iniciar-combate" } }, [
        linha("Três fases por rodada: Geral → Distância → Corpo a corpo. Uma ação por rodada, mais as livres; no máximo uma ação extra, que não acumula."),
        el("div.faixa", {}, pcs().map(function (p) { return marca(p.nome, true, function (v) { st.pcs = st.pcs.filter(function (x) { return x !== p.id; }); if (v) st.pcs.push(p.id); }, { rascunho: "de:" + p.id, todos: "" }); })),
        marca("Começar com a rodada antecipada (para quem tem Antecipação Tática)", false, function (v) { st.antecipar = v; }),
        botao("Iniciar", function () { operar(ME().daqui(e, { tipo: "iniciarCombate", personagens: st.pcs, antecipar: st.antecipar })); }, { classe: "r-botao--principal" }),
      ]));
    }
    function formNpc(e) {
      var st = { nome: "", pv: 10, fisico: 6, luta: 6, pontaria: 4, acrobacia: 4, percepcao: 4, armadura: 0, ataque: "Ataque", alcance: "corpo", dano: 1, oculto: false, objeto: false, dtAtaque: 7 };
      function n(rot, k) { return UI.campo({ rotulo: rot, tipo: "numero", valor: String(st[k]), aoMudar: function (v) { st[k] = U.inteiro(v, st[k]); } }); }
      function d(rot, k) { return UI.campo({ rotulo: rot, tipo: "selecao", valor: String(st[k]), opcoes: [4, 6, 8, 10, 12].map(function (f) { return { valor: String(f), rotulo: "d" + f }; }), aoMudar: function (v) { st[k] = Number(v); } }); }
      return UI.recolhivel({ titulo: "+ NPC", conteudo: el("div.pilha", {}, [
        el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Nome", limite: 120, aoMudar: function (v) { st.nome = v; } }), n("PV", "pv"), n("Armadura (pontos)", "armadura")]),
        el("div.o2-criar__campos", {}, [d("Físico", "fisico"), d("Luta", "luta"), d("Pontaria", "pontaria"), d("Acrobacia", "acrobacia"), d("Percepção", "percepcao")]),
        el("div.o2-criar__campos", {}, [UI.campo({ rotulo: "Ataque", valor: st.ataque, limite: 60, aoMudar: function (v) { st.ataque = v; } }), UI.campo({ rotulo: "Alcance", tipo: "selecao", valor: "corpo", opcoes: [{ valor: "corpo", rotulo: "Corpo a corpo" }, { valor: "distancia", rotulo: "À distância" }], aoMudar: function (v) { st.alcance = v; } }), n("Dano (RA +)", "dano")]),
        marca("Oculto dos jogadores", false, function (v) { st.oculto = v; }),
        marca("É um objeto (porta, cadeado, motor): não age e tem DT própria", false, function (v) { st.objeto = v; }),
        el("div.o2-criar__campos", {}, [n("DT para acertar o objeto", "dtAtaque"), UI.campo({ rotulo: "Objeto comum", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Próprio" }].concat(K().OBJETOS.map(function (o, i) { return { valor: String(i), rotulo: o.nome }; })), ajuda: "Preenche os PV e a DT ao adicionar.", aoMudar: function (v) { st.modelo = v; } })]),
        botao("Adicionar", function () {
          var ob = st.modelo ? K().OBJETOS[Number(st.modelo)] : null;
          if (ob || st.objeto) { operar({ tipo: "adicionarNpc", npc: { nome: st.nome || (ob ? ob.nome : "Objeto"), pv: ob ? ob.pv : st.pv, oculto: st.oculto, objeto: true, dtAtaque: ob ? ob.dt : st.dtAtaque } }); return; }
          operar({ tipo: "adicionarNpc", npc: { nome: st.nome, pv: st.pv, armadura: st.armadura, oculto: st.oculto, atributos: { fisico: st.fisico }, pericias: { luta: st.luta, pontaria: st.pontaria, acrobacia: st.acrobacia, percepcao: st.percepcao, intuicao: 4, vigor: 4 }, ataques: [{ nome: st.ataque, alcance: st.alcance, dano: st.dano }] } });
        }, { classe: "r-botao--principal" }),
      ]) });
    }
    function declararNpc(e) {
      var npcs = e.combate.participantes.filter(function (p) { return p.tipo === "npc" && !p.objeto; });
      if (!npcs.length) return null;
      var st = { ator: npcs[0].id, acao: "agredirCorpo", alvo: "", arma: "" };
      var alvos = e.combate.participantes;
      return UI.recolhivel({ titulo: "Declarar pelos NPCs", conteudo: el("div.o2-criar__campos", {}, [
        UI.campo({ rotulo: "NPC", tipo: "selecao", valor: st.ator, opcoes: npcs.map(function (p) { return { valor: p.id, rotulo: p.nome }; }), aoMudar: function (v) { st.ator = v; } }),
        UI.campo({ rotulo: "Ação", tipo: "selecao", valor: st.acao, opcoes: Object.keys(K().ACOES_COMBATE).map(function (k) { return { valor: k, rotulo: K().ACOES_COMBATE[k].nome }; }), aoMudar: function (v) { st.acao = v; } }),
        UI.campo({ rotulo: "Alvo", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(alvos.map(function (p) { return { valor: p.id, rotulo: p.nome }; })), aoMudar: function (v) { st.alvo = v; } }),
        botao("Declarar", function () { operar({ tipo: "declarar", ator: st.ator, acao: st.acao, alvo: st.alvo }); }, { classe: "r-botao--principal" }),
      ]) });
    }
    function configurarFases(e) {
      var ordem = e.combate.ordemFases.slice();
      return UI.recolhivel({ titulo: "Ordem das fases (configurável por cena)", conteudo: el("div.pilha", {}, [
        linha("Padrão: Geral → Distância → Corpo a corpo. Também dá para usar quatro: Suporte → Distância → Corpo a corpo → Final. Trocar no meio da rodada não perde nem repete ação."),
        el("div.faixa", {}, [botao("Três fases", function () { operar({ tipo: "configurarFases", preset: "tres" }); }), botao("Quatro fases", function () { operar({ tipo: "configurarFases", preset: "quatro" }); })]),
        el("div.o2-criar__campos", {}, [0, 1, 2, 3].map(function (i) { return UI.campo({ rotulo: (i + 1) + "ª fase", tipo: "selecao", valor: ordem[i] || "", opcoes: [{ valor: "", rotulo: "—" }].concat(Object.keys(K().FASES).map(function (f) { return { valor: f, rotulo: K().FASES[f].nome }; })), aoMudar: function (v) { ordem[i] = v; } }); })),
        botao("Salvar a ordem", function () { operar({ tipo: "configurarFases", ordem: ordem.filter(Boolean) }); }),
      ]) });
    }
    function abaInvestigacao(e) {
      var inv = e.investigacao;
      var pend = inv.solicitacoes.filter(function (s) { return s.estado === "pendente"; });
      return el("div.pilha", {}, [
        pend.length ? UI.painel("Solicitações", el("ul.o2-solicitacoes", {}, pend.map(function (s) {
          var st = { pericia: s.pericia || "", dt: s.dt || 10, resposta: "" };
          return el("li.o2-solicitacao", { dataset: { registro: "solicitacao:" + s.id } }, [
            el("strong", { texto: { recapitular: "Recapitular", compartilhar: "Compartilhar", interagir: "Interagir", critico: "Crítico examinando" }[s.tipo] + " — " + s.nome + (s.nomeAliado ? " → " + s.nomeAliado : "") }),
            s.descricao ? el("p", { texto: s.descricao }) : null,
            s.tipo === "interagir" || s.tipo === "critico" ? UI.campo({ rotulo: s.tipo === "critico" ? "A informação adicional (ou dê uma pista nova em Desafios → Escolher a pista nova)" : "Resposta (pela descrição contextual)", tipo: "area", linhas: 2, limite: 1200, aoMudar: function (v) { st.resposta = v; } }) : el("div.o2-criar__campos", {}, [
              UI.campo({ rotulo: "Perícia do teste", tipo: "selecao", valor: st.pericia, opcoes: K().listaDePericias().map(function (p) { return { valor: p.chave, rotulo: K().nomeDaPericia(null, p.chave, e.ambientacao) }; }), aoMudar: function (v) { st.pericia = v; } }),
              UI.campo({ rotulo: "DT", tipo: "numero", valor: String(st.dt), aoMudar: function (v) { st.dt = U.inteiro(v, 10); } }),
            ]),
            el("div.faixa", {}, s.tipo === "interagir" || s.tipo === "critico" ? [botao("Responder", function () { operar({ tipo: "resolverSolicitacao", id: s.id, aprovar: true, resposta: st.resposta }); }, { classe: "r-botao--principal" })]
              : [botao("Aprovar (recapitulação coerente)", function () { operar({ tipo: "resolverSolicitacao", id: s.id, aprovar: true, pericia: st.pericia, dt: st.dt }); }, { classe: "r-botao--principal" }), botao("Não aprovar", function () { operar({ tipo: "resolverSolicitacao", id: s.id, aprovar: false }); })]),
          ]);
        }))) : null,
        UI.painel("Dar uma pista", darPista(e)),
        PT().mestre.quadro(m91(), editarPonto),
        mem.editandoPonto && mem.editandoPonto.id ? UI.painel("Editando: " + mem.editandoPonto.nome, editorDePonto(e, mem.editandoPonto)) : null,
        UI.painel("Novo ponto de interesse", el("div.pilha", {}, [botao("+ Ponto de interesse", function () { editarPonto({ id: "", nome: "", descricao: "", revelado: true, pistas: [{ pericias: ["percepcao"], dt: 6, texto: "" }], contextual: "", notaPrivada: "" }); })].concat(mem.editandoPonto && !mem.editandoPonto.id ? [editorDePonto(e, mem.editandoPonto)] : []))),
        UI.painel("Travas da cena", linha("Recapitular: " + (inv.travas.recapitular ? "travado (já houve sucesso)" : "livre") + " · Compartilhar: " + (inv.travas.compartilhar ? "travado" : "livre") + ". Nova cena destrava.")),
      ]);
    }
    /* O editor escreve numa cópia; do que ela mudou é que o ponto de agora
       recebe, ao salvar. */
    function editarPonto(p) {
      var c = mem.editandoPonto = JSON.parse(JSON.stringify(p));
      function campo(chave, rotulo) { return { chave: chave, rotulo: rotulo, valor: function () { return c[chave]; } }; }
      mem.edicaoPonto = UI.edicao(p, [campo("nome", "Nome"), campo("descricao", "Descrição básica"), campo("contextual", "Descrição contextual"), campo("notaPrivada", "Nota privada"), campo("revelado", "Revelado aos jogadores"),
        { chave: "pistas", rotulo: "Quadro de informações", valor: function () { return ME().normalizarPonto(c).pistas; }, mostrar: function (l) { return l.length + (l.length === 1 ? " linha" : " linhas"); } },
        { chave: "ferramentas", rotulo: "O que as ferramentas mostram", valor: function () { return ME().normalizarPonto(c).ferramentas; }, mostrar: function (f) { return Object.keys(f).length + " ferramenta(s)"; } }]);
      lerDocumentos();
      pintar();
    }
    /* Os documentos que dá para ligar a uma pista: lidos ao abrir o editor, não
       a cada volta. Sem eles, a pista só de texto se edita do mesmo jeito. */
    function lerDocumentos() {
      mem.documentos = null;
      global.RAMAApi.listarDocumentos(ctx.campanhaId, { segundoPlano: true }).then(function (r) {
        mem.documentos = r.ok ? r.dados || [] : "falhou";
        mem.camposDeDocumento.forEach(function (fn) { fn(); });
      });
    }
    function campoDeDocumento(q) {
      var lugar = el("div");
      function por() {
        var falhou = mem.documentos === "falhou", l = Array.isArray(mem.documentos) ? mem.documentos : [], atual = q.documentoId || "";
        var opcoes = [{ valor: "", rotulo: "Nenhum" }].concat(l.map(function (d) { return { valor: d.id, rotulo: d.nome }; }));
        if (atual && !l.some(function (d) { return d.id === atual; })) opcoes.push({ valor: atual, rotulo: Array.isArray(mem.documentos) ? "(documento que saiu da campanha)" : "(o documento já ligado)" });
        U.trocar(lugar, UI.campo({ rotulo: "Documento da campanha (opcional)", tipo: "selecao", valor: atual, opcoes: opcoes,
          ajuda: falhou ? "Não deu para ler os documentos agora. A ligação fica como está." : !mem.documentos ? "Lendo os documentos…" : !l.length ? "Crie o documento na aba Documentos e volte aqui." : "Ligar não dá acesso a ninguém: você decide ao revelar.",
          aoMudar: function (v) { q.documentoId = v; } }));
      }
      mem.camposDeDocumento.push(por);
      por();
      return lugar;
    }
    /* O que cada ferramenta da Ordo Realitas mostra neste ponto. */
    function camposDasFerramentas(p) {
      var f = p.ferramentas = p.ferramentas || {};
      function de(k) { return f[k] || (f[k] = { texto: "" }); }
      function linhas(k, chave, rotulo, ajuda) { return UI.campo({ rotulo: rotulo, tipo: "area", linhas: 2, limite: 1500, ajuda: ajuda, valor: ((f[k] || {})[chave] || []).join("\n"), aoMudar: function (v) { de(k)[chave] = v.split("\n").map(function (t) { return t.trim(); }).filter(Boolean); } }); }
      return UI.recolhivel({ titulo: "O que as ferramentas da Ordo Realitas mostram aqui (opcional)", conteudo: el("div.pilha", {}, [linha("Vazio: sem reação. O laser aponta os pontos que têm algo escrito aqui.")].concat(K().ORDEM_FERRAMENTAS.filter(function (k) { return k !== "laser" && k !== "compendium"; }).map(function (k) {
        var x = f[k] || {};
        return el("div.o2-criar__campos", {}, [
          UI.campo({ rotulo: K().FERRAMENTAS[k].nome, limite: 1200, valor: x.texto || "", aoMudar: function (v) { de(k).texto = v; } }),
          k === "laboratorio" ? UI.campo({ rotulo: "Análise", tipo: "selecao", valor: String(x.sequencia || ""), opcoes: [{ valor: "", rotulo: "direta, sem dados" }].concat([4, 5, 6].map(function (n) { return { valor: String(n), rotulo: "sequência de " + n + " dados" }; })), aoMudar: function (v) { de(k).sequencia = Number(v) || 0; } }) : null,
          k === "radio" ? linhas(k, "conjuntos", "Frases verdadeiras", "Uma por linha: o teste de Tecnologia tira as falsas.") : null,
          k === "radio" ? linhas(k, "falsos", "Frases falsas", "Uma por linha.") : null,
        ]);
      }))) });
    }
    function salvarPonto(p) {
      var agora = p.id ? estado().investigacao.pontos.filter(function (x) { return x.id === p.id; })[0] : null;
      var v = p.id ? mem.edicaoPonto.conferir(mem.edicaoPonto.valores(), agora) : Object.assign({}, p, { id: undefined });
      if (v) operar({ tipo: "ponto", ponto: Object.assign({}, agora, v) }).then(function (r) { if (r && r.ok) { mem.editandoPonto = null; pintar(); } });
    }
    function editorDePonto(e, p) {
      var pericias = K().listaDePericias().map(function (x) { return { valor: x.chave, rotulo: K().nomeDaPericia(null, x.chave, e.ambientacao) }; }).concat(K().especializacoes(e.ambientacao).map(function (esp) { return { valor: "aptidao:" + esp.toLowerCase(), rotulo: "Aptidão (" + esp + ")" }; }));
      /* A pista de agora está sempre na lista, escrita como foi gravada (sem
         acento, com o nome antigo ou com outra especialização). */
      function chaveIgual(k) { return U.chaveDeBusca(K().ALIASES[k] || k); }
      function opcoesCom(atual) {
        if (!atual || pericias.some(function (x) { return x.valor === atual; })) return pericias;
        var igual = pericias.filter(function (x) { return chaveIgual(x.valor) === chaveIgual(atual); })[0], c = atual.split(":");
        if (igual) return pericias.map(function (x) { return x === igual ? { valor: atual, rotulo: x.rotulo } : x; });
        return pericias.concat([{ valor: atual, rotulo: K().nomeDaPericia(null, c[0]) + (c[1] ? " (" + c.slice(1).join(":") + ")" : "") }]);
      }
      var area = el("div.pilha.o2-editor-ponto");
      function desenhar() {
        mem.camposDeDocumento = [];
        U.trocar(area, [
          UI.campo({ rotulo: "Nome", valor: p.nome, limite: 120, aoMudar: function (v) { p.nome = v; } }),
          UI.campo({ rotulo: "Descrição básica (os jogadores ouvem)", tipo: "area", linhas: 2, valor: p.descricao, limite: 2000, aoMudar: function (v) { p.descricao = v; } }),
          el("h4.t-secao", { texto: "Quadro de informações" }),
          el("div.pilha", {}, p.pistas.map(function (q, i) {
            return el("div.o2-criar__campos.o2-editor-ponto__pista", {}, [
              UI.campo({ rotulo: "Perícia", tipo: "selecao", valor: q.pericias[0] || "", opcoes: q.pericias[0] ? opcoesCom(q.pericias[0]) : [{ valor: "", rotulo: "—" }].concat(pericias), aoMudar: function (v) { q.pericias[0] = v; } }),
              UI.campo({ rotulo: "ou outra (opcional)", tipo: "selecao", valor: q.pericias[1] || "", opcoes: [{ valor: "", rotulo: "—" }].concat(opcoesCom(q.pericias[1])), aoMudar: function (v) { if (v) q.pericias[1] = v; else q.pericias = q.pericias.slice(0, 1); } }),
              UI.campo({ rotulo: "DT", tipo: "numero", valor: String(q.dt), aoMudar: function (v) { q.dt = U.inteiro(v, 6); } }),
              UI.campo({ rotulo: "Informação", tipo: "area", linhas: 2, valor: q.texto, limite: 1200, aoMudar: function (v) { q.texto = v; } }),
              campoDeDocumento(q),
              botao("Tirar", function () { p.pistas.splice(i, 1); desenhar(); }, { classe: "r-botao--fantasma" }),
            ]);
          })),
          botao("+ Linha", function () { p.pistas.push({ id: U.uuid(), pericias: ["percepcao"], dt: 6, texto: "" }); desenhar(); }),
          UI.campo({ rotulo: "Descrição contextual (só o Mestre)", tipo: "area", linhas: 3, valor: p.contextual, limite: 4000, aoMudar: function (v) { p.contextual = v; } }),
          UI.campo({ rotulo: "Nota privada / solução (só o Mestre)", tipo: "area", linhas: 2, valor: p.notaPrivada, limite: 2000, aoMudar: function (v) { p.notaPrivada = v; } }),
          camposDasFerramentas(p),
          marca("Revelado aos jogadores", p.revelado !== false, function (v) { p.revelado = v; }),
          el("div.faixa", {}, [
            botao("Salvar ponto", function () { salvarPonto(p); }, { classe: "r-botao--principal" }),
            botao("Cancelar", function () { mem.editandoPonto = null; pintar(); }, { classe: "r-botao--fantasma" }),
          ]),
        ]);
      }
      desenhar();
      return area;
    }
    function darPista(e) {
      var st = { personagem: (pcs()[0] || {}).id || "", texto: "", como: "Mestre" };
      var quem = U.campoDeAlvo(UI.campo({ rotulo: "Para quem", tipo: "selecao", valor: st.personagem, opcoes: pcs().map(function (p) { return { valor: p.id, rotulo: p.nome }; }), aoMudar: function (v) { st.personagem = v; } }));
      return el("div.o2-criar__campos", {}, [
        quem,
        UI.campo({ rotulo: "Pista (Recapitular, Compartilhar, crítico, Interagir…)", tipo: "area", linhas: 2, limite: 1200, aoMudar: function (v) { st.texto = v; } }),
        UI.campo({ rotulo: "Como", valor: "Mestre", limite: 80, aoMudar: function (v) { st.como = v; } }),
        botao("Revelar a pista", function () { if (st.personagem && !U.alvoDe(quem)) return; operar({ tipo: "darPista", personagem: st.personagem, texto: st.texto, como: st.como }); }, { classe: "r-botao--principal" }),
      ]);
    }

    function abaRegistro(e) {
      return el("div.pilha", {}, [
        UI.painel("Registro da mesa", el("ol.o2-historico", {}, e.registro.slice(-80).reverse().map(function (r) { return el("li", {}, [el("span.t-mini", { texto: String(r.quando).slice(11, 16) + " · " }), el("span", { texto: r.texto })]); }))),
        mestre() ? UI.painel("Registro privado (só o Mestre)", el("ol.o2-historico", {}, e.privado.slice(-40).reverse().map(function (r) { return el("li", { texto: r.texto }); }))) : null,
        UI.painel("Rolagens recentes", el("div.pilha", {}, (e.rolagens || []).slice(-10).reverse().map(function (r) { return el("p.t-mini", { texto: r.nome + " · " + r.rotulo + ": " + (r.dados || []).map(function (d) { return (d.anulado ? "~" : "") + d.valor; }).join(", ") + " = " + r.total + (r.critico ? " CRÍTICO" : r.falhaCritica ? " FALHA CRÍTICA" : r.sucesso === true ? " sucesso" : r.sucesso === false ? " falha" : "") }); }))),
      ]);
    }
    function abaConfig(e) {
      var st = { ambientacao: e.ambientacao };
      return el("div.pilha", {}, [UI.painel("Configuração da mesa", el("div.pilha", {}, [
        linha(K().REGRAS.nome + ": uma regra para todas as fichas e cenas (" + K().REGRAS.texto + ")"),
        el("div.o2-criar__campos", { dataset: { persistido: "ambientacao" } }, [
          UI.campo({ rotulo: "Ambientação", tipo: "selecao", valor: st.ambientacao, ajuda: "Muda a ambientação e as sugestões; as regras são as mesmas. Trocar não altera fichas, combate, pistas nem resultados.", opcoes: K().ORDEM_AMBIENTACOES.map(function (k) { return { valor: k, rotulo: K().AMBIENTACOES[k].nome }; }), aoMudar: function (v) { st.ambientacao = v; } }),
        ]),
        botao("Salvar", function () { operar({ tipo: "configurar", ambientacao: st.ambientacao }); }, { classe: "r-botao--principal" }),
        UI.recolhivel({ titulo: "Divergências entre as fontes e decisões", conteudo: el("ul.pilha.pilha--curta", {}, K().DIVERGENCIAS.map(function (d) { return el("li.t-mini", {}, [el("strong", { texto: d.fontes + ": " }), el("span", { texto: d.texto + " → " + d.escolha })]); }).concat(K().DECISOES.map(function (d) { return el("li.t-mini", { texto: "Decisão: " + d.texto }); }))) }),
      ])), EVT() ? EVT().mestre.config(m91()) : null, PN() ? PN().mestre.config(m91()) : null]);
    }

    /* =================================================================
       QUEM JOGA
       ================================================================= */
    function vistaDoJogador(e) {
      var lista = [["cena", "Cena"], ["combate", "Combate"], ["investigacao", "Investigação"], ["registro", "Registro"]];
      if (!lista.some(function (a) { return a[0] === mem.aba; })) mem.aba = "cena";
      var meus = pcs().filter(function (p) { return p.meu; });
      var conteudo = {
        cena: function () {
          return el("div.pilha", {}, [
            UI.painel("Seus personagens", meus.length ? el("ul", {}, meus.map(function (p) { return el("li", {}, [el("a", { href: U.url("ficha/?id=" + encodeURIComponent(p.id)), texto: p.nome }), el("span.t-mini", { texto: p.resumo && p.resumo.pv ? " · PV " + p.resumo.pv.atual + "/" + p.resumo.pv.max + " · PD " + p.resumo.pd.atual + "/" + p.resumo.pd.max : "" })]); })) : linha("Vincule um personagem de Ordem II a esta campanha.")),
            UI.painel("Testes pedidos", el("div.pilha", {}, [linha("Responda pela ficha do personagem (aparece no topo dela)."), pedidos(e, false)])),
            (e.estendidos || []).length ? estendidos(e, false) : null,
          ]);
        },
        combate: function () {
          var c = e.combate;
          if (!c.ativo) return linha("Sem combate agora.");
          return UI.painel("Rodada " + c.rodada, el("div.pilha", {}, [
            el("ol.o2-fases", {}, c.ordemFases.map(function (f, i) { return el("li" + (i === c.fase ? ".o2-fases__atual" : i < c.fase ? ".o2-fases__feita" : ""), { "aria-current": i === c.fase ? "step" : null, texto: (i === c.fase ? "▶ " : i < c.fase ? "✓ " : "") + K().FASES[f].nome }); })),
            el("ul.o2-participantes", {}, c.participantes.map(function (p) { return el("li", { texto: p.nome + (p.situacao ? " · " + p.situacao : "") }); })),
            linha("Declare as ações pela aba Combate da sua ficha."),
          ]));
        },
        investigacao: function () {
          return el("div.pilha", {}, [
            UI.painel("Pontos de interesse", e.investigacao.pontos.length ? el("div.pilha", {}, e.investigacao.pontos.map(function (p) { return el("article.o2-ponto", {}, [el("h3.o2-ponto__nome", { texto: p.nome }), el("p", { texto: p.descricao })]); }).concat([linha("Investigue pela aba Investigação da sua ficha.")])) : linha("Nenhum ponto de interesse nesta cena.")),
            PT() && meus.length ? PT().jogador(m91()) : null,
          ]);
        },
        registro: function () { return abaRegistro(e); },
      }[mem.aba];
      return el("div.pilha", {}, [topo(e), abas(lista), conteudo()]);
    }

    carregar();
    return alvo;
  }

  global.RAMACampanhaOrdem2 = { aba: aba };
})(window);
