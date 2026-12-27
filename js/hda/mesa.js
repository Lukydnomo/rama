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
