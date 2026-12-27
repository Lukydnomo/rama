/* =====================================================================
   R.A.M.A. — HomebrewBiblioteca.gs
   A BIBLIOTECA DE HOMEBREW: subpastas, favoritos e ações em conjunto
   ---------------------------------------------------------------------
   Cole este arquivo no projeto do Apps Script e rode setupRama(): ele cria
   a aba HOMEBREW_FAVORITOS e as colunas `paiId` (PASTAS) e `resumo`
   (HOMEBREW). Sem o arquivo, ou antes do setupRama(), a biblioteca funciona
   como antes, com pastas de um nível: ver bibliotecaPronta() em Codigo.gs.

     biblioteca_homebrew       a biblioteca da conta, ou as criações públicas
                               de outras contas, em versão leve
                               (js/homebrew-leve.js), com a organização
     organizar_homebrew        um gesto de organização, com o pedido inteiro
     previa_excluir_homebrew   o que uma exclusão alcança, e o selo dela
     visibilidade_homebrew     publicar uma criação, ou torná-la privada

   O QUE É ORGANIZADO: três tipos de linha, todos da própria conta.
     pasta      PASTAS, id `hb-…`, com `paiId` (vazio: a raiz)
     criação    a linha do índice (PERSONAGENS_ORGANIZACAO, `sistema` =
                'homebrew'); sem linha, está na raiz, sem lugar escolhido
     favorito   HOMEBREW_FAVORITOS: a referência a uma criação pública de
                outra conta

   Nada disto toca em HOMEBREW, a não ser excluir. A conta da árvore (o que
   cabe onde, os nomes, a ordem) é a de js/homebrew-arvore.js, que o site
   usa para mostrar o gesto na hora; quem decide é esta, com as linhas de
   agora e dentro da trava.

   FAVORITO É UMA REFERÊNCIA. Só guarda o id da criação, a pasta e a data. O
   conteúdo é lido do original a cada consulta, e só se ele ainda for
   público: quem o tornou privado e quem o excluiu dão a mesma resposta, sem
   nome, sem autor e sem dizer qual dos dois foi. O autor não fica sabendo
   quem favoritou. Não conseguir ler a planilha é um erro da consulta
   inteira, nunca "indisponível".

   A OPERAÇÃO usa o motor de Codigo.gs (A OPERAÇÃO DE ORGANIZAÇÃO), com o
   estado da área 'homebrew': a de uma linha só é uma gravação; a de várias
   é anotada antes, e a próxima execução termina o que ficar no meio. Além
   de n, op, t, em, mv, tb e it, ela traz:
     fv   favoritos movidos, como em `it`
     pt   [pasta, pai antes, posição antes, pai depois, posição depois,
           nome antes, nome depois]
     cr   pastas criadas                 ex   pastas que saem
     cf   favoritos criados              xf   favoritos que saem
     xc   criações que saem              xv   vínculos sem criação que saem
     hs   as operações que um pedido atrasado não pode repetir depois

   EXCLUIR COM TUDO DENTRO pede o selo da prévia: o resumo do que a pessoa
   conferiu, com os nomes e os lugares (ver A PRÉVIA DE UMA EXCLUSÃO). Ele é
   refeito dentro da trava. Diferente, nada sai, e volta uma prévia nova: o
   que outro aparelho acrescentou, moveu, renomeou, editou ou ligou nunca vai
   junto sem que ela saiba.
   ===================================================================== */

var LIMITE_PASTAS_DA_BIBLIOTECA = 300;
var LIMITE_FAVORITOS = 1000;
var LIMITE_DO_CONJUNTO = 500;
var LIMITE_RETIRADAS = 120;
var TEMPO_DOS_RESUMOS_MS = 90000;

function rotasDaBiblioteca() {
  return {
    biblioteca_homebrew:     { fn: acaoBibliotecaHomebrew },
    organizar_homebrew:      { fn: acaoOrganizarHomebrew },
    previa_excluir_homebrew: { fn: acaoPreviaExcluirHomebrew },
    visibilidade_homebrew:   { fn: acaoVisibilidadeHomebrew },
  };
}

/* =====================================================================
   LER
   ===================================================================== */

/* Pública, e de outra conta: a única que se favorita e que um favorito
   mostra. */
function publicaDeOutro(h, usuario) {
  return !!String(h.id) && !meu(h, usuario) && visibilidadeDe(h.visibilidade) === VIS_PUBLICO;
}

function acaoBibliotecaHomebrew(corpo, usuario) {
  if (corpo.area === 'publicas') {
    var outras = lerLeves(ABAS.HOMEBREW).filter(function (h) { return publicaDeOutro(h, usuario); });
    return { ok: true, dados: { registros: registrosLeves(outras, usuario), comImagem: imagensEntre(outras) } };
  }

  anotarVistaDaOrganizacao(usuario, 'homebrew');
  preCarregarAcoes(['biblioteca_homebrew']);
  var lida = bibliotecaPronta() ? organizacaoSemMeio(usuario, 'homebrew') : null, guardadas = {}, saindo = {};
  if (lida) {
    lida.favoritos.forEach(function (f) { guardadas[String(f.homebrewId)] = true; });
    (lida.excluidas || []).forEach(function (id) { saindo[id] = true; });
  }
  var minhas = [], favoritas = [];
  lerLeves(ABAS.HOMEBREW).forEach(function (h) {
    if (meu(h, usuario)) { if (!saindo[String(h.id)]) minhas.push(h); }
    else if (guardadas[String(h.id)] && publicaDeOutro(h, usuario)) favoritas.push(h);
  });
  var leves = registrosLeves(minhas.concat(favoritas), usuario);
  return {
    ok: true,
    dados: {
      registros: leves.slice(0, minhas.length),
      favoritos: leves.slice(minhas.length),
      comImagem: imagensEntre(minhas.concat(favoritas)),
      organizacao: lida ? organizacaoDaBiblioteca(lida) : Object.assign({ completa: false }, organizacaoDoHomebrew(usuario, minhas)),
    },
  };
}

/* As criações em versão leve: da coluna `resumo`, se for a desta revisão;
   senão, do conteúdo. O autor só vai no que é de outra conta. */
function registrosLeves(linhas, usuario) {
  var celulas = temColuna(ABAS.HOMEBREW, 'resumo') ? lerCelulas(ABAS.HOMEBREW, linhas, 'resumo') : {}, prontos = {}, nomes = null;
  var faltam = linhas.filter(function (h) {
    var texto = String(celulas[h._linha] || ''), carimbo = carimboDoResumo(h);
    if (texto.slice(0, carimbo.length) !== carimbo) return true;
    prontos[h._linha] = lerJson(texto.slice(carimbo.length), null);
    return !prontos[h._linha];
  });
  if (faltam.length) {
    var inteiros = lerCelulas(ABAS.HOMEBREW, faltam, 'dadosJson');
    faltam.forEach(function (h) { prontos[h._linha] = RAMAHomebrewLeve.de(lerJson(inteiros[h._linha], {})); });
  }
  return linhas.map(function (h) {
    var d = prontos[h._linha];
    d.tipo = tipoDoHomebrew(h, d);
    d.id = String(h.id);
    d.nome = String(h.nome);
    d.visibilidade = visibilidadeDe(h.visibilidade);
    d.criadoEm = h.criadoEm;
    d.atualizadoEm = h.atualizadoEm;
    d.meu = meu(h, usuario);
    d.leve = true;
    delete d.cita;
    if (!d.meu) { nomes = nomes || nomesDasContas(); d.autor = String(nomes[String(h.ownerId)] || ''); }
    return d;
  });
}

/* { id: a versão da imagem }, só de quem tem uma: é por ela que o site sabe
   que a miniatura que guardou já não é a de agora. */
function imagensEntre(linhas) {
  var estas = {}, saida = {};
  linhas.forEach(function (h) { estas[String(h.id)] = true; });
  var com = lerLeves(ABAS.CRIATURAS_IMAGENS).filter(function (l) { return estas[String(l.criaturaId)]; });
  var datas = lerCelulas(ABAS.CRIATURAS_IMAGENS, com, 'atualizadoEm');
  com.forEach(function (l) { saida[String(l.criaturaId)] = String(datas[l._linha] || ''); });
  return saida;
}

/* A organização como o site a recebe, em toda resposta. `vinculos` traz só
   quem está numa pasta ou tem lugar: { id: [pasta, posição] }. */
function organizacaoDaBiblioteca(lida) {
  var vinculos = {};
  lida.linhas.forEach(function (l) {
    var pasta = String(l.pastaId || ''), posicao = posicaoLida(l.posicao);
    if (pasta || posicao !== null) vinculos[String(l.personagemId)] = posicao === null ? [pasta] : [pasta, posicao];
  });
  return {
    disponivel: true, completa: true, marca: lida.marca, pendente: lida.pendente, incerta: lida.incerta, aviso: lida.aviso,
    pastas: lida.pastas.map(function (p) {
      return { id: String(p.id), nome: String(p.nome || ''), paiId: String(p.paiId || ''), posicao: posicaoLida(p.posicao), criadoEm: p.criadoEm || '' };
    }),
    vinculos: vinculos,
    favoritos: lida.favoritos.map(function (f) {
      return { id: String(f.homebrewId), pastaId: String(f.pastaId || ''), posicao: posicaoLida(f.posicao), desde: f.criadoEm || '' };
    }),
    limites: { niveis: RAMAArvoreHomebrew.NIVEIS, pastas: LIMITE_PASTAS_DA_BIBLIOTECA, favoritos: LIMITE_FAVORITOS, conjunto: LIMITE_DO_CONJUNTO },
  };
}
function lidaNaTrava(usuario, reg) {
  var partes = partesDaArea(usuario, 'homebrew');
  return { pastas: partes[0], linhas: partes[1], favoritos: partes[2], marca: marcaDaConta(reg, Array.prototype.concat.apply([], partes), []), aviso: reg.d || undefined };
}

/* A árvore da conta, como js/homebrew-arvore.js a lê. Um favorito cujo
   original não está público não tem nome. */
function arvoreDaConta(usuario, partes) {
  var A = RAMAArvoreHomebrew, vinculos = {}, publicas = {}, itens = [];
  partes[1].forEach(function (l) { vinculos[String(l.personagemId)] = l; });
  lerLeves(ABAS.HOMEBREW).forEach(function (h) {
    var id = String(h.id);
    if (publicaDeOutro(h, usuario)) publicas[id] = String(h.nome);
    if (!meu(h, usuario)) return;
    var l = vinculos[id] || {};
    itens.push({ chave: A.daCriacao(id), nome: String(h.nome), pastaId: l.pastaId, posicao: l.posicao });
  });
  partes[2].forEach(function (f) { itens.push({ chave: A.doFavorito(f.homebrewId), nome: publicas[String(f.homebrewId)] || '', pastaId: f.pastaId, posicao: f.posicao }); });
  return { pastas: partes[0].map(function (p) { return { id: p.id, nome: p.nome, paiId: p.paiId, posicao: p.posicao }; }), itens: itens };
}

function itensDaBiblioteca(partes) {
  var A = RAMAArvoreHomebrew;
  return partes[0].map(function (p) { return { chave: A.daPasta(p.id), linha: p }; })
    .concat(partes[1].map(function (l) { return { chave: A.daCriacao(l.personagemId), linha: l }; }))
    .concat(partes[2].map(function (f) { return { chave: A.doFavorito(f.homebrewId), linha: f }; }));
}

/* =====================================================================
   DECIDIR
   ===================================================================== */

/* O pedido, conferido campo a campo; null quando não serve. */
function pedidoDaBiblioteca(o) {
  var bom = true, p;
  function ruim(padrao) { bom = false; return padrao; }
  function vazio(v) { return v === null || v === undefined || v === ''; }
  function chave(v) { return typeof v === 'string' && /^[pcf]:[A-Za-z0-9_-]{8,80}$/.test(v) ? v : ruim(''); }
  function talvez(v) { return vazio(v) ? '' : chave(v); }
  function pasta(v) { return idValido(v) && areaDaPasta(v) === 'homebrew' ? v : ruim(''); }
  function lugar(v) { return vazio(v) ? '' : pasta(v); }
  function chaves(v) { return Array.isArray(v) && v.length ? v.slice(0, LIMITE_DO_CONJUNTO + 1).map(chave) : ruim([]); }
  function favoritos(v) { var l = chaves(v); return l.every(RAMAArvoreHomebrew.ehFavorito) ? l : ruim([]); }
  function nome(v) { return nomeDePasta(v) || ruim(''); }
  function nomes(v) {
    var s = {};
    if (v && typeof v === 'object') Object.keys(v).slice(0, LIMITE_PASTAS_DA_BIBLIOTECA).forEach(function (id) { s[pasta(id)] = nome(v[id]); });
    return s;
  }

  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  p = { tipo: String(o.tipo || '') };
  if (p.tipo === 'mover') {
    p.itens = chaves(o.itens); p.para = lugar(o.para); p.antes = talvez(o.antes); p.depois = talvez(o.depois); p.nomes = nomes(o.nomes);
    if (['inicio', 'fim', 'entre'].indexOf(o.lugar) >= 0) p.lugar = o.lugar;
  } else if (p.tipo === 'criar_pasta') {
    p.pasta = { id: pasta(o.pasta && o.pasta.id), nome: nome(o.pasta && o.pasta.nome) }; p.para = lugar(o.para);
    if (p.pasta.id.length < 20) bom = false;
  } else if (p.tipo === 'renomear_pasta') {
    p.pastaId = pasta(o.pastaId); p.nome = nome(o.nome); p.visto = typeof o.visto === 'string' ? o.visto : null;
  } else if (p.tipo === 'excluir_pasta') {
    p.pastaId = pasta(o.pastaId); p.nomes = nomes(o.nomes); p.visto = typeof o.visto === 'string' ? o.visto : null;
  } else if (p.tipo === 'favoritar') {
    p.itens = favoritos(o.itens); p.para = lugar(o.para);
  } else if (p.tipo === 'desfavoritar') {
    p.itens = favoritos(o.itens); p.desde = o.desde && typeof o.desde === 'object' ? o.desde : {};
  } else if (p.tipo === 'excluir') {
    p.itens = chaves(o.itens); p.selo = String(o.selo || '');
  } else if (p.tipo !== 'conferir') bom = false;
  return bom ? p : null;
}

function acaoOrganizarHomebrew(corpo, usuario) {
  var pedido = pedidoDaBiblioteca(corpo.pedido), operacao = idDeOperacao(corpo.operacaoId), viu = viuDoPedido(corpo.viu);
  if (!pedido || (!operacao && pedido.tipo !== 'conferir')) return { ok: false, erro: 'dados_invalidos' };
  if (pedido.itens && pedido.itens.length > LIMITE_DO_CONJUNTO) return { ok: false, erro: 'muitos_itens', dados: { limite: LIMITE_DO_CONJUNTO } };
  if (!bibliotecaPronta()) return { ok: false, erro: 'instalacao_incompleta' };

  return comTrava(function () {
    var reg = concluirPendencia(usuario, 'homebrew'), d = { ok: true };
    /* "Já vi o aviso": o que estava por terminar terminou aqui em cima. */
    if (pedido.tipo === 'conferir') { if (reg.d) { reg.d = null; gravarEstadoDaConta(usuario, reg); } }
    else d = decidirNaBiblioteca(usuario, reg, pedido, operacao, viu);
    return { ok: d.ok, erro: d.erro, dados: Object.assign({ organizacao: organizacaoDaBiblioteca(lidaNaTrava(usuario, reg)) }, d.dados) };
  });
}

/* Este pedido já foi feito? A resposta está na linha de um dos itens ou,
   se elas saíram, entre as `antigas` da conta. */
function jaFeitaNaBiblioteca(reg, linhas, h) {
  return reg.antigas.some(function (x) { return x.split('.')[0] === h; }) ||
    linhas.some(function (l) { return operacoesDoItem(l).some(function (x) { return x.op === h; }); });
}
/* Dar nome a uma pasta não é movê-la: a operação fica marcada de outro jeito
   (ver mexidosEntre). Criar faz as duas coisas, e mover também, quando a
   pasta precisa de outro nome para caber no destino. */
function marcaDeNome(operacao) { return 'r' + resumoDaOperacao(operacao).slice(1); }
function marcaDaOperacao(operacao, tipo) { return tipo === 'renomear_pasta' ? marcaDeNome(operacao) : resumoDaOperacao(operacao); }

/* Outra tela deu nome a esta pasta depois do que a pessoa via? Decide a
   última operação que a nomeou, não o texto: quem saiu de “Relíquias” e
   voltou a “Relíquias” mudou de nome, e um pedido antigo não vale mais. Sem
   saber o que a pessoa via, conta desde que a pasta nasceu. */
function nomeTrocado(viu, pasta, marca) {
  var todas = operacoesDoItem(pasta), nome = todas.filter(deuNome)[0], numeros = numerosDas(todas);
  var vista = viu && viu.marca !== null && viu.marca <= marca ? viu.marca : 0;
  /* Uma linha de quando nascer ainda não marcava o nome: se ela já esqueceu
     operações, pode ter esquecido uma troca. */
  if (!nome) return numeros.length >= OPERACOES_POR_ITEM && numeros[OPERACOES_POR_ITEM - 1] > vista;
  if (nome.n <= vista || nome.op === marcaDeNome(String(pasta.operacao || ''))) return false;
  return !viu || viu.minhas.map(marcaDeNome).indexOf(nome.op) < 0;
}

/* Decide um pedido contra as linhas de AGORA e grava o que mudou. Só DENTRO
   da trava, com o estado que concluirPendencia() devolveu. `d.r` é o
   resultado da conta. */
function decidirNaBiblioteca(usuario, reg, pedido, operacao, viu) {
  var A = RAMAArvoreHomebrew, partes = partesDaArea(usuario, 'homebrew'), itens = itensDaBiblioteca(partes), linhas = {}, dados = {};
  function recusar(erro, extra) { return { ok: false, erro: erro, dados: extra }; }
  itens.forEach(function (x) { linhas[x.chave] = x.linha; });
  var participantes = pedido.tipo === 'mover' || pedido.tipo === 'favoritar' ? pedido.itens : pedido.pastaId ? [A.daPasta(pedido.pastaId)] : [];
  participantes = participantes.filter(function (k) { return !!linhas[k]; });

  /* A repetição de um pedido que já foi feito. */
  if (operacao) {
    var nascida = pedido.tipo === 'criar_pasta' ? partes[0].filter(function (p) { return String(p.id) === pedido.pasta.id || String(p.operacao || '') === operacao; })[0] : null;
    if (nascida) return { ok: true, dados: { repetida: true, pastaId: String(nascida.id) }, pasta: nascida };
    if (jaFeitaNaBiblioteca(reg, participantes.map(function (k) { return linhas[k]; }), marcaDaOperacao(operacao, pedido.tipo))) return { ok: true, dados: { repetida: true } };
  }

  if (pedido.tipo === 'favoritar') {
    var publicas = {};
    lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (publicaDeOutro(h, usuario)) publicas[A.doFavorito(h.id)] = String(h.nome); });
    dados.jaEram = participantes;
    dados.indisponiveis = pedido.itens.filter(function (k) { return !linhas[k] && publicas[k] === undefined; });
    pedido.itens = pedido.itens.filter(function (k) { return !linhas[k] && publicas[k] !== undefined; }).map(function (k) { return { chave: k, nome: publicas[k] }; });
    if (!pedido.itens.length) return participantes.length ? { ok: true, dados: dados } : recusar('nao_encontrado', dados);
    if (partes[2].length + pedido.itens.length > LIMITE_FAVORITOS) return recusar('limite_favoritos', { limite: LIMITE_FAVORITOS });
  }
  if (pedido.tipo === 'criar_pasta') {
    if (partes[0].length >= LIMITE_PASTAS_DA_BIBLIOTECA) return recusar('limite_pastas', { limite: LIMITE_PASTAS_DA_BIBLIOTECA });
    if (lerLeves(ABAS.PASTAS).some(function (p) { return String(p.id) === pedido.pasta.id; })) return recusar('dados_invalidos');
  }
  /* O que nasce agora pode ter nascido e saído antes, por um pedido igual a
     este que já não se sabe se foi feito. */
  if ((pedido.tipo === 'criar_pasta' || pedido.tipo === 'favoritar') && viu && viu.marca !== null && viu.marca < retiradasAte(reg)) return recusar('organizacao_mudou', { itens: [], antigo: true });

  var marca = marcaDaConta(reg, itens.map(function (x) { return x.linha; }), []);
  function trocado(id) { var l = linhas[A.daPasta(id)]; return !!l && nomeTrocado(viu, l, marca); }
  if (pedido.pastaId && linhas[participantes[0]]) {
    var atual = String(linhas[participantes[0]].nome || ''), renomear = pedido.tipo === 'renomear_pasta';
    if (renomear && atual === pedido.nome) return { ok: true, dados: {} };
    if ((pedido.visto !== null && pedido.visto !== atual) || (renomear && trocado(pedido.pastaId))) return recusar('nome_mudou', { nome: atual });
  }
  /* O nome novo escolhido para uma pasta caber no destino era para o nome que
     ela tinha. Trocado depois, em outra tela, vale o de agora; se ele também
     se repetir lá, a pergunta volta. */
  if (pedido.nomes && viu) Object.keys(pedido.nomes).forEach(function (id) { if (trocado(id)) delete pedido.nomes[id]; });
  if (pedido.tipo === 'desfavoritar') {
    /* Saiu e foi favoritada de novo: é outra referência. */
    var outras = pedido.itens.filter(function (k) { return linhas[k] && pedido.desde[k] !== undefined && instanteDe(pedido.desde[k]) !== instanteDe(linhas[k].criadoEm); });
    if (outras.length) return recusar('organizacao_mudou', { itens: outras });
  }

  var estado = arvoreDaConta(usuario, partes);
  if (pedido.tipo === 'excluir') {
    var agora = previaDaExclusao(usuario, partes, estado, pedido.itens);
    if (!agora.escolhidos.length) return { ok: true, dados: {} };
    if (agora.limite) return recusar('muitos_itens', { limite: agora.limite });
    if (pedido.selo !== agora.selo) return recusar('previa_mudou', { previa: agora });
  }

  var desde = mexidosEntre(reg, viu, itens, participantes);
  pedido.mexidos = desde.mexidos;
  var r = A.aplicar(estado, pedido);
  /* Excluir o que já não existe é um pedido cumprido. */
  if (!r.ok && pedido.tipo === 'excluir_pasta' && r.erro === 'pasta_nao_encontrada') return { ok: true, dados: { liberados: 0 } };
  if (!r.ok) return recusar(r.erro, { itens: r.itens, conflitos: r.conflitos, limite: r.limite, antigo: (r.erro === 'organizacao_mudou' && desde.antigo) || undefined });
  if (r.mudou) executarNaBiblioteca(usuario, reg, partes, r, pedido.tipo, operacao);
  if (r.faltaram && r.faltaram.length) dados.faltaram = r.faltaram;
  if (r.criadas.length) dados.pastaId = r.criadas[0].id;
  if (r.liberados !== undefined) dados.liberados = r.liberados;
  return { ok: true, dados: dados, r: r };
}

/* =====================================================================
   GRAVAR
   ===================================================================== */

/* O resultado da conta vira a operação, com o antes e o depois de cada
   linha. */
function operacaoDaBiblioteca(usuario, reg, partes, r, tipo, operacao) {
  var A = RAMAArvoreHomebrew, tb = [''], linhas = {}, sai = {}, agora = new Date().toISOString();
  function naTabela(pasta) { var i = tb.indexOf(pasta); return i >= 0 ? i : tb.push(pasta) - 1; }
  itensDaBiblioteca(partes).forEach(function (x) { linhas[x.chave] = x.linha; });
  var p = { n: marcaDaConta(reg, Array.prototype.concat.apply([], partes), []) + 1, op: operacao || '', t: tipo, em: agora, mv: r.movidos, tb: tb, it: [], fv: [], pt: [], cr: [], cf: [], ex: r.excluidas, xf: [], xc: [], xv: [], hs: [] };

  Object.keys(r.itens).forEach(function (k) {
    var l = linhas[k], novo = r.itens[k];
    var x = [A.idDa(k), l ? naTabela(String(l.pastaId || '')) : 0, l ? posicaoLida(l.posicao) : null, naTabela(novo.pastaId), novo.posicao];
    if (!l) x.push(1);
    (A.ehFavorito(k) ? p.fv : p.it).push(x);
  });
  Object.keys(r.pastas).forEach(function (id) {
    var l = linhas[A.daPasta(id)], novo = r.pastas[id], nome = String(l.nome || ''), x = [id, naTabela(String(l.paiId || '')), posicaoLida(l.posicao), naTabela(novo.paiId), novo.posicao];
    p.pt.push(nome === novo.nome ? x : x.concat([nome, novo.nome]));
  });
  p.cr = r.criadas.map(function (c) { return { id: c.id, nome: c.nome, pai: naTabela(c.paiId), posicao: c.posicao }; });
  p.cf = r.novos.map(function (f) { return { id: A.idDa(f.chave), pasta: naTabela(f.pastaId), posicao: f.posicao }; });
  r.removidos.forEach(function (k) { (A.ehFavorito(k) ? p.xf : p.xc).push(A.idDa(k)); });

  /* Um vínculo cuja criação não existe (a gravação dela parou no meio, ou a
     linha foi apagada à mão) não segura a pasta nem fica apontando para ela. */
  if (p.ex.length) {
    var existem = {};
    p.ex.forEach(function (id) { sai[id] = true; });
    lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (meu(h, usuario)) existem[String(h.id)] = true; });
    partes[1].forEach(function (l) { if (sai[String(l.pastaId || '')] && !existem[String(l.personagemId)]) p.xv.push(String(l.personagemId)); });
  }
  if (p.ex.length + p.xf.length + p.xc.length) {
    p.hs = [marcaDaOperacao(p.op, tipo)];
    p.ex.forEach(function (id) { var o = String(linhas[A.daPasta(id)].operacao || ''); if (o) p.hs.push(resumoDaOperacao(o)); });
    p.xf.forEach(function (id) { operacoesDoItem(linhas[A.doFavorito(id)]).forEach(function (o) { p.hs.push(o.op); }); });
    p.hs = p.hs.filter(function (h) { return h.charAt(0) === 'o'; }).slice(0, LIMITE_RETIRADAS + 1);
  }
  return p;
}

function executarNaBiblioteca(usuario, reg, partes, r, tipo, operacao) {
  var p = operacaoDaBiblioteca(usuario, reg, partes, r, tipo, operacao);
  if (p.ex.length + p.xf.length + p.xc.length || p.it.length + p.fv.length + p.pt.length + p.cr.length + p.cf.length !== 1) { cumprirOperacao(usuario, reg, p); return; }
  /* Uma linha só, e numa gravação só: já é inteira ou nenhuma. */
  try { aplicarNaBiblioteca(usuario, p); }
  catch (erro) {
    console.warn('R.A.M.A.: organização da biblioteca não gravada (' + erro + '); de novo.');
    esquecerVarreduras();
    aplicarNaBiblioteca(usuario, p);
  }
}

/* A operação, contra as linhas de agora: o que falta. Não grava. */
function planoDaBiblioteca(p, partes) {
  var A = RAMAArvoreHomebrew, linhas = {}, fim = {}, sai = {}, ficam = {};
  var plano = { pastas: [], vinculos: [], favoritos: [], novasPastas: [], novosVinculos: [], novosFavoritos: [], tirarPastas: [], tirarVinculos: [], tirarFavoritos: [], presos: [] };
  itensDaBiblioteca(partes).forEach(function (x) { linhas[x.chave] = x.linha; fim[x.chave] = String((A.ehPasta(x.chave) ? x.linha.paiId : x.linha.pastaId) || ''); });
  p.ex.forEach(function (id) { sai[A.daPasta(id)] = true; });
  p.xf.forEach(function (id) { sai[A.doFavorito(id)] = true; });
  p.xc.concat(p.xv).forEach(function (id) { sai[A.daCriacao(id)] = true; });

  /* null: a linha já não existe; false: foi mexida por fora, e fica como
     está. */
  function conferir(chave, x) {
    var l = linhas[chave], de = p.tb[x[1]], para = p.tb[x[3]];
    if (!l) return null;
    var onde = fim[chave], posicao = posicaoLida(l.posicao);
    if ((onde !== de && onde !== para) || (posicao !== x[2] && posicao !== x[4])) { plano.presos.push(chave); return false; }
    fim[chave] = para;
    var falta = onde !== para || posicao !== x[4] || (p.mv.indexOf(chave) >= 0 && numeroOuNada(l.movimento) !== p.n);
    return { linha: l, onde: para, posicao: x[4], falta: falta };
  }
  p.it.forEach(function (x) {
    var chave = A.daCriacao(x[0]), c = conferir(chave, x);
    if (c === null && x[5]) { plano.novosVinculos.push({ id: x[0], onde: p.tb[x[3]], posicao: x[4] }); fim[chave] = p.tb[x[3]]; }
    else if (c && c.falta) plano.vinculos.push(c);
  });
  p.fv.forEach(function (x) { var c = conferir(A.doFavorito(x[0]), x); if (c && c.falta) plano.favoritos.push(c); });
  p.pt.forEach(function (x) {
    var c = conferir(A.daPasta(x[0]), x);
    if (!c) return;
    c.nomeou = x.length > 5;
    c.nome = c.nomeou && String(c.linha.nome || '') === x[5] ? x[6] : String(c.linha.nome || '');
    if (c.falta || c.nome !== String(c.linha.nome || '')) plano.pastas.push(c);
  });
  p.cr.forEach(function (c) { if (!linhas[A.daPasta(c.id)]) { plano.novasPastas.push({ id: c.id, nome: c.nome, onde: p.tb[c.pai], posicao: c.posicao }); fim[A.daPasta(c.id)] = p.tb[c.pai]; } });
  p.cf.forEach(function (f) { if (!linhas[A.doFavorito(f.id)]) { plano.novosFavoritos.push({ id: f.id, onde: p.tb[f.pasta], posicao: f.posicao }); fim[A.doFavorito(f.id)] = p.tb[f.pasta]; } });

  /* Uma pasta só sai vazia. Se sobrou nela algo que não é desta operação,
     ficam ela e as de cima. */
  Object.keys(fim).forEach(function (k) {
    if (sai[k] || !sai[A.daPasta(fim[k])]) return;
    if (plano.presos.indexOf(k) < 0) plano.presos.push(k);
    for (var acima = A.daPasta(fim[k]); sai[acima] && !ficam[acima]; acima = A.daPasta(fim[acima])) ficam[acima] = true;
  });
  p.ex.forEach(function (id) { var k = A.daPasta(id); if (linhas[k] && !ficam[k]) plano.tirarPastas.push(linhas[k]); });
  p.xf.forEach(function (id) { var l = linhas[A.doFavorito(id)]; if (l) plano.tirarFavoritos.push(l); });
  p.xc.concat(p.xv).forEach(function (id) { var l = linhas[A.daCriacao(id)]; if (l) plano.tirarVinculos.push(l); });
  return plano;
}

function idDoFavorito(usuario, homebrewId) { return 'fv-' + sha256Hex('favorito|' + usuario.id + '|' + homebrewId).slice(0, 32); }

/* Os passos 2 e 3 do motor, para esta área. Refazer é seguro: cada linha só
   é tocada se está no antes (ou já no depois), e quem já saiu não é
   encontrado. */
function aplicarNaBiblioteca(usuario, p) {
  var A = RAMAArvoreHomebrew, plano = planoDaBiblioteca(p, partesDaArea(usuario, 'homebrew')), h = marcaDaOperacao(p.op, p.t), deNome = marcaDeNome(p.op);
  function vazio(v) { return v === null || v === undefined ? '' : v; }
  function carimbar(registro, chave, antes, nomeou) {
    var marcas = (p.mv.indexOf(chave) >= 0 ? [h] : []).concat(nomeou && h !== deNome ? [deNome] : []);
    return marcas.length ? carimbarItem(registro, antes, marcas, p.n) : registro;
  }
  function numeros(l) { return l.map(function (x) { return x._linha; }); }
  /* Uma linha só vai inteira, numa gravação: é o que dispensa a anotação. */
  function gravar(definicao, registros, colunas) {
    if (registros.length === 1) gravarRegistros(definicao, registros[0]._linha, registros);
    else gravarCampos(definicao, registros, colunas);
  }
  function mudar(definicao, lista, chaveDe, colunas) {
    gravar(definicao, lista.map(function (x) {
      if (String(x.linha.pastaId || '') !== x.onde) x.linha.atualizadoEm = p.em;
      x.linha.pastaId = x.onde;
      x.linha.posicao = vazio(x.posicao);
      return carimbar(x.linha, chaveDe(x.linha), x.linha);
    }), colunas);
  }
  var doItem = ['pastaId', 'atualizadoEm', 'posicao', 'movimento', 'movidoPor'];

  if (p.xc.length) { lembrarExcluidas(usuario, p.xc); apagarCriacoes(usuario, p.xc); }

  ocuparLinhas(ABAS.PERSONAGENS_ORGANIZACAO, plano.novosVinculos.map(function (x) {
    return carimbar({ personagemId: x.id, ownerId: usuario.id, sistema: SISTEMA_VINCULO_HOMEBREW, pastaId: x.onde, atualizadoEm: p.em, posicao: vazio(x.posicao) }, A.daCriacao(x.id), null);
  }));
  mudar(ABAS.PERSONAGENS_ORGANIZACAO, plano.vinculos, function (l) { return A.daCriacao(l.personagemId); }, doItem);
  esvaziarLinhas(ABAS.PERSONAGENS_ORGANIZACAO, numeros(plano.tirarVinculos));

  ocuparLinhas(ABAS.HOMEBREW_FAVORITOS, plano.novosFavoritos.map(function (x) {
    return carimbar({ id: idDoFavorito(usuario, x.id), ownerId: usuario.id, homebrewId: x.id, pastaId: x.onde, criadoEm: p.em, atualizadoEm: p.em, posicao: vazio(x.posicao) }, A.doFavorito(x.id), null);
  }));
  mudar(ABAS.HOMEBREW_FAVORITOS, plano.favoritos, function (l) { return A.doFavorito(l.homebrewId); }, doItem);
  esvaziarLinhas(ABAS.HOMEBREW_FAVORITOS, numeros(plano.tirarFavoritos));

  ocuparLinhas(ABAS.PASTAS, plano.novasPastas.map(function (x) {
    return carimbar({ id: x.id, ownerId: usuario.id, nome: x.nome, operacao: p.op, criadoEm: p.em, atualizadoEm: p.em, posicao: vazio(x.posicao), paiId: x.onde }, A.daPasta(x.id), null, true);
  }));
  gravar(ABAS.PASTAS, plano.pastas.map(function (x) {
    x.linha.paiId = x.onde;
    x.linha.posicao = vazio(x.posicao);
    x.linha.nome = x.nome;
    if (x.nomeou) x.linha.atualizadoEm = p.em;
    return carimbar(x.linha, A.daPasta(x.linha.id), x.linha, x.nomeou);
  }), ['nome', 'atualizadoEm', 'posicao', 'movimento', 'movidoPor', 'paiId']);
  esvaziarLinhas(ABAS.PASTAS, numeros(plano.tirarPastas));
  return plano.presos;
}

/* O resultado da operação anotada, na memória: o que a biblioteca mostra
   enquanto ela não termina de ser gravada. */
function partesComPendencia(p, partes) {
  var plano = planoDaBiblioteca(p, partes);
  function sem(lista, saem) { return lista.filter(function (l) { return saem.indexOf(l) < 0; }); }
  plano.vinculos.concat(plano.favoritos).forEach(function (x) { x.linha.pastaId = x.onde; x.linha.posicao = x.posicao; });
  plano.pastas.forEach(function (x) { x.linha.paiId = x.onde; x.linha.posicao = x.posicao; x.linha.nome = x.nome; });
  return [
    sem(partes[0], plano.tirarPastas).concat(plano.novasPastas.map(function (x) { return { id: x.id, nome: x.nome, paiId: x.onde, posicao: x.posicao, criadoEm: p.em, movimento: p.n }; })),
    sem(partes[1], plano.tirarVinculos).concat(plano.novosVinculos.map(function (x) { return { personagemId: x.id, pastaId: x.onde, posicao: x.posicao, movimento: p.n }; })),
    sem(partes[2], plano.tirarFavoritos).concat(plano.novosFavoritos.map(function (x) { return { homebrewId: x.id, pastaId: x.onde, posicao: x.posicao, criadoEm: p.em, movimento: p.n }; })),
  ];
}

/* As operações cujas linhas saíram da planilha, como "resumo.número": um
   pedido atrasado de criar a pasta não a traz de volta. Cabem
   LIMITE_RETIRADAS; das mais velhas fica só até onde iam ("x.número"). */
function retiradasAte(reg) {
  var x = reg.antigas.filter(function (a) { return a.slice(0, 2) === 'x.'; })[0];
  return x ? parseInt(x.slice(2), 36) || 0 : 0;
}
function lembrarRetiradas(reg, p) {
  if (!p.hs || !p.hs.length) return;
  var n = p.n.toString(36), novas = p.hs.map(function (h) { return h + '.' + n; }), ate = retiradasAte(reg);
  var todas = novas.concat(reg.antigas.filter(function (a) { return a.slice(0, 2) !== 'x.' && novas.indexOf(a) < 0; }));
  todas.slice(LIMITE_RETIRADAS).forEach(function (a) { ate = Math.max(ate, parseInt(a.split('.')[1], 36) || 0); });
  reg.antigas = todas.slice(0, LIMITE_RETIRADAS).concat(ate ? ['x.' + ate.toString(36)] : []);
}

/* =====================================================================
   A PRÉVIA DE UMA EXCLUSÃO
   ---------------------------------------------------------------------
   Tudo o que sairia e o que isso muda, como está AGORA na planilha: a janela
   não completa nada com o que o aparelho tem guardado.
     escolhidos   o que a pessoa marcou e onde está, da raiz para dentro:
                  [{ chave, caminho: [{ id, nome }] }]
     itens        { chave: { nome, pasta, publica, versao, desde } } de cada
                  coisa que sai. `versao` muda quando a criação é editada,
                  publicada, tornada privada ou troca de imagem; `desde` é
                  quando o favorito foi guardado
     ausentes     quantos dos marcados já não existem
     pastas, criacoes, publicas, favoritos   só os ids
     pacotes      os da conta com cópia de alguma destas criações
     usadas       as criações que ficam e usam alguma das que saem
     selo         o resumo de tudo isso, e de nada mais

   Não entra no selo o que não muda a decisão: a posição, a edição de uma
   criação que fica (se a ligação é a mesma), a versão do pacote e o que
   outra conta faz com o original de um favorito.
   ===================================================================== */

function acaoPreviaExcluirHomebrew(corpo, usuario) {
  var pedido = pedidoDaBiblioteca({ tipo: 'excluir', itens: corpo.itens });
  if (!pedido) return { ok: false, erro: 'dados_invalidos' };
  if (pedido.itens.length > LIMITE_DO_CONJUNTO) return { ok: false, erro: 'muitos_itens', dados: { limite: LIMITE_DO_CONJUNTO } };
  if (!bibliotecaPronta()) return { ok: false, erro: 'instalacao_incompleta' };
  var lida = organizacaoSemMeio(usuario, 'homebrew');
  /* Sem ter como conferir a organização, não se diz o que sairia. */
  if (lida.incerta || lida.pendente) return { ok: false, erro: 'organizacao_indisponivel' };
  var partes = [lida.pastas, lida.linhas, lida.favoritos];
  return { ok: true, dados: previaDaExclusao(usuario, partes, arvoreDaConta(usuario, partes), pedido.itens) };
}

function previaDaExclusao(usuario, partes, estado, chaves) {
  var A = RAMAArvoreHomebrew, p = A.alvos(estado, chaves), saem = {}, dela = [], outras = [];
  p.criacoes.forEach(function (id) { saem[id] = true; });
  p.publicas = [];
  if (p.criacoes.length > LIMITE_DO_CONJUNTO) p.limite = LIMITE_DO_CONJUNTO;
  lerLeves(ABAS.HOMEBREW).forEach(function (h) { if (meu(h, usuario)) (saem[String(h.id)] ? dela : outras).push(h); });
  var imagens = datasDasImagens(usuario, saem);
  dela.forEach(function (h) {
    var id = String(h.id), x = p.itens[A.daCriacao(id)];
    x.versao = [Number(h.rev) || 0, instanteDe(h.atualizadoEm), imagens[id] || 0].join('.');
    if (visibilidadeDe(h.visibilidade) === VIS_PUBLICO) { x.publica = true; p.publicas.push(id); }
  });
  partes[2].forEach(function (f) { var x = p.itens[A.doFavorito(f.homebrewId)]; if (x) x.desde = String(f.criadoEm || ''); });
  p.pacotes = p.criacoes.length && !p.limite ? pacotesComCopia(usuario, saem) : [];
  p.usadas = p.criacoes.length && !p.limite ? criacoesQueUsam(outras, p.criacoes) : [];
  p.selo = seloDaPrevia(p);
  return p;
}

function seloDaPrevia(p) {
  function porId(l) { return l.sort(function (a, b) { return a[0] < b[0] ? -1 : 1; }); }
  return sha256Hex(JSON.stringify([
    porId(p.escolhidos.map(function (x) { return [x.chave].concat(x.caminho.map(function (y) { return [y.id, y.nome]; })); })),
    porId(Object.keys(p.itens).map(function (k) {
      var x = p.itens[k];
      return [k, RAMAArvoreHomebrew.ehFavorito(k) ? '' : x.nome, x.pasta, x.versao || '', !!x.publica, x.desde ? instanteDe(x.desde) : 0];
    })),
    porId(p.pacotes.map(function (x) { return [x.id, x.nome].concat(x.origens); })),
    porId(p.usadas.map(function (x) { return [x.id, x.nome].concat(x.usa.slice().sort()); })),
  ])).slice(0, 32);
}

/* { id: quando a imagem foi gravada }, sem ler nenhuma imagem. */
function datasDasImagens(usuario, saem) {
  var linhas = lerLeves(ABAS.CRIATURAS_IMAGENS).filter(function (l) { return saem[String(l.criaturaId)] && meu(l, usuario); });
  var datas = lerCelulas(ABAS.CRIATURAS_IMAGENS, linhas, 'atualizadoEm'), saida = {};
  linhas.forEach(function (l) { saida[String(l.criaturaId)] = instanteDe(datas[l._linha]); });
  return saida;
}

/* [{ id, nome, criacoes: quantas cópias, origens: de quais }] */
function pacotesComCopia(usuario, saem) {
  if (typeof pacotesProntos !== 'function' || !pacotesProntos()) return [];
  var meus = {}, origens = {};
  lerLeves(ABAS.PACOTES_HOMEBREW).forEach(function (p) { if (pacoteVivo(p) && meu(p, usuario)) meus[String(p.id)] = String(p.nome || ''); });
  lerLeves(ABAS.PACOTES_HOMEBREW_ENTRADAS).forEach(function (e) {
    var pacote = String(e.pacoteId), origem = String(e.origemId);
    if (meus[pacote] !== undefined && saem[origem]) (origens[pacote] = origens[pacote] || []).push(origem);
  });
  return Object.keys(origens).map(function (id) { return { id: id, nome: meus[id], criacoes: origens[id].length, origens: origens[id].sort() }; });
}

/* As que citam uma chave das que vão sair (a trilha de uma classe, a magia
   de um elemento): a mesma ligação que os Pacotes reconhecem. */
function criacoesQueUsam(linhas, alvos) {
  var celulas = temColuna(ABAS.HOMEBREW, 'resumo') ? lerCelulas(ABAS.HOMEBREW, linhas, 'resumo') : {};
  var semResumo = linhas.filter(function (h) { return String(celulas[h._linha] || '').indexOf(carimboDoResumo(h)) !== 0; });
  var inteiros = lerCelulas(ABAS.HOMEBREW, semResumo, 'dadosJson');
  return linhas.map(function (h) {
    var inteiro = inteiros[h._linha];
    var leve = inteiro === undefined ? lerJson(String(celulas[h._linha]).slice(carimboDoResumo(h).length), {}) : RAMAHomebrewLeve.de(lerJson(inteiro, {}));
    return { id: String(h.id), nome: String(h.nome), usa: RAMAHomebrewLeve.usa(leve, alvos) };
  }).filter(function (x) { return x.usa.length; });
}

/* =====================================================================
   VISIBILIDADE
   ===================================================================== */

/* Só a visibilidade, sem o conteúdo ir e voltar. `visto` (opcional) é o
   `atualizadoEm` do que a pessoa tinha na frente: se a criação mudou desde
   então, nada entra, e um "publicar" atrasado não desfaz o "tornar privada"
   que veio depois. Pedir o que já é assim é um pedido cumprido. */
function acaoVisibilidadeHomebrew(corpo, usuario) {
  if ([VIS_PUBLICO, VIS_PRIVADO].indexOf(corpo.visibilidade) < 0) return { ok: false, erro: 'dados_invalidos' };
  return comTrava(function () {
    if (bibliotecaPronta()) concluirPendencia(usuario, 'homebrew');
    var h = meuRegistro(ABAS.HOMEBREW, corpo.homebrewId, usuario);
    if (!h) return { ok: false, erro: 'nao_encontrado' };
    if (visibilidadeDe(h.visibilidade) !== corpo.visibilidade) {
      var mudou = criacaoMudou(h, corpo.visto);
      if (mudou) return mudou;
      h.visibilidade = corpo.visibilidade;
      h.atualizadoEm = agoraDepoisDe(h);
      h.rev = (Number(h.rev) || 0) + 1;
      h.gravacao = ''; // a última gravação já não é a de um editor
      atualizarLinha(ABAS.HOMEBREW, h._linha, comResumo(h, lerJson(h.dadosJson, {})));
    }
    return { ok: true, rev: Number(h.rev) || 0, dados: { id: String(h.id), visibilidade: corpo.visibilidade, atualizadoEm: String(h.atualizadoEm) } };
  });
}

/* =====================================================================
   AS AÇÕES DE ANTES, PELO MOTOR
   ---------------------------------------------------------------------
   O mesmo contrato para quem ainda está com a página antiga aberta. Ela não
   manda a organização que via, então vale o estado de agora. Dar nome e
   criar, que um pedido atrasado faria valer de novo, só valem quando dá para
   saber que ninguém decidiu outra coisa depois.
   ===================================================================== */

/* Quem não diz o que via: conta como se não tivesse visto nada. */
var NADA_VISTO = { marca: 0, minhas: [] };

function criarPastaNaBiblioteca(nome, operacao, usuario) {
  return comTrava(function () {
    var d = decidirNaBiblioteca(usuario, concluirPendencia(usuario, 'homebrew'), { tipo: 'criar_pasta', pasta: { id: PREFIXO_PASTA_HOMEBREW + novoId(), nome: nome }, para: '' }, operacao, NADA_VISTO);
    if (!d.ok) return { ok: false, erro: d.erro };
    if (d.pasta) return { ok: true, dados: pastaPublica(d.pasta), repetida: true };
    var pasta = d.dados.pastaId ? minhaPasta(d.dados.pastaId, usuario, 'homebrew') : null;
    /* A repetição de uma pasta que já foi excluída: ela não volta. */
    return pasta ? { ok: true, dados: pastaPublica(pasta) } : { ok: false, erro: 'pasta_nao_encontrada' };
  });
}

function renomearPastaNaBiblioteca(pastaId, nome, usuario, visto) {
  return comTrava(function () {
    var reg = concluirPendencia(usuario, 'homebrew'), pasta = minhaPasta(pastaId, usuario, 'homebrew');
    if (!pasta) return { ok: false, erro: 'nao_encontrado' };
    if (String(pasta.nome) === nome) return { ok: true, dados: pastaPublica(pasta) };
    var mudou = pastaMudouDeNome(pasta, visto);
    if (mudou) return mudou;
    /* Conferido aqui em cima: a pessoa via o nome de agora. */
    var d = decidirNaBiblioteca(usuario, reg, { tipo: 'renomear_pasta', pastaId: pastaId, nome: nome, visto: null }, novoId(), { marca: marcaDaConta(reg, Array.prototype.concat.apply([], partesDaArea(usuario, 'homebrew')), []), minhas: [] });
    return d.ok ? { ok: true, dados: pastaPublica(minhaPasta(pastaId, usuario, 'homebrew')) } : { ok: false, erro: d.erro };
  });
}

function excluirPastaDaBiblioteca(pastaId, usuario, visto) {
  return comTrava(function () {
    var reg = concluirPendencia(usuario, 'homebrew'), nomes = {}, pedido = { tipo: 'excluir_pasta', pastaId: pastaId, nomes: nomes, visto: null }, d, pasta = minhaPasta(pastaId, usuario, 'homebrew');
    if (!pasta) return { ok: false, erro: 'nao_encontrado' };
    var mudou = visto ? pastaMudouDeNome(pasta, visto) : null;
    if (mudou) return mudou;
    d = decidirNaBiblioteca(usuario, reg, pedido, novoId(), null);
    if (d.erro === 'nomes_em_conflito') {
      d.dados.conflitos.forEach(function (c) { nomes[c.id] = c.sugestao; });
      d = decidirNaBiblioteca(usuario, reg, pedido, novoId(), null);
    }
    return d.ok ? { ok: true, dados: { pastaId: String(pastaId), liberados: d.dados.liberados } } : { ok: false, erro: d.erro };
  });
}

function moverNaBiblioteca(homebrewId, destino, usuario) {
  return comTrava(function () {
    var reg = concluirPendencia(usuario, 'homebrew');
    if (!meu(linhaLeve(ABAS.HOMEBREW, 'id', homebrewId), usuario)) return { ok: false, erro: 'nao_encontrado' };
    var d = decidirNaBiblioteca(usuario, reg, { tipo: 'mover', itens: [RAMAArvoreHomebrew.daCriacao(homebrewId)], para: destino }, '', null);
    return d.ok ? { ok: true, dados: { homebrewId: String(homebrewId), pastaId: destino || null } } : { ok: false, erro: d.erro };
  });
}

function excluirUmaDaBiblioteca(homebrewId, usuario, visto) {
  return comTrava(function () {
    var reg = concluirPendencia(usuario, 'homebrew'), chave = RAMAArvoreHomebrew.daCriacao(homebrewId), h = linhaLeve(ABAS.HOMEBREW, 'id', homebrewId);
    if (!meu(h, usuario)) return { ok: false, erro: 'nao_encontrado' };
    var mudou = criacaoMudou(h, visto);
    if (mudou) return mudou;
    var partes = partesDaArea(usuario, 'homebrew');
    executarNaBiblioteca(usuario, reg, partes, RAMAArvoreHomebrew.aplicar(arvoreDaConta(usuario, partes), { tipo: 'excluir', itens: [chave] }), 'excluir', '');
    return { ok: true };
  });
}

/* =====================================================================
   setupRama()
   ===================================================================== */

/* A versão leve das criações que ainda não a têm, por partes e por um tempo
   limitado. O que faltar, a lista lê do conteúdo, como antes. */
function prepararBiblioteca() {
  if (!temColuna(ABAS.HOMEBREW, 'resumo')) return 'Homebrew: a coluna resumo não está na planilha';
  var comecou = Date.now(), feitas = 0, linhas = lerLeves(ABAS.HOMEBREW).filter(function (h) { return !!String(h.id) && !h._ordemDeclarada; });
  function semResumo(lista) {
    var celulas = lerCelulas(ABAS.HOMEBREW, lista, 'resumo');
    return lista.filter(function (h) { return String(celulas[h._linha] || '').indexOf(carimboDoResumo(h)) !== 0; });
  }
  var ids = semResumo(linhas).map(function (h) { return String(h.id); }), total = ids.length;
  while (ids.length && Date.now() - comecou < TEMPO_DOS_RESUMOS_MS) {
    var estas = {}, r;
    ids.splice(0, 100).forEach(function (id) { estas[id] = true; });
    r = comTrava(function () {
      var parte = lerLeves(ABAS.HOMEBREW).filter(function (h) { return estas[String(h.id)]; }), conteudo = lerCelulas(ABAS.HOMEBREW, parte, 'dadosJson');
      gravarCampos(ABAS.HOMEBREW, parte.map(function (h) { return comResumo(h, lerJson(conteudo[h._linha], {})); }), ['resumo']);
      return { ok: true, feitas: parte.length };
    });
    if (!r.ok) break;
    feitas += r.feitas;
  }
  return total ? 'Homebrew: ' + feitas + ' de ' + total + ' criações com a versão leve preparada' + (feitas < total ? ' — rode setupRama() de novo para as outras; até lá elas só abrem mais devagar' : '') : 'Homebrew: versão leve em dia';
}

/* =====================================================================
   Os módulos que o site também usa, copiados por
   testes/copiar-modulo-gs.js. Edite em js/, nunca aqui.
   ===================================================================== */

/* >>> js/homebrew-arvore.js */
/* =====================================================================
   R.A.M.A. — a árvore da biblioteca de Homebrew
   ---------------------------------------------------------------------
   A CONTA, sem tela e sem planilha, da organização pessoal: pastas dentro
   de pastas, criações próprias, favoritos e a ordem de cada diretório. O
   site usa para mostrar o resultado de um gesto na hora; o servidor
   (backend/HomebrewBiblioteca.gs, a cópia entre os marcadores) usa a MESMA
   conta para decidir e gravar. Personagens não passa por aqui: a conta de
   lá é js/ordem-manual.js, de onde vêm só as duas funções de numeração.

     estado   { pastas: [{ id, nome, paiId, posicao }],
                itens:  [{ chave, pastaId, posicao, nome }] }
     chave    "p:<id>" pasta · "c:<id>" criação própria
              "f:<id da criação original>" favorito
     paiId e pastaId vazios: a raiz da biblioteca. Um pai que não existe, ou
     em círculo (planilha mexida à mão), vale como raiz: nada some.

   A ORDEM DE UM DIRETÓRIO
     Quem tem número (`posicao`) vem primeiro, na ordem dos números; o resto
     vem depois, pela ordem natural: pastas por nome, conteúdos por nome,
     favorito indisponível no fim. Um diretório que ninguém arrumou não tem
     número nenhum. Pôr algo num lugar numera só até onde precisa, e quem
     chega sem lugar escolhido não mexe em ninguém.

   aplicar(estado, pedido) → { ok, mudou, estado, movidos,
                               pastas: { id: { paiId, posicao, nome } },
                               itens:  { chave: { pastaId, posicao } },
                               criadas, excluidas, novos, removidos, … }
                           | { ok: false, erro, … }

   Os pedidos:
     { tipo: "mover", itens, para, antes, depois, lugar, nomes }
         Um conjunto, na ordem em que a pessoa o via. O que está dentro de
         uma pasta que também vai não conta de novo. `nomes` diz o nome novo
         das pastas que chegariam ao destino com um nome já usado; sem ele,
         volta `nomes_em_conflito`. Sem lugar: ir para a pasta.
     { tipo: "criar_pasta", pasta: { id, nome }, para }
     { tipo: "renomear_pasta", pastaId, nome }
     { tipo: "excluir_pasta", pastaId, nomes }     os filhos sobem um nível,
         juntos, para o lugar em que ela estava
     { tipo: "favoritar", itens: [{ chave, nome }], para }
     { tipo: "desfavoritar", itens }
     { tipo: "excluir", itens }                    a árvore inteira
   `mexidos: { chave: true }`: o que OUTRAS telas moveram depois do que esta
   pessoa viu. Mover um deles, ou subir os filhos de uma pasta que mudou de
   lugar, volta `organizacao_mudou`, com quem é.
   ===================================================================== */

(function (global) {
  "use strict";

  /* Uma pasta na raiz está no nível 1. */
  var NIVEIS = 8;
  var LIMITE_NOME = 60;

  function lista(v) { return Array.isArray(v) ? v : []; }
  function texto(v) { return v === null || v === undefined ? "" : String(v); }
  function numero(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }
  function daPasta(id) { return "p:" + texto(id); }
  function daCriacao(id) { return "c:" + texto(id); }
  function doFavorito(id) { return "f:" + texto(id); }
  function idDa(chave) { return texto(chave).slice(2); }
  function ehPasta(chave) { return texto(chave).slice(0, 2) === "p:"; }
  function ehFavorito(chave) { return texto(chave).slice(0, 2) === "f:"; }
  function falha(erro, extra) { return Object.assign({ ok: false, erro: erro }, extra || {}); }

  var colador = null;
  function compararNomes(a, b) {
    if (colador === null) {
      try { colador = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }); } catch (e) { colador = false; }
    }
    return colador ? colador.compare(a, b) : a.localeCompare(b, "pt-BR", { sensitivity: "base" });
  }
  function nomeNormal(nome) { return texto(nome).replace(/\s+/g, " ").trim().toLocaleLowerCase("pt-BR"); }

  /* =================================================================
     LER
     ================================================================= */

  function ler(estado) {
    var e = { pastas: {}, itens: {}, ids: [], chaves: [] }, s = estado || {};
    lista(s.pastas).forEach(function (p) {
      var id = texto(p.id);
      if (!id || e.pastas[id]) return;
      e.pastas[id] = { chave: daPasta(id), id: id, pasta: true, nome: texto(p.nome), pai: texto(p.paiId), posicao: numero(p.posicao) };
      e.ids.push(id);
    });
    e.ids.sort();
    e.ids.forEach(function (id) { var p = e.pastas[id]; if (p.pai && !e.pastas[p.pai]) p.pai = ""; });
    e.ids.forEach(function (id) {
      var y = e.pastas[id], passos = 0;
      while (y && y.pai && passos++ <= e.ids.length) {
        y = e.pastas[y.pai];
        if (y && y.id === id) { y.pai = ""; break; }
      }
    });
    lista(s.itens).forEach(function (x) {
      var chave = texto(x.chave), pai = texto(x.pastaId);
      if (!chave || e.itens[chave]) return;
      e.itens[chave] = { chave: chave, pasta: false, nome: texto(x.nome), pai: e.pastas[pai] ? pai : "", posicao: numero(x.posicao) };
      e.chaves.push(chave);
    });
    return e;
  }

  function devolver(e) {
    return {
      pastas: e.ids.map(function (id) { var p = e.pastas[id]; return { id: id, nome: p.nome, paiId: p.pai, posicao: p.posicao }; }),
      itens: e.chaves.map(function (k) { var x = e.itens[k]; return { chave: k, pastaId: x.pai, posicao: x.posicao, nome: x.nome }; }),
    };
  }

  function achar(e, chave) { return (ehPasta(chave) ? e.pastas[idDa(chave)] : e.itens[texto(chave)]) || null; }

  function comparar(a, b) {
    if (a.posicao !== null && b.posicao !== null) return a.posicao - b.posicao || (a.chave < b.chave ? -1 : 1);
    if (a.posicao !== null) return -1;
    if (b.posicao !== null) return 1;
    return natural(a, b);
  }
  function natural(a, b) {
    if (a.pasta !== b.pasta) return a.pasta ? -1 : 1;
    if (!a.nome !== !b.nome) return a.nome ? -1 : 1;
    return compararNomes(a.nome, b.nome) || (a.chave < b.chave ? -1 : a.chave > b.chave ? 1 : 0);
  }

  /* { "": [a raiz], "<pasta>": [os filhos diretos] } */
  function diretorios(e) {
    var d = { "": [] };
    e.ids.forEach(function (id) { d[id] = []; });
    e.ids.forEach(function (id) { d[e.pastas[id].pai].push(e.pastas[id]); });
    e.chaves.forEach(function (k) { d[e.itens[k].pai].push(e.itens[k]); });
    Object.keys(d).forEach(function (k) { d[k].sort(comparar); });
    return d;
  }
  function chavesDe(l) { return l.map(function (x) { return x.chave; }); }

  /* As pastas de cima para baixo, até ela. A raiz não entra. */
  function linhagem(e, id) {
    var saida = [], p = e.pastas[texto(id)];
    while (p && saida.length <= e.ids.length) { saida.unshift(p); p = p.pai ? e.pastas[p.pai] : null; }
    return saida;
  }
  function nivel(e, id) { return id ? linhagem(e, id).length : 0; }
  function contem(e, id, dentro) { return !!dentro && dentro !== id && linhagem(e, dentro).some(function (p) { return p.id === id; }); }
  function filhas(e, id) { return e.ids.filter(function (k) { return e.pastas[k].pai === id; }); }
  function altura(e, id) {
    return 1 + filhas(e, id).reduce(function (m, k) { return Math.max(m, altura(e, k)); }, 0);
  }

  /* Ela e tudo o que há dentro. */
  function arvoreDe(e, id) {
    var pastas = [id], itens = [];
    for (var i = 0; i < pastas.length; i++) pastas = pastas.concat(filhas(e, pastas[i]));
    var dentro = {};
    pastas.forEach(function (k) { dentro[k] = true; });
    e.chaves.forEach(function (k) { if (dentro[e.itens[k].pai]) itens.push(k); });
    return { pastas: pastas, itens: itens };
  }

  /* Uma pasta e algo de dentro dela marcados juntos: a árvore vai uma vez. */
  function semRepetir(e, chaves) {
    var marcadas = {}, vistos = {};
    chaves.forEach(function (k) { if (ehPasta(k)) marcadas[idDa(k)] = true; });
    return chaves.filter(function (k) {
      if (vistos[k]) return false;
      vistos[k] = true;
      var x = achar(e, k);
      return !linhagem(e, x.pai).some(function (p) { return marcadas[p.id]; });
    });
  }

  /* =================================================================
     NOMES
     ================================================================= */

  function nomesEm(e, pai, fora) {
    var usados = {};
    filhas(e, pai).forEach(function (id) { if (!fora || fora.indexOf(id) < 0) usados[nomeNormal(e.pastas[id].nome)] = id; });
    return usados;
  }
  function nomeLivre(nome, usados) {
    var base = texto(nome).replace(/ \(\d+\)$/, ""), n = 2, novo;
    do { var fim = " (" + n++ + ")"; novo = base.slice(0, LIMITE_NOME - fim.length) + fim; } while (usados[nomeNormal(novo)]);
    return novo;
  }
  /* As pastas `ids`, chegando a `pai`: quem repetiria o nome de uma irmã.
     Quem já estava lá fica com o dela; muda o de quem chega. */
  function conferirNomes(e, pai, ids, nomes, fora) {
    var usados = nomesEm(e, pai, ids.concat(fora || [])), conflitos = [], prontos = {};
    ids.forEach(function (id) {
      var pedido = nomes && Object.prototype.hasOwnProperty.call(nomes, id) ? texto(nomes[id]) : "", nome = pedido || e.pastas[id].nome, n = nomeNormal(nome);
      if (usados[n]) { conflitos.push({ id: id, nome: nome, com: usados[n] }); return; }
      usados[n] = id;
      prontos[id] = nome;
    });
    conflitos.forEach(function (c) { c.sugestao = nomeLivre(c.nome, usados); usados[nomeNormal(c.sugestao)] = c.id; });
    return { conflitos: conflitos, nomes: prontos };
  }

  /* =================================================================
     APLICAR
     ================================================================= */

  /* Dá número a quem precisa: do começo até o último que tem número ou que
     alguém pôs ali. O resto continua pela ordem natural. */
  function numerar(l, postos) {
    var ultimo = -1;
    l.forEach(function (x, i) { if (x.posicao !== null || postos.indexOf(x) >= 0) ultimo = i; });
    global.RAMAOrdemManual.numerar(l.slice(0, ultimo + 1));
  }

  function resultado(antes, e, movidos, extra) {
    var r = { ok: true, mudou: false, estado: null, movidos: movidos || [], pastas: {}, itens: {}, criadas: [], excluidas: [], novos: [], removidos: [] };
    e.ids.forEach(function (id) {
      var p = e.pastas[id], era = antes.pastas[id], agora = { paiId: p.pai, posicao: p.posicao, nome: p.nome };
      if (!era) r.criadas.push(Object.assign({ id: id }, agora));
      else if (era.pai !== p.pai || era.posicao !== p.posicao || era.nome !== p.nome) r.pastas[id] = agora;
    });
    antes.ids.forEach(function (id) { if (!e.pastas[id]) r.excluidas.push(id); });
    e.chaves.forEach(function (k) {
      var x = e.itens[k], era = antes.itens[k], agora = { pastaId: x.pai, posicao: x.posicao };
      if (!era) r.novos.push(Object.assign({ chave: k }, agora));
      else if (era.pai !== x.pai || era.posicao !== x.posicao) r.itens[k] = agora;
    });
    antes.chaves.forEach(function (k) { if (!e.itens[k]) r.removidos.push(k); });
    r.mudou = !!(r.criadas.length + r.excluidas.length + r.novos.length + r.removidos.length + Object.keys(r.pastas).length + Object.keys(r.itens).length);
    r.estado = devolver(e);
    return Object.assign(r, extra || {});
  }

  function tirar(e, pastas, itens) {
    pastas.forEach(function (id) { delete e.pastas[id]; });
    itens.forEach(function (k) { delete e.itens[k]; });
    e.ids = e.ids.filter(function (id) { return !!e.pastas[id]; });
    e.chaves = e.chaves.filter(function (k) { return !!e.itens[k]; });
  }

  function aplicar(estado, pedido) {
    var antes = ler(estado), e = ler(estado), o = pedido || {}, mexidos = o.mexidos || {};
    if (o.tipo === "mover") return mover(antes, e, o, mexidos);

    if (o.tipo === "criar_pasta") {
      var nova = o.pasta || {}, onde = texto(o.para), id = texto(nova.id), nome = texto(nova.nome);
      if (!id || !nomeNormal(nome) || e.pastas[id]) return falha("dados_invalidos");
      if (onde && !e.pastas[onde]) return falha("pasta_nao_encontrada");
      if (nivel(e, onde) >= NIVEIS) return falha("profundidade", { limite: NIVEIS });
      if (nomesEm(e, onde)[nomeNormal(nome)]) return falha("pasta_repetida");
      e.pastas[id] = { chave: daPasta(id), id: id, pasta: true, nome: nome, pai: onde, posicao: null };
      e.ids.push(id);
      return resultado(antes, e, [daPasta(id)]);
    }

    if (o.tipo === "renomear_pasta") {
      var p = e.pastas[texto(o.pastaId)];
      if (!p) return falha("pasta_nao_encontrada");
      if (!nomeNormal(o.nome)) return falha("dados_invalidos");
      if (nomesEm(e, p.pai, [p.id])[nomeNormal(o.nome)]) return falha("pasta_repetida");
      p.nome = texto(o.nome);
      return resultado(antes, e, [p.chave]);
    }

    if (o.tipo === "excluir_pasta") return manter(antes, e, o, mexidos);

    if (o.tipo === "favoritar") {
      var para = texto(o.para), novos = [];
      if (para && !e.pastas[para]) return falha("pasta_nao_encontrada");
      lista(o.itens).forEach(function (x) {
        var k = texto(x.chave);
        if (!ehFavorito(k) || e.itens[k]) return;
        e.itens[k] = { chave: k, pasta: false, nome: texto(x.nome), pai: para, posicao: null };
        e.chaves.push(k);
        novos.push(k);
      });
      return resultado(antes, e, novos);
    }

    if (o.tipo === "desfavoritar") {
      tirar(e, [], lista(o.itens).map(texto).filter(ehFavorito));
      return resultado(antes, e, []);
    }

    if (o.tipo === "excluir") {
      var a = alvosEm(e, lista(o.itens).map(texto));
      tirar(e, a.pastas, a.itens);
      return resultado(antes, e, []);
    }

    return falha("dados_invalidos");
  }

  function mover(antes, e, o, mexidos) {
    var para = texto(o.para), pedidos = lista(o.itens).map(texto).filter(Boolean);
    if (!pedidos.length) return falha("dados_invalidos");
    if (para && !e.pastas[para]) return falha("pasta_nao_encontrada");
    var faltaram = pedidos.filter(function (k) { return !achar(e, k); });
    var vao = semRepetir(e, pedidos.filter(function (k) { return !!achar(e, k); }));
    if (!vao.length) return falha("nao_encontrado", { itens: faltaram });

    var semLugar = !o.antes && !o.depois && !o.lugar;
    var chegam = vao.filter(function (k) { return achar(e, k).pai !== para; });
    var pastas = chegam.filter(ehPasta).map(idDa);
    var dentro = vao.filter(ehPasta).map(idDa).filter(function (id) { return id === para || contem(e, id, para); });
    if (dentro.length) return falha("destino_dentro", { itens: dentro.map(daPasta) });

    var destino = diretorios(e)[para], entram = (semLugar ? chegam : vao).map(function (k) { return achar(e, k); });
    var resto = destino.filter(function (x) { return entram.indexOf(x) < 0; });
    var cai = semLugar ? resto.length : global.RAMAOrdemManual.indice(resto, o, mexidos), nova = resto.slice();
    if (cai >= 0) Array.prototype.splice.apply(nova, [cai, 0].concat(entram));
    /* Já está tudo lá: a repetição do pedido, ou outra tela com a mesma
       ideia. */
    if (!chegam.length && (semLugar || (cai >= 0 && chavesDe(nova).join(" ") === chavesDe(destino).join(" ")))) return resultado(antes, antes, [], { faltaram: faltaram });

    var disputados = chavesDe(entram).filter(function (k) { return mexidos[k]; });
    if (disputados.length) return falha("organizacao_mudou", { itens: disputados });
    if (cai < 0) return falha("destino_mudou");
    var fundo = pastas.filter(function (id) { return nivel(e, para) + altura(e, id) > NIVEIS; });
    if (fundo.length) return falha("profundidade", { itens: fundo.map(daPasta), limite: NIVEIS });
    var n = conferirNomes(e, para, pastas, o.nomes);
    if (n.conflitos.length) return falha("nomes_em_conflito", { conflitos: n.conflitos });

    /* Sem lugar escolhido, quem chega segue a ordem natural do destino. Só
       um conjunto que a pessoa já tinha arrumado leva a arrumação dele. */
    var arrumados = !semLugar || (entram.length > 1 && entram.some(function (x) { return x.posicao !== null; }));
    entram.forEach(function (x) { x.pai = para; x.posicao = null; if (x.pasta && n.nomes[x.id]) x.nome = n.nomes[x.id]; });
    if (arrumados) numerar(nova, entram);
    return resultado(antes, e, chavesDe(entram), { faltaram: faltaram });
  }

  /* A pasta sai e os filhos sobem um nível, no lugar dela e na ordem que
     tinham. */
  function manter(antes, e, o, mexidos) {
    var sai = e.pastas[texto(o.pastaId)];
    if (!sai) return falha("pasta_nao_encontrada");
    if (mexidos[sai.chave]) return falha("organizacao_mudou", { itens: [sai.chave] });
    var d = diretorios(e), sobem = d[sai.id], irmaos = d[sai.pai];
    var n = conferirNomes(e, sai.pai, sobem.filter(function (x) { return x.pasta; }).map(function (x) { return x.id; }), o.nomes, [sai.id]);
    if (n.conflitos.length) return falha("nomes_em_conflito", { conflitos: n.conflitos });
    var nova = irmaos.slice();
    Array.prototype.splice.apply(nova, [irmaos.indexOf(sai), 1].concat(sobem));
    sobem.forEach(function (x) { x.pai = sai.pai; x.posicao = null; if (x.pasta) x.nome = n.nomes[x.id]; });
    /* O lugar deles é o que a pessoa escolheu ao excluir só a pasta, mesmo
       que nada ali tenha sido arrumado antes: pela ordem natural, cada um
       iria para um canto. */
    if (sobem.length) numerar(nova, sobem);
    tirar(e, [sai.id], []);
    return resultado(antes, e, [], { liberados: sobem.length });
  }

  function alvosEm(e, chaves) {
    var pastas = [], itens = [], vistos = {};
    semRepetir(e, chaves.filter(function (k) { return !!achar(e, k); })).forEach(function (k) {
      if (!ehPasta(k)) { itens.push(k); return; }
      var a = arvoreDe(e, idDa(k));
      pastas = pastas.concat(a.pastas);
      itens = itens.concat(a.itens);
    });
    itens = itens.filter(function (k) { if (vistos[k]) return false; vistos[k] = true; return true; });
    return { pastas: pastas, itens: itens };
  }

  /* =================================================================
     PERGUNTAS
     ================================================================= */

  /* O que uma exclusão com tudo dentro alcança, na ordem em que aparece:
       pastas, criacoes, favoritos   os ids
       escolhidos   [{ chave, caminho: [{ id, nome }] }]: o que foi marcado,
                    sem o que já vai dentro de outro, e onde está
       itens        { chave: { nome, pasta } } de tudo o que sai
       ausentes     quantos dos marcados já não existem */
  function alvos(estado, chaves) {
    var e = ler(estado), marcados = lista(chaves).map(texto).filter(function (k, i, l) { return l.indexOf(k) === i; });
    var existem = marcados.filter(function (k) { return !!achar(e, k); }), a = alvosEm(e, existem), d = diretorios(e), vez = {}, n = 0, dados = {};
    (function descer(id) { d[id].forEach(function (x) { vez[x.chave] = n++; if (x.pasta) descer(x.id); }); })("");
    function emOrdem(l) { return l.sort(function (x, y) { return vez[x] - vez[y]; }); }
    var itens = emOrdem(a.itens), pastas = emOrdem(a.pastas.map(daPasta));
    emOrdem(pastas.concat(itens)).forEach(function (k) { var x = achar(e, k); dados[k] = { nome: x.nome, pasta: x.pai }; });
    return {
      pastas: pastas.map(idDa),
      criacoes: itens.filter(function (k) { return !ehFavorito(k); }).map(idDa),
      favoritos: itens.filter(ehFavorito).map(idDa),
      escolhidos: emOrdem(semRepetir(e, existem)).map(function (k) {
        return { chave: k, caminho: linhagem(e, achar(e, k).pai).map(function (p) { return { id: p.id, nome: p.nome }; }) };
      }),
      itens: dados, ausentes: marcados.length - existem.length,
    };
  }

  /* Para a tela: a ordem de cada diretório, o caminho de cada pasta e
     quantos há nela — de filhos diretos e ao todo. */
  function montar(estado) {
    var e = ler(estado), d = diretorios(e), ordem = {}, info = {};
    Object.keys(d).forEach(function (k) { ordem[k] = chavesDe(d[k]); });
    function contar(id) {
      var c = { pastas: 0, itens: 0, todasAsPastas: 0, todos: 0 };
      d[id].forEach(function (x) {
        if (!x.pasta) { c.itens++; c.todos++; return; }
        var f = contar(x.id);
        c.pastas++;
        c.todasAsPastas += 1 + f.todasAsPastas;
        c.todos += f.todos;
      });
      info[id] = c;
      return c;
    }
    contar("");
    e.ids.forEach(function (id) {
      var l = linhagem(e, id);
      info[id].nome = e.pastas[id].nome;
      info[id].pai = e.pastas[id].pai;
      info[id].nivel = l.length;
      info[id].caminho = l.map(function (p) { return p.id; });
    });
    return {
      ordem: ordem, info: info,
      existe: function (id) { return !id || !!e.pastas[id]; },
      dentroDe: function (id, dentro) { return contem(e, id, dentro); },
      paiDe: function (chave) { var x = achar(e, chave); return x ? x.pai : null; },
    };
  }

  /* Por que uma pasta não pode receber um conjunto: "" (pode), "dentro" (é
     ela mesma ou está dentro dela), "fundo" (passaria do limite) ou "aqui"
     (já está tudo nela). A conta pesada é feita uma vez. */
  function destinosPara(estado, chaves) {
    var e = ler(estado), vao = semRepetir(e, lista(chaves).map(texto).filter(function (k) { return !!achar(e, k); }));
    var proibidas = {}, alto = 0;
    vao.filter(ehPasta).map(idDa).forEach(function (id) {
      arvoreDe(e, id).pastas.forEach(function (k) { proibidas[k] = true; });
      alto = Math.max(alto, altura(e, id));
    });
    return function (id) {
      var para = texto(id);
      if (proibidas[para]) return "dentro";
      if (vao.every(function (k) { return achar(e, k).pai === para; })) return "aqui";
      return nivel(e, para) + alto > NIVEIS ? "fundo" : "";
    };
  }

  global.RAMAArvoreHomebrew = {
    NIVEIS: NIVEIS,
    daPasta: daPasta, daCriacao: daCriacao, doFavorito: doFavorito, idDa: idDa, ehPasta: ehPasta, ehFavorito: ehFavorito,
    nomeNormal: nomeNormal, nomeLivre: nomeLivre, compararNomes: compararNomes,
    aplicar: aplicar, alvos: alvos, montar: montar, destinosPara: destinosPara,
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
/* <<< js/homebrew-arvore.js */

/* >>> js/homebrew-leve.js */
/* =====================================================================
   R.A.M.A. — a versão leve de uma criação do Homebrew
   ---------------------------------------------------------------------
   A lista da biblioteca mostra nome, tipo, sistema e uma linha de resumo;
   não precisa da ficha inteira de cada criação. RAMAHomebrewLeve.de(dados)
   devolve uma cópia ENXUTA com a MESMA forma do registro, de onde saem os
   mesmos sistema, grupo, subtipo, rótulo, resumo e texto de busca
   (js/homebrew-adaptadores.js e js/paginas/homebrew.js não distinguem as
   duas). O servidor a guarda na coluna `resumo` de HOMEBREW (a cópia deste
   arquivo entre os marcadores, em backend/HomebrewBiblioteca.gs).

   A descrição vai inteira (até DESCRICAO caracteres): é nela que se
   pesquisa. O resto tem um orçamento: uma criação pequena passa quase como
   é; numa grande (uma classe, uma criatura) as listas de objetos ficam só
   com o tamanho, que é o que o resumo conta.

   É para LER. Abrir, editar, duplicar e exportar pedem o registro inteiro,
   e o servidor não grava o que traz a marca `leve`.

   `cita`: pedaços dos ids das criações que o conteúdo usa (as chaves
   hbXX-<id curto>-…, ver HomebrewPacotes.gs), para avisar de uma
   dependência antes de excluir.
   ===================================================================== */

(function (global) {
  "use strict";

  var DESCRICAO = 4000;
  var ORCAMENTO = 2400;
  /* Moram nas colunas da planilha ou não servem a uma lista. */
  var FORA = { id: 1, nome: 1, visibilidade: 1, criadoEm: 1, atualizadoEm: 1, meu: 1, rev: 1, leve: 1, cita: 1, descricao: 1, texto: 1, imagem: 1, retrato: 1 };
  var TEXTOS = { texto: 1, descricao: 1, resumo: 1, nome: 1, notas: 1, nota: 1 };

  function ehObjeto(v) { return !!v && typeof v === "object" && !Array.isArray(v); }

  /* aperto: 0 quase tudo · 1 sem os textos de dentro das listas · 2 listas
     de objetos só com o tamanho. */
  function enxugar(v, fundo, aperto, chave, emLista) {
    if (typeof v === "string") {
      if (v.slice(0, 5) === "data:") return undefined;
      return v.slice(0, fundo <= 3 && !emLista ? 200 : aperto ? 40 : 160);
    }
    if (v === null || typeof v === "number" || typeof v === "boolean") return v;
    if (typeof v !== "object") return undefined;
    if (fundo > 6) return Array.isArray(v) ? [] : {};
    if (Array.isArray(v)) {
      return v.slice(0, 60).map(function (x) {
        if (ehObjeto(x) && aperto >= 2 && chave !== "status") return typeof x.id === "string" && x.id.length <= 12 ? { id: x.id } : {};
        var y = enxugar(x, fundo + 1, aperto, "", true);
        return y === undefined ? null : y;
      });
    }
    var s = {};
    Object.keys(v).forEach(function (k) {
      if (emLista && aperto && TEXTOS[k] && chave !== "status") return;
      var y = enxugar(v[k], fundo + 1, aperto, k, emLista);
      if (y !== undefined) s[k] = y;
    });
    return s;
  }

  /* Só os valores simples de um objeto, para o que nem apertado coube. */
  function soOsSimples(v) {
    var s = {};
    Object.keys(v).forEach(function (k) {
      if (ehObjeto(v[k]) || Array.isArray(v[k])) return;
      var y = enxugar(v[k], 1, 2, k, false);
      if (y !== undefined) s[k] = y;
    });
    return s;
  }

  function citacoes(json) {
    var vistos = {}, m, re = /hb[a-z0-9]{1,4}-((?:[a-z0-9]+-)*[a-z0-9]+)/g;
    while ((m = re.exec(json))) {
      m[1].split("-").forEach(function (p) { if (p.length === 8 || p.length === 12) vistos[p] = true; });
    }
    return Object.keys(vistos).slice(0, 60);
  }

  function de(dados) {
    var d = ehObjeto(dados) ? dados : {}, s, aperto;
    for (aperto = 0; aperto <= 2; aperto++) {
      s = {};
      Object.keys(d).forEach(function (k) {
        if (FORA[k]) return;
        var v = enxugar(d[k], 1, aperto, k, false);
        if (v !== undefined) s[k] = v;
      });
      if (JSON.stringify(s).length <= ORCAMENTO) break;
    }
    if (JSON.stringify(s).length > ORCAMENTO * 4) {
      Object.keys(s).forEach(function (k) {
        if (Array.isArray(s[k])) delete s[k];
        else if (ehObjeto(s[k]) && k !== "modelo") s[k] = soOsSimples(s[k]);
      });
      if (ehObjeto(s.modelo) && ehObjeto(s.modelo.def)) s.modelo = Object.assign(soOsSimples(s.modelo), { def: soOsSimples(s.modelo.def) });
    }
    if (d.descricao !== undefined && d.descricao !== null) s.descricao = String(d.descricao).slice(0, DESCRICAO);
    var cita = citacoes(JSON.stringify(d));
    if (cita.length) s.cita = cita;
    return s;
  }

  /* `ids` das criações que este registro (leve ou inteiro) usa, entre os
     de `alvos`. */
  function usa(leve, alvos) {
    var cita = ehObjeto(leve) && Array.isArray(leve.cita) ? leve.cita : [];
    if (!cita.length) return [];
    return alvos.filter(function (id) {
      var a = String(id || "").toLowerCase().replace(/[^a-z0-9]/g, "");
      return a.length >= 8 && (cita.indexOf(a.slice(0, 8)) >= 0 || cita.indexOf(a.slice(0, 12)) >= 0);
    });
  }

  global.RAMAHomebrewLeve = { de: de, usa: usa, DESCRICAO: DESCRICAO };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
/* <<< js/homebrew-leve.js */
