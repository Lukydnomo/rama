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
    /* O que foi escrito nas Configurações e ainda não foi salvo, por
       assunto (U.rascunhoDe): fica quando a aba é desenhada de novo. */
    rascunhos: {},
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
    /* Ordem · Arquivos Secretos 11: viagens nas estradas. */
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
    /* Hora de Aventura: a Mesa de Ooo — aventura, sessão e cena,
       combate com iniciativa, áreas, participantes, ações com reações
       e magníficos, pontos de Herói e as notas privadas do mestre. */
    { chave: "mesaHda",     rotulo: "Mesa de Ooo", secao: "RAMACampanhaHda", ferramenta: "mesaHda" },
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
    if (r.ok && jaPassou(r)) r = await global.RAMAApi.lerCampanha(estado.campanhaId);
    if (!r.ok) {
      if (r.excluindo) mostrarExcluindo();
      else U.trocar(alvo, UI.erroDeTela(r, function () { return carregar(); }));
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
    iniciarSincronia(r.dados.marcas, r.dados.papel);
    desenhar();
    resolverPendentes();
  }

  /* Uma leitura que saiu antes de uma gravação desta página e chegou depois
     dela. A próxima já encontra o que foi gravado. */
  function jaPassou(r) {
    if (!estado.campanha) return false;
    return (r.rev !== undefined && r.rev !== null && U.inteiro(r.rev, 0) < estado.rev) ||
           global.RAMAApi.decisoesAnteriores(r.dados.decisoes, estado.campanha.decisoes);
  }

  function aplicarCampanha(r) {
    var eraMestre = estado.mestre;
    estado.campanha = r.dados;
    estado.rev = U.inteiro(r.rev, 0);
    estado.papel = r.dados.papel;
    estado.mestre = !!r.dados.mestre;
    /* Deixou de ser mestre: o que decidiu como mestre não se repete mais. */
    if (eraMestre && !estado.mestre) { estado.rascunhos = {}; global.RAMAApi.superarCampanha(estado.campanhaId); }
    aplicarContexto();
  }

  /* Mistura o que a resposta de uma gravação disse da campanha, sem recarregar.
     Só o que veio, e só se não for mais velho que o que já está aqui. */
  function atualizarCampanha(campos, rev) {
    var abas = assinaturaDasAbas();
    global.RAMAApi.juntarDaCampanha(estado.campanha, campos || {});
    if (rev !== undefined) estado.rev = Math.max(estado.rev, U.inteiro(rev, 0));
    aplicarContexto();
    pintarTopo();
    if (abas === assinaturaDasAbas() || !aoMudarMecanicas()) notificar("campanha");
    if (campos && campos.membros) notificar("membros");
  }

  function aplicarContexto() {
    var c = estado.campanha;
    estado.membros = c.membros || [];
    /* Suplementos (v6.1): na página da campanha vale o que a mesa permite
       (a criatura do combate, a biblioteca, as ferramentas). */
    var SUP = global.RAMASuplementos;
    var sis = c.sistema || "";
    if (SUP) SUP.definirContexto({ sistema: sis, campanha: SUP.daCampanha(c.suplementos, sis) === null ? undefined : SUP.daCampanha(c.suplementos, sis) });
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
      global.RAMAHistorico.configurar({
        campanhaId: estado.campanhaId, personagemId: null,
        oculta: function () { return estado.mestre && !!estado.campanha.rolagensMestreOcultas; },
      });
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

      /* As decisões do mestre: a versão do que está à vista, e o envio. */
      versao: function (assunto) { return global.RAMAApi.versaoDoAssunto(estado.campanha.decisoes, assunto); },
      decidir: decidir,
      textoDoConflito: textoDoConflito,
      ligarMecanica: ligarMecanica,
      /* Sem argumento: recarregar sempre vai ao servidor. Repassar a
         pré-carga aqui devolveria a tela ao estado de quando a página
         abriu, que é o contrário de recarregar. */
      recarregar: function () { return carregar(); },
      redesenhar: desenhar,
      atualizarPersonagens: async function () {
        var rp = await pedirPersonagens();
        estado.falhaPersonagens = rp.ok ? null : rp;
        desenhar();
      },

      /* Busca a lista sem redesenhar a tela: quem chamou decide o que
         atualizar (o painel da mesa atualiza cartão por cartão). */
      buscarPersonagens: pedirPersonagens,

      nomeDoMembro: function (userId) {
        var m = estado.membros.filter(function (x) { return x.id === userId; })[0];
        return m ? m.nome : "";
      },

      /* ---- capa ---- */
      capa: function () { return estado.capa; },
      carregarCapa: carregarCapa,
      /* A imagem que esta página acabou de mandar: não precisa ser baixada. */
      lembrarCapa: function (meta, imagem) {
        estado.capa = { atualizadoEm: meta.existe ? meta.atualizadoEm : "", imagem: imagem || "", carregando: false, erro: null };
      },

      /* ---- sincronização ---- */
      /* A aba aberta diz o que quer saber. Os ouvintes duram até a aba ser
         desenhada de novo. Quem busca a parte devolve a promessa da resposta:
         é por ela que uma falha passageira é buscada de novo. Quem não foi
         buscar porque tem uma ação em andamento devolve RAMASincronia.OCUPADA.
         "personagens": a lista da mesa chegou. "fichas": os números delas
         mudaram, para quem os lê por outro caminho. */
      aoAtualizar: function (parte, fn) {
        if (!estado.ouvintes[parte]) estado.ouvintes[parte] = [];
        estado.ouvintes[parte].push(fn);
      },
      sincronizarAgora: function () { if (estado.sincronia) estado.sincronia.agora(); },
      /* Uma busca da aba que não é de uma parte: se falhar, a aba ouve
         "devidas" numa pergunta seguinte, e tenta de novo. O nome começa com
         "aba:". Ver A BUSCA DE UMA MUDANÇA, em js/sincronia.js. */
      comecarBusca: function (nome) { return comecarBusca(nome); },
      /* O começo do histórico de rolagens. Ver AS ROLAGENS MAIS NOVAS. */
      rolagensDoTopo: rolagensDoTopo,
      recomecarRolagens: recomecarRolagens,
      limpezasDasRolagens: function () { return maisNovas.limpezas; },
      rolagensLimpas: rolagensLimpas,
    };
  }

  /* =================================================================
     UMA DECISÃO DO MESTRE
     -----------------------------------------------------------------
     Manda e cuida do desfecho (DECISÕES DA CAMPANHA, em js/api.js). O botão
     do aviso repete ESTA decisão, com o que foi escolhido nela, e não com o
     que estiver na tela quando ele for tocado.

       versao      a do que a pessoa tinha na frente (sem ela, a de agora)
       mandar(g)   a chamada da API
       feito(r)    está gravada, e a página já mostra
       mudou(r)    outra tela decidiu depois. A página já tem o que vale
                   agora; `textoDoConflito` diz o que houve
     e, quando for o caso:
       campos(r)   o que a resposta diz da campanha (sem isto, `r.dados`);
                   false se não diz nada dela
       gravou()    antes de a página mudar: o que foi mandado já é o de lá
       falhou(r)   a tela volta ao que a campanha diz
       sumiu(r)    a campanha não existe mais para esta conta
       repetir     o `retomar` do envio que esta chamada repete
       repetirPor  como mandar de novo, se não é pelo botão do aviso
       botao, rotulo e regiao, ou campo (uma caixa de marcar); contexto; nome
     ================================================================= */
  function decidir(assunto, o) {
    var Api = global.RAMAApi, versao = o.versao === undefined ? ctx.versao(assunto) : o.versao;

    async function enviar(mandar) {
      if (!o.campo) return responder(await UI.ocupar(o.botao, mandar, { rotulo: o.rotulo, regiao: o.regiao }));
      o.campo.disabled = true;
      try { return await responder(await mandar()); } finally {
        o.campo.disabled = false;
        if (o.campo.mostrar) o.campo.mostrar();   /* a caixa que pode estar travada */
      }
    }
    async function responder(r) {
      if (!r || r.superada || r.ignorado || estado.semAcesso) return r;
      if (r.erro === "nao_encontrado") { (o.sumiu || perderAcesso)(r); return r; }
      if (r.ok && o.gravou) o.gravou(r);
      if (r.ok || r.erro === "conflito") {
        var campos = r.daPagina ? null : o.campos ? o.campos(r) : r.dados;
        if (campos && campos.decisoes) atualizarCampanha(campos, o.campos ? undefined : r.rev);
        /* O servidor de antes das versões não diz tudo. */
        else if (!r.daPagina && campos !== false) await reler();
        if (estado.semAcesso) return r;
        if (r.ok) o.feito(r); else o.mudou(r);
        return r;
      }
      if (o.falhou) o.falhou(r);
      UI.avisoDeFalha(r, o.contexto, {
        daCampanha: true, nome: o.nome,
        repetirPor: o.repetirPor || (r.retomar ? "" : "O que está na tela mudou depois dele: salve de novo para valer o de agora."),
        tentarDeNovo: r.retomar && !o.repetirPor ? function () { return enviar(function () { return Api.repetirDecisao(r.retomar); }); } : null,
      });
      if (r.erro === "sem_permissao") reler();
      return r;
    }

    return enviar(function () {
      if (o.repetir) return Api.repetirDecisao(o.repetir);
      var g = Api.novaDecisao(estado.campanhaId, assunto, versao);
      g.tela = responder;
      return o.mandar(g);
    });
  }

  function textoDoConflito(r, depois) {
    return (r.daPagina ? "A campanha mudou em outra tela, e o pedido que estava sem resposta não vai ser repetido. "
      : "A campanha mudou em outra tela depois do que estava à vista aqui. Nada foi gravado. ") + depois;
  }

  /* As que esperavam “Tentar de novo”, com o que a página acabou de ler. */
  function resolverPendentes() {
    global.RAMAApi.reconhecerDecisoes(estado.campanhaId, estado.campanha.decisoes).forEach(function (x) {
      if (x.de.tela) x.de.tela(x.feita ? { ok: true, repetida: true, daPagina: true } : { ok: false, erro: "conflito", daPagina: true });
    });
  }

  function reler() { return aoMudarNaMesa(["campanha"]); }

  /* O rascunho de um formulário das Configurações, já com o que mudou em
     outra tela. `r.mudaram`: os campos que mudaram lá desta vez. */
  function rascunho(assunto, valores) {
    var r = estado.rascunhos[assunto] = estado.rascunhos[assunto] || U.rascunhoDe(valores);
    r.mudaram = r.acompanhar(valores, global.RAMAApi.decisaoDaqui(estado.campanhaId, assunto, estado.campanha.decisoes));
    r.versao = ctx.versao(assunto);
    return r;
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

  /* Devolve o que os ouvintes devolveram: quem foi buscar a parte devolve a
     resposta da busca. */
  function notificar(parte, dado) {
    return (estado.ouvintes[parte] || []).slice().map(function (fn) {
      try { return fn(dado); } catch (e) { console.error("[R.A.M.A. · campanha] ouvinte de " + parte + " falhou", e); return null; }
    });
  }

  /* =================================================================
     AS ROLAGENS MAIS NOVAS
     -----------------------------------------------------------------
     Uma rolagem nova interessa a dois: ao aviso no canto (as 10 mais novas,
     em qualquer aba) e ao histórico, se a aba Rolagens está aberta (do
     tamanho do que ele mostra). Os dois querem o mesmo começo da lista, e a
     busca maior serve à menor: a mesma MUDANÇA é buscada uma vez só, e cada
     um faz da resposta o que faria da sua.

     DUAS PERGUNTAS DIFERENTES
     `vez`: esta busca serve a quem vai pedir AGORA? Anda a cada coisa que a
     página fica sabendo das rolagens (a marca mudou, a própria entrou): a que
     saiu antes pode não trazer a novidade. Quem já esperava por ela a usa
     mesmo assim. É o que faz a página andar numa conexão mais lenta que as
     rolagens: o que chega é mais novo do que o que está na tela, porque cada
     consumidor busca uma de cada vez.
     `limpezas`: a resposta que chega ainda vale? Só anda quando o histórico
     foi limpo, ou pode ter sido. O que saiu antes não é desenhado nem avisado,
     e outra busca vem depois. A página seguinte, por cursor, não passa por
     aqui, mas obedece à mesma barreira.

     A limpeza feita em outra tela vem na marca `limpeza` (backend/
     Campanhas.gs), junto com `rolagens`: igual à de antes, foi só rolagem.
     Diferente, ou ausente (o cache a perdeu, ou o servidor é o de antes dela),
     pode ter sido limpeza, e vale a barreira.

     A resposta não fica guardada: some quando os dois a usaram.
     ================================================================= */
  var maisNovas = { vez: 0, ultima: null, limpezas: 0 };

  /* `limite`: quantas quem pede precisa. `juntas`: quantas o outro ainda vai
     querer desta vez (0: nenhuma), para a busca já sair do tamanho dos dois.
     `daPessoa`: a que a aba pede ao abrir ou recomeçar, e só ela usa. */
  function rolagensDoTopo(limite, juntas, daPessoa) {
    var u = maisNovas.ultima;
    if (u && u.vez === maisNovas.vez && u.limite >= limite) return u.promessa;
    var esta = { vez: maisNovas.vez, limite: Math.max(limite, juntas || 0) };
    function largar() { if (maisNovas.ultima === esta) maisNovas.ultima = null; }
    maisNovas.ultima = esta;
    /* Dentro de `juntas`, a leitura nunca é a de outra igual que já estava no
       ar: ela seria a de antes. */
    esta.promessa = global.RAMAApi.juntas(function () {
      return global.RAMAApi.listarRolagens(estado.campanhaId, { pulo: 0, limite: esta.limite }, { segundoPlano: !daPessoa });
    });
    /* A que falhou vale para quem já a esperava, e para mais ninguém. */
    esta.promessa.then(function (r) { if (daPessoa || !r || !r.ok) largar(); }, largar);
    return esta.promessa;
  }

  function recomecarRolagens() { maisNovas.vez++; maisNovas.ultima = null; }
  function descartarRolagens() { maisNovas.limpezas++; recomecarRolagens(); }

  /* O servidor confirmou a limpeza pedida nesta página. O que ainda chegar de
     antes disso não vale mais, nem para o aviso; e a aba Rolagens, se está
     aberta (a de agora, não a que pediu), esvazia e recomeça. */
  function rolagensLimpas() {
    if (estado.semAcesso) return;
    descartarRolagens();
    notificar("rolagens:limpas");
  }

  /* Uma mudança (a `vez` já andou): o histórico primeiro, porque a busca dele
     é a maior. */
  function buscarRolagens(paraAba, paraAvisar) {
    var vez = maisNovas.vez, daAba = paraAba ? notificar("rolagens") : [], recebida = paraAvisar ? receberRolagens() : null;
    /* A que já espera a vez atende a mais de uma mudança, e conta uma vez. */
    function acompanhar(nome, busca) {
      if (busca && busca.acompanhada) return;
      if (busca) busca.acompanhada = true;
      acompanharBusca(nome, [busca]);
    }
    if (paraAba) acompanhar("rolagens:aba", daAba[0]);
    if (paraAvisar) acompanhar("rolagens:recebidas", recebida);
    function usada() { if (maisNovas.ultima && maisNovas.ultima.vez <= vez) maisNovas.ultima = null; }
    Promise.all(daAba.concat(recebida)).then(usada, usada);
  }

  /* =================================================================
     ROLAGENS RECEBIDAS (v2.40)
     -----------------------------------------------------------------
     A rolagem de outro jogador aparece no canto desta página, com o
     dado e o fundo do personagem que rolou — em qualquer aba da
     campanha. Vem pela sincronização que já existe: quando a marca das
     rolagens muda, uma busca curta (as 10 mais novas) e só. Com o
     histórico aberto, as 10 primeiras da busca dele.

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

     Uma busca no ar e, no máximo, outra esperando por ela. A de antes de uma
     limpeza é descartada (AS ROLAGENS MAIS NOVAS).
     ================================================================= */

  var recebidas = { desde: "", vistas: {}, buscando: null, deNovo: null };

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

  /* Uma por vez. As que chegam durante uma busca são atendidas juntas, por
     outra, que começa quando ela terminar. */
  function receberRolagens() {
    if (!global.RAMARolagens || !global.RAMARolagens.exibir || estado.papel === "espectador") return null;
    if (!recebidas.buscando) return recebidas.buscando = buscarRecebidas();
    return recebidas.deNovo = recebidas.deNovo || recebidas.buscando.then(function () {
      recebidas.deNovo = null;
      return estado.semAcesso ? null : receberRolagens();
    });
  }

  var PARA_AVISAR = 10;

  async function buscarRecebidas() {
    var r, limpezas = maisNovas.limpezas;
    try {
      r = await rolagensDoTopo(PARA_AVISAR, Math.max.apply(null, [0].concat(notificar("rolagens:esperando"))));
      /* Perdeu o acesso enquanto ela vinha: nada mais desta mesa aparece. */
      if (estado.semAcesso || estado.papel === "espectador") return r;
      /* OCUPADA: se nenhuma outra busca vier depois, a sincronização pede. */
      if (limpezas !== maisNovas.limpezas) return global.RAMASincronia.OCUPADA;
      if (!r || !r.ok || !r.dados) return r;
      avisarDe((r.dados.rolagens || []).slice(0, PARA_AVISAR));
    } catch (e) {
      /* Notificação é cortesia: falhou, o histórico continua certo. */
    } finally {
      recebidas.buscando = null;
    }
    return r;
  }

  function avisarDe(lista) {
    var eu = meuId();
    var novas = lista.filter(function (l) {
      if (!l || !l.id || recebidas.vistas[l.id]) return false;
      recebidas.vistas[l.id] = true;
      if (String(l.criadoEm || "") <= recebidas.desde) return false;
      if (eu && String(l.autorUserId || "") === eu) return false;
      if (global.RAMAHistorico && global.RAMAHistorico.foiDaqui && global.RAMAHistorico.foiDaqui(l.id)) return false;
      return true;
    });
    /* A que saiu das 10 mais novas não volta a elas: das vistas, bastam as
       últimas, por mais que a página fique aberta. */
    var ids = Object.keys(recebidas.vistas);
    if (ids.length > 400) {
      recebidas.vistas = {};
      ids.slice(-200).forEach(function (id) { recebidas.vistas[id] = true; });
    }
    /* Da mais velha para a mais nova: a mais nova fica embaixo, como
       as locais. */
    novas.reverse().slice(-4).forEach(mostrarRecebida);
  }

  function mostrarRecebida(l) {
    var res = l.resultado || {};
    var quem = [nomeDoPersonagem(l.personagemId), l.autor].filter(Boolean);
    global.RAMARolagens.exibir(global.RAMAHistorico.paraExibir(res, l.tipo), {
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

  /* A parte mudou e a busca dela falhou por um motivo que passa: ela volta
     numa pergunta seguinte (A BUSCA DE UMA MUDANÇA, em js/sincronia.js). */
  function acompanharBusca(nome, buscas) { if (estado.sincronia) estado.sincronia.acompanhar(nome, buscas); }
  function comecarBusca(nome) { return estado.sincronia ? estado.sincronia.buscando(nome) : function () {}; }

  /* As mesas dos sistemas: a parte das marcas → o que a aba dela ouve. */
  var MESAS_DOS_SISTEMAS = { hexatombe: "hexatombe", hacking: "hacking", perigos: "perigos", viagens: "viagens", oblivio: "oblivio", vampiro: "cronica",
    goblins: "covil", brutal: "diretora", tormenta20: "mesaT20", ordem2: "mesaOrdem2", hda: "mesaHda" };
  function mesaAberta() { return Object.keys(MESAS_DOS_SISTEMAS).filter(function (p) { return estado.ouvintes[MESAS_DOS_SISTEMAS[p]]; })[0] || ""; }

  /* O que uma mudança manda buscar vai junto, numa requisição só
     (RAMAApi.juntas): a lista da mesa, os combates, os documentos e as
     rolagens. Duas coisas não vão:
       · ler_campanha, que vem antes: é ela que diz se esta conta ainda é da
         mesa e que abas existem, e disso depende o resto;
       · as mesas dos sistemas, que buscam depois da lista, como sempre.
     Em `partes`, além do que mudou, vêm as buscas que falharam antes: a de
     uma parte inteira ("combates", quando a campanha não veio) ou a de quem a
     buscava ("combates:aba"), e então só ele busca. */
  async function aoMudarNaMesa(partes, dados) {
    if (estado.semAcesso) return;
    var tem = function (p) { return partes.indexOf(p) >= 0; };
    /* `limpeza` sozinha: ou o cache a perdeu, ou entregou as duas em momentos
       diferentes. Na dúvida, o histórico é buscado de novo. */
    if (tem("limpeza") && !tem("rolagens")) partes = partes.concat(["rolagens"]);
    /* Já aqui, e não quando a busca sair: a campanha pode ser lida antes. */
    if (tem("rolagens")) {
      if (tem("limpeza") || !(dados && dados.marcas && dados.marcas.limpeza)) descartarRolagens();
      else recomecarRolagens();
    }
    /* O que a aba aberta pediu por conta própria e falhou. Sem ela à vista,
       ninguém precisa. */
    var daAba = partes.filter(function (p) { return /^aba:/.test(p); });
    if (daAba.length) {
      partes = partes.filter(function (p) { return daAba.indexOf(p) < 0; });
      if (!estado.ouvintes.devidas) daAba.forEach(function (p) { comecarBusca(p)("veio"); });
      else notificar("devidas");
      if (!partes.length) return;
    }
    /* A campanha não veio, e o que dependia dela não foi buscado. */
    var inteiras = partes.filter(function (p) { return p !== "campanha" && p !== "papel" && p.indexOf(":") < 0; });
    var ficouParaDepois = function () {
      fim("falhou");
      inteiras.forEach(function (p) { comecarBusca(p)("falhou"); });
    }, fim;

    if (tem("papel") || tem("membros") || tem("campanha")) {
      fim = comecarBusca("campanha");
      var ler = function () { return global.RAMAApi.lerCampanha(estado.campanhaId, { segundoPlano: true }); };
      var r = await global.RAMAApi.juntas(ler);
      if (r.ok && jaPassou(r)) r = await global.RAMAApi.juntas(ler);
      if (estado.semAcesso) return;
      if (!r.ok) {
        if (r.erro === "nao_encontrado" || r.erro === "sem_permissao") perderAcesso(r);
        else if (global.RAMASincronia.passageira(r.erro)) ficouParaDepois();
        else fim("veio");
        return;
      }
      if (jaPassou(r)) { ficouParaDepois(); return; }
      fim("veio");
      var papelAntes = estado.papel;
      var abasAntes = assinaturaDasAbas();
      /* Excluir de novo, com a campanha já diferente, é outra conversa. */
      if (global.RAMAApi.decisoesAnteriores(estado.campanha.decisoes, r.dados.decisoes)) global.RAMAApi.superarDecisao(estado.campanhaId, "exclusao");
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
        inteiras.forEach(function (p) { comecarBusca(p)("veio"); });
        if (estado.personagens !== null) await buscarPersonagensEmSegundoPlano();
        if (estado.semAcesso) return;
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
      resolverPendentes();
    }

    /* Mesa que ninguém abriu não é buscada pela sincronização: quando
       alguém abrir a aba, ela vem — já atualizada. */
    var primeira = estado.personagens === null, temMesa = !primeira || listasNoAr > 0 || !!estado.falhaPersonagens;
    var mudaram = tem("personagens") || tem("membros"), fichas = mudaram && temMesa, lista = null;
    /* A aba aberta pediu a lista e ela falhou (os rostos da Mesa de Ooo). */
    var queria = tem("personagens:lista") && (temMesa || estado.ouvintes.personagens);
    /* O que mudou vai ser buscado agora, por quem precisa: dali em diante
       quem responde pela falha é cada um deles. */
    inteiras.forEach(function (p) { comecarBusca(p)("veio"); });
    global.RAMAApi.juntas(function () {
      if (fichas || queria) lista = buscarPersonagensEmSegundoPlano();
      /* O combate mostra os números das fichas: vem com elas. */
      if (fichas || tem("combates") || tem("combates:aba")) acompanharBusca("combates:aba", notificar("combates"));
      if (tem("documentos") || tem("documentos:aba")) acompanharBusca("documentos:aba", notificar("documentos"));
      var aba = tem("rolagens") || tem("rolagens:aba"), avisar = tem("rolagens") || tem("rolagens:recebidas");
      if (aba || avisar) buscarRolagens(aba, avisar);
    });
    if (lista) await lista; else if (tem("personagens:lista")) acompanharBusca("personagens:lista");
    if (estado.semAcesso) return;
    if (primeira && estado.personagens !== null && PRECISAM_DA_MESA[estado.aba]) { desenhar(); return; }   /* a aba que a esperava já nasce com ela */
    if (lista || tem("personagens:tela")) acompanharBusca("personagens:tela", notificar("personagens"));

    /* A mesa aberta lê uma vez, tenha mudado ela, as fichas ou as duas; a que
       não está à vista não é lida, e o que faltava dela sai. As que trazem os
       números das fichas na própria leitura (as que ouvem "fichas") não
       dependem da lista de personagens, que pode nem ter sido aberta. */
    var aberta = mesaAberta(), daMesa = aberta && (tem(aberta) || tem(aberta + ":mesa"));
    partes.forEach(function (p) { if (/:mesa$/.test(p) && p !== aberta + ":mesa") acompanharBusca(p); });
    global.RAMAApi.juntas(function () {
      if (daMesa || (aberta && mudaram && estado.ouvintes.fichas)) acompanharBusca(aberta + ":mesa", notificar(daMesa ? MESAS_DOS_SISTEMAS[aberta] : "fichas"));
      if ((fichas && !aberta) || tem("personagens:fichas")) acompanharBusca("personagens:fichas", aberta ? [] : notificar("fichas"));
    });
  }

  /* A lista de personagens não traz revisão: vale a ordem — a resposta
     de uma busca mais antiga que a última aceita não volta a lista. */
  var buscasDePersonagens = { pedidas: 0, aceita: 0 }, listasNoAr = 0;
  async function pedirPersonagens(opcoes) {
    var vez = ++buscasDePersonagens.pedidas, fim = comecarBusca("personagens:lista");
    listasNoAr++;
    var rp;
    try { rp = await global.RAMAApi.listarPersonagensCampanha(estado.campanhaId, opcoes); } finally { listasNoAr--; }
    /* A que uma pessoa pediu diz ela mesma que falhou. */
    fim(rp.ok || (opcoes && opcoes.segundoPlano) ? global.RAMASincronia.desfecho(rp) : "");
    if (vez < buscasDePersonagens.aceita) return estado.personagens ? { ok: true, dados: estado.personagens } : rp;
    if (rp.ok && !estado.semAcesso) {
      buscasDePersonagens.aceita = vez;
      estado.personagens = rp.dados || [];
      estado.falhaPersonagens = null;
    }
    return rp;
  }

  async function buscarPersonagensEmSegundoPlano() {
    var rp = await pedirPersonagens({ segundoPlano: true });
    estado.buscandoPersonagens = false;
    if (rp.ok) return rp;
    if (rp.erro === "nao_encontrado" || rp.erro === "sem_permissao") {
      perderAcesso(rp);
    }
    return rp;
  }

  function perderAcesso(r) {
    if (estado.semAcesso) return;
    estado.semAcesso = true;
    if (estado.sincronia) estado.sincronia.parar();
    /* Nenhum aviso desta campanha continua valendo. */
    global.RAMAApi.superarCampanha(estado.campanhaId);
    if (global.RAMAFila) global.RAMAFila.largarMesas();
    if (global.RAMACampanhaCombate && global.RAMACampanhaCombate.descartarTudo) {
      global.RAMACampanhaCombate.descartarTudo();
    }

    /* O que era desta campanha sai da memória da página. */
    estado.personagens = null;
    estado.membros = [];
    estado.capa = { atualizadoEm: "", imagem: "", carregando: false, erro: null };
    estado.ouvintes = {};
    estado.rascunhos = {};
    regrasDaMesa = null;
    descartarRolagens();

    if (r && r.excluindo) { mostrarExcluindo(); return; }
    U.trocar(U.$("#painel-campanha"), UI.vazio({
      titulo: "Sem acesso a esta campanha",
      texto: "Ela foi excluída, ou você não participa mais dela. O que estava na tela foi retirado.",
      acao: { rotulo: "Ver campanhas", aoClicar: function () { location.href = U.url("campanhas/"); } },
    }));
  }

  /* A dona pediu a exclusão, aqui ou em outro aparelho, e ela já valeu. */
  function mostrarExcluindo() {
    U.trocar(U.$("#painel-campanha"), UI.vazio({
      titulo: "Esta campanha está sendo excluída",
      texto: "Ela já não pode ser usada. A limpeza do que era dela continua em Campanhas, e as fichas dos jogadores ficam.",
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
       redesenha quando chegar. Uma busca por vez. A que falha não é pedida
       de novo daqui: volta com as perguntas da sincronização. */
    if (PRECISAM_DA_MESA[estado.aba] && estado.personagens === null && !estado.buscandoPersonagens && !estado.falhaPersonagens) {
      estado.buscandoPersonagens = true;
      buscarPersonagensEmSegundoPlano().then(function (rp) {
        if (estado.semAcesso) return;
        if (!rp.ok && estado.personagens === null) estado.falhaPersonagens = rp;
        /* A pessoa já pode estar numa mesa que não esperava por ela: não se
           desenha de novo, com o que estiver escrito ali. */
        if (PRECISAM_DA_MESA[estado.aba]) desenhar(); else if (rp.ok) notificar("personagens");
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
    if (estado.personagens === null) estado.falhaPersonagens = null;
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
    var versao = ctx.versao("capa"), ultima = null;
    var r = await global.RAMAEditorImagem.escolher("capa", {
      contexto: "envio da capa",
      /* A mesma imagem, de novo, é o mesmo pedido; outra é outra decisão. */
      aoUsar: async function (img) {
        if (ultima && ultima.imagem === img.imagem && ultima.feito) return { ok: true };
        var repetir = ultima && ultima.imagem === img.imagem ? ultima.retomar : null, meu = ultima = { imagem: img.imagem };
        var resposta = await ctx.decidir("capa", {
          versao: versao, repetir: repetir, contexto: "envio da capa",
          mandar: function (g) { return global.RAMAApi.salvarCapaCampanha(ctx.campanhaId, img.imagem, img.largura, img.altura, g); },
          campos: function (x) {
            var c = camposDaCapa(x);
            if (x.ok && c) ctx.lembrarCapa(c.capa, img.imagem);
            return c;
          },
          repetirPor: "“Usar imagem” manda esta mesma de novo.",
          feito: function () { meu.feito = true; },
          mudou: function (x) {
            versao = ctx.versao("capa");
            UI.recado(textoDoConflito(x, "A capa de agora é a de lá. Para pôr esta no lugar dela, use a imagem de novo."));
          },
        }) || {};
        meu.retomar = resposta.retomar;
        return Object.assign({}, resposta, { avisado: true });
      },
    });
    if (!r.ok) return;
    UI.avisoOk(r.gif ? "Capa animada salva." : "Capa salva.");
  }

  function camposDaCapa(r) {
    var d = r.dados;
    return d ? { capa: d.existe ? { existe: true, atualizadoEm: d.atualizadoEm, largura: d.largura, altura: d.altura } : { existe: false }, decisoes: d.decisoes } : null;
  }

  async function removerCapa(ctx, botao) {
    var versao = ctx.versao("capa");
    var certeza = await UI.confirmar({
      titulo: "Remover a capa?",
      texto: "A imagem sai da campanha para todos.",
      detalhe: "Dá para adicionar outra depois.",
      rotuloConfirmar: "Remover", perigo: true,
    });
    if (!certeza) return;

    ctx.decidir("capa", {
      versao: versao, botao: botao, rotulo: "Removendo…", contexto: "remoção da capa", nome: "Remover a capa",
      mandar: function (g) { return global.RAMAApi.salvarCapaCampanha(ctx.campanhaId, "", undefined, undefined, g); },
      campos: camposDaCapa,
      feito: function () { UI.avisoOk("Capa removida."); },
      mudou: function (r) { UI.avisoAtencao(textoDoConflito(r, ctx.campanha.capa && ctx.campanha.capa.existe ? "A capa de agora continua." : "A campanha está sem capa."), { duracao: 9000 }); },
    });
  }

  /* =================================================================
     ABA: CONFIGURAÇÕES (só mestre)
     ================================================================= */

  var ROTULOS_DA_CONFIG = { nome: "Nome", descricao: "Descrição", visibilidade: "Visibilidade", rolagensMestreOcultas: "Rolagens do mestre" };

  function camposDaConfig(c) {
    return { nome: c.nome || "", descricao: c.descricao || "", visibilidade: c.visibilidade === "publico" ? "publico" : "privado", rolagensMestreOcultas: !!c.rolagensMestreOcultas };
  }
  function valorDaConfig(campo, v) {
    if (campo === "visibilidade") return v === "publico" ? "Pública" : "Privada";
    if (campo === "rolagensMestreOcultas") return v ? "Ocultas" : "Visíveis";
    return v.length > 160 ? v.slice(0, 160) + "…" : v;
  }

  global.RAMACampanhaConfig = {
    aba: function (ctx) {
      /* Ordem (entrega em desenvolvimento): os dados de sempre primeiro
         (campanha, participantes); depois o que define a mesa (sistema,
         suplementos, mecânicas, regras); a zona de risco por último. Cada
         bloco diz o que o botão dele grava — ou que vale na hora — e se
         refaz sozinho quando muda aquilo de que ele depende. */
      return el("div.pilha--larga", { class: "pilha" }, [
        UI.painel("Campanha", dadosDaCampanha(ctx)),

        UI.painel("Participantes", participantes(ctx)),

        bloco(ctx, function () { return [ctx.sistema().id, ctx.sistema().herdado]; },
          function () { return UI.painel("Sistema da campanha", sistemaDaCampanha(ctx)); }),

        bloco(ctx, function () { return [ctx.sistema().id, ctx.campanha.suplementos]; },
          function () { return painelDeSuplementos(ctx); }),

        bloco(ctx, function () { return [ctx.sistema().id, ctx.campanha.suplementos]; },
          function () { return UI.painel("Mecânicas opcionais", mecanicasOpcionais(ctx)); }),

        bloco(ctx, function () { return [ctx.sistema().id]; },
          function () { return painelDeRegrasDaMesa(ctx); }),

        UI.painel("Zona de risco", el("div.pilha--curta", { class: "pilha" }, [
          el("p.t-mini", { texto: "Excluir a campanha remove participantes, rolagens, documentos, notas, combates, a capa e o que as ferramentas de cada sistema guardaram nela. As fichas dos jogadores continuam intactas, apenas sem campanha." }),
          el("button.r-botao.r-botao--perigo", {
            type: "button", texto: "Excluir campanha",
            onclick: function (ev) { excluirCampanha(ctx, ev.currentTarget); },
          }),
        ])),
      ]);
    },
  };

  function bloco(ctx, depende, montar) {
    var caixa = el("div"), antes = null;
    function pintar() {
      var agora = JSON.stringify(depende());
      if (agora === antes) return;
      antes = agora;
      var dentro = montar();
      caixa.hidden = !dentro;
      U.trocar(caixa, dentro);
    }
    pintar();
    ctx.aoAtualizar("campanha", pintar);
    return caixa;
  }

  /* Nome, descrição, visibilidade e rolagens do mestre: um botão só. O que
     muda em outra tela aparece aqui, a não ser no campo em que a pessoa mexeu
     (U.rascunhoDe). */
  function dadosDaCampanha(ctx) {
    var r = rascunho("config", camposDaConfig(ctx.campanha));

    function mexeu(campo, valor) {
      r.meu[campo] = valor;
      /* “Tentar de novo” mandaria o que estava aqui antes. */
      global.RAMAApi.superarDecisao(ctx.campanhaId, "config");
      pintar();
    }
    function texto(campo, opcoes) {
      return UI.campo(Object.assign({ rotulo: ROTULOS_DA_CONFIG[campo], valor: r.meu[campo], aoDigitar: true, aoMudar: function (v) { mexeu(campo, v); } }, opcoes));
    }
    function escolha(campo, opcoes) {
      return el("div.filtros__grupo", { role: "group", "aria-label": ROTULOS_DA_CONFIG[campo] }, opcoes.map(function (v) {
        return el("button.filtro", { type: "button", dataset: { valor: String(v) }, texto: valorDaConfig(campo, v), onclick: function () { mexeu(campo, v); } });
      }));
    }

    var campos = {
      nome: texto("nome", { limite: 120 }),
      descricao: texto("descricao", { tipo: "area", linhas: 3, limite: 4000 }),
      visibilidade: escolha("visibilidade", ["privado", "publico"]),
      rolagensMestreOcultas: escolha("rolagensMestreOcultas", [false, true]),
    };
    var deFora = el("p.t-mini.t-aviso", { hidden: true, role: "status" });
    var conferencia = el("div", { hidden: true });
    var pendente = naoSalvas(function () { r.descartar(); global.RAMAApi.superarDecisao(ctx.campanhaId, "config"); pintar(); });
    var botao = el("button.r-botao.r-botao--principal", { type: "button", texto: "Salvar campanha", onclick: function () { salvar(false); } });

    function pintar() {
      ["nome", "descricao"].forEach(function (k) { if (campos[k].entrada.value !== r.meu[k]) campos[k].entrada.value = r.meu[k]; });
      ["visibilidade", "rolagensMestreOcultas"].forEach(function (k) {
        U.$$(".filtro", campos[k]).forEach(function (b) { b.setAttribute("aria-pressed", String(b.dataset.valor === String(r.meu[k]))); });
      });
      pendente.hidden = !r.mudou();
      var duas = Object.keys(r.conferir);
      conferencia.hidden = !duas.length;
      U.trocar(conferencia, duas.length ? UI.conferir({
        campos: duas.map(function (k) { return { rotulo: ROTULOS_DA_CONFIG[k], la: valorDaConfig(k, r.base[k]), aqui: valorDaConfig(k, r.meu[k]) }; }),
        aoUsarDeLa: function () { duas.forEach(function (k) { r.meu[k] = r.base[k]; delete r.conferir[k]; }); pintar(); botao.focus(); },
        aoSalvarDaqui: function () { salvar(true); },
      }) : null);
    }

    /* `conferida`: a pessoa viu o que mudou lá e quer o que está aqui. */
    function salvar(conferida) {
      if (conferida) r.conferir = {};
      else if (Object.keys(r.conferir).length) { conferencia.querySelector("button").focus(); return; }
      var enviado = r.enviado();
      r.meu.nome = enviado.nome = enviado.nome.trim();
      ctx.decidir("config", {
        versao: r.versao, botao: botao, rotulo: "Salvando…", contexto: "gravação da campanha", nome: "Dados da campanha",
        mandar: function (g) { return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, enviado, g); },
        gravou: function () { r.gravou(enviado); },
        feito: function () { UI.avisoOk("Campanha atualizada."); },
        mudou: function (x) { UI.avisoAtencao(textoDoConflito(x, "Confira o formulário antes de salvar."), { duracao: 9000 }); },
      });
      pintar();
    }

    pintar();
    ctx.aoAtualizar("campanha", function () {
      rascunho("config", camposDaConfig(ctx.campanha));
      if (r.mudaram.length) {
        deFora.hidden = false;
        deFora.textContent = "Mudou em outra tela: " + r.mudaram.map(function (k) { return ROTULOS_DA_CONFIG[k].toLowerCase(); }).join(", ") + ".";
      }
      pintar();
    });

    return el("div.pilha", {}, [
      campos.nome,
      campos.descricao,
      el("div.r-campo", {}, [
        el("span.r-rotulo", { texto: "Visibilidade" }),
        campos.visibilidade,
        el("p.r-ajuda", {
          texto: "Pública: qualquer agente autenticado encontra a campanha. Isso não abre o conteúdo — documentos, rolagens e combates continuam restritos a quem você escolher.",
        }),
      ]),
      el("div.r-campo", {}, [
        el("span.r-rotulo", { texto: "Rolagens do mestre" }),
        campos.rolagensMestreOcultas,
        el("p.r-ajuda", {
          texto: "Ocultas: as suas rolagens não chegam ao navegador dos jogadores — não é só esconder na tela. Elas continuam no seu histórico.",
        }),
      ]),
      deFora,
      conferencia,
      el("div.config-salvar", {}, [
        botao,
        pendente,
        el("p.t-mini", { texto: "Grava nome, descrição, visibilidade e rolagens do mestre — só este bloco." }),
      ]),
    ]);
  }

  function naoSalvas(descartar) {
    return el("span.config-pendente", { hidden: true }, [
      el("span.t-mini.t-aviso", { role: "status", texto: "Alterações não salvas." }),
      el("button.r-botao.r-botao--mini.r-botao--fantasma", { type: "button", texto: "Descartar", onclick: descartar }),
    ]);
  }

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
      SUP.linhaDeResumo(sistema.id, atual, function () { abrirSuplementos(ctx, sistema.id); }),
    ]));
  }

  /* A janela fica aberta, com o que foi marcado nela, enquanto não gravar. */
  function abrirSuplementos(ctx, sistema) {
    var SUP = global.RAMASuplementos;
    /* A de agora: pode ter chegado outra desde que a aba foi desenhada. */
    function escolhidos() { return SUP.daCampanha(ctx.campanha.suplementos, sistema); }
    var versao = ctx.versao("suplementos"), antes = SUP.ativos(sistema, escolhidos()), gravou = false;
    var janela = SUP.abrir({
      sistema: sistema, titulo: "Suplementos da campanha", selecao: escolhidos(),
      /* “Tentar de novo” mandaria o que estava marcado antes. */
      aoMudar: function () { global.RAMAApi.superarDecisao(ctx.campanhaId, "suplementos"); },
      aoSalvar: async function (ids) {
        await ctx.decidir("suplementos", {
          versao: versao, contexto: "gravação dos suplementos", nome: "Suplementos da campanha",
          mandar: function (g) { return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { suplementos: { sistema: sistema, ids: ids } }, g); },
          feito: function () {
            gravou = true;
            janela.fechar();
            UI.avisoOk("Suplementos da campanha atualizados. As fichas continuam com as próprias escolhas.");
          },
          mudou: function (r) {
            versao = ctx.versao("suplementos");
            var agora = SUP.ativos(sistema, escolhidos());
            UI.recado(textoDoConflito(r, diferenca(antes, agora, function (id) { var s = SUP.de(id); return s ? s.nome : id; }) + "O que você marcou continua na janela: salvar de novo põe esta escolha no lugar da de lá."));
            antes = agora;
          },
        });
        return gravou;
      },
    });
  }

  /* "Entrou: X. Saiu: Y. ", do que mudou entre duas listas de ids. */
  function diferenca(antes, agora, nome) {
    function so(a, b) { return a.filter(function (id) { return b.indexOf(id) < 0; }).map(nome).join(", "); }
    var entrou = so(agora, antes), saiu = so(antes, agora);
    return (entrou ? "Entrou: " + entrou + ". " : "") + (saiu ? "Saiu: " + saiu + ". " : "");
  }

  /* =================================================================
     REGRAS DA MESA (Ordem I)
     -----------------------------------------------------------------
     Operações sobre os valores que as regras calculam, para todas as
     fichas de Ordem da campanha. O editor é js/ordem/telas/mesa-editor.js;
     só o mestre chega a esta aba, e o servidor confere de novo
     (salvar_campanha → exigirMestre) e escreve o histórico.
     ================================================================= */

  /* O editor, com o rascunho dele, é o mesmo enquanto a página estiver
     aberta. */
  var regrasDaMesa = null;

  function painelDeRegrasDaMesa(ctx) {
    var ED = global.RAMAOrdemMesaEditor;
    if (!ED || ctx.sistema().id !== "ordem") return null;
    if (!regrasDaMesa) {
      regrasDaMesa = ED.painelDaCampanha({
        campanha: Object.assign({ id: ctx.campanhaId }, ctx.campanha),
        personagens: function () { return ctx.personagens; },
        carregarPersonagens: async function () {
          var r = await ctx.buscarPersonagens();
          if (r && !r.ok) UI.avisoDeFalha(r, "personagens da campanha", { daCampanha: true });
        },
        /* “Tentar de novo” mandaria o que estava no rascunho antes. */
        aoMexer: function () { global.RAMAApi.superarDecisao(ctx.campanhaId, "regras"); },
        salvar: function (operacoes, botao) {
          return ctx.decidir("regras", {
            versao: regrasDaMesa.versao, botao: botao, rotulo: "Salvando…", contexto: "gravação das regras da mesa", nome: "Regras da mesa",
            mandar: function (g) { return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { regrasOrdem: { operacoes: operacoes } }, g); },
            gravou: function () { regrasDaMesa.gravou(operacoes); },
            falhou: function (r) { regrasDaMesa.problemas(r.problemas || []); },
            feito: function () { UI.avisoOk("Regras da mesa salvas. As fichas da campanha calculam com elas na próxima abertura."); },
            mudou: function (r) { UI.avisoAtencao(textoDoConflito(r, "As de lá já estão no rascunho, junto com o que você mudou. Confira e salve de novo."), { duracao: 11000 }); },
          });
        },
      });
    }
    function acompanhar() {
      if (!regrasDaMesa) return;
      regrasDaMesa.acompanhar(ctx.campanha.regrasOrdem, global.RAMAApi.decisaoDaqui(ctx.campanhaId, "regras", ctx.campanha.decisoes));
      regrasDaMesa.versao = ctx.versao("regras");
    }
    acompanhar();
    ctx.aoAtualizar("campanha", acompanhar);
    return UI.painel("Regras da mesa", regrasDaMesa.caixa, { classe: "mesa-regras-campanha" });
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
      var entrada = el("input", { type: "checkbox", onchange: function () { alternarMecanica(ctx, m, entrada); } });
      var trava = travada ? el("p.t-mini.t-aviso") : null;
      entrada.mostrar = function () {
        var ligada = !!ctx.campanha[m.chave];
        entrada.checked = ligada;
        entrada.disabled = travada && !ligada;
        if (trava) trava.textContent = dono.nome + " está desligado nesta campanha: " + (ligada ? "dá para consultar e desligar, mas não operar." : "ligue o suplemento acima para usar esta mecânica.");
      };
      entrada.mostrar();
      marcas[m.chave] = entrada;
      return el("div.pilha--curta", { class: "pilha" }, [
        trava,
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
      Object.keys(marcas).forEach(function (k) { if (!marcas[k].disabled) marcas[k].mostrar(); });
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
    var trava = permitido ? null : el("p.t-mini.t-aviso");
    var entrada = el("input", { type: "checkbox", onchange: function () {
      var quer = entrada.checked;
      ctx.decidir("limite", {
        campo: entrada, contexto: "Limite de Dados", nome: "Limite de Dados",
        mandar: function (g) { return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { limiteDeDados: quer }, g); },
        falhou: mostrar,
        feito: function () { mostrar(); UI.avisoOk(quer ? "Limite de Dados ligado nas ameaças desta campanha." : "Limite de Dados desligado nas ameaças desta campanha."); },
        mudou: function (r) { mostrar(); UI.avisoAtencao(textoDoConflito(r, "O Limite de Dados está " + (entrada.checked ? "ligado." : "desligado.")), { duracao: 9000 }); },
      });
    } });
    function mostrar() {
      var ligado = !!ctx.campanha.limiteDeDados;
      entrada.checked = ligado;
      entrada.disabled = !permitido && !ligado;
      if (trava) trava.textContent = "O Arquivos Secretos 11 está desligado nesta campanha: " + (ligado ? "dá para desligar." : "ligue o suplemento acima para usar esta regra.");
    }
    entrada.mostrar = mostrar;
    mostrar();
    ctx.aoAtualizar("campanha", function () { if (!entrada.disabled) mostrar(); });
    return el("div.pilha--curta", { class: "pilha" }, [
      trava,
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
    var atual = ctx.sistema().sistema, versao = ctx.versao("sistema");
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

    ctx.decidir("sistema", {
      versao: versao, botao: botao, rotulo: "Trocando…", contexto: "troca de sistema", nome: "Trocar para " + novo.nome,
      mandar: function (g) { return global.RAMAApi.salvarCampanha(ctx.campanhaId, ctx.rev, { sistema: novo.id }, g); },
      feito: async function () {
        /* As mecânicas e o que estava guardado do sistema novo só vêm com a
           campanha inteira. */
        await reler();
        /* Um servidor anterior à v4.0 aceita o pedido sem conhecer o campo:
           nada mudou de verdade. */
        if (ctx.sistema().id !== novo.id) UI.avisoErro("O servidor desta instalação ainda não sabe trocar o sistema da campanha. Nada mudou: o backend precisa ser atualizado para a v4.0.");
        else UI.avisoOk("A campanha agora usa " + novo.nome + ".");
      },
      mudou: function (r) { UI.avisoAtencao(textoDoConflito(r, "O sistema dela é " + ctx.sistema().sistema.nome + "."), { duracao: 9000 }); },
    });
  }

  async function alternarMecanica(ctx, m, entrada) {
    var ligar = entrada.checked, versao = ctx.versao(m.chave);
    if (!ligar) {
      var certeza = await UI.confirmar({
        titulo: "Desligar " + m.nome + "?",
        texto: "A aba " + m.nome + " some desta campanha para todos.",
        detalhe: "Nada é apagado: ao ligar de novo, tudo volta como estava.",
        rotuloConfirmar: "Desligar",
      });
      if (!certeza) { entrada.checked = !!ctx.campanha[m.chave]; return; }
    }
    ligarMecanica(m, ligar, entrada, versao);
  }

  /* Também é por aqui que a aba da mecânica a liga e desliga: `m` pode ser só
     a chave, e `entrada`, um botão no lugar da caixa. */
  function ligarMecanica(m, ligar, entrada, versao) {
    var chave = m;
    if (typeof m === "string") m = global.RAMASistemas.mecanicas(sistemaAtual().id).filter(function (x) { return x.chave === chave; })[0];
    var daAba = estado.aba === m.chave;
    function ligada() { return !!ctx.campanha[m.chave]; }
    function mostrar() { if (entrada.type === "checkbox") entrada.checked = ligada(); }
    return decidir(m.chave, {
      versao: versao, campo: entrada, contexto: (ligar ? "ligar " : "desligar ") + m.nome, nome: (ligar ? "Ligar " : "Desligar ") + m.nome,
      mandar: function (g) { return global[moduloDaMecanica(m.chave)].definirAtivo(ctx.campanhaId, ligar, g); },
      campos: function (r) {
        var c = { decisoes: r.decisoes };
        c[m.chave] = r.ok ? ligar : !!(r.dados && r.dados.estado && r.dados.estado.ativo);
        return c;
      },
      falhou: mostrar,
      feito: function () {
        mostrar();
        if (!ligar && daAba) UI.aviso(m.nome + " desligado: a aba saiu da campanha. Nada foi apagado — para ligar de novo, Configurações → Mecânicas opcionais.", { duracao: 9000 });
        else UI.avisoOk(m.nome + (ligar ? " ligado nesta campanha." : " desligado nesta campanha."));
        /* A aba dela, se for a que está aberta, lê a mesa com a revisão nova. */
        notificar(m.chave);
      },
      mudou: function (r) { mostrar(); UI.avisoAtencao(textoDoConflito(r, m.nome + (ligada() ? " está ligado." : " está desligado.")), { duracao: 9000 }); },
    });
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

    function montar(resposta) {
      caixa.removeAttribute("aria-busy");
      if (!resposta.ok) { U.trocar(caixa, UI.erroDeTela(resposta, carregar)); return; }

      var eu = global.RAMAAuth.agente(), marcas = {};
      var usuarios = resposta.dados.filter(function (u) { return u.id !== (eu && eu.id); });
      var r = rascunho("membros", papeis());

      function mexeu() { global.RAMAApi.superarDecisao(ctx.campanhaId, "membros"); pintar(); }

      var linhas = usuarios.map(function (u) {
        marcas[u.id] = el("input", {
          type: "checkbox",
          onchange: function (ev) {
            if (ev.target.checked) r.meu[u.id] = r.base[u.id] || "jogador"; else delete r.meu[u.id];
            mexeu();
          },
        });
        return el("label.r-marca", {}, [
          marcas[u.id],
          el("span", {}, [
            el("span.t-forte", { texto: u.nome }),
            el("span.t-mini", { texto: " @" + u.usuario }),
          ]),
        ]);
      });
      var deFora = el("p.t-mini.t-aviso", { hidden: true, role: "status" });
      var pendente = naoSalvas(function () { r.descartar(); mexeu(); });

      function pintar() {
        Object.keys(marcas).forEach(function (id) { marcas[id].checked = !!r.meu[id]; });
        pendente.hidden = !r.mudou();
      }
      /* Cada pessoa é uma escolha à parte: quem entrou ou saiu em outra tela
         acompanha, e quem foi marcado aqui continua marcado. */
      function acompanhar() {
        rascunho("membros", papeis());
        r.conferir = {};
        if (r.mudaram.length) {
          function nomes(entrou) {
            return r.mudaram.filter(function (id) { return !!r.base[id] === entrou; }).map(function (id) {
              var u = usuarios.filter(function (x) { return x.id === id; })[0];
              return u ? u.nome : "outra conta";
            }).join(", ");
          }
          deFora.hidden = false;
          deFora.textContent = "Mudou em outra tela." + (nomes(true) ? " Entrou: " + nomes(true) + "." : "") + (nomes(false) ? " Saiu: " + nomes(false) + "." : "");
        }
        pintar();
      }
      function papeis() {
        var p = {};
        ctx.membros.forEach(function (m) { if (!m.criador) p[m.id] = m.papel; });
        return p;
      }
      function salvar(botao) {
        var enviado = r.enviado();
        ctx.decidir("membros", {
          versao: r.versao, botao: botao, rotulo: "Salvando…", contexto: "gravação dos participantes", nome: "Participantes",
          mandar: function (g) {
            return global.RAMAApi.salvarParticipantes(ctx.campanhaId, Object.keys(enviado).map(function (id) { return { userId: id, papel: enviado[id] }; }), g);
          },
          campos: function (x) { return x.dados; },
          gravou: function () { r.gravou(enviado); },
          feito: function () {
            UI.avisoOk("Participantes atualizados.");
            /* Quem saiu levou as fichas da mesa. */
            ctx.sincronizarAgora();
          },
          mudou: function (x) { UI.avisoAtencao(textoDoConflito(x, "A lista já tem o que mudou lá, junto com o que você marcou. Confira e salve de novo."), { duracao: 11000 }); },
        });
      }

      pintar();
      ctx.aoAtualizar("membros", acompanhar);

      U.trocar(caixa, [
        el("p.t-mini", { texto: "Quem estiver marcado participa desta campanha e pode vincular personagens a ela." }),
        linhas.length ? el("div.pilha--curta", { class: "pilha" }, linhas)
                      : el("p.t-mini", { texto: "Nenhuma outra conta cadastrada." }),
        deFora,
        el("div.config-salvar", {}, [
          el("button.r-botao", {
            type: "button", texto: "Salvar participantes",
            onclick: function (ev) { salvar(ev.currentTarget); },
          }),
          pendente,
          el("p.t-mini", {
            texto: "Grava só a lista de participantes. Ao tirar alguém da campanha, os personagens dessa pessoa saem da mesa junto.",
          }),
        ]),
      ]);
    }

    carregar();
    return caixa;
  }

  async function excluirCampanha(ctx, botao) {
    var certeza = await UI.confirmar({
      titulo: "Excluir " + ctx.campanha.nome + "?",
      texto: "Participantes, rolagens, documentos, notas, combates, a capa e o que as ferramentas de cada sistema guardaram nesta campanha serão removidos.",
      detalhe: "As fichas dos jogadores continuam intactas — elas apenas ficam sem campanha. Esta ação não pode ser desfeita.",
      rotuloConfirmar: "Excluir", perigo: true,
    });
    if (!certeza) return;

    /* Aceita, ela já não existe para ninguém. Se ainda houver o que tirar, a
       página Campanhas termina e mostra. */
    function sair() {
      perderAcesso({ excluindo: true });
      location.href = U.url("campanhas/");
    }
    decidir("exclusao", {
      versao: null, botao: botao, rotulo: "Excluindo…", contexto: "exclusão da campanha", nome: "Excluir a campanha",
      mandar: function (g) { return global.RAMAApi.excluirCampanha(ctx.campanhaId, g); },
      gravou: sair, sumiu: sair,
    });
  }
})(window);
