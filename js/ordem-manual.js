/* =====================================================================
   R.A.M.A. — a ordem manual de Personagens
   ---------------------------------------------------------------------
   A CONTA, sem tela e sem planilha, da organização do modo Ícones: a
   sequência da tela inicial (pastas e personagens soltos, misturados) e
   a de dentro de cada pasta. O site usa para mostrar o resultado de um
   gesto na hora; o servidor (backend/Codigo.gs, a cópia entre os
   marcadores) usa a MESMA conta para gravar.

   COMO A ORDEM É GUARDADA
     Um número por pasta e por personagem (`posicao`), válido dentro do
     lugar em que ele está. Entre dois vizinhos há folga (PASSO): pôr
     alguém no meio muda um número só. Sem número:
       · conta que nunca organizou: a ordem em que a página já mostrava —
         as pastas por nome, depois as fichas da mais recente para a mais
         antiga;
       · conta organizada: quem é novo fica no fim, do mais antigo para o
         mais novo, sem mexer em ninguém.

   O PEDIDO DIZ A INTENÇÃO, não a lista inteira: "este, daqui para ali,
   antes daquele". Por isso dois aparelhos com telas diferentes não
   desfazem o que o outro fez. Quem disputa é o MESMO item: se outra tela
   o moveu desde que a pessoa olhou (`mexidos`) ou se ele não está mais
   de onde saiu (`de`), volta `organizacao_mudou` — a não ser que já
   esteja exatamente onde o pedido o queria. Ser empurrado pelos vizinhos
   ou renumerado não é ter sido movido.

     estado   { pastas: [{ id, nome, posicao, criadoEm }],
                personagens: [{ id, pastaId, posicao, criadoEm, atualizadoEm }],
                vista: ["p:…", "c:…"] }     // opcional: a ordem que a
                                            // pessoa via, só para a 1ª vez
     chave    "p:<id>" de pasta, "c:<id>" de personagem

     sequencia(estado) → { raiz: [chave…], dentro: { pastaId: [chave…] } }
     aplicar(estado, pedido) → { ok, estado, mudou, pastas: { id: posicao },
                                 personagens: { id: { pastaId, posicao } } }
                             | { ok: false, erro }

   Os pedidos:
     { tipo: "mover", item, de, para, antes, depois, lugar }
         `lugar` diz o que a pessoa escolheu: "inicio", "fim" ou "entre"
         os vizinhos `depois` (o de trás) e `antes` (o da frente). Vizinho
         que sumiu ou que outra tela moveu não serve de referência: vale o
         outro; sem nenhum, só "inicio" e "fim" ainda dizem um lugar — o
         resto volta como `destino_mudou`, nunca vira "no fim".
     { tipo: "juntar", alvo, item, de, pasta: { id, nome, criadoEm } }
         Os dois participam: se outra tela moveu qualquer um deles, volta
         `organizacao_mudou`, com quem mudou em `itens` (o alvo primeiro).
     { tipo: "excluir_pasta", pastaId }
     { tipo: "fixar" }
   Em qualquer um, `mexidos: { chave: true }`: o que OUTRAS telas moveram
   depois do que esta pessoa viu. O resultado traz `movidos`, as chaves
   que o pedido moveu por vontade de alguém.
   ===================================================================== */

(function (global) {
  "use strict";

  var PASSO = 65536;

  function lista(v) { return Array.isArray(v) ? v : []; }
  function texto(v) { return v === null || v === undefined ? "" : String(v); }
  function daPasta(id) { return "p:" + texto(id); }
  function doPersonagem(id) { return "c:" + texto(id); }
  function idDa(chave) { return texto(chave).slice(2); }
  function ehPasta(chave) { return texto(chave).slice(0, 2) === "p:"; }

  function numero(v) {
    if (v === null || v === undefined || v === "") return null;
    var n = Number(v);
    return isFinite(n) ? n : null;
  }

  /* Uma cópia só com o que a conta usa. O vínculo com uma pasta que não
     existe vale como "fora de pasta". */
  function ler(estado) {
    var e = estado || {}, existe = {};
    var pastas = lista(e.pastas).map(function (p) {
      existe[texto(p.id)] = true;
      return { id: texto(p.id), nome: texto(p.nome), criadoEm: texto(p.criadoEm), posicao: numero(p.posicao) };
    });
    return {
      pastas: pastas,
      personagens: lista(e.personagens).map(function (c) {
        return { id: texto(c.id), pastaId: existe[texto(c.pastaId)] ? texto(c.pastaId) : "", posicao: numero(c.posicao), criadoEm: texto(c.criadoEm), atualizadoEm: texto(c.atualizadoEm) };
      }),
      vista: lista(e.vista).map(texto),
    };
  }

  function fixada(e) {
    return lista(e.pastas).concat(lista(e.personagens)).some(function (x) { return numero(x.posicao) !== null; });
  }

  function comparar(a, b) { return a < b ? -1 : a > b ? 1 : 0; }

  /* A ordem de um lugar. */
  function comparador(e) {
    var organizada = fixada(e), visto = {};
    if (!organizada) e.vista.forEach(function (k, i) { visto[k] = i; });
    return function (a, b) {
      if (a.posicao !== null && b.posicao !== null) return a.posicao - b.posicao || comparar(a.chave, b.chave);
      if (a.posicao !== null) return -1;
      if (b.posicao !== null) return 1;
      if (organizada) return comparar(a.x.criadoEm, b.x.criadoEm) || comparar(a.chave, b.chave);
      var va = visto[a.chave], vb = visto[b.chave];
      if (va !== undefined && vb !== undefined) return va - vb;
      if (a.pasta !== b.pasta) return a.pasta ? -1 : 1;
      if (a.pasta) return a.x.nome.localeCompare(b.x.nome, "pt-BR", { sensitivity: "base" }) || comparar(a.chave, b.chave);
      return comparar(b.x.atualizadoEm, a.x.atualizadoEm) || comparar(a.chave, b.chave);
    };
  }

  function lugares(e) {
    var raiz = [], dentro = {};
    e.pastas.forEach(function (p) {
      dentro[p.id] = [];
      raiz.push({ chave: daPasta(p.id), pasta: true, x: p, posicao: p.posicao });
    });
    e.personagens.forEach(function (c) {
      (c.pastaId ? dentro[c.pastaId] : raiz).push({ chave: doPersonagem(c.id), pasta: false, x: c, posicao: c.posicao });
    });
    var ordem = comparador(e);
    raiz.sort(ordem);
    Object.keys(dentro).forEach(function (k) { dentro[k].sort(ordem); });
    return { raiz: raiz, dentro: dentro };
  }

  function chaves(l) { return l.map(function (i) { return i.chave; }); }

  function sequencia(estado) {
    var l = lugares(ler(estado)), dentro = {};
    Object.keys(l.dentro).forEach(function (k) { dentro[k] = chaves(l.dentro[k]); });
    return { raiz: chaves(l.raiz), dentro: dentro };
  }

  /* Dá número a quem está sem (ou fora de ordem), mexendo no mínimo de
     gente. Sem folga entre os vizinhos, renumera o lugar. A biblioteca de
     Homebrew (js/homebrew-arvore.js) usa esta e a `indicePedido`. */
  function numerar(l) {
    var anterior = null;
    for (var i = 0; i < l.length; i++) {
      if (l[i].posicao !== null && (anterior === null || l[i].posicao > anterior)) { anterior = l[i].posicao; continue; }
      var k = i;
      while (k < l.length && (l[k].posicao === null || (anterior !== null && l[k].posicao <= anterior))) k++;
      var vagos = k - i, j;
      if (k >= l.length) {
        for (j = 0; j < vagos; j++) l[i + j].posicao = (anterior === null ? 0 : anterior) + PASSO * (j + 1);
      } else {
        var fim = l[k].posicao, base = anterior === null ? fim - PASSO * (vagos + 1) : anterior;
        var folga = Math.floor((fim - base) / (vagos + 1));
        if (folga < 1) {
          l.forEach(function (x, n) { x.posicao = PASSO * (n + 1); });
          return;
        }
        for (j = 0; j < vagos; j++) l[i + j].posicao = base + folga * (j + 1);
      }
      i = k - 1;
      anterior = l[i].posicao;
    }
  }

  /* O que ficou diferente do que estava guardado. */
  function resultado(antes, e, movidos, extra) {
    var eraP = {}, eraC = {}, r = { ok: true, estado: e, pastas: {}, personagens: {}, mudou: false, movidos: movidos || [] };
    antes.pastas.forEach(function (p) { eraP[p.id] = p.posicao; });
    antes.personagens.forEach(function (c) { eraC[c.id] = c; });
    e.pastas.forEach(function (p) { if (eraP[p.id] !== p.posicao) { r.pastas[p.id] = p.posicao; r.mudou = true; } });
    e.personagens.forEach(function (c) {
      var era = eraC[c.id];
      if (era.posicao !== c.posicao || era.pastaId !== c.pastaId) { r.personagens[c.id] = { pastaId: c.pastaId, posicao: c.posicao }; r.mudou = true; }
    });
    Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; });
    if (extra) r.mudou = true;
    return r;
  }

  function devolver(l) { l.forEach(function (i) { i.x.posicao = i.posicao; }); }

  function falha(erro, extra) { return Object.assign({ ok: false, erro: erro }, extra || {}); }

  function achar(l, id) { return l.filter(function (x) { return x.id === id; })[0] || null; }
  function onde(l, chave) {
    for (var i = 0; i < l.length; i++) if (l[i].chave === chave) return i;
    return -1;
  }

  /* Onde o pedido cai na lista de destino (já sem o próprio item), ou -1:
     o lugar que a pessoa escolheu não existe mais. */
  function indicePedido(l, o, mexidos) {
    function vizinho(k) { return k && !mexidos[texto(k)] ? onde(l, texto(k)) : -1; }
    var a = vizinho(o.antes), d = vizinho(o.depois), lugar = o.lugar || (o.antes || o.depois ? "entre" : "fim");
    if (a >= 0 && d >= 0) return d < a ? a : -1;
    if (a >= 0) return a;
    if (d >= 0) return d + 1;
    return lugar === "inicio" ? 0 : lugar === "fim" ? l.length : -1;
  }

  function aplicar(estado, pedido) {
    var antes = ler(estado), e = ler(estado), o = pedido || {}, mexidos = o.mexidos || {};
    var l = lugares(e);
    function lugar(pastaId) { return pastaId ? l.dentro[pastaId] : l.raiz; }

    /* A primeira vez fixa a ordem que a pessoa via em todos os lugares:
       numerar só um deles faria os outros mudarem de critério. */
    if (!fixada(e)) {
      [l.raiz].concat(Object.keys(l.dentro).map(function (k) { return l.dentro[k]; })).forEach(function (x) { numerar(x); devolver(x); });
    }
    e.vista = [];

    if (o.tipo === "fixar") return resultado(antes, e);

    if (o.tipo === "mover") {
      var item = texto(o.item), para = texto(o.para), pasta = ehPasta(item);
      var x = achar(pasta ? e.pastas : e.personagens, idDa(item));
      if (!x) return falha(pasta ? "pasta_nao_encontrada" : "nao_encontrado");
      if (pasta && para) return falha("dados_invalidos");
      if (para && !l.dentro[para]) return falha("pasta_nao_encontrada");
      var esta = pasta ? "" : x.pastaId;
      var saiu = !pasta && o.de !== undefined && esta !== texto(o.de);
      var origem = lugar(esta), destino = lugar(para);
      /* "Levar para a pasta", sem dizer onde: estar nela já é o pedido. */
      var semLugar = !o.antes && !o.depois && !o.lugar;
      if (saiu && esta === para && semLugar) return resultado(antes, antes);
      var i = onde(origem, item), eu = origem[i];
      var eraAntes = chaves(destino).join(" ");
      origem.splice(i, 1);
      var cai = indicePedido(destino, o, mexidos);
      if (cai >= 0) destino.splice(cai, 0, eu);
      /* Já está lá: a repetição do mesmo pedido, ou outro aparelho com a
         mesma ideia. Em outro lugar: quem decide é a pessoa. */
      if (cai >= 0 && origem === destino && chaves(destino).join(" ") === eraAntes) return resultado(antes, fixada(antes) ? antes : e);
      if (saiu || mexidos[item]) return falha("organizacao_mudou", { pastaId: esta || null });
      if (cai < 0) return falha("destino_mudou", { pastaId: esta || null });
      eu.posicao = null;
      if (!pasta) x.pastaId = para;
      numerar(destino);
      devolver(destino);
      return resultado(antes, e, [item]);
    }

    if (o.tipo === "juntar") {
      var alvo = achar(e.personagens, idDa(o.alvo)), outro = achar(e.personagens, idDa(o.item)), nova = o.pasta || {};
      if (!alvo || !outro) return falha("nao_encontrado");
      if (alvo === outro || !nova.id || ehPasta(o.alvo) || ehPasta(o.item)) return falha("dados_invalidos");
      var mudaram = [];
      if (alvo.pastaId || mexidos[doPersonagem(alvo.id)]) mudaram.push(alvo);
      if (outro.pastaId !== texto(o.de) || mexidos[doPersonagem(outro.id)]) mudaram.push(outro);
      if (mudaram.length) return falha("organizacao_mudou", { pastaId: mudaram[0].pastaId || null, item: doPersonagem(mudaram[0].id), itens: mudaram.map(function (c) { return doPersonagem(c.id); }) });
      numerar(l.raiz); devolver(l.raiz);
      /* A pasta fica no lugar de quem recebeu o outro; dentro, ele vem
         primeiro. */
      var p = { id: texto(nova.id), nome: texto(nova.nome), criadoEm: texto(nova.criadoEm), posicao: alvo.posicao };
      alvo.pastaId = p.id;
      outro.pastaId = p.id;
      outro.posicao = alvo.posicao + PASSO;
      e.pastas.push(p);
      return resultado(antes, e, [doPersonagem(alvo.id), doPersonagem(outro.id), daPasta(p.id)], { criada: p });
    }

    if (o.tipo === "excluir_pasta") {
      var sai = achar(e.pastas, texto(o.pastaId));
      if (!sai) return falha("pasta_nao_encontrada");
      var membros = l.dentro[sai.id], lugarDela = onde(l.raiz, daPasta(sai.id));
      numerar(l.raiz);
      membros.forEach(function (m) { m.posicao = null; m.x.pastaId = ""; });
      Array.prototype.splice.apply(l.raiz, [lugarDela, 1].concat(membros));
      numerar(l.raiz);
      devolver(l.raiz);
      e.pastas = e.pastas.filter(function (y) { return y !== sai; });
      return resultado(antes, e, [], { excluida: sai.id, liberados: membros.length });
    }

    return falha("dados_invalidos");
  }

  global.RAMAOrdemManual = {
    PASSO: PASSO,
    daPasta: daPasta, doPersonagem: doPersonagem, idDa: idDa, ehPasta: ehPasta,
    fixada: fixada, sequencia: sequencia, aplicar: aplicar, numerar: numerar, indice: indicePedido,
  };
})(typeof window !== "undefined" ? window : (typeof globalThis !== "undefined" ? globalThis : this));
