/* =====================================================================
   R.A.M.A. — campanha · combate
   ---------------------------------------------------------------------
   O combate fica salvo na planilha, e não na memória da aba: recarregar
   a página, fechar o navegador ou abrir em outro computador tem de
   encontrar o combate onde ele estava — participantes, iniciativas,
   rodada e de quem é a vez.

   As criaturas entram como SNAPSHOT. Duas ocorrências do mesmo modelo
   são dois estados independentes — "Existido #1" pode estar ferido
   enquanto "Existido #2" está inteiro —, e editar o modelo na
   biblioteca depois não mexe em combate nenhum já montado.

   A iniciativa é DIGITADA, não sorteada. O sistema ordena do maior
   para o menor e mantém estável quem empata: dois participantes com 14
   não trocam de lugar a cada vez que alguém digita outro número.

   ---------------------------------------------------------------------
   COMO A TELA CONVERSA COM O SERVIDOR
   ---------------------------------------------------------------------

   Tudo o que muda um combate passa pela fila dele (js/combate-fila.js):

     iniciativa e vida de criatura   ficam pendentes ~5 s (~1,2 s para
                                     vida) e sobem num lote; a barra
                                     mostra "Alterações pendentes" e há
                                     "Salvar agora"
     turno, iniciar, encerrar,       sobem logo, em ordem, depois do que
     acrescentar, remover, renomear, já estiver no ar
     quem pode ver

   Enquanto houver iniciativa ou vida digitada e ainda não enviada,
   mudar o turno, iniciar, encerrar e remover ficam travados — o lote
   pendente mudaria a ordem em que eles se baseiam. O campo continua
   editável: ninguém é impedido de terminar o que está digitando.

   As mudanças de outras pessoas chegam pela sincronização da campanha
   e são aplicadas linha a linha, sem mexer no campo em foco.

   ---------------------------------------------------------------------
   TURNO E SELEÇÃO SÃO COISAS DIFERENTES
   ---------------------------------------------------------------------

   O turno é de quem o servidor diz (rodada e participante, pelo ID).
   Clicar no nome de alguém SELECIONA para consulta: a ficha dele abre
   no painel ao lado (no celular, numa gaveta). Selecionar nunca passa a
   vez; só "Próximo turno" e "Voltar turno" passam.

   ---------------------------------------------------------------------
   O PAINEL LATERAL É DO MESTRE
   ---------------------------------------------------------------------

   Personagem: a própria ficha (ficha/?painel=1), com os mesmos
   componentes, o mesmo salvamento com revisão e o mesmo histórico de
   rolagens — não uma cópia. Criatura: a instância DESTE combate; mexer
   na vida dela muda só esta ocorrência, pela fila. O jogador não tem
   painel: o servidor não manda a ele ficha de criatura nem de
   personagem alheio, e esta tela nem monta o controle.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var T = global.RAMACombateTurnos;
  var el = U.el;

  /* Os controladores sobrevivem a trocar de aba: a fila de um combate
     continua enviando o que estava pendente mesmo com a aba fechada. */
  var controladores = {};
  var campanhaAtual = null;

  var ESTREITO = "(max-width: 900px)";

  function estreito() {
    return !!(global.matchMedia && global.matchMedia(ESTREITO).matches);
  }

  global.RAMACampanhaCombate = {
    aba: function (ctx) {
      if (campanhaAtual !== ctx.campanhaId) {
        descartarTudo();
        campanhaAtual = ctx.campanhaId;
      }

      var lista = el("div.pilha--larga", { class: "pilha" });
      var carregado = false;
      var raiz = el("div.pilha--larga", { class: "pilha" }, [
        ctx.ehMestre()
          ? el("div.faixa", {}, [
              el("button.r-botao.r-botao--principal", {
                type: "button", texto: "+ Novo combate",
                onclick: function (ev) { criar(ctx, ev.currentTarget); },
              }),
            ])
          : null,
        lista,
      ]);

      async function carregar(segundoPlano) {
        if (!carregado) {
          lista.setAttribute("aria-busy", "true");
          U.trocar(lista, UI.carregando("Consultando combates", { forma: "mesa", recursos: 2, tamanho: "medio" }));
        }
        var r = await buscarLista(ctx, segundoPlano);
        lista.removeAttribute("aria-busy");
        if (!document.body.contains(raiz)) return null;

        if (!r.ok) {
          if (!carregado) U.trocar(lista, UI.erroDeTela(r, function () { carregar(false); }));
          else if (!segundoPlano) UI.avisoDeFalha(r, "atualização dos combates", { tentarDeNovo: function () { carregar(false); } });
          return r;
        }

        carregado = true;
        aplicarCombates(ctx, lista, r.dados || []);
        return r;
      }
      carregarAVista = carregar;

      /* Uma lista que já estava a caminho pode ter saído antes desta mudança:
         quando ela chega, pede-se outra. A mudança das fichas também chega por
         aqui, na mesma requisição da lista da mesa. */
      ctx.aoAtualizar("combates", function () { if (pedida) mudancas++; return carregar(true); });
      ctx.aoAtualizar("fichas", recarregarFichasAbertas);
      /* A lista da mesa traz a versão de cada foto; e a imagem que falhou. */
      ctx.aoAtualizar("personagens", function () { cada(function (c) { c.repintarImagem(); }); });
      ctx.aoAtualizar("devidas", function () { cada(function (c) { c.tentarImagem(true); }); });

      carregar(false);
      return raiz;
    },

    /* Trocar de aba não descarta nada: sobe o que estiver pendente. */
    aoSair: function () {
      Object.keys(controladores).forEach(function (id) { controladores[id].fila.salvarAgora(); });
    },

    descartarTudo: descartarTudo,
  };

  function cada(fn) { Object.keys(controladores).forEach(function (id) { fn(controladores[id]); }); }

  function descartarTudo() {
    Object.keys(controladores).forEach(function (id) { controladores[id].destruir(); });
    controladores = {};
    pedida = null;
  }

  /* Sair da página com alteração por subir pede confirmação. */
  global.addEventListener("beforeunload", function (ev) {
    var pendente = Object.keys(controladores).some(function (id) { return controladores[id].fila.temPendencias(); });
    if (!pendente) return;
    ev.preventDefault();
    ev.returnValue = "";
    return "";
  });

  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "hidden") return;
    Object.keys(controladores).forEach(function (id) { controladores[id].fila.salvarAgora(); });
  });

  /* A ficha no painel avisa quando salvou: a lista busca os números novos
     sem esperar a próxima pergunta da sincronização. */
  global.addEventListener("message", function (ev) {
    if (ev.origin !== location.origin || !ev.data || ev.data.tipo !== "rama:ficha-salva") return;
    Object.keys(controladores).forEach(function (id) {
      if (controladores[id].ctx) controladores[id].ctx.sincronizarAgora();
    });
  });

  function recarregarFichasAbertas() {
    return Promise.all(Object.keys(controladores).map(function (id) { return controladores[id].recarregarFicha(); }));
  }

  /* =================================================================
     A LISTA DE COMBATES
     ================================================================= */

  /* A aba se refaz (ao trocar de aba, com a campanha que chega em segundo
     plano), e os blocos continuam: quem recarrega é a que está à vista.
     Uma lista por vez, e a que foi pedida antes de esta tela criar ou excluir
     um combate não sabe disso: quando ela chega, pede-se outra. */
  var carregarAVista = null, pedida = null, mudancas = 0;

  function recarregarLista(segundoPlano) {
    mudancas++;
    return carregarAVista(segundoPlano);
  }

  async function buscarLista(ctx, segundoPlano) {
    for (;;) {
      if (!pedida) pedida = { mudancas: mudancas, resposta: global.RAMAApi.listarCombates(ctx.campanhaId, segundoPlano ? { segundoPlano: true } : null) };
      var esta = pedida, r = await esta.resposta;
      if (pedida === esta) pedida = null;
      if (!r.ok || esta.mudancas === mudancas) return r;
    }
  }

  function aplicarCombates(ctx, lista, combates) {
    var chegaram = {};
    combates.forEach(function (c) { chegaram[c.id] = true; });

    Object.keys(controladores).forEach(function (id) {
      if (!chegaram[id]) controladores[id].retirar(controladores[id].fila.pendentes());
    });

    if (!combates.length) {
      U.trocar(lista, UI.vazio({
        titulo: "Nenhum combate",
        texto: ctx.ehMestre()
          ? "Monte um combate, acrescente criaturas e personagens, e digite as iniciativas."
          : "O mestre ainda não liberou nenhum combate para você.",
      }));
      return;
    }

    /* Os que já estão na tela ficam onde estão (mover um bloco com um
       campo em foco tiraria o foco dele); os novos entram no topo. */
    U.$$(":scope > .r-vazio, :scope > .r-carregando", lista).forEach(function (n) { n.parentNode.removeChild(n); });

    combates.slice().reverse().forEach(function (c) {
      var existente = controladores[c.id];
      if (existente) {
        existente.ctx = ctx;
        existente.fila.receberRemoto(c);
        if (!lista.contains(existente.raiz)) { lista.insertBefore(existente.raiz, lista.firstChild); existente.tentarImagem(); }
        return;
      }
      var novo = criarControlador(ctx, c);
      controladores[c.id] = novo;
      lista.insertBefore(novo.raiz, lista.firstChild);
    });
  }

  /* =================================================================
     UM COMBATE
     ================================================================= */

  function criarControlador(ctx, combate) {
    var mestre = ctx.ehMestre();
    var c = {
      ctx: ctx,
      id: combate.id,
      selecionadoId: null,
      painel: null,
      gaveta: null,
      linhas: {},
      relogioBarra: null,
    };

    c.fila = global.RAMAFilaCombate.criar({
      combate: combate,
      enviar: function (rev, opId, ops) {
        return global.RAMAApi.atualizarCombate(c.ctx.campanhaId, combate.id, rev, opId, ops);
      },
      buscar: async function () {
        var r = await global.RAMAApi.listarCombates(c.ctx.campanhaId, { segundoPlano: true });
        if (!r.ok) return r;
        var achado = (r.dados || []).filter(function (x) { return x.id === combate.id; })[0];
        return achado ? { ok: true, dados: achado } : { ok: false, erro: "nao_encontrado" };
      },
      aoMudar: function () { pintar(); },
      aoConflito: perguntarConflito,
      aoAviso: function (texto, tipo) {
        if (tipo === "info") UI.aviso(texto); else UI.avisoAtencao(texto);
      },
      aoRecusa: function (r, ops) {
        if (r && r.erro === "nao_encontrado") {
          c.retirar(ops);
          recarregarLista(false);
          return;
        }
        if (r && global.RAMAApi.ehErroDeSessao(r.erro)) return;
        UI.avisoDeFalha(r, "alteração do combate");
      },
    });

    c.nome = function () { return c.fila.vista().nome || "Combate"; };

    /* ---------- estrutura ---------- */

    var anuncio = el("p.combate-anuncio", { role: "status", "aria-live": "polite" });
    var cabecaTurno = el("div.combate-turno");
    var barra = mestre ? el("div.combate-pendencias", { id: "pend-" + combate.id, role: "status", "aria-live": "polite" }) : null;
    var participantes = el("ol.combate-participantes", { "aria-label": "Participantes, na ordem de iniciativa" });
    var controles = mestre ? el("div.combate-controles") : null;

    var painelLateral = mestre ? el("aside.combate__painel", { "aria-label": "Ficha do participante selecionado" }) : null;
    /* Consultar não é passar a vez: em cima da ficha consultada (no painel
       e na gaveta), de quem é o turno enquanto ela está aberta. */
    var notaConsulta = mestre ? el("p.combate-consulta", { hidden: true }) : null;
    /* O jogador vê, no mesmo lugar, quem está com o turno: a imagem e o
       nome, e nada da ficha. Acompanha o turno, não a seleção do mestre. */
    var painelDoTurno = mestre ? null : el("aside.combate__painel.combate__painel--turno", {
      "aria-label": "Quem está com o turno", "aria-live": "polite",
    });
    c.imagens = {};

    var corpo = el("div.combate", { class: mestre ? "combate--mestre" : "combate--jogador" }, [
      el("section.combate__lista", { "aria-label": "Ordem de iniciativa" }, [
        cabecaTurno, anuncio, barra, participantes, controles,
      ]),
      painelLateral || painelDoTurno,
    ]);

    var botoes = {};

    if (mestre) {
      botoes.criatura = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "+ Criatura",
        onclick: function (ev) { escolherCriatura(ev.currentTarget); },
      });
      botoes.personagens = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "+ Personagens da mesa",
        onclick: function (ev) { acrescentarPersonagens(ev.currentTarget); },
      });
      botoes.quemVe = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Quem pode ver",
        onclick: function (ev) { permissoes(ev.currentTarget); },
      });
      botoes.iniciar = el("button.r-botao.r-botao--mini.r-botao--principal", {
        type: "button", texto: "Iniciar combate",
        onclick: function (ev) { mudarEstado(ev.currentTarget, "ativo"); },
      });
      botoes.encerrar = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Encerrar",
        onclick: function (ev) { mudarEstado(ev.currentTarget, "encerrado"); },
      });
      botoes.condicao = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Aplicar condição",
        onclick: function (ev) { aplicarCondicao(ev.currentTarget); },
      });
      botoes.vida = el("input", {
        type: "checkbox", id: "vida-" + combate.id,
        onchange: function (ev) { mudarVidaVisivel(ev.currentTarget.checked); },
      });
      var rotuloVida = el("label.r-marca.combate-controles__vida", { for: "vida-" + combate.id }, [
        botoes.vida, el("span", { texto: "Mostrar vida das criaturas aos jogadores" }),
      ]);
      U.trocar(controles, [botoes.criatura, botoes.personagens, botoes.condicao, botoes.quemVe, botoes.iniciar, botoes.encerrar, rotuloVida]);

      botoes.voltar = el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Voltar turno",
        onclick: function () { c.fila.enfileirar({ tipo: "turno", direcao: "anterior" }); },
      });
      botoes.proximo = el("button.r-botao.r-botao--mini.r-botao--principal", {
        type: "button", texto: "Próximo turno",
        onclick: function () { c.fila.enfileirar({ tipo: "turno", direcao: "proximo" }); },
      });
    }

    var rotuloTurno = el("p.combate-turno__rodada");
    var rotuloVez = el("p.combate-turno__vez");
    U.trocar(cabecaTurno, [
      el("div.combate-turno__texto", {}, [rotuloTurno, rotuloVez]),
      mestre ? el("div.combate-turno__botoes", {}, [botoes.voltar, botoes.proximo]) : null,
    ]);

    /* O estado vai numa segunda linha, abaixo do nome: numa tela estreita,
       dividindo a linha, ele espremia o nome até sumir. */
    var resumoDoCombate = el("span.combate-bloco__resumo");
    var recolhivel = UI.recolhivel({
      titulo: combate.nome,
      subtitulo: [resumoDoCombate],
      aberto: combate.estado === "ativo",
      conteudo: [corpo],
      acoes: mestre ? [
        UI.menu([
          { rotulo: "Renomear", aoClicar: function () { renomear(); } },
          "separador",
          { rotulo: "Excluir combate", perigo: true, aoClicar: function () { excluir(); } },
        ], { rotulo: "Opções do combate", icone: "tresPontos" }),
      ] : null,
    });
    recolhivel.classList.add("combate-bloco");
    c.raiz = recolhivel;

    /* ---------- desenho ---------- */

    var turnoAnunciado = null;

    function pintar() {
      var v = c.fila.vista();
      var est = c.fila.estado();
      var ordem = T.ordem(v.participantes || []);

      var titulo = U.$(":scope > summary .recolhivel__titulo", recolhivel);
      if (titulo) titulo.textContent = v.nome || "Combate";
      var rotuloEstado = { preparando: "Em preparação", ativo: "Em andamento", encerrado: "Encerrado" }[v.estado] || v.estado;
      resumoDoCombate.textContent = rotuloEstado + " · " + ordem.length + " participante(s)" +
        (v.estado === "ativo" ? " · rodada " + v.turno.rodada : "");

      pintarTurno(v, ordem);
      pintarLinhas(v, ordem);
      if (mestre) {
        pintarBarra(est);
        pintarControles(v, est, ordem);
        atualizarPainel(v);
      } else {
        pintarPainelDoTurno(v);
      }
    }

    /* ---------- o painel do jogador: quem está com o turno ---------- */

    /* DE ONDE VEM A IMAGEM DE QUEM ESTÁ COM A VEZ
       ---------------------------------------------------------------
       personagem da mesa   pela VERSÃO da foto, que a lista da mesa já
                            traz: é a mesma imagem, e o mesmo guardado, dos
                            cartões (js/imagens.js). Trocada, a versão muda,
                            e a antiga nunca mais é a de agora. Versão
                            vazia: não tem foto, e nada é pedido
                            Enquanto a lista não chega, espera-se por ela
       criatura que só      o servidor diz qual no próprio combate
       tem o do catálogo,   (`ativo.retrato`): nada é pedido
       ou nenhum
       a outra criatura,    ler_imagem_do_turno. Ninguém avisa que essas
       e o personagem que   mudaram: depois de CONFERE_MS elas são conferidas
       saiu da mesa         ao desenhar, com a versão que está aqui, e só voltam
                            inteiras se mudaram. Enquanto isso, fica a de antes

       Cada imagem é guardada pela origem dela (a versão, ou o participante),
       e o painel mostra a da origem de AGORA: uma resposta atrasada não tem
       como pôr a de outra pessoa, nem a de antes. */
    var CONFERE_MS = 120000, BUSCA = "aba:imagem-" + combate.id;
    var pintado = null, buscando = {}, semDizer = null, naVez = "", buscas = 0;

    function origemDaImagem(v) {
      var a = v.ativo, p = (v.participantes || []).filter(function (x) { return String(x.id) === String(a.participanteId); })[0];
      if (a.tipo === "criatura" && a.retrato !== undefined) return { pronta: retratoLocal(a.retrato) };
      if (a.tipo === "personagem" && p && p.personagemId && global.RAMAImagens) {
        /* A lista já foi pedida. Se ela falhou, a foto vem pelo outro caminho. */
        if (!c.ctx.temPersonagens() && !c.ctx.falhaPersonagens) return { espera: true };
        var ficha = c.ctx.personagens.filter(function (f) { return String(f.id) === String(p.personagemId); })[0];
        if (ficha) return ficha.fotoVersao ? { chave: "foto|" + ficha.id + "|" + ficha.fotoVersao, id: ficha.id, versao: ficha.fotoVersao } : { pronta: "" };
      }
      return { chave: "vez|" + a.participanteId, participanteId: a.participanteId };
    }

    /* Criatura do catálogo sem imagem enviada: o retrato que mora no próprio
       site (v2.28). O servidor só diz QUAL — o caminho é daqui. */
    function retratoLocal(id) {
      var catalogo = id ? global.RAMACriaturas.imagensDoCatalogo(id) : null;
      return catalogo ? catalogo.retrato : "";
    }

    /* A imagem que se tem ("" é a ausência confirmada; undefined, não se sabe). */
    function imagemDaOrigem(o) {
      if (o.pronta !== undefined) return o.pronta;
      if (!o.chave) return undefined;
      if (!c.imagens[o.chave] && o.versao) {
        var guardada = global.RAMAImagens.ja("foto", o.id, o.versao);
        if (guardada !== undefined) c.imagens[o.chave] = { imagem: guardada };
      }
      return c.imagens[o.chave] ? c.imagens[o.chave].imagem : undefined;
    }

    function pintarPainelDoTurno(v) {
      if (!painelDoTurno || c.fora) return;
      var ativo = v.estado === "ativo" ? v.ativo : null, origem = ativo ? origemDaImagem(v) : null;
      var imagem = origem ? imagemDaOrigem(origem) : undefined;
      var sinal = [v.estado, ativo ? ativo.participanteId : "", ativo ? ativo.nome : "", ativo ? ativo.tipo : ""].join("|");
      if (!pintado || pintado.sinal !== sinal || pintado.imagem !== imagem) {
        pintado = { sinal: sinal, imagem: imagem };
        U.trocar(painelDoTurno, ativo ? retratoDaVez(ativo, imagem) : el("div.combate-turno-imagem.combate-turno-imagem--vazio", {}, [
          el("p.t-mini", {
            texto: v.estado === "encerrado" ? "Combate encerrado." : v.estado === "ativo" ? "Ninguém está com o turno agora." : "O combate ainda não começou.",
          }),
        ]));
      }
      /* A busca não depende do desenho: um painel que já está pintado com as
         iniciais pode estar assim porque a imagem falhou. */
      naVez = origem && origem.chave || "";
      if (naVez) buscarImagem(origem, v.rev); else semDizer = null;
    }

    function retratoDaVez(ativo, imagem) {
      var nome = ativo.nome || "Participante";
      return el("figure.combate-turno-imagem", {}, [
        imagem
          ? el("img.combate-turno-imagem__foto", { src: imagem, alt: "Imagem de " + nome })
          : el("div.combate-turno-imagem__vazia", { "aria-hidden": "true", texto: iniciais(nome) }),
        el("figcaption", {}, [
          el("span.combate-turno-imagem__vez", { texto: "Vez de" }),
          el("span.combate-turno-imagem__nome", { texto: nome }),
          el("span.r-etiqueta", { texto: ativo.tipo === "criatura" ? "Criatura" : "Personagem" }),
          imagem === "" ? el("span.t-mini", { texto: "sem imagem" }) : null,
        ]),
      ]);
    }

    function iniciais(nome) {
      return String(nome || "?").trim().split(/\s+/).slice(0, 2).map(function (x) { return x.charAt(0).toUpperCase(); }).join("") || "?";
    }

    /* `semDizer` { chave, rev }: a origem cuja última busca não respondeu. Um
       desenho novo não insiste nela; quem tenta de novo é a pergunta de sempre
       da campanha, cada vez mais espaçada, ou a vez que passa e volta. Com
       `rev`, a resposta foi de outro participante: a vez andou, e se pergunta de
       novo quando o combate daqui também andar. Só vale para quem está com a
       vez: a busca antiga de outro não mexe nas tentativas deste. */
    async function buscarImagem(o, rev) {
      if (semDizer && (semDizer.chave !== o.chave || (semDizer.rev !== undefined && semDizer.rev !== rev))) semDizer = null;
      var tem = c.imagens[o.chave];
      if (semDizer || buscando[o.chave] || (tem && (o.versao || Date.now() - tem.em < CONFERE_MS))) return;
      buscando[o.chave] = true;
      var fim = c.ctx.comecarBusca ? c.ctx.comecarBusca(BUSCA) : function () {};
      var desfecho = await (o.versao ? pedirFoto(o) : pedirDaVez(o, tem));
      buscando[o.chave] = false;
      if (naVez === o.chave && (desfecho !== "veio" || !c.imagens[o.chave])) semDizer = { chave: o.chave, rev: desfecho === "de outro" ? rev : undefined };
      fim(desfecho === "de outro" ? "veio" : desfecho);
      pintarPainelDoTurno(c.fila.vista());
    }

    async function pedirFoto(o) {
      var r = await global.RAMAImagens.obter("foto", o.id, o.versao);
      if (r.falhou) return "falhou";
      c.imagens[o.chave] = { imagem: r.imagem };
      return "veio";
    }

    /* A resposta diz de quem é a imagem: se o turno andou enquanto ela vinha,
       ela vai para quem ela é, e a que faltava fica para a próxima pergunta. */
    async function pedirDaVez(o, tem) {
      var n = ++buscas, saiu = Date.now();
      var r = await global.RAMAApi.lerImagemDoTurno(c.ctx.campanhaId, combate.id, o.participanteId, tem ? tem.versao : "");
      if (!r || !r.ok || !r.dados) return global.RAMASincronia.desfecho(r || { ok: false, erro: "sem_resposta" });
      var d = r.dados, sua = String(d.participanteId) === String(o.participanteId);
      if (d.mesma) { if (tem) { tem.em = saiu; tem.n = n; } }
      else if (d.participanteId) guardarDaVez("vez|" + d.participanteId, { imagem: d.imagem || retratoLocal(d.retratoCatalogo), versao: d.versao || "", em: saiu, n: n });
      return sua ? "veio" : "de outro";
    }

    /* Duas buscas podem trazer a imagem do mesmo participante, e chegar em
       qualquer ordem. Entre duas versões, vale a mais nova (o servidor as dá
       sempre crescentes). A ausência não tem versão: aí vale a busca que saiu
       por último. `em`, o começo do prazo, é a saída da busca, não a chegada. */
    function guardarDaVez(chave, nova) {
      var tem = c.imagens[chave];
      if (tem && (tem.versao && nova.versao && tem.versao !== nova.versao ? tem.versao > nova.versao : tem.n > nova.n)) return;
      c.imagens[chave] = nova;
    }

    c.repintarImagem = function () { pintarPainelDoTurno(c.fila.vista()); };

    /* A tentativa que falhou, na hora de tentar outra vez (`devidas`), ou a aba
       que voltou à vista. A que ninguém mais quer deixa de ser devida. */
    c.tentarImagem = function (devida) {
      if (!painelDoTurno || c.fora) return;
      if (devida && !semDizer && c.ctx.comecarBusca) c.ctx.comecarBusca(BUSCA)("veio");
      semDizer = null;
      pintarPainelDoTurno(c.fila.vista());
    };

    function nomeDe(v, id) {
      var p = (v.participantes || []).filter(function (x) { return String(x.id) === String(id); })[0];
      return p ? p.nome : "";
    }

    function pintarTurno(v, ordem) {
      if (v.estado === "ativo") {
        rotuloTurno.textContent = "Rodada " + v.turno.rodada;
        rotuloVez.textContent = v.turno.ativoId ? "Vez de " + nomeDe(v, v.turno.ativoId) : "Sem participantes";
      } else if (v.estado === "encerrado") {
        rotuloTurno.textContent = "Combate encerrado";
        rotuloVez.textContent = v.turno.rodada ? "Terminou na rodada " + v.turno.rodada : "";
      } else {
        rotuloTurno.textContent = "Em preparação";
        rotuloVez.textContent = ordem.length ? "Digite as iniciativas e inicie o combate." : "Acrescente participantes.";
      }

      /* Leitor de tela ouve a troca de vez, uma vez por troca. */
      var chave = v.estado + "|" + v.turno.rodada + "|" + v.turno.ativoId;
      if (turnoAnunciado !== null && chave !== turnoAnunciado && v.estado === "ativo" && v.turno.ativoId) {
        anuncio.textContent = "Rodada " + v.turno.rodada + ": vez de " + nomeDe(v, v.turno.ativoId) + ".";
      }
      turnoAnunciado = chave;
    }

    function campoEmFoco() {
      var ativo = document.activeElement;
      return !!(ativo && participantes.contains(ativo) && ativo.classList.contains("combate-linha__iniciativa"));
    }

    function pintarLinhas(v, ordem) {
      var vistos = {};
      var travarOrdem = campoEmFoco();

      ordem.forEach(function (p, posicao) {
        vistos[p.id] = true;
        var linha = c.linhas[p.id] || criarLinha(p);
        c.linhas[p.id] = linha;
        atualizarLinha(linha, p, posicao, v);
      });

      Object.keys(c.linhas).forEach(function (id) {
        if (vistos[id]) return;
        var linha = c.linhas[id];
        if (linha.raiz.parentNode) linha.raiz.parentNode.removeChild(linha.raiz);
        delete c.linhas[id];
      });

      /* A ordem na tela acompanha a iniciativa — exceto enquanto alguém
         digita uma iniciativa: a linha não foge de baixo do cursor. Ela
         se acerta ao sair do campo. */
      if (!travarOrdem) {
        ordem.forEach(function (p) {
          var linha = c.linhas[p.id];
          if (linha && participantes.lastChild !== linha.raiz) participantes.appendChild(linha.raiz);
        });
      } else {
        ordem.forEach(function (p) {
          var linha = c.linhas[p.id];
          if (linha && !linha.raiz.parentNode) participantes.appendChild(linha.raiz);
        });
      }

      if (!ordem.length && !U.$(".combate-participantes__vazio", participantes)) {
        participantes.appendChild(el("li.combate-participantes__vazio.t-mini", {
          texto: mestre ? "Nenhum participante ainda. Use \"+ Criatura\" ou \"+ Personagens da mesa\"." : "Nenhum participante ainda.",
        }));
      } else if (ordem.length) {
        U.$$(".combate-participantes__vazio", participantes).forEach(function (n) { n.parentNode.removeChild(n); });
      }
    }

    function criarLinha(p) {
      var linha = { id: p.id };
      linha.posicao = el("span.combate-linha__posicao", { "aria-hidden": "true" });
      linha.marca = el("span.combate-linha__marca", { "aria-hidden": "true" });

      if (mestre) {
        linha.iniciativa = el("input.r-entrada.r-entrada--numero.combate-linha__iniciativa", {
          type: "text", inputmode: "numeric", maxlength: "5",
        });
        linha.iniciativa.addEventListener("input", function () {
          var texto = linha.iniciativa.value.trim().replace("−", "-");
          if (/^-?\d{1,4}$/.test(texto)) {
            linha.iniciativa.removeAttribute("aria-invalid");
            c.fila.definirIniciativa(p.id, parseInt(texto, 10), linha.visto);
            linha.visto = c.fila.vista();
          } else {
            linha.iniciativa.setAttribute("aria-invalid", texto === "" || texto === "-" ? "false" : "true");
          }
        });
        /* Com o campo aberto, o número dele não acompanha o que chega. */
        linha.iniciativa.addEventListener("focus", function () { linha.visto = c.fila.vista(); });
        linha.iniciativa.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter") { ev.preventDefault(); linha.iniciativa.blur(); }
        });
        linha.iniciativa.addEventListener("blur", function () {
          var v = c.fila.vista();
          var atual = (v.participantes || []).filter(function (x) { return x.id === p.id; })[0];
          if (atual) linha.iniciativa.value = String(Math.round(Number(atual.ordem) || 0));
          linha.iniciativa.removeAttribute("aria-invalid");
          pintar();
        });

        linha.nome = el("button.combate-linha__nome", {
          type: "button",
          onclick: function () { selecionar(p.id); },
        });
        linha.remover = el("button.r-icone.combate-linha__remover", {
          type: "button",
          onclick: function (ev) { removerParticipante(ev.currentTarget, p.id); },
        }, [UI.simbolo("x")]);
      } else {
        linha.iniciativa = el("span.combate-linha__iniciativa-valor");
        linha.nome = el("span.combate-linha__nome");
      }

      linha.tipo = el("span.r-etiqueta.combate-linha__tipo");
      linha.recursos = el("div.combate-linha__recursos");

      linha.raiz = el("li.combate-linha", { dataset: { id: p.id } }, [
        linha.marca,
        linha.posicao,
        linha.iniciativa,
        el("div.combate-linha__id", {}, [
          el("div.combate-linha__cabeca", {}, [linha.nome, linha.tipo]),
          linha.recursos,
        ]),
        linha.remover || null,
      ]);
      return linha;
    }

    function atualizarLinha(linha, p, posicao, v) {
      var daVez = v.estado === "ativo" && String(v.turno.ativoId) === String(p.id);
      var selecionada = mestre && String(c.selecionadoId) === String(p.id);
      var pendente = mestre && c.fila.campoPendente("iniciativa", p.id);

      linha.raiz.className = "combate-linha" +
        (p.tipo === "criatura" ? " combate-linha--criatura" : "") +
        (daVez ? " combate-linha--vez" : "") +
        (selecionada ? " combate-linha--selecionada" : "") +
        (pendente ? " combate-linha--pendente" : "");
      if (daVez) linha.raiz.setAttribute("aria-current", "true"); else linha.raiz.removeAttribute("aria-current");

      linha.posicao.textContent = String(posicao + 1);
      linha.marca.textContent = daVez ? "▶" : "";

      var ordemTexto = String(Math.round(Number(p.ordem) || 0));
      if (mestre) {
        if (document.activeElement !== linha.iniciativa) linha.iniciativa.value = ordemTexto;
        linha.iniciativa.setAttribute("aria-label", "Iniciativa de " + p.nome + (pendente ? " (alteração pendente)" : ""));
        linha.nome.textContent = p.nome;
        linha.nome.setAttribute("aria-pressed", String(selecionada));
        linha.nome.setAttribute("aria-label", "Ver a ficha de " + p.nome + " no painel" + (daVez ? " — é a vez dele" : ""));
        linha.remover.setAttribute("aria-label", "Remover " + p.nome + " do combate");
      } else {
        linha.iniciativa.textContent = ordemTexto;
        linha.iniciativa.setAttribute("aria-label", "Iniciativa " + ordemTexto);
        linha.nome.textContent = p.nome + (daVez ? " — vez" : "");
      }

      linha.tipo.textContent = p.tipo === "criatura" ? "Criatura" : "Personagem";
      pintarRecursosDaLinha(linha, p);
    }

    function pintarRecursosDaLinha(linha, p) {
      var itens = [];
      if (p.tipo === "personagem" && Array.isArray(p.recursos)) {
        itens = p.recursos.map(function (r) { return { rotulo: r.rotulo || String(r.chave).toUpperCase(), atual: r.atual, maximo: r.maximo, chave: r.chave }; });
      } else if (mestre && p.tipo === "criatura" && p.snapshot && Array.isArray(p.snapshot.status)) {
        itens = p.snapshot.status.map(function (s) { return { rotulo: s.nome, atual: s.atual, maximo: s.maximo, chave: s.nome }; });
      } else if (!mestre && p.tipo === "criatura" && p.vida) {
        /* Só chega com "Mostrar vida das criaturas aos jogadores". */
        itens = [{ rotulo: "Vida", atual: p.vida.atual, maximo: p.vida.maximo, chave: "vida" }];
      }

      /* Morrendo e enlouquecendo do personagem, com a mesma regra de quem
         vê os recursos (o servidor só manda para quem pode ver). A
         contagem por turno é feita pelo servidor, no próprio "próximo
         turno": esta tela só mostra. */
      var condicoes = p.tipo === "personagem" && global.RAMAPainelMesa && global.RAMAPainelMesa.condicoesDoCartao
        ? global.RAMAPainelMesa.condicoesDoCartao(p.condicoes)
        : [];
      var marcas = condicoes.map(function (cd) {
        return el("span.combate-condicao", {
          class: (cd.ativa ? "combate-condicao--ativa" : "") + (cd.atingiu && cd.ativa ? " combate-condicao--limite" : ""),
          title: cd.oficial ? "" : "Contador da mesa, não regra do livro",
        }, [
          el("span", { texto: cd.nome, "aria-hidden": "true" }),
          cd.texto ? el("span.combate-condicao__conta", { texto: cd.texto, "aria-hidden": "true" }) : null,
          el("span.so-leitor", { texto: cd.leitura || cd.nome }),
        ]);
      });

      if (!itens.length) {
        U.trocar(linha.recursos, (p.recursosPendentes
          ? [el("span.t-mini", { texto: "recursos a calcular" })]
          : []).concat(marcas));
        return;
      }

      U.trocar(linha.recursos, itens.map(function (r) {
        return el("span.combate-recurso", { class: "combate-recurso--" + corDoRecurso(r.chave, r.rotulo) }, [
          el("span.combate-recurso__rotulo", { texto: r.rotulo }),
          el("span.combate-recurso__valor", { texto: r.atual + " / " + r.maximo }),
        ]);
      }).concat(marcas));
    }

    function pintarBarra(est) {
      pararRelogioDaBarra();
      var partes = [];
      barra.classList.remove("combate-pendencias--erro", "combate-pendencias--ocupada");
      barra.removeAttribute("aria-busy");

      if (est.decidindo) {
        partes.push(el("span", { texto: "Outra pessoa mudou o mesmo campo — escolha o que fica." }));
      } else if (est.erro && est.erro.tipo === "rede") {
        barra.classList.add("combate-pendencias--erro");
        var segundos = est.erro.proximaTentativa ? Math.max(0, Math.ceil((est.erro.proximaTentativa - Date.now()) / 1000)) : 0;
        partes.push(el("span", {
          texto: est.erro.parado
            ? "Não foi possível salvar. As alterações estão guardadas nesta aba."
            : "Sem resposta do servidor — as alterações estão guardadas. Nova tentativa" + (segundos ? " em " + segundos + " s." : " agora."),
        }));
        partes.push(el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Tentar agora",
          onclick: function () { c.fila.tentarAgora(); },
        }));
        if (!est.erro.parado) iniciarRelogioDaBarra();
      } else if (est.erro && est.erro.tipo === "instavel") {
        barra.classList.add("combate-pendencias--erro");
        partes.push(el("span", { texto: "O combate continua mudando em outro lugar. As suas alterações estão guardadas." }));
        partes.push(el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Salvar agora",
          onclick: function () { c.fila.salvarAgora(); },
        }));
      } else if (est.enviando) {
        barra.classList.add("combate-pendencias--ocupada");
        barra.setAttribute("aria-busy", "true");
        partes.push(el("span", { texto: est.pendentes ? "Salvando… (" + est.pendentes + " alteração(ões) esperando o próximo envio)" : "Salvando…" }));
      } else if (est.pendentes) {
        var falta = est.programadoPara ? Math.max(0, Math.ceil((est.programadoPara - Date.now()) / 1000)) : 0;
        partes.push(el("span", {
          texto: "Alterações pendentes (" + est.pendentes + ")" + (falta ? " · salvando em " + falta + " s" : ""),
        }));
        partes.push(el("button.r-botao.r-botao--mini.r-botao--principal", {
          type: "button", texto: "Salvar agora",
          onclick: function () { c.fila.salvarAgora(); },
        }));
        if (falta) iniciarRelogioDaBarra();
      }

      barra.hidden = !partes.length;
      U.trocar(barra, partes);
    }

    function iniciarRelogioDaBarra() {
      if (c.relogioBarra) return;
      c.relogioBarra = setInterval(function () {
        if (!document.body.contains(barra)) { pararRelogioDaBarra(); return; }
        pintarBarra(c.fila.estado());
      }, 1000);
    }

    function pararRelogioDaBarra() {
      if (c.relogioBarra) { clearInterval(c.relogioBarra); c.relogioBarra = null; }
    }

    function pintarControles(v, est, ordem) {
      /* O que depende da ordem espera o lote de iniciativas pendente. */
      var travado = est.camposPendentes > 0;
      var motivo = travado ? "Salve as alterações pendentes antes (\"Salvar agora\")." : "";

      function travar(botao, desabilitar, porque) {
        botao.disabled = !!desabilitar;
        if (desabilitar && porque) {
          botao.title = porque;
          botao.setAttribute("aria-describedby", barra.id);
        } else {
          botao.removeAttribute("title");
          botao.removeAttribute("aria-describedby");
        }
      }

      var ativo = v.estado === "ativo";
      botoes.vida.checked = !!(v.config && v.config.mostrarVidaCriaturas);
      botoes.condicao.hidden = !(v.participantes || []).some(function (p) { return p.tipo === "personagem"; });
      botoes.iniciar.hidden = v.estado !== "preparando";
      botoes.encerrar.hidden = !ativo;
      botoes.voltar.hidden = !ativo;
      botoes.proximo.hidden = !ativo;
      botoes.criatura.hidden = v.estado === "encerrado";
      botoes.personagens.hidden = v.estado === "encerrado";

      if (botoes.iniciar.getAttribute("aria-busy") !== "true") travar(botoes.iniciar, travado, motivo);
      if (botoes.encerrar.getAttribute("aria-busy") !== "true") travar(botoes.encerrar, travado, motivo);
      travar(botoes.proximo, travado || !ordem.length, travado ? motivo : "");
      travar(botoes.voltar, travado || !T.podeVoltar(v.turno, v.participantes || []),
        travado ? motivo : (ativo && ordem.length ? "É o primeiro turno do combate." : ""));

      Object.keys(c.linhas).forEach(function (id) {
        var botao = c.linhas[id].remover;
        if (botao && botao.getAttribute("aria-busy") !== "true") travar(botao, travado, motivo);
      });
    }

    /* ---------- ações pontuais ---------- */

    function mudarVidaVisivel(mostrar) {
      c.fila.enfileirar({ tipo: "config", mostrarVidaCriaturas: !!mostrar }).then(function (r) {
        if (r && r.ok) UI.aviso(mostrar ? "Os jogadores passam a ver a vida das criaturas deste combate." : "A vida das criaturas voltou a ficar só com você.");
      });
    }

    /* Aplicar uma condição ou efeito num personagem do combate — a MESMA
       janela e o mesmo formato da ficha. Quem grava é o servidor
       (efeito_personagem), que confere de novo se quem pede é o mestre
       da campanha do personagem. */
    function aplicarCondicao(botao) {
      var v = c.fila.vista();
      var alvos = (v.participantes || []).filter(function (p) { return p.tipo === "personagem" && p.personagemId; });
      if (!alvos.length) { UI.avisoAtencao("Não há personagens neste combate."); return; }
      if (alvos.length === 1) { abrirJanelaDeCondicao(alvos[0], v); return; }
      var janela = UI.modal({
        titulo: "Aplicar condição em quem?",
        conteudo: [el("div.pilha--curta", { class: "pilha" }, alvos.map(function (p) {
          return el("button.r-botao", {
            type: "button", texto: p.nome,
            onclick: function () { janela.fechar(); abrirJanelaDeCondicao(p, c.fila.vista()); },
          });
        }))],
        botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
      });
    }

    async function abrirJanelaDeCondicao(alvo, v) {
      if (!global.RAMAJanelaDeEfeitos) return;
      var CDm = global.RAMAOrdemCondicoes;
      var EFm = global.RAMAOrdemEfeitos;
      var cond = null;
      var eu = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
      /* Repetir nesta janela, depois de uma resposta perdida, é o mesmo
         pedido. */
      var operacaoId = global.RAMAApi.novaOperacao();

      function lerCondicoes() {
        var daMesa = c.ctx.personagens.filter(function (p) { return String(p.id) === String(alvo.personagemId); })[0];
        cond = CDm && daMesa && daMesa.ordem ? CDm.normalizar(daMesa.ordem.condicoes) : null;
      }
      if (!c.ctx.temPersonagens()) await c.ctx.buscarPersonagens();
      lerCondicoes();

      /* O que a janela mostra desta condição ou deste efeito: se ele foi
         ligado ou encerrado depois, o servidor não mexe (`conflito`). */
      function ligado(chave) { return cond ? { valendo: cond[chave].ativa, desde: cond[chave].desde } : undefined; }

      async function enviar(dados) {
        var r = await global.RAMAApi.efeitoPersonagem(c.ctx.campanhaId, alvo.personagemId, operacaoId, dados);
        if (r.erro === "conflito") {
          await c.ctx.buscarPersonagens();
          lerCondicoes();
          operacaoId = global.RAMAApi.novaOperacao();
          return { ok: false, cond: cond, motivo: "As condições de " + alvo.nome + " mudaram depois que esta janela abriu, e nada foi aplicado. Confira e repita, se ainda quiser." };
        }
        if (!r.ok) {
          if (r.motivo === "imune") return { ok: false, motivo: alvo.nome + " tem imunidade a esta condição." };
          UI.avisoDeFalha(r, "aplicação do efeito");
          return { ok: false };
        }
        if (!UI.avisoDeGesto(r)) UI.avisoOk(r.dados && r.dados.mudou === false ? "Nada mudou em " + alvo.nome + "." : "Aplicado em " + alvo.nome + ".");
        c.ctx.sincronizarAgora();
        return { ok: true };
      }

      global.RAMAJanelaDeEfeitos.abrir({
        titulo: "Condição ou efeito em " + alvo.nome,
        alvoNome: alvo.nome,
        cond: cond,
        participantes: (v.participantes || []).map(function (p) { return { id: p.id, nome: p.nome }; }),
        combateId: combate.id,
        cena: cond ? cond.cena.id : "",
        aplicadoPor: { id: eu ? eu.id : "", nome: eu ? (eu.nome || eu.usuario || "") : "", papel: "mestre" },
        avisoPrivacidade: true,
        aoRastreador: function (chave) { return enviar({ op: "rastreador", chave: chave, visto: ligado(chave) }); },
        aoConfirmar: function (inst, modo) {
          if (modo === "renovar" && cond) {
            var existente = EFm.avaliarAplicacao(cond, inst).conflito;
            if (existente) return enviar({ op: "renovar", efeitoId: existente.existente.id, duracao: inst.duracao,
              visto: { valendo: !existente.existente.encerrado, desde: existente.existente.aplicadoEm } });
          }
          if (modo === "substituir" && cond) {
            var antiga = EFm.avaliarAplicacao(cond, inst).conflito;
            if (antiga) return enviar({ op: "aplicar", efeito: inst, encerrar: antiga.existente.id });
          }
          if (modo === "repetir" && cond) {
            var copia = JSON.parse(JSON.stringify(cond));
            var r = EFm.aplicar(copia, inst, "repetir");
            if (!r.ok) return { ok: false, motivo: r.motivo };
            if (r.acao === "rastreador") return enviar({ op: "rastreador", chave: r.rastreador, encerrar: r.encerrada.id, visto: ligado(r.rastreador) });
            if (r.acao === "repetida") return enviar({ op: "aplicar", efeito: r.instancia, encerrar: r.encerrada.id });
          }
          return enviar({ op: "aplicar", efeito: inst });
        },
      });
    }

    async function mudarEstado(botao, valor) {
      if (valor === "encerrado") {
        var certeza = await UI.confirmar({
          titulo: "Encerrar " + c.nome() + "?",
          texto: "A rodada fica registrada e ninguém mais tem a vez. Um combate encerrado não volta a andar.",
          rotuloConfirmar: "Encerrar",
        });
        if (!certeza) return;
      }
      var r = await UI.ocupar(botao, function () {
        return c.fila.enfileirar({ tipo: "estado", valor: valor });
      }, { rotulo: valor === "ativo" ? "Iniciando…" : "Encerrando…" });
      if (r && r.ok && !r.jaEstava) UI.avisoOk(valor === "ativo" ? "Combate iniciado: rodada 1." : "Combate encerrado.");
    }

    async function removerParticipante(botao, participanteId) {
      var v = c.fila.vista();
      var nome = nomeDe(v, participanteId);
      if (String(c.selecionadoId) === String(participanteId)) fecharPainel();
      var r = await UI.ocupar(botao, function () {
        return c.fila.enfileirar({ tipo: "remover", participanteId: participanteId });
      }, { rotulo: "Removendo…" });
      if (r && r.ok) UI.aviso(nome + " saiu do combate.");
    }

    function renomear() {
      var abriu = c.fila.vista(), antes = c.nome();
      UI.pedirTexto({
        titulo: "Renomear combate", rotulo: "Nome", valor: antes, limite: 120,
      }).then(function (nome) {
        if (nome === null || !nome.trim() || nome.trim() === antes) return;
        c.fila.enfileirar({ tipo: "renomear", nome: nome.trim() }, abriu);
      });
    }

    /* Exclui-se o que está à vista. Se outra pessoa mexeu no combate com a
       pergunta aberta, a pergunta se repete; se mexeu e ainda não chegou
       aqui, o servidor não exclui. */
    async function excluir(mudou) {
      var deFora = c.fila.estado().deFora;
      var certeza = await UI.confirmar({
        titulo: "Excluir " + c.nome() + "?",
        texto: (mudou ? "Ele mudou em outro lugar enquanto a pergunta estava aberta. " : "") + "O combate e as criaturas dentro dele serão removidos.",
        detalhe: (c.fila.temPendencias() ? "Há alterações pendentes neste combate — elas serão descartadas. " : "") +
                 "Os modelos na biblioteca continuam intactos.",
        rotuloConfirmar: "Excluir", perigo: true,
      });
      if (!certeza || controladores[c.id] !== c) return;
      if (c.fila.estado().deFora !== deFora) { excluir(true); return; }

      var aviso = UI.aviso("Excluindo combate…", { duracao: 30000 });
      var r = await global.RAMAApi.excluirCombate(c.ctx.campanhaId, c.id, c.fila.confirmado().rev, c.fila.noAr());
      aviso();
      if (r.erro === "conflito") {
        UI.avisoAtencao("O combate mudou em outra tela depois do que estava à vista aqui. Nada foi excluído: confira e, se ainda quiser, exclua de novo.", { duracao: 12000 });
        recarregarLista(false);
        return;
      }
      /* Sem o combate lá, o envio anterior tinha chegado, ou outra tela
         excluiu antes. */
      if (!r.ok && r.erro !== "nao_encontrado") {
        UI.avisoDeFalha(semRetorno(r), "exclusão", { repetirPor: "Se ele continuar na lista, exclua de novo." });
        return;
      }
      c.retirar();
      if (r.ok) UI.avisoOk("Combate excluído."); else UI.aviso("Este combate já tinha sido excluído.");
      recarregarLista(true);
    }

    async function acrescentarPersonagens(botao) {
      var v = c.fila.vista();
      var dentro = {};
      (v.participantes || []).forEach(function (p) { if (p.tipo === "personagem") dentro[p.personagemId] = true; });
      var faltando = c.ctx.personagens.filter(function (p) { return !dentro[p.id]; });

      if (!faltando.length) { UI.avisoAtencao("Todos os personagens da mesa já estão no combate."); return; }

      var r = await UI.ocupar(botao, function () {
        return c.fila.enfileirar({
          tipo: "adicionar",
          participantes: faltando.map(function (p) {
            return { id: U.uuid(), tipo: "personagem", personagemId: p.id, nome: p.nome, ordem: 0 };
          }),
        });
      }, { rotulo: "Acrescentando…" });
      if (r && r.ok) UI.avisoOk(faltando.length === 1 ? faltando[0].nome + " entrou no combate." : faltando.length + " personagens entraram no combate.");
    }

    /* A biblioteca de criaturas (v2.28): o catálogo oficial e o Homebrew
       na mesma janela, com consulta antes de escolher. A janela fica
       aberta — três zumbis são três cliques, cada um uma ocorrência. */
    function escolherCriatura(botao) {
      if (botao) botao.blur();
      global.RAMABibliotecaCriaturas.abrir({
        titulo: "Acrescentar criatura",
        ajuda: "Cada clique em \"Adicionar ao combate\" acrescenta uma ocorrência independente, com vida, estados e usos próprios.",
        acoes: [{
          rotulo: "Adicionar ao combate", principal: true,
          aoEscolher: function (criatura, origem) {
            return trazerCriatura(criatura, origem).then(function () { return false; });
          },
        }],
      });
    }

    async function trazerCriatura(modelo, origem) {
      var participante = global.RAMACriaturas.paraCombate(
        Object.assign({}, modelo, { id: origem && origem.tipo === "homebrew" ? origem.id : modelo.id }), 0);

      /* Quantas dessa mesma criatura já estão aqui: a numeração continua
         de onde parou, então #1 e #2 convivem sem se confundir. */
      var v = c.fila.vista();
      var quantas = (v.participantes || []).filter(function (p) {
        return p.tipo === "criatura" && participante.origemId && String(p.origemId) === String(participante.origemId);
      }).length;
      participante.nome = participante.snapshot.nome + " #" + (quantas + 1);

      var r = await c.fila.enfileirar({ tipo: "adicionar", participantes: [participante] });
      if (r && r.ok) UI.avisoOk(participante.nome + " entrou no combate.");
    }

    function permissoes(botao) {
      var abriu = c.fila.vista();
      var escolhidos = {};
      (abriu.visiveis || []).forEach(function (id) { escolhidos[id] = true; });

      var eu = global.RAMAAuth.agente();
      var candidatos = c.ctx.membros.filter(function (m) { return m.id !== (eu && eu.id); });

      UI.modal({
        titulo: "Quem vê " + c.nome(),
        conteudo: el("div.pilha", {}, [
          candidatos.length
            ? el("div.pilha--curta", { class: "pilha" }, candidatos.map(function (m) {
                return el("label.r-marca", {}, [
                  el("input", {
                    type: "checkbox", checked: !!escolhidos[m.id],
                    onchange: function (ev) {
                      if (ev.target.checked) escolhidos[m.id] = true;
                      else delete escolhidos[m.id];
                    },
                  }),
                  el("span", { texto: m.nome }),
                ]);
              }))
            : el("p.t-mini", { texto: "Nenhum outro participante na campanha." }),
          el("p.t-mini", {
            texto: "Quem tiver acesso vê a lista, a ordem, a rodada e de quem é a vez. A ficha interna das criaturas continua só com você — o servidor não a envia. " +
                   "Os recursos dos personagens seguem a chave \"Esconder status dos jogadores\", da aba Personagens.",
          }),
        ]),
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          {
            rotulo: "Salvar", classe: "r-botao--principal",
            /* A janela mostra "Salvando…" no botão enquanto a promessa não
               termina (ver UI.modal). */
            aoClicar: async function (fechar) {
              var r = await c.fila.enfileirar({ tipo: "visiveis", lista: Object.keys(escolhidos) }, abriu);
              if (r && r.ok) { fechar(); UI.avisoOk("Acesso ao combate atualizado."); }
            },
          },
        ],
      });
      if (botao) botao.blur();
    }

    /* ---------- seleção e painel ---------- */

    async function selecionar(id) {
      if (String(c.selecionadoId) === String(id) && c.painel) {
        if (estreito()) abrirGaveta();
        return;
      }
      if (c.painel && c.painel.antesDeTrocar) {
        var pode = await c.painel.antesDeTrocar();
        if (!pode) return;
      }
      fecharPainel();

      var v = c.fila.vista();
      var p = (v.participantes || []).filter(function (x) { return String(x.id) === String(id); })[0];
      if (!p) return;

      c.selecionadoId = id;
      c.painel = p.tipo === "personagem" ? painelDePersonagem(p) : painelDeCriatura(c, p);

      if (estreito()) abrirGaveta();
      else U.trocar(painelLateral, [notaConsulta, c.painel.raiz]);

      pintar();
    }

    function abrirGaveta() {
      if (!c.painel) return;
      if (c.gaveta) return;
      c.gaveta = UI.modal({
        titulo: c.painel.titulo,
        classe: "r-modal--gaveta",
        conteudo: [notaConsulta, c.painel.raiz],
        aoFechar: function () { c.gaveta = null; },
      });
    }

    function fecharPainel() {
      if (c.gaveta) { var g = c.gaveta; c.gaveta = null; g.fechar(); }
      if (c.painel && c.painel.destruir) c.painel.destruir();
      c.painel = null;
      c.selecionadoId = null;
      if (painelLateral) U.trocar(painelLateral, placeholderDoPainel());
    }

    function atualizarPainel(v) {
      if (!c.painel) {
        if (painelLateral && !painelLateral.firstChild) U.trocar(painelLateral, placeholderDoPainel());
        return;
      }
      var p = (v.participantes || []).filter(function (x) { return String(x.id) === String(c.selecionadoId); })[0];
      if (!p) {
        fecharPainel();
        if (painelLateral) U.trocar(painelLateral, el("p.t-mini.combate__painel-vazio", { texto: "Este participante saiu do combate." }));
        return;
      }
      if (c.painel.atualizar) c.painel.atualizar(p);
      pintarNotaConsulta(v);
      if (c.gaveta) {
        var tituloDaGaveta = U.$(".r-modal__topo h2", c.gaveta.janela);
        if (tituloDaGaveta) tituloDaGaveta.textContent = c.painel.titulo;
      }
    }

    /* Quem está na vez e quem está aberto, numa linha; embaixo, o que dá
       para fazer aqui sem mexer na vez. Só o mestre vê a nota — e é ele
       quem pode ajustar a ficha (ou os PV e as notas da criatura). */
    function pintarNotaConsulta(v) {
      var ativoId = v.estado === "ativo" && v.turno.ativoId ? String(v.turno.ativoId) : "";
      notaConsulta.hidden = !ativoId;
      if (!ativoId) return;
      var aberto = (v.participantes || []).filter(function (x) { return String(x.id) === String(c.selecionadoId); })[0];
      var naVez = ativoId === String(c.selecionadoId);
      notaConsulta.classList.toggle("combate-consulta--vez", naVez);
      var oQue = aberto && aberto.tipo === "criatura" ? "Ajustar PV e notas desta criatura aqui" : "Ajustar a ficha aqui";
      U.trocar(notaConsulta, [
        el("strong.combate-consulta__quem", { texto: "Vez de " + nomeDe(v, ativoId) + " · Exibindo " + (aberto ? aberto.nome : "—") }),
        el("span.combate-consulta__oque", { texto: "Rodada " + v.turno.rodada + ". " + oQue + " não passa a vez — passar é em “Próximo turno”." }),
      ]);
    }

    function placeholderDoPainel() {
      return el("div.combate__painel-vazio", {}, [
        el("p.t-secao", { texto: "Ficha do participante" }),
        el("p.t-mini", { texto: "Clique no nome de um participante para ver a ficha dele aqui. Selecionar para consulta não passa o turno." }),
      ]);
    }

    function painelDePersonagem(p) {
      var iframe = el("iframe.combate-ficha", {
        src: U.url("ficha/?id=" + encodeURIComponent(p.personagemId) + "&painel=1"),
        title: "Ficha de " + p.nome,
        loading: "lazy",
      });

      function janelaDaFicha() {
        try { return iframe.contentWindow && iframe.contentWindow.RAMAFichaPainel; }
        catch (e) { return null; }
      }

      return {
        titulo: p.nome,
        raiz: el("div.combate-ficha-caixa", {}, [iframe]),
        atualizar: function (atual) {
          p = atual;
          this.titulo = p.nome;
          iframe.title = "Ficha de " + p.nome;
        },
        recarregar: function () {
          var f = janelaDaFicha();
          return f && f.recarregarSeLivre ? f.recarregarSeLivre() : null;
        },
        antesDeTrocar: async function () {
          var f = janelaDaFicha();
          if (!f || !f.temPendencia()) return true;
          await f.salvarAgora();
          if (!f.temPendencia()) return true;
          return UI.confirmar({
            titulo: "A ficha de " + p.nome + " ainda não salvou",
            texto: "Há alterações que não subiram (sem conexão, ou um conflito para resolver). Trocar de participante agora pode perdê-las.",
            rotuloConfirmar: "Trocar mesmo assim",
            rotuloCancelar: "Continuar nesta ficha",
            perigo: true,
          });
        },
        destruir: function () { iframe.src = "about:blank"; },
      };
    }

    c.recarregarFicha = function () {
      return c.painel && c.painel.recarregar ? c.painel.recarregar() : null;
    };

    c.destruir = function () {
      c.fora = true;
      pararRelogioDaBarra();
      if (c.gaveta) { var g = c.gaveta; c.gaveta = null; g.fechar(); }
      if (c.painel && c.painel.destruir) c.painel.destruir();
      c.fila.parar();
    };

    /* O combate não está mais lá — excluído, ou o acesso a ele foi retirado:
       sai da tela e da memória, e nada o traz de volta. `perdidas`: o que
       ainda ia subir. O que a pessoa escreveu continua na frente dela. */
    c.retirar = function (perdidas) {
      if (controladores[c.id] !== c) return;
      var v = c.fila.vista(), escrito = {};
      (perdidas || []).forEach(function (op) { if (op.chave === "nota") escrito[op.participanteId] = op.valor; });
      if (perdidas && c.painel && c.painel.rascunho && c.painel.rascunho()) escrito[c.selecionadoId] = c.painel.rascunho();

      c.destruir();
      delete controladores[c.id];
      if (c.raiz.parentNode) c.raiz.parentNode.removeChild(c.raiz);

      var textos = Object.keys(escrito).filter(function (id) { return escrito[id]; })
        .map(function (id) { return nomeDe(v, id) + ": " + escrito[id]; });
      var sumiu = "O combate \"" + (v.nome || "Combate") + "\" não está mais disponível.";
      if (textos.length) {
        var area = el("textarea.r-area", { rows: 4, readonly: true, "aria-label": "O que você tinha escrito" });
        area.value = textos.join("\n\n");
        UI.modal({
          titulo: "O que você escreveu não foi salvo",
          conteudo: [el("p", { texto: sumiu + " As alterações pendentes dele foram descartadas. O texto que você tinha escrito está aqui, para copiar se quiser." }), area],
          botoes: [{ rotulo: "Fechar", classe: "r-botao--principal" }],
        });
      } else if (perdidas && perdidas.length) {
        UI.avisoAtencao(sumiu + " As alterações pendentes dele foram descartadas.");
      }
    };

    pintar();
    return c;
  }

  /* A gravação que ficou sem resposta pode ter chegado, e o aviso diz isso. */
  function semRetorno(r) {
    return global.RAMAApi.semResposta(r) ? Object.assign({}, r, { gravacaoIncerta: true, daCampanha: true, gesto: true }) : r;
  }

  function corDoRecurso(chave, rotulo) {
    var k = U.chaveDeBusca(String(chave || "") + " " + String(rotulo || ""));
    if (/\b(pv|vida|pontos de vida|hp|saude)\b/.test(k)) return "vida";
    if (/\b(san|sanidade)\b/.test(k)) return "sanidade";
    if (/\b(pe|esforco|pontos de esforco|energia|mana)\b/.test(k)) return "esforco";
    if (/\b(pd|determinacao|pontos de determinacao)\b/.test(k)) return "esforco";
    return "neutro";
  }

  /* =================================================================
     CONFLITO NO MESMO CAMPO
     ================================================================= */

  function perguntarConflito(conflitos) {
    function dito(v) { return v === "" ? "(vazio)" : v; }
    return new Promise(function (resolver) {
      var escolhas = {};
      conflitos.forEach(function (c) { escolhas[c.chave] = "deles"; });

      UI.modal({
        titulo: "Outra pessoa mudou o mesmo campo",
        exigeDecisao: true,
        semFechar: true,
        conteudo: [
          el("p", { texto: "Enquanto as suas alterações esperavam para subir, alguém mudou estes campos no mesmo combate. Escolha o que fica." }),
          el("div.pilha--curta", { class: "pilha" }, conflitos.map(function (c, i) {
            var nome = "conflito-" + i + "-" + U.uuid().slice(0, 6);
            return el("fieldset.combate-conflito", {}, [
              el("legend.t-forte", { texto: c.rotulo }),
              el("p.t-mini", { texto: "Antes: " + dito(c.antes) }),
              el("label.r-marca", {}, [
                el("input", { type: "radio", name: nome, value: "minha", onchange: function () { escolhas[c.chave] = "minha"; } }),
                el("span", { texto: "Manter o meu: " + dito(c.minha) }),
              ]),
              el("label.r-marca", {}, [
                el("input", { type: "radio", name: nome, value: "deles", checked: true, onchange: function () { escolhas[c.chave] = "deles"; } }),
                el("span", { texto: "Usar o da outra pessoa: " + dito(c.deles) }),
              ]),
            ]);
          })),
        ],
        botoes: [{
          rotulo: "Aplicar escolhas", classe: "r-botao--principal",
          aoClicar: function (fechar) { fechar(); resolver(escolhas); },
        }],
      });
    });
  }

  /* =================================================================
     CRIATURA NO PAINEL
     -----------------------------------------------------------------
     A instância do combate, com o que o snapshot tem: status, atributos,
     perícias, ataques, habilidades e descrição. A vida mexe pela fila do
     combate (só esta ocorrência muda). As rolagens usam o mesmo motor e o
     mesmo mostrador das fichas, e sobem para o histórico pelo mesmo funil
     (RAMARolagens → RAMAHistorico), como rolagem do mestre.
     ================================================================= */

  function painelDeCriatura(controlador, participante) {
    /* O campo aberto, o texto que ele mostrava quando a pessoa entrou nele e
       o combate de então: com o campo em foco, o que chega de outra tela não
       o redesenha. O que ela muda ali é o que ela passa a ver. */
    var campo = null, texto = "", visto = null;
    function abrir(no) {
      campo = no && /^(TEXTAREA|INPUT)$/.test(no.tagName) ? no : null;
      texto = campo ? campo.value : "";
      visto = campo ? controlador.fila.vista() : null;
    }
    function mudar(op, como, chave) {
      if (campo && !painel.raiz.contains(campo)) abrir(null);
      controlador.fila[como](participante.id, chave, op.valor, visto);
      if (campo) { texto = campo.value; visto = T.aplicar(visto, [op]); }
    }
    var painel = global.RAMACriaturaPainel.criar(participante.snapshot, {
      nome: participante.nome, rotulo: "Criatura deste combate",
      /* Limite de Dados nas ameaças (AS11 p. 103–104): ligado pelo mestre
         em Configurações da campanha. */
      limiteDeDados: !!(controlador.ctx && controlador.ctx.campanha && controlador.ctx.campanha.limiteDeDados),
      aoStatus: function (id, valor) {
        mudar({ tipo: "criatura_status", participanteId: participante.id, statusId: id, valor: valor }, "definirStatusCriatura", id);
      },
      /* Estado de fase, usos, marcadores, Enigma e anotação: só desta
         ocorrência, pela fila do combate (v2.28). */
      aoInstancia: function (chave, valor) {
        mudar({ tipo: "criatura_instancia", participanteId: participante.id, chave: chave, valor: valor }, "definirInstanciaCriatura", chave);
      },
      /* A iniciativa continua sendo do mestre: o total rolado só vira
         ordem quando ele clica em "Usar na ordem". */
      aoIniciativa: function (total) { controlador.fila.definirIniciativa(participante.id, total); },
    });
    painel.raiz.addEventListener("focusin", function (ev) { abrir(ev.target); });
    painel.raiz.addEventListener("focusout", function () { abrir(null); });
    return { titulo: painel.titulo, raiz: el("div.combate-criatura-caixa", {}, [painel.raiz]),
      rascunho: function () { return campo && campo.tagName === "TEXTAREA" && campo.value !== texto ? campo.value : ""; },
      atualizar: function (p) { painel.atualizar(p.snapshot); } };
  }

  /* =================================================================
     NOVO COMBATE
     ================================================================= */

  /* A criação que ficou sem resposta: { campanhaId, nome, operacaoId }.
     Repetir com o mesmo nome continua aquela, e não faz outro combate. */
  var semDesfecho = null;

  async function criar(ctx, botao) {
    if (semDesfecho && semDesfecho.campanhaId !== ctx.campanhaId) semDesfecho = null;
    var nome = await UI.pedirTexto({
      titulo: "Novo combate", rotulo: "Nome", valor: semDesfecho ? semDesfecho.nome : "Combate", limite: 120,
    });
    if (nome === null) return;
    nome = nome || "Combate";

    var r = await UI.ocupar(botao, function () {
      if (!semDesfecho || semDesfecho.nome !== nome) {
        semDesfecho = { campanhaId: ctx.campanhaId, nome: nome, operacaoId: global.RAMAApi.novaOperacao() };
      }
      return global.RAMAApi.salvarCombate(ctx.campanhaId, {
        nome: nome, estado: "preparando", visiveis: [], participantes: [],
      }, undefined, semDesfecho.operacaoId);
    }, { rotulo: "Criando…" });

    if (!r || r.ignorado) return;
    if (!global.RAMAApi.semResposta(r)) semDesfecho = null;
    if (r.excluido) UI.avisoAtencao("O combate \"" + nome + "\" tinha sido criado, e foi excluído em outra tela. Para criar outro, toque de novo.");
    else if (!r.ok) { UI.avisoDeFalha(semRetorno(r), "criação do combate"); return; }
    else if (!UI.avisoDeGesto({ reconhecida: r.repetida })) UI.avisoOk("Combate criado.");
    await recarregarLista(false);
  }
})(window);
