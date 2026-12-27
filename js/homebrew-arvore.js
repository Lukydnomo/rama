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
