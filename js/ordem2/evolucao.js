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
