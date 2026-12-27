/* =====================================================================
   R.A.M.A. — Hora de Aventura no servidor
   =====================================================================
   O módulo de Hora de Aventura: a Mesa de Ooo (CAMPANHA_HDA). O
   servidor roda o MESMO motor do navegador: os arquivos de js/hda/
   estão copiados abaixo, entre marcadores (testes/gerar-hda-gs.js; a
   suíte confere que as cópias batem).

     ler_hda     membro: o mestre recebe a mesa inteira (participantes
                 com os blocos, notas privadas, ocultos); o jogador, a
                 VISTA (sem a parte privada, sem os ocultos, sem a ficha
                 dos participantes do mestre). Com as fichas de Hora de
                 Aventura vinculadas e quais a conta conduz
     hda_operar  TODA mudança de jogo: uma operação com opId, validada
                 pelo motor com o papel de quem pede (o mestre; o
                 jogador só pelas fichas dele). Os dados são ROLADOS AQUI
                 e entram no histórico de rolagens da campanha

   O estado de cada herói (saúde, PH, estados, formas, usos) mora na
   FICHA — fonte única, a mesma que a ficha avulsa usa. A mesa guarda o
   compartilhado (tempo, iniciativa, áreas, participantes locais,
   resoluções, registro, notas do mestre). Uma operação que muda várias
   fichas passa pelo DIÁRIO (pendentesJson):

     1. a mesa é gravada com a entrada pendente (os efeitos de cada ficha)
     2. cada ficha recebe os efeitos e guarda o opId (hda.operacoes)
     3. a entrada sai do diário

   Se algo falha no meio, a resposta diz "parcial" e a próxima operação
   (inclusive a repetição da mesma) termina o que faltou ANTES de fazer
   qualquer coisa nova: a ficha que já tem o opId não recebe de novo.
   Achar o opId numa ficha só não basta para dar a operação por feita.

   As ferramentas só respondem numa campanha de Hora de Aventura
   (exigirFerramenta 'mesaHda'); trocar o sistema guarda a mesa.
   ===================================================================== */

function sistemaHda() {
  return {
    id: 'hda',
    rotas: rotasDeHda,
    fichaDoSistema: function (ficha) { return !!ficha && !!ficha.hda && typeof ficha.hda === 'object'; },
    projecao: function (ficha) {
      try { return { hda: RAMAHdA.resumoParaMesa(ficha.hda) }; }
      catch (erro) { return {}; }
    },
    projecaoDoSistema: function (proj) { return !!proj && !!proj.hda && typeof proj.hda === 'object'; },
    painel: function (proj, o) {
      var h = proj.hda;
      if (o.recursosVisiveis) return { hda: h };
      return { hda: { tipo: h.tipo, conceito: h.conceito } };
    },
    estadoDasMecanicas: { mesaHda: hdaTemMesa },
  };
}

function rotasDeHda() {
  return {
    ler_hda: { publica: false, fn: acaoLerHda },
    hda_operar: { publica: false, fn: acaoHdaOperar },
  };
}

/* Nunca menos que as revisões que uma ação sem resposta pode esperar
   (MAX_VISTO, no motor): esquecido o id, ela seria aplicada de novo. */
var MAX_OPS_HDA = 200;

function roladorDeHda() {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid());
  var n = 0;
  for (var i = 0; i < 4; i++) n = n * 256 + ((bytes[i] + 256) % 256);
  return (n % 6) + 1;
}

function hdaTemMesa(campanhaId) { return !!mesaLeveDaCampanha(ABAS.CAMPANHA_HDA, campanhaId); }
function registroDaMesaHda(campanhaId) { return mesaDaCampanha(ABAS.CAMPANHA_HDA, campanhaId); }

function instalacaoDaMesaHda() { return faltaAba(ABAS.CAMPANHA_HDA); }

/* As fichas de Hora de Aventura vinculadas: id, nome, dona e o resumo. */
function personagensDeHda(campanhaId) {
  var regs = daCampanhaLeves(ABAS.PERSONAGENS, campanhaId);
  if (!regs.length) return [];
  var textos = lerCelulas(ABAS.PERSONAGENS, regs, 'resumo');
  return regs.map(function (r) { return { r: r, p: projecaoGuardada(textos[r._linha]) }; })
    .filter(function (x) { return !!x.p && x.p.tipo === 'hda'; })
    .map(function (x) { return { id: String(x.r.id), nome: String(x.r.nome || '').slice(0, 120), ownerId: String(x.r.ownerId || ''), resumo: x.p.hda || null }; });
}

function estadoDaMesaHda(registro, personagens) {
  var e = RAMAHdAMesa.normalizar(registro ? lerJson(registro.dadosJson, {}) : {});
  return RAMAHdAMesa.sincronizarFichas(e, personagens);
}

function pendentesDaMesaHda(registro) {
  var p = registro ? lerJson(registro.pendentesJson, {}) : {};
  return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
}

/* Quem conduz o quê: o mestre tudo; o jogador, as fichas dele. */
function papelNaMesaHda(ctx, usuario, personagens) {
  var controla = personagens.filter(function (p) { return p.ownerId === String(usuario.id); }).map(function (p) { return p.id; });
  return { mestre: !!ctx.mestre, usuario: String(usuario.id), controla: controla };
}

/* As fichas de Hora de Aventura desta campanha, lidas e normalizadas.
   `ilegiveis` (opcional) recebe as que estão nela e não se conseguiu ler: não
   são fichas que saíram. */
function fichasDeHda(campanhaId, ids, ilegiveis) {
  var saida = {};
  for (var i = 0; i < ids.length; i++) {
    if (saida[ids[i]]) continue;
    var reg = acharPor(ABAS.PERSONAGENS, 'id', String(ids[i]));
    if (!reg || String(reg.campanhaId || '') !== String(campanhaId)) continue;
    var lido = lerFichaDoPersonagem(reg);
    if (!lido.ok) {
      if (ilegiveis && lido.erro !== 'nao_encontrado') ilegiveis[ids[i]] = acaoSemAFicha(reg, lido);
      continue;
    }
    var ficha = comVinculoDaColuna(lido.ficha, reg);
    if (String(ficha.tipoFicha || '') !== 'hda') continue;
    ficha.hda = RAMAHdA.normalizar(ficha.hda);
    saida[ids[i]] = { registro: reg, ficha: ficha };
  }
  return saida;
}

function mesaHdaParaCliente(ctx, registro, estado, papel, personagens, usuario, carregadas) {
  var rev = registro ? Number(registro.rev) || 0 : 0;
  /* A ficha que o mestre escondeu na mesa não aparece para o jogador:
     nem o nome, nem o resumo (a vista já tira o participante). */
  var escondidas = {};
  if (!ctx.mestre) estado.participantes.forEach(function (p) { if (p.tipo === 'ficha' && p.oculto && papel.controla.indexOf(p.id) < 0) escondidas[String(p.fichaId)] = true; });
  var lista = personagens.filter(function (p) { return !escondidas[String(p.id)]; })
    .map(function (p) { return { id: p.id, nome: p.nome, meu: p.ownerId === String(usuario.id), resumo: p.resumo }; });
  var fichas = {};
  Object.keys(carregadas || {}).forEach(function (id) {
    if (ctx.mestre || papel.controla.indexOf(id) >= 0) fichas[id] = carregadas[id].ficha.hda;
  });
  var pendentes = Object.keys(pendentesDaMesaHda(registro)).length;
  if (ctx.mestre) return { mestre: true, rev: rev, estado: estado, personagens: lista, controla: papel.controla, fichas: fichas, pendentes: pendentes };
  return { mestre: false, rev: rev, vista: RAMAHdAMesa.vista(estado, papel), personagens: lista, controla: papel.controla, fichas: fichas, pendentes: pendentes };
}

function acaoLerHda(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;
  var foraDoSistema = exigirFerramenta(ctx, 'mesaHda');
  if (foraDoSistema) return foraDoSistema;
  if (ctx.papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };
  var personagens = personagensDeHda(ctx.campanha.id);
  var registro = registroDaMesaHda(ctx.campanha.id);
  var estado = estadoDaMesaHda(registro, personagens);
  var papel = papelNaMesaHda(ctx, usuario, personagens);
  var carregadas = fichasDeHda(ctx.campanha.id, personagens.map(function (p) { return p.id; }));
  var dados = mesaHdaParaCliente(ctx, registro, estado, papel, personagens, usuario, carregadas);
  return { ok: true, rev: dados.rev, dados: dados };
}

function gravarMesaHda(ctx, registro, estado, revAtual, feitas, pendentes) {
  var json = JSON.stringify(estado);
  var voltas = 0;
  /* O que diz quando cada coisa mudou cede antes de qualquer dado da mesa:
     sem isso, uma ação antiga sem resposta é recusada, e só. */
  if (json.length > MAX_CELULA && estado.mudou) { estado.mudou = { desde: revAtual + 1, de: {} }; json = JSON.stringify(estado); }
  /* O registro e as resoluções encerradas cedem primeiro. */
  while (json.length > MAX_CELULA && voltas < 20) {
    voltas++;
    estado.registro = estado.registro.slice(Math.ceil(estado.registro.length / 4) || 1);
    estado.resolucoes = estado.resolucoes.filter(function (r, i) { return ['aplicada', 'cancelada', 'abandonada'].indexOf(r.estado) < 0 || i > estado.resolucoes.length / 2; });
    json = JSON.stringify(estado);
  }
  if (json.length > MAX_CELULA) return { ok: false, erro: 'dados_grandes' };
  var textoPendentes = JSON.stringify(pendentes || {});
  if (textoPendentes.length > MAX_CELULA) return { ok: false, erro: 'dados_grandes' };
  var novo = { campanhaId: String(ctx.campanha.id), atualizadoEm: new Date().toISOString(), rev: revAtual + 1, opsJson: JSON.stringify(feitas.slice(-MAX_OPS_HDA)), dadosJson: json, pendentesJson: textoPendentes };
  if (registro) atualizarLinha(ABAS.CAMPANHA_HDA, registro._linha, Object.assign({}, registro, novo));
  else inserir(ABAS.CAMPANHA_HDA, novo);
  marcarMesa(ctx.campanha.id, ['hda']);
  return { ok: true, rev: revAtual + 1 };
}

/* Os pontos de Herói de uma entrada (débito do saldo, compra de 2 XP)
   conferidos em TODAS as fichas antes de gravar qualquer uma: ou a
   entrada inteira cabe, ou nenhuma ficha recebe nada dela. */
function conferirEntradaHda(carregadas, entrada, opId) {
  var ids = Object.keys(entrada.fichas || {});
  for (var i = 0; i < ids.length; i++) {
    var f = carregadas[ids[i]];
    if (!f || RAMAHdA.jaAplicou(f.ficha.hda, opId)) continue;
    var falta = RAMAHdAMesa.conferirPagamentos(f.ficha.hda, entrada.fichas[ids[i]], { opId: opId });
    if (falta) return (f.ficha.nome || 'Uma ficha') + ': ' + falta;
  }
  return '';
}

/* Aplica uma entrada do diário às fichas que ainda não a têm. */
function aplicarEntradaDoDiarioHda(campanhaId, opId, entrada) {
  /* Quem paga grava primeiro: se a gravação cair no meio, o que já foi
     é o débito, nunca o benefício sem ele (a retomada completa o resto). */
  var paga = function (efs) { return (efs || []).some(function (e) { return (e.tipo === 'ph' && e.debito) || e.tipo === 'compraXP'; }); };
  var ids = Object.keys(entrada.fichas || {}).sort(function (a, b) { return (paga(entrada.fichas[b]) ? 1 : 0) - (paga(entrada.fichas[a]) ? 1 : 0); });
  var ilegiveis = {}, carregadas = fichasDeHda(campanhaId, ids, ilegiveis);
  /* Uma delas não se lê agora: a parte dela espera no diário. Se é ela que
     paga, a das outras também. */
  var espera = Object.keys(ilegiveis).length > 0;
  if (Object.keys(ilegiveis).some(function (id) { return paga(entrada.fichas[id]); })) return { ok: true, gravadas: 0, espera: true };
  var quando = new Date().toISOString();
  var gravadas = 0;
  /* A ficha mudou entre a operação e a retomada e não paga mais o
     ponto: a entrada cai inteira (nada de benefício sem débito). */
  var falta = conferirEntradaHda(carregadas, entrada, opId);
  if (falta) return { ok: true, gravadas: 0, descartada: falta };
  for (var i = 0; i < ids.length; i++) {
    var f = carregadas[ids[i]];
    if (!f) continue;                       /* saiu da campanha: os efeitos dela caem (ou não se lê, e esperam) */
    if (RAMAHdA.jaAplicou(f.ficha.hda, opId)) continue;
    var r = RAMAHdAMesa.aplicarEfeitos(f.ficha.hda, entrada.fichas[ids[i]], { opId: opId, agora: entrada.agora || quando, historico: entrada.historico || '', autor: entrada.autor || '' });
    if (r.abortado) continue;
    f.ficha.hda = r.bloco;
    try { f.ficha.resumoHda = RAMAHdA.resumoParaMesa(f.ficha.hda); } catch (erro) { /* o painel recalcula */ }
    f.ficha.atualizadoEm = quando;
    f.registro.atualizadoEm = quando;
    f.registro.rev = (Number(f.registro.rev) || 0) + 1;
    var publicado = publicarFicha(f.registro, f.ficha, { operacao: opId });
    if (!publicado.ok) return Object.assign({ parcial: true }, publicado);
    gravadas++;
  }
  if (gravadas) marcarMesa(campanhaId, ['personagens']);
  return { ok: true, gravadas: gravadas, espera: espera };
}

function parteDeHdaPorGravar() {
  return { ok: false, erro: 'parcial', pendente: true, motivo: 'Parte das fichas não foi gravada: repita a ação (ela termina sem aplicar duas vezes).' };
}

/* Termina o diário, na ordem em que as entradas chegaram. Grava a mesa
   sem as entradas concluídas. */
function retomarDiarioHda(ctx, registro, pendentes) {
  var ids = Object.keys(pendentes).sort(function (a, b) { return String(pendentes[a].criadoEm || '').localeCompare(String(pendentes[b].criadoEm || '')); });
  var descartadas = [], terminaram = 0;
  for (var i = 0; i < ids.length; i++) {
    var r = aplicarEntradaDoDiarioHda(ctx.campanha.id, ids[i], pendentes[ids[i]]);
    if (!r.ok) return { ok: false, erro: 'parcial', pendente: true, detalhe: r.erro || '' };
    if (r.espera) continue;
    if (r.descartada) descartadas.push(r.descartada);
    delete pendentes[ids[i]];
    terminaram++;
  }
  if (!terminaram) return { ok: true, retomadas: 0 };
  var estado = RAMAHdAMesa.normalizar(lerJson(registro.dadosJson, {}));
  descartadas.forEach(function (motivo) {
    estado.registro.push({ id: 'diario-' + Utilities.getUuid().slice(0, 8), texto: ('Uma ação pendente não pôde terminar: ' + motivo).slice(0, 400), publico: false });
  });
  var feitas = lerJson(registro.opsJson, []) || [];
  var g = gravarMesaHda(ctx, registro, estado, Number(registro.rev) || 0, Array.isArray(feitas) ? feitas : [], pendentes);
  if (!g.ok) return g;
  return { ok: true, retomadas: terminaram };
}

/* Rolagem feita AQUI entra no histórico da campanha, com id derivado do
   opId: repetir a operação não cria outra linha. Rolagens ocultas do
   mestre (ou de participante oculto) ficam ocultas. */
function registrarRolagensDeHda(ctx, usuario, rolagens, opId, estado) {
  if (!rolagens || !rolagens.length) return;
  try {
    var config = lerJson(ctx.campanha.dadosJson, {});
    rolagens.forEach(function (r, i) {
      var id = ('hda-' + opId + '-' + i).slice(0, 80);
      if (acharPor(ABAS.CAMPANHA_ROLAGENS, 'id', id)) return;
      var p = RAMAHdAMesa.participante(estado, r.ator);
      var doMestre = !!p && (p.tipo === 'local' || !p.jogador);
      var oculta = r.oculta || (p && p.oculto) || (doMestre && ctx.mestre && config.rolagensMestreOcultas);
      /* O que a rolagem valeu vem do motor (limiar real, magníficos,
         automáticos, 1 que anulam) — nunca recontado aqui. */
      var faces = (r.faces || []).slice(0, 60);
      var total = typeof r.total === 'number' ? r.total : faces.filter(function (f) { return f >= 4; }).length;
      var dados = { expressao: faces.length + 'd6', rolagens: faces, natural: null, total: total, totalTexto: String(r.totalTexto || '').slice(0, 200) || undefined, selecao: null, parcelas: [], critico: false, servidor: true };
      inserir(ABAS.CAMPANHA_ROLAGENS, {
        id: id, campanhaId: ctx.campanha.id, autorUserId: usuario.id,
        personagemId: p && p.tipo === 'ficha' ? String(p.fichaId || '') : '', tipo: 'hda',
        nome: ((p ? p.nome + ' · ' : '') + String(r.nome || 'Teste')).slice(0, 160),
        visibilidade: oculta ? VIS_ROLAGEM_OCULTA : VIS_ROLAGEM_PUBLICA, criadoEm: new Date().toISOString(), dadosJson: JSON.stringify(dados),
      });
    });
    marcarMesa(ctx.campanha.id, ['rolagens'], config.rolagensLimpasEm || 0);
  } catch (erro) { /* o histórico é bônus: a operação já valeu */ }
}

function acaoHdaOperar(corpo, usuario) {
  var opId = String(corpo.opId || '');
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(opId)) return { ok: false, erro: 'dados_invalidos' };
  var op = corpo.operacao && typeof corpo.operacao === 'object' && !Array.isArray(corpo.operacao) ? corpo.operacao : null;
  if (!op) return { ok: false, erro: 'dados_invalidos' };
  var tipo = String(op.tipo || '');
  var M = RAMAHdAMesa;
  if (M.OPS_DO_MESTRE.indexOf(tipo) < 0 && M.OPS_DO_PARTICIPANTE.indexOf(tipo) < 0) return { ok: false, erro: 'dados_invalidos' };

  return comTrava(function () {
    var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;
    var foraDoSistema = exigirFerramenta(ctx, 'mesaHda');
    if (foraDoSistema) return foraDoSistema;
    if (ctx.papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };
    if (M.OPS_DO_MESTRE.indexOf(tipo) >= 0 && tipo !== 'moverParticipante' && !ctx.mestre) return { ok: false, erro: 'sem_permissao' };
    var inst = instalacaoDaMesaHda(); if (inst) return inst;

    /* 1. O diário primeiro: nada novo antes de terminar o que ficou. */
    var registro = registroDaMesaHda(ctx.campanha.id);
    var pendentes = pendentesDaMesaHda(registro);
    var eraPendente = !!pendentes[opId];
    if (Object.keys(pendentes).length) {
      var ret = retomarDiarioHda(ctx, registro, pendentes);
      if (!ret.ok) return ret;
      registro = registroDaMesaHda(ctx.campanha.id);
      pendentes = pendentesDaMesaHda(registro);
    }

    var personagens = personagensDeHda(ctx.campanha.id);
    var revAtual = registro ? Number(registro.rev) || 0 : 0;
    var feitas = registro ? (lerJson(registro.opsJson, []) || []) : [];
    if (!Array.isArray(feitas)) feitas = [];
    var estado = estadoDaMesaHda(registro, personagens);
    var papel = papelNaMesaHda(ctx, usuario, personagens);
    var ids = estado.participantes.filter(function (p) { return p.tipo === 'ficha'; }).map(function (p) { return p.fichaId; });

    /* Repetição (clique duplo, reconexão, outra aba): nada de novo. */
    if (pendentes[opId]) return parteDeHdaPorGravar();
    if (eraPendente || feitas.indexOf(opId) >= 0) {
      var cr = fichasDeHda(ctx.campanha.id, ids);
      return { ok: true, repetida: true, rev: revAtual, dados: mesaHdaParaCliente(ctx, registro, estado, papel, personagens, usuario, cr) };
    }
    var ilegiveis = {}, carregadas = fichasDeHda(ctx.campanha.id, ids, ilegiveis);

    var contexto = { fichas: {}, agora: new Date().toISOString(), rev: revAtual, opId: opId, visto: corpo.rev === undefined || corpo.rev === null ? undefined : Number(corpo.rev) };
    Object.keys(carregadas).forEach(function (id) { contexto.fichas[id] = carregadas[id].ficha.hda; });
    var r = M.aplicar(estado, contexto, op, papel, roladorDeHda);
    if (!r.ok) {
      return { ok: false, erro: r.conflito ? 'conflito' : 'dados_invalidos', motivo: r.motivo || '', precisaEscolha: !!r.precisaEscolha,
        mudou: Array.isArray(r.mudou) ? r.mudou.slice(0, 20) : undefined, estrutural: !!r.estrutural,
        refazerMagnificos: !!r.refazerMagnificos, alvoAusente: !!r.alvoAusente, faltaEscolher: r.faltaEscolher || undefined, faltaRebelde: r.faltaRebelde || undefined,
        rev: revAtual, dados: r.conflito ? mesaHdaParaCliente(ctx, registro, estado, papel, personagens, usuario, carregadas) : undefined };
    }

    var novoEstado = r.estado;
    var d = M.distribuirEfeitos(novoEstado, r.efeitos, { opId: opId, agora: contexto.agora });
    var temFichas = Object.keys(d.porFicha).length > 0;
    /* Tudo ou nada: o ponto de Herói (saldo ou 2 XP) de cada ficha é
       conferido ANTES de gravar a mesa; se não fecha, nada é gravado. */
    if (temFichas) {
      var semLer = Object.keys(d.porFicha).filter(function (id) { return ilegiveis[id]; })[0];
      if (semLer) return ilegiveis[semLer];
      var falta = conferirEntradaHda(carregadas, { fichas: d.porFicha }, opId);
      if (falta) return { ok: false, erro: 'dados_invalidos', motivo: falta, rev: revAtual };
    }
    feitas.push(opId);
    if (temFichas) pendentes[opId] = { fichas: d.porFicha, historico: String(r.historico || '').slice(0, 300), autor: String(usuario.id), agora: contexto.agora, criadoEm: contexto.agora };

    /* 2. A mesa com a entrada no diário; 3. as fichas; 4. o diário limpo. */
    var g = gravarMesaHda(ctx, registro, M.normalizar(novoEstado), revAtual, feitas, pendentes);
    if (!g.ok) return g;
    /* A mesa gravada, a ação vale e termina, agora ou pelo diário: é a hora de
       a rolagem dela entrar no histórico. */
    registrarRolagensDeHda(ctx, usuario, r.rolagens, opId, novoEstado);
    var rev = g.rev;
    if (temFichas) {
      var gf = aplicarEntradaDoDiarioHda(ctx.campanha.id, opId, pendentes[opId]);
      if (!gf.ok || gf.espera) return parteDeHdaPorGravar();
      delete pendentes[opId];
      var registroMeio = registroDaMesaHda(ctx.campanha.id);
      var g2 = gravarMesaHda(ctx, registroMeio, M.normalizar(lerJson(registroMeio.dadosJson, {})), Number(registroMeio.rev) || 0, lerJson(registroMeio.opsJson, []) || [], pendentes);
      if (!g2.ok) return g2;
      rev = g2.rev;
    }

    var registroNovo = registroDaMesaHda(ctx.campanha.id);
    var personagensNovos = personagensDeHda(ctx.campanha.id);
    var estadoNovo = estadoDaMesaHda(registroNovo, personagensNovos);
    var carregadasNovas = fichasDeHda(ctx.campanha.id, ids);
    return {
      ok: true, rev: rev,
      dados: mesaHdaParaCliente(ctx, registroNovo, estadoNovo, papel, personagensNovos, usuario, carregadasNovas),
      resultado: { resolucao: r.resolucao ? r.resolucao.id : null, rolagens: r.rolagens || [], historico: r.historico || '' },
    };
  });
}

/* =====================================================================
   O MOTOR (cópia fiel de js/hda/; não edite aqui)
   ===================================================================== */

/* >>> js/hda/catalogo.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · catálogo-base
   ---------------------------------------------------------------------
   Os dados de jogo do livro (RetroPunk, 1ª ed., 2017), descritos com
   palavras próprias e a página impressa de cada regra. Este arquivo
   abre o espaço RAMAHdACatalogo; ações (acoes.js), proezas
   (proezas.js) e personagens/criaturas/objetos (bestiario.js) somam o
   resto e chamam indexar() ao final.

   Efeitos (lidos por RAMAHdAMotor.reserva):
     tipo: "bonus" (dados) | "limiar" (modo facilita/dificulta) |
           "automatico" | "dificuldade" | "falha" | "bloqueia" |
           "atributo" (valor somado a um atributo) | "dano" | "protecao" |
           "saude"
     em: "acoes" | "reacoes" | "ambos"
     acoes: [chaves] ; escopo: "todas"|"fisica"|"mental"|"social"
     exceto: [chaves] ; contra: [chaves a que se reage]
     aplicacao: "automatico" | "condicional" (a pessoa confirma) |
                "assistido" (decisão narrativa/do mestre)
     relacao: "parametro" — vale quando o outro lado é o personagem do
              parâmetro do estado
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  K.VERSAO = 1;
  K.FONTE = {
    titulo: "Hora de Aventura: Roleplaying Game",
    editora: "RetroPunk",
    edicao: "1ª edição, agosto de 2017",
    isbn: "978-85-64156-59-3",
    paginas: "As páginas citadas são as impressas no livro.",
  };

  /* p. 19–20 */
  K.ATRIBUTOS = [
    { chave: "jeitinho", nome: "Jeitinho", pagina: 19, resumo: "Habilidade manual, engenhocas, consertos e invenções." },
    { chave: "confusao", nome: "Confusão", pagina: 19, resumo: "Brigar, lutar e se virar num combate." },
    { chave: "musculos", nome: "Músculos", pagina: 19, resumo: "Força, resistência e proezas físicas." },
    { chave: "cachola", nome: "Cachola", pagina: 19, resumo: "Conhecimento, estudo, ciência e raciocínio." },
    { chave: "contatos", nome: "Contatos", pagina: 20, resumo: "Conhecer gente, fama e influência." },
    { chave: "esperteza", nome: "Esperteza", pagina: 20, resumo: "Perceber, reagir rápido e ter jogo de cintura." },
    { chave: "falastrice", nome: "Falastrice", pagina: 20, resumo: "Lábia, trapaça, sigilo e esconder coisas." },
    { chave: "maneirice", nome: "Maneirice", pagina: 20, resumo: "Carisma, estilo, charme e arte." },
    { chave: "teimosia", nome: "Teimosia", pagina: 20, resumo: "Força de vontade, coragem e magia." },
  ];

  K.TIPOS_DE_ACAO = {
    fisica: { nome: "Física" },
    mental: { nome: "Mental" },
    social: { nome: "Social" },
  };

  /* p. 70, 125–126: tamanho não ocupa espaço de estado. Os números estão
     em RAMAHdAMotor.TAMANHOS. */
  K.TAMANHOS = [
    { chave: "diminuto", nome: "Diminuto", pagina: 125, resumo: "+2 em espreitar, esconder, esquivar e roubar; −2 em lançar, levantar, bloquear, quebrar, saltar e prender; −2 de saúde (figurante: 0); um turno inteiro para mover uma área." },
    { chave: "pequeno", nome: "Pequeno", pagina: 125, resumo: "+1 em espreitar, esconder, esquivar e roubar; −1 em lançar, levantar, bloquear, quebrar, saltar e prender; −1 de saúde (figurante: 0)." },
    { chave: "medio", nome: "Médio", pagina: 125, resumo: "O tamanho de referência: sem modificadores." },
    { chave: "grande", nome: "Grande", pagina: 126, resumo: "−1 em espreitar, esconder, esquivar e roubar; +1 em lançar, levantar, bloquear, quebrar, saltar e prender; +1 de saúde." },
    { chave: "gigante", nome: "Gigante", pagina: 126, resumo: "−2 em espreitar, esconder, esquivar e roubar; +2 em lançar, levantar, bloquear, quebrar, saltar e prender; +2 de saúde; uma área a mais ao se mover." },
  ];
  /* Ações afetadas pelo tamanho (p. 125–126). "Submeter" da tabela do
     livro não é uma ação da lista: lido como prender (interpretação). */
  K.ACOES_DE_FURTIVIDADE = ["espreitar", "esconder", "esquivar", "roubar"];
  K.ACOES_DE_FORCA = ["lancar", "levantar", "bloquear", "quebrar", "saltar", "prender"];

  /* p. 118–124. ignora/cancela: { chave, param: "mesmo"|"outro", exceto } */
  function E(chave, nome, pagina, extra) { return Object.assign({ chave: chave, nome: nome, pagina: pagina, parametro: null, efeitos: [], ignora: [], cancela: [] }, extra); }
  function c(chave, param) { return param ? { chave: chave, param: param } : { chave: chave }; }
  var VISAO = ["buscar", "fichar", "imitar", "perceber", "rastrear"];
  var PERNAS = ["correr", "saltar", "escalar"];
  var FORCA_FISICA = ["correr", "saltar", "escalar", "levantar", "empurrar", "quebrar", "prender", "soltar-se", "nadar", "lancar", "bloquear"];
  var MENTE_SOCIAL = ["assustado", "aturdido", "cansado", "concentrado", "credulo", "confuso", "para-baixo", "decepcionado", "deslumbrado", "enamorado", "furioso", "impressionado", "inspirado", "escondido", "surpreso"];

  K.ESTADOS = [
    E("queimando", "Queimando", 118, {
      resumo: "Envolto em chamas: −2 em todas as ações e 1 nível de saúde por turno. Sai com soltar-se dificuldade 1 (rolar no chão). Num ataque, um magnífico pode pôr o alvo queimando por 1 turno (cada magnífico a mais: +1 turno).",
      efeitos: [{ tipo: "bonus", valor: -2, em: "acoes" }],
      porTurno: { dano: 1, tipoDeDano: "fogo" }, soltar: 1,
      cancela: [c("congelado")],
    }),
    E("assustado", "Assustado", 118, {
      parametro: "fonte",
      resumo: "Com medo de algo presente: nas ações, só 5 e 6 são sucesso; reações normais. Some se a fonte do medo sai ou é vencida.",
      efeitos: [{ tipo: "limiar", modo: "dificulta", em: "acoes" }],
      cancela: [c("cansado"), c("furioso"), c("inspirado")],
    }),
    E("aturdido", "Aturdido", 118, {
      resumo: "Sentidos embotados: −1 em todas as ações.",
      efeitos: [{ tipo: "bonus", valor: -1, em: "acoes" }],
      ignora: [c("concentrado")], cancela: [c("concentrado"), c("inspirado")],
    }),
    E("cansado", "Cansado", 118, {
      resumo: "No limite: uma ação OU um movimento por turno; só 5 e 6 são sucesso em ações e reações. Uma cena de sono tranquilo tira o cansaço não mágico.",
      efeitos: [{ tipo: "limiar", modo: "dificulta", em: "ambos" }],
      turno: "acaoOuMovimento",
      cancela: [c("concentrado"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("cegado", "Cegado", 119, {
      resumo: "Falha automática em buscar, fichar, imitar, perceber ou rastrear pela visão; +1 de dificuldade quando a visão importa (atacar, investigar, correr...).",
      efeitos: [
        { tipo: "falha", acoes: VISAO, aplicacao: "condicional", padrao: true, condicao: "depende da visão" },
        { tipo: "dificuldade", valor: 1, exceto: VISAO, aplicacao: "condicional", condicao: "a visão importa nesta ação" },
      ],
      cancela: [c("concentrado")],
    }),
    E("mancando", "Mancando", 119, {
      resumo: "Precisa dos dois movimentos para mudar de área; +1 de dificuldade em correr, saltar, escalar e ações que usem as pernas.",
      efeitos: [
        { tipo: "dificuldade", valor: 1, acoes: PERNAS },
        { tipo: "dificuldade", valor: 1, exceto: PERNAS, aplicacao: "condicional", condicao: "a ação usa as pernas" },
      ],
      movimento: "doisPorArea",
    }),
    E("concentrado", "Concentrado", 119, {
      parametro: "tarefa",
      resumo: "Fixo num uso concreto de uma ação: repete uma vez todas as falhas nesse uso; −2 (mínimo 0) nas demais ações.",
      efeitos: [{ tipo: "concentrado" }],
      cancela: [c("aturdido"), c("cansado"), c("concentrado", "outro"), c("confuso"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("confuso", "Confuso", 119, {
      resumo: "−1 nas ações sociais e mentais e nas reações a ações sociais.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "social" },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "mental" },
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social" },
      ],
      cancela: [c("concentrado"), c("inspirado")],
    }),
    E("congelado", "Congelado", 120, {
      resumo: "Estátua de gelo: sem movimentos, ações físicas (exceto soltar-se) e sociais; sem reações a ações físicas. Soltar-se dificuldade 2. Receber queimando: ignora o fogo, mas descongela.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica", exceto: ["soltar-se"] },
        { tipo: "bloqueia", em: "acoes", escopo: "social" },
        { tipo: "bloqueia", em: "reacoes", escopo: "fisica" },
      ],
      movimento: "nenhum", soltar: 2,
      ignora: [{ chave: "queimando", descartaEste: true }], cancela: [c("queimando")],
    }),
    E("credulo", "Crédulo", 120, {
      parametro: "personagem",
      resumo: "Confia num personagem: −1 (mínimo 0) nas reações às ações sociais dele. Se for traído, vira decepcionado com ele.",
      efeitos: [{ tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro", minimoZero: true, intensidade: true }],
      cancela: [c("assustado"), c("decepcionado", "mesmo")],
    }),
    E("para-baixo", "Para baixo", 120, {
      resumo: "Desanimado: não gasta pontos de Herói, e cada 1 nos dados anula um sucesso normal (magníficos não).",
      efeitos: [{ tipo: "paraBaixo" }], semPH: true,
      cancela: [c("concentrado"), c("furioso"), c("inspirado")],
    }),
    E("decepcionado", "Decepcionado", 121, {
      parametro: "personagem",
      resumo: "Desconfia de um personagem: +1 nas reações às ações sociais dele. Some se ficar crédulo com ele.",
      efeitos: [{ tipo: "bonus", valor: 1, em: "reacoes", escopo: "social", relacao: "parametro" }],
      cancela: [c("credulo", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "mesmo")],
    }),
    E("deslumbrado", "Deslumbrado", 121, {
      parametro: "personagem",
      resumo: "Cativado por alguém: −1 nas reações às ações sociais dele e −1 em ações sem relação com ele.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro" },
        { tipo: "bonus", valor: -1, em: "acoes", aplicacao: "condicional", condicao: "a ação não tem relação com quem deslumbra" },
      ],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "outro")],
    }),
    E("empanturrado", "Empanturrado", 121, {
      resumo: "Estufado: −2 em engolir e −1 nas demais ações e reações físicas.",
      efeitos: [
        { tipo: "bonus", valor: -2, em: "acoes", acoes: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "fisica", exceto: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "fisica" },
      ],
      ignora: [c("esfomeado")], cancela: [c("esfomeado")],
    }),
    E("enamorado", "Enamorado", 121, {
      parametro: "personagem",
      resumo: "Faz tudo para agradar alguém: −2 nas reações às ações sociais dele; +1 nas ações para protegê-lo.",
      efeitos: [
        { tipo: "bonus", valor: -2, em: "reacoes", escopo: "social", relacao: "parametro" },
        { tipo: "bonus", valor: 1, em: "acoes", aplicacao: "condicional", condicao: "a ação protege quem você ama" },
      ],
      ignora: [c("deslumbrado", "mesmo")],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo"), c("deslumbrado", "mesmo"), c("enamorado", "outro")],
    }),
    E("ensurdecido", "Ensurdecido", 122, {
      resumo: "Falha automática em buscar, fichar, imitar, perceber ou rastrear pela audição; +1 de dificuldade quando ouvir importa (cantar, convencer, impressionar...).",
      efeitos: [
        { tipo: "falha", acoes: VISAO, aplicacao: "condicional", condicao: "depende da audição" },
        { tipo: "dificuldade", valor: 1, aplicacao: "condicional", condicao: "a audição importa nesta ação" },
      ],
      cancela: [c("concentrado")],
    }),
    E("enfeiticado", "Enfeitiçado", 122, {
      parametro: "acao",
      resumo: "Repete a cada turno a mesma ação física escolhida por quem enfeitiçou.",
      efeitos: [{ tipo: "obrigacao", aplicacao: "assistido" }],
      cancela: [c("concentrado"), c("inspirado")],
    }),
    E("esfomeado", "Esfomeado", 122, {
      resumo: "+2 em engolir; −1 nas demais ações físicas.",
      efeitos: [
        { tipo: "bonus", valor: 2, em: "acoes", acoes: ["engolir"] },
        { tipo: "bonus", valor: -1, em: "acoes", escopo: "fisica", exceto: ["engolir"] },
      ],
    }),
    E("furioso", "Furioso", 122, {
      resumo: "+1 de dano em ataques corpo a corpo e +1 em Músculos nas ações de força física; −1 em todas as demais ações.",
      efeitos: [
        { tipo: "bonus", valor: 1, em: "acoes", acoes: FORCA_FISICA, atributos: ["musculos"] },
        { tipo: "bonus", valor: -1, em: "acoes", exceto: FORCA_FISICA.concat(["atacar"]) },
        { tipo: "dano", valor: 1, acoes: ["atacar"], aplicacao: "condicional", padrao: true, condicao: "ataque corpo a corpo" },
      ],
      ignora: [c("escondido")],
      cancela: [c("aturdido"), c("cansado"), c("concentrado"), c("para-baixo"), c("inspirado"), c("escondido")],
    }),
    E("impressionado", "Impressionado", 122, {
      parametro: "personagem",
      resumo: "Marcado por alguém: −1 nas reações às ações sociais dele e −1 nas ações que o tenham como alvo.",
      efeitos: [
        { tipo: "bonus", valor: -1, em: "reacoes", escopo: "social", relacao: "parametro", intensidade: true },
        { tipo: "bonus", valor: -1, em: "acoes", relacao: "parametro", intensidade: true },
      ],
      cancela: [c("credulo", "mesmo"), c("decepcionado", "mesmo")],
    }),
    E("inconsciente", "Inconsciente", 123, {
      resumo: "Fora de combate: não se move, não age, não reage; imune a ações sociais.",
      efeitos: [{ tipo: "bloqueia", em: "ambos" }],
      foraDeCombate: true, imune: ["social"], movimento: "nenhum",
      ignora: [{ chave: "*", exceto: ["morto"] }],
      cancela: [c("aturdido"), c("cansado"), c("concentrado"), c("confuso"), c("furioso"), c("inspirado"), c("surpreso")],
    }),
    E("imobilizado", "Imobilizado", 123, {
      parametro: "captor",
      resumo: "Preso: sem ações físicas (exceto soltar-se) e sem movimentos; −2 nas reações a ações físicas; amordaçado: −2 nas ações sociais.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica", exceto: ["soltar-se"] },
        { tipo: "bonus", valor: -2, em: "reacoes", escopo: "fisica" },
        { tipo: "bonus", valor: -2, em: "acoes", escopo: "social", aplicacao: "condicional", condicao: "amordaçado" },
      ],
      movimento: "nenhum",
    }),
    E("inspirado", "Inspirado", 123, {
      parametro: "tarefa",
      resumo: "+1 (ou mais, se especialmente inspirado) na ação da tarefa escolhida.",
      efeitos: [{ tipo: "bonus", valor: 1, em: "acoes", aplicacao: "condicional", padrao: false, condicao: "a ação cumpre a tarefa da inspiração", intensidade: true }],
      cancela: [c("assustado"), c("aturdido"), c("cansado"), c("concentrado"), c("para-baixo"), c("furioso"), c("inspirado", "outro"), c("surpreso")],
    }),
    E("miolo-mole", "Miolo mole", 123, {
      resumo: "Cérebro frito: sem ações mentais e sociais; imune a ações mentais e sociais.",
      efeitos: [{ tipo: "bloqueia", em: "acoes", escopo: "mental" }, { tipo: "bloqueia", em: "acoes", escopo: "social" }],
      imune: ["mental", "social"],
      ignora: MENTE_SOCIAL.map(function (k) { return c(k); }), cancela: MENTE_SOCIAL.map(function (k) { return c(k); }),
    }),
    E("morto", "Morto", 123, {
      resumo: "Foi para a Terra dos Mortos; só volta se alguém convencer a Morte.",
      efeitos: [{ tipo: "bloqueia", em: "ambos" }], foraDeCombate: true, movimento: "nenhum",
      ignora: [{ chave: "*" }], cancela: [{ chave: "*" }],
    }),
    E("escondido", "Escondido", 124, {
      resumo: "Só pode ser alvo de buscar. Falhar numa ação que permita reação revela o esconderijo.",
      efeitos: [], alvoSo: ["buscar"],
    }),
    E("paralisado", "Paralisado", 124, {
      resumo: "Imóvel como estátua: sem movimentos, ações físicas e sociais; sem reações a ações físicas.",
      efeitos: [
        { tipo: "bloqueia", em: "acoes", escopo: "fisica" },
        { tipo: "bloqueia", em: "acoes", escopo: "social" },
        { tipo: "bloqueia", em: "reacoes", escopo: "fisica" },
      ],
      movimento: "nenhum",
    }),
    E("doente", "Doente", 124, {
      resumo: "−2 em todas as ações e reações.",
      efeitos: [{ tipo: "bonus", valor: -2, em: "ambos" }],
      ignora: [c("concentrado"), c("empanturrado"), c("furioso")], cancela: [c("concentrado"), c("empanturrado"), c("furioso")],
    }),
    E("esquisitao", "Esquisitão", 124, {
      resumo: "Incômodo para os outros: −2 nas ações sociais; +1 nas reações a ações sociais.",
      efeitos: [{ tipo: "bonus", valor: -2, em: "acoes", escopo: "social" }, { tipo: "bonus", valor: 1, em: "reacoes", escopo: "social" }],
    }),
    E("surpreso", "Surpreso", 124, {
      resumo: "Sem ação neste turno (o movimento continua); −1 nas reações físicas.",
      efeitos: [{ tipo: "bloqueia", em: "acoes" }, { tipo: "bonus", valor: -1, em: "reacoes", escopo: "fisica" }],
      turno: "semAcao",
      cancela: [c("concentrado")],
    }),
  ];
  /* Estados de saída de combate e sequelas oferecidos ao fim da cena (p. 75). */
  K.FORA_DE_COMBATE = ["inconsciente", "congelado", "paralisado", "miolo-mole", "morto"];
  K.SEQUELAS = ["doente", "cegado", "aturdido", "mancando", "ensurdecido", "esquisitao", "para-baixo", "cansado"];

  /* p. 26–28. Só heróis e personagens principais têm defeito. */
  K.DEFEITOS = [
    { chave: "compulsao", nome: "Compulsão", pagina: 26, parametro: "O comportamento compulsivo",
      gatilho: "Surge a chance de ceder à compulsão.",
      consequencia: "Concentrado na compulsão durante a cena até realizá-la (uma vez por história); se for impedido, furioso por uma cena.",
      enfrentamento: "Ignorar a compulsão para ajudar alguém ou fazer algo heroico.",
      ph: 1, estados: [{ chave: "concentrado", duracao: { tipo: "cena" } }, { chave: "furioso", duracao: { tipo: "cena" }, quando: "impedido" }] },
    { chave: "dependencia", nome: "Dependência", pagina: 26, parametro: "Do que depende",
      gatilho: "Passar um dia (ou uma história) sem se expor ao que depende.",
      consequencia: "Perde um nível de saúde.",
      enfrentamento: "Renunciar à dependência por um bem maior.", ph: 1, dano: 1 },
    { chave: "ilusao", nome: "Ilusão", pagina: 26, parametro: "A crença falsa e importante",
      gatilho: "Algo contradiz a ilusão.",
      consequencia: "Confuso por uma cena; na cena seguinte já racionalizou tudo.",
      enfrentamento: "Enfrentar a ilusão para evitar que outros sofram.", ph: 1, estados: [{ chave: "confuso", duracao: { tipo: "cena" } }] },
    { chave: "incompetencia", nome: "Incompetência", pagina: 27, parametro: "A ação", parametroAcao: true,
      gatilho: "Fazer a ação escolhida.",
      consequencia: "Nessa ação lança só 1 dado e só tem sucesso com 5 ou 6.",
      enfrentamento: "Arriscar-se fazendo a ação para ajudar ou fazer o bem.", ph: 1, regra: "incompetencia" },
    { chave: "medo", nome: "Medo", pagina: 27, parametro: "Do que tem medo",
      gatilho: "O objeto do medo está presente.",
      consequencia: "Fica assustado; magníficos de ações contra ele podem deixá-lo paralisado por 1 turno.",
      enfrentamento: "Enfrentar o medo para salvar alguém ou fazer o que é justo.", ph: 1, estados: [{ chave: "assustado", duracao: { tipo: "indefinido" }, quando: "presente" }] },
    { chave: "obrigacao", nome: "Obrigação", pagina: 27, parametro: "O código, juramento ou compromisso",
      gatilho: "Deixar de cumprir a obrigação.",
      consequencia: "Para baixo, perde todos os pontos de Herói e não ganha mais nem sai do estado até compensar.",
      enfrentamento: "Cumprir a obrigação e se meter em sérios apuros, ou quebrá-la por um bem maior.", ph: 1, regra: "obrigacao" },
    { chave: "vulnerabilidade", nome: "Vulnerabilidade", pagina: 28, parametro: "A substância ou circunstância",
      gatilho: "Exposição à vulnerabilidade.",
      consequencia: "Segurar dificuldade 1; perde um nível de saúde se falhar.",
      enfrentamento: "Ferir-se pela vulnerabilidade num ato heroico.", ph: 1, regra: "vulnerabilidade" },
    { chave: "suscetivel", nome: "Suscetível", pagina: 28, parametro: "O tipo de ação", parametroAcao: true,
      gatilho: "Reagir à ação a que é suscetível.",
      consequencia: "Nessas reações lança só 1 dado e só tem sucesso com 5 ou 6.",
      enfrentamento: "A suscetibilidade complica algo nobre ou heroico.", ph: 1, regra: "suscetivel" },
    { chave: "personalizado", nome: "Personalizado", pagina: 26, parametro: "Descrição",
      gatilho: "Combinado com o mestre.", consequencia: "Combinada com o mestre.", enfrentamento: "Combinado com o mestre.", ph: 1 },
  ];

  /* p. 76–78 */
  function arma(chave, nome, grupo, acao, reacao, maos, alcance, extra) {
    return Object.assign({ chave: chave, nome: nome, tipo: "arma", grupo: grupo, pagina: 77, acao: acao, reacao: reacao, maos: maos, alcance: alcance,
      acoes: grupo === "arremesso" ? ["lancar"] : ["atacar"], reacaoContra: ["atacar"] }, extra);
  }
  K.ARMAS = [
    arma("espada", "Espada", "corpo", 1, 1, 1, "C/C"),
    arma("espada-pesada", "Espada pesada", "corpo", 2, 1, 2, "C/C"),
    arma("nunchaku", "Nunchaku", "corpo", 1, 0, 2, "C/C"),
    arma("machado", "Machado", "corpo", 2, 0, 1, "C/C"),
    arma("machado-grande", "Machado grande", "corpo", 3, 0, 2, "C/C"),
    arma("faca", "Faca", "corpo", 1, 0, 1, "C/C"),
    arma("escudo-pequeno", "Escudo pequeno", "escudo", 0, 1, 1, "C/C", { reacaoContra: ["atacar", "lancar"] }),
    arma("escudo-grande", "Escudo grande", "escudo", 0, 2, 1, "C/C", { reacaoContra: ["atacar", "lancar"] }),
    arma("faca-arremesso", "Faca (arremesso)", "arremesso", 1, 0, 1, "1 área"),
    arma("shuriken", "Shuriken", "arremesso", 1, 0, 1, "1 área"),
    arma("dardo", "Dardo", "arremesso", 2, 0, 1, "1 área"),
    arma("funda", "Funda", "distancia", 0, 0, 1, "1 área"),
    arma("arco-curto", "Arco curto", "distancia", 1, 0, 1, "1 área"),
    arma("arco-longo", "Arco longo", "distancia", 2, 0, 1, "1 área"),
    arma("pistola-laser", "Pistola laser", "distancia", 1, 0, 1, "2 áreas"),
    arma("rifle-laser", "Rifle laser", "distancia", 2, 0, 2, "2 áreas"),
  ];
  K.ARMADURAS = [
    { chave: "armadura-leve", nome: "Armadura leve", tipo: "armadura", pagina: 78, reacao: 1, reacaoContra: ["atacar", "lancar"], protecao: 0, penalidade: 0, resumo: "+1 nas reações contra atacar e lançar." },
    { chave: "armadura-media", nome: "Armadura média", tipo: "armadura", pagina: 78, reacao: 0, protecao: 1, protegeContra: ["atacar", "lancar"], penalidade: 1, resumo: "−1 no dano de atacar e lançar; −1 nas ações físicas." },
    { chave: "armadura-pesada", nome: "Armadura pesada", tipo: "armadura", pagina: 78, reacao: 0, protecao: 2, protegeContra: ["atacar", "lancar"], penalidade: 2, resumo: "−2 no dano de atacar e lançar; −2 nas ações físicas." },
    { chave: "capacete", nome: "Capacete", tipo: "capacete", pagina: 78, protecao: 1, protegeContra: ["atacar", "lancar"], penalidadeSentidos: 1, resumo: "Protege 1 nível; −1 em buscar e perceber e nas reações contra espreitar e esconder." },
    { chave: "elmo", nome: "Elmo", tipo: "capacete", pagina: 78, protecao: 2, protegeContra: ["atacar", "lancar"], penalidadeSentidos: 2, resumo: "Protege 2 níveis; −2 em buscar e perceber e nas reações contra espreitar e esconder." },
  ];
  K.FERRAMENTAS = [
    { chave: "ferramenta", nome: "Ferramenta", tipo: "ferramenta", pagina: 76, bonus: 1, resumo: "+1 num uso de uma ação (o mestre pode valer em reações)." },
    { chave: "ferramenta-boa", nome: "Ferramenta muito boa", tipo: "ferramenta", pagina: 76, bonus: 2, resumo: "+2, ou +1 em vários usos." },
    { chave: "artefato-mitico", nome: "Artefato mítico", tipo: "ferramenta", pagina: 76, bonus: 3, resumo: "Até +3." },
  ];
  /* p. 29: objetos iniciais */
  K.EQUIPAMENTO_INICIAL = {
    pagina: 29,
    padrao: "Um objeto para cada atributo em destaque, cada um com +1 nas ações apropriadas daquele atributo.",
    alternativa: "Trocar todos por um único objeto com +2 num dos atributos em destaque.",
    narrativos: "Objetos narrativos sem bônus, combinados com o mestre.",
  };

  /* p. 82–90 */
  K.ESCOLAS = [
    { chave: "ar", nome: "Ar", pagina: 86, estados: ["credulo", "deslumbrado"], oposta: "rocha", resumo: "Ventos, tempestades, velocidade, arco-íris e luzes; lançar raios, voar e mudar cores." },
    { chave: "dimensional", nome: "Dimensional", pagina: 86, estados: ["impressionado", "escondido"], oposta: "mental", resumo: "Mudar forma e tamanho, teletransporte, invisibilidade, intangibilidade, invocar ou visitar outras dimensões." },
    { chave: "fogo", nome: "Fogo", pagina: 86, estados: ["queimando"], oposta: "gelo", resumo: "Criar e manipular chamas, voar envolto em fogo, esquentar as coisas." },
    { chave: "gelo", nome: "Gelo", pagina: 86, estados: ["congelado"], oposta: "fogo", resumo: "Baixar a temperatura, nevascas, água e tudo que o frio faz com ela." },
    { chave: "mental", nome: "Mental", pagina: 86, estados: ["concentrado", "confuso", "enfeiticado"], oposta: "dimensional", resumo: "Ilusões, controlar os outros, telecinese, telepatia, ler mentes, ficar mais esperto." },
    { chave: "morte", nome: "Morte", pagina: 87, estados: ["assustado", "doente"], oposta: "vida", resumo: "Demônios, mortos-vivos, transformações horrendas, pragas, doenças e fantasmas." },
    { chave: "rocha", nome: "Rocha", pagina: 87, estados: ["paralisado"], oposta: "ar", resumo: "Cristais, pedra, areia, vidro e minerais; petrificar, ficar duro como rocha, poderes das gemas." },
    { chave: "vida", nome: "Vida", pagina: 87, estados: ["aturdido", "inspirado"], oposta: "morte", resumo: "Animais e plantas, alterar corpos, curar, ficar mais forte e a natureza em geral." },
  ];

  /* p. 88–89 */
  K.NIVEIS_DE_ENCANTAMENTO = [
    { nivel: 0, pagina: 88, resumo: "Truque cosmético, sem regra de jogo. Sem custo, mas ainda é uma ação de dificuldade 0." },
    { nivel: 1, pagina: 88, resumo: "Equivale a uma ação, ou a uma proeza normal por uma cena. Um magnífico pode pôr um estado da escola no alvo." },
    { nivel: 2, pagina: 88, resumo: "Uma ação com um modificador, ou uma proeza poderosa (ou normal em dobro) por uma cena. Um magnífico põe um estado da escola além de outro efeito." },
    { nivel: 3, pagina: 89, resumo: "Dois modificadores (o mesmo duas vezes transforma o dobro em triplo, não em quádruplo), ou proeza normal em triplo / poderosa em dobro por uma cena." },
  ];
  K.MODIFICADORES_DE_ENCANTAMENTO = [
    { chave: "efeito-maior", nome: "Efeito maior", resumo: "O efeito dobra, inclusive o dos magníficos (no nível 3, repetido: triplo)." },
    { chave: "instantaneo", nome: "Instantâneo", resumo: "Uma ação de cena passa a levar um turno." },
    { chave: "duracao-maior", nome: "Duração maior", resumo: "A duração sobe um passo na escada do tempo." },
    { chave: "mais-alvos", nome: "Mais alvos", resumo: "Dois alvos, e cada magnífico dobra os alvos (no nível 3, repetido: três alvos e triplica)." },
    { chave: "area", nome: "Área", resumo: "Afeta todos de uma área." },
    { chave: "mais-alcance", nome: "Mais alcance", resumo: "Alcance ou área em dobro." },
  ];
  K.REGRA_PH_ENCANTAMENTO = { pagina: 88, resumo: "Imitar uma proeza que custa ponto de Herói mantém o custo, a não ser que o nível suba um." };
  K.FOCO = { pagina: 83, resumo: "Objeto mágico obrigatório para conjurar; não se destrói por meios mundanos; se for tirado, o mago fica sem magia até recuperá-lo. Não dá bônus e não é ferramenta." };
  K.POCOES = { pagina: 90, resumo: "Preparar: cozinhar com Teimosia, dificuldade nível + 1, só encantamentos da escola de quem prepara; quem prepara paga o custo (magníficos reduzem). Usar: quem bebe faz a conjuração com a Teimosia anotada na poção e paga o custo dela." };

  /* p. 80–81 */
  K.GANHOS_DE_PH = [
    { chave: "defeito", nome: "Enfrentar o defeito", pagina: 81 },
    { chave: "sacrificio", nome: "Sacrifício", pagina: 81 },
    { chave: "ajuda", nome: "Ajuda de outro jogador", pagina: 81, resumo: "Outro jogador passa 1 ponto dele, com a aprovação do mestre." },
    { chave: "estado-gratuito", nome: "Estado gratuito", pagina: 81, resumo: "Jogador e mestre combinam um estado por uma cena; a personagem ganha 1 ponto." },
    { chave: "xp", nome: "Comprado com 2 XP", pagina: 92, resumo: "Para usar na hora." },
    { chave: "proeza", nome: "Proeza", pagina: 32 },
    { chave: "mestre", nome: "Personagem do mestre (p. 212)", pagina: 212 },
    { chave: "ajuste", nome: "Ajuste manual", pagina: 80 },
  ];

  /* p. 90–93 */
  K.XP = {
    pagina: 90,
    criterios: [
      { chave: "divertiu", nome: "Se divertiu", pagina: 91 },
      { chave: "interpretou", nome: "Interpretou", pagina: 91 },
      { chave: "divertiuOutros", nome: "Divertiu os outros", pagina: 91 },
      { chave: "heroico", nome: "Foi heroico", pagina: 91 },
    ],
    resumoCriterios: "Cada parágrafo vale 1 ponto só se as três perguntas dele tiverem resposta sim; o mestre dá mais 2 (mais divertido e maior contribuição), que podem ir para a mesma pessoa.",
    compras: [
      { chave: "phInstantaneo", nome: "Ponto de Herói instantâneo", custo: 2, resumo: "Para usar imediatamente." },
      { chave: "trocarProeza", nome: "Trocar uma proeza", custo: 10, resumo: "Por outra da mesma potência (normal por normal, poderosa por poderosa); ser mágica não importa." },
      { chave: "proezaPoderosa", nome: "Normal → poderosa", custo: 20, resumo: "Troca uma proeza normal por uma poderosa, sem precisar de espaço." },
      { chave: "novaProeza", nome: "Nova proeza normal", custo: 30, resumo: "Acrescenta uma proeza normal." },
      { chave: "atributo", nome: "+1 num atributo em destaque", custo: 50, resumo: "Não dá proeza nova." },
      { chave: "novoAtributo", nome: "Novo atributo em destaque", custo: 100, resumo: "O atributo passa a 3, com uma proeza normal ou mágica (não poderosa), se o mestre aprovar." },
    ],
  };

  K.ACOES = K.ACOES || [];
  K.PROEZAS = K.PROEZAS || [];
  K.PERSONAGENS = K.PERSONAGENS || [];
  K.CRIATURAS = K.CRIATURAS || [];
  K.OBJETOS = K.OBJETOS || [];

  function porChave(lista) { var m = {}; (lista || []).forEach(function (x) { m[x.chave] = x; }); return m; }
  K.indexar = function () {
    K.ATRIBUTO_POR_CHAVE = porChave(K.ATRIBUTOS);
    K.ESTADO_POR_CHAVE = porChave(K.ESTADOS);
    K.TAMANHO_POR_CHAVE = porChave(K.TAMANHOS);
    K.DEFEITO_POR_CHAVE = porChave(K.DEFEITOS);
    K.ARMA_POR_CHAVE = porChave(K.ARMAS);
    K.ARMADURA_POR_CHAVE = porChave(K.ARMADURAS);
    K.FERRAMENTA_POR_CHAVE = porChave(K.FERRAMENTAS);
    K.ESCOLA_POR_CHAVE = porChave(K.ESCOLAS);
    K.ACAO_POR_CHAVE = porChave(K.ACOES);
    K.PROEZA_POR_CHAVE = porChave(K.PROEZAS);
    K.PERSONAGEM_POR_CHAVE = porChave(K.PERSONAGENS);
    K.CRIATURA_POR_CHAVE = porChave(K.CRIATURAS);
    K.OBJETO_POR_CHAVE = porChave(K.OBJETOS);
    return K;
  };
  K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/catalogo.js */

/* >>> js/hda/acoes.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · as ações (p. 94–117)
   ---------------------------------------------------------------------
   As 48 ações da lista do livro, descritas com palavras próprias:
   tipo, atributo, reação, cooperação, duração de cena, dificuldades,
   efeito do sucesso, usos dos magníficos e o que o R.A.M.A. aplica
   sozinho.

   efeito / falha / magnificos[].efeito (aplicados na resolução):
     alvo: "alvo" (padrão)           quem sofre o teste: os alvos dele. Sem
                                     alvo registrado, o efeito fica para a
                                     mesa — nunca para o autor
           "si"                      o autor
           "outro"                   gente escolhida na hora de destinar
                                     (quem viu o salto, quem segurava...)
           "comensais" | "todos"     cada alvo do teste (come, ouve)
     dosAlvos: true                  o "outro" sai dos alvos do teste, se há
     incluiAutor: true               o "outro" pode ser o próprio autor
     varios: true                    o "outro" aceita mais de uma pessoa
     quantos: "metade" | "todos"     parte dos alvos do teste (comensais)
     dano: n                         níveis de dano (passa pela proteção)
     cura: n                         níveis recuperados
     estado: { chave | escolha: [chaves], duracao, parametro }
     duracao: {...}                  muda a duração do estado do sucesso
     intensidade: n                  soma ao modificador do estado (de:
                                     o estado que outra opção dá)
     cenaSeguinte: true              o estado alcança a cena seguinte
     turnos: n                       +n turnos no estado do sucesso
     remover: [chaves] | "escolher"  tira estados (magico: só os mágicos)
     marcador: { chave, dificuldade } marca do personagem (esquiva)
     item: { bonus, duracao }        objeto temporário (equipar-se)
     narrativo: true                 o resultado é narrado (assistido)
     opcional: { chave, texto, padrao, senao }
                                     o estado do sucesso só vale se a
                                     pessoa confirmar a condição do livro
   emMim: true | "chave de proeza"   o livro deixa escolher a si mesmo
   magnificos[]: { custo, texto, efeito, grupo (exclusivos entre si),
                   repetivel, condicao }
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  var T1 = { tipo: "turnos", restante: 1 }, T3 = { tipo: "turnos", restante: 3 }, CENA = { tipo: "cena" }, HIST = { tipo: "historia" }, SEMPRE = { tipo: "indefinido" };

  /* [M] três turnos, [M][M] esta cena, [M][M][M] esta aventura. */
  var ESCADA = [
    { custo: 1, texto: "Duração de 3 turnos", grupo: "duracao", efeito: { duracao: T3 } },
    { custo: 2, texto: "Duração: esta cena", grupo: "duracao", efeito: { duracao: CENA } },
    { custo: 3, texto: "Duração: esta aventura", grupo: "duracao", efeito: { duracao: HIST } },
  ];
  function escadaComEstado(chave) {
    return [
      { custo: 1, texto: "3 turnos", grupo: "duracao", efeito: { estado: { chave: chave, duracao: T3, parametro: "ator" } } },
      { custo: 2, texto: "Esta cena", grupo: "duracao", efeito: { estado: { chave: chave, duracao: CENA, parametro: "ator" } } },
      { custo: 3, texto: "Esta aventura", grupo: "duracao", efeito: { estado: { chave: chave, duracao: HIST, parametro: "ator" } } },
    ];
  }
  var ATORDOAR = ["aturdido", "cegado", "mancando"], PRATO = ["empanturrado", "impressionado", "doente"];
  var GOLPES = [
    { custo: 1, texto: "+1 nível de dano", repetivel: true, efeito: { dano: 1 } },
    { custo: 1, texto: "Aturdido, cegado ou mancando por 1 turno", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: T1 } } },
    { custo: 2, texto: "Aturdido, cegado ou mancando por 3 turnos", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: T3 } } },
    { custo: 2, texto: "Imobilizado (arma apropriada, como um chicote)", grupo: "imobilizar", condicao: "arma apropriada", efeito: { estado: { chave: "imobilizado", duracao: SEMPRE } } },
    { custo: 3, texto: "Aturdido, cegado ou mancando pelo resto da cena", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: CENA } } },
    { custo: 4, texto: "Aturdido, cegado ou mancando pelo resto da história", grupo: "golpe", efeito: { estado: { escolha: ATORDOAR, duracao: HIST } } },
  ];
  var TOMBO = [
    { custo: 1, texto: "Aturdido por 1 turno", grupo: "tombo", efeito: { estado: { chave: "aturdido", duracao: T1 } } },
    { custo: 2, texto: "1 nível de dano", grupo: "tombo", efeito: { dano: 1 } },
    { custo: 3, texto: "Aturdido por 3 turnos", grupo: "tombo", efeito: { estado: { chave: "aturdido", duracao: T3 } } },
    { custo: 4, texto: "2 níveis de dano", grupo: "tombo", efeito: { dano: 2 } },
  ];
  /* Cada [M]: um personagem com um estado apropriado por 1 turno; cada
     [M] a mais afeta outro ou soma 1 turno. */
  function plateia(estados) {
    return [{ custo: 1, texto: "Um personagem fica " + estados.join(" ou ") + " por 1 turno (cada [M] a mais: outro personagem ou +1 turno)", repetivel: true, efeito: { estado: { escolha: estados, duracao: T1 }, alvo: "outro" } }];
  }
  function perguntas(texto) { return [{ custo: 1, texto: texto, repetivel: true, efeito: { narrativo: true } }]; }

  function A(chave, nome, pagina, tipo, atributo, reacao, flags, dificuldades, sucesso, efeito, magnificos, extra) {
    return Object.assign({
      chave: chave, nome: nome, pagina: pagina, tipo: tipo, atributo: atributo,
      reacao: reacao || null, cooperativa: flags.indexOf("c") >= 0, cena: flags.indexOf("s") >= 0,
      dificuldades: (dificuldades || []).map(function (d) { return { valor: d[0], texto: d[1], dano: d[2] || 0 }; }),
      sucesso: sucesso, efeito: efeito || { narrativo: true }, magnificos: magnificos || [],
    }, extra);
  }

  K.ACOES = [
    A("espreitar", "Espreitar", 94, "fisica", "falastrice", "esperteza", "",
      [[0, "Lugar escuro e barulhento"], [1, "Sombras e algum barulho"], [2, "Tranquilo e não muito escuro"], [3, "Silêncio absoluto e muita luz"]],
      "Quem você espreita não percebe você; se você agir sobre eles, ficam surpresos por 1 turno.",
      { alvo: "alvo", estado: { chave: "surpreso", duracao: T1 }, opcional: { chave: "agiu", padrao: false, texto: "Agi sobre quem espreitei: fica surpreso", senao: "não percebe você; se você agir sobre essa pessoa, ela fica surpresa" } },
      [{ custo: 1, texto: "+1 turno de surpreso", repetivel: true, efeito: { turnos: 1 } }], { estados: ["surpreso"] }),
    A("segurar", "Segurar", 95, "fisica", "musculos", null, "",
      [[0, "Quatro níveis de saúde"], [1, "Três níveis de saúde"], [2, "Dois níveis de saúde"], [3, "Um nível de saúde"], [4, "Nenhum nível de saúde"]],
      "Aguenta (respiração, sono, fome...) por uma unidade razoável de tempo; depois, novo teste.",
      { narrativo: true }, perguntas("Uma unidade de tempo a mais segurando"),
      { dificuldadeAuto: "saudeRestanteSegurar", falha: { alvo: "si", dano: 1, texto: "Normalmente perde um nível de saúde (ou sofre o efeito que segurava)." } }),
    A("animar", "Animar", 95, "social", "maneirice", null, "c",
      [[1, "Na dúvida: a mesma dificuldade da ação que o alvo vai fazer (padrão 1)"]],
      "O alvo fica inspirado para a ação que escolher no próximo turno dele.",
      { alvo: "alvo", estado: { chave: "inspirado", duracao: T1, parametro: "tarefa" } },
      ESCADA.concat([{ custo: 1, texto: "+1 no bônus de inspirado", repetivel: true, efeito: { intensidade: 1 } }]), { estados: ["inspirado"], emMim: "egocentrico" }),
    A("prender", "Prender", 96, "fisica", "musculos", "musculos", "c",
      [[0, "Depende só da reação de quem é preso"]],
      "O alvo fica imobilizado nos termos que você escolher até o seu turno seguinte; no turno dele, só pode tentar soltar-se.",
      { alvo: "alvo", estado: { chave: "imobilizado", duracao: SEMPRE, parametro: "ator" }, nota: "Dura até o seu turno seguinte: prenda de novo ou solte (o mestre retira)." },
      [{ custo: 1, texto: "Amarras: força igual aos magníficos usados; continua preso depois que você soltar", repetivel: true, efeito: { narrativo: true } }], { estados: ["imobilizado"] }),
    A("assustar", "Assustar", 96, "social", "teimosia", "teimosia", "c",
      [[2, "Base"], [1, "Você é maior que o alvo (−1)"], [3, "Você é menor que o alvo (+1)"], [1, "Aparece de surpresa (−1)"], [1, "Ambiente sinistro ou tenso (−1)"], [3, "Ambiente festivo ou relaxado (+1)"]],
      "O alvo fica assustado por 1 turno.",
      { alvo: "alvo", estado: { chave: "assustado", duracao: T1, parametro: "ator" } },
      ESCADA.concat([
        { custo: 1, texto: "Mãos soltas: deixa cair algo", grupo: "susto", efeito: { narrativo: true } },
        { custo: 2, texto: "Afasta-se: no turno seguinte se move uma área para longe de você", grupo: "susto", efeito: { narrativo: true } },
        { custo: 3, texto: "Foge: no turno seguinte se afasta o máximo possível", grupo: "susto", efeito: { narrativo: true } },
      ]), { estados: ["assustado"], modificadoresDeDificuldade: [["Menor que o alvo", 1], ["Maior que o alvo", -1], ["Aparece de surpresa", -1], ["Ambiente sinistro ou tenso", -1], ["Ambiente festivo ou relaxado", 1]], dificuldadeBase: 2 }),
    A("atacar", "Atacar", 97, "fisica", "confusao", "confusao", "",
      [[0, "Alvo que não se defende (normalmente depende da reação)"], [1, "A distância: 1 por área de distância"], [1, "+1 por obstáculo entre as áreas"]],
      "O alvo sofre um nível de dano.",
      { alvo: "alvo", dano: 1 }, GOLPES, { estados: ATORDOAR.concat(["imobilizado"]), distancia: true }),
    A("dancar", "Dançar", 97, "fisica", "maneirice", null, "s",
      [[1, "O estado dura menos que uma história"], [2, "O estado dura uma história ou mais"]],
      "Livra você de um estado negativo (assustado, confuso, para baixo, furioso ou outro que o mestre aceite). Precisa de música.",
      { alvo: "si", remover: "escolher", sugestao: ["assustado", "confuso", "para-baixo", "furioso"] },
      [{ custo: 1, texto: "Inspirado na cena seguinte para uma ação à escolha", grupo: "inspira", efeito: { alvo: "si", cenaSeguinte: true, estado: { chave: "inspirado", duracao: CENA, parametro: "tarefa" } } },
       { custo: 1, texto: "+1 no bônus desse inspirado (cada [M] adicional)", repetivel: true, condicao: "depois de ganhar o inspirado", efeito: { alvo: "si", intensidade: 1, de: "inspirado" } }]),
    A("buscar", "Buscar", 98, "mental", "esperteza", null, "c",
      [[0, "Gigante ou grande"], [1, "Médio"], [2, "Pequeno"], [3, "Diminuto"]],
      "Encontra o personagem ou objeto escondido.",
      { narrativo: true }, perguntas("Mais um objeto escondido na área (se o resultado também superar a dificuldade dele)"), { dificuldadeAuto: "tamanhoBuscar" }),
    A("cavalgar", "Cavalgar", 98, "fisica", "esperteza", "teimosia", "",
      [[0, "A mesma dificuldade da ação que a montaria vai fazer"]],
      "A montaria tenta, no turno dela, a ação que você mandou. Montaria selvagem reage com Teimosia; treinada, não.",
      { narrativo: true }, [{ custo: 1, texto: "Montaria inspirada no turno seguinte, +1 por [M]", repetivel: true, efeito: { alvo: "alvo", porVez: "intensidade", estado: { chave: "inspirado", duracao: T1, parametro: "tarefa" } } }]),
    A("cair", "Cair", 99, "fisica", "musculos", "musculos", "",
      [[0, "Do alto de um cavalo (falha: 1 nível)", 1], [1, "Do telhado de uma casa baixa (falha: 2 níveis)", 2], [2, "Da copa de uma árvore alta (falha: 3 níveis)", 3], [3, "Da torre de um castelo (falha: 4 níveis)", 4]],
      "Reduz o dano da queda em um nível.",
      { alvo: "si", danoDaQueda: true },
      [{ custo: 1, texto: "Ignora mais um nível de dano da queda", repetivel: true, grupo: "queda", efeito: { ignorarDano: 1 } }].concat(TOMBO.map(function (o) {
        return Object.assign({}, o, { texto: "Cai em cima de alguém: " + o.texto.toLowerCase(), efeito: Object.assign({ alvo: "alvo" }, o.efeito), condicao: "o alvo pode reagir com Músculos" });
      })), { falha: { alvo: "si", danoDaQueda: true } }),
    A("cantar", "Cantar", 99, "social", "maneirice", "teimosia", "cs",
      [[0, "Concerto ou karaokê"], [1, "Público reunido para outra coisa, mais ou menos disposto"], [2, "Público na própria onda"], [3, "Público que não quer saber de você"]],
      "Quem ouve troca um estado por outro ou ganha um estado novo (o mestre decide quais); vale na cena seguinte, inclusive para você.",
      { alvo: "todos", cenaSeguinte: true, estado: { escolher: true, duracao: CENA }, assistido: true },
      [{ custo: 1, texto: "Excluir um personagem do efeito", repetivel: true, efeito: { narrativo: true } }], { emMim: true }),
    A("ciencia", "Ciência", 100, "mental", "cachola", null, "cs",
      [[0, "No laboratório, sem distração e com tudo à mão"], [1, "No laboratório, com interrupções"], [2, "Fora do laboratório com calma, ou no laboratório sob muita tensão"], [3, "Fora do laboratório sendo perturbado, ou no laboratório em perigo constante"], [4, "Fora do laboratório em perigo"]],
      "Cria uma solução científica (soro, aparelho...) que ainda precisa ser aplicada.",
      { narrativo: true },
      [{ custo: 1, texto: "A solução também causa um estado apropriado por 3 turnos", grupo: "duracao", efeito: { estado: { escolher: true, duracao: T3 }, alvo: "outro", varios: true, incluiAutor: true } },
       { custo: 2, texto: "… por uma cena", grupo: "duracao", efeito: { estado: { escolher: true, duracao: CENA }, alvo: "outro", varios: true, incluiAutor: true } },
       { custo: 3, texto: "… pelo resto da história", grupo: "duracao", efeito: { estado: { escolher: true, duracao: HIST }, alvo: "outro", varios: true, incluiAutor: true } }]),
    A("cozinhar", "Cozinhar", 100, "mental", "esperteza", null, "cs",
      [[0, "Para si mesmo"], [1, "Para os colegas ou a família"], [2, "Para uma grande festa"], [3, "Banquete para o povoado"], [1, "+1 sem ingredientes suficientes"], [2, "+2 improvisando na floresta"]],
      "Quem come perde o estado esfomeado.",
      { alvo: "comensais", remover: ["esfomeado"] },
      [{ custo: 1, texto: "Metade dos comensais fica empanturrado, impressionado ou doente por uma cena", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: CENA }, alvo: "outro", dosAlvos: true, quantos: "metade" } },
       { custo: 2, texto: "Todos os comensais ficam assim por uma cena", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: CENA }, alvo: "outro", dosAlvos: true, quantos: "todos" } },
       { custo: 4, texto: "Todos, pela história inteira", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: HIST }, alvo: "outro", dosAlvos: true, quantos: "todos" } },
       { custo: 2, texto: "Metade dos comensais, pela história inteira", grupo: "prato", efeito: { estado: { escolha: PRATO, duracao: HIST }, alvo: "outro", dosAlvos: true, quantos: "metade" } }],
      { emMim: true, modificadoresDeDificuldade: [["Sem ingredientes suficientes", 1], ["Improvisando na floresta", 2]] }),
    A("concentrar-se", "Concentrar-se", 101, "mental", "teimosia", null, "",
      [[0, "Silêncio, sem distrações"], [1, "Conversas e poucos estímulos"], [2, "Gente berrando: um combate"], [3, "Estrondos e correria: uma batalha"]],
      "Você fica concentrado por 1 turno na ação que escolher. Não vale para ações de cena.",
      { alvo: "si", estado: { chave: "concentrado", duracao: T1, parametro: "tarefa" } },
      [{ custo: 1, texto: "+1 turno de concentrado", repetivel: true, efeito: { turnos: 1 } }],
      { falha: { alvo: "si", estados: ["surpreso", "paralisado"], duracao: T1, texto: "Normalmente perde a ação; o mestre pode deixá-lo surpreso ou até paralisado no turno seguinte." } }),
    A("contatar", "Contatar", 101, "social", "contatos", "falastrice", "cs",
      [[0, "Alguém em particular: aldeia pequena / Alguém genérico: uma região inteira"], [1, "Em particular: povoado / Genérico: cidade grande"], [2, "Em particular: cidade grande / Genérico: povoado"], [3, "Em particular: uma região ou dimensão / Genérico: aldeia pequena"]],
      "Localiza a pessoa procurada; um contratado genérico tem 3 no atributo da profissão. Quem não quer ser achado resiste com Falastrice.",
      { narrativo: true },
      [{ custo: 2, texto: "Genérico: +1 no atributo principal do contratado", repetivel: true, grupo: "contato", efeito: { narrativo: true } },
       { custo: 1, texto: "Em particular: um turno de vantagem antes de ser notado", repetivel: true, grupo: "contato", efeito: { narrativo: true } }]),
    A("convencer", "Convencer", 102, "social", "maneirice", "teimosia", "c",
      [[0, "Pedido razoável que convém ao alvo"], [1, "Pouco razoável ou indiferente"], [2, "Contra os interesses do alvo"], [3, "Muito perigoso ou contra os valores do alvo"], [4, "Absurdo, que o põe em grave perigo"]],
      "A próxima ação (ou movimento) do alvo é o que você pediu. É preciso interpretar o pedido.",
      { narrativo: true },
      escadaComEstado("credulo").concat([{ custo: 1, texto: "−1 a mais no crédulo", repetivel: true, condicao: "com o crédulo", efeito: { intensidade: 1, de: "credulo" } }]), { estados: ["credulo"], parametroDoEstado: "ator" }),
    A("correr", "Correr", 102, "fisica", "musculos", null, "",
      [[0, "Caminho livre e reto"], [1, "Alguns obstáculos ou curvas"], [2, "Muitos obstáculos, caminho sinuoso"], [3, "Repleto de obstáculos e voltas"]],
      "Move uma área a mais que um movimento normal. Corrida contra alguém: competição.",
      { narrativo: true, areaExtra: 1 }, plateia(["impressionado", "surpreso"])),
    A("curar", "Curar", 103, "mental", "cachola", null, "c",
      [[0, "Três níveis de saúde ou mais"], [1, "Dois níveis de saúde"], [2, "Um nível de saúde"], [3, "Nenhum nível de saúde"]],
      "O personagem tratado recupera um nível de saúde.",
      { alvo: "alvo", cura: 1 },
      [{ custo: 1, texto: "+1 nível de saúde", repetivel: true, efeito: { cura: 1 } },
       { custo: 1, texto: "Remove congelado, doente ou cegado mágico de menos de uma cena", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "turnos" } },
       { custo: 2, texto: "… de uma cena", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "cena" } },
       { custo: 3, texto: "… de uma aventura", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "historia" } },
       { custo: 4, texto: "… de qualquer duração", grupo: "remocao", efeito: { remover: ["congelado", "doente", "cegado"], magico: true, ate: "indefinido" } }],
      { dificuldadeAuto: "saudeRestanteCurar", emMim: true }),
    A("decifrar", "Decifrar", 103, "mental", "esperteza", null, "",
      [[0, "Simples, para crianças"], [1, "Pede um tempinho"], [2, "Racha-cuca"], [3, "Muito ferrado"], [4, "Mas o quê???"]],
      "Resolve o enigma.", { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("distrair", "Distrair", 104, "mental", "falastrice", "esperteza", "c",
      [[0, "Algo chamativo está mesmo acontecendo"], [1, "Distração crível"], [2, "Pouco crível"], [3, "Inverossímil"]],
      "O alvo fica concentrado por 1 turno numa ação irrelevante que você escolher.",
      { alvo: "alvo", estado: { chave: "concentrado", duracao: T1, parametro: "tarefa" } },
      [{ custo: 1, texto: "+1 turno de concentrado", repetivel: true, efeito: { turnos: 1 } }]),
    A("estudar", "Estudar", 104, "mental", "cachola", null, "s",
      [[0, "Proeza normal"], [1, "Proeza poderosa"], [2, "Proeza normal mágica"], [3, "Proeza poderosa mágica"]],
      "Pode usar a proeza estudada durante a cena seguinte.",
      { alvo: "si", proezaTemporaria: { duracao: CENA } },
      [{ custo: 1, texto: "+1 cena usando a proeza", repetivel: true, efeito: { cenas: 1 } }]),
    A("empurrar", "Empurrar", 104, "fisica", "confusao", "musculos", "c",
      [[0, "Você é maior que o alvo"], [1, "Mesmo tamanho"], [2, "Você é menor"], [3, "O alvo é muito maior"]],
      "Desloca o alvo para uma área adjacente (nunca para uma mais alta, salvo quem voa). Área mais baixa: o alvo faz cair no turno seguinte.",
      { narrativo: true }, TOMBO, { dificuldadeAuto: "tamanhoEmpurrar" }),
    A("enganar", "Enganar", 105, "social", "falastrice", "esperteza", "c",
      [[0, "Mentira bem construída"], [1, "Com algumas lacunas"], [2, "Pouco crível ou incoerente"], [3, "Inverossímil"]],
      "O alvo age como se a informação falsa fosse verdade até ver provas do contrário. É preciso interpretar a mentira.",
      { narrativo: true },
      escadaComEstado("credulo").concat([{ custo: 1, texto: "−1 a mais no crédulo", repetivel: true, condicao: "com o crédulo", efeito: { intensidade: 1, de: "credulo" } }]), { estados: ["credulo"], parametroDoEstado: "ator" }),
    A("equipar-se", "Equipar-se", 105, "mental", "jeitinho", null, "",
      [[0, "Comum (sanduíche, corda)"], [1, "Típico de aventureiro (tocha, adaga)"], [2, "Especialidade de aventureiro (gazuas, gancho)"], [3, "Raro"]],
      "Tira da mochila um objeto comum que dá +1 nas ações em que for usado; some no fim da cena.",
      { alvo: "si", item: { bonus: 1, duracao: CENA } },
      [{ custo: 1, texto: "O objeto dá +2", grupo: "objeto", efeito: { item: { bonus: 2 } } },
       { custo: 2, texto: "O objeto dá uma proeza normal apropriada", grupo: "objeto", efeito: { item: { proeza: "normal" } } },
       { custo: 3, texto: "O objeto dá +3", grupo: "objeto", efeito: { item: { bonus: 3 } } },
       { custo: 4, texto: "O objeto dá uma proeza poderosa apropriada", grupo: "objeto", efeito: { item: { proeza: "poderosa" } } }]),
    A("esconder", "Esconder", 106, "fisica", "falastrice", "esperteza", "",
      [[0, "Labirinto escuro cheio de cantos"], [1, "Pouca luz e muitos esconderijos"], [2, "Dois ou três esconderijos e bastante luz"], [3, "Muita luz e quase nenhum esconderijo"]],
      "Fica escondido enquanto permanecer quieto; só quem buscar com sucesso encontra. Objeto pequeno −1, diminuto −2, grande +1, gigante +2.",
      { alvo: "si", estado: { chave: "escondido", duracao: SEMPRE }, opcional: { chave: "euMesmo", padrao: true, texto: "Sou eu que me escondo (desmarque se você esconde um objeto)", senao: "o objeto fica escondido: quem procurar precisa de sucesso em buscar" } },
      [{ custo: 1, texto: "+1 na dificuldade de buscar para encontrar", repetivel: true, efeito: { narrativo: true } }],
      { estados: ["escondido"], modificadoresDeDificuldade: [["Objeto pequeno", -1], ["Objeto diminuto", -2], ["Objeto grande", 1], ["Objeto gigante", 2]] }),
    A("esquivar", "Esquivar", 106, "fisica", "musculos", null, "",
      [[1, "Sempre 1"]],
      "Até o seu turno seguinte, atacar você tem dificuldade 2 em vez de 0.",
      { alvo: "si", marcador: { chave: "esquiva", dificuldade: 2 } },
      [{ custo: 1, texto: "+1 na dificuldade de atacar você", repetivel: true, efeito: { marcador: { dificuldade: 1 } } }]),
    A("impressionar", "Impressionar", 106, "social", "contatos", "teimosia", "c",
      [[0, "Herói como o Billy"], [1, "Muitas aventuras, como Finn e Jake"], [2, "Aventureiro novato"], [3, "Nunca saiu do povoado"]],
      "O alvo fica impressionado com você.",
      { alvo: "alvo", estado: { chave: "impressionado", duracao: T1, parametro: "ator" } },
      ESCADA.concat([{ custo: 1, texto: "−1 a mais no impressionado (ações e reações)", repetivel: true, efeito: { intensidade: 1 } }]), { estados: ["impressionado"] }),
    A("fichar", "Fichar", 107, "mental", "contatos", "falastrice", "",
      [[0, "Herói como o Billy"], [1, "Muito aventureiro ou famoso"], [2, "Novato ou conhecido na área"], [3, "Nunca saiu do povoado"]],
      "Faz ao mestre uma pergunta sobre o personagem, respondida com sinceridade.",
      { narrativo: true }, perguntas("Uma pergunta a mais sobre o mesmo personagem")),
    A("imitar", "Imitar", 107, "social", "esperteza", null, "",
      [[0, "Proeza normal"], [1, "Proeza poderosa"], [2, "Proeza normal mágica"], [3, "Proeza poderosa mágica"]],
      "Copia uma proeza vista nesta cena: pode usá-la uma vez durante a cena.",
      { alvo: "si", proezaTemporaria: { usos: 1, duracao: CENA } },
      [{ custo: 1, texto: "+1 uso da proeza imitada nesta cena", repetivel: true, efeito: { usos: 1 } }]),
    A("inventar", "Inventar", 108, "mental", "jeitinho", null, "cs",
      [[1, "Serve para ações muito concretas"], [2, "Usos específicos de uma ação"], [3, "Usos gerais de uma ação"]],
      "O treco dá um sucesso automático nos usos para os quais foi inventado.",
      { alvo: "si", item: { automaticos: 1, duracao: SEMPRE, invento: true } },
      [{ custo: 1, texto: "+1 sucesso automático (máximo 3)", repetivel: true, max: 2, efeito: { item: { automaticos: 1 } } },
       { custo: 1, texto: "O treco dá uma proeza normal (não mágica)", grupo: "proeza", efeito: { item: { proeza: "normal" } } },
       { custo: 2, texto: "O treco dá uma proeza poderosa (não mágica)", grupo: "proeza", efeito: { item: { proeza: "poderosa" } } }]),
    A("investigar", "Investigar", 108, "mental", "cachola", null, "cs",
      [[0, "Muito certeiro, com testemunhas e provas"], [1, "A verdade está perto, misturada com mentiras"], [2, "Muito barulho, pouca informação útil"], [3, "Procurando às cegas"]],
      "Faz uma pergunta concreta ao mestre (ou recebe uma pista).",
      { narrativo: true }, perguntas("Mais uma pista ou pergunta")),
    A("jogar", "Jogar", 109, "mental", "esperteza", null, "s",
      [[0, "Regras simples"], [1, "Regras fáceis, difícil de dominar (xadrez)"], [2, "Muitas regras e variantes"], [3, "Endiabrado"]],
      "Uma competição: o sucesso só garante não passar vergonha; vence quem superar os outros.",
      { narrativo: true, competicao: true },
      [{ custo: 1, texto: "Estado apropriado nos oponentes por 3 turnos (na cena seguinte)", grupo: "duracao", efeito: { estado: { escolher: true, duracao: T3 }, alvo: "outro", dosAlvos: true, varios: true, cenaSeguinte: true } },
       { custo: 2, texto: "… por uma cena", grupo: "duracao", efeito: { estado: { escolher: true, duracao: CENA }, alvo: "outro", dosAlvos: true, varios: true, cenaSeguinte: true } },
       { custo: 3, texto: "… pelo resto da história", grupo: "duracao", efeito: { estado: { escolher: true, duracao: HIST }, alvo: "outro", dosAlvos: true, varios: true } }]),
    A("lancar", "Lançar", 109, "fisica", "confusao", "confusao", "",
      [[0, "Objeto pequeno (faca, pedra)"], [1, "Saco de maçãs"], [2, "Arca cheia de joias (+1 de dano)", 1], [3, "Tampa de sarcófago (+1 de dano)", 1], [4, "Sarcófago inteiro (+2 de dano)", 2]],
      "Lança o objeto na mesma área; se acertar, 1 nível de dano (objetos pesados: +1 ou +2). Objetos pesados exigem levantar no turno anterior.",
      { alvo: "alvo", dano: 1 },
      GOLPES.concat([{ custo: 1, texto: "Lançar a uma área de distância", grupo: "alcance", efeito: { narrativo: true } },
                     { custo: 2, texto: "Lançar a duas áreas (objeto pequeno, se o mestre permitir)", grupo: "alcance", efeito: { narrativo: true } }]),
      { estados: ATORDOAR }),
    A("levantar", "Levantar", 110, "fisica", "musculos", null, "c",
      [[0, "Saco de maçãs"], [1, "Arca cheia de joias"], [2, "Tampa de sarcófago"], [3, "Sarcófago inteiro"], [4, "Estátua de elefante em tamanho natural"]],
      "Segura o objeto no ar por um turno (cada turno a mais, novo teste).",
      { narrativo: true }, [{ custo: 1, texto: "Um turno a mais sem novo teste", repetivel: true, efeito: { narrativo: true } }]),
    A("soltar-se", "Soltar-se", 110, "fisica", "musculos", "musculos", "c",
      [[0, "Barbante fino"], [1, "Corda grossa (ou queimando: rolar no chão)"], [2, "Algemas ou corrente fina (ou congelado)"], [3, "Corrente grossa"]],
      "Fica livre e sai do estado imobilizado na hora (queimando e congelado também saem com soltar-se). Quem segura reage com Músculos.",
      { alvo: "si", remover: ["imobilizado", "queimando", "congelado"], removerUm: true },
      [{ custo: 1, texto: "Um captor fica surpreso por 1 turno (cada [M]: outro captor ou +1 turno)", repetivel: true, grupo: "fuga", efeito: { estado: { chave: "surpreso", duracao: T1 }, alvo: "outro", dosAlvos: true } },
       { custo: 1, texto: "O captor fica aturdido 1 turno por [M]", repetivel: true, grupo: "fuga2", efeito: { estado: { chave: "aturdido", duracao: T1 }, alvo: "outro", dosAlvos: true } }]),
    A("flertar", "Flertar", 111, "social", "maneirice", "teimosia", "",
      [[0, "Bons amigos"], [1, "Conhecidos que simpatizam"], [2, "Não se conhecem"], [3, "Não vão com a cara um do outro"], [4, "Inimigos mortais"]],
      "O alvo fica deslumbrado por você no turno seguinte dele. Flertar de novo com quem já está deslumbrado por você: vira enamorado com a mesma duração.",
      { alvo: "alvo", estado: { chave: "deslumbrado", duracao: T1, parametro: "ator" }, evolui: { de: "deslumbrado", para: "enamorado" } },
      ESCADA, { estados: ["deslumbrado", "enamorado"] }),
    A("nadar", "Nadar", 111, "fisica", "musculos", null, "",
      [[0, "Calma total (piscina)"], [1, "Poucas ondas"], [2, "Ondas moderadas, mar ou rio caudaloso"], [3, "Mar revolto"]],
      "Move-se uma área na água (sem Barbatanas, mover-se na água é sempre ação).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("bloquear", "Bloquear", 112, "fisica", "musculos", null, "c",
      [[0, "Lugar abarrotado de coisas"], [1, "Muitas coisas"], [2, "Poucas coisas"], [3, "Quase deserto"]],
      "Cria um obstáculo entre áreas (para passar: quebrar ou saltar com dificuldade 1).",
      { narrativo: true, obstaculo: 1 }, [{ custo: 1, texto: "+1 no grau do obstáculo", repetivel: true, efeito: { obstaculo: 1 } }]),
    A("perceber", "Perceber", 112, "mental", "esperteza", null, "",
      [[0, "Muito evidente"], [1, "Sutil, mas perceptível"], [2, "Muito tênue ou camuflado"], [3, "Quase imperceptível"]],
      "Percebe o que acontece ao redor.", { narrativo: true }, perguntas("Uma pergunta ao mestre sobre o que percebeu")),
    A("rastrear", "Rastrear", 113, "mental", "esperteza", "falastrice", "c",
      [[0, "Há poucos minutos"], [1, "Há poucas horas"], [2, "Há alguns dias"], [3, "Há uma semana"], [1, "+1 área muito movimentada"], [2, "+2 algo grande apagou o rastro"]],
      "Segue o rastro até quem o deixou. Quem quis esconder o rastro reage com Falastrice.",
      { narrativo: true }, [{ custo: 1, texto: "Um turno com o alvo surpreso antes de notar você", repetivel: true, efeito: { estado: { chave: "surpreso", duracao: T1 }, alvo: "alvo" } }],
      { modificadoresDeDificuldade: [["Área muito movimentada", 1], ["Algo grande apagou o rastro", 2]] }),
    A("lembrar", "Lembrar", 113, "mental", "esperteza", null, "",
      [[0, "Visto ou ouvido muitas vezes"], [1, "Algumas vezes ou marcante"], [2, "Uma vez só"], [3, "De passagem, parecia irrelevante"]],
      "O mestre dá a informação esquecida.", { narrativo: true }, perguntas("Mais um detalhe do que lembra")),
    A("reparar", "Reparar", 114, "mental", "jeitinho", null, "cs",
      [[0, "Simples (espada)"], [1, "Moderado (batedeira)"], [2, "Complicado (carro)"], [3, "Muito complicado (robô, computador)"]],
      "O objeto volta a funcionar.", { narrativo: true },
      [{ custo: 1, texto: "Melhora o objeto como em inventar (+1 sucesso automático, até 3)", repetivel: true, max: 3, efeito: { narrativo: true } },
       { custo: 1, texto: "O objeto ganha uma proeza normal (não mágica)", grupo: "proeza", efeito: { narrativo: true } },
       { custo: 2, texto: "O objeto ganha uma proeza poderosa (não mágica)", grupo: "proeza", efeito: { narrativo: true } }]),
    A("roubar", "Roubar", 114, "fisica", "falastrice", "esperteza", "",
      [[0, "Multidão agitada"], [1, "Rua movimentada"], [2, "Ambiente tranquilo, pouca gente"], [3, "A sós com o alvo"]],
      "Pega ou deixa um objeto sem ser notado. Falhar: é pego com a mão na massa.",
      { narrativo: true }, [{ custo: 1, texto: "Mais um objeto no roubo (ou uma troca)", repetivel: true, efeito: { narrativo: true } }]),
    A("quebrar", "Quebrar", 115, "fisica", "musculos", null, "c",
      [[0, "Frágil (porcelana)"], [1, "Não muito duro (bastão de madeira)"], [2, "Robusto (porta grossa)"], [3, "Duro (porta de metal, rocha)"]],
      "Quebra o objeto.", { narrativo: true },
      [{ custo: 1, texto: "Muito escangalhado: +1 na dificuldade para reparar", grupo: "reparo", efeito: { narrativo: true } },
       { custo: 2, texto: "Quebra silenciosa", efeito: { narrativo: true } },
       { custo: 2, texto: "Irreconhecível: +1 em investigar o objeto", efeito: { narrativo: true } },
       { custo: 3, texto: "Em pedacinhos: +2 na dificuldade para reparar", grupo: "reparo", efeito: { narrativo: true } }]),
    A("saber", "Saber", 115, "mental", "cachola", null, "",
      [[0, "Conhecimento geral"], [1, "Pouco conhecido, mas difundido"], [2, "Coisa de especialista"], [3, "Só os maiores especialistas"]],
      "Faz uma pergunta ao mestre sobre o que o personagem sabe (nada mágico).", { narrativo: true }, perguntas("Uma pergunta a mais sobre o assunto")),
    A("saltar", "Saltar", 116, "fisica", "musculos", null, "",
      [[0, "Obstáculo do tamanho de um diminuto"], [1, "Do tamanho de um pequeno"], [2, "Do tamanho de um médio"], [3, "Do tamanho de um grande"], [4, "Do tamanho de um gigante"]],
      "Passa entre áreas separadas pelo obstáculo. Falhar depende do obstáculo (cair, ficar imobilizado...).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("escalar", "Escalar", 116, "fisica", "musculos", null, "",
      [[0, "Corda com nós"], [1, "Árvore nodosa"], [2, "Parede de rocha"], [3, "Parede de tijolos"]],
      "Move-se entre áreas de alturas diferentes. Falhar: normalmente cai (ação de cair no turno seguinte).",
      { narrativo: true }, plateia(["surpreso", "impressionado"])),
    A("engolir", "Engolir", 117, "fisica", "musculos", null, "",
      [[0, "Comida normal / comida estragada"], [1, "Comida demais / veneno fraquinho"], [2, "Objeto pequeno não comestível / veneno sério"], [3, "Objeto grande não comestível / veneno mortífero"]],
      "Come o que queria e perde o estado esfomeado. Contra veneno: perde um nível a menos que a dificuldade e se livra do estado.",
      { alvo: "si", remover: ["esfomeado"], veneno: true },
      plateia(["deslumbrado", "confuso"]).concat([{ custo: 1, texto: "Veneno: ignora mais um nível de dano", repetivel: true, grupo: "veneno", efeito: { ignorarDano: 1 } }]),
      { falha: { alvo: "si", estados: ["empanturrado", "doente"], duracao: CENA, texto: "Comida: empanturrado ou doente. Veneno: perde níveis iguais à dificuldade e fica doente." } }),
  ];

  /* Conjurar (p. 87): ação especial, só para magos. Teimosia; dificuldade
     = nível do encantamento; o alvo reage com o atributo normal. */
  K.CONJURAR = { chave: "conjurar", nome: "Conjurar", pagina: 87, tipo: "mental", atributo: "teimosia", especial: true,
    sucesso: "O efeito do encantamento acontece; paga 1 nível de saúde por nível (cada magnífico reduz 1; 1 ponto de Herói paga tudo)." };

  if (K.indexar) K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/acoes.js */

/* >>> js/hda/proezas.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · as proezas (p. 32–56)
   ---------------------------------------------------------------------
   As 182 proezas da lista do livro, com o atributo, os três símbolos
   (poderosa: ocupa dois espaços; mágica; exige especificação), a
   página e o que cada uma muda nas regras, com palavras próprias.

   efeitos (além dos de catalogo.js):
     { tipo: "substituir", atributo, troca: chave|"*", acoes, em,
       contra, condicao }       usar outro atributo naquela situação
     { tipo: "ignoraEstado", estados }      o estado não pega
     { tipo: "protecao", reduz: n|"metade"|"tudo", contra, magico }
     { tipo: "saude", valor }               caixas a mais
     { tipo: "ativacao", custo }            gasta ponto de Herói
     { tipo: "somarExtra", acoes }          o 6 soma um dado sem converter
     { tipo: "repetirSucessos" }            Rebelde
     { tipo: "iniciativa" }                 Rápido
     { tipo: "narrativo" }                  efeito assistido
   aplicacao: "automatico" (padrão) | "condicional" | "assistido"
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  function P(chave, nome, atributo, pagina, simbolos, resumo, efeitos, extra) {
    return Object.assign({
      chave: chave, nome: nome, atributo: atributo, pagina: pagina,
      poderosa: simbolos.indexOf("P") >= 0, magica: simbolos.indexOf("M") >= 0, especificar: simbolos.indexOf("E") >= 0,
      resumo: resumo, efeitos: efeitos || [],
    }, extra);
  }
  /* Atalhos de efeito. */
  function sub(atributo, troca, acoes, o) { return Object.assign({ tipo: "substituir", atributo: atributo, troca: troca, acoes: acoes, em: "acoes" }, o); }
  function bonus(valor, acoes, o) { return Object.assign({ tipo: "bonus", valor: valor, acoes: acoes, em: "acoes" }, o); }
  function facil(acoes, o) { return Object.assign({ tipo: "limiar", modo: "facilita", acoes: acoes, em: "acoes" }, o); }
  function auto(valor, acoes, o) { return Object.assign({ tipo: "automatico", valor: valor, acoes: acoes, em: "acoes" }, o); }
  function dano(valor, acoes, o) { return Object.assign({ tipo: "dano", valor: valor, acoes: acoes }, o); }
  function cond(texto, o) { return Object.assign({ aplicacao: "condicional", condicao: texto }, o); }
  var NARRA = { tipo: "narrativo", aplicacao: "assistido" };
  function ph(custo, texto) { return { tipo: "ativacao", custo: custo || 1, texto: texto || "" }; }

  K.PROEZAS = [
    /* ---------------- Jeitinho (p. 33–35) ---------------- */
    P("armas-improvisadas", "Armas improvisadas", "jeitinho", 33, "", "Luta com o que estiver à mão: Jeitinho no lugar de Confusão para atacar, quando usa objetos ao redor ou da mochila.",
      [sub("jeitinho", "confusao", ["atacar"], cond("lutando com objetos ao redor ou da mochila"))]),
    P("arma-incorporada", "Arma incorporada", "jeitinho", 33, "E", "Uma arma embutida no corpo ou na armadura: ataca com Jeitinho no lugar de Confusão, com os modificadores da arma.",
      [sub("jeitinho", "confusao", ["atacar"], cond("usando a arma incorporada"))], { especificacao: "A arma (ex.: rifle laser no ombro)" }),
    P("bem-equipado", "Bem equipado", "jeitinho", 33, "", "+1 em equipar-se.", [bonus(1, ["equipar-se"])]),
    P("blindado", "Blindado", "jeitinho", 33, "", "Reduz em 1 nível todo dano sofrido, exceto mágico.", [{ tipo: "protecao", reduz: 1, contraDano: "naoMagico" }]),
    P("boas-ideias", "Boas ideias", "jeitinho", 33, "", "+2 em inventar.", [bonus(2, ["inventar"])]),
    P("desmontar", "Desmontar", "jeitinho", 33, "P", "Jeitinho no lugar de Músculos em soltar-se, bloquear e quebrar.", [sub("jeitinho", "musculos", ["soltar-se", "bloquear", "quebrar"])]),
    P("disco-rigido", "Disco rígido", "jeitinho", 33, "", "Jeitinho em todas as ações de lembrar (o livro diz «no lugar de Cachola», mas lembrar usa Esperteza: vale para lembrar).", [sub("jeitinho", "*", ["lembrar"])]),
    P("dispositivo-de-camuflagem", "Dispositivo de camuflagem", "jeitinho", 33, "", "Jeitinho no lugar de Falastrice para esconder.", [sub("jeitinho", "falastrice", ["esconder"])]),
    P("equipamento-magico", "Equipamento mágico", "jeitinho", 33, "", "Em equipar-se, [M] dá ao objeto uma proeza mágica e [M][M] uma mágica poderosa (combinável com os usos normais).", [NARRA], { magnificos: { acao: "equipar-se", opcoes: [{ custo: 1, texto: "O objeto tem uma proeza mágica", grupo: "magica", efeito: { item: { proeza: "magica" } } }, { custo: 2, texto: "O objeto tem uma proeza mágica poderosa", grupo: "magica", efeito: { item: { proeza: "magica-poderosa" } } }] } }),
    P("gambiarra", "Gambiarra", "jeitinho", 34, "", "Em reparar, sucesso com 3 ou mais.", [facil(["reparar"])]),
    P("genio-inventor", "Gênio Inventor", "jeitinho", 34, "E", "Um sucesso automático ao inventar o tipo de treco escolhido.", [auto(1, ["inventar"], cond("inventando o tipo de treco escolhido", { padrao: true }))], { especificacao: "O tipo de treco (armas, foguetes...)" }),
    P("inventor-rapido", "Inventor rápido", "jeitinho", 34, "", "Gastando 1 ponto de Herói, inventa em um turno em vez de uma cena (poderosa: sem o gasto).", [ph(1, "Inventar em um turno"), NARRA], { variantePoderosa: "Sem gastar ponto de Herói." }),
    P("improvisar", "Improvisar", "jeitinho", 34, "P", "Jeitinho no lugar de Cachola em ciência, estudar e saber.", [sub("jeitinho", "cachola", ["ciencia", "estudar", "saber"])]),
    P("olhos-de-robo", "Olhos de robô", "jeitinho", 34, "P", "Jeitinho no lugar de Esperteza em buscar e perceber e nas reações a esconder (o livro diz «ocultar»).",
      [sub("jeitinho", "esperteza", ["buscar", "perceber"]), sub("jeitinho", "esperteza", null, { em: "reacoes", contra: ["esconder"] })]),
    P("partes-mecanicas", "Partes mecânicas", "jeitinho", 34, "PE", "Jeitinho no lugar de Músculos em três ações ligadas às partes mecânicas (pernas: cair, correr, saltar; braços: prender, empurrar, levantar...).",
      [sub("jeitinho", "musculos", "especificacao")], { especificacao: "Três ações das partes mecânicas", especificarAcoes: 3 }),
    P("provedor", "Provedor", "jeitinho", 34, "", "Sucesso automático em equipar-se para obter algo útil a outro personagem (e inútil para você).", [auto(1, ["equipar-se"], cond("o objeto é para outro personagem"))]),
    P("reatores", "Reatores", "jeitinho", 34, "", "Voa: dois movimentos de área por movimento e ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", areas: 2, voa: true }]),
    P("remendar", "Remendar", "jeitinho", 35, "", "Repara em um turno, mas o conserto dura 1 turno ([M] 3 turnos, [M][M] uma cena, [M][M][M] o resto da história).", [NARRA], { magnificos: { acao: "reparar", opcoes: [{ custo: 1, texto: "Funciona por 3 turnos" }, { custo: 2, texto: "Funciona por uma cena" }, { custo: 3, texto: "Funciona pelo resto da história" }] } }),

    /* ---------------- Confusão (p. 35–37) ---------------- */
    P("ameacador", "Ameaçador", "confusao", 35, "", "Confusão no lugar de Teimosia para assustar.", [sub("confusao", "teimosia", ["assustar"])]),
    P("armado", "Armado", "confusao", 35, "", "Confusão no lugar de Jeitinho em equipar-se para armas ou objetos de luta.", [sub("confusao", "jeitinho", ["equipar-se"], cond("armas ou objetos de luta"))]),
    P("contra-ataque", "Contra-ataque", "confusao", 35, "", "Ao superar um ataque corpo a corpo na reação com ao menos um magnífico, ataca de graça quem atacou, com tantos dados quanto os magníficos da defesa (poderosa: com toda a Confusão).", [{ tipo: "contraAtaque" }], { variantePoderosa: "Contra-ataca com a Confusão inteira." }),
    P("danca-de-guerra", "Dança de guerra", "confusao", 35, "", "Confusão no lugar de Maneirice em dançar para se preparar para uma luta.", [sub("confusao", "maneirice", ["dancar"], cond("dança de preparação para luta"))]),
    P("estrategia", "Estratégia", "confusao", 35, "", "Em combate, anima com Confusão no lugar de Maneirice; o inspirado ganha +1 adicional.", [sub("confusao", "maneirice", ["animar"], cond("em combate"))], { intensidade: { acao: "animar", valor: 1 } }),
    P("forcas-da-fraqueza", "Forças da fraqueza", "confusao", 35, "", "+1 em Confusão com só um nível de saúde livre; +2 com todos riscados.",
      [bonus(1, null, { atributos: ["confusao"], em: "ambos", condicaoSaude: "ultima" }), bonus(2, null, { atributos: ["confusao"], em: "ambos", condicaoSaude: "zerada" })]),
    P("gelitsu", "Gelítsu", "confusao", 35, "M", "Confusão no lugar de Jeitinho em equipar-se com armas ninja de gelo criadas do nada; [M] no ataque com elas deixa o alvo congelado.", [sub("confusao", "jeitinho", ["equipar-se"], cond("armas ninja de gelo"))], { magnificos: { acao: "atacar", opcoes: [{ custo: 1, texto: "Congelado (arma de gelítsu)", efeito: { estado: { chave: "congelado", duracao: { tipo: "turnos", restante: 1 } } } }] } }),
    P("grito-de-guerra", "Grito de guerra", "confusao", 36, "", "Confusão no lugar de Teimosia em assustar no meio de uma briga.", [sub("confusao", "teimosia", ["assustar"], cond("no meio de uma briga"))]),
    P("historias-de-guerra", "Histórias de Guerra", "confusao", 36, "", "Confusão no lugar de Contatos em impressionar contando causos de batalha.", [sub("confusao", "contatos", ["impressionar"], cond("contando causos de batalha"))]),
    P("inimigo-preferido", "Inimigo preferido", "confusao", 36, "E", "Contra o tipo de criatura escolhido, ataques têm sucesso com 3 ou mais.", [facil(["atacar"], cond("o alvo é do tipo escolhido"))], { especificacao: "O tipo de criatura" }),
    P("insensivel", "Insensível", "confusao", 36, "P", "Ignora o estado aturdido.", [{ tipo: "ignoraEstado", estados: ["aturdido"] }]),
    P("instintos-de-combate", "Instintos de combate", "confusao", 36, "", "Em combate, Confusão no lugar de Esperteza em perceber e nas reações a espreitar.",
      [sub("confusao", "esperteza", ["perceber"], cond("em combate")), sub("confusao", "esperteza", null, cond("em combate", { em: "reacoes", contra: ["espreitar"] }))]),
    P("investida", "Investida", "confusao", 36, "", "Depois de um ataque corpo a corpo bem-sucedido, gasta 1 ponto de Herói para empurrar de graça (poderosa: sem o gasto).", [ph(1, "Empurrar de graça após o ataque")], { variantePoderosa: "Sem gastar ponto de Herói." }),
    P("letal", "Letal", "confusao", 36, "PE", "Ataques bem-sucedidos com a arma escolhida causam +1 nível de dano.", [dano(1, ["atacar"], cond("com a arma escolhida", { padrao: true }))], { especificacao: "A arma" }),
    P("lutador", "Lutador", "confusao", 37, "P", "Confusão no lugar de Músculos nas ações e reações de prender e soltar-se.", [sub("confusao", "musculos", ["prender", "soltar-se"], { em: "ambos", contra: ["prender", "soltar-se"] })]),
    P("medir-forcas", "Medir forças", "confusao", 37, "", "Confusão no lugar de Contatos para fichar alguém que viu lutar.", [sub("confusao", "contatos", ["fichar"], cond("viu o alvo lutar"))]),
    P("ninja", "Ninja", "confusao", 37, "", "Em combate, Confusão no lugar de Falastrice para espreitar e esconder.", [sub("confusao", "falastrice", ["espreitar", "esconder"], cond("em combate"))]),
    P("preciso", "Preciso", "confusao", 37, "", "Ataques ignoram a redução de dano de armaduras (não a de proezas); com 1 ponto de Herói ignoram também Duro e Resistente.", [{ tipo: "ignoraArmadura" }, ph(1, "Ignorar Duro e Resistente")]),
    P("treinado", "Treinado", "confusao", 37, "E", "+1 dado em atacar com a arma escolhida.", [bonus(1, ["atacar"], cond("com a arma escolhida", { padrao: true }))], { especificacao: "A arma (ou mãos limpas)" }),
    P("veterano", "Veterano", "confusao", 37, "", "Confusão no lugar de Cachola em saber sobre armas, armaduras e guerra.", [sub("confusao", "cachola", ["saber"], cond("assunto de combate"))]),

    /* ---------------- Músculos (p. 37–42) ---------------- */
    P("acrobatico", "Acrobático", "musculos", 37, "P", "+1 em escalar, saltar e cair.", [bonus(1, ["escalar", "saltar", "cair"])]),
    P("agarrao-poderoso", "Agarrão poderoso", "musculos", 37, "", "+1 em prender e nas reações a soltar-se, quando segura com o corpo.", [bonus(1, ["prender"]), bonus(1, null, cond("segurando com o próprio corpo", { em: "reacoes", contra: ["soltar-se"], padrao: true }))]),
    P("alteracoes", "Alterações", "musculos", 38, "M", "Transforma partes do corpo em objetos simples: Músculos no lugar de Jeitinho em equipar-se para objetos simples.", [sub("musculos", "jeitinho", ["equipar-se"], cond("objeto simples feito do corpo"))]),
    P("armas-naturais", "Armas naturais", "musculos", 38, "P", "Ataque desarmado bem-sucedido causa +1 nível de dano.", [dano(1, ["atacar"], cond("ataque sem armas"))]),
    P("asas", "Asas", "musculos", 38, "", "Voa: ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", voa: true }]),
    P("barbatanas", "Barbatanas", "musculos", 38, "", "Move-se na água sem precisar de nadar.", [{ tipo: "movimento", agua: true }]),
    P("bruto", "Bruto", "musculos", 38, "", "Desarmado, Músculos no lugar de Confusão para atacar e para reagir a ataques.", [sub("musculos", "confusao", ["atacar"], cond("desarmado", { em: "ambos", contra: ["atacar"] }))]),
    P("duro", "Duro", "musculos", 38, "P", "Ignora 1 nível de dano de cada ataque.", [{ tipo: "protecao", reduz: 1, contraDano: "ataque", proeza: "duro" }]),
    P("elastico", "Elástico", "musculos", 39, "M", "Estica-se até uma área: ações e movimentos de alcance curto valem a uma área; passa obstáculos de saltar ou escalar com um movimento.", [{ tipo: "movimento", alcance: 1 }, NARRA]),
    P("encaixar", "Encaixar", "musculos", 39, "", "Reage a ataques não mágicos com Músculos no lugar de Confusão, ignorando efeitos de estados nessa reação (até paralisado ou imobilizado).", [sub("musculos", "confusao", null, cond("ataque não mágico", { em: "reacoes", contra: ["atacar"], padrao: true, ignoraEstados: true }))]),
    P("escorregadio", "Escorregadio", "musculos", 39, "", "+1 em soltar-se e nas reações a prender.", [bonus(1, ["soltar-se"]), bonus(1, null, { em: "reacoes", contra: ["prender"] })]),
    P("fugidio", "Fugidio", "musculos", 39, "", "+1 nas reações a atacar e 1 sucesso automático em esquivar.", [bonus(1, null, { em: "reacoes", contra: ["atacar"] }), auto(1, ["esquivar"])]),
    P("fundir", "Fundir", "musculos", 39, "M", "Gera objetos do próprio corpo: Músculos no lugar de Jeitinho em equipar-se (nada muito complexo); perde 1 nível de saúde até reabsorver o objeto.", [sub("musculos", "jeitinho", ["equipar-se"], cond("objeto não muito complexo, feito do corpo"))]),
    P("guelras", "Guelras", "musculos", 39, "", "Respira debaixo d'água: não precisa segurar a respiração.", [NARRA]),
    P("incansavel", "Incansável", "musculos", 39, "P", "Ignora o estado cansado e não precisa segurar contra fadiga ou sono.", [{ tipo: "ignoraEstado", estados: ["cansado"] }]),
    P("imune", "Imune", "musculos", 39, "PE", "Ignora todo o dano de um tipo bem específico.", [{ tipo: "protecao", reduz: "tudo", contraDano: "especificado" }], { especificacao: "O tipo de dano (ex.: veneno de cobra)" }),
    P("massivo", "Massivo", "musculos", 40, "", "Difícil de mover: Músculos no lugar de Confusão para empurrar e +1 nas reações a empurrar.", [sub("musculos", "confusao", ["empurrar"]), bonus(1, null, { em: "reacoes", contra: ["empurrar"] })]),
    P("mudanca-de-tamanho", "Mudança de tamanho", "musculos", 40, "M", "Muda uma categoria de tamanho por movimento (com 1 ponto de Herói, quantas quiser num movimento) e recebe os modificadores do novo tamanho; encolher pode deixar fora de combate.", [{ tipo: "tamanho" }, ph(1, "Mudar todas as categorias num movimento")]),
    P("musculos-temiveis", "Músculos temíveis", "musculos", 40, "", "Músculos no lugar de Teimosia para assustar.", [sub("musculos", "teimosia", ["assustar"])]),
    P("panico-explosivo", "Pânico explosivo", "musculos", 40, "M", "Ao ficar assustado, a próxima ação é explodir: um ataque com Músculos contra todos da área (quem gastar 1 ponto de Herói escapa); depois perde toda a saúde até a cena seguinte.", [NARRA], { gatilho: "assustado" }),
    P("poses", "Poses", "musculos", 40, "", "Músculos no lugar de Maneirice para flertar.", [sub("musculos", "maneirice", ["flertar"])]),
    P("pulador", "Pulador", "musculos", 40, "", "Um sucesso automático em saltar.", [auto(1, ["saltar"])]),
    P("regeneracao", "Regeneração", "musculos", 40, "PME", "Recupera 1 nível de saúde por turno, exceto o dano do tipo especificado (marque esse dano à parte).", [{ tipo: "regeneracao" }], { especificacao: "O tipo de dano que não regenera" }),
    P("resistente", "Resistente", "musculos", 40, "PE", "−2 níveis em todo dano do tipo especificado.", [{ tipo: "protecao", reduz: 2, contraDano: "especificado", proeza: "resistente" }], { especificacao: "O tipo de dano (cortes, fogo, venenos...)" }),
    P("toque-magico", "Toque mágico", "musculos", 40, "ME", "Ao tocar alguém num ataque ou ao prender, [M] põe um estado ligado ao toque (queimando, congelado, paralisado...).", [NARRA], { especificacao: "O toque (fogo, gelo, paralisante...)", magnificos: { acao: ["atacar", "prender"], opcoes: [{ custo: 1, texto: "Estado do toque mágico", efeito: { estado: { escolher: true, duracao: { tipo: "turnos", restante: 1 } } } }] } }),
    P("vigoroso", "Vigoroso", "musculos", 41, "", "+1 caixa de saúde (cinco no lugar de quatro).", [{ tipo: "saude", valor: 1 }]),

    /* ---------------- Cachola (p. 42–43) ---------------- */
    P("aplicado", "Aplicado", "cachola", 41, "", "Cachola no lugar de Jeitinho em inventar.", [sub("cachola", "jeitinho", ["inventar"])]),
    P("ataque-mental", "Ataque mental", "cachola", 41, "M", "Ataca com o poder da mente: Cachola no lugar de Confusão, até duas áreas de distância.", [sub("cachola", "confusao", ["atacar"], cond("ataque mental (até 2 áreas)"))]),
    P("dedutivo", "Dedutivo", "cachola", 41, "P", "Cachola no lugar de Esperteza em buscar e perceber e nas reações a espreitar e esconder.",
      [sub("cachola", "esperteza", ["buscar", "perceber"]), sub("cachola", "esperteza", null, { em: "reacoes", contra: ["espreitar", "esconder"] })]),
    P("efeito-domino", "Efeito dominó", "cachola", 41, "", "Cachola no lugar de Músculos para bloquear.", [sub("cachola", "musculos", ["bloquear"])]),
    P("erudito", "Erudito", "cachola", 41, "E", "Um sucesso automático em saber sobre o campo escolhido.", [auto(1, ["saber"], cond("o assunto é do campo escolhido", { padrao: true }))], { especificacao: "O campo do conhecimento" }),
    P("hipnose", "Hipnose", "cachola", 41, "M", "Convence com Cachola no lugar de Maneirice (o alvo olha um foco) e, além do efeito normal, deixa o alvo concentrado na ação mandada por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] história).",
      [sub("cachola", "maneirice", ["convencer"], cond("hipnotizando (o alvo olha o foco)"))], { noSucesso: { acao: "convencer", estado: { chave: "concentrado", duracao: { tipo: "turnos", restante: 1 }, parametro: "tarefa" } },
        magnificos: { acao: "convencer", opcoes: [{ custo: 1, texto: "Concentrado por 3 turnos", grupo: "hipnose", efeito: { duracao: { tipo: "turnos", restante: 3 } } }, { custo: 2, texto: "Concentrado por uma cena", grupo: "hipnose", efeito: { duracao: { tipo: "cena" } } }, { custo: 3, texto: "Concentrado pelo resto da história", grupo: "hipnose", efeito: { duracao: { tipo: "historia" } } }] } }),
    P("jargao-cientifico", "Jargão científico", "cachola", 41, "", "Cachola no lugar de Falastrice em enganar; os magníficos podem dar confuso no lugar de crédulo.", [sub("cachola", "falastrice", ["enganar"])]),
    P("leitura-mental", "Leitura mental", "cachola", 42, "M", "Como fichar, mas com Cachola, dificuldade sempre 2 e o alvo reage com Teimosia; cada [M], uma pergunta a mais.", [sub("cachola", "contatos", ["fichar"], cond("leitura mental (dificuldade 2, reação Teimosia)"))]),
    P("mao-mental", "Mão mental", "cachola", 42, "PM", "Pega e larga objetos a uma área; empurrar, levantar e prender objetos a uma área com Cachola no lugar de Músculos, e lançar com Cachola no lugar de Confusão.",
      [sub("cachola", "musculos", ["empurrar", "levantar", "prender"], cond("com a mente, em objetos")), sub("cachola", "confusao", ["lancar"], cond("com a mente"))]),
    P("medico", "Médico", "cachola", 42, "", "+2 em curar.", [bonus(2, ["curar"])]),
    P("mente-cientifica", "Mente científica", "cachola", 42, "", "Reage a encantamentos com Cachola no lugar de Teimosia; pode curar estados mágicos com Cachola.", [sub("cachola", "teimosia", null, { em: "reacoes", contra: ["conjurar"] })]),
    P("meticuloso", "Meticuloso", "cachola", 42, "", "Cachola no lugar de Esperteza em buscar.", [sub("cachola", "esperteza", ["buscar"])]),
    P("razoavel", "Razoável", "cachola", 42, "", "Cachola no lugar de Maneirice para convencer.", [sub("cachola", "maneirice", ["convencer"])]),
    P("telepatia", "Telepatia", "cachola", 42, "PM", "Ações sociais sem falar, a até duas áreas, mesmo paralisado.", [NARRA], { liberaSocialParalisado: true }),

    /* ---------------- Contatos (p. 43–44) ---------------- */
    P("autoridade", "Autoridade", "contatos", 42, "E", "No contexto do campo escolhido, anima com Contatos no lugar de Maneirice e +1.", [sub("contatos", "maneirice", ["animar"], cond("contexto do campo escolhido")), bonus(1, ["animar"], cond("contexto do campo escolhido"))], { especificacao: "O campo (ciência, magia, festas...)" }),
    P("bom-partido", "Bom partido", "contatos", 42, "", "Contatos no lugar de Maneirice para flertar; −2 se o alvo está enamorado de outro.", [sub("contatos", "maneirice", ["flertar"]), bonus(-2, ["flertar"], cond("o alvo está enamorado de outro"))]),
    P("crivel", "Crível", "contatos", 42, "", "Contatos no lugar de Falastrice em enganar.", [sub("contatos", "falastrice", ["enganar"])]),
    P("discreto", "Discreto", "contatos", 43, "", "Contatos no lugar de Falastrice em esconder.", [sub("contatos", "falastrice", ["esconder"])]),
    P("familia-grande", "Família grande", "contatos", 43, "", "+2 em contatar alguém genérico de uma profissão (um parente).", [bonus(2, ["contatar"], cond("procurando alguém genérico de uma profissão"))]),
    P("festeiro", "Festeiro", "contatos", 43, "", "Sucesso automático em ações sociais numa festa.", [auto(1, null, cond("numa festa", { escopo: "social" }))]),
    P("infame", "Infame", "contatos", 43, "", "Contatos no lugar de Teimosia para assustar.", [sub("contatos", "teimosia", ["assustar"])]),
    P("influente", "Influente", "contatos", 43, "", "Sucesso automático em convencer para entrar onde não deveria.", [auto(1, ["convencer"], cond("entrar de penetra"))]),
    P("jeito-com-pessoas", "Jeito com pessoas", "contatos", 43, "", "Em fichar, sucesso com 3 ou mais.", [facil(["fichar"])]),
    P("legal", "Legal", "contatos", 43, "", "Sucesso automático em impressionar.", [auto(1, ["impressionar"])]),
    P("popular", "Popular", "contatos", 43, "E", "Ao convencer, afeta com um teste todos os presentes do grupo escolhido.", [NARRA], { especificacao: "O grupo (pessoas doces, aventureiros...)" }),
    P("reputacao", "Reputação", "contatos", 43, "", "Contatos no lugar de Maneirice para convencer.", [sub("contatos", "maneirice", ["convencer"])]),
    P("respeitavel", "Respeitável", "contatos", 43, "", "+2 nas reações a convencer e enganar.", [bonus(2, null, { em: "reacoes", contra: ["convencer", "enganar"] })]),
    P("viajante", "Viajante", "contatos", 44, "", "Contatos no lugar de Cachola em saber sobre história, geografia e lendas.", [sub("contatos", "cachola", ["saber"], cond("história, geografia ou lendas"))]),

    /* ---------------- Esperteza (p. 45–47) ---------------- */
    P("astuto", "Astuto", "esperteza", 44, "", "+1 ponto de experiência ao fim de cada sessão.", [{ tipo: "xpExtra", valor: 1 }]),
    P("atento", "Atento", "esperteza", 44, "P", "+1 em perceber e nas reações a espreitar; com 1 ponto de Herói ignora na hora o estado surpreso, qualquer que seja a duração.", [bonus(1, ["perceber"]), bonus(1, null, { em: "reacoes", contra: ["espreitar"] }), ph(1, "Ignorar surpreso")]),
    P("autodidata", "Autodidata", "esperteza", 44, "P", "Esperteza no lugar de Cachola em ciência, estudar e saber.", [sub("esperteza", "cachola", ["ciencia", "estudar", "saber"])]),
    P("chef", "Chef", "esperteza", 44, "", "Sucesso automático em cozinhar.", [auto(1, ["cozinhar"])]),
    P("copiador", "Copiador", "esperteza", 44, "", "Em imitar, cada magnífico soma um dado sem deixar de ser magnífico.", [{ tipo: "somarExtra", acoes: ["imitar"] }]),
    P("detectar-o-mal", "Detectar o mal", "esperteza", 44, "M", "Ficha com Esperteza no lugar de Contatos quantos quiser na área, para saber se há mal primordial (vampiros, demônios...); os alvos reagem com Teimosia.", [sub("esperteza", "contatos", ["fichar"], cond("detectando o mal"))]),
    P("engenhoso", "Engenhoso", "esperteza", 44, "", "Esperteza no lugar de Jeitinho em inventar.", [sub("esperteza", "jeitinho", ["inventar"])]),
    P("incredulo", "Incrédulo", "esperteza", 44, "", "Nas reações a distrair e enganar, sucesso com 3 ou mais.", [facil(null, { em: "reacoes", contra: ["distrair", "enganar"] })]),
    P("inquietante", "Inquietante", "esperteza", 45, "", "Esperteza no lugar de Teimosia para assustar; pode dar esquisitão no lugar de assustado.", [sub("esperteza", "teimosia", ["assustar"])], { trocaEstado: { acao: "assustar", de: "assustado", para: "esquisitao" } }),
    P("intuitivo", "Intuitivo", "esperteza", 45, "", "Em buscar e nas reações a esconder, sucesso com 3 ou mais.", [facil(["buscar"]), facil(null, { em: "reacoes", contra: ["esconder"] })]),
    P("joquei", "Jóquei", "esperteza", 45, "", "Sucesso automático em cavalgar.", [auto(1, ["cavalgar"])]),
    P("olfato-agucado", "Olfato aguçado", "esperteza", 45, "", "Cheira até duas áreas; +1 em buscar, rastrear e perceber por odores; +1 nas reações a espreitar e esconder quando o olfato ajuda.",
      [bonus(1, ["buscar", "rastrear", "perceber"], cond("usando o olfato")), bonus(1, null, cond("o olfato ajuda", { em: "reacoes", contra: ["espreitar", "esconder"] }))]),
    P("olho-critico", "Olho crítico", "esperteza", 45, "", "Esperteza no lugar de Contatos para fichar alguém diante de você.", [sub("esperteza", "contatos", ["fichar"], cond("o alvo está diante de você"))]),
    P("pontaria", "Pontaria", "esperteza", 45, "", "Ataques à distância com Esperteza no lugar de Confusão; obstáculos não aumentam a dificuldade.", [sub("esperteza", "confusao", ["atacar"], cond("ataque com arma de alcance"))], { ignoraObstaculos: true }),
    P("raios-oculares", "Raios oculares", "esperteza", 45, "M", "Ataca com Esperteza no lugar de Confusão usando os raios dos olhos, a uma área; com 1 ponto de Herói, também se defende de ataques com Esperteza.",
      [sub("esperteza", "confusao", ["atacar"], cond("raios oculares")), sub("esperteza", "confusao", null, cond("defesa com raios (1 ponto de Herói)", { em: "reacoes", contra: ["atacar"], custoPH: 1 }))]),
    P("rapido", "Rápido", "esperteza", 45, "", "Age sempre primeiro (entre vários rápidos, a iniciativa normal); com 1 ponto de Herói, uma ação ou movimento extra no turno.", [{ tipo: "iniciativa" }, ph(1, "Ação ou movimento extra")]),
    P("ver-fraqueza", "Ver fraqueza", "esperteza", 45, "P", "Esperteza no lugar de Músculos em soltar-se (de amarras), bloquear e quebrar.", [sub("esperteza", "musculos", ["bloquear", "quebrar"]), sub("esperteza", "musculos", ["soltar-se"], cond("contra amarras, não contra alguém"))]),

    /* ---------------- Falastrice (p. 47–50) ---------------- */
    P("autoengano", "Autoengano", "falastrice", 46, "", "Falastrice no lugar de Teimosia para concentrar-se.", [sub("falastrice", "teimosia", ["concentrar-se"])]),
    P("dissimulado", "Dissimulado", "falastrice", 46, "", "+1 em esconder.", [bonus(1, ["esconder"])]),
    P("egocentrico", "Egocêntrico", "falastrice", 46, "", "Anima ou canta para si mesmo com Falastrice no lugar de Maneirice.", [sub("falastrice", "maneirice", ["animar", "cantar"], cond("sobre si mesmo"))]),
    P("escapista", "Escapista", "falastrice", 46, "", "Soltar-se de cordas e correntes (não de alguém) com Falastrice no lugar de Músculos e +1.", [sub("falastrice", "musculos", ["soltar-se"], cond("amarras, não alguém")), bonus(1, ["soltar-se"], cond("amarras, não alguém"))]),
    P("fanfarrao", "Fanfarrão", "falastrice", 46, "", "Falastrice no lugar de Contatos para impressionar.", [sub("falastrice", "contatos", ["impressionar"])]),
    P("farsante", "Farsante", "falastrice", 46, "", "Em enganar, sucesso com 3 ou mais.", [facil(["enganar"])]),
    P("fintar", "Fintar", "falastrice", 46, "", "Falastrice no lugar de Músculos em esquivar e no lugar de Confusão nas reações a atacar e lançar.", [sub("falastrice", "musculos", ["esquivar"]), sub("falastrice", "confusao", null, { em: "reacoes", contra: ["atacar", "lancar"] })]),
    P("flutuar", "Flutuar", "falastrice", 46, "P", "Desliza sobre o chão: Falastrice no lugar de Músculos em cair, correr e esquivar.", [sub("falastrice", "musculos", ["cair", "correr", "esquivar"])]),
    P("furtivo", "Furtivo", "falastrice", 46, "", "Se o alvo está distraído ou concentrado, ou você está escondido: ataca com Falastrice no lugar de Confusão e +1.", [sub("falastrice", "confusao", ["atacar"], cond("alvo distraído/concentrado ou você escondido")), bonus(1, ["atacar"], cond("alvo distraído/concentrado ou você escondido"))]),
    P("gabar-se", "Gabar-se", "falastrice", 46, "", "Falastrice no lugar de Maneirice para flertar.", [sub("falastrice", "maneirice", ["flertar"])]),
    P("incorporeo", "Incorpóreo", "falastrice", 47, "PM", "Fica incorpóreo com um movimento: não pode ser alvo de ações físicas, mas as faz normalmente.", [{ tipo: "forma", forma: "incorporeo", imuneFisico: true }]),
    P("inflar-se", "Inflar-se", "falastrice", 47, "", "Falastrice no lugar de Teimosia para assustar.", [sub("falastrice", "teimosia", ["assustar"])]),
    P("ligeiro", "Ligeiro", "falastrice", 47, "", "Em roubar, sucesso com 3 ou mais.", [facil(["roubar"])]),
    P("massageador-de-ego", "Massageador de Ego", "falastrice", 47, "", "Falastrice no lugar de Maneirice para animar.", [sub("falastrice", "maneirice", ["animar"])]),
    P("rei-do-drama", "Rei do drama", "falastrice", 47, "", "Ganha 1 ponto de Herói a cada teste que termina sem nenhum sucesso.", [{ tipo: "reiDoDrama" }]),
    P("sigiloso", "Sigiloso", "falastrice", 47, "", "+1 em espreitar.", [bonus(1, ["espreitar"])]),
    P("substituidor", "Substituidor", "falastrice", 47, "", "Com uma cena de preparo, se faz passar por alguém conhecido do mesmo tamanho; quem conhece o original pede um enganar a cada encontro. (Poderosa ou mágica: o disfarce leva um movimento.)", [NARRA], { variantePoderosa: "O disfarce leva só um movimento." }),
    P("tagarela", "Tagarela", "falastrice", 47, "", "Falastrice no lugar de Maneirice para convencer; os magníficos podem dar confuso no lugar de crédulo.", [sub("falastrice", "maneirice", ["convencer"])]),
    P("teleporte", "Teleporte", "falastrice", 47, "ME", "Com um movimento e 1 ponto de Herói, vai de um lugar a outro a qualquer distância, cumprida a condição escolhida.", [ph(1, "Teleportar-se")], { especificacao: "A condição do teleporte" }),
    P("trapaceiro", "Trapaceiro", "falastrice", 48, "", "Falastrice no lugar de Esperteza em jogar e +2; falhar revela a trapaça.", [sub("falastrice", "esperteza", ["jogar"]), bonus(2, ["jogar"], cond("trapaceando", { padrao: true }))]),
    P("trambiqueiro", "Trambiqueiro", "falastrice", 48, "", "Em distrair, sucesso com 3 ou mais.", [facil(["distrair"])]),

    /* ---------------- Maneirice (p. 49–51) ---------------- */
    P("amigavel", "Amigável", "maneirice", 48, "", "Maneirice no lugar de Contatos para contatar um amigo que resolva.", [sub("maneirice", "contatos", ["contatar"], cond("procurando um amigo"))]),
    P("apaixonado", "Apaixonado", "maneirice", 48, "", "Ao gastar um ponto de Herói para somar dados, soma três em vez de dois.", [{ tipo: "phDados", valor: 3 }]),
    P("cancao-magica", "Canção mágica", "maneirice", 48, "M", "Em cantar, cada magnífico soma um dado sem deixar de ser magnífico, e a canção pode pôr o estado que quiser.", [{ tipo: "somarExtra", acoes: ["cantar"] }]),
    P("don-juan", "Don Juan", "maneirice", 49, "", "+3 na primeira vez que flerta com alguém; −1 nas vezes seguintes com a mesma pessoa.", [bonus(3, ["flertar"], cond("primeira vez com esse personagem")), bonus(-1, ["flertar"], cond("já flertou com esse personagem antes"))]),
    P("empatia-animal", "Empatia animal", "maneirice", 49, "", "Ações sociais funcionam com animais; Maneirice no lugar de Esperteza para cavalgar.", [sub("maneirice", "esperteza", ["cavalgar"])]),
    P("encantador", "Encantador", "maneirice", 49, "", "Maneirice no lugar de Falastrice em enganar.", [sub("maneirice", "falastrice", ["enganar"])]),
    P("enganador", "Enganador", "maneirice", 49, "", "Maneirice no lugar de Falastrice para roubar.", [sub("maneirice", "falastrice", ["roubar"])]),
    P("entusiasta", "Entusiasta", "maneirice", 49, "", "+2 em animar.", [bonus(2, ["animar"])]),
    P("esponjoso", "Esponjoso", "maneirice", 49, "P", "Dano contundente (quedas, socos, porretes, esmagamento) cai pela metade, arredondando para baixo.", [{ tipo: "protecao", reduz: "metade", contraDano: "contundente" }]),
    P("labia", "Lábia", "maneirice", 49, "", "+1 em convencer.", [bonus(1, ["convencer"])]),
    P("lider", "Líder", "maneirice", 49, "", "Quando anima alguém para uma ação, também fica inspirado para essa ação.", [NARRA], { aoAnimar: { estado: "inspirado", alvo: "si" } }),
    P("metamorfo", "Metamorfo", "maneirice", 50, "ME", "Com um movimento e 1 ponto de Herói, vira o tipo de coisa ou animal escolhido (tamanho e atributos a critério do mestre); voltar custa um movimento.", [{ tipo: "forma", forma: "metamorfo", livre: true }, ph(1, "Transformar-se")], { especificacao: "No que se transforma" }),
    P("muito-legal", "Muito legal", "maneirice", 50, "", "Maneirice no lugar de Confusão nas reações a atacar e lançar.", [sub("maneirice", "confusao", null, { em: "reacoes", contra: ["atacar", "lancar"] })]),
    P("negociador", "Negociador", "maneirice", 50, "", "Sucesso automático em convencer para negociar.", [auto(1, ["convencer"], cond("negociação, compra ou venda"))]),
    P("poeta", "Poeta", "maneirice", 50, "", "Em convencer ou enganar falando em verso, cada magnífico soma um dado sem deixar de ser magnífico.", [{ tipo: "somarExtra", acoes: ["convencer", "enganar"], aplicacao: "condicional", condicao: "falando em verso" }]),
    P("reconfortar", "Reconfortar", "maneirice", 50, "", "Maneirice no lugar de Cachola para curar outros (em si mesmo, continua Cachola).", [sub("maneirice", "cachola", ["curar"], cond("curando outro personagem"))]),
    P("sedutor", "Sedutor", "maneirice", 50, "", "+1 em flertar.", [bonus(1, ["flertar"])]),
    P("sorriso-torto", "Sorriso torto", "maneirice", 50, "", "Maneirice no lugar de Teimosia para assustar.", [sub("maneirice", "teimosia", ["assustar"])]),
    P("voz-melodiosa", "Voz melodiosa", "maneirice", 50, "", "+2 em cantar.", [bonus(2, ["cantar"])]),

    /* ---------------- Teimosia (p. 51–56) ---------------- */
    P("azedo", "Azedo", "teimosia", 51, "", "Sucesso automático nas reações a convencer e flertar.", [auto(1, null, { em: "reacoes", contra: ["convencer", "flertar"] })]),
    P("aterrorizar", "Aterrorizar", "teimosia", 51, "ME", "Assusta com sucesso em 3 ou mais e pode deixar o alvo paralisado em vez de assustado.", [facil(["assustar"])], { especificacao: "Como aterroriza", trocaEstado: { acao: "assustar", de: "assustado", para: "paralisado" } }),
    P("birrento", "Birrento", "teimosia", 51, "", "Ao falhar, pode ficar furioso; se a falha teve zero sucessos, fica furioso obrigatoriamente.", [{ tipo: "birrento" }]),
    P("cabecudo", "Cabeçudo", "teimosia", 51, "", "+2 nas reações a convencer e a magias que forçam a agir (enfeitiçar, hipnose, raio enfeitiçante).", [bonus(2, null, { em: "reacoes", contra: ["convencer"] }), bonus(2, null, cond("magia que força a agir", { em: "reacoes" }))]),
    P("chapeu-magico", "Chapéu mágico", "teimosia", 51, "M", "Teimosia no lugar de Jeitinho em equipar-se enquanto tiver o chapéu; perdê-lo dá 1 ponto de Herói.", [sub("teimosia", "jeitinho", ["equipar-se"], cond("com o chapéu", { padrao: true }))]),
    P("controle-mental", "Controle mental", "teimosia", 51, "PM", "Como prender, com Teimosia na ação e na reação: decide o que o controlado faz no turno dele (conta como um movimento seu); ele só escapa da ordem gastando 1 ponto de Herói (e fica parado) e só pode soltar-se com Teimosia.", [sub("teimosia", "musculos", ["prender"], cond("controle mental"))], { reacao: "teimosia" }),
    P("curador", "Curador", "teimosia", 52, "M", "Teimosia no lugar de Cachola para curar; cura também estados mágicos.", [sub("teimosia", "cachola", ["curar"])]),
    P("elemental", "Elemental", "teimosia", 52, "ME", "Um ser do elemento escolhido: ligado à escola correspondente; o toque dá o estado do elemento; −2 no dano do próprio elemento e dano dobrado do elemento oposto.", [{ tipo: "protecao", reduz: 2, contraDano: "elemento" }, { tipo: "elemental" }], { especificacao: "O elemento (fogo, água/gelo, terra, ar)" }),
    P("enfeiticar", "Enfeitiçar", "teimosia", 52, "PME", "Como convencer com Teimosia, dificuldade 0, contra todos da área que percebam o feitiço: ficam enfeitiçados na ação escolhida por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] aventura).",
      [sub("teimosia", "maneirice", ["convencer"], cond("enfeitiçando"))], { especificacao: "Como enfeitiça e o que os enfeitiçados fazem", estadoNoSucesso: { chave: "enfeiticado", duracao: { tipo: "turnos", restante: 1 } } }),
    P("forma-monstruosa", "Forma monstruosa", "teimosia", 52, "M", "Muda de forma com um movimento: +1 em Músculos e Confusão, +1 em assustar, −1 em Maneirice e Falastrice.",
      [{ tipo: "forma", forma: "monstruosa", atributos: { musculos: 1, confusao: 1, maneirice: -1, falastrice: -1 }, acoes: { assustar: 1 } }]),
    P("forma-monstruosa-gigante", "Forma monstruosa gigante", "teimosia", 53, "PM", "Muda de forma com um movimento: +2 em Músculos, +1 em Confusão, +2 em assustar, −2 em Maneirice e Falastrice, e tamanho gigante.",
      [{ tipo: "forma", forma: "monstruosa-gigante", atributos: { musculos: 2, confusao: 1, maneirice: -2, falastrice: -2 }, acoes: { assustar: 2 }, tamanho: "gigante" }]),
    P("imbativel", "Imbatível", "teimosia", 53, "", "+1 nível de saúde.", [{ tipo: "saude", valor: 1 }]),
    P("incomodo", "Incômodo", "teimosia", 53, "", "Teimosia no lugar de Falastrice para distrair; pode dar confuso no lugar de concentrado.", [sub("teimosia", "falastrice", ["distrair"])], { trocaEstado: { acao: "distrair", de: "concentrado", para: "confuso" } }),
    P("insistente", "Insistente", "teimosia", 53, "", "Ao falhar, pode ficar concentrado nessa ação até conseguir.", [{ tipo: "insistente" }]),
    P("intimidador", "Intimidador", "teimosia", 53, "", "Teimosia no lugar de Maneirice para convencer; com magníficos, o alvo fica assustado em vez de convencido.", [sub("teimosia", "maneirice", ["convencer"])]),
    P("invisibilidade", "Invisibilidade", "teimosia", 53, "PM", "Com um movimento e 1 ponto de Herói, fica escondido na hora; buscar para encontrá-lo tem dificuldade 3.", [ph(1, "Ficar invisível")], { aoAtivar: { estado: "escondido", alvo: "si" } }),
    P("irascivel", "Irascível", "teimosia", 53, "", "Ao receber assustado, confuso, para baixo ou decepcionado, pode trocar por furioso.", [{ tipo: "trocaPorFurioso", estados: ["assustado", "confuso", "para-baixo", "decepcionado"] }]),
    P("lancar-raios", "Lançar raios", "teimosia", 53, "ME", "Lança raios com Teimosia no lugar de Confusão, a uma área, e pode causar estados ligados à natureza dos raios.", [sub("teimosia", "confusao", ["lancar"], cond("lançando raios"))], { especificacao: "A natureza dos raios (fogo, luz, gelo...)" }),
    P("mago", "Mago", "teimosia", 54, "PME", "Membro de uma das oito escolas: faz encantamentos dela (ver magia).", [{ tipo: "magia" }], { especificacao: "A escola", escolhaEscola: true }),
    P("maldicao", "Maldição", "teimosia", 54, "PME", "Transmite uma maldição (mudança indesejada e definitiva, que pode ser detida a tempo), combinada com o mestre.", [NARRA], { especificacao: "A maldição, como se transmite e como se reverte" }),
    P("mandao", "Mandão", "teimosia", 54, "", "Teimosia no lugar de Maneirice para animar.", [sub("teimosia", "maneirice", ["animar"])]),
    P("olhos-de-mago", "Olhos de mago", "teimosia", 54, "M", "Com magia envolvida, Teimosia no lugar de Esperteza em buscar e perceber e nas reações a esconder e espreitar.",
      [sub("teimosia", "esperteza", ["buscar", "perceber"], cond("há magia envolvida")), sub("teimosia", "esperteza", null, cond("há magia envolvida", { em: "reacoes", contra: ["esconder", "espreitar"] }))]),
    P("persistente", "Persistente", "teimosia", 54, "", "Teimosia no lugar de Esperteza em buscar.", [sub("teimosia", "esperteza", ["buscar"])]),
    P("portal", "Portal", "teimosia", 54, "PM", "Com um movimento e 1 ponto de Herói, abre um portal para outra dimensão (fica aberto 3 turnos depois que alguém atravessa, ou uma cena).", [ph(1, "Abrir um portal")]),
    P("possessao", "Possessão", "teimosia", 54, "PM", "Possui alguém com uma ação de prender feita com Teimosia (ação e reação); age com o corpo do alvo; o alvo tenta soltar-se com Teimosia uma vez por cena (mais com ponto de Herói).", [sub("teimosia", "musculos", ["prender"], cond("possessão"))], { reacao: "teimosia" }),
    P("raio-enfeiticante", "Raio enfeitiçante", "teimosia", 55, "PME", "Como lançar a duas áreas, com Teimosia na ação e na reação: em vez de dano, o alvo fica enfeitiçado na ação escolhida por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] aventura).",
      [sub("teimosia", "confusao", ["lancar"], cond("raio enfeitiçante"))], { especificacao: "A ação imposta pelo raio", estadoNoSucesso: { chave: "enfeiticado", duracao: { tipo: "turnos", restante: 1 } } }),
    P("rebelde", "Rebelde", "teimosia", 55, "", "Quem age para influenciar o seu jeito de agir (convencer, animar...) repete todos os sucessos e fica com o segundo resultado.", [{ tipo: "rebelde", acoes: ["convencer", "animar", "enganar", "flertar", "assustar", "impressionar"] }]),
    P("sugar-energia", "Sugar energia", "teimosia", 55, "PM", "Com 1 ponto de Herói, por uma cena: prender com Teimosia (ação e reação) deixa o alvo inconsciente em vez de imobilizado, e cada alvo absorvido dá +1 nível de saúde.", [ph(1, "Ativar por uma cena"), sub("teimosia", "musculos", ["prender"], cond("sugando energia"))], { reacao: "teimosia" }),
    P("transformacao", "Transformação", "teimosia", 55, "ME", "Com 1 ponto de Herói e prender com Teimosia (ação e reação), transforma o alvo no tipo escolhido por 1 turno ([M] 3 turnos, [M][M] cena, [M][M][M] história); ele tenta soltar-se com Teimosia, dificuldade 3.", [ph(1, "Transformar alguém"), sub("teimosia", "musculos", ["prender"], cond("transformando"))], { especificacao: "No que transforma os outros", reacao: "teimosia" }),
    P("translucido", "Translúcido", "teimosia", 56, "PM", "Translúcido com um movimento: +1 em espreitar, esconder (a si) e assustar, e +1 nas reações a atacar.",
      [{ tipo: "forma", forma: "translucido", acoes: { espreitar: 1, esconder: 1, assustar: 1 }, reacoes: { atacar: 1 } }]),
    P("troca-cromatica", "Troca cromática", "teimosia", 56, "M", "Muda a cor das coisas (um movimento); contra alguém é como lançar com Teimosia (ação e reação) e, no lugar do dano, o alvo muda de cor (pode ganhar um estado apropriado).", [sub("teimosia", "confusao", ["lancar"], cond("raio de cores"))], { reacao: "teimosia" }),
    P("valente", "Valente", "teimosia", 56, "", "Sucesso automático nas reações a assustar, que pode anular um magnífico (não vale diante do objeto do próprio medo).", [auto(1, null, cond("não é o objeto do seu medo", { em: "reacoes", contra: ["assustar"], padrao: true, comoMagnifico: true }))]),
    P("voar", "Voar", "teimosia", 56, "M", "Move duas áreas por movimento e ignora obstáculos que exigiriam cair, saltar ou escalar.", [{ tipo: "movimento", areas: 2, voa: true }]),
  ];

  if (K.indexar) K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/proezas.js */

/* >>> js/hda/bestiario.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · personagens, criaturas e objetos
   ---------------------------------------------------------------------
   Os blocos de jogo do capítulo 4 (personagens ilustres, p. 134–165;
   raças e criaturas, p. 166–179) e os objetos especiais (p. 194–199):
   atributos em destaque, proezas, tamanho e saúde como impressos no
   livro. Os defeitos e resumos são descrições próprias. tipo é a
   classificação narrativa sugerida (o mestre muda ao usar);
   ajusteSaude acerta a conta das caixas com o número impresso.
   ===================================================================== */

(function (global) {
  "use strict";

  var K = global.RAMAHdACatalogo = global.RAMAHdACatalogo || {};

  K.PERSONAGENS = [
    {"chave": "abracadaniel", "nome": "Abracadaniel", "pagina": 134, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"maneirice": 4, "teimosia": 3}, "proezas": [{"proeza": "esponjoso"}, {"proeza": "mago", "especificacao": "escola do ar"}]},
    {"chave": "ash", "nome": "Ash", "pagina": 135, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"falastrice": 4, "teimosia": 4}, "proezas": [{"proeza": "farsante"}, {"proeza": "egocentrico"}, {"proeza": "mago", "especificacao": "escola dimensional"}]},
    {"chave": "homem-banana", "nome": "Homem Banana", "pagina": 135, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"cachola": 3, "jeitinho": 4}, "proezas": [{"proeza": "erudito", "especificacao": "astrofísica"}, {"proeza": "gambiarra"}, {"proeza": "genio-inventor", "especificacao": "foguetes"}]},
    {"chave": "billy", "nome": "Billy", "pagina": 136, "tipo": "principal", "tamanho": "grande", "saude": 6, "atributos": {"confusao": 6, "musculos": 6, "teimosia": 4}, "proezas": [{"proeza": "historias-de-guerra"}, {"proeza": "treinado", "especificacao": "espada"}, {"proeza": "treinado", "especificacao": "manopla"}, {"proeza": "letal"}, {"proeza": "duro"}, {"proeza": "incansavel"}, {"proeza": "vigoroso"}, {"proeza": "cabecudo"}, {"proeza": "intimidador"}], "defeito": "Compulsão: resolver tudo no braço."},
    {"chave": "bmo", "nome": "BMO", "pagina": 137, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"esperteza": 5, "jeitinho": 3, "cachola": 3}, "proezas": [{"proeza": "autodidata"}, {"proeza": "copiador"}, {"proeza": "disco-rigido"}, {"proeza": "razoavel"}], "defeito": "Ilusão: dupla personalidade e manias que esconde quando acha que ninguém vê."},
    {"chave": "conde-de-limaograb", "nome": "Conde de Limãograb", "pagina": 138, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 5, "confusao": 4}, "proezas": [{"proeza": "azedo"}, {"proeza": "intimidador"}, {"proeza": "mandao"}, {"proeza": "insensivel"}]},
    {"chave": "elefante-psiquico-de-guerra-pre-historico", "nome": "Elefante Psíquico de Guerra Pré-histórico", "pagina": 139, "tipo": "principal", "tamanho": "gigante", "saude": 7, "atributos": {"cachola": 3, "musculos": 6, "jeitinho": 3}, "proezas": [{"proeza": "telepatia"}, {"proeza": "bruto"}, {"proeza": "duro"}, {"proeza": "massivo"}, {"proeza": "vigoroso"}, {"proeza": "arma-incorporada", "especificacao": "rifles laser"}, {"proeza": "reatores"}], "defeito": "Obrigação: obedece a quem recebeu o controle dele."},
    {"chave": "starchy", "nome": "Starchy", "pagina": 140, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "musculos": 3}, "proezas": [{"proeza": "cabecudo"}, {"proeza": "insistente"}, {"proeza": "panico-explosivo"}]},
    {"chave": "canelinha", "nome": "Canelinha", "pagina": 140, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 4, "contatos": 3}, "proezas": [{"proeza": "massivo"}, {"proeza": "panico-explosivo"}, {"proeza": "influente"}]},
    {"chave": "o-lich", "nome": "O Lich", "pagina": 141, "tipo": "principal", "tamanho": "grande", "saude": 5, "atributos": {"teimosia": 7, "falastrice": 5, "musculos": 4}, "proezas": [{"proeza": "controle-mental"}, {"proeza": "mago", "especificacao": "escola da morte"}, {"proeza": "possessao"}, {"proeza": "voar"}, {"proeza": "incorporeo"}, {"proeza": "substituidor"}, {"proeza": "regeneracao", "especificacao": "exceto bons sentimentos, ver fraqueza"}], "defeito": "Fraqueza aos bons sentimentos: carinho e amor (em pessoas, objetos ou lugares) causam dano a ele."},
    {"chave": "finn-o-humano", "nome": "Finn, o Humano", "pagina": 142, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 5, "confusao": 4, "jeitinho": 3}, "proezas": [{"proeza": "cabecudo"}, {"proeza": "insistente"}, {"proeza": "valente"}, {"proeza": "treinado", "especificacao": "espada"}, {"proeza": "forcas-da-fraqueza"}, {"proeza": "bem-equipado"}], "defeito": "Obrigação: ajudar quem estiver em perigo. Medo: do oceano."},
    {"chave": "flambo", "nome": "Flambo", "pagina": 143, "tipo": "principal", "tamanho": "medio", "saude": 3, "atributos": {"contatos": 3, "teimosia": 3}, "proezas": [{"proeza": "discreto"}, {"proeza": "elemental", "especificacao": "fogo"}, {"proeza": "mago", "especificacao": "fogo"}], "ajusteSaude": -1},
    {"chave": "gansinho-vizinho", "nome": "Gansinho Vizinho", "pagina": 143, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"jeitinho": 5, "maneirice": 4}, "proezas": [{"proeza": "bem-equipado"}, {"proeza": "equipamento-magico"}, {"proeza": "provedor"}, {"proeza": "negociador"}, {"proeza": "poeta"}]},
    {"chave": "gato-demoniaco", "nome": "Gato Demoníaco", "pagina": 144, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 5, "esperteza": 4}, "proezas": [{"proeza": "acrobatico"}, {"proeza": "armas-naturais"}, {"proeza": "bruto"}, {"proeza": "intuitivo"}, {"proeza": "olfato-agucado"}]},
    {"chave": "gunter", "nome": "Gunter", "pagina": 144, "tipo": "principal", "tamanho": "medio", "saude": 3, "atributos": {"esperteza": 4, "teimosia": 4}, "proezas": [{"proeza": "inquietante"}, {"proeza": "cabecudo"}, {"proeza": "incomodo"}], "ajusteSaude": -1},
    {"chave": "magico", "nome": "Mágico", "pagina": 145, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 3, "teimosia": 6, "falastrice": 4}, "proezas": [{"proeza": "duro"}, {"proeza": "mago", "especificacao": "escola dimensional"}, {"proeza": "olhos-de-mago"}, {"proeza": "voar"}, {"proeza": "farsante"}, {"proeza": "substituidor"}], "defeito": "Compulsão: aprontar e importunar os outros sempre que puder."},
    {"chave": "jake-o-cao", "nome": "Jake, o Cão", "pagina": 146, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"confusao": 3, "esperteza": 5, "musculos": 4}, "proezas": [{"proeza": "detectar-o-mal"}, {"proeza": "agarrao-poderoso"}, {"proeza": "elastico"}, {"proeza": "chef"}, {"proeza": "olfato-agucado"}, {"proeza": "alteracoes"}, {"proeza": "mudanca-de-tamanho"}], "defeito": "Compulsão: comer e vagabundear; impedido, fica cansado em vez de furioso."},
    {"chave": "hunson-abadeer-o-senhor-do-mal", "nome": "Hunson Abadeer, o Senhor do Mal", "pagina": 147, "tipo": "principal", "tamanho": "medio", "saude": 5, "atributos": {"teimosia": 6, "musculos": 6, "esperteza": 6}, "proezas": [{"proeza": "forma-monstruosa"}, {"proeza": "mago", "especificacao": "escola da morte"}, {"proeza": "sugar-energia"}, {"proeza": "regeneracao", "especificacao": "exceto se tiram seu medalhão"}, {"proeza": "vigoroso"}, {"proeza": "atento"}, {"proeza": "incredulo"}, {"proeza": "intuitivo"}, {"proeza": "rapido"}], "defeito": "Expulsável: o encantamento certo o manda de volta para a Noitosfera."},
    {"chave": "kee-oth", "nome": "Kee-Oth", "pagina": 148, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 6, "esperteza": 3}, "proezas": [{"proeza": "asas"}, {"proeza": "bruto"}, {"proeza": "fundir"}, {"proeza": "rapido"}]},
    {"chave": "lady-iris", "nome": "Lady Íris", "pagina": 148, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 5, "esperteza": 4}, "proezas": [{"proeza": "troca-cromatica"}, {"proeza": "lancar-raios", "especificacao": "luz"}, {"proeza": "voar"}, {"proeza": "atento"}, {"proeza": "olho-critico"}]},
    {"chave": "limaograb-2", "nome": "Limãograb 2", "pagina": 149, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "maneirice": 3}, "proezas": [{"proeza": "azedo"}, {"proeza": "cabecudo"}, {"proeza": "lider"}]},
    {"chave": "lemonhope", "nome": "Lemonhope", "pagina": 149, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "maneirice": 3}, "proezas": [{"proeza": "rebelde"}, {"proeza": "valente"}, {"proeza": "cancao-magica"}]},
    {"chave": "chaveiro", "nome": "Chaveiro", "pagina": 150, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"esperteza": 3, "falastrice": 3}, "proezas": [{"proeza": "chef"}, {"proeza": "tagarela"}]},
    {"chave": "mannish-o-minotauro", "nome": "Mannish, o Minotauro", "pagina": 150, "tipo": "principal", "tamanho": "grande", "saude": 5, "atributos": {"musculos": 6, "maneirice": 3}, "proezas": [{"proeza": "agarrao-poderoso"}, {"proeza": "armas-naturais"}, {"proeza": "bruto"}, {"proeza": "investida"}, {"proeza": "amigavel"}]},
    {"chave": "marceline-a-rainha-dos-vampiros", "nome": "Marceline, a Rainha dos Vampiros", "pagina": 151, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"esperteza": 3, "teimosia": 5, "maneirice": 4}, "proezas": [{"proeza": "rapido"}, {"proeza": "aterrorizar"}, {"proeza": "forma-monstruosa-gigante"}, {"proeza": "mago", "especificacao": "escola da morte"}, {"proeza": "voar"}, {"proeza": "cancao-magica"}, {"proeza": "metamorfo", "especificacao": "animais noturnos"}], "defeito": "Fraqueza: a luz do sol (e outras coisas típicas contra vampiros) causa dano."},
    {"chave": "mordomo-menta", "nome": "Mordomo Menta", "pagina": 152, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "esperteza": 3}, "proezas": [{"proeza": "mago", "especificacao": "escola da morte"}, {"proeza": "detectar-o-mal"}]},
    {"chave": "grande-mestre-dos-magos", "nome": "Grande Mestre dos Magos", "pagina": 152, "tipo": "principal", "tamanho": "grande", "saude": 5, "atributos": {"teimosia": 7, "contatos": 4}, "proezas": [{"proeza": "mago", "especificacao": "todas as escolas"}, {"proeza": "respeitavel"}]},
    {"chave": "me-mow", "nome": "Me-Mow", "pagina": 153, "tipo": "principal", "tamanho": "diminuto", "saude": 2, "atributos": {"falastrice": 4, "confusao": 3}, "proezas": [{"proeza": "furtivo"}, {"proeza": "sigiloso"}, {"proeza": "acrobatico"}]},
    {"chave": "rei-da-festa", "nome": "Rei da Festa", "pagina": 153, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"contatos": 5, "maneirice": 3}, "proezas": [{"proeza": "festeiro"}, {"proeza": "influente"}, {"proeza": "popular", "especificacao": "ursos festeiros"}, {"proeza": "lider"}]},
    {"chave": "princesa-jujuba", "nome": "Princesa Jujuba", "pagina": 154, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 3, "cachola": 5, "contatos": 4}, "proezas": [{"proeza": "insistente"}, {"proeza": "aplicado"}, {"proeza": "medico"}, {"proeza": "mente-cientifica"}, {"proeza": "autoridade", "especificacao": "ciência"}, {"proeza": "respeitavel"}], "defeito": "Responsabilidade: o bem-estar das pessoas doces (e de Ooo) vem primeiro."},
    {"chave": "princesa-caroco", "nome": "Princesa Caroço", "pagina": 155, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"maneirice": 3, "teimosia": 5, "falastrice": 4}, "proezas": [{"proeza": "empatia-animal"}, {"proeza": "birrento"}, {"proeza": "maldicao", "especificacao": "transformar-se em encaroçado"}, {"proeza": "flutuar"}, {"proeza": "rei-do-drama"}], "defeito": "Compulsão: ser o centro das atenções e que sigam seus conselhos."},
    {"chave": "princesa-de-fogo", "nome": "Princesa de Fogo", "pagina": 156, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 6, "esperteza": 4, "maneirice": 3}, "proezas": [{"proeza": "forma-monstruosa-gigante"}, {"proeza": "elemental", "especificacao": "fogo"}, {"proeza": "irascivel"}, {"proeza": "lancar-raios", "especificacao": "fogo"}, {"proeza": "voar"}, {"proeza": "incredulo"}, {"proeza": "rapido"}, {"proeza": "apaixonado"}], "defeito": "Instabilidade: sem nenhum sucesso numa reação social, os poderes descontrolam e ela derrete tudo."},
    {"chave": "princesa-frutinhas", "nome": "Princesa Frutinhas", "pagina": 157, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"maneirice": 4, "esperteza": 3}, "proezas": [{"proeza": "encantador"}, {"proeza": "reconfortar"}, {"proeza": "chef"}]},
    {"chave": "princesa-biscoito", "nome": "Princesa Biscoito", "pagina": 157, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "confusao": 3}, "proezas": [{"proeza": "birrento"}, {"proeza": "intimidador"}, {"proeza": "armado"}]},
    {"chave": "princesa-cachorro-quente", "nome": "Princesa Cachorro-Quente", "pagina": 158, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"contatos": 3, "maneirice": 3}, "proezas": [{"proeza": "respeitavel"}, {"proeza": "lider"}]},
    {"chave": "princesa-tartaruga", "nome": "Princesa Tartaruga", "proezasLivres": ["Dourar a pílula"], "pagina": 158, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"falastrice": 4, "musculos": 3}, "proezas": [{"proeza": "dissimulado"}, {"proeza": "duro"}]},
    {"chave": "rei-de-ooo", "nome": "Rei de Ooo", "pagina": 159, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"contatos": 4, "falastrice": 4}, "proezas": [{"proeza": "influente"}, {"proeza": "respeitavel"}, {"proeza": "tagarela"}, {"proeza": "farsante"}]},
    {"chave": "lorde-das-portas", "nome": "Lorde das Portas", "pagina": 159, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 3, "falastrice": 3}, "proezas": [{"proeza": "pulador"}, {"proeza": "teleporte", "especificacao": "usando portas"}]},
    {"chave": "rei-gelado", "nome": "Rei Gelado", "pagina": 160, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"confusao": 3, "teimosia": 5, "falastrice": 4}, "proezas": [{"proeza": "gelitsu"}, {"proeza": "irascivel"}, {"proeza": "mago", "especificacao": "gelo"}, {"proeza": "olhos-de-mago"}, {"proeza": "voar"}, {"proeza": "egocentrico"}, {"proeza": "rei-do-drama"}], "defeito": "Compulsão: sequestrar princesas."},
    {"chave": "rei-de-fogo", "nome": "Rei de Fogo", "pagina": 161, "tipo": "principal", "tamanho": "grande", "saude": 5, "atributos": {"teimosia": 6, "musculos": 4, "jeitinho": 3}, "proezas": [{"proeza": "elemental", "especificacao": "fogo"}, {"proeza": "irascivel"}, {"proeza": "lancar-raios", "especificacao": "fogo"}, {"proeza": "acrobatico"}, {"proeza": "duro"}, {"proeza": "blindado"}], "defeito": "Compulsão: governar, nem que seja um bando de esquilos."},
    {"chave": "ricardio-o-coracao", "nome": "Ricardio, o Coração", "pagina": 162, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"maneirice": 5, "esperteza": 4}, "proezas": [{"proeza": "don-juan"}, {"proeza": "encantador"}, {"proeza": "labia"}, {"proeza": "autodidata"}]},
    {"chave": "chamusco", "nome": "Chamusco", "pagina": 163, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 6, "musculos": 4}, "proezas": [{"proeza": "insistente"}, {"proeza": "mago", "especificacao": "escola de fogo"}, {"proeza": "voar"}, {"proeza": "acrobatico"}, {"proeza": "fugidio"}]},
    {"chave": "neptr", "nome": "Neptr", "pagina": 163, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"jeitinho": 5, "maneirice": 3}, "proezas": [{"proeza": "arma-incorporada", "especificacao": "lança tortas"}, {"proeza": "gambiarra"}, {"proeza": "inventor-rapido"}, {"proeza": "entusiasta"}]},
    {"chave": "senhor-porco", "nome": "Senhor Porco", "pagina": 164, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"contatos": 4, "maneirice": 3}, "proezas": [{"proeza": "crivel"}, {"proeza": "jeito-com-pessoas"}, {"proeza": "apaixonado"}]},
    {"chave": "senhor-bolinho", "nome": "Senhor Bolinho", "pagina": 164, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"musculos": 4, "maneirice": 3}, "proezas": [{"proeza": "panico-explosivo"}, {"proeza": "poses"}, {"proeza": "sedutor"}]},
    {"chave": "dona-tromba", "nome": "Dona Tromba", "pagina": 165, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"maneirice": 4, "esperteza": 3}, "proezas": [{"proeza": "entusiasta"}, {"proeza": "sedutor"}, {"proeza": "chef"}]},
    {"chave": "susana-forte", "nome": "Susana Forte", "pagina": 165, "tipo": "principal", "tamanho": "medio", "saude": 4, "atributos": {"esperteza": 3, "musculos": 5}, "proezas": [{"proeza": "astuto"}, {"proeza": "agarrao-poderoso"}, {"proeza": "bruto"}]},
  ];

  K.CRIATURAS = [
    {"chave": "lobos-do-abraco", "nome": "Lobos do Abraço", "pagina": 166, "tipo": "figurante", "tamanho": "medio", "saude": 2, "atributos": {"teimosia": 4}, "proezas": [{"proeza": "maldicao", "especificacao": "transformar-se em lobo do abraço"}], "ajusteSaude": 1},
    {"chave": "cavaleiros-cachorro-quente", "nome": "Cavaleiros Cachorro-Quente", "pagina": 166, "tipo": "figurante", "tamanho": "diminuto", "saude": 0, "atributos": {"musculos": 3}, "proezas": [{"proeza": "imune", "especificacao": "veneno de escorpião"}]},
    {"chave": "povo-doce", "nome": "Povo Doce", "pagina": 167, "tipo": "figurante", "tamanho": "medio", "saude": 2, "atributos": {"musculos": 3}, "proezas": [{"proeza": "panico-explosivo"}], "ajusteSaude": 1},
    {"chave": "ameboides", "nome": "Amebóides", "pagina": 167, "tipo": "secundaria", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "musculos": 3}, "proezas": [{"proeza": "aterrorizar"}, {"proeza": "voar"}, {"proeza": "regeneracao", "especificacao": "exceto dano por fogo"}]},
    {"chave": "demonios-da-noitosfera", "nome": "Demônios da Noitosfera", "pagina": 168, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 3}, "proezas": [{"proeza": "aterrorizar"}]},
    {"chave": "monstros-de-gosma", "nome": "Monstros de Gosma", "pagina": 168, "tipo": "figurante", "tamanho": "medio", "saude": 2, "atributos": {"musculos": 3}, "proezas": [{"proeza": "bruto"}], "ajusteSaude": 1},
    {"chave": "homens-cristal", "nome": "Homens Cristal", "pagina": 168, "tipo": "figurante", "tamanho": "medio", "saude": 2, "atributos": {"esperteza": 3}, "proezas": [{"proeza": "copiador"}], "ajusteSaude": 1},
    {"chave": "dragoes", "nome": "Dragões", "pagina": 169, "tipo": "secundaria", "tamanho": "gigante", "saude": 7, "atributos": {"musculos": 6, "teimosia": 3}, "proezas": [{"proeza": "asas"}, {"proeza": "bruto"}, {"proeza": "duro"}, {"proeza": "vigoroso"}, {"proeza": "lancar-raios", "especificacao": "sopro de fogo"}]},
    {"chave": "goblins", "nome": "Goblins", "pagina": 170, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"confusao": 3}, "proezas": [{"proeza": "lutador"}]},
    {"chave": "executivos", "nome": "Executivos", "pagina": 170, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"jeitinho": 4}, "proezas": [{"proeza": "genio-inventor", "especificacao": "robôs"}]},
    {"chave": "enfermeiras-palhacas", "nome": "Enfermeiras Palhaças", "pagina": 171, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"maneirice": 3}, "proezas": [{"proeza": "reconfortar"}]},
    {"chave": "esqueletos", "nome": "Esqueletos", "pagina": 172, "tipo": "figurante", "tamanho": "medio", "saude": 2, "atributos": {"musculos": 3}, "proezas": [{"proeza": "incansavel"}], "ajusteSaude": 1},
    {"chave": "fantasmas", "nome": "Fantasmas", "pagina": 172, "tipo": "secundaria", "tamanho": "medio", "saude": 4, "atributos": {"teimosia": 4, "falastrice": 3}, "proezas": [{"proeza": "aterrorizar"}, {"proeza": "invisibilidade"}, {"proeza": "incorporeo"}, {"proeza": "flutuar"}]},
    {"chave": "gnomos", "nome": "Gnomos", "pagina": 173, "tipo": "figurante", "tamanho": "pequeno", "saude": 0, "atributos": {"jeitinho": 4}, "proezas": [{"proeza": "inventor-rapido"}]},
    {"chave": "guardas-de-fogo", "nome": "Guardas de Fogo", "pagina": 173, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 4}, "proezas": [{"proeza": "elemental", "especificacao": "de fogo"}]},
    {"chave": "guardas-de-gelo", "nome": "Guardas de Gelo", "pagina": 173, "tipo": "figurante", "tamanho": "grande", "saude": 2, "atributos": {"musculos": 5}, "proezas": [{"proeza": "armas-naturais"}, {"proeza": "bruto"}, {"proeza": "toque-magico", "especificacao": "gelo"}]},
    {"chave": "guardioes-da-promessa-real", "nome": "Guardiões da Promessa Real", "pagina": 174, "tipo": "secundaria", "tamanho": "gigante", "saude": 6, "atributos": {"teimosia": 5, "esperteza": 4}, "proezas": [{"proeza": "imbativel"}, {"proeza": "lancar-raios", "especificacao": "fogo e laser"}, {"proeza": "autodidata"}, {"proeza": "detectar-o-mal"}], "ajusteSaude": -1},
    {"chave": "gnomos-malignos", "nome": "Gnomos Malignos", "pagina": 174, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 4}, "proezas": [{"proeza": "mago", "especificacao": "escola mental"}, {"proeza": "voar"}]},
    {"chave": "hiumanos", "nome": "Hiumanos", "proezasLivres": ["Audácia"], "pagina": 175, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"musculos": 3}, "proezas": [{"proeza": "barbatanas"}]},
    {"chave": "povo-limao", "nome": "Povo Limão", "pagina": 175, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 3}, "proezas": [{"proeza": "azedo"}]},
    {"chave": "lobos-de-fogo", "nome": "Lobos de Fogo", "pagina": 175, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 3}, "proezas": [{"proeza": "elemental", "especificacao": "fogo"}]},
    {"chave": "magos", "nome": "Magos", "pagina": 176, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 4}, "proezas": [{"proeza": "mago", "especificacao": "escolher escola"}, {"proeza": "olhos-de-mago"}]},
    {"chave": "golens-de-neve", "nome": "Golens de Neve", "pagina": 177, "tipo": "figurante", "tamanho": "grande", "saude": 2, "atributos": {"teimosia": 3}, "proezas": [{"proeza": "elemental", "especificacao": "gelo"}]},
    {"chave": "ursos-festeiros", "nome": "Ursos Festeiros", "pagina": 177, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"contatos": 3}, "proezas": [{"proeza": "festeiro"}]},
    {"chave": "oreclops", "nome": "Oreclops", "pagina": 177, "tipo": "figurante", "tamanho": "grande", "saude": 2, "atributos": {"musculos": 5}, "proezas": [{"proeza": "bruto"}]},
    {"chave": "guardas-banana", "nome": "Guardas Banana", "pagina": 178, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"confusao": 3}, "proezas": [{"proeza": "treinado", "especificacao": "lança"}]},
    {"chave": "unicornios", "nome": "Unicórnios", "pagina": 179, "tipo": "figurante", "tamanho": "medio", "saude": 1, "atributos": {"teimosia": 4}, "proezas": [{"proeza": "troca-cromatica"}, {"proeza": "voar"}]},
  ];

  K.OBJETOS = [
    {"chave": "armadura-magica-de-zeldron", "nome": "Armadura Mágica de Zeldron", "pagina": 194, "tipo": "objeto", "efeitos": [{"tipo": "protecao", "reduz": 2, "contraDano": "todos"}], "proezas": [{"proeza": "asas"}], "resumo": "Reduz 2 níveis de dano de cada ataque, mágico ou não; dá Asas."},
    {"chave": "carneiro-de-porcelana", "nome": "Carneiro de Porcelana", "pagina": 194, "tipo": "objeto", "efeitos": [], "proezas": [{"proeza": "incorporeo"}, {"proeza": "invisibilidade"}, {"proeza": "olhos-de-mago"}], "resumo": "Incorpóreo e invisível o tempo todo; tem Olhos de mago."},
    {"chave": "pregos-magicos", "nome": "Pregos Mágicos", "pagina": 194, "tipo": "objeto", "efeitos": [{"tipo": "atributo", "atributo": "jeitinho", "valor": 1}], "proezas": [{"proeza": "gambiarra"}], "resumo": "+1 em Jeitinho e Gambiarra; o objeto consertado ganha Arma incorporada."},
    {"chave": "colher-da-prosperidade", "nome": "Colher da Prosperidade", "pagina": 194, "tipo": "objeto", "efeitos": [], "proezas": [{"proeza": "regeneracao"}], "resumo": "Regeneração sem exceção; tira qualquer estado esfomeado."},
    {"chave": "enquiridio", "nome": "Enquirídio", "pagina": 195, "tipo": "objeto", "efeitos": [], "proezas": [{"proeza": "astuto"}, {"proeza": "erudito"}], "resumo": "Astuto e Erudito (lendas de Ooo); usado do jeito certo tem muitos outros poderes (como Portal)."},
    {"chave": "espada-de-sangue-de-demonio", "nome": "Espada de Sangue de Demônio", "pagina": 195, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 1, "acoes": ["atacar"], "em": "ambos", "contra": ["atacar"]}], "proezas": [{"proeza": "letal"}, {"proeza": "acrobatico"}, {"proeza": "duro"}, {"proeza": "vigoroso"}], "resumo": "+1 na ação e na reação de ataque; Letal, Acrobático, Duro e Vigoroso."},
    {"chave": "espada-quadridimensional", "nome": "Espada Quadridimensional", "pagina": 195, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 1, "acoes": ["atacar"], "em": "ambos", "contra": ["atacar"]}], "proezas": [{"proeza": "letal"}, {"proeza": "preciso"}], "resumo": "+1 na ação e na reação de ataque; Letal e Preciso."},
    {"chave": "espada-de-grama", "nome": "Espada de Grama", "pagina": 196, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 2, "acoes": ["atacar"]}, {"tipo": "bonus", "valor": 1, "em": "reacoes", "contra": ["atacar"]}], "proezas": [], "resumo": "Amaldiçoada: +2 na ação e +1 na reação de ataque; quando há o que cortar, convence o portador a atacar (Teimosia 5) e prende-se a ele se tentar largá-la (Músculos 5)."},
    {"chave": "espada-de-som", "nome": "Espada de Som", "pagina": 196, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 1, "acoes": ["atacar"]}, {"tipo": "bonus", "valor": 1, "acoes": ["quebrar"], "aplicacao": "condicional", "condicao": "dificuldade 1 ou menor"}], "proezas": [], "resumo": "+1 em atacar e +1 em quebrar com dificuldade 1 ou menor; pode trocar níveis de dano por turnos de aturdido."},
    {"chave": "manopla-do-heroi", "nome": "Manopla do Herói", "pagina": 196, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 2, "acoes": ["atacar"]}], "proezas": [{"proeza": "lancar-raios"}, {"proeza": "letal"}], "resumo": "Tem vontade própria (Teimosia 5): Lançar raios, +2 em atacar e Letal."},
    {"chave": "oculos-de-nerdicon", "nome": "Óculos de Nerdicon", "pagina": 197, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 2, "acoes": ["ciencia"]}], "proezas": [{"proeza": "jargao-cientifico"}, {"proeza": "mente-cientifica"}], "resumo": "+2 em ciência, Jargão científico e Mente científica (e uma temeridade perigosa)."},
    {"chave": "maca-da-gema-de-cristal", "nome": "Maçã da Gema de Cristal", "pagina": 197, "tipo": "objeto", "efeitos": [], "proezas": [{"proeza": "portal"}, {"proeza": "maldicao"}], "resumo": "Uma mordida leva à Dimensão Cristal (Portal) e transforma em ser de cristal (Maldição)."},
    {"chave": "olho-do-desejo-demoniaco", "nome": "Olho do Desejo Demoníaco", "pagina": 197, "tipo": "objeto", "efeitos": [], "proezas": [], "resumo": "Amuleto cujos poderes dependem da vontade de quem o usa (a critério do mestre)."},
    {"chave": "pocao-de-congelamento-a", "nome": "Poção de Congelamento «A»", "pagina": 198, "tipo": "objeto", "efeitos": [], "proezas": [], "resumo": "Deixa a vítima paralisada indefinidamente; a Poção de Descongelamento desfaz.", "uso": {"estado": {"chave": "paralisado", "duracao": {"tipo": "indefinido"}}}},
    {"chave": "pocao-de-pele-de-pedra", "nome": "Poção de Pele de Pedra", "pagina": 198, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": -2, "acoes": ["espreitar", "dancar", "cavalgar", "ciencia", "cozinhar", "curar", "equipar-se", "esconder", "inventar", "nadar", "reparar", "roubar"]}], "proezas": [{"proeza": "resistente"}], "resumo": "Resistente a dano físico; −2 em ações de precisão e habilidade manual."},
    {"chave": "soro-desmortizador", "nome": "Soro Desmortizador", "pagina": 198, "tipo": "objeto", "efeitos": [], "proezas": [{"proeza": "maldicao"}], "resumo": "Deixa furioso e miolo mole indefinidamente e transforma em zumbi (Maldição).", "uso": {"estados": [{"chave": "furioso", "duracao": {"tipo": "indefinido"}}, {"chave": "miolo-mole", "duracao": {"tipo": "indefinido"}}]}},
    {"chave": "telefone", "nome": "Telefone", "pagina": 199, "tipo": "objeto", "efeitos": [], "proezas": [], "resumo": "Comunicação a distância com quem tiver outro aparelho."},
    {"chave": "torta-real", "nome": "Torta Real", "pagina": 199, "tipo": "objeto", "efeitos": [], "proezas": [], "resumo": "Tira qualquer estado esfomeado; deliciosa e disputadíssima.", "uso": {"remover": ["esfomeado"]}},
    {"chave": "varinha-magica", "nome": "Varinha mágica", "pagina": 199, "tipo": "objeto", "efeitos": [{"tipo": "bonus", "valor": 1, "acoes": ["conjurar"]}], "proezas": [], "resumo": "+1 em conjurar; às vezes dá proezas como Lançar raios ou Enfeitiçar; pode guardar encantamentos preparados (p. 90)."},
  ];


  if (K.indexar) K.indexar();
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/bestiario.js */

/* >>> js/hda/motor.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · o motor de regras
   ---------------------------------------------------------------------
   Regras PURAS do livro (RetroPunk, 1ª ed., 2017), sem tela e sem rede.
   O navegador e o servidor rodam este mesmo arquivo (cópia entre
   marcadores em backend/HoraDeAventura.gs, feita por
   testes/gerar-hda-gs.js). Páginas citadas: as impressas no livro.

   Nada aqui sorteia sozinho: quem rola recebe uma função rolar() que
   devolve 1..6 (o servidor usa um sorteio criptográfico; os testes, uma
   fila combinada). Nenhuma função muda o que recebe: todas devolvem
   cópias novas.

     Dados ............ novaRolagem, converter, somarExtra, repetir,
                        contar, limiar
     Resolução ........ resolver (dificuldade ou reação), competir,
                        cooperar, magnificosDisponiveis
     Estados .......... receberEstado, fimDoTurno, fimDaCena,
                        fimDaHistoria, removerEstado, suspenderEstado
     Saúde ............ capacidadeDeSaude, aplicarDano, curar,
                        composicaoDoDano
     Iniciativa ....... ordemDeIniciativa
     Pontos de Herói .. podeGastarPH, registrarUsoPH, phDoMestre
     Magia ............ custoDoEncantamento, pagarEncantamento,
                        dificuldadeDaPocao
     Experiência ...... saldoDeXP, ofertaDeCompra
     Criação .......... espacosDoAtributo, validarCriacao
     Reserva .......... reserva (dados, limiar e automáticos de um teste,
                        com a origem de cada parcela)
   ===================================================================== */

(function (global) {
  "use strict";

  var VERSAO = 1;
  function K() { return global.RAMAHdACatalogo || {}; }

  /* ------------------------------------------------------------------
     Constantes do livro
     ------------------------------------------------------------------ */
  var ATRIBUTOS = ["jeitinho", "confusao", "musculos", "cachola", "contatos", "esperteza", "falastrice", "maneirice", "teimosia"];
  var BASE_ATRIBUTO = 2;          /* p. 19: todo atributo sem destaque vale 2 */
  var FACES = 6;
  var LIMIAR_NORMAL = 4, LIMIAR_FACIL = 3, LIMIAR_DIFICIL = 5;

  /* p. 16, 68, 74: o que muda com a classificação narrativa. */
  var TIPOS = {
    heroi:      { rotulo: "Herói", saude: 4, estados: 3, defeito: true, ph: true, jogador: true },
    principal:  { rotulo: "Personagem principal", saude: 4, estados: 3, defeito: true, ph: false, jogador: false },
    secundaria: { rotulo: "Personagem secundária", saude: 4, estados: 1, defeito: false, ph: false, jogador: false },
    figurante:  { rotulo: "Figurante", saude: 1, estados: 0, defeito: false, ph: false, jogador: false },
  };

  /* p. 125–126. saude: caixas a somar; figurante: o total de um figurante. */
  var TAMANHOS = {
    diminuto: { rotulo: "Diminuto", ordem: 0, furtividade: 2, forca: -2, saude: -2, figurante: 0 },
    pequeno:  { rotulo: "Pequeno",  ordem: 1, furtividade: 1, forca: -1, saude: -1, figurante: 0 },
    medio:    { rotulo: "Médio",    ordem: 2, furtividade: 0, forca: 0,  saude: 0,  figurante: 1 },
    grande:   { rotulo: "Grande",   ordem: 3, furtividade: -1, forca: 1, saude: 1,  figurante: 2 },
    gigante:  { rotulo: "Gigante",  ordem: 4, furtividade: -2, forca: 2, saude: 2,  figurante: 3 },
  };

  /* p. 74: a escada do tempo. Um "passo" sobe ou desce um degrau. */
  var ESCADA_DE_DURACAO = [
    { tipo: "turnos", restante: 1, rotulo: "1 turno" },
    { tipo: "turnos", restante: 3, rotulo: "3 turnos" },
    { tipo: "cena", rotulo: "Cena" },
    { tipo: "historia", rotulo: "História" },
    { tipo: "indefinido", rotulo: "Indefinido" },
  ];

  /* p. 80–81: usos dos pontos de Herói. */
  var USOS_DE_PH = {
    dados:         { rotulo: "+2 dados antes do teste" },
    repetir:       { rotulo: "Repetir dados escolhidos" },
    ignorarEstado: { rotulo: "Ignorar um estado por 1 turno" },
    curar:         { rotulo: "Recuperar até 2 níveis de saúde" },
    proeza:        { rotulo: "Ativar uma proeza" },
    encantamento:  { rotulo: "Pagar o custo de um encantamento" },
  };

  /* p. 92–93. */
  var CUSTOS_XP = { phInstantaneo: 2, trocarProeza: 10, proezaPoderosa: 20, novaProeza: 30, atributo: 50, novoAtributo: 100 };

  /* ------------------------------------------------------------------
     Utilidades
     ------------------------------------------------------------------ */
  function copiar(x) { return x == null ? x : JSON.parse(JSON.stringify(x)); }
  function inteiro(v, padrao) { var n = Math.trunc(Number(v)); return isFinite(n) ? n : (padrao || 0); }
  function limitar(v, min, max) { return Math.max(min, Math.min(max, v)); }
  function texto(v) { return v == null ? "" : String(v).trim(); }
  function chaveDe(v) {
    return texto(v).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function tipoValido(t) { return Object.prototype.hasOwnProperty.call(TIPOS, t) ? t : "heroi"; }
  function tamanhoValido(t) { return Object.prototype.hasOwnProperty.call(TAMANHOS, t) ? t : "medio"; }

  /* ------------------------------------------------------------------
     Dados (p. 62–63)
     ------------------------------------------------------------------ */

  /* Limiar de sucesso. Facilidades (3+) e dificuldades (5+) se anulam;
     iguais não somam (p. 63). fontes: [{ modo: "facilita"|"dificulta" }] */
  function limiar(fontes) {
    var f = false, d = false;
    lista(fontes).forEach(function (x) { if (x && x.modo === "facilita") f = true; if (x && x.modo === "dificulta") d = true; });
    if (f && d) return LIMIAR_NORMAL;
    if (f) return LIMIAR_FACIL;
    if (d) return LIMIAR_DIFICIL;
    return LIMIAR_NORMAL;
  }

  function faceValida(f) { f = inteiro(f, 0); if (f < 1 || f > FACES) throw new Error("face fora de 1–6: " + f); return f; }

  function novoDado(r, face, origem, extraDe) {
    r.seq = (r.seq || 0) + 1;
    return { id: "d" + r.seq, face: faceValida(face), origem: origem || "base", extraDe: extraDe || null, convertido: false, somouExtra: false, anteriores: [] };
  }

  /* opcoes: { dados, limiar, automaticos, paraBaixo }. rolar(): 1..6.
     faces: alternativa a rolar, para resultados informados por uma mesa
     presencial (a pessoa digita o que caiu). */
  function novaRolagem(opcoes, rolar, faces) {
    opcoes = opcoes || {};
    var n = Math.max(0, inteiro(opcoes.dados, 0));
    var r = {
      v: VERSAO, seq: 0, dados: [],
      limiar: [LIMIAR_FACIL, LIMIAR_NORMAL, LIMIAR_DIFICIL].indexOf(opcoes.limiar) >= 0 ? opcoes.limiar : LIMIAR_NORMAL,
      automaticos: Math.max(0, inteiro(opcoes.automaticos, 0)),
      paraBaixo: !!opcoes.paraBaixo,
      externa: !!faces,
      registro: [],
    };
    if (faces) {
      if (!Array.isArray(faces) || faces.length !== n) throw new Error("informe " + n + " resultado(s)");
      faces.forEach(function (f) { r.dados.push(novoDado(r, f, "base")); });
    } else {
      for (var i = 0; i < n; i++) r.dados.push(novoDado(r, rolar(), "base"));
    }
    return r;
  }

  function dadoDe(r, id) { for (var i = 0; i < r.dados.length; i++) if (r.dados[i].id === id) return r.dados[i]; return null; }

  /* p. 63: um 6 vira 5 (continua sucesso normal) e lança mais um dado.
     Encadeável; nunca automático; dado a dado. */
  function motivoDeConverter(r, id) {
    var d = dadoDe(r, id);
    if (!d) return "Esse dado não existe.";
    if (d.convertido) return "Esse 6 já foi convertido.";
    if (d.somouExtra) return "Esse 6 já gerou um dado extra.";
    if (d.face !== 6) return "Só um 6 pode ser convertido.";
    return "";
  }
  function converter(rolagem, id, rolar, faceInformada) {
    var motivo = motivoDeConverter(rolagem, id);
    if (motivo) return { ok: false, motivo: motivo };
    var r = copiar(rolagem), d = dadoDe(r, id);
    d.convertido = true;
    var extra = novoDado(r, faceInformada != null ? faceInformada : rolar(), "extra", id);
    r.dados.push(extra);
    r.registro.push({ tipo: "converter", dado: id, extra: extra.id, face: extra.face });
    return { ok: true, rolagem: r, extra: extra };
  }

  /* Copiador, Canção mágica, Poeta: o 6 continua magnífico E soma um
     dado (sem converter). Só quando a proeza vale para o teste. */
  function somarExtra(rolagem, id, rolar, faceInformada) {
    var motivo = motivoDeConverter(rolagem, id);
    if (motivo) return { ok: false, motivo: motivo.replace("convertido", "usado") };
    var r = copiar(rolagem), d = dadoDe(r, id);
    d.somouExtra = true;
    var extra = novoDado(r, faceInformada != null ? faceInformada : rolar(), "bonus", id);
    r.dados.push(extra);
    r.registro.push({ tipo: "somarExtra", dado: id, extra: extra.id, face: extra.face });
    return { ok: true, rolagem: r, extra: extra };
  }

  /* Repetir dados escolhidos (PH, Concentrado, Rebelde...). Um dado que
     gerou um extra (convertido ou somado) não pode ser repetido: o extra
     veio de um resultado que deixaria de existir (interpretação). */
  function motivoDeRepetir(r, id) {
    var d = dadoDe(r, id);
    if (!d) return "Esse dado não existe.";
    if (d.convertido) return "Um 6 convertido não pode ser repetido: o dado extra que ele gerou continua valendo.";
    if (d.somouExtra) return "Esse 6 já gerou um dado extra e não pode ser repetido.";
    return "";
  }
  function repetir(rolagem, ids, rolar, fonte, facesInformadas) {
    ids = lista(ids);
    if (!ids.length) return { ok: false, motivo: "Escolha ao menos um dado." };
    var vistos = {};
    for (var i = 0; i < ids.length; i++) {
      if (vistos[ids[i]]) return { ok: false, motivo: "Dado repetido na escolha." };
      vistos[ids[i]] = true;
      var m = motivoDeRepetir(rolagem, ids[i]);
      if (m) return { ok: false, motivo: m };
    }
    if (facesInformadas && facesInformadas.length !== ids.length) return { ok: false, motivo: "Informe um resultado para cada dado repetido." };
    var r = copiar(rolagem);
    var mudou = [];
    ids.forEach(function (id, k) {
      var d = dadoDe(r, id);
      d.anteriores.push(d.face);
      d.face = faceValida(facesInformadas ? facesInformadas[k] : rolar());
      mudou.push({ dado: id, de: d.anteriores[d.anteriores.length - 1], para: d.face });
    });
    r.registro.push({ tipo: "repetir", fonte: fonte || "", dados: mudou });
    return { ok: true, rolagem: r, mudou: mudou };
  }

  function classeDoDado(d, lim) {
    if (d.convertido) return "normal";
    if (d.face === 6) return "magnifico";
    if (d.face >= lim) return "normal";
    return "falha";
  }

  /* Contagem: normais, magníficos, falhas; os 1 de quem está "para
     baixo" anulam normais (p. 120); sucessos automáticos contam como
     normais (interpretação). */
  function contar(r) {
    var n = 0, m = 0, f = 0, uns = 0;
    lista(r && r.dados).forEach(function (d) {
      var c = classeDoDado(d, r.limiar || LIMIAR_NORMAL);
      if (c === "normal") n++; else if (c === "magnifico") m++; else { f++; if (d.face === 1) uns++; }
    });
    var auto = Math.max(0, inteiro(r && r.automaticos, 0));
    n += auto;
    var anulados = r && r.paraBaixo ? Math.min(uns, n) : 0;
    n -= anulados;
    return { normais: n, magnificos: m, falhas: f, uns: uns, automaticos: auto, anuladosPorUns: anulados, total: n + m };
  }

  /* ------------------------------------------------------------------
     Dificuldade, reação, competição e cooperação (p. 64–67)
     ------------------------------------------------------------------ */

  /* acao: { normais, magnificos }. reacao: idem ou null. A resistência é
     a maior entre a dificuldade e os sucessos da reação (empate: vale a
     dificuldade). É preciso MAIS sucessos que a resistência. */
  function resolver(acao, dificuldade, reacao) {
    var n = Math.max(0, inteiro(acao && acao.normais)), m = Math.max(0, inteiro(acao && acao.magnificos));
    var dif = Math.max(0, inteiro(dificuldade));
    var rn = reacao ? Math.max(0, inteiro(reacao.normais)) : 0, rm = reacao ? Math.max(0, inteiro(reacao.magnificos)) : 0;
    var usaReacao = !!reacao && (rn + rm) > dif;
    var resistencia = usaReacao ? rn + rm : dif;
    var base = { resistencia: resistencia, fonte: usaReacao ? "reacao" : "dificuldade", dificuldade: dif, reacao: reacao ? { normais: rn, magnificos: rm } : null };
    if (n + m <= resistencia) {
      return Object.assign(base, { sucesso: false, normais: 0, magnificos: 0, anulados: { normais: n, magnificos: m }, bloqueado: usaReacao });
    }
    var n0 = n, m0 = m, x;
    if (usaReacao) {
      x = Math.min(rm, m); m -= x; x = Math.min(rm - x, n); n -= x;     /* magníficos do defensor: magníficos primeiro */
      x = Math.min(rn, n); n -= x; x = Math.min(rn - x, m); m -= x;     /* normais do defensor: normais primeiro */
    } else {
      x = Math.min(dif, n); n -= x; m -= Math.min(dif - x, m);          /* dificuldade: normais primeiro */
    }
    return Object.assign(base, { sucesso: true, normais: n, magnificos: m, anulados: { normais: n0 - n, magnificos: m0 - m }, bloqueado: false });
  }

  /* p. 65: entre os bem-sucedidos vence quem tem mais magníficos; depois
     mais normais; igualdade completa é empate. */
  function competir(participantes) {
    var ok = lista(participantes).filter(function (p) { return p && p.sucesso; });
    if (!ok.length) return { vencedor: null, empatados: [], ninguem: true };
    ok.sort(function (a, b) { return (b.magnificos - a.magnificos) || (b.normais - a.normais); });
    var topo = ok.filter(function (p) { return p.magnificos === ok[0].magnificos && p.normais === ok[0].normais; });
    if (topo.length > 1) return { vencedor: null, empatados: topo.map(function (p) { return p.id; }), ninguem: false };
    return { vencedor: ok[0].id, empatados: [], ninguem: false };
  }

  /* p. 67: +1 de dificuldade por participante extra; soma tudo antes de
     descontar a dificuldade coletiva. */
  function cooperar(contagens, dificuldadeBase) {
    var cs = lista(contagens);
    var soma = { normais: 0, magnificos: 0 };
    cs.forEach(function (c) { soma.normais += Math.max(0, inteiro(c.normais)); soma.magnificos += Math.max(0, inteiro(c.magnificos)); });
    var dif = Math.max(0, inteiro(dificuldadeBase)) + Math.max(0, cs.length - 1);
    var r = resolver(soma, dif, null);
    r.participantes = cs.length;
    r.soma = soma;
    return r;
  }

  /* Magníficos que sobraram, menos os já destinados a efeitos. */
  function magnificosDisponiveis(resultado, alocacoes) {
    var usados = 0;
    lista(alocacoes).forEach(function (a) { usados += Math.max(0, inteiro(a.custo)); });
    return Math.max(0, inteiro(resultado && resultado.magnificos) - usados);
  }
  function validarAlocacao(resultado, alocacoes) {
    var usados = 0, chaves = {};
    var as = lista(alocacoes);
    for (var i = 0; i < as.length; i++) {
      var a = as[i];
      if (inteiro(a.custo) < 1) return "Cada efeito custa ao menos um magnífico.";
      if (a.exclusivo && chaves[a.exclusivo]) return "Esses efeitos não podem ser combinados.";
      if (a.exclusivo) chaves[a.exclusivo] = true;
      usados += inteiro(a.custo);
    }
    if (usados > inteiro(resultado && resultado.magnificos)) return "Magníficos insuficientes: " + usados + " pedidos, " + inteiro(resultado && resultado.magnificos) + " disponíveis.";
    return "";
  }

  /* ------------------------------------------------------------------
     Estados (p. 68–69, 118–124)
     ------------------------------------------------------------------ */

  function defEstado(chave, extras) {
    if (extras && extras[chave]) return extras[chave];
    var porChave = K().ESTADO_POR_CHAVE || {};
    /* Estados Homebrew: a cópia registrada por RAMAHdA.normalizar. */
    return porChave[chave] || (K().ESTADOS_HOMEBREW || {})[chave] || { chave: chave, nome: chave, ignora: [], cancela: [] };
  }

  function pesoDaDuracao(d) {
    d = d || {};
    if (d.tipo === "turnos") return Math.max(0, inteiro(d.restante, 1));
    if (d.tipo === "cena") return 100;
    if (d.tipo === "historia") return 200;
    return 300;                                  /* indefinido */
  }
  function rotuloDaDuracao(d) {
    d = d || {};
    if (d.tipo === "turnos") { var n = Math.max(1, inteiro(d.restante, 1)); return n === 1 ? "1 turno" : n + " turnos"; }
    if (d.tipo === "cena") return "Cena";
    if (d.tipo === "historia") return "História";
    return "Indefinido";
  }
  function duracaoNormalizada(d) {
    d = d || {};
    if (d.tipo === "turnos") return { tipo: "turnos", restante: limitar(inteiro(d.restante, 1), 1, 99) };
    if (d.tipo === "cena" || d.tipo === "historia") return { tipo: d.tipo };
    return { tipo: "indefinido" };
  }
  /* Um "passo" na escada (p. 74): +1 sobe, −1 desce. */
  function passoDeDuracao(d, passos) {
    var p = pesoDaDuracao(d), idx = 0;
    for (var i = 0; i < ESCADA_DE_DURACAO.length; i++) if (pesoDaDuracao(ESCADA_DE_DURACAO[i]) <= p) idx = i;
    idx = limitar(idx + inteiro(passos), 0, ESCADA_DE_DURACAO.length - 1);
    var e = ESCADA_DE_DURACAO[idx];
    return e.tipo === "turnos" ? { tipo: "turnos", restante: e.restante } : { tipo: e.tipo };
  }

  function mesmoParametro(a, b) { return chaveDe(a) === chaveDe(b); }

  /* spec: { chave, param: "mesmo"|"outro"|undefined, exceto: [] } */
  function casa(spec, existente, novo) {
    if (!spec) return false;
    if (spec.chave === "*") return lista(spec.exceto).indexOf(existente.chave) < 0;
    if (spec.chave !== existente.chave) return false;
    if (spec.param === "mesmo") return mesmoParametro(existente.parametro, novo.parametro);
    if (spec.param === "outro") return !mesmoParametro(existente.parametro, novo.parametro);
    return true;
  }

  /* Recebe um estado na ordem da p. 69: ignorar → cancelar → capacidade
     → registrar. Devolve a lista nova e o que aconteceu.
       novo: { id, chave, parametro, duracao, origem, turnoAplicado }
       ctx:  { capacidade, descartar (id escolhido no empate), defs } */
  function receberEstado(listaAtual, novo, ctx) {
    ctx = ctx || {};
    var atual = copiar(lista(listaAtual));
    var n = {
      id: texto(novo.id) || ("e" + (atual.length + 1)),
      chave: texto(novo.chave),
      parametro: texto(novo.parametro),
      duracao: duracaoNormalizada(novo.duracao),
      origem: texto(novo.origem),
      turnoAplicado: novo.turnoAplicado != null ? String(novo.turnoAplicado) : null,
      aplicadoEm: novo.aplicadoEm || null,
      magico: !!novo.magico,
      intensidade: Math.max(0, inteiro(novo.intensidade)),
    };
    if (novo.homebrew && typeof novo.homebrew === "object") n.homebrew = copiar(novo.homebrew);
    var defNovo = defEstado(n.chave, ctx.defs);
    var res = { ok: true, resultado: "adicionado", estado: n, ignoradoPor: null, cancelados: [], descartados: [], renovado: null, foraDeCombate: false, descarteEmpatado: false, candidatos: [] };

    /* 1. Algum estado ativo ignora o novo? */
    for (var i = 0; i < atual.length; i++) {
      var e = atual[i], de = defEstado(e.chave, ctx.defs);
      var regra = lista(de.ignora).filter(function (s) { return casa(s, n, e); })[0];
      if (regra) {
        res.resultado = "ignorado";
        res.ignoradoPor = e;
        if (regra.descartaEste) {               /* congelado que recebe queimando (p. 120) */
          res.descartados.push(e);
          atual.splice(i, 1);
        }
        res.lista = atual;
        return res;
      }
    }

    /* 2. Cancelamentos do novo (não são simétricos). */
    var resto = [];
    atual.forEach(function (e) {
      var cancela = lista(defNovo.cancela).some(function (s) { return casa(s, e, n); });
      if (cancela) res.cancelados.push(e); else resto.push(e);
    });
    atual = resto;

    /* Mesmo estado com o mesmo parâmetro: fica um, com a duração e a
       intensidade maiores. */
    for (var j = 0; j < atual.length; j++) {
      if (atual[j].chave === n.chave && mesmoParametro(atual[j].parametro, n.parametro)) {
        if (pesoDaDuracao(n.duracao) > pesoDaDuracao(atual[j].duracao)) {
          atual[j].duracao = n.duracao; atual[j].turnoAplicado = n.turnoAplicado; atual[j].origem = n.origem || atual[j].origem;
        }
        if (n.intensidade > inteiro(atual[j].intensidade)) atual[j].intensidade = n.intensidade;
        res.resultado = "renovado";
        res.renovado = atual[j];
        res.lista = atual;
        return res;
      }
    }

    /* 3. Capacidade (3 heróis e principais; 1 secundárias; figurantes
       saem de combate ao receber um estado). */
    var cap = ctx.capacidade == null ? 3 : Math.max(0, inteiro(ctx.capacidade));
    if (cap === 0) {
      res.foraDeCombate = true;
    } else {
      while (atual.length + 1 > cap) {
        var menor = Math.min.apply(null, atual.map(function (e) { return pesoDaDuracao(e.duracao); }));
        var empatados = atual.filter(function (e) { return pesoDaDuracao(e.duracao) === menor; });
        var alvo = empatados[0];
        if (empatados.length > 1) {
          res.descarteEmpatado = true;
          res.candidatos = empatados.map(function (e) { return e.id; });
          var escolhido = empatados.filter(function (e) { return e.id === ctx.descartar; })[0];
          if (escolhido) alvo = escolhido;
          else empatados.forEach(function (e) { if (inteiro(e.ordem) < inteiro(alvo.ordem)) alvo = e; });
        }
        res.descartados.push(alvo);
        atual = atual.filter(function (e) { return e !== alvo; });
      }
    }

    /* 4. Registra. */
    n.ordem = 1 + atual.reduce(function (mx, e) { return Math.max(mx, inteiro(e.ordem)); }, 0);
    n.ordem = Math.max(n.ordem, inteiro(novo.ordem));
    atual.push(n);
    res.lista = atual;
    return res;
  }

  /* Prévia: o que aconteceria, sem decidir (para perguntar antes). */
  function previaDeEstado(listaAtual, novo, ctx) {
    var r = receberEstado(listaAtual, novo, Object.assign({}, ctx, { descartar: null }));
    return { resultado: r.resultado, ignoradoPor: r.ignoradoPor, cancelados: r.cancelados, descartados: r.descartados, descarteEmpatado: r.descarteEmpatado, candidatos: r.candidatos, foraDeCombate: r.foraDeCombate };
  }

  function removerEstado(listaAtual, id) {
    var atual = lista(listaAtual);
    var achado = atual.filter(function (e) { return e.id === id; })[0] || null;
    return { lista: copiar(atual.filter(function (e) { return e.id !== id; })), removido: achado };
  }

  /* Ignorar por 1 turno (PH, p. 80): o estado fica, os efeitos somem até
     o fim do próximo turno do personagem. */
  function suspenderEstado(listaAtual, id, turnoId) {
    var atual = copiar(lista(listaAtual)), achou = false;
    atual.forEach(function (e) { if (e.id === id) { e.suspenso = { turno: turnoId != null ? String(turnoId) : null }; achou = true; } });
    return { ok: achou, lista: atual, motivo: achou ? "" : "Esse estado não está mais ativo." };
  }
  function estadoAtivo(e) { return !!e && !e.suspenso; }

  /* Fim do turno DO PERSONAGEM afetado (p. 73): 3→2, 2→1, 1→sai. Um
     estado aplicado neste mesmo turno não conta (dura até o turno
     seguinte). Queimando tira 1 de saúde por turno (p. 118). */
  function fimDoTurno(listaAtual, turnoId) {
    var tid = turnoId != null ? String(turnoId) : null;
    var eventos = [], restam = [], expirados = [];
    copiar(lista(listaAtual)).forEach(function (e) {
      if (e.chave === "queimando" && estadoAtivo(e)) eventos.push({ tipo: "queimar", estado: e.id, dano: 1 });
      if (e.suspenso) delete e.suspenso;
      if (e.duracao && e.duracao.tipo === "turnos") {
        if ((tid != null && e.turnoAplicado === tid) || e.turnoAplicado === CENA_SEGUINTE) { restam.push(e); return; }
        e.duracao.restante = Math.max(0, inteiro(e.duracao.restante, 1) - 1);
        e.turnoAplicado = null;
        if (e.duracao.restante <= 0) { expirados.push(e); return; }
      }
      restam.push(e);
    });
    return { lista: restam, expirados: expirados, eventos: eventos };
  }
  /* Um estado que as ações de cena inteira dão "para a cena seguinte"
     (dançar, cantar, jogar) atravessa UM fim de cena: a marca vai no
     lugar do turno em que ele foi aplicado e sai nessa passagem. */
  var CENA_SEGUINTE = "cena-seguinte";
  /* Fim da cena: saem os de turnos e de cena (turnos só existem dentro
     de uma cena — interpretação). Fim da história: também os de história. */
  function fimDaCena(listaAtual, historia) {
    var restam = [], expirados = [];
    copiar(lista(listaAtual)).forEach(function (e) {
      var t = e.duracao && e.duracao.tipo;
      if (e.turnoAplicado === CENA_SEGUINTE && !historia) { e.turnoAplicado = null; delete e.suspenso; restam.push(e); return; }
      if (t === "turnos" || t === "cena") expirados.push(e); else { delete e.suspenso; restam.push(e); }
    });
    return { lista: restam, expirados: expirados };
  }
  function fimDaHistoria(listaAtual) {
    var c = fimDaCena(listaAtual, true), restam = [], expirados = c.expirados.slice();
    c.lista.forEach(function (e) { if (e.duracao && e.duracao.tipo === "historia") expirados.push(e); else restam.push(e); });
    return { lista: restam, expirados: expirados };
  }

  /* ------------------------------------------------------------------
     Saúde, dano e proteção (p. 74–78)
     ------------------------------------------------------------------ */

  /* extras: caixas de proezas (Vigoroso...) e temporárias. */
  function capacidadeDeSaude(tipo, tamanho, extras) {
    var t = TIPOS[tipoValido(tipo)], z = TAMANHOS[tamanhoValido(tamanho)];
    var partes = [{ origem: "base", texto: t.rotulo, valor: t.saude }];
    var total;
    if (tipo === "figurante") {
      total = z.figurante;
      if (z.figurante !== t.saude) partes.push({ origem: "tamanho", texto: z.rotulo, valor: z.figurante - t.saude });
    } else {
      total = t.saude + z.saude;
      if (z.saude) partes.push({ origem: "tamanho", texto: z.rotulo, valor: z.saude });
    }
    lista(extras).forEach(function (x) {
      var v = inteiro(x.valor);
      if (!v) return;
      total += v;
      partes.push({ origem: x.origem || "proeza", texto: x.texto || "", valor: v });
    });
    return { total: Math.max(0, total), partes: partes };
  }

  /* Riscar a última caixa não derrota; o nível seguinte, sim (p. 75). */
  function aplicarDano(danoAtual, capacidade, niveis) {
    var antes = Math.max(0, inteiro(danoAtual)), cap = Math.max(0, inteiro(capacidade)), n = Math.max(0, inteiro(niveis));
    var marcado = Math.min(cap, antes + n);
    return { antes: antes, depois: marcado, absorvido: Math.max(0, marcado - Math.min(antes, cap)), derrotado: n > 0 && antes + n > cap, niveis: n };
  }
  function curar(danoAtual, niveis) {
    var antes = Math.max(0, inteiro(danoAtual)), n = Math.max(0, inteiro(niveis));
    var depois = Math.max(0, antes - n);
    return { antes: antes, depois: depois, recuperado: antes - depois, pedido: n };
  }

  /* Composição do dano antes de aplicar (p. 75, 77–78 e proezas):
       p: { basico, magnificos, bonus: [{texto, valor}], dobra: texto|null,
            protecoes: [{ texto, reduz: número | "metade" | "tudo" }],
            ignorarProtecao: [textos] }
     Vale só a MELHOR proteção (p. 78). */
  function composicaoDoDano(p) {
    p = p || {};
    var linhas = [];
    var bruto = Math.max(0, inteiro(p.basico, 1));
    if (bruto) linhas.push({ texto: "Dano básico", valor: bruto });
    var mg = Math.max(0, inteiro(p.magnificos));
    if (mg) { bruto += mg; linhas.push({ texto: "Magníficos no dano", valor: mg }); }
    lista(p.bonus).forEach(function (b) { var v = inteiro(b.valor); if (v) { bruto += v; linhas.push({ texto: b.texto, valor: v }); } });
    bruto = Math.max(0, bruto);
    if (p.dobra) { linhas.push({ texto: p.dobra, valor: bruto, dobra: true }); bruto *= 2; }
    var melhor = null, melhorValor = 0;
    lista(p.protecoes).forEach(function (x) {
      var v = x.reduz === "tudo" ? bruto : x.reduz === "metade" ? Math.floor(bruto / 2) : Math.max(0, inteiro(x.reduz));
      if (v > melhorValor) { melhor = x; melhorValor = v; }
    });
    var efetivo = Math.max(0, bruto - melhorValor);
    return { bruto: bruto, linhas: linhas, protecao: melhor ? { texto: melhor.texto, valor: melhorValor } : null, descartadas: lista(p.protecoes).filter(function (x) { return x !== melhor; }), efetivo: efetivo };
  }

  /* ------------------------------------------------------------------
     Iniciativa (p. 73–74)
     ------------------------------------------------------------------ */
  /* parts: [{ id, rapido, esperteza, musculos, jogador, ph, desempate }]
     Rápido > Esperteza > Músculos > PH (jogadores à frente do mestre,
     mesmo com 0) > acordo/sorteio (desempate). */
  function ordemDeIniciativa(parts) {
    var ps = lista(parts).map(function (p, i) {
      return { id: p.id, i: i, chave: [p.rapido ? 1 : 0, inteiro(p.esperteza, 2), inteiro(p.musculos, 2), p.jogador ? 1 : 0, p.jogador ? inteiro(p.ph) : 0], desempate: p.desempate == null ? null : Number(p.desempate) };
    });
    function cmp(a, b) {
      for (var k = 0; k < a.chave.length; k++) if (a.chave[k] !== b.chave[k]) return b.chave[k] - a.chave[k];
      return 0;
    }
    ps.sort(function (a, b) {
      var c = cmp(a, b);
      if (c) return c;
      if (a.desempate != null && b.desempate != null && a.desempate !== b.desempate) return b.desempate - a.desempate;
      return a.i - b.i;
    });
    var empates = [];
    for (var j = 1; j < ps.length; j++) {
      if (!cmp(ps[j - 1], ps[j]) && (ps[j - 1].desempate == null || ps[j].desempate == null || ps[j - 1].desempate === ps[j].desempate)) {
        empates.push([ps[j - 1].id, ps[j].id]);
      }
    }
    return { ordem: ps.map(function (p) { return p.id; }), empates: empates };
  }

  /* ------------------------------------------------------------------
     Pontos de Herói (p. 80–81, 212)
     ------------------------------------------------------------------ */
  /* uso: { finalidade, detalhe }. usos: [{ turno, finalidade, detalhe }]
     Cada finalidade uma vez por turno; ativar proezas diferentes conta
     como finalidades diferentes. */
  function chaveDoUso(finalidade, detalhe) { return finalidade === "proeza" ? "proeza:" + texto(detalhe) : finalidade; }
  function podeGastarPH(ph, estados, usos, uso, turnoId) {
    if (!USOS_DE_PH[uso && uso.finalidade]) return { ok: false, motivo: "Uso de ponto de Herói desconhecido." };
    var paraBaixo = lista(estados).some(function (e) { return e.chave === "para-baixo" && estadoAtivo(e); });
    if (paraBaixo) return { ok: false, motivo: "Para baixo: não pode gastar pontos de Herói." };
    var custo = Math.max(1, inteiro(uso.custo, 1));
    if (inteiro(ph) < custo) return { ok: false, motivo: "Pontos de Herói insuficientes." };
    var tid = turnoId != null ? String(turnoId) : null;
    if (tid != null) {
      var chave = chaveDoUso(uso.finalidade, uso.detalhe);
      var repetido = lista(usos).some(function (u) { return u.turno === tid && chaveDoUso(u.finalidade, u.detalhe) === chave; });
      if (repetido) return { ok: false, motivo: "Essa finalidade já recebeu um ponto de Herói neste turno." };
    }
    return { ok: true, motivo: "", custo: custo };
  }
  function registrarUsoPH(usos, uso, turnoId) {
    var tid = turnoId != null ? String(turnoId) : null;
    var u = lista(usos).filter(function (x) { return tid != null && x.turno === tid; });
    u.push({ turno: tid, finalidade: uso.finalidade, detalhe: texto(uso.detalhe) });
    return u.slice(-20);
  }
  /* p. 212: o mestre usa um PH por personagem dele quando isso afeta uma
     personagem de jogador: favorece → ela paga; prejudica → ela ganha.
     Sem jogador afetado, não se usa. */
  function phDoMestre(efeito, phDoJogador) {
    if (efeito === "favorece") {
      if (inteiro(phDoJogador) < 1) return { ok: false, motivo: "A personagem favorecida não tem ponto de Herói para pagar." };
      return { ok: true, delta: -1 };
    }
    if (efeito === "prejudica") return { ok: true, delta: 1 };
    return { ok: false, motivo: "Sem personagem de jogador afetada, o mestre não usa o ponto (p. 212)." };
  }

  /* ------------------------------------------------------------------
     Magia (p. 82–90)
     ------------------------------------------------------------------ */
  /* Os níveis de encantamento do livro vão de 0 a 3 (p. 88–89). A
     menção a encantamentos acima disso (p. 89) é narrativa: não abre
     níveis novos no motor, na tela nem no servidor. */
  var NIVEL_MAXIMO_MAGIA = 3;
  function nivelDeMagiaValido(n) { var v = Number(n); return Math.floor(v) === v && v >= 0 && v <= NIVEL_MAXIMO_MAGIA; }

  function custoDoEncantamento(nivel, magnificosNoCusto, pagaComPH) {
    if (pagaComPH) return 0;
    return Math.max(0, Math.max(0, inteiro(nivel)) - Math.max(0, inteiro(magnificosNoCusto)));
  }
  /* Saúde exatamente suficiente não é insuficiência (custo = caixas
     livres: todas riscadas, sem derrota). Insuficiente: a pessoa escolhe
     falhar sem custo ou executar e cair inconsciente com toda a saúde
     perdida (p. 84). */
  function pagarEncantamento(dano, capacidade, custo, escolha) {
    var livres = Math.max(0, inteiro(capacidade) - inteiro(dano)), c = Math.max(0, inteiro(custo));
    if (c <= livres) return { ok: true, suficiente: true, dano: inteiro(dano) + c, pago: c, inconsciente: false, falhou: false };
    if (escolha === "falhar") return { ok: true, suficiente: false, dano: inteiro(dano), pago: 0, inconsciente: false, falhou: true };
    if (escolha === "executar") return { ok: true, suficiente: false, dano: Math.max(0, inteiro(capacidade)), pago: livres, inconsciente: true, falhou: false };
    return { ok: false, suficiente: false, precisaEscolha: true, motivo: "Saúde insuficiente: falhar sem custo ou executar e ficar inconsciente." };
  }
  /* p. 90: preparar uma poção é cozinhar com Teimosia, dificuldade =
     nível + 1. */
  function dificuldadeDaPocao(nivel) { return Math.max(0, inteiro(nivel)) + 1; }

  /* ------------------------------------------------------------------
     Experiência (p. 90–93)
     ------------------------------------------------------------------ */
  function saldoDeXP(xp) {
    xp = xp || {};
    var recebido = 0, gasto = 0;
    lista(xp.lancamentos).forEach(function (l) { if (!l.anulado) recebido += Math.max(0, inteiro(l.valor)); });
    lista(xp.compras).forEach(function (c) { if (!c.desfeita) gasto += Math.max(0, inteiro(c.custo)); });
    return { recebido: recebido, gasto: gasto, saldo: recebido - gasto };
  }

  /* ------------------------------------------------------------------
     Criação (p. 19–30)
     ------------------------------------------------------------------ */
  function espacosDoAtributo(valor) { return Math.max(0, inteiro(valor, BASE_ATRIBUTO) - BASE_ATRIBUTO); }
  function custoDaProeza(p) { return p && p.poderosa ? 2 : 1; }

  /* def: { modo, atributos, proezas: [{atributo, poderosa, especificacao, precisaEspecificar, chave}], defeito, tipo, mestreAutorizou6 } */
  function validarCriacao(def) {
    def = def || {};
    var erros = [], avisos = [];
    var at = def.atributos || {};
    var destaque = ATRIBUTOS.filter(function (a) { return inteiro(at[a], BASE_ATRIBUTO) > BASE_ATRIBUTO; });
    var valores = destaque.map(function (a) { return inteiro(at[a]); });
    ATRIBUTOS.forEach(function (a) { if (inteiro(at[a], BASE_ATRIBUTO) < BASE_ATRIBUTO) erros.push("Nenhum atributo fica abaixo de 2."); });
    if (def.modo === "alternativa") {
      var extra = valores.reduce(function (s, v) { return s + v - BASE_ATRIBUTO; }, 0);
      if (destaque.length < 2 || destaque.length > 4) erros.push("A criação alternativa destaca de 2 a 4 atributos.");
      if (extra !== 6) erros.push("Distribua exatamente 6 pontos (faltam " + (6 - extra) + ").");
      valores.forEach(function (v) {
        if (v > 6) erros.push("Nenhum atributo passa de 6.");
        else if (v === 6 && !def.mestreAutorizou6) erros.push("Um atributo 6 precisa da autorização do mestre.");
      });
    } else {
      var ordenados = valores.slice().sort().join(",");
      if (destaque.length !== 3 || ordenados !== "3,4,5") erros.push("A criação padrão destaca três atributos: 5, 4 e 3.");
    }
    var porAtributo = {};
    lista(def.proezas).forEach(function (p) {
      if (!p || p.origem && p.origem !== "criacao") return;
      porAtributo[p.atributo] = (porAtributo[p.atributo] || 0) + custoDaProeza(p);
      if (p.precisaEspecificar && !texto(p.especificacao)) erros.push("Falta especificar a proeza " + (p.nome || p.chave) + ".");
      if (p.chave === "mago" && inteiro(at.teimosia, BASE_ATRIBUTO) < 4) erros.push("Mago exige Teimosia 4 ou mais na criação.");
      if (destaque.indexOf(p.atributo) < 0) erros.push("A proeza " + (p.nome || p.chave) + " pertence a um atributo sem destaque.");
    });
    destaque.forEach(function (a) {
      var esp = espacosDoAtributo(at[a]), usados = porAtributo[a] || 0;
      if (usados > esp) erros.push("Proezas demais em " + rotuloAtributo(a) + ": " + usados + " de " + esp + " espaços.");
      else if (usados < esp) avisos.push(rotuloAtributo(a) + ": " + (esp - usados) + " espaço(s) livre(s).");
    });
    var t = TIPOS[tipoValido(def.tipo)];
    if (t.defeito && !(def.defeito && texto(def.defeito.nome || def.defeito.tipo))) erros.push("Escolha um defeito.");
    return { ok: !erros.length, erros: erros.filter(function (e, i, arr) { return arr.indexOf(e) === i; }), avisos: avisos, destaque: destaque };
  }

  /* ------------------------------------------------------------------
     Reserva de dados de um teste, com a origem de cada parcela
     ------------------------------------------------------------------
     O catálogo descreve os efeitos com estes campos (ver catalogo.js):
       { tipo: "bonus"|"limiar"|"automatico"|"dificuldade"|"falha"|"bloqueia"|"atributo"|"dano"|"protecao"|"saude"|...,
         valor, modo, em: "acoes"|"reacoes"|"ambos",
         acoes: [chaves] | escopo: "todas"|"fisica"|"mental"|"social"|"outras",
         contra: [chaves de ação a que se reage], aplicacao: "automatico"|"condicional"|"assistido",
         condicao: texto }
     ctx: { acao (chave), papel: "acao"|"reacao", contraAcao (na reação),
            tipoDaAcao, atributo, atributos (valores), efeitos: [{origem,
            texto, efeito, ativo}], circunstancia, ph: n, paraBaixo }
     Um efeito condicional só entra se ctx.efeitos trouxer ativo: true. */
  function efeitoValeAqui(ef, ctx) {
    var em = ef.em || "acoes";
    var papel = ctx.papel === "reacao" ? "reacoes" : "acoes";
    if (em !== "ambos" && em !== papel) return false;
    if (Array.isArray(ef.acoes) && ef.acoes.length) {
      var alvo = papel === "reacoes" ? (ef.porContra ? ctx.contraAcao : ctx.acao) : ctx.acao;
      if (ef.acoes.indexOf(alvo) < 0) return false;
    }
    if (Array.isArray(ef.exceto) && ef.exceto.indexOf(ctx.acao) >= 0) return false;
    if (Array.isArray(ef.contra) && ef.contra.length && papel === "reacoes" && ef.contra.indexOf(ctx.contraAcao) < 0) return false;
    var escopo = ef.escopo || "todas";
    var tipo = papel === "reacoes" ? (ctx.tipoDaContra || ctx.tipoDaAcao) : ctx.tipoDaAcao;
    if (escopo !== "todas" && escopo !== "outras" && escopo !== tipo) return false;
    if (Array.isArray(ef.atributos) && ef.atributos.length && ef.atributos.indexOf(ctx.atributo) < 0) return false;
    return true;
  }

  function reserva(ctx) {
    ctx = ctx || {};
    var atributo = ctx.atributo;
    var valorBase = inteiro((ctx.atributos || {})[atributo], BASE_ATRIBUTO);
    var partes = [{ origem: "atributo", texto: rotuloAtributo(atributo) + (valorBase > BASE_ATRIBUTO ? " (em destaque)" : " (sem destaque)"), valor: valorBase }];
    var limiares = [], automaticos = 0, dificuldade = 0, falhaAutomatica = null, bloqueio = null, assistidos = [], condicionais = [];
    var dados = valorBase;
    lista(ctx.efeitos).forEach(function (item) {
      var ef = item.efeito || item;
      if (!ef || !efeitoValeAqui(ef, ctx)) return;
      var ap = ef.aplicacao || "automatico";
      if (ap === "condicional" && !item.ativo) { condicionais.push(item); return; }
      if (ap === "assistido") { assistidos.push(item); return; }
      var rotulo = item.texto || ef.texto || item.origem || "";
      if (ef.tipo === "bonus" || ef.tipo === "atributo") {
        var v = inteiro(ef.valor);
        if (ef.tipo === "atributo" && ef.atributo && ef.atributo !== atributo) return;
        if (!v) return;
        if (v < 0 && ef.minimoZero) v = Math.max(v, -dados);
        dados += v; partes.push({ origem: item.origem || "efeito", texto: rotulo, valor: v });
      } else if (ef.tipo === "limiar") {
        limiares.push({ modo: ef.modo, texto: rotulo });
      } else if (ef.tipo === "automatico") {
        automaticos += Math.max(0, inteiro(ef.valor, 1)); partes.push({ origem: item.origem || "efeito", texto: rotulo + " (sucesso automático)", valor: 0, automatico: inteiro(ef.valor, 1) });
      } else if (ef.tipo === "dificuldade") {
        dificuldade += inteiro(ef.valor); partes.push({ origem: item.origem || "efeito", texto: rotulo + " (dificuldade)", valor: 0, dificuldade: inteiro(ef.valor) });
      } else if (ef.tipo === "falha") {
        falhaAutomatica = falhaAutomatica || rotulo;
      } else if (ef.tipo === "bloqueia") {
        bloqueio = bloqueio || rotulo;
      }
    });
    var circ = inteiro(ctx.circunstancia);
    if (circ) { dados += circ; partes.push({ origem: "circunstancia", texto: "Circunstância", valor: circ }); }
    var ph = inteiro(ctx.dadosDePH);
    if (ph) { dados += ph; partes.push({ origem: "ph", texto: "Ponto de Herói", valor: ph }); }
    var lim = limiar(limiares);
    /* Reserva com zero dados (ou menos): o teste falha, sem dados negativos
       e sem sucesso de graça (interpretação, docs/HDA.md). */
    if (dados <= 0 && !falhaAutomatica && !bloqueio) falhaAutomatica = "Nenhum dado na reserva";
    return {
      atributo: atributo, base: valorBase, destaque: valorBase > BASE_ATRIBUTO,
      dados: Math.max(0, dados), partes: partes,
      limiar: lim, limiares: limiares,
      automaticos: automaticos, dificuldadeExtra: dificuldade,
      falhaAutomatica: falhaAutomatica, bloqueio: bloqueio,
      condicionais: condicionais, assistidos: assistidos,
      paraBaixo: !!ctx.paraBaixo,
    };
  }

  function rotuloAtributo(a) {
    var at = (K().ATRIBUTO_POR_CHAVE || {})[a];
    return at ? at.nome : texto(a);
  }

  global.RAMAHdAMotor = {
    VERSAO: VERSAO,
    ATRIBUTOS: ATRIBUTOS, BASE_ATRIBUTO: BASE_ATRIBUTO, TIPOS: TIPOS, TAMANHOS: TAMANHOS,
    ESCADA_DE_DURACAO: ESCADA_DE_DURACAO, USOS_DE_PH: USOS_DE_PH, CUSTOS_XP: CUSTOS_XP,
    NIVEL_MAXIMO_MAGIA: NIVEL_MAXIMO_MAGIA, nivelDeMagiaValido: nivelDeMagiaValido,
    LIMIAR_NORMAL: LIMIAR_NORMAL, LIMIAR_FACIL: LIMIAR_FACIL, LIMIAR_DIFICIL: LIMIAR_DIFICIL,
    copiar: copiar, inteiro: inteiro, texto: texto, chaveDe: chaveDe, tipoValido: tipoValido, tamanhoValido: tamanhoValido,
    limiar: limiar, novaRolagem: novaRolagem, dadoDe: dadoDe, converter: converter, somarExtra: somarExtra, repetir: repetir,
    motivoDeConverter: motivoDeConverter, motivoDeRepetir: motivoDeRepetir, classeDoDado: classeDoDado, contar: contar,
    resolver: resolver, competir: competir, cooperar: cooperar, magnificosDisponiveis: magnificosDisponiveis, validarAlocacao: validarAlocacao,
    defEstado: defEstado, pesoDaDuracao: pesoDaDuracao, rotuloDaDuracao: rotuloDaDuracao, duracaoNormalizada: duracaoNormalizada, passoDeDuracao: passoDeDuracao,
    CENA_SEGUINTE: CENA_SEGUINTE, receberEstado: receberEstado, previaDeEstado: previaDeEstado, removerEstado: removerEstado, suspenderEstado: suspenderEstado, estadoAtivo: estadoAtivo,
    fimDoTurno: fimDoTurno, fimDaCena: fimDaCena, fimDaHistoria: fimDaHistoria,
    capacidadeDeSaude: capacidadeDeSaude, aplicarDano: aplicarDano, curar: curar, composicaoDoDano: composicaoDoDano,
    ordemDeIniciativa: ordemDeIniciativa,
    podeGastarPH: podeGastarPH, registrarUsoPH: registrarUsoPH, phDoMestre: phDoMestre,
    custoDoEncantamento: custoDoEncantamento, pagarEncantamento: pagarEncantamento, dificuldadeDaPocao: dificuldadeDaPocao,
    saldoDeXP: saldoDeXP, espacosDoAtributo: espacosDoAtributo, custoDaProeza: custoDaProeza, validarCriacao: validarCriacao,
    efeitoValeAqui: efeitoValeAqui, reserva: reserva, rotuloAtributo: rotuloAtributo,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/motor.js */

/* >>> js/hda/regras.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · a ficha (RAMAHdA)
   ---------------------------------------------------------------------
   O bloco `ficha.hda`. Separa as quatro categorias do domínio:

     DEFINIÇÃO   tipo, identificação, tamanho, atributos (os da criação
                 e ajustes manuais), proezas (com origem e identidade),
                 defeito, equipamento, magia (escola, foco, encantamentos
                 guardados), XP (lançamentos e compras) e a criação
     ESTADO      `estado`: dano, PH, estados, formas, marcadores, usos de
                 PH, tempo local — a MESMA cópia vale na ficha avulsa e
                 na campanha (a mesa grava aqui pelo diário de operações)
     COMPARTILHADO  mora na campanha (CAMPANHA_HDA), não aqui
     DERIVADOS   derivados(): recalculados a cada leitura, nunca gravados

   Compras de XP não reescrevem a definição: o valor efetivo de um
   atributo é o da criação + as compras ativas; uma proeza trocada fica
   guardada como inativa "por" aquela compra. Desfazer uma compra tira só
   o que ela trouxe.

   Copiado para backend/HoraDeAventura.gs (testes/gerar-hda-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  var VERSAO = 1;
  function M() { return global.RAMAHdAMotor; }
  function K() { return global.RAMAHdACatalogo || {}; }

  function texto(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 400); }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function inteiro(v, p) { var n = Math.trunc(Number(v)); return isFinite(n) ? n : (p || 0); }
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }
  var ID = /^[A-Za-z0-9_.:-]{1,80}$/;
  function idValido(v) { v = texto(v, 80); return ID.test(v) ? v : ""; }

  /* O registro mecânico (compras, mesa) é só leitura: guarda os últimos
     MAX_REGISTRO. Nada que entra em conta mora nele. */
  var MAX_REGISTRO = 120;
  var MAX_OPERACOES = 200;

  /* Limites dos textos: os MESMOS na tela (limite do campo) e na
     gravação — o que a pessoa digitou cabe inteiro. */
  var LIMITES_TEXTO = { conceito: 300, ocupacao: 200, familia: 300, aparencia: 2000, historico: 6000, conhecidos: 6000, notas: 6000, diario: 12000 };

  /* Coleções que entram em conta (saldo, atributos, proezas, objetos,
     feitiços): a normalização nunca corta nada delas. O limite é de
     armazenamento e vale na ENTRADA — `cabeMais` recusa a inclusão antes
     de gravar, com o motivo; nada antigo sai sozinho. */
  var LIMITES = { lancamentos: 2000, compras: 600, proezas: 150, equipamento: 200, encantamentos: 120, proezasHomebrew: 80 };
  var NOMES_DE_COLECAO = { lancamentos: "lançamentos de XP", compras: "compras com XP", proezas: "proezas", equipamento: "objetos", encantamentos: "feitiços guardados", proezasHomebrew: "proezas Homebrew copiadas" };

  function atributosBase() {
    var a = {};
    M().ATRIBUTOS.forEach(function (k) { a[k] = M().BASE_ATRIBUTO; });
    return a;
  }

  function estadoVazio() {
    return {
      dano: 0, danoEspecial: 0, ph: 0, saudeTemporaria: 0, derrotado: false,
      estados: [], formas: [], tamanhoAtual: "", marcadores: [], usosPH: [],
      temporarios: [], tempo: { aventura: 1, sessao: 1, cena: 1, rodada: 0, turno: 0 },
    };
  }

  function fichaVazia() {
    return {
      versao: VERSAO,
      tipo: "heroi",
      /* historico é a BIOGRAFIA (texto da pessoa); o registro mecânico
         das compras e da mesa mora em `registro`. */
      conceito: "", ocupacao: "", historico: "", aparencia: "", conhecidos: "", familia: "", notas: "", diario: "",
      tamanho: "medio",
      modoCriacao: "padrao", mestreAutorizou6: false,
      atributos: atributosBase(),
      proezas: [],
      proezasHomebrew: {},
      defeito: null,
      equipamento: [],
      magia: { escola: "", foco: { nome: "", disponivel: true }, encantamentos: [] },
      xp: { lancamentos: [], compras: [] },
      criacao: { concluida: false, etapa: 0, equipamentoInicial: "um-por-atributo", objetos: {}, objetoUnico: { atributo: "", nome: "" }, narrativos: [], beneficiosAplicados: false, concluidaEm: "" },
      estado: estadoVazio(),
      local: null,
      registro: [],
      operacoes: [],
    };
  }

  /* ------------------------------------------------------------------
     Normalização
     ------------------------------------------------------------------ */
  function normalizarDuracao(d) { return M().duracaoNormalizada(d); }

  function normalizarEstadoAtivo(e, i) {
    e = obj(e);
    var chave = texto(e.chave, 40);
    if (!chave) return null;
    var out = {
      id: idValido(e.id) || ("e" + (i + 1)),
      chave: chave,
      parametro: texto(e.parametro, 80),
      duracao: normalizarDuracao(e.duracao),
      turnoAplicado: e.turnoAplicado == null ? null : texto(e.turnoAplicado, 80),
      origem: texto(e.origem, 160),
      magico: !!e.magico,
      intensidade: limitar(inteiro(e.intensidade), 0, 9),
      ordem: Math.max(0, inteiro(e.ordem)),
    };
    if (e.suspenso) out.suspenso = { turno: e.suspenso.turno == null ? null : texto(e.suspenso.turno, 80) };
    if (e.homebrew) { out.homebrew = registrarEstadoHomebrew(Object.assign({}, e.homebrew, { chave: chave })); out.chave = out.homebrew.chave; }
    return out;
  }

  function normalizarProeza(p, i) {
    p = obj(p);
    var chave = texto(p.chave, 60);
    if (!chave) return null;
    var out = {
      id: idValido(p.id) || ("p" + (i + 1)),
      chave: chave,
      especificacao: texto(p.especificacao, 200),
      origem: ["criacao", "xp", "manual", "homebrew", "temporaria"].indexOf(p.origem) >= 0 ? p.origem : "manual",
      compra: idValido(p.compra) || null,
      notas: texto(p.notas, 400),
    };
    if (p.inativa && p.inativa.porCompra) out.inativa = { porCompra: idValido(p.inativa.porCompra) };
    if (p.anulada) out.anulada = { motivo: texto(p.anulada.motivo || "", 160) };
    if (p.atributo) out.atributo = texto(p.atributo, 20);
    if (p.expira) out.expira = { tipo: texto(p.expira.tipo, 12), usos: p.expira.usos == null ? null : Math.max(0, inteiro(p.expira.usos)) };
    return out;
  }

  var TIPOS_DE_ITEM = ["arma", "armadura", "capacete", "ferramenta", "narrativo", "pocao", "especial", "temporario", "foco"];
  function normalizarItem(x, i) {
    x = obj(x);
    var nome = texto(x.nome, 120);
    if (!nome && !x.chave) return null;
    var out = {
      id: idValido(x.id) || ("i" + (i + 1)),
      nome: nome || texto(x.chave, 60),
      chave: texto(x.chave, 60),
      tipo: TIPOS_DE_ITEM.indexOf(x.tipo) >= 0 ? x.tipo : "narrativo",
      atributo: texto(x.atributo, 20),
      bonus: limitar(inteiro(x.bonus), -3, 3),
      automaticos: limitar(inteiro(x.automaticos), 0, 3),
      acoes: lista(x.acoes).map(function (a) { return texto(a, 30); }).filter(Boolean).slice(0, 12),
      equipado: x.equipado !== false,
      disponivel: x.disponivel !== false,
      origem: ["criacao", "manual", "acao", "catalogo", "homebrew"].indexOf(x.origem) >= 0 ? x.origem : "manual",
      notas: texto(x.notas, 400),
    };
    if (x.pocao) {
      var p = obj(x.pocao);
      out.pocao = { nome: texto(p.nome, 120), escola: texto(p.escola, 20), nivel: limitar(inteiro(p.nivel), 0, 9), teimosia: limitar(inteiro(p.teimosia, 2), 0, 12), efeito: texto(p.efeito, 400), preparador: texto(p.preparador, 120), consumida: !!p.consumida };
    }
    if (x.expira) out.expira = { tipo: texto(x.expira.tipo, 12) };
    if (x.proeza) out.proeza = texto(x.proeza, 60);
    if (x.efeitos) out.efeitos = lista(x.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_ITEM); }).filter(Boolean).slice(0, 12);
    if (x.homebrewId) out.homebrewId = texto(x.homebrewId, 80);
    return out;
  }

  /* ------------------------------------------------------------------
     Homebrew: proezas, estados, ações, defeitos, objetos e criaturas
     ------------------------------------------------------------------
     A definição vem da biblioteca de quem criou; a ficha (e a mesa)
     guardam a CÓPIA, com chave versionada <prefixo><id>-<hash do
     conteúdo>: editar na biblioteca cria outra versão e não muda nada em
     jogo sem a pessoa atualizar. Os efeitos são DECLARATIVOS — só os
     tipos e campos abaixo passam, com limites; o resto some. Nenhum
     texto vira código. */
  var EFEITOS_DE_PROEZA = ["bonus", "automatico", "substituir", "limiar", "ignoraEstado", "saude", "protecao", "narrativo"];
  var EFEITOS_DE_ITEM = ["bonus", "automatico", "limiar", "protecao", "saude", "atributo", "narrativo"];
  var EFEITOS_DE_ESTADO = ["bonus", "limiar", "narrativo"];
  var APLICACOES = ["automatico", "condicional", "assistido"];
  function hbEstavel(v) {
    if (Array.isArray(v)) return "[" + v.map(hbEstavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + hbEstavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function hbHash(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36).slice(0, 6); }
  function hbChave(prefixo, d) {
    var sem = Object.assign({}, d); delete sem.chave;
    return prefixo + (String(d.homebrewId || "local").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 10) || "local") + "-" + hbHash(hbEstavel(sem));
  }
  function chaveHomebrew(prefixo, k) { return new RegExp("^" + prefixo + "[a-z0-9]{1,10}-[a-z0-9]{1,6}$").test(String(k || "")) ? String(k) : ""; }
  function validas(l, mapa, max) { return lista(l).map(String).filter(function (k, i, arr) { return !!mapa[k] && arr.indexOf(k) === i; }).slice(0, max || 20); }

  function normalizarEfeitoHomebrew(e, permitidos) {
    e = obj(e);
    if ((permitidos || EFEITOS_DE_PROEZA).indexOf(e.tipo) < 0) return null;
    var acoesK = Object.assign({ conjurar: true }, K().ACAO_POR_CHAVE || {}), atK = K().ATRIBUTO_POR_CHAVE || {}, estK = K().ESTADO_POR_CHAVE || {};
    var out = { tipo: e.tipo };
    if (e.tipo === "narrativo") return { tipo: "narrativo", aplicacao: "assistido", texto: texto(e.texto, 400), condicao: texto(e.condicao, 200) };
    if (e.tipo === "ignoraEstado") { out.estados = validas(e.estados, estK, 10); return out.estados.length ? out : null; }
    if (e.tipo === "saude") { out.valor = limitar(inteiro(e.valor, 1), 1, 3); return out; }
    if (e.tipo === "protecao") { out.reduz = limitar(inteiro(e.reduz, 1), 1, 3); if (["ataque", "naoMagico", "todos"].indexOf(e.contraDano) >= 0) out.contraDano = e.contraDano; return out; }
    if (e.tipo === "atributo") { if (!atK[e.atributo]) return null; out.atributo = e.atributo; out.valor = limitar(inteiro(e.valor, 1), -2, 2); return out.valor ? out : null; }
    /* Sem aplicação = automático; sem "em" = ações (como no motor). */
    if (APLICACOES.indexOf(e.aplicacao) >= 0) out.aplicacao = e.aplicacao;
    var cond = texto(e.condicao, 200); if (cond) out.condicao = cond;
    if (e.padrao) out.padrao = true;
    if (["acoes", "reacoes", "ambos"].indexOf(e.em) >= 0) out.em = e.em;
    var acoes = validas(e.acoes, acoesK, 20); if (acoes.length) out.acoes = acoes;
    var exceto = validas(e.exceto, acoesK, 20); if (exceto.length) out.exceto = exceto;
    if (e.porContra) out.porContra = true;
    var atribs = validas(e.atributos, atK, 9); if (atribs.length) out.atributos = atribs;
    if (["fisica", "mental", "social"].indexOf(e.escopo) >= 0) out.escopo = e.escopo;
    var contra = validas(e.contra, acoesK, 20); if (contra.length) out.contra = contra;
    if (e.tipo === "bonus") { out.valor = limitar(inteiro(e.valor, 1), -3, 3); if (!out.valor) return null; }
    if (e.tipo === "automatico") out.valor = limitar(inteiro(e.valor, 1), 1, 3);
    if (e.tipo === "limiar") out.modo = e.modo === "dificulta" ? "dificulta" : "facilita";
    if (e.tipo === "substituir") {
      if (!atK[e.atributo] || !out.acoes) return null;
      out.atributo = e.atributo; out.troca = atK[e.troca] ? e.troca : "*";
    }
    return out;
  }

  function normalizarProezaHomebrew(bruto) {
    var b = obj(bruto);
    var d = {
      chave: chaveHomebrew("hbp-", b.chave), nome: texto(b.nome, 60).trim() || "Proeza Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      atributo: M().ATRIBUTOS.indexOf(b.atributo) >= 0 ? b.atributo : "teimosia",
      poderosa: !!b.poderosa, magica: !!b.magica, especificar: !!b.especificar, especificacao: b.especificar ? texto(b.especificacao, 120) : "",
      resumo: texto(b.resumo, 800).trim(),
      efeitos: lista(b.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_PROEZA); }).filter(Boolean).slice(0, 8),
    };
    if (!d.chave) d.chave = hbChave("hbp-", d);
    return d;
  }
  function normalizarEstadoHomebrew(bruto) {
    var b = obj(bruto);
    var d = {
      chave: chaveHomebrew("hbe-", b.chave), nome: texto(b.nome, 60).trim() || "Estado Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      resumo: texto(b.resumo, 800).trim(),
      efeitos: lista(b.efeitos).map(function (e) { return normalizarEfeitoHomebrew(e, EFEITOS_DE_ESTADO); }).filter(Boolean).slice(0, 4),
      ignora: [], cancela: [], foraDeCombate: !!b.foraDeCombate,
    };
    var dano = limitar(inteiro(obj(b.porTurno).dano), 0, 1);
    if (dano) d.porTurno = { dano: 1 };
    if (!d.chave) d.chave = hbChave("hbe-", d);
    return d;
  }
  /* Um estado Homebrew que chega numa ficha ou na mesa fica conhecido
     do motor (chave versionada: a mesma chave é sempre o mesmo conteúdo). */
  function registrarEstadoHomebrew(def) {
    var d = normalizarEstadoHomebrew(def);
    var k = K();
    k.ESTADOS_HOMEBREW = k.ESTADOS_HOMEBREW || {};
    if (!k.ESTADOS_HOMEBREW[d.chave]) k.ESTADOS_HOMEBREW[d.chave] = d;
    return k.ESTADOS_HOMEBREW[d.chave];
  }
  function normalizarAcaoHomebrew(bruto) {
    var b = obj(bruto), at = M().ATRIBUTOS;
    var d = {
      chave: chaveHomebrew("hba-", b.chave), nome: texto(b.nome, 60).trim() || "Ação Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      tipo: ["fisica", "mental", "social"].indexOf(b.tipo) >= 0 ? b.tipo : "fisica",
      atributo: at.indexOf(b.atributo) >= 0 ? b.atributo : "teimosia",
      reacao: at.indexOf(b.reacao) >= 0 ? b.reacao : "",
      cooperativa: !!b.cooperativa, cena: !!b.cena,
      sucesso: texto(b.sucesso, 600).trim(),
      dificuldades: lista(b.dificuldades).map(function (x) { x = obj(x); var t = texto(x.texto, 160).trim(); return t ? { valor: limitar(inteiro(x.valor), 0, 9), texto: t } : null; }).filter(Boolean).slice(0, 6),
      magnificos: lista(b.magnificos).map(function (x) { x = obj(x); var t = texto(x.texto, 200).trim(); return t ? { custo: limitar(inteiro(x.custo, 1), 1, 3), texto: t } : null; }).filter(Boolean).slice(0, 6),
    };
    if (!d.chave) d.chave = hbChave("hba-", d);
    return d;
  }
  function normalizarDefeitoHomebrew(bruto) {
    var b = obj(bruto);
    return { chave: chaveHomebrew("hbd-", b.chave) || hbChave("hbd-", { nome: b.nome, homebrewId: b.homebrewId, gatilho: b.gatilho, consequencia: b.consequencia, enfrentamento: b.enfrentamento }),
      nome: texto(b.nome, 60).trim() || "Defeito Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      parametro: texto(b.parametro, 80).trim() || "Descrição", gatilho: texto(b.gatilho, 400).trim(), consequencia: texto(b.consequencia, 400).trim(), enfrentamento: texto(b.enfrentamento, 400).trim(), ph: 1 };
  }
  /* Objeto Homebrew → item da ficha (origem homebrew). */
  function itemHomebrew(bruto) {
    var b = obj(bruto);
    var tipo = ["ferramenta", "arma", "armadura", "narrativo", "especial"].indexOf(b.tipo) >= 0 ? b.tipo : "ferramenta";
    var efeitos = lista(b.efeitos).slice();
    if (tipo === "armadura" && inteiro(b.protecao)) efeitos.push({ tipo: "protecao", reduz: inteiro(b.protecao), contraDano: "ataque" });
    return normalizarItem({ nome: texto(b.nome, 120) || "Objeto Homebrew", tipo: tipo, atributo: b.atributo, bonus: b.bonus, automaticos: b.automaticos,
      acoes: validas(b.acoes, K().ACAO_POR_CHAVE || {}, 12), notas: texto(b.notas, 400), origem: "homebrew", homebrewId: b.homebrewId, efeitos: efeitos }, 0);
  }
  /* Um modelo (do bestiário ou Homebrew) vira o bloco de uma ficha
     pronta: classificação, tamanho, atributos, proezas, o ajuste de saúde
     e o defeito em texto. */
  function blocoDoModelo(mod, classe) {
    mod = obj(mod);
    var b = fichaVazia();
    b.tipo = M().tipoValido(classe || mod.tipo);
    b.tamanho = M().tamanhoValido(mod.tamanho);
    Object.keys(obj(mod.atributos)).forEach(function (a) { if (b.atributos[a] != null) b.atributos[a] = inteiro(mod.atributos[a], 2); });
    b.proezas = lista(mod.proezas).map(function (p, i) { return { id: "m" + (i + 1), chave: p.proeza, especificacao: p.especificacao || "", origem: "manual" }; });
    b.estado.saudeTemporaria = 0;
    if (mod.ajusteSaude) b.estado.saudeTemporaria = inteiro(mod.ajusteSaude);
    if (mod.defeito) b.defeito = { tipo: "personalizado", descricao: String(mod.defeito) };
    b.conceito = texto(mod.nome, 120);
    b.criacao.concluida = true; b.criacao.beneficiosAplicados = true;
    return normalizar(b);
  }
  function saudeDoModelo(mod) { return derivados(blocoDoModelo(mod)).saude.capacidade; }

  /* Criatura Homebrew: um modelo no formato do bestiário (só proezas do
     livro; o resto vai nas notas). */
  function normalizarCriaturaHomebrew(bruto) {
    var b = obj(bruto), at = {}, base = obj(b.atributos);
    M().ATRIBUTOS.forEach(function (a) { var v = inteiro(base[a], 2); if (v !== 2) at[a] = limitar(v, 0, 8); });
    var d = {
      chave: chaveHomebrew("hbc-", b.chave), nome: texto(b.nome, 80).trim() || "Criatura Homebrew", homebrew: true, homebrewId: texto(b.homebrewId, 80), pagina: 0,
      tipo: ["principal", "secundaria", "figurante"].indexOf(b.tipo) >= 0 ? b.tipo : "figurante",
      tamanho: M().tamanhoValido(b.tamanho), atributos: at,
      proezas: lista(b.proezas).map(function (p) { p = obj(p); return (K().PROEZA_POR_CHAVE || {})[p.proeza] ? { proeza: p.proeza, especificacao: texto(p.especificacao, 120) } : null; }).filter(Boolean).slice(0, 12),
      ajusteSaude: limitar(inteiro(b.ajusteSaude), -2, 6), defeito: texto(b.defeito, 200), resumo: texto(b.resumo, 800).trim(),
    };
    if (!d.chave) d.chave = hbChave("hbc-", d);
    return d;
  }

  function normalizarEncantamento(e, i) {
    e = obj(e);
    var nome = texto(e.nome, 120);
    if (!nome) return null;
    return { id: idValido(e.id) || ("m" + (i + 1)), nome: nome, escola: texto(e.escola, 20), nivel: limitar(inteiro(e.nivel), 0, M().NIVEL_MAXIMO_MAGIA),
      efeito: texto(e.efeito, 600), modificadores: lista(e.modificadores).map(function (m) { return texto(m, 30); }).slice(0, 4), notas: texto(e.notas, 400) };
  }

  function normalizarLancamento(l, i) {
    l = obj(l);
    var valor = inteiro(l.valor);
    if (!valor) return null;
    var out = { id: idValido(l.id) || ("x" + (i + 1)), valor: limitar(valor, -500, 500), motivo: texto(l.motivo, 200), autor: texto(l.autor, 80), em: texto(l.em, 40), sessao: texto(l.sessao, 60) };
    if (l.anulado) out.anulado = true;
    if (l.criterios) out.criterios = copiar(obj(l.criterios));
    return out;
  }

  var TIPOS_DE_COMPRA = ["phInstantaneo", "trocarProeza", "proezaPoderosa", "novaProeza", "atributo", "novoAtributo"];
  function normalizarCompra(c, i) {
    c = obj(c);
    if (TIPOS_DE_COMPRA.indexOf(c.tipo) < 0) return null;
    var out = { id: idValido(c.id) || ("c" + (i + 1)), tipo: c.tipo, custo: Math.max(0, inteiro(c.custo)), em: texto(c.em, 40), autor: texto(c.autor, 80),
      atributo: texto(c.atributo, 20), proezaNova: idValido(c.proezaNova) || null, proezaAntiga: idValido(c.proezaAntiga) || null, mestreAprovou: !!c.mestreAprovou, nota: texto(c.nota, 200) };
    if (c.desfeita) out.desfeita = { em: texto(c.desfeita.em, 40), autor: texto(c.desfeita.autor, 80) };
    return out;
  }

  /* Uma linha do registro mecânico. Só texto vira texto: um objeto
     estranho sai, em vez de virar "[object Object]". */
  function normalizarRegistro(h) {
    h = obj(h);
    if (typeof h.texto !== "string" || !h.texto.trim()) return null;
    return { id: idValido(h.id) || "", em: texto(h.em, 40), tipo: texto(h.tipo, 30), texto: texto(h.texto, 400), autor: typeof h.autor === "string" ? texto(h.autor, 80) : "" };
  }

  function normalizarEstado(e) {
    e = obj(e);
    var v = estadoVazio();
    v.dano = Math.max(0, inteiro(e.dano));
    v.danoEspecial = Math.max(0, Math.min(v.dano, inteiro(e.danoEspecial)));
    v.ph = Math.max(0, inteiro(e.ph));
    v.saudeTemporaria = limitar(inteiro(e.saudeTemporaria), -10, 20);
    v.derrotado = !!e.derrotado;
    v.estados = lista(e.estados).map(normalizarEstadoAtivo).filter(Boolean).slice(0, 12);
    v.formas = lista(e.formas).map(function (f) { f = obj(f); return f.proeza ? { proeza: texto(f.proeza, 60), desde: texto(f.desde, 40) } : null; }).filter(Boolean).slice(0, 4);
    v.tamanhoAtual = TAMANHO_VALIDO(e.tamanhoAtual) ? e.tamanhoAtual : "";
    v.marcadores = lista(e.marcadores).map(function (m) { m = obj(m); return m.chave ? { chave: texto(m.chave, 30), dificuldade: limitar(inteiro(m.dificuldade), 0, 9), ateTurno: m.ateTurno == null ? null : texto(m.ateTurno, 80) } : null; }).filter(Boolean).slice(0, 8);
    v.usosPH = lista(e.usosPH).map(function (u) { u = obj(u); return u.finalidade ? { turno: u.turno == null ? null : texto(u.turno, 80), finalidade: texto(u.finalidade, 30), detalhe: texto(u.detalhe, 60) } : null; }).filter(Boolean).slice(-20);
    v.temporarios = lista(e.temporarios).map(function (t) { t = obj(t); return t.tipo ? copiar(t) : null; }).filter(Boolean).slice(0, 12);
    var t = obj(e.tempo);
    v.tempo = { aventura: Math.max(1, inteiro(t.aventura, 1)), sessao: Math.max(1, inteiro(t.sessao, 1)), cena: Math.max(1, inteiro(t.cena, 1)), rodada: Math.max(0, inteiro(t.rodada)), turno: Math.max(0, inteiro(t.turno)) };
    return v;
  }
  function TAMANHO_VALIDO(t) { return !!t && Object.prototype.hasOwnProperty.call(M().TAMANHOS, t); }

  function normalizar(bruto) {
    var b = obj(bruto), v = fichaVazia();
    v.tipo = M().tipoValido(b.tipo);
    /* Biografia e textos da ficha: só string conta (o histórico antigo
       era a lista do registro — ela vai para `registro`, abaixo). */
    Object.keys(LIMITES_TEXTO).forEach(function (k) { v[k] = typeof b[k] === "string" ? texto(b[k], LIMITES_TEXTO[k]) : ""; });
    v.tamanho = M().tamanhoValido(b.tamanho);
    v.modoCriacao = b.modoCriacao === "alternativa" ? "alternativa" : "padrao";
    v.mestreAutorizou6 = !!b.mestreAutorizou6;
    var at = obj(b.atributos);
    M().ATRIBUTOS.forEach(function (k) { v.atributos[k] = limitar(inteiro(at[k], 2), 0, 12); });
    var vistos = {};
    v.proezas = lista(b.proezas).map(normalizarProeza).filter(function (p) { if (!p || vistos[p.id]) return false; vistos[p.id] = true; return true; });
    v.proezasHomebrew = {};
    Object.keys(obj(b.proezasHomebrew)).forEach(function (k) {
      var d = normalizarProezaHomebrew(b.proezasHomebrew[k]);
      v.proezasHomebrew[d.chave] = d;
    });
    if (b.defeito && (b.defeito.tipo || b.defeito.descricao)) {
      v.defeito = { tipo: texto(b.defeito.tipo, 40) || "personalizado", descricao: texto(b.defeito.descricao, 600), acao: texto(b.defeito.acao, 30), nome: texto(b.defeito.nome, 80),
        /* O defeito personalizado registra o que os do livro já trazem (p. 26). */
        gatilho: texto(b.defeito.gatilho, 400), consequencia: texto(b.defeito.consequencia, 400), enfrentamento: texto(b.defeito.enfrentamento, 400) };
      /* O defeito copiado da biblioteca guarda de onde veio (a cópia é editável). */
      if (b.defeito.homebrewId) v.defeito.homebrewId = texto(b.defeito.homebrewId, 80);
    }
    vistos = {};
    v.equipamento = lista(b.equipamento).map(normalizarItem).filter(function (x) { if (!x || vistos[x.id]) return false; vistos[x.id] = true; return true; });
    var mg = obj(b.magia), foco = obj(mg.foco);
    v.magia = { escola: texto(mg.escola, 20), foco: { nome: texto(foco.nome, 120), disponivel: foco.disponivel !== false }, encantamentos: lista(mg.encantamentos).map(normalizarEncantamento).filter(Boolean) };
    var xp = obj(b.xp);
    /* Lançamentos e compras ficam TODOS: o saldo e os atributos saem
       deles. (Antes os mais antigos caíam e o saldo mudava sozinho.) */
    v.xp = { lancamentos: lista(xp.lancamentos).map(normalizarLancamento).filter(Boolean), compras: lista(xp.compras).map(normalizarCompra).filter(Boolean) };
    var cr = obj(b.criacao);
    v.criacao = {
      concluida: !!cr.concluida, etapa: limitar(inteiro(cr.etapa), 0, 9),
      equipamentoInicial: cr.equipamentoInicial === "unico" ? "unico" : "um-por-atributo",
      objetos: copiar(obj(cr.objetos)), objetoUnico: { atributo: texto(obj(cr.objetoUnico).atributo, 20), nome: texto(obj(cr.objetoUnico).nome, 120) },
      narrativos: lista(cr.narrativos).map(function (n) { return texto(n, 120); }).filter(Boolean).slice(0, 12),
      beneficiosAplicados: !!cr.beneficiosAplicados, concluidaEm: texto(cr.concluidaEm, 40),
    };
    v.estado = normalizarEstado(b.estado);
    v.local = b.local && typeof b.local === "object" ? copiar(b.local) : null;
    v.registro = lista(Array.isArray(b.registro) ? b.registro : Array.isArray(b.historico) ? b.historico : []).map(normalizarRegistro).filter(Boolean).slice(-MAX_REGISTRO);
    v.operacoes = lista(b.operacoes).map(function (o) { return texto(o, 90); }).filter(Boolean).slice(-MAX_OPERACOES);
    return v;
  }

  /* ------------------------------------------------------------------
     Leituras
     ------------------------------------------------------------------ */
  function defProeza(bloco, chave) {
    var hb = obj(bloco && bloco.proezasHomebrew)[chave];
    return hb || (K().PROEZA_POR_CHAVE || {})[chave] || null;
  }
  function proezasAtivas(bloco) {
    return lista(bloco && bloco.proezas).filter(function (p) { return !p.inativa && !p.anulada; });
  }
  function temProeza(bloco, chave) { return proezasAtivas(bloco).some(function (p) { return p.chave === chave; }); }
  function compraAtiva(c) { return !!c && !c.desfeita; }

  /* Valor efetivo de cada atributo: criação/ajustes + compras ativas. */
  function atributosDaDefinicao(bloco) {
    var out = {}, base = obj(bloco && bloco.atributos);
    M().ATRIBUTOS.forEach(function (k) { out[k] = inteiro(base[k], 2); });
    lista(bloco && bloco.xp && bloco.xp.compras).filter(compraAtiva).forEach(function (c) {
      if (c.tipo === "atributo" && out[c.atributo] != null) out[c.atributo] += 1;
      if (c.tipo === "novoAtributo" && out[c.atributo] != null) out[c.atributo] = Math.max(out[c.atributo], 3);
    });
    return out;
  }
  function emDestaque(bloco, atributo) { return atributosDaDefinicao(bloco)[atributo] > M().BASE_ATRIBUTO; }

  function formasAtivas(bloco) {
    var out = [];
    lista(bloco && bloco.estado && bloco.estado.formas).forEach(function (f) {
      var p = proezasAtivas(bloco).filter(function (x) { return x.chave === f.proeza; })[0];
      var def = p && defProeza(bloco, p.chave);
      var ef = def && lista(def.efeitos).filter(function (e) { return e.tipo === "forma"; })[0];
      if (ef) out.push({ proeza: p.chave, nome: def.nome, efeito: ef });
    });
    return out;
  }

  function tamanhoAtual(bloco) {
    var e = obj(bloco && bloco.estado);
    var porForma = formasAtivas(bloco).map(function (f) { return f.efeito.tamanho; }).filter(Boolean)[0];
    return porForma || (TAMANHO_VALIDO(e.tamanhoAtual) ? e.tamanhoAtual : M().tamanhoValido(bloco && bloco.tamanho));
  }

  function atributosEfetivos(bloco) {
    var a = atributosDaDefinicao(bloco);
    formasAtivas(bloco).forEach(function (f) {
      Object.keys(obj(f.efeito.atributos)).forEach(function (k) { if (a[k] != null) a[k] = Math.max(0, a[k] + inteiro(f.efeito.atributos[k])); });
    });
    return a;
  }

  function capacidade(bloco) {
    var extras = [];
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      lista(def && def.efeitos).forEach(function (e) { if (e.tipo === "saude") extras.push({ origem: "proeza", texto: def.nome, valor: inteiro(e.valor) }); });
    });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      lista(it.efeitos).forEach(function (e) { if (e.tipo === "saude") extras.push({ origem: "equipamento", texto: it.nome, valor: inteiro(e.valor) }); });
    });
    var tmp = inteiro(bloco && bloco.estado && bloco.estado.saudeTemporaria);
    if (tmp) extras.push({ origem: "temporario", texto: "Temporária", valor: tmp });
    var tipo = bloco && bloco.tipo;
    return M().capacidadeDeSaude(tipo, tamanhoAtual(bloco), extras);
  }

  function capacidadeDeEstados(bloco) { return M().TIPOS[M().tipoValido(bloco && bloco.tipo)].estados; }

  function saldoXP(bloco) { return M().saldoDeXP(bloco && bloco.xp); }

  /* Espaços de proeza da criação, por atributo. */
  function espacos(bloco) {
    var out = {};
    M().ATRIBUTOS.forEach(function (a) {
      var total = M().espacosDoAtributo(inteiro(obj(bloco && bloco.atributos)[a], 2));
      var usados = 0;
      lista(bloco && bloco.proezas).forEach(function (p) {
        if (p.origem !== "criacao") return;
        var def = defProeza(bloco, p.chave);
        if (def && (p.atributo || def.atributo) === a) usados += M().custoDaProeza(def);
      });
      out[a] = { total: total, usados: usados, livres: total - usados };
    });
    return out;
  }

  /* Acrescenta uma proeza À FICHA COMO ELA ESTÁ AGORA. Quem escolhe numa
     janela passa o bloco lido na hora de confirmar, nunca o da abertura:
     a ficha pode ter mudado no meio (outra escolha, a mesa, outra aba), e
     gravar em cima da cópia antiga apagava o que entrou depois (a proeza
     Astuto do pedido 3 sumiu assim). Devolve { ok, bloco } ou { ok:false,
     motivo }; o bloco recebido não é alterado. */
  function acrescentarProeza(bloco, p) {
    p = obj(p);
    var b = normalizar(copiar(bloco));
    /* Uma proeza da biblioteca Homebrew entra como cópia (p.copia, já
       normalizada): ela vai para o bloco junto com a escolha. */
    if (p.copia && p.copia.chave && p.copia.chave === p.chave && !defProeza(b, p.chave)) {
      b.proezasHomebrew = obj(b.proezasHomebrew);
      b.proezasHomebrew[p.copia.chave] = normalizarProezaHomebrew(p.copia);
    }
    var def = defProeza(b, p.chave);
    if (!def) return { ok: false, motivo: "Proeza desconhecida." };
    var atributo = texto(p.atributo, 20) || def.atributo;
    var especificacao = texto(p.especificacao, 200).trim();
    if (def.especificar && !especificacao) return { ok: false, motivo: "Falta especificar " + def.nome + "." };
    if (!def.especificar && temProeza(b, def.chave)) return { ok: false, motivo: def.nome + " já está na ficha." };
    var origem = ["criacao", "xp", "manual", "homebrew", "temporaria"].indexOf(p.origem) >= 0 ? p.origem : (b.criacao.concluida ? "manual" : "criacao");
    if (origem === "criacao") {
      var e = espacos(b)[atributo];
      if (!e || e.usados + M().custoDaProeza(def) > e.total) return { ok: false, motivo: "Sem espaço em " + M().rotuloAtributo(atributo) + ": " + (e ? e.usados : 0) + " de " + (e ? e.total : 0) + "." };
    }
    var id = idValido(p.id) || ("p" + (b.proezas.length + 1));
    while (b.proezas.some(function (x) { return x.id === id; })) id = id + "x";
    b.proezas.push({ id: id, chave: def.chave, especificacao: especificacao, origem: origem, atributo: atributo });
    return { ok: true, bloco: normalizar(b), id: id };
  }

  /* Os efeitos que valem agora: proezas, estados, equipamento, formas e
     tamanho, cada um com a origem (para a explicação da conta). */
  function efeitosAtivos(bloco, opcoes) {
    opcoes = opcoes || {};
    var out = [];
    var ignorados = {};
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      if (!def) return;
      lista(def.efeitos).forEach(function (ef, i) {
        if (ef.tipo === "ignoraEstado") lista(ef.estados).forEach(function (k) { ignorados[k] = def.nome; });
        out.push({ id: "proeza:" + p.id + ":" + i, origem: "proeza", texto: def.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), efeito: ef, proeza: p.chave });
      });
    });
    lista(bloco && bloco.estado && bloco.estado.estados).forEach(function (e) {
      if (!M().estadoAtivo(e)) return;
      var def = M().defEstado(e.chave);
      lista(def.efeitos).forEach(function (ef, i) {
        var copia = ef;
        if (ef.intensidade && e.intensidade) copia = Object.assign({}, ef, { valor: inteiro(ef.valor) + (inteiro(ef.valor) < 0 ? -e.intensidade : e.intensidade) });
        out.push({ id: "estado:" + e.id + ":" + i, origem: "estado", texto: def.nome + (e.parametro ? " (" + e.parametro + ")" : ""), efeito: copia, estado: e });
      });
    });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      efeitosDoItem(it).forEach(function (ef, i) { out.push({ id: "item:" + it.id + ":" + i, origem: "equipamento", texto: it.nome, efeito: ef, item: it.id }); });
      /* A proeza que o objeto dá (p. 104, 108): só com ele em uso, e só
         nos testes em que a pessoa diz que o usou. */
      var dp = proezaDoItem(bloco, it);
      lista(dp && dp.efeitos).forEach(function (ef, i) {
        if (["bonus", "automatico", "limiar"].indexOf(ef.tipo) < 0) return;
        out.push({ id: "item:" + it.id + ":p" + i, origem: "equipamento", texto: dp.nome + " (" + it.nome + ")", item: it.id, proezaDoItem: dp.chave,
          efeito: Object.assign({}, ef, { aplicacao: ef.aplicacao === "assistido" ? "assistido" : "condicional", padrao: false, condicao: "usando " + it.nome + (ef.condicao ? " e " + ef.condicao : "") }) });
      });
    });
    formasAtivas(bloco).forEach(function (f) {
      Object.keys(obj(f.efeito.acoes)).forEach(function (a) { out.push({ id: "forma:" + f.proeza + ":" + a, origem: "forma", texto: f.nome, efeito: { tipo: "bonus", valor: inteiro(f.efeito.acoes[a]), acoes: [a], em: "acoes" } }); });
      Object.keys(obj(f.efeito.reacoes)).forEach(function (a) { out.push({ id: "forma:" + f.proeza + ":r:" + a, origem: "forma", texto: f.nome, efeito: { tipo: "bonus", valor: inteiro(f.efeito.reacoes[a]), em: "reacoes", contra: [a] } }); });
    });
    var z = M().TAMANHOS[tamanhoAtual(bloco)];
    if (z.furtividade) out.push({ id: "tamanho:furtividade", origem: "tamanho", texto: z.rotulo, efeito: { tipo: "bonus", valor: z.furtividade, acoes: K().ACOES_DE_FURTIVIDADE, em: "acoes" } });
    if (z.forca) out.push({ id: "tamanho:forca", origem: "tamanho", texto: z.rotulo, efeito: { tipo: "bonus", valor: z.forca, acoes: K().ACOES_DE_FORCA, em: "acoes" } });
    if (opcoes.comIgnorados) out.ignorados = ignorados;
    return out;
  }

  /* Onde o objeto está. Pôr em uso, guardar, ficar para trás e voltar são
     coisas diferentes: o que volta à mão entra na MOCHILA, e pôr em uso é
     outra decisão. Nada disso mexe no dano marcado: a saúde máxima sai
     dos objetos em uso a cada conta, e as marcas continuam as mesmas. */
  function lugarDoItem(it) {
    if (it.pocao) return it.pocao.consumida ? "usada" : it.disponivel ? "pocao" : "fora";
    return !it.disponivel ? "fora" : it.equipado ? "uso" : "mochila";
  }
  function porItem(it, lugar) {
    if (it.pocao && it.pocao.consumida) return it;
    it.disponivel = lugar !== "fora";
    /* A poção não se "põe em uso": ou está à mão, ou não está. */
    it.equipado = it.pocao ? it.equipado : lugar === "uso";
    return it;
  }

  /* A proeza que um objeto dá. Quem já a tem não soma duas vezes. */
  function proezaDoItem(bloco, it) {
    var ch = it && it.proeza;
    return ch && !temProeza(bloco, ch) ? defProeza(bloco, ch) : null;
  }

  /* Equipamento → efeitos: arma (ação/reação), armadura (penalidade nas
     físicas, bônus de reação), capacete (sentidos), ferramenta/objeto
     inicial (+N só nas ações apropriadas — condicional). */
  function efeitosDoItem(it) {
    var k = K(), out = [];
    var arma = it.tipo === "arma" && (k.ARMA_POR_CHAVE || {})[it.chave];
    if (arma) {
      if (arma.acao) out.push({ tipo: "bonus", valor: arma.acao, acoes: arma.acoes, em: "acoes", aplicacao: "condicional", padrao: true, condicao: "usando " + arma.nome });
      if (arma.reacao) out.push({ tipo: "bonus", valor: arma.reacao, em: "reacoes", contra: arma.reacaoContra, aplicacao: "condicional", padrao: true, condicao: "defendendo com " + arma.nome });
      return out;
    }
    var arm = (it.tipo === "armadura" || it.tipo === "capacete") && (k.ARMADURA_POR_CHAVE || {})[it.chave];
    if (arm) {
      if (arm.reacao) out.push({ tipo: "bonus", valor: arm.reacao, em: "reacoes", contra: arm.reacaoContra });
      if (arm.penalidade) out.push({ tipo: "bonus", valor: -arm.penalidade, em: "acoes", escopo: "fisica" });
      if (arm.penalidadeSentidos) {
        out.push({ tipo: "bonus", valor: -arm.penalidadeSentidos, acoes: ["buscar", "perceber"], em: "acoes" });
        out.push({ tipo: "bonus", valor: -arm.penalidadeSentidos, em: "reacoes", contra: ["espreitar", "esconder"] });
      }
      return out;
    }
    if (it.bonus || it.automaticos) {
      var base = { aplicacao: "condicional", padrao: false, condicao: "usando " + it.nome + " de forma apropriada" };
      if (it.acoes && it.acoes.length) base.acoes = it.acoes;
      else if (it.atributo) base.atributos = [it.atributo];
      if (it.bonus) out.push(Object.assign({ tipo: "bonus", valor: it.bonus, em: "acoes" }, base));
      if (it.automaticos) out.push(Object.assign({ tipo: "automatico", valor: it.automaticos, em: "acoes" }, base));
    }
    lista(it.efeitos).forEach(function (e) { if (e.tipo !== "saude") out.push(e); });
    return out;
  }

  /* Proteções do personagem para a composição do dano (p. 78). */
  function protecoes(bloco, ataque) {
    ataque = ataque || {};
    var out = [];
    lista(bloco && bloco.equipamento).forEach(function (it) {
      if (!it.equipado || !it.disponivel) return;
      var arm = (K().ARMADURA_POR_CHAVE || {})[it.chave];
      if (arm && arm.protecao && !ataque.ignoraArmadura && (!arm.protegeContra || arm.protegeContra.indexOf(ataque.acao) >= 0)) out.push({ texto: it.nome, reduz: arm.protecao, origem: "armadura" });
      lista(it.efeitos).forEach(function (e) { if (e.tipo === "protecao") out.push({ texto: it.nome, reduz: e.reduz, origem: "objeto", contraDano: e.contraDano }); });
    });
    proezasAtivas(bloco).forEach(function (p) {
      var def = defProeza(bloco, p.chave);
      lista(def && def.efeitos).forEach(function (e) {
        if (e.tipo !== "protecao") return;
        var vale = true;
        if (e.contraDano === "naoMagico") vale = !ataque.magico;
        if (e.contraDano === "ataque") vale = ataque.acao === "atacar" || ataque.acao === "lancar" || ataque.ataque === true;
        if (e.contraDano === "especificado" || e.contraDano === "elemento") vale = !!ataque.tipoEspecificado && ataque.tipoEspecificado === p.id;
        if (e.contraDano === "contundente") vale = !!ataque.contundente;
        if (e.proeza && lista(ataque.ignoraProezas).indexOf(e.proeza) >= 0) vale = false;
        if (vale) out.push({ texto: def.nome + (p.especificacao ? " (" + p.especificacao + ")" : ""), reduz: e.reduz, origem: "proeza", proeza: p.chave });
      });
    });
    return out;
  }

  /* Atributos possíveis num teste: o da ação e as substituições
     válidas das proezas (condicionais pedem confirmação). */
  function atributosPossiveis(bloco, acao, papel, contraAcao) {
    var a = (K().ACAO_POR_CHAVE || {})[acao];
    var padrao = papel === "reacao" ? (a ? a.reacao : null) : (a ? a.atributo : null);
    var out = [];
    if (padrao) out.push({ atributo: padrao, origem: "acao", texto: "Atributo da ação" });
    var fontes = proezasAtivas(bloco).map(function (p) { return { p: p, def: defProeza(bloco, p.chave), usando: "" }; });
    lista(bloco && bloco.equipamento).forEach(function (it) {
      var d = it.equipado && it.disponivel ? proezaDoItem(bloco, it) : null;
      if (d) fontes.push({ p: { chave: d.chave, especificacao: "" }, def: d, usando: "usando " + it.nome });
    });
    fontes.forEach(function (fonte) {
      var p = fonte.p, def = fonte.def;
      lista(def && def.efeitos).forEach(function (ef) {
        if (ef.tipo !== "substituir") return;
        var em = ef.em || "acoes";
        if (papel === "reacao" && em === "acoes") return;
        if (papel !== "reacao" && em === "reacoes") return;
        var lista_ = ef.acoes === "especificacao" ? acoesDaEspecificacao(p) : ef.acoes;
        var alvoAcao = papel === "reacao" ? contraAcao : acao;
        if (papel === "reacao") {
          var contra = ef.contra || lista_;
          if (contra && contra.indexOf(alvoAcao) < 0) return;
        } else if (lista_ && lista_.indexOf(acao) < 0) return;
        if (ef.troca !== "*" && padrao && ef.troca !== padrao) return;
        if (out.some(function (x) { return x.atributo === ef.atributo && x.proeza === p.chave; })) return;
        out.push({ atributo: ef.atributo, origem: "proeza", proeza: p.chave, texto: def.nome, condicao: [fonte.usando, ef.condicao || ""].filter(Boolean).join(" e "), condicional: !!fonte.usando || ef.aplicacao === "condicional", custoPH: inteiro(ef.custoPH), ignoraEstados: !!ef.ignoraEstados });
      });
    });
    return out;
  }
  function acoesDaEspecificacao(p) {
    var txt = M().chaveDe(p.especificacao || "");
    return (K().ACOES || []).map(function (a) { return a.chave; }).filter(function (k) { return txt.indexOf(M().chaveDe(k)) >= 0; });
  }

  /* Prepara a reserva de um teste para RAMAHdAMotor.reserva. */
  function prepararTeste(bloco, p) {
    p = p || {};
    /* A ação Homebrew vem como cópia (p.acaoHomebrew); o teste improvisado
       diz o tipo (p.tipoDaAcao). */
    var acao = (K().ACAO_POR_CHAVE || {})[p.acao] || (p.acao === "conjurar" ? K().CONJURAR : null) || (p.acaoHomebrew ? normalizarAcaoHomebrew(p.acaoHomebrew) : null);
    var papel = p.papel === "reacao" ? "reacao" : "acao";
    var contra = papel === "reacao" ? (K().ACAO_POR_CHAVE || {})[p.contraAcao] : null;
    var atributos = atributosEfetivos(bloco);
    var atributo = p.atributo || (papel === "reacao" ? (contra && contra.reacao) : (acao && acao.atributo)) || "teimosia";
    var efeitos = efeitosAtivos(bloco).filter(function (it) { return it.efeito.tipo !== "substituir"; });
    var ativos = obj(p.ativos), incompetente = false;
    var itens = efeitos.map(function (it) {
      var ef = it.efeito;
      var ativo = ativos[it.id] != null ? !!ativos[it.id] : !!ef.padrao;
      if (ef.relacao === "parametro") {
        var outro = M().chaveDe(p.outro || "");
        var par = M().chaveDe(it.estado && it.estado.parametro || "");
        if (outro && par) {
          if (outro !== par) return null;
          return Object.assign({}, it, { efeito: Object.assign({}, ef, { aplicacao: "automatico" }) });
        }
        return Object.assign({}, it, { efeito: Object.assign({}, ef, { aplicacao: "condicional" }), ativo: ativo, condicao: "o outro lado é " + (it.estado && it.estado.parametro || "o personagem do estado") });
      }
      if (ef.condicaoSaude) {
        var cap = capacidade(bloco).total, livres = Math.max(0, cap - inteiro(bloco.estado && bloco.estado.dano));
        if (ef.condicaoSaude === "ultima" && livres !== 1) return null;
        if (ef.condicaoSaude === "zerada" && livres !== 0) return null;
      }
      if (ef.tipo === "concentrado") {
        var naTarefa = ativos[it.id] != null ? !!ativos[it.id] : false;
        return Object.assign({}, it, { efeito: { tipo: "bonus", valor: naTarefa ? 0 : -2, em: "ambos", minimoZero: true }, ativo: true, concentrado: true, naTarefa: naTarefa,
          texto: it.texto + (naTarefa ? ": repete as falhas uma vez" : ": −2 fora da tarefa") });
      }
      return Object.assign({}, it, { ativo: ativo });
    }).filter(Boolean);
    /* Defeitos: Incompetência (a ação) e Suscetível (reações à ação). */
    var def = bloco && bloco.defeito;
    var limiarExtra = [];
    var dadosFixos = null;
    if (def && def.acao) {
      if (def.tipo === "incompetencia" && papel === "acao" && def.acao === p.acao) { incompetente = true; dadosFixos = 1; limiarExtra.push({ modo: "dificulta", texto: "Incompetência" }); }
      if (def.tipo === "suscetivel" && papel === "reacao" && def.acao === p.contraAcao) { incompetente = true; dadosFixos = 1; limiarExtra.push({ modo: "dificulta", texto: "Suscetível" }); }
    }
    var paraBaixo = lista(bloco && bloco.estado && bloco.estado.estados).some(function (e) { return e.chave === "para-baixo" && M().estadoAtivo(e); });
    var ctx = {
      acao: p.acao, papel: papel, contraAcao: p.contraAcao, atributo: atributo, atributos: atributos,
      tipoDaAcao: acao ? acao.tipo : (["fisica", "mental", "social"].indexOf(p.tipoDaAcao) >= 0 ? p.tipoDaAcao : "fisica"), tipoDaContra: contra ? contra.tipo : (p.tipoDaContra || ""),
      efeitos: itens, circunstancia: p.circunstancia, dadosDePH: p.dadosDePH, paraBaixo: paraBaixo,
    };
    if (p.ignoraEstados) ctx.efeitos = itens.filter(function (it) { return it.origem !== "estado"; });
    var r = M().reserva(ctx);
    if (dadosFixos != null) {
      r.partes = [{ origem: "defeito", texto: incompetente ? "Defeito: 1 dado, sucesso só com 5 ou 6" : "", valor: 1 }];
      r.dados = 1 + (inteiro(p.dadosDePH) || 0);
      r.limiares = r.limiares.concat(limiarExtra);
      r.limiar = M().limiar(r.limiares);
    }
    r.efeitosConsiderados = itens;
    r.acao = acao ? acao.chave : p.acao;
    r.papel = papel;
    r.somarExtra = proezasAtivas(bloco).some(function (pz) {
      var d = defProeza(bloco, pz.chave);
      return lista(d && d.efeitos).some(function (e) { return e.tipo === "somarExtra" && lista(e.acoes).indexOf(p.acao) >= 0; });
    });
    return r;
  }

  /* ------------------------------------------------------------------
     Auditoria: como cada efeito de proeza chega à mesa
     ------------------------------------------------------------------
     automatico  — o motor aplica sozinho, sem decisão de ninguém;
     condicional — o motor aplica quando a condição é marcada no teste
                   (com o padrão do livro quando há um);
     assistido   — o motor registra e oferece a decisão (ponto de Herói,
                   escolha, mestre) ou o efeito é só narrativo.
     Um efeito marcado no catálogo (aplicacao) vale sobre o tipo. */
  var APLICACAO_POR_TIPO = {
    bonus: "automatico", limiar: "automatico", automatico: "automatico", substituir: "automatico", protecao: "automatico",
    saude: "automatico", somarExtra: "automatico", ignoraEstado: "automatico", ignoraArmadura: "automatico", regeneracao: "automatico",
    iniciativa: "automatico", rebelde: "automatico", contraAtaque: "automatico", reiDoDrama: "automatico", phDados: "automatico",
    magia: "automatico", xpExtra: "automatico", birrento: "automatico", dano: "automatico",
    tamanho: "assistido", forma: "assistido", ativacao: "assistido", insistente: "assistido", trocaPorFurioso: "assistido",
    elemental: "assistido", narrativo: "assistido",
  };
  function aplicacaoDoEfeito(ef) {
    if (!ef) return "assistido";
    if (ef.aplicacao === "condicional" || ef.aplicacao === "assistido") return ef.aplicacao;
    if (ef.tipo === "movimento") return inteiro(ef.areas) > 1 || ef.voa ? "automatico" : "assistido";
    return APLICACAO_POR_TIPO[ef.tipo] || "assistido";
  }
  /* Contagem real do catálogo (efeitos e proezas). Uma proeza é
     automática se todos os efeitos são; assistida se algum é; senão,
     condicional. */
  function auditoriaDeProezas(lst) {
    var efeitos = { automatico: 0, condicional: 0, assistido: 0 }, proezas = { automatico: 0, condicional: 0, assistido: 0 }, desconhecidos = [];
    lista(lst || K().PROEZAS).forEach(function (p) {
      var classes = lista(p.efeitos).map(function (e) {
        if (e && e.tipo && !APLICACAO_POR_TIPO[e.tipo] && e.tipo !== "movimento") desconhecidos.push(p.chave + ":" + e.tipo);
        var c = aplicacaoDoEfeito(e); efeitos[c] += 1; return c;
      });
      var c = !classes.length || classes.indexOf("assistido") >= 0 ? "assistido" : classes.indexOf("condicional") >= 0 ? "condicional" : "automatico";
      proezas[c] += 1;
    });
    return { efeitos: efeitos, proezas: proezas, desconhecidos: desconhecidos };
  }

  /* Tudo que a ficha precisa mostrar, calculado. */
  function derivados(bloco) {
    var cap = capacidade(bloco);
    var dano = inteiro(bloco && bloco.estado && bloco.estado.dano);
    var at = atributosEfetivos(bloco);
    var def = atributosDaDefinicao(bloco);
    var temMago = temProeza(bloco, "mago");
    return {
      atributos: at, atributosDefinicao: def,
      destaque: M().ATRIBUTOS.filter(function (a) { return def[a] > M().BASE_ATRIBUTO; }),
      tamanho: tamanhoAtual(bloco), tamanhoOriginal: M().tamanhoValido(bloco && bloco.tamanho),
      saude: { capacidade: cap.total, partes: cap.partes, dano: Math.min(dano, cap.total), livres: Math.max(0, cap.total - dano), excedente: Math.max(0, dano - cap.total) },
      capacidadeDeEstados: capacidadeDeEstados(bloco),
      xp: saldoXP(bloco),
      espacos: espacos(bloco),
      formas: formasAtivas(bloco),
      magia: { mago: temMago, escola: bloco && bloco.magia && bloco.magia.escola, focoDisponivel: !!(bloco && bloco.magia && bloco.magia.foco && bloco.magia.foco.disponivel), podeConjurar: temMago && !!(bloco && bloco.magia && bloco.magia.foco && bloco.magia.foco.disponivel) },
      rapido: temProeza(bloco, "rapido"),
      foraDeCombate: !!(bloco && bloco.estado && bloco.estado.derrotado) || lista(bloco && bloco.estado && bloco.estado.estados).some(function (e) { return (M().defEstado(e.chave) || {}).foraDeCombate; }),
    };
  }

  /* ------------------------------------------------------------------
     Criação (p. 19–30)
     ------------------------------------------------------------------ */
  function paraValidacao(bloco) {
    return {
      modo: bloco.modoCriacao, atributos: bloco.atributos, tipo: bloco.tipo, mestreAutorizou6: bloco.mestreAutorizou6,
      defeito: bloco.defeito ? { nome: bloco.defeito.descricao || bloco.defeito.tipo, tipo: bloco.defeito.tipo } : null,
      proezas: lista(bloco.proezas).filter(function (p) { return p.origem === "criacao"; }).map(function (p) {
        var d = defProeza(bloco, p.chave) || {};
        return { chave: p.chave, nome: d.nome, atributo: p.atributo || d.atributo, poderosa: !!d.poderosa, precisaEspecificar: !!d.especificar, especificacao: p.especificacao, origem: "criacao" };
      }),
    };
  }
  function validarCriacao(bloco) {
    var r = M().validarCriacao(paraValidacao(bloco));
    if (bloco.defeito && (bloco.defeito.tipo === "incompetencia" || bloco.defeito.tipo === "suscetivel") && !bloco.defeito.acao) r.erros.push("Escolha a ação do defeito."), r.ok = false;
    if (temProeza(bloco, "mago") && !bloco.magia.escola) r.erros.push("Escolha a escola de magia do Mago."), r.ok = false;
    if (temProeza(bloco, "mago") && !bloco.magia.foco.nome) r.erros.push("Dê um nome ao foco do Mago."), r.ok = false;
    if (bloco.criacao.equipamentoInicial === "unico" && !bloco.criacao.objetoUnico.atributo) r.erros.push("Escolha o atributo do objeto +2."), r.ok = false;
    else if (bloco.criacao.equipamentoInicial === "unico" && inteiro(bloco.atributos[bloco.criacao.objetoUnico.atributo], 2) <= M().BASE_ATRIBUTO) r.erros.push("O objeto +2 precisa ser de um atributo em destaque."), r.ok = false;
    return r;
  }

  /* Objetos iniciais com identidade derivada da criação: concluir duas
     vezes (ou reabrir e concluir) nunca duplica nada. */
  function objetosIniciais(bloco) {
    var cr = bloco.criacao, out = [];
    var destaque = M().ATRIBUTOS.filter(function (a) { return inteiro(bloco.atributos[a], 2) > 2; });
    if (cr.equipamentoInicial === "unico") {
      if (cr.objetoUnico.atributo) out.push({ id: "ini-unico", nome: cr.objetoUnico.nome || "Objeto especial", tipo: "ferramenta", atributo: cr.objetoUnico.atributo, bonus: 2, origem: "criacao" });
    } else {
      destaque.forEach(function (a) {
        var o = obj(cr.objetos[a]);
        out.push({ id: "ini-" + a, nome: texto(o.nome, 120) || ("Objeto de " + M().rotuloAtributo(a)), tipo: "ferramenta", atributo: a, bonus: 1, acoes: lista(o.acoes), origem: "criacao" });
      });
    }
    cr.narrativos.forEach(function (n, i) { out.push({ id: "ini-n" + (i + 1), nome: n, tipo: "narrativo", origem: "criacao" }); });
    return out.map(normalizarItem);
  }

  /* Concluir (ou concluir de novo depois de voltar a uma etapa): os
     objetos da criação são sincronizados pela identidade — um objeto que
     deixou de ser escolhido sai, o que continua é atualizado no lugar e
     nada se duplica. Os 5 PH iniciais entram uma vez só. */
  function concluirCriacao(blocoOriginal, agora) {
    var bloco = normalizar(blocoOriginal);
    var v = validarCriacao(bloco);
    if (!v.ok) return { ok: false, motivo: v.erros[0], erros: v.erros, bloco: bloco };
    var novos = objetosIniciais(bloco);
    var ids = novos.map(function (it) { return it.id; });
    bloco.equipamento = bloco.equipamento.filter(function (it) { return it.origem !== "criacao" || ids.indexOf(it.id) >= 0; });
    novos.forEach(function (n) {
      var atual = bloco.equipamento.filter(function (it) { return it.id === n.id; })[0];
      if (!atual) { bloco.equipamento.push(n); return; }
      ["nome", "tipo", "atributo", "bonus", "acoes"].forEach(function (k) { atual[k] = copiar(n[k]); });
    });
    if (!bloco.criacao.beneficiosAplicados) {
      if (M().TIPOS[bloco.tipo].ph) bloco.estado.ph = 5;
      bloco.criacao.beneficiosAplicados = true;
    }
    bloco.criacao.concluida = true;
    bloco.criacao.concluidaEm = bloco.criacao.concluidaEm || texto(agora, 40);
    return { ok: true, bloco: bloco };
  }

  /* ------------------------------------------------------------------
     Rascunho da criação (a janela de criação, retomada ou reaberta)
     ------------------------------------------------------------------
     A janela trabalha numa CÓPIA. Ao gravar, só o que a criação define e
     que a pessoa MUDOU no rascunho (comparado com a foto de quando a
     janela abriu) vai para a ficha de AGORA; o resto — estado da sessão,
     pontos de Herói, XP, compras, proezas e objetos comprados, registro,
     operações — fica como está na ficha. Concluir passa por
     concluirCriacao: os benefícios iniciais entram uma vez só e os
     objetos da criação são sincronizados pela identidade. Se uma compra
     de experiência deixaria de valer, nada é gravado. */
  var CAMPOS_DA_CRIACAO = ["tipo", "tamanho", "conceito", "ocupacao", "familia", "aparencia", "historico", "conhecidos", "modoCriacao", "mestreAutorizou6", "atributos", "defeito"];
  function igualJSON(a, b) { return JSON.stringify(a === undefined ? null : a) === JSON.stringify(b === undefined ? null : b); }
  function aplicarRascunhoDeCriacao(atualOriginal, rascunhoOriginal, opcoes) {
    var o = opcoes || {};
    var atual = normalizar(atualOriginal), rasc = normalizar(rascunhoOriginal);
    var inicial = o.inicial ? normalizar(o.inicial) : atual;
    var out = copiar(atual);
    CAMPOS_DA_CRIACAO.forEach(function (k) { if (!igualJSON(rasc[k], inicial[k])) out[k] = copiar(rasc[k]); });
    if (!igualJSON(rasc.magia.escola, inicial.magia.escola)) out.magia.escola = rasc.magia.escola;
    ["nome", "disponivel"].forEach(function (k) { if (!igualJSON(rasc.magia.foco[k], inicial.magia.foco[k])) out.magia.foco[k] = rasc.magia.foco[k]; });
    var daCriacao = function (b) { return b.proezas.filter(function (p) { return p.origem === "criacao"; }); };
    if (!igualJSON(daCriacao(rasc), daCriacao(inicial))) {
      /* Proeza a proeza, pela identidade: a que o rascunho tirou sai; a
         que ele acrescentou ou mudou entra; a que só mudou na ficha
         (outra janela, uma compra que a guardou) fica como está agora. */
      var porId = function (l) { var o = {}; l.forEach(function (p) { o[p.id] = p; }); return o; };
      var doRasc = porId(daCriacao(rasc)), doInicio = porId(daCriacao(inicial));
      out.proezas = out.proezas.filter(function (p) { return p.origem !== "criacao" || doRasc[p.id] || !doInicio[p.id]; }).map(function (p) {
        var r = p.origem === "criacao" && doRasc[p.id], i = doInicio[p.id];
        if (!r || (i && igualJSON(r, i))) return p;
        var nova = copiar(r);
        delete nova.inativa;
        if (p.inativa) nova.inativa = p.inativa;
        return nova;
      });
      var naFicha = porId(out.proezas);
      daCriacao(rasc).forEach(function (p) { if (!naFicha[p.id] && !doInicio[p.id]) out.proezas.push(copiar(p)); });
      out.proezasHomebrew = Object.assign({}, rasc.proezasHomebrew, out.proezasHomebrew);
    }
    var cr = copiar(rasc.criacao);
    /* As escolhas de equipamento da criação que o rascunho não tocou
       ficam como estão na ficha de agora. */
    ["equipamentoInicial", "objetos", "objetoUnico", "narrativos"].forEach(function (k) { if (igualJSON(rasc.criacao[k], inicial.criacao[k])) cr[k] = copiar(atual.criacao[k]); });
    cr.beneficiosAplicados = atual.criacao.beneficiosAplicados;
    cr.concluidaEm = atual.criacao.concluidaEm;
    cr.concluida = atual.criacao.concluida;
    out.criacao = cr;
    out = normalizar(out);
    var inval = comprasInvalidas(out, {});
    if (inval.length) return { ok: false, motivo: "A criação mudou algo de que uma compra de experiência depende (" + inval.map(function (x) { var c = out.xp.compras.filter(function (z) { return z.id === x.id; })[0]; return (c ? descricaoDaCompra(out, c) : x.id) + (x.motivo ? ": " + x.motivo : ""); }).join("; ") + "). Desfaça a compra na aba Experiência antes; nada foi gravado.", compras: inval };
    var jaConcluida = atual.criacao.concluida;
    if (o.concluir || jaConcluida) {
      /* Já concluída e sem mudança nos objetos da criação: valida, mas
         não ressincroniza o equipamento — um objeto inicial perdido ou
         entregue em jogo não volta sozinho. */
      var mudaramObjetos = !igualJSON(objetosIniciais(normalizar(rasc)), objetosIniciais(normalizar(inicial)));
      if (jaConcluida && atual.criacao.beneficiosAplicados && !mudaramObjetos) {
        var v = validarCriacao(out);
        if (!v.ok) return { ok: false, motivo: v.erros[0], erros: v.erros, bloco: out };
        out.criacao.concluida = true;
      } else {
        var r = concluirCriacao(out, o.agora || "");
        if (!r.ok) return r;
        out = r.bloco;
      }
    } else out.criacao.concluida = false;
    return { ok: true, bloco: out };
  }

  /* O que mudar um atributo faria com as proezas da criação, ANTES de
     mudar: as que deixariam de caber nos espaços (as mais recentes
     primeiro) e as que perderiam o atributo em destaque. Não muda nada. */
  function impactoDeAtributo(bloco, atributo, valor) {
    var b = normalizar(bloco);
    var daCriacao = b.proezas.filter(function (p) {
      var d = defProeza(b, p.chave);
      return p.origem === "criacao" && d && (p.atributo || d.atributo) === atributo;
    });
    var espacos = M().espacosDoAtributo(valor);
    var usados = 0, excedentes = [];
    daCriacao.forEach(function (p) {
      var d = defProeza(b, p.chave), custo = M().custoDaProeza(d);
      if (valor <= M().BASE_ATRIBUTO || usados + custo > espacos) excedentes.push({ id: p.id, chave: p.chave, nome: d.nome, custo: custo });
      else usados += custo;
    });
    return { atributo: atributo, de: inteiro(b.atributos[atributo], 2), para: valor, espacos: espacos, excedentes: excedentes,
      semEspaco: excedentes.reduce(function (s, x) { return s + x.custo; }, 0), perdeDestaque: valor <= M().BASE_ATRIBUTO && inteiro(b.atributos[atributo], 2) > M().BASE_ATRIBUTO };
  }

  /* ------------------------------------------------------------------
     Experiência: oferta e compra (p. 92–93)
     ------------------------------------------------------------------ */
  /* A assinatura cobre o que a compra depende: o saldo, o atributo, as
     proezas envolvidas (a que sai, com a especificação e se ainda vale; a
     que entra, se já está na ficha e se o atributo dela é de destaque) e
     a DEFINIÇÃO das duas (uma cópia Homebrew pode trocar de versão).
     Diário, dano, estados, nome: nada disso muda a oferta. */
  function resumoDaDefinicao(bloco, chave) {
    var d = chave && defProeza(bloco, chave);
    return d ? [d.chave, d.nome, d.atributo, d.poderosa ? "p" : "", d.especificar ? "e" : "", hbHash(JSON.stringify([d.resumo || "", d.efeitos || []]))].join(":") : "-";
  }
  function assinatura(bloco, pedido) {
    var at = atributosDaDefinicao(bloco);
    var partes = [saldoXP(bloco).saldo, pedido.tipo, pedido.atributo || "", at[pedido.atributo] == null ? "" : at[pedido.atributo], pedido.proezaAntiga || "", pedido.proezaNova || "", texto(pedido.especificacao, 200).trim(), pedido.mestreAprovou ? "m" : ""];
    var antiga = pedido.proezaAntiga && lista(bloco.proezas).filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
    partes.push(antiga ? (antiga.chave + ":" + (antiga.inativa ? "i" : antiga.anulada ? "n" : "a") + ":" + (antiga.especificacao || "")) : "-", antiga ? resumoDaDefinicao(bloco, antiga.chave) : "-");
    var nova = pedido.proezaNova && defProeza(bloco, pedido.proezaNova);
    partes.push(resumoDaDefinicao(bloco, pedido.proezaNova), nova ? (at[nova.atributo] > M().BASE_ATRIBUTO ? "d" : "s") + (temProeza(bloco, nova.chave) ? "t" : "") : "-");
    return partes.join("|");
  }

  /* opcoes.semSaldo: só a validade do pedido (para refazer a sequência
     de compras; o saldo é conferido no fim). */
  function ofertaDeCompra(bloco, pedido, opcoes) {
    pedido = obj(pedido);
    var custos = M().CUSTOS_XP, custo = custos[pedido.tipo];
    if (custo == null) return { ok: false, motivo: "Melhoria desconhecida." };
    var saldo = saldoXP(bloco).saldo;
    var oferta = { ok: true, tipo: pedido.tipo, custo: custo, saldoAntes: saldo, saldoDepois: saldo - custo, beneficio: "", saem: [], avisos: [], assinatura: assinatura(bloco, pedido) };
    if (saldo < custo && !(opcoes && opcoes.semSaldo)) return Object.assign(oferta, { ok: false, motivo: "XP insuficiente: " + saldo + " de " + custo + "." });
    var at = atributosDaDefinicao(bloco);
    var antiga = pedido.proezaAntiga && proezasAtivas(bloco).filter(function (p) { return p.id === pedido.proezaAntiga; })[0];
    var defAntiga = antiga && defProeza(bloco, antiga.chave);
    var defNova = pedido.proezaNova && defProeza(bloco, pedido.proezaNova);
    function exigirNova(poderosa) {
      if (!defNova) return "Escolha a proeza nova.";
      if (!!defNova.poderosa !== poderosa) return poderosa ? "A proeza nova precisa ser poderosa." : "A proeza nova precisa ser normal.";
      if (defNova.especificar && !texto(pedido.especificacao)) return "Falta especificar " + defNova.nome + ".";
      if (temProeza(bloco, defNova.chave) && !defNova.especificar && (!antiga || antiga.chave !== defNova.chave)) return "A personagem já tem " + defNova.nome + ".";
      if (at[defNova.atributo] <= 2) oferta.avisos.push(defNova.nome + " é de " + M().rotuloAtributo(defNova.atributo) + ", que não está em destaque: precisa da aprovação do mestre.");
      return "";
    }
    var erro = "";
    switch (pedido.tipo) {
      case "phInstantaneo":
        oferta.beneficio = "1 ponto de Herói para usar agora (não fica guardado).";
        break;
      case "trocarProeza":
        if (!antiga) { erro = "Escolha a proeza que sai."; break; }
        erro = exigirNova(!!defAntiga.poderosa);
        oferta.beneficio = "Troca " + defAntiga.nome + " por " + (defNova ? defNova.nome : "?") + ".";
        oferta.saem.push(defAntiga.nome + " e os efeitos dela (os mesmos efeitos vindos de outras fontes continuam).");
        break;
      case "proezaPoderosa":
        if (!antiga) { erro = "Escolha a proeza normal que vira poderosa."; break; }
        if (defAntiga.poderosa) { erro = "Escolha uma proeza normal."; break; }
        erro = exigirNova(true);
        oferta.beneficio = "Troca " + defAntiga.nome + " por " + (defNova ? defNova.nome : "?") + " (poderosa), sem precisar de espaço.";
        oferta.saem.push(defAntiga.nome + " e os efeitos dela.");
        break;
      case "novaProeza":
        erro = exigirNova(false);
        oferta.beneficio = "Acrescenta " + (defNova ? defNova.nome : "?") + ".";
        break;
      case "atributo":
        if (!at[pedido.atributo] || at[pedido.atributo] <= 2) { erro = "Escolha um atributo em destaque."; break; }
        oferta.beneficio = M().rotuloAtributo(pedido.atributo) + " " + at[pedido.atributo] + " → " + (at[pedido.atributo] + 1) + " (sem proeza nova).";
        break;
      case "novoAtributo":
        if (at[pedido.atributo] == null || at[pedido.atributo] > 2) { erro = "Escolha um atributo sem destaque."; break; }
        if (!pedido.mestreAprovou) { erro = "Um atributo novo em destaque precisa da aprovação do mestre."; break; }
        if (!defNova) { erro = "Escolha a proeza normal (ou mágica) do novo atributo."; break; }
        if (defNova.poderosa) { erro = "A proeza do novo atributo não pode ser poderosa."; break; }
        if (defNova.atributo !== pedido.atributo) { erro = "A proeza precisa ser de " + M().rotuloAtributo(pedido.atributo) + "."; break; }
        if (defNova.especificar && !texto(pedido.especificacao)) { erro = "Falta especificar " + defNova.nome + "."; break; }
        oferta.beneficio = M().rotuloAtributo(pedido.atributo) + " passa a 3 em destaque, com " + defNova.nome + ".";
        break;
    }
    if (erro) return Object.assign(oferta, { ok: false, motivo: erro });
    return oferta;
  }

  /* Confirma uma compra. `assinatura` é a da oferta que a pessoa viu: se
     o que importa mudou, recusa (e a tela mostra a oferta nova). */
  function comprar(blocoOriginal, pedido, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    if (!idValido(id)) return { ok: false, motivo: "Compra sem identidade." };
    if (lista(bloco.xp.compras).some(function (c) { return c.id === id; })) return { ok: true, repetida: true, bloco: bloco };
    var oferta = ofertaDeCompra(bloco, pedido);
    if (!oferta.ok) return { ok: false, motivo: oferta.motivo, oferta: oferta };
    if (pedido.assinatura && pedido.assinatura !== oferta.assinatura) return { ok: false, mudou: true, motivo: "A ficha mudou desde a oferta: confira de novo.", oferta: oferta };
    if (pedido.tipo === "phInstantaneo" && !pedido.dentroDeGasto) return { ok: false, motivo: "O ponto de 2 XP só existe para gastar na hora: compre ao usar o ponto de Herói." };
    var cabe = cabeMais(bloco, "compras");
    if (cabe.ok && pedido.proezaNova) cabe = cabeMais(bloco, "proezas");
    if (!cabe.ok) return { ok: false, motivo: cabe.motivo };
    var compra = { id: id, tipo: pedido.tipo, custo: oferta.custo, em: texto(agora, 40), autor: texto(autor, 80), atributo: pedido.atributo || "", proezaNova: null, proezaAntiga: pedido.proezaAntiga || null, mestreAprovou: !!pedido.mestreAprovou };
    if (pedido.proezaNova) {
      var nova = { id: "px-" + id, chave: pedido.proezaNova, especificacao: texto(pedido.especificacao, 200), origem: "xp", compra: id };
      bloco.proezas.push(normalizarProeza(nova, bloco.proezas.length));
      compra.proezaNova = nova.id;
    }
    if (pedido.proezaAntiga) {
      bloco.proezas.forEach(function (p) { if (p.id === pedido.proezaAntiga) p.inativa = { porCompra: id }; });
    }
    bloco.xp.compras.push(normalizarCompra(compra, bloco.xp.compras.length));
    registrar(bloco, { id: "h-" + id, em: agora, tipo: "xp", texto: "Comprou: " + oferta.beneficio + " (" + oferta.custo + " XP)", autor: autor });
    return { ok: true, bloco: bloco, compra: compra, oferta: oferta };
  }

  /* ------------------------------------------------------------------
     Dependências entre compras
     ------------------------------------------------------------------
     Uma compra vale se o que ela exigia continua valendo quando ela é
     refeita, na ordem, sobre a ficha sem as compras (a criação e os
     ajustes à mão continuam). Repassar a sequência responde às duas
     perguntas difíceis com a mesma conta: o que depende de uma compra
     (refaz sem ela) e o que não cabe numa mescla de duas abas (refaz as
     do servidor antes das desta aba). */
  function pedidoDaCompra(bloco, c) {
    var nova = c.proezaNova ? lista(bloco.proezas).filter(function (p) { return p.id === c.proezaNova; })[0] : null;
    return { tipo: c.tipo, atributo: c.atributo || "", proezaAntiga: c.proezaAntiga || null, proezaNova: nova ? nova.chave : (c.proezaNova ? "?" : null),
      especificacao: nova ? nova.especificacao : "", mestreAprovou: !!c.mestreAprovou, proezaTrazida: nova || null };
  }
  /* Marca de "inativa" refeita a partir das compras ativas (uma mescla
     de listas pode deixar a marca de uma compra que saiu). */
  function reconstruirInativas(bloco) {
    lista(bloco.proezas).forEach(function (p) { if (p.inativa) delete p.inativa; });
    lista(bloco.xp && bloco.xp.compras).filter(compraAtiva).forEach(function (c) {
      if (!c.proezaAntiga) return;
      lista(bloco.proezas).forEach(function (p) { if (p.id === c.proezaAntiga && !p.inativa) p.inativa = { porCompra: c.id }; });
    });
    return bloco;
  }
  /* ordem: ids das compras na ordem de refazer (as que faltarem vão no
     fim, na ordem da ficha). Devolve [{ id, motivo }] das que não valem. */
  function comprasInvalidas(blocoOriginal, opcoes) {
    opcoes = opcoes || {};
    var base = normalizar(blocoOriginal);
    var ativas = base.xp.compras.filter(function (c) { return compraAtiva(c) && c.id !== opcoes.sem; });
    if (opcoes.ordem) {
      var pos = {}; lista(opcoes.ordem).forEach(function (id, i) { pos[id] = i; });
      ativas = ativas.map(function (c, i) { return { c: c, k: pos[c.id] != null ? pos[c.id] : 1e6 + i }; }).sort(function (a, b) { return a.k - b.k; }).map(function (x) { return x.c; });
    }
    var limpo = copiar(base);
    limpo.xp.compras = base.xp.compras.filter(function (c) { return !compraAtiva(c); });
    limpo.proezas = base.proezas.filter(function (p) { return !p.compra; });
    limpo.proezas.forEach(function (p) { if (p.inativa) delete p.inativa; });
    var invalidas = [];
    ativas.forEach(function (c) {
      var ped = pedidoDaCompra(base, c);
      var oferta = c.tipo === "phInstantaneo" ? { ok: true } : (c.proezaNova && !ped.proezaTrazida) ? { ok: false, motivo: "A proeza que ela trouxe não está mais na ficha." } : ofertaDeCompra(limpo, ped, { semSaldo: true });
      if (!oferta.ok) { invalidas.push({ id: c.id, motivo: oferta.motivo }); return; }
      limpo.xp.compras.push(copiar(c));
      if (ped.proezaTrazida) limpo.proezas.push(copiar(ped.proezaTrazida));
      if (c.proezaAntiga) limpo.proezas.forEach(function (p) { if (p.id === c.proezaAntiga) p.inativa = { porCompra: c.id }; });
    });
    return invalidas;
  }
  function descricaoDaCompra(bloco, c) {
    var nova = c.proezaNova && lista(bloco.proezas).filter(function (p) { return p.id === c.proezaNova; })[0];
    var antiga = c.proezaAntiga && lista(bloco.proezas).filter(function (p) { return p.id === c.proezaAntiga; })[0];
    var nome = function (p) { var d = p && defProeza(bloco, p.chave); return d ? d.nome : (p ? p.chave : "?"); };
    var at = c.atributo ? M().rotuloAtributo(c.atributo) : "";
    var t = { phInstantaneo: "ponto de Herói na hora", atributo: at + " +1", novoAtributo: at + " em destaque", novaProeza: "nova proeza " + nome(nova),
      trocarProeza: "troca de " + nome(antiga) + " por " + nome(nova), proezaPoderosa: nome(antiga) + " → " + nome(nova) + " (poderosa)" }[c.tipo] || c.tipo;
    return t + " (" + c.custo + " XP)";
  }

  /* As compras ativas que deixariam de valer sem esta (desfaça-as antes). */
  function dependentes(bloco, id) {
    var b = normalizar(bloco);
    var c = b.xp.compras.filter(function (x) { return x.id === id; })[0];
    if (!c || !compraAtiva(c)) return [];
    var depois = false, posteriores = {};
    b.xp.compras.forEach(function (x) { if (x.id === id) depois = true; else if (depois) posteriores[x.id] = true; });
    var inval = comprasInvalidas(b, { sem: id });
    return b.xp.compras.filter(function (x) { return compraAtiva(x) && inval.some(function (i) { return i.id === x.id; }) && (posteriores[x.id] || x.proezaAntiga === c.proezaNova); });
  }
  /* Desfaz uma compra: só o que ela trouxe sai. Se outra compra ativa
     depende dela, recusa e diz qual desfazer antes. */
  function desfazerCompra(blocoOriginal, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    var c = lista(bloco.xp.compras).filter(function (x) { return x.id === id; })[0];
    if (!c) return { ok: false, motivo: "Compra não encontrada." };
    if (c.desfeita) return { ok: true, repetida: true, bloco: bloco };
    if (c.tipo === "phInstantaneo") return { ok: false, motivo: "O ponto instantâneo já foi usado: não há o que desfazer." };
    var dep = dependentes(bloco, id);
    if (dep.length) return { ok: false, motivo: "Outra compra depende desta. Desfaça antes: " + dep.map(function (d) { return descricaoDaCompra(bloco, d); }).join("; ") + ".", dependentes: dep.map(function (d) { return d.id; }) };
    bloco.proezas = bloco.proezas.filter(function (p) { return p.compra !== id; });
    c.desfeita = { em: texto(agora, 40), autor: texto(autor, 80) };
    reconstruirInativas(bloco);
    registrar(bloco, { id: "hd-" + id, em: agora, tipo: "xp", texto: "Desfez: " + descricaoDaCompra(blocoOriginal && blocoOriginal.proezas ? normalizar(blocoOriginal) : bloco, c) + ".", autor: autor });
    return { ok: true, bloco: bloco };
  }

  /* Na mescla de duas cópias (js/sync.js). As compras do servidor
     valem primeiro; as que só existem nesta aba (`local`) são refeitas
     depois delas, uma a uma: a que não vale mais (a proeza já foi
     trocada pela outra aba, o atributo já está em destaque, a proeza já
     existe, o requisito sumiu, o saldo não cobre) sai INTEIRA — com o
     que trouxe — e as que dependiam dela caem na mesma conta. Um
     "desfazer" desta aba que tiraria o requisito de uma compra do
     servidor é que volta atrás. As edições à mão ficam como estavam. */
  function validarMescla(mesclado, base, local, servidor) {
    var bloco = normalizar(mesclado);
    var avisos = [];
    var doServidor = {}, ordemServidor = [];
    lista(servidor && servidor.xp && servidor.xp.compras).forEach(function (c) { if (c && c.id) { doServidor[c.id] = c; ordemServidor.push(c.id); } });
    var soLocais = lista(local && local.xp && local.xp.compras).map(function (c) { return c.id; }).filter(function (id) { return !doServidor[id]; });
    var ehLocal = {}; soLocais.forEach(function (id) { ehLocal[id] = true; });
    var ordem = ordemServidor.concat(soLocais);
    function tirar(id, motivo) {
      bloco.proezas = bloco.proezas.filter(function (p) { return p.compra !== id; });
      bloco.xp.compras = bloco.xp.compras.filter(function (c) { return c.id !== id; });
      bloco.registro = bloco.registro.filter(function (h) { return h.id !== "h-" + id; });
      reconstruirInativas(bloco);
      avisos.push(motivo);
    }
    reconstruirInativas(bloco);
    /* O atributo que a pessoa viu ("Esperteza 3 → 4") é o que ela
       confirmou: se a outra aba já o subiu, a compra desta aba viraria
       "4 → 5" sem ninguém ter visto. Ela sai, e o aviso diz. */
    var daquiAntes = normalizar(local);
    function antesDaCompra(b, compras, id, atributo) {
      var fatia = [];
      for (var i = 0; i < compras.length; i++) { if (compras[i].id === id) break; fatia.push(compras[i]); }
      return atributosDaDefinicao(Object.assign({}, b, { xp: { lancamentos: [], compras: fatia } }))[atributo];
    }
    soLocais.forEach(function (id) {
      var c = bloco.xp.compras.filter(function (x) { return x.id === id; })[0];
      if (!c || !compraAtiva(c) || c.tipo !== "atributo") return;
      var naOrdem = ordem.map(function (k) { return bloco.xp.compras.filter(function (x) { return x.id === k; })[0]; }).filter(Boolean);
      var viu = antesDaCompra(daquiAntes, daquiAntes.xp.compras, id, c.atributo), agora = antesDaCompra(bloco, naOrdem, id, c.atributo);
      if (viu === agora) return;
      tirar(id, "A compra de " + M().rotuloAtributo(c.atributo) + " " + viu + " → " + (viu + 1) + " feita nesta aba não foi gravada: em outro aparelho, " + M().rotuloAtributo(c.atributo) + " já está em " + agora + ". O XP voltou ao saldo; confira a oferta nova na aba Experiência.");
    });
    for (var volta = 0; volta < 200; volta++) {
      var inval = comprasInvalidas(bloco, { ordem: ordem });
      var daqui = inval.filter(function (x) { return ehLocal[x.id]; })[0];
      if (daqui) { tirar(daqui.id, "Uma compra feita nesta aba não vale mais depois do que a outra aba gravou (" + (daqui.motivo || "conflito") + "): ela foi desfeita por inteiro."); continue; }
      if (inval.length) {
        /* Uma compra do servidor perdeu o requisito por um "desfazer"
           desta aba: o desfazer volta atrás. */
        var desfeitasAqui = bloco.xp.compras.filter(function (c) { return c.desfeita && doServidor[c.id] && !doServidor[c.id].desfeita; });
        if (!desfeitasAqui.length) break;
        desfeitasAqui.forEach(function (c) {
          delete c.desfeita;
          lista(servidor.proezas).forEach(function (p) { if (p.compra === c.id && !bloco.proezas.some(function (x) { return x.id === p.id; })) bloco.proezas.push(normalizarProeza(p, bloco.proezas.length)); });
        });
        reconstruirInativas(bloco);
        avisos.push("A outra aba usou uma compra que esta aba tinha desfeito: o desfazer foi cancelado.");
        continue;
      }
      if (saldoXP(bloco).saldo < 0) {
        var ultima = soLocais.slice().reverse().filter(function (id) { var c = bloco.xp.compras.filter(function (x) { return x.id === id; })[0]; return c && compraAtiva(c) && !dependentes(bloco, id).length; })[0];
        if (!ultima) break;
        var cu = bloco.xp.compras.filter(function (x) { return x.id === ultima; })[0];
        tirar(ultima, "Uma compra de " + cu.custo + " XP feita nesta aba não cabia mais no saldo (outra aba gastou antes) e foi desfeita.");
        continue;
      }
      break;
    }
    return { bloco: bloco, avisos: avisos };
  }
  /* Uma inclusão numa coleção que entra em conta: cabe? (motivo antes de
     gravar, nunca corte depois). */
  function tamanhoDaColecao(bloco, colecao) {
    if (colecao === "lancamentos" || colecao === "compras") return lista(bloco && bloco.xp && bloco.xp[colecao]).length;
    if (colecao === "encantamentos") return lista(bloco && bloco.magia && bloco.magia.encantamentos).length;
    if (colecao === "proezasHomebrew") return Object.keys(obj(bloco && bloco.proezasHomebrew)).length;
    return lista(bloco && bloco[colecao]).length;
  }
  function cabeMais(bloco, colecao, quantos) {
    var max = LIMITES[colecao];
    var atual = tamanhoDaColecao(bloco, colecao);
    if (!max || atual + Math.max(1, inteiro(quantos, 1)) <= max) return { ok: true, atual: atual, max: max || null };
    return { ok: false, atual: atual, max: max, motivo: "A ficha chegou ao limite de " + max + " " + NOMES_DE_COLECAO[colecao] + ": nada foi gravado." + (colecao === "lancamentos" ? " Junte os lançamentos antigos em um só (Experiência → Juntar lançamentos antigos): o saldo não muda." : " Remova o que não usa mais para abrir espaço.") };
  }
  /* Junta os `quantos` lançamentos mais antigos (não anulados) em um só,
     com a MESMA soma. Explícito (a pessoa pede) e registrado. */
  function consolidarLancamentos(blocoOriginal, quantos, id, autor, agora) {
    var bloco = normalizar(blocoOriginal);
    if (!idValido(id)) return { ok: false, motivo: "Sem identidade." };
    if (bloco.xp.lancamentos.some(function (l) { return l.id === id; })) return { ok: true, repetida: true, bloco: bloco };
    var validos = bloco.xp.lancamentos.filter(function (l) { return !l.anulado; });
    var n = Math.min(validos.length, Math.max(2, inteiro(quantos, 100)));
    if (n < 2) return { ok: false, motivo: "Não há lançamentos para juntar." };
    var juntar = validos.slice(0, n), ids = {};
    juntar.forEach(function (l) { ids[l.id] = true; });
    var soma = juntar.reduce(function (s, l) { return s + Math.max(0, inteiro(l.valor)); }, 0);
    var antes = saldoXP(bloco).saldo;
    var pos = bloco.xp.lancamentos.indexOf(juntar[0]);
    bloco.xp.lancamentos = bloco.xp.lancamentos.filter(function (l) { return !ids[l.id]; });
    bloco.xp.lancamentos.splice(Math.max(0, pos), 0, { id: id, valor: soma, motivo: n + " lançamentos anteriores (" + (juntar[0].em || "?").slice(0, 10) + " a " + (juntar[n - 1].em || "?").slice(0, 10) + ")", autor: texto(autor, 80), em: texto(agora, 40), consolidado: n });
    if (saldoXP(bloco).saldo !== antes) return { ok: false, motivo: "A soma não bateu: nada foi mudado." };
    registrar(bloco, { id: "hc-" + id, em: agora, tipo: "xp", texto: "Juntou " + n + " lançamentos antigos em um (" + soma + " XP); o saldo continua " + antes + ".", autor: autor });
    return { ok: true, bloco: bloco, juntados: n, soma: soma };
  }
  /* Um objeto ou encantamento tirado em outro aparelho e editado aqui
     volta (a mescla não joga trabalho fora) — e a pessoa fica sabendo. */
  function voltaramPelaEdicao(bloco, base, servidor) {
    function idsDe(l) { var o = {}; lista(l).forEach(function (z) { if (z && z.id) o[z.id] = true; }); return o; }
    function achar(agora, antes, la, oQue) {
      var A = idsDe(antes), S = idsDe(la);
      return lista(agora).filter(function (z) { return A[z.id] && !S[z.id]; }).map(function (z) {
        return "“" + z.nome + "” tinha sido tirado em outro aparelho, mas foi mudado aqui: " + oQue + " voltou à ficha com a sua mudança. Se não era para ficar, tire de novo.";
      });
    }
    if (!servidor || !base) return [];
    return achar(bloco.equipamento, base.equipamento, servidor.equipamento, "o objeto")
      .concat(achar(bloco.magia.encantamentos, obj(base.magia).encantamentos, obj(servidor.magia).encantamentos, "o encantamento"));
  }
  /* Para o esquema da ficha (js/sync.js): mexe na ficha mesclada. */
  function validarMesclaDaFicha(fichaMesclada, base, local, servidor) {
    if (!fichaMesclada || !fichaMesclada.hda) return null;
    var r = validarMescla(fichaMesclada.hda, base && base.hda, local && local.hda, servidor && servidor.hda);
    /* As operações já aplicadas valem dos dois lados (js/sync.js mantém
       as do servidor; aqui entram as desta aba). */
    lista(local && local.hda && local.hda.operacoes).forEach(function (op) { marcarOperacao(r.bloco, op); });
    fichaMesclada.hda = r.bloco;
    return { avisos: r.avisos.concat(voltaramPelaEdicao(r.bloco, obj(base).hda, obj(servidor).hda)), reconferir: [] };
  }

  /* ------------------------------------------------------------------
     Histórico e operações
     ------------------------------------------------------------------ */
  /* O registro mecânico (só leitura): guarda os últimos MAX_REGISTRO. */
  function registrar(bloco, h) {
    var n = normalizarRegistro(h);
    if (!n) return;
    if (!Array.isArray(bloco.registro)) bloco.registro = [];
    if (n.id && bloco.registro.some(function (x) { return x.id === n.id; })) return;
    bloco.registro.push(n);
    if (bloco.registro.length > MAX_REGISTRO) bloco.registro = bloco.registro.slice(-MAX_REGISTRO);
  }
  function jaAplicou(bloco, opId) { return lista(bloco && bloco.operacoes).indexOf(opId) >= 0; }
  function marcarOperacao(bloco, opId) {
    if (!opId || jaAplicou(bloco, opId)) return;
    bloco.operacoes.push(opId);
    if (bloco.operacoes.length > MAX_OPERACOES) bloco.operacoes = bloco.operacoes.slice(-MAX_OPERACOES);
  }

  /* Resumo para cartões, listas e a mesa. */
  function resumo(bloco) {
    var b = normalizar(bloco), d = derivados(b);
    return {
      tipo: b.tipo, conceito: b.conceito, tamanho: d.tamanho,
      destaque: d.destaque.map(function (a) { return { atributo: a, valor: d.atributos[a] }; }),
      saude: d.saude, ph: b.estado.ph, xp: d.xp.saldo,
      estados: b.estado.estados.map(function (e) { return { chave: e.chave, parametro: e.parametro, duracao: M().rotuloDaDuracao(e.duracao) }; }),
      proezas: proezasAtivas(b).map(function (p) { var x = defProeza(b, p.chave); return x ? x.nome : p.chave; }),
      mago: d.magia.mago, escola: b.magia.escola, criacaoConcluida: b.criacao.concluida, foraDeCombate: d.foraDeCombate,
    };
  }

  global.RAMAHdA = {
    VERSAO: VERSAO,
    fichaVazia: fichaVazia, estadoVazio: estadoVazio, normalizar: normalizar, normalizarEstado: normalizarEstado,
    normalizarItem: normalizarItem, normalizarProeza: normalizarProeza, normalizarEstadoAtivo: normalizarEstadoAtivo, normalizarEncantamento: normalizarEncantamento,
    defProeza: defProeza, proezasAtivas: proezasAtivas, temProeza: temProeza,
    atributosDaDefinicao: atributosDaDefinicao, atributosEfetivos: atributosEfetivos, emDestaque: emDestaque,
    formasAtivas: formasAtivas, tamanhoAtual: tamanhoAtual, capacidade: capacidade, capacidadeDeEstados: capacidadeDeEstados,
    saldoXP: saldoXP, espacos: espacos, efeitosAtivos: efeitosAtivos, efeitosDoItem: efeitosDoItem, proezaDoItem: proezaDoItem, lugarDoItem: lugarDoItem, porItem: porItem, protecoes: protecoes,
    atributosPossiveis: atributosPossiveis, prepararTeste: prepararTeste, derivados: derivados, acrescentarProeza: acrescentarProeza,
    validarCriacao: validarCriacao, objetosIniciais: objetosIniciais, concluirCriacao: concluirCriacao, impactoDeAtributo: impactoDeAtributo,
    ofertaDeCompra: ofertaDeCompra, comprar: comprar, desfazerCompra: desfazerCompra, dependentes: dependentes, validarMescla: validarMescla, validarMesclaDaFicha: validarMesclaDaFicha,
    comprasInvalidas: comprasInvalidas, descricaoDaCompra: descricaoDaCompra, reconstruirInativas: reconstruirInativas,
    LIMITES: LIMITES, LIMITES_TEXTO: LIMITES_TEXTO, cabeMais: cabeMais, consolidarLancamentos: consolidarLancamentos,
    APLICACAO_POR_TIPO: APLICACAO_POR_TIPO, aplicacaoDoEfeito: aplicacaoDoEfeito, auditoriaDeProezas: auditoriaDeProezas,
    aplicarRascunhoDeCriacao: aplicarRascunhoDeCriacao, CAMPOS_DA_CRIACAO: CAMPOS_DA_CRIACAO,
    normalizarEfeitoHomebrew: normalizarEfeitoHomebrew, normalizarProezaHomebrew: normalizarProezaHomebrew, normalizarEstadoHomebrew: normalizarEstadoHomebrew, registrarEstadoHomebrew: registrarEstadoHomebrew,
    blocoDoModelo: blocoDoModelo, saudeDoModelo: saudeDoModelo,
    normalizarAcaoHomebrew: normalizarAcaoHomebrew, normalizarDefeitoHomebrew: normalizarDefeitoHomebrew, itemHomebrew: itemHomebrew, normalizarCriaturaHomebrew: normalizarCriaturaHomebrew,
    registrar: registrar, jaAplicou: jaAplicou, marcarOperacao: marcarOperacao, resumo: resumo, resumoParaMesa: resumo, copiar: copiar,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/regras.js */

/* >>> js/hda/mesa.js */
/* =====================================================================
   R.A.M.A. — Hora de Aventura · a mesa (RAMAHdAMesa)
   ---------------------------------------------------------------------
   Uma única porta de mudança para o jogo: aplicar(estado, contexto, op,
   papel, rolar). Vale para a campanha (o servidor roda este arquivo,
   copiado em backend/HoraDeAventura.gs) e para a ficha avulsa (a mesa
   local guardada no próprio bloco da ficha).

   O estado da mesa guarda o COMPARTILHADO: tempo (aventura, sessão,
   cena, combate, rodada, a vez), iniciativa, áreas, participantes,
   resoluções em andamento, registro e a parte privada do mestre.
   Participantes "local" guardam o próprio bloco aqui; participantes
   "ficha" têm o estado NA FICHA (fonte única): a mesa lê o bloco
   atual (contexto.fichas) e devolve EFEITOS por ficha, que o servidor
   aplica pelo diário (cada ficha guarda o opId em hda.operacoes).

   Resolução de uma ação (p. 62–67): preparada → rolada (conversões e
   repetições) → travada → reações por alvo → resolvida (dificuldade ou
   reação, por alvo) → magníficos alocados → aplicada. Os dados rolados
   ficam gravados: recarregar nunca rola de novo.
   ===================================================================== */

(function (global) {
  "use strict";

  var VERSAO = 1;
  function M() { return global.RAMAHdAMotor; }
  function R() { return global.RAMAHdA; }
  function K() { return global.RAMAHdACatalogo || {}; }

  function texto(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 400); }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function inteiro(v, p) { var n = Math.trunc(Number(v)); return isFinite(n) ? n : (p || 0); }
  function limitar(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* MAX_RESOLUCOES conta só as ENCERRADAS (aplicadas, canceladas,
     abandonadas): uma resolução que ainda espera decisão nunca sai por
     causa do limite. As pendentes têm o próprio teto, conferido ANTES de
     abrir outra (MAX_PENDENTES). O mesmo vale para as competições. */
  var MAX_REGISTRO = 200, MAX_RESOLUCOES = 30, MAX_PENDENTES = 30, MAX_COMPETICOES = 20, MAX_PARTICIPANTES = 40, MAX_AREAS = 24;
  var FINAIS = ["aplicada", "cancelada", "abandonada"];
  function encerrada(r) { return FINAIS.indexOf(r && r.estado) >= 0; }
  function compactarResolucoes(lst) {
    var finais = lst.filter(encerrada);
    var sobra = Math.max(0, finais.length - MAX_RESOLUCOES), tirar = {};
    finais.slice(0, sobra).forEach(function (r) { tirar[r.id] = true; });
    return lst.filter(function (r) { return !tirar[r.id]; });
  }
  function compactarCompeticoes(lst) {
    var finais = lst.filter(function (c) { return c.estado === "encerrada" || c.estado === "cancelada"; });
    var sobra = Math.max(0, finais.length - MAX_COMPETICOES), tirar = {};
    finais.slice(0, sobra).forEach(function (c) { tirar[c.id] = true; });
    return lst.filter(function (c) { return !tirar[c.id]; });
  }

  /* ------------------------------------------------------------------
     Estado
     ------------------------------------------------------------------ */
  function estadoVazio() {
    return {
      v: VERSAO,
      tempo: { aventura: 1, sessao: 1, cena: 1, emCombate: false, rodada: 0, vez: null, turnoId: null, turnos: 0 },
      iniciativa: { ordem: [], empates: [] },
      areas: [],
      participantes: [],
      resolucoes: [],
      competicoes: [],
      registro: [],
      privado: { notas: "", participantes: {} },
      seq: 0,
      /* Como a mesa joga: áreas "abstrato" (o mestre diz a dificuldade) ou
         "controlado" (alcance e dificuldade saem das áreas); economia de
         ações ligada ou não (o mestre decide; desligada, nada é contado). */
      config: { areas: "abstrato", economia: false },
      turnoAtual: null,
    };
  }

  function normalizarParticipante(p, i) {
    p = obj(p);
    var id = texto(p.id, 60);
    if (!id) return null;
    var out = {
      id: id, tipo: p.tipo === "ficha" ? "ficha" : "local", fichaId: texto(p.fichaId, 80),
      nome: texto(p.nome, 120) || "Participante", jogador: !!p.jogador,
      classe: M().tipoValido(p.classe || (p.jogador ? "heroi" : "figurante")),
      area: texto(p.area, 40), ativo: p.ativo !== false, oculto: !!p.oculto,
      revelar: { saude: obj(p.revelar).saude !== false, estados: obj(p.revelar).estados !== false },
      dono: texto(p.dono, 120), desempate: p.desempate == null ? null : Number(p.desempate), desvinculado: !!p.desvinculado,
      ordem: inteiro(p.ordem, i),
    };
    if (out.tipo === "local") out.bloco = R().normalizar(Object.assign({}, obj(p.bloco), { tipo: out.classe }));
    return out;
  }
  function normalizarArea(a) {
    a = obj(a);
    var id = texto(a.id, 40);
    if (!id) return null;
    return { id: id, nome: texto(a.nome, 80) || "Área", notas: texto(a.notas, 400), altura: inteiro(a.altura),
      ligacoes: lista(a.ligacoes).map(function (l) { l = obj(l); return l.para ? { para: texto(l.para, 40), obstaculo: limitar(inteiro(l.obstaculo), 0, 9), texto: texto(l.texto, 120) } : null; }).filter(Boolean).slice(0, 12) };
  }
  function normalizar(bruto) {
    var b = obj(bruto), v = estadoVazio();
    var t = obj(b.tempo);
    v.tempo = { aventura: Math.max(1, inteiro(t.aventura, 1)), sessao: Math.max(1, inteiro(t.sessao, 1)), cena: Math.max(1, inteiro(t.cena, 1)),
      emCombate: !!t.emCombate, rodada: Math.max(0, inteiro(t.rodada)), vez: t.vez ? texto(t.vez, 60) : null, turnoId: t.turnoId ? texto(t.turnoId, 80) : null, turnos: Math.max(0, inteiro(t.turnos)) };
    v.iniciativa = { ordem: lista(obj(b.iniciativa).ordem).map(function (x) { return texto(x, 60); }), empates: lista(obj(b.iniciativa).empates).slice(0, 20) };
    v.areas = lista(b.areas).map(normalizarArea).filter(Boolean).slice(0, MAX_AREAS);
    var vistos = {};
    v.participantes = lista(b.participantes).map(normalizarParticipante).filter(function (p) { if (!p || vistos[p.id]) return false; vistos[p.id] = true; return true; }).slice(0, MAX_PARTICIPANTES);
    v.resolucoes = compactarResolucoes(lista(b.resolucoes).filter(function (r) { return r && r.id; }));
    v.competicoes = compactarCompeticoes(lista(b.competicoes).filter(function (c) { return c && c.id; }));
    v.registro = lista(b.registro).filter(function (r) { return r && r.texto; }).slice(-MAX_REGISTRO);
    var pv = obj(b.privado);
    v.privado = { notas: texto(pv.notas, 8000), participantes: obj(pv.participantes) };
    v.seq = Math.max(0, inteiro(b.seq));
    var cf = obj(b.config);
    v.config = { areas: cf.areas === "controlado" ? "controlado" : "abstrato", economia: !!cf.economia };
    var ta = obj(b.turnoAtual);
    v.turnoAtual = ta.turnoId ? { turnoId: texto(ta.turnoId, 120), pid: texto(ta.pid, 60), extras: limitar(inteiro(ta.extras), 0, 4),
      usados: lista(ta.usados).map(function (u) { u = obj(u); return ["acao", "movimento"].indexOf(u.tipo) >= 0 ? { tipo: u.tipo, ref: texto(u.ref, 80), quantos: limitar(inteiro(u.quantos, 1), 1, 6) } : null; }).filter(Boolean).slice(0, 12) } : null;
    if (b.mudou) v.mudou = { desde: inteiro(obj(b.mudou).desde), de: Object.assign({}, obj(b.mudou.de)) };
    return v;
  }

  /* ------------------------------------------------------------------
     O que mudou, e quando (só na mesa da campanha)
     ------------------------------------------------------------------
     `mudou.de` guarda, por assunto, a revisão e a operação da última
     decisão. Uma ação chega com a revisão que a pessoa via: se outra
     decisão veio depois sobre o mesmo assunto, ela não vale mais, mesmo
     que o valor tenha voltado ao de antes. O que não tem relação não
     atrapalha. De antes de `desde` não se sabe, e de MAX_VISTO revisões
     atrás o servidor já esqueceu o id (MAX_OPS_HDA): também não valem. */
  var MAX_VISTO = 200, MAX_MUDANCAS = 40;
  /* Preparar a mesa, anotar e dar XP não são da cena; o resto é. */
  var FORA_DA_CENA = ["adicionarParticipante", "editarParticipante", "removerParticipante", "definirDesempate", "salvarArea", "removerArea", "configurarMesa", "concederXP", "notaPrivada", "registrarNota"];
  /* O que a ação troca. A que só soma (dano, XP, um teste) não troca nada. */
  function assuntosDe(op) {
    var p = "p:" + texto(op.participante, 60) + ":";
    function campos(o, de) { return ["areas", "economia", "nome", "classe", "area", "ativo", "oculto", "revelar", "bloco"].filter(function (k) { return obj(o)[k] != null; }).map(function (k) { return de + k; }); }
    switch (op.tipo) {
      case "configurarMesa": return campos(op.config, "regra:");
      case "editarParticipante": return campos(op.dados, p);
      case "removerParticipante": return [p];
      case "definirDesempate": return [p + "desempate"];
      case "moverParticipante": return [p + "area"];
      case "mudarTamanho": return [p + "tamanho"];
      case "alternarForma": return [p + "forma"];
      case "notaPrivada": return ["nota:" + texto(op.participante, 60) + ":"];
      case "salvarArea": case "removerArea": return op.id ? ["area:" + texto(op.id, 40) + ":"] : [];
      case "ajustarCompeticao": return ["disputa:" + texto(op.competicao, 60) + ":" + p];
      case "passarVez": case "fimDoMeuTurno": case "definirVez": return ["vez"];
      case "iniciarCombate": case "encerrarCombate": return ["combate"];
      case "encerrarCena": case "encerrarHistoria": case "iniciarSessao": case "iniciarAventura": return ["cena"];
    }
    return [];
  }
  /* → null: ainda vale. Ou { por }: a operação que decidiu depois ("" se
     foram várias, ou se não dá para saber). */
  function superada(estado, op, visto, rev) {
    if (visto === rev) return null;
    if (!(visto < rev) || rev - visto >= MAX_VISTO) return { por: "" };
    var l = assuntosDe(obj(op)), m = obj(estado.mudou), de = obj(m.de);
    if (l[0] === "cena") l.push("combate");
    else if (FORA_DA_CENA.indexOf(obj(op).tipo) < 0) l.push("cena");
    if (!l.length) return null;
    if (m.desde === undefined || visto < m.desde) return { por: "" };
    var depois = Object.keys(de).filter(function (a) { return de[a][0] > visto && l.some(function (b) { return a.indexOf(b) === 0 || b.indexOf(a) === 0; }); });
    if (!depois.length) return null;
    var por = de[depois[0]][1];
    return { por: depois.every(function (a) { return de[a][1] === por; }) ? por : "" };
  }
  function anotarMudancas(antes, estado, op, efeitos, contexto) {
    if (contexto.rev === undefined) return;
    var m = estado.mudou = estado.mudou || { desde: contexto.rev, de: {} };
    var l = assuntosDe(op), t = estado.tempo, t0 = obj(antes.tempo), era = {};
    if (t.vez !== t0.vez || t.turnoId !== t0.turnoId) l.push("vez");
    if (t.emCombate !== t0.emCombate) l.push("combate");
    lista(antes.participantes).forEach(function (p) { era[p.id] = p.area; });
    estado.participantes.forEach(function (p) {
      if (era[p.id] === undefined) l.push("p:" + p.id + ":");
      else if (era[p.id] !== p.area) l.push("p:" + p.id + ":area");
      lista(obj(efeitos)[p.id]).forEach(function (x) { if (x.tipo === "forma" || x.tipo === "tamanho") l.push("p:" + p.id + ":" + x.tipo); });
    });
    l.forEach(function (a) { delete m.de[a]; m.de[a] = [contexto.rev + 1, texto(contexto.opId, 80)]; });
    Object.keys(m.de).slice(0, -MAX_MUDANCAS).forEach(function (a) { m.desde = Math.max(m.desde, m.de[a][0]); delete m.de[a]; });
  }

  /* ------------------------------------------------------------------
     Áreas e alcance (p. 70, 77 e 94)
     ------------------------------------------------------------------
     Dificuldade de atacar/lançar à distância = áreas entre os dois + 1
     por obstáculo no caminho. A arma só dá o bônus dentro do alcance
     (C/C: a mesma área; "1 área"; "2 áreas"). Com a mesa em "abstrato",
     nada disso é calculado: o mestre diz a dificuldade. */
  function controlaAreas(estado) { return estado.config && estado.config.areas === "controlado"; }
  function vizinhos(estado, id) {
    var out = [];
    estado.areas.forEach(function (a) {
      lista(a.ligacoes).forEach(function (l) {
        if (a.id === id) out.push({ para: l.para, obstaculo: inteiro(l.obstaculo) });
        else if (l.para === id) out.push({ para: a.id, obstaculo: inteiro(l.obstaculo) });
      });
    });
    return out;
  }
  /* Menor caminho em áreas (no empate, o de menos obstáculos). */
  function distanciaEntreAreas(estado, de, para) {
    if (!de || !para) return null;
    if (!estado.areas.some(function (a) { return a.id === de; }) || !estado.areas.some(function (a) { return a.id === para; })) return null;
    var melhor = {};
    melhor[de] = { areas: 0, obstaculos: 0, caminho: [de] };
    var fila = [de];
    while (fila.length) {
      var at = fila.shift(), cur = melhor[at];
      vizinhos(estado, at).forEach(function (v) {
        var cand = { areas: cur.areas + 1, obstaculos: cur.obstaculos + v.obstaculo, caminho: cur.caminho.concat([v.para]) };
        var m = melhor[v.para];
        if (!m || cand.areas < m.areas || (cand.areas === m.areas && cand.obstaculos < m.obstaculos)) { melhor[v.para] = cand; fila.push(v.para); }
      });
    }
    return melhor[para] || null;
  }
  /* Alcance em áreas de uma arma do livro (null: não é arma). */
  function alcanceDaArma(it) {
    var a = it && it.tipo === "arma" ? ((K().ARMA_POR_CHAVE || {})[it.chave] || {}).alcance : null;
    if (!a) return null;
    if (/C\/C/i.test(a)) return 0;
    var n = parseInt(a, 10);
    return isFinite(n) ? n : null;
  }

  /* ------------------------------------------------------------------
     Economia de ações (p. 72)
     ------------------------------------------------------------------
     No turno: uma ação e um movimento, ou dois movimentos — nunca duas
     ações. Cansado: uma coisa só; surpreso: nenhuma ação e um movimento.
     Rápido (1 PH) dá uma ação ou um movimento a mais. Reações não gastam
     nada. Uma ação de cena não cabe num turno de combate. Só conta com a
     economia ligada e em combate; o mestre sempre pode intervir. */
  function turnoCorrente(estado) {
    var t = estado.tempo;
    if (!t.emCombate || !t.turnoId || !t.vez) return null;
    if (!estado.turnoAtual || estado.turnoAtual.turnoId !== t.turnoId) estado.turnoAtual = { turnoId: t.turnoId, pid: t.vez, extras: 0, usados: [] };
    return estado.turnoAtual;
  }
  /* Áreas por movimento: Voar e Reatores movem duas (p. 38, 34, 56). */
  function areasPorMovimento(bloco) {
    var n = 1;
    R().proezasAtivas(bloco || {}).forEach(function (p) {
      var d = R().defProeza(bloco, p.chave);
      lista(d && d.efeitos).forEach(function (e) { if (e.tipo === "movimento" && inteiro(e.areas) > n) n = inteiro(e.areas); });
    });
    return n;
  }
  function voa(bloco) {
    return R().proezasAtivas(bloco || {}).some(function (p) {
      var d = R().defProeza(bloco, p.chave);
      return lista(d && d.efeitos).some(function (e) { return e.tipo === "movimento" && e.voa; });
    });
  }
  function orcamentoDoTurno(estado, contexto, pid) {
    var b = blocoDe(estado, contexto, participante(estado, pid));
    var ativos = lista(b && b.estado.estados).filter(function (e) { return M().estadoAtivo(e); }).map(function (e) { return e.chave; });
    var o = { espacos: 2, acoes: 1 };
    if (ativos.indexOf("cansado") >= 0) o.espacos = 1;
    if (ativos.indexOf("surpreso") >= 0) { o.espacos = 1; o.acoes = 0; }
    var tc = estado.turnoAtual && estado.turnoAtual.turnoId === estado.tempo.turnoId ? estado.turnoAtual : null;
    var ta = tc && tc.pid === pid ? tc : null;
    var extras = ta ? inteiro(ta.extras) : 0;
    o.espacos += extras; o.acoes += extras;
    var usados = ta ? ta.usados : [];
    o.usadas = usados.filter(function (u) { return u.tipo === "acao"; }).length;
    o.ocupados = usados.reduce(function (s, u) { return s + inteiro(u.quantos, 1); }, 0);
    o.livres = Math.max(0, o.espacos - o.ocupados);
    o.acoesLivres = Math.max(0, Math.min(o.acoes - o.usadas, o.livres));
    o.movimentosPorArea = ativos.indexOf("mancando") >= 0 || R().tamanhoAtual(b || {}) === "diminuto" ? 2 : 1;
    return o;
  }
  function economiaAtiva(estado) { return !!(estado.config && estado.config.economia && estado.tempo.emCombate && estado.tempo.turnoId); }
  /* Gasta do turno (ou recusa). quantos: espaços de movimento. */
  function gastarDoTurno(estado, contexto, pid, tipo, ref, quantos, papel, op) {
    if (!economiaAtiva(estado)) return { ok: true };
    if (op && op.foraDaEconomia && papel && papel.mestre) return { ok: true, pelo: "mestre" };
    if (estado.tempo.vez !== pid) return { ok: false, motivo: "Não é a vez de " + ((participante(estado, pid) || {}).nome || "?") + (tipo === "acao" ? ": ações acontecem no próprio turno (reações não)." : ": movimentos acontecem no próprio turno.") };
    var o = orcamentoDoTurno(estado, contexto, pid);
    var n = Math.max(1, inteiro(quantos, 1));
    if (tipo === "acao" && o.acoesLivres < 1) return { ok: false, motivo: o.acoes < 1 ? "Surpreso: nenhuma ação neste turno." : "O turno já tem uma ação (uma ação e um movimento, ou dois movimentos — p. 72)." };
    if (n > o.livres) return { ok: false, motivo: "Não cabe no turno: " + (o.livres ? "resta " + o.livres + " movimento" : "o turno já foi usado") + "." };
    turnoCorrente(estado).usados.push({ tipo: tipo, ref: texto(ref, 80), quantos: n });
    return { ok: true };
  }
  function devolverAoTurno(estado, ref) {
    if (!estado.turnoAtual || !ref) return;
    estado.turnoAtual.usados = estado.turnoAtual.usados.filter(function (u) { return u.ref !== ref; });
  }

  /* As fichas vinculadas à campanha entram na mesa sozinhas (o id do
     participante é o da ficha); a que saiu da campanha fica inativa e
     marcada, sem sumir do registro. personagens: [{ id, nome, ownerId,
     resumo }] */
  function sincronizarFichas(estado, personagens) {
    var e = estado, vistos = {};
    lista(personagens).forEach(function (pp) {
      if (!pp || !pp.id) return;
      vistos[pp.id] = true;
      var p = participante(e, pp.id);
      var classe = pp.resumo && pp.resumo.tipo ? M().tipoValido(pp.resumo.tipo) : "heroi";
      if (!p) {
        if (e.participantes.length >= MAX_PARTICIPANTES) return;
        e.participantes.push(normalizarParticipante({ id: pp.id, tipo: "ficha", fichaId: pp.id, nome: pp.nome, jogador: classe === "heroi", classe: classe, dono: pp.ownerId, ativo: true }, e.participantes.length));
        return;
      }
      p.nome = texto(pp.nome, 120) || p.nome; p.dono = texto(pp.ownerId, 120); p.classe = classe; p.jogador = classe === "heroi";
      if (p.desvinculado) { p.desvinculado = false; p.ativo = true; }
    });
    e.participantes.forEach(function (p) { if (p.tipo === "ficha" && !vistos[p.fichaId] && p.fichaId !== "eu") { p.ativo = false; p.desvinculado = true; } });
    presencaNasReacoes(e, {});
    return e;
  }

  /* ------------------------------------------------------------------
     Leitura de participantes
     ------------------------------------------------------------------ */
  function participante(estado, id) { return lista(estado.participantes).filter(function (p) { return p.id === id; })[0] || null; }
  /* O bloco de jogo de um participante: o local, ou o da ficha (do
     contexto, fresco). */
  function blocoDe(estado, contexto, p) {
    if (!p) return null;
    if (p.tipo === "local") return p.bloco;
    var f = obj(obj(contexto).fichas)[p.fichaId];
    return f ? R().normalizar(f) : null;
  }
  function podeControlar(papel, p) {
    if (!p) return false;
    if (papel.mestre) return true;
    return lista(papel.controla).indexOf(p.id) >= 0;
  }
  /* A chave do turno para o limite de um PH por finalidade (p. 79): no
     combate, o turno EM CURSO — vale para quem age e para quem reage
     nele; fora do combate, cada teste é o seu próprio momento (r). */
  function turnoDe(estado, pid, r) {
    var t = estado.tempo;
    if (t.emCombate && t.turnoId) return t.turnoId;
    if (r && r.id) return "teste:" + r.id;
    return "cena:a" + t.aventura + "s" + t.sessao + "c" + t.cena;
  }
  /* Um ponto de Herói para `uso`: do saldo ou comprado na hora com 2 XP
     (p. 93) — a compra e o gasto viram uma só operação. */
  function pagarPH(bloco, uso, turno, comXP) {
    if (!bloco) return { ok: false, motivo: "Participante sem ficha." };
    if (!M().TIPOS[M().tipoValido(bloco.tipo)].ph) return { ok: false, motivo: "Personagens do mestre não têm pontos de Herói (p. 212)." };
    var pode = M().podeGastarPH(comXP ? Math.max(1, bloco.estado.ph) : bloco.estado.ph, bloco.estado.estados, bloco.estado.usosPH, uso, turno);
    if (!pode.ok) return pode;
    if (comXP && R().saldoXP(bloco).saldo < M().CUSTOS_XP.phInstantaneo) return { ok: false, motivo: "XP insuficiente para um ponto na hora: " + R().saldoXP(bloco).saldo + " de " + M().CUSTOS_XP.phInstantaneo + "." };
    if (comXP && !R().cabeMais(bloco, "compras").ok) return { ok: false, motivo: R().cabeMais(bloco, "compras").motivo };
    var efs = comXP ? [{ tipo: "compraXP", pedido: { tipo: "phInstantaneo", dentroDeGasto: true } }] : [{ tipo: "ph", delta: -1, debito: true }];
    efs.push({ tipo: "usoPH", uso: uso, turno: turno });
    return { ok: true, efeitos: efs, comXP: !!comXP };
  }

  /* Uma rolagem para o histórico da campanha: as faces E o que elas
     valeram (limiar real, magníficos, automáticos, 1 que anulam), para
     o histórico não recontar "4 ou mais" por conta própria. */
  function rolouDe(ator, rolagem, nome, oculta) {
    var rol = obj(rolagem), dados = lista(rol.dados);
    var lim = limitar(inteiro(rol.limiar, 4), 2, 6);
    var c = M().contar(rol);
    var partes = [];
    if (!dados.length && !c.automaticos) partes.push("falha automática");
    else {
      partes.push(c.total + (c.total === 1 ? " sucesso" : " sucessos"));
      if (c.magnificos) partes.push(c.magnificos + (c.magnificos === 1 ? " magnífico" : " magníficos"));
      if (c.automaticos) partes.push(c.automaticos + " automático" + (c.automaticos === 1 ? "" : "s"));
      if (c.anuladosPorUns) partes.push(c.anuladosPorUns + " anulado" + (c.anuladosPorUns === 1 ? "" : "s") + " por 1 (para baixo)");
      partes.push("sucesso com " + (lim >= 6 ? "6" : lim + "+"));
    }
    return { ator: ator, faces: dados.map(function (d) { return d.face; }), nome: texto(nome, 160), oculta: !!oculta, limiar: lim, total: c.total, magnificos: c.magnificos, totalTexto: partes.join(", ") };
  }

  function novoId(estado, prefixo, base) {
    estado.seq = inteiro(estado.seq) + 1;
    return (prefixo || "x") + "-" + (base ? texto(base, 40) + "-" : "") + estado.seq;
  }
  function registrar(estado, textoLinha, extra) {
    estado.registro.push(Object.assign({ id: novoId(estado, "r"), texto: texto(textoLinha, 400), publico: true }, extra));
    if (estado.registro.length > MAX_REGISTRO) estado.registro = estado.registro.slice(-MAX_REGISTRO);
  }

  /* ------------------------------------------------------------------
     Efeitos num bloco (ficha ou participante local)
     ------------------------------------------------------------------
     Pura; a mesma função roda no servidor sobre a ficha fresca. Devolve
     o bloco novo e o que foi EFETIVAMENTE aplicado (cura limitada, dano
     reduzido, estado ignorado...). */
  function aplicarEfeitos(blocoOriginal, efeitos, ctx) {
    ctx = ctx || {};
    var bloco = R().normalizar(blocoOriginal);
    if (ctx.opId && R().jaAplicou(bloco, ctx.opId)) return { bloco: bloco, repetida: true, resumo: [] };
    /* Tudo ou nada: um ponto de Herói pago (do saldo ou comprado com
       XP) é a condição do que vem junto. Se a ficha de agora não paga,
       nada da lista é aplicado e o chamador recusa a operação. */
    var falta = conferirPagamentos(bloco, efeitos, ctx);
    if (falta) return { bloco: R().normalizar(blocoOriginal), abortado: true, motivo: falta, resumo: [] };
    var resumo = [];
    lista(efeitos).forEach(function (ef, i) {
      var e = bloco.estado;
      var cap = R().capacidade(bloco).total;
      switch (ef.tipo) {
        case "dano": {
          var d = M().aplicarDano(e.dano, cap, ef.niveis);
          e.dano = Math.max(e.dano, d.depois);
          if (ef.especial) e.danoEspecial = Math.min(e.dano, e.danoEspecial + d.absorvido);
          resumo.push({ tipo: "dano", niveis: inteiro(ef.niveis), absorvido: d.absorvido, derrotado: d.derrotado, de: Math.max(0, cap - d.antes), para: Math.max(0, cap - e.dano), total: cap, composicao: ef.composicao || null });
          if (d.derrotado) {
            e.derrotado = true;
            var fora = ef.foraDeCombate || "inconsciente";
            var r1 = M().receberEstado(e.estados, { id: (ctx.opId || "op") + "-f" + i, chave: fora, duracao: { tipo: "cena" }, origem: "Fora de combate" }, { capacidade: 99 });
            e.estados = r1.lista;
            resumo.push({ tipo: "derrota", estado: fora });
          }
          break;
        }
        case "cura": {
          var c = M().curar(e.dano, ef.niveis);
          e.dano = c.depois; e.danoEspecial = Math.min(e.danoEspecial, e.dano);
          resumo.push({ tipo: "cura", pedido: c.pedido, recuperado: c.recuperado, de: Math.max(0, cap - c.antes), para: Math.max(0, cap - c.depois), total: cap, foraDeCombate: e.derrotado });
          break;
        }
        case "custo": {                     /* custo de magia: sem armadura */
          var antesDoCusto = e.dano;
          var pg = M().pagarEncantamento(e.dano, cap, ef.niveis, ef.escolha);
          if (!pg.ok) { resumo.push({ tipo: "custo", pendente: true }); break; }
          e.dano = pg.dano;
          if (pg.inconsciente) {
            e.derrotado = true;
            e.estados = M().receberEstado(e.estados, { id: (ctx.opId || "op") + "-c" + i, chave: "inconsciente", duracao: { tipo: "cena" }, origem: "Esgotou-se conjurando" }, { capacidade: 99 }).lista;
          }
          resumo.push({ tipo: "custo", pago: pg.pago, inconsciente: pg.inconsciente, falhou: pg.falhou, de: Math.max(0, cap - antesDoCusto), para: Math.max(0, cap - e.dano), total: cap });
          break;
        }
        case "estado": {
          var novo = Object.assign({ id: (ctx.opId || "op") + "-e" + i }, ef.estado);
          var trocado = ignoradoPorProeza(bloco, novo.chave);
          if (trocado) { resumo.push({ tipo: "estado", chave: novo.chave, resultado: "ignorado", por: trocado, porProeza: true }); break; }
          var r = M().receberEstado(e.estados, novo, { capacidade: R().capacidadeDeEstados(bloco), descartar: ef.descartar });
          e.estados = r.lista;
          if (r.foraDeCombate) e.derrotado = true;
          resumo.push({ tipo: "estado", chave: novo.chave, resultado: r.resultado, cancelados: r.cancelados.map(function (x) { return x.chave; }), descartados: r.descartados.map(function (x) { return x.chave; }), foraDeCombate: r.foraDeCombate, empate: r.descarteEmpatado,
            por: r.ignoradoPor ? r.ignoradoPor.chave : "", parametro: r.estado.parametro, intensidade: (r.renovado || r.estado).intensidade || 0, duracao: copiar((r.renovado || r.estado).duracao), cenaSeguinte: (r.renovado || r.estado).turnoAplicado === M().CENA_SEGUINTE });
          break;
        }
        case "removerEstado": {
          var antes = e.estados.slice();
          e.estados = e.estados.filter(function (x) {
            if (ef.id) return x.id !== ef.id;
            if (lista(ef.chaves).indexOf(x.chave) < 0) return true;
            if (ef.magico && !x.magico) return true;
            if (ef.ate && M().pesoDaDuracao(x.duracao) > M().pesoDaDuracao({ tipo: ef.ate === "turnos" ? "turnos" : ef.ate, restante: 3 })) return true;
            return false;
          });
          resumo.push({ tipo: "removerEstado", removidos: antes.length - e.estados.length, chaves: antes.filter(function (x) { return e.estados.indexOf(x) < 0; }).map(function (x) { return x.chave; }), procurados: lista(ef.chaves), ficaram: e.estados.map(function (x) { return x.chave; }).filter(function (k) { return lista(ef.chaves).indexOf(k) >= 0; }), magico: !!ef.magico, ate: ef.ate || "" });
          break;
        }
        case "suspenderEstado": {
          var s = M().suspenderEstado(e.estados, ef.id, ef.turno);
          e.estados = s.lista;
          resumo.push({ tipo: "suspenderEstado", ok: s.ok });
          break;
        }
        case "ph": {
          var antesPH = e.ph;
          e.ph = Math.max(0, e.ph + inteiro(ef.delta));
          resumo.push({ tipo: "ph", de: antesPH, para: e.ph });
          break;
        }
        case "phDefinir": e.ph = Math.max(0, inteiro(ef.valor)); resumo.push({ tipo: "ph", para: e.ph }); break;
        case "usoPH": e.usosPH = M().registrarUsoPH(e.usosPH, ef.uso, ef.turno); break;
        case "fimDoTurno": {
          var f = M().fimDoTurno(e.estados, ef.turnoId);
          e.estados = f.lista;
          /* A esquiva vale até o próximo turno da personagem: fica a feita
             neste turno; a de um turno anterior sai. */
          e.marcadores = e.marcadores.filter(function (m) { return !!m.ateTurno && m.ateTurno === ef.turnoId; });
          var queimou = 0;
          f.eventos.forEach(function (ev) { if (ev.tipo === "queimar") queimou += ev.dano; });
          if (queimou) {
            var qd = M().aplicarDano(e.dano, cap, queimou);
            e.dano = Math.max(e.dano, qd.depois);
            if (qd.derrotado && !e.derrotado) { e.derrotado = true; e.estados = M().receberEstado(e.estados, { id: (ctx.opId || "op") + "-q", chave: "inconsciente", duracao: { tipo: "cena" }, origem: "Queimou" }, { capacidade: 99 }).lista; }
          }
          var regen = R().temProeza(bloco, "regeneracao") && e.dano > e.danoEspecial;
          if (regen) e.dano = Math.max(e.danoEspecial, e.dano - 1);
          resumo.push({ tipo: "fimDoTurno", expirados: f.expirados.map(function (x) { return x.chave; }), queimou: queimou, regenerou: regen });
          break;
        }
        case "fimDaCena": {
          var fc = M().fimDaCena(e.estados);
          e.estados = fc.lista;
          var eraDerrotado = e.derrotado;
          e.dano = 0; e.danoEspecial = 0; e.derrotado = false; e.marcadores = []; e.usosPH = [];
          bloco.equipamento = bloco.equipamento.filter(function (it) { return !(it.expira && it.expira.tipo === "cena"); });
          /* "cenas": a proeza estudada conta as cenas que ainda tem (a que
             acaba agora e as seguintes); as outras, até o fim desta. */
          bloco.proezas = bloco.proezas.filter(function (p) {
            if (p.origem !== "temporaria" || !p.expira) return true;
            if (p.expira.tipo === "cenas") { p.expira.usos = Math.max(0, inteiro(p.expira.usos) - 1); return p.expira.usos > 0; }
            return p.expira.tipo !== "cena";
          });
          if (eraDerrotado && ef.sequela) {
            e.estados = M().receberEstado(e.estados, { id: (ctx.opId || "op") + "-s", chave: ef.sequela, duracao: { tipo: "indefinido" }, origem: "Sequela" }, { capacidade: R().capacidadeDeEstados(bloco) }).lista;
          }
          e.tempo.cena += 1; e.tempo.rodada = 0;
          resumo.push({ tipo: "fimDaCena", expirados: fc.expirados.map(function (x) { return x.chave; }), sequela: eraDerrotado ? (ef.sequela || "") : "" });
          break;
        }
        case "fimDaHistoria": {
          var fh = M().fimDaHistoria(e.estados);
          e.estados = fh.lista;
          /* O que durava a história (benefício de magia, objeto criado)
             acaba junto. */
          var proezasAntes = bloco.proezas.length, itensAntes = bloco.equipamento.length;
          bloco.proezas = bloco.proezas.filter(function (p) { return !(p.origem === "temporaria" && p.expira && ["historia", "cena", "cenas"].indexOf(p.expira.tipo) >= 0); });
          bloco.equipamento = bloco.equipamento.filter(function (it) { return !(it.expira && (it.expira.tipo === "historia" || it.expira.tipo === "cena")); });
          resumo.push({ tipo: "fimDaHistoria", expirados: fh.expirados.map(function (x) { return x.chave; }), proezas: proezasAntes - bloco.proezas.length, itens: itensAntes - bloco.equipamento.length });
          break;
        }
        case "novaAventura": {
          if (M().TIPOS[bloco.tipo].ph) e.ph = 5;
          e.tempo.aventura += 1; e.tempo.sessao = 1; e.tempo.cena = 1;
          resumo.push({ tipo: "novaAventura", ph: e.ph });
          break;
        }
        case "novaSessao": e.tempo.sessao += 1; e.tempo.cena = 1; resumo.push({ tipo: "novaSessao" }); break;
        case "xp": {
          var l = Object.assign({ id: (ctx.opId || "op") + "-x" + i }, ef.lancamento);
          if (!bloco.xp.lancamentos.some(function (x) { return x.id === l.id; })) {
            /* No limite, junta os mais antigos (mesma soma) antes de
               gravar — o XP da mesa nunca se perde nem é recusado. */
            if (!R().cabeMais(bloco, "lancamentos", 1).ok) {
              var cj = R().consolidarLancamentos(bloco, 200, (ctx.opId || "op") + "-j" + i, ctx.autor || "", ctx.agora || "");
              if (cj.ok && cj.bloco) bloco = cj.bloco;
            }
            bloco.xp.lancamentos.push(l);
          }
          resumo.push({ tipo: "xp", valor: inteiro(l.valor) });
          break;
        }
        case "compraXP": {                  /* o ponto de 2 XP gasto na hora (p. 93) */
          var cx = R().comprar(bloco, ef.pedido, (ctx.opId || "op") + "-c" + i, ctx.autor || "", ctx.agora || "");
          if (cx.ok && !cx.repetida) { bloco = cx.bloco; resumo.push({ tipo: "compraXP", custo: cx.compra.custo }); }
          else if (!cx.ok) resumo.push({ tipo: "compraXP", falhou: cx.motivo });
          break;
        }
        case "marcador":
          e.marcadores = e.marcadores.filter(function (m) { return m.chave !== ef.marcador.chave; }).concat([ef.marcador]);
          resumo.push({ tipo: "marcador", chave: ef.marcador.chave, dificuldade: inteiro(ef.marcador.dificuldade) });
          break;
        case "forma": {
          if (ef.ativar) { if (!e.formas.some(function (x) { return x.proeza === ef.proeza; })) e.formas.push({ proeza: ef.proeza, desde: texto(ctx.agora, 40) }); }
          else e.formas = e.formas.filter(function (x) { return x.proeza !== ef.proeza; });
          var capDepois = R().capacidade(bloco).total;
          if (e.dano > capDepois && !e.derrotado) { e.derrotado = true; resumo.push({ tipo: "derrota", estado: "encolheu" }); }
          resumo.push({ tipo: "forma", proeza: ef.proeza, ativa: !!ef.ativar });
          break;
        }
        case "tamanho": {
          e.tamanhoAtual = ef.valor === bloco.tamanho ? "" : M().tamanhoValido(ef.valor);
          var cap2 = R().capacidade(bloco).total;
          if (e.dano > cap2 && !e.derrotado) { e.derrotado = true; resumo.push({ tipo: "derrota", estado: "encolheu" }); }
          resumo.push({ tipo: "tamanho", valor: R().tamanhoAtual(bloco) });
          break;
        }
        case "item": {
          var it = R().normalizarItem(Object.assign({ id: (ctx.opId || "op") + "-i" + i }, ef.item), bloco.equipamento.length);
          if (it && !bloco.equipamento.some(function (x) { return x.id === it.id; })) {
            if (!R().cabeMais(bloco, "equipamento", 1).ok) { resumo.push({ tipo: "item", nome: it.nome, recusado: R().cabeMais(bloco, "equipamento", 1).motivo }); break; }
            bloco.equipamento.push(it);
          }
          resumo.push({ tipo: "item", nome: it && it.nome, bonus: it ? it.bonus : 0, automaticos: it ? it.automaticos : 0, proeza: it && it.proeza || "", pocao: !!(it && it.pocao), expira: it && it.expira ? it.expira.tipo : "" });
          break;
        }
        case "consumir": {
          var usada = "";
          bloco.equipamento.forEach(function (x) { if (x.id === ef.item && x.pocao) { x.pocao.consumida = true; x.disponivel = false; usada = x.nome; } });
          resumo.push({ tipo: "consumir", item: ef.item, nome: usada });
          break;
        }
        case "proezaTemporaria": {
          var pz = R().normalizarProeza({ id: (ctx.opId || "op") + "-p" + i, chave: ef.chave, especificacao: ef.especificacao, origem: "temporaria", expira: ef.expira }, bloco.proezas.length);
          if (pz && !bloco.proezas.some(function (x) { return x.id === pz.id; })) {
            if (!R().cabeMais(bloco, "proezas", 1).ok) { resumo.push({ tipo: "proezaTemporaria", chave: ef.chave, recusado: R().cabeMais(bloco, "proezas", 1).motivo }); break; }
            bloco.proezas.push(pz);
          }
          resumo.push({ tipo: "proezaTemporaria", chave: ef.chave, expira: copiar(obj(ef.expira)) });
          break;
        }
        case "historico": break;
      }
    });
    if (ctx.historico) R().registrar(bloco, { id: "h-" + (ctx.opId || ""), em: ctx.agora, tipo: ctx.tipoHistorico || "mesa", texto: ctx.historico, autor: ctx.autor });
    if (ctx.opId) R().marcarOperacao(bloco, ctx.opId);
    return { bloco: bloco, resumo: resumo };
  }

  /* Confere, sem mudar nada, se a ficha de agora paga os pontos de
     Herói da lista (o débito do saldo e a compra de 2 XP). */
  function conferirPagamentos(bloco, efeitos, ctx) {
    var ph = inteiro(bloco.estado.ph), copia = null;
    var efs = lista(efeitos);
    for (var i = 0; i < efs.length; i++) {
      var ef = efs[i];
      if (ef.tipo === "ph") {
        if (ef.debito && ph + inteiro(ef.delta) < 0) return "Sem ponto de Herói para pagar: nada foi aplicado.";
        ph = Math.max(0, ph + inteiro(ef.delta));
      }
      if (ef.tipo === "compraXP") {
        copia = copia || R().normalizar(bloco);
        var cx = R().comprar(copia, ef.pedido, ((ctx && ctx.opId) || "op") + "-c" + i, "", "");
        if (!cx.ok) return "A compra com XP não fecha (" + cx.motivo + "): nada foi aplicado.";
        if (!cx.repetida) copia = cx.bloco;
      }
    }
    return "";
  }

  /* Insensível/Incansável: o estado não pega. Irascível troca por
     furioso só quando a pessoa pede (efeito com troca). */
  function ignoradoPorProeza(bloco, chave) {
    var achou = "";
    R().proezasAtivas(bloco).forEach(function (p) {
      var d = R().defProeza(bloco, p.chave);
      lista(d && d.efeitos).forEach(function (e) { if (e.tipo === "ignoraEstado" && lista(e.estados).indexOf(chave) >= 0) achou = d.nome; });
    });
    return achou;
  }

  /* Efeitos de uma operação: os dos participantes locais entram aqui
     mesmo (no bloco guardado na mesa); os das fichas voltam agrupados
     por fichaId para quem grava as fichas (o servidor, pelo diário; a
     ficha avulsa, no próprio bloco). */
  function distribuirEfeitos(estado, efeitos, ctx) {
    var porFicha = {}, resumo = {};
    Object.keys(obj(efeitos)).forEach(function (pid) {
      var p = participante(estado, pid), lst = lista(efeitos[pid]);
      if (!p || !lst.length) return;
      if (p.tipo === "local") {
        var r = aplicarEfeitos(p.bloco, lst, Object.assign({}, ctx, { historico: "" }));
        p.bloco = r.bloco;
        resumo[pid] = r.resumo;
      } else if (p.fichaId) {
        porFicha[p.fichaId] = (porFicha[p.fichaId] || []).concat(lst);
      }
    });
    return { porFicha: porFicha, resumo: resumo };
  }

  /* ------------------------------------------------------------------
     Resoluções
     ------------------------------------------------------------------ */
  function resolucao(estado, id) { return lista(estado.resolucoes).filter(function (r) { return r.id === id; })[0] || null; }
  function pendentes(estado) { return lista(estado.resolucoes).filter(function (r) { return ["aplicada", "cancelada", "abandonada"].indexOf(r.estado) < 0; }); }

  function acaoDe(chave) { return chave === "conjurar" ? K().CONJURAR : (K().ACAO_POR_CHAVE || {})[chave] || null; }
  /* A ação de uma resolução: do livro, ou a cópia da ação Homebrew
     guardada na própria resolução. */
  function acaoDaResolucao(r) { return acaoDe(r && r.acao) || (r && r.acaoHomebrew) || null; }

  /* ------------------------------------------------------------------
     Quem recebe cada efeito
     ------------------------------------------------------------------
     Um só lugar decide, para a tela, a prévia e o servidor. O catálogo
     declara o destino (acoes.js); sem declaração, o efeito é DIRIGIDO:
     vale para os alvos do teste. Teste sem alvo registrado (o alvo está
     só na mesa física, é um objeto, ou ninguém escolheu) não transforma
     o autor em alvo: o efeito dirigido vira uma linha "resolver na mesa".
       "si"    o autor (declarado no livro);
       "alvo"  os alvos do teste, cada um com o próprio resultado;
       "outro" gente que a pessoa escolhe ao destinar o magnífico;
       "teste" a conta do teste inteiro (o custo da magia);
       "mesa"  narrado: nada entra em ficha nenhuma. */
  function destinoDoEfeito(ef, base) {
    ef = obj(ef);
    if (ef.custoMagia) return "teste";
    if (ef.alvo === "si" || ef.item || ef.marcador || ef.ignorarDano || ef.cenas || ef.usos) return "si";
    if (ef.alvo === "outro") return "outro";
    if (ef.narrativo || ef.obstaculo || !Object.keys(ef).length) return "mesa";
    /* O que só ajusta o estado do sucesso vai para onde esse estado vai. */
    if (!ef.alvo && !ef.estado && (ef.turnos || ef.intensidade || ef.duracao)) return obj(base).alvo === "si" ? "si" : "alvo";
    return "alvo";
  }
  /* O efeito do sucesso de uma resolução. blocoAutor: para as proezas que
     acrescentam algo a ele (Hipnose). */
  function efeitoBaseDe(r, blocoAutor) {
    if (r.acao === "conjurar") { var em = efeitoDaMagia(r.magia && r.magia.efeitoMagia); return Object.keys(em).length ? em : { narrativo: true }; }
    if (r.preparaPocao) return { alvo: "si", narrativo: true };
    var acao = acaoDaResolucao(r), base = (acao && acao.efeito) || { narrativo: true };
    if (blocoAutor) R().proezasAtivas(blocoAutor).forEach(function (p) {
      var d = R().defProeza(blocoAutor, p.chave), ns = d && d.noSucesso;
      if (ns && ns.acao === r.acao && r.atributo === d.atributo) base = Object.assign({}, base, { narrativo: false, alvo: "alvo", estado: ns.estado });
    });
    return base;
  }
  /* A ação tem algo a fazer em outra pessoa? (a tela pede o destinatário
     antes de rolar; quem reage também é destinatário) */
  function dirigida(r, blocoAutor) {
    var acao = acaoDaResolucao(r), base = efeitoBaseDe(r, blocoAutor);
    if (r.preparaPocao) return false;
    if (acao && acao.reacao) return true;
    if (r.acao === "conjurar" || r.acao === "improvisada") return true;
    if (base.alvo && base.alvo !== "si") return true;
    return lista(acao && acao.magnificos).some(function (o) { return destinoDoEfeito(o.efeito, base) === "alvo"; });
  }
  /* O autor pode ser o próprio destinatário? Só onde o livro diz isso
     (curar, cozinhar, cantar, conjurar; animar, com Egocêntrico). Nas
     outras, quem decide é o mestre. */
  function podeEmSi(r, blocoAutor) {
    var acao = acaoDaResolucao(r);
    if (r.acao === "conjurar") return { ok: true };
    var regra = acao && acao.emMim;
    if (regra === true || r.acao === "improvisada" || r.acaoHomebrew) return { ok: true };
    var nome = acao ? acao.nome : r.nome;
    if (typeof regra === "string") {
      if (R().temProeza(blocoAutor, regra)) return { ok: true };
      return { ok: false, motivo: nome + " em si mesmo pede a proeza " + ((R().defProeza(blocoAutor, regra) || {}).nome || regra) + " (ou o mestre)." };
    }
    return { ok: false, motivo: "O livro não prevê " + nome.toLowerCase() + " em si mesmo: escolha outro alvo ou deixe para resolver na mesa." };
  }

  /* O resultado do ponto de vista do AUTOR: sem alvos, o próprio; num
     efeito que é dele (esconder-se, soltar-se...) com gente reagindo, só
     dá certo se vencer todo mundo que reage; cair compara com a queda, não
     com quem está embaixo; numa ação dirigida, basta um alvo vencido. */
  function resultadoDoTeste(r) {
    if (!r.alvos.length) return r.resultadoGeral || null;
    var base = efeitoBaseDe(r);
    if (base.danoDaQueda) return r.contagem ? M().resolver(r.contagem, r.dificuldadeTotal, null) : null;
    var res = r.alvos.map(function (a) { return a.resultado; });
    if (res.some(function (x) { return !x; })) return null;
    var bons = res.filter(function (x) { return x.sucesso; });
    var conta = function (lst, campo, f) { return lst.length ? f.apply(null, lst.map(function (x) { return inteiro(x[campo]); })) : 0; };
    if (base.alvo === "si") {
      var venceu = bons.length === res.length;
      return { sucesso: venceu, normais: venceu ? conta(bons, "normais", Math.min) : 0, magnificos: venceu ? conta(bons, "magnificos", Math.min) : 0, bloqueado: res.some(function (x) { return x.bloqueado; }) };
    }
    return { sucesso: bons.length > 0, normais: conta(bons, "normais", Math.max), magnificos: conta(bons, "magnificos", Math.max), bloqueado: !bons.length && res.some(function (x) { return x.bloqueado; }) };
  }

  /* Reserva do autor para a resolução, recalculada a partir do bloco. */
  function reservaDoAutor(bloco, r) {
    var p = { acao: r.acao, papel: "acao", atributo: r.atributo, ativos: r.ativos, circunstancia: r.circunstancia, dadosDePH: r.dadosDePH, outro: r.outro, acaoHomebrew: r.acaoHomebrew, tipoDaAcao: r.tipoDaAcao };
    if (r.dadosForcados) {
      /* Contra-ataque: tantos dados quanto os magníficos da defesa. */
      var rf = R().prepararTeste(bloco, p);
      rf.dados = Math.max(1, inteiro(r.dadosForcados)) + inteiro(r.dadosDePH);
      rf.partes = [{ origem: "proeza", texto: "Contra-ataque (magníficos da defesa)", valor: inteiro(r.dadosForcados) }];
      return rf;
    }
    if (r.pocao) {
      var b2 = R().copiar(bloco);
      b2.atributos = Object.assign({}, b2.atributos, { teimosia: r.pocao.teimosia });
      b2.xp = { lancamentos: [], compras: [] };
      return R().prepararTeste(b2, p);
    }
    return R().prepararTeste(bloco, p);
  }

  /* Por que o autor não pode iniciar. `estrutural`: não há como
     resolver (sem ficha, sem Mago, poção que não existe); o resto é da
     situação (fora de combate, sem foco, bloqueado por estado) e só o
     MESTRE pode forçar, de propósito. */
  function motivoDaAcao(bloco, p, acao, opcoes) {
    if (!bloco) return { motivo: "Participante sem ficha.", estrutural: true };
    var d = R().derivados(bloco);
    if (opcoes.acao === "conjurar" && !opcoes.pocao && !d.magia.mago) return { motivo: "Conjurar exige a proeza Mago (ativa).", estrutural: true };
    if (opcoes.preparaPocao && !d.magia.mago) return { motivo: "Só um mago prepara poções da escola dele.", estrutural: true };
    if (d.foraDeCombate) return { motivo: "Fora de combate." };
    if (opcoes.acao === "conjurar" && !opcoes.pocao && !d.magia.focoDisponivel) return { motivo: "Sem o foco, o mago não conjura." };
    var reserva = reservaDoAutor(bloco, opcoes);
    if (reserva.bloqueio) return { motivo: "Bloqueado por " + reserva.bloqueio + "." };
    return null;
  }

  /* ------------------------------------------------------------------
     Encantamento improvisado (p. 86–89) em consequência jogável
     ------------------------------------------------------------------
     A pessoa diz o que o encantamento faz; o motor confere pelo nível e
     guarda a versão conferida na resolução (o navegador não manda efeito
     na hora de aplicar):
       nível 0  só narrativo (truque, sem regra de jogo);
       nível 1  uma ação do livro (o efeito e os magníficos dela), ou o
                dano / a cura / o estado de uma ação, ou uma proeza normal
                por uma cena;
       nível 2  isso com UM modificador, ou uma proeza poderosa por cena;
       nível 3  DOIS modificadores (o mesmo duas vezes: triplo).
     Modificadores com conta: efeito maior (dobro/triplo do dano e da
     cura, magníficos inclusive), duração maior (um passo na escada),
     mais alvos (2; 3 com dois) e área (todos os alvos escolhidos). Mais
     alcance e instantâneo dizem até onde e quando: ficam no texto. */
  var TIPOS_DE_EFEITO_MAGIA = ["acao", "dano", "cura", "estado", "beneficio", "narrativo"];
  function duracaoComPassos(base, passos) {
    var esc = M().ESCADA_DE_DURACAO, i = 0;
    esc.forEach(function (d, k) { if (d.tipo === base.tipo && (d.restante == null || d.restante === base.restante)) i = k; });
    var d = esc[Math.min(esc.length - 1, i + Math.max(0, inteiro(passos)))];
    return d.tipo === "turnos" ? { tipo: "turnos", restante: d.restante } : { tipo: d.tipo };
  }
  function normalizarEfeitoMagia(bruto, nivel, escola) {
    var e = obj(bruto), n = inteiro(nivel);
    var tipo = TIPOS_DE_EFEITO_MAGIA.indexOf(e.tipo) >= 0 ? e.tipo : "";
    if (!tipo) return { ok: false, motivo: "Escolha o que o encantamento faz." };
    if (n === 0 && tipo !== "narrativo") return { ok: false, motivo: "Nível 0 é um truque sem regra de jogo (p. 88)." };
    var validos = (K().MODIFICADORES_DE_ENCANTAMENTO || []).map(function (x) { return x.chave; });
    var mods = lista(e.modificadores).map(function (m) { return texto(m, 30); });
    if (mods.some(function (m) { return validos.indexOf(m) < 0; })) return { ok: false, motivo: "Modificador desconhecido." };
    var maxMods = Math.max(0, n - 1);
    if (mods.length > maxMods) return { ok: false, motivo: "Nível " + n + " aceita " + maxMods + " modificador(es) (p. 88–89)." };
    var conta = {};
    mods.forEach(function (m) { conta[m] = (conta[m] || 0) + 1; });
    if (Object.keys(conta).some(function (k) { return conta[k] > 1 && ["efeito-maior", "mais-alvos"].indexOf(k) < 0; })) return { ok: false, motivo: "Só efeito maior e mais alvos se repetem (p. 89)." };
    var out = { tipo: tipo, modificadores: mods, alvoSi: !!e.alvoSi, reacao: M().ATRIBUTOS.indexOf(e.reacao) >= 0 ? e.reacao : "", descricao: texto(e.descricao, 400), multiplicador: 1 + (conta["efeito-maior"] || 0) };
    if (tipo === "acao") {
      var ac = (K().ACAO_POR_CHAVE || {})[e.acao];
      if (!ac) return { ok: false, motivo: "Escolha a ação que o encantamento imita." };
      out.acao = ac.chave;
      if (!out.reacao && ac.reacao) out.reacao = ac.reacao;
    }
    if (tipo === "dano") out.dano = out.multiplicador;
    if (tipo === "cura") out.cura = out.multiplicador;
    if (tipo === "estado") {
      var ch = texto(e.estado, 40);
      if (!(K().ESTADO_POR_CHAVE || {})[ch]) return { ok: false, motivo: "Escolha o estado." };
      out.estado = ch;
      out.duracao = duracaoComPassos({ tipo: "turnos", restante: 1 }, conta["duracao-maior"] || 0);
    }
    if (tipo === "beneficio") {
      var pz = (K().PROEZA_POR_CHAVE || {})[e.proeza];
      if (!pz) return { ok: false, motivo: "Escolha a proeza que o encantamento dá por uma cena." };
      if (pz.poderosa && n < 2) return { ok: false, motivo: "Uma proeza poderosa por uma cena pede nível 2 (p. 88)." };
      out.proeza = pz.chave;
      out.duracao = duracaoComPassos({ tipo: "cena" }, conta["duracao-maior"] || 0);
    }
    out.maxAlvos = conta.area ? 99 : 1 + (conta["mais-alvos"] || 0);
    return { ok: true, efeito: out };
  }
  /* O efeito conferido vira o "efeito de ação" que a resolução aplica. */
  function efeitoDaMagia(em) {
    if (!em) return {};
    var mult = Math.max(1, inteiro(em.multiplicador, 1));
    if (em.tipo === "acao") {
      var ef = copiar(obj((acaoDe(em.acao) || {}).efeito));
      if (ef.dano) ef.dano = inteiro(ef.dano) * mult;
      if (ef.cura) ef.cura = inteiro(ef.cura) * mult;
      /* "Em mim" de propósito: a ação imitada recai no próprio mago. */
      if (em.alvoSi && ef.alvo !== "si" && !ef.narrativo) ef.alvo = "si";
      return ef;
    }
    if (em.tipo === "dano") return { dano: Math.max(1, inteiro(em.dano, 1)) };
    if (em.tipo === "cura") return em.alvoSi ? { alvo: "si", cura: Math.max(1, inteiro(em.cura, 1)) } : { alvo: "alvo", cura: Math.max(1, inteiro(em.cura, 1)) };
    if (em.tipo === "estado") return em.alvoSi ? { alvo: "si", estado: { chave: em.estado, duracao: em.duracao } } : { estado: { chave: em.estado, duracao: em.duracao } };
    if (em.tipo === "beneficio") return { alvo: em.alvoSi ? "si" : "alvo", beneficio: { proeza: em.proeza, duracao: em.duracao } };
    return { narrativo: true };
  }

  /* A poção (p. 90) de um item: existe, não foi usada, nível do livro e
     não está reservada por outro teste ainda aberto. */
  function pocaoDisponivel(estado, bloco, itemId, ignorarResolucao) {
    var it = lista(bloco && bloco.equipamento).filter(function (x) { return x.id === itemId && x.pocao; })[0];
    if (!it || it.pocao.consumida || it.disponivel === false) return { ok: false, motivo: "Essa poção não está disponível (usada, removida ou trocada)." };
    if (!M().nivelDeMagiaValido(it.pocao.nivel)) return { ok: false, motivo: "Poção com nível fora do livro (0 a 3)." };
    var emUso = pendentes(estado).filter(function (r) { return r.pocao && r.pocao.item === itemId && r.id !== ignorarResolucao; })[0];
    if (emUso) return { ok: false, emUso: { id: emUso.id, nome: emUso.nome }, motivo: "Essa poção já está em outro teste ainda aberto (" + emUso.nome + "): conclua ou cancele aquele antes." };
    return { ok: true, item: it };
  }
  function assinaturaDaPocao(it) { return [it.id, it.pocao.nome || it.nome, it.pocao.escola, it.pocao.nivel, it.pocao.teimosia].join("|"); }

  /* A cena em que um teste nasceu (a prévia avisa se ela já acabou). */
  function cenaDe(estado) { var t = estado.tempo; return "a" + t.aventura + "s" + t.sessao + "c" + t.cena; }
  /* Oculto do mestre: para o jogador, é como se não estivesse na mesa. */
  function visivelPara(papel, p) { return !!p && (!p.oculto || podeControlar(papel || {}, p)); }
  function alvosForaDaMesa(estado, ids, papel) {
    var faltam = ids.filter(function (id) { return !visivelPara(papel, participante(estado, id)); });
    if (faltam.length) return (faltam.length === 1 ? "Um alvo escolhido não está mais" : faltam.length + " alvos escolhidos não estão mais") + " na mesa: escolha de novo quem recebe.";
    var fora = ids.map(function (id) { return participante(estado, id); }).filter(function (p) { return !p.ativo; });
    if (fora.length) return fora.map(function (p) { return p.nome; }).join(", ") + (fora.length === 1 ? " não está" : " não estão") + " na cena: escolha de novo quem recebe.";
    return "";
  }

  /* interno: { gratuita } só vem de dentro do motor (contra-ataque,
     investida) — nunca da operação do navegador. */
  function iniciarResolucao(estado, contexto, op, papel, interno) {
    interno = interno || {};
    var ator = participante(estado, op.ator);
    if (!ator) return { ok: false, motivo: "Participante desconhecido." };
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Você não controla esse participante." };
    if (op.resolucaoId && resolucao(estado, texto(op.resolucaoId, 80))) return { ok: false, motivo: "Esse teste já existe." };
    var abertas = pendentes(estado).length;
    if (abertas >= MAX_PENDENTES) return { ok: false, motivo: "Há " + abertas + " testes aguardando decisão nesta mesa: conclua ou cancele algum antes de começar outro." };
    if (op.pocao && op.preparaPocao) return { ok: false, motivo: "Beber uma poção e preparar outra são testes diferentes." };
    var acao = acaoDe(op.acao);
    var acaoHomebrew = !acao && op.acaoHomebrew ? R().normalizarAcaoHomebrew(op.acaoHomebrew) : null;
    if (acaoHomebrew) acao = acaoHomebrew;
    var improvisada = !acao;
    if (improvisada && !texto(op.nome)) return { ok: false, motivo: "Dê um nome ao teste improvisado." };
    var bloco = blocoDe(estado, contexto, ator);
    if (!bloco) return { ok: false, motivo: "Participante sem ficha." };
    var atributo = texto(op.atributo, 20) || (acao ? acao.atributo : "");
    /* Preparar poção (p. 90) é cozinhar com Teimosia, sem proeza nenhuma. */
    if (op.preparaPocao) atributo = "teimosia";
    if (M().ATRIBUTOS.indexOf(atributo) < 0) return { ok: false, motivo: "Escolha o atributo do teste." };
    if (acao && atributo !== acao.atributo && !op.preparaPocao) {
      var possiveis = R().atributosPossiveis(bloco, op.acao, "acao");
      if (!possiveis.some(function (x) { return x.atributo === atributo; })) return { ok: false, motivo: "Nenhuma proeza permite usar esse atributo nessa ação." };
    }
    /* Um alvo que não está mais na mesa RECUSA o teste: tirá-lo em
       silêncio mudaria quem recebe o efeito. */
    var alvos = lista(op.alvos).map(function (id) { return texto(id, 60); }).filter(function (id, i, l) { return !!id && l.indexOf(id) === i; });
    var foraDaMesa = alvosForaDaMesa(estado, alvos, papel);
    if (foraDaMesa) return { ok: false, alvoAusente: true, motivo: foraDaMesa };
    var r = {
      id: texto(op.resolucaoId, 80) || novoId(estado, "res"),
      v: 1, estado: "preparada", criadaEm: texto(contexto.agora, 40), turnoId: estado.tempo.turnoId,
      ator: ator.id, autor: texto(papel.usuario, 120), acao: improvisada ? "improvisada" : acao.chave, nome: improvisada ? texto(op.nome, 80) : acao.nome,
      tipoDaAcao: improvisada ? (["fisica", "mental", "social"].indexOf(op.tipoDaAcao) >= 0 ? op.tipoDaAcao : "fisica") : acao.tipo,
      atributo: atributo, ativos: obj(op.ativos), circunstancia: limitar(inteiro(op.circunstancia), -6, 6), dadosDePH: 0,
      dificuldade: Math.max(0, inteiro(op.dificuldade)), outro: texto(op.outro, 80),
      alvos: alvos.map(function (id) { return { pid: id, reacao: null, resultado: null, alocacoes: [], aplicado: false, classe: participante(estado, id).classe }; }),
      ajudantes: [], competicao: texto(op.competicao, 60) || null,
      rolagem: null, phGastos: [], oculta: !!(op.oculta && papel.mestre),
      externa: !!op.externa, alocacoesGlobais: [], cena: cenaDe(estado),
    };
    if (acaoHomebrew) r.acaoHomebrew = acaoHomebrew;
    if (op.acao === "conjurar") {
      var m = obj(op.magia);
      if (op.pocao) {
        /* Beber a poção de outro mago (p. 90): a escola e o nível são os da
           poção; a Teimosia é a de quem preparou. */
        var pd = pocaoDisponivel(estado, bloco, texto(op.pocao, 80));
        if (!pd.ok) return { ok: false, motivo: pd.motivo };
        var it = pd.item;
        r.pocao = { item: it.id, teimosia: it.pocao.teimosia, nivel: it.pocao.nivel, assinatura: assinaturaDaPocao(it) };
        r.magia = { nome: it.pocao.nome || it.nome, escola: it.pocao.escola || "", nivel: it.pocao.nivel, efeito: texto(it.pocao.efeito, 600), modificadores: [], pagaComPH: false, magnificosNoCusto: 0 };
      } else {
        if (!R().temProeza(bloco, "mago")) return { ok: false, motivo: "Conjurar exige a proeza Mago (ativa)." };
        if (!M().nivelDeMagiaValido(m.nivel)) return { ok: false, motivo: "O nível do encantamento vai de 0 a 3 (p. 88–89)." };
        var escolaDaFicha = bloco.magia.escola || "";
        if (!escolaDaFicha) return { ok: false, motivo: "A ficha não tem escola de magia escolhida." };
        if (m.escola && m.escola !== escolaDaFicha) return { ok: false, motivo: "Um mago conjura só da escola dele (" + (((K().ESCOLA_POR_CHAVE || {})[escolaDaFicha] || {}).nome || escolaDaFicha) + ")." };
        r.magia = { nome: texto(m.nome, 120), escola: escolaDaFicha, nivel: inteiro(m.nivel), efeito: texto(m.efeito, 600), modificadores: lista(m.modificadores).map(function (x) { return texto(x, 30); }).slice(0, 4), pagaComPH: false, magnificosNoCusto: 0 };
        if (m.encantamento) r.magia.encantamento = texto(m.encantamento, 80);
        if (m.efeitoMagia) {
          var em = normalizarEfeitoMagia(m.efeitoMagia, r.magia.nivel, r.magia.escola);
          if (!em.ok) return { ok: false, motivo: em.motivo };
          r.magia.efeitoMagia = em.efeito;
          if (em.efeito.alvoSi && r.alvos.length) return { ok: false, motivo: "Um encantamento em si mesmo não tem alvos." };
          if (r.alvos.length > em.efeito.maxAlvos) return { ok: false, motivo: "Este encantamento alcança " + em.efeito.maxAlvos + (em.efeito.maxAlvos === 1 ? " alvo" : " alvos") + ": mais alvos pedem o modificador Mais alvos ou Área (p. 89)." };
        }
      }
      r.dificuldade = r.magia.nivel;
    }
    if (op.preparaPocao) {
      var pp = obj(op.preparaPocao);
      if (!M().nivelDeMagiaValido(pp.nivel)) return { ok: false, motivo: "O nível da poção vai de 0 a 3 (p. 88–90)." };
      if (!bloco.magia.escola) return { ok: false, motivo: "A ficha não tem escola de magia escolhida." };
      r.preparaPocao = { nome: texto(pp.nome, 120), nivel: inteiro(pp.nivel), efeito: texto(pp.efeito, 600), escola: bloco.magia.escola };
      r.acao = "cozinhar"; r.nome = "Preparar poção"; r.atributo = "teimosia"; r.dificuldade = M().dificuldadeDaPocao(r.preparaPocao.nivel);
    }
    /* Competição (p. 65): cada participante resolve o próprio teste
       contra a dificuldade que o mestre deu a ele, sem alvos. */
    if (r.competicao) {
      var comp = competicao(estado, r.competicao);
      var vaga = comp && comp.estado === "aberta" ? comp.participantes.filter(function (x) { return x.pid === ator.id; })[0] : null;
      if (!vaga) return { ok: false, motivo: "Esse participante não está nessa competição aberta." };
      if (vaga.resolucao && resolucao(estado, vaga.resolucao) && !encerrada(resolucao(estado, vaga.resolucao))) return { ok: false, motivo: "Esse participante já está resolvendo o teste da competição." };
      if (vaga.externo) return { ok: false, motivo: "O resultado desse participante já foi registrado." };
      if (r.alvos.length) return { ok: false, motivo: "Na competição, cada um testa contra a própria dificuldade, sem alvos." };
      r.dificuldade = inteiro(vaga.dificuldade);
      vaga.resolucao = r.id;
    }
    /* O próprio autor entre os alvos é uma escolha, e só onde cabe. */
    if (alvos.indexOf(ator.id) >= 0 && !papel.mestre) {
      var emSi = podeEmSi(r, bloco);
      if (!emSi.ok) return { ok: false, motivo: emSi.motivo };
    }
    /* Áreas controladas: dificuldade de atacar/lançar pela distância e
       arma só dentro do alcance; o mestre pode dizer a dificuldade. */
    if ((r.acao === "atacar" || r.acao === "lancar") && r.alvos.length && controlaAreas(estado)) {
      /* O mestre pode dizer a dificuldade (situação que as áreas não
         descrevem); mesmo assim a arma só ajuda dentro do alcance. */
      var manual = !!(papel.mestre && op.dificuldadeManual != null && op.dificuldadeManual !== "");
      var semCaminho = [];
      r.alvos.forEach(function (a) {
        var pa = participante(estado, a.pid), d = distanciaEntreAreas(estado, ator.area, pa && pa.area);
        if (!d) semCaminho.push(pa ? pa.nome : a.pid); else a.distancia = { areas: d.areas, obstaculos: d.obstaculos };
      });
      if (semCaminho.length && !manual) return { ok: false, motivo: "Sem caminho de áreas entre " + ator.nome + " e " + semCaminho.join(", ") + ": ponha todos em áreas ligadas (ou o mestre diz a dificuldade)." };
      var longe = r.alvos.reduce(function (m, a) { return Math.max(m, a.distancia ? a.distancia.areas : 0); }, 0);
      r.ativos = Object.assign({}, r.ativos);
      r.foraDoAlcance = [];
      var alcanceOk = false;
      lista(bloco.equipamento).forEach(function (it) {
        var alc = alcanceDaArma(it);
        if (alc == null || !it.equipado || !it.disponivel) return;
        var serve = lista(((K().ARMA_POR_CHAVE || {})[it.chave] || {}).acoes).indexOf(r.acao) >= 0;
        if (longe > alc) { r.ativos["item:" + it.id + ":0"] = false; if (serve) r.foraDoAlcance.push(it.nome); }
        else if (serve && longe > 0 && r.ativos["item:" + it.id + ":0"] !== false) alcanceOk = true;
      });
      if (manual) { r.dificuldade = Math.max(0, inteiro(op.dificuldadeManual)); r.dificuldadeManual = true; }
      else if (r.acao === "atacar" && longe > 0 && !alcanceOk) return { ok: false, motivo: "Atacar alguém em outra área pede uma arma com alcance (ou lançar algo). " + (r.foraDoAlcance.length ? r.foraDoAlcance.join(", ") + " não alcança. " : "") + "O mestre pode dizer a dificuldade." };
    }
    var motivo = motivoDaAcao(bloco, ator, acao, r);
    if (motivo && (motivo.estrutural || !(op.forcar && papel.mestre))) return { ok: false, motivo: motivo.motivo };
    if (motivo) r.forcadaPeloMestre = motivo.motivo;
    /* Economia de ações: ação de cena não cabe no turno; a ação gasta o
       turno de quem age (o que é de graça não gasta). */
    if (interno.gratuita) r.gratuita = interno.gratuita;
    else if (economiaAtiva(estado)) {
      var acDef = acaoDe(op.acao);
      if (acDef && acDef.cena && !(papel.mestre && op.foraDaEconomia)) return { ok: false, motivo: acDef.nome + " leva uma cena inteira: não cabe num turno de combate." };
      var gt = gastarDoTurno(estado, contexto, ator.id, "acao", r.id, 1, papel, op);
      if (!gt.ok) return { ok: false, motivo: gt.motivo };
      if (gt.pelo) r.foraDaEconomia = true;
    }
    if (interno.dadosForcados) r.dadosForcados = interno.dadosForcados;
    r.reserva = reservaDoAutor(bloco, r);
    r.dificuldadeTotal = r.dificuldade + inteiro(r.reserva.dificuldadeExtra);
    estado.resolucoes.push(r);
    estado.resolucoes = compactarResolucoes(estado.resolucoes);
    return { ok: true, resolucao: r };
  }

  /* Rola (ou registra os dados informados por uma mesa presencial). */
  function rolarResolucao(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (r.estado !== "preparada") return { ok: false, motivo: "Os dados já foram rolados." };
    var ator = participante(estado, r.ator);
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Só quem controla o autor rola." };
    var bloco = blocoDe(estado, contexto, ator);
    var efeitosPH = [];
    var dadosPH = 0;
    if (op.gastarPH || op.comprarComXP) {
      var pgD = pagarPH(bloco, { finalidade: "dados" }, turnoDe(estado, ator.id, r), !!op.comprarComXP);
      if (!pgD.ok) return { ok: false, motivo: pgD.motivo };
      dadosPH = R().temProeza(bloco, "apaixonado") ? 3 : 2;
      efeitosPH = efeitosPH.concat(pgD.efeitos);
      r.phGastos.push({ finalidade: "dados", antesDaRolagem: true, comXP: pgD.comXP });
    }
    r.dadosDePH = dadosPH;
    r.reserva = reservaDoAutor(bloco, r);
    r.dificuldadeTotal = r.dificuldade + inteiro(r.reserva.dificuldadeExtra) + (r.ajudantes.length);
    if (r.reserva.falhaAutomatica) {
      r.rolagem = M().novaRolagem({ dados: 0, limiar: r.reserva.limiar }, rolar);
      r.falhaAutomatica = r.reserva.falhaAutomatica;
    } else {
      var faces = op.faces && !op.repetir ? op.faces : null;
      try {
        r.rolagem = M().novaRolagem({ dados: r.reserva.dados, limiar: r.reserva.limiar, automaticos: r.reserva.automaticos, paraBaixo: r.reserva.paraBaixo }, rolar, faces);
      } catch (e) { return { ok: false, motivo: e.message }; }
      r.externa = !!faces;
    }
    r.estado = "rolada"; r.v += 1;
    var efeitos = {};
    if (efeitosPH.length) efeitos[ator.id] = efeitosPH;
    return seguir(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, efeitos: efeitos, rolou: [rolouDe(ator.id, r.rolagem, r.nome, r.oculta || ator.oculto)] }, { ph: pontosEm(efeitosPH) });
  }
  function pontosEm(efs) { return lista(efs).filter(function (z) { return z.tipo === "ph"; }).length; }

  /* Ainda há o que escolher com ESTES dados? Um 6 para converter, um dado
     para repetir (com ponto de Herói ou concentrado), alguém que possa
     cooperar. Sem nada disso, confirmar seria uma etapa vazia. */
  function haEscolhaNosDados(estado, contexto, r, gasto) {
    if (r.falhaAutomatica) return false;
    var acao = acaoDaResolucao(r), bloco = blocoDe(estado, contexto, participante(estado, r.ator));
    if (acao && acao.cooperativa && lista(estado.participantes).some(function (p) { return p.ativo && !p.oculto && p.id !== r.ator && !r.ajudantes.some(function (a) { return a.pid === p.id; }); })) return true;
    /* Dados de verdade contra um Rebelde: faltam os repetidos. */
    if (r.externa && r.alvos.some(function (a) { return rebeldeContra(blocoDe(estado, contexto, participante(estado, a.pid)), r.acao); })) return true;
    if (haEscolhaEm(estado, bloco, r.rolagem, r.ator, r, gasto)) return true;
    return !r.repetiuConcentrado && lista(r.reserva.efeitosConsiderados).some(function (it) { return it.concentrado && it.naTarefa; })
      && r.rolagem.dados.some(function (d) { return M().classeDoDado(d, r.rolagem.limiar) === "falha" && !M().motivoDeRepetir(r.rolagem, d.id); });
  }
  function haEscolhaEm(estado, bloco, rolagem, pid, r, gasto) {
    if (rolagem.dados.some(function (d) { return d.face === 6 && !d.convertido && !d.somouExtra; })) return true;
    return !motivoDeRepetirComPH(estado, bloco, rolagem, pid, r, gasto);
  }
  /* Por que um ponto de Herói não paga isto agora ("" se paga): sem
     pontos, Para baixo, ou a mesma finalidade já paga neste turno. */
  function motivoDoPonto(estado, bloco, pid, r, finalidade) {
    if (!bloco) return "Participante sem ficha.";
    if (inteiro(bloco.estado.ph) < 1) return "Sem pontos de Herói.";
    var pg = pagarPH(bloco, { finalidade: finalidade }, turnoDe(estado, pid, r));
    return pg.ok ? "" : pg.motivo;
  }
  /* Por que um ponto de Herói não repete estes dados agora ("" se repete):
     um por finalidade em cada turno (p. 79). gasto: os pontos que saíram
     nesta mesma jogada e o bloco ainda não mostra ({ ph, repetiu }). */
  function motivoDeRepetirComPH(estado, bloco, rolagem, pid, r, gasto) {
    gasto = obj(gasto);
    if (!bloco) return "Participante sem ficha.";
    if (!lista(obj(rolagem).dados).some(function (d) { return !M().motivoDeRepetir(rolagem, d.id); })) return "Nenhum dado para repetir.";
    if (inteiro(bloco.estado.ph) - inteiro(gasto.ph) < 1) return "Sem pontos de Herói.";
    var pg = gasto.repetiu ? { ok: false, motivo: "Já houve uma repetição com ponto de Herói neste turno." } : pagarPH(bloco, { finalidade: "repetir" }, turnoDe(estado, pid, r));
    return pg.ok ? "" : /já recebeu/.test(pg.motivo) ? "Já houve uma repetição com ponto de Herói neste turno." : pg.motivo;
  }
  /* A falha que não deixa nada: nenhuma ficha muda, ninguém escolhe nada e
     a mesa não tem consequência para combinar. */
  function fimVazio(estado, contexto, r) {
    var ator = participante(estado, r.ator), bloco = blocoDe(estado, contexto, ator), acao = acaoDaResolucao(r), g = resultadoDoTeste(r);
    if (r.estado !== "resolvida" || !bloco || (acao && acao.falha)) return false;
    if (!r.falhaAutomatica && ((g && g.sucesso) || r.alvos.some(function (a) { return a.contraAtaque || (a.resultado && a.resultado.sucesso); }))) return false;
    if ((!r.falhaAutomatica && R().temProeza(bloco, "birrento")) || R().temProeza(bloco, "insistente") || efeitoBaseDe(r, bloco).veneno) return false;
    var efs = efeitosDaResolucao(estado, contexto, r, {});
    return !!efs.ok && !efs.falhouPorCusto && !lista(efs.manuais).length && !Object.keys(obj(efs.porPid)).some(function (k) { return efs.porPid[k].length; });
  }
  /* op.seguir: quem mandou a jogada aceita que ela ande sozinha pelas
     etapas em que não há decisão. op.concluir: e que termine, quando o fim
     é vazio — só a tela que continua mostrando o resultado pede isto. As
     regras são as mesmas, na mesma ordem; o que muda é quantos cliques. */
  function seguir(estado, contexto, op, papel, rolar, res, gasto) {
    var r = res.resolucao;
    if (!op.seguir || !res.ok) return res;
    if (r.estado === "rolada" && !haEscolhaNosDados(estado, contexto, r, gasto)) {
      var t = travar(estado, contexto, { resolucao: r.id, seguir: true }, papel, rolar);
      if (t.ok) res.rolou = lista(res.rolou).concat(lista(t.rolou));
    }
    if (op.concluir && fimVazio(estado, contexto, r)) {
      var ap = aplicarResolucao(estado, contexto, { resolucao: r.id }, papel);
      if (ap.ok) res.historico = ap.historico;
    }
    return res;
  }
  /* A defesa contra um teste que já falhou não mudaria nada, a não ser por
     um contra-ataque (p. 35): só então ainda se pergunta. */
  function reacaoSemProposito(r, a, bloco) {
    var c = a.rebelde ? a.rebelde.contagem : r.contagem;
    if (!bloco || inteiro(c.total) > r.dificuldadeTotal + inteiro(a.dificuldadeExtra)) return false;
    return !(r.acao === "atacar" && !(a.distancia && a.distancia.areas > 0) && R().temProeza(bloco, "contra-ataque"));
  }

  /* Conversões e repetições (antes de travar). */
  function mexerNosDados(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (r.estado !== "rolada") return { ok: false, motivo: "Os dados já foram travados." };
    if (inteiro(op.v) && inteiro(op.v) !== r.v) return { ok: false, conflito: true, motivo: "A rolagem mudou: confira de novo." };
    var ator = participante(estado, r.ator);
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Só quem controla o autor decide." };
    var bloco = blocoDe(estado, contexto, ator);
    var res, efeitos = {};
    if (op.tipo === "converter") res = M().converter(r.rolagem, op.dado, rolar, r.externa ? op.face : null);
    else if (op.tipo === "somarExtra") {
      if (!r.reserva.somarExtra) return { ok: false, motivo: "Nenhuma proeza permite somar dados sem converter neste teste." };
      res = M().somarExtra(r.rolagem, op.dado, rolar, r.externa ? op.face : null);
    } else if (op.tipo === "repetir") {
      var fonte = op.fonte === "concentrado" ? "concentrado" : "ph";
      if (fonte === "ph") {
        var pgR = pagarPH(bloco, { finalidade: "repetir" }, turnoDe(estado, ator.id, r), !!op.comprarComXP);
        if (!pgR.ok) return { ok: false, motivo: pgR.motivo };
        efeitos[ator.id] = pgR.efeitos;
        r.phGastos.push({ finalidade: "repetir", comXP: pgR.comXP });
      } else {
        if (r.repetiuConcentrado) return { ok: false, motivo: "Concentrado repete as falhas uma vez só." };
        var conc = lista(r.reserva.efeitosConsiderados).some(function (it) { return it.concentrado && it.naTarefa; });
        if (!conc) return { ok: false, motivo: "Só na tarefa do estado concentrado." };
        var falhas = r.rolagem.dados.filter(function (d) { return M().classeDoDado(d, r.rolagem.limiar) === "falha"; }).map(function (d) { return d.id; });
        op.dados = falhas;
        r.repetiuConcentrado = true;
      }
      res = M().repetir(r.rolagem, op.dados, rolar, fonte, r.externa ? op.faces : null);
    } else return { ok: false, motivo: "Ação de dados desconhecida." };
    if (!res.ok) return { ok: false, motivo: res.motivo };
    r.rolagem = res.rolagem; r.v += 1;
    /* Dado novo na mesa (repetição, 6 convertido, dado somado): o
       histórico recebe a rolagem como ficou. */
    var sufixo = { converter: " (6 convertido)", somarExtra: " (dado somado)", repetir: " (repetição)" }[op.tipo] || "";
    return seguir(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, efeitos: efeitos, rolou: [rolouDe(ator.id, r.rolagem, r.nome + sufixo, r.oculta || ator.oculto)] }, { ph: pontosEm(efeitos[ator.id]), repetiu: op.tipo === "repetir" && !!lista(efeitos[ator.id]).length });
  }

  /* Trava a rolagem do autor: daqui em diante os alvos reagem. Sem
     alvos, resolve contra a dificuldade direto. Rebelde do alvo força a
     repetição dos sucessos antes. */
  function travar(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (r.estado !== "rolada") return { ok: false, motivo: "Nada para travar." };
    var ator = participante(estado, r.ator);
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Só quem controla o autor trava." };
    var faltam = r.ajudantes.filter(function (a) { return !a.rolagem; });
    if (faltam.length) return { ok: false, motivo: "Faltam ajudantes rolarem." };
    /* Dados rolados à mão contra um Rebelde: falta saber como ficaram os
       repetidos. Pergunta antes de mexer em qualquer coisa. */
    var falta = faltaDoRebelde(estado, contexto, r, r.alvos.map(function (a) { return a.pid; }), op);
    if (falta) return falta;
    r.contagem = M().contar(r.rolagem);
    r.ajudantes.forEach(function (a) { var c = M().contar(a.rolagem); r.contagem.normais += c.normais; r.contagem.magnificos += c.magnificos; r.contagem.total += c.total; });
    if (r.falhaAutomatica) r.contagem = { normais: 0, magnificos: 0, total: 0 };
    r.estado = r.alvos.length ? "reacoes" : "resolvida";
    var rolouRebelde = [];
    r.alvos.forEach(function (a) {
      var p = participante(estado, a.pid), b = blocoDe(estado, contexto, p);
      var acao = acaoDaResolucao(r);
      a.podeReagir = !!(acao && acao.reacao) || r.acao === "conjurar" || r.acao === "improvisada";
      if (b && R().derivados(b).foraDeCombate) a.podeReagir = false;
      if (a.pid === r.ator) a.podeReagir = false;          /* em si mesmo, ninguém resiste */
      if (!p || !p.ativo) { a.podeReagir = false; a.reacao = { estado: "sem", motivo: "saiu da cena", saiu: true }; }
      else if (!a.podeReagir) a.reacao = { estado: "sem" };
      /* Esquiva (p. 106): atacar quem esquivou tem dificuldade 2 em vez de 0. */
      var esq = r.acao === "atacar" && b ? lista(b.estado.marcadores).filter(function (m) { return m.chave === "esquiva"; })[0] : null;
      /* Distância (p. 94): áreas + obstáculos; com a esquiva, vale a
         maior das duas (o livro não diz que somam). */
      var daDistancia = a.distancia && !r.dificuldadeManual ? inteiro(a.distancia.areas) + inteiro(a.distancia.obstaculos) : 0;
      a.dificuldadeExtra = Math.max(0, Math.max(daDistancia, esq ? inteiro(esq.dificuldade) : 0) - r.dificuldade);
      /* Rebelde (p. 55): quem tenta influenciar o rebelde repete todos os
         sucessos e fica com o segundo resultado — uma vez, só contra ele. */
      if (b && !r.falhaAutomatica && a.pid !== r.ator && rebeldeContra(b, r.acao)) {
        var suc = sucessosDe(r.rolagem);
        if (suc.length) {
          var facesR = r.externa ? lista(obj(op.facesRebelde)[a.pid]) : null;
          var rr = repetirForcado(r.rolagem, suc.map(function (d) { return d.id; }), rolar, facesR);
          var cr = M().contar(rr.rolagem);
          r.ajudantes.forEach(function (aj) { var c = M().contar(aj.rolagem); cr.normais += c.normais; cr.magnificos += c.magnificos; cr.total += c.total; });
          a.rebelde = { faces: rr.mudou.map(function (m) { return m.para; }), de: rr.mudou.map(function (m) { return m.de; }), contagem: cr };
          rolouRebelde.push(rolouDe(r.ator, rr.rolagem, r.nome + " (Rebelde de " + p.nome + ")", r.oculta || p.oculto || ator.oculto));
        }
      }
    });
    if (op.seguir) r.alvos.forEach(function (a) {
      if (!a.reacao && a.podeReagir && reacaoSemProposito(r, a, blocoDe(estado, contexto, participante(estado, a.pid)))) a.reacao = { estado: "sem", motivo: "o teste já tinha falhado" };
    });
    if (!r.alvos.length) r.resultadoGeral = M().resolver(r.contagem, r.dificuldadeTotal, null);
    if (r.competicao) anotarNaCompeticao(estado, r, r.resultadoGeral);
    r.v += 1;
    concluirSePronta(estado, contexto, r);
    return op.concluir ? seguir(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, rolou: rolouRebelde }) : { ok: true, resolucao: r, rolou: rolouRebelde };
  }
  function sucessosDe(rolagem) { return rolagem.dados.filter(function (d) { var c = M().classeDoDado(d, rolagem.limiar); return c === "normal" || c === "magnifico"; }); }
  function faltaDoRebelde(estado, contexto, r, ids, op) {
    if (!r.externa || r.falhaAutomatica) return null;
    var n = sucessosDe(r.rolagem).length, id = n ? ids.filter(function (pid) { return pid !== r.ator && rebeldeContra(blocoDe(estado, contexto, participante(estado, pid)), r.acao) && lista(obj(op.facesRebelde)[pid]).length !== n; })[0] : null;
    if (!id) return null;
    var nome = participante(estado, id).nome;
    return { ok: false, faltaRebelde: { pid: id, nome: nome, quantos: n }, motivo: "Rebelde de " + nome + " (p. 55): informe " + (n === 1 ? "o dado repetido." : "os " + n + " dados repetidos.") };
  }
  function rebeldeContra(bloco, acaoChave) {
    return !!bloco && R().proezasAtivas(bloco).some(function (p) {
      var d = R().defProeza(bloco, p.chave);
      return lista(d && d.efeitos).some(function (e) { return e.tipo === "rebelde" && lista(e.acoes).indexOf(acaoChave) >= 0; });
    });
  }
  /* Repetição obrigatória (Rebelde): sem as travas da repetição por
     escolha (um dado já repetido também repete). */
  function repetirForcado(rolagem, ids, rolar, faces) {
    var r = copiar(rolagem), mudou = [];
    ids.forEach(function (id, k) {
      var d = r.dados.filter(function (x) { return x.id === id; })[0];
      if (!d) return;
      d.anteriores = lista(d.anteriores).concat([d.face]);
      var f = faces ? inteiro(faces[k]) : inteiro(rolar());
      d.face = limitar(f, 1, 6);
      mudou.push({ dado: id, de: d.anteriores[d.anteriores.length - 1], para: d.face });
    });
    r.registro = lista(r.registro).concat([{ tipo: "repetir", fonte: "rebelde", dados: mudou }]);
    return { rolagem: r, mudou: mudou };
  }

  /* Quem saiu da cena não deixa o teste esperando uma reação que não vem:
     a reação dele fica como "saiu" e o teste anda. Se voltar antes de o
     teste se resolver, decide de onde parou. Nada vai para outra pessoa. */
  function presencaNasReacoes(estado, contexto) {
    lista(estado.resolucoes).forEach(function (r) {
      if (r.estado !== "reacoes") return;
      var mudou = false;
      r.alvos.forEach(function (a) {
        var p = participante(estado, a.pid), fora = !p || !p.ativo;
        var decidida = a.reacao && ["sem", "recusou", "travada"].indexOf(a.reacao.estado) >= 0;
        if (fora && !decidida) { a.reacao = { estado: "sem", motivo: "saiu da cena", saiu: true, antes: a.reacao || null }; mudou = true; }
        else if (!fora && a.reacao && a.reacao.saiu && a.podeReagir) { a.reacao = a.reacao.antes || null; mudou = true; }
      });
      if (mudou) { r.v += 1; concluirSePronta(estado, contexto, r); }
    });
  }

  function concluirSePronta(estado, contexto, r) {
    if (r.estado !== "reacoes") return;
    var todas = r.alvos.every(function (a) { return a.reacao && (a.reacao.estado === "sem" || a.reacao.estado === "recusou" || a.reacao.estado === "travada"); });
    if (!todas) return;
    r.alvos.forEach(function (a) {
      var reac = a.reacao.estado === "travada" ? a.reacao.contagem : null;
      a.resultado = M().resolver(a.rebelde ? a.rebelde.contagem : r.contagem, r.dificuldadeTotal + inteiro(a.dificuldadeExtra), reac);
      /* Contra-ataque (p. 35): a defesa superou um ataque corpo a corpo
         com ao menos um magnífico de sobra → ataque gratuito. */
      if (r.acao === "atacar" && reac && a.resultado.bloqueado && !(a.distancia && a.distancia.areas > 0)) {
        var bD = blocoDe(estado, contexto, participante(estado, a.pid));
        if (bD && R().temProeza(bD, "contra-ataque")) {
          var sobra = M().resolver({ normais: reac.normais, magnificos: reac.magnificos }, 0, { normais: (a.rebelde ? a.rebelde.contagem : r.contagem).normais, magnificos: (a.rebelde ? a.rebelde.contagem : r.contagem).magnificos });
          if (sobra.sucesso && sobra.magnificos > 0) a.contraAtaque = { dados: sobra.magnificos, usado: false };
        }
      }
    });
    r.estado = "resolvida";
  }

  /* O alvo reage (quem controla o alvo decide). */
  /* A reserva de uma reação, como ela vai ser rolada (a tela mostra esta
     mesma conta antes do clique). o: { atributo, ativos, circunstancia,
     dadosDePH }. sub: a proeza que deixa reagir com este atributo. */
  function reservaDaReacao(estado, bloco, r, o) {
    o = obj(o);
    var acao = acaoDaResolucao(r), emR = r.magia && r.magia.efeitoMagia;
    var padrao = emR && emR.reacao ? emR.reacao : acao && acao.reacao ? acao.reacao : "teimosia", atributo = texto(o.atributo, 20) || padrao;
    var subs = R().atributosPossiveis(bloco, null, "reacao", r.acao), sub = atributo === padrao && !subs.some(function (x) { return x.atributo === atributo && x.ignoraEstados; }) ? null : subs.filter(function (x) { return x.atributo === atributo; })[0] || null;
    var reserva = R().prepararTeste(bloco, { papel: "reacao", contraAcao: r.acao, tipoDaContra: r.tipoDaAcao, atributo: atributo, ativos: obj(o.ativos), circunstancia: o.circunstancia, dadosDePH: o.dadosDePH, outro: (participante(estado, r.ator) || {}).nome || "", ignoraEstados: !!(sub && sub.ignoraEstados) });
    return { padrao: padrao, atributo: atributo, sub: sub, possiveis: subs, reserva: reserva, bloqueio: reserva.bloqueio && !(sub && sub.ignoraEstados) ? reserva.bloqueio : "" };
  }
  function reagir(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (r.estado !== "reacoes") return { ok: false, motivo: "Não é hora de reagir." };
    var a = r.alvos.filter(function (x) { return x.pid === op.alvo; })[0];
    if (!a) return { ok: false, motivo: "Esse personagem não é alvo." };
    var p = participante(estado, a.pid);
    if (!podeControlar(papel, p)) return { ok: false, motivo: "Só quem controla o alvo reage." };
    /* Uma reação só se rola uma vez. Depois de rolada, o que muda os
       dados é o que o livro permite (converter um 6, repetir com ponto de
       Herói) e travar; recusar depois de ver os dados também não vale. */
    if (a.reacao && a.reacao.estado === "rolada") return { ok: false, motivo: "A reação já foi rolada: converta, repita com um ponto de Herói ou trave." };
    if (a.reacao) return { ok: false, motivo: "A reação já foi decidida." };
    if (op.recusar) { a.reacao = { estado: "recusou" }; r.v += 1; concluirSePronta(estado, contexto, r); return { ok: true, resolucao: r }; }
    var bloco = blocoDe(estado, contexto, p);
    var rr = reservaDaReacao(estado, bloco, r, op), atributo = rr.atributo, sub = rr.sub;
    var possiveis = rr.possiveis.concat([{ atributo: rr.padrao }]);
    if (r.acao === "conjurar" || r.acao === "improvisada" || papel.mestre) possiveis = possiveis.concat(M().ATRIBUTOS.map(function (x) { return { atributo: x }; }));
    if (!possiveis.some(function (x) { return x.atributo === atributo; })) return { ok: false, motivo: "Atributo de reação não permitido." };
    if (rr.bloqueio) { a.reacao = { estado: "sem", motivo: "Bloqueado por " + rr.bloqueio }; r.v += 1; concluirSePronta(estado, contexto, r); return { ok: true, resolucao: r }; }
    /* Defender-se com uma proeza que custa um ponto de Herói (Raios
       oculares, p. 45) paga por ela, além dos +2 dados. Quem não tem
       pontos de Herói (personagens do mestre) fica a critério dele. */
    var efeitos = {}, dadosPH = 0, tid = turnoDe(estado, p.id, r), usos = [];
    if (sub && sub.custoPH && M().TIPOS[M().tipoValido(bloco.tipo)].ph) usos.push({ finalidade: "proeza", detalhe: sub.proeza });
    else if (sub && sub.custoPH && !papel.mestre) return { ok: false, motivo: sub.texto + ": quem não tem pontos de Herói depende do mestre." };
    if (op.gastarPH || op.comprarComXP) { usos.push({ finalidade: "dados" }); dadosPH = R().temProeza(bloco, "apaixonado") ? 3 : 2; }
    for (var u = 0, emMao = bloco.estado.ph; u < usos.length; u++) {
      var comXP = !!op.comprarComXP && (usos[u].finalidade === "dados" || emMao < 1);
      if (!comXP && emMao < 1) return { ok: false, motivo: usos.length > 1 ? "São 2 pontos de Herói (a proeza e os dados), e só há " + bloco.estado.ph + "." : "Pontos de Herói insuficientes." };
      var pgA = pagarPH(bloco, usos[u], tid, comXP);
      if (!pgA.ok) return { ok: false, motivo: pgA.motivo };
      if (!comXP) emMao -= 1;
      efeitos[p.id] = lista(efeitos[p.id]).concat(pgA.efeitos);
    }
    var reserva = dadosPH ? reservaDaReacao(estado, bloco, r, Object.assign({}, op, { dadosDePH: dadosPH })).reserva : rr.reserva;
    var rol;
    try { rol = M().novaRolagem({ dados: reserva.dados, limiar: reserva.limiar, automaticos: reserva.automaticos, paraBaixo: reserva.paraBaixo }, rolar, op.faces || null); }
    catch (e) { return { ok: false, motivo: e.message }; }
    a.reacao = { estado: "rolada", atributo: atributo, reserva: reserva, rolagem: rol, autor: texto(papel.usuario, 120), externa: !!op.faces, phGastos: usos };
    r.v += 1;
    return seguirReacao(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, efeitos: efeitos, rolou: [rolouDe(p.id, rol, "Reação a " + r.nome, r.oculta || p.oculto)] }, { ph: pontosEm(efeitos[p.id]) });
  }
  /* A reação rolada sem nada para converter nem repetir se confirma sozinha. */
  function seguirReacao(estado, contexto, op, papel, rolar, res, gasto) {
    var r = res.resolucao, a = r.alvos.filter(function (x) { return x.pid === op.alvo; })[0];
    if (!op.seguir || !res.ok || !a || !a.reacao || a.reacao.estado !== "rolada") return res;
    if (!haEscolhaEm(estado, blocoDe(estado, contexto, participante(estado, a.pid)), a.reacao.rolagem, a.pid, r, gasto)) mexerNaReacao(estado, contexto, { tipo: "travarReacao", resolucao: r.id, alvo: a.pid }, papel, rolar);
    return res;
  }

  /* O defensor converte 6 (opcional) e trava a reação. Valente: os
     automáticos da reação podem anular magníficos. */
  function mexerNaReacao(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r || r.estado !== "reacoes") return { ok: false, motivo: "Não é hora de mexer na reação." };
    var a = r.alvos.filter(function (x) { return x.pid === op.alvo; })[0];
    if (!a || !a.reacao || a.reacao.estado !== "rolada") return { ok: false, motivo: "Reação não está aberta." };
    var p = participante(estado, a.pid);
    if (!podeControlar(papel, p)) return { ok: false, motivo: "Só quem controla o alvo decide." };
    if (op.tipo === "converter") {
      var c = M().converter(a.reacao.rolagem, op.dado, rolar, op.face);
      if (!c.ok) return c;
      a.reacao.rolagem = c.rolagem; r.v += 1;
      return seguirReacao(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, rolou: [rolouDe(p.id, a.reacao.rolagem, "Reação a " + r.nome + " (6 convertido)", r.oculta || p.oculto)] });
    }
    if (op.tipo === "repetir") {
      var bR = blocoDe(estado, contexto, p);
      var pgRR = pagarPH(bR, { finalidade: "repetir" }, turnoDe(estado, p.id, r), !!op.comprarComXP);
      if (!pgRR.ok) return { ok: false, motivo: pgRR.motivo };
      var rep = M().repetir(a.reacao.rolagem, op.dados, rolar, "ph", a.reacao.externa ? op.faces : null);
      if (!rep.ok) return { ok: false, motivo: rep.motivo };
      a.reacao.rolagem = rep.rolagem; r.v += 1;
      a.reacao.phGastos = lista(a.reacao.phGastos).concat([{ finalidade: "repetir", comXP: pgRR.comXP }]);
      var efR = {}; efR[p.id] = pgRR.efeitos;
      return seguirReacao(estado, contexto, op, papel, rolar, { ok: true, resolucao: r, efeitos: efR, rolou: [rolouDe(p.id, a.reacao.rolagem, "Reação a " + r.nome + " (repetição)", r.oculta || p.oculto)] }, { ph: pontosEm(pgRR.efeitos), repetiu: true });
    }
    if (op.tipo === "travarReacao") {
      var ct = M().contar(a.reacao.rolagem);
      var comoM = lista(a.reacao.reserva.efeitosConsiderados).some(function (it) { return it.efeito && it.efeito.comoMagnifico && (it.efeito.aplicacao !== "condicional" || it.ativo); });
      if (comoM && ct.automaticos) { var n = Math.min(ct.automaticos, ct.normais); ct.normais -= n; ct.magnificos += n; }
      a.reacao.contagem = ct; a.reacao.estado = "travada"; r.v += 1;
      concluirSePronta(estado, contexto, r);
      return { ok: true, resolucao: r };
    }
    return { ok: false, motivo: "Operação de reação desconhecida." };
  }

  /* ------------------------------------------------------------------
     Magníficos: opções, destinatários e destinação
     ------------------------------------------------------------------
     Opção GLOBAL: o benefício é do autor, de gente escolhida à parte ou
     da conta do teste (custo da magia). Num teste com vários alvos o
     mesmo magnífico aparece em cada alvo — por isso a opção global se
     destina UMA vez (alocacoesGlobais), e o que ela usa sai do que cada
     alvo ainda pode destinar. */
  function opcoesDeMagnificos(r, bloco) {
    var acao = acaoDaResolucao(r), out = [], base = efeitoBaseDe(r, bloco);
    var em = r.magia && r.magia.efeitoMagia;
    /* Preparar poção usa a dificuldade de cozinhar, mas não serve um
       prato: os magníficos dela só abatem o custo (p. 90). */
    if (!r.preparaPocao) lista(acao && acao.magnificos).forEach(function (o, i) { out.push(Object.assign({ chave: "acao:" + i }, o)); });
    if (em && em.tipo === "acao") lista((acaoDe(em.acao) || {}).magnificos).forEach(function (o, i) { out.push(Object.assign({ chave: "magia-acao:" + i, imitada: em.acao }, o)); });
    if (!r.preparaPocao) R().proezasAtivas(bloco || {}).forEach(function (p) {
      var d = R().defProeza(bloco, p.chave), mg = d && d.magnificos;
      if (!mg) return;
      var acoes = Array.isArray(mg.acao) ? mg.acao : [mg.acao];
      if (acoes.indexOf(r.acao) < 0) return;
      /* A que acrescenta algo ao sucesso só vale com o atributo dela. */
      if (d.noSucesso && r.atributo !== d.atributo) return;
      lista(mg.opcoes).forEach(function (o, i) { out.push(Object.assign({ chave: "proeza:" + p.chave + ":" + i, proeza: d.nome }, o)); });
    });
    if (r.acao === "conjurar") {
      out.push({ chave: "magia:custo", custo: 1, texto: "Reduzir em 1 o custo de saúde", repetivel: true, efeito: { custoMagia: -1 } });
      var esc = (K().ESCOLA_POR_CHAVE || {})[r.magia && r.magia.escola];
      if (esc && r.magia.nivel >= 1) out.push({ chave: "magia:estado", custo: 1, texto: "Estado da escola no alvo (" + esc.estados.join(", ") + ")", grupo: "estadoEscola", efeito: { estado: { escolha: esc.estados, duracao: { tipo: "turnos", restante: 1 } } } });
    }
    if (r.preparaPocao) out.push({ chave: "pocao:custo", custo: 1, texto: "Reduzir em 1 o custo de saúde da preparação", repetivel: true, efeito: { custoMagia: -1 } });
    out.push({ chave: "narrativo", custo: 1, texto: "Efeito narrativo combinado com o mestre (o mestre pode pedir 2 ou 3)", repetivel: true, efeito: { narrativo: true } });
    out.forEach(function (o) {
      o.destino = destinoDoEfeito(o.efeito, base);
      if (em && em.alvoSi && o.destino === "alvo") o.destino = "si";
      if (o.destino === "teste" || o.destino === "si" || o.destino === "outro" || (o.destino === "mesa" && base.alvo === "si")) o.global = true;
    });
    return out;
  }
  /* Quem uma opção "outro" pode alcançar: os alvos do teste (captores,
     comensais, oponentes) quando ela é sobre eles; senão, os outros
     participantes em cena. O autor só entra onde a opção diz. */
  function candidatosDaOpcao(estado, r, o, papel) {
    var ef = obj(o && o.efeito);
    if (destinoDoEfeito(ef) !== "outro") return [];
    var dos = ef.dosAlvos ? lista(r.alvos).map(function (a) { return a.pid; }) : [];
    if (!dos.length && ef.dosAlvos && r.competicao) {
      var c = competicao(estado, r.competicao);
      dos = c ? c.participantes.map(function (x) { return x.pid; }).filter(function (id) { return id !== r.ator; }) : [];
    }
    return lista(estado.participantes).filter(function (p) {
      if (!p.ativo || !visivelPara(papel, p)) return false;
      if (dos.length) return dos.indexOf(p.id) >= 0;
      return p.id !== r.ator || !!ef.incluiAutor;
    }).map(function (p) { return p.id; });
  }
  /* Quantas pessoas cabem numa opção "outro" (vezes = magníficos nela). */
  function limiteDePessoas(r, o, vezes) {
    var ef = obj(o && o.efeito), n = lista(r.alvos).length;
    if (ef.quantos === "metade") return n ? Math.ceil(n / 2) : 40;
    if (ef.quantos === "todos" || ef.varios) return 40;
    return o.repetivel ? Math.max(1, inteiro(vezes, 1)) : 1;
  }
  /* Magníficos que cada lado ainda pode destinar. */
  function custoDe(aloc) { return lista(aloc).reduce(function (s, x) { return s + inteiro(x.custo, 1) * Math.max(1, inteiro(x.vezes, 1)); }, 0); }
  function magnificosDisponiveis(r) {
    var g = custoDe(r.alocacoesGlobais), geral = resultadoDoTeste(r);
    var maxGlobal = geral && geral.sucesso ? inteiro(geral.magnificos) - (r.alvos.length ? 0 : custoDe(r.alocacoes)) : 0;
    var porAlvo = {};
    r.alvos.forEach(function (a) { porAlvo[a.pid] = a.resultado && a.resultado.sucesso ? Math.max(0, inteiro(a.resultado.magnificos) - g) : 0; });
    return { global: Math.max(0, maxGlobal - g), globalUsado: g, globalMaximo: maxGlobal, porAlvo: porAlvo };
  }

  function alocar(estado, contexto, op, papel) {
    var r = resolucao(estado, op.resolucao);
    if (!r || r.estado !== "resolvida") return { ok: false, motivo: "A resolução ainda não foi resolvida." };
    if (inteiro(op.v) && inteiro(op.v) !== r.v) return { ok: false, conflito: true, motivo: "A resolução mudou: confira de novo." };
    var ator = participante(estado, r.ator);
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Quem decide os magníficos é quem controla o autor." };
    var global = !!op.global && r.alvos.length > 0;
    var alvo = !global && op.alvo ? r.alvos.filter(function (x) { return x.pid === op.alvo; })[0] : null;
    if (!global && r.alvos.length && !alvo) return { ok: false, motivo: "Escolha o alvo (ou o que vale para o teste inteiro)." };
    var res = alvo ? alvo.resultado : resultadoDoTeste(r);
    if (!res || !res.sucesso) return { ok: false, motivo: "Sem sucesso, não há magníficos para usar." };
    var bloco = blocoDe(estado, contexto, ator);
    var opcoes = opcoesDeMagnificos(r, bloco), base = efeitoBaseDe(r, bloco);
    var aloc = [], usados = 0, grupos = {};
    var erro = "";
    lista(op.alocacoes).forEach(function (x) {
      if (erro) return;
      var o = opcoes.filter(function (y) { return y.chave === x.chave; })[0];
      if (!o) { erro = "Opção de magnífico inválida."; return; }
      if (r.alvos.length && !!o.global !== global) { erro = global ? o.texto + " é para um alvo: destine no alvo." : o.texto + " vale para o teste inteiro: destine uma vez, em “Para o teste inteiro”."; return; }
      var vezes = Math.max(1, inteiro(x.vezes, 1));
      if (!o.repetivel && vezes > 1) { erro = o.texto + " só uma vez."; return; }
      if (o.max && vezes > o.max) { erro = o.texto + ": no máximo " + o.max + "."; return; }
      var g = o.grupo ? o.grupo + ":" + texto(x.escolha, 30) : null;
      if (g && grupos[g]) { erro = "Opções do mesmo grupo não se combinam."; return; }
      if (g) grupos[g] = true;
      if (o.efeito && o.efeito.estado && o.efeito.estado.escolha && o.efeito.estado.escolha.indexOf(x.escolha) < 0) { erro = "Escolha o estado."; return; }
      if (o.efeito && o.efeito.estado && o.efeito.estado.escolher && !(K().ESTADO_POR_CHAVE || {})[x.escolha]) { erro = "Escolha o estado."; return; }
      var entrada = { chave: o.chave, vezes: vezes, escolha: texto(x.escolha, 40), texto: o.texto, custo: o.custo };
      if (o.destino === "outro" && x.quem != null) {
        /* Uma pessoa por magnífico (repetir a mesma soma turnos); o que
           ficar sem nome é resolvido na mesa. */
        var quem = lista(x.quem).map(function (id) { return texto(id, 60); }).filter(Boolean);
        var pode = candidatosDaOpcao(estado, r, o, papel);
        if (quem.some(function (id) { return pode.indexOf(id) < 0; })) { erro = o.texto + ": quem você escolheu não está mais disponível. Escolha de novo."; return; }
        if (!o.repetivel) quem = quem.filter(function (id, i) { return quem.indexOf(id) === i; });
        var max = limiteDePessoas(r, o, vezes);
        if (quem.length > max) { erro = o.texto + ": no máximo " + max + (max === 1 ? " pessoa." : " pessoas."); return; }
        entrada.quem = quem;
      }
      usados += o.custo * vezes;
      aloc.push(entrada);
    });
    /* Aumentar um estado que ninguém deu não faz nada: avisa antes. */
    if (!erro) aloc.forEach(function (x) {
      var o = opcoes.filter(function (y) { return y.chave === x.chave; })[0], de = o.efeito && o.efeito.de;
      if (!de || (base.estado && base.estado.chave === de)) return;
      if (!aloc.some(function (z) { var oz = opcoes.filter(function (y) { return y.chave === z.chave; })[0]; return oz.efeito && oz.efeito.estado && oz.efeito.estado.chave === de; })) erro = "“" + o.texto + "” só vale junto com o estado " + M().defEstado(de).nome.toLowerCase() + ": escolha também quanto ele dura.";
    });
    if (erro) return { ok: false, motivo: erro };
    var disp = magnificosDisponiveis(r);
    if (global) {
      if (usados > disp.globalMaximo) return { ok: false, motivo: "Magníficos insuficientes para o teste inteiro: " + usados + " de " + disp.globalMaximo + "." };
      var estoura = r.alvos.filter(function (a) { return a.resultado && a.resultado.sucesso && custoDe(a.alocacoes) > Math.max(0, inteiro(a.resultado.magnificos) - usados); })[0];
      if (estoura) return { ok: false, motivo: "Esses magníficos já estão destinados no alvo " + ((participante(estado, estoura.pid) || {}).nome || "?") + ": libere lá primeiro." };
      r.alocacoesGlobais = aloc;
    } else {
      var limite = alvo ? disp.porAlvo[alvo.pid] : inteiro(res.magnificos);
      if (usados > limite) return { ok: false, motivo: "Magníficos insuficientes: " + usados + " de " + limite + (disp.globalUsado && alvo ? " (" + disp.globalUsado + " já foram para o teste inteiro)" : "") + "." };
      if (alvo) alvo.alocacoes = aloc; else r.alocacoes = aloc;
    }
    r.v += 1;
    return { ok: true, resolucao: r };
  }

  /* Todos os destinos de uma vez, junto do «Aplicar»: ou tudo vale, ou
     nada muda (sem um "guardou metade" quando a rede cai no meio).
     pedidos: [{ global | alvo | (nada: teste sem alvos), alocacoes }]. */
  function alocarTudo(estado, contexto, r, pedidos, papel) {
    r.alocacoes = []; r.alocacoesGlobais = []; r.alvos.forEach(function (a) { a.alocacoes = []; });
    var falha = null;
    lista(pedidos).slice(0, 60).forEach(function (x) {
      x = obj(x);
      if (falha || !lista(x.alocacoes).length) return;
      var z = alocar(estado, contexto, { resolucao: r.id, global: !!x.global, alvo: x.alvo, alocacoes: x.alocacoes }, papel);
      if (!z.ok) falha = { ok: false, refazerMagnificos: true, motivo: z.motivo };
    });
    return falha;
  }

  /* Quem recebe, decidido depois: um teste feito sem alvo registrado
     ganha alvos, e quem pode reagir reage a partir daí. Nunca troca um
     alvo por outro — um alvo que saiu não vira o próximo da fila. */
  function definirAlvos(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (inteiro(op.v) && inteiro(op.v) !== r.v) return { ok: false, conflito: true, motivo: "A resolução mudou: confira de novo." };
    if (["preparada", "rolada", "resolvida"].indexOf(r.estado) < 0) return { ok: false, motivo: "Este teste não espera mais um destinatário." };
    if (r.alvos.length) return { ok: false, motivo: "Este teste já tem alvos: cancele e refaça para mudar quem recebe." };
    if (r.competicao) return { ok: false, motivo: "Na competição, cada um testa contra a própria dificuldade, sem alvos." };
    var ator = participante(estado, r.ator);
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Só quem controla o autor escolhe quem recebe." };
    var bloco = blocoDe(estado, contexto, ator);
    if (!bloco) return { ok: false, motivo: "Participante sem ficha." };
    var ids = lista(op.alvos).map(function (id) { return texto(id, 60); }).filter(function (id, i, l) { return !!id && l.indexOf(id) === i; });
    if (!ids.length) return { ok: false, motivo: "Escolha quem recebe." };
    var fora = alvosForaDaMesa(estado, ids, papel);
    if (fora) return { ok: false, alvoAusente: true, motivo: fora };
    if (ids.indexOf(ator.id) >= 0 && !papel.mestre) { var s = podeEmSi(r, bloco); if (!s.ok) return { ok: false, motivo: s.motivo }; }
    var em = r.magia && r.magia.efeitoMagia;
    if (em && em.alvoSi) return { ok: false, motivo: "Um encantamento em si mesmo não tem alvos." };
    if (em && ids.length > em.maxAlvos) return { ok: false, motivo: "Este encantamento alcança " + em.maxAlvos + (em.maxAlvos === 1 ? " alvo." : " alvos.") };
    if ((r.acao === "atacar" || r.acao === "lancar") && controlaAreas(estado) && !papel.mestre) return { ok: false, motivo: "Com as áreas ligadas, a distância muda a dificuldade: cancele e refaça o teste com o alvo (ou peça ao mestre)." };
    var estava = r.estado, falta = estava === "resolvida" ? faltaDoRebelde(estado, contexto, r, ids, op) : null;
    if (falta) return falta;
    r.alvos = ids.map(function (id) { return { pid: id, reacao: null, resultado: null, alocacoes: [], aplicado: false, classe: participante(estado, id).classe }; });
    r.alocacoes = []; r.alocacoesGlobais = []; r.v += 1;
    registrar(estado, ator.nome + " escolhe quem recebe " + r.nome + ": " + ids.map(function (id) { return participante(estado, id).nome; }).join(", ") + (estava === "preparada" ? "." : " (depois da rolagem)."), { resolucao: r.id, publico: ehPublica(estado, r) });
    if (estava !== "resolvida") return { ok: true, resolucao: r };
    r.resultadoGeral = null; r.estado = "rolada";
    return travar(estado, contexto, { resolucao: r.id, facesRebelde: op.facesRebelde, seguir: op.seguir }, papel, rolar);
  }

  /* Efeitos de uma resolução resolvida, por participante. O que não tem
     ficha para receber volta em `manuais`: a mesa resolve. */
  function efeitosDaResolucao(estado, contexto, r, op) {
    var porPid = {}, manuais = [], avisosDe = {}, acao = acaoDaResolucao(r);
    function add(pid, e) { (porPid[pid] = porPid[pid] || []).push(e); }
    function avisar(pid, t) { (avisosDe[pid] = avisosDe[pid] || []).push(t); }
    function naMesa(t, antes) { if (t && manuais.indexOf(t) < 0) { if (antes) manuais.unshift(t); else manuais.push(t); } }
    var ator = participante(estado, r.ator), blocoAtor = blocoDe(estado, contexto, ator);
    if (!blocoAtor) return { ok: false, estrutural: true, motivo: "O autor não está mais na mesa: nada foi aplicado." };
    /* O que o teste usava continua aí? (outra aba, outra conta) */
    if (r.pocao) {
      var pdA = pocaoDisponivel(estado, blocoAtor, r.pocao.item, r.id);
      if (!pdA.ok || assinaturaDaPocao(pdA.item) !== r.pocao.assinatura) return { ok: false, estrutural: true, motivo: "A poção deste teste não está mais disponível (usada, removida ou trocada): nada foi aplicado. Cancele o teste." };
    } else if (r.acao === "conjurar") {
      var dm = R().derivados(blocoAtor).magia;
      if (!dm.mago || blocoAtor.magia.escola !== r.magia.escola) return { ok: false, estrutural: true, motivo: "A ficha do mago mudou (proeza Mago ou escola) depois da rolagem: nada foi aplicado. Cancele o teste." };
      if (!dm.focoDisponivel && !r.forcadaPeloMestre) return { ok: false, estrutural: true, motivo: "O mago ficou sem o foco depois da rolagem: nada foi aplicado. Cancele o teste." };
    }
    var base = efeitoBaseDe(r, blocoAtor);
    var opcoes = opcoesDeMagnificos(r, blocoAtor);
    var multMagia = r.magia && r.magia.efeitoMagia ? Math.max(1, inteiro(r.magia.efeitoMagia.multiplicador, 1)) : 1;
    function optDe(chave) { return opcoes.filter(function (o) { return o.chave === chave; })[0]; }
    /* Um magnífico posto numa opção que a ficha não oferece mais (a proeza
       saiu) não some calado: a pessoa redestina. */
    var perdido = lista(r.alocacoes).concat(lista(r.alocacoesGlobais)).concat(r.alvos.reduce(function (l, a) { return l.concat(lista(a.alocacoes)); }, [])).filter(function (x) { return !optDe(x.chave); })[0];
    if (perdido) return { ok: false, refazerMagnificos: true, motivo: "“" + (perdido.texto || "Um uso dos magníficos") + "” não está mais disponível (a proeza saiu da ficha): escolha de novo o que fazer com os magníficos." };
    /* Preciso (p. 37): ignorar Duro e Resistente custa 1 ponto de Herói. */
    if (op.precisoComPH) {
      if (!R().temProeza(blocoAtor, "preciso")) return { ok: false, motivo: "Sem a proeza Preciso." };
      var pgP = pagarPH(blocoAtor, { finalidade: "proeza", detalhe: "preciso" }, turnoDe(estado, ator.id, r), !!op.precisoComXP);
      if (!pgP.ok) return { ok: false, motivo: pgP.motivo };
      pgP.efeitos.forEach(function (x) { add(ator.id, x); });
    }

    /* Quem um estado cita (medo de quem, impressionado com quem...). */
    function parametroDe(chave, pedido) {
      if (pedido === "ator") return ator.nome;
      if (pedido === "tarefa") return texto(op.tarefa, 80);
      if (pedido) return texto(pedido, 80);
      var cita = M().defEstado(chave).parametro;
      return ["fonte", "personagem", "captor"].indexOf(cita) >= 0 ? ator.nome : cita === "tarefa" ? texto(op.tarefa, 80) : "";
    }
    /* est: a declaração; aloc: a lista em que os ajustes dele foram
       destinados (duração, turnos, intensidade); extra: turnos a mais por
       magnífico repetido na mesma pessoa. */
    function montarEstado(est, pid, aloc, o) {
      o = o || {};
      var dur = est.duracao, intens = inteiro(o.intensidade), turnos = inteiro(o.turnos);
      var troca = obj(op.trocaEstado), chave = troca[est.chave] || est.chave;
      lista(aloc).forEach(function (x) {
        var ef = obj((optDe(x.chave) || {}).efeito);
        if (ef.estado) return;
        if (ef.de ? ef.de === est.chave : o.doSucesso) {
          if (ef.duracao) dur = ef.duracao;
          if (ef.intensidade) intens += ef.intensidade * x.vezes;
          if (ef.turnos) turnos += ef.turnos * x.vezes;
        }
      });
      /* Proeza que reforça o estado da ação (Estratégia: +1 no inspirado). */
      if (o.doSucesso) R().proezasAtivas(blocoAtor).forEach(function (p) {
        var d = R().defProeza(blocoAtor, p.chave), pi = d && d.intensidade;
        if (pi && pi.acao === r.acao && r.atributo === d.atributo) intens += inteiro(pi.valor);
      });
      if (turnos && dur.tipo === "turnos") dur = { tipo: "turnos", restante: dur.restante + turnos };
      return { chave: chave, parametro: parametroDe(chave, est.parametro), duracao: copiar(dur), intensidade: Math.min(9, intens), origem: (o.origem || r.nome) + " de " + ator.nome, magico: r.acao === "conjurar",
        turnoAplicado: o.cenaSeguinte ? M().CENA_SEGUINTE : pid && estado.tempo.vez === pid ? estado.tempo.turnoId : null };
    }
    /* O efeito do sucesso vem primeiro; os magníficos, em seguida. */
    var fila = [];
    function depois(pid, e) { fila.push([pid, e]); }
    function descarregar() { fila.forEach(function (x) { add(x[0], x[1]); }); fila = []; }
    /* fora: o que foi comprado para um alvo que não está na mesa. */
    function novaConta(fora) { return { mag: 0, cura: 0, marcador: 0, ignorar: 0, cenas: 0, usos: 0, item: null, fora: fora ? null : novaConta(true) }; }

    /* Os magníficos de uma lista. pid: o alvo dela (nulo na lista do teste
       inteiro e no teste sem alvos). conta: o que se soma ao efeito. */
    function aplicarOpcoes(aloc, pid, conta) {
      lista(aloc).forEach(function (x) {
        var o = optDe(x.chave), ef = obj(o.efeito), vezes = Math.max(1, inteiro(x.vezes, 1)), quem = [];
        var destino = o.destino;
        if (destino === "mesa") { naMesa((pid ? nomeDe(estado, pid) + " — " : "") + o.texto + (vezes > 1 ? " (×" + vezes + ")" : "")); return; }
        if (destino === "teste") return;                                     /* o custo da magia, contado à parte */
        if (destino === "si") quem = [{ pid: ator.id, vezes: vezes }];
        else if (destino === "alvo") {
          if (pid) quem = [{ pid: pid, vezes: vezes }];
          else {
            /* Guardada no teste inteiro por uma versão anterior: só anda
               sozinha se há um único alvo vencido. */
            var venc = r.alvos.filter(function (a) { return a.resultado && a.resultado.sucesso; });
            if (venc.length === 1) quem = [{ pid: venc[0].pid, vezes: vezes }];
          }
        } else {
          var ids = ef.quantos === "todos" && r.alvos.length ? r.alvos.filter(function (a) { return a.resultado && a.resultado.sucesso; }).map(function (a) { return a.pid; }) : lista(x.quem);
          ids.forEach(function (id) {
            var ja = quem.filter(function (z) { return z.pid === id; })[0];
            if (ja) ja.vezes += 1; else quem.push({ pid: id, vezes: 1 });
          });
        }
        quem = quem.filter(function (z) {
          var p = participante(estado, z.pid);
          if (p && p.ativo) return true;
          naMesa((p ? p.nome : "Alguém") + " saiu da cena: “" + o.texto + "” fica para a mesa.");
          return false;
        });
        /* Magníficos sem nome: a mesa diz em quem. */
        var usadas = destino === "outro" && o.repetivel ? quem.reduce(function (s, z) { return s + z.vezes; }, 0) : quem.length ? vezes : 0;
        var sobra = destino === "outro" && lista(x.quem).length && !o.repetivel ? 0 : Math.max(0, vezes - usadas);

        var soma = destino === "alvo" && !pid ? conta.fora : conta;
        if (ef.dano) { soma.mag += ef.dano * vezes * multMagia; return; }
        if (ef.cura) { soma.cura += ef.cura * vezes * multMagia; return; }
        if (ef.marcador) conta.marcador += inteiro(ef.marcador.dificuldade) * vezes;
        if (ef.ignorarDano) conta.ignorar += ef.ignorarDano * vezes;
        if (ef.cenas) conta.cenas += ef.cenas * vezes;
        if (ef.usos) conta.usos += ef.usos * vezes;
        if (ef.item) {
          conta.item = conta.item || { bonus: 0, automaticos: 0, proezas: [] };
          conta.item.bonus = Math.max(conta.item.bonus, inteiro(ef.item.bonus));
          conta.item.automaticos += inteiro(ef.item.automaticos) * vezes;
          if (ef.item.proeza) conta.item.proezas.push(ef.item.proeza);
        }
        if (ef.remover) {
          quem.forEach(function (z) { depois(z.pid, { tipo: "removerEstado", chaves: ef.remover, magico: !!ef.magico, ate: ef.ate }); });
          if (sobra) naMesa("Quem recebe deixa de estar " + nomesDeEstados(ef.remover, " ou ") + (ef.magico ? " por magia" : "") + ".");
        }
        if (ef.estado) {
          var est = Object.assign({}, ef.estado, { chave: ef.estado.chave || x.escolha });
          var ajuste = function (n) {
            return { cenaSeguinte: ef.cenaSeguinte, origem: o.proeza || r.nome,
              turnos: ef.porVez === "intensidade" || !o.repetivel ? 0 : n - 1, intensidade: ef.porVez === "intensidade" ? n - 1 : 0 };
          };
          quem.forEach(function (z) { depois(z.pid, { tipo: "estado", estado: montarEstado(est, z.pid, aloc, ajuste(z.vezes)) }); });
          if (sobra) {
            var txt = estadoEmTexto(montarEstado(est, null, aloc, ajuste(destino === "outro" ? 1 : sobra)));
            naMesa(destino !== "outro" ? "Quem recebe fica " + txt + "."
              : ef.quantos === "metade" ? "Metade de quem comeu fica " + txt + "."
              : ef.quantos === "todos" ? "Quem comeu fica " + txt + "."
              : ef.varios ? "Quem a mesa apontar fica " + txt + "."
              : (sobra === 1 ? "Uma pessoa à escolha da mesa fica " : sobra + " pessoas à escolha da mesa (ou turnos a mais na mesma) ficam ") + txt + ".");
          }
        }
      });
    }

    function composicao(pid, basico, conta) {
      var b = pid ? blocoDe(estado, contexto, participante(estado, pid)) : null;
      if (pid && !b) return null;
      var bonus = [];
      if (basico) {
        /* Objeto pesado, Letal, furioso: somam a um ATAQUE que acertou,
           nunca ao dano que vem só de um magnífico (empurrar, cair em cima). */
        var dObj = lista(acao && acao.dificuldades).filter(function (d) { return d.valor === r.dificuldade && d.dano; })[0];
        if (dObj) bonus.push({ texto: "Objeto pesado", valor: dObj.dano });
        R().efeitosAtivos(blocoAtor).forEach(function (it) {
          if (it.efeito.tipo !== "dano") return;
          if (lista(it.efeito.acoes).indexOf(r.acao) < 0) return;
          var ativo = obj(r.ativos)[it.id] != null ? !!r.ativos[it.id] : !!it.efeito.padrao || it.efeito.aplicacao !== "condicional";
          if (ativo) bonus.push({ texto: it.texto, valor: inteiro(it.efeito.valor) });
        });
      }
      var ign = { ignoraArmadura: R().temProeza(blocoAtor, "preciso"), acao: r.acao, magico: r.acao === "conjurar", ignoraProezas: op.precisoComPH ? ["duro", "resistente"] : [], tipoEspecificado: op.tipoEspecificado, contundente: !!op.contundente };
      return M().composicaoDoDano({ basico: basico, magnificos: conta.mag, bonus: bonus, dobra: pid && op.dobra && op.dobra[pid] ? "Elemento oposto (dobro)" : null, protecoes: b ? R().protecoes(b, ign) : [] });
    }

    var comp = {}, linhas = [];
    var opcional = opcionalDaResolucao(r, base, op);
    /* O efeito do sucesso (com os magníficos somados) numa pessoa; pid
       nulo: alguém que não está na mesa digital, então vira texto. */
    function sucessoEm(pid, aloc, conta) {
      var p = pid ? participante(estado, pid) : null, nome = p ? p.nome : "", fora = [];
      if (base.dano || conta.mag) {
        var c = composicao(pid, inteiro(base.dano), conta);
        if (pid) comp[pid] = c;
        if (pid && c) {
          if (c.efetivo > 0) add(pid, { tipo: "dano", niveis: c.efetivo, composicao: { bruto: c.bruto, efetivo: c.efetivo, linhas: c.linhas, protecao: c.protecao }, especial: !!op.danoEspecial });
          else if (c.bruto > 0) avisar(pid, "não sofre dano: " + (c.protecao ? c.protecao.texto + " segurou tudo (" + emNiveis(c.bruto) + ")" : "nada passou"));
        } else {
          var bruto = pid ? composicao(null, inteiro(base.dano), conta).bruto : c.bruto;
          /* Está na mesa, mas esta tela não tem a ficha: o dano chega a
             ele (o servidor faz a conta), não vira tarefa da mesa. */
          if (bruto && pid) add(pid, { tipo: "dano", niveis: bruto, semProtecao: true });
          else if (bruto) fora.push("sofre " + emNiveis(bruto) + " de dano, menos a proteção que tiver");
        }
      }
      if (base.cura || conta.cura) { var n = inteiro(base.cura) + conta.cura; if (pid) add(pid, { tipo: "cura", niveis: n }); else fora.push("recupera " + emNiveis(n) + " de saúde"); }
      if (base.estado && base.estado.chave) {
        if (opcional && !opcional.ligado) { if (opcional.senao) naMesa((nome || (base.alvo === "si" ? ator.nome : "Quem você espreita")) + ": " + opcional.senao + "."); }
        else {
          var bA = pid ? blocoDe(estado, contexto, p) : null;
          var evolui = base.evolui && lista(bA && bA.estado.estados).filter(function (e) { return e.chave === base.evolui.de && M().chaveDe(e.parametro) === M().chaveDe(ator.nome); })[0];
          var est = montarEstado(base.estado, pid, aloc, { doSucesso: true, cenaSeguinte: base.cenaSeguinte });
          if (evolui) { est.chave = base.evolui.para; est.duracao = evolui.duracao; }
          if (pid) add(pid, { tipo: "estado", estado: est }); else fora.push("fica " + estadoEmTexto(est));
        }
      } else if (base.estado && base.estado.escolher) {
        /* Cantar: o mestre diz, para cada ouvinte, o estado que sai e o que
           entra (p. 99); sem escolha, fica para a mesa. */
        var esc = pid ? obj(obj(op.porAlvo)[pid]) : {}, algo = false;
        if (esc.remover) { add(pid, { tipo: "removerEstado", id: texto(esc.remover, 80) }); algo = true; }
        if (esc.estado && (K().ESTADO_POR_CHAVE || {})[esc.estado]) { add(pid, { tipo: "estado", estado: montarEstado({ chave: esc.estado, duracao: base.estado.duracao }, pid, [], { cenaSeguinte: base.cenaSeguinte }) }); algo = true; }
        if (!algo) naMesa((nome || "Quem ouviu") + ": o mestre decide o estado que ganha ou troca (vale na cena seguinte).");
      }
      if (Array.isArray(base.remover)) {
        var chaves = base.remover;
        if (base.removerUm && pid) {
          var tem = lista(blocoDe(estado, contexto, p) && blocoDe(estado, contexto, p).estado.estados).map(function (e) { return e.chave; }).filter(function (k, i, l) { return base.remover.indexOf(k) >= 0 && l.indexOf(k) === i; });
          if (tem.length > 1 && tem.indexOf(op.removerChave) < 0) faltaEscolher = { campo: "removerChave", opcoes: tem };
          chaves = tem.indexOf(op.removerChave) >= 0 ? [op.removerChave] : tem.length ? [tem[0]] : base.remover;
        }
        if (pid) add(pid, { tipo: "removerEstado", chaves: chaves }); else fora.push("deixa de estar " + nomesDeEstados(chaves, " ou "));
      } else if (base.remover === "escolher") {
        if (op.removerEstado) add(pid || ator.id, { tipo: "removerEstado", id: texto(op.removerEstado, 80) });
        else avisar(ator.id, "nenhum estado foi escolhido para sair");
      }
      if (base.beneficio) {
        var exp = { tipo: base.beneficio.duracao && base.beneficio.duracao.tipo === "historia" ? "historia" : "cena" };
        if (pid) add(pid, { tipo: "proezaTemporaria", chave: base.beneficio.proeza, expira: exp });
        else fora.push("ganha a proeza " + ((R().defProeza(blocoAtor, base.beneficio.proeza) || {}).nome || base.beneficio.proeza) + (exp.tipo === "historia" ? " pela história" : " por uma cena"));
      }
      if (fora.length) naMesa((pid ? nome : base.alvo === "comensais" ? "Quem comeu" : "Quem recebe o efeito") + " " + fora.join("; ") + ".", !pid);   /* o efeito da ação antes dos magníficos */
    }

    function soOsMagnificos(pid, conta) { var guardada = base; base = { alvo: "alvo" }; sucessoEm(pid, [], conta); base = guardada; }

    var faltaEscolher = null;
    r.alvos.forEach(function (a) {
      var pA = participante(estado, a.pid);
      if (!pA || !pA.ativo) { linhas.push((pA ? pA.nome : "Um alvo") + ": saiu da cena — nada aplicado"); return; }
      if (!a.resultado || !a.resultado.sucesso) { if (base.alvo !== "si") linhas.push(pA.nome + ": sem efeito"); return; }
      var conta = novaConta();
      aplicarOpcoes(a.alocacoes, a.pid, conta);
      if (base.alvo !== "si") sucessoEm(a.pid, a.alocacoes, conta);
      else if (conta.mag || conta.cura) {
        /* O efeito é do autor, mas um magnífico alcança o alvo (cair em
           cima de alguém): só o que ele comprou, nada do efeito-base. */
        soOsMagnificos(a.pid, conta);
      }
      descarregar();
    });

    /* Do ponto de vista do autor. */
    var geral = resultadoDoTeste(r), venceu = !!(geral && geral.sucesso);
    var contaA = novaConta(), alocA = r.alvos.length ? r.alocacoesGlobais : r.alocacoes;
    if (venceu) {
      aplicarOpcoes(alocA, null, contaA);
      if (base.alvo === "si") {
        sucessoEm(ator.id, alocA, contaA);
        if (base.marcador) add(ator.id, { tipo: "marcador", marcador: { chave: base.marcador.chave, dificuldade: base.marcador.dificuldade + contaA.marcador, ateTurno: estado.tempo.turnoId } });
        if (base.item) {
          var novoItem = criarItem(contaA);
          if (novoItem.erro) return { ok: false, motivo: novoItem.erro };
          add(ator.id, { tipo: "item", item: novoItem });
        }
        if (base.proezaTemporaria) {
          if (!op.proezaTemporaria) avisar(ator.id, "falta dizer qual proeza (nada entra na ficha sem isso)");
          else add(ator.id, { tipo: "proezaTemporaria", chave: texto(op.proezaTemporaria, 60), expira: base.proezaTemporaria.usos ? { tipo: "cena", usos: base.proezaTemporaria.usos + contaA.usos } : { tipo: "cenas", usos: 2 + contaA.cenas } });
        }
        if (base.danoDaQueda) {
          var dq = Math.max(0, r.dificuldade - contaA.ignorar);
          if (dq) add(ator.id, { tipo: "dano", niveis: dq, composicao: { bruto: dq, efetivo: dq, linhas: [{ texto: "Queda (sucesso reduz 1)", valor: dq }] } });
          else avisar(ator.id, "cai em pé: nenhum dano da queda");
        }
        if (base.veneno && op.veneno) {
          var dv = Math.max(0, r.dificuldade - 1 - contaA.ignorar);
          if (dv) add(ator.id, { tipo: "dano", niveis: dv });
          add(ator.id, { tipo: "removerEstado", chaves: ["doente"] });
        }
        if (contaA.fora.mag || contaA.fora.cura) soOsMagnificos(null, contaA.fora);
      } else if (!r.alvos.length) { contaA.mag += contaA.fora.mag; contaA.cura += contaA.fora.cura; sucessoEm(null, alocA, contaA); }
      descarregar();
      /* Líder (p. 49): quem anima outra pessoa também fica inspirado para
         a mesma ação (o estado-base: os magníficos foram para o outro). */
      var animouOutro = !r.alvos.length || r.alvos.some(function (a) { return a.pid !== ator.id && a.resultado && a.resultado.sucesso; });
      if (r.acao === "animar" && animouOutro) R().proezasAtivas(blocoAtor).forEach(function (p) {
        var d = R().defProeza(blocoAtor, p.chave);
        if (d && d.aoAnimar) add(ator.id, { tipo: "estado", estado: montarEstado({ chave: d.aoAnimar.estado, duracao: { tipo: "turnos", restante: 1 }, parametro: "tarefa" }, ator.id, [], { origem: d.nome }) });
      });
    }
    if (faltaEscolher) return { ok: false, faltaEscolher: faltaEscolher, motivo: "Escolha de qual estado se livra: " + nomesDeEstados(faltaEscolher.opcoes, " ou ") + "." };

    function criarItem(conta) {
      var x = conta.item || { bonus: 0, automaticos: 0, proezas: [] };
      var it = { nome: texto(op.nomeDoItem, 120) || "Objeto de " + r.nome, tipo: "temporario", origem: "acao", acoes: lista(op.acoesDoItem),
        bonus: x.bonus || inteiro(base.item.bonus), automaticos: Math.min(3, inteiro(base.item.automaticos) + x.automaticos),
        expira: base.item.duracao && base.item.duracao.tipo === "cena" ? { tipo: "cena" } : null };
      if (!x.proezas.length) return it;
      var pedida = x.proezas[0], ch = texto(op.proezaDoItem, 60), d = ch ? R().defProeza(blocoAtor, ch) : null;
      if (!d) { avisar(ator.id, "o objeto dá uma proeza " + ({ normal: "normal", poderosa: "poderosa", magica: "mágica", "magica-poderosa": "mágica poderosa" }[pedida] || "") + ": falta dizer qual"); return it; }
      var serve = proezaServe(d, pedida, !!base.item.invento);
      if (serve) return { erro: serve };
      it.proeza = d.chave;
      return it;
    }

    /* Falha com consequência para o autor (cair, segurar, engolir veneno). */
    if (!venceu && acao && acao.falha && op.aplicarFalha) {
      if (acao.falha.danoDaQueda) add(ator.id, { tipo: "dano", niveis: r.dificuldade + 1 });
      else if (acao.falha.dano) add(ator.id, { tipo: "dano", niveis: acao.falha.dano });
      if (r.acao === "engolir" && op.veneno) { add(ator.id, { tipo: "dano", niveis: r.dificuldade }); add(ator.id, { tipo: "estado", estado: { chave: "doente", duracao: { tipo: "cena" }, origem: "Veneno" } }); }
      else if (lista(acao.falha.estados).indexOf(op.estadoDaFalha) >= 0) add(ator.id, { tipo: "estado", estado: montarEstado({ chave: op.estadoDaFalha, duracao: acao.falha.duracao || { tipo: "cena" } }, ator.id, []) });
    }
    /* Magia: custo de saúde para quem conjura (não para quem bebe a
       poção de outro: ele paga também — p. 90). */
    if (r.acao === "conjurar" || r.preparaPocao) {
      if (venceu) {
        /* O custo é um só: conta o que foi destinado ao teste inteiro (ou,
           sem alvos, ao resultado geral) — nunca a soma dos alvos. */
        var mCusto = 0;
        lista(alocA).forEach(function (x) { if (x.chave === "magia:custo" || x.chave === "pocao:custo") mCusto += Math.max(1, inteiro(x.vezes, 1)); });
        var nivel = r.preparaPocao ? r.preparaPocao.nivel : r.magia.nivel;
        var custo = M().custoDoEncantamento(nivel, mCusto, !!(op.pagarComPH || op.comprarComXP));
        if (op.pagarComPH || op.comprarComXP) {
          var pgE = pagarPH(blocoAtor, { finalidade: "encantamento" }, turnoDe(estado, ator.id, r), !!op.comprarComXP);
          if (!pgE.ok) return { ok: false, motivo: pgE.motivo };
          pgE.efeitos.forEach(function (x) { add(ator.id, x); });
        }
        if (custo) {
          var livres = R().capacidade(blocoAtor).total - blocoAtor.estado.dano;
          if (custo > livres && !op.escolhaCusto) return { ok: false, precisaEscolha: true, motivo: "Saúde insuficiente para o custo (" + custo + "): falhar sem custo ou executar e ficar inconsciente." };
          if (custo > livres && op.escolhaCusto === "falhar") return { ok: true, porPid: {}, falhouPorCusto: true, linhas: ["O encantamento falhou sem custo (saúde insuficiente)."], manuais: [], avisosDe: {} };
          add(ator.id, { tipo: "custo", niveis: custo, escolha: op.escolhaCusto || null });
        }
        if (r.pocao) add(ator.id, { tipo: "consumir", item: r.pocao.item });
        if (r.preparaPocao) add(ator.id, { tipo: "item", item: { nome: r.preparaPocao.nome || "Poção", tipo: "pocao", pocao: { nome: r.preparaPocao.nome, escola: r.preparaPocao.escola, nivel: r.preparaPocao.nivel, teimosia: R().atributosEfetivos(blocoAtor).teimosia, efeito: r.preparaPocao.efeito, preparador: ator.nome }, origem: "acao" } });
      } else if (r.pocao) {
        add(ator.id, { tipo: "consumir", item: r.pocao.item });
      }
    }
    /* Rei do drama: o teste terminou sem nenhum sucesso. */
    if (r.contagem && r.contagem.total === 0 && R().temProeza(blocoAtor, "rei-do-drama")) add(ator.id, { tipo: "ph", delta: 1 });
    /* Birrento (p. 51) e Insistente (p. 53): quando o autor falha. O
       Birrento sem nenhum sucesso fica furioso obrigatoriamente; com
       algum, só se escolher. O livro não dá a duração do furioso: a
       ficha usa a cena, e quem aplica pode escolher outra da escada. */
    if (!venceu && !r.falhaAutomatica && R().temProeza(blocoAtor, "birrento") && (op.birrento || (r.contagem && r.contagem.total === 0))) {
      add(ator.id, { tipo: "estado", estado: { chave: "furioso", duracao: duracaoEscolhida(op.duracaoBirrento, { tipo: "cena" }), origem: "Birrento (" + r.nome + ")", turnoAplicado: estado.tempo.vez === ator.id ? estado.tempo.turnoId : null } });
      linhas.push(ator.nome + " fica furioso (Birrento" + (op.birrento ? "" : ": nenhum sucesso") + ").");
    }
    if (!venceu && op.insistente && R().temProeza(blocoAtor, "insistente")) {
      add(ator.id, { tipo: "estado", estado: { chave: "concentrado", parametro: r.nome, duracao: { tipo: "indefinido" }, origem: "Insistente: até conseguir" } });
      linhas.push(ator.nome + " fica concentrado em " + r.nome + " até conseguir (Insistente).");
    }
    return { ok: true, porPid: porPid, composicao: comp, linhas: linhas, manuais: manuais, avisosDe: avisosDe, opcional: opcional };
  }

  /* A condição do livro que só a pessoa sabe (agiu sobre quem espreitava?
     escondeu a si mesma ou um objeto?). Com turnos a mais comprados para o
     estado, ela já disse que sim. */
  function opcionalDaResolucao(r, base, op) {
    var o = obj(base).opcional;
    if (!o) return null;
    var dito = obj(obj(op).opcionais)[o.chave];
    var comprou = r.alvos.some(function (a) { return lista(a.alocacoes).length > 0 && lista(a.alocacoes).some(function (x) { return x.chave !== "narrativo"; }); });
    return { chave: o.chave, texto: o.texto, senao: o.senao || "", ligado: dito == null ? !!o.padrao || comprou : !!dito };
  }
  /* A proeza pedida para o objeto é do tipo que o magnífico compra? */
  function proezaServe(d, pedida, invento) {
    var magica = !!d.magica, poderosa = !!d.poderosa;
    if (invento && magica) return d.nome + " é mágica: um invento não dá proeza mágica (p. 108).";
    if (pedida === "normal" && (poderosa || magica)) return d.nome + " não é uma proeza normal.";
    if (pedida === "poderosa" && (!poderosa || magica)) return d.nome + " não é uma proeza poderosa (sem ser mágica).";
    if (pedida === "magica" && (!magica || poderosa)) return d.nome + " não é uma proeza mágica normal.";
    if (pedida === "magica-poderosa" && (!magica || !poderosa)) return d.nome + " não é uma proeza mágica poderosa.";
    return "";
  }

  function duracaoEscolhida(v, padrao) {
    var d = obj(v);
    var ok = (M().ESCADA_DE_DURACAO || []).some(function (x) { return x.tipo === d.tipo && (x.tipo !== "turnos" || inteiro(x.restante) === inteiro(d.restante)); });
    return ok ? (d.tipo === "turnos" ? { tipo: "turnos", restante: inteiro(d.restante) } : { tipo: d.tipo }) : padrao;
  }

  /* ------------------------------------------------------------------
     O que mudou, em palavras
     ------------------------------------------------------------------
     A prévia, o resultado e o histórico saem DAQUI: os efeitos rodam
     numa cópia de cada ficha e o texto conta o que a conta fez (cura
     limitada, proteção, estado ignorado...). Uma frase por efeito:
       { texto, publico, nada }  publico: a versão sem os números de quem
       o mestre não deixa à vista; nada: a ficha não muda com isso. */
  function emNiveis(n) { n = inteiro(n); return n + (n === 1 ? " nível" : " níveis"); }
  function nomesDeEstados(chaves, juncao) { return lista(chaves).map(function (k) { return M().defEstado(k).nome.toLowerCase(); }).join(juncao || ", "); }
  function porQuanto(d, seguinte) {
    d = obj(d);
    if (d.tipo === "turnos") { var n = Math.max(1, inteiro(d.restante, 1)); return " por " + n + (n === 1 ? " turno" : " turnos") + (seguinte ? " da próxima cena" : ""); }
    if (d.tipo === "cena") return seguinte ? " até o fim da próxima cena" : " até o fim da cena";
    if (d.tipo === "historia") return " até o fim da história";
    return " até alguém tirar";
  }
  /* "aturdido por 1 turno", "impressionado (com Finn) por 3 turnos" */
  function estadoEmTexto(e) {
    var def = M().defEstado(e.chave), cita = e.parametro ? ({ fonte: "medo de ", personagem: "com ", captor: "por ", tarefa: "para ", acao: "para " }[def.parametro] || "") + e.parametro : "";
    var forca = inteiro(e.intensidade), val = lista(def.efeitos).filter(function (x) { return x.intensidade; }).map(function (x) { return inteiro(x.valor); })[0] || 0;
    var marca = forca && val ? (val < 0 ? "−" + (Math.abs(val) + forca) : "+" + (val + forca)) : "";
    return String(def.nome).toLowerCase() + (cita || marca ? " (" + [cita, marca].filter(Boolean).join(", ") + ")" : "") + porQuanto(e.duracao, e.turnoAplicado === M().CENA_SEGUINTE || e.cenaSeguinte);
  }
  function saudeEmTexto(x) { return "saúde " + x.de + " → " + x.para + " de " + x.total; }
  function narrar(bloco, resumo) {
    var out = [];
    var tipoDaLinha = "";
    function diz(t, publico, nada) { out.push({ texto: t, publico: publico === undefined ? t : publico, nada: !!nada, tipo: tipoDaLinha }); }
    function nomeDaProeza(ch) { return (R().defProeza(bloco, ch) || {}).nome || ch; }
    lista(resumo).forEach(function (x) {
      tipoDaLinha = x.tipo;
      switch (x.tipo) {
        case "dano": {
          var prot = x.composicao && x.composicao.protecao;
          diz("sofre " + emNiveis(x.niveis) + " de dano (" + saudeEmTexto(x) + (prot ? "; " + prot.texto + " segurou " + prot.valor + " de " + x.composicao.bruto : "") + ")", { saude: "sofre dano" });
          break;
        }
        case "derrota": diz(x.estado === "encolheu" ? "fica fora de combate: não cabe mais o dano que já tinha" : "fica fora de combate (" + nomesDeEstados([x.estado]) + ")"); break;
        case "cura":
          if (!x.recuperado) diz("já está com a saúde completa (" + x.total + " de " + x.total + "): não há nada a recuperar", { saude: "" }, true);
          else if (x.de === x.para) diz("recupera " + emNiveis(x.recuperado) + " do dano que passava da saúde de agora (continua em " + x.para + " de " + x.total + ")", { saude: "recupera saúde" });
          else diz("recupera " + emNiveis(x.recuperado) + " de saúde (" + saudeEmTexto(x) + (x.recuperado < x.pedido ? "; os outros " + (x.pedido - x.recuperado) + " não fazem falta" : "") + ")", { saude: "recupera saúde" });
          if (x.recuperado && x.foraDeCombate) diz("continua fora de combate até o fim da cena (p. 75)");
          break;
        case "custo":
          if (x.falhou) diz("o encantamento falha sem custo", undefined, true);
          else if (x.pendente) diz("falta decidir o custo do encantamento", undefined, true);
          else diz("paga " + emNiveis(x.pago) + " de saúde pelo encantamento (" + saudeEmTexto(x) + ")" + (x.inconsciente ? " e fica inconsciente" : ""), { saude: "paga o custo do encantamento" + (x.inconsciente ? " e fica inconsciente" : "") });
          break;
        case "estado": {
          var n = nomesDeEstados([x.chave]), extra = [];
          if (x.resultado === "ignorado") { diz("não fica " + n + ": " + (x.porProeza ? "tem " + x.por : "está " + nomesDeEstados([x.por])), { estados: "" }, true); break; }
          if (lista(x.cancelados).length) extra.push("deixa de estar " + nomesDeEstados(x.cancelados, " e "));
          if (lista(x.descartados).length) extra.push("perde " + nomesDeEstados(x.descartados, " e ") + " (limite de estados)");
          diz((x.resultado === "renovado" ? "já estava " + n + ": continua " : "fica ") + estadoEmTexto(x) + (extra.length ? "; " + extra.join("; ") : ""), { estados: "" });
          if (x.foraDeCombate) diz("sai de combate (não aguenta nenhum estado)");
          break;
        }
        case "removerEstado":
          if (x.removidos) diz("deixa de estar " + nomesDeEstados(x.chaves, " e "), { estados: "" });
          else if (lista(x.ficaram).length) diz("continua " + nomesDeEstados(x.ficaram, " e ") + ": isto só tira o que é mágico" + ({ turnos: " e dura menos de uma cena", cena: " e dura até uma cena", historia: " e dura até uma história" }[x.ate] || ""), { estados: "" }, true);
          else diz(x.procurados.length ? "não estava " + nomesDeEstados(x.procurados, " nem ") : "o estado escolhido já não está na ficha", { estados: "" }, true);
          break;
        case "suspenderEstado": diz(x.ok ? "ignora um estado por 1 turno" : "o estado escolhido já não está ativo", undefined, !x.ok); break;
        case "ph": diz(x.de == null ? "fica com " + x.para + " de Herói" : (x.para > x.de ? "ganha " : "gasta ") + Math.abs(x.para - x.de) + (Math.abs(x.para - x.de) === 1 ? " ponto" : " pontos") + " de Herói (" + x.de + " → " + x.para + ")", undefined, x.de === x.para); break;
        case "compraXP": diz(x.falhou ? "a compra com XP não fechou: " + x.falhou : "compra na hora um ponto de Herói por " + x.custo + " XP", undefined, !!x.falhou); break;
        case "xp": diz("recebe " + x.valor + " XP"); break;
        case "item":
          if (x.recusado) { diz("não recebe " + x.nome + ": " + x.recusado, undefined, true); break; }
          diz("ganha " + (x.pocao ? "a poção " : "") + x.nome + ([x.bonus ? "+" + x.bonus : "", x.automaticos ? x.automaticos + (x.automaticos === 1 ? " sucesso automático" : " sucessos automáticos") : "", x.proeza ? "proeza " + nomeDaProeza(x.proeza) : ""].filter(Boolean).length
            ? " (" + [x.bonus ? "+" + x.bonus : "", x.automaticos ? x.automaticos + (x.automaticos === 1 ? " sucesso automático" : " sucessos automáticos") : "", x.proeza ? "proeza " + nomeDaProeza(x.proeza) : ""].filter(Boolean).join(", ") + ")" : "") + (x.expira === "cena" ? " até o fim da cena" : ""));
          break;
        case "consumir": diz(x.nome ? "a poção " + x.nome + " acaba" : "a poção acaba"); break;
        case "proezaTemporaria": {
          if (x.recusado) { diz("não recebe " + nomeDaProeza(x.chave) + ": " + x.recusado, undefined, true); break; }
          var ex = obj(x.expira), us = inteiro(ex.usos);
          diz("pode usar " + nomeDaProeza(x.chave) + (ex.tipo === "cenas" ? (us > 2 ? " nas próximas " + (us - 1) + " cenas" : " até o fim da próxima cena") : ex.tipo === "historia" ? " até o fim da história" : us ? " " + us + (us === 1 ? " vez" : " vezes") + " nesta cena" : " até o fim da cena"));
          break;
        }
        case "marcador": diz(x.chave === "esquiva" ? "até o próximo turno, atacar tem dificuldade " + x.dificuldade + " em vez de 0" : "fica com uma marca"); break;
        case "forma": diz((x.ativa ? "assume a forma de " : "sai da forma de ") + nomeDaProeza(x.proeza)); break;
        case "tamanho": diz("fica " + String((M().TAMANHOS[x.valor] || {}).rotulo || x.valor).toLowerCase()); break;
      }
    });
    return out;
  }
  /* A conta da aplicação numa cópia de cada ficha. Devolve
     [{ pid, nome, linhas, semFicha, motivo }], o autor por último. */
  function simular(estado, contexto, r, efs) {
    var ids = [];
    r.alvos.forEach(function (a) { ids.push(a.pid); });
    Object.keys(obj(efs.porPid)).concat(Object.keys(obj(efs.avisosDe))).forEach(function (id) { if (ids.indexOf(id) < 0) ids.push(id); });
    ids = ids.filter(function (id) { return id !== r.ator; }).concat(ids.indexOf(r.ator) >= 0 ? [r.ator] : []);
    var saida = [];
    ids.forEach(function (pid) {
      var p = participante(estado, pid), lst = lista(obj(efs.porPid)[pid]);
      if (!p) return;
      var pessoa = { pid: pid, nome: p.nome, linhas: [], semFicha: false };
      var a = r.alvos.filter(function (x) { return x.pid === pid; })[0];
      if (a && !p.ativo) pessoa.linhas.push({ texto: "saiu da cena: nada é aplicado", publico: "saiu da cena: nada é aplicado", nada: true });
      else if (a && a.resultado && !a.resultado.sucesso && pid !== r.ator && efeitoBaseDe(r).alvo !== "si") { var tx = a.resultado.bloqueado ? "defendeu: nada acontece" : "o teste não passou da dificuldade: nada acontece"; pessoa.linhas.push({ texto: tx, publico: tx, nada: true }); }
      if (lst.length) {
        var b = blocoDe(estado, contexto, p);
        if (!b) { pessoa.semFicha = true; pessoa.linhas = pessoa.linhas.concat(semFicha(lst)); }
        else {
          var ap = aplicarEfeitos(b, lst, { opId: "", agora: "" });
          if (ap.abortado) { pessoa.motivo = ap.motivo; pessoa.linhas.push({ texto: ap.motivo, publico: ap.motivo, nada: true }); }
          else pessoa.linhas = pessoa.linhas.concat(narrar(b, ap.resumo));
        }
      }
      lista(obj(efs.avisosDe)[pid]).forEach(function (t) { pessoa.linhas.push({ texto: t, publico: { saude: "" }, nada: true }); });
      if (pessoa.linhas.length) saida.push(pessoa);
    });
    return saida;
  }
  /* Quem não vê a ficha de quem recebe vê o que VAI chegar, sem a conta. */
  function semFicha(lst) {
    return lista(lst).map(function (ef) {
      var t = ef.tipo === "estado" ? "recebe " + estadoEmTexto(ef.estado) : ef.tipo === "cura" ? "pode recuperar até " + emNiveis(ef.niveis) : ef.tipo === "dano" ? "sofre " + emNiveis(ef.niveis) + " de dano" + (ef.semProtecao ? ", menos a proteção que tiver" : "") : ef.tipo === "removerEstado" ? "deixa de estar " + (nomesDeEstados(ef.chaves, " ou ") || "num estado") : "";
      return t ? { texto: t, publico: t, nada: false, tipo: ef.tipo, niveis: inteiro(ef.niveis) } : null;
    }).filter(Boolean);
  }
  /* O texto de uma linha para quem não controla a pessoa. */
  function linhaPara(linha, p) {
    var pub = linha.publico, rev = obj(p && p.revelar);
    if (pub && typeof pub === "object") {
      if (pub.saude != null && p && p.tipo === "local" && rev.saude === false) return pub.saude;
      if (pub.estados != null && p && p.tipo === "local" && rev.estados === false) return pub.estados;
      return linha.texto;
    }
    return pub;
  }
  /* A assinatura de cada pessoa da prévia: a tela manda a do que mostrou,
     e o servidor recusa se a conta de agora disser outra coisa (alguém
     curou, a armadura saiu...). Anotação, retrato ou XP não mexem nela. */
  function assinaturasDe(pessoas) {
    var out = {};
    lista(pessoas).forEach(function (p) { out[p.pid] = p.semFicha ? "?" : resumoCurto(p.linhas.map(function (l) { return l.texto; })); });
    return out;
  }

  function aplicarResolucao(estado, contexto, op, papel) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (r.estado === "aplicada") return { ok: true, repetida: true, resolucao: r };
    if (r.estado !== "resolvida") return { ok: false, motivo: "Ainda faltam decisões (reações ou travar os dados)." };
    if (inteiro(op.v) && inteiro(op.v) !== r.v) return { ok: false, conflito: true, motivo: "A resolução mudou: confira de novo." };
    var ator = participante(estado, r.ator);
    if (!ator) return { ok: false, estrutural: true, motivo: "O autor não está mais na mesa: cancele o teste." };
    if (!podeControlar(papel, ator)) return { ok: false, motivo: "Só quem controla o autor aplica." };
    /* Revalida contra a mesa e as fichas de AGORA: o que é estrutural
       (o teste não vale mais) recusa sem atalho; o que é da situação
       (um alvo saiu, o autor caiu, a classificação mudou) pede
       confirmação explícita e aplica só ao que continua valendo. */
    var rv = revalidar(estado, contexto, r);
    if (rv.estruturais.length) return { ok: false, conflito: true, estrutural: true, mudou: rv.estruturais, motivo: "Não dá para aplicar: " + rv.estruturais.join("; ") + ". Cancele o teste." };
    if (rv.situacao.length && !op.confirmarMudancas) return { ok: false, conflito: true, mudou: rv.situacao, motivo: "A situação mudou: " + rv.situacao.join("; ") + ". Confirme para aplicar só ao que continua valendo." };
    if (op.magnificos) { var naoDeu = alocarTudo(estado, contexto, r, op.magnificos, papel); if (naoDeu) return naoDeu; }
    var efs = efeitosDaResolucao(estado, contexto, r, op);
    if (!efs.ok) return efs;
    if (op.previa && op.previa !== assinaturaDosEfeitos(efs)) return { ok: false, conflito: true, motivo: "O resultado mudou desde que você conferiu: confira de novo." };
    var pessoas = simular(estado, contexto, r, efs);
    if (op.previas && typeof op.previas === "object") {
      var agora = assinaturasDe(pessoas);
      /* "?": a tela viu que algo chega, mas não tem a ficha para a conta. */
      var outras = pessoas.filter(function (p) { var v = op.previas[p.pid]; return v === "?" ? false : v ? v !== agora[p.pid] : podeControlar(papel, participante(estado, p.pid)); })
        .concat(Object.keys(op.previas).filter(function (id) { return op.previas[id] !== "?" && !agora[id]; }).map(function (id) { return { nome: nomeDe(estado, id) }; }));
      if (outras.length) return { ok: false, conflito: true, motivo: "O resultado mudou desde que você conferiu (" + outras.map(function (p) { return p.nome; }).join(", ") + "): veja como ficou e aplique de novo." };
    }
    r.estado = "aplicada"; r.v += 1; r.aplicadaEm = texto(contexto.agora, 40);
    r.composicao = efs.composicao;
    /* O que foi aplicado de verdade: a tela e o histórico contam isto. */
    r.aplicado = { pessoas: pessoas.map(function (p) { return { pid: p.pid, linhas: p.linhas.slice(0, 12).map(function (l) { var pub = linhaPara(l, participante(estado, p.pid)); return pub === l.texto ? { t: texto(l.texto, 240) } : { t: texto(l.texto, 240), p: texto(pub, 240) }; }) }; }), mesa: lista(efs.manuais).concat(efs.falhouPorCusto ? efs.linhas : []).slice(0, 12).map(function (t) { return texto(t, 240); }) };
    r.decisoes = { tarefa: texto(op.tarefa, 80), pagarComPH: !!op.pagarComPH, escolhaCusto: op.escolhaCusto || null };
    var resumoTexto = ator.nome + " — " + r.nome + ": " + resumoAplicado(estado, r);
    registrar(estado, resumoTexto, { resolucao: r.id, publico: ehPublica(estado, r) });
    return { ok: true, resolucao: r, efeitos: efs.porPid, historico: resumoTexto };
  }
  /* A linha do registro sai para todos só quando nem o teste nem o autor
     estão ocultos (o nome de um oculto não vaza pelo histórico). */
  function ehPublica(estado, r) { var a = participante(estado, r.ator); return !r.oculta && !(a && a.oculto); }
  /* O resultado e o que ele fez, numa linha pública. */
  function resumoAplicado(estado, r) {
    if (r.falhaAutomatica && !lista(obj(r.aplicado).pessoas).length) return resumoDoResultado(estado, r);
    var partes = [];
    lista(obj(r.aplicado).pessoas).forEach(function (x) {
      var p = participante(estado, x.pid);
      if (!p || (p.oculto && ehPublica(estado, r))) return;
      var ls = x.linhas.map(function (l) { return l.p === undefined ? l.t : l.p; }).filter(Boolean);
      if (ls.length) partes.push(p.nome + ": " + ls.join("; "));
    });
    lista(obj(r.aplicado).mesa).forEach(function (t) { partes.push("na mesa: " + t.replace(/\.$/, "")); });
    var geral = resultadoDoTeste(r), cab = r.alvos.length ? "" : resumoDoResultado(estado, r);
    if (!partes.length) return cab || resumoDoResultado(estado, r);
    return (cab ? cab + " · " : geral && !geral.sucesso ? "falha · " : "") + partes.join(" · ");
  }

  /* estruturais: o teste não tem mais como valer. situacao: mudou quem ou
     onde; pede confirmação. notas: não muda o que se aplica, mas a pessoa
     fica sabendo — os dados foram rolados com a ficha daquela hora, e
     rolagem feita não se desfaz (nem se refaz) porque a ficha mudou. */
  function revalidar(estado, contexto, r) {
    var estruturais = [], situacao = [], notas = [];
    var ator = participante(estado, r.ator), b = blocoDe(estado, contexto, ator);
    if (!b) estruturais.push("a ficha do autor não está disponível");
    else {
      if (r.reserva && !r.falhaAutomatica && !r.pocao) {
        var agora = reservaDoAutor(b, r);
        if (agora.dados !== r.reserva.dados || agora.limiar !== r.reserva.limiar || inteiro(agora.automaticos) !== inteiro(r.reserva.automaticos))
          notas.push("a ficha de " + ator.nome + " mudou depois da rolagem (proeza, objeto ou estado); os dados já rolados continuam valendo");
      }
      if (R().derivados(b).foraDeCombate && !r.forcadaPeloMestre) situacao.push(ator.nome + " saiu de combate depois do teste");
    }
    if (r.cena && r.cena !== cenaDe(estado)) situacao.push("a cena em que o teste foi feito já terminou");
    r.alvos.forEach(function (a) {
      var p = participante(estado, a.pid);
      if (!p || !p.ativo) situacao.push((p ? p.nome : "um alvo") + " saiu da cena");
      else if (a.classe && p.classe !== a.classe) situacao.push("a classificação de " + p.nome + " mudou");
    });
    return { estruturais: estruturais, situacao: situacao, notas: notas };
  }
  /* Assinatura do que uma aplicação faria (a tela manda a da prévia que
     a pessoa viu; o servidor recalcula e recusa se não bater). */
  function estavel(v) {
    if (Array.isArray(v)) return "[" + v.map(estavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + estavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function resumoCurto(v) {
    var t = estavel(v), h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + "-" + t.length;
  }
  function assinaturaDosEfeitos(efs) { return resumoCurto(obj(efs && efs.porPid)); }
  /* A prévia de uma aplicação, para a tela (não muda nada). */
  function previaDaAplicacao(estadoOriginal, contexto, op) {
    var estado = normalizar(estadoOriginal), r = resolucao(estado, op && op.resolucao);
    if (!r || r.estado !== "resolvida") return { ok: false, motivo: "Ainda faltam decisões." };
    /* Ver não muda nada: destinar os magníficos da prévia escreve no teste,
       e por isso ela trabalha numa cópia dele (o resto só é lido). */
    r = copiar(r);
    estado = Object.assign({}, estado, { resolucoes: estado.resolucoes.map(function (z) { return z.id === r.id ? r : z; }) });
    var rv = revalidar(estado, contexto || {}, r);
    /* Quem está oculto para esta pessoa não aparece na vista dela: a conta
       do teste é do servidor. */
    if (r.alvosOcultos) return { ok: true, efeitos: {}, composicao: {}, linhas: [], pessoas: [], manuais: [], opcional: null, falhouPorCusto: false, ocultos: true, assinatura: null, assinaturas: null, revalidacao: rv };
    var naoDeu = op.magnificos ? alocarTudo(estado, contexto || {}, r, op.magnificos, { mestre: true }) : null;
    if (naoDeu) return Object.assign({ revalidacao: rv }, naoDeu);
    var efs = efeitosDaResolucao(estado, contexto || {}, r, obj(op));
    if (!efs.ok) return Object.assign({ revalidacao: rv }, efs);
    var pessoas = simular(estado, contexto || {}, r, efs);
    return { ok: true, efeitos: efs.porPid, composicao: efs.composicao, linhas: efs.linhas, pessoas: pessoas, manuais: efs.manuais, opcional: efs.opcional || null, falhouPorCusto: !!efs.falhouPorCusto,
      assinatura: assinaturaDosEfeitos(efs), assinaturas: assinaturasDe(pessoas), revalidacao: rv };
  }
  function resumoDoResultado(estado, r) {
    if (r.falhaAutomatica) return "falha automática (" + r.falhaAutomatica + ")";
    if (!r.alvos.length) {
      var g = r.resultadoGeral;
      return g && g.sucesso ? "sucesso (" + g.normais + (g.normais === 1 ? " normal, " : " normais, ") + g.magnificos + (g.magnificos === 1 ? " magnífico)" : " magníficos)") : "falha";
    }
    var publica = ehPublica(estado, r);
    return r.alvos.map(function (a) {
      var p = participante(estado, a.pid);
      if (p && p.oculto && publica) return "";
      return (p ? p.nome : "?") + (a.resultado && a.resultado.sucesso ? " sucesso" : a.resultado && a.resultado.bloqueado ? " defendeu" : " falha");
    }).filter(Boolean).join("; ") || "resolvido";
  }

  /* Cancelar antes de rolar devolve o PH de +2 dados (nenhum dado foi
     visto). Depois de rolar é abandonar: nada se aplica e os PH gastos
     ficam gastos (o resultado foi visto). O mestre sempre pode cancelar
     para destravar a mesa. */
  function cancelarResolucao(estado, contexto, op, papel) {
    var r = resolucao(estado, op.resolucao);
    if (!r) return { ok: false, motivo: "Resolução não encontrada." };
    if (["aplicada", "cancelada", "abandonada"].indexOf(r.estado) >= 0) return { ok: true, repetida: true, resolucao: r };
    var ator = participante(estado, r.ator);
    if (!papel.mestre && !podeControlar(papel, ator)) return { ok: false, motivo: "Só o mestre ou quem controla o autor cancela." };
    var efeitos = {};
    if (r.estado === "preparada") {
      r.estado = "cancelada";
      devolverAoTurno(estado, r.id);
    } else {
      r.estado = "abandonada";
    }
    if (r.competicao) {
      /* Antes de rolar, a vaga fica livre; depois de ver os dados, quem
         abandona não compete (conta como falha). */
      if (r.estado === "cancelada") soltarDaCompeticao(estado, r);
      else if (!r.resultadoGeral) anotarNaCompeticao(estado, r, { sucesso: false, normais: 0, magnificos: 0, abandonou: true });
    }
    r.v += 1;
    registrar(estado, (ator ? ator.nome : "?") + " — " + r.nome + ": " + (r.estado === "cancelada" ? "cancelada antes da rolagem" : "abandonada (nada aplicado)"), { resolucao: r.id, publico: ehPublica(estado, r) });
    return { ok: true, resolucao: r, efeitos: efeitos };
  }

  /* ------------------------------------------------------------------
     Competição (p. 65)
     ------------------------------------------------------------------
     Cada participante faz o próprio teste (normalmente a mesma ação)
     contra a dificuldade que o mestre deu a ele. Vence quem teve
     sucesso com mais magníficos; empatou, mais normais; persistindo, a
     competição empata. Conta o que sobra depois da dificuldade de cada
     um (quem corre de pernas amarradas perde sucessos para ela). */
  function competicao(estado, id) { return lista(estado.competicoes).filter(function (c) { return c.id === id; })[0] || null; }
  function nomeDe(estado, pid) { return (participante(estado, pid) || {}).nome || "?"; }
  function abrirCompeticao(estado, contexto, op) {
    var abertas = estado.competicoes.filter(function (c) { return c.estado === "aberta"; }).length;
    if (abertas >= MAX_COMPETICOES) return { ok: false, motivo: "Há " + abertas + " competições abertas: encerre alguma antes." };
    var id = texto(op.id, 60) || novoId(estado, "comp");
    if (competicao(estado, id)) return { ok: false, motivo: "Essa competição já existe." };
    var acao = acaoDe(op.acao) || null;
    var base = limitar(inteiro(op.dificuldade), 0, 9), vistos = {};
    var parts = lista(op.participantes).map(function (x) {
      x = typeof x === "string" ? { pid: x } : obj(x);
      var p = participante(estado, texto(x.pid, 60));
      if (!p || !p.ativo || vistos[p.id]) return null;
      vistos[p.id] = true;
      return { pid: p.id, dificuldade: x.dificuldade == null || x.dificuldade === "" ? base : limitar(inteiro(x.dificuldade), 0, 9), resolucao: null, resultado: null };
    }).filter(Boolean);
    if (parts.length < 2) return { ok: false, motivo: "Uma competição precisa de pelo menos duas personagens ativas na mesa." };
    var c = { id: id, nome: texto(op.nome, 120) || (acao ? acao.nome : "Competição"), acao: acao ? acao.chave : "", estado: "aberta", participantes: parts, resultado: null, criadaEm: texto(contexto.agora, 40), oculta: !!op.oculta };
    estado.competicoes.push(c);
    var algumOculto = parts.some(function (x) { return (participante(estado, x.pid) || {}).oculto; });
    registrar(estado, "Competição: " + c.nome + " — " + parts.map(function (x) { return nomeDe(estado, x.pid) + " (dificuldade " + x.dificuldade + ")"; }).join(", ") + ".", { publico: !c.oculta && !algumOculto, competicao: c.id });
    return { ok: true, competicao: c };
  }
  function vagaDe(c, pid) { return c ? c.participantes.filter(function (x) { return x.pid === pid; })[0] || null : null; }
  function anotarNaCompeticao(estado, r, resultado) {
    var c = competicao(estado, r.competicao), vaga = vagaDe(c, r.ator);
    if (!c || !vaga || c.estado !== "aberta") return;
    var res = obj(resultado);
    vaga.resultado = { sucesso: !!res.sucesso, normais: inteiro(res.normais), magnificos: inteiro(res.magnificos), abandonou: !!res.abandonou, resolucao: r.id };
    decidirSePronta(estado, c);
  }
  function soltarDaCompeticao(estado, r) {
    var vaga = vagaDe(competicao(estado, r.competicao), r.ator);
    if (vaga && vaga.resolucao === r.id && !vaga.resultado) vaga.resolucao = null;
  }
  function decidirSePronta(estado, c, encerrarAgora) {
    if (c.estado !== "aberta") return;
    var faltam = c.participantes.filter(function (x) { return !x.resultado; });
    if (faltam.length && !encerrarAgora) return;
    faltam.forEach(function (x) { x.resultado = { sucesso: false, normais: 0, magnificos: 0, naoTestou: true }; });
    var dec = M().competir(c.participantes.map(function (x) { return { id: x.pid, sucesso: x.resultado.sucesso, normais: x.resultado.normais, magnificos: x.resultado.magnificos }; }));
    c.resultado = { vencedor: dec.vencedor, empatados: dec.empatados, ninguem: dec.ninguem };
    c.estado = "encerrada";
    var linha = dec.vencedor ? "vence " + nomeDe(estado, dec.vencedor) : dec.empatados.length ? "empate entre " + dec.empatados.map(function (id) { return nomeDe(estado, id); }).join(" e ") : "ninguém conseguiu";
    var algumOculto = c.participantes.some(function (x) { return (participante(estado, x.pid) || {}).oculto; });
    registrar(estado, "Competição " + c.nome + ": " + linha + ".", { publico: !c.oculta && !algumOculto, competicao: c.id });
  }
  function operarCompeticao(estado, contexto, op) {
    var c = competicao(estado, texto(op.competicao, 60));
    if (!c) return { ok: false, motivo: "Competição não encontrada." };
    if (op.tipo === "cancelarCompeticao") {
      if (c.estado !== "aberta") return { ok: true, repetida: true };
      c.estado = "cancelada";
      c.participantes.forEach(function (x) { var rr = x.resolucao && resolucao(estado, x.resolucao); if (rr) rr.competicao = null; });
      registrar(estado, "Competição " + c.nome + " cancelada.", { publico: !c.oculta, competicao: c.id });
      return { ok: true };
    }
    if (c.estado !== "aberta") return { ok: false, motivo: "Essa competição já terminou." };
    if (op.tipo === "encerrarCompeticao") { decidirSePronta(estado, c, true); return { ok: true }; }
    var vaga = vagaDe(c, texto(op.participante, 60));
    if (!vaga) return { ok: false, motivo: "Esse participante não está na competição." };
    if (vaga.resultado) return { ok: false, motivo: "O resultado desse participante já está registrado." };
    if (op.tipo === "ajustarCompeticao") {
      var rp = vaga.resolucao && resolucao(estado, vaga.resolucao);
      if (rp && !encerrada(rp) && rp.estado !== "preparada") return { ok: false, motivo: "Esse participante já rolou: a dificuldade não muda mais." };
      vaga.dificuldade = limitar(inteiro(op.dificuldade), 0, 9);
      if (rp && rp.estado === "preparada") rp.dificuldade = vaga.dificuldade;
      return { ok: true };
    }
    /* registrarNaCompeticao: o mestre rolou por trás do escudo. */
    var rv = vaga.resolucao && resolucao(estado, vaga.resolucao);
    if (rv && !encerrada(rv)) return { ok: false, motivo: "Esse participante está resolvendo o teste na mesa." };
    var res = M().resolver({ normais: Math.max(0, inteiro(op.normais)), magnificos: Math.max(0, inteiro(op.magnificos)) }, vaga.dificuldade, null);
    vaga.resultado = { sucesso: res.sucesso, normais: res.normais, magnificos: res.magnificos, externo: true };
    decidirSePronta(estado, c);
    return { ok: true };
  }

  /* Ações de graça que nascem de outra resolução: Contra-ataque (p. 35)
     e Investida (p. 36). O motor cria o teste novo sem gastar o turno;
     cada uma vale uma vez por resolução de origem. A variante poderosa
     (Confusão inteira; investida sem ponto de Herói) o mestre confirma. */
  function acaoGratuita(estado, contexto, op, papel) {
    var r = resolucao(estado, op.resolucao);
    if (!r || ["resolvida", "aplicada"].indexOf(r.estado) < 0) return { ok: false, motivo: "O teste de origem ainda não terminou." };
    var a = r.alvos.filter(function (x) { return x.pid === op.alvo; })[0];
    if (!a) return { ok: false, motivo: "Esse personagem não é alvo do teste de origem." };
    var efeitos = {}, res;
    if (op.fonte === "contra-ataque") {
      if (!a.contraAtaque) return { ok: false, motivo: "Contra-ataque só quando a defesa supera um ataque corpo a corpo com ao menos um magnífico (p. 35)." };
      if (a.contraAtaque.usado) return { ok: false, motivo: "O contra-ataque deste ataque já foi feito." };
      var defensor = participante(estado, a.pid), atacante = participante(estado, r.ator);
      if (!podeControlar(papel, defensor)) return { ok: false, motivo: "Só quem controla o defensor contra-ataca." };
      if (!atacante || !atacante.ativo) return { ok: false, motivo: "Quem atacou não está mais na cena." };
      var cheio = !!(op.variantePoderosa && papel.mestre);
      res = iniciarResolucao(estado, contexto, { ator: defensor.id, acao: "atacar", alvos: [atacante.id], resolucaoId: op.resolucaoId, ativos: op.ativos, atributo: op.atributo }, papel,
        { gratuita: "contra-ataque", dadosForcados: cheio ? null : a.contraAtaque.dados });
      if (!res.ok) return res;
      a.contraAtaque.usado = res.resolucao.id; r.v += 1;
      registrar(estado, defensor.nome + " contra-ataca " + atacante.nome + (cheio ? " com a Confusão inteira" : " com " + a.contraAtaque.dados + (a.contraAtaque.dados === 1 ? " dado" : " dados")) + ".", { resolucao: res.resolucao.id, publico: !r.oculta });
      return { ok: true, resolucao: res.resolucao };
    }
    if (op.fonte === "investida") {
      if (r.acao !== "atacar" || !a.resultado || !a.resultado.sucesso || (a.distancia && a.distancia.areas > 0)) return { ok: false, motivo: "Investida vem depois de um ataque corpo a corpo bem-sucedido (p. 36)." };
      if (a.investida) return { ok: false, motivo: "A investida deste ataque já foi feita." };
      var autor = participante(estado, r.ator), alvoI = participante(estado, a.pid);
      if (!podeControlar(papel, autor)) return { ok: false, motivo: "Só quem controla o autor do ataque faz a investida." };
      var bI = blocoDe(estado, contexto, autor);
      if (!bI || !R().temProeza(bI, "investida")) return { ok: false, motivo: "Sem a proeza Investida." };
      if (!alvoI || !alvoI.ativo) return { ok: false, motivo: "O alvo não está mais na cena." };
      var semGasto = !!(op.variantePoderosa && papel.mestre), pg = null;
      if (!semGasto) {
        pg = pagarPH(bI, { finalidade: "proeza", detalhe: "investida" }, turnoDe(estado, autor.id, r), !!op.comprarComXP);
        if (!pg.ok) return { ok: false, motivo: pg.motivo };
      }
      res = iniciarResolucao(estado, contexto, { ator: autor.id, acao: "empurrar", alvos: [alvoI.id], resolucaoId: op.resolucaoId, ativos: op.ativos }, papel, { gratuita: "investida" });
      if (!res.ok) return res;
      a.investida = res.resolucao.id; r.v += 1;
      if (pg) efeitos[autor.id] = pg.efeitos;
      registrar(estado, autor.nome + " emenda uma investida em " + alvoI.nome + (semGasto ? "" : " (1 ponto de Herói)") + ".", { resolucao: res.resolucao.id, publico: !r.oculta });
      return { ok: true, resolucao: res.resolucao, efeitos: efeitos };
    }
    return { ok: false, motivo: "Ação gratuita desconhecida." };
  }

  /* Cooperação (p. 67): cada ajudante rola o próprio teste antes de o
     autor travar; a dificuldade sobe 1 por ajudante. */
  function ajudar(estado, contexto, op, papel, rolar) {
    var r = resolucao(estado, op.resolucao);
    if (!r || r.estado !== "rolada" && r.estado !== "preparada") return { ok: false, motivo: "Não é hora de ajudar." };
    var acao = acaoDaResolucao(r);
    if (!acao || !acao.cooperativa) return { ok: false, motivo: "Essa ação não permite cooperação." };
    var p = participante(estado, op.ajudante);
    if (!podeControlar(papel, p)) return { ok: false, motivo: "Você não controla esse ajudante." };
    if (p.id === r.ator || r.ajudantes.some(function (a) { return a.pid === p.id; })) return { ok: false, motivo: "Esse participante já está no teste." };
    var b = blocoDe(estado, contexto, p);
    var reserva = R().prepararTeste(b, { acao: r.acao, papel: "acao", atributo: op.atributo || acao.atributo, ativos: obj(op.ativos), acaoHomebrew: r.acaoHomebrew, tipoDaAcao: r.tipoDaAcao });
    var rol;
    try { rol = M().novaRolagem({ dados: reserva.dados, limiar: reserva.limiar, automaticos: reserva.automaticos, paraBaixo: reserva.paraBaixo }, rolar, op.faces || null); }
    catch (e) { return { ok: false, motivo: e.message }; }
    r.ajudantes.push({ pid: p.id, rolagem: rol, reserva: reserva });
    r.dificuldadeTotal = r.dificuldade + inteiro(r.reserva && r.reserva.dificuldadeExtra) + r.ajudantes.length;
    r.v += 1;
    return { ok: true, resolucao: r, rolou: [rolouDe(p.id, rol, "Ajuda em " + r.nome, r.oculta || p.oculto)] };
  }

  /* ------------------------------------------------------------------
     Tempo, iniciativa e participantes
     ------------------------------------------------------------------ */
  function dadosDeIniciativa(estado, contexto, p) {
    var b = blocoDe(estado, contexto, p);
    var at = b ? R().atributosEfetivos(b) : {};
    return { id: p.id, rapido: b ? R().temProeza(b, "rapido") : false, esperteza: at.esperteza || 2, musculos: at.musculos || 2, jogador: p.jogador, ph: b ? b.estado.ph : 0, desempate: p.desempate };
  }
  function calcularIniciativa(estado, contexto) {
    var ativos = estado.participantes.filter(function (p) { return p.ativo; });
    var r = M().ordemDeIniciativa(ativos.map(function (p) { return dadosDeIniciativa(estado, contexto, p); }));
    estado.iniciativa = { ordem: r.ordem, empates: r.empates };
    return r;
  }
  function novoTurnoId(estado) {
    var t = estado.tempo;
    t.turnos += 1;
    t.turnoId = "a" + t.aventura + "s" + t.sessao + "c" + t.cena + "r" + t.rodada + "t" + t.turnos + ":" + (t.vez || "");
    estado.turnoAtual = t.vez ? { turnoId: t.turnoId, pid: t.vez, extras: 0, usados: [] } : null;
    return t.turnoId;
  }

  /* Efeitos de tempo para todos os participantes. */
  function paraTodos(estado, efeito) {
    var porPid = {};
    estado.participantes.forEach(function (p) { porPid[p.id] = [copiar(efeito)]; });
    return porPid;
  }

  var OPS_DO_MESTRE = ["iniciarAventura", "iniciarSessao", "encerrarCena", "encerrarHistoria", "iniciarCombate", "encerrarCombate", "passarVez", "definirVez", "recalcularIniciativa", "definirDesempate",
    "adicionarParticipante", "editarParticipante", "removerParticipante", "salvarArea", "removerArea", "aplicarDano", "curar", "aplicarEstado", "removerEstado",
    "ajustarPH", "phDoMestre", "concederXP", "notaPrivada", "registrarNota",
    "configurarMesa", "abrirCompeticao", "ajustarCompeticao", "registrarNaCompeticao", "encerrarCompeticao", "cancelarCompeticao"];
  var OPS_DO_PARTICIPANTE = ["iniciarResolucao", "definirAlvos", "rolarResolucao", "converter", "somarExtra", "repetir", "travar", "ajudar", "reagir", "converterReacao", "travarReacao", "recusarReacao", "repetirReacao",
    "alocar", "aplicarResolucao", "cancelarResolucao", "gastarPH", "alternarForma", "mudarTamanho", "moverParticipante", "fimDoMeuTurno", "ganharPH", "acaoGratuita"];

  /* A porta única. papel: { mestre, usuario, controla: [pids] }.
     Devolve { ok, motivo, estado, efeitos: { pid: [efeitos] }, eventos,
     rolagens }. Não muda o estado recebido. Na mesa da campanha, o
     contexto traz também `rev`, `opId` e `visto` (a revisão que a pessoa
     via; sem ela, a ação vale como está). */
  function aplicar(estadoOriginal, contexto, op, papel, rolar) {
    contexto = contexto || {};
    papel = papel || {};
    op = obj(op);
    var estado = normalizar(estadoOriginal);
    var tipo = op.tipo;
    if (OPS_DO_MESTRE.indexOf(tipo) >= 0 && !papel.mestre && tipo !== "moverParticipante") return { ok: false, motivo: "Só o mestre faz isso." };
    if (OPS_DO_MESTRE.indexOf(tipo) < 0 && OPS_DO_PARTICIPANTE.indexOf(tipo) < 0) return { ok: false, motivo: "Operação desconhecida." };
    if (contexto.visto !== undefined && superada(estado, op, contexto.visto, contexto.rev)) return { ok: false, conflito: true, motivo: assuntosDe(op)[0] === "vez" ? "A vez já passou." : "A mesa mudou depois disso em outra tela. Nada foi alterado agora: confira como está e, se ainda quiser, faça de novo." };
    var res;
    var efeitos = {}, eventos = [], rolagens = [], historico = "";
    function feito(r) {
      if (!r.ok) return r;
      anotarMudancas(obj(estadoOriginal), estado, op, r.efeitos || efeitos, contexto);
      return { ok: true, estado: estado, efeitos: r.efeitos || efeitos, eventos: eventos.concat(r.eventos || []), rolagens: rolagens.concat(r.rolou || []), resolucao: r.resolucao || null, historico: r.historico || historico, repetida: !!r.repetida, precisaEscolha: !!r.precisaEscolha };
    }
    var t = estado.tempo;
    switch (tipo) {
      /* ---------- tempo ---------- */
      case "iniciarAventura":
        t.aventura += 1; t.sessao = 1; t.cena = 1; t.emCombate = false; t.rodada = 0; t.vez = null; t.turnoId = null;
        efeitos = {};
        estado.participantes.forEach(function (p) {
          efeitos[p.id] = [{ tipo: "fimDaHistoria" }, { tipo: "fimDaCena", sequela: obj(op.sequelas)[p.id] || "" }, { tipo: "novaAventura" }];
        });
        registrar(estado, "Nova aventura (" + t.aventura + "): cada herói volta a ter 5 pontos de Herói.");
        historico = "Nova aventura";
        return feito({ ok: true });
      case "iniciarSessao":
        t.sessao += 1;
        efeitos = paraTodos(estado, { tipo: "novaSessao" });
        registrar(estado, "Sessão " + t.sessao + " começou.");
        return feito({ ok: true });
      case "encerrarCena":
        t.cena += 1; t.emCombate = false; t.rodada = 0; t.vez = null; t.turnoId = null;
        efeitos = {};
        estado.participantes.forEach(function (p) { efeitos[p.id] = [{ tipo: "fimDaCena", sequela: obj(op.sequelas)[p.id] || "" }]; });
        registrar(estado, "Fim da cena: as caixas de saúde voltam e os estados de turno e de cena acabam.");
        historico = "Fim da cena";
        return feito({ ok: true });
      case "encerrarHistoria":
        efeitos = paraTodos(estado, { tipo: "fimDaHistoria" });
        registrar(estado, "Fim da história: os estados de história acabam.");
        return feito({ ok: true });
      case "iniciarCombate": {
        t.emCombate = true; t.rodada = 1;
        var ini = calcularIniciativa(estado, contexto);
        t.vez = ini.ordem[0] || null;
        novoTurnoId(estado);
        registrar(estado, "Combate! Iniciativa: " + ini.ordem.map(function (id) { var p = participante(estado, id); return p ? p.nome : id; }).join(", ") + (ini.empates.length ? " (há empates para o mestre decidir)" : ""));
        return feito({ ok: true });
      }
      case "recalcularIniciativa": {
        var vezAntes = t.vez;
        var ini2 = calcularIniciativa(estado, contexto);
        t.vez = vezAntes && ini2.ordem.indexOf(vezAntes) >= 0 ? vezAntes : (ini2.ordem[0] || null);
        return feito({ ok: true });
      }
      case "definirDesempate": {
        var pd = participante(estado, op.participante);
        if (!pd) return { ok: false, motivo: "Participante desconhecido." };
        pd.desempate = op.valor == null ? null : Number(op.valor);
        var vezA = t.vez;
        if (t.emCombate) { var ini3 = calcularIniciativa(estado, contexto); t.vez = vezA; }
        return feito({ ok: true });
      }
      case "encerrarCombate":
        t.emCombate = false; t.rodada = 0; t.vez = null; t.turnoId = null; estado.turnoAtual = null;
        registrar(estado, "Fim do combate.");
        return feito({ ok: true });
      case "passarVez":
      case "fimDoMeuTurno": {
        if (!t.emCombate || !t.vez) return { ok: false, motivo: "Não há combate em andamento." };
        var atual = participante(estado, t.vez);
        if (tipo === "fimDoMeuTurno" && !podeControlar(papel, atual)) return { ok: false, motivo: "Não é a sua vez." };
        if (op.vez && op.vez !== t.vez) return { ok: false, conflito: true, motivo: "A vez já passou." };
        efeitos = {};
        if (atual) efeitos[atual.id] = [{ tipo: "fimDoTurno", turnoId: t.turnoId }];
        var ordem = estado.iniciativa.ordem.filter(function (id) { var p = participante(estado, id); return p && p.ativo; });
        var i = ordem.indexOf(t.vez);
        if (i < 0 || i + 1 >= ordem.length) { t.rodada += 1; t.vez = ordem[0] || null; registrar(estado, "Rodada " + t.rodada + "."); }
        else t.vez = ordem[i + 1];
        novoTurnoId(estado);
        var prox = participante(estado, t.vez);
        registrar(estado, "Vez de " + (prox ? prox.nome : "?") + ".");
        return feito({ ok: true });
      }
      case "definirVez": {
        if (!participante(estado, op.participante)) return { ok: false, motivo: "Participante desconhecido." };
        t.vez = op.participante; novoTurnoId(estado);
        return feito({ ok: true });
      }

      /* ---------- participantes e áreas ---------- */
      case "adicionarParticipante": {
        if (estado.participantes.length >= MAX_PARTICIPANTES) return { ok: false, motivo: "Participantes demais." };
        var novo = normalizarParticipante(Object.assign({ id: texto(op.id, 60) || novoId(estado, "p") }, obj(op.participante)), estado.participantes.length);
        if (!novo) return { ok: false, motivo: "Participante inválido." };
        if (participante(estado, novo.id)) return { ok: false, motivo: "Esse participante já está na mesa." };
        if (novo.tipo === "ficha" && estado.participantes.some(function (p) { return p.fichaId === novo.fichaId; })) return { ok: false, motivo: "Essa ficha já está na mesa." };
        if (novo.tipo === "local" && (op.modelo || op.modeloHomebrew)) {
          var mod = op.modeloHomebrew ? R().normalizarCriaturaHomebrew(op.modeloHomebrew) : (K().PERSONAGEM_POR_CHAVE || {})[op.modelo] || (K().CRIATURA_POR_CHAVE || {})[op.modelo];
          if (mod) novo.bloco = blocoDoModelo(mod, novo.classe);
        }
        estado.participantes.push(novo);
        registrar(estado, novo.nome + " entrou na mesa.", { publico: !novo.oculto });
        return feito({ ok: true });
      }
      case "editarParticipante": {
        var pe = participante(estado, op.participante);
        if (!pe) return { ok: false, motivo: "Participante desconhecido." };
        var x = obj(op.dados);
        if (x.nome != null) pe.nome = texto(x.nome, 120) || pe.nome;
        if (x.oculto != null) pe.oculto = !!x.oculto;
        if (x.ativo != null && pe.ativo !== !!x.ativo) { pe.ativo = !!x.ativo; presencaNasReacoes(estado, contexto); }
        if (x.area != null) pe.area = texto(x.area, 40);
        if (x.revelar) pe.revelar = { saude: x.revelar.saude !== false, estados: x.revelar.estados !== false };
        if (x.classe && pe.tipo === "local") { pe.classe = M().tipoValido(x.classe); pe.bloco.tipo = pe.classe; }
        if (x.bloco && pe.tipo === "local") pe.bloco = R().normalizar(Object.assign({}, x.bloco, { tipo: pe.classe }));
        return feito({ ok: true });
      }
      case "removerParticipante": {
        var antes = estado.participantes.length;
        estado.participantes = estado.participantes.filter(function (p) { return p.id !== op.participante; });
        if (antes === estado.participantes.length) return { ok: false, motivo: "Participante desconhecido." };
        estado.iniciativa.ordem = estado.iniciativa.ordem.filter(function (id) { return id !== op.participante; });
        if (t.vez === op.participante) { t.vez = estado.iniciativa.ordem[0] || null; novoTurnoId(estado); }
        presencaNasReacoes(estado, contexto);
        return feito({ ok: true });
      }
      case "salvarArea": {
        var a = normalizarArea(Object.assign({ id: texto(op.id, 40) || novoId(estado, "a") }, obj(op.area)));
        if (!a) return { ok: false, motivo: "Área inválida." };
        var idx = estado.areas.map(function (z) { return z.id; }).indexOf(a.id);
        if (idx >= 0) estado.areas[idx] = a; else { if (estado.areas.length >= MAX_AREAS) return { ok: false, motivo: "Áreas demais." }; estado.areas.push(a); }
        return feito({ ok: true });
      }
      case "removerArea":
        estado.areas = estado.areas.filter(function (z) { return z.id !== op.id; });
        estado.participantes.forEach(function (p) { if (p.area === op.id) p.area = ""; });
        return feito({ ok: true });
      case "moverParticipante": {
        var pm = participante(estado, op.participante);
        if (!pm) return { ok: false, motivo: "Participante desconhecido." };
        if (!podeControlar(papel, pm)) return { ok: false, motivo: "Você não controla esse participante." };
        if (op.area && !estado.areas.some(function (z) { return z.id === op.area; })) return { ok: false, motivo: "Área desconhecida." };
        var destino = texto(op.area, 40);
        if (destino === pm.area) return feito({ ok: true });
        var bm = blocoDe(estado, contexto, pm);
        var dist = controlaAreas(estado) && pm.area && destino ? distanciaEntreAreas(estado, pm.area, destino) : { areas: 1, obstaculos: 0 };
        if (!dist && !papel.mestre) return { ok: false, motivo: "Não há caminho entre essas áreas." };
        /* Economia de ações: cada área é um movimento (dois, mancando ou
           diminuto); Voar e Reatores andam duas por movimento. O mestre
           move qualquer um fora do turno dele sem gastar nada. */
        if (dist && economiaAtiva(estado) && !(papel.mestre && (op.foraDaEconomia || t.vez !== pm.id))) {
          var orc = orcamentoDoTurno(estado, contexto, pm.id);
          var movs = Math.ceil(dist.areas / areasPorMovimento(bm)) * orc.movimentosPorArea;
          var gm = gastarDoTurno(estado, contexto, pm.id, "movimento", "mov-" + (inteiro(estado.seq) + 1), movs, papel, op);
          if (!gm.ok) return { ok: false, motivo: gm.motivo };
        }
        pm.area = destino;
        if (dist && dist.obstaculos && !voa(bm)) registrar(estado, pm.nome + " passou por " + dist.obstaculos + (dist.obstaculos === 1 ? " obstáculo" : " obstáculos") + ": saltar ou escalar pode pedir uma ação (p. 70).", { publico: !pm.oculto });
        return feito({ ok: true });
      }
      case "configurarMesa": {
        var cf = obj(op.config);
        if (cf.areas != null) estado.config.areas = cf.areas === "controlado" ? "controlado" : "abstrato";
        if (cf.economia != null) estado.config.economia = !!cf.economia;
        registrar(estado, "Mesa: áreas " + (estado.config.areas === "controlado" ? "controladas (alcance e dificuldade pelas áreas)" : "livres (o mestre diz a dificuldade)") + "; economia de ações " + (estado.config.economia ? "ligada" : "desligada") + ".");
        return feito({ ok: true });
      }
      case "abrirCompeticao": res = abrirCompeticao(estado, contexto, op); return feito(res);
      case "ajustarCompeticao": case "registrarNaCompeticao": case "encerrarCompeticao": case "cancelarCompeticao":
        res = operarCompeticao(estado, contexto, op); return feito(res);

      /* ---------- efeitos diretos (mestre) ---------- */
      case "aplicarDano":
      case "curar":
      case "aplicarEstado":
      case "removerEstado":
      case "ajustarPH": {
        var alvo = participante(estado, op.participante);
        if (!alvo) return { ok: false, motivo: "Participante desconhecido." };
        var e;
        if (tipo === "aplicarDano") e = { tipo: "dano", niveis: Math.max(0, inteiro(op.niveis)), especial: !!op.especial };
        if (tipo === "curar") e = { tipo: "cura", niveis: Math.max(0, inteiro(op.niveis)) };
        if (tipo === "aplicarEstado") {
          var estOp = Object.assign({}, obj(op.estado));
          if (estOp.homebrew) { var hbE = R().registrarEstadoHomebrew(estOp.homebrew); estOp.chave = hbE.chave; estOp.homebrew = hbE; }
          var chE = texto(estOp.chave, 40);
          if (!(K().ESTADO_POR_CHAVE || {})[chE] && !(K().ESTADOS_HOMEBREW || {})[chE]) return { ok: false, motivo: "Estado desconhecido." };
          e = { tipo: "estado", estado: Object.assign(estOp, { turnoAplicado: t.vez === alvo.id ? t.turnoId : null }), descartar: op.descartar };
        }
        if (tipo === "removerEstado") e = { tipo: "removerEstado", id: texto(op.estadoId, 80) };
        if (tipo === "ajustarPH") e = { tipo: "ph", delta: inteiro(op.delta) };
        efeitos = {}; efeitos[alvo.id] = [e];
        historico = op.motivo ? texto(op.motivo, 200) : "";
        return feito({ ok: true });
      }
      case "phDoMestre": {
        var afetado = participante(estado, op.afetado);
        if (!afetado || !afetado.jogador) return { ok: false, motivo: "Escolha a personagem de jogador afetada (p. 212)." };
        var bAf = blocoDe(estado, contexto, afetado);
        var pr = M().phDoMestre(op.efeito, bAf ? bAf.estado.ph : 0);
        if (!pr.ok) return pr;
        efeitos = {}; efeitos[afetado.id] = [{ tipo: "ph", delta: pr.delta }];
        registrar(estado, "Ponto de Herói do mestre: " + afetado.nome + (pr.delta > 0 ? " ganha 1 (prejudicada)." : " paga 1 (favorecida)."));
        return feito({ ok: true });
      }
      case "concederXP": {
        efeitos = {};
        var nomes = [];
        lista(op.concessoes).forEach(function (c) {
          var pc = participante(estado, c.participante);
          if (!pc || pc.tipo !== "ficha") return;
          var valor = limitar(inteiro(c.valor), -50, 50);
          if (!valor) return;
          var sessaoId = "a" + t.aventura + "s" + t.sessao;
          efeitos[pc.id] = [{ tipo: "xp", lancamento: { valor: valor, motivo: texto(c.motivo, 200) || "Fim da sessão", autor: texto(papel.usuario, 80), em: texto(contexto.agora, 40), sessao: sessaoId, criterios: obj(c.criterios) } }];
          /* Astuto (p. 44): +1 ao fim de cada sessão — uma vez por sessão
             (a identidade do lançamento impede repetir). */
          var bX = blocoDe(estado, contexto, pc);
          if (op.fimDaSessao !== false && bX && R().temProeza(bX, "astuto")) efeitos[pc.id].push({ tipo: "xp", lancamento: { id: "astuto-" + sessaoId, valor: 1, motivo: "Astuto: +1 ao fim da sessão", autor: texto(papel.usuario, 80), em: texto(contexto.agora, 40), sessao: sessaoId } });
          nomes.push(pc.nome + " +" + valor);
        });
        if (!nomes.length) return { ok: false, motivo: "Nenhuma concessão válida." };
        registrar(estado, "XP da sessão: " + nomes.join(", ") + ".");
        return feito({ ok: true });
      }
      case "notaPrivada":
        if (op.participante) estado.privado.participantes[op.participante] = texto(op.texto, 2000);
        else estado.privado.notas = texto(op.texto, 8000);
        return feito({ ok: true });
      case "registrarNota":
        registrar(estado, texto(op.texto, 400), { publico: op.publico !== false });
        return feito({ ok: true });

      /* ---------- recursos do personagem ---------- */
      case "ganharPH": {
        var pg = participante(estado, op.participante);
        if (!pg) return { ok: false, motivo: "Participante desconhecido." };
        if (!papel.mestre) return { ok: false, motivo: "O mestre confirma os ganhos de pontos de Herói." };
        var bG = blocoDe(estado, contexto, pg);
        if (!bG || !M().TIPOS[M().tipoValido(bG.tipo)].ph) return { ok: false, motivo: "Personagens do mestre não têm pontos de Herói (p. 212)." };
        efeitos = {}; efeitos[pg.id] = [{ tipo: "ph", delta: 1 }];
        /* Ajuda os demais (p. 80): quem foi ajudado DÁ um dos pontos
           dele a quem ajudou — nunca a si mesmo, nunca sem tirar do
           saldo de quem dá. */
        if (op.motivo === "ajuda") {
          if (!op.de) return { ok: false, motivo: "Diga quem foi ajudado: o ponto sai do saldo dele (p. 80)." };
          if (op.de === pg.id) return { ok: false, motivo: "Ninguém passa um ponto de Herói para si mesmo." };
          var doador = participante(estado, op.de), bD = blocoDe(estado, contexto, doador);
          if (!doador || !bD || !M().TIPOS[M().tipoValido(bD.tipo)].ph) return { ok: false, motivo: "Só a personagem de outro jogador passa um ponto de Herói." };
          if (bD.estado.ph < 1) return { ok: false, motivo: doador.nome + " não tem ponto de Herói para passar." };
          efeitos[doador.id] = [{ tipo: "ph", delta: -1, debito: true }];
        }
        if (op.motivo === "estado-gratuito") {
          var chG = texto(op.estado, 40);
          if (!(K().ESTADO_POR_CHAVE || {})[chG] && !(K().ESTADOS_HOMEBREW || {})[chG]) return { ok: false, motivo: "Escolha o estado gratuito (ele dura a cena)." };
          efeitos[pg.id].push({ tipo: "estado", estado: { chave: chG, duracao: { tipo: "cena" }, origem: "Estado gratuito", turnoAplicado: t.vez === pg.id ? t.turnoId : null } });
        }
        registrar(estado, pg.nome + " ganha 1 ponto de Herói (" + texto(op.motivo || "mestre", 40) + ").");
        return feito({ ok: true });
      }
      case "gastarPH": {
        var pp = participante(estado, op.participante);
        if (!pp) return { ok: false, motivo: "Participante desconhecido." };
        if (!podeControlar(papel, pp)) return { ok: false, motivo: "Você não controla esse participante." };
        var bp = blocoDe(estado, contexto, pp);
        var uso = { finalidade: texto(op.finalidade, 20), detalhe: texto(op.detalhe, 60) };
        var comXP = !!op.comprarComXP;
        if (!bp) return { ok: false, motivo: "Participante sem ficha." };
        if (!M().USOS_DE_PH[uso.finalidade]) return { ok: false, motivo: "Uso de ponto de Herói desconhecido." };
        /* Rápido (p. 45): uma ação ou movimento extra NO PRÓPRIO turno. */
        if (uso.finalidade === "proeza" && op.acaoExtra) {
          if (!R().temProeza(bp, "rapido")) return { ok: false, motivo: "A ação extra por ponto de Herói é da proeza Rápido." };
          if (t.emCombate && t.vez !== pp.id) return { ok: false, motivo: "A ação extra do Rápido vale no próprio turno." };
        }
        /* Ativar uma proeza: a proeza tem de estar ativa e ser das que
           se ativam com ponto de Herói; o que a ativação faz vem do
           catálogo (não da tela). */
        var defAt = null, extra = !!op.acaoExtra;
        if (uso.finalidade === "proeza") {
          var chAt = texto(op.proeza || op.detalhe, 60);
          defAt = chAt ? R().defProeza(bp, chAt) : null;
          if (!chAt && !extra) return { ok: false, motivo: "Diga qual proeza o ponto de Herói ativa." };
          if (chAt && !extra) {
            if (!defAt || !R().temProeza(bp, chAt)) return { ok: false, motivo: "Essa proeza não está ativa na ficha." };
            if (!lista(defAt.efeitos).some(function (e) { return e.tipo === "ativacao" || e.tipo === "forma"; })) return { ok: false, motivo: defAt.nome + " não se ativa com ponto de Herói." };
            if (chAt === "rapido") extra = true;
            uso.detalhe = chAt;
          }
        }
        if (extra && !R().temProeza(bp, "rapido")) return { ok: false, motivo: "A ação extra por ponto de Herói é da proeza Rápido." };
        if (extra && t.emCombate && t.vez !== pp.id) return { ok: false, motivo: "A ação extra do Rápido vale no próprio turno." };
        var pgG = pagarPH(bp, uso, turnoDe(estado, pp.id), comXP);
        if (!pgG.ok) return { ok: false, motivo: pgG.motivo };
        efeitos = {}; var lst = efeitos[pp.id] = pgG.efeitos.slice();
        if (extra && turnoCorrente(estado)) estado.turnoAtual.extras = Math.min(4, inteiro(estado.turnoAtual.extras) + 1);
        if (defAt && !extra) {
          if (lista(defAt.efeitos).some(function (e) { return e.tipo === "forma"; })) lst.push({ tipo: "forma", proeza: defAt.chave, ativar: true });
          if (defAt.aoAtivar && defAt.aoAtivar.estado) lst.push({ tipo: "estado", estado: { chave: defAt.aoAtivar.estado, duracao: { tipo: "indefinido" }, origem: defAt.nome } });
          if (defAt.chave === "atento") lst.push({ tipo: "removerEstado", chaves: ["surpreso"] });
        }
        if (uso.finalidade === "curar") lst.push({ tipo: "cura", niveis: limitar(inteiro(op.niveis, 2), 1, 2) });
        if (uso.finalidade === "ignorarEstado") lst.push({ tipo: "suspenderEstado", id: texto(op.estadoId, 80), turno: turnoDe(estado, pp.id) });
        registrar(estado, pp.nome + " gasta um ponto de Herói: " + (M().USOS_DE_PH[uso.finalidade] || {}).rotulo + (comXP ? " (comprado com 2 XP)" : "") + ".");
        return feito({ ok: true, compraXP: comXP });
      }
      case "alternarForma": {
        var pf = participante(estado, op.participante);
        if (!pf || !podeControlar(papel, pf)) return { ok: false, motivo: "Você não controla esse participante." };
        var bf = blocoDe(estado, contexto, pf);
        if (!R().temProeza(bf, op.proeza)) return { ok: false, motivo: "Sem essa proeza." };
        efeitos = {}; efeitos[pf.id] = [{ tipo: "forma", proeza: texto(op.proeza, 60), ativar: !!op.ativar }];
        return feito({ ok: true });
      }
      case "mudarTamanho": {
        var pt = participante(estado, op.participante);
        if (!pt || !podeControlar(papel, pt)) return { ok: false, motivo: "Você não controla esse participante." };
        var bt = blocoDe(estado, contexto, pt);
        var pelaProeza = R().temProeza(bt, "mudanca-de-tamanho");
        if (!papel.mestre && !pelaProeza) return { ok: false, motivo: "Só com Mudança de tamanho (ou o mestre)." };
        var novoTam = M().tamanhoValido(texto(op.tamanho, 20));
        var passos = Math.abs(M().TAMANHOS[novoTam].ordem - M().TAMANHOS[R().tamanhoAtual(bt)].ordem);
        if (!passos) return feito({ ok: true });
        efeitos = {}; efeitos[pt.id] = [];
        /* Mudança de tamanho (p. 40): uma categoria por movimento; com 1
           ponto de Herói, quantas quiser num movimento só. O mestre muda
           sem custo (efeito de fora, como uma poção). */
        var comPH = !!(op.gastarPH || op.comprarComXP);
        if (!(papel.mestre && op.foraDaEconomia)) {
          if (passos > 1 && !comPH && !economiaAtiva(estado) && !papel.mestre) return { ok: false, motivo: "Uma categoria por movimento: mais de uma de uma vez pede 1 ponto de Herói (p. 40)." };
          if (comPH) {
            var pgT = pagarPH(bt, { finalidade: "proeza", detalhe: "mudanca-de-tamanho" }, turnoDe(estado, pt.id), !!op.comprarComXP);
            if (!pgT.ok) return { ok: false, motivo: pgT.motivo };
            efeitos[pt.id] = pgT.efeitos.slice();
          }
          if (economiaAtiva(estado)) {
            var gtT = gastarDoTurno(estado, contexto, pt.id, "movimento", "tam-" + (inteiro(estado.seq) + 1), comPH ? 1 : passos, papel, op);
            if (!gtT.ok) return { ok: false, motivo: gtT.motivo };
          }
        }
        efeitos[pt.id].push({ tipo: "tamanho", valor: novoTam });
        return feito({ ok: true });
      }

      /* ---------- resoluções ---------- */
      case "iniciarResolucao": res = iniciarResolucao(estado, contexto, op, papel); return feito(res);
      case "definirAlvos": res = definirAlvos(estado, contexto, op, papel, rolar); return feito(res);
      case "rolarResolucao": res = rolarResolucao(estado, contexto, op, papel, rolar); return feito(res);
      case "converter": case "somarExtra": case "repetir": res = mexerNosDados(estado, contexto, op, papel, rolar); return feito(res);
      case "travar": res = travar(estado, contexto, op, papel, rolar); return feito(res);
      case "ajudar": res = ajudar(estado, contexto, op, papel, rolar); return feito(res);
      case "reagir": res = reagir(estado, contexto, op, papel, rolar); return feito(res);
      case "recusarReacao": res = reagir(estado, contexto, Object.assign({}, op, { recusar: true }), papel, rolar); return feito(res);
      case "converterReacao": res = mexerNaReacao(estado, contexto, Object.assign({}, op, { tipo: "converter" }), papel, rolar); return feito(res);
      case "travarReacao": res = mexerNaReacao(estado, contexto, Object.assign({}, op, { tipo: "travarReacao" }), papel, rolar); return feito(res);
      case "repetirReacao": res = mexerNaReacao(estado, contexto, Object.assign({}, op, { tipo: "repetir" }), papel, rolar); return feito(res);
      case "alocar": res = alocar(estado, contexto, op, papel); return feito(res);
      case "aplicarResolucao": res = aplicarResolucao(estado, contexto, op, papel); return feito(res);
      case "cancelarResolucao": res = cancelarResolucao(estado, contexto, op, papel); return feito(res);
      case "acaoGratuita": res = acaoGratuita(estado, contexto, op, papel); return feito(res);
    }
    return { ok: false, motivo: "Operação desconhecida." };
  }

  /* Bloco de jogo para um personagem ou criatura do livro. */
  /* O modelo (bestiário ou criatura Homebrew) vira um bloco de ficha:
     a conta mora no motor (RAMAHdA.blocoDoModelo), para o Catálogo e o
     Homebrew mostrarem a mesma saúde sem carregar a mesa. */
  function blocoDoModelo(mod, classe) { return R().blocoDoModelo(mod, classe); }

  /* ------------------------------------------------------------------
     Vista: o que um jogador vê (sem a parte privada do mestre, sem os
     ocultos, sem a ficha dos participantes do mestre).
     ------------------------------------------------------------------ */
  function vista(estadoOriginal, papel, contexto) {
    var e = normalizar(estadoOriginal);
    if (papel && papel.mestre) return e;
    var controla = lista(papel && papel.controla);
    e.privado = { notas: "", participantes: {} };
    if (e.mudou) Object.keys(e.mudou.de).forEach(function (a) { if (["vez", "combate", "cena"].indexOf(a) < 0 && !controla.some(function (id) { return a.indexOf("p:" + id + ":") === 0; })) delete e.mudou.de[a]; });
    var ocultos = {};
    e.participantes = e.participantes.filter(function (p) {
      if (p.oculto && controla.indexOf(p.id) < 0) { ocultos[p.id] = true; return false; }
      return true;
    }).map(function (p) {
      if (controla.indexOf(p.id) >= 0) return p;
      /* A conta de quem controla não é da conta dos outros. */
      if (p.tipo === "ficha") { var semDono = Object.assign({}, p); delete semDono.dono; return semDono; }
      var b = p.bloco;
      var publico = { id: p.id, tipo: p.tipo, nome: p.nome, jogador: p.jogador, classe: p.classe, area: p.area, ativo: p.ativo, revelar: p.revelar, ordem: p.ordem, publico: true };
      publico.bloco = null;
      publico.resumo = {
        tamanho: R().tamanhoAtual(b),
        saude: p.revelar.saude ? (function () { var c = R().capacidade(b).total; return { capacidade: c, dano: Math.min(c, b.estado.dano) }; })() : null,
        estados: p.revelar.estados ? b.estado.estados.map(function (x) { return { chave: x.chave, parametro: x.parametro, duracao: x.duracao }; }) : null,
        foraDeCombate: R().derivados(b).foraDeCombate,
      };
      return publico;
    });
    e.iniciativa.ordem = e.iniciativa.ordem.filter(function (id) { return !ocultos[id]; });
    e.registro = e.registro.filter(function (r) { return r.publico !== false; }).map(function (r) { var c = Object.assign({}, r); delete c.autor; return c; });
    e.resolucoes = e.resolucoes.filter(function (r) { return !r.oculta && !ocultos[r.ator]; }).map(function (r) {
      var c = copiar(r);
      delete c.autor;
      if (controla.indexOf(c.ator) < 0) {
        if (c.reserva) c.reserva = { dados: c.reserva.dados, limiar: c.reserva.limiar };
        delete c.ativos; delete c.outro; delete c.decisoes;
      }
      /* O que foi aplicado: cada um vê o texto que pode ver (a saúde e os
         estados de quem o mestre não mostra ficam de fora). */
      if (c.aplicado) c.aplicado = { mesa: c.aplicado.mesa, pessoas: lista(c.aplicado.pessoas).filter(function (x) { return !ocultos[x.pid]; }).map(function (x) {
        var meu = controla.indexOf(x.pid) >= 0;
        return { pid: x.pid, linhas: lista(x.linhas).map(function (l) { return { t: meu || l.p === undefined ? l.t : l.p }; }).filter(function (l) { return !!l.t; }) };
      }) };
      if (c.composicao) Object.keys(c.composicao).forEach(function (pid) {
        var pc = participante(e, pid);
        if (controla.indexOf(pid) < 0 && (!pc || (pc.tipo === "local" && obj(pc.revelar).saude === false))) delete c.composicao[pid];
      });
      /* Alvo ou ajudante oculto: some da resolução (nem os dados dele). */
      var deFora = lista(c.alvos).filter(function (a) { return ocultos[a.pid]; }).length;
      if (deFora && controla.indexOf(c.ator) >= 0) c.alvosOcultos = deFora;
      c.alvos = lista(c.alvos).filter(function (a) { return !ocultos[a.pid]; });
      c.ajudantes = lista(c.ajudantes).filter(function (a) { return !ocultos[a.pid]; });
      c.alvos.forEach(function (a) {
        if (a.reacao) delete a.reacao.autor;
        if (a.reacao && a.reacao.reserva && controla.indexOf(a.pid) < 0) a.reacao.reserva = { dados: a.reacao.reserva.dados, limiar: a.reacao.reserva.limiar };
      });
      return c;
    });
    e.competicoes = e.competicoes.filter(function (c) { return !c.oculta; }).map(function (c) {
      var x = copiar(c);
      x.participantes = x.participantes.filter(function (v) { return !ocultos[v.pid]; });
      if (x.resultado) {
        if (x.resultado.vencedor && ocultos[x.resultado.vencedor]) x.resultado.vencedor = "oculto";
        x.resultado.empatados = lista(x.resultado.empatados).map(function (id) { return ocultos[id] ? "oculto" : id; });
      }
      return x;
    });
    if (e.turnoAtual && ocultos[e.turnoAtual.pid]) e.turnoAtual = null;
    if (e.tempo.vez && ocultos[e.tempo.vez]) e.tempo.vez = "oculto";
    return e;
  }

  /* Pendências que pedem decisão de um papel (para a interface). */
  function pendenciasDe(estado, papel) {
    var out = [];
    pendentes(estado).forEach(function (r) {
      var ator = participante(estado, r.ator);
      if ((r.estado === "preparada" || r.estado === "rolada" || r.estado === "resolvida") && podeControlar(papel, ator)) out.push({ resolucao: r.id, tipo: r.estado, quem: r.ator });
      if (r.estado === "reacoes") r.alvos.forEach(function (a) {
        if ((!a.reacao || a.reacao.estado === "rolada") && podeControlar(papel, participante(estado, a.pid))) out.push({ resolucao: r.id, tipo: "reagir", quem: a.pid });
      });
    });
    return out;
  }

  /* ------------------------------------------------------------------
     Mesa local da ficha avulsa: o próprio personagem e oponentes
     digitados (participantes locais).
     ------------------------------------------------------------------ */
  function mesaLocal(bloco, nome) {
    var base = obj(bloco && bloco.local);
    var e = normalizar(base.mesa || {});
    if (!participante(e, "eu")) e.participantes.unshift(normalizarParticipante({ id: "eu", tipo: "ficha", fichaId: "eu", nome: nome || "Personagem", jogador: true, classe: bloco && bloco.tipo }, 0));
    var eu = participante(e, "eu");
    eu.nome = nome || eu.nome;
    e.tempo.aventura = bloco ? bloco.estado.tempo.aventura : 1;
    e.tempo.sessao = bloco ? bloco.estado.tempo.sessao : 1;
    e.tempo.cena = bloco ? bloco.estado.tempo.cena : 1;
    return e;
  }

  global.RAMAHdAMesa = {
    VERSAO: VERSAO,
    estadoVazio: estadoVazio, normalizar: normalizar, normalizarParticipante: normalizarParticipante, sincronizarFichas: sincronizarFichas,
    participante: participante, blocoDe: blocoDe, podeControlar: podeControlar, resolucao: resolucao, pendentes: pendentes,
    aplicar: aplicar, aplicarEfeitos: aplicarEfeitos, distribuirEfeitos: distribuirEfeitos, opcoesDeMagnificos: opcoesDeMagnificos, reservaDoAutor: reservaDoAutor, reservaDaReacao: reservaDaReacao,
    destinoDoEfeito: destinoDoEfeito, resumoAplicado: resumoAplicado, efeitoBaseDe: efeitoBaseDe, dirigida: dirigida, podeEmSi: podeEmSi, resultadoDoTeste: resultadoDoTeste, candidatosDaOpcao: candidatosDaOpcao, limiteDePessoas: limiteDePessoas, motivoDoPonto: motivoDoPonto, motivoDeRepetirComPH: motivoDeRepetirComPH,
    magnificosDisponiveis: magnificosDisponiveis, efeitosDaResolucao: efeitosDaResolucao, proezaServe: proezaServe, estadoEmTexto: estadoEmTexto, previaDaAplicacao: previaDaAplicacao, assinaturaDosEfeitos: assinaturaDosEfeitos, revalidar: revalidar,
    normalizarEfeitoMagia: normalizarEfeitoMagia, efeitoDaMagia: efeitoDaMagia, pocaoDisponivel: pocaoDisponivel, encerrada: encerrada,
    MAX_PENDENTES: MAX_PENDENTES, MAX_RESOLUCOES: MAX_RESOLUCOES, MAX_COMPETICOES: MAX_COMPETICOES,
    competicao: competicao, distanciaEntreAreas: distanciaEntreAreas, alcanceDaArma: alcanceDaArma, orcamentoDoTurno: orcamentoDoTurno, economiaAtiva: economiaAtiva,
    areasPorMovimento: areasPorMovimento, conferirPagamentos: conferirPagamentos, pagarPH: pagarPH, rolouDe: rolouDe,
    calcularIniciativa: calcularIniciativa, blocoDoModelo: blocoDoModelo, vista: vista, superada: superada, assuntosDe: assuntosDe, pendenciasDe: pendenciasDe, mesaLocal: mesaLocal,
    OPS_DO_MESTRE: OPS_DO_MESTRE, OPS_DO_PARTICIPANTE: OPS_DO_PARTICIPANTE, acaoDe: acaoDe, acaoDaResolucao: acaoDaResolucao, turnoDe: turnoDe,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/hda/mesa.js */
