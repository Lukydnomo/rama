/* =====================================================================
   R.A.M.A. — Hora de Aventura · a Mesa de Ooo
   ---------------------------------------------------------------------
   A ferramenta de toda campanha de Hora de Aventura. O mestre conduz;
   os jogadores veem a VISTA (sem as notas privadas, sem os ocultos e
   sem a ficha das personagens do mestre — delas, só o que o mestre
   revelar: saúde e estados).

     Mesa          aventura, sessão e cena; combate com iniciativa, vez
                   e rodada; as decisões em andamento (testes, reações,
                   magníficos); cada participante com saúde, estados,
                   pontos de Herói e as ações do mestre
     Áreas         as áreas da cena, as ligações e quem está em cada uma
     XP e pontos   a experiência da sessão (p. 90–92) e o ponto de Herói
                   do mestre (p. 212)
     Registro      o registro público e as notas privadas do mestre

   Cada ação é uma operação hda_operar (opId; `rev` nas edições de
   configuração). O servidor rola, aplica nas fichas pelo diário e
   devolve a mesa nova. As fichas dos heróis entram sozinhas: toda ficha
   de Hora de Aventura vinculada à campanha está na mesa.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil, UI = global.RAMAUI, el = U.el;
  function K() { return global.RAMAHdACatalogo; }
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function MS() { return global.RAMAHdAMesa; }
  function T() { return global.RAMAHdATela; }
  function HH() { return global.RAMAHdAHomebrew; }
  /* A biblioteca Homebrew do mestre (estados, ações, criaturas): pedida
     quando um seletor abre; redesenha o seletor quando chega. */
  function comBiblioteca(aoChegar) { var H = HH(); if (H && !H.pronta()) H.carregarBiblioteca().then(function () { aoChegar(); }); }
  function daBib(tipo) { return HH() ? HH().daBiblioteca(tipo) : []; }
  function RL() { return global.RAMAHdARolagem; }

  function linha(t) { return el("p.t-mini", { texto: t }); }

  function aba(ctx) {
    var alvo = el("div.pilha.hda-mesa", { class: T().classeTema() }, [UI.carregando("Abrindo a Mesa de Ooo", { forma: "mesa", recursos: 2 })]);
    var mem = { dados: null, ocupado: false, noAr: "", aba: "mesa", agindo: "" };
    var leituras = U.ordemDeLeituras();

    async function carregar(segundoPlano) {
      var vez = leituras.pedir();
      var r = await global.RAMAApi.lerHda(ctx.campanhaId, { segundoPlano: !!segundoPlano });
      if (!r.ok) { if (!segundoPlano) U.trocar(alvo, UI.erroDeTela(r, function () { carregar(); })); return r; }
      if (!leituras.aceitar(vez, r.dados && r.dados.rev)) return r;
      mem.dados = r.dados;
      if (segundoPlano) U.manterRascunhos(alvo, pintar); else pintar();
      /* Os rostos vêm da lista de personagens da campanha: quem abriu
         direto nesta aba ainda não a tem. Uma busca só, em segundo plano. */
      if (!mem.buscouRostos && ctx.buscarPersonagens && !(ctx.personagens || []).length) {
        mem.buscouRostos = true;
        ctx.buscarPersonagens({ segundoPlano: true }).then(function (z) { if (z && z.ok && alvo.isConnected && !mem.ocupado) U.manterRascunhos(alvo, pintar); });
      }
      return r;
    }
    /* Uma ação daqui em andamento: a leitura fica para depois dela. */
    function reler() { return mem.ocupado ? global.RAMASincronia.OCUPADA : carregar(true); }
    if (ctx.aoAtualizar) {
      ctx.aoAtualizar("mesaHda", reler);
      ctx.aoAtualizar("fichas", reler);   /* os números delas vêm nesta leitura */
      ctx.aoAtualizar("personagens", function () { if (mem.ocupado) return global.RAMASincronia.OCUPADA; if (mem.dados) U.manterRascunhos(alvo, pintar); });   /* os rostos */
    }

    function estado() { return mem.dados ? (mem.dados.estado || mem.dados.vista) : null; }
    function mestre() { return !!(mem.dados && mem.dados.mestre); }
    function controla() { return mem.dados ? mem.dados.controla || [] : []; }
    function blocoDe(pid) {
      var e = estado(), p = e && MS().participante(e, pid);
      if (!p) return null;
      if (p.tipo === "local") return p.bloco ? R().normalizar(p.bloco) : null;
      var f = mem.dados.fichas && mem.dados.fichas[p.fichaId];
      return f ? R().normalizar(f) : null;
    }
    function resumoDe(p) {
      if (p.resumo) return p.resumo;
      var pers = (mem.dados.personagens || []).filter(function (x) { return String(x.id) === String(p.fichaId); })[0];
      if (pers && pers.resumo) return pers.resumo;
      var b = blocoDe(p.id);
      return b ? R().resumo(b) : null;
    }

    /* `o.rev`: a revisão de quando a janela abriu, se a decisão é de lá. */
    async function operar(op, o) {
      o = o || {};
      U.tentarGravar(alvo);
      if (mem.ocupado) return { ok: false };
      if (U.restaurandoRascunhos()) return { ok: false };
      var envio = U.prepararEnvio(alvo);
      mem.ocupado = true;
      var repintar = false;                  /* a faixa da ação pendente */
      try {
        var t = o.tentativa || T().novaTentativa(ctx.campanhaId, "mesa", op, o.rev === undefined ? mem.dados.rev : o.rev);
        var r;
        mem.noAr = t.opId;
        try { r = await global.RAMAApi.hdaOperar(ctx.campanhaId, t.opId, op, t.rev); }
        catch (erro) { UI.avisoErro("Falha de conexão: a ação ficou guardada. Tente de novo — ela não é aplicada duas vezes."); repintar = true; return { ok: false, erro: erro }; }
        finally { mem.noAr = ""; }
        if (T().respostaDefinitiva(r)) T().largar(ctx.campanhaId, "mesa", t.opId);
        if (!r.ok) {
          if (r.precisaEscolha || r.superada) return r;
          if (r.erro === "conflito" && r.dados) {
            if (leituras.gravou(r.dados.rev)) mem.dados = r.dados;
            U.manterRascunhos(alvo, pintar);
            if (!o.silencioso || !r.motivo) UI.avisoAtencao(r.motivo || "A mesa mudou em outra janela. A tela foi atualizada: confira e refaça.");
            return r;
          }
          if (r.erro === "parcial") UI.avisoAtencao(r.motivo);
          else if (r.motivo && !o.silencioso) UI.avisoAtencao(r.motivo);
          else if (!r.motivo) T().avisarFalha(r);
          if (!T().respostaDefinitiva(r)) repintar = true;
          return r;
        }
        if (leituras.gravou(r.dados && r.dados.rev)) mem.dados = r.dados;
        U.confirmarEnvio(envio);
        if (r.repetida) UI.avisoDeRepetida(r);
        if (ctx.sincronizarAgora) ctx.sincronizarAgora();
        U.manterRascunhos(alvo, pintar, { envio: envio });
        return Object.assign({ ok: true }, r.resultado || {});
      } finally { mem.ocupado = false; if (repintar) U.manterRascunhos(alvo, pintar); }
    }

    var x = {
      estado: estado, bloco: blocoDe, mestre: false,
      resumo: function (pid) { var p = estado() && MS().participante(estado(), pid); return p ? resumoDe(p) : null; },
      pode: function (pid) { return mestre() || controla().indexOf(pid) >= 0; },
      deJogador: function (pid) { if (!mestre()) return false; var p = MS().participante(estado(), pid); return !!(p && p.jogador); },
      operar: operar, redesenhar: function () { pintar(); },
      /* As fichas que a mesa conhece (para a prévia e o orçamento). */
      contexto: function () { return { fichas: (mem.dados && mem.dados.fichas) || {}, agora: new Date().toISOString() }; },
    };

    function faixasDaMesa() {
      return T().faixasPendentes(ctx.campanhaId, "mesa", mem.dados, mem.noAr, function (p) { operar(p.op, { tentativa: p }); }, function () { U.manterRascunhos(alvo, pintar); });
    }

    function pintar() {
      alvo.setAttribute("data-rascunho-escopo", (ctx.campanhaId || "") + ":mesaHda:" + (mestre() ? "mestre" : "jogador"));
      x.mestre = mestre();
      var y = global.scrollY;
      var e = estado();
      U.trocar(alvo, !e ? linha("A mesa ainda não abriu.") : mestre() ? vistaDoMestre(e) : vistaDoJogador(e));
      if (alvo.isConnected) global.scrollTo(0, y);
    }

    /* =================================================================
       O MESTRE
       ================================================================= */
    function vistaDoMestre(e) {
      var abas = [{ chave: "mesa", rotulo: "Mesa" }, { chave: "areas", rotulo: "Áreas" }, { chave: "xp", rotulo: "XP e pontos" }, { chave: "registro", rotulo: "Registro e notas" }];
      var conteudo = { mesa: abaMesa, areas: abaAreas, xp: abaXP, registro: abaRegistro }[mem.aba] || abaMesa;
      return el("div.pilha", {}, [
        topo(e),
        el("div.r-abas.hda-mesa__abas", { role: "tablist", "aria-label": "Mesa de Ooo" }, abas.map(function (a) {
          var ativa = mem.aba === a.chave;
          return el("button.r-aba", { type: "button", role: "tab", "aria-selected": String(ativa), dataset: { mesaAba: a.chave }, texto: a.rotulo, onclick: function () { mem.aba = a.chave; pintar(); } });
        })),
        conteudo(e),
      ]);
    }

    /* A situação: onde a mesa está e a ação principal do momento; o
       resto do tempo (sessão, história, aventura) fica no menu. */
    function topo(e) {
      var t = e.tempo;
      var vez = MS().participante(e, t.vez);
      var m = mestre();
      var minhaVez = t.emCombate && controla().indexOf(t.vez) >= 0;
      return el("section.hda-situacao" + (t.emCombate ? ".hda-situacao--combate" : ""), { "aria-label": "Situação da mesa" }, [
        el("div.hda-situacao__linha", { role: "status" }, [
          el("div.hda-situacao__texto", {}, [
            el("p.hda-situacao__titulo", { texto: minhaVez && !m ? "É a sua vez! Rodada " + t.rodada : t.emCombate ? "Combate · rodada " + t.rodada : "Fora de combate" }),
            el("p.hda-dica", { texto: "Aventura " + t.aventura + " · sessão " + t.sessao + " · cena " + t.cena + (t.emCombate && !(vez && ordemNaTela(e).length > 1) ? " · vez de " + (vez ? vez.nome : "—") : "") }),
          ]),
          m ? el("div.hda-situacao__acoes", {}, [
            t.emCombate ? T().botao("Passar a vez", function () { operar({ tipo: "passarVez", vez: t.vez }); }, { classe: "r-botao--principal", mini: false, dataset: { foco: "mesa:passar" } })
              : T().botao("Iniciar combate", function () { operar({ tipo: "iniciarCombate" }); }, { classe: "r-botao--principal", mini: false, dataset: { foco: "mesa:combate" } }),
            T().botao("Fim da cena", function () { encerrarCena(e); }, { dica: "Saúde volta; estados de turno e de cena acabam (p. 75)" }),
            UI.menu([
              t.emCombate ? { rotulo: "Recalcular iniciativa", aoClicar: function () { operar({ tipo: "recalcularIniciativa" }); } } : null,
              t.emCombate ? { rotulo: "Encerrar combate", aoClicar: function () { operar({ tipo: "encerrarCombate" }); } } : null,
              { rotulo: "Nova sessão", aoClicar: function () { operar({ tipo: "iniciarSessao" }); } },
              { rotulo: "Fim da história", aoClicar: function () { operar({ tipo: "encerrarHistoria" }); } },
              { rotulo: "Nova aventura", aoClicar: function () { var rev = mem.dados.rev; UI.confirmar({ titulo: "Nova aventura?", texto: "Cada herói volta a ter 5 pontos de Herói (p. 80); estados de cena e de história acabam." }).then(function (ok) { if (ok) operar({ tipo: "iniciarAventura" }, { rev: rev }); }); } },
            ].filter(Boolean), { rotulo: "Mais do tempo da mesa", icone: "tresPontos" }),
          ]) : minhaVez ? T().botao("Fim do meu turno", function () { operar({ tipo: "fimDoMeuTurno", vez: t.vez }); }, { classe: "r-botao--principal", mini: false }) : null,
        ]),
        ordemDaVez(e),
        mem.dados.pendentes ? el("p.hda-aviso", { texto: "⚠ " + mem.dados.pendentes + " gravação(ões) de ficha por terminar: a próxima ação conclui." }) : null,
        t.emCombate && MS().economiaAtiva(e) && (m || controla().indexOf(t.vez) >= 0) ? el("p.hda-orcamento", { texto: RL().orcamentoTexto(x, t.vez) }) : null,
        faixasDaMesa(),
        t.emCombate && e.iniciativa.empates && e.iniciativa.empates.length && m ? el("p.hda-aviso", { texto: "Empate na iniciativa: defina o desempate de cada participante (Mais… no cartão)." }) : null,
      ]);
    }

    /* Quem age depois de quem, com a vez marcada (só o que esta conta vê). */
    function ordemNaTela(e) { return (e.iniciativa.ordem || []).map(function (pid) { return MS().participante(e, pid); }).filter(function (p) { return p && p.ativo; }); }
    function ordemDaVez(e) {
      if (!e.tempo.emCombate) return null;
      var ordem = ordemNaTela(e);
      if (ordem.length < 2) return null;
      return el("ol.hda-ordem", { "aria-label": "Ordem da iniciativa" }, ordem.map(function (p) {
        var vez = p.id === e.tempo.vez, meu = !mestre() && controla().indexOf(p.id) >= 0;
        return el("li.hda-ordem__item" + (vez ? ".hda-ordem__item--vez" : "") + (meu ? ".hda-ordem__item--meu" : ""), { "aria-current": vez ? "step" : null, title: p.nome }, [el("span.hda-ordem__nome", { texto: p.nome }), meu ? el("span", { texto: "(você)" }) : null]);
      }));
    }

    function encerrarCena(e) {
      var derrotados = e.participantes.filter(function (p) { var b = blocoDe(p.id); return p.jogador && b && R().derivados(b).foraDeCombate; });
      if (!derrotados.length) { operar({ tipo: "encerrarCena" }); return; }
      var escolhas = {}, rev = mem.dados.rev;
      UI.modal({ titulo: "Fim da cena", classe: T().classeTema(), conteudo: [
        el("p", { texto: "Quem saiu de combate pode ficar com uma sequela até o fim da aventura (p. 76)." }),
      ].concat(derrotados.map(function (p) {
        return UI.campo({ rotulo: p.nome, tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "Sem sequela" }].concat(K().SEQUELAS.map(function (k) { return { valor: k, rotulo: T().nomeEstado(k) }; })), aoMudar: function (v) { escolhas[p.id] = v; } });
      })), botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Encerrar a cena", classe: "r-botao--principal", aoClicar: function (f) { return operar({ tipo: "encerrarCena", sequelas: escolhas }, { rev: rev }).then(function (r) { if (r && r.ok) f(); }); } }] });
    }

    function ordemDaMesa(e) {
      var ordem = e.tempo.emCombate ? e.iniciativa.ordem : [];
      var lista = e.participantes.slice();
      lista.sort(function (a, b) {
        var ia = ordem.indexOf(a.id), ib = ordem.indexOf(b.id);
        if (ia >= 0 || ib >= 0) return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib);
        return (b.jogador ? 1 : 0) - (a.jogador ? 1 : 0) || a.ordem - b.ordem;
      });
      return lista;
    }

    /* Quem age pela mesa: o painel de ação da ficha, dentro do cartão do
       participante (um de cada vez). */
    function apiDoPainel(p) {
      return {
        x: x, base: "mesa:" + p.id, comAtributos: true,
        quem: function () { return p.id; },
        podeJogar: function () { return x.pode(p.id); },
        proeza: function (pz) { var b = blocoDe(p.id), d = b && R().defProeza(b, pz.chave); if (d) T().consulta(d.nome, d.resumo, d.pagina); },
        redesenhar: function () { pintar(); },
      };
    }
    function ctxDoPainel(p) { return { personagemId: "mesa:" + (ctx.campanhaId || "") + ":" + p.id, ficha: { hda: blocoDe(p.id) } }; }
    function agir(p) {
      if (mem.agindo === p.id) { mem.agindo = ""; pintar(); return; }
      mem.agindo = p.id;
      var c = ctxDoPainel(p), st = global.RAMAHdAPainel.estadoDe(c);
      /* Começa do início, a menos que haja um teste dele em andamento. */
      if (st.etapa !== "resolucao" && st.etapa !== "preparo") { st.etapa = "inicio"; st.atributo = ""; }
      pintar();
      setTimeout(function () { var n = alvo.querySelector('.hda-painel-acao[data-origem="mesa:' + p.id + '"]'); if (n) { try { n.scrollIntoView({ block: "nearest" }); } catch (er) { n.scrollIntoView(); } var h = n.querySelector("h3[tabindex]"); if (h) h.focus({ preventScroll: true }); } }, 30);
    }
    function painelDeAcao(p) {
      if (mem.agindo !== p.id || !global.RAMAHdAPainel) return null;
      return el("div.hda-participante__painel", {}, [
        global.RAMAHdAPainel.desenhar(ctxDoPainel(p), apiDoPainel(p), "mesa:" + p.id),
        T().botao("Fechar o painel de " + p.nome, function () { mem.agindo = ""; pintar(); }, { classe: "r-botao--fantasma" }),
      ]);
    }

    /* A resolução que o painel aberto num cartão já acompanha. */
    /* O rosto de quem é: a foto que a lista de personagens da campanha já
       traz (e que o servidor já liberou para esta conta), ou as iniciais. */
    function rosto(p, classe) {
      var caixa = el("span." + classe, { "aria-hidden": "true", texto: T().iniciais(p.nome) });
      var lista = (typeof ctx.personagens === "function" ? ctx.personagens() : ctx.personagens) || [];
      var ficha = p.tipo === "ficha" && lista.filter(function (z) { return String(z.id) === String(p.fichaId); })[0];
      if (ficha && ficha.fotoVersao && global.RAMAImagens) global.RAMAImagens.aplicar(caixa, { tipo: "foto", id: ficha.id, versao: ficha.fotoVersao });
      return caixa;
    }
    function phMini(b) {
      if (!b || b.tipo !== "heroi") return null;
      var t = b.estado.ph + (b.estado.ph === 1 ? " ponto" : " pontos") + " de Herói";
      return el("span.hda-ph-mini", { role: "img", "aria-label": t, title: t + " · XP " + T().numero(R().saldoXP(b).saldo) }, [T().figura("ficha/escudo.svg", "hda-ph-mini__arte") || el("span.hda-dica", { texto: "Herói" }), el("strong", { texto: String(b.estado.ph) })]);
    }

    /* As decisões em andamento, em dois grupos: as que pedem uma escolha
       de quem está vendo vêm abertas; as que esperam outra pessoa (para
       o mestre, as dos jogadores, que ele também pode conduzir) ficam
       numa linha cada e abrem ao toque. Uma mesa cheia cabe na tela. */
    function esperando(r) {
      if (r.estado === "reacoes") return r.alvos.filter(function (a) { return !a.reacao || a.reacao.estado === "rolada"; }).map(function (a) { return a.pid; });
      return r.estado === "aplicada" ? [r.ator].concat(r.alvos.map(function (a) { return a.pid; })) : [r.ator];
    }
    function quadroDeDecisoes(e, filtro, rotulo) {
      var lista = RL().listaPendentes(x, filtro);
      if (!lista.length) return null;
      var nome = function (pid) { return (MS().participante(e, pid) || {}).nome || "?"; };
      var minhas = [], alheias = [];
      lista.forEach(function (r) {
        var q = RL().quemAge(r, x);
        var dosJogadores = mestre() && esperando(r).every(function (pid) { var p = MS().participante(e, pid); return p && p.jogador; });
        (q && q.minha && !dosJogadores ? minhas : alheias).push(r);
      });
      if (!mem.abertas) mem.abertas = {};
      var titulo = minhas.length ? (minhas.length === 1 ? "Uma decisão espera você" : minhas.length + " decisões esperam você") : mestre() ? "Com os jogadores" : "Esperando os outros";
      var quadro = T().painel(titulo, [].concat(minhas.map(function (r) { return RL().painel(r, x); }), minhas.length && alheias.length ? [el("h3.hda-titulo-secao__texto", { texto: mestre() ? "Com os jogadores" : "Esperando os outros" })] : [], alheias.map(function (r) {
        var frase = nome(r.ator) + " · " + r.nome + " — " + (r.estado === "reacoes" ? "falta a reação de " + esperando(r).map(nome).join(", ") : RL().oQueFalta(r, x));
        return el("details.hda-decisao-alheia", { open: mem.abertas[r.id] || null, dataset: { decisao: r.id }, ontoggle: function (ev) { mem.abertas[r.id] = ev.target.open; } }, [el("summary", {}, [el("span", { texto: frase })]), RL().painel(r, x, { compacto: true })]);
      })), { classe: "hda-mesa__decisoes" + (minhas.length ? "" : " hda-mesa__decisoes--calma") });
      quadro.setAttribute("aria-label", rotulo);
      return quadro;
    }

    function acompanhada() {
      if (!mem.agindo || !global.RAMAHdAPainel) return "";
      var p = MS().participante(estado(), mem.agindo);
      var st = p ? global.RAMAHdAPainel.estadoDe(ctxDoPainel(p)) : null;
      return st && st.etapa === "resolucao" ? st.resolucaoId : "";
    }
    function abaMesa(e) {
      var fora1 = acompanhada();
      var ativos = ordemDaMesa(e).filter(function (p) { return p.ativo; });
      var fora = e.participantes.filter(function (p) { return !p.ativo; });
      var comps = RL().competicoes(x, null, { testar: function (pid, cid) { mem.agindo = pid; global.RAMAHdAPainel.iniciar(ctxDoPainel(MS().participante(e, pid)), apiDoPainel(MS().participante(e, pid)), { ator: pid, competicao: cid }); } });
      return el("div.pilha.hda-mesa__corpo", {}, [
        quadroDeDecisoes(e, function (r) { return r.id !== fora1; }, "Decisões em andamento"),
        T().painel("Na cena (" + ativos.length + ")", [
          ativos.length ? el("div.hda-participantes", {}, ativos.map(function (p) { return cartao(e, p); })) : T().nada("Ninguém na cena. As fichas de Hora de Aventura vinculadas à campanha entram sozinhas; acrescente as personagens do mestre."),
        ], { classe: "hda-mesa__elenco", acoes: [T().botao("+ Personagem do mestre", function () { adicionar(); })] }),
        T().painel("Competições", [].concat(comps.length ? comps : [linha("Corrida, duelo de piadas, quem come mais tortas: cada um testa contra a própria dificuldade; vence quem tiver mais magníficos (p. 65).")]), { classe: "hda-mesa__competicoes", acoes: [T().botao("+ Competição", function () { RL().novaCompeticao(x); }, { motivo: ativos.length < 2 ? "Precisa de duas personagens na cena." : "" })] }),
        fora.length ? UI.recolhivel({ titulo: "Fora da cena (" + fora.length + ")", classe: "hda-recolhivel", conteudo: el("div.hda-participantes", {}, fora.map(function (p) { return cartao(e, p); })) }) : null,
      ]);
    }

    function cartao(e, p) {
      var b = blocoDe(p.id);
      var r = resumoDe(p);
      var vez = e.tempo.emCombate && e.tempo.vez === p.id;
      var area = e.areas.filter(function (a) { return a.id === p.area; })[0];
      var saude = r && r.saude;
      var tipo = M().TIPOS[p.classe] || M().TIPOS.figurante;
      var ef = b ? R().atributosEfetivos(b) : null;
      var agindo = mem.agindo === p.id;
      return el("article.hda-participante" + (vez ? ".hda-participante--vez" : "") + (agindo ? ".hda-participante--agindo" : "") + (!p.ativo ? ".hda-participante--fora" : ""), { dataset: { participante: p.id } }, [
        el("header.hda-participante__cabeca", {}, [
          rosto(p, "hda-participante__iniciais"),
          el("div.hda-participante__titulos", {}, [
            el("strong.hda-participante__nome", { texto: p.nome }), vez ? el("span.hda-vez", { texto: "na vez" }) : null,
            el("p.hda-dica", { texto: (p.tipo === "ficha" ? "herói (ficha)" : tipo.rotulo) + (area ? " · " + area.nome : "") + (p.oculto ? " · oculto" : "") + (p.desvinculado ? " · ficha fora da campanha" : "") }),
          ]),
        ]),
        el("div.hda-participante__saude", {}, [
          saude ? T().coracoes(saude.capacidade, saude.dano, { derrotado: r.foraDeCombate, maximo: 8 }) : null,
          phMini(b),
        ]),
        el("div.hda-participante__detalhe", {}, [
          ef ? el("p.hda-participante__atributos" + (M().ATRIBUTOS.some(function (a) { return ef[a] > 2; }) ? "" : ".hda-participante__atributos--iguais"), { texto: M().ATRIBUTOS.filter(function (a) { return ef[a] > 2; }).map(function (a) { return T().nomeAtributo(a) + " " + ef[a]; }).join(" · ") || "Todos os atributos em 2" }) : null,
          b && b.estado.estados.length ? el("div.hda-estados__lista", {}, b.estado.estados.map(function (z) { return T().chipEstado(z, { aoRemover: function (s) { operar({ tipo: "removerEstado", participante: p.id, estadoId: s.id }); } }); })) : null,
          e.privado && e.privado.participantes && e.privado.participantes[p.id] ? el("p.hda-dica", { texto: "Nota privada: " + e.privado.participantes[p.id] }) : null,
        ]),
        el("div.hda-participante__acoes", {}, [
          b && p.ativo ? T().botao(agindo ? "Recolher" : "Agir", function () { agir(p); }, { classe: agindo ? "r-botao--fantasma" : vez ? "r-botao--principal" : "", rotulo: (agindo ? "Recolher o painel de " : "Agir com ") + p.nome, dataset: { foco: "mesa:agir:" + p.id } }) : null,
          T().botao("Dano", function () { pedirNumero("Níveis de dano em " + p.nome, function (n) { operar({ tipo: "aplicarDano", participante: p.id, niveis: n }); }); }, { rotulo: "Dano em " + p.nome }),
          T().botao("Curar", function () { pedirNumero("Níveis a recuperar", function (n) { operar({ tipo: "curar", participante: p.id, niveis: n }); }); }, { rotulo: "Curar " + p.nome }),
          UI.menu([
            { rotulo: "+ Estado", aoClicar: function () { aplicarEstado(p); } },
            b && b.tipo === "heroi" ? { rotulo: "+1 ponto de Herói", aoClicar: function () { ganharPH(e, p); } } : null,
            e.tempo.emCombate && !vez ? { rotulo: "Dar a vez", aoClicar: function () { operar({ tipo: "definirVez", participante: p.id }); } } : null,
            "separador",
            { rotulo: "Mais… (área, cena, desempate, nota)", aoClicar: function () { editar(e, p); } },
          ].filter(Boolean), { rotulo: "Mais ações com " + p.nome, icone: "tresPontos" }),
        ]),
        painelDeAcao(p),
      ]);
    }

    function pedirNumero(titulo, fn) {
      UI.pedirTexto({ titulo: titulo, rotulo: "Quantidade", valor: "1", limite: 2 }).then(function (t) { if (t == null) return; var n = U.inteiro(t, 0); if (n > 0) fn(n); });
    }

    function aplicarEstado(p) {
      var info = { chave: "assustado", duracao: "turnos:1", parametro: "" };
      var corpo = el("div.pilha");
      function dur() { var s = info.duracao.split(":"); return s[0] === "turnos" ? { tipo: "turnos", restante: U.inteiro(s[1], 1) } : { tipo: s[0] }; }
      function desenhar() {
        var def = M().defEstado(info.chave);
        var b = blocoDe(p.id);
        var previa = b ? M().previaDeEstado(b.estado.estados, { chave: info.chave, parametro: info.parametro, duracao: dur() }, { capacidade: R().capacidadeDeEstados(b) }) : null;
        U.trocar(corpo, [
          UI.campo({ rotulo: "Estado", tipo: "selecao", valor: info.chave, opcoes: K().ESTADOS.map(function (z) { return { valor: z.chave, rotulo: z.nome + " (p. " + z.pagina + ")" }; })
            .concat(daBib("estado").map(function (z) { return { valor: z.chave, rotulo: z.nome + " (Homebrew)" }; })), aoMudar: function (v) { info.chave = v; desenhar(); } }),
          linha((def.homebrew ? "Homebrew · " : "") + (def.resumo || "")),
          def.parametro ? UI.campo({ rotulo: "Parâmetro (" + def.parametro + ")", valor: info.parametro, limite: 80, aoMudar: function (v) { info.parametro = v; desenhar(); } }) : null,
          UI.campo({ rotulo: "Duração", tipo: "selecao", valor: info.duracao, opcoes: [{ valor: "turnos:1", rotulo: "1 turno" }, { valor: "turnos:3", rotulo: "3 turnos" }, { valor: "cena", rotulo: "Cena" }, { valor: "historia", rotulo: "História" }, { valor: "indefinido", rotulo: "Indefinido" }], aoMudar: function (v) { info.duracao = v; desenhar(); } }),
          previa ? linha(previa.resultado === "ignorado" ? "Não vai pegar: " + T().nomeEstado(previa.ignoradoPor.chave) + " ignora este estado." :
            [previa.cancelados.length ? "Cancela " + previa.cancelados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") + "." : "",
              previa.descartados.length ? "Sai " + previa.descartados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") + " (limite)." : "",
              previa.foraDeCombate ? "Figurante: sai de combate." : ""].filter(Boolean).join(" ") || "Entra sem tirar nada.") : null,
        ]);
      }
      UI.modal({ titulo: "Estado em " + p.nome, classe: T().classeTema(), conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (f) {
        var hbE = (K().ESTADOS_HOMEBREW || {})[info.chave] || daBib("estado").filter(function (z) { return z.chave === info.chave; })[0];
        return operar({ tipo: "aplicarEstado", participante: p.id, estado: { chave: info.chave, parametro: info.parametro, duracao: dur(), origem: "Mestre", homebrew: hbE || undefined } }).then(function (r) { if (r && r.ok) f(); });
      } }] });
      desenhar();
      comBiblioteca(desenhar);
    }

    function ganharPH(e, p) {
      var info = { motivo: "mestre", de: "", estado: "" };
      var herois = e.participantes.filter(function (z) { return z.id !== p.id && z.tipo === "ficha"; });
      var corpo = el("div.pilha");
      function desenhar() {
        U.trocar(corpo, [
          UI.campo({ rotulo: "Por quê (p. 81)", tipo: "selecao", valor: info.motivo, opcoes: (K().GANHOS_DE_PH || []).filter(function (g) { return g.chave !== "xp"; }).map(function (g) { return { valor: g.chave, rotulo: g.nome }; }).concat([{ valor: "mestre", rotulo: "Outro motivo (decisão do mestre)" }]).filter(function (o, i, arr) { return arr.map(function (z) { return z.valor; }).indexOf(o.valor) === i; }), aoMudar: function (v) { info.motivo = v; desenhar(); } }),
          info.motivo === "ajuda" ? UI.campo({ rotulo: "Quem passa o ponto", tipo: "selecao", valor: info.de, opcoes: [{ valor: "", rotulo: "—" }].concat(herois.map(function (z) { return { valor: z.id, rotulo: z.nome }; })), aoMudar: function (v) { info.de = v; } }) : null,
          info.motivo === "estado-gratuito" ? UI.campo({ rotulo: "Estado aceito", tipo: "selecao", valor: info.estado, opcoes: [{ valor: "", rotulo: "—" }].concat(K().ESTADOS.map(function (z) { return { valor: z.chave, rotulo: z.nome }; })), aoMudar: function (v) { info.estado = v; } }) : null,
        ]);
      }
      UI.modal({ titulo: "Ponto de Herói para " + p.nome, classe: T().classeTema(), conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Dar o ponto", classe: "r-botao--principal", aoClicar: function (f) {
        if (info.motivo === "ajuda" && !info.de) { UI.avisoAtencao("Escolha quem passa o ponto."); return; }
        return operar({ tipo: "ganharPH", participante: p.id, motivo: info.motivo, de: info.de || undefined, estado: info.estado || undefined }).then(function (r) { if (r && r.ok) f(); });
      } }] });
      desenhar();
    }

    function editar(e, p) {
      /* Como está na mesa agora; sem nada, tiraram. */
      function daMesa() {
        var agora = estado(), z = MS().participante(agora, p.id);
        return z && { nome: z.nome, area: z.area, oculto: z.oculto, ativo: z.ativo, saude: z.revelar.saude, estados: z.revelar.estados, classe: z.classe, desempate: z.desempate == null ? "" : String(z.desempate), nota: agora.privado.participantes[p.id] || "" };
      }
      function nomeDaArea(id) { return (estado().areas.filter(function (a) { return a.id === id; })[0] || { nome: "—" }).nome; }
      var d = daMesa(), ROTULOS = { nome: "Nome", classe: "Classificação", area: "Área", ativo: "Na cena", oculto: "Oculto", saude: "Jogadores veem a saúde", estados: "Jogadores veem os estados", desempate: "Desempate", nota: "Nota privada" };
      var edicao = UI.edicao(daMesa(), Object.keys(ROTULOS).map(function (k) {
        return { chave: k, rotulo: ROTULOS[k], valor: function () { return d[k]; }, mostrar: k === "area" ? nomeDaArea : k === "classe" ? function (v) { return M().TIPOS[v].rotulo; } : undefined };
      }));
      UI.modal({ titulo: p.nome, classe: T().classeTema(), conteudo: [
        p.tipo === "local" ? UI.campo({ rotulo: "Nome", valor: d.nome, limite: 120, aoMudar: function (v) { d.nome = v; } }) : linha("Herói da ficha: nome, atributos e proezas mudam na ficha."),
        p.tipo === "local" ? UI.campo({ rotulo: "Classificação", tipo: "selecao", valor: d.classe, opcoes: ["principal", "secundaria", "figurante"].map(function (k) { return { valor: k, rotulo: M().TIPOS[k].rotulo }; }), aoMudar: function (v) { d.classe = v; } }) : null,
        UI.campo({ rotulo: "Área", tipo: "selecao", valor: d.area, opcoes: [{ valor: "", rotulo: "—" }].concat(e.areas.map(function (a) { return { valor: a.id, rotulo: a.nome }; })), aoMudar: function (v) { d.area = v; } }),
        el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: d.ativo, onchange: function (ev) { d.ativo = ev.target.checked; } }), el("span", { texto: "Na cena" })]),
        p.tipo === "local" ? el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: d.oculto, onchange: function (ev) { d.oculto = ev.target.checked; } }), el("span", { texto: "Oculto dos jogadores" })]) : null,
        p.tipo === "local" ? el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: d.saude, onchange: function (ev) { d.saude = ev.target.checked; } }), el("span", { texto: "Jogadores veem a saúde" })]) : null,
        p.tipo === "local" ? el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: d.estados, onchange: function (ev) { d.estados = ev.target.checked; } }), el("span", { texto: "Jogadores veem os estados" })]) : null,
        UI.campo({ rotulo: "Desempate na iniciativa (maior age antes)", tipo: "numero", valor: d.desempate, limite: 3, aoMudar: function (v) { d.desempate = v; } }),
        UI.campo({ rotulo: "Nota privada (só o mestre vê)", tipo: "area", linhas: 2, valor: d.nota, limite: 2000, aoMudar: function (v) { d.nota = v; } }),
      ], botoes: [
        p.tipo === "local" ? { rotulo: "Tirar da mesa", classe: "r-botao--perigo", aoClicar: function (f) { return UI.confirmar({ titulo: "Tirar " + p.nome + "?", texto: "O participante e o que ele tem saem da mesa.", perigo: true }).then(function (ok) { if (ok) return operar({ tipo: "removerParticipante", participante: p.id }).then(function (r) { if (r && r.ok) f(); }); }); } } : null,
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Guardar", classe: "r-botao--principal", aoClicar: async function (f) {
          /* Só o que mudou aqui vai, para o participante de agora. */
          var form = edicao.valores(), agora = daMesa(), v = edicao.conferir(form, agora, mem.dados.rev), dados = {}, ops = [], levou = {};
          if (!v) return;
          ["nome", "classe", "area", "ativo", "oculto"].forEach(function (k) { if (v[k] !== agora[k]) dados[k] = v[k]; });
          if (v.saude !== agora.saude || v.estados !== agora.estados) dados.revelar = { saude: v.saude, estados: v.estados };
          if (Object.keys(dados).length) ops.push([{ tipo: "editarParticipante", participante: p.id, dados: dados }, ["nome", "classe", "area", "ativo", "oculto", "saude", "estados"]]);
          if (v.desempate !== agora.desempate) ops.push([{ tipo: "definirDesempate", participante: p.id, valor: v.desempate === "" ? null : U.inteiro(v.desempate, 0) }, ["desempate"]]);
          if (v.nota !== agora.nota) ops.push([{ tipo: "notaPrivada", participante: p.id, texto: v.nota }, ["nota"]]);
          for (var i = 0; i < ops.length; i++) {
            var rev = mem.dados.rev;
            ops[i][1].forEach(function (k) { levou[k] = v[k]; });
            var r = await operar(ops[i][0]);
            if (r && r.ok) continue;
            if (r && r.gravacaoIncerta) edicao.semResposta(form, levou, rev);
            return;
          }
          f();
        } },
      ].filter(Boolean) });
    }

    function adicionar() {
      var modelos = [];
      /* Do livro e da biblioteca Homebrew (criaturas de Hora de Aventura). */
      function juntar() { modelos = K().PERSONAGENS.concat(K().CRIATURAS, daBib("criatura")); }
      juntar();
      var info = { modelo: "", nome: "", classe: "figurante", oculto: false };
      var corpo = el("div.pilha");
      function desenhar() {
        var m = modelos.filter(function (z) { return z.chave === info.modelo; })[0];
        U.trocar(corpo, [
          UI.campo({ rotulo: "Do livro", tipo: "selecao", valor: info.modelo, opcoes: [{ valor: "", rotulo: "— em branco —" }].concat(modelos.map(function (z) { return { valor: z.chave, rotulo: z.nome + (z.homebrew ? " (Homebrew)" : " (p. " + z.pagina + ")") }; })), aoMudar: function (v) {
            info.modelo = v; var z = modelos.filter(function (y) { return y.chave === v; })[0]; if (z) { info.nome = z.nome; info.classe = z.tipo; } desenhar();
          } }),
          m ? linha(M().ATRIBUTOS.filter(function (a) { return (m.atributos || {})[a] > 2; }).map(function (a) { return T().nomeAtributo(a) + " " + m.atributos[a]; }).join(" · ") + (m.proezas.length ? " · proezas: " + m.proezas.map(function (q) { var d = K().PROEZA_POR_CHAVE[q.proeza]; return d ? d.nome : q.proeza; }).join(", ") : "")) : null,
          UI.campo({ rotulo: "Nome", valor: info.nome, limite: 120, aoDigitar: true, aoMudar: function (v) { info.nome = v; } }),
          UI.campo({ rotulo: "Classificação", tipo: "selecao", valor: info.classe, opcoes: ["principal", "secundaria", "figurante"].map(function (k) { return { valor: k, rotulo: M().TIPOS[k].rotulo }; }), aoMudar: function (v) { info.classe = v; } }),
          el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: info.oculto, onchange: function (ev) { info.oculto = ev.target.checked; } }), el("span", { texto: "Entrar oculto (os jogadores não veem ainda)" })]),
        ]);
      }
      UI.modal({ titulo: "Personagem do mestre", classe: T().classeTema(), conteudo: [corpo], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Acrescentar", classe: "r-botao--principal", aoClicar: function (f) {
        var mod = modelos.filter(function (z) { return z.chave === info.modelo; })[0];
        var pedido = { tipo: "adicionarParticipante", participante: { tipo: "local", nome: info.nome || "Oponente", classe: info.classe, jogador: false, oculto: info.oculto } };
        if (mod && mod.homebrew) pedido.modeloHomebrew = mod; else pedido.modelo = info.modelo;
        return operar(pedido).then(function (r) { if (r && r.ok) f(); });
      } }] });
      desenhar();
      comBiblioteca(function () { juntar(); desenhar(); });
    }

    /* Uma caixa das abas do mestre, no desenho da mesa. */
    function caixa(titulo, conteudo, classe) {
      return T().painel(titulo, [conteudo], { classe: classe || "" });
    }
    /* As ligações valem nos dois sentidos, venham de que lado vierem. */
    function ligacoesDe(e, a) {
      var saida = [];
      e.areas.forEach(function (z) {
        z.ligacoes.forEach(function (l) {
          var outra = z.id === a.id ? e.areas.filter(function (q) { return q.id === l.para; })[0] : l.para === a.id ? z : null;
          if (outra) saida.push(outra.nome + (l.obstaculo ? " (obstáculo " + l.obstaculo + ")" : ""));
        });
      });
      return saida.filter(function (t, i) { return saida.indexOf(t) === i; });
    }

    /* ---------------- Áreas ---------------- */
    function abaAreas(e) {
      var cf = e.config || {};
      return el("div.pilha", {}, [
        caixa("Regras da mesa", el("div.pilha", {}, [
          UI.campo({ rotulo: "Áreas", tipo: "selecao", valor: cf.areas === "controlado" ? "controlado" : "abstrato", opcoes: [
            { valor: "abstrato", rotulo: "Livres: o mestre diz a dificuldade" },
            { valor: "controlado", rotulo: "Controladas: alcance e dificuldade pelas áreas (p. 70)" },
          ], aoMudar: function (v) { operar({ tipo: "configurarMesa", config: { areas: v } }); } }),
          UI.campo({ rotulo: "Economia de ações no combate (p. 72)", tipo: "selecao", valor: cf.economia ? "sim" : "", opcoes: [
            { valor: "", rotulo: "Desligada: a mesa não conta ações e movimentos" },
            { valor: "sim", rotulo: "Ligada: cada turno tem dois espaços (uma ação e um movimento, ou dois movimentos)" },
          ], aoMudar: function (v) { operar({ tipo: "configurarMesa", config: { economia: v === "sim" } }); } }),
        ]), "hda-mesa__regras"),
        linha("Mover-se para uma área vizinha leva um turno; obstáculos pedem testes (p. 70–71). Diminutos levam um turno inteiro; gigantes andam uma área a mais."),
        e.areas.length ? el("div.hda-oponentes", {}, e.areas.map(function (a) {
          var aqui = e.participantes.filter(function (p) { return p.area === a.id; });
          return el("article.hda-oponente", {}, [
            el("p", {}, [el("strong", { texto: a.nome }), a.altura ? el("span.t-mini", { texto: " · altura " + a.altura }) : null]),
            a.notas ? linha(a.notas) : null,
            ligacoesDe(e, a).length ? linha("Ligações: " + ligacoesDe(e, a).join(", ")) : null,
            linha(aqui.length ? "Aqui: " + aqui.map(function (p) { return p.nome; }).join(", ") : "Ninguém aqui."),
            el("div.faixa", {}, [
              T().botao("Editar", function () { editarArea(e, a); }),
              T().botao("Tirar", function () { operar({ tipo: "removerArea", id: a.id }); }, { classe: "r-botao--fantasma" }),
            ]),
          ]);
        })) : linha("Nenhuma área. Áreas são opcionais: servem para alcance, movimento e quem pode atingir quem."),
        T().botao("+ Área", function () { editarArea(e, null); }, { mini: false }),
      ]);
    }
    function editarArea(e, a) {
      var d = a ? JSON.parse(JSON.stringify(a)) : { nome: "", notas: "", altura: 0, ligacoes: [] };
      var abertura = JSON.parse(JSON.stringify(d)), aviso = el("div", { role: "alert" });
      /* Só o que se mudou nesta janela vai para a área de AGORA: a mesa
         pode ter mudado (ou tirado) a área com a janela aberta. As
         ligações se juntam pela área ligada; o obstáculo é o da mesa. */
      function campos(z) { return { nome: z.nome, notas: z.notas || "", ligadas: z.ligacoes.map(function (l) { return l.para; }) }; }
      function areaParaGravar() {
        if (!a) return d;
        var agora = estado().areas.filter(function (z) { return z.id === a.id; })[0];
        if (!agora) { U.trocar(aviso, el("p.hda-aviso", { texto: "A área “" + a.nome + "” foi tirada em outra janela. Nada foi gravado: feche ou crie uma nova com “+ Área”." })); return null; }
        var r = T().conciliarEdicao(campos(abertura), campos(d), campos(agora), ["nome", "notas", "ligadas"]);
        if (r.conflitos.length) {
          U.trocar(aviso, el("div.hda-conflito", {}, [
            el("p.hda-conflito__titulo", { texto: "Mudou em outra janela enquanto você editava" }),
          ].concat(r.conflitos.map(function (c) { return el("p", { texto: (c.campo === "nome" ? "Nome" : "Notas") + ": na mesa agora está “" + (c.de || "vazio") + "”." }); }), [el("p", { texto: "Nada foi gravado. Ajuste se quiser; Guardar de novo fica com o que está escrito aqui." })])));
          r.conflitos.forEach(function (c) { abertura[c.campo] = c.de; });
          return null;
        }
        var ligacoes = r.registro.ligadas.map(function (para) {
          return agora.ligacoes.concat(d.ligacoes).filter(function (l) { return l.para === para; })[0];
        });
        return Object.assign({}, agora, { nome: r.registro.nome, notas: r.registro.notas, ligacoes: ligacoes });
      }
      var outras = e.areas.filter(function (z) { return !a || z.id !== a.id; });
      UI.modal({ titulo: a ? "Área: " + a.nome : "Nova área", classe: T().classeTema(), conteudo: [
        aviso,
        UI.campo({ rotulo: "Nome", valor: d.nome, limite: 80, aoDigitar: true, aoMudar: function (v) { d.nome = v; } }),
        UI.campo({ rotulo: "Notas", tipo: "area", linhas: 2, valor: d.notas, limite: 400, aoDigitar: true, aoMudar: function (v) { d.notas = v; } }),
        outras.length ? el("fieldset.hda-acoes-item", {}, [el("legend", { texto: "Ligada a" })].concat(outras.map(function (z) {
          var lig = d.ligacoes.filter(function (l) { return l.para === z.id; })[0];
          /* Gravada na outra área: vale aqui também, e se tira lá. */
          var deLa = !lig && !!a && z.ligacoes.some(function (l) { return l.para === a.id; });
          return el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: !!lig || deLa, disabled: (!lig && deLa) || null, onchange: function (ev) { d.ligacoes = d.ligacoes.filter(function (l) { return l.para !== z.id; }); if (ev.target.checked) d.ligacoes.push({ para: z.id, obstaculo: 0, texto: "" }); } }), el("span", { texto: z.nome + (deLa ? " (ligada em " + z.nome + ")" : "") })]);
        }))) : null,
      ], botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }, { rotulo: "Guardar", classe: "r-botao--principal", aoClicar: function (f) {
        if (!d.nome.trim()) { UI.avisoAtencao("Dê um nome à área."); return; }
        var area = areaParaGravar();
        if (!area) return;
        return operar({ tipo: "salvarArea", id: a ? a.id : undefined, area: area }).then(function (r) { if (r && r.ok) f(); });
      } }] });
    }

    /* ---------------- XP e pontos ---------------- */
    function abaXP(e) {
      var herois = e.participantes.filter(function (p) { return p.tipo === "ficha"; });
      /* As marcas ficam na memória da mesa: um redesenho no meio (um
         jogador rolou) não as apaga. Cada sessão começa em branco, e
         conceder com sucesso limpa. */
      if (!mem.xp || mem.xp.sessao !== e.tempo.sessao) mem.xp = { sessao: e.tempo.sessao, sel: {} };
      var sel = mem.xp.sel;
      herois.forEach(function (p) { sel[p.id] = sel[p.id] || { criterios: {}, extra: 0 }; });
      var crit = (K().XP && K().XP.criterios) || [];
      var ph = { afetado: "", efeito: "prejudica" };
      return el("div.pilha", {}, [
        caixa("Experiência da sessão (p. 90–92)", el("div.pilha", {}, [
          linha(K().XP.resumoCriterios),
          herois.length ? el("div.hda-oponentes", {}, herois.map(function (p) {
            return el("fieldset.hda-acoes-item", { dataset: { registro: "xp:" + p.id } }, [el("legend", { texto: p.nome })].concat(crit.map(function (c) {
              return el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: !!sel[p.id].criterios[c.chave], onchange: function (ev) { sel[p.id].criterios[c.chave] = ev.target.checked; } }), el("span", { texto: c.nome + " (+1)" })]);
            }), [UI.campo({ rotulo: "Do mestre: mais divertido / maior contribuição", tipo: "selecao", valor: String(sel[p.id].extra), opcoes: [{ valor: "0", rotulo: "0" }, { valor: "1", rotulo: "+1" }, { valor: "2", rotulo: "+2" }], aoMudar: function (v) { sel[p.id].extra = U.inteiro(v, 0); } })]));
          })) : linha("Nenhum herói na mesa."),
          herois.length ? T().botao("Conceder o XP", function () {
            var concessoes = herois.map(function (p) {
              var s = sel[p.id];
              var v = Object.keys(s.criterios).filter(function (k) { return s.criterios[k]; }).length + s.extra;
              return { participante: p.id, valor: v, criterios: s.criterios, motivo: "Sessão " + e.tempo.sessao };
            }).filter(function (c) { return c.valor > 0; });
            if (!concessoes.length) { UI.avisoAtencao("Marque pelo menos um critério."); return; }
            var marcas = mem.xp;
            operar({ tipo: "concederXP", concessoes: concessoes }).then(function (r) { if (r && r.ok && mem.xp === marcas) { mem.xp = null; pintar(); } });
          }, { mini: false, classe: "r-botao--principal" }) : null,
        ])),
        caixa("Ponto de Herói do mestre (p. 212)", el("div.pilha", {}, [
          linha("Personagens do mestre não têm pontos de Herói. Quando o mestre faz algo que prejudica uma personagem de jogador como se gastasse um ponto, ela ganha um; quando favorece, ela paga um."),
          UI.campo({ rotulo: "Personagem de jogador afetada", tipo: "selecao", valor: "", opcoes: [{ valor: "", rotulo: "—" }].concat(herois.map(function (p) { return { valor: p.id, rotulo: p.nome }; })), aoMudar: function (v) { ph.afetado = v; } }),
          UI.campo({ rotulo: "Efeito", tipo: "selecao", valor: ph.efeito, opcoes: [{ valor: "prejudica", rotulo: "Prejudica: ela ganha 1" }, { valor: "favorece", rotulo: "Favorece: ela paga 1" }], aoMudar: function (v) { ph.efeito = v; } }),
          T().botao("Aplicar", function () { if (!ph.afetado) { UI.avisoAtencao("Escolha a personagem."); return; } operar({ tipo: "phDoMestre", afetado: ph.afetado, efeito: ph.efeito }); }),
        ])),
      ]);
    }

    /* ---------------- Registro e notas ---------------- */
    function abaRegistro(e) {
      var nota = { texto: "", publico: true };
      return el("div.pilha", {}, [
        caixa("Notas privadas do mestre", el("div.pilha", {}, [
          UI.campo({ rotulo: "Só o mestre vê", tipo: "area", linhas: 5, valor: e.privado.notas, limite: 8000, aoMudar: function (v) { operar({ tipo: "notaPrivada", texto: v }); } }),
        ])),
        caixa("Registro", el("div.pilha", {}, [
          el("div.faixa", {}, [
            UI.campo({ rotulo: "Anotar no registro", valor: "", limite: 400, aoDigitar: true, aoMudar: function (v) { nota.texto = v; } }),
            el("label.hda-cond", {}, [el("input", { type: "checkbox", checked: true, onchange: function (ev) { nota.publico = ev.target.checked; } }), el("span", { texto: "Jogadores veem" })]),
            T().botao("Anotar", function () { if (nota.texto.trim()) operar({ tipo: "registrarNota", texto: nota.texto, publico: nota.publico }); }),
          ]),
          e.registro.length ? el("ol.hda-registro", { reversed: true }, e.registro.slice().reverse().map(function (r) { return el("li", { texto: r.texto + (r.publico === false ? " (privado)" : "") }); })) : linha("Vazio."),
        ])),
      ]);
    }

    /* =================================================================
       O JOGADOR
       ================================================================= */
    /* O jogador: a personagem dele primeiro (com o painel de ação), as
       decisões que esperam por ele e o que é público da cena. */
    function vistaDoJogador(e) {
      var meus = e.participantes.filter(function (p) { return controla().indexOf(p.id) >= 0; });
      var fora1 = acompanhada();
      var decisoes = quadroDeDecisoes(e, function (r) { return r.id !== fora1 && (controla().indexOf(r.ator) >= 0 || r.alvos.some(function (a) { return controla().indexOf(a.pid) >= 0; })); }, "Esperando por você");
      var outros = ordemDaMesa(e).filter(function (p) { return p.ativo && controla().indexOf(p.id) < 0; });
      var comps = RL().competicoes(x, function (c) { return c.participantes.some(function (v) { return controla().indexOf(v.pid) >= 0; }); }, { testar: function (pid, cid) { mem.agindo = pid; var pp = MS().participante(e, pid); global.RAMAHdAPainel.iniciar(ctxDoPainel(pp), apiDoPainel(pp), { ator: pid, competicao: cid }); } });
      return el("div.pilha.hda-mesa__corpo", {}, [
        topo(e),
        decisoes,
        meus.length ? T().painel(meus.length > 1 ? "Suas personagens" : "Sua personagem", [
          el("div.hda-participantes", {}, meus.map(function (p) {
            var b = blocoDe(p.id), r = resumoDe(p), agindo = mem.agindo === p.id;
            return el("article.hda-participante.hda-participante--meu" + (e.tempo.emCombate && e.tempo.vez === p.id ? ".hda-participante--vez" : ""), { dataset: { participante: p.id } }, [
              el("header.hda-participante__cabeca", {}, [
                rosto(p, "hda-participante__iniciais"),
                el("div.hda-participante__titulos", {}, [el("strong.hda-participante__nome", { texto: p.nome }), e.tempo.emCombate && e.tempo.vez === p.id ? el("span.hda-vez", { texto: "sua vez" }) : null, el("p.hda-dica", { texto: p.ativo ? "na cena" : "fora da cena" })]),
              ]),
              el("div.hda-participante__saude", {}, [
                r && r.saude ? T().coracoes(r.saude.capacidade, r.saude.dano, { derrotado: r.foraDeCombate, maximo: 8 }) : null,
                phMini(b),
              ]),
              b && b.estado.estados.length ? el("div.hda-participante__detalhe", {}, [el("div.hda-estados__lista", {}, b.estado.estados.map(function (z) { return T().chipEstado(z); }))]) : null,
              el("div.hda-participante__acoes", {}, [
                b && p.ativo ? T().botao(agindo ? "Recolher" : "Agir", function () { agir(p); }, { classe: agindo ? "r-botao--fantasma" : "r-botao--principal", dataset: { foco: "mesa:agir:" + p.id } }) : null,
                p.fichaId ? el("a.r-botao.r-botao--mini", { href: U.url("ficha/?id=" + encodeURIComponent(p.fichaId)), texto: "Abrir a ficha" }) : null,
              ]),
              painelDeAcao(p),
            ]);
          })),
        ], { classe: "hda-mesa__meus" }) : T().nada("Nenhuma ficha sua de Hora de Aventura está nesta campanha. Vincule uma ficha à campanha para jogar."),
        comps.length ? T().painel("Competições", comps, { classe: "hda-mesa__competicoes" }) : null,
        T().painel("Na cena", [
          outros.length ? el("ul.hda-elenco-jogo", {}, outros.map(function (p) {
            var r = resumoDe(p);
            var vezDele = e.tempo.emCombate && e.tempo.vez === p.id;
            return el("li.hda-elenco-jogo__item" + (vezDele ? ".hda-elenco-jogo__item--vez" : ""), {}, [
              rosto(p, "hda-elenco-jogo__iniciais"),
              el("span.hda-elenco-jogo__nome", {}, [el("strong", { texto: p.nome }), vezDele ? " " : null, vezDele ? el("span.hda-vez", { texto: "na vez" }) : null,
                r && r.estados && r.estados.length ? el("span.hda-dica", { texto: r.estados.map(function (z) { return T().nomeEstado(z.chave); }).join(", ") }) : null]),
              r && r.saude ? T().coracoes(r.saude.capacidade, r.saude.dano, { derrotado: r.foraDeCombate, maximo: 6 }) : null,
            ]);
          })) : linha("Mais ninguém à vista."),
        ], { classe: "hda-mesa__elenco" }),
        e.registro.length ? UI.recolhivel({ titulo: "Registro (" + e.registro.length + ")", classe: "hda-recolhivel", conteudo: el("ol.hda-registro", {}, e.registro.slice(-30).reverse().map(function (r) { return el("li", { texto: r.texto }); })) }) : null,
      ]);
    }

    carregar();
    return alvo;
  }

  global.RAMACampanhaHda = { aba: aba };
})(window);
