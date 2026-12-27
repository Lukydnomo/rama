/* =====================================================================
   R.A.M.A. — fila de gravação por entidade
   ---------------------------------------------------------------------
   Um lugar só para o problema de "a pessoa clicou rápido demais".

   O CASO QUE DEU ORIGEM A ISTO
   ---------------------------------------------------------------------

   O painel do mestre tem um [−] ao lado da vida de cada personagem. Ele
   tira quatro pontos clicando quatro vezes. Antes, cada clique virava
   uma requisição imediata — e as quatro saíam com a MESMA revisão, que
   era a que a listagem tinha trazido.

   O que acontecia: a primeira chegava, gravava e a revisão do servidor
   subia. As outras três chegavam com a revisão vencida e voltavam como
   conflito. A tela recarregava, o número piscava, e o mestre via 19 em
   vez de 16 sem entender por quê.

   Nada disso era erro de segurança nem de dados — o `rev` fez
   exatamente o trabalho dele. Era a interface pedindo quatro coisas
   quando queria uma.

   O QUE ESTA FILA FAZ
   ---------------------------------------------------------------------

     1. junta. Cliques seguidos na mesma coisa viram um envio só, com o
        último valor. Quatro cliques no [−] querem dizer "fica em 16",
        e um pedido basta para isso.

     2. serializa. Uma gravação por entidade de cada vez. O que chegar
        durante o voo espera, e vai depois com a revisão atualizada.

     3. separa entidades. A vida do Ana e a vida do Bruno são filas
        diferentes e não esperam uma pela outra.

   POR QUE JUNTAR AQUI É SEGURO, E ONDE NÃO SERIA
   ---------------------------------------------------------------------

   Porque o pedido carrega o valor FINAL, não a diferença. "Ponha em
   16" aplicado duas vezes deixa 16; "tire 1" aplicado duas vezes tira
   2. Juntar, repetir e reordenar são todos inofensivos quando a
   operação diz onde chegar em vez de quanto andar — e é por isso que a
   API do R.A.M.A. manda valor absoluto.

   Se algum dia existir uma operação de incremento de verdade, ela NÃO
   pode passar por aqui sem uma chave de idempotência própria, do jeito
   que as rolagens têm.

   A REPETIÇÃO É DO MESMO PEDIDO (v2.15)
   ---------------------------------------------------------------------

   Quando um envio falha no caminho, o que volta é o MESMO item — com o
   mesmo id de operação, se quem enviou o pôs no item. Se o servidor
   tinha gravado e só a resposta se perdeu, ele reconhece o id e
   responde que deu certo, em vez de acusar conflito com o próprio
   ajuste. Um clique que chegou enquanto isso NÃO é descartado: ele
   espera a repetição e sobe depois, com a revisão que ela trouxer.

   O QUE ESTA FILA NÃO É
   ---------------------------------------------------------------------

   Não é um cache, não guarda nada em disco e não sobrevive a um
   recarregamento da página. É uma fila em memória para o intervalo
   entre o clique e a resposta.
   ===================================================================== */

(function (global) {
  "use strict";

  var ESPERA_PADRAO = 280;
  var MAX_TENTATIVAS = 3;
  var JANELA_ALEATORIA = 400;

  /* criar({
       espera,        ms de agrupamento (padrão 280)
       enviar(item),  faz a chamada e devolve a resposta da API
       aoConflito(item, resposta)  opcional. Vê o que mudou lá e devolve
                         o item, para ir de novo com o que ela pôs nele (o
                         clique mais novo, se houver, vai no lugar dele); a
                         resposta que fica no lugar do conflito, como
                         { ok: true, … } se já está como se pediu; ou null,
                         para desistir. Sem ela, conflito é tratado como erro.
       aoEstado(chave, estado, item)  opcional. "pendente" | "salvando" |
                         "salvo" | "erro" | "conflito"
     }) */
  function criar(opcoes) {
    var o = opcoes || {};
    var espera = o.espera === undefined ? ESPERA_PADRAO : o.espera;

    /* Uma entrada por entidade. `pendente` é o que ainda não subiu;
       `voando` é verdade enquanto a resposta não voltou. */
    var filas = {};

    function entrada(chave) {
      if (!filas[chave]) filas[chave] = { pendente: null, repetir: null, voando: false, timer: null, tentativa: 0 };
      return filas[chave];
    }

    function avisar(chave, estado, item, resposta) {
      if (o.aoEstado) o.aoEstado(chave, estado, item, resposta);
    }

    /* O ponto de entrada. Chamado a cada clique, sem custo de rede. */
    function definir(chave, item) {
      var e = entrada(chave);

      /* O último valor vence. Guardar os anteriores só serviria para
         mandar ao servidor estados pelos quais a tela já passou. */
      e.pendente = item;
      avisar(chave, "pendente", item);

      clearTimeout(e.timer);
      e.timer = setTimeout(function () { correr(chave); }, espera);
    }

    /* Sobe agora o que estiver esperando, sem o agrupamento. */
    function agora(chave) {
      var e = entrada(chave);
      clearTimeout(e.timer);
      return correr(chave);
    }

    async function correr(chave) {
      var e = entrada(chave);

      if (e.voando || (!e.pendente && !e.repetir)) return;

      /* O que falhou no caminho vai antes, igual; o clique mais novo, depois. */
      var item;
      if (e.repetir) { item = e.repetir; e.repetir = null; }
      else { item = e.pendente; e.pendente = null; }
      e.voando = true;
      avisar(chave, "salvando", item);

      var r = await pedir(o.enviar, item), refeito = null;

      /* Alguém mais mexeu na mesma ficha. Não é caso de repetir com a
         mesma revisão — isso daria conflito de novo, para sempre. É caso
         de ver o que mudou, e até lá nada mais sai desta entidade. */
      if (r && r.erro === "conflito" && o.aoConflito && e.tentativa < MAX_TENTATIVAS) {
        e.tentativa++;
        refeito = await pedir(o.aoConflito, item, r);
        if (refeito && refeito.ok !== undefined) { r = refeito; refeito = null; }
      }

      e.voando = false;

      if (refeito) {
        if (!e.pendente) e.pendente = refeito;
        correr(chave);
        return;
      }

      if (r && r.ok) {
        e.tentativa = 0;
        avisar(chave, "salvo", item, r);
        if (o.aoConcluir) o.aoConcluir(chave, item, r);

        /* Chegou coisa nova durante o voo: sobe agora, já com a
           revisão que esta resposta trouxe. */
        if (e.pendente) correr(chave);
        return;
      }

      /* Falha passageira: volta a tentar, com espera crescente e
         variação aleatória — vinte fichas abertas na mesma mesa não
         podem recomeçar todas no mesmo instante. */
      if (e.tentativa < MAX_TENTATIVAS && ehPassageiro(r)) {
        e.tentativa++;
        e.repetir = item;
        avisar(chave, "erro", item, r);
        clearTimeout(e.timer);
        e.timer = setTimeout(function () { correr(chave); },
          800 * e.tentativa + Math.floor(Math.random() * JANELA_ALEATORIA));
        return;
      }

      /* Desistiu deste. O clique mais novo ainda não foi tentado, e vai — a
         não ser num conflito: ele partiu do mesmo número, que já não está
         lá, e cai junto, com um aviso só. */
      var conflito = !!r && r.erro === "conflito";
      e.tentativa = 0;
      if (conflito) e.pendente = null;
      else if (e.pendente) { correr(chave); return; }
      avisar(chave, conflito ? "conflito" : "erro", item, r);
      if (o.aoFalhar) o.aoFalhar(chave, item, r);
    }

    async function pedir(fn, item, resposta) {
      try {
        return await fn(item, resposta);
      } catch (erro) {
        console.error("[R.A.M.A. · fila] exceção ao enviar", erro);
        return { ok: false, erro: "sem_conexao" };
      }
    }

    /* Repetir só faz sentido para o que pode dar certo depois. Sessão
       vencida, permissão negada e dados recusados são respostas
       definitivas: insistir não muda nada e esconde o motivo. */
    function ehPassageiro(r) {
      var erro = r && r.erro;
      return erro === "sem_conexao" || erro === "prazo" ||
             erro === "servidor_falhou" || erro === "ocupado" ||
             erro === "armazenamento_falhou";
    }

    function temPendencia() {
      return Object.keys(filas).some(function (k) {
        return filas[k].pendente || filas[k].repetir || filas[k].voando;
      });
    }

    function parar() {
      Object.keys(filas).forEach(function (k) { clearTimeout(filas[k].timer); });
      filas = {};
    }

    return {
      definir: definir,
      agora: agora,
      temPendencia: temPendencia,
      parar: parar,
    };
  }

  /* ===================================================================
     A MESA QUE SE GRAVA INTEIRA
     -------------------------------------------------------------------
     Hexatombe, Hacking, Perigos, Oblívio, Vampiro, Goblins e Tormenta20
     gravam o estado todo, com a revisão em que ele se baseou e um id. Depois
     disso, algumas ainda levam às fichas o que a mesa fez: a noite, o
     descanso, o castigo. Cada parte pode ficar sem resposta.

     Então a ação fica PRESA até ter desfecho. O mesmo pedido, com o mesmo id,
     vai de novo pelo botão do aviso ou antes da próxima ação desta mesa, e o
     servidor o reconhece: entra uma vez só. Se outra janela gravou antes, a
     mesa não entra, e as fichas não recebem nada. Trocar de aba não a solta.

     Quem fecha o aviso no × desistiu dela: não vai mais sozinha com a próxima
     ação. A mesa é lida, e só se a ação tiver chegado o resto dela segue.

     A janela que a mandou, com o que se via nela, também fica na memória:
     confirmar de novo ali, igual, é a mesma gravação, e quando ela entra pelo
     aviso a janela fecha. Assim um segundo toque não cria outra.

     Sair da aba e voltar faz outra tela da mesma mesa. A ação que ficou a
     caminho termina nela: é ali que a resposta aparece, e enquanto não vem
     nenhuma outra sai.

       mesa({
         chave,                    a ferramenta e a campanha
         raiz,                     o elemento da aba (os rascunhos dela)
         rev(), novoId(),
         salvar(rev, id, estado),  a chamada da API
         receber(r),               põe na tela o estado da resposta, se não for
                                   mais velho que o dela
         reler(),                  a leitura da aba; devolve a resposta e chama
                                   conferir() depois de aceitar
         pintar(),
         antes(p),                 (opcional) mostra o que a regra disse
         depois(p),                (opcional) o que segue para as fichas; devolve
                                   a resposta, ou nada. Pode correr mais de uma
                                   vez para o mesmo `p.id`: ids estáveis
         contexto, outra           os textos da falha e do conflito
       })
       .operar(montar, sucesso)    montar() → { estado, r }, ou nada se a
                                   regra recusou (e ela já disse por quê).
                                   → `r` depois de gravar, ou false
       .conferir(), .ocupada()
     =================================================================== */
  var presas = {}, telas = {}, aCaminho = {};

  function mesa(o) {
    var U = global.RAMAUtil, UI = global.RAMAUI, Api = global.RAMAApi;
    telas[o.chave] = { o: o, mandar: mandar };

    /* A tela desta mesa que está aberta agora. */
    function tela() { return telas[o.chave].o; }
    function ocupada() { return !!aCaminho[o.chave]; }

    async function operar(montar, sucesso) {
      /* Antes de recusar: o campo que pediu a gravação grava sozinho. */
      U.tentarGravar(o.raiz);
      if (ocupada()) return false;
      /* Restaurar rascunhos não grava; o envio é o formulário de onde a
         ação partiu. */
      if (U.restaurandoRascunhos()) return false;
      var envio = U.prepararEnvio(o.raiz), presa = presas[o.chave];
      if (presa && daJanela(presa)) return mandar(presa, true);
      if (presa && !(await resolver(presa))) return false;
      var feito = montar();
      if (!feito) return false;
      /* Cópia: o que a tela mudar depois não entra no pedido repetido. */
      return mandar({ rev: o.rev(), id: o.novoId(), estado: U.copiar(feito.estado), r: feito.r, envio: envio, sucesso: sucesso, conta: conta(), janela: janela() }, true);
    }

    /* O que ficou sem resposta, antes de outra ação. → esta pode seguir? */
    async function resolver(p) {
      if (p.gravada && !p.dispensada) return !!(await mandar(p, true)) && !presas[o.chave];
      if (!p.gravada && !p.dispensada) {
        if (await mandar(p, true)) UI.avisoAtencao("O que tinha ficado sem resposta está gravado. Confira a mesa: se ainda quiser esta outra ação, repita.", { duracao: 9000 });
        return false;
      }
      if (!p.gravada) {
        var l = await tela().reler();
        if (!l || !l.ok) { UI.avisoDeFalha(l, o.contexto, { daCampanha: true }); return false; }
        if (ocupada() || tela().rev() !== p.rev) { UI.avisoAtencao("A mesa mudou. Confira: se ainda quiser esta ação, repita.", { duracao: 9000 }); return false; }
      }
      soltar(p);
      return true;
    }

    /* O que se escolhe fora dos campos (uma lista que se monta, um botão
       marcado) também é da ação: é o que se lê no corpo da janela. */
    function janela() {
      var j = UI.janelaAberta(), corpo = j && j.fundo.querySelector(".r-modal__corpo");
      return j && { de: j, campos: JSON.stringify(U.$$("input, select, textarea", j.fundo).map(function (c) { return /^(checkbox|radio)$/.test(c.type) ? c.checked : c.value; })
        .concat(U.$$("[aria-pressed]", j.fundo).map(function (b) { return b.getAttribute("aria-pressed"); }), corpo ? corpo.textContent : "")) };
    }
    function daJanela(p) { var j = janela(); return !!j && !!p.janela && j.de === p.janela.de && j.campos === p.janela.campos; }

    function soltar(p) { if (presas[o.chave] === p) delete presas[o.chave]; }
    function prender(p, r) {
      p.dispensada = false;
      presas[o.chave] = p;
      p.fechar = UI.avisoDeFalha(Object.assign({}, r, { gravacaoIncerta: true }), o.contexto, {
        daCampanha: true, nome: p.gravada ? "Levar às fichas" : "",
        tentarDeNovo: function () { return retomar(o.chave, p); },
        aoDispensar: function () { p.dispensada = true; },
      });
    }

    /* `daAcao`: quem espera a resposta é a própria ação, e não o aviso dela
       nem uma leitura. */
    async function mandar(p, daAcao) {
      if (ocupada()) return false;
      if (p.fechar) { p.fechar(); p.fechar = null; }
      aCaminho[o.chave] = p;
      try {
        if (!p.gravada && !(await gravar(p))) return false;
        soltar(p);
        var f = o.depois ? await tela().depois(p) : null;
        if (f && !f.ok) {
          if (Api.semResposta(f) || f.erro === "ocupado") prender(p, f);
          else UI.avisoDeFalha(f, "efeitos nas fichas", { daCampanha: true, nome: "Levar às fichas" });
        }
        if (p.sucesso) { p.sucesso(p.r); p.sucesso = null; }
        U.manterRascunhos(tela().raiz, tela().pintar, { envio: p.envio });
        if (!daAcao && daJanela(p)) p.janela.de.fechar();
        return p.r || true;
      } finally {
        delete aCaminho[o.chave];
      }
    }

    async function gravar(p) {
      var g = p.conta === conta() ? await o.salvar(p.rev, p.id, p.estado) : { ok: false, erro: "conta_mudou" };
      if (Api.semResposta(g) || (p.incerta && g.erro === "ocupado")) { p.incerta = true; prender(p, g); return false; }
      if (g.ok) {
        /* Confirmado: revisão, estado e envio valem desde já, enquanto o
           resto ainda vai às fichas. */
        p.gravada = true;
        tela().receber(g);
        U.confirmarEnvio(p.envio);
        if (o.antes) tela().antes(p);
        /* Tinha chegado, e outra tela gravou depois: é a mesa dela que se vê. */
        if (g.repetida && Number(g.rev) > Number(p.rev) + 1) UI.avisoAtencao("O envio que tinha ficado sem resposta chegou, e a mesa mudou em outra tela depois dele. Confira como ela está.", { duracao: 10000 });
        return true;
      }
      soltar(p);
      if (g.erro === "conflito" && g.dados) {
        tela().receber(g);
        U.manterRascunhos(tela().raiz, tela().pintar);
        if (!p.dispensada) UI.avisoAtencao((p.incerta ? "O que tinha ficado sem resposta não entrou. " : "") + o.outra, p.incerta ? { duracao: 10000 } : undefined);
      } else UI.avisoDeFalha(g, o.contexto, { daCampanha: true });
      return false;
    }

    return {
      operar: operar,
      ocupada: ocupada,
      /* A revisão de lá já não é a da gravação presa: ou foi ela que entrou, ou
         não entra mais. Perguntar não grava a mesa de novo. */
      conferir: function () { var p = presas[o.chave]; if (p && !p.gravada && !ocupada() && tela().rev() !== p.rev) mandar(p); },
    };
  }

  function conta() {
    var A = global.RAMAAuth, a = A && A.agente && A.agente();
    return A && A.contaMudou && A.contaMudou() ? "" : (a && a.id) || "";
  }
  /* O botão do aviso: só enquanto a gravação de que ele fala estiver presa. */
  function retomar(chave, p) { return presas[chave] === p && !p.dispensada && !aCaminho[chave] ? telas[chave].mandar(p) : false; }
  /* A conta saiu da campanha, ou ela foi excluída. */
  function largarMesas() {
    Object.keys(presas).forEach(function (k) { if (presas[k].fechar) presas[k].fechar(); });
    presas = {};
  }

  global.RAMAFila = { criar: criar, mesa: mesa, largarMesas: largarMesas };
})(window);
