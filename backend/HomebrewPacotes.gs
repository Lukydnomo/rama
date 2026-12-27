/* =====================================================================
   R.A.M.A. — Pacotes de Homebrew (v9.6)
   ---------------------------------------------------------------------
   Um PACOTE é uma coleção que a conta monta com criações da própria
   biblioteca de Homebrew, para um sistema (ou Universal): nome,
   descrição, capa 2:3 e as ENTRADAS — cada uma uma CÓPIA dos dados da
   criação no momento em que entrou. Editar, ocultar ou apagar o
   original não muda o pacote; "Atualizar pela criação original" é uma
   ação explícita do dono.

   Importar um pacote cria cópias PRIVADAS na biblioteca de quem importa
   (registros novos de HOMEBREW, ids novos), com a procedência
   (`pacote: { id, entradaId, nome, rev }`). Não registra suplemento
   oficial nem liga regra opcional em ficha nenhuma.

   ---------------------------------------------------------------------
   QUEM ALCANÇA
   ---------------------------------------------------------------------
     dono        tudo: ler, editar, capa, visibilidade, código, excluir
     público     contas autenticadas acham na galeria, abrem pelo id e
                 importam — nunca editam
     privado     só o dono, ou quem apresenta o CÓDIGO gerado aqui. O id
                 sozinho não abre nada: capa, lista, detalhes e
                 importação respondem como se o pacote não existisse

   O código tem 16 símbolos de um alfabeto de 32 (80 bits), sai de
   novoSegredo() e é guardado só como HASH (pepper do servidor). Aparece
   em claro uma vez, na geração. Gerar outro invalida o anterior; revogar
   apaga; tornar privado um pacote público também apaga — só um novo
   compartilhamento deliberado abre o acesso de novo. Cada leitura e
   cada importação conferem o código outra vez.

   ---------------------------------------------------------------------
   ONDE MORA
   ---------------------------------------------------------------------
     PACOTES_HOMEBREW            metadados leves (+ descrição e opIds)
     PACOTES_HOMEBREW_ENTRADAS   uma linha por entrada (dadosJson)
     PACOTES_HOMEBREW_IMAGENS    a imagem copiada da criação (v9.14: de
                                 qualquer tipo, com a miniatura)
     PACOTES_HOMEBREW_CAPAS      a capa recortada (320 × 480), em até
                                 duas células
     PACOTES_HOMEBREW_IMPORTACOES  quem já copiou qual entrada, e para
                                 qual registro da biblioteca

   `estado` diz em que pé está o pacote, e é por ele que uma execução que
   caiu no meio é retomada:

     montando    uma gravação está trocando as entradas. Não aparece como
                 válido para mais ninguém; o dono vê "incompleto" e salva de
                 novo. O mesmo pedido, repetido, refaz o conteúdo
     pronto      vale
     excluindo   já foi excluído: não existe para ninguém, nem para o dono.
                 A linha só espera sair o que é dele (ver EXCLUIR)

   `rev` + opId (opsJson / opCriacao) protegem de aba velha e de reenvio.

   Quem LÊ não tem a trava, e lê em dois tempos: as colunas leves e, depois,
   o conteúdo pelo número da linha. Por isso nada aqui desloca linhas: a que
   sai é esvaziada e fica de descanso (esvaziarLinhas, em Dados.gs). Tirá-la
   entregaria a quem estava lendo o conteúdo do pacote de outra pessoa.
   ===================================================================== */

var LIMITE_ENTRADAS_PACOTE = 40;
var LIMITE_PACOTES_POR_CONTA = 30;
var LIMITE_IMPORTACAO_POR_VEZ = 40;
var MAX_NOME_PACOTE = 80;
var MAX_DESCRICAO_PACOTE = 1500;
var MAX_OPS_PACOTE = 30;
var MAX_CAPAS_POR_PEDIDO = 24;
var LARGURA_CAPA_PACOTE = 320;
var ALTURA_CAPA_PACOTE = 480;

/* Os tipos do Homebrew que um pacote aceita. Genéricos servem a todo
   sistema; ritual, só aos sistemas cuja ficha tem a aba Rituais (o mesmo
   que js/sistemas.js declara — testes/pacotes-backend.js confere);
   criatura, só ao sistema NATIVO dela (nunca convertida). */
var TIPOS_GENERICOS_PACOTE = ['item', 'arma', 'armadura', 'mochila', 'habilidade'];
var SISTEMAS_COM_RITUAIS = ['ordem', 'universal'];
var SISTEMAS_NATIVOS_DE_CRIATURA = ['oblivio', 'vampiro', 'goblins', 'tormenta20', 'ordem2', 'hda'];
var ALFABETO_CODIGO_PACOTE = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

function rotasDosPacotes() {
  return {
    listar_pacotes:       { publica: false, fn: acaoListarPacotes },
    ler_pacote:           { publica: false, fn: acaoLerPacote },
    abrir_pacote_codigo:  { publica: false, fn: acaoAbrirPacoteCodigo },
    ler_capas_pacotes:    { publica: false, fn: acaoLerCapasPacotes },
    salvar_pacote:        { publica: false, fn: acaoSalvarPacote },
    excluir_pacote:       { publica: false, fn: acaoExcluirPacote },
    codigo_pacote:        { publica: false, fn: acaoCodigoPacote },
    importar_pacote:      { publica: false, fn: acaoImportarPacote },
    ler_imagens_pacote:   { publica: false, fn: acaoLerImagensPacote },
  };
}

/* ---------------------------------------------------------------------
   AUXILIARES
   --------------------------------------------------------------------- */

function pacotesProntos() {
  return [ABAS.PACOTES_HOMEBREW, ABAS.PACOTES_HOMEBREW_ENTRADAS, ABAS.PACOTES_HOMEBREW_IMAGENS,
    ABAS.PACOTES_HOMEBREW_CAPAS, ABAS.PACOTES_HOMEBREW_IMPORTACOES].every(abaExiste);
}
function instalacaoDePacotes() { return { ok: false, erro: 'instalacao_incompleta', detalhe: 'PACOTES_HOMEBREW' }; }

function sistemaDoPacoteValido(id) {
  return SISTEMAS_DO_RAMA.some(function (s) { return s.id === id; });
}
function nomeDoSistemaDoPacote(id) {
  var s = SISTEMAS_DO_RAMA.filter(function (x) { return x.id === id; })[0];
  return s ? s.nome : String(id || 'Universal');
}
/* O sistema NATIVO de uma criatura da biblioteca — a mesma regra de
   resumoDeCriatura (Codigo.gs) e de RAMACriaturas.sistemaDe. */
function sistemaNativoDaCriatura(d) {
  if (!d || typeof d !== 'object') return 'universal';
  if (d.sistema === 'ordem' && d.ordem && typeof d.ordem === 'object') return 'ordem';
  if (SISTEMAS_NATIVOS_DE_CRIATURA.indexOf(d.sistema) >= 0) return d.sistema;
  return 'universal';
}
/* '' quando a criação cabe num pacote do sistema; senão, o motivo. */
function motivoDeIncompatibilidade(tipo, dados, sistema) {
  /* v9.7: Homebrew por sistema (com `modelo`): nativo só no sistema dele,
     Universal em qualquer pacote. O formato de antes segue a regra da v9.6. */
  if (dados && dados.modelo && typeof dados.modelo === 'object') {
    var doModelo = sistemaDoPacoteValido(String(dados.modelo.sistema)) ? String(dados.modelo.sistema) : 'universal';
    if (doModelo === 'universal' || doModelo === sistema) return '';
    return 'Criação de ' + nomeDoSistemaDoPacote(doModelo) + ': o pacote é de ' + nomeDoSistemaDoPacote(sistema) + ', e o R.A.M.A. não converte conteúdo entre sistemas.';
  }
  if (TIPOS_GENERICOS_PACOTE.indexOf(tipo) >= 0) return '';
  if (tipo === 'ritual') {
    return SISTEMAS_COM_RITUAIS.indexOf(sistema) >= 0 ? '' :
      'Rituais entram em pacotes de Ordem Paranormal ou Universal: a ficha de ' + nomeDoSistemaDoPacote(sistema) + ' não tem a aba Rituais.';
  }
  if (tipo === 'criatura') {
    var nativo = sistemaNativoDaCriatura(dados);
    return nativo === sistema ? '' :
      'Criatura de ' + nomeDoSistemaDoPacote(nativo) + ': o pacote é de ' + nomeDoSistemaDoPacote(sistema) + ', e o R.A.M.A. não converte fichas entre sistemas.';
  }
  return 'Tipo de criação desconhecido.';
}

function normalizarCodigoDePacote(texto) {
  return String(texto || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
}
function codigoDePacoteValido(normal) {
  if (normal.length !== 16) return false;
  for (var i = 0; i < normal.length; i++) if (ALFABETO_CODIGO_PACOTE.indexOf(normal.charAt(i)) < 0) return false;
  return true;
}
function hashDoCodigoDePacote(normal) {
  var pepper = propriedade('RAMA_PEPPER', '');
  if (!pepper) throw new Error('RAMA_PEPPER não definido. Rode gerarPepper() uma vez.');
  return sha256Hex(pepper + '|codigo-pacote|' + normal);
}
/* 16 símbolos de 32 a partir de bytes do gerador seguro (256 % 32 = 0:
   sem viés). Agrupado de 4 em 4 para copiar e ditar. */
function novoCodigoDePacote() {
  var hex = novoSegredo();
  var s = '';
  for (var i = 0; i < 16; i++) s += ALFABETO_CODIGO_PACOTE.charAt(parseInt(hex.substr(i * 2, 2), 16) % 32);
  return s.slice(0, 4) + '-' + s.slice(4, 8) + '-' + s.slice(8, 12) + '-' + s.slice(12, 16);
}

function idSimples(v) { return /^[A-Za-z0-9_-]{4,80}$/.test(String(v || '')); }
function opIdValido(v) { return /^[A-Za-z0-9_-]{8,80}$/.test(String(v || '')); }
function listaDeIds(v, max) {
  if (!Array.isArray(v)) return null;
  var vistos = {}, saida = [];
  for (var i = 0; i < v.length; i++) {
    var id = String(v[i] || '');
    if (!idSimples(id)) return null;
    if (!vistos[id]) { vistos[id] = true; saida.push(id); }
  }
  return saida.length > max ? null : saida;
}

/* Um pacote que está sendo excluído já não existe. */
function pacoteVivo(p) { return !!p && String(p.estado) !== 'excluindo'; }

function entradasDoPacote(pacoteId) {
  return lerLeves(ABAS.PACOTES_HOMEBREW_ENTRADAS)
    .filter(function (e) { return String(e.pacoteId) === String(pacoteId); })
    .sort(function (a, b) { return (Number(a.ordem) || 0) - (Number(b.ordem) || 0); });
}

/* Quem pode LER este pacote. null = como se não existisse. */
function pacoteAlcancavel(pacoteId, usuario, codigo) {
  if (!idSimples(pacoteId)) return null;
  var p = linhaLeve(ABAS.PACOTES_HOMEBREW, 'id', pacoteId);
  if (!pacoteVivo(p)) return null;
  if (meu(p, usuario)) return { pacote: p, dono: true, via: 'dono' };
  if (String(p.estado) !== 'pronto') return null;
  if (codigo) {
    var normal = normalizarCodigoDePacote(codigo);
    if (codigoDePacoteValido(normal) && p.codigoHash && iguaisEmTempoConstante(hashDoCodigoDePacote(normal), String(p.codigoHash))) {
      return { pacote: p, dono: false, via: 'codigo' };
    }
  }
  if (visibilidadeDe(p.visibilidade) === VIS_PUBLICO) return { pacote: p, dono: false, via: 'publico' };
  return null;
}

function pacoteParaCliente(p, usuario, extra) {
  var dono = meu(p, usuario);
  var d = {
    id: String(p.id), sistema: String(p.sistema || 'universal'), nome: String(p.nome || ''),
    visibilidade: visibilidadeDe(p.visibilidade), estado: String(p.estado || 'pronto'),
    rev: Number(p.rev) || 0, qtd: Number(p.qtd) || 0, tipos: lerJson(p.tiposJson, {}) || {},
    temCapa: String(p.temCapa) === 'sim', criadoEm: String(p.criadoEm || ''), atualizadoEm: String(p.atualizadoEm || ''),
    meu: dono,
  };
  if (dono) { d.temCodigo = !!p.codigoHash; d.codigoEm = p.codigoHash ? String(p.codigoEm || '') : ''; }
  if (extra) Object.keys(extra).forEach(function (k) { d[k] = extra[k]; });
  return d;
}

/* As entradas que esta conta já copiou e cuja cópia ainda existe. */
function importadasPor(pacoteId, usuario) {
  var minhas = {};
  lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (meu(h, usuario)) minhas[String(h.id)] = true; });
  var saida = {};
  lerLeves(ABAS.PACOTES_HOMEBREW_IMPORTACOES).forEach(function (r) {
    if (String(r.pacoteId) !== String(pacoteId) || String(r.userId) !== String(usuario.id)) return;
    if (minhas[String(r.homebrewId)]) saida[String(r.entradaId)] = { homebrewId: String(r.homebrewId), opId: String(r.opId || ''), linha: r._linha };
  });
  return saida;
}

function conteudoCompleto(alc, usuario) {
  var p = alc.pacote;
  var linhas = entradasDoPacote(p.id);
  var conteudo = lerCelulas(ABAS.PACOTES_HOMEBREW_ENTRADAS, linhas, 'dadosJson');
  linhas = linhas.filter(function (e) { return !!conteudo[e._linha]; });
  var imagens = {};
  lerLeves(ABAS.PACOTES_HOMEBREW_IMAGENS).forEach(function (i) { if (String(i.pacoteId) === String(p.id)) imagens[String(i.entradaId)] = true; });
  /* O pacote por último: se ele mudou desde que o acesso foi decidido, as
     entradas podem ser parte de antes e parte de depois. */
  var completo = acharPor(ABAS.PACOTES_HOMEBREW, 'id', p.id);
  if (!completo || ['rev', 'estado', 'visibilidade', 'codigoHash'].some(function (c) { return String(completo[c]) !== String(p[c]); })) {
    throw planilhaMudou(ABAS.PACOTES_HOMEBREW);
  }
  var origens = {};
  if (alc.dono) lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (meu(h, usuario)) origens[String(h.id)] = h; });
  var importadas = importadasPor(p.id, usuario);
  var dependencias = dependenciasDasEntradas(linhas, conteudo);
  var entradas = linhas.map(function (e) {
    var dados = lerJson(conteudo[e._linha], {}) || {};
    var saida = {
      id: String(e.id), tipo: String(e.tipo), nome: String(e.nome || dados.nome || ''), ordem: Number(e.ordem) || 0,
      dados: dados, temImagem: !!imagens[String(e.id)], importada: !!importadas[String(e.id)],
      depende: dependencias[String(e.id)] || [],
    };
    if (alc.dono) {
      var o = e.origemId ? origens[String(e.origemId)] : null;
      saida.origemExiste = !!o;
      saida.origemMudou = !!(o && String(o.atualizadoEm || '') > String(e.origemAtualizadaEm || ''));
      saida.copiadoEm = String(e.copiadoEm || '');
    }
    return saida;
  });
  return pacoteParaCliente(p, usuario, {
    descricao: String(completo.descricao || ''),
    entradas: entradas, via: alc.via,
  });
}

/* ---------------------------------------------------------------------
   LISTAR, LER, ABRIR COM CÓDIGO, CAPAS
   --------------------------------------------------------------------- */

/* escopo 'meus' (padrão): os pacotes da conta, qualquer estado.
   'publicos': só os públicos e prontos de OUTRAS contas. Privado alheio
   não entra em lista nem contagem. Sem capa e sem conteúdo: leve. */
function acaoListarPacotes(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  var escopo = String(corpo.escopo || 'meus') === 'publicos' ? 'publicos' : 'meus', parados = false;
  var lista = lerLeves(ABAS.PACOTES_HOMEBREW).filter(function (p) {
    var dono = meu(p, usuario);
    if (!pacoteVivo(p)) { parados = parados || dono; return false; }
    if (escopo === 'meus') return dono;
    return !dono && visibilidadeDe(p.visibilidade) === VIS_PUBLICO && String(p.estado) === 'pronto';
  }).map(function (p) { return pacoteParaCliente(p, usuario); })
    .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
  /* Uma exclusão que parou no meio termina aqui, se a trava estiver livre. */
  if (parados) concluirPacotes(usuario, true);
  return { ok: true, dados: lista };
}

function acaoLerPacote(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  var alc = pacoteAlcancavel(corpo.pacoteId, usuario, corpo.codigo);
  if (!alc) return { ok: false, erro: 'nao_encontrado' };
  return { ok: true, rev: Number(alc.pacote.rev) || 0, dados: conteudoCompleto(alc, usuario) };
}

/* Colar o código: acha o pacote pelo HASH. Código inválido, revogado ou
   trocado responde igual a "não existe" — nunca revela que há um pacote
   privado ali. */
function acaoAbrirPacoteCodigo(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  var normal = normalizarCodigoDePacote(corpo.codigo);
  if (!codigoDePacoteValido(normal)) return { ok: false, erro: 'codigo_invalido' };
  var hash = hashDoCodigoDePacote(normal);
  var p = lerLeves(ABAS.PACOTES_HOMEBREW).filter(function (x) {
    return x.codigoHash && iguaisEmTempoConstante(String(x.codigoHash), hash);
  })[0];
  if (!pacoteVivo(p) || (String(p.estado) !== 'pronto' && !meu(p, usuario))) return { ok: false, erro: 'codigo_invalido' };
  var alc = { pacote: p, dono: meu(p, usuario), via: meu(p, usuario) ? 'dono' : 'codigo' };
  return { ok: true, rev: Number(p.rev) || 0, dados: conteudoCompleto(alc, usuario) };
}

/* As capas dos cartões visíveis, numa viagem. Cada uma passa pela MESMA
   conferência do pacote; a que não passa simplesmente não volta. */
function acaoLerCapasPacotes(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  var ids = listaDeIds(corpo.pacoteIds, MAX_CAPAS_POR_PEDIDO);
  if (!ids) return { ok: false, erro: 'dados_invalidos' };
  var alcancaveis = ids.filter(function (id) { return !!pacoteAlcancavel(id, usuario, corpo.codigo); });
  var saida = {};
  if (!alcancaveis.length) return { ok: true, dados: saida };
  var querido = {}; alcancaveis.forEach(function (id) { querido[id] = true; });
  var linhas = lerLeves(ABAS.PACOTES_HOMEBREW_CAPAS).filter(function (c) { return querido[String(c.pacoteId)]; });
  var imagens = imagensDasLinhas(ABAS.PACOTES_HOMEBREW_CAPAS, linhas, 'imagem');
  linhas.forEach(function (c) { if (imagens[c._linha]) saida[String(c.pacoteId)] = imagens[c._linha]; });
  return { ok: true, dados: saida };
}

/* ---------------------------------------------------------------------
   SALVAR (criar ou atualizar)
   ---------------------------------------------------------------------
   dados: { sistema, nome, descricao, visibilidade }
   conteudo: { manter: [entradaId], adicionar: [homebrewId],
               atualizar: [entradaId] }   — ids, NUNCA o JSON: o servidor
               lê as criações da biblioteca do dono e copia daqui
   capa: { acao: 'trocar', imagem } | { acao: 'remover' } | ausente
   --------------------------------------------------------------------- */
function acaoSalvarPacote(corpo, usuario) {
  if (!opIdValido(corpo.opId)) return { ok: false, erro: 'dados_invalidos' };
  var d = corpo.dados && typeof corpo.dados === 'object' ? corpo.dados : null;
  if (!d) return { ok: false, erro: 'dados_invalidos' };
  var sistema = String(d.sistema || '');
  if (!sistemaDoPacoteValido(sistema)) return { ok: false, erro: 'dados_invalidos', detalhe: 'sistema' };
  var nome = String(d.nome || '').trim().slice(0, MAX_NOME_PACOTE);
  if (!nome) return { ok: false, erro: 'dados_invalidos', detalhe: 'nome' };
  var descricao = String(d.descricao || '').slice(0, MAX_DESCRICAO_PACOTE);
  var visibilidade = visibilidadeDe(d.visibilidade);
  var c = corpo.conteudo && typeof corpo.conteudo === 'object' ? corpo.conteudo : null;
  /* Folga na leitura (200): passar do limite responde 'limite', com o
     número, e não 'dados_invalidos'. */
  var manterIds = c ? listaDeIds(c.manter || [], 200) : null;
  var adicionarIds = c ? listaDeIds(c.adicionar || [], 200) : null;
  var atualizarIds = c ? listaDeIds(c.atualizar || [], 200) : null;
  if (c && (!manterIds || !adicionarIds || !atualizarIds)) return { ok: false, erro: 'dados_invalidos', detalhe: 'conteudo' };
  var capa = corpo.capa && typeof corpo.capa === 'object' ? corpo.capa : null;
  if (capa && capa.acao === 'trocar') {
    var img = String(capa.imagem || '');
    if (img.indexOf('data:image/') !== 0) return { ok: false, erro: 'dados_invalidos', detalhe: 'capa' };
    if (img.length > MAX_IMAGEM) return { ok: false, erro: 'dados_grandes', detalhe: 'capa' };
  }
  if (!pacotesProntos()) return instalacaoDePacotes();
  if (capa && capa.acao === 'trocar' && !cabeImagem(ABAS.PACOTES_HOMEBREW_CAPAS, 'imagem', capa.imagem)) return { ok: false, erro: 'instalacao_incompleta', detalhe: 'imagemCont' };

  return comTrava(function () {
    concluirPacotes(usuario);
    var agora = new Date().toISOString();
    var pacote = null;
    if (corpo.pacoteId) {
      pacote = acharPor(ABAS.PACOTES_HOMEBREW, 'id', String(corpo.pacoteId));
      if (!pacoteVivo(pacote) || !meu(pacote, usuario)) return { ok: false, erro: 'nao_encontrado' };
      var feitas = lerJson(pacote.opsJson, []) || [];
      if (feitas.indexOf(corpo.opId) >= 0) return { ok: true, repetida: true, rev: Number(pacote.rev) || 0, dados: pacoteParaCliente(pacote, usuario) };
      if (Number(corpo.rev) !== (Number(pacote.rev) || 0)) return { ok: false, erro: 'conflito', rev: Number(pacote.rev) || 0 };
    } else {
      var meus = lerLeves(ABAS.PACOTES_HOMEBREW).filter(function (p) { return meu(p, usuario); });
      var mesmo = meus.filter(function (p) { return String(p.opCriacao) === String(corpo.opId); })[0];
      /* Esta criação parou antes de o pacote ficar pronto pela primeira vez? */
      var parada = pacoteVivo(mesmo) && String(mesmo.estado) === 'montando' && !Number(mesmo.rev);
      if (pacoteVivo(mesmo) && !parada) return { ok: true, repetida: true, rev: Number(mesmo.rev) || 0, dados: pacoteParaCliente(mesmo, usuario) };
      if ((mesmo && !parada) || foiExcluida(usuario, marcaDoPacote(corpo.opId))) return { ok: false, erro: 'nao_encontrado', detalhe: 'pacote_excluido' };
      if (!parada && meus.filter(pacoteVivo).length >= LIMITE_PACOTES_POR_CONTA) return { ok: false, erro: 'limite', limite: LIMITE_PACOTES_POR_CONTA };
      if (!c) return { ok: false, erro: 'dados_invalidos', detalhe: 'conteudo' };
      if (parada) pacote = acharPor(ABAS.PACOTES_HOMEBREW, 'id', mesmo.id);
    }

    /* ---- o conteúdo final, conferido ANTES de gravar qualquer coisa ---- */
    /* Uma gravação parou no meio deste pacote: o que há dele nas outras abas
       pode não ser o que a linha diz. */
    var retomando = !!pacote && String(pacote.estado) === 'montando';
    var existentes = pacote ? entradasDoPacote(pacote.id) : [];
    var porId = {}; existentes.forEach(function (e) { porId[String(e.id)] = e; });
    var plano = null;
    if (c) {
      for (var i = 0; i < manterIds.length; i++) if (!porId[manterIds[i]]) return { ok: false, erro: 'dados_invalidos', detalhe: 'entrada_desconhecida' };
      for (var j = 0; j < atualizarIds.length; j++) if (manterIds.indexOf(atualizarIds[j]) < 0) return { ok: false, erro: 'dados_invalidos', detalhe: 'atualizar_fora' };
      var origensMantidas = {};
      manterIds.forEach(function (id) { if (porId[id].origemId) origensMantidas[String(porId[id].origemId)] = true; });
      var novosIds = adicionarIds.filter(function (id) { return !origensMantidas[id]; });
      if (manterIds.length + novosIds.length > LIMITE_ENTRADAS_PACOTE) return { ok: false, erro: 'limite', detalhe: 'entradas', limite: LIMITE_ENTRADAS_PACOTE };
      if (manterIds.length + novosIds.length < 1) return { ok: false, erro: 'dados_invalidos', detalhe: 'vazio' };

      /* As criações de origem: só da biblioteca de QUEM PEDE. */
      var minhas = {};
      lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (meu(h, usuario)) minhas[String(h.id)] = h; });
      var precisaOrigem = novosIds.concat(atualizarIds.map(function (id) { return String(porId[id].origemId || ''); }));
      for (var k = 0; k < precisaOrigem.length; k++) {
        if (!precisaOrigem[k] || !minhas[precisaOrigem[k]]) return { ok: false, erro: 'nao_encontrado', detalhe: 'criacao' };
      }
      var origensUsadas = precisaOrigem.map(function (id) { return minhas[id]; });
      var jsonOrigem = lerCelulas(ABAS.HOMEBREW, origensUsadas, 'dadosJson');
      function dadosDaOrigem(h) {
        var dd = homebrewParaCliente(h, usuario, jsonOrigem[h._linha]);
        delete dd.meu; delete dd.visibilidade; delete dd.criadoEm; delete dd.atualizadoEm;
        return dd;
      }
      /* As mantidas que não serão atualizadas: o conteúdo que já está no
         pacote decide a compatibilidade (o sistema pode ter mudado). */
      var mantidasSemAtualizar = manterIds.filter(function (id) { return atualizarIds.indexOf(id) < 0; });
      var jsonMantidas = lerCelulas(ABAS.PACOTES_HOMEBREW_ENTRADAS, mantidasSemAtualizar.map(function (id) { return porId[id]; }), 'dadosJson');
      var incompat = [];
      mantidasSemAtualizar.forEach(function (id) {
        var e = porId[id];
        var m = motivoDeIncompatibilidade(String(e.tipo), lerJson(jsonMantidas[e._linha], {}), sistema);
        if (m) incompat.push({ id: id, nome: String(e.nome), motivo: m });
      });
      var copias = {};
      novosIds.concat(atualizarIds).forEach(function (id) {
        var h = minhas[porId[id] ? String(porId[id].origemId) : id];
        var dd = dadosDaOrigem(h);
        var m = motivoDeIncompatibilidade(String(dd.tipo), dd, sistema);
        if (m) incompat.push({ id: id, nome: String(dd.nome), motivo: m });
        var json = JSON.stringify(dd);
        if (json.length > MAX_CELULA) incompat.push({ id: id, nome: String(dd.nome), motivo: 'Grande demais para uma entrada de pacote.' });
        copias[id] = { origem: h, dados: dd, json: json };
      });
      if (incompat.length) return { ok: false, erro: 'incompativel', itens: incompat };
      plano = { manter: manterIds, atualizar: atualizarIds, novos: novosIds, copias: copias };
    }

    /* ---- a linha do pacote: "montando" enquanto as entradas mudam ---- */
    var id = pacote ? String(pacote.id) : novoId();
    if (!pacote) {
      pacote = {
        id: id, ownerId: usuario.id, sistema: sistema, nome: nome, visibilidade: visibilidade, estado: 'montando',
        rev: 0, qtd: 0, tiposJson: '{}', temCapa: '', codigoHash: '', codigoEm: '', opCriacao: String(corpo.opId),
        criadoEm: agora, atualizadoEm: agora, descricao: descricao, opsJson: '[]',
      };
      ocuparLinhas(ABAS.PACOTES_HOMEBREW, [pacote]);
      pacote = acharPor(ABAS.PACOTES_HOMEBREW, 'id', id);
    } else if (plano && !retomando) {
      pacote.estado = 'montando';
      atualizarLinha(ABAS.PACOTES_HOMEBREW, pacote._linha, pacote);
    }

    if (plano) {
      /* Sai o que não ficou, com a imagem copiada. As imagens, pelo que FICA:
         a gravação que parou pode ter tirado a entrada e não a imagem dela. */
      var sair = existentes.filter(function (e) { return plano.manter.indexOf(String(e.id)) < 0; });
      if (sair.length || retomando) {
        esvaziarLinhas(ABAS.PACOTES_HOMEBREW_ENTRADAS, sair.map(function (e) { return e._linha; }));
        esvaziarLinhas(ABAS.PACOTES_HOMEBREW_IMAGENS, doPacote(ABAS.PACOTES_HOMEBREW_IMAGENS, id)
          .filter(function (x) { return plano.manter.indexOf(String(x.entradaId)) < 0; }).map(function (x) { return x._linha; }));
      }
      var ordem = 0;
      plano.manter.forEach(function (eid) {
        ordem++;
        var linha = acharPor(ABAS.PACOTES_HOMEBREW_ENTRADAS, 'id', eid);
        if (!linha) return;
        linha.ordem = ordem;
        if (plano.atualizar.indexOf(eid) >= 0) {
          var cp = plano.copias[eid];
          linha.tipo = String(cp.dados.tipo); linha.nome = String(cp.dados.nome || '').slice(0, 120);
          linha.copiadoEm = agora; linha.origemAtualizadaEm = String(cp.origem.atualizadoEm || '');
          linha.dadosJson = cp.json;
          copiarImagemParaEntrada(cp, eid, id, linhaLeve(ABAS.PACOTES_HOMEBREW_IMAGENS, 'entradaId', eid), agora);
        }
        atualizarLinha(ABAS.PACOTES_HOMEBREW_ENTRADAS, linha._linha, linha);
      });
      var novas = plano.novos.map(function (hid) {
        ordem++;
        var cp = plano.copias[hid];
        return {
          id: novoId(), pacoteId: id, ownerId: usuario.id, tipo: String(cp.dados.tipo), nome: String(cp.dados.nome || '').slice(0, 120),
          ordem: ordem, origemId: hid, copiadoEm: agora, origemAtualizadaEm: String(cp.origem.atualizadoEm || ''), dadosJson: cp.json,
        };
      });
      /* As imagens antes: uma entrada que existe já tem a dela. */
      novas.forEach(function (e) { copiarImagemParaEntrada(plano.copias[e.origemId], e.id, id, null, agora); });
      ocuparLinhas(ABAS.PACOTES_HOMEBREW_ENTRADAS, novas);
    }

    /* ---- a capa ---- */
    var linhaCapa = linhaLeve(ABAS.PACOTES_HOMEBREW_CAPAS, 'pacoteId', id), temCapa = !!linhaCapa;
    if (capa && capa.acao === 'trocar') {
      var reg = linhaCapa ? acharPor(ABAS.PACOTES_HOMEBREW_CAPAS, 'pacoteId', id) : { pacoteId: id };
      reg.ownerId = usuario.id; reg.atualizadoEm = agora; reg.largura = LARGURA_CAPA_PACOTE; reg.altura = ALTURA_CAPA_PACOTE;
      aplicarImagem(ABAS.PACOTES_HOMEBREW_CAPAS, reg, 'imagem', String(capa.imagem));
      if (linhaCapa) atualizarLinha(ABAS.PACOTES_HOMEBREW_CAPAS, reg._linha, reg); else ocuparLinhas(ABAS.PACOTES_HOMEBREW_CAPAS, [reg]);
      temCapa = true;
    } else if (capa && capa.acao === 'remover') {
      if (linhaCapa) esvaziarLinhas(ABAS.PACOTES_HOMEBREW_CAPAS, [linhaCapa._linha]);
      temCapa = false;
    }

    /* ---- fecha: pronto, com a revisão nova ---- */
    var finais = entradasDoPacote(id);
    var tipos = {};
    finais.forEach(function (e) { tipos[String(e.tipo)] = (tipos[String(e.tipo)] || 0) + 1; });
    pacote = acharPor(ABAS.PACOTES_HOMEBREW, 'id', id);
    var antes = visibilidadeDe(pacote.visibilidade);
    /* Público → privado: fecha o acesso pelo id E invalida o código
       antigo. Só um novo compartilhamento deliberado reabre. */
    if (antes === VIS_PUBLICO && visibilidade === VIS_PRIVADO) { pacote.codigoHash = ''; pacote.codigoEm = ''; }
    var ops = lerJson(pacote.opsJson, []) || [];
    ops.push(String(corpo.opId));
    if (ops.length > MAX_OPS_PACOTE) ops = ops.slice(ops.length - MAX_OPS_PACOTE);
    pacote.sistema = sistema; pacote.nome = nome; pacote.descricao = descricao; pacote.visibilidade = visibilidade;
    pacote.qtd = finais.length; pacote.tiposJson = JSON.stringify(tipos); pacote.temCapa = temCapa ? 'sim' : '';
    pacote.estado = 'pronto'; pacote.rev = (Number(pacote.rev) || 0) + 1; pacote.atualizadoEm = agora;
    pacote.opsJson = JSON.stringify(ops);
    atualizarLinha(ABAS.PACOTES_HOMEBREW, pacote._linha, pacote);
    return { ok: true, rev: pacote.rev, dados: pacoteParaCliente(pacote, usuario) };
  });
}

/* A imagem da criação vai junto (cópia, não vínculo) — de qualquer tipo
   desde a v9.14, com a miniatura. A entrada mostra a imagem DAQUELA
   versão do pacote, mesmo que a original mude ou suma. `velha`: a linha da
   que a entrada já tinha, trocada numa gravação só. */
function copiarImagemParaEntrada(cp, entradaId, pacoteId, velha, agora) {
  var origem = acharPor(ABAS.CRIATURAS_IMAGENS, 'criaturaId', String(cp.origem.id));
  var imagem = imagemDe(origem, 'imagem');
  var reg = { entradaId: entradaId, pacoteId: pacoteId, atualizadoEm: agora };
  if (temColuna(ABAS.PACOTES_HOMEBREW_IMAGENS, 'miniatura')) reg.miniatura = String((origem && origem.miniatura) || '');
  if (!imagem || !aplicarImagem(ABAS.PACOTES_HOMEBREW_IMAGENS, reg, 'imagem', imagem)) {
    if (velha) esvaziarLinhas(ABAS.PACOTES_HOMEBREW_IMAGENS, [velha._linha]);
  } else if (velha) gravarRegistros(ABAS.PACOTES_HOMEBREW_IMAGENS, velha._linha, [reg]);
  else ocuparLinhas(ABAS.PACOTES_HOMEBREW_IMAGENS, [reg]);
}

/* As imagens das entradas de um pacote (v9.14): a mesma porta de ler o
   pacote (dono, público pronto ou o código). Por padrão, as miniaturas;
   com `completa`, a imagem inteira (a consulta). Nunca pela criação
   original: só a cópia guardada no pacote. */
function acaoLerImagensPacote(corpo, usuario) {
  var pedidas = listaDeIds(corpo.entradas, LIMITE_ENTRADAS_PACOTE);
  if (!pedidas || !pedidas.length) return { ok: false, erro: 'dados_invalidos' };
  if (!pacotesProntos()) return instalacaoDePacotes();
  var alc = pacoteAlcancavel(corpo.pacoteId, usuario, corpo.codigo);
  if (!alc) return { ok: false, erro: 'nao_encontrado' };
  var dele = {};
  entradasDoPacote(alc.pacote.id).forEach(function (e) { dele[String(e.id)] = true; });
  var quer = {};
  pedidas.forEach(function (id) { if (dele[id]) quer[id] = true; });
  var linhas = lerLeves(ABAS.PACOTES_HOMEBREW_IMAGENS).filter(function (l) { return quer[String(l.entradaId)] && String(l.pacoteId) === String(alc.pacote.id); });
  var saida = {};
  if (!linhas.length) return { ok: true, dados: saida };
  var imagens = corpo.completa ? imagensComVersao(ABAS.PACOTES_HOMEBREW_IMAGENS, linhas, 'imagem') : miniaturasComVersao(ABAS.PACOTES_HOMEBREW_IMAGENS, linhas);
  linhas.forEach(function (l) { if (imagens[l._linha].imagem) saida[String(l.entradaId)] = imagens[l._linha].imagem; });
  return { ok: true, dados: saida };
}

/* ---------------------------------------------------------------------
   EXCLUIR
   ---------------------------------------------------------------------
   A exclusão é UMA célula: `estado` passa a "excluindo", e daí em diante o
   pacote não existe para ninguém. O resto é limpeza, e pode parar em
   qualquer ponto: a linha do pacote só sai por último, e enquanto está lá é
   ela quem diz o que falta. Termina na mesma execução ou na próxima em que
   o dono abrir a lista dele, salvar, excluir, importar ou mexer no código
   de um pacote. Se essa também parar, na seguinte.

   Sai só o que cita este pacote: as entradas, as imagens delas, a capa e os
   recibos de quem importou. As CÓPIAS são registros da biblioteca de quem
   importou, e ficam, com as imagens delas. Uma leitura que falha para a
   limpeza onde está: sem ter lido a aba, nada sai dela.
   --------------------------------------------------------------------- */
/* O que fica de um pacote excluído: a impressão digital da operação que o
   criou (Codigo.gs, O QUE FOI EXCLUÍDO NÃO VOLTA). O mesmo pedido de criar,
   chegando de novo depois, não o põe outra vez no ar. */
function marcaDoPacote(operacao) { return 'pacote|' + operacao; }

function doPacote(definicao, pacoteId) {
  return lerLeves(definicao).filter(function (x) { return String(x.pacoteId) === String(pacoteId); });
}

function acaoExcluirPacote(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  if (!idSimples(corpo.pacoteId)) return { ok: false, erro: 'nao_encontrado' };
  return comTrava(function () {
    var id = String(corpo.pacoteId), p = linhaLeve(ABAS.PACOTES_HOMEBREW, 'id', id);
    if (!p) {
      /* Até a v10.0 a linha do pacote saía primeiro, e o resto podia ficar.
         As entradas e a capa dizem de quem ele era. */
      var era = doPacote(ABAS.PACOTES_HOMEBREW_ENTRADAS, id).concat(doPacote(ABAS.PACOTES_HOMEBREW_CAPAS, id));
      if (!era.length || !era.every(function (x) { return meu(x, usuario); })) return { ok: false, erro: 'nao_encontrado' };
      tirarDoPacote(id);
      return { ok: true, repetida: true };
    }
    if (!meu(p, usuario)) return { ok: false, erro: 'nao_encontrado' };
    if (pacoteVivo(p)) {
      p.estado = 'excluindo';
      atualizarCampos(ABAS.PACOTES_HOMEBREW, p, ['estado']);
      SpreadsheetApp.flush();
    }
    concluirPacotes(usuario);
    return { ok: true };
  });
}

/* Tudo o que cita o pacote, menos a linha dele. Só DENTRO da trava. Repetir é
   seguro: o que já saiu não é encontrado. */
function tirarDoPacote(id) {
  function tirar(definicao, linhas) { esvaziarLinhas(definicao, linhas.map(function (x) { return x._linha; })); }
  /* Uma importação que parou entre a imagem e a criação deixou, na conta de
     quem importava, a imagem de uma criação que não chegou a existir. Só o
     recibo a liga a este pacote: ela sai antes dele. */
  var recibos = doPacote(ABAS.PACOTES_HOMEBREW_IMPORTACOES, id), deQuem = {};
  if (recibos.length) {
    recibos.forEach(function (r) { deQuem[String(r.homebrewId)] = String(r.userId); });
    lerLeves(ABAS.HOMEBREW).forEach(function (h) { delete deQuem[String(h.id)]; });
    if (Object.keys(deQuem).length) tirar(ABAS.CRIATURAS_IMAGENS, lerLeves(ABAS.CRIATURAS_IMAGENS).filter(function (l) { return l.ownerId && deQuem[String(l.criaturaId)] === String(l.ownerId); }));
  }
  [ABAS.PACOTES_HOMEBREW_ENTRADAS, ABAS.PACOTES_HOMEBREW_IMAGENS, ABAS.PACOTES_HOMEBREW_CAPAS].forEach(function (d) { tirar(d, doPacote(d, id)); });
  tirar(ABAS.PACOTES_HOMEBREW_IMPORTACOES, recibos);
}

/* Termina as exclusões desta conta que pararam. Só DENTRO da trava. */
function terminarExclusoes(usuario) {
  lerLeves(ABAS.PACOTES_HOMEBREW).filter(function (p) { return meu(p, usuario) && !pacoteVivo(p); }).forEach(function (p) {
    if (p.opCriacao) lembrarExcluidas(usuario, [marcaDoPacote(String(p.opCriacao))]);
    tirarDoPacote(String(p.id));
    SpreadsheetApp.flush();
    esvaziarLinhas(ABAS.PACOTES_HOMEBREW, [p._linha]);
  });
}
/* O mesmo, para quem pediu outra coisa: não dar agora não impede o pedido, e
   o que falta continua anotado. `semTrava`: quem chama ainda não a tem. */
function concluirPacotes(usuario, semTrava) {
  try {
    if (semTrava) comTrava(function () { terminarExclusoes(usuario); }, 1500);
    else terminarExclusoes(usuario);
  } catch (erro) { console.warn('R.A.M.A.: exclusão de pacote ainda por terminar: ' + erro); }
}

/* ---------------------------------------------------------------------
   O QUE EXCLUSÕES ANTIGAS DEIXARAM
   ---------------------------------------------------------------------
   Até a v10.0, uma exclusão ou importação que parava no meio deixava linhas
   que nenhuma tela alcança. Uma linha dessas só diz de quem é pelo id que
   cita. Esse id não existir, numa leitura inteira da aba em que existiria,
   feita com a trava, é a prova de que ela sobrou.

   Sem a prova, fica: a linha que não cita ninguém; a de um pacote ainda
   "incompleto", que pode ser retomado; e todas, se a aba que serviria de
   prova estiver vazia ou tiver uma linha com conteúdo e sem id — sinal de
   que mexeram nela à mão.

   Quem usa é o console: /manutencao homebrew conta, limpar-homebrew recolhe.
   --------------------------------------------------------------------- */
function sobrasDoHomebrew() {
  var pacotes = registrosDaAba(ABAS.PACOTES_HOMEBREW), entradas = registrosDaAba(ABAS.PACOTES_HOMEBREW_ENTRADAS), criacoes = registrosDaAba(ABAS.HOMEBREW);
  var s = { total: 0, semProva: 0, paradas: [], grupos: [] };
  Object.keys(pacotes.por).forEach(function (id) { if (!pacoteVivo(pacotes.por[id])) s.paradas.push(pacotes.por[id]); });

  /* `onde` a linha deveria ter dono, e o id dele: false, é de alguém. */
  function sobrou(onde, id) { return !!(id && !onde.por[id]) && (onde.prova || null); }
  function separar(definicao, um, varios, conferir) {
    var linhas = [];
    lerLeves(definicao).forEach(function (l) {
      if (linhaEmBranco(definicao, l)) return;
      var r = conferir(l);
      if (r) linhas.push(l._linha); else if (r === null) s.semProva++;
    });
    s.total += linhas.length;
    s.grupos.push({ definicao: definicao, um: um, varios: varios, linhas: linhas });
  }
  function doPacoteQueSaiu(l) { return l.pacoteId ? sobrou(pacotes, String(l.pacoteId)) : null; }

  separar(ABAS.PACOTES_HOMEBREW_ENTRADAS, 'entrada de pacote', 'entradas de pacote', doPacoteQueSaiu);
  separar(ABAS.PACOTES_HOMEBREW_IMAGENS, 'imagem de pacote', 'imagens de pacote', function (l) {
    var p = pacotes.por[String(l.pacoteId)];
    return p && String(p.estado) === 'pronto' ? (l.entradaId ? sobrou(entradas, String(l.entradaId)) : null) : doPacoteQueSaiu(l);
  });
  separar(ABAS.PACOTES_HOMEBREW_CAPAS, 'capa de pacote', 'capas de pacote', doPacoteQueSaiu);
  separar(ABAS.PACOTES_HOMEBREW_IMPORTACOES, 'recibo de importação', 'recibos de importação', doPacoteQueSaiu);
  separar(ABAS.CRIATURAS_IMAGENS, 'imagem de criação', 'imagens de criação', function (l) {
    var id = String(l.criaturaId || '').replace(chaveDaRetirada(''), '');
    return id ? sobrou(criacoes, id) : null;
  });
  s.total += s.paradas.length;
  return s;
}

/* Um lote, com a trava: { feitos, fim, notas }. Refazer é seguro: cada um
   olha de novo o que ainda sobra. */
function recolherSobrasDoHomebrew(quantas) {
  var s = sobrasDoHomebrew(), r = { feitos: s.paradas.length, notas: {} }, donos = {};
  s.paradas.forEach(function (p) { donos[String(p.ownerId)] = true; });
  Object.keys(donos).forEach(function (id) { terminarExclusoes({ id: id }); });
  if (s.paradas.length) r.notas['exclusões de pacote terminadas'] = s.paradas.length;
  s.grupos.forEach(function (g) {
    var agora = g.linhas.slice(0, Math.max(0, quantas - r.feitos));
    if (!esvaziarLinhas(g.definicao, agora)) return;
    r.feitos += agora.length;
    r.notas[g.varios + ' sem dono'] = agora.length;
  });
  r.fim = r.feitos === s.total;
  return r;
}

/* ---------------------------------------------------------------------
   CÓDIGO
   --------------------------------------------------------------------- */

/* tipo 'gerar' (também "gerar novo": invalida o anterior) ou 'revogar'
   (`acao` é o nome da rota). O código em claro só existe nesta resposta. */
function acaoCodigoPacote(corpo, usuario) {
  if (!pacotesProntos()) return instalacaoDePacotes();
  var acao = String(corpo.tipo || '');
  if (acao !== 'gerar' && acao !== 'revogar') return { ok: false, erro: 'dados_invalidos' };
  return comTrava(function () {
    concluirPacotes(usuario);
    var p = idSimples(corpo.pacoteId) ? acharPor(ABAS.PACOTES_HOMEBREW, 'id', String(corpo.pacoteId)) : null;
    if (!pacoteVivo(p) || !meu(p, usuario)) return { ok: false, erro: 'nao_encontrado' };
    var codigo = '';
    if (acao === 'gerar') {
      codigo = novoCodigoDePacote();
      p.codigoHash = hashDoCodigoDePacote(normalizarCodigoDePacote(codigo));
      p.codigoEm = new Date().toISOString();
    } else {
      p.codigoHash = ''; p.codigoEm = '';
    }
    atualizarLinha(ABAS.PACOTES_HOMEBREW, p._linha, p);
    var r = { ok: true, dados: pacoteParaCliente(p, usuario) };
    if (codigo) r.dados.codigo = codigo;
    return r;
  });
}

/* ---------------------------------------------------------------------
   IMPORTAR
   ---------------------------------------------------------------------
   { pacoteId, codigo?, rev, opId, entradas: [entradaId] }

   A revisão é a da PRÉVIA: se o dono mudou o pacote depois, a resposta é
   'pacote_mudou' (com a revisão nova) e nada é copiado — a tela pede para
   revisar o conteúdo novo. Cada entrada é independente: a que falha
   volta em `falhas` e as outras entram. Repetir o mesmo pedido (resposta
   perdida) não duplica: o recibo da entrada já aponta para a cópia. Uma
   cópia que a pessoa apagou deixa de contar, e a entrada pode vir de novo.
   --------------------------------------------------------------------- */
/* v9.34 — DEPENDÊNCIAS. As chaves Homebrew carregam o id curto da
   criação de origem (hbXX-<id8>-<hash>; o Estilo de BRUTAL, hbbe-<id12>).
   Uma entrada DEPENDE de outra quando o conteúdo dela cita a chave da
   outra (o Assassino que usa uma Ameaça, o clã que usa uma Disciplina, a
   classe que usa um poder). Na importação, as cópias ganham ids novos: as
   chaves que apontam para elas são REMAPEADAS, para a dependência
   continuar resolvida na biblioteca de quem importa. */
function idAlfanumericoDePacote(id) { return String(id || '').toLowerCase().replace(/[^a-z0-9]/g, ''); }
function regexDaChaveDePacote(fragmento) {
  return new RegExp('(hb[a-z0-9]{1,4}-(?:[a-z0-9]+-)*)' + fragmento + '(?=-|"|$)', 'g');
}
function citaOrigemDePacote(json, origemId) {
  var a = idAlfanumericoDePacote(origemId);
  if (a.length < 8) return false;
  return regexDaChaveDePacote(a.slice(0, 12)).test(json) || regexDaChaveDePacote(a.slice(0, 8)).test(json);
}
function remapearChavesDePacote(json, mapa) {
  var saida = String(json);
  mapa.forEach(function (m) {
    var velho = idAlfanumericoDePacote(m.velho), novo = idAlfanumericoDePacote(m.novo);
    if (velho.length < 8 || novo.length < 8) return;
    saida = saida.replace(regexDaChaveDePacote(velho.slice(0, 12)), '$1' + novo.slice(0, 12));
    saida = saida.replace(regexDaChaveDePacote(velho.slice(0, 8)), '$1' + novo.slice(0, 8));
    saida = saida.split('"' + m.velho + '"').join('"' + m.novo + '"');
  });
  return saida;
}
/* As entradas de que cada entrada depende (ids de entrada; a origem não sai). */
function dependenciasDasEntradas(linhas, conteudo) {
  var dep = {};
  linhas.forEach(function (e) {
    var json = String(conteudo[e._linha] || '');
    dep[String(e.id)] = linhas.filter(function (o) { return o !== e && o.origemId && String(o.origemId) !== String(e.origemId || '') && citaOrigemDePacote(json, o.origemId); }).map(function (o) { return String(o.id); });
  });
  return dep;
}

function acaoImportarPacote(corpo, usuario) {
  if (!opIdValido(corpo.opId)) return { ok: false, erro: 'dados_invalidos' };
  var pedidas = listaDeIds(corpo.entradas, LIMITE_IMPORTACAO_POR_VEZ);
  if (!pedidas || !pedidas.length) return { ok: false, erro: 'dados_invalidos' };
  if (!pacotesProntos()) return instalacaoDePacotes();

  return comTrava(function () {
    concluirPacotes(usuario);
    var alc = pacoteAlcancavel(corpo.pacoteId, usuario, corpo.codigo);
    if (!alc) return { ok: false, erro: 'nao_encontrado' };
    var p = alc.pacote;
    if (String(p.estado) !== 'pronto') return { ok: false, erro: 'nao_encontrado' };
    if (Number(corpo.rev) !== (Number(p.rev) || 0)) return { ok: false, erro: 'pacote_mudou', rev: Number(p.rev) || 0 };

    var linhas = entradasDoPacote(p.id);
    var porId = {}; linhas.forEach(function (e) { porId[String(e.id)] = e; });
    var ja = importadasPor(p.id, usuario);
    var recibosVelhos = lerLeves(ABAS.PACOTES_HOMEBREW_IMPORTACOES).filter(function (r) {
      return String(r.pacoteId) === String(p.id) && String(r.userId) === String(usuario.id) && !ja[String(r.entradaId)];
    });
    /* v9.34: os ids novos antes de copiar, para remapear as chaves que
       apontam para as entradas (as desta importação e as já importadas).
       Cada um sai desta operação e da entrada: o mesmo pedido, chegando de
       novo, cai nas mesmas cópias, e uma que a pessoa já excluiu não volta. */
    var idsNovos = {}, jaTiveram = {}, faltam = pedidas.filter(function (eid) { return porId[eid] && !ja[eid]; });
    faltam.forEach(function (eid) { idsNovos[eid] = idDaCriacaoHomebrew(usuario, 'importar|' + corpo.opId + '|' + eid); });
    var excluidas = excluidasEntre(usuario, faltam.map(function (eid) { return idsNovos[eid]; }));
    recibosVelhos.forEach(function (r) {
      var eid = String(r.entradaId);
      if (String(r.opId) === String(corpo.opId) && idsNovos[eid] && String(r.homebrewId) !== idsNovos[eid]) excluidas.push(idsNovos[eid]);
      jaTiveram[String(r.homebrewId)] = true;
    });
    faltam = faltam.filter(function (eid) {
      if (excluidas.indexOf(idsNovos[eid]) < 0) return true;
      delete idsNovos[eid];
      return false;
    });
    var conteudo = lerCelulas(ABAS.PACOTES_HOMEBREW_ENTRADAS, faltam.map(function (id) { return porId[id]; }), 'dadosJson');
    var completo = acharPor(ABAS.PACOTES_HOMEBREW, 'id', p.id);
    var saida = { copiados: [], existentes: [], falhas: [] };
    var agora = new Date().toISOString(), prontas = [];
    var mapa = linhas.filter(function (e) { return e.origemId && (idsNovos[String(e.id)] || ja[String(e.id)]); }).map(function (e) {
      return { velho: String(e.origemId), novo: idsNovos[String(e.id)] || String(ja[String(e.id)].homebrewId) };
    });

    pedidas.forEach(function (eid) {
      var e = porId[eid];
      if (!e) { saida.falhas.push({ entradaId: eid, nome: '', motivo: 'Não está mais no pacote.' }); return; }
      if (ja[eid]) {
        (ja[eid].opId === String(corpo.opId) ? saida.copiados : saida.existentes).push({ entradaId: eid, homebrewId: ja[eid].homebrewId, nome: String(e.nome) });
        return;
      }
      if (!idsNovos[eid]) { saida.falhas.push({ entradaId: eid, nome: String(e.nome), motivo: 'A cópia que este pedido fez já foi excluída da sua biblioteca. Importe de novo, se ainda a quiser.' }); return; }
      try {
        var dados = lerJson(conteudo[e._linha], null);
        if (!dados || typeof dados !== 'object') throw new Error('conteúdo ilegível');
        var tipo = TIPOS_HOMEBREW.indexOf(dados.tipo) >= 0 ? dados.tipo : String(e.tipo);
        delete dados.id;
        dados.tipo = tipo;
        dados.visibilidade = VIS_PRIVADO;
        dados.pacote = { id: String(p.id), entradaId: eid, nome: String(completo ? completo.nome : p.nome).slice(0, MAX_NOME_PACOTE), rev: Number(p.rev) || 0, importadoEm: agora };
        var json = remapearChavesDePacote(JSON.stringify(dados), mapa);
        if (json.length > MAX_CELULA) { saida.falhas.push({ entradaId: eid, nome: String(e.nome), motivo: 'Grande demais para a biblioteca.' }); return; }
        prontas.push({ eid: eid, hid: idsNovos[eid], tipo: tipo, nome: String(dados.nome || e.nome || 'Criação').trim().slice(0, 120) || 'Criação', json: json });
      } catch (erro) {
        saida.falhas.push({ entradaId: eid, nome: String(e.nome), motivo: 'Não foi possível copiar agora. Tente de novo.' });
      }
    });

    /* Primeiro o recibo, depois a imagem, por último a criação. Um recibo só
       conta enquanto a cópia existe (importadasPor), e a criação só aparece
       inteira: parada em qualquer ponto, a importação pode ser repetida, e
       nada fica em dobro nem pela metade. */
    ocuparLinhas(ABAS.PACOTES_HOMEBREW_IMPORTACOES, prontas.filter(function (x) { return !jaTiveram[x.hid]; }).map(function (x) {
      return { id: novoId(), pacoteId: String(p.id), entradaId: x.eid, userId: String(usuario.id), homebrewId: x.hid, opId: String(corpo.opId), criadoEm: agora };
    }));
    prontas.forEach(function (x) {
      try {
        /* v9.14: a imagem de qualquer tipo vai junto, com a miniatura. */
        var imgEntrada = acharPor(ABAS.PACOTES_HOMEBREW_IMAGENS, 'entradaId', x.eid);
        var imagem = imagemDe(imgEntrada, 'imagem');
        if (imagem && !(jaTiveram[x.hid] && linhaLeve(ABAS.CRIATURAS_IMAGENS, 'criaturaId', x.hid))) {
          var reg = { criaturaId: x.hid, ownerId: usuario.id, atualizadoEm: agora };
          if (temColuna(ABAS.CRIATURAS_IMAGENS, 'miniatura')) reg.miniatura = String((imgEntrada && imgEntrada.miniatura) || '');
          if (aplicarImagem(ABAS.CRIATURAS_IMAGENS, reg, 'imagem', imagem)) ocuparLinhas(ABAS.CRIATURAS_IMAGENS, [reg]);
        }
        ocuparLinhas(ABAS.HOMEBREW, [comResumo({
          id: x.hid, ownerId: usuario.id, tipo: x.tipo, nome: x.nome,
          visibilidade: VIS_PRIVADO, criadoEm: agora, atualizadoEm: agora, rev: 1, dadosJson: x.json,
        }, lerJson(x.json, {}))]);
        saida.copiados.push({ entradaId: x.eid, homebrewId: x.hid, nome: x.nome });
      } catch (erro) {
        saida.falhas.push({ entradaId: x.eid, nome: x.nome, motivo: 'Não foi possível copiar agora. Tente de novo.' });
      }
    });

    /* Recibos de cópias que a pessoa apagou, ou de uma importação que parou
       antes da cópia: saem, com a imagem que tenha ficado sem dono (a entrada
       pode vir de novo, e o recibo novo já foi gravado acima). */
    var reimportadas = {}; prontas.forEach(function (x) { reimportadas[x.eid] = x.hid; });
    var limpar = recibosVelhos.filter(function (r) { var hid = reimportadas[String(r.entradaId)]; return hid && hid !== String(r.homebrewId); });
    if (limpar.length) {
      apagarCriacoes(usuario, limpar.map(function (r) { return r.homebrewId; }));
      esvaziarLinhas(ABAS.PACOTES_HOMEBREW_IMPORTACOES, limpar.map(function (r) { return r._linha; }));
    }
    return { ok: true, rev: Number(p.rev) || 0, dados: saida };
  });
}
