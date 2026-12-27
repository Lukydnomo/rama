/* =====================================================================
   R.A.M.A. — a tela inicial de Personagens (modo Ícones, no celular)
   ---------------------------------------------------------------------
   Uma grade só, com as pastas e os personagens soltos misturados na
   ordem que a pessoa deixou, e as pastas abrindo em janelas por cima.
   Só existe no modo Ícones e até 760px: Abas e computador continuam em
   js/pastas-tela.js.

   QUEM FAZ O QUÊ
     js/ordem-manual.js    a conta da ordem (a mesma do servidor)
     js/gesto-icones.js    toque, toque longo, arraste ou rolagem
     js/pastas-tela.js     o ícone da pasta, a estante, criar e renomear
     aqui                  a grade, a janela, o destino do arraste, o
                           menu e a gravação de cada gesto

   A GRAVAÇÃO: um pedido por gesto concluído. A tela muda na hora e o
   pedido entra numa fila, um de cada vez; a resposta traz a organização
   inteira, e o que ainda está na fila é reaplicado por cima dela. Se o
   servidor recusa, a tela volta ao que ele confirmou e diz por quê. Se a
   resposta se perde, o MESMO pedido vai de novo (o servidor reconhece a
   repetição); se nem assim, a fila para, a tela mostra o que está
   confirmado e só diz que nada mudou quando isso é certo.

   OUTRA TELA: cada pedido leva `viu`, a marca da organização que a pessoa
   tinha na frente. Se o mesmo item foi movido depois dela, o servidor não
   grava: a tela mostra onde ele está e pergunta.

   A JANELA E O “VOLTAR”: abrir uma pasta e expandi-la são dois níveis do
   histórico (history.state.ramaJanela = 1 e 2). Voltar desce um nível; o X
   e o toque fora fecham e devolvem os níveis. A pasta aberta fica no
   endereço, como sempre, e é a seleção que as Abas enxergam.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil, UI = global.RAMAUI, el = U.el;
  var M = global.RAMAOrdemManual;
  var DEMORA_MUDAR = 200, DEMORA_JUNTAR = 320, DEMORA_SAIR = 220;

  function criar(c) {
    var P = c.P, O = c.O, estado = c.estado;
    var janela = null;          // { id, expandida, busca, sistema, modal, … }
    var menu = null;            // { fechar, no }
    var arraste = null;         // o ícone que está no dedo
    var passo = null;           // “Mover de lugar”, sem arrastar
    var organizando = false;    // tocar abre o menu, e não a ficha
    var adiado = false;         // um desenho pedido no meio de um gesto
    var lugar = null;           // a janela como estava ao sair da página
    var nivel = 0;              // o do histórico
    var ignorarPop = 0;
    var gesto = null;

    /* =================================================================
       A ORGANIZAÇÃO — ler, aplicar e gravar
       ================================================================= */

    var fila = [];              // pedidos ainda sem resposta
    var base = null;            // o que o servidor confirmou, com fila
    var confirmacoes = 0;
    var serie = Promise.resolve();
    var fixou = false;
    var marcaVista = null;      // a marca da organização que está na tela
    var minhas = [];            // as operações desta tela, que ela já conhece
    var suspensos = [];         // pedidos à espera de uma confirmação que não veio
    var DE_NOVO = 1500;

    function suporta() { return !!c.organizacao().ordem; }
    function temOrdem() { return suporta() && !!c.organizacao().ordem.disponivel; }

    function foto() {
      return {
        pastas: c.pastas().map(function (p) { return { id: p.id, nome: p.nome, criadoEm: p.criadoEm, posicao: p.posicao === undefined ? null : p.posicao }; }),
        personagens: c.registros().map(function (r) { return { id: r.id, pastaId: r.pastaId || "", posicao: r.posicao === undefined ? null : r.posicao, criadoEm: r.criadoEm, atualizadoEm: r.atualizadoEm }; }),
      };
    }
    function sequencia() { return M.sequencia(P.disponivel() ? foto() : { pastas: [], personagens: foto().personagens }); }

    /* Põe na tela uma organização: a do servidor ou a da conta local. */
    function adotar(o) {
      c.definirPastas(o.pastas.map(function (p) { return { id: p.id, nome: p.nome, criadoEm: p.criadoEm, posicao: p.posicao }; }));
      P.ordenarPastas();
      var itens = o.itens || {};
      (o.personagens || []).forEach(function (x) { itens[x.id] = x; });
      c.registros().forEach(function (r) {
        var x = itens[r.id];
        if (!x) return;
        r.pastaId = x.pastaId || null;
        r.posicao = x.posicao;
      });
    }
    function aplicarLocal(pedido) {
      var r = M.aplicar(foto(), pedido);
      if (r.ok && r.mudou) adotar(r.estado);
      return r;
    }
    function recompor() {
      if (base) adotar(base);
      fila.forEach(function (x) { aplicarLocal(x.pedido); });
      if (!fila.length) base = null;
    }

    /* Tudo o que grava organização passa por aqui, um de cada vez: duas
       respostas fora de ordem nunca trocam a mais nova pela mais velha. */
    function emSerie(fn) {
      var vez = serie.then(fn, fn);
      serie = vez.then(function () {}, function () {});
      return vez;
    }

    var ultima = null;          // a última organização confirmada
    var segura = null;          // a última que o servidor conseguiu conferir
    function confirmar(r) {
      var org = r && r.dados && r.dados.organizacao;
      if (!org) return false;
      confirmacoes++;
      base = ultima = segura = org;
      marcaVista = marcaDe(org.ordem);
      avisar(org.aviso);
      return true;
    }

    function marcaDe(ordem) { return ordem && typeof ordem.marca === "number" ? ordem.marca : null; }

    /* Um id de operação que esta tela reconhece como dela. */
    function novaOperacao() {
      var op = global.RAMAApi.novaOperacao();
      minhas = minhas.concat([op]).slice(-60);
      return op;
    }

    /* A pasta ou o personagem como o servidor confirmou, sem os gestos que
       ainda estão na fila. */
    function noConfirmado(item) {
      var id = M.idDa(item), pasta = M.ehPasta(item), b = base || foto();
      if (b.itens && !pasta) return b.itens[id] || null;
      return (b[pasta ? "pastas" : "personagens"] || []).filter(function (y) { return y.id === id; })[0] || null;
    }

    /* O que a pessoa tinha na frente ao decidir. */
    function viuAgora() { return { marca: marcaVista, minhas: minhas.slice() }; }

    /* Um pedido, e a resposta certa dele. Sem resposta, o mesmo pedido outra
       vez: ou ele já tinha chegado, e o servidor diz, ou chega agora. Quando
       o servidor não consegue conferir a organização, também: passa logo. */
    function semResposta(r) { return !(r && r.ok) && P.semResposta(r); }
    /* Recusado antes de começar. Se uma tentativa anterior do mesmo pedido
       ficou sem resposta (`duvida`), continua sem se saber: vale como ela. */
    function nemComecou(r) { return !!r && (r.erro === "ocupado" || r.erro === "organizacao_indisponivel"); }
    async function pedir(pedido, operacao, vista, opcoes, viu, duvida) {
      function uma() { return global.RAMAApi.organizarPersonagens(pedido, operacao, vista, opcoes, viu); }
      var r = await uma(), perdida = duvida ? { ok: false, erro: "sem_resposta" } : null;
      if ((semResposta(r) && r.erro !== "prazo") || (r && r.erro === "organizacao_indisponivel")) {
        if (semResposta(r)) perdida = r;
        await U.esperar(DE_NOVO);
        r = await uma();
      }
      return perdida && nemComecou(r) ? perdida : r;
    }

    /* Um gesto que já aparece na tela. `o.viu` e `o.operacao`: os de um
       pedido que está sendo decidido ou conferido de novo. */
    function enviar(pedido, o) {
      var x = { pedido: pedido, viu: (o && o.viu) || viuAgora(), operacao: (o && o.operacao) || novaOperacao(), silencioso: !!(o && o.silencioso) };
      x.vista = M.fixada(foto()) ? null : vistaAtual();
      if (!x.silencioso) suspensos = [];
      if (!base) base = foto();
      var local = aplicarLocal(pedido);
      if (!local.ok || !local.mudou) {
        if (!fila.length) base = null;
        if (!x.silencioso) c.desenhar();
        if (!local.ok && !x.silencioso) recusado({ erro: local.erro }, x);
        return Promise.resolve(local.ok);
      }
      fila.push(x);
      if (!x.silencioso) c.desenhar();
      return mandar(x);
    }

    function mandar(x) {
      return emSerie(async function () {
        /* Um gesto anterior caiu e levou este junto. */
        if (fila.indexOf(x) < 0) return false;
        var r = await pedir(x.pedido, x.operacao, x.vista, x.silencioso ? { segundoPlano: true } : undefined, x.viu, x.duvida);
        if (semResposta(r)) return semConfirmacao(r, x);
        fila = fila.filter(function (y) { return y !== x; });
        confirmar(r);
        var herdeiro = r.ok ? null : reconciliar(x, r.erro);
        recompor();
        atualizar();
        if (r.ok) return true;
        if (!x.silencioso && !herdeiro) recusado(r, x);
        return false;
      });
    }

    /* `x` não aconteceu, e gestos posteriores podem contar com ele. O último
       do mesmo item é a vontade que vale: segue, partindo de onde o item
       está — menos num conflito, em que quem decide é a pessoa, sobre esse
       último. Os do meio saem. Quem usava o item como vizinho deixa de
       usar; sem outra referência, sai também. */
    function reconciliar(x, erro) {
      var meus = fila.filter(function (y) { return y.pedido.item && y.pedido.item === x.pedido.item; }), ultimo = meus[meus.length - 1] || null;
      var no = noConfirmado(x.pedido.item || ""), onde = (no && no.pastaId) || null, segue = null;
      if (ultimo) {
        if (erro !== "organizacao_mudou" && erro !== "nao_encontrado" && !(ultimo.pedido.para && !confirmada(ultimo.pedido.para))) segue = ultimo;
        else if (erro === "organizacao_mudou") { x.pedido = ultimo.pedido; }
        fila = fila.filter(function (y) { return meus.indexOf(y) < 0 || y === segue; });
        if (segue && !M.ehPasta(segue.pedido.item)) segue.pedido = Object.assign({}, segue.pedido, { de: onde });
      }
      x.junto = [];
      if (!segue) {
        fila = fila.filter(function (y) {
          var p = y.pedido;
          if (p.antes !== x.pedido.item && p.depois !== x.pedido.item) return true;
          y.pedido = p = Object.assign({}, p, { antes: p.antes === x.pedido.item ? null : p.antes, depois: p.depois === x.pedido.item ? null : p.depois });
          if (p.antes || p.depois || p.lugar === "inicio" || p.lugar === "fim") return true;
          x.junto.push(p.item);
          return false;
        });
      }
      return segue;
    }
    function confirmada(pastaId) { return !!noConfirmado(M.daPasta(pastaId)); }

    /* A resposta não veio nem na repetição: o pedido pode ter chegado. A
       listagem ainda pode dizer. Senão, este e os que vinham atrás esperam,
       e a tela volta ao que é certo. */
    async function semConfirmacao(r, x) {
      var leu = await c.reler();
      if (leu && feito(x.pedido)) { fila = fila.filter(function (y) { return y !== x; }); recompor(); atualizar(); return true; }
      if (x.silencioso) { fila = fila.filter(function (y) { return y !== x; }); recompor(); atualizar(); return false; }
      x.duvida = true;
      var parados = fila;
      fila = [];
      if (base) adotar(base);
      base = null;
      suspensos = parados;
      c.desenhar();
      var resto = parados.length - 1;
      UI.avisoErro("Não deu para confirmar se " + nomeDe(x.pedido.item) + " mudou de lugar — " + global.RAMAApi.frase(r).titulo + ". A tela mostra o último estado confirmado" +
        (resto ? "; " + (resto === 1 ? "o movimento seguinte também espera." : "os " + resto + " movimentos seguintes também esperam.") : "."),
        { acao: { rotulo: "Conferir", aoClicar: function () { retomar(parados); } }, duracao: 20000 });
      return false;
    }

    /* Os mesmos pedidos, com os mesmos ids e o que a pessoa via neles: o
       que já chegou não se repete, e o que outra tela mudou pergunta. */
    function retomar(parados) {
      if (suspensos !== parados || !parados.length) { UI.aviso("A organização já seguiu com o que você fez depois."); return; }
      suspensos = [];
      if (!base) base = foto();
      parados.forEach(function (x) { fila.push(x); aplicarLocal(x.pedido); });
      c.desenhar();
      parados.forEach(function (x) { mandar(x); });
    }
    global.addEventListener("online", function () { if (suspensos.length) retomar(suspensos); });

    function vistaAtual() {
      var s = sequencia();
      return Object.keys(s.dentro).reduce(function (l, k) { return l.concat(s.dentro[k]); }, s.raiz);
    }

    /* A organização que o servidor acabou de mostrar já é a que o pedido
       queria? A da tela não serve: nela o gesto já aparece feito. */
    function feito(pedido) {
      if (pedido.tipo !== "mover" || !base) return false;
      var r = M.aplicar({ pastas: base.pastas, personagens: base.personagens }, pedido);
      return r.ok && !r.mudou;
    }

    /* A listagem trouxe uma operação ainda por gravar (o servidor parou no
       meio): ela já aparece pronta, e um pedido vazio a termina. Ou veio sem
       o servidor ter conseguido conferir se há alguma (`incerta`): o mesmo
       pedido confere, e a pessoa sabe que ainda falta. */
    var terminando = false;
    function terminarPendente(incerta) {
      if (terminando) return;
      terminando = true;
      setTimeout(function () {
        emSerie(async function () {
          var r = await pedir({ tipo: "conferir" }, novaOperacao(), null, { segundoPlano: true });
          terminando = false;
          if (confirmar(r)) { recompor(); atualizar(); }
          else if (incerta) UI.avisoErro("Ainda não deu para conferir a organização. Seus personagens estão todos aqui; o lugar de alguns pode estar desatualizado.", { acao: { rotulo: "Conferir de novo", aoClicar: function () { terminarPendente(true); } }, duracao: 20000 });
          else UI.avisoAtencao("A última mudança da organização está guardada, mas o servidor ainda não terminou de gravar. Nada se perdeu: ele termina na próxima vez que responder.");
        });
      }, DE_NOVO);
    }

    /* Alguém mexeu na planilha no meio de uma gravação: o servidor não
       adivinhou, e a pessoa precisa saber quem ficou onde estava. */
    var avisado = "";
    function avisar(a) {
      if (!a || avisado === JSON.stringify(a)) return;
      avisado = JSON.stringify(a);
      var nomes = (a.itens || []).map(function (id) { return P.registroPorId(id); }).filter(Boolean).map(function (r) { return r.nome || "Sem nome"; });
      setTimeout(function () {
        UI.confirmar({
          titulo: "Confira a organização",
          texto: nomes.length
            ? "Uma mudança foi interrompida, e a planilha foi alterada por fora antes de ela terminar. " + (nomes.length === 1 ? "Este personagem ficou" : "Estes personagens ficaram") + " onde a planilha diz: " + nomes.join(", ") + "."
            : "O registro de uma mudança interrompida não pôde ser lido. Os personagens estão onde a planilha diz.",
          detalhe: "Ninguém foi excluído. Se algum estiver no lugar errado, mova-o de novo.",
          rotuloConfirmar: "Já conferi", rotuloCancelar: "Lembrar depois",
        }).then(function (ok) {
          if (!ok) return;
          emSerie(async function () { if (confirmar(await pedir({ tipo: "conferir" }, novaOperacao(), null, { segundoPlano: true }))) { recompor(); atualizar(); } });
        });
      }, 0);
    }

    /* A confirmação chegou e a tela já mostra o resultado: redesenhar só se
       algo além dele mudou. */
    function atualizar() {
      if (assinatura() !== desenhada) c.desenhar();
    }

    function nomeDe(chave) {
      var id = M.idDa(chave), x = M.ehPasta(chave) ? P.pastaPorId(id) : P.registroPorId(id);
      return (x && x.nome) || (M.ehPasta(chave) ? "A pasta" : "O personagem");
    }
    function nomeDoLugar(id) { return id ? "“" + P.nomeDoLugar(id) + "”" : "a tela inicial"; }

    /* Um lugar, em palavras: pelos vizinhos, não por números. */
    function dizerLugar(para, p) {
      var onde = para ? "de " + nomeDoLugar(para) : "da tela inicial";
      function existe(k) { return k && (M.ehPasta(k) ? P.pastaPorId(M.idDa(k)) : P.registroPorId(M.idDa(k))); }
      var a = existe(p.antes) ? nomeDe(p.antes) : "", d = existe(p.depois) ? nomeDe(p.depois) : "";
      if (p.lugar === "inicio") return "no início " + onde + (a ? ", antes de " + a : "");
      if (p.lugar === "fim") return "no fim " + onde + (d ? ", depois de " + d : "");
      if (a && d) return "entre " + d + " e " + a + (para ? ", em " + nomeDoLugar(para) : "");
      if (a || d) return (d ? "depois de " + d : "antes de " + a) + (para ? ", em " + nomeDoLugar(para) : "");
      return para ? "em " + nomeDoLugar(para) : "na tela inicial";
    }
    function ondeEsta(item) {
      var r = M.ehPasta(item) ? null : P.registroPorId(M.idDa(item)), pasta = (r && r.pastaId) || null;
      var s = sequencia(), l = (pasta ? s.dentro[pasta] : s.raiz) || [], i = l.indexOf(item);
      if (l.length < 2) return pasta ? "em " + nomeDoLugar(pasta) : "na tela inicial";
      return dizerLugar(pasta, { lugar: i === 0 ? "inicio" : i === l.length - 1 ? "fim" : "entre", antes: l[i + 1], depois: l[i - 1] });
    }
    function lugarDe(item) { var r = M.ehPasta(item) ? null : P.registroPorId(M.idDa(item)); return (r && r.pastaId) || null; }

    async function recusado(r, x) {
      var pedido = x.pedido, item = pedido.item, nome = nomeDe(item);
      var junto = x.junto && x.junto.length ? " " + x.junto.map(nomeDe).join(" e ") + (x.junto.length === 1 ? " também ficou onde estava: ia" : " também ficaram onde estavam: iam") + " para o lado de " + nome + "." : "";
      if (r.erro === "organizacao_mudou" || r.erro === "destino_mudou") {
        /* A decisão vale para o que está na tela agora. Se mudar enquanto a
           pergunta está aberta, o servidor recusa e ela volta, atualizada. */
        var de = M.ehPasta(item) ? null : lugarDe(item), para = pedido.para || null, viu = viuAgora();
        var novo = Object.assign({}, pedido, { de: de });
        var agora = M.aplicar(foto(), novo);
        if (r.erro === "organizacao_mudou" && agora.ok && !agora.mudou) return;
        if (!agora.ok && agora.erro === "pasta_nao_encontrada") { recusado(agora, x); return; }
        var perdido = r.erro === "destino_mudou" || (!agora.ok && agora.erro === "destino_mudou");
        if (perdido) novo = Object.assign(novo, { antes: null, depois: null, lugar: "fim" });
        /* Pedido velho demais: o servidor já não sabe se ele tinha sido
           feito antes do que veio depois. Não é o caso de culpar outra tela. */
        var antigo = !!(r.dados && r.dados.antigo);
        var vai = await UI.confirmar({
          titulo: perdido && r.erro === "destino_mudou" ? "O lugar escolhido mudou" : antigo ? "Este movimento é antigo" : nome + " já mudou de lugar",
          texto: (r.erro === "destino_mudou" ? nome + " continua " : antigo ? "A organização mudou bastante desde este movimento, e não dá para saber se ele já tinha sido feito. " + nome + " agora está " : "Em outra tela, " + nome + " mudou de lugar e agora está ") + ondeEsta(item) + ". " +
            (perdido ? "O lugar que você escolheu não existe mais: quem estava ao lado também mudou." : "Você escolheu " + dizerLugar(para, pedido) + "."),
          detalhe: junto.trim() || null,
          rotuloConfirmar: perdido ? (para ? "Pôr no fim da pasta" : "Pôr no fim") : "Usar a minha posição",
          rotuloCancelar: "Deixar onde está",
        });
        if (vai) enviar(novo, { viu: viu });
        return;
      }
      if (r.erro === "pasta_nao_encontrada") {
        UI.avisoAtencao((M.ehPasta(item) ? "Esta pasta não existe mais: foi excluída em outra tela." : "A pasta não existe mais. " + nome + " continua onde estava.") + junto);
        return;
      }
      if (r.erro === "nao_encontrado") { UI.avisoAtencao(nome + " não está mais nesta conta. A tela foi atualizada." + junto); c.carregar(); return; }
      if (nemComecou(r)) {
        /* O servidor nem começou: aqui, sim, nada mudou. */
        UI.avisoErro(nome + " não mudou de lugar — " + global.RAMAApi.frase(r).titulo + "." + junto,
          { acao: { rotulo: "Tentar de novo", aoClicar: function () { enviar(pedido, { operacao: x.operacao, viu: x.viu }); } }, duracao: 12000 });
        return;
      }
      UI.avisoDeFalha(r, "mudança de lugar");
    }

    /* Uma listagem que saiu antes de um gesto ser confirmado traz a
       organização velha: a confirmada fica. A marca diz qual é a mais nova;
       sem ela (servidor de antes), vale a ordem em que chegaram. */
    function marca() { return confirmacoes; }
    function conciliar(m) {
      var o = c.organizacao(), lida = marcaDe(o.ordem), tinha = ultima ? marcaDe(ultima.ordem) : null;
      if (o.incerta) {
        /* O servidor não conseguiu conferir: vale a última conferida, se há. */
        if (segura) adotar(segura);
        marcaVista = segura ? marcaDe(segura.ordem) : null;
      } else {
        if (m !== confirmacoes && ultima && (lida === null || tinha === null || lida < tinha)) { adotar(ultima); marcaVista = tinha; }
        else { marcaVista = lida; ultima = null; }
        segura = Object.assign(foto(), { ordem: { marca: marcaVista } });
      }
      base = fila.length ? foto() : null;
      fila.forEach(function (x) { aplicarLocal(x.pedido); });
      if (o.incerta) UI.avisoAtencao("O servidor não conseguiu conferir a organização agora. Seus personagens estão todos aqui; conferindo de novo…");
      if (o.pendente || o.incerta) terminarPendente(o.incerta);
      avisar(o.aviso);
    }

    /* Conta que nunca organizou: guarda a ordem que a página mostra, uma
       vez, para editar uma ficha não a fazer mudar de lugar. */
    function fixarPrimeiraVez() {
      if (fixou || !temOrdem() || fila.length || M.fixada(foto())) return;
      var regs = c.registros();
      if (regs.length + c.pastas().length < 2 || regs.some(function (r) { return r.sistema === null || r.sistema === undefined; })) return;
      fixou = true;
      enviar({ tipo: "fixar" }, { silencioso: true });
    }

    /* =================================================================
       MOVER
       ================================================================= */

    /* `lugar`: "inicio", "fim" ou "entre" os vizinhos. Sem ele, a pasta
       inteira é o destino (o fim dela). */
    function moverPara(item, para, antes, depois, lugar) {
      var pasta = M.ehPasta(item), r = pasta ? null : P.registroPorId(M.idDa(item));
      if (!pasta && !r) return Promise.resolve(false);
      var de = pasta ? null : r.pastaId || null;
      if (!suporta()) return moverAntigo(r, para);
      if (de === (para || null) && !temOrdem()) { UI.avisoAtencao(SEM_ORDEM); return Promise.resolve(false); }
      var pedido = { tipo: "mover", item: item, de: de, para: para || null, antes: antes || null, depois: depois || null };
      if (lugar) pedido.lugar = lugar;
      return enviar(pedido);
    }

    /* Servidor de antes da ordem manual: só trocar de pasta, como antes. */
    async function moverAntigo(r, para) {
      if (!r || (r.pastaId || null) === (para || null)) { UI.avisoAtencao(SEM_ORDEM); return false; }
      return P.moverAgora(r.id, para || null);
    }

    var SEM_ORDEM = "A ordem manual ainda não está disponível: falta atualizar o servidor (Apps Script) e rodar setupRama. As pastas continuam funcionando.";

    /* O que js/pastas-tela.js chama quando a pessoa escolhe a pasta na
       lista. Devolve true: já cuidamos disso. */
    function assumirMovimento(id, para) {
      if (!ativa() || !suporta()) return false;
      var r = P.registroPorId(id);
      if (!r) return true;
      var item = M.doPersonagem(id);
      if (para) moverPara(item, para).then(function (ok) { if (ok) UI.avisoOk(r.nome + " agora está em " + nomeDoLugar(para) + "."); });
      else retirar(r);
      return true;
    }

    /* Retirar sem escolher o lugar: logo depois da pasta de onde saiu. */
    function retirar(r) {
      if (!r.pastaId) return;
      var pasta = r.pastaId;
      moverPara(M.doPersonagem(r.id), null, null, M.daPasta(pasta), "entre").then(function (ok) { if (ok) UI.avisoOk(r.nome + " saiu da pasta e está ao lado dela, na tela inicial."); });
    }

    /* ---------- criar pasta com dois ---------- */

    function sugestaoDeNome(a, b) {
      var nome = a.campanha && a.campanha === b.campanha ? a.campanha : O.sistemaDe(a).id === O.sistemaDe(b).id ? O.sistemaDe(a).curto || O.sistemaDe(a).nome : "Nova pasta";
      nome = String(nome).slice(0, 54);
      var usados = {}, n = 2, livre = nome;
      c.pastas().forEach(function (p) { usados[String(p.nome).toLowerCase()] = true; });
      while (usados[livre.toLowerCase()]) livre = nome + " " + n++;
      return livre;
    }

    function juntar(alvoId, itemId, o) {
      var a = P.registroPorId(alvoId), b = P.registroPorId(itemId), operacoes = {}, viu = (o && o.viu) || viuAgora();
      if (!a || !b) return;
      if (!suporta()) { UI.avisoAtencao("Criar pasta a partir de dois personagens precisa do servidor atualizado (Apps Script). Use “Nova pasta” e mova os dois."); return; }
      var de = b.pastaId || null, ultimoNome = "";
      P.dialogoDeNome({
        titulo: "Nova pasta",
        rotulo: "Criar pasta",
        rotuloOcupado: "Criando…",
        contexto: "criação de pasta",
        valor: (o && o.nome) || sugestaoDeNome(a, b),
        selecionar: true,
        texto: "Com " + (a.nome || "Sem nome") + " e " + (b.nome || "Sem nome") + ".",
        enviar: function (nome) {
          if (!operacoes[nome]) operacoes[nome] = novaOperacao();
          ultimoNome = nome;
          return emSerie(async function () {
            var pedido = { tipo: "juntar", alvo: M.doPersonagem(alvoId), item: M.doPersonagem(itemId), de: de, nome: nome };
            var r = await pedir(pedido, operacoes[nome], M.fixada(foto()) ? null : vistaAtual(), undefined, viu);
            if (confirmar(r)) { recompor(); c.desenhar(); }
            else if (semResposta(r) && await c.reler()) {
              /* A resposta se perdeu, mas a listagem mostra a pasta com os
                 dois: foi criada. */
              c.desenhar();
              var x = P.registroPorId(alvoId), y = P.registroPorId(itemId), p = x && y && x.pastaId === y.pastaId ? P.pastaPorId(x.pastaId) : null;
              if (p && p.nome === nome) return { ok: true, dados: { pastaId: p.id } };
            }
            return r;
          });
        },
        aoFalhar: function (r, fechar) {
          if (r.erro !== "organizacao_mudou" && r.erro !== "nao_encontrado") return false;
          fechar();
          if (r.erro === "nao_encontrado") { UI.avisoAtencao("A pasta não foi criada: um dos dois personagens não está mais nesta conta."); c.carregar(); return true; }
          /* Quem mudou: um dos dois, ou os dois. */
          var quem = r.dados.itens || [r.dados.item || M.doPersonagem(itemId)], dois = quem.length > 1, x = P.registroPorId(alvoId), y = P.registroPorId(itemId);
          var nomes = quem.map(nomeDe).join(" e "), agora = quem.map(function (k) { return nomeDe(k) + " agora está " + ondeEsta(k); }).join("; ") + ".";
          var mudou = "Em outra tela, " + nomes + (dois ? " mudaram" : " mudou") + " de lugar" + (dois ? ". " + agora : " e agora está " + ondeEsta(quem[0]) + ".");
          /* Quem receberia o outro está numa pasta, e pasta dentro de pasta não existe. */
          if (!x || !y || x.pastaId) { UI.avisoAtencao("A pasta não foi criada. " + (r.dados.antigo ? agora : mudou)); return true; }
          /* Ainda dá, se a pessoa quiser. A decisão vale para o que está na
             tela agora: se mudar de novo, o servidor recusa e ela volta. */
          var viuNaPergunta = viuAgora();
          UI.confirmar({
            titulo: r.dados.antigo ? "Este pedido é antigo" : dois ? "Os dois já mudaram de lugar" : nomes + " já mudou de lugar",
            texto: r.dados.antigo ? "A organização mudou bastante desde então, e não dá para saber se a pasta “" + ultimoNome + "” já tinha sido criada antes. " + agora + " Nada foi criado agora."
              : mudou + " A pasta “" + ultimoNome + "” não foi criada.",
            rotuloConfirmar: "Criar mesmo assim", rotuloCancelar: dois ? "Deixar onde estão" : "Deixar onde está",
          }).then(function (sim) { if (sim) juntar(alvoId, itemId, { nome: ultimoNome, viu: viuNaPergunta }); });
          return true;
        },
        depois: function (d) {
          c.desenhar();
          if (!d.pastaId) { UI.avisoAtencao("A pasta já tinha sido criada, e outra tela a excluiu depois."); return; }
          P.destacar(d.pastaId, "");
          UI.avisoOk("Pasta criada com " + a.nome + " e " + b.nome + ".");
        },
      });
    }

    function criarPastaCom(id) {
      var a = P.registroPorId(id), m;
      var outros = sequencia().raiz.filter(function (k) { return !M.ehPasta(k) && M.idDa(k) !== id; }).map(function (k) { return P.registroPorId(M.idDa(k)); });
      if (!outros.length) { UI.aviso("Não há outro personagem fora de pasta para juntar com " + a.nome + "."); return; }
      m = UI.modal({
        titulo: "Criar pasta com…",
        conteudo: [
          el("p", { texto: "Quem entra na pasta com " + a.nome + "?" }),
          el("div.pasta-opcoes", { role: "group", "aria-label": "Personagens fora de pasta" }, outros.map(function (r) {
            return el("button.pasta-opcao.pasta-opcao--pessoa", { type: "button", onclick: function () { m.fechar(); juntar(id, r.id); } }, retratoENome(r));
          })),
        ],
        botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
      });
    }

    function retratoENome(r) {
      return [c.miniatura(r), el("span.pasta-opcao__nome", {}, [el("span", { texto: r.nome || "Sem nome" }), el("span.t-mini", { texto: [O.sistemaDe(r).curto, r.pastaId ? "em " + P.nomeDoLugar(r.pastaId) : ""].filter(Boolean).join(" · ") })])];
    }

    /* Vários de uma vez, para uma pasta: o caminho sem arraste. */
    function trazer(pastaId) {
      var s = sequencia(), fora = [], marcados = {};
      s.raiz.forEach(function (k) {
        if (!M.ehPasta(k)) fora.push(k);
        else if (M.idDa(k) !== pastaId) fora = fora.concat(s.dentro[M.idDa(k)]);
      });
      if (!fora.length) { UI.aviso("Todos os seus personagens já estão em “" + P.nomeDoLugar(pastaId) + "”."); return; }
      UI.modal({
        titulo: "Trazer para " + P.nomeDoLugar(pastaId),
        conteudo: el("div.pasta-opcoes", { role: "group", "aria-label": "Personagens fora desta pasta" }, fora.map(function (k) {
          var r = P.registroPorId(M.idDa(k));
          return el("label.pasta-opcao.pasta-opcao--pessoa", {}, retratoENome(r).concat([
            el("input", { type: "checkbox", onchange: function (ev) { marcados[k] = ev.target.checked; } }),
          ]));
        })),
        botoes: [
          { rotulo: "Cancelar", classe: "r-botao--fantasma" },
          { rotulo: "Trazer", classe: "r-botao--principal", aoClicar: function (fechar) {
            var escolhidos = fora.filter(function (k) { return marcados[k]; });
            if (!escolhidos.length) { UI.aviso("Marque quem vai para a pasta."); return; }
            fechar();
            if (suporta()) escolhidos.forEach(function (k) { moverPara(k, pastaId); });
            else escolhidos.reduce(function (p, k) { return p.then(function () { return P.moverAgora(M.idDa(k), pastaId); }); }, Promise.resolve());
          } },
        ],
      });
    }

    async function excluirPasta(p) {
      if (!suporta()) { P.excluirPasta(p); return; }
      var n = sequencia().dentro[p.id].length;
      var certeza = await UI.confirmar({
        titulo: "Excluir a pasta “" + p.nome + "”?",
        texto: n ? (n === 1 ? "O personagem desta pasta volta" : "Os " + n + " personagens desta pasta voltam") + " para a tela inicial, no lugar dela" + (temOrdem() ? " e na mesma ordem" : "") + "." : "A pasta está vazia.",
        detalhe: "Nenhum personagem é excluído.",
        rotuloConfirmar: "Excluir pasta",
        perigo: true,
      });
      if (!certeza) return;
      var operacao = novaOperacao();
      c.ocupados["pasta:" + p.id] = true;
      c.desenhar();
      var r = await emSerie(async function () {
        var resp = await pedir({ tipo: "excluir_pasta", pastaId: p.id }, operacao, M.fixada(foto()) ? null : vistaAtual());
        if (confirmar(resp)) recompor();
        else if (semResposta(resp) && await c.reler() && !P.pastaPorId(p.id)) resp = { ok: true, dados: { liberados: n } };
        return resp;
      });
      delete c.ocupados["pasta:" + p.id];
      c.desenhar();
      if (!r.ok) {
        if (semResposta(r)) UI.avisoErro("Não deu para confirmar a exclusão da pasta “" + p.nome + "” — " + global.RAMAApi.frase(r).titulo + ". A tela mostra o último estado confirmado.", { acao: { rotulo: "Conferir", aoClicar: c.carregar }, duracao: 20000 });
        else P.falhou(r, "A pasta “" + p.nome + "” não foi excluída", null);
        return;
      }
      var voltaram = (r.dados && r.dados.liberados) || 0;
      UI.avisoOk("Pasta “" + p.nome + "” excluída." + (voltaram ? " " + (voltaram === 1 ? "1 personagem voltou" : voltaram + " personagens voltaram") + " para a tela inicial." : ""));
    }

    /* =================================================================
       DESENHO
       ================================================================= */

    function ativa() { return P.modoIcones() && P.celular() && c.contexto() === "meus"; }
    function procurando() { return !!estado.porSistema || !!String(estado.busca || "").trim(); }

    /* O que está na tela, para saber se uma resposta mudou alguma coisa. */
    var desenhada = "";
    function assinatura() {
      var s = sequencia();
      return JSON.stringify([s.raiz, s.dentro, c.pastas().map(function (p) { return p.id + p.nome; }).sort()]);
    }

    function tela(m, partes) {
      ligarGesto();
      var vazio = !c.registros().length && !c.pastas().length;
      desenhada = assinatura();
      var filhos;
      if (vazio) filhos = [c.nenhum()];
      else if (procurando()) filhos = [resultados(m)];
      else filhos = [el("div.tela-inicial", {}, [gradeDaRaiz()])];
      return c.cabecalhos().concat([
        c.registros().length ? c.busca() : null,
        partes.estante,
        vazio ? null : el("div.secao-celular__cab.tela-inicial__cab", {}, [
          partes.exibicao,
          procurando() ? null : botaoOrganizar(),
        ]),
        c.aviso(),
        estado.porSistema ? c.sistemaAberto(m) : null,
        c.lista(filhos),
        !vazio && !procurando() && P.disponivel() && !temOrdem() ? el("p.t-mini.aviso-organizacao", { texto: SEM_ORDEM }) : null,
      ]);
    }

    /* Depois de a página pôr os nós no lugar. */
    function depoisDeDesenhar() {
      conferirJanela();
      if (janela) preencherJanela();
      fixarPrimeiraVez();
    }

    function botaoOrganizar() {
      return el("button.r-botao.r-botao--mini.r-botao--fantasma.botao-organizar", {
        type: "button", "aria-pressed": String(organizando), dataset: { foco: "organizar" },
        texto: organizando ? "Concluir" : "Organizar",
        title: "Tocar num ícone abre as opções dele",
        onclick: function () { trocarModo(!organizando); },
      });
    }
    function trocarModo(sim) {
      organizando = sim;
      global.RAMAArrastar.anunciar(sim ? "Organizando: tocar num ícone abre as opções dele." : "Organização concluída.");
      c.desenhar();
    }

    function plural(n) { return n === 1 ? "1 personagem" : n + " personagens"; }

    function variosSistemas() {
      var vistos = {}, regs = c.registros();
      return regs.some(function (r) { vistos[O.sistemaDe(r).id] = true; return Object.keys(vistos).length > 1; });
    }

    function grade(chaves, o) {
      var com = variosSistemas() && !estado.porSistema;
      return el("ul.tela-icones", {
        class: [organizando ? "tela-icones--organizando" : "", (o && o.classe) || ""].join(" ").trim(),
        "aria-label": (o && o.rotulo) || "Personagens e pastas", dataset: { superficie: (o && o.superficie) || "" },
      }, chaves.map(function (k) { return M.ehPasta(k) ? lugarDaPasta(P.pastaPorId(M.idDa(k))) : lugarDoPersonagem(P.registroPorId(M.idDa(k)), { sistema: com, pasta: !!(o && o.comPasta) }); })
        .concat((o && o.fim) || []));
    }

    function gradeDaRaiz() {
      return grade(sequencia().raiz, {
        superficie: "raiz",
        fim: [el("li.icone-lugar.icone-lugar--nova", {}, [
          el("button.icone.icone--nova", { type: "button", "aria-haspopup": "menu", dataset: { foco: "adicionar" }, onclick: function (ev) { menuDeAdicionar(ev.currentTarget); } }, [
            el("span.icone__foto", { "aria-hidden": "true" }, [UI.simbolo("mais", 22)]),
            el("span.icone__nome", { texto: "Adicionar" }),
          ]),
        ])],
      });
    }

    function lugarDaPasta(p) {
      var membros = (sequencia().dentro[p.id] || []).map(function (k) { return P.registroPorId(M.idDa(k)); });
      var botao = P.iconeDePasta({
        chave: p.id, nome: p.nome, lista: membros, total: membros.length, filtrado: null, selecionada: false, alvo: null, ocupada: P.ocupada(p.id),
        aoAbrir: function (b) { if (organizando) abrirMenu(b.closest("[data-icone]")); else abrirJanela(p.id, b); },
      });
      return el("li.icone-lugar", { dataset: { icone: M.daPasta(p.id) } }, [botao]);
    }

    function lugarDoPersonagem(r, o) {
      var s = O.sistemaDe(r), nome = r.nome || "Sem nome", pasta = o.pasta && r.pastaId ? P.nomeDoLugar(r.pastaId) : "";
      var foto = c.miniatura(r);
      foto.className = "r-avatar r-avatar--quadrado icone__foto";
      foto.setAttribute("aria-hidden", "true");
      var link = el("a.icone", {
        href: c.endereco(r), draggable: "false", title: nome,
        "aria-label": c.rotuloDeAbrir(r) + " · " + s.nome + (pasta ? " · na pasta " + pasta : ""),
        dataset: { foco: "icone-" + r.id },
        onclick: function (ev) {
          if (organizando) { ev.preventDefault(); abrirMenu(ev.currentTarget.closest("[data-icone]")); return; }
          c.aoAbrir(r, ev);
        },
      }, [
        foto,
        el("span.icone__nome", { "aria-hidden": "true", texto: nome }),
        pasta ? el("span.icone__sub.icone__sub--pasta", { "aria-hidden": "true" }, [UI.simbolo("pasta", 10), el("span", { texto: pasta })])
          : o.sistema ? el("span.icone__sub", { "aria-hidden": "true", texto: s.curto }) : null,
      ]);
      return el("li.icone-lugar", { dataset: { icone: M.doPersonagem(r.id), personagem: r.id } }, [link]);
    }

    /* Os achados, de qualquer pasta, na ordem da tela inicial. Aqui a
       posição não quer dizer nada: não se reordena, só se leva. */
    function resultados(m) {
      if (m.vazio) return c.semResultado(m);
      var passa = {}, s = sequencia(), ordem = [];
      m.visiveis.forEach(function (r) { passa[M.doPersonagem(r.id)] = true; });
      s.raiz.forEach(function (k) { ordem = ordem.concat(M.ehPasta(k) ? s.dentro[M.idDa(k)] : [k]); });
      ordem = ordem.filter(function (k) { return passa[k]; });
      return el("div.tela-inicial", {}, [
        estado.porSistema ? null : el("p.t-mini.tela-inicial__conta", { role: "status", texto: m.visiveis.length + " de " + plural(c.registros().length) + ", de todas as pastas" }),
        grade(ordem, { superficie: "", comPasta: true, rotulo: "Personagens encontrados" }),
      ]);
    }

    /* =================================================================
       A JANELA DA PASTA
       ================================================================= */

    /* A pasta escolhida (`estado.pasta`) é a janela aberta: qualquer
       caminho que a mude — o endereço, as Abas, uma exclusão em outra tela
       — passa por aqui no desenho seguinte. */
    function conferirJanela() {
      var quer = !procurando() && P.pastaPorId(estado.pasta) ? estado.pasta : "";
      if (janela && janela.id !== quer) fecharJanela({ historico: true });
      if (quer && !janela) montarJanela(quer, null, lugar && lugar.id === quer ? lugar : null);
      lugar = null;
    }

    function abrirJanela(id, origem) {
      if (P.ocupada(id)) return;
      montarJanela(id, origem || null, null);
      c.desenhar();
    }

    function historico(acao, n) {
      try {
        if (acao === "entrar") { global.history.pushState({ ramaJanela: n }, "", location.href); c.gravarEndereco(janela ? janela.id : estado.pasta); }
        else if (n) global.history.go(-n);
      } catch (e) { /* sem histórico: a janela fecha pelos botões */ }
    }

    function montarJanela(id, origem, como) {
      estado.pasta = id;
      /* Já estamos num nível do histórico (voltando da ficha, recarregando):
         a janela volta como estava, sem criar outro. */
      var no = (global.history.state && global.history.state.ramaJanela) || 0;
      if (!no) {
        c.gravarEndereco(O.TODOS);
        historico("entrar", 1);
        no = 1;
        if (como && como.expandida) { historico("entrar", 2); no = 2; }
      }
      nivel = no;

      var j = { id: id, expandida: no === 2, busca: (como && como.busca) || "", sistema: (como && como.sistema) || "", corpo: el("div.janela-pasta__corpo"), silencioso: false };
      j.modal = UI.modal({
        titulo: " ",
        classe: "r-modal--janela-pasta",
        conteudo: [j.corpo],
        fundoFecha: true,
        saida: 160,
        aoFechar: function () {
          if (janela !== j) return;
          janela = null;
          if (j.silencioso) return;
          var n = nivel;
          nivel = 0;
          organizando = false;
          estado.pasta = O.TODOS;
          c.desenhar();
          var volta = c.painel().querySelector('[data-foco="pasta-' + id + '"]');
          if (volta && ativa()) volta.focus({ preventScroll: true });
          if (n) { ignorarPop++; historico("sair", n); }
        },
      });
      janela = j;
      j.fundo = j.modal.janela.parentNode;
      j.fundo.classList.add("fundo-janela-pasta");
      j.rolagem = j.modal.janela.querySelector(".r-modal__corpo");

      var topo = j.modal.janela.querySelector(".r-modal__topo"), fechar = topo.querySelector('button[aria-label="Fechar"]');
      j.titulo = topo.querySelector("h2");
      j.conta = el("span.janela-pasta__conta.t-mini", { role: "status" });
      j.titulo.parentNode.insertBefore(el("div.janela-pasta__nome", {}, [j.titulo, j.conta]), topo.firstChild);
      j.opcoes = el("button.r-icone", { type: "button", "aria-haspopup": "menu", dataset: { foco: "janela-opcoes" }, onclick: function (ev) { menuDaJanela(ev.currentTarget); } }, [UI.simbolo("tresPontos")]);
      j.expandir = el("button.r-icone.janela-pasta__expandir", { type: "button", dataset: { foco: "janela-expandir" }, onclick: function () { expandir(!janela.expandida); } });
      topo.insertBefore(el("div.janela-pasta__acoes", {}, [j.opcoes, j.expandir, fechar]), null);
      j.saida = el("div.janela-pasta__saida", { "aria-hidden": "true" }, [el("span", { texto: "Arraste para cá para levar à tela inicial" })]);
      topo.parentNode.insertBefore(j.saida, topo.nextSibling);

      if (origem && origem.getBoundingClientRect) {
        preencherJanela();
        var a = origem.getBoundingClientRect(), b = j.modal.janela.getBoundingClientRect();
        j.modal.janela.style.transformOrigin = Math.round(a.left + a.width / 2 - b.left) + "px " + Math.round(a.top + a.height / 2 - b.top) + "px";
      } else j.fundo.classList.add("fundo-janela-pasta--parada");
      preencherJanela();
      if (como && como.rolagem) j.rolagem.scrollTop = como.rolagem;
      fechar.focus({ preventScroll: true });
    }

    /* Expandir e recolher são a mesma janela: a busca dela, a rolagem e a
       pasta ficam. */
    function expandir(sim) {
      if (!janela || janela.expandida === sim) return;
      if (sim) { historico("entrar", 2); nivel = 2; }
      else if (nivel === 2) { nivel = 1; ignorarPop++; historico("sair", 1); }
      mudarTamanho(sim);
    }

    function mudarTamanho(sim) {
      var no = janela.modal.janela, a = no.getBoundingClientRect();
      janela.expandida = sim;
      if (!sim) { janela.busca = ""; janela.sistema = ""; }
      preencherJanela();
      var b = no.getBoundingClientRect();
      animar(no, [{ transform: "translate(" + Math.round(a.left + a.width / 2 - b.left - b.width / 2) + "px," + Math.round(a.top + a.height / 2 - b.top - b.height / 2) + "px) scale(" + (a.width / b.width).toFixed(3) + "," + (a.height / b.height).toFixed(3) + ")", opacity: 0.7 }, { transform: "none", opacity: 1 }], 220, 5);
    }

    function fecharJanela(o) {
      if (!janela) return;
      var j = janela, n = nivel;
      j.silencioso = true;
      janela = null;
      nivel = 0;
      j.modal.fechar();
      if (o && o.historico && n) { ignorarPop++; historico("sair", n); }
    }

    function aoVoltar(ev) {
      if (ignorarPop) { ignorarPop--; c.gravarEndereco(); return; }
      var n = (ev.state && ev.state.ramaJanela) || 0;
      if (gesto && gesto.ativo()) gesto.cancelar();
      if (passo) terminarPasso(false);
      /* Com um menu ou outra janela por cima, Voltar fecha só ela. */
      if (janela && n < nivel && (menu || deCima() !== janela.fundo)) {
        if (menu) menu.fechar();
        else document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
        ignorarPop++;
        try { global.history.go(nivel - n); } catch (e) { ignorarPop--; }
        return;
      }
      if (!ativa()) return;
      if (!janela) { if (n) { estado.pasta = U.parametro("pasta") || O.TODOS; c.desenhar(); } return; }
      nivel = n;
      if (!n) { fecharJanela(); organizando = false; estado.pasta = O.TODOS; c.desenhar(); return; }
      if (janela.expandida !== (n === 2)) mudarTamanho(n === 2);
      c.gravarEndereco();
    }
    function deCima() {
      var l = document.querySelectorAll(".r-fundo:not(.r-fundo--saindo)");
      return l[l.length - 1] || null;
    }
    global.addEventListener("popstate", aoVoltar);

    function preencherJanela() {
      var j = janela, p = P.pastaPorId(j.id);
      if (!p) return;
      var todos = sequencia().dentro[p.id] || [], regs = todos.map(function (k) { return P.registroPorId(M.idDa(k)); });
      var visiveis = j.expandida ? O.filtrar(regs, { busca: j.busca, sistema: j.sistema }) : regs;
      var filtrando = visiveis.length !== regs.length || !!(j.expandida && (j.busca.trim() || j.sistema));
      j.titulo.textContent = p.nome;
      j.conta.textContent = filtrando ? visiveis.length + " de " + regs.length : plural(regs.length);
      j.opcoes.setAttribute("aria-label", "Opções da pasta " + p.nome);
      U.trocar(j.expandir, [UI.simbolo(j.expandida ? "recolher" : "expandir")]);
      j.expandir.setAttribute("aria-label", j.expandida ? "Voltar à janela pequena" : "Expandir a pasta");
      j.modal.janela.classList.toggle("r-modal--janela-expandida", j.expandida);
      j.fundo.classList.toggle("fundo-janela-pasta--expandida", j.expandida);
      j.modal.janela.style.setProperty("--colunas-janela", regs.length <= 4 ? 2 : regs.length <= 9 ? 3 : 4);

      ferramentas(regs);
      var ativo = document.activeElement, foco = ativo && j.corpo.contains(ativo) && ativo.dataset ? ativo.dataset.foco : "";
      var conteudo;
      if (!regs.length) {
        conteudo = el("div.janela-pasta__vazia", {}, [
          el("p", { texto: "Pasta vazia." }),
          el("button.r-botao", { type: "button", texto: "Trazer personagens", dataset: { foco: "trazer" }, onclick: function () { trazer(p.id); } }),
        ]);
      } else if (!visiveis.length) {
        conteudo = el("div.janela-pasta__vazia", {}, [
          el("p", { texto: "Ninguém desta pasta corresponde." }),
          el("button.r-botao", { type: "button", texto: "Limpar", onclick: function () { j.busca = ""; j.sistema = ""; preencherJanela(); } }),
        ]);
      } else conteudo = grade(visiveis.map(function (r) { return M.doPersonagem(r.id); }), { superficie: "janela", rotulo: "Personagens de " + p.nome });
      U.trocar(j.corpo, [conteudo]);
      if (foco) { var novo = j.corpo.querySelector('[data-foco="' + foco + '"]'); if (novo) novo.focus({ preventScroll: true }); }
      if (!document.activeElement || document.activeElement === document.body) j.modal.janela.querySelector('button[aria-label="Fechar"]').focus({ preventScroll: true });
    }

    /* Busca e sistema, só da pasta e só na janela expandida. Ficam no
       lugar entre um desenho e outro: quem digita não perde o teclado. */
    function ferramentas(regs) {
      var j = janela;
      if (!j.expandida || !regs.length) { if (j.barra) { j.barra.remove(); j.barra = null; } return; }
      var presentes = O.sistemasPresentes(regs).filter(function (s) { return s.n > 0; });
      if (!j.barra) {
        j.campo = el("input.r-entrada", { type: "search", placeholder: "Buscar nesta pasta", "aria-label": "Buscar nesta pasta", oninput: function (ev) { j.busca = ev.target.value; preencherJanela(); } });
        j.selecao = el("select.r-selecao", { "aria-label": "Filtrar esta pasta por sistema", onchange: function (ev) { j.sistema = ev.target.value; preencherJanela(); } });
        j.barra = el("div.janela-pasta__barra", { role: "search" }, [el("div.r-busca", {}, [el("span.r-busca__marca", {}, [UI.simbolo("busca")]), j.campo]), j.selecao]);
        j.corpo.parentNode.insertBefore(j.barra, j.corpo);
      }
      if (j.campo.value !== j.busca) j.campo.value = j.busca;
      if (j.sistema && !presentes.some(function (s) { return s.sistema.id === j.sistema; })) j.sistema = "";
      j.selecao.hidden = presentes.length < 2;
      U.trocar(j.selecao, [el("option", { value: "", texto: "Todos os sistemas" })].concat(presentes.map(function (s) {
        return el("option", { value: s.sistema.id, texto: s.sistema.nome + " (" + s.n + ")", selected: j.sistema === s.sistema.id });
      })));
      j.selecao.value = j.sistema;
    }

    /* =================================================================
       O MENU DE CONTEXTO
       ================================================================= */

    function abrirMenu(no) {
      var k = no.dataset.icone;
      if (M.ehPasta(k)) menuDaPasta(no, P.pastaPorId(M.idDa(k)));
      else menuDoPersonagem(no, P.registroPorId(M.idDa(k)));
    }

    function menuDoPersonagem(no, r) {
      if (!r) return;
      var raiz = !r.pastaId, posicional = temOrdem() && !!superficieDe(no), org = P.disponivel();
      var acoes = c.acoes(r);
      var itens = acoes.abrir.concat([
        org && !raiz && procurando() ? { rotulo: "Ver em “" + P.nomeDoLugar(r.pastaId) + "”", aoClicar: function () { verNaPasta(r); } } : null,
        "separador",
        org ? { rotulo: "Mover para pasta…", aoClicar: function () { P.escolherPasta(r); } } : null,
        org && !raiz ? { rotulo: "Retirar da pasta", aoClicar: function () { if (suporta()) retirar(r); else P.moverAgora(r.id, null); } } : null,
        org && raiz && suporta() ? { rotulo: "Criar pasta com…", aoClicar: function () { criarPastaCom(r.id); } } : null,
        posicional ? { rotulo: "Mover de lugar", aoClicar: function () { comecarPasso(no.dataset.icone); } } : null,
        "separador",
      ], acoes.outras, ["separador"], acoes.perigo);
      var detalhe = [O.sistemaDe(r).nome, r.classe, r.origem, r.campanha ? "Campanha: " + r.campanha : "", raiz ? "" : "Pasta: " + P.nomeDoLugar(r.pastaId)].filter(Boolean).join(" · ");
      flutuar(no, { titulo: r.nome || "Sem nome", detalhe: detalhe, itens: itens });
    }

    function itensDaPasta(p) {
      return [
        { rotulo: "Trazer personagens…", aoClicar: function () { trazer(p.id); } },
        { rotulo: "Renomear…", aoClicar: function () { P.renomearPasta(p); } },
      ];
    }
    function menuDaPasta(no, p) {
      if (!p || P.ocupada(p.id)) return;
      var n = (sequencia().dentro[p.id] || []).length;
      flutuar(no, { titulo: p.nome, detalhe: n ? plural(n) : "Pasta vazia", itens: [
        { rotulo: "Abrir", aoClicar: function () { abrirJanela(p.id, no.firstChild); } },
      ].concat(itensDaPasta(p), [
        temOrdem() ? { rotulo: "Mover de lugar", aoClicar: function () { comecarPasso(no.dataset.icone); } } : null,
        "separador",
        { rotulo: "Excluir pasta", perigo: true, aoClicar: function () { excluirPasta(p); } },
      ]) });
    }
    function menuDaJanela(botao) {
      var p = P.pastaPorId(janela.id);
      flutuar(botao, { titulo: p.nome, itens: itensDaPasta(p).concat([
        { rotulo: organizando ? "Concluir a organização" : "Organizar os ícones", aoClicar: function () { trocarModo(!organizando); } },
        "separador",
        { rotulo: "Excluir pasta", perigo: true, aoClicar: function () { excluirPasta(p); } },
      ]) });
    }
    function menuDeAdicionar(botao) {
      flutuar(botao, { titulo: "Adicionar", itens: [
        { rotulo: "Novo personagem", aoClicar: c.novoPersonagem },
        P.disponivel() ? { rotulo: "Nova pasta", aoClicar: function () { P.novaPasta(); } } : null,
      ] });
    }

    function verNaPasta(r) {
      var id = r.pastaId;
      c.limparFiltros();
      abrirJanela(id, null);
      var no = janela && janela.corpo.querySelector('[data-personagem="' + r.id + '"]');
      if (no) { no.scrollIntoView({ block: "center" }); no.classList.add("organizacao-recebeu"); setTimeout(function () { no.classList.remove("organizacao-recebeu"); }, 1400); }
    }

    /* O menu flutua ao lado do ícone. O nome inteiro vai no alto: é onde se
       lê o que a grade abreviou, sem abrir a ficha. */
    function flutuar(no, o) {
      if (menu) menu.fechar();
      var ancora = no.querySelector("a, button") || no, anterior = null;
      var itens = o.itens.filter(Boolean).filter(function (x, i, l) { return x !== "separador" || (i && l[i - 1] !== "separador" && i < l.length - 1); });
      var botoes = [];
      var lista = el("ul.r-menu__lista.menu-icone__lista", { role: "menu", "aria-label": "Opções de " + o.titulo }, itens.map(function (x) {
        if (x === "separador") return el("li.r-menu__separador", { role: "separator" });
        var b = el("button.r-menu__item", {
          type: "button", role: "menuitem", tabindex: "-1", class: x.perigo ? "r-menu__item--perigo" : "", texto: x.rotulo,
          onclick: function () { fechar(true); x.aoClicar(); },
        });
        botoes.push(b);
        return el("li", { role: "none" }, [b]);
      }));
      var caixa = el("div.menu-icone", {}, [
        el("div.menu-icone__cab", {}, [el("strong", { texto: o.titulo }), o.detalhe ? el("span.t-mini", { texto: o.detalhe }) : null]),
        lista,
      ]);
      var veu = el("div.menu-icone__veu", { onclick: function (ev) { ev.stopPropagation(); fechar(true); }, oncontextmenu: function (ev) { ev.preventDefault(); } });
      /* O ícone segue nítido, por cima do véu: é dele que o menu fala. */
      var copia = null;
      if (no.dataset.icone) {
        var c0 = no.getBoundingClientRect();
        copia = el("div.icone-lugar.menu-icone__copia", { "aria-hidden": "true" }, [no.firstChild.cloneNode(true)]);
        copia.firstChild.setAttribute("tabindex", "-1");
        copia.firstChild.removeAttribute("data-foco");
        copia.style.left = c0.left + "px";
        copia.style.top = c0.top + "px";
        copia.style.width = c0.width + "px";
      }
      var raiz = el("div.menu-icone__camada", {}, [veu, copia, caixa]);
      (janela && !janela.recolhida ? janela.fundo : document.body).appendChild(raiz);
      no.classList.add("icone-lugar--com-menu");
      /* No documento: ao levantar o dedo do toque longo, o navegador tira o
         foco do menu, e Esc e as setas têm de continuar valendo. */
      document.addEventListener("keydown", teclado, true);

      var r = ancora.getBoundingClientRect(), w = caixa.offsetWidth, h = caixa.offsetHeight, margem = 8;
      var x = Math.max(margem, Math.min(global.innerWidth - w - margem, r.left + r.width / 2 - w / 2));
      var y = r.bottom + 6;
      if (y + h > global.innerHeight - margem) y = r.top - h - 6 >= margem ? r.top - h - 6 : Math.max(margem, global.innerHeight - h - margem);
      caixa.style.left = Math.round(x) + "px";
      caixa.style.top = Math.round(y) + "px";
      caixa.style.transformOrigin = Math.round(r.left + r.width / 2 - x) + "px " + (y > r.top ? "0" : "100%");
      if (botoes[0]) botoes[0].focus({ preventScroll: true });

      function teclado(ev) {
        if (!raiz.isConnected) { document.removeEventListener("keydown", teclado, true); return; }
        var i = botoes.indexOf(document.activeElement), t = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: botoes.length - 1 }[ev.key];
        if (ev.key === "Escape" || ev.key === "Tab") { ev.preventDefault(); ev.stopPropagation(); fechar(true); return; }
        if (t === undefined && i < 0 && (ev.key === "Enter" || ev.key === " ")) t = 0;
        if (t === undefined) return;
        ev.preventDefault();
        ev.stopPropagation();
        botoes[(t + botoes.length) % botoes.length].focus();
      }
      function fechar(comFoco) {
        document.removeEventListener("keydown", teclado, true);
        if (!raiz.parentNode) return;
        raiz.parentNode.removeChild(raiz);
        no.classList.remove("icone-lugar--com-menu");
        if (menu && menu.fechar === fechar) menu = null;
        if (comFoco && ancora.isConnected) ancora.focus({ preventScroll: true });
      }
      menu = { fechar: fechar };
    }

    /* =================================================================
       ARRASTAR
       ================================================================= */

    function animar(no, quadros, ms, degraus) {
      var reduzido = false;
      try { reduzido = global.matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { /* sem consulta */ }
      if (reduzido || !no.animate) return null;
      var moderno = document.documentElement.getAttribute("data-interface") === "modern20";
      return no.animate(quadros, { duration: moderno ? ms : Math.round(ms * 0.7), easing: moderno ? "cubic-bezier(0.3, 0, 0, 1)" : "steps(" + (degraus || 3) + ", end)" });
    }

    function superficieDe(no) {
      var g = no.closest(".tela-icones");
      return g ? g.dataset.superficie : "";
    }

    function ligarGesto() {
      if (gesto) return;
      gesto = global.RAMAGestoIcones.ligar({
        seletor: "[data-icone]",
        vale: function () { return ativa() && !passo; },
        podeArrastar: function (no) { return P.disponivel() && !!superficieDe(no) && !(M.ehPasta(no.dataset.icone) && P.ocupada(M.idDa(no.dataset.icone))); },
        aoMenu: function (no) { abrirMenu(no); },
        fecharMenu: function () { if (menu) menu.fechar(); },
        aoIniciar: function (no) { return comecarArraste(no); },
      });
    }

    /* Uma grade durante um gesto: os lugares, na ordem em que estão, e o
       vago — onde o ícone cairia. A ordem muda por CSS (`order`): nenhum
       nó sai do lugar no documento, e o dedo não perde o ícone. */
    function pista(superficie, chave, vago) {
      var ul = superficie === "janela" ? janela.corpo.querySelector(".tela-icones") : c.painel().querySelector('.tela-icones[data-superficie="raiz"]');
      if (!ul) return null;
      if (vago) ul.insertBefore(vago, ul.querySelector(".icone-lugar--nova"));
      var nos = {}, ordem = [];
      U.$$("[data-icone]", ul).forEach(function (n) { if (n === vago || n.dataset.icone !== chave || !vago) { nos[n.dataset.icone] = n; ordem.push(n.dataset.icone); } });
      var inicial = ordem.slice();
      function aplicar(nova) {
        if (nova.join(" ") === ordem.join(" ")) return;
        var antes = {};
        ordem.forEach(function (k) { antes[k] = [nos[k].offsetLeft, nos[k].offsetTop]; });
        ordem = nova;
        ordem.forEach(function (k, i) { nos[k].style.order = i + 1; });
        var fim = ul.querySelector(".icone-lugar--nova");
        if (fim) fim.style.order = ordem.length + 1;
        ordem.forEach(function (k) {
          if (k === chave) return;
          var dx = antes[k][0] - nos[k].offsetLeft, dy = antes[k][1] - nos[k].offsetTop;
          if (dx || dy) animar(nos[k], [{ transform: "translate(" + dx + "px," + dy + "px)" }, { transform: "none" }], 170, 3);
        });
      }
      return {
        ul: ul, nos: nos,
        ordem: function () { return ordem; }, inicial: inicial,
        por: function (vizinho, depois) {
          var l = ordem.filter(function (k) { return k !== chave; });
          var i = vizinho ? l.indexOf(vizinho) + (depois ? 1 : 0) : l.length;
          l.splice(i, 0, chave);
          aplicar(l);
        },
        voltar: function () { aplicar(inicial.slice()); },
        limpar: function () {
          Object.keys(nos).forEach(function (k) { nos[k].style.order = ""; });
          var fim = ul.querySelector(".icone-lugar--nova");
          if (fim) fim.style.order = "";
          if (vago && vago.parentNode) vago.parentNode.removeChild(vago);
        },
        /* Com parte da pasta escondida pela busca, o primeiro da tela não é
           o início dela. */
        vizinhos: function () {
          var i = ordem.indexOf(chave), a = ordem[i + 1] || null, d = ordem[i - 1] || null, filtrada = superficie === "janela" && !!janela && !!(janela.busca.trim() || janela.sistema);
          return { antes: a, depois: d, lugar: filtrada || (a && d) ? "entre" : a ? "inicio" : "fim" };
        },
        mudou: function () { return ordem.join(" ") !== inicial.join(" "); },
      };
    }

    function comecarArraste(no) {
      var chave = no.dataset.icone, pasta = M.ehPasta(chave), superficie = superficieDe(no);
      var r = pasta ? null : P.registroPorId(M.idDa(chave)), de = r ? r.pastaId || null : null;
      var g = pista(superficie, chave, null);
      if (!g) return null;
      var visual = no.querySelector(".icone__foto, .pasta-icone").cloneNode(true);
      var rotulo = el("span.icone-fantasma__rotulo");
      var fantasma = el("div.icone-fantasma", { "aria-hidden": "true", class: pasta ? "icone-fantasma--pasta" : "" }, [el("div.icone-fantasma__corpo", {}, [visual]), rotulo]);
      document.body.appendChild(fantasma);
      document.documentElement.classList.add("arrastando-icone");
      no.classList.add("icone-lugar--vaga");
      global.RAMAArrastar.anunciar("Movendo " + nomeDe(chave) + ".");

      var vago = null, destino = null, candidato = "", timer = null, marcado = null, fora = 0;
      arraste = { chave: chave };

      function marcar(n, classe) {
        if (marcado) marcado.no.classList.remove(marcado.classe);
        marcado = n ? { no: n, classe: classe } : null;
        if (n) n.classList.add(classe);
      }
      function dizer(t, recusado) {
        if (rotulo.textContent !== t) { rotulo.textContent = t; ajustarRotulo(); }
        fantasma.classList.toggle("icone-fantasma--recusado", !!recusado);
      }

      /* `quando`: o destino só vale depois de o dedo ficar um instante nele
         — passar por cima não embaralha a grade nem propõe uma pasta. */
      function propor(nome, quando, fn, previa) {
        if (candidato === nome) return;
        candidato = nome;
        clearTimeout(timer);
        destino = null;
        marcar(null);
        dizer("");
        if (previa) previa();
        if (quando) timer = setTimeout(fn, quando); else fn();
      }

      function sairDaJanela() {
        if (superficie !== "janela") return;
        g.voltar();
        superficie = "raiz";
        janela.recolhida = true;
        janela.fundo.classList.add("fundo-janela-pasta--recolhida");
        vago = el("li.icone-lugar.icone-lugar--vaga", { dataset: { icone: chave } }, [el("span.icone", {}, [no.querySelector(".icone__foto").cloneNode(true), el("span.icone__nome", { texto: nomeDe(chave) })])]);
        var novo = pista("raiz", chave, vago);
        if (!novo) { vago = null; return; }
        g = novo;
        vago.hidden = true;
        candidato = "";
      }

      /* O rótulo não sai da tela, e perto do alto o ícone vai para baixo
         do dedo. */
      var px = 0;
      function ajustarRotulo() {
        var meio = rotulo.offsetWidth / 2 + 6;
        rotulo.style.left = Math.round(Math.max(meio, Math.min(global.innerWidth - meio, px)) - px) + "px";
      }
      function mover(x, y) {
        px = Math.max(38, Math.min(global.innerWidth - 38, x));
        fantasma.style.transform = "translate(" + Math.round(px) + "px," + Math.round(y) + "px)";
        fantasma.classList.toggle("icone-fantasma--baixo", y < 118);
        ajustarRotulo();
        if (superficie === "janela") {
          var j = janela.modal.janela.getBoundingClientRect(), s = janela.saida.getBoundingClientRect();
          var saindo = x < j.left - 10 || x > j.right + 10 || y < j.top - 10 || y > j.bottom + 10;
          var naFaixa = y >= s.top - (janela.expandida ? 60 : 0) && y <= s.bottom && x >= s.left && x <= s.right;
          janela.saida.classList.toggle("janela-pasta__saida--sobre", naFaixa);
          if (saindo) sairDaJanela();
          else if (naFaixa) {
            if (!fora) fora = setTimeout(function () { fora = 0; sairDaJanela(); mover(x, y); }, DEMORA_SAIR);
            propor("faixa", 0, function () { g.voltar(); destino = { tipo: "raiz" }; dizer("Levar à tela inicial"); });
            return;
          } else { clearTimeout(fora); fora = 0; }
        }
        avaliar(x, y);
      }

      function avaliar(x, y) {
        var b = g.ul.getBoundingClientRect(), topo = alturaDoTopo();
        var gx = x - b.left, gy = y - b.top;
        if (y < topo || gy < -28 || gx < -40 || gx > b.width + 40 || y > global.innerHeight) {
          propor("fora", 0, function () { g.voltar(); if (vago) vago.hidden = true; dizer("Solte para cancelar", true); });
          return;
        }
        /* O lugar sob o dedo, pela posição de cada um na grade — a animação
           dos vizinhos não conta. */
        var achado = null, longe = Infinity;
        g.ordem().forEach(function (k) {
          var n = g.nos[k];
          if (n.hidden) return;
          var l = n.offsetLeft, t = n.offsetTop, w = n.offsetWidth, h = n.offsetHeight;
          var dx = gx < l ? l - gx : gx > l + w ? gx - l - w : 0, dy = gy < t ? t - gy : gy > t + h ? gy - t - h : 0;
          var d = dx + dy * 2;
          if (d < longe) { longe = d; achado = { k: k, n: n, rx: (gx - l) / w, ry: (gy - t) / h, w: w, dy: gy - t - h }; }
        });
        if (!achado || achado.dy > achado.w * 0.6) { entre(null, true); return; }
        if (achado.k === chave) { if (candidato !== "vaga") propor("vaga", 0, function () { destino = { tipo: "entre" }; dizer(g.mudou() || vago ? "Soltar aqui" : ""); }); return; }
        var meio = achado.rx > 0.26 && achado.rx < 0.74 && achado.ry > 0.04 && achado.ry < 0.8;
        if (!pasta && meio) {
          if (M.ehPasta(achado.k)) { dentro(achado); return; }
          if (superficie === "raiz") { sobre(achado); return; }
        }
        entre(achado.k, achado.rx >= 0.5);
      }

      function entre(vizinho, depois) {
        if (superficie === (de ? "janela" : "raiz") && !temOrdem()) { propor("sem-ordem", 0, function () { dizer("Ordem manual indisponível", true); }); return; }
        propor("entre:" + vizinho + ":" + depois, DEMORA_MUDAR, function () {
          if (vago) vago.hidden = false;
          g.por(vizinho, depois);
          destino = { tipo: "entre" };
          dizer("Soltar aqui");
        });
      }
      function dentro(a) {
        var id = M.idDa(a.k), nome = P.nomeDoLugar(id);
        propor("dentro:" + id, 0, function () {
          if (id === de) { marcar(a.n, "icone-lugar--recusa"); dizer("Já está em “" + nome + "”", true); return; }
          if (P.ocupada(id)) { marcar(a.n, "icone-lugar--recusa"); dizer("A pasta está sendo alterada", true); return; }
          marcar(a.n, "icone-lugar--recebe");
          destino = { tipo: "dentro", pasta: id };
          dizer("Mover para “" + nome + "”");
        });
      }
      function sobre(a) {
        var id = M.idDa(a.k), nome = nomeDe(a.k);
        propor("sobre:" + id, DEMORA_JUNTAR, function () {
          marcar(a.n, "icone-lugar--junta");
          destino = { tipo: "juntar", alvo: id };
          dizer("Criar pasta com " + nome);
        }, function () { marcar(a.n, "icone-lugar--perto"); });
      }

      function encerrar() {
        clearTimeout(timer);
        clearTimeout(fora);
        marcar(null);
        no.classList.remove("icone-lugar--vaga");
        if (janela) { janela.saida.classList.remove("janela-pasta__saida--sobre"); }
        document.documentElement.classList.remove("arrastando-icone");
        g.limpar();
        arraste = null;
      }
      function sumirFantasma(alvo) {
        var a = fantasma.querySelector(".icone-fantasma__corpo").getBoundingClientRect(), b = alvo && alvo.isConnected ? alvo.getBoundingClientRect() : null;
        rotulo.textContent = "";
        var an = b && b.width ? animar(fantasma.firstChild, [{ transform: getComputedStyle(fantasma.firstChild).transform, opacity: 1 }, { transform: "translate(" + Math.round(b.left + b.width / 2 - a.left - a.width / 2) + "px," + Math.round(b.top + a.height / 2 - a.top - a.height / 2) + "px)", opacity: 0.4 }], 150, 3) : null;
        if (an) { an.onfinish = an.oncancel = function () { fantasma.remove(); }; setTimeout(function () { fantasma.remove(); }, 400); } else fantasma.remove();
      }
      function restaurarJanela() {
        if (!janela || !janela.recolhida) return;
        janela.recolhida = false;
        janela.fundo.classList.remove("fundo-janela-pasta--recolhida");
      }
      function redesenharAdiado() { if (adiado) { adiado = false; c.desenhar(); } }

      function cancelar(motivo) {
        encerrar();
        sumirFantasma(no);
        restaurarJanela();
        redesenharAdiado();
        global.RAMAArrastar.anunciar(motivo || "Movimento cancelado: nada mudou.");
      }

      function soltar() {
        var d = destino, v = g.vizinhos(), saiu = !!d && !!de && (superficie === "raiz" || d.tipo === "raiz"), mudou = g.mudou() || saiu;
        if (!d || (d.tipo === "entre" && !mudou)) { cancelar(rotulo.textContent && fantasma.classList.contains("icone-fantasma--recusado") ? rotulo.textContent + ". Nada mudou." : ""); return; }
        encerrar();
        if (d.tipo === "juntar") {
          sumirFantasma(null);
          restaurarJanela();
          redesenharAdiado();
          juntar(d.alvo, M.idDa(chave));
          return;
        }
        adiado = false;
        /* Quem saiu da janela já está na tela inicial: ela fecha. */
        if (saiu) { estado.pasta = O.TODOS; fecharJanela({ historico: true }); organizando = false; }
        if (d.tipo === "dentro") moverPara(chave, d.pasta);
        else if (d.tipo === "raiz") moverPara(chave, null, null, M.daPasta(de), "entre");
        else moverPara(chave, superficie === "janela" ? de : null, v.antes, v.depois, v.lugar);
        var novo = document.querySelector('[data-icone="' + (d.tipo === "dentro" ? M.daPasta(d.pasta) : chave) + '"]');
        sumirFantasma(novo);
        global.RAMAArrastar.anunciar(nomeDe(chave) + (d.tipo === "dentro" ? " foi para " + nomeDoLugar(d.pasta) + "." : " mudou de lugar."));
      }

      return {
        mover: mover, soltar: soltar, cancelar: function () { cancelar(""); },
        rolagem: function () {
          if (superficie === "janela") {
            var b = janela.rolagem.getBoundingClientRect(), cx = janela.rolagem;
            return { topo: b.top, base: b.bottom, rolar: function (dy) { var a = cx.scrollTop; cx.scrollTop += dy; return cx.scrollTop !== a; } };
          }
          return { topo: alturaDoTopo(), base: global.innerHeight, rolar: function (dy) { var a = global.scrollY; global.scrollBy(0, dy); return global.scrollY !== a; } };
        },
      };
    }

    function alturaDoTopo() {
      var t = document.querySelector(".app-topo");
      if (!t) return 0;
      var r = t.getBoundingClientRect();
      return Math.max(0, r.bottom);
    }

    /* =================================================================
       MOVER DE LUGAR, SEM ARRASTAR
       -----------------------------------------------------------------
       Uma barra com setas (e as setas do teclado): o ícone anda na grade
       e nada é gravado até “Concluir”.
       ================================================================= */

    function comecarPasso(chave) {
      var no = document.querySelector((janela ? ".r-modal--janela-pasta " : "#painel-personagens ") + '[data-icone="' + chave + '"]');
      if (!no) return;
      var g = pista(superficieDe(no), chave, null);
      if (!g) return;
      function botao(rotulo, simbolo, fn, classe) {
        return el("button.r-botao.r-botao--mini", { type: "button", class: classe || "", "aria-label": rotulo, onclick: fn }, simbolo ? [UI.simbolo(simbolo, 14)] : [rotulo]);
      }
      var barra = el("div.icones-barra", { role: "toolbar", "aria-label": "Mover " + nomeDe(chave) + " de lugar" }, [
        el("span.icones-barra__nome", { texto: "Movendo " + nomeDe(chave) }),
        el("div.icones-barra__acoes", {}, [
          botao("Um lugar antes", "esquerda", function () { andar(-1); }),
          botao("Um lugar depois", "direita", function () { andar(1); }),
          botao("Cancelar", "", function () { terminarPasso(false); }, "r-botao--fantasma"),
          botao("Concluir", "", function () { terminarPasso(true); }, "r-botao--principal"),
        ]),
      ]);
      (janela ? janela.modal.janela : document.body).appendChild(barra);
      no.classList.add("icone-lugar--movendo");
      passo = { chave: chave, no: no, pista: g, barra: barra, teclado: teclado, naJanela: !!janela };
      document.addEventListener("keydown", teclado, true);
      barra.querySelectorAll("button")[1].focus({ preventScroll: true });

      function andar(n) {
        var l = g.ordem(), i = l.indexOf(chave), para = Math.max(0, Math.min(l.length - 1, i + n));
        if (para === i) return;
        g.por(l[para], para > i);
        no.scrollIntoView({ block: "nearest" });
        global.RAMAArrastar.anunciar("Lugar " + (para + 1) + " de " + l.length + ".");
      }
      function teclado(ev) {
        var linha = Math.max(1, Math.round(g.ul.clientWidth / Math.max(1, no.offsetWidth)));
        var t = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -linha, ArrowDown: linha }[ev.key];
        if (ev.key === "Escape") { ev.preventDefault(); ev.stopImmediatePropagation(); terminarPasso(false); return; }
        if (t === undefined) return;
        ev.preventDefault();
        andar(t);
      }
    }

    function terminarPasso(gravar) {
      var p = passo;
      if (!p) return;
      passo = null;
      document.removeEventListener("keydown", p.teclado, true);
      p.barra.remove();
      p.no.classList.remove("icone-lugar--movendo");
      var v = p.pista.vizinhos(), mudou = p.pista.mudou(), r = P.registroPorId(M.idDa(p.chave));
      p.pista.limpar();
      if (gravar && mudou) { adiado = false; moverPara(p.chave, r ? r.pastaId || null : null, v.antes, v.depois, v.lugar); }
      else if (adiado) { adiado = false; c.desenhar(); }
      var foco = document.querySelector('[data-icone="' + p.chave + '"] :is(a, button)');
      if (foco) foco.focus({ preventScroll: true });
    }

    /* =================================================================
       A PÁGINA
       ================================================================= */

    /* Outra tela pode ter mudado a organização: ao voltar para esta aba,
       relê sem trocar nada de lugar no meio de um gesto. */
    var relidoEm = Date.now();
    document.addEventListener("visibilitychange", async function () {
      if (document.visibilityState !== "visible" || !ativa() || Date.now() - relidoEm < 20000 || fila.length || suspensos.length) return;
      relidoEm = Date.now();
      if (await c.reler({ segundoPlano: true })) atualizar();
    });

    return {
      ativa: ativa,
      tela: tela, depoisDeDesenhar: depoisDeDesenhar,
      assumirMovimento: assumirMovimento, moverPara: moverPara, juntar: juntar,
      emSerie: emSerie, marca: marca, conciliar: conciliar, novaOperacao: novaOperacao,
      /* Um desenho no meio de um gesto espera o fim dele. */
      segurar: function () { if (!arraste && !passo) return false; adiado = true; return true; },
      /* A tela deixou de ser esta (Abas, computador, a outra lista). */
      sair: function () {
        if (gesto) gesto.cancelar();
        if (passo) terminarPasso(false);
        adiado = false;
        if (menu) menu.fechar();
        organizando = false;
        fecharJanela({ historico: true });
      },
      guardarLugar: function () { return janela ? { id: janela.id, expandida: janela.expandida, busca: janela.busca, sistema: janela.sistema, rolagem: janela.rolagem.scrollTop } : null; },
      prepararLugar: function (g) { lugar = g && typeof g === "object" ? g : null; },
    };
  }

  global.RAMAPersonagensIcones = { criar: criar };
})(typeof window !== "undefined" ? window : globalThis);
