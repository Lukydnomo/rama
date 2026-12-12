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
    "ler_viagens",
    "ler_oblivio",
    "ler_vampiro",
    "ler_goblins",
    "ler_brutal",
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
    salvar_tormenta20: true,
    tormenta20_operar: true,
    ordem2_operar: true,
    viagem_operar: true,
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

  var emVoo = {};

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
      return r;
    } finally {
      delete emAndamento[operacao.id];
      anunciar({ fase: "fim", operacao: operacao, ok: !!(r && r.ok), erro: r ? r.erro : "sem_resposta" });
    }
  }

  async function postSemAnuncio(dados) {
    if (!LEITURAS[dados.acao]) return enviar(dados);

    var chave = chaveDoPedido(dados);

    if (emVoo[chave]) {
      var r0 = await emVoo[chave];
      return global.RAMAUtil.copiar(r0);
    }

    var promessa = enviar(dados);
    emVoo[chave] = promessa;

    try {
      return await promessa;
    } finally {
      delete emVoo[chave];
    }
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

  async function enviar(dados) {
    if (demonstracao && !permitidaNaDemonstracao(dados)) return { ok: false, erro: "demonstracao" };
    var r = await global.RAMARede.postar(dados, { repetir: podeRepetirPedido(dados) });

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

    var r = await post({ acao: "lote", pedidos: lista });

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

  function listarPersonagens() { return post({ acao: "listar_personagens" }); }

  function lerPersonagem(id) {
    return post({ acao: "ler_personagem", personagemId: id });
  }

  /* A criação (e a importação, que é uma criação) leva um id de
     operação: repetida porque a resposta não chegou, não vira dois. */
  /* `operacaoId` (opcional, v2.34): quem precisa repetir a MESMA criação
     depois de uma resposta perdida (a importação do CRIS) guarda o id e o
     manda de novo — o servidor devolve o personagem que a primeira criou. */
  function criarPersonagem(dados, operacaoId) {
    return post({ acao: "criar_personagem", dados: dados, operacaoId: operacaoId || novaOperacao() });
  }

  /* Leitura de uma ficha PÚBLICA do CRIS (v2.34), pelo Apps Script. Só o
     link vai; o servidor valida, lê e devolve o retrato filtrado. É
     leitura, mas fica fora do lote e da lista de repetição automática:
     cada ida conta no limite por conta, e quem decide tentar de novo é a
     pessoa, na tela. */
  function lerFichaCris(url) {
    return post({ acao: "ler_ficha_cris", url: String(url || "") });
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
  function criarPasta(nome) {
    return post({ acao: "criar_pasta", nome: nome, operacaoId: novaOperacao() });
  }
  function renomearPasta(pastaId, nome) {
    return post({ acao: "renomear_pasta", pastaId: pastaId, nome: nome });
  }
  function excluirPasta(pastaId) {
    return post({ acao: "excluir_pasta", pastaId: pastaId });
  }
  /* pastaId nulo: Sem pasta. */
  function moverPersonagem(personagemId, pastaId) {
    return post({ acao: "mover_personagem", personagemId: personagemId, pastaId: pastaId || null });
  }

  function duplicarPersonagem(id) {
    return post({ acao: "duplicar_personagem", personagemId: id, operacaoId: novaOperacao() });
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

  /* `operacaoId`: o mesmo numa nova tentativa, para não virar duas cópias. */
  function copiarPersonagem(personagemId, operacaoId, pastaId) {
    var corpo = { acao: "copiar_personagem", personagemId: personagemId, operacaoId: operacaoId || novaOperacao() };
    if (pastaId) corpo.pastaId = pastaId;
    return post(corpo);
  }

  /* A foto anda fora da ficha, e por um motivo prático: ela é o campo
     mais pesado do registro e o que menos muda. Junto no fichaJson,
     cada tecla digitada numa anotação reenviaria a imagem inteira. */
  function lerFoto(id) { return post({ acao: "ler_foto", personagemId: id }); }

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

  function salvarFoto(id, imagem) {
    return post({ acao: "salvar_foto", personagemId: id, imagem: imagem });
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
    return post(corpo, o.segundoPlano ? { segundoPlano: true } : undefined);
  }

  function salvarHomebrew(registro) {
    return post({ acao: "salvar_homebrew", dados: registro });
  }

  function excluirHomebrew(id) {
    return post({ acao: "excluir_homebrew", homebrewId: id });
  }

  /* =================================================================
     CAMPANHAS
     ================================================================= */

  function listarCampanhas() { return post({ acao: "listar_campanhas" }); }

  function lerCampanha(id, opcoes) { return post({ acao: "ler_campanha", campanhaId: id }, opcoes); }

  function criarCampanha(dados) { return post({ acao: "criar_campanha", dados: dados }); }

  function salvarCampanha(id, rev, dados) {
    return post({ acao: "salvar_campanha", campanhaId: id, rev: rev, dados: dados });
  }

  function excluirCampanha(id) { return post({ acao: "excluir_campanha", campanhaId: id }); }

  /* As marcas de cada parte da campanha. Pergunta leve e automática —
     sempre em segundo plano. Ver "Marcas da mesa" em Campanhas.gs. */
  function sincronizarCampanha(id) {
    return post({ acao: "sincronizar_campanha", campanhaId: id }, { segundoPlano: true });
  }

  function lerCapaCampanha(id, opcoes) {
    return post({ acao: "ler_capa_campanha", campanhaId: id }, opcoes);
  }

  /* imagem vazia remove a capa. */
  function salvarCapaCampanha(id, imagem, largura, altura) {
    return post({ acao: "salvar_capa_campanha", campanhaId: id, imagem: imagem || "", largura: largura, altura: altura });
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
     vazia remove. */
  function salvarImagemCriatura(id, imagem, miniatura) {
    var corpo = { acao: "salvar_imagem_criatura", criaturaId: id, imagem: imagem };
    if (miniatura) corpo.miniatura = miniatura;
    return post(corpo);
  }
  /* As miniaturas da biblioteca em lote (até 40): volta só quem tem imagem. */
  function lerMiniaturasHomebrew(ids) { return post({ acao: "ler_miniaturas_homebrew", ids: ids }); }

  /* =================================================================
     CAMPANHA — PARTICIPANTES E PERSONAGENS
     ================================================================= */

  function listarUsuarios() { return post({ acao: "listar_usuarios" }); }

  function salvarParticipantes(campanhaId, membros) {
    return post({ acao: "salvar_participantes", campanhaId: campanhaId, membros: membros });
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

  function vincularPersonagem(campanhaId, personagemId, vincular) {
    return post({
      acao: "vincular_personagem", campanhaId: campanhaId,
      personagemId: personagemId, vincular: vincular !== false,
    });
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
  function registrarRolagem(campanhaId, rolagem) {
    return post({
      acao: "registrar_rolagem", campanhaId: campanhaId,
      rolagemId: rolagem.id, personagemId: rolagem.personagemId || "",
      tipo: rolagem.tipo || "", nome: rolagem.nome || "",
      dados: rolagem.dados,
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

  function salvarDocumento(campanhaId, dados, rev) {
    return post({ acao: "salvar_documento", campanhaId: campanhaId, dados: dados, rev: rev });
  }

  function excluirDocumento(campanhaId, documentoId) {
    return post({ acao: "excluir_documento", campanhaId: campanhaId, documentoId: documentoId });
  }

  function lerImagemDocumento(campanhaId, documentoId, opcoes) {
    return post({ acao: "ler_imagem_documento", campanhaId: campanhaId, documentoId: documentoId }, opcoes);
  }

  function salvarImagemDocumento(campanhaId, documentoId, imagem) {
    return post({
      acao: "salvar_imagem_documento", campanhaId: campanhaId,
      documentoId: documentoId, imagem: imagem,
    });
  }

  function listarNotasMestre(campanhaId) {
    return post({ acao: "listar_notas_mestre", campanhaId: campanhaId });
  }

  function salvarNotaMestre(campanhaId, dados) {
    return post({ acao: "salvar_nota_mestre", campanhaId: campanhaId, dados: dados });
  }

  function excluirNotaMestre(campanhaId, notaId) {
    return post({ acao: "excluir_nota_mestre", campanhaId: campanhaId, notaId: notaId });
  }

  function listarCombates(campanhaId, opcoes) {
    return post({ acao: "listar_combates", campanhaId: campanhaId }, opcoes);
  }

  /* Um lote de operações sobre um combate. `opId` identifica o lote e é
     o MESMO em toda repetição dele — gerar outro ao repetir seria pedir
     para aplicar duas vezes. */
  /* op: "aplicar" | "renovar" | "encerrar" | "rastreador" — ver
     backend/Campanhas.gs, acaoEfeitoPersonagem. */
  function efeitoPersonagem(campanhaId, personagemId, operacaoId, dados) {
    return post(Object.assign({
      acao: "efeito_personagem", campanhaId: campanhaId, personagemId: personagemId, operacaoId: operacaoId,
    }, dados || {}));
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
  function operarViagem(campanhaId, opId, operacao) {
    return post({ acao: "viagem_operar", campanhaId: campanhaId, opId: opId, operacao: operacao });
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
  function oblivioOperar(campanhaId, opId, operacao) {
    return post({ acao: "oblivio_operar", campanhaId: campanhaId, opId: opId, operacao: operacao });
  }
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
  function goblinsOperar(campanhaId, opId, operacao) {
    return post({ acao: "goblins_operar", campanhaId: campanhaId, opId: opId, operacao: operacao });
  }

  /* BRUTAL (v7.0): a Mesa da Diretora. Ler e operar o Thriller; `rev`
     só nas configurações (o servidor recusa sobre um estado velho). */
  function lerBrutal(campanhaId, opcoes) {
    return post({ acao: "ler_brutal", campanhaId: campanhaId }, opcoes);
  }
  function brutalOperar(campanhaId, opId, operacao, rev) {
    var corpo = { acao: "brutal_operar", campanhaId: campanhaId, opId: opId, operacao: operacao };
    if (rev !== undefined && rev !== null) corpo.rev = rev;
    return post(corpo);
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
  function tormenta20Operar(campanhaId, opId, operacao) {
    return post({ acao: "tormenta20_operar", campanhaId: campanhaId, opId: opId, operacao: operacao });
  }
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
    return post(corpo);
  }
  function vampiroOperar(campanhaId, opId, operacao) {
    return post({ acao: "vampiro_operar", campanhaId: campanhaId, opId: opId, operacao: operacao });
  }
  /* Sincronia Conectiva (v2.48, AS5): gastar PE de outro sincronizado ou
     assumir o dano dele — o servidor confere a sincronia dos dois lados. */
  function sincroniaOperar(pedido) {
    var p = pedido || {};
    return post({ acao: "sincronia_operar", campanhaId: p.campanhaId, personagemId: p.personagemId, alvoId: p.alvoId,
      tipo: p.tipo, valor: p.valor, recurso: p.recurso, natureza: p.natureza, opId: p.opId });
  }

  function lancarHexatombe(campanhaId, personagemId, operacaoId, dia, itens) {
    return post({ acao: "lancar_hexatombe", campanhaId: campanhaId, personagemId: personagemId, operacaoId: operacaoId, dia: dia, itens: itens });
  }

  function lerImagemDoTurno(campanhaId, combateId) {
    return post({ acao: "ler_imagem_do_turno", campanhaId: campanhaId, combateId: combateId });
  }

  function atualizarCombate(campanhaId, combateId, rev, opId, ops) {
    return post({
      acao: "atualizar_combate", campanhaId: campanhaId, combateId: combateId,
      rev: rev, opId: opId, ops: ops,
    });
  }

  function salvarCombate(campanhaId, dados, rev) {
    return post({ acao: "salvar_combate", campanhaId: campanhaId, dados: dados, rev: rev });
  }

  function excluirCombate(campanhaId, combateId) {
    return post({ acao: "excluir_combate", campanhaId: campanhaId, combateId: combateId });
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
    limite_pastas: {
      titulo: "LIMITE DE PASTAS",
      texto: "Esta conta já tem 100 pastas. Exclua uma que não use mais antes de criar outra.",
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

  function frase(resposta) {
    var codigo = (resposta && resposta.erro) || "servidor_falhou";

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

    var f = FRASES[codigo];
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
    post: post,
    lote: lote,
    aoOperar: aoOperar,
    operacoesEmAndamento: resumoDasOperacoes,
    aceitaLote: function () { return servidorAceitaLote; },
    podeRepetir: podeRepetir,
    podeRepetirPedido: podeRepetirPedido,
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
    lerFichaCris: lerFichaCris,
    salvarPersonagem: salvarPersonagem,
    excluirPersonagem: excluirPersonagem,
    duplicarPersonagem: duplicarPersonagem,
    listarCompartilhamentos: listarCompartilhamentos,
    salvarCompartilhamentos: salvarCompartilhamentos,
    listarCompartilhadosComigo: listarCompartilhadosComigo,
    acessoPersonagem: acessoPersonagem,
    copiarPersonagem: copiarPersonagem,
    criarPasta: criarPasta,
    renomearPasta: renomearPasta,
    excluirPasta: excluirPasta,
    moverPersonagem: moverPersonagem,
    lerFoto: lerFoto,
    lerFotos: lerFotos,
    lerAvatares: lerAvatares,
    lerCapas: lerCapas,

    salvarFoto: salvarFoto,
    listarImagensPersonagem: listarImagensPersonagem,
    lerImagensPersonagem: lerImagensPersonagem,
    salvarImagemPersonagem: salvarImagemPersonagem,
    excluirImagemPersonagem: excluirImagemPersonagem,

    listarHomebrew: listarHomebrew,
    salvarHomebrew: salvarHomebrew,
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
