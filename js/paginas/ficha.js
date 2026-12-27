/* =====================================================================
   R.A.M.A. — ficha · orquestração
   ---------------------------------------------------------------------
   Carrega o registro, monta o contexto que as seções compartilham,
   cuida do modo e liga o salvamento.

   O CONTEXTO é o contrato entre este arquivo e as quatro seções. Elas
   não conhecem a API, o salvador nem a revisão: recebem `ctx`, leem
   `ctx.ficha`, chamam `ctx.alterou()` quando mudam alguma coisa e
   `ctx.redesenhar()` quando a estrutura da tela mudou. Todo o resto —
   debounce, fila, conflito, revisão — acontece longe delas.

   Sobre os dois modos: eles são o mesmo desenho com um traço
   diferente, e não duas telas. Quem entra em edição no meio de uma
   sessão precisa continuar reconhecendo onde as coisas estão.

   MODO PAINEL (?painel=1)
   A MESMA ficha, dentro do painel lateral da aba Combate da campanha.
   Não é outra implementação: são estes arquivos, este salvador e este
   histórico, sem a casca do site em volta. A página de fora conversa
   com ela por RAMAFichaPainel (mesma origem): pergunta se há alteração
   por salvar antes de trocar de participante, pede para salvar agora e
   pede para recarregar quando a sincronização da campanha traz uma
   versão nova — o que só acontece se não houver nada pendente nem um
   campo sendo editado. A permissão é a de sempre: ler_personagem só
   entrega a ficha a quem é dono ou mestre da campanha dela.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var F = global.RAMAFicha;
  var el = U.el;

  var PAINEL = U.parametro("painel") === "1";

  /* DEMONSTRAÇÃO (tutorial inicial e Ajuda). ?tutorial=inicial abre a
     ficha Universal de exemplo com o roteiro do tutorial inicial;
     ?demo=<sistema> abre a ficha de exemplo daquele sistema com o
     percurso dele. A ficha mora só nesta página: não há registro, a
     camada de API recusa toda gravação (RAMAApi.modoDemonstracao), o
     histórico da mesa não é ligado e nada sobe. Recarregar recomeça, menos
     nos cursos em capítulos (EXERCICIO, abaixo). */
  var TUTORIAL = U.parametro("tutorial") === "inicial";
  var DEMO = !TUTORIAL && !PAINEL ? U.parametro("demo").replace(/[^a-z0-9]/g, "").slice(0, 20) : "";
  var DEMONSTRACAO = TUTORIAL || !!DEMO;
  /* Os cursos em capítulos guardam o exercício na conta (nunca como
     personagem): quem diz se está salvo é o painel deles. */
  var EXERCICIO = !!(DEMO && global.RAMATutorial && global.RAMATutorial.CURSOS[DEMO]);

  /* As abas são do SISTEMA da ficha, declaradas no registro central
     (js/sistemas.js): cada sistema diz quais seções a ficha dele mostra,
     em que ordem, e qual desenha o bloco fixo acima delas. Esta página
     não sabe que sistemas existem — pergunta ao registro.

     Seções comuns (Habilidades, Rituais, Inventário, Anotações, Aliados)
     são as MESMAS em todo sistema que as usa: um ritual é um ritual, e
     duplicar a seção só para mudar o cabeçalho seria manter dois
     códigos iguais.

     O rótulo de rituais vem da seção (`rotuloDaSecao`) porque o nome
     dela é configurável — quem trocar "Rituais" por "Magias" vê a aba
     mudar junto, sem que nada da estrutura interna se mexa.

     Lida do TIPO gravado, nunca deduzida do conteúdo. E sem rede para
     outro sistema: se os módulos do sistema da ficha não carregaram, as
     abas dizem isso em vez de desenhar a ficha como se fosse de outro
     sistema. Um sistema que esta versão não conhece abre só para
     leitura, com o aviso — nada é gravado por cima dele. */
  function sistemaDaFicha() {
    return F.sistemaDe(estado.ficha);
  }

  function blocoSuperiorDaFicha() {
    var sistema = sistemaDaFicha();
    if (!sistema.conhecido) return semSistemaConhecido(sistema);
    var secao = global[sistema.ficha.blocoSuperior];
    return secao && secao.blocoSuperior ? secao.blocoSuperior(ctx) : semMotorDoSistema(sistema);
  }

  function semMotorDoSistema(sistema) {
    return el("p.r-aviso", { texto: "Os módulos de " + sistema.nome + " não carregaram nesta página. Nada foi alterado na ficha: recarregue para tentar de novo." });
  }

  function semSistemaConhecido(sistema) {
    return el("p.r-aviso", { role: "status", texto: "Esta ficha é de um sistema que esta versão do R.A.M.A. não reconhece (" + sistema.id + "). Ela abre só para leitura e nada é gravado por cima dela: atualize a página ou o site para editá-la." });
  }

  function abasDaFicha() {
    var sistema = sistemaDaFicha();
    if (!sistema.conhecido) return [{ chave: "geral", rotulo: "Ficha", secao: "" }];
    return sistema.ficha.abas.filter(function (a) {
      return a.chave === "geral" || !estado.ficha || F.moduloAtivo(estado.ficha, a.chave);
    });
  }

  function rotuloDaAba(a) {
    var secao = a.rotuloDaSecao && global[a.secao];
    return secao && secao.rotulo ? secao.rotulo(ctx) : a.rotulo;
  }

  /* A identidade própria que um sistema pode dar à ficha dele: o módulo
     em `ficha.apresentacao` (js/sistemas.js) diz a classe da raiz.
     Sem isso — os outros sistemas —, nada muda. */
  function apresentacaoDoSistema() {
    var s = sistemaDaFicha();
    return (s.conhecido && s.ficha.apresentacao && global[s.ficha.apresentacao]) || null;
  }

  var CHAVE_ABA = "rama.ficha.aba";

  var estado = {
    personagemId: "",
    ficha: null,
    foto: "",
    campanhas: [],
    modo: "normal",
    aba: "geral",
    salvador: null,
    indicador: null,
    raiz: null,
    comoMestre: false,
    dono: true,
    /* v2.44: o que esta conta pode fazer com a ficha, como o servidor
       disse ao entregá-la; e por qual porta entrou. */
    capacidades: { ler: true, editar: true, copiar: true, gerenciar: true, dono: true },
    acesso: null,
    /* Sem salvador (leitor), a revisão e a ficha que vieram do servidor. */
    revLeitura: 0,
    baseLeitura: null,
    revogado: false,
  };

  var ctx = null;

  global.RAMAApp.iniciar("personagens", async function (agente, casca, prontas) {
    document.body.classList.add("pagina-ficha");
    if (PAINEL) document.body.classList.add("pagina-ficha--painel");
    /* "Ajuda desta tela": o guia da ficha (modos, recursos, rolagens). */
    if (global.RAMAApp.definirAjuda) global.RAMAApp.definirAjuda("ficha-modos");

    estado.personagemId = U.parametro("id");
    estado.aba = DEMONSTRACAO ? "geral" : lerAbaGuardada();

    var alvo = U.$("#ficha");

    if (DEMONSTRACAO) { await abrirDemonstracao(alvo); return; }

    if (!estado.personagemId) {
      U.trocar(alvo, UI.vazio({
        titulo: "Registro não informado",
        texto: "O endereço desta página precisa do identificador do personagem.",
        acao: { rotulo: "Ver personagens", aoClicar: function () { location.href = U.url("personagens/"); } },
      }));
      return;
    }

    /* v9.19.0: no Modern20, o esqueleto da ficha; com o sistema que a
       lista de personagens deixou de dica, os recursos e atributos dele —
       sem dica, a ficha neutra (nada de campos de Ordem como universais). */
    var dicaSistema = null;
    try { dicaSistema = global.sessionStorage ? global.sessionStorage.getItem("rama.ficha.sistema." + estado.personagemId) : null; }
    catch (e) { dicaSistema = null; }
    U.trocar(alvo, UI.carregando("Acessando registro", { forma: "ficha", sistema: dicaSistema || undefined }));

    /* Ficha, foto e campanhas já vieram junto com a conferência da
       sessão, numa requisição só — ver o `pedidos` no fim do arquivo.

       Antes eram quatro chamadas em duas ondas: a sessão primeiro, e só
       depois as três leituras em paralelo. Paralelo ajuda, mas cada uma
       ainda pagava a partida do Apps Script por conta própria, e a
       segunda onda só começava quando a primeira terminava.

       O `Promise.all` continua aqui como rede de segurança: se a página
       for aberta sem a pré-carga — outro caminho de entrada, um erro no
       lote — ela busca por conta própria em vez de ficar em branco. */
    var [rFicha, rFoto, rCampanhas] = prontas && prontas.length === 3
      ? prontas
      : await Promise.all([
          global.RAMAApi.lerPersonagem(estado.personagemId),
          global.RAMAApi.lerFoto(estado.personagemId),
          global.RAMAApi.listarCampanhas(),
        ]);

    if (!rFicha.ok) {
      U.trocar(alvo, UI.erroDeTela(rFicha, function () { location.reload(); }));
      return;
    }

    /* O aviso que o servidor v2.15 deixa no lugar da ficha, quando a
       ficha está em blocos. Só chega aqui se o Apps Script implantado for
       ANTERIOR à v2.15 — ele não sabe montar os blocos e entrega o aviso
       como se fosse a ficha. Abrir para edição e salvar por cima seria
       gravar o aviso; a página para e diz o que fazer. */
    if (rFicha.dados && rFicha.dados._armazenamento) {
      U.trocar(alvo, UI.vazio({
        titulo: "O servidor precisa ser atualizado",
        texto: "Esta ficha está guardada em blocos (R.A.M.A. v2.15), e o Apps Script em uso é de uma versão anterior, " +
               "que não sabe montá-la. Nada foi perdido. Quem administra o R.A.M.A. precisa implantar a versão atual do " +
               "Apps Script; depois disso, recarregue esta página.",
        acao: { rotulo: "Recarregar", aoClicar: function () { location.reload(); } },
      }));
      return;
    }

    /* Uma ficha gravada por uma versão MAIS NOVA do R.A.M.A. — outra aba,
       outro aparelho, já atualizado — pode ter campos que este código
       não conhece. Normalizar e gravar aqui os descartaria. A página
       para e pede para recarregar, em vez de salvar por cima. */
    if (U.inteiro(rFicha.dados && rFicha.dados.schemaVersion, 0) > F.VERSAO_SCHEMA) {
      U.trocar(alvo, UI.vazio({
        titulo: "Esta ficha é de uma versão mais nova",
        texto: "Ela foi salva por uma versão do R.A.M.A. mais recente do que a desta página. Recarregue a página para abrir a versão atual — assim nada do que foi salvo se perde.",
        acao: { rotulo: "Recarregar", aoClicar: function () { location.reload(); } },
      }));
      return;
    }

    estado.ficha = F.normalizarFicha(rFicha.dados);
    estado.foto = (rFoto.ok && rFoto.dados && rFoto.dados.imagem) || "";
    global.RAMAApi.fotoLida(estado.personagemId, rFoto);
    estado.campanhas = (rCampanhas.ok && rCampanhas.dados) || [];
    /* As regras de Ordem da campanha da ficha, para quem não é da mesa
       (ficha compartilhada): quem é recebe também em listar_campanhas. */
    estado.mesaDaFicha = rFicha.mesa || null;
    estado.capacidades = capacidadesDe(rFicha);
    estado.acesso = rFicha.acesso || null;

    montarContexto();
    /* Leitor: nenhum salvador — nada nesta página consegue gravar. */
    if (estado.capacidades.editar) {
      montarSalvador(U.inteiro(rFicha.rev, 0));
    } else {
      estado.revLeitura = U.inteiro(rFicha.rev, 0);
      estado.baseLeitura = U.copiar(estado.ficha);
      estado.indicador = UI.indicador(null);
    }

    /* O histórico se liga aqui, uma vez. Daqui em diante toda rolagem
       que passar por RAMARolagens.mostrar() sobe para a campanha
       sozinha — nenhuma seção da ficha precisa saber disso. Só para quem
       fala pelo personagem na mesa — o dono ou o mestre (v2.44): quem
       recebeu a ficha compartilhada rola aqui, mas não no histórico. */
    var naMesa = estado.capacidades.dono || !!rFicha.mestre;
    if (global.RAMAHistorico && naMesa) {
      global.RAMAHistorico.configurar({
        campanhaId: estado.ficha.campanhaId || null,
        personagemId: estado.personagemId,
      });
    }

    /* O tema de dados do personagem (v2.40): cada rolagem desta ficha
       leva a escolha DESTE momento. Lido na hora, para valer o que
       acabou de ser aplicado no editor. */
    if (global.RAMAAparenciaRolagem) {
      global.RAMAAparenciaRolagem.fonte(function () {
        var d = estado.ficha && estado.ficha.aparencia && estado.ficha.aparencia.dados;
        /* Deixou de ser pública e esta conta não a desbloqueou: o servidor
           avisou ao abrir, e a rolagem sai com o dado padrão. */
        return d && d.id && d.id !== rFicha.skinIndisponivel ? d.id : null;
      });
    }

    /* Quem abriu como mestre precisa saber: a ficha é de outra pessoa. */
    estado.comoMestre = !!rFicha.mestre && !rFicha.dono;
    estado.dono = !!rFicha.dono;

    desenhar();
    ligarVigia();

    /* Uma única vez por abertura: se o personagem de Ordem chegou a NEX
       50% sem afinidade e ninguém adiou a decisão, a escolha abre.
       Redesenhar ou salvar nunca chama isto de novo. No painel do
       combate, não: o mestre abriu para consultar, não para decidir a
       progressão do jogador. Nem para quem só lê (v2.44). */
    if (!PAINEL && !somenteLeitura() && F.ehDeOrdem(estado.ficha) && global.RAMASecaoOrdemProgressao && global.RAMASecaoOrdemProgressao.verificarAfinidade) {
      /* v9.8: espera os elementos Homebrew da biblioteca (os que podem ser
         afinidade aparecem na escolha); sem o módulo, na hora. */
      if (global.RAMAOrdemHomebrew) global.RAMAOrdemHomebrew.carregarBiblioteca().then(function () { global.RAMASecaoOrdemProgressao.verificarAfinidade(ctx); });
      else global.RAMASecaoOrdemProgressao.verificarAfinidade(ctx);
    }
    /* Ramificação (v9.5): se a progressão real passou do que o plano ativo
       já conferiu (o Mestre subiu o NEX, por exemplo), o plano é aplicado
       agora — na primeira abertura do DONO. Ninguém mais aplica. */
    /* v9.8: os elementos Homebrew de Ordem da biblioteca (seletores de
       ritual e afinidade), em segundo plano — só para quem edita. */
    if (!PAINEL && !somenteLeitura() && F.ehDeOrdem(estado.ficha) && global.RAMAOrdemHomebrew) global.RAMAOrdemHomebrew.carregarBiblioteca();
    if (!PAINEL && !somenteLeitura() && F.ehDeOrdem(estado.ficha) && global.RAMAFichaRamificacao) {
      global.RAMAFichaRamificacao.aoAbrir(ctx);
    }
  }, {
    /* Roda antes de a sessão ser confirmada, então só pode olhar para o
       endereço da página. O servidor confere a permissão de cada uma
       destas leituras do mesmo jeito que conferiria se viessem
       sozinhas — e confere a sessão antes de todas elas. */
    pedidos: function () {
      var id = U.parametro("id");
      if (!id || DEMONSTRACAO) return [];
      return [
        { acao: "ler_personagem", personagemId: id },
        { acao: "ler_foto", personagemId: id },
        { acao: "listar_campanhas" },
      ];
    },
    semCasca: PAINEL,
    /* O tutorial inicial é o destino do desvio obrigatório: não desvia
       de novo nem disputa a tela com o aviso de novidades. */
    tutorial: TUTORIAL,
  });

  /* =================================================================
     DEMONSTRAÇÃO
     ================================================================= */

  function avisarDemo(tipo, detalhe) {
    if (!DEMONSTRACAO) return;
    try { document.dispatchEvent(new CustomEvent("rama:demo", { detail: Object.assign({ tipo: tipo }, detalhe || {}) })); }
    catch (e) { /* navegador sem CustomEvent: o roteiro só não avança sozinho */ }
  }

  async function abrirDemonstracao(alvo) {
    global.RAMAApi.modoDemonstracao(true);
    var T = global.RAMATutorial;
    U.trocar(alvo, UI.carregando("Preparando a ficha de demonstração", { forma: "ficha" }));
    var ficha = null;
    var foto = "";
    try {
      if (!T) throw new Error("tutorial.js não carregou");
      await T.carregar(["js/ajuda/demos.js"]);
      var demo = await global.RAMAAjudaDemos.ficha(TUTORIAL ? "universal" : DEMO);
      ficha = demo.ficha;
      foto = demo.foto || "";
    } catch (e) {
      console.error("[R.A.M.A.] a demonstração não abriu", e);
      /* Sem ficha não há o que proteger, e o recado manda usar o Feedback. */
      global.RAMAApi.modoDemonstracao(false);
      U.trocar(alvo, falhaDaDemonstracao());
      return;
    }

    estado.personagemId = "demonstracao";
    estado.ficha = F.normalizarFicha(ficha);
    estado.foto = foto;
    estado.campanhas = [];
    estado.capacidades = { ler: true, editar: true, copiar: false, gerenciar: false, dono: true };
    estado.dono = true;
    montarContexto();
    /* O salvador de verdade (indicador, fila, conciliação), com um envio
       que nunca sai da página. */
    montarSalvador(0);

    /* As rolagens aparecem como sempre; o tutorial só fica sabendo. */
    var R = global.RAMARolagens;
    if (R && R.mostrar && !R.mostrar.__demo) {
      var original = R.mostrar;
      R.mostrar = function (resultado, opcoes) {
        var cartao = original.apply(this, arguments);
        avisarDemo("rolagem", { aba: estado.aba, nome: (opcoes && opcoes.nome) || (resultado && resultado.nome) || "", resultado: resultado });
        return cartao;
      };
      R.mostrar.__demo = true;
      /* Alguns sistemas (BRUTAL) mostram pelo exibir direto. mostrar
         chama a função interna, então nada conta duas vezes. */
      if (R.exibir) {
        var exibirOriginal = R.exibir;
        R.exibir = function (resultado, opcoes) {
          var cartao = exibirOriginal.apply(this, arguments);
          avisarDemo("rolagem", { aba: estado.aba, nome: (opcoes && opcoes.nome) || (resultado && resultado.nome) || "" });
          return cartao;
        };
      }
    }

    desenhar();
    global.RAMAFichaDemo = {
      ctx: function () { return ctx; },
      aba: function () { return estado.aba; },
      modo: function () { return estado.modo; },
      irParaAba: function (chave) { trocarAba(chave); },
      trocarModo: function (m) { trocarModo(m); },
      sistema: function () { return sistemaDaFicha(); },
      /* Uma ficha de exemplo nova no lugar desta: quem apagou o que a etapa
         usa volta a ter o que fazer, sem recomeçar o tutorial. */
      restaurar: async function () {
        var nova = await global.RAMAAjudaDemos.ficha(TUTORIAL ? "universal" : DEMO);
        estado.ficha = F.normalizarFicha(nova.ficha);
        estado.foto = nova.foto || "";
        estado.modo = "normal";
        desenhar();
        ctx.alterou();
      },
      /* A ficha de exercício de um curso, com os ids que ela já tinha. O
         que vem de fora não escolhe sistema nem campanha: a página continua
         sendo uma demonstração. */
      trocarFicha: function (ficha) {
        if (!EXERCICIO) return;
        estado.ficha = F.normalizarFicha(Object.assign({}, ficha, { tipoFicha: DEMO, campanhaId: null }));
        estado.foto = "";
        estado.modo = "normal";
        estado.aba = DEMO === "universal" ? "pericias" : "geral";
        if (global.RAMATestes) global.RAMATestes.esquecerUltimos();
        /* É outra ficha: a diferença para a anterior não é uma revisão. */
        if (revisoes()) revisoes().iniciar(ctx);
        desenhar();
        atualizarTitulo();
      },
    };
    try {
      await T.iniciarNaFicha({ tipo: TUTORIAL ? "inicial" : "sistema", sistema: TUTORIAL ? "universal" : DEMO });
    } catch (e) {
      console.error("[R.A.M.A.] o roteiro do tutorial não abriu", e);
      UI.avisoErro("O roteiro do tutorial não carregou. Recarregue a página para tentar de novo.", { duracao: 60000 });
    }
  }

  /* Sem a ficha de exemplo não há tutorial: a pessoa recebe o motivo, o
     recarregar e a saída da conta (no tutorial obrigatório não há outro
     caminho, e ficar presa numa tela vazia não é opção). */
  function falhaDaDemonstracao() {
    return UI.vazio({
      titulo: "A demonstração não abriu",
      texto: "A ficha de exemplo não carregou neste aparelho (conexão instável ou arquivo do site desatualizado). Nada foi alterado na sua conta. " +
        "Recarregue a página para tentar de novo; se continuar, use Feedback no menu do agente (⋯) para avisar quem administra o R.A.M.A., ou saia da conta pelo mesmo menu.",
      acao: { rotulo: "Recarregar", aoClicar: function () { location.reload(); } },
    });
  }

  /* =================================================================
     CONTEXTO
     ================================================================= */

  function montarContexto() {
    ctx = {
      get ficha() { return estado.ficha; },
      get foto() { return estado.foto; },
      get campanhas() { return estado.campanhas; },
      get personagemId() { return estado.personagemId; },

      emEdicao: function () { return estado.modo === "edicao"; },
      /* A aba aberta agora (a chave dela em js/sistemas.js). */
      aba: function () { return estado.aba; },
      /* Quem abriu a ficha pode alterá-la? (v2.44) Vem das capacidades que
         o servidor devolveu — dono, mestre e Editor podem; o Leitor não, e
         nem quem perdeu o acesso com a ficha aberta. O servidor confere de
         novo a cada gravação. */
      podeEditar: function () { return !!estado.ficha && !somenteLeitura(); },
      /* As capacidades e o acesso, para quem precisar do rótulo. */
      capacidades: function () { return Object.assign({}, estado.capacidades); },
      /* Rótulo, não permissão: o servidor já decidiu quem é dono. Serve
         para esconder o que só o dono muda — a campanha da ficha. */
      ehDono: function () { return estado.dono; },
      /* O mestre da campanha abriu a ficha de outro agente (v2.48): é ele
         quem confirma decisões da mesa (a teoria do Ufólogo, o Sino). Só
         rótulo — o servidor decide quem grava. */
      comoMestre: function () { return !!estado.comoMestre; },
      revisao: function () { return revisaoAtual(); },

      alterou: function () {
        /* Leitor (ou acesso perdido): nada sobe, e a tela volta ao que
           veio do servidor (v2.44). */
        if (somenteLeitura()) { desfazerNaLeitura(); return; }
        estado.ficha.atualizadoEm = U.agoraISO();
        /* Ordem: o índice das habilidades à mão com efeitos acompanha a
           árvore (o motor calcula só com o bloco ordem). */
        if (F.atualizarEfeitosDeHabilidades) F.atualizarEfeitosDeHabilidades(estado.ficha);
        if (estado.salvador) estado.salvador.alterou();
        avisarDemo("alterou", { aba: estado.aba });
        /* v9.13: o retrato em uso acompanha o estado (dano, cura, condição). */
        if (global.RAMARetratos) global.RAMARetratos.conferir(ctx);
      },

      /* Uma janela de edição mexeu no rascunho dela (js/paginas/
         ficha-edicao.js): nada foi gravado; o tutorial acompanha. */
      aoRascunho: function () { avisarDemo("rascunho", { aba: estado.aba }); },

      /* v2.46: as seções pedem o bloco, a tira e a seção; cabeçalho e
         avisos ficam (o que muda neles tem caminho próprio: nome e
         campanha por atualizarTitulo, modo e permissões pelo desenho
         completo). */
      redesenhar: function () { atualizar(["bloco", "abas", "conteudo"]); atualizarTitulo(); },
      /* Mudança de ESTADO DE JOGO — recurso, condição, efeito, cena: o
         bloco e a seção, se ela depender disso. */
      atualizar: function (regioesPedidas, opcoes) { atualizar(regioesPedidas || ["bloco", "conteudo"], opcoes || { estadoDeJogo: true }); },
      atualizarTitulo: atualizarTitulo,

      salvarFoto: salvarFoto,

      irParaAba: function (chave) { trocarAba(chave); },

      nomeDaCampanha: function () {
        var c = U.porId(estado.campanhas, estado.ficha.campanhaId);
        return c ? c.nome : "";
      },

      /* Trocar de campanha é um campo da ficha como outro qualquer: vai
         na próxima gravação, e o servidor confere se o dono é mestre ou
         jogador da campanha escolhida. As rolagens passam a subir para
         ela a partir daqui. */
      definirCampanha: function (id) {
        estado.ficha.campanhaId = id || null;
        if (global.RAMAHistorico) {
          global.RAMAHistorico.configurar({
            campanhaId: estado.ficha.campanhaId,
            personagemId: estado.personagemId,
          });
        }
        ctx.alterou();
        aplicarSuplementos();
        /* A herança acompanha o vínculo: as regras da campanha nova (ou
           nenhuma) passam a valer já, e os ajustes desta ficha ficam. */
        aplicarRegrasDaMesa();
        ctx.redesenhar();
        atualizarTitulo();
      },
    };
  }

  function montarSalvador(rev) {
    estado.indicador = UI.indicador(null);

    estado.salvador = global.RAMASalvador.criar({
      indicador: estado.indicador,
      esquema: global.RAMASync.ESQUEMA_FICHA,
      /* `atualizadoEm` muda a cada toque e o servidor regrava: não conta
         como conteúdo novo (v2.46). */
      ignorarNaComparacao: ["atualizadoEm"],

      /* Ordem: o que mudou na construção vira registro do sistema AGORA, na
         mesma gravação (js/ordem/telas/ficha-revisao.js). */
      instantaneo: function () {
        if (revisoes()) revisoes().antesDeGravar(ctx);
        return estado.ficha;
      },

      /* O servidor carimbou os registros que esta gravação confirmou: o
         carimbo entra na ficha da tela e na base, sem outra viagem. */
      aoConfirmar: function (r, enviado) {
        if (!r.registros || !global.RAMARegistros) return false;
        global.RAMARegistros.aplicarConfirmacao(estado.ficha.registrosDoSistema, r.registros);
        var mudou = global.RAMARegistros.aplicarConfirmacao(enviado.registrosDoSistema, r.registros);
        if (mudou && estado.aba === "anotacoes" && !editandoAlgo()) atualizar(["conteudo"]);
        return mudou;
      },

      enviar: function (dados, revisao, operacaoId) {
        /* Demonstração: a "gravação" termina aqui mesmo. */
        if (DEMONSTRACAO) {
          var assinados = global.RAMARegistros ? global.RAMARegistros.consolidar([], dados.registrosDoSistema, { nome: "Demonstração", papel: "dono" }, U.agoraISO()).devolver : [];
          return Promise.resolve({ ok: true, rev: U.inteiro(revisao, 0) + 1, registros: assinados });
        }
        return global.RAMAApi.salvarPersonagem(estado.personagemId, revisao, comResumo(dados), operacaoId);
      },

      /* Um erro que tentar de novo sozinho não resolve (a ficha passou do
         limite total, ou a versão guardada não se monta). Nada do que está
         na tela se perde; o aviso diz o motivo e oferece a cópia. Sem
         permissão (v2.44): a vigia confere o acesso na hora. */
      aoErroPermanente: function (r) {
        if (r && (r.erro === "sem_permissao" || r.erro === "nao_encontrado")) {
          if (!vigia.ativa) {
            vigia.ativa = true;
            document.addEventListener("visibilitychange", aoMudarVisibilidade);
          }
          consultarAcesso(true);
          return;
        }
        avisarErroPermanente(r);
      },

      aplicar: function (conciliada) {
        var antes = estado.ficha;
        estado.ficha = F.normalizarFicha(conciliada);
        if (revisoes()) revisoes().aoConciliar(ctx, antes);
        desenhar();
      },

      aoSalvar: function (rev) { avisarPaginaDeFora("rama:ficha-salva", { rev: rev }); },

      /* A conciliação recusou algo desta aba sozinha (uma compra da
         progressão sem saldo ou com a oferta mudada noutro aparelho): o
         aviso oferece conferir de novo. */
      aoAvisosDaMescla: function (m) {
        if (global.RAMASecaoProgressao && global.RAMASecaoProgressao.avisarRecusas) global.RAMASecaoProgressao.avisarRecusas(ctx, m);
        else UI.avisoAtencao(m.avisos.join(" "), { duracao: 15000 });
      },
    });

    estado.salvador.definirBase(estado.ficha, rev);
    estado.indicador.salvoAgora();
    if (revisoes()) revisoes().iniciar(ctx);
  }

  /* As revisões e os registros do sistema são de Ordem I. */
  function revisoes() { return F.ehDeOrdem(estado.ficha) ? global.RAMAFichaRevisao || null : null; }

  /* O aviso fica até a pessoa fechar, com a saída à mão: exportar o que
     está na tela. Exportar não substitui salvar — é a garantia de que,
     enquanto o servidor não aceita, a versão local não depende de a aba
     continuar aberta. */
  function avisarErroPermanente(resposta) {
    var f = global.RAMAApi.frase(resposta);
    UI.aviso(f.titulo + " — " + f.texto, {
      tipo: "erro",
      duracao: 600000,
      acao: { rotulo: "Exportar ficha", aoClicar: exportar },
    });
  }

  /* O máximo de PV, PE e Sanidade vai junto de toda gravação de ficha
     de Ordem, para a mesa ver sem receber a ficha. Uma CÓPIA: o estado
     da tela e a base do salvador não ganham o campo. */
  /* O resumo que a mesa lê sem abrir a ficha (Ordem: resumoRecursos,
     o máximo de PV/PE/SAN/PD; Oblívio: resumoOblivio, Estresse por
     região, Coragem, Proteção…), calculado pelo motor do sistema da
     ficha antes de gravar — o sistema diz o campo e a função
     (ficha.resumo, em js/sistemas.js). */
  function comResumo(dados) {
    var sistema = F.sistemaDe(dados);
    var r = sistema.ficha.resumo;
    var bloco = sistema.ficha.bloco;
    var motor = sistema.ficha.motor && global[sistema.ficha.motor];
    if (!dados || !r || !bloco || !dados[bloco] || !motor || !motor[r.calcular]) return dados;
    try {
      var entrada = r.normalizarAntes ? motor.normalizar(U.copiar(dados[bloco])) : dados[bloco];
      var extra = {};
      extra[r.campo] = motor[r.calcular](entrada);
      return Object.assign({}, dados, extra);
    } catch (e) {
      console.warn("[R.A.M.A. · ficha] resumo de " + sistema.nome + " não calculado", e);
      return dados;
    }
  }

  /* =================================================================
     PAINEL DO COMBATE
     ================================================================= */

  function avisarPaginaDeFora(tipo, extra) {
    if (!PAINEL || global.parent === global) return;
    try {
      global.parent.postMessage(Object.assign({ tipo: tipo, personagemId: estado.personagemId }, extra || {}), location.origin);
    } catch (e) { /* a página de fora foi embora */ }
  }

  function editandoAlgo() {
    /* Um arraste em andamento é edição: redesenhar agora tiraria o item
       da mão de quem arrasta (v2.19). */
    if (global.RAMAArrastar && global.RAMAArrastar.arrastando()) return true;
    var ativo = document.activeElement;
    if (!ativo || ativo === document.body) return false;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(ativo.tagName) || ativo.isContentEditable;
  }

  /* Traz a versão do servidor, se ela for mais nova e se não houver nada
     desta ficha esperando para subir nem um campo sendo editado. Nunca
     por cima de trabalho local: `ocupada` diz que ficou para depois. */
  async function recarregarSeLivre() {
    if (!estado.ficha || estado.revogado) return { ok: false, motivo: "carregando", ocupada: !estado.revogado };
    var s = estado.salvador;
    function ocupado() { return !!(s && (s.temPendencia() || s.emConflito())); }
    if (ocupado()) return { ok: false, motivo: "pendente", ocupada: true };
    if (editandoAlgo()) return { ok: false, motivo: "editando", ocupada: true };

    /* Nova, e não a que já estava no ar (RAMAApi.juntas). */
    var r = await global.RAMAApi.juntas(function () { return global.RAMAApi.post({ acao: "ler_personagem", personagemId: estado.personagemId }, { segundoPlano: true }); });
    if (!r.ok) return r;
    if (U.inteiro(r.rev, 0) <= revisaoAtual()) return { ok: true, mudou: false };
    if (U.inteiro(r.dados && r.dados.schemaVersion, 0) > F.VERSAO_SCHEMA) return { ok: false, motivo: "versao" };
    if (ocupado() || editandoAlgo()) return { ok: false, motivo: "pendente", ocupada: true };

    var rolagem = global.scrollY;
    estado.ficha = F.normalizarFicha(r.dados);
    estado.mesaDaFicha = r.mesa || null;
    if (r.acesso) estado.acesso = r.acesso;
    if (revisoes()) revisoes().iniciar(ctx);
    if (s && !somenteLeitura()) s.definirBase(estado.ficha, U.inteiro(r.rev, 0));
    else { estado.revLeitura = U.inteiro(r.rev, 0); estado.baseLeitura = U.copiar(estado.ficha); }
    desenhar();
    global.scrollTo(0, rolagem);
    return { ok: true, mudou: true };
  }

  global.RAMAFichaPainel = {
    ativo: PAINEL,
    personagemId: function () { return estado.personagemId; },
    temPendencia: function () { return !!(estado.salvador && (estado.salvador.temPendencia() || estado.salvador.emConflito())); },
    salvarAgora: function () { return estado.salvador ? estado.salvador.agora() : Promise.resolve(); },
    /* Grava e espera o desfecho: { ok } ou { ok: false, … } se ficou por salvar. */
    esperarGravacao: function () { return estado.salvador ? esperarGravacao() : Promise.resolve({ ok: true }); },
    recarregarSeLivre: recarregarSeLivre,
    /* v2.46: o desenho completo e a troca de regiões, para quem embute a
       ficha e para os testes de preservação (foco, texto em edição,
       recolhíveis). Não gravam nada. */
    redesenharTudo: function () { if (estado.ficha) desenhar(); },
    atualizarRegioes: function (lista) { if (estado.ficha) atualizar(lista); },
  };

  /* =================================================================
     DESENHO
     -----------------------------------------------------------------
     REGIÕES (v2.46). A ficha é desenhada em cinco regiões, cada uma
     num invólucro `display: contents` (a caixa visual é a mesma de
     antes — os filhos continuam sendo itens do mesmo flex da ficha):

       topo       nome, meta, indicador de gravação, modo, tema, menu
       avisos     acesso compartilhado, mestre, modo edição
       bloco      o que fica sempre à vista (na ficha de Ordem, desde a
                  v6.4, só a identificação e o resumo da sessão)
       abas       a tira de seções
       conteudo   a seção aberta

     desenhar() monta as cinco — é o caminho das mudanças estruturais
     (modo, tipo, permissões, versão nova vinda do servidor, módulos).
     atualizar(regiões) troca só as pedidas, no lugar, e o que não foi
     pedido continua o MESMO nó do DOM: cabeçalho, botões e o que estava
     sendo digitado ali não são reconstruídos.

     O MAPA DE DEPENDÊNCIAS, do lado de quem muda:

       trocar de seção                     abas + conteudo
       recurso, condição, efeito, cena,    bloco + conteudo (a seção é
       ação de recurso, bônus extra        poupada quando não depende do
       (mudanças de ESTADO DE JOGO)        estado de jogo: Anotações)
       ctx.redesenhar() das seções         bloco + abas + conteudo (o
                                           rótulo de Rituais e os módulos
                                           mudam a tira de abas)
       nome, campanha                      atualizarTitulo(), no lugar

     Cada atualização roda dentro de UM ciclo de cálculo do motor de
     Ordem (RAMAOrdemRegras.ciclo): a mesma ficha é calculada uma vez
     para o bloco e para a seção — e o ciclo acaba com o desenho, então
     nada fica guardado para a próxima mudança.

     Foco, seleção e cursor do campo em que a pessoa estava, o que ela
     já tinha digitado e ainda não confirmou, e quais recolhíveis
     estavam abertos são lembrados antes e devolvidos depois — no
     desenho completo também.
     ================================================================= */

  var ORDEM_DAS_REGIOES = ["topo", "avisos", "bloco", "abas", "conteudo"];
  var regioes = null;

  function medicao() { return global.RAMAMedicao || null; }

  function emCiclo(fn) {
    var R = global.RAMAOrdemRegras;
    return R && R.ciclo && estado.ficha && F.ehDeOrdem(estado.ficha) ? R.ciclo(fn) : fn();
  }

  function secaoAtual() {
    var lista = abasDaFicha();
    var secao = lista.find(function (a) { return a.chave === estado.aba; }) || lista[0];
    /* A aba guardada pode não existir neste tipo de ficha (Progressão
       numa universal). A que aparece passa a ser a marcada. */
    estado.aba = secao.chave;
    return secao;
  }

  function conteudoDaRegiao(nome, secao) {
    switch (nome) {
      case "topo": return [cabecalho()];
      case "avisos": return [
        avisoDeAcesso(),
        estado.comoMestre && !somenteLeitura() ? avisoDeMestre() : null,
        estado.modo === "edicao" ? avisoDeEdicao() : null,
      ];
      case "bloco": return [blocoSuperiorDaFicha()];
      case "abas": return [abas()];
      case "conteudo": return [el("div", { id: "aba-conteudo", role: "tabpanel", "aria-labelledby": "aba-" + secao.chave },
        [!sistemaDaFicha().conhecido ? semSistemaConhecido(sistemaDaFicha())
          : global[secao.secao] ? comRolagemLivre(secao, global[secao.secao].aba(ctx)) : semMotorDoSistema(sistemaDaFicha())])];
    }
    return [];
  }

  /* v9.11.0: a rolagem livre no alto da aba principal dos sistemas.
     Ordem a põe sozinha, em cima de Condições e efeitos. */
  function comRolagemLivre(secao, conteudo) {
    /* Quem declara `rolagemLivre: "propria"` a põe dentro da seção dele. */
    if (sistemaDaFicha().ficha.rolagemLivre === "propria") return conteudo;
    if (secao.chave !== "geral" || secao.secao === "RAMASecaoOrdemGeral" || !global.RAMARolagens || !global.RAMARolagens.campoLivre) return conteudo;
    var campo = global.RAMARolagens.campoLivre({ valorDe: function (n) { return F.valorDeReferencia(estado.ficha, n); } });
    return el("div.pilha.rolagem-livre__aba", {}, [campo, conteudo]);
  }

  function regiao(nome, secao) {
    return el("div.ficha__regiao", { dataset: { regiao: nome } }, conteudoDaRegiao(nome, secao));
  }

  /* Suplementos (v6.1): o que vale para as NOVAS escolhas desta ficha —
     a seleção dela ∩ o que a campanha dela permite. Os catálogos
     perguntam a RAMASuplementos; nada que a ficha já tem é tocado. */
  function campanhaDaFicha() { return estado.ficha && estado.ficha.campanhaId ? U.porId(estado.campanhas, estado.ficha.campanhaId) : null; }
  function aplicarSuplementos() {
    var SUP = global.RAMASuplementos;
    if (!SUP || !estado.ficha) return;
    var tipo = F.sistemaDe(estado.ficha).id;
    var camp = campanhaDaFicha();
    SUP.definirContexto({ sistema: tipo, ficha: estado.ficha.suplementos === undefined ? undefined : estado.ficha.suplementos, campanha: camp ? SUP.daCampanha(camp.suplementos, tipo) : undefined });
  }

  /* Regras da mesa sobre valores calculados (Ordem I): as da campanha
     da ficha valem em toda conta desta página — ficha, ações, rolagens,
     resumo e exportação. Da lista de campanhas (quem é da mesa) ou do
     que veio com a ficha (quem a abre de fora); sem campanha, nenhuma. */
  function aplicarRegrasDaMesa() {
    var R = global.RAMAOrdemRegras;
    if (!R || !R.definirRegrasDaCampanha || !estado.ficha) return;
    var id = estado.ficha.campanhaId;
    if (!id || F.sistemaDe(estado.ficha).id !== "ordem") { R.definirRegrasDaCampanha(null, null); return; }
    var camp = campanhaDaFicha();
    var veio = estado.mesaDaFicha && estado.mesaDaFicha.campanhaId === id ? estado.mesaDaFicha : null;
    var regras = camp && camp.regrasOrdem ? camp.regrasOrdem : veio;
    R.definirRegrasDaCampanha(regras, regras ? { id: id, nome: camp ? camp.nome : veio.nome } : null);
  }

  function abrirSuplementos() {
    var SUP = global.RAMASuplementos;
    var tipo = F.sistemaDe(estado.ficha).id;
    var camp = campanhaDaFicha();
    var daMesa = camp ? SUP.daCampanha(camp.suplementos, tipo) : null;
    SUP.abrir({
      sistema: tipo,
      selecao: estado.ficha.suplementos === undefined ? null : estado.ficha.suplementos,
      campanha: daMesa,
      emUso: tipo === "ordem" && global.RAMAOrdemFontesEmUso ? global.RAMAOrdemFontesEmUso.porSuplemento(estado.ficha) : null,
      somenteLeitura: somenteLeitura(),
      titulo: "Suplementos de " + estado.ficha.nome,
      texto: somenteLeitura() ? "Só quem pode editar a ficha muda os suplementos." : "Escolha os suplementos que valem para as novas escolhas desta ficha." + (camp ? " Na campanha " + camp.nome + ", vale também o que a mesa permite." : ""),
      aoSalvar: function (sel) {
        if (somenteLeitura()) return false;
        estado.ficha.suplementos = sel;
        ctx.alterou();
        aplicarSuplementos();
        ctx.redesenhar();
        UI.aviso("Suplementos atualizados. O que a ficha já tinha continua como estava.");
        return true;
      },
    });
  }

  function definirFoto(imagem) {
    estado.foto = imagem;
    desenhar();
  }

  /* Põe ou tira ("") a foto. Se outra tela decidiu depois, a ficha passa a
     mostrar a de lá e diz por quê. `resolvida`: não entrou, e não há o que
     repetir; quem chamou não avisa de novo. `doRetrato`: é a das listas e da
     mesa, que acompanha o retrato Normal (js/retratos.js). */
  async function salvarFoto(imagem, doRetrato) {
    var r = await global.RAMAApi.salvarFoto(estado.personagemId, imagem);
    if (r.ok) { definirFoto(imagem); return r; }
    if (r.superada) return Object.assign({ resolvida: true }, r);
    if (r.erro !== "foto_mudou") return r;
    if (r.dados) definirFoto(r.dados.imagem);
    var deNovo = doRetrato ? "Se quiser a deste retrato, escolha-o de novo para Normal." : "Se ainda quiser a sua, escolha de novo.";
    UI.avisoAtencao(r.dados
      ? "A foto " + (doRetrato ? "das listas" : "desta ficha") + " já é outra: foi trocada ou retirada em outra tela, e ficou a de lá. " + deNovo
      : "A foto desta ficha mudou em outra tela, e não deu para mostrar a de agora. Recarregue a página para ver qual é.", { duracao: 12000 });
    return Object.assign({ resolvida: true }, r);
  }

  function desenhar() {
    var m = medicao();
    var inicio = m ? m.agora() : 0;
    aplicarSuplementos();
    aplicarRegrasDaMesa();
    sincronizarTema();
    var alvo = U.$("#ficha");
    var memoria = lembrarTela(estado.raiz);

    if (somenteLeitura()) estado.modo = "normal";
    emCiclo(function () {
      var secao = secaoAtual();
      regioes = {};
      var ap = apresentacaoDoSistema();
      estado.raiz = el("div.ficha", { dataset: { modo: estado.modo, sistema: sistemaDaFicha().id }, class: (somenteLeitura() ? "ficha--leitura " : "") + (ap && ap.classeTema ? ap.classeTema() : "") },
        ORDEM_DAS_REGIOES.map(function (n) { return (regioes[n] = regiao(n, secao)); }));
    });

    U.manterLugar(alvo, function () {
      U.trocar(alvo, estado.raiz);
      aplicarLeitura(estado.raiz);
      devolverTela(memoria);
    });
    manterNaTela();
    if (m) { m.contar("ficha.desenho.completo"); m.tempo("ficha.desenho.completo", m.agora() - inicio); }
  }

  /* Troca só as regiões pedidas. Sem a ficha desenhada (ou com ela fora
     da página), faz o desenho completo. `opcoes.estadoDeJogo`: a mudança
     foi de recurso/condição — a seção aberta só é refeita se depender
     disso. */
  function atualizar(pedidas, opcoes) {
    var o = opcoes || {};
    if (!estado.raiz || !regioes || !estado.raiz.isConnected) { desenhar(); return; }
    var m = medicao();
    var inicio = m ? m.agora() : 0;
    var lista = (pedidas && pedidas.length ? pedidas : ["bloco", "conteudo"]).filter(function (n) { return !!regioes[n]; });
    sincronizarTema();
    var memoria = lembrarTela(estado.raiz);
    /* v9.17: barras e números que atravessam o redesenho seguem da largura
       de antes para a nova (Modern20, js/movimento.js). Nada recomeça do
       zero e nenhuma outra parte da ficha anima de novo. */
    var Mv = global.RAMAMovimento;
    var fotoDoMovimento = Mv ? Mv.lembrar(estado.raiz) : null;
    var feitas = [];

    U.manterLugar(estado.raiz, function () {
      emCiclo(function () {
        var secao = secaoAtual();
        lista.forEach(function (n) {
          if (n === "conteudo" && o.estadoDeJogo && secao.independente) return;
          var novo = regiao(n, secao);
          regioes[n].replaceWith(novo);
          regioes[n] = novo;
          aplicarLeitura(novo);
          feitas.push(n);
        });
      });
      devolverTela(memoria);
    });
    manterNaTela();
    if (Mv && fotoDoMovimento) Mv.continuar(estado.raiz, fotoDoMovimento);
    if (m) {
      m.contar("ficha.desenho.parcial");
      feitas.forEach(function (n) { m.contar("ficha.regiao." + n); });
      m.tempo("ficha.desenho.parcial", m.agora() - inicio);
    }
  }

  /* ---------- o que a pessoa estava fazendo na tela ---------- */

  /* O campo em foco (pelo data-foco ou pelo id), a seleção e o texto
     ainda não confirmado; e o estado aberto/fechado de cada recolhível,
     pela seção em que está e pelo texto do resumo. */
  function lembrarTela(raiz) {
    if (!raiz) return null;
    var memoria = { foco: null, detalhes: {} };
    var ativo = document.activeElement;
    if (ativo && ativo !== document.body && raiz.contains(ativo)) {
      /* id gerado a cada desenho (UI.campo: "c-" + 8 hex) não serve de
         chave: aí vale a posição — região, tipo, rótulo e a ordem entre
         os iguais. */
      var idEstavel = ativo.id && !/^c-[0-9a-f]{8}$/.test(ativo.id);
      var seletor = ativo.dataset && ativo.dataset.foco ? '[data-foco="' + cssEscapar(ativo.dataset.foco) + '"]'
        : (idEstavel ? "#" + cssEscapar(ativo.id) : null);
      var posicao = seletor ? null : posicaoDoCampo(ativo);
      if (seletor || posicao) {
        var f = { seletor: seletor, posicao: posicao, sel: null, valor: null };
        try {
          if (typeof ativo.selectionStart === "number") f.sel = [ativo.selectionStart, ativo.selectionEnd, ativo.selectionDirection];
        } catch (e) { f.sel = null; }
        /* Texto digitado e ainda não confirmado (o campo grava no change). */
        if ((ativo.tagName === "INPUT" || ativo.tagName === "TEXTAREA") && ativo.value !== ativo.defaultValue) f.valor = ativo.value;
        memoria.foco = f;
      }
    }
    U.$$("details", raiz).forEach(function (d) {
      var chave = chaveDoDetalhe(d);
      if (chave) memoria.detalhes[chave] = d.open;
    });
    return memoria;
  }

  function devolverTela(memoria) {
    if (!memoria || !estado.raiz) return;
    U.$$("details", estado.raiz).forEach(function (d) {
      var chave = chaveDoDetalhe(d);
      if (chave && memoria.detalhes[chave] !== undefined && d.open !== memoria.detalhes[chave]) d.open = memoria.detalhes[chave];
    });
    var f = memoria.foco;
    if (!f) return;
    var alvo = f.seletor ? estado.raiz.querySelector(f.seletor) : campoNaPosicao(f.posicao);
    if (!alvo) return;
    if (f.valor !== null && "value" in alvo && !alvo.readOnly && !alvo.disabled) alvo.value = f.valor;
    if (alvo !== document.activeElement) {
      try { alvo.focus({ preventScroll: true }); } catch (e) { alvo.focus(); }
    }
    if (f.sel) { try { alvo.setSelectionRange(f.sel[0], f.sel[1], f.sel[2]); } catch (e) { /* campo sem seleção */ } }
  }

  /* A seção (região e aba) mais o texto do resumo e a ordem entre os de
     mesmo texto: dois itens "Faca" na mesma lista não se confundem. */
  function chaveDoDetalhe(d) {
    var resumo = d.querySelector("summary");
    if (!resumo) return null;
    var reg = d.closest("[data-regiao]");
    var regiao = (reg ? reg.dataset.regiao : "") + "|" + (reg && reg.dataset.regiao === "conteudo" ? estado.aba : "") + "|";
    /* Quem tem identidade própria (um item do inventário) não depende do
       texto: o dano ou a quantidade mudam e o item continua aberto. */
    if (d.dataset.detalhe) return regiao + d.dataset.detalhe;
    var base = regiao +
      String(resumo.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120);
    var irmaos = 0;
    var anterior = d.previousElementSibling;
    while (anterior) {
      if (anterior.tagName === "DETAILS") {
        var r2 = anterior.querySelector("summary");
        if (r2 && String(r2.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) === base.split("|")[2]) irmaos++;
      }
      anterior = anterior.previousElementSibling;
    }
    return base + "|" + irmaos;
  }

  function rotuloDoCampo(n) {
    var rotulo = (n.labels && n.labels[0] && n.labels[0].textContent) || n.getAttribute("aria-label") || n.getAttribute("placeholder") || n.name || "";
    return String(rotulo).replace(/\s+/g, " ").trim().slice(0, 80);
  }

  function parecidos(regiaoNo, n) {
    var tipo = n.tagName + "|" + (n.type || "") + "|" + rotuloDoCampo(n);
    return U.$$(n.tagName.toLowerCase(), regiaoNo).filter(function (x) {
      return x.tagName + "|" + (x.type || "") + "|" + rotuloDoCampo(x) === tipo;
    });
  }

  function posicaoDoCampo(n) {
    if (!/^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(n.tagName)) return null;
    var reg = n.closest("[data-regiao]");
    if (!reg) return null;
    var lista = parecidos(reg, n);
    var i = lista.indexOf(n);
    return i < 0 ? null : { regiao: reg.dataset.regiao, aba: estado.aba, tag: n.tagName, tipo: n.type || "", rotulo: rotuloDoCampo(n), indice: i };
  }

  function campoNaPosicao(p) {
    if (!p || !regioes || !regioes[p.regiao] || (p.regiao === "conteudo" && p.aba !== estado.aba)) return null;
    var candidatos = U.$$(p.tag.toLowerCase(), regioes[p.regiao]).filter(function (x) {
      return (x.type || "") === p.tipo && rotuloDoCampo(x) === p.rotulo;
    });
    return candidatos[p.indice] || null;
  }

  function cssEscapar(v) {
    return global.CSS && global.CSS.escape ? global.CSS.escape(String(v)) : String(v).replace(/["\\]/g, "\\$&");
  }

  /* Trocar o conteúdo inteiro pode deixar a página mais curta do que a
     rolagem atual — e aí a pessoa fica encarando espaço vazio abaixo do
     fim do documento. O navegador não corrige isso sozinho quando o DOM
     é substituído, então corrigimos aqui. */
  function manterNaTela() {
    var excedente = window.scrollY + window.innerHeight - document.documentElement.scrollHeight;
    if (excedente > 0) {
      window.scrollTo({ top: Math.max(0, window.scrollY - excedente), behavior: "auto" });
    }
  }

  function cabecalho() {
    /* O elemento nasce de novo a cada desenho; o objeto que cuida dele
       continua sendo o mesmo, porque é ele que o salvador segura. */
    var indicador = el("span.r-estado", { "aria-live": "polite", hidden: EXERCICIO || (somenteLeitura() && !estado.salvador) || null });
    /* "Conflito" promete resolver com um clique: a decisão que ficou para
       depois volta por aqui também (e por Salvar agora, no menu). */
    indicador.addEventListener("click", function () { if (indicador.dataset.estado === "conflito" && estado.salvador) estado.salvador.retomar(); });
    estado.indicador.apontar(indicador);

    return el("header.ficha-topo", {}, [
      el("div.ficha-topo__faixa", {}, [
        PAINEL
          ? null
          : el("a.r-icone", {
              href: DEMONSTRACAO ? U.url("ajuda/") : U.url("personagens/"),
              "aria-label": DEMONSTRACAO ? "Voltar para a Ajuda" : "Voltar para personagens",
            }, [UI.simbolo("voltar")]),

        el("div.ficha-topo__identidade", {}, [
          el("h1.ficha-topo__nome", { id: "ficha-nome", texto: estado.ficha.nome }),
          el("p.ficha-topo__meta", { id: "ficha-meta", texto: metaTexto() }),
        ]),

        el("div.ficha-topo__ferramentas", {}, [
          indicador,
          modoSeletor(),
          temaNoMenu() ? null : botaoDeTema(),
          estado.modo === "edicao" && sistemaDaFicha().ficha.modulosConfiguraveis
            ? el("button.r-botao.r-botao--mini", { type: "button", texto: "Configurar módulos", onclick: configurarModulos }) : null,
          PAINEL
            ? el("a.r-botao.r-botao--mini.r-botao--fantasma", {
                href: U.url("ficha/?id=" + encodeURIComponent(estado.personagemId)),
                target: "_blank", rel: "noopener",
                texto: "Página inteira",
                "aria-label": "Abrir a ficha de " + estado.ficha.nome + " em página inteira, numa nova aba",
              })
            : null,
          DEMONSTRACAO ? UI.menu([
            { rotulo: "Exportar ficha", aoClicar: exportar },
          ].concat(EXERCICIO && global.RAMASuplementos && global.RAMASuplementos.temSuplementos(DEMO) ? [
            { rotulo: "Suplementos…", aoClicar: abrirSuplementos },
          ] : []).concat([
            /* Mostrado para o tutorial bater com a ficha de verdade; na
               demonstração não abre (a ficha só existe na página). */
            { rotulo: "Compartilhar…", aoClicar: function () {
              avisarDemo("compartilhar", {});
              UI.aviso("Numa ficha sua, Compartilhar… abre aqui a janela para dar acesso de Leitor ou Editor. Na demonstração ele fica desligado: esta ficha só existe nesta página.", { duracao: 8000 });
            } },
          ]), { rotulo: "Opções da ficha", icone: "tresPontos" }) : UI.menu([
            { rotulo: "Exportar ficha", aoClicar: exportar },
          ].concat(temaNoMenu() && global.RAMATemaEditor && ctx.podeEditar() ? [
            { rotulo: "Tema desta ficha…", aoClicar: abrirTema },
          ] : []).concat(global.RAMASuplementos && global.RAMASuplementos.temSuplementos(sistemaDaFicha().id) ? [
            { rotulo: "Suplementos…", aoClicar: abrirSuplementos },
          ] : []).concat(estado.salvador && !somenteLeitura() ? [
            { rotulo: "Salvar agora", aoClicar: function () { estado.salvador.retomar(); } },
          ] : []).concat(!PAINEL && estado.capacidades.gerenciar && !estado.revogado ? [
            { rotulo: "Compartilhar…", aoClicar: function () { abrirCompartilhamento(); } },
          ] : []).concat(!PAINEL && estado.capacidades.copiar && !estado.capacidades.dono && !estado.revogado ? [
            { rotulo: "Copiar para minha biblioteca", aoClicar: copiarParaBiblioteca },
          ] : []).concat(PAINEL ? [] : [
            "separador",
            { rotulo: "Ver personagens", aoClicar: function () { location.href = U.url("personagens/"); } },
          ]), { rotulo: "Opções da ficha", icone: "tresPontos" }),
        ]),
      ]),
    ]);
  }

  function metaTexto() {
    var partes = [];
    var campanha = ctx.nomeDaCampanha();
    if (campanha) partes.push(campanha);
    if (estado.ficha.classe) partes.push(estado.ficha.classe);
    var papel = F.ehDeOblivio(estado.ficha) && estado.ficha.oblivio && global.RAMAOblivioCatalogo
      ? global.RAMAOblivioCatalogo.papel[estado.ficha.oblivio.papel] : null;
    if (papel) partes.push(papel.nome);
    if (estado.ficha.origem) partes.push(estado.ficha.origem);
    partes.push(EXERCICIO ? "Exercício do tutorial — não vira personagem" : DEMONSTRACAO ? "Demonstração — nada é gravado" : "Registro // " + U.codigoCurto(estado.personagemId));
    return partes.join(" · ");
  }

  function configurarModulos() {
    if (!ctx.emEdicao() || !F.sistemaDe(ctx.ficha).ficha.modulosConfiguraveis) return;
    var escolhas = F.normalizarModulos(ctx.ficha.modulos), antes = U.copiar(escolhas);
    UI.modal({
      titulo: "Configurar módulos",
      conteudo: el("div.pilha", {}, [
        el("p", { texto: "Desativar esconde a seção e seus atalhos. Os dados continuam guardados e reaparecem ao reativar." }),
        el("p.r-ajuda", { texto: "Perícias e ataques continuam usando seus atributos e vínculos, mesmo com Atributos ou Perícias ocultos. Esconder não altera cálculos nem permissões." }),
        el("p.r-ajuda", { texto: "Armaduras continuam contribuindo para a Defesa mesmo com Inventário oculto. Ocultar Status não impede gastos de recursos por ações que os utilizem." }),
        el("div.pilha", {}, Object.keys(F.MODULOS).map(function (chave) {
          return el("label.faixa", {}, [
            el("input", { type: "checkbox", checked: escolhas[chave], onchange: function (ev) { escolhas[chave] = ev.target.checked; } }),
            el("span", { texto: F.MODULOS[chave] }),
          ]);
        })),
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        { rotulo: "Aplicar", classe: "r-botao--principal", aoClicar: function (fechar) {
          if (!ctx.podeEditar()) { fechar(); return; }
          /* Só o que mudou aqui: um módulo que outra pessoa ligou ou
             desligou enquanto a janela estava aberta continua como ela deixou. */
          var agora = F.normalizarModulos(ctx.ficha.modulos);
          var mudadas = Object.keys(F.MODULOS).filter(function (k) { return escolhas[k] !== antes[k]; });
          fechar();
          if (!mudadas.length) return;
          mudadas.forEach(function (k) { agora[k] = escolhas[k]; });
          ctx.ficha.modulos = agora;
          ctx.alterou(); desenhar();
        } },
      ],
    });
  }

  function atualizarTitulo() {
    var nome = U.$("#ficha-nome");
    var meta = U.$("#ficha-meta");
    if (nome) nome.textContent = estado.ficha.nome;
    if (meta) meta.textContent = metaTexto();
    document.title = estado.ficha.nome + " — R.A.M.A.";
  }

  /* =================================================================
     MODO
     -----------------------------------------------------------------
     Entrar em edição é explícito e visível: o seletor inverte, a ficha
     inteira ganha contorno âmbar e uma faixa diz o que está solto.
     Editar sem perceber custa estrutura, não um número.
     ================================================================= */

  function modoSeletor() {
    /* Quem só lê não tem modo Edição para escolher (v2.44). */
    if (somenteLeitura()) {
      return el("span.etiqueta.ficha-topo__leitura", { texto: "Somente leitura", title: "Esta ficha está aberta só para consulta" });
    }
    return el("div.modo", { role: "group", "aria-label": "Modo da ficha" }, [
      el("button.modo__opcao", {
        type: "button",
        texto: "Normal",
        "aria-pressed": String(estado.modo === "normal"),
        onclick: function () { trocarModo("normal"); },
      }),
      el("button.modo__opcao.modo__opcao--edicao", {
        type: "button",
        texto: "Edição",
        "aria-pressed": String(estado.modo === "edicao"),
        onclick: function () { trocarModo("edicao"); },
      }),
    ]);
  }

  /* =================================================================
     TEMA DA FICHA (v2.36)
     -----------------------------------------------------------------
     O lápis ao lado de Normal/Edição abre o editor no contexto da
     ficha. O tema vale só nesta ficha; "usar o tema da conta" é o
     padrão e usa a conta de quem está vendo. Aplicar não redesenha a
     página (o que estiver sendo digitado fica): troca o bloco
     `aparencia`, pinta e entra na fila de gravação, e o aviso diz se
     o servidor guardou, se ficou pendente ou se falhou.
     ================================================================= */

  var temaPintado = null;

  /* A página diz ao tema qual ficha está aberta, e com que aparência —
     a cada desenho, mas só repinta quando o bloco mudou (carga,
     conciliação, versão nova trazida pela sincronização). */
  function sincronizarTema() {
    if (!global.RAMATema || !estado.ficha) return;
    var a = JSON.stringify(estado.ficha.aparencia || null);
    if (a === temaPintado) return;
    temaPintado = a;
    global.RAMATema.definirFicha(estado.personagemId, estado.ficha.aparencia);
  }

  function botaoDeTema() {
    if (!global.RAMATemaEditor || !ctx.podeEditar()) return null;
    var proprio = estado.ficha.aparencia && estado.ficha.aparencia.modo !== "conta";
    return el("button.r-icone.r-icone--contorno.ficha-topo__tema", {
      type: "button",
      "aria-label": "Personalizar tema desta ficha" + (proprio ? " (tema próprio)" : ""),
      title: "Personalizar tema desta ficha",
      dataset: { proprio: proprio ? "sim" : "nao" },
      onclick: abrirTema,
    }, [UI.simbolo("lapis")]);
  }

  /* Na ficha com identidade própria, o lápis (que troca o TEMA) ao lado
     de Normal/Edição parecia o botão de editar: ali ele é um item do
     menu, com o nome por extenso. */
  function temaNoMenu() { return !!apresentacaoDoSistema() && !DEMONSTRACAO; }

  function abrirTema() {
    global.RAMATemaEditor.abrir({
      contexto: "ficha",
      nomeFicha: estado.ficha.nome,
      aparencia: estado.ficha.aparencia,
      podeSalvar: ctx.podeEditar(),
      /* O tema dos dados (v2.40) vem da coleção da conta DONA: só ela o
         troca. Para o mestre, a escolha aparece e fica como está. */
      podeEscolherDados: ctx.podeEditar() && !!estado.dono,
      /* As cores de um sistema (elementos e graus de Ordem) só existem no
         tema de uma ficha dele. */
      sistema: sistemaDaFicha().id,
      aplicar: aplicarTema,
    });
  }

  function aplicarTema(aparencia) {
    if (!estado.salvador) return Promise.resolve({ ok: false });
    estado.ficha.aparencia = aparencia;
    ctx.alterou();
    sincronizarTema();
    var botao = U.$(".ficha-topo__tema");
    if (botao) {
      var proprio = aparencia.modo !== "conta";
      botao.dataset.proprio = proprio ? "sim" : "nao";
      botao.setAttribute("aria-label", "Personalizar tema desta ficha" + (proprio ? " (tema próprio)" : ""));
    }
    return esperarGravacao();
  }

  /* Pede a gravação agora e acompanha o salvador: gravou, ficou
     pendente (sem conexão, conflito a resolver) ou parou com erro. */
  function esperarGravacao() {
    var s = estado.salvador;
    var inicio = Date.now();
    s.agora();
    return new Promise(function (resolver) {
      (function olhar() {
        if (s.bloqueio()) return resolver({ ok: false, texto: "o servidor recusou a gravação" });
        if (s.emConflito()) return resolver({ ok: false, pendente: true });
        if (!s.temPendencia()) return resolver({ ok: true });
        if (Date.now() - inicio > 20000) return resolver({ ok: false, pendente: true });
        setTimeout(olhar, 200);
      })();
    });
  }

  function trocarModo(novo) {
    if (estado.modo === novo) return;
    if (novo === "edicao" && somenteLeitura()) return;
    /* Uma revisão por confirmar (atributos, graus) pergunta antes de sair. */
    if (estado.modo === "edicao" && !somenteLeitura() && revisoes()) { revisoes().aoSairDaEdicao(ctx, function () { mudarModo(novo); }); return; }
    mudarModo(novo);
  }
  function mudarModo(novo) {
    estado.modo = novo;
    desenhar();
    avisarDemo("modo", { modo: novo });
    /* No tutorial quem comenta a troca é o painel, sem cobrir a ficha. */
    if (DEMONSTRACAO) return;
    var dito = novo === "edicao"
      ? "Modo edição ativo. A estrutura da ficha está destravada."
      : "Modo normal. A estrutura está travada de novo.";
    if (sistemaDaFicha().ficha.modoSoNaFaixa) dizerSemMostrar(dito); else UI.aviso(dito);
  }
  /* Para o leitor de tela, quando a tela já mostra o mesmo por escrito. */
  function dizerSemMostrar(texto) {
    var lugar = document.getElementById("ficha-dito");
    if (!lugar) { lugar = el("p.so-leitor", { id: "ficha-dito", role: "status" }); document.body.appendChild(lugar); }
    lugar.textContent = "";
    setTimeout(function () { lugar.textContent = texto; }, 60);
  }

  /* Editar a ficha de outra pessoa tem de ser evidente o tempo todo.
     Sem este aviso, um mestre com várias fichas abertas mexe na errada
     sem perceber. */
  function avisoDeMestre() {
    return el("div.ficha__aviso-mestre", { role: "status" }, [
      el("span", { texto: "Você está editando como MESTRE da campanha — esta ficha é de outro agente." }),
    ]);
  }

  function avisoDeEdicao() {
    var soFaixa = sistemaDaFicha().ficha.modoSoNaFaixa;
    return el("div.ficha__aviso-edicao", { role: soFaixa ? null : "status" }, [
      el("span", { texto: soFaixa ? "Modo edição: a estrutura pode mudar" : "Modo edição ativo — a estrutura da ficha pode ser alterada" }),
      el("button.r-botao.r-botao--mini", {
        type: "button", texto: "Sair da edição",
        onclick: function () { trocarModo("normal"); },
      }),
    ]);
  }

  /* =================================================================
     ABAS
     ================================================================= */

  /* v6.4: uma aba com `grupo` diferente da anterior ganha a classe que
     abre um respiro e um traço antes dela (jogo | personagem | preparo).
     Continua sendo um tab como os outros: a separação é só visual. */
  var NOMES_DE_GRUPO = { jogo: "durante o jogo", personagem: "consulta do personagem", preparo: "preparação" };

  function abas() {
    var lista = abasDaFicha();
    return el("div.r-abas.ficha-abas", { role: "tablist", "aria-label": "Seções da ficha" },
      lista.map(function (a, i) {
        var ativa = a.chave === estado.aba;
        var novoGrupo = i > 0 && a.grupo && lista[i - 1].grupo && a.grupo !== lista[i - 1].grupo;
        return el("button.r-aba", {
          type: "button",
          class: novoGrupo ? "r-aba--novo-grupo" : "",
          title: a.grupo && NOMES_DE_GRUPO[a.grupo] ? rotuloDaAba(a) + " — " + NOMES_DE_GRUPO[a.grupo] : null,
          dataset: a.grupo ? { grupo: a.grupo } : {},
          id: "aba-" + a.chave,
          role: "tab",
          "aria-selected": String(ativa),
          tabindex: ativa ? "0" : "-1",
          /* No celular a aba mostra o nome curto: quem ouve ouve os dois. */
          "aria-label": a.curto && a.curto !== rotuloDaAba(a) ? rotuloDaAba(a) + " (" + a.curto + ")" : null,
          texto: a.curto ? null : rotuloDaAba(a),
          onclick: function () { trocarAba(a.chave); },
          onkeydown: function (ev) { navegarAbas(ev); },
        }, a.curto ? [
          el("span.r-aba__longo", { texto: rotuloDaAba(a) }),
          el("span.r-aba__curto", { "aria-hidden": "true", texto: a.curto }),
        ] : null);
      })
    );
  }

  function trocarAba(chave) {
    estado.aba = chave;
    if (!DEMONSTRACAO) guardarAba(chave);
    /* Trocar de seção não muda a ficha: só a tira e a seção (v2.46) — e o
       topo, para o sistema em que ele mostra o que ficou na outra aba. */
    atualizar(sistemaDaFicha().ficha.topoSegueAba ? ["bloco", "abas", "conteudo"] : ["abas", "conteudo"]);
    avisarDemo("aba", { aba: chave });

    /* Se a pessoa já estava lendo abaixo da tira de abas, a aba nova
       precisa começar visível. Se ela estava olhando os atributos, lá
       em cima, trocar de aba não pode arrancá-la de onde estava. */
    var tira = U.$(".r-abas");
    var topoFixo = U.$(".ficha-topo");
    if (!tira) return;

    /* Tira que acompanha a leitura (identidade própria): ela está sempre
       à vista, então quem manda é o começo da seção. */
    var acompanha = getComputedStyle(tira).position === "sticky";
    var comeco = acompanha ? U.$("#aba-conteudo") || tira : tira;
    var posicaoDaTira = comeco.getBoundingClientRect().top + window.scrollY;
    var alturaFixa = (topoFixo ? topoFixo.offsetHeight : 0) + (acompanha ? tira.offsetHeight + 8 : 0);

    if (window.scrollY > posicaoDaTira - alturaFixa) {
      window.scrollTo({ top: Math.max(0, posicaoDaTira - alturaFixa - 8), behavior: "auto" });
    }
  }

  /* Seta esquerda e direita andam entre abas, como manda o padrão de
     tablist — quem navega por teclado não deveria precisar de Tab
     quatro vezes para chegar em Anotações. */
  function navegarAbas(ev) {
    if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
    ev.preventDefault();
    var lista = abasDaFicha();
    var i = lista.findIndex(function (a) { return a.chave === estado.aba; });
    var proximo = ev.key === "ArrowRight" ? i + 1 : i - 1;
    if (proximo < 0) proximo = lista.length - 1;
    if (proximo >= lista.length) proximo = 0;
    trocarAba(lista[proximo].chave);
    var botao = U.$("#aba-" + lista[proximo].chave);
    if (botao) botao.focus();
  }

  function lerAbaGuardada() {
    try {
      var v = localStorage.getItem(CHAVE_ABA) || "geral";
      /* A aba é lida antes de a ficha chegar, quando ainda não se sabe o
         tipo dela: vale qualquer aba conhecida. Se ela não existir no
         tipo da ficha, o desenho cai na primeira. */
      return global.RAMASistemas.lista().some(function (sis) {
        return sis.ficha.abas.some(function (a) { return a.chave === v; });
      }) ? v : "geral";
    } catch (e) { return "geral"; }
  }

  function guardarAba(chave) {
    try { localStorage.setItem(CHAVE_ABA, chave); } catch (e) { /* preferência é dispensável */ }
  }


  /* =================================================================
     ACESSO E COMPARTILHAMENTO (v2.44)
     -----------------------------------------------------------------
     O servidor diz, ao entregar a ficha, o que esta conta pode fazer
     (`capacidades`) e por qual porta entrou (`acesso`: dono, mestre,
     editor ou leitor). A tela se orienta por isso; quem decide é o
     servidor, de novo, a cada gravação.

     LEITOR. Não há salvador: nada desta página grava. Os campos ficam
     só de leitura e o modo Edição não aparece; e, como rede para
     qualquer controle que mude a ficha fora do modo Edição, ctx.alterou()
     DESFAZ — a ficha volta ao que veio do servidor e um aviso explica.
     Nenhuma rolagem sobe para a campanha em nome do personagem.

     A VIGIA. Com a ficha compartilhada (ou aberta por quem não é dono),
     a página pergunta de tempos em tempos — e ao voltar a ficar visível
     — a revisão e o acesso atuais (acesso_personagem, só colunas leves):
       · revisão nova e nada pendente aqui: traz a versão nova;
       · Editor rebaixado a Leitor: o salvador para; o que não subiu fica
         na tela (e pode ser exportado), mas não vai para a original;
       · acesso retirado ou ficha excluída: a vigia para, nada grava, e a
         tela diz o que houve.
     ================================================================= */

  var VIGIA_MS = 25000;
  var vigia = { timer: null, ativa: false, consultando: false };

  /* Servidor anterior à v2.44 não manda capacidades: valem as duas
     portas de sempre (dono ou mestre), que podiam editar. */
  function capacidadesDe(r) {
    if (r && r.capacidades && typeof r.capacidades === "object") {
      var c = r.capacidades;
      return { ler: !!c.ler, editar: !!c.editar, copiar: !!c.copiar, gerenciar: !!c.gerenciar, dono: !!c.dono };
    }
    var dono = !!(r && r.dono);
    return { ler: true, editar: true, copiar: dono, gerenciar: false, dono: dono };
  }

  /* Um sistema que esta versão não conhece também é só leitura: gravar
     a ficha descartaria o que ela tem e esta versão não entende. */
  function somenteLeitura() { return !estado.capacidades.editar || estado.revogado || (!!estado.ficha && !F.sistemaConhecido(estado.ficha)); }

  var ROTULO_DO_PAPEL = { editor: "Editor", leitor: "Leitor", mestre: "Mestre da campanha", dono: "Dono" };

  /* A faixa que diz de quem é a ficha e com que acesso ela está aberta. */
  function avisoDeAcesso() {
    if (estado.revogado) {
      return el("div.ficha__aviso-acesso.ficha__aviso-acesso--perdido", { role: "status" }, [
        el("span", { texto: "Você não tem mais acesso a esta ficha. O que está na tela não é salvo — exporte se precisar guardar." }),
      ]);
    }
    var a = estado.acesso;
    if (!a || !a.compartilhada || estado.capacidades.dono) return null;
    var dono = a.dono && (a.dono.nome || a.dono.usuario) ? (a.dono.nome || a.dono.usuario) + (a.dono.usuario ? " (@" + a.dono.usuario + ")" : "") : "outra conta";
    var leitura = !estado.capacidades.editar;
    return el("div.ficha__aviso-acesso", { role: "status", class: leitura ? "ficha__aviso-acesso--leitura" : "" }, [
      el("span", {}, [
        el("span", { texto: "Ficha compartilhada por " }),
        el("strong", { texto: dono }),
        el("span", { texto: " · seu acesso: " }),
        el("strong", { texto: estado.capacidades.editar ? (a.papel === "editor" ? "Editor" : ROTULO_DO_PAPEL[a.papel] || "Editor") : "Leitor" }),
        el("span", { texto: leitura
          ? " — consulta. Para mexer, copie para a sua biblioteca."
          : " — você altera a ficha original, e o dono vê o que mudar." }),
      ]),
      estado.capacidades.copiar
        ? el("button.r-botao.r-botao--mini", { type: "button", texto: "Copiar para minha biblioteca", onclick: copiarParaBiblioteca })
        : null,
    ]);
  }

  /* Leitor: os campos que aparecem fora do modo Edição ficam só de
     leitura — o texto continua selecionável e copiável. */
  function aplicarLeitura(raiz) {
    if (!somenteLeitura() || !raiz) return;
    U.$$("input, textarea, select", raiz).forEach(function (c) {
      if (c.closest && c.closest(".r-abas")) return;
      var tipo = String(c.type || "").toLowerCase();
      if (c.tagName === "SELECT" || tipo === "checkbox" || tipo === "radio" || tipo === "range" || tipo === "file" || tipo === "color") c.disabled = true;
      else if (tipo !== "search") c.readOnly = true;
      c.setAttribute("aria-readonly", "true");
    });
    U.$$("[contenteditable]", raiz).forEach(function (c) { c.setAttribute("contenteditable", "false"); });
  }

  /* A rede do leitor: qualquer mudança feita na tela volta atrás. */
  var avisoDeLeituraEm = 0;
  function desfazerNaLeitura() {
    estado.ficha = F.normalizarFicha(U.copiar(estado.baseLeitura));
    setTimeout(function () { desenhar(); }, 0);
    if (Date.now() - avisoDeLeituraEm > 4000) {
      avisoDeLeituraEm = Date.now();
      UI.avisoAtencao(estado.revogado
        ? "Sem acesso a esta ficha: nada foi alterado."
        : "Esta ficha está aberta só para leitura — nada foi alterado. Copie para a sua biblioteca para editar.");
    }
  }

  /* ---------- a vigia ---------- */

  function precisaDeVigia() {
    if (PAINEL || estado.revogado) return false;
    var a = estado.acesso;
    return !estado.capacidades.dono || !!(a && a.compartilhamentos > 0);
  }

  /* ENTRE ABAS (v2.46): a mesma pergunta, com a mesma conta, é dividida
     com as outras abas deste navegador (js/coordenacao.js) — a resposta
     de uma vale para as outras, e chega a elas na hora. */
  function chaveDaVigia() { return "acesso:" + estado.personagemId; }

  function perguntaDividida() {
    var C = global.RAMACoordenacao;
    if (!C) return null;
    if (!vigia.dividida) {
      vigia.dividida = C.compartilhada(chaveDaVigia(), function () {
        return global.RAMAApi.acessoPersonagem(estado.personagemId);
      }, { aceitar: function (r) { return !!(r && (r.ok || r.erro === "nao_encontrado" || r.erro === "sem_permissao")); } });
    }
    return vigia.dividida;
  }

  function ligarVigia() {
    if (vigia.ativa || !precisaDeVigia()) return;
    vigia.ativa = true;
    agendarVigia();
    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    if (global.RAMACoordenacao && !vigia.deixarDeOuvir) {
      vigia.deixarDeOuvir = global.RAMACoordenacao.ouvir(chaveDaVigia(), function (r) {
        if (!vigia.ativa || vigia.consultando || document.visibilityState === "hidden") return;
        clearTimeout(vigia.timer);
        processarAcesso(r);
      });
    }
  }

  function pararVigia() {
    vigia.ativa = false;
    clearTimeout(vigia.timer);
    document.removeEventListener("visibilitychange", aoMudarVisibilidade);
    if (vigia.deixarDeOuvir) { vigia.deixarDeOuvir(); vigia.deixarDeOuvir = null; }
  }

  function agendarVigia(ms) {
    clearTimeout(vigia.timer);
    if (!vigia.ativa) return;
    vigia.timer = setTimeout(consultarAcesso, ms === undefined ? VIGIA_MS : ms);
  }

  function aoMudarVisibilidade() {
    if (document.visibilityState === "visible") agendarVigia(300);
  }

  /* `forcar`: pergunta mesmo com a página escondida (uma gravação acabou
     de ser recusada por permissão). */
  async function consultarAcesso(forcar) {
    if (!vigia.ativa || vigia.consultando) return;
    if (document.visibilityState === "hidden" && forcar !== true) return;
    vigia.consultando = true;
    var r;
    try {
      /* Forçada (uma gravação acabou de ser recusada): pergunta de novo,
         sem reaproveitar resposta de outra aba. */
      var dividida = forcar === true ? null : perguntaDividida();
      r = dividida ? await dividida(Math.round(VIGIA_MS * 0.9)) : await global.RAMAApi.acessoPersonagem(estado.personagemId);
    } finally {
      vigia.consultando = false;
    }
    if (!vigia.ativa) return;
    await processarAcesso(r);
  }

  /* A resposta da pergunta de acesso — desta aba ou de outra. */
  async function processarAcesso(r) {
    if (!vigia.ativa) return;
    if (!r || !r.ok) {
      if (r && (r.erro === "nao_encontrado" || r.erro === "sem_permissao")) { perderAcesso(); return; }
      /* Servidor antigo (ação desconhecida): a vigia não existe lá. */
      if (r && r.erro === "acao_desconhecida") { pararVigia(); return; }
      agendarVigia(VIGIA_MS * 2);
      return;
    }

    var novas = capacidadesDe(r.dados);
    var antes = estado.capacidades;
    if (r.dados && r.dados.acesso) estado.acesso = r.dados.acesso;

    if (antes.editar && !novas.editar) {
      rebaixar(novas);
    } else if (!antes.editar && novas.editar) {
      estado.capacidades = novas;
      UI.aviso("Seu acesso a esta ficha agora é de Editor. Recarregue a página para editar.", {
        tipo: "atencao", duracao: 600000, acao: { rotulo: "Recarregar", aoClicar: function () { location.reload(); } },
      });
      desenhar();
    } else {
      var mudouAlgo = JSON.stringify(antes) !== JSON.stringify(novas);
      estado.capacidades = novas;
      if (mudouAlgo) desenhar();
    }

    if (U.inteiro(r.rev, 0) > revisaoAtual()) await recarregarSeLivre();
    agendarVigia();
  }

  function revisaoAtual() { return estado.salvador ? estado.salvador.revisao() : estado.revLeitura; }

  /* Editor que virou Leitor: nada mais sobe. O que estava pendente fica
     na tela — sem ir para a original e sem sumir. */
  function rebaixar(novas) {
    var pendente = !!(estado.salvador && (estado.salvador.temPendencia() || estado.salvador.emConflito()));
    if (estado.salvador) {
      estado.revLeitura = estado.salvador.revisao();
      estado.salvador.travar();
    }
    estado.capacidades = novas;
    estado.baseLeitura = U.copiar(estado.ficha);
    estado.modo = "normal";
    desenhar();
    UI.aviso(pendente
      ? "Seu acesso mudou para Leitor. As alterações que ainda não tinham subido ficaram só nesta tela e não vão para a ficha original — exporte se quiser guardá-las."
      : "Seu acesso a esta ficha mudou para Leitor: ela agora está aberta só para consulta.", {
      tipo: "atencao", duracao: 600000, acao: { rotulo: "Exportar ficha", aoClicar: exportar },
    });
  }

  function perderAcesso() {
    if (estado.revogado) return;
    pararVigia();
    var pendente = !!(estado.salvador && (estado.salvador.temPendencia() || estado.salvador.emConflito()));
    if (estado.salvador) estado.salvador.travar();
    estado.revogado = true;
    estado.baseLeitura = U.copiar(estado.ficha);
    estado.modo = "normal";
    desenhar();
    UI.aviso("Você não tem mais acesso a esta ficha (o compartilhamento foi retirado ou ela foi excluída)." +
      (pendente ? " O que não tinha subido ficou só nesta tela — exporte se quiser guardar." : ""), {
      tipo: "erro", duracao: 600000, acao: { rotulo: "Exportar ficha", aoClicar: exportar },
    });
  }

  /* ---------- gerenciar (só o dono) ---------- */

  function abrirCompartilhamento() {
    if (!global.RAMACompartilhar || !estado.capacidades.gerenciar) return;
    global.RAMACompartilhar.abrir({
      personagemId: estado.personagemId,
      nome: estado.ficha.nome,
      focoAoFechar: function () { return U.$('.ficha-topo [aria-label="Opções da ficha"]'); },
      aoSalvar: function (dados) {
        if (!estado.acesso) estado.acesso = {};
        estado.acesso.compartilhamentos = (dados && dados.acessos ? dados.acessos.length : 0);
        /* Com alguém editando junto, a página passa a perguntar pela
           versão nova; sem ninguém, para. */
        if (precisaDeVigia()) ligarVigia(); else pararVigia();
      },
    });
  }

  /* ---------- copiar para a própria biblioteca ---------- */

  /* Uma cópia por intenção: tentar de novo depois de uma falha de rede
     retoma a MESMA, e o servidor devolve a que já tinha feito — nunca
     duas. Concluída ou recusada, o botão começa outra; o aviso de antes
     (`retomar`, da resposta) já não faz nada. */
  var copiaEmCurso = false;
  var envioDaCopia = null;
  async function copiarParaBiblioteca(aviso) {
    if (copiaEmCurso) return;
    copiaEmCurso = true;
    if (!envioDaCopia || envioDaCopia.encerrada) envioDaCopia = {};
    var fim = UI.aviso("Copiando " + (estado.ficha.nome || "a ficha") + " para a sua biblioteca…", { duracao: 30000 });
    var r;
    try {
      r = await global.RAMAApi.copiarPersonagem(estado.personagemId, aviso && aviso.de ? aviso : envioDaCopia);
    } finally {
      fim();
      copiaEmCurso = false;
    }
    if (!r.ok) {
      UI.avisoDeFalha(r, "cópia da ficha", { origemRetoma: true, tentarDeNovo: function () { copiarParaBiblioteca(r.retomar); } });
      return;
    }
    (r.avisos || []).forEach(function (t) { UI.avisoAtencao(t); });
    UI.aviso("Cópia criada na sua biblioteca. Ela é independente: mudar uma não muda a outra.", {
      tipo: "ok", duracao: 12000,
      acao: { rotulo: "Abrir a cópia", aoClicar: function () { location.href = U.url("ficha/?id=" + encodeURIComponent(r.dados.id)); } },
    });
  }

  /* =================================================================
     EXPORTAR
     ================================================================= */

  /* O nome do arquivo baixado: o nome da ficha, sem o que um sistema de
     arquivos recusaria. */
  function nomeDoArquivo() {
    var base = String(estado.ficha.nome || "ficha").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^A-Za-z0-9 _-]+/g, "").trim().replace(/\s+/g, "-").slice(0, 60) || "ficha";
    return base + ".rama.json";
  }

  /* Uma ficha grande em uma caixa de texto é difícil de copiar inteira;
     o arquivo vem pronto. É também a cópia de segurança quando o servidor
     não aceita a gravação. */
  function baixar(texto) {
    try {
      var blob = new Blob([texto], { type: "application/json" });
      var url = URL.createObjectURL(blob);
      var a = document.createElement("a");
      a.href = url;
      a.download = nomeDoArquivo();
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 10000);
      UI.avisoOk("Arquivo gerado: " + a.download);
    } catch (e) {
      UI.avisoAtencao("Não foi possível gerar o arquivo neste navegador — copie o texto da caixa.");
    }
  }

  /* PDF e PNG (v9.?): o modelo do sistema da ficha (js/exportar/), com
     o que a página tem AGORA — inclusive o que ainda não foi salvo. Só
     lê: nada muda na ficha, no salvamento ou nos identificadores. */
  var exportandoDocumento = false;
  async function exportarDocumento(formato, aviso) {
    var X = global.RAMAExportar;
    if (!X || exportandoDocumento) return;
    exportandoDocumento = true;
    aviso.textContent = formato === "pdf" ? "Gerando o PDF…" : "Gerando as imagens…";
    try {
      var nomeCampanha = "";
      (estado.campanhas || []).forEach(function (c) { if (c && c.id === estado.ficha.campanhaId) nomeCampanha = c.nome || ""; });
      var agente = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
      var r = await X.exportar(estado.ficha, formato, {
        /* Os códigos que a tela mostra: "Agente // XXXXX" (Perfil) e
           "Registro // XXXXX" (ficha), do mesmo cálculo. */
        contaId: DEMONSTRACAO ? "DEMO" : U.codigoCurto((agente && (agente.id || agente.usuario)) || "rama"),
        fichaId: DEMONSTRACAO ? "DEMO" : U.codigoCurto(estado.personagemId),
        fotoSrc: estado.foto || "",
        campanha: nomeCampanha,
      });
      aviso.textContent = r.nomes.length === 1 ? "Arquivo gerado: " + r.nomes[0]
        : r.nomes.length + " imagens geradas (uma por página): " + r.nomes[0] + " … " + r.nomes[r.nomes.length - 1];
      UI.avisoOk(formato === "pdf" ? "PDF gerado." : r.nomes.length + " imagem(ns) gerada(s).");
    } catch (e) {
      aviso.textContent = "";
      UI.avisoAtencao("Não foi possível gerar o arquivo neste navegador: " + (e && e.message ? e.message : e));
    } finally {
      exportandoDocumento = false;
    }
  }

  /* A ficha calcula com regras da campanha agora? (o arquivo as leva) */
  function regrasDaCampanhaNaFicha() {
    var R = global.RAMAOrdemRegras;
    var c = R && R.contextoDaMesa ? R.contextoDaMesa() : null;
    return !!(c && c.regras && c.regras.operacoes.length && estado.ficha.campanhaId && c.campanhaId === String(estado.ficha.campanhaId));
  }

  function exportar() {
    var pacote = global.RAMAValidacao.exportar("personagem", estado.ficha);
    var texto = JSON.stringify(pacote, null, 2);

    var area = el("textarea.r-area", { rows: 8, readonly: true, "aria-label": "Ficha em JSON" });
    area.value = texto;

    var avisoDoc = el("p.t-mini.exportar-aviso", { role: "status", "aria-live": "polite" });
    var temDoc = !!global.RAMAExportar;
    var nomeSistema = sistemaDaFicha().nome;

    UI.modal({
      titulo: "Exportar ficha",
      largo: true,
      conteudo: [
        temDoc ? el("h3.t-secao", { texto: "PDF ou imagem" }) : null,
        temDoc ? el("p", { texto: "A ficha no modelo de " + nomeSistema + ", pronta para imprimir ou compartilhar: o PDF é um arquivo com todas as páginas; o PNG baixa uma imagem por página. Sai o que está na tela agora, mesmo o que ainda não foi salvo." }) : null,
        temDoc ? el("div.exportar-formatos", {}, [
          el("button.r-botao", { type: "button", texto: "Baixar PDF", onclick: function () { exportarDocumento("pdf", avisoDoc); } }),
          el("button.r-botao", { type: "button", texto: "Baixar PNG", onclick: function () { exportarDocumento("png", avisoDoc); } }),
        ]) : null,
        temDoc ? avisoDoc : null,
        el("h3.t-secao", { texto: "JSON (cópia de segurança e importação)" }),
        el("p", { texto: "Copie o conteúdo abaixo e guarde num arquivo .json. Ele pode ser importado no Perfil, aqui ou em outra conta." }),
        area,
        el("p.t-mini", { texto: "Dono, identificadores e revisão ficam de fora do arquivo de propósito: quem importa recebe um registro novo, da própria conta." }),
        regrasDaCampanhaNaFicha() ? el("p.t-mini", { texto: "As regras da mesa da campanha vão no arquivo como operações da própria ficha (substituindo as da campanha naqueles valores), para os números serem os mesmos fora da mesa. O arquivo não dá vínculo nem permissão na campanha." }) : null,
      ],
      botoes: [
        {
          rotulo: "Baixar JSON",
          classe: "r-botao--principal",
          aoClicar: function () { baixar(texto); },
        },
        {
          rotulo: "Copiar",
          aoClicar: async function () {
            try {
              await navigator.clipboard.writeText(texto);
              UI.avisoOk("Copiado.");
            } catch (e) {
              area.select();
              UI.avisoAtencao("Não foi possível copiar sozinho — o texto está selecionado, use Ctrl+C.");
            }
          },
        },
        { rotulo: "Fechar", classe: "r-botao--fantasma" },
      ],
    });
  }
})(window);
