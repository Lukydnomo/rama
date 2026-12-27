/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) no servidor (v9.0)
   =====================================================================
   O módulo `ordem2` — um sistema À PARTE de `ordem` (1ª edição): nada
   daqui lê ou grava o bloco `ordem`, as campanhas de Ordem I ou
   os suplementos dela.

     ler_ordem2     membro: o Mestre recebe a mesa inteira; o jogador, a
                    VISTA (sem nota privada, contexto, DT nem pistas não
                    descobertas; NPCs ocultos fora; NPCs só com a
                    situação). Com os personagens de Ordem II da campanha
                    e quais a conta conduz.
     ordem2_operar  TODA ação: uma operação com opId, validada pelo motor
                    (o MESMO do navegador, copiado abaixo) com o papel de
                    quem pede. Os dados são ROLADOS AQUI e entram no
                    histórico da campanha. PV, PD, marcadores, lesões e
                    usos moram na FICHA: a operação leva o opId para
                    dentro do bloco (operacoes) de cada ficha que muda.
                    A segunda chegada do mesmo opId devolve o estado sem
                    aplicar de novo; a de uma que parou entre as fichas e
                    a mesa a termina; configurações levam `rev`.

   As ferramentas só respondem numa campanha de Ordem II (exigirFerramenta
   'mesaOrdem2'); trocar o sistema guarda a mesa (CAMPANHA_ORDEM2).

   Nenhuma missão pronta mora aqui: pontos, pistas, desafios e encontros
   são os que o Mestre monta na mesa.

   DOCUMENTOS: uma pista pode apontar para um documento da campanha, pelo
   id. O jogador só recebe a ligação (id e nome) do que a conta dele já
   pode ver; do resto, nem sinal. O acesso só cresce por ordem do Mestre,
   ao revelar (`compartilhar`, com as contas que a tela dele mostrou).
   ===================================================================== */

function sistemaOrdem2() {
  return {
    id: 'ordem2',
    rotas: rotasDeOrdem2,
    fichaDoSistema: function (ficha) { return !!ficha && !!ficha.ordem2 && typeof ficha.ordem2 === 'object'; },
    projecao: function (ficha) {
      try { return { ordem2: RAMAOrdem2.resumoParaMesa(ficha.ordem2) }; }
      catch (erro) { return {}; }
    },
    projecaoDoSistema: function (proj) { return !!proj && !!proj.ordem2 && typeof proj.ordem2 === 'object'; },
    painel: function (proj, o) {
      var x = proj.ordem2;
      if (o.recursosVisiveis) return { ordem2: x };
      /* v9.21.1: escondido, nem perfil, ocupação e nível vão. */
      return { ordem2: { perfilRegras: x.perfilRegras } };
    },
    estadoDasMecanicas: { mesaOrdem2: ordem2TemMesa },
  };
}

/* v9.3: a evolução de uma ficha numa campanha de Ordem II é do servidor.
   Uma gravação comum (aba antiga, edição atrasada ou um navegador que
   mande outro nível) não muda o nível, os registros de evolução nem as
   habilidades ganhas por eles: ficam os gravados, que só mudam pelas
   operações da mesa (subirNivel, escolherMelhoria, definirNivel…).
   Ficha sem campanha (ou de campanha de outro sistema) segue livre: a
   própria ficha é a mesa local. */
function preservarEvolucaoDeOrdem2(ficha, registro, anterior) {
  if (!ficha || !ficha.ordem2 || typeof ficha.ordem2 !== 'object') return;
  /* v9.4: toda gravação passa pela MESMA normalização do navegador — a
     migração para as regras unificadas é gravada no fluxo normal, e uma
     aba antiga que mande `perfilRegras` não reintroduz o esquema velho. */
  try { ficha.ordem2 = RAMAOrdem2.normalizar(ficha.ordem2); } catch (erro) { /* fica como veio */ }
  if (!registro || !registro.campanhaId) return;
  var camp = campanhaInteira(registro.campanhaId);
  if (!camp || sistemaDaCampanha(camp).id !== 'ordem2') return;
  if (!anterior || !anterior.ok || !anterior.ficha || !anterior.ficha.ordem2) return;
  var antes = anterior.ficha.ordem2, novo = ficha.ordem2;
  try { antes = RAMAOrdem2.normalizar(antes); } catch (erro) { /* segue */ }
  novo.nivel = antes.nivel;
  novo.evolucao = antes.evolucao === undefined ? null : JSON.parse(JSON.stringify(antes.evolucao));
  var ganhas = (Array.isArray(antes.habilidades) ? antes.habilidades : []).filter(function (h) { return h && h.origemEvolucao; });
  novo.habilidades = (Array.isArray(novo.habilidades) ? novo.habilidades : []).filter(function (h) { return !(h && h.origemEvolucao); }).concat(JSON.parse(JSON.stringify(ganhas)));
}

function rotasDeOrdem2() {
  return {
    ler_ordem2: { publica: false, fn: acaoLerOrdem2 },
    ordem2_operar: { publica: false, fn: acaoOrdem2Operar },
  };
}

var MAX_OPS_ORDEM2 = 160;
/* Uma ação que mexe em fichas grava uma a uma, e a mesa por último. Antes da
   primeira, a mesa anota que ela começou (nenhum id tem ":"). Se a execução
   parar no meio, a repetição não passa por já feita. */
var COMECOU_ORDEM2 = 'comecou:', MAX_COMECOS_ORDEM2 = 12;

/* A anotação do começo: `comecou:<opId>|<dados>|<o que a mesa precisa para
   terminar, em JSON>` (o `inicio` do motor). null: não é uma. */
function comecoDaAcaoOrdem2(anotacao) {
  var m = /^comecou:([^|]*)\|?([^|]*)\|?([\s\S]*)$/.exec(String(anotacao));
  return m ? { texto: anotacao, opId: m[1], dados: m[2], inicio: m[3] ? lerJson(m[3], null) : null } : null;
}
function comecosDaMesaOrdem2(feitas) { return feitas.map(comecoDaAcaoOrdem2).filter(Boolean); }

/* As ações (com relação, item, cura ou ritual) que pararam no meio e que ESTA conta pode terminar: os
   pedidos, como ela os fez. */
function paradasDaMesaOrdem2(registro, estado, papel) {
  if (!registro || String(registro.opsJson).indexOf(COMECOU_ORDEM2) < 0) return [];
  var feitas = lerJson(registro.opsJson, []);
  return comecosDaMesaOrdem2(Array.isArray(feitas) ? feitas : []).filter(function (c) {
    var i = c.inicio;
    /* A relação é de uma missão; um item gasto continua por terminar. */
    return i && i.pedido && i.em && ((i.falta && i.falta.uso) || i.em[0] === estado.missao.numero) && (papel.mestre || papel.pode.indexOf(i.pedido.quem) >= 0);
  }).map(function (c) {
    var i = c.inicio, falta = i.falta || {};
    return i.pedido.relacao ? i.pedido : Object.assign({}, i.pedido, { retomar: c.opId, nome: String(falta.nome || ''), para: String(falta.para || '') });
  });
}

function roladorDeOrdem2(faces) {
  var f = Math.max(1, Math.floor(Number(faces) || 1));
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid());
  var n = 0;
  for (var i = 0; i < 4; i++) n = n * 256 + ((bytes[i] + 256) % 256);
  return (n % f) + 1;
}

function ordem2TemMesa(campanhaId) { return !!mesaLeveDaCampanha(ABAS.CAMPANHA_ORDEM2, campanhaId); }
function registroDaMesaOrdem2(campanhaId) { return mesaDaCampanha(ABAS.CAMPANHA_ORDEM2, campanhaId); }
function instalacaoDaMesaOrdem2() { return faltaAba(ABAS.CAMPANHA_ORDEM2); }
function estadoDaMesaOrdem2(registro) {
  return RAMAOrdem2Mesa.normalizar(registro ? lerJson(registro.dadosJson, {}) : {});
}

/* Os personagens de Ordem II da campanha: id, nome, dono e o resumo. */
function personagensDeOrdem2(campanhaId) {
  var regs = daCampanhaLeves(ABAS.PERSONAGENS, campanhaId);
  if (!regs.length) return [];
  var textos = lerCelulas(ABAS.PERSONAGENS, regs, 'resumo');
  return regs.map(function (r) { return { r: r, p: projecaoGuardada(textos[r._linha]) }; })
    .filter(function (x) { return !!x.p && x.p.tipo === 'ordem2'; })
    .map(function (x) { return { id: String(x.r.id), nome: String(x.r.nome || '').slice(0, 120), ownerId: String(x.r.ownerId || ''), resumo: x.p.ordem2 || null }; });
}

function papelNaMesaOrdem2(ctx, usuario, personagens) {
  var pode = personagens.filter(function (p) { return p.ownerId === String(usuario.id); }).map(function (p) { return p.id; });
  return { mestre: !!ctx.mestre, pode: pode };
}

/* Os documentos citados por alguma pista que ESTA conta pode ver. Sem
   pista ligada, a aba de documentos nem é lida. */
function documentosDasPistasOrdem2(ctx, estado, usuario) {
  var ids = RAMAOrdem2Mesa.documentosLigados(estado);
  if (!ids.length) return [];
  return daCampanha(ABAS.CAMPANHA_DOCUMENTOS, ctx.campanha.id).filter(function (d) { return ids.indexOf(String(d.id)) >= 0 && podeVerDocumento(d, ctx, usuario); });
}

function mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario) {
  var rev = registro ? Number(registro.rev) || 0 : 0;
  var docs = documentosDasPistasOrdem2(ctx, estado, usuario);
  var paradas = paradasDaMesaOrdem2(registro, estado, papel);
  var lista = personagens.map(function (p) {
    var x = { id: p.id, nome: p.nome, meu: p.ownerId === String(usuario.id), resumo: p.resumo };
    if (ctx.mestre) x.dono = p.ownerId;
    return x;
  });
  if (ctx.mestre) {
    return { mestre: true, rev: rev, estado: estado, personagens: lista, pode: papel.pode, paradas: paradas,
      documentos: docs.map(function (d) { return { id: String(d.id), nome: String(d.nome || ''), visiveis: (lerJson(d.visiveisJson, []) || []).map(String) }; }) };
  }
  var nomes = {};
  docs.forEach(function (d) { nomes[String(d.id)] = String(d.nome || ''); });
  return { mestre: false, rev: rev, vista: RAMAOrdem2Mesa.vista(estado, papel, { documentos: nomes }), personagens: lista, pode: papel.pode, paradas: paradas };
}

function acaoLerOrdem2(corpo, usuario) {
  var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
  if (!ctx.ok) return ctx;
  var foraDoSistema = exigirFerramenta(ctx, 'mesaOrdem2');
  if (foraDoSistema) return foraDoSistema;
  if (ctx.papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };
  var personagens = personagensDeOrdem2(ctx.campanha.id);
  var registro = registroDaMesaOrdem2(ctx.campanha.id);
  var estado = estadoDaMesaOrdem2(registro);
  var papel = papelNaMesaOrdem2(ctx, usuario, personagens);
  var dados = mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario);
  return { ok: true, rev: dados.rev, dados: dados };
}

function gravarMesaOrdem2(ctx, registro, estado, revAtual, feitas) {
  var json = JSON.stringify(estado);
  var voltas = 0;
  /* O registro, os testes antigos e as rolagens cedem primeiro. */
  while (json.length > MAX_CELULA && voltas < 20) {
    voltas++;
    estado.registro = estado.registro.slice(Math.ceil(estado.registro.length / 4) || 1);
    estado.privado = estado.privado.slice(Math.ceil(estado.privado.length / 4) || 1);
    estado.rolagens = estado.rolagens.slice(Math.ceil(estado.rolagens.length / 4) || 1);
    estado.testes = estado.testes.filter(function (t, i) { return t.estado === 'aguardando' || i > estado.testes.length / 2; });
    json = JSON.stringify(estado);
  }
  if (json.length > MAX_CELULA) return { ok: false, erro: 'dados_grandes' };
  var novo = { campanhaId: String(ctx.campanha.id), atualizadoEm: new Date().toISOString(), rev: revAtual + 1, opsJson: JSON.stringify(feitas.slice(-MAX_OPS_ORDEM2)), dadosJson: json };
  if (registro) atualizarLinha(ABAS.CAMPANHA_ORDEM2, registro._linha, Object.assign({}, registro, novo));
  else inserir(ABAS.CAMPANHA_ORDEM2, novo);
  marcarMesa(ctx.campanha.id, ['ordem2']);
  return { ok: true, rev: revAtual + 1 };
}

/* Os dados da ação vão na anotação do começo, `<faces>.<valor>` cada um:
   refeita, ela sai com os mesmos, e o registro diz o que as fichas receberam. */
function dadosDaAcaoOrdem2(guardados) {
  var fila = guardados ? guardados.split(',') : [], saiu = [];
  return {
    saiu: saiu,
    rolar: function (faces) {
      var g = (fila.shift() || '').split('.'), valor = Number(g[1]);
      /* Outra rolagem, porque a mesa mudou: daqui em diante os dados são novos. */
      if (g[0] !== String(faces) || !valor) { fila = []; valor = roladorDeOrdem2(faces); }
      saiu.push(faces + '.' + valor);
      return valor;
    },
  };
}

function anotarInicioOrdem2(ctx, registro, feitas, opId, dados, inicio) {
  /* Só as últimas guardam o que falta: a célula tem limite. Uma mais antiga
     ainda termina, sem dar nada além do que a ficha já recebeu. */
  var comecos = comecosDaMesaOrdem2(feitas), novo = COMECOU_ORDEM2 + opId + '|' + dados.join(',') + (inicio ? '|' + JSON.stringify(inicio) : ''), cabem = MAX_COMECOS_ORDEM2, ops;
  do {
    var antigas = comecos.slice(0, Math.max(0, comecos.length - cabem)).map(function (c) { return c.texto; });
    ops = JSON.stringify(feitas.map(function (f) { var c = antigas.indexOf(f) >= 0 ? comecoDaAcaoOrdem2(f) : null; return c ? COMECOU_ORDEM2 + c.opId + '|' + c.dados : f; }).concat(novo).slice(-MAX_OPS_ORDEM2));
  } while (ops.length > MAX_CELULA && --cabem >= 0);
  if (registro) {
    registro.opsJson = ops;
    if (registro._ordemDeclarada) atualizarLinha(ABAS.CAMPANHA_ORDEM2, registro._linha, registro);
    else atualizarCampos(ABAS.CAMPANHA_ORDEM2, registro, ['opsJson']);
    return registro;
  }
  inserir(ABAS.CAMPANHA_ORDEM2, { campanhaId: String(ctx.campanha.id), atualizadoEm: new Date().toISOString(), rev: 0, opsJson: ops, dadosJson: JSON.stringify(RAMAOrdem2Mesa.estadoVazio()) });
  return registroDaMesaOrdem2(ctx.campanha.id);
}

/* As fichas de Ordem II que a operação toca, lidas e normalizadas —
   todas desta campanha. `ilegiveis` recebe as que não se conseguiu ler:
   { id: a recusa }. */
function fichasDeOrdem2(campanhaId, ids, ilegiveis) {
  var saida = {};
  for (var i = 0; i < ids.length; i++) {
    if (saida[ids[i]]) continue;
    var reg = acharPor(ABAS.PERSONAGENS, 'id', String(ids[i]));
    if (!reg || String(reg.campanhaId || '') !== String(campanhaId)) continue;
    var lido = lerFichaDoPersonagem(reg);
    if (!lido.ok) {
      if (lido.erro !== 'nao_encontrado') ilegiveis[ids[i]] = acaoSemAFicha(reg, lido);
      continue;
    }
    var ficha = comVinculoDaColuna(lido.ficha, reg);
    if (String(ficha.tipoFicha || '') !== 'ordem2') continue;
    ficha.ordem2 = RAMAOrdem2.normalizar(ficha.ordem2);
    saida[ids[i]] = { registro: reg, ficha: ficha, antes: JSON.stringify(ficha.ordem2) };
  }
  return saida;
}

/* Grava as fichas que mudaram; o opId em cada uma faz a repetição não
   aplicar de novo. */
function gravarFichasDeOrdem2(carregadas, mapa, opId, campanhaId) {
  var quando = new Date().toISOString();
  var gravadas = 0, ids = Object.keys(carregadas);
  for (var i = 0; i < ids.length; i++) {
    var f = carregadas[ids[i]];
    f.ficha.ordem2 = mapa[ids[i]].bloco;
    if (JSON.stringify(f.ficha.ordem2) === f.antes) continue;
    if (f.ficha.ordem2.operacoes.indexOf(opId) < 0) f.ficha.ordem2.operacoes.push(opId);
    f.ficha.ordem2.operacoes = f.ficha.ordem2.operacoes.slice(-120);
    try { f.ficha.resumoOrdem2 = RAMAOrdem2.resumoParaMesa(f.ficha.ordem2); } catch (erro) { /* o painel recalcula */ }
    f.ficha.atualizadoEm = quando;
    f.registro.atualizadoEm = quando;
    f.registro.rev = (Number(f.registro.rev) || 0) + 1;
    var publicado = publicarFicha(f.registro, f.ficha, { operacao: opId });
    if (!publicado.ok) return Object.assign({ parcial: gravadas > 0 }, publicado);
    gravadas++;
  }
  if (gravadas) marcarMesa(campanhaId, ['personagens']);
  return { ok: true, gravadas: gravadas };
}

/* Rolagens feitas AQUI entram no histórico da campanha, com id derivado
   do opId: repetir a operação não cria outra linha. As do Mestre seguem
   "rolagens do mestre ocultas"; as de NPC oculto ficam ocultas. */
function registrarRolagensDeOrdem2(ctx, usuario, rolagens, opId, estado) {
  if (!rolagens || !rolagens.length) return;
  try {
    var config = lerJson(ctx.campanha.dadosJson, {});
    var ocultos = estado.combate.participantes.filter(function (p) { return p.oculto; }).map(function (p) { return p.id; });
    rolagens.forEach(function (r, i) {
      var id = ('o2-' + opId + '-' + i).slice(0, 80);
      if (acharPor(ABAS.CAMPANHA_ROLAGENS, 'id', id)) return;
      var ehNpc = String(r.quem || '').indexOf('npc-') === 0;
      var visibilidade = (ocultos.indexOf(r.quem) >= 0 || (ehNpc && ctx.mestre && config.rolagensMestreOcultas)) ? VIS_ROLAGEM_OCULTA : VIS_ROLAGEM_PUBLICA;
      var faces = (r.dados || []).map(function (d) { return d.valor; });
      var resultado = r.critico ? 'crítico' : r.falhaCritica ? 'falha crítica' : r.sucesso === true ? 'sucesso' : r.sucesso === false ? 'falha' : '';
      var parcelas = r.dt !== null && r.dt !== undefined ? [{ rotulo: 'DT', valor: r.dt }] : [];
      /* Uma cura diz a conta: os dados, cada bônus, para quem foi e quanto a ficha recuperou. */
      var bonus = 0;
      if (r.cura) { parcelas = RAMAOrdem2Mesa.parcelasDaCura(r); r.cura.partes.forEach(function (p) { bonus += p.valor; }); }
      var dados = { expressao: (r.dados || []).map(function (d) { return 'd' + d.faces; }).join('+') + (bonus ? '+' + bonus : ''), rolagens: faces, natural: null, total: r.total, selecao: null, parcelas: parcelas, critico: !!r.critico, servidor: true };
      inserir(ABAS.CAMPANHA_ROLAGENS, {
        id: id, campanhaId: ctx.campanha.id, autorUserId: usuario.id,
        personagemId: ehNpc ? '' : String(r.quem || ''), tipo: 'ordem2',
        nome: (String(r.nome || '') + ' · ' + String(r.rotulo || 'Teste')).slice(0, 120) + (resultado ? ' · ' + resultado : ''),
        visibilidade: visibilidade, criadoEm: new Date().toISOString(), dadosJson: JSON.stringify(dados),
      });
    });
    marcarMesa(ctx.campanha.id, ['rolagens'], config.rolagensLimpasEm || 0);
  } catch (erro) { /* o histórico é bônus: a operação já valeu */ }
}

function documentoDaCampanhaOrdem2(ctx, id) {
  var doc = acharPor(ABAS.CAMPANHA_DOCUMENTOS, 'id', String(id));
  return doc && String(doc.campanhaId) === String(ctx.campanha.id) ? doc : null;
}

/* Um ponto só ganha ligação com documento DESTA campanha. A que já estava
   gravada fica, mesmo que o documento tenha saído: a pista segue editável. */
function documentosDoPontoValem(ctx, estado, ponto) {
  var antes = {};
  estado.investigacao.pontos.forEach(function (p) { p.pistas.forEach(function (q) { if (q.documentoId) antes[q.id + '|' + q.documentoId] = true; }); });
  return RAMAOrdem2Mesa.normalizarPonto(ponto).pistas.every(function (q) {
    return !q.documentoId || antes[q.id + '|' + q.documentoId] || !!documentoDaCampanhaOrdem2(ctx, q.documentoId);
  });
}

/* O Mestre mandou compartilhar: quem conduz os personagens escolhidos passa
   a ver o documento. Só acrescenta, e só as contas que a tela dele mostrou
   (`contas`): uma conta a mais é recusa, não acesso em silêncio. Confere
   tudo antes de qualquer gravação. */
function conferirCompartilhamentoOrdem2(ctx, pedidos, personagens, contas) {
  var saida = { gravar: [] };
  if (!pedidos || !pedidos.length) return saida;
  var jogam = {}, mostradas = (Array.isArray(contas) ? contas : []).map(String);
  membrosDaCampanha(ctx.campanha.id).forEach(function (m) { if (m.papel !== PAPEL_ESPECTADOR && m.papel !== PAPEL_MESTRE) jogam[String(m.userId)] = true; });
  delete jogam[String(ctx.campanha.ownerId)];
  for (var i = 0; i < pedidos.length; i++) {
    var doc = documentoDaCampanhaOrdem2(ctx, pedidos[i].documentoId);
    if (!doc) return { recusa: 'dados_invalidos', motivo: 'Esse documento não está mais na campanha. A pista continua no quadro: revele sem compartilhar, ou troque a ligação.' };
    var visiveis = (lerJson(doc.visiveisJson, []) || []).map(String), novas = [];
    personagens.forEach(function (p) {
      if (pedidos[i].personagens.indexOf(p.id) >= 0 && jogam[p.ownerId] && visiveis.indexOf(p.ownerId) < 0 && novas.indexOf(p.ownerId) < 0) novas.push(p.ownerId);
    });
    if (novas.some(function (u) { return mostradas.indexOf(u) < 0; })) return { recusa: 'conflito', motivo: 'Quem conduz os personagens mudou em outra tela.' };
    if (novas.length) saida.gravar.push({ doc: doc, visiveis: visiveis.concat(novas) });
  }
  return saida;
}
function gravarCompartilhamentoOrdem2(ctx, lista) {
  lista.forEach(function (x) {
    x.doc.visiveisJson = JSON.stringify(x.visiveis);
    x.doc.atualizadoEm = new Date().toISOString();
    x.doc.rev = (Number(x.doc.rev) || 0) + 1;
    atualizarLinha(ABAS.CAMPANHA_DOCUMENTOS, x.doc._linha, x.doc);
  });
  if (lista.length) marcarMesa(ctx.campanha.id, ['documentos']);
}

function acaoOrdem2Operar(corpo, usuario) {
  var opId = String(corpo.opId || '');
  if (!/^[A-Za-z0-9_-]{8,80}$/.test(opId)) return { ok: false, erro: 'dados_invalidos' };
  var op = corpo.operacao && typeof corpo.operacao === 'object' && !Array.isArray(corpo.operacao) ? corpo.operacao : null;
  if (!op) return { ok: false, erro: 'dados_invalidos' };
  var tipo = String(op.tipo || '');
  var M = RAMAOrdem2Mesa;
  if (M.OPS_DO_MESTRE.indexOf(tipo) < 0 && M.OPS_DO_PERSONAGEM.indexOf(tipo) < 0) return { ok: false, erro: 'dados_invalidos' };

  return comTrava(function () {
    var ctx = contextoDaCampanha(corpo.campanhaId, usuario);
    if (!ctx.ok) return ctx;
    var foraDoSistema = exigirFerramenta(ctx, 'mesaOrdem2');
    if (foraDoSistema) return foraDoSistema;
    if (ctx.papel === PAPEL_ESPECTADOR) return { ok: false, erro: 'sem_permissao' };
    if (M.OPS_DO_MESTRE.indexOf(tipo) >= 0 && !ctx.mestre) return { ok: false, erro: 'sem_permissao' };
    var inst = instalacaoDaMesaOrdem2(); if (inst) return inst;

    var personagens = personagensDeOrdem2(ctx.campanha.id);
    var registro = registroDaMesaOrdem2(ctx.campanha.id);
    var revAtual = registro ? Number(registro.rev) || 0 : 0;
    var feitas = registro ? (lerJson(registro.opsJson, []) || []) : [];
    if (!Array.isArray(feitas)) feitas = [];
    var estado = estadoDaMesaOrdem2(registro);
    var papel = papelNaMesaOrdem2(ctx, usuario, personagens);

    var ids = M.fichasDaOperacao(estado, op, personagens.map(function (p) { return p.id; }));
    var ilegiveis = {}, carregadas = fichasDeOrdem2(ctx.campanha.id, ids, ilegiveis);
    var mapa = {};
    Object.keys(carregadas).forEach(function (pid) { mapa[pid] = { nome: String(carregadas[pid].registro.nome || carregadas[pid].ficha.nome || '').slice(0, 120), bloco: carregadas[pid].ficha.ordem2 }; });

    /* Repetição (clique duplo, reconexão, outra aba): nada de novo. A que
       parou no meio é refeita sobre a mesa de agora, e as fichas que já a
       receberam ficam como estão. */
    var comecos = comecosDaMesaOrdem2(feitas), pedido = JSON.stringify(M.pedidoQueVolta(op)), pedidoId = opId;
    var comeco = comecos.filter(function (c) { return c.opId === opId; })[0];
    /* O mesmo pedido, vindo de outra página: a relação dele já foi gasta, e o que
       falta é terminar aquele. Um item pode ter outras unidades: só se passa pelo
       mesmo uso na mesma cena, combate e rodada; depois, só pelo “Terminar”, que
       diz qual é (`retomar`) e nunca começa um uso novo. */
    var retomar = op.retomar ? String(op.retomar) : '';
    if (!comeco && pedido !== 'null' && feitas.indexOf(opId) < 0) {
      var aqui = JSON.stringify(M.ondeVale(estado, op));
      comeco = comecos.filter(function (c) {
        if (!c.inicio || JSON.stringify(c.inicio.pedido) !== pedido || !Array.isArray(c.inicio.em)) return false;
        if (retomar) return c.opId === retomar;
        if (!op.relacao) return JSON.stringify(c.inicio.em) === aqui;
        return c.inicio.em[0] === estado.missao.numero && Object.keys(mapa).some(function (pid) { return mapa[pid].bloco.operacoes.indexOf(c.opId) >= 0; });
      })[0];
      if (comeco) opId = comeco.opId;
    }
    if (retomar && !comeco && feitas.indexOf(opId) < 0) {
      if (feitas.indexOf(retomar) < 0) return { ok: false, erro: 'dados_invalidos', motivo: 'Não há mais nada para terminar aqui.' };
      return { ok: true, repetida: true, rev: revAtual, dados: mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario) };
    }
    var parou = !!comeco;
    var receberam = Object.keys(mapa).filter(function (pid) { return mapa[pid].bloco.operacoes.indexOf(opId) >= 0; });
    /* Quem receberia pode ter saído da campanha DEPOIS de receber. */
    var foraDaqui = parou && comeco.inicio && comeco.inicio.falta && comeco.inicio.falta.uso ? comeco.inicio.falta.uso.alvo : '';
    if (foraDaqui && !mapa[foraDaqui] && !ilegiveis[foraDaqui]) {
      var regFora = acharPor(ABAS.PERSONAGENS, 'id', String(foraDaqui)), lidoFora = regFora ? lerFichaDoPersonagem(regFora) : null;
      if (lidoFora && !lidoFora.ok && lidoFora.erro !== 'nao_encontrado') return acaoSemAFicha(regFora, lidoFora);
      if (lidoFora && lidoFora.ok && lidoFora.ficha.ordem2 && (lidoFora.ficha.ordem2.operacoes || []).indexOf(opId) >= 0) receberam.push(foraDaqui);
    }
    if (feitas.indexOf(opId) >= 0 || (receberam.length && !parou)) return { ok: true, repetida: true, rev: revAtual, dados: mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario) };
    if (M.OPS_COM_REV.indexOf(tipo) >= 0 && corpo.rev !== undefined && corpo.rev !== null && Number(corpo.rev) !== revAtual) {
      return { ok: false, erro: 'conflito', rev: revAtual, dados: mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario) };
    }

    if (tipo === 'ponto' && !documentosDoPontoValem(ctx, estado, op.ponto)) return { ok: false, erro: 'dados_invalidos', motivo: 'O documento escolhido não está nesta campanha. Escolha outro ou tire a ligação.' };

    var dados = dadosDaAcaoOrdem2(parou ? comeco.dados : '');
    var r = M.aplicar(estado, mapa, op, papel, dados.rolar, { ilegiveis: Object.keys(ilegiveis), receberam: receberam, parou: parou, inicio: parou ? comeco.inicio : null, opId: opId });
    if (r.ilegivel) return ilegiveis[r.ilegivel];
    if (r.conflito) return { ok: false, erro: 'conflito', motivo: r.motivo, rev: revAtual, dados: mesaOrdem2ParaCliente(ctx, registro, estado, papel, personagens, usuario) };
    if (!r.ok) {
      return { ok: false, erro: 'dados_invalidos', motivo: (receberam.length ? 'Esta ação parou no meio: ' + receberam.filter(function (pid) { return mapa[pid]; }).map(function (pid) { return mapa[pid].nome; }).join(', ') +
        (receberam.length > 1 ? ' já receberam' : ' já recebeu') + ' o que era da ficha, e a mesa não. Confira. ' : '') + (r.motivo || '') };
    }

    var docs = conferirCompartilhamentoOrdem2(ctx, r.documentos, personagens, op.contas);
    if (docs.recusa === 'conflito') return { ok: false, erro: 'conflito', motivo: docs.motivo, rev: revAtual, dados: mesaOrdem2ParaCliente(ctx, registro, estadoDaMesaOrdem2(registro), papel, personagens, usuario) };
    if (docs.recusa) return { ok: false, erro: docs.recusa, motivo: docs.motivo };

    /* As fichas primeiro (cada uma com o opId), depois o acesso aos documentos
       (repetir não muda nada) e a mesa por último. */
    receberam.forEach(function (pid) { if ((r.regravar || []).indexOf(pid) < 0) delete carregadas[pid]; });
    var emPartes = parou || Object.keys(carregadas).some(function (pid) { return JSON.stringify(mapa[pid].bloco) !== carregadas[pid].antes; });
    /* Refeita, a anotação acompanha o que mudou: sem ficha gravada, tudo; com
       alguma, só quanto a outra recuperou agora. */
    var inicio = r.inicio || null;
    if (parou && receberam.length) {
      inicio = comeco.inicio;
      if (r.inicio && r.inicio.falta && typeof r.inicio.falta.recuperou === 'number') inicio = Object.assign({}, inicio, { falta: Object.assign({}, inicio && inicio.falta, { recuperou: r.inicio.falta.recuperou }) });
    }
    if (emPartes && (!parou || JSON.stringify(inicio) !== JSON.stringify(comeco.inicio))) {
      registro = anotarInicioOrdem2(ctx, registro, feitas.filter(function (f) { return !parou || f !== comeco.texto; }), opId, parou && receberam.length ? comeco.dados.split(',') : dados.saiu, inicio);
    }
    var gf = gravarFichasDeOrdem2(carregadas, mapa, opId, ctx.campanha.id);
    if (!gf.ok) return gf;
    /* Com os dados guardados, a rolagem já é a que vale; sem eles, só depois
       de gravada a mesa. */
    if (emPartes) registrarRolagensDeOrdem2(ctx, usuario, r.rolagens, opId, estado);
    /* A relação que esta ação usou estava livre: outra que parou com ela não
       chegou a gastá-la, e não há o que terminar. */
    feitas = feitas.filter(function (f) {
      var c = comecoDaAcaoOrdem2(f), i = c && c.inicio && c.inicio.pedido;
      return !c || (c.opId !== opId && !(i && op.relacao && pedido !== 'null' && i.quem === op.quem && i.relacao === op.relacao));
    }).concat(opId, pedidoId !== opId ? [pedidoId] : []);
    gravarCompartilhamentoOrdem2(ctx, docs.gravar);
    var g = gravarMesaOrdem2(ctx, registro, M.normalizar(estado), revAtual, feitas);
    if (!g.ok) return g;
    if (!emPartes) registrarRolagensDeOrdem2(ctx, usuario, r.rolagens, opId, estado);

    var registroNovo = registroDaMesaOrdem2(ctx.campanha.id);
    var estadoNovo = estadoDaMesaOrdem2(registroNovo);
    var personagensNovos = personagensDeOrdem2(ctx.campanha.id);
    var eventos = (r.eventos || []).filter(function (e) { return ctx.mestre || !e.privado; }).map(function (e) { return e.texto; });
    return {
      ok: true, rev: g.rev,
      dados: mesaOrdem2ParaCliente(ctx, registroNovo, estadoNovo, papel, personagensNovos, usuario),
      resultado: { eventos: eventos, tocadas: r.tocadas, resultado: r.resultado || {} },
    };
  });
}

/* =====================================================================
   O MOTOR (cópia fiel de js/ordem2/; não edite aqui)
   ===================================================================== */

/* >>> js/ordem2/catalogo.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · catálogo
   ---------------------------------------------------------------------
   Os dados dos três playtests, com a fonte de cada um:

     Alpha  "Ordem Paranormal RPG 2 — Playtest Alpha" (pp. 14–26) e as
            fichas do Ato II (ZIP de extras do Alpha)
     Beta   "Ordem 2 — Playtest Beta, Missões 1 e 2" (pp. 2, 6–25) e as
            fichas dos ZIPs de extras do Beta (Missão 1 e Missão 2)
     Gamma  "Ordem Paranormal RPG 2 — Playtest Gamma v1.0" (pp. 44–111)
            e os extras dele: a fonte mais recente das regras gerais. O
            conteúdo novo (vocações, ocupações, níveis, equipamento…)
            fica em gamma.js, carregado logo depois deste arquivo.

   Precedência das regras gerais: Gamma → Beta → Alpha. O que veio antes
   continua valendo quando é compatível e não foi substituído.

   Nada aqui é texto do livro: são números, nomes e resumos próprios das
   regras, com a página. Onde as fontes divergem, DIVERGENCIAS diz qual
   comportamento o R.A.M.A. adota e qual teste o fixa (docs/ORDEM2.md).

   Ordem II é um sistema À PARTE do `ordem` (Ordem Paranormal, 1ª
   edição): nada de categoria, crédito, PE, SAN ou crítico de Ordem I.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  /* A versão destes DADOS (presets, catálogos). Uma ficha copiada de um
     preset guarda a versão de então; quando os dados mudarem, a ficha
     NÃO é atualizada sozinha — a tela só avisa. */
  var VERSAO_DADOS = 1;

  var FONTES = {
    alpha: { nome: "Playtest Alpha", curto: "Alpha" },
    alphaAto2: { nome: "Playtest Alpha — fichas do Ato II", curto: "Alpha Ato II" },
    beta: { nome: "Playtest Beta — Missões 1 e 2", curto: "Beta" },
    betaFichas: { nome: "Playtest Beta — fichas de personagens", curto: "Beta (fichas)" },
    gamma: { nome: "Playtest Gamma", curto: "Gamma" },
    gammaExtras: { nome: "Playtest Gamma — fichas e Arsenal da Van", curto: "Gamma (extras)" },
  };
  function referencia(fonte, pagina) {
    var f = FONTES[fonte] || { curto: fonte };
    return f.curto + (pagina ? " p. " + pagina : "");
  }

  /* ---------------------------------------------------------------
     PERFIS DE REGRAS E AMBIENTAÇÃO
     --------------------------------------------------------------- */
  /* v9.4: UM conjunto de regras. Os antigos "perfis de regras" ficam só
     como LEGADO: dizem de que playtest veio uma ficha, uma mesa ou um
     preset (Fonte) e qual ambientação ela usava — nunca escolhem regra. */
  var REGRAS = {
    id: "ordem2-unificada", versao: 2, nome: "Regras do Playtest Gamma",
    texto: "Playtest Gamma como referência das regras gerais; do Beta e do Alpha, o que continua compatível e não foi substituído. Não é edição oficial.",
  };
  var PERFIS_REGRAS = {
    "alpha-contemporaneo": { id: "alpha-contemporaneo", nome: "Playtest Alpha", curto: "Alpha", fonte: "alpha", ambientacao: "contemporaneo" },
    "beta-vigilia": { id: "beta-vigilia", nome: "Playtest Beta", curto: "Beta", fonte: "beta", ambientacao: "vigilia" },
  };
  PERFIS_REGRAS["gamma-contemporaneo"] = { id: "gamma-contemporaneo", nome: "Playtest Gamma", curto: "Gamma", fonte: "gamma", ambientacao: "contemporaneo" };
  var ORDEM_PERFIS_REGRAS = ["gamma-contemporaneo", "alpha-contemporaneo", "beta-vigilia"];
  var AMBIENTACOES = {
    contemporaneo: { nome: "Contemporâneo (Ordo Realitas)", curto: "Contemporâneo" },
    vigilia: { nome: "Contos da Vigília (Idade Média)", curto: "Contos da Vigília" },
  };
  var ORDEM_AMBIENTACOES = ["contemporaneo", "vigilia"];
  function ambientacaoValida(a) { if (AMBIENTACOES[a]) return a; if (PERFIS_REGRAS[a]) return PERFIS_REGRAS[a].ambientacao; return "contemporaneo"; }
  var TERMO_OCUPACAO = "Ocupação";

  /* ---------------------------------------------------------------
     ATRIBUTOS E DEGRAUS (Alpha p. 16; Beta p. 8)
     --------------------------------------------------------------- */
  var ATRIBUTOS = {
    fisico: { nome: "Físico", curto: "FÍS" },
    mente: { nome: "Mente", curto: "MEN" },
    emocao: { nome: "Emoção", curto: "EMO" },
  };
  var ORDEM_ATRIBUTOS = ["fisico", "mente", "emocao"];
  /* d20 só quando um efeito autoriza (Alpha p. 20; Beta p. 12). */
  var DEGRAUS = [4, 6, 8, 10, 12];
  var ESCALA_ATRIBUTO = { 4: "Abaixo da média", 6: "Média humana", 8: "Acima da média", 10: "Muito acima da média", 12: "Ápice humano", 20: "Sobre-humano (paranormal)" };
  var ESCALA_PERICIA = { 4: "Destreinado", 6: "Treinado", 8: "Especialista", 10: "Mestre", 12: "Grão-mestre", 20: "Sobre-humano (paranormal)" };

  /* ---------------------------------------------------------------
     PERÍCIAS — UMA lista (v9.4). Atributo-base e escopo do Beta (p. 9),
     com exemplos contemporâneos; Máquinas e Tecnologia (Alpha p. 17) e
     Animais (Beta p. 9) continuam. Nomes contemporâneos, com aliases de
     entrada: Bruxaria → Ocultismo, Ofício e Metalurgia → a chave
     `metalurgia` (rótulo "Ofício"). Metalurgia não vira Máquinas nem
     Tecnologia: são competências distintas.
     Gamma (pp. 101–105): Persuasão passou a se chamar Carisma e
     Pesquisar, Inspecionar. As CHAVES guardadas nas fichas continuam
     `persuasao` e `pesquisar`; os dois nomes são aceitos na entrada.
     Animais e Ofício não estão nas 20 do Gamma: ficam para a Vigília e
     para quem já tinha, sem virar Sobrevivência sozinhos.
     As listas de cada playtest ficam como FONTE (PERICIAS_ALPHA/BETA).
     --------------------------------------------------------------- */
  var PERICIAS = [
    ["acrobacia", "Acrobacia", "fisico", "Ginástica, equilíbrio e parkour (skate e patins, na ambientação contemporânea)."],
    ["animais", "Animais", "emocao", "Manejar e acalmar animais, montar e conduzir."],
    ["aptidao", "Aptidão", "mente", "Conhecimento em um campo específico (especialização)."],
    ["atletismo", "Atletismo", "fisico", "Correr, saltar, escalar, nadar, remar."],
    ["crime", "Crime", "fisico", "Furtar, abrir fechaduras, ocultar objetos, falsificar documentos."],
    ["disciplina", "Disciplina", "emocao", "Estudar, meditar, resistir a traumas e sustos."],
    ["enganacao", "Enganação", "emocao", "Mentir, disfarçar-se, seduzir."],
    ["furtividade", "Furtividade", "fisico", "Esconder-se, andar sem ser visto ou ouvido."],
    ["intimidar", "Intimidar", "emocao", "Assustar e coagir pessoas."],
    ["intuicao", "Intuição", "emocao", "\"Sexto sentido\" sobre pessoas e ambientes."],
    ["luta", "Luta", "fisico", "Atacar desarmado ou com armas corpo a corpo."],
    ["maquinas", "Máquinas", "mente", "Operar e consertar máquinas, dirigir veículos."],
    ["medicina", "Medicina", "mente", "Primeiros socorros, tratamentos, necropsias."],
    ["ocultismo", "Ocultismo", "mente", "Conhecimento sobre o paranormal (chamado Bruxaria na Vigília)."],
    ["metalurgia", "Ofício", "mente", "Fabricar e consertar objetos; a especialização diz o ofício (ex.: Metalurgia)."],
    ["percepcao", "Percepção", "mente", "Notar coisas pelos sentidos, revistar lugares."],
    ["persuasao", "Carisma", "emocao", "Convencer, causar boa impressão, negociar (Persuasão, no Alpha e no Beta)."],
    ["pesquisar", "Inspecionar", "mente", "Examinar documentos, objetos e cenas, analisar evidências (Pesquisar, no Alpha)."],
    ["pontaria", "Pontaria", "fisico", "Atacar com armas de arremesso ou de disparo."],
    ["sobrevivencia", "Sobrevivência", "mente", "Acampar, rastrear, orientar-se na natureza, lidar com animais."],
    ["tecnologia", "Tecnologia", "mente", "Operar dispositivos, hackear redes."],
    ["vigor", "Vigor", "fisico", "Fôlego, venenos, suportar ferimentos."],
  ];
  /* Fonte: as listas impressas de cada playtest (só consulta). */
  var PERICIAS_ALPHA = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var PERICIAS_BETA = ["acrobacia", "animais", "aptidao", "atletismo", "ocultismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "pesquisar", "luta", "medicina", "metalurgia", "percepcao", "persuasao", "pontaria", "sobrevivencia", "vigor"];
  /* Aptidão: a UNIÃO das especializações; a ambientação só ordena as
     sugestões. */
  var ESPECIALIZACOES = {
    contemporaneo: ["Artes", "Atualidades", "Burocracia", "Exatas", "Humanas", "Tática"],
    vigilia: ["Artes", "Erudição", "Folclore", "Guerra", "Nobreza", "Religião"],
  };
  var TODAS_ESPECIALIZACOES = ["Artes", "Atualidades", "Burocracia", "Erudição", "Exatas", "Folclore", "Guerra", "Humanas", "Nobreza", "Religião", "Tática"];
  function especializacoes(ambientacao) {
    var sug = ESPECIALIZACOES[ambientacaoValida(ambientacao)] || [];
    return sug.concat(TODAS_ESPECIALIZACOES.filter(function (e) { return sug.indexOf(e) < 0; }));
  }
  var ALIASES = { oficio: "metalurgia", "ofício": "metalurgia", bruxaria: "ocultismo", inspecionar: "pesquisar", carisma: "persuasao" };
  function chaveDePericia(chave) { var c = String(chave || "").toLowerCase(); return ALIASES[c] || c; }

  /* O argumento (antigo perfil) é ignorado: a lista é uma só. */
  function listaDePericias() {
    return PERICIAS.map(function (p) { return { chave: p[0], nome: p[1], atributo: p[2], texto: p[3] }; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt"); });
  }
  function pericia(_perfil, chave) {
    var c = chaveDePericia(chave);
    return listaDePericias().filter(function (p) { return p.chave === c; })[0] || null;
  }
  /* O nome da tela é o contemporâneo, em qualquer ambientação. */
  function nomeDaPericia(_perfil, chave) {
    var p = pericia(null, chave);
    return p ? p.nome : String(chave || "");
  }
  /* Compartilhar: Inspecionar, DT 10 (Gamma p. 76; a mesma perícia nos
     playtests anteriores). O Mestre pode trocar. */
  function periciaDePesquisa() { return "pesquisar"; }

  /* ---------------------------------------------------------------
     PERFIS (Alpha p. 14; Beta p. 6)
     --------------------------------------------------------------- */
  var PERFIS = {
    executor: { nome: "Executor", texto: "Age primeiro e insiste até conseguir." },
    analista: { nome: "Analista", texto: "Observa, entende e se prepara antes de agir." },
    vigilante: { nome: "Vigilante", texto: "Atento aos arredores; age primeiro e decide sob pressão." },
  };
  var ORDEM_PERFIS = ["executor", "analista", "vigilante"];

  /* A habilidade de perfil: o efeito mais recente (Gamma pp. 91–93). */
  var HABILIDADE_DE_PERFIL = { executor: "impeto", analista: "avaliacao", vigilante: "prontidao" };

  /* ---------------------------------------------------------------
     HABILIDADES
     `motor` diz ao motor (js/ordem2/motor.js) o que automatizar; o resto
     é confirmação narrativa. janela: acao | antes | depois | passiva |
     reacao | inicioCombate | inicioCena. limite: rodada | cena |
     cenaConflito | missao | porAlvoCena.
     --------------------------------------------------------------- */
  var HABILIDADES = {
    impeto: { nome: "Ímpeto", fonte: "gamma", pagina: 91, perfil: "executor",
      texto: "Barra com 3 espaços; cada falha num teste relevante preenche 1. Ação livre: 1 espaço dá +d4 num teste; 3 aumentam um atributo em um passo até o fim da cena. Esvazia no fim da cena.",
      motor: { tipo: "impeto", espacos: 3, zeraFimCena: true, opcoes: [{ custo: 1, efeito: "dado", faces: 4 }, { custo: 3, efeito: "passoAtributo" }] } },
    impeto_fervilhante: { nome: "Ímpeto Fervilhante", fonte: "betaFichas", ficha: "Malik",
      texto: "No início de cada cena, preenche 1 espaço da barra de ímpeto.", motor: { tipo: "impetoInicioCena", espacos: 1 } },
    avaliacao: { nome: "Análise", fonte: "gamma", pagina: 92, perfil: "analista",
      texto: "Uma ação dá 2 marcadores (máximo 4). Depois de rolar, cada marcador muda um dado em +1 ou −1, dentro das faces dele. Os não usados somem no fim da cena. (Avaliação, no Alpha.)",
      motor: { tipo: "analise", ganho: 2, maximo: 4, zeraFimCena: true } },
    leitura_combate: { nome: "Leitura de Combate", fonte: "beta", pagina: 7, ficha: "Rhiona",
      texto: "Em combate, gastar uma ação para se defender dá 1 marcador de Análise.", motor: { tipo: "marcadorAoDefender", ganho: 1 } },
    segredo_do_aco: { nome: "Segredo do Aço", fonte: "beta", pagina: 7, ficha: "Rhiona",
      texto: "Sabe usar equipamento marcial; um item vestido que dá pontos de armadura dá 1 ponto a mais.", motor: { tipo: "armaduraExtra", valor: 1 } },
    prontidao: { nome: "Prontidão", fonte: "gamma", pagina: 93, perfil: "vigilante",
      texto: "Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar de novo (ou fazer o outro rolar de novo) um dado que não deu 1.",
      motor: { tipo: "prontidao", pd: 2, limite: "rodada" } },
    antecipacao_tatica: { nome: "Antecipação Tática", fonte: "betaFichas", ficha: "Sira",
      texto: "No início de qualquer combate, gaste 2 PD para ganhar uma rodada em que age antes dos demais.", motor: { tipo: "rodadaAntecipada", pd: 2 } },
    foco_mental: { nome: "Foco Mental", fonte: "alpha", pagina: 15,
      texto: "Num teste mental (com o atributo Mente), gaste PD para receber um dado bônus. O custo e o dado dependem da ficha.",
      motor: { tipo: "dadoPorPd", atributo: "mente", pd: 2, faces: 4 } },
    olhar_infalivel: { nome: "Olhar Infalível", fonte: "alphaAto2", ficha: "Amanda",
      texto: "Num teste de examinar, gaste 2 PD para rolar de novo um dos dados.", motor: { tipo: "rerrolarExaminar", pd: 2 } },
    amor_descoberta: { nome: "Amor pela Descoberta", fonte: "alphaAto2", ficha: "Antônio",
      texto: "Quando examina um ponto de interesse e recebe informação nova, recupera 1 PD.", motor: { tipo: "pdAoDescobrir", pd: 1 } },
    mentoria: { nome: "Mentoria", fonte: "alphaAto2", ficha: "Antônio e Cavan",
      texto: "Ao ajudar, faça um teste da perícia usada contra DT 7. Se passar, quem foi ajudado pode trocar um dos dados dele pela sua rolagem alta.", motor: { tipo: "mentoria", dt: 7 } },
    incansavel: { nome: "Incansável", fonte: "alphaAto2", ficha: "Heitor",
      texto: "Uma vez por cena de conflito, gaste 5 PV para fazer uma ação extra.", motor: { tipo: "acaoExtraPorPv", pv: 5, limite: "cenaConflito" } },
    linha_de_tiro: { nome: "Linha de Tiro", fonte: "alphaAto2", ficha: "Heitor",
      texto: "Proficiência com armas de fogo; num ataque com elas, gaste 4 PD para +d10.", motor: { tipo: "dadoEmAtaque", categoria: "fogo", pd: 4, faces: 10 } },
    estoico: { nome: "Estoico", fonte: "alphaAto2", ficha: "Raven",
      texto: "+d6 em testes de trauma; na primeira vez em cada cena em que faz um teste de trauma, recupera 9 PD.", motor: { tipo: "estoico", faces: 6, pd: 9 } },
    para_bellum: { nome: "Para Bellum", fonte: "alphaAto2", ficha: "Raven",
      texto: "Proficiência com armas de fogo; dano com elas +2.", motor: { tipo: "danoPorCategoria", categoria: "fogo", valor: 2 } },
    tecnica_medicinal: { nome: "Técnica Medicinal", fonte: "alphaAto2", ficha: "Val",
      texto: "Efeitos de cura que você usa curam +1 PV (ou +1 PV por dado).", motor: { tipo: "curaExtra", valor: 1 } },
    varredura_ampla: { nome: "Varredura Ampla", fonte: "alphaAto2", ficha: "Val",
      texto: "Ao investigar um ponto de interesse, escolha duas perícias e receba as informações de ambas.", motor: { tipo: "duasPericias" } },
    esquiva: { nome: "Esquiva", fonte: "betaFichas", ficha: "Rowan",
      texto: "Uma vez por rodada, ao sofrer um ataque, faça um teste de Acrobacia oposto como ação livre; se vencer, evita o ataque.", motor: { tipo: "esquiva", limite: "rodada" } },
    espectro_lobo: { nome: "Espectro, o Lobo", fonte: "betaFichas", ficha: "Rowan",
      texto: "Um lobo parceiro dá +d6 em ataques corpo a corpo; se esse dado der 1, o lobo se machuca e não ajuda até o fim da cena.", motor: { tipo: "parceiro", faces: 6, ataque: "corpo" } },
    arsenal_herborista: { nome: "Arsenal de Herborista", fonte: "betaFichas", ficha: "Muirenn",
      texto: "Preparados de uso único (uma ação e um alvo): tônico de urtiga-feroz (Físico +1 passo por uma cena), bálsamo de confrei (2d4 PV; outro alvo fica parado na rodada) e pote de vespa (ataque à distância com Sobrevivência, dano RA+1; o alvo que sobreviver perde a próxima ação).",
      motor: { tipo: "consumiveis" } },
    curandeiro: { nome: "Curandeiro", fonte: "betaFichas", ficha: "Cavan",
      texto: "Uma ação e 2 PD: teste de Medicina (DT 7); se passar, cura PV do aliado iguais à RA. Uma vez por cena em cada alvo.", motor: { tipo: "curaPorTeste", pd: 2, dt: 7, pericia: "medicina", limite: "porAlvoCena" } },
    sorrateiro: { nome: "Sorrateiro", fonte: "betaFichas", ficha: "Sira",
      texto: "Num teste de Crime ou Furtividade, gaste 3 PD para +d8.", motor: { tipo: "dadoPorPd", pericias: ["crime", "furtividade"], pd: 3, faces: 8 } },
    guardia: { nome: "Guardiã", fonte: "betaFichas", ficha: "Sorcha",
      texto: "+1 PV por patamar (já anotado na ficha). Uma vez por rodada, quando um aliado em alcance curto sofre um ataque, gaste 2 PD para se tornar o alvo.", motor: { tipo: "redirecionarAtaque", pd: 2, limite: "rodada" } },
    instinto_sobrevivencia: { nome: "Instinto de Sobrevivência", fonte: "betaFichas", ficha: "Sorcha",
      texto: "Com metade ou menos dos PV máximos, recebe um aumento de passo em todos os testes.", motor: { tipo: "passoComPvBaixo" } },
    heranca: { nome: "Herança", fonte: "betaFichas", ficha: "Cormac",
      texto: "A categoria de riqueza aumenta em 1 (as regras de compra virão depois).", motor: { tipo: "narrativa" } },
    plano_estrategico: { nome: "Plano Estratégico", fonte: "betaFichas", ficha: "Cormac",
      texto: "Uma ação e 3 PD: teste de Aptidão (Guerra) contra DT 7. Se passar, o grupo recebe d6, mais d6 a cada 3 pontos acima da DT, para gastar em testes até o fim da cena.",
      motor: { tipo: "reservaDeGrupo", pd: 3, dt: 7, pericia: "aptidao", especializacao: "Guerra", faces: 6 } },
  };

  /* As habilidades de perfil ANTIGAS (v9.0–9.3): o id antigo leva à
     unificada; o texto original fica na procedência da ficha. */
  var HABILIDADES_LEGADAS = {
    impeto_alpha3: { nova: "impeto", nome: "Ímpeto", fonte: "alpha", pagina: 15, texto: "Barra com 3 espaços; cada teste falho preenche 1. Gaste 1 espaço para +d4 num teste ou 3 para aumentar um atributo em um passo até o fim da cena." },
    impeto_alpha5: { nova: "impeto", nome: "Ímpeto", fonte: "alphaAto2", pagina: null, texto: "Barra com 5 espaços; cada teste falho preenche 1. Gaste 1 para +d4, 2 para +d10, 3 para aumentar um atributo até o fim da cena ou 5 para uma ação extra na rodada.",
      /* A exceção de Heitor, mantida no Gamma: só da ficha dele. */
      param: { espacos: 5, opcoes: [{ custo: 1, efeito: "dado", faces: 4 }, { custo: 2, efeito: "dado", faces: 10 }, { custo: 3, efeito: "passoAtributo" }] },
      textoAtual: "Barra com 5 espaços; cada falha num teste relevante preenche 1. Ação livre: 1 espaço dá +d4 num teste, 2 dão +d10 e 3 aumentam um atributo em um passo até o fim da cena. Esvazia no fim da cena." },
    impeto_beta: { nova: "impeto", nome: "Ímpeto", fonte: "betaFichas", pagina: null, texto: "Barra com 5 espaços; cada teste falho preenche 1. Ação livre: 1 espaço dá +d4 num teste; 3 aumentam um atributo até o fim da cena; 3 dão uma ação extra em cena de conflito. Esvazia no fim da cena." },
    analise_beta: { nova: "avaliacao", nome: "Análise", fonte: "beta", pagina: 7, texto: "Uma ação dá 2 marcadores (máximo 4). Depois de rolar, cada marcador muda um dado em +1 ou −1, dentro das faces dele. Os não usados somem no fim da cena." },
    avaliacao_alpha: { nova: "avaliacao", nome: "Avaliação", fonte: "alphaAto2", pagina: null, texto: "Uma ação e 2 PD para observar um ser ou ambiente: recebe 2 dados bônus d4 para testes relativos a ele (+2d4 num teste ou +d4 em dois). No máximo 2 dados por esta habilidade." },
    prontidao_alpha: { nova: "prontidao", nome: "Prontidão", fonte: "alphaAto2", pagina: null, texto: "No início de qualquer conflito, gaste 3 PD para ganhar uma rodada em que age antes dos demais personagens e NPCs." },
    prontidao_beta: { nova: "prontidao", nome: "Prontidão", fonte: "betaFichas", pagina: null, texto: "Uma vez por rodada, quando você ou outro ser em alcance curto faz um teste, gaste 2 PD para rolar de novo um dado que não deu 1. Em combate, pode agir na fase da ação ou em fases posteriores, e depois das rolagens daquela fase." },
  };
  function refDeHabilidade(ref) { return HABILIDADES_LEGADAS[ref] ? HABILIDADES_LEGADAS[ref].nova : ref; }

  /* ---------------------------------------------------------------
     OCUPAÇÕES (Alpha) E VOCAÇÕES (Beta)
     `habilidade`: documentada para a ocupação (a ficha só tem as duas de
     criação). `vistas`: habilidades que aparecem em fichas dela, mas sem
     dizer qual é a da ocupação — a criação guiada só dá uma se a
     pessoa escolher explicitamente.
     --------------------------------------------------------------- */
  /* v9.4: UM catálogo ("Ocupação" na tela; "Vocação" fica nas citações
     do Beta). `ambientacoes`: onde ela é sugerida; dá para pesquisar
     nas outras e escrever uma própria. Ids preservados. */
  var OCUPACOES = [
    { id: "cientista", ambientacoes: ["contemporaneo"], nome: "Cientista", habilidade: "foco_mental", nota: "Alan (nível 2) tem só Ímpeto e Foco Mental: Foco Mental é a de ocupação.", vistas: ["foco_mental", "avaliacao", "olhar_infalivel"] },
    { id: "professor", ambientacoes: ["contemporaneo", "vigilia"], nome: "Professor", habilidade: "", vistas: ["amor_descoberta", "mentoria", "curandeiro"] },
    { id: "policial", ambientacoes: ["contemporaneo"], nome: "Policial", habilidade: "", vistas: ["incansavel", "linha_de_tiro"] },
    { id: "militar", ambientacoes: ["contemporaneo"], nome: "Militar", habilidade: "", vistas: ["estoico", "para_bellum"] },
    { id: "medico", ambientacoes: ["contemporaneo"], nome: "Médico", habilidade: "", vistas: ["tecnica_medicinal", "varredura_ampla"] },
    { id: "ferreira", ambientacoes: ["vigilia"], nome: "Ferreira", habilidade: "", vistas: ["leitura_combate", "segredo_do_aco"] },
    { id: "adestrador", ambientacoes: ["vigilia"], nome: "Adestrador", habilidade: "", vistas: ["esquiva", "espectro_lobo"] },
    { id: "herborista", ambientacoes: ["vigilia"], nome: "Herborista", habilidade: "arsenal_herborista", nota: "Muirenn tem só Ímpeto e Arsenal de Herborista.", vistas: ["arsenal_herborista"] },
    { id: "explorador", ambientacoes: ["vigilia"], nome: "Explorador", habilidade: "impeto_fervilhante", nota: "Malik tem só Ímpeto e Ímpeto Fervilhante.", vistas: ["impeto_fervilhante"] },
    { id: "viking", ambientacoes: ["vigilia"], nome: "Viking", habilidade: "", vistas: ["antecipacao_tatica", "sorrateiro"] },
    { id: "talentosa", ambientacoes: ["vigilia"], nome: "Talentosa", habilidade: "", vistas: ["guardia", "instinto_sobrevivencia"] },
    { id: "aristocrata", ambientacoes: ["vigilia"], nome: "Aristocrata", habilidade: "", vistas: ["heranca", "plano_estrategico"] },
  ];

  /* As ocupações sugeridas primeiro para a ambientação; as outras depois. */
  function ocupacoes(ambientacao) {
    var a = ambientacaoValida(ambientacao);
    return OCUPACOES.filter(function (o) { return o.ambientacoes.indexOf(a) >= 0; }).concat(OCUPACOES.filter(function (o) { return o.ambientacoes.indexOf(a) < 0; }));
  }
  function ocupacao(id) { return OCUPACOES.filter(function (o) { return o.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     RELAÇÕES (Gamma pp. 108–109)
     --------------------------------------------------------------- */
  var GRAUS_RELACAO = {
    1: { nome: "Afinidade", dado: 6, recuperar: null, acaoExtra: false },
    2: { nome: "Vínculo", dado: 8, recuperar: "2d4", acaoExtra: false },
    3: { nome: "Devoção", dado: 12, recuperar: "2d8", acaoExtra: true },
  };

  /* ---------------------------------------------------------------
     TABELAS (Gamma pp. 52, 59 e 60)
     --------------------------------------------------------------- */
  var FALHA_CRITICA = [
    { d: 1, nome: "Vexame", texto: "Descreva a falha de forma vergonhosa. Sem efeito em regras.", efeito: null },
    { d: 2, nome: "Machucado", texto: "Físico −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "fisico", n: -1, expira: "cena" } },
    { d: 3, nome: "Desatenção", texto: "Mente −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "mente", n: -1, expira: "cena" } },
    { d: 4, nome: "Irritação", texto: "Emoção −1 passo até o fim da cena.", efeito: { tipo: "passoAtributo", alvo: "emocao", n: -1, expira: "cena" } },
    { d: 5, nome: "Acidente", texto: "Perde 1d4 PV.", efeito: { tipo: "perda", recurso: "pv", dado: 4 } },
    { d: 6, nome: "Frustração", texto: "Perde 1d4 PD.", efeito: { tipo: "perda", recurso: "pd", dado: 4 } },
    { d: 7, nome: "Perda", texto: "Um item carregado (ou espaço de compra) se perde.", efeito: { tipo: "narrativa" } },
    { d: 8, nome: "Nenhum efeito adicional", texto: "Só a falha.", efeito: null },
  ];
  /* Lesões (Gamma p. 59). `cura`: dura até ser curada. As antigas do
     Beta usam os mesmos ids, então as lesões já anotadas continuam. */
  var LESOES = [
    { de: 1, ate: 4, id: "morteSubita", nome: "Morte Súbita", texto: "O personagem morre.", efeito: { tipo: "morte" } },
    { de: 5, ate: 10, id: "morteLenta", nome: "Morte Lenta", texto: "Recupera 1 PV e acorda; age na rodada seguinte e morre ao fim dela. Nada impede.", efeito: { tipo: "morteLenta" } },
    { de: 11, ate: 11, id: "laceracao", nome: "Laceração Profunda", cura: true, acumula: true, texto: "Máximo de PV −2 (acumula).", efeito: { tipo: "pvMax", valor: -2 } },
    { de: 12, ate: 12, id: "semOlho", nome: "Olho Perdido", cura: true, texto: "−1 em Percepção e Pontaria.", efeito: { tipo: "modPericia", pericias: { percepcao: -1, pontaria: -1 } } },
    { de: 13, ate: 13, id: "semMao", nome: "Mão Perdida", cura: true, texto: "Só empunha um item; tarefas de duas mãos: −1 passo ou falha, a critério do Mestre.", efeito: { tipo: "umaMao" } },
    { de: 14, ate: 14, id: "semPe", nome: "Perna Perdida", cura: true, texto: "−2 passos em movimentar-se e em perseguição a pé.", efeito: { tipo: "semPerna", valor: -2 } },
    { de: 15, ate: 15, id: "tendao", nome: "Tendão Comprometido", cura: true, texto: "−2 em Acrobacia.", efeito: { tipo: "modPericia", pericias: { acrobacia: -2 } } },
    { de: 16, ate: 16, id: "musculo", nome: "Músculo Comprometido", cura: true, texto: "−2 em Atletismo.", efeito: { tipo: "modPericia", pericias: { atletismo: -2 } } },
    { de: 17, ate: 17, id: "orgaoInterno", nome: "Órgão Interno Comprometido", cura: true, texto: "−2 em Vigor.", efeito: { tipo: "modPericia", pericias: { vigor: -2 } } },
    { de: 18, ate: 18, id: "orgaoSensorial", nome: "Órgão Sensorial Comprometido", cura: true, texto: "−2 em Percepção.", efeito: { tipo: "modPericia", pericias: { percepcao: -2 } } },
    { de: 19, ate: 19, id: "cicatriz", nome: "Cicatriz Assustadora", cura: true, texto: "−2 em Carisma e +1 em Intimidar.", efeito: { tipo: "modPericia", pericias: { persuasao: -2, intimidar: 1 } } },
    { de: 20, ate: 99, id: "surto", nome: "Surto de Adrenalina", texto: "Sem sequelas; recupera 1 PV.", efeito: { tipo: "recupera", recurso: "pv", valor: 1 } },
  ];
  /* Traumas (Gamma p. 60). `cura`: dura até ser curado (6–10). */
  var TRAUMAS = [
    { de: 1, ate: 5, id: "colapso", nome: "Colapso Total", texto: "A mente sucumbe: o personagem está perdido.", efeito: { tipo: "colapso" } },
    { de: 6, ate: 6, id: "tept", nome: "Estresse Pós-Traumático", cura: true, texto: "Dano emocional sofrido +1.", efeito: { tipo: "danoEmocionalExtra", valor: 1 } },
    { de: 7, ate: 7, id: "degradacao", nome: "Degradação Cognitiva", cura: true, texto: "−1 em Mente.", efeito: { tipo: "modAtributo", atributo: "mente", valor: -1 } },
    { de: 8, ate: 8, id: "macula", nome: "Mácula Psíquica", cura: true, texto: "−1 em Emoção.", efeito: { tipo: "modAtributo", atributo: "emocao", valor: -1 } },
    { de: 9, ate: 9, id: "chaga", nome: "Chaga da Alma", cura: true, texto: "Máximo de PD −2.", efeito: { tipo: "pdMax", valor: -2 } },
    { de: 10, ate: 10, id: "retracao", nome: "Retração Defensiva", cura: true, texto: "−2 em Carisma e Intuição.", efeito: { tipo: "modPericia", pericias: { persuasao: -2, intuicao: -2 } } },
    { de: 11, ate: 13, id: "panico", nome: "Pânico", texto: "Recebe um dado de pavor até o fim da cena.", efeito: { tipo: "pavor" } },
    { de: 14, ate: 15, id: "surtoPsicotico", nome: "Surto", texto: "Na próxima ação, ataca um ser ao acaso, amigo ou inimigo.", efeito: { tipo: "narrativa" } },
    { de: 16, ate: 17, id: "desorientacao", nome: "Desorientação", texto: "Fica confuso até o fim da cena.", efeito: { tipo: "condicao", condicao: "confuso" } },
    { de: 18, ate: 19, id: "estupor", nome: "Estupor Catatônico", texto: "Perde a próxima ação.", efeito: { tipo: "perdeAcao" } },
    { de: 20, ate: 99, id: "injecao", nome: "Injeção de Ânimo", texto: "Sem sequelas; recupera 1 PD.", efeito: { tipo: "recupera", recurso: "pd", valor: 1 } },
  ];
  function daTabela(tabela, n) {
    for (var i = 0; i < tabela.length; i++) if (n >= tabela[i].de && n <= tabela[i].ate) return tabela[i];
    return n < 1 ? tabela[0] : tabela[tabela.length - 1];
  }
  /* Patamares (Gamma pp. 106 e 110): os níveis, o maior dado em
     atributos e perícias e o bônus no d20 das tabelas de lesão e trauma.
     A entrada vazia é das fichas antigas, que ainda não dizem o seu. */
  var PATAMARES = {
    "": { nome: "Não informado", bonus: 0, maxAtributo: 12, maxPericia: 12 },
    iniciante: { nome: "Iniciante", bonus: 0, de: 1, ate: 2, maxAtributo: 10, maxPericia: 6 },
    veterano: { nome: "Veterano", bonus: 1, de: 3, ate: 5, maxAtributo: 10, maxPericia: 8 },
    elite: { nome: "Elite", bonus: 2, de: 6, ate: 8, maxAtributo: 12, maxPericia: 10 },
    lenda: { nome: "Lenda", bonus: 3, de: 9, ate: 10, maxAtributo: 12, maxPericia: 12 },
  };

  /* ---------------------------------------------------------------
     COMBATE (Gamma pp. 65–69; as quatro fases são do Beta)
     --------------------------------------------------------------- */
  /* Três fases (Beta pp. 18–21: Geral → Distância → Corpo a corpo) ou as
     quatro das missões (Beta pp. 32 e 69: Suporte → Distância → Corpo a
     corpo → Final). Uma ação "geral" vai para Suporte ou para Final
     conforme `fase4` — trocar a ordem no meio da cena remapeia as
     declarações, sem perder ação (faseDaAcao, mesa.configurarFases). */
  var FASES = {
    geral: { nome: "Fase Geral", texto: "Qualquer ação, exceto ataques." },
    suporte: { nome: "Fase de Suporte", texto: "Ações de combate que não são ataque nem movimento puro: preparar esquiva, habilidades e itens que ajudam (Beta p. 69)." },
    distancia: { nome: "Ataques à Distância", texto: "Ataques com armas de arremesso ou disparo." },
    corpo: { nome: "Corpo a Corpo", texto: "Ataques corpo a corpo e manobras." },
    final: { nome: "Fase Final", texto: "Movimento puro (inclusive fugir) e o que não é combate — investigar durante a luta, encaixar runas (Beta p. 69)." },
  };
  var ORDEM_FASES_PADRAO = ["geral", "distancia", "corpo"];
  var ORDEM_FASES_4 = ["suporte", "distancia", "corpo", "final"];
  var ACOES_COMBATE = {
    atrapalhar: { fase: "geral", fase4: "suporte", nome: "Atrapalhar", texto: "Perícia coerente contra a Percepção do alvo (curto); vencendo, o alvo sofre −1 passo em todos os testes até o fim da rodada." },
    erguer: { fase: "geral", fase4: "suporte", nome: "Erguer-se", texto: "Levanta-se sem a redução de passo da ação livre." },
    sacar: { fase: "geral", fase4: "suporte", nome: "Sacar, guardar ou trocar item", texto: "Sem a redução de passo da ação livre." },
    recarregar: { fase: "geral", fase4: "suporte", nome: "Recarregar", texto: "Enche a munição de uma arma de disparo com um pacote do tipo certo." },
    defender: { fase: "geral", fase4: "suporte", nome: "Defender-se", texto: "Acrobacia +d6 (ou Luta, contra corpo a corpo) oposta a um ataque escolhido antes da rolagem; vencendo, não sofre dano (nem causa)." },
    fintar: { fase: "geral", fase4: "suporte", nome: "Fintar", texto: "Enganação contra a Intuição do alvo (curto); vencendo, +2 passos no próximo ataque contra ele até o fim da próxima rodada." },
    mirar: { fase: "geral", fase4: "suporte", nome: "Mirar", texto: "Na próxima rodada, +d6 em ataques à distância contra o alvo." },
    preparar: { fase: "geral", fase4: "suporte", nome: "Preparar", texto: "Declara uma ação e o evento que a dispara; ela acontece antes do evento. Sem o evento, perde a ação." },
    habilidade: { fase: "geral", fase4: "suporte", nome: "Usar habilidade ou item", texto: "Conforme o texto da habilidade ou item." },
    outra: { fase: "geral", fase4: "final", nome: "Outra ação", texto: "Movimentar-se, ajudar, interagir…" },
    mover: { fase: "geral", fase4: "final", nome: "Movimentar-se", texto: "Vai a um lugar ou a uma zona vizinha (muda no fim da rodada). Atacado corpo a corpo, pode evitar com Acrobacia ou Atletismo oposto. Também serve para fugir." },
    investigar: { fase: "geral", fase4: "final", nome: "Investigar durante a luta", texto: "Uma ação de investigação, desafio ou encaixe de runa no meio do combate (Beta p. 69): a ação mesmo é feita no quadro." },
    abrigo: { fase: "geral", fase4: "suporte", nome: "Procurar abrigo", texto: "Contra um efeito em área anunciado (ex.: a Enxurrada de Morte na primeira ação do aughisk): +d6 no teste e, passando, sem dano (Beta p. 43)." },
    escapar: { fase: "corpo", nome: "Escapar (ou soltar um aliado)", texto: "Acrobacia ou Luta oposta à Luta de quem agarra; a vítima sofre −1 passo, quem ajuda não (Beta p. 33)." },
    agredirDistancia: { fase: "distancia", nome: "Agredir (à distância)", texto: "Pontaria contra DT 7 (+3 em alcance longo)." },
    agredirCorpo: { fase: "corpo", nome: "Agredir (corpo a corpo)", texto: "Luta contra DT 7 (alcance curto)." },
    agarrar: { fase: "corpo", manobra: true, nome: "Agarrar", texto: "O alvo fica imóvel, −1 passo em ataques e só ataca com armas pequenas." },
    derrubar: { fase: "corpo", manobra: true, nome: "Derrubar", texto: "O alvo fica caído; vencendo por 5+, dano de impacto igual à RB." },
    desarmar: { fase: "corpo", manobra: true, nome: "Desarmar", texto: "O alvo larga um item; por 5+, você pega ou arremessa." },
    empurrar: { fase: "corpo", manobra: true, nome: "Empurrar", texto: "Empurra alguns metros; por 5+, o alvo cai." },
    quebrar: { fase: "corpo", manobra: true, nome: "Quebrar", texto: "Causa o dano do ataque num item empunhado ou vestido." },
  };
  /* Ações livres (Beta p. 19): sacar/guardar e erguer-se custam −1 passo
     em todos os testes da rodada; jogar-se no chão não custa. */
  var ACOES_LIVRES = {
    sacar: { nome: "Sacar ou guardar item", passosNaRodada: -1 },
    erguer: { nome: "Erguer-se", passosNaRodada: -1, levanta: true },
    jogarSe: { nome: "Jogar-se no chão", passosNaRodada: 0, cai: true },
  };

  /* ---------------------------------------------------------------
     MINIJOGOS (Alpha p. 25; Beta pp. 16–17; Gamma pp. 70–81)
     --------------------------------------------------------------- */
  var MINIJOGOS = {
    destrancar: { nome: "Destrancar", fonte: "beta", pagina: 16, texto: "O Mestre rola a senha escondido; você posiciona os dados e ouve alto, baixo ou exato. Tentativas por rodada pelo Crime (d4 = 1 … d12 = 5); excedido o máximo da fechadura, ela só abre na força." },
    arrombar: { nome: "Arrombar", fonte: "beta", pagina: 16, texto: "1 PV por tentativa; teste de Atletismo contra a DT do objeto; cada sucesso soma a RA até a pontuação alvo." },
    equilibrio: { nome: "Teste de Equilíbrio", fonte: "beta", pagina: 17, texto: "2d10 sem somar: iguais ou com 1 de diferença, você se equilibra. Dados de equilíbrio (d4, metade da Acrobacia) somam a um dos d10." },
    alcancarSeguro: { nome: "Alcançar do jeito seguro", fonte: "beta", pagina: 17, texto: "Duas ações seguidas e um teste de Acrobacia no fim da segunda; falhando, dano igual à RB e recomeça." },
    alcancarArriscado: { nome: "Alcançar do jeito arriscado", fonte: "beta", pagina: 17, texto: "Uma ação, Acrobacia com DT +3; falhando, dano igual à RA." },
    sustentar: { nome: "Sustentar", fonte: "beta", pagina: 17, texto: "1 PV e Atletismo; a cada rodada, novo teste com −1 passo acumulado." },
    hackDados: { nome: "Hack técnico", fonte: "gamma", pagina: 79, texto: "De 4 a 7 dados rolados um por vez, a partir de d4 e subindo até a Mente; cada um precisa ser igual ou maior que o anterior. Tecnologia dá de 1 a 4 novas rolagens." },
    hackSocial: { nome: "Hack social", fonte: "gamma", pagina: 79, texto: "Perguntas sobre quem criou a senha; as tentativas vêm da Intuição (d4 = 1 … d12 = 5). Quem errou tudo não tenta de novo, mas outra pessoa pode." },
    escalar: { nome: "Escalar (acumular)", fonte: "gamma", pagina: 78, texto: "A cada ação, rápido (DT +3, soma a RA) ou cauteloso (soma a RB) até a meta; falhando por 3 ou mais, cai com dano igual ao acumulado." },
    laboratorio: { nome: "Laboratório portátil", fonte: "alpha", pagina: 74, texto: "De 4 a 6 dados rolados um por vez, começando em d4 e subindo um passo até a Aptidão (Exatas); cada um precisa ser igual ou maior que o anterior; metade da Mente em novas rolagens. Não usa o teto de quatro dados de um teste." },
    radio: { nome: "Rádio modificado", fonte: "alpha", pagina: 76, texto: "Conjuntos de palavras para ordenar; um teste de Tecnologia tira conjuntos falsos (7–9: 2; 10–12: 3; 13+: todos)." },
    perseguicao: { nome: "Perseguição", fonte: "gamma", pagina: 80, texto: "Rodadas contadas, cada uma com a meta acumulada dela: avance com Atletismo (sucesso soma a RA, falha a RB); fôlego (d6) como dados bônus. Também dá para atrapalhar o adversário, cortar caminho, sabotar, carregar alguém ou fazer esforço extra." },
    esconderijo: { nome: "Esconderijo", fonte: "gamma", pagina: 70, texto: "Os dados do teste viram dados de esconderijo; quem procura rola a própria Percepção e descarta os iguais; sem dados, você foi encontrado." },
  };

  /* ---------------------------------------------------------------
     FERRAMENTAS DA ORDO REALITAS (Alpha pp. 65–70; uso pp. 74–76)
     O Mestre escreve, em cada ponto de interesse, o que cada uma mostra
     ali; sem texto, a leitura é "sem reação" — e isso também é informação.
     --------------------------------------------------------------- */
  var FERRAMENTAS = {
    laboratorio: { nome: "Laboratório portátil", pagina: 66, uso: 74, modo: "minijogo", texto: "Coleta e analisa amostras: a sequência de dados do minijogo." },
    camera: { nome: "Câmera modificada", pagina: 67, uso: 74, modo: "anexo", texto: "Fotografa resíduos imagéticos: aparece o que o Mestre escreveu no ponto." },
    uv: { nome: "Lanterna de estouro ultravioleta", pagina: 67, uso: 74, cargas: 3, modo: "texto", texto: "Pulso UV revela vestígios; 3 cargas (iluminar não gasta)." },
    laser: { nome: "Laser de varredura", pagina: 68, uso: 76, modo: "ambiente", texto: "Ativado no ambiente: mostra quais pontos reagem às outras ferramentas." },
    infravermelho: { nome: "Leitor infravermelho", pagina: 68, uso: 76, modo: "texto", texto: "Gradientes térmicos paranormais; requer interpretação." },
    emf: { nome: "Medidor EMF", pagina: 69, uso: 76, modo: "anexo", texto: "Apita num padrão, que se compara com o compêndio." },
    radio: { nome: "Rádio modificado", pagina: 69, uso: 76, modo: "radio", pericia: "tecnologia", texto: "Conjuntos de palavras para ordenar; o teste de Tecnologia tira os falsos." },
    po: { nome: "Pó revelador", pagina: 69, uso: 76, cargas: 5, modo: "texto", texto: "Reage em tons e formas conforme o elemento; 5 usos." },
    termometro: { nome: "Termômetro diferencial", pagina: 70, uso: 76, modo: "texto", texto: "Quantas vezes quiser: mais quente, mais frio ou igual ao ambiente." },
    compendium: { nome: "Compêndio da Ordem", pagina: 70, uso: 74, modo: "consulta", texto: "Quem carrega (e quem ele permitir, no mesmo ambiente) consulta a qualquer momento." },
  };
  var ORDEM_FERRAMENTAS = ["laboratorio", "camera", "uv", "laser", "infravermelho", "emf", "radio", "po", "termometro", "compendium"];
  /* Rádio (p. 76): quantos conjuntos falsos saem pelo resultado. */
  var RADIO_FALSOS = [{ ate: 6, remove: 0 }, { ate: 9, remove: 2 }, { ate: 12, remove: 3 }, { ate: 999, remove: "todos" }];
  function falsosDoRadio(total) { for (var i = 0; i < RADIO_FALSOS.length; i++) if (total <= RADIO_FALSOS[i].ate) return RADIO_FALSOS[i].remove; return "todos"; }

  /* Sobrecarga mental (Alpha p. 77): a partir de certo ponto, dano
     emocional no fim de cada rodada da investigação; a tabela é de cada
     ambiente. Dado: cada um rola o seu. */
  var SOBRECARGA = { pagina: 77, texto: "No fim de cada rodada de investigação, cada personagem sofre o dano emocional da linha da rodada; quando é um dado, cada um rola o próprio. A tabela é do ambiente." };

  /* Desafios de acesso: os testes normais ficam com o teste (montar,
     pós-rolagem); estes números são as regras próprias de cada um. */
  var DESAFIOS = {
    destrancar: { pericia: "crime", tentativasPorDado: { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 }, pagina: { alpha: 24, beta: 16 } },
    arrombar: { pericia: "atletismo", custoPv: 1, pagina: { alpha: 24, beta: 16 } },
    alcancar: { pericia: "acrobacia", arriscadoDt: 3, pagina: { alpha: 25, beta: 17 } },
    sustentar: { pericia: "atletismo", custoPv: 1, pagina: { alpha: 25, beta: 17 } },
    equilibrio: { faces: 10, reservaFaces: 4, pagina: { beta: 17 } },
    hackSocial: { pericia: "intuicao", tentativasPorDado: { 4: 1, 6: 2, 8: 3, 10: 4, 12: 5 }, pagina: { alpha: 25, gamma: 79 } },
    hackDados: { pericia: "tecnologia", rerrolarPorDado: { 4: 0, 6: 1, 8: 2, 10: 3, 12: 4 }, pagina: { gamma: 79 } },
    esconderijo: { pericia: "furtividade", esconderDt: 10, passoDt: 3, pagina: { gamma: 70 } },
    perseguicao: { pericia: "atletismo", dt: 10, folegoFaces: 6, pagina: { gamma: 80 } },
  };
  function faseDaAcao(chave, ordem) {
    var a = ACOES_COMBATE[chave];
    if (!a) return "";
    var o = Array.isArray(ordem) && ordem.length ? ordem : ORDEM_FASES_PADRAO;
    if (o.indexOf(a.fase) >= 0) return a.fase;
    if (a.fase === "geral") {
      if (a.fase4 && o.indexOf(a.fase4) >= 0) return a.fase4;
      if (o.indexOf("suporte") >= 0) return "suporte";
      if (o.indexOf("final") >= 0) return "final";
    }
    if ((a.fase === "suporte" || a.fase === "final") && o.indexOf("geral") >= 0) return "geral";
    return a.fase;
  }

  /* ---------------------------------------------------------------
     O BLOCO PARANORMAL — consultável, ainda sem conjuração (etapa 3)
     --------------------------------------------------------------- */
  var PARANORMAL = {
    disponivel: false,
    texto: "Rituais, poderes e objetos amaldiçoados ainda não chegaram nos playtests usados aqui. O que já vale: atributos e perícias podem chegar a d20 só com efeito paranormal explícito (Alpha p. 16 e 20; Beta p. 8 e 12), e Ocultismo/Bruxaria é a perícia do conhecimento paranormal.",
  };

  /* ---------------------------------------------------------------
     FICHAS PRONTAS
     Dados de perícia na ordem da lista do perfil, com as Aptidões
     escritas à parte. PV e PD são os IMPRESSOS — nunca calculados.
     --------------------------------------------------------------- */
  var ORDEM_A = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var ORDEM_B = ["acrobacia", "animais", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "inspecionar", "intimidar", "intuicao", "luta", "medicina", "ocultismo", "metalurgia", "percepcao", "persuasao", "pontaria", "sobrevivencia", "vigor"];

  /* Monta as perícias: `dados` na ordem da lista; `aptidoes` substitui a
     entrada "aptidao" por uma ou mais especializações. */
  function periciasDe(ordem, dados, aptidoes, extras) {
    var saida = [];
    ordem.forEach(function (k, i) {
      if (k === "aptidao") {
        (aptidoes || [{ esp: "", dado: dados[i] }]).forEach(function (a) { saida.push({ chave: "aptidao", especializacao: a.esp, dado: a.dado }); });
        return;
      }
      var e = { chave: k, especializacao: "", dado: dados[i] };
      if (extras && extras[k]) Object.keys(extras[k]).forEach(function (x) { e[x] = extras[k][x]; });
      saida.push(e);
    });
    return saida;
  }
  /* Os rótulos impressos nas fichas Beta (ver DIVERGENCIAS). */
  var IMPRESSO_BETA = { ocultismo: { rotuloImpresso: "Ocultismo" }, metalurgia: { rotuloImpresso: "Ofício" } };
  function impressoBeta(espMetalurgia) {
    return { ocultismo: { rotuloImpresso: "Ocultismo" }, metalurgia: espMetalurgia ? { rotuloImpresso: "Ofício (" + espMetalurgia + ")", especializacao: espMetalurgia } : { rotuloImpresso: "Ofício" } };
  }
  function rel(nome, rotulo, descricao, grau) { return { nome: nome, rotulo: rotulo, descricao: descricao, grau: grau || 0 }; }
  function arma(nome, tipo, dano, extra) { return Object.assign({ nome: nome, tipo: "arma", alcance: tipo, dano: dano }, extra || {}); }
  function item(nome, extra) { return Object.assign({ nome: nome, tipo: "item" }, extra || {}); }

  var PRESETS = [
    /* ---------------- ALPHA ---------------- */
    { id: "alan", nome: "Alan", perfilRegras: "alpha-contemporaneo", fonte: "alpha", pagina: 15, perfil: "executor", ocupacao: "Cientista", nivel: 2,
      atributos: { fisico: 6, mente: 8, emocao: 8 }, pv: 10, pd: 16,
      pericias: periciasDe(ORDEM_A, [4, 6, 4, 6, 6, 6, 4, 4, 4, 4, 4, 4, 4, 8, 4, 6, 4, 4, 4, 6], [{ esp: "Humanas", dado: 6 }]),
      habilidades: [{ id: "foco_mental", param: { pd: 2, faces: 4 } }, { id: "impeto_alpha3" }],
      itens: [], relacoes: [], idade: null, resumo: "Personagem pronto da explicação da ficha no Alpha." },
    { id: "amanda", nome: "Amanda", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "analista", ocupacao: "Cientista", nivel: 6,
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 26, pd: 26,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 6, 6, 6, 4, 4, 8, 4, 6, 6, 4, 10, 4, 10, 4, 4, 10, 4], [{ esp: "Burocracia", dado: 8 }, { esp: "Exatas", dado: 8 }]),
      habilidades: [{ id: "avaliacao_alpha" }, { id: "foco_mental", param: { pd: 4, faces: 8 } }, { id: "olhar_infalivel" }],
      itens: [], relacoes: [], idade: 25, resumo: "Perita criminal cética, recrutada pela Ordo Realitas." },
    { id: "antonio", nome: "Antônio", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "analista", ocupacao: "Professor", nivel: 6,
      atributos: { fisico: 6, mente: 12, emocao: 6 }, pv: 24, pd: 24,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 8, 10, 8, 6, 4, 8, 4, 4, 4, 10, 8, 4, 4, 6, 4, 6, 8], [{ esp: "Humanas", dado: 10 }, { esp: "Burocracia", dado: 8 }]),
      habilidades: [{ id: "amor_descoberta" }, { id: "avaliacao_alpha" }, { id: "mentoria" }],
      itens: [], relacoes: [], idade: 60, resumo: "Pesquisador universitário que estuda o paranormal para a Ordem." },
    { id: "heitor", nome: "Heitor", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "executor", ocupacao: "Policial", nivel: 6,
      atributos: { fisico: 10, mente: 6, emocao: 8 }, pv: 34, pd: 20,
      pericias: periciasDe(ORDEM_A, [4, 0, 10, 4, 6, 4, 4, 6, 4, 10, 4, 4, 4, 10, 4, 6, 8, 4, 4, 8], [{ esp: "Tática", dado: 8 }]),
      habilidades: [{ id: "impeto_alpha5" }, { id: "incansavel" }, { id: "linha_de_tiro" }],
      itens: [], relacoes: [], idade: 31, resumo: "Ex-policial, agente de linha de frente." },
    { id: "raven", nome: "Raven", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "executor", ocupacao: "Militar", nivel: 6,
      atributos: { fisico: 10, mente: 8, emocao: 6 }, pv: 28, pd: 24,
      pericias: periciasDe(ORDEM_A, [4, 0, 8, 4, 6, 4, 4, 6, 4, 6, 10, 4, 4, 8, 4, 4, 10, 8, 4, 10], [{ esp: "Tática", dado: 10 }]),
      habilidades: [{ id: "estoico" }, { id: "impeto_alpha3" }, { id: "para_bellum" }],
      itens: [], relacoes: [], idade: 29, resumo: "Ex-oficial e piloto, agora na aviação civil e na Ordem." },
    { id: "val", nome: "Val", perfilRegras: "alpha-contemporaneo", fonte: "alphaAto2", perfil: "vigilante", ocupacao: "Médico", nivel: 6,
      atributos: { fisico: 6, mente: 10, emocao: 8 }, pv: 18, pd: 32,
      pericias: periciasDe(ORDEM_A, [4, 0, 4, 4, 10, 6, 4, 4, 8, 4, 4, 10, 8, 6, 8, 6, 10, 4, 10, 4], [{ esp: "Exatas", dado: 10 }]),
      habilidades: [{ id: "prontidao_alpha" }, { id: "tecnica_medicinal" }, { id: "varredura_ampla" }],
      itens: [], relacoes: [], idade: 28, resumo: "Estudante de medicina que decidiu salvar vidas depois de um encontro paranormal." },

    /* ---------------- BETA (nível 3) ---------------- */
    { id: "rhiona", nome: "Rhiona Mac Tuirenn", perfilRegras: "beta-vigilia", fonte: "beta", pagina: 7, fonteExtra: "betaFichas", perfil: "analista", ocupacao: "Ferreira", nivel: 3,
      atributos: { fisico: 10, mente: 6, emocao: 6 }, pv: 22, pd: 12,
      pericias: periciasDe(ORDEM_B, [4, 4, 4, 8, 4, 6, 4, 4, 4, 4, 4, 10, 4, 4, 8, 6, 6, 4, 4, 8], null, impressoBeta("Metalurgia")),
      habilidades: [{ id: "analise_beta" }, { id: "leitura_combate" }, { id: "segredo_do_aco" }],
      itens: [arma("Martelo de forja", "corpo", 3), item("Tenaz de ferreiro")],
      relacoes: [rel("Rowan", "Confiança", "Traz o minério de ferro do pântano."), rel("Muirenn", "Neutro", "Ouviu falar dos enfermos tratados pela curandeira."), rel("Cavan", "Amizade", "Debatem contabilidade."), rel("Malik", "Admiração", "Gosta das histórias de terras distantes."), rel("Sira", "Neutro", "Quer perguntar sobre o naufrágio."), rel("Sorcha", "Respeito", "Reconhece a vigilância dela."), rel("Cormac", "Curiosidade", "De onde vem a espada dele?")],
      idade: 23, resumo: "Filha do ferreiro de Ballynyr, versada no ferro e no fogo." },
    { id: "rowan", nome: "Rowan Lobo Castanho", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Adestrador", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 6 }, pv: 20, pd: 12,
      pericias: periciasDe(ORDEM_B, [6, 6, 4, 6, 4, 4, 4, 6, 4, 4, 4, 6, 6, 4, 4, 8, 4, 10, 8, 6], null, impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "esquiva" }, { id: "espectro_lobo" }],
      itens: [arma("Arco curto de teixo", "distancia", 1), arma("Lança de javali", "corpo", 2, { efeitos: ["passoPrimeiroAtaqueCena"], especial: "+1 passo no primeiro ataque da cena." })],
      relacoes: [rel("Rhiona", "Dever", "A ferreira é importante e deve ser protegida."), rel("Muirenn", "Cumplicidade", "Vivem à parte da vila."), rel("Cavan", "Neutro", "Bons conselhos aos camponeses."), rel("Malik", "Neutro", "O jeito bisbilhoteiro não incomoda."), rel("Sira", "Neutro", "Viram-se uma vez."), rel("Sorcha", "Neutro", "Os rastros dela chamam atenção demais."), rel("Cormac", "Tranquilidade", "Não o considera ameaça.")],
      idade: 25, resumo: "Aprendiz do caçador da vila, com um lobo castanho leal." },
    { id: "muirenn", nome: "Muirenn da Lua Pálida", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Herborista", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 15, pd: 17,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 6, 4, 4, 6, 6, 6, 4, 8, 8, 4, 4, 4, 6, 8, 6], [{ esp: "Folclore", dado: 8 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "arsenal_herborista" }],
      itens: [arma("Faca ritualística", "corpo", 0), item("Maleta de medicamentos"),
        item("Tônico de urtiga-feroz", { consumivel: "tonico", quantidade: 1 }), item("Bálsamo de confrei", { consumivel: "balsamo", quantidade: 1 }), item("Pote de vespa", { consumivel: "vespa", quantidade: 1 })],
      relacoes: [rel("Rhiona", "Neutro", "Não gosta de armas de metal."), rel("Rowan", "Amizade", "Não tem medo do lobo."), rel("Cavan", "Neutro", "Desaprova a doutrina escrita."), rel("Malik", "Neutro", "Tolo, mas não perigoso."), rel("Sira", "Neutro", "Sabe que ela finge debilidade."), rel("Sorcha", "Neutro", "Duvida da proteção da guarda."), rel("Cormac", "Neutro", "Mais um forasteiro bem recebido.")],
      idade: 21, resumo: "Bruxa do bosque; dizem ser filha das fadas." },
    { id: "cavan", nome: "Irmão Cavan", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "analista", ocupacao: "Professor", nivel: 3,
      atributos: { fisico: 6, mente: 10, emocao: 6 }, pv: 15, pd: 15,
      pericias: periciasDe(ORDEM_B, [6, 4, 0, 10, 4, 8, 4, 4, 8, 4, 6, 8, 6, 6, 4, 6, 4, 4, 4, 6], [{ esp: "Erudição", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "analise_beta" }, { id: "curandeiro" }, { id: "mentoria" }],
      itens: [arma("Porrete", "corpo", 1)],
      relacoes: [rel("Rhiona", "Grande afeição", "Sentimento em conflito com os votos."), rel("Rowan", "Neutro", "Espera conversar melhor."), rel("Muirenn", "Neutro", "Desaprova a tradição, sem ódio."), rel("Malik", "Admiração", "O conhecimento de outras terras."), rel("Sira", "Neutro", "Quer perguntar sobre o naufrágio."), rel("Sorcha", "Neutro", "Acha que ela já sofreu muito."), rel("Cormac", "Discrição", "Reconhece o sotaque nobre e não conta.")],
      idade: 26, nomeCompleto: "Irmão Cavan do Mosteiro do Olmo Cinzento", resumo: "Monge educador, contabilista e guia espiritual." },
    { id: "malik", nome: "Malik ibn Qamar", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Explorador", nivel: 3,
      atributos: { fisico: 6, mente: 6, emocao: 10 }, pv: 15, pd: 19,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 6, 4, 4, 6, 4, 4, 4, 4, 4, 4, 10, 6, 8, 6, 4], [{ esp: "Erudição", dado: 8 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "impeto_fervilhante" }],
      itens: [arma("Arco composto de Al-Andalus", "distancia", 1), item("Diário de viagem")],
      relacoes: [rel("Rhiona", "Neutro", "Boa ouvinte das histórias."), rel("Rowan", "Neutro", "O lobo e as superstições."), rel("Muirenn", "Admiração", "O conhecimento ancestral."), rel("Cavan", "Admiração", "A caligrafia e a didática."), rel("Sira", "Curiosidade", "Enche-a de perguntas."), rel("Sorcha", "Neutro", "O olhar desconfiado dela pesa."), rel("Cormac", "Curiosidade", "Admira o vocabulário.")],
      idade: 24, resumo: "Andarilho árabe atrás das maravilhas e horrores do mundo." },
    { id: "sira", nome: "Sira Cissé", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Viking", nivel: 3,
      atributos: { fisico: 8, mente: 6, emocao: 8 }, pv: 20, pd: 12,
      pericias: periciasDe(ORDEM_B, [6, 4, 0, 6, 8, 4, 4, 10, 4, 4, 4, 8, 4, 4, 4, 6, 4, 4, 4, 6], [{ esp: "Erudição", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "antecipacao_tatica" }, { id: "sorrateiro" }],
      itens: [arma("Machado de batalha nórdico", "corpo", 3)],
      atributosImpressos: { intuicao: "fisico", luta: "mente", percepcao: "emocao" },
      relacoes: [rel("Rhiona", "Anseio", "Quer o poder social dela para voltar ao mar."), rel("Rowan", "Neutro", "Viram-se uma vez."), rel("Muirenn", "Gratidão", "Tratou as feridas do naufrágio."), rel("Cavan", "Anseio", "Quer o poder religioso dele."), rel("Malik", "Neutro", "Perguntas demais."), rel("Sorcha", "Respeito", "Pode contar com ela numa luta."), rel("Cormac", "Empatia", "Ele também esconde algo.")],
      idade: 27, resumo: "Náufraga recém-chegada; veio de muito longe." },
    { id: "sorcha", nome: "Sorcha Roth", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "vigilante", ocupacao: "Talentosa", nivel: 3,
      atributos: { fisico: 8, mente: 6, emocao: 8 }, pv: 22, pd: 14,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 8, 4, 8, 4, 4, 4, 4, 6, 8, 6, 4, 4, 6, 4, 4, 4, 8], [{ esp: "Erudição", dado: 4 }], impressoBeta("")),
      habilidades: [{ id: "prontidao_beta" }, { id: "guardia" }, { id: "instinto_sobrevivencia" }],
      itens: [arma("Lança", "corpo", 2, { efeitos: ["passoContraQuemNaoAtacou"], especial: "+1 passo no primeiro ataque contra um inimigo que ainda não a atacou." }),
        item("Escudo", { efeitos: ["escudo"], especial: "Perdendo um teste oposto de ataque com total 7 ou mais, reduz o dano recebido pela sua rolagem baixa." }),
        item("Elmo aberto", { armadura: 1, passos: { percepcao: -1 }, vestido: true, especial: "1 ponto de armadura; Percepção −1 passo." })],
      atributosImpressos: { intuicao: "fisico", luta: "mente", percepcao: "emocao" },
      relacoes: [rel("Rhiona", "Respeito", "Depende das armas dela."), rel("Rowan", "Neutro", "Prefere distância do lobo."), rel("Muirenn", "Admiração", "Valoriza os remédios."), rel("Cavan", "Proteção", "Acha o monge ingênuo."), rel("Malik", "Neutro", "Mantém-no sob vigilância."), rel("Sira", "Suspeita", "Não acredita na fragilidade dela."), rel("Cormac", "Suspeita", "Postura nobre demais para um andarilho.")],
      idade: 28, resumo: "Guarda de Ballynyr, veterana contra saqueadores." },
    { id: "cormac", nome: "Cormac Coluim", perfilRegras: "beta-vigilia", fonte: "betaFichas", perfil: "executor", ocupacao: "Aristocrata", nivel: 3,
      atributos: { fisico: 8, mente: 8, emocao: 6 }, pv: 17, pd: 15,
      pericias: periciasDe(ORDEM_B, [4, 4, 0, 6, 4, 8, 4, 6, 6, 4, 4, 8, 4, 4, 4, 6, 6, 4, 8, 8], [{ esp: "Erudição", dado: 6 }, { esp: "Guerra", dado: 6 }, { esp: "Nobreza", dado: 6 }], impressoBeta("")),
      habilidades: [{ id: "impeto_beta" }, { id: "heranca" }, { id: "plano_estrategico" }],
      itens: [arma("Espada forjada em castelo", "corpo", 3, { efeitos: ["critico5"], especial: "Crítico com dois valores 5 ou mais." }),
        item("Cota de malha", { armadura: 2, passos: { furtividade: -1 }, vestido: true, especial: "2 pontos de armadura; Furtividade −1 passo." })],
      relacoes: [rel("Rhiona", "Admiração", "A líder que ele não quis ser."), rel("Rowan", "Neutro", "Admira a liberdade nos ermos."), rel("Muirenn", "Neutro", "Teme que ela revele quem ele é."), rel("Cavan", "Vínculo", "A única companhia intelectual da vila.", 2), rel("Malik", "Afinidade", "Gosta das histórias de longe.", 1), rel("Sira", "Neutro", "Ela também esconde algo."), rel("Sorcha", "Confiança", "Aprendeu a confiar em soldados.")],
      idade: 22, resumo: "Andarilho de postura e equipamento aristocráticos." },
  ];
  /* Cavan: a coluna de atributo impressa está trocada em várias linhas. */
  PRESETS.filter(function (p) { return p.id === "cavan"; })[0].atributosImpressos = { inspecionar: "emocao", intuicao: "fisico", luta: "mente", percepcao: "emocao", persuasao: "mente", pontaria: "fisico(d10)", sobrevivencia: "mente(d6)" };
  /* As entradas com dado 0 são as Aptidões substituídas (sem uso). */
  PRESETS.forEach(function (p) { p.pericias = p.pericias.filter(function (x) { return x.dado > 0; }); });

  function preset(id) { return PRESETS.filter(function (p) { return p.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     DIVERGENCIAS — fonte, escolha e o teste que fixa (docs/ORDEM2.md)
     --------------------------------------------------------------- */
  var DIVERGENCIAS = [
    { id: "precedencia", fontes: "Alpha pp. 14–26; Beta pp. 6–25", texto: "Os dois playtests trazem versões diferentes da mesma regra geral (Ímpeto, Prontidão, Avaliação/Análise, contadores de lesão, conflito).", escolha: "Regras unificadas do R.A.M.A.: Gamma → Beta → Alpha. O que é antigo vale enquanto for compatível e não tiver sido substituído; exceção explícita da cena ou habilidade, só no seu escopo. Não é edição oficial.", teste: "executar-ordem2-unificada" },
    { id: "compartilhar", fontes: "Alpha p. 23; Beta p. 15", texto: "O texto de Compartilhar pede Pesquisar (DT 10); a tabela-resumo diz Intuição.", escolha: "Vale o texto, confirmado pelo Gamma (p. 76): Inspecionar, DT 10. O Mestre pode trocar a perícia ao aprovar.", teste: "executar-ordem2-unificada: Compartilhar usa Inspecionar" },
    { id: "ocultismo", fontes: "Beta p. 9; fichas Beta", texto: "A lista do Beta chama a perícia de Bruxaria; as fichas impressas dizem Ocultismo.", escolha: "Uma chave e um nome: Ocultismo (Bruxaria é alias de entrada); o rótulo impresso fica no preset.", teste: "executar-ordem2: aliases" },
    { id: "oficio", fontes: "Beta p. 9; fichas Beta", texto: "A lista diz Metalurgia; as fichas dizem Ofício (Rhiona: Ofício (Metalurgia)).", escolha: "Metalurgia, com Ofício como alias; a especialização escrita fica.", teste: "executar-ordem2: Ofício é alias de Metalurgia" },
    { id: "atributoImpresso", fontes: "Fichas Beta de Sira, Sorcha e Cavan", texto: "A coluna de atributo-base impressa está desalinhada (ex.: Intuição/Físico, Luta/Mente, Percepção/Emoção).", escolha: "O motor usa o atributo-base da lista (p. 9); o preset guarda o impresso e a confirmação mostra a diferença. O Mestre pode trocar o atributo de um teste.", teste: "executar-ordem2: atributo impresso divergente não muda o atributo-base" },
    { id: "graus", fontes: "Beta pp. 24–25; fichas Beta", texto: "As relações das fichas têm rótulos livres (Confiança, Amizade, Neutro…); os graus são Afinidade, Vínculo e Devoção.", escolha: "O grau não é deduzido do rótulo; só Vínculo e Afinidade de Cormac viram grau. Sem grau, a relação não pode ser invocada até alguém escolher.", teste: "executar-ordem2: rótulo livre não vira grau" },
    { id: "impetoAlpha", fontes: "Alpha p. 15 (Alan); Ato II (Heitor, Raven); fichas Beta", texto: "Ímpeto tem 3 espaços (Alan, Raven), 5 com +d10 e ação extra (Heitor) e 5 que esvaziam no fim da cena (Beta).", escolha: "Uma versão só, a do Gamma (p. 91): 3 espaços, só falhas em testes relevantes, +d4 por 1 e passo de atributo por 3; a ação extra saiu. Heitor (Gamma) tem 5 espaços e +d10 por 2, e a exceção é só da ficha dele.", teste: "executar-ordem2-unificada: Ímpeto de Alan" },
    { id: "prontidaoAlpha", fontes: "Ato II (Val); fichas Beta", texto: "Prontidão no Alpha é a rodada antecipada por 3 PD; no Beta é a rolagem de novo por 2 PD (e Antecipação Tática é a rodada por 2 PD).", escolha: "v9.4: a do Beta para todos (Val incluída). Antecipação Tática continua à parte e não é dada a quem tinha a antiga.", teste: "executar-ordem2-unificada: Prontidão de Val" },
    { id: "testeDeMorte", fontes: "Beta pp. 21–23", texto: "Moribundo pede \"teste de morte\"; a p. 21 chama o mesmo teste de \"teste de lesão\".", escolha: "Um só teste (Físico + Vigor, DT 7 +3 por teste na cena) na máquina de estados de lesão.", teste: "executar-ordem2: moribundo faz o teste de lesão no fim da rodada" },
    { id: "naoLetal", fontes: "Beta p. 23", texto: "Dano não letal dá +1d6 no \"teste de morte\" e, num \"ferimento grave\", 2d20 escolhendo o melhor.", escolha: "+d6 no teste de lesão e 2d20 (o maior) na tabela de lesões, quando o zero veio da soma de letal e não letal.", teste: "executar-ordem2: não letal" },
    { id: "patamar", fontes: "Beta pp. 22–23", texto: "Lesão e trauma dão +1 por patamar acima de iniciante, mas o playtest não define patamares.", escolha: "O Gamma define: Iniciante 1–2, Veterano 3–5, Elite 6–8, Lenda 9–10. Fichas que seguem a tabela do Gamma usam o nível; as antigas continuam com o patamar que a pessoa informou, até ela mudar.", teste: "executar-ordem2: patamar só quando informado" },
    { id: "laceracao", fontes: "Beta p. 22", texto: "Laceração Profunda: \"perde 2 PV\" e é permanente.", escolha: "Inferência: o máximo de PV cai 2 (acumula). Chaga da Alma: o máximo de PD cai 2 enquanto não for curada.", teste: "executar-ordem2: duplicatas e Laceração" },
    { id: "modNumerico", fontes: "Beta pp. 22–23", texto: "Lesões e traumas dão \"−1 em Percepção\", \"−2 em Vigor\"… num sistema de passos.", escolha: "Modificador numérico somado ao resultado do teste; passos continuam passos.", teste: "executar-ordem2: modificador numérico de lesão" },
    { id: "contadorAlpha", fontes: "Alpha p. 26; Beta pp. 21, 23", texto: "Alpha: DT 7 +3 \"por teste já realizado\"; Beta: \"na cena\".", escolha: "v9.4: zera no fim da cena (Beta) para todos; o teste de Vigor/Disciplina do Alpha a 0 PV/PD virou lesão/trauma (pendências antigas ainda se resolvem).", teste: "executar-ordem2-unificada: zero de PV/PD" },
    { id: "fases", fontes: "Beta pp. 12, 18, 24", texto: "A p. 12 diz que a ordem de combate virá depois; a p. 18 a define; a p. 18 também cita uma \"fase tática\" e a p. 24 uma \"fase de suporte\".", escolha: "Três fases (Geral → Distância → Corpo a corpo); tática e suporte = Fase Geral. A ordem é configurável por cena.", teste: "executar-ordem2: fases e simultaneidade" },
    { id: "caido", fontes: "Beta pp. 21 e 24", texto: "A p. 21 dá +1 passo ao corpo a corpo e DT +3 à distância contra caído; a p. 24 diz \"ataques\" +1 passo.", escolha: "Vale a p. 21 (mais específica).", teste: "executar-ordem2: modificadores de ataque" },
    { id: "ajudaPagina", fontes: "Beta p. 11", texto: "Ajuda remete à \"página 20\" (a do Alpha).", escolha: "Passos pela p. 12 do Beta.", teste: "—" },
    { id: "escudo", fontes: "Ficha de Sorcha", texto: "\"reduz a sua rolagem baixa do dano recebido\".", escolha: "Inferência: o dano cai pela RB de Sorcha naquele teste.", teste: "executar-ordem2: escudo de Sorcha" },
    { id: "arsenal", fontes: "Ficha de Muirenn", texto: "Os preparados são de uso único, sem quantidade impressa.", escolha: "Inferência: uma dose de cada, editável.", teste: "—" },
    { id: "diarmaid", fontes: "Ficha de Cormac", texto: "A nota de rodapé de Herança fala em \"Diarmaid\" (nome anterior).", escolha: "Nada muda; só registrado.", teste: "—" },
    { id: "ocupacaoAlan", fontes: "Alpha pp. 15 e 62", texto: "A ficha de Alan diz Cientista; outro trecho o chama de arqueólogo.", escolha: "Vale a ficha.", teste: "executar-ordem2: presets conferidos" },
    /* Etapa 2 (v9.1): procedimentos de cena. */
    { id: "fechaduraSentido", fontes: "Alpha p. 24; Beta p. 16", texto: "\"Alto/baixo\" pode ler-se como o dado posto ou como a senha. O exemplo (senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto) fixa: diz onde está a senha.", escolha: "A resposta descreve a senha em relação ao dado posto. A v9.0 respondia ao contrário e foi corrigida.", teste: "executar-ordem2: senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto" },
    { id: "nexAughisk", fontes: "Beta p. 43", texto: "Presença Aterradora diz \"NEX 35%+ evita\" — NEX é da primeira edição e não existe nos playtests.", escolha: "Ignorado: vale o resto (2d6 emocional; Disciplina DT 10 reduz à metade). Não puxamos regra de Ordem I.", teste: "executar-ordem2: Presença Aterradora sem NEX" },
    { id: "rdAughisk", fontes: "Beta p. 43", texto: "O aughisk pode perder a \"redução de dano\", mas a ficha não imprime o valor.", escolha: "A RD do aughisk fica como lacuna (o Mestre informa ao pôr a criatura no combate); nada é inventado.", teste: "executar-ordem2: aughisk sem RD inventada" },
  ];

  DIVERGENCIAS.push(
    { id: "carisma", fontes: "Gamma pp. 59–60 × 103", texto: "As tabelas de lesão e trauma ainda dizem Persuasão; a lista de perícias diz Carisma.", escolha: "É a mesma perícia: Carisma na tela, com a chave antiga guardada.", teste: "executar-ordem2-gamma: aliases" },
    { id: "naturezaRapida", fontes: "Gamma pp. 96–99 × 107", texto: "A natureza é dita do modo avançado, mas cada ocupação da criação rápida imprime a sua.", escolha: "Usa a natureza e os números impressos na ocupação, e a natureza vale para os níveis seguintes.", teste: "executar-ordem2-gamma: progressão" },
    { id: "naturezaProntas", fontes: "Fichas do Gamma × p. 110", texto: "As cinco fichas prontas não dizem a natureza.", escolha: "Inferência: os PV e PD impressos batem exatamente com uma linha do 6º nível da tabela. Para fichas de outra origem, nada é deduzido.", teste: "executar-ordem2-gamma: fichas prontas" },
    { id: "abominavel", fontes: "Gamma p. 74", texto: "Na 3ª rodada do ambiente abominável aparece só o número 10, sem o desenho do dado.", escolha: "Lido como 1d10, que segue a escada da tabela. O Mestre pode trocar a linha.", teste: "executar-ordem2-gamma: sobrecarga" },
    { id: "arcoEspacos", fontes: "Gamma p. 83 × Arsenal da Van", texto: "Armas de duas mãos ocupam 2 espaços, mas o Arco vem com 1.", escolha: "Vale o número do item.", teste: "executar-ordem2-gamma: arsenal" },
    { id: "espadaLanca", fontes: "Arsenal da Van", texto: "Espada e Lança aparecem sob Armas Históricas numa tabela com o título de armas simples.", escolha: "Históricas, como na seção e na descrição das categorias (p. 84).", teste: "executar-ordem2-gamma: arsenal" },
    { id: "focadoCusto", fontes: "Gamma p. 94", texto: "O custo de Focado no elite aparece como \"4d PD\".", escolha: "4 PD, como na escala e nas fichas prontas.", teste: "executar-ordem2-gamma: vocações" },
    { id: "ferramentasPreco", fontes: "Arsenal da Van", texto: "O texto diz que as ferramentas da Ordo não têm preço; os cartões trazem II.", escolha: "Preço II, com o Mestre podendo entregar sem gastar espaço de compra.", teste: "—" },
    { id: "cuidadoDevocao", fontes: "Beta p. 25 × Gamma p. 109", texto: "Motivar por Devoção recuperava 2d6 PD; agora são 2d8.", escolha: "2d8.", teste: "executar-ordem2-gamma: relações" }
  );

  /* Decisões de implementação (não são regras publicadas). */
  var DECISOES = [
    { id: "avaliacaoAnalise", texto: "Análise é o nome da habilidade do Analista (Gamma p. 92); Avaliação foi o do Alpha. Dados de Avaliação guardados com a regra antiga expiram na migração (sem reembolso)." },
    { id: "varreduraAmpla", texto: "v9.4 (adaptação de integração): Varredura Ampla dá duas perícias na passiva e depois ainda permite Examinar; não soma a Observar (no máximo duas perícias na mesma ação) e não revela a mesma pista duas vezes." },
    { id: "criticoInvestigacao", texto: "v9.4: crítico examinando avisa o Mestre de que há direito a uma informação adicional (Alpha p. 19); a tela não fabrica descoberta nem entrega pista privada." },
    { id: "conflitoSimplificado", texto: "v9.4: o conflito simplificado do Alpha (p. 26) deixa de iniciar ações: vale o combate em três fases, e o Mestre pode configurar quatro na cena." },
    { id: "sobrecargaRodadas", texto: "v9.4: a sobrecarga conta rodadas da CENA; rodadas de combate avançam o mesmo contador, sem aplicar duas vezes ao alternar." },
    { id: "tresMaiores", texto: "Com quatro dados de teste, a soma sugerida é a dos três maiores; a pessoa pode escolher outros três (Alpha p. 20; Beta p. 12 não dizem quais)." },
    { id: "sobreviventes", texto: "Crítico, RA e RB leem os dados de teste que sobraram depois do pavor; a escolha dos três afeta só a soma. O dado de pavor nunca entra no crítico. Sem dado sobrando: falha crítica." },
    { id: "pavorPiso", texto: "Controlar o pavor não desce abaixo de d4; o efeito só termina com o resultado 1 (ou pelo Mestre)." },
    { id: "pavorAbraco", texto: "Abraçar o pavor converte o dado em bônus SÓ naquele teste; o pavor continua nos seguintes." },
    { id: "impetoAntes", texto: "Gastar Ímpeto (+d4, +d10) é antes da rolagem." },
    { id: "prontidaoForaDeCombate", texto: "Fora de rodadas, \"uma vez por rodada\" vale uma vez por teste." },
    { id: "passoSemAlvo", texto: "Quando o efeito não diz que dado recebe o passo, a tela pergunta (padrão: a perícia) e registra a escolha." },
    { id: "patamarTabela", texto: "O bônus do patamar entra no d20 das tabelas de lesão e trauma (não no teste de resistência), uma vez." },
    { id: "beneficiosCalculados", texto: "PV, PD, dados e pontos de relação da vocação são calculados pelo patamar na hora de ler; nunca são somados na ficha. Trocar a vocação ou o nível não acumula nada." },
    { id: "compraMaior", texto: "Um espaço de compra paga um item do preço dele ou de um menor. O R.A.M.A. usa primeiro o espaço mais barato que sirva." },
    { id: "cargaProibida", texto: "Passar do dobro do Físico não apaga nem recusa item: a ficha avisa que não dá para carregar tudo, e a pessoa decide o que deixar." },
    { id: "testeBanal", texto: "Quem monta o teste (ou o Mestre) pode marcar que ele não é relevante: a falha não enche o Ímpeto e o acerto não dá PD ao Mentor." },
    { id: "pvPdGuiada", texto: "Criação guiada (só fichas antigas): 16 PV e 12 PD de referência inicial de mesa para teste — valores novos, editáveis, não uma dedução do livro." },
    { id: "armadura", texto: "Gastar o ponto de armadura é marcado ao aplicar o dano (uma vez por ocorrência)." },
    { id: "efeitoEmGrupo", texto: "Efeitos que pedem um teste de todos ao mesmo tempo (Presença Aterradora, Enxurrada, os que o Mestre prepara) rolam direto no servidor, sem escolhas pós-rolagem; o resultado fica no registro." },
    { id: "sustentarRodada", texto: "O novo teste de Sustentar no fim da rodada é rolado na hora de encerrar a rodada, com −1 passo por rodada já sustentada, para quem não soltou." },
    { id: "umaVezPorRodada", texto: "Encerrar uma rodada leva o número dela: repetir o pedido (mesma operação ou outra janela) não aplica sobrecarga, afogamento, ondas ou dano de perseguição duas vezes." },
    { id: "criticoAvanco", texto: "Pontuação de arrombar, escalar e avançar: a RA; no crítico do Beta, as duas maiores (a regra da p. 11 para pontuações)." },
    { id: "criticoEsconderijo", texto: "Crítico no esconderijo: o dado extra é do maior tipo rolado no teste." },
    { id: "hackSocialDt", texto: "Hack social: as respostas são conferidas sem acento, maiúsculas nem pontuação, e o Mestre pode aceitar uma resposta à mão." },
    { id: "laboratorioRerrolar", texto: "Laboratório: os dados saem um por vez; as novas rolagens (metade da Mente) podem ser gastas em qualquer dado já rolado, antes de concluir." },
  ];

  global.RAMAOrdem2Catalogo = {
    VERSAO_DADOS: VERSAO_DADOS,
    FONTES: FONTES, referencia: referencia,
    REGRAS: REGRAS, PERFIS_REGRAS: PERFIS_REGRAS, ORDEM_PERFIS_REGRAS: ORDEM_PERFIS_REGRAS, AMBIENTACOES: AMBIENTACOES, ORDEM_AMBIENTACOES: ORDEM_AMBIENTACOES, ambientacaoValida: ambientacaoValida, TERMO_OCUPACAO: TERMO_OCUPACAO,
    ATRIBUTOS: ATRIBUTOS, ORDEM_ATRIBUTOS: ORDEM_ATRIBUTOS, DEGRAUS: DEGRAUS, ESCALA_ATRIBUTO: ESCALA_ATRIBUTO, ESCALA_PERICIA: ESCALA_PERICIA,
    PERICIAS: PERICIAS, PERICIAS_ALPHA: PERICIAS_ALPHA, PERICIAS_BETA: PERICIAS_BETA, ESPECIALIZACOES: ESPECIALIZACOES, TODAS_ESPECIALIZACOES: TODAS_ESPECIALIZACOES, especializacoes: especializacoes, ALIASES: ALIASES, chaveDePericia: chaveDePericia,
    listaDePericias: listaDePericias, pericia: pericia, nomeDaPericia: nomeDaPericia, periciaDePesquisa: periciaDePesquisa,
    PERFIS: PERFIS, ORDEM_PERFIS: ORDEM_PERFIS, HABILIDADE_DE_PERFIL: HABILIDADE_DE_PERFIL,
    HABILIDADES: HABILIDADES, HABILIDADES_LEGADAS: HABILIDADES_LEGADAS, refDeHabilidade: refDeHabilidade, OCUPACOES: OCUPACOES, ocupacoes: ocupacoes, ocupacao: ocupacao, GRAUS_RELACAO: GRAUS_RELACAO,
    FALHA_CRITICA: FALHA_CRITICA, LESOES: LESOES, TRAUMAS: TRAUMAS, daTabela: daTabela, PATAMARES: PATAMARES,
    FASES: FASES, ORDEM_FASES_PADRAO: ORDEM_FASES_PADRAO, ORDEM_FASES_4: ORDEM_FASES_4, ACOES_COMBATE: ACOES_COMBATE, ACOES_LIVRES: ACOES_LIVRES, faseDaAcao: faseDaAcao,
    MINIJOGOS: MINIJOGOS, PARANORMAL: PARANORMAL,
    FERRAMENTAS: FERRAMENTAS, ORDEM_FERRAMENTAS: ORDEM_FERRAMENTAS, RADIO_FALSOS: RADIO_FALSOS, falsosDoRadio: falsosDoRadio,
    SOBRECARGA: SOBRECARGA, DESAFIOS: DESAFIOS,
    PRESETS: PRESETS, preset: preset, IMPRESSO_BETA: IMPRESSO_BETA,
    DIVERGENCIAS: DIVERGENCIAS, DECISOES: DECISOES,
  };

  /* =================================================================
     v9.21 — PERFIL e OCUPAÇÃO HOMEBREW (chaves hbo2p-/hbo2o-<id>-<hash>,
     cópias em o.homebrew). Perfil: nome, texto e a habilidade de perfil
     (uma do catálogo). Ocupação: nome, as ambientações onde é sugerida, a
     habilidade de ocupação (do catálogo) e um texto. Registrados nos
     MESMOS mapas e listas (PERFIS, ORDEM_PERFIS, HABILIDADE_DE_PERFIL,
     OCUPACOES). Experimental como o resto de Ordem II. Puro.
     ================================================================= */
  var CAT2 = global.RAMAOrdem2Catalogo;
  var PADRAO_P = /^hbo2p-[a-z0-9-]{3,30}$/, PADRAO_O = /^hbo2o-[a-z0-9-]{3,30}$/;
  function hbObj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function hbTx(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 200); }
  function hbEstavel(v) {
    if (Array.isArray(v)) return "[" + v.map(hbEstavel).join(",") + "]";
    if (v && typeof v === "object") return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + hbEstavel(v[k]); }).join(",") + "}";
    return JSON.stringify(v === undefined ? null : v);
  }
  function hbHash(t) { var h = 5381; for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36).slice(0, 6); }
  function hbChave(prefixo, d) { var sem = Object.assign({}, d); delete sem.chave; delete sem.id; return prefixo + (String(d.homebrewId || "local").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "local") + "-" + hbHash(hbEstavel(sem)); }
  function ehHomebrew(tipo, k) { return tipo === "vocacao" ? !!CAT2.ehVocacaoHomebrew && CAT2.ehVocacaoHomebrew(k) : (tipo === "perfil" ? PADRAO_P : PADRAO_O).test(String(k || "")); }
  /* Os números da criação rápida (Gamma pp. 96–99) numa ocupação própria.
     Só entram quando os três atributos vêm: sem eles, a ocupação continua
     sendo a do formato anterior, com a mesma chave. */
  function hbNumeros(b) {
    var a = hbObj(b.atributos), P = [4, 6, 8, 10, 12], at = {};
    if (!["fisico", "mente", "emocao"].every(function (k) { at[k] = Number(a[k]); return P.indexOf(at[k]) >= 0; })) return null;
    function n(v, pad) { v = Math.round(Number(v)); return isFinite(v) && v > 0 ? Math.min(99, v) : pad; }
    var vistos = {};
    return {
      atributos: at, natureza: CAT2.NATUREZAS && CAT2.NATUREZAS[b.natureza] ? b.natureza : "equilibrada", pv: n(b.pv, at.fisico + 3), pd: n(b.pd, at.emocao + 3),
      pericias: (Array.isArray(b.pericias) ? b.pericias : []).filter(function (p) { if (!CAT2.PERICIAS.some(function (x) { return x[0] === p; }) || p === "aptidao" || vistos[p]) return false; vistos[p] = true; return true; }).slice(0, 12),
      aptidoes: (Array.isArray(b.aptidoes) ? b.aptidoes : []).map(function (x) { return hbTx(x, 40).trim(); }).filter(Boolean).slice(0, 5),
    };
  }
  function normalizarHomebrew(tipo, bruto) {
    var b = hbObj(bruto), d;
    var hab = CAT2.HABILIDADES[b.habilidade] ? b.habilidade : "";
    if (tipo === "perfil") {
      d = { chave: ehHomebrew("perfil", b.chave) ? b.chave : "", nome: hbTx(b.nome, 40).trim() || "Perfil Homebrew", texto: hbTx(b.texto, 300).trim(), habilidade: hab, homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      if (!d.chave) d.chave = hbChave("hbo2p-", d);
    } else if (tipo === "vocacao") {
      d = { id: ehHomebrew("vocacao", b.id) ? b.id : "", nome: hbTx(b.nome, 40).trim() || "Vocação Homebrew", resumo: hbTx(b.resumo, 120).trim(), texto: hbTx(b.texto, 600).trim(), habilidade: hab, homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      if (!d.id) d.id = hbChave("hbo2v-", d);
    } else {
      var amb = (Array.isArray(b.ambientacoes) ? b.ambientacoes : []).filter(function (a, i, l) { return !!CAT2.AMBIENTACOES[a] && l.indexOf(a) === i; });
      d = { id: ehHomebrew("ocupacao", b.id) ? b.id : "", nome: hbTx(b.nome, 60).trim() || "Ocupação Homebrew", ambientacoes: amb.length ? amb : Object.keys(CAT2.AMBIENTACOES), habilidade: hab, texto: hbTx(b.texto, 300).trim(), vistas: hab ? [hab] : [], homebrew: true, homebrewId: hbTx(b.homebrewId, 80) };
      var num = hbNumeros(b); if (num) Object.keys(num).forEach(function (k) { d[k] = num[k]; });
      if (!d.id) d.id = hbChave("hbo2o-", d);
    }
    return d;
  }
  function registrarHomebrew(tipo, def) {
    if (!def) return null;
    if (tipo === "perfil") {
      if (!ehHomebrew("perfil", def.chave)) return null;
      CAT2.PERFIS[def.chave] = def;
      if (CAT2.ORDEM_PERFIS.indexOf(def.chave) < 0) CAT2.ORDEM_PERFIS.push(def.chave);
      if (def.habilidade) CAT2.HABILIDADE_DE_PERFIL[def.chave] = def.habilidade; else delete CAT2.HABILIDADE_DE_PERFIL[def.chave];
      return def;
    }
    if (tipo === "vocacao") return CAT2.registrarVocacao ? CAT2.registrarVocacao(def) : null;
    if (!ehHomebrew("ocupacao", def.id)) return null;
    var i = CAT2.OCUPACOES.map(function (o) { return o.id; }).indexOf(def.id);
    if (i >= 0) CAT2.OCUPACOES[i] = def; else CAT2.OCUPACOES.push(def);
    return def;
  }
  CAT2.ehHomebrew = ehHomebrew;
  CAT2.normalizarHomebrew = normalizarHomebrew;
  CAT2.registrarHomebrew = registrarHomebrew;
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/catalogo.js */
/* >>> js/ordem2/gamma.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · Playtest Gamma
   ---------------------------------------------------------------------
   O que o Playtest Gamma acrescenta ao catálogo (catalogo.js): vocações,
   ocupações da criação rápida, naturezas, tabela de níveis, riqueza e
   compras, propriedades de armas, condições, o equipamento publicado e
   as cinco fichas prontas de nível 6.

   Fonte: "Ordem Paranormal RPG 2 — Playtest Gamma v1.0" (pp. 44–111) e as
   fichas e o Arsenal da Van do ZIP de extras. Como no resto do catálogo,
   são números, nomes e resumos próprios das regras, com a página. O que o
   playtest diz que ainda não está pronto (poderes gerais e habilidades de
   especialização, p. 110) fica marcado como LACUNA: nada é inventado.
   Nada da aventura do playtest entra aqui.

   Carregado logo depois de catalogo.js; copiado para backend/Ordem2.gs.
   ===================================================================== */

(function (global) {
  "use strict";

  var C = global.RAMAOrdem2Catalogo;
  function chaves(o) { return Object.keys(o); }

  /* ---------------------------------------------------------------
     NÍVEIS, PATAMARES E NATUREZAS (Gamma pp. 106, 107 e 110)
     --------------------------------------------------------------- */
  var ORDEM_PATAMARES = ["iniciante", "veterano", "elite", "lenda"];
  function patamarDoNivel(nivel) {
    var n = Math.max(1, Math.round(Number(nivel) || 1));
    return n >= 9 ? "lenda" : n >= 6 ? "elite" : n >= 3 ? "veterano" : "iniciante";
  }
  function indiceDoPatamar(p) { return ORDEM_PATAMARES.indexOf(p); }

  var NATUREZAS = {
    fisica: { nome: "Física", pv: 4, pd: 2, texto: "4 PV e 2 PD por nível." },
    emocional: { nome: "Emocional", pv: 2, pd: 4, texto: "2 PV e 4 PD por nível." },
    equilibrada: { nome: "Equilibrada", pv: 3, pd: 3, texto: "3 PV e 3 PD por nível." },
  };
  var ORDEM_NATUREZAS = ["fisica", "emocional", "equilibrada"];

  /* O que cada nível dá. "geral" e "especializacao" ainda não foram
     publicados: a ficha guarda a escolha como pendente ou personalizada. */
  var NIVEIS = {
    1: { ganho: "inicio", nome: "Habilidades de perfil e de vocação" },
    2: { ganho: "geral", nome: "Poder geral" },
    3: { ganho: "treino", nome: "Treinamento em perícia" },
    4: { ganho: "especializacao", nome: "Habilidade de especialização" },
    5: { ganho: "geral", nome: "Poder geral" },
    6: { ganho: "treino", nome: "Treinamento em perícia" },
    7: { ganho: "especializacao", nome: "Habilidade de especialização" },
    8: { ganho: "geral", nome: "Poder geral" },
    9: { ganho: "treino", nome: "Treinamento em perícia" },
    10: { ganho: "especializacao", nome: "Habilidade de especialização" },
  };
  var NIVEL_MAXIMO = 10;
  var PASSOS_TREINO = 6;
  /* Mente alta: passos a mais na criação e em cada treinamento (p. 101). */
  function passosDaMente(faces) { return faces >= 12 ? 3 : faces >= 10 ? 2 : faces >= 8 ? 1 : 0; }
  var LACUNA = "O Playtest Gamma (p. 110) diz que os poderes e as habilidades deste nível ainda não estão prontos. Escreva um próprio com o Mestre ou deixe pendente.";

  /* ---------------------------------------------------------------
     PERÍCIAS (Gamma pp. 101–105): 20. Animais e Ofício só existem na
     Vigília; continuam na ficha de quem já tinha.
     --------------------------------------------------------------- */
  var PERICIAS_GAMMA = ["acrobacia", "aptidao", "atletismo", "crime", "disciplina", "enganacao", "furtividade", "intimidar", "intuicao", "luta", "maquinas", "medicina", "ocultismo", "percepcao", "persuasao", "pesquisar", "pontaria", "sobrevivencia", "tecnologia", "vigor"];
  var PERICIAS_HISTORICAS = ["animais", "metalurgia"];

  /* Usos nomeados: os que pedem treino (d6+), os que pedem ferramenta e
     a DT impressa. A tela oferece; o Mestre decide o que vale na cena. */
  var USOS_DE_PERICIA = {
    crime: [
      { id: "destrancar", nome: "Destrancar", texto: "Vira o desafio de destrancar.", ferramenta: "gazua" },
      { id: "falsificar", nome: "Falsificar documento", texto: "Oposto a quem examina o documento." },
      { id: "furto", nome: "Furtar", texto: "Oposto à Percepção da vítima.", oposto: "percepcao" },
      { id: "ocultar", nome: "Ocultar um objeto", texto: "Oposto à Percepção de quem revista.", oposto: "percepcao" },
    ],
    enganacao: [
      { id: "disfarce", nome: "Disfarçar-se", texto: "Oposto à Percepção de quem observa.", ferramenta: "estojo_disfarces", oposto: "percepcao" },
      { id: "mentir", nome: "Mentir", texto: "Oposto à Intuição de quem ouve.", oposto: "intuicao" },
      { id: "fintar", nome: "Fintar", texto: "Em combate: oposto à Intuição do alvo.", oposto: "intuicao" },
    ],
    furtividade: [{ id: "esconder", nome: "Esconder-se", texto: "Oposto à Percepção de quem procura.", oposto: "percepcao" }],
    intimidar: [{ id: "coagir", nome: "Coagir", texto: "Oposto à Disciplina do alvo.", oposto: "disciplina" }],
    medicina: [
      { id: "primeirosSocorros", nome: "Primeiros socorros", texto: "DT 7, +3 por uso no mesmo alvo na cena: tira de moribundo e recupera 1 PV.", dt: 7, ferramenta: "maleta_medicamentos" },
      { id: "cuidados", nome: "Cuidados prolongados", texto: "No interlúdio: +1 PV por nível de quem é cuidado.", dt: 10, treinado: true, ferramenta: "maleta_medicamentos" },
    ],
    ocultismo: [
      { id: "identificarItem", nome: "Identificar item paranormal", dt: 13, treinado: true, texto: "Reconhece o que um item amaldiçoado faz." },
      { id: "identificarRitual", nome: "Identificar ritual", dt: 10, treinado: true, texto: "DT 10 +5 por círculo do ritual." },
    ],
    percepcao: [{ id: "labios", nome: "Ler lábios", dt: 13, treinado: true, texto: "Entende uma conversa que não ouve." }],
    sobrevivencia: [
      { id: "animal", nome: "Acalmar um animal", dt: 13, texto: "Manejo de animais fica em Sobrevivência no Gamma." },
      { id: "acampamento", nome: "Montar acampamento", dt: 10, texto: "DT 10, 13 ou 16 conforme o terreno.", ferramenta: "equipamento_viagem" },
      { id: "rastrear", nome: "Rastrear", dt: 10, texto: "DT 10 (solo macio), 13 (comum) ou 16 (duro)." },
    ],
    tecnologia: [
      { id: "desabilitar", nome: "Desabilitar dispositivo", dt: 13, treinado: true, texto: "Alarmes, câmeras e trancas eletrônicas.", ferramenta: "decodificador" },
      { id: "falsificarDigital", nome: "Falsificação digital", treinado: true, texto: "Oposto a quem examina o arquivo." },
    ],
    vigor: [{ id: "folego", nome: "Prender o fôlego", dt: 7, texto: "DT 7, +3 a cada novo teste seguido." }],
  };

  /* Dificuldades (p. 50). Ataque, lesão, trauma e mentoria têm a sua. */
  var DIFICULDADES = [
    { dt: 7, nome: "Fácil" }, { dt: 10, nome: "Médio" }, { dt: 13, nome: "Difícil" }, { dt: 16, nome: "Muito difícil" },
    { dt: 20, nome: "Extraordinária" }, { dt: 25, nome: "Lendária" }, { dt: 30, nome: "Sobrenatural" },
  ];
  var DT_COMUM = 10;
  var ESTENDIDO = { falhas: 3, metas: [{ mp: 20, nome: "Curta" }, { mp: 35, nome: "Média" }, { mp: 50, nome: "Longa" }] };
  var LIMITES = { aumentos: 2, bonusNumerico: 2, dadosBonus: 2, dadosNaSoma: 3 };

  /* ---------------------------------------------------------------
     VOCAÇÕES (Gamma pp. 94–95), na ordem do d10. O benefício é sempre
     CALCULADO pelo patamar; nada é somado na ficha.
     --------------------------------------------------------------- */
  var HAB_VOCACAO = {
    voc_cativante: { nome: "Cativante", texto: "+1 ponto de relação por patamar (1, 2, 3 e 4). Pode começar o jogo com um ponto de relação a mais já gasto.",
      motor: { tipo: "relacoesExtra", porPatamar: [{ valor: 1 }, { valor: 2 }, { valor: 3 }, { valor: 4 }] } },
    voc_curandeiro: { nome: "Curandeiro (vocação)", texto: "Todo efeito seu que cura PV ou PD cura 2 a mais (3 no veterano, 4 no elite e 5 na lenda).",
      motor: { tipo: "curaExtra", porEfeito: true, porPatamar: [{ valor: 2 }, { valor: 3 }, { valor: 4 }, { valor: 5 }] } },
    voc_focado: { nome: "Focado", texto: "Escolha um atributo. Em testes dele, gaste PD para um dado bônus: 2 PD e +d4, 3 e +d6, 4 e +d8, 5 e +d10, pelo patamar.",
      motor: { tipo: "dadoPorPd", atributo: "", escolha: "atributo", porPatamar: [{ pd: 2, faces: 4 }, { pd: 3, faces: 6 }, { pd: 4, faces: 8 }, { pd: 5, faces: 10 }] } },
    voc_marcial: { nome: "Marcial", texto: "Em testes de ataque, gaste PD para um dado bônus: 2 PD e +d6, 3 e +d8, 4 e +d10, 5 e +d12, pelo patamar. Também dá proficiência com armas históricas ou táticas.",
      motor: { tipo: "dadoEmAtaque", categoria: "", escolha: "proficiencia", porPatamar: [{ pd: 2, faces: 6 }, { pd: 3, faces: 8 }, { pd: 4, faces: 10 }, { pd: 5, faces: 12 }] } },
    voc_mentor: { nome: "Mentor", texto: "Ao ajudar, teste a perícia usada contra DT 7: passando, quem você ajuda pode trocar um dado rolado pela sua rolagem alta. Do veterano em diante, recupera 1, 2 ou 3 PD quando a pessoa ajudada passa num teste relevante.",
      motor: { tipo: "mentoria", dt: 7, porPatamar: [{ recupera: 0 }, { recupera: 1 }, { recupera: 2 }, { recupera: 3 }] } },
    voc_observador: { nome: "Observador", texto: "Ao investigar, escolhe duas perícias do ponto. Se examinar, recebe +d4 (d6, d8 ou d10 conforme o patamar).",
      motor: { tipo: "duasPericias", porPatamar: [{ examinar: 4 }, { examinar: 6 }, { examinar: 8 }, { examinar: 10 }] } },
    voc_perito: { nome: "Perito", texto: "Escolha uma perícia: ela vai a d8, mesmo acima do limite do patamar; a d10 no veterano e a d12 no elite. Na lenda, +1 nela, fora do limite de bônus numérico.",
      motor: { tipo: "perito", pericia: "", escolha: "pericia", porPatamar: [{ faces: 8, bonus: 0 }, { faces: 10, bonus: 0 }, { faces: 12, bonus: 0 }, { faces: 12, bonus: 1 }] } },
    voc_resoluto: { nome: "Resoluto", texto: "+3 PD por patamar (3, 6, 9 e 12).", motor: { tipo: "recursoPorPatamar", recurso: "pd", porPatamar: [{ valor: 3 }, { valor: 6 }, { valor: 9 }, { valor: 12 }] } },
    voc_robusto: { nome: "Robusto", texto: "+3 PV por patamar (3, 6, 9 e 12).", motor: { tipo: "recursoPorPatamar", recurso: "pv", porPatamar: [{ valor: 3 }, { valor: 6 }, { valor: 9 }, { valor: 12 }] } },
    voc_talentoso: { nome: "Talentoso", texto: "Um poder geral à escolha; no elite, um segundo. O playtest ainda não traz a lista de poderes gerais.", motor: { tipo: "poderGeral", escolha: "poder", porPatamar: [{ poderes: 1 }, { poderes: 1 }, { poderes: 2 }, { poderes: 2 }] } },
  };
  chaves(HAB_VOCACAO).forEach(function (k) {
    var h = HAB_VOCACAO[k];
    h.fonte = "gamma"; h.pagina = ["voc_cativante", "voc_curandeiro", "voc_focado", "voc_marcial"].indexOf(k) >= 0 ? 94 : 95; h.vocacao = true;
    C.HABILIDADES[k] = h;
  });
  function voc(id, nome, resumo, texto) { return { id: id, nome: nome, habilidade: "voc_" + id, resumo: resumo, texto: texto, fonte: "gamma", pagina: C.HABILIDADES["voc_" + id].pagina }; }
  var VOCACOES = [
    voc("cativante", "Cativante", "+1 ponto de relação por patamar.", "Faz amigos com facilidade."),
    voc("curandeiro", "Curandeiro", "Bônus em cura.", "O cuidado com os outros vem antes."),
    voc("focado", "Focado", "Dado bônus em testes de um atributo.", "Aprimorou o corpo, a mente ou a alma."),
    voc("marcial", "Marcial", "Dado bônus em ataques e proficiência.", "Sangue quente e espírito de luta."),
    voc("mentor", "Mentor", "Bônus ao ajudar.", "Conselho certo na hora certa."),
    voc("observador", "Observador", "Bônus ao investigar.", "Nenhum detalhe escapa."),
    voc("perito", "Perito", "Uma perícia acima do limite.", "O melhor em uma função."),
    voc("resoluto", "Resoluto", "+3 PD por patamar.", "O último a se dobrar."),
    voc("robusto", "Robusto", "+3 PV por patamar.", "Resiste ao que mataria outra pessoa."),
    voc("talentoso", "Talentoso", "Um poder geral a mais.", "Desenvoltura que os outros admiram."),
  ];
  function vocacao(id) { return VOCACOES.filter(function (v) { return v.id === id; })[0] || null; }

  /* ---------------------------------------------------------------
     OCUPAÇÕES DA CRIAÇÃO RÁPIDA (Gamma pp. 96–99), na ordem do d12.
     Toda perícia listada entra em d6. Os PV e PD impressos já somam a
     natureza do 1º nível e o maior valor do dado.
     --------------------------------------------------------------- */
  function oc(id, nome, pagina, atr, pv, pd, natureza, pericias, aptidoes, texto) {
    return { id: "g_" + id, nome: nome, ambientacoes: ["contemporaneo"], habilidade: "", vistas: [], gamma: true, fonte: "gamma", pagina: pagina,
      atributos: { fisico: atr[0], mente: atr[1], emocao: atr[2] }, pv: pv, pd: pd, natureza: natureza, pericias: pericias, aptidoes: aptidoes || [], texto: texto || "" };
  }
  var OCUPACOES_GAMMA = [
    oc("artista", "Artista", 96, [6, 6, 10], 9, 13, "equilibrada", ["persuasao", "enganacao", "intuicao", "ocultismo", "percepcao"], ["Artes"], "Vive de criar, atuar ou se apresentar."),
    oc("atleta", "Atleta", 96, [8, 6, 8], 12, 10, "fisica", ["acrobacia", "atletismo", "disciplina", "luta", "percepcao", "vigor"], [], "Corpo treinado para competir."),
    oc("cientista", "Cientista", 96, [6, 10, 6], 8, 10, "emocional", ["disciplina", "pesquisar", "intimidar", "intuicao", "medicina"], ["Exatas", "Humanas", "Burocracia"], "Pesquisa para entender o mundo."),
    oc("criminoso", "Criminoso", 97, [8, 8, 6], 11, 9, "equilibrada", ["atletismo", "crime", "enganacao", "furtividade", "intimidar", "maquinas", "tecnologia"], [], "Aprendeu a se virar fora da lei."),
    oc("desgarrado", "Desgarrado", 97, [8, 6, 8], 11, 11, "equilibrada", ["atletismo", "disciplina", "pesquisar", "percepcao", "sobrevivencia", "vigor"], [], "Vive à margem, sem endereço fixo."),
    oc("espiritualista", "Espiritualista", 97, [6, 6, 10], 8, 14, "emocional", ["persuasao", "disciplina", "enganacao", "intuicao", "medicina", "ocultismo"], [], "Guia-se pela fé ou pelo oculto."),
    oc("estudante", "Estudante", 98, [6, 8, 8], 9, 11, "equilibrada", ["acrobacia", "persuasao", "disciplina", "pesquisar", "intuicao", "vigor"], ["Atualidades"], "Ainda descobrindo o próprio caminho."),
    oc("lutador", "Lutador", 98, [10, 6, 6], 13, 9, "equilibrada", ["atletismo", "disciplina", "intimidar", "luta", "percepcao", "vigor"], [], "Ringue, tatame ou briga de rua."),
    oc("medico", "Médico", 98, [6, 10, 6], 9, 9, "equilibrada", ["persuasao", "disciplina", "pesquisar", "intuicao", "medicina", "tecnologia"], ["Burocracia", "Exatas"], "Estudou para salvar vidas."),
    oc("militar", "Militar", 99, [8, 8, 6], 12, 8, "fisica", ["atletismo", "intimidar", "maquinas", "percepcao", "pontaria", "vigor"], ["Tática"], "Treino, hierarquia e armas."),
    oc("operario", "Operário", 99, [10, 6, 6], 14, 8, "fisica", ["atletismo", "pesquisar", "intimidar", "luta", "maquinas", "vigor"], [], "Trabalho braçal e ferramentas."),
    oc("escritorio", "Profissional de escritório", 99, [6, 8, 8], 8, 12, "emocional", ["persuasao", "disciplina", "pesquisar", "maquinas", "tecnologia"], ["Atualidades", "Burocracia"], "Planilhas, prazos e reuniões."),
  ];
  OCUPACOES_GAMMA.forEach(function (o) { C.OCUPACOES.push(o); });
  function ocupacoesGamma() { return C.OCUPACOES.filter(function (o) { return !!o.atributos && (o.gamma || o.homebrew); }); }

  /* Quanto cada ocupação já traz: não há passo de Mente a distribuir de
     novo (a lista impressa já conta com ele). */
  var CONCEITOS = ["Quem viu algo que não devia", "Quem perdeu alguém para o paranormal", "Quem procura uma explicação", "Quem precisa provar um ponto", "Quem deve um favor à Ordem", "Quem só queria uma vida normal"];

  /* ---------------------------------------------------------------
     RIQUEZA E COMPRAS (Gamma pp. 82–83)
     --------------------------------------------------------------- */
  var INFINITO = 999;
  var PRECOS = [
    { v: 0, romano: "—", nome: "Nulo", texto: "Barato demais para contar." },
    { v: 1, romano: "I", nome: "Acessível", texto: "Itens baratos." },
    { v: 2, romano: "II", nome: "Elevado", texto: "Itens caros." },
    { v: 3, romano: "III", nome: "Luxo", texto: "Itens muito caros." },
    { v: 4, romano: "IV", nome: "Prestígio", texto: "Exige planejamento e preparação." },
    { v: 5, romano: "V", nome: "Ultraexclusivo", texto: "Só para clientes escolhidos." },
    { v: 6, romano: "VI", nome: "Inestimável", texto: "Valor histórico ou simbólico." },
  ];
  var RIQUEZAS = {
    1: { nome: "Pé-rapado", espacos: [2, 0, 0, 0, 0, 0] },
    2: { nome: "Humilde", espacos: [4, 2, 0, 0, 0, 0] },
    3: { nome: "Classe média", espacos: [6, 3, 1, 0, 0, 0] },
    4: { nome: "Confortável", espacos: [8, 3, 2, 1, 0, 0] },
    5: { nome: "Abastado", espacos: [10, 3, 3, 2, 1, 0] },
    6: { nome: "Rico", espacos: [INFINITO, 3, 3, 3, 2, 1] },
    7: { nome: "Magnata", espacos: [INFINITO, 3, 3, 3, 3, 2] },
  };
  var RIQUEZA_INICIAL = 2;

  /* ---------------------------------------------------------------
     EQUIPAMENTO (Gamma pp. 82–87) e o Arsenal da Van
     --------------------------------------------------------------- */
  var TREINOS = { simples: { nome: "Simples" }, historica: { nome: "Histórica" }, tatica: { nome: "Tática" }, pesada: { nome: "Pesada" } };
  var PROPRIEDADES = {
    adaptavel: { nome: "Adaptável", texto: "Com as duas mãos, +1 de dano." },
    agil: { nome: "Ágil", texto: "Sozinha não faz nada; ativa outros efeitos." },
    alongada: { nome: "Alongada", texto: "+1 passo no primeiro ataque contra quem ainda não atacou você em corpo a corpo na cena." },
    arremessavel: { nome: "Arremessável", texto: "Também ataca à distância." },
    certeira: { nome: "Certeira", texto: "Crítico com dois valores 5 ou mais." },
    cruel: { nome: "Cruel", texto: "No crítico, +d6 de dano." },
    desbalanceada: { nome: "Desbalanceada", texto: "−1 passo no ataque." },
    disparo: { nome: "Disparo", texto: "Cada ataque gasta uma munição; vazia, uma ação recarrega." },
    dupla: { nome: "Dupla", texto: "Sozinha não faz nada; ativa outros efeitos." },
    fogo: { nome: "Fogo", texto: "Arma de fogo: ativa outros efeitos." },
    funcional: { nome: "Funcional", texto: "+1 passo em manobras." },
    pequena: { nome: "Pequena", texto: "+d6 para ocultar; serve agarrando ou agarrado." },
    pungente: { nome: "Pungente", texto: "Ignora 5 da redução de dano." },
    rajada: { nome: "Rajada", texto: "Gaste 10 munições: acertando, role quantos d4 quiser; 2 ou mais soma, e um 1 faz o ataque errar." },
    recargaLivre: { nome: "Recarga livre", texto: "Recarregar é ação livre." },
  };
  var TIPOS_DANO = {
    absorcao: "Absorção", corte: "Corte", eletricidade: "Eletricidade", emocional: "Emocional", fogo: "Fogo", frio: "Frio", hemorragia: "Hemorragia",
    impacto: "Impacto", perfuracao: "Perfuração", quimico: "Químico", radiacao: "Radiação",
  };
  var MUNICOES = { balas_curtas: "Balas curtas", balas_longas: "Balas longas", cartuchos: "Cartuchos", flechas: "Flechas" };

  var ARSENAL = [];
  function it(id, grupo, nome, preco, espacos, extra) {
    var o = Object.assign({ id: id, grupo: grupo, nome: nome, preco: preco, espacos: espacos, fonte: "gammaExtras" }, extra || {});
    ARSENAL.push(o); return o;
  }
  function armaG(id, nome, preco, espacos, treino, alcance, maos, dano, tipoDano, props, extra) {
    it(id, "arma", nome, preco, espacos, Object.assign({ tipo: "arma", treino: treino, alcance: alcance, maos: maos, dano: dano, tipoDano: tipoDano, props: props }, extra || {}));
  }
  armaG("soco_ingles", "Soco-inglês", 1, 1, "simples", "corpo", 1, 1, "impacto", ["agil", "funcional", "pequena"]);
  armaG("soqueira_espinhos", "Soqueira com espinhos", 2, 1, "simples", "corpo", 1, 1, "perfuracao", ["agil", "funcional", "pequena"]);
  armaG("soqueira_laminas", "Soqueira com lâminas", 2, 1, "simples", "corpo", 1, 1, "corte", ["agil", "funcional", "pequena"]);
  armaG("martelo", "Martelo", 1, 1, "simples", "corpo", 1, 1, "impacto", ["cruel"]);
  armaG("pistola", "Pistola", 3, 1, "simples", "distancia", 1, 3, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "balas_curtas", capacidade: 10 } });
  armaG("revolver", "Revólver", 2, 1, "simples", "distancia", 1, 3, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "balas_curtas", capacidade: 6 } });
  armaG("arco", "Arco", 2, 1, "simples", "distancia", 2, 1, "perfuracao", ["disparo", "recargaLivre"], { municao: { tipo: "flechas", capacidade: 1 } });
  armaG("besta", "Besta", 2, 2, "simples", "distancia", 2, 2, "perfuracao", ["disparo"], { municao: { tipo: "flechas", capacidade: 1 } });
  armaG("faca_militar", "Faca militar", 2, 1, "tatica", "corpo", 1, 2, "corte", ["arremessavel", "pequena"]);
  armaG("machado_bombeiro", "Machado de bombeiro", 2, 2, "tatica", "corpo", 2, 4, "corte", ["pungente"]);
  armaG("marreta", "Marreta", 1, 2, "tatica", "corpo", 2, 4, "impacto", []);
  armaG("taser", "Taser", 2, 2, "tatica", "corpo", 2, null, "eletricidade", [], { cargas: 2, atordoa: { rodadas: 1, dt: 13 }, texto: "Não causa dano: o alvo atingido fica atordoado por 1 rodada (Físico + Vigor DT 13 evita). 2 usos." });
  armaG("submetralhadora", "Submetralhadora", 3, 1, "tatica", "distancia", 1, 4, "perfuracao", ["disparo", "fogo", "rajada"], { municao: { tipo: "balas_curtas", capacidade: 20 } });
  armaG("espingarda", "Espingarda", 3, 2, "tatica", "distancia", 2, 5, "perfuracao", ["disparo", "fogo"], { municao: { tipo: "cartuchos", capacidade: 6 }, passoCurto: 1, texto: "+1 passo contra alvos em alcance curto." });
  armaG("espada", "Espada", 2, 1, "historica", "corpo", 1, 4, "corte", []);
  armaG("lanca", "Lança", 2, 1, "historica", "corpo", 1, 2, "perfuracao", ["alongada"]);

  function mun(id, nome, preco, texto) { it(id, "municao", nome, preco, 0.5, { tipo: "municao", unidades: 10, texto: texto }); }
  mun("balas_curtas", "Balas curtas", 1, "10 tiros de pistola, revólver ou submetralhadora.");
  mun("balas_longas", "Balas longas", 2, "10 tiros de fuzil.");
  mun("cartuchos", "Cartuchos", 1, "10 tiros de espingarda.");
  mun("flechas", "Flechas", 1, "10 flechas ou virotes; no fim da cena, recupera metade das usadas.");

  function roupa(id, nome, preco, espacos, extra) { it(id, "vestuario", nome, preco, espacos, Object.assign({ tipo: "item", vestivel: true }, extra)); }
  roupa("amuleto", "Amuleto", 1, 0.5, { bonus: { disciplina: 1 }, texto: "+1 em Disciplina." });
  roupa("bandoleira", "Bandoleira", 2, 1, { efeitos: ["saqueLivre"], texto: "Uma vez por rodada, saca ou guarda um item sem a redução de passo." });
  roupa("coturno", "Coturno", 1, 1, { bonus: { atletismo: 1 }, texto: "+1 em Atletismo." });
  roupa("jaleco", "Jaleco", 1, 1, { bonus: { pesquisar: 1 }, texto: "+1 em Inspecionar." });
  roupa("jaqueta_couro", "Jaqueta de couro", 1, 1, { usosPorCena: 1, texto: "Uma vez por cena, ao passar num teste social, soma mais uma rolagem à pontuação." });
  roupa("mochila", "Mochila", 1, 0, { capacidade: 2, texto: "+2 espaços de carga; conta como item vestido." });
  roupa("oculos_escuros", "Óculos escuros", 1, 0.5, { usosPorCena: 1, efeitos: ["rerrolarSocial"], texto: "Uma vez por cena, rola de novo um dado de um teste social." });
  function protecao(id, nome, contra, texto, extra) { roupa(id, nome, 3, 1, Object.assign({ armadura: 2, contra: contra, texto: texto }, extra || {})); }
  protecao("protecao_antichama", "Proteção antichama", ["fogo"], "2 pontos de armadura contra fogo.");
  protecao("protecao_anticorte", "Proteção anticorte", ["corte"], "2 pontos de armadura contra corte.");
  protecao("protecao_antiperfuracao", "Proteção antiperfuração", ["perfuracao"], "2 pontos de armadura contra perfuração, exceto de armas de fogo.", { contraFogo: "nao" });
  protecao("protecao_balistica", "Proteção balística", ["perfuracao"], "2 pontos de armadura contra perfuração de armas de fogo.", { contraFogo: "so" });
  protecao("protecao_choque", "Proteção de choque", ["impacto"], "2 pontos de armadura contra impacto.");
  protecao("protecao_isolante", "Proteção isolante", ["eletricidade"], "2 pontos de armadura contra eletricidade.");
  protecao("protecao_quimica", "Proteção química", ["quimico"], "2 pontos de armadura contra dano químico.");
  protecao("protecao_radiologica", "Proteção radiológica", ["radiacao"], "2 pontos de armadura contra radiação.");
  protecao("protecao_termica", "Proteção térmica", ["frio"], "2 pontos de armadura contra frio.");
  roupa("roupa_ginastica", "Roupa de ginástica", 1, 1, { bonus: { acrobacia: 1 }, texto: "+1 em Acrobacia." });
  roupa("traje_social", "Traje social", 1, 1, { bonus: { persuasao: 1 }, texto: "+1 em Carisma." });

  function remedio(id, nome, preco, uso, texto) { it(id, "medicamento", nome, preco, 0.5, { tipo: "item", consumivel: id, uso: uso, texto: texto }); }
  remedio("anti_hemorragico", "Anti-hemorrágico", 2, { tipo: "armaduraContra", contra: ["hemorragia"], valor: 2 }, "2 pontos de armadura contra hemorragia até o fim da cena; só uma vez por cena.");
  remedio("betabloqueador", "Betabloqueador", 2, { tipo: "armaduraContra", contra: ["emocional"], valor: 2 }, "2 pontos de armadura contra dano emocional até o fim da cena; só uma vez por cena.");
  remedio("cicatrizante", "Cicatrizante", 2, { tipo: "cura", recurso: "pv", dados: [2, 4] }, "Recupera 2d4 PV.");
  remedio("coagulante", "Coagulante", 1, { tipo: "semAumentoLesao" }, "Evita o próximo aumento da DT do teste de lesão nesta cena.");
  remedio("estimulante", "Estimulante", 2, { tipo: "cura", recurso: "pd", dados: [2, 4] }, "Recupera 2d4 PD.");

  function geral(id, nome, preco, espacos, extra) { it(id, "geral", nome, preco, espacos, Object.assign({ tipo: "item" }, extra)); }
  geral("binoculos", "Binóculos", 1, 1, { dadoEm: { pericia: "percepcao", faces: 8, quando: "à distância" }, texto: "+d8 em Percepção para ver ao longe." });
  geral("celular", "Celular", 2, 1, { texto: "Ligação, internet e uma luz fraca: a escuridão vira penumbra, e a penumbra some." });
  geral("corda", "Corda", 1, 1, { dadoEm: { pericia: "atletismo", faces: 6, quando: "para descer" }, texto: "+d6 em Atletismo para descer. Rompe com DT 13 ou 2 de corte." });
  geral("decodificador", "Decodificador", 2, 1, { ferramenta: "decodificador", texto: "Para desabilitar dispositivos sem −2 passos." });
  geral("estojo_disfarces", "Estojo de disfarces", 2, 1, { ferramenta: "estojo_disfarces", texto: "Para se disfarçar sem −2 passos." });
  geral("gazua", "Gazua", 1, 1, { ferramenta: "gazua", texto: "Para destrancar sem −2 passos." });
  geral("kit_primeiros_socorros", "Kit de primeiros socorros", 1, 1, { dadoEm: { pericia: "medicina", faces: 6, quando: "em primeiros socorros", acabaNoUm: true }, texto: "+d6 em primeiros socorros; se esse dado der 1, o kit acaba." });
  geral("lanterna", "Lanterna", 1, 1, { texto: "Ignora a escuridão à frente enquanto empunhada." });
  geral("maleta_medicamentos", "Maleta de medicamentos", 2, 1, { ferramenta: "maleta_medicamentos", texto: "Para usar Medicina sem −2 passos." });
  geral("notebook", "Notebook", 2, 1, { bonus: { tecnologia: 1 }, texto: "+1 em Tecnologia." });

  function paranormal(id, nome, elemento, uso, texto) { it(id, "paranormal", nome, 3, 1, { tipo: "item", elemento: elemento, consumivel: id, uso: uso, texto: texto }); }
  paranormal("armadilha_presas", "Armadilha de presas rubras", "Sangue", { tipo: "narrativa" }, "Uma ação para armar e esconder. Quem dispara fica agarrado, com 1d6 de perfuração e 1d6 de hemorragia por rodada até o fim da cena. Notar: Percepção DT 12. Quebrar: DT 7, RD 5, 5 PV.");
  paranormal("bola_pem", "Bola de PEM", "Energia", { tipo: "narrativa" }, "Por 1d4 rodadas, 2d4 de eletricidade em alcance curto e eletrônicos desligados.");
  paranormal("fio_espiralado", "Fio espiralado", "Morte", { tipo: "narrativa" }, "Quem cruza o fio fica atordoado por 1 rodada. Notar: Percepção DT 12.");
  paranormal("mascara_espelhada", "Máscara espelhada", "Conhecimento", { tipo: "narrativa" }, "Vestida, −2 em Percepção. Como reação, interrompe um ataque ou efeito contra você e se quebra.");

  function ordo(ferramenta, nome, espacos, extra) { it("ordo_" + ferramenta, "ordo", nome, 2, espacos, Object.assign({ tipo: "item", ferramentaOrdo: ferramenta, texto: C.FERRAMENTAS[ferramenta] ? C.FERRAMENTAS[ferramenta].texto : "" }, extra || {})); }
  ordo("camera", "Câmera modificada", 1);
  ordo("compendium", "Compêndio da Ordem", 1);
  ordo("laboratorio", "Laboratório portátil", 2);
  ordo("uv", "Lanterna ultravioleta", 1, { cargas: 3 });
  ordo("laser", "Laser de varredura", 2);
  ordo("infravermelho", "Leitor infravermelho", 1);
  ordo("emf", "Medidor EMF", 1);
  ordo("po", "Pó revelador", 1, { cargas: 5 });
  ordo("radio", "Rádio modificado", 1);
  ordo("termometro", "Termômetro diferencial", 1);

  var GRUPOS_ARSENAL = { arma: "Armas", municao: "Munição", vestuario: "Vestuário", medicamento: "Medicamentos", geral: "Itens gerais", paranormal: "Itens paranormais", ordo: "Ferramentas da Ordo Realitas" };
  function equipamento(id) { return ARSENAL.filter(function (x) { return x.id === id; })[0] || null; }
  /* Uma linha com o que o item faz (compra, catálogo). */
  function resumoDoItem(x) {
    var l = [];
    if (x.tipo === "arma") l.push(TREINOS[x.treino].nome + (x.dano === null ? "" : ", dano RA" + (x.dano ? "+" + x.dano : "") + " de " + TIPOS_DANO[x.tipoDano].toLowerCase()) + ", " + x.maos + (x.maos > 1 ? " mãos" : " mão") + (x.props && x.props.length ? "; " + x.props.map(function (p) { return PROPRIEDADES[p].nome.toLowerCase(); }).join(", ") : ""));
    if (x.texto) l.push(x.texto);
    return l.join(". ");
  }
  /* O item da ficha a partir do catálogo: guarda os números de hoje, para
     a ficha continuar inteira se o catálogo mudar. */
  function itemDoCatalogo(id) {
    var e = equipamento(id);
    if (!e) return null;
    var o = { catalogo: e.id, nome: e.nome, tipo: e.tipo === "arma" ? "arma" : "item", preco: e.preco, espacos: e.espacos, quantidade: 1, descricao: e.texto || "" };
    ["alcance", "dano", "treino", "maos", "tipoDano", "consumivel", "armadura", "contra", "contraFogo", "capacidade", "elemento", "ferramenta", "ferramentaOrdo", "vestivel", "passoCurto"].forEach(function (k) { if (e[k] !== undefined && e[k] !== null) o[k] = e[k]; });
    if (e.props) o.props = e.props.slice();
    if (e.efeitos) o.efeitos = e.efeitos.slice();
    if (e.bonus) o.bonus = Object.assign({}, e.bonus);
    if (e.dadoEm) o.dadoEm = Object.assign({}, e.dadoEm);
    if (e.municao) o.municao = { tipo: e.municao.tipo, capacidade: e.municao.capacidade, atual: e.municao.capacidade };
    if (e.unidades) { o.cargas = { max: e.unidades, atual: e.unidades }; o.municaoDe = e.id; }
    else if (e.cargas) o.cargas = { max: e.cargas, atual: e.cargas };
    if (e.dano === null) o.semDano = true;
    if (e.atordoa) o.atordoa = Object.assign({}, e.atordoa);
    return o;
  }

  /* ---------------------------------------------------------------
     CONDIÇÕES (Gamma pp. 61–62). `ataque`: passos em testes de ataque;
     `pericias`: passos por perícia; `atributo`: passos num atributo
     escolhido; `contra`: o que ataca a pessoa ganha.
     --------------------------------------------------------------- */
  var CONDICOES = {
    agarrado: { nome: "Agarrado", tipo: "Movimento", ataque: -1, semMover: true, texto: "Não se movimenta; −1 passo em ataques; só ataca com armas pequenas." },
    alquebrado: { nome: "Alquebrado", texto: "Cada perda de PD custa 1 PD a mais." },
    atordoado: { nome: "Atordoado", semAcao: true, texto: "Não faz ações." },
    caido: { nome: "Caído", estado: true, texto: "−1 passo em ataques corpo a corpo; quem ataca você corpo a corpo ganha +1 passo." },
    cego: { nome: "Cego", ataque: -2, pericias: { acrobacia: -2, atletismo: -2, percepcao: -2 }, texto: "−2 passos em ataques, Acrobacia, Atletismo e Percepção." },
    confuso: { nome: "Confuso", tipo: "Mental", texto: "No início de cada rodada, um d6 decide a ação." },
    debilitado: { nome: "Debilitado", atributo: -2, texto: "Um atributo cai dois passos." },
    distraido: { nome: "Distraído", tipo: "Mental", semAcao: true, pericias: { percepcao: -2 }, texto: "Não age e tem −2 passos em Percepção até alguém agir contra você ou a distração sumir." },
    doente: { nome: "Doente", tipo: "Metabolismo", texto: "O efeito é o da doença." },
    dominado: { nome: "Dominado", texto: "Quem causou a condição dita as ações." },
    enfraquecido: { nome: "Enfraquecido", atributo: -1, texto: "Um atributo cai um passo; de novo no mesmo atributo, fica debilitado." },
    envenenado: { nome: "Envenenado", tipo: "Metabolismo", texto: "O efeito é o do veneno." },
    exausto: { nome: "Exausto", tipo: "Metabolismo", fixo: { atributo: "fisico", n: -2 }, folego: "zero", texto: "Físico debilitado e nenhum dado de fôlego; de novo, fica inconsciente." },
    fatigado: { nome: "Fatigado", tipo: "Metabolismo", fixo: { atributo: "fisico", n: -1 }, folego: -2, texto: "Físico enfraquecido e −2 dados de fôlego; de novo, fica exausto." },
    fustigado: { nome: "Fustigado", porRodada: { dados: [1, 6] }, texto: "1d6 de dano no fim de cada rodada (ou o que o efeito disser)." },
    inconsciente: { nome: "Inconsciente", estado: true, semAcao: true, texto: "Caído, indefeso e sem ações; a 0 PV, acorda ao recuperar 1 PV." },
    indefeso: { nome: "Indefeso", contra: { faces: 10 }, texto: "Ataques contra você ganham +d10." },
    influenciado: { nome: "Influenciado", texto: "Vê a fonte com bons olhos: disposição melhora duas categorias." },
    invisivel: { nome: "Invisível", contra: { passos: -2 }, texto: "Os outros têm −2 passos em ataques e em Percepção contra você." },
    lento: { nome: "Lento", tipo: "Movimento", pericias: { acrobacia: -2, atletismo: -2, luta: -2 }, texto: "−2 passos em Acrobacia, Atletismo e Luta." },
    moribundo: { nome: "Moribundo", estado: true, texto: "Teste de lesão no fim de cada rodada." },
    ofuscado: { nome: "Ofuscado", tipo: "Sentidos", ataque: -1, pericias: { percepcao: -1 }, texto: "−1 passo em ataques e Percepção." },
    paralisado: { nome: "Paralisado", tipo: "Movimento", semAcao: true, contra: { faces: 10 }, texto: "Indefeso; só ações puramente mentais." },
    surdo: { nome: "Surdo", tipo: "Sentidos", pericias: { percepcao: -2 }, texto: "−2 passos em Percepção." },
  };
  var CONFUSAO = {
    1: "Fica parado, murmurando sem sentido.", 2: "Gasta a ação ajudando um inimigo ou, sem inimigos, atrapalhando um aliado.",
    3: "Derruba um item empunhado, vestido ou carregado, nessa ordem.", 4: "Move-se numa direção aleatória.",
    5: "Ataca um ser próximo sorteado (sozinho, a si mesmo).", 6: "A condição termina; age normalmente.",
  };

  /* ---------------------------------------------------------------
     CENAS (Gamma pp. 63–81)
     --------------------------------------------------------------- */
  var TIPOS_CENA = {
    ambientacao: { nome: "Ambientação", texto: "Apresenta lugar, pessoa ou situação, sem desafio." },
    conflito: { nome: "Conflito", texto: "Um desafio físico, mental ou social." },
    interludio: { nome: "Interlúdio", texto: "Pausa curta: descansar, comprar, se preparar." },
    hiato: { nome: "Hiato", texto: "Pausa longa entre missões." },
  };
  /* Dano emocional por rodada (p. 74). Na 3ª do ambiente abominável o
     arquivo traz um "10" sem o desenho do dado: lido como 1d10. */
  function lin(valores) { return valores.map(function (v, i) { return { de: i + 1, ate: i === 4 ? 0 : i + 1, pd: v }; }).filter(function (x) { return x.pd; }); }
  var SOBRECARGA_AMBIENTES = {
    normal: { nome: "Normal", exemplo: "escritório, laboratório", linhas: lin(["", "", "", "1", "1d4"]) },
    desagradavel: { nome: "Desagradável", exemplo: "beco, açougue", linhas: lin(["", "", "1", "1d4", "1d6"]) },
    perturbador: { nome: "Perturbador", exemplo: "esgoto, necrotério", linhas: lin(["", "1", "1d4", "1d6", "2d4"]) },
    abominavel: { nome: "Abominável", exemplo: "massacre, Membrana frágil", linhas: lin(["1d4", "1d6", "1d10", "2d4", "2d8"]) },
  };
  /* Objetos (p. 69). `dt` null: em alcance curto, acerta sempre. */
  var OBJETOS = [
    { id: "minusculo", nome: "Minúsculo", exemplo: "celular, corda, livro", dt: 10, rd: 0, pv: 2 },
    { id: "minusculoR", nome: "Minúsculo resistente", exemplo: "estatueta, revólver", dt: 10, rd: 5, pv: 5 },
    { id: "pequeno", nome: "Pequeno", exemplo: "cadeira, caixote", dt: 10, rd: 0, pv: 10 },
    { id: "pequenoR", nome: "Pequeno resistente", exemplo: "cofre de hotel, espada", dt: 10, rd: 5, pv: 10 },
    { id: "medio", nome: "Médio", exemplo: "porta de madeira", dt: 7, rd: 5, pv: 20 },
    { id: "medioR", nome: "Médio resistente", exemplo: "porta de ferro, moto", dt: 7, rd: 10, pv: 20 },
    { id: "grande", nome: "Grande", exemplo: "portão de madeira", dt: 7, rd: 5, pv: 50 },
    { id: "grandeR", nome: "Grande resistente", exemplo: "portão de ferro, carro", dt: 7, rd: 10, pv: 50 },
    { id: "enorme", nome: "Enorme", exemplo: "casebre", dt: null, rd: 5, pv: 100 },
    { id: "enormeR", nome: "Enorme resistente", exemplo: "van", dt: null, rd: 10, pv: 100 },
    { id: "colossal", nome: "Colossal", exemplo: "celeiro", dt: null, rd: 5, pv: 200 },
    { id: "colossalR", nome: "Colossal resistente", exemplo: "ônibus", dt: null, rd: 10, pv: 200 },
  ];
  /* Situações de ataque (pp. 53, 68 e 69): passo ou DT. */
  var SITUACOES_ATAQUE = {
    vantagem: { nome: "Vantagem tática", passos: 1 },
    ocultacaoLeve: { nome: "Alvo em ocultação leve", passos: -1 },
    ocultacaoTotal: { nome: "Alvo em ocultação total", passos: -2 },
    coberturaLeve: { nome: "Alvo com cobertura leve", dt: 3 },
    coberturaTotal: { nome: "Alvo com cobertura total", impede: true },
  };
  /* Terrenos da perseguição (p. 80). */
  var TERRENOS = [
    { dt: 7, nome: "Propício", exemplo: "pista de atletismo" }, { dt: 10, nome: "Comum", exemplo: "rua, campo aberto" },
    { dt: 13, nome: "Adverso", exemplo: "rua esburacada, mata" }, { dt: 16, nome: "Muito adverso", exemplo: "ruínas, montanha" },
  ];
  /* Hack técnico (p. 79): quantos dados a segurança pede. */
  var SEGURANCA = { baixa: { nome: "Baixa", dados: 4, exemplo: "computador doméstico" }, media: { nome: "Média", dados: 5, exemplo: "rede pequena" }, alta: { nome: "Alta", dados: 6, exemplo: "rede corporativa grande" }, muitoAlta: { nome: "Muito alta", dados: 7, exemplo: "inteligência ou alto comando" } };
  /* Quem procura no esconderijo (p. 72), a partir da Percepção (P) do
     algoz: `passos` sobem o dado e `n` é quantos rola. */
  var ALGOZ = {
    1: { tipo: "numeros", texto: "O Mestre diz dois números; saem os dados de esconderijo com eles." },
    2: { tipo: "sopro", texto: "O algoz chega muito perto de um personagem: ficar parado custa 2d6 PD; sair do lugar deixa só um dado (com um só, é encontrado)." },
    3: { tipo: "todos", passos: 2, n: 1, texto: "Procura todos: Percepção +2 passos." },
    4: { tipo: "todos", passos: 1, n: 2, texto: "Procura todos: Percepção +1 passo e um dado a mais." },
    5: { tipo: "todos", passos: 0, n: 3, texto: "Procura todos: Percepção com dois dados a mais." },
    6: { tipo: "todos", passos: 1, n: 1, texto: "Procura todos: Percepção +1 passo." },
    7: { tipo: "todos", passos: 0, n: 2, texto: "Procura todos: Percepção com um dado a mais." },
    8: { tipo: "um", porMaior: { 12: { passos: 3, n: 1 }, 10: { passos: 2, n: 2 }, 0: { passos: 1, n: 3 } }, texto: "Procura um personagem a fundo, conforme o maior dado de esconderijo dele." },
    9: { tipo: "um", porMaior: { 12: { passos: 2, n: 1 }, 10: { passos: 1, n: 2 }, 0: { passos: 0, n: 3 } }, texto: "Procura um personagem, conforme o maior dado de esconderijo dele." },
    10: { tipo: "nada", texto: "Ninguém é procurado nesta rodada." },
  };

  /* ---------------------------------------------------------------
     COMPÊNDIO — sinais gerais de cada elemento nas ferramentas. É o que
     o livro de campo diz a quem consulta; o que cada ponto da cena
     mostra continua com o Mestre.
     --------------------------------------------------------------- */
  var COMPENDIO = {
    sangue: { nome: "Sangue", sinais: { termometro: "Mais quente que o ambiente.", po: "Ondas e contornos irregulares; fica úmido e avermelhado.", uv: "Sem reação.", infravermelho: "Fluxos quentes, vultos em movimento violento.", emf: "Sem reação.", radio: "Sem reação.", laboratorio: "Resíduo que devora a si mesmo, parece se mover; avermelhado.", camera: "Sem reação." } },
    morte: { nome: "Morte", sinais: { termometro: "Mais frio que o ambiente.", po: "Ondas e espirais escuras ou acinzentadas.", uv: "O resíduo se afasta da luz.", infravermelho: "Silhuetas frias repetindo o mesmo gesto.", emf: "Um dos padrões do elemento.", radio: "Vozes fora do tempo, com eco.", laboratorio: "Escuro, sem lógica, velho demais.", camera: "Vultos cinzentos, imagem sem cor, ruído." } },
    conhecimento: { nome: "Conhecimento", sinais: { termometro: "Igual ao ambiente.", po: "Linhas e formas geométricas; escrita escondida e sigilos.", uv: "Revela marcas invisíveis.", infravermelho: "Silhuetas imóveis.", emf: "Um dos padrões do elemento.", radio: "Ecos de palavras e segredos sussurrados.", laboratorio: "Sem reação.", camera: "Objetos que somem ou surgem, letras, números, sombras longas." } },
    energia: { nome: "Energia", sinais: { termometro: "Muito quente ou muito frio, variando.", po: "Sem reação.", uv: "A própria luz falha ou muda.", infravermelho: "Leituras caóticas e contraditórias.", emf: "Um dos padrões do elemento.", radio: "Ruído, liga e desliga, frequências insuportáveis.", laboratorio: "Só um laboratório completo identifica.", camera: "Imagem danificada, vultos coloridos, luz sem origem." } },
    medo: { nome: "Medo", sinais: { termometro: "Qualquer leitura.", po: "Qualquer reação.", uv: "Qualquer reação.", infravermelho: "Qualquer leitura.", emf: "Qualquer padrão.", radio: "Qualquer coisa.", laboratorio: "Qualquer resultado.", camera: "Qualquer imagem." } },
  };
  var RELATORIO = [
    { id: "comportamento", nome: "Comportamento" }, { id: "taticas", nome: "Táticas" }, { id: "vulnerabilidades", nome: "Vulnerabilidades" },
    { id: "elementos", nome: "Elementos identificados" }, { id: "pistas", nome: "Pistas" }, { id: "anotacoes", nome: "Anotações" },
  ];

  /* ---------------------------------------------------------------
     HABILIDADES DAS FICHAS PRONTAS (nível 6) que não vêm da vocação
     --------------------------------------------------------------- */
  function hab(id, d) { d.fonte = "gammaExtras"; C.HABILIDADES[id] = d; }
  hab("obcecado_detalhes", { nome: "Obcecado por Detalhes", ficha: "Antônio",
    texto: "+1 em testes para examinar; Inspecionar sobe um passo (já anotado na ficha).", motor: { tipo: "bonusExaminar", valor: 1 } });
  hab("sexto_sentido", { nome: "Sexto Sentido", ficha: "Val",
    texto: "Uma vez por cena, gaste 3 PD e teste Intuição (DT 10): passando, o Mestre dá uma dica do perigo ou você ganha um d10 para usar até o fim da cena.", motor: { tipo: "sextoSentido", pd: 3, dt: 10, faces: 10, limite: "cena" } });
  hab("socorrista", { nome: "Socorrista", ficha: "Val",
    texto: "Uma ação e 2 PD: teste de Medicina (DT 10) num aliado em alcance curto; passando, cura PV iguais à RA. Uma vez por cena em cada alvo, que fica sem agir na rodada.", motor: { tipo: "curaPorTeste", pd: 2, dt: 10, pericia: "medicina", limite: "porAlvoCena", perdeAcao: true } });

  /* ---------------------------------------------------------------
     AS CINCO FICHAS PRONTAS (nível 6)
     Homônimas das do Alpha: a origem aparece no nome da escolha. PV e
     PD são os impressos; a natureza é lida deles (nível 6 da tabela da
     p. 110 bate exatamente em todas).
     --------------------------------------------------------------- */
  var ORDEM_G = { fisico: ["acrobacia", "atletismo", "crime", "furtividade", "luta", "pontaria", "vigor"], mente: ["pesquisar", "maquinas", "medicina", "ocultismo", "percepcao", "sobrevivencia", "tecnologia"], emocao: ["persuasao", "disciplina", "enganacao", "intimidar", "intuicao"] };
  function per(f, m, e, aptidoes) {
    var l = [];
    function junta(g, v) { ORDEM_G[g].forEach(function (k, i) { l.push({ chave: k, especializacao: "", dado: v[i] }); }); }
    junta("fisico", f); junta("mente", m); junta("emocao", e);
    chaves(aptidoes || {}).forEach(function (a) { l.push({ chave: "aptidao", especializacao: a, dado: aptidoes[a] }); });
    return l;
  }
  var ROTULO_GRAU = ["Neutro", "Respeito", "Amizade", "Grande afeição"];
  function rels(o) { return chaves(o).map(function (n) { return { nome: n, rotulo: ROTULO_GRAU[o[n]], descricao: "", grau: o[n] }; }); }
  function pronta(d) {
    return Object.assign({ perfilRegras: "gamma-contemporaneo", fonte: "gammaExtras", pagina: null, ocupacao: "", nivel: 6, itens: [], riqueza: 0, proficiencias: ["historica", "tatica"], progressao: "gamma" }, d);
  }
  var PRESETS_GAMMA = [
    pronta({ id: "raven_gamma", nome: "Raven", perfil: "executor", vocacao: { id: "focado", escolhas: { atributo: "fisico" } }, natureza: "equilibrada",
      atributos: { fisico: 10, mente: 8, emocao: 6 }, pv: 28, pd: 24, pericias: per([4, 8, 4, 4, 6, 10, 10], [4, 10, 4, 4, 8, 8, 4], [4, 6, 4, 6, 4], { "Tática": 10 }),
      habilidades: [{ id: "impeto" }, { id: "voc_focado", param: { atributo: "fisico" } }, { id: "estoico" }, { id: "para_bellum" }],
      relacoes: rels({ Heitor: 3, "Antônio": 2, Val: 1, Amanda: 0 }), idade: 29, resumo: "Ex-militar e piloto; encara o perigo de frente.", imagem: "raven" }),
    pronta({ id: "heitor_gamma", nome: "Heitor", perfil: "executor", vocacao: { id: "marcial", escolhas: { proficiencia: "tatica" } }, natureza: "fisica",
      atributos: { fisico: 10, mente: 6, emocao: 8 }, pv: 34, pd: 20, pericias: per([4, 10, 4, 4, 10, 8, 8], [6, 4, 4, 4, 10, 4, 4], [4, 6, 4, 6, 4], { "Tática": 8 }),
      habilidades: [{ id: "impeto", param: C.HABILIDADES_LEGADAS.impeto_alpha5.param, texto: C.HABILIDADES_LEGADAS.impeto_alpha5.textoAtual }, { id: "voc_marcial", param: { proficiencia: "tatica" } }, { id: "incansavel" }, { id: "linha_de_tiro", param: { pd: 2, faces: 10 } }],
      relacoes: rels({ Raven: 3, Val: 2, Amanda: 1, "Antônio": 0 }), idade: 31, resumo: "Ex-policial; primeiro a entrar, último a sair.", imagem: "heitor" }),
    pronta({ id: "amanda_gamma", nome: "Amanda", perfil: "analista", vocacao: { id: "observador", escolhas: {} }, natureza: "equilibrada",
      atributos: { fisico: 8, mente: 8, emocao: 8 }, pv: 26, pd: 26, pericias: per([4, 4, 6, 4, 4, 4, 4], [10, 6, 6, 4, 10, 4, 10], [4, 6, 6, 4, 8], { Burocracia: 8, Exatas: 8 }),
      habilidades: [{ id: "avaliacao" }, { id: "voc_observador" }, { id: "foco_mental", param: { pd: 4, faces: 8 } }, { id: "olhar_infalivel" }],
      relacoes: rels({ Val: 3, "Antônio": 2, Heitor: 1, Raven: 0 }), idade: 25, resumo: "Perita criminal cética e minuciosa.", imagem: "amanda" }),
    pronta({ id: "antonio_gamma", nome: "Antônio", perfil: "analista", vocacao: { id: "mentor", escolhas: {} }, natureza: "equilibrada",
      atributos: { fisico: 6, mente: 12, emocao: 6 }, pv: 24, pd: 24, pericias: per([4, 4, 8, 6, 4, 6, 4], [8, 4, 4, 10, 8, 4, 6], [4, 10, 8, 4, 8], { Burocracia: 8, Humanas: 10 }),
      habilidades: [{ id: "avaliacao" }, { id: "voc_mentor" }, { id: "amor_descoberta" }, { id: "obcecado_detalhes" }],
      relacoes: rels({ Raven: 3, Amanda: 2, Val: 1, Heitor: 0 }), idade: 60, resumo: "Pesquisador veterano do paranormal.", imagem: "antonio" }),
    pronta({ id: "val_gamma", nome: "Val", perfil: "vigilante", vocacao: { id: "curandeiro", escolhas: {} }, natureza: "emocional",
      atributos: { fisico: 6, mente: 10, emocao: 8 }, pv: 18, pd: 32, pericias: per([4, 4, 4, 4, 4, 10, 4], [6, 4, 10, 8, 6, 4, 10], [8, 10, 6, 4, 8], { Exatas: 10 }),
      habilidades: [{ id: "prontidao" }, { id: "voc_curandeiro" }, { id: "sexto_sentido" }, { id: "socorrista" }],
      relacoes: rels({ Amanda: 3, Heitor: 2, "Antônio": 1, Raven: 0 }), idade: 28, resumo: "Estudante de medicina que cuida de todo mundo.", imagem: "val" }),
  ];
  PRESETS_GAMMA.slice().reverse().forEach(function (p) { C.PRESETS.unshift(p); });
  /* Os modelos de antes continuam disponíveis, como históricos. */
  function presetHistorico(p) { return !!p && p.perfilRegras !== "gamma-contemporaneo"; }

  /* ---------------------------------------------------------------
     VOCAÇÃO HOMEBREW (chave hbo2v-…) e ocupação com os números da
     criação rápida. O efeito é sempre um dos do catálogo.
     --------------------------------------------------------------- */
  var PADRAO_V = /^hbo2v-[a-z0-9-]{3,30}$/;
  function ehVocacaoHomebrew(k) { return PADRAO_V.test(String(k || "")); }
  function registrarVocacao(def) {
    if (!def || !ehVocacaoHomebrew(def.id)) return null;
    var i = VOCACOES.map(function (v) { return v.id; }).indexOf(def.id);
    if (i >= 0) VOCACOES[i] = def; else VOCACOES.push(def);
    return def;
  }

  Object.assign(C, {
    ORDEM_PATAMARES: ORDEM_PATAMARES, patamarDoNivel: patamarDoNivel, indiceDoPatamar: indiceDoPatamar,
    NATUREZAS: NATUREZAS, ORDEM_NATUREZAS: ORDEM_NATUREZAS, NIVEIS: NIVEIS, NIVEL_MAXIMO: NIVEL_MAXIMO, PASSOS_TREINO: PASSOS_TREINO, passosDaMente: passosDaMente, LACUNA: LACUNA,
    PERICIAS_GAMMA: PERICIAS_GAMMA, PERICIAS_HISTORICAS: PERICIAS_HISTORICAS, USOS_DE_PERICIA: USOS_DE_PERICIA,
    DIFICULDADES: DIFICULDADES, DT_COMUM: DT_COMUM, ESTENDIDO: ESTENDIDO, LIMITES: LIMITES,
    VOCACOES: VOCACOES, vocacao: vocacao, OCUPACOES_GAMMA: OCUPACOES_GAMMA, ocupacoesGamma: ocupacoesGamma, CONCEITOS: CONCEITOS,
    INFINITO: INFINITO, PRECOS: PRECOS, RIQUEZAS: RIQUEZAS, RIQUEZA_INICIAL: RIQUEZA_INICIAL,
    TREINOS: TREINOS, PROPRIEDADES: PROPRIEDADES, TIPOS_DANO: TIPOS_DANO, MUNICOES: MUNICOES,
    ARSENAL: ARSENAL, GRUPOS_ARSENAL: GRUPOS_ARSENAL, equipamento: equipamento, itemDoCatalogo: itemDoCatalogo,
    CONDICOES: CONDICOES, CONFUSAO: CONFUSAO, TIPOS_CENA: TIPOS_CENA, SOBRECARGA_AMBIENTES: SOBRECARGA_AMBIENTES, OBJETOS: OBJETOS, SITUACOES_ATAQUE: SITUACOES_ATAQUE,
    TERRENOS: TERRENOS, SEGURANCA: SEGURANCA, ALGOZ: ALGOZ, COMPENDIO: COMPENDIO, RELATORIO: RELATORIO,
    presetHistorico: presetHistorico, resumoDoItem: resumoDoItem, ehVocacaoHomebrew: ehVocacaoHomebrew, registrarVocacao: registrarVocacao,
  });
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/gamma.js */

/* >>> js/ordem2/regras.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · a ficha
   ---------------------------------------------------------------------
   O bloco `ficha.ordem2`. Separado de propósito:

     base        os DADOS-BASE: atributos e perícias como estão na ficha
     efeitos     o que muda temporariamente (passos de Ímpeto, falha
                 crítica, contusão…), com expiração — nunca reescreve a base
     recursos    PV e PD (máximo impresso/decidido e atual), dano não letal
                 anotado à parte, pontos de armadura gastos
     estado      condições, lesões, traumas, pavor, contadores de cena,
                 testes pendentes, reservas de dados, usos
     procedencia de onde a ficha veio (preset, página, versão dos dados)
     escolhas    o que a criação distribuiu
     progressao  "gamma": o patamar vem do nível (Gamma p. 106); vazio:
                 ficha antiga, com o patamar que a pessoa informou

   PV e PD de uma ficha pronta são os IMPRESSOS. O que a vocação e o
   patamar dão (PV, PD, dados, pontos de relação) é CALCULADO na leitura
   e nunca somado em `recursos` ou em `base`: mudar de nível, de vocação
   ou normalizar de novo não acumula nada.

   v9.4: UMA regra (K().REGRAS, gravada em `regras`/`versaoRegras`); a
   ambientação (contemporâneo | vigília) só muda sugestões. Fichas antigas
   com `perfilRegras` migram aqui (normalizar), de forma repetível.
   (Histórico:) O perfil de regras (`alpha-contemporaneo` | `beta-vigilia`) era fixo
   na ficha; a campanha tem o dela, e a tela avisa quando divergem.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }

  var VERSAO = 1;
  var MAX_OPS = 120;

  function texto(v, max) { return String(v === undefined || v === null ? "" : v).slice(0, max || 400); }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function inteiro(v, min, max, padrao) {
    var n = Math.floor(Number(v));
    if (!isFinite(n)) n = padrao === undefined ? 0 : padrao;
    if (min !== undefined && n < min) n = min;
    if (max !== undefined && n > max) n = max;
    return n;
  }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  /* Ids: o mesmo bloco roda no navegador e no Apps Script. */
  function novoId() {
    if (global.RAMAUtil && global.RAMAUtil.uuid) return global.RAMAUtil.uuid();
    if (typeof Utilities !== "undefined" && Utilities.getUuid) return Utilities.getUuid();
    return "o2-" + Date.now().toString(36) + "-" + Math.floor(Math.random() * 1e9).toString(36);
  }

  var FACES = [4, 6, 8, 10, 12, 20];
  function faces(v, padrao) {
    var n = inteiro(v, 0, 20, padrao || 4);
    return FACES.indexOf(n) >= 0 ? n : (padrao || 4);
  }
  /* v9.4: a ambientação (ou um perfil antigo, que vira a ambientação dele). */
  function ambValida(a) { return K().ambientacaoValida(a); }

  /* ---------------------------------------------------------------
     O VAZIO E A NORMALIZAÇÃO
     --------------------------------------------------------------- */
  function periciasBase() {
    return K().listaDePericias().map(function (p) { return { id: novoId(), chave: p.chave, especializacao: "", dado: 4, rotuloImpresso: "", atributoImpresso: "", origens: [] }; });
  }

  /* `ambientacao`: "contemporaneo" (padrão) ou "vigilia"; um perfil antigo
     ("alpha-contemporaneo"/"beta-vigilia") é aceito e vira a ambientação
     dele. A REGRA é uma só (K().REGRAS), registrada na ficha. */
  function fichaVazia(ambientacao) {
    var amb = ambValida(ambientacao);
    return {
      versao: VERSAO,
      regras: K().REGRAS.id, versaoRegras: K().REGRAS.versao,
      ambientacao: amb,
      migracao: null,
      modoCriacao: "livre",
      procedencia: null,
      escolhas: null,
      perfil: "",
      vocacao: { id: "", nome: "", personalizada: false, escolhas: {} },
      ocupacao: { id: "", nome: "", personalizada: false },
      conceito: "",
      natureza: "",
      especializacao: "",
      progressao: "",
      nivel: 1,
      patamar: "",
      idade: "",
      resumo: "",
      historia: "",
      aparencia: "",
      base: { atributos: { fisico: 6, mente: 6, emocao: 6 }, pericias: periciasBase() },
      recursos: { pv: { max: 16, atual: 16 }, pd: { max: 12, atual: 12 }, naoLetal: 0, armaduraGasta: 0, pvTemp: 0, pdTemp: 0 },
      habilidades: [],
      proficiencias: [],
      riqueza: { categoria: 0, perdidos: [0, 0, 0, 0, 0, 0] },
      itens: [],
      relacoes: [],
      efeitos: [],
      estado: estadoVazio(),
      historico: [],
      local: null,
      operacoes: [],
      /* v9.2: registros de evolução (separados dos impressos) e o bloco
         paranormal experimental (rituais conhecidos, em andamento, ativos). */
      evolucao: { nex: "", pendente: null, registros: [], lacunas: [], retroDispensado: 0 },
      paranormal: { rituais: [], emAndamento: null, ativos: [], historico: [] },
    };
  }

  function estadoVazio() {
    return {
      inconsciente: false, moribundo: false, caido: false, morto: false, colapso: false,
      morteLenta: false, morteLentaRodada: null,
      lesoes: [], traumas: [],
      condicoes: [],
      armaduraTemp: [],
      semAumentoLesao: false,
      pavor: 0,
      testesLesao: 0, testesTrauma: 0,
      pendentes: [],
      reservas: [],
      acaoExtra: 0, perdeAcao: 0, /* 2: perde na próxima rodada; 1: nesta */
      usos: {},
      missaoLocal: 1,
    };
  }

  /* Aliases (v9.4): Bruxaria → Ocultismo, Inspecionar → `pesquisar`,
     Carisma → `persuasao`, Ofício → `metalurgia`. Quando a chave muda por alias, a de origem
     fica em `origens` — os ganhos de evolução antigos apontam para ela.
     `origens[0]` é o caminho principal (o dado dele é `dado`); os outros
     guardam o próprio dado impresso (ficha que tinha Pesquisar E
     Inspecionar: uma perícia só, com as duas origens). */
  var ROTULO_DE_ALIAS = { inspecionar: "Inspecionar", carisma: "Carisma", bruxaria: "Bruxaria", oficio: "Ofício", "ofício": "Ofício" };
  function normalizarPericia(x) {
    var p = obj(x);
    var original = texto(p.chave, 40).toLowerCase();
    var chave = K().chaveDePericia(original);
    if (!chave) return null;
    var dado = faces(p.dado, 4);
    var origens = lista(p.origens).map(function (o) { var q = obj(o); var c = texto(q.chave, 40).toLowerCase(); return c ? { chave: c, dado: faces(q.dado, 4) } : null; }).filter(Boolean).slice(0, 4);
    if (!origens.length && original !== chave) origens = [{ chave: original, dado: dado }];
    if (origens.length) origens[0].dado = dado;
    return {
      id: texto(p.id, 80) || novoId(),
      chave: chave,
      especializacao: texto(p.especializacao, 40),
      dado: dado,
      rotuloImpresso: texto(p.rotuloImpresso, 60) || (original !== chave && ROTULO_DE_ALIAS[original] ? ROTULO_DE_ALIAS[original] : ""),
      atributoImpresso: texto(p.atributoImpresso, 20),
      origens: origens,
    };
  }
  /* Junta as perícias de uma ficha num caminho só: aliases que colidem
     viram UMA perícia (o maior dado impresso é o principal; as origens
     ficam), sem somar passos. Toda perícia da lista única existe (as que
     faltam entram destreinadas, d4, com id fixo — sem reabrir a criação). */
  function unirPericias(brutas, avisos) {
    var l = [], porChave = {};
    lista(brutas).forEach(function (x) {
      var q = normalizarPericia(x);
      if (!q) return;
      var k = q.chave + (q.chave === "aptidao" ? ":" + q.especializacao.toLowerCase() : "");
      var ja = porChave[k];
      if (avisos && q.origens.length && q.origens[0].chave !== q.chave && (ROTULO_DE_ALIAS[q.origens[0].chave] || q.origens[0].chave) !== K().nomeDaPericia(null, q.chave)) { var t = (ROTULO_DE_ALIAS[q.origens[0].chave] || q.origens[0].chave) + " agora se chama " + K().nomeDaPericia(null, q.chave) + " (a mesma perícia; o valor e os ganhos ficam)."; if (avisos.indexOf(t) < 0) avisos.push(t); }
      if (!ja) { porChave[k] = q; l.push(q); return; }
      /* colisão por alias (ex.: Pesquisar + Inspecionar) */
      var oa = ja.origens.length ? ja.origens : [{ chave: ja.chave, dado: ja.dado }];
      var ob = q.origens.length ? q.origens : [{ chave: q.chave, dado: q.dado }];
      var todas = oa.concat(ob.filter(function (o) { return !oa.some(function (z) { return z.chave === o.chave; }); }));
      todas.sort(function (a, b) { return b.dado - a.dado; });
      ja.origens = todas.slice(0, 4);
      ja.dado = ja.origens[0].dado;
      if (!ja.rotuloImpresso && q.rotuloImpresso) ja.rotuloImpresso = q.rotuloImpresso;
      if (avisos) avisos.push(K().nomeDaPericia(null, ja.chave) + ": as entradas " + ja.origens.map(function (o) { return o.chave; }).join(" e ") + " viraram uma só (vale o melhor valor; nada somado).");
    });
    var faltam = [];
    K().listaDePericias().forEach(function (d) {
      if (l.some(function (q) { return q.chave === d.chave; })) return;
      l.push({ id: "o2p-" + d.chave, chave: d.chave, especializacao: "", dado: 4, rotuloImpresso: "", atributoImpresso: "", origens: [] });
      faltam.push(d.nome);
    });
    if (avisos && faltam.length && brutas && brutas.length) avisos.push("Perícias da lista única acrescentadas como destreinadas (d4): " + faltam.join(", ") + ".");
    return l.slice(0, 60);
  }

  function normalizarHabilidade(x) {
    var h = obj(x);
    var ref = texto(h.ref, 60);
    var cat = K().HABILIDADES[ref];
    var e = obj(h.estado);
    return {
      id: texto(h.id, 80) || novoId(),
      ref: cat ? ref : "",
      nome: texto(h.nome || (cat ? cat.nome : ""), 80),
      texto: texto(h.texto || (cat ? cat.texto : ""), 1200),
      param: obj(copiar(h.param)),
      personalizada: !cat,
      origemEvolucao: texto(h.origemEvolucao, 80),
      /* de onde veio: perfil | vocacao | talentoso | geral | especializacao */
      origem: texto(h.origem, 30),
      estado: {
        espacos: inteiro(e.espacos, 0, 20),
        marcadores: inteiro(e.marcadores, 0, 20),
        reserva: lista(e.reserva).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || novoId(), faces: faces(o.faces, 4), alvo: texto(o.alvo, 120) }; }).slice(0, 8),
        indisponivel: e.indisponivel === true,
      },
    };
  }

  function numerico(v, min, max) { var n = Number(v); return isFinite(n) ? Math.max(min, Math.min(max, n)) : null; }
  function normalizarItem(x) {
    var i = obj(x);
    var passos = {}, bonus = {};
    /* Alias no modificador do item; dois aliases do mesmo bônus não somam. */
    Object.keys(obj(i.passos)).forEach(function (k) { var c = K().chaveDePericia(texto(k, 40)); if (passos[c] === undefined) passos[c] = inteiro(i.passos[k], -4, 4); });
    Object.keys(obj(i.bonus)).forEach(function (k) { var c = K().chaveDePericia(texto(k, 40)); if (bonus[c] === undefined) bonus[c] = inteiro(i.bonus[k], -5, 5); });
    var o = {
      id: texto(i.id, 80) || novoId(),
      nome: texto(i.nome, 120) || "Item",
      tipo: i.tipo === "arma" ? "arma" : "item",
      alcance: i.alcance === "distancia" ? "distancia" : "corpo",
      dano: inteiro(i.dano, -10, 50),
      categoria: texto(i.categoria, 30),
      armadura: inteiro(i.armadura, 0, 20),
      passos: passos,
      vestido: i.vestido === true,
      quantidade: i.quantidade === undefined || i.quantidade === null ? null : inteiro(i.quantidade, 0, 999),
      consumivel: texto(i.consumivel, 30),
      efeitos: lista(i.efeitos).map(function (s) { return texto(s, 40); }).filter(Boolean).slice(0, 8),
      especial: texto(i.especial, 600),
      descricao: texto(i.descricao, 1200),
    };
    /* Gamma: só entram os campos que o item tem — um item antigo continua
       igual, sem preço nem espaço inventados. */
    var esp = i.espacos === undefined || i.espacos === null || i.espacos === "" ? null : numerico(i.espacos, 0, 99);
    if (esp !== null) o.espacos = Math.round(esp * 2) / 2;
    if (i.preco !== undefined && i.preco !== null && i.preco !== "") o.preco = inteiro(i.preco, 0, 6);
    if (i.compra) o.compra = inteiro(i.compra, 0, 6);
    if (Object.keys(bonus).length) o.bonus = bonus;
    ["catalogo", "treino", "tipoDano", "elemento", "ferramenta", "ferramentaOrdo", "municaoDe", "homebrewId"].forEach(function (k) { if (i[k]) o[k] = texto(i[k], 80); });
    if (o.treino && !K().TREINOS[o.treino]) delete o.treino;
    if (i.maos) o.maos = inteiro(i.maos, 1, 2, 1);
    if (Array.isArray(i.props)) { var pr = i.props.map(String).filter(function (p, n, t) { return !!K().PROPRIEDADES[p] && t.indexOf(p) === n; }); if (pr.length) o.props = pr; }
    if (Array.isArray(i.contra) && i.contra.length) { o.contra = i.contra.map(function (t) { return texto(t, 20); }).slice(0, 6); if (i.contraFogo === "so" || i.contraFogo === "nao") o.contraFogo = i.contraFogo; }
    if (i.armaduraGasta) o.armaduraGasta = inteiro(i.armaduraGasta, 0, 20);
    if (i.capacidade) o.capacidade = inteiro(i.capacidade, 0, 20);
    if (i.passoCurto) o.passoCurto = inteiro(i.passoCurto, 0, 2);
    if (i.municao && typeof i.municao === "object") { var mc = inteiro(i.municao.capacidade, 1, 200, 1); o.municao = { tipo: texto(i.municao.tipo, 30), capacidade: mc, atual: inteiro(i.municao.atual === undefined ? mc : i.municao.atual, 0, mc) }; }
    if (i.cargas && typeof i.cargas === "object") { var cm = inteiro(i.cargas.max, 1, 200, 1);
      /* Abaixo de zero só ficava pela conta antiga, que descia para a unidade seguinte sem enchê-la: as que restam estão cheias. */
      if (i.cargas.atual < 0 && o.quantidade > 0 && !i.municaoDe) o.cargas = { max: cm, atual: cm };
      else o.cargas = { max: cm, atual: inteiro(i.cargas.atual === undefined ? cm : i.cargas.atual, 0, cm) }; }
    if (i.dadoEm && typeof i.dadoEm === "object" && i.dadoEm.pericia) o.dadoEm = { pericia: K().chaveDePericia(texto(i.dadoEm.pericia, 40)), faces: faces(i.dadoEm.faces, 6), quando: texto(i.dadoEm.quando, 60), acabaNoUm: i.dadoEm.acabaNoUm === true };
    if (i.uso && typeof i.uso === "object" && ["cura", "armaduraContra", "semAumentoLesao", "narrativa"].indexOf(i.uso.tipo) >= 0) {
      var us = i.uso;
      o.uso = { tipo: us.tipo };
      if (us.tipo === "cura") { o.uso.recurso = us.recurso === "pd" ? "pd" : "pv"; o.uso.dados = [inteiro(lista(us.dados)[0], 1, 10, 1), faces(lista(us.dados)[1], 4)]; }
      if (us.tipo === "armaduraContra") { o.uso.contra = lista(us.contra).filter(function (t) { return !!K().TIPOS_DANO[t]; }).slice(0, 6); o.uso.valor = inteiro(us.valor, 1, 10, 1); }
    }
    if (i.atordoa && typeof i.atordoa === "object") o.atordoa = { rodadas: inteiro(i.atordoa.rodadas, 1, 10, 1), dt: inteiro(i.atordoa.dt, 1, 40, 13) };
    ["vestivel", "empunhado", "cosmetico", "semDano"].forEach(function (k) { if (i[k] === true) o[k] = true; });
    if (i.vestidoEm) o.vestidoEm = inteiro(i.vestidoEm, 0, 999999999);
    return o;
  }

  function normalizarRelacao(x) {
    var r = obj(x);
    return {
      id: texto(r.id, 80) || novoId(),
      nome: texto(r.nome, 80),
      alvoPersonagemId: texto(r.alvoPersonagemId, 80),
      rotulo: texto(r.rotulo, 60),
      descricao: texto(r.descricao, 600),
      grau: [0, 1, 2, 3].indexOf(Number(r.grau)) >= 0 ? Number(r.grau) : 0,
      usadaEm: texto(r.usadaEm, 80),
    };
  }

  var TIPOS_EFEITO = ["passoAtributo", "passoPericia", "passoTodos", "dado", "acaoExtra"];
  var EXPIRA = ["teste", "rodada", "cena", "missao", "permanente"];
  function normalizarEfeito(x) {
    var e = obj(x);
    if (TIPOS_EFEITO.indexOf(e.tipo) < 0) return null;
    return {
      id: texto(e.id, 80) || novoId(),
      tipo: e.tipo,
      alvo: e.tipo === "passoPericia" ? K().chaveDePericia(texto(e.alvo, 40)) : texto(e.alvo, 40),
      n: inteiro(e.n, -4, 4),
      faces: e.faces ? faces(e.faces, 4) : 0,
      expira: EXPIRA.indexOf(e.expira) >= 0 ? e.expira : "cena",
      fonte: texto(e.fonte, 80),
      d20: e.d20 === true,
    };
  }

  /* Uma condição do Gamma. As três que já eram estados (caído,
     inconsciente e moribundo) continuam nos campos próprios. */
  function normalizarCondicao(x) {
    var c = obj(x);
    var cat = K().CONDICOES[c.id];
    if (!cat || cat.estado) return null;
    return {
      id: c.id,
      atributo: K().ATRIBUTOS[c.atributo] ? c.atributo : "",
      expira: ["rodada", "cena", "interludio", "cura"].indexOf(c.expira) >= 0 ? c.expira : "cena",
      rodadas: inteiro(c.rodadas, 0, 99),
      dano: texto(c.dano, 20), tipoDano: texto(c.tipoDano, 20),
      fonte: texto(c.fonte, 80),
    };
  }
  function normalizarEstado(x) {
    var s = obj(x);
    var v = estadoVazio();
    ["inconsciente", "moribundo", "caido", "morto", "colapso", "morteLenta"].forEach(function (k) { v[k] = s[k] === true; });
    v.perdeAcao = s.perdeAcao === true ? 2 : inteiro(s.perdeAcao, 0, 2);
    v.condicoes = lista(s.condicoes).map(normalizarCondicao).filter(Boolean).slice(0, 30);
    v.armaduraTemp = lista(s.armaduraTemp).map(function (a) { var o = obj(a); return { contra: lista(o.contra).map(function (t) { return texto(t, 20); }).slice(0, 6), valor: inteiro(o.valor, 0, 20), fonte: texto(o.fonte, 80) }; }).filter(function (a) { return a.valor > 0; }).slice(0, 8);
    v.semAumentoLesao = s.semAumentoLesao === true;
    v.morteLentaRodada = s.morteLentaRodada === null || s.morteLentaRodada === undefined ? null : inteiro(s.morteLentaRodada, 0, 100000);
    v.lesoes = lista(s.lesoes).map(function (l) { var o = obj(l); return { id: texto(o.id, 80) || novoId(), ref: texto(o.ref, 40), nome: texto(o.nome, 80), curado: o.curado === true, quando: texto(o.quando, 40) }; }).slice(0, 40);
    v.traumas = lista(s.traumas).map(function (l) { var o = obj(l); return { id: texto(o.id, 80) || novoId(), ref: texto(o.ref, 40), nome: texto(o.nome, 80), curado: o.curado === true, quando: texto(o.quando, 40) }; }).slice(0, 40);
    v.pavor = s.pavor ? faces(s.pavor, 6) : 0;
    v.testesLesao = inteiro(s.testesLesao, 0, 50);
    v.testesTrauma = inteiro(s.testesTrauma, 0, 50);
    v.pendentes = lista(s.pendentes).map(function (p) {
      var o = obj(p);
      if (["lesao", "trauma", "vigorAlpha", "disciplinaAlpha"].indexOf(o.tipo) < 0) return null;
      return { id: texto(o.id, 80) || novoId(), tipo: o.tipo, dt: inteiro(o.dt, 0, 99, 7), naoLetal: o.naoLetal === true, motivo: texto(o.motivo, 120) };
    }).filter(Boolean).slice(0, 10);
    v.reservas = lista(s.reservas).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || novoId(), faces: faces(o.faces, 6), fonte: texto(o.fonte, 80), expira: EXPIRA.indexOf(o.expira) >= 0 ? o.expira : "cena", alvo: texto(o.alvo, 120) }; }).slice(0, 16);
    v.acaoExtra = inteiro(s.acaoExtra, 0, 5);
    v.usos = {};
    Object.keys(obj(s.usos)).forEach(function (k) { v.usos[texto(k, 60)] = copiar(s.usos[k]); });
    v.missaoLocal = inteiro(s.missaoLocal, 1, 100000, 1);
    return v;
  }

  function normalizarMigracao(x) {
    if (!x || typeof x !== "object") return null;
    return { versao: inteiro(x.versao, 0, 99), de: texto(x.de, 40), quando: texto(x.quando, 40), avisos: lista(x.avisos).map(function (t) { return texto(t, 400); }).slice(0, 20), visto: x.visto === true };
  }
  /* A habilidade de perfil antiga vira a unificada: mesmo id de instância,
     nome e texto personalizados preservados; reservas incompatíveis
     expiram (sem reembolso); barra compatível não passa do novo limite. */
  function migrarHabilidade(x, avisos, originais) {
    var h = obj(x);
    var leg = K().HABILIDADES_LEGADAS[texto(h.ref, 60)];
    if (!leg) return normalizarHabilidade(h);
    var nova = K().HABILIDADES[leg.nova];
    var m = copiar(h);
    if (leg.param && !Object.keys(obj(m.param)).length) m.param = copiar(leg.param);
    var limite = Object.assign({}, nova.motor, obj(m.param));
    m.ref = leg.nova;
    if (!m.nome || m.nome === leg.nome) m.nome = nova.nome;
    if (!m.texto || m.texto === leg.texto) m.texto = nova.texto;
    var e = obj(m.estado);
    var notas = [];
    if (lista(e.reserva).length) { notas.push(lista(e.reserva).length + " dado(s) de Avaliação guardado(s) pela regra antiga expiraram"); e.reserva = []; }
    if (nova.motor.tipo === "impeto" && Number(e.espacos) > limite.espacos) { e.espacos = limite.espacos; notas.push("barra limitada a " + limite.espacos); }
    if (nova.motor.tipo === "analise" && Number(e.marcadores) > nova.motor.maximo) e.marcadores = nova.motor.maximo;
    m.estado = e;
    if (originais && !originais.some(function (o) { return o.ref === h.ref; })) originais.push({ ref: h.ref, nome: leg.nome, texto: leg.texto, fonte: leg.fonte });
    if (avisos) avisos.push(nova.nome + (leg.nome !== nova.nome ? " (antes " + leg.nome + ")" : "") + ": agora com o efeito unificado — " + nova.texto + (notas.length ? " (" + notas.join("; ") + ".)" : ""));
    return normalizarHabilidade(m);
  }

  function normalizarProcedencia(x) {
    if (!x || typeof x !== "object") return null;
    var p = obj(x);
    var impressos = {};
    Object.keys(obj(p.atributosImpressos)).forEach(function (k) { impressos[texto(k, 40)] = texto(p.atributosImpressos[k], 30); });
    return {
      preset: texto(p.preset, 40), nome: texto(p.nome, 120), fonte: texto(p.fonte, 40), pagina: p.pagina ? inteiro(p.pagina, 1, 999) : null,
      versaoDados: inteiro(p.versaoDados, 0, 9999), copiadoEm: texto(p.copiadoEm, 40), atributosImpressos: impressos,
      /* v9.4: o playtest de origem (Fonte) e o texto ORIGINAL das
         habilidades que mudaram para o efeito unificado. */
      origem: ["alpha", "beta", "gamma"].indexOf(p.origem) >= 0 ? p.origem : "",
      habilidadesOriginais: lista(p.habilidadesOriginais).map(function (h) { var o = obj(h); return { ref: texto(o.ref, 60), nome: texto(o.nome, 80), texto: texto(o.texto, 1200), fonte: texto(o.fonte, 40) }; }).slice(0, 12),
    };
  }

  /* A normalização é também a MIGRAÇÃO (v9.4), repetível: uma ficha sem
     `versaoRegras` (v9.0–9.3, com `perfilRegras`) passa ao caminho único
     — a ambientação e a procedência ficam; o perfil antigo vai para
     `migracao.de`. Um pedido que traga o perfil antigo não muda regra
     nenhuma: o campo é só lido como legado. */
  /* v9.21: Perfil e Ocupação Homebrew vêm com a CÓPIA guardada na ficha
     (ou, escolhidos de uma lista da biblioteca, do catálogo). Sem cópia e
     sem catálogo, o perfil some e a ocupação fica como "própria" (o nome
     escrito continua). */
  function homebrewDaFicha(b, v) {
    var k = K();
    if (!k.ehHomebrew) return;
    var hb = obj(b.homebrew), saida = {};
    if (k.ehHomebrew("perfil", b.perfil)) {
      var cp = obj(obj(hb.perfis)[b.perfil]), cat = k.PERFIS[b.perfil];
      var def = Object.keys(cp).length ? k.normalizarHomebrew("perfil", Object.assign({}, cp, { chave: b.perfil })) : (cat && cat.homebrew ? copiar(cat) : null);
      if (def) { k.registrarHomebrew("perfil", def); (saida.perfis = {})[b.perfil] = def; }
    }
    var ocId = obj(b.ocupacao).id;
    if (k.ehHomebrew("ocupacao", ocId)) {
      var cpo = obj(obj(hb.ocupacoes)[ocId]), cato = k.ocupacao(ocId);
      var defo = Object.keys(cpo).length ? k.normalizarHomebrew("ocupacao", Object.assign({}, cpo, { id: ocId })) : (cato && cato.homebrew ? copiar(cato) : null);
      if (defo) { k.registrarHomebrew("ocupacao", defo); (saida.ocupacoes = {})[ocId] = defo; }
    }
    var vocId = obj(b.vocacao).id;
    if (k.ehVocacaoHomebrew && k.ehVocacaoHomebrew(vocId)) {
      var cv = obj(obj(hb.vocacoes)[vocId]), catv = k.vocacao(vocId);
      var defv = Object.keys(cv).length ? k.normalizarHomebrew("vocacao", Object.assign({}, cv, { id: vocId })) : (catv && catv.homebrew ? copiar(catv) : null);
      if (defv) { k.registrarHomebrew("vocacao", defv); (saida.vocacoes = {})[vocId] = defv; }
    }
    if (Object.keys(saida).length) v.homebrew = Object.assign({ versao: 1 }, saida);
  }

  function normalizarVocacao(x) {
    var o = obj(x), e = obj(o.escolhas), saida = {};
    if (K().ATRIBUTOS[e.atributo]) saida.atributo = e.atributo;
    if (e.pericia) saida.pericia = texto(e.pericia, 60);
    if (K().TREINOS[e.proficiencia]) saida.proficiencia = e.proficiencia;
    if (e.poder) saida.poder = texto(e.poder, 80);
    var id = texto(o.id, 40), cat = K().vocacao(id);
    return { id: id, nome: texto(o.nome || (cat ? cat.nome : ""), 80), personalizada: o.personalizada === true || (!!id && !cat), escolhas: saida };
  }
  function normalizarRiqueza(x) {
    var o = obj(x), p = lista(o.perdidos);
    return { categoria: inteiro(o.categoria, 0, 7), perdidos: [0, 1, 2, 3, 4, 5].map(function (i) { return inteiro(p[i], 0, 50); }) };
  }

  /* Avisos da passagem de regras 1 → 2 (Gamma). Só dizem o que mudou no
     que a ficha TEM; vocação, natureza e patamar não são deduzidos. */
  function avisosDoGamma(b, v, avisos) {
    if (!(Number(b.versaoRegras) >= 1) && !b.perfilRegras) return;
    var l = lista(obj(b.base).pericias);
    function tem(ch) { return l.some(function (p) { return p && p.chave === ch && Number(p.dado) > 4; }); }
    if (tem("persuasao")) avisos.push("Persuasão agora se chama Carisma (a mesma perícia; o valor e os ganhos ficam).");
    if (tem("pesquisar")) avisos.push("Pesquisar agora se chama Inspecionar (a mesma perícia; o valor e os ganhos ficam).");
    if (tem("animais")) avisos.push("Animais não está nas perícias do Gamma (o manejo ficou em Sobrevivência). A sua continua na ficha, com o mesmo valor.");
    if (!v.vocacao.id && !v.vocacao.nome) avisos.push("Perfil, vocação e ocupação agora são três escolhas. Esta ficha continua valendo como está; a revisão assistida, em Personagem, deixa escolher vocação, natureza e riqueza quando quiser.");
  }

  /* Ímpeto da regra unificada anterior (5 espaços e ação extra) → Gamma
     (3 espaços). A exceção documentada de Heitor (5 espaços e +d10 por 2)
     volta para as fichas que vieram dela. */
  function migrarImpeto(b, v, avisos) {
    v.habilidades.forEach(function (h) {
      if (h.ref !== "impeto") return;
      var leg = K().HABILIDADES_LEGADAS.impeto_alpha5;
      if (!Object.keys(h.param).length && v.procedencia && v.procedencia.habilidadesOriginais.some(function (o) { return o.ref === "impeto_alpha5"; })) h.param = copiar(leg.param);
      if (/ação extra/.test(h.texto) && /Barra com 5 espaços/.test(h.texto)) h.texto = Object.keys(h.param).length ? leg.textoAtual : K().HABILIDADES.impeto.texto;
      var max = Object.assign({}, K().HABILIDADES.impeto.motor, h.param).espacos;
      var corte = h.estado.espacos > max;
      if (corte) h.estado.espacos = max;
      avisos.push("Ímpeto segue o Playtest Gamma: " + max + " espaços" + (Object.keys(h.param).length ? " e +d10 por 2 (exceção da ficha de Heitor)" : "") + "; a ação extra saiu, e só falhas em testes relevantes enchem a barra." + (corte ? " A sua barra foi limitada a " + max + "." : ""));
    });
  }

  function normalizar(bruto) {
    var b = obj(bruto);
    var legada = !(Number(b.versaoRegras) >= K().REGRAS.versao);
    var de = K().PERFIS_REGRAS[b.perfilRegras] ? b.perfilRegras : "";
    var v = fichaVazia(K().AMBIENTACOES[b.ambientacao] ? b.ambientacao : (de || "contemporaneo"));
    var avisos = [], originais = [];
    v.modoCriacao = ["rapida", "pronta", "livre", "guiada"].indexOf(b.modoCriacao) >= 0 ? b.modoCriacao : "livre";
    v.procedencia = normalizarProcedencia(b.procedencia);
    v.escolhas = b.escolhas && typeof b.escolhas === "object" ? copiar(b.escolhas) : null;
    homebrewDaFicha(b, v);
    v.perfil = K().PERFIS[b.perfil] ? b.perfil : "";
    var oc = obj(b.ocupacao);
    v.ocupacao = { id: texto(oc.id, 40), nome: texto(oc.nome, 80), personalizada: oc.personalizada === true };
    if (K().ehHomebrew && K().ehHomebrew("ocupacao", v.ocupacao.id) && !(v.homebrew && v.homebrew.ocupacoes && v.homebrew.ocupacoes[v.ocupacao.id])) { v.ocupacao.id = ""; v.ocupacao.personalizada = true; }
    v.vocacao = normalizarVocacao(b.vocacao);
    v.conceito = texto(b.conceito, 300);
    v.natureza = K().NATUREZAS[b.natureza] ? b.natureza : "";
    v.especializacao = texto(b.especializacao, 80);
    v.progressao = b.progressao === "gamma" ? "gamma" : "";
    v.proficiencias = lista(b.proficiencias).filter(function (p, i, t) { return !!K().TREINOS[p] && p !== "simples" && t.indexOf(p) === i; });
    v.riqueza = normalizarRiqueza(b.riqueza);
    v.nivel = inteiro(b.nivel, 1, 10, 1);
    v.patamar = K().PATAMARES[b.patamar] ? b.patamar : "";
    v.idade = texto(b.idade, 20);
    v.resumo = texto(b.resumo, 600);
    v.historia = texto(b.historia, 6000);
    v.aparencia = texto(b.aparencia, 2000);
    var base = obj(b.base);
    var at = obj(base.atributos);
    v.base.atributos = { fisico: faces(at.fisico, 6), mente: faces(at.mente, 6), emocao: faces(at.emocao, 6) };
    v.base.pericias = unirPericias(Array.isArray(base.pericias) ? base.pericias : [], legada ? avisos : null);
    var r = obj(b.recursos);
    var pv = obj(r.pv), pd = obj(r.pd);
    v.recursos.pv.max = inteiro(pv.max, 1, 999, 16);
    v.recursos.pv.atual = inteiro(pv.atual === undefined ? v.recursos.pv.max : pv.atual, 0, 999);
    v.recursos.pd.max = inteiro(pd.max, 1, 999, 12);
    v.recursos.pd.atual = inteiro(pd.atual === undefined ? v.recursos.pd.max : pd.atual, 0, 999);
    v.recursos.naoLetal = inteiro(r.naoLetal, 0, 999);
    v.recursos.armaduraGasta = inteiro(r.armaduraGasta, 0, 99);
    v.recursos.pvTemp = inteiro(r.pvTemp, 0, 999);
    v.recursos.pdTemp = inteiro(r.pdTemp, 0, 999);
    v.habilidades = lista(b.habilidades).map(function (h) { return migrarHabilidade(h, avisos, originais); }).slice(0, 40);
    v.itens = lista(b.itens).map(normalizarItem).slice(0, 80);
    v.relacoes = lista(b.relacoes).map(normalizarRelacao).slice(0, 24);
    /* Dois aliases do mesmo efeito não aplicam duas vezes. */
    var chavesEf = {};
    v.efeitos = lista(b.efeitos).map(normalizarEfeito).filter(Boolean).filter(function (e) { var k = [e.tipo, e.alvo, e.n, e.expira, e.fonte].join("|"); if (chavesEf[k]) return false; chavesEf[k] = true; return true; }).slice(0, 40);
    v.estado = normalizarEstado(b.estado);
    v.historico = lista(b.historico).map(function (h) { var o = obj(h); return { quando: texto(o.quando, 40), tipo: texto(o.tipo, 30), texto: texto(o.texto, 400), corrigido: o.corrigido === true }; }).slice(-80);
    v.local = b.local && typeof b.local === "object" ? (global.RAMAOrdem2Mesa ? global.RAMAOrdem2Mesa.normalizar(b.local) : copiar(b.local)) : null;
    v.operacoes = lista(b.operacoes).map(function (x) { return texto(x, 80); }).filter(Boolean).slice(-MAX_OPS);
    v.evolucao = global.RAMAOrdem2Evolucao ? global.RAMAOrdem2Evolucao.normalizar(b.evolucao) : (b.evolucao && typeof b.evolucao === "object" ? copiar(b.evolucao) : v.evolucao);
    v.paranormal = global.RAMAOrdem2Paranormal ? global.RAMAOrdem2Paranormal.normalizarBloco(b.paranormal) : (b.paranormal && typeof b.paranormal === "object" ? copiar(b.paranormal) : v.paranormal);
    if (legada && Number(b.versaoRegras) === 1) migrarImpeto(b, v, avisos);
    if (legada) avisosDoGamma(b, v, avisos);
    if (originais.length) {
      if (!v.procedencia) v.procedencia = normalizarProcedencia({ nome: "", origem: de === "alpha-contemporaneo" ? "alpha" : de === "beta-vigilia" ? "beta" : "" });
      originais.forEach(function (o) { if (!v.procedencia.habilidadesOriginais.some(function (x) { return x.ref === o.ref; })) v.procedencia.habilidadesOriginais.push(o); });
    }
    if (v.procedencia && !v.procedencia.origem && de) v.procedencia.origem = de === "alpha-contemporaneo" ? "alpha" : "beta";
    var antes = normalizarMigracao(b.migracao);
    if (legada && antes && !antes.visto) antes.avisos.forEach(function (t) { if (avisos.indexOf(t) < 0) avisos.push(t); });
    v.migracao = legada
      ? { versao: K().REGRAS.versao, de: de || (antes ? antes.de : ""), quando: new Date().toISOString(), avisos: avisos.slice(0, 20), visto: !avisos.length }
      : antes;
    /* Atual nunca acima do máximo efetivo. */
    v.recursos.pv.atual = Math.min(v.recursos.pv.atual, pvMax(v));
    v.recursos.pd.atual = Math.min(v.recursos.pd.atual, pdMax(v));
    return v;
  }

  /* ---------------------------------------------------------------
     O QUE A FICHA É AGORA (base + efeitos + itens + estado)
     --------------------------------------------------------------- */
  function habilidadePorRef(b, ref) { return lista(b.habilidades).filter(function (h) { return h.ref === ref; })[0] || null; }
  function temHabilidade(b, ref) { return !!habilidadePorRef(b, ref); }
  /* Patamar (Gamma p. 106): pelo nível, em quem segue a tabela do Gamma;
     nas fichas antigas, o que a pessoa informou. */
  function patamarDe(b) { return b.progressao === "gamma" ? K().patamarDoNivel(b.nivel) : (b.patamar || ""); }
  /* O motor de uma habilidade, com o que muda por patamar e os parâmetros
     próprios da ficha (Foco Mental de Alan: 2 PD/+d4; de Amanda: 4 PD/+d8). */
  function motorDe(h, b) {
    var cat = K().HABILIDADES[h.ref];
    if (!cat || !cat.motor) return null;
    var m = copiar(cat.motor);
    if (m.porPatamar) {
      var linha = m.porPatamar[b ? Math.max(0, K().indiceDoPatamar(patamarDe(b))) : 0] || {};
      Object.keys(linha).forEach(function (k) { m[k] = linha[k]; });
    }
    Object.keys(obj(h.param)).forEach(function (k) { m[k] = h.param[k]; });
    return m;
  }
  function habilidadesDoTipo(b, tipo) {
    return lista(b.habilidades).filter(function (h) { var m = motorDe(h, b); return m && m.tipo === tipo; });
  }

  /* Por id, pela chave ou por um alias (inspecionar, bruxaria, ofício). */
  function pericia(b, idOuChave) {
    var l = lista(b.base.pericias);
    var c = K().chaveDePericia(idOuChave);
    /* "aptidao:exatas": a Aptidão naquela especialização. */
    if (String(idOuChave).indexOf("aptidao:") === 0) { var ce = String(idOuChave).toLowerCase(); return l.filter(function (p) { return chaveComEsp(p).toLowerCase() === ce; })[0] || null; }
    return l.filter(function (p) { return p.id === idOuChave; })[0] ||
      l.filter(function (p) { return p.chave === c; })[0] || null;
  }
  function atributoBase(b, chave) {
    var p = K().pericia(null, chave);
    return p ? p.atributo : "mente";
  }
  function nomeDaPericia(b, p) {
    var n = K().nomeDaPericia(null, p.chave);
    return p.especializacao && p.chave === "aptidao" ? n + " (" + p.especializacao + ")" : n;
  }

  function passoDado(f, n, permitir20) {
    var D = [4, 6, 8, 10, 12];
    if (f === 20) return n < 0 ? passoDado(12, n + 1, permitir20) : 20;
    var i = D.indexOf(f);
    if (i < 0) i = 0;
    var j = i + n;
    if (j < 0) j = 0;
    if (j > 4) return permitir20 ? 20 : 12;
    return D[j];
  }

  /* Passos permanentes de itens vestidos (cota: Furtividade −1; elmo:
     Percepção −1). */
  function passosDeItens(b, periciaChave) {
    var n = 0, ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) { if (i.vestido && i.passos && i.passos[periciaChave] && (i.passos[periciaChave] < 0 || ativos.indexOf(i.id) >= 0)) n += i.passos[periciaChave]; });
    return n;
  }
  /* Itens vestidos (Gamma p. 84): só dois dão benefício, os que foram
     vestidos primeiro. O terceiro continua vestido, sem efeito, até outro
     sair. Cosméticos não contam; penalidades valem sempre. */
  var MAX_VESTIDOS = 2;
  function daBeneficio(i) {
    if (i.cosmetico) return false;
    return i.vestivel === true || i.armadura > 0 || !!i.bonus || !!i.capacidade || lista(i.efeitos).length > 0 || Object.keys(obj(i.passos)).some(function (k) { return i.passos[k] > 0; });
  }
  function vestidosAtivos(b) {
    return lista(b.itens).map(function (i, n) { return { i: i, n: n }; })
      .filter(function (x) { return x.i.vestido && daBeneficio(x.i); })
      .sort(function (x, y) { return (x.i.vestidoEm || 0) - (y.i.vestidoEm || 0) || x.n - y.n; })
      .slice(0, MAX_VESTIDOS).map(function (x) { return x.i.id; });
  }
  /* Um item que dá efeito agora: vestido (entre os dois), empunhado ou só
     carregado, conforme o que ele é. */
  function itemAtivo(b, i) {
    if (i.quantidade === 0) return false;
    if (i.vestivel || i.vestido) return i.vestido && vestidosAtivos(b).indexOf(i.id) >= 0;
    return true;
  }
  function passosDeEfeitos(b, tipo, alvo) {
    var n = 0, d20 = false;
    lista(b.efeitos).forEach(function (e) {
      if (e.tipo === tipo && (e.alvo === alvo || !alvo)) { n += e.n; if (e.d20) d20 = true; }
    });
    return { n: n, d20: d20 };
  }
  /* Evolução (v9.2): os passos dos registros vivos entram como passos
     permanentes — o valor impresso em `base` não muda. */
  function EV() { return global.RAMAOrdem2Evolucao; }
  function dadoDoAtributo(b, chave) {
    var e = passosDeEfeitos(b, "passoAtributo", chave);
    var base = b.evolucao && EV() ? EV().permanenteAtributo(b, chave) : (b.base.atributos[chave] || 6);
    if (b.base.atributos[chave] === 20) base = 20;
    return passoDado(base, e.n + passosDeCondicaoNoAtributo(b, chave), e.d20);
  }
  function dadoDaPericia(b, p) {
    if (!p) return 4;
    var e = passosDeEfeitos(b, "passoPericia", p.chave);
    var base = b.evolucao && EV() && p.dado !== 20 ? EV().permanentePericia(b, p) : p.dado;
    base = Math.max(base, facesDoPerito(b, p));
    return passoDado(base, e.n + passosDeItens(b, p.chave), e.d20);
  }
  function chaveComEsp(p) { return p.chave + (p.especializacao ? ":" + String(p.especializacao).toLowerCase() : ""); }
  /* Perito (Gamma p. 95): a perícia escolhida nunca fica abaixo do dado
     do patamar, mesmo acima do limite dele. */
  function ehDoPerito(m, p) { var a = String(m.pericia || ""); return !!a && (a === chaveComEsp(p) || (a.indexOf(":") < 0 && K().chaveDePericia(a) === p.chave && !p.especializacao)); }
  function facesDoPerito(b, p) {
    return habilidadesDoTipo(b, "perito").reduce(function (n, h) { var m = motorDe(h, b); return ehDoPerito(m, p) ? Math.max(n, m.faces) : n; }, 0);
  }
  function bonusDoPerito(b, p) {
    return p ? habilidadesDoTipo(b, "perito").reduce(function (n, h) { var m = motorDe(h, b); return ehDoPerito(m, p) ? Math.max(n, m.bonus || 0) : n; }, 0) : 0;
  }

  /* ---------------- condições ---------------- */
  function condicao(b, id) { return lista(b.estado.condicoes).filter(function (c) { return c.id === id; })[0] || null; }
  function passosDeCondicaoNoAtributo(b, atributo) {
    var n = 0;
    lista(b.estado && b.estado.condicoes).forEach(function (c) {
      var cat = K().CONDICOES[c.id];
      if (cat.atributo && c.atributo === atributo) n = Math.min(n, cat.atributo);
      if (cat.fixo && cat.fixo.atributo === atributo) n = Math.min(n, cat.fixo.n);
    });
    return n;
  }
  /* As condições que valem agora, com as que a ficha impõe (carga). */
  function condicoesAtivas(b) {
    var l = lista(b.estado.condicoes).slice();
    if (carga(b).estado === "lento" && !condicao(b, "lento")) l.push({ id: "lento", atributo: "", expira: "carga", rodadas: 0, dano: "", tipoDano: "", fonte: "Carga acima do Físico" });
    return l;
  }
  /* Reduções de passo que o teste sofre: uma por condição. */
  function passosDeCondicoes(b, t) {
    var l = [];
    condicoesAtivas(b).forEach(function (c) {
      var cat = K().CONDICOES[c.id], n = 0;
      if (t.ataque && cat.ataque) n = cat.ataque;
      if (cat.pericias && cat.pericias[t.pericia]) n = Math.min(n, cat.pericias[t.pericia]);
      if (n) l.push({ n: n, fonte: cat.nome });
    });
    return l;
  }
  function semAcao(b) {
    var c = lista(b.estado.condicoes).filter(function (x) { return K().CONDICOES[x.id].semAcao; })[0];
    return c ? K().CONDICOES[c.id].nome : "";
  }
  /* Dá uma condição, com as escaladas do texto (enfraquecido duas vezes no
     mesmo atributo → debilitado; fatigado → exausto → inconsciente). */
  function darCondicao(b, id, o) {
    var cat = K().CONDICOES[id], d = obj(o);
    if (!cat) return { ok: false, motivo: "Condição desconhecida." };
    if (cat.estado) { b.estado[id] = true; if (id === "inconsciente") b.estado.caido = true; return { ok: true, id: id }; }
    if (cat.atributo && !K().ATRIBUTOS[d.atributo]) return { ok: false, motivo: "Escolha o atributo." };
    var l = b.estado.condicoes;
    if (id === "enfraquecido") {
      if (l.some(function (c) { return c.id === "debilitado" && c.atributo === d.atributo; })) return { ok: true, id: "debilitado", ja: true };
      if (l.some(function (c) { return c.id === "enfraquecido" && c.atributo === d.atributo; })) { b.estado.condicoes = l.filter(function (c) { return !(c.id === "enfraquecido" && c.atributo === d.atributo); }); return darCondicao(b, "debilitado", d); }
    }
    if (id === "fatigado") {
      if (condicao(b, "exausto")) return darCondicao(b, "inconsciente", d);
      if (condicao(b, "fatigado")) { tirarCondicao(b, "fatigado"); return darCondicao(b, "exausto", d); }
    }
    if (id === "exausto" && condicao(b, "exausto")) return darCondicao(b, "inconsciente", d);
    if (id === "exausto") tirarCondicao(b, "fatigado");
    b.estado.condicoes = b.estado.condicoes.filter(function (c) { return !(c.id === id && c.atributo === (d.atributo || "")); });
    b.estado.condicoes.push(normalizarCondicao(Object.assign({}, d, { id: id })));
    return { ok: true, id: id };
  }
  function tirarCondicao(b, id, atributo) {
    if (K().CONDICOES[id] && K().CONDICOES[id].estado) { var tinha = b.estado[id]; b.estado[id] = false; return !!tinha; }
    var antes = b.estado.condicoes.length;
    b.estado.condicoes = b.estado.condicoes.filter(function (c) { return !(c.id === id && (!atributo || c.atributo === atributo)); });
    return b.estado.condicoes.length < antes;
  }

  /* Modificadores NUMÉRICOS de lesões e traumas (ver DIVERGENCIAS). */
  function modificadorNumerico(b, periciaChave, atributo) {
    var n = 0, partes = [];
    lista(b.estado.lesoes).forEach(function (l) {
      if (l.curado) return;
      var t = K().LESOES.filter(function (x) { return x.id === l.ref; })[0];
      if (t && t.efeito && t.efeito.tipo === "modPericia" && t.efeito.pericias[periciaChave]) { n += t.efeito.pericias[periciaChave]; partes.push(t.nome); }
    });
    lista(b.estado.traumas).forEach(function (l) {
      if (l.curado) return;
      var t = K().TRAUMAS.filter(function (x) { return x.id === l.ref; })[0];
      if (!t || !t.efeito) return;
      if (t.efeito.tipo === "modPericia" && t.efeito.pericias[periciaChave]) { n += t.efeito.pericias[periciaChave]; partes.push(t.nome); }
      if (t.efeito.tipo === "modAtributo" && t.efeito.atributo === atributo) { n += t.efeito.valor; partes.push(t.nome); }
    });
    /* Bônus de itens (Gamma p. 52): os positivos param em +2 por teste; o
       +1 do Perito lendário fica fora desse limite. Penalidades somam. */
    var mais = 0, vistos = {};
    lista(b.itens).forEach(function (i) {
      var q = i.bonus && i.bonus[periciaChave];
      if (!q || vistos[i.catalogo || i.id] || !itemAtivo(b, i)) return;
      vistos[i.catalogo || i.id] = true;
      if (q > 0) mais += q; else n += q;
      partes.push(i.nome);
    });
    return { valor: n + Math.min(K().LIMITES.bonusNumerico, mais), positivo: Math.min(K().LIMITES.bonusNumerico, mais), negativo: n, fontes: partes };
  }

  /* Robusto e Resoluto: o total do patamar de agora, nunca acumulado. */
  function extraDaVocacao(b, recurso) {
    return habilidadesDoTipo(b, "recursoPorPatamar").reduce(function (n, h) { var m = motorDe(h, b); return m.recurso === recurso ? n + m.valor : n; }, 0);
  }
  function pvMax(b) {
    var n = b.recursos.pv.max + (b.evolucao && EV() ? EV().extra(b, "pv") : 0) + extraDaVocacao(b, "pv");
    lista(b.estado && b.estado.lesoes).forEach(function (l) { if (l.ref === "laceracao" && !l.curado) n -= 2; });
    return Math.max(1, n);
  }
  function pdMax(b) {
    var n = b.recursos.pd.max + (b.evolucao && EV() ? EV().extra(b, "pd") : 0) + extraDaVocacao(b, "pd");
    lista(b.estado && b.estado.traumas).forEach(function (l) { if (l.ref === "chaga" && !l.curado) n -= 2; });
    return Math.max(1, n);
  }
  /* Pontos de armadura gerais: os dos itens vestidos (+1 com Segredo do
     Aço). As proteções do Gamma valem só contra o tipo delas e guardam o
     próprio gasto (armadurasContra). */
  function armaduraMax(b) {
    var n = 0, vestindo = false, ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) { if (i.vestido && i.armadura > 0 && !i.contra && ativos.indexOf(i.id) >= 0) { n += i.armadura; vestindo = true; } });
    if (vestindo) habilidadesDoTipo(b, "armaduraExtra").forEach(function (h) { n += Number(motorDe(h, b).valor) || 1; });
    return n;
  }
  function armaduraAtual(b) { return Math.max(0, armaduraMax(b) - b.recursos.armaduraGasta); }
  /* As proteções que servem contra um dano: [{ item | temp, resta }]. */
  function armadurasContra(b, tipoDano, deFogo) {
    if (!tipoDano) return [];
    var l = [], ativos = vestidosAtivos(b);
    lista(b.itens).forEach(function (i) {
      if (!i.vestido || !i.contra || i.contra.indexOf(tipoDano) < 0 || ativos.indexOf(i.id) < 0) return;
      if ((i.contraFogo === "so" && !deFogo) || (i.contraFogo === "nao" && deFogo)) return;
      var resta = i.armadura - (i.armaduraGasta || 0);
      if (resta > 0) l.push({ item: i.id, nome: i.nome, resta: resta });
    });
    lista(b.estado.armaduraTemp).forEach(function (a, n) { if (a.contra.indexOf(tipoDano) >= 0 && a.valor > 0) l.push({ temp: n, nome: a.fonte, resta: a.valor }); });
    return l;
  }

  function condicoes(b) {
    var s = b.estado, l = [];
    if (s.morto) l.push("morto");
    if (s.colapso) l.push("colapso");
    if (s.morteLenta) l.push("morteLenta");
    if (s.moribundo) l.push("moribundo");
    if (s.inconsciente) l.push("inconsciente");
    if (s.caido) l.push("caido");
    if (s.pavor) l.push("pavor");
    if (s.perdeAcao) l.push("perdeAcao");
    condicoesAtivas(b).forEach(function (c) { if (l.indexOf(c.id) < 0) l.push(c.id); });
    return l;
  }
  var NOMES_CONDICAO = { morto: "Morto", colapso: "Colapso total", morteLenta: "Morte lenta", moribundo: "Moribundo", inconsciente: "Inconsciente", caido: "Caído", pavor: "Pavor", perdeAcao: "Perde a próxima ação" };
  Object.keys(K().CONDICOES).forEach(function (k) { if (!NOMES_CONDICAO[k]) NOMES_CONDICAO[k] = K().CONDICOES[k].nome; });

  /* ---------------------------------------------------------------
     CARGA, MÃOS E COMPRAS (Gamma pp. 82–84)
     --------------------------------------------------------------- */
  function capacidadeExtra(b) { var a = vestidosAtivos(b); return lista(b.itens).reduce(function (n, i) { return n + (i.capacidade && i.vestido && a.indexOf(i.id) >= 0 ? i.capacidade : 0); }, 0); }
  /* Item sem espaço informado (ficha antiga) não pesa: a tela mostra
     quantos faltam, para ninguém ficar lento sem saber por quê. */
  function carga(b) {
    var usados = 0, semEspaco = 0;
    lista(b.itens).forEach(function (i) {
      if (i.cosmetico || i.quantidade === 0) return;
      if (i.espacos === undefined) { semEspaco++; return; }
      usados += i.espacos * (i.quantidade || 1);
    });
    var fisico = dadoSemCarga(b), extra = capacidadeExtra(b);
    var limite = fisico + extra, max = fisico * 2 + extra;
    return { usados: usados, limite: limite, max: max, semEspaco: semEspaco, estado: usados > max ? "impossivel" : usados > limite ? "lento" : "livre" };
  }
  function dadoSemCarga(b) { return dadoDoAtributo(b, "fisico"); }

  function maosLivres(b) {
    var total = lista(b.estado.lesoes).some(function (l) { return l.ref === "semMao" && !l.curado; }) ? 1 : 2;
    var usadas = lista(b.itens).reduce(function (n, i) { return n + (i.empunhado ? (i.maos || 1) : 0); }, 0);
    return { total: total, usadas: usadas, livres: total - usadas };
  }
  /* A quantidade conta a unidade em uso, e as cargas são só dela: com unidades e
     sem carga, a que está em uso foi esvaziada à mão, ou por um defeito antigo.
     Não dá para saber qual, então não se recarrega nem se gasta outra sozinho. */
  function motivoSemCarga(i) { return i.cargas && !i.municaoDe && i.quantidade !== 0 && i.cargas.atual <= 0 ? i.nome + ": a unidade em uso está sem cargas. Ajuste as cargas ou a quantidade no modo Edição." : ""; }
  function itemDe(b, id) { return lista(b.itens).filter(function (i) { return i.id === id; })[0] || null; }
  function empunhar(b, id, ligar) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (!ligar) { delete i.empunhado; return { ok: true }; }
    if (i.empunhado) return { ok: true };
    if (i.quantidade === 0) return { ok: false, motivo: i.nome + " acabou." };
    var m = maosLivres(b);
    if ((i.maos || 1) > m.livres) return { ok: false, motivo: i.nome + " pede " + (i.maos || 1) + (i.maos === 2 ? " mãos" : " mão") + "; livres: " + Math.max(0, m.livres) + ". Guarde outro item antes." };
    i.empunhado = true;
    return { ok: true };
  }
  function vestir(b, id, ligar) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (!ligar) { i.vestido = false; delete i.vestidoEm; return { ok: true }; }
    if (i.vestido) return { ok: true };
    i.vestido = true;
    i.vestidoEm = 1 + lista(b.itens).reduce(function (n, x) { return Math.max(n, x.vestidoEm || 0); }, 0);
    delete i.empunhado;
    return { ok: true, semBeneficio: daBeneficio(i) && vestidosAtivos(b).indexOf(i.id) < 0 };
  }

  /* Proficiências: as da ficha, a do Marcial e as que vêm de habilidades
     de arma de fogo. Simples todo mundo sabe. */
  function proficiencias(b) {
    var l = lista(b.proficiencias).slice();
    lista(b.habilidades).forEach(function (h) { var p = obj(h.param).proficiencia; if (p && K().TREINOS[p] && l.indexOf(p) < 0) l.push(p); });
    if (temHabilidade(b, "segredo_do_aco") && l.indexOf("historica") < 0) l.push("historica");
    return l;
  }
  function ehDeFogo(i) { return !!i && (lista(i.props).indexOf("fogo") >= 0 || i.categoria === "fogo"); }
  function sabeUsar(b, i) {
    if (!i || !i.treino || i.treino === "simples") return true;
    if (proficiencias(b).indexOf(i.treino) >= 0) return true;
    return ehDeFogo(i) && (temHabilidade(b, "linha_de_tiro") || temHabilidade(b, "para_bellum"));
  }

  /* Espaços de compra por preço (1–6): total da categoria menos os
     perdidos; usados pelos itens comprados. */
  function espacosDeCompra(b) {
    var cat = K().RIQUEZAS[riquezaEfetiva(b)];
    return [1, 2, 3, 4, 5, 6].map(function (v) {
      var bruto = cat ? cat.espacos[v - 1] : 0;
      var total = bruto >= K().INFINITO ? bruto : Math.max(0, bruto - b.riqueza.perdidos[v - 1]);
      var usados = lista(b.itens).filter(function (i) { return i.compra === v; }).reduce(function (n, i) { return n + (i.quantidade === null || i.quantidade === undefined ? 1 : Math.max(1, i.quantidade)); }, 0);
      return { preco: v, romano: K().PRECOS[v].romano, total: total, usados: usados, livres: total >= K().INFINITO ? K().INFINITO : total - usados, infinito: total >= K().INFINITO };
    });
  }
  /* Herança (Beta): uma categoria acima. */
  function riquezaEfetiva(b) { var c = b.riqueza.categoria; return c ? Math.min(7, c + (temHabilidade(b, "heranca") ? 1 : 0)) : 0; }
  function espacoPara(b, preco) {
    if (!preco) return { preco: 0 };
    return espacosDeCompra(b).filter(function (e) { return e.preco >= preco && e.livres > 0; })[0] || null;
  }
  /* `modo`: "compra" gasta espaço; "recebido" não (cena, presente, van). */
  function receberItem(b, item, modo) {
    var i = normalizarItem(Object.assign({}, item, { id: novoId() }));
    delete i.compra;
    if (modo === "compra" && i.preco) {
      if (!b.riqueza.categoria) return { ok: false, motivo: "Escolha a categoria de riqueza antes de comprar." };
      var e = espacoPara(b, i.preco);
      if (!e) return { ok: false, motivo: "Sem espaço de compra " + K().PRECOS[i.preco].romano + " ou maior." };
      i.compra = e.preco;
    }
    b.itens.push(i);
    return { ok: true, item: i, espaco: i.compra || 0 };
  }
  /* Vender (ou devolver) libera o espaço que o item ocupava. */
  function venderItem(b, id) {
    var i = itemDe(b, id);
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    b.itens = b.itens.filter(function (x) { return x.id !== id; });
    return { ok: true, espaco: i.compra || 0, nome: i.nome };
  }

  /* Pontos de relação (Gamma p. 108): metade do dado de Emoção, mais os
     do Cativante. As fichas prontas trazem a distribuição delas. */
  function pontosDeRelacao(b) {
    var emo = b.evolucao && EV() ? EV().permanenteAtributo(b, "emocao") : b.base.atributos.emocao;
    var total = Math.floor(emo / 2), extra = habilidadesDoTipo(b, "relacoesExtra").reduce(function (n, h) { return n + motorDe(h, b).valor; }, 0);
    var gastos = lista(b.relacoes).reduce(function (n, r) { return n + (r.grau || 0); }, 0);
    var propria = !!(b.procedencia && b.procedencia.origem === "gamma" && gastos > total + extra);
    return { total: total + extra, base: total, extra: extra, gastos: gastos, livres: propria ? 0 : total + extra - gastos, propria: propria };
  }

  /* ---------------------------------------------------------------
     CRIAÇÃO
     --------------------------------------------------------------- */
  function habilidadeDoCatalogo(ref, param) {
    var cat = K().HABILIDADES[ref];
    return normalizarHabilidade({ id: novoId(), ref: ref, nome: cat ? cat.nome : ref, texto: cat ? cat.texto : "", param: param || {} });
  }

  /* Uma CÓPIA de um preset: ids próprios, procedência e os números
     impressos. Nada é recalculado. */
  function dePreset(id, agora) {
    var p = K().preset(id);
    if (!p) return null;
    var v = fichaVazia(K().PERFIS_REGRAS[p.perfilRegras].ambientacao);
    v.modoCriacao = "pronta";
    v.natureza = p.natureza || "";
    v.progressao = p.progressao || "";
    v.proficiencias = lista(p.proficiencias).slice();
    v.riqueza.categoria = p.riqueza || 0;
    if (p.vocacao) v.vocacao = { id: p.vocacao.id, nome: "", personalizada: false, escolhas: copiar(p.vocacao.escolhas || {}) };
    var originais = p.habilidades.filter(function (h) { return K().HABILIDADES_LEGADAS[h.id]; }).map(function (h) { var l = K().HABILIDADES_LEGADAS[h.id]; return { ref: h.id, nome: l.nome, texto: l.texto, fonte: l.fonte }; });
    v.procedencia = { preset: p.id, nome: p.nome, fonte: p.fonte, pagina: p.pagina || null, versaoDados: K().VERSAO_DADOS, copiadoEm: agora || new Date().toISOString(), atributosImpressos: copiar(p.atributosImpressos || {}), origem: K().PERFIS_REGRAS[p.perfilRegras].fonte, habilidadesOriginais: originais };
    v.perfil = p.perfil;
    var oc = K().OCUPACOES.filter(function (o) { return o.nome === p.ocupacao; })[0];
    v.ocupacao = { id: oc ? oc.id : "", nome: p.ocupacao, personalizada: !oc && !!p.ocupacao };
    v.nivel = p.nivel;
    v.idade = p.idade ? String(p.idade) : "";
    v.resumo = p.resumo || "";
    v.base.atributos = copiar(p.atributos);
    /* A chave já entra unificada (a cópia não precisa de "origens"); o
       rótulo impresso (Inspecionar, Ofício…) fica. */
    v.base.pericias = unirPericias(p.pericias.map(function (x) {
      var ch = K().chaveDePericia(x.chave);
      var e = normalizarPericia(Object.assign({ id: novoId() }, x, { chave: ch, rotuloImpresso: x.rotuloImpresso || (ch !== x.chave && ROTULO_DE_ALIAS[x.chave] ? ROTULO_DE_ALIAS[x.chave] : "") }));
      if (p.atributosImpressos && p.atributosImpressos[x.chave]) e.atributoImpresso = p.atributosImpressos[x.chave];
      return e;
    }), null);
    v.recursos = { pv: { max: p.pv, atual: p.pv }, pd: { max: p.pd, atual: p.pd }, naoLetal: 0, armaduraGasta: 0, pvTemp: 0, pdTemp: 0 };
    v.habilidades = p.habilidades.map(function (h) {
      var leg = K().HABILIDADES_LEGADAS[h.id], ref = K().refDeHabilidade(h.id);
      var hb = habilidadeDoCatalogo(ref, h.param || (leg && leg.param) || {});
      if (h.texto || (leg && leg.textoAtual)) hb.texto = h.texto || leg.textoAtual;
      hb.origem = ref === K().HABILIDADE_DE_PERFIL[p.perfil] ? "perfil" : K().HABILIDADES[ref].vocacao ? "vocacao" : "";
      return hb;
    });
    v.itens = p.itens.map(function (i) { return normalizarItem(Object.assign({ id: novoId() }, i)); });
    v.relacoes = p.relacoes.map(function (r) { return normalizarRelacao(Object.assign({ id: novoId() }, r)); });
    return normalizar(v);
  }

  /* ---------------------------------------------------------------
     PERFIL E VOCAÇÃO: trocar tira a habilidade da escolha anterior e põe
     a da nova. É a mesma função na criação, na ficha e na revisão.
     --------------------------------------------------------------- */
  function trocarHabilidade(b, origem, refAntes, ref, param) {
    var ja = lista(b.habilidades).filter(function (h) { return h.ref && h.ref === ref && (h.origem === origem || !h.origem); })[0];
    b.habilidades = lista(b.habilidades).filter(function (h) { return h === ja || !(h.origem === origem || (!h.origem && refAntes && h.ref === refAntes)); });
    if (!ref) return;
    if (ja) { ja.origem = origem; if (param) ja.param = Object.assign({}, ja.param, param); return; }
    var h = habilidadeDoCatalogo(ref, param || {});
    h.origem = origem;
    b.habilidades.push(h);
  }
  function definirPerfil(b, id) {
    var antes = K().HABILIDADE_DE_PERFIL[b.perfil] || "";
    b.perfil = K().PERFIS[id] ? id : "";
    trocarHabilidade(b, "perfil", antes, K().HABILIDADE_DE_PERFIL[b.perfil] || "");
    return b;
  }
  /* As escolhas de dentro da vocação: atributo (Focado), perícia (Perito)
     e proficiência (Marcial). Devolve o que falta. */
  function escolhaDaVocacao(id) {
    var v = K().vocacao(id), h = v && K().HABILIDADES[v.habilidade];
    return (h && h.motor && h.motor.escolha) || "";
  }
  function definirVocacao(b, id, escolhas) {
    var antes = K().vocacao(b.vocacao.id), v = K().vocacao(id), e = obj(escolhas);
    var pede = v ? escolhaDaVocacao(id) : "";
    var guarda = {}, param = {};
    if (pede === "atributo" && K().ATRIBUTOS[e.atributo]) { guarda.atributo = e.atributo; param.atributo = e.atributo; }
    if (pede === "proficiencia" && (e.proficiencia === "historica" || e.proficiencia === "tatica")) { guarda.proficiencia = e.proficiencia; param.proficiencia = e.proficiencia; }
    if (pede === "pericia" && e.pericia) { guarda.pericia = texto(e.pericia, 60); param.pericia = guarda.pericia; }
    b.vocacao = v ? { id: v.id, nome: v.nome, personalizada: false, escolhas: guarda } : { id: "", nome: texto(e.nome, 80), personalizada: !!e.nome, escolhas: {} };
    /* Os poderes do Talentoso só fazem sentido com ela. */
    if (!v || v.habilidade !== "voc_talentoso") b.habilidades = lista(b.habilidades).filter(function (h) { return h.origem !== "talentoso"; });
    trocarHabilidade(b, "vocacao", antes ? antes.habilidade : "", v ? v.habilidade : "", param);
    /* Vocação Homebrew sem uma habilidade do catálogo: vale o texto dela. */
    if (v && v.homebrew && !v.habilidade && v.texto) b.habilidades.push(normalizarHabilidade({ nome: v.nome, texto: v.texto, origem: "vocacao" }));
    return b;
  }

  /* ---------------------------------------------------------------
     CRIAÇÃO RÁPIDA (Gamma pp. 88–99). Função pura: a tela guarda só as
     escolhas e a ficha é montada do zero a cada vez — voltar e trocar
     uma delas não deixa resto da anterior.
     --------------------------------------------------------------- */
  function conferirRapida(o) {
    var erros = [], d = obj(o), e = obj(d.escolhas);
    var oc = K().ocupacao(d.ocupacaoId), v = K().vocacao(d.vocacaoId);
    if (!K().PERFIS[d.perfil]) erros.push("Escolha o perfil.");
    if (!v) erros.push("Escolha a vocação.");
    if (!oc || !oc.atributos) erros.push("Escolha a ocupação.");
    var pede = v ? escolhaDaVocacao(v.id) : "";
    if (pede === "atributo" && !K().ATRIBUTOS[e.atributo]) erros.push(v.nome + ": escolha o atributo.");
    if (pede === "pericia" && !e.pericia) erros.push(v.nome + ": escolha a perícia.");
    if (pede === "proficiencia" && ["historica", "tatica"].indexOf(e.proficiencia) < 0) erros.push(v.nome + ": escolha armas históricas ou táticas.");
    return { ok: !erros.length, erros: erros, pede: pede };
  }
  function deRapida(o) {
    var c = conferirRapida(o), d = obj(o);
    if (!c.ok) return { ok: false, erros: c.erros };
    var oc = K().ocupacao(d.ocupacaoId);
    var v = fichaVazia(d.ambientacao);
    v.modoCriacao = "rapida";
    v.progressao = "gamma";
    v.nivel = 1;
    v.conceito = texto(d.conceito, 300);
    v.idade = texto(d.idade, 20); v.historia = texto(d.historia, 6000); v.aparencia = texto(d.aparencia, 2000);
    v.ocupacao = { id: oc.id, nome: oc.nome, personalizada: false };
    v.natureza = oc.natureza;
    v.base.atributos = copiar(oc.atributos);
    v.base.pericias = unirPericias(lista(oc.pericias).map(function (ch) { return { chave: ch, dado: 6 }; }).concat(lista(oc.aptidoes).map(function (a) { return { chave: "aptidao", especializacao: a, dado: 6 }; })), null);
    v.recursos.pv = { max: oc.pv, atual: oc.pv };
    v.recursos.pd = { max: oc.pd, atual: oc.pd };
    v.riqueza.categoria = K().RIQUEZA_INICIAL;
    definirPerfil(v, d.perfil);
    if (oc.homebrew && oc.habilidade) { var ho = habilidadeDoCatalogo(oc.habilidade, {}); ho.origem = "ocupacao"; v.habilidades.push(ho); }
    var esc = obj(d.escolhas);
    /* Perito em Aptidão: a especialização pode ser nova. */
    if (c.pede === "pericia" && String(esc.pericia).indexOf("aptidao:") === 0) {
      var nomeEsp = texto(esc.especializacao || String(esc.pericia).slice(8), 40);
      if (!v.base.pericias.some(function (p) { return chaveComEsp(p) === "aptidao:" + nomeEsp.toLowerCase(); })) v.base.pericias.push(normalizarPericia({ chave: "aptidao", especializacao: nomeEsp, dado: 4 }));
      esc = Object.assign({}, esc, { pericia: "aptidao:" + nomeEsp.toLowerCase() });
    }
    definirVocacao(v, d.vocacaoId, esc);
    var poder = obj(d.poder);
    if (K().vocacao(d.vocacaoId).habilidade === "voc_talentoso" && texto(poder.nome, 80).trim()) {
      v.habilidades.push(normalizarHabilidade({ nome: poder.nome, texto: poder.texto, origem: "talentoso" }));
    }
    var falhas = [];
    lista(d.itens).forEach(function (id) { var it = K().itemDoCatalogo(id); if (!it) return; var r = receberItem(v, it, "compra"); if (!r.ok) falhas.push(it.nome + ": " + r.motivo); });
    if (falhas.length) return { ok: false, erros: falhas };
    /* Vestir e empunhar o que couber, na ordem escolhida. */
    if (d.equipar !== false) v.itens.forEach(function (i) {
      if (i.vestivel && vestidosAtivos(v).length < MAX_VESTIDOS) vestir(v, i.id, true);
      else if (i.tipo === "arma" && (i.maos || 1) <= maosLivres(v).livres) empunhar(v, i.id, true);
    });
    v.relacoes = lista(d.relacoes).map(function (r) { return normalizarRelacao(Object.assign({}, r, { id: novoId() })); }).slice(0, 24);
    v.escolhas = { modo: "rapida", perfil: d.perfil, vocacao: d.vocacaoId, ocupacao: d.ocupacaoId, menteInicial: v.base.atributos.mente, versaoDados: K().VERSAO_DADOS };
    v.recursos.pv.atual = pvMax(v);
    v.recursos.pd.atual = pdMax(v);
    return { ok: true, bloco: normalizar(v) };
  }

  /* Revisão assistida de uma ficha antiga: só aplica o que a pessoa
     escolheu. PV, PD, dados e investimentos já existentes ficam. */
  function revisar(b, o) {
    var d = obj(o);
    if (d.vocacaoId) definirVocacao(b, d.vocacaoId, d.escolhas);
    if (K().NATUREZAS[d.natureza]) b.natureza = d.natureza;
    if (d.riqueza !== undefined) b.riqueza.categoria = inteiro(d.riqueza, 0, 7, b.riqueza.categoria);
    if (d.seguirGamma === true) b.progressao = "gamma";
    if (d.seguirGamma === false) b.progressao = "";
    b.historico.push({ quando: new Date().toISOString(), tipo: "revisao", texto: "Revisão assistida para o Playtest Gamma" + (d.vocacaoId && b.vocacao.nome ? ": vocação " + b.vocacao.nome : "") + (d.natureza ? "; natureza " + K().NATUREZAS[d.natureza].nome : "") + ".", corrigido: false });
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, pdMax(b));
    return b;
  }

  /* ---------------------------------------------------------------
     O RESUMO QUE A MESA LÊ
     --------------------------------------------------------------- */
  function resumoParaMesa(bruto) {
    var b = normalizar(bruto);
    return {
      ambientacao: b.ambientacao,
      perfil: b.perfil, perfilNome: b.perfil ? K().PERFIS[b.perfil].nome : "",
      vocacao: b.vocacao.nome, natureza: b.natureza,
      ocupacao: b.ocupacao.nome, nivel: b.nivel, patamar: patamarDe(b), progressao: b.progressao,
      atributos: { fisico: dadoDoAtributo(b, "fisico"), mente: dadoDoAtributo(b, "mente"), emocao: dadoDoAtributo(b, "emocao") },
      pv: { atual: b.recursos.pv.atual, max: pvMax(b), naoLetal: b.recursos.naoLetal, temp: b.recursos.pvTemp },
      pd: { atual: b.recursos.pd.atual, max: pdMax(b), temp: b.recursos.pdTemp },
      carga: carga(b),
      armadura: { atual: armaduraAtual(b), max: armaduraMax(b) },
      pavor: b.estado.pavor,
      condicoes: condicoes(b),
      lesoes: b.estado.lesoes.length,
      traumas: b.estado.traumas.filter(function (t) { return !t.curado; }).length,
      preset: b.procedencia ? b.procedencia.preset : "",
      evolucao: global.RAMAOrdem2Evolucao ? global.RAMAOrdem2Evolucao.resumo(b) : null,
      paranormal: global.RAMAOrdem2Paranormal ? global.RAMAOrdem2Paranormal.resumo(b) : null,
    };
  }

  /* Uma alteração com id: repetir o mesmo id não aplica de novo. */
  function aplicarOperacao(b, opId, fn) {
    if (opId && b.operacoes.indexOf(opId) >= 0) return { ok: true, repetida: true, eventos: [] };
    var copia = copiar(b);
    var r = fn(copia) || { ok: true };
    if (r.ok === false) return r;
    Object.keys(copia).forEach(function (k) { b[k] = copia[k]; });
    if (opId) { b.operacoes.push(opId); b.operacoes = b.operacoes.slice(-MAX_OPS); }
    return r;
  }

  /* O preset mudou desde a cópia? Só para AVISAR — a ficha não muda. */
  function presetDesatualizado(b) {
    return !!(b.procedencia && b.procedencia.preset && b.procedencia.versaoDados && b.procedencia.versaoDados !== K().VERSAO_DADOS);
  }

  global.RAMAOrdem2 = {
    VERSAO: VERSAO,
    fichaVazia: fichaVazia,
    normalizar: normalizar,
    estadoVazio: estadoVazio,
    normalizarItem: normalizarItem, normalizarRelacao: normalizarRelacao, normalizarHabilidade: normalizarHabilidade, normalizarEfeito: normalizarEfeito, normalizarPericia: normalizarPericia,
    novoId: novoId, copiar: copiar, inteiro: inteiro, texto: texto, faces: faces,
    pericia: pericia, atributoBase: atributoBase, nomeDaPericia: nomeDaPericia,
    passoDado: passoDado, dadoDoAtributo: dadoDoAtributo, dadoDaPericia: dadoDaPericia,
    modificadorNumerico: modificadorNumerico,
    pvMax: pvMax, pdMax: pdMax, armaduraMax: armaduraMax, armaduraAtual: armaduraAtual,
    condicoes: condicoes, NOMES_CONDICAO: NOMES_CONDICAO,
    habilidadePorRef: habilidadePorRef, temHabilidade: temHabilidade, motorDe: motorDe, habilidadesDoTipo: habilidadesDoTipo,
    habilidadeDoCatalogo: habilidadeDoCatalogo,
    dePreset: dePreset, conferirRapida: conferirRapida, deRapida: deRapida, revisar: revisar,
    definirPerfil: definirPerfil, definirVocacao: definirVocacao, escolhaDaVocacao: escolhaDaVocacao,
    patamarDe: patamarDe, bonusDoPerito: bonusDoPerito, facesDoPerito: facesDoPerito, chaveComEsp: chaveComEsp,
    condicao: condicao, condicoesAtivas: condicoesAtivas, passosDeCondicoes: passosDeCondicoes, darCondicao: darCondicao, tirarCondicao: tirarCondicao, semAcao: semAcao,
    MAX_VESTIDOS: MAX_VESTIDOS, vestidosAtivos: vestidosAtivos, daBeneficio: daBeneficio, itemAtivo: itemAtivo, motivoSemCarga: motivoSemCarga, itemDe: itemDe, vestir: vestir, empunhar: empunhar, maosLivres: maosLivres,
    carga: carga, armadurasContra: armadurasContra, proficiencias: proficiencias, sabeUsar: sabeUsar, ehDeFogo: ehDeFogo,
    espacosDeCompra: espacosDeCompra, riquezaEfetiva: riquezaEfetiva, espacoPara: espacoPara, receberItem: receberItem, venderItem: venderItem, pontosDeRelacao: pontosDeRelacao,
    resumoParaMesa: resumoParaMesa, aplicarOperacao: aplicarOperacao, presetDesatualizado: presetDesatualizado,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/regras.js */

/* >>> js/ordem2/motor.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · o motor (v9.0)
   ---------------------------------------------------------------------
   Puro: quem rola passa o rolador. Roda igual no navegador (ficha sem
   campanha) e no servidor (campanha, backend/Ordem2.gs).

   O TESTE (Alpha pp. 18–20; Beta pp. 10–12)
     montar(b, pedido, ctx)   os dados de teste (atributo + perícia +
                              bônus), os passos com a fonte, o pavor
                              separado, custos e modificador numérico
     rolar(m, rolador)        as faces
     resolver(m, rolagem, p)  pós-rolagem (Análise ±1, rerrolagens,
                              Mentoria, escolha dos três somados) →
                              anulados pelo pavor, soma, RA, RB, crítico
                              e falha crítica pelos SOBREVIVENTES

   A FICHA DEPOIS DO TESTE
     aposTeste      Ímpeto na falha, pavor que termina no 1, lobo ferido
     aplicarDano    físico/emocional, não letal anotado, armadura (−10,
                    uma por ocorrência), gatilhos de lesão e trauma
     resolverPendente  a máquina de lesão (Beta p. 21–22) e de trauma
                    (p. 23); no Alpha fiel, os testes da p. 26
     fimDeRodada / fimDeCena / inicioDeCena / novaMissao

   Decisões de implementação: RAMAOrdem2Catalogo.DECISOES.
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }

  var MAX_DADOS_ROLADOS = 4;
  var MAX_DADOS_SOMADOS = 3;
  /* Ataque, lesão, trauma e mentoria: 7. Um teste comum: 10 (Gamma p. 49). */
  var DT_PADRAO = 7;
  function dtComum() { return K().DT_COMUM; }

  /* v9.4: uma regra só — nada depende do playtest de origem da ficha. */

  /* ---------------------------------------------------------------
     MONTAR
     --------------------------------------------------------------- */
  function montar(b, pedido, ctx) {
    var p = obj(pedido), c = obj(ctx);
    var usar = obj(p.usar);
    var fontes = [];
    var per = p.pericia ? R().pericia(b, p.pericia) : null;
    if (p.pericia && !per) return { ok: false, motivo: "Perícia não encontrada nesta ficha." };
    var atributo = K().ATRIBUTOS[p.atributo] ? p.atributo : (per ? R().atributoBase(b, per.chave) : "");
    if (!atributo) return { ok: false, motivo: "Escolha o atributo do teste." };
    var atributoBase = per ? R().atributoBase(b, per.chave) : atributo;

    var permitir20 = c.permitir20 === true;
    var dAt = R().dadoDoAtributo(b, atributo);
    var dPe = per ? R().dadoDaPericia(b, per) : 0;
    var passosA = 0, passosP = 0, aumentos = 0;
    var ataque = p.tipo === "ataque" || p.manobra === true;
    var arma = p.arma ? lista(b.itens).filter(function (i) { return i.id === p.arma; })[0] : null;
    /* No máximo dois aumentos por teste (Gamma p. 52); reduções somam. */
    function passo(alvo, n, fonte) {
      if (!n) return;
      var vale = n;
      if (n > 0) { vale = Math.min(n, Math.max(0, K().LIMITES.aumentos - aumentos)); aumentos += vale; }
      if (alvo === "atributo" || !per) passosA += vale; else passosP += vale;
      fontes.push({ tipo: "passo", alvo: alvo === "atributo" || !per ? "atributo" : "pericia", n: vale, fonte: fonte + (vale !== n ? " (limite de 2 aumentos)" : "") });
    }
    lista(p.passos).forEach(function (x) { var o = obj(x); passo(o.alvo, Math.max(-4, Math.min(4, Math.floor(Number(o.n) || 0))), String(o.fonte || "Mestre").slice(0, 60)); });
    /* Passos sem alvo prescrito: a tela pergunta; padrão, a perícia. */
    var alvoSemPrescricao = p.alvoDosPassos === "atributo" ? "atributo" : "pericia";
    lista(b.efeitos).forEach(function (e) { if (e.tipo === "passoTodos") passo(alvoSemPrescricao, e.n, e.fonte || "efeito"); });
    if (b.estado.caido && ataque && p.alcance !== "distancia") passo(alvoSemPrescricao, -1, "Caído");
    R().passosDeCondicoes(b, { pericia: per ? per.chave : "", ataque: ataque }).forEach(function (x) { passo(alvoSemPrescricao, x.n, x.fonte); });
    if (p.movimento === true && b.estado.lesoes.some(function (l) { return l.ref === "semPe" && !l.curado; })) passo(alvoSemPrescricao, -2, "Perna Perdida");
    if (ataque && arma) {
      var props = lista(arma.props);
      if (!R().sabeUsar(b, arma)) passo(alvoSemPrescricao, -2, "Sem proficiência com " + arma.nome);
      if (props.indexOf("desbalanceada") >= 0) passo(alvoSemPrescricao, -1, "Desbalanceada");
      if (props.indexOf("funcional") >= 0 && p.manobra === true) passo(alvoSemPrescricao, 1, "Funcional");
      if (arma.passoCurto && p.alcance === "distancia" && p.longo !== true) passo(alvoSemPrescricao, arma.passoCurto, arma.nome + " (alcance curto)");
    }
    /* Roupa que exige treino e a pessoa não sabe usar (p. 85). */
    if (atributo === "fisico" && lista(b.itens).some(function (i) { return i.vestido && i.tipo !== "arma" && !R().sabeUsar(b, i); })) passo(alvoSemPrescricao, -2, "Vestuário sem treino");
    if (p.ferramenta && !lista(b.itens).some(function (i) { return i.ferramenta === p.ferramenta && i.quantidade !== 0; })) passo(alvoSemPrescricao, -2, "Sem a ferramenta certa");
    R().habilidadesDoTipo(b, "passoComPvBaixo").forEach(function () {
      if (b.recursos.pv.atual <= Math.floor(R().pvMax(b) / 2)) passo(alvoSemPrescricao, 1, "Instinto de Sobrevivência");
    });
    dAt = R().passoDado(dAt, passosA, permitir20);
    if (per) dPe = R().passoDado(dPe, passosP, permitir20);

    var dados = [{ faces: dAt, fonte: K().ATRIBUTOS[atributo].nome, tipo: "atributo" }];
    if (per) dados.push({ faces: dPe, fonte: R().nomeDaPericia(b, per), tipo: "pericia" });

    var custos = { pd: 0, pv: 0, espacos: {}, reservas: [], itens: [] };
    function bonus(faces, fonte, extra) { dados.push(Object.assign({ faces: faces, fonte: fonte, tipo: "bonus" }, extra || {})); }
    lista(p.bonus).forEach(function (x) { var o = obj(x); bonus(R().faces(o.faces, 6), String(o.fonte || "bônus").slice(0, 60)); });

    /* Habilidades ANTES da rolagem. */
    if (usar.impeto !== undefined && usar.impeto !== null) {
      var hi = R().habilidadesDoTipo(b, "impeto")[0];
      if (!hi) return { ok: false, motivo: "Esta ficha não tem Ímpeto." };
      var mi = R().motorDe(hi, b), op = mi.opcoes[Number(usar.impeto)];
      if (!op || op.efeito !== "dado") return { ok: false, motivo: "Opção de Ímpeto inválida para um teste." };
      if (hi.estado.espacos < op.custo) return { ok: false, motivo: "Ímpeto: faltam espaços (" + hi.estado.espacos + "/" + op.custo + ")." };
      custos.espacos[hi.id] = (custos.espacos[hi.id] || 0) + op.custo;
      bonus(op.faces, "Ímpeto (" + op.custo + " espaço" + (op.custo > 1 ? "s" : "") + ")");
    }
    /* Habilidades que dão um dado por PD: Foco Mental, Focado, Sorrateiro,
       Linha de Tiro, Marcial… `usar.habilidades` traz os ids; os nomes
       antigos (focoMental, sorrateiro, linhaDeTiro) continuam aceitos. */
    var escolhidas = lista(usar.habilidades).map(String), erroHab = "";
    function porTipo(tipo, fn, falta) {
      var h = R().habilidadesDoTipo(b, tipo).filter(function (x) { return fn(R().motorDe(x, b)); })[0];
      if (!h) erroHab = erroHab || falta; else if (escolhidas.indexOf(h.id) < 0) escolhidas.push(h.id);
    }
    if (usar.focoMental) porTipo("dadoPorPd", function (m) { return !!m.atributo; }, "Esta ficha não tem Foco Mental.");
    if (usar.sorrateiro) porTipo("dadoPorPd", function (m) { return !!m.pericias; }, "Esta ficha não tem Sorrateiro.");
    if (usar.linhaDeTiro) porTipo("dadoEmAtaque", function (m) { return !!m.categoria; }, "Esta ficha não tem Linha de Tiro.");
    escolhidas.forEach(function (hid) {
      if (erroHab) return;
      var h = lista(b.habilidades).filter(function (x) { return x.id === hid; })[0], m = h && R().motorDe(h, b);
      if (!m || (m.tipo !== "dadoPorPd" && m.tipo !== "dadoEmAtaque")) { erroHab = "Habilidade não encontrada nesta ficha."; return; }
      var serve = cabeNoTeste(b, m, { atributo: atributo, pericia: per ? per.chave : "", ataque: ataque, arma: arma });
      if (!serve.ok) { erroHab = h.nome + " " + serve.motivo; return; }
      custos.pd += m.pd; bonus(m.faces, h.nome + " (" + m.pd + " PD)");
    });
    if (erroHab) return { ok: false, motivo: erroHab };
    /* Itens com dado bônus (corda, binóculos, kit): a pessoa marca. */
    var erroItem = "";
    lista(usar.itens).forEach(function (iid) {
      var i = R().itemDe(b, String(iid));
      if (!i || !i.dadoEm || i.quantidade === 0) { erroItem = "Item sem dado bônus."; return; }
      if (!per || i.dadoEm.pericia !== per.chave) { erroItem = i.nome + " vale em " + K().nomeDaPericia(null, i.dadoEm.pericia) + "."; return; }
      bonus(i.dadoEm.faces, i.nome, i.dadoEm.acabaNoUm ? { acaba: i.id } : null);
    });
    if (erroItem) return { ok: false, motivo: erroItem };
    /* Examinar: Observador soma um dado; Obcecado por Detalhes, +1. */
    var bonusExaminar = 0;
    if (p.examinar === true) {
      R().habilidadesDoTipo(b, "duasPericias").forEach(function (h) { var m = R().motorDe(h, b); if (m.examinar) bonus(m.examinar, h.nome); });
      R().habilidadesDoTipo(b, "bonusExaminar").forEach(function (h) { bonusExaminar += R().motorDe(h, b).valor || 1; });
    }
    /* A arma: munição, cargas e estar na mão (só itens do Gamma, que
       dizem quantas mãos pedem). */
    if (p.tipo === "ataque" && arma) {
      if (arma.quantidade === 0) return { ok: false, motivo: arma.nome + " acabou." };
      if (arma.maos && !arma.empunhado) return { ok: false, motivo: "Empunhe " + arma.nome + " antes de atacar (sacar é ação livre, com −1 passo na rodada)." };
      if (R().condicao(b, "agarrado") && arma.maos && lista(arma.props).indexOf("pequena") < 0) return { ok: false, motivo: "Agarrado, você só ataca com armas pequenas." };
      if (p.arremesso === true && lista(arma.props).indexOf("arremessavel") < 0) return { ok: false, motivo: arma.nome + " não é de arremesso." };
      var tiros = p.rajada === true ? 10 : 1;
      if (p.rajada === true && lista(arma.props).indexOf("rajada") < 0) return { ok: false, motivo: arma.nome + " não faz rajada." };
      if (arma.municao) {
        if (arma.municao.atual < tiros) return { ok: false, motivo: arma.nome + ": munição " + arma.municao.atual + "/" + arma.municao.capacidade + (p.rajada === true ? " (a rajada gasta 10)." : ". Recarregue.") };
        custos.itens.push({ id: arma.id, municao: tiros });
      } else if (arma.cargas) {
        if (arma.cargas.atual < 1) return { ok: false, motivo: arma.nome + " está sem carga." };
        custos.itens.push({ id: arma.id, cargas: 1 });
      }
    }
    /* O lobo (Espectro): +d6 nos ataques corpo a corpo, se não estiver ferido. */
    if (p.tipo === "ataque" && p.alcance === "corpo" && usar.parceiro !== false) {
      R().habilidadesDoTipo(b, "parceiro").forEach(function (h) {
        if (!h.estado.indisponivel) bonus(R().motorDe(h, b).faces, h.nome, { parceiro: h.id });
      });
    }
    lista(usar.reservas).forEach(function (rid) {
      var achou = null, hab = null;
      lista(b.estado.reservas).forEach(function (r) { if (r.id === rid) achou = r; });
      if (!achou) lista(b.habilidades).forEach(function (h) { lista(h.estado.reserva).forEach(function (r) { if (r.id === rid) { achou = r; hab = h; } }); });
      if (!achou) return;
      custos.reservas.push({ id: rid, hab: hab ? hab.id : "" });
      bonus(achou.faces, (achou.fonte || (hab ? hab.nome : "Reserva")) + (achou.alvo ? " · " + achou.alvo : ""));
    });

    /* Pavor (Gamma p. 61): controlar (1 PD por passo, piso d4) ou abraçar
       (5 PD: vira dado bônus SÓ neste teste). */
    var pavor = b.estado.pavor || 0;
    var pv = obj(usar.pavor);
    var reduzir = Math.max(0, Math.min(5, Math.floor(Number(pv.controlar) || 0)));
    if (pavor && reduzir) {
      custos.pd += reduzir;
      for (var i = 0; i < reduzir; i++) pavor = R().passoDado(pavor, -1, false);
      fontes.push({ tipo: "pavor", texto: "Pavor controlado: −" + reduzir + " passo(s) (piso d4)" });
    }
    var abracado = false;
    if (pavor && pv.abracar) {
      custos.pd += 5;
      bonus(pavor, "Pavor abraçado (5 PD)");
      abracado = true;
      pavor = 0;
    }
    if (!b.estado.pavor && (reduzir || pv.abracar)) return { ok: false, motivo: "Sem dado de pavor." };

    if (dados.length > MAX_DADOS_ROLADOS) return { ok: false, motivo: "No máximo dois dados bônus por teste — quatro dados no total (Gamma p. 53). Tire " + (dados.length - MAX_DADOS_ROLADOS) + "." };
    if (custos.pd && custoReal(b, custos.pd) > pontos(b, "pd")) return { ok: false, motivo: "PD insuficiente (" + pontos(b, "pd") + "/" + custoReal(b, custos.pd) + ")." };

    var mod = R().modificadorNumerico(b, per ? per.chave : "", atributo);
    /* Bônus numéricos somam no máximo +2 (o +1 do Perito lendário fica de
       fora); penalidades não têm limite (Gamma p. 52). */
    var doMestre = Math.floor(Number(p.modificador) || 0);
    var perito = R().bonusDoPerito(b, per);
    var modificador = Math.min(K().LIMITES.bonusNumerico, mod.positivo + bonusExaminar + Math.max(0, doMestre)) + perito + mod.negativo + Math.min(0, doMestre);
    if (perito) mod.fontes.push("Perito (lenda)");
    if (bonusExaminar) mod.fontes.push("Obcecado por Detalhes");
    var criticoMin = 6;
    if (ataque && arma && (arma.efeitos.indexOf("critico5") >= 0 || lista(arma.props).indexOf("certeira") >= 0)) criticoMin = 5;
    /* Examinar (e qualquer teste marcado semDt) não tem DT: o resultado é
       comparado com as linhas do quadro, não com 7; sem DT, não há
       "falha" para o Ímpeto. */
    var dt = p.semDt === true ? null : p.dt === null || p.dt === undefined || p.dt === "" ? (p.tipo === "oposto" ? null : ["ataque", "lesao", "trauma"].indexOf(p.tipo) >= 0 ? DT_PADRAO : dtComum()) : Math.max(0, Math.floor(Number(p.dt)));

    return {
      ok: true,
      montagem: {
        rotulo: String(p.rotulo || (per ? R().nomeDaPericia(b, per) : K().ATRIBUTOS[atributo].nome)).slice(0, 120),
        tipo: ["simples", "oposto", "estendido", "ataque", "lesao", "trauma"].indexOf(p.tipo) >= 0 ? p.tipo : "simples",
        atributo: atributo, atributoBase: atributoBase, atributoTrocado: atributo !== atributoBase,
        pericia: per ? per.id : "", periciaChave: per ? per.chave : "",
        dados: dados, pavor: pavor, pavorAbracado: abracado,
        dt: dt, modificador: modificador, fontesModificador: mod.fontes.concat(Number(p.modificador) ? ["Mestre (" + (p.modificador > 0 ? "+" : "") + p.modificador + ")"] : []),
        fontes: fontes, custos: custos, criticoMin: criticoMin,
        arma: arma ? arma.id : "", alcance: p.alcance === "distancia" ? "distancia" : (p.alcance === "corpo" ? "corpo" : ""),
        examinar: p.examinar === true, regras: K().REGRAS.versao,
        /* Teste banal (Gamma p. 91): a falha não enche o Ímpeto. */
        banal: p.banal === true, manobra: p.manobra === true, rajada: p.rajada === true && p.tipo === "ataque", social: SOCIAIS.indexOf(per ? per.chave : "") >= 0,
      },
    };
  }

  var SOCIAIS = ["persuasao", "enganacao", "intimidar"];
  /* Um dado por PD serve neste teste? Também responde à tela. */
  function cabeNoTeste(b, m, t) {
    if (m.tipo === "dadoEmAtaque") {
      if (!t.ataque) return { ok: false, motivo: "vale em testes de ataque." };
      if (m.categoria === "fogo" && !R().ehDeFogo(t.arma)) return { ok: false, motivo: "vale em ataques com arma de fogo." };
      if (m.categoria && m.categoria !== "fogo" && (!t.arma || t.arma.categoria !== m.categoria)) return { ok: false, motivo: "não vale com esta arma." };
      return { ok: true };
    }
    if (m.pericias) return m.pericias.indexOf(t.pericia) >= 0 ? { ok: true } : { ok: false, motivo: "vale só em " + m.pericias.map(function (k) { return K().nomeDaPericia(null, k); }).join(" e ") + "." };
    if (!m.atributo) return { ok: false, motivo: "ainda não tem o atributo escolhido." };
    return m.atributo === t.atributo ? { ok: true } : { ok: false, motivo: "vale em testes com " + K().ATRIBUTOS[m.atributo].nome + "." };
  }

  /* ---------------------------------------------------------------
     ROLAR E RESOLVER
     --------------------------------------------------------------- */
  function rolar(m, rolador) {
    return { faces: m.dados.map(function (d) { return rolador(d.faces); }), pavor: m.pavor ? rolador(m.pavor) : 0 };
  }

  /* Pós-rolagem: `pos` = { ajustes: [{indice, delta}], trocas: [{indice,
     valor, fonte}], soma: [indices] }. Trocas e ajustes valem antes do
     pavor; a escolha dos três mexe só na soma. */
  function resolver(m, rolagem, pos) {
    var q = obj(pos);
    var faces = rolagem.faces.slice();
    var marcas = faces.map(function () { return []; });
    lista(q.trocas).forEach(function (t) {
      var i = Number(t.indice);
      if (i >= 0 && i < faces.length) { faces[i] = Math.max(1, Math.min(m.dados[i].faces, Math.floor(Number(t.valor) || 1))); marcas[i].push(t.fonte || "trocado"); }
    });
    lista(q.ajustes).forEach(function (a) {
      var i = Number(a.indice), d = Math.floor(Number(a.delta) || 0);
      if (i >= 0 && i < faces.length && d) { faces[i] = Math.max(1, Math.min(m.dados[i].faces, faces[i] + d)); marcas[i].push((d > 0 ? "+" : "") + d + " Análise"); }
    });
    var pavorValor = rolagem.pavor || 0;
    var dados = faces.map(function (v, i) { return { faces: m.dados[i].faces, valor: v, fonte: m.dados[i].fonte, tipo: m.dados[i].tipo, parceiro: m.dados[i].parceiro || "", acaba: m.dados[i].acaba || "", anulado: !!(pavorValor && v < pavorValor), somado: false, marcas: marcas[i] }; });
    var vivos = dados.map(function (d, i) { return d.anulado ? -1 : i; }).filter(function (i) { return i >= 0; });
    var semSobreviventes = !vivos.length;

    /* Os somados: a escolha, ou os três maiores sobreviventes. */
    var escolhidos = lista(q.soma).map(Number).filter(function (i, k, t) { return vivos.indexOf(i) >= 0 && t.indexOf(i) === k; }).slice(0, MAX_DADOS_SOMADOS);
    var escolheu = escolhidos.length > 0;
    if (!escolheu) escolhidos = vivos.slice().sort(function (a, b) { return dados[b].valor - dados[a].valor || a - b; }).slice(0, MAX_DADOS_SOMADOS);
    escolhidos.forEach(function (i) { dados[i].somado = true; });
    var soma = escolhidos.reduce(function (s, i) { return s + dados[i].valor; }, 0);

    var valoresVivos = vivos.map(function (i) { return dados[i].valor; });
    /* O pavor anula na SOMA; RA e RB leem todos os dados (Gamma p. 61). */
    var ordenados = faces.slice().sort(function (a, b) { return b - a; });
    var ra = ordenados[0] || 0, rb = ordenados[ordenados.length - 1] || 0;
    var duasMaiores = (ordenados[0] || 0) + (ordenados[1] || 0);

    /* Crítico: dois ou mais sobreviventes iguais, valor ≥ 6 (5 com
       arma certeira). Falha crítica: todos os sobreviventes em 1, ou
       nenhum sobrevivente. */
    var cont = {};
    valoresVivos.forEach(function (v) { cont[v] = (cont[v] || 0) + 1; });
    var critico = Object.keys(cont).some(function (v) { return Number(v) >= m.criticoMin && cont[v] >= 2; });
    var falhaCritica = semSobreviventes || (valoresVivos.length > 0 && valoresVivos.every(function (v) { return v === 1; }));
    if (falhaCritica) critico = false;
    var total = semSobreviventes ? 0 : soma + (m.modificador || 0);
    var sucesso = null;
    if (critico) sucesso = true;
    else if (falhaCritica) sucesso = false;
    else if (m.dt !== null && m.dt !== undefined) sucesso = total >= m.dt;

    return {
      dados: dados, pavor: m.pavor ? { faces: m.pavor, valor: pavorValor, terminou: pavorValor === 1 } : null,
      soma: soma, modificador: m.modificador || 0, total: total,
      ra: ra, rb: rb, duasMaiores: duasMaiores,
      critico: critico, falhaCritica: falhaCritica, semSobreviventes: semSobreviventes,
      sucesso: sucesso, dt: m.dt, somaEscolhida: escolheu, quatroDados: m.dados.length === 4,
    };
  }

  /* Pontuações (arrombar, escalar, avançar, dano): RA; no crítico, as duas
     maiores (Gamma p. 52). Efeitos que dizem RA/RB usam RA/RB. */
  function pontuacao(res) { return res.critico ? res.duasMaiores : res.ra; }

  /* Oposto (Gamma p. 49): crítico vence o que não é; no empate, a maior
     RA; iguais, cada um rola de novo o maior dado (com o rolador). Num
     ataque mútuo o empate fica: os dois acertam. */
  function opor(a, b, rolador, mutuo) {
    if (a.critico && !b.critico) return "a";
    if (b.critico && !a.critico) return "b";
    if (a.falhaCritica && !b.falhaCritica) return "b";
    if (b.falhaCritica && !a.falhaCritica) return "a";
    if (a.total > b.total) return "a";
    if (b.total > a.total) return "b";
    if (mutuo) return "empate";
    if (a.ra !== b.ra) return a.ra > b.ra ? "a" : "b";
    if (!rolador || !lista(a.dados).length || !lista(b.dados).length) return "empate";
    var fa = Math.max.apply(null, a.dados.map(function (d) { return d.faces; })), fb = Math.max.apply(null, b.dados.map(function (d) { return d.faces; }));
    for (var i = 0; i < 30; i++) { var x = rolador(fa), y = rolador(fb); if (x !== y) return x > y ? "a" : "b"; }
    return "empate";
  }
  /* Ataque mútuo corpo a corpo (Gamma p. 67): o maior acerta; empate,
     os dois acertam — sempre se atingirem a DT básica. */
  function ataqueMutuo(a, b, dtA, dtB) {
    var alcanca = function (r, dt) { return r.critico || (!r.falhaCritica && r.total >= dt); };
    var v = opor(a, b, null, true);
    return {
      acertaA: (v === "a" || v === "empate") && alcanca(a, dtA === undefined ? DT_PADRAO : dtA),
      acertaB: (v === "b" || v === "empate") && alcanca(b, dtB === undefined ? DT_PADRAO : dtB),
      vencedor: v,
    };
  }

  /* DT e passos de um ataque (Gamma pp. 67–69; atirar no meio de uma luta
     corpo a corpo vem do Beta p. 21). */
  function modificadoresDeAtaque(o) {
    var x = obj(o);
    var dt = DT_PADRAO, passos = 0, partes = [];
    if (x.alcance === "longo") { dt += 3; partes.push("alcance longo +3 DT"); }
    if (x.cobertura === "leve") { dt += 3; partes.push("cobertura leve +3 DT"); }
    if (x.cobertura === "total") return { ok: false, motivo: "Cobertura total: o alvo não pode ser atacado." };
    if (x.alvoCaido && !x.distancia) { passos += 1; partes.push("alvo caído, corpo a corpo +1 passo"); }
    if (x.vantagemTatica) { passos += 1; partes.push("vantagem tática +1 passo"); }
    if (x.ocultacao === "leve") { passos -= 1; partes.push("ocultação leve −1 passo"); }
    if (x.ocultacao === "total") { passos -= 2; partes.push("ocultação total −2 passos"); }
    if (x.atirandoEmCorpo && x.distancia && !x.aceitarDesvio) { passos -= 2; partes.push("atirando em corpo a corpo −2 passos"); }
    if (x.alvoInvisivel) { passos -= 2; partes.push("alvo invisível −2 passos"); }
    if (x.fintado) { passos += 2; partes.push("finta +2 passos"); }
    return { ok: true, dt: dt, passos: passos, partes: partes, rolarDesvio: !!(x.atirandoEmCorpo && x.distancia && x.aceitarDesvio) };
  }

  function dano(res, arma, extras, beta) {
    var base = pontuacao(res);
    var bonusArma = arma ? arma.dano : 0;
    var extra = lista(extras).reduce(function (s, e) { return s + (Number(e.valor) || 0); }, 0);
    return { valor: Math.max(0, base + bonusArma + extra), base: base, arma: bonusArma, extras: lista(extras) };
  }

  /* ---------------------------------------------------------------
     A FICHA DEPOIS DO TESTE
     --------------------------------------------------------------- */
  function evento(t, privado) { return { texto: t, privado: !!privado }; }

  /* Pontos temporários (Gamma p. 107): somam aos atuais, saem primeiro e
     não voltam. */
  function pontos(b, r) { return b.recursos[r].atual + (b.recursos[r + "Temp"] || 0); }
  function gastar(b, r, n) {
    var t = Math.min(b.recursos[r + "Temp"] || 0, n);
    b.recursos[r + "Temp"] = (b.recursos[r + "Temp"] || 0) - t;
    var antes = b.recursos[r].atual;
    b.recursos[r].atual = Math.max(0, antes - (n - t));
    return { temp: t, atual: antes - b.recursos[r].atual };
  }
  /* Alquebrado: cada perda de PD custa 1 a mais. */
  function custoReal(b, pd) { return pd > 0 && R().condicao(b, "alquebrado") ? pd + 1 : pd; }

  /* O que falta para pagar ("" quando dá), com os temporários na conta. É a
     mesma pergunta na tela e na hora de cobrar. `maisPd`: outro custo em PD,
     pago à parte na mesma ação. */
  function faltaPara(b, custos, maisPd) {
    var c = obj(custos);
    if (custoReal(b, c.pd || 0) + custoReal(b, maisPd || 0) > pontos(b, "pd")) return "PD insuficiente.";
    return (c.pv || 0) > pontos(b, "pv") ? "PV insuficiente." : "";
  }
  function pagarCustos(b, custos) {
    var c = obj(custos);
    var pd = custoReal(b, c.pd || 0), falta = faltaPara(b, c);
    if (falta) return { ok: false, motivo: falta };
    gastar(b, "pd", pd);
    gastar(b, "pv", c.pv || 0);
    lista(c.itens).forEach(function (x) {
      var i = R().itemDe(b, x.id);
      if (!i) return;
      if (x.municao && i.municao) i.municao.atual = Math.max(0, i.municao.atual - x.municao);
      if (x.cargas && i.cargas) i.cargas.atual = Math.max(0, i.cargas.atual - x.cargas);
    });
    Object.keys(obj(c.espacos)).forEach(function (hid) {
      var h = lista(b.habilidades).filter(function (x) { return x.id === hid; })[0];
      if (h) h.estado.espacos = Math.max(0, h.estado.espacos - c.espacos[hid]);
    });
    lista(c.reservas).forEach(function (r) {
      b.estado.reservas = b.estado.reservas.filter(function (x) { return x.id !== r.id; });
      lista(b.habilidades).forEach(function (h) { h.estado.reserva = h.estado.reserva.filter(function (x) { return x.id !== r.id; }); });
    });
    return { ok: true };
  }

  function aposTeste(b, m, res) {
    var ev = [];
    /* Ímpeto: cada falha num teste relevante preenche um espaço. */
    if (res.sucesso === false && !m.banal) {
      R().habilidadesDoTipo(b, "impeto").forEach(function (h) {
        var mx = R().motorDe(h, b).espacos;
        if (h.estado.espacos < mx) { h.estado.espacos++; ev.push(evento("Ímpeto: " + h.estado.espacos + "/" + mx + ".")); }
      });
    }
    if (res.pavor && res.pavor.terminou && b.estado.pavor) { b.estado.pavor = 0; ev.push(evento("O pavor rolou 1: o efeito de medo termina.")); }
    res.dados.forEach(function (d) {
      if (d.parceiro && d.valor === 1) {
        var h = lista(b.habilidades).filter(function (x) { return x.id === d.parceiro; })[0];
        if (h && !h.estado.indisponivel) { h.estado.indisponivel = true; ev.push(evento(h.nome + ": o dado deu 1 — o parceiro se machucou e não ajuda até o fim da cena.")); }
      }
    });
    res.dados.forEach(function (d) {
      if (!d.acaba || d.valor !== 1) return;
      var i = R().itemDe(b, d.acaba);
      if (i) { i.quantidade = Math.max(0, (i.quantidade === null ? 1 : i.quantidade) - 1); ev.push(evento(i.nome + ": o dado deu 1 e o item acabou.")); }
    });
    b.efeitos = b.efeitos.filter(function (e) { return e.expira !== "teste"; });
    return ev;
  }

  function registrar(b, tipo, t) {
    b.historico.push({ quando: new Date().toISOString(), tipo: tipo, texto: String(t).slice(0, 400), corrigido: false });
    b.historico = b.historico.slice(-80);
  }

  /* Dano físico ou emocional. `externo`: efeito de fora (o gasto
     voluntário de PD não dispara trauma). A reserva acaba quando não
     sobra nada, contando os temporários: "reduzido a 0" é passar de
     alguma coisa para nada (Gamma pp. 58, 60 e 107). */
  function aplicarDano(b, o) {
    var x = obj(o);
    var ev = [];
    var valor = Math.max(0, Math.floor(Number(x.valor) || 0));
    var tipoDano = K().TIPOS_DANO[x.tipoDano] ? x.tipoDano : "";
    var tipo = x.tipo === "emocional" || tipoDano === "emocional" ? "emocional" : "fisico";
    if (tipo === "emocional") tipoDano = "emocional";
    /* Um ponto de armadura por dano (Gamma p. 85): primeiro a proteção do
       tipo certo, depois a armadura geral (só dano físico). */
    if (x.armadura && valor > 0) {
      var propria = R().armadurasContra(b, tipoDano, x.deFogo === true)[0], reduz = Math.min(10, valor);
      if (propria) {
        if (propria.item) { var ip = R().itemDe(b, propria.item); ip.armaduraGasta = (ip.armaduraGasta || 0) + 1; }
        else { b.estado.armaduraTemp[propria.temp].valor--; b.estado.armaduraTemp = b.estado.armaduraTemp.filter(function (a) { return a.valor > 0; }); }
        valor -= reduz;
        ev.push(evento(propria.nome + ": 1 ponto de armadura gasto, −" + reduz + " de dano (restam " + (propria.resta - 1) + ")."));
      } else if (tipo === "fisico" && R().armaduraAtual(b) > 0) {
        b.recursos.armaduraGasta++;
        valor -= reduz;
        ev.push(evento("Armadura: 1 ponto gasto, −" + reduz + " de dano (restam " + R().armaduraAtual(b) + ")."));
      }
    }
    if (tipo === "emocional") {
      b.estado.traumas.forEach(function (t) { if (t.ref === "tept" && !t.curado) { valor += 1; ev.push(evento("Estresse Pós-Traumático: +1 de dano emocional.")); } });
      if (valor > 0 && R().condicao(b, "alquebrado")) { valor += 1; ev.push(evento("Alquebrado: +1 PD perdido.")); }
      var antesPd = pontos(b, "pd");
      var gp = gastar(b, "pd", valor);
      if (gp.temp) ev.push(evento(gp.temp + " PD temporário(s) absorvido(s)."));
      ev.push(evento(valor + " de dano emocional (PD " + b.recursos.pd.atual + "/" + R().pdMax(b) + ")."));
      if (x.externo !== false && valor > 0 && pontos(b, "pd") === 0) {
        var dtT = 7 + 3 * b.estado.testesTrauma;
        b.estado.pendentes.push({ id: R().novoId(), tipo: "trauma", dt: dtT, naoLetal: false, motivo: antesPd > 0 ? "Reduzido a 0 PD" : "Dano emocional com 0 PD" });
        ev.push(evento("Teste de trauma pendente (DT " + dtT + ")."));
      }
      return ev;
    }
    var antes = pontos(b, "pv");
    var gv = gastar(b, "pv", valor), perdido = gv.atual;
    if (gv.temp) ev.push(evento(gv.temp + " PV temporário(s) absorvido(s)."));
    if (x.naoLetal) b.recursos.naoLetal = Math.min(R().pvMax(b), b.recursos.naoLetal + perdido);
    ev.push(evento(valor + " de dano" + (x.naoLetal ? " não letal" : "") + " (PV " + b.recursos.pv.atual + "/" + R().pvMax(b) + ")."));
    if (valor > 0 && pontos(b, "pv") === 0) {
      var dt = 7 + 3 * b.estado.testesLesao;
      /* Só os PV convencionais entram na conta do não letal: o golpe que
         levou os últimos temporários diz por si. */
      var naoLetal = b.recursos.naoLetal > 0 || (x.naoLetal === true && gv.temp > 0);
      b.estado.pendentes.push({ id: R().novoId(), tipo: "lesao", dt: dt, naoLetal: naoLetal, motivo: antes > 0 ? "Reduzido a 0 PV" : "Perdeu PV com 0 PV" });
      ev.push(evento("Teste de lesão pendente (DT " + dt + ")."));
    }
    return ev;
  }

  /* Devolve o que recuperou de fato (o máximo limita). */
  function curar(b, recurso, valor) {
    var n = Math.max(0, Math.floor(Number(valor) || 0));
    if (recurso === "pd") {
      var pdAntes = b.recursos.pd.atual;
      b.recursos.pd.atual = Math.min(R().pdMax(b), pdAntes + n);
      return b.recursos.pd.atual - pdAntes;
    }
    var antes = b.recursos.pv.atual;
    b.recursos.pv.atual = Math.min(R().pvMax(b), antes + n);
    b.recursos.naoLetal = Math.max(0, b.recursos.naoLetal - (b.recursos.pv.atual - antes));
    if (b.recursos.pv.atual > 0 && b.estado.inconsciente && !b.estado.moribundo) b.estado.inconsciente = false;
    return b.recursos.pv.atual - antes;
  }

  /* O teste que um pendente pede (atributo + perícia). */
  function pedidoDoPendente(b, pend) {
    if (pend.tipo === "lesao" || pend.tipo === "vigorAlpha") return { atributo: "fisico", pericia: "vigor", dt: pend.dt, tipo: "lesao", rotulo: pend.tipo === "lesao" ? "Teste de lesão" : "Teste de Vigor (0 PV)", bonus: pend.naoLetal ? [{ faces: 6, fonte: "Dano não letal" }] : [] };
    var bonus = [];
    if (pend.tipo === "trauma") R().habilidadesDoTipo(b, "estoico").forEach(function (h) { bonus.push({ faces: R().motorDe(h, b).faces, fonte: h.nome }); });
    return { atributo: "emocao", pericia: "disciplina", dt: pend.dt, tipo: "trauma", rotulo: pend.tipo === "trauma" ? "Teste de trauma" : "Teste de Disciplina (0 PD)", bonus: bonus };
  }

  function rolarNaTabela(tabela, b, naoLetal, rolador) {
    var bonus = (K().PATAMARES[R().patamarDe(b)] || { bonus: 0 }).bonus;
    var d1 = rolador(20), d2 = naoLetal ? rolador(20) : null;
    var d = d2 !== null ? Math.max(d1, d2) : d1;
    return { rolagens: d2 !== null ? [d1, d2] : [d1], valor: d + bonus, bonus: bonus, linha: K().daTabela(tabela, d + bonus) };
  }

  /* A máquina de estados: resolve o pendente com o resultado do teste. */
  function resolverPendente(b, pendId, res, rolador, rodadaAtual) {
    var pend = b.estado.pendentes.filter(function (p) { return p.id === pendId; })[0];
    if (!pend) return { ok: false, motivo: "Não há esse teste pendente." };
    b.estado.pendentes = b.estado.pendentes.filter(function (p) { return p.id !== pendId; });
    var ev = [];
    var extra = {};

    if (pend.tipo === "vigorAlpha" || pend.tipo === "disciplinaAlpha") {
      /* Alpha p. 26: passou, segue agindo; falhou, morre (ou colapsa). */
      if (pend.tipo === "vigorAlpha") b.estado.testesLesao++; else b.estado.testesTrauma++;
      if (res.sucesso) ev.push(evento("Passou (DT " + pend.dt + "): continua agindo."));
      else if (pend.tipo === "vigorAlpha") { b.estado.morto = true; ev.push(evento("Falhou no teste de Vigor: morre.")); registrar(b, "morte", "Morreu ao falhar no teste de Vigor (Alpha p. 26)."); }
      else { b.estado.colapso = true; b.estado.morto = true; ev.push(evento("Falhou no teste de Disciplina: colapso mental (Alpha p. 26).")); registrar(b, "colapso", "Colapso mental ao falhar no teste de Disciplina (Alpha p. 26)."); }
      return { ok: true, eventos: ev, pendente: pend };
    }

    if (pend.tipo === "trauma") {
      b.estado.testesTrauma++;
      R().habilidadesDoTipo(b, "estoico").forEach(function (h) {
        if (!b.estado.usos["estoico:" + h.id]) { b.estado.usos["estoico:" + h.id] = true; curar(b, "pd", R().motorDe(h, b).pd); ev.push(evento(h.nome + ": recupera " + R().motorDe(h, b).pd + " PD (primeiro teste de trauma da cena).")); }
      });
      if (res.sucesso) { ev.push(evento("Passou no teste de trauma: sem efeito.")); return { ok: true, eventos: ev, pendente: pend }; }
      var t = rolarTraumaSemRepetir(b, rolador);
      extra.tabela = t;
      aplicarLinha(b, t.linha, "trauma", ev, rodadaAtual, rolador);
      return { ok: true, eventos: ev, pendente: pend, tabela: t };
    }

    /* Lesão (Gamma p. 58). O coagulante segura um aumento da DT. */
    if (b.estado.semAumentoLesao) { b.estado.semAumentoLesao = false; ev.push(evento("Coagulante: a DT do próximo teste de lesão não sobe.")); } else b.estado.testesLesao++;
    if (res.critico) {
      curar(b, "pv", 1);
      b.estado.inconsciente = false; b.estado.moribundo = false;
      ev.push(evento("Sucesso crítico no teste de lesão: recupera 1 PV e sai de inconsciente/moribundo."));
    } else if (res.falhaCritica) {
      b.estado.morto = true;
      ev.push(evento("Falha crítica no teste de lesão: morre."));
      registrar(b, "morte", "Morreu: falha crítica no teste de lesão.");
    } else if (res.sucesso) {
      b.estado.inconsciente = true; b.estado.moribundo = true;
      b.estado.usos.moribundoDesde = rodadaAtual === undefined ? null : rodadaAtual;
      ev.push(evento("Passou no teste de lesão: inconsciente e moribundo."));
    } else {
      var l = rolarLesaoSemRepetir(b, pend.naoLetal, rolador);
      extra.tabela = l;
      aplicarLinha(b, l.linha, "lesao", ev, rodadaAtual, rolador);
      if (!b.estado.morto && !b.estado.morteLenta && b.estado.moribundo) { b.estado.moribundo = false; ev.push(evento("Sobreviveu à lesão: deixa de estar moribundo.")); }
    }
    return { ok: true, eventos: ev, pendente: pend, tabela: extra.tabela || null };
  }

  /* Duplicatas: rola de novo (exceto Laceração Profunda). */
  function rolarLesaoSemRepetir(b, naoLetal, rolador) {
    var tentativas = [];
    for (var i = 0; i < 12; i++) {
      var r = rolarNaTabela(K().LESOES, b, naoLetal, rolador);
      tentativas.push(r.valor);
      var ja = b.estado.lesoes.some(function (l) { return l.ref === r.linha.id && !l.curado; });
      if (!r.linha.cura || r.linha.acumula || !ja) { r.tentativas = tentativas; return r; }
    }
    r.tentativas = tentativas;
    return r;
  }
  function rolarTraumaSemRepetir(b, rolador) {
    var tentativas = [];
    for (var i = 0; i < 12; i++) {
      var r = rolarNaTabela(K().TRAUMAS, b, false, rolador);
      tentativas.push(r.valor);
      var ja = b.estado.traumas.some(function (t) { return t.ref === r.linha.id && !t.curado; });
      if (!r.linha.cura || !ja) { r.tentativas = tentativas; return r; }
    }
    r.tentativas = tentativas;
    return r;
  }

  function aplicarLinha(b, linha, tipo, ev, rodadaAtual, rolador) {
    var e = linha.efeito || {};
    var quando = new Date().toISOString();
    ev.push(evento((tipo === "lesao" ? "Lesão" : "Trauma") + ": " + linha.nome + " — " + linha.texto));
    if (tipo === "lesao" && linha.cura) b.estado.lesoes.push({ id: R().novoId(), ref: linha.id, nome: linha.nome, curado: false, quando: quando });
    if (tipo === "trauma" && linha.cura) b.estado.traumas.push({ id: R().novoId(), ref: linha.id, nome: linha.nome, curado: false, quando: quando });
    if (e.tipo === "morte") { b.estado.morto = true; registrar(b, "morte", "Morte súbita (tabela de lesões)."); }
    if (e.tipo === "colapso") { b.estado.colapso = true; registrar(b, "colapso", "Colapso total (tabela de traumas)."); }
    if (e.tipo === "morteLenta") {
      curar(b, "pv", 1);
      b.estado.inconsciente = false; b.estado.moribundo = false; b.estado.morteLenta = true;
      b.estado.morteLentaRodada = rodadaAtual === undefined || rodadaAtual === null ? null : rodadaAtual + 1;
      registrar(b, "morteLenta", "Morte lenta: age uma última vez.");
    }
    if (e.tipo === "passoAtributo") b.efeitos.push({ id: R().novoId(), tipo: "passoAtributo", alvo: e.alvo, n: e.n, faces: 0, expira: e.expira || "cena", fonte: linha.nome, d20: false });
    if (e.tipo === "recupera") curar(b, e.recurso, e.valor);
    if (e.tipo === "pvMax" || e.tipo === "pdMax") {
      b.recursos.pv.atual = Math.min(b.recursos.pv.atual, R().pvMax(b));
      b.recursos.pd.atual = Math.min(b.recursos.pd.atual, R().pdMax(b));
    }
    if (e.tipo === "pavor") { if (!b.estado.pavor) b.estado.usos["cena:pavor"] = true; ev.push.apply(ev, darPavor(b)); }
    if (e.tipo === "condicao") R().darCondicao(b, e.condicao, { expira: "cena", fonte: linha.nome });
    if (e.tipo === "perdeAcao") b.estado.perdeAcao = 2;
    if (linha.cura || e.tipo === "morte" || e.tipo === "colapso" || e.tipo === "morteLenta") registrar(b, tipo, linha.nome + ": " + linha.texto);
  }

  /* Dado de pavor (Gamma p. 61): novo d6, ou +1 passo se já tem. */
  function darPavor(b) {
    if (!b.estado.pavor) { b.estado.pavor = 6; return [evento("Recebe um dado de pavor (d6).")]; }
    b.estado.pavor = R().passoDado(b.estado.pavor, 1, false);
    return [evento("O dado de pavor aumenta para d" + b.estado.pavor + ".")];
  }

  /* ---------------------------------------------------------------
     O TEMPO
     --------------------------------------------------------------- */
  function rolarTexto(t, rolador) {
    var m = /^(\d*)d(\d+)$/.exec(String(t || ""));
    if (!m) return Math.max(0, Math.floor(Number(t) || 0));
    var n = 0; for (var i = 0; i < Math.min(10, Number(m[1] || 1)); i++) n += rolador(Number(m[2]));
    return n;
  }
  function fimDeRodada(b, rodada, rolador) {
    var ev = [];
    /* Condições: fustigado causa o dano dele; as que contam rodadas andam. */
    lista(b.estado.condicoes).slice().forEach(function (c) {
      if (c.id === "fustigado" && !b.estado.morto) {
        var expr = c.dano || "1d6";
        if (rolador) { var v = rolarTexto(expr, rolador); ev.push(evento("Fustigado" + (c.fonte ? " (" + c.fonte + ")" : "") + ": " + expr + " = " + v + ".")); ev.push.apply(ev, aplicarDano(b, { valor: v, tipoDano: c.tipoDano, externo: true })); }
        else ev.push(evento("Fustigado: aplique " + expr + " de dano."));
      }
      if (c.rodadas > 0) { c.rodadas--; if (!c.rodadas) { b.estado.condicoes = b.estado.condicoes.filter(function (x) { return x !== c; }); ev.push(evento(K().CONDICOES[c.id].nome + " termina.")); } }
      else if (c.expira === "rodada") b.estado.condicoes = b.estado.condicoes.filter(function (x) { return x !== c; });
    });
    if (b.estado.morteLenta && !b.estado.morto && (b.estado.morteLentaRodada === null || rodada >= b.estado.morteLentaRodada)) {
      b.estado.morto = true; b.estado.morteLenta = false;
      ev.push(evento("Morte lenta: o fim da rodada chega — morre."));
      registrar(b, "morte", "Morreu ao fim da rodada (morte lenta).");
    }
    /* Moribundo: teste no fim de cada rodada, exceto a em que ficou. */
    if (b.estado.moribundo && !b.estado.morto) {
      var desde = b.estado.usos.moribundoDesde;
      if (desde === null || desde === undefined || rodada > desde) {
        var dt = 7 + 3 * b.estado.testesLesao;
        if (!b.estado.pendentes.some(function (p) { return p.tipo === "lesao"; })) {
          b.estado.pendentes.push({ id: R().novoId(), tipo: "lesao", dt: dt, naoLetal: b.recursos.naoLetal > 0, motivo: "Moribundo: fim da rodada" });
          ev.push(evento("Moribundo: teste de lesão pendente (DT " + dt + ")."));
        }
      }
    }
    b.estado.perdeAcao = b.estado.perdeAcao === 2 ? 1 : 0;
    b.estado.acaoExtra = 0;
    b.efeitos = b.efeitos.filter(function (e) { return e.expira !== "rodada"; });
    Object.keys(b.estado.usos).forEach(function (k) { if (/^rodada:/.test(k)) delete b.estado.usos[k]; });
    return ev;
  }

  function fimDeCena(b) {
    var ev = [];
    lista(b.habilidades).forEach(function (h) {
      var m = R().motorDe(h, b);
      if (!m) return;
      if (m.tipo === "analise" && m.zeraFimCena && h.estado.marcadores) { h.estado.marcadores = 0; ev.push(evento(h.nome + ": marcadores perdidos no fim da cena.")); }
      if (m.tipo === "impeto" && m.zeraFimCena && h.estado.espacos) { h.estado.espacos = 0; ev.push(evento(h.nome + ": a barra esvazia no fim da cena.")); }
      if (m.tipo === "parceiro") h.estado.indisponivel = false;
      if (m.tipo === "avaliacao") h.estado.reserva = [];
    });
    b.estado.reservas = b.estado.reservas.filter(function (r) { return r.expira !== "cena"; });
    var antes = b.efeitos.length;
    b.efeitos = b.efeitos.filter(function (e) { return ["teste", "rodada", "cena"].indexOf(e.expira) < 0; });
    var antesC = b.estado.condicoes.length;
    b.estado.condicoes = b.estado.condicoes.filter(function (c) { return c.expira !== "cena" && c.expira !== "rodada"; });
    if (antes !== b.efeitos.length || antesC !== b.estado.condicoes.length) ev.push(evento("Efeitos e condições de cena terminam."));
    b.estado.armaduraTemp = []; b.estado.semAumentoLesao = false; b.estado.caido = false;
    if (b.estado.pavor && b.estado.usos["cena:pavor"]) { b.estado.pavor = 0; ev.push(evento("O pavor passa com o fim da cena.")); }
    b.estado.testesLesao = 0; b.estado.testesTrauma = 0;
    /* Sobreviveu à cena com 0 PV: 1 PV (Gamma p. 58). */
    if (b.recursos.pv.atual === 0 && !b.estado.morto) { curar(b, "pv", 1); ev.push(evento("Fim da cena com 0 PV: recupera 1 PV.")); }
    Object.keys(b.estado.usos).forEach(function (k) { if (/^(cena|rodada|estoico):/.test(k) || k === "moribundoDesde") delete b.estado.usos[k]; });
    b.estado.perdeAcao = 0; b.estado.acaoExtra = 0;
    return ev;
  }

  function inicioDeCena(b) {
    var ev = [];
    R().habilidadesDoTipo(b, "impetoInicioCena").forEach(function (hf) {
      var hi = R().habilidadesDoTipo(b, "impeto")[0];
      if (!hi) return;
      var mx = R().motorDe(hi, b).espacos;
      if (hi.estado.espacos < mx) { hi.estado.espacos = Math.min(mx, hi.estado.espacos + (R().motorDe(hf, b).espacos || 1)); ev.push(evento(hf.nome + ": +1 espaço de ímpeto (" + hi.estado.espacos + "/" + mx + ").")); }
    });
    return ev;
  }

  /* ---------------------------------------------------------------
     MINIJOGOS
     --------------------------------------------------------------- */
  function tentativasDeDestrancar(crimeFaces) { return Math.max(1, [4, 6, 8, 10, 12].indexOf(crimeFaces) + 1); }
  /* A resposta diz onde está a SENHA em relação ao dado posto — o
     exemplo do livro: senha 3-5-2, tentativa 4-5-1 → "baixo, exato,
     alto" (Alpha p. 24; Beta p. 16). A v9.0 respondia ao contrário. */
  function respostaDaFechadura(senha, tentativa) {
    return lista(senha).map(function (v, i) { var t = Number(tentativa[i]); return t === v ? "exato" : v < t ? "baixo" : "alto"; });
  }
  /* Hack técnico do Gamma (p. 79): cada dado igual ou maior que o anterior. */
  function sequenciaCresce(valores) { for (var i = 1; i < valores.length; i++) if (valores[i] < valores[i - 1]) return false; return true; }
  function fimDeMissao(b) {
    var ev = [];
    if (b.recursos.pvTemp || b.recursos.pdTemp) { b.recursos.pvTemp = 0; b.recursos.pdTemp = 0; ev.push(evento("Pontos temporários perdidos no fim da missão.")); }
    return ev;
  }
  function dadosDeEquilibrio(acrobaciaFaces) { return Math.max(1, Math.floor(acrobaciaFaces / 2)); }
  function equilibrado(a, b) { return Math.abs(a - b) <= 1; }

  global.RAMAOrdem2Motor = {
    MAX_DADOS_ROLADOS: MAX_DADOS_ROLADOS, MAX_DADOS_SOMADOS: MAX_DADOS_SOMADOS, DT_PADRAO: DT_PADRAO,
    montar: montar, rolar: rolar, resolver: resolver, pontuacao: pontuacao, opor: opor, ataqueMutuo: ataqueMutuo,
    modificadoresDeAtaque: modificadoresDeAtaque, dano: dano,
    pagarCustos: pagarCustos, faltaPara: faltaPara, aposTeste: aposTeste, aplicarDano: aplicarDano, curar: curar,
    pedidoDoPendente: pedidoDoPendente, resolverPendente: resolverPendente, rolarNaTabela: rolarNaTabela, darPavor: darPavor,
    cabeNoTeste: cabeNoTeste, pontos: pontos, gastar: gastar, custoReal: custoReal, rolarTexto: rolarTexto, sequenciaCresce: sequenciaCresce, fimDeMissao: fimDeMissao, SOCIAIS: SOCIAIS, dtComum: dtComum,
    fimDeRodada: fimDeRodada, fimDeCena: fimDeCena, inicioDeCena: inicioDeCena, registrar: registrar,
    tentativasDeDestrancar: tentativasDeDestrancar, respostaDaFechadura: respostaDaFechadura, dadosDeEquilibrio: dadosDeEquilibrio, equilibrado: equilibrado,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/motor.js */

/* >>> js/ordem2/mesa.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · a mesa (v9.0)
   ---------------------------------------------------------------------
   O estado compartilhado de uma campanha (CAMPANHA_ORDEM2, uma linha) e
   a porta ÚNICA de toda ação: aplicar(estado, fichas, op, papel, rolar).
   O servidor (backend/Ordem2.gs) roda esta mesma função com o rolador
   dele; a ficha sem campanha roda aqui, com um estado local guardado no
   próprio bloco (`ordem2.local`).

     missão e cena     renovação de relações por missão; fim de cena
     pedidos           testes pedidos pelo Mestre e as respostas
     testes            um teste fica "aguardando" enquanto há escolhas
                       pós-rolagem (Análise, Prontidão, Olhar Infalível,
                       Mentoria, os três somados); só ao confirmar o efeito
                       é aplicado e o resultado final é registrado
     ajudas            quem ajudou quem, com passos, Mentoria e relação
     investigação      pontos de interesse com descrição pública, pistas
                       por perícia/limiar e nota privada; Investigar,
                       Observar, Examinar, Interagir, Recapitular e
                       Compartilhar (v9.4: um fluxo só)
     combate           fases configuráveis (Geral → Distância → Corpo a
                       corpo; quatro onde o encontro manda), declarar,
                       rolar, aplicar a fase de uma vez (simultaneidade).
                       v9.4: o conflito simplificado do Alpha não inicia
                       ações novas

   `fichas`: { personagemId: { nome, bloco } } — só as que a operação
   toca (fichasDaOperacao). O retorno diz quais blocos mudaram.
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function M() { return global.RAMAOrdem2Motor; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { return R().inteiro(v, a, b, p); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }

  var VERSAO = 1;
  var CENAS = ["livre", "investigacao", "combate", "acao", "furtividade", "perseguicao", "ambientacao", "interludio", "hiato"];
  var MAX_TESTES = 40, MAX_REGISTRO = 200, MAX_ROLAGENS = 60;

  /* Quem pode o quê. */
  var OPS_DO_MESTRE = ["configurar", "novaMissao", "novaCena", "pedirTeste", "fecharPedido", "dano", "curar", "pavor", "condicao", "corrigir",
    "iniciarCombate", "adicionarNpc", "removerParticipante", "configurarFases", "aplicarFase", "proximaRodada", "encerrarCombate",
    "ponto", "removerPonto", "revelarPonto", "resolverSolicitacao", "darPista", "conflitoAlpha", "temporarios", "estendido"];
  var OPS_DO_PERSONAGEM = ["teste", "resolverTeste", "usarHabilidade", "ajudar", "invocarRelacao", "investigar", "recapitular", "compartilhar",
    "declarar", "cancelarDeclaracao", "acaoLivre", "gastar", "redirecionar", "configurarParticipante", "equipar", "recarregar", "usarItem", "soltar", "testeEstendido", "prontidaoNpc"];
  /* As do Mestre que não tocam ficha nenhuma. */
  var OPS_SEM_FICHA = ["configurar", "pedirTeste", "fecharPedido", "ponto", "removerPonto", "revelarPonto", "resolverSolicitacao", "configurarFases", "adicionarNpc", "removerParticipante"];
  /* Configurações com `rev` (um estado velho não sobrescreve). */
  var OPS_COM_REV = ["configurar", "ponto", "removerPonto", "configurarFases"];

  /* Extensão (v9.1): js/ordem2/procedimentos.js registra operações e
     ganchos aqui — a porta continua uma só. */
  var GANCHOS = { normalizar: [], vista: [], pistaBloqueada: [], novaCena: [], fimDeRodadaCombate: [], inicioDeRodadaCombate: [], validarDeclaracao: [], passosDeclaracao: [], aoFinalizar: [], aoDano: [], aoAtaque: [] };
  function gancho(nome, fn) { if (GANCHOS[nome]) GANCHOS[nome].push(fn); }
  function registrarOperacao(nome, fn, o) {
    var x = o || {};
    OPERACOES[nome] = fn;
    (x.mestre ? OPS_DO_MESTRE : OPS_DO_PERSONAGEM).push(nome);
    if (x.semFicha) OPS_SEM_FICHA.push(nome);
    if (x.rev) OPS_COM_REV.push(nome);
  }

  /* `ambientacao` (ou um perfil antigo, que vira a ambientação dele). A
     regra é uma só (v9.4): `regras`/`versaoRegras`. */
  function estadoVazio(ambientacao) {
    return {
      versao: VERSAO,
      regras: K().REGRAS.id, versaoRegras: K().REGRAS.versao,
      ambientacao: K().ambientacaoValida(ambientacao),
      migracao: null,
      missao: { numero: 1, nome: "" },
      cena: { numero: 1, nome: "", tipo: "livre" },
      combate: combateVazio(),
      investigacao: { pontos: [], descobertas: {}, travas: { recapitular: false, compartilhar: false }, solicitacoes: [] },
      pedidos: [], ajudas: [], testes: [], estendidos: [], reservasGrupo: [],
      rolagens: [], registro: [], privado: [],
    };
  }
  function combateVazio() {
    return { id: "", ativo: false, rodada: 0, ordemFases: K().ORDEM_FASES_PADRAO.slice(), fase: 0, etapa: "declarar", participantes: [], declaracoes: [], agiu: {}, antecipados: [], corpoNaRodada: {}, corpoAnterior: {}, atacaramNaCena: {}, miras: [], fintas: [], presos: [], zonas: {} };
  }
  /* Mira vale na rodada seguinte; finta, até o fim da próxima rodada. */
  function marcasDeRodada(v) {
    return lista(v).map(function (x) { var o = obj(x); return { a: texto(o.a, 80), b: texto(o.b, 80), de: inteiro(o.de, 0, 100000), ate: inteiro(o.ate, 0, 100000) }; }).filter(function (x) { return x.a && x.b; }).slice(-30);
  }

  /* Também é a MIGRAÇÃO da mesa (v9.4), repetível: o `perfil` antigo vira
     legado (`migracao.de`), a ambientação fica; o que estava em curso
     (testes aguardando escolhas, declarações já roladas) segue com a
     montagem congelada e aparece ao Mestre como pendência. */
  function normalizar(bruto) {
    var b = obj(bruto);
    var legada = !(Number(b.versaoRegras) >= K().REGRAS.versao);
    var de = K().PERFIS_REGRAS[b.perfil] ? b.perfil : "";
    var v = estadoVazio(K().AMBIENTACOES[b.ambientacao] ? b.ambientacao : (de || "contemporaneo"));
    var mi = obj(b.missao), ce = obj(b.cena);
    v.missao = { numero: inteiro(mi.numero, 1, 100000, 1), nome: texto(mi.nome, 120) };
    v.cena = { numero: inteiro(ce.numero, 1, 100000, 1), nome: texto(ce.nome, 120), tipo: CENAS.indexOf(ce.tipo) >= 0 ? ce.tipo : "livre" };
    var c = obj(b.combate), cv = combateVazio();
    cv.id = texto(c.id, 80);
    cv.ativo = c.ativo === true;
    cv.rodada = inteiro(c.rodada, 0, 100000);
    var fases = lista(c.ordemFases).filter(function (f, i, t) { return K().FASES[f] && t.indexOf(f) === i; });
    cv.ordemFases = fases.length ? fases : K().ORDEM_FASES_PADRAO.slice();
    cv.fase = inteiro(c.fase, 0, cv.ordemFases.length);
    cv.etapa = c.etapa === "rolada" ? "rolada" : "declarar";
    cv.participantes = lista(c.participantes).map(normalizarParticipante).filter(Boolean).slice(0, 30);
    cv.declaracoes = lista(c.declaracoes).map(function (d) { return copiar(obj(d)); }).filter(function (d) { return d.id && d.ator; }).slice(0, 60);
    cv.agiu = obj(copiar(c.agiu)); cv.antecipados = lista(c.antecipados).map(String).slice(0, 30);
    cv.corpoNaRodada = obj(copiar(c.corpoNaRodada)); cv.corpoAnterior = obj(copiar(c.corpoAnterior)); cv.atacaramNaCena = obj(copiar(c.atacaramNaCena));
    cv.miras = marcasDeRodada(c.miras); cv.fintas = marcasDeRodada(c.fintas);
    cv.presos = lista(c.presos).map(function (x) { var o = obj(x); return { vitima: texto(o.vitima, 80), por: texto(o.por, 80) }; }).filter(function (x) { return x.vitima && x.por; }).slice(0, 20);
    Object.keys(obj(c.zonas)).slice(0, 30).forEach(function (k) { cv.zonas[texto(k, 80)] = inteiro(c.zonas[k], 1, 3, 1); });
    v.combate = cv;
    var inv = obj(b.investigacao);
    v.investigacao.pontos = lista(inv.pontos).map(normalizarPontoV91).slice(0, 80);
    Object.keys(obj(inv.descobertas)).forEach(function (pid) {
      v.investigacao.descobertas[texto(pid, 80)] = lista(inv.descobertas[pid]).map(function (x) { var o = obj(x); var d = { id: texto(o.id, 80) || id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80), critico: o.critico === true };
        /* O documento ligado, a ferramenta e os conjuntos do rádio. */
        if (o.documentoId) d.documentoId = texto(o.documentoId, 80);
        if (o.ferramenta) d.ferramenta = texto(o.ferramenta, 30);
        if (Array.isArray(o.conjuntos)) d.conjuntos = o.conjuntos.map(function (c) { return texto(c, 120); }).slice(0, 30);
        if (o.sucesso !== undefined) d.sucesso = o.sucesso === true;
        return d; }).slice(-120);
    });
    var tr = obj(inv.travas);
    v.investigacao.travas = { recapitular: tr.recapitular === true, compartilhar: tr.compartilhar === true };
    v.investigacao.solicitacoes = lista(inv.solicitacoes).map(function (s) { return copiar(obj(s)); }).filter(function (s) { return s.id; }).slice(-40);
    v.pedidos = lista(b.pedidos).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id; }).slice(-30);
    v.ajudas = lista(b.ajudas).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id; }).slice(-30);
    v.testes = lista(b.testes).map(function (p) { return copiar(obj(p)); }).filter(function (p) { return p.id && p.quem; }).slice(-MAX_TESTES);
    v.estendidos = lista(b.estendidos).map(normalizarEstendido).filter(Boolean).slice(-12);
    v.reservasGrupo = lista(b.reservasGrupo).map(function (r) { var o = obj(r); return { id: texto(o.id, 80) || id(), faces: R().faces(o.faces, 6), fonte: texto(o.fonte, 80) }; }).slice(0, 12);
    v.rolagens = lista(b.rolagens).map(function (p) { return copiar(obj(p)); }).slice(-MAX_ROLAGENS);
    v.registro = lista(b.registro).map(function (r) { var o = obj(r); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-MAX_REGISTRO);
    v.privado = lista(b.privado).map(function (r) { var o = obj(r); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-MAX_REGISTRO);
    GANCHOS.normalizar.forEach(function (fn) { fn(v, b); });
    var mg = obj(b.migracao);
    if (legada) {
      var pend = [];
      var ag = v.testes.filter(function (t) { return t.estado === "aguardando"; }).length;
      if (ag) pend.push(ag + " teste(s) aguardando escolhas: resolvem com a regra da montagem.");
      if (v.combate.ativo && v.combate.declaracoes.length) pend.push("Combate em andamento (rodada " + v.combate.rodada + "): as ações já declaradas seguem como foram montadas; as novas usam as regras unificadas.");
      v.migracao = { versao: K().REGRAS.versao, de: de, quando: new Date().toISOString(), pendencias: pend, visto: false };
    } else v.migracao = b.migracao ? { versao: R().inteiro(mg.versao, 0, 99), de: texto(mg.de, 40), quando: texto(mg.quando, 40), pendencias: lista(mg.pendencias).map(function (t) { return texto(t, 300); }).slice(0, 10), visto: mg.visto === true } : null;
    return v;
  }

  /* Teste estendido (Gamma p. 50): pontos até a meta, três falhas perdem.
     Em grupo, pontos e falhas são de todos; aberto, cada perícia vale uma
     vez (testando ou ajudando). */
  function normalizarEstendido(x) {
    var o = obj(x);
    if (!o.id) return null;
    return {
      id: texto(o.id, 80), nome: texto(o.nome, 120) || "Teste estendido", pericia: texto(o.pericia, 60), atributo: K().ATRIBUTOS[o.atributo] ? o.atributo : "",
      dt: inteiro(o.dt, 0, 40, 10), meta: inteiro(o.meta, 1, 999, 20), limite: inteiro(o.limite, 1, 20, 3), aberto: o.aberto === true, banal: o.banal === true,
      quem: lista(o.quem).map(String).slice(0, 12), pontos: inteiro(o.pontos, 0, 9999), falhas: inteiro(o.falhas, 0, 99),
      usadas: lista(o.usadas).map(function (u) { return texto(u, 60); }).slice(0, 60),
      estado: ["aberto", "vencido", "perdido", "encerrado"].indexOf(o.estado) >= 0 ? o.estado : "aberto",
      historico: lista(o.historico).map(function (h) { return texto(h, 300); }).slice(-30),
    };
  }

  function normalizarPonto(x) {
    var p = obj(x);
    return {
      id: texto(p.id, 80) || id(), nome: texto(p.nome, 120) || "Ponto de interesse", descricao: texto(p.descricao, 2000), revelado: p.revelado !== false,
      pistas: lista(p.pistas).map(function (q) {
        var o = obj(q);
        var pericias = lista(o.pericias).map(function (k) { return texto(k, 60).toLowerCase(); }).filter(Boolean);
        if (!pericias.length && o.pericia) pericias = [texto(o.pericia, 60).toLowerCase()];
        return { id: texto(o.id, 80) || id(), pericias: pericias.slice(0, 4), dt: inteiro(o.dt, 0, 40, 6), texto: texto(o.texto, 1200) };
      }).slice(0, 30),
      contextual: texto(p.contextual, 4000), notaPrivada: texto(p.notaPrivada, 2000),
    };
  }
  /* O que as ferramentas da Ordo Realitas leem num ponto. */
  function normalizarLeituras(x) {
    var v = {};
    K().ORDEM_FERRAMENTAS.filter(function (k) { return k !== "laser" && k !== "compendium"; }).forEach(function (k) {
      var o = obj(obj(x)[k]), c = { texto: texto(o.texto, 1200) };
      if (k === "laboratorio" && o.sequencia) c.sequencia = inteiro(o.sequencia, 4, 6, 4);
      if (k === "radio") {
        c.falsos = lista(o.falsos).map(function (t) { return texto(t, 120); }).filter(Boolean).slice(0, 12);
        c.conjuntos = lista(o.conjuntos).map(function (t) { return texto(t, 120); }).filter(function (t) { return t && c.falsos.indexOf(t) < 0; }).slice(0, 18);
      }
      if (c.texto || c.sequencia || (c.conjuntos && c.conjuntos.length)) v[k] = c;
    });
    return v;
  }
  /* Os desafios, a leitura das ferramentas e o documento da campanha ligado
     a cada pista (pelo id: renomear não desfaz a ligação).
     Um ponto de missão pronta que o Mestre tinha editado fica como dele, sem
     as leituras da missão. Se uma pista dependia de condição que não existe
     mais, ele volta oculto: quem decide revelar é o Mestre. */
  function normalizarPontoV91(x) {
    var p = obj(x);
    var n = normalizarPonto(p);
    n.desafios = lista(p.desafios).map(function (d) { return texto(d, 80); }).filter(Boolean).slice(0, 8);
    n.ferramentas = p.origem === "pacote" ? {} : normalizarLeituras(p.ferramentas);
    n.pistas.forEach(function (q, i) {
      var o = obj(lista(p.pistas)[i]);
      q.documentoId = texto(o.documentoId, 80);
      if (o.restricao || o.dtSe || lista(o.requer).length || lista(o.jogadores).length) n.revelado = false;
    });
    return n;
  }

  function normalizarParticipante(x) {
    var p = obj(x);
    if (!p.id) return null;
    var tipo = p.tipo === "npc" ? "npc" : "pc";
    var v = { id: texto(p.id, 80), tipo: tipo, personagemId: tipo === "pc" ? texto(p.personagemId, 80) : "", nome: texto(p.nome, 120) || "?", oculto: p.oculto === true, esquivaAuto: p.esquivaAuto === true,
      /* Gastar armadura é escolha de quem joga (os pontos não voltam no
         playtest); o NPC usa sempre que tiver. */
      armaduraAuto: tipo === "npc" ? p.armaduraAuto !== false : p.armaduraAuto === true };
    if (tipo === "npc") {
      v.bloco = R().normalizar(p.bloco);
      v.ataques = lista(p.ataques).map(function (a) { return R().normalizarItem(Object.assign({ tipo: "arma" }, obj(a))); }).slice(0, 6);
      v.notas = texto(p.notas, 1200);
      /* v9.1: ameaça de origem, RD (null = não impressa), especiais com
         motor, quando chega (ondas) e a quem está agarrando. */
      v.ameaca = texto(p.ameaca, 60);
      v.rd = p.rd === null || p.rd === undefined || p.rd === "" ? null : inteiro(p.rd, 0, 99, 0);
      v.especiais = lista(p.especiais).map(function (x) { var o = obj(x); return o.id && o.motor ? { id: texto(o.id, 40), nome: texto(o.nome, 80), motor: copiar(obj(o.motor)), fase: texto(o.fase, 20), dano: o.dano === null || o.dano === undefined ? null : inteiro(o.dano, -10, 50, 0) } : null; }).filter(Boolean).slice(0, 8);
      v.chegaEm = inteiro(p.chegaEm, 0, 100000, 0);
      v.onda = inteiro(p.onda, 0, 999, 0);
      v.aoDestruir = lista(p.aoDestruir).map(function (s) { return texto(s, 60); }).filter(Boolean).slice(0, 6);
      v.objeto = p.objeto === true;
      /* Objeto do Gamma (p. 69): a DT do ataque; 0 = em curto acerta sempre. */
      if (p.dtAtaque !== undefined && p.dtAtaque !== null && p.dtAtaque !== "") v.dtAtaque = inteiro(p.dtAtaque, 0, 40, 7);
    }
    return v;
  }

  /* ---------------------------------------------------------------
     UTILITÁRIOS
     --------------------------------------------------------------- */
  function agora() { return new Date().toISOString(); }
  function log(e, t, privado) { (privado ? e.privado : e.registro).push({ quando: agora(), texto: String(t).slice(0, 400) }); }
  function chaveDaMissao(e, local) { return local ? "l" + local : "m" + e.missao.numero; }
  function nomeDe(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }
  function bloco(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  /* Sem as que o servidor não conseguiu ler (ver aplicar). */
  function legiveis(fichas) { return Object.keys(fichas).filter(function (pid) { return !Object.getOwnPropertyDescriptor(fichas, pid).get; }); }

  function participante(e, idP) { return e.combate.participantes.filter(function (p) { return p.id === idP; })[0] || null; }
  function participanteDoPersonagem(e, pid) { return e.combate.participantes.filter(function (p) { return p.personagemId === pid; })[0] || null; }
  /* O bloco de um participante (ficha do PC ou o do NPC). */
  function blocoDoAtor(e, fichas, p) { return p ? (p.tipo === "pc" ? bloco(fichas, p.personagemId) : p.bloco) : null; }
  function foraDeCombate(b) { return !b || b.estado.morto || b.estado.colapso || b.estado.inconsciente || M().pontos(b, "pv") <= 0 && !b.estado.morteLenta; }

  /* A permissão de agir por um personagem: o Mestre, ou quem pode. */
  function podeAgir(papel, pid) { return !!papel.mestre || lista(papel.pode).indexOf(pid) >= 0; }

  function registrarRolagem(e, quem, nome, m, res, saida) {
    var r = { id: id(), quem: quem, nome: nome, rotulo: m.rotulo, dados: res.dados.map(function (d) { return { faces: d.faces, valor: d.valor, anulado: d.anulado, somado: d.somado, fonte: d.fonte }; }), pavor: res.pavor, total: res.total, dt: res.dt, ra: res.ra, rb: res.rb, critico: res.critico, falhaCritica: res.falhaCritica, sucesso: res.sucesso, quando: agora() };
    e.rolagens.push(r); e.rolagens = e.rolagens.slice(-MAX_ROLAGENS);
    if (saida) saida.rolagens.push(r);
    return r;
  }
  function descreverResultado(res) {
    var faces = res.dados.map(function (d) { return (d.anulado ? "~" : "") + d.valor + (d.somado ? "" : "*"); }).join(", ");
    var s = "[" + faces + "]" + (res.pavor ? " pavor " + res.pavor.valor : "") + " = " + res.total + (res.dt !== null && res.dt !== undefined ? " vs DT " + res.dt : "");
    if (res.critico) s += " · CRÍTICO";
    else if (res.falhaCritica) s += " · FALHA CRÍTICA";
    else if (res.sucesso === true) s += " · sucesso";
    else if (res.sucesso === false) s += " · falha";
    return s;
  }

  /* ---------------------------------------------------------------
     FICHAS QUE UMA OPERAÇÃO TOCA
     --------------------------------------------------------------- */
  /* Quase toda operação pode tocar outra ficha (Prontidão de um aliado,
     ajuda, relação, fase de combate): carrega as da campanha. As
     configurações do Mestre não tocam ficha nenhuma. */
  function fichasDaOperacao(e, op, todos) {
    var o = obj(op);
    if (OPS_SEM_FICHA.indexOf(o.tipo) >= 0) return [];
    return lista(todos).map(String);
  }

  /* ---------------------------------------------------------------
     A PORTA
     --------------------------------------------------------------- */
  /* Começar, avançar e encerrar partem do que a tela mostrava (`de`): se
     outra tela já fez isso, a ação não passa para o que veio depois. O mesmo
     vale para o que se grava inteiro: a cena e uma entrada da biblioteca. */
  function versaoNaBiblioteca(e, id) {
    var r = lista(obj(e.paranormal).biblioteca).filter(function (x) { return x.id === id; })[0];
    return r ? r.versao : 0;
  }
  function versaoDoPreparado(e, que, id) {
    var r = lista(obj(obj(e.proc).preparados)[que === "encontro" ? "encontros" : "efeitos"]).filter(function (x) { return x.id === id; })[0];
    return r ? r.versao : 0;
  }
  var PARTIDAS = {
    novaMissao: function (e) { return e.missao.numero; },
    novaCena: function (e) { return e.cena.numero; },
    iniciarCombate: function (e) { return e.combate.ativo; },
    aplicarFase: function (e) { return [e.combate.rodada, e.combate.fase, e.combate.etapa].join(); },
    configurarCena: function (e) { var p = obj(e.proc); return lista(p.presentes).join(); },
    preparadoSalvar: function (e, o) { return versaoDoPreparado(e, o.que, obj(o.dado).id); },
    preparadoRemover: function (e, o) { return versaoDoPreparado(e, o.que, o.id); },
    /* Começar, mudar de etapa ou chamar uma onda partem da etapa e das ondas à vista. */
    encontro: function (e) { var x = obj(obj(e.proc).encontro); return [x.ativo === true, x.etapa || "", x.etapaInicio || 0, lista(obj(x.ondas).geradas).length].join(); },
    ritualSalvar: function (e, o) { return versaoNaBiblioteca(e, obj(o.ritual).id); },
    ritualRemover: function (e, o) { return versaoNaBiblioteca(e, o.id); },
  };
  /* Qual combate está aberto ("": nenhum). Encerrar é o que se via: o de antes
     não encerra o que começou depois, nem com os mesmos participantes, e o fim
     da cena não leva um que ela não mostrava. O gravado antes de haver `id` diz
     só "combate". */
  function qualCombate(e) { return e.combate.ativo ? e.combate.id || "combate" : ""; }
  function outroCombate(e, o) {
    if (o.combate === undefined || (o.tipo !== "encerrarCombate" && o.tipo !== "novaCena")) return false;
    var agora = qualCombate(e);
    return agora !== String(o.combate) && (!!agora || o.tipo === "encerrarCombate");
  }
  function daqui(e, op) {
    return Object.assign(PARTIDAS[op.tipo] ? { de: String(PARTIDAS[op.tipo](e, op)) } : {}, op.tipo === "encerrarCombate" || op.tipo === "novaCena" ? { combate: qualCombate(e) } : {}, op);
  }

  function aplicar(e, fichas, op, papel, rolar, opcoes) {
    var o = obj(op);
    var ctx = Object.assign({ local: 0 }, obj(opcoes));
    var saida = { ok: true, eventos: [], rolagens: [], tocadas: [], resultado: {} };
    var antes = {}, faltou = "";
    Object.keys(fichas).forEach(function (pid) { antes[pid] = JSON.stringify(fichas[pid].bloco); });
    if (OPS_DO_MESTRE.indexOf(o.tipo) < 0 && OPS_DO_PERSONAGEM.indexOf(o.tipo) < 0) return { ok: false, motivo: "Operação desconhecida." };
    if (OPS_DO_MESTRE.indexOf(o.tipo) >= 0 && !papel.mestre) return { ok: false, motivo: "Só o Mestre pode fazer isso." };
    if (o.de !== undefined && PARTIDAS[o.tipo] && String(PARTIDAS[o.tipo](e, o)) !== String(o.de) || outroCombate(e, o)) return { ok: false, conflito: true, motivo: "A mesa já seguiu em outra tela." };
    var fn = OPERACOES[o.tipo];
    saida.documentos = [];
    /* `ilegiveis`: as que são da mesa e o servidor não conseguiu ler. A ação que
       precisa de uma delas para ali, sem valer para as outras. */
    lista(ctx.ilegiveis).forEach(function (pid) { Object.defineProperty(fichas, pid, { enumerable: true, configurable: true, get: function () { faltou = pid; throw new Error("Ficha ilegível."); } }); });
    var r;
    try { r = ctx.parou && obj(obj(ctx.inicio).pedido).tipo && !ctx.inicio.pedido.relacao ? retomarUso(e, fichas, o, papel, rolar, saida, ctx, fn) : fn(e, fichas, o, papel, rolar, saida, ctx); }
    catch (erro) { if (!faltou) throw erro; }
    finally { lista(ctx.ilegiveis).forEach(function (pid) { delete fichas[pid]; }); }
    if (faltou) return { ok: false, ilegivel: faltou };
    if (r && r.ok === false) return r;
    Object.keys(fichas).forEach(function (pid) { if (JSON.stringify(fichas[pid].bloco) !== antes[pid]) saida.tocadas.push(pid); });
    e.testes = e.testes.slice(-MAX_TESTES);
    e.registro = e.registro.slice(-MAX_REGISTRO);
    e.privado = e.privado.slice(-MAX_REGISTRO);
    return saida;
  }
  function ev(saida, t, privado) { saida.eventos.push({ texto: String(t), privado: !!privado }); }
  function evs(saida, lista_) { lista(lista_).forEach(function (x) { saida.eventos.push(x); }); }

  /* ---------------------------------------------------------------
     MISSÃO, CENA, CONFIGURAÇÃO
     --------------------------------------------------------------- */
  var OPERACOES = {};
  /* v9.4: só a ambientação. Um pedido de uma aba antiga com `perfil` não
     muda regra nenhuma (as regras são uma só). Trocar a ambientação não
     mexe em dados, habilidades, combate, pistas nem resultados. */
  OPERACOES.configurar = function (e, f, o, p, rolar, s) {
    if (o.ambientacao && K().AMBIENTACOES[o.ambientacao] && o.ambientacao !== e.ambientacao) {
      e.ambientacao = o.ambientacao;
      log(e, "Ambientação da campanha: " + K().AMBIENTACOES[e.ambientacao].nome + " (as regras são as mesmas).");
    }
    if (o.migracaoVista && e.migracao) e.migracao.visto = true;
    ev(s, "Configuração salva.");
  };
  OPERACOES.novaMissao = function (e, f, o, p, rolar, s) {
    Object.keys(f).forEach(function (pid) { M().fimDeMissao(f[pid].bloco).forEach(function (x) { ev(s, f[pid].nome + ": " + x.texto); }); });
    e.missao = { numero: e.missao.numero + 1, nome: texto(o.nome, 120) };
    log(e, "Missão " + e.missao.numero + (e.missao.nome ? " — " + e.missao.nome : "") + ": as relações podem ser invocadas de novo.");
    ev(s, "Nova missão: os usos de relação foram renovados.");
  };
  OPERACOES.novaCena = function (e, fichas, o, p, rolar, s) {
    Object.keys(fichas).forEach(function (pid) {
      var b = fichas[pid].bloco;
      M().fimDeCena(b).forEach(function (x) { s.eventos.push({ texto: fichas[pid].nome + ": " + x.texto, privado: false }); });
      /* Interlúdio e hiato encerram o que dura até lá (Gamma p. 56). */
      if (o.cenaTipo === "interludio" || o.cenaTipo === "hiato") {
        var ce = b.estado.condicoes.filter(function (c) { return c.expira === "interludio"; });
        if (ce.length) { b.estado.condicoes = b.estado.condicoes.filter(function (c) { return c.expira !== "interludio"; }); s.eventos.push({ texto: fichas[pid].nome + ": " + ce.map(function (c) { return K().CONDICOES[c.id].nome; }).join(", ") + " termina.", privado: false }); }
      }
    });
    e.estendidos = lista(e.estendidos).filter(function (x) { return x.estado === "aberto" && o.manterEstendidos === true; });
    e.combate = combateVazio();
    e.cena = { numero: e.cena.numero + 1, nome: texto(o.nome, 120), tipo: CENAS.indexOf(o.cenaTipo) >= 0 ? o.cenaTipo : "livre" };
    e.investigacao.travas = { recapitular: false, compartilhar: false };
    e.ajudas = []; e.reservasGrupo = [];
    e.pedidos.forEach(function (x) { x.aberto = false; });
    GANCHOS.novaCena.forEach(function (fn) { fn(e, fichas, o, s); });
    Object.keys(fichas).forEach(function (pid) {
      M().inicioDeCena(fichas[pid].bloco).forEach(function (x) { s.eventos.push({ texto: fichas[pid].nome + ": " + x.texto, privado: false }); });
    });
    log(e, "Cena " + e.cena.numero + (e.cena.nome ? " — " + e.cena.nome : "") + ".");
  };
  OPERACOES.pedirTeste = function (e, fichas, o, p, rolar, s) {
    var alvos = lista(o.alvos).map(String).slice(0, 12);
    if (!alvos.length) return { ok: false, motivo: "Escolha quem testa." };
    var pedido = { id: id(), rotulo: texto(o.rotulo, 120) || "Teste", atributo: K().ATRIBUTOS[o.atributo] ? o.atributo : "", pericia: texto(o.pericia, 40), dt: o.dt === null || o.dt === "" || o.dt === undefined ? null : inteiro(o.dt, 0, 40, 10), banal: o.banal === true, oculto: o.oculto === true, alvos: alvos, respostas: {}, aberto: true };
    e.pedidos.push(pedido);
    log(e, "O Mestre pede " + pedido.rotulo + (pedido.dt !== null && !pedido.oculto ? " (DT " + pedido.dt + ")" : "") + ".");
    s.resultado.pedido = pedido.id;
  };
  OPERACOES.fecharPedido = function (e, f, o) { e.pedidos.forEach(function (x) { if (x.id === o.id) x.aberto = false; }); };

  /* ---------------------------------------------------------------
     RECURSOS, PAVOR, CONDIÇÕES, CORREÇÕES (Mestre)
     --------------------------------------------------------------- */
  function alvoDoMestre(e, fichas, o) {
    if (o.personagem && bloco(fichas, o.personagem)) return { b: bloco(fichas, o.personagem), nome: nomeDe(fichas, o.personagem), pid: o.personagem };
    var pa = participante(e, o.participante);
    if (pa) return { b: blocoDoAtor(e, fichas, pa), nome: pa.nome, pid: pa.personagemId, participante: pa };
    return null;
  }
  OPERACOES.dano = function (e, fichas, o, p, rolar, s, ctx) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var evd = M().aplicarDano(a.b, { valor: o.valor, tipo: o.danoTipo, naoLetal: o.naoLetal === true, externo: o.externo !== false, armadura: o.armadura === true, tipoDano: texto(o.tipoDano, 20), deFogo: o.deFogo === true });
    evd.forEach(function (x) { ev(s, a.nome + ": " + x.texto); });
    log(e, a.nome + ": " + evd.map(function (x) { return x.texto; }).join(" "));
    /* v9.4: o Mestre pode dizer quem causou (isenções da cena, efeitos de autor). */
    var autor = o.ator ? participante(e, o.ator) : null;
    var vitima = o.participante ? participante(e, o.participante) : participanteDoPersonagem(e, o.personagem);
    if (autor && Number(o.valor) > 0) GANCHOS.aoDano.forEach(function (fn) { fn(e, fichas, vitima, a.b, { valor: Number(o.valor), ator: autor.id }, s); });
  };
  OPERACOES.curar = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var n = M().curar(a.b, o.recurso === "pd" ? "pd" : "pv", o.valor);
    ev(s, a.nome + " recupera " + n + " " + (o.recurso === "pd" ? "PD" : "PV") + ".");
    log(e, a.nome + " recupera " + n + " " + (o.recurso === "pd" ? "PD" : "PV") + ".");
  };
  OPERACOES.pavor = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    if (o.acao === "remover") { a.b.estado.pavor = 0; ev(s, a.nome + ": sem pavor."); }
    else if (o.acao === "definir") { a.b.estado.pavor = o.faces ? R().faces(o.faces, 6) : 0; ev(s, a.nome + ": pavor d" + a.b.estado.pavor + " (ajuste do Mestre)."); }
    else M().darPavor(a.b).forEach(function (x) { ev(s, a.nome + ": " + x.texto); });
    log(e, s.eventos.map(function (x) { return x.texto; }).join(" "));
  };
  OPERACOES.condicao = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var c = String(o.chave || "");
    var nome = R().NOMES_CONDICAO[c];
    if (["caido", "inconsciente", "moribundo", "morto", "perdeAcao"].indexOf(c) >= 0) a.b.estado[c] = c === "perdeAcao" ? (o.valor ? 2 : 0) : o.valor === true;
    else if (!K().CONDICOES[c]) return { ok: false, motivo: "Condição desconhecida." };
    else if (o.valor) {
      var r = R().darCondicao(a.b, c, { atributo: o.atributo, expira: o.expira, rodadas: o.rodadas, dano: o.dano, tipoDano: o.tipoDano, fonte: texto(o.fonte, 80) || "Mestre" });
      if (!r.ok) return r;
      nome = R().NOMES_CONDICAO[r.id] + (o.atributo && K().ATRIBUTOS[o.atributo] ? " (" + K().ATRIBUTOS[o.atributo].nome + ")" : "");
    } else if (!R().tirarCondicao(a.b, c, o.atributo)) return { ok: false, motivo: a.nome + " não está com essa condição." };
    if (c === "agarrado" && !o.valor && a.participante) e.combate.presos = e.combate.presos.filter(function (x) { return x.vitima !== a.participante.id; });
    ev(s, a.nome + ": " + nome + (o.valor ? " ✓" : " removido") + ".");
    log(e, s.eventos[0].texto);
  };
  /* Pontos temporários (Gamma p. 107): o Mestre dá; somam aos que há. */
  OPERACOES.temporarios = function (e, fichas, o, p, rolar, s) {
    var a = alvoDoMestre(e, fichas, o);
    if (!a || !a.b) return { ok: false, motivo: "Alvo não encontrado." };
    var k = o.recurso === "pd" ? "pdTemp" : "pvTemp";
    a.b.recursos[k] = o.definir === true ? inteiro(o.valor, 0, 999) : Math.min(999, a.b.recursos[k] + inteiro(o.valor, 0, 999));
    ev(s, a.nome + ": " + a.b.recursos[k] + " " + (o.recurso === "pd" ? "PD" : "PV") + " temporário(s).");
    log(e, s.eventos[0].texto);
  };
  /* O Mestre corrige uma consequência grave (fica no histórico). */
  OPERACOES.corrigir = function (e, fichas, o, p, rolar, s) {
    var b = bloco(fichas, o.personagem);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    var nome = nomeDe(fichas, o.personagem), t = "";
    if (o.alvo === "lesao") { var l = b.estado.lesoes.filter(function (x) { return x.id === o.id; })[0]; if (!l) return { ok: false, motivo: "Lesão não encontrada." }; if (o.curar === true) l.curado = true; else b.estado.lesoes = b.estado.lesoes.filter(function (x) { return x.id !== o.id; }); t = "lesão " + (o.curar === true ? "curada" : "removida") + ": " + l.nome; }
    else if (o.alvo === "trauma") { var tr = b.estado.traumas.filter(function (x) { return x.id === o.id; })[0]; if (!tr) return { ok: false, motivo: "Trauma não encontrado." }; tr.curado = o.curar !== false; if (o.curar === "remover") b.estado.traumas = b.estado.traumas.filter(function (x) { return x.id !== o.id; }); t = "trauma " + (tr.curado ? "curado" : "reaberto") + ": " + tr.nome; }
    else if (o.alvo === "contadores") { b.estado.testesLesao = 0; b.estado.testesTrauma = 0; t = "contadores de lesão e trauma zerados"; }
    else if (o.alvo === "vida") { b.estado.morto = false; b.estado.colapso = false; b.estado.morteLenta = false; t = "morte/colapso desfeitos"; }
    else if (o.alvo === "pendente") { b.estado.pendentes = b.estado.pendentes.filter(function (x) { return x.id !== o.id; }); t = "teste pendente descartado"; }
    else return { ok: false, motivo: "Correção desconhecida." };
    M().registrar(b, "correcao", "Correção do Mestre: " + t + ".");
    b.historico[b.historico.length - 1].corrigido = true;
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, R().pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, R().pdMax(b));
    ev(s, nome + ": " + t + ".");
    log(e, nome + ": correção do Mestre — " + t + ".");
  };

  /* ---------------------------------------------------------------
     TESTES
     --------------------------------------------------------------- */
  function ajudasPara(e, pid) { return e.ajudas.filter(function (a) { return a.alvo === pid && !a.consumida; }); }

  OPERACOES.teste = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || "");
    var b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (b.estado.morto || b.estado.colapso) return { ok: false, motivo: "Este personagem está fora de jogo." };
    var pedido = copiar(obj(o.pedido));
    var cx = obj(o.contexto);
    /* Teste pendente (lesão/trauma): o motor diz o teste. */
    if (cx.pendente) {
      var pend = b.estado.pendentes.filter(function (x) { return x.id === cx.pendente; })[0];
      if (!pend) return { ok: false, motivo: "Esse teste pendente não existe mais." };
      var base = M().pedidoDoPendente(b, pend);
      pedido = Object.assign(base, { usar: pedido.usar, passos: pedido.passos, alvoDosPassos: pedido.alvoDosPassos, bonus: base.bonus.concat(lista(pedido.bonus)) });
    }
    if (cx.pedido) {
      var pe = e.pedidos.filter(function (x) { return x.id === cx.pedido; })[0];
      if (!pe || !pe.aberto) return { ok: false, motivo: "O pedido foi encerrado." };
      if (pe.alvos.indexOf(pid) < 0) return { ok: false, motivo: "O pedido não é para este personagem." };
      if (pe.respostas[pid]) return { ok: false, motivo: "Já respondido." };
      pedido.rotulo = pe.rotulo; if (pe.dt !== null) pedido.dt = pe.dt;
      pedido.banal = pe.banal === true;
      if (!pedido.atributo && pe.atributo) pedido.atributo = pe.atributo;
      if (!pedido.pericia && pe.pericia) pedido.pericia = pe.pericia;
    }
    /* Ajudas declaradas para este personagem: passos e bônus. */
    var ajudas = ajudasPara(e, pid);
    pedido.passos = lista(pedido.passos);
    pedido.bonus = lista(pedido.bonus);
    ajudas.forEach(function (a) {
      if (a.passos) pedido.passos.push({ alvo: a.alvoPasso || "pericia", n: a.passos, fonte: "Ajuda de " + a.nomeAjudante });
      if (a.bonusRelacao) pedido.bonus.push({ faces: a.bonusRelacao, fonte: "Relação (ajuda de " + a.nomeAjudante + ")" });
    });
    /* Reserva de grupo (Plano Estratégico). */
    var grupo = lista(obj(pedido.usar).grupo).filter(function (gid) { return e.reservasGrupo.some(function (r) { return r.id === gid; }); });
    grupo.forEach(function (gid) { var r = e.reservasGrupo.filter(function (x) { return x.id === gid; })[0]; pedido.bonus.push({ faces: r.faces, fonte: r.fonte }); });
    var mt = M().montar(b, pedido, { permitir20: false });
    if (!mt.ok) return mt;
    var m = mt.montagem;
    /* O custo da habilidade que pede o teste sai junto: sem saldo para os
       dois, nada é gasto nem rolado. */
    var hab = inteiro(obj(cx.habilidade).pd, 0, 99, 0), falta = M().faltaPara(b, m.custos, hab);
    /* Refeita depois de parar no meio, a ficha que já gravou já pagou. */
    if (!jaGravou(ctx, pid)) {
      if (falta) return { ok: false, motivo: falta };
      M().pagarCustos(b, m.custos);
      if (hab) M().pagarCustos(b, { pd: hab });
    }
    e.reservasGrupo = e.reservasGrupo.filter(function (r) { return grupo.indexOf(r.id) < 0; });
    var rolagem = M().rolar(m, rolar);
    var t = { id: id(), quem: pid, nome: nomeDe(fichas, pid), montagem: m, rolagem: rolagem, pos: { ajustes: [], trocas: [], soma: [] }, usos: {}, contexto: hab ? Object.assign(copiar(cx), { habilidadePaga: true }) : copiar(cx), ajudas: ajudas.map(function (a) { return a.id; }), estado: "aguardando", quando: agora(), rodada: e.combate.ativo ? e.combate.rodada : null, aguardar: o.aguardar === true };
    ajudas.forEach(function (a) { a.consumida = true; });
    t.resultado = M().resolver(m, rolagem, t.pos);
    e.testes.push(t);
    s.resultado.teste = t.id;
    var opcoes = opcoesPos(e, fichas, t, papel);
    if (!opcoes.algum || o.confirmar === true) return finalizar(e, fichas, t, papel, rolar, s, ctx);
    s.resultado.aguardando = true;
    s.resultado.opcoes = opcoes;
    ev(s, t.nome + " · " + m.rotulo + ": " + descreverResultado(t.resultado) + " — escolhas pós-rolagem abertas.");
  };

  /* O que ainda pode mudar o teste antes de valer. */
  function opcoesPos(e, fichas, t, papel) {
    var b = bloco(fichas, t.quem);
    var o = { analise: 0, prontidao: [], olhar: false, social: null, mentoria: null, escolherSoma: false, algum: false };
    if (!b) return o;
    R().habilidadesDoTipo(b, "analise").forEach(function (h) { o.analise += h.estado.marcadores; });
    o.analise -= t.pos.ajustes.reduce(function (s, a) { return s + Math.abs(Number(a.delta) || 0); }, 0);
    o.analise = Math.max(0, o.analise);
    var faces = t.resultado.dados.map(function (d) { return d.valor; });
    var rerrolavel = faces.some(function (v) { return v !== 1; });
    /* Prontidão (Beta): a própria ou de outro ser em alcance curto. */
    legiveis(fichas).forEach(function (pid) {
      var bx = fichas[pid].bloco;
      R().habilidadesDoTipo(bx, "prontidao").forEach(function (h) {
        var chave = "rodada:prontidao:" + h.id;
        var usadoNoTeste = t.usos["prontidao:" + pid];
        var usadoNaRodada = t.rodada !== null && bx.estado.usos[chave] === t.rodada;
        if (!usadoNoTeste && !usadoNaRodada && M().pontos(bx, "pd") >= R().motorDe(h, bx).pd && rerrolavel) o.prontidao.push({ por: pid, nome: fichas[pid].nome, pd: R().motorDe(h, bx).pd, proprio: pid === t.quem });
      });
    });
    if (t.montagem.examinar && !t.usos.olhar) R().habilidadesDoTipo(b, "rerrolarExaminar").forEach(function (h) { if (M().pontos(b, "pd") >= R().motorDe(h, b).pd) o.olhar = { pd: R().motorDe(h, b).pd }; });
    /* Óculos escuros: uma vez por cena, um dado de um teste social. */
    if (t.montagem.social && !t.usos.social) lista(b.itens).forEach(function (i) { if (!o.social && i.efeitos.indexOf("rerrolarSocial") >= 0 && R().itemAtivo(b, i) && !b.estado.usos["cena:" + i.id]) o.social = { item: i.id, nome: i.nome }; });
    t.ajudas.forEach(function (aid) { var a = e.ajudas.filter(function (x) { return x.id === aid; })[0]; if (a && a.mentoria && !t.usos.mentoria) o.mentoria = { valor: a.mentoria, nome: a.nomeAjudante }; });
    var vivos = t.resultado.dados.filter(function (d) { return !d.anulado; }).length;
    o.escolherSoma = vivos > M().MAX_DADOS_SOMADOS;
    /* A Prontidão de um ALIADO só segura o teste quando quem rolou pediu
       para esperar reações, ou em combate (a fase espera o Mestre). */
    var esperaAliados = t.aguardar === true || !!(t.contexto && t.contexto.combate);
    var prontidaoQueSegura = o.prontidao.filter(function (x) { return x.proprio || esperaAliados; });
    o.algum = o.analise > 0 || prontidaoQueSegura.length > 0 || !!o.olhar || !!o.social || !!o.mentoria || o.escolherSoma;
    return o;
  }

  OPERACOES.resolverTeste = function (e, fichas, o, papel, rolar, s, ctx) {
    var t = e.testes.filter(function (x) { return x.id === o.testeId; })[0];
    if (!t) return { ok: false, motivo: "Teste não encontrado." };
    if (t.estado !== "aguardando") return { ok: false, motivo: "Este teste já valeu." };
    var b = bloco(fichas, t.quem);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    var donoDoTeste = podeAgir(papel, t.quem);
    if (!donoDoTeste && (o.mentoria || Array.isArray(o.soma) || o.confirmar)) return { ok: false, motivo: "Só quem rolou (ou o Mestre) decide a soma, a Mentoria e quando o teste vale." };
    /* Análise ±1 (Beta): só quem rolou. */
    if (lista(o.ajustes).length) {
      if (!donoDoTeste) return { ok: false, motivo: "Só quem rolou usa Análise." };
      var disp = opcoesPos(e, fichas, t, papel).analise;
      var pedidos = lista(o.ajustes).map(function (a) { return { indice: inteiro(a.indice, 0, 3), delta: Number(a.delta) > 0 ? 1 : -1 }; });
      if (pedidos.length > disp) return { ok: false, motivo: "Marcadores de análise insuficientes (" + disp + ")." };
      t.pos.ajustes = t.pos.ajustes.concat(pedidos);
    }
    /* Rolar de novo um dado: Prontidão (de quem a tem) ou Olhar Infalível. */
    if (o.rerrolar) {
      var rr = obj(o.rerrolar), i = inteiro(rr.indice, 0, 3);
      if (i >= t.montagem.dados.length) return { ok: false, motivo: "Dado inválido." };
      var atual = M().resolver(t.montagem, t.rolagem, t.pos).dados[i].valor;
      if (rr.fonte === "olhar") {
        if (!donoDoTeste) return { ok: false, motivo: "Só quem rolou usa Olhar Infalível." };
        var ho = R().habilidadesDoTipo(b, "rerrolarExaminar")[0];
        if (!ho || !t.montagem.examinar || t.usos.olhar) return { ok: false, motivo: "Olhar Infalível não se aplica aqui." };
        var c1 = M().pagarCustos(b, { pd: R().motorDe(ho, b).pd }); if (!c1.ok) return c1;
        t.usos.olhar = true;
      } else if (rr.fonte === "social") {
        var os = donoDoTeste ? opcoesPos(e, fichas, t, papel).social : null;
        if (!os) return { ok: false, motivo: "Nenhum item permite isso agora." };
        b.estado.usos["cena:" + os.item] = true;
        t.usos.social = os.nome;
      } else {
        var por = String(rr.por || t.quem);
        if (!podeAgir(papel, por)) return { ok: false, motivo: "Você não conduz quem tem a Prontidão." };
        var bp = bloco(fichas, por);
        var hp = bp ? R().habilidadesDoTipo(bp, "prontidao")[0] : null;
        if (!hp) return { ok: false, motivo: "Sem Prontidão." };
        if (atual === 1) return { ok: false, motivo: "Prontidão não rola de novo um dado que deu 1." };
        if (t.usos["prontidao:" + por] || (t.rodada !== null && bp.estado.usos["rodada:prontidao:" + hp.id] === t.rodada)) return { ok: false, motivo: "Prontidão já foi usada nesta rodada." };
        if (por !== t.quem && rr.alcanceCurto !== true) return { ok: false, motivo: "Confirme que o ser está em alcance curto." };
        var c2 = M().pagarCustos(bp, { pd: R().motorDe(hp, bp).pd }); if (!c2.ok) return c2;
        t.usos["prontidao:" + por] = true;
        if (t.rodada !== null) bp.estado.usos["rodada:prontidao:" + hp.id] = t.rodada;
      }
      var novo = rolar(t.montagem.dados[i].faces), fonteR = rr.fonte === "olhar" ? "Olhar Infalível" : rr.fonte === "social" ? t.usos.social : "Prontidão";
      t.pos.trocas.push({ indice: i, valor: novo, fonte: fonteR });
      ev(s, t.nome + ": " + fonteR + " — o dado " + (i + 1) + " sai de " + atual + " para " + novo + ".");
    }
    /* Mentoria: troca um dado pela RA de quem ajudou. */
    if (o.mentoria) {
      var op = opcoesPos(e, fichas, t, papel).mentoria;
      if (!op) return { ok: false, motivo: "Sem Mentoria disponível." };
      var im = inteiro(obj(o.mentoria).indice, 0, 3);
      t.pos.trocas.push({ indice: im, valor: Math.min(op.valor, t.montagem.dados[im].faces), fonte: "Mentoria de " + op.nome });
      t.usos.mentoria = true;
    }
    if (Array.isArray(o.soma)) t.pos.soma = o.soma.map(Number).slice(0, 3);
    t.resultado = M().resolver(t.montagem, t.rolagem, t.pos);
    if (o.confirmar) return finalizar(e, fichas, t, papel, rolar, s, ctx);
    s.resultado.teste = t.id;
    s.resultado.aguardando = true;
    s.resultado.opcoes = opcoesPos(e, fichas, t, papel);
  };

  /* O teste VALE: custos de marcador, Ímpeto, pavor e o efeito. */
  function finalizar(e, fichas, t, papel, rolar, s, ctx) {
    var b = bloco(fichas, t.quem);
    var res = t.resultado = M().resolver(t.montagem, t.rolagem, t.pos);
    /* Marcadores de Análise gastos. */
    var gastos = t.pos.ajustes.length;
    R().habilidadesDoTipo(b, "analise").forEach(function (h) { var tira = Math.min(h.estado.marcadores, gastos); h.estado.marcadores -= tira; gastos -= tira; });
    t.estado = "final";
    registrarRolagem(e, t.quem, t.nome, t.montagem, res, s);
    var linha = t.nome + " · " + t.montagem.rotulo + (t.montagem.atributoTrocado ? " (com " + K().ATRIBUTOS[t.montagem.atributo].nome + ")" : "") + ": " + descreverResultado(res);
    ev(s, linha);
    log(e, linha);
    M().aposTeste(b, t.montagem, res).forEach(function (x) { ev(s, t.nome + ": " + x.texto); });
    var cx = obj(t.contexto);
    if (cx.pendente) {
      var rp = M().resolverPendente(b, cx.pendente, res, rolar, e.combate.ativo ? e.combate.rodada : null);
      if (!rp.ok) return rp;
      if (rp.tabela) ev(s, t.nome + ": d20 na tabela → " + rp.tabela.rolagens.join(" e ") + (rp.tabela.bonus ? " +" + rp.tabela.bonus : "") + ".");
      rp.eventos.forEach(function (x) { ev(s, t.nome + ": " + x.texto); log(e, t.nome + ": " + x.texto); });
    }
    if (cx.pedido) {
      var pe = e.pedidos.filter(function (x) { return x.id === cx.pedido; })[0];
      if (pe) pe.respostas[t.quem] = { total: res.total, sucesso: res.sucesso, critico: res.critico, falhaCritica: res.falhaCritica, teste: t.id };
    }
    /* Mentor (veterano em diante): PD quando a pessoa ajudada passa. */
    if (res.sucesso && !t.montagem.banal) lista(t.ajudas).forEach(function (aid) {
      var a = e.ajudas.filter(function (x) { return x.id === aid; })[0], bm = a && a.recupera ? bloco(fichas, a.ajudante) : null;
      if (bm) { var nr = M().curar(bm, "pd", a.recupera); if (nr) ev(s, a.nomeAjudante + " · Mentor: recupera " + nr + " PD."); }
    });
    if (cx.estendido) concluirEstendido(e, fichas, t, res, s);
    if (cx.investigacao) concluirExaminar(e, fichas, t, res, s);
    if (cx.solicitacao) concluirSolicitacao(e, t, res, s);
    if (cx.proc) GANCHOS.aoFinalizar.forEach(function (fn) { fn(e, fichas, t, res, s, rolar, ctx); });
    if (cx.habilidade) concluirHabilidade(e, fichas, t, res, s, rolar, ctx);
    if (cx.combate) {
      var d = e.combate.declaracoes.filter(function (x) { return x.id === cx.combate; })[0];
      if (d) { d.teste = t.id; d.resultado = res; }
    }
    if (res.falhaCritica && cx.tabelaFalha !== false) ev(s, t.nome + ": falha crítica — o Mestre aplica a penalidade ou rola 1d8 na tabela (Gamma p. 52).");
    s.resultado.teste = t.id;
    s.resultado.final = true;
    s.resultado.resultado = res;
  }

  /* ---------------------------------------------------------------
     HABILIDADES
     --------------------------------------------------------------- */
  function habilidadeDaFicha(b, hid) { return lista(b.habilidades).filter(function (h) { return h.id === hid || h.ref === hid; })[0] || null; }

  OPERACOES.usarHabilidade = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var h = habilidadeDaFicha(b, o.habilidade);
    if (!h) return { ok: false, motivo: "Habilidade não encontrada." };
    var m = R().motorDe(h, b);
    if (!m) return { ok: false, motivo: "Esta habilidade não tem efeito automático: descreva e confirme com o Mestre." };
    var nome = nomeDe(fichas, pid);
    var f = HABILIDADES_ATIVAS[m.tipo];
    if (!f) return { ok: false, motivo: "Esta habilidade age sozinha (na hora certa) ou é narrativa." };
    return f(e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid);
  };

  /* Ações extras não se acumulam (Gamma p. 57). */
  var SO_UMA_EXTRA = "Só uma ação extra por rodada.";
  /* O que as habilidades de quem cura somam: { valor, partes: [{ fonte, valor }] }.
     Em PD entram só as que valem por efeito (a vocação Curandeiro, do Gamma):
     a Técnica Medicinal, do Alpha, diz "+1 PV por dado" e fica nos PV. O
     Curandeiro do Beta é outra coisa: um teste que cura a RA (curaPorTeste). */
  function curaExtraDe(b, dados, recurso) {
    var partes = R().habilidadesDoTipo(b, "curaExtra").map(function (h) {
      var m = R().motorDe(h, b), cat = K().HABILIDADES[h.ref], de = cat && K().FONTES[cat.fonte], cada = Number(m.valor) || 1;
      if (!m.porEfeito && recurso === "pd") return null;
      return { fonte: h.nome.replace(/ \(vocação\)$/, "") + (de ? " do " + de.curto.split(" ")[0] : ""), valor: cada * (m.porEfeito ? 1 : dados), porDado: m.porEfeito ? 0 : cada };
    }).filter(Boolean);
    return { valor: partes.reduce(function (x, p) { return x + p.valor; }, 0), partes: partes };
  }
  function textoDoBonus(p) { return p.fonte + (p.porDado ? ", +" + p.porDado + " por dado" : ""); }
  /* Os dados, cada bônus e o total de uma cura; e a rolagem dela, para o
     histórico. `n`: quanto a ficha recuperou (null: sem ficha, aplica-se à mão). */
  function contaDaCura(s, o) {
    var soma = o.dados.reduce(function (x, y) { return x + y; }, 0), total = soma + o.extra.valor;
    s.rolagens.push({ id: id(), quem: o.quem, nome: o.nome, rotulo: o.rotulo, dados: o.dados.map(function (v) { return { faces: o.faces, valor: v }; }), total: total, quando: agora(),
      cura: { recurso: o.recurso, para: o.para, partes: o.extra.partes, recuperou: o.n } });
    return o.dados.length + "d" + o.faces + " [" + o.dados.join(", ") + "]" + o.extra.partes.map(function (p) { return " + " + p.valor + " (" + textoDoBonus(p) + ")"; }).join("");
  }
  /* O que a ficha recuperou de fato. Refeita a ação, quem já tinha recebido
     fica como está, e vale o que foi anotado na primeira vez. */
  function jaGravou(ctx, pid) { return lista(obj(ctx).receberam).indexOf(pid) >= 0; }
  function curarUmaVez(b, pid, recurso, vale, s, ctx) {
    var ja = jaGravou(ctx, pid), antes = obj(obj(ctx.inicio).falta).recuperou;
    var n = !ja ? M().curar(b, recurso, vale) : typeof antes === "number" ? antes : vale;
    s.inicio = { falta: { recuperou: n } };
    return n;
  }
  function recuperou(n, total, recurso) { return " → recupera " + n + " " + recurso.toUpperCase() + (n < total ? " (de " + total + ": chegou ao máximo)" : ""); }
  /* Como o histórico da campanha mostra a cura. */
  function parcelasDaCura(r) {
    var c = r.cura, sigla = String(c.recurso).toUpperCase(), faces = lista(r.dados), soma = faces.reduce(function (x, d) { return x + d.valor; }, 0);
    return [{ rotulo: faces.length + "d" + (faces[0] || {}).faces, valor: soma, detalhe: faces.map(function (d) { return d.valor; }).join(" + ") }]
      .concat(lista(c.partes).map(function (p) { return { rotulo: textoDoBonus(p), valor: p.valor }; }),
        c.recuperou === null ? [{ rotulo: c.para + " recebe à mão, até o máximo (" + sigla + ")", valor: r.total, semSinal: true }]
          : [{ rotulo: c.para + " recuperou (" + sigla + ")" + (c.recuperou < r.total ? ", chegou ao máximo" : ""), valor: c.recuperou, semSinal: true, detalhe: c.recuperou ? "" : "nada" }]);
  }
  var HABILIDADES_ATIVAS = {
    sextoSentido: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      if (b.estado.usos["cena:" + h.id]) return { ok: false, motivo: h.nome + ": uma vez por cena." };
      if (M().pontos(b, "pd") < m.pd) return { ok: false, motivo: "PD insuficiente." };
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: { pericia: m.pericia || "intuicao", dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, contexto: { habilidade: { id: h.id, tipo: m.tipo, pd: m.pd, faces: m.faces } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    },
    analise: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var antes = h.estado.marcadores;
      h.estado.marcadores = Math.min(m.maximo, antes + m.ganho);
      ev(s, nome + " · " + h.nome + ": " + antes + " → " + h.estado.marcadores + " marcador(es) (máximo " + m.maximo + ").");
      log(e, s.eventos[s.eventos.length - 1].texto);
    },
    avaliacao: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var livres = m.maximo - h.estado.reserva.length;
      if (livres <= 0) return { ok: false, motivo: "Já tem " + m.maximo + " dados de " + h.nome + "." };
      var pg = M().pagarCustos(b, { pd: m.pd }); if (!pg.ok) return pg;
      var alvo = texto(o.alvo, 120) || "ser ou ambiente";
      for (var i = 0; i < Math.min(m.dados, livres); i++) h.estado.reserva.push({ id: id(), faces: m.faces, alvo: alvo });
      ev(s, nome + " · " + h.nome + " (" + m.pd + " PD): " + h.estado.reserva.length + " d" + m.faces + " para testes sobre " + alvo + ".");
      log(e, s.eventos[0].texto);
    },
    impeto: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      var op = m.opcoes[inteiro(o.opcao, 0, 9)];
      if (!op || op.efeito === "dado") return { ok: false, motivo: "O dado do Ímpeto entra na hora do teste." };
      if (h.estado.espacos < op.custo) return { ok: false, motivo: "Faltam espaços de ímpeto." };
      if (op.soConflito && !e.combate.ativo && !o.conflito) return { ok: false, motivo: "Essa opção vale em cena de conflito." };
      h.estado.espacos -= op.custo;
      if (op.efeito === "passoAtributo") {
        if (!K().ATRIBUTOS[o.atributo]) return { ok: false, motivo: "Escolha o atributo." };
        b.efeitos.push({ id: id(), tipo: "passoAtributo", alvo: o.atributo, n: 1, faces: 0, expira: "cena", fonte: h.nome, d20: false });
        ev(s, nome + " · " + h.nome + ": " + K().ATRIBUTOS[o.atributo].nome + " +1 passo até o fim da cena.");
      } else if (op.efeito === "acaoExtra") {
        if (b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
        b.estado.acaoExtra = 1;
        ev(s, nome + " · " + h.nome + ": uma ação extra.");
      }
      log(e, s.eventos[0].texto);
    },
    acaoExtraPorPv: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome) {
      if (!e.combate.ativo && !o.conflito) return { ok: false, motivo: h.nome + " vale em cena de conflito." };
      var chave = "cena:" + h.id;
      if (b.estado.usos[chave]) return { ok: false, motivo: "Já usada nesta cena." };
      if (b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
      var pg = M().pagarCustos(b, { pv: m.pv }); if (!pg.ok) return pg;
      b.estado.usos[chave] = true; b.estado.acaoExtra = 1;
      ev(s, nome + " · " + h.nome + " (" + m.pv + " PV): uma ação extra.");
      log(e, s.eventos[0].texto);
    },
    rodadaAntecipada: function (e, f, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var c = e.combate;
      if (!c.ativo || c.rodada !== 0) return { ok: false, motivo: h.nome + " vale no início de um conflito (antes da 1ª rodada)." };
      var pa = participanteDoPersonagem(e, pid);
      if (!pa) return { ok: false, motivo: "Entre no combate primeiro." };
      if (c.antecipados.indexOf(pa.id) >= 0) return { ok: false, motivo: "Já antecipado." };
      var pg = M().pagarCustos(b, { pd: m.pd }); if (!pg.ok) return pg;
      c.antecipados.push(pa.id);
      ev(s, nome + " · " + h.nome + " (" + m.pd + " PD): age numa rodada antes dos demais.");
      log(e, s.eventos[0].texto);
    },
    consumiveis: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var it = lista(b.itens).filter(function (x) { return x.id === o.item; })[0];
      if (!it || !it.consumivel) return { ok: false, motivo: "Escolha o preparado." };
      if (it.quantidade !== null && it.quantidade <= 0) return { ok: false, motivo: it.nome + ": acabou." };
      var alvoPid = o.alvo ? String(o.alvo) : pid;
      if (!bloco(fichas, alvoPid)) return { ok: false, motivo: "Escolha um aliado desta mesa." };
      if (it.consumivel === "vespa") return { ok: false, motivo: "O pote de vespa é um ataque à distância: declare-o no combate (Sobrevivência, dano RA+1)." };
      if (it.consumivel !== "tonico" && it.consumivel !== "balsamo") return { ok: false, motivo: it.nome + " não é um preparado: use pelo inventário." };
      var u = novoUso(fichas, pid, alvoPid, it, it.quantidade !== null ? "unidade" : "");
      if (it.consumivel === "tonico") { u.efeito = "passo"; u.fim = "Físico +1 passo nesta cena."; }
      if (it.consumivel === "balsamo") { rolarCura(u, b, 2, 4, "pv", rolar); u.fim = alvoPid !== pid ? " (o alvo fica parado nesta rodada)" : ""; }
      usar(e, fichas, o, u, it, s, ctx);
    },
    curaPorTeste: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var alvo = String(o.alvo || pid);
      if (!bloco(fichas, alvo)) return { ok: false, motivo: "Escolha um aliado desta mesa." };
      var chave = "cena:" + h.id + ":" + alvo;
      if (b.estado.usos[chave] && !jaGravou(ctx, pid)) return { ok: false, motivo: h.nome + ": uma vez por cena em cada alvo." };
      var r = OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({ pericia: m.pericia, dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, {}), contexto: { habilidade: { id: h.id, tipo: m.tipo, alvo: alvo, pd: m.pd } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
      s.inicio = comecoDoUso(e, o, Object.assign({ nome: h.nome, para: nomeDe(fichas, alvo) }, obj(s.inicio).falta));
      return r;
    },
    reservaDeGrupo: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      var per = lista(b.base.pericias).filter(function (p) { return p.chave === m.pericia && (!m.especializacao || p.especializacao === m.especializacao); })[0];
      if (!per) return { ok: false, motivo: "Falta a perícia " + m.pericia + (m.especializacao ? " (" + m.especializacao + ")" : "") + "." };
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: { pericia: per.id, dt: m.dt, rotulo: h.nome, usar: obj(o.usar) }, contexto: { habilidade: { id: h.id, tipo: m.tipo, pd: m.pd } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    },
    redirecionarAtaque: function (e, fichas, b, h, m, o, papel, rolar, s, ctx, nome, pid) {
      return OPERACOES.redirecionar(e, fichas, Object.assign({}, o, { quem: pid }), papel, rolar, s, ctx);
    },
  };

  /* Custos que vêm junto com o teste da habilidade. */
  function concluirHabilidade(e, fichas, t, res, s, rolar, ctx) {
    var hb = obj(t.contexto.habilidade);
    var b = bloco(fichas, t.quem);
    var h = habilidadeDaFicha(b, hb.id);
    if (!h) return;
    /* Um teste que já esperava escolhas antes desta regra ainda não pagou. */
    if (hb.pd && !t.contexto.habilidadePaga) M().pagarCustos(b, { pd: Math.min(hb.pd, M().pontos(b, "pd")) });
    if (hb.tipo === "sextoSentido") {
      b.estado.usos["cena:" + h.id] = true;
      if (res.sucesso) { b.estado.reservas.push({ id: id(), faces: R().faces(hb.faces, 10), fonte: h.nome, expira: "cena", alvo: "ou uma dica do Mestre" }); ev(s, t.nome + " · " + h.nome + ": o Mestre dá uma dica do perigo, ou fica 1d" + hb.faces + " para um teste até o fim da cena."); }
      else ev(s, t.nome + " · " + h.nome + ": nenhum pressentimento.");
    }
    if (hb.tipo === "curaPorTeste") {
      b.estado.usos["cena:" + h.id + ":" + hb.alvo] = true;
      if (res.sucesso) {
        var ba = bloco(fichas, hb.alvo);
        var extra = curaExtraDe(b, 1, "pv"), mh = R().motorDe(h, b);
        if (mh.perdeAcao && hb.alvo !== t.quem && aindaAqui(e, ctx)) { ba.estado.perdeAcao = e.combate.ativo ? 2 : 0; perderDeclaracao(e, hb.alvo, s, h.nome); }
        var n = curarUmaVez(ba, hb.alvo, "pv", res.ra + extra.valor, s, ctx);
        ev(s, t.nome + " · " + h.nome + ": " + (fichas[hb.alvo] ? fichas[hb.alvo].nome : "aliado") + " recupera " + n + " PV (RA " + res.ra + extra.partes.map(function (p) { return " + " + p.valor + " (" + p.fonte + ")"; }).join("") + ").");
      } else ev(s, t.nome + " · " + h.nome + ": não curou.");
    }
    if (hb.tipo === "reservaDeGrupo" && res.sucesso) {
      var n2 = 1 + Math.max(0, Math.floor((res.total - (t.montagem.dt || 7)) / 3));
      if (ctx.local) { for (var i = 0; i < n2; i++) b.estado.reservas.push({ id: id(), faces: 6, fonte: h.nome, expira: "cena", alvo: "" }); }
      else { for (var j = 0; j < n2; j++) e.reservasGrupo.push({ id: id(), faces: 6, fonte: h.nome + " de " + t.nome }); }
      ev(s, t.nome + " · " + h.nome + ": o grupo recebe " + n2 + "d6 para gastar em testes até o fim da cena.");
    }
    log(e, s.eventos[s.eventos.length - 1].texto);
  }

  /* Quem perde a ação nesta rodada perde a que já declarou e ainda não fez. */
  function perderDeclaracao(e, pid, s, fonte) {
    var pa = participanteDoPersonagem(e, pid);
    if (!pa) return;
    var d = e.combate.declaracoes.filter(function (x) { return x.ator === pa.id && x.rodada === e.combate.rodada && x.estado === "declarada"; })[0];
    if (d) { d.estado = "perdida"; ev(s, pa.nome + " fica parado(a) nesta rodada (" + fonte + ")."); }
  }

  /* ---------------------------------------------------------------
     TESTES ESTENDIDOS (Gamma p. 50)
     --------------------------------------------------------------- */
  OPERACOES.estendido = function (e, fichas, o, p, rolar, s) {
    if (o.acao === "criar") {
      var quem = lista(o.quem).map(String).filter(function (x) { return fichas[x]; });
      if (!quem.length) return { ok: false, motivo: "Escolha quem participa." };
      if (!o.aberto && !texto(o.pericia, 60)) return { ok: false, motivo: "Escolha a perícia (ou deixe o teste aberto)." };
      var n = normalizarEstendido({ id: id(), nome: o.nome, pericia: o.aberto ? "" : o.pericia, atributo: o.atributo, dt: o.dt, meta: o.meta, limite: o.limite, aberto: o.aberto === true, banal: o.banal === true, quem: quem });
      e.estendidos.push(n); e.estendidos = e.estendidos.slice(-12);
      log(e, "Teste estendido: " + n.nome + " (DT " + n.dt + ", meta " + n.meta + ").");
      ev(s, n.nome + ": meta " + n.meta + ", até " + n.limite + " falhas."); s.resultado.estendido = n.id;
      return;
    }
    var x = e.estendidos.filter(function (y) { return y.id === o.id; })[0];
    if (!x) return { ok: false, motivo: "Teste estendido não encontrado." };
    if (o.acao === "ajustar") { if (o.pontos !== undefined) x.pontos = inteiro(o.pontos, 0, 9999); if (o.falhas !== undefined) x.falhas = inteiro(o.falhas, 0, 99); if (o.estado === "aberto") x.estado = "aberto"; x.historico.push("Ajuste do Mestre."); }
    else if (o.acao === "encerrar") x.estado = "encerrado";
    else if (o.acao === "remover") e.estendidos = e.estendidos.filter(function (y) { return y !== x; });
    else return { ok: false, motivo: "Ação desconhecida." };
    ev(s, x.nome + ": " + (o.acao === "ajustar" ? x.pontos + "/" + x.meta + ", " + x.falhas + " falha(s)" : o.acao === "remover" ? "removido" : "encerrado") + ".");
  };
  OPERACOES.testeEstendido = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var x = lista(e.estendidos).filter(function (y) { return y.id === o.id; })[0];
    if (!x || x.estado !== "aberto") return { ok: false, motivo: "Este teste estendido já terminou." };
    if (x.quem.indexOf(pid) < 0) return { ok: false, motivo: "Você não está neste teste." };
    var pedido = copiar(obj(o.pedido)), per = R().pericia(b, x.aberto ? pedido.pericia : x.pericia);
    if (!per) return { ok: false, motivo: "Escolha a perícia." };
    var chave = R().chaveComEsp(per);
    if (x.aberto && x.usadas.indexOf(chave) >= 0) return { ok: false, motivo: R().nomeDaPericia(b, per) + " já foi usada neste teste." };
    pedido.pericia = per.id; pedido.dt = x.dt; pedido.tipo = "estendido"; pedido.banal = x.banal; pedido.rotulo = x.nome;
    if (!pedido.atributo && x.atributo) pedido.atributo = x.atributo;
    var r = OPERACOES.teste(e, fichas, { quem: pid, pedido: pedido, contexto: { estendido: x.id, jaqueta: o.jaqueta ? texto(o.jaqueta, 80) : "" }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    if (r && r.ok === false) return r;
    if (x.aberto) {
      x.usadas.push(chave);
      /* Ajudar também gasta a perícia de quem ajudou. */
      var t = e.testes[e.testes.length - 1];
      lista(t && t.ajudas).forEach(function (aid) { var a = e.ajudas.filter(function (y) { return y.id === aid; })[0]; if (a && x.usadas.indexOf(a.pericia) < 0) x.usadas.push(a.pericia); });
    }
    return r;
  };
  function concluirEstendido(e, fichas, t, res, s) {
    var x = lista(e.estendidos).filter(function (y) { return y.id === t.contexto.estendido; })[0];
    if (!x || x.estado !== "aberto") return;
    var linha;
    if (res.sucesso) {
      var pts = M().pontuacao(res), b = bloco(fichas, t.quem), j = t.contexto.jaqueta ? R().itemDe(b, t.contexto.jaqueta) : null;
      /* Jaqueta de couro: uma vez por cena, mais uma rolagem num teste social. */
      if (j && j.catalogo === "jaqueta_couro" && t.montagem.social && R().itemAtivo(b, j) && !b.estado.usos["cena:" + j.id]) { b.estado.usos["cena:" + j.id] = true; var v = res.dados.map(function (d) { return d.valor; }).sort(function (a, c) { return c - a; }); pts += v[res.critico ? 2 : 1] || 0; }
      x.pontos += pts; linha = t.nome + ": +" + pts + " → " + x.pontos + "/" + x.meta + ".";
    } else { x.falhas++; linha = t.nome + ": falha " + x.falhas + "/" + x.limite + "."; }
    if (x.pontos >= x.meta) { x.estado = "vencido"; linha += " Meta alcançada!"; } else if (x.falhas >= x.limite) { x.estado = "perdido"; linha += " O teste estendido falhou."; }
    x.historico.push(linha); x.historico = x.historico.slice(-30);
    ev(s, x.nome + " · " + linha); log(e, x.nome + " · " + linha);
  }

  /* ---------------------------------------------------------------
     ITENS EM JOGO (Gamma pp. 82–87)
     --------------------------------------------------------------- */
  /* Em combate, usar um item gasta a ação: aproveita a declarada (Usar
     habilidade ou item, Recarregar, Sacar) ou declara agora. */
  function gastarAcao(e, fichas, pa, acao, s) {
    var c = e.combate;
    if (!c.ativo || !pa) return "";
    var d = c.declaracoes.filter(function (x) { return x.ator === pa.id && x.rodada === c.rodada && x.acao === acao && !x.usada && x.estado !== "perdida"; })[0];
    if (!d) {
      var fase = K().faseDaAcao(acao, c.ordemFases), m = podeDeclarar(e, fichas, pa, fase);
      if (m) return m;
      d = { id: id(), ator: pa.id, nome: pa.nome, acao: acao, fase: fase, alvo: "", arma: "", opcoes: {}, descricao: "", estado: "declarada", rodada: c.rodada };
      c.declaracoes.push(d); c.agiu[pa.id] = acoesNaRodada(e, pa.id) + 1;
    }
    d.usada = true;
    return "";
  }
  /* Ação livre de sacar ou guardar: uma por rodada, com −1 passo; a
     bandoleira tira a redução uma vez por rodada. */
  function mexerNaMao(e, fichas, pa, pid, b, s) {
    var c = e.combate;
    if (!c.ativo || !pa) return "";
    if (c.declaracoes.some(function (x) { return x.ator === pa.id && x.rodada === c.rodada && x.acao === "sacar" && x.estado !== "perdida"; })) return "";
    if (b.estado.usos["rodada:sacar"]) return "Só uma ação livre de sacar ou guardar por rodada (ou gaste a ação Sacar).";
    b.estado.usos["rodada:sacar"] = true;
    var band = lista(b.itens).filter(function (i) { return i.efeitos.indexOf("saqueLivre") >= 0 && R().itemAtivo(b, i); })[0];
    if (band) { ev(s, nomeDe(fichas, pid) + ": " + band.nome + " — sem redução de passo."); return ""; }
    var a = K().ACOES_LIVRES.sacar;
    b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: a.passosNaRodada, faces: 0, expira: "rodada", fonte: a.nome + " (ação livre)", d20: false });
    ev(s, nomeDe(fichas, pid) + ": ação livre, −1 passo em todos os testes nesta rodada.");
    return "";
  }
  OPERACOES.equipar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var i = R().itemDe(b, String(o.item || ""));
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    var acao = ["empunhar", "guardar", "vestir", "despir"].indexOf(o.acao) >= 0 ? o.acao : "";
    if (!acao) return { ok: false, motivo: "Ação desconhecida." };
    var antes = JSON.stringify(b.itens);
    var r = acao === "empunhar" || acao === "guardar" ? R().empunhar(b, i.id, acao === "empunhar") : R().vestir(b, i.id, acao === "vestir");
    if (!r.ok) return r;
    if (JSON.stringify(b.itens) === antes) return;
    var m = mexerNaMao(e, fichas, participanteDoPersonagem(e, pid), pid, b, s);
    if (m) return { ok: false, motivo: m };
    ev(s, nomeDe(fichas, pid) + ": " + { empunhar: "empunha ", guardar: "guarda ", vestir: "veste ", despir: "tira " }[acao] + i.nome + "." + (r.semBeneficio ? " Dois itens vestidos já dão benefício: este fica sem efeito." : ""));
    log(e, s.eventos[s.eventos.length - 1].texto);
  };
  OPERACOES.recarregar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var arma = R().itemDe(b, String(o.item || ""));
    if (!arma || !arma.municao) return { ok: false, motivo: "Esta arma não usa munição." };
    var falta = arma.municao.capacidade - arma.municao.atual;
    if (!falta) return { ok: false, motivo: arma.nome + " já está cheia." };
    var pacotes = lista(b.itens).filter(function (i) { return i.municaoDe === arma.municao.tipo && i.quantidade !== 0 && i.cargas && i.cargas.atual > 0; });
    if (!pacotes.length) return { ok: false, motivo: "Sem " + ((K().MUNICOES[arma.municao.tipo] || "munição").toLowerCase()) + "." };
    if (lista(arma.props).indexOf("recargaLivre") < 0) { var m = gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "recarregar", s); if (m) return { ok: false, motivo: m }; }
    pacotes.forEach(function (i) {
      var n = Math.min(falta, i.cargas.atual);
      arma.municao.atual += n; i.cargas.atual -= n; falta -= n;
      if (!i.cargas.atual) { if (i.quantidade > 1) { i.quantidade--; i.cargas.atual = i.cargas.max; } else i.quantidade = 0; }
    });
    ev(s, nomeDe(fichas, pid) + " recarrega " + arma.nome + " (" + arma.municao.atual + "/" + arma.municao.capacidade + ").");
    log(e, s.eventos[s.eventos.length - 1].texto);
  };
  OPERACOES.usarItem = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var i = R().itemDe(b, String(o.item || ""));
    if (!i) return { ok: false, motivo: "Item não encontrado." };
    if (i.quantidade === 0) return { ok: false, motivo: i.nome + " acabou." };
    var cat = i.catalogo ? K().equipamento(i.catalogo) : null, uso = i.uso || (cat && cat.uso);
    if (!uso) return { ok: false, motivo: "Este item não tem uso automático: descreva e combine com o Mestre." };
    if (R().motivoSemCarga(i)) return { ok: false, motivo: R().motivoSemCarga(i) };
    var alvoPid = o.alvo ? String(o.alvo) : pid, ba = bloco(fichas, alvoPid);
    if (!ba) return { ok: false, motivo: "Escolha um aliado desta mesa." };
    if (ba.estado.morto) return { ok: false, motivo: "Tarde demais." };
    var u = novoUso(fichas, pid, alvoPid, i, i.cargas && !i.municaoDe ? "carga" : "unidade");
    if (uso.tipo === "armaduraContra" && ba.estado.usos[u.chave]) return { ok: false, motivo: i.nome + ": só uma vez por cena em cada um." };
    var m = gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "habilidade", s);
    if (m) return { ok: false, motivo: m };
    u.acao = true;
    if (uso.tipo === "cura") rolarCura(u, b, uso.dados[0], uso.dados[1], uso.recurso === "pd" ? "pd" : "pv", rolar);
    else if (uso.tipo === "armaduraContra") { u.efeito = uso.tipo; u.contra = uso.contra.slice(); u.valor = uso.valor; u.fim = uso.valor + " pontos de armadura contra " + uso.contra.map(function (x) { return K().TIPOS_DANO[x].toLowerCase(); }).join(", ") + " até o fim da cena."; }
    else if (uso.tipo === "semAumentoLesao") { u.efeito = uso.tipo; u.fim = "a DT do próximo teste de lesão não sobe."; }
    else u.fim = i.descricao || (cat && cat.texto) || "o Mestre resolve o efeito.";
    usar(e, fichas, o, u, i, s, ctx);
  };

  /* USAR UM CONSUMÍVEL (item do inventário ou preparado)
     `u` diz tudo o que o uso faz, já rolado: quem, em quem, o item como estava,
     o que gasta ("unidade", "carga" ou nada) e o efeito. Vai na anotação do
     começo: se a gravação parar, a repetição termina por ele, sem depender do
     que ficou no inventário. */
  function novoUso(fichas, pid, alvoPid, i, gasta) {
    return { quem: pid, alvo: alvoPid, nome: nomeDe(fichas, pid), para: nomeDe(fichas, alvoPid), item: copiar(i), gasta: gasta, chave: "cena:item:" + (i.catalogo || i.nome), efeito: "", fim: "" };
  }
  function rolarCura(u, b, n, faces, recurso, rolar) {
    var vs = []; for (var k = 0; k < n; k++) vs.push(rolar(faces));
    u.efeito = "cura"; u.recurso = recurso; u.dados = vs; u.faces = faces; u.extra = curaExtraDe(b, n, recurso);
    u.vale = vs.reduce(function (x, y) { return x + y; }, 0) + u.extra.valor;
  }
  function usar(e, fichas, o, u, i, s, ctx) {
    var n = aplicarUso(bloco(fichas, u.alvo), u, s, ctx);
    gastarDoItem(i, u);
    contarUso(e, u, n, s, "");
    s.inicio = comecoDoUso(e, o, { nome: u.item.nome, para: u.para, uso: u, recuperou: n });
  }
  function aplicarUso(ba, u, s, ctx) {
    if (u.efeito === "cura") return curarUmaVez(ba, u.alvo, u.recurso, u.vale, s, ctx);
    if (jaGravou(ctx, u.alvo)) return null;
    if (u.efeito === "armaduraContra") { ba.estado.usos[u.chave] = true; ba.estado.armaduraTemp.push({ contra: u.contra.slice(), valor: u.valor, fonte: u.item.nome }); }
    if (u.efeito === "semAumentoLesao") ba.estado.semAumentoLesao = true;
    if (u.efeito === "passo") ba.efeitos.push({ id: id(), tipo: "passoAtributo", alvo: "fisico", n: 1, faces: 0, expira: "cena", fonte: u.item.nome, d20: false });
    return null;
  }
  function gastarDoItem(i, u) {
    if (!i || i.quantidade === 0) return;
    if (u.gasta === "carga" && i.cargas) {
      if (i.cargas.atual <= 0) return;
      i.cargas.atual--;
      /* A unidade acabou: a seguinte entra cheia. */
      if (!i.cargas.atual) { i.quantidade = Math.max(0, (i.quantidade || 1) - 1); if (i.quantidade) i.cargas.atual = i.cargas.max; }
    }
    else if (u.gasta) i.quantidade = Math.max(0, (i.quantidade === null ? 1 : i.quantidade) - 1);
  }
  /* A unidade (ou carga) que não valeu volta; o item que saiu da ficha também. */
  function devolverAoItem(b, u) {
    if (!u.gasta) return;
    var i = R().itemDe(b, u.item.id);
    if (!i) { i = R().normalizarItem(Object.assign(copiar(u.item), { quantidade: 0 })); if (i.cargas) i.cargas.atual = 0; b.itens.push(i); }
    if (u.gasta === "carga" && i.cargas) {
      /* Uma carga só. Sem lugar na unidade em uso, é da anterior, que tinha acabado. */
      if (i.quantidade === 0) { i.quantidade = 1; i.cargas.atual = 1; }
      else if (i.cargas.atual < i.cargas.max) i.cargas.atual++;
      else if (i.quantidade !== null && (u.item.cargas.atual === 1 || i.quantidade < u.item.quantidade)) { i.quantidade++; i.cargas.atual = 1; }
    }
    else if (i.quantidade !== null) i.quantidade++;
  }
  function contarUso(e, u, n, s, depois) {
    var linha = u.nome + " usa " + u.item.nome + (u.alvo === u.quem ? "" : " em " + u.para) + ": ";
    if (u.efeito === "cura") linha += contaDaCura(s, { quem: u.quem, nome: u.nome, rotulo: u.item.nome, dados: u.dados, faces: u.faces, extra: u.extra, recurso: u.recurso, para: u.para, n: n }) + recuperou(n, u.vale, u.recurso) + u.fim + ".";
    else linha += u.fim;
    ev(s, linha + depois); log(e, linha + depois);
  }

  OPERACOES.gastar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var recurso = o.recurso === "pv" ? "pv" : "pd";
    var n = inteiro(o.valor, 1, 99, 1);
    var pg = M().pagarCustos(b, recurso === "pv" ? { pv: n } : { pd: n });
    if (!pg.ok) return pg;
    ev(s, nomeDe(fichas, pid) + " gasta " + n + " " + recurso.toUpperCase() + (o.motivo ? " (" + texto(o.motivo, 80) + ")" : "") + ". Gasto voluntário: não dispara trauma.");
    log(e, s.eventos[0].texto);
  };

  /* ---------------------------------------------------------------
     AJUDA E RELAÇÕES
     --------------------------------------------------------------- */
  function passosDeAjuda(f) { return f >= 10 ? 2 : f >= 6 ? 1 : 0; }
  OPERACOES.ajudar = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var parada = o.relacao ? retomarInvocacao(e, fichas, o, b, pid, s, ctx) : null;
    if (parada) return parada;
    var alvo = String(o.alvo || "");
    if (!bloco(fichas, alvo) || alvo === pid) return { ok: false, motivo: "Escolha quem você ajuda." };
    var per = R().pericia(b, o.pericia);
    if (!per) return { ok: false, motivo: "Escolha a perícia coerente com a ajuda." };
    var f = R().dadoDaPericia(b, per);
    var passos = passosDeAjuda(f);
    if (!passos) return { ok: false, motivo: "Não dá para ajudar com perícia d4 (Gamma p. 53)." };
    var a = { id: id(), ajudante: pid, nomeAjudante: nomeDe(fichas, pid), alvo: alvo, pericia: per.chave, passos: passos, alvoPasso: o.alvoPasso === "atributo" ? "atributo" : "pericia", mentoria: 0, recupera: 0, bonusRelacao: 0, consumida: false };
    /* Mentoria: um teste da perícia contra DT 7; passando, a RA serve
       para trocar um dado do ajudado. */
    var hm = R().habilidadesDoTipo(b, "mentoria")[0];
    if (hm) {
      var mt = M().montar(b, { pericia: per.id, dt: R().motorDe(hm, b).dt, rotulo: hm.nome }, {});
      if (mt.ok) {
        var rl = M().rolar(mt.montagem, rolar), rs = M().resolver(mt.montagem, rl, {});
        registrarRolagem(e, pid, a.nomeAjudante, mt.montagem, rs, s);
        a.recupera = R().motorDe(hm, b).recupera || 0;
        if (rs.sucesso) a.mentoria = rs.ra;
        ev(s, a.nomeAjudante + " · " + hm.nome + ": " + descreverResultado(rs) + (rs.sucesso ? " — o ajudado pode trocar um dado por " + rs.ra + "." : "."));
      }
    }
    /* Relação com o ajudado: +dX na ajuda (invocada aqui). */
    if (o.relacao) {
      var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0];
      var inv = invocar(e, b, r, ctx);
      if (!inv.ok) return inv;
      a.bonusRelacao = K().GRAUS_RELACAO[r.grau].dado;
      ev(s, a.nomeAjudante + " invoca a relação com " + r.nome + ": +d" + a.bonusRelacao + " no teste ajudado.");
    }
    e.ajudas.push(a);
    ev(s, a.nomeAjudante + " ajuda " + nomeDe(fichas, alvo) + " com " + R().nomeDaPericia(b, per) + " (d" + f + "): +" + passos + " passo(s) no próximo teste (gasta a ação).");
    log(e, s.eventos[s.eventos.length - 1].texto);
    if (o.relacao) s.inicio = inicioDaInvocacao(e, o, { ajuda: a, rolagens: s.rolagens.slice(), linhas: linhasDe(s) });
  };

  function invocar(e, b, r, ctx) {
    if (!r) return { ok: false, motivo: "Relação não encontrada." };
    if (!r.grau) return { ok: false, motivo: "Escolha o grau da relação (Afinidade, Vínculo ou Devoção) antes de invocar — o rótulo da ficha não define grau." };
    var chave = chaveDaMissao(e, ctx.local ? b.estado.missaoLocal : 0);
    if (r.usadaEm === chave) return { ok: false, motivo: "Esta relação já foi invocada nesta missão (Gamma p. 108)." };
    r.usadaEm = chave;
    return { ok: true };
  }

  /* A INVOCAÇÃO QUE PAROU NO MEIO
     A relação é gasta na ficha, e a ajuda e o registro moram na mesa, gravada
     por último. O começo da ação guarda o pedido, onde ele valia e o que ainda
     falta entregar, já rolado: refeita, ela entrega isso, sem calcular de novo
     nem mexer no que a ficha já recebeu. Se a mesa seguiu, a ajuda não entra em
     outra cena ou combate, e a relação volta. Motivar não depende da cena: termina
     sempre, quem falta recebe. */
  var CAMPOS_DO_PEDIDO = ["tipo", "quem", "relacao", "beneficio", "alvo", "pericia", "alvoPasso"];
  function pedidoQueVolta(op) {
    var o = obj(op), p = {};
    if (o.relacao && (o.tipo === "ajudar" || o.tipo === "invocarRelacao")) {
      CAMPOS_DO_PEDIDO.forEach(function (k) { var v = texto(k === "beneficio" && o.tipo === "invocarRelacao" ? o[k] || "teste" : o[k], 80); if (v) p[k] = v; });
      return p;
    }
    /* O que gasta de uma ficha para valer em outra: itens, habilidades e rituais. */
    var usa = o.tipo === "usarItem" || (o.tipo === "usarHabilidade" && !o.usar), ritual = o.confirmar === true && !o.aguardar && (o.tipo === "conjurar" || o.tipo === "ritualEtapa");
    if (!usa && !ritual) return null;
    ["tipo", "quem", "habilidade", "item", "ritual", "etapa"].forEach(function (k) { var v = texto(o[k], 80); if (v) p[k] = v; });
    if (usa) p.alvo = texto(o.alvo || o.quem, 80);
    else { p.confirmar = true; p.alvos = lista(o.alvos).slice(0, 20).map(function (x) { return texto(x, 80); }); if (o.forcar) p.forcar = { dado: texto(obj(o.forcar).dado, 20) }; }
    return p;
  }
  function linhasDe(s) { return s.eventos.map(function (x) { return x.texto; }); }
  /* Missão, cena e combate; a ação extra e a ação de usar algo são de uma rodada. */
  function ondeVale(e, o) { return [e.missao.numero, e.cena.numero, qualCombate(e), (o.beneficio === "acaoExtra" || !o.relacao) && e.combate.ativo ? e.combate.rodada : 0]; }
  function inicioDaInvocacao(e, o, falta) { return { pedido: pedidoQueVolta(o), em: ondeVale(e, o), falta: falta || null }; }
  function marcaDaVolta(ctx) { return texto("volta:" + ctx.opId, 80); }

  /* O USO QUE PAROU NO MEIO
     Item, preparado, cura por teste ou ritual: gasta de uma ficha e vale em
     outra. Nenhuma ficha gravada: ou vale agora, no mesmo lugar e com os mesmos
     dados, ou não gastou nada e acaba aí. Alguma gravada: entra só o que falta.
     A cura vale em qualquer cena; o que dura até o fim da cena, só nela: se
     ainda não tinha chegado, o item volta, uma vez. */
  function comecoDoUso(e, o, falta) { return pedidoQueVolta(o) ? inicioDaInvocacao(e, o, falta) : { falta: falta }; }
  function mesmaCena(e, ctx) { var em = lista(obj(obj(ctx).inicio).em); return !em.length || (em[0] === e.missao.numero && em[1] === e.cena.numero); }
  /* Também o combate e a rodada. */
  function aindaAqui(e, ctx) { var i = obj(obj(ctx).inicio); return !lista(i.em).length || JSON.stringify(i.em) === JSON.stringify(ondeVale(e, obj(i.pedido))); }
  function repor(x, texto) { var de = JSON.parse(texto); Object.keys(x).forEach(function (k) { delete x[k]; }); Object.assign(x, de); }
  function retomarUso(e, fichas, o, papel, rolar, s, ctx, fn) {
    var falta = obj(ctx.inicio.falta), u = falta.uso, pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (!lista(ctx.receberam).length) {
      var r = { ok: false, motivo: "A mesa já seguiu." };
      if (aindaAqui(e, ctx)) {
        var mesa = JSON.stringify(e), blocos = {};
        Object.keys(fichas).forEach(function (k) { if (lista(ctx.ilegiveis).indexOf(k) < 0) blocos[k] = JSON.stringify(fichas[k].bloco); });
        r = fn(e, fichas, o, papel, rolar, s, ctx);
        if (!r || r.ok !== false) return r;
        repor(e, mesa); Object.keys(blocos).forEach(function (k) { repor(fichas[k].bloco, blocos[k]); });
        s.eventos = []; s.rolagens = []; s.resultado = {}; delete s.inicio;
      }
      ev(s, nomeDe(fichas, pid) + ": " + (falta.nome || "o uso") + " não chegou a valer, e nada foi gasto. " + (r.motivo || ""));
      return;
    }
    if (!u) return fn(e, fichas, o, papel, rolar, s, ctx);
    var ba = bloco(fichas, u.alvo), marca = marcaDaVolta(ctx), daCena = u.efeito !== "cura" && u.efeito !== "", n = null;
    var naoVale = jaGravou(ctx, u.alvo) ? "" : !ba ? "quem receberia saiu da mesa" : ba.estado.morto ? "quem receberia morreu" : daCena && !mesmaCena(e, ctx) ? "a cena já passou"
      : u.efeito === "armaduraContra" && ba.estado.usos[u.chave] ? "quem receberia já usou outro nesta cena" : b.operacoes.indexOf(marca) >= 0 ? "já tinha sido desfeito" : "";
    if (naoVale) {
      if (b.operacoes.indexOf(marca) < 0) { devolverAoItem(b, u); b.operacoes.push(marca); s.regravar = [pid]; }
      ev(s, u.nome + ": o uso de " + u.item.nome + " em " + u.para + " parou no meio e " + naoVale + ", então não vale mais." + (u.gasta ? " " + u.item.nome + " volta ao inventário." : ""));
      log(e, s.eventos[0].texto);
      return;
    }
    if (u.acao && aindaAqui(e, ctx)) gastarAcao(e, fichas, participanteDoPersonagem(e, pid), "habilidade", s);
    if (ba) n = aplicarUso(ba, u, s, ctx); else if (u.efeito === "cura") n = typeof falta.recuperou === "number" ? falta.recuperou : u.vale;
    if (!jaGravou(ctx, pid)) gastarDoItem(R().itemDe(b, u.item.id), u);
    contarUso(e, u, n, s, daCena && !mesmaCena(e, ctx) ? " Valeu na cena em que foi usado." : "");
    ev(s, "Terminou o uso que tinha parado: nada foi gasto de novo.");
  }

  /* null: a ficha de quem invoca ainda não gravou, e a ação segue como nova. */
  function retomarInvocacao(e, fichas, o, b, pid, s, ctx) {
    if (!ctx.parou) return null;
    var i = obj(ctx.inicio), em = lista(i.em), falta = obj(i.falta), aqui = JSON.stringify(em) === JSON.stringify(ondeVale(e, o));
    if (lista(ctx.receberam).indexOf(pid) < 0) return aqui ? null : { ok: false, motivo: "A mesa seguiu antes de esta ação valer: nada foi gasto. Se ainda fizer sentido, faça de novo." };
    var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0], nome = nomeDe(fichas, pid), com = r ? " com " + r.nome : "";
    if (o.tipo === "invocarRelacao") {
      if (aqui) lista(falta.linhas).forEach(function (x) { ev(s, x); });
      if (!s.eventos.length) ev(s, nome + ": a relação" + com + " já tinha sido invocada, e a ficha recebeu o que era dela na cena em que valia.");
    } else if (aqui && falta.ajuda && bloco(fichas, falta.ajuda.alvo) && b.operacoes.indexOf(marcaDaVolta(ctx)) < 0) {
      e.ajudas.push(copiar(falta.ajuda));
      lista(falta.rolagens).forEach(function (x) { e.rolagens.push(copiar(x)); s.rolagens.push(copiar(x)); });
      e.rolagens = e.rolagens.slice(-MAX_ROLAGENS);
      lista(falta.linhas).forEach(function (x) { ev(s, x); });
    } else {
      /* Uma vez: a marca na ficha diz que já voltou. */
      var marca = marcaDaVolta(ctx), missao = "m" + (em.length ? em[0] : e.missao.numero);
      if (b.operacoes.indexOf(marca) < 0) {
        if (r && r.usadaEm === missao) r.usadaEm = "";
        b.operacoes.push(marca);
        s.regravar = [pid];
      }
      ev(s, nome + ": a ajuda parou no meio e " + (aqui ? "quem a receberia saiu da mesa" : "a cena ou o combate dela já passou") + ", então não vale mais. A relação" + com + " pode ser invocada de novo.");
    }
    log(e, s.eventos[s.eventos.length - 1].texto);
    return { ok: true };
  }
  OPERACOES.invocarRelacao = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var r = lista(b.relacoes).filter(function (x) { return x.id === o.relacao; })[0];
    var g = r && r.grau ? K().GRAUS_RELACAO[r.grau] : null;
    var ben = String(o.beneficio || "teste");
    var parada = ben === "teste" || ben === "acaoExtra" ? retomarInvocacao(e, fichas, o, b, pid, s, ctx) : null;
    if (parada) return parada;
    if (ben === "motivar" && (!g || !g.recuperar)) return { ok: false, motivo: "Motivar exige Vínculo ou Devoção." };
    if (ben === "acaoExtra" && (!g || !g.acaoExtra)) return { ok: false, motivo: "A ação extra é da Devoção." };
    if (ben === "ajuda") return { ok: false, motivo: "O bônus de ajuda entra na ação Ajudar." };
    if (ben === "acaoExtra" && b.estado.acaoExtra) return { ok: false, motivo: SO_UMA_EXTRA };
    /* Motivar grava duas fichas. Refeita depois de parar no meio, a relação
       já gasta por ESTA operação não a recusa: falta quem não recebeu. */
    var receberam = ben === "motivar" ? lista(ctx.receberam) : [];
    var inv = receberam.indexOf(pid) >= 0 ? { ok: !!r } : invocar(e, b, r, ctx);
    if (!inv.ok) return inv;
    var nome = nomeDe(fichas, pid);
    if (ben === "teste") {
      b.estado.reservas.push({ id: id(), faces: g.dado, fonte: "Relação: " + r.nome, expira: "cena", alvo: "teste ligado a " + r.nome });
      ev(s, nome + " invoca " + r.nome + " (" + g.nome + "): +d" + g.dado + " num teste diretamente ligado a essa pessoa.");
    }
    if (ben === "motivar") {
      var faces = Number(String(g.recuperar).split("d")[1]) || 4;
      var d1 = rolar(faces), d2 = rolar(faces);
      /* A cura é de quem motiva: a vocação que conta é a dele. */
      var cura = curaExtraDe(b, 2, "pd"), vale = d1 + d2 + cura.valor;
      var alvoB = r.alvoPersonagemId ? bloco(fichas, r.alvoPersonagemId) : null;
      var n = alvoB ? curarUmaVez(alvoB, r.alvoPersonagemId, "pd", vale, s, ctx) : null;
      var linha = nome + " motiva " + r.nome + " (" + g.nome + ", gasta a ação): " + contaDaCura(s, { quem: pid, nome: nome, rotulo: "Motivar " + r.nome, dados: [d1, d2], faces: faces, extra: cura, recurso: "pd", para: r.nome, n: n });
      if (alvoB) ev(s, linha + recuperou(n, vale, "pd") + ".");
      else ev(s, linha + " = " + vale + " PD para " + r.nome + " (a relação não está ligada a uma ficha desta mesa: aplique à mão, até o máximo).");
    }
    if (ben === "acaoExtra") { b.estado.acaoExtra = 1; ev(s, nome + " invoca " + r.nome + " (Devoção): uma ação extra para ajudar essa pessoa em perigo."); }
    log(e, s.eventos[s.eventos.length - 1].texto);
    s.inicio = inicioDaInvocacao(e, o, ben === "motivar" ? obj(s.inicio).falta : { linhas: linhasDe(s) });
  };

  /* ---------------------------------------------------------------
     INVESTIGAÇÃO (Gamma pp. 73–76)
     --------------------------------------------------------------- */
  function semAcentoEsp(t) { return String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); }
  function pistaCabe(b, pista, per) {
    var ch = per.chave + (per.especializacao ? ":" + semAcentoEsp(per.especializacao) : "");
    return pista.pericias.some(function (k) {
      var kk = semAcentoEsp(K().ALIASES[k] || k);
      if (kk.indexOf("aptidao") === 0) return per.chave === "aptidao" && (kk === "aptidao" || kk === ch);
      return kk === per.chave;
    });
  }
  function revelar(e, pid, ponto, per, limite, b, como) {
    var ja = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var novas = [];
    ponto.pistas.forEach(function (q) {
      if (!pistaCabe(b, q, per)) return;
      if (q.dt > limite) return;
      if (ja.some(function (d) { return d.pista === q.id; })) return;
      if (GANCHOS.pistaBloqueada.some(function (fn) { return fn(e, pid, q); })) return;
      var d = { id: id(), pista: q.id, ponto: ponto.id, texto: q.texto, como: como, critico: false, documentoId: q.documentoId };
      ja.push(d);
      /* Volta para quem investigou: sem a ligação, que só a vista resolve. */
      novas.push({ id: d.id, pista: d.pista, ponto: d.ponto, texto: d.texto, como: d.como });
    });
    return novas;
  }
  function periciasDoPonto(ponto) {
    var l = [];
    ponto.pistas.forEach(function (q) { q.pericias.forEach(function (k) { if (l.indexOf(k) < 0) l.push(k); }); });
    return l;
  }

  OPERACOES.investigar = function (e, fichas, o, papel, rolar, s, ctx) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var ponto = e.investigacao.pontos.filter(function (x) { return x.id === o.ponto && x.revelado; })[0];
    if (!ponto) return { ok: false, motivo: "Ponto de interesse não encontrado." };
    /* v9.4 — o fluxo mais recente (Beta pp. 13–15), para todos:
       Investigar entrega a passiva da perícia escolhida; depois, Observar
       (OUTRA perícia listada, passiva) ou Examinar (teste da escolhida;
       sem novidade, −1 PD); Interagir é a alternativa narrativa, sem
       passiva. Varredura Ampla: duas perícias na passiva e ainda pode
       Examinar — nunca três perícias na mesma ação. */
    var nome = nomeDe(fichas, pid);
    var modo = ["observar", "examinar", "nada", "interagir"].indexOf(o.modo) >= 0 ? o.modo : "examinar";
    function interagir() {
      var sol = { id: id(), tipo: "interagir", quem: pid, nome: nome, ponto: ponto.id, descricao: texto(o.descricao, 600), estado: "pendente" };
      e.investigacao.solicitacoes.push(sol);
      ev(s, nome + " interage com " + ponto.nome + ": " + (sol.descricao || "(sem descrição)") + " — o Mestre resolve pela descrição contextual.");
      log(e, s.eventos[s.eventos.length - 1].texto);
    }
    if (modo === "interagir") { interagir(); return; }
    var per = R().pericia(b, o.pericia);
    if (!per) return { ok: false, motivo: "Escolha uma perícia listada do ponto." };
    var face = R().dadoDaPericia(b, per);
    var novas = revelar(e, pid, ponto, per, face, b, R().nomeDaPericia(b, per) + " d" + face + " (passiva)");
    var linha = nome + " investiga " + ponto.nome + " com " + R().nomeDaPericia(b, per) + " d" + face + ": " + novas.length + " informação(ões) passiva(s).";
    /* Varredura Ampla (adaptação de integração): duas perícias na passiva. */
    if (o.segunda && modo !== "observar") {
      if (!R().habilidadesDoTipo(b, "duasPericias").length) return { ok: false, motivo: "Duas perícias na passiva é do Observador (ou da Varredura Ampla)." };
      var p2 = R().pericia(b, o.segunda);
      if (p2) { var f2 = R().dadoDaPericia(b, p2); var n2 = revelar(e, pid, ponto, p2, f2, b, R().nomeDaPericia(b, p2) + " d" + f2 + " (segunda perícia)"); novas = novas.concat(n2); linha += " Também com " + R().nomeDaPericia(b, p2) + ": +" + n2.length + "."; }
    }
    /* Observar com outra perícia (passiva). */
    if (modo === "observar") {
      var p3 = R().pericia(b, o.segunda);
      if (!p3 || p3.id === per.id) return { ok: false, motivo: "Observar usa OUTRA perícia listada." };
      var f3 = R().dadoDaPericia(b, p3);
      var n3 = revelar(e, pid, ponto, p3, f3, b, R().nomeDaPericia(b, p3) + " d" + f3 + " (observar)");
      novas = novas.concat(n3);
      linha += " Observa com " + R().nomeDaPericia(b, p3) + " d" + f3 + ": +" + n3.length + ".";
    }
    s.resultado.novas = novas;
    ev(s, linha);
    log(e, linha);
    if (modo === "examinar") {
      return OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: per.id, dt: null, semDt: true, tipo: "simples", examinar: true, rotulo: "Examinar " + ponto.nome + " (" + R().nomeDaPericia(b, per) + ")" }), contexto: { investigacao: { ponto: ponto.id, pericia: per.id } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
  };

  function concluirExaminar(e, fichas, t, res, s) {
    var inv = t.contexto.investigacao;
    var b = bloco(fichas, t.quem);
    var ponto = e.investigacao.pontos.filter(function (x) { return x.id === inv.ponto; })[0];
    var per = R().pericia(b, inv.pericia);
    if (!ponto || !per) return;
    var limite = res.falhaCritica ? -1 : res.total;
    var novas = revelar(e, t.quem, ponto, per, limite, b, "Examinar (" + res.total + ")");
    /* Crítico examinando (Alpha p. 19): AVISO ao Mestre de que há direito a
       uma informação adicional — nada é fabricado nem revelado sozinho. */
    if (res.critico) {
      e.investigacao.solicitacoes.push({ id: id(), tipo: "critico", quem: t.quem, nome: t.nome, ponto: ponto.id, descricao: "Crítico examinando " + ponto.nome + ": o Mestre decide a informação adicional.", estado: "pendente" });
      ev(s, t.nome + ": crítico examinando " + ponto.nome + " — o Mestre decide uma informação adicional.", true);
    }
    if (novas.length) {
      ev(s, t.nome + " examina " + ponto.nome + ": " + novas.length + " informação(ões) nova(s).");
      R().habilidadesDoTipo(b, "pdAoDescobrir").forEach(function (h) { var n = M().curar(b, "pd", R().motorDe(h, b).pd); ev(s, t.nome + " · " + h.nome + ": +" + n + " PD."); });
    } else {
      if (M().pontos(b, "pd") > 0) M().gastar(b, "pd", Math.min(M().custoReal(b, 1), M().pontos(b, "pd")));
      ev(s, t.nome + " examina " + ponto.nome + " e não acha nada novo: perde 1 PD.");
    }
    s.resultado.novas = novas;
    log(e, s.eventos[s.eventos.length - 1].texto);
  }

  /* Recapitular e Compartilhar: aprovação narrativa do Mestre, DT 10 e
     trava na cena depois do sucesso. */
  OPERACOES.recapitular = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (e.investigacao.travas.recapitular) return { ok: false, motivo: "Alguém já recapitulou com sucesso nesta cena." };
    var sol = { id: id(), tipo: "recapitular", quem: pid, nome: nomeDe(fichas, pid), descricao: texto(o.descricao, 1200), estado: "pendente", pericia: "intuicao", dt: 10 };
    e.investigacao.solicitacoes.push(sol);
    ev(s, sol.nome + " recapitula o caso — aguardando o Mestre julgar a coerência.");
    log(e, s.eventos[0].texto);
  };
  OPERACOES.compartilhar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    if (e.investigacao.travas.compartilhar) return { ok: false, motivo: "Uma dedução por Compartilhar já saiu nesta cena." };
    var aliado = String(o.aliado || "");
    if (!fichas[aliado] || aliado === pid) return { ok: false, motivo: "Escolha o aliado que ouve." };
    var sol = { id: id(), tipo: "compartilhar", quem: pid, nome: nomeDe(fichas, pid), aliado: aliado, nomeAliado: nomeDe(fichas, aliado), descricao: texto(o.descricao, 1200), estado: "pendente", pericia: K().periciaDePesquisa(), dt: 10 };
    e.investigacao.solicitacoes.push(sol);
    ev(s, sol.nome + " compartilha uma pista com " + sol.nomeAliado + " — aguardando o Mestre.");
    log(e, s.eventos[0].texto);
  };
  OPERACOES.resolverSolicitacao = function (e, fichas, o, papel, rolar, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === o.id; })[0];
    if (!sol || sol.estado !== "pendente") return { ok: false, motivo: "Solicitação não encontrada." };
    sol.estado = o.aprovar ? "aprovada" : "recusada";
    if (o.pericia) sol.pericia = texto(o.pericia, 40);
    if (o.dt !== undefined && o.dt !== null && o.dt !== "") sol.dt = inteiro(o.dt, 0, 40, 10);
    if (sol.tipo === "interagir" || sol.tipo === "critico") { sol.estado = "resolvida"; sol.resposta = texto(o.resposta, 1200); }
    ev(s, (sol.tipo === "interagir" || sol.tipo === "critico" ? (sol.tipo === "critico" ? "Crítico de " : "Interação de ") + sol.nome + " resolvido(a)." : sol.nome + ": " + (o.aprovar ? "o Mestre aprova; teste de " + K().nomeDaPericia(null, sol.pericia) + " (DT " + sol.dt + ")" + (sol.tipo === "compartilhar" ? " por " + sol.nomeAliado + ", como ação livre" : "") + "." : "o Mestre não aprovou.")));
    log(e, s.eventos[0].texto);
  };
  function concluirSolicitacao(e, t, res, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === t.contexto.solicitacao; })[0];
    if (!sol) return;
    sol.estado = res.sucesso ? "sucesso" : "falha";
    if (res.sucesso) { e.investigacao.travas[sol.tipo] = true; ev(s, (sol.tipo === "recapitular" ? sol.nome : sol.nomeAliado) + " deduz uma nova pista — o Mestre a revela. " + (sol.tipo === "recapitular" ? "Recapitular" : "Compartilhar") + " fica travado nesta cena."); }
  }
  function solicitacaoDoTeste(e, cx, pid) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === cx.solicitacao; })[0];
    if (!sol || sol.estado !== "aprovada") return { ok: false, motivo: "Aguardando a aprovação do Mestre." };
    var quem = sol.tipo === "compartilhar" ? sol.aliado : sol.quem;
    if (quem !== pid) return { ok: false, motivo: "Quem testa é " + (sol.tipo === "compartilhar" ? sol.nomeAliado : sol.nome) + "." };
    return { ok: true, sol: sol };
  }
  /* O teste de uma solicitação aprovada usa a perícia e a DT dela. */
  var testeOriginal = OPERACOES.teste;
  OPERACOES.teste = function (e, fichas, o, papel, rolar, s, ctx) {
    var cx = obj(o.contexto);
    if (cx.solicitacao) {
      var ok = solicitacaoDoTeste(e, cx, String(o.quem || ""));
      if (!ok.ok) return ok;
      var b = bloco(fichas, o.quem);
      var per = R().pericia(b, ok.sol.pericia);
      o = Object.assign({}, o, { pedido: Object.assign({}, obj(o.pedido), { pericia: per ? per.id : ok.sol.pericia, dt: ok.sol.dt, rotulo: (ok.sol.tipo === "recapitular" ? "Recapitular" : "Compartilhar") + " (DT " + ok.sol.dt + ")" }) });
    }
    return testeOriginal(e, fichas, o, papel, rolar, s, ctx);
  };

  OPERACOES.ponto = function (e, f, o, p, rolar, s) {
    var n = normalizarPontoV91(o.ponto);
    var i = e.investigacao.pontos.map(function (x) { return x.id; }).indexOf(n.id);
    if (i >= 0) e.investigacao.pontos[i] = n; else e.investigacao.pontos.push(n);
    ev(s, "Ponto de interesse salvo: " + n.nome + ".", true);
    log(e, s.eventos[0].texto, true);
  };
  OPERACOES.removerPonto = function (e, f, o, p, rolar, s) {
    e.investigacao.pontos = e.investigacao.pontos.filter(function (x) { return x.id !== o.id; });
    ev(s, "Ponto removido.", true);
  };
  OPERACOES.revelarPonto = function (e, f, o, p, rolar, s) {
    var pt = e.investigacao.pontos.filter(function (x) { return x.id === o.id; })[0];
    if (!pt) return { ok: false, motivo: "Ponto não encontrado." };
    pt.revelado = o.revelado !== false;
    if (pt.revelado) log(e, "Ponto de interesse: " + pt.nome + ".");
  };
  OPERACOES.darPista = function (e, fichas, o, p, rolar, s) {
    var pid = String(o.personagem || "");
    if (!pid) return { ok: false, motivo: "Escolha o personagem." };
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    ds.push({ id: id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80) || "Mestre", critico: false });
    ev(s, "O Mestre revela uma pista para " + (fichas[pid] ? fichas[pid].nome : "o personagem") + ".");
  };

  /* ---------------------------------------------------------------
     COMBATE (Gamma pp. 65–69)
     --------------------------------------------------------------- */
  /* A ação extra é de uma rodada: a que sobrou não passa para outro combate. */
  function semAcaoExtra(fichas) { Object.keys(fichas).forEach(function (pid) { fichas[pid].bloco.estado.acaoExtra = 0; }); }
  OPERACOES.iniciarCombate = function (e, fichas, o, p, rolar, s) {
    var c = combateVazio();
    if (e.combate.ativo) semAcaoExtra(fichas);
    var ordem = lista(o.ordemFases).filter(function (x, i, t) { return K().FASES[x] && t.indexOf(x) === i; });
    if (ordem.length) c.ordemFases = ordem;
    c.id = id(); c.ativo = true; c.rodada = o.antecipar === false ? 1 : 0;
    lista(o.personagens).forEach(function (pid) { if (fichas[pid]) c.participantes.push({ id: "pc-" + pid, tipo: "pc", personagemId: pid, nome: fichas[pid].nome, oculto: false, esquivaAuto: false }); });
    lista(o.npcs).forEach(function (n) { var x = novoNpc(n); if (x) c.participantes.push(x); });
    e.combate = c;
    e.cena.tipo = "combate";
    log(e, "Combate! " + (c.rodada === 0 ? "Rodada antecipada (Antecipação Tática) antes da 1ª." : "Rodada 1.") + " Fases: " + c.ordemFases.map(function (f) { return K().FASES[f].nome; }).join(" → ") + ".");
    ev(s, "Combate iniciado.");
  };
  function novoNpc(n) {
    var o = obj(n);
    var at = obj(o.atributos), pe = obj(o.pericias);
    var pericias = Object.keys(pe).map(function (k) { return { chave: k, dado: pe[k] }; });
    var pv = inteiro(o.pv, 1, 999, 10);
    return normalizarParticipante({
      id: "npc-" + id(), tipo: "npc", nome: texto(o.nome, 120) || "NPC", oculto: o.oculto === true,
      bloco: { versaoRegras: K().REGRAS.versao, base: { atributos: { fisico: at.fisico || 6, mente: at.mente || 6, emocao: at.emocao || 6 }, pericias: pericias.length ? pericias : [{ chave: "luta", dado: 6 }, { chave: "pontaria", dado: 4 }, { chave: "acrobacia", dado: 4 }, { chave: "percepcao", dado: 4 }, { chave: "intuicao", dado: 4 }] }, recursos: { pv: { max: pv, atual: pv }, pd: { max: inteiro(o.pd, 1, 999, 10), atual: inteiro(o.pd, 1, 999, 10) } }, itens: o.armadura ? [{ nome: "Proteção", armadura: inteiro(o.armadura, 0, 20), vestido: true }] : [] },
      ataques: lista(o.ataques).length || o.objeto === true ? lista(o.ataques) : [{ nome: "Ataque", alcance: "corpo", dano: 1 }],
      notas: o.notas,
      ameaca: o.ameaca, rd: o.rd, especiais: o.especiais, chegaEm: o.chegaEm, onda: o.onda, aoDestruir: o.aoDestruir, objeto: o.objeto, dtAtaque: o.dtAtaque,
    });
  }
  OPERACOES.adicionarNpc = function (e, f, o, p, rolar, s) {
    var x = novoNpc(o.npc); if (!x) return { ok: false, motivo: "NPC inválido." };
    e.combate.participantes.push(x);
    ev(s, x.nome + " entra no combate.", x.oculto);
  };
  OPERACOES.removerParticipante = function (e, f, o) {
    e.combate.participantes = e.combate.participantes.filter(function (x) { return x.id !== o.id; });
    e.combate.declaracoes = e.combate.declaracoes.filter(function (d) { return d.ator !== o.id; });
  };
  OPERACOES.configurarFases = function (e, f, o, p, rolar, s) {
    var ordem = o.preset === "quatro" ? K().ORDEM_FASES_4.slice() : o.preset === "tres" ? K().ORDEM_FASES_PADRAO.slice() : lista(o.ordem).filter(function (x, i, t) { return K().FASES[x] && t.indexOf(x) === i; });
    if (!ordem.length) return { ok: false, motivo: "Escolha ao menos uma fase." };
    reordenarFases(e, ordem);
    log(e, "Ordem de fases: " + ordem.map(function (x) { return K().FASES[x].nome; }).join(" → ") + ".");
  };

  /* Trocar a ordem no meio da rodada (v9.1): cada declaração vai para a
     fase equivalente na ordem nova — a ação não se perde nem se repete;
     as já resolvidas ficam como estão; a posição segue a fase atual
     (ou a equivalente) e nada já aplicado volta a acontecer. */
  function equivalente(fase, ordem) {
    if (ordem.indexOf(fase) >= 0) return fase;
    if (fase === "geral") return ordem.indexOf("suporte") >= 0 ? "suporte" : ordem.indexOf("final") >= 0 ? "final" : "";
    if (fase === "suporte" || fase === "final") return ordem.indexOf("geral") >= 0 ? "geral" : "";
    return "";
  }
  function reordenarFases(e, ordem) {
    var c = e.combate;
    var antiga = c.ordemFases.slice();
    var atual = antiga[c.fase] || "";
    var feitas = antiga.slice(0, Math.min(c.fase, antiga.length));
    c.declaracoes.forEach(function (d) {
      if (d.rodada !== c.rodada || ordem.indexOf(d.fase) >= 0) return;
      d.faseAntes = d.fase;
      d.fase = K().faseDaAcao(d.acao, ordem);
    });
    c.ordemFases = ordem;
    var pos;
    if (c.fase >= antiga.length) pos = ordem.length;
    else {
      var eq = equivalente(atual, ordem);
      pos = eq ? ordem.indexOf(eq) : 0;
      /* "Geral" já aplicada vira "Suporte" feita; "Final" ainda vem. */
      while (pos < ordem.length && feitas.some(function (f) { return equivalente(f, ordem) === ordem[pos] && !(f === "geral" && ordem[pos] === "final"); })) pos++;
    }
    /* Uma declaração ainda não rolada que caiu numa fase já passada vem para a atual. */
    c.declaracoes.forEach(function (d) { if (d.rodada === c.rodada && d.estado === "declarada" && pos < ordem.length && ordem.indexOf(d.fase) < pos) d.fase = ordem[pos]; });
    if (ordem[pos] !== atual) c.etapa = "declarar";
    c.fase = pos;
  }
  function faseAtual(e) { return e.combate.ordemFases[e.combate.fase] || ""; }
  function acoesNaRodada(e, ator) { return Number(e.combate.agiu[ator] || 0); }
  /* Fazer uma ação geral numa fase seguinte saiu da Prontidão no Gamma;
     só quem tem a habilidade com esse efeito continua podendo. */
  function podeAtrasar(b) { return R().habilidadesDoTipo(b, "prontidao").some(function (h) { return R().motorDe(h, b).atrasar === true; }); }
  /* Os ataques que a ficha não pode fazer agora (arma guardada, sem
     munição, mão ocupada): a recusa vem na declaração, antes dos dados. */
  function motivoDoAtaque(e, fichas, pa, b, o) {
    var dist = o.acao === "agredirDistancia", corpo = o.acao === "agredirCorpo", manobra = !!K().ACOES_COMBATE[o.acao].manobra;
    if (o.acao === "mover" && R().condicao(b, "agarrado")) return "Agarrado(a), não dá para se movimentar.";
    if (!dist && !corpo && !manobra) return "";
    var alvo = participante(e, texto(o.alvo, 80)), z = e.combate.zonas;
    if (alvo && !dist && (z[pa.id] || 1) !== (z[alvo.id] || 1)) return alvo.nome + " está em outra zona: movimente-se antes.";
    if (pa.tipo !== "pc") return "";
    var arma = o.arma ? R().itemDe(b, String(o.arma)) : null;
    if (o.acao === "agarrar" && !presoPor(e, pa.id, o.alvo)) {
      if (R().maosLivres(b).livres < 1 && !lista(b.itens).some(function (i) { return i.empunhado && lista(i.props).indexOf("pequena") >= 0 && lista(i.props).indexOf("funcional") >= 0; })) return "Agarrar pede uma mão livre.";
    }
    if (!arma) return "";
    if (manobra) return arma.maos && !arma.empunhado ? "Empunhe " + arma.nome + " antes." : "";
    var mt = M().montar(b, { pericia: dist ? "pontaria" : "luta", tipo: "ataque", dt: 7, arma: arma.id, alcance: dist ? "distancia" : "corpo", arremesso: dist && !!arma.maos && arma.alcance === "corpo", rajada: obj(o.opcoes).rajada > 0 }, {});
    return mt.ok ? "" : mt.motivo;
  }
  function presoPor(e, por, vitima) { return lista(e.combate.presos).filter(function (x) { return x.por === por && (!vitima || x.vitima === vitima); })[0] || null; }
  function soltarPreso(e, fichas, vitimaId) {
    e.combate.presos = lista(e.combate.presos).filter(function (x) { return x.vitima !== vitimaId; });
    var b = blocoDoAtor(e, fichas, participante(e, vitimaId));
    if (b) R().tirarCondicao(b, "agarrado");
  }
  OPERACOES.soltar = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa || (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId))) return { ok: false, motivo: "Sem permissão." };
    var x = presoPor(e, pa.id, o.alvo);
    if (!x) return { ok: false, motivo: "Ninguém está agarrado(a) por " + pa.nome + "." };
    var v = participante(e, x.vitima);
    soltarPreso(e, fichas, x.vitima);
    ev(s, pa.nome + " solta " + (v ? v.nome : "?") + "."); log(e, s.eventos[0].texto);
  };

  function podeDeclarar(e, fichas, pa, fase) {
    var c = e.combate;
    var b = blocoDoAtor(e, fichas, pa);
    if (!b) return "Sem ficha.";
    if (foraDeCombate(b)) return pa.nome + " não pode agir (fora de combate).";
    if (pa.objeto && !lista(pa.ataques).length) return pa.nome + " é um objeto.";
    if (b.estado.perdeAcao === 1) return pa.nome + " perde a ação nesta rodada.";
    if (c.rodada === 0 && c.antecipados.indexOf(pa.id) < 0) return "Na rodada antecipada só age quem usou Antecipação Tática.";
    var parado = R().semAcao(b);
    if (parado) return pa.nome + " está " + parado.toLowerCase() + " e não age.";
    var extra = b.estado.acaoExtra ? 1 : 0;
    if (acoesNaRodada(e, pa.id) >= 1 + extra) return pa.nome + " já agiu nesta rodada.";
    var idx = c.ordemFases.indexOf(fase);
    var prontidao = podeAtrasar(b);
    if (idx < c.fase && !prontidao) return "Essa fase já passou.";
    if (idx === c.fase && c.etapa === "rolada" && !prontidao) return "As ações desta fase já foram roladas.";
    return "";
  }

  OPERACOES.declarar = function (e, fichas, o, papel, rolar, s, ctx) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa) return { ok: false, motivo: "Participante não encontrado." };
    if (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId)) return { ok: false, motivo: "Você não conduz este participante." };
    var acao = K().ACOES_COMBATE[o.acao];
    if (!acao) return { ok: false, motivo: "Ação desconhecida." };
    var fase = K().faseDaAcao(o.acao, c.ordemFases);
    /* Prontidão: uma ação geral feita numa fase posterior. */
    if (o.naFase && K().FASES[o.naFase] && o.naFase !== fase) {
      var bP = blocoDoAtor(e, fichas, pa);
      if (!podeAtrasar(bP)) return { ok: false, motivo: "Para agir depois, use Preparar: diga a ação e o que a dispara." };
      fase = o.naFase;
    }
    if (c.ordemFases.indexOf(fase) < 0) return { ok: false, motivo: K().FASES[fase].nome + " não está na ordem desta cena." };
    var motivo = podeDeclarar(e, fichas, pa, fase);
    if (motivo) return { ok: false, motivo: motivo };
    motivo = motivoDoAtaque(e, fichas, pa, blocoDoAtor(e, fichas, pa), o);
    if (motivo) return { ok: false, motivo: motivo };
    var proposta = { ator: pa.id, acao: o.acao, fase: fase, alvo: texto(o.alvo, 80), opcoes: obj(o.opcoes) };
    for (var gi = 0; gi < GANCHOS.validarDeclaracao.length; gi++) { var mg = GANCHOS.validarDeclaracao[gi](e, fichas, pa, proposta); if (mg) return { ok: false, motivo: mg }; }
    var d = { id: id(), ator: pa.id, nome: pa.nome, acao: o.acao, fase: fase, alvo: texto(o.alvo, 80), arma: texto(o.arma, 80), opcoes: copiar(obj(o.opcoes)), descricao: texto(o.descricao, 400), estado: "declarada", rodada: c.rodada };
    c.declaracoes.push(d);
    c.agiu[pa.id] = acoesNaRodada(e, pa.id) + 1;
    ev(s, pa.nome + " declara " + acao.nome + (d.alvo && participante(e, d.alvo) ? " contra " + participante(e, d.alvo).nome : "") + " (" + K().FASES[fase].nome + ").", pa.oculto);
    /* Declarada depois das rolagens (Prontidão): rola já. */
    if (c.etapa === "rolada" && c.ordemFases.indexOf(fase) === c.fase) rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx);
    s.resultado.declaracao = d.id;
  };
  OPERACOES.cancelarDeclaracao = function (e, fichas, o, papel) {
    var d = e.combate.declaracoes.filter(function (x) { return x.id === o.id; })[0];
    if (!d) return { ok: false, motivo: "Declaração não encontrada." };
    var pa = participante(e, d.ator);
    if (!papel.mestre && !(pa && pa.tipo === "pc" && podeAgir(papel, pa.personagemId))) return { ok: false, motivo: "Sem permissão." };
    if (d.estado !== "declarada") return { ok: false, motivo: "Já rolada." };
    e.combate.declaracoes = e.combate.declaracoes.filter(function (x) { return x.id !== o.id; });
    e.combate.agiu[d.ator] = Math.max(0, acoesNaRodada(e, d.ator) - 1);
  };
  OPERACOES.acaoLivre = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    var pid = pa ? pa.personagemId : String(o.quem || "");
    var b = pa ? blocoDoAtor(e, fichas, pa) : bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (pa && pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
    var a = K().ACOES_LIVRES[o.acao];
    if (a && e.combate.ativo && b.estado.usos["rodada:livre:" + o.acao]) return { ok: false, motivo: "Uma de cada ação livre por rodada." };
    if (a && a.levanta && !b.estado.caido) return { ok: false, motivo: "Já está de pé." };
    if (!a) return { ok: false, motivo: "Ação livre desconhecida." };
    if (a.passosNaRodada) b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: a.passosNaRodada, faces: 0, expira: "rodada", fonte: a.nome + " (ação livre)", d20: false });
    if (e.combate.ativo) b.estado.usos["rodada:livre:" + o.acao] = true;
    if (a.levanta) b.estado.caido = false;
    if (a.cai) b.estado.caido = true;
    ev(s, (pa ? pa.nome : nomeDe(fichas, pid)) + ": " + a.nome + (a.passosNaRodada ? " (−1 passo em todos os testes nesta rodada)" : "") + ".");
    log(e, s.eventos[0].texto);
  };
  /* Guardiã: tornar-se o alvo de um ataque contra aliado em curto. */
  OPERACOES.redirecionar = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    var h = R().habilidadesDoTipo(b, "redirecionarAtaque")[0];
    if (!h) return { ok: false, motivo: "Sem Guardiã." };
    var d = e.combate.declaracoes.filter(function (x) { return x.id === o.declaracao; })[0];
    if (!d || ["agredirCorpo", "agredirDistancia"].indexOf(d.acao) < 0) return { ok: false, motivo: "Escolha um ataque declarado." };
    var chave = "rodada:" + h.id;
    if (b.estado.usos[chave] === e.combate.rodada) return { ok: false, motivo: "Uma vez por rodada." };
    var pg = M().pagarCustos(b, { pd: R().motorDe(h, b).pd }); if (!pg.ok) return pg;
    b.estado.usos[chave] = e.combate.rodada;
    var eu = participanteDoPersonagem(e, pid);
    d.alvoOriginal = d.alvo; d.alvo = eu ? eu.id : d.alvo;
    ev(s, nomeDe(fichas, pid) + " · " + h.nome + " (2 PD): torna-se o alvo do ataque de " + d.nome + ".");
    log(e, s.eventos[0].texto);
  };

  /* Monta e rola UMA declaração (o teste do ator e, se houver, o do alvo
     que se opõe). NPC: o Mestre; PC: o teste fica com as escolhas
     pós-rolagem abertas até aplicar a fase. */
  function periciaDaAcao(acao, d) {
    if (acao === "agredirDistancia") return d.opcoes && d.opcoes.pericia ? d.opcoes.pericia : "pontaria";
    if (acao === "agredirCorpo" || K().ACOES_COMBATE[acao].manobra) return "luta";
    if (acao === "atrapalhar") return d.opcoes && d.opcoes.pericia ? d.opcoes.pericia : "enganacao";
    if (acao === "fintar") return "enganacao";
    if (acao === "defender") return d.opcoes && d.opcoes.comLuta ? "luta" : "acrobacia";
    if (acao === "escapar") return d.opcoes && d.opcoes.pericia === "luta" ? "luta" : "acrobacia";
    return "";
  }
  function rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx) {
    var pa = participante(e, d.ator);
    var b = blocoDoAtor(e, fichas, pa);
    var acao = K().ACOES_COMBATE[d.acao];
    d.estado = "rolada";
    var per = periciaDaAcao(d.acao, d);
    if (!per) { d.resultado = null; return; }
    var alvo = participante(e, d.alvo);
    var bAlvo = blocoDoAtor(e, fichas, alvo);
    var arma = null;
    if (pa.tipo === "pc") arma = lista(b.itens).filter(function (i) { return i.id === d.arma; })[0] || null;
    else arma = lista(pa.ataques).filter(function (i) { return i.id === d.arma; })[0] || lista(pa.ataques).filter(function (i) { return i.alcance === (d.acao === "agredirDistancia" ? "distancia" : "corpo"); })[0] || null;
    /* Pote de vespa (Arsenal de Herborista): ataque à distância com
       Sobrevivência, dano RA+1, uso único. */
    if (pa.tipo === "pc" && arma && arma.consumivel === "vespa") {
      if (arma.quantidade !== null && arma.quantidade <= 0) { d.estado = "declarada"; d.motivo = arma.nome + ": acabou."; return; }
      if (arma.quantidade !== null) arma.quantidade--;
      d.vespa = true; per = "sobrevivencia"; arma = null; d.opcoes.letal = true;
    }
    var pedido = { pericia: per, rotulo: acao.nome + (alvo ? " → " + alvo.nome : ""), usar: obj(d.opcoes.usar), passos: [], bonus: [] };
    if (d.acao === "defender") {
      pedido.bonus.push({ faces: 6, fonte: "Defender-se (+d6)" });
      /* Leitura de Combate: gastar a ação para se defender dá 1 marcador. */
      if (R().habilidadesDoTipo(b, "marcadorAoDefender").length) R().habilidadesDoTipo(b, "analise").forEach(function (h) { var mx = R().motorDe(h, b).maximo; if (h.estado.marcadores < mx) { h.estado.marcadores++; ev(s, pa.nome + " · Leitura de Combate: +1 marcador de Avaliação."); } });
    }
    if (d.acao === "agredirCorpo" || d.acao === "agredirDistancia" || acao.manobra) {
      pedido.tipo = acao.manobra ? "oposto" : "ataque"; pedido.manobra = !!acao.manobra; pedido.alcance = d.acao === "agredirDistancia" ? "distancia" : "corpo";
      if (arma && pa.tipo === "pc") pedido.arma = arma.id;
      var dist = d.acao === "agredirDistancia";
      pedido.longo = d.opcoes.alcance === "longo";
      if (dist && arma && arma.maos && arma.alcance === "corpo") pedido.arremesso = true;
      if (dist && arma && Number(d.opcoes.rajada) > 0) pedido.rajada = true;
      if (dist && alvo && (e.combate.zonas[pa.id] || 1) !== (e.combate.zonas[alvo.id] || 1)) { pedido.longo = true; d.opcoes.alcance = "longo"; }
      var c = e.combate;
      var finta = lista(c.fintas).filter(function (x) { return x.a === pa.id && x.b === d.alvo && c.rodada <= x.ate; })[0];
      if (finta) c.fintas = c.fintas.filter(function (x) { return x !== finta; });
      var mod = M().modificadoresDeAtaque({ alcance: d.opcoes.alcance, cobertura: d.opcoes.cobertura, alvoCaido: bAlvo && bAlvo.estado.caido, distancia: dist, vantagemTatica: d.opcoes.vantagemTatica, alvoInvisivel: bAlvo && !!R().condicao(bAlvo, "invisivel"), ocultacao: d.opcoes.ocultacao, atirandoEmCorpo: dist && alvo && (c.corpoAnterior[alvo.id] || []).length > 0, aceitarDesvio: d.opcoes.aceitarDesvio, fintado: !!finta });
      if (!mod.ok) { d.resultado = null; d.motivo = mod.motivo; return; }
      pedido.dt = acao.manobra ? null : mod.dt;
      if (alvo && alvo.dtAtaque !== undefined && !acao.manobra) { pedido.dt = alvo.dtAtaque === 0 && d.opcoes.alcance !== "longo" ? 0 : mod.dt - 7 + (alvo.dtAtaque || 7); if (d.opcoes.alvoEmMovimento) pedido.dt += 3; }
      if (mod.passos) pedido.passos.push({ alvo: "pericia", n: mod.passos, fonte: mod.partes.join(", ") });
      d.desvio = mod.rolarDesvio;
      /* Indefeso, paralisado ou inconsciente: +d10 para quem ataca. */
      if (bAlvo) { var ind = bAlvo.estado.inconsciente ? "Inconsciente" : ""; lista(bAlvo.estado.condicoes).forEach(function (x) { var ct = K().CONDICOES[x.id]; if (ct.contra && ct.contra.faces && !ind) ind = ct.nome; }); if (ind) pedido.bonus.push({ faces: 10, fonte: "Alvo " + ind.toLowerCase() }); }
      /* Mirar (na rodada anterior): +d6 à distância contra o alvo. */
      if (dist && lista(c.miras).some(function (x) { return x.a === pa.id && x.b === d.alvo && x.ate === c.rodada; })) pedido.bonus.push({ faces: 6, fonte: "Mirar (+d6)" });
      /* Não letal (Beta p. 23): desarmado já é; trocar o tipo custa −2 passos. */
      var desarmado = !arma;
      d.naoLetal = d.opcoes.naoLetal === true || (desarmado && d.opcoes.letal !== true);
      if ((d.opcoes.naoLetal === true && !desarmado) || (desarmado && d.opcoes.letal === true)) pedido.passos.push({ alvo: "pericia", n: -2, fonte: "Trocar dano letal/não letal (−2 passos)" });
      /* Lança de javali / lança de Sorcha: +1 passo. */
      if (arma && arma.efeitos.indexOf("passoPrimeiroAtaqueCena") >= 0 && !b.estado.usos["cena:primeiroAtaque:" + arma.id]) { pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (primeiro ataque da cena)" }); b.estado.usos["cena:primeiroAtaque:" + arma.id] = true; }
      if (arma && arma.efeitos.indexOf("passoContraQuemNaoAtacou") >= 0 && lista(e.combate.atacaramNaCena[d.alvo]).indexOf(pa.id) < 0) pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (alvo ainda não a atacou)" });
      /* Alongada: +1 passo no primeiro ataque contra quem não a atacou
         corpo a corpo nesta cena. */
      if (arma && !dist && lista(arma.props).indexOf("alongada") >= 0 && lista(c.atacaramNaCena[d.alvo]).indexOf(pa.id) < 0 && lista(c.atacaramNaCena[pa.id]).indexOf("corpo:" + d.alvo) < 0) pedido.passos.push({ alvo: "pericia", n: 1, fonte: arma.nome + " (alongada)" });
      if (pa.tipo === "npc" && arma) d.danoArma = arma.dano;
      if (d.opcoes.pericia && dist && d.opcoes.pericia !== "pontaria") pedido.pericia = d.opcoes.pericia; /* pote de vespa: Sobrevivência */
    } else if (d.acao === "atrapalhar" || d.acao === "fintar") {
      pedido.tipo = "oposto"; pedido.dt = null;
    } else { pedido.tipo = "oposto"; pedido.dt = null; }
    if (d.acao === "escapar") { pedido.tipo = "oposto"; pedido.dt = null; pedido.manobra = !!d.ator && lista(e.combate.presos).some(function (x) { return x.vitima === d.ator; }); }
    GANCHOS.passosDeclaracao.forEach(function (fn) { lista(fn(e, fichas, pa, d)).forEach(function (x) { pedido.passos.push({ alvo: "pericia", n: x.n, fonte: x.fonte }); }); });
    /* Passos de rodada sobre o ator (atrapalhado, empurrado…). */
    if (pa.tipo === "pc") {
      var r0 = OPERACOES.teste(e, fichas, { quem: pa.personagemId, pedido: pedido, contexto: { combate: d.id }, confirmar: false }, { mestre: true, pode: [pa.personagemId] }, rolar, s, ctx);
      if (r0 && r0.ok === false) { d.estado = "declarada"; d.motivo = r0.motivo; return r0; }
      d.teste = s.resultado.teste;
      var t = e.testes.filter(function (x) { return x.id === d.teste; })[0];
      d.resultado = t ? t.resultado : null;
    } else {
      var mt = M().montar(b, pedido, {});
      if (!mt.ok) { d.motivo = mt.motivo; return; }
      var rl = M().rolar(mt.montagem, rolar);
      d.resultado = M().resolver(mt.montagem, rl, {});
      d.montagem = mt.montagem; d.rolagem = rl; d.trocas = [];
      registrarRolagem(e, pa.id, pa.nome, mt.montagem, d.resultado, s);
      ev(s, pa.nome + " · " + mt.montagem.rotulo + ": " + descreverResultado(d.resultado), pa.oculto);
    }
  }

  /* Prontidão sobre o dado de um NPC (Gamma p. 93): entre a rolagem e a
     aplicação da fase, em alcance curto, uma vez por rodada, e nunca um
     dado que deu 1. Só o servidor rola. */
  OPERACOES.prontidaoNpc = function (e, fichas, o, papel, rolar, s) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid), c = e.combate;
    if (!b || !podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz quem tem a Prontidão." };
    var d = c.declaracoes.filter(function (x) { return x.id === o.declaracao; })[0], alvo = d ? participante(e, d.ator) : null;
    if (!c.ativo || !d || !alvo || alvo.tipo !== "npc" || (alvo.oculto && !papel.mestre) || d.rodada !== c.rodada || c.etapa !== "rolada" || d.estado !== "rolada" && d.estado !== "declarada" || !d.rolagem || !d.resultado) return { ok: false, motivo: "Esta rolagem não pode mais mudar." };
    var h = R().habilidadesDoTipo(b, "prontidao")[0];
    if (!h) return { ok: false, motivo: "Sem Prontidão." };
    if (b.estado.usos["rodada:prontidao:" + h.id] === c.rodada) return { ok: false, motivo: "Prontidão já foi usada nesta rodada." };
    if (o.alcanceCurto !== true) return { ok: false, motivo: "Confirme que o ser está em alcance curto." };
    var i = inteiro(o.indice, 0, d.montagem.dados.length - 1, 0), atual = d.resultado.dados[i].valor;
    if (atual === 1) return { ok: false, motivo: "Prontidão não rola de novo um dado que deu 1." };
    var pg = M().pagarCustos(b, { pd: R().motorDe(h, b).pd }); if (!pg.ok) return pg;
    b.estado.usos["rodada:prontidao:" + h.id] = c.rodada;
    var novo = rolar(d.montagem.dados[i].faces);
    d.trocas = lista(d.trocas).concat([{ indice: i, valor: novo, fonte: "Prontidão" }]);
    d.resultado = M().resolver(d.montagem, d.rolagem, { trocas: d.trocas });
    ev(s, nomeDe(fichas, pid) + ": Prontidão — o dado " + (i + 1) + " de " + alvo.nome + " sai de " + atual + " para " + novo + " (" + descreverResultado(d.resultado) + ").");
    log(e, s.eventos[s.eventos.length - 1].texto);
  };

  /* Aplicar a fase: 1ª chamada rola todas as declarações elegíveis; a
     2ª resolve tudo de uma vez (simultâneo) e passa à próxima fase. */
  OPERACOES.aplicarFase = function (e, fichas, o, papel, rolar, s, ctx) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var fase = faseAtual(e);
    if (!fase) return { ok: false, motivo: "Todas as fases desta rodada já passaram: avance a rodada." };
    var daFase = c.declaracoes.filter(function (d) { return d.fase === fase && d.rodada === c.rodada; });
    if (c.etapa === "declarar") {
      /* Elegibilidade no início da fase: quem caiu antes não age. */
      daFase.forEach(function (d) {
        var pa = participante(e, d.ator);
        var b = blocoDoAtor(e, fichas, pa);
        if (!pa || foraDeCombate(b)) { d.estado = "perdida"; ev(s, (pa ? pa.nome : "?") + " caiu antes da " + K().FASES[fase].nome + ": não age."); return; }
        if (d.estado === "declarada") rolarDeclaracao(e, fichas, d, papel, rolar, s, ctx);
      });
      c.etapa = "rolada";
      ev(s, K().FASES[fase].nome + ": dados rolados. Escolhas pós-rolagem e Prontidão antes de aplicar.");
      log(e, "Rodada " + c.rodada + " · " + K().FASES[fase].nome + ": rolagens.");
      return;
    }
    /* Testes de PC ainda aguardando: valem como estão. */
    daFase.forEach(function (d) {
      if (!d.teste) return;
      var t = e.testes.filter(function (x) { return x.id === d.teste; })[0];
      if (t && t.estado === "aguardando") { finalizar(e, fichas, t, { mestre: true, pode: [t.quem] }, rolar, s, ctx); d.resultado = t.resultado; }
    });
    var danos = resolverFase(e, fichas, daFase, fase, rolar, s);
    /* Simultâneo: o dano de todos entra depois de todos resolvidos. */
    danos.forEach(function (x) {
      var pa = participante(e, x.alvo);
      var b = blocoDoAtor(e, fichas, pa);
      if (!b) return;
      var escolha = obj(o.armadura)[pa.id];
      var arm = (R().armaduraAtual(b) > 0 || R().armadurasContra(b, x.tipoDano, x.deFogo).length > 0) && (escolha === true || (escolha !== false && pa.armaduraAuto));
      var valorFinal = x.valor;
      if (pa.tipo === "npc" && pa.rd) { var ign = Math.min(pa.rd, x.ignoraRd || 0); var corte = pa.rd - ign; valorFinal = Math.max(0, x.valor - corte); if (corte || ign) ev(s, pa.nome + ": RD " + pa.rd + (ign ? " (" + ign + " ignorados)" : "") + " → " + valorFinal + " de dano.", pa.oculto); }
      var evd = M().aplicarDano(b, { valor: valorFinal, tipo: "fisico", tipoDano: x.tipoDano, deFogo: x.deFogo, naoLetal: x.naoLetal, externo: true, armadura: arm });
      evd.forEach(function (y) { ev(s, pa.nome + ": " + y.texto, pa.oculto); });
      log(e, pa.nome + ": " + evd.map(function (y) { return y.texto; }).join(" "), pa.oculto);
      if (x.vespa && M().pontos(b, "pv") > 0) {
        /* "Perde a próxima ação": a declarada mais adiante nesta rodada,
           ou a da rodada seguinte. */
        var adiante = c.declaracoes.filter(function (dd) { return dd.ator === pa.id && dd.rodada === c.rodada && dd.estado === "declarada" && c.ordemFases.indexOf(dd.fase) > c.fase; })[0];
        if (adiante) adiante.estado = "perdida"; else b.estado.perdeAcao = 2;
        ev(s, pa.nome + " perde a próxima ação espantando as vespas.", pa.oculto);
      }
      if (pa.tipo === "npc" && b.recursos.pv.atual <= 0) { b.estado.pendentes = []; b.estado.inconsciente = true; ev(s, pa.nome + (pa.objeto ? " foi destruído." : " está fora de combate."), pa.oculto); }
      GANCHOS.aoDano.forEach(function (fn) { fn(e, fichas, pa, b, x, s); });
    });
    /* Erguer-se e trocar de zona não têm teste. */
    daFase.forEach(function (d) {
      var pa = participante(e, d.ator), b = blocoDoAtor(e, fichas, pa);
      if (!b || d.estado !== "rolada") return;
      if (d.acao === "erguer" && b.estado.caido) { b.estado.caido = false; ev(s, pa.nome + " se levanta.", pa.oculto); }
    });
    daFase.forEach(function (d) { if (d.estado === "rolada") d.estado = "aplicada"; });
    c.fase++;
    c.etapa = "declarar";
    ev(s, K().FASES[fase].nome + " aplicada." + (c.fase >= c.ordemFases.length ? " Fim das fases desta rodada." : ""));
  };

  function resolverFase(e, fichas, daFase, fase, rolar, s) {
    var c = e.combate;
    var danos = [];
    var ataques = daFase.filter(function (d) { return d.resultado && (d.acao === "agredirCorpo" || d.acao === "agredirDistancia" || K().ACOES_COMBATE[d.acao].manobra) && d.estado !== "perdida"; });
    var defesas = c.declaracoes.filter(function (d) { return d.acao === "defender" && d.rodada === c.rodada && d.resultado; });
    var tratados = {};
    ataques.forEach(function (d) {
      if (tratados[d.id]) return;
      var at = participante(e, d.ator), alvo = participante(e, d.alvo);
      if (!at || !alvo) return;
      var bAt = blocoDoAtor(e, fichas, at), bAl = blocoDoAtor(e, fichas, alvo);
      var dt = K().ACOES_COMBATE[d.acao].manobra ? 0 : d.montagem ? d.montagem.dt : (testeDe(e, d) ? testeDe(e, d).montagem.dt : 7);
      var arma = armaDe(e, at, bAt, d);
      if (d.fase === "corpo") { (c.corpoNaRodada[at.id] = c.corpoNaRodada[at.id] || []).push(alvo.id); (c.corpoNaRodada[alvo.id] = c.corpoNaRodada[alvo.id] || []).push(at.id); }
      (c.atacaramNaCena[alvo.id] = c.atacaramNaCena[alvo.id] || []).push(at.id);
      if (d.fase === "corpo") c.atacaramNaCena[alvo.id].push("corpo:" + at.id);
      /* Desvio ao atirar em corpo a corpo (ímpar: o ataque vai para quem
         o alvo enfrentou na rodada anterior). */
      if (d.desvio) {
        var dd = rolar(6);
        if (dd % 2 === 1) { var outros = lista(c.corpoAnterior[alvo.id]); if (outros.length) { var novo = participante(e, outros[(rolar(outros.length) - 1) % outros.length]); if (novo) { ev(s, d.nome + ": d6 = " + dd + " (ímpar) — o disparo vai para " + novo.nome + "."); alvo = novo; bAl = blocoDoAtor(e, fichas, novo); } } }
      }
      /* Disparo contra quem está na manobra agarrar: um dado 1 ou 2 acerta o
         outro envolvido (Gamma p. 67). */
      if (d.fase === "distancia" && d.resultado.dados.some(function (x) { return x.valor <= 2; })) {
        var no = lista(c.presos).filter(function (x) { return x.vitima === alvo.id || x.por === alvo.id; })[0], outro = no ? participante(e, no.vitima === alvo.id ? no.por : no.vitima) : null;
        if (outro) { ev(s, d.nome + ": um dado 1 ou 2 — o disparo vai para " + outro.nome + "."); alvo = outro; bAl = blocoDoAtor(e, fichas, outro); }
      }
      if (at.tipo === "pc" && arma && arma.maos && arma.alcance === "corpo" && d.fase === "distancia") delete arma.empunhado;
      /* Ataque mútuo corpo a corpo: teste oposto. */
      var mutuo = d.fase === "corpo" ? ataques.filter(function (x) { return x.ator === alvo.id && x.alvo === at.id && x.fase === "corpo" && !tratados[x.id] && !K().ACOES_COMBATE[x.acao].manobra; })[0] : null;
      if (K().ACOES_COMBATE[d.acao].manobra) mutuo = null;
      if (mutuo) {
        tratados[mutuo.id] = true;
        var dtB = mutuo.montagem ? mutuo.montagem.dt : (testeDe(e, mutuo) ? testeDe(e, mutuo).montagem.dt : 7);
        var r = M().ataqueMutuo(d.resultado, mutuo.resultado, dt, dtB);
        ev(s, "Ataque mútuo: " + at.nome + " " + d.resultado.total + " × " + alvo.nome + " " + mutuo.resultado.total + (r.vencedor === "empate" ? " — empate" : " — vence " + (r.vencedor === "a" ? at.nome : alvo.nome)) + ".");
        if (r.acertaA) danos = danos.concat(golpe(e, fichas, d, at, bAt, alvo, bAl, arma, d.resultado, s, mutuo.resultado, rolar));
        if (r.acertaB) danos = danos.concat(golpe(e, fichas, mutuo, alvo, bAl, at, bAt, armaDe(e, alvo, bAl, mutuo), mutuo.resultado, s, d.resultado, rolar));
        if (!r.acertaA && !r.acertaB) ev(s, "Ninguém atinge a DT: os dois erram.");
        tratados[d.id] = true;
        return;
      }
      tratados[d.id] = true;
      /* Defender-se contra este ataque. */
      var def = defesas.filter(function (x) { return x.ator === alvo.id && (!x.alvo || x.alvo === at.id) && !(obj(x.opcoes).comLuta && d.fase !== "corpo"); })[0];
      if (def) {
        var v = M().opor(def.resultado, d.resultado, rolar);
        ev(s, alvo.nome + " se defende (" + def.resultado.total + " × " + d.resultado.total + ")" + (v === "a" ? ": evita o ataque." : ": não evita."));
        if (v === "a") return;
      }
      /* Esquiva (Rowan): uma vez por rodada, ação livre automática. */
      var hesq = bAl ? R().habilidadesDoTipo(bAl, "esquiva")[0] : null;
      if (hesq && alvo.esquivaAuto && bAl.estado.usos["rodada:" + hesq.id] !== c.rodada) {
        bAl.estado.usos["rodada:" + hesq.id] = c.rodada;
        var me = M().montar(bAl, { pericia: "acrobacia", tipo: "oposto", dt: null, rotulo: hesq.nome }, {});
        if (me.ok) {
          var re = M().resolver(me.montagem, M().rolar(me.montagem, rolar), {});
          registrarRolagem(e, alvo.id, alvo.nome, me.montagem, re, s);
          var ve = M().opor(re, d.resultado, rolar);
          ev(s, alvo.nome + " · " + hesq.nome + ": " + descreverResultado(re) + (ve === "a" ? " — evita o ataque." : " — não evita."));
          if (ve === "a") return;
        }
      }
      /* Quem se movimenta pode evitar um ataque corpo a corpo com Acrobacia
         ou Atletismo (Gamma p. 66): usa a melhor das duas. */
      if (d.fase === "corpo" && bAl && !foraDeCombate(bAl) && c.declaracoes.some(function (x) { return x.ator === alvo.id && x.rodada === c.rodada && x.acao === "mover" && x.estado !== "perdida"; })) {
        var melhor = ["acrobacia", "atletismo"].map(function (k) { var p = R().pericia(bAl, k); return { k: k, f: p ? R().dadoDaPericia(bAl, p) : 0 }; }).sort(function (x, y) { return y.f - x.f; })[0];
        var mv = M().montar(bAl, { pericia: melhor.k, tipo: "oposto", dt: null, rotulo: "Movimentar-se (evitar o ataque)" }, {});
        if (mv.ok) {
          var rv = M().resolver(mv.montagem, M().rolar(mv.montagem, rolar), {});
          registrarRolagem(e, alvo.id, alvo.nome, mv.montagem, rv, s);
          var vv = M().opor(rv, d.resultado, rolar);
          ev(s, alvo.nome + " em movimento: " + descreverResultado(rv) + (vv === "a" ? " — evita o ataque." : " — não evita."));
          if (vv === "a") return;
        }
      }
      var alcanca = K().ACOES_COMBATE[d.acao].manobra || d.resultado.critico || (!d.resultado.falhaCritica && d.resultado.total >= dt);
      if (!alcanca) { ev(s, at.nome + " erra " + alvo.nome + " (" + d.resultado.total + " vs DT " + dt + ")."); return; }
      if (K().ACOES_COMBATE[d.acao].manobra) {
        /* O alvo resiste com o próprio ataque corpo a corpo ou com a melhor
           entre Acrobacia e Luta. */
        var seu = daFase.filter(function (x) { return x.ator === alvo.id && x.alvo === at.id && x.resultado && x.fase === "corpo"; })[0];
        var resiste = ["acrobacia", "luta"].map(function (k) { var p = R().pericia(bAl, k); return { k: k, f: p ? R().dadoDaPericia(bAl, p) : 0 }; }).sort(function (x, y) { return y.f - x.f; })[0].k;
        var mo = seu ? { ok: false } : M().montar(bAl, { pericia: resiste, tipo: "oposto", dt: null, rotulo: "Resistir a " + K().ACOES_COMBATE[d.acao].nome }, {});
        var rm = seu ? seu.resultado : mo.ok ? M().resolver(mo.montagem, M().rolar(mo.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
        if (mo.ok) registrarRolagem(e, alvo.id, alvo.nome, mo.montagem, rm, s);
        var vm = M().opor(d.resultado, rm, rolar);
        ev(s, at.nome + " tenta " + K().ACOES_COMBATE[d.acao].nome + " em " + alvo.nome + " (" + d.resultado.total + " × " + rm.total + "): " + (vm === "a" ? "consegue." : "não consegue."));
        if (vm !== "a") return;
        var margem = d.resultado.total - rm.total;
        if (d.acao === "derrubar") { bAl.estado.caido = true; if (margem >= 5) danos.push({ alvo: alvo.id, valor: d.resultado.rb, naoLetal: false, tipoDano: "impacto" }); }
        if (d.acao === "empurrar" && margem >= 5) { bAl.estado.caido = true; ev(s, alvo.nome + " cai com o empurrão."); }
        if (d.acao === "agarrar") {
          if (presoPor(e, at.id, alvo.id)) danos.push({ alvo: alvo.id, valor: d.resultado.ra, naoLetal: false, tipoDano: "impacto", ator: at.id });
          else { soltarPreso(e, fichas, alvo.id); c.presos.push({ vitima: alvo.id, por: at.id }); R().darCondicao(bAl, "agarrado", { fonte: "Agarrado por " + at.nome }); ev(s, alvo.nome + " está agarrado(a) por " + at.nome + "."); }
        }
        if (d.acao === "desarmar") {
          var tira = lista(bAl.itens).filter(function (i) { return i.empunhado; })[0];
          if (tira) delete tira.empunhado;
          ev(s, alvo.nome + " larga " + (tira ? tira.nome : "o que empunhava") + (margem >= 5 ? "; " + at.nome + " pode pegar (com uma mão livre) ou arremessar." : "."));
        }
        if (d.acao === "quebrar") ev(s, "O item de " + alvo.nome + " sofre " + M().dano(d.resultado, arma, [], true).valor + " de dano.");
        return;
      }
      danos = danos.concat(golpe(e, fichas, d, at, bAt, alvo, bAl, arma, d.resultado, s, null, rolar));
    });
    /* Gerais: atrapalhar, fintar, mirar. */
    daFase.filter(function (d) { return d.resultado && (d.acao === "atrapalhar" || d.acao === "fintar"); }).forEach(function (d) {
      var alvo = participante(e, d.alvo), bAl = blocoDoAtor(e, fichas, alvo);
      if (!alvo || !bAl) return;
      var mo = M().montar(bAl, { pericia: d.acao === "atrapalhar" ? "percepcao" : "intuicao", tipo: "oposto", dt: null, rotulo: d.acao === "atrapalhar" ? "Percepção (resistir)" : "Intuição (resistir)" }, {});
      var rr = mo.ok ? M().resolver(mo.montagem, M().rolar(mo.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
      var v = M().opor(d.resultado, rr, rolar);
      if (v !== "a") { ev(s, d.nome + " não consegue " + (d.acao === "atrapalhar" ? "atrapalhar" : "fintar") + " " + alvo.nome + "."); return; }
      if (d.acao === "atrapalhar") { bAl.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: -1, faces: 0, expira: "rodada", fonte: "Atrapalhado por " + d.nome, d20: false }); ev(s, alvo.nome + " foi atrapalhado: −1 passo em todos os testes até o fim da rodada."); }
      else { c.fintas.push({ a: d.ator, b: d.alvo, de: c.rodada, ate: c.rodada + 1 }); ev(s, d.nome + " finta " + alvo.nome + ": +2 passos no próximo ataque contra ele (até o fim da próxima rodada)."); }
    });
    daFase.filter(function (d) { return d.acao === "mirar" && d.alvo; }).forEach(function (d) { c.miras.push({ a: d.ator, b: d.alvo, de: c.rodada, ate: c.rodada + 1 }); ev(s, d.nome + " mira: +d6 no ataque à distância na próxima rodada."); });
    /* Escapar (v9.1): os ganchos resolvem contra quem agarra. */
    daFase.filter(function (d) { return d.resultado && d.acao === "escapar"; }).forEach(function (d) {
      var preso = lista(c.presos).filter(function (x) { return x.vitima === d.ator || (d.alvo && x.vitima === d.alvo); })[0];
      if (preso) {
        var por = participante(e, preso.por), bPor = blocoDoAtor(e, fichas, por), vit = participante(e, preso.vitima);
        var ms = bPor ? M().montar(bPor, { pericia: "luta", tipo: "oposto", manobra: true, dt: null, rotulo: "Luta (segurar)" }, {}) : { ok: false };
        var rs = ms.ok ? M().resolver(ms.montagem, M().rolar(ms.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
        if (ms.ok) registrarRolagem(e, por.id, por.nome, ms.montagem, rs, s);
        var ganhou = M().opor(d.resultado, rs, rolar) === "a";
        if (ganhou) soltarPreso(e, fichas, preso.vitima);
        ev(s, d.nome + (ganhou ? " solta " : " não consegue soltar ") + (d.ator === preso.vitima ? "-se" : vit ? vit.nome : "?") + " (" + d.resultado.total + " × " + rs.total + ").");
        return;
      }
      GANCHOS.aoAtaque.forEach(function (fn) { fn(e, fichas, d, null, null, rolar, s, "escapar"); });
    });
    return danos;
  }
  function testeDe(e, d) { return d.teste ? e.testes.filter(function (x) { return x.id === d.teste; })[0] : null; }
  function armaDe(e, pa, b, d) {
    if (!pa || !b) return null;
    if (pa.tipo === "pc") return lista(b.itens).filter(function (i) { return i.id === d.arma; })[0] || null;
    return lista(pa.ataques).filter(function (i) { return i.id === d.arma; })[0] || lista(pa.ataques).filter(function (i) { return i.alcance === (d.fase === "distancia" ? "distancia" : "corpo"); })[0] || null;
  }
  /* O dano de um acerto: RA + arma (duas maiores no crítico Beta);
     Para Bellum; o escudo de Sorcha no oposto perdido. */
  function golpe(e, fichas, d, at, bAt, alvo, bAl, arma, res, s, resDoAlvo, rolar) {
    /* Ataque com efeito próprio (Afogar): o gancho decide; true = sem dano. */
    if (arma && lista(arma.efeitos).length && GANCHOS.aoAtaque.some(function (fn) { return fn(e, fichas, d, at, alvo, null, s, "acerto", arma) === true; })) return [];
    var extras = [];
    if (arma && arma.categoria) R().habilidadesDoTipo(bAt, "danoPorCategoria").forEach(function (h) { var m = R().motorDe(h, bAt); if (m.categoria === arma.categoria) extras.push({ valor: m.valor, fonte: h.nome }); });
    var props = arma ? lista(arma.props) : [];
    /* Rajada: os d4 escolhidos; um 1 faz o ataque errar (Gamma p. 84). */
    if (d.fase === "distancia" && Number(d.opcoes && d.opcoes.rajada) > 0 && props.indexOf("rajada") >= 0) {
      var rj = []; for (var q = 0; q < Math.min(10, Math.floor(Number(d.opcoes.rajada))); q++) rj.push(rolar(4));
      if (rj.indexOf(1) >= 0) { ev(s, at.nome + " · rajada: " + rj.join(", ") + " — saiu 1, o ataque erra."); return []; }
      extras.push({ valor: rj.reduce(function (x, y) { return x + y; }, 0), fonte: "rajada (" + rj.join(", ") + ")" });
    }
    if (res.critico && props.indexOf("cruel") >= 0) { var cr = rolar(6); extras.push({ valor: cr, fonte: "cruel" }); }
    if (props.indexOf("adaptavel") >= 0 && d.opcoes && d.opcoes.duasMaos === true) extras.push({ valor: 1, fonte: "duas mãos" });
    if (arma && arma.semDano) {
      if (arma.atordoa && bAl) {
        var ma = M().montar(bAl, { atributo: "fisico", pericia: "vigor", dt: arma.atordoa.dt, rotulo: "Resistir a " + arma.nome }, {});
        var rt = ma.ok ? M().resolver(ma.montagem, M().rolar(ma.montagem, rolar), {}) : { sucesso: false, total: 0 };
        if (ma.ok) registrarRolagem(e, alvo.id, alvo.nome, ma.montagem, rt, s);
        if (rt.sucesso) ev(s, at.nome + " acerta " + alvo.nome + " com " + arma.nome + ", que resiste (" + rt.total + " vs DT " + arma.atordoa.dt + ").");
        else { bAl.estado.perdeAcao = 2; ev(s, at.nome + " acerta " + alvo.nome + ": atordoado(a) por " + arma.atordoa.rodadas + " rodada."); }
      } else ev(s, at.nome + " acerta " + alvo.nome + ": sem dano.");
      return [];
    }
    var dn = M().dano(res, d.vespa ? { dano: 1 } : arma, extras, true);
    var valor = dn.valor;
    if (resDoAlvo && bAl && lista(bAl.itens).some(function (i) { return i.efeitos.indexOf("escudo") >= 0; }) && resDoAlvo.total >= 7) {
      valor = Math.max(0, valor - resDoAlvo.rb);
      ev(s, alvo.nome + " · Escudo: −" + resDoAlvo.rb + " (rolagem baixa) no dano.");
    }
    ev(s, at.nome + " acerta " + alvo.nome + ": " + (res.critico ? "duas maiores " + dn.base : "RA " + dn.base) + (dn.arma ? " + " + dn.arma : "") + (extras.length ? " + " + extras.map(function (x) { return x.valor + " " + x.fonte; }).join(" + ") : "") + " = " + valor + " de dano.");
    var ignora = arma ? lista(arma.efeitos).map(function (x) { var m = /^ignoraRd:(\d+)$/.exec(x); return m ? Number(m[1]) : 0; }).reduce(function (a, b) { return Math.max(a, b); }, 0) : 0;
    if (props.indexOf("pungente") >= 0) ignora += 5;
    return [{ alvo: alvo.id, valor: valor, tipoDano: arma ? arma.tipoDano || "" : d.vespa ? "" : "impacto", deFogo: props.indexOf("fogo") >= 0, naoLetal: !!d.naoLetal, vespa: !!d.vespa, ignoraRd: ignora, atordoa: !!(arma && lista(arma.efeitos).indexOf("atordoa") >= 0), ator: at.id, arma: arma ? arma.id : "" }];
  }

  OPERACOES.proximaRodada = function (e, fichas, o, p, rolar, s) {
    var c = e.combate;
    if (!c.ativo) return { ok: false, motivo: "Não há combate." };
    var rodada = c.rodada;
    /* A rodada pedida é a atual: o mesmo pedido de outra janela não encerra duas. */
    if (o.rodada !== undefined && o.rodada !== null && Number(o.rodada) !== rodada) return { ok: false, motivo: "A rodada " + o.rodada + " já foi encerrada." };
    GANCHOS.fimDeRodadaCombate.forEach(function (fn) { fn(e, fichas, rodada, rolar, s); });
    c.participantes.forEach(function (pa) {
      var b = blocoDoAtor(e, fichas, pa);
      if (!b) return;
      M().fimDeRodada(b, rodada, rolar).forEach(function (x) { ev(s, pa.nome + ": " + x.texto, pa.oculto); log(e, pa.nome + ": " + x.texto, pa.oculto); });
      if (pa.tipo === "npc" && b.recursos.pv.atual <= 0) { b.estado.pendentes = []; b.estado.inconsciente = true; }
      /* Agarre acaba se um dos dois cai ou sai. */
      lista(c.presos).slice().forEach(function (x) { if ((x.vitima === pa.id || x.por === pa.id) && foraDeCombate(b)) soltarPreso(e, fichas, x.vitima); });
    });
    /* Troca de zona: no fim da rodada, para quem se movimentou. */
    c.declaracoes.forEach(function (d) { if (d.rodada === rodada && d.acao === "mover" && d.estado !== "perdida" && Number(obj(d.opcoes).zona) >= 1) { c.zonas[d.ator] = inteiro(d.opcoes.zona, 1, 3, 1); var m = participante(e, d.ator); if (m) ev(s, m.nome + " chega à zona " + c.zonas[d.ator] + ".", m.oculto); } });
    c.corpoAnterior = c.corpoNaRodada; c.corpoNaRodada = {};
    c.rodada = rodada + 1; c.fase = 0; c.etapa = "declarar"; c.agiu = {};
    c.miras = c.miras.filter(function (x) { return x.ate >= c.rodada; });
    c.fintas = c.fintas.filter(function (x) { return x.ate >= c.rodada; });
    c.declaracoes = c.declaracoes.filter(function (d) { return d.rodada >= rodada; }).slice(-40);
    log(e, "Rodada " + c.rodada + ".");
    ev(s, "Rodada " + c.rodada + ".");
    c.participantes.forEach(function (pa) {
      var b = blocoDoAtor(e, fichas, pa);
      if (!b || foraDeCombate(b) || !R().condicao(b, "confuso")) return;
      var d6 = rolar(6);
      if (d6 === 6) R().tirarCondicao(b, "confuso");
      ev(s, pa.nome + " · confuso (d6 = " + d6 + "): " + K().CONFUSAO[d6], pa.oculto);
    });
    GANCHOS.inicioDeRodadaCombate.forEach(function (fn) { fn(e, fichas, c.rodada, rolar, s); });
  };
  /* As escolhas de quem joga sobre o próprio participante. */
  OPERACOES.configurarParticipante = function (e, fichas, o, papel, rolar, s) {
    var pa = participante(e, o.ator) || (o.quem ? participanteDoPersonagem(e, String(o.quem)) : null);
    if (!pa) return { ok: false, motivo: "Participante não encontrado." };
    if (pa.tipo === "npc" ? !papel.mestre : !podeAgir(papel, pa.personagemId)) return { ok: false, motivo: "Sem permissão." };
    if (o.esquivaAuto !== undefined) pa.esquivaAuto = o.esquivaAuto === true;
    if (o.armaduraAuto !== undefined) pa.armaduraAuto = o.armaduraAuto === true;
    if (papel.mestre && o.oculto !== undefined) pa.oculto = o.oculto === true;
    if (papel.mestre && o.zona !== undefined) e.combate.zonas[pa.id] = inteiro(o.zona, 1, 3, 1);
    ev(s, pa.nome + ": preferências de combate salvas.");
  };
  OPERACOES.encerrarCombate = function (e, fichas, o, p, rolar, s) {
    lista(e.combate.presos).slice().forEach(function (x) { soltarPreso(e, fichas, x.vitima); });
    if (e.combate.ativo) semAcaoExtra(fichas);
    e.combate.ativo = false;
    log(e, "Fim do combate.");
    ev(s, "Fim do combate (os efeitos de cena seguem até a próxima cena).");
  };

  /* ---------------------------------------------------------------
     COMBATE · ALPHA SIMPLIFICADO (p. 26)
     --------------------------------------------------------------- */
  /* v9.4: o conflito simplificado do Alpha (p. 26) não inicia ações
     novas — nem chamado direto, nem por uma aba antiga. As cenas usam o
     combate em fases (três; quatro onde o encontro manda). */
  OPERACOES.conflitoAlpha = function () {
    return { ok: false, motivo: "O conflito simplificado do Alpha foi substituído pelo combate em fases das regras unificadas: inicie um combate." };
  };

  /* ---------------------------------------------------------------
     A VISTA DO JOGADOR — sem soluções nem notas privadas
     --------------------------------------------------------------- */
  /* `ctx.documentos`: { id: nome } dos que esta conta PODE ver. Fora dali a
     pista vai sem sinal nenhum de que há um documento. A ligação é a de agora
     (a do quadro); a guardada na pista vale quando o ponto já saiu. */
  function documentoDaPista(e, d) {
    var q = null;
    if (d.pista) e.investigacao.pontos.forEach(function (p) { lista(p.pistas).forEach(function (x) { if (x.id === d.pista) q = x; }); });
    return (q ? q.documentoId : d.documentoId) || "";
  }
  /* Os documentos que alguma pista cita: sem nenhum, ninguém precisa lê-los. */
  function documentosLigados(e) {
    var ids = {};
    function anotar(x) { if (x.documentoId) ids[x.documentoId] = true; }
    e.investigacao.pontos.forEach(function (p) { p.pistas.forEach(anotar); });
    Object.keys(e.investigacao.descobertas).forEach(function (pid) { e.investigacao.descobertas[pid].forEach(anotar); });
    lista(obj(e.proc).grupo).forEach(anotar);
    return Object.keys(ids);
  }
  function pistaParaJogador(e, d, ctx) {
    var v = copiar(d), docs = obj(obj(ctx).documentos), idD = documentoDaPista(e, d);
    delete v.documentoId;
    if (idD && Object.prototype.hasOwnProperty.call(docs, idD)) v.documento = { id: idD, nome: docs[idD] };
    return v;
  }
  function vista(e, papel, ctx) {
    var v = copiar(e);
    var meus = lista(papel.pode);
    v.privado = [];
    v.investigacao.pontos = e.investigacao.pontos.filter(function (p) { return p.revelado; }).map(function (p) {
      return { id: p.id, nome: p.nome, descricao: p.descricao, revelado: true, pericias: periciasDoPonto(p) };
    });
    var desc = {};
    meus.forEach(function (pid) { if (e.investigacao.descobertas[pid]) desc[pid] = e.investigacao.descobertas[pid].map(function (d) { return pistaParaJogador(e, d, ctx); }); });
    v.investigacao.descobertas = desc;
    v.investigacao.solicitacoes = e.investigacao.solicitacoes.filter(function (x) { return meus.indexOf(x.quem) >= 0 || meus.indexOf(x.aliado) >= 0; });
    v.pedidos = e.pedidos.map(function (p) { var q = copiar(p); if (q.oculto) q.dt = null; return q; });
    v.combate.participantes = e.combate.participantes.filter(function (p) { return !p.oculto; }).map(function (p) {
      if (p.tipo === "pc") return copiar(p);
      var b = p.bloco;
      var fora = foraDeCombate(b);
      return { id: p.id, tipo: "npc", nome: p.nome, oculto: false, situacao: fora ? "fora de combate" : b.estado.caido ? "caído" : b.recursos.pv.atual <= b.recursos.pv.max / 2 ? "ferido" : "de pé" };
    });
    var ocultos = e.combate.participantes.filter(function (p) { return p.oculto; }).map(function (p) { return p.id; });
    v.combate.declaracoes = e.combate.declaracoes.filter(function (d) { return ocultos.indexOf(d.ator) < 0; }).map(function (d) { var q = copiar(d); delete q.montagem; delete q.rolagem; return q; });
    v.combate.presos = lista(e.combate.presos).filter(function (x) { return ocultos.indexOf(x.vitima) < 0 && ocultos.indexOf(x.por) < 0; });
    Object.keys(v.combate.zonas || {}).forEach(function (k) { if (ocultos.indexOf(k) >= 0) delete v.combate.zonas[k]; });
    v.rolagens = e.rolagens.filter(function (r) { return ocultos.indexOf(r.quem) < 0; });
    GANCHOS.vista.forEach(function (fn) { fn(v, e, papel, ctx); });
    return v;
  }

  /* Um estado local (ficha sem campanha), na ambientação da ficha. */
  function local(ambientacao) { return estadoVazio(ambientacao); }

  global.RAMAOrdem2Mesa = {
    VERSAO: VERSAO,
    OPS_DO_MESTRE: OPS_DO_MESTRE, OPS_DO_PERSONAGEM: OPS_DO_PERSONAGEM, OPS_COM_REV: OPS_COM_REV,
    estadoVazio: estadoVazio, normalizar: normalizar, local: local,
    aplicar: aplicar, daqui: daqui, fichasDaOperacao: fichasDaOperacao, vista: vista, pistaParaJogador: pistaParaJogador, documentoDaPista: documentoDaPista, documentosLigados: documentosLigados, opcoesPos: opcoesPos,
    participante: participante, participanteDoPersonagem: participanteDoPersonagem, blocoDoAtor: blocoDoAtor,
    faseAtual: faseAtual, podeAtrasar: podeAtrasar, presoPor: presoPor, CENAS: CENAS, podeDeclarar: podeDeclarar, periciasDoPonto: periciasDoPonto, descreverResultado: descreverResultado,
    passosDeAjuda: passosDeAjuda, pedidoQueVolta: pedidoQueVolta, ondeVale: ondeVale, jaGravou: jaGravou, mesmaCena: mesmaCena, comecoDoUso: comecoDoUso, parcelasDaCura: parcelasDaCura,
    /* v9.1 */
    GANCHOS: GANCHOS, gancho: gancho, registrarOperacao: registrarOperacao, OPERACOES: OPERACOES,
    normalizarPonto: normalizarPontoV91, novoNpc: novoNpc, combateVazio: combateVazio, foraDeCombate: foraDeCombate, reordenarFases: reordenarFases,
    podeAgir: podeAgir, bloco: bloco, nomeDe: nomeDe, registrarRolagem: registrarRolagem, log: log, ev: ev, finalizar: finalizar,
    revelar: revelar, pistaCabe: pistaCabe, OPS_SEM_FICHA: OPS_SEM_FICHA,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/mesa.js */

/* >>> js/ordem2/ameacas.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · ameaças (v9.1)
   ---------------------------------------------------------------------
   Fichas NATIVAS de Ordem II (nada de VD, NEX, Defesa ou ação de Ordem
   I): atributos e perícias em dados, PV, ações com a perícia do teste e
   o bônus de dano (RA + n), e habilidades com um `motor` que a mesa sabe
   executar. Só o que os arquivos imprimem — o que falta é LACUNA, com o
   nome, e não um número inventado.

     Beta  Afogado (p. 33), Aughisk (p. 43), Crias da Floresta (p. 71)
     Gamma Krampus (p. 33), só a criatura

   O mesmo formato é o bloco `ordem2` de uma criatura de Homebrew
   (js/criaturas.js). Só a criatura entra: a história em que ela apareceu
   fica com o Mestre.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function numero(v, a, b, p) { var n = Number(v); if (v === "" || v === null || v === undefined || !Number.isFinite(n)) return p; return Math.max(a, Math.min(b, Math.round(n))); }
  function dado(v) { var n = Number(v); return [4, 6, 8, 10, 12, 20].indexOf(n) >= 0 ? n : null; }

  var NATUREZAS = { criatura: "Criatura", pessoa: "Pessoa", artefato: "Artefato amaldiçoado", manifestacao: "Manifestação", objeto: "Objeto de cena" };
  var ELEMENTOS = ["Sangue", "Morte", "Conhecimento", "Energia", "Medo"];
  var ALCANCES = { corpo: "Corpo a corpo", distancia: "À distância", especial: "Especial" };
  /* O que a mesa sabe fazer com uma ação ou habilidade (mesa/procedimentos). */
  var MOTORES = {
    afogar: "Agarra e afoga: sem dano no acerto; a vítima só pode escapar e perde o dano por rodada no fim de cada rodada.",
    oposto: "Teste oposto contra o alvo; vencendo, dano e condições.",
    area: "Todos testam ao mesmo tempo contra a DT; dano conforme passar ou falhar.",
    tributo: "No início da rodada, com PV no limite, consome as ameaças indicadas e cura.",
    manual: "Sem automação: o Mestre narra e aplica.",
  };

  function normalizarAcao(x, i) {
    var a = obj(x);
    var nome = texto(a.nome, 80);
    if (!nome) return null;
    return {
      id: texto(a.id, 40) || "a" + i, nome: nome,
      alcance: ALCANCES[a.alcance] ? a.alcance : "corpo",
      pericia: texto(a.pericia, 40) || "luta",
      dano: a.dano === null || a.dano === undefined || a.dano === "" ? null : numero(a.dano, -10, 50, 0),
      efeitos: lista(a.efeitos).map(function (s) { return texto(s, 40); }).filter(Boolean).slice(0, 6),
      fase: ["suporte", "distancia", "corpo", "final", "geral"].indexOf(a.fase) >= 0 ? a.fase : "",
      texto: texto(a.texto, 800),
      motor: a.motor && typeof a.motor === "object" ? JSON.parse(JSON.stringify(a.motor)) : null,
    };
  }
  function normalizarHabilidade(x, i) {
    var h = obj(x);
    var nome = texto(h.nome, 80);
    if (!nome) return null;
    return { id: texto(h.id, 40) || "h" + i, nome: nome, texto: texto(h.texto, 1200), motor: h.motor && typeof h.motor === "object" ? JSON.parse(JSON.stringify(h.motor)) : null };
  }
  /* O bloco `ordem2` (catálogo e Homebrew). */
  function normalizar(bruto) {
    var b = obj(bruto);
    var at = obj(b.atributos), pe = obj(b.pericias);
    var atributos = null;
    if (Object.keys(at).length) atributos = { fisico: dado(at.fisico) || 4, mente: dado(at.mente) || 4, emocao: dado(at.emocao) || 4 };
    var pericias = {};
    Object.keys(pe).slice(0, 24).forEach(function (k) { var d = dado(pe[k]); if (d && /^[a-z]{3,20}$/.test(k)) pericias[k] = d; });
    var f = obj(b.fonte);
    return {
      natureza: NATUREZAS[b.natureza] ? b.natureza : "criatura",
      elementos: lista(b.elementos).filter(function (e) { return ELEMENTOS.indexOf(e) >= 0; }).slice(0, 5),
      pv: b.pv === null || b.pv === undefined || b.pv === "" ? null : numero(b.pv, 0, 9999, 10),
      pd: b.pd === null || b.pd === undefined || b.pd === "" ? null : numero(b.pd, 0, 9999, 10),
      atributos: atributos,
      pericias: pericias,
      rd: b.rd === null || b.rd === undefined || b.rd === "" ? null : numero(b.rd, 0, 99, 0),
      armadura: numero(b.armadura, 0, 20, 0),
      acoes: lista(b.acoes).slice(0, 12).map(normalizarAcao).filter(Boolean),
      habilidades: lista(b.habilidades).slice(0, 16).map(normalizarHabilidade).filter(Boolean),
      estrategia: texto(b.estrategia, 800),
      fonte: { doc: texto(f.doc, 20), pagina: numero(f.pagina, 0, 999, 0), paginaNoTexto: numero(f.paginaNoTexto, 0, 999, 0) },
      lacunas: lista(b.lacunas).map(function (s) { return texto(s, 200); }).filter(Boolean).slice(0, 8),
      semFicha: b.semFicha === true,
    };
  }

  /* ---------------------------------------------------------------
     O CATÁLOGO
     --------------------------------------------------------------- */
  var LISTA = [
    { id: "afogado", nome: "Afogado", ordem2: {
      natureza: "criatura", elementos: ["Morte"], pv: 10, atributos: { fisico: 8, mente: 4, emocao: 4 }, pericias: { atletismo: 8, luta: 6 },
      acoes: [
        { id: "garras", nome: "Garras", alcance: "corpo", pericia: "luta", dano: 1, texto: "Dano RA+1." },
        { id: "afogar", nome: "Afogar", alcance: "corpo", pericia: "luta", dano: null, efeitos: ["afogar"], texto: "Agarra e empurra contra a água; só perto de um corpo d'água. A vítima só pode escapar e perde 1d6 PV no fim de cada rodada; quem agarra não faz outra coisa.", motor: { tipo: "afogar", dano: [1, 6], escapar: { pericias: ["acrobacia", "luta"], contra: "luta", passosVitima: -1 } } },
      ],
      habilidades: [{ id: "escapar", nome: "Escapar", texto: "Na fase de corpo a corpo, a vítima testa Acrobacia ou Luta (−1 passo) contra a Luta do afogado; vencendo, solta-se e não sofre o dano desta rodada. Um aliado pode gastar a ação para tentar o mesmo, sem a redução." }],
      estrategia: "Perto de água, avança no mais próximo: fere (Garras) e afoga (Afogar). Longe dela, só Garras.",
      fonte: { doc: "beta", pagina: 33, paginaNoTexto: 35 },
    } },
    { id: "aughisk", nome: "Aughisk", ordem2: {
      natureza: "criatura", elementos: ["Morte", "Medo"], pv: 40, atributos: { fisico: 10, mente: 6, emocao: 8 }, pericias: { atletismo: 10, luta: 10, percepcao: 10 },
      rd: null,
      acoes: [
        { id: "espada", nome: "Espada", alcance: "corpo", pericia: "luta", dano: 4, texto: "Teste 2d10, dano RA+4." },
        { id: "coice", nome: "Coice", alcance: "corpo", pericia: "luta", dano: 3, texto: "Teste 2d10, dano RA+3." },
        { id: "investida", nome: "Investida Equina", alcance: "especial", fase: "suporte", pericia: "atletismo", dano: 3, texto: "Na fase de suporte, avança num personagem (que pode gastar a ação para esquivar); no corpo a corpo, Atletismo contra a Acrobacia dele (+d6 se esquivou). Vencendo: RA+3 de impacto, atordoado 1 rodada e caído.", motor: { tipo: "oposto", pericia: "atletismo", contra: "acrobacia", bonusSeEsquivou: 6, dano: 3, condicoes: ["atordoado", "caido"] } },
        { id: "enxurrada", nome: "Enxurrada de Morte", alcance: "especial", fase: "suporte", texto: "Duas ações (duas rodadas, fase de suporte). Na segunda, todos testam Acrobacia DT 13: passando, 1d6; falhando, 2d6 e caído. Quem procurou abrigo durante a primeira ação recebe +d6 e, passando, não sofre dano.", motor: { tipo: "area", acoes: 2, pericia: "acrobacia", dt: 13, sucesso: { dano: [1, 6] }, falha: { dano: [2, 6], caido: true }, abrigo: { bonus: 6, semDanoNoSucesso: true } } },
      ],
      habilidades: [
        { id: "presenca", nome: "Presença Aterradora", texto: "No início da cena, quem o vê sofre 2d6 de dano emocional; Disciplina DT 10 reduz à metade. (O texto cita \"NEX\", termo da primeira edição: ignorado.)", motor: { tipo: "area", quando: "inicioDaCena", pericia: "disciplina", dt: 10, dano: [2, 6], danoTipo: "emocional", sucesso: { metade: true } } },
        { id: "tributo", nome: "Tributo Mortal", texto: "Começando a rodada com 20 PV ou menos, os afogados na ilhota gastam a ação de suporte indo até ele e explodem em lodo: +10 PV por afogado.", motor: { tipo: "tributo", limite: 20, ameaca: "afogado", cura: 10 } },
        { id: "enigma", nome: "Enigma de Medo", texto: "A manifestação está presa a objetos da cena; destruir a origem o deixa atordoado 1 rodada e sem a redução de dano. Os detalhes são do Mestre.", motor: { tipo: "manual" } },
      ],
      estrategia: "1ª rodada: corpo a corpo no mais forte ao alcance; 2ª: Investida Equina; 3ª e 4ª: Enxurrada de Morte; depois repete.",
      fonte: { doc: "beta", pagina: 43, paginaNoTexto: 46 },
      lacunas: ["Redução de dano: o texto diz que ele a perde, mas a ficha não imprime o valor."],
    } },
    { id: "cria-da-floresta", nome: "Cria da Floresta", ordem2: {
      natureza: "criatura", elementos: ["Energia"], pv: 10, atributos: { fisico: 6, mente: 4, emocao: 4 }, pericias: { acrobacia: 6, atletismo: 6, luta: 6, percepcao: 6 },
      acoes: [
        { id: "garras", nome: "Garras", alcance: "corpo", pericia: "luta", dano: 1, texto: "Teste 2d6, dano RA+1." },
        { id: "derrubar", nome: "Derrubar", alcance: "especial", fase: "suporte", pericia: "luta", texto: "Teste de Luta oposto contra o alvo; vencendo, ele fica caído. Quando várias atacam o mesmo alvo, a primeira pode derrubar para facilitar as outras.", motor: { tipo: "oposto", pericia: "luta", contra: "luta", dano: null, condicoes: ["caido"] } },
      ],
      estrategia: "Saltam na vítima e retalham com as garras; várias no mesmo alvo: a primeira tenta derrubar.",
      fonte: { doc: "beta", pagina: 71, paginaNoTexto: 73 },
    } },
    { id: "krampus", nome: "Krampus", ordem2: {
      natureza: "criatura", elementos: ["Conhecimento"], pv: 60, atributos: { fisico: 8, mente: 10, emocao: 8 }, pericias: { intuicao: 10, luta: 10, percepcao: 10, pontaria: 10 },
      rd: 20,
      acoes: [
        { id: "correntes", nome: "Correntes", alcance: "distancia", pericia: "pontaria", dano: 3, texto: "Alcance longo: d8 + d10, dano RA+3 de impacto. Acertando, prende: o alvo fica caído e lento até vencer uma manobra oposta (d8 + d10)." },
        { id: "varas", nome: "Varas", alcance: "corpo", pericia: "luta", dano: 6, texto: "Alcance curto: d8 + d10, dano RA+6 de impacto." },
        { id: "garras", nome: "Garras", alcance: "corpo", pericia: "luta", dano: 4, texto: "Alcance curto: d8 + d10, dano RA+4 de corte. Acertando, agarra; quem começa a rodada agarrado sofre d8 de perfuração e d8 emocional." },
        { id: "mobilidade", nome: "Mobilidade Paranormal", alcance: "especial", fase: "geral", texto: "Gasta uma ação para se mover até duas zonas, inclusive na vertical.", motor: { tipo: "manual" } },
      ],
      habilidades: [
        { id: "presenca", nome: "Presença Aterradora", texto: "No início da cena, quem o vê sofre 2d8 de dano emocional e recebe pavor; Disciplina DT 13 reduz à metade e evita o pavor. (O texto cita \"NEX\", termo da primeira edição: ignorado.)", motor: { tipo: "area", quando: "inicioDaCena", pericia: "disciplina", dt: 13, sucesso: { pd: "2d8", metade: true }, falha: { pd: "2d8", pavor: true } } },
        { id: "duasAcoes", nome: "Duas ações", texto: "Faz duas ações diferentes por rodada.", motor: { tipo: "manual" } },
        { id: "fases", nome: "Fases", texto: "Tem 60, 50 e 40 PV em três fases; em cada uma soma +d4, +d6 e +d8 aos testes. O Mestre troca os PV e o bônus ao mudar de fase.", motor: { tipo: "manual" } },
      ],
      estrategia: "Mantém distância, atrás de cobertura leve, e prende com as correntes quem quer trazer para perto.",
      fonte: { doc: "gamma", pagina: 33 },
      lacunas: ["A redução de dano tem exceções e a criatura tem outras ações, ligadas a uma cena específica: ficam com o Mestre (Playtest Gamma pp. 33–35)."],
    } },
  ];
  LISTA.forEach(function (x) { x.ordem2 = normalizar(x.ordem2); });

  function porId(idOuNome) {
    var k = String(idOuNome || "").toLowerCase();
    return LISTA.filter(function (x) { return x.id === k || x.nome.toLowerCase() === k; })[0] || null;
  }
  function linha(b) {
    var x = normalizar(b);
    if (x.semFicha) return (NATUREZAS[x.natureza] || "") + " · sem ficha nos arquivos";
    var at = x.atributos ? "Físico d" + x.atributos.fisico + " · Mente d" + x.atributos.mente + " · Emoção d" + x.atributos.emocao : "";
    return [x.pv !== null ? "PV " + x.pv : "", at, x.rd !== null && x.rd ? "RD " + x.rd : ""].filter(Boolean).join(" · ");
  }
  /* Uma OCORRÊNCIA para a mesa: PV, ataques e especiais próprios. */
  function paraNpc(b, nome) {
    var x = normalizar(b);
    if (x.semFicha || x.pv === null || !x.atributos) return null;
    var ataques = x.acoes.filter(function (a) { return a.alcance !== "especial"; }).map(function (a) { return { id: a.id, nome: a.nome, alcance: a.alcance, dano: a.dano === null ? 0 : a.dano, efeitos: a.efeitos, especial: a.texto.slice(0, 600) }; });
    var especiais = x.acoes.filter(function (a) { return a.motor; }).concat(x.habilidades.filter(function (h) { return h.motor && h.motor.tipo !== "manual"; })).map(function (a) { return { id: a.id, nome: a.nome, motor: a.motor, fase: a.fase || "", dano: a.dano === undefined ? null : a.dano }; });
    var pericias = {};
    Object.keys(x.pericias).forEach(function (k) { pericias[k] = x.pericias[k]; });
    ["luta", "acrobacia", "percepcao", "intuicao", "vigor", "disciplina"].forEach(function (k) { if (!pericias[k]) pericias[k] = 4; });
    return { nome: nome || "", pv: x.pv, armadura: x.armadura, rd: x.rd, atributos: x.atributos, pericias: pericias, ataques: ataques.length ? ataques : [{ nome: "Ataque", alcance: "corpo", dano: 0 }], especiais: especiais };
  }

  global.RAMAOrdem2Ameacas = {
    NATUREZAS: NATUREZAS, ELEMENTOS: ELEMENTOS, ALCANCES: ALCANCES, MOTORES: MOTORES,
    LISTA: LISTA, porId: porId, normalizar: normalizar, linha: linha, paraNpc: paraNpc,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/ameacas.js */

/* >>> js/ordem2/procedimentos.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II (Experimental) · procedimentos
   de cena
   ---------------------------------------------------------------------
   O que o site resolve numa cena — contadores, testes e efeitos —
   enquanto o Mestre decide narrativa e revelações. Tudo é montado na
   mesa, pelo Mestre: nenhuma missão pronta vem com o site. Entra pela
   MESMA porta (RAMAOrdem2Mesa.aplicar), registrado aqui como operações e
   ganchos; o servidor roda esta cópia com o rolador dele.

     quadro        revelar uma pista a personagens ou ao grupo e, se o
                   Mestre pedir, compartilhar o documento ligado a ela
     desafios      destrancar (senha secreta, alto/baixo/exato), arrombar
                   (1 PV, RA até a PA), alcançar seguro/arriscado,
                   sustentar (1 PV, −1 passo por rodada), equilíbrio (2d10
                   e reserva de d4), escalar (acumular), hack técnico e
                   social, pergunta e resposta
     ferramentas   posse, cargas, leitura por ponto, laser, rádio
                   (Tecnologia tira os falsos), laboratório (4–6 dados em
                   sequência, fora do teto de 4) e o compêndio
     rodadas       sobrecarga por ambiente, uma vez por rodada, com
                   suspensão; afogamento; ondas; perseguição; esconderijo —
                   encerrar a rodada leva o número dela
     preparados    efeitos em grupo e encontros em etapas, com ondas
     ameaças       ações especiais e efeitos das criaturas do catálogo

   Uma pista não revelada, uma senha, uma resposta certa e os bastidores
   do encontro nunca entram na VISTA do jogador.
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function M() { return global.RAMAOrdem2Motor; }
  function ME() { return global.RAMAOrdem2Mesa; }
  function A() { return global.RAMAOrdem2Ameacas; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { return R().inteiro(v, a, b, p); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }
  function agora(ctx) { return ctx && ctx.agora ? new Date(ctx.agora) : new Date(); }

  var VERSAO = 1;

  /* ---------------------------------------------------------------
     O ESTADO (e.proc)
     --------------------------------------------------------------- */
  function procVazio() {
    return {
      versao: VERSAO,
      rodada: 1, encerradas: [], presentes: [], grupo: [],
      ferramentas: { posse: {}, cargas: {}, disponiveis: [] },
      compendium: { portador: "", permitidos: [] },
      desafios: [], tabelas: [], agarres: [], tributos: [],
      encontro: null, perseguicao: null, esconderijo: null, relatorio: {},
      preparados: { efeitos: [], encontros: [] },
    };
  }
  /* Uma mesa guardada quando havia missões prontas perde aqui o que era
     delas (desafios, tabelas, encontro, perseguição e furtividade que o
     Mestre não montou). O resto fica, e abrir de novo não tira mais nada. */
  function normalizarProc(bruto) {
    var b = obj(bruto), v = procVazio();
    v.rodada = inteiro(b.rodada, 1, 100000, 1);
    v.encerradas = lista(b.encerradas).map(function (n) { return inteiro(n, 0, 100000, 0); }).slice(-60);
    v.presentes = lista(b.presentes).map(String).slice(0, 12);
    v.grupo = lista(b.grupo).map(function (x) { var o = obj(x); return { id: texto(o.id, 80) || id(), pista: texto(o.pista, 80), ponto: texto(o.ponto, 80), texto: texto(o.texto, 1200), como: texto(o.como, 80), documentoId: texto(o.documentoId, 80) }; }).slice(-120);
    var fe = obj(b.ferramentas);
    v.ferramentas = { posse: {}, cargas: {}, disponiveis: lista(fe.disponiveis).filter(function (f) { return K().FERRAMENTAS[f]; }) };
    Object.keys(obj(fe.posse)).forEach(function (f) { if (K().FERRAMENTAS[f]) v.ferramentas.posse[f] = texto(fe.posse[f], 80); });
    Object.keys(obj(fe.cargas)).forEach(function (f) { if (K().FERRAMENTAS[f]) v.ferramentas.cargas[f] = inteiro(fe.cargas[f], 0, 99, 0); });
    var co = obj(b.compendium);
    v.compendium = { portador: texto(co.portador, 80), permitidos: lista(co.permitidos).map(String).slice(0, 12) };
    v.desafios = lista(b.desafios).map(normalizarDesafio).filter(Boolean).slice(0, 60);
    v.tabelas = lista(b.tabelas).filter(function (t) { return obj(t).id === "sobrecarga-gamma"; }).map(normalizarTabela).filter(Boolean).slice(0, 1);
    v.agarres = lista(b.agarres).map(function (x) { var o = obj(x); return o.vitima && o.por ? { vitima: texto(o.vitima, 80), por: texto(o.por, 80), desde: inteiro(o.desde, 0, 100000, 0), dano: lista(o.dano).length ? [inteiro(o.dano[0], 1, 9, 1), inteiro(o.dano[1], 2, 20, 6)] : [1, 6], soltouEm: inteiro(o.soltouEm, 0, 100000, 0) } : null; }).filter(Boolean).slice(0, 20);
    v.tributos = lista(b.tributos).map(function (t) { return texto(t, 100); }).slice(-20);
    Object.keys(obj(b.relatorio)).forEach(function (k) { if (K().RELATORIO.some(function (r) { return r.id === k; })) { var q = obj(b.relatorio[k]); v.relatorio[k] = { texto: texto(q.texto, 3000), v: inteiro(q.v, 0, 1000000, 0), por: texto(q.por, 120) }; } });
    v.encontro = obj(obj(b.encontro).config).proprio === true ? copiar(b.encontro) : null;
    if (v.encontro) delete v.encontro.daCena;
    v.perseguicao = obj(obj(b.perseguicao).config).regra === "gamma" ? copiar(b.perseguicao) : null;
    v.esconderijo = obj(b.esconderijo).algoz ? copiar(b.esconderijo) : null;
    v.preparados = normalizarPreparados(b.preparados);
    return v;
  }
  function normalizarDesafio(x) {
    var d = obj(x);
    if (!ACOES_DESAFIO[d.tipo] || (d.tipo !== "laboratorio" && obj(d.config).regra !== "gamma")) return null;
    return {
      id: texto(d.id, 80) || id(), tipo: texto(d.tipo, 30), nome: texto(d.nome, 120) || "Desafio",
      ponto: texto(d.ponto, 80), publico: d.publico === true,
      estado: ["aberto", "vencido", "danificado", "bloqueado", "encerrado"].indexOf(d.estado) >= 0 ? d.estado : "aberto",
      config: copiar(obj(d.config)), segredo: copiar(obj(d.segredo)), por: copiar(obj(d.por)), dados: copiar(obj(d.dados)),
      historico: lista(d.historico).map(function (h) { return texto(h, 300); }).slice(-30),
    };
  }
  /* ---------------------------------------------------------------
     O QUE O MESTRE PREPARA (e.proc.preparados)
     Efeitos em grupo e encontros em etapas, montados na mesa e
     guardados na campanha. Só o Mestre recebe; usar é copiar: mudar o
     preparado não mexe no que já começou.
     --------------------------------------------------------------- */
  var MAX_EFEITOS = 12, MAX_ENCONTROS = 6, MAX_ETAPAS = 8, MAX_FICHAS = 3;
  /* A mesa inteira mora numa célula: o preparado não pode tomar o lugar dela. */
  var MAX_PREPARADOS = 10000;
  /* "2d6", "1d4+1" ou um número; qualquer outra coisa não é dano. */
  function dadoValido(v) {
    var t = texto(v, 20).replace(/\s/g, "").toLowerCase();
    if (/^0+$/.test(t)) return "";
    var m = /^(\d{0,2})d(\d{1,3})([+-]\d{1,2})?$/.exec(t);
    if (m) return (m[1] === "" || (Number(m[1]) >= 1 && Number(m[1]) <= 20)) && Number(m[2]) >= 2 && Number(m[2]) <= 100 ? t : "";
    return /^\d{1,3}$/.test(t) ? t : "";
  }
  function normalizarEfeito(x) {
    var o = obj(x);
    return {
      id: texto(o.id, 80) || id(), versao: inteiro(o.versao, 0, 1000000, 0), nome: texto(o.nome, 80).trim(),
      pericia: o.pericia && K().pericia(null, texto(o.pericia, 60)) ? texto(o.pericia, 60) : "", dt: inteiro(o.dt, 0, 40, 10),
      dano: dadoValido(o.dano), danoTipo: o.danoTipo === "emocional" ? "emocional" : "fisico",
      sucesso: ["metade", "inteiro"].indexOf(o.sucesso) >= 0 ? o.sucesso : "nada",
      caido: o.caido === true, perdeAcao: o.perdeAcao === true, pavor: o.pavor === true,
      abrigo: [4, 6, 8, 10, 12].indexOf(Number(o.abrigo)) >= 0 ? Number(o.abrigo) : 0,
    };
  }
  /* O preparado, na forma que `efeitoEmGrupo` aplica. */
  function motorDoEfeito(ef) {
    var dano = { dano: ef.dano || null, danoTipo: ef.danoTipo };
    return {
      nome: ef.nome, pericia: ef.pericia, dt: ef.dt, danoTipo: ef.danoTipo,
      falha: Object.assign({ caido: ef.caido, perdeAcao: ef.perdeAcao, pavor: ef.pavor }, dano),
      sucesso: ef.sucesso === "nada" ? {} : Object.assign({ metade: ef.sucesso === "metade" }, dano),
      abrigo: ef.abrigo ? { bonus: ef.abrigo } : null,
    };
  }
  function normalizarOndas(x) {
    var o = obj(x);
    if (!o.ameaca) return null;
    return {
      ameaca: texto(o.ameaca, 80), contagem: ["metade", "fixa"].indexOf(o.contagem) >= 0 ? o.contagem : "porPersonagem",
      quantidade: inteiro(o.quantidade, 1, 12, 1), crescente: o.crescente === true,
      primeira: inteiro(o.primeira, 1, 99, 1), intervalo: inteiro(o.intervalo, 1, 99, 2),
      chegada: inteiro(o.chegada, 0, 9, 1), maximo: inteiro(o.maximo, 0, 99, 0),
    };
  }
  function normalizarEncontro(x) {
    var o = obj(x), ids = {}, usadas = {};
    var v = { id: texto(o.id, 80) || id(), versao: inteiro(o.versao, 0, 1000000, 0), nome: texto(o.nome, 80).trim(), etapas: [], fichas: {} };
    lista(o.etapas).slice(0, MAX_ETAPAS).forEach(function (y) {
      var t = obj(y), chave = texto(t.id, 40);
      if (!chave || ids[chave]) chave = id();
      ids[chave] = true;
      var ondas = normalizarOndas(t.ondas);
      if (ondas) usadas[ondas.ameaca] = true;
      v.etapas.push({ id: chave, nome: texto(t.nome, 80).trim(), texto: texto(t.texto, 400), avanco: ["rodadas", "derrotados"].indexOf(t.avanco) >= 0 ? t.avanco : "mestre", rodadas: inteiro(t.rodadas, 1, 99, 3), ondas: ondas });
    });
    /* As ameaças do Homebrew vão junto: a ficha de lá pode mudar ou sumir. */
    Object.keys(obj(o.fichas)).forEach(function (k) {
      if (!usadas[k] || Object.keys(v.fichas).length >= MAX_FICHAS) return;
      var f = obj(o.fichas[k]);
      v.fichas[texto(k, 80)] = { nome: texto(f.nome, 80) || "Ameaça", ordem2: A().normalizar(f.ordem2) };
    });
    return v;
  }
  function normalizarPreparados(b) {
    var p = obj(b);
    return { efeitos: lista(p.efeitos).slice(0, MAX_EFEITOS).map(normalizarEfeito), encontros: lista(p.encontros).slice(0, MAX_ENCONTROS).map(normalizarEncontro) };
  }
  /* A ameaça de uma onda: a do catálogo, pelo id, ou a cópia que veio no encontro. */
  function ameacaDaOnda(config, ref) {
    var f = obj(obj(config).fichas)[ref];
    return f ? { id: texto(ref, 60), nome: f.nome, ordem2: f.ordem2 } : A().porId(ref);
  }
  function conferirEfeito(n, bruto) {
    if (!n.nome) return "Dê um nome ao efeito.";
    if (String(obj(bruto).dano || "").trim() && !n.dano && !/^\s*0+\s*$/.test(String(bruto.dano))) return "O dano precisa ser um número ou dados, como 2d6 ou 1d4+1.";
    if (!n.dano && !n.caido && !n.perdeAcao && !n.pavor) return "Diga o que o efeito causa: dano, queda, pavor ou a perda da ação.";
    return "";
  }
  function conferirEncontro(n) {
    if (!n.nome) return "Dê um nome ao encontro.";
    if (!n.etapas.length) return "O encontro precisa de ao menos uma etapa.";
    for (var i = 0; i < n.etapas.length; i++) {
      var et = n.etapas[i];
      if (!et.nome) return "Dê um nome à etapa " + (i + 1) + ".";
      if (et.ondas) { var am = ameacaDaOnda(n, et.ondas.ameaca); if (!am || !A().paraNpc(am.ordem2, "x")) return "A ameaça das ondas de " + et.nome + " não tem ficha para o combate."; }
    }
    return "";
  }
  var PREPARADOS = { efeito: { em: "efeitos", max: MAX_EFEITOS, normalizar: normalizarEfeito, conferir: conferirEfeito, cheio: "Já são " + MAX_EFEITOS + " efeitos guardados: remova um antes." },
    encontro: { em: "encontros", max: MAX_ENCONTROS, normalizar: normalizarEncontro, conferir: conferirEncontro, cheio: "Já são " + MAX_ENCONTROS + " encontros guardados: remova um antes." } };
  function preparado(e, que, idP) {
    var t = PREPARADOS[que];
    return t ? e.proc.preparados[t.em].filter(function (x) { return x.id === idP; })[0] || null : null;
  }
  OP("preparadoSalvar", function (e, fichas, o, papel, rolar, s) {
    var t = PREPARADOS[o.que];
    if (!t) return { ok: false, motivo: "Escolha o que guardar." };
    var n = t.normalizar(o.dado), motivo = t.conferir(n, o.dado);
    if (motivo) return { ok: false, motivo: motivo };
    var l = e.proc.preparados[t.em], i = l.map(function (x) { return x.id; }).indexOf(n.id);
    if (i < 0 && l.length >= t.max) return { ok: false, motivo: t.cheio };
    n.versao = i < 0 ? 1 : l[i].versao + 1;
    if (i < 0) l.push(n); else l[i] = n;
    if (JSON.stringify(e.proc.preparados).length > MAX_PREPARADOS) return { ok: false, motivo: "Os efeitos e encontros guardados passaram do espaço da mesa: encurte os textos ou remova um que não usa mais." };
    ev(s, n.nome + " guardado.", true);
    s.resultado.preparado = n.id;
  }, { mestre: true, semFicha: true });
  OP("preparadoRemover", function (e, fichas, o, papel, rolar, s) {
    var x = preparado(e, o.que, o.id);
    if (!x) return { ok: false, motivo: "Isso já não está guardado." };
    var em = PREPARADOS[o.que].em;
    e.proc.preparados[em] = e.proc.preparados[em].filter(function (y) { return y !== x; });
    ev(s, x.nome + " removido.", true);
  }, { mestre: true, semFicha: true });

  function normalizarTabela(x) {
    var t = obj(x);
    if (!lista(t.linhas).length) return null;
    return {
      id: texto(t.id, 60) || id(), nome: texto(t.nome, 120) || "Tabela",
      linhas: lista(t.linhas).slice(0, 30).map(function (l) { var o = obj(l); return { de: inteiro(o.de, 0, 999, 1), ate: o.ate === null || o.ate === undefined ? 999 : inteiro(o.ate, 0, 999, 999), pd: texto(o.pd, 12) }; }),
      inicio: inteiro(t.inicio, 0, 100000, 1), ativa: t.ativa === true, suspensa: t.suspensa === true,
      aplicadas: lista(t.aplicadas).map(function (n) { return inteiro(n, 0, 100000, 0); }).slice(-60),
      isentos: copiar(obj(t.isentos)), fonte: texto(t.fonte, 80),
    };
  }

  /* ---------------------------------------------------------------
     UTILITÁRIOS
     --------------------------------------------------------------- */
  function log(e, t, privado) { ME().log(e, t, privado); }
  function ev(s, t, privado) { s.eventos.push({ texto: String(t), privado: !!privado }); }
  function nomeDe(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }
  function bloco(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  function podeAgir(papel, pid) { return !!papel.mestre || lista(papel.pode).indexOf(pid) >= 0; }
  /* A rodada da atividade em curso: a do combate, se houver; senão a da
     cena. A sobrecarga conta rodadas da cena: o
     combate avança o mesmo contador (v9.4), sem aplicar duas vezes. */
  function rodadaAtual(e) { return e.combate.ativo ? e.combate.rodada : e.proc.rodada; }
  /* "1", "1d4", "2d6+1" → { total, faces[] } */
  function rolarExpr(expr, rolar) {
    var t = String(expr === undefined || expr === null ? "0" : expr).replace(/\s/g, "").toLowerCase();
    if (Array.isArray(expr)) t = expr[0] + "d" + expr[1];
    var m = /^(\d*)d(\d+)([+-]\d+)?$/.exec(t);
    if (!m) { var n = parseInt(t, 10); return { total: Number.isFinite(n) ? Math.max(0, n) : 0, faces: [], expr: String(Number.isFinite(n) ? n : 0) }; }
    var q = Math.max(1, Math.min(20, parseInt(m[1] || "1", 10))), f = Math.max(2, Math.min(100, parseInt(m[2], 10)));
    var faces = []; for (var i = 0; i < q; i++) faces.push(rolar(f));
    var total = faces.reduce(function (a, b) { return a + b; }, 0) + (m[3] ? parseInt(m[3], 10) : 0);
    return { total: Math.max(0, total), faces: faces, expr: q + "d" + f + (m[3] || "") };
  }
  function descreverRolagem(r) { return r.faces.length ? r.expr + " [" + r.faces.join(", ") + "] = " + r.total : String(r.total); }
  function presentes(e, fichas) {
    var todos = Object.keys(fichas);
    var p = lista(e.proc.presentes).filter(function (x) { return todos.indexOf(x) >= 0; });
    return (p.length ? p : todos).filter(function (pid) { var b = bloco(fichas, pid); return b && !b.estado.morto && !b.estado.colapso; });
  }
  function presentesEntre(fichas, pids) { return pids.filter(function (pid, i) { var b = bloco(fichas, pid); return b && pids.indexOf(pid) === i && !b.estado.morto && !b.estado.colapso; }); }
  function semAcento(s) { return String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function sortear(lista_, rolar) { return lista_.length ? lista_[(rolar(lista_.length) - 1) % lista_.length] : null; }
  function embaralhar(l, rolar) { var a = l.slice(); for (var i = a.length - 1; i > 0; i--) { var j = rolar(i + 1) - 1; var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  /* Uma perícia com especialização ("aptidao:exatas"): sem ela, d4. */
  function periciaEsp(b, chave) {
    var c = String(chave || "").split(":");
    var ch = K().ALIASES[c[0]] || c[0];
    var l = lista(b.base.pericias).filter(function (p) { return p.chave === ch; });
    var p = c[1] ? l.filter(function (q) { return semAcento(q.especializacao) === semAcento(c[1]); })[0] : l[0];
    return { per: p || null, faces: p ? R().dadoDaPericia(b, p) : 4 };
  }

  function instanciarDesafio(def, rolar) {
    var d = normalizarDesafio(def);
    var cf = d.config;
    if (d.tipo === "destrancar") {
      var senha = lista(obj(def.segredo).senha).length ? def.segredo.senha.map(Number) : null;
      if (!senha) { senha = []; for (var i = 0; i < inteiro(cf.dados, 1, 8, 3); i++) senha.push(rolar(inteiro(cf.faces, 2, 20, 6))); }
      d.segredo = { senha: senha };
      cf.dados = senha.length;
    }
    d.historico = [];
    return d;
  }

  OP("configurarCena", function (e, fichas, o, papel, rolar, s) {
    if (o.presentes) e.proc.presentes = lista(o.presentes).map(String).slice(0, 12);
    if (o.rodada !== undefined) e.proc.rodada = inteiro(o.rodada, 1, 100000, 1);
    ev(s, "Cena configurada.", true);
  }, { mestre: true, semFicha: true });

  /* ---------------------------------------------------------------
     O QUADRO: pistas e revelação manual
     --------------------------------------------------------------- */
  function jaSabe(e, pid, pistaId) {
    if (!pistaId) return false;
    return lista(e.investigacao.descobertas[pid]).some(function (d) { return d.pista === pistaId; }) || e.proc.grupo.some(function (d) { return d.pista === pistaId; });
  }
  /* O que o grupo já sabe não rende de novo a um personagem. */
  ME().gancho("pistaBloqueada", function (e, pid, q) { return !!e.proc && e.proc.grupo.some(function (d) { return d.pista === q.id; }); });
  function acharPista(e, pontoId, pistaId) {
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === pontoId; })[0];
    var q = ponto ? ponto.pistas.filter(function (x) { return x.id === pistaId; })[0] : null;
    return { ponto: ponto, pista: q };
  }
  /* O documento ligado à pista só passa a ser visto por quem recebe se o
     Mestre mandar, sobre o documento que a tela dele mostrava. Quem grava o
     acesso, e em nome de quem, é o servidor. */
  function compartilhar(s, q, o, personagens) {
    if (o.compartilhar !== true) return null;
    if (!q || !q.documentoId) return { ok: false, motivo: "Essa pista não tem documento ligado." };
    if (String(o.documentoId || "") !== q.documentoId) return { ok: false, conflito: true, motivo: "O documento dessa pista mudou em outra tela." };
    s.documentos.push({ documentoId: q.documentoId, personagens: personagens });
    return null;
  }
  OP("compartilharDocumento", function (e, fichas, o, papel, rolar, s) {
    var q = acharPista(e, o.ponto, o.pista).pista;
    if (!q) return { ok: false, motivo: "Pista não encontrada no quadro." };
    var para = lista(o.para).map(String).filter(function (pid) { return fichas[pid] && jaSabe(e, pid, q.id); });
    if (!para.length) return { ok: false, motivo: "Escolha quem já tem essa pista." };
    var falta = compartilhar(s, q, Object.assign({}, o, { compartilhar: true }), para);
    if (falta) return falta;
    ev(s, "Documento compartilhado com quem conduz " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".", true);
  }, { mestre: true });
  /* O Mestre revela uma pista (do quadro ou livre) a personagens ou ao grupo. */
  OP("revelarPista", function (e, fichas, o, papel, rolar, s) {
    var achado = o.pista ? acharPista(e, o.ponto, o.pista) : { ponto: null, pista: null };
    if (o.pista && !achado.pista) return { ok: false, motivo: "Pista não encontrada no quadro." };
    var txt = achado.pista ? achado.pista.texto : texto(o.texto, 1200);
    if (!txt) return { ok: false, motivo: "Escreva a pista." };
    var como = texto(o.como, 80) || "Mestre";
    var doc = achado.pista ? achado.pista.documentoId : "", falta;
    if (o.para === "grupo") {
      if (achado.pista && e.proc.grupo.some(function (d) { return d.pista === achado.pista.id; })) return { ok: false, motivo: "O grupo já tem essa pista." };
      falta = compartilhar(s, achado.pista, o, Object.keys(fichas));
      if (falta) return falta;
      e.proc.grupo.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto, 80), texto: txt, como: como, documentoId: doc });
      ev(s, "O Mestre revela uma pista ao grupo.");
      log(e, "Pista para o grupo (" + como + ").");
      return;
    }
    var para = lista(o.para).map(String).filter(function (pid) { return fichas[pid]; });
    if (!para.length) return { ok: false, motivo: "Escolha para quem." };
    falta = compartilhar(s, achado.pista, o, para);
    if (falta) return falta;
    var dados = 0;
    para.forEach(function (pid) {
      if (achado.pista && jaSabe(e, pid, achado.pista.id)) return;
      var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
      ds.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto, 80), texto: txt, como: como, critico: false, documentoId: doc });
      dados++;
    });
    if (!dados) return { ok: false, motivo: "Quem foi escolhido já tem essa pista." };
    ev(s, "O Mestre revela uma pista para " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".");
    log(e, "Pista revelada (" + como + ") para " + para.map(function (p) { return nomeDe(fichas, p); }).join(", ") + ".");
  }, { mestre: true });

  /* Recapitular, Compartilhar e Interagir: depois do sucesso (ou da
     interação), o Mestre confirma a coerência escolhendo a pista nova. */
  OP("concederPista", function (e, fichas, o, papel, rolar, s) {
    var sol = e.investigacao.solicitacoes.filter(function (x) { return x.id === o.solicitacao; })[0];
    if (!sol) return { ok: false, motivo: "Solicitação não encontrada." };
    if (sol.concedida) return { ok: false, motivo: "Essa solicitação já rendeu a pista dela." };
    /* Interagir e o crítico examinando (v9.4): o Mestre decide; sem teste. */
    var semTeste = sol.tipo === "interagir" || sol.tipo === "critico";
    var ok = semTeste ? ["pendente", "resolvida"].indexOf(sol.estado) >= 0 : sol.estado === "sucesso";
    if (!ok) return { ok: false, motivo: semTeste ? "Já fechada." : "Só depois de um teste bem-sucedido." };
    var pid = sol.tipo === "compartilhar" ? sol.aliado : sol.quem;
    var achado = o.pista ? acharPista(e, o.ponto, o.pista) : { pista: null };
    if (o.pista && !achado.pista) return { ok: false, motivo: "Pista não encontrada." };
    if (achado.pista && jaSabe(e, pid, achado.pista.id)) return { ok: false, motivo: nomeDe(fichas, pid) + " já tem essa pista: escolha uma nova." };
    var txt = achado.pista ? achado.pista.texto : texto(o.texto, 1200);
    if (!txt) return { ok: false, motivo: "Escolha ou escreva a pista." };
    var falta = compartilhar(s, achado.pista, o, [pid]);
    if (falta) return falta;
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var como = { recapitular: "Recapitular", compartilhar: "Compartilhar", interagir: "Interagir" }[sol.tipo];
    ds.push({ id: id(), pista: achado.pista ? achado.pista.id : "", ponto: texto(o.ponto || sol.ponto, 80), texto: txt, como: como, critico: false, documentoId: achado.pista ? achado.pista.documentoId : "" });
    sol.concedida = true;
    if (sol.tipo === "interagir") { sol.estado = "resolvida"; if (o.resposta) sol.resposta = texto(o.resposta, 1200); }
    ev(s, nomeDe(fichas, pid) + " recebe a pista nova (" + como + ").");
    log(e, nomeDe(fichas, pid) + ": pista nova por " + como + ".");
  }, { mestre: true });

  /* ---------------------------------------------------------------
     DESAFIOS
     --------------------------------------------------------------- */
  function desafio(e, idD) { return e.proc.desafios.filter(function (d) { return d.id === idD; })[0] || null; }
  function hist(d, t) { d.historico.push(String(t).slice(0, 300)); d.historico = d.historico.slice(-30); }
  function vencer(e, d, s, pid, texto_) {
    d.estado = "vencido";
    hist(d, texto_ || "Vencido.");
    ev(s, d.nome + ": " + (texto_ || "vencido") + ".");
    log(e, d.nome + ": " + (texto_ || "vencido") + ".");
  }
  function por(d, pid) { return d.por[pid] || (d.por[pid] = {}); }
  function testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, pedido, extra) {
    var pid = String(o.quem || "");
    return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: pedido, contexto: { proc: Object.assign({ tipo: "desafio", desafio: d.id }, extra || {}) }, confirmar: o.confirmar, aguardar: o.aguardar }, papel, rolar, s, ctx);
  }
  function exigirAgente(fichas, papel, o) {
    var pid = String(o.quem || ""), b = bloco(fichas, pid);
    if (!b) return { ok: false, motivo: "Personagem não encontrado." };
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
    return { ok: true, pid: pid, b: b };
  }
  var ACOES_DESAFIO = {};
  OP("desafioAgir", function (e, fichas, o, papel, rolar, s, ctx) {
    var d = desafio(e, o.id);
    if (!d) return { ok: false, motivo: "Desafio não encontrado." };
    if (!papel.mestre && (!d.publico || (d.ponto && e.investigacao.pontos.some(function (x) { return x.id === d.ponto && !x.revelado; })))) return { ok: false, motivo: "Desafio não encontrado." };
    var ag = exigirAgente(fichas, papel, o);
    if (!ag.ok) return ag;
    var h = (ACOES_DESAFIO[d.tipo] || {})[o.acao];
    if (!h) return { ok: false, motivo: "Ação desconhecida para " + d.nome + "." };
    if (["vencido", "encerrado"].indexOf(d.estado) >= 0 && !h.depois) return { ok: false, motivo: d.nome + ": já resolvido." };
    return h.fn(e, fichas, o, papel, rolar, s, ctx, d, ag.pid, ag.b);
  });
  OP("desafioMestre", function (e, fichas, o, papel, rolar, s, ctx) {
    var d = desafio(e, o.id);
    if (o.acao === "criar") {
      var od = obj(o.desafio), nd = od.tipo === "laboratorio" ? null : normalizarDesafio(Object.assign({ publico: false }, od, { config: Object.assign({}, obj(od.config), { regra: "gamma" }) }));
      if (!nd) return { ok: false, motivo: "Desafio inválido." };
      if (nd.tipo === "resposta") { var falta = prepararResposta(nd); if (falta) return { ok: false, motivo: falta }; }
      nd.config.regra = "gamma";
      e.proc.desafios.push(instanciarDesafio(nd, rolar));
      ev(s, "Desafio criado: " + nd.nome + ".", true);
      return;
    }
    if (!d) return { ok: false, motivo: "Desafio não encontrado." };
    if (o.acao === "anunciar") d.publico = o.valor !== false;
    else if (o.acao === "resolver") vencer(e, d, s, String(o.personagem || ""), "resolvido pelo Mestre");
    else if (o.acao === "reabrir") { d.estado = "aberto"; if (d.tipo === "resposta") d.dados = {}; hist(d, "Reaberto pelo Mestre."); }
    else if (o.acao === "danificar") { d.estado = "danificado"; hist(d, "Danificado (Mestre)."); }
    else if (o.acao === "ajustar") {
      var cf = obj(o.config);
      ["dt", "pa", "max", "meta", "sucessos", "necessarias", "segundos"].forEach(function (k) { if (cf[k] !== undefined && cf[k] !== null && cf[k] !== "") d.config[k] = inteiro(cf[k], 0, 999, 0); });
      hist(d, "Ajustado pelo Mestre.");
    }
    else if (o.acao === "aceitarResposta") {
      var x = por(d, String(o.personagem || ""));
      x.acertos = (x.acertos || 0) + 1;
      hist(d, "O Mestre aceita uma resposta de " + nomeDe(fichas, o.personagem) + ".");
      checarHackSocial(e, fichas, d, String(o.personagem || ""), s);
    }
    else if (o.acao === "remover") e.proc.desafios = e.proc.desafios.filter(function (x) { return x.id !== d.id; });
    else return { ok: false, motivo: "Ação desconhecida." };
    ev(s, d.nome + ": " + o.acao + ".", true);
  }, { mestre: true });

  /* DESTRANCAR (Alpha p. 24; Beta p. 16) */
  ACOES_DESAFIO.destrancar = {
    tentar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.estado === "danificado") return { ok: false, motivo: d.nome + ": a fechadura foi danificada — só na força." };
      var cf = d.config, senha = lista(d.segredo.senha);
      var faces = inteiro(cf.faces, 2, 20, 6);
      var t = lista(o.valores).map(function (v) { return inteiro(v, 1, faces, 1); });
      if (t.length !== senha.length) return { ok: false, motivo: "Ponha " + senha.length + " dados." };
      var crime = periciaEsp(b, "crime");
      var porRodada = M().tentativasDeDestrancar(crime.faces);
      var x = por(d, pid), r = rodadaAtual(e);
      if (x.rodada !== r) { x.rodada = r; x.n = 0; }
      if (x.n >= porRodada) return { ok: false, motivo: "Crime d" + crime.faces + ": " + porRodada + " tentativa(s) por rodada — já usadas." };
      var max = cf.max === null || cf.max === undefined || cf.max === "" ? null : inteiro(cf.max, 1, 99, 3);
      d.dados.total = inteiro(d.dados.total, 0, 999, 0);
      if (max !== null && d.dados.total >= max) { d.estado = "danificado"; return { ok: false, motivo: "A fechadura já foi danificada." }; }
      x.n++; d.dados.total++;
      var resp = M().respostaDaFechadura(senha, t);
      var acertou = resp.every(function (z) { return z === "exato"; });
      x.ultimas = (x.ultimas || []).concat([{ t: t, r: resp }]).slice(-12);
      var linha = nomeDe(fichas, pid) + " tenta " + t.join("-") + ": " + resp.join(", ") + ".";
      hist(d, linha);
      s.resultado.resposta = resp;
      if (acertou) { vencer(e, d, s, pid, "destrancado por " + nomeDe(fichas, pid)); return; }
      ev(s, linha);
      log(e, d.nome + ": " + linha);
      if (max !== null && d.dados.total >= max) { d.estado = "danificado"; hist(d, "Máximo de tentativas: a fechadura foi danificada."); ev(s, d.nome + ": o máximo de tentativas acabou — a fechadura foi danificada (só na força)."); }
    } },
  };
  /* ARROMBAR: 1 PV, Atletismo contra a DT, RA até a PA. */
  ACOES_DESAFIO.arrombar = {
    tentar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var custo = inteiro(d.config.custoPv, 0, 9, 1);
      var pg = M().pagarCustos(b, { pv: custo }); if (!pg.ok) return { ok: false, motivo: "Arrombar custa " + custo + " PV." };
      ev(s, nomeDe(fichas, pid) + " gasta " + custo + " PV no esforço (" + d.nome + ").");
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Arrombar: " + d.nome }), { acao: "arrombar" });
    } },
  };
  /* ALCANÇAR (Alpha p. 25; Beta p. 17): seguro (2 ações) ou arriscado. */
  ACOES_DESAFIO.alcancar = {
    seguro: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid);
      if (x.alcancou) return { ok: false, motivo: "Você já alcançou." };
      /* Gamma p. 77: duas ações seguidas e UM teste no fim da segunda. */
      var rA = rodadaAtual(e);
      if (x.etapa !== 1 || (x.rodada !== undefined && rA > x.rodada + 1)) { x.etapa = 1; x.rodada = rA; hist(d, nomeDe(fichas, pid) + " começa a se esticar com cuidado."); ev(s, nomeDe(fichas, pid) + ": primeira ação; o teste vem no fim da segunda, em seguida."); return; }
      if (x.rodada === rA && !papel.mestre) return { ok: false, motivo: "A segunda ação é na próxima rodada." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "acrobacia", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: d.nome + " — seguro (2/2)" }), { acao: "seguro" });
    } },
    arriscado: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (por(d, pid).alcancou) return { ok: false, motivo: "Você já alcançou." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "acrobacia", dt: inteiro(d.config.dt, 0, 40, 7) + K().DESAFIOS.alcancar.arriscadoDt, rotulo: d.nome + " — arriscado" }), { acao: "arriscado" });
    } },
  };
  /* SUSTENTAR: erguer (1 PV + Atletismo); fim de cada rodada, novo teste
     com −1 passo por rodada já sustentada; quem passa embaixo/por ela. */
  ACOES_DESAFIO.sustentar = {
    erguer: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.dados.sustentador) return { ok: false, motivo: nomeDe(fichas, d.dados.sustentador) + " já está sustentando." };
      var custo = inteiro(d.config.custoPv, 0, 9, 1);
      var pg = M().pagarCustos(b, { pv: custo }); if (!pg.ok) return { ok: false, motivo: "Sustentar custa " + custo + " PV." };
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Sustentar: " + d.nome }), { acao: "erguer" });
    } },
    soltar: { depois: true, fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (d.dados.sustentador !== pid) return { ok: false, motivo: "Você não está sustentando." };
      d.dados.sustentador = ""; d.dados.rodadas = 0;
      hist(d, nomeDe(fichas, pid) + " solta."); ev(s, nomeDe(fichas, pid) + " solta " + d.nome + ".");
    } },
    passar: { depois: true, fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      if (!d.dados.sustentador) return { ok: false, motivo: "Ninguém está sustentando." };
      var r = rodadaAtual(e);
      d.dados.passando = lista(d.dados.passando).filter(function (p) { return p.rodada === r; });
      var limite = inteiro(d.config.porRodada, 0, 12, 0);
      if (limite && d.dados.passando.length >= limite) return { ok: false, motivo: "Só " + limite + " pessoa(s) por rodada." };
      if (d.dados.passando.some(function (p) { return p.pid === pid; })) return { ok: false, motivo: "Você já está passando nesta rodada." };
      d.dados.passando.push({ pid: pid, rodada: r });
      hist(d, nomeDe(fichas, pid) + " passa por baixo/pela abertura."); ev(s, nomeDe(fichas, pid) + " passa (" + d.nome + "); se a sustentação falhar no fim da rodada, sofre o dano.");
    } },
  };
  /* EQUILÍBRIO (Beta p. 17). */
  function reservaInicial(b) { var a = periciaEsp(b, "acrobacia"); return M().dadosDeEquilibrio(a.faces); }
  ACOES_DESAFIO.equilibrio = {
    rolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (x.caindo) return { ok: false, motivo: "Você está caindo: gaste um dado de equilíbrio ou caia." };
      if (x.concluido) return { ok: false, motivo: "Você já atravessou." };
      if (x.reserva === undefined) x.reserva = reservaInicial(b);
      var r = rodadaAtual(e);
      if (d.config.porRodada !== false && x.rodada === r) return { ok: false, motivo: "Uma rolagem de equilíbrio por rodada." };
      x.rodada = r;
      x.d10 = [rolar(10), rolar(10)];
      x.gastos = [];
      return conferirEquilibrio(e, fichas, d, pid, x, s, rolar);
    } },
    gastar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid);
      if (!x.caindo) return { ok: false, motivo: "Você não está caindo." };
      if (!x.reserva) return { ok: false, motivo: "Sem dados de equilíbrio." };
      var i = inteiro(o.dado, 0, 1, 0);
      var v = rolar(4);
      x.reserva--; x.d10[i] += v; x.gastos = (x.gastos || []).concat([v]);
      ev(s, nomeDe(fichas, pid) + " gasta um dado de equilíbrio: d4 = " + v + " → " + x.d10.join(" e ") + ".");
      return conferirEquilibrio(e, fichas, d, pid, x, s, rolar);
    } },
    cair: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (!x.caindo) return { ok: false, motivo: "Você não está caindo." };
      x.caindo = false;
      var f = obj(d.config.falha);
      var dn = rolarExpr(f.dano || "0", rolar);
      if (dn.total) M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + ": " + y.texto); });
      if (f.recomecar !== false) x.sucessos = 0;
      var linha = nomeDe(fichas, pid) + " cai (" + d.nome + ")" + (dn.total ? ": " + descreverRolagem(dn) + " de dano" : "") + (f.texto ? " — " + f.texto : "") + ".";
      hist(d, linha); ev(s, linha); log(e, d.nome + ": " + linha);
    } },
  };
  function conferirEquilibrio(e, fichas, d, pid, x, s) {
    var ok = M().equilibrado(x.d10[0], x.d10[1]);
    var linha = nomeDe(fichas, pid) + " · equilíbrio: " + x.d10.join(" e ");
    s.resultado.equilibrio = { d10: x.d10.slice(), reserva: x.reserva, equilibrado: ok };
    if (ok) {
      x.caindo = false;
      x.sucessos = (x.sucessos || 0) + 1;
      var meta = inteiro(d.config.sucessos, 1, 99, 1);
      linha += " — equilibrado" + (meta < 99 ? " (" + x.sucessos + "/" + meta + ")" : "") + ".";
      if (x.sucessos >= meta) { x.concluido = true; x.reserva = undefined; linha += " Travessia concluída (os dados de equilíbrio voltam)."; }
    } else { x.caindo = true; linha += " — caindo! (" + x.reserva + " dado(s) de equilíbrio)"; }
    hist(d, linha); ev(s, linha);
  }
  /* ESCALAR / ACUMULAR (Beta p. 41). */
  ACOES_DESAFIO.acumular = {
    acao: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var modo = lista(d.config.modos).filter(function (m) { return m.id === o.modo; })[0];
      if (!modo) return { ok: false, motivo: "Escolha o jeito." };
      if (por(d, pid).chegou) return { ok: false, motivo: "Você já chegou." };
      if (d.config.descendo === true && por(d, pid).pontos === undefined) por(d, pid).pontos = inteiro(d.config.meta, 1, 99, 10);
      return testeDoDesafio(e, fichas, o, papel, rolar, s, ctx, d, Object.assign({}, obj(o.pedido), { pericia: modo.pericia || d.config.pericia || "atletismo", dt: inteiro(modo.dt, 0, 40, 7), rotulo: d.nome + " — " + (modo.nome || modo.id) }), { acao: "acumular", modo: modo.id });
    } },
  };
  /* HACK TÉCNICO (Gamma p. 79): a sequência de dados. O primeiro é
     d4; cada um pode subir quantos passos quiser, até a Mente, e não pode
     sair menor que o anterior. A Tecnologia dá novas rolagens. */
  function dadosDoHack(d) { var sg = K().SEGURANCA[d.config.seguranca]; return sg ? sg.dados : inteiro(d.config.dados, 1, 12, 4); }
  ACOES_DESAFIO.hackDados = {
    rolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid), r = rodadaAtual(e), nome = nomeDe(fichas, pid), n = dadosDoHack(d);
      if (!x.seq) {
        if (x.rodada === r && !papel.mestre) return { ok: false, motivo: "A tentativa falhou: tente de novo na próxima rodada." };
        x.rodada = r; x.seq = []; x.caiu = false;
        x.rerrolar = K().DESAFIOS.hackDados.rerrolarPorDado[periciaEsp(b, "tecnologia").faces] || 0;
        x.max = R().dadoDoAtributo(b, "mente");
      }
      if (x.caiu) return { ok: false, motivo: "A sequência caiu: role de novo esse dado ou desista." };
      var ant = x.seq[x.seq.length - 1], f = ant ? R().faces(o.faces, ant.faces) : 4;
      if (ant && f < ant.faces) return { ok: false, motivo: "O dado só sobe." };
      if (f > x.max) return { ok: false, motivo: "O limite é a sua Mente (d" + x.max + ")." };
      x.seq.push({ faces: f, valor: rolar(f) });
      return conferirHack(e, d, pid, x, s, nome, n);
    } },
    rerrolar: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) {
      var x = por(d, pid), u = x.seq && x.seq[x.seq.length - 1];
      if (!u) return { ok: false, motivo: "Role o primeiro dado." };
      if (!x.rerrolar) return { ok: false, motivo: "Sem novas rolagens (Tecnologia)." };
      x.rerrolar--; u.valor = rolar(u.faces); x.caiu = false;
      return conferirHack(e, d, pid, x, s, nomeDe(fichas, pid) + " (nova rolagem)", dadosDoHack(d));
    } },
    desistir: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid) { var x = por(d, pid); if (!x.seq) return { ok: false, motivo: "Nada em andamento." }; falharHack(e, d, x, s, nomeDe(fichas, pid)); } },
  };
  function conferirHack(e, d, pid, x, s, nome, n) {
    var vs = x.seq.map(function (q) { return q.valor; }), u = x.seq[x.seq.length - 1];
    var linha = nome + ": d" + u.faces + " = " + u.valor + " → " + vs.join("-");
    x.caiu = !M().sequenciaCresce(vs);
    if (x.caiu) linha += " — menor que o anterior" + (x.rerrolar ? "; " + x.rerrolar + " nova(s) rolagem(ns)" : "") + ".";
    else linha += " (" + x.seq.length + "/" + n + ").";
    hist(d, linha); ev(s, d.nome + " · " + linha);
    s.resultado.hack = { seq: copiar(x.seq), caiu: x.caiu, rerrolar: x.rerrolar };
    if (x.caiu && !x.rerrolar) { falharHack(e, d, x, s, nome); return; }
    if (!x.caiu && x.seq.length >= n) vencer(e, d, s, pid, "invadido por " + nome);
  }
  function falharHack(e, d, x, s, nome) {
    x.seq = null; x.caiu = false;
    hist(d, nome + " falha na tentativa.");
    ev(s, nome + ": a tentativa de hack falhou (dá para tentar na próxima rodada)." + (d.config.falha ? " " + texto(d.config.falha, 200) : ""));
    log(e, d.nome + ": tentativa de hack falhou.");
  }

  /* HACK SOCIAL (Gamma p. 79): sem teste; as tentativas vêm da Intuição. */
  ACOES_DESAFIO.hackSocial = {
    responder: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      var x = por(d, pid);
      if (x.bloqueado) return { ok: false, motivo: "Você não conseguiu adivinhar: outra pessoa ainda pode tentar." };
      if (x.tentativas === undefined) x.tentativas = K().DESAFIOS.hackSocial.tentativasPorDado[periciaEsp(b, "intuicao").faces] || 5;
      var i = inteiro(o.pergunta, 0, 30, 0);
      var pergunta = lista(d.config.perguntas)[i];
      if (!pergunta) return { ok: false, motivo: "Pergunta inválida." };
      x.respondidas = x.respondidas || [];
      if (x.respondidas.indexOf(i) >= 0) return { ok: false, motivo: "Essa já foi respondida." };
      var aceitas = lista(lista(d.segredo.respostas)[i]).map(function (a) { return semAcento(a).replace(/\s/g, ""); });
      var dada = semAcento(o.resposta).replace(/\s/g, "");
      var certo = !!dada && aceitas.indexOf(dada) >= 0;
      if (certo) { x.respondidas.push(i); x.acertos = (x.acertos || 0) + 1; } else x.erros = (x.erros || 0) + 1;
      var linha = nomeDe(fichas, pid) + " · " + pergunta + " → " + texto(o.resposta, 60) + ": " + (certo ? "certo" : "errado") + ".";
      hist(d, linha); ev(s, linha);
      checarHackSocial(e, fichas, d, pid, s);
    } },
  };
  function checarHackSocial(e, fichas, d, pid, s) {
    var x = por(d, pid);
    if ((x.acertos || 0) >= inteiro(d.config.necessarias, 1, 20, Math.max(1, lista(d.config.perguntas).length))) { vencer(e, d, s, pid, "senha descoberta por " + nomeDe(fichas, pid)); return; }
    if ((x.erros || 0) >= x.tentativas) { x.bloqueado = true; hist(d, nomeDe(fichas, pid) + " esgota as tentativas."); ev(s, nomeDe(fichas, pid) + " esgotou as tentativas (" + x.tentativas + "): outra pessoa ainda pode tentar."); }
  }
  /* RESPOSTA: a pergunta do Mestre, conferida pela mesa. Escrita (senha,
     charada, conta) ou montada com as opções dadas, em ordem ou não. */
  function mesmaResposta(a, b) {
    var junto = function (v) { return String(v === undefined || v === null ? "" : v).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, ""); };
    return junto(a) === junto(b) || (!!semAcento(a) && !/\d/.test(a + b) && semAcento(a) === semAcento(b));
  }
  function textosUnicos(l, n, max) {
    var v = [];
    lista(l).forEach(function (x) { var t = texto(x, n).trim(); if (t && !v.some(function (y) { return mesmaResposta(y, t); })) v.push(t); });
    return v.slice(0, max);
  }
  function prepararResposta(d) {
    var c = d.config, bl = obj(c.bloqueio), f = obj(c.falha), dano = dadoValido(f.dano);
    var v = {
      modo: c.modo === "opcoes" ? "opcoes" : "livre", pergunta: texto(c.pergunta, 600).trim(), ordenado: c.ordenado === true,
      max: c.max === null || c.max === undefined || c.max === "" ? null : inteiro(c.max, 1, 99, 3),
      bloqueio: inteiro(bl.erros, 0, 99, 0) ? { erros: inteiro(bl.erros, 1, 99, 3), rodadas: inteiro(bl.rodadas, 1, 20, 1) } : null,
      falha: { dano: dano, tipo: f.tipo === "emocional" ? "emocional" : "fisico", texto: texto(f.texto, 200).trim() },
      aoResolver: texto(c.aoResolver, 200).trim(),
    };
    if (!v.pergunta) return "Escreva a pergunta que os jogadores vão ver.";
    if (String(f.dano || "").trim() && !dano && !/^\s*0+\s*$/.test(String(f.dano))) return "O dano do erro precisa ser um número ou dados, como 1d6.";
    if (v.modo === "opcoes") {
      v.opcoes = textosUnicos(c.opcoes, 80, 12);
      var certas = textosUnicos(d.segredo.certas, 80, 12).map(function (x) { return v.opcoes.filter(function (y) { return mesmaResposta(x, y); })[0] || ""; });
      if (v.opcoes.length < 2) return "Escreva ao menos duas opções, uma por linha.";
      if (!certas.length) return "Diga qual é a combinação certa.";
      if (certas.indexOf("") >= 0) return "A combinação certa só pode usar as opções da lista.";
      d.segredo = { certas: certas };
    } else {
      var aceitas = textosUnicos(d.segredo.aceitas, 120, 12);
      if (!aceitas.length) return "Escreva ao menos uma resposta certa.";
      d.segredo = { aceitas: aceitas };
    }
    d.config = v; d.dados = {}; d.por = {};
    return "";
  }
  /* Até que rodada da cena está travado (0: livre). A cena nova recomeça a contagem e solta. */
  function respostaTravadaAte(e, d) { return d.dados.ate && d.dados.cena === e.cena.numero && e.proc.rodada <= d.dados.ate ? d.dados.ate : 0; }
  ACOES_DESAFIO.resposta = {
    responder: { fn: function (e, fichas, o, papel, rolar, s, ctx, d, pid, b) {
      if (d.estado === "bloqueado") return { ok: false, motivo: d.nome + ": as tentativas acabaram." };
      var travado = respostaTravadaAte(e, d);
      if (travado) return { ok: false, motivo: d.nome + ": travado até o fim da rodada " + travado + "." };
      var c = d.config, certo, dado;
      if (c.modo === "opcoes") {
        dado = lista(o.escolhas).filter(function (x, i, l) { return lista(c.opcoes).indexOf(x) >= 0 && l.indexOf(x) === i; });
        if (!dado.length) return { ok: false, motivo: "Escolha ao menos uma opção." };
        var certas = lista(d.segredo.certas);
        certo = dado.length === certas.length && dado.every(function (x, i) { return c.ordenado ? certas[i] === x : certas.indexOf(x) >= 0; });
      } else {
        dado = [texto(o.texto, 120).trim()];
        if (!dado[0]) return { ok: false, motivo: "Escreva a resposta." };
        certo = lista(d.segredo.aceitas).some(function (x) { return mesmaResposta(x, dado[0]); });
      }
      var linha = nomeDe(fichas, pid) + " responde: " + dado.join(c.ordenado ? " → " : ", ") + ".";
      if (certo) { hist(d, linha); vencer(e, d, s, pid, c.aoResolver || "resolvido por " + nomeDe(fichas, pid)); return; }
      d.dados.erros = inteiro(d.dados.erros, 0, 999, 0) + 1;
      linha += " Não é isso.";
      var f = obj(c.falha), dn = rolarExpr(f.dano || "0", rolar);
      if (f.texto) linha += " " + f.texto;
      if (dn.total) M().aplicarDano(b, { valor: dn.total, tipo: f.tipo, externo: true }).forEach(function (y) { linha += " " + descreverRolagem(dn) + ": " + y.texto; });
      if (c.max && d.dados.erros >= c.max) { d.estado = "bloqueado"; linha += " As tentativas acabaram."; }
      else if (c.bloqueio && d.dados.erros % c.bloqueio.erros === 0) { d.dados.cena = e.cena.numero; d.dados.ate = e.proc.rodada + c.bloqueio.rodadas; linha += " Travado até o fim da rodada " + d.dados.ate + "."; }
      hist(d, linha); ev(s, linha); log(e, d.nome + ": " + linha);
    } },
  };
  /* A análise anda pela operação `laboratorio`. */
  ACOES_DESAFIO.laboratorio = {};

  /* O teste de um desafio VALEU (depois das escolhas pós-rolagem). */
  ME().gancho("aoFinalizar", function (e, fichas, t, res, s, rolar, ctx) {
    var cx = obj(t.contexto.proc);
    if (cx.tipo === "desafio") concluirDesafio(e, fichas, t, res, s, rolar, ctx, cx);
    if (cx.tipo === "perseguicao") concluirAvanco(e, fichas, t, res, s, rolar, cx);
    if (cx.tipo === "esconderijo") concluirEsconderijo(e, fichas, t, res, s, rolar, cx);
    if (cx.tipo === "radio") concluirRadio(e, fichas, t, res, s, rolar, cx);
  });
  function pontos(res) { return M().pontuacao(res); }
  function concluirDesafio(e, fichas, t, res, s, rolar, ctx, cx) {
    var d = desafio(e, cx.desafio);
    if (!d) return;
    var pid = t.quem, b = bloco(fichas, pid), nome = t.nome, x = por(d, pid);
    var cf = d.config;
    function dano(valor, tipo, porque) { if (!valor) return; M().aplicarDano(b, { valor: valor, tipo: tipo || "fisico", externo: true }).forEach(function (y) { ev(s, nome + ": " + y.texto); }); hist(d, nome + ": " + valor + " de dano (" + porque + ")."); }
    if (cx.acao === "arrombar") {
      if (res.sucesso) {
        var pts = pontos(res, b);
        d.dados.pa = inteiro(d.dados.pa, 0, 999, 0) + pts;
        var linha = nome + " soma " + pts + (res.critico ? " (crítico: duas maiores)" : "") + " → " + d.dados.pa + "/" + inteiro(cf.pa, 1, 999, 10) + ".";
        hist(d, linha); ev(s, linha);
        if (d.dados.pa >= inteiro(cf.pa, 1, 999, 10)) vencer(e, d, s, pid, "arrombado" + (cf.consequencia ? " — " + cf.consequencia : ""));
      } else { hist(d, nome + " não consegue (" + res.total + ")."); ev(s, nome + " não consegue arrombar desta vez."); }
    }
    if (cx.acao === "seguro") {
      if (res.sucesso) {
        x.alcancou = true; x.etapa = 0; hist(d, nome + " alcança (seguro)."); ev(s, nome + " alcança " + d.nome + " do jeito seguro.");
      } else { x.etapa = 0; dano(res.rb, "fisico", "falha no jeito seguro: RB"); ev(s, nome + " falha: dano igual à RB (" + res.rb + ") e recomeça."); }
    }
    if (cx.acao === "arriscado") {
      if (res.sucesso) { x.alcancou = true; hist(d, nome + " alcança (arriscado)."); ev(s, nome + " alcança " + d.nome + " do jeito arriscado."); }
      else { dano(res.ra, "fisico", "falha no jeito arriscado: RA"); ev(s, nome + " falha: dano igual à RA (" + res.ra + ")."); }
    }
    if (cx.acao === "erguer") {
      if (res.sucesso) { d.dados.sustentador = pid; d.dados.rodadas = 0; d.dados.desde = rodadaAtual(e); hist(d, nome + " ergue e sustenta."); ev(s, nome + " sustenta " + d.nome + " (novo teste no fim de cada rodada, −1 passo por rodada)."); }
      else { hist(d, nome + " não consegue erguer."); ev(s, nome + " não consegue erguer " + d.nome + "."); }
    }
    if (cx.acao === "acumular") {
      var modo = lista(cf.modos).filter(function (m) { return m.id === cx.modo; })[0] || {};
      if (res.sucesso) {
        var soma = modo.soma === "rb" ? res.rb : pontos(res, b);
        var meta = inteiro(cf.meta, 1, 99, 10), desce = cf.descendo === true;
        x.pontos = desce ? Math.max(0, x.pontos - soma) : (x.pontos || 0) + soma;
        var l2 = nome + (desce ? " desce " + soma + " → faltam " + x.pontos + "." : " soma " + soma + " → " + x.pontos + "/" + meta + ".");
        if (desce ? x.pontos <= 0 : x.pontos >= meta) { x.chegou = true; l2 += " Chegou!"; }
        hist(d, l2); ev(s, l2);
      } else if (!res.falhaCritica && res.dt - res.total < 3) { hist(d, nome + " não avança (" + res.total + ")."); ev(s, nome + " não avança desta vez, mas não cai."); }
      else { var caiu = x.pontos || 0; x.pontos = cf.descendo === true ? undefined : 0; if (cf.descendo === true) x.chegou = true; dano(caiu, "fisico", "queda: os pontos acumulados"); ev(s, nome + " cai" + (caiu ? " e sofre " + caiu + " de dano (o acumulado)" : "") + "."); }
    }
  }

  /* ---------------------------------------------------------------
     FERRAMENTAS (Alpha pp. 65–76)
     --------------------------------------------------------------- */
  OP("ferramentaPosse", function (e, fichas, o, papel, rolar, s) {
    var f = String(o.ferramenta || "");
    if (!K().FERRAMENTAS[f]) return { ok: false, motivo: "Ferramenta desconhecida." };
    if (e.proc.ferramentas.disponiveis.indexOf(f) < 0) e.proc.ferramentas.disponiveis.push(f);
    e.proc.ferramentas.posse[f] = o.personagem && fichas[o.personagem] ? String(o.personagem) : "";
    if (f === "compendium") e.proc.compendium.portador = e.proc.ferramentas.posse[f];
    if (o.cargas !== undefined) e.proc.ferramentas.cargas[f] = inteiro(o.cargas, 0, 99, 0);
    ev(s, K().FERRAMENTAS[f].nome + (e.proc.ferramentas.posse[f] ? " com " + nomeDe(fichas, e.proc.ferramentas.posse[f]) : " sem dono") + ".");
    log(e, K().FERRAMENTAS[f].nome + (e.proc.ferramentas.posse[f] ? " com " + nomeDe(fichas, e.proc.ferramentas.posse[f]) : " sem dono") + ".");
  }, { mestre: true });
  OP("passarFerramenta", function (e, fichas, o, papel, rolar, s) {
    var f = String(o.ferramenta || ""), de = e.proc.ferramentas.posse[f];
    if (!de || !podeAgir(papel, de)) return { ok: false, motivo: "A ferramenta não está com você." };
    if (!fichas[o.para]) return { ok: false, motivo: "Para quem?" };
    e.proc.ferramentas.posse[f] = String(o.para);
    if (f === "compendium") e.proc.compendium.portador = String(o.para);
    ev(s, nomeDe(fichas, de) + " empresta " + K().FERRAMENTAS[f].nome + " para " + nomeDe(fichas, o.para) + ".");
    log(e, s.eventos[s.eventos.length - 1].texto);
  });
  function leitura(e, pid, ponto, f, txt, extra) {
    var ds = e.investigacao.descobertas[pid] || (e.investigacao.descobertas[pid] = []);
    var d = Object.assign({ id: id(), pista: "ferr:" + f + ":" + (ponto ? ponto.id : "area"), ponto: ponto ? ponto.id : "", texto: txt, como: K().FERRAMENTAS[f].nome, critico: false, ferramenta: f }, extra || {});
    ds.push(d);
    return d;
  }
  OP("usarFerramenta", function (e, fichas, o, papel, rolar, s, ctx) {
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, b = ag.b, f = String(o.ferramenta || "");
    var def = K().FERRAMENTAS[f];
    if (!def) return { ok: false, motivo: "Ferramenta desconhecida." };
    /* A ferramenta pode ser da cena (posse) ou um item da própria ficha. */
    var minha = lista(b.itens).filter(function (i) { return i.ferramentaOrdo === f && i.quantidade !== 0; })[0] || null;
    if (e.proc.ferramentas.posse[f] !== pid && !minha && !papel.mestre) return { ok: false, motivo: def.nome + " não está com você (peça emprestada)." };
    var nome = nomeDe(fichas, pid);
    if (f === "compendium") return { ok: false, motivo: "O compêndio se consulta na aba Investigação." };
    /* O laser varre o ambiente: diz quais pontos anunciados reagem às outras. */
    if (f === "laser") {
      var reagem = e.investigacao.pontos.filter(function (p) { return p.revelado && Object.keys(obj(p.ferramentas)).length; }).map(function (p) { return p.nome; });
      s.resultado.leitura = leitura(e, pid, null, f, "Varredura do ambiente: " + (reagem.length ? reagem.join("; ") : "nenhuma distorção") + ".");
      ev(s, nome + " ativa o laser de varredura.");
      log(e, nome + ": laser de varredura.");
      return;
    }
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === o.ponto && p.revelado; })[0];
    if (!ponto) return { ok: false, motivo: "Escolha um ponto de interesse anunciado." };
    var cfg = obj(ponto.ferramentas[f]);
    if (def.cargas && minha && minha.cargas) {
      if (minha.cargas.atual <= 0) return { ok: false, motivo: def.nome + ": sem cargas." };
      minha.cargas.atual--; e.proc.ferramentas.cargas[f] = minha.cargas.atual;
    } else if (def.cargas) {
      var c = e.proc.ferramentas.cargas[f];
      if (c === undefined) c = def.cargas;
      if (c <= 0) return { ok: false, motivo: def.nome + ": sem cargas." };
      e.proc.ferramentas.cargas[f] = c - 1;
    }
    if (f === "laboratorio") {
      if (!cfg.sequencia) { var dn = leitura(e, pid, ponto, f, "Laboratório em " + ponto.nome + ": " + (cfg.texto || "nada a analisar (sem reação).")); ev(s, nome + ": laboratório em " + ponto.nome + "."); s.resultado.leitura = dn; return; }
      return iniciarLaboratorio(e, fichas, pid, b, ponto, cfg, s);
    }
    if (f === "radio") {
      if (!lista(cfg.conjuntos).length) { var dr = leitura(e, pid, ponto, f, "Rádio em " + ponto.nome + ": " + (cfg.texto || "só estática.")); ev(s, nome + " liga o rádio em " + ponto.nome + "."); s.resultado.leitura = dr; return; }
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "tecnologia", semDt: true, dt: null, rotulo: "Rádio modificado em " + ponto.nome }), contexto: { proc: { tipo: "radio", ponto: ponto.id } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    var txt = cfg.texto || "Sem reação (" + def.nome + " em " + ponto.nome + ").";
    var d = leitura(e, pid, ponto, f, def.nome + " — " + ponto.nome + ": " + txt);
    ev(s, nome + " usa " + def.nome + " em " + ponto.nome + (def.cargas ? " (" + e.proc.ferramentas.cargas[f] + " carga(s) restantes)" : "") + ".");
    log(e, nome + ": " + def.nome + " em " + ponto.nome + ".");
    s.resultado.leitura = d;
  });
  function concluirRadio(e, fichas, t, res, s, rolar, cx) {
    var ponto = e.investigacao.pontos.filter(function (p) { return p.id === cx.ponto; })[0];
    if (!ponto) return;
    var cfg = obj(ponto.ferramentas.radio);
    var falsos = lista(cfg.falsos), todos = lista(cfg.conjuntos).concat(falsos);
    var remover = K().falsosDoRadio(res.total);
    var tirar = remover === "todos" ? falsos.slice() : embaralhar(falsos, rolar).slice(0, remover);
    var ficam = embaralhar(todos.filter(function (c) { return tirar.indexOf(c) < 0; }), rolar);
    var txt = "Rádio em " + ponto.nome + " (" + res.total + ": " + (remover === "todos" ? "todos os falsos saem" : remover + " falso(s) a menos") + "): " + ficam.join(" · ");
    leitura(e, t.quem, ponto, "radio", txt, { conjuntos: ficam });
    ev(s, t.nome + " sintoniza o rádio em " + ponto.nome + ": " + ficam.length + " conjunto(s) para ordenar.");
  }

  /* LABORATÓRIO: d4, d6… até a Aptidão (Exatas); não decrescente. */
  function iniciarLaboratorio(e, fichas, pid, b, ponto, cfg, s) {
    var apt = periciaEsp(b, "aptidao:exatas");
    var mente = R().dadoDoAtributo(b, "mente");
    var n = inteiro(cfg.sequencia, 4, 6, 4);
    var faces = [], f = 4;
    for (var i = 0; i < n; i++) { faces.push(Math.min(f, apt.faces)); f = R().passoDado(f, 1, false); }
    var lab = { id: "lab-" + id(), tipo: "laboratorio", nome: "Laboratório: " + ponto.nome, ponto: ponto.id, publico: true, estado: "aberto", config: { faces: faces, rerrolagens: Math.floor(mente / 2), ponto: ponto.id }, segredo: {}, por: {}, dados: { quem: pid, valores: [], rerrolagens: Math.floor(mente / 2) }, historico: [] };
    e.proc.desafios.push(normalizarDesafio(lab));
    ev(s, nomeDe(fichas, pid) + " abre o laboratório em " + ponto.nome + ": " + n + " dados (" + faces.map(function (x) { return "d" + x; }).join(", ") + "), " + lab.dados.rerrolagens + " nova(s) rolagem(ns).");
    s.resultado.laboratorio = lab.id;
  }
  OP("laboratorio", function (e, fichas, o, papel, rolar, s) {
    var d = desafio(e, o.id);
    if (!d || d.tipo !== "laboratorio") return { ok: false, motivo: "Análise não encontrada." };
    var pid = d.dados.quem;
    if (!podeAgir(papel, pid)) return { ok: false, motivo: "A análise é de " + nomeDe(fichas, pid) + "." };
    if (d.estado !== "aberto") return { ok: false, motivo: "A análise acabou." };
    var faces = lista(d.config.faces), v = d.dados.valores;
    var nome = nomeDe(fichas, pid);
    if (o.acao === "rolar") {
      if (v.length >= faces.length) return { ok: false, motivo: "Todos os dados já saíram: conclua." };
      var x = rolar(faces[v.length]);
      v.push(x);
      hist(d, "d" + faces[v.length - 1] + " = " + x);
      ev(s, nome + " · laboratório: d" + faces[v.length - 1] + " = " + x + (v.length > 1 && x < v[v.length - 2] ? " (menor que o anterior!)" : "") + ".");
    } else if (o.acao === "rerrolar") {
      var i = inteiro(o.indice, 0, v.length - 1, 0);
      if (!d.dados.rerrolagens) return { ok: false, motivo: "Sem novas rolagens." };
      if (i >= v.length) return { ok: false, motivo: "Esse dado ainda não saiu." };
      var antes = v[i];
      v[i] = rolar(faces[i]);
      d.dados.rerrolagens--;
      hist(d, "nova rolagem do " + (i + 1) + "º: " + antes + " → " + v[i]);
      ev(s, nome + " rola de novo o " + (i + 1) + "º dado: " + antes + " → " + v[i] + " (" + d.dados.rerrolagens + " restante(s)).");
    } else if (o.acao === "concluir") {
      if (v.length < faces.length) return { ok: false, motivo: "Faltam dados." };
      var ok = v.every(function (val, k) { return k === 0 || val >= v[k - 1]; });
      d.estado = "encerrado";
      var ponto = e.investigacao.pontos.filter(function (p) { return p.id === d.config.ponto; })[0];
      var cfg = ponto ? obj(ponto.ferramentas.laboratorio) : {};
      var txt = ok ? "Laboratório em " + (ponto ? ponto.nome : "?") + " [" + v.join(", ") + "]: " + (cfg.texto || "análise concluída.") : "Laboratório em " + (ponto ? ponto.nome : "?") + " [" + v.join(", ") + "]: a sequência quebrou — amostra inconclusiva.";
      if (ponto) leitura(e, pid, ponto, "laboratorio", txt, { sucesso: ok });
      hist(d, ok ? "Sequência válida." : "Sequência quebrada.");
      ev(s, nome + " · laboratório: " + (ok ? "sequência não decrescente — resultado revelado." : "a sequência caiu: inconclusivo."));
      log(e, nome + ": laboratório " + (ok ? "concluído" : "inconclusivo") + ".");
      s.resultado.sucesso = ok;
    } else return { ok: false, motivo: "Ação desconhecida." };
  });

  /* O COMPÊNDIO: quem carrega, e quem ele deixa consultar. */
  OP("compendium", function (e, fichas, o, papel, rolar, s) {
    var c = e.proc.compendium;
    if (o.acao === "permitir") {
      if (!c.portador || !podeAgir(papel, c.portador)) return { ok: false, motivo: "Só quem carrega o compêndio permite a consulta." };
      var alvo = String(o.personagem || "");
      if (!fichas[alvo]) return { ok: false, motivo: "Quem?" };
      c.permitidos = c.permitidos.filter(function (p) { return p !== alvo; });
      if (o.valor !== false) c.permitidos.push(alvo);
      ev(s, nomeDe(fichas, c.portador) + (o.valor !== false ? " deixa " : " não deixa mais ") + nomeDe(fichas, alvo) + " consultar o compêndio.");
      return;
    }
    return { ok: false, motivo: "Ação desconhecida." };
  });

  /* RELATÓRIO de campo: o registro de evidências do grupo, igual para
     todos. Cada campo tem versão: quem salva por cima de um texto mais novo
     recebe o conflito, e nada se perde. */
  OP("relatorio", function (e, fichas, o, papel, rolar, s) {
    var campo = K().RELATORIO.filter(function (r) { return r.id === o.campo; })[0];
    if (!campo) return { ok: false, motivo: "Campo desconhecido." };
    var pid = String(o.quem || "");
    if (!papel.mestre && !podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
    var a = e.proc.relatorio[campo.id] || { texto: "", v: 0, por: "" };
    if (o.v !== undefined && Number(o.v) !== a.v) return { ok: false, conflito: true, motivo: campo.nome + ": outra pessoa editou este campo. Atualize e junte os textos." };
    e.proc.relatorio[campo.id] = { texto: texto(o.texto, 3000), v: a.v + 1, por: fichas[pid] ? nomeDe(fichas, pid) : "Mestre" };
    ev(s, "Relatório: " + campo.nome + " atualizado.");
  });

  /* ---------------------------------------------------------------
     TABELA POR RODADA: a sobrecarga do ambiente (Gamma p. 74)
     --------------------------------------------------------------- */
  OP("tabela", function (e, fichas, o, papel, rolar, s) {
    var t = e.proc.tabelas.filter(function (x) { return x.id === o.id; })[0];
    if (o.acao === "sobrecarga") {
      /* Tabela pronta de cada ambiente (Gamma p. 74), já ativa. */
      var am = K().SOBRECARGA_AMBIENTES[o.ambiente];
      if (!am) return { ok: false, motivo: "Escolha o ambiente." };
      e.proc.tabelas = e.proc.tabelas.filter(function (x) { return x.id !== "sobrecarga-gamma"; });
      e.proc.tabelas.push(normalizarTabela({ id: "sobrecarga-gamma", nome: "Sobrecarga mental — " + am.nome, linhas: am.linhas.map(function (l) { return { de: l.de, ate: l.ate || 999, pd: l.pd }; }), inicio: e.proc.rodada, ativa: true, fonte: "Gamma p. 74" }));
      ev(s, "Sobrecarga mental: ambiente " + am.nome.toLowerCase() + "."); log(e, "Sobrecarga mental ativa (" + am.nome.toLowerCase() + ").");
      return;
    }
    if (o.acao === "remover") { e.proc.tabelas = e.proc.tabelas.filter(function (x) { return x !== t; }); ev(s, "Tabela removida.", true); return; }
    if (!t) return { ok: false, motivo: "Tabela não encontrada." };
    if (o.acao === "ativar") { t.ativa = o.valor !== false; if (t.ativa && o.inicio !== undefined) t.inicio = inteiro(o.inicio, 0, 100000, e.proc.rodada); else if (t.ativa && o.agora) t.inicio = e.proc.rodada; }
    else if (o.acao === "suspender") t.suspensa = o.valor !== false;
    else if (o.acao === "isentar") { var r = String(inteiro(o.rodada, 0, 100000, e.proc.rodada)); t.isentos[r] = lista(t.isentos[r]).filter(function (p) { return p !== o.personagem; }); if (o.valor !== false) t.isentos[r].push(String(o.personagem)); }
    else return { ok: false, motivo: "Ação desconhecida." };
    log(e, t.nome + ": " + (t.ativa ? (t.suspensa ? "suspensa" : "ativa desde a rodada " + t.inicio) : "desligada") + ".");
    ev(s, t.nome + ": " + o.acao + ".");
  }, { mestre: true, semFicha: true });
  function linhaDaTabela(t, rodadaCena) {
    var n = rodadaCena - t.inicio + 1;
    return lista(t.linhas).filter(function (l) { return n >= l.de && n <= l.ate; })[0] || null;
  }
  function aplicarTabelas(e, fichas, r, rolar, s) {
    e.proc.tabelas.forEach(function (t) {
      if (!t.ativa || t.suspensa || t.aplicadas.indexOf(r) >= 0) return;
      var l = linhaDaTabela(t, r);
      t.aplicadas.push(r);
      if (!l) return;
      if (!l.pd) return;
      var isentos = lista(t.isentos[String(r)]);
      presentes(e, fichas).forEach(function (pid) {
        var b = bloco(fichas, pid);
        if (isentos.indexOf(pid) >= 0) { ev(s, nomeDe(fichas, pid) + ": isento de " + t.nome + " nesta rodada."); return; }
        var dn = rolarExpr(l.pd, rolar);
        if (!dn.total) return;
        M().aplicarDano(b, { valor: dn.total, tipo: "emocional", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " · " + t.nome + " (" + descreverRolagem(dn) + "): " + y.texto); log(e, nomeDe(fichas, pid) + " · " + t.nome + ": " + y.texto); });
      });
    });
  }

  /* ---------------------------------------------------------------
     ENCERRAR A RODADA (fora do combate) — e o que vem com ela
     --------------------------------------------------------------- */
  function fimDeRodadaComum(e, fichas, r, rolar, s) {
    aplicarTabelas(e, fichas, e.proc.rodada, rolar, s);
    /* Sustentar: novo teste para quem não soltou. */
    e.proc.desafios.filter(function (d) { return d.tipo === "sustentar" && d.dados.sustentador; }).forEach(function (d) {
      var pid = d.dados.sustentador, b = bloco(fichas, pid);
      if (!b) { d.dados.sustentador = ""; return; }
      d.dados.rodadas = inteiro(d.dados.rodadas, 0, 99, 0) + 1;
      var mt = M().montar(b, { pericia: d.config.pericia || "atletismo", dt: inteiro(d.config.dt, 0, 40, 7), rotulo: "Sustentar (fim da rodada " + r + ")", passos: [{ alvo: "pericia", n: -Math.min(4, d.dados.rodadas), fonte: "Cansaço (" + d.dados.rodadas + " rodada(s))" }] }, {});
      if (!mt.ok) return;
      var res = M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {});
      ME().registrarRolagem(e, pid, nomeDe(fichas, pid), mt.montagem, res, s);
      var passando = lista(d.dados.passando).filter(function (p) { return p.rodada === r; });
      if (res.sucesso) { ev(s, nomeDe(fichas, pid) + " segura " + d.nome + " (" + ME().descreverResultado(res) + ")."); hist(d, "Fim da rodada " + r + ": segura."); }
      else {
        d.dados.sustentador = ""; d.dados.rodadas = 0;
        var cons = obj(d.config.consequencia);
        ev(s, nomeDe(fichas, pid) + " não segura " + d.nome + " (" + ME().descreverResultado(res) + ")!");
        hist(d, "Fim da rodada " + r + ": soltou.");
        passando.forEach(function (p) {
          var bp = bloco(fichas, p.pid);
          var dn = rolarExpr(cons.dano || "1d4", rolar);
          if (bp && dn.total) M().aplicarDano(bp, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, p.pid) + " é esmagado(a) (" + descreverRolagem(dn) + "): " + y.texto); });
        });
      }
      log(e, d.nome + ": fim da rodada " + r + (res.sucesso ? " — segura." : " — soltou."));
    });
    perseguicaoFimDeRodada(e, fichas, r, rolar, s);
    esconderijoFimDeRodada(e, fichas, r, rolar, s);
  }
  OP("encerrarRodada", function (e, fichas, o, papel, rolar, s, ctx) {
    if (e.combate.ativo) return ME().OPERACOES.proximaRodada(e, fichas, o, papel, rolar, s, ctx);
    var r = e.proc.rodada;
    if (o.rodada !== undefined && o.rodada !== null && Number(o.rodada) !== r) return { ok: false, motivo: "A rodada " + o.rodada + " já foi encerrada." };
    if (e.proc.encerradas.indexOf(r) >= 0) return { ok: false, motivo: "A rodada " + r + " já foi encerrada." };
    fimDeRodadaComum(e, fichas, r, rolar, s);
    presentes(e, fichas).forEach(function (pid) { M().fimDeRodada(bloco(fichas, pid), r, rolar).forEach(function (y) { ev(s, nomeDe(fichas, pid) + ": " + y.texto); log(e, nomeDe(fichas, pid) + ": " + y.texto); }); });
    e.proc.encerradas.push(r);
    e.proc.rodada = r + 1;
    e.proc.encerradas = e.proc.encerradas.slice(-60);
    log(e, "Fim da rodada " + r + " da cena.");
    ev(s, "Rodada " + e.proc.rodada + ".");
  }, { mestre: true });
  /* Em combate: a mesa chama estes ganchos em proximaRodada. */
  ME().gancho("fimDeRodadaCombate", function (e, fichas, r, rolar, s) {
    if (!e.proc) return;
    /* Afogamento: perde o dano no fim de cada rodada (Beta pp. 32–33). */
    e.proc.agarres.forEach(function (a) {
      if (a.soltouEm === r) return;
      var pa = ME().participante(e, a.vitima), b = pa ? ME().blocoDoAtor(e, fichas, pa) : null;
      if (!b) return;
      var dn = rolarExpr(a.dano, rolar);
      M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: true }).forEach(function (y) { ev(s, pa.nome + " está sendo afogado(a) (" + descreverRolagem(dn) + "): " + y.texto); log(e, pa.nome + " (afogando): " + y.texto); });
    });
    e.proc.agarres = e.proc.agarres.filter(function (a) { var por_ = ME().participante(e, a.por); return a.soltouEm !== r && por_ && !ME().foraDeCombate(ME().blocoDoAtor(e, fichas, por_)); });
    fimDeRodadaComum(e, fichas, r, rolar, s);
    /* A rodada de combate também é uma rodada da cena (tabelas). */
    if (e.proc.encerradas.indexOf(e.proc.rodada) < 0) e.proc.encerradas.push(e.proc.rodada);
    e.proc.rodada++;
    e.proc.encerradas = e.proc.encerradas.slice(-60);
  });
  ME().gancho("inicioDeRodadaCombate", function (e, fichas, r, rolar, s) {
    if (!e.proc) return;
    avancarEtapa(e, fichas, r, rolar, s);
    ondasNoInicio(e, fichas, r, rolar, s);
    tributoNoInicio(e, fichas, r, rolar, s);
  });
  ME().gancho("novaCena", function (e) {
    if (!e.proc) return;
    e.proc.rodada = 1; e.proc.encerradas = []; e.proc.agarres = []; e.proc.tributos = [];
    e.proc.perseguicao = null; e.proc.esconderijo = null;
    encerrarEncontro(e);
  });
  ME().gancho("aoDano", function (e, fichas, alvoPa, b, x, s) {
    if (!e.proc || !x.ator || !x.valor) return;
    /* Atordoar: perde a próxima ação. */
    if (x.atordoa && b && M().pontos(b, "pv") > 0) { b.estado.perdeAcao = 2; ev(s, alvoPa.nome + " fica atordoado(a) por 1 rodada."); }
    /* Objeto destruído: o que ele prendia. */
    if (alvoPa && alvoPa.tipo === "npc" && b.recursos.pv.atual <= 0 && lista(alvoPa.aoDestruir).length && !alvoPa.destruido) {
      alvoPa.destruido = true;
      aoDestruir(e, fichas, alvoPa, s);
    }
  });
  function aoDestruir(e, fichas, pa, s) {
    pa.aoDestruir.forEach(function (efeito) {
      var m = /^(atordoar|tirarRd):(.+)$/.exec(efeito);
      if (!m) return;
      var alvos = e.combate.participantes.filter(function (p) { return p.ameaca === m[2] || p.id === m[2]; });
      if (m[1] === "atordoar") alvos.forEach(function (p) { if (p.bloco.estado.perdeAcao !== 2) { p.bloco.estado.perdeAcao = 2; ev(s, p.nome + " fica atordoado(a) por 1 rodada."); } });
      if (m[1] === "tirarRd") alvos.forEach(function (p) { p.rd = 0; ev(s, p.nome + " perde a redução de dano."); });
    });
    log(e, pa.nome + " foi destruído(a).");
  }

  /* ---------------------------------------------------------------
     AFOGAR e ESCAPAR (Beta p. 33)
     --------------------------------------------------------------- */
  ME().gancho("aoAtaque", function (e, fichas, d, at, alvo, rolar, s, momento, arma) {
    if (!e.proc) return false;
    if (momento === "acerto" && arma && lista(arma.efeitos).indexOf("afogar") >= 0) {
      var esp = lista(at.especiais).filter(function (x) { return x.motor && x.motor.tipo === "afogar"; })[0];
      e.proc.agarres = e.proc.agarres.filter(function (a) { return a.vitima !== alvo.id; });
      e.proc.agarres.push({ vitima: alvo.id, por: at.id, desde: e.combate.rodada, dano: esp && esp.motor.dano ? esp.motor.dano : [1, 6], soltouEm: 0 });
      ev(s, at.nome + " agarra " + alvo.nome + " e o(a) afoga: só pode tentar escapar; perde " + (esp && esp.motor.dano ? esp.motor.dano.join("d") : "1d6") + " PV no fim de cada rodada.");
      log(e, at.nome + " afoga " + alvo.nome + ".");
      return true;
    }
    if (momento === "escapar") {
      var ator = ME().participante(e, d.ator);
      var vitimaId = d.alvo && e.proc.agarres.some(function (a) { return a.vitima === d.alvo; }) ? d.alvo : d.ator;
      var ag = e.proc.agarres.filter(function (a) { return a.vitima === vitimaId; })[0];
      if (!ag) { ev(s, d.nome + ": ninguém está agarrado(a)."); return false; }
      var por_ = ME().participante(e, ag.por);
      var bPor = ME().blocoDoAtor(e, fichas, por_);
      if (!bPor) return false;
      var mt = M().montar(bPor, { pericia: "luta", tipo: "oposto", dt: null, rotulo: "Luta (segurar)" }, {});
      var rr = mt.ok ? M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {}) : { total: 0, critico: false, falhaCritica: true };
      if (mt.ok) ME().registrarRolagem(e, por_.id, por_.nome, mt.montagem, rr, s);
      var v = M().opor(d.resultado, rr, rolar);
      var vit = ME().participante(e, vitimaId);
      if (v === "a") { ag.soltouEm = e.combate.rodada; e.proc.agarres = e.proc.agarres.filter(function (a) { return a !== ag; }); e.proc.agarres.push(ag); ev(s, (ator.id === vitimaId ? ator.nome + " escapa" : ator.nome + " solta " + (vit ? vit.nome : "?")) + " de " + por_.nome + " (" + d.resultado.total + " × " + rr.total + "): sem o dano desta rodada."); }
      else ev(s, (ator.id === vitimaId ? ator.nome : ator.nome + " (ajudando)") + " não consegue soltar (" + d.resultado.total + " × " + rr.total + ").");
      return false;
    }
    return false;
  });
  ME().gancho("validarDeclaracao", function (e, fichas, pa, d) {
    if (!e.proc) return "";
    /* Ondas: quem chegou nesta rodada gasta a ação chegando. */
    if (pa.tipo === "npc" && pa.chegaEm && e.combate.rodada < pa.chegaEm) return pa.nome + " ainda está chegando (age a partir da rodada " + pa.chegaEm + ").";
    var ag = e.proc.agarres.filter(function (a) { return a.vitima === pa.id && a.soltouEm !== e.combate.rodada; })[0];
    if (ag && d.acao !== "escapar") return pa.nome + " está sendo afogado(a): só pode tentar escapar.";
    if (pa.tipo === "npc" && e.proc.agarres.some(function (a) { return a.por === pa.id && a.soltouEm !== e.combate.rodada; }) && d.acao !== "outra") return pa.nome + " está agarrando alguém e não faz outra coisa.";
    if (d.acao === "escapar" && !ag && !lista(e.combate.presos).some(function (a) { return a.vitima === pa.id || (d.alvo && a.vitima === d.alvo); }) && !(d.alvo && e.proc.agarres.some(function (a) { return a.vitima === d.alvo; }))) return "Escapar: escolha o aliado agarrado como alvo (ou ser você o agarrado).";
    return "";
  });
  ME().gancho("passosDeclaracao", function (e, fichas, pa, d) {
    var l = [];
    if (!e.proc) return l;
    if (d.acao === "escapar" && e.proc.agarres.some(function (a) { return a.vitima === pa.id; })) l.push({ n: -1, fonte: "Escapar sendo afogado (−1 passo)" });
    return l;
  });

  /* ---------------------------------------------------------------
     ENCONTROS: etapas, ondas, tributo, efeitos em grupo
     --------------------------------------------------------------- */
  /* O que cabe num combate (a mesa normaliza no mesmo limite). */
  var MAX_PARTICIPANTES = 30;
  function pcsNoCombate(e) { return e.combate.participantes.filter(function (p) { return p.tipo === "pc"; }); }
  function contagemDaOnda(cfg, n, numeroOnda) {
    var q = inteiro(cfg.quantidade, 1, 12, 1);
    return Math.max(1, Math.min(MAX_PARTICIPANTES, (cfg.contagem === "fixa" ? q : cfg.contagem === "metade" ? Math.floor(n / 2) : q * n) * (cfg.crescente ? numeroOnda : 1)));
  }
  /* As ondas contam da rodada em que a etapa começou (`desde`). */
  function rodadaDeOnda(cfg, r) {
    r = r - inteiro(cfg.desde, 0, 100000, 1) + 1;
    var primeira = inteiro(cfg.primeira, 0, 999, 2), intervalo = inteiro(cfg.intervalo, 1, 99, 2);
    return r >= primeira && (r - primeira) % intervalo === 0;
  }
  function adicionarOcorrencias(e, ameacaId, quantos, extra, s) {
    var am = ameacaId && typeof ameacaId === "object" ? ameacaId : A().porId(ameacaId);
    if (!am) return [];
    var ids = [], iguais = e.combate.participantes.filter(function (p) { return p.ameaca === am.id; });
    var ja = iguais.reduce(function (a, p) { var m = / (\d+)$/.exec(p.nome); return m ? Math.max(a, Number(m[1])) : a; }, iguais.length);
    for (var i = 0; i < quantos; i++) {
      var base = A().paraNpc(am.ordem2, am.nome + " " + (ja + i + 1));
      if (!base) break;
      var npc = ME().novoNpc(Object.assign({}, base, { ameaca: am.id }, extra || {}));
      if (npc) { e.combate.participantes.push(npc); ids.push(npc.id); }
    }
    return ids;
  }
  /* Quantas ocorrências cabem. Sem lugar, saem primeiro os caídos de ondas anteriores. */
  function vagasParaOnda(e, n, s) {
    var c = e.combate, sobra = c.participantes.length + n - MAX_PARTICIPANTES;
    if (sobra > 0) {
      var fora = c.participantes.filter(function (p) { return p.tipo === "npc" && p.onda && ME().foraDeCombate(p.bloco); }).slice(0, sobra).map(function (p) { return p.id; });
      c.participantes = c.participantes.filter(function (p) { return fora.indexOf(p.id) < 0; });
      c.declaracoes = c.declaracoes.filter(function (d) { return fora.indexOf(d.ator) < 0; });
    }
    var cabem = Math.max(0, Math.min(n, MAX_PARTICIPANTES - c.participantes.length));
    if (cabem < n) ev(s, "O combate comporta " + MAX_PARTICIPANTES + " participantes: " + (cabem ? "só " + cabem + " de " + n + " entram." : "ninguém mais entra até alguém sair."), true);
    return cabem;
  }
  function ondasNoInicio(e, fichas, r, rolar, s) {
    var en = e.proc.encontro;
    if (!en || !en.ativo || !en.ondas || en.ondas.paradas) return;
    var cfg = en.ondas;
    if (!rodadaDeOnda(cfg, r)) return;
    cfg.geradas = lista(cfg.geradas);
    if (cfg.maximo && cfg.geradas.length >= cfg.maximo) return;
    if (cfg.geradas.some(function (g) { return g.rodada === r; })) return;
    var numero = cfg.geradas.length + 1;
    var n = vagasParaOnda(e, contagemDaOnda(cfg, pcsNoCombate(e).length || 1, numero), s);
    if (!n) return;
    var am = ameacaDaOnda(en.config, cfg.ameaca);
    var ids = adicionarOcorrencias(e, am, n, { chegaEm: r + inteiro(cfg.chegada, 0, 9, 0), onda: numero }, s);
    cfg.geradas.push({ rodada: r, ids: ids, n: ids.length });
    ev(s, "Onda " + numero + ": " + ids.length + " " + (am || { nome: cfg.ameaca }).nome + "(s)" + (cfg.chegada ? " — agem a partir da rodada " + (r + cfg.chegada) : "") + ".");
    log(e, "Onda " + numero + " (" + ids.length + ").");
  }
  function tributoNoInicio(e, fichas, r, rolar, s) {
    e.combate.participantes.filter(function (p) { return p.tipo === "npc" && !ME().foraDeCombate(p.bloco); }).forEach(function (chefe) {
      lista(chefe.especiais).filter(function (x) { return x.motor.tipo === "tributo"; }).forEach(function (esp) {
        if (chefe.bloco.recursos.pv.atual > inteiro(esp.motor.limite, 0, 999, 20)) return;
        var chave = chefe.id + ":" + r;
        if (e.proc.tributos.indexOf(chave) >= 0) return;
        e.proc.tributos.push(chave);
        var lacaios = e.combate.participantes.filter(function (p) { return p.ameaca === esp.motor.ameaca && !ME().foraDeCombate(p.bloco) && (!p.chegaEm || p.chegaEm <= r); });
        if (!lacaios.length) return;
        var cura = lacaios.length * inteiro(esp.motor.cura, 0, 99, 10);
        e.combate.participantes = e.combate.participantes.filter(function (p) { return lacaios.indexOf(p) < 0; });
        chefe.bloco.recursos.pv.atual = Math.min(chefe.bloco.recursos.pv.max, chefe.bloco.recursos.pv.atual + cura);
        ev(s, esp.nome + ": " + lacaios.length + " " + lacaios[0].nome.replace(/\s\d+$/, "") + "(s) explodem em lodo — " + chefe.nome + " recupera " + cura + " PV.");
        log(e, esp.nome + ": " + chefe.nome + " +" + cura + " PV.");
      });
    });
  }
  function encerrarEncontro(e) { e.proc.encontro = null; }
  function etapaDoEncontro(en) { return lista(obj(en.config).etapas).filter(function (x) { return x.id === en.etapa; })[0] || null; }
  /* No começo da rodada: a etapa que cumpriu a condição passa para a seguinte. */
  function avancarEtapa(e, fichas, r, rolar, s) {
    var en = e.proc.encontro;
    if (!en || !en.ativo) return;
    var et = etapaDoEncontro(en), etapas = en.config.etapas;
    if (!et || et.avanco === "mestre") return;
    if (et.avanco === "rodadas" && r - en.etapaInicio < et.rodadas) return;
    if (et.avanco === "derrotados") {
      var inimigos = e.combate.participantes.filter(function (p) { return p.tipo === "npc" && !p.objeto; });
      if (inimigos.some(function (p) { return !ME().foraDeCombate(p.bloco); })) return;
      if (en.ondas && !en.ondas.paradas ? lista(en.ondas.geradas).length < Math.max(1, en.ondas.maximo) : !inimigos.length) return;
    }
    var proxima = etapas[etapas.indexOf(et) + 1];
    if (proxima) { en.etapa = proxima.id; iniciarEtapa(e, fichas, en, s, rolar); return; }
    encerrarEncontro(e);
    ev(s, "O encontro chegou ao fim: " + en.config.nome + "."); log(e, "Encontro encerrado: " + en.config.nome + ".");
  }
  OP("encontro", function (e, fichas, o, papel, rolar, s) {
    var en = e.proc.encontro;
    if (o.acao === "iniciar") {
      var pr = preparado(e, "encontro", o.preparado);
      if (!pr) return { ok: false, motivo: "Esse encontro já não está guardado." };
      if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes: as ondas entram nele." };
      if (en && en.ativo) return { ok: false, motivo: "Encerre o encontro em andamento antes de começar outro." };
      en = e.proc.encontro = { config: Object.assign({ proprio: true }, copiar(pr)), ativo: true, etapa: pr.etapas[0].id, ondas: null };
      log(e, "Encontro: " + pr.nome + ".", true); /* em jogo, só o nome da etapa é público */
      iniciarEtapa(e, fichas, en, s, rolar);
      return;
    }
    if (!en || !en.ativo || !e.combate.ativo) return { ok: false, motivo: "Não há encontro em andamento." };
    var cfg = obj(en.config);
    if (o.acao === "etapa" && !cfg.etapas.some(function (x) { return x.id === o.etapa; })) return { ok: false, motivo: "Essa etapa não existe neste encontro." };
    if (o.acao === "etapa") { en.etapa = texto(o.etapa, 40); iniciarEtapa(e, fichas, en, s, rolar); return; }
    if (o.acao === "ondas") { if (!en.ondas) return { ok: false, motivo: "Este encontro não tem ondas." }; en.ondas.paradas = o.valor === false; ev(s, en.ondas.paradas ? "Ondas paradas pelo Mestre." : "Ondas retomadas."); log(e, s.eventos[0].texto); return; }
    if (o.acao === "ondaAgora") {
      if (!en.ondas) return { ok: false, motivo: "Este encontro não tem ondas." };
      var numero = lista(en.ondas.geradas).length + 1;
      var cabem = vagasParaOnda(e, contagemDaOnda(en.ondas, pcsNoCombate(e).length || 1, numero), s);
      if (!cabem) return { ok: false, motivo: "O combate já está com " + MAX_PARTICIPANTES + " participantes: tire alguém antes." };
      var ids = adicionarOcorrencias(e, ameacaDaOnda(cfg, en.ondas.ameaca), cabem, { chegaEm: e.combate.rodada + inteiro(en.ondas.chegada, 0, 9, 0), onda: numero }, s);
      en.ondas.geradas.push({ rodada: e.combate.rodada, ids: ids, n: ids.length, manual: true });
      ev(s, "Onda " + numero + " (Mestre): " + ids.length + ".");
      return;
    }
    if (o.acao === "encerrar") { encerrarEncontro(e); ev(s, "Encontro encerrado."); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  }, { mestre: true });
  function iniciarEtapa(e, fichas, en, s, rolar) {
    var et = etapaDoEncontro(en);
    en.ondas = et.ondas ? Object.assign({ geradas: [], paradas: false }, copiar(et.ondas)) : null;
    en.etapaInicio = rodadaAtual(e);
    ev(s, "Etapa: " + et.nome + (et.avanco === "rodadas" ? " (" + et.rodadas + " rodada(s))" : "") + ".");
    log(e, "Encontro — " + et.nome + ".");
    if (et.texto) ev(s, et.texto, true);
    /* A primeira onda pode vir na própria rodada em que a etapa começa. */
    if (en.ondas) { en.ondas.desde = en.etapaInicio; ondasNoInicio(e, fichas, en.etapaInicio, rolar, s); }
  }
  /* Adicionar ocorrências de uma ameaça do catálogo (cada uma com PV e ações próprios). */
  OP("adicionarAmeaca", function (e, fichas, o, papel, rolar, s) {
    if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes." };
    /* Do catálogo (id) ou do Homebrew (a ficha nativa copiada na hora). */
    var am = o.ficha ? { id: "hb-" + texto(o.homebrewId || "homebrew", 40), nome: texto(o.nome, 80) || "Ameaça", ordem2: A().normalizar(o.ficha) } : A().porId(o.ameaca);
    if (!am) return { ok: false, motivo: "Ameaça não encontrada." };
    if (am.ordem2.semFicha) return { ok: false, motivo: am.nome + " não tem ficha nos arquivos (só efeitos)." };
    var extra = { oculto: o.oculto === true };
    if (o.rd !== undefined && o.rd !== null && o.rd !== "") extra.rd = inteiro(o.rd, 0, 99, 0);
    if (o.aoDestruir) extra.aoDestruir = lista(o.aoDestruir);
    var ids = adicionarOcorrencias(e, o.ficha ? am : am.id, inteiro(o.quantidade, 1, 20, 1), extra, s);
    ev(s, ids.length + " " + am.nome + "(s) no combate.", o.oculto === true);
  }, { mestre: true, semFicha: true });
  /* Um objeto de cena atacável, com PV e RD próprios. */
  OP("adicionarObjeto", function (e, fichas, o, papel, rolar, s) {
    if (!e.combate.ativo) return { ok: false, motivo: "Inicie o combate antes." };
    var npc = ME().novoNpc({ nome: texto(o.nome, 80) || "Objeto", pv: inteiro(o.pv, 1, 999, 5), rd: o.rd, objeto: true, aoDestruir: lista(o.aoDestruir), atributos: { fisico: 4, mente: 4, emocao: 4 }, pericias: { acrobacia: 4 }, ataques: [{ nome: "—", alcance: "corpo", dano: 0 }] });
    npc.armaduraAuto = false;
    e.combate.participantes.push(npc);
    ev(s, npc.nome + " pode ser atacado (PV " + npc.bloco.recursos.pv.max + (npc.rd ? ", RD " + npc.rd : "") + ").");
  }, { mestre: true, semFicha: true });

  /* Efeito em grupo: todos testam ao mesmo tempo (decisão: rola direto). */
  OP("efeitoEmGrupo", function (e, fichas, o, papel, rolar, s) {
    var pr = preparado(e, "efeito", o.efeito);
    if (!pr) return { ok: false, motivo: "Efeito não encontrado." };
    /* Atinge quem o Mestre marcou: ninguém marcado não vira todos. */
    var alvos = presentesEntre(fichas, lista(o.alvos).map(String));
    if (!alvos.length) return { ok: false, motivo: "Escolha quem o efeito atinge." };
    efeitoNosAlvos(e, fichas, motorDoEfeito(pr), alvos, lista(o.abrigo).map(String), rolar, s);
  }, { mestre: true });
  function efeitoNosAlvos(e, fichas, ef, alvos, abrigados, rolar, s) {
    var nomeEf = ef.nome || "Efeito";
    alvos.forEach(function (pid) {
      var b = bloco(fichas, pid), nome = nomeDe(fichas, pid);
      var res = null;
      if (ef.pericia) {
        var bonus = abrigados.indexOf(pid) >= 0 && ef.abrigo ? [{ faces: inteiro(ef.abrigo.bonus, 4, 12, 6), fonte: "Abrigo" }] : [];
        var mt = M().montar(b, { pericia: ef.pericia, dt: inteiro(ef.dt, 0, 40, 10), rotulo: nomeEf + " (" + K().nomeDaPericia(null, ef.pericia) + ")", bonus: bonus }, {});
        if (mt.ok) { res = M().resolver(mt.montagem, M().rolar(mt.montagem, rolar), {}); ME().registrarRolagem(e, pid, nome, mt.montagem, res, s); M().aposTeste(b, mt.montagem, res); }
      }
      var passou = res ? res.sucesso === true : false;
      var parte = passou ? obj(ef.sucesso) : obj(ef.falha);
      var exprDano = parte.dano || ef.dano;
      if (passou && abrigados.indexOf(pid) >= 0 && ef.abrigo && ef.abrigo.semDanoNoSucesso) exprDano = null;
      var linha = nome + " · " + nomeEf + (res ? ": " + ME().descreverResultado(res) : "");
      if (exprDano) {
        var dn = rolarExpr(exprDano, rolar);
        var valor = passou && parte.metade ? Math.floor(dn.total / 2) : dn.total;
        if (valor) { var tipo = (parte.danoTipo || ef.danoTipo) === "emocional" ? "emocional" : "fisico"; M().aplicarDano(b, { valor: valor, tipo: tipo, externo: true }).forEach(function (y) { linha += " — " + descreverRolagem(dn) + (passou && parte.metade ? " ÷ 2" : "") + ": " + y.texto; }); }
      } else if (passou && abrigados.indexOf(pid) >= 0) linha += " — abrigado(a), sem dano";
      [["pv", "fisico"], ["pd", "emocional"]].forEach(function (par) {
        if (!parte[par[0]]) return;
        var dz = rolarExpr(parte[par[0]], rolar);
        if (dz.total) M().aplicarDano(b, { valor: dz.total, tipo: par[1], externo: true }).forEach(function (y) { linha += " — " + descreverRolagem(dz) + " " + par[0].toUpperCase() + ": " + y.texto; });
      });
      if (parte.caido) { b.estado.caido = true; linha += " Fica caído(a)."; }
      if (parte.pavor) M().darPavor(b).forEach(function (y) { linha += " " + y.texto; });
      if (parte.perdeAcao) { b.estado.perdeAcao = 2; linha += " Perde a próxima rodada."; }
      ev(s, linha); log(e, linha);
    });
  }
  /* Ação especial de uma ocorrência (Investida Equina, Derrubar, Enxurrada…). */
  OP("acaoEspecial", function (e, fichas, o, papel, rolar, s, ctx) {
    var pa = ME().participante(e, o.ator);
    if (!pa || pa.tipo !== "npc") return { ok: false, motivo: "Escolha a ameaça." };
    var esp = lista(pa.especiais).filter(function (x) { return x.id === o.especial; })[0];
    if (!esp) return { ok: false, motivo: "Esta ocorrência não tem essa ação." };
    var mo = esp.motor;
    if (mo.tipo === "area") {
      if (mo.acoes === 2 && !o.concluir) {
        pa.preparando = { especial: esp.id, rodada: e.combate.rodada };
        ev(s, pa.nome + " começa " + esp.nome + "… (quem gastar a ação procurando abrigo agora recebe +d" + (mo.abrigo ? mo.abrigo.bonus : 6) + ").");
        log(e, pa.nome + " começa " + esp.nome + ".");
        return;
      }
      pa.preparando = null;
      var abrigados = e.combate.declaracoes.filter(function (d) { return d.acao === "abrigo" && d.rodada >= e.combate.rodada - 1; }).map(function (d) { var p = ME().participante(e, d.ator); return p ? p.personagemId : ""; }).filter(Boolean).concat(lista(o.abrigo).map(String));
      var atingidos = pcsNoCombate(e).map(function (p) { return p.personagemId; }).filter(function (pid) { return fichas[pid]; });
      efeitoNosAlvos(e, fichas, Object.assign({ nome: esp.nome }, mo), atingidos.length ? atingidos : presentes(e, fichas), abrigados, rolar, s);
      return;
    }
    if (mo.tipo === "oposto") {
      var alvo = ME().participante(e, o.alvo);
      if (!alvo) return { ok: false, motivo: "Escolha o alvo." };
      var bA = ME().blocoDoAtor(e, fichas, alvo);
      var mA = M().montar(pa.bloco, { pericia: mo.pericia, tipo: "oposto", dt: null, rotulo: esp.nome }, {});
      var mD = M().montar(bA, { pericia: mo.contra, tipo: "oposto", dt: null, rotulo: "Contra " + esp.nome, bonus: o.esquivou && mo.bonusSeEsquivou ? [{ faces: mo.bonusSeEsquivou, fonte: "Esquivou" }] : [] }, {});
      if (!mA.ok || !mD.ok) return { ok: false, motivo: (mA.motivo || mD.motivo) };
      var rA = M().resolver(mA.montagem, M().rolar(mA.montagem, rolar), {}), rD = M().resolver(mD.montagem, M().rolar(mD.montagem, rolar), {});
      ME().registrarRolagem(e, pa.id, pa.nome, mA.montagem, rA, s);
      ME().registrarRolagem(e, alvo.id, alvo.nome, mD.montagem, rD, s);
      var v = M().opor(rA, rD, rolar);
      var linha = pa.nome + " · " + esp.nome + " em " + alvo.nome + ": " + rA.total + " × " + rD.total;
      if (v === "a") {
        if (mo.dano !== null && mo.dano !== undefined) { var dn = M().dano(rA, { dano: mo.dano }, [], true); M().aplicarDano(bA, { valor: dn.valor, tipo: "fisico", externo: true }).forEach(function (y) { linha += " — " + dn.valor + " de dano: " + y.texto; }); }
        lista(mo.condicoes).forEach(function (c) { if (c === "caido") { bA.estado.caido = true; linha += " Caído(a)."; } if (c === "atordoado") { bA.estado.perdeAcao = 2; linha += " Atordoado(a) 1 rodada."; } });
      } else linha += " — " + alvo.nome + " resiste.";
      ev(s, linha); log(e, linha);
      e.combate.agiu[pa.id] = (e.combate.agiu[pa.id] || 0) + 1;
      return;
    }
    return { ok: false, motivo: "Esta ação é narrada pelo Mestre." };
  }, { mestre: true });

  /* ---------------------------------------------------------------
     PERSEGUIÇÃO (Gamma pp. 80–81)
     --------------------------------------------------------------- */
  function folegoInicial(b, cfg, vigor) {
    if (cfg.veiculo) return 0;
    if (R().condicao(b, "exausto")) return 0;
    return Math.max(0, Math.floor(vigor / 2) - (R().condicao(b, "fatigado") ? 2 : 0));
  }
  OP("perseguicao", function (e, fichas, o, papel, rolar, s) {
    if (o.acao === "encerrar") { if (e.proc.perseguicao) e.proc.perseguicao.ativa = false; ev(s, "Perseguição encerrada."); return; }
    if (o.acao !== "iniciar") return { ok: false, motivo: "Ação desconhecida." };
    if (!o.nova || typeof o.nova !== "object") return { ok: false, motivo: "Monte a perseguição antes de começar." };
    var cfg = perseguicaoGamma(o.nova);
    var p = { ativa: true, inicio: Math.max(1, e.proc.rodada), config: cfg, por: {}, aplicadas: [] };
    presentes(e, fichas).forEach(function (pid) {
      var vigor = periciaEsp(bloco(fichas, pid), "vigor");
      p.por[pid] = { pa: 0, folego: folegoInicial(bloco(fichas, pid), cfg, vigor.faces), esforcos: 0, rodadaAgiu: 0 };
    });
    e.proc.perseguicao = p;
    e.proc.rodada = p.inicio;
    ev(s, "Perseguição: " + inteiro(cfg.rodadas, 1, 20, 4) + " rodadas.");
    log(e, "Perseguição iniciada.");
  }, { mestre: true });
  /* Uma perseguição montada pelo Mestre (Gamma p. 80): quem corre, o
     terreno, as metas acumuladas de cada rodada e o que acontece a quem
     fica abaixo. */
  function perseguicaoGamma(x) {
    var c = obj(x), adv = obj(c.adversario), n = inteiro(c.rodadas, 1, 20, 4), por = inteiro(c.metaPorRodada, 0, 99, 5), metas = [];
    for (var i = 1; i <= n; i++) metas.push({ rodada: i, minimo: lista(c.metas)[i - 1] !== undefined && lista(c.metas)[i - 1] !== "" ? inteiro(c.metas[i - 1], 0, 999, por * i) : por * i });
    return {
      regra: "gamma", nome: texto(c.nome, 120), papel: c.papel === "cacadores" ? "cacadores" : "presas", rodadas: n, limiares: metas, dt: inteiro(c.dt, 0, 40, 10),
      pericia: texto(c.pericia, 40) || "atletismo", veiculo: c.veiculo === true, escala: ["rapidos", "lentos"].indexOf(c.escala) >= 0 ? c.escala : "igual",
      cortar: c.cortar !== false, falha: { dano: texto(obj(c.falha).dano, 12), tipo: obj(c.falha).tipo === "emocional" ? "emocional" : "fisico", texto: texto(obj(c.falha).texto, 200) },
      adversario: { nome: texto(adv.nome, 80) || "o adversário", fisico: R().faces(adv.fisico, 6), pericia: R().faces(adv.pericia, 6) },
    };
  }
  function metaDaRodada(p, r) {
    var l = lista(p.config.limiares).filter(function (x) { return x.rodada === r; })[0];
    return l ? Math.max(0, l.minimo - inteiro(p.reducao, 0, 9999, 0)) : null;
  }
  function rodadaDaPerseguicao(e) { var p = e.proc.perseguicao; return p ? e.proc.rodada - p.inicio + 1 : 0; }
  OP("perseguir", function (e, fichas, o, papel, rolar, s, ctx) {
    var p = e.proc.perseguicao;
    if (!p || !p.ativa) return { ok: false, motivo: "Não há perseguição." };
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, x = p.por[pid];
    if (!x) return { ok: false, motivo: "Você não está na perseguição." };
    var r = rodadaDaPerseguicao(e);
    if (x.rodadaAgiu === r) return { ok: false, motivo: "Uma ação por rodada." };
    if (x.carregadoEm === r && o.acao === "avancar") return { ok: false, motivo: "Carregado(a) nesta rodada: não avança por si." };
    var cfg = p.config;
    var acao = String(o.acao || "avancar");
    if (acao === "recuperar") { x.folego += 2; x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " recupera o fôlego (+2 dados)."); return; }
    if (acao === "outra") { x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " faz outra coisa e não avança nesta rodada."); return; }
    if (acao === "consertar") { if (!x.avariado) return { ok: false, motivo: "Nada a consertar." }; x.avariado = 0; x.rodadaAgiu = r; ev(s, nomeDe(fichas, pid) + " conserta o veículo (ou deixa a montaria descansar)."); return; }
    if (acao === "atrapalhar") {
      if (p.atrapalhada) return { ok: false, motivo: "Atrapalhar já deu certo nesta cena." };
      if (!R().pericia(ag.b, o.pericia || "atletismo")) return { ok: false, motivo: "Escolha a perícia." };
      var rt = ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: texto(o.pericia, 60) || "atletismo", tipo: "oposto", dt: null, rotulo: "Atrapalhar (perseguição)" }), contexto: { proc: { tipo: "perseguicao", acao: "atrapalhar", rodada: r } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
      if (rt && rt.ok === false) return rt;
      x.rodadaAgiu = r;
      return rt;
    }
    if (!(acao === "avancar" || acao === "carregar" || (acao === "cortar" && cfg.cortar) || (acao === "sabotar" && cfg.papel === "presas"))) return { ok: false, motivo: acao === "cortar" ? "Não há como cortar caminho aqui." : "Ação desconhecida." };
    var pericia = texto(o.pericia, 40) || cfg.pericia || "atletismo";
    var alvo = null;
    if (acao === "carregar") {
      alvo = String(o.alvo || "");
      var y = p.por[alvo];
      if (!y || alvo === pid) return { ok: false, motivo: "Escolha quem carregar." };
    }
    if (acao === "sabotar") {
      alvo = String(o.alvo || "");
      if (!p.por[alvo] || alvo === pid) return { ok: false, motivo: "Escolha quem sabotar." };
    }
    var folego = inteiro(o.folego, 0, x.folego, 0);
    var bonus = []; for (var i = 0; i < folego; i++) bonus.push({ faces: 6, fonte: "Fôlego" });
    var passos = [];
    if (o.esforco) passos.push({ alvo: "pericia", n: 1, fonte: "Esforço extra" });
    if (acao === "carregar") passos.push({ alvo: "pericia", n: -1, fonte: "Carregando outro" });
    if (acao === "cortar") passos.push({ alvo: "pericia", n: -2, fonte: "Cortar caminho" });
    if (acao === "sabotar") passos.push({ alvo: "pericia", n: -1, fonte: "Sabotando" });
    if (cfg.escala !== "igual") passos.push({ alvo: "pericia", n: cfg.escala === "rapidos" ? 2 : -2, fonte: "Escala de velocidade" });
    if (x.avariado && r > x.avariado) passos.push({ alvo: "pericia", n: -2, fonte: "Veículo avariado" });
    if (x.sabotado === r) passos.push({ alvo: "pericia", n: -2, fonte: "Sabotado(a)" });
    var r0 = ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: pericia, dt: inteiro(cfg.dt, 0, 40, 10), rotulo: (acao === "carregar" ? "Carregar " + nomeDe(fichas, alvo) : acao === "cortar" ? "Cortar caminho" : acao === "sabotar" ? "Avançar sabotando " + nomeDe(fichas, alvo) : "Avançar") + " (perseguição, rodada " + r + ")", bonus: bonus, passos: passos }), contexto: { proc: { tipo: "perseguicao", acao: acao, alvo: alvo, esforco: !!o.esforco, folego: folego, pericia: pericia, rodada: r } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    if (r0 && r0.ok === false) return r0;
    x.folego -= folego;
    x.rodadaAgiu = r;
    return r0;
  });
  function concluirAvanco(e, fichas, t, res, s, rolar, cx) {
    var p = e.proc.perseguicao;
    if (!p) return;
    var pid = t.quem, x = p.por[pid], b = bloco(fichas, pid);
    if (!x) return;
    if (cx.acao === "atrapalhar") {
      var adv = obj(p.config.adversario), ds = [rolar(R().faces(adv.fisico, 6)), rolar(R().faces(adv.pericia, 6))];
      var rAdv = M().resolver({ dados: [{ faces: R().faces(adv.fisico, 6), fonte: "Físico", tipo: "atributo" }, { faces: R().faces(adv.pericia, 6), fonte: "Atletismo ou Acrobacia", tipo: "pericia" }], dt: null, modificador: 0, criticoMin: 6 }, { faces: ds, pavor: 0 }, {});
      var venceu = M().opor(res, rAdv, rolar) === "a";
      if (venceu) { p.reducao = inteiro(p.reducao, 0, 9999, 0) + res.rb; p.atrapalhada = true; }
      ev(s, t.nome + " atrapalha " + adv.nome + " (" + res.total + " × " + rAdv.total + "): " + (venceu ? "as metas caem " + res.rb + "." : "não funciona.")); log(e, s.eventos[s.eventos.length - 1].texto);
      return;
    }
    if (cx.esforco && p.config.veiculo) {
      if (res.dados.some(function (d) { return d.valor <= 2; })) { x.avariado = cx.rodada; ev(s, t.nome + ": o esforço estraga o veículo (ou cansa a montaria) — −2 passos a partir da próxima rodada, até consertar."); }
    } else if (cx.esforco) {
      x.esforcos++;
      var dn = rolarExpr(x.esforcos + "d4", rolar);
      M().aplicarDano(b, { valor: dn.total, tipo: "fisico", externo: false }).forEach(function (y) { ev(s, t.nome + " · esforço extra (" + descreverRolagem(dn) + "): " + y.texto); });
    }
    var ganho = res.sucesso ? (cx.acao === "cortar" ? res.duasMaiores : M().pontuacao(res)) : res.rb;
    if (cx.acao === "sabotar" && cx.alvo && fichas[cx.alvo]) {
      var bv = bloco(fichas, cx.alvo), pf = ["luta", "acrobacia"].map(function (k) { return { k: k, f: periciaEsp(bv, k).faces }; }).sort(function (a, c) { return c.f - a.f; })[0].k;
      var m1 = M().montar(b, { pericia: "luta", tipo: "oposto", dt: null, rotulo: "Sabotar" }, {}), m2 = M().montar(bv, { pericia: pf, tipo: "oposto", dt: null, rotulo: "Resistir à sabotagem" }, {});
      if (m1.ok && m2.ok) {
        var s1 = M().resolver(m1.montagem, M().rolar(m1.montagem, rolar), {}), s2 = M().resolver(m2.montagem, M().rolar(m2.montagem, rolar), {});
        ME().registrarRolagem(e, pid, t.nome, m1.montagem, s1, s); ME().registrarRolagem(e, cx.alvo, nomeDe(fichas, cx.alvo), m2.montagem, s2, s);
        var sab = M().opor(s1, s2, rolar) === "a", jaFoi = p.por[cx.alvo].rodadaAgiu === cx.rodada;
        if (sab && !jaFoi) p.por[cx.alvo].sabotado = cx.rodada;
        ev(s, t.nome + " sabota " + nomeDe(fichas, cx.alvo) + " (" + s1.total + " × " + s2.total + "): " + (!sab ? "não consegue." : jaFoi ? "consegue, mas o alvo já tinha avançado." : "−2 passos no teste do alvo nesta rodada."));
      }
    }
    if (cx.acao === "carregar" && cx.alvo && p.por[cx.alvo]) {
      var y = p.por[cx.alvo];
      if (y.pa < x.pa) x.pa = y.pa;
      x.pa += ganho;
      if (x.pa > y.pa) y.pa = x.pa;
      y.carregadoEm = cx.rodada;
      ev(s, t.nome + " carrega " + nomeDe(fichas, cx.alvo) + ": os dois com " + x.pa + " PA.");
    } else { x.pa += ganho; ev(s, t.nome + " avança " + ganho + " (" + (res.sucesso ? "sucesso: " + (res.critico || cx.acao === "cortar" ? "duas maiores" : "RA") : "falha: RB") + ") → " + x.pa + " PA."); }
    log(e, t.nome + ": " + x.pa + " PA na perseguição.");
  }
  function perseguicaoFimDeRodada(e, fichas, rCena, rolar, s) {
    var p = e.proc.perseguicao;
    if (!p || !p.ativa) return;
    var r = rCena - p.inicio + 1;
    if (p.aplicadas.indexOf(r) >= 0) return;
    p.aplicadas.push(r);
    var cfg = p.config;
    var lim = lista(cfg.limiares).filter(function (l) { return l.rodada === r; })[0];
    if (lim) {
      var meta = metaDaRodada(p, r), fa = obj(cfg.falha), nomeAdv = obj(cfg.adversario).nome;
      Object.keys(p.por).forEach(function (pid) {
        var x = p.por[pid], bp = bloco(fichas, pid);
        if (!bp) return;
        if (x.pa >= meta) { ev(s, nomeDe(fichas, pid) + " cumpre a meta da rodada (" + x.pa + "/" + meta + ")."); return; }
        var ln = nomeDe(fichas, pid) + " fica abaixo da meta (" + x.pa + "/" + meta + ")";
        ln += cfg.papel === "cacadores" ? ": " + nomeAdv + " ganha distância." : ": " + nomeAdv + " o(a) alcança.";
        if (fa.texto) ln += " " + fa.texto;
        ev(s, ln); log(e, ln);
        var dn = rolarExpr(fa.dano || "0", rolar);
        if (dn.total) M().aplicarDano(bp, { valor: dn.total, tipo: fa.tipo, externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " (" + descreverRolagem(dn) + "): " + y.texto); });
      });
    }
    if (r >= inteiro(cfg.rodadas, 1, 20, 4)) {
      p.ativa = false;
      ev(s, "Fim da perseguição.");
      log(e, "Fim da perseguição.");
    }
  }
  /* ---------------------------------------------------------------
     ESCONDERIJO (Gamma pp. 70–72): quem procura rola a própria Percepção
     --------------------------------------------------------------- */
  OP("esconderijo", function (e, fichas, o, papel, rolar, s) {
    if (o.acao === "iniciar") {
      var alg = obj(o.algoz), meta = inteiro(o.rodadas, 0, 50, 0);
      e.proc.esconderijo = {
        ativo: true, por: {}, distrair: 0, rolagens: [],
        algoz: { nome: texto(alg.nome, 80) || "o algoz", percepcao: R().faces(alg.percepcao, 6), mente: R().faces(alg.mente, 6), intuicao: R().faces(alg.intuicao, 6), presenca: texto(alg.presenca, 12) },
        meta: o.semMeta === true ? 0 : meta || rolar(4) + rolar(4), inicio: rodadaAtual(e),
      };
      if (!e.combate.ativo) e.cena.tipo = "furtividade";
      ev(s, "Objetivo: " + (e.proc.esconderijo.meta ? e.proc.esconderijo.meta + " rodada(s) sem ninguém ser encontrado." : "definido pelo Mestre."), true);
      (lista(o.personagens).length ? lista(o.personagens).map(String).filter(function (p) { return fichas[p]; }) : presentes(e, fichas)).forEach(function (pid) { e.proc.esconderijo.por[pid] = { dados: [], inicial: false, descoberto: false, chegou: false, parado: false, esconderUsos: 0, sopro: false }; });
      ev(s, "Furtividade: cada personagem faz o teste de esconderijo.");
      log(e, "Esconderijo iniciado.");
      return;
    }
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return { ok: false, motivo: "Não há cena de furtividade." };
    if (o.acao === "criaturas") return faseDasCriaturas(e, fichas, h, o, rolar, s);
    if (o.acao === "chegou") { var x = h.por[o.personagem]; if (!x) return { ok: false, motivo: "Quem?" }; x.chegou = o.valor !== false; ev(s, nomeDe(fichas, o.personagem) + (x.chegou ? " chegou em segurança." : " ainda não chegou.")); return; }
    if (o.acao === "encerrar") { h.ativo = false; ev(s, "Cena de furtividade encerrada."); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  }, { mestre: true });
  function maiorDado(x) { return lista(x.dados).reduce(function (m, d) { return Math.max(m, d.faces); }, 0); }
  function descartarIguais(h, pid, valores, fichas, s, motivo) {
    var x = h.por[pid];
    if (!x || x.chegou || x.parado) return 0;
    var antes = x.dados.length;
    x.dados = x.dados.filter(function (d) { return valores.indexOf(d.valor) < 0; });
    var perdeu = antes - x.dados.length;
    if (perdeu) ev(s, nomeDe(fichas, pid) + " perde " + perdeu + " dado(s) de esconderijo (" + motivo + ").");
    if (antes && !x.dados.length && !x.descoberto) { x.descoberto = true; ev(s, nomeDe(fichas, pid) + " foi encontrado(a)" + " por " + h.algoz.nome + "!"); }
    return perdeu;
  }
  function faseDasCriaturas(e, fichas, h, o, rolar, s) {
    var r = rodadaAtual(e);
    if (lista(h.rolagens).some(function (x) { return x.rodada === r; }) && !o.repetir) return { ok: false, motivo: "Já houve procura nesta rodada." };
    var d10 = o.d10 ? inteiro(o.d10, 1, 10, 10) : rolar(10);
    var linha = K().ALGOZ[d10], quemP = h.algoz.nome.charAt(0).toUpperCase() + h.algoz.nome.slice(1);
    function rolarAlgoz(q) { var fc = R().passoDado(h.algoz.percepcao, q.passos, false), l = []; for (var i = 0; i < q.n; i++) l.push(rolar(fc)); return { rotulo: q.n + "d" + fc, vs: l }; }
    var reg = { rodada: r, d10: d10, valores: [] };
    h.rolagens = lista(h.rolagens).concat([reg]).slice(-20);
    ev(s, "Fase do algoz: d10 = " + d10 + " — " + linha.texto);
    var alvos = Object.keys(h.por).filter(function (pid) { var x = h.por[pid]; return !x.chegou && !x.parado && fichas[pid]; });
    if (linha.tipo === "numeros") {
      var nums = lista(o.numeros).map(function (n) { return inteiro(n, 1, 20, 1); }).slice(0, 2);
      if (nums.length < 2) { reg.pendente = "numeros"; ev(s, "O Mestre escolhe dois números.", true); return; }
      reg.valores = nums;
      alvos.forEach(function (pid) { descartarIguais(h, pid, nums, fichas, s, "números " + nums.join(" e ")); });
    }
    if (linha.tipo === "sopro") {
      var quem = sortear(alvos, rolar);
      if (quem) { h.por[quem].sopro = true; reg.alvo = quem; ev(s, "Sopro na nuca: " + nomeDe(fichas, quem) + " — ficar parado (" + (h.algoz.presenca || "2d6") + " PD) ou sair de perto (fica só um dado)?"); }
    }
    if (linha.tipo === "todos") {
      var vals = rolarAlgoz(linha).vs;
      reg.valores = vals;
      ev(s, quemP + " rola: " + vals.join(", ") + ".");
      alvos.forEach(function (pid) { descartarIguais(h, pid, vals, fichas, s, "procurados: " + vals.join(", ")); });
    }
    if (linha.tipo === "um") {
      var alvo = sortear(alvos, rolar);
      if (alvo) {
        var mx = maiorDado(h.por[alvo]);
        var par2 = mx >= 12 ? linha.porMaior[12] : mx >= 10 ? linha.porMaior[10] : linha.porMaior[0];
        var ra2 = rolarAlgoz(par2), vs = ra2.vs;
        reg.valores = vs; reg.alvo = alvo;
        ev(s, quemP + " procura " + nomeDe(fichas, alvo) + ": " + ra2.rotulo + " = " + vs.join(", ") + ".");
        descartarIguais(h, alvo, vs, fichas, s, "procurado(a)");
      }
    }
    log(e, "Fase do algoz (d10 " + d10 + ")" + (reg.valores.length ? ": " + reg.valores.join(", ") : "") + ".");
  }
  OP("esconder", function (e, fichas, o, papel, rolar, s, ctx) {
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return { ok: false, motivo: "Não há cena de furtividade." };
    var ag = exigirAgente(fichas, papel, o); if (!ag.ok) return ag;
    var pid = ag.pid, x = h.por[pid], b = ag.b;
    if (!x) return { ok: false, motivo: "Você não está nesta cena." };
    var acao = String(o.acao || "");
    var cfgE = K().DESAFIOS.esconderijo;
    if (acao === "inicial") {
      if (x.inicial) return { ok: false, motivo: "O teste de esconderijo já foi feito." };
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: texto(o.pericia, 40) || cfgE.pericia, semDt: true, dt: null, rotulo: "Teste de esconderijo", passos: lista(obj(o.pedido).passos).concat(o.mesmoLugar === true ? [{ alvo: "pericia", n: -1, fonte: "Mesmo esconderijo" }] : []) }), contexto: { proc: { tipo: "esconderijo", acao: "inicial" } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "esconderSe") {
      var dt = cfgE.esconderDt + cfgE.passoDt * x.esconderUsos;
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "furtividade", dt: dt, rotulo: "Esconder-se (DT " + dt + ")" }), contexto: { proc: { tipo: "esconderijo", acao: "esconderSe", dado: o.dado } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "distrair") {
      var para = o.para && h.por[o.para] ? String(o.para) : pid;
      return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: Object.assign({}, obj(o.pedido), { pericia: "enganacao", tipo: "oposto", dt: null, rotulo: "Distrair " + h.algoz.nome }), contexto: { proc: { tipo: "esconderijo", acao: "distrair", para: para, dado: o.dado } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
    }
    if (acao === "discreta") {
      if (!b.efeitos.some(function (f) { return f.fonte === "Ação discreta"; })) b.efeitos.push({ id: id(), tipo: "passoTodos", alvo: "", n: -1, faces: 0, expira: "rodada", fonte: "Ação discreta", d20: false });
      ev(s, nomeDe(fichas, pid) + " age com discrição: −1 passo em todos os testes nesta rodada.");
      return;
    }
    if (acao === "chamativa") {
      if (!x.dados.length) return { ok: false, motivo: "Sem dados de esconderijo." };
      x.dados.splice(inteiro(o.dado, 0, x.dados.length - 1, 0), 1);
      if (!x.dados.length) { x.descoberto = true; ev(s, nomeDe(fichas, pid) + " foi encontrado(a)!"); }
      ev(s, nomeDe(fichas, pid) + " faz algo chamativo e descarta um dado de esconderijo.");
      return;
    }
    if (acao === "sopro") {
      if (!x.sopro) return { ok: false, motivo: "Ninguém está perto de você." };
      x.sopro = false;
      if (o.escolha === "parado") { var dn = rolarExpr(h.algoz.presenca || "2d6", rolar); M().aplicarDano(b, { valor: dn.total, tipo: "emocional", externo: true }).forEach(function (y) { ev(s, nomeDe(fichas, pid) + " fica imóvel (" + descreverRolagem(dn) + "): " + y.texto); }); }
      else { var fica = x.dados.length > 1 ? [x.dados[inteiro(o.dado, 0, x.dados.length - 1, 0)]] : []; x.dados = fica; if (!fica.length) x.descoberto = true; ev(s, nomeDe(fichas, pid) + (fica.length ? " sai de perto e fica com um dado de esconderijo (" + fica[0].valor + ")." : " sai de perto e é encontrado(a)!")); }
      return;
    }
    if (acao === "parar") { x.parado = o.valor !== false; ev(s, nomeDe(fichas, pid) + (x.parado ? " fica parado(a) em segurança (não age, não perde dados)." : " volta a agir.")); return; }
    return { ok: false, motivo: "Ação desconhecida." };
  });
  function concluirEsconderijo(e, fichas, t, res, s, rolar, cx) {
    var h = e.proc.esconderijo;
    if (!h) return;
    var x = h.por[t.quem];
    if (!x) return;
    var vivos = res.dados.filter(function (d) { return !d.anulado; });
    if (cx.acao === "inicial") {
      x.dados = vivos.map(function (d) { return { faces: d.faces, valor: d.valor }; });
      if (res.critico) { var mx = vivos.reduce(function (m, d) { return Math.max(m, d.faces); }, 4); var v = rolar(mx); x.dados.push({ faces: mx, valor: v }); ev(s, t.nome + ": crítico — um d" + mx + " extra (" + v + ")."); }
      x.inicial = true; x.descoberto = !x.dados.length;
      ev(s, t.nome + " se esconde com " + x.dados.length + " dado(s): " + x.dados.map(function (d) { return "d" + d.faces + "=" + d.valor; }).join(", ") + ".");
      return;
    }
    var i = inteiro(cx.dado, 0, Math.max(0, vivos.length - 1), 0);
    var escolhido = vivos.slice().sort(function (a, b) { return b.valor - a.valor; })[i] || vivos[0];
    if (cx.acao === "esconderSe") {
      x.esconderUsos++;
      if (res.sucesso && escolhido) { x.dados.push({ faces: escolhido.faces, valor: escolhido.valor }); x.descoberto = false; ev(s, t.nome + " se esconde melhor: +d" + escolhido.faces + " (" + escolhido.valor + ")."); }
      else { ev(s, t.nome + " não consegue se esconder melhor."); perderUm(h, t.quem, t.nome, s); }
    }
    if (cx.acao === "distrair") {
      h.distrair++;
      var al = h.por[cx.para] || x;
      /* Oposto à Intuição do algoz; cada distração anterior soma +3. */
      var a1 = rolar(h.algoz.mente), a2 = rolar(h.algoz.intuicao), extra = K().DESAFIOS.esconderijo.passoDt * (h.distrair - 1);
      var rAl = M().resolver({ dados: [{ faces: h.algoz.mente, fonte: "Mente", tipo: "atributo" }, { faces: h.algoz.intuicao, fonte: "Intuição", tipo: "pericia" }], dt: null, modificador: extra, criticoMin: 6 }, { faces: [a1, a2], pavor: 0 }, {});
      var passou = M().opor(res, rAl, rolar) === "a";
      ev(s, t.nome + " distrai " + h.algoz.nome + ": " + res.total + " × " + rAl.total + (extra ? " (com +" + extra + ")" : "") + ".");
      if (passou && escolhido) { al.dados.push({ faces: escolhido.faces, valor: escolhido.valor }); al.descoberto = false; ev(s, t.nome + " engana quem procura: " + nomeDe(fichas, cx.para) + " ganha d" + escolhido.faces + " (" + escolhido.valor + ")."); }
      else { ev(s, t.nome + " não engana ninguém."); perderUm(h, t.quem, t.nome, s); }
    }
  }
  /* Falhar custa um dado de esconderijo (o menor). */
  function perderUm(h, pid, nome, s) {
    var x = h.por[pid];
    if (!x || !x.dados.length) return;
    x.dados = x.dados.slice().sort(function (a, b) { return b.faces - a.faces; }).slice(0, -1);
    ev(s, nome + " descarta um dado de esconderijo.");
    if (!x.dados.length) { x.descoberto = true; ev(s, nome + " foi encontrado(a)!"); }
  }
  function esconderijoFimDeRodada(e, fichas, r, rolar, s) {
    var h = e.proc.esconderijo;
    if (!h || !h.ativo) return;
    h.danos = lista(h.danos);
    if (h.danos.indexOf(r) >= 0) return;
    h.danos.push(r);
    var feitas = r - inteiro(h.inicio, 0, 100000, r) + 1;
    if (h.meta && feitas >= h.meta) { h.ativo = false; ev(s, "Fim da cena de furtividade: " + h.algoz.nome + " desiste. " + (Object.keys(h.por).some(function (q) { return h.por[q].descoberto; }) ? "Houve quem fosse encontrado." : "Ninguém foi encontrado.")); log(e, "Fim da cena de furtividade."); }
  }

  /* ---------------------------------------------------------------
     A VISTA DO JOGADOR
     --------------------------------------------------------------- */
  function vistaDesafio(d, e, meus) {
    var v = { id: d.id, tipo: d.tipo, nome: d.nome, ponto: d.ponto, estado: d.estado, historico: d.historico.slice(-8) };
    var cf = d.config;
    var pub = {};
    ["dados", "faces", "max", "dt", "pa", "pericia", "meta", "sucessos", "necessarias", "porRodada", "custoPv", "seguranca", "descendo", "pergunta", "modo", "ordenado"].forEach(function (k) { if (cf[k] !== undefined) pub[k] = cf[k]; });
    if (cf.modos) pub.modos = cf.modos;
    if (cf.perguntas) pub.perguntas = cf.perguntas;
    if (cf.opcoes) pub.opcoes = cf.opcoes;
    if (cf.faces && d.tipo === "laboratorio") { pub.faces = cf.faces; }
    if (d.tipo === "laboratorio") v.dados = { quem: d.dados.quem, valores: d.dados.valores, rerrolagens: d.dados.rerrolagens };
    if (d.tipo === "destrancar") v.dados = { total: d.dados.total || 0 };
    if (d.tipo === "resposta") v.dados = { erros: d.dados.erros || 0, ate: respostaTravadaAte(e, d) };
    if (d.tipo === "arrombar") v.dados = { pa: d.dados.pa || 0 };
    if (d.tipo === "sustentar") v.dados = { sustentador: d.dados.sustentador || "", rodadas: d.dados.rodadas || 0 };
    v.config = pub;
    v.por = {};
    meus.forEach(function (pid) { if (d.por[pid]) { var x = copiar(d.por[pid]); v.por[pid] = x; } });
    return v;
  }
  ME().gancho("vista", function (v, e, papel, ctx) {
    if (!e.proc) return;
    var meus = lista(papel.pode);
    var p = e.proc;
    var vp = { versao: p.versao, rodada: p.rodada };
    /* Um desafio de um ponto ainda oculto também fica oculto. */
    function pontoVisivel(pid_) { if (!pid_) return true; var pt = e.investigacao.pontos.filter(function (x) { return x.id === pid_; })[0]; return !pt || pt.revelado === true; }
    vp.desafios = p.desafios.filter(function (d) { return (d.publico && pontoVisivel(d.ponto)) || (d.tipo === "laboratorio" && meus.indexOf(d.dados.quem) >= 0); }).map(function (d) { return vistaDesafio(d, e, meus); });
    vp.grupo = p.grupo.map(function (d) { return ME().pistaParaJogador(e, d, ctx); });
    vp.ferramentas = { posse: copiar(p.ferramentas.posse), cargas: copiar(p.ferramentas.cargas), disponiveis: p.ferramentas.disponiveis.slice() };
    vp.compendium = { portador: p.compendium.portador, permitidos: p.compendium.permitidos.slice(), acesso: meus.some(function (pid) { return p.compendium.portador === pid || p.compendium.permitidos.indexOf(pid) >= 0; }) };
    vp.tabelas = p.tabelas.filter(function (t) { return t.ativa; }).map(function (t) { return { id: t.id, nome: t.nome, suspensa: t.suspensa, rodadaNaTabela: p.rodada - t.inicio + 1, linhaAtual: copiar(linhaDaTabela(t, p.rodada)) }; });
    vp.agarres = p.agarres.map(function (a) { return { vitima: a.vitima, por: ME().participante(e, a.por) && !ME().participante(e, a.por).oculto ? a.por : "" }; });
    if (p.perseguicao) { var pe = copiar(p.perseguicao), pc = pe.config; vp.perseguicao = { ativa: pe.ativa, rodada: rodadaDaPerseguicao(e), rodadas: pc.rodadas, limiares: pc.limiares, por: pe.por, papel: pc.papel, cortar: !!pc.cortar, veiculo: !!pc.veiculo, dt: pc.dt, pericia: pc.pericia, reducao: pe.reducao || 0, atrapalhada: !!pe.atrapalhada, adversario: obj(pc.adversario).nome || "", nome: pc.nome || "" }; }
    if (p.esconderijo) { var h = p.esconderijo; vp.esconderijo = { ativo: h.ativo, distrair: h.distrair, por: {}, algoz: h.algoz.nome }; Object.keys(h.por).forEach(function (pid) { var x = h.por[pid]; vp.esconderijo.por[pid] = meus.indexOf(pid) >= 0 ? copiar(x) : { quantos: x.dados.length, descoberto: x.descoberto, chegou: x.chegou, parado: x.parado }; }); vp.esconderijo.ultima = lista(h.rolagens).slice(-1).map(function (x) { return { rodada: x.rodada, d10: x.d10, valores: x.valores }; })[0] || null; }
    vp.relatorio = copiar(p.relatorio || {});
    if (p.encontro && p.encontro.ativo) vp.encontro = { ativo: true, etapa: (lista(obj(p.encontro.config).etapas).filter(function (x) { return x.id === p.encontro.etapa; })[0] || {}).nome || "" };
    v.proc = vp;
    /* Os pontos do jogador ganham os desafios anunciados. */
    v.investigacao.pontos = v.investigacao.pontos.map(function (vp2) {
      var orig = e.investigacao.pontos.filter(function (x) { return x.id === vp2.id; })[0] || {};
      vp2.desafios = lista(orig.desafios).filter(function (did) { var d = desafio(e, did); return d && d.publico; });
      vp2.pericias = lista(vp2.pericias).filter(function (k) { return k !== "mestre"; });
      return vp2;
    });
  });

  /* ---------------------------------------------------------------
     REGISTRO
     --------------------------------------------------------------- */
  function OP(nome, fn, o) { ME().registrarOperacao(nome, function (e, fichas, op, papel, rolar, s, ctx) {
    if (!e.proc) e.proc = procVazio();
    return fn(e, fichas, op, papel, rolar, s, ctx || {});
  }, o); }
  /* O encontro do Mestre vive dentro do combate em que começou. */
  ["iniciarCombate", "encerrarCombate"].forEach(function (nome) {
    var orig = ME().OPERACOES[nome];
    ME().OPERACOES[nome] = function (e, fichas, o, papel, rolar, s) {
      var r = orig.apply(null, arguments), en = e.proc && e.proc.encontro;
      if ((!r || r.ok !== false) && en && en.ativo) { encerrarEncontro(e); ev(s, "Encontro encerrado com o combate: " + en.config.nome + "."); }
      return r;
    };
  });
  ME().gancho("normalizar", function (v, b) { v.proc = normalizarProc(b.proc); });

  global.RAMAOrdem2Proc = {
    VERSAO: VERSAO, procVazio: procVazio, normalizar: normalizarProc,
    rolarExpr: rolarExpr, periciaEsp: periciaEsp, linhaDaTabela: linhaDaTabela,
    normalizarEfeito: normalizarEfeito, normalizarEncontro: normalizarEncontro, MAX_ETAPAS: MAX_ETAPAS,
    perseguicaoGamma: perseguicaoGamma, metaDaRodada: metaDaRodada, dadosDoHack: dadosDoHack, contagemDaOnda: contagemDaOnda, rodadaDeOnda: rodadaDeOnda,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/procedimentos.js */

/* >>> js/ordem2/evolucao.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · evolução
   ---------------------------------------------------------------------
   O modo é da campanha:
     gamma       a tabela do Playtest Gamma (p. 110): no fim da missão o
                 Mestre confirma o nível; PV e PD vêm da natureza, e quem
                 joga escolhe o ganho — poder geral (2, 5, 8), 6 passos
                 de treinamento + os da Mente (3, 6, 9) ou habilidade de
                 especialização (4, 7, 10). Os poderes ainda não foram
                 publicados: a escolha é personalizada (o Mestre aprova)
                 ou fica como LACUNA, para preencher depois.
   Os outros dois são do R.A.M.A. (nunca chamados de regra publicada):
     livre       o Mestre define nível e mudanças (edita a ficha); nada é
                 automático
     marcos      o Mestre confirma subir UM nível; quem joga escolhe UMA
                 melhoria: +1 passo num atributo ou perícia (até d12, sem
                 d20), +2 PV máximos, +2 PD máximos, ou uma habilidade
                 que o Mestre aprova
   Nada é inferido dos presets (nem ganho, nem promoção). O patamar de
   quem segue a tabela do Gamma vem do nível (RAMAOrdem2.patamarDe).
   As melhorias ficam em REGISTROS separados dos valores impressos
   (`base` nunca muda): os dados efetivos somam os passos dos registros
   vivos. Aumentar o máximo preserva os pontos atuais (recuperar é outra
   ação); desfazer tira só os ganhos daquele registro — se um registro
   posterior depende dele, pede para desfazer esse antes — e nunca
   devolve dano antigo. Perícias são referidas pela CHAVE (os ids mudam
   ao importar), habilidades pela marca `origemEvolucao`.

   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function ME() { return global.RAMAOrdem2Mesa; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { var n = Math.floor(Number(v)); if (!Number.isFinite(n)) return p === undefined ? a : p; return Math.max(a, Math.min(b, n)); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }

  var MODOS = { gamma: "Tabela do Playtest Gamma", livre: "Livre (o Mestre atribui)", marcos: "Por marcos — Experimental (regra do R.A.M.A.)" };
  var TIPOS = {
    atributo: "+1 passo num atributo (até d12)",
    pericia: "+1 passo numa perícia (até d12)",
    pv: "+2 PV máximos",
    pd: "+2 PD máximos",
    habilidade: "Uma habilidade (aprovada pelo Mestre)",
  };
  /* O que um registro pode guardar: as melhorias por marco e o nome da
     especialização escolhida no 4º nível. */
  var GANHOS = Object.assign({ especializacao: "Especialização" }, TIPOS);
  var PADRAO = { modo: "gamma", pvPorEscolha: 2, pdPorEscolha: 2, teto: 12 };

  function normalizarConfig(x) {
    var c = obj(x);
    return { modo: MODOS[c.modo] ? c.modo : "gamma", pvPorEscolha: inteiro(c.pvPorEscolha, 1, 10, 2), pdPorEscolha: inteiro(c.pdPorEscolha, 1, 10, 2), teto: [8, 10, 12].indexOf(Number(c.teto)) >= 0 ? Number(c.teto) : 12 };
  }
  function normalizarGanho(x) {
    var g = obj(x);
    if (!GANHOS[g.tipo]) return null;
    return { tipo: g.tipo, chave: texto(g.chave, 60), n: inteiro(g.n, -4, 10, 1), de: texto(g.de, 20), para: texto(g.para, 20), habilidade: g.habilidade ? copiar(obj(g.habilidade)) : null };
  }
  function normalizar(x) {
    var e = obj(x);
    return {
      nex: texto(e.nex, 20),
      pendente: e.pendente && typeof e.pendente === "object" ? {
        id: texto(e.pendente.id, 80) || id(), nivelDepois: inteiro(e.pendente.nivelDepois, 1, 10, 1), nivelAntes: inteiro(e.pendente.nivelAntes, 1, 10, 1),
        aprovadoEm: texto(e.pendente.aprovadoEm, 40), proposta: e.pendente.proposta ? copiar(obj(e.pendente.proposta)) : null, config: normalizarConfig(e.pendente.config),
      } : null,
      registros: lista(e.registros).map(function (r) {
        var o = obj(r);
        return {
          id: texto(o.id, 80) || id(), quando: texto(o.quando, 40), opId: texto(o.opId, 80), modo: MODOS[o.modo] ? o.modo : "livre",
          nivelAntes: inteiro(o.nivelAntes, 1, 10, 1), nivelDepois: inteiro(o.nivelDepois, 1, 10, 1),
          ganhos: lista(o.ganhos).map(normalizarGanho).filter(Boolean).slice(0, 24), nota: texto(o.nota, 300),
          passe: PASSES.indexOf(o.passe) >= 0 ? o.passe : "", criou: lista(o.criou).map(function (x) { return texto(x, 80); }).slice(0, 12),
          desfeito: o.desfeito === true, desfeitoEm: texto(o.desfeitoEm, 40), procedencia: texto(o.procedencia, 120),
        };
      }).slice(-60),
      /* Ganhos ainda sem conteúdo publicado, à espera de uma escolha. */
      lacunas: lista(e.lacunas).map(function (l) { var o = obj(l); return ["geral", "especializacao"].indexOf(o.tipo) < 0 ? null : { id: texto(o.id, 80) || id(), nivel: inteiro(o.nivel, 1, 10, 1), tipo: o.tipo, registro: texto(o.registro, 80), proposta: o.proposta ? copiar(obj(o.proposta)) : null }; }).filter(Boolean).slice(0, 12),
      retroDispensado: inteiro(e.retroDispensado, 0, 60, 0),
    };
  }
  var PASSES = ["treino", "geral", "especializacao", "retro"];
  function bloco(b) { if (!b.evolucao || !b.evolucao.registros) b.evolucao = normalizar(b.evolucao); return b.evolucao; }
  function vivos(b) { return lista(bloco(b).registros).filter(function (r) { return !r.desfeito; }); }
  function chaveDaPericia(p) { return p.chave + (p.especializacao ? ":" + String(p.especializacao).toLowerCase() : ""); }

  /* Somas dos registros vivos (os dados impressos ficam em `base`). */
  function passosAtributo(b, chave) { var n = 0; vivos(b).forEach(function (r) { r.ganhos.forEach(function (g) { if (g.tipo === "atributo" && g.chave === chave) n += g.n; }); }); return n; }
  function passosDaChave(b, k) { var n = 0; vivos(b).forEach(function (r) { r.ganhos.forEach(function (g) { if (g.tipo === "pericia" && g.chave === k) n += g.n; }); }); return n; }
  /* v9.4: uma perícia pode ter mais de uma ORIGEM (Pesquisar e Inspecionar
     de uma ficha antiga viraram uma só). Cada origem guarda o próprio
     dado impresso e os próprios ganhos; vale a melhor, sem somar passos. */
  function origensDe(p) {
    var esp = p.especializacao ? ":" + String(p.especializacao).toLowerCase() : "";
    var l = lista(p.origens);
    if (!l.length) return [{ chave: chaveDaPericia(p), dado: p.dado }];
    return l.map(function (o, i) { return { chave: o.chave + esp, dado: i === 0 ? p.dado : o.dado }; });
  }
  function melhorOrigem(b, p) {
    var melhor = null;
    origensDe(p).forEach(function (o) { var f = R().passoDado(o.dado, passosDaChave(b, o.chave), false); if (!melhor || f > melhor.valor) melhor = { chave: o.chave, valor: f }; });
    return melhor;
  }
  function passosPericia(b, p) { return passosDaChave(b, melhorOrigem(b, p).chave); }
  function extra(b, tipo) { var n = 0; vivos(b).forEach(function (r) { r.ganhos.forEach(function (g) { if (g.tipo === tipo) n += g.n; }); }); return n; }

  /* O valor SEM efeitos temporários (o que a melhoria mexe). */
  function permanenteAtributo(b, chave) { return R().passoDado(b.base.atributos[chave] || 6, passosAtributo(b, chave), false); }
  function permanentePericia(b, p) { return melhorOrigem(b, p).valor; }
  function pericaDaEscolha(b, chave) {
    var c = String(chave || "");
    return lista(b.base.pericias).filter(function (q) { return q.id === c || chaveDaPericia(q) === c || origensDe(q).some(function (o) { return o.chave === c; }); })[0] ||
      lista(b.base.pericias).filter(function (q) { return q.chave === K().chaveDePericia(c.split(":")[0]) && !q.especializacao; })[0] || null;
  }

  /* ---------------------------------------------------------------
     A TABELA DO GAMMA (p. 110)
     --------------------------------------------------------------- */
  function mentePermanente(b) { return permanenteAtributo(b, "mente"); }
  function passosPorTreino(b) { return K().PASSOS_TREINO + K().passosDaMente(mentePermanente(b)); }
  /* Passos de treinamento ainda por distribuir: os que sobraram e os
     retroativos de um aumento de Mente (p. 101). A criação já entrega os
     dela; só a diferença conta. */
  function passosPendentes(b) {
    var esperados = 0, usados = 0;
    vivos(b).forEach(function (r) {
      if (r.passe === "treino") esperados += passosPorTreino(b);
      if (r.passe === "treino" || r.passe === "retro") r.ganhos.forEach(function (g) { if (g.tipo === "pericia") usados += g.n; });
    });
    var ini = b.escolhas && Number(b.escolhas.menteInicial);
    if (ini) esperados += Math.max(0, K().passosDaMente(mentePermanente(b)) - K().passosDaMente(ini));
    return Math.max(0, esperados - usados - bloco(b).retroDispensado);
  }
  /* Confere uma distribuição { chave: passos } contra o total e o limite
     do patamar. "aptidao:Nome" pode ser uma especialização nova. */
  function conferirPassos(b, passos, total, limite) {
    var ganhos = [], usados = 0, erro = "", rotulos = [], avisos = [];
    Object.keys(obj(passos)).forEach(function (k) {
      var n = inteiro(passos[k], 0, 8, 0);
      if (!n || erro) return;
      var p = pericaDaEscolha(b, k.indexOf("aptidao:") === 0 ? k.toLowerCase() : k), nova = "";
      if (k.indexOf("aptidao:") === 0 && (!p || !p.especializacao)) { nova = texto(k.slice(8), 40).trim(); p = null; if (!nova) { erro = "Escreva a especialização da Aptidão."; return; } }
      if (!p && !nova) { erro = "Perícia não encontrada."; return; }
      if (p && p.dado === 20) { erro = R().nomeDaPericia(b, p) + " já está em d20."; return; }
      var de = p ? permanentePericia(b, p) : 4, para = de;
      for (var i = 0; i < n; i++) { if (para >= limite) { erro = (p ? R().nomeDaPericia(b, p) : "Aptidão (" + nova + ")") + ": o limite do patamar é d" + limite + "."; return; } para = R().passoDado(para, 1, false); }
      usados += n;
      var nome = p ? R().nomeDaPericia(b, p) : "Aptidão (" + nova + ")";
      if (p && R().facesDoPerito(b, p) >= para) avisos.push(nome + " já vale d" + R().facesDoPerito(b, p) + " pelo Perito: o aumento só aparece quando passar disso.");
      ganhos.push({ tipo: "pericia", chave: p ? melhorOrigem(b, p).chave : "aptidao:" + nova.toLowerCase(), n: n, de: "d" + de, para: "d" + para, nova: nova });
      rotulos.push(nome + ": d" + de + " → d" + para);
    });
    if (erro) return { ok: false, motivo: erro };
    if (usados > total) return { ok: false, motivo: usados + " passos escolhidos de " + total + "." };
    return { ok: true, ganhos: ganhos, usados: usados, sobra: total - usados, rotulos: rotulos, avisos: avisos };
  }
  function previaGamma(b, escolha) {
    var e = obj(escolha), n = b.nivel + 1, linha = K().NIVEIS[n];
    if (!linha) return { ok: false, motivo: "Nível 10 é o máximo." };
    var natId = b.natureza || (K().NATUREZAS[e.natureza] ? e.natureza : ""), nat = K().NATUREZAS[natId];
    if (!nat) return { ok: false, motivo: "Escolha a natureza: ela diz quantos PV e PD o nível dá.", falta: "natureza" };
    var pv = R().pvMax(b), pd = R().pdMax(b), patA = R().patamarDe(b), patD = K().patamarDoNivel(n);
    var ganhos = [{ tipo: "pv", chave: "", n: nat.pv, de: String(pv), para: String(pv + nat.pv) }, { tipo: "pd", chave: "", n: nat.pd, de: String(pd), para: String(pd + nat.pd) }];
    var partes = ["+" + nat.pv + " PV e +" + nat.pd + " PD (natureza " + nat.nome.toLowerCase() + ")"], sai = { ok: true, ganhos: ganhos, passe: linha.ganho, natureza: natId, nivel: n, avisos: [] };
    if (patA !== patD) partes.push("patamar " + K().PATAMARES[patD].nome);
    if (linha.ganho === "treino") {
      var c = conferirPassos(b, e.passos, passosPorTreino(b), K().PATAMARES[patD].maxPericia);
      if (!c.ok) return c;
      sai.ganhos = ganhos.concat(c.ganhos); sai.sobra = c.sobra; sai.avisos = c.avisos;
      partes = partes.concat(c.rotulos);
      if (c.sobra) partes.push(c.sobra + (c.sobra === 1 ? " passo fica" : " passos ficam") + " para distribuir depois");
    } else {
      if (linha.ganho === "especializacao") {
        var esp = b.especializacao || texto(e.especializacao, 80).trim();
        if (!esp && !e.pendente) return { ok: false, motivo: "Escreva a especialização: as habilidades dos níveis 7 e 10 vêm dela.", falta: "especializacao" };
        if (esp && !b.especializacao) sai.ganhos.push({ tipo: "especializacao", chave: esp, n: 1, de: "", para: esp });
        if (esp) partes.push("especialização " + esp);
      }
      if (e.pendente === true) { sai.lacuna = linha.ganho; partes.push(linha.nome.toLowerCase() + " fica pendente"); }
      else {
        var h = habilidadeDaEscolha(e.habilidade, linha.ganho);
        if (!h.ok) return h;
        sai.ganhos.push(h.ganho); sai.precisaAprovar = true; partes.push("nova habilidade: " + h.ganho.para);
      }
    }
    sai.rotulo = partes.join("; ");
    return sai;
  }
  function habilidadeDaEscolha(x, origem) {
    var h = obj(x), nome = texto(h.nome || (K().HABILIDADES[h.ref] || {}).nome, 80);
    if (!nome) return { ok: false, motivo: "Descreva a habilidade (nome e efeito)." };
    if (!h.ref && !texto(h.texto, 1200).trim()) return { ok: false, motivo: "Escreva o efeito da habilidade personalizada." };
    return { ok: true, ganho: { tipo: "habilidade", chave: texto(h.ref, 60), n: 1, de: "", para: nome, habilidade: { ref: texto(h.ref, 60), nome: nome, texto: texto(h.texto || (K().HABILIDADES[h.ref] || {}).texto, 1200), param: h.param ? copiar(obj(h.param)) : {}, origem: origem || "" } } };
  }
  /* Tudo que a ficha ainda tem a escolher, sem somar nada: a tela usa
     para a trilha e para o aviso do topo. */
  function pendencias(b) {
    var l = [], e = bloco(b);
    var n = passosPendentes(b);
    if (n) l.push({ id: "passos", tipo: "passos", n: n, nivel: b.nivel, texto: n + (n === 1 ? " passo" : " passos") + " de perícia por distribuir" });
    e.lacunas.forEach(function (x) { l.push({ id: x.id, tipo: x.tipo, nivel: x.nivel, proposta: x.proposta, texto: K().NIVEIS[x.nivel].nome + " do nível " + x.nivel + ": pendente" }); });
    R().habilidadesDoTipo(b, "poderGeral").forEach(function (h) {
      var tem = lista(b.habilidades).filter(function (x) { return x.origem === "talentoso"; }).length, m = R().motorDe(h, b);
      for (var i = tem; i < m.poderes; i++) l.push({ id: "talentoso:" + (i + 1), tipo: "talentoso", nivel: i ? 6 : 1, texto: "Poder geral da vocação Talentoso: pendente" });
    });
    return l;
  }

  /* A prévia de uma escolha: antes/depois, ou o motivo de não caber. */
  function previa(b, escolha, config) {
    var cfg = normalizarConfig(config);
    if (cfg.modo === "gamma") return previaGamma(b, escolha);
    var e = obj(escolha);
    if (!TIPOS[e.tipo]) return { ok: false, motivo: "Escolha o tipo de melhoria." };
    if (e.tipo === "atributo") {
      if (!K().ATRIBUTOS[e.chave]) return { ok: false, motivo: "Escolha o atributo." };
      var a = permanenteAtributo(b, e.chave);
      if (b.base.atributos[e.chave] === 20 || a >= cfg.teto) return { ok: false, motivo: K().ATRIBUTOS[e.chave].nome + " já está em d" + a + " (teto d" + cfg.teto + "; d20 só com efeito paranormal)." };
      return { ok: true, ganho: { tipo: "atributo", chave: e.chave, n: 1, de: "d" + a, para: "d" + R().passoDado(a, 1, false) }, rotulo: K().ATRIBUTOS[e.chave].nome + ": d" + a + " → d" + R().passoDado(a, 1, false) };
    }
    if (e.tipo === "pericia") {
      var p = pericaDaEscolha(b, e.chave);
      if (!p) return { ok: false, motivo: "Escolha a perícia." };
      var d = permanentePericia(b, p);
      if (p.dado === 20 || d >= cfg.teto) return { ok: false, motivo: R().nomeDaPericia(b, p) + " já está em d" + d + " (teto d" + cfg.teto + "; sem d20)." };
      /* O ganho vai para o caminho que hoje é o maior (estornar tira dele). */
      return { ok: true, ganho: { tipo: "pericia", chave: melhorOrigem(b, p).chave, n: 1, de: "d" + d, para: "d" + R().passoDado(d, 1, false) }, rotulo: R().nomeDaPericia(b, p) + ": d" + d + " → d" + R().passoDado(d, 1, false) };
    }
    if (e.tipo === "pv" || e.tipo === "pd") {
      var n = e.tipo === "pv" ? cfg.pvPorEscolha : cfg.pdPorEscolha;
      var max = e.tipo === "pv" ? R().pvMax(b) : R().pdMax(b);
      var atual = e.tipo === "pv" ? b.recursos.pv.atual : b.recursos.pd.atual;
      return { ok: true, ganho: { tipo: e.tipo, chave: "", n: n, de: String(max), para: String(max + n) }, rotulo: (e.tipo === "pv" ? "PV" : "PD") + " máx. " + max + " → " + (max + n) + "; " + (e.tipo === "pv" ? "PV" : "PD") + " atuais continuam " + atual };
    }
    var h = obj(e.habilidade);
    var nome = texto(h.nome || (K().HABILIDADES[h.ref] || {}).nome, 80);
    if (!nome) return { ok: false, motivo: "Descreva a habilidade (nome e efeito)." };
    if (!h.ref && !texto(h.texto, 1200).trim()) return { ok: false, motivo: "Escreva o efeito da habilidade personalizada." };
    return { ok: true, ganho: { tipo: "habilidade", chave: texto(h.ref, 60), n: 1, de: "", para: nome, habilidade: { ref: texto(h.ref, 60), nome: nome, texto: texto(h.texto || (K().HABILIDADES[h.ref] || {}).texto, 1200) } }, rotulo: "Nova habilidade: " + nome, precisaAprovar: true };
  }

  /* Aplica um registro (o nível sobe aqui). Não mexe em `base`. */
  function registrar(b, meta, ganhos) {
    var ev = bloco(b);
    var r = { id: id(), quando: meta.quando || new Date().toISOString(), opId: texto(meta.opId, 80), modo: meta.modo || "marcos", nivelAntes: b.nivel, nivelDepois: inteiro(meta.nivelDepois, 1, 10, b.nivel), ganhos: lista(ganhos).map(normalizarGanho).filter(Boolean), nota: texto(meta.nota, 300), desfeito: false, desfeitoEm: "", procedencia: texto(meta.procedencia, 120), passe: meta.passe || "", criou: [] };
    /* Aptidão nova: entra na ficha em d4, e o ganho sobe dali. */
    lista(ganhos).forEach(function (g) {
      if (!g || !g.nova) return;
      var p = R().normalizarPericia({ chave: "aptidao", especializacao: g.nova, dado: 4 });
      b.base.pericias.push(p); r.criou.push(p.id);
    });
    if (meta.natureza && !b.natureza) b.natureza = meta.natureza;
    r.ganhos.forEach(function (g) {
      if (g.tipo === "habilidade" && g.habilidade) {
        var h = R().normalizarHabilidade(g.habilidade);
        h.origemEvolucao = r.id;
        b.habilidades.push(h);
      }
      if (g.tipo === "especializacao") b.especializacao = g.chave;
    });
    if (meta.lacuna) ev.lacunas.push({ id: id(), nivel: r.nivelDepois, tipo: meta.lacuna, registro: r.id, proposta: null });
    b.nivel = r.nivelDepois;
    ev.registros.push(r);
    ev.registros = ev.registros.slice(-60);
    return r;
  }

  /* Desfazer: só os ganhos daquele registro; dependências primeiro. */
  function dependentes(b, reg) {
    var todos = lista(bloco(b).registros), i = todos.indexOf(reg);
    var depois = todos.slice(i + 1).filter(function (r) { return !r.desfeito; });
    return depois.filter(function (r) {
      return r.ganhos.some(function (g) { return reg.ganhos.some(function (h) { return (g.tipo === h.tipo && g.chave === h.chave && (g.tipo === "atributo" || g.tipo === "pericia")); }); }) || r.nivelAntes >= reg.nivelDepois;
    });
  }
  function desfazer(b, regId) {
    var reg = lista(bloco(b).registros).filter(function (r) { return r.id === regId; })[0];
    if (!reg || reg.desfeito) return { ok: false, motivo: "Registro não encontrado (ou já desfeito)." };
    var dep = dependentes(b, reg);
    if (dep.length) return { ok: false, motivo: "Antes, desfaça o(s) registro(s) posterior(es) que dependem deste: " + dep.map(function (r) { return "nível " + r.nivelAntes + " → " + r.nivelDepois; }).join(", ") + ".", dependentes: dep.map(function (r) { return r.id; }) };
    reg.desfeito = true;
    reg.desfeitoEm = new Date().toISOString();
    b.habilidades = b.habilidades.filter(function (h) { return h.origemEvolucao !== reg.id; });
    bloco(b).lacunas = bloco(b).lacunas.filter(function (l) { return l.registro !== reg.id; });
    if (reg.ganhos.some(function (g) { return g.tipo === "especializacao" && g.chave === b.especializacao; })) b.especializacao = "";
    if (reg.criou && reg.criou.length) b.base.pericias = b.base.pericias.filter(function (p) { return !(reg.criou.indexOf(p.id) >= 0 && p.dado === 4 && !passosDaChave(b, chaveDaPericia(p))); });
    if (b.nivel === reg.nivelDepois) b.nivel = reg.nivelAntes;
    /* Máximo menor: o atual não passa dele (dano antigo não volta). */
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, R().pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, R().pdMax(b));
    return { ok: true, registro: reg };
  }

  /* A trilha 1–10 (só leitura; nada aqui muda a ficha): o patamar e o
     ganho de cada nível, e o que ainda está em aberto. */
  function trilha(b) {
    var evo = bloco(b), vivosL = vivos(b), l = [], abertas = pendencias(b);
    for (var n = 1; n <= 10; n++) {
      var reg = vivosL.filter(function (r) { return r.nivelDepois === n && r.nivelAntes < n; }).slice(-1)[0] || null;
      var estado = n < b.nivel ? "passado" : n === b.nivel ? "atual" : evo.pendente && evo.pendente.nivelDepois === n ? "pendente" : "futuro";
      l.push({ nivel: n, estado: estado, registro: reg, patamar: K().patamarDoNivel(n), ganho: K().NIVEIS[n].ganho, ganhoNome: K().NIVEIS[n].nome, abertas: abertas.filter(function (x) { return x.nivel === n; }) });
    }
    return l;
  }
  /* O registro que dá para desfazer agora: o vivo mais recente sem
     dependentes (e nenhum marco pendente). */
  function desfazivel(b) {
    var v = vivos(b);
    for (var i = v.length - 1; i >= 0; i--) { if (!dependentes(b, v[i]).length) return v[i]; }
    return null;
  }

  /* O rótulo de um ganho já registrado (histórico e resumo da mesa). */
  function rotuloGanho(g, b) {
    if (g.tipo === "atributo") return (K().ATRIBUTOS[g.chave] ? K().ATRIBUTOS[g.chave].nome : g.chave) + " " + g.de + " → " + g.para;
    if (g.tipo === "pericia") { var c = String(g.chave).split(":"); return K().nomeDaPericia(null, c[0]) + (c[1] && c[0] === "aptidao" ? " (" + c[1] + ")" : "") + " " + g.de + " → " + g.para; }
    if (g.tipo === "pv" || g.tipo === "pd") return g.tipo.toUpperCase() + " máx. " + g.de + " → " + g.para;
    if (g.tipo === "especializacao") return "Especialização: " + g.para;
    return "Habilidade: " + g.para;
  }
  /* O que a mesa do Mestre vê de cada ficha (vai no resumo). */
  function resumo(b) {
    var e = bloco(b);
    return {
      nex: e.nex,
      pendente: e.pendente ? { id: e.pendente.id, nivelAntes: e.pendente.nivelAntes, nivelDepois: e.pendente.nivelDepois, proposta: e.pendente.proposta ? texto(e.pendente.proposta.rotulo, 120) : "" } : null,
      abertas: pendencias(b).map(function (x) { return { id: x.id, tipo: x.tipo, nivel: x.nivel, texto: x.texto, proposta: x.proposta ? texto(x.proposta.nome, 80) + ": " + texto(x.proposta.texto, 400) : "" }; }),
      desfazivel: (desfazivel(b) || {}).id || "",
      registros: e.registros.slice(-6).map(function (r) { return { id: r.id, nivelAntes: r.nivelAntes, nivelDepois: r.nivelDepois, modo: r.modo, desfeito: r.desfeito, quando: r.quando.slice(0, 10), ganhos: r.ganhos.map(function (g) { return rotuloGanho(g, b); }).join("; ") || r.nota }; }),
    };
  }

  /* ---------------------------------------------------------------
     A CONFIGURAÇÃO DA CAMPANHA (e.modulos.evolucao) e as operações
     --------------------------------------------------------------- */
  function configDaMesa(e) { return normalizarConfig(e.modulos && e.modulos.evolucao); }
  function ev(s, t, privado) { s.eventos.push({ texto: String(t), privado: !!privado }); }
  function log(e, t) { ME().log(e, t); }
  function fichaDe(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  function nome(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }

  function metaDe(pv, pend, extra) { return Object.assign({ modo: pend.config.modo, nivelDepois: pend.nivelDepois, passe: pv.passe, lacuna: pv.lacuna, natureza: pv.natureza }, extra); }

  if (ME()) {
    ME().gancho("normalizar", function (v, b) {
      var m = obj(b.modulos);
      v.modulos = { evolucao: normalizarConfig(m.evolucao), paranormal: m.paranormal ? copiar(m.paranormal) : null };
    });
    ME().registrarOperacao("evolucaoConfigurar", function (e, fichas, o, papel, rolar, s) {
      e.modulos = e.modulos || {};
      e.modulos.evolucao = normalizarConfig(Object.assign({}, configDaMesa(e), obj(o.config)));
      ev(s, "Evolução: " + MODOS[e.modulos.evolucao.modo] + ".");
      log(e, "Evolução da campanha: " + MODOS[e.modulos.evolucao.modo] + ".");
    }, { mestre: true, semFicha: true, rev: true });
    /* Livre: o Mestre põe o nível (e registra a mudança, sem ganhos). */
    ME().registrarOperacao("definirNivel", function (e, fichas, o, papel, rolar, s) {
      var b = fichaDe(fichas, o.personagem);
      if (!b) return { ok: false, motivo: "Personagem não encontrado." };
      var n = inteiro(o.nivel, 1, 10, b.nivel);
      if (n === b.nivel) return { ok: false, motivo: "O nível já é " + n + "." };
      if (bloco(b).pendente) return { ok: false, motivo: "Há um marco pendente: escolha a melhoria ou cancele o marco antes de mudar o nível." };
      registrar(b, { modo: "livre", nivelDepois: n, opId: o.opId, nota: texto(o.nota, 300) || "Nível definido pelo Mestre (modo livre)." }, []);
      ev(s, nome(fichas, o.personagem) + ": nível " + n + " (o Mestre define as mudanças na ficha).");
      log(e, nome(fichas, o.personagem) + " vai ao nível " + n + ".");
    }, { mestre: true });
    /* Marcos: o Mestre confirma subir um nível; fica a escolha pendente. */
    ME().registrarOperacao("subirNivel", function (e, fichas, o, papel, rolar, s) {
      var b = fichaDe(fichas, o.personagem);
      if (!b) return { ok: false, motivo: "Personagem não encontrado." };
      var cfg = configDaMesa(e);
      /* Sem atalho vindo do navegador: a ficha avulsa liga "por marcos"
         na própria mesa local (evolucaoConfigurar), como a campanha. */
      if (cfg.modo === "livre") return { ok: false, motivo: "O modo é livre: o nível muda por \"definir nível\"." };
      if (b.nivel >= 10) return { ok: false, motivo: "Nível 10 é o máximo (Gamma p. 106)." };
      if (cfg.modo === "gamma" && b.progressao !== "gamma") return { ok: false, motivo: "Esta ficha é de antes do Gamma: faça a revisão assistida dela (Personagem) ou use outro modo de evolução na campanha." };
      var evo = bloco(b);
      if (o.nivelAntes !== undefined && Number(o.nivelAntes) !== b.nivel) return { ok: false, motivo: "O nível mudou desde que a tela abriu: confira e tente de novo." };
      if (evo.pendente) return { ok: false, motivo: "Já há uma subida de nível esperando a escolha." };
      evo.pendente = { id: id(), nivelAntes: b.nivel, nivelDepois: b.nivel + 1, aprovadoEm: new Date().toISOString(), proposta: null, config: cfg };
      ev(s, nome(fichas, o.personagem) + " pode subir ao nível " + (b.nivel + 1) + ": " + (cfg.modo === "gamma" ? K().NIVEIS[b.nivel + 1].nome.toLowerCase() : "escolha a melhoria") + ".");
      log(e, "O Mestre confirma: " + nome(fichas, o.personagem) + " sobe ao nível " + (b.nivel + 1) + " (escolha pendente).");
    }, { mestre: true });
    ME().registrarOperacao("escolherMelhoria", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.quem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
      var evo = bloco(b);
      if (!evo.pendente) return { ok: false, motivo: "Não há subida de nível pendente." };
      if (o.pendente && o.pendente !== evo.pendente.id) return { ok: false, motivo: "Este marco mudou (foi cancelado ou refeito): a tela foi atualizada." };
      if (evo.pendente.proposta && !papel.mestre) return { ok: false, motivo: "Já há uma habilidade aguardando a aprovação do Mestre." };
      var pv = previa(b, o.escolha, evo.pendente.config);
      if (!pv.ok) return pv;
      if (pv.precisaAprovar && !papel.mestre) {
        evo.pendente.proposta = { escolha: copiar(o.escolha), rotulo: pv.rotulo };
        ev(s, nome(fichas, pid) + " propõe: " + pv.rotulo + " — aguardando o Mestre.");
        log(e, nome(fichas, pid) + " propõe uma habilidade para o nível " + evo.pendente.nivelDepois + ".");
        return;
      }
      var r = registrar(b, metaDe(pv, evo.pendente, { opId: o.opId, procedencia: evo.pendente.config.modo }), pv.ganhos || [pv.ganho]);
      evo.pendente = null;
      ev(s, nome(fichas, pid) + " sobe ao nível " + r.nivelDepois + ": " + pv.rotulo + ".");
      log(e, nome(fichas, pid) + " sobe ao nível " + r.nivelDepois + ": " + pv.rotulo + ".");
      s.resultado.registro = r.id;
    });
    ME().registrarOperacao("aprovarHabilidade", function (e, fichas, o, papel, rolar, s) {
      var b = fichaDe(fichas, o.personagem);
      if (!b) return { ok: false, motivo: "Personagem não encontrado." };
      var evo = bloco(b);
      if (!evo.pendente || !evo.pendente.proposta) return { ok: false, motivo: "Não há habilidade proposta." };
      if (o.pendente && o.pendente !== evo.pendente.id) return { ok: false, motivo: "Este marco mudou: a tela foi atualizada." };
      if (o.aprovar === false) { evo.pendente.proposta = null; ev(s, "O Mestre não aprovou a habilidade: escolha outra melhoria."); return; }
      var pv = previa(b, evo.pendente.proposta.escolha, evo.pendente.config);
      if (!pv.ok) return pv;
      var r = registrar(b, metaDe(pv, evo.pendente, { procedencia: evo.pendente.config.modo + " (aprovada pelo Mestre)" }), pv.ganhos || [pv.ganho]);
      evo.pendente = null;
      ev(s, nome(fichas, o.personagem) + " sobe ao nível " + r.nivelDepois + ": " + pv.rotulo + " (aprovada).");
      log(e, nome(fichas, o.personagem) + " sobe ao nível " + r.nivelDepois + ": " + pv.rotulo + ".");
    }, { mestre: true });
    ME().registrarOperacao("cancelarSubida", function (e, fichas, o, papel, rolar, s) {
      var b = fichaDe(fichas, o.personagem);
      if (!b || !bloco(b).pendente) return { ok: false, motivo: "Nada pendente." };
      if (o.pendente && o.pendente !== bloco(b).pendente.id) return { ok: false, motivo: "Este marco mudou: a tela foi atualizada." };
      bloco(b).pendente = null;
      ev(s, "Subida de nível cancelada.");
    }, { mestre: true });
    ME().registrarOperacao("desfazerEvolucao", function (e, fichas, o, papel, rolar, s) {
      var b = fichaDe(fichas, o.personagem);
      if (!b) return { ok: false, motivo: "Personagem não encontrado." };
      if (bloco(b).pendente) return { ok: false, motivo: "Há um marco pendente: resolva ou cancele antes de desfazer." };
      var r = desfazer(b, o.registro);
      if (!r.ok) return r;
      ev(s, nome(fichas, o.personagem) + ": desfeito o nível " + r.registro.nivelAntes + " → " + r.registro.nivelDepois + " (só os ganhos dele; dano antigo não volta).");
      log(e, nome(fichas, o.personagem) + ": evolução desfeita (" + r.registro.nivelAntes + " → " + r.registro.nivelDepois + ").");
    }, { mestre: true });
    /* Passos que sobraram do treinamento ou vieram de um aumento de Mente. */
    ME().registrarOperacao("distribuirPassos", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.quem || o.personagem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
      var total = passosPendentes(b);
      if (!total) return { ok: false, motivo: "Não há passos por distribuir." };
      if (o.dispensar === true) { bloco(b).retroDispensado += total; ev(s, nome(fichas, pid) + ": " + total + " passo(s) dispensado(s)."); return; }
      var c = conferirPassos(b, o.passos, total, K().PATAMARES[R().patamarDe(b)].maxPericia);
      if (!c.ok) return c;
      if (!c.usados) return { ok: false, motivo: "Escolha ao menos uma perícia." };
      registrar(b, { modo: "gamma", nivelDepois: b.nivel, opId: o.opId, passe: "retro", nota: "Passos de treinamento" }, c.ganhos);
      ev(s, nome(fichas, pid) + ": " + c.rotulos.join("; ") + ".");
      log(e, nome(fichas, pid) + " distribui " + c.usados + " passo(s) de treinamento.");
    });
    /* Uma lacuna (poder ou habilidade sem conteúdo publicado) recebe uma
       habilidade personalizada: quem joga propõe, o Mestre aprova. */
    ME().registrarOperacao("preencherLacuna", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.quem || o.personagem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
      var item = pendencias(b).filter(function (x) { return x.id === o.lacuna; })[0];
      if (!item || item.tipo === "passos") return { ok: false, motivo: "Esta pendência já foi resolvida." };
      var l = bloco(b).lacunas.filter(function (x) { return x.id === item.id; })[0];
      if (o.recusar === true) { if (!papel.mestre || !l || !l.proposta) return { ok: false, motivo: "Não há proposta." }; l.proposta = null; ev(s, "O Mestre não aprovou a proposta."); return; }
      var x = o.aprovar === true && l && l.proposta ? l.proposta : o.habilidade;
      var h = habilidadeDaEscolha(x, item.tipo);
      if (!h.ok) return h;
      if (!papel.mestre) {
        if (!l) return { ok: false, motivo: "Este poder vem da vocação: peça ao Mestre para registrar." };
        l.proposta = { nome: h.ganho.habilidade.nome, texto: h.ganho.habilidade.texto, ref: h.ganho.habilidade.ref };
        ev(s, nome(fichas, pid) + " propõe " + h.ganho.para + " — aguardando o Mestre.");
        log(e, nome(fichas, pid) + " propõe uma habilidade para uma pendência de nível.");
        return;
      }
      if (l) {
        var reg = lista(bloco(b).registros).filter(function (r) { return r.id === l.registro && !r.desfeito; })[0];
        var hb = R().normalizarHabilidade(h.ganho.habilidade);
        hb.origemEvolucao = l.registro;
        b.habilidades.push(hb);
        if (reg) reg.ganhos.push(normalizarGanho(h.ganho));
        bloco(b).lacunas = bloco(b).lacunas.filter(function (y) { return y.id !== l.id; });
      } else b.habilidades.push(R().normalizarHabilidade(h.ganho.habilidade));
      ev(s, nome(fichas, pid) + ": " + h.ganho.para + " registrada.");
      log(e, nome(fichas, pid) + " recebe " + h.ganho.para + ".");
    });
    ME().registrarOperacao("nex", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.quem || o.personagem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
      bloco(b).nex = texto(o.valor, 20);
      ev(s, "NEX anotado (só metadado; sem efeito nas regras).");
    });
  }

  /* Atualizar a ficha para outra versão do preset: só com prévia e
     confirmação; registros de evolução e o histórico ficam. */
  function previaAtualizacao(b) {
    if (!b.procedencia || !b.procedencia.preset) return { ok: false, motivo: "Esta ficha não veio de uma ficha pronta." };
    var novo = R().dePreset(b.procedencia.preset);
    if (!novo) return { ok: false, motivo: "Preset não encontrado." };
    var dif = [];
    K().ORDEM_ATRIBUTOS.forEach(function (k) { if (novo.base.atributos[k] !== b.base.atributos[k]) dif.push(K().ATRIBUTOS[k].nome + ": d" + b.base.atributos[k] + " → d" + novo.base.atributos[k]); });
    novo.base.pericias.forEach(function (p) { var q = lista(b.base.pericias).filter(function (x) { return chaveDaPericia(x) === chaveDaPericia(p); })[0]; if (!q || q.dado !== p.dado) dif.push(R().nomeDaPericia(novo, p) + ": " + (q ? "d" + q.dado : "—") + " → d" + p.dado); });
    if (novo.recursos.pv.max !== b.recursos.pv.max) dif.push("PV impressos: " + b.recursos.pv.max + " → " + novo.recursos.pv.max);
    if (novo.recursos.pd.max !== b.recursos.pd.max) dif.push("PD impressos: " + b.recursos.pd.max + " → " + novo.recursos.pd.max);
    return { ok: true, diferencas: dif, versaoAntes: b.procedencia.versaoDados, versaoDepois: K().VERSAO_DADOS, novo: novo };
  }
  function aplicarAtualizacao(b, confirmar) {
    var p = previaAtualizacao(b);
    if (!p.ok) return p;
    if (confirmar !== true) return Object.assign({}, p, { ok: false, motivo: "Confirme depois de ver a prévia." });
    var antiga = copiar(b.procedencia);
    var antigas = lista(b.base.pericias);
    b.base = copiar(p.novo.base);
    /* v9.4: as origens (caminhos antigos dos ganhos) não se perdem. */
    b.base.pericias.forEach(function (q) { var v = antigas.filter(function (x) { return chaveDaPericia(x) === chaveDaPericia(q); })[0]; if (v && lista(v.origens).length) { q.origens = copiar(v.origens); q.origens[0].dado = q.dado; } });
    b.recursos.pv.max = p.novo.recursos.pv.max;
    b.recursos.pd.max = p.novo.recursos.pd.max;
    b.procedencia = Object.assign({}, p.novo.procedencia);
    b.historico.push({ quando: new Date().toISOString(), tipo: "preset", texto: "Atualizada do preset " + antiga.preset + " (dados v" + antiga.versaoDados + " → v" + b.procedencia.versaoDados + "): " + (p.diferencas.join("; ") || "sem diferenças nos números") + ". Registros de evolução preservados.", corrigido: false });
    b.recursos.pv.atual = Math.min(b.recursos.pv.atual, R().pvMax(b));
    b.recursos.pd.atual = Math.min(b.recursos.pd.atual, R().pdMax(b));
    return { ok: true, diferencas: p.diferencas };
  }

  global.RAMAOrdem2Evolucao = {
    MODOS: MODOS, TIPOS: TIPOS, PADRAO: PADRAO,
    normalizar: normalizar, normalizarConfig: normalizarConfig, configDaMesa: configDaMesa,
    passosAtributo: passosAtributo, passosPericia: passosPericia, extra: extra, chaveDaPericia: chaveDaPericia, origensDe: origensDe, melhorOrigem: melhorOrigem,
    permanenteAtributo: permanenteAtributo, permanentePericia: permanentePericia,
    previa: previa, registrar: registrar, desfazer: desfazer, dependentes: dependentes, vivos: vivos,
    previaAtualizacao: previaAtualizacao, aplicarAtualizacao: aplicarAtualizacao,
    rotuloGanho: rotuloGanho, resumo: resumo, trilha: trilha, desfazivel: desfazivel,
    previaGamma: previaGamma, conferirPassos: conferirPassos, passosPorTreino: passosPorTreino, passosPendentes: passosPendentes, pendencias: pendencias,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/evolucao.js */

/* >>> js/ordem2/paranormal.js */
/* =====================================================================
   R.A.M.A. — Ordem Paranormal RPG II · paranormal (v9.2)
   Experimental — regra do R.A.M.A.
   ---------------------------------------------------------------------
   O QUE O TEXTO DIZ: o Beta (p. 2) anuncia um sistema paranormal —
   rituais, poderes, objetos amaldiçoados — que NÃO está nos playtests;
   d20 só vem do paranormal (Alpha p. 16; Beta p. 8). A gruta (Beta pp.
   60–71) é o PROCEDIMENTO de uma aventura (encaixar runas acende a
   chama), não um modo geral de conjurar; o ritual de um handout e a
   classificação do compêndio também não são prova de custo.

   Por isso, três classes de entrada, sempre separadas:
     procedimento   documentado numa missão: joga-se pelo desafio da cena
                    (runas etc.), nunca pela conjuração livre
     consulta       referência sem automação (objeto, manifestação)
     experimental   criado pelo Mestre para o MÓDULO EXPERIMENTAL — este
                    sim conjurável, e só com o módulo ligado

   O MÓDULO (desligado por padrão; o Mestre liga na campanha):
     imediato    consome a ação indicada; Mente + Ocultismo/Bruxaria
     elaborado   etapas, componentes e ordem; teste na execução final
     DT e custo  rascunho ajustável: simples 7/1 PD, intermediário 10/3,
                 complexo 13/5 (campanha e ritual mudam)
     custo       cobrado UMA vez na confirmação da execução, também na
                 falha; repetir a mesma operação (opId) não cobra de novo
     efeitos     normal, crítico, falha e falha crítica separados; sem
                 efeito configurado, vai para o Mestre (nada inventado)
     forçar      opcional: antes da rolagem, 2 PV por +1 passo num dado
                 do teste, uma vez; preço e vantagem editáveis; risco de
                 pavor ou consumo de componente como ALTERNATIVA explícita
     elemento    descreve; não concede efeito sozinho
   Nada de círculo, afinidade, custo ou NEX de Ordem I.

   Desligar o módulo bloqueia conjurações novas e preserva rituais,
   histórico e efeitos ativos (o Mestre finaliza ou encerra à mão).
   Copiado para backend/Ordem2.gs (testes/gerar-ordem2-gs.js).
   ===================================================================== */

(function (global) {
  "use strict";

  function K() { return global.RAMAOrdem2Catalogo; }
  function R() { return global.RAMAOrdem2; }
  function M() { return global.RAMAOrdem2Motor; }
  function ME() { return global.RAMAOrdem2Mesa; }
  function P() { return global.RAMAOrdem2Proc; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function obj(v) { return v && typeof v === "object" && !Array.isArray(v) ? v : {}; }
  function texto(v, n) { return String(v === undefined || v === null ? "" : v).slice(0, n || 200); }
  function inteiro(v, a, b, p) { var n = Math.floor(Number(v)); if (!Number.isFinite(n)) return p === undefined ? a : p; return Math.max(a, Math.min(b, n)); }
  function copiar(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function id() { return R().novoId(); }
  function agora() { return new Date().toISOString(); }

  var SELO = "Experimental — regra do R.A.M.A.";
  var ELEMENTOS = ["Sangue", "Morte", "Conhecimento", "Energia", "Medo"];
  var TIPOS = { ritual: "Ritual", poder: "Poder", objeto: "Objeto amaldiçoado" };
  var CLASSES = { experimental: "Experimental (conjurável com o módulo ligado)", procedimento: "Procedimento de missão (joga-se pela cena)", consulta: "Consulta (sem automação)" };
  var COMPLEXIDADES = { simples: "Simples", intermediario: "Intermediário", complexo: "Complexo" };
  var MODOS = { imediato: "Imediato", elaborado: "Elaborado" };
  var DURACOES = { instantaneo: "Instantâneo", rodada: "Até o fim da rodada", cena: "A cena", missao: "A missão", permanente: "Permanente (até encerrar)" };
  var ALVOS = { proprio: "Quem conjura", um: "Um alvo", varios: "Vários alvos", area: "Área (o Mestre escolhe)" };
  var TIPOS_EFEITO = { dano: "Dano", cura: "Cura", condicao: "Condição", passo: "Passo num dado", dado: "Dado bônus guardado", marcador: "Marcador", mestre: "Decisão do Mestre" };
  var RESULTADOS = ["normal", "critico", "falha", "falhaCritica"];
  var CONDICOES = ["caido", "perdeAcao", "inconsciente"];

  /* O rascunho da campanha (todos ajustáveis). */
  function configPadrao() {
    return {
      ativo: false,
      atributo: "mente", pericia: "ocultismo",
      dts: { simples: 7, intermediario: 10, complexo: 13 },
      custos: { simples: 1, intermediario: 3, complexo: 5 },
      forcar: { permitido: false, pv: 2, passos: 1, alternativa: "pv" }, /* pv | pavor | componente */
    };
  }
  function normalizarConfig(x) {
    var c = obj(x), v = configPadrao();
    v.ativo = c.ativo === true;
    v.atributo = K().ATRIBUTOS[c.atributo] ? c.atributo : "mente";
    v.pericia = K().chaveDePericia(texto(c.pericia, 40)) || "ocultismo"; /* v9.4: Bruxaria → Ocultismo */
    var d = obj(c.dts), q = obj(c.custos), f = obj(c.forcar);
    Object.keys(v.dts).forEach(function (k) { v.dts[k] = inteiro(d[k], 0, 40, v.dts[k]); v.custos[k] = inteiro(q[k], 0, 40, v.custos[k]); });
    v.forcar = { permitido: f.permitido === true, pv: inteiro(f.pv, 0, 20, 2), passos: inteiro(f.passos, 1, 2, 1), alternativa: ["pv", "pavor", "componente"].indexOf(f.alternativa) >= 0 ? f.alternativa : "pv" };
    return v;
  }

  function normalizarEfeito(x) {
    var e = obj(x);
    if (!TIPOS_EFEITO[e.tipo]) return null;
    return {
      tipo: e.tipo, valor: texto(e.valor, 20), recurso: e.recurso === "pd" ? "pd" : "pv", danoTipo: e.danoTipo === "emocional" ? "emocional" : "fisico",
      condicao: CONDICOES.indexOf(e.condicao) >= 0 ? e.condicao : "", alvoDado: e.alvoDado === "atributo" || e.alvoDado === "todos" ? e.alvoDado : "pericia", chave: e.alvoDado === "atributo" || e.alvoDado === "todos" ? texto(e.chave, 40) : K().chaveDePericia(texto(e.chave, 40)),
      n: inteiro(e.n, -4, 4, 1), faces: [4, 6, 8, 10, 12, 20].indexOf(Number(e.faces)) >= 0 ? Number(e.faces) : 0, d20: e.d20 === true,
      duracao: DURACOES[e.duracao] ? e.duracao : "", quem: e.quem === "proprio" ? "proprio" : "alvo", texto: texto(e.texto, 600),
    };
  }
  function normalizarEntrada(x) {
    var r = obj(x);
    var nome = texto(r.nome, 120);
    if (!nome) return null;
    var ef = obj(r.efeitos), efeitos = {};
    RESULTADOS.forEach(function (k) { efeitos[k] = lista(ef[k]).map(normalizarEfeito).filter(Boolean).slice(0, 6); });
    return {
      id: texto(r.id, 80) || id(), nome: nome, tipo: TIPOS[r.tipo] ? r.tipo : "ritual", classe: CLASSES[r.classe] ? r.classe : "experimental",
      modo: MODOS[r.modo] ? r.modo : "imediato", complexidade: COMPLEXIDADES[r.complexidade] ? r.complexidade : "simples",
      elementos: lista(r.elementos).filter(function (e) { return ELEMENTOS.indexOf(e) >= 0; }).slice(0, 5),
      escopo: texto(r.escopo, 120), tempo: texto(r.tempo, 60), acao: texto(r.acao, 60) || "uma ação", alcance: texto(r.alcance, 60),
      alvo: ALVOS[r.alvo] ? r.alvo : "um", duracao: DURACOES[r.duracao] ? r.duracao : "instantaneo", gatilho: texto(r.gatilho, 200),
      componentes: lista(r.componentes).map(function (c) { var o = obj(c); return texto(o.nome, 80) ? { nome: texto(o.nome, 80), consome: o.consome === true, etapa: inteiro(o.etapa, 0, 20, 0), item: texto(o.item, 80) } : null; }).filter(Boolean).slice(0, 10),
      etapas: lista(r.etapas).map(function (t) { var o = obj(t); return texto(o.nome, 80) ? { nome: texto(o.nome, 80), acao: texto(o.acao, 60) } : null; }).filter(Boolean).slice(0, 10),
      testePorEtapa: r.testePorEtapa === true, interrompeComDano: r.interrompeComDano !== false,
      dt: r.dt === null || r.dt === undefined || r.dt === "" ? null : inteiro(r.dt, 0, 40, 7),
      custoPd: r.custoPd === null || r.custoPd === undefined || r.custoPd === "" ? null : inteiro(r.custoPd, 0, 40, 1),
      custoPv: inteiro(r.custoPv, 0, 40, 0),
      forcar: r.forcar && typeof r.forcar === "object" ? { pv: inteiro(r.forcar.pv, 0, 20, 2), passos: inteiro(r.forcar.passos, 1, 2, 1), alternativa: ["pv", "pavor", "componente"].indexOf(r.forcar.alternativa) >= 0 ? r.forcar.alternativa : "pv" } : null,
      efeitos: efeitos,
      referencias: lista(r.referencias).map(function (f) { var o = obj(f); return texto(o.fonte, 80) ? { fonte: texto(o.fonte, 80), pagina: texto(o.pagina, 20), nota: texto(o.nota, 300) } : null; }).filter(Boolean).slice(0, 8),
      notas: texto(r.notas, 2000),
      historico: lista(r.historico).map(function (h) { return texto(h, 300); }).slice(-30),
      origem: texto(r.origem, 80), versao: inteiro(r.versao, 1, 9999, 1),
    };
  }
  /* O bloco da ficha: rituais conhecidos (cópias), em andamento, ativos. */
  function normalizarBloco(x) {
    var b = obj(x);
    var em = b.emAndamento && typeof b.emAndamento === "object" ? b.emAndamento : null;
    return {
      rituais: lista(b.rituais).map(normalizarEntrada).filter(Boolean).slice(0, 40),
      emAndamento: em ? { id: texto(em.id, 80) || id(), ritual: texto(em.ritual, 80), etapa: inteiro(em.etapa, 0, 20, 0), alvos: lista(em.alvos).map(String).slice(0, 12), iniciado: texto(em.iniciado, 40), interrompido: em.interrompido === true, motivo: texto(em.motivo, 200), consumidos: lista(em.consumidos).map(String).slice(0, 10) } : null,
      ativos: lista(b.ativos).map(function (a) { var o = obj(a); return o.id ? { id: texto(o.id, 80), ritual: texto(o.ritual, 120), alvos: lista(o.alvos).map(String).slice(0, 12), duracao: DURACOES[o.duracao] ? o.duracao : "cena", efeitos: lista(o.efeitos).map(function (z) { var q = obj(z); return { pid: texto(q.pid, 80), efeitoId: texto(q.efeitoId, 80), descricao: texto(q.descricao, 200) }; }).slice(0, 12), desde: texto(o.desde, 40) } : null; }).filter(Boolean).slice(0, 20),
      historico: lista(b.historico).map(function (h) { var o = obj(h); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-60),
    };
  }
  /* A parte da mesa: config, biblioteca do Mestre, pendências. */
  function normalizarMesa(x) {
    var p = obj(x);
    return {
      biblioteca: lista(p.biblioteca).map(normalizarEntrada).filter(Boolean).slice(0, 80),
      pendentes: lista(p.pendentes).map(function (q) { var o = obj(q); return o.id ? { id: texto(o.id, 80), quem: texto(o.quem, 80), ritual: texto(o.ritual, 120), resultado: texto(o.resultado, 20), alvos: lista(o.alvos).map(String).slice(0, 12), texto: texto(o.texto, 600), estado: o.estado === "resolvido" ? "resolvido" : "pendente", resposta: texto(o.resposta, 600) } : null; }).filter(Boolean).slice(-30),
      historico: lista(p.historico).map(function (h) { var o = obj(h); return { quando: texto(o.quando, 40), texto: texto(o.texto, 400) }; }).slice(-80),
    };
  }

  /* O que a mesa do Mestre vê de cada ficha (vai no resumo). */
  function resumo(b) {
    var p = normalizarBloco(b.paranormal);
    var em = p.emAndamento, rit = em ? p.rituais.filter(function (r) { return r.id === em.ritual; })[0] : null;
    return {
      rituais: p.rituais.slice(0, 12).map(function (r) { return { id: r.id, nome: r.nome, origem: r.origem }; }),
      emAndamento: em ? { ritual: rit ? rit.nome : "?", etapa: em.etapa, total: rit ? Math.max(1, rit.etapas.length) : 1, interrompido: em.interrompido, motivo: em.motivo } : null,
      ativos: p.ativos.map(function (a) { return { id: a.id, ritual: a.ritual, duracao: a.duracao, descricao: a.efeitos.map(function (z) { return z.descricao; }).join("; ") }; }),
    };
  }
  function configDaMesa(e) { return normalizarConfig(e.modulos && e.modulos.paranormal); }
  function dtDe(cfg, r) { return r.dt !== null ? r.dt : cfg.dts[r.complexidade]; }
  function custoDe(cfg, r) { return r.custoPd !== null ? r.custoPd : cfg.custos[r.complexidade]; }
  function forcarDe(cfg, r) { return r.forcar || (cfg.forcar.permitido ? cfg.forcar : null); }

  /* A prévia mostrada antes de confirmar. */
  function previa(e, b, ritual, opcoes) {
    var cfg = configDaMesa(e), o = obj(opcoes);
    var r = normalizarEntrada(ritual);
    var problemas = [];
    if (!cfg.ativo) problemas.push("O módulo paranormal experimental está desligado nesta campanha.");
    if (r.classe !== "experimental") problemas.push(r.classe === "procedimento" ? "É um procedimento de missão: joga-se pela cena (desafio), não pela conjuração livre." : "Entrada de consulta: sem automação.");
    var per = R().pericia(b, cfg.pericia);
    var custo = custoDe(cfg, r);
    var fz = o.forcar ? forcarDe(cfg, r) : null;
    if (o.forcar && !fz) problemas.push("Forçar a conjuração não está habilitado.");
    var pvForcar = fz && fz.alternativa === "pv" ? fz.pv : 0;
    if (M().faltaPara(b, { pd: custo })) problemas.push("PD insuficiente (" + M().pontos(b, "pd") + "/" + M().custoReal(b, custo) + ").");
    if (M().faltaPara(b, { pv: pvForcar + r.custoPv })) problemas.push("PV insuficiente para o custo.");
    var faltaComp = r.componentes.filter(function (c) { return c.item && !c.etapa && !lista(b.itens).some(function (i) { return i.id === c.item || i.nome === c.item; }); }).map(function (c) { return c.nome; });
    if (faltaComp.length) problemas.push("Faltam componentes: " + faltaComp.join(", ") + ".");
    if (fz && fz.alternativa === "componente" && !r.componentes.length) problemas.push("Forçar consumindo componente exige um componente no ritual.");
    return {
      ok: !problemas.length, problemas: problemas, ritual: r,
      acao: r.modo === "elaborado" ? r.etapas.length + " etapa(s): " + r.etapas.map(function (t) { return t.nome + (t.acao ? " (" + t.acao + ")" : ""); }).join(" → ") : r.acao,
      teste: K().ATRIBUTOS[cfg.atributo].nome + " + " + (per ? R().nomeDaPericia(b, per) : K().nomeDaPericia(null, cfg.pericia)),
      dt: dtDe(cfg, r), custoPd: custo, custoPv: r.custoPv + pvForcar,
      forcar: fz ? (fz.alternativa === "pv" ? "+" + fz.passos + " passo por " + fz.pv + " PV" : fz.alternativa === "pavor" ? "+" + fz.passos + " passo, com risco de pavor na falha" : "+" + fz.passos + " passo consumindo um componente") : "",
      alvo: ALVOS[r.alvo], duracao: DURACOES[r.duracao], componentes: r.componentes.map(function (c) { return c.nome + (c.consome ? " (consumido)" : ""); }),
      selo: SELO,
    };
  }

  /* ---------------------------------------------------------------
     AS OPERAÇÕES (mesma porta, mesmo opId)
     --------------------------------------------------------------- */
  function ev(s, t, privado) { s.eventos.push({ texto: String(t), privado: !!privado }); }
  function nome(fichas, pid) { return fichas[pid] ? fichas[pid].nome : "?"; }
  function fichaDe(fichas, pid) { return fichas[pid] ? fichas[pid].bloco : null; }
  function blocoP(b) { if (!b.paranormal || !b.paranormal.rituais) b.paranormal = normalizarBloco(b.paranormal); return b.paranormal; }
  function histFicha(b, t) { var p = blocoP(b); p.historico.push({ quando: agora(), texto: String(t).slice(0, 400) }); p.historico = p.historico.slice(-60); }
  function histMesa(e, t) { e.paranormal.historico.push({ quando: agora(), texto: String(t).slice(0, 400) }); e.paranormal.historico = e.paranormal.historico.slice(-80); ME().log(e, t); }
  function rolarExpr(x, rolar) { return P() ? P().rolarExpr(x, rolar) : { total: Number(x) || 0, faces: [], expr: String(x) }; }

  function garantir(e) { if (!e.paranormal || !Array.isArray(e.paranormal.biblioteca)) e.paranormal = normalizarMesa(e.paranormal); if (!e.modulos) e.modulos = {}; }
  function OP(nome, fn, o) { ME().registrarOperacao(nome, function (e) { garantir(e); return fn.apply(null, arguments); }, o); }

  if (ME()) {
    ME().gancho("normalizar", function (v, b) { v.paranormal = normalizarMesa(b.paranormal); });
    ME().gancho("vista", function (v, e, papel) {
      garantir(e);
      /* A biblioteca é do Mestre; quem joga vê a configuração e as próprias pendências. */
      v.paranormal = { biblioteca: [], historico: e.paranormal.historico.slice(-20), pendentes: e.paranormal.pendentes.filter(function (q) { return lista(papel.pode).indexOf(q.quem) >= 0; }).map(function (q) { return { id: q.id, quem: q.quem, ritual: q.ritual, estado: q.estado, resposta: q.resposta }; }) };
    });

    OP("paranormalConfigurar", function (e, fichas, o, papel, rolar, s) {
      e.modulos = e.modulos || {};
      var antes = configDaMesa(e);
      var novo = normalizarConfig(Object.assign({}, antes, obj(o.config), { dts: Object.assign({}, antes.dts, obj(obj(o.config).dts)), custos: Object.assign({}, antes.custos, obj(obj(o.config).custos)), forcar: Object.assign({}, antes.forcar, obj(obj(o.config).forcar)) }));
      e.modulos.paranormal = novo;
      var t = "Paranormal (experimental): " + (novo.ativo ? "ligado" : "desligado") + " · DT/custo " + ["simples", "intermediario", "complexo"].map(function (k) { return novo.dts[k] + "/" + novo.custos[k] + " PD"; }).join(", ") + (novo.forcar.permitido ? " · forçar: " + novo.forcar.alternativa : "") + ".";
      if (antes.ativo && !novo.ativo) t += " Conjurações novas bloqueadas; rituais, histórico e efeitos ativos ficam (encerre os ativos à mão).";
      histMesa(e, t); ev(s, t);
    }, { mestre: true, semFicha: true, rev: true });

    OP("ritualSalvar", function (e, fichas, o, papel, rolar, s) {
      var r = normalizarEntrada(o.ritual);
      if (!r) return { ok: false, motivo: "Dê um nome ao ritual." };
      var i = e.paranormal.biblioteca.map(function (x) { return x.id; }).indexOf(r.id);
      if (i >= 0) { r.versao = e.paranormal.biblioteca[i].versao + 1; r.historico = e.paranormal.biblioteca[i].historico.concat(["v" + r.versao + " salva em " + agora().slice(0, 10)]).slice(-30); e.paranormal.biblioteca[i] = r; }
      else { r.historico = ["criada em " + agora().slice(0, 10)]; e.paranormal.biblioteca.push(r); }
      ev(s, "Biblioteca: " + r.nome + " (" + CLASSES[r.classe] + ").", true);
      s.resultado.ritual = r.id;
    }, { mestre: true, semFicha: true });
    OP("ritualRemover", function (e, fichas, o, papel, rolar, s) {
      e.paranormal.biblioteca = e.paranormal.biblioteca.filter(function (x) { return x.id !== o.id; });
      ev(s, "Removido da biblioteca (as cópias nas fichas ficam).", true);
    }, { mestre: true, semFicha: true });
    /* Ensinar: uma CÓPIA vai para a ficha (exporta junto; a biblioteca pode mudar depois). */
    OP("ritualEnsinar", function (e, fichas, o, papel, rolar, s) {
      var r = e.paranormal.biblioteca.filter(function (x) { return x.id === o.ritual; })[0];
      if (!r) return { ok: false, motivo: "Ritual não encontrado na biblioteca." };
      var para = lista(o.para).map(String).filter(function (pid) { return fichas[pid]; });
      if (!para.length) return { ok: false, motivo: "Para quem?" };
      para.forEach(function (pid) {
        var p = blocoP(fichas[pid].bloco);
        var copia = normalizarEntrada(Object.assign(copiar(r), { origem: r.id }));
        p.rituais = p.rituais.filter(function (x) { return x.origem !== r.id; }).concat([copia]);
        histFicha(fichas[pid].bloco, "Aprendeu " + r.nome + " (v" + r.versao + ").");
      });
      ev(s, r.nome + " ensinado a " + para.map(function (x) { return nome(fichas, x); }).join(", ") + ".");
      histMesa(e, r.nome + " ensinado a " + para.map(function (x) { return nome(fichas, x); }).join(", ") + ".");
    }, { mestre: true });

    /* CONJURAR (imediato) ou COMEÇAR (elaborado). Sem `confirmar`: só a prévia. */
    OP("conjurar", function (e, fichas, o, papel, rolar, s, ctx) {
      var pid = String(o.quem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
      var p = blocoP(b);
      var r = p.rituais.filter(function (x) { return x.id === o.ritual; })[0];
      if (!r) return { ok: false, motivo: "Ritual não encontrado na ficha." };
      var pv = previa(e, b, r, { forcar: !!o.forcar });
      s.resultado.previa = pv;
      /* Refeito depois de parar no meio: a ficha que já gravou pagou e gastou os componentes. */
      if (!pv.ok && !(ctx && ME().jaGravou(ctx, pid))) return { ok: false, motivo: pv.problemas.join(" ") };
      if (o.confirmar !== true) { ev(s, "Prévia: " + r.nome + " — " + pv.teste + " DT " + pv.dt + ", " + pv.custoPd + " PD" + (pv.custoPv ? " e " + pv.custoPv + " PV" : "") + "."); return; }
      if (r.modo === "elaborado") {
        if (p.emAndamento && !p.emAndamento.interrompido) return { ok: false, motivo: "Já há um ritual em andamento: conclua ou interrompa." };
        p.emAndamento = { id: id(), ritual: r.id, etapa: 0, alvos: lista(o.alvos).map(String), iniciado: agora(), interrompido: false, motivo: "", consumidos: [] };
        histFicha(b, "Começa " + r.nome + " (elaborado, " + r.etapas.length + " etapa(s)).");
        ev(s, nome(fichas, pid) + " começa " + r.nome + ": etapa 1 de " + Math.max(1, r.etapas.length) + " — " + ((r.etapas[0] || {}).nome || "preparo") + ".");
        ME().log(e, nome(fichas, pid) + " começa o ritual " + r.nome + ".");
        return;
      }
      return executar(e, fichas, o, papel, rolar, s, ctx, b, pid, r, lista(o.alvos).map(String));
    });
    OP("ritualEtapa", function (e, fichas, o, papel, rolar, s, ctx) {
      var pid = String(o.quem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Você não conduz este personagem." };
      var p = blocoP(b), em = p.emAndamento;
      /* A execução parou no meio, com a ficha já gravada: ela já não está em andamento. */
      var parada = ME().jaGravou(ctx, pid) ? obj(obj(obj(ctx).inicio).falta).execucao : null;
      var rp = parada ? p.rituais.filter(function (x) { return x.id === parada.ritual; })[0] : null;
      if (rp) return executar(e, fichas, o, papel, rolar, s, ctx, b, pid, rp, lista(parada.alvos).map(String));
      if (!em) return { ok: false, motivo: "Nenhum ritual em andamento." };
      if (em.interrompido) return { ok: false, motivo: "O ritual foi interrompido: recomece." };
      if (!configDaMesa(e).ativo) return { ok: false, motivo: "O módulo está desligado: o Mestre decide como encerrar o ritual em andamento." };
      var r = p.rituais.filter(function (x) { return x.id === em.ritual; })[0];
      if (!r) return { ok: false, motivo: "Ritual não encontrado." };
      var total = Math.max(1, r.etapas.length);
      if (o.etapa !== undefined && inteiro(o.etapa, 0, 20, -1) !== em.etapa) return { ok: false, motivo: "Fora de ordem: a etapa agora é a " + (em.etapa + 1) + "." };
      /* Componentes daquela etapa. */
      var falta = r.componentes.filter(function (c) { return c.etapa === em.etapa + 1 && c.item && !lista(b.itens).some(function (i) { return i.id === c.item || i.nome === c.item; }); });
      if (falta.length) return { ok: false, motivo: "Falta o componente: " + falta.map(function (c) { return c.nome; }).join(", ") + "." };
      r.componentes.filter(function (c) { return c.etapa === em.etapa + 1 && c.consome; }).forEach(function (c) { consumir(b, c); em.consumidos.push(c.nome); });
      if (r.testePorEtapa && em.etapa < total - 1) {
        return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: pedidoDoRitual(e, b, r, null), contexto: { proc: { tipo: "ritualEtapa", ritual: r.id, etapa: em.etapa } }, confirmar: o.confirmar }, papel, rolar, s, ctx);
      }
      if (em.etapa < total - 1) {
        em.etapa++;
        ev(s, nome(fichas, pid) + ": etapa " + em.etapa + " de " + total + " feita (" + ((r.etapas[em.etapa - 1] || {}).nome || "") + "). Próxima: " + ((r.etapas[em.etapa] || {}).nome || "a execução") + ".");
        return;
      }
      /* Última etapa: a execução, com o custo e o teste. */
      if (o.confirmar !== true) { var pv = previa(e, b, r, { forcar: !!o.forcar }); s.resultado.previa = pv; ev(s, "Prévia da execução final: DT " + pv.dt + ", " + pv.custoPd + " PD."); return; }
      p.emAndamento = null;
      return executar(e, fichas, o, papel, rolar, s, ctx, b, pid, r, em.alvos);
    });
    OP("ritualInterromper", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.quem || o.personagem || ""), b = fichaDe(fichas, pid);
      if (!b || !ME().podeAgir(papel, pid)) return { ok: false, motivo: "Sem permissão." };
      var em = blocoP(b).emAndamento;
      if (!em) return { ok: false, motivo: "Nenhum ritual em andamento." };
      interromper(b, texto(o.motivo, 200) || (papel.mestre ? "interrompido pelo Mestre" : "interrompido por quem conjura"), s, nome(fichas, pid));
      if (o.descartar) blocoP(b).emAndamento = null;
    });
    OP("efeitoRitualEncerrar", function (e, fichas, o, papel, rolar, s) {
      var pid = String(o.personagem || ""), b = fichaDe(fichas, pid);
      if (!b) return { ok: false, motivo: "Personagem não encontrado." };
      var p = blocoP(b);
      var a = p.ativos.filter(function (x) { return x.id === o.efeito; })[0];
      if (!a) return { ok: false, motivo: "Efeito não encontrado." };
      a.efeitos.forEach(function (z) { var bz = fichaDe(fichas, z.pid); if (bz) bz.efeitos = bz.efeitos.filter(function (x) { return x.id !== z.efeitoId; }); });
      p.ativos = p.ativos.filter(function (x) { return x.id !== a.id; });
      var t = a.ritual + ": efeito " + (o.como === "finalizar" ? "finalizado" : "encerrado") + " pelo Mestre.";
      histFicha(b, t); histMesa(e, nome(fichas, pid) + " · " + t); ev(s, t);
    }, { mestre: true });
    OP("pendenteRitual", function (e, fichas, o, papel, rolar, s) {
      var q = e.paranormal.pendentes.filter(function (x) { return x.id === o.id; })[0];
      if (!q || q.estado !== "pendente") return { ok: false, motivo: "Pendência não encontrada." };
      q.estado = "resolvido"; q.resposta = texto(o.resposta, 600) || "Resolvido pelo Mestre.";
      histMesa(e, "Ritual " + q.ritual + " (" + q.resultado + "): " + q.resposta);
      ev(s, "Pendência resolvida.");
    }, { mestre: true });
  }

  function consumir(b, c) {
    if (!c.item) return;
    var it = lista(b.itens).filter(function (i) { return i.id === c.item || i.nome === c.item; })[0];
    if (!it) return;
    if (it.quantidade !== null && it.quantidade > 1) it.quantidade--;
    else b.itens = b.itens.filter(function (i) { return i !== it; });
  }
  function interromper(b, motivo, s, nomePc) {
    var em = blocoP(b).emAndamento;
    if (!em || em.interrompido) return;
    em.interrompido = true; em.motivo = motivo;
    histFicha(b, "Ritual interrompido (" + motivo + "); nenhum custo de execução foi cobrado" + (em.consumidos.length ? "; componentes já gastos: " + em.consumidos.join(", ") : "") + ".");
    if (s) ev(s, (nomePc || "") + ": ritual interrompido (" + motivo + ").");
  }
  /* Dano em quem conduz um ritual elaborado que se interrompe com dano. */
  if (M()) {
    var aplicarDanoOriginal = M().aplicarDano;
    M().aplicarDano = function (b, o) {
      var r = aplicarDanoOriginal.apply(null, arguments);
      try {
        var em = b && b.paranormal && b.paranormal.emAndamento;
        if (em && !em.interrompido && Number(obj(o).valor) > 0) {
          var rit = lista(b.paranormal.rituais).filter(function (x) { return x.id === em.ritual; })[0];
          if (rit && rit.interrompeComDano) { interromper(b, "sofreu dano", null); r.push({ texto: "O ritual em andamento foi interrompido pelo dano.", privado: false }); }
        }
      } catch (erro) { /* sem ritual, nada */ }
      return r;
    };
  }

  function pedidoDoRitual(e, b, r, forcar) {
    var cfg = configDaMesa(e);
    var per = R().pericia(b, cfg.pericia);
    var passos = [];
    if (forcar) { var fz = forcarDe(cfg, r); passos.push({ alvo: forcar.dado === "atributo" ? "atributo" : "pericia", n: fz.passos, fonte: "Forçar a conjuração (" + SELO + ")" }); }
    return { atributo: cfg.atributo, pericia: per ? per.id : "", dt: dtDe(cfg, r), rotulo: r.nome + " (" + COMPLEXIDADES[r.complexidade].toLowerCase() + ")", passos: passos };
  }
  /* A execução: cobra UMA vez (também na falha) e rola; os efeitos saem
     depois do teste valer (escolhas pós-rolagem incluídas). */
  function executar(e, fichas, o, papel, rolar, s, ctx, b, pid, r, alvos) {
    var cfg = configDaMesa(e);
    var fz = o.forcar ? forcarDe(cfg, r) : null;
    var pedido = pedidoDoRitual(e, b, r, fz ? obj(o.forcar) : null);
    var mt = M().montar(b, pedido, { permitir20: false });
    if (!mt.ok) return mt;
    var custos = { pd: custoDe(cfg, r), pv: r.custoPv + (fz && fz.alternativa === "pv" ? fz.pv : 0) };
    if (!ME().jaGravou(ctx, pid) && M().faltaPara(b, custos)) return { ok: false, motivo: "Custo não pode ser pago." };
    if (fz && fz.alternativa === "componente") { var c = r.componentes[0]; if (c) consumir(b, c); }
    M().pagarCustos(b, custos);
    r.componentes.filter(function (c) { return c.consome && !c.etapa; }).forEach(function (c) { consumir(b, c); });
    var execId = id();
    histFicha(b, "Conjura " + r.nome + ": custo " + custos.pd + " PD" + (custos.pv ? " e " + custos.pv + " PV" : "") + " (cobrado na confirmação).");
    ev(s, nome(fichas, pid) + " conjura " + r.nome + " — paga " + custos.pd + " PD" + (custos.pv ? " e " + custos.pv + " PV" : "") + ".");
    s.inicio = ME().comecoDoUso(e, o, { nome: r.nome, para: "", execucao: { ritual: r.id, alvos: alvos } });
    return ME().OPERACOES.teste(e, fichas, { quem: pid, pedido: pedido, contexto: { proc: { tipo: "ritual", ritual: r.id, alvos: alvos, execucao: execId, pavorNaFalha: !!(fz && fz.alternativa === "pavor") } }, confirmar: o.confirmar === true && o.aguardar !== true }, papel, rolar, s, ctx);
  }

  /* O teste VALEU: os efeitos do resultado. */
  if (ME()) ME().gancho("aoFinalizar", function (e, fichas, t, res, s, rolar, ctx) {
    var cx = obj(t.contexto.proc);
    if (cx.tipo === "ritual" || cx.tipo === "ritualEtapa") garantir(e);
    var b = fichaDe(fichas, t.quem);
    if (!b) return;
    if (cx.tipo === "ritualEtapa") {
      var em = blocoP(b).emAndamento;
      if (!em) return;
      if (res.sucesso) { em.etapa++; ev(s, t.nome + ": etapa " + em.etapa + " feita."); }
      else interromper(b, "falhou na etapa " + (em.etapa + 1), s, t.nome);
      return;
    }
    if (cx.tipo !== "ritual") return;
    var r = blocoP(b).rituais.filter(function (x) { return x.id === cx.ritual; })[0];
    if (!r) return;
    var chave = res.critico ? "critico" : res.falhaCritica ? "falhaCritica" : res.sucesso ? "normal" : "falha";
    var efeitos = r.efeitos[chave];
    if (chave === "critico" && !efeitos.length) efeitos = r.efeitos.normal; /* sem crítico próprio, vale o normal — e o Mestre é avisado */
    var nomeRes = { normal: "sucesso", critico: "crítico", falha: "falha", falhaCritica: "falha crítica" }[chave];
    if (cx.pavorNaFalha && res.sucesso === false) M().darPavor(b).forEach(function (y) { ev(s, t.nome + " (forçou com risco de pavor): " + y.texto); });
    histFicha(b, r.nome + ": " + nomeRes + " (" + res.total + " vs DT " + res.dt + ").");
    if (!efeitos.length) {
      pendente(e, t.quem, r, chave, cx.alvos, "Efeito de " + nomeRes + " não configurado: o Mestre decide.");
      ev(s, r.nome + ": " + nomeRes + " — sem efeito configurado; o Mestre decide (nada é inventado).");
      return;
    }
    if (chave === "critico" && !r.efeitos.critico.length) pendente(e, t.quem, r, chave, cx.alvos, "Crítico sem efeito próprio: aplicado o efeito normal; o Mestre pode acrescentar algo.");
    var ativo = { id: id(), ritual: r.nome, alvos: cx.alvos.slice(), duracao: r.duracao, efeitos: [], desde: agora() };
    efeitos.forEach(function (ef) { aplicarEfeito(e, fichas, t.quem, r, ef, cx.alvos, rolar, s, ativo, chave, ctx); });
    if (ativo.efeitos.length && r.duracao !== "instantaneo") blocoP(b).ativos.push(ativo);
  });
  function pendente(e, quem, r, resultado, alvos, txt) {
    e.paranormal.pendentes.push({ id: id(), quem: quem, ritual: r.nome, resultado: resultado, alvos: lista(alvos).slice(), texto: txt, estado: "pendente", resposta: "" });
    e.paranormal.pendentes = e.paranormal.pendentes.slice(-30);
  }
  /* Alvos: personagens da mesa (ids) ou participantes do combate (npc-…). */
  function blocosDosAlvos(e, fichas, quem, ef, alvos) {
    if (ef.quem === "proprio" || !lista(alvos).length) return [{ pid: quem, b: fichaDe(fichas, quem), nome: nome(fichas, quem) }];
    return lista(alvos).map(function (a) {
      if (fichas[a]) return { pid: a, b: fichaDe(fichas, a), nome: nome(fichas, a) };
      var pa = ME().participante(e, a);
      return pa ? { pid: pa.tipo === "pc" ? pa.personagemId : "", b: ME().blocoDoAtor(e, fichas, pa), nome: pa.nome } : null;
    }).filter(function (x) { return x && x.b; });
  }
  var EXPIRA_DE = { instantaneo: "teste", rodada: "rodada", cena: "cena", missao: "missao", permanente: "permanente" };
  function aplicarEfeito(e, fichas, quem, r, ef, alvos, rolar, s, ativo, chave, ctx) {
    if (ef.tipo === "mestre") { pendente(e, quem, r, chave, alvos, ef.texto || "O Mestre narra o efeito."); ev(s, r.nome + ": " + (ef.texto || "efeito narrado pelo Mestre") + " — aguardando o Mestre."); return; }
    /* Refeito em outra cena, só a cura ainda chega. */
    if (ef.tipo !== "cura" && !ME().mesmaCena(e, ctx)) { ev(s, r.nome + ": o efeito era da cena que já passou."); return; }
    blocosDosAlvos(e, fichas, quem, ef, alvos).forEach(function (a) {
      if (ef.tipo === "dano") { var d = rolarExpr(ef.valor, rolar); M().aplicarDano(a.b, { valor: d.total, tipo: ef.danoTipo, externo: true }).forEach(function (y) { ev(s, a.nome + " (" + r.nome + ", " + (d.faces.length ? d.expr + " [" + d.faces.join(", ") + "]" : d.total) + "): " + y.texto); }); return; }
      if (ef.tipo === "cura") { var c = rolarExpr(ef.valor, rolar); var n = M().curar(a.b, ef.recurso, c.total); ev(s, a.nome + " recupera " + n + " " + ef.recurso.toUpperCase() + " (" + r.nome + ")."); return; }
      if (ef.tipo === "condicao" && ef.condicao) { if (ef.condicao === "perdeAcao") a.b.estado.perdeAcao = 2; else a.b.estado[ef.condicao] = true; ev(s, a.nome + ": " + (R().NOMES_CONDICAO[ef.condicao] || ef.condicao) + " (" + r.nome + ")."); return; }
      if (ef.tipo === "passo" || ef.tipo === "marcador") {
        var eff = R().normalizarEfeito({ tipo: ef.alvoDado === "atributo" ? "passoAtributo" : ef.alvoDado === "todos" ? "passoTodos" : "passoPericia", alvo: ef.chave, n: ef.n, expira: EXPIRA_DE[ef.duracao || r.duracao] || "cena", fonte: r.nome + " (ritual experimental)", d20: ef.d20 });
        if (eff) { a.b.efeitos.push(eff); if (ativo && a.pid) ativo.efeitos.push({ pid: a.pid, efeitoId: eff.id, descricao: (ef.n > 0 ? "+" : "") + ef.n + " passo" + (ef.chave ? " em " + ef.chave : "") + (ef.d20 ? " (pode chegar a d20)" : "") }); ev(s, a.nome + ": " + (ef.n > 0 ? "+" : "") + ef.n + " passo" + (ef.chave ? " em " + ef.chave : "") + " (" + r.nome + ")."); }
        return;
      }
      if (ef.tipo === "dado" && ef.faces) { a.b.estado.reservas.push({ id: id(), faces: ef.faces, fonte: r.nome + " (ritual)", expira: EXPIRA_DE[ef.duracao || r.duracao] || "cena", alvo: ef.texto || "" }); ev(s, a.nome + " guarda +d" + ef.faces + " (" + r.nome + ")."); }
    });
  }

  global.RAMAOrdem2Paranormal = {
    SELO: SELO, ELEMENTOS: ELEMENTOS, TIPOS: TIPOS, CLASSES: CLASSES, COMPLEXIDADES: COMPLEXIDADES, MODOS: MODOS, DURACOES: DURACOES, ALVOS: ALVOS, TIPOS_EFEITO: TIPOS_EFEITO, RESULTADOS: RESULTADOS, CONDICOES: CONDICOES,
    configPadrao: configPadrao, normalizarConfig: normalizarConfig, configDaMesa: configDaMesa,
    normalizarEntrada: normalizarEntrada, normalizarBloco: normalizarBloco, normalizarMesa: normalizarMesa, normalizarEfeito: normalizarEfeito,
    previa: previa, dtDe: dtDe, custoDe: custoDe, resumo: resumo,
  };
})(typeof window !== "undefined" ? window : globalThis);
/* <<< js/ordem2/paranormal.js */
