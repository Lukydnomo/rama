/* =====================================================================
   R.A.M.A. — camada de API
   ---------------------------------------------------------------------
   Uma função por operação do servidor, e o token entrando sozinho em
   todas. Nenhuma tela monta corpo de requisição à mão: se uma ação
   nova aparecer, ela nasce aqui.

   O ponto sensível é `repetir`. Uma operação idempotente pode ser
   repetida quando o Apps Script demora a acordar ou tropeça no próprio
   redirecionamento. Uma que CRIA registro não pode: repetir
   "criar_personagem" cria dois personagens.

   Por isso a lista é explícita, e não adivinhada por prefixo do nome da
   ação — nome é fácil de errar, lista é fácil de conferir.
   ===================================================================== */

(function (global) {
  "use strict";

  /* Só o que pode ser repetido sem consequência entra nesta lista.

     Toda leitura entra, por definição. E entram duas gravações, porque
     as duas SUBSTITUEM um valor em vez de acrescentar um registro:
     gravar a mesma foto duas vezes deixa a mesma foto na mesma célula,
     e gravar o mesmo perfil duas vezes deixa o mesmo perfil. Repetir
     não cria nada.

     O que NÃO pode entrar aqui é qualquer ação que CRIE registro —
     criar_personagem repetida cria dois personagens. Essas são
     tentadas uma vez só, e quem chamou decide o que fazer. */
  var IDEMPOTENTES = [
    "ping",
    "sessao",
    "resumo",
    "listar_personagens",
    "ler_personagem",
    "ler_foto",
    /* Compartilhamento (v2.44): as três leituras. */
    "acesso_personagem",
    "listar_compartilhamentos",
    "listar_compartilhados_comigo",
    "listar_homebrew",
    /* A biblioteca de Homebrew (pastas dentro de pastas e favoritos): a
       consulta leve e a prévia do que uma exclusão leva. */
    "biblioteca_homebrew",
    "previa_excluir_homebrew",
    "listar_campanhas",
    "ler_campanha",
    "ler_perfil",
    "listar_desbloqueios",

    "listar_usuarios",
    "listar_personagens_campanha",
    "listar_rolagens",
    "listar_documentos",
    "ler_imagem_documento",
    "listar_notas_mestre",
    "listar_combates",
    "ler_homebrew",
    "ler_imagem_criatura",
    "ler_imagem_do_turno",
    "ler_capa_campanha",
    "sincronizar_campanha",
    "ler_hexatombe",
    "ler_hacking",
    "ler_perigos",
    "ler_viagens",
    "ler_oblivio",
    "ler_vampiro",
    "ler_goblins",
    "ler_brutal",
    "ler_hda",
    "ler_tormenta20",
    "ler_ordem2",
    "ler_planos_evolucao",
    /* Pacotes de Homebrew (v9.6): leituras (o código vai no corpo, nunca no endereço). */
    "listar_pacotes",
    "ler_pacote",
    "ler_imagens_pacote",
    "ler_miniaturas_homebrew",
    "abrir_pacote_codigo",
    "ler_capas_pacotes",

    "salvar_foto",
    /* Imagens da ficha (v9.13): ler e listar; salvar SUBSTITUI pela ref
       que a tela escolheu, e excluir uma ref que já saiu não é erro. */
    "listar_imagens_personagem",
    "ler_imagens_personagem",
    "salvar_imagem_personagem",
    "excluir_imagem_personagem",
    "salvar_perfil",
    /* Console administrativo: só as leituras. Executar e andar um lote são
       tentados uma vez: quem não teve resposta PERGUNTA como terminou, pelo
       identificador da operação (js/admin/console.js). */
    "admin_estado",
    "admin_consultar",
    "admin_sugerir",
    "admin_preparar",
    "admin_operacao",
    /* Tutorial inicial: o servidor devolve a mesma data na repetição. */
    "concluir_tutorial",
    /* Tutorial voluntário: ler; e salvar, que leva rev e operacaoId. */
    "ler_progresso_tutorial",
    "salvar_progresso_tutorial",
    "salvar_imagem_criatura",
    "salvar_imagem_documento",
    "salvar_capa_campanha",

    /* Substitui um valor derivado, e só se a revisão ainda for a mesma:
       repetir grava o mesmo número ou recusa por revisão. */
    "atualizar_resumo_personagem",

    /* Cada lote de operações leva um opId, e o servidor guarda os que já
       aplicou: a segunda chegada do mesmo lote é reconhecida e não é
       aplicada de novo. É isso — e só isso — que põe esta gravação na
       lista. */
    "atualizar_combate",

    /* O mesmo para o Hexatombe (v2.30): o estado leva rev e opId. */
    "salvar_hexatombe",
    /* E para o Hacking (v2.38). */
    "salvar_hacking",
    /* E para os perigos complexos (v2.48). */
    "salvar_perigos",
    /* E para os planos de evolução da Ramificação (v9.5): rev e opId. */
    "salvar_planos_evolucao",
    /* E para os pacotes de Homebrew (v9.6): salvar com rev e opId;
       importar com a revisão da prévia e opId (o recibo de cada entrada
       reconhece a segunda chegada). */
    "salvar_pacote",
    "importar_pacote",
    /* E para a mesa de Oblívio (v3.0): o estado leva rev e opId; cada
       operação leva opId, e o servidor reconhece a segunda chegada pela
       mesa e pelas fichas que ela tocou. */
    "salvar_oblivio",
    "oblivio_operar",
    /* E para a crônica de Vampiro (v5.0): o mesmo esquema. */
    "salvar_vampiro",
    "vampiro_operar",
    /* E para o Covil de Malditos Goblins (v6.0): o mesmo esquema. */
    "salvar_goblins",
    "goblins_operar",
    /* E para a Mesa da Diretora de BRUTAL (v7.0): cada operação leva
       opId, e o servidor reconhece a segunda chegada pelo Thriller. */
    "brutal_operar",
    /* E para a Mesa de Ooo de Hora de Aventura: opId na mesa e em cada
       ficha tocada (com o diário das operações em várias fichas). */
    "hda_operar",
    /* E para a mesa de Tormenta20 (v8.0): salvar com rev e opId; operar
       com opId gravado na mesa e em cada ficha tocada. */
    "salvar_tormenta20",
    "tormenta20_operar",
    /* E para a mesa de Ordem II (v9.0): opId na mesa e em cada ficha
       que a operação muda; rev nas configurações. */
    "ordem2_operar",
    /* E para as viagens de Ordem (Arquivos Secretos 11): cada operação
       leva opId, e o servidor devolve o resultado gravado na repetição
       (as rolagens são do servidor: repetir não rola de novo). */
    "viagem_operar",

    /* registrar_rolagem repete com segurança porque carrega um id
       próprio: o servidor reconhece a segunda chegada e não cria a
       segunda linha. Sem essa chave ela NÃO poderia estar aqui. */
    "registrar_rolagem",

    /* O lote só aceita leitura — a lista de ações permitidas está
       fechada no servidor. Repeti-lo repete leituras. */
    "lote",

    /* Pastas pessoais (v2.26): pôr um personagem numa pasta e dar um
       nome a uma pasta gravam um VALOR — repetir grava o mesmo valor. */
    "mover_personagem",
    "renomear_pasta",
    "mover_homebrew",
    "renomear_pasta_homebrew",
    /* Publicar ou tornar privada grava um VALOR: pedir de novo o que já
       está gravado não muda nada. */
    "visibilidade_homebrew",
  ];

  function podeRepetir(acao) { return IDEMPOTENTES.indexOf(acao) >= 0; }

  /* Criações que levam um id de operação (v2.15). Sem o id, repetir
     criaria dois personagens; COM ele, o servidor reconhece a segunda
     chegada e devolve o personagem que a primeira criou. É o caso da
     importação de uma ficha grande que estoura o prazo do navegador
     enquanto o servidor ainda termina de gravar.

     salvar_personagem e ajustar_personagem também levam id, mas NÃO
     entram aqui: quem os repete é o salvador e a fila, com espera
     crescente e o MESMO pedido — repetir de novo aqui embaixo, com prazo
     curto, só empilharia pedidos iguais na trava do servidor. */
  var REPETIVEIS_COM_CHAVE = {
    criar_personagem: true,
    duplicar_personagem: true,
    /* Copiar uma ficha recebida (v2.44): a segunda chegada do mesmo id
       devolve a cópia que a primeira fez. */
    copiar_personagem: true,
    /* Aplicar ou encerrar um efeito pelo combate (v2.20): o id de
       operação e o id da aplicação fazem a segunda chegada não aplicar
       nada de novo. */
    efeito_personagem: true,
    /* Lançamentos do Hexatombe na ficha (v2.30): id de operação e id
       estável de cada lançamento. */
    lancar_hexatombe: true,
    /* Criar uma pasta (v2.26): a segunda chegada do mesmo id devolve a
       pasta que a primeira criou. */
    criar_pasta: true,
    criar_pasta_homebrew: true,
    /* Um gesto da tela inicial de Personagens (modo Ícones): a segunda
       chegada do mesmo id devolve a organização, sem repetir o gesto. */
    organizar_personagens: true,
    /* O mesmo na biblioteca de Homebrew, inclusive para excluir: a segunda
       chegada devolve o que a primeira fez. */
    organizar_homebrew: true,
    /* Resgatar um código (v2.40): a mesma operação chegando de novo
       devolve a concessão que a primeira fez — nunca concede duas vezes. */
    resgatar_codigo: true,
  };

  function podeRepetirPedido(dados) {
    return podeRepetir(dados.acao) || (!!REPETIVEIS_COM_CHAVE[dados.acao] && !!dados.operacaoId);
  }

  /* Um id por intenção de gravar. Vai no pedido e, se a resposta se
     perder, vai IGUAL na repetição — é por ele que o servidor sabe que
     é a mesma gravação. */
  function novaOperacao() { return "op-" + global.RAMAUtil.uuid(); }

  /* =================================================================
     DEDUPLICAÇÃO DE PEDIDOS EM VOO
     -----------------------------------------------------------------
     Duas partes da mesma tela pedem a mesma coisa ao mesmo tempo. É
     comum: a lista de campanhas serve ao seletor da ficha e ao rótulo
     do topo; o painel do mestre recarrega os personagens enquanto a aba
     de combate faz o mesmo.

     Quando o segundo pedido chega e o primeiro ainda está voando, não
     há motivo para uma segunda viagem — e com vinte pessoas conectadas
     há bom motivo para não fazê-la. O segundo espera o primeiro.

     Três cuidados:

     · só LEITURA entra. Duas gravações iguais podem ser duas intenções
       diferentes, e juntá-las esconderia uma delas;
     · a chave inclui a ação e todos os parâmetros, menos o token. Dois
       pedidos que diferem em um id não são o mesmo pedido;
     · quem chega depois recebe uma CÓPIA. Sem isso, duas telas ficariam
       com o mesmo objeto na mão e a alteração de uma apareceria na
       outra.

     A janela é a do voo, e nada mais: quando a resposta chega, a
     entrada some. Isto não é cache — não guarda resposta para depois,
     não tem validade e não devolve nada desatualizado. Um pedido feito
     um instante depois do anterior terminar vai à rede de novo. */

  var GRAVACOES_REPETIVEIS = {
    concluir_tutorial: true,
    registrar_rolagem: true,
    atualizar_resumo_personagem: true,
    atualizar_combate: true,
    salvar_hexatombe: true,
    salvar_hacking: true,
    salvar_perigos: true,
    salvar_planos_evolucao: true,
    salvar_pacote: true,
    importar_pacote: true,
    salvar_oblivio: true,
    oblivio_operar: true,
    salvar_vampiro: true,
    vampiro_operar: true,
    salvar_goblins: true,
    goblins_operar: true,
    brutal_operar: true,
    hda_operar: true,
    salvar_tormenta20: true,
    tormenta20_operar: true,
    ordem2_operar: true,
    viagem_operar: true,
    visibilidade_homebrew: true,
  };

  var LEITURAS = {};
  IDEMPOTENTES.forEach(function (acao) {
    if (acao.indexOf("salvar_") !== 0 && !GRAVACOES_REPETIVEIS[acao]) LEITURAS[acao] = true;
  });

  /* =================================================================
     OPERAÇÕES EM ANDAMENTO
     -----------------------------------------------------------------
     Toda ida ao servidor passa por post(). É aqui, então, e só aqui,
     que o sistema sabe que está esperando a planilha — e avisa quem
     quiser mostrar isso.

     Cada operação é anunciada duas vezes: quando começa e quando
     termina (bem ou mal). O anúncio traz a ação, se é leitura ou
     gravação, se foi pedida em SEGUNDO PLANO (a sincronização automática,
     que não merece ocupar a tela) e o resumo de tudo o que está em
     andamento.

     Quem escuta decide o que mostrar: a barra de atividade da casca
     (js/ui.js) acende com qualquer operação de primeiro plano, e o selo
     discreto de "Atualizando…" com as de segundo plano. Botões e regiões
     mostram o próprio estado com RAMAUI.ocupar() — o anúncio central não
     substitui o contexto local, só garante que nenhuma espera fique muda.
     ================================================================= */

  var ouvintes = [];
  var emAndamento = {};
  var proximaOperacao = 0;

  function aoOperar(fn) {
    ouvintes.push(fn);
    return function () { ouvintes = ouvintes.filter(function (f) { return f !== fn; }); };
  }

  function resumoDasOperacoes() {
    var saida = { total: 0, primeiroPlano: 0, segundoPlano: 0, gravacoes: 0 };
    Object.keys(emAndamento).forEach(function (id) {
      var op = emAndamento[id];
      saida.total++;
      if (op.segundoPlano) saida.segundoPlano++; else saida.primeiroPlano++;
      if (op.tipo === "gravacao") saida.gravacoes++;
    });
    return saida;
  }

  function anunciar(evento) {
    evento.resumo = resumoDasOperacoes();
    ouvintes.slice().forEach(function (fn) {
      try { fn(evento); } catch (e) { console.error("[R.A.M.A. · api] ouvinte de operação falhou", e); }
    });
    try {
      document.dispatchEvent(new CustomEvent("rama:operacao", { detail: evento }));
    } catch (e) { /* ambiente sem DOM */ }
  }

  var emVoo = {}, semRetorno = [];   /* `semRetorno`: os ids das gravações da campanha sem desfecho */

  function chaveDoPedido(dados) {
    var copia = {};
    Object.keys(dados).sort().forEach(function (k) {
      if (k !== "token") copia[k] = dados[k];
    });
    return JSON.stringify(copia);
  }

  /* Chamada crua: quem precisa de uma ação que ainda não tem função
     própria usa esta, e o token entra do mesmo jeito.

     opcoes.segundoPlano: a operação é uma atualização automática — o
     aviso dela é o selo discreto, nunca a barra de atividade. */
  async function post(corpo, opcoes) {
    var o = opcoes || {};
    var dados = Object.assign({}, corpo);
    if (!dados.token && global.RAMAAuth) {
      var t = global.RAMAAuth.token();
      if (t) dados.token = t;
    }

    /* Outra conta entrou neste navegador, e o token guardado já é o dela: nada
       da campanha aberta nesta página é decidido, nem lido, em nome de outra
       pessoa. A leitura que já estava no ar também não vale mais. */
    var outraConta = function () { return !!(dados.campanhaId && global.RAMAAuth && global.RAMAAuth.contaMudou && global.RAMAAuth.contaMudou()); };
    var MUDOU = { ok: false, erro: "conta_mudou", daCampanha: true };
    if (outraConta() || (dados.acao === "criar_campanha" && global.RAMAAuth && global.RAMAAuth.contaMudou && global.RAMAAuth.contaMudou())) return MUDOU;
    if ((dados.campanhaId && !LEITURAS[dados.acao]) || dados.acao === "criar_campanha") {
      /* Quem continua usando a campanha desistiu de excluí-la. O pedido que
         vai de novo (por uma fila, ou pelo aviso dele) não é um gesto novo, e
         a rolagem conta quando sai, não quando sobe (js/historico.js). */
      var id = dados.operacaoId || dados.opId || "";
      if (dados.campanhaId && ["excluir_campanha", "registrar_rolagem"].indexOf(dados.acao) < 0 && semRetorno.indexOf(id) < 0) superarDecisao(dados.campanhaId, "exclusao");
    }

    var operacao = {
      id: ++proximaOperacao,
      acao: dados.acao,
      tipo: LEITURAS[dados.acao] ? "leitura" : "gravacao",
      segundoPlano: !!o.segundoPlano,
      inicio: Date.now(),
    };

    emAndamento[operacao.id] = operacao;
    anunciar({ fase: "inicio", operacao: operacao });

    var r;
    try {
      r = await postSemAnuncio(dados);
      if (LEITURAS[dados.acao] && outraConta()) r = MUDOU;
      if (id) semRetorno = semRetorno.filter(function (x) { return x !== id; }).concat(semResposta(r) || (r && r.erro === "ocupado") ? id : []).slice(-100);
      return r;
    } finally {
      delete emAndamento[operacao.id];
      anunciar({ fase: "fim", operacao: operacao, ok: !!(r && r.ok), erro: r ? r.erro : "sem_resposta" });
    }
  }

  async function postSemAnuncio(dados) {
    if (!LEITURAS[dados.acao]) return enviar(dados);

    var chave = chaveDoPedido(dados), junta = juntando;

    /* Quem junta está atrás do que ACABOU de mudar: a leitura que já estava no
       ar pode ter saído antes da mudança, e não serve. */
    var igual = junta ? junta.promessas[chave] : emVoo[chave];
    if (igual) {
      var r0 = await igual;
      return global.RAMAUtil.copiar(r0);
    }

    var promessa = junta && JUNTAVEIS[dados.acao]
      ? new Promise(function (resolver) { junta.lista.push({ dados: dados, resolver: resolver }); })
      : enviar(dados);
    if (junta) junta.promessas[chave] = promessa;
    emVoo[chave] = promessa;

    try {
      return await promessa;
    } finally {
      if (emVoo[chave] === promessa) delete emVoo[chave];
    }
  }

  /* =================================================================
     LEITURAS JUNTAS
     -----------------------------------------------------------------
     juntas(fn): as leituras que `fn` pedir, antes de devolver o controle,
     vão numa requisição só (a ação `lote`). Quem pediu não percebe: cada
     uma tem a própria resposta, com o próprio erro, e continua anunciada
     por si. Nada espera por companhia: uma leitura sozinha vai como sempre
     foi, e a que `fn` só pedir depois de uma espera vai por conta própria.

     Só o que a sincronização da campanha busca, e só leitura pura. As das
     mesas dos sistemas ficam de fora: a de BRUTAL pode completar uma marca
     que falta numa ficha, e isso é gravar. Pedidas aqui, elas vão cada uma na
     própria requisição, e também não aproveitam a que já estava no ar. O
     servidor aceita até 8 por vez.
     ================================================================= */
  var JUNTAVEIS = { listar_personagens_campanha: true, listar_combates: true, listar_documentos: true, listar_rolagens: true };
  var juntando = null;

  function juntas(fn) {
    if (juntando) return fn();
    var esta = juntando = { lista: [], promessas: {} };
    try { return fn(); } finally {
      juntando = null;
      if (esta.lista.length) mandarJuntas(esta.lista);
    }
  }

  async function mandarJuntas(lista) {
    function sozinha(x) { enviar(x.dados).then(x.resolver, function () { x.resolver({ ok: false, erro: "sem_resposta" }); }); }
    if (lista.length < 2 || !servidorAceitaLote) { lista.forEach(sozinha); return; }

    var token = lista[0].dados.token, respostas;
    try {
      respostas = await respostasDoLote(lista.map(function (x) {
        var d = Object.assign({}, x.dados);
        delete d.token;
        return d;
      }), function (corpo) { return enviar(token ? Object.assign({ token: token }, corpo) : corpo); });
    } catch (e) { respostas = []; }

    lista.forEach(function (x, i) {
      var r = respostas[i] || { ok: false, erro: "sem_resposta" };
      /* Um servidor antigo, que não conhece o lote ou esta ação nele. */
      if (r.erro === "acao_desconhecida") sozinha(x); else x.resolver(r);
    });
  }

  /* =================================================================
     DEMONSTRAÇÃO (tutorial e Ajuda)
     -----------------------------------------------------------------
     Enquanto uma ficha de demonstração está aberta, nada do que se
     pratica nela pode chegar à planilha, à biblioteca, ao histórico da
     mesa nem às integrações. A trava fica AQUI, no único caminho até a
     rede: passam leituras, o logout, a conclusão do tutorial inicial e o
     progresso dos tutoriais voluntários (ficha de exercício, que não é
     personagem); qualquer outra ação volta na hora com o erro
     "demonstracao", sem viajar. */
  var demonstracao = false;

  var GRAVACOES_DA_DEMONSTRACAO = { logout: true, concluir_tutorial: true, salvar_progresso_tutorial: true };

  function permitidaNaDemonstracao(dados) {
    var acao = dados && dados.acao;
    if (GRAVACOES_DA_DEMONSTRACAO[acao] === true) return true;
    if (acao === "lote") return (dados.pedidos || []).every(function (p) { return p && LEITURAS[p.acao]; });
    return !!LEITURAS[acao];
  }

  function modoDemonstracao(ligado) {
    if (ligado !== undefined) demonstracao = !!ligado;
    return demonstracao;
  }

  /* A hora do servidor na última resposta que esta página recebeu (0: nenhuma,
     ou um backend que ainda não a manda). */
  var horaDeLa = 0, referencia = null;
  function horaDoServidor() { return horaDeLa; }
  /* Que horas são lá agora, sem depender de acertarem o relógio daqui: uma hora
     ouvida, mais o que passou desde então. Erra para antes (a viagem da resposta
     não conta, e um aparelho que dormiu também não), nunca para depois; por isso
     a referência é a resposta que chegou com menos atraso. */
  function agoraNoServidor() {
    return referencia ? referencia.hora + Math.max(0, Math.floor(Math.min(passaram(referencia.p), Date.now() - referencia.d))) : 0;
  }

  async function enviar(dados) {
    if (demonstracao && !permitidaNaDemonstracao(dados)) return { ok: false, erro: "demonstracao" };
    var r = await global.RAMARede.postar(dados, { repetir: podeRepetirPedido(dados) });
    if (r && r.hora > horaDeLa) horaDeLa = r.hora;
    if (r && r.hora > agoraNoServidor()) referencia = { hora: r.hora, p: passaram(0), d: Date.now() };

    /* Sessão morta é assunto de autenticação, não de tela: quem
       descobre avisa o RAMAAuth, que limpa e leva ao portão. Sem isto
       cada página precisaria repetir esse tratamento. */
    if (r && !r.ok && ehErroDeSessao(r.erro) && global.RAMAAuth) {
      global.RAMAAuth.aoPerderSessao(r.erro);
    }

    return r || { ok: false, erro: "sem_resposta" };
  }

  function ehErroDeSessao(erro) {
    return erro === "sessao" || erro === "expirada" || erro === "inativo" || erro === "sem_token";
  }

  /* =================================================================
     SESSÃO
     ================================================================= */

  function login(usuario, senha) {
    /* Login pode repetir: uma senha errada volta como resposta de
       verdade e para na primeira tentativa. Só o tropeço do Google —
       que não chega a contar tentativa — é repetido. */
    return global.RAMARede.postar(
      { acao: "login", usuario: usuario, senha: senha },
      { repetir: true }
    );
  }

  /* =================================================================
     LOTE
     -----------------------------------------------------------------
     Várias leituras numa requisição só.

     O ganho não é de planilha, é de latência: cada chamada ao Apps
     Script paga o custo de partida do contêiner, e abrir uma ficha
     pedia quatro chamadas em duas ondas. Juntas, pagam uma partida e
     validam a sessão uma vez.

     Devolve SEMPRE um array do mesmo tamanho da lista de pedidos, na
     mesma ordem. Se o lote inteiro falhar — sessão vencida, servidor
     fora —, cada posição recebe esse mesmo erro, para quem chamou
     tratar cada resposta do mesmo jeito que trataria a avulsa.

     O servidor só aceita leitura aqui. Gravação continua indo uma a
     uma, porque uma falha no meio de um lote de gravações deixaria
     metade aplicada e não há como desfazer.

     O LOTE É OTIMIZAÇÃO, NÃO REQUISITO
     -----------------------------------------------------------------
     O site e o Apps Script são publicados separadamente, e nada garante
     que estejam na mesma versão. Um servidor mais antigo não conhece
     esta ação e responde `acao_desconhecida`.

     Quando isso acontece, o lote não pode ser um beco sem saída: quem
     chamou precisa conseguir fazer do jeito antigo. Por isso a
     descoberta fica guardada, e a partir da primeira recusa o lote
     responde na hora, sem gastar outra viagem para ouvir o mesmo não.

     A memória dura o tempo desta página, e não mais. Guardá-la no
     navegador pouparia uma chamada por tela abrida enquanto o servidor
     estiver desatualizado, ao custo de o site continuar no caminho
     lento depois de o Apps Script ser atualizado — até alguém fechar a
     aba. Entre gastar uma viagem por página num estado que é
     temporário e ficar preso nele depois de resolvido, a escolha é a
     primeira. */
  var servidorAceitaLote = true;

  function semLote(lista) {
    return lista.map(function () { return { ok: false, erro: "acao_desconhecida" }; });
  }

  async function lote(pedidos) {
    var lista = pedidos || [];
    if (!lista.length) return [];
    if (!servidorAceitaLote) return semLote(lista);
    return respostasDoLote(lista, post);
  }

  async function respostasDoLote(lista, mandar) {
    var r = await mandar({ acao: "lote", pedidos: lista });

    if (r && !r.ok && r.erro === "acao_desconhecida") {
      servidorAceitaLote = false;
      global.RAMARede.registrar("aviso",
        "Este servidor não conhece a ação 'lote' — seguindo com chamadas avulsas. " +
        "Atualize a implantação do Apps Script para as telas abrirem numa viagem só.");
      return semLote(lista);
    }

    if (!r || !r.ok || !r.dados || !Array.isArray(r.dados.respostas)) {
      var erro = { ok: false, erro: (r && r.erro) || "sem_resposta" };
      return lista.map(function () { return Object.assign({}, erro); });
    }

    var respostas = r.dados.respostas;
    return lista.map(function (pedido, i) {
      return respostas[i] || { ok: false, erro: "sem_resposta" };
    });
  }

  function sessao(token) { return post({ acao: "sessao", token: token }); }
  function logout(token) { return post({ acao: "logout", token: token }); }
  function ping() { return post({ acao: "ping" }); }

  /* =================================================================
     PANORAMA
     ================================================================= */

  function resumo() { return post({ acao: "resumo" }); }

  /* =================================================================
     PERSONAGENS
     -----------------------------------------------------------------
     A listagem devolve só o cabeçalho de cada registro (nome, campanha,
     datas) — nunca a ficha inteira. Trinta fichas completas numa
     resposta seria megabytes para desenhar uma lista de nomes.
     ================================================================= */

  function listarPersonagens(opcoes) { return post({ acao: "listar_personagens" }, opcoes); }

  function lerPersonagem(id) {
    return post({ acao: "ler_personagem", personagemId: id });
  }

  /* Criar uma ficha (importar também é criar). `gravacao`: o objeto de UMA
     criação, ou o `retomar` do aviso dela (ver salvarHomebrew). Sem resposta,
     repetir com o mesmo objeto retoma a mesma, e o servidor devolve a ficha
     que ela já tiver criado, como está agora; com outra conta no navegador,
     nada sai. Os dados têm de ser os mesmos da primeira vez: quem cuida disso
     nas janelas de criação é RAMAUI.criacaoDeFicha. */
  async function criarPersonagem(dados, gravacao) {
    var inicio = comecar(gravacao), g = inicio.g;
    if (inicio.recusa) return inicio.recusa;
    if (!g.operacao) g.operacao = novaOperacao();
    return enviarUmaVez(g, { acao: "criar_personagem", dados: dados, operacaoId: g.operacao });
  }

  /* A rev é obrigatória: é ela que impede sobrescrever em silêncio o
     que outro aparelho gravou enquanto esta tela estava aberta.

     `operacaoId` identifica ESTA gravação. O salvador manda o mesmo id
     quando repete o mesmo pedido depois de uma falha de rede: se o
     servidor já tinha gravado, ele responde que deu certo em vez de
     aplicar de novo — ou de acusar um conflito com a própria gravação. */
  function salvarPersonagem(id, rev, dados, operacaoId) {
    var corpo = { acao: "salvar_personagem", personagemId: id, rev: rev, dados: dados };
    if (operacaoId) corpo.operacaoId = operacaoId;
    return post(corpo);
  }

  function excluirPersonagem(id) {
    return post({ acao: "excluir_personagem", personagemId: id });
  }

  /* Pastas da página Personagens (v2.26). Só o dono; o servidor confere
     pasta e personagem contra a sessão. */
  function criarPasta(nome, operacaoId) {
    return post({ acao: "criar_pasta", nome: nome, operacaoId: operacaoId || novaOperacao() });
  }
  function renomearPasta(pastaId, nome) {
    return post({ acao: "renomear_pasta", pastaId: pastaId, nome: nome });
  }
  function excluirPasta(pastaId) {
    return post({ acao: "excluir_pasta", pastaId: pastaId });
  }
  /* pastaId nulo: Sem pasta. */
  function moverPersonagem(personagemId, pastaId, operacaoId) {
    return post({ acao: "mover_personagem", personagemId: personagemId, pastaId: pastaId || null, operacaoId: operacaoId || novaOperacao() });
  }

  /* Um gesto da tela inicial (js/ordem-manual.js diz os pedidos): reposicionar,
     trocar de pasta, criar pasta com dois ou excluir a pasta. A resposta,
     também a de recusa, traz a organização inteira de agora. `vista` é a
     ordem que a tela mostrava, usada só na primeira organização da conta.
     `viu` é a marca da organização que estava na tela: é por ela que o
     servidor sabe se outra tela moveu o mesmo item depois. */
  function organizarPersonagens(pedido, operacaoId, vista, opcoes, viu) {
    var corpo = { acao: "organizar_personagens", pedido: pedido, operacaoId: operacaoId || novaOperacao() };
    if (vista && vista.length) corpo.vista = vista;
    if (viu) corpo.viu = viu;
    return post(corpo, opcoes);
  }

  /* `gravacao`: como em criarPersonagem e copiarPersonagem. */
  async function duplicarPersonagem(id, gravacao) {
    var inicio = comecar(gravacao), g = inicio.g;
    if (inicio.recusa) return inicio.recusa;
    if (!g.operacao) g.operacao = novaOperacao();
    return enviarUmaVez(g, { acao: "duplicar_personagem", personagemId: id, operacaoId: g.operacao });
  }

  /* =================================================================
     COMPARTILHAMENTO DE FICHAS (v2.44)
     -----------------------------------------------------------------
     O dono lê e salva a lista de acessos de uma ficha (com a versão que
     leu, para duas janelas não se sobrescreverem); quem recebeu lista as
     fichas compartilhadas com ele, pergunta o próprio acesso (a vigia da
     ficha aberta) e copia para a própria biblioteca.
     ================================================================= */

  function listarCompartilhamentos(personagemId) {
    return post({ acao: "listar_compartilhamentos", personagemId: personagemId });
  }

  /* acessos: [{ userId, papel: "editor" | "leitor" }] — a lista inteira. */
  function salvarCompartilhamentos(personagemId, versao, acessos) {
    return post({ acao: "salvar_compartilhamentos", personagemId: personagemId, versao: versao, acessos: acessos });
  }

  function listarCompartilhadosComigo(opcoes) {
    return post({ acao: "listar_compartilhados_comigo" }, opcoes);
  }

  /* A pergunta leve da ficha aberta: revisão e capacidades atuais. */
  function acessoPersonagem(personagemId) {
    return post({ acao: "acesso_personagem", personagemId: personagemId }, { segundoPlano: true });
  }

  /* `gravacao`: o objeto de UMA cópia, ou o `retomar` do aviso dela (ver
     salvarHomebrew). Repetir com o mesmo não faz a segunda; depois de
     concluída (`encerrada`), quem copia de novo traz outro. */
  async function copiarPersonagem(personagemId, gravacao) {
    var inicio = comecar(gravacao), g = inicio.g;
    if (inicio.recusa) return inicio.recusa;
    if (!g.operacao) g.operacao = novaOperacao();
    return enviarUmaVez(g, { acao: "copiar_personagem", personagemId: personagemId, operacaoId: g.operacao });
  }

  /* A foto anda fora da ficha, e por um motivo prático: ela é o campo
     mais pesado do registro e o que menos muda. Junto no fichaJson,
     cada tecla digitada numa anotação reenviaria a imagem inteira. */
  async function lerFoto(id) {
    var r = await post({ acao: "ler_foto", personagemId: id });
    fotoLida(id, r);
    return r;
  }

  /* Várias fotos numa viagem (v2.16). As listagens passaram a devolver
     só a VERSÃO de cada foto; quem desenha os cartões pede aqui as que
     ainda não tem — ver js/imagens.js. O servidor devolve só as que a
     conta alcança, e quem não aparecer na resposta é quem não tem foto
     ou não pode ser visto. */
  function lerFotos(ids) {
    return post({ acao: "ler_fotos", personagemIds: ids });
  }

  function lerAvatares(ids) {
    return post({ acao: "ler_avatares", userIds: ids });
  }

  function lerCapas(ids) {
    return post({ acao: "ler_capas", campanhaIds: ids });
  }

  /* A FOTO TROCADA OU TIRADA PELA FICHA
     Cada escolha é uma decisão: leva quando foi feita (na hora do servidor), a
     versão que esta página conhecia e uma identificação. A repetição, sozinha
     (js/rede.js) ou por um toque, vai com as mesmas. Se outra tela decidiu
     depois, volta `foto_mudou`, com a foto de agora em `dados.imagem`, e escolher
     de novo já é outra decisão.

       versao      a que esta página conhece ("": nenhuma, ou não leu)
       pendente    a decisão que ainda não teve desfecho
       minhas      as desta página que ficaram sem resposta
       feitas      quantas decisões saíram; `certa`, a mais nova que entrou */
  var fotos = {};
  function fotoDaPagina(id) { return fotos[id] || (fotos[id] = { conta: contaDaPagina(), versao: "", pendente: null, minhas: [], feitas: 0, certa: 0 }); }
  /* A resposta de `ler_foto`. A que chega atrasada não volta a versão. */
  function fotoLida(id, r) {
    if (!r || !r.ok || !r.dados) return;
    var g = fotoDaPagina(id), v = r.dados.versao || "";
    if (instante(v) >= instante(g.versao)) g.versao = v;
  }
  /* Só até os milésimos: o resto é a marca da escolha, e o navegador erraria a
     conta com ela (instanteDe, no backend). */
  function instante(v) { return Date.parse(String(v).replace(/(\.\d{3})\d+Z$/, "$1Z")) || 0; }

  async function salvarFoto(id, imagem) {
    if (demonstracao) return { ok: false, erro: "demonstracao" };
    var g = fotoDaPagina(id), A = global.RAMAAuth;
    if ((A && A.contaMudou && A.contaMudou()) || g.conta !== contaDaPagina()) return { ok: false, erro: "conta_mudou" };
    if (!g.pendente || g.pendente.imagem !== imagem) {
      if (g.pendente) g.minhas = g.minhas.concat(g.pendente.operacao).slice(-8);
      g.pendente = { imagem: imagem, operacao: novaOperacao(), quando: agoraNoServidor(), base: g.versao, numero: ++g.feitas };
    }
    var d = g.pendente;
    var r = (await post({ acao: "salvar_foto", personagemId: id, imagem: imagem, base: d.base, operacaoId: d.operacao, escolhidaEm: d.quando, minhas: g.minhas })) || { ok: false, erro: "sem_resposta" };
    /* Uma escolha mais nova desta página já entrou, ou é ela que responde. */
    if (d.numero < g.certa || (!r.ok && g.pendente !== d)) return superada();
    if (r.ok) {
      g.certa = d.numero;
      if (r.versao) g.versao = r.versao;
      if (g.pendente === d) { g.pendente = null; g.minhas = []; }
      return r;
    }
    if (r.erro !== "foto_mudou") return r;
    g.pendente = null; g.minhas = [];
    var nova = await lerFoto(id);
    if (g.pendente) return superada();
    return Object.assign({}, r, { dados: nova.ok && nova.dados ? { imagem: nova.dados.imagem || "" } : null });
  }
  /* Há uma escolha sem desfecho? Então a que está na tela pode já não ser a
     gravada, e escolhê-la de novo também é uma decisão. */
  function fotoEmDuvida(id) { return !!(fotos[id] && fotos[id].pendente); }

  /* A foto que acompanha uma criação. Repetir não a grava duas vezes, e o
     servidor não a põe por cima do que outra tela decidiu depois
     (`foto_mudou`). `conta` é a que criou a ficha: com outra no navegador,
     nada sai. */
  function salvarFotoDaCriacao(id, imagem, conta) {
    var inicio = comecar({ conta: conta });
    if (inicio.recusa) return Promise.resolve(inicio.recusa);
    return post({ acao: "salvar_foto", personagemId: id, imagem: imagem, soSeNaoHouver: true });
  }

  /* Imagens da ficha (v9.13): retratos e anotações, fora do fichaJson.
     A ficha guarda as refs; a imagem vem por ref, quando aparece. */
  function listarImagensPersonagem(id, tipo) {
    return post({ acao: "listar_imagens_personagem", personagemId: id, tipo: tipo || "" });
  }
  function lerImagensPersonagem(id, refs) {
    return post({ acao: "ler_imagens_personagem", personagemId: id, refs: refs });
  }
  /* dados: { ref, tipo, nome, alvo, imagem? } — sem imagem, só renomeia. */
  function salvarImagemPersonagem(id, dados) {
    return post(Object.assign({ acao: "salvar_imagem_personagem", personagemId: id }, dados));
  }
  function excluirImagemPersonagem(id, refs) {
    return post({ acao: "excluir_imagem_personagem", personagemId: id, refs: [].concat(refs) });
  }

  /* =================================================================
     HOMEBREW
     ================================================================= */

  /* escopo: "meus" (padrão), "publicos" ou "todos". O padrão é o mais
     restrito de propósito — quem não pediu conteúdo alheio não recebe. */
  /* opcoes.tipos: só estes tipos (ex.: os de item, sem habilidades nem
     criaturas). O servidor filtra antes de ler o conteúdo; um servidor
     antigo ignora o campo, e por isso quem chama filtra de novo. */
  function listarHomebrew(opcoes) {
    var o = opcoes || {};
    var corpo = { acao: "listar_homebrew", escopo: o.escopo || "meus", tipo: o.tipo || "" };
    if (Array.isArray(o.tipos) && o.tipos.length) corpo.tipos = o.tipos;
    /* resumo (v2.28): só o que uma LISTA desenha — a ficha inteira vem
       depois, por ler_homebrew, quando alguém escolhe. */
    if (o.resumo) corpo.resumo = true;
    /* A página Homebrew pede também as pastas da conta: vêm em
       `organizacao`, fora dos registros. */
    if (o.comOrganizacao) corpo.comOrganizacao = true;
    return post(corpo, o.segundoPlano ? { segundoPlano: true } : undefined);
  }

  /* Criar com a resposta perdida não pode criar duas vezes. `gravacao` é o
     objeto de UMA intenção de criar: um editor aberto, um clique em
     Duplicar, um arquivo na janela de Importar. Ele guarda o id da operação
     e o número da tentativa, que só sobe quando o rascunho muda: é o que
     diz ao servidor qual versão é a mais nova, chegue em que ordem chegar.

     Repetir é passar o MESMO objeto (o botão do editor, "Tentar de novo").
     Sem ele, ou com outro, é outra criação, ainda que o conteúdo seja
     igual: nada aqui compara conteúdos para adivinhar a intenção. Não entra
     na repetição automática da rede: um servidor antigo criaria outra.

     EDITAR leva a versão que a pessoa abriu (`registro`). Se a criação já é
     outra, o servidor não grava e devolve `homebrew_editado`; salvar de novo
     com o mesmo objeto põe esta versão no lugar da que ele acabou de
     mostrar. E a visibilidade só vai quando foi trocada neste editor:
     guardar um texto não publica de novo o que outra tela tornou privado.

     Um registro que NÃO foi aberto da biblioteca é novo, tenha id ou não: o
     ritual e a habilidade já nascem na página com um, que só vale nela. Esse
     id não vai; os de dentro (versões, ações, efeitos) vão, como vieram.

     DA FICHA (`gravacaoDaFicha`) vai a cópia que mora nela, e ninguém abriu a
     da biblioteca. Então pergunta-se antes qual é a versão de agora, e é
     sobre essa que se guarda: um clique troca o que está lá, e repetir o
     mesmo clique nunca troca o que veio depois dele.

     EXCLUÍDA em outra tela (`homebrew_excluido`), nada volta: gravar de novo
     com o mesmo objeto faz outra criação, e privada. Só quando ela já não
     estava lá ANTES do clique é que a ficha faz a nova sem perguntar.

       pastaId    a pasta em que a criação nasce (vai no mesmo pedido)
       daFicha    quem guarda é uma ficha, com a própria cópia
       resposta   a última resposta que chegou
       vez        o que faz um aviso antigo deixar de valer (ver `superar`)

     Na resposta, `outra` diz que o que estava aberto não existe mais e o que
     entrou é uma criação nova. */
  function contaDaPagina() {
    var A = global.RAMAAuth, agente = A && A.agente && A.agente();
    return (agente && agente.id) || "";
  }
  function gravacaoDe(aoSalvar, registro) {
    var g = { pastaId: (aoSalvar && aoSalvar.pastaId) || "", conta: contaDaPagina() };
    if (registro && registro.id) { g.base = registro.atualizadoEm || ""; g.visibilidade = registro.visibilidade; }
    if (aoSalvar) aoSalvar.gravacao = g;
    return g;
  }
  /* `chave`: a ficha e o que dela se guarda. Um envio no ar, ou que ficou sem
     resposta, é retomado pelo próximo clique; com uma pergunta aberta (mudou
     ou saiu de lá), o clique pergunta de novo, sobre como está agora; depois
     de concluído, é outra decisão. */
  var daFicha = {};
  function gravacaoDaFicha(chave) {
    var g = daFicha[chave], conta = contaDaPagina();
    if (!g || g.encerrada || g.conta !== conta) {
      if (g) superar(g);
      g = daFicha[chave] = { daFicha: true, conta: conta, clique: { p: passaram(0), d: Date.now() } };
    }
    return g;
  }
  /* Quantos ms desde `inicio`, sem depender de acertarem o relógio. */
  function passaram(inicio) { return (global.performance && global.performance.now ? global.performance.now() : Date.now()) - inicio; }

  /* O servidor não chegou a responder: o pedido pode ter sido atendido. */
  function semResposta(r) { return !(r && r.ok) && ["sem_conexao", "prazo", "sem_resposta", "servidor_falhou"].indexOf((r && r.erro) || "sem_resposta") >= 0; }

  /* UM AVISO VALE PARA O QUE ELE MOSTROU. Uma gravação guarda a `vez`, que
     muda a cada envio e a cada desfecho. A resposta que pede alguma coisa a
     quem guardou traz `retomar`: a gravação, a vez em que o aviso nasceu e se
     o botão dele DECIDE (pôr a da ficha por cima, fazer outra). É isso que o
     botão devolve no lugar da gravação. Se a vez já é outra, nada sai daqui,
     e a resposta vem com `superada`, que não se mostra. Não basta o aviso
     sumir da tela: quem perdeu a validade foi o que ele autorizava. */
  function superar(g) {
    var fechar = g.avisos || [];
    g.avisos = [];
    g.vez = (g.vez || 0) + 1;
    fechar.forEach(function (f) { f(); });
    return g.vez;
  }
  /* O aviso de uma resposta fecha quando ela deixa de valer. */
  function aoSuperar(retomar, fechar) {
    if (retomar.vez !== retomar.de.vez) fechar();
    else retomar.de.avisos.push(fechar);
  }
  /* A pessoa fechou uma pergunta sem responder: o próximo clique de quem
     guarda é outra decisão. (Fechar “Tentar de novo” não encerra o envio.) */
  function dispensar(retomar) {
    if (!retomar.decide || retomar.vez !== retomar.de.vez) return;
    superar(retomar.de);
    retomar.de.encerrada = true;
  }
  function superada() { return { ok: false, erro: "superada", superada: true, ignorado: true }; }
  var DECIDIR = ["homebrew_alterado", "homebrew_excluido", "homebrew_editado"];
  function pedeDecisao(r) { return !r.ok && DECIDIR.indexOf(r.erro) >= 0; }
  function comRetomar(g, r) {
    if (r.ok) return r;
    if (!g.vez) superar(g);
    return Object.assign({}, r, { retomar: { de: g, vez: g.vez, decide: !!g.daFicha && pedeDecisao(r) } });
  }
  /* `gravacao`: a própria, ou o `retomar` de um aviso. */
  function comecar(gravacao) {
    var pedido = gravacao && gravacao.de ? gravacao : null, g = pedido ? pedido.de : gravacao || {};
    var A = global.RAMAAuth, conta = contaDaPagina();
    if (pedido && pedido.vez !== g.vez) return { recusa: superada() };
    if ((A && A.contaMudou && A.contaMudou()) || (g.conta && g.conta !== conta)) return { recusa: comRetomar(g, { ok: false, erro: "conta_mudou" }) };
    g.conta = conta;
    g.encerrada = false;
    return { g: g, vez: superar(g), decide: !!(pedido && pedido.decide) };
  }
  /* Manda e diz o que a resposta quer dizer para ESTA gravação. Quem conclui
     é a primeira resposta do envio mais novo; as outras (de um clique
     anterior, ou que chegaram depois) não mudam nem mostram nada. Enquanto
     algum envio não tiver desfecho conhecido, a operação continua a mesma. */
  async function enviarUmaVez(g, corpo) {
    g.noAr = (g.noAr || 0) + 1;
    var r = (await post(corpo)) || { ok: false, erro: "sem_resposta" };
    g.noAr--;
    if (g.operacao !== corpo.operacaoId) return superada();
    var perdeu = semResposta(r), doUltimo = g.tentativa === corpo.tentativa;
    if (perdeu) g.incerta = true;
    if (perdeu || !doUltimo) {
      if (g.noAr || !g.incerta) return superada();
      return comRetomar(g, Object.assign({}, perdeu ? r : { ok: false }, { erro: (perdeu && r.erro) || "sem_resposta", gravacaoIncerta: true }));
    }
    superar(g);
    if (r.ok || pedeDecisao(r)) { g.operacao = ""; g.incerta = false; }
    g.resposta = r;
    if (r.ok) { r.tentativa = corpo.tentativa; g.encerrada = true; return r; }
    /* Recusado agora, com um envio anterior ainda sem desfecho. */
    if (g.incerta) return comRetomar(g, r.erro === "ocupado" ? Object.assign({}, r, { gravacaoIncerta: true }) : r);
    g.encerrada = !pedeDecisao(r);
    return comRetomar(g, r);
  }

  async function salvarHomebrew(registro, gravacao) {
    var inicio = comecar(gravacao), g = inicio.g;
    if (inicio.recusa) return inicio.recusa;

    var aberta = registro.id && (g.daFicha || g.base !== undefined) ? String(registro.id) : "", recusa = null;
    /* Há uma pergunta à espera, e quem mandou não foi o botão dela: pergunta-se
       de novo, sobre como está agora. */
    if (g.decidir && !inicio.decide) recusa = await perguntarDeNovo(aberta, g);
    else if (aberta && !g.base && !g.nova) recusa = await perguntarVersao(aberta, g);
    if (g.vez !== inicio.vez) return superada();
    if (recusa) return perguntar(g, recusa);
    g.decidir = null;
    var dados = Object.assign({}, registro), editando = !!aberta && !g.nova;
    if (!editando) delete dados.id;
    if (g.nova) dados.visibilidade = "privado";
    else if (editando && dados.visibilidade === g.visibilidade) delete dados.visibilidade;

    if (!g.operacao) { g.operacao = novaOperacao(); g.tentativa = 0; g.texto = null; }
    /* O id e as datas do topo são do servidor; o resto é o rascunho. */
    var texto = JSON.stringify(dados, function (k, v) { return this === dados && /^(id|criadoEm|atualizadoEm)$/.test(k) ? undefined : v; });
    if (texto !== g.texto) { g.texto = texto; g.tentativa++; g.dados = JSON.parse(JSON.stringify(dados)); }
    var corpo = { acao: "salvar_homebrew", dados: g.dados, operacaoId: g.operacao, tentativa: g.tentativa };
    if (g.pastaId) corpo.pastaId = g.pastaId;
    if (editando) corpo.base = g.base;

    var r = await enviarUmaVez(g, corpo);
    if (r.superada || r.gravacaoIncerta) return r;
    if (!r.ok && !pedeDecisao(r)) return r;
    if (editando && r.dados && r.dados.atualizadoEm) g.base = r.dados.atualizadoEm;
    if (r.ok && editando && dados.visibilidade !== undefined) g.visibilidade = dados.visibilidade;
    g.nova = r.erro === "homebrew_excluido";
    if (r.ok && aberta && r.dados && String(r.dados.id) !== aberta) r.outra = true;
    return r.ok ? r : perguntar(g, r);
  }
  /* A pergunta fica guardada na gravação da ficha até alguém responder. (Num
     editor aberto, quem responde é o botão de salvar dele.) */
  function perguntar(g, r) {
    if (g.daFicha && pedeDecisao(r)) g.decidir = r;
    return comRetomar(g, r);
  }

  /* A versão de agora, sem o conteúdo. Dois cliques seguidos perguntam uma
     vez só. */
  function lerVersao(id, g) {
    if (!g.pergunta) {
      g.pergunta = post({ acao: "ler_homebrew", homebrewId: id, versao: true }).then(function (r) { g.pergunta = null; return r || { ok: false, erro: "sem_resposta" }; });
    }
    return g.pergunta;
  }

  /* Qual é a versão de agora da criação que vai receber uma cópia que não
     saiu dela? Sem resposta, nada é enviado. → a recusa, ou nada.

     A pergunta repetida pode já encontrar o que veio DEPOIS do clique: a
     idade da versão, contada no relógio do servidor, diz se ela é mais nova
     que a decisão. Na dúvida, quem decide é a pessoa. */
  async function perguntarVersao(id, g) {
    var deNovo = g.semVersao, r = await lerVersao(id, g);
    var d = r.ok ? r.dados || {} : null;
    if (!d && r.erro !== "nao_encontrado") { g.semVersao = true; return r; }
    g.semVersao = false;
    if (d && d.meu !== false) {
      g.base = d.atualizadoEm;
      var c = deNovo && g.clique, idade = Date.parse(d.agora) - Date.parse(d.atualizadoEm);
      if (!c || !(idade <= Math.max(passaram(c.p), Date.now() - c.d))) return null;
      return { ok: false, erro: "homebrew_editado", dados: d };
    }
    g.nova = true;
    /* A de outra conta é só de onde a cópia veio: guardar faz a desta. */
    if (d || (g.daFicha && !deNovo)) return null;
    return { ok: false, erro: "homebrew_excluido" };
  }
  /* A mesma pergunta, sobre como a criação está agora. A que foi excluída não
     volta, e a cópia que mudou continua sendo outra: essas não mudam. */
  async function perguntarDeNovo(id, g) {
    if (!id || g.decidir.erro !== "homebrew_editado") return g.decidir;
    var r = await lerVersao(id, g);
    if (r.ok) { g.base = r.dados.atualizadoEm; return { ok: false, erro: "homebrew_editado", dados: r.dados }; }
    if (r.erro !== "nao_encontrado") return r;
    g.nova = true;
    return { ok: false, erro: "homebrew_excluido" };
  }

  /* `visto` (opcional): o `atualizadoEm` do que a pessoa tinha na frente ao
     decidir. Se a criação já é outra, nada muda: `homebrew_editado`. */
  function excluirHomebrew(id, visto) {
    return post(comVisto({ acao: "excluir_homebrew", homebrewId: id }, visto));
  }
  function comVisto(corpo, visto) {
    if (visto !== undefined && visto !== null) corpo.visto = visto;
    return corpo;
  }

  /* As pastas da biblioteca: da conta, separadas das de Personagens. */
  function criarPastaHomebrew(nome, operacaoId) {
    return post({ acao: "criar_pasta_homebrew", nome: nome, operacaoId: operacaoId || novaOperacao() });
  }
  function renomearPastaHomebrew(pastaId, nome, visto) {
    return post(comVisto({ acao: "renomear_pasta_homebrew", pastaId: pastaId, nome: nome }, visto));
  }
  function excluirPastaHomebrew(pastaId, visto) {
    return post(comVisto({ acao: "excluir_pasta_homebrew", pastaId: pastaId }, visto));
  }
  function moverHomebrew(homebrewId, pastaId) {
    return post({ acao: "mover_homebrew", homebrewId: homebrewId, pastaId: pastaId || null });
  }

  /* A biblioteca de Homebrew (backend/HomebrewBiblioteca.gs).
       area "minha" (padrão)  as criações da conta e as que ela favoritou,
                              em versão leve, com a organização inteira
       area "publicas"        as públicas de outras contas, também leves
     O registro inteiro vem depois, por ler_homebrew, quando alguém abre. */
  function bibliotecaHomebrew(area, opcoes) {
    return post({ acao: "biblioteca_homebrew", area: area || "minha" }, opcoes);
  }

  /* Um gesto na biblioteca (js/homebrew-arvore.js diz os pedidos). A
     resposta, também a de recusa, traz a organização inteira de agora.
     `viu` é o que a tela mostrava: { marca, minhas: [ids das operações
     desta tela que já estavam somadas ao que se via] }. */
  function organizarHomebrew(pedido, operacaoId, viu, opcoes) {
    var corpo = { acao: "organizar_homebrew", pedido: pedido };
    if (operacaoId) corpo.operacaoId = operacaoId;
    if (viu) corpo.viu = viu;
    return post(corpo, opcoes);
  }

  /* O que uma exclusão leva, com os nomes e os lugares de agora, o que está
     em pacotes e quem usa o que sai, e o `selo` disso tudo. Excluir pede o
     selo: se algo mudou, o servidor recusa com outra prévia. */
  function previaExcluirHomebrew(itens) {
    return post({ acao: "previa_excluir_homebrew", itens: itens });
  }

  function visibilidadeHomebrew(homebrewId, visibilidade, visto) {
    return post(comVisto({ acao: "visibilidade_homebrew", homebrewId: homebrewId, visibilidade: visibilidade }, visto));
  }

  /* =================================================================
     DECISÕES DA CAMPANHA
     -----------------------------------------------------------------
     O que o mestre escolhe (configurações, participantes, sistema, capa,
     mecânica ligada) sai daqui como uma decisão: o que foi escolhido, por
     qual conta e com qual versão do assunto na frente (DECISÕES DA CAMPANHA,
     em backend/Campanhas.gs). Repetir manda isso de novo, igual, e não o que
     estiver na tela na hora do clique.

     De cada assunto vale a última desta página. Outra decisão, aqui ou em
     outra tela, tira a validade da anterior: o aviso dela fecha, e o botão
     que alguém tenha guardado não envia mais nada. Assuntos diferentes não
     se atrapalham.

     A decisão sem resposta pode ter chegado. A seguinte leva o id dela em
     `minhas`: se é ela que o servidor mostra no lugar do que a pessoa tinha
     visto, ninguém mais decidiu nada, e a nova entra por cima.

       var g = novaDecisao(id, "config", versao)
       r = await salvarCampanha(id, rev, dados, g)
       r = await repetirDecisao(r.retomar)      o botão do aviso
     ================================================================= */

  var daCampanha = {};   /* "campanha|assunto" → a última decisão desta página */
  var conhecidas = {};   /* campanha → as versões mais novas que chegaram aqui */

  function decisaoAtual(decisoes, assunto) { return (decisoes.de && decisoes.de[assunto]) || [decisoes.inicio || 0, ""]; }
  /* `null`: este servidor não conhece as versões, e vale a revisão. */
  function versaoDoAssunto(decisoes, assunto) { return decisoes ? decisaoAtual(decisoes, assunto)[0] : null; }
  /* `a` é de antes de `b`? */
  function decisoesAnteriores(a, b) {
    return !!a && !!b && Object.keys(Object.assign({}, a.de, b.de)).some(function (assunto) { return versaoDoAssunto(a, assunto) < versaoDoAssunto(b, assunto); });
  }

  function novaDecisao(campanhaId, assunto, versao) {
    var chave = campanhaId + "|" + assunto, antes = daCampanha[chave], conta = contaDaPagina();
    var g = daCampanha[chave] = { chave: chave, campanhaId: campanhaId, assunto: assunto, conta: conta, operacao: novaOperacao(), minhas: [], corpo: null, visto: versao === undefined ? null : versao };
    if (antes) {
      if (antes.conta === conta) g.minhas = antes.minhas.concat(antes.operacao || []).slice(-8);
      largar(antes);
    }
    return g;
  }
  function largar(g) { superar(g); g.espera = false; g.encerrada = true; }
  /* O que está na tela já não é o que esta decisão mandou: o botão do aviso
     deixa de valer (a que ainda está no ar não chega a ter um). Se ela tiver
     chegado, a próxima ainda a reconhece. */
  function superarDecisao(campanhaId, assunto) {
    var g = daCampanha[campanhaId + "|" + assunto];
    if (g && g.noAr) g.caduca = true;
    else if (g) largar(g);
  }
  /* O que vale agora é um envio desta página que ficou sem resposta? */
  function decisaoDaqui(campanhaId, assunto, decisoes) {
    var g = daCampanha[campanhaId + "|" + assunto], op = decisoes && decisaoAtual(decisoes, assunto)[1];
    return !!op && !!g && (g.operacao === op || g.minhas.indexOf(op) >= 0);
  }
  function daMesmaCampanha(campanhaId) {
    return Object.keys(daCampanha).map(function (k) { return daCampanha[k]; }).filter(function (g) { return g.campanhaId === campanhaId; });
  }
  /* A campanha foi excluída, ou a conta saiu dela: nem a resposta que ainda
     vier muda alguma coisa. */
  function superarCampanha(campanhaId) {
    daMesmaCampanha(campanhaId).forEach(function (g) { largar(g); g.operacao = ""; });
  }

  /* Junta à campanha da página o que uma resposta trouxe dela, assunto por
     assunto: o valor à vista e a versão dele andam sempre juntos. O que a
     página já tem mais novo fica. */
  var CAMPOS_DO_ASSUNTO = { config: ["nome", "descricao", "visibilidade", "rolagensMestreOcultas"], regras: ["regrasOrdem"], limite: ["limiteDeDados"], status: ["ocultarStatusJogadores"] };
  var ASSUNTOS = ["config", "sistema", "suplementos", "regras", "limite", "status", "membros", "capa", "hexatombe", "hacking", "perigos", "viagens"];
  function juntarDaCampanha(campanha, dados) {
    var vieram = dados.decisoes, minhas = campanha.decisoes;
    ASSUNTOS.forEach(function (assunto) {
      var campos = (CAMPOS_DO_ASSUNTO[assunto] || [assunto]).filter(function (k) { return dados[k] !== undefined; });
      if (!campos.length) return;
      if (vieram && minhas) {
        if (versaoDoAssunto(vieram, assunto) < versaoDoAssunto(minhas, assunto)) return;
        minhas.de = minhas.de || {};
        minhas.de[assunto] = decisaoAtual(vieram, assunto);
      }
      campos.forEach(function (k) { campanha[k] = dados[k]; });
    });
  }

  /* As versões de agora, por qualquer leitura que as traga. → as decisões à
     espera do “Tentar de novo” que elas resolvem: [{ de, feita }], `feita` se
     foi esta que o servidor gravou, ou não, se outra veio depois. */
  function reconhecerDecisoes(campanhaId, decisoes) {
    if (!decisoes) return [];
    if (decisoesAnteriores(decisoes, conhecidas[campanhaId])) decisoes = conhecidas[campanhaId];
    conhecidas[campanhaId] = decisoes;
    return daMesmaCampanha(campanhaId).filter(function (g) { return g.espera && !g.noAr && g.visto !== null; }).map(function (g) {
      var agora = decisaoAtual(decisoes, g.assunto), feita = agora[1] === g.operacao;
      /* `<`: o que se sabia era de antes do que ela já viu. */
      if (!feita && (agora[0] <= g.visto || g.minhas.indexOf(agora[1]) >= 0)) return null;
      largar(g);
      if (feita) g.operacao = "";
      return { de: g, feita: feita };
    }).filter(Boolean);
  }

  /* `gravacao`: a decisão, ou o `retomar` do aviso dela. `g.corpo` é o pedido
     congelado. O da mecânica, que grava sobre o estado da mesa dela, é uma
     função que o monta de novo a cada envio: muda o estado, não a decisão. */
  async function repetirDecisao(gravacao) {
    var g = gravacao.de || gravacao, minhas = 0, r;
    for (var i = 0; i < 4; i++) {
      if (daCampanha[g.chave] !== g) return superada();
      var inicio = comecar(i ? g : gravacao);
      if (inicio.recusa) return inicio.recusa;
      g.espera = g.caduca = false;
      var corpo = typeof g.corpo === "function" ? await g.corpo(g) : g.corpo;
      if (g.vez !== inicio.vez) return superada();
      if (corpo.pronto) { largar(g); return { ok: true, repetida: true }; }
      if (corpo.recusa) r = comRetomar(g, corpo.recusa);
      else {
        corpo = Object.assign({ operacaoId: g.operacao }, corpo);
        if (g.visto !== null) { corpo.visto = {}; corpo.visto[g.assunto] = g.visto; }
        r = await enviarUmaVez(g, corpo);
      }
      var decisoes = r.decisoes || (r.dados && r.dados.decisoes), agora = decisoes && decisaoAtual(decisoes, g.assunto);
      /* Ela chegou da outra vez, e alguém decidiu depois. */
      if (r.ok && r.repetida && agora && agora[1] !== corpo.operacaoId) r.erro = "conflito";
      if (r.erro !== "conflito") break;
      var eraMinha = !!agora && g.minhas.indexOf(agora[1]) >= 0 && ++minhas < 3;
      var soAMesa = !!agora && typeof g.corpo === "function" && agora[0] === g.visto;
      if (!eraMinha && !soAMesa) {
        largar(g);
        return { ok: false, erro: "conflito", rev: r.rev, dados: r.dados, decisoes: decisoes };
      }
      g.visto = agora[0];
    }
    if (r.superada || r.ok) return r;
    if (r.erro === "conflito") r = comRetomar(g, { ok: false, erro: "ocupado" });
    /* A tela já mostra outra coisa: não há o que tentar de novo. */
    if (g.caduca) { largar(g); return Object.assign({}, r, { retomar: undefined }); }
    g.espera = semResposta(r) || r.erro === "ocupado";
    /* A página pode já ter visto, por outra leitura, no que deu o envio que
       ficou sem resposta. */
    var q = g.espera && reconhecerDecisoes(g.campanhaId, conhecidas[g.campanhaId]).filter(function (x) { return x.de === g; })[0];
    return q ? (q.feita ? { ok: true, repetida: true } : { ok: false, erro: "conflito" }) : r;
  }
  function decidirOuMandar(corpo, g) {
    if (!g) return post(corpo);
    g.corpo = JSON.parse(JSON.stringify(corpo));
    return repetirDecisao(g);
  }

  /* Ligar ou desligar uma mecânica que grava o estado inteiro: `chave` é
     hexatombe, hacking ou perigos. O estado pode ter mudado por outro motivo,
     e por isso é lido a cada envio. `ligar(estado)` aplica a regra dela e
     devolve o estado novo, ou nada, se já estava assim. */
  function ligarMecanica(campanhaId, chave, decisao, ligar) {
    decisao.corpo = async function (g) {
      var r = await post({ acao: "ler_" + chave, campanhaId: campanhaId });
      if (!r.ok) return { recusa: r };
      if (!r.dados || !r.dados.mestre) return { recusa: { ok: false, erro: "sem_permissao" } };
      var estado = ligar(r.dados.estado);
      return estado ? { acao: "salvar_" + chave, campanhaId: campanhaId, rev: Number(r.rev) || 0, opId: g.operacao, estado: estado } : { pronto: true };
    };
    return repetirDecisao(decisao);
  }

  /* =================================================================
     O MESMO GESTO, OUTRA VEZ
     -----------------------------------------------------------------
     Dano, XP, descanso: aplicar duas vezes não é aplicar uma. A resposta se
     perde, a pessoa toca no mesmo botão, e o servidor precisa saber que é o
     mesmo gesto. Enquanto um pedido desta página não tiver resposta, o próximo
     IGUAL a ele (conta, campanha e operação) leva o mesmo id. Respondido, o
     seguinte é outro gesto. O segundo toque, com o primeiro a caminho, não sai.

     `reconhecida` na resposta: o de antes (`opId`) tinha chegado, e este não fez
     nada de novo. A tela diz isso, porque a pessoa pode querer mais uma vez. Com
     `outroConteudo`, o que chegou foi um envio anterior da mesma janela (o id é
     dela), e o que mudou nela depois não entrou. Sem resposta, `gesto` (o id)
     diz ao aviso que o caminho é o mesmo botão; ele sai quando o pedido vai de
     novo.
     ================================================================= */
  /* id → os pedidos que saíram com ele e não têm resposta; e quem fecha o que
     a tela disse deles. */
  var semDesfecho = {}, avisosDoGesto = {}, aCaminho = {}, MAX_SEM_DESFECHO = 60;
  /* Um pedido, para comparar com outro. As mesmas pessoas (ou dados a repetir),
     marcadas em outra ordem, são o mesmo. */
  var MARCADOS = { agentes: 1, alvos: 1, dados: 1, para: 1, participantes: 1, personagens: 1 };
  function comoPedido(x) {
    return JSON.stringify(x, function (campo, v) {
      return MARCADOS[campo] && Array.isArray(v) && v.every(function (i) { return typeof i === "string"; }) ? v.slice().sort() : v;
    });
  }
  async function gesto(corpo, campo) {
    var igual = Object.assign({}, corpo);
    delete igual[campo];
    delete igual.rev;
    var pedido = comoPedido([contaDaPagina(), igual]), ids = Object.keys(semDesfecho);
    if (aCaminho[pedido]) return superada();
    var id = ids.filter(function (k) { return semDesfecho[k].indexOf(pedido) >= 0; })[0] || corpo[campo], antes = semDesfecho[id];
    corpo[campo] = id;
    calarGesto(id);
    aCaminho[pedido] = true;
    var r;
    try { r = await post(corpo); } finally { delete aCaminho[pedido]; }
    if (semResposta(r)) {
      semDesfecho[id] = (antes || []).filter(function (p) { return p !== pedido; }).concat(pedido);
      if (!antes && ids.length >= MAX_SEM_DESFECHO) encerrarGesto(ids[0]);
      return Object.assign({ ok: false, erro: "sem_resposta" }, r, { gravacaoIncerta: true, daCampanha: true, gesto: id });
    }
    /* Este nem foi examinado: o de antes continua sem desfecho. */
    if (["ocupado", "conta_mudou"].indexOf(r.erro) < 0 && !ehErroDeSessao(r.erro)) encerrarGesto(id);
    if (antes && r.ok && r.repetida) {
      r.reconhecida = true;
      r.opId = id;
      r.outroConteudo = antes.some(function (p) { return p !== pedido; });
    }
    return r;
  }
  /* A tela soube por outro caminho que o pedido com este id chegou: o próximo
     igual já é outro gesto. */
  function encerrarGesto(id) { delete semDesfecho[id]; calarGesto(id); }
  function calarGesto(id) { var avisos = avisosDoGesto[id] || []; delete avisosDoGesto[id]; avisos.forEach(function (fechar) { fechar(); }); }
  function aoRepetirGesto(id, fechar) { if (semDesfecho[id]) (avisosDoGesto[id] = avisosDoGesto[id] || []).push(fechar); }

  /* `daMesa`: a operação segue uma gravação da mesa (js/fila.js), que tem o id
     dela e a repete sozinha. */
  function operarNasFichas(acao, campanhaId, opId, operacao, daMesa) {
    var corpo = { acao: acao, campanhaId: campanhaId, opId: opId, operacao: operacao };
    return daMesa ? post(corpo) : gesto(corpo, "opId");
  }

  /* =================================================================
     CAMPANHAS
     ================================================================= */

  function listarCampanhas() { return post({ acao: "listar_campanhas" }); }

  function lerCampanha(id, opcoes) { return post({ acao: "ler_campanha", campanhaId: id }, opcoes); }

  /* `operacaoId`: o da janela em que se cria. Repetir com o mesmo devolve a
     campanha que a primeira fez. */
  function criarCampanha(dados, operacaoId) { return post({ acao: "criar_campanha", dados: dados, operacaoId: operacaoId || novaOperacao() }); }

  /* `decisao`: ver DECISÕES DA CAMPANHA. */
  function salvarCampanha(id, rev, dados, decisao) {
    return decidirOuMandar({ acao: "salvar_campanha", campanhaId: id, rev: rev, dados: dados }, decisao);
  }

  /* Pedir de novo continua a mesma exclusão. `estado` na resposta: "concluida",
     ou "limpando", quando ainda há o que tirar. Um aviso de exclusão perde a
     validade quando esta página grava qualquer coisa na campanha (post). */
  function excluirCampanha(id, decisao) { return decidirOuMandar({ acao: "excluir_campanha", campanhaId: id }, decisao); }

  /* As marcas de cada parte da campanha. Pergunta leve e automática —
     sempre em segundo plano. Ver "Marcas da mesa" em Campanhas.gs. */
  function sincronizarCampanha(id) {
    return post({ acao: "sincronizar_campanha", campanhaId: id }, { segundoPlano: true });
  }

  function lerCapaCampanha(id, opcoes) {
    return post({ acao: "ler_capa_campanha", campanhaId: id }, opcoes);
  }

  /* imagem vazia remove a capa. `decisao`: ver DECISÕES DA CAMPANHA. */
  function salvarCapaCampanha(id, imagem, largura, altura, decisao) {
    return decidirOuMandar({ acao: "salvar_capa_campanha", campanhaId: id, imagem: imagem || "", largura: largura, altura: altura }, decisao);
  }

  /* =================================================================
     PERFIL
     ================================================================= */

  function lerPerfil() { return post({ acao: "ler_perfil" }); }

  function salvarPerfil(dados) { return post({ acao: "salvar_perfil", dados: dados }); }

  /* Tutorial inicial (conta da sessão; idempotente no servidor). */
  function concluirTutorial() { return post({ acao: "concluir_tutorial" }); }

  /* O progresso dos tutoriais voluntários (js/ajuda/progresso.js). Sempre
     em segundo plano: o estado aparece no painel do tutorial. */
  function lerProgressoTutorial(tutorial, capitulo) {
    return post(Object.assign({ acao: "ler_progresso_tutorial", tutorial: tutorial }, capitulo ? { capitulo: capitulo } : {}), { segundoPlano: true });
  }
  function salvarProgressoTutorial(tutorial, capitulo, rev, dados, operacaoId) {
    return post({ acao: "salvar_progresso_tutorial", tutorial: tutorial, capitulo: capitulo, rev: rev, dados: dados, operacaoId: operacaoId }, { segundoPlano: true });
  }

  /* Temas de dados (v2.40). `operacaoId` é o da intenção: quem tenta de
     novo depois de uma falha manda o MESMO, e o servidor reconhece a
     concessão já feita. */
  /* Feedback (backend/Feedback.gs). Uma tentativa só — repetir quem
     decide é a pessoa, com o MESMO id de operação: o servidor reconhece
     a segunda chegada de um envio já entregue e não posta de novo. */
  /* Pedido de acesso pelo portão (v6.6): rota pública, sem token e sem
     repetição automática — repetir é o mesmo operacaoId, que o servidor
     reconhece. A senha só passa por esta chamada: não vai a cache,
     armazenamento do navegador nem medição (RAMARede guarda só a ação). */
  function solicitarAcesso(dados, operacaoId) {
    return global.RAMARede.postar(
      { acao: "solicitar_acesso", dados: { nome: String(dados.nome || ""), usuario: String(dados.usuario || ""), senha: String(dados.senha || "") }, operacaoId: operacaoId },
      { repetir: false }
    ).then(function (r) { return r || { ok: false, erro: "sem_resposta" }; });
  }

  function enviarFeedback(dados, operacaoId) {
    return post({ acao: "enviar_feedback", dados: dados, operacaoId: operacaoId });
  }

  function resgatarCodigo(codigo, operacaoId) {
    return post({ acao: "resgatar_codigo", codigo: String(codigo || ""), operacaoId: operacaoId || novaOperacao() });
  }
  function listarDesbloqueios(opcoes) {
    return post({ acao: "listar_desbloqueios" }, opcoes).then(function (r) {
      if (r && r.ok && r.dados && global.RAMATemasDados && global.RAMATemasDados.lembrarPublicos) global.RAMATemasDados.lembrarPublicos(r.dados.publicos);
      return r;
    });
  }

  /* =================================================================
     HOMEBREW — LEITURA AVULSA E IMAGENS
     ================================================================= */

  function lerHomebrew(id) { return post({ acao: "ler_homebrew", homebrewId: id }); }

  function lerImagemCriatura(id) { return post({ acao: "ler_imagem_criatura", criaturaId: id }); }

  /* v9.14: a imagem de qualquer criação do Homebrew (o nome ficou por
     compatibilidade). `miniatura`: a versão pequena das listas. Imagem
     vazia remove. `visto`: a versão do que a pessoa tinha na frente, que é a
     da imagem, a da retirada ou "" (nunca houve); se outra decisão entrou
     depois, ela fica (`imagem_mudou`). */
  function salvarImagemCriatura(id, imagem, miniatura, soSeNaoHouver, visto) {
    var corpo = comVisto({ acao: "salvar_imagem_criatura", criaturaId: id, imagem: imagem }, visto);
    /* A imagem que vem com uma criação não troca a que alguém pôs depois. */
    if (soSeNaoHouver) corpo.soSeNaoHouver = true;
    if (miniatura) corpo.miniatura = miniatura;
    return post(corpo);
  }
  /* As miniaturas da biblioteca em lote (até 40): volta só quem tem imagem. */
  function lerMiniaturasHomebrew(ids) { return post({ acao: "ler_miniaturas_homebrew", ids: ids }); }

  /* =================================================================
     CAMPANHA — PARTICIPANTES E PERSONAGENS
     ================================================================= */

  function listarUsuarios() { return post({ acao: "listar_usuarios" }); }

  /* `decisao`: ver DECISÕES DA CAMPANHA. */
  function salvarParticipantes(campanhaId, membros, decisao) {
    return decidirOuMandar({ acao: "salvar_participantes", campanhaId: campanhaId, membros: membros }, decisao);
  }

  function listarPersonagensCampanha(campanhaId, opcoes) {
    return post({ acao: "listar_personagens_campanha", campanhaId: campanhaId }, opcoes);
  }

  /* O máximo de PV, PE e Sanidade calculado por quem pode ver a ficha,
     para a mesa ver sem receber a ficha. `rev` é a revisão sobre a qual a
     conta foi feita. */
  function atualizarResumoPersonagem(personagemId, rev, resumo) {
    return post({
      acao: "atualizar_resumo_personagem", personagemId: personagemId, rev: rev, resumo: resumo,
    }, { segundoPlano: true });
  }

  /* `visto`: a revisão da ficha quando a pessoa decidiu. Se ela mudou de
     campanha depois disso, a decisão mais nova fica (`conflito`). */
  function vincularPersonagem(campanhaId, personagemId, vincular, visto, decisao) {
    return decidirOuMandar(comVisto({
      acao: "vincular_personagem", campanhaId: campanhaId,
      personagemId: personagemId, vincular: vincular !== false,
    }, visto), decisao);
  }

  /* O ajuste cirúrgico do painel do mestre: um campo, por id, com a
     revisão conferida. Não é um atalho mais frouxo do que salvar a
     ficha — é o mesmo controle sobre um payload menor. */
  /* `campanhaId` (opcional): o servidor confere que o personagem
     continua nesta campanha antes de ajustar. */
  /* `operacaoId` (opcional): a fila do painel manda o mesmo id quando
     repete o mesmo ajuste, para uma resposta perdida não virar um
     conflito com o próprio ajuste. */
  function ajustarPersonagem(personagemId, rev, alvo, itemId, campo, valor, campanhaId, operacaoId) {
    var corpo = {
      acao: "ajustar_personagem", personagemId: personagemId, rev: rev,
      alvo: alvo, itemId: itemId, campo: campo, valor: valor,
    };
    if (campanhaId) corpo.campanhaId = campanhaId;
    if (operacaoId) corpo.operacaoId = operacaoId;
    return post(corpo);
  }

  /* =================================================================
     CAMPANHA — ROLAGENS
     ================================================================= */

  /* `envio` vai para post(): { segundoPlano: true } na atualização
     automática da aba.

     A página seguinte é pedida por CURSOR (v2.16), não por posição: o
     servidor devolve `proximo`, e mandá-lo de volta continua de onde
     parou. Uma rolagem nova no topo deixa de empurrar a paginação — com
     posição, a última linha de uma página reaparecia na seguinte. */
  function listarRolagens(campanhaId, opcoes, envio) {
    var o = opcoes || {};
    var corpo = { acao: "listar_rolagens", campanhaId: campanhaId, limite: o.limite };
    if (o.cursor) corpo.cursor = o.cursor;
    return post(corpo, envio);
  }

  /* A rolagem JÁ aconteceu. O `rolagemId` é gerado por quem rolou e é a
     chave que impede uma retentativa de virar duas linhas no histórico.
     Nunca gere um id novo ao repetir o envio. */
  /* `rolagem.visto`: a hora do servidor que a página conhecia no primeiro envio.
     Se o histórico foi limpo depois dela, volta `historico_limpo`, com `limpoEm`
     (js/historico.js decide se ela vai de novo). */
  function registrarRolagem(campanhaId, rolagem) {
    return post({
      acao: "registrar_rolagem", campanhaId: campanhaId,
      rolagemId: rolagem.id, personagemId: rolagem.personagemId || "",
      tipo: rolagem.tipo || "", nome: rolagem.nome || "",
      dados: rolagem.dados, visto: rolagem.visto,
    });
  }

  function limparRolagens(campanhaId) {
    return post({ acao: "limpar_rolagens", campanhaId: campanhaId });
  }

  /* =================================================================
     CAMPANHA — DOCUMENTOS, NOTAS E COMBATES
     ================================================================= */

  function listarDocumentos(campanhaId, opcoes) {
    return post({ acao: "listar_documentos", campanhaId: campanhaId }, opcoes);
  }

  /* Criar documento, nota ou combate leva o `operacaoId` da janela aberta: se a
     resposta se perder, repetir acha o que já nasceu (`repetida`; `igual`, se
     o conteúdo é este; em `dados`, como está). Editar o que não existe mais não
     o traz de volta (`nao_encontrado`, `excluido`). Excluir leva o que a pessoa
     tinha na frente: a `rev` do documento ou do combate, a data da nota. Quem
     usa é UI.janelaDeRegistro e, no combate, a própria seção dele. */
  function salvarDocumento(campanhaId, dados, rev, operacaoId) {
    return post({ acao: "salvar_documento", campanhaId: campanhaId, dados: dados, rev: rev, operacaoId: operacaoId });
  }

  function excluirDocumento(campanhaId, documentoId, visto) {
    return post(comVisto({ acao: "excluir_documento", campanhaId: campanhaId, documentoId: documentoId }, visto));
  }

  function lerImagemDocumento(campanhaId, documentoId, opcoes) {
    return post({ acao: "ler_imagem_documento", campanhaId: campanhaId, documentoId: documentoId }, opcoes);
  }

  /* `visto`: a data do documento na tela. Uma imagem posta depois dela fica. */
  function salvarImagemDocumento(campanhaId, documentoId, imagem, visto) {
    return post(comVisto({
      acao: "salvar_imagem_documento", campanhaId: campanhaId,
      documentoId: documentoId, imagem: imagem,
    }, visto));
  }

  function listarNotasMestre(campanhaId) {
    return post({ acao: "listar_notas_mestre", campanhaId: campanhaId });
  }

  /* `visto`: a data (`atualizadoEm`) da nota que a pessoa abriu. */
  function salvarNotaMestre(campanhaId, dados, visto, operacaoId) {
    return post(comVisto({ acao: "salvar_nota_mestre", campanhaId: campanhaId, dados: dados, operacaoId: operacaoId }, visto));
  }

  function excluirNotaMestre(campanhaId, notaId, visto) {
    return post(comVisto({ acao: "excluir_nota_mestre", campanhaId: campanhaId, notaId: notaId }, visto));
  }

  function listarCombates(campanhaId, opcoes) {
    return post({ acao: "listar_combates", campanhaId: campanhaId }, opcoes);
  }

  /* Um lote de operações sobre um combate. `opId` identifica o lote e é
     o MESMO em toda repetição dele — gerar outro ao repetir seria pedir
     para aplicar duas vezes. */
  /* op: "aplicar" | "renovar" | "encerrar" | "rastreador" — ver
     acaoEfeitoPersonagem, em backend/Ordem.gs. `dados.visto`, no rastreador e
     ao renovar: { valendo, desde }, como estava quando a janela abriu. */
  function efeitoPersonagem(campanhaId, personagemId, operacaoId, dados) {
    return gesto(Object.assign({
      acao: "efeito_personagem", campanhaId: campanhaId, personagemId: personagemId, operacaoId: operacaoId,
    }, dados || {}), "operacaoId");
  }

  /* Modo Hexatombe (v2.30): o mestre grava o estado inteiro (rev + opId);
     o jogador só lê a vista dele. */
  function lerHexatombe(campanhaId, opcoes) {
    return post({ acao: "ler_hexatombe", campanhaId: campanhaId }, opcoes);
  }

  function salvarHexatombe(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_hexatombe", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }

  /* Regra opcional de Hacking (v2.38, AS4): o mesmo esquema do Hexatombe. */
  function lerHacking(campanhaId, opcoes) {
    return post({ acao: "ler_hacking", campanhaId: campanhaId }, opcoes);
  }
  function salvarHacking(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_hacking", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  /* Planos de evolução de uma ficha de Ordem (Ramificação, v9.5): só o
     dono; fora da ficha (não muda a revisão dela); rev + opId. */
  function lerPlanosEvolucao(personagemId, opcoes) {
    return post({ acao: "ler_planos_evolucao", personagemId: personagemId }, opcoes);
  }
  function salvarPlanosEvolucao(personagemId, rev, opId, dados) {
    return post({ acao: "salvar_planos_evolucao", personagemId: personagemId, rev: rev, opId: opId, dados: dados });
  }
  /* Pacotes de Homebrew (v9.6). `codigo` só na memória da página de quem
     abriu: vai no corpo de cada leitura/importação e o servidor confere. */
  function listarPacotes(escopo) { return post({ acao: "listar_pacotes", escopo: escopo || "meus" }); }
  /* v9.14: as imagens guardadas nas entradas do pacote (miniaturas, ou
     a inteira com `completa`). */
  function lerImagensPacote(pacoteId, codigo, entradas, completa) {
    return post({ acao: "ler_imagens_pacote", pacoteId: pacoteId, codigo: codigo || undefined, entradas: entradas, completa: !!completa });
  }
  function lerPacote(pacoteId, codigo) { return post({ acao: "ler_pacote", pacoteId: pacoteId, codigo: codigo || undefined }); }
  function abrirPacoteComCodigo(codigo) { return post({ acao: "abrir_pacote_codigo", codigo: codigo }); }
  function lerCapasPacotes(pacoteIds, codigo) { return post({ acao: "ler_capas_pacotes", pacoteIds: pacoteIds, codigo: codigo || undefined }, { segundoPlano: true }); }
  function salvarPacote(corpo) { return post(Object.assign({ acao: "salvar_pacote" }, corpo)); }
  function excluirPacote(pacoteId) { return post({ acao: "excluir_pacote", pacoteId: pacoteId }); }
  function codigoPacote(pacoteId, tipo) { return post({ acao: "codigo_pacote", pacoteId: pacoteId, tipo: tipo }); }
  function importarPacote(corpo) { return post(Object.assign({ acao: "importar_pacote" }, corpo)); }
  /* Viagens nas estradas (Arquivos Secretos 11): leitura (o mestre pode
     pedir os veículos operacionais das fichas) e uma operação por vez. */
  function lerViagens(campanhaId, opcoes) {
    var o = opcoes || {};
    return post({ acao: "ler_viagens", campanhaId: campanhaId, incluirVeiculos: !!o.incluirVeiculos }, o);
  }
  /* `decisao`, só ao ligar e desligar: ver DECISÕES DA CAMPANHA. */
  function operarViagem(campanhaId, opId, operacao, decisao) {
    var corpo = { acao: "viagem_operar", campanhaId: campanhaId, opId: decisao ? decisao.operacao : opId, operacao: operacao };
    return decisao ? decidirOuMandar(corpo, decisao) : gesto(corpo, "opId");
  }

  /* Perigos complexos (v2.48, AS5): o mesmo esquema do Hacking. */
  function lerPerigos(campanhaId, opcoes) {
    return post({ acao: "ler_perigos", campanhaId: campanhaId }, opcoes);
  }
  function salvarPerigos(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_perigos", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  /* Oblívio (v3.0): a mesa da Testemunha — o mesmo esquema do Hacking
     para o estado; e as operações que tocam fichas (habilidade num
     aliado, ataque a uma Ameaça, momentos de tempo), aplicadas e
     conferidas pelo servidor. Quem não é a Testemunha recebe só a vista
     dos jogadores. */
  function lerOblivio(campanhaId, personagemId, opcoes) {
    return post({ acao: "ler_oblivio", campanhaId: campanhaId, personagemId: personagemId || undefined }, opcoes);
  }
  function salvarOblivio(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_oblivio", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  function oblivioOperar(campanhaId, opId, operacao, daMesa) { return operarNasFichas("oblivio_operar", campanhaId, opId, operacao, daMesa); }
  /* Vampiro (v5.0): a crônica do Narrador — o mesmo esquema do
     Oblívio. Quem não é o Narrador recebe só a vista dos jogadores; as
     operações que tocam fichas (momentos, XP, Máculas, alimentar-se de
     outro vampiro) são aplicadas e conferidas pelo servidor. */
  function lerVampiro(campanhaId, opcoes) {
    return post({ acao: "ler_vampiro", campanhaId: campanhaId }, opcoes);
  }
  function salvarVampiro(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_vampiro", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  /* Malditos Goblins (v6.0): o Covil do mestre — o mesmo esquema. As
     operações que tocam fichas ou a mesa (ataques e magias dos
     jogadores) são roladas e conferidas pelo servidor. */
  function lerGoblins(campanhaId, opcoes) {
    return post({ acao: "ler_goblins", campanhaId: campanhaId }, opcoes);
  }
  function salvarGoblins(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_goblins", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  function goblinsOperar(campanhaId, opId, operacao, daMesa) { return operarNasFichas("goblins_operar", campanhaId, opId, operacao, daMesa); }

  /* BRUTAL (v7.0): a Mesa da Diretora. Ler e operar o Thriller; `rev`
     só nas configurações (o servidor recusa sobre um estado velho). */
  function lerBrutal(campanhaId, opcoes) {
    return post({ acao: "ler_brutal", campanhaId: campanhaId }, opcoes);
  }
  function brutalOperar(campanhaId, opId, operacao, rev) {
    var corpo = { acao: "brutal_operar", campanhaId: campanhaId, opId: opId, operacao: operacao };
    if (rev !== undefined && rev !== null) corpo.rev = rev;
    return gesto(corpo, "opId");
  }
  /* Hora de Aventura: a Mesa de Ooo. Ler (o mestre recebe tudo; o
     jogador, a vista) e operar (rolado e aplicado no servidor, uma vez
     por opId; `rev` só nas configurações). */
  function lerHda(campanhaId, opcoes) {
    return post({ acao: "ler_hda", campanhaId: campanhaId }, opcoes);
  }
  function hdaOperar(campanhaId, opId, operacao, rev) {
    var corpo = { acao: "hda_operar", campanhaId: campanhaId, opId: opId, operacao: operacao };
    if (rev !== undefined && rev !== null) corpo.rev = rev;
    return gesto(corpo, "opId");
  }
  /* Tormenta20 (v8.0): a mesa do Mestre. Ler (o mestre recebe tudo; o
     jogador, a vista), salvar o estado (só o mestre, rev + opId) e
     operar (recompensas, dano, descanso, ataques e magias contra
     ameaças — rolados e aplicados no servidor, uma vez por opId). */
  function lerTormenta20(campanhaId, opcoes) {
    return post({ acao: "ler_tormenta20", campanhaId: campanhaId }, opcoes);
  }
  function salvarTormenta20(campanhaId, rev, opId, estado) {
    return post({ acao: "salvar_tormenta20", campanhaId: campanhaId, rev: rev, opId: opId, estado: estado });
  }
  function tormenta20Operar(campanhaId, opId, operacao) { return operarNasFichas("tormenta20_operar", campanhaId, opId, operacao); }
  /* Ordem Paranormal RPG II (v9.0): a mesa. Ler (o Mestre recebe tudo;
     o jogador, a vista sem soluções) e operar (testes, habilidades,
     investigação, combate — rolados e aplicados no servidor, uma vez
     por opId); `rev` só nas configurações. */
  function lerOrdem2(campanhaId, opcoes) {
    return post({ acao: "ler_ordem2", campanhaId: campanhaId }, opcoes);
  }
  function ordem2Operar(campanhaId, opId, operacao, rev) {
    var corpo = { acao: "ordem2_operar", campanhaId: campanhaId, opId: opId, operacao: operacao };
    if (rev !== undefined && rev !== null) corpo.rev = rev;
    return gesto(corpo, "opId");
  }
  function vampiroOperar(campanhaId, opId, operacao, daMesa) { return operarNasFichas("vampiro_operar", campanhaId, opId, operacao, daMesa); }
  /* Sincronia Conectiva (v2.48, AS5): gastar PE de outro sincronizado ou
     assumir o dano dele — o servidor confere a sincronia dos dois lados. */
  function sincroniaOperar(pedido) {
    var p = pedido || {};
    return gesto({ acao: "sincronia_operar", campanhaId: p.campanhaId, personagemId: p.personagemId, alvoId: p.alvoId,
      tipo: p.tipo, valor: p.valor, recurso: p.recurso, natureza: p.natureza, opId: p.opId }, "opId");
  }

  function lancarHexatombe(campanhaId, personagemId, operacaoId, dia, itens) {
    return post({ acao: "lancar_hexatombe", campanhaId: campanhaId, personagemId: personagemId, operacaoId: operacaoId, dia: dia, itens: itens });
  }

  /* `participanteId`: quem a tela mostra com a vez. Não escolhe a imagem, que é
     sempre a de quem o servidor diz; serve para a busca de um não valer pela de
     outro, ainda no ar, e para a `versao`: a da imagem que a tela já tem. Se a
     vez e a versão ainda são essas, ela não vem de novo (`mesma`). */
  function lerImagemDoTurno(campanhaId, combateId, participanteId, versao) {
    var corpo = { acao: "ler_imagem_do_turno", campanhaId: campanhaId, combateId: combateId, participanteId: participanteId };
    if (versao) corpo.versao = versao;
    return post(corpo);
  }

  function atualizarCombate(campanhaId, combateId, rev, opId, ops) {
    return post({
      acao: "atualizar_combate", campanhaId: campanhaId, combateId: combateId,
      rev: rev, opId: opId, ops: ops,
    });
  }

  function salvarCombate(campanhaId, dados, rev, operacaoId) {
    return post({ acao: "salvar_combate", campanhaId: campanhaId, dados: dados, rev: rev, operacaoId: operacaoId });
  }

  /* `minha`: o id do lote desta tela que ainda está sem resposta. */
  function excluirCombate(campanhaId, combateId, visto, minha) {
    var corpo = comVisto({ acao: "excluir_combate", campanhaId: campanhaId, combateId: combateId }, visto);
    if (minha) corpo.minha = minha;
    return post(corpo);
  }

  /* =================================================================
     MENSAGENS
     -----------------------------------------------------------------
     Um código de erro do servidor vira uma frase que uma pessoa
     entende. "Error 403 fetch" não ajuda ninguém; o detalhe técnico
     continua no console, onde é útil.
     ================================================================= */

  var FRASES = {
    demonstracao: {
      titulo: "DEMONSTRAÇÃO",
      texto: "Esta é uma ficha de exemplo: o que você pratica aqui fica fora das suas fichas, campanhas e Homebrew.",
    },
    sem_configuracao: {
      titulo: "R.A.M.A. NÃO CONFIGURADO",
      texto: "O endereço do servidor ainda não foi informado. Preencha API_URL em js/config.js.",
    },
    homebrew_alterado: {
      titulo: "ESTA CRIAÇÃO FOI EDITADA EM OUTRA SESSÃO",
      texto: "Uma tentativa anterior chegou ao servidor, e alguém editou a criação depois. Nada foi sobrescrito, e esta versão não entrou. Se repetir, ela entra como outra criação.",
    },
    homebrew_excluido: {
      titulo: "ESTA CRIAÇÃO FOI EXCLUÍDA EM OUTRA SESSÃO",
      texto: "Nada foi recriado. O que você escreveu continua aqui: se salvar de novo, entra como uma criação nova, privada.",
    },
    homebrew_editado: {
      titulo: "ESTA CRIAÇÃO MUDOU EM OUTRA TELA",
      texto: "Nada foi gravado: ela foi alterada depois que você a abriu. Para ver como ficou, feche e abra de novo. Se salvar outra vez por aqui, a sua versão fica no lugar da outra.",
    },
    /* As mesmas três quando quem guardou foi uma ficha: não há editor
       aberto, e o que se pode fazer está no botão do aviso (`acao`). */
    "ficha:homebrew_editado": {
      titulo: "ESTA CRIAÇÃO MUDOU EM OUTRA TELA",
      texto: "Nada foi gravado: ela continua na biblioteca como ficou lá, e a ficha guarda a própria cópia.",
      acao: "Guardar a da ficha",
    },
    "ficha:homebrew_excluido": {
      titulo: "ESTA CRIAÇÃO FOI EXCLUÍDA DA BIBLIOTECA",
      texto: "Nada foi recriado, e a cópia da ficha continua aqui. Guardada como nova, ela entra na biblioteca como outra criação, privada.",
      acao: "Guardar como nova",
    },
    "ficha:homebrew_alterado": {
      titulo: "ESTA CRIAÇÃO FOI EDITADA EM OUTRA TELA",
      texto: "Um envio anterior chegou, e ela foi editada na biblioteca depois. Nada foi sobrescrito, e o que mudou na ficha não entrou.",
      acao: "Guardar como outra",
    },
    imagem_mudou: {
      titulo: "A IMAGEM MUDOU EM OUTRA TELA",
      texto: "A que está na biblioteca foi posta depois que você abriu o editor, e ela ficou. Abra de novo para ver qual é.",
    },
    historico_limpo: {
      titulo: "O HISTÓRICO FOI LIMPO",
      texto: "O histórico de rolagens foi limpo depois do que esta tela mostrava.",
    },
    /* A da criação; a trocada pela ficha tem o próprio aviso (js/paginas/ficha.js). */
    foto_mudou: {
      titulo: "A FOTO MUDOU EM OUTRA TELA",
      texto: "Depois que a ficha foi criada, a foto dela foi trocada ou retirada, e ficou como está lá.",
    },
    conta_mudou: {
      titulo: "OUTRA CONTA ENTROU NESTE NAVEGADOR",
      texto: "Nada foi enviado, para a criação não ir parar na conta errada. Volte à conta de antes em outra aba e repita aqui.",
    },
    /* Numa página de campanha. */
    "campanha:conta_mudou": {
      titulo: "OUTRA CONTA ENTROU NESTE NAVEGADOR",
      texto: "Nada foi enviado: esta página ainda é da conta de antes. Atualize-a para continuar com a de agora.",
    },
    "campanha:nao_encontrado": {
      titulo: "CAMPANHA NÃO ENCONTRADA",
      texto: "Ela foi excluída, ou a sua conta não participa mais dela. Nada foi gravado.",
    },
    "campanha:sem_permissao": {
      titulo: "ACESSO NEGADO",
      texto: "A sua conta não pode mais mudar isto nesta campanha. Nada foi gravado.",
    },
    "campanha:conflito": {
      titulo: "A CAMPANHA MUDOU EM OUTRA TELA",
      texto: "Alguém decidiu isto depois do que estava à vista aqui. Nada foi gravado: confira como ficou e, se ainda quiser, faça de novo.",
    },
    sem_conexao: {
      titulo: "SEM CONEXÃO",
      texto: "Este aparelho não conseguiu alcançar a rede. O que você digitou continua aqui; assim que a conexão voltar, o envio se repete sozinho.",
    },
    prazo: {
      titulo: "O SERVIDOR DEMOROU DEMAIS",
      texto: "O R.A.M.A. já tentou algumas vezes e a resposta não chegou. " +
             "O servidor entra em repouso quando fica parado e a primeira consulta " +
             "o acorda — se esta foi a primeira do dia, tente de novo: agora costuma ir.",
    },
    servidor_falhou: {
      titulo: "NÃO FOI POSSÍVEL ACESSAR O ARQUIVO",
      texto: "O servidor respondeu de forma inesperada. Tente novamente; se continuar, confira a publicação do Apps Script.",
    },
    sem_permissao: {
      titulo: "ACESSO NEGADO",
      texto: "Este registro não pertence à sua conta.",
    },
    nao_encontrado: {
      titulo: "REGISTRO NÃO ENCONTRADO",
      texto: "Ele pode ter sido excluído de outro aparelho.",
    },
    conflito: {
      titulo: "ALTERAÇÃO CONFLITANTE",
      texto: "Este registro mudou em outro aparelho enquanto você trabalhava.",
    },
    credenciais: {
      titulo: "ENTRADA RECUSADA",
      texto: "Usuário ou senha incorretos.",
    },
    bloqueado: {
      titulo: "ENTRADA BLOQUEADA",
      texto: "Tentativas demais. Espere alguns minutos antes de tentar de novo.",
    },
    expirada: {
      titulo: "SESSÃO EXPIRADA",
      texto: "Entre novamente para continuar.",
    },
    sessao: {
      titulo: "SESSÃO INVÁLIDA",
      texto: "Entre novamente para continuar.",
    },
    inativo: {
      titulo: "CONTA DESATIVADA",
      texto: "Esta conta não está mais ativa. Procure quem administra o R.A.M.A.",
    },
    dados_invalidos: {
      titulo: "DADOS RECUSADOS",
      texto: "O servidor não aceitou o conteúdo enviado. Confira os campos e tente de novo.",
    },
    /* Uma ação da mesa que alcança várias fichas; o motivo diz quem recebeu. */
    parou_no_meio: {
      titulo: "CONFIRA A MESA E AS FICHAS",
      texto: "Esta ação parou no meio: uma parte dela foi gravada, e o resto não.",
    },
    /* A ficha não sai da campanha devendo uma marca; o motivo diz qual. */
    copia_sem_conferir: {
      titulo: "A CÓPIA NÃO FOI FEITA",
      texto: "Não deu para conferir agora tudo o que esta ficha já usou, e a cópia poderia sair diferente dela. Nada foi criado. Tente de novo; se repetir, avise quem administra o R.A.M.A.",
    },
    marca_pendente: {
      titulo: "A FICHA AINDA NÃO PODE SAIR",
      texto: "Uma mudança desta campanha ainda não foi guardada na ficha, e agora não foi possível guardá-la. Nada mudou: tente de novo.",
    },
    /* v4.0 — uma ferramenta de um sistema numa campanha de outro (a
       campanha trocou de sistema enquanto a tela estava aberta). */
    outro_sistema: {
      titulo: "FERRAMENTA DE OUTRO SISTEMA",
      texto: "Esta ferramenta não é do sistema que a campanha usa agora. Nada foi apagado: ela fica guardada e volta se a campanha voltar ao sistema dela. Recarregue a página.",
    },
    /* v6.1 — a ferramenta é de um suplemento que a campanha desligou. */
    suplemento_desligado: {
      titulo: "SUPLEMENTO DESLIGADO",
      texto: "Esta ferramenta é de um suplemento que a campanha não permite agora. O que já foi registrado continua guardado e pode ser consultado; o mestre liga o suplemento em Configurações → Suplementos.",
    },
    /* v2.48 — Sincronia Conectiva (AS5). */
    sem_sincronia: {
      titulo: "SEM SINCRONIA",
      texto: "As duas fichas precisam estar sincronizadas uma com a outra nesta cena — cada uma entra pela própria ficha, marcando a outra.",
    },
    sem_recursos: {
      titulo: "PE INSUFICIENTES",
      texto: "O outro sincronizado não tem esses PE agora.",
    },
    ocupado: {
      titulo: "ARQUIVO OCUPADO",
      texto: "Outra gravação está acontecendo neste momento. Tente novamente em instantes.",
    },
    instalacao_incompleta: {
      titulo: "SERVIDOR INCOMPLETO",
      texto: "Falta uma parte da instalação no Apps Script: um dos arquivos (Dados.gs, Codigo.gs, Campanhas.gs, Sistemas.gs e o do sistema de RPG) ou uma aba da planilha. " +
             "Quem administra o R.A.M.A. confere os arquivos e roda setupRama() no editor. O que você fez continua aqui.",
    },
    /* v2.15 — a ficha em blocos. Nenhuma destas frases sugere apagar
       habilidades, rituais ou anotações: o problema nunca é o que a
       pessoa escreveu. */
    ficha_ilegivel: {
      titulo: "A FICHA NÃO SE MONTOU POR INTEIRO",
      texto: "Uma parte do que está guardado desta ficha não confere com a verificação do arquivo. Por segurança ela não abre " +
             "nem é gravada por cima: nada foi alterado nem apagado. Quem administra o R.A.M.A. pode conferir e recuperar a " +
             "versão anterior no Apps Script (diagnosticarPersonagem e restaurarGeracaoAnterior).",
    },
    armazenamento_falhou: {
      titulo: "O ARQUIVO NÃO CONFIRMOU A GRAVAÇÃO",
      texto: "A planilha não confirmou esta versão. A versão anterior continua guardada e intacta, e o que você fez continua " +
             "neste aparelho — a gravação é repetida sozinha.",
    },
    /* v9.13: o teto de imagens da ficha (retratos ou anotações). */
    limite: {
      titulo: "LIMITE DE IMAGENS ATINGIDO",
      texto: "Esta ficha já tem o máximo de imagens deste tipo. Exclua alguma da biblioteca ou da nota para enviar outra; as que já estão guardadas continuam intactas.",
    },
    codigo_invalido: {
      titulo: "CÓDIGO NÃO RECONHECIDO",
      texto: "Confira o código: espaços, hífens e maiúsculas não importam.",
    },
    codigo_desativado: {
      titulo: "CÓDIGO ENCERRADO",
      texto: "Este código não aceita novos resgates. Quem já resgatou continua com a recompensa.",
    },
    ja_resgatado: {
      titulo: "CÓDIGO JÁ USADO NESTA CONTA",
      texto: "Cada código vale uma vez por conta. A recompensa já está na sua coleção.",
    },
    muitas_tentativas: {
      titulo: "TENTATIVAS DEMAIS",
      texto: "Muitos códigos errados em pouco tempo. Espere alguns minutos e tente de novo.",
    },
    dados_grandes: {
      titulo: "CONTEÚDO GRANDE DEMAIS PARA UM CAMPO",
      texto: "Este conteúdo passou do tamanho que um campo da planilha aceita (imagem, nota, item ou combate). Nada foi " +
             "gravado pela metade. Se isto apareceu ao salvar uma ficha, o servidor ainda é de uma versão anterior à v2.15: " +
             "quem administra o R.A.M.A. precisa implantar o Apps Script atual.",
    },
    pasta_repetida: {
      titulo: "NOME JÁ USADO",
      texto: "Você já tem uma pasta com este nome. Escolha outro.",
    },
    pasta_nao_encontrada: {
      titulo: "PASTA NÃO ENCONTRADA",
      texto: "A pasta pode ter sido excluída em outro aparelho. A lista foi mantida como estava.",
    },
    organizacao_mudou: {
      titulo: "ORGANIZAÇÃO ALTERADA",
      texto: "Este personagem mudou de lugar em outra tela. A organização foi atualizada.",
    },
    destino_mudou: {
      titulo: "O LUGAR ESCOLHIDO MUDOU",
      texto: "Quem estava ao lado do lugar escolhido mudou de lugar em outra tela. Nada foi gravado.",
    },
    organizacao_indisponivel: {
      titulo: "ORGANIZAÇÃO NÃO CONFERIDA AGORA",
      texto: "O servidor não conseguiu ler o estado da organização e preferiu não mexer em nada. Costuma passar em instantes: tente de novo.",
    },
    organizacao_sem_espaco: {
      titulo: "SEM ESPAÇO PARA ESTA MUDANÇA",
      texto: "A planilha não tem onde anotar esta mudança com segurança, e nada foi alterado. Tente com menos personagens de uma vez; se continuar, avise quem administra o R.A.M.A.",
    },
    ordem_indisponivel: {
      titulo: "ORDEM AINDA INDISPONÍVEL",
      texto: "A planilha ainda não tem onde guardar a ordem manual: falta rodar setupRama no Apps Script. As pastas continuam funcionando.",
    },
    limite_pastas: {
      titulo: "LIMITE DE PASTAS",
      texto: "Esta conta já tem 100 pastas. Exclua uma que não use mais antes de criar outra.",
    },
    /* A biblioteca de Homebrew. */
    destino_dentro: {
      titulo: "DESTINO DENTRO DA PRÓPRIA PASTA",
      texto: "Uma pasta não pode ir para dentro dela mesma nem de uma pasta que ela contém. Nada foi alterado.",
    },
    profundidade: {
      titulo: "PASTAS DEMAIS UMA DENTRO DA OUTRA",
      texto: "A biblioteca aceita até 8 níveis de pastas. Nada foi alterado.",
    },
    nomes_em_conflito: {
      titulo: "JÁ EXISTE UMA PASTA COM ESTE NOME",
      texto: "No lugar de destino já há uma pasta com o mesmo nome. Dê outro nome a uma delas.",
    },
    muitos_itens: {
      titulo: "ITENS DEMAIS DE UMA VEZ",
      texto: "Selecione menos itens e repita. Nada foi alterado.",
    },
    limite_favoritos: {
      titulo: "LIMITE DE FAVORITOS",
      texto: "Esta conta chegou ao limite de favoritos. Retire algum antes de favoritar outro.",
    },
    nome_mudou: {
      titulo: "O NOME MUDOU EM OUTRA TELA",
      texto: "Esta pasta ganhou outro nome depois que você a abriu aqui. Nada foi alterado.",
    },
    previa_mudou: {
      titulo: "O CONTEÚDO MUDOU",
      texto: "O que seria excluído mudou depois que você conferiu. Confira de novo antes de confirmar.",
    },
    /* Feedback. Nenhuma frase mostra endereço nem detalhe do Discord. */
    feedback_invalido: {
      titulo: "FEEDBACK RECUSADO",
      texto: "O servidor não aceitou um dos campos. Confira o que está destacado.",
    },
    feedback_limite: {
      titulo: "MUITOS ENVIOS EM POUCO TEMPO",
      texto: "Espere um pouco antes de mandar outro feedback.",
    },
    feedback_em_andamento: {
      titulo: "ENVIO EM ANDAMENTO",
      texto: "Um envio seu ainda está sendo concluído. Espere alguns segundos e tente de novo.",
    },
    feedback_ocupado: {
      titulo: "CANAL OCUPADO",
      texto: "O canal de feedback está recebendo muitas mensagens agora. Espere alguns segundos e tente de novo.",
    },
    feedback_falhou: {
      titulo: "O FEEDBACK NÃO FOI ENTREGUE",
      texto: "O servidor não conseguiu confirmar a entrega. Tente de novo em instantes.",
    },
    feedback_indisponivel: {
      titulo: "FEEDBACK INDISPONÍVEL",
      texto: "O envio de feedback não está configurado neste servidor agora. Avise quem administra o R.A.M.A.",
    },
    criatura_de_outro_sistema: {
      titulo: "CRIATURA DE OUTRO SISTEMA",
      texto: "Esta criatura é de Oblívio, Vampiro ou Malditos Goblins: fica para consulta no Homebrew e não entra no combate nem nos aliados de Ordem.",
    },
    /* Pedido de acesso (v6.6). */
    acesso_invalido: {
      titulo: "PEDIDO RECUSADO",
      texto: "O servidor não aceitou um dos campos. Confira o que está destacado.",
    },
    acesso_limite: {
      titulo: "MUITOS PEDIDOS EM POUCO TEMPO",
      texto: "Espere um pouco antes de pedir de novo.",
    },
    acesso_em_andamento: {
      titulo: "PEDIDO EM ANDAMENTO",
      texto: "Um pedido para este usuário ainda está sendo concluído. Espere alguns segundos.",
    },
    acesso_ocupado: {
      titulo: "CANAL OCUPADO",
      texto: "O canal está recebendo muitas mensagens agora. Espere alguns segundos e tente de novo.",
    },
    acesso_falhou: {
      titulo: "O PEDIDO NÃO FOI ENTREGUE",
      texto: "O servidor não conseguiu confirmar a entrega. Nada foi enviado ao administrador. Tente de novo.",
    },
    acesso_indisponivel: {
      titulo: "PEDIDO INDISPONÍVEL",
      texto: "Os pedidos de acesso não estão configurados neste servidor agora. Fale direto com quem administra o R.A.M.A.",
    },
    acao_desconhecida: {
      titulo: "OPERAÇÃO NÃO RECONHECIDA",
      texto: "Esta versão do site pediu algo que o servidor não conhece. Atualize a implantação do Apps Script.",
    },
  };

  function milhares(n) {
    return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  /* `opcoes.daFicha`: quem guardou no Homebrew foi uma ficha.
     `opcoes.daCampanha`: é a gravação de uma campanha; `repetirPor` diz como
     mandar de novo, quando não é pelo botão do aviso.
     `opcoes.criando`: é a criação de uma ficha, e isto é o que fazer. */
  function frase(resposta, opcoes) {
    var codigo = (resposta && resposta.erro) || "servidor_falhou";
    var daFicha = !!(opcoes && opcoes.daFicha), daCampanha = !!((opcoes && opcoes.daCampanha) || (resposta && resposta.daCampanha));

    /* O limite de uma ficha inteira. Os números vêm do servidor — o site
       não guarda cópia dele, então quem mudar o limite lá não precisa
       mudar nada aqui. */
    if (codigo === "ficha_grande_demais") {
      var tamanho = resposta.tamanho ? milhares(resposta.tamanho) + " caracteres" : "o tamanho atual";
      var limite = resposta.limite ? milhares(resposta.limite) : "o limite";
      return {
        titulo: "A FICHA PASSOU DO LIMITE DE GRAVAÇÃO",
        texto: "Esta ficha tem " + tamanho + ", e o servidor aceita até " + limite + " por gravação — um limite de operação, " +
               "para cada salvamento não segurar a mesa inteira. Nada foi perdido: o que está na tela continua aqui. Exporte uma " +
               "cópia em Opções da ficha → Exportar ficha e avise quem administra o R.A.M.A. (o limite fica em backend/Dados.gs).",
      };
    }

    /* Sem resposta, a gravação pode ter chegado, e nada se repete sozinho. */
    if (resposta && resposta.gravacaoIncerta && daCampanha) {
      var repetir = (opcoes && opcoes.repetirPor) || (resposta.gesto && !(opcoes && opcoes.tentarDeNovo)
        ? "Repita pelo mesmo botão: vai este mesmo pedido, e ele não vale duas vezes."
        : "“Tentar de novo” manda este mesmo, como foi escolhido, e não passa por cima do que mudar nesse meio tempo.");
      return { titulo: "O SERVIDOR NÃO RESPONDEU", texto: "O pedido pode ter chegado ou não. " + repetir };
    }
    if (resposta && resposta.gravacaoIncerta) {
      return { titulo: "O SERVIDOR NÃO RESPONDEU", texto: opcoes && opcoes.criando
        ? "A ficha pode ter sido criada ou não. " + opcoes.criando
        : daFicha
        ? "O envio pode ter chegado ou não. “Tentar de novo” repete este mesmo, sem duplicar e sem passar por cima do que tiver mudado na biblioteca."
        : "A gravação pode ter chegado ou não. Repita pelo mesmo botão; se preferir parar, atualize a página para conferir." };
    }
    /* A ficha perguntou antes qual é a versão de lá, e ninguém respondeu. */
    if (daFicha && semResposta(resposta)) {
      return { titulo: (FRASES[codigo] || FRASES.prazo).titulo, texto: "Nada foi enviado à biblioteca, e a ficha guarda a própria cópia. “Tentar de novo” repete este envio." };
    }

    var f = (daFicha && FRASES["ficha:" + codigo]) || (daCampanha && FRASES["campanha:" + codigo]) || FRASES[codigo];
    var agora = (resposta && resposta.dados) || {};
    if (codigo === "homebrew_editado" && agora.nome) {
      var comoEsta = "“" + agora.nome + "” e está " + (agora.visibilidade === "publico" ? "pública" : "privada") + ".";
      return { titulo: f.titulo, acao: f.acao, texto: daFicha ? f.texto + " A da biblioteca se chama " + comoEsta
        : f.texto.replace("você a abriu.", "você a abriu, e agora se chama " + comoEsta) };
    }
    /* Os tetos da biblioteca de Homebrew vêm do servidor. */
    var teto = resposta && resposta.dados && Number(resposta.dados.limite);
    if (f && teto && codigo === "limite_pastas") return { titulo: f.titulo, texto: f.texto.replace("100", String(teto)) };
    if (f && teto && codigo === "limite_favoritos") return { titulo: f.titulo, texto: "Esta conta já tem " + milhares(teto) + " favoritos. Retire algum antes de favoritar outro." };
    if (f && teto && codigo === "muitos_itens") return { titulo: f.titulo, texto: "São no máximo " + milhares(teto) + " de cada vez. Selecione menos itens e repita. Nada foi alterado." };
    if (f && teto && codigo === "profundidade") return { titulo: f.titulo, texto: f.texto.replace("8", String(teto)) };
    if (f && (codigo === "parou_no_meio" || codigo === "marca_pendente") && resposta.motivo) return { titulo: f.titulo, texto: resposta.motivo };
    if (f) return f;
    return {
      titulo: "ALGO DEU ERRADO",
      texto: "O servidor recusou esta operação (" + codigo + "). Detalhes no console.",
    };
  }

  /* Uma linha só, para avisos passageiros. */
  function recado(resposta) {
    var f = frase(resposta);
    return f.titulo + " — " + f.texto;
  }

  global.RAMAApi = {
    novaDecisao: novaDecisao,
    repetirDecisao: repetirDecisao,
    superarDecisao: superarDecisao,
    decisaoDaqui: decisaoDaqui,
    juntarDaCampanha: juntarDaCampanha,
    ligarMecanica: ligarMecanica,
    encerrarGesto: encerrarGesto,
    comoPedido: comoPedido,
    aoRepetirGesto: aoRepetirGesto,
    superarCampanha: superarCampanha,
    reconhecerDecisoes: reconhecerDecisoes,
    versaoDoAssunto: versaoDoAssunto,
    decisoesAnteriores: decisoesAnteriores,

    post: post,
    lote: lote,
    juntas: juntas,
    aoOperar: aoOperar,
    operacoesEmAndamento: resumoDasOperacoes,
    aceitaLote: function () { return servidorAceitaLote; },
    podeRepetir: podeRepetir,
    podeRepetirPedido: podeRepetirPedido,
    horaDoServidor: horaDoServidor,
    agoraNoServidor: agoraNoServidor,
    novaOperacao: novaOperacao,
    ehErroDeSessao: ehErroDeSessao,

    login: login,
    sessao: sessao,
    logout: logout,
    ping: ping,
    resumo: resumo,

    listarPersonagens: listarPersonagens,
    lerPersonagem: lerPersonagem,
    criarPersonagem: criarPersonagem,
    salvarPersonagem: salvarPersonagem,
    excluirPersonagem: excluirPersonagem,
    duplicarPersonagem: duplicarPersonagem,
    listarCompartilhamentos: listarCompartilhamentos,
    salvarCompartilhamentos: salvarCompartilhamentos,
    listarCompartilhadosComigo: listarCompartilhadosComigo,
    acessoPersonagem: acessoPersonagem,
    copiarPersonagem: copiarPersonagem,
    criarPasta: criarPasta,
    criarPastaHomebrew: criarPastaHomebrew,
    renomearPastaHomebrew: renomearPastaHomebrew,
    excluirPastaHomebrew: excluirPastaHomebrew,
    moverHomebrew: moverHomebrew,
    bibliotecaHomebrew: bibliotecaHomebrew,
    organizarHomebrew: organizarHomebrew,
    previaExcluirHomebrew: previaExcluirHomebrew,
    visibilidadeHomebrew: visibilidadeHomebrew,
    renomearPasta: renomearPasta,
    excluirPasta: excluirPasta,
    moverPersonagem: moverPersonagem,
    organizarPersonagens: organizarPersonagens,
    lerFoto: lerFoto,
    fotoLida: fotoLida,
    fotoEmDuvida: fotoEmDuvida,
    lerFotos: lerFotos,
    lerAvatares: lerAvatares,
    lerCapas: lerCapas,

    salvarFoto: salvarFoto,
    salvarFotoDaCriacao: salvarFotoDaCriacao,
    listarImagensPersonagem: listarImagensPersonagem,
    lerImagensPersonagem: lerImagensPersonagem,
    salvarImagemPersonagem: salvarImagemPersonagem,
    excluirImagemPersonagem: excluirImagemPersonagem,

    listarHomebrew: listarHomebrew,
    salvarHomebrew: salvarHomebrew,
    gravacaoDe: gravacaoDe,
    gravacaoDaFicha: gravacaoDaFicha,
    aoSuperar: aoSuperar,
    dispensar: dispensar,
    semResposta: semResposta,
    excluirHomebrew: excluirHomebrew,

    listarCampanhas: listarCampanhas,
    lerCampanha: lerCampanha,
    criarCampanha: criarCampanha,
    salvarCampanha: salvarCampanha,
    excluirCampanha: excluirCampanha,
    sincronizarCampanha: sincronizarCampanha,
    lerCapaCampanha: lerCapaCampanha,
    salvarCapaCampanha: salvarCapaCampanha,

    lerPerfil: lerPerfil,
    resgatarCodigo: resgatarCodigo,
    enviarFeedback: enviarFeedback,
    solicitarAcesso: solicitarAcesso,
    listarDesbloqueios: listarDesbloqueios,
    salvarPerfil: salvarPerfil,
    concluirTutorial: concluirTutorial,
    lerProgressoTutorial: lerProgressoTutorial,
    salvarProgressoTutorial: salvarProgressoTutorial,
    modoDemonstracao: modoDemonstracao,

    lerHomebrew: lerHomebrew,
    lerImagemCriatura: lerImagemCriatura,
    salvarImagemCriatura: salvarImagemCriatura,
    lerMiniaturasHomebrew: lerMiniaturasHomebrew,
    lerImagensPacote: lerImagensPacote,

    listarUsuarios: listarUsuarios,
    salvarParticipantes: salvarParticipantes,
    listarPersonagensCampanha: listarPersonagensCampanha,
    atualizarResumoPersonagem: atualizarResumoPersonagem,
    vincularPersonagem: vincularPersonagem,
    ajustarPersonagem: ajustarPersonagem,

    listarRolagens: listarRolagens,
    registrarRolagem: registrarRolagem,
    limparRolagens: limparRolagens,

    listarDocumentos: listarDocumentos,
    salvarDocumento: salvarDocumento,
    excluirDocumento: excluirDocumento,
    lerImagemDocumento: lerImagemDocumento,
    salvarImagemDocumento: salvarImagemDocumento,

    listarNotasMestre: listarNotasMestre,
    salvarNotaMestre: salvarNotaMestre,
    excluirNotaMestre: excluirNotaMestre,

    listarCombates: listarCombates,
    salvarCombate: salvarCombate,
    atualizarCombate: atualizarCombate,
    efeitoPersonagem: efeitoPersonagem,
    lerHexatombe: lerHexatombe,
    salvarHexatombe: salvarHexatombe,
    lancarHexatombe: lancarHexatombe,
    lerHacking: lerHacking,
    lerPlanosEvolucao: lerPlanosEvolucao,
    listarPacotes: listarPacotes,
    lerPacote: lerPacote,
    abrirPacoteComCodigo: abrirPacoteComCodigo,
    lerCapasPacotes: lerCapasPacotes,
    salvarPacote: salvarPacote,
    excluirPacote: excluirPacote,
    codigoPacote: codigoPacote,
    importarPacote: importarPacote,
    salvarPlanosEvolucao: salvarPlanosEvolucao,
    salvarHacking: salvarHacking,
    lerViagens: lerViagens,
    operarViagem: operarViagem,
    lerPerigos: lerPerigos,
    salvarPerigos: salvarPerigos,
    lerOblivio: lerOblivio,
    salvarOblivio: salvarOblivio,
    oblivioOperar: oblivioOperar,
    lerVampiro: lerVampiro,
    salvarVampiro: salvarVampiro,
    vampiroOperar: vampiroOperar,
    lerGoblins: lerGoblins,
    salvarGoblins: salvarGoblins,
    goblinsOperar: goblinsOperar,
    lerBrutal: lerBrutal,
    lerOrdem2: lerOrdem2,
    ordem2Operar: ordem2Operar,
    brutalOperar: brutalOperar,
    lerHda: lerHda,
    hdaOperar: hdaOperar,
    lerTormenta20: lerTormenta20,
    salvarTormenta20: salvarTormenta20,
    tormenta20Operar: tormenta20Operar,
    sincroniaOperar: sincroniaOperar,
    lerImagemDoTurno: lerImagemDoTurno,
    excluirCombate: excluirCombate,

    frase: frase,
    recado: recado,
  };
})(window);
