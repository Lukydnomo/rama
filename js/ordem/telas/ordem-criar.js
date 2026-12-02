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
  var el = U.el;

  function abrir(opcoes) {
    var o = opcoes || {};
    var campanhas = o.campanhas || [];
    var SUP = global.RAMASuplementos;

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
      idade: { anos: null, beneficiosOrigem: null, desvantagens: [] },
    };

    /* O que vale aqui: a seleção da criação ∩ o que a campanha escolhida
       permite. Todas as listas perguntam a C.fonteLiberada. */
    function aplicarSuplementos() {
      if (!SUP) return;
      var camp = campanhas.filter(function (c) { return c.id === d.campanhaId; })[0];
      SUP.definirContexto({ sistema: "ordem", ficha: d.suplementos, campanha: camp ? SUP.daCampanha(camp.suplementos, "ordem") : undefined });
    }
    aplicarSuplementos();

    function liberada(x, atual) { return !C.fonteLiberada || C.fonteLiberada(x) || (atual && x.chave === atual); }

    var etapa = 0;
    var corpo = el("div.pilha", {});
    var rodapeInfo = el("p.t-mini", {});

    var voltar = el("button.r-botao.r-botao--fantasma", {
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
      { chave: "atributos", titulo: "Atributos", desenhar: etapaAtributos, conferir: conferirAtributos },
      { chave: "origem", titulo: "Origem", desenhar: etapaOrigem, conferir: conferirOrigem },
      { chave: "classe", titulo: "Classe", desenhar: etapaClasse, conferir: conferirClasse },
      { chave: "pericias", titulo: "Perícias", desenhar: etapaPericias, conferir: conferirPericias },
      { chave: "revisao", titulo: "Revisão", desenhar: etapaRevisao, conferir: function () { return null; } },
    ];

    /* v9.17: só a troca de etapa anima, e só o miolo dela (a trilha de
       passos fica parada); escolher uma opção redesenha sem movimento. */
    var etapaPintada = null;
    function pintar() {
      var e = ETAPAS[etapa];
      var miolo = e.desenhar();
      U.trocar(corpo, [
        trilhaDeEtapas(),
        el("h3.t-secao", { texto: (etapa + 1) + ". " + e.titulo }),
        miolo,
      ]);
      var Mv = global.RAMAMovimento;
      if (Mv && etapaPintada !== null && etapaPintada !== etapa) Mv.entrar(miolo, { de: etapa > etapaPintada ? "direita" : "esquerda" });
      etapaPintada = etapa;
      voltar.disabled = etapa === 0;
      avancar.textContent = etapa === ETAPAS.length - 1 ? "Criar personagem" : "Continuar";
      rodapeInfo.textContent = "";
    }

    /* Redesenha e devolve o foco a um controle que nasceu de novo com o
       mesmo id — sem isto, quem usa teclado volta ao topo da janela. */
    function pintarFocando(id) {
      pintar();
      var alvo = id && document.getElementById(id);
      if (alvo) alvo.focus();
    }

    function trilhaDeEtapas() {
      return el("ol.criacao-trilha", {}, ETAPAS.map(function (e, i) {
        return el("li.criacao-trilha__passo", {
          class: i === etapa ? "criacao-trilha__passo--atual" : (i < etapa ? "criacao-trilha__passo--feito" : ""),
          texto: e.titulo,
          "aria-current": i === etapa ? "step" : null,
        });
      }));
    }

    async function seguir() {
      var e = ETAPAS[etapa];
      var problema = e.conferir();
      if (problema) { rodapeInfo.textContent = problema; return; }

      if (etapa < ETAPAS.length - 1) { etapa++; pintar(); return; }

      if (criando) return;
      criando = true;
      avancar.disabled = true;
      avancar.textContent = "Criando…";
      await gravar();
      criando = false;
      avancar.disabled = false;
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
        el("p.t-mini", { texto: "Decida primeiro: ela define os campos de NEX e nível abaixo e as escolhas das próximas etapas. Combine com a mesa — dá para trocar depois na aba Regras da ficha." }),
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
      return C.ATRIBUTOS.some(function (a) { return d.atributos[a.chave] !== 1; });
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
      var total = SUP.doSistema("ordem").length;
      var n = d.suplementos.length;
      return el("div.faixa.criacao-suplementos", {}, [
        el("span.t-mini", { texto: "Suplementos: " + (n === total ? "todos os " + total + " ligados" : !n ? "só o livro básico" : n + " de " + total + " ligados") + "." }),
        el("button.r-botao.r-botao--mini", { type: "button", texto: "Suplementos…", onclick: function () {
          guardarCamposDoConceito();
          SUP.abrir({ sistema: "ordem", selecao: d.suplementos, titulo: "Suplementos desta ficha", aoSalvar: function (sel) { d.suplementos = sel; aplicarSuplementos(); pintar(); } });
        } }),
      ]);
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
        aviso.className = "t-mini " + (s.reducoesDemais || s.acimaDoTeto.length ? "t-erro" : "");

        var porA = geracaoPorAtributo();
        var fI = faixaQueVale();
        U.trocar(linhas, C.ATRIBUTOS.map(function (a) {
          var valor = d.atributos[a.chave];
          var teto = porA ? porA[a.chave].maximo : g.maximoInicial;
          var daIdade = !!(porA && porA[a.chave].daIdade && fI);
          return el("div.criacao-atributo", {}, [
            el("span.criacao-atributo__sigla", { texto: a.sigla }),
            el("span.criacao-atributo__nome", { texto: a.nome }),
            UI.passo({
              /* O valor acima do teto (veio de antes da idade) não é
                 cortado sozinho: dá para baixar, e o aviso diz. */
              valor: valor, minimo: 0, maximo: Math.max(teto, valor),
              rotulo: a.nome,
              aoMudar: function (v) { d.atributos[a.chave] = v; atualizar(); },
            }),
            el("span.t-mini", { texto: (valor === 0 ? "rola 2d20 e pega o pior" : valor + "d20") + (daIdade ? " · " + fI.nome + ": começa em " + porA[a.chave].base + ", até " + teto : "") + (valor > teto ? " · acima do máximo" : "") }),
          ]);
        }));
      }

      atualizar();

      var fA = faixaQueVale();
      return el("div.pilha", {}, [
        el("p", {
          texto: "Todo atributo começa em 1. Você tem " + g.pontos + " pontos para distribuir, e o " +
                 "máximo inicial é " + g.maximoInicial + ". Baixar um atributo para 0 devolve 1 ponto — " +
                 "mas só um deles." + (comum() ? " Sem o treinamento de agente, são 3 pontos, não 4." : ""),
        }),
        fA && fA.atributos ? el("p.t-mini", { texto: fA.nome + " (regras de idade): " + fA.tracos.filter(function (t) { return /^atributos/.test(t.chave); }).map(function (t) { return t.texto; }).join(" ") + " O zero obrigatório não conta como redução e não rende ponto extra." }) : null,
        resumo,
        linhas,
        aviso,
        referencia(comum() ? (d.perfil === "sobrevivente" ? "Sobrevivendo ao Horror, p. 30" : "Ordem Paranormal RPG, p. 171") : "Ordem Paranormal RPG, p. 14"),
      ]);
    }

    function conferirAtributos() {
      var s = saldoDeAtributos();
      if (s.reducoesDemais) return "Só um atributo pode ir a 0 para render um ponto extra.";
      if (s.acimaDoTeto.length) return s.acimaDoTeto[0] + ".";
      if (s.gastos > s.disponivel) return "Você gastou mais pontos do que tem.";
      if (s.gastos < s.disponivel) return "Ainda faltam pontos para distribuir.";
      return null;
    }

    /* =================================================================
       3. ORIGEM — OPRPG p.16-21
       ================================================================= */

    var buscaOrigem;
    /* Uma aba por livro (v2.32.1). v9.15: "Todas" vem primeiro e é a de
       partida — reúne as origens de todos os livros, suplementos ligados e
       Homebrew acessíveis, em ordem alfabética. O filtro e a busca só
       mudam o que aparece: a origem escolhida (e as perícias dela) ficam. */
    var TODAS = "TODAS";
    var abaOrigem = TODAS;

    function etapaOrigem() {
      var termoAntes = buscaOrigem ? buscaOrigem.entrada.value : "";
      buscaOrigem = UI.campo({ rotulo: "Buscar origem", valor: termoAntes, limite: 40, dica: "nome da origem ou do poder" });
      /* v9.9: as Origens Homebrew (suas e públicas) entram numa aba própria. */
      var Hb = global.RAMAOrdemHomebrew;
      if (Hb && !bibliotecaHb) Hb.carregarBiblioteca().then(function (b) { bibliotecaHb = b; if (b.origens && b.origens.length && ETAPAS[etapa] && ETAPAS[etapa].chave === "origem") pintar(); });
      var origens = (C.origensDisponiveis ? C.origensDisponiveis() : C.ORIGENS).filter(function (org) { return liberada(org, d.origem); });
      /* A origem aparece na aba de cada livro que a traz e está liberado
         (republicada no AS11: na do original e na do AS11). */
      var noLivro = function (org, sigla) {
        var fs = C.fontesDe ? C.fontesDe(org) : [org.fonte || "OPRPG"];
        var livres = fs.filter(function (f) { return !C.fonteLiberada || C.fonteLiberada(f); });
        return (livres.length ? livres : [fs[0]]).indexOf(sigla) >= 0;
      };
      var livros = [{ sigla: TODAS, curto: "Todas" }].concat(C.LIVROS.concat([{ sigla: "HOMEBREW", curto: "Homebrew" }]).filter(function (l) {
        return origens.some(function (org) { return noLivro(org, l.sigla); });
      }));
      /* Um livro que saiu (suplemento desligado): volta para Todas. */
      if (!livros.some(function (l) { return l.sigla === abaOrigem; })) abaOrigem = TODAS;
      var porNome = function (a, b) { return String(a.nome).localeCompare(String(b.nome), "pt-BR", { sensitivity: "base" }); };
      var abas = el("div.r-abas.r-abas--rolavel.biblioteca-abas", { role: "group", "aria-label": "Livro das origens" });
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
        U.trocar(abas, livros.map(function (l, i) {
          var n = l.sigla === TODAS ? todas.length : todas.filter(function (org) { return noLivro(org, l.sigla); }).length;
          return el("button.r-aba", {
            type: "button", "aria-pressed": String(l.sigla === abaOrigem), texto: l.curto + " (" + n + ")",
            onclick: function () { abaOrigem = l.sigla; pintarLista(); },
            onkeydown: function (ev) {
              if (ev.key !== "ArrowRight" && ev.key !== "ArrowLeft") return;
              ev.preventDefault();
              abaOrigem = livros[(i + (ev.key === "ArrowRight" ? 1 : -1) + livros.length) % livros.length].sigla;
              pintarLista();
              var b = abas.querySelector('[aria-pressed="true"]');
              if (b) b.focus();
            },
          });
        }));
        var emTodas = abaOrigem === TODAS;
        var doLivro = emTodas ? todas.slice().sort(porNome) : todas.filter(function (org) { return noLivro(org, abaOrigem); });
        var outras = livros.filter(function (l) { return l.sigla !== TODAS && l.sigla !== abaOrigem && todas.some(function (org) { return noLivro(org, l.sigla); }); });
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
        var ativa = abas.querySelector('[aria-pressed="true"]');
        if (ativa && ativa.scrollIntoView) setTimeout(function () { ativa.scrollIntoView({ block: "nearest", inline: "nearest" }); }, 0);
      }

      buscaOrigem.entrada.addEventListener("input", pintarLista);
      pintarLista();

      return el("div.pilha", {}, [
        el("p", { texto: "A origem diz o que você fazia antes da Ordem. Ela dá duas perícias treinadas e um poder." }),
        buscaOrigem,
        abas,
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
        el("div.criacao-pericias", {}, C.PERICIAS.filter(function (p) {
          return fixas.indexOf(p.chave) < 0 && (!org.periciasOpcoes || org.periciasOpcoes.indexOf(p.chave) >= 0);
        }).map(function (p) {
          var marcada = d.periciasDaOrigem.indexOf(p.chave) >= 0;
          var cheia = !marcada && d.periciasDaOrigem.length >= alvo;
          return el("button.criacao-pericia", {
            type: "button",
            "aria-pressed": String(marcada),
            "aria-disabled": cheia ? "true" : null,
            class: marcada ? "criacao-pericia--marcada" : (cheia ? "criacao-pericia--bloqueada" : ""),
            title: cheia ? "Já há " + alvo + " escolhidas." : "",
            onclick: function () {
              if (cheia) { UI.avisoAtencao("Já há " + alvo + " perícias escolhidas. Desmarque uma antes."); return; }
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

    function conferirOrigem() {
      if (!d.origem) return "Escolha uma origem.";
      var org = C.origem(d.origem);
      if (org && org.periciasAEscolher && d.periciasDaOrigem.length !== org.periciasAEscolher) {
        return "Escolha as " + org.periciasAEscolher + " perícias da origem.";
      }
      var lim = limiteDeBeneficios();
      if (lim) {
        var c = IDd().conferirBeneficios(lim, periciasDaOrigemDoRascunho(), d.idade.beneficiosOrigem);
        if (!c.ok) return c.motivo;
      }
      return null;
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
              onclick: function () { d.escolhasDeClasse[i] = chave; pintar(); },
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
      if (!d.classe) return "Escolha uma classe.";
      var classe = periciasDeClasse();
      var faltando = classe.periciasEscolhaObrigatoria.some(function (par, i) {
        return !d.escolhasDeClasse[i];
      });
      if (faltando) return "Escolha uma perícia de cada par da classe.";
      return null;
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
      var alvo = quantasLivres();
      var resumo = el("p.t-secao", {});
      var lista = el("div.criacao-pericias", {});

      function atualizar() {
        var faltam = alvo - d.periciasEscolhidas.length;
        resumo.textContent = faltam === 0
          ? "Perícias escolhidas."
          : (faltam > 0 ? "Escolha mais " + faltam + " perícia(s)." : "Você escolheu " + (-faltam) + " a mais.");
        resumo.className = "t-secao " + (faltam === 0 ? "" : "t-aviso");

        U.trocar(lista, C.PERICIAS.map(function (p) {
          var origemDela = jaTem[p.chave];
          var escolhida = d.periciasEscolhidas.indexOf(p.chave) >= 0;
          var cheio = !escolhida && d.periciasEscolhidas.length >= alvo;

          /* Quando uma opção não pode ser escolhida, a tela diz por quê
             em vez de só desabilitar. */
          var motivo = origemDela
            ? "já treinada pela " + origemDela.toLowerCase()
            : (cheio ? "não há mais escolhas" : "");

          return el("button.criacao-pericia", {
            type: "button",
            disabled: !!origemDela || cheio,
            "aria-pressed": String(escolhida || !!origemDela),
            class: (escolhida || origemDela) ? "criacao-pericia--marcada" : "",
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
        resumo,
        lista,
        referencia("Ordem Paranormal RPG, p. 39"),
      ]);
    }

    function conferirPericias() {
      var alvo = quantasLivres();
      if (d.periciasEscolhidas.length !== alvo) {
        return "Escolha exatamente " + alvo + " perícia(s).";
      }
      return null;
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
      if (id.beneficiosOrigem) d.idade.beneficiosOrigem = JSON.parse(JSON.stringify(id.beneficiosOrigem));
    }

    /* Os rituais escolhidos aparecem na revisão como aparecerão na
       ficha: com a concessão que cada um ocupa. */
    function resumoDosRituais() {
      if (!d.rituais.length) return null;
      var est = E.estado(rascunhoParaRegras(), { inventario: { itens: [] }, rituais: d.rituais });
      return el("div.pilha--curta", { class: "pilha" }, [
        el("h4.t-secao", { texto: "Rituais escolhidos (" + d.rituais.length + ")" }),
        el("ul.bib-lista-textos", {}, d.rituais.map(function (r) {
          var v = est.rituais.porRitual[r.id];
          return el("li.t-mini", {
            texto: r.nome + (v ? " — " + v.nomePoder + " · " + v.rotuloEtapa +
              (v.destino === "grimorio" ? " · grimório" : "") : " — sem concessão"),
          });
        })),
      ]);
    }

    function etapaRevisao() {
      var rascunho = rascunhoParaRegras();
      var previa = R.calcular(rascunho, { itens: [] });
      var trilho = R.trilho(rascunho);
      var org = C.origem(d.origem);
      var cl = C.classe(d.classe);
      var jaTem = periciasJaTreinadas();

      var todasPericias = Object.keys(jaTem).concat(d.periciasEscolhidas);
      var trilha = C.trilha(d.trilha);
      /* A trilha abre no segundo degrau: NEX 10%, ou nível 2. */
      var semTrilha = trilho.passos >= 2 ? "a escolher" : (trilho.separado ? "a partir do nível 2" : "a partir de NEX 10%");
      var feitas = (d.escolhas || []).map(function (r) {
        var tipo = E.TIPOS[r.tipo];
        return (tipo ? tipo.rotulo + ": " : "") + (r.nome || "");
      });

      var pend = pendencias();

      return el("div.pilha", {}, [
        el("dl.r-dados", {}, [
          el("dt", { texto: "Nome" }), el("dd", { texto: d.nome }),
          el("dt", { texto: "Origem" }), el("dd", { texto: org ? org.nome : "—" }),
          el("dt", { texto: "Classe" }), el("dd", { texto: cl ? previa.rotulo : "—" }),
          trilho.separado ? el("dt", { texto: "Nível de experiência" }) : el("dt", { texto: "NEX" }),
          trilho.separado ? el("dd", { texto: String(trilho.comum ? 0 : rascunho.nivel) + textoDoBonusNaRevisao(rascunho) })
            : el("dd", { texto: (trilho.comum ? 0 : rascunho.nex) + "%" + textoDoBonusNaRevisao(rascunho) }),
          trilho.separado ? el("dt", { texto: "NEX por exposição" }) : null,
          trilho.separado ? el("dd", { texto: rascunho.nex + "%" }) : null,
          d.idade.anos !== null && d.idade.anos !== undefined ? el("dt", { texto: "Idade" }) : null,
          d.idade.anos !== null && d.idade.anos !== undefined ? el("dd", { texto: IDd() ? IDd().resumo(rascunho) : d.idade.anos + " anos" }) : null,
          el("dt", { texto: "Atributos" }), el("dd", {
            texto: C.ATRIBUTOS.map(function (a) { return a.sigla + " " + d.atributos[a.chave]; }).join(" · "),
          }),
          el("dt", { texto: "Pontos de vida" }), el("dd", { texto: String(previa.pv.total) }),
          el("dt", { texto: "Pontos de esforço" }), el("dd", { texto: String(previa.pe.total) }),
          el("dt", { texto: "Sanidade" }), el("dd", { texto: String(previa.san.total) }),
          el("dt", { texto: "Defesa" }), el("dd", { texto: String(previa.defesa.total) }),
          el("dt", { texto: "Perícias treinadas" }), el("dd", {
            texto: todasPericias.map(function (p) { return C.pericia(p).nome; }).sort().join(", ") || "—",
          }),
          el("dt", { texto: "Proficiências" }), el("dd", { texto: cl ? cl.proficiencias.join(", ") : "—" }),
          trilho.comum ? null : el("dt", { texto: "Trilha" }), trilho.comum ? null : el("dd", { texto: trilha ? trilha.nome : semTrilha }),
          trilho.comum ? el("dt", { texto: "Equipamento" }) : null,
          trilho.comum ? el("dd", { texto: "Sem patente: um item de categoria I e itens de categoria 0 que a origem permita (decisão da mesa)." }) : null,
          feitas.length ? el("dt", { texto: "Já decidido" }) : null,
          feitas.length ? el("dd", { texto: feitas.join(" · ") }) : null,
        ]),

        resumoDaForma(),
        resumoDosRituais(),

        pend.length
          ? el("div.pilha--curta", { class: "pilha" }, [
              el("h4.t-secao.t-aviso", { texto: "Falta decidir (" + pend.length + ")" }),
              el("p.t-mini", {
                texto: "O R.A.M.A. não escolhe isto por você. Resolva aqui, uma a uma, ou crie o personagem " +
                       "agora: as pendências ficam na aba Progressão, com o mesmo botão.",
              }),
              el("div.pilha--curta", { class: "pilha" }, pend.map(function (p) {
                return ES.cartaoDePendencia(p, resolverNoRascunho);
              })),
            ])
          : el("p.t-mini", { texto: "Nada pendente: a ficha nasce completa para este " + (trilho.comum && d.perfil === "sobrevivente" ? "estágio." : (trilho.separado ? "nível." : "NEX.")) }),
      ]);
    }

    function textoDoBonusNaRevisao(rascunho) {
      var b = IDd() ? IDd().resumoDoBonus(rascunho) : null;
      return b ? " (" + b.texto.replace(/\.$/, "") + ")" : "";
    }

    /* A forma de progressão escolhida na etapa Conceito, como resumo, com
       a volta para trocá-la (a troca muda as pendências abaixo). */
    function resumoDaForma() {
      var f = formaAtual();
      return el("div.faixa.criacao-forma-resumo", {}, [
        el("span.t-mini", {}, [el("strong", { texto: "Forma de progressão: " + nomeDaForma(f) + "." }),
          el("span", { texto: " Trocar muda o que conta como progressão — e as pendências abaixo." })]),
        formasVisiveis().length < 2 ? null : el("button.r-botao.r-botao--mini", { type: "button", texto: "Alterar na etapa Conceito", onclick: function () { etapa = 0; pintarFocando("criacao-forma-" + f); } }),
      ]);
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
        }
        if (Object.keys(id).length) ordem.idade = id;
        if (!semBonusIdade && ordem.idade) X.sincronizarBonus(ordem);
      }

      return ordem;
    }

    async function gravar() {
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

      var r = await global.RAMAApi.criarPersonagem(ficha);
      if (!r.ok) { UI.avisoDeFalha(r, "criação de personagem"); return; }

      m.fechar();
      location.href = U.url("ficha/?id=" + encodeURIComponent(r.dados.id));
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
      titulo: "Novo personagem de Ordem",
      largo: true,
      conteudo: [corpo, rodapeInfo],
      botoes: [{ rotulo: "Cancelar", classe: "r-botao--fantasma" }],
      aoFechar: function () { if (SUP) SUP.definirContexto({}); },
    });

    var rodape = m.janela.querySelector(".r-modal__rodape");
    rodape.appendChild(voltar);
    rodape.appendChild(avancar);

    pintar();
    return m;
  }

  global.RAMAOrdemCriar = { abrir: abrir };
})(window);
