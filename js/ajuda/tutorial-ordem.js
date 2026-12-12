/* =====================================================================
   R.A.M.A. — o curso de Ordem Paranormal (1ª edição)
   ---------------------------------------------------------------------
   Um capítulo essencial (usar a ficha em sessão) e os complementares,
   sobre o motor de js/ajuda/curso.js. Cada capítulo tem a sua ficha de
   exercício, montada com os motores de Ordem; os que comparam perfis ou
   classes têm uma por cenário.

   As práticas usam os controles da ficha. O que normalmente grava fora
   dela fica no exercício: a criação guiada devolve a ficha para cá
   (opcoes.exercicio em ordem-criar.js) e os planos da Ramificação vêm de
   um armazém próprio (usarArmazem). A página continua recusando qualquer
   outra gravação.

   FONTES: livro e página só onde foram conferidos no próprio projeto. O
   que não tem fonte é funcionamento do RAMA.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var F = global.RAMAFicha;
  var K = global.RAMACurso;
  var el = U.el;
  var ficha = K.ficha, edicao = K.edicao, por = K.por, $ = K.$, $$ = K.$$, botaoCom = K.botaoCom, foco = K.foco,
    caminho = K.caminho, pratica = K.pratica, lista = K.lista, guias = K.guias, fim = K.fim;

  function R() { return global.RAMAOrdemRegras; }
  function E() { return global.RAMAOrdemProgressao; }
  function C() { return global.RAMAOrdemCatalogo; }
  function EF() { return global.RAMAOrdemEfeitos; }
  function IT() { return global.RAMAOrdemItens; }
  function RT() { return global.RAMAOrdemRituais; }
  function ordem() { return ficha().ordem; }
  function itens() { return ficha().inventario.itens; }
  function contas() { return R().calcular(ordem(), ficha().inventario); }
  function contexto() { return { rituais: ficha().rituais.itens, inventario: ficha().inventario }; }
  function pendente(id) { return E().estado(ordem(), contexto()).pendencias.some(function (p) { return p.id === id; }); }

  /* As anotações da tentativa (guardadas junto com a ficha). */
  var memo = {};

  function fonte(livro, paginas) {
    var A = global.RAMAAjuda;
    return el("p.tut-fonte", { texto: A.textoDaFonte(A.fonte(livro, { paginas: paginas })) });
  }
  function aba(chave, alvo, mais) { return caminho(Object.assign({ aba: chave, alvo: alvo }, mais || {})); }
  function chave(nome) { return function () { return foco(nome); }; }
  function rotulo(inicio, raiz) {
    return K.visivel($$("button", raiz).filter(function (b) { return !b.closest(".tut") && (b.getAttribute("aria-label") || "").indexOf(inicio) === 0; })[0]);
  }
  /* Um clique da pessoa num controle, depois que a ficha reagir. */
  function aoClicar(seletor, fn) {
    function h(ev) { var n = ev.target.closest && ev.target.closest(seletor); if (n) setTimeout(function () { fn(n); }, 0); }
    document.addEventListener("click", h, true);
    return function () { document.removeEventListener("click", h, true); };
  }

  /* =================================================================
     AS FICHAS DE EXERCÍCIO
     ================================================================= */

  var catItens = {}, catRituais = {};
  async function catalogos() {
    catItens = (await IT().carregar()).porId;
    catRituais = (await RT().carregar()).porId;
  }

  /* { nome, classe, origem, nex, atributos, pericias, itens: [[id, catálogo,
       dados]], rituais: [[id, catálogo, escolha]], ordem } */
  function personagem(o) {
    var c = C(), bloco = Object.assign(R().fichaVazia(), { nex: o.nex, classe: o.classe, origem: o.origem, atributos: o.atributos }, o.ordem || {});
    (o.pericias || []).forEach(function (p) { bloco.pericias[p] = "treinado"; });
    var f = F.criarFicha({ tipoFicha: "ordem", nome: o.nome, classe: (c.classe(o.classe) || {}).nome || "", origem: (c.origem(o.origem) || {}).nome || "" });
    f.ordem = R().normalizar(bloco);
    (o.itens || []).forEach(function (x) {
      var m = IT().paraInventario(catItens[x[1]], { quantidade: 1 });
      var it = F.criarItem(m.tipo, m.dados);
      it.id = x[0];
      Object.assign(it.ordem, x[2] || {});
      f.inventario.itens.push(it);
    });
    (o.rituais || []).forEach(function (x) {
      var r = F.criarRitual(RT().paraFicha(catRituais[x[1]], x[2] ? { escolha: x[2] } : {}).dados);
      r.id = x[0];
      f.rituais.itens.push(r);
    });
    return f;
  }

  function davi(nex, mais) {
    return personagem(Object.assign({
      nome: "Davi Ferraz", nex: nex || 10, classe: "combatente", origem: "atleta",
      atributos: { agi: 2, "for": 3, int: 1, pre: 1, vig: 2 },
      pericias: ["acrobacia", "atletismo", "luta", "fortitude", "pontaria", "percepcao"],
      itens: [["ex-machete", "op.arma.machete"], ["ex-revolver", "op.arma.revolver"], ["ex-balas", "op.municao.balas-curtas"],
        ["ex-protecao", "op.protecao.leve"], ["ex-corda", "op.geral.corda"]],
    }, mais || {}));
  }

  /* Para "Trazer de volta": o efeito que a etapa usa, pelo motor e sem
     cobrar nada de novo. */
  function porEfeito(f, dados) {
    EF().aplicar(f.ordem.condicoes, EF().criarInstancia(Object.assign({ alvoNome: f.nome, cena: f.ordem.condicoes.cena.id }, dados)), "nova");
  }

  /* =================================================================
     1. USAR A FICHA EM SESSÃO
     ================================================================= */

  function sessao() {
    var dado = null;   /* a última rolagem, para comentar o resultado real */
    function pv() { return contas().atual.pv; }
    function morrendo() { return ordem().condicoes.morrendo.ativa; }
    function frase(r) {
      if (!r || !r.rolagens) return "";
      var somas = (r.parcelas || []).slice(1).map(function (p) { return " + " + p.valor + " (" + p.rotulo + ")"; }).join("");
      return "Você tirou " + r.rolagens.join(", ") + " e vale o " + (r.selecao === "menor" ? "menor" : "maior") + ": " + r.natural + somas + " = " + r.total + ". ";
    }
    return {
      id: "sessao", roteiro: 1, minimo: 1, carregar: catalogos, preparar: davi,
      passos: [
        { id: "inicio", titulo: "A ficha durante o jogo",
          texto: ["Davi Ferraz é combatente, NEX 10%, pronto para jogar. As abas se dividem em três usos:"],
          conteudo: function () {
            return lista([["Jogar", "Geral, Perícias, Inventário e Rituais"], ["Consultar", "Habilidades, Anotações e Aliados"], ["Preparar", "Progressão e Regras, fora da cena"]]);
          } },
        pratica({ id: "resumo", titulo: "O resumo do alto",
          texto: ["PV, PE, Sanidade e Defesa ficam sempre à vista. Cada um é um atalho para o controle completo."],
          tarefa: "toque em PV, no resumo do alto.", dica: "É a faixa logo acima das abas.",
          alvo: function () { return $('[data-resumo-recurso="pv"]'); },
          conferir: function () {},
          escutar: function (api) { return aoClicar("[data-resumo-recurso]", function () { if (!api.jaFeito()) { api.feito(); api.redesenhar(); } }); },
          feitoTexto: "A ficha foi para a Geral, no recurso que você tocou." }),
        pratica({ id: "composicao", titulo: "De onde vem um número", janelas: true,
          texto: ["O máximo é calculado pelas regras. O atual é quanto o personagem tem agora, e só muda quando algo acontece.", fonte("OPRPG", "p. 24")],
          tarefa: "abra a conta do máximo de Pontos de Vida.", dica: "Toque no número ao lado de “máx”.",
          alvo: aba("geral", chave("maximo-pv"), { janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && /vida/i.test(d.titulo); },
          feitoTexto: "Cada linha é uma parcela. Todo número com “=” abre a conta dele." }),
        pratica({ id: "manual", titulo: "Ajuste manual",
          texto: ["O número grande é ajuste manual. Serve para corrigir um valor: muda o número e mais nada."],
          tarefa: "ajuste os PV atuais para 0, pelo número grande.", dica: "Apague o 28, escreva 0 e saia do campo.",
          alvo: aba("geral", chave("recurso-pv")),
          conferir: function () {
            if (morrendo()) return "Esse foi o botão Dano, que aplica as regras. Ele é a próxima etapa: cure os PV, encerre “morrendo” e use o número grande.";
            return pv() === 0;
          },
          feitoTexto: "PV em 0 e nenhuma condição aplicada. A ficha só sugere, em Condições e efeitos." }),
        pratica({ id: "acao", titulo: "Aplicar com as regras",
          texto: ["Agora o mesmo 0 pelo caminho do jogo. Os PV voltaram ao máximo para você comparar.", fonte("OPRPG", "p. 88")],
          aoEntrar: function (api) {
            if (api.jaFeito() || morrendo() || pv() > 0) return;
            ordem().recursos.pv = null;
            K.demo().ctx().alterou();
            K.demo().ctx().redesenhar();
          },
          tarefa: "aplique 28 de Dano nos Pontos de Vida.", dica: "Escreva 28 ao lado de Dano e toque em Dano.",
          alvo: aba("geral", chave("acao-pv-dano")),
          conferir: function () {
            if (morrendo()) { memo.caiu = true; return true; }
            if (pv() === 0) return { corrigir: "Os PV chegaram a 0 pelo ajuste manual, sem regra. Volte o número para 28 e use o botão Dano." };
            return pv() < contas().pv.total ? "Faltam " + pv() + " de dano para chegar a 0." : null;
          },
          feitoTexto: "Dano a 0 PV deixou Davi inconsciente e morrendo, como no livro. O ajuste manual não fez isso." }),
        pratica({ id: "recuperar", titulo: "Curar e encerrar",
          texto: ["A cura tira a inconsciência. “Morrendo” só acaba com um teste de Medicina ou um efeito que diga isso, e quem confirma é a mesa.", fonte("OPRPG", "p. 88")],
          tem: function () { return pv() === 0 || morrendo() || !!memo.caiu; },
          refazer: function (f) { f.ordem.recursos.pv = 0; global.RAMAOrdemCondicoes.ativar(f.ordem.condicoes, "morrendo"); },
          tarefa: "cure os PV e encerre “morrendo”.", dica: "Use Cura nos PV. Depois, Encerrar no quadro Morrendo.",
          alvo: aba("geral", function () { return foco(pv() > 0 ? "morrendo-encerrar" : "acao-pv-cura"); }),
          conferir: function () {
            if (pv() > 0 && !morrendo()) return true;
            if (pv() > 0) return "PV recuperados. Falta encerrar “morrendo”.";
            return morrendo() ? null : "Falta recuperar os PV.";
          },
          feitoTexto: "Pronto para continuar a cena." }),
        pratica({ id: "habilidade", titulo: "Consultar uma habilidade",
          texto: ["O selo da habilidade diz o que a ficha faz: “entra na conta” já está nos números; “anotação” é você quem aplica."],
          tarefa: "abra Ataque Especial na aba Habilidades.", dica: "Toque no nome da habilidade.",
          alvo: aba("habilidades", function () { return $$('[data-regiao="conteudo"] summary').filter(function (s) { return /Ataque Especial/.test(s.textContent); })[0]; }),
          conferir: function () {},
          escutar: function (api) {
            return K.ouvirAbertura("habilidades", function (d) { return /Ataque Especial/.test(d.textContent); }, function () { if (!api.jaFeito()) { api.feito(); api.redesenhar(); } });
          },
          feitoTexto: "É uma anotação: gasta 2 PE para +5 no ataque ou no dano, e você soma na hora de usar." }),
        pratica({ id: "gastar", titulo: "Pagar o custo",
          texto: ["O Limite de PE por turno fica em Defesa e movimento. Com NEX 10%, são 2 PE.", fonte("OPRPG", "p. 23")],
          tarefa: "gaste 2 PE pela ação Gastar.", dica: "Em Pontos de Esforço, escreva 2 ao lado de Gastar.",
          alvo: aba("geral", chave("acao-pe-gastar")),
          conferir: function () {},
          escutar: function (api) {
            return aoClicar('[data-foco="acao-pe-gastar"]', function () {
              if (api.jaFeito()) return;
              var falta = contas().pe.total - contas().atual.pe;
              if (falta >= 2) { api.feito(); api.redesenhar(); } else api.orientar("Foi 1 PE. O Ataque Especial custa 2.");
            });
          },
          feitoTexto: "O custo está pago. Recuperar devolve PE depois de um descanso." }),
        pratica({ id: "usos", titulo: "Consultar os usos de uma perícia", janelas: true,
          texto: ["O nome da perícia abre a descrição e os usos, com a página do livro. Consultar não rola nada."],
          tarefa: "abra os usos de Luta.", dica: "Na aba Perícias, toque no nome Luta.",
          alvo: aba("pericias", chave("usos-luta"), { janela: function () { return null; } }),
          conferir: function (d) {
            if (d.tipo === "rolagem") return "Isso rolou a perícia. Para consultar, toque no nome dela.";
            return d.tipo === "janela" && C().PERICIAS.some(function (p) { return p.nome === d.titulo; });
          },
          feitoTexto: "Feche a janela quando terminar de ler." }),
        pratica({ id: "rolar", titulo: "Rolar uma perícia", janelas: true,
          texto: ["O atributo diz quantos d20 rolar, e vale o maior. O treinamento soma: treinado dá +5.", fonte("OPRPG", "p. 40")],
          tarefa: "role Luta, ou outra perícia.", dica: "É o botão com o dado, no fim da linha.",
          alvo: aba("pericias", chave("rolar-luta")),
          conferir: function (d) {
            if (d.tipo === "janela") return "Essa janela é de consulta. Para rolar, feche e toque no dado da linha.";
            if (d.tipo !== "rolagem" || !d.resultado || d.resultado.tipo !== "pericia") return null;
            dado = d.resultado;
            return true;
          },
          feitoTexto: function () { return frase(dado) + "Passar ou não depende da DT que a mesa pedir."; } }),
        pratica({ id: "bonus", titulo: "Conferir o bônus", janelas: true,
          texto: ["O número ao lado da perícia soma treinamento, equipamento e efeitos ativos."],
          tarefa: "abra a conta do bônus de uma perícia.", dica: "Toque no +5 da linha de Luta.",
          alvo: aba("pericias", chave("total-luta"), { janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && /^Bônus de/.test(d.titulo); },
          feitoTexto: "Quando um número parecer errado, comece pela conta dele." }),
        pratica({ id: "defesas", titulo: "Defesa, Bloqueio e Esquiva", janelas: true,
          texto: ["A Defesa é o alvo dos ataques contra você. Bloqueio e Esquiva já vêm somados, para usar se a mesa aceitar a reação. A ficha não escolhe nem aplica a reação sozinha."],
          tarefa: "abra a conta do Bloqueio ou da Esquiva.", dica: "Ficam em Defesa e movimento, na Geral.",
          alvo: aba("geral", chave("calculado-bloqueio"), { janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && /Bloqueio|Esquiva/.test(d.titulo); },
          feitoTexto: "Bloqueio vem de Fortitude. Esquiva soma Reflexos à Defesa." }),
        pratica({ id: "protecao", titulo: "Vestir a proteção",
          texto: ["Estar no inventário não basta: só a proteção em uso soma na Defesa. No alto do Inventário ficam a carga e os limites da patente.", fonte("OPRPG", "p. 53 e 62")],
          tem: function () { return !!por(itens(), "ex-protecao"); },
          tarefa: "coloque a Proteção leve em uso.", dica: "O botão Usar fica no cartão dela.",
          alvo: aba("inventario", function () { return rotulo("Usar Proteção leve"); }),
          conferir: function () { var p = por(itens(), "ex-protecao"); return !!(p && p.ordem.emUso); },
          feitoTexto: function () { return "A Defesa passou a " + contas().defesa.total + ". A carga continua a mesma."; } }),
        pratica({ id: "ataque", titulo: "Atacar",
          texto: ["O ataque rola Luta ou Pontaria, conforme a arma. O total se compara com a Defesa do alvo."],
          tem: function () { return itens().some(function (i) { return i.tipo === "arma"; }); },
          tarefa: "ataque com a Machete.", dica: "O botão Ataque fica no cartão da arma.",
          alvo: aba("inventario", function () { return rotulo("Atacar com Machete") || rotulo("Atacar com"); }),
          conferir: function (d) {
            if (d.tipo !== "rolagem" || !d.resultado) return null;
            if (d.resultado.tipo === "dano") return "Esse foi o dano. O ataque vem antes.";
            if (!/Ataque/.test(d.nome)) return null;
            dado = d.resultado;
            return true;
          },
          feitoTexto: function () {
            if (!dado) return "";
            var arma = itens().filter(function (i) { return i.nome === dado.nome; })[0];
            return frase(dado) + "Para o crítico conta só o dado natural: " + dado.natural + (arma ? (dado.natural >= arma.critico ? ", dentro" : ", fora") + " da margem " + arma.critico + " desta arma." : ".");
          } }),
        pratica({ id: "dano", titulo: "Rolar o dano",
          texto: ["Acertou? Role o dano. No crítico, a ficha multiplica os dados da arma; bônus numéricos e dados extras não."],
          tem: function () { return itens().some(function (i) { return i.tipo === "arma"; }); },
          tarefa: "role o dano de uma arma.", dica: "É o botão ao lado de Ataque.",
          alvo: aba("inventario", function () { return rotulo("Rolar dano de"); }),
          conferir: function (d) {
            if (d.tipo !== "rolagem" || !d.resultado) return null;
            return d.resultado.tipo === "dano" ? true : "Esse foi o ataque. Agora falta o dano.";
          },
          feitoTexto: "Quem perde os PV é o alvo: diga o total à mesa." }),
        pratica({ id: "condicao", titulo: "Aplicar uma condição",
          texto: ["As condições do livro já trazem os modificadores. Enquanto valem, entram nas contas da ficha.", fonte("OPRPG", "p. 310 a 313")],
          tarefa: "aplique Abalado em Davi.", dica: "Em Condições e efeitos, + Adicionar condição. Há busca.",
          alvo: aba("geral", chave("efeitos-adicionar"), { janela: function (j) { return foco("efeitos-aplicar", j) || rotulo("Escolher Abalado", j); } }),
          conferir: function () { return ativos().length > 0; },
          feitoTexto: "O cartão mostra o efeito e a duração. Abra uma perícia: agora ela tem um dado a menos." }),
        pratica({ id: "encerrar", titulo: "Encerrar a condição",
          texto: ["O que dura até o fim da cena pode sair de uma vez em Nova cena. O resto se encerra no próprio cartão."],
          tem: function () { return ativos().length > 0 || !!memo.encerrou; },
          refazer: function (f) { porEfeito(f, { modelo: "cond:abalado" }); },
          tarefa: "encerre a condição de Davi.", dica: "O botão Encerrar fica no cartão dela.",
          alvo: aba("geral", function () { return botaoCom("Encerrar"); }),
          aoEntrar: function () { memo.tinha = ativos().length > 0; },
          conferir: function () { if (!memo.tinha || ativos().length) return false; memo.encerrou = true; return true; },
          feitoTexto: "Os dados das perícias voltaram ao normal." }),
        pratica({ id: "pendencias", titulo: "O que está pendente", janelas: true,
          texto: ["O alto da ficha avisa quando falta decidir algo da evolução. Dá para jogar com isso em aberto."],
          tarefa: "abra a escolha pendente de Davi.", dica: "Toque no aviso do alto, depois em Escolher trilha.",
          alvo: aba("progressao", function () { return rotulo("Escolher"); }, { janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && K.demo().aba() === "progressao" && /trilha/i.test(d.titulo); },
          feitoTexto: "Pode fechar sem escolher. O capítulo Progressão e evolução pratica essa decisão." }),
        { id: "mesa", titulo: "Na campanha",
          texto: ["Combate, Hexatombe, Hacking, Perigos e Viagens ficam na campanha, com quem mestra. Os guias explicam cada um:"],
          conteudo: function () { return guias(["vincular-personagem", "mestre-ferramentas", "viagens-estradas", "historico-rolagens"]); } },
        fim(["Você já usa a ficha numa sessão. Os outros capítulos são opcionais, e o livro continua sendo a referência das regras."]),
      ],
    };
  }

  /* =================================================================
     2. CRIAR UM PERSONAGEM
     ================================================================= */

  /* O que o exercício guarda fora da ficha: o rascunho da criação e os
     planos da Ramificação. */
  var apoio = {}, apoioMudou = function () {};

  function avisar(tipo) { document.dispatchEvent(new CustomEvent("rama:demo", { detail: { tipo: tipo } })); }
  function principal(j) { return $$(".r-modal__rodape .r-botao--principal", j).pop() || $$(".r-botao--principal", j).pop(); }
  /* A opção a tocar; escolhida, o botão que confirma. */
  function opcaoOuConfirmar(seletor) {
    return function (j) { return $(seletor + '[aria-pressed="true"]', j) ? principal(j) : $(seletor, j); };
  }
  /* Numa pendência qualquer: o que falta escolher; depois, confirmar. */
  function resolver(j) {
    var p = principal(j);
    if (p && !p.disabled && !/mesmo assim/.test(p.textContent)) return p;
    return $(".escolha-cartao:not([aria-pressed='true'])", j) || $(".criacao-pericia:not(.criacao-pericia--fora):not([aria-pressed='true'])", j) ||
      $(".bib-item__selecionar", j) || $(".r-entrada", j) || p;
  }

  function abrirCriacao(api) {
    if (K.janela()) return;
    global.RAMAOrdemCriar.abrir({ campanhas: [], suplementos: global.RAMASuplementos ? global.RAMASuplementos.ids("ordem") : [], exercicio: {
      rascunho: apoio.criacao,
      aoMudar: function (r) { apoio.criacao = r; apoioMudou(); avisar("criacao"); },
      aoCriar: function (f) {
        delete apoio.criacao;
        memo.criada = true;
        K.demo().trocarFicha(f);
        /* Resolver uma pode abrir outra: o que conta é uma destas sair. */
        memo.abertas = E().estado(ordem(), contexto()).pendencias.slice(0, 2).map(function (p) { return p.id; }).join(" ");
        K.demo().ctx().alterou();
        api.redesenhar();
      },
    } });
  }
  function botaoDaCriacao(api) {
    if (memo.criada) return null;
    return el("button.r-botao.r-botao--mini.r-botao--principal.tut__abrir", { type: "button", texto: apoio.criacao ? "Continuar a criação" : "Abrir a criação guiada", onclick: function () { abrirCriacao(api); } });
  }

  function criacao() {
    function r() { return apoio.criacao || { etapa: -1, d: {}, fora: [] }; }
    function fora(er) { return (r().fora || []).some(function (c) { return er.test(c); }); }
    function naJanela(alvo) { return function () { var j = K.janela(); return j ? K.visivel(alvo(j)) || null : null; }; }
    /* Uma etapa do assistente: vale quando ele passou adiante. */
    function etapa(n, p) {
      return pratica(Object.assign({ conteudo: botaoDaCriacao }, p, {
        /* Passou adiante sem cumprir: o caminho é o Voltar do assistente. */
        alvo: function () { var j = K.janela(); return j && r().etapa > n && p.antes && p.antes() ? botaoCom("Voltar", j) : p.alvo(); },
        conferir: function () {
          if (memo.criada) return true;
          return (p.antes && p.antes()) || r().etapa > n;
        },
      }));
    }
    return {
      id: "criacao", roteiro: 1, minimo: 1, preparar: davi,
      carregar: async function () { await catalogos(); await global.RAMATutorial.carregar(["js/ordem/telas/ordem-criar.js"]); },
      passos: [
        pratica({ id: "abrir", titulo: "A criação guiada", conteudo: botaoDaCriacao,
          texto: ["É o assistente de Personagens → Novo personagem. Aqui ele termina numa ficha de exercício: nada entra nos seus personagens."],
          tarefa: "abra a criação guiada.", dica: "Use o botão deste painel. Se fechar a janela, o rascunho continua.",
          alvo: function () { return null; },
          conferir: function () { return !!(memo.criada || apoio.criacao); },
          feitoTexto: "São seis etapas. O que você escolhe numa muda as seguintes." }),
        pratica({ id: "forma", titulo: "Forma de progressão e perfil", conteudo: botaoDaCriacao,
          texto: ["A forma diz o que faz o personagem evoluir. O perfil diz quem ele é: agente, Mundano ou Sobrevivente.",
            lista([["Somente NEX", "o padrão do livro"], ["Nível + NEX", "experiência e exposição separadas"], ["Patentes", "evolui pela patente na Ordem"]]), fonte("SAH", "p. 98 e 108")],
          tarefa: "marque Nível + NEX e depois volte para Somente NEX.", dica: "Os campos de baixo mudam junto com a forma.",
          alvo: naJanela(function (j) { return $(memo.viu ? "#criacao-forma-nex" : "#criacao-forma-nivel", j); }),
          conferir: function () {
            var op = r().d.opcionais || {};
            if (memo.criada) return true;
            if (op.nexExperiencia || op.evolucaoPatentes) { memo.viu = true; return "Veja o que mudou nos campos e volte para Somente NEX."; }
            return !!memo.viu;
          },
          feitoTexto: "Mundano e Sobrevivente não têm patente: com eles, essa forma some da lista." }),
        etapa(0, { id: "conceito", titulo: "Conceito",
          texto: ["Neste exercício, use o perfil Agente e comece em NEX 10%: o personagem já nasce com uma escolha para resolver."],
          tarefa: "dê um nome, escolha NEX 10% e continue.", dica: "O NEX inicial fica depois do perfil.",
          alvo: naJanela(function (j) { return r().d.nome && r().d.nex >= 10 ? principal(j) : K.campo(r().d.nome ? "NEX inicial" : "Nome", j); }),
          antes: function () {
            if (r().etapa < 1) return null;
            if (r().d.perfil !== "agente") return "Esse perfil também existe, mas este exercício usa Agente. Volte ao Conceito para trocar.";
            return r().d.nex < 10 ? "Dá para criar com NEX 5%. Para a prática do fim, volte e escolha 10%." : null;
          },
          feitoTexto: "Começar adiantado só junta as escolhas. A Revisão lista todas." }),
        etapa(1, { id: "atributos", titulo: "Atributos",
          texto: ["Todos começam em 1. São 4 pontos para distribuir, até 3 em cada. Baixar um para 0 devolve 1 ponto.", fonte("OPRPG", "p. 14")],
          tarefa: "distribua os pontos pelo livro e continue.", dica: "A linha do alto diz quantos faltam.",
          alvo: naJanela(function (j) { return r().etapa === 1 && !fora(/^atributos?:/) ? principal(j) : $(".criacao-atributo", j); }),
          antes: function () { return r().etapa > 1 && fora(/^atributos?:/) ? "A mesa pode aceitar essa distribuição, e a ficha registra. Esta prática pede a do livro: volte uma etapa e ajuste." : null; },
          feitoTexto: "O atributo diz quantos d20 cada perícia rola." }),
        etapa(2, { id: "origem", titulo: "Origem",
          texto: ["A origem dá duas perícias e um poder. O que vem dela não precisa ser escolhido depois."],
          tarefa: "escolha uma origem e continue.", dica: "Dá para buscar por nome ou filtrar por livro.",
          alvo: naJanela(function (j) { return r().d.origem ? principal(j) : $(".criacao-opcao", j); }),
          feitoTexto: "As perícias da origem já entram treinadas." }),
        etapa(3, { id: "classe", titulo: "Classe",
          texto: ["A classe define PV, PE, Sanidade, proficiências e quantas perícias faltam escolher.", fonte("OPRPG", "p. 24, 28 e 32")],
          tarefa: "escolha uma classe e continue.", dica: "O combatente ainda pede uma perícia de cada par.",
          alvo: naJanela(function (j) {
            var par = $$(".faixa", j).filter(function (f) { return $('[aria-pressed="false"]', f) && !$('[aria-pressed="true"]', f); })[0];
            return !r().d.classe ? $(".criacao-opcao", j) : par ? $("button", par) : principal(j);
          }),
          feitoTexto: "A próxima etapa já desconta o que veio da origem e da classe." }),
        etapa(4, { id: "pericias", titulo: "Perícias",
          texto: ["O número de escolhas livres depende da classe e do Intelecto."],
          tarefa: "escolha as perícias que faltam e continue.", dica: "A linha do alto diz quantas faltam.",
          alvo: naJanela(function (j) { return r().etapa === 4 && !fora(/^pericias:livres/) ? principal(j) : $('.criacao-pericia:not([disabled]):not([aria-pressed="true"])', j); }),
          antes: function () { return r().etapa > 4 && fora(/^pericias:livres/) ? "Dá para criar assim, com a exceção registrada. Esta prática pede a quantidade do livro: volte uma etapa e ajuste." : null; },
          feitoTexto: "Falta só revisar." }),
        pratica({ id: "criar", titulo: "Revisar e criar", conteudo: botaoDaCriacao,
          texto: ["A Revisão mostra o resultado e o que ficou em aberto. Dá para resolver ali ou na ficha. Para praticar, deixe uma escolha em aberto."],
          tarefa: "confira o resumo e crie a ficha de exercício.", dica: "É o último botão da janela.",
          alvo: naJanela(principal),
          conferir: function () { return !!memo.criada; },
          feitoTexto: "Esta ficha existe só no tutorial. Em Personagens, o mesmo botão cria o personagem de verdade." }),
        pratica({ id: "pendencia", titulo: "Resolver o que ficou aberto",
          texto: ["As escolhas em aberto esperam na aba Progressão, cada uma com o seu botão."],
          tem: function () { return !!memo.criada; }, refazer: function () { memo.criada = true; },
          tarefa: "resolva uma escolha pendente.", dica: "Abra, escolha uma opção e confirme.",
          alvo: aba("progressao", function () { return rotulo("Escolher") || rotulo("Completar"); }, { janela: resolver }),
          conferir: function () { return !!memo.criada && (!memo.abertas || String(memo.abertas).split(" ").some(function (id) { return !pendente(id); })); },
          feitoTexto: "A escolha já entrou nos cálculos da ficha." }),
        fim(["Você passou pela criação inteira. Para valer, abra Personagens e toque em Novo personagem."]),
      ],
    };
  }

  /* =================================================================
     3. PROGRESSÃO E EVOLUÇÃO
     ================================================================= */

  function planos() { var p = apoio.planos; return (p && p.dados && p.dados.planos) || []; }

  /* A Ramificação lê e grava aqui, com as respostas do servidor. */
  var armazem = {
    lerPlanosEvolucao: function () {
      var p = apoio.planos || { rev: 0, dados: {} };
      return Promise.resolve({ ok: true, rev: p.rev, dados: U.copiar(p.dados) });
    },
    salvarPlanosEvolucao: function (id, rev, opId, dados) {
      apoio.planos = { rev: rev + 1, dados: U.copiar(dados) };
      apoioMudou();
      avisar("planos");
      return Promise.resolve({ ok: true, rev: rev + 1, dados: U.copiar(dados) });
    },
  };

  function progressao() {
    var pvAntes = 0;
    return {
      id: "progressao", roteiro: 1, minimo: 1, carregar: catalogos, preparar: davi,
      passos: [
        pratica({ id: "trilha", titulo: "Resolver uma pendência",
          texto: ["Davi chegou a NEX 10% e ainda não tem trilha. A ficha mostra o que cabe e explica o que não cabe.", fonte("OPRPG", "p. 24 e 26")],
          tarefa: "escolha a trilha de Davi.", dica: "Na aba Progressão, Escolher trilha. Depois, confirme.",
          alvo: aba("progressao", function () { return rotulo("Escolher trilha"); }, { janela: opcaoOuConfirmar(".escolha-cartao") }),
          conferir: function () { return !!ordem().trilha; },
          feitoTexto: "O poder da trilha já está em Habilidades. Se ele pedir um detalhe, aparece outra pendência." }),
        pratica({ id: "evoluir", titulo: "Subir de NEX",
          texto: ["Quem decide quando o NEX sobe é a mesa. Ao mudar o valor, a ficha recalcula os máximos e abre as escolhas da etapa."],
          tarefa: "suba o NEX para 15%.", dica: "É o primeiro campo da aba Progressão.",
          alvo: aba("progressao", function () { return $('[data-regiao="conteudo"] select'); }),
          aoEntrar: function () { pvAntes = contas().pv.total; },
          conferir: function () { return ordem().nex >= 15; },
          feitoTexto: function () { return (pvAntes && contas().pv.total > pvAntes ? "O máximo de PV foi de " + pvAntes + " para " + contas().pv.total + ". " : "") + "Abriu uma vaga de poder de classe."; } }),
        pratica({ id: "poder", titulo: "Escolher pela vaga",
          texto: ["A vaga é o jeito normal de ganhar um poder: confere requisitos e conta como a escolha daquela etapa."],
          tem: function () { return ordem().nex >= 15; },
          refazer: function (f) { f.ordem.nex = Math.max(15, f.ordem.nex); },
          tarefa: "escolha o poder de classe de NEX 15%.", dica: "Em Escolhas pendentes, Escolher poder.",
          alvo: aba("progressao", function () { return rotulo("Escolher poder"); }, { janela: opcaoOuConfirmar(".escolha-cartao") }),
          conferir: function () { return !pendente("d3.poderClasse"); },
          feitoTexto: "Para trocar depois, use Revisar em Escolhas feitas, no modo Edição." }),
        pratica({ id: "biblioteca", titulo: "Consultar a biblioteca", janelas: true,
          texto: ["A biblioteca serve para ler todos os poderes. Trazer um por ela faz valer sem ocupar vaga, como um presente da mesa."],
          tarefa: "no modo Edição, abra a biblioteca de habilidades.", dica: "Aba Habilidades, botão Da biblioteca.",
          alvo: aba("habilidades", function () { return botaoCom("Da biblioteca"); }, { modo: "edicao", janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && K.demo().aba() === "habilidades" && /biblioteca/i.test(d.titulo); },
          feitoTexto: "Ler não acrescenta nada. Feche quando terminar." }),
        pratica({ id: "extra", titulo: "Aquisição extra",
          texto: ["Recompensa da campanha, treinamento ou concessão do mestre entram como extra. Não gastam a vaga da etapa e ficam identificados."],
          tarefa: "registre um treino em perícia como aquisição extra.", dica: "Na Progressão, Adicionar aquisição extra → Treino em perícia.",
          alvo: aba("progressao", function () { return botaoCom("Adicionar aquisição extra"); }, { janela: function (j) {
            var t = botaoCom("Treino em perícia", j);
            return t && !t.classList.contains("r-botao--principal") ? t : botaoCom("Registrar extra", j);
          } }),
          conferir: function () { return (ordem().extras || []).length > 0; },
          feitoTexto: "Ela aparece em Aquisições extras, separada das escolhas de NEX." }),
        pratica({ id: "plano", titulo: "Planejar um futuro",
          texto: ["A Ramificação simula uma evolução sem mudar a ficha. Os planos deste exercício ficam só no tutorial."],
          tarefa: "crie um plano na Ramificação e salve.", dica: "Na Progressão, Planejar evolução. O botão Salvar planos fica no fim.",
          alvo: aba("progressao", function () { return botaoCom("Planejar evolução"); }, { janela: function (j) { return botaoCom("Salvar planos", j) || botaoCom("Criar", j); } }),
          conferir: function () { return planos().length > 0; },
          feitoTexto: function () { return "O plano foi salvo, e Davi continua em NEX " + ordem().nex + "%."; } }),
        pratica({ id: "decisao", titulo: "Decidir no plano",
          texto: ["As escolhas do plano são uma projeção. Elas só entram na ficha quando o plano está ativo e o NEX sobe de verdade."],
          tem: function () { return planos().length > 0; }, refazer: function () { armazem.salvarPlanosEvolucao("", 0, "", { planos: [global.RAMAOrdemRamificacao.novoPlano(ordem(), ficha().inventario, "Plano de exercício")] }); },
          tarefa: "defina uma escolha dentro do plano e salve.", dica: "Em Escolhas, use Escolher agora. Depois, Salvar planos.",
          alvo: aba("progressao", function () { return botaoCom("Planejar evolução"); }, { janela: function (j) {
            var mexeu = /não salvas/.test(j.textContent);
            return (mexeu && botaoCom("Salvar planos", j)) || opcaoOuConfirmar(".escolha-cartao")(j) || botaoCom("Escolher agora", j) || botaoCom("Salvar planos", j);
          } }),
          conferir: function () { return planos().some(function (p) { return Object.keys(p.decisoes || {}).length > 0; }); },
          feitoTexto: "Dá para duplicar o plano, trocar escolhas e comparar os dois." }),
        fim(["Pendência, vaga, extra e plano: quatro coisas diferentes, todas na aba Progressão."]),
      ],
    };
  }

  /* =================================================================
     4. OUTRAS FORMAS DE PROGRESSÃO
     ================================================================= */

  function formas() {
    function comum(classe, nome) {
      return personagem({ nome: nome, classe: classe, origem: "atleta", nex: 0, atributos: { agi: 2, "for": 2, int: 1, pre: 1, vig: 2 }, pericias: ["luta", "fortitude", "acrobacia", "atletismo"] });
    }
    function num(i) { return function () { return $$('[data-regiao="conteudo"] .r-entrada--numero')[i]; }; }
    return {
      id: "formas", roteiro: 1, minimo: 1, carregar: catalogos,
      preparar: function () { return davi(5, { ordem: { opcionais: { nexExperiencia: true }, nivel: 1, nivelDefinido: true } }); },
      cenarios: {
        patentes: { preparar: function () { return davi(5, { nome: "Lúcia Prado", ordem: { opcionais: { evolucaoPatentes: true } } }); } },
        mundano: { preparar: function () { return comum("mundano", "Téo Ramires"); } },
        sobrevivente: { preparar: function () { return comum("sobrevivente", "Bia Novaes"); } },
      },
      passos: [
        pratica({ id: "nivel", cenario: "", titulo: "Nível + NEX: experiência",
          texto: ["Nesta ficha, o nível manda na progressão e o NEX mede só o contato com o Outro Lado.", fonte("SAH", "p. 98")],
          tarefa: "suba Davi para o nível 2.", dica: "Na Progressão, Nível de experiência.",
          alvo: aba("progressao", num(0)), aoEntrar: function () { memo.nex = ordem().nex; },
          conferir: function () {
            if (ordem().nivel >= 2) return true;
            return ordem().nex !== memo.nex ? "Esse é o NEX por exposição. O nível fica no campo anterior." : null;
          },
          feitoTexto: function () { return "PV, PE e Sanidade subiram, e o NEX continuou em " + ordem().nex + "%."; } }),
        pratica({ id: "exposicao", cenario: "", titulo: "Nível + NEX: exposição",
          texto: ["A exposição conta para poderes paranormais e afinidade. Ela não dá nível."],
          tarefa: "aumente o NEX por exposição.", dica: "O campo fica depois do nível.",
          alvo: aba("progressao", num(1)), aoEntrar: function () { memo.nivel = ordem().nivel; memo.nex = ordem().nex; },
          conferir: function () {
            if (ordem().nex > memo.nex) return true;
            return ordem().nivel !== memo.nivel ? "Esse é o nível. A exposição fica no outro campo." : null;
          },
          feitoTexto: function () { return "Exposição " + ordem().nex + "%, e o nível continua " + ordem().nivel + "."; } }),
        pratica({ id: "patentes", cenario: "patentes", titulo: "Evolução por Patentes",
          texto: ["Agora a ficha é de Lúcia, que evolui pela patente na Ordem. PE e Sanidade viram pontos de determinação (PD).", fonte("SAH", "p. 108 e 109")],
          tarefa: "dê a Lúcia 20 pontos de prestígio.", dica: "Na Progressão, Pontos de prestígio.",
          alvo: aba("progressao", num(0)),
          conferir: function () { return ordem().prestigio >= 20 ? true : ordem().prestigio > 0 ? "Operador pede 20 PP." : null; },
          feitoTexto: "Lúcia virou Operador e os ganhos da patente entraram. Perder PP depois não rebaixa." }),
        pratica({ id: "mundano", cenario: "mundano", titulo: "Mundano",
          texto: ["Téo é uma pessoa comum, em NEX 0%, sem patente nem marcos. Ele só evolui virando agente, depois de um treinamento.", fonte("OPRPG", "p. 171 e 172")],
          tarefa: "treine Téo para ele virar agente.", dica: "O botão fica no alto da Progressão.",
          alvo: aba("progressao", chave("virar-agente"), { janela: opcaoOuConfirmar(".criacao-opcao") }),
          conferir: function () { return C().ehAgente(ordem().classe); },
          feitoTexto: "Téo agora tem classe e NEX 5%, e segue a progressão normal." }),
        pratica({ id: "sobrevivente", cenario: "sobrevivente", titulo: "Sobrevivente",
          texto: ["Bia sobrevive sem a Ordem. Ela evolui em estágios, de 1 a 5, e subir de estágio não dá NEX.", fonte("SAH", "p. 30 a 32")],
          tarefa: "suba Bia para o 2º estágio.", dica: "Na Progressão, Estágio.",
          alvo: aba("progressao", function () { return rotulo("Aumentar Estágio"); }),
          conferir: function () { return ordem().estagio >= 2; },
          feitoTexto: "O 2º estágio abriu a escolha de trilha de sobrevivente. As trilhas de agente são outras." }),
        fim(["Cada forma tem os próprios campos. Não converta um no outro: use o da sua mesa."]),
      ],
    };
  }

  /* =================================================================
     5. RITUAIS E EFEITOS
     ================================================================= */

  /* Íris já aprendeu os três rituais iniciais e tem a trilha. A vaga de
     ritual de NEX 10% fica aberta para a prática. */
  function iris(nex) {
    var f = personagem({ nome: "Íris Valente", nex: nex || 10, classe: "ocultista", origem: "academico", atributos: { agi: 1, "for": 1, int: 3, pre: 3, vig: 1 },
      pericias: ["ciencias", "investigacao", "ocultismo", "vontade", "luta", "percepcao", "medicina", "religiao", "intuicao", "reflexos"],
      itens: [["ex-punhal", "op.arma.punhal"], ["ex-faca", "op.arma.faca"]], ordem: { trilha: "conduite" } });
    var novos = [["ex-amaldicoar", "op.ritual.amaldicoar-arma", { escolha: "conhecimento" }], ["ex-olho", "op.ritual.terceiro-olho", {}], ["ex-decadencia", "op.ritual.decadencia", {}]].map(function (x) {
      var r = F.criarRitual(RT().paraFicha(catRituais[x[1]], x[2]).dados);
      r.id = x[0];
      return r;
    });
    E().confirmarAquisicao(f.ordem, f.rituais.itens, { tipo: "concessao", vaga: "d1.rituaisIniciais", rituais: novos.map(function (r) { return r.id; }), novos: novos },
      { rituais: f.rituais.itens, inventario: f.inventario });
    return f;
  }

  function rituais() {
    function efeito() { return ativos().filter(function (x) { return x.vinculo && x.modelo === "ritual:op.ritual.amaldicoar-arma"; })[0] || null; }
    function amaldicoar(f) {
      var id = "op.ritual.amaldicoar-arma";
      porEfeito(f, { modelo: "ritual:" + id, nome: "Amaldiçoar Arma", versao: "Normal", origem: { tipo: "ritual", nome: "Amaldiçoar Arma" },
        modificadores: EF().modificadoresDoRitual(id, "Normal", "Conhecimento"), vinculo: { tipo: "arma", item: "ex-punhal", nome: "Punhal" } });
    }
    function cartao(nome) { return function () { return $$('[data-regiao="conteudo"] details > summary').filter(function (s) { return s.textContent.indexOf(nome) === 0; })[0]; }; }
    function daMesa() { return ativos().some(function (x) { return (x.modificadores || []).some(function (m) { return /^defesa/.test(m.alvo) && m.tipo === "rolagem" && m.frequencia === "aplicar"; }); }); }
    return {
      id: "rituais", roteiro: 1, minimo: 1, carregar: catalogos, preparar: function () { return iris(); },
      passos: [
        pratica({ id: "consultar", titulo: "Ler um ritual",
          texto: ["Íris é ocultista e já aprendeu três rituais. O cartão traz elemento, círculo, execução, alcance, alvo, duração, versões e custo.", fonte("OPRPG", "p. 117 a 124")],
          tarefa: "abra o cartão de Amaldiçoar Arma.", dica: "Na aba Rituais, toque no nome.",
          alvo: aba("rituais", cartao("Amaldiçoar Arma")),
          conferir: function () {},
          escutar: function (api) { return K.ouvirAbertura("rituais", function (d) { return /^Amaldiçoar Arma/.test(d.textContent); }, function () { if (!api.jaFeito()) { api.feito(); api.redesenhar(); } }); },
          feitoTexto: "Discente e Verdadeiro pedem círculos que Íris ainda não alcança." }),
        pratica({ id: "aprender", titulo: "Aprender por uma vaga",
          texto: ["Um ritual pode estar na ficha só como registro, para consulta. Aprender é ocupar a vaga que o NEX deu.", fonte("OPRPG", "p. 32")],
          tarefa: "aprenda o ritual de ocultista de NEX 10%.", dica: "Na Progressão, Escolher rituais. Selecione um e confirme.",
          alvo: aba("progressao", function () { return rotulo("Escolher rituais"); }, { janela: function (j) { var p = principal(j); return p && !p.disabled ? p : $('.bib-item__selecionar[aria-label="Selecionar Cicatrização"]', j) || $(".bib-item__selecionar", j); } }),
          conferir: function () { return !pendente("d2.ritualClasse"); },
          feitoTexto: "No cartão dele, Aprendizado mostra a vaga que ocupa." }),
        pratica({ id: "expressao", titulo: "Rolar a expressão do ritual",
          texto: ["O botão de dano do cartão só rola os dados. Não gasta PE nem aplica nada."],
          tarefa: "role o dano que aparece em Amaldiçoar Arma.", dica: "É o dado no próprio cartão do ritual.",
          alvo: aba("rituais", function () { return rotulo("Rolar dano de Amaldiçoar Arma"); }),
          conferir: function (d) { return d.tipo === "rolagem" && d.aba === "rituais"; },
          feitoTexto: function () { return "Só a rolagem: Íris continua com " + contas().atual.pe + " PE."; } }),
        pratica({ id: "usar", titulo: "Usar ritual",
          texto: ["Usar ritual confere versão e custo, gasta os PE e registra o efeito onde você indicar. Alcance, resistência e o resto da cena continuam com a mesa."],
          tarefa: "use Amaldiçoar Arma no Punhal.", dica: "Na janela, escolha o Punhal em Arma ou munição.",
          alvo: aba("rituais", chave("usar-ex-amaldicoar"), { janela: function (j) {
            var arma = $$("select", j).filter(function (s) { return !s.value && $('option[value="ex-punhal"]', s); })[0];
            return arma || foco("usar-ritual-confirmar", j);
          } }),
          conferir: function () {
            var e = efeito();
            if (e) return e.vinculo.item ? true : "O efeito está na ficha, mas sem arma. Em Condições e efeitos, use Editar e escolha uma.";
            return contas().atual.pe < contas().pe.total ? "Os PE foram gastos, sem efeito em nenhuma arma. Use de novo e escolha o Punhal." : null;
          },
          feitoTexto: function () { var e = efeito(); return "Gastou PE e ligou o efeito a uma arma só" + (e ? ": " + e.vinculo.nome : "") + "."; } }),
        pratica({ id: "comparar", titulo: "Só a arma escolhida",
          texto: ["O +1d6 é rolado de novo a cada dano e não multiplica no crítico."],
          tem: function () { return !!efeito() || !!memo.comparou; },
          refazer: function (f) { memo.um = memo.outro = false; amaldicoar(f); },
          tarefa: "role o dano das duas armas, Punhal e Faca.", dica: "Compare as parcelas nos dois resultados.",
          alvo: aba("inventario", function () { return rotulo("Rolar dano de " + (memo.um ? "Faca" : "Punhal")); }),
          conferir: function (d) {
            if (memo.comparou) return true;
            if (d.tipo !== "rolagem" || !d.resultado || d.resultado.tipo !== "dano") return null;
            var tem = (d.resultado.parcelas || []).some(function (p) { return /Amaldiçoar/.test(p.rotulo); });
            if (tem) memo.um = true; else memo.outro = true;
            if (memo.um && memo.outro) { memo.comparou = true; return true; }
            return tem ? "Esta tem a parcela do ritual. Agora a outra." : "Esta saiu sem o ritual. Agora a amaldiçoada.";
          },
          feitoTexto: "Só o alvo do ritual tem a parcela a mais." }),
        pratica({ id: "encerrar", titulo: "Encerrar o efeito",
          texto: ["O efeito dura a cena. Encerrar tira a parcela e não toca no dano da arma."],
          tem: function () { return !!efeito() || !!memo.fechou; }, refazer: amaldicoar,
          tarefa: "encerre Amaldiçoar Arma.", dica: "Na Geral, em Condições e efeitos.",
          alvo: aba("geral", function () { return botaoCom("Encerrar"); }),
          aoEntrar: function () { memo.valia = !!efeito(); },
          conferir: function () { if (memo.valia && !efeito()) memo.fechou = true; return !!memo.fechou; },
          feitoTexto: "O Punhal voltou ao dano de antes." }),
        pratica({ id: "umavez", titulo: "Rolado uma vez só",
          texto: ["Alguns efeitos sorteiam ao aplicar e guardam o resultado até acabar. Os de uso, como Amaldiçoar Arma, rolam de novo a cada vez."],
          tarefa: "crie um efeito da mesa que soma 1d6 na Defesa, rolado uma vez ao aplicar.",
          dica: "+ Adicionar condição → Efeito da mesa → Criar efeito. Dê um nome, toque em + Modificador e escolha Defesa e Rolagem.",
          alvo: aba("geral", chave("efeitos-adicionar"), { janela: function (j) {
            return botaoCom("Criar efeito", j) || ($("select[aria-label^='Modificador 1']", j) ? foco("efeitos-aplicar", j) : botaoCom("+ Modificador", j)) || foco("efeitos-aba-personalizado", j);
          } }),
          conferir: function () { return daMesa() || (ativos().length ? "O efeito entrou. Falta um modificador na Defesa, do tipo Rolagem, com “Uma vez, ao aplicar”." : null); },
          feitoTexto: function () { return "A Defesa é " + contas().defesa.total + " e fica assim até o efeito acabar, mesmo se você sair e voltar."; } }),
        { id: "dinamico", titulo: "O elemento de Amaldiçoar Arma",
          texto: ["Pelo livro, o elemento é escolhido ao aprender. A ficha chama isso de Fixo.", fonte("OPRPG", "p. 124"),
            "Algumas mesas escolhem a cada uso. É regra de mesa, não do livro: aba Regras, Amaldiçoar Arma: elemento, opção Dinâmico."] },
        fim(["Registrar, aprender, rolar e usar são ações diferentes. Nem toda consequência de um ritual é automática: confira o texto dele."]),
      ],
    };
  }

  /* =================================================================
     6. SUPLEMENTOS, REGRAS E EXCEÇÕES
     ================================================================= */

  function regras() {
    var SAH = "ordem.sah";
    function comSah() { return (ficha().suplementos || []).indexOf(SAH) >= 0; }
    function regra(k) { return !!(ordem().opcionais && ordem().opcionais[k]); }
    function anos() { return (ordem().idade && ordem().idade.anos) || 0; }
    function registros() { return ficha().registrosDoSistema || []; }
    function grau() { return R().grauDaPericia(ordem(), "reflexos"); }
    return {
      id: "regras", roteiro: 1, minimo: 1, carregar: catalogos,
      preparar: function () { var f = davi(); f.suplementos = []; return f; },
      cenarios: { grau: { preparar: function () { return davi(35); } } },
      passos: [
        pratica({ id: "suplemento", cenario: "", titulo: "Ligar um suplemento",
          texto: ["Esta ficha começa só com o livro básico. Ligar um suplemento libera o conteúdo dele para novas escolhas."],
          tarefa: "ative Sobrevivendo ao Horror e salve.", dica: "Opções da ficha (⋯) → Suplementos…",
          alvo: caminho({ alvo: function () { return $$(".r-menu__item").filter(function (b) { return b.offsetParent && b.textContent.indexOf("Suplementos") === 0; })[0] || rotulo("Opções da ficha"); }, janela: function (j) {
            return $$(".suplemento__switch", j).some(function (b) { return b.getAttribute("aria-checked") === "true" || /^Ativado/.test(b.textContent); }) ? principal(j) : $(".suplemento__switch", j);
          } }),
          conferir: function () { return comSah(); },
          feitoTexto: "O conteúdo está disponível. Nenhuma regra opcional foi ligada por isso." }),
        pratica({ id: "opcional", cenario: "", titulo: "Ligar uma regra opcional",
          texto: ["Cada regra opcional tem a própria chave na aba Regras.", fonte("SAH", "p. 104")],
          tem: function () { return comSah() || regra("semSanidade"); },
          refazer: function (f) { f.suplementos = [SAH]; },
          tarefa: "ligue Jogando sem Sanidade.", dica: "Há busca no alto da aba Regras.",
          alvo: aba("regras", chave("regra:semSanidade")),
          conferir: function () { return regra("semSanidade"); },
          feitoTexto: "PE e Sanidade viraram PD nesta ficha. Desligar traz os dois de volta." }),
        pratica({ id: "idade", cenario: "", titulo: "Idade informativa",
          texto: ["A idade pode ser só um dado do personagem. Sem a regra ligada, ela não muda nenhum número."],
          tarefa: "escreva 70 anos na idade de Davi, sem ligar a regra.", dica: "Na aba Regras, abaixo de Personagens de Idade Variada.",
          alvo: aba("regras", function () { return K.campo("Idade"); }),
          conferir: function () {
            if (!anos()) return null;
            return regra("idadeVariada") ? "A regra está ligada. Desligue para ver a idade só como informação." : true;
          },
          feitoTexto: function () { return "Defesa " + contas().defesa.total + " e " + contas().pv.total + " PV: nada mudou."; } }),
        pratica({ id: "idade-regra", cenario: "", titulo: "Regras de idade",
          texto: ["Ligada, a regra aplica a faixa da idade. Vale para agentes em Somente NEX ou Nível + NEX. Nos outros casos a idade continua informativa.", fonte("OPRPG", "p. 172 a 174")],
          tem: function () { return !!anos(); },
          refazer: function (f) { f.ordem.idade = Object.assign(f.ordem.idade || {}, { anos: 70 }); },
          tarefa: "ligue Personagens de Idade Variada.", dica: "A chave fica no cartão da regra.",
          alvo: aba("regras", chave("regra:idadeVariada"), { janela: principal }),
          conferir: function () { return regra("idadeVariada"); },
          feitoTexto: "As decisões da faixa aparecem na Progressão, e quem escolhe é você." }),
        pratica({ id: "excecao", cenario: "", titulo: "Aceitar uma exceção",
          texto: ["A mesa pode permitir algo fora do livro. A ficha mostra a diferença, deixa confirmar e registra. Não é erro."],
          tarefa: "acrescente uma perícia a mais nas Perícias da criação e confirme.", dica: "Modo Edição, Progressão, Escolhas feitas → Revisar.",
          alvo: aba("progressao", function () { return rotulo("Revisar: Perícias"); }, { modo: "edicao", janela: function (j) { return $$('[id^="rv-livres-"]', j).length > 2 ? principal(j) : $("#revisao-livres", j) || principal(j); } }),
          conferir: function () { return registros().some(function (r) { return (r.divergencias || []).length; }); },
          feitoTexto: "A escolha vale nos cálculos e não trava a evolução." }),
        pratica({ id: "registro", cenario: "", titulo: "Ver o registro",
          texto: ["O histórico guarda o esperado, o escolhido e o motivo. Ninguém edita nem apaga. Numa ficha de verdade, ele é assinado ao gravar."],
          tem: function () { return registros().length > 0; },
          refazer: function (f) {
            global.RAMARegistros.acrescentar(f, { tipo: "revisao", titulo: "Registro de exemplo", etapa: "Criação",
              mudancas: [{ alvo: "exemplo", rotulo: "Perícias da criação", de: "2 escolhas livres", para: "3 escolhas livres" }] });
          },
          tarefa: "abra o registro em Anotações → Registros do sistema.", dica: "O histórico fica no fim da aba Anotações.",
          alvo: aba("anotacoes", function () { return $("[data-registro] > summary"); }),
          conferir: function () {},
          escutar: function (api) { return K.ouvirAbertura("anotacoes", function (d) { return !!d.dataset.registro; }, function () { if (!api.jaFeito()) { api.feito(); api.redesenhar(); } }); },
          feitoTexto: "“Situação atual” mostra o que está fora das regras agora." }),
        pratica({ id: "grau", cenario: "grau", titulo: "Mudar um treinamento à mão",
          texto: ["Agora Davi está em NEX 35%. As outras escolhas em aberto podem esperar."],
          tarefa: "no modo Edição, mude Reflexos para Treinado e confirme.", dica: "Na aba Perícias, troque o grau e use Revisar e confirmar.",
          alvo: aba("pericias", function () { return botaoCom("Revisar e confirmar") || foco("grau-reflexos"); }, { modo: "edicao", janela: principal }),
          conferir: function () { return grau() !== "destreinado"; },
          feitoTexto: "Ficou registrado, e a perícia não foi congelada." }),
        pratica({ id: "aumento", cenario: "grau", titulo: "Evoluir depois da mudança",
          texto: ["O aumento de treinamento de NEX 35% parte do grau que está na ficha.", fonte("OPRPG", "p. 26")],
          tem: function () { return grau() !== "destreinado"; }, refazer: function (f) { f.ordem.pericias.reflexos = "treinado"; },
          tarefa: "suba Reflexos e mais duas perícias com o aumento de NEX 35%.", dica: "Na Progressão, na pendência de grau de treinamento.",
          alvo: aba("progressao", function () { return $$('[data-regiao="conteudo"] button').filter(function (b) { return /NEX 35%/.test(b.getAttribute("aria-label") || ""); })[0]; }, { janela: function (j) {
            var r = $('.criacao-pericia[aria-label^="Reflexos"]', j), p = principal(j);
            return p && !p.disabled && !/mesmo assim/.test(p.textContent) ? p : r && r.getAttribute("aria-pressed") !== "true" ? r : $('.criacao-pericia[aria-pressed="false"]:not(.criacao-pericia--fora)', j);
          } }),
          conferir: function () { return grau() === "veterano" || grau() === "expert"; },
          feitoTexto: "Reflexos foi de Treinado a Veterano pelas regras." }),
        fim(["Suplemento libera conteúdo. Regra opcional muda a ficha. Exceção fica registrada."]),
      ],
    };
  }

  /* =================================================================
     7. INVENTÁRIO EM GRADE
     ================================================================= */

  function grade() {
    var antes = "", girando = false;
    function ondeEsta(id) { var l = lugar(por(itens(), id)); return l.local ? [l.local, l.recipiente, l.x, l.y].join(" ") : ""; }
    function lugar(i) { return (i && i.ordem && i.ordem.grade && (i.ordem.grade.unidades || [])[0]) || {}; }
    function forma() { var l = lugar(por(itens(), "ex-protecao")); return l.forma ? JSON.stringify(l.forma) : ""; }
    function celula(nome) { return function () { return $$(".inv-cel").filter(function (c) { return (c.getAttribute("aria-label") || "").indexOf(nome) === 0; })[0]; }; }
    function espaco(nome) { return function () { return rotulo(nome); }; }
    function livreEm(nome) { return function () { return $('.inv-recipiente[aria-label="' + nome + '"] .inv-cel--livre'); }; }
    /* Primeiro a peça; com ela na mão, o destino. */
    function levar(nome, destino) { return aba("inventario", function () { return botaoCom("Aplicar aqui") && destino() ? destino() : celula(nome)(); }); }
    return {
      id: "grade", roteiro: 1, minimo: 1, carregar: catalogos,
      preparar: function () {
        return davi(10, { ordem: { opcionais: { inventarioGrade: true } }, itens: [["ex-machete", "op.arma.machete"], ["ex-corda", "op.geral.corda"],
          ["ex-protecao", "op.protecao.leve"], ["ex-mochila", "op.geral.mochila-militar"], ["ex-arpeu", "op.geral.arpeu"]] });
      },
      passos: [
        pratica({ id: "mover", titulo: "Mudar de lugar",
          texto: ["Cada item ocupa células, uma por espaço. No computador, arraste. No celular, toque na peça e depois no destino.", fonte("EXTRA", "")],
          tarefa: "leve a Corda para outra célula livre.", dica: "Toque na Corda e depois na célula.",
          alvo: levar("Corda", livreEm("Inventário")),
          /* A ficha acomoda os itens ao abrir a grade: só conta daí em diante. */
          conferir: function () {
            if (!memo.corda) { memo.corda = ondeEsta("ex-corda"); return null; }
            return ondeEsta("ex-corda") !== memo.corda;
          },
          feitoTexto: "Organizar não muda a carga." }),
        pratica({ id: "girar", titulo: "Girar uma peça",
          texto: ["Peças de dois espaços ou mais podem girar para caber. No computador, a tecla R também gira."],
          tem: function () { return lugar(por(itens(), "ex-protecao")).local !== "corpo" || !!memo.girou; },
          refazer: function (f) { var d = por(f.inventario.itens, "ex-protecao").ordem; d.emUso = false; d.grade = null; },
          tarefa: "gire a Proteção leve e aplique.", dica: "Toque na peça, depois em Girar e em Aplicar aqui.",
          alvo: levar("Proteção leve", function () { return botaoCom(girando ? "Aplicar aqui" : "Girar"); }), aoEntrar: function () { antes = forma(); girando = false; },
          escutar: function () { return aoClicar("button", function (b) { if (/^Girar/.test(b.textContent)) girando = !girando; }); },
          conferir: function () { if (!antes) antes = forma(); else if (forma() !== antes) memo.girou = true; return !!memo.girou; },
          feitoTexto: "A forma fica guardada com o item." }),
        pratica({ id: "mochila", titulo: "Outro recipiente",
          texto: ["A mochila é uma grade própria, separada da principal."],
          tarefa: "guarde um item na grade da mochila.", dica: "Toque na peça e depois numa célula da mochila.",
          alvo: levar("Corda", livreEm("Mochila militar")),
          conferir: function () { return itens().some(function (i) { return lugar(i).local === "grade" && lugar(i).recipiente && lugar(i).recipiente !== "principal"; }); },
          feitoTexto: "Se a mochila sair do inventário, a ficha avisa o que ficou sem lugar." }),
        pratica({ id: "vestir", titulo: "Vestir",
          texto: ["Guardar não é vestir: a proteção só soma na Defesa no corpo."],
          tem: function () { return !!por(itens(), "ex-protecao"); },
          tarefa: "vista a Proteção leve no Peitoral.", dica: "Toque na peça e depois em Peitoral.",
          alvo: levar("Proteção leve", espaco("Peitoral")),
          conferir: function () { return lugar(por(itens(), "ex-protecao")).local === "corpo"; },
          feitoTexto: function () { return "Defesa " + contas().defesa.total + ", com a proteção em uso."; } }),
        pratica({ id: "segurar", titulo: "Segurar",
          texto: ["Nas mãos fica o que o personagem está empunhando. Armas de duas mãos ocupam as duas."],
          tem: function () { return !!por(itens(), "ex-machete"); },
          tarefa: "coloque a Machete numa das mãos.", dica: "Toque na peça e depois em Mão direita.",
          alvo: levar("Machete", espaco("Mão direita")),
          conferir: function () { return /^mao/.test(lugar(por(itens(), "ex-machete")).slot || ""); },
          feitoTexto: "Para guardar de novo, leve a peça de volta para a grade." }),
        fim(["A grade é uma regra opcional. Desligar volta à lista e guarda as posições."]),
      ],
    };
  }

  /* =================================================================
     8. ALIADOS
     ================================================================= */

  function aliados() {
    function boris() { return por(ficha().aliados, "ex-boris"); }
    function comBoris() {
      var f = davi(), c = global.RAMAOrdemCompanheiro;
      f.aliados.push({ id: "ex-boris", tipo: "companheiro", origemId: null, imagem: "", companheiro: c.normalizar({ nome: "Bóris", especie: "cão", porteInicial: "medio", portePlanejado: "medio",
        distribuicao: { agi: 1, int: 1 }, origem: "longaData", especializacao: "predador", escolhas: { "esp.pericias": ["luta", "sentidos", "sobrevivencia", "atletismo", "reflexos"] } }) });
      return f;
    }
    return {
      id: "aliados", roteiro: 1, minimo: 1, carregar: catalogos, preparar: comBoris,
      passos: [
        { id: "diferenca", titulo: "Dois tipos de aliado",
          texto: [],
          conteudo: function () {
            return el("div", {}, [lista([["Convencional", "uma criatura com os números que você escrever"], ["Companheiro", "um animal com regras próprias: porte, Elo e evolução"]]), fonte("MELHOR_AMIGO", "")]);
          } },
        pratica({ id: "abrir", titulo: "Abrir o companheiro", janelas: true,
          texto: ["Bóris é o companheiro de Davi. A ficha dele abre por cima da sua."],
          tem: function () { return !!boris(); },
          tarefa: "abra a ficha de Bóris.", dica: "Na aba Aliados, Abrir ficha.",
          alvo: aba("aliados", function () { return botaoCom("Abrir ficha"); }, { janela: function () { return null; } }),
          conferir: function (d) { return d.tipo === "janela" && d.titulo === "Bóris"; },
          feitoTexto: "PV, PE e Coragem são dele, não de Davi." }),
        pratica({ id: "jogar", titulo: "Jogar com o companheiro",
          texto: ["Recursos, testes e ataques funcionam na ficha dele. O Elo muda com o que acontece na história."],
          tem: function () { return !!boris(); },
          tarefa: "role uma perícia de Bóris.", dica: "Na ficha dele, em Perícias.",
          alvo: aba("aliados", function () { return botaoCom("Abrir ficha"); }, { janela: function (j) { return $(".comp-pericia__rolar", j); } }),
          conferir: function (d) { return d.tipo === "rolagem" && /^Bóris/.test(d.nome); },
          feitoTexto: "Subir o NEX dele e escolher poderes pede o modo Edição." }),
        pratica({ id: "convencional", titulo: "Criar um aliado convencional",
          texto: ["Serve para qualquer ajudante. Nome e status já bastam. O vínculo não aplica regra automática. Uma imagem, se você puser, não fica no exercício."],
          tarefa: "no modo Edição, crie um aliado convencional.", dica: "Criar aliado → Aliado convencional. Dê um nome e use Criar.",
          alvo: aba("aliados", function () { return botaoCom("Criar aliado"); }, { modo: "edicao", janela: function (j) { return $(".criacao-opcao", j) || principal(j); } }),
          conferir: function () { return ficha().aliados.some(function (a) { return a.criatura; }); },
          feitoTexto: "O cartão novo tem ficha própria, mais simples que a de Bóris." }),
        fim(["Companheiro animal é de um suplemento de fã. Combine com a mesa antes de usar."]),
      ],
    };
  }

  /* =================================================================
     9. PARTICULARIDADES DAS CLASSES
     ================================================================= */

  function classes() {
    function sofia() {
      return personagem({ nome: "Sofia Lins", nex: 10, classe: "especialista", origem: "policial", atributos: { agi: 2, "for": 1, int: 3, pre: 2, vig: 1 }, ordem: { trilha: "infiltrador" },
        pericias: ["percepcao", "pontaria", "crime", "furtividade", "investigacao", "tecnologia", "reflexos", "enganacao", "acrobacia", "intuicao", "diplomacia", "medicina"] });
    }
    function favorita() { return davi(10, { ordem: { trilha: "aniquilador" } }); }
    return {
      id: "classes", roteiro: 1, minimo: 1, carregar: catalogos, preparar: favorita,
      cenarios: { especialista: { preparar: sofia }, ocultista: { preparar: function () { return iris(); } } },
      passos: [
        pratica({ id: "combatente", cenario: "", titulo: "Combatente: um poder com escolha",
          texto: ["Davi é Aniquilador. A Favorita pede uma arma, e a categoria dela cai em I.", fonte("OPRPG", "p. 26")],
          tarefa: "complete A Favorita com uma arma.", dica: "Na Progressão, Completar. Escreva a arma e marque a do inventário.",
          alvo: aba("progressao", function () { return rotulo("Completar: A Favorita"); }, { janela: resolver }),
          conferir: function () { return !pendente("b.aFavorita"); },
          feitoTexto: "A categoria menor já conta nos limites da patente, no Inventário." }),
        pratica({ id: "especialista", cenario: "especialista", titulo: "Especialista: Perito",
          texto: ["Agora a ficha é de Sofia. Perito vale para duas perícias treinadas, menos Luta e Pontaria.", fonte("OPRPG", "p. 28")],
          tarefa: "escolha as duas perícias de Perito.", dica: "Na Progressão, Escolher perícias.",
          alvo: aba("progressao", function () { return $$('[data-regiao="conteudo"] button').filter(function (b) { return /Perito/.test(b.getAttribute("aria-label") || ""); })[0]; },
            { janela: function (j) { return $$('.criacao-pericia[aria-pressed="true"]', j).length >= 2 ? principal(j) : $(".criacao-pericia:not(.criacao-pericia--fora):not([aria-pressed='true'])", j); } }),
          conferir: function () { return !pendente("d1.perito"); },
          feitoTexto: "A ficha guarda a escolha. No teste, gastar os PE e somar o dado de Perito fica com você." }),
        pratica({ id: "ocultista", cenario: "ocultista", titulo: "Ocultista: círculos",
          texto: ["Íris conjura até o círculo que o NEX permite. O 2º círculo abre em NEX 25%.", fonte("OPRPG", "p. 32")],
          tarefa: "suba Íris para NEX 25%.", dica: "É o primeiro campo da Progressão.",
          alvo: aba("progressao", function () { return $('[data-regiao="conteudo"] select'); }),
          conferir: function () { return ordem().nex >= 25; },
          feitoTexto: "As vagas de ritual novas aceitam 2º círculo, e as versões Discente ficam ao alcance." }),
        fim(["Cada trilha e poder tem o próprio texto em Habilidades. O selo diz o que a ficha faz por você."]),
      ],
    };
  }

  function ativos() { return (ordem().condicoes.efeitos || []).filter(function (x) { return EF().ativa(x); }); }

  /* =================================================================
     O CURSO
     ================================================================= */

  function capitulos() { return [sessao(), criacao(), progressao(), formas(), rituais(), regras(), grade(), aliados(), classes()]; }

  var PARTES = ["schemaVersion", "nome", "classe", "origem", "ordem", "habilidades", "rituais", "inventario", "anotacoes", "aliados", "suplementos", "registrosDoSistema"];

  /* Traz de volta os itens, rituais e aliados preparados que sumiram. */
  function repor(cap, passo, cenario) {
    var f = ficha(), base = F.normalizarFicha(cenario.preparar());
    function completar(aqui, la) { la.forEach(function (x) { if (!por(aqui, x.id)) aqui.push(x); }); }
    completar(f.inventario.itens, base.inventario.itens);
    completar(f.rituais.itens, base.rituais.itens);
    completar(f.aliados, base.aliados);
    if (passo && passo.refazer) passo.refazer(f);
  }

  var curso = K.criar({
    id: "ordem", nome: "Ordem Paranormal", partes: PARTES, capitulos: capitulos, repor: repor,
    texto: "Comece por Usar a ficha em sessão. Os complementares são opcionais e podem ser feitos em qualquer ordem.",
    usarMemo: function (m) { memo = m; },
    apoio: {
      ler: function () { return apoio; },
      abrir: function (dados, mudou) {
        apoio = U.copiar(dados);
        apoioMudou = mudou;
        if (global.RAMAFichaRamificacao) global.RAMAFichaRamificacao.usarArmazem(armazem);
      },
    },
  });

  global.RAMATutorialOrdem = { iniciar: curso.iniciar, capitulos: capitulos, recorte: curso.recorte, repor: repor };
})(typeof window !== "undefined" ? window : globalThis);
