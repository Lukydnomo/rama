/* =====================================================================
   R.A.M.A. — Ordem Paranormal · criação guiada
   =====================================================================
   O passo a passo do livro (OPRPG p.13), em uma janela com etapas.

   ---------------------------------------------------------------------
   A ORDEM DOS PASSOS É A DO LIVRO, E ISSO IMPORTA
   ---------------------------------------------------------------------

     1. conceito    quem é essa pessoa — a IDADE (e o interruptor das
                    regras de idade, OPRPG p. 172-174) — e o PERFIL: agente da Ordem,
                    Mundano (NEX 0%, OPRPG p. 171) ou Sobrevivente
                    (estágios, SAH p. 30). O perfil vem antes dos
                    atributos porque muda a distribuição: 3 pontos em
                    vez de 4. Trocar de perfil depois não apaga nada: a
                    etapa que ficou inválida diz o que ajustar.
     2. atributos   4 pontos, teto 3, um pode ir a 0 por +1
     3. origem      duas perícias treinadas e um poder
     4. classe      PV, PE, Sanidade, perícias e proficiências
     5. perícias    o que sobrou para escolher
     6. revisão     o que ficou, e o que ainda falta decidir

   Perícias vêm depois de origem e classe porque o NÚMERO delas depende
   das duas, e quais já estão escolhidas depende da origem. Perguntar
   antes seria perguntar sem ter como responder.

   ---------------------------------------------------------------------
   O QUE ESTA TELA NÃO FAZ
   ---------------------------------------------------------------------

   Escolher pela pessoa. Quando uma etapa tem pendência — um poder de
   classe a definir, um aumento de atributo a distribuir — ela aparece
   na revisão com o botão que abre a escolha certa. Dá para resolver ali
   mesmo ou criar o personagem com a pendência em aberto e resolver
   depois, na aba Progressão. Preencher sozinho seria decidir o
   personagem de alguém.

   ---------------------------------------------------------------------
   FORA DAS REGRAS
   ---------------------------------------------------------------------

   As quantidades do livro são a referência, não uma trava. Cada etapa diz
   o que está fora delas, e "Continuar" vira "Continuar mesmo assim". A
   Revisão reúne tudo, e criar confirma de uma vez: os valores ficam, a
   distribuição prevista vai junto (ordem.criacao) e a ficha nasce com o
   registro das exceções (js/registros.js). Quem diz o que diverge é
   js/ordem/revisao.js — o mesmo que a ficha usa depois.

   Continuam obrigatórios o que não é quantidade do jogo: o nome, a classe
   e a idade quando as regras de idade estão ligadas. NEX, nível e estágio
   seguem os limites da progressão.

   ---------------------------------------------------------------------
   COMEÇAR ADIANTADO
   ---------------------------------------------------------------------

   Dá para criar um personagem já em NEX 50%. A tela reúne o que aquele
   NEX acumulou — trilha, aumentos de atributo, graus de treinamento,
   poderes, afinidade — numa lista só, sem obrigar ninguém a salvar uma
   ficha por etapa anterior. As escolhas usam as mesmas janelas e o
   mesmo motor de progressão da ficha: o que se decide aqui é o que a
   ficha vai mostrar.

   ---------------------------------------------------------------------
   REGRAS QUE MUDAM A PROGRESSÃO
   ---------------------------------------------------------------------

   NEX & Experiência (e Evolução por Patentes) trocam o trilho que decide
   PV, PE, Sanidade e as etapas. Por isso a revisão as mostra ANTES das
   pendências: descobrir depois de resolver tudo que a mesa separa nível
   e NEX seria refazer a progressão. A chave é a mesma da aba Regras da
   ficha (RAMAOrdemOpcionais) e vai gravada junto.

   No rascunho, ligar NEX & Experiência põe o nível no equivalente ao NEX
   escolhido (1 nível por 5%), e desligar devolve ao NEX o equivalente ao
   nível — o personagem continua no mesmo degrau. O NEX por exposição
   fica editável enquanto a regra estiver ligada.

   ---------------------------------------------------------------------
   EXERCÍCIO (tutorial de Ordem)
   ---------------------------------------------------------------------

   opcoes.exercicio = { rascunho, aoMudar(rascunho), aoCriar(ficha) }
   rascunho = { d, etapa, fora }: os campos, a etapa e o que está fora das regras
   As etapas são estas mesmas. O rascunho fica com quem chamou, e no fim a
   ficha volta para ele: nada é criado na conta e a página não muda.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var F = global.RAMAFicha;
  var C = global.RAMAOrdemCatalogo;
  var R = global.RAMAOrdemRegras;
  var E = global.RAMAOrdemProgressao;
  var ES = global.RAMAOrdemEscolhas;
  var OP = global.RAMAOrdemOpcionais;
  var RV = global.RAMAOrdemRevisao;
  var el = U.el;

  function abrir(opcoes) {
    var o = opcoes || {};
    var campanhas = o.campanhas || [];
    var SUP = global.RAMASuplementos;
    var EX = o.exercicio || null;
    var contextoDeAntes = EX && SUP ? SUP.contexto() : {};
    /* As regras da mesa de quem abriu (a ficha atrás, por exemplo) voltam
       quando a criação fecha. */
    var mesaDeAntes = R.contextoDaMesa ? R.contextoDaMesa() : null;

    /* O rascunho. Nada é gravado até a última etapa. */
    var d = {
      nome: "",
      conceito: "",
      campanhaId: "",
      nex: 5,
      /* "agente", "mundano" ou "sobrevivente". Mundano e Sobrevivente
         SÃO a classe; o agente escolhe a classe na etapa Classe. */
      perfil: "agente",
      estagio: 1,
      atributos: { agi: 1, "for": 1, int: 1, pre: 1, vig: 1 },
      /* Os que a pessoa tirou da base. Os outros acompanham a base que
         valer (ajustarBases): o 1 inicial não é um ponto gasto. */
      atributosMexidos: {},
      origem: "",
      /* Amnésico deixa as duas perícias à escolha do mestre; a tela
         precisa de um lugar para guardá-las. */
      periciasDaOrigem: [],
      classe: "",
      /* Para o combatente, uma de cada par. */
      escolhasDeClasse: [],
      periciasEscolhidas: [],
      trilha: "",
      /* As decisões de progressão feitas na revisão, no mesmo formato
         que a ficha grava. */
      escolhas: [],
      afinidade: { elemento: "", nomeOutro: "", adiada: false },
      /* Regras opcionais (a forma de progressão é escolhida na etapa
         Conceito) e, com NEX & Experiência, o nível de experiência — que
         passa a mandar na progressão. */
      opcionais: {},
      nivel: 1,
      nivelDefinido: false,
      /* Os rituais escolhidos na revisão. A criação de um ocultista
         abre os três iniciais, e o ritual tem de ir para algum lugar
         antes de a ficha existir — aqui. Eles vão inteiros para a ficha
         em `gravar`, com o vínculo que as escolhas já guardam. */
      rituais: [],
      /* Suplementos (v6.1): a seleção feita na escolha do tipo de ficha
         (sempre uma lista explícita na criação; vazia = só o livro
         básico). Vale para as escolhas desta criação e vai para a ficha. */
      suplementos: SUP ? SUP.ativos("ordem", Array.isArray(o.suplementos) ? o.suplementos : null) : [],
      /* Personagens de Idade Variada (js/ordem/idade.js): a idade, opcional
         enquanto informativa; com a regra ligada (d.opcionais.idadeVariada),
         as decisões da faixa — benefícios da origem e desvantagens. */
      idade: { anos: null, beneficiosOrigem: null, desvantagens: [], mesa: null },
      /* O motivo das exceções, se a pessoa quiser escrever. */
      motivo: "",
    };

    /* O que vale aqui: a seleção da criação ∩ o que a campanha escolhida
       permite. Todas as listas perguntam a C.fonteLiberada. */
    function aplicarSuplementos() {
      if (!SUP) return;
      var camp = campanhas.filter(function (c) { return c.id === d.campanhaId; })[0];
      SUP.definirContexto({ sistema: "ordem", ficha: d.suplementos, campanha: camp ? SUP.daCampanha(camp.suplementos, "ordem") : undefined });
    }
    /* As regras da campanha escolhida valem nos números da criação e da
       revisão, como valerão na ficha. */
    function aplicarRegrasDaMesa() {
      if (!R.definirRegrasDaCampanha) return;
      var camp = campanhas.filter(function (c) { return c.id === d.campanhaId; })[0];
      R.definirRegrasDaCampanha(camp && camp.regrasOrdem ? camp.regrasOrdem : null, camp ? { id: camp.id, nome: camp.nome } : null);
    }
    var etapa = 0;
    /* O exercício volta de onde parou: só os campos deste rascunho. */
    if (EX && EX.rascunho && EX.rascunho.d && typeof EX.rascunho.d === "object") {
      Object.keys(d).concat("excecoes", "homebrewClasse").forEach(function (k) {
        var v = EX.rascunho.d[k];
        if (v === undefined || v === null || (d[k] !== undefined && (typeof v !== typeof d[k] || Array.isArray(v) !== Array.isArray(d[k])))) return;
        d[k] = JSON.parse(JSON.stringify(v));
      });
      etapa = Math.max(0, Math.min(5, parseInt(EX.rascunho.etapa, 10) || 0));
    }
    function avisarExercicio() {
      if (EX) EX.aoMudar({ d: JSON.parse(JSON.stringify(d)), etapa: etapa, fora: foraDasRegras().map(function (x) { return x.codigo; }) });
    }
    aplicarSuplementos();
    aplicarRegrasDaMesa();

    function liberada(x, atual) { return !C.fonteLiberada || C.fonteLiberada(x) || (atual && x.chave === atual); }

    var corpo = el("div.pilha", {});
    /* O que está sendo digitado no Conceito ainda não passou por "Continuar". */
    if (EX) corpo.addEventListener("input", function () { if (etapa === 0) { guardarCamposDoConceito(); guardarParametrosDoConceito(); } avisarExercicio(); });
    /* O que o Continuar tem a dizer (um impedimento, o aviso de fora das
       regras) mora no rodapé, ao lado dele: à vista mesmo com o corpo
       rolado. */
    var rodapeInfo = el("p.t-mini.criacao-rodape__info", { role: "status" });

    var voltar = el("button.r-botao", {
      type: "button", texto: "Voltar",
      onclick: function () { if (etapa > 0) { etapa--; pintar(); } },
    });

    var avancar = el("button.r-botao.r-botao--principal", {
      type: "button", texto: "Continuar",
      onclick: function () { seguir(); },
    });

    var criando = false;

    /* =================================================================
       ETAPAS
       ================================================================= */

    var ETAPAS = [
      { chave: "conceito", titulo: "Conceito", desenhar: etapaConceito, conferir: conferirConceito },
      { chave: "atributos", titulo: "Atributos", desenhar: etapaAtributos, conferir: semImpedimento },
      { chave: "origem", titulo: "Origem", desenhar: etapaOrigem, conferir: semImpedimento },
      { chave: "classe", titulo: "Classe", desenhar: etapaClasse, conferir: conferirClasse },
      { chave: "pericias", titulo: "Perícias", desenhar: etapaPericias, conferir: semImpedimento },
      { chave: "revisao", titulo: "Revisão", desenhar: etapaRevisao, conferir: semImpedimento },
    ];
    function semImpedimento() { return null; }

    /* v9.17: só a troca de etapa anima, e só o miolo dela (a trilha de
       passos fica parada); escolher uma opção redesenha sem movimento. */
    var etapaPintada = null;
    /* A etapa mais adiante já alcançada: até ela dá para ir pelo seletor
       (passando pelas mesmas conferências do Continuar). */
    var alcancada = etapa;
    function pintar() {
      var e = ETAPAS[etapa];
      alcancada = Math.max(alcancada, etapa);
      ajustarBases();
      var miolo = e.desenhar();
      if (etapa === ETAPAS.length - 1) veioDaRevisao = false;
      U.trocar(corpo, [
        trilhaDeEtapas(),
        veioDaRevisao ? faixaDeVolta() : null,
        navegacaoDeEtapas(),
        el("h3.t-secao.criacao-etapa__titulo", { id: "criacao-etapa-titulo", tabindex: "-1", texto: e.titulo }),
        miolo,
      ]);
      var Mv = global.RAMAMovimento;
      if (Mv && etapaPintada !== null && etapaPintada !== etapa) Mv.entrar(miolo, { de: etapa > etapaPintada ? "direita" : "esquerda" });
      if (etapaPintada !== null && etapaPintada !== etapa) U.aoTopo(corpo);
      etapaPintada = etapa;
      voltar.disabled = etapa === 0;
      pedido = "";
      atualizarRodape();
    }

    /* =================================================================
       O QUE ESTÁ FORA DAS REGRAS
       ================================================================= */

    var DA_ETAPA = {
      atributos: /^atributos?:/,
      origem: /^(pericias:origem|idade:beneficios)/,
      classe: /^pericias:classe/,
      pericias: /^pericias:livres/,
    };

    function foraDasRegras() {
      return RV.ativas(rascunhoParaRegras(), { inventario: { itens: [] }, rituais: d.rituais });
    }
    function foraDaEtapa(chave) {
      var er = DA_ETAPA[chave];
      return er ? foraDasRegras().filter(function (x) { return er.test(x.codigo); }) : [];
    }
    function assinatura(lista) { return lista.map(function (x) { return x.codigo + "=" + x.escolhido; }).join("|"); }

    /* A pessoa já viu o aviso desta etapa, com estes valores? Mudar a
       escolha pede de novo; voltar e avançar sem mudar nada, não. */
    var aceitas = {};
    var pedido = "";

    function atualizarRodape() {
      avisarExercicio();
      var ultima = etapa === ETAPAS.length - 1;
      if (ultima) {
        var n = foraDasRegras().length;
        avancar.textContent = n ? "Criar mesmo assim" : EX ? "Criar ficha de exercício" : "Criar personagem";
        rodapeInfo.textContent = n ? n + (n === 1 ? " exceção fica registrada" : " exceções ficam registradas") + " nas Anotações." : "";
        return;
      }
      if (pedido && pedido !== assinatura(foraDaEtapa(ETAPAS[etapa].chave))) pedido = "";
      if (!pedido) {
        avancar.textContent = "Continuar"; rodapeInfo.textContent = ""; rodapeInfo.classList.remove("t-aviso");
        var volta = corpo.querySelector(".criacao-volta button");
        if (volta) volta.textContent = "Voltar à revisão";
      }
    }

    /* Redesenha e devolve o foco a um controle que nasceu de novo com o
       mesmo id — sem isto, quem usa teclado volta ao topo da janela. */
    function pintarFocando(id) {
      pintar();
      var alvo = id && document.getElementById(id);
      if (alvo) alvo.focus();
    }

    /* Onde se está, por extenso ("Etapa 2 de 6"), e — no celular, no
       lugar da trilha — um seletor com o NOME de cada etapa: o destino se
       lê antes de ir. As etapas ainda não alcançadas aparecem, desligadas. */
    function navegacaoDeEtapas() {
      var seletor = el("select.r-selecao.criacao-nav__seletor", {
        id: "criacao-nav-etapa",
        onchange: function (ev) {
          var i = parseInt(ev.target.value, 10);
          if (!isNaN(i) && i !== etapa) irPara(i);
        },
      }, [el("option", { value: "", texto: "Ir para outra etapa…", selected: true })].concat(ETAPAS.map(function (x, i) {
        var atual = i === etapa;
        return el("option", {
          value: String(i), disabled: atual || i > alcancada,
          texto: (i + 1) + ". " + x.titulo + (atual ? " (atual)" : i > alcancada ? " (ainda não)" : ""),
        });
      })));
      return el("div.criacao-nav", {}, [
        el("p.criacao-nav__atual", { texto: "Etapa " + (etapa + 1) + " de " + ETAPAS.length }),
        el("label.criacao-nav__ir", {}, [el("span.so-leitor", { texto: "Ir para outra etapa" }), seletor]),
      ]);
    }

    /* Voltar a uma etapa já feita não confere nada (nada se perde); ir
       adiante confere cada etapa do caminho, como o Continuar. Depois de
       ver a Revisão, a etapa aberta oferece "Voltar à revisão". */
    function irPara(destino) {
      if (destino < etapa) {
        if (alcancada === ETAPAS.length - 1) veioDaRevisao = true;
        etapa = destino;
        pintar();
        var t = document.getElementById("criacao-etapa-titulo");
        if (t) t.focus();
        return;
      }
      irParaRevisao(destino);
    }

    function trilhaDeEtapas() {
      return el("ol.criacao-trilha", { "aria-label": "Etapas da criação" }, ETAPAS.map(function (e, i) {
        /* Etapa já alcançada (e não a atual) vira botão: o mesmo irPara do
           seletor do celular — voltar mantém o rascunho, avançar valida. */
        var atual = i === etapa, alcancavel = !atual && i <= alcancada;
        return el("li.criacao-trilha__passo", {
          class: atual ? "criacao-trilha__passo--atual" : (alcancavel ? "criacao-trilha__passo--feito criacao-trilha__passo--link" : ""),
          "aria-current": atual ? "step" : null,
        }, [alcancavel
          ? el("button.criacao-trilha__ir", { type: "button", onclick: function () { irPara(i); } }, [el("span.criacao-trilha__nome", { texto: e.titulo })])
          : el("span.criacao-trilha__nome", { texto: e.titulo })]);
      }));
    }

    /* =================================================================
       EDITAR A PARTIR DA REVISÃO
       -----------------------------------------------------------------
       "Editar" abre a etapa sem mexer nas outras escolhas; "Voltar à
       revisão" confere, da etapa aberta até a Revisão, o mesmo que o
       Continuar conferiria (impedimentos e o aviso de fora das regras de
       cada etapa, com a mesma aceitação). Parou numa etapa, o aviso
       aparece ali, como no caminho normal.
       ================================================================= */

    var veioDaRevisao = false;

    function etapaDaDivergencia(x) {
      var achada = null;
      Object.keys(DA_ETAPA).forEach(function (chave) { if (!achada && DA_ETAPA[chave].test(x.codigo)) achada = chave; });
      return achada;
    }

    function editarEtapa(chave, foco) {
      var i = ETAPAS.map(function (e) { return e.chave; }).indexOf(chave);
      if (i < 0) return;
      etapa = i;
      veioDaRevisao = true;
      pintar();
      var alvo = (foco && document.getElementById(foco)) || document.getElementById("criacao-etapa-titulo");
      if (alvo) alvo.focus();
    }

    function faixaDeVolta() {
      return el("div.criacao-volta", { role: "note" }, [
        el("span.t-mini", { texto: "Editando a partir da Revisão. As outras escolhas continuam como estavam." }),
        el("button.r-botao.r-botao--mini", {
          type: "button", texto: pedido ? "Voltar à revisão mesmo assim" : "Voltar à revisão",
          onclick: function () { irParaRevisao(); },
        }),
      ]);
    }

    function irParaRevisao(destino) {
      var ultima = typeof destino === "number" ? destino : ETAPAS.length - 1;
      for (var i = etapa; i < ultima; i++) {
        var e = ETAPAS[i];
        var problema = e.conferir();
        if (problema) {
          if (i !== etapa) { etapa = i; pintar(); }
          rodapeInfo.textContent = problema;
          return;
        }
        var fora = foraDaEtapa(e.chave);
        var sinal = assinatura(fora);
        var jaViu = i === etapa && pedido === sinal;
        if (fora.length && aceitas[e.chave] !== sinal && !jaViu) {
          if (i !== etapa) { etapa = i; pintar(); }
          pedido = sinal;
          rodapeInfo.textContent = "Fora das regras: " + fora.map(function (x) { return x.regra + " Escolhido: " + x.escolhido + "."; }).join(" ");
          rodapeInfo.classList.add("t-aviso");
          avancar.textContent = "Continuar mesmo assim";
          var volta = corpo.querySelector(".criacao-volta button");
          if (volta) volta.textContent = "Voltar à revisão mesmo assim";
          return;
        }
        aceitas[e.chave] = sinal;
      }
      etapa = ultima;
      pintar();
      var titulo = document.getElementById("criacao-etapa-titulo");
      if (titulo) titulo.focus();
    }

    async function seguir() {
      var e = ETAPAS[etapa];
      var problema = e.conferir();
      if (problema) { rodapeInfo.textContent = problema; return; }

      if (etapa < ETAPAS.length - 1) {
        var fora = foraDaEtapa(e.chave);
        var sinal = assinatura(fora);
        if (fora.length && aceitas[e.chave] !== sinal && pedido !== sinal) {
          pedido = sinal;
          rodapeInfo.textContent = "Fora das regras: " + fora.map(function (x) { return x.regra + " Escolhido: " + x.escolhido + "."; }).join(" ");
          rodapeInfo.classList.add("t-aviso");
          avancar.textContent = "Continuar mesmo assim";
          return;
        }
        aceitas[e.chave] = sinal;
        etapa++;
        pintar();
        return;
      }

      if (criando) return;
      criando = true;
      avancar.disabled = true;
      var rotulo = avancar.textContent;
      avancar.textContent = "Criando…";
      await gravar(rotulo);
      criando = false;
      avancar.disabled = false;
      atualizarRodape();
    }

    /* =================================================================
       1. CONCEITO — OPRPG p.14
       ================================================================= */

    var campoNome, campoConceito, campoCampanha, campoNex, campoExposicao, campoEstagio, campoIdade;

    function separaNivel() {
      return !!(OP && OP.ligada(d, "nexExperiencia"));
    }

    /* Evolução por Patentes (SAH p. 108-112): o agente começa como
       recruta; o NEX só mede exposição; as perícias de classe são as das
       tabelas 2.7 a 2.9 (o ocultista escolhe Ocultismo OU Vontade). */
    function porPatente() {
      return !!(OP && OP.ligada(d, "evolucaoPatentes")) && !comum();
    }
    function periciasDeClasse() {
      return C.periciasDaClasse(d.classe, porPatente());
    }

    function comum() { return d.perfil === "mundano" || d.perfil === "sobrevivente"; }

    function geracao() { return comum() ? C.GERACAO_ATRIBUTOS_COMUM : C.GERACAO_ATRIBUTOS; }

    /* ---- Personagens de Idade Variada ---- */
    function IDd() { return global.RAMAOrdemIdade || null; }
    function idadeLigada() { return !!(OP && OP.ligada(d, "idadeVariada")); }
    function faixaDoRascunho() { return IDd() ? IDd().faixaDe(d.idade.anos) : null; }
    /* A faixa que mexe na criação agora: regra ligada, idade válida e
       escopo mecânico (agente em Somente NEX ou Nível + NEX). */
    function faixaQueVale() {
      if (!IDd() || !idadeLigada() || comum() || porPatente()) return null;
      return faixaDoRascunho();
    }
    function limiteDeBeneficios() { var f = faixaQueVale(); return f ? (f.beneficiosOrigem || 0) : 0; }
    /* As perícias que a origem dá (fixas e escolhidas, sem repetição). */
    function periciasDaOrigemDoRascunho() {
      var org = C.origem(d.origem);
      if (!org) return [];
      return (org.pericias || []).concat(org.periciasAEscolher ? d.periciasDaOrigem : []).filter(function (k, i, l) { return !!k && l.indexOf(k) === i; });
    }
    /* As da origem que a escolha de benefícios deixou de fora. */
    function periciasDaOrigemForaDosBeneficios() {
      if (!limiteDeBeneficios()) return [];
      var b = d.idade.beneficiosOrigem || { pericias: [], poder: false };
      return periciasDaOrigemDoRascunho().filter(function (k) { return (b.pericias || []).indexOf(k) < 0; });
    }
    function geracaoPorAtributo() {
      var f = faixaQueVale();
      return IDd() ? IDd().geracaoDosAtributos(f ? f.chave : "", geracao()) : null;
    }
    function baseDe(chave) { var p = geracaoPorAtributo(); return p ? p[chave].base : geracao().inicial; }
    /* Idade, perfil ou regra mudou: o atributo em que ninguém mexeu vai
       para a base nova. O que foi distribuído fica como está. */
    function ajustarBases() {
      C.ATRIBUTOS.forEach(function (a) { if (!d.atributosMexidos[a.chave]) d.atributos[a.chave] = baseDe(a.chave); });
    }
    function fonteDosAtributos() { return comum() ? (d.perfil === "sobrevivente" ? "Sobrevivendo ao Horror, p. 30" : "Ordem Paranormal RPG, p. 171") : "Ordem Paranormal RPG, p. 14"; }
    /* A regra que valeu para os atributos, guardada na ficha: é por ela que
       a distribuição continua comparável depois. */
    function regraDosAtributos() {
      var g = geracao(), porA = geracaoPorAtributo(), por = {};
      C.ATRIBUTOS.forEach(function (a) {
        por[a.chave] = porA ? { base: porA[a.chave].base, maximo: porA[a.chave].maximo } : { base: g.inicial, maximo: g.maximoInicial };
      });
      return { pontos: g.pontos, reducoes: g.reducoesPermitidas, pontoPorReducao: g.pontoPorReducao, fonte: fonteDosAtributos(), porAtributo: por };
    }

    var PERFIS = [
      { chave: "agente", nome: "Agente da Ordem", texto: "Combatente, especialista ou ocultista, a partir de NEX 5%.", fonte: "Ordem Paranormal RPG, p. 22-35" },
      { chave: "mundano", nome: "Mundano", texto: "Uma pessoa comum, de NEX 0%, com Empenho. Vira agente ao treinar.", fonte: "Ordem Paranormal RPG, p. 171-172" },
      { chave: "sobrevivente", nome: "Sobrevivente", texto: "Uma pessoa comum que evolui em estágios de 1 a 5, sem ganhar NEX.", fonte: "Sobrevivendo ao Horror, p. 30-32" },
    ];

    /* Redesenhar a etapa recria os campos: o que já foi digitado vai
       para o rascunho antes, para trocar de perfil não apagar nada. */
    function guardarCamposDoConceito() {
      if (campoNome) d.nome = campoNome.entrada.value.trim();
      if (campoConceito) d.conceito = campoConceito.entrada.value.trim();
      if (campoCampanha) d.campanhaId = campoCampanha.entrada.value || "";
      if (campoEstagio) d.estagio = R.estagioValido(campoEstagio.entrada.value);
      if (campoIdade && IDd()) d.idade.anos = IDd().anosValidos(campoIdade.entrada.value);
      aplicarSuplementos();
      aplicarRegrasDaMesa();
    }

    function escolherPerfil(chave) {
      if (d.perfil === chave) return;
      guardarCamposDoConceito();
      var antes = d.perfil;
      d.perfil = chave;
      if (chave === "agente") {
        /* A classe de agente ainda não foi escolhida: a etapa Classe pede. */
        if (!C.ehAgente(d.classe)) d.classe = "";
      } else {
        d.classe = chave;
        d.escolhasDeClasse = [];
        d.trilha = "";
        if (!separaNivel()) d.nex = 0;
      }
      if (chave === "agente" && antes !== "agente" && !separaNivel() && !d.nex) d.nex = 5;
      /* Mundano e Sobrevivente não têm patente: a forma volta a Somente
         NEX, com aviso (as escolhas ficam guardadas). */
      var avisoForma = "";
      if (chave !== "agente" && OP && OP.ligada(d, "evolucaoPatentes")) {
        var r = aplicarRegra(OP.regra("evolucaoPatentes"), false);
        if (r.ok) { d.nex = separaNivel() ? d.nex : 0; avisoForma = "Forma de progressão: " + (chave === "mundano" ? "o Mundano" : "o Sobrevivente") + " não tem patente — voltou a Somente NEX."; }
      }
      pintarFocando("criacao-perfil-" + chave);
      if (avisoForma) UI.aviso(avisoForma);
    }

    /* O que ficou inválido — depois de trocar de perfil, por exemplo. A
       tela aponta; nada é apagado sozinho. */
    function ajustesPendentes() {
      var lista = [];
      var s = saldoDeAtributos();
      if (s.gastos !== s.disponivel || s.reducoesDemais) {
        lista.push("Atributos: " + (s.gastos > s.disponivel ? "há " + (s.gastos - s.disponivel) + " ponto(s) a mais" : "faltam " + (s.disponivel - s.gastos) + " ponto(s)") +
          " — " + (comum() ? "Mundano e Sobrevivente têm 3 pontos" : "agentes têm 4 pontos") + ".");
      }
      if (!d.classe) lista.push("Classe: escolha combatente, especialista ou ocultista.");
      if (d.classe && d.periciasEscolhidas.length && d.periciasEscolhidas.length !== quantasLivres()) {
        lista.push("Perícias: " + d.periciasEscolhidas.length + " escolhida(s), e a classe dá " + quantasLivres() + ".");
      }
      return lista.concat(ajustesDeIdade());
    }

    /* O que a idade (ou trocá-la) pede para revisar — nada é apagado. */
    function ajustesDeIdade() {
      var lista = [];
      var s = saldoDeAtributos();
      (s.acimaDoTeto || []).forEach(function (x) { lista.push("Atributos: " + x + "."); });
      var lim = limiteDeBeneficios();
      if (lim && d.origem) {
        var c = IDd().conferirBeneficios(lim, periciasDaOrigemDoRascunho(), d.idade.beneficiosOrigem);
        if (!d.idade.beneficiosOrigem || !c.ok) lista.push("Origem: " + (c.motivo || "escolha os benefícios da origem."));
      }
      return lista;
    }

    function seletorDePerfil() {
      var ajustes = ajustesPendentes().filter(function (x) { return !/^Classe:/.test(x) || d.perfil === "agente"; });
      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Perfil do personagem" }),
        el("div.criacao-lista.criacao-perfis", { role: "group", "aria-label": "Perfil do personagem" }, PERFIS.map(function (pf) {
          var marcado = d.perfil === pf.chave;
          var cl = C.classe(pf.chave);
          var fora = !!cl && !marcado && !liberada(cl);
          return el("button.criacao-opcao", {
            type: "button", id: "criacao-perfil-" + pf.chave,
            "aria-pressed": String(marcado), class: marcado ? "criacao-opcao--escolhida" : "",
            disabled: fora, title: fora ? C.motivoDaFonte(cl) : "",
            onclick: function () { escolherPerfil(pf.chave); },
          }, [
            el("span.criacao-opcao__nome", { texto: pf.nome }),
            el("span.criacao-opcao__texto", { texto: pf.texto }),
            el("span.criacao-opcao__fonte", { texto: pf.fonte + (fora ? " · suplemento desligado" : "") }),
          ]);
        })),
        ajustes.length && (d.origem || d.periciasEscolhidas.length || somaDeAtributosMexida() || ajustesDeIdade().length)
          ? el("div.pilha--curta", { class: "pilha", role: "status" }, [
              el("p.t-mini.t-aviso", { texto: "Com este perfil, revise:" }),
              el("ul.bib-lista-textos", {}, ajustes.map(function (a) { return el("li.t-mini", { texto: a }); })),
            ])
          : null,
      ]);
    }

    /* =================================================================
       FORMA DE PROGRESSÃO (na etapa Conceito)
       -----------------------------------------------------------------
       As duas regras opcionais que trocam o trilho de progressão (NEX &
       Experiência, SAH p. 98; Evolução por Patentes, SAH p. 108) são
       incompatíveis entre si: com o padrão do livro, viram uma escolha de
       três. A escolha liga e desliga as MESMAS chaves de `opcionais`, com
       as mesmas conversões da aba Regras (aplicarRegra). É outra coisa que
       o perfil Agente/Mundano/Sobrevivente, logo abaixo.
       ================================================================= */

    var FORMAS = [
      { chave: "nex", nome: "Somente NEX", regra: "", texto: "O padrão do livro: o NEX mede a exposição e manda na progressão.", fonte: "Ordem Paranormal RPG, p. 22" },
      { chave: "nivel", nome: "Nível + NEX", regra: "nexExperiencia", texto: "O nível de experiência manda na progressão; o NEX mede só a exposição ao paranormal.", fonte: "Sobrevivendo ao Horror, p. 98 (NEX & Experiência)" },
      { chave: "patentes", nome: "Evolução por Patentes", regra: "evolucaoPatentes", texto: "A patente é a progressão: o agente começa como recruta; o NEX mede só a exposição.", fonte: "Sobrevivendo ao Horror, p. 108" },
    ];

    function formaAtual() {
      if (OP && OP.ligada(d, "evolucaoPatentes")) return "patentes";
      if (separaNivel()) return "nivel";
      return "nex";
    }
    function nomeDaForma(chave) { return (FORMAS.filter(function (f) { return f.chave === chave; })[0] || FORMAS[0]).nome; }

    /* Por que a forma não está disponível agora (suplemento desligado,
       perfil sem patente) — ou "". A incompatibilidade entre as duas
       regras não conta: trocar desliga a outra. */
    function formaIndisponivel(f) {
      if (!f.regra || !OP) return "";
      if (f.regra === "evolucaoPatentes" && comum()) return "Mundano e Sobrevivente não têm patente (Ordem Paranormal RPG, p. 171): escolha o perfil Agente para usar esta forma.";
      var ordem = rascunhoParaRegras({ semBonusIdade: true });
      ordem.opcionais = {};
      var problemas = OP.conflitos(ordem, f.regra, true).filter(function (p) { return p.tipo !== "incompativel"; });
      return problemas.map(function (p) { return p.texto; }).join(" ");
    }

    /* O que está nos campos de NEX e nível vai para o rascunho antes de
       trocar a forma (a troca converte a partir deles). */
    function guardarParametrosDoConceito() {
      if (campoExposicao) d.nex = R.nexValido(campoExposicao.entrada.value);
      if (campoNex && campoExposicao) d.nivel = Math.max(1, Math.min(20, parseInt(campoNex.entrada.value, 10) || 1));
      else if (campoNex) {
        var lido = parseInt(campoNex.entrada.value, 10);
        if (Number.isFinite(lido) && lido >= C.REGRAS.nexMinimo) d.nex = lido;
      }
    }

    function escolherForma(chave) {
      var atual = formaAtual();
      if (atual === chave) return;
      var alvo = FORMAS.filter(function (f) { return f.chave === chave; })[0];
      if (!alvo || formaIndisponivel(alvo)) return;
      guardarCamposDoConceito();
      guardarParametrosDoConceito();
      var avisos = [];
      var regraAtual = FORMAS.filter(function (f) { return f.chave === atual; })[0].regra;
      if (regraAtual) {
        var r1 = aplicarRegra(OP.regra(regraAtual), false);
        if (!r1.ok) { UI.avisoErro(r1.erro); return; }
        if (!alvo.regra && r1.aviso) avisos.push(r1.aviso);
      }
      if (alvo.regra) {
        var r2 = aplicarRegra(OP.regra(alvo.regra), true);
        if (!r2.ok) { UI.avisoErro(r2.erro); pintarFocando("criacao-forma-" + chave); return; }
        if (r2.aviso) avisos.push(r2.aviso);
      }
      pintarFocando("criacao-forma-" + chave);
      if (avisos.length) UI.aviso(avisos.join(" "), { duracao: 9000 });
    }

    /* Só as formas que dá para escolher agora (e a que está marcada):
       a indisponível some em vez de aparecer bloqueada. */
    function formasVisiveis() {
      var atual = formaAtual();
      return FORMAS.filter(function (f) { return f.chave === atual || !formaIndisponivel(f); });
    }

    function seletorDeForma() {
      var atual = formaAtual();
      var visiveis = formasVisiveis();
      if (visiveis.length < 2) return null;
      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { id: "criacao-forma-titulo", texto: "Forma de progressão" }),
        el("p.t-mini", { texto: "Decida primeiro: define os campos de NEX e nível e as escolhas das próximas etapas. Combine com a mesa; dá para trocar depois na aba Regras da ficha." }),
        el("div.criacao-lista.criacao-perfis", { role: "group", "aria-labelledby": "criacao-forma-titulo" }, visiveis.map(function (f) {
          var marcado = atual === f.chave;
          return el("button.criacao-opcao", {
            type: "button", id: "criacao-forma-" + f.chave,
            "aria-pressed": String(marcado), class: marcado ? "criacao-opcao--escolhida" : "",
            onclick: function () { escolherForma(f.chave); },
          }, [
            el("span.criacao-opcao__nome", { texto: f.nome }),
            el("span.criacao-opcao__texto", { texto: f.texto }),
            el("span.criacao-opcao__fonte", { texto: f.fonte }),
          ]);
        })),
      ]);
    }

    /* =================================================================
       IDADE (na etapa Conceito) — Personagens de Idade Variada
       -----------------------------------------------------------------
       A idade em anos e o interruptor da regra opcional (a MESMA chave da
       aba Regras da ficha). Vem antes das decisões que dependem dela:
       atributos, benefícios da origem, Vivência, NEX/nível inicial.
       Trocar a idade ou desligar não apaga nada: o que ficou fora dos
       limites aparece para revisar.
       ================================================================= */

    function alternarIdade() {
      guardarCamposDoConceito();
      guardarParametrosDoConceito();
      var ligar = !idadeLigada();
      var ordem = rascunhoParaRegras({ semBonusIdade: true });
      var r = OP.definir(ordem, "idadeVariada", ligar);
      if (!r.ok) { UI.avisoErro((r.problemas || []).map(function (p) { return p.texto; }).join(" ") || "Não foi possível mudar a regra."); return; }
      d.opcionais = ordem.opcionais || {};
      pintarFocando("criacao-idade-regra");
    }

    function seletorDeIdade() {
      var X = IDd();
      if (!X) return null;
      var ligada = idadeLigada();
      campoIdade = UI.campo({
        rotulo: "Idade (anos)", tipo: "numero", limite: 3,
        valor: d.idade.anos === null || d.idade.anos === undefined ? "" : String(d.idade.anos),
        ajuda: ligada ? "Com as regras de idade, a faixa decide benefícios e restrições (9 anos ou mais)." : "Opcional: sem as regras de idade, é só informação.",
        aoMudar: function () { guardarCamposDoConceito(); guardarParametrosDoConceito(); pintarFocando(campoIdade.entrada.id); },
      });
      var interruptor = el("button.r-interruptor", {
        type: "button", role: "switch", id: "criacao-idade-regra",
        "aria-checked": String(ligada), class: ligada ? "r-interruptor--ligado" : "",
        "aria-label": (ligada ? "Desligar" : "Ligar") + " as regras de idade",
        onclick: alternarIdade,
      }, [el("span.r-interruptor__bola", { "aria-hidden": "true" })]);
      var f = faixaDoRascunho();
      var info = [];
      if (ligada) {
        var esc = comum()
          ? { mecanico: false, motivo: (d.perfil === "sobrevivente" ? "Sobrevivente" : "Mundano") + ": a idade é só informativa nesta implementação — nenhum modificador de idade é aplicado." }
          : (porPatente() ? { mecanico: false, motivo: "Evolução por Patentes: a idade é só informativa nesta implementação — nenhum modificador de idade é aplicado." } : { mecanico: true });
        if (!f) info.push(el("p.t-mini.t-aviso", { texto: d.idade.anos !== null && d.idade.anos !== undefined ? "Abaixo das faixas publicadas (9 anos): nenhum efeito de idade é inventado. Informe 9 anos ou mais, ou desligue as regras de idade." : "Informe a idade: com as regras ligadas, ela é obrigatória." }));
        else if (!esc.mecanico) info.push(el("p.t-mini", { texto: f.nome + ". " + esc.motivo }));
        else {
          info.push(el("p.t-mini", {}, [el("strong", { texto: f.nome + " (" + f.de + (f.ate < 150 ? "–" + f.ate : "+") + " anos): " }),
            el("span", { texto: f.tracos.map(function (t) { return t.nome + " — " + t.texto; }).join(" · ") })]));
        }
        var aj = ajustesDeIdade();
        if (aj.length) info.push(el("ul.bib-lista-textos", { role: "status" }, aj.map(function (a) { return el("li.t-mini.t-aviso", { texto: a }); })));
      } else if (f) {
        info.push(el("p.t-mini", { texto: f.nome + " — só informativa enquanto as regras de idade estiverem desligadas." }));
      }
      return el("div.pilha--curta.criacao-idade", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Idade" }),
        el("div.editar-grade", {}, [campoIdade,
          el("div.r-campo", {}, [el("span.r-rotulo", { texto: "Aplicar regras de idade" }), el("div.faixa", {}, [interruptor,
            el("span.t-mini", { texto: ligada ? "Ligadas" : "Desligadas" })])])]),
        el("p.criacao-fonte", { texto: "Personagens de Idade Variada — Ordem Paranormal RPG, p. 172-174 (regra opcional, também na aba Regras da ficha)." }),
      ].concat(info));
    }

    /* "NEX inicial 5% + 5% (Maduro) = 10%" quando há bônus inicial. */
    function textoDoBonusDeIdade() {
      var X = IDd();
      if (!X || !faixaQueVale()) return "";
      var b = X.resumoDoBonus(rascunhoParaRegras());
      return b ? b.texto : "";
    }

    function somaDeAtributosMexida() {
      return C.ATRIBUTOS.some(function (a) { return d.atributosMexidos[a.chave]; });
    }

    function etapaConceito() {
      campoNome = UI.campo({ rotulo: "Nome do personagem", valor: d.nome, limite: 80 });
      campoConceito = UI.campo({
        rotulo: "Conceito", valor: d.conceito, tipo: "area", linhas: 3, limite: 400,
        ajuda: "Uma frase. O que essa pessoa fazia antes do paranormal, e o que faz agora.",
      });

      campoCampanha = UI.campo({
        rotulo: "Campanha", tipo: "selecao", valor: d.campanhaId,
        opcoes: [{ valor: "", rotulo: "Sem campanha" }].concat(campanhas.map(function (c) {
          return { valor: c.id, rotulo: c.nome };
        })),
      });

      campoEstagio = null;
      if (comum()) {
        if (d.perfil === "sobrevivente") {
          campoEstagio = UI.campo({
            rotulo: "Estágio inicial", tipo: "selecao", valor: String(d.estagio),
            opcoes: [1, 2, 3, 4, 5].map(function (n) { return { valor: String(n), rotulo: n + "º estágio" }; }),
            ajuda: "Começar adiantado reúne na revisão o que os estágios anteriores pedem: trilha, aumento de atributo, Cicatrizado.",
          });
        }
        campoNex = null;
        campoExposicao = separaNivel() ? UI.campo({
          rotulo: "NEX por exposição", tipo: "selecao", valor: String(d.nex),
          opcoes: opcoesDeParametro({ chave: "nex", minimo: 0, maximo: C.REGRAS.nexMaximo }),
          ajuda: "Nível 0: com “Nível + NEX”, a exposição fica separada e pode crescer mesmo antes da Ordem.",
        }) : null;
      } else if (separaNivel()) {
        campoNex = UI.campo({
          rotulo: "Nível de experiência inicial", tipo: "selecao", valor: String(d.nivel),
          opcoes: opcoesDeParametro({ chave: "nivel", minimo: 1, maximo: 20 }),
          ajuda: "Forma de progressão “Nível + NEX”: o nível manda na progressão.",
        });
        campoExposicao = UI.campo({
          rotulo: "NEX por exposição", tipo: "selecao", valor: String(d.nex),
          opcoes: opcoesDeParametro({ chave: "nex", minimo: 0, maximo: C.REGRAS.nexMaximo }),
          ajuda: "Mede só o contato com o Outro Lado: afinidade elemental e poderes paranormais.",
        });
      } else if (porPatente()) {
        campoNex = null;
        campoExposicao = UI.campo({
          rotulo: "NEX por exposição", tipo: "selecao", valor: String(d.nex),
          opcoes: opcoesDeParametro({ chave: "nex", minimo: 0, maximo: C.REGRAS.nexMaximo }),
          ajuda: "Forma de progressão “Evolução por Patentes”: o agente começa como recruta, e o NEX mede só o contato com o Outro Lado.",
        });
      } else {
        campoNex = UI.campo({
          rotulo: "NEX inicial", tipo: "selecao", valor: String(d.nex),
          opcoes: nivelDeExposicaoOpcoes(),
          ajuda: "Um agente novato começa em NEX 5%. Se a sua mesa começa adiantada, escolha aqui — " +
                 "a revisão reúne tudo o que esse NEX acumula. Se a mesa separa nível e NEX, " +
                 "escolha “Nível + NEX” na forma de progressão, acima.",
        });
        campoExposicao = null;
      }

      return el("div.pilha", {}, [
        el("p", { texto: "Comece pelo que dá vontade de jogar. O resto se encaixa depois." }),
        campoNome,
        campoConceito,
        seletorDeIdade(),
        seletorDeForma(),
        seletorDePerfil(),
        comum() && !separaNivel() ? el("p.t-mini", { texto: (d.perfil === "mundano" ? "O Mundano" : "O Sobrevivente") + " começa em NEX 0% — e o NEX não sobe até o treinamento que o torna agente." }) : null,
        el("div.editar-grade", {}, [campoCampanha, campoEstagio, campoNex, campoExposicao]),
        textoDoBonusDeIdade() ? el("p.t-mini.criacao-idade-bonus", { role: "status", texto: textoDoBonusDeIdade() + " Os marcos e recursos do valor final entram na ficha." }) : null,
        SUP ? seletorDeSuplementos() : null,
      ]);
    }

    /* A seleção da escolha do tipo, ajustável aqui sem gravar nada. */
    function seletorDeSuplementos() {
      return SUP.linhaDeResumo("ordem", d.suplementos, function () {
        guardarCamposDoConceito();
        var camp = campanhas.filter(function (c) { return c.id === d.campanhaId; })[0];
        SUP.abrir({
          sistema: "ordem", selecao: d.suplementos, titulo: "Suplementos desta ficha",
          campanha: camp ? SUP.daCampanha(camp.suplementos, "ordem") : null,
          aoSalvar: function (sel) { d.suplementos = sel; aplicarSuplementos(); pintar(); },
        });
      });
    }

    function nivelDeExposicaoOpcoes() {
      var lista = [];
      for (var n = C.REGRAS.nexMinimo; n <= 95; n += C.REGRAS.passoNex) {
        lista.push({ valor: String(n), rotulo: "NEX " + n + "%" });
      }
      lista.push({ valor: "99", rotulo: "NEX 99%" });
      return lista;
    }

    function conferirConceito() {
      d.nome = campoNome.entrada.value.trim();
      d.conceito = campoConceito.entrada.value.trim();
      d.campanhaId = campoCampanha.entrada.value || "";
      aplicarSuplementos();
      aplicarRegrasDaMesa();
      if (campoEstagio) d.estagio = R.estagioValido(campoEstagio.entrada.value);
      if (comum()) {
        /* NEX 0%: sem campo. Com NEX & Experiência, a exposição continua
           editável. */
        d.nex = campoExposicao ? R.nexValido(campoExposicao.entrada.value) : 0;
      } else if (campoExposicao && !campoNex) {
        /* Evolução por Patentes: só a exposição. */
        d.nex = R.nexValido(campoExposicao.entrada.value);
      } else if (campoExposicao) {
        d.nivel = Math.max(1, Math.min(20, parseInt(campoNex.entrada.value, 10) || 1));
        d.nex = R.nexValido(campoExposicao.entrada.value);
      } else {
        /* Um agente sem a regra está entre NEX 5% e 99%: um valor que não
           dá número volta ao mínimo, nunca a 0. */
        var nexLido = parseInt(campoNex.entrada.value, 10);
        d.nex = Number.isFinite(nexLido) && nexLido >= C.REGRAS.nexMinimo ? nexLido : C.REGRAS.nexMinimo;
      }

      if (!d.nome) { campoNome.marcarErro("Informe um nome."); campoNome.entrada.focus(); return "O agente precisa de um nome."; }
      campoNome.marcarErro("");
      if (campoIdade && IDd()) {
        d.idade.anos = IDd().anosValidos(campoIdade.entrada.value);
        if (idadeLigada() && !IDd().faixaDe(d.idade.anos)) {
          campoIdade.marcarErro("Com as regras de idade, informe 9 anos ou mais.");
          campoIdade.entrada.focus();
          return "Informe a idade (9 anos ou mais) ou desligue as regras de idade.";
        }
        campoIdade.marcarErro("");
      }
      return null;
    }

    /* =================================================================
       2. ATRIBUTOS — OPRPG p.14
       -----------------------------------------------------------------
       "Você começa com cada atributo em 1 e tem 4 pontos para distribuir
       entre eles como quiser. Você pode reduzir um de seus atributos
       para 0 para receber 1 ponto adicional. Porém, o valor máximo
       inicial de cada atributo é 3."
       ================================================================= */

    /* Com as regras de idade, cada atributo tem a própria base e teto
       (Criança: Força e Vigor em 0, até 1; Adolescente: Força em 0, até
       2). O zero obrigatório É a base — não é redução e não rende ponto. */
    function saldoDeAtributos() {
      var g = geracao();
      var porA = geracaoPorAtributo();
      var f = faixaQueVale();
      var gastos = 0;
      var reducoes = 0;
      var acima = [];

      C.ATRIBUTOS.forEach(function (a) {
        var v = d.atributos[a.chave];
        var base = porA ? porA[a.chave].base : g.inicial;
        var teto = porA ? porA[a.chave].maximo : g.maximoInicial;
        if (v < base) reducoes += (base - v);
        else gastos += (v - base);
        if (v > teto) acima.push(a.nome + " " + v + " passa do máximo inicial " + (porA && porA[a.chave].daIdade && f ? "de " + f.nome + " (" + teto + ")" : "(" + teto + ")"));
      });

      return {
        disponivel: g.pontos + Math.min(reducoes, g.reducoesPermitidas) * g.pontoPorReducao,
        gastos: gastos,
        reducoes: reducoes,
        reducoesDemais: reducoes > g.reducoesPermitidas,
        acimaDoTeto: acima,
      };
    }

    function etapaAtributos() {
      var g = geracao();
      var resumo = el("p.t-secao", {});
      var aviso = el("p.t-mini", {});

      var linhas = el("div.criacao-atributos", {});

      function atualizar() {
        var s = saldoDeAtributos();
        var sobra = s.disponivel - s.gastos;

        resumo.textContent = sobra === 0
          ? "Pontos distribuídos."
          : (sobra > 0 ? "Faltam " + sobra + " ponto(s) para distribuir."
                       : "Você gastou " + (-sobra) + " ponto(s) a mais.");
        resumo.className = "t-secao " + (sobra === 0 ? "" : "t-aviso");

        aviso.textContent = s.reducoesDemais
          ? "Só um atributo pode ir a 0 para dar um ponto extra. Os outros que estiverem em 0 não rendem ponto."
          : (s.acimaDoTeto.length ? s.acimaDoTeto.join("; ") + "." : "");
        aviso.className = "t-mini " + (s.reducoesDemais || s.acimaDoTeto.length ? "t-aviso" : "");
        atualizarRodape();

        var porA = geracaoPorAtributo();
        U.trocar(linhas, C.ATRIBUTOS.map(function (a) {
          var valor = d.atributos[a.chave];
          var teto = porA ? porA[a.chave].maximo : g.maximoInicial;
          return el("div.criacao-atributo", {}, [
            el("span.criacao-atributo__sigla", { texto: a.sigla }),
            el("span.criacao-atributo__nome", { texto: a.nome }),
            UI.passo({
              /* Acima do teto é exceção: o aviso diz, e o valor fica. */
              valor: valor, minimo: 0, maximo: R.ATRIBUTO_MAXIMO,
              rotulo: a.nome,
              aoMudar: function (v) {
                /* Sair do campo sem mudar o valor não é uma escolha. */
                if (v !== d.atributos[a.chave]) d.atributosMexidos[a.chave] = v !== baseDe(a.chave);
                d.atributos[a.chave] = v;
                atualizar();
              },
            }),
            el("span.t-mini", { texto: (valor === 0 ? "rola 2d20 e pega o pior" : valor + "d20") + (valor > teto ? " · acima do máximo" : "") }),
          ]);
        }));
      }

      atualizar();

      var fA = faixaQueVale();
      var daIdade = fA && fA.atributos ? fA.tracos.filter(function (t) { return /^atributos/.test(t.chave); }).map(function (t) { return t.texto; }).join(" ") : "";
      return el("div.pilha", {}, [
        el("p", {
          texto: (daIdade ? "Os atributos começam em 1, menos os que a idade muda." : "Todo atributo começa em 1.") +
                 " Você tem " + g.pontos + " pontos para distribuir, e o " +
                 "máximo inicial é " + g.maximoInicial + ". Baixar um atributo de 1 para 0 devolve 1 ponto — " +
                 "mas só um deles." + (comum() ? " Sem o treinamento de agente, são 3 pontos, não 4." : ""),
        }),
        el("div.criacao-pontos", {}, [
          resumo,
          daIdade ? el("p.t-mini", { texto: fA.nome + ": " + daIdade + " Esse 0 não rende ponto extra." }) : null,
        ]),
        linhas,
        aviso,
        referencia(fonteDosAtributos()),
      ]);
    }

    /* =================================================================
       3. ORIGEM — OPRPG p.16-21
       ================================================================= */

    var buscaOrigem;
    /* O filtro de livro: "Todas" é o de partida e reúne as origens
       oficiais dos livros liberados, em ordem alfabética; as Homebrew
       ficam na opção própria. O filtro e a busca só mudam o que aparece:
       a origem escolhida (e as perícias dela) ficam. */
    var livroDaOrigem = "";

    function etapaOrigem() {
      var termoAntes = buscaOrigem ? buscaOrigem.entrada.value : "";
      buscaOrigem = UI.campo({ rotulo: "Buscar origem", valor: termoAntes, limite: 40, dica: "nome da origem ou do poder" });
      /* v9.9: as Origens Homebrew (suas e públicas) entram na opção Homebrew. */
      var Hb = global.RAMAOrdemHomebrew;
      if (Hb && !bibliotecaHb) Hb.carregarBiblioteca().then(function (b) { bibliotecaHb = b; if (b.origens && b.origens.length && ETAPAS[etapa] && ETAPAS[etapa].chave === "origem") pintar(); });
      var origens = (C.origensDisponiveis ? C.origensDisponiveis() : C.ORIGENS).filter(function (org) { return liberada(org, d.origem); });
      /* Um livro que saiu (suplemento desligado): volta para Todas. */
      livroDaOrigem = C.livroDoFiltro(origens, livroDaOrigem);
      var porNome = function (a, b) { return String(a.nome).localeCompare(String(b.nome), "pt-BR", { sensitivity: "base" }); };
      var filtro = el("div.faixa.biblioteca-filtros");
      var lista = el("div.criacao-lista", {});
      var dica = el("p.t-mini", { "aria-live": "polite" });

      function achadas() {
        var termo = U.chaveDeBusca(buscaOrigem.entrada.value);
        return origens.filter(function (org) {
          return !termo || U.chaveDeBusca(org.nome + " " + org.poder).indexOf(termo) >= 0;
        });
      }

      function pintarLista() {
        var todas = achadas();
        U.trocar(filtro, ES.seletorDeLivro({
          entradas: origens, valor: livroDaOrigem, todos: "Todas",
          contar: function (livro) { return todas.filter(function (org) { return C.noLivro(org, livro); }).length; },
          aoMudar: function (v) { livroDaOrigem = v; pintarLista(); ES.focarFiltroDeLivro(filtro); },
        }));
        var emTodas = !livroDaOrigem;
        var doLivro = todas.filter(function (org) { return C.noLivro(org, livroDaOrigem); });
        if (emTodas) doLivro.sort(porNome);
        var outras = C.livrosDoFiltro(todas).filter(function (l) { return l.sigla !== livroDaOrigem; });
        U.trocar(lista, doLivro.map(cartaoDeOrigem));
        var termo = U.aparar(buscaOrigem.entrada.value);
        var avisos = [];
        if (!doLivro.length) {
          if (emTodas) avisos.push(termo ? "Nenhuma origem corresponde a “" + termo + "” (nome da origem ou do poder)." : "Nenhuma origem disponível com os suplementos desta criação.");
          else avisos.push(outras.length ? "Nada neste livro" + (termo ? " para “" + termo + "”" : "") + ". Há resultados em: " + outras.map(function (l) { return l.curto; }).join(", ") + " — ou veja em Todas." : (termo ? "Nenhuma origem corresponde a “" + termo + "”." : "Nenhuma origem neste livro."));
        }
        /* A escolhida que o filtro ou a busca escondeu continua escolhida. */
        var esc = C.origem(d.origem);
        if (esc && !doLivro.some(function (org) { return org.chave === esc.chave; })) {
          avisos.push("Origem escolhida: " + esc.nome + " (" + (C.referencia(esc) || "Homebrew") + ") — fora da lista atual (filtro ou busca), continua escolhida.");
        }
        dica.textContent = avisos.join(" ");
      }

      buscaOrigem.entrada.addEventListener("input", pintarLista);
      pintarLista();

      return el("div.pilha", {}, [
        el("p", { texto: "A origem diz o que você fazia antes da Ordem. Ela dá duas perícias treinadas e um poder." }),
        buscaOrigem,
        filtro,
        dica,
        lista,
        periciasAEscolherDaOrigem(),
        beneficiosDaOrigemPorIdade(),
        referencia("Ordem Paranormal RPG, p. 16-21"),
      ]);
    }

    /* Página em Branco (Criança: um benefício) e Anos de Formação
       (Adolescente: dois) — a escolha controla perícias, poder e as
       decisões que dependem dele. */
    function beneficiosDaOrigemPorIdade() {
      var lim = limiteDeBeneficios();
      var org = C.origem(d.origem);
      if (!lim || !org || !global.RAMAFichaIdade) return null;
      if (!d.idade.beneficiosOrigem) d.idade.beneficiosOrigem = { pericias: [], poder: false };
      var f = faixaQueVale();
      var disp = periciasDaOrigemDoRascunho();
      var c = IDd().conferirBeneficios(lim, disp, d.idade.beneficiosOrigem);
      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: (f.chave === "crianca" ? "Página em Branco" : "Anos de Formação") + " — benefícios da origem" }),
        el("p.t-mini", { texto: f.chave === "crianca" ? "Criança recebe só um benefício da origem: uma das perícias ou o poder." : "Adolescente recebe só dois benefícios da origem: as duas perícias, ou uma perícia e o poder." }),
        global.RAMAFichaIdade.seletorDeBeneficios(org, disp, lim, d.idade.beneficiosOrigem, function () {
          /* A perícia que voltou a vir da origem sai das escolhas livres;
             a que deixou de vir pode ser escolhida na etapa Perícias. */
          var veio = d.idade.beneficiosOrigem.pericias;
          d.periciasEscolhidas = d.periciasEscolhidas.filter(function (x) { return veio.indexOf(x) < 0; });
          pintar();
        }),
        el("p.t-mini" + (c.ok ? "" : ".t-aviso"), { role: "status", texto: c.ok ? "Benefícios escolhidos." : c.motivo }),
        el("p.criacao-fonte", { texto: "Personagens de Idade Variada — Ordem Paranormal RPG, p. 172" }),
      ]);
    }

    /* Amnésico: "Duas à escolha do mestre" (OPRPG p.16). A tela precisa
       de um lugar para registrar a decisão da mesa. */
    /* Amnésico: as duas à escolha do mestre. Profetizado: Vontade E mais
       uma — a fixa e a escolhida somam, não são alternativas. */
    function periciasAEscolherDaOrigem() {
      var org = C.origem(d.origem);
      if (!org || !org.periciasAEscolher) return null;
      var alvo = org.periciasAEscolher;
      var fixas = org.pericias || [];

      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Perícias da origem (" + d.periciasDaOrigem.length + " de " + alvo + ")" }),
        el("p.t-mini", { texto: org.periciasObservacao || "Escolha as perícias." }),
        fixas.length ? el("p.t-mini", { texto: "Já vem da origem: " + fixas.map(function (k) { return C.nomeComEspecialidade(org, k); }).join(", ") + "." }) : null,
        el("div.criacao-pericias", {}, C.PERICIAS.filter(function (p) { return fixas.indexOf(p.chave) < 0; }).map(function (p) {
          var marcada = d.periciasDaOrigem.indexOf(p.chave) >= 0;
          var motivo = org.periciasOpcoes && org.periciasOpcoes.indexOf(p.chave) < 0 ? "fora da lista da origem"
            : (!marcada && d.periciasDaOrigem.length >= alvo ? "a mais" : "");
          return el("button.criacao-pericia", {
            type: "button",
            "aria-pressed": String(marcada),
            class: marcada ? "criacao-pericia--marcada" : (motivo ? "criacao-pericia--fora" : ""),
            title: motivo ? "Fora das regras: " + motivo + "." : "",
            onclick: function () {
              var i = d.periciasDaOrigem.indexOf(p.chave);
              if (i >= 0) d.periciasDaOrigem.splice(i, 1); else d.periciasDaOrigem.push(p.chave);
              d.periciasEscolhidas = d.periciasEscolhidas.filter(function (x) { return x !== p.chave; });
              pintar();
            },
          }, [
            el("span.criacao-pericia__nome", { texto: p.nome }),
            el("span.criacao-pericia__atrib", { texto: siglaDe(p.atributo) }),
          ]);
        })),
      ]);
    }

    function cartaoDeOrigem(org) {
      var escolhida = d.origem === org.chave;

      var pericias = org.pericias.length
        ? org.pericias.map(function (p) { return C.nomeComEspecialidade(org, p); }).join(" e ") +
          (org.periciasAEscolher ? " e mais " + org.periciasAEscolher + " à escolha" : "")
        : (org.periciasObservacao || "à escolha");

      return el("button.criacao-opcao", {
        type: "button",
        "aria-pressed": String(escolhida),
        class: escolhida ? "criacao-opcao--escolhida" : "",
        onclick: function () {
          d.origem = escolhida ? "" : org.chave;
          d.periciasDaOrigem = [];
          /* Os benefícios eram os da origem anterior. */
          d.idade.beneficiosOrigem = null;
          pintar();
        },
      }, [
        el("span.criacao-opcao__nome", { texto: org.nome }),
        el("span.criacao-opcao__meta", { texto: pericias }),
        org.descricao ? el("span.criacao-opcao__texto.criacao-opcao__descricao", { texto: org.descricao }) : null,
        el("span.criacao-opcao__texto", { texto: org.poder + ". " + org.resumo }),
        etiquetaDeAutomacao(org.automacao),
        el("span.criacao-opcao__fonte", { texto: C.referencia(org) }),
      ]);
    }

    /* =================================================================
       4. CLASSE — OPRPG p.24-35
       ================================================================= */

    function etapaClasse() {
      if (comum()) return etapaClasseComum();
      var lista = el("div.criacao-lista", {}, C.classesDeAgente().map(cartaoDeClasse));
      var homebrew = secaoClassesHomebrew();

      var extra = [];
      var classe = C.classe(d.classe) ? periciasDeClasse() : null;

      if (classe && classe.periciasEscolhaObrigatoria.length) {
        extra.push(el("h4.t-secao", { texto: "Perícias da classe" }));
        extra.push(el("p.t-mini", { texto: "Escolha uma de cada par" + (porPatente() ? " (Evolução por Patentes, Sobrevivendo ao Horror, p. 110-112)." : ".") }));

        classe.periciasEscolhaObrigatoria.forEach(function (par, i) {
          var atual = d.escolhasDeClasse[i] || "";
          extra.push(el("div.faixa", {}, par.entre.map(function (chave) {
            var p = C.pericia(chave);
            return el("button.r-botao.r-botao--mini", {
              type: "button",
              class: atual === chave ? "r-botao--principal" : "r-botao--fantasma",
              texto: p.nome,
              "aria-pressed": String(atual === chave),
              onclick: function () { d.escolhasDeClasse[i] = atual === chave ? "" : chave; pintar(); },
            });
          })));
        });
      }

      if (classe) {
        var previa = R.calcular(rascunhoParaRegras(), { itens: [] });
        extra.push(el("h4.t-secao", { texto: "Como a ficha fica" }));
        extra.push(el("dl.r-dados", {}, [
          el("dt", { texto: "Pontos de vida" }), el("dd", { texto: String(previa.pv.total) }),
          el("dt", { texto: "Pontos de esforço" }), el("dd", { texto: String(previa.pe.total) }),
          el("dt", { texto: "Sanidade" }), el("dd", { texto: String(previa.san.total) }),
          el("dt", { texto: "Defesa" }), el("dd", { texto: String(previa.defesa.total) }),
        ]));
      }

      return el("div.pilha", {}, [
        el("p", { texto: "A classe é o treinamento que você recebeu dentro da Ordem." }),
        lista,
        homebrew,
      ].concat(extra).concat([referencia("Ordem Paranormal RPG, p. 22-35")]));
    }

    /* Mundano e Sobrevivente: a classe É o perfil. A etapa mostra o que
       ela dá e como a ficha fica — sem outra escolha a fazer aqui. */
    function etapaClasseComum() {
      var cl = C.classe(d.perfil);
      var previa = R.calcular(rascunhoParaRegras(), { itens: [] });
      return el("div.pilha", {}, [
        el("p", { texto: cl.resumo }),
        el("div.criacao-opcao.criacao-opcao--escolhida", {}, [
          el("span.criacao-opcao__nome", { texto: cl.nome }),
          el("span.criacao-opcao__meta", {
            texto: "PV " + cl.pvInicial.base + "+Vig · PE " + cl.peInicial.base + "+Pre · SAN " + cl.sanInicial.base +
              (cl.pvPorEstagio ? " · por estágio: +" + cl.pvPorEstagio + " PV, +" + cl.pePorEstagio + " PE, +" + cl.sanPorEstagio + " SAN" : ""),
          }),
          el("span.criacao-opcao__texto", { texto: cl.periciasLivres.base + " + Intelecto perícias à escolha. Proficiências: " + cl.proficiencias.join(", ") + ". Habilidade: Empenho." }),
          el("span.criacao-opcao__texto", { texto: "Equipamento: sem patente — um item de categoria I e quantos itens de categoria 0 a origem permitir." }),
          el("span.criacao-opcao__fonte", { texto: C.referencia(cl) }),
        ]),
        el("h4.t-secao", { texto: "Como a ficha fica" }),
        el("dl.r-dados", {}, [
          el("dt", { texto: "Progressão" }), el("dd", { texto: previa.rotulo }),
          el("dt", { texto: "Pontos de vida" }), el("dd", { texto: String(previa.pv.total) }),
          el("dt", { texto: "Pontos de esforço" }), el("dd", { texto: String(previa.pe.total) }),
          el("dt", { texto: "Sanidade" }), el("dd", { texto: String(previa.san.total) }),
          el("dt", { texto: "Limite de PE" }), el("dd", { texto: String(previa.limitePe.total) }),
          el("dt", { texto: "Defesa" }), el("dd", { texto: String(previa.defesa.total) }),
        ]),
      ]);
    }

    /* v9.8: Classes Homebrew (as suas e as públicas). Cada uma só é
       oferecida no trilho cuja tabela a mesa definiu; a ficha guarda uma
       CÓPIA da versão escolhida (ordem.homebrew). */
    var bibliotecaHb = null;
    function secaoClassesHomebrew() {
      var H = global.RAMAOrdemHomebrew;
      if (!H) return null;
      if (!bibliotecaHb) {
        H.carregarBiblioteca().then(function (b) { bibliotecaHb = b; pintar(); });
        return UI.carregando("Consultando as Classes Homebrew", { forma: "cartoes", capa: false, tamanho: "curto", legado: function () { return el("p.t-mini", { texto: "Consultando as Classes Homebrew…" }); } });
      }
      if (!bibliotecaHb.classes.length) return el("p.t-mini", { texto: "Nenhuma Classe Homebrew na sua biblioteca nem nas públicas. Crie em Homebrew → + Criar → Ordem Paranormal → Classe." });
      var trilho = R.trilho(rascunhoParaRegras());
      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Classes Homebrew" }),
        el("div.criacao-lista", {}, bibliotecaHb.classes.map(function (def) {
          var disp = H.disponivelNoTrilho(def, trilho);
          var escolhida = d.classe === def.chave;
          return el("button.criacao-opcao", {
            type: "button", "aria-pressed": String(escolhida), disabled: !disp.ok || null,
            class: escolhida ? "criacao-opcao--escolhida" : "",
            onclick: function () {
              if (!disp.ok) return;
              C.registrarClasseHomebrew(def);
              d.classe = escolhida ? "" : def.chave;
              d.homebrewClasse = escolhida ? null : JSON.parse(JSON.stringify(def));
              d.escolhasDeClasse = []; d.periciasEscolhidas = []; d.trilha = "";
              pintar();
            },
          }, [
            el("span.criacao-opcao__nome", { texto: def.nome + " (Homebrew)" }),
            el("span.criacao-opcao__meta", { texto: H.previa(def, d.atributos)[0] }),
            def.resumo ? el("span.criacao-opcao__texto", { texto: def.resumo }) : null,
            el("span.criacao-opcao__texto", { texto: (def.poderesDe ? "Poderes do " + C.classe(def.poderesDe).nome : "Só poderes gerais") + " · " + (def.trilhasDe ? "trilhas do " + C.classe(def.trilhasDe).nome : "sem trilhas de classe") + "." }),
            def.habilidadesCaracteristicas && def.habilidadesCaracteristicas.length ? el("span.criacao-opcao__texto", { texto: "Habilidades características: " + def.habilidadesCaracteristicas.map(function (h) { return h.nome; }).join(", ") + "." }) : null,
            !disp.ok ? el("span.criacao-opcao__texto.t-aviso", { texto: disp.motivo }) : null,
          ]);
        })),
      ]);
    }

    function cartaoDeClasse(cl) {
      var escolhida = d.classe === cl.chave;
      var pericias = cl.periciasLivres.base + " + Intelecto perícias à escolha";

      return el("button.criacao-opcao", {
        type: "button",
        "aria-pressed": String(escolhida),
        class: escolhida ? "criacao-opcao--escolhida" : "",
        onclick: function () {
          d.classe = escolhida ? "" : cl.chave;
          d.homebrewClasse = null;
          d.escolhasDeClasse = [];
          d.periciasEscolhidas = [];
          d.trilha = "";
          pintar();
        },
      }, [
        el("span.criacao-opcao__nome", { texto: cl.nome }),
        el("span.criacao-opcao__meta", {
          texto: "PV " + cl.pvInicial.base + "+Vig · PE " + cl.peInicial.base + "+Pre · SAN " + cl.sanInicial.base,
        }),
        el("span.criacao-opcao__texto", { texto: cl.resumo }),
        el("span.criacao-opcao__texto", { texto: pericias + ". Proficiências: " + cl.proficiencias.join(", ") + "." }),
        el("span.criacao-opcao__fonte", { texto: C.referencia(cl) }),
      ]);
    }

    function conferirClasse() {
      return d.classe ? null : "Escolha uma classe.";
    }

    /* =================================================================
       5. PERÍCIAS — OPRPG p.22, p.39
       -----------------------------------------------------------------
       "Se receber uma perícia que já havia recebido pela origem, escolha
       outra." A conta de quantas faltam já desconta as repetidas.
       ================================================================= */

    function periciasJaTreinadas() {
      var org = C.origem(d.origem);
      var conjunto = {};

      /* As fixas e as escolhidas, juntas (Profetizado tem as duas). Com
         as regras de idade, só as que vieram como benefício da origem. */
      var fora = periciasDaOrigemForaDosBeneficios();
      ((org ? org.pericias : []).concat(org && org.periciasAEscolher ? d.periciasDaOrigem : [])).forEach(function (p) {
        if (p && fora.indexOf(p) < 0) conjunto[p] = "Origem";
      });

      (C.classe(d.classe) ? periciasDeClasse().periciasFixas : []).forEach(function (p) {
        if (!conjunto[p]) conjunto[p] = "Classe";
      });

      var obrig = C.classe(d.classe) ? periciasDeClasse().periciasEscolhaObrigatoria : [];
      d.escolhasDeClasse.forEach(function (p, i) {
        /* Só as escolhas que a classe pede agora (ligar a regra pode
           mudar os pares). */
        if (p && i < obrig.length && obrig[i].entre.indexOf(p) >= 0 && !conjunto[p]) conjunto[p] = "Classe";
      });

      return conjunto;
    }

    function quantasLivres() {
      if (!C.classe(d.classe)) return 0;
      var classe = periciasDeClasse();
      return classe.periciasLivres.base + (d.atributos[classe.periciasLivres.atributo] || 0);
    }

    function etapaPericias() {
      var jaTem = periciasJaTreinadas();
      /* Trocar a origem ou a classe pode ter trazido uma que estava entre as livres. */
      d.periciasEscolhidas = d.periciasEscolhidas.filter(function (k) { return !jaTem[k]; });
      var alvo = quantasLivres();
      var ordemAgora = rascunhoParaRegras();
      var repetidas = RV.livresPorRepeticao(ordemAgora, RV.procedencia(ordemAgora));
      var resumo = el("p.t-secao", {});
      var lista = el("div.criacao-pericias", {});

      function atualizar() {
        var faltam = alvo - d.periciasEscolhidas.length;
        var sobram = -faltam - repetidas;
        resumo.textContent = faltam > 0 ? "Escolha mais " + faltam + " perícia(s)."
          : (sobram > 0 ? "Você escolheu " + sobram + " a mais." : "Perícias escolhidas.");
        resumo.className = "t-secao " + (faltam > 0 || sobram > 0 ? "t-aviso" : "");
        atualizarRodape();

        U.trocar(lista, C.PERICIAS.map(function (p) {
          var origemDela = jaTem[p.chave];
          var escolhida = d.periciasEscolhidas.indexOf(p.chave) >= 0;
          var amais = !escolhida && !origemDela && d.periciasEscolhidas.length >= alvo + repetidas;

          /* A repetida não tem o que escolher, e a tela diz por quê. Passar
             da quantidade é exceção: a opção avisa e continua valendo. */
          var motivo = origemDela
            ? "já treinada pela " + origemDela.toLowerCase()
            : (amais ? "a mais" : "");

          return el("button.criacao-pericia", {
            type: "button",
            disabled: !!origemDela,
            "aria-pressed": String(escolhida || !!origemDela),
            class: (escolhida || origemDela) ? "criacao-pericia--marcada" : (amais ? "criacao-pericia--fora" : ""),
            title: motivo,
            onclick: function () {
              var i = d.periciasEscolhidas.indexOf(p.chave);
              if (i >= 0) d.periciasEscolhidas.splice(i, 1);
              else d.periciasEscolhidas.push(p.chave);
              atualizar();
            },
          }, [
            el("span.criacao-pericia__nome", { texto: p.nome }),
            el("span.criacao-pericia__atrib", { texto: siglaDe(p.atributo) }),
            motivo ? el("span.criacao-pericia__motivo", { texto: motivo }) : null,
          ]);
        }));
      }

      atualizar();

      return el("div.pilha", {}, [
        el("p", {
          texto: "A origem já treinou o que aparece marcado. Sua classe dá " + alvo +
                 " perícia(s) a mais — " + (C.classe(d.classe) ? periciasDeClasse().periciasLivres.base : 0) +
                 " da classe mais " + (d.atributos.int || 0) + " do Intelecto.",
        }),
        repetidas ? el("p.t-mini", { texto: "A origem já treinou " + repetidas + " do que a classe daria: você pode escolher mais " + repetidas + " no lugar (Ordem Paranormal RPG, p. 22)." }) : null,
        resumo,
        lista,
        referencia("Ordem Paranormal RPG, p. 39"),
      ]);
    }

    /* =================================================================
       6. REVISÃO
       -----------------------------------------------------------------
       O que ficou, e — o ponto desta etapa — o que AINDA FALTA decidir.
       ================================================================= */

    /* As pendências vêm do motor de progressão, calculadas sobre o
       rascunho — as mesmas que a ficha vai mostrar. */
    function pendencias() {
      return E.estado(rascunhoParaRegras(), null).pendencias;
    }

    /* Abre a escolha de uma pendência sobre o rascunho e traz o
       resultado de volta para ele. */
    function resolverNoRascunho(p) {
      var ordem = rascunhoParaRegras();
      ES.abrir({
        ordem: ordem,
        contexto: { inventario: { itens: [] }, rituais: d.rituais },
        rituais: d.rituais,
        /* A biblioteca de rituais escreve numa ficha; o rascunho ainda
           não é uma. Este objeto é a ficha que ele seria: a mesma
           janela, os mesmos botões, e nada gravado no servidor até
           alguém criar o personagem. */
        ctx: fichaDoRascunho(ordem),
        vagaId: p.id,
        aoRegistrar: function () { trazerDeVolta(ordem); pintar(); },
        aoConfirmar: function () { trazerDeVolta(ordem); pintar(); },
        aoMudarRituais: function () { trazerDeVolta(ordem); pintar(); },
        aoAdiar: function () { trazerDeVolta(ordem); pintar(); },
      });
    }

    function fichaDoRascunho(ordem) {
      var ficha = {
        tipoFicha: "ordem",
        ordem: ordem,
        inventario: { itens: [] },
        rituais: { rotuloSecao: "Rituais", rotulos: F.ROTULOS_RITUAL_PADRAO, itens: d.rituais },
      };
      return {
        ficha: ficha,
        emEdicao: function () { return true; },
        alterou: function () { trazerDeVolta(ordem); },
        redesenhar: function () { pintar(); },
      };
    }

    function trazerDeVolta(ordem) {
      d.escolhas = ordem.escolhas || [];
      d.afinidade = ordem.afinidade || d.afinidade;
      d.trilha = ordem.trilha || "";
      /* As decisões de idade feitas na revisão (O Peso da Idade, benefícios). */
      var id = ordem.idade || {};
      d.idade.desvantagens = (id.desvantagens || []).slice();
      d.idade.mesa = id.mesa || null;
      d.excecoes = ordem.excecoes || null;
      if (id.beneficiosOrigem) d.idade.beneficiosOrigem = JSON.parse(JSON.stringify(id.beneficiosOrigem));
    }

    /* Os rituais escolhidos aparecem na revisão como aparecerão na
       ficha: com a concessão que cada um ocupa. */
    function textosDosRituais() {
      if (!d.rituais.length) return [];
      var est = E.estado(rascunhoParaRegras(), { inventario: { itens: [] }, rituais: d.rituais });
      return d.rituais.map(function (r) {
        var v = est.rituais.porRitual[r.id];
        return { nome: r.nome, detalhe: v ? v.nomePoder + " · " + v.rotuloEtapa + (v.destino === "grimorio" ? " · grimório" : "") : "sem concessão" };
      });
    }

    /* A Revisão como um dossiê, em faixas lidas de cima para baixo:
       identidade, números, escolhas e a conferência final. Só LÊ o
       rascunho e os cálculos do fluxo — nada aqui escolhe, confirma ou
       preenche. Toda ação de edição fica no canto direito do cabeçalho do
       seu bloco e leva à etapa, com as outras escolhas intactas; "Voltar à
       revisão" passa pelas mesmas conferências do Continuar
       (irParaRevisao). */
    function etapaRevisao() {
      var rascunho = rascunhoParaRegras();
      var previa = R.calcular(rascunho, { itens: [] });
      var trilho = R.trilho(rascunho);
      var org = C.origem(d.origem);
      var cl = C.classe(d.classe);
      var jaTem = periciasJaTreinadas();

      /* As perícias com o grau que a ficha vai ter (o aumento de grau
         decidido aqui já conta) e de onde veio o treino. */
      var chavesPericias = Object.keys(jaTem).concat(d.periciasEscolhidas)
        .filter(function (k, i, l) { return l.indexOf(k) === i; });
      var pericias = chavesPericias.map(function (k) {
        var g = C.grau(R.grauDaPericia ? R.grauDaPericia(rascunho, k) : "treinado");
        if (!g.bonus) g = C.grau("treinado");
        return { nome: C.pericia(k).nome, grau: g, origem: jaTem[k] || "" };
      }).sort(function (a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); });
      var proficiencias = cl ? cl.proficiencias : [];
      var trilha = C.trilha(d.trilha);
      /* A trilha abre no segundo degrau: NEX 10%, ou nível 2. */
      var semTrilha = trilho.passos >= 2 ? "a escolher" : (trilho.separado ? "a partir do nível 2" : "a partir de NEX 10%");
      var feitas = (d.escolhas || []).map(function (r) {
        var tipo = E.TIPOS[r.tipo];
        return { tipo: tipo ? tipo.rotulo : "", nome: r.nome || "" };
      });
      var rituais = textosDosRituais();

      var pend = pendencias();
      var fora = foraDasRegras();
      var temIdade = d.idade.anos !== null && d.idade.anos !== undefined;
      var f = formaAtual();

      function botao(texto, rotulo, chave, foco, fantasma, descrito) {
        return el("button.r-botao.r-botao--mini", {
          type: "button", texto: texto, class: fantasma ? "r-botao--fantasma criacao-revisao__alterar" : "criacao-revisao__acao",
          "aria-label": texto + " " + rotulo, "aria-describedby": descrito || null,
          onclick: function () { editarEtapa(chave, foco); },
        });
      }
      /* O cabeçalho de toda seção: título (e uma linha sobre como mudar)
         à esquerda, a ação à direita. */
      function secao(id, titulo, o, conteudo) {
        o = o || {};
        var dica = o.dica ? el("p.t-mini.criacao-revisao__dica", { id: id + "-dica", texto: o.dica }) : null;
        return el("section.criacao-revisao__secao", { class: o.classe || "", "aria-labelledby": id }, [
          el("div.criacao-revisao__cabeca", {}, [
            el("div.criacao-revisao__titulos", {}, [el("h4.t-secao", { id: id, texto: titulo }), dica]),
            o.edicao ? botao(o.edicao.texto || "Editar", o.edicao.rotulo || titulo.toLowerCase(), o.edicao.chave, o.edicao.foco, false, dica ? id + "-dica" : null) : null,
          ]),
        ].concat(conteudo));
      }
      /* Um dado da ficha: rótulo em cima, valor embaixo e, quando dá para
         mudar só ele, "Alterar" à direita. */
      function item(rotulo, valor, o) {
        o = o || {};
        return el("div.criacao-revisao__item", { class: o.largo ? "criacao-revisao__item--largo" : "" }, [
          el("dt", { texto: rotulo }),
          el("dd", { texto: valor }),
          o.alterar ? el("dd.criacao-revisao__item-acao", {}, [botao("Alterar", o.alterar.rotulo, o.alterar.chave, o.alterar.foco, true)]) : null,
        ]);
      }
      function lista(textos, classe) {
        return el("ul.criacao-revisao__lista", { class: classe || "" }, textos.map(function (t) {
          return el("li", {}, [el("span", { texto: t.nome }), t.detalhe ? el("span.criacao-revisao__origem", { texto: t.detalhe }) : null]);
        }));
      }

      /* ---- 1. Identidade: o nome em destaque, depois quem é e como
         progride. Nível, NEX de exposição, estágio e patente nunca viram
         um só. */
      var quem = [
        item("Origem", org ? org.nome : "—", { alterar: { chave: "origem", rotulo: "origem" } }),
        item(trilho.comum ? "Perfil" : "Classe", cl ? cl.nome : "—", {
          alterar: { chave: trilho.comum ? "conceito" : "classe", rotulo: trilho.comum ? "perfil" : "classe", foco: trilho.comum ? "criacao-perfil-" + d.perfil : "" },
        }),
        trilho.comum
          ? item("Equipamento", "Sem patente: um item de categoria I e itens de categoria 0 que a origem permita (decisão da mesa).", { largo: true })
          : item("Trilha", trilha ? trilha.nome : semTrilha),
      ];
      var progressao = [item("Forma de progressão", nomeDaForma(f))];
      if (trilho.comum && d.perfil === "sobrevivente") progressao.push(item("Estágio", (trilho.estagio || rascunho.estagio) + "º"));
      if (trilho.porPatente) progressao.push(item("Patente", trilho.rotulo));
      else if (trilho.separado) progressao.push(item("Nível de experiência", String(trilho.comum ? 0 : rascunho.nivel)));
      else progressao.push(item("NEX", (trilho.comum ? 0 : rascunho.nex) + "%"));
      if (trilho.separado || trilho.porPatente) progressao.push(item("NEX de exposição", rascunho.nex + "%"));
      if (temIdade) progressao.push(item("Idade", IDd() ? IDd().resumo(rascunho) : d.idade.anos + " anos"));
      var bonus = IDd() ? IDd().resumoDoBonus(rascunho) : null;
      if (bonus) progressao.push(item("Bônus de idade", bonus.texto, { largo: true }));

      var identidade = secao("criacao-revisao-identidade", "Identidade e progressão", {
        classe: "criacao-revisao__identidade",
        dica: "Trocar a forma de progressão muda as pendências.",
        edicao: { chave: "conceito", rotulo: "identidade e progressão", foco: formasVisiveis().length > 1 ? "criacao-forma-" + f : "" },
      }, [
        el("p.criacao-revisao__nome", { texto: d.nome || "Sem nome" }),
        d.conceito ? el("p.criacao-revisao__conceito", { texto: d.conceito }) : null,
        el("dl.criacao-revisao__ficha", {}, quem),
        el("dl.criacao-revisao__ficha.criacao-revisao__ficha--progressao", { "aria-label": "Progressão" }, progressao),
      ]);

      /* ---- 2. Números: recursos e Defesa em destaque; atributos numa
         linha mais enxuta, ao lado quando cabe. */
      var recursos = [{ sigla: "PV", nome: "Pontos de vida", valor: previa.pv.total }];
      if (previa.determinacao && previa.pd) recursos.push({ sigla: "PD", nome: "Pontos de determinação", valor: previa.pd.total });
      else recursos.push({ sigla: "PE", nome: "Pontos de esforço", valor: previa.pe.total }, { sigla: "SAN", nome: "Sanidade", valor: previa.san.total });
      recursos.push({ sigla: "DEF", nome: "Defesa", valor: previa.defesa.total });
      function indicador(x) {
        return el("li.criacao-revisao__indicador", {}, [
          el("span.criacao-revisao__numero", { texto: String(x.valor) }),
          el("span.criacao-revisao__rotulo", {}, [el("abbr", { title: x.nome, "aria-hidden": "true", texto: x.sigla }), el("span.so-leitor", { texto: x.nome })]),
        ]);
      }
      /* As siglas ficam compactas; o nome de cada uma se consulta numa
         ajuda recolhida (toque, clique ou teclado), sem botão por sigla e
         sem mudar nada. Só os recursos que este personagem usa. */
      var siglas = recursos.concat(C.ATRIBUTOS.map(function (a) { return { sigla: a.sigla, nome: a.nome }; }));
      var legenda = el("details.r-ajuda-recolhida.criacao-revisao__legenda", {}, [
        el("summary.t-mini", { texto: "O que significam as siglas" }),
        el("dl.criacao-revisao__siglas", {}, siglas.map(function (x) {
          return el("div", {}, [el("dt", { texto: x.sigla }), el("dd", { texto: x.nome })]);
        })),
      ]);
      var numeros = el("div.criacao-revisao__faixa.criacao-revisao__numeros", {}, [
        secao("criacao-revisao-valores", "Recursos e Defesa", {
          dica: previa.determinacao
            ? (trilho.porPatente ? "Com Evolução por Patentes, PD substitui PE e Sanidade." : "Jogando sem Sanidade: PD substitui PE e Sanidade.")
            : null,
        }, [el("ul.criacao-revisao__indicadores", {}, recursos.map(indicador))]),
        secao("criacao-revisao-atributos", "Atributos", { edicao: { chave: "atributos" } }, [
          el("ul.criacao-revisao__indicadores.criacao-revisao__indicadores--atributos", {}, C.ATRIBUTOS.map(function (a) {
            return indicador({ sigla: a.sigla, nome: a.nome, valor: d.atributos[a.chave] });
          })),
        ]),
        legenda,
      ]);

      /* ---- 3. Escolhas: perícias por grau, com nome completo; as
         proficiências; e, quando houver, os rituais e as decisões de
         progressão já tomadas. */
      var porGrau = [];
      pericias.forEach(function (p) {
        var g = porGrau.filter(function (x) { return x.grau.chave === p.grau.chave; })[0];
        if (!g) { g = { grau: p.grau, itens: [] }; porGrau.push(g); }
        g.itens.push({ nome: p.nome, detalhe: p.origem ? p.origem.toLowerCase() : "" });
      });
      porGrau.sort(function (a, b) { return b.grau.bonus - a.grau.bonus; });
      var blocoPericias = secao("criacao-revisao-pericias", "Perícias e proficiências", {
        edicao: { chave: "pericias", rotulo: "perícias" },
      }, [].concat(
        pericias.length ? porGrau.map(function (g) {
          return el("div.criacao-revisao__grupo", {}, [
            el("h5.criacao-revisao__subtitulo", { texto: g.grau.nome + " (" + g.itens.length + ")" }),
            lista(g.itens),
          ]);
        }) : [el("p.t-mini", { texto: "Nenhuma perícia treinada." })],
        [el("div.criacao-revisao__grupo", {}, [
          el("h5.criacao-revisao__subtitulo", { texto: "Proficiências (" + proficiencias.length + ")" }),
          proficiencias.length ? lista(proficiencias.map(function (n) { return { nome: n }; })) : el("p.t-mini", { texto: "—" }),
        ])]
      ));
      var extras = [];
      if (rituais.length) extras.push(secao("criacao-revisao-rituais", "Rituais escolhidos (" + rituais.length + ")", {
        dica: "Com a concessão que cada um ocupa, como na ficha.",
      }, [lista(rituais, "criacao-revisao__lista--uma")]));
      if (feitas.length) extras.push(secao("criacao-revisao-feitas", "Já decidido (" + feitas.length + ")", {
        dica: "Decisões de progressão tomadas nesta revisão.",
      }, [lista(feitas.map(function (x) { return { nome: x.nome, detalhe: x.tipo }; }), "criacao-revisao__lista--uma")]));
      var escolhas = el("div.criacao-revisao__faixa.criacao-revisao__escolhas", {}, [
        blocoPericias,
        extras.length ? el("div.criacao-revisao__extras", {}, extras) : null,
      ]);

      /* ---- 4. Conferência final: a situação para criar, perto do botão
         de criar; cada pendência e cada exceção com o caminho da correção. */
      var unidade = trilho.comum && d.perfil === "sobrevivente" ? "estágio" : (trilho.separado ? "nível" : "NEX");
      /* Uma linha diz a situação; os grupos abaixo dizem o que fazer com
         cada coisa. Exceção aceita não é erro: a ficha pode ser criada. */
      var situacao;
      if (!pend.length && !fora.length) {
        situacao = el("p.criacao-revisao__estado.criacao-revisao__estado--pronta", { texto: "Pronta para criar: nada pendente, tudo dentro das regras. A ficha nasce completa para este " + unidade + "." });
      } else {
        situacao = el("p.criacao-revisao__estado", {
          class: pend.length ? "criacao-revisao__estado--pendente" : "criacao-revisao__estado--excecao",
          texto: "Dá para criar agora. " + (pend.length
            ? pend.length + (pend.length === 1 ? " decisão pendente fica" : " decisões pendentes ficam") + " na aba Progressão"
            : "Nada pendente: a ficha nasce completa para este " + unidade) +
            (fora.length ? (pend.length ? "; " : ". ") + fora.length + (fora.length === 1 ? " exceção aceita fica registrada" : " exceções aceitas ficam registradas") + " nas Anotações." : "."),
        });
      }

      var conferencia = secao("criacao-revisao-situacao", "Conferência final", { classe: "criacao-revisao__conferencia" }, [
        el("div.criacao-revisao__estados", { role: "status" }, [situacao]),
        fora.length ? secaoForaDasRegras(fora) : null,
        pend.length
          ? el("div.criacao-revisao__grupo.criacao-revisao__falta", {}, [
              el("h5.criacao-revisao__subtitulo.t-aviso", { texto: "Falta decidir (" + pend.length + ")" }),
              el("p.t-mini.criacao-revisao__nota", { texto: "Resolva aqui ou depois, na aba Progressão, com o mesmo botão. O R.A.M.A. não escolhe por você." }),
              el("div.criacao-revisao__pendencias", {}, pend.map(function (p) {
                return ES.cartaoDePendencia(p, resolverNoRascunho);
              })),
            ])
          : null,
      ]);

      return el("div.criacao-revisao", {}, [identidade, numeros, escolhas, conferencia]);
    }

    /* Tudo o que a criação deixou fora das regras, num lugar só: criar
       confirma. Cada item leva à etapa onde se corrige. */
    function secaoForaDasRegras(fora) {
      var motivo = UI.campo({ rotulo: "Motivo (opcional)", valor: d.motivo, limite: 300, dica: "O que a mesa combinou" });
      motivo.entrada.addEventListener("input", function () { d.motivo = motivo.entrada.value.trim(); });
      return el("div.revisao-fora.criacao-revisao__fora", {}, [
        el("h5.criacao-revisao__subtitulo.t-aviso", { texto: "Fora das regras (" + fora.length + ")" }),
        el("ul.revisao-lista", {}, fora.map(function (x) {
          var chave = etapaDaDivergencia(x);
          var alvo = chave ? ETAPAS.filter(function (e) { return e.chave === chave; })[0] : null;
          return el("li.revisao-divergencia.criacao-revisao__divergencia", {}, [
            el("div.criacao-revisao__divergencia-texto", {}, [
              el("span", { texto: x.regra }),
              el("span.t-mini", { texto: "Pelas regras: " + x.esperado + " · Escolhido: " + x.escolhido + (x.fonte ? " · " + x.fonte : "") }),
            ]),
            alvo ? el("button.r-botao.r-botao--mini.r-botao--fantasma.criacao-revisao__alterar", {
              type: "button", texto: "Rever em " + alvo.titulo, onclick: function () { editarEtapa(chave); },
            }) : null,
          ]);
        })),
        motivo,
      ]);
    }

    function textoDoBonusNaRevisao(rascunho) {
      var b = IDd() ? IDd().resumoDoBonus(rascunho) : null;
      return b ? " (" + b.texto.replace(/\.$/, "") + ")" : "";
    }

    /* O que muda NO RASCUNHO. Não é o texto da aba Regras da ficha:
       aqui o nível e o NEX são convertidos um no outro, para o
       personagem ficar no mesmo degrau. */
    function textoDaMudanca(r, ligar) {
      if (r.chave === "nexExperiencia") {
        var nivel = Math.max(1, Math.round((Number(d.nex) || C.REGRAS.nexMinimo) / C.REGRAS.passoNex));
        var nex = d.nivel >= 20 ? C.REGRAS.nexMaximo : Math.max(C.REGRAS.nexMinimo, d.nivel * C.REGRAS.passoNex);
        return ligar
          ? { texto: "O nível de experiência passa a mandar na progressão, começando no equivalente ao NEX escolhido (NEX " +
                     d.nex + "% → nível " + nivel + "). O NEX passa a medir só exposição e continua em " + d.nex + "%.",
              detalhe: "Podem surgir pendências por exposição, como alterações e transcender." }
          : { texto: "O NEX volta a mandar na progressão, valendo o que o nível valia (nível " + d.nivel +
                     " → NEX " + nex + "%).",
              detalhe: "O NEX por exposição definido na regra deixa de valer, e as pendências por exposição somem." };
      }
      if (r.chave === "evolucaoPatentes") {
        var ocult = d.classe === "ocultista";
        return ligar
          ? { texto: "A patente passa a ser a progressão: o agente começa como recruta, com PV e PD da tabela da classe (Sobrevivendo ao Horror, p. 110-112). " +
                     "O NEX " + d.nex + "% passa a medir só a exposição.",
              detalhe: (ocult ? "O ocultista escolhe Ocultismo ou Vontade — confira a etapa Classe. " : "") + "As escolhas de NEX ficam guardadas, sem efeito." }
          : { texto: "O NEX volta a mandar na progressão, em " + Math.max(C.REGRAS.nexMinimo, d.nex) + "%.",
              detalhe: "As escolhas das patentes ficam guardadas, sem efeito." };
      }
      return {
        texto: ligar ? r.efeito : "A regra deixa de ser registrada na ficha.",
        detalhe: r.automacao !== "calculo" ? "O R.A.M.A. ainda não recalcula a progressão com esta regra." : "",
      };
    }

    function opcoesDeParametro(par) {
      var lista = [];
      for (var n = par.minimo; n <= par.maximo; n++) {
        lista.push({ valor: String(n), rotulo: par.chave === "nex" ? n + "%" : String(n) });
      }
      return lista;
    }

    /* Liga ou desliga uma regra de progressão NO RASCUNHO, com as mesmas
       conversões da aba Regras (OP.definir) e o personagem no mesmo degrau.
       Não desenha: devolve { ok, aviso } ou { ok: false, erro }. Nada do
       que já foi decidido é apagado. */
    function aplicarRegra(r, ligar) {
      var decidiu = (d.escolhas || []).length > 0 || !!d.trilha ||
                    !!(d.afinidade && (d.afinidade.elemento || d.afinidade.adiada));
      var mudancaDecidida = decidiu ? textoDaMudanca(r, ligar) : null;

      /* Os valores INFORMADOS: o bônus de idade nunca volta para o rascunho. */
      var ordem = rascunhoParaRegras({ semBonusIdade: true });
      /* No rascunho, o nível parte sempre do NEX escolhido agora — não de
         uma vez anterior em que a regra foi ligada e desligada. */
      if (ligar && r.chave === "nexExperiencia") ordem.nivelDefinido = false;
      /* Mundano e Sobrevivente ficam em nível 0 e NEX 0%: não há o que
         converter, só a exposição passa a ser um campo próprio. */
      if (comum() && r.chave === "nexExperiencia") {
        var res = OP.definir(ordem, r.chave, ligar);
        if (!res.ok) return { ok: false, erro: (res.problemas || []).map(function (p) { return p.texto; }).join(" ") };
        d.opcionais = ordem.opcionais || {};
        d.nex = 0;
        return { ok: true, aviso: ligar ? "Nível 0, NEX de exposição 0%: a exposição fica editável aqui." : "NEX 0%, como o livro manda sem a regra." };
      }

      var resultado = OP.definir(ordem, r.chave, ligar);
      if (!resultado.ok) return { ok: false, erro: (resultado.problemas || []).map(function (p) { return p.texto; }).join(" ") || "Não foi possível mudar a forma de progressão." };

      var aviso = null;
      if (r.chave === "evolucaoPatentes" && !comum()) {
        if (!ligar && ordem.nex < C.REGRAS.nexMinimo) ordem.nex = C.REGRAS.nexMinimo;
        aviso = ligar
          ? "Evolução por Patentes: o agente começa como recruta. O NEX " + ordem.nex + "% fica como exposição." + (d.classe === "ocultista" ? " Na etapa Classe, escolha Ocultismo ou Vontade." : "")
          : "O NEX voltou a mandar na progressão: NEX " + ordem.nex + "%.";
      }
      if (ligar && r.chave === "nexExperiencia") {
        aviso = "O nível começou em " + ordem.nivel + ", o equivalente ao NEX " + ordem.nex +
                "%. O NEX por exposição continua " + ordem.nex + "% — ajuste os dois se a mesa combinou outros valores.";
      }
      if (!ligar && r.chave === "nexExperiencia") {
        /* O personagem continua no mesmo degrau: o NEX volta a mandar,
           valendo o que o nível valia. */
        ordem.nex = ordem.nivel >= 20 ? C.REGRAS.nexMaximo : Math.max(C.REGRAS.nexMinimo, ordem.nivel * C.REGRAS.passoNex);
        aviso = "O NEX voltou a mandar na progressão: NEX " + ordem.nex + "%, o equivalente ao nível " + ordem.nivel + ".";
      }

      d.opcionais = ordem.opcionais || {};
      d.nivel = ordem.nivel;
      d.nivelDefinido = !!ordem.nivelDefinido;
      d.nex = ordem.nex;
      if (mudancaDecidida) aviso = (aviso ? aviso + " " : "") + "Revise as escolhas já feitas na etapa Revisão: nada foi apagado, e as que não valem mais ficam guardadas.";
      return { ok: true, aviso: aviso };
    }

    /* =================================================================
       GRAVAR
       ================================================================= */

    function rascunhoParaRegras(opcoesR) {
      var semBonusIdade = !!(opcoesR && opcoesR.semBonusIdade);
      var ordem = R.fichaVazia();
      ordem.nex = d.nex;
      ordem.estagio = d.estagio;
      ordem.nivel = d.nivel;
      ordem.nivelDefinido = d.nivelDefinido;
      ordem.opcionais = Object.assign({}, d.opcionais);
      ordem.classe = d.classe;
      ordem.origem = d.origem;
      ordem.trilha = d.trilha;
      ordem.atributos = Object.assign({}, d.atributos);
      ordem.escolhas = JSON.parse(JSON.stringify(d.escolhas || []));
      ordem.afinidade = Object.assign({}, d.afinidade);
      /* v9.8: a cópia da Classe Homebrew escolhida viaja na ficha. */
      if (d.homebrewClasse && d.classe === d.homebrewClasse.chave) {
        ordem.homebrew = { versao: 1, classes: {}, elementos: {} };
        ordem.homebrew.classes[d.classe] = JSON.parse(JSON.stringify(d.homebrewClasse));
      }
      /* v9.9: e a cópia da Origem e da Trilha Homebrew escolhidas. */
      if (global.RAMAOrdemHomebrew) [d.origem, d.trilha].forEach(function (k) { if (k) global.RAMAOrdemHomebrew.embutir(ordem, k); });

      var jaTem = periciasJaTreinadas();
      Object.keys(jaTem).forEach(function (p) { ordem.pericias[p] = "treinado"; });
      d.periciasEscolhidas.forEach(function (p) { ordem.pericias[p] = "treinado"; });
      /* O que a origem treinou — é por isto que trocar a origem depois
         sabe o que tirar. */
      ordem.periciasDaOrigem = Object.keys(jaTem).filter(function (p) { return jaTem[p] === "Origem"; });
      /* A criação como foi feita: revisar depois, com a procedência de cada
         perícia, parte daqui. A classe guarda também o que a origem repete. */
      var pc = C.classe(d.classe) ? periciasDeClasse() : null;
      ordem.criacao = {
        atributos: Object.assign({}, d.atributos), regra: regraDosAtributos(),
        classe: pc ? pc.periciasFixas.concat(d.escolhasDeClasse.filter(function (k, i) {
          return k && i < pc.periciasEscolhaObrigatoria.length && pc.periciasEscolhaObrigatoria[i].entre.indexOf(k) >= 0;
        })) : [],
        livres: d.periciasEscolhidas.filter(function (k) { return !jaTem[k]; }),
      };
      if (d.excecoes && d.excecoes.trilha && d.excecoes.trilha === d.trilha) E.definirExcecao(ordem, "trilha", d.trilha);

      /* Personagens de Idade Variada: a idade, a procedência da criação
         (faixa e perfil) e as decisões. As perícias da origem que a
         escolha deixou de fora vão treinadas — como sem a regra — e
         marcadas: enquanto a regra vale contam como destreinadas; desligar
         devolve. O bônus de Maduro/Idoso entra aqui, uma vez, sobre o NEX
         (ou nível) INFORMADO. */
      var X = IDd();
      var temAnos = d.idade.anos !== null && d.idade.anos !== undefined;
      if (X && (temAnos || idadeLigada())) {
        var id = {};
        if (temAnos) id.anos = d.idade.anos;
        var fx = idadeLigada() ? X.faixaDe(d.idade.anos) : null;
        if (fx) {
          id.faixaCriacao = fx.chave;
          id.perfilCriacao = comum() ? d.perfil : "agente";
          if ((d.idade.desvantagens || []).length) id.desvantagens = d.idade.desvantagens.slice();
          var lim = fx.beneficiosOrigem && !comum() ? fx.beneficiosOrigem : 0;
          if (lim && d.origem && d.idade.beneficiosOrigem) {
            var disp = periciasDaOrigemDoRascunho();
            id.beneficiosOrigem = { pericias: (d.idade.beneficiosOrigem.pericias || []).filter(function (k) { return disp.indexOf(k) >= 0; }), poder: !!d.idade.beneficiosOrigem.poder };
            var daClasse = C.classe(d.classe) ? periciasDeClasse().periciasFixas : [];
            var naoRec = disp.filter(function (k) {
              return id.beneficiosOrigem.pericias.indexOf(k) < 0 && d.periciasEscolhidas.indexOf(k) < 0 && daClasse.indexOf(k) < 0 && d.escolhasDeClasse.indexOf(k) < 0;
            });
            naoRec.forEach(function (k) { ordem.pericias[k] = "treinado"; if (ordem.periciasDaOrigem.indexOf(k) < 0) ordem.periciasDaOrigem.push(k); });
            if (naoRec.length) id.periciasNaoRecebidas = naoRec;
          }
          var mesa = Object.assign({}, d.idade.mesa);
          delete mesa.beneficios;
          if (id.beneficiosOrigem && !X.conferirBeneficios(lim, periciasDaOrigemDoRascunho(), id.beneficiosOrigem).ok) mesa.beneficios = true;
          if (Object.keys(mesa).length) id.mesa = mesa;
        }
        if (Object.keys(id).length) ordem.idade = id;
        if (!semBonusIdade && ordem.idade) X.sincronizarBonus(ordem);
      }

      return ordem;
    }

    /* A ficha que a revisão mostra. Cada chamada gera outros ids. */
    function montarFicha() {
      /* As escolhas feitas na revisão vão junto. As que ficaram em
         aberto NÃO são gravadas como nada: a ficha as calcula a partir
         da classe e do NEX, e elas aparecem na Progressão esperando. */
      var ordem = rascunhoParaRegras();

      var cl = C.classe(d.classe);
      var org = C.origem(d.origem);

      var ficha = F.criarFicha({
        nome: d.nome,
        tipoFicha: "ordem",
        classe: cl ? cl.nome : "",
        origem: org ? org.nome : "",
        campanhaId: d.campanhaId || null,
        suplementos: d.suplementos.slice(),
      });

      ficha.ordem = ordem;
      /* Os rituais escolhidos na revisão entram inteiros: o vínculo
         que `ordem.escolhas` guarda aponta para o id de cada um, e
         criar outra cópia aqui quebraria esse vínculo. */
      d.rituais.forEach(function (r) { ficha.rituais.itens.push(r); });
      /* As exceções aceitas na criação nascem com a ficha, num registro só. */
      var fora = foraDasRegras();
      if (fora.length && global.RAMARegistros) {
        global.RAMARegistros.acrescentar(ficha, {
          tipo: "criacao", titulo: "Exceções aceitas na criação", etapa: R.trilho(ordem).rotulo, motivo: d.motivo,
          divergencias: fora.map(function (x) { return { codigo: x.codigo, regra: x.regra, esperado: x.esperado, escolhido: x.escolhido, fonte: x.fonte }; }),
        });
      }
      /* A mesa já vê a vida do personagem novo — ver "Resumo de
         recursos" em backend/Campanhas.gs. */
      if (R.resumoDeRecursos) ficha.resumoRecursos = R.resumoDeRecursos(ordem);

      /* O conceito é do personagem, não das regras: vai para as
         anotações, que é onde ele fica à mão durante o jogo. */
      if (d.conceito) {
        ficha.anotacoes.soltas.push({
          id: U.uuid(),
          titulo: "Conceito",
          conteudo: d.conceito,
        });
      }

      return ficha;
    }

    var envio = UI.criacaoDeFicha({ janela: function () { return m; }, contexto: "criação de personagem" });
    async function gravar(botao) {
      if (EX) { var ficha = montarFicha(); m.fechar(); EX.aoCriar(ficha); return; }
      await envio.enviar({ botao: botao, rascunho: function () { return d; }, montar: montarFicha });
    }

    /* =================================================================
       AUXILIARES DE TELA
       ================================================================= */

    function referencia(texto) {
      return el("p.criacao-fonte", { texto: texto });
    }

    function etiquetaDeAutomacao(automacao) {
      if (automacao === "calculo") {
        return el("span.etiqueta.etiqueta--calculo", { texto: "entra na conta" });
      }
      if (automacao === "parcial") {
        return el("span.etiqueta.etiqueta--parcial", { texto: "parte na conta" });
      }
      return el("span.etiqueta", { texto: "anotação" });
    }

    function siglaDe(chave) {
      var a = C.ATRIBUTOS.filter(function (x) { return x.chave === chave; })[0];
      return a ? a.sigla : chave;
    }

    /* =================================================================
       A JANELA
       ================================================================= */

    var m = UI.modal({
      titulo: "Novo personagem de Ordem" + (EX ? " (exercício)" : ""),
      largo: true,
      classe: "criacao-janela",
      conteudo: [corpo],
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
      aoFechar: function () {
        if (SUP) SUP.definirContexto({ sistema: contextoDeAntes.sistema, ficha: contextoDeAntes.ficha || undefined, campanha: contextoDeAntes.campanha || undefined });
        if (mesaDeAntes && R.definirRegrasDaCampanha) R.definirRegrasDaCampanha(mesaDeAntes.regras, { id: mesaDeAntes.campanhaId, nome: mesaDeAntes.nome });
      },
    });

    var rodape = m.janela.querySelector(".r-modal__rodape");
    var cancelar = rodape.querySelector(".r-botao");
    if (cancelar) cancelar.classList.add("criacao-rodape__cancelar");
    voltar.classList.add("criacao-rodape__voltar");
    avancar.classList.add("criacao-rodape__avancar");
    rodape.insertBefore(rodapeInfo, rodape.firstChild);
    rodape.appendChild(voltar);
    rodape.appendChild(avancar);

    pintar();
    return m;
  }

  global.RAMAOrdemCriar = { abrir: abrir };
})(window);
