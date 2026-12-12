/* =====================================================================
   R.A.M.A. — campanha
   ---------------------------------------------------------------------
   A tela de uma campanha, em abas. Este arquivo é a casca: carrega,
   descobre o papel de quem abriu e entrega o contexto às seções.

   O QUE APARECE DEPENDE DO PAPEL — e não por CSS.

   Uma aba de mestre não é renderizada desabilitada para o jogador: ela
   simplesmente não entra na lista. Isso é conveniência visual; a
   recusa de verdade está no servidor, que responde 'sem_permissao' a
   quem tentar por fora. As duas camadas existem porque a de cima
   deixaria a tela confusa e a de baixo é a que protege.

   A MESA SE ATUALIZA SOZINHA
   ---------------------------------------------------------------------
   Com a campanha aberta, js/sincronia.js pergunta de tempos em tempos
   se alguma parte mudou (ver o cabeçalho de lá para o ritmo e a
   latência). Quando muda, esta casca busca a parte de novo em segundo
   plano e avisa a aba aberta por ctx.aoAtualizar(parte, fn). Cada aba
   decide como aplicar sem interromper quem está digitando; nenhuma
   recarrega a página.

   Perder o acesso (tirado da campanha, campanha excluída) troca a tela
   por um aviso e joga fora o que estava na memória: a sincronização não
   devolve dado que deixou de ser permitido.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  var estado = {
    campanhaId: "",
    campanha: null,
    rev: 0,
    papel: "",
    mestre: false,
    aba: "visao",
    membros: [],
    /* null quer dizer "ainda não busquei" — diferente de [], que é
       "busquei e a mesa está vazia". Abrir a campanha não busca: a
       primeira aba é a Visão geral, que mostra participantes, e não
       fichas. Quem precisa da mesa (Personagens, Combate, Notas) pede
       quando é desenhada. */
    personagens: null,
    buscandoPersonagens: false,
    /* A resposta de erro quando a lista de personagens não veio. Sem
       isto, uma falha de rede aparecia como "nenhum personagem". */
    falhaPersonagens: null,
    /* A imagem da capa, por data de atualização: trocar de aba não a
       baixa de novo. Vive só na memória da página. */
    capa: { atualizadoEm: "", imagem: "", carregando: false, erro: null },
    sincronia: null,
    ouvintes: {},
    semAcesso: false,
  };

  var ctx = null;

  var ABAS = [
    { chave: "visao",       rotulo: "Visão geral", secao: "RAMACampanhaVisao" },
    { chave: "personagens", rotulo: "Personagens", secao: "RAMACampanhaPersonagens" },
    { chave: "rolagens",    rotulo: "Rolagens",    secao: "RAMACampanhaRolagens" },
    { chave: "documentos",  rotulo: "Documentos",  secao: "RAMACampanhaDocumentos" },
    /* As abas de SISTEMA (v4.0): cada uma é uma ferramenta ou uma
       mecânica do registro (js/sistemas.js), e só aparece numa campanha
       do sistema dono dela. `ferramenta`: o sistema a usa sempre (o
       Combate do núcleo, em Ordem e Universal; a mesa da Testemunha, em
       Oblívio). `mecanica`: opcional, ligada em Configurações — para o
       mestre também. ler_campanha devolve cada uma pela chave. */
    { chave: "combate",     rotulo: "Combate",     secao: "RAMACampanhaCombate", ferramenta: "combate" },
    /* Ordem · Arquivos Secretos 2 (v2.30), 4 (v2.38) e 5 (v2.48). */
    { chave: "hexatombe",   rotulo: "Hexatombe",   secao: "RAMACampanhaHexatombe", mecanica: "hexatombe" },
    { chave: "hacking",     rotulo: "Hacking",     secao: "RAMACampanhaHacking", mecanica: "hacking" },
    { chave: "perigos",     rotulo: "Perigos",     secao: "RAMACampanhaPerigos", mecanica: "perigos" },
    /* Ordem · Arquivos Secretos 11: viagens e Carcaças Vermelhas. */
    { chave: "viagens",     rotulo: "Viagens",     secao: "RAMACampanhaViagens", mecanica: "viagens" },
    /* Oblívio (v3.0): a mesa da Testemunha — Missão, cenas, Farol,
       encontros com Ameaças e Buracos. */
    { chave: "oblivio",     rotulo: "Mesa da Testemunha", secao: "RAMACampanhaOblivio", ferramenta: "oblivio" },
    /* Vampiro: A Máscara (v4.1): a crônica do Narrador. */
    { chave: "cronica",     rotulo: "Crônica",     secao: "RAMACampanhaVampiro", ferramenta: "cronica" },
    /* Malditos Goblins (v6.0): o Covil do mestre. */
    { chave: "covil",       rotulo: "Covil",       secao: "RAMACampanhaGoblins", ferramenta: "covil" },
    /* BRUTAL (v7.0): a Mesa da Diretora — o Thriller da campanha. */
    { chave: "diretora",    rotulo: "Mesa da Diretora", secao: "RAMACampanhaBrutal", ferramenta: "diretora" },
    /* Tormenta20 (v8.0): a mesa do Mestre — combate, encontros, XP e
       tesouro, perigos e ferramentas. */
    { chave: "mesaT20",     rotulo: "Mesa",        secao: "RAMACampanhaTormenta20", ferramenta: "mesaT20" },
    /* Ordem II (v9.0): a mesa do Mestre — cena, testes pedidos,
       investigação, combate em fases, dano, lesões e pavor. */
    { chave: "mesaOrdem2",  rotulo: "Mesa",        secao: "RAMACampanhaOrdem2", ferramenta: "mesaOrdem2" },
    { chave: "notas",       rotulo: "Notas",       secao: "RAMACampanhaNotas", soMestre: true },
    { chave: "config",      rotulo: "Configurações", secao: "RAMACampanhaConfig", soMestre: true },
  ];

  global.RAMAApp.iniciar("campanhas", async function (agente, casca, prontas) {
    estado.campanhaId = U.parametro("id");
    var alvo = U.$("#painel-campanha");

    if (!estado.campanhaId) {
      U.trocar(alvo, UI.vazio({
        titulo: "Campanha não informada",
        texto: "O endereço desta página precisa do identificador da campanha.",
        acao: { rotulo: "Ver campanhas", aoClicar: function () { location.href = U.url("campanhas/"); } },
      }));
      return;
    }

    U.trocar(alvo, UI.carregando("Acessando campanha", { forma: "painel", abas: 6, secoes: 2 }));

    /* A primeira carga usa o que veio junto com a sessão; recarregar
       depois volta a buscar do jeito normal. */
    await carregar(prontas);
  }, {
    pedidos: function () {
      var id = U.parametro("id");
      if (!id) return [];
      /* Só o que a primeira tela usa: a campanha (com participantes e
         marcas) e a capa. A mesa NÃO entra aqui — a Visão geral não
         desenha ficha nenhuma, e carregá-la à toa era o pedido mais
         caro da abertura. */
      return [
        { acao: "ler_campanha", campanhaId: id },
        { acao: "ler_capa_campanha", campanhaId: id },
      ];
    },
  });

  async function carregar(prontas) {
    var alvo = U.$("#painel-campanha");
    var prontasValidas = prontas && prontas.length >= 2 ? prontas : null;
    var capaPronta = prontasValidas ? prontasValidas[1] : null;

    var r = prontasValidas ? prontasValidas[0] : await global.RAMAApi.lerCampanha(estado.campanhaId);
    if (!r.ok) {
      U.trocar(alvo, UI.erroDeTela(r, function () { return carregar(); }));
      return;
    }

    aplicarCampanha(r);

    /* Espectador de campanha pública entra só para olhar: não há mesa,
       não há histórico, não há nada além da existência da campanha. */
    if (estado.papel === "espectador") {
      montarContexto();
      if (capaPronta) guardarCapa(capaPronta);
      desenharEspectador();
      return;
    }

    if (capaPronta) guardarCapa(capaPronta);

    montarContexto();
    configurarHistorico();
    iniciarRecebidas(r.dados.agora);
    desenhar();
    iniciarSincronia(r.dados.marcas, r.dados.papel);
  }

  function aplicarCampanha(r) {
    estado.campanha = r.dados;
    estado.rev = U.inteiro(r.rev, 0);
    estado.papel = r.dados.papel;
    estado.mestre = !!r.dados.mestre;
    estado.membros = r.dados.membros || [];
    /* Suplementos (v6.1): na página da campanha vale o que a mesa permite
       (a criatura do combate, a biblioteca, as ferramentas). */
    var SUP = global.RAMASuplementos;
    var sis = r.dados.sistema || "";
    if (SUP) SUP.definirContexto({ sistema: sis, campanha: SUP.daCampanha(r.dados.suplementos, sis) === null ? undefined : SUP.daCampanha(r.dados.suplementos, sis) });
    aplicarRegrasDaMesa();
  }

  /* Regras da mesa sobre valores calculados (Ordem I): os cartões, o
     combate e as fichas abertas daqui calculam com elas. */
  function aplicarRegrasDaMesa() {
    var R = global.RAMAOrdemRegras;
    if (!R || !R.definirRegrasDaCampanha || !estado.campanha) return;
    var regras = estado.campanha.regrasOrdem && sistemaAtual().id === "ordem" ? estado.campanha.regrasOrdem : null;
    R.definirRegrasDaCampanha(regras, regras ? { id: estado.campanhaId, nome: estado.campanha.nome } : null);
  }

  /* A capa guardada na memória, se a resposta for da versão que a campanha
     diz ter. */
  function guardarCapa(resposta) {
    var meta = estado.campanha && estado.campanha.capa;
    if (!resposta || !resposta.ok || !resposta.dados || !meta || !meta.existe) return;
    if (resposta.dados.atualizadoEm !== meta.atualizadoEm) return;
    estado.capa = { atualizadoEm: meta.atualizadoEm, imagem: resposta.dados.imagem || "", carregando: false, erro: null };
  }

  /* As rolagens feitas nesta página (pelas criaturas do combate) sobem
     para o histórico desta campanha, pelo mesmo funil das fichas. */
  function configurarHistorico() {
    if (global.RAMAHistorico) {
      global.RAMAHistorico.configurar({ campanhaId: estado.campanhaId, personagemId: null });
    }
  }

  function montarContexto() {
    ctx = {
      get campanhaId() { return estado.campanhaId; },
      get campanha() { return estado.campanha; },
      get membros() { return estado.membros; },
      get personagens() { return estado.personagens || []; },
      /* Falso enquanto a mesa não foi buscada: a aba mostra
         "carregando" em vez de "nenhum personagem". */
      temPersonagens: function () { return estado.personagens !== null; },
      get falhaPersonagens() { return estado.falhaPersonagens; },
      get rev() { return estado.rev; },

      ehMestre: function () { return estado.mestre; },
      /* O sistema da campanha (v4.0): { id, herdado, sistema }. */
      sistema: function () { return sistemaAtual(); },
      papel: function () { return estado.papel; },
      eu: function () {
        var agente = global.RAMAAuth && global.RAMAAuth.agente();
        return agente ? agente.id : null;
      },
      abaAtual: function () { return estado.aba; },

      definirRev: function (rev) { estado.rev = U.inteiro(rev, estado.rev); },
      /* Mistura campos novos da campanha (e a revisão nova) sem recarregar. */
      definirCampanha: function (campos, rev) {
        Object.assign(estado.campanha, campos || {});
        if (rev !== undefined) estado.rev = U.inteiro(rev, estado.rev);
        aplicarRegrasDaMesa();
        pintarTopo();
      },
      /* Sem argumento: recarregar sempre vai ao servidor. Repassar a
         pré-carga aqui devolveria a tela ao estado de quando a página
         abriu, que é o contrário de recarregar. */
      recarregar: function () { return carregar(); },
      redesenhar: desenhar,
      /* Uma mecânica opcional ligou ou desligou (v2.47): a tira de abas
         muda; a tela só é refeita se a aba aberta deixou de existir. */
      definirMecanica: function (chave, ativo) {
        if (!estado.campanha) return;
        estado.campanha[chave] = !!ativo;
        aoMudarMecanicas();
      },

      atualizarPersonagens: async function () {
        var rp = await global.RAMAApi.listarPersonagensCampanha(estado.campanhaId);
        if (rp.ok) estado.personagens = rp.dados || [];
        estado.falhaPersonagens = rp.ok ? null : rp;
        desenhar();
      },

      /* Busca a lista sem redesenhar a tela: quem chamou decide o que
         atualizar (o painel da mesa atualiza cartão por cartão). */
      buscarPersonagens: async function (opcoes) {
        var rp = await global.RAMAApi.listarPersonagensCampanha(estado.campanhaId, opcoes);
        if (rp.ok) {
          estado.personagens = rp.dados || [];
          estado.falhaPersonagens = null;
        }
        return rp;
      },

      nomeDoMembro: function (userId) {
        var m = estado.membros.filter(function (x) { return x.id === userId; })[0];
        return m ? m.nome : "";
      },

      /* ---- capa ---- */
      capa: function () { return estado.capa; },
      carregarCapa: carregarCapa,
      definirCapa: function (meta, imagem) {
        estado.campanha.capa = meta && meta.existe
          ? { existe: true, atualizadoEm: meta.atualizadoEm, largura: meta.largura, altura: meta.altura }
          : { existe: false };
        estado.capa = { atualizadoEm: meta && meta.existe ? meta.atualizadoEm : "", imagem: imagem || "", carregando: false, erro: null };
        notificar("campanha");
      },

      /* ---- sincronização ---- */
      /* A aba aberta diz o que quer saber. Os ouvintes duram até a aba ser
         desenhada de novo. */
      aoAtualizar: function (parte, fn) {
        if (!estado.ouvintes[parte]) estado.ouvintes[parte] = [];
        estado.ouvintes[parte].push(fn);
      },
      sincronizarAgora: function () { if (estado.sincronia) estado.sincronia.agora(); },
    };
  }

  async function carregarCapa() {
    var meta = estado.campanha && estado.campanha.capa;
    if (!meta || !meta.existe) return { ok: true, imagem: "" };
    if (estado.capa.imagem && estado.capa.atualizadoEm === meta.atualizadoEm) return { ok: true, imagem: estado.capa.imagem };
    if (estado.capa.carregando) return { ok: false, carregando: true };

    estado.capa = { atualizadoEm: meta.atualizadoEm, imagem: "", carregando: true, erro: null };
    var r = await global.RAMAApi.lerCapaCampanha(estado.campanhaId);
    if (!r.ok) {
      estado.capa = { atualizadoEm: meta.atualizadoEm, imagem: "", carregando: false, erro: r };
      return r;
    }
    estado.capa = { atualizadoEm: r.dados.atualizadoEm || meta.atualizadoEm, imagem: r.dados.imagem || "", carregando: false, erro: null };
    return { ok: true, imagem: estado.capa.imagem };
  }

  function notificar(parte, dado) {
    (estado.ouvintes[parte] || []).slice().forEach(function (fn) {
      try { fn(dado); } catch (e) { console.error("[R.A.M.A. · campanha] ouvinte de " + parte + " falhou", e); }
    });
  }

  /* =================================================================
     ROLAGENS RECEBIDAS (v2.40)
     -----------------------------------------------------------------
     A rolagem de outro jogador aparece no canto desta página, com o
     dado e o fundo do personagem que rolou — em qualquer aba da
     campanha. Vem pela sincronização que já existe: quando a marca das
     rolagens muda, uma busca curta (as 10 mais novas) e só.

       · só o que nasceu DEPOIS que a página abriu (hora do servidor,
         de ler_campanha): a primeira carga e o "Carregar mais" do
         histórico não disparam nada;
       · uma vez por id, mesmo que a busca se repita;
       · as próprias rolagens não voltam (quem rolou já viu o cartão,
         nesta ou noutra aba);
       · rolagem oculta do mestre nem chega ao navegador do jogador —
         o servidor filtra antes.

     Mostrar uma rolagem recebida NUNCA a registra de novo: é
     RAMARolagens.exibir, não mostrar.
     ================================================================= */

  var recebidas = { desde: "", vistas: {}, buscando: false, deNovo: false };

  function iniciarRecebidas(agoraDoServidor) {
    recebidas.desde = typeof agoraDoServidor === "string" && agoraDoServidor ? agoraDoServidor : new Date().toISOString();
    recebidas.vistas = {};
  }

  function meuId() {
    var a = global.RAMAAuth && global.RAMAAuth.agente();
    return a ? String(a.id) : "";
  }

  function nomeDoPersonagem(id) {
    var p = (estado.personagens || []).filter(function (x) { return x.id === id; })[0];
    return p ? p.nome : "";
  }

  async function receberRolagens() {
    if (!global.RAMARolagens || !global.RAMARolagens.exibir || estado.papel === "espectador") return;
    if (recebidas.buscando) { recebidas.deNovo = true; return; }
    recebidas.buscando = true;
    try {
      var r = await global.RAMAApi.listarRolagens(estado.campanhaId, { pulo: 0, limite: 10 }, { segundoPlano: true });
      if (!r || !r.ok || !r.dados) return;
      var eu = meuId();
      var novas = (r.dados.rolagens || []).filter(function (l) {
        if (!l || !l.id || recebidas.vistas[l.id]) return false;
        recebidas.vistas[l.id] = true;
        if (String(l.criadoEm || "") <= recebidas.desde) return false;
        if (eu && String(l.autorUserId || "") === eu) return false;
        if (global.RAMAHistorico && global.RAMAHistorico.foiDaqui && global.RAMAHistorico.foiDaqui(l.id)) return false;
        return true;
      });
      /* Da mais velha para a mais nova: a mais nova fica embaixo, como
         as locais. */
      novas.reverse().slice(-4).forEach(mostrarRecebida);
    } catch (e) {
      /* Notificação é cortesia: falhou, o histórico continua certo. */
    } finally {
      recebidas.buscando = false;
      if (recebidas.deNovo) { recebidas.deNovo = false; receberRolagens(); }
    }
  }

  function mostrarRecebida(l) {
    var res = l.resultado || {};
    var quem = [nomeDoPersonagem(l.personagemId), l.autor].filter(Boolean);
    global.RAMARolagens.exibir({
      tipo: l.tipo,
      expressao: res.expressao || "",
      rolagens: res.rolagens || [],
      marcas: Array.isArray(res.marcas) ? res.marcas : undefined,
      natural: res.natural !== null ? res.natural : undefined,
      total: res.total,
      parcelas: res.parcelas || [],
    }, {
      nome: l.nome || "Rolagem",
      critico: !!res.critico,
      autor: quem.length ? quem.join(" · ") : "",
    }, res.aparencia || null);
  }

  /* =================================================================
     SINCRONIZAÇÃO
     ================================================================= */

  function iniciarSincronia(marcas, papel) {
    if (estado.sincronia) estado.sincronia.parar();
    if (!global.RAMASincronia || !marcas) return;

    estado.sincronia = global.RAMASincronia.criar({
      consultar: function () { return global.RAMAApi.sincronizarCampanha(estado.campanhaId); },
      /* A mesma pergunta, dividida entre as abas deste navegador (v2.46). */
      chave: "sinc:" + estado.campanhaId,
      marcas: marcas,
      papel: papel,
      intervalo: function () {
        return estado.aba === "personagens" || estado.aba === "combate"
          ? global.RAMASincronia.INTERVALO_ATIVO
          : global.RAMASincronia.INTERVALO_CALMO;
      },
      visivel: function () { return document.visibilityState !== "hidden"; },
      aoMudar: aoMudarNaMesa,
      aoPerderAcesso: perderAcesso,
    });
    estado.sincronia.iniciar();

    global.addEventListener("pagehide", function () { if (estado.sincronia) estado.sincronia.parar(); });
  }

  async function aoMudarNaMesa(partes) {
    if (estado.semAcesso) return;
    var tem = function (p) { return partes.indexOf(p) >= 0; };

    if (tem("papel") || tem("membros") || tem("campanha")) {
      var r = await global.RAMAApi.lerCampanha(estado.campanhaId, { segundoPlano: true });
      if (!r.ok) {
        if (r.erro === "nao_encontrado" || r.erro === "sem_permissao") perderAcesso(r);
        return;
      }
      /* Leitura que saiu antes de uma gravação desta página e chegou
         depois: a revisão (e o papel) da tela são mais novos. A revisão
         da campanha vem no envelope. */
      if (r.rev !== undefined && r.rev !== null && U.inteiro(r.rev, 0) < estado.rev) return;
      var papelAntes = estado.papel;
      var abasAntes = assinaturaDasAbas();
      aplicarCampanha(r);

      if (estado.papel === "espectador") {
        /* Tirado da mesa de uma campanha pública: vira espectador. O que
           era da mesa sai da memória. */
        estado.personagens = null;
        if (estado.sincronia) estado.sincronia.parar();
        desenharEspectador();
        UI.avisoAtencao("Você não participa mais desta campanha.");
        return;
      }

      if (papelAntes !== estado.papel) {
        if (estado.personagens !== null) await buscarPersonagensEmSegundoPlano();
        UI.avisoAtencao(estado.mestre ? "Você agora é mestre desta campanha." : "Você agora é jogador nesta campanha.");
        desenhar();
        return;
      }

      pintarTopo();
      /* Uma mecânica opcional ligou ou desligou, ou o sistema da campanha
         mudou, em outro lugar: as abas aparecem ou somem, para todos. */
      var redesenhou = abasAntes !== assinaturaDasAbas() && aoMudarMecanicas();
      if (!redesenhou) notificar("campanha");
      if (tem("membros")) notificar("membros");
    }

    /* Mesa que ninguém abriu não é buscada pela sincronização: quando
       alguém abrir a aba, ela vem — já atualizada. */
    if ((tem("personagens") || tem("membros")) && estado.personagens !== null) {
      await buscarPersonagensEmSegundoPlano();
      notificar("personagens");
    }

    if (tem("combates")) notificar("combates");
    if (tem("documentos")) notificar("documentos");
    if (tem("rolagens")) { notificar("rolagens"); receberRolagens(); }
    if (tem("hexatombe")) notificar("hexatombe");
    if (tem("hacking")) notificar("hacking");
    if (tem("perigos")) notificar("perigos");
    if (tem("viagens")) notificar("viagens");
    if (tem("oblivio")) notificar("oblivio");
    if (tem("vampiro")) notificar("cronica");
    if (tem("goblins")) notificar("covil");
    if (tem("brutal")) notificar("diretora");
    if (tem("tormenta20")) notificar("mesaT20");
    if (tem("ordem2")) notificar("mesaOrdem2");
  }

  /* A lista de personagens não traz revisão: vale a ordem — a resposta
     de uma busca mais antiga que a última aceita não volta a lista. */
  var buscasDePersonagens = { pedidas: 0, aceita: 0 };
  async function buscarPersonagensEmSegundoPlano() {
    var vez = ++buscasDePersonagens.pedidas;
    var rp = await global.RAMAApi.listarPersonagensCampanha(estado.campanhaId, { segundoPlano: true });
    estado.buscandoPersonagens = false;
    if (vez < buscasDePersonagens.aceita) return rp;
    if (rp.ok) buscasDePersonagens.aceita = vez;
    if (rp.ok) {
      estado.personagens = rp.dados || [];
      estado.falhaPersonagens = null;
    } else if (rp.erro === "nao_encontrado" || rp.erro === "sem_permissao") {
      perderAcesso(rp);
    }
    return rp;
  }

  function perderAcesso() {
    if (estado.semAcesso) return;
    estado.semAcesso = true;
    if (estado.sincronia) estado.sincronia.parar();
    if (global.RAMACampanhaCombate && global.RAMACampanhaCombate.descartarTudo) {
      global.RAMACampanhaCombate.descartarTudo();
    }

    /* O que era desta campanha sai da memória da página. */
    estado.personagens = null;
    estado.membros = [];
    estado.capa = { atualizadoEm: "", imagem: "", carregando: false, erro: null };
    estado.ouvintes = {};

    U.trocar(U.$("#painel-campanha"), UI.vazio({
      titulo: "Sem acesso a esta campanha",
      texto: "Ela foi excluída, ou você não participa mais dela. O que estava na tela foi retirado.",
      acao: { rotulo: "Ver campanhas", aoClicar: function () { location.href = U.url("campanhas/"); } },
    }));
  }

  /* =================================================================
     DESENHO
     ================================================================= */

  /* O sistema da campanha, pelo registro: o que o servidor disse, ou a
     regra das campanhas antigas com um servidor anterior à v4.0. */
  function sistemaAtual() {
    return global.RAMASistemas.daCampanha(estado.campanha);
  }

  function abasVisiveis() {
    var S = global.RAMASistemas;
    var sistema = sistemaAtual().id;
    return ABAS.filter(function (a) {
      if (a.soMestre && !estado.mestre) return false;
      if (a.ferramenta && !S.temFerramenta(sistema, a.ferramenta)) return false;
      if (a.mecanica && !(S.donoDaFerramenta(a.mecanica) === sistema && estado.campanha && estado.campanha[a.mecanica])) return false;
      return !!global[a.secao];
    });
  }

  function assinaturaDasAbas() {
    return estado.campanha ? abasVisiveis().map(function (a) { return a.chave; }).join(",") : "";
  }

  /* Devolve true quando precisou refazer a tela (a aba aberta sumiu). */
  function aoMudarMecanicas() {
    var aberta = abasVisiveis().some(function (a) { return a.chave === estado.aba; });
    if (!aberta) { desenhar(); return true; }
    pintarAbas();
    return false;
  }

  function tiraDeAbas(visiveis) {
    return el("div.r-abas", { id: "campanha-abas", role: "tablist", "aria-label": "Seções da campanha" },
      visiveis.map(function (a) {
        var ativa = a.chave === estado.aba;
        return el("button.r-aba", {
          type: "button",
          id: "aba-c-" + a.chave,
          role: "tab",
          "aria-selected": String(ativa),
          tabindex: ativa ? "0" : "-1",
          texto: a.rotulo,
          onclick: function () { trocarAba(a.chave); },
          onkeydown: function (ev) { navegar(ev, visiveis); },
        });
      })
    );
  }

  /* Só a tira de abas: o que está aberto embaixo (um formulário pela
     metade, inclusive) fica como está. */
  function pintarAbas() {
    var velha = U.$("#campanha-abas");
    if (!velha) return;
    var rolagem = velha.scrollLeft;
    var nova = tiraDeAbas(abasVisiveis());
    velha.replaceWith(nova);
    nova.scrollLeft = rolagem;
    mostrarAbaAtiva();
  }

  function topo() {
    return [
      global.RAMAApp.titulo({
        titulo: estado.campanha.nome,
        trilha: [
          sistemaAtual().sistema.nome,
          estado.mestre ? sistemaAtual().sistema.campanha.mestre : "Jogador",
          estado.campanha.visibilidade === "publico" ? "Pública" : "Privada",
          "Linha // " + U.codigoCurto(estado.campanhaId),
        ],
        acoes: [
          el("a.r-botao.r-botao--fantasma", { href: U.url("campanhas/"), texto: "Todas as campanhas" }),
        ],
      }),
      /* A descrição mora na Visão geral (entrega em desenvolvimento):
         repetida em cima de toda aba, ela empurrava a mesa e o combate
         para baixo — no celular, até a dobra. */
    ];
  }

  function pintarTopo() {
    var caixa = U.$("#campanha-topo");
    if (caixa) U.trocar(caixa, topo());
  }

  /* As abas que desenham fichas da mesa. As outras não pagam por ela. */
  var PRECISAM_DA_MESA = { personagens: true, combate: true, notas: true, hexatombe: true, hacking: true, perigos: true, viagens: true, oblivio: true, cronica: true };

  function desenhar() {
    if (estado.semAcesso) return;
    var alvo = U.$("#painel-campanha");
    var visiveis = abasVisiveis();
    var secao = visiveis.filter(function (a) { return a.chave === estado.aba; })[0] || visiveis[0];
    estado.aba = secao.chave;

    /* A aba que precisa da mesa e ainda não a tem: busca agora e
       redesenha quando chegar. Uma busca por vez. */
    if (PRECISAM_DA_MESA[estado.aba] && estado.personagens === null && !estado.buscandoPersonagens) {
      estado.buscandoPersonagens = true;
      buscarPersonagensEmSegundoPlano().then(function () {
        if (!estado.semAcesso) desenhar();
      });
    }

    /* Os ouvintes são da aba que estava desenhada. */
    estado.ouvintes = {};

    U.trocar(alvo, [
      el("div", { id: "campanha-topo" }, topo()),

      tiraDeAbas(visiveis),

      el("div", { role: "tabpanel", "aria-labelledby": "aba-c-" + secao.chave },
        [global[secao.secao].aba(ctx)]),
    ]);
    mostrarAbaAtiva();
  }

  /* No celular a tira rola de lado e cada redesenho (trocar de aba, a mesa
     que chega em segundo plano) nasce rolada para o começo: a aba aberta
     sumia à direita e nenhuma aparecia marcada. A aberta volta à vista,
     sem rolar a página; as bordas esmaecem do lado em que há mais abas. */
  function mostrarAbaAtiva() {
    var tira = U.$("#campanha-abas");
    var ativa = tira && U.$("#aba-c-" + estado.aba);
    if (!tira) return;
    if (ativa && tira.scrollWidth > tira.clientWidth + 1) {
      var t = tira.getBoundingClientRect(), a = ativa.getBoundingClientRect();
      if (a.left < t.left || a.right > t.right) tira.scrollLeft += (a.left - t.left) - (t.width - a.width) / 2;
    }
    marcarBordas(tira);
    if (!tira.dataset.bordas) {
      tira.dataset.bordas = "1";
      tira.addEventListener("scroll", function () { marcarBordas(tira); }, { passive: true });
    }
  }

  function marcarBordas(tira) {
    var esq = tira.scrollLeft > 2;
    var dir = tira.scrollLeft + tira.clientWidth < tira.scrollWidth - 2;
    var mais = esq && dir ? "ambos" : esq ? "esq" : dir ? "dir" : "";
    if (mais) tira.dataset.mais = mais; else delete tira.dataset.mais;
  }

  function trocarAba(chave) {
    if (chave === estado.aba) return;
    var anterior = ABAS.filter(function (a) { return a.chave === estado.aba; })[0];
    var secaoAnterior = anterior && global[anterior.secao];
    /* A aba que sai sobe o que estiver pendente (as iniciativas do
       combate, por exemplo) antes de sumir da tela. */
    if (secaoAnterior && secaoAnterior.aoSair) secaoAnterior.aoSair(ctx);
    estado.aba = chave;
    desenhar();
    if (estado.sincronia) estado.sincronia.agora();
  }

  function navegar(ev, visiveis) {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    ev.preventDefault();
    var i = visiveis.findIndex(function (a) { return a.chave === estado.aba; });
    var proximo = ev.key === "ArrowRight" ? i + 1 : i - 1;
    if (proximo < 0) proximo = visiveis.length - 1;
    if (proximo >= visiveis.length) proximo = 0;
    trocarAba(visiveis[proximo].chave);
    var botao = U.$("#aba-c-" + estado.aba);
    if (botao) botao.focus();
  }

  function desenharEspectador() {
    var caixaCapa = el("div.campanha-capa-caixa");
    U.trocar(U.$("#painel-campanha"), [
      global.RAMAApp.titulo({
        titulo: estado.campanha.nome,
        trilha: ["Campanha pública", "Você não participa"],
        acoes: [el("a.r-botao.r-botao--fantasma", { href: U.url("campanhas/"), texto: "Todas as campanhas" })],
      }),

      caixaCapa,

      UI.painel("Campanha pública", el("div.pilha", {}, [
        estado.campanha.descricao
          ? el("p", { texto: estado.campanha.descricao })
          : el("p.t-fraco", { texto: "Esta campanha não tem descrição." }),
        el("p.t-mini", {
          texto: "Ser pública quer dizer que ela pode ser encontrada — não que o conteúdo dela seja público. " +
                 "Personagens, rolagens, documentos e combates continuam com o mestre e com quem ele escolher.",
        }),
      ])),
    ]);
    if (ctx) pintarCapa(ctx, caixaCapa);
  }

  /* =================================================================
     ABA: VISÃO GERAL
     -----------------------------------------------------------------
     A capa da campanha, com a identificação, e a mesa. O antigo bloco
     "Panorama" (contagens) saiu: a identificação e os participantes já
     dizem o que ele dizia.
     ================================================================= */

  global.RAMACampanhaVisao = {
    aba: function (ctx) {
      var caixaCapa = el("div.campanha-capa-caixa");
      var caixaDescricao = el("div");
      var caixaMesa = el("div");
      var caixaAvisos = el("div.pilha--curta", { class: "pilha" });

      function pintarTudo() {
        pintarCapa(ctx, caixaCapa);
        /* A descrição inteira, uma vez, aqui (saiu do cabeçalho das abas). */
        U.trocar(caixaDescricao, ctx.campanha.descricao
          ? el("p.campanha-descricao", { texto: ctx.campanha.descricao })
          : null);
        U.trocar(caixaMesa, painelDaMesa(ctx));
        U.trocar(caixaAvisos, avisosDaMesa(ctx));
      }

      pintarTudo();
      ctx.aoAtualizar("campanha", pintarTudo);
      ctx.aoAtualizar("membros", pintarTudo);

      return el("div.pilha--larga", { class: "pilha" }, [caixaCapa, caixaDescricao, caixaMesa, caixaAvisos]);
    },
  };

  function painelDaMesa(ctx) {
    var mestres = ctx.membros.filter(function (m) { return m.papel === "mestre"; });
    var jogadores = ctx.membros.filter(function (m) { return m.papel !== "mestre"; });

    return UI.painel("Mesa", el("div.pilha--curta", { class: "pilha" }, [
      el("p.t-rotulo", { texto: mestres.length > 1 ? "Mestres" : "Mestre" }),
      el("div.membros", {}, mestres.map(cartaoDeMembro)),
      jogadores.length ? el("p.t-rotulo", { texto: "Jogadores" }) : null,
      jogadores.length
        ? el("div.membros", {}, jogadores.map(cartaoDeMembro))
        : el("p.t-mini", { texto: "Nenhum jogador convidado ainda." }),
    ]));
  }

  function avisosDaMesa(ctx) {
    return [
      /* O aviso de rolagens ocultas aparece para TODO MUNDO, de
         propósito: o jogador precisa saber que existem rolagens que ele
         não vê, senão o histórico parece estar quebrado. */
      ctx.campanha.rolagensMestreOcultas
        ? UI.painel("Rolagens do mestre", el("p", {
            texto: "As rolagens do mestre estão OCULTAS nesta campanha. Elas não aparecem no histórico dos jogadores.",
          }))
        : null,
      ctx.campanha.ocultarStatusJogadores
        ? UI.painel("Status dos personagens", el("p", {
            texto: ctx.ehMestre()
              ? "Status escondidos: cada jogador vê os recursos só dos próprios personagens. A chave fica na aba Personagens."
              : "O mestre escondeu os status dos jogadores: você vê os recursos só dos seus personagens.",
          }))
        : null,
      /* As regras de Ordem sobre valores calculados: todo membro precisa
         saber de onde vêm os números da própria ficha. */
      regrasDaMesaVisiveis(ctx),
    ];
  }

  function regrasDaMesaVisiveis(ctx) {
    var ED = global.RAMAOrdemMesaEditor;
    if (!ED || ctx.sistema().id !== "ordem") return null;
    var resumo = ED.resumoDaCampanha(ctx.campanha.regrasOrdem, ctx.ehMestre());
    return resumo ? UI.painel("Regras da mesa", resumo) : null;
  }

  function cartaoDeMembro(m) {
    var avatar = el("span.r-avatar", { "aria-hidden": "true", texto: U.iniciais(m.nome) });
    if (m.avatarVersao && global.RAMAImagens) {
      global.RAMAImagens.aplicar(avatar, { tipo: "avatar", id: m.id, versao: m.avatarVersao });
    }

    return el("div.membro", {}, [
      avatar,
      el("div", {}, [
        el("p.t-forte", { texto: m.nome }),
        el("p.t-mini", { texto: "@" + m.usuario + (m.criador ? " · criador" : "") }),
      ]),
    ]);
  }

  /* =================================================================
     CAPA
     -----------------------------------------------------------------
     Uma faixa 3:1 no topo da Visão geral, com o nome da campanha. A
     imagem já chega recortada nessa proporção, então ela ocupa a faixa
     inteira sem distorcer e sem cortar nada que o mestre não tenha
     visto na prévia.

     Só o mestre vê os botões — e só o mestre passa pelo servidor.
     ================================================================= */

  function pintarCapa(ctx, caixa) {
    var meta = ctx.campanha.capa || { existe: false };
    var mestre = ctx.ehMestre();

    if (!meta.existe) {
      /* Sem capa, uma linha com o convite (o nome já está no título da
         página): a faixa 3:1 vazia empurrava a mesa para a dobra. */
      U.trocar(caixa, mestre
        ? el("figure.campanha-capa.campanha-capa--vazia", {}, [
            el("div.campanha-capa__vazio", {}, [
              el("p.t-mini", { texto: "Esta campanha ainda não tem capa." }),
              el("button.r-botao.r-botao--mini", {
                type: "button", texto: "+ Adicionar capa",
                onclick: function () { escolherCapa(ctx); },
              }),
            ]),
          ])
        : null);
      return;
    }

    var imagem = el("div.campanha-capa__imagem", { "aria-busy": "true" });
    var legenda = el("figcaption.campanha-capa__legenda", {}, [
      el("span.campanha-capa__nome", { texto: ctx.campanha.nome }),
      el("span.campanha-capa__trilha", {
        texto: [ctx.ehMestre() ? "Mestre" : "Jogador", ctx.campanha.visibilidade === "publico" ? "Pública" : "Privada"].join(" · "),
      }),
    ]);

    U.trocar(caixa, el("figure.campanha-capa", {}, [
      imagem,
      legenda,
      mestre
        ? el("div.campanha-capa__acoes", {}, [
            el("button.r-botao.r-botao--mini", {
              type: "button", texto: "Trocar capa",
              onclick: function () { escolherCapa(ctx); },
            }),
            el("button.r-botao.r-botao--mini.r-botao--fantasma", {
              type: "button", texto: "Remover",
              onclick: function (ev) { removerCapa(ctx, ev.currentTarget); },
            }),
          ])
        : null,
    ]));

    function mostrar(dataUrl) {
      imagem.removeAttribute("aria-busy");
      U.trocar(imagem, el("img", {
        src: dataUrl,
        alt: "Capa da campanha " + ctx.campanha.nome,
        width: meta.largura || null,
        height: meta.altura || null,
      }));
    }

    var guardada = ctx.capa();
    if (guardada.imagem && guardada.atualizadoEm === meta.atualizadoEm) { mostrar(guardada.imagem); return; }

    U.trocar(imagem, UI.carregando("Carregando capa", { forma: "imagem", legado: function () { return el("span.campanha-capa__carregando", { texto: "Carregando capa…" }); } }));
    ctx.carregarCapa().then(function (r) {
      if (!document.body.contains(imagem)) return;
      if (r && r.ok && r.imagem) { mostrar(r.imagem); return; }
      if (r && r.carregando) return;
      imagem.removeAttribute("aria-busy");
      U.trocar(imagem, el("div.campanha-capa__falha", {}, [
        el("span.t-mini", { texto: "Não foi possível carregar a capa." }),
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: "Tentar de novo",
          onclick: function () { pintarCapa(ctx, caixa); },
        }),
      ]));
    });
  }

  /* A capa passa pelo editor compartilhado (v2.27), no destino "capa":
     faixa 3:1, gravada com até 1500 × 500, e o GIF animado salvo como
     veio (até 4096 px) — ou convertido para estático, se o mestre pedir.
     O envio acontece com o editor aberto, em "Usar imagem". */
  async function escolherCapa(ctx) {
    var r = await global.RAMAEditorImagem.escolher("capa", {
      contexto: "envio da capa",
      aoUsar: async function (img) {
        var resposta = await global.RAMAApi.salvarCapaCampanha(ctx.campanhaId, img.imagem, img.largura, img.altura);
        if (resposta.ok) ctx.definirCapa(resposta.dados, img.imagem);
        return resposta;
      },
    });
    if (!r.ok) return;
    UI.avisoOk(r.gif ? "Capa animada salva." : "Capa salva.");
  }

  async function removerCapa(ctx, botao) {
    var certeza = await UI.confirmar({
      titulo: "Remover a capa?",
      texto: "A imagem sai da campanha para todos.",
      detalhe: "Dá para adicionar outra depois.",
      rotuloConfirmar: "Remover", perigo: true,
    });
    if (!certeza) return;

    var r = await UI.ocupar(botao, function () {
      return global.RAMAApi.salvarCapaCampanha(ctx.campanhaId, "");
    }, { rotulo: "Removendo…" });

    if (!r || r.ignorado) return;
    if (!r.ok) { UI.avisoDeFalha(r, "remoção da capa", { tentarDeNovo: function () { removerCapa(ctx, botao); } }); return; }
    ctx.definirCapa({ existe: false }, "");
    UI.avisoOk("Capa removida.");
  }

  /* =================================================================
     ABA: CONFIGURAÇÕES (só mestre)
     ================================================================= */

  global.RAMACampanhaConfig = {
    aba: function (ctx) {
      var nome = UI.campo({ rotulo: "Nome", valor: ctx.campanha.nome, limite: 120 });
      var descricao = UI.campo({
        rotulo: "Descrição", tipo: "area", valor: ctx.campanha.descricao, linhas: 3, limite: 4000,
      });

      var visibilidade = ctx.campanha.visibilidade;
      var ocultas = !!ctx.campanha.rolagensMestreOcultas;

      var seletorVis = el("div.filtros__grupo", { role: "group", "aria-label": "Visibilidade" },
        [{ v: "privado", r: "Privada" }, { v: "publico", r: "Pública" }].map(function (op) {
          return el("button.filtro", {
            type: "button",
            "aria-pressed": String(visibilidade === op.v),
            texto: op.r,
            onclick: function (ev) {
              visibilidade = op.v;
              U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
                b.setAttribute("aria-pressed", String(b === ev.target));
              });
            },
          });
        })
      );

      var seletorRolagens = el("div.filtros__grupo", { role: "group", "aria-label": "Rolagens do mestre" },
        [{ v: false, r: "Visíveis" }, { v: true, r: "Ocultas" }].map(function (op) {
          return el("button.filtro", {
            type: "button",
            "aria-pressed": String(ocultas === op.v),
            texto: op.r,
            onclick: function (ev) {
              ocultas = op.v;
              U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
                b.setAttribute("aria-pressed", String(b === ev.target));
              });
            },
          });
        })
      );

      /* Mudança feita em outro lugar enquanto este formulário está
         aberto: avisa em vez de apagar o que a pessoa digitou. */
      var avisoExterno = el("p.t-mini.t-aviso", { hidden: true, role: "status" });
      /* O que este formulário mostrou: ligar uma mecânica (aqui mesmo ou em
         outra janela) também marca a campanha, e isso não é motivo de aviso. */
      var vistos = camposDoFormulario(ctx.campanha);
      ctx.aoAtualizar("campanha", function () {
        if (camposDoFormulario(ctx.campanha) === vistos) return;
        avisoExterno.hidden = false;
        avisoExterno.textContent = "A campanha foi alterada em outro lugar. Ao salvar, o que está neste formulário substitui nome, descrição e visibilidade.";
      });

      /* Ordem (entrega em desenvolvimento): os dados de sempre primeiro
         (campanha, participantes); depois o que define a mesa (sistema,
         suplementos, mecânicas, regras); a zona de risco por último. Cada
         bloco diz o que o botão dele grava — ou que vale na hora. */
      return el("div.pilha--larga", { class: "pilha" }, [
        UI.painel("Campanha", el("div.pilha", {}, [
          nome,
          descricao,
          el("div.r-campo", {}, [
            el("span.r-rotulo", { texto: "Visibilidade" }),
            seletorVis,
            el("p.r-ajuda", {
              texto: "Pública: qualquer agente autenticado encontra a campanha. Isso não abre o conteúdo — documentos, rolagens e combates continuam restritos a quem você escolher.",
            }),
          ]),
          el("div.r-campo", {}, [
            el("span.r-rotulo", { texto: "Rolagens do mestre" }),
            seletorRolagens,
            el("p.r-ajuda", {
              texto: "Ocultas: as suas rolagens não chegam ao navegador dos jogadores — não é só esconder na tela. Elas continuam no seu histórico.",
            }),
          ]),
          avisoExterno,
          el("div.config-salvar", {}, [
            el("button.r-botao.r-botao--principal", {
              type: "button", texto: "Salvar campanha",
              onclick: function (ev) { salvarConfig(ctx, ev.currentTarget, nome, descricao, visibilidade, ocultas); },
            }),
            el("p.t-mini", { texto: "Grava nome, descrição, visibilidade e rolagens do mestre — só este bloco." }),
          ]),
        ])),

        UI.painel("Participantes", participantes(ctx)),

        UI.painel("Sistema da campanha", sistemaDaCampanha(ctx)),

        painelDeSuplementos(ctx),

        UI.painel("Mecânicas opcionais", mecanicasOpcionais(ctx)),

        painelDeRegrasDaMesa(ctx),

        UI.painel("Zona de risco", el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini", { texto: "Excluir a campanha remove participantes, rolagens, documentos, notas, combates e a capa. As fichas dos jogadores continuam intactas, apenas sem campanha." }),
          el("button.r-botao.r-botao--perigo", {
            type: "button", texto: "Excluir campanha",
            onclick: function (ev) { excluirCampanha(ctx, ev.currentTarget); },
          }),
        ])),
      ]);
    },
  };

  /* =================================================================
     SUPLEMENTOS DA CAMPANHA (v6.1)
     -----------------------------------------------------------------
     O que a mesa permite nas escolhas feitas nela, guardado POR
     SISTEMA: trocar o sistema da campanha não apaga a escolha do outro.
     Não regrava ficha nenhuma (cada ficha tem a sua seleção); o que vale
     numa ficha da campanha é a interseção. Ligar um suplemento não liga
     mecânica nenhuma; desligar impede iniciar e operar as dele.
     ================================================================= */

  function painelDeSuplementos(ctx) {
    var SUP = global.RAMASuplementos;
    var sistema = ctx.sistema().sistema;
    if (!SUP || !SUP.temSuplementos(sistema.id)) return null;
    var atual = SUP.daCampanha(ctx.campanha.suplementos, sistema.id);
    return UI.painel("Suplementos", el("div.pilha", {}, [
      el("p.t-mini", { texto: "Os suplementos que valem nas escolhas feitas nesta campanha — origens, poderes, rituais, itens, criaturas, usos de perícia e as ferramentas da mesa. Cada ficha continua com a própria seleção: na campanha, vale o que as duas permitem. O que já está em uso continua valendo." + (atual === null ? " Hoje: todos permitidos (o padrão)." : "") }),
      SUP.linhaDeResumo(sistema.id, atual, function () {
        SUP.abrir({
          sistema: sistema.id, titulo: "Suplementos da campanha",
          /* A de agora: pode ter chegado outra desde que a aba foi desenhada. */
          selecao: SUP.daCampanha(ctx.campanha.suplementos, sistema.id),
          aoSalvar: function (ids) { return salvarSuplementos(ctx, sistema.id, ids); },
        });
      }),
    ]));
  }

  /* Devolve false quando não gravou: a janela fica aberta, com o rascunho.
     No conflito ela fecha, para a pessoa conferir o que mudou. */
  async function salvarSuplementos(ctx, sistema, ids) {
    var r = await global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { suplementos: { sistema: sistema, ids: ids } });
    if (!r || !r.ok) {
      if (r && r.erro === "conflito") { UI.avisoAtencao("A campanha foi alterada em outro lugar. Recarregando para você conferir."); await ctx.recarregar(); return true; }
      UI.avisoDeFalha(r, "gravação dos suplementos");
      return false;
    }
    UI.avisoOk("Suplementos da campanha atualizados. As fichas continuam com as próprias escolhas.");
    await ctx.recarregar();
    return true;
  }

  /* =================================================================
     REGRAS DA MESA (Ordem I)
     -----------------------------------------------------------------
     Operações sobre os valores que as regras calculam, para todas as
     fichas de Ordem da campanha. O editor é js/ordem/telas/mesa-editor.js;
     só o mestre chega a esta aba, e o servidor confere de novo
     (salvar_campanha → exigirMestre) e escreve o histórico.
     ================================================================= */

  function painelDeRegrasDaMesa(ctx) {
    var ED = global.RAMAOrdemMesaEditor;
    if (!ED || ctx.sistema().id !== "ordem") return null;
    return UI.painel("Regras da mesa", ED.painelDaCampanha({
      campanha: Object.assign({ id: ctx.campanhaId }, ctx.campanha),
      personagens: function () { return ctx.personagens; },
      carregarPersonagens: function () { return ctx.atualizarPersonagens(); },
      salvar: function (operacoes) {
        return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { regrasOrdem: { operacoes: operacoes } }).then(async function (r) {
          if (r && !r.ok && r.erro === "conflito") {
            UI.avisoAtencao("A campanha foi alterada em outro lugar. Recarregando para você conferir antes de salvar.");
            await ctx.recarregar();
            return { ok: false, ignorado: true };
          }
          return r;
        });
      },
      aoSalvar: function (r) {
        ctx.definirCampanha({ regrasOrdem: r.dados && r.dados.regrasOrdem }, r.rev);
      },
    }), { classe: "mesa-regras-campanha" });
  }

  function camposDoFormulario(c) {
    return JSON.stringify([c.nome, c.descricao, c.visibilidade, !!c.rolagensMestreOcultas]);
  }

  /* =================================================================
     MECÂNICAS OPCIONAIS (v2.47)
     -----------------------------------------------------------------
     As mecânicas de suplemento que uma campanha pode usar. Cada uma
     guarda o próprio estado (CAMPANHA_HEXATOMBE, CAMPANHA_HACKING), e o
     "ativo" dele decide se a aba existe — para o mestre também, e a
     campanha que não usa não carrega abas à toa. Desligar não apaga
     nada: ligar de novo volta ao que estava. Quem liga e desliga é o
     módulo de cada aba (`definirAtivo`), pelo mesmo caminho de gravação
     dela; o servidor confere que é o mestre.

     Nas fichas, nada muda: cada ficha continua escolhendo se liga a
     regra dela (Participação no Hexatombe, por exemplo).
     ================================================================= */

  /* As mecânicas opcionais são do SISTEMA da campanha (v4.0), declaradas
     no registro (js/sistemas.js): numa campanha de Ordem, as dos
     Arquivos Secretos; num sistema sem nenhuma, o painel diz isso. O
     módulo da aba de cada uma é RAMACampanha + o nome da chave. */
  function moduloDaMecanica(chave) {
    return "RAMACampanha" + chave.charAt(0).toUpperCase() + chave.slice(1);
  }

  function mecanicasOpcionais(ctx) {
    var marcas = {};
    var sistema = ctx.sistema().sistema;
    var linhas = global.RAMASistemas.mecanicas(sistema.id).map(function (m) {
      return Object.assign({ modulo: moduloDaMecanica(m.chave) }, m);
    }).filter(function (m) {
      return global[m.modulo] && global[m.modulo].definirAtivo;
    }).map(function (m) {
      /* Suplemento desligado na campanha: não se liga (desligar continua
         permitido — e o que estava registrado fica guardado). */
      var SUP = global.RAMASuplementos;
      var dono = SUP ? SUP.daFerramenta(sistema.id, m.chave) : null;
      var travada = !!dono && !SUP.ferramentaLiberada(sistema.id, m.chave, SUP.daCampanha(ctx.campanha.suplementos, sistema.id));
      var entrada = el("input", {
        type: "checkbox",
        checked: !!ctx.campanha[m.chave],
        disabled: travada && !ctx.campanha[m.chave],
        onchange: function () { alternarMecanica(ctx, m, entrada); },
      });
      marcas[m.chave] = entrada;
      return el("div.pilha--curta", { class: "pilha" }, [
        travada ? el("p.t-mini.t-aviso", { texto: dono.nome + " está desligado nesta campanha: " + (ctx.campanha[m.chave] ? "dá para consultar e desligar, mas não operar." : "ligue o suplemento acima para usar esta mecânica.") }) : null,
        el("label.r-marca", {}, [
          entrada,
          el("span", {}, [
            el("span.t-forte", { texto: m.nome }),
            el("span.t-mini", { texto: " · " + m.fonte }),
          ]),
        ]),
        el("p.r-ajuda", { texto: m.texto }),
      ]);
    });

    /* Ligada ou desligada em outra janela: a marca acompanha. */
    ctx.aoAtualizar("campanha", function () {
      Object.keys(marcas).forEach(function (k) {
        if (!marcas[k].disabled) marcas[k].checked = !!ctx.campanha[k];
      });
    });

    if (!linhas.length) {
      return el("p.t-mini", { texto: sistema.nome + " não tem mecânicas opcionais de campanha nesta versão. As ferramentas do sistema já estão nas abas da campanha." });
    }
    return el("div.pilha", {}, [
      el("p.t-mini", { texto: "Regras de suplemento de " + sistema.nome + " que esta campanha usa. Cada caixa vale na hora, sem botão de salvar. Desligada, a aba da mecânica some para todos — nada é apagado, e ligar de novo volta ao que estava." }),
    ].concat(linhas, [limiteDeDadosDaMesa(ctx, sistema)]));
  }

  /* Limite de Dados nas ameaças (Arquivos Secretos 11, p. 103–104 —
     conteúdo da comunidade, de Luna Moth, não oficial e não canônico).
     Vale para as criaturas do combate desta campanha; as fichas têm a
     própria regra opcional. Só com o AS11 permitido para ligar. */
  function limiteDeDadosDaMesa(ctx, sistema) {
    if (sistema.id !== "ordem") return null;
    var SUP = global.RAMASuplementos;
    var permitido = !SUP || SUP.ligado(SUP.daCampanha(ctx.campanha.suplementos, "ordem"), "ordem.as11");
    var ligado = !!ctx.campanha.limiteDeDados;
    var entrada = el("input", { type: "checkbox", checked: ligado, disabled: !permitido && !ligado, onchange: function () {
      var quer = entrada.checked;
      entrada.disabled = true;
      global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { limiteDeDados: quer }).then(function (r) {
        entrada.disabled = false;
        if (!r || !r.ok) { entrada.checked = !quer; UI.avisoDeFalha(r, "Limite de Dados"); return; }
        UI.avisoOk(quer ? "Limite de Dados ligado nas ameaças desta campanha." : "Limite de Dados desligado nas ameaças desta campanha.");
        ctx.recarregar();
      });
    } });
    return el("div.pilha--curta", { class: "pilha" }, [
      !permitido ? el("p.t-mini.t-aviso", { texto: "O Arquivos Secretos 11 está desligado nesta campanha: " + (ligado ? "dá para desligar." : "ligue o suplemento acima para usar esta regra.") }) : null,
      el("label.r-marca", {}, [entrada, el("span", {}, [el("span.t-forte", { texto: "Limite de Dados nas ameaças" }), el("span.t-mini", { texto: " · Arquivos Secretos 11, p. 103–104 · regra da comunidade (Luna Moth), não oficial" })])]),
      el("p.r-ajuda", { texto: "As criaturas do combate rolam no máximo 5d20 (ou −5d20) nos testes; a que tem Enigma de Medo ainda não resolvido rola o atributo inteiro (Fonte do Medo). O atributo da ficha da ameaça não muda. Nas fichas dos agentes, a regra é ligada em cada ficha (aba Regras)." }),
    ]);
  }

  /* =================================================================
     O SISTEMA DA CAMPANHA (v4.0)
     -----------------------------------------------------------------
     Escolhido na criação; trocado aqui, pelo mestre. A troca não
     converte ficha nenhuma, não desvincula ninguém e não apaga nada:
     as ferramentas e mecânicas do sistema anterior ficam SUSPENSAS
     (o servidor as recusa, com o estado guardado) e voltam como
     estavam se a campanha voltar a ele. Antes de confirmar, a tela
     diz o que sai, o que entra, o que volta e o que acontece com as
     fichas vinculadas.
     ================================================================= */

  function sistemaDaCampanha(ctx) {
    var S = global.RAMASistemas;
    var atual = ctx.sistema();
    var capa = global.RAMACapaSistema ? global.RAMACapaSistema.elemento(atual.sistema, { tamanho: "m" }) : null;
    var outros = S.lista().filter(function (s) { return s.id !== atual.id; });

    var cabeca = el("div.sistema-atual", {}, [
      capa,
      el("div.sistema-atual__textos", {}, [
        el("span.sistema-atual__nome", { texto: atual.sistema.nome }),
        el("span.t-mini", { texto: atual.sistema.campanha.descricao || "" }),
        atual.herdado
          ? el("span.t-mini", { texto: "Esta campanha é anterior à escolha de sistema: ela continua como sempre funcionou. Salvar as configurações grava o sistema." })
          : null,
      ]),
    ]);

    var escolhido = "";
    var trocar = el("button.r-botao", {
      type: "button", texto: "Trocar de sistema…", disabled: true,
      onclick: function (ev) { confirmarTroca(ctx, S.de(escolhido), ev.currentTarget); },
    });
    var opcoes = outros.map(function (s) {
      return el("label.escolha-sistema__opcao", { dataset: { sistema: s.id } }, [
        el("input.escolha-sistema__radio", {
          type: "radio", name: "trocar-sistema", value: s.id,
          onchange: function () { escolhido = s.id; trocar.disabled = false; },
        }),
        global.RAMACapaSistema ? global.RAMACapaSistema.elemento(s, { tamanho: "p" }) : null,
        el("span.escolha-sistema__textos", {}, [
          el("span.escolha-sistema__nome", { texto: s.nome }),
          el("span.escolha-sistema__resumo", { texto: s.campanha.descricao || "" }),
        ]),
      ]);
    });

    /* O sistema de agora fica à vista; a troca — rara e com
       consequências — fica recolhida, com a garantia no resumo. */
    return el("div.pilha", {}, [
      cabeca,
      el("details.config-trocar-sistema", {}, [
        el("summary", { texto: "Trocar o sistema da campanha" }),
        el("div.pilha", {}, [
          el("p.r-ajuda", { texto: "Nada é apagado nem convertido: o que é do sistema de agora fica guardado e volta se a campanha voltar a ele. Antes de trocar, você vê o que muda." }),
          el("fieldset.r-campo.escolha-sistema", {}, [
            el("legend.r-rotulo", { texto: "Trocar para" }),
            el("div.escolha-sistema__opcoes", {}, opcoes),
          ]),
          trocar,
        ]),
      ]),
    ]);
  }

  /* O que muda, em frases curtas, para quem vai decidir. */
  function impactosDaTroca(campanha, atual, novo, personagens) {
    var S = global.RAMASistemas;
    var nome = S.nomeDaFerramenta;
    var itens = [];

    var ligadas = atual.campanha.mecanicas.filter(function (m) { return campanha[m.chave]; }).map(function (m) { return m.chave; });
    var saem = atual.campanha.ferramentas.concat(ligadas).filter(function (k) { return !S.temFerramenta(novo.id, k); });
    if (saem.length) {
      itens.push("Ficam suspensas: " + saem.map(nome).join(", ") + ". As abas somem para todos, e o que estava gravado fica guardado — volta como estava se a campanha voltar a " + atual.nome + ".");
    }
    var entram = novo.campanha.ferramentas.filter(function (k) { return !S.temFerramenta(atual.id, k); });
    if (entram.length) itens.push("Passam a valer: " + entram.map(nome).join(", ") + ".");
    var voltam = (campanha.guardadas || []).filter(function (k) { return S.donoDaFerramenta(k) === novo.id; });
    if (voltam.length) itens.push("Voltam como estavam, guardadas de quando a campanha era de " + novo.nome + ": " + voltam.map(nome).join(", ") + ".");
    var opcionais = novo.campanha.mecanicas.filter(function (m) { return voltam.indexOf(m.chave) < 0; });
    if (opcionais.length) itens.push("Mecânicas opcionais de " + novo.nome + " ficam desligadas até você ligar: " + opcionais.map(function (m) { return m.nome; }).join(", ") + ".");
    if (atual.campanha.mestre !== novo.campanha.mestre) itens.push("Quem conduz a mesa passa a ser chamado de " + novo.campanha.mestre + ".");

    if (Array.isArray(personagens)) {
      var deOutro = personagens.filter(function (p) { return p.tipoFicha && S.de(p.tipoFicha).id !== novo.id; });
      if (deOutro.length) {
        var porSistema = {};
        deOutro.forEach(function (p) { var n = S.de(p.tipoFicha).nome; porSistema[n] = (porSistema[n] || 0) + 1; });
        var uma = deOutro.length === 1;
        itens.push(deOutro.length + (uma ? " ficha vinculada não é" : " fichas vinculadas não são") + " de " + novo.nome + " (" +
          Object.keys(porSistema).map(function (n) { return porSistema[n] + " de " + n; }).join(", ") + "): " +
          (uma ? "continua vinculada e exatamente como está" : "continuam vinculadas e exatamente como estão") +
          " — nenhuma ficha é convertida —, mas sem as ferramentas de mesa do sistema " + (uma ? "dela." : "delas."));
      } else {
        itens.push("As fichas vinculadas não mudam: nenhuma é convertida nem desvinculada.");
      }
    } else {
      itens.push("As fichas vinculadas não mudam: nenhuma é convertida nem desvinculada.");
    }
    return itens;
  }

  async function confirmarTroca(ctx, novo, botao) {
    var atual = ctx.sistema().sistema;
    botao.disabled = true;
    var rp = await ctx.buscarPersonagens({ segundoPlano: true });
    botao.disabled = false;
    var itens = impactosDaTroca(ctx.campanha, atual, novo, rp && rp.ok ? rp.dados : null);

    var certeza = await new Promise(function (resolver) {
      var decidido = false;
      UI.modal({
        titulo: "Trocar " + atual.nome + " por " + novo.nome + "?",
        conteudo: [
          el("p", { texto: "O que muda nesta campanha:" }),
          el("ul.impacto-troca", {}, itens.map(function (t) { return el("li", { texto: t }); })),
          el("p.t-mini", { texto: "Dá para voltar depois: trocar de novo para " + atual.nome + " devolve o que ficou guardado." }),
        ],
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma", aoClicar: function (fechar) { decidido = true; fechar(); resolver(false); } },
          { rotulo: "Trocar para " + novo.nome, classe: "r-botao--principal", aoClicar: function (fechar) { decidido = true; fechar(); resolver(true); } },
        ],
        aoFechar: function () { if (!decidido) resolver(false); },
      });
    });
    if (!certeza) return;

    var r = await UI.ocupar(botao, function () {
      return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { sistema: novo.id });
    }, { rotulo: "Trocando…" });
    if (!r || r.ignorado) return;
    if (!r.ok) {
      if (r.erro === "conflito") {
        UI.avisoAtencao("A campanha foi alterada em outro lugar desde que esta tela abriu. Recarregando para você conferir antes de trocar.");
        await ctx.recarregar();
        return;
      }
      UI.avisoDeFalha(r, "troca de sistema", { tentarDeNovo: function () { confirmarTroca(ctx, novo, botao); } });
      return;
    }
    /* Um servidor anterior à v4.0 aceita o pedido sem conhecer o campo:
       a resposta não traz o sistema, e nada mudou de verdade. */
    if (!r.dados || r.dados.sistema !== novo.id) {
      UI.avisoErro("O servidor desta instalação ainda não sabe trocar o sistema da campanha. Nada mudou: o backend precisa ser atualizado para a v4.0.");
      return;
    }
    UI.avisoOk("A campanha agora usa " + novo.nome + ".");
    await ctx.recarregar();
  }

  async function alternarMecanica(ctx, m, entrada) {
    var ligar = entrada.checked;
    if (!ligar) {
      var certeza = await UI.confirmar({
        titulo: "Desligar " + m.nome + "?",
        texto: "A aba " + m.nome + " some desta campanha para todos.",
        detalhe: "Nada é apagado: ao ligar de novo, tudo volta como estava.",
        rotuloConfirmar: "Desligar",
      });
      if (!certeza) { entrada.checked = true; return; }
    }

    entrada.disabled = true;
    var r;
    try {
      r = await global[m.modulo].definirAtivo(ctx.campanhaId, ligar);
    } finally {
      entrada.disabled = false;
    }
    if (!r || !r.ok) {
      entrada.checked = !ligar;
      UI.avisoDeFalha(r, (ligar ? "ligar " : "desligar ") + m.nome, {
        tentarDeNovo: function () { entrada.checked = ligar; alternarMecanica(ctx, m, entrada); },
      });
      return;
    }
    ctx.definirMecanica(m.chave, ligar);
    UI.avisoOk(m.nome + (ligar ? " ligado nesta campanha." : " desligado nesta campanha."));
  }

  async function salvarConfig(ctx, botao, nome, descricao, visibilidade, ocultas) {
    var r = await UI.ocupar(botao, function () {
      return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, {
        nome: nome.entrada.value.trim(),
        descricao: descricao.entrada.value,
        visibilidade: visibilidade,
        rolagensMestreOcultas: ocultas,
      });
    }, { rotulo: "Salvando…" });

    if (!r || r.ignorado) return;
    if (!r.ok) {
      if (r.erro === "conflito") {
        UI.avisoAtencao("A campanha foi alterada em outro lugar desde que esta tela abriu. Recarregando para você conferir antes de salvar.");
        await ctx.recarregar();
        return;
      }
      UI.avisoDeFalha(r, "gravação da campanha", { tentarDeNovo: function () { salvarConfig(ctx, botao, nome, descricao, visibilidade, ocultas); } });
      return;
    }
    UI.avisoOk("Campanha atualizada.");
    await ctx.recarregar();
  }

  function participantes(ctx) {
    var caixa = el("div.pilha--curta", { class: "pilha", "aria-busy": "true" }, [
      UI.carregando("Carregando agentes", { forma: "lista", plana: true, linhas: 1, tamanho: "curto" }),
    ]);

    function carregar() {
      caixa.setAttribute("aria-busy", "true");
      U.trocar(caixa, UI.carregando("Carregando agentes", { forma: "lista", plana: true, linhas: 1, tamanho: "curto" }));
      global.RAMAApi.listarUsuarios().then(montar);
    }

    function montar(r) {
      caixa.removeAttribute("aria-busy");
      if (!r.ok) { U.trocar(caixa, UI.erroDeTela(r, carregar)); return; }

      var escolhidos = {};
      ctx.membros.forEach(function (m) { if (!m.criador) escolhidos[m.id] = m.papel; });

      var eu = global.RAMAAuth.agente();

      var linhas = r.dados
        .filter(function (u) { return u.id !== (eu && eu.id); })
        .map(function (u) {
          return el("label.r-marca", {}, [
            el("input", {
              type: "checkbox",
              checked: !!escolhidos[u.id],
              onchange: function (ev) {
                if (ev.target.checked) escolhidos[u.id] = "jogador";
                else delete escolhidos[u.id];
              },
            }),
            el("span", {}, [
              el("span.t-forte", { texto: u.nome }),
              el("span.t-mini", { texto: " @" + u.usuario }),
            ]),
          ]);
        });

      U.trocar(caixa, [
        el("p.t-mini", { texto: "Quem estiver marcado participa desta campanha e pode vincular personagens a ela." }),
        linhas.length ? el("div.pilha--curta", { class: "pilha" }, linhas)
                      : el("p.t-mini", { texto: "Nenhuma outra conta cadastrada." }),
        el("div.config-salvar", {}, [
          el("button.r-botao", {
            type: "button", texto: "Salvar participantes",
            onclick: function (ev) { salvar(ev.currentTarget); },
          }),
          el("p.t-mini", {
            texto: "Grava só a lista de participantes. Ao tirar alguém da campanha, os personagens dessa pessoa saem da mesa junto.",
          }),
        ]),
      ]);

      async function salvar(botao) {
        var membros = Object.keys(escolhidos).map(function (id) {
          return { userId: id, papel: escolhidos[id] };
        });
        var s = await UI.ocupar(botao, function () {
          return global.RAMAApi.salvarParticipantes(ctx.campanhaId, membros);
        }, { rotulo: "Salvando…" });
        if (!s || s.ignorado) return;
        if (!s.ok) { UI.avisoDeFalha(s, "gravação dos participantes", { tentarDeNovo: function () { salvar(botao); } }); return; }
        UI.avisoOk("Participantes atualizados.");
        await ctx.recarregar();
      }
    }

    carregar();
    return caixa;
  }

  async function excluirCampanha(ctx, botao) {
    var certeza = await UI.confirmar({
      titulo: "Excluir " + ctx.campanha.nome + "?",
      texto: "Participantes, rolagens, documentos, notas, combates e a capa desta campanha serão removidos.",
      detalhe: "As fichas dos jogadores continuam intactas — elas apenas ficam sem campanha. Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Excluir", perigo: true,
    });
    if (!certeza) return;

    var r = await UI.ocupar(botao, function () {
      return global.RAMAApi.excluirCampanha(ctx.campanhaId);
    }, { rotulo: "Excluindo…" });
    if (!r || r.ignorado) return;
    if (!r.ok) { UI.avisoDeFalha(r, "exclusão"); return; }

    if (estado.sincronia) estado.sincronia.parar();
    location.href = U.url("campanhas/");
  }
})(window);
