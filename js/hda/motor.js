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
