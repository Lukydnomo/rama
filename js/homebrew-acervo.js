/* =====================================================================
   R.A.M.A. — o acervo da biblioteca de Homebrew
   ---------------------------------------------------------------------
   Os registros que a biblioteca mostra e de onde eles vêm. Sem desenho
   (testes/executar-biblioteca-acervo.js roda contra o servidor simulado);
   a organização deles é de js/homebrew-organizador.js, que nasce aqui.

     próprias     as criações da conta, em versão leve
     favoritas    as públicas de outras contas que ela guardou como
                  referência, com o autor. Só chega o que continua público
     públicas     o que as outras contas publicaram, pedido só quando a
                  área é aberta

   UMA REFERÊNCIA SEM REGISTRO ESTÁ INDISPONÍVEL: o autor a tornou privada
   ou a excluiu, e o servidor não diz qual dos dois. Nada do que ela
   mostrava continua guardado aqui. Uma consulta que falha não é isso: ela
   não troca nada do que está na tela.

   QUEM PERGUNTOU ANTES NÃO DESMENTE QUEM SOUBE DEPOIS. Três consultas falam
   da mesma criação de outra conta (a biblioteca, as Públicas e o conteúdo),
   e as respostas chegam fora de ordem. O relógio daqui (`tique`) anda a cada
   pergunta que sai e a cada perda que chega:

     · a perda vale sempre, venha de qual das três vier;
     · dizer que ela está disponível só vale numa resposta PEDIDA depois da
       última perda. A que saiu antes pode ser de quando ainda estava, e é
       ignorada para essa criação, mesmo que ela já tenha sido publicada de
       novo: o nome e o conteúdo dela podem ser os de antes;
     · entre duas respostas que a mostram, vale a versão mais nova;
     · havendo dúvida, pergunta-se de novo. Até lá ela fica indisponível.

   O mesmo relógio protege a visibilidade de uma criação própria que acabou
   de ser trocada: uma lista pedida antes traria a de antes.

   O CONTEÚDO de uma criação (`conteudo`) é lido na hora de abrir, copiar,
   exportar ou editar, sempre de novo: é assim que se sabe se a de outra
   conta ainda é pública, e que não se edita uma versão velha da própria.

   Chaves: "c:<id>" criação própria, "f:<id>" de outra conta.
   ===================================================================== */

(function (global) {
  "use strict";

  var DESEMPATES = 3;      // perguntas seguidas para tirar a mesma dúvida
  function A() { return global.RAMAArvoreHomebrew; }
  function lista(v) { return Array.isArray(v) ? v : []; }
  function porIds(l) { var d = {}; l.forEach(function (r) { d[r.id] = r; }); return d; }

  /* c.api: as funções de RAMAApi · c.esperar(ms)
     c.esquecerImagens(ids): as de outra conta que mudaram ou perderam o
     acesso (js/homebrew-imagem.js guarda as que já mostrou)
     c.conferirImagens({ id: versão ou null }): a imagem de cada uma, agora
     c.perdeu(ids): as que estavam à vista e perderam o acesso agora
     c.mudou, recusado, incerto, avisar, pendente, sobraram: as do
     organizador, para quem desenha. */
  function criar(c) {
    var api = c.api;
    var minhas = [], porId = {};
    var favoritas = {}, publicas = {}, ordemPublicas = [];
    /* id → { tique: da pergunta que o disse, versao: null se não há imagem } */
    var imagens = {};
    var excluidas = {};
    /* Os ids que a última lista inteira conhecia, com registro ou não. */
    var conhecidas = {};
    var antigo = false;      // o servidor não conhece a biblioteca nova
    var tique = 0;
    var perdas = {};         // de outra conta: o tique da última perda
    var vistas = {};         // de outra conta: o da pergunta que a mostrou
    var trocas = {};         // próprias: a visibilidade que o servidor confirmou
    var duvida = false, desempates = 0, desempatando = false;
    var cargas = { minha: novaCarga(), publicas: novaCarga() };

    function novaCarga() { return { estado: "", falha: null, pedido: 0, ultima: null }; }

    var G = global.RAMAOrganizadorHomebrew.criar({
      criacoes: function () { return minhas; },
      nomeDoFavorito: function (id) { var r = registro(A().doFavorito(id)); return r ? r.nome : ""; },
      api: {
        novaOperacao: api.novaOperacao, organizar: comPrevia(api.organizarHomebrew), previa: comPrevia(api.previaExcluirHomebrew),
        criarPasta: api.criarPastaHomebrew, renomearPasta: api.renomearPastaHomebrew, excluirPasta: api.excluirPastaHomebrew, mover: api.moverHomebrew,
      },
      esperar: c.esperar,
      reler: function () { return carregar("minha", { segundoPlano: true }); },
      mudou: function (o) { if (o.confirmacao) procurarNovidades(); c.mudou(o); },
      excluidas: tirar,
      recusado: c.recusado, incerto: c.incerto, avisar: c.avisar, pendente: c.pendente, sobraram: c.sobraram,
    });

    /* ---------- carregar ---------- */

    /* → Promise<bool>: o que está aqui é de agora? Uma carga atropelada por
       outra responde pela mais nova, a que vale. */
    function carregar(qual, opcoes) {
      var x = cargas[qual], meu = ++x.pedido, saiu = ++tique;
      if (x.estado !== "pronto") x.estado = "carregando";
      x.ultima = (qual === "minha" ? pedirMinha : pedirPublicas)(opcoes).then(function (r) {
        if (meu !== x.pedido) return x.ultima;
        if (!r.ok) {
          x.falha = r;
          if (x.estado !== "pronto") x.estado = "erro";
          return false;
        }
        x.falha = null;
        x.estado = "pronto";
        r.receber(saiu);
        desempatar();
        return true;
      });
      return x.ultima;
    }

    async function pedirMinha(opcoes) {
      var m = G.marca(), r = antigo ? null : await api.bibliotecaHomebrew("minha", opcoes);
      if (r && r.erro === "acao_desconhecida") antigo = true;
      if (antigo) {
        r = await api.listarHomebrew({ escopo: "meus", comOrganizacao: true });
        if (r && r.ok) r = { ok: true, dados: { registros: r.dados, favoritos: [], comImagem: (r.organizacao || {}).comImagem, organizacao: Object.assign({ disponivel: false }, r.organizacao, { completa: false }) } };
      }
      if (!r || !r.ok) return r || { ok: false, erro: "sem_resposta" };
      return { ok: true, receber: function (saiu) { receberMinha(r.dados, m, saiu); } };
    }
    function receberMinha(d, m, saiu) {
      var org = d.organizacao || {};
      minhas = lista(d.registros).filter(function (x) { return !excluidas[x.id]; });
      minhas.forEach(function (x) {
        var t = trocas[x.id];
        if (t && saiu < t.tique && Date.parse(x.atualizadoEm) < Date.parse(t.atualizadoEm)) Object.assign(x, { visibilidade: t.visibilidade, atualizadoEm: t.atualizadoEm });
      });
      porId = porIds(minhas);
      var antes = favoritas, vieram = porIds(lista(d.favoritos));
      favoritas = porIds(disponiveis(d.favoritos, saiu));
      Object.keys(publicas).forEach(function (id) { if (favoritas[id]) publicas[id] = favoritas[id]; });
      esquecerTrocadas(antes, favoritas);
      receberImagens(lista(d.registros).concat(lista(d.favoritos)), d.comImagem, saiu);
      /* O que a conta favoritou e não veio perdeu o acesso: some também do
         que as Públicas tinham mostrado antes. */
      perder(lista(org.favoritos).map(function (f) { return f.id; }).filter(function (id) { return !vieram[id]; }), saiu, antes);
      conhecidas = {};
      Object.keys(org.vinculos || {}).forEach(function (id) { conhecidas[A().daCriacao(id)] = true; });
      lista(org.favoritos).forEach(function (f) { conhecidas[A().doFavorito(f.id)] = true; });
      G.receber(org, m);
    }

    async function pedirPublicas(opcoes) {
      var r = antigo ? null : await api.bibliotecaHomebrew("publicas", opcoes);
      if (r && r.erro === "acao_desconhecida") antigo = true;
      if (antigo) {
        r = await api.listarHomebrew({ escopo: "todos" });
        if (r && r.ok) r = { ok: true, dados: { registros: lista(r.dados).filter(function (x) { return x.meu === false; }) } };
      }
      if (!r || !r.ok) return r || { ok: false, erro: "sem_resposta" };
      return { ok: true, receber: function (saiu) { receberPublicas(r.dados, saiu); } };
    }
    function receberPublicas(d, saiu) {
      var l = disponiveis(d.registros, saiu), antes = Object.assign({}, publicas, favoritas), vieram = porIds(lista(d.registros));
      publicas = porIds(l);
      esquecerTrocadas(antes, publicas);
      ordemPublicas = l.map(function (x) { return x.id; });
      receberImagens(d.registros, d.comImagem, saiu);
      /* As favoritas acompanham o que acabou de chegar, inclusive a que
         deixou de ser pública: esta lista vem inteira. */
      Object.keys(favoritas).forEach(function (id) { if (publicas[id]) favoritas[id] = publicas[id]; });
      perder(Object.keys(antes).filter(function (id) { return !vieram[id]; }), saiu, antes);
      G.invalidar();
    }
    function esquecer(ids) { if (ids.length && c.esquecerImagens) c.esquecerImagens(ids); }
    function esquecerTrocadas(antes, agora) {
      esquecer(Object.keys(antes).filter(function (id) { return agora[id] && agora[id].atualizadoEm !== antes[id].atualizadoEm; }));
    }

    /* Uma prévia de exclusão também cita os favoritos pelo nome, e o que vem
       sem nome é o que o servidor não alcança mais. */
    function comPrevia(chamar) {
      return async function () {
        var saiu = ++tique, r = await chamar.apply(null, arguments), d = (r && r.dados) || {}, itens = (d.previa || d).itens;
        if (!itens || Array.isArray(itens)) return r;
        var favs = Object.keys(itens).filter(A().ehFavorito);
        favs.forEach(function (k) { if (perdas[A().idDa(k)] > saiu) itens[k].nome = (registro(k) || { nome: "" }).nome; });
        var fora = favs.filter(function (k) { return !itens[k].nome && registro(k); });
        if (fora.length) indisponiveis(fora.map(A().idDa), saiu);
        return r;
      };
    }

    /* As de outra conta que uma resposta pedida em `saiu` pode mostrar, cada
       uma na versão mais nova que se conhece. */
    function disponiveis(l, saiu) {
      return lista(l).map(function (r) {
        var atual = favoritas[r.id] || publicas[r.id] || null;
        if (perdas[r.id] > saiu) { if (!atual) duvida = true; return atual; }
        if (atual && vistas[r.id] > saiu && Date.parse(atual.atualizadoEm) > Date.parse(r.atualizadoEm)) return atual;
        vista(r.id, saiu);
        return r;
      }).filter(Boolean);
    }
    function vista(id, saiu) { vistas[id] = Math.max(saiu, vistas[id] || 0); }
    /* O servidor disse que estas não estão ao alcance desta conta. `antes`:
       as que estavam à vista, se quem chama já as tirou. */
    function perder(ids, saiu, antes) {
      var foram = ids.filter(function (id) { return favoritas[id] || publicas[id] || (antes && antes[id]); });
      if (ids.length) tique++;
      ids.forEach(function (id) {
        /* Uma pergunta mais nova que esta dizia o contrário: qual das duas o
           servidor respondeu por último não se sabe daqui. */
        if (vistas[id] > saiu) duvida = true;
        perdas[id] = tique;
        delete vistas[id];
        delete favoritas[id];
        delete publicas[id];
      });
      esquecer(foram);
      if (foram.length && c.perdeu) c.perdeu(foram);
    }
    /* Uma pergunta de agora decide. Com o servidor respondendo sempre duas
       coisas diferentes, ela fica indisponível até a próxima carga. */
    function desempatar() {
      if (!duvida) { desempates = 0; return; }
      duvida = false;
      if (desempatando || desempates >= DESEMPATES) return;
      desempatando = true;
      desempates++;
      c.esperar(400).then(function () {
        desempatando = false;
        return Promise.all(["minha", "publicas"].filter(function (x) { return cargas[x].estado === "pronto"; }).map(function (x) { return carregar(x, { segundoPlano: true }); }));
      }).then(function (l) { if (l.some(Boolean)) c.mudou({ confirmacao: true, novidades: true }); });
    }
    /* Da imagem de cada criação também vale o que disse a pergunta mais nova. */
    function receberImagens(registros, comImagem, saiu) {
      if (!comImagem) return;
      var agora = {};
      lista(registros).forEach(function (r) {
        if (imagens[r.id] && imagens[r.id].tique > saiu) return;
        agora[r.id] = comImagem[r.id] === undefined ? null : comImagem[r.id];
        imagens[r.id] = { tique: saiu, versao: agora[r.id] };
      });
      if (c.conferirImagens) c.conferirImagens(agora);
    }

    /* A organização confirmada fala de uma criação ou de um favorito que esta
       tela nunca viu (veio de outra aba): uma leitura, em segundo plano. */
    var procurando = false;
    function procurarNovidades() {
      if (procurando || !G.completa() || cargas.minha.estado !== "pronto") return;
      var nova = G.citados().some(function (k) { return !conhecidas[k] && !registro(k) && !excluidas[A().idDa(k)]; });
      if (!nova) return;
      procurando = true;
      c.esperar(400).then(function () { return carregar("minha", { segundoPlano: true }); }).then(function (leu) { procurando = false; if (leu) c.mudou({ confirmacao: true, novidades: true }); });
    }

    /* ---------- perguntas ---------- */

    function registro(chave) {
      var id = A().idDa(chave);
      if (A().ehPasta(chave)) return null;
      return A().ehFavorito(chave) ? favoritas[id] || publicas[id] || null : porId[id] || null;
    }

    /* → { ok, dados } com o registro inteiro, ou a recusa do servidor. */
    async function conteudo(r) {
      if (!r.leve) return { ok: true, dados: r };
      for (var vez = 0; vez < DESEMPATES; vez++) {
        var saiu = ++tique, x = await api.lerHomebrew(r.id);
        if (r.meu === false) esquecer([r.id]);
        /* A perda chegou enquanto o conteúdo vinha: ele pode ser de antes
           dela. Pergunta-se de novo. */
        if (x && x.ok && r.meu === false && perdas[r.id] > saiu) continue;
        if (x && x.ok) { if (r.meu === false) vista(r.id, saiu); return x; }
        if (x && x.erro === "nao_encontrado") perderAcesso(r, saiu);
        return x || { ok: false, erro: "sem_resposta" };
      }
      return { ok: false, erro: "nao_encontrado" };
    }
    /* O servidor acabou de dizer que ela não está mais ao alcance. */
    function perderAcesso(r, saiu) {
      if (r.meu === false) perder([r.id], saiu); else tirar([r.id]);
      G.invalidar();
      desempatar();
      c.mudou({ confirmacao: true });
    }
    /* Outro pedido (favoritar, a prévia) disse o mesmo destas. */
    function indisponiveis(ids, saiu) { perder(ids, saiu || tique); G.invalidar(); desempatar(); c.mudou({ confirmacao: true }); }

    /* `visto`: o `atualizadoEm` do que a pessoa tinha na frente ao decidir. */
    async function visibilidade(id, valor, visto) {
      var r = (await api.visibilidadeHomebrew(id, valor, visto)) || { ok: false, erro: "sem_resposta" };
      var x = porId[id], d = r.dados || {};
      if (r.ok && d.atualizadoEm) trocas[id] = { tique: ++tique, visibilidade: d.visibilidade || valor, atualizadoEm: d.atualizadoEm };
      if (r.ok && x) { x.visibilidade = d.visibilidade || valor; if (d.atualizadoEm) x.atualizadoEm = d.atualizadoEm; }
      if (r.erro === "nao_encontrado" && x) perderAcesso(x);
      return r;
    }

    /* Num servidor de antes, uma por vez e sem prévia. */
    async function excluirUma(id, visto) {
      var r = (await api.excluirHomebrew(id, visto)) || { ok: false, erro: "sem_resposta" };
      if (r.ok) { tirar([id]); G.invalidar(); }
      return r;
    }
    /* Uma lista pedida antes da exclusão ainda as traria de volta. */
    function tirar(ids) {
      ids.forEach(function (id) { excluidas[id] = true; delete porId[id]; });
      minhas = minhas.filter(function (r) { return !excluidas[r.id]; });
    }

    return {
      G: G, carregar: carregar,
      estado: function (qual) { return cargas[qual].estado; }, falha: function (qual) { return cargas[qual].falha; },
      registro: registro, minhas: function () { return minhas; },
      doOutro: function (id) { return favoritas[id] || publicas[id] || null; },
      publicasDeOutros: function () { return ordemPublicas.map(function (id) { return publicas[id]; }).filter(Boolean); },
      favoritos: function () { return G.favoritos().map(function (id) { return registro(A().doFavorito(id)); }).filter(Boolean); },
      temImagem: function (r) { return imagens[r.id] ? imagens[r.id].versao !== null : null; },
      conteudo: conteudo, visibilidade: visibilidade, excluirUma: excluirUma, indisponiveis: indisponiveis,
      servidorAntigo: function () { return antigo; },
      /* Para as consultas de js/homebrew-organizador.js; `textos`: o que só a
         página sabe (o que a busca procura, os tipos, os sistemas). */
      consulta: function (textos) {
        var m = G.montagem();
        return Object.assign({
          montagem: m, favoritos: G.favoritos, registro: registro,
          nomeDaPasta: function (id) { return m.info[id] ? m.info[id].nome || "" : ""; },
          desde: function (id) { return (G.favorito(id) || {}).desde || ""; },
        }, textos);
      },
    };
  }

  global.RAMAAcervoHomebrew = { criar: criar };
})(typeof window !== "undefined" ? window : globalThis);
