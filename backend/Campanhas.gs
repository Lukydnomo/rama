/* =====================================================================
   R.A.M.A. — campanhas
   =====================================================================
   Segundo arquivo do Apps Script. A ESTRUTURA da campanha mora aqui —
   o que toda mesa tem, de qualquer sistema: participantes, o sistema da
   campanha, personagens vinculados, histórico de rolagens, documentos,
   notas do mestre, capa e o rastreador de combate.

   O que é de um sistema (as mecânicas de Ordem, a mesa de Oblívio, o
   cartão de cada tipo de ficha) mora no arquivo do sistema e entra pelo
   registro em Sistemas.gs (v4.0).

   Está separado de Codigo.gs por tamanho — 2.300 linhas num arquivo só
   é ingovernável, e o Apps Script lê vários .gs no mesmo escopo global
   sem custo nenhum. As duas metades se encontram por rotaDe(), que
   monta o mapa de ações na primeira requisição, quando os dois
   arquivos já foram carregados.

   ---------------------------------------------------------------------
   A REGRA QUE VALE PARA TODA FUNÇÃO DESTE ARQUIVO
   ---------------------------------------------------------------------

   A identidade vem da SESSÃO. As relações vêm do BANCO. Nada que o
   navegador afirme sobre si mesmo é levado em conta:

     · não existe `ehMestre` vindo do corpo da requisição;
     · não existe `role` que o cliente escolhe;
     · não existe `visibleUserIds` aceito sem conferir quem manda;
     · `campanhaId` enviado é sempre reconferido contra o papel real.

   O primeiro passo de cada ação é contextoDaCampanha() ou
   exigirMestre(). Não existe caminho que pule isso.
   ===================================================================== */

function rotasDeCampanha() {
  return {
    listar_campanhas:            { publica: false, fn: acaoListarCampanhas },
    ler_campanha:                { publica: false, fn: acaoLerCampanha },
    criar_campanha:              { publica: false, fn: acaoCriarCampanha },
    salvar_campanha:             { publica: false, fn: acaoSalvarCampanha },
    excluir_campanha:            { publica: false, fn: acaoExcluirCampanha },

    listar_usuarios:             { publica: false, fn: acaoListarUsuarios },
    salvar_participantes:        { publica: false, fn: acaoSalvarParticipantes },

    listar_personagens_campanha: { publica: false, fn: acaoListarPersonagensCampanha },
    vincular_personagem:         { publica: false, fn: acaoVincularPersonagem },
    /* As ações de um sistema (efeito_personagem, Hexatombe, ler_oblivio…)
       vêm do arquivo dele, por rotasDosSistemas() (Sistemas.gs). */
    ler_imagem_do_turno:         { publica: false, fn: acaoLerImagemDoTurno },
    ajustar_personagem:          { publica: false, fn: acaoAjustarPersonagem },

    listar_rolagens:             { publica: false, fn: acaoListarRolagens },
    registrar_rolagem:           { publica: false, fn: acaoRegistrarRolagem },
    limpar_rolagens:             { publica: false, fn: acaoLimparRolagens },

    listar_documentos:           { publica: false, fn: acaoListarDocumentos },
    salvar_documento:            { publica: false, fn: acaoSalvarDocumento },
    excluir_documento:           { publica: false, fn: acaoExcluirDocumento },
    ler_imagem_documento:        { publica: false, fn: acaoLerImagemDocumento },
    salvar_imagem_documento:     { publica: false, fn: acaoSalvarImagemDocumento },

    listar_notas_mestre:         { publica: false, fn: acaoListarNotasMestre },
    salvar_nota_mestre:          { publica: false, fn: acaoSalvarNotaMestre },
    excluir_nota_mestre:         { publica: false, fn: acaoExcluirNotaMestre },

    listar_combates:             { publica: false, fn: acaoListarCombates },
    salvar_combate:              { publica: false, fn: acaoSalvarCombate },
    atualizar_combate:           { publica: false, fn: acaoAtualizarCombate },
    excluir_combate:             { publica: false, fn: acaoExcluirCombate },

    sincronizar_campanha:        { publica: false, fn: acaoSincronizarCampanha },
    ler_capa_campanha:           { publica: false, fn: acaoLerCapaCampanha },
    ler_capas:                   { publica: false, fn: acaoLerCapas },
    salvar_capa_campanha:        { publica: false, fn: acaoSalvarCapaCampanha },
  };
}

/* Quantas rolagens uma página traz. O histórico cresce sem teto, e
   baixar a tabela inteira para desenhar as últimas vinte linhas seria
   pagar caro por nada. */
var PAGINA_ROLAGENS = 50;
var MAX_PAGINA_ROLAGENS = 200;

var VIS_ROLAGEM_PUBLICA = 'publica';
var VIS_ROLAGEM_OCULTA = 'oculta';

/* Quanto tempo o atalho de idempotência de uma rolagem vale. Meia hora
   cobre com folga qualquer retentativa de rede; passado isso, a
   conferência volta a ser feita na planilha, onde ela é definitiva. */
var SEGUNDOS_IDEMPOTENCIA = 1800;

/* =====================================================================
   MARCAS DA MESA
   ---------------------------------------------------------------------
   Quem está com a campanha aberta precisa ver o que outra pessoa acabou
   de mudar — a vida que o mestre tirou, a iniciativa, o turno. Não há
   conexão aberta com o Apps Script: o navegador PERGUNTA, de tempos em
   tempos. O que decide se essa pergunta é barata é o que ela lê.

   Ler as abas a cada pergunta, com vinte pessoas perguntando a cada
   poucos segundos, seria encher a fila de leituras de planilha para, na
   imensa maioria das vezes, descobrir que nada mudou. Então a pergunta
   não lê planilha nenhuma: ela lê MARCAS.

   Uma marca é um valor curto no CacheService, uma por parte da campanha
   (campanha, membros, personagens, combates, documentos, rolagens). Toda
   gravação que muda uma parte troca a marca dela. O navegador guarda as
   marcas que já viu e, quando uma muda, busca de novo SÓ aquela parte —
   pelo caminho normal, com todas as conferências de permissão.

   A marca não carrega dado nenhum: é um carimbo de tempo mais um trecho
   aleatório. Saber que "os combates mudaram" não revela o combate.

   A LIMPEZA DO HISTÓRICO
   ---------------------------------------------------------------------
   `rolagens` muda com uma rolagem nova e com uma limpeza, e a página precisa
   saber qual das duas foi: a resposta que já estava a caminho continua boa
   depois de uma rolagem, e não depois de uma limpeza. `limpeza` diz isso: é a
   hora da última limpeza (rolagensLimpasEm, da própria campanha), posta por
   quem limpa e por quem registra uma rolagem, que já a leu dentro da trava.
   A mesma `limpeza` de antes prova que não houve outra. Uma diferente, ou
   nenhuma, não prova nada, e a página se protege: por isso ela não tem marca
   de reserva, que é igual por um minuto; sem valor no cache, ela não vai.

   QUANDO O CACHE PERDE A MARCA
   ---------------------------------------------------------------------
   O CacheService descarta entradas quando quer, e nenhuma dura mais que
   seis horas: toda campanha que ficou parada de um dia para o outro começa
   sem nenhuma. A primeira pergunta de quem é da mesa cria as que faltam
   (criarMarcasQueFaltam), com um valor que ninguém viu: cada página aberta
   busca essas partes uma vez, e daí em diante só o que mudar.

   Se o cache não guarda nem o que acabou de receber, fica a marca de
   reserva, que muda a cada minuto: quem está olhando busca a parte de novo
   uma vez por minuto. O pior caso é um minuto de atraso, nunca uma mudança
   perdida para sempre.

   QUEM GRAVA UMA MARCA
   ---------------------------------------------------------------------
   Só marcarMesa (uma mudança de verdade) e criarMarcasQueFaltam (o cache a
   perdeu), e as duas com um valor INÉDITO. Ninguém regrava um valor lido
   antes: entre a leitura e a gravação outra pessoa pode ter mudado aquela
   parte, e o valor antigo de volta diria às páginas que nada mudou. Era o que
   fazia a renovação, que esticava o prazo das marcas a cada quatro horas; ler
   de novo antes de gravar só encurta esse intervalo. Com valores inéditos, a
   ordem não importa: qualquer um que fique é diferente do que a página conhece.
   A marca vence em seis horas, é criada de novo, e cada página aberta relê
   aquela parte uma vez. A exceção é `limpeza`, a hora que está na planilha,
   gravada dentro da trava.
   ===================================================================== */

var PARTES_DA_MESA = ['campanha', 'membros', 'personagens', 'combates', 'documentos', 'rolagens', 'limpeza', 'hexatombe', 'hacking', 'perigos', 'viagens', 'oblivio', 'vampiro', 'goblins', 'brutal', 'tormenta20', 'ordem2', 'hda'];
var SEGUNDOS_MARCA = 21600;
var SEGUNDOS_PAPEL_EM_CACHE = 300;

function chaveDaMarca(campanhaId, parte) {
  return 'rama.mesa.' + String(campanhaId) + '.' + parte;
}

function marcaInedita() {
  return 't' + Date.now() + '-' + String(novoId()).replace(/-/g, '').slice(0, 8);
}

/* Troca a marca das partes pedidas (todas, sem lista). Chamada DEPOIS da
   gravação, dentro da mesma trava: quem perguntar em seguida já encontra
   a marca nova e o dado novo.

   `limpasEm`: a última limpeza do histórico, como está na campanha lida
   DENTRO da trava (0: nunca). Ver A LIMPEZA DO HISTÓRICO. */
function marcarMesa(campanhaId, partes, limpasEm) {
  if (!campanhaId) return;
  var lista = (partes && partes.length) ? partes : PARTES_DA_MESA;
  var valor = marcaInedita(), mapa = {};
  lista.forEach(function (p) {
    if (PARTES_DA_MESA.indexOf(p) >= 0) mapa[chaveDaMarca(campanhaId, p)] = valor;
  });
  if (limpasEm !== undefined) mapa[chaveDaMarca(campanhaId, 'limpeza')] = 'L' + instanteDe(limpasEm);
  try {
    cache().putAll(mapa, SEGUNDOS_MARCA);
  } catch (erro) {
    /* Sem cache a mesa continua funcionando: as marcas caem no passo de
       reserva e cada parte é buscada de novo uma vez por minuto. Mas a marca
       de antes, se ficou lá, esconderia esta mudança: melhor nenhuma. */
    try { cache().removeAll(Object.keys(mapa)); } catch (e) { /* o cache não responde */ }
  }
}

/* As marcas que acompanham os dados da campanha, vistas ANTES de qualquer
   leitura deles. Quem grava no meio troca a marca, a página recebe a de antes
   e a primeira pergunta mostra a diferença; ao contrário, ela receberia a marca
   nova com o dado velho, e nunca saberia. Quem carrega as abas antes de chegar
   a ler_campanha (o lote) anota primeiro. Ficam as primeiras vistas nesta
   execução, também quando a leitura recomeça: marca velha demais custa uma
   busca, e nova demais esconde uma mudança. */
function anotarMarcas(campanhaId) {
  var e = exec(), id = String(campanhaId || '');
  if (!e.marcasVistas) e.marcasVistas = Object.create(null);
  if (id && !e.marcasVistas[id]) e.marcasVistas[id] = lerMarcas(id).marcas;
  return e.marcasVistas[id];
}

/* → { marcas, faltam }. `faltam`: as partes sem marca no cache, que saem com a
   de reserva (`limpeza` não sai). Vazia se o cache não se deixou ler: isso não
   prova que alguma falta. Só lê: ver QUEM GRAVA UMA MARCA. */
function lerMarcas(campanhaId) {
  var chaves = PARTES_DA_MESA.map(function (p) { return chaveDaMarca(campanhaId, p); });
  var lidas = {}, leu = true;
  try { lidas = cache().getAll(chaves) || {}; } catch (erro) { lidas = {}; leu = false; }

  var reserva = 'r' + Math.floor(Date.now() / 60000);
  var saida = {}, faltam = [];
  PARTES_DA_MESA.forEach(function (p, i) {
    var v = lidas[chaves[i]];
    if (v) saida[p] = String(v);
    else { if (p !== 'limpeza') saida[p] = reserva; if (leu) faltam.push(p); }
  });
  return { marcas: saida, faltam: faltam };
}

/* Põe no cache as marcas que `lidas` (de lerMarcas) não achou, e em
   `lidas.marcas` as que ficaram valendo. `so`: só estas partes.

   Só para quem vai buscar os dados DEPOIS de receber a resposta, como a
   pergunta da sincronização. Criada depois de ler os dados, a marca nova
   esconderia o que alguém gravou no meio; por isso ler_campanha não cria.

   Uma gravação pode trocar a mesma marca no meio disto, e tanto faz qual das
   duas fica: a daqui também é inédita, e o dado já estava na planilha. Por isso
   não precisa da trava. O que responde é o que se LÊ de volta: se o cache não
   guardou, continua a de reserva — um valor novo por pergunta faria a página
   reler tudo a cada poucos segundos. */
function criarMarcasQueFaltam(campanhaId, lidas, so) {
  var faltam = lidas.faltam.filter(function (p) { return !so || so.indexOf(p) >= 0; });
  if (!faltam.length) return;
  var valor = marcaInedita(), mapa = {};
  var chaves = faltam.map(function (p) { return chaveDaMarca(campanhaId, p); });
  chaves.forEach(function (k) { mapa[k] = valor; });
  try {
    cache().putAll(mapa, SEGUNDOS_MARCA);
    var ficaram = cache().getAll(chaves) || {};
    faltam.forEach(function (p, i) { if (ficaram[chaves[i]]) lidas.marcas[p] = String(ficaram[chaves[i]]); });
  } catch (erro) { /* fica a de reserva */ }
}

/* O papel de quem pergunta, para a pergunta das marcas.

   Ele é guardado por alguns minutos numa chave que inclui as marcas de
   `membros` e de `campanha`: quando alguém entra, sai ou a visibilidade
   muda, a marca muda, a chave muda e o papel é conferido de novo na
   planilha. O papel em cache só decide se a pessoa recebe MARCAS — nunca
   dado: toda busca de conteúdo passa pela conferência completa. */
function papelParaMarcas(campanhaId, usuario, marcas) {
  var chave = 'rama.papel.' + epoca() + '.' + String(campanhaId) + '.' + String(usuario.id) +
    '.' + marcas.membros + '.' + marcas.campanha;
  var guardado = cacheLer(chave);
  if (guardado) return guardado === '-' ? null : guardado;

  var campanha = campanhaLeve(campanhaId);
  var papel = campanha ? papelNaCampanha(campanha, usuario) : null;
  cacheGravar(chave, papel || '-', SEGUNDOS_PAPEL_EM_CACHE);
  return papel;
}

function acaoSincronizarCampanha(corpo, usuario) {
  var id = String(corpo.campanhaId || '');
  if (!id) return { ok: false, erro: 'dados_invalidos' };

  var lidas = lerMarcas(id), marcas = lidas.marcas;
  var papel = papelParaMarcas(id, usuario, marcas);
  if (!papel) return { ok: false, erro: 'nao_encontrado' };

  /* O espectador só olha a campanha por fora: marcas de mesa não
     servem para nada a ele. Aqui a campanha existe e quem pergunta a alcança:
     um id qualquer não enche o cache. */
  var so = papel === PAPEL_ESPECTADOR ? ['campanha', 'membros'] : null;
  criarMarcasQueFaltam(id, lidas, so);
  if (so) marcas = { campanha: marcas.campanha, membros: marcas.membros };

  return { ok: true, dados: { papel: papel, mestre: papel === PAPEL_MESTRE, marcas: marcas } };
}

/* =====================================================================
   CAMPANHAS
   ===================================================================== */

function acaoListarCampanhas(corpo, usuario) {
  /* v2.46: as abas numa viagem, se houver o serviço avançado. */
  preCarregarAcoes(['listar_campanhas']);
  /* A descrição mora no dadosJson, e a lista mostra a descrição — mas
     só das campanhas que esta conta alcança. Numa planilha com trinta
     campanhas em que ela participa de três, o conteúdo lido é o de
     três. */
  var alcance = campanhasDoUsuarioCompletas(usuario);

  /* A VERSÃO da capa de cada uma, sem a imagem: a lista mostra a capa
     no lugar das iniciais, e o navegador pede as imagens em lote só das
     que ainda não tem (v2.16). As quatro primeiras colunas da aba de
     capas são curtas — a imagem é a quinta e não é tocada aqui. */
  var versaoDaCapa = {};
  lerLeves(ABAS.CAMPANHA_CAPAS).forEach(function (capa) {
    var id = String(capa.campanhaId);
    if (!alcance[id]) return;
    var quando = String(capa.atualizadoEm || '');
    if (quando) versaoDaCapa[id] = quando;
  });

  var lista = Object.keys(alcance).map(function (id) {
    var c = alcance[id].campanha;
    var papel = alcance[id].papel;
    var dados = alcance[id].dados || {};

    return {
      id: c.id,
      nome: c.nome,
      descricao: dados.descricao || '',
      visibilidade: visibilidadeDe(c.visibilidade),
      papel: papel,
      mestre: papel === PAPEL_MESTRE,
      criadoEm: c.criadoEm,
      atualizadoEm: c.atualizadoEm,
      rev: Number(c.rev) || 0,
      capaVersao: versaoDaCapa[String(c.id)] || '',
      sistema: sistemaDaCampanha(c, dados).id,
      /* Suplementos permitidos pela mesa, por sistema (v6.1). */
      suplementos: normalizarMapaDeSuplementos(dados.suplementos),
      /* As regras de Ordem da mesa sobre valores calculados: as fichas da
         campanha calculam com elas. Só as operações; o histórico vem na
         leitura da campanha. */
      regrasOrdem: operacoesDaMesaParaCliente(dados),
    };
  });

  /* As minhas primeiro, depois as que jogo, depois as que só observo:
     a lista responde "onde eu tenho algo a fazer" antes de "o que
     existe". */
  var peso = {};
  peso[PAPEL_MESTRE] = 0;
  peso[PAPEL_JOGADOR] = 1;
  peso[PAPEL_ESPECTADOR] = 2;

  lista.sort(function (a, b) {
    return (peso[a.papel] - peso[b.papel]) ||
           String(a.nome).localeCompare(String(b.nome), 'pt-BR');
  });

  /* A exclusão que não coube num pedido só: a lista de quem a pediu leva mais
     um pedaço, e diz o que ainda falta. */
  var resposta = { ok: true, dados: lista }, saindo = exclusoesDe(usuario);
  if (saindo.length) {
    continuarExclusao(saindo.map(function (c) { return c.id; }), Date.now() + LIMPEZA_DA_LISTA_MS, 1500);
    saindo = exclusoesDe(usuario);
    if (saindo.length) resposta.excluindo = saindo;
  }
  return resposta;
}

function acaoLerCampanha(corpo, usuario) {
  var marcas = anotarMarcas(corpo.campanhaId);
  preCarregarAcoes(['ler_campanha']);
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  var c = ctx.campanha;
  var dados = lerJson(c.dadosJson, {});

  var resposta = Object.assign({
    id: c.id,
    papel: ctx.papel,
    mestre: ctx.mestre,
    criadoEm: c.criadoEm,
    atualizadoEm: c.atualizadoEm,
  }, configDaCampanha(c, dados));
  if (ctx.mestre) resposta.decisoes = decisoesDaCampanha(c, dados);

  /* O sistema da campanha (v4.0) decide que ferramentas e mecânicas ela
     tem. `sistemaHerdado`: veio da regra de compatibilidade (campanha
     anterior à v4.0, que ainda não o diz) — ver Sistemas.gs. */
  var sistema = sistemaDaCampanha(c, dados);
  resposta.sistemaHerdado = sistema.herdado;
  /* Cada ferramenta e mecânica do sistema atual, pela chave (a de
     sempre: `hexatombe`, `hacking`, `perigos`, `oblivio`, `combate`…):
     ferramenta é true; mecânica opcional, só se está ligada — a aba
     aparece para o jogador apenas assim. O conteúdo vem pela leitura
     própria de cada uma. As de outro sistema com estado gravado vêm em
     `guardadas`: suspensas, intactas, de volta quando o sistema voltar. */
  var mecanicas = mecanicasDaCampanha(c.id, sistema.id);
  Object.keys(mecanicas.ligadas).forEach(function (chave) { resposta[chave] = mecanicas.ligadas[chave]; });
  resposta.guardadas = mecanicas.guardadas;
  /* A hora do servidor (v2.40): o navegador só notifica rolagens criadas
     depois dela — as antigas ficam no histórico, sem cartão. */
  resposta.agora = new Date().toISOString();

  resposta.capa = capaParaCliente(c.id);

  /* O ponto de partida das marcas: o navegador compara as próximas
     perguntas com estas. São as de antes dos dados: ver anotarMarcas. */
  resposta.marcas = marcas;

  /* Quem participa é informação da mesa, não segredo: o jogador precisa
     saber com quem joga. O que não sai daqui é qualquer dado interno
     das contas — só o mínimo para identificar. */
  if (ctx.papel !== PAPEL_ESPECTADOR) {
    resposta.membros = membrosParaCliente(c, membrosDaCampanha(c.id));
  }

  return { ok: true, rev: Number(c.rev) || 0, dados: resposta };
}

/* O que o mestre configurou, como sai para a tela. Vai para todo membro: o
   jogador precisa saber, por exemplo, que as rolagens do mestre estão ocultas,
   senão o histórico parece quebrado. */
function configDaCampanha(c, dados) {
  return {
    nome: c.nome,
    descricao: dados.descricao || '',
    visibilidade: visibilidadeDe(c.visibilidade),
    rolagensMestreOcultas: !!dados.rolagensMestreOcultas,
    ocultarStatusJogadores: !!dados.ocultarStatusJogadores,
    /* Limite de Dados nas ameaças (Arquivos Secretos 11, p. 103–104): o
       combate da campanha limita os testes das criaturas. */
    limiteDeDados: !!dados.limiteDeDados,
    /* Suplementos (v6.1): o que a mesa permite, por sistema. Ausente =
       todos; lista vazia = só o livro básico. Define o que vale nas escolhas
       feitas na campanha. */
    suplementos: normalizarMapaDeSuplementos(dados.suplementos),
    /* Regras da mesa sobre valores calculados (Ordem I): elas mudam os
       números das fichas da campanha. O histórico vai junto: quem mudou o
       quê, e quando. */
    regrasOrdem: regrasDaMesaParaCliente(dados),
    sistema: sistemaDaCampanha(c, dados).id,
  };
}

/* =====================================================================
   DECISÕES DA CAMPANHA
   ---------------------------------------------------------------------
   Cada assunto que o mestre decide tem a sua versão. Quem grava diz qual
   versão tinha na frente (`visto: { assunto: versão }`): se ela já é outra,
   alguém decidiu depois, nada entra, e volta `conflito` com o que vale agora.
   A revisão nova da campanha não serve no lugar dela: quem repete um pedido
   antigo pode ter acabado de recebê-la sem ter decidido nada.

   Assuntos diferentes não se atrapalham. Trocar o nome não derruba a remoção
   da capa que ficou esperando, e a remoção não traz o nome de volta.

   `operacaoId` é o da decisão, o mesmo em toda repetição dela. Quando a
   resposta se perdeu, é por ele que se sabe que já está feito.

   Mora no dadosJson da campanha e não cresce com o uso, porque de cada assunto
   só fica a última decisão:

     decisoes: { rev, inicio, de: { assunto: [versão, operação] } }

   `inicio` é a versão dos assuntos que ainda não estão em `de`. `rev` é a
   revisão da campanha quando isto foi escrito: um servidor anterior grava a
   campanha sem conhecer as versões, e a diferença entre as revisões conta como
   mudança em todos os assuntos. A campanha que nunca teve o registro começa
   com a própria revisão em todos.

   O pedido sem `visto` (a v10.0 e antes) segue pela revisão, como sempre.
   ===================================================================== */

var CAMPOS_DAS_DECISOES = {
  config: ['nome', 'descricao', 'visibilidade', 'rolagensMestreOcultas'],
  sistema: ['sistema'],
  suplementos: ['suplementos'],
  regras: ['regrasOrdem'],
  limite: ['limiteDeDados'],
  status: ['ocultarStatusJogadores'],
};
/* Além destes: `membros`, `capa` e a chave de cada mecânica que se liga e se
   desliga, que moram em outras abas (anotarDecisao). */

function assuntosDoPedido(dados) {
  return Object.keys(CAMPOS_DAS_DECISOES).filter(function (a) {
    return CAMPOS_DAS_DECISOES[a].some(function (campo) { return dados[campo] !== undefined; });
  });
}

function decisoesDaCampanha(campanha, guardado) {
  var g = guardado.decisoes && typeof guardado.decisoes === 'object' ? guardado.decisoes : {}, de = {};
  var porFora = Math.max(0, (Number(campanha.rev) || 0) - (Number(g.rev) || 0));
  Object.keys(g.de || {}).forEach(function (a) {
    var x = Array.isArray(g.de[a]) ? g.de[a] : [];
    de[a] = [(Number(x[0]) || 0) + porFora, porFora ? '' : String(x[1] || '')];
  });
  return { inicio: (Number(g.inicio) || 0) + porFora, de: de };
}
function versaoDaDecisao(decisoes, assunto) { return decisoes.de[assunto] ? decisoes.de[assunto][0] : decisoes.inicio; }

/* O pedido ainda vale? 'repetida': já está feito. 'conflito': alguém decidiu
   depois. '': segue. */
function situacaoDaDecisao(campanha, guardado, assuntos, corpo) {
  var d = decisoesDaCampanha(campanha, guardado), operacao = idDeOperacao(corpo.operacaoId || corpo.opId), visto = corpo.visto;
  if (operacao && assuntos.length && assuntos.every(function (a) { return !!d.de[a] && d.de[a][1] === operacao; })) return 'repetida';
  if (!visto || typeof visto !== 'object') return '';
  return assuntos.every(function (a) { return Number(visto[a]) === versaoDaDecisao(d, a); }) ? '' : 'conflito';
}

/* Uma versão nova destes assuntos. Quem chama grava a linha. */
function decidir(campanha, guardado, assuntos, operacao) {
  var d = decisoesDaCampanha(campanha, guardado);
  assuntos.forEach(function (a) { d.de[a] = [versaoDaDecisao(d, a) + 1, idDeOperacao(operacao)]; });
  guardado.decisoes = { rev: Number(campanha.rev) || 0, inicio: d.inicio, de: d.de };
}

/* O texto do dadosJson. O conteúdo da campanha vem antes do controle: sem lugar
   para os dois, esquece quem entrou e quem saiu, e toda decisão passa a contar
   como mudada — a que esperava em outra tela é conferida de novo. */
function textoDaCampanha(campanha, guardado) {
  var json = JSON.stringify(guardado);
  if (json.length <= MAX_CELULA) return json;
  var d = decisoesDaCampanha(campanha, guardado);
  guardado.decisoes = { rev: Number(campanha.rev) || 0, inicio: Object.keys(d.de).reduce(function (n, a) { return Math.max(n, d.de[a][0]); }, d.inicio), de: {} };
  delete guardado.entradas;
  delete guardado.sairam;
  return JSON.stringify(guardado);
}

/* Muda só o controle que está no dadosJson: nem a revisão nem a data da
   campanha. Um conteúdo que não se consegue ler, ou que ocupa a célula toda,
   fica como está. Só DENTRO da trava. */
function mudarConteudoDaCampanha(campanha, fn) {
  var guardado = lerJson(campanha.dadosJson, campanha.dadosJson ? null : {});
  if (!guardado) return;
  fn(guardado);
  var json = textoDaCampanha(campanha, guardado);
  if (json.length > 50000) return;
  campanha.dadosJson = json;
  atualizarLinha(ABAS.CAMPANHAS, campanha._linha, campanha);
}

/* A decisão sobre o que mora em outra aba. Vai DEPOIS do efeito: se a execução
   parar entre os dois, repetir faz o mesmo efeito de novo, que não muda nada,
   e anota. */
function anotarDecisao(campanha, assunto, operacao) {
  mudarConteudoDaCampanha(campanha, function (guardado) { decidir(campanha, guardado, [assunto], operacao); });
}

/* Ligar e desligar uma mecânica. O estado da mesa dela tem a revisão dele, mas
   essa todo mundo recebe ao abrir a campanha; quem liga diz também qual decisão
   tinha na frente (`visto`), e a de outra tela, tomada depois, prevalece mesmo
   que tenha voltado ao estado de antes. */
function situacaoDaMecanica(ctx, mecanica, corpo) {
  return situacaoDaDecisao(ctx.campanha, lerJson(ctx.campanha.dadosJson, {}), [mecanica], corpo);
}
function mecanicaSuperada(ctx, mecanica, corpo) { return situacaoDaMecanica(ctx, mecanica, corpo) === 'conflito'; }
/* O pedido repetido de quem ligou ou desligou, e parou antes de anotar. */
function completarDecisao(ctx, mecanica, corpo) {
  if (corpo.visto && situacaoDaMecanica(ctx, mecanica, corpo) === '') anotarDecisao(ctx.campanha, mecanica, corpo.opId);
}
/* A resposta leva as versões de agora a quem disse qual tinha visto. */
function comDecisoes(ctx, corpo, resposta) {
  if (corpo.visto) resposta.decisoes = decisoesDaCampanha(ctx.campanha, lerJson(ctx.campanha.dadosJson, {}));
  return resposta;
}

/* O diretório mínimo: o suficiente para reconhecer uma pessoa numa
   lista, e nada além. Nunca hashSenha, salt, token, sessão ou qualquer
   campo interno — nem por engano, porque a montagem é explícita campo a
   campo e não um "espalha o registro inteiro". */
function usuarioParaCliente(u, versaoPorId) {
  return {
    id: u.id,
    usuario: u.usuario,
    nome: u.nome || u.usuario,
    /* O avatar não vem aqui (v2.16): vem a versão dele, e o navegador
       pede as imagens em lote — ver "Imagens sob demanda" em
       Codigo.gs. Uma mesa de oito pessoas deixou de carregar oito
       avatares em toda abertura de campanha. */
    avatarVersao: (versaoPorId && versaoPorId[u.id]) || '',
  };
}

function membrosParaCliente(campanha, membros) {
  var usuarios = contasDoSistema();

  var envolvidos = [String(campanha.ownerId)];
  membros.forEach(function (m) { envolvidos.push(String(m.userId)); });

  var perfis = versoesDeAvatar(envolvidos);

  var saida = [];
  var vistos = {};

  /* O criador entra sempre, mesmo sem linha em MEMBROS. */
  if (usuarios[campanha.ownerId]) {
    saida.push(Object.assign(usuarioParaCliente(
      Object.assign({ id: campanha.ownerId }, usuarios[campanha.ownerId]), perfis), {
      papel: PAPEL_MESTRE,
      criador: true,
    }));
    vistos[campanha.ownerId] = true;
  }

  membros.forEach(function (m) {
    if (vistos[m.userId] || !usuarios[m.userId]) return;
    vistos[m.userId] = true;
    saida.push(Object.assign(usuarioParaCliente(
      Object.assign({ id: m.userId }, usuarios[m.userId]), perfis), {
      papel: String(m.papel) === PAPEL_MESTRE ? PAPEL_MESTRE : PAPEL_JOGADOR,
      criador: false,
    }));
  });

  return saida;
}

/* Quem pode aparecer numa lista de "quem vê" — só os ids, sem avatar
   nem nome. Montar a lista completa de participantes para depois usar
   apenas os identificadores obrigaria a ler os avatares de todo mundo
   para não mostrar nenhum deles. */
function idsDaMesa(campanha) {
  var conjunto = {};
  conjunto[String(campanha.ownerId)] = true;
  membrosDaCampanha(campanha.id).forEach(function (m) { conjunto[String(m.userId)] = true; });
  return conjunto;
}

function acaoListarUsuarios(corpo, usuario) {
  var contas = contasDoSistema();
  var ativos = Object.keys(contas)
    .filter(function (id) { return contas[id].ativo; })
    .map(function (id) { return Object.assign({ id: id }, contas[id]); });

  var perfis = versoesDeAvatar(ativos.map(function (u) { return u.id; }));

  var lista = ativos
    .map(function (u) { return usuarioParaCliente(u, perfis); })
    .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });

  return { ok: true, dados: lista };
}

function acaoCriarCampanha(corpo, usuario) {
  var dados = corpo.dados || {};
  var nome = String(dados.nome || '').trim().slice(0, 120);
  if (!nome) return { ok: false, erro: 'dados_invalidos' };
  /* v4.0: toda campanha nova diz o sistema. Sem ele, nada de supor um —
     a regra das campanhas antigas é só para as antigas. */
  var sistema = idDeSistema(dados.sistema);
  if (!sistemaConhecido(sistema)) return { ok: false, erro: 'dados_invalidos', campo: 'sistema' };

  var agora = new Date().toISOString();
  var descricao = String(dados.descricao || '').slice(0, 4000);
  /* Nasce privada. Um padrão que erra para o lado de esconder: quem quer
     público diz que quer. */
  var visibilidade = visibilidadeDe(dados.visibilidade);
  var operacao = idDeOperacao(corpo.operacaoId);
  var id = operacao ? idDaCriacao('campanha', usuario, operacao) : novoId();

  return comTrava(function () {
    if (operacao) {
      var ja = meuRegistro(ABAS.CAMPANHAS, id, usuario);
      if (ja && !emExclusao(ja)) {
        var tem = configDaCampanha(ja, lerJson(ja.dadosJson, {}));
        return respostaDoQueJaNasceu(ja, tem.nome === nome && tem.descricao === descricao && tem.visibilidade === visibilidade && tem.sistema === sistema,
          Object.assign(tem, { id: id, decisoes: decisoesDaCampanha(ja, lerJson(ja.dadosJson, {})) }));
      }
      if (ja || foiExcluida(usuario, id)) return { ok: false, erro: 'nao_encontrado', excluido: true };
    }

    inserir(ABAS.CAMPANHAS, {
      id: id,
      ownerId: usuario.id,
      nome: nome,
      visibilidade: visibilidade,
      criadoEm: agora,
      atualizadoEm: agora,
      rev: 1,
      dadosJson: JSON.stringify({
        sistema: sistema,
        descricao: descricao,
        rolagensMestreOcultas: false,
        ocultarStatusJogadores: false,
      }),
    });

    return { ok: true, rev: 1, dados: { id: id, sistema: sistema } };
  });
}

/* =====================================================================
   NASCER UMA VEZ SÓ, E NÃO RENASCER
   ---------------------------------------------------------------------
   A resposta de uma criação se perdeu, e a pessoa toca em Criar outra vez. O
   pedido leva a mesma `operacaoId`, e dela sai o id: o segundo acha o que o
   primeiro fez. Criar nunca grava por cima: se o rascunho mudou nesse meio
   tempo, a resposta diz (`igual: false`), com a revisão, e a tela faz uma
   edição comum, que confere o que alguém tenha mudado lá.

   E o que foi excluído não volta por um pedido antigo. De cada documento, nota
   e combate que sai fica a impressão digital do id (12 caracteres) no conteúdo
   da campanha, as últimas MAX_SAIRAM: só a página que ficou aberta com a
   criação sem resposta poderia repeti-la. A da campanha inteira vai para onde
   já moram as das criações de Homebrew (O QUE FOI EXCLUÍDO NÃO VOLTA, em
   Codigo.gs).
   ===================================================================== */

var MAX_SAIRAM = 40;

function respostaDoQueJaNasceu(registro, igual, dados) {
  var rev = Number(registro.rev) || 1;
  return { ok: true, repetida: true, igual: igual, rev: rev, dados: Object.assign({ id: String(registro.id), atualizadoEm: registro.atualizadoEm }, dados),
    editada: registro.rev === undefined ? String(registro.criadoEm) !== String(registro.atualizadoEm) : rev > 1 };
}

/* → { id } para criar, { registro } do que já nasceu, ou { recusa }. */
function nascerNaCampanha(que, definicao, campanha, corpo, usuario) {
  var operacao = idDeOperacao(corpo.operacaoId);
  if (!operacao) return { id: novoId() };
  var id = idDaCriacao(que + '|' + campanha.id, usuario, operacao), registro = acharPor(definicao, 'id', id);
  if (registro) return { registro: registro };
  var sairam = String(lerJson(campanha.dadosJson, {}).sairam || '') + '.';
  return sairam.indexOf('.' + digitalDaCriacao(id) + '.') >= 0 ? { recusa: { ok: false, erro: 'nao_encontrado', excluido: true } } : { id: id };
}

/* ANTES de a linha sair, e já na planilha quando ela sai. */
function anotarSaida(campanha, id) {
  mudarConteudoDaCampanha(campanha, function (guardado) {
    guardado.sairam = '.' + String(guardado.sairam || '').split('.').filter(Boolean).concat(digitalDaCriacao(id)).slice(-MAX_SAIRAM).join('.');
  });
  SpreadsheetApp.flush();
}

function acaoSalvarCampanha(corpo, usuario) {
  var dados = corpo.dados || {};

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var registro = ctx.campanha;
    var revAtual = Number(registro.rev) || 0;
    var revPedida = Number(corpo.rev);

    var guardado = lerJson(registro.dadosJson, {});
    var assuntos = assuntosDoPedido(dados), situacao = situacaoDaDecisao(registro, guardado, assuntos, corpo);
    function comoEsta() { return Object.assign(configDaCampanha(registro, guardado), { decisoes: decisoesDaCampanha(registro, guardado) }); }
    if (situacao === 'repetida') return { ok: true, repetida: true, rev: revAtual, dados: comoEsta() };
    if (situacao === 'conflito' || (!corpo.visto && Number.isFinite(revPedida) && revPedida !== revAtual)) {
      return { ok: false, erro: 'conflito', rev: revAtual, dados: comoEsta() };
    }

    var ocultarAntes = !!guardado.ocultarStatusJogadores;
    var visibilidadeAntes = visibilidadeDe(registro.visibilidade);

    /* O sistema da campanha (v4.0). Trocar não converte ficha nenhuma,
       não desvincula ninguém e não apaga nada: as ferramentas do sistema
       anterior ficam suspensas (exigirFerramenta), com o estado delas
       guardado, e voltam como estavam se a campanha voltar a ele. A
       campanha antiga, ao ser salva, passa a dizer o sistema que já
       usava (o da regra de compatibilidade). */
    var sistemaAntes = sistemaDaCampanha(registro, guardado);
    var sistemaPedido = dados.sistema !== undefined ? idDeSistema(dados.sistema) : '';
    if (dados.sistema !== undefined && !sistemaConhecido(sistemaPedido)) {
      return { ok: false, erro: 'dados_invalidos', campo: 'sistema' };
    }
    var trocouSistema = !!sistemaPedido && sistemaPedido !== sistemaAntes.id;
    if (sistemaPedido) guardado.sistema = sistemaPedido;
    else if (sistemaAntes.herdado && sistemaAntes.conhecido) guardado.sistema = sistemaAntes.id;
    if (trocouSistema) guardado.sistemaDesde = new Date().toISOString();

    if (dados.descricao !== undefined) guardado.descricao = String(dados.descricao).slice(0, 4000);
    /* Suplementos (v6.1): { sistema, ids } muda só o sistema pedido; os
       outros ficam (trocar o sistema da campanha não apaga nada). `ids`
       null volta ao padrão (todos). Só o mestre chega aqui. */
    if (dados.suplementos !== undefined) {
      var ps = dados.suplementos && typeof dados.suplementos === 'object' ? dados.suplementos : null;
      var sisSup = ps ? idDeSistema(ps.sistema) : '';
      if (!ps || !SUPLEMENTOS_DO_RAMA[sisSup] || (ps.ids !== null && !Array.isArray(ps.ids))) return { ok: false, erro: 'dados_invalidos', campo: 'suplementos' };
      var mapaSup = normalizarMapaDeSuplementos(guardado.suplementos);
      if (ps.ids === null) delete mapaSup[sisSup];
      else mapaSup[sisSup] = normalizarSelecaoDeSuplementos(sisSup, ps.ids);
      guardado.suplementos = mapaSup;
    }
    if (dados.rolagensMestreOcultas !== undefined) {
      guardado.rolagensMestreOcultas = !!dados.rolagensMestreOcultas;
    }
    /* Regras da mesa sobre valores calculados (Ordem I). Só o mestre
       chega aqui (exigirMestre); a lista inteira vem a cada gravação, é
       normalizada e conferida pelo módulo do site, e a mudança efetiva
       vira uma linha do histórico com autor e hora do servidor. */
    var mudouRegras = false;
    if (dados.regrasOrdem !== undefined) {
      var rr = receberRegrasDaMesa(guardado, dados.regrasOrdem, usuario);
      if (!rr.ok) return rr;
      mudouRegras = rr.mudou;
    }
    /* "Esconder status dos jogadores". Só chega aqui quem passou por
       exigirMestre — um jogador que mande o campo recebe sem_permissao
       antes de qualquer leitura. */
    if (dados.ocultarStatusJogadores !== undefined) {
      guardado.ocultarStatusJogadores = !!dados.ocultarStatusJogadores;
    }
    /* Limite de Dados nas ameaças (AS11 p. 103–104): ligar exige o
       suplemento permitido na campanha; desligar, sempre. */
    if (dados.limiteDeDados !== undefined) {
      if (dados.limiteDeDados === true) {
        var mapaLim = normalizarMapaDeSuplementos(guardado.suplementos);
        var selLim = Object.prototype.hasOwnProperty.call(mapaLim, 'ordem') ? mapaLim.ordem : null;
        if (selLim && selLim.indexOf('ordem.as11') < 0) return { ok: false, erro: 'suplemento_desligado', suplemento: 'ordem.as11' };
      }
      guardado.limiteDeDados = dados.limiteDeDados === true;
    }

    if (dados.nome !== undefined) {
      var nome = String(dados.nome).trim().slice(0, 120);
      if (nome) registro.nome = nome;
    }
    if (dados.visibilidade !== undefined) {
      registro.visibilidade = visibilidadeDe(dados.visibilidade);
    }

    decidir(registro, guardado, assuntos, corpo.operacaoId);
    registro.atualizadoEm = new Date().toISOString();
    registro.rev = guardado.decisoes.rev = revAtual + 1;
    registro.dadosJson = textoDaCampanha(registro, guardado);

    atualizarLinha(ABAS.CAMPANHAS, registro._linha, registro);

    /* Mudar a ocultação muda o que os cartões e os combates podem
       mostrar: as duas partes precisam ser buscadas de novo, e a busca
       nova já vem sem o que deixou de ser permitido. */
    var partes = ['campanha'];
    if (ocultarAntes !== !!guardado.ocultarStatusJogadores || trocouSistema || mudouRegras) partes.push('personagens', 'combates');
    if (visibilidadeAntes !== visibilidadeDe(registro.visibilidade)) partes.push('membros');
    marcarMesa(registro.id, partes);

    return { ok: true, rev: registro.rev, dados: comoEsta() };
  });
}

/* =====================================================================
   REGRAS DA MESA SOBRE VALORES CALCULADOS (Ordem I)
   ---------------------------------------------------------------------
   Guardadas no dadosJson da campanha: { operacoes, historico }. Quem
   grava é o mestre (acaoSalvarCampanha → exigirMestre); quem lê é todo
   membro e quem abre uma ficha da campanha (acaoLerPersonagem), porque
   os números da ficha dependem delas. O servidor confere a forma com o
   módulo do site (js/ordem/mesa-regras.js, copiado em Ordem.gs) e nunca
   executa fórmula nenhuma.
   ===================================================================== */

function regrasDaMesaParaCliente(dados) {
  if (typeof RAMAOrdemMesa === 'undefined') return { operacoes: [] };
  return RAMAOrdemMesa.normalizarRegrasDaCampanha(dados && dados.regrasOrdem);
}

function operacoesDaMesaParaCliente(dados) {
  return { operacoes: regrasDaMesaParaCliente(dados).operacoes };
}

/* A lista nova inteira. Recusa alvo desconhecido (ou de uma ficha só),
   fórmula que não se lê, referência inválida e ciclo entre fórmulas —
   das operações ativas; uma desativada pode ficar guardada como rascunho.
   Devolve { ok, mudou } ou o erro. */
function receberRegrasDaMesa(guardado, bruto, usuario) {
  if (typeof RAMAOrdemMesa === 'undefined') return { ok: false, erro: 'instalacao_incompleta' };
  var b = bruto && typeof bruto === 'object' && !Array.isArray(bruto) ? bruto : null;
  if (!b || !Array.isArray(b.operacoes) || b.operacoes.length > RAMAOrdemMesa.MAX_OPERACOES) {
    return { ok: false, erro: 'dados_invalidos', campo: 'regrasOrdem' };
  }
  var novas = RAMAOrdemMesa.normalizarOperacoes(b.operacoes, 'campanha');
  if (novas.length !== b.operacoes.length) {
    return { ok: false, erro: 'dados_invalidos', campo: 'regrasOrdem', problemas: ['Uma regra tem alvo desconhecido ou de uma ficha só.'] };
  }
  var problemas = [];
  var ativas = novas.filter(function (op) { return op.ativo !== false; });
  ativas.forEach(function (op) {
    RAMAOrdemMesa.problemasDaOperacao(op, 'campanha').forEach(function (p) { problemas.push(p); });
  });
  var ciclos = RAMAOrdemMesa.ciclosDasFormulas(ativas);
  if (ciclos.length) problemas.push('Ciclo entre fórmulas: ' + ciclos[0].join(' → ') + '.');
  if (problemas.length) return { ok: false, erro: 'dados_invalidos', campo: 'regrasOrdem', problemas: problemas.slice(0, 10) };

  var antes = RAMAOrdemMesa.normalizarRegrasDaCampanha(guardado.regrasOrdem);
  var linhas = RAMAOrdemMesa.diferencas(antes.operacoes, novas);
  if (!linhas.length) return { ok: true, mudou: false };
  var historico = (antes.historico || []).concat([{
    em: new Date().toISOString(),
    autor: String(usuario.nome || usuario.usuario || '').slice(0, 80),
    papel: 'mestre',
    mudancas: linhas,
  }]);
  guardado.regrasOrdem = RAMAOrdemMesa.normalizarRegrasDaCampanha({ operacoes: novas, historico: historico });
  return { ok: true, mudou: true };
}

/* A ficha de Ordem que sai da campanha levando a conta (a cópia de uma
   ficha recebida): as regras da mesa viram operações da ficha. */
function levarRegrasDaCampanha(ficha, campanhaId) {
  if (!ficha || !ficha.ordem || typeof RAMAOrdemMesa === 'undefined') return;
  var r = regrasDaCampanhaDaFicha({ campanhaId: campanhaId, tipoFicha: ficha.tipoFicha });
  if (r && r.operacoes.length) RAMAOrdemMesa.levarCampanha(ficha.ordem, r.operacoes, r.nome);
}

/* As operações da campanha de uma ficha, para quem a abre — inclusive
   quem não está na campanha (ficha compartilhada): os números precisam
   ser os mesmos que a mesa vê. Só as operações e o nome da campanha. Uma
   falha de leitura sobe: tomada por "sem regras", a ficha abriria com outros
   números, e a cópia dela perderia as regras de vez. */
function regrasDaCampanhaDaFicha(ficha) {
  var id = ficha && ficha.campanhaId ? String(ficha.campanhaId) : '';
  if (!id || typeof RAMAOrdemMesa === 'undefined') return undefined;
  /* Só a ficha de Ordem I calcula com elas. */
  if (ficha.tipoFicha && ficha.tipoFicha !== 'ordem') return undefined;
  var c = campanhaInteira(id);
  if (!c) return undefined;
  try {
    var regras = regrasDaMesaParaCliente(lerJson(c.dadosJson, {}));
    return { campanhaId: id, nome: String(c.nome || ''), operacoes: regras.operacoes };
  } catch (erro) {
    return undefined;
  }
}

/* =====================================================================
   EXCLUIR UMA CAMPANHA
   ---------------------------------------------------------------------
   É do CRIADOR, não de qualquer mestre. Um mestre promovido administra a
   campanha; desfazê-la continua sendo de quem a fez.

   O QUE SAI
     Cada aba diz, no esquema (Dados.gs, `campanha`), o que acontece com as
     linhas dela. É o mesmo contrato para a exclusão na tela, para a da conta
     (Admin.gs) e para a procura de sobras. Vale o que está na planilha, e não
     o sistema de agora: a mesa de um sistema que a campanha já deixou e a
     mecânica desligada saem também. As fichas são dos jogadores, e só perdem
     o vínculo.

   QUANDO ELA É ACEITA
     Numa gravação só: a linha da campanha passa a dizer que está em exclusão
     (emExclusao, em Codigo.gs). Antes dela nada mudou, e a campanha está
     inteira. Depois dela a campanha não existe para ninguém, e como toda
     gravação de mesa confere isso DENTRO da trava, o que é dela só pode
     diminuir. Por isso procurar o que falta dispensa a trava.

   QUEM TERMINA
     O próprio pedido, enquanto tiver tempo. O resto, quem vier depois: excluir
     de novo, a lista de campanhas de quem excluiu, em qualquer aparelho, a
     exclusão da conta dele e a rotina do console. Nada é anotado à parte: cada
     um olha o que AINDA existe e segue dali. A linha da campanha é a última a
     sair, porque é por ela que se sabe que falta alguma coisa.
   ===================================================================== */

var LIMPEZA_MS = 15000;
var LIMPEZA_DA_LISTA_MS = 3000;
/* Por quanto tempo seguido a limpeza segura a trava, e quantas faixas de
   linhas ela resolve de uma vez. */
var LIMPEZA_TURNO_MS = 4000;
var LIMPEZA_FAIXAS = 1000;
/* Poucas faixas, e as linhas saem da aba. Acima disso ficam vagas: cada faixa
   apagada é uma viagem, e as rolagens de uma campanha ficam espalhadas entre
   as das outras. Quem recolhe as vagas é /manutencao limpar-campanhas. */
var LIMPEZA_FAIXAS_APAGADAS = 25;

/* As abas com alguma coisa de campanha, na ordem da limpeza. A que só se acha
   por um registro de outra (`pai`) vem antes dela. */
function abasDaCampanha() {
  var abas = Object.keys(ABAS).map(function (k) { return ABAS[k]; });
  function so(destino, citaCampanha) {
    return abas.filter(function (d) { return d.campanha === destino && (d.colunas.indexOf('campanhaId') >= 0) === citaCampanha; });
  }
  return so('solta', true).concat(so('sai', false), so('sai', true));
}

/* A coluna que diz de que campanha é cada linha não se acha nesta aba: "nenhuma
   linha" não provaria nada. → qual coluna, ou '' */
function colunaQueFalta(definicao) {
  return seAbaExistir(definicao, '', function () {
    var pai = definicao.pai && ABAS[definicao.pai.aba], coluna = pai ? definicao.pai.coluna : 'campanhaId';
    if (!posicaoDaColuna(definicao, coluna)) return definicao.nome + '.' + coluna;
    return pai && !posicaoDaColuna(pai, pai.chave) ? pai.nome + '.' + pai.chave : '';
  });
}

/* Os números das linhas de `definicao` que são destas campanhas. */
function linhasDasCampanhas(definicao, ids) {
  return seAbaExistir(definicao, [], function () {
    var falta = colunaQueFalta(definicao);
    if (falta) throw new Error('Limpeza parada: a coluna ' + falta + ' não foi encontrada.');
    var coluna = 'campanhaId', alvos = ids;
    if (definicao.colunas.indexOf(coluna) < 0) {
      var pai = ABAS[definicao.pai.aba], pais = linhasPorValor(pai, [pai.chave, coluna]);
      coluna = definicao.pai.coluna;
      alvos = Object.keys(pais).map(function (k) { return k.split('\n'); })
        .filter(function (p) { return p[0] && ids.indexOf(p[1]) >= 0; }).map(function (p) { return p[0]; });
    }
    var mapa = alvos.length ? linhasPorValor(definicao, [coluna]) : {};
    return [].concat.apply([], alvos.map(function (id) { return mapa[id] || []; }));
  });
}

/* Só DENTRO da trava. Os registros vêm inteiros. Antes, o que a mesa ainda deve
   às fichas é gravado nelas; se não der, a exclusão nem começa. `menosDe`: a
   conta que sai junto, com as fichas dela. → { ok } ou a recusa. */
function aceitarExclusoes(campanhas, menosDe) {
  var recusa = null;
  if (typeof desejosAoSair === 'function') campanhas.some(function (c) {
    var r = desejosAoSair(c.id, function (f) { return !menosDe || String(f.ownerId) !== String(menosDe); });
    return !r.ok && (recusa = r);
  });
  if (recusa) return recusa;
  campanhas.forEach(function (c) {
    c.visibilidade = VIS_EXCLUINDO;
    c.atualizadoEm = new Date().toISOString();
    atualizarLinha(ABAS.CAMPANHAS, c._linha, c);
  });
  SpreadsheetApp.flush();
  /* Quem estava com a campanha aberta descobre na próxima pergunta. */
  avisarMesas(campanhas.map(function (c) { return c.id; }));
  return { ok: true };
}

/* Tira o que é destas campanhas até acabar ou passar de `prazo`, soltando a
   trava entre uma vez e outra. → { ok, fim }, ou a recusa da trava. Só para
   campanhas em exclusão ou que não existem mais, e FORA da trava. */
function limparCampanhas(ids, prazo, espera) {
  for (;;) {
    esquecerVarreduras();
    var faltam = abasDaCampanha().filter(function (d) { return linhasDasCampanhas(d, ids).length; });
    var r = comTrava(function () { return turnoDaLimpeza(ids, faltam, Math.min(prazo, Date.now() + LIMPEZA_TURNO_MS)); },
      espera || Math.max(1500, prazo - Date.now()));
    if (!r.ok || r.fim || Date.now() >= prazo) return r;
  }
}

function turnoDaLimpeza(ids, abas, ate) {
  var linhas = lerLeves(ABAS.CAMPANHAS).filter(function (c) { return ids.indexOf(String(c.id)) >= 0; });
  if (linhas.some(function (c) { return !emExclusao(c); })) throw new Error('Limpeza recusada: a campanha não está em exclusão.');

  if (!tirarDasAbas(abas, function (d) { return linhasDasCampanhas(d, ids); }, ate)) return { ok: true, fim: false };
  SpreadsheetApp.flush();
  apagarLinhas(ABAS.CAMPANHAS, linhas.map(function (c) { return c._linha; }));
  return { ok: true, fim: true };
}

/* Tira de cada aba, na ordem, as linhas que `quais` diz. Por menos tempo que
   haja, tira alguma coisa: repetir sempre termina. → acabou? `saiu` (opcional)
   recebe quantas saíram de cada uma. Só DENTRO da trava. */
function tirarDasAbas(abas, quais, ate, saiu) {
  return abas.every(function (d, i) {
    var faixas = emFaixas(quais(d));
    /* Os blocos ficam sempre no lugar: ver "O localizador", em Dados.gs. */
    var vagas = !!d.registro || faixas.length > LIMPEZA_FAIXAS_APAGADAS;
    while (faixas.length) {
      var linhas = [];
      faixas.splice(0, LIMPEZA_FAIXAS).forEach(function (f) { for (var l = f.inicio; l <= f.fim; l++) linhas.push(l); });
      if (d.campanha === 'solta') esvaziarColuna(d, linhas, 'campanhaId');
      else if (vagas) esvaziarLinhas(d, linhas);
      else apagarLinhas(d, linhas);
      if (saiu) saiu[d.nome] = (saiu[d.nome] || 0) + linhas.length;
      if (faixas.length && Date.now() >= ate) return false;
    }
    /* O que só se acha pelo pai já saiu da planilha quando a vez dele chega. */
    if (d.pai) SpreadsheetApp.flush();
    return i === abas.length - 1 || Date.now() < ate;
  });
}

/* A exclusão já foi aceita: uma falha daqui em diante não a desfaz, só deixa o
   resto para a próxima vez. → terminou? */
function continuarExclusao(ids, prazo, espera) {
  try {
    return limparCampanhas(ids, prazo, espera).fim === true;
  } catch (erro) {
    console.warn('R.A.M.A.: limpeza de campanha adiada: ' + erro);
    return false;
  }
}

/* As que esta conta excluiu e ainda não acabaram de sair. */
function exclusoesDe(usuario) {
  return lerLeves(ABAS.CAMPANHAS).filter(function (c) { return emExclusao(c) && meu(c, usuario); })
    .map(function (c) { return { id: String(c.id), nome: String(c.nome) }; });
}

/* → `estado`: 'concluida', ou 'limpando' quando ainda há o que tirar. Pedir de
   novo é continuar a mesma exclusão; `nao_encontrado` é não haver mais nada. */
function acaoExcluirCampanha(corpo, usuario) {
  var prazo = Date.now() + LIMPEZA_MS, id = String(corpo.campanhaId || '');
  var campanha = linhaLeve(ABAS.CAMPANHAS, 'id', id);
  if (!meu(campanha, usuario)) return { ok: false, erro: 'nao_encontrado' };

  if (!emExclusao(campanha)) {
    /* Sem poder limpar tudo, nem começa: a campanha continua em uso. */
    var falta = abasDaCampanha().map(colunaQueFalta).filter(Boolean)[0];
    if (falta) return { ok: false, erro: 'instalacao_incompleta', detalhe: falta };
    var aceita = comTrava(function () {
      var registro = meuRegistro(ABAS.CAMPANHAS, id, usuario);
      if (!registro) return { ok: false, erro: 'nao_encontrado' };
      if (emExclusao(registro)) return { ok: true };
      var pronta = aceitarExclusoes([registro]);
      if (pronta.ok) lembrarExcluidas(usuario, [id]);
      return pronta;
    });
    if (!aceita.ok) return aceita;
  }
  return { ok: true, dados: { estado: continuarExclusao([id], prazo) ? 'concluida' : 'limpando' } };
}

/* ---------------------------------------------------------------------
   O QUE EXCLUSÕES ANTIGAS DEIXARAM
   ---------------------------------------------------------------------
   Até a v10.0, excluir uma campanha tirava a linha dela primeiro, e não
   conhecia as abas dos sistemas. O que ficou, nenhuma tela alcança. Uma linha
   dessas só diz de quem é pelo id que cita: ele não existir, numa leitura
   inteira da aba em que existiria, é a prova de que ela sobrou.

   Sem a prova, fica: a linha que não diz de que campanha é, e todas, se a aba
   que serviria de prova não serve (registrosDaAba, em Dados.gs). A campanha em
   exclusão existe: o que é dela ainda está saindo. Uma leitura que falha não
   responde nada, e a pergunta inteira é refeita depois.

   Quem usa é o console: /manutencao campanhas conta, e /manutencao
   limpar-campanhas recolhe. O que a pessoa confirma são os ids que não existem,
   e cada lote prova de novo, com a trava: o que voltou a existir fica, e o que
   sumiu depois da pergunta não estava nela.
   --------------------------------------------------------------------- */

/* → { abas: { ABA: [{ registro, falta, id }] }, semProva: { ABA: quantas },
       vagas: { ABA: [linhas] }, saindo: [ids] }
   `falta` é a aba em que o dono, de id `id`, deveria estar.

   São muitas leituras, e só quem recolhe as faz com a trava. Sem ela, o que
   existe é visto antes e depois do resto: a campanha que nasce ou sai enquanto
   se lê aparece numa das vezes, e não passa por sobra. */
function sobrasDasCampanhas() {
  var abas = abasDaCampanha(), s = { abas: {}, semProva: {}, vagas: {}, saindo: [] }, provas = {}, antes = {};
  function prova(aba) { return provas[aba] || (provas[aba] = registrosDaAba(ABAS[aba])); }
  function existia(aba, id) { return !!antes[aba] && !!antes[aba][id]; }
  if (!exec().presa) {
    abas.forEach(function (d) {
      var de = d.pai ? d.pai.aba : 'CAMPANHAS';
      if (!antes[de]) antes[de] = seAbaExistir(ABAS[de], {}, function () { return registrosDaAba(ABAS[de]).por; });
    });
    esquecerVarreduras();
  }
  preCarregar(abas.concat(ABAS.CAMPANHAS).map(function (d) { return { definicao: d }; }));
  abas.forEach(function (d) { if (!antes[d.nome]) seAbaExistir(d, null, function () { lerLeves(d); }); });

  abas.forEach(function (d) {
    seAbaExistir(d, null, function () {
      var linhas = lerLeves(d), sobram = [], semProva = 0, vagas = [];
      linhas.forEach(function (l) {
        if (linhaEmBranco(d, l)) { vagas.push(l._linha); return; }
        var idDoPai = d.pai ? String(l[d.pai.coluna] || '') : '', pai = idDoPai && prova(d.pai.aba).por[idDoPai];
        var campanha = String(l.campanhaId || (pai && pai.campanhaId) || ''), falta = null;
        if (campanha && !prova('CAMPANHAS').por[campanha]) falta = { registro: l, falta: 'CAMPANHAS', id: campanha };
        else if (idDoPai && !pai) falta = { registro: l, falta: d.pai.aba, id: idDoPai };
        if (falta && existia(falta.falta, falta.id)) return;
        if (falta && prova(falta.falta).prova) sobram.push(falta);
        else if (falta || (!campanha && d.campanha === 'sai')) semProva++;
      });
      if (sobram.length) s.abas[d.nome] = sobram;
      if (semProva) s.semProva[d.nome] = semProva;
      if (vagas.length && !d.registro && d.campanha === 'sai') s.vagas[d.nome] = vagas;
    });
  });
  var campanhas = prova('CAMPANHAS').por;
  s.saindo = Object.keys(campanhas).filter(function (id) { return emExclusao(campanhas[id]); });
  return s;
}

/* Um lote, FORA da trava: { ok, feitos, fim, notas }. `confirmados`: os ids que
   a pessoa autorizou, pela aba em que faltam. */
function recolherSobrasDasCampanhas(confirmados) {
  var saindo = [];
  var r = comTrava(function () {
    var s = sobrasDasCampanhas(), pode = {}, saem = {}, saiu = {};
    Object.keys(confirmados).forEach(function (aba) { confirmados[aba].forEach(function (id) { pode[aba + id] = true; }); });
    Object.keys(s.abas).forEach(function (aba) {
      var linhas = s.abas[aba].filter(function (x) { return pode[x.falta + x.id]; });
      if (linhas.length) saem[aba] = linhas.map(function (x) { return x.registro._linha; });
    });
    var abas = abasDaCampanha(), comSobra = abas.filter(function (d) { return saem[d.nome]; });
    if (comSobra.length) {
      tirarDasAbas(comSobra, function (d) { return saem[d.nome]; }, Date.now() + LIMPEZA_TURNO_MS, saiu);
      return { ok: true, feitos: Object.keys(saiu).reduce(function (n, k) { return n + saiu[k]; }, 0), fim: false, notas: saiu };
    }
    /* Depois, as exclusões que pararam. Nesta ordem: terminada a última
       campanha, a aba vazia não provaria mais nada sobre as sobras. */
    saindo = s.saindo.slice(0, 10);
    if (saindo.length) return { ok: true };
    /* Por fim, as linhas que uma exclusão grande deixou vagas. */
    var vagas = 0;
    abas.some(function (d) { return (vagas = s.vagas[d.nome] ? apagarLinhas(d, vagasSemNada(d, s.vagas[d.nome])) : 0); });
    return { ok: true, feitos: vagas, fim: !vagas, notas: { 'linhas vagas': vagas } };
  });
  if (!r.ok || !saindo.length) return r;
  r = limparCampanhas(saindo, Date.now() + LIMPEZA_MS);
  return r.ok ? { ok: true, feitos: r.fim ? saindo.length : 0, fim: false, notas: { 'exclusões terminadas': r.fim ? saindo.length : 0 } } : r;
}
/* As de baixo primeiro, em poucas faixas, e lidas inteiras antes. */
function vagasSemNada(definicao, linhas) {
  var faixas = emFaixas(linhas).slice(-LIMPEZA_FAIXAS_APAGADAS), vao = [];
  var resto = definicao.colunas.slice(quantasLeves(definicao)).filter(function (c) { return c !== colunaDaHora(definicao); });
  faixas.forEach(function (f) { for (var l = f.inicio; l <= f.fim; l++) vao.push(l); });
  var lidas = lerColunas(definicao, vao, resto);
  return vao.filter(function (l) { return resto.every(function (c) { return !lidas[c][l]; }); });
}

/* =====================================================================
   PARTICIPANTES
   ---------------------------------------------------------------------
   A lista chega inteira e diz como a mesa fica. Ids de usuário, sempre:
   nome e username mudam, id não.

   Só a diferença é gravada: quem entra, quem muda de papel, quem sai. Quem
   continua não tem a linha apagada nem por um instante, e uma execução
   encerrada no meio deixa a mesa a caminho, nunca vazia; repetir termina.
   ===================================================================== */

function acaoSalvarParticipantes(corpo, usuario) {
  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var campanha = ctx.campanha, id = String(campanha.id);
    function comoEsta() {
      return { membros: membrosParaCliente(campanha, membrosDaCampanha(id)), decisoes: decisoesDaCampanha(campanha, lerJson(campanha.dadosJson, {})) };
    }
    var situacao = situacaoDaDecisao(campanha, lerJson(campanha.dadosJson, {}), ['membros'], corpo);
    if (situacao === 'conflito') return { ok: false, erro: 'conflito', dados: comoEsta() };
    if (situacao === 'repetida') return { ok: true, repetida: true, dados: comoEsta() };

    /* Só entra quem existe e está ativo. Um id inventado no console não
       vira membro — vira nada. */
    var ativos = {}, papel = {};
    lerTudo(ABAS.USUARIOS).forEach(function (u) { if (String(u.ativo) === 'true') ativos[u.id] = true; });
    (Array.isArray(corpo.membros) ? corpo.membros : []).forEach(function (m) {
      var quem = m && m.userId ? String(m.userId) : '';
      /* O criador não entra na lista: o papel dele não é editável e
         tirá-lo da própria campanha não pode ser possível. */
      if (!ativos[quem] || papel[quem] || quem === String(campanha.ownerId)) return;
      papel[quem] = String(m.papel) === PAPEL_MESTRE ? PAPEL_MESTRE : PAPEL_JOGADOR;
    });

    var tem = {}, saem = [], mudam = [], agora = new Date().toISOString();
    membrosDaCampanha(id).forEach(function (m) {
      var quem = String(m.userId);
      if (!papel[quem] || tem[quem]) { saem.push(m._linha); return; }
      tem[quem] = true;
      if (String(m.papel) !== papel[quem]) mudam.push(Object.assign(m, { papel: papel[quem] }));
    });
    var entram = Object.keys(papel).filter(function (quem) { return !tem[quem]; }).map(function (quem) {
      return { id: novoId(), campanhaId: id, userId: quem, papel: papel[quem], criadoEm: agora };
    });

    /* O que a mesa ainda deve às fichas de quem sai, antes de tudo. */
    function deixaAMesa(p) { return !papel[String(p.ownerId)] && String(p.ownerId) !== String(campanha.ownerId); }
    var saida = saem.length && typeof desejosAoSair === 'function' ? desejosAoSair(id, deixaAMesa) : { ok: true };
    if (!saida.ok) return saida;

    gravarCampos(ABAS.CAMPANHA_MEMBROS, mudam, ['papel']);
    inserirLinhas(ABAS.CAMPANHA_MEMBROS, entram);

    /* Quem saiu da campanha leva os personagens junto: manter a ficha
       de alguém que não participa mais dentro da mesa daria ao mestre
       acesso a um personagem de quem já foi embora. Antes da linha de quem
       sai, e pelo que está na planilha: se a execução parar aqui, repetir
       ainda acha as fichas. */
    esvaziarColuna(ABAS.PERSONAGENS, daCampanhaLeves(ABAS.PERSONAGENS, id)
      .filter(deixaAMesa)
      .map(function (p) { return p._linha; }), 'campanhaId');
    SpreadsheetApp.flush();
    apagarLinhas(ABAS.CAMPANHA_MEMBROS, saem);
    anotarDecisao(campanha, 'membros', corpo.operacaoId);

    /* Entrar ou sair muda o papel de alguém — e com ele o que cada parte
       pode mostrar. Todas as partes são buscadas de novo. */
    marcarMesa(id);

    return { ok: true, dados: comoEsta() };
  });
}

/* =====================================================================
   PERSONAGENS DA CAMPANHA
   ===================================================================== */

/* QUEM VÊ O QUÊ NOS CARTÕES
   ---------------------------------------------------------------------
     mestre          tudo de todos: os dados de cálculo, os recursos, o
                     controle de ajuste e o acesso à ficha
     dono            o mesmo, do PRÓPRIO personagem (de todos eles, se
                     tiver mais de um na mesa)
     outro jogador   identificação; recursos atuais e máximos — a menos
                     que o mestre tenha ligado "Esconder status dos
                     jogadores"; nada de ficha, escolhas ou inventário
     espectador      nada (a mesa não é dele)

   Ver o resumo de um personagem não abre a ficha: `podeAbrirFicha` é só
   rótulo para a tela, e ler_personagem continua recusando quem não é
   dono nem mestre. Com a ocultação ligada, os recursos dos outros NÃO
   entram na resposta — não há barra, número ou percentual para esconder
   com CSS, porque eles não chegam. */
function acaoListarPersonagensCampanha(corpo, usuario) {
  preCarregarAcoes(['listar_personagens_campanha']);
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  /* Espectador de campanha pública não recebe a mesa: ver que uma
     campanha existe não é ver quem joga nela com que ficha. */
  if (ctx.papel === PAPEL_ESPECTADOR) return { ok: true, dados: [] };

  var configDaMesa = lerJson(ctx.campanha.dadosJson, {});
  var ocultarStatus = !!configDaMesa.ocultarStatusJogadores;

  var donos = nomesDasContas();

  /* Três etapas, e a ordem é o ponto.

     Primeiro descobre QUAIS personagens são desta campanha, varrendo só
     as colunas leves. Depois lê a PROJEÇÃO de cada um — uma coluna
     curta, sem ficha, sem bloco, sem anotação (v2.16). Só as fichas
     cuja projeção não vale é que são remontadas.

     Antes da v2.15 esta tela lia a ficha completa e a foto de TODOS os
     personagens do sistema para desenhar os sete da mesa; até a v2.15
     ela remontava as sete fichas inteiras. Agora, com as projeções em
     dia, ela não abre ficha nenhuma — e a foto vira uma versão curta,
     pedida em lote só quando o navegador ainda não a tem. */
  var daMesa = lerLeves(ABAS.PERSONAGENS).filter(function (p) {
    return String(p.campanhaId) === String(ctx.campanha.id);
  });

  var painel = projecoesDosPersonagens(daMesa);
  var fotos = versoesDeFoto(daMesa);

  var lista = daMesa
    .map(function (p) {
      var souDono = meu(p, usuario);
      var proj = painel.porId[p.id];

      /* Uma ficha que não se montou aparece como tal: identificação e o
         aviso, sem números inventados e sem controles de ajuste — que
         gravariam por cima de uma ficha que ninguém conseguiu ler. */
      if (!proj) {
        return {
          id: p.id,
          nome: p.nome,
          /* Sem projeção não se sabe o sistema — e não se supõe um. */
          tipoFicha: '',
          classe: p.classe || '',
          origem: p.origem || '',
          ownerId: p.ownerId,
          dono: donos[p.ownerId] || '',
          souDono: souDono,
          detalhado: false,
          podeEditarRecursos: false,
          podeAbrirFicha: ctx.mestre || souDono,
          recursosVisiveis: false,
          fichaIlegivel: true,
          fotoVersao: fotos[p.id] || '',
          rev: Number(p.rev) || 0,
        };
      }

      /* O mestre e o dono veem o personagem inteiro no painel; os outros
         jogadores da mesa, a identificação e — se o mestre permitir — os
         recursos. */
      var detalhado = ctx.mestre || souDono;
      var recursosVisiveis = detalhado || !ocultarStatus;
      var saida = {
        id: p.id,
        nome: p.nome,
        /* O sistema que a projeção carrega, decidido na gravação. */
        tipoFicha: String(proj.tipo || ''),
        classe: p.classe || '',
        origem: p.origem || '',
        ownerId: p.ownerId,
        dono: donos[p.ownerId] || '',
        souDono: souDono,
        detalhado: detalhado,
        /* Rótulos para a tela. A decisão de verdade é de
           ajustar_personagem e ler_personagem, que conferem de novo. */
        podeEditarRecursos: detalhado,
        podeAbrirFicha: detalhado,
        recursosVisiveis: recursosVisiveis,
        /* A imagem não vem na listagem (v2.16): vem a VERSÃO dela, e o
           navegador pede em lote só as que ainda não tem — ver
           ler_fotos. */
        fotoVersao: fotos[p.id] || '',
        rev: Number(p.rev) || 0,
      };

      /* O resto do cartão é do sistema da ficha (Ordem.gs, Oblivio.gs,
         Universal.gs): cada um decide o que mostra para quem detalha e
         o que fica escondido com "Esconder status dos jogadores". Sem o
         módulo instalado, ou sem o bloco do sistema, o cartão fica com a
         identificação — nenhum número inventado. */
      var modulo = moduloDoSistema(saida.tipoFicha);
      if (modulo && modulo.painel && (!modulo.projecaoDoSistema || modulo.projecaoDoSistema(proj))) {
        Object.assign(saida, modulo.painel(proj, { detalhado: detalhado, recursosVisiveis: recursosVisiveis }));
      }
      /* v9.21.1: em Ordem e Ordem II, "Esconder status dos jogadores"
         esconde também a classe e a origem do cartão. */
      if (!recursosVisiveis && (saida.tipoFicha === 'ordem' || saida.tipoFicha === 'ordem2')) {
        saida.classe = '';
        saida.origem = '';
      }
      return saida;
    })
    .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });

  return { ok: true, dados: lista, config: { ocultarStatusJogadores: ocultarStatus } };
}

/* ---------------------------------------------------------------------
   As projeções de um punhado de personagens.

   Devolve { porId, remontadas }: a projeção de cada um, venha ela da
   coluna (o caminho normal) ou da ficha remontada (ficha ainda no
   formato antigo, projeção de outra versão do formato, coluna apagada,
   gravação feita por um backend que não conhece a coluna). Quem não
   estiver em `porId` é quem não se montou — e o cartão dele diz isso.

   Nenhuma listagem GRAVA para consertar projeção: a próxima gravação da
   ficha resolve sozinha, e reconstruirResumos() resolve em lote. Uma
   tela de leitura que grava é uma tela de leitura que disputa a trava.
   --------------------------------------------------------------------- */
/* No lote, a lista da mesa e a do combate mostram as mesmas fichas: a segunda
   usa as projeções que a primeira leu. Elas moram com as varreduras da aba, e
   somem com elas: ao obter a trava, ao gravar na aba e quando a leitura
   recomeça. Dentro da trava não se usa. Guarda-se o texto, e cada uma recebe
   um objeto só seu. Quem decide quais fichas pedir continua sendo cada ação. */
function projecoesDosPersonagens(registros) {
  var saida = { porId: {}, remontadas: 0 };
  if (!registros || !registros.length) return saida;

  var e = exec(), chaveDasLidas = ABAS.PERSONAGENS.nome + '#projecoes';
  var lidas = e.presa ? {} : (e.varreduras[chaveDasLidas] = e.varreduras[chaveDasLidas] || {});
  registros = registros.filter(function (p) {
    var g = lidas[p._linha];
    if (!g || g.id !== String(p.id)) return true;
    if (g.texto) { saida.porId[p.id] = lerJson(g.texto, null); anotar('resumosUsados'); }
    return false;
  });
  if (!registros.length) return saida;
  function guardar(p, texto) { lidas[p._linha] = { id: String(p.id), texto: texto }; }

  var textos = lerCelulas(ABAS.PERSONAGENS, registros, 'resumo');
  var faltando = [];
  var duvidosos = [];

  registros.forEach(function (p) {
    var proj = projecaoDoRegistro(p, textos[p._linha]);
    if (proj) { saida.porId[p.id] = proj; guardar(p, String(textos[p._linha])); anotar('resumosUsados'); return; }

    /* Tem projeção, mas de outra revisão. Pode ser só uma revisão que
       subiu sem o conteúdo mudar — a geração do manifesto diz. */
    var talvez = projecaoGuardada(textos[p._linha]);
    if (talvez && talvez.geracao) { duvidosos.push({ registro: p, projecao: talvez }); return; }

    faltando.push(p);
  });

  if (duvidosos.length) {
    var manifestos = lerCelulas(ABAS.PERSONAGENS,
      duvidosos.map(function (d) { return d.registro; }), 'armazenamento');

    duvidosos.forEach(function (d) {
      var m = manifestoDe(manifestos[d.registro._linha]);
      if (m && !m.invalido && String(m.geracao) === String(d.projecao.geracao)) {
        saida.porId[d.registro.id] = d.projecao;
        guardar(d.registro, String(textos[d.registro._linha]));
        anotar('resumosUsados');
        return;
      }
      faltando.push(d.registro);
    });
  }

  if (!faltando.length) return saida;

  var fichas = lerFichasDosPersonagens(faltando);
  faltando.forEach(function (p) {
    var lida = fichas[p.id];
    guardar(p, ''); /* a que não se monta também não se tenta de novo */
    if (!lida || !lida.ok) return;
    try {
      saida.porId[p.id] = projecaoDaFicha(lida.ficha);
      guardar(p, JSON.stringify(saida.porId[p.id]));
      saida.remontadas++;
      anotar('resumosRefeitos');
    } catch (erro) {
      console.warn('R.A.M.A.: projeção de ' + p.id + ' não montada: ' + erro);
    }
  });

  return saida;
}

/* A VERSÃO da foto de cada personagem — a data da última gravação —,
   sem a imagem. É o que deixa o navegador reaproveitar o que já baixou
   e pedir só o que mudou. A coluna da data é curta; a da imagem não é
   tocada aqui. */
function versoesDeFoto(registros) {
  var querido = {};
  (registros || []).forEach(function (p) { querido[String(p.id)] = true; });

  var linhas = lerLeves(ABAS.PERSONAGENS_FOTOS).filter(function (f) {
    return querido[String(f.personagemId)];
  });
  if (!linhas.length) return {};

  var datas = lerCelulas(ABAS.PERSONAGENS_FOTOS, linhas, 'atualizadoEm');

  var saida = {};
  linhas.forEach(function (f) {
    var v = String(datas[f._linha] || '');
    if (v) saida[String(f.personagemId)] = v;
  });
  return saida;
}

/* =====================================================================
   A PROJEÇÃO DO PERSONAGEM
   ---------------------------------------------------------------------
   O painel da mesa desenha oito cartões. Até a v2.15 ele remontava as
   oito fichas inteiras para isso — anotações, perícias, rituais,
   inventário completo — e jogava fora 95% do que leu. Numa mesa de oito
   fichas com anotações de verdade, meio megabyte atravessava o serviço
   do Sheets para desenhar oito caixinhas.

   A projeção é o que o cartão usa, e só isso, gravado na coluna
   `resumo` do personagem na MESMA gravação que publica a ficha. Ler a
   mesa passa a ser: varrer as colunas leves, ler uma coluna curta, e
   pronto — nenhuma ficha remontada, nenhum bloco lido.

   O QUE ELA CONTÉM, E POR QUE NÃO CONTÉM CONTA NENHUMA
   ---------------------------------------------------------------------
   Para uma ficha de Ordem, o máximo de PV/PE/Sanidade NÃO é calculado
   aqui: ele sai do motor de regras, que mora no navegador. A projeção
   guarda as mesmas ENTRADAS que a v2.15 mandava para o painel —
   `ordemParaPainel`, `itensParaPainel`, `resumoRecursos` — montadas
   pelas MESMAS funções que o painel já usava. Não existe uma segunda
   fórmula no servidor: existe o mesmo recorte, gravado em vez de
   recalculado.

     tipo            o sistema da ficha ('ordem', 'oblivio', 'universal'…)
     …               o recorte do sistema, montado pelo módulo dele
                     (projecao): Ordem guarda o bloco do painel, os itens
                     e o resumoRecursos; Oblívio, a Persona do painel;
                     Universal, atributos e status

   QUANDO ELA VALE
   ---------------------------------------------------------------------
   A projeção carrega a REVISÃO e a GERAÇÃO da ficha de onde saiu. Ela
   vale enquanto a revisão for a mesma da linha — e a revisão está entre
   as colunas leves, então conferir isso não custa leitura nenhuma. Se
   não bater (ficha ainda no formato antigo, coluna vazia, projeção de
   uma versão anterior do formato, gravação feita por um backend que não
   conhece esta coluna), o painel remonta AQUELA ficha e monta o cartão
   como sempre fez. Nenhuma listagem grava nada para consertar isso: a
   próxima gravação da ficha resolve sozinha, e reconstruirResumos()
   resolve em lote quando alguém quiser.

   Ela é DERIVADA e RECUPERÁVEL. A ficha continua sendo a fonte; perder
   toda a coluna custa desempenho, nunca dado.
   ===================================================================== */

var VERSAO_RESUMO = 1;

/* Uma projeção maior que isto não é gravada: fica o marcador `grande`,
   e o painel remonta a ficha. Nenhuma projeção real chega perto —
   `ordemParaPainel` já deixa os textos longos de fora —, e a célula não
   pode ser o teto de nada (v2.15). */
var LIMITE_RESUMO_PROJECAO = 40000;

function projecaoDaFicha(ficha) {
  /* O tipo é o sistema da ficha (o das antigas pela regra de
     compatibilidade, Sistemas.gs); o recorte, o do módulo dele. Sem o
     módulo, ou sem o bloco do sistema, fica só o tipo. */
  var p = { v: VERSAO_RESUMO, tipo: sistemaEfetivoDaFicha(ficha) };
  var modulo = moduloDaFicha(ficha);
  if (modulo && modulo.projecao) Object.assign(p, modulo.projecao(ficha));
  return p;
}

/* O texto que vai para a coluna. Chamado por publicarFicha, dentro da
   mesma gravação de uma linha que publica o manifesto: a projeção nunca
   fica apontando para uma geração que não foi confirmada, porque ela
   entra na planilha junto com o manifesto dela. */
function textoDaProjecao(ficha, geracao, rev) {
  var p;
  try {
    p = projecaoDaFicha(ficha);
  } catch (erro) {
    console.warn('R.A.M.A.: projeção não montada: ' + erro);
    return '';
  }

  p.geracao = String(geracao || '');
  p.rev = Number(rev) || 0;

  var texto = JSON.stringify(p);
  if (texto.length > LIMITE_RESUMO_PROJECAO) {
    return JSON.stringify({ v: VERSAO_RESUMO, geracao: p.geracao, rev: p.rev, grande: true });
  }
  return texto;
}

/* A projeção guardada, em forma legível — sem dizer ainda se ela vale
   para a linha de agora. */
function projecaoGuardada(texto) {
  if (!texto) return null;
  var p = lerJson(String(texto), null);
  if (!p || Number(p.v) !== VERSAO_RESUMO || p.grande) return null;
  return p;
}

/* A projeção guardada, se ela ainda valer para ESTE registro.

   A conferência barata é a REVISÃO, que está entre as colunas leves:
   bateu, vale. Não bateu, ainda pode valer — há gravações que sobem a
   revisão sem tocar no conteúdo (tirar alguém da mesa, excluir a
   campanha, vincular) —, e aí quem decide é a GERAÇÃO do manifesto, que
   só muda quando o conteúdo muda. Ver projecoesDosPersonagens. */
function projecaoDoRegistro(registro, texto) {
  var p = projecaoGuardada(texto === undefined ? registro.resumo : texto);
  if (!p) return null;
  if (Number(p.rev) !== (Number(registro.rev) || 0)) return null;
  return p;
}



/* QUANDO A FICHA ENTROU
   Tirar uma ficha da mesa vale para a vez em que ela está lá. Se saiu e voltou
   depois, um pedido antigo de tirá-la não pode alcançar a volta; e uma vida
   ajustada nesse meio tempo não é motivo para recusá-lo. O que separa os dois
   casos é a revisão com que a ficha entrou, guardada no conteúdo da campanha
   pelo começo do id: `entradas: { "1a2b3c4d": 57 }`. Quem sai sai do registro
   na entrada seguinte, então ele tem o tamanho da mesa. ANTES de a ficha
   receber o vínculo. */
function entradaDaFicha(personagemId) { return String(personagemId).slice(0, 8); }

function anotarEntrada(campanha, personagemId, rev) {
  mudarConteudoDaCampanha(campanha, function (guardado) {
    var antes = guardado.entradas || {}, entradas = {};
    daCampanhaLeves(ABAS.PERSONAGENS, campanha.id).forEach(function (p) {
      var chave = entradaDaFicha(p.id);
      if (antes[chave]) entradas[chave] = antes[chave];
    });
    entradas[entradaDaFicha(personagemId)] = rev;
    guardado.entradas = entradas;
  });
}

/* Põe ou tira um personagem da campanha.

   Duas pessoas podem fazer isso: o dono do personagem (que decide onde
   joga) e o mestre (que administra a mesa). Um estranho, não.

   Tirar é DESTA campanha. A ficha que não está nela já saiu: responde que deu
   certo, sem tocar em nada e sem dizer onde ela está. `visto` (opcional) é a
   revisão da ficha que a pessoa tinha na frente. */
function acaoVincularPersonagem(corpo, usuario) {
  return comTrava(function () {
    var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;
    if (ctx.papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };

    var vincular = corpo.vincular !== false;
    var personagem = acharPor(ABAS.PERSONAGENS, 'id', corpo.personagemId);
    var souDono = meu(personagem, usuario);
    if (!souDono && !ctx.mestre) return { ok: false, erro: 'nao_encontrado' };

    var campanhaAnterior = personagem ? personagem.campanhaId : '';
    var estaAqui = !!personagem && String(campanhaAnterior) === String(ctx.campanha.id);
    if (!vincular && !estaAqui) return { ok: true, jaFora: true };
    if (!personagem) return { ok: false, erro: 'nao_encontrado' };
    if (vincular && estaAqui) return { ok: true, rev: Number(personagem.rev) || 0 };
    var revNova = (Number(personagem.rev) || 0) + 1, saida;

    if (vincular) {
      /* `visto`: a revisão da ficha na lista de quem pede. Se ela mudou
         depois — entrou e saiu, ou foi para outra mesa —, um pedido antigo
         não a traz de volta. */
      if (corpo.visto !== undefined && Number(corpo.visto) !== revNova - 1) return { ok: false, erro: 'conflito', rev: revNova - 1 };
      /* Só entra personagem de quem é da mesa. Sem isto, um mestre
         poderia puxar para dentro a ficha de qualquer conta cujo id ele
         descobrisse — e ganharia acesso de edição sobre ela. */
      var papelDoDono = papelNaCampanha(ctx.campanha,
        { id: personagem.ownerId });
      if (papelDoDono !== PAPEL_MESTRE && papelDoDono !== PAPEL_JOGADOR) {
        return { ok: false, erro: 'sem_permissao' };
      }
      /* O que a campanha de antes ainda deve à ficha vai junto, na gravação
         do vínculo; se não der, ela não sai de lá. */
      saida = oQueAFichaLeva(personagem);
      if (!saida.ok) return saida;
      anotarEntrada(ctx.campanha, personagem.id, revNova);
      personagem.campanhaId = ctx.campanha.id;
    } else {
      var entrou = Number((lerJson(ctx.campanha.dadosJson, {}).entradas || {})[entradaDaFicha(personagem.id)]) || 0;
      if (corpo.visto !== undefined && entrou > Number(corpo.visto)) return { ok: false, erro: 'conflito', rev: revNova - 1 };
      saida = oQueAFichaLeva(personagem);
      if (!saida.ok) return saida;
      personagem.campanhaId = '';
    }

    /* O vínculo é a COLUNA (v2.15): é ela que decide permissão, e a
       leitura da ficha a põe dentro do que sai para o navegador — ver
       comVinculoDaColuna. Então vincular não regrava a ficha: grava três
       colunas e, se houver, o manifesto, que precisa acompanhar a
       revisão nova. Uma ficha de 300 mil caracteres entra ou sai da mesa
       sem ser lida nem reescrita.

       A revisão sobe mesmo assim: uma ficha aberta noutro aparelho ainda
       tem a campanha antiga, e gravá-la sem conflito a levaria de volta
       para lá. */
    personagem.atualizadoEm = new Date().toISOString();
    personagem.rev = revNova;

    if (saida.ficha) {
      saida.ficha.campanhaId = personagem.campanhaId || null;
      saida.ficha.atualizadoEm = personagem.atualizadoEm;
      var publicado = publicarFicha(personagem, saida.ficha, {});
      if (!publicado.ok) return publicado;
    } else vincularSemAFicha(personagem);

    marcarMesa(ctx.campanha.id, ['personagens', 'combates']);
    if (campanhaAnterior && String(campanhaAnterior) !== String(ctx.campanha.id)) {
      marcarMesa(campanhaAnterior, ['personagens', 'combates']);
    }

    return { ok: true, rev: personagem.rev };
  });
}
function oQueAFichaLeva(personagem) { return typeof desejoAoSair === 'function' ? desejoAoSair(personagem) : { ok: true }; }

/* Só as colunas do vínculo, já com a revisão nova em `personagem`. */
function vincularSemAFicha(personagem) {
  var campos = ['campanhaId', 'atualizadoEm', 'rev'];
  var manifesto = manifestoDe(personagem.armazenamento);
  if (manifesto && !manifesto.invalido) {
    manifesto.rev = personagem.rev;
    manifesto.operacao = '';
    personagem.armazenamento = JSON.stringify(manifesto);
    campos.push('armazenamento');
  }

  /* A projeção continua valendo — o conteúdo da ficha não mudou —,
     mas ela é conferida pela revisão, que mudou. Carimbar a revisão
     nova nela custa uma célula vizinha na mesma gravação; não fazer
     isso obrigaria o painel a remontar a ficha inteira na próxima
     abertura da mesa. */
  var projecaoAtual = projecaoDoRegistro(
    { rev: (Number(personagem.rev) || 0) - 1 }, personagem.resumo);
  if (projecaoAtual) {
    projecaoAtual.rev = personagem.rev;
    personagem.resumo = JSON.stringify(projecaoAtual);
    campos.push('resumo');
  }

  atualizarCampos(ABAS.PERSONAGENS, personagem, campos);
}

/* =====================================================================
   AJUSTE RÁPIDO DE STATUS E ATRIBUTO
   ---------------------------------------------------------------------
   Os botões [-] e [+] do painel do mestre. Poderiam reusar
   salvar_personagem, mas isso obrigaria a baixar a ficha inteira,
   alterar um número e devolver tudo — e duas pessoas mexendo em
   personagens diferentes disputariam a mesma gravação enorme.

   Aqui a alteração é cirúrgica: um campo, por id, com a revisão
   conferida do mesmo jeito. NÃO é um caminho paralelo mais frouxo — é
   o mesmo controle de concorrência sobre um payload menor. O servidor
   valida o alvo, o campo e o valor.
   ===================================================================== */

/* Os alvos de todo modelo de ficha: as listas de status e atributos que
   o núcleo da ficha tem. Um sistema acrescenta os dele (ajustes, em
   Sistemas.gs) — Ordem, o 'recurso': PV, PE, SAN e PD. */
var CAMPOS_AJUSTAVEIS = {
  status: ['atual', 'maximo'],
  atributo: ['valor'],
};

/* Os campos permitidos de um alvo, do núcleo ou de um sistema. */
function camposDoAjuste(alvo) {
  if (Object.prototype.hasOwnProperty.call(CAMPOS_AJUSTAVEIS, alvo)) return { campos: CAMPOS_AJUSTAVEIS[alvo] };
  var doSistema = ajustesDosSistemas()[alvo];
  return doSistema ? { campos: doSistema.def.campos, sistema: doSistema.sistema, def: doSistema.def } : null;
}

/* O item e o campo que um ajuste mexe, dentro da ficha. Devolve
   { item, campo } ou { erro }. O alvo de um sistema só existe numa ficha
   daquele sistema, com o bloco dele — mexer num bloco que ela não tem
   seria criar dado. */
function alvoDoAjuste(ficha, alvo, itemId, campo) {
  var permitido = camposDoAjuste(alvo);
  if (permitido && permitido.sistema) {
    var modulo = moduloDaFicha(ficha);
    if (!modulo || modulo.id !== permitido.sistema) return { erro: 'dados_invalidos' };
    return permitido.def.alvo(ficha, itemId);
  }

  var lista = alvo === 'status' ? (ficha.status || []) : (ficha.atributos || []);
  for (var i = 0; i < lista.length; i++) {
    if (String(lista[i].id) === String(itemId)) return { item: lista[i], campo: campo };
  }
  return { erro: 'nao_encontrado' };
}

function acaoAjustarPersonagem(corpo, usuario) {
  var alvo = String(corpo.alvo || '');
  var campo = String(corpo.campo || '');
  var operacao = idDeOperacao(corpo.operacaoId);

  var permitido = camposDoAjuste(alvo);
  if (!permitido || permitido.campos.indexOf(campo) < 0) return { ok: false, erro: 'dados_invalidos' };

  /* Só número de verdade. `Number("")`, `Number(null)` e `Number(false)`
     valem 0 — e um campo apagado não pode virar zero em silêncio. */
  var bruto = corpo.valor;
  var ehNumero = typeof bruto === 'number' ||
    (typeof bruto === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(bruto));
  if (!ehNumero) return { ok: false, erro: 'dados_invalidos' };
  var valor = Number(bruto);
  if (!Number.isFinite(valor)) return { ok: false, erro: 'dados_invalidos' };
  valor = Math.round(valor);
  if (valor < -99999 || valor > 999999) return { ok: false, erro: 'dados_invalidos' };
  if (permitido.def && !permitido.def.valido(corpo.itemId, valor)) return { ok: false, erro: 'dados_invalidos' };

  return comTrava(function () {
    /* Ação da mesa: só dono ou mestre (v2.44). Compartilhar a ficha não
       põe ninguém na campanha dela. */
    var acesso = personagemAcessivel(corpo.personagemId, usuario, { semCompartilhamento: true });
    if (!acesso.ok) return acesso;

    var registro = acesso.personagem;

    /* Pedido feito a partir de uma campanha: o personagem precisa
       continuar nela. Um cartão aberto há uma hora não pode mexer numa
       ficha que já foi tirada daquela mesa. */
    if (corpo.campanhaId !== undefined && corpo.campanhaId !== null &&
        String(registro.campanhaId || '') !== String(corpo.campanhaId)) {
      return { ok: false, erro: 'nao_encontrado' };
    }
    var revAtual = Number(registro.rev) || 0;
    var revPedida = Number(corpo.rev);

    if (Number.isFinite(revPedida) && revPedida !== revAtual) {
      /* O mesmo ajuste chegando de novo (a resposta se perdeu): já está
         aplicado. Responde com o valor que ficou, como a primeira
         resposta teria feito. */
      if (operacaoJaAplicada(registro, operacao)) {
        var ja = lerFichaDoPersonagem(registro);
        if (!ja.ok) return ja;
        var feito = alvoDoAjuste(ja.ficha, alvo, corpo.itemId, campo);
        return { ok: true, rev: revAtual, repetida: true, dados: { valor: feito.item ? feito.item[feito.campo] : valor } };
      }
      return { ok: false, erro: 'conflito', rev: revAtual };
    }

    /* A ficha inteira é lida e regravada: o ajuste muda um número, mas
       o conteúdo é um só. Ficha que não se monta não é ajustada — o
       número seria gravado sobre o que ninguém conseguiu ler. */
    var lido = lerFichaDoPersonagem(registro);
    if (!lido.ok) return lido;
    var ficha = comVinculoDaColuna(lido.ficha, registro);

    var achado = alvoDoAjuste(ficha, alvo, corpo.itemId, campo);
    if (achado.erro) return { ok: false, erro: achado.erro };
    var item = achado.item;
    campo = achado.campo;

    item[campo] = valor;

    /* A mesma regra que a ficha aplica: o atual não passa do máximo. */
    if (alvo === 'status') {
      var maximo = Number(item.maximo) || 0;
      if (maximo > 0 && Number(item.atual) > maximo) item.atual = maximo;
    }

    var agora = new Date().toISOString();
    ficha.atualizadoEm = agora;

    registro.atualizadoEm = agora;
    registro.rev = revAtual + 1;

    var publicado = publicarFicha(registro, ficha, { operacao: operacao });
    if (!publicado.ok) return publicado;

    marcarMesa(registro.campanhaId, ['personagens', 'combates']);

    return { ok: true, rev: registro.rev, dados: { valor: item[campo] } };
  });
}

/* =====================================================================
   HISTÓRICO DE ROLAGENS
   ===================================================================== */

/* A rolagem já aconteceu no navegador. Aqui ela só é registrada — o
   servidor NUNCA rola de novo.

   O `id` vem do cliente e é a chave de idempotência: se a rede falhar e
   o envio se repetir, a segunda gravação encontra a primeira e não faz
   nada. Sem isso, um retry viraria duas linhas no histórico com o mesmo
   resultado, e a mesa veria um ataque que nunca foi feito duas vezes.

   QUEM DECIDE É O MOMENTO DA GRAVAÇÃO
   Rolar é a gravação mais comum da mesa, e a permissão dela depende de três
   abas. A pergunta inteira é feita antes da trava; dentro dela, só são relidas
   as linhas em que a resposta se baseou. Se a campanha foi excluída, a pessoa
   saiu, a ficha deixou a mesa ou o mestre mudou a ocultação enquanto se
   esperava a vez, vale o que está lá agora. */
function acaoRegistrarRolagem(corpo, usuario) {
  var personagemId = String(corpo.personagemId || '');
  var antes = quemRola(corpo.campanhaId, personagemId, usuario);
  if (!antes.ok) return antes;

  var id = String(corpo.rolagemId || '').slice(0, 80);
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(id)) return { ok: false, erro: 'dados_invalidos' };

  var dados = corpo.dados;
  if (!dados || typeof dados !== 'object') return { ok: false, erro: 'dados_invalidos' };
  var oculta = dados.oculta === true;
  delete dados.oculta;

  /* A aparência (v2.40) é cosmética e nunca recusa a rolagem: o que não
     confere sai. Tema só por id e versão do catálogo, e só se a conta
     dona da escolha (a do personagem, ou quem rolou) o tem; cores só as
     conhecidas, em hexadecimal. Nada de caminho, URL ou CSS. */
  if (dados.aparencia !== undefined) {
    var aparencia = conferirAparenciaDaRolagem(dados.aparencia, antes.ficha ? antes.ficha.ownerId : usuario.id);
    if (aparencia) dados.aparencia = aparencia;
    else delete dados.aparencia;
  }

  var json = JSON.stringify(dados);
  if (json.length > MAX_CELULA) return { ok: false, erro: 'dados_grandes' };

  /* Atalho de idempotência.

     Quando o navegador reenvia uma rolagem porque a resposta se perdeu,
     o id é o MESMO — e quase sempre a segunda chegada acontece segundos
     depois da primeira, ainda dentro da janela do cache. Reconhecer
     ali evita entrar na trava e varrer a aba.

     O cache aqui ACELERA um caminho que já era correto sem ele. Se a
     entrada tiver sumido, a conferência na planilha acontece do mesmo
     jeito, e é ela que decide. Um cache vazio nunca produz linha
     duplicada; produz só uma conferência a mais. */
  var chaveDeIdempotencia = 'rama.rolagem.' + id;
  if (cacheLer(chaveDeIdempotencia)) {
    return { ok: true, dados: { id: id, repetida: true } };
  }

  return comTrava(function () {
    var agora = aindaRola(antes, personagemId, usuario);
    if (!agora.ok) return agora;

    /* Só a coluna de ids: para saber se este id já entrou não é preciso
       trazer mais nada de 1.500 linhas. */
    if (linhaDe(ABAS.CAMPANHA_ROLAGENS, 'id', id)) {
      cacheGravar(chaveDeIdempotencia, '1', SEGUNDOS_IDEMPOTENCIA);
      /* Já registrada. Responder ok mantém o cliente calmo e não cria
         a segunda linha. */
      return { ok: true, dados: { id: id, repetida: true } };
    }

    /* O histórico foi limpo depois do que a página viu ao enviá-la pela
       primeira vez (`visto`, a hora de uma resposta daqui): esta pode ser a
       repetição de uma que a limpeza apagou, e aqui não há como saber. Quem
       sabe é a página: a que nunca pode ter chegado vai de novo, com a hora
       de agora. Um site antigo não manda `visto` e segue como era. */
    var limpoEm = instanteDe(agora.config.rolagensLimpasEm);
    if (corpo.visto !== undefined && corpo.visto !== null && limpoEm > (Number(corpo.visto) || 0)) {
      return { ok: false, erro: 'historico_limpo', dados: { limpoEm: limpoEm } };
    }

    /* A visibilidade NÃO vem do cliente. Rolagem de jogador é sempre
       pública dentro da mesa; rolagem do mestre segue a configuração
       atual da campanha. Assim um navegador adulterado não consegue nem
       esconder o próprio resultado nem revelar o que o mestre escondeu.
       A que o mestre fez escondida diz isso (`oculta`): chegando atrasada,
       continua escondida, ou não entra se ele deixou de ser mestre. */
    if (oculta && !agora.mestre) return { ok: false, erro: 'sem_permissao' };
    var visibilidade = (agora.mestre && (oculta || agora.config.rolagensMestreOcultas))
      ? VIS_ROLAGEM_OCULTA
      : VIS_ROLAGEM_PUBLICA;

    inserir(ABAS.CAMPANHA_ROLAGENS, {
      id: id,
      campanhaId: agora.campanha.id,
      autorUserId: usuario.id,
      personagemId: personagemId,
      tipo: String(corpo.tipo || '').slice(0, 40),
      nome: String(corpo.nome || '').slice(0, 120),
      visibilidade: visibilidade,
      criadoEm: new Date().toISOString(),
      dadosJson: json,
    });

    cacheGravar(chaveDeIdempotencia, '1', SEGUNDOS_IDEMPOTENCIA);
    marcarMesa(agora.campanha.id, ['rolagens'], limpoEm);

    return { ok: true, dados: { id: id, visibilidade: visibilidade } };
  });
}

/* Quem rola, e em nome de quem: a campanha, o lugar da pessoa nela e a ficha.
   Só com colunas leves. */
function quemRola(campanhaId, personagemId, usuario) {
  var campanha = campanhaLeve(campanhaId), papel = papelNaCampanha(campanha, usuario);
  if (!papel) return { ok: false, erro: 'nao_encontrado' };
  if (papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };
  var r = { ok: true, campanha: campanha, mestre: papel === PAPEL_MESTRE, membro: meu(campanha, usuario) ? null : membroDaCampanha(campanha.id, usuario.id), ficha: null };
  if (!personagemId) return r;

  /* Se veio personagem, ele tem de ser desta campanha e desta pessoa (ou dela
     como mestre): registrar em nome de um personagem alheio colocaria no
     histórico uma rolagem que ninguém fez. Só as portas da mesa: ter a ficha
     compartilhada não deixa falar em nome do personagem (v2.44). */
  var acesso = personagemAcessivel(personagemId, usuario, { semCompartilhamento: true, leve: true });
  if (!acesso.ok) return { ok: false, erro: 'nao_encontrado' };
  if (String(acesso.personagem.campanhaId) !== String(campanha.id)) return { ok: false, erro: 'sem_permissao' };
  r.ficha = acesso.personagem;
  return r;
}

/* A mesma resposta, DENTRO da trava, com a configuração de agora. Se alguma das
   linhas mudou no que decide, ou de lugar, a pergunta inteira é refeita. */
function aindaRola(antes, personagemId, usuario) {
  function mudou(era, e, campos) { return campos.some(function (c) { return String(era[c]) !== String(e[c]); }); }
  var linhas = [{ definicao: ABAS.CAMPANHAS, registro: antes.campanha, inteira: true, campos: ['ownerId'] }];
  if (antes.membro) linhas.push({ definicao: ABAS.CAMPANHA_MEMBROS, registro: antes.membro, campos: ['campanhaId', 'userId', 'papel'] });
  if (antes.ficha) linhas.push({ definicao: ABAS.PERSONAGENS, registro: antes.ficha, campos: ['campanhaId', 'ownerId'] });
  var lidas = relerLinhas(linhas), campanha = lidas[0];
  if (!campanha || emExclusao(campanha) || linhas.some(function (l, i) { return !lidas[i] || mudou(l.registro, lidas[i], l.campos); })) {
    antes = quemRola(antes.campanha.id, personagemId, usuario);
    if (!antes.ok) return antes;
    campanha = lerLinha(ABAS.CAMPANHAS, antes.campanha._linha);
  }
  return { ok: true, campanha: campanha, mestre: antes.mestre, config: lerJson(campanha.dadosJson, {}) };
}

/* =====================================================================
   O HISTÓRICO, EM PÁGINAS DE CUSTO CONTROLADO
   ---------------------------------------------------------------------
   Até a v2.15 cada página do histórico varria as oito colunas leves da
   aba INTEIRA — 1.500 rolagens para mostrar 25 —, ordenava tudo e
   fatiava. O custo era o do histórico, não o da página, e crescia para
   sempre.

   Agora são duas coisas:

     o índice    uma chamada, UMA coluna (campanhaId), que dá os números
                 de linha desta campanha em ordem cronológica — porque
                 rolagem só entra no fim da aba, nunca no meio
     a página    as linhas do fim do índice para trás, lidas inteiras, só
                 as que a página precisa (mais uma margem para o que for
                 filtrado)

   O CURSOR
   ---------------------------------------------------------------------
   A página seguinte não é "pule 25": é "mais velhas que esta". O cursor
   carrega a data, a linha e o id, e o que decide é a DATA, com a LINHA
   desempatando. Assim uma rolagem nova no topo não empurra a paginação:
   nada é repetido e nada é pulado, mesmo com a mesa rolando dados
   enquanto alguém lê o histórico.

ONDE A PÁGINA SEGUINTE COMEÇA
   ---------------------------------------------------------------------
   O cursor se localiza pelo ID da última rolagem que ele entregou. Com
   o id, o índice diz exatamente em que posição parar — e isso vale
   mesmo que as linhas tenham mudado de número (o mestre limpou o
   histórico de OUTRA campanha e tudo subiu) e mesmo que várias
   rolagens tenham sido gravadas no mesmo milissegundo, caso em que a
   data não desempata nada.

   Por isso a primeira página lê UMA coluna (campanhaId) e as seguintes
   leem DUAS (id e campanhaId, que são vizinhas): a viagem é a mesma, e
   a coluna a mais só é paga por quem está rolando o histórico para
   trás.

   Se o id não estiver mais lá — o histórico foi limpo entre uma página
   e outra —, sobra a pista: a linha do cursor, com a data como
   conferência. Nesse caso, no pior cenário, uma rolagem já mostrada
   aparece de novo, e a tela a reconhece pelo id. Nunca o contrário:
   rolagem mais antiga não some.

   O TOTAL EXATO NÃO É CALCULADO
   ---------------------------------------------------------------------
   Contar quantas rolagens uma pessoa pode ver exige aplicar a
   filtragem de ocultas em todas as linhas — ou seja, a varredura que
   esta mudança existe para não fazer. A tela deixou de mostrar "N
   restantes" e passou a mostrar "Carregar mais", que é o que ela usa de
   verdade.
   ===================================================================== */

/* Quantas linhas a mais ler, além do tamanho da página, para cobrir as
   que a filtragem vai descartar. */
var MARGEM_DA_PAGINA = 10;

/* Quantas vezes insistir quando a filtragem come a página inteira (uma
   campanha em que quase tudo é rolagem oculta do mestre). */
var VOLTAS_DA_PAGINA = 4;

function cursorDaRolagem(r) {
  return String(r._linha) + '|' + String(r.criadoEm || '') + '|' + String(r.id);
}

function lerCursorDeRolagem(valor) {
  var texto = String(valor || '');
  if (!texto || texto.length > 200) return null;

  var partes = texto.split('|');
  if (partes.length < 3) return null;

  var linha = Number(partes[0]);
  var id = partes.slice(2).join('|');
  if (!(linha >= 2) || !/^[A-Za-z0-9_-]{8,80}$/.test(id)) return null;

  return { linha: linha, criadoEm: String(partes[1]), id: id };
}

/* Mais velha que o cursor? Data primeiro, linha desempatando. */
function antesDoCursor(r, cursor) {
  var data = String(r.criadoEm || '');
  if (data !== cursor.criadoEm) return data < cursor.criadoEm;
  return Number(r._linha) < Number(cursor.linha);
}

/* A ordem da página é EXATAMENTE a chave do cursor, ao contrário: data
   e, no empate, linha. As duas precisam concordar — uma ordenando por
   linha e a outra comparando por id deixaria escapar as rolagens
   gravadas no mesmo milissegundo. */
function maisNovaPrimeiro(a, b) {
  var da = String(a.criadoEm || '');
  var db = String(b.criadoEm || '');
  if (da !== db) return db < da ? -1 : 1;
  return Number(b._linha) - Number(a._linha);
}

/* As linhas desta campanha, em ordem cronológica — porque rolagem só
   entra no fim da aba. Com `comIds`, cada linha vem com o id junto, que
   é o que o cursor usa para se localizar. Uma chamada; uma coluna, ou
   duas vizinhas. */
function linhasDasRolagens(campanhaId, comIds) {
  if (!comIds) {
    var soCampanha = linhasPorValor(ABAS.CAMPANHA_ROLAGENS, ['campanhaId']);
    return (soCampanha[String(campanhaId)] || []).map(function (l) { return { linha: l, id: '' }; });
  }

  var mapa = linhasPorValor(ABAS.CAMPANHA_ROLAGENS, ['id', 'campanhaId']);
  var sufixo = '\n' + String(campanhaId);
  var lista = [];

  Object.keys(mapa).forEach(function (chave) {
    if (chave.length <= sufixo.length) return;
    if (chave.slice(chave.length - sufixo.length) !== sufixo) return;
    var id = chave.slice(0, chave.length - sufixo.length);
    mapa[chave].forEach(function (l) { lista.push({ linha: l, id: id }); });
  });

  lista.sort(function (a, b) { return a.linha - b.linha; });
  return lista;
}

/* As linhas são as que o índice disse? Se o histórico de alguém foi apagado
   entre as duas leituras, elas subiram, e a página sairia com rolagens de
   outra campanha, a menos ou em dobro. Com o cursor, cada linha tem o seu id;
   sem ele (a consulta que a mesa repete), vale a campanha, a falta e a
   repetição, sem ler a coluna dos ids da aba inteira. */
function conferirRolagens(campanhaId, pedidas, registros, vistas) {
  var ids = {};
  pedidas.forEach(function (x) { ids[x.linha] = x.id; });
  var certas = registros.length === pedidas.length && registros.every(function (r) {
    var id = String(r.id), nova = !vistas[id];
    vistas[id] = true;
    return nova && String(r.campanhaId) === String(campanhaId) && (!ids[r._linha] || ids[r._linha] === id);
  });
  if (!certas) throw planilhaMudou(ABAS.CAMPANHA_ROLAGENS);
  return registros;
}

function acaoListarRolagens(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  if (ctx.papel === PAPEL_ESPECTADOR) return { ok: true, dados: { rolagens: [], fim: true } };

  var limite = Number(corpo.limite) || PAGINA_ROLAGENS;
  limite = Math.max(1, Math.min(MAX_PAGINA_ROLAGENS, limite));

  var nomes = nomesDasContas();

  var cursor = lerCursorDeRolagem(corpo.cursor);
  var linhas = linhasDasRolagens(ctx.campanha.id, !!cursor);

  /* `pulo` é o contrato antigo (v2.15): "já tenho N". Continua aceito
     para um site que ainda não foi publicado com esta versão, e custa
     ler as N linhas que ele manda pular. */
  var pular = cursor ? 0 : Math.max(0, Number(corpo.pulo) || 0);

  var alto = linhas.length;
  var achouOCursor = false;

  if (cursor) {
    for (var c = linhas.length - 1; c >= 0; c--) {
      if (linhas[c].id !== cursor.id) continue;
      alto = c;
      achouOCursor = true;
      break;
    }
    /* O id sumiu (histórico limpo no meio da paginação): sobra a pista
       da linha, e a comparação por data conferindo. */
    if (!achouOCursor) {
      while (alto > 0 && linhas[alto - 1].linha >= cursor.linha) alto--;
    }
  }

  var pagina = [];
  var maisVelhaVista = null;
  var encheu = false;
  var voltas = 0;
  var i = alto;
  var vistas = {};

  while (!encheu && i > 0 && voltas < VOLTAS_DA_PAGINA) {
    var quantas = (limite - pagina.length) + MARGEM_DA_PAGINA + pular;
    var inicio = Math.max(0, i - quantas);

    var registros = conferirRolagens(ctx.campanha.id, linhas.slice(inicio, i),
      lerLinhas(ABAS.CAMPANHA_ROLAGENS, linhas.slice(inicio, i).map(function (x) { return x.linha; })), vistas);
    registros.sort(maisNovaPrimeiro);

    for (var k = 0; k < registros.length; k++) {
      var r = registros[k];
      maisVelhaVista = r;

      /* A FILTRAGEM ACONTECE AQUI, no servidor. Uma rolagem oculta do
         mestre não é escondida com CSS: ela nem chega ao navegador do
         jogador. */
      if (!ctx.mestre && String(r.visibilidade) === VIS_ROLAGEM_OCULTA) continue;

      /* Com o cursor localizado pelo id, o corte já garantiu que só
         vêm rolagens anteriores a ele. A comparação por data só entra
         quando o id não foi achado. */
      if (cursor && !achouOCursor && !antesDoCursor(r, cursor)) continue;
      if (pular > 0) { pular--; continue; }

      pagina.push(r);
      if (pagina.length >= limite) { encheu = true; break; }
    }

    /* Encheu no meio do lote: o que sobrou dele fica para a próxima
       página, que começa pelo cursor. Avançar `i` aqui pularia essas
       linhas para sempre. */
    if (encheu) break;

    i = inicio;
    voltas++;
  }

  /* Só é o fim quando as linhas acabaram sem encher a página. */
  var acabou = !encheu && i <= 0;

  /* O cursor da próxima página: a última que entrou. Se a filtragem
     comeu tudo, o da mais velha que foi OLHADA — senão pedir de novo
     devolveria a mesma coisa para sempre. */
  var ultima = pagina.length ? pagina[pagina.length - 1] : maisVelhaVista;

  return {
    ok: true,
    dados: {
      rolagens: pagina.map(function (r) {
        /* A linha já veio inteira da leitura da página: o resultado
           não custa uma segunda viagem. */
        var d = lerJson(r.dadosJson, {});
        /* Lida com a mesma régua da gravação: o que sai daqui nunca
           carrega um caminho ou uma cor fora do contrato. */
        if (d.aparencia !== undefined) {
          var ap = RAMATemasDados.normalizarAparenciaDaRolagem(d.aparencia);
          if (ap) d.aparencia = ap; else delete d.aparencia;
        }
        return {
          id: r.id,
          autorUserId: r.autorUserId,
          autor: nomes[r.autorUserId] || '',
          personagemId: r.personagemId || null,
          tipo: r.tipo,
          nome: r.nome,
          oculta: String(r.visibilidade) === VIS_ROLAGEM_OCULTA,
          criadoEm: r.criadoEm,
          resultado: d,
        };
      }),
      /* Verdadeiro quando não há mais nada antes desta página. */
      fim: acabou,
      proximo: acabou || !ultima ? null : cursorDaRolagem(ultima),
    },
  };
}

function acaoLimparRolagens(corpo, usuario) {
  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    /* Primeiro a hora desta limpeza, na própria campanha: é por ela que a
       repetição de uma rolagem apagada não volta, com ou sem cache, mesmo se
       a execução acabar antes de apagar tudo. Uma só, a última, sempre depois
       da anterior e de toda hora que daqui já saiu: um milissegundo à frente,
       para o empate com o que uma página viu não existir. Não é uma decisão sobre a campanha: a revisão não muda. */
    var guardado = lerJson(ctx.campanha.dadosJson, {});
    guardado.rolagensLimpasEm = new Date(Math.max(Date.now(), instanteDe(guardado.rolagensLimpasEm)) + 1).toISOString();
    ctx.campanha.dadosJson = textoDaCampanha(ctx.campanha, guardado);
    atualizarLinha(ABAS.CAMPANHAS, ctx.campanha._linha, ctx.campanha);

    /* Pelo índice de uma coluna, como a listagem: limpar não precisa
       ler o resultado de cada rolagem para apagá-la. */
    var removidas = apagarLinhas(ABAS.CAMPANHA_ROLAGENS,
      linhasDasRolagens(ctx.campanha.id, false).map(function (x) { return x.linha; }));
    marcarMesa(ctx.campanha.id, ['rolagens'], guardado.rolagensLimpasEm);

    return { ok: true, dados: { removidas: removidas } };
  });
}

/* =====================================================================
   DOCUMENTOS
   ---------------------------------------------------------------------
   Cada documento carrega a lista de quem pode vê-lo. Lista vazia
   significa NINGUÉM além do mestre — e "ninguém" é lido como ninguém,
   nunca como "todos".
   ===================================================================== */

function podeVerDocumento(documento, ctx, usuario) {
  if (ctx.mestre) return true;
  if (ctx.papel === PAPEL_ESPECTADOR) return false;

  var visiveis = lerJson(documento.visiveisJson, null);
  if (!Array.isArray(visiveis)) return false;

  return visiveis.some(function (id) { return String(id) === String(usuario.id); });
}

/* Em Ordem II, a pista ligada a um documento mostra ou esconde a ligação
   conforme quem pode vê-lo: quem está na mesa ou na ficha relê também. */
function partesDoDocumento(campanha) {
  return sistemaDaCampanha(campanha).id === 'ordem2' ? ['documentos', 'ordem2'] : ['documentos'];
}

function acaoListarDocumentos(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  var lista = daCampanha(ABAS.CAMPANHA_DOCUMENTOS, ctx.campanha.id)
    /* Filtrado ANTES de montar a resposta. O jogador sem permissão não
       recebe título, descrição nem sequer a existência do documento —
       não é display:none, é a linha não entrar no JSON. */
    .filter(function (d) { return podeVerDocumento(d, ctx, usuario); })
    .map(function (d) { return documentoParaCliente(d, ctx.mestre); })
    .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });

  return { ok: true, dados: lista };
}

function documentoParaCliente(d, mestre) {
  var saida = {
    id: d.id,
    nome: d.nome,
    descricao: d.descricao,
    criadoEm: d.criadoEm,
    atualizadoEm: d.atualizadoEm,
    rev: Number(d.rev) || 0,
  };
  /* Quem pode ver o documento não precisa saber quem MAIS pode.
     Essa lista é administração, e administração é do mestre. */
  if (mestre) saida.visiveis = lerJson(d.visiveisJson, []) || [];
  return saida;
}

function acaoSalvarDocumento(corpo, usuario) {
  var dados = corpo.dados || {};
  var nome = String(dados.nome || '').trim().slice(0, 120);
  if (!nome) return { ok: false, erro: 'dados_invalidos' };

  var descricao = String(dados.descricao || '').slice(0, 8000);

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    /* A lista de quem vê só é aceita de um mestre — e só com ids de
       gente que realmente participa. Um id qualquer enviado pelo
       console não vira permissão. */
    var membros = idsDaMesa(ctx.campanha);

    var visiveis = (Array.isArray(dados.visiveis) ? dados.visiveis : [])
      .map(String)
      .filter(function (id) { return membros[id]; });

    var agora = new Date().toISOString();
    function igual(d) { return String(d.nome) === nome && String(d.descricao) === descricao && String(d.visiveisJson) === JSON.stringify(visiveis); }

    /* Editar é por cima do que existe. O que foi excluído em outra tela não
       volta porque alguém ainda o tinha aberto: a pessoa é avisada, e decide. */
    if (dados.id) {
      var existente = acharPor(ABAS.CAMPANHA_DOCUMENTOS, 'id', dados.id);
      if (!existente || String(existente.campanhaId) !== String(ctx.campanha.id)) return { ok: false, erro: 'nao_encontrado', excluido: true };
      var revAtual = Number(existente.rev) || 0;
      var revPedida = Number(corpo.rev);
      if (Number.isFinite(revPedida) && revPedida !== revAtual) {
        if (igual(existente)) return { ok: true, repetida: true, dados: { id: existente.id }, rev: revAtual };
        return { ok: false, erro: 'conflito', rev: revAtual, dados: documentoParaCliente(existente, true) };
      }

      existente.nome = nome;
      existente.descricao = descricao;
      existente.visiveisJson = JSON.stringify(visiveis);
      existente.atualizadoEm = agora;
      existente.rev = revAtual + 1;

      atualizarLinha(ABAS.CAMPANHA_DOCUMENTOS, existente._linha, existente);
      marcarMesa(ctx.campanha.id, partesDoDocumento(ctx.campanha));
      return { ok: true, dados: { id: existente.id }, rev: existente.rev };
    }

    var novo = nascerNaCampanha('documento', ABAS.CAMPANHA_DOCUMENTOS, ctx.campanha, corpo, usuario);
    if (novo.recusa) return novo.recusa;
    if (novo.registro) return respostaDoQueJaNasceu(novo.registro, igual(novo.registro), documentoParaCliente(novo.registro, true));

    var id = novo.id;
    inserir(ABAS.CAMPANHA_DOCUMENTOS, {
      id: id,
      campanhaId: ctx.campanha.id,
      nome: nome,
      descricao: descricao,
      visiveisJson: JSON.stringify(visiveis),
      criadoEm: agora,
      atualizadoEm: agora,
      rev: 1,
    });

    marcarMesa(ctx.campanha.id, partesDoDocumento(ctx.campanha));
    return { ok: true, dados: { id: id }, rev: 1 };
  });
}

function acaoExcluirDocumento(corpo, usuario) {
  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var documento = acharPor(ABAS.CAMPANHA_DOCUMENTOS, 'id', corpo.documentoId);
    if (!documento || String(documento.campanhaId) !== String(ctx.campanha.id)) {
      return { ok: false, erro: 'nao_encontrado' };
    }
    if (corpo.visto !== undefined && Number(corpo.visto) !== (Number(documento.rev) || 0)) {
      return { ok: false, erro: 'conflito', rev: Number(documento.rev) || 0, dados: documentoParaCliente(documento, true) };
    }

    /* A imagem antes: parada no meio, a exclusão ainda acha o documento, e
       repetir termina. */
    anotarSaida(ctx.campanha, documento.id);
    var imagem = linhaLeve(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, 'documentoId', documento.id);
    if (imagem) apagarLinha(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, imagem._linha);
    SpreadsheetApp.flush();
    apagarLinha(ABAS.CAMPANHA_DOCUMENTOS, documento._linha);

    marcarMesa(ctx.campanha.id, partesDoDocumento(ctx.campanha));
    return { ok: true };
  });
}

/* A imagem é pedida à parte, e a permissão é conferida de novo aqui.
   Sem esta conferência, quem descobrisse o id de um documento
   restrito baixaria a imagem dele por fora da listagem. */
function acaoLerImagemDocumento(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  var documento = acharPor(ABAS.CAMPANHA_DOCUMENTOS, 'id', corpo.documentoId);
  if (!documento || String(documento.campanhaId) !== String(ctx.campanha.id)) {
    return { ok: false, erro: 'nao_encontrado' };
  }
  if (!podeVerDocumento(documento, ctx, usuario)) return { ok: false, erro: 'nao_encontrado' };

  var imagem = acharImagem(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, 'documentoId', corpo.documentoId);
  return { ok: true, dados: { imagem: imagemDe(imagem, 'imagem') } };
}

function acaoSalvarImagemDocumento(corpo, usuario) {
  var imagem = String(corpo.imagem || '');

  if (imagem && imagem.indexOf('data:image/') !== 0) return { ok: false, erro: 'dados_invalidos' };
  if (imagem.length > MAX_IMAGEM) return { ok: false, erro: 'dados_grandes' };

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var documento = acharPor(ABAS.CAMPANHA_DOCUMENTOS, 'id', corpo.documentoId);
    if (!documento || String(documento.campanhaId) !== String(ctx.campanha.id)) {
      return { ok: false, erro: 'nao_encontrado' };
    }

    var agora = agoraDepoisDe(documento);
    var existente = acharPor(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, 'documentoId', corpo.documentoId);

    /* `visto` (opcional) é a data do documento que a pessoa tinha na frente.
       A imagem que entrou depois dela é de outra tela, e fica; mudar só o
       texto não conta. */
    if (corpo.visto !== undefined && existente && instanteDe(existente.atualizadoEm) > instanteDe(corpo.visto)) {
      return imagemDe(existente, 'imagem') === imagem
        ? { ok: true, repetida: true, dados: { atualizadoEm: documento.atualizadoEm } }
        : { ok: false, erro: 'conflito', dados: { atualizadoEm: documento.atualizadoEm } };
    }

    if (existente) {
      existente.atualizadoEm = agora;
      if (!aplicarImagem(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, existente, 'imagem', imagem)) return { ok: false, erro: 'instalacao_incompleta', detalhe: 'imagemCont' };
      atualizarLinha(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, existente._linha, existente);
    } else {
      var novaDoc = { documentoId: corpo.documentoId, campanhaId: ctx.campanha.id, atualizadoEm: agora };
      if (!aplicarImagem(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, novaDoc, 'imagem', imagem)) return { ok: false, erro: 'instalacao_incompleta', detalhe: 'imagemCont' };
      inserir(ABAS.CAMPANHA_DOCUMENTOS_IMAGENS, novaDoc);
    }

    /* A data do documento acompanha a da imagem: é por ela que a aba
       Documentos, ao se atualizar sozinha, sabe que precisa baixar a
       imagem de novo. A revisão fica: trocar a imagem não é editar o
       texto, e não pode pôr em conflito quem está com o texto aberto. */
    documento.atualizadoEm = agora;
    atualizarLinha(ABAS.CAMPANHA_DOCUMENTOS, documento._linha, documento);

    marcarMesa(ctx.campanha.id, partesDoDocumento(ctx.campanha));
    return { ok: true, dados: { atualizadoEm: agora } };
  });
}

/* =====================================================================
   CAPA DA CAMPANHA
   ---------------------------------------------------------------------
   Uma imagem por campanha, numa aba própria (CAMPANHA_CAPAS). Três
   regras:

     · só o mestre grava, troca ou remove — exigirMestre, sempre;
     · ler passa por contextoDaCampanha, então a capa de campanha privada
       não sai para quem está de fora, nem pedindo pelo id direto; a de
       campanha pública aparece para o espectador, como o nome e a
       descrição;
     · a imagem chega pronta do navegador (recortada, reduzida e
       comprimida por js/imagem.js) e é recusada — nunca aparada — se
       passar do limite da célula. Imagem cortada no meio é imagem
       quebrada.
   ===================================================================== */

var FORMATO_DE_CAPA = /^data:image\/(webp|jpeg|png|gif);base64,[A-Za-z0-9+\/]+=*$/;
var LADO_MAXIMO_DA_CAPA = 4096;

/* Se a campanha tem capa, pelas colunas leves. */
function capaDaCampanha(campanhaId) {
  var alvo = String(campanhaId);
  var linhas = lerLeves(ABAS.CAMPANHA_CAPAS);
  for (var i = 0; i < linhas.length; i++) {
    if (String(linhas[i].campanhaId) === alvo) {
      return {
        existe: true,
        atualizadoEm: linhas[i].atualizadoEm,
        largura: Number(linhas[i].largura) || 0,
        altura: Number(linhas[i].altura) || 0,
        registro: linhas[i],
      };
    }
  }
  return { existe: false };
}

/* Se há capa, de que tamanho e de quando. A imagem vem por ler_capa_campanha,
   que confere o acesso de novo. */
function capaParaCliente(campanhaId) {
  var capa = capaDaCampanha(campanhaId);
  return capa.existe ? { existe: true, atualizadoEm: capa.atualizadoEm, largura: capa.largura, altura: capa.altura } : { existe: false };
}

function acaoLerCapaCampanha(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  var capa = capaDaCampanha(ctx.campanha.id);
  if (!capa.existe) return { ok: true, dados: { imagem: '', atualizadoEm: '', largura: 0, altura: 0 } };

  /* As medidas são as da leitura da imagem (lerColunas), e não as de antes. */
  var r = capa.registro, lida = imagensComVersao(ABAS.CAMPANHA_CAPAS, [r], 'imagem')[r._linha];
  return {
    ok: true,
    dados: { imagem: lida.imagem, atualizadoEm: lida.versao, largura: Number(r.largura) || 0, altura: Number(r.altura) || 0 },
  };
}

/* imagem vazia remove a capa. */
/* As capas de um punhado de campanhas, numa viagem.

   A regra de acesso é a mesma de `ler_capa_campanha`: quem alcança a
   campanha vê a capa dela — membro, ou espectador de campanha pública.
   Campanha que a conta não alcança simplesmente não aparece na
   resposta, sem dizer se ela existe. */
function acaoLerCapas(corpo, usuario) {
  var ids = Array.isArray(corpo.campanhaIds) ? corpo.campanhaIds : [];
  if (!ids.length || ids.length > MAX_IMAGENS_POR_PEDIDO) return { ok: false, erro: 'dados_invalidos' };

  var alcance = campanhasDoUsuario(usuario);
  var querido = {};
  ids.forEach(function (id) { if (alcance[String(id)]) querido[String(id)] = true; });

  var linhas = lerLeves(ABAS.CAMPANHA_CAPAS).filter(function (capa) {
    return querido[String(capa.campanhaId)];
  });
  if (!linhas.length) return { ok: true, dados: {} };

  var capas = imagensComVersao(ABAS.CAMPANHA_CAPAS, linhas, 'imagem'), saida = {};
  linhas.forEach(function (capa) { saida[String(capa.campanhaId)] = capas[capa._linha]; });

  return { ok: true, dados: saida };
}

function acaoSalvarCapaCampanha(corpo, usuario) {
  if (typeof corpo.imagem !== 'string') return { ok: false, erro: 'dados_invalidos' };
  var imagem = corpo.imagem;

  if (imagem.length > MAX_IMAGEM) return { ok: false, erro: 'dados_grandes' };
  if (imagem && !FORMATO_DE_CAPA.test(imagem)) return { ok: false, erro: 'dados_invalidos' };

  var largura = Math.round(Number(corpo.largura));
  var altura = Math.round(Number(corpo.altura));
  if (imagem && !(largura >= 1 && largura <= LADO_MAXIMO_DA_CAPA &&
                  altura >= 1 && altura <= LADO_MAXIMO_DA_CAPA)) {
    return { ok: false, erro: 'dados_invalidos' };
  }

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    function comoEsta() {
      return Object.assign(capaParaCliente(ctx.campanha.id), { decisoes: decisoesDaCampanha(ctx.campanha, lerJson(ctx.campanha.dadosJson, {})) });
    }
    var situacao = situacaoDaDecisao(ctx.campanha, lerJson(ctx.campanha.dadosJson, {}), ['capa'], corpo);
    if (situacao === 'conflito') return { ok: false, erro: 'conflito', dados: comoEsta() };
    if (situacao === 'repetida') return { ok: true, repetida: true, dados: comoEsta() };

    /* Achar a linha sem ler a imagem antiga, que vai ser substituída. */
    var existente = linhaLeve(ABAS.CAMPANHA_CAPAS, 'campanhaId', ctx.campanha.id);
    var agora = new Date().toISOString();

    if (!imagem) {
      if (existente) apagarLinha(ABAS.CAMPANHA_CAPAS, existente._linha);
      anotarDecisao(ctx.campanha, 'capa', corpo.operacaoId);
      marcarMesa(ctx.campanha.id, ['campanha']);
      return { ok: true, dados: comoEsta() };
    }

    if (existente) {
      existente.atualizadoEm = agora;
      existente.largura = largura;
      existente.altura = altura;
      var colunasCapa = aplicarImagem(ABAS.CAMPANHA_CAPAS, existente, 'imagem', imagem);
      if (!colunasCapa) return { ok: false, erro: 'instalacao_incompleta', detalhe: 'imagemCont' };
      atualizarCampos(ABAS.CAMPANHA_CAPAS, existente, ['atualizadoEm', 'largura', 'altura'].concat(colunasCapa));
    } else {
      var novaCapa = { campanhaId: ctx.campanha.id, atualizadoEm: agora, largura: largura, altura: altura };
      if (!aplicarImagem(ABAS.CAMPANHA_CAPAS, novaCapa, 'imagem', imagem)) return { ok: false, erro: 'instalacao_incompleta', detalhe: 'imagemCont' };
      inserir(ABAS.CAMPANHA_CAPAS, novaCapa);
    }

    anotarDecisao(ctx.campanha, 'capa', corpo.operacaoId);
    marcarMesa(ctx.campanha.id, ['campanha']);
    return { ok: true, dados: comoEsta() };
  });
}

/* =====================================================================
   NOTAS DO MESTRE
   ---------------------------------------------------------------------
   Privadas. Toda ação aqui começa por exigirMestre() — não existe
   variação "para jogador" destas funções, e é de propósito: a forma
   mais segura de nunca vazar uma nota é não haver caminho de código que
   a devolva a quem não é mestre.
   ===================================================================== */

function acaoListarNotasMestre(corpo, usuario) {
  var ctx = exigirMestre(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  var linhas = daCampanhaLeves(ABAS.CAMPANHA_NOTAS, ctx.campanha.id);

  /* O conteúdo das notas é a coluna pesada, e é lido só das notas desta
     campanha — não das de todas as campanhas do sistema. */
  var conteudos = lerCelulas(ABAS.CAMPANHA_NOTAS, linhas, 'conteudo');

  var lista = linhas
    .map(function (n) { return notaParaCliente(n, conteudos[n._linha]); })
    .sort(function (a, b) { return String(a.titulo).localeCompare(String(b.titulo), 'pt-BR'); });

  return { ok: true, dados: lista };
}

function notaParaCliente(n, conteudo) {
  return {
    id: n.id,
    personagemId: n.personagemId || null,
    pasta: n.pasta || '',
    titulo: n.titulo,
    conteudo: conteudo || '',
    criadoEm: n.criadoEm,
    atualizadoEm: n.atualizadoEm,
  };
}

function acaoSalvarNotaMestre(corpo, usuario) {
  var dados = corpo.dados || {};
  var titulo = String(dados.titulo || '').trim().slice(0, 160);
  if (!titulo) return { ok: false, erro: 'dados_invalidos' };

  var conteudo = String(dados.conteudo || '');
  if (conteudo.length > MAX_CELULA) return { ok: false, erro: 'dados_grandes' };

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    /* Nota associada a personagem só vale se o personagem for mesmo
       desta campanha. */
    var personagemId = String(dados.personagemId || '');
    if (personagemId) {
      var p = acharPor(ABAS.PERSONAGENS, 'id', personagemId);
      if (!p || String(p.campanhaId) !== String(ctx.campanha.id)) personagemId = '';
    }

    var agora = new Date().toISOString(), pasta = String(dados.pasta || '').slice(0, 80);
    function igual(n) {
      return String(n.titulo) === titulo && String(n.conteudo) === conteudo && String(n.pasta) === pasta && String(n.personagemId) === personagemId;
    }

    /* Como nos documentos: editar é por cima do que existe. A versão da nota
       é a data dela (`visto`, opcional): uma nota aberta há tempo não passa
       por cima do que outra tela escreveu. */
    if (dados.id) {
      var existente = acharPor(ABAS.CAMPANHA_NOTAS, 'id', dados.id);
      if (!existente || String(existente.campanhaId) !== String(ctx.campanha.id)) return { ok: false, erro: 'nao_encontrado', excluido: true };
      if (corpo.visto !== undefined && instanteDe(corpo.visto) !== instanteDe(existente.atualizadoEm)) {
        if (igual(existente)) return { ok: true, repetida: true, dados: { id: existente.id, atualizadoEm: existente.atualizadoEm } };
        return { ok: false, erro: 'conflito', dados: notaParaCliente(existente, existente.conteudo) };
      }
      existente.titulo = titulo;
      existente.conteudo = conteudo;
      existente.personagemId = personagemId;
      existente.pasta = pasta;
      existente.atualizadoEm = agoraDepoisDe(existente);
      atualizarLinha(ABAS.CAMPANHA_NOTAS, existente._linha, existente);
      return { ok: true, dados: { id: existente.id, atualizadoEm: existente.atualizadoEm } };
    }

    var nova = nascerNaCampanha('nota', ABAS.CAMPANHA_NOTAS, ctx.campanha, corpo, usuario);
    if (nova.recusa) return nova.recusa;
    if (nova.registro) return respostaDoQueJaNasceu(nova.registro, igual(nova.registro), notaParaCliente(nova.registro, nova.registro.conteudo));

    var id = nova.id;
    inserir(ABAS.CAMPANHA_NOTAS, {
      id: id,
      campanhaId: ctx.campanha.id,
      personagemId: personagemId,
      pasta: pasta,
      titulo: titulo,
      criadoEm: agora,
      atualizadoEm: agora,
      conteudo: conteudo,
    });

    return { ok: true, dados: { id: id, atualizadoEm: agora } };
  });
}

function acaoExcluirNotaMestre(corpo, usuario) {
  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var nota = acharPor(ABAS.CAMPANHA_NOTAS, 'id', corpo.notaId);
    if (!nota || String(nota.campanhaId) !== String(ctx.campanha.id)) {
      return { ok: false, erro: 'nao_encontrado' };
    }
    if (corpo.visto !== undefined && instanteDe(corpo.visto) !== instanteDe(nota.atualizadoEm)) {
      return { ok: false, erro: 'conflito', dados: notaParaCliente(nota, nota.conteudo) };
    }

    anotarSaida(ctx.campanha, nota.id);
    apagarLinha(ABAS.CAMPANHA_NOTAS, nota._linha);
    return { ok: true };
  });
}

/* =====================================================================
   COMBATES
   ---------------------------------------------------------------------
   O combate fica salvo na planilha, e não na memória do navegador:
   recarregar, fechar o navegador ou abrir em outro computador tem de
   encontrar o combate onde ele estava.

   As criaturas entram como SNAPSHOT. Editar o modelo na biblioteca
   depois não muda um combate que já começou — e cada ocorrência tem id
   próprio, então "Existido #1" e "Existido #2" são dois estados
   independentes vindos do mesmo modelo.
   ===================================================================== */

function podeVerCombate(combate, ctx, usuario) {
  if (ctx.mestre) return true;
  if (ctx.papel === PAPEL_ESPECTADOR) return false;

  var visiveis = lerJson(combate.visiveisJson, null);
  if (!Array.isArray(visiveis)) return false;

  return visiveis.some(function (id) { return String(id) === String(usuario.id); });
}

var ESTADOS_DE_COMBATE = ['preparando', 'ativo', 'encerrado'];

function estadoDeCombate(valor) {
  return ESTADOS_DE_COMBATE.indexOf(String(valor)) >= 0 ? String(valor) : 'preparando';
}

function acaoListarCombates(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;

  /* A permissão é decidida ANTES de ler o conteúdo: um combate que este
     jogador não pode ver não chega nem a ter o dadosJson buscado. A
     coluna que carrega a lista de quem vê é leve, então filtrar é
     barato. */
  var visiveis = daCampanhaLeves(ABAS.CAMPANHA_COMBATES, ctx.campanha.id)
    .filter(function (c) { return podeVerCombate(c, ctx, usuario); });

  var guardados = lerColunas(ABAS.CAMPANHA_COMBATES, visiveis, ['dadosJson', 'armazenamento']);
  var conteudos = textosDosCombates(visiveis, guardados.dadosJson, guardados.armazenamento);

  /* Os recursos dos personagens que estão em algum destes combates, já
     filtrados pela permissão de quem pede. */
  var idsDePersonagem = {};
  visiveis.forEach(function (c) {
    var dados = lerJson(conteudos[c._linha], {});
    (Array.isArray(dados.participantes) ? dados.participantes : []).forEach(function (p) {
      if (p && p.tipo === 'personagem' && p.personagemId) idsDePersonagem[String(p.personagemId)] = true;
    });
  });
  var recursos = recursosParaCombate(ctx, usuario, idsDePersonagem);

  var lista = visiveis
    .map(function (c) { return combateParaCliente(c, ctx, conteudos[c._linha], recursos); })
    .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });

  return { ok: true, dados: lista };
}

/* Os recursos que a lista de combate pode mostrar, por personagem.

   A mesma regra dos cartões da aba Personagens: o mestre vê todos; o
   jogador vê os do próprio personagem sempre e os dos outros só com
   "Esconder status dos jogadores" desligada. Personagem ausente do mapa
   quer dizer "não mostrar" — e o que não pode ser mostrado não entra na
   resposta. Criatura nunca passa por aqui: o snapshot é só do mestre. */
function recursosParaCombate(ctx, usuario, ids) {
  var saida = {};
  if (!Object.keys(ids).length) return saida;

  var ocultar = !!lerJson(ctx.campanha.dadosJson, {}).ocultarStatusJogadores;

  var linhas = lerLeves(ABAS.PERSONAGENS).filter(function (p) {
    return ids[String(p.id)] && String(p.campanhaId) === String(ctx.campanha.id);
  });

  var permitidas = linhas.filter(function (p) {
    return ctx.mestre || meu(p, usuario) || !ocultar;
  });

  /* Pela projeção, como o painel da mesa (v2.16): o combate mostra os
     mesmos números e não precisa da ficha para isso. */
  var painel = projecoesDosPersonagens(permitidas);

  permitidas.forEach(function (p) {
    /* Ficha que não se montou fica sem recursos na lista — ausente do
       mapa quer dizer "não mostrar", e nenhum número é inventado. */
    var proj = painel.porId[p.id];
    if (!proj) return;
    /* O que a lista do combate mostra é do sistema da ficha. */
    var modulo = moduloDoSistema(proj.tipo);
    var valido = modulo && modulo.recursosNoCombate && (!modulo.projecaoDoSistema || modulo.projecaoDoSistema(proj));
    saida[String(p.id)] = valido ? modulo.recursosNoCombate(proj) : { pendente: false, lista: [] };
  });

  return saida;
}

/* O que o mestre vê e o que o jogador vê são respostas DIFERENTES,
   montadas aqui. O jogador autorizado recebe a lista, a ordem e o turno
   — que é o que ele precisa para jogar — e não a ficha interna das
   criaturas. Ver a lista não é ver os pontos de vida do monstro. */
function combateParaCliente(c, ctx, jsonPronto, recursos) {
  var dados = lerJson(jsonPronto === undefined ? c.dadosJson : jsonPronto, {});
  var participantes = Array.isArray(dados.participantes) ? dados.participantes : [];
  /* Nome é dado atual da ficha; o combate preserva o ID e a iniciativa.
     O histórico de rolagens continua com o retrato do momento da ação. */
  var nomesAtuais = personagensDaMesaPorId(ctx);
  participantes = participantes.map(function (p) {
    return p.tipo === 'personagem' && nomesAtuais[p.personagemId]
      ? Object.assign({}, p, { nome: nomesAtuais[p.personagemId] }) : p;
  });
  var estado = estadoDeCombate(c.estado);
  var porPersonagem = recursos || null;

  var turno = turnoNormalizado(dados.turno, participantes, estado);
  var config = configDoCombate(dados.config);
  var saida = {
    id: c.id,
    nome: c.nome,
    estado: estado,
    criadoEm: c.criadoEm,
    atualizadoEm: c.atualizadoEm,
    rev: Number(c.rev) || 0,
    turno: turno,
    config: config,
  };
  /* Manifesto presente e blocos que não conferem (v2.28): o combate sai
     vazio e marcado, e nenhuma gravação passa por cima dele. */
  if (jsonPronto === null) saida.ilegivel = true;

  function comRecursos(p, objeto) {
    if (!porPersonagem || p.tipo !== 'personagem') return objeto;
    var r = porPersonagem[String(p.personagemId)];
    if (r) {
      objeto.recursos = r.lista;
      if (r.pendente) objeto.recursosPendentes = true;
      if (r.condicoes && r.condicoes.length) objeto.condicoes = r.condicoes;
    }
    return objeto;
  }

  if (ctx.mestre) {
    saida.participantes = participantes.map(function (p) { return comRecursos(p, Object.assign({}, p)); });
    saida.visiveis = lerJson(c.visiveisJson, []) || [];
    return saida;
  }

  saida.participantes = participantes.map(function (p) {
    var objeto = comRecursos(p, {
      id: p.id,
      tipo: p.tipo,
      nome: p.nome,
      ordem: Number(p.ordem) || 0,
      personagemId: p.tipo === 'personagem' ? p.personagemId : null,
    });
    /* A vida da criatura só vai ao jogador se o mestre ligou "Mostrar
       vida das criaturas aos jogadores" — e vai só o par atual/máximo.
       Desligada (o padrão), nenhum número sai daqui. */
    if (p.tipo === 'criatura' && config.mostrarVidaCriaturas) {
      var vida = vidaDaCriatura(p);
      if (vida) objeto.vida = vida;
    }
    return objeto;
  });

  /* Quem tem o turno, para o painel do jogador mostrar a imagem: id,
     tipo e nome. A foto de um personagem da mesa a tela já sabe achar pela
     versão que a lista dela traz. A criatura que só pode ter o retrato do
     catálogo, ou nenhum, diz qual aqui mesmo (`retrato`, '' para nenhum). As
     outras são pedidas por ler_imagem_do_turno, sob demanda. */
  if (estado === 'ativo' && turno.ativoId) {
    var ativo = participantes.filter(function (p) { return String(p.id) === String(turno.ativoId); })[0];
    if (ativo) saida.ativo = { participanteId: ativo.id, tipo: ativo.tipo, nome: ativo.nome || '' };
    if (ativo && ativo.tipo === 'criatura' && !podeTerImagemEnviada(ativo)) saida.ativo.retrato = retratoDoCatalogo(ativo);
  }

  return saida;
}

function configDoCombate(bruto) {
  var b = bruto && typeof bruto === 'object' ? bruto : {};
  return { mostrarVidaCriaturas: b.mostrarVidaCriaturas === true };
}

/* A vida de uma criatura, pelo snapshot DAQUELA ocorrência: o status de
   id "vida", ou o primeiro que se chama vida/PV. */
function vidaDaCriatura(p) {
  var lista = p && p.snapshot && Array.isArray(p.snapshot.status) ? p.snapshot.status : [];
  var s = lista.filter(function (x) { return x && String(x.id) === 'vida'; })[0] ||
    lista.filter(function (x) { return x && /^(vida|pv|pontos de vida)$/i.test(String(x.nome || '').trim()); })[0];
  if (!s) return null;
  return { atual: Math.round(Number(s.atual)) || 0, maximo: Math.max(0, Math.round(Number(s.maximo)) || 0) };
}

/* =====================================================================
   ler_imagem_do_turno — a imagem de quem está com o turno
   ---------------------------------------------------------------------
   Para o painel do jogador no combate: só a imagem do participante
   ATIVO, só de um combate que a pessoa pode ver. Personagem: a foto
   dele. Criatura: a imagem do modelo de que a ocorrência saiu. Nada da
   ficha da criatura ou do personagem vem junto.

   Quem já tem a imagem diz de quem é (`participanteId`) e a `versao` dela. Se
   a vez ainda é dessa pessoa e a versão é a mesma, volta `mesma: true`, sem a
   imagem, que nem é lida. O que o pedido diz nunca escolhe a imagem: ela é
   sempre a de quem está com a vez.
   ===================================================================== */

var RETRATO_DO_CATALOGO = /^(op|sah|as1|as2|as3|as4|as5|as6|as7|as9|as11)\.criatura\.[a-z0-9.-]+$/;

/* O id do catálogo de que a criatura veio, ou de que é cópia: o site monta o
   caminho do retrato (v2.28). '' se não é de nenhum. */
function retratoDoCatalogo(p) {
  var origem = p.snapshot && p.snapshot.origem && typeof p.snapshot.origem === 'object' ? p.snapshot.origem : {};
  var id = String(origem.catalogoId || origem.copiadoDe || p.origemId || '');
  return RETRATO_DO_CATALOGO.test(id) ? id : '';
}

/* Só uma criação da biblioteca tem imagem enviada: nem a criatura escrita na
   hora, nem a do catálogo. */
function podeTerImagemEnviada(p) { return !!p.origemId && !RETRATO_DO_CATALOGO.test(String(p.origemId)); }

function acaoLerImagemDoTurno(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;
  var registro = acharPor(ABAS.CAMPANHA_COMBATES, 'id', corpo.combateId);
  if (!registro || String(registro.campanhaId) !== String(ctx.campanha.id)) return { ok: false, erro: 'nao_encontrado' };
  if (!podeVerCombate(registro, ctx, usuario)) return { ok: false, erro: 'nao_encontrado' };

  var dados = lerJson(textoDoCombate(registro), {});
  var participantes = Array.isArray(dados.participantes) ? dados.participantes : [];
  var estado = estadoDeCombate(registro.estado);
  var turno = turnoNormalizado(dados.turno, participantes, estado);
  if (estado !== 'ativo' || !turno.ativoId) return { ok: true, dados: { participanteId: null } };
  var p = participantes.filter(function (x) { return String(x.id) === String(turno.ativoId); })[0];
  if (!p) return { ok: true, dados: { participanteId: null } };

  var onde = p.tipo === 'personagem' && p.personagemId ? { aba: ABAS.PERSONAGENS_FOTOS, coluna: 'personagemId', id: p.personagemId }
    : p.tipo === 'criatura' && podeTerImagemEnviada(p) ? { aba: ABAS.CRIATURAS_IMAGENS, coluna: 'criaturaId', id: p.origemId } : null;
  var dadosDoTurno = { participanteId: p.id, tipo: p.tipo };

  var conhecida = typeof corpo.versao === 'string' && String(corpo.participanteId) === String(p.id) ? corpo.versao : '';
  if (onde && conhecida) {
    var leve = linhaLeve(onde.aba, onde.coluna, onde.id);
    if (leve && textoDeData(lerCelulas(onde.aba, [leve], 'atualizadoEm')[leve._linha]) === conhecida) {
      return { ok: true, dados: Object.assign(dadosDoTurno, { versao: conhecida, mesma: true }) };
    }
  }

  var linha = onde ? acharImagem(onde.aba, onde.coluna, onde.id) : null;
  dadosDoTurno.imagem = String(imagemDe(linha, 'imagem'));
  dadosDoTurno.versao = linha ? textoDeData(linha.atualizadoEm) : '';
  /* Criatura do catálogo (ou cópia dela) sem imagem enviada: só o id do
     catálogo sai. */
  var retrato = p.tipo === 'criatura' && !dadosDoTurno.imagem ? retratoDoCatalogo(p) : '';
  if (retrato) dadosDoTurno.retratoCatalogo = retrato;
  return { ok: true, dados: dadosDoTurno };
}

/* =====================================================================
   TURNOS E RODADAS
   ---------------------------------------------------------------------
   A ordem é a de iniciativa DIGITADA: do maior para o menor, e quem
   empata mantém a posição em que entrou na lista (ordenação estável). O
   turno é de um participante, guardado pelo ID — nunca pela posição.
   Por isso mudar uma iniciativa no meio da rodada muda a ordem, mas não
   passa a vez de ninguém.

   As mesmas regras moram em js/combate-turnos.js, para a tela mostrar a
   próxima vez sem esperar o servidor. Os testes conferem que as duas
   implementações dão o mesmo resultado nos mesmos casos.

     iniciar            rodada 1, turno do primeiro da ordem (ou de
                        ninguém, num combate sem participantes)
     próximo turno      o seguinte na ordem; depois do último, volta ao
                        primeiro e a rodada sobe 1
     voltar turno       o anterior; do primeiro, vai ao último da rodada
                        anterior. Na rodada 1, com o primeiro da ordem,
                        não há para onde voltar e nada muda
     um participante    próximo e voltar só mudam a rodada
     acrescentar        entra na ordem pela iniciativa; o turno continua
                        com quem estava. Se ninguém tinha o turno (combate
                        vazio), ele vai para o primeiro da ordem
     remover o da vez   o turno passa para quem vinha depois dele; se ele
                        era o último, para o primeiro, e a rodada sobe
     reordenar          muda quem vem depois; o turno atual não muda
     encerrar           a rodada fica registrada e ninguém tem o turno
     combate antigo     em andamento e sem turno guardado: rodada 1, turno
                        do primeiro da ordem. Não há histórico anterior a
                        reconstruir, e nada é inventado
   ===================================================================== */

function ordemDeIniciativa(participantes) {
  return (Array.isArray(participantes) ? participantes : [])
    .map(function (p, i) { return { p: p, i: i }; })
    .sort(function (a, b) {
      return ((Number(b.p.ordem) || 0) - (Number(a.p.ordem) || 0)) || (a.i - b.i);
    })
    .map(function (x) { return x.p; });
}

function indiceNaOrdem(lista, id) {
  if (!id) return -1;
  for (var i = 0; i < lista.length; i++) {
    if (String(lista[i].id) === String(id)) return i;
  }
  return -1;
}

function turnoNormalizado(turno, participantes, estado) {
  var lista = ordemDeIniciativa(participantes);
  var t = (turno && typeof turno === 'object') ? turno : {};
  var rodada = Math.round(Number(t.rodada));
  var ativoId = t.ativoId ? String(t.ativoId) : null;

  if (estado === 'preparando') return { rodada: 0, ativoId: null };
  if (estado === 'encerrado') return { rodada: rodada > 0 ? rodada : 0, ativoId: null };

  return {
    rodada: rodada >= 1 ? rodada : 1,
    ativoId: indiceNaOrdem(lista, ativoId) >= 0 ? ativoId : (lista.length ? String(lista[0].id) : null),
  };
}

function turnoSeguinte(turno, participantes) {
  var lista = ordemDeIniciativa(participantes);
  if (!lista.length) return { rodada: turno.rodada, ativoId: null, mudou: false };
  var i = indiceNaOrdem(lista, turno.ativoId);
  if (i < 0) return { rodada: turno.rodada, ativoId: String(lista[0].id), mudou: true };
  if (i + 1 < lista.length) return { rodada: turno.rodada, ativoId: String(lista[i + 1].id), mudou: true };
  return { rodada: turno.rodada + 1, ativoId: String(lista[0].id), mudou: true };
}

function turnoAnterior(turno, participantes) {
  var lista = ordemDeIniciativa(participantes);
  if (!lista.length) return { rodada: turno.rodada, ativoId: null, mudou: false };
  var i = indiceNaOrdem(lista, turno.ativoId);
  if (i < 0) return { rodada: turno.rodada, ativoId: String(lista[0].id), mudou: true };
  if (i > 0) return { rodada: turno.rodada, ativoId: String(lista[i - 1].id), mudou: true };
  if (turno.rodada <= 1) return { rodada: turno.rodada, ativoId: turno.ativoId, mudou: false, inicio: true };
  return { rodada: turno.rodada - 1, ativoId: String(lista[lista.length - 1].id), mudou: true };
}

/* O turno depois de tirar um participante (antes de ele sair da lista). */
function turnoSemParticipante(turno, participantes, removidoId) {
  if (!turno || String(turno.ativoId) !== String(removidoId)) return turno;
  var lista = ordemDeIniciativa(participantes);
  var i = indiceNaOrdem(lista, removidoId);
  var restantes = lista.filter(function (p) { return String(p.id) !== String(removidoId); });
  if (!restantes.length) return { rodada: turno.rodada, ativoId: null };
  if (i < 0) return { rodada: turno.rodada, ativoId: String(restantes[0].id) };
  if (i + 1 < lista.length) return { rodada: turno.rodada, ativoId: String(lista[i + 1].id) };
  return { rodada: turno.rodada + 1, ativoId: String(restantes[0].id) };
}

/* =====================================================================
   O COMBATE EM BLOCOS (v2.28)
   ---------------------------------------------------------------------
   Uma criatura de Ordem completa ocupa alguns KB, e um combate com
   vários chefes passa do limite seguro de uma célula. Quando isso
   acontece, o combate vai para CAMPANHA_COMBATES_BLOCOS pelas MESMAS
   funções dos blocos de ficha (Dados.gs): geração, SHA-256, conferência
   antes de publicar, leitura com pista de linha. A coluna `armazenamento`
   guarda o manifesto; vazia, o combate está inteiro em `dadosJson`, como
   sempre esteve — nenhum combate antigo é convertido.

   Duas gerações ficam vivas: a que vale e a anterior (para quem começou
   a ler antes da troca). A gravação seguinte escreve por cima da faixa
   de DUAS gerações atrás, conferida linha a linha, e a aba não cresce.
   ===================================================================== */

var LIMITE_TOTAL_COMBATE = 900000;

/* O texto do combate, venha de onde vier. null = há manifesto e os
   blocos não conferem: quem chamou não pode gravar por cima. */
function textoDoCombate(registro) {
  var m = manifestoDe(registro.armazenamento);
  if (m === null) return registro.dadosJson;
  if (m.invalido) return null;
  var id = String(registro.id);
  var lido = lerGeracoes(ABAS.CAMPANHA_COMBATES_BLOCOS, [{ id: id, manifesto: m }])[id];
  if (lido && lido.ok) return lido.texto;
  conferirCombate(registro, registro.armazenamento);
  return null;
}

/* Os blocos podem não conferir porque o combate foi regravado ou excluído
   enquanto era lido. Só com a linha dele igual à de antes é que o conteúdo
   está mesmo ilegível. */
function conferirCombate(registro, manifesto) {
  if (exec().presa) return;
  invalidar(ABAS.CAMPANHA_COMBATES);
  var agora = acharPor(ABAS.CAMPANHA_COMBATES, 'id', registro.id);
  if (!agora || String(agora.armazenamento) !== String(manifesto)) throw planilhaMudou(ABAS.CAMPANHA_COMBATES);
}

/* Os textos de vários combates (a lista), com UMA leitura de blocos. Sem a
   aba dos blocos não há de onde lê-los; uma falha de leitura sobe, em vez de
   mostrar vazio um combate que existe. */
function textosDosCombates(registros, conteudos, manifestos) {
  var saida = {};
  var pedidos = [];
  registros.forEach(function (c) {
    var m = manifestoDe(manifestos[c._linha]);
    if (m === null) { saida[c._linha] = conteudos[c._linha]; return; }
    if (m.invalido) { saida[c._linha] = null; return; }
    pedidos.push({ id: String(c.id), manifesto: m, linha: c._linha });
  });
  if (pedidos.length) {
    var lidos = seAbaExistir(ABAS.CAMPANHA_COMBATES_BLOCOS, {}, function () {
      return lerGeracoes(ABAS.CAMPANHA_COMBATES_BLOCOS, pedidos.map(function (p) { return { id: p.id, manifesto: p.manifesto }; }));
    });
    pedidos.forEach(function (p) {
      var l = lidos[p.id];
      saida[p.linha] = l && l.ok ? l.texto : null;
      if (l && !l.ok) conferirCombate({ id: p.id }, manifestos[p.linha]);
    });
  }
  return saida;
}

/* Põe o texto no registro — na célula, se couber; em blocos, se não —
   ANTES de a linha ser gravada, e devolve o que limpar depois. Dentro da
   trava. */
function prepararTextoDoCombate(registro, json) {
  if (json.length > LIMITE_TOTAL_COMBATE) return { ok: false, erro: 'dados_grandes' };
  var anterior = manifestoDe(registro.armazenamento);
  /* Um manifesto que esta versão não entende não é sobrescrito. */
  if (anterior && anterior.invalido) return { ok: false, erro: 'armazenamento_falhou', etapa: 'manifesto' };

  if (json.length <= MAX_CELULA) {
    registro.dadosJson = json;
    registro.armazenamento = '';
    return { ok: true, limpar: anterior ? { manter: {} } : null };
  }

  var def = ABAS.CAMPANHA_COMBATES_BLOCOS;
  var falta = faltaAba(def);
  if (falta) return falta;

  var reutilizavel = anterior ? anterior.reutilizavel : null;
  var reaproveitar = null;
  if (reutilizavel && reutilizavel.local && String(reutilizavel.geracao) !== String(anterior.geracao) &&
      !faixasSeCruzam(reutilizavel.local, anterior.local)) {
    var faixa = null;
    try {
      faixa = conferirFaixaDaGeracao(def, registro.id, reutilizavel.geracao, reutilizavel.local);
    } catch (erro) {
      faixa = null;
    }
    if (faixa) reaproveitar = { linha: Number(reutilizavel.local.linha), blocos: Number(reutilizavel.local.blocos) };
  }

  var gravado;
  try {
    gravado = gravarGeracao(def, registro.id, json, reaproveitar);
  } catch (erro) {
    console.error('R.A.M.A.: blocos do combate ' + registro.id + ' não gravados: ' + erro);
    return { ok: false, erro: 'armazenamento_falhou', etapa: 'blocos' };
  }

  var conferido;
  try {
    conferido = conferirGeracao(def, registro.id, gravado, json);
  } catch (erro) {
    conferido = { ok: false };
  }
  if (!conferido.ok) return { ok: false, erro: 'armazenamento_falhou', etapa: 'conferencia' };

  registro.armazenamento = JSON.stringify({
    formato: FORMATO_BLOCOS,
    versao: VERSAO_BLOCOS,
    geracao: gravado.geracao,
    blocos: gravado.blocos,
    tamanho: gravado.tamanho,
    hash: gravado.hash,
    local: { linha: gravado.primeiraLinha, blocos: gravado.blocos },
    gravadoEm: gravado.criadoEm,
    reutilizavel: anterior ? { geracao: anterior.geracao, local: anterior.local || null } : null,
  });
  /* Um servidor anterior à v2.28 que abrisse esta linha veria um aviso,
     e não um combate vazio que ele pudesse regravar como se fosse novo. */
  registro.dadosJson = JSON.stringify({ aviso: 'Combate guardado em blocos (v2.28). Atualize o servidor.' });

  if (reaproveitar && gravado.reaproveitou) {
    var sobras = [];
    for (var s = gravado.blocos; s < reaproveitar.blocos; s++) sobras.push(reaproveitar.linha + s);
    return { ok: true, limpar: { linhas: sobras } };
  }
  var manter = {};
  manter[String(gravado.geracao)] = true;
  if (anterior) manter[String(anterior.geracao)] = true;
  return { ok: true, limpar: { manter: manter } };
}

/* Depois de a linha estar gravada. Falhar aqui não desfaz nada: as linhas
   saem na próxima gravação deste combate, ou com ele. */
function limparDepoisDoCombate(combateId, limpar) {
  if (!limpar) return;
  try {
    if (limpar.linhas) limparBlocos(ABAS.CAMPANHA_COMBATES_BLOCOS, limpar.linhas);
    else apagarGeracoes(ABAS.CAMPANHA_COMBATES_BLOCOS, combateId, limpar.manter);
  } catch (erro) {
    console.warn('R.A.M.A.: limpeza dos blocos do combate ' + combateId + ' adiada: ' + erro);
  }
}

/* O estado de UMA ocorrência de criatura (v2.28) — a mesma regra de
   RAMACriaturas.definirNaInstancia (js/criaturas.js):

     "estado:<id>"    inteiro de 0 ao máximo de um estado que a ficha tem
     "uso:<id>"       inteiro de 0 a 999
     "marcador:<id>"  booleano
     "enigma"         booleano
     "nota"           texto, até 1000
     "procedimento:<id>"  o andamento de um procedimento da ficha (AS4,
                      v2.38: Exorcismo Digital), objeto, ou null

   Valor zero ou falso sai do objeto, para a ocorrência não engordar. */
var CHAVE_DE_INSTANCIA = /^[A-Za-z0-9_.:-]{1,90}$/;

var ESTADOS_DO_PROCEDIMENTO = ['preparando', 'andamento', 'aprisionado', 'destruido', 'escapou', 'cancelado'];
var PAPEIS_DO_PROCEDIMENTO = ['encarar', 'executar', 'outro'];

function inteiroEntreServidor(v, min, max, padrao) {
  var n = Math.round(Number(v));
  if (!isFinite(n)) n = padrao;
  return Math.max(min, Math.min(max, n));
}

/* A mesma forma de normalizarAndamento (js/criaturas.js): só o formato
   do dado; a ordem das etapas é decisão do mestre. */
function normalizarAndamentoServidor(a, modelo) {
  if (!a || typeof a !== 'object' || Array.isArray(a)) return null;
  var req = {};
  (Array.isArray(modelo.requisitos) ? modelo.requisitos : []).forEach(function (r) {
    if (r && a.requisitos && a.requisitos[r.id] === true) req[String(r.id)] = true;
  });
  return {
    estado: ESTADOS_DO_PROCEDIMENTO.indexOf(a.estado) >= 0 ? a.estado : 'preparando',
    participantes: (Array.isArray(a.participantes) ? a.participantes : []).map(function (x) {
      if (!x || typeof x !== 'object') return null;
      var nome = String(x.nome || '').trim().slice(0, 80);
      return nome ? { nome: nome, papel: PAPEIS_DO_PROCEDIMENTO.indexOf(x.papel) >= 0 ? x.papel : 'outro', treinado: x.treinado === true } : null;
    }).filter(Boolean).slice(0, 8),
    requisitos: req,
    sucessos: inteiroEntreServidor(a.sucessos, 0, 20, 0),
    falhas: inteiroEntreServidor(a.falhas, 0, 20, 0),
    testes: (Array.isArray(a.testes) ? a.testes : []).map(function (t) {
      if (!t || typeof t !== 'object') return null;
      var tid = String(t.id || '').replace(/[^A-Za-z0-9_.:-]/g, '').slice(0, 60);
      if (!tid) return null;
      return { id: tid, dt: inteiroEntreServidor(t.dt, 0, 99, 0), total: inteiroEntreServidor(t.total, -99, 999, 0),
        sucesso: t.sucesso === true, por: String(t.por || '').trim().slice(0, 80) };
    }).filter(Boolean).slice(-20)
  };
}

function definirNaInstanciaDaCriatura(snapshot, chave, valor) {
  if (typeof chave !== 'string') return false;
  var inst = snapshot.instancia && typeof snapshot.instancia === 'object' ? snapshot.instancia : {};
  ['estados', 'usos', 'marcadores'].forEach(function (k) {
    if (!inst[k] || typeof inst[k] !== 'object' || Array.isArray(inst[k])) inst[k] = {};
  });
  if (typeof inst.enigma !== 'boolean') inst.enigma = false;
  if (typeof inst.nota !== 'string') inst.nota = '';

  if (chave === 'enigma') {
    if (typeof valor !== 'boolean') return false;
    inst.enigma = valor;
  } else if (chave === 'nota') {
    if (typeof valor !== 'string') return false;
    inst.nota = valor.trim().slice(0, 1000);
  } else if (chave === 'forma') {
    /* Arquivos Secretos 2 (v2.30): a forma transformada é a MESMA
       ocorrência. Troca os PV máximos para os da ficha publicada da forma
       (ou da ficha de partida) e só prende os atuais — nunca restaura. */
    var formas = snapshot.ordem && Array.isArray(snapshot.ordem.formas) ? snapshot.ordem.formas : [];
    if (typeof valor !== 'string' || !formas.length) return false;
    var alvo = valor ? formas.filter(function (f) { return f && String(f.id) === valor; })[0] : null;
    if (valor && !alvo) return false;
    if ((inst.forma || '') !== valor) {
      if (valor) inst.forma = valor; else delete inst.forma;
      var status = Array.isArray(snapshot.status) ? snapshot.status : [];
      var vida = status.filter(function (x) { return x && String(x.id) === 'vida'; })[0];
      var maximo = alvo ? Math.round(Number(alvo.pv)) : Math.round(Number(snapshot.ordem.pvBase)) || (vida ? Math.round(Number(vida.maximo)) : 0);
      if (vida && maximo > 0) {
        /* AS3 (v2.33): "+N PV máximos e atuais" ao entrar na forma. */
        var soma = alvo ? Math.max(0, Math.min(999, Math.round(Number(alvo.somaAtuais)) || 0)) : 0;
        /* AS7 (v6.5): O Verdadeiro Raziel — com menos do piso ao assumir a
           forma, fica com o piso. */
        var piso = alvo ? Math.max(0, Math.min(9999, Math.round(Number(alvo.pvMinimoAoAssumir)) || 0)) : 0;
        var novoAtual = (Math.round(Number(vida.atual)) || 0) + soma;
        if (piso && novoAtual < piso) novoAtual = piso;
        vida.maximo = maximo;
        vida.atual = Math.max(0, Math.min(novoAtual, maximo));
      }
    }
  } else if (/^procedimento:/.test(chave)) {
    var idProc = chave.slice('procedimento:'.length);
    var procs = snapshot.ordem && Array.isArray(snapshot.ordem.procedimentos) ? snapshot.ordem.procedimentos : [];
    var proc = procs.filter(function (p) { return p && String(p.id) === idProc; })[0];
    if (!proc) return false;
    if (!inst.procedimentos || typeof inst.procedimentos !== 'object' || Array.isArray(inst.procedimentos)) inst.procedimentos = {};
    if (valor === null) {
      delete inst.procedimentos[proc.id];
    } else {
      var andamento = normalizarAndamentoServidor(valor, proc);
      if (!andamento) return false;
      inst.procedimentos[proc.id] = andamento;
    }
  } else {
    var m = /^(estado|uso|marcador):(.+)$/.exec(chave);
    if (!m || !CHAVE_DE_INSTANCIA.test(m[2])) return false;
    if (m[1] === 'marcador') {
      if (typeof valor !== 'boolean') return false;
      if (valor) inst.marcadores[m[2]] = true; else delete inst.marcadores[m[2]];
    } else {
      if (typeof valor !== 'number' || Math.round(valor) !== valor) return false;
      if (m[1] === 'estado') {
        var estados = snapshot.ordem && Array.isArray(snapshot.ordem.estados) ? snapshot.ordem.estados : [];
        var e = estados.filter(function (x) { return x && String(x.id) === m[2]; })[0];
        if (!e || valor < 0 || valor > Math.max(1, Math.round(Number(e.maximo)) || 1)) return false;
        if (valor) inst.estados[m[2]] = valor; else delete inst.estados[m[2]];
      } else {
        if (valor < 0 || valor > 999) return false;
        if (valor) inst.usos[m[2]] = valor; else delete inst.usos[m[2]];
      }
    }
  }
  snapshot.instancia = inst;
  return true;
}

/* =====================================================================
   GRAVAÇÃO COMPLETA
   ---------------------------------------------------------------------
   Criar um combate, e o caminho das versões anteriores do site, que
   mandavam o combate inteiro a cada alteração. O turno e as operações
   já aplicadas continuam guardados — quem não os conhece não os apaga.
   Para editar um combate que já existe, o site usa atualizar_combate.
   ===================================================================== */

function acaoSalvarCombate(corpo, usuario) {
  var dados = corpo.dados || {};
  var nome = String(dados.nome || '').trim().slice(0, 120);
  if (!nome) return { ok: false, erro: 'dados_invalidos' };

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;
    /* O rastreador de combate é do núcleo, mas não de todo sistema
       (Oblívio conduz as cenas pela mesa da Testemunha). */
    var foraDoSistema = exigirFerramenta(ctx, 'combate');
    if (foraDoSistema) return foraDoSistema;

    var membros = idsDaMesa(ctx.campanha);

    var visiveis = (Array.isArray(dados.visiveis) ? dados.visiveis : [])
      .map(String)
      .filter(function (id) { return membros[id]; });

    var participantes = normalizarParticipantes(dados.participantes, ctx);
    var estado = estadoDeCombate(dados.estado);

    var agora = new Date().toISOString();

    /* Como nos documentos: o que foi excluído em outra tela não volta. */
    if (dados.id) {
      var existente = acharPor(ABAS.CAMPANHA_COMBATES, 'id', dados.id);
      if (!existente || String(existente.campanhaId) !== String(ctx.campanha.id)) return { ok: false, erro: 'nao_encontrado' };
      var revAtual = Number(existente.rev) || 0;
      var revPedida = Number(corpo.rev);
      if (Number.isFinite(revPedida) && revPedida !== revAtual) {
        return { ok: false, erro: 'conflito', rev: revAtual };
      }

      var textoAnterior = textoDoCombate(existente);
      if (textoAnterior === null) return { ok: false, erro: 'armazenamento_falhou', etapa: 'leitura' };
      var anteriores = lerJson(textoAnterior, {});
      var turnoAntes = turnoNormalizado(anteriores.turno, participantes, estadoDeCombate(existente.estado));
      var turno = estadoDeCombate(existente.estado) === 'preparando' && estado === 'ativo'
        ? turnoNormalizado(null, participantes, estado)
        : turnoNormalizado(turnoAntes, participantes, estado);

      var json = JSON.stringify({
        participantes: participantes,
        turno: turno,
        ops: Array.isArray(anteriores.ops) ? anteriores.ops : [],
        turnoDesde: anteriores.turnoDesde || '',
        config: configDoCombate(anteriores.config),
      });
      var preparo = prepararTextoDoCombate(existente, json);
      if (!preparo.ok) return preparo;

      existente.nome = nome;
      existente.estado = estado;
      existente.visiveisJson = JSON.stringify(visiveis);
      existente.atualizadoEm = agora;
      existente.rev = revAtual + 1;

      atualizarLinha(ABAS.CAMPANHA_COMBATES, existente._linha, existente);
      limparDepoisDoCombate(existente.id, preparo.limpar);
      marcarMesa(ctx.campanha.id, ['combates']);
      return { ok: true, dados: { id: existente.id }, rev: existente.rev };
    }

    var jsonNovo = JSON.stringify({
      participantes: participantes,
      turno: turnoNormalizado(null, participantes, estado),
      ops: [],
    });

    var nascer = nascerNaCampanha('combate', ABAS.CAMPANHA_COMBATES, ctx.campanha, corpo, usuario);
    if (nascer.recusa) return nascer.recusa;
    if (nascer.registro) return respostaDoQueJaNasceu(nascer.registro, String(nascer.registro.nome) === nome);

    var id = nascer.id;
    var novo = {
      id: id,
      campanhaId: ctx.campanha.id,
      nome: nome,
      estado: estado,
      visiveisJson: JSON.stringify(visiveis),
      criadoEm: agora,
      atualizadoEm: agora,
      rev: 1,
      dadosJson: '',
      armazenamento: '',
    };
    var preparoNovo = prepararTextoDoCombate(novo, jsonNovo);
    if (!preparoNovo.ok) return preparoNovo;
    inserir(ABAS.CAMPANHA_COMBATES, novo);
    limparDepoisDoCombate(id, preparoNovo.limpar);

    marcarMesa(ctx.campanha.id, ['combates']);
    return { ok: true, dados: { id: id }, rev: 1 };
  });
}

/* Cada participante é conferido: personagem tem de ser da campanha, e
   a ordem é um número. O snapshot da criatura passa como veio — ele é
   conteúdo do mestre, montado a partir de uma criatura que ele já podia
   ver quando montou o combate. */
function normalizarParticipantes(lista, ctx, daMesaPronta) {
  if (!Array.isArray(lista)) return [];

  /* Só id e nome interessam aqui, e os dois são colunas leves. */
  var daMesa = daMesaPronta || personagensDaMesaPorId(ctx);

  var saida = [];

  lista.slice(0, 200).forEach(function (p) {
    if (!p || typeof p !== 'object') return;

    var ordem = Number(p.ordem);
    if (!Number.isFinite(ordem)) ordem = 0;

    if (p.tipo === 'personagem') {
      if (!daMesa[p.personagemId]) return;
      saida.push({
        id: String(p.id || novoId()),
        tipo: 'personagem',
        personagemId: String(p.personagemId),
        nome: daMesa[p.personagemId],
        ordem: Math.round(ordem),
      });
      return;
    }

    saida.push({
      id: String(p.id || novoId()),
      tipo: 'criatura',
      /* De onde a criatura veio, como rastro. O combate NÃO consulta
         este id para desenhar nada — o que vale é o snapshot. */
      origemId: p.origemId ? String(p.origemId) : null,
      nome: String(p.nome || 'Criatura').slice(0, 120),
      ordem: Math.round(ordem),
      snapshot: (p.snapshot && typeof p.snapshot === 'object') ? p.snapshot : {},
    });
  });

  return saida;
}

function personagensDaMesaPorId(ctx) {
  var daMesa = {};
  lerLeves(ABAS.PERSONAGENS).forEach(function (p) {
    if (String(p.campanhaId) === String(ctx.campanha.id)) daMesa[p.id] = p.nome;
  });
  return daMesa;
}

/* =====================================================================
   OPERAÇÕES NUM COMBATE
   ---------------------------------------------------------------------
   Em vez de reenviar o combate inteiro a cada iniciativa digitada, a
   tela manda um LOTE de operações: "a iniciativa de X é 14", "próximo
   turno", "tirar Y". O servidor aplica todas, em ordem, de uma vez só:
   ou o lote inteiro entra, ou nada entra.

   Três proteções, e nenhuma substitui a outra:

     rev    o lote diz sobre qual revisão foi montado. Se o combate mudou
            em outro lugar — outro mestre, outra aba, outro aparelho —, a
            resposta é `conflito` com o estado atual, e a tela decide o
            que ainda vale reaplicar. Nada é sobrescrito em silêncio.

     opId   cada lote tem um identificador. Ele fica guardado com o
            combate, e um lote que chega de novo com o mesmo opId — a
            resposta se perdeu e a tela repetiu — é reconhecido e NÃO é
            aplicado duas vezes. É o que impede um "próximo turno"
            repetido por causa da rede de pular dois turnos.

     trava  duas gravações nunca se intercalam na planilha.

   As operações:

     iniciativa        { participanteId, valor }
     criatura_status   { participanteId, statusId, valor }  — o snapshot
                       da criatura NESTE combate; o modelo não muda
     criatura_instancia { participanteId, chave, valor } — fase, uso,
                       marcador, Enigma ou anotação DESTA ocorrência
                       (v2.28); ver definirNaInstanciaDaCriatura
     turno             { direcao: "proximo" | "anterior" }
     estado            { valor: "ativo" | "encerrado" }
     adicionar         { participantes: [...] }
     remover           { participanteId }
     renomear          { nome }
     visiveis          { lista: [ids de usuário] }
   ===================================================================== */

var MAX_OPERACOES_POR_LOTE = 100;
var MAX_OPS_GUARDADAS = 40;
var LIMITE_DE_INICIATIVA = 9999;

function numeroEstrito(valor) {
  var ehNumero = typeof valor === 'number' ||
    (typeof valor === 'string' && /^\s*-?\d+(\.\d+)?\s*$/.test(valor));
  if (!ehNumero) return null;
  var n = Number(valor);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function acaoAtualizarCombate(corpo, usuario) {
  var opId = String(corpo.opId || '');
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(opId)) return { ok: false, erro: 'dados_invalidos' };

  var ops = Array.isArray(corpo.ops) ? corpo.ops : null;
  if (!ops || !ops.length || ops.length > MAX_OPERACOES_POR_LOTE) return { ok: false, erro: 'dados_invalidos' };

  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;
    var foraDoSistema = exigirFerramenta(ctx, 'combate');
    if (foraDoSistema) return foraDoSistema;

    var registro = acharPor(ABAS.CAMPANHA_COMBATES, 'id', corpo.combateId);
    if (!registro || String(registro.campanhaId) !== String(ctx.campanha.id)) {
      return { ok: false, erro: 'nao_encontrado' };
    }

    var textoAtual = textoDoCombate(registro);
    if (textoAtual === null) return { ok: false, erro: 'armazenamento_falhou', etapa: 'leitura' };
    var dados = lerJson(textoAtual, {});
    var feitas = Array.isArray(dados.ops) ? dados.ops : [];
    var revAtual = Number(registro.rev) || 0;

    /* A repetição vem ANTES da revisão: o lote que já entrou subiu a
       revisão, e a segunda chegada dele sempre pareceria um conflito. */
    var jaFeita = feitas.filter(function (o) { return o && String(o.id) === opId; })[0];
    if (jaFeita) {
      /* O combate andou, e a execução pode ter acabado antes das fichas: sem
         outro lote depois, os turnos deste ainda contam nas que ninguém
         gravou desde então. */
      var ultimo = jaFeita === feitas[feitas.length - 1];
      return {
        ok: true, repetida: true, rev: revAtual,
        avisos: ultimo ? turnosNasFichas(ctx, registro.id, jaFeita.turnos, (dados.participantes || []).concat(jaFeita.sairam || []), opId, jaFeita.em) : [],
        dados: combateParaCliente(registro, ctx, textoAtual),
      };
    }

    var revPedida = Number(corpo.rev);
    if (!Number.isFinite(revPedida)) return { ok: false, erro: 'dados_invalidos' };
    if (revPedida !== revAtual) {
      return { ok: false, erro: 'conflito', rev: revAtual, dados: combateParaCliente(registro, ctx, textoAtual) };
    }

    var estadoAtual = estadoDeCombate(registro.estado);
    var participantesAtuais = Array.isArray(dados.participantes) ? dados.participantes : [];

    var combate = {
      nome: registro.nome,
      estado: estadoAtual,
      visiveis: lerJson(registro.visiveisJson, []) || [],
      participantes: JSON.parse(JSON.stringify(participantesAtuais)),
      turno: turnoNormalizado(dados.turno, participantesAtuais, estadoAtual),
      turnoDesde: typeof dados.turnoDesde === 'string' ? dados.turnoDesde : '',
      config: configDoCombate(dados.config),
    };

    var resultado = aplicarOperacoesDeCombate(combate, ops, ctx);
    if (!resultado.ok) return resultado;

    /* Os turnos, e os personagens que este lote tirou do combate (os turnos
       ainda contam nas fichas deles), ficam só com o último. */
    feitas = feitas.map(function (o) { return o && o.turnos ? { id: o.id, rev: o.rev } : o; });
    var turnos = resultado.turnos || [], esta = { id: opId, rev: revAtual + 1 };
    if (turnos.length) {
      var ficaram = combate.participantes.map(function (p) { return String(p.id); });
      esta.em = new Date().toISOString();
      esta.turnos = turnos;
      esta.sairam = participantesAtuais.filter(function (p) { return p && p.personagemId && ficaram.indexOf(String(p.id)) < 0; })
        .map(function (p) { return { id: p.id, tipo: p.tipo, personagemId: p.personagemId }; });
      if (!esta.sairam.length) delete esta.sairam;
    }
    feitas.push(esta);
    if (feitas.length > MAX_OPS_GUARDADAS) feitas = feitas.slice(feitas.length - MAX_OPS_GUARDADAS);

    var json = JSON.stringify({
      participantes: combate.participantes, turno: combate.turno, ops: feitas,
      turnoDesde: combate.turnoDesde || '', config: combate.config,
    });
    var preparo = prepararTextoDoCombate(registro, json);
    if (!preparo.ok) return preparo;

    registro.nome = combate.nome;
    registro.estado = combate.estado;
    registro.visiveisJson = JSON.stringify(combate.visiveis);
    registro.atualizadoEm = new Date().toISOString();
    registro.rev = revAtual + 1;

    atualizarLinha(ABAS.CAMPANHA_COMBATES, registro._linha, registro);
    limparDepoisDoCombate(registro.id, preparo.limpar);
    marcarMesa(ctx.campanha.id, ['combates']);

    var avisosDasFichas = turnosNasFichas(ctx, registro.id, turnos, participantesAtuais.concat(combate.participantes), opId);

    return {
      ok: true,
      rev: registro.rev,
      avisos: resultado.avisos.concat(avisosDasFichas),
      dados: combateParaCliente(registro, ctx, json),
    };
  });
}

/* Os inícios de turno de um lote, nas fichas dos personagens com morrendo,
   enlouquecendo ou contador da mesa ativo (v2.19). Cada turno tem um id: um
   "próximo turno" reenviado pela rede não conta duas vezes. `desde`: só nas
   fichas que ninguém gravou desde então.
   Quem conta é o sistema da CAMPANHA (Ordem: condições e efeitos). Num
   sistema sem esse gancho, o combate só anda — nenhuma ficha é tocada. */
function turnosNasFichas(ctx, combateId, turnos, participantes, opId, desde) {
  var doSistema = moduloDoSistema(sistemaDaCampanha(ctx.campanha).id);
  if (!doSistema || !doSistema.turnosNasFichas || !turnos || !turnos.length) return [];
  var porId = {};
  (participantes || []).forEach(function (p) { if (p && p.id !== undefined) porId[String(p.id)] = p; });
  return doSistema.turnosNasFichas(ctx, combateId, turnos, porId, opId, desde);
}

/* Aplica o lote numa cópia. Qualquer operação inválida recusa o lote
   inteiro, com o índice dela — metade de um lote aplicado deixaria o
   combate num estado que ninguém pediu. */
function aplicarOperacoesDeCombate(combate, ops, ctx) {
  var avisos = [];
  var daMesa = null;
  var membros = null;

  /* Os inícios de turno que este lote produziu, e os que ele desfez
     ("voltar turno"), na ordem em que aconteceram. Quem os aplica às
     fichas é acaoAtualizarCombate, depois de gravar o combate. */
  var turnos = [];
  var instante = new Date().toISOString();
  function mudouOTurno(antes, depois, voltando) {
    if (combate.estado !== 'ativo' || !depois) return;
    var mesmo = antes && String(antes.ativoId) === String(depois.ativoId) && Number(antes.rodada) === Number(depois.rodada);
    if (mesmo) return;
    if (voltando) {
      /* Desfaz o início do turno desfeito e o FIM do turno que volta a
         valer — e só eles. */
      if (antes && antes.ativoId) turnos.push({ tipo: 'retirada', rodada: Number(antes.rodada), participanteId: String(antes.ativoId) });
      if (depois.ativoId) turnos.push({ tipo: 'retirada-fim', rodada: Number(depois.rodada), participanteId: String(depois.ativoId) });
      combate.turnoDesde = instante;
      return;
    }
    if (antes && antes.ativoId) {
      turnos.push({ tipo: 'fim', rodada: Number(antes.rodada), participanteId: String(antes.ativoId), desde: combate.turnoDesde || '' });
    }
    if (depois.ativoId) turnos.push({ tipo: 'inicio', rodada: Number(depois.rodada), participanteId: String(depois.ativoId) });
    combate.turnoDesde = instante;
  }

  function recusar(indice, motivo) {
    return { ok: false, erro: 'dados_invalidos', indice: indice, motivo: motivo };
  }

  function acharParticipante(id) {
    for (var i = 0; i < combate.participantes.length; i++) {
      if (String(combate.participantes[i].id) === String(id)) return combate.participantes[i];
    }
    return null;
  }

  for (var i = 0; i < ops.length; i++) {
    var op = ops[i];
    if (!op || typeof op !== 'object') return recusar(i, 'operacao');
    var tipo = String(op.tipo || '');

    if (tipo === 'iniciativa') {
      var alvo = acharParticipante(op.participanteId);
      if (!alvo) return recusar(i, 'participante');
      var valor = numeroEstrito(op.valor);
      if (valor === null || Math.abs(valor) > LIMITE_DE_INICIATIVA) return recusar(i, 'valor');
      alvo.ordem = valor;
      continue;
    }

    if (tipo === 'criatura_status') {
      var criatura = acharParticipante(op.participanteId);
      if (!criatura || criatura.tipo !== 'criatura') return recusar(i, 'participante');
      var snapshot = (criatura.snapshot && typeof criatura.snapshot === 'object') ? criatura.snapshot : {};
      var lista = Array.isArray(snapshot.status) ? snapshot.status : [];
      var status = null;
      for (var s = 0; s < lista.length; s++) {
        if (lista[s] && String(lista[s].id) === String(op.statusId)) { status = lista[s]; break; }
      }
      if (!status) return recusar(i, 'status');
      var novo = numeroEstrito(op.valor);
      if (novo === null) return recusar(i, 'valor');
      var maximo = Math.max(0, Math.round(Number(status.maximo)) || 0);
      /* O mesmo limite de js/criaturas.js: de 0 ao máximo, ou só o piso
         quando a criatura não tem máximo. */
      status.atual = maximo > 0 ? Math.max(0, Math.min(maximo, novo)) : Math.max(0, Math.min(999999, novo));
      continue;
    }

    if (tipo === 'criatura_instancia') {
      var ocorrencia = acharParticipante(op.participanteId);
      /* A ocorrência já saiu (outra aba a tirou): o ajuste não tem onde
         cair, e isso não é erro do lote. */
      if (!ocorrencia) continue;
      if (ocorrencia.tipo !== 'criatura') return recusar(i, 'participante');
      if (!ocorrencia.snapshot || typeof ocorrencia.snapshot !== 'object') ocorrencia.snapshot = {};
      if (!definirNaInstanciaDaCriatura(ocorrencia.snapshot, op.chave, op.valor)) return recusar(i, 'valor');
      continue;
    }

    if (tipo === 'turno') {
      if (combate.estado !== 'ativo') return recusar(i, 'estado');
      var direcao = String(op.direcao || '');
      if (direcao !== 'proximo' && direcao !== 'anterior') return recusar(i, 'direcao');
      var t = direcao === 'proximo'
        ? turnoSeguinte(combate.turno, combate.participantes)
        : turnoAnterior(combate.turno, combate.participantes);
      if (t.inicio) avisos.push({ indice: i, aviso: 'inicio' });
      var antesDoTurno = combate.turno;
      combate.turno = { rodada: t.rodada, ativoId: t.ativoId };
      mudouOTurno(antesDoTurno, combate.turno, direcao === 'anterior');
      continue;
    }

    if (tipo === 'estado') {
      var destino = String(op.valor || '');
      if (destino === combate.estado) continue;
      if (combate.estado === 'preparando' && destino === 'ativo') {
        combate.estado = 'ativo';
        combate.turno = turnoNormalizado(null, combate.participantes, 'ativo');
        mudouOTurno(null, combate.turno, false);
        continue;
      }
      if (combate.estado === 'ativo' && destino === 'encerrado') {
        combate.estado = 'encerrado';
        combate.turno = turnoNormalizado(combate.turno, combate.participantes, 'encerrado');
        continue;
      }
      return recusar(i, 'transicao');
    }

    if (tipo === 'adicionar') {
      if (!Array.isArray(op.participantes) || !op.participantes.length) return recusar(i, 'participantes');
      if (!daMesa) daMesa = personagensDaMesaPorId(ctx);
      var novos = normalizarParticipantes(op.participantes, ctx, daMesa);
      novos.forEach(function (p) {
        if (combate.participantes.length >= 200) return;
        if (acharParticipante(p.id)) return;
        if (p.tipo === 'personagem' && combate.participantes.some(function (x) {
          return x.tipo === 'personagem' && String(x.personagemId) === String(p.personagemId);
        })) return;
        combate.participantes.push(p);
      });
      continue;
    }

    if (tipo === 'remover') {
      var saindo = acharParticipante(op.participanteId);
      /* Tirar quem já saiu não é erro: é a segunda metade de uma mesma
         intenção, vinda de outra aba. */
      if (!saindo) continue;
      if (combate.estado === 'ativo') {
        var antesDeSair = combate.turno;
        combate.turno = turnoSemParticipante(combate.turno, combate.participantes, saindo.id);
        mudouOTurno(antesDeSair, combate.turno, false);
      }
      combate.participantes = combate.participantes.filter(function (p) { return String(p.id) !== String(saindo.id); });
      continue;
    }

    if (tipo === 'config') {
      /* Mostrar a vida das criaturas aos jogadores (v2.20). Só o que vier
         no pedido muda; o resto fica. */
      if (op.mostrarVidaCriaturas !== undefined) {
        if (typeof op.mostrarVidaCriaturas !== 'boolean') return recusar(i, 'valor');
        combate.config.mostrarVidaCriaturas = op.mostrarVidaCriaturas;
      }
      continue;
    }

    if (tipo === 'renomear') {
      var nome = String(op.nome || '').trim().slice(0, 120);
      if (!nome) return recusar(i, 'nome');
      combate.nome = nome;
      continue;
    }

    if (tipo === 'visiveis') {
      if (!Array.isArray(op.lista)) return recusar(i, 'lista');
      if (!membros) membros = idsDaMesa(ctx.campanha);
      var vistos = {};
      combate.visiveis = op.lista.map(String).filter(function (id) {
        if (!membros[id] || vistos[id]) return false;
        vistos[id] = true;
        return true;
      });
      continue;
    }

    return recusar(i, 'tipo');
  }

  /* Depois de tudo: quem tem o turno ainda existe? Um combate que estava
     vazio e ganhou participantes passa o turno ao primeiro da ordem. */
  var antesDoFim = combate.turno;
  combate.turno = turnoNormalizado(combate.turno, combate.participantes, combate.estado);
  mudouOTurno(antesDoFim, combate.turno, false);
  return { ok: true, avisos: avisos, turnos: turnos };
}

function acaoExcluirCombate(corpo, usuario) {
  return comTrava(function () {
    var ctx = exigirMestre(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;

    var combate = acharPor(ABAS.CAMPANHA_COMBATES, 'id', corpo.combateId);
    if (!combate || String(combate.campanhaId) !== String(ctx.campanha.id)) {
      return { ok: false, erro: 'nao_encontrado' };
    }
    /* `minha`: o lote desta tela que ainda estava a caminho quando a pessoa
       decidiu. Se só ele entrou depois do que ela via, ninguém mais mexeu. */
    var rev = Number(combate.rev) || 0, visto = corpo.visto === undefined ? rev : Number(corpo.visto);
    if (rev !== visto) {
      var ops = rev === visto + 1 && corpo.minha ? (lerJson(textoDoCombate(combate) || '', {}) || {}).ops : null;
      if (!Array.isArray(ops) || !ops.length || String(ops[ops.length - 1].id) !== String(corpo.minha)) return { ok: false, erro: 'conflito', rev: rev };
    }

    /* Os blocos antes, e sem engolir a falha: sem a linha do combate, ninguém
       mais os acharia. */
    anotarSaida(ctx.campanha, combate.id);
    if (manifestoDe(combate.armazenamento)) apagarGeracoes(ABAS.CAMPANHA_COMBATES_BLOCOS, combate.id, {});
    SpreadsheetApp.flush();
    apagarLinha(ABAS.CAMPANHA_COMBATES, combate._linha);
    marcarMesa(ctx.campanha.id, ['combates']);
    return { ok: true };
  });
}
