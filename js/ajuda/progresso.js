/* =====================================================================
   R.A.M.A. — progresso dos tutoriais voluntários
   ---------------------------------------------------------------------
   Guarda onde a pessoa parou e a ficha de exercício, em dois lugares: na
   CONTA (salvar_progresso_tutorial, vale em qualquer aparelho) e NESTE
   APARELHO (localStorage, uma chave por conta e capítulo), que protege o
   que o servidor ainda não confirmou. Usam os cursos em capítulos
   (js/ajuda/curso.js); o inicial e os outros percursos não guardam nada.

   RAMAProgressoTutorial
     .listar(tutorial)  → { online, capitulos: { id: resumo } }
     .abrir({ tutorial, capitulo, aoMudar, aoConflito })  → sessão

   A sessão (uma por capítulo aberto):
     dados         o que havia guardado, ou null (nunca começou)
     concluidoEm   a conclusão já registrada, ou ""
     conflito      { remoto } quando o aparelho e a conta têm exercícios
                   diferentes: quem chamou pergunta antes de começar
     invalido      havia algo guardado que não dá para ler
     iniciar(fn)   fn() devolve o estado a guardar; a partir daqui salva
     mudou() / agora()       junta alterações / manda já (transições)
     ficarComEste()          resolve o conflito com o que está na tela
     descartarEste()         esquece a cópia daqui; abrir() traz a outra
     fechar()

   A fila é a do salvamento das fichas (js/salvar.js): uma gravação por
   vez, repetição com o mesmo operacaoId, volta da conexão. Nenhuma
   gravação passa por cima de um avanço que esta aba não viu: revisão
   diferente no servidor, ou outra aba que escreveu no aparelho, viram
   conflito, e quem decide é a pessoa.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var PREFIXO = "rama.tutorial.progresso.1.";
  var ID = /^[a-z0-9-]{1,40}$/;

  function Api() { return global.RAMAApi; }
  function contaAtual() { var a = global.RAMAAuth && global.RAMAAuth.agente(); return (a && a.id) || ""; }
  function chave(conta, tutorial, capitulo) { return PREFIXO + [conta, tutorial, capitulo].map(encodeURIComponent).join("."); }

  function novaTentativa() { return "t-" + U.uuid(); }

  /* ---------------- neste aparelho ---------------- */

  var temLocal = (function () {
    try { localStorage.setItem(PREFIXO + "x", "1"); localStorage.removeItem(PREFIXO + "x"); return true; } catch (e) { return false; }
  })();

  function objeto(x) { return x && typeof x === "object" && !Array.isArray(x) ? x : null; }

  /* O mesmo formato para o que veio da conta e do aparelho. Devolve null
     quando não dá para usar. */
  function dadosValidos(d) {
    if (!d || typeof d !== "object" || !d.estado || !d.estado.ficha || typeof d.estado.ficha !== "object" ||
        !ID.test(d.etapa || "") || !Array.isArray(d.feitas) || !/^[A-Za-z0-9_-]{8,80}$/.test(d.tentativa || "")) return null;
    var estado = { ficha: d.estado.ficha, memo: objeto(d.estado.memo) || {} };
    if (objeto(d.estado.fichas)) estado.fichas = d.estado.fichas;
    if (objeto(d.estado.apoio)) estado.apoio = d.estado.apoio;
    return {
      roteiro: U.inteiro(d.roteiro, 1), tentativa: d.tentativa, etapa: d.etapa,
      feitas: d.feitas.filter(function (x) { return ID.test(x); }),
      concluida: d.concluida === true || d.situacao === "concluida",
      estado: estado,
    };
  }

  function lerLocal(k) {
    var bruto = null;
    try { bruto = localStorage.getItem(k); } catch (e) { return null; }
    if (!bruto) return null;
    try {
      var v = JSON.parse(bruto);
      var d = dadosValidos(v && v.dados);
      if (d) return Object.assign({}, v, { rev: U.inteiro(v.rev, 0), dados: d });
    } catch (e) { /* cai no inválido */ }
    return { invalido: true, marca: "" };
  }

  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* cheio: a conta continua recebendo */ } }
  function apagar(k) { try { localStorage.removeItem(k); } catch (e) { /* segue */ } }

  /* ---------------- a lista (Ajuda e mapa dos capítulos) ---------------- */

  async function listar(tutorial) {
    var conta = contaAtual();
    var r = await Api().lerProgressoTutorial(tutorial);
    var saida = { online: !!(r && r.ok), capitulos: {} };
    ((r && r.ok && r.dados) || []).forEach(function (x) { saida.capitulos[x.capitulo] = Object.assign({}, x); });
    var inicio = chave(conta, tutorial, "");
    var chaves = [];
    try { for (var i = 0; i < localStorage.length; i++) if (localStorage.key(i).indexOf(inicio) === 0) chaves.push(localStorage.key(i)); } catch (e) { /* sem armazenamento */ }
    chaves.forEach(function (k) {
      var l = lerLocal(k);
      var id = decodeURIComponent(k.slice(inicio.length));
      if (!ID.test(id) || !l || l.invalido || (!l.pendente && saida.online)) return;
      saida.capitulos[id] = Object.assign({}, saida.capitulos[id], {
        capitulo: id, etapa: l.dados.etapa, feitas: l.dados.feitas, atualizadoEm: l.atualizadoEm,
        situacao: l.dados.concluida ? "concluida" : "andamento",
        concluidoEm: (saida.capitulos[id] && saida.capitulos[id].concluidoEm) || l.concluidoEm || "",
        guardadoAqui: !!l.pendente,
      });
    });
    return saida;
  }

  /* ---------------- um capítulo aberto ---------------- */

  var TEXTOS = {
    salvando: "Salvando o exercício…",
    salvo: "Exercício salvo na sua conta",
    local: "Guardado neste aparelho, aguardando sincronização",
    semConta: "Sem conexão com a conta: o exercício fica guardado neste aparelho",
    soLocal: "Guardado neste aparelho. O servidor ainda não guarda este tutorial na conta.",
    grande: "Guardado neste aparelho. O exercício ficou grande demais para a conta: apague o que não usa.",
    recusado: "Guardado neste aparelho. A conta não aceitou esta versão do exercício.",
    expirado: "Guardado neste aparelho. Entre de novo na conta para sincronizar.",
    outraConta: "Outra conta entrou neste navegador. O exercício desta conta ficou guardado neste aparelho; recarregue a página.",
    conflito: "Este capítulo avançou em outro lugar",
  };
  /* Erros que insistir sozinho não resolve, e o que dizer. */
  var PARAM = { acao_desconhecida: "soLocal", instalacao_incompleta: "soLocal", dados_grandes: "grande", dados_invalidos: "recusado", sem_permissao: "recusado", outra_conta: "outraConta" };

  async function abrir(o) {
    var conta = contaAtual();
    var k = chave(conta, o.tutorial, o.capitulo);
    var local = lerLocal(k);
    var r = await Api().lerProgressoTutorial(o.tutorial, o.capitulo);
    var online = !!(r && r.ok);
    var remoto = online && r.dados ? dadosValidos(r.dados) : null;
    var rev = online ? U.inteiro(r.rev, 0) : local && !local.invalido ? local.rev : 0;

    var s = {
      dados: remoto, conflito: null, semConta: !online,
      concluidoEm: (online && r.dados && r.dados.concluidoEm) || (local && local.concluidoEm) || "",
      invalido: !!(online && r.dados && !remoto),
    };
    var pendente = false;
    if (local && local.invalido) s.invalido = s.invalido || !remoto;
    else if (local && (local.pendente || !remoto)) {
      /* A última gravação daqui chegou, mas a resposta se perdeu. */
      var minha = !!remoto && !!local.enviando && r.dados.operacaoId === local.enviando;
      if (!remoto || minha || local.rev === rev) {
        s.dados = local.dados;
        s.invalido = false;
        pendente = local.pendente || online;
      } else if (!U.iguais(remoto, local.dados)) {
        s.dados = local.dados;
        pendente = true;
        s.conflito = { remoto: Object.assign({ atualizadoEm: r.dados.atualizadoEm }, remoto) };
      }
    }

    /* A versão de uma aba que entrou em conflito e fechou sem escolher. */
    var kRival = k + "~";
    var rival = lerLocal(kRival);
    if (rival && !s.conflito) {
      if (!rival.invalido && s.dados && !U.iguais(rival.dados, s.dados)) {
        s.conflito = { pendente: pendente, remoto: Object.assign({ atualizadoEm: (online && r.dados && r.dados.atualizadoEm) || (local && local.atualizadoEm) }, s.dados) };
        s.dados = rival.dados;
        pendente = true;
      } else apagar(kRival);
    }

    var fonte = null;
    var ultimo = local && !local.invalido ? local.dados : null;   /* o que esta aba já sabe que está no aparelho… */
    var naConta = remoto;                                         /* …e na conta */
    var marca = local ? local.marca : "";   /* a última escrita que esta aba conhece */
    var enviando = local && !local.invalido ? local.enviando || "" : "";
    var emConflito = null;
    var recusado = null;   /* a outra cópia que a pessoa já descartou */
    var situacao = online ? (pendente || !s.dados ? "salvando" : "salvo") : pendente ? "local" : "semConta";
    var timer = null;
    var salvador = null;

    function avisar(nova) {
      if (nova === situacao) return;
      situacao = nova;
      if (o.aoMudar) o.aoMudar(s.situacao());
    }

    function escrever() {
      clearTimeout(timer);
      timer = null;
      if (!fonte || !temLocal) return;
      var antes = lerLocal(k);
      var meus = fonte();
      if (emConflito) { gravar(kRival, { rev: rev, atualizadoEm: U.agoraISO(), dados: meus }); return; }
      /* Outra aba gravou algo que esta não conhecia. Só abrir não conta. */
      if (antes && antes.marca !== marca && !antes.invalido && ![ultimo, recusado, dadosValidos(meus)].some(function (x) { return U.iguais(antes.dados, x); })) {
        rev = Math.max(rev, antes.rev);
        conflitar(Object.assign({ atualizadoEm: antes.atualizadoEm, outraAba: true }, antes.dados));
        return;
      }
      marca = U.uuid();
      ultimo = dadosValidos(U.copiar(meus));
      gravar(k, {
        marca: marca, rev: salvador.revisao(), pendente: salvador.temPendencia(), enviando: enviando,
        atualizadoEm: U.agoraISO(), concluidoEm: s.concluidoEm, dados: meus,
      });
    }

    function conflitar(outro) {
      var novo = !emConflito;
      emConflito = outro;
      escrever();
      avisar("conflito");
      if (novo && o.aoConflito) o.aoConflito(outro);
    }

    function aoEsconder() { if (timer) escrever(); }
    global.addEventListener("pagehide", aoEsconder);
    document.addEventListener("visibilitychange", aoEsconder);

    s.situacao = function () { return { tipo: situacao, texto: TEXTOS[situacao] }; };
    s.remotoEmConflito = function () { return emConflito; };

    /* Na pergunta da abertura, a pessoa ficou com o outro. */
    s.usar = function (d) { s.dados = d; pendente = !!(s.conflito && s.conflito.pendente); apagar(kRival); };

    s.iniciar = function (fn) {
      fonte = fn;
      var ultimoErro = "";
      salvador = global.RAMASalvador.criar({
        /* Alterações seguidas da ficha viram uma gravação só; as transições
           de etapa mandam na hora (agora). */
        espera: 5000, esperaMaxima: 20000,
        discreto: temLocal, errosQueParam: PARAM,
        instantaneo: fonte,
        indicador: {
          parar: function () {},
          /* Sem envio (nada mudou), só aqui o aparelho fica sabendo. */
          salvoAgora: function () { avisar("salvo"); if (!enviando) escrever(); },
          definir: function (nome) {
            avisar(nome === "offline" ? "local" : nome === "expirado" || nome === "conflito" ? nome
              : nome === "erro" ? PARAM[ultimoErro] || "local" : nome === "salvo" ? "salvo" : situacao === "local" || situacao === "semConta" ? "local" : "salvando");
          },
        },
        enviar: async function (dados, revisao, operacaoId) {
          /* O token do navegador já é de outra conta: nada viaja com ele. */
          if (contaAtual() !== conta || (global.RAMAAuth.contaMudou && global.RAMAAuth.contaMudou())) { ultimoErro = "outra_conta"; return { ok: false, erro: "outra_conta" }; }
          enviando = operacaoId;
          escrever();
          if (emConflito) return { ok: false, erro: "conflito", rev: revisao, dados: null };
          var resposta = await Api().salvarProgressoTutorial(o.tutorial, o.capitulo, revisao, dados, operacaoId);
          ultimoErro = (resposta && resposta.erro) || "";
          if (resposta && resposta.ok && resposta.dados) s.concluidoEm = resposta.dados.concluidoEm || s.concluidoEm;
          return resposta;
        },
        aoSalvar: function (novaRev, dados) { enviando = ""; naConta = dadosValidos(dados); escrever(); },
        aoErroPermanente: function () { escrever(); },
        aoConflito: function (resposta) {
          var d = resposta.dados ? dadosValidos(resposta.dados) : null;
          if (d) rev = U.inteiro(resposta.rev, rev);
          /* Nada novo do outro lado (só abriram), ou é a cópia já recusada,
             que chegou à conta depois da escolha. */
          if (d && [naConta, recusado].some(function (x) { return U.iguais(d, x); })) { setTimeout(function () { if (fonte) s.ficarComEste(); }, 0); return; }
          if (d || !emConflito) conflitar(d ? Object.assign({ atualizadoEm: resposta.dados.atualizadoEm }, d) : emConflito || {});
        },
      });
      salvador.definirBase(pendente || !s.dados ? {} : s.dados, rev);
      if (pendente) s.mudou();
      apagar(kRival);
    };

    s.mudou = function () {
      if (!emConflito) salvador.alterou();
      if (!timer) timer = setTimeout(escrever, 300);
    };
    s.agora = function () {
      if (emConflito) { escrever(); return; }
      salvador.alterou();
      escrever();
      if (!emConflito) salvador.agora();
    };

    /* Quem chamou já trocou o id da tentativa: daqui em diante é a outra
       cópia que está velha, e a próxima gravação dela vira conflito lá. */
    s.ficarComEste = function () {
      var antes = lerLocal(k);
      marca = antes ? antes.marca : "";
      recusado = emConflito ? dadosValidos(emConflito) : recusado;
      emConflito = null;
      apagar(kRival);
      salvador.assumir({}, rev);
      s.agora();
    };

    s.descartarEste = function () {
      var antes = lerLocal(k);
      fonte = null;
      clearTimeout(timer);
      apagar(kRival);
      if (antes && antes.marca === marca) apagar(k);
    };

    /* Dá à última gravação alguns segundos para terminar. Se não der, a
       cópia daqui continua marcada como pendente e sobe na próxima vez. */
    s.fechar = async function () {
      if (timer) escrever();
      for (var i = 0; i < 40 && fonte && salvador && !emConflito && situacao === "salvando" && salvador.temPendencia(); i++) {
        await new Promise(function (ok) { setTimeout(ok, 100); });
      }
      fonte = null;
      clearTimeout(timer);
      global.removeEventListener("pagehide", aoEsconder);
      document.removeEventListener("visibilitychange", aoEsconder);
      if (salvador) { salvador.travar(); salvador.parar(); }
    };
    return s;
  }

  /* ---------------- a lista de capítulos na tela ---------------- */

  function situacaoDe(e) {
    if (!e) return "Não começado";
    var n = (e.feitas || []).length;
    if (e.situacao === "concluida") return "Concluído";
    return (n ? "Em andamento, " + (n === 1 ? "1 prática feita" : n + " práticas feitas") : "Começado") + (e.concluidoEm ? " (já concluído antes)" : "");
  }

  /* A mesma na Ajuda e no painel do tutorial. `aoAbrir(id, opcoes)` abre
     no lugar; sem ele, são links para a página do tutorial. */
  function cartoes(tutorial, capitulos, estado, aoAbrir) {
    var el = U.el;
    function acao(c, rotulo, recomecar, classe) {
      var a = { texto: rotulo, "aria-label": rotulo + ": " + c.nome };
      if (aoAbrir) return el("button.r-botao.r-botao--mini" + classe, Object.assign(a, { type: "button", onclick: function () { aoAbrir(c.id, { recomecar: recomecar }); } }));
      return el("a.r-botao.r-botao--mini" + classe, Object.assign(a, { href: U.url("ficha/?demo=" + tutorial + "&capitulo=" + c.id + (recomecar ? "&recomecar=1" : "")) }));
    }
    function preparo(c) {
      var antes = capitulos.filter(function (x) { return x.id === c.antes; })[0];
      return c.praticas + (c.praticas === 1 ? " prática" : " práticas") + (antes ? " · melhor depois de “" + antes.nome + "”" : "");
    }
    /* Uma ação em destaque só: a tentativa em andamento mais recente; sem
       nenhuma, o primeiro capítulo essencial ainda não começado. */
    var emAndamento = capitulos.filter(function (c) { var e = estado.capitulos[c.id]; return e && e.situacao !== "concluida"; })
      .sort(function (a, b) { return String(estado.capitulos[b.id].atualizadoEm || "").localeCompare(String(estado.capitulos[a.id].atualizadoEm || "")); });
    var nenhum = !capitulos.some(function (c) { return estado.capitulos[c.id]; });
    var primeiroNovo = nenhum ? capitulos.filter(function (c) { return !c.avancado; })[0] : null;
    /* Com uma tentativa em andamento, o destaque é a faixa "Em andamento ·
       Continuar" — o cartão do mesmo capítulo continua com o Continuar,
       mas sem disputar o olhar com ela. Sem tentativa, o primeiro
       essencial novo é o destaque. */
    var destaque = emAndamento[0] ? "" : (primeiroNovo ? primeiroNovo.id : "");
    function retomar() {
      var c = emAndamento[0];
      if (!c) return [];
      return [el("div.capitulos-retomar", {}, [
        el("p", {}, [el("span.t-rotulo", { texto: "Em andamento" }), el("strong", { texto: c.nome }),
          el("span.capitulos-retomar__situacao", { texto: situacaoDe(estado.capitulos[c.id]) })]),
        acao(c, "Continuar", false, ".r-botao--principal"),
      ])];
    }
    function grupo(titulo, l) {
      return [el("h3.capitulos__grupo", { texto: titulo }), el("ul.capitulos", {}, l.map(function (c) {
        var e = estado.capitulos[c.id];
        var feito = !!(e && (e.situacao === "concluida" || e.concluidoEm));
        return el("li.capitulo", { dataset: { estado: !e ? "novo" : feito ? "concluido" : "andamento" } }, [
          el("strong.capitulo__nome", { texto: c.nome }),
          el("p.capitulo__resumo", { texto: c.resumo }),
          c.praticas ? el("p.capitulo__preparo", { texto: preparo(c) }) : null,
          el("p.capitulo__situacao", { texto: (feito ? "✓ " : "") + situacaoDe(e) + (e && e.guardadoAqui ? " · falta sincronizar" : "") }),
          el("div.capitulo__acoes", {}, [
            acao(c, !e ? "Começar" : e.situacao === "concluida" ? "Consultar" : "Continuar", false, c.id === destaque ? ".r-botao--principal" : ""),
            e ? acao(c, e.situacao === "concluida" ? "Refazer" : "Recomeçar", true, ".r-botao--fantasma") : null,
          ]),
        ]);
      }))];
    }
    return el("div.capitulos-lista", {}, retomar().concat(grupo("Essencial", capitulos.filter(function (c) { return !c.avancado; })))
      .concat(grupo("Opcionais", capitulos.filter(function (c) { return c.avancado; }))));
  }

  global.RAMAProgressoTutorial = { listar: listar, abrir: abrir, cartoes: cartoes, novaTentativa: novaTentativa, dadosValidos: dadosValidos };
})(window);
