/* =====================================================================
   R.A.M.A. — a organização da biblioteca de Homebrew, do lado da tela
   ---------------------------------------------------------------------
   Sem desenho nenhum (testes/executar-biblioteca-organizador.js roda no
   terminal, contra o servidor simulado). Três coisas:

   A FILA (`criar`)
     Guarda a organização que o servidor confirmou e a que está na tela.
     Um gesto aparece na hora, pela MESMA conta do servidor
     (js/homebrew-arvore.js), e entra numa fila que manda um pedido de cada
     vez: duas respostas fora de ordem nunca trocam a mais nova pela mais
     velha. Cada resposta, também a de recusa, traz a organização inteira de
     agora: ela vira a confirmada, e os gestos que ainda estão na fila são
     aplicados por cima.

       · recusado: o gesto sai; os que dependiam dele saem junto, e quem
         desenha conta à pessoa (`recusado`);
       · sem resposta: o mesmo pedido, com o mesmo id, vai de novo. Se ainda
         assim ninguém responder, a tela volta ao que é certo e espera a
         pessoa mandar conferir (ou a rede voltar);
       · outra tela moveu o mesmo item (`organizacao_mudou`): o resto do
         conjunto vai na hora e só o disputado vira pergunta.

     Excluir com conteúdo é o único gesto que não aparece antes: não há como
     mostrar feita uma coisa que não se desfaz.

     Quem decide numa janela decide pelo que ela mostrava quando abriu. Por
     isso `vista()`, `desdeDe()` e o nome da pasta são lidos ao abrir e vão no
     pedido (`marca`, `desde`, `visto`): se a organização mudou por baixo da
     janela, o servidor sabe, mesmo que esta tela já tenha se atualizado.

   AS CONSULTAS (`consultar`)
     O que aparece num diretório, em “Todas”, em “Sem pasta”, em Favoritos e
     numa busca, em que ordem, e o que dizer quando não há nada. Consultar
     nunca muda a ordem guardada.

   A SELEÇÃO (`selecao`)
     Um conjunto de chaves que só contém o que está à vista: mudar o que se
     vê tira dele o que saiu da vista.

   Um SERVIDOR DE ANTES (ou a planilha sem as colunas novas) funciona num
   modo simples: pastas só na raiz, uma mudança de cada vez, sem favoritos,
   sem ordem manual e sem ações em conjunto. `completa()` diz qual é.
   ===================================================================== */

(function (global) {
  "use strict";

  var DE_NOVO = 1500;
  var TODAS = "todas", SOLTAS = "soltas";
  var NOVA_PASTA = "hb-";

  function A() { return global.RAMAArvoreHomebrew; }
  function lista(v) { return Array.isArray(v) ? v : []; }

  /* =================================================================
     A FILA
     -----------------------------------------------------------------
     c.criacoes()          [{ id, nome }] as criações da conta
     c.nomeDoFavorito(id)  o nome do original, ou "" se não está acessível
     c.api                 { organizar, previa, criarPasta, renomearPasta,
                             excluirPasta, mover, excluir, novaOperacao }
     c.esperar(ms)
     c.reler()             Promise<bool>: relê a biblioteca e chama receber
     c.mudou(o)            redesenhar
     c.recusado(r, x, junto)        o gesto não valeu; `junto`: os que saíram
                                    com ele. `x` null: só os que saíram
     c.incerto(r, x, n, retomar)    ninguém respondeu; n gestos esperam
     c.sobraram(chaves, x)          valeu, mas estes já não existiam
     c.excluidas(ids)               as criações que uma exclusão levou
     c.avisar(aviso), c.pendente(incerta, conferir)
     ================================================================= */

  function criar(c) {
    var conf = { completa: false, disponivel: false, marca: null, pastas: [], vinculos: {}, favoritos: [], limites: null };
    var segura = null;       // a última que o servidor conseguiu conferir
    var fila = [];           // gestos já na tela, ainda sem resposta
    var suspensos = [];      // gestos à espera de uma confirmação que não veio
    var minhas = [];         // operações desta tela, que ela já conhece
    var confirmacoes = 0;
    var serie = Promise.resolve();
    var atual = { pastas: [], itens: [] }, montado = null, porFavorito = null;

    /* ---------- ler ---------- */

    function estadoDe(o) {
      var itens = lista(c.criacoes()).map(function (r) {
        var v = o.vinculos[r.id];
        return { chave: A().daCriacao(r.id), nome: r.nome, pastaId: v ? v[0] : "", posicao: v && v[1] !== undefined ? v[1] : null };
      });
      o.favoritos.forEach(function (f) {
        itens.push({ chave: A().doFavorito(f.id), nome: c.nomeDoFavorito(f.id) || "", pastaId: f.pastaId || "", posicao: f.posicao === undefined ? null : f.posicao });
      });
      return { pastas: o.pastas, itens: itens };
    }
    function montagem() { return montado || (montado = A().montar(atual)); }

    /* O que a árvore faz com um pedido, com os nomes que ela precisa para a
       ordem natural. */
    function local(pedido) {
      if (pedido.tipo !== "favoritar") return pedido;
      return Object.assign({}, pedido, { itens: pedido.itens.map(function (k) { return { chave: k, nome: c.nomeDoFavorito(A().idDa(k)) || "" }; }) });
    }

    /* A confirmada, com a fila por cima. Devolve os gestos que já não cabem
       nela. */
    function recompor() {
      var estado = estadoDe(conf), fora = [];
      fila = fila.filter(function (x) {
        var r = A().aplicar(estado, local(x.pedido));
        if (!r.ok) { fora.push(x); return false; }
        estado = r.estado;
        return true;
      });
      atual = estado;
      montado = null;
      porFavorito = null;
      return fora;
    }

    function guardar(org) {
      conf = {
        completa: true, disponivel: true, marca: typeof org.marca === "number" ? org.marca : null,
        pastas: lista(org.pastas), vinculos: org.vinculos || {}, favoritos: lista(org.favoritos), limites: org.limites || conf.limites,
      };
    }

    /* ---------- o que volta ---------- */

    function confirmar(r) {
      var org = r && r.dados && r.dados.organizacao;
      if (!org || org.completa === false) return false;
      confirmacoes++;
      guardar(org);
      segura = conf;
      c.avisar(org.aviso || null);
      return true;
    }

    /* A biblioteca inteira acabou de chegar. `m` é a `marca()` de quando ela
       foi pedida: se algo foi confirmado enquanto vinha e ela é mais velha
       que isso, a confirmada fica. */
    function receber(org, m) {
      var o = org || {}, tinha = conf.marca;
      if (!o.completa) {
        var v = {};
        Object.keys(o.vinculos || {}).forEach(function (id) { v[id] = [].concat(o.vinculos[id]); });
        conf = { completa: false, disponivel: !!o.disponivel, marca: null, pastas: lista(o.pastas).map(function (p) { return { id: p.id, nome: p.nome, paiId: "", posicao: null, criadoEm: p.criadoEm, atualizadoEm: p.atualizadoEm }; }), vinculos: v, favoritos: [], limites: null };
        fila = [];
        recompor();
        return;
      }
      var lida = typeof o.marca === "number" ? o.marca : null;
      if (o.incerta) {
        if (segura) conf = Object.assign({}, segura); else guardar(o);
        conf.marca = segura ? segura.marca : null;
      } else {
        if (!(conf.completa && m !== confirmacoes && tinha !== null && (lida === null || lida < tinha))) guardar(o);
        segura = conf;
      }
      recompor();
      if (o.pendente || o.incerta) terminarPendente(!!o.incerta);
      c.avisar(o.aviso || null);
    }

    /* A listagem trouxe uma operação que o servidor não terminou de gravar
       (ela já aparece pronta), ou ele não conseguiu conferir se há alguma.
       Um pedido vazio resolve os dois. */
    var terminando = false;
    function terminarPendente(incerta) {
      if (terminando) return;
      terminando = true;
      var vez = c.esperar(DE_NOVO).then(function () {
        return emSerie(async function () {
          var r = await pedir({ tipo: "conferir" }, null, null, { segundoPlano: true });
          terminando = false;
          if (confirmar(r)) { recompor(); c.mudou({ confirmacao: true }); return true; }
          c.pendente(incerta, function () { terminarPendente(incerta); });
          return false;
        });
      });
      return vez;
    }
    function conferido() {
      return emSerie(async function () { if (confirmar(await pedir({ tipo: "conferir" }, null, null, { segundoPlano: true }))) { recompor(); c.mudou({ confirmacao: true }); } });
    }

    /* ---------- a fila ---------- */

    function emSerie(fn) {
      var vez = serie.then(fn, fn);
      serie = vez.then(function () {}, function () {});
      return vez;
    }
    function quieto() { return emSerie(function () { return true; }); }

    function novaOperacao() {
      var op = c.api.novaOperacao();
      minhas = minhas.concat([op]).slice(-60);
      return op;
    }
    /* O que a pessoa tinha na frente ao decidir. */
    function viuAgora() { return { marca: conf.marca, minhas: minhas.slice() }; }

    function semResposta(r) {
      var e = r && r.erro;
      return !(r && r.ok) && (!e || e === "sem_conexao" || e === "prazo" || e === "sem_resposta" || e === "servidor_falhou");
    }
    /* Recusado antes de começar. Se uma tentativa anterior do mesmo pedido
       ficou sem resposta, continua sem se saber: vale como ela. */
    function nemComecou(r) { return !!r && (r.erro === "ocupado" || r.erro === "organizacao_indisponivel"); }

    async function pedir(pedido, operacao, viu, opcoes, duvida) {
      function uma() { return c.api.organizar(pedido, operacao, viu, opcoes); }
      var r = await uma(), perdida = duvida ? { ok: false, erro: "sem_resposta" } : null;
      if ((semResposta(r) && !(r && r.erro === "prazo")) || (r && r.erro === "organizacao_indisponivel")) {
        if (semResposta(r)) perdida = r;
        await c.esperar(DE_NOVO);
        r = await uma();
      }
      return perdida && nemComecou(r) ? perdida : r || { ok: false, erro: "sem_resposta" };
    }

    /* Um gesto. Responde na hora se ele cabe na árvore que está na tela
       ({ ok: false, erro, … }, sem mandar nada), e em `confirmado` diz se o
       servidor aceitou. `o.marca`: a `vista()` de quando a pessoa começou a
       decidir. `o.viu` e `o.operacao`: os de um pedido mandado de novo. */
    function enviar(pedido, o) {
      var r = A().aplicar(atual, local(pedido));
      if (!r.ok) return Object.assign({ confirmado: Promise.resolve(false) }, r);
      if (!r.mudou) return { ok: true, mudou: false, confirmado: Promise.resolve(true) };
      var x = { pedido: pedido, viu: (o && o.viu) || viuAgora(), operacao: (o && o.operacao) || novaOperacao() };
      if (o && o.marca !== undefined) x.viu.marca = o.marca;
      suspensos = [];
      fila.push(x);
      atual = r.estado;
      montado = null;
      porFavorito = null;
      c.mudou({});
      return { ok: true, mudou: true, movidos: r.movidos, liberados: r.liberados, operacao: x.operacao, confirmado: mandar(x) };
    }

    function mandar(x) {
      return emSerie(function () { return fila.indexOf(x) < 0 ? false : resolver(x); });
    }

    async function resolver(x) {
      var r = await pedir(x.pedido, x.operacao, x.viu, undefined, x.duvida);
      if (semResposta(r)) return semConfirmacao(r, x);
      fila = fila.filter(function (y) { return y !== x; });
      confirmar(r);
      var resto = r.ok ? null : separar(x, r);
      if (resto) {
        /* A parte do conjunto que ninguém disputa vai agora, antes dos
           gestos que vieram depois. */
        fila.unshift(resto);
        x.junto = recompor();
        c.mudou({ confirmacao: true });
        c.recusado(r, x, x.junto);
        return resolver(resto);
      }
      var junto = recompor();
      c.mudou({ confirmacao: true });
      if (r.ok) {
        var sobra = lista(r.dados && (r.dados.faltaram || r.dados.indisponiveis));
        if (sobra.length) c.sobraram(sobra, x);
        if (junto.length) c.recusado({ ok: false, erro: "" }, null, junto);
        return true;
      }
      c.recusado(r, x, junto);
      return false;
    }

    /* Outra tela moveu parte do que ia. O último gesto desta tela sobre os
       mesmos itens é a vontade que vale: é sobre ele que a pessoa decide.
       Devolve o gesto com quem não está em disputa, se sobrar alguém. */
    function separar(x, r) {
      var disputa = lista(r.dados && r.dados.itens), era = x.pedido;
      if (r.erro !== "organizacao_mudou" || era.tipo !== "mover" || !disputa.length) return null;
      fila = fila.filter(function (y) {
        if (y.pedido.tipo !== "mover") return true;
        var ficam = y.pedido.itens.filter(function (k) { return disputa.indexOf(k) < 0; });
        if (ficam.length === y.pedido.itens.length) return true;
        x.pedido = Object.assign({}, y.pedido);
        y.pedido = Object.assign({}, y.pedido, { itens: ficam });
        return ficam.length > 0;
      });
      var livres = era.itens.filter(function (k) { return disputa.indexOf(k) < 0; });
      x.pedido = Object.assign({}, x.pedido, { itens: disputa.slice() });
      return livres.length ? { pedido: Object.assign({}, era, { itens: livres }), viu: x.viu, operacao: novaOperacao() } : null;
    }

    /* A resposta não veio nem na repetição: o pedido pode ter chegado. A
       biblioteca relida ainda pode dizer. Senão, este gesto e os que vinham
       atrás esperam, e a tela mostra o que é certo. */
    async function semConfirmacao(r, x) {
      var leu = await c.reler();
      if (leu && feito(x.pedido)) {
        fila = fila.filter(function (y) { return y !== x; });
        var junto = recompor();
        c.mudou({ confirmacao: true });
        if (junto.length) c.recusado({ ok: false, erro: "" }, null, junto);
        return true;
      }
      x.duvida = true;
      var parados = fila;
      fila = [];
      recompor();
      suspensos = parados;
      c.mudou({ confirmacao: true });
      c.incerto(r, x, parados.length, function () { return retomar(parados); });
      return false;
    }
    /* Os mesmos pedidos, com os mesmos ids e o que a pessoa via neles: o que
       já chegou não se repete, e o que outra tela mudou pergunta. Devolve se
       todos valeram; null: não há mais o que retomar. */
    function retomar(parados) {
      if (suspensos !== parados || !parados.length) return null;
      suspensos = [];
      parados.forEach(function (x) { fila.push(x); });
      var fora = recompor();
      c.mudou({});
      if (fora.length) c.recusado({ ok: false, erro: "" }, null, fora);
      return Promise.all(fila.map(mandar)).then(function (l) { return l.every(Boolean); });
    }
    function redeVoltou() { return retomar(suspensos); }

    /* A organização que o servidor acabou de mostrar já é a que o pedido
       queria? */
    function feito(pedido) {
      var e = estadoDe(conf), pastas = {}, favoritos = {};
      conf.pastas.forEach(function (p) { pastas[p.id] = p; });
      conf.favoritos.forEach(function (f) { favoritos[A().doFavorito(f.id)] = true; });
      if (pedido.tipo === "criar_pasta") return !!pastas[pedido.pasta.id];
      if (pedido.tipo === "excluir_pasta") return !pastas[pedido.pastaId];
      if (pedido.tipo === "favoritar") return pedido.itens.every(function (k) { return favoritos[k]; });
      if (pedido.tipo === "desfavoritar") return !pedido.itens.some(function (k) { return favoritos[k]; });
      if (pedido.tipo === "excluir") { var a = A().alvos(e, pedido.itens); return !a.pastas.length && !a.criacoes.length && !a.favoritos.length; }
      var r = A().aplicar(e, local(pedido));
      return r.ok && !r.mudou;
    }

    /* ---------- os gestos ---------- */

    /* `lugar`: { antes, depois, lugar } num diretório em ordem manual; sem
       ele, a pasta é o destino. `nomes`: os novos nomes das pastas que
       repetiriam um. */
    function mover(itens, para, lugar, o) {
      if (!conf.completa) return moverSimples(itens, para);
      var p = { tipo: "mover", itens: itens.slice(), para: para || "" }, l = lugar || {};
      ["antes", "depois", "lugar"].forEach(function (k) { if (l[k]) p[k] = l[k]; });
      if (o && o.nomes) p.nomes = o.nomes;
      return enviar(p, o);
    }
    function novoIdDePasta() { return NOVA_PASTA + global.RAMAUtil.uuid(); }
    function criarPasta(nome, para, o) {
      if (!conf.completa) return criarPastaSimples(nome);
      var id = (o && o.id) || novoIdDePasta(), r = enviar({ tipo: "criar_pasta", pasta: { id: id, nome: nome }, para: para || "" }, o);
      r.id = id;
      return r;
    }
    function renomearPasta(id, nome, o) {
      var p = pasta(id);
      if (!conf.completa) return renomearPastaSimples(id, nome, o);
      return enviar({ tipo: "renomear_pasta", pastaId: id, nome: nome, visto: (o && o.visto) || (p ? p.nome : "") }, o);
    }
    function excluirPasta(id, nomes, o) {
      var era = pasta(id);
      if (!conf.completa) return excluirPastaSimples(id, o);
      var p = { tipo: "excluir_pasta", pastaId: id, visto: (o && o.visto) || (era ? era.nome : "") };
      if (nomes) p.nomes = nomes;
      return enviar(p, o);
    }
    function favoritar(ids, para, o) {
      return enviar({ tipo: "favoritar", itens: ids.map(A().doFavorito), para: para || "" }, o);
    }
    /* `desde`: quando cada um foi favoritado, no que a pessoa via. Se ele
       saiu e voltou em outra tela, o servidor não o tira de novo. */
    function desfavoritar(ids, o) {
      return enviar({ tipo: "desfavoritar", itens: ids.map(A().doFavorito), desde: (o && o.desde) || desdeDe(ids) }, o);
    }
    function desdeDe(ids) {
      var desde = {};
      ids.forEach(function (id) { var f = favorito(id); if (f && f.desde) desde[A().doFavorito(id)] = f.desde; });
      return desde;
    }

    /* O mesmo pedido, com o mesmo id: o servidor não chegou a começar. */
    function repetir(x) { return enviar(x.pedido, { operacao: x.operacao, viu: x.viu }); }

    /* O que uma exclusão leva, dito pelo servidor. Espera a fila: a conta
       tem de ser sobre o que a pessoa vê. */
    async function previa(itens) {
      await quieto();
      var r = await c.api.previa(itens);
      if (r && r.erro === "organizacao_indisponivel") { await c.esperar(DE_NOVO); r = await c.api.previa(itens); }
      return r || { ok: false, erro: "sem_resposta" };
    }
    /* `conferida`: a prévia que a pessoa confirmou, com o selo dela.
       `operacao`: a mesma numa nova tentativa da mesma confirmação. */
    function excluir(itens, conferida, operacao) {
      var x = { pedido: { tipo: "excluir", itens: itens.slice(), selo: conferida.selo }, viu: viuAgora(), operacao: operacao || novaOperacao() };
      return emSerie(async function () {
        var r = await pedir(x.pedido, x.operacao, x.viu, undefined, !!operacao);
        if (semResposta(r)) {
          var leu = await c.reler();
          if (leu && feito(x.pedido)) return { ok: true, relido: true, operacao: x.operacao };
          return { ok: false, erro: (r && r.erro) || "sem_resposta", incerta: true, operacao: x.operacao };
        }
        if (r.ok) c.excluidas(lista(conferida.criacoes));
        confirmar(r);
        recompor();
        c.mudou({ confirmacao: true });
        return Object.assign({ operacao: x.operacao }, r);
      });
    }

    /* ---------- o modo simples (servidor de antes) ---------- */

    function simples(chamar, aplicar) {
      return {
        ok: true, mudou: true,
        confirmado: emSerie(async function () {
          var r = (await chamar()) || { ok: false, erro: "sem_resposta" };
          if (!r.ok) {
            if (semResposta(r) || r.erro === "nome_mudou") await c.reler();
            c.mudou({ confirmacao: true });
            c.recusado(r, null, []);
            return false;
          }
          aplicar(r);
          recompor();
          c.mudou({ confirmacao: true });
          return true;
        }),
      };
    }
    function moverSimples(itens, para) {
      var chave = itens[0];
      if (itens.length !== 1 || A().ehPasta(chave)) return { ok: false, erro: "instalacao_incompleta", confirmado: Promise.resolve(false) };
      var id = A().idDa(chave);
      if (lugarDe(chave) === (para || "")) return { ok: true, mudou: false, confirmado: Promise.resolve(true) };
      return simples(function () { return c.api.mover(id, para || null); }, function () { if (para) conf.vinculos[id] = [para]; else delete conf.vinculos[id]; });
    }
    function criarPastaSimples(nome) {
      return simples(function () { return c.api.criarPasta(nome); }, function (r) { var p = r.dados || {}; if (p.id && !pasta(p.id)) conf.pastas = conf.pastas.concat([{ id: p.id, nome: p.nome || nome, paiId: "", posicao: null, atualizadoEm: p.atualizadoEm }]); });
    }
    /* `atualizadoEm` de uma pasta é quando ela ganhou o nome que tem: é o que
       diz ao servidor qual a pessoa via. `o.desde`: o de quando a janela
       abriu. */
    function vistoDaPasta(id, o) { return o && o.desde !== undefined ? o.desde : (pasta(id) || {}).atualizadoEm; }
    function renomearPastaSimples(id, nome, o) {
      var visto = vistoDaPasta(id, o);
      return simples(function () { return c.api.renomearPasta(id, nome, visto); }, function (r) {
        var d = r.dados || {};
        conf.pastas = conf.pastas.map(function (p) { return p.id === id ? Object.assign({}, p, { nome: d.nome || nome, atualizadoEm: d.atualizadoEm }) : p; });
      });
    }
    function excluirPastaSimples(id, o) {
      var visto = vistoDaPasta(id, o);
      return simples(function () { return c.api.excluirPasta(id, visto); }, function () {
        conf.pastas = conf.pastas.filter(function (p) { return p.id !== id; });
        Object.keys(conf.vinculos).forEach(function (k) { if (conf.vinculos[k][0] === id) delete conf.vinculos[k]; });
      });
    }

    /* ---------- perguntas ---------- */

    function pasta(id) { return id ? atual.pastas.filter(function (p) { return p.id === id; })[0] || null : null; }
    function favorito(id) {
      if (!porFavorito) {
        porFavorito = {};
        conf.favoritos.forEach(function (f) { porFavorito[f.id] = f; });
        var agora = {};
        atual.itens.forEach(function (x) { if (A().ehFavorito(x.chave)) { var k = A().idDa(x.chave); agora[k] = porFavorito[k] || { id: k, desde: "" }; } });
        porFavorito = agora;
      }
      return porFavorito[id] || null;
    }
    function lugarDe(chave) { var p = montagem().paiDe(chave); return p === null ? "" : p; }

    recompor();
    return {
      receber: receber, invalidar: recompor, marca: function () { return confirmacoes; }, vista: function () { return conf.marca; }, desdeDe: desdeDe,
      completa: function () { return conf.completa; }, disponivel: function () { return conf.disponivel; },
      limites: function () { return conf.limites || { niveis: A().NIVEIS, pastas: 300, favoritos: 1000, conjunto: 500 }; },
      montagem: montagem, estado: function () { return atual; }, pasta: pasta, favorito: favorito, lugarDe: lugarDe,
      favoritos: function () { favorito(""); return Object.keys(porFavorito); },
      /* De quem a organização confirmada fala, tendo registro ou não. */
      citados: function () { return Object.keys(conf.vinculos).map(A().daCriacao).concat(conf.favoritos.map(function (f) { return A().doFavorito(f.id); })); },
      destinosPara: function (chaves) { return conf.completa ? A().destinosPara(atual, chaves) : function (id) { return chaves.some(A().ehPasta) ? "dentro" : chaves.every(function (k) { return lugarDe(k) === (id || ""); }) ? "aqui" : ""; }; },
      alvos: function (chaves) { return A().alvos(atual, chaves); },
      experimentar: function (pedido) { return A().aplicar(atual, local(pedido)); },
      mover: mover, criarPasta: criarPasta, renomearPasta: renomearPasta, excluirPasta: excluirPasta,
      favoritar: favoritar, desfavoritar: desfavoritar, previa: previa, excluir: excluir, repetir: repetir,
      pendentes: function () { return fila.length; }, quieto: quieto, conferido: conferido, redeVoltou: redeVoltou,
      /* A pasta criada aqui e ainda sem resposta. */
      esperando: function (chave) { return fila.some(function (x) { return x.pedido.tipo === "criar_pasta" && A().daPasta(x.pedido.pasta.id) === chave; }); },
    };
  }

  /* =================================================================
     AS CONSULTAS
     -----------------------------------------------------------------
     q: { area: "meus" | "favoritos" | "publicos",
          dir: "" | "<pasta>" | "todas" | "soltas",
          busca (já normalizada), alcance: "aqui" | "dentro" | "tudo",
          sistema, tipo, natureza: "" | "proprias" | "favoritas", ordem }
     f: { montagem, favoritos(), registro(chave), nomeDaPasta(id),
          casaBusca(r, chave), casaTipo(r, tipo), sistemaDe(r),
          nomeDoSistema(id), rotulo(r), chaveDeBusca(texto), desde(id) }
     → { chaves, contexto, resultado, reordena, vazio, fora, total, … }
     ================================================================= */

  function conteudosDe(m, id, saida) {
    lista(m.ordem[id]).forEach(function (k) { if (A().ehPasta(k)) conteudosDe(m, A().idDa(k), saida); else saida.push(k); });
    return saida;
  }
  function pastasDe(m, id, saida) {
    lista(m.ordem[id]).forEach(function (k) { if (A().ehPasta(k)) { saida.push(k); pastasDe(m, A().idDa(k), saida); } });
    return saida;
  }

  function filtrados(q) { return !!(q.sistema || q.tipo || q.natureza); }

  function passa(k, q, f) {
    var r = f.registro(k), fav = A().ehFavorito(k);
    if (q.natureza && (q.natureza === "favoritas") !== fav) return false;
    if (!r) return !q.sistema && !q.tipo && !q.busca;
    if (q.sistema && f.sistemaDe(r) !== q.sistema) return false;
    if (q.tipo && !f.casaTipo(r, q.tipo)) return false;
    return !q.busca || f.casaBusca(r, q.busca);
  }

  function ordenar(chaves, ordem, f) {
    var dados = {};
    chaves.forEach(function (k, i) {
      var p = A().ehPasta(k), r = p ? null : f.registro(k);
      dados[k] = {
        i: i, pasta: p, sem: !p && !r, nome: p ? f.nomeDaPasta(A().idDa(k)) : r ? String(r.nome || "") : "",
        tipo: r ? f.rotulo(r) : "", sistema: r ? f.nomeDoSistema(f.sistemaDe(r)) : "", autor: r ? String(r.autor || "") : "",
        em: r ? Date.parse(r.atualizadoEm) || 0 : 0, desde: A().ehFavorito(k) ? Date.parse(f.desde(A().idDa(k))) || 0 : 0,
      };
    });
    var nomes = A().compararNomes;
    return chaves.slice().sort(function (a, b) {
      var x = dados[a], y = dados[b];
      if (x.pasta !== y.pasta) return x.pasta ? -1 : 1;
      if (x.sem !== y.sem) return x.sem ? 1 : -1;
      var d = 0;
      if (!x.pasta) {
        if (ordem === "tipo") d = nomes(x.tipo, y.tipo);
        else if (ordem === "sistema") d = nomes(x.sistema, y.sistema);
        else if (ordem === "autor") d = nomes(x.autor, y.autor);
        else if (ordem === "atualizacao") d = y.em - x.em;
        else if (ordem === "adicionados") d = y.desde - x.desde;
      }
      return d || nomes(x.nome, y.nome) || x.i - y.i;
    });
  }

  /* De onde uma busca ou um filtro tiram os resultados: nunca há pastas. */
  function alcance(q, f) {
    var m = f.montagem, dir = q.dir || "";
    if (q.area === "favoritos") return f.favoritos().map(A().doFavorito);
    if (dir === TODAS) return conteudosDe(m, "", []).filter(function (k) { return !A().ehFavorito(k); });
    if (dir === SOLTAS || q.alcance === "aqui") return lista(m.ordem[dir === SOLTAS ? "" : dir]).filter(function (k) { return !A().ehPasta(k); });
    return conteudosDe(m, q.alcance === "tudo" ? "" : dir, []);
  }

  function consultar(q, f) {
    var m = f.montagem, dir = q.dir || "", real = dir !== TODAS && dir !== SOLTAS;
    var saida = { contexto: "", resultado: false, reordena: false, vazio: "", fora: 0, total: 0, pastas: 0, conteudos: 0, chaves: [] };
    var busca = !!q.busca, filtra = filtrados(q), base, pastas = [];
    function encerrar(chaves, ordem) {
      saida.chaves = ordem ? ordenar(chaves, ordem, f) : chaves;
      saida.pastas = chaves.filter(A().ehPasta).length;
      saida.conteudos = chaves.length - saida.pastas;
      return saida;
    }

    if (q.area === "favoritos") {
      base = alcance(q, f);
      saida.contexto = "favoritos";
      saida.total = base.length;
      saida.vazio = !base.length ? "favoritos" : "";
      base = base.filter(function (k) { return passa(k, q, f); });
      if (saida.total && !base.length) saida.vazio = "filtros";
      saida.resultado = busca || filtra;
      return encerrar(base, q.ordem || "nome");
    }

    var ordemDaBusca = !q.ordem || q.ordem === "manual" ? "nome" : q.ordem;
    if (!real) {
      base = alcance(q, f);
      saida.contexto = dir;
      saida.total = base.length;
      var achou = base.filter(function (k) { return passa(k, q, f); });
      saida.resultado = dir === TODAS || busca || filtra;
      if (!base.length) saida.vazio = conteudosDe(m, "", []).length ? dir : "biblioteca";
      else if (!achou.length) { saida.vazio = "filtros"; saida.fora = foraDaqui(base); }
      return encerrar(achou, ordemDaBusca);
    }

    saida.contexto = "pasta";
    if (!busca && !filtra) {
      base = lista(m.ordem[dir]);
      saida.total = base.length;
      if (!base.length) saida.vazio = dir ? "pasta" : "biblioteca";
      saida.reordena = !q.ordem || q.ordem === "manual";
      return encerrar(base, saida.reordena ? "" : q.ordem);
    }
    /* Com busca ou filtro, o alcance escolhido: só aqui, daqui para dentro
       (o de sempre) ou a biblioteca toda. Uma pasta só é achada pelo nome,
       e um filtro de criação não fala de pastas. */
    var aqui = q.alcance === "aqui", de = q.alcance === "tudo" ? "" : dir;
    base = alcance(q, f);
    if (busca && !filtra) {
      pastas = (aqui ? lista(m.ordem[dir]).filter(A().ehPasta) : pastasDe(m, de, [])).filter(function (k) { return f.chaveDeBusca(f.nomeDaPasta(A().idDa(k))).indexOf(q.busca) >= 0; });
    }
    saida.resultado = true;
    saida.total = base.length;
    var passam = base.filter(function (k) { return passa(k, q, f); });
    if (!passam.length && !pastas.length) { saida.vazio = "filtros"; saida.fora = foraDaqui(base); }
    return encerrar(pastas.concat(passam), ordemDaBusca);

    function foraDaqui(dentro) {
      var tem = {};
      dentro.forEach(function (k) { tem[k] = true; });
      return conteudosDe(m, "", []).filter(function (k) { return !tem[k] && passa(k, q, f); }).length;
    }
  }

  /* As públicas de outras contas (`outras`) e as desta (`minhas`), pelos
     mesmos filtros. As chaves dizem de quem é: "c:" própria, "f:" de outra. */
  function consultarPublicas(q, f, minhas, outras) {
    var d = {};
    minhas.forEach(function (r) { d[A().daCriacao(r.id)] = r; });
    outras.forEach(function (r) { d[A().doFavorito(r.id)] = r; });
    var g = Object.assign({}, f, { registro: function (k) { return d[k] || null; } });
    function secao(l, chave) { return ordenar(l.map(function (r) { return chave(r.id); }).filter(function (k) { return passa(k, q, g); }), q.ordem || "nome", g); }
    var a = secao(minhas, A().daCriacao), b = secao(outras, A().doFavorito);
    return {
      contexto: "publicos", resultado: !!q.busca || filtrados(q), reordena: false, minhas: a, outras: b, chaves: a.concat(b), pastas: 0, conteudos: a.length + b.length,
      total: minhas.length + outras.length, fora: 0, vazio: !(minhas.length + outras.length) ? "publicos" : !(a.length + b.length) ? "filtros" : "", registro: g.registro,
    };
  }

  /* =================================================================
     O QUE MUDOU ENTRE DUAS PRÉVIAS DE EXCLUSÃO
     -----------------------------------------------------------------
     Em frases, para quem confere saber por que tem de conferir de novo.
     `antes` também pode ser a conta desta tela (`alvos`), que não sabe de
     versões, pacotes nem ligações: o que ela não diz não é comparado.
     `raiz`: o nome do alto da biblioteca.
     ================================================================= */

  function aspas(t) { return "“" + t + "”"; }
  /* “a, b e c”; acima de `max`, “a, b, c e mais 4”. */
  function juntar(l, max) {
    if (max && l.length > max) return l.slice(0, max).join(", ") + " e mais " + (l.length - max);
    return l.length < 2 ? l.join("") : l.slice(0, -1).join(", ") + " e " + l[l.length - 1];
  }
  /* O nome de uma coisa que a prévia cita. O de um favorito que saiu do ar
     não vem, e não se procura em outro lugar. */
  function nomeNaPrevia(p, chave) {
    var x = p.itens[chave];
    return x && x.nome ? aspas(x.nome) : A().ehFavorito(chave) ? "um favorito indisponível" : "uma criação sem nome";
  }
  function caminhoNaPrevia(escolhido, raiz) { return [raiz].concat(escolhido.caminho.map(function (p) { return p.nome; })).join(" › "); }

  function oQueMudou(antes, agora, raiz) {
    var frases = [], T = A(), a = antes.itens, b = agora.itens;
    function dizer(t) { frases.push(t.charAt(0).toUpperCase() + t.slice(1) + "."); }
    /* Até três, uma frase para cada; mais que isso, uma para todos. */
    function cada(l, um, todos) { if (l.length <= 3) l.forEach(function (x) { dizer(um(x)); }); else dizer(juntar(l.map(nome), 3) + " " + todos); }
    /* O favorito que não está na prévia de agora pode ter saído do ar. */
    function nome(k) { return b[k] ? nomeNaPrevia(agora, k) : T.ehFavorito(k) ? "um favorito" : nomeNaPrevia(antes, k); }
    function porId(l) { return l.reduce(function (d, x) { d[x.id] = x; return d; }, {}); }
    var chaves = Object.keys(b), comuns = chaves.filter(function (k) { return !!a[k]; }), era = {};
    antes.escolhidos.forEach(function (x) { era[x.chave] = x; });

    cada(chaves.filter(function (k) { return !a[k]; }), function (k) { return nome(k) + " entrou" + (b[T.daPasta(b[k].pasta)] ? " em " + nome(T.daPasta(b[k].pasta)) : " no que sai"); }, "entraram no que sai");
    cada(Object.keys(a).filter(function (k) { return !b[k]; }), function (k) { return nome(k) + " não está mais no que sai"; }, "não estão mais no que sai");

    /* Mudou de lugar quem foi marcado (ou uma pasta acima dele) e quem mudou
       de pasta sem sair do conjunto. */
    var ondeEsta = {}, renomeadas = {};
    agora.escolhidos.forEach(function (x) {
      var y = era[x.chave];
      if (!y) return;
      if (y.caminho.map(function (p) { return p.id; }).join("/") !== x.caminho.map(function (p) { return p.id; }).join("/")) ondeEsta[x.chave] = aspas(caminhoNaPrevia(x, raiz));
      else x.caminho.forEach(function (p, i) { if (p.nome !== y.caminho[i].nome) renomeadas[p.id] = [y.caminho[i].nome, p.nome]; });
    });
    comuns.forEach(function (k) { var pai = T.daPasta(b[k].pasta); if (!ondeEsta[k] && a[k].pasta !== b[k].pasta && b[pai]) ondeEsta[k] = nome(pai); });
    cada(Object.keys(ondeEsta), function (k) { return nome(k) + " agora está em " + ondeEsta[k]; }, "mudaram de lugar");

    cada(comuns.filter(function (k) { return !T.ehFavorito(k) && a[k].nome !== b[k].nome; }), function (k) { return nomeNaPrevia(antes, k) + " agora se chama " + nome(k); }, "mudaram de nome");
    Object.keys(renomeadas).forEach(function (id) { dizer("a pasta " + aspas(renomeadas[id][0]) + " agora se chama " + aspas(renomeadas[id][1])); });

    var sabe = comuns.filter(function (k) { return a[k].versao !== undefined && b[k].versao !== undefined; });
    cada(sabe.filter(function (k) { return b[k].publica && !a[k].publica; }), function (k) { return nome(k) + " agora está pública"; }, "agora estão públicas");
    cada(sabe.filter(function (k) { return !b[k].publica && a[k].publica; }), function (k) { return nome(k) + " agora está privada"; }, "agora estão privadas");
    cada(sabe.filter(function (k) { return a[k].versao !== b[k].versao && a[k].nome === b[k].nome && !a[k].publica === !b[k].publica; }), function (k) { return nome(k) + " foi editada"; }, "foram editadas");
    cada(comuns.filter(function (k) { return a[k].desde && b[k].desde && a[k].desde !== b[k].desde; }), function (k) { return (b[k].nome ? "o favorito " : "") + nome(k) + " foi removido e adicionado de novo"; }, "foram removidos dos favoritos e adicionados de novo");

    if (antes.usadas && agora.usadas) {
      var usava = porId(antes.usadas), usa = porId(agora.usadas);
      var doQue = function (x, p) { return juntar(x.usa.map(function (id) { return nomeNaPrevia(p, T.daCriacao(id)); }), 3); };
      agora.usadas.forEach(function (x) {
        var y = usava[x.id];
        if (!y) dizer(aspas(x.nome) + " passou a usar " + doQue(x, agora));
        else if (y.usa.slice().sort().join() !== x.usa.slice().sort().join()) dizer(aspas(x.nome) + " agora usa " + doQue(x, agora));
        else if (y.nome !== x.nome) dizer(aspas(y.nome) + ", que usa " + doQue(x, agora) + ", agora se chama " + aspas(x.nome));
      });
      antes.usadas.forEach(function (x) { if (!usa[x.id] && !b[T.daCriacao(x.id)]) dizer(aspas(x.nome) + " não usa mais " + doQue(x, antes)); });
    }
    if (antes.pacotes && agora.pacotes) {
      var tinha = porId(antes.pacotes), tem = porId(agora.pacotes);
      agora.pacotes.forEach(function (x) {
        var y = tinha[x.id];
        if (!y) dizer("o pacote " + aspas(x.nome) + " passou a ter cópia " + (x.criacoes === 1 ? "de uma criação" : "de " + x.criacoes + " criações") + " do que sai");
        else if (y.origens.join() !== x.origens.join()) dizer("o pacote " + aspas(x.nome) + " agora tem cópia " + (x.criacoes === 1 ? "de uma criação" : "de " + x.criacoes + " criações") + " do que sai");
        else if (y.nome !== x.nome) dizer("o pacote " + aspas(y.nome) + " agora se chama " + aspas(x.nome));
      });
      antes.pacotes.forEach(function (x) { if (!tem[x.id]) dizer("o pacote " + aspas(x.nome) + " não tem mais cópia do que sai"); });
    }
    return frases;
  }

  /* =================================================================
     A SELEÇÃO
     ================================================================= */

  function selecao() {
    var marcadas = {}, ancora = null;
    function chaves() { return Object.keys(marcadas); }
    return {
      tem: function (k) { return !!marcadas[k]; },
      n: function () { return chaves().length; },
      /* Na ordem em que aparecem: é a ordem relativa que o conjunto leva. */
      lista: function (visiveis) { return visiveis ? visiveis.filter(function (k) { return marcadas[k]; }) : chaves(); },
      alternar: function (k) { if (marcadas[k]) delete marcadas[k]; else marcadas[k] = true; ancora = k; },
      so: function (k) { marcadas = {}; marcadas[k] = true; ancora = k; },
      /* De onde se começou até `k`. `somar`: sem perder o que já estava. */
      ate: function (k, visiveis, somar) {
        var a = visiveis.indexOf(ancora), b = visiveis.indexOf(k);
        if (a < 0) { ancora = k; a = b; }
        if (!somar) marcadas = {};
        visiveis.slice(Math.min(a, b), Math.max(a, b) + 1).forEach(function (x) { marcadas[x] = true; });
      },
      todos: function (visiveis) { visiveis.forEach(function (k) { marcadas[k] = true; }); },
      limpar: function () { marcadas = {}; ancora = null; },
      /* Só continua marcado o que está à vista. Devolve quantos saíram. */
      restringir: function (visiveis) {
        var antes = chaves(), tem = {};
        visiveis.forEach(function (k) { tem[k] = true; });
        antes.forEach(function (k) { if (!tem[k]) delete marcadas[k]; });
        if (ancora && !tem[ancora]) ancora = null;
        return antes.length - chaves().length;
      },
      tipos: function () {
        var t = { pastas: 0, criacoes: 0, favoritos: 0 };
        chaves().forEach(function (k) { t[A().ehPasta(k) ? "pastas" : A().ehFavorito(k) ? "favoritos" : "criacoes"]++; });
        return t;
      },
    };
  }

  global.RAMAOrganizadorHomebrew = {
    criar: criar, consultar: consultar, consultarPublicas: consultarPublicas, selecao: selecao, alcance: alcance,
    passa: passa, oQueMudou: oQueMudou, nomeNaPrevia: nomeNaPrevia, caminhoNaPrevia: caminhoNaPrevia, juntar: juntar, aspas: aspas,
    conteudosDe: function (m, id) { return conteudosDe(m, id, []); }, pastasDe: function (m, id) { return pastasDe(m, id, []); },
    TODAS: TODAS, SOLTAS: SOLTAS,
  };
})(typeof window !== "undefined" ? window : globalThis);
