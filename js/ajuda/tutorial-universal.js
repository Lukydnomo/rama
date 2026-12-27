/* =====================================================================
   R.A.M.A. — o tutorial da ficha Universal
   ---------------------------------------------------------------------
   Um capítulo essencial, sem fórmula nem bloco, e quatro avançados
   opcionais, sobre o motor de js/ajuda/curso.js. Cada capítulo tem a própria ficha de exercício, o próprio
   avanço e a própria conclusão; os nomes e textos da lista moram em
   js/ajuda/artigos.js (CAPITULOS), porque a Ajuda também os mostra.

   Os ids das etapas e dos objetos preparados (os "ex-…") são a identidade
   do que fica guardado: mudar texto, ordem ou dica não mexe em nada;
   trocar um id faz a etapa voltar a ser pendente. `roteiro` só sobe quando
   a ficha de exercício antiga deixa de servir (`minimo`).

   A PREPARAÇÃO acontece uma vez por tentativa, ao montar a ficha do
   capítulo, e nunca executa a tarefa. Retomar traz de volta a ficha como
   a pessoa deixou, com os mesmos ids.

   O QUE CONTA COMO FEITO é o estado da ficha ou a rolagem pedida
   (`conferir`), por qualquer caminho da interface:
     true                feito
     "texto"             caminho certo, falta algo
     { corrigir: "…" }   tentativa que não era isso
     nada                ainda não mexeu
   Prévias e explicações leem a composição (RAMATestes.compor), que não
   sorteia nada.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var F = global.RAMAFicha;
  var T = global.RAMATestes;
  var el = U.el;
  var K = global.RAMACurso;
  var demo = K.demo, edicao = K.edicao, por = K.por, $ = K.$, $$ = K.$$, janela = K.janela, botaoCom = K.botaoCom, campo = K.campo,
    foco = K.foco, lista = K.lista, guias = K.guias, fim = K.fim, ouvirAbertura = K.ouvirAbertura;

  /* =================================================================
     O RASCUNHO DAS JANELAS
     -----------------------------------------------------------------
     Uma janela de edição só chega à ficha em Aplicar (ficha-edicao.js).
     Para apontar o próximo controle e dizer o que falta, o roteiro lê o
     rascunho; para dar a etapa como feita, a ficha. A exceção é a etapa
     com `noRascunho`: o que se aprende nela acontece na própria janela.
     ================================================================= */

  var lendoRascunho = false;
  function rascunho() { var E = global.RAMAEdicaoUniversal; return (E && E.rascunhoAtual()) || null; }
  function ficha() { return (lendoRascunho && rascunho()) || K.ficha(); }
  function noRascunho(fn) {
    var antes = lendoRascunho;
    lendoRascunho = true;
    try { return fn(); } finally { lendoRascunho = antes; }
  }
  /* A conferência sobre o rascunho, sem deixar anotação: cancelada a
     janela, nada daquilo aconteceu. */
  function ensaiar(p, d) {
    if (!p.conferir || !rascunho()) return null;
    var antes = JSON.parse(JSON.stringify(memo));
    try { return noRascunho(function () { return p.conferir(d || { tipo: "rascunho" }, { redesenhar: function () {}, jaFeito: function () { return false; } }); }); }
    finally { Object.keys(memo).forEach(function (k) { delete memo[k]; }); Object.assign(memo, antes); }
  }
  function botaoDeConfirmar(j) { return botaoCom("Concluir", j) || botaoCom("Aplicar", j) || botaoCom("Criar", j); }

  function pericia(id) { return por(ficha().pericias, id); }
  function atributo(id) { return por(ficha().atributos, id); }
  function itens() { return (ficha().inventario || {}).itens || []; }
  function sinal(n) { return U.comSinal(n); }

  /* As anotações curtas do roteiro: ids do que a pessoa criou e etapas
     intermediárias. Guardadas junto com o exercício. */
  var memo = {};

  /* =================================================================
     ONDE ESTÁ O CONTROLE
     ================================================================= */

  function painel(titulo) {
    return $$('[data-regiao="bloco"] .r-painel').filter(function (p) { return p.textContent.indexOf(titulo) === 0; })[0] || $('[data-regiao="bloco"]');
  }
  /* Sem mais nada a fazer na janela, a saída que guarda vem antes de
     Cancelar: a pessoa pode ter escrito parte da tarefa ali. */
  function caminho(o) {
    return K.caminho(Object.assign({}, o, { janela: function (j) {
      var E = global.RAMAEdicaoUniversal;
      return (o.janela && o.janela(j)) || botaoCom("Concluir", j) || (E && E.temRascunho() && j.dataset.editor ? botaoDeConfirmar(j) : null);
    } }));
  }
  /* O botão Editar de um componente e, na janela dele, o controle que
     falta. `dentro` devolve nada quando só resta aplicar. */
  function editor(tipo, id, dentro, fora) {
    var chave = "editar-" + tipo + "-" + id;
    return caminho({
      modo: "edicao", aba: tipo === "pericia" ? "pericias" : "",
      janela: function (j) { return j.dataset.editor === chave ? (dentro && dentro(j)) || botaoCom("Aplicar", j) : null; },
      alvo: function () { return (fora && fora()) || foco(chave) || painel(tipo === "status" ? "Status" : "Atributos"); },
    });
  }
  function daPericia(id, dentro, fora) { return editor("pericia", id, dentro, fora); }
  /* O número ao lado do nome, ou o mesmo campo na janela aberta. */
  function bonusRapido(id) { return daPericia(id, function (j) { return foco("pe-bonus", j); }, function () { return foco("bonus-pericia-" + id); }); }
  function botaoDeRolar(id) {
    return function () {
      var p = pericia(id);
      return p ? $$(".pericia").filter(function (b) { return (b.getAttribute("aria-label") || "").indexOf("Rolar " + T.rotulo(ficha(), p) + ",") === 0; })[0] : null;
    };
  }

  /* A janela Avançado… de uma perícia, e um controle dentro dela. Aberta
     em outra perícia, o caminho é fechar e ir à certa (menos quando
     `qualquer` serve, como para editar um padrão). */
  function avancado(id, dentro, qualquer) {
    return caminho({
      modo: "edicao", aba: "pericias",
      janela: function (j) {
        var t = ($("h2", j) || j).textContent, p = pericia(id);
        if (j.dataset.editor) return j.dataset.editor === "editar-pericia-" + id || (qualquer && j.dataset.editor.indexOf("editar-pericia-") === 0) ? foco("ed-regras", j) : null;
        return !qualquer && p && t.indexOf("Avançado · ") === 0 && t !== "Avançado · " + T.rotulo(ficha(), p) ? null : dentro(j);
      },
      alvo: function () { return foco("editar-pericia-" + id); },
    });
  }

  /* =================================================================
     UMA PRÁTICA
     ================================================================= */

  /* O que a etapa usa: objetos preparados, seções visíveis e, em `tem`, o
     que a pessoa montou antes. */
  function pratica(p) {
    var usa = p.usa || [];
    function lendo(fn) { return p.noRascunho && typeof fn === "function" ? function () { var a = arguments; return noRascunho(function () { return fn.apply(p, a); }); } : fn; }
    var tem = lendo(function () {
      var f = ficha();
      var base = [].concat(f.atributos, f.status, f.pericias, itens());
      if (!usa.every(function (id) { return por(base, id); }) || (p.tem && !p.tem())) return false;
      return (p.modulos || []).every(function (m) { return F.moduloAtivo(f, m); });
    });
    return K.pratica(Object.assign({}, p, {
      tem: tem, tarefa: lendo(p.tarefa), dica: lendo(p.dica), feitoTexto: lendo(p.feitoTexto),
      alvo: p.alvo && function () {
        var j = janela();
        if (j && !p.noRascunho && ensaiar(p) === true && botaoDeConfirmar(j)) return botaoDeConfirmar(j);
        return noRascunho(p.alvo);
      },
      conferir: p.conferir && function (d, api) {
        if (p.noRascunho) return noRascunho(function () { return p.conferir(d, api); });
        var valendo = p.conferir(d, api);
        if (valendo === true || !rascunho()) return valendo;
        var r = ensaiar(p, { tipo: "rascunho" });
        if (r !== true) return r || valendo;
        var j = $$(".r-modal.eu-janela").pop();
        return "Está certo na janela. Para valer na ficha, termine em " + (j && botaoCom("Criar", j) && !botaoCom("Aplicar", j) ? "Criar" : "Aplicar") + ".";
      },
    }));
  }

  function ehRolagemDe(d, p) {
    return d.tipo === "rolagem" && !!p && !!d.resultado && d.aba === "pericias" && String(d.nome || "").indexOf(T.rotulo(ficha(), p)) === 0;
  }

  /* Como a perícia rola agora, em uma frase. Só lê. */
  function comoRola(p) {
    var f = ficha(), previa = T.previaDaPericia(f, p);
    return (previa.ok ? previa.texto : previa.mensagem) + ", com " + oQueSoma(p);
  }
  function oQueSoma(p) {
    var c = T.compor(ficha(), p);
    return [sinal(T.bonusTotal(c))].concat(T.dadosDaComposicao(c).map(function (m) { return (m.operacao === "-" ? "−" : "+") + m.dado; })).join(" ");
  }
  function contagemDe(a) { return a.formula ? a.contagem : T.contagemDoDado(a); }

  /* =================================================================
     AS FICHAS DE EXERCÍCIO
     -----------------------------------------------------------------
     Nina Prado, exploradora de uma mesa inventada. Nada aqui é regra.
     ================================================================= */

  function atr(id, nome, sigla, valor, dado, extra) { return Object.assign({ id: id, nome: nome, sigla: sigla, valor: valor, dado: dado, formula: "", contagem: "maior" }, extra); }
  function per(id, nome, atributoId, bonus, extra) {
    return Object.assign({ id: id, nome: nome, atributoId: atributoId, bonus: bonus, bonusTemporario: 0, dadosExtras: [], formula: "", contagem: "soma" }, extra);
  }
  function nina(partes) {
    return Object.assign({
      schemaVersion: F.VERSAO_SCHEMA, tipoFicha: "universal", nome: "Nina Prado", classe: "Exploradora", origem: "Vila do Farol",
      atributos: [atr("ex-corpo", "Corpo", "COR", 2, "2d6"), atr("ex-mente", "Mente", "MEN", 3, "3d6"), atr("ex-presenca", "Presença", "PRE", 1, "1d6")],
      status: [{ id: "ex-folego", nome: "Fôlego", atual: 6, maximo: 10 }, { id: "ex-coragem", nome: "Coragem", atual: 4, maximo: 5 }],
      pericias: [],
    }, partes);
  }
  function arma(id, nome, dano, periciaId) { return { id: id, tipo: "arma", nome: nome, categoria: "À distância", peso: 1, dano: dano, critico: 0, multiplicador: 2, periciaId: periciaId || "" }; }

  /* =================================================================
     ESSENCIAL
     ================================================================= */

  var rolado = null;   /* a última rolagem desta abertura: não é guardada */

  function essencial() {
    var daMirar = function () { return pericia(memo.pericia) || pericia("ex-mirar"); };
    function cartaoDaHabilidade() {
      return $$('[data-regiao="conteudo"] details.recolhivel').filter(function (d) { var s = $("summary", d); return s && s.textContent.indexOf(memo.nomeHabilidade) >= 0; })[0] || null;
    }
    return {
      id: "essencial", roteiro: 1, minimo: 1,
      preparar: function () {
        return nina({
          pericias: [
            per("ex-mirar", "Mirar", "ex-mente", 0),
            per("ex-explorar", "Explorar", "ex-mente", 2, { descricao: "Ler mapas, achar passagens e não se perder." }),
            per("ex-conversar", "Conversar", "ex-presenca", 1),
          ],
          habilidades: { filhos: [{ id: "ex-passo", tipo: "habilidade", nome: "Passo leve", origem: "Exploradora", texto: "Andar em silêncio por um corredor não cansa Nina." }] },
          inventario: { limite: 10, itens: [arma("ex-estilingue", "Estilingue", "1d6"), { id: "ex-lampiao", tipo: "item", nome: "Lampião", categoria: "Exploração", peso: 1, descricao: "Ilumina uma sala por uma noite." }] },
          anotacoes: { pastas: [], soltas: [{ id: "ex-nota", titulo: "O farol", conteudo: "A luz apagou três vezes ontem." }] },
        });
      },
      passos: [
        { id: "abertura", titulo: "Uma ficha que você monta", rotuloProximo: "Começar",
          texto: [
            "A ficha Universal não traz regra nenhuma. Você põe nela os atributos, recursos e perícias do jogo da sua mesa.",
            "Vamos ajustar a ficha de Nina Prado. Os nomes e números dela são só um exemplo: na sua mesa, quem manda é o livro que vocês usam.",
            "O exercício fica guardado na sua conta. Dá para parar e continuar depois, até em outro aparelho.",
          ] },

        pratica({ id: "modos", titulo: "Normal para jogar, Edição para montar",
          texto: ["No modo Normal, clicar rola os dados. No modo Edição, os números que mudam sempre ficam à mão, e cada parte ganha um Editar que abre só ela."],
          tarefa: "entre no modo Edição.",
          dica: "Os dois botões ficam no alto da ficha.",
          alvo: caminho({ modo: "edicao", alvo: function () { return $(".modo"); } }),
          conferir: function () { return edicao(); },
          feitoTexto: "A faixa de aviso mostra que a ficha está destravada." }),

        pratica({ id: "modulos", titulo: "Só as seções que a mesa usa",
          texto: ["Esta mesa não tem magia. Em Configurar módulos você esconde o que não usa; o que estava escrito continua guardado."],
          tarefa: "em Configurar módulos, desmarque Rituais e aplique.",
          dica: "O botão Configurar módulos fica no alto, ao lado do modo Edição.",
          alvo: caminho({ modo: "edicao", alvo: function () { return botaoCom("Configurar módulos", $(".ficha-topo")); },
            janela: function (j) { return $$("label", j).filter(function (l) { return l.textContent.trim() === "Rituais"; })[0]; } }),
          conferir: function () {
            var m = ficha().modulos;
            if (!m.rituais) return true;
            var fora = Object.keys(F.MODULOS).filter(function (k) { return !m[k] && !(F.MODULOS_OPCIONAIS && F.MODULOS_OPCIONAIS[k]); }).map(function (k) { return F.MODULOS[k]; });
            return fora.length ? fora.join(", ") + " ficou fora da ficha. Falta Rituais; o resto você pode religar no mesmo lugar." : "";
          },
          feitoTexto: "A aba Rituais saiu. Para trazer de volta, é só marcar de novo." }),

        pratica({ id: "atributo", titulo: "Valor e dado são coisas diferentes", usa: ["ex-corpo"], modulos: ["atributos"],
          texto: ["O Valor é o número do atributo. O Dado é o que ele rola. Um não muda o outro: cada jogo liga os dois do seu jeito."],
          tarefa: "em Corpo, use Editar, mude o Valor para 4 e o Dado para 3d6, e aplique.",
          dica: "O Valor também muda direto no cartão, com − e +. 3d6 quer dizer três dados de seis lados.",
          alvo: editor("atributo", "ex-corpo", function (j) { var a = atributo("ex-corpo"); return a.valor === 2 ? campo("Valor", j) : a.dado === "2d6" ? campo("Dado", j) : null; }),
          conferir: function () {
            var novo = ficha().atributos.filter(function (a) { return a.id.indexOf("ex-") !== 0 && a.valor && a.dado !== F.DADO_PADRAO; })[0];
            if (novo) return true;
            var a = atributo("ex-corpo");
            if (a.valor !== 2 && a.dado !== "2d6") return true;
            if (a.valor !== 2) return "O Valor agora é " + a.valor + ", e Corpo ainda rola " + a.dado + ". Mude também o Dado.";
            if (a.dado !== "2d6") return "Corpo agora rola " + a.dado + ", e o Valor continua " + a.valor + ". Mude também o Valor.";
            return "";
          },
          feitoTexto: function () { var a = atributo("ex-corpo"); return "Corpo: valor " + a.valor + ", rola " + a.dado + "."; } }),

        pratica({ id: "contagem", titulo: "Como os dados contam", usa: ["ex-corpo"], modulos: ["atributos"],
          texto: ["Ao rolar três dados, cada jogo lê o resultado de um jeito. Imagine que saíram 2, 4 e 6:",
            lista([["O maior dado", "6"], ["O menor dado", "2"], ["A soma dos dados", "12"]])],
          tarefa: "em Corpo, use Editar, escolha A soma dos dados em Como os dados contam, e aplique.",
          dica: "A lista fica ao lado do Dado. Não precisa preencher a fórmula.",
          alvo: editor("atributo", "ex-corpo", function (j) { return contagemDe(atributo("ex-corpo")) === "soma" ? null : campo("Como os dados contam", j); }),
          conferir: function () {
            var c = contagemDe(atributo("ex-corpo"));
            return c === "soma" ? true : c === "menor" ? "Assim vale o menor dado. Também existe, mas aqui a mesa soma: escolha A soma dos dados." : "";
          },
          feitoTexto: "Agora os dados de Corpo somam. As perícias ligadas a Corpo contam do mesmo jeito." }),

        pratica({ id: "recurso", titulo: "Recurso: atual e máximo", usa: ["ex-folego"], modulos: ["status"],
          texto: ["Um recurso é algo que gasta e volta, como vida ou energia. O Atual muda durante o jogo. O Máximo é o limite dele."],
          tarefa: "em Fôlego, aumente o Máximo para 12 e deixe o Atual em 9.",
          dica: "Fôlego fica no quadro Status, abaixo dos atributos. Os dois números mudam ali mesmo, e valem na hora.",
          alvo: editor("status", "ex-folego", function (j) { return por(ficha().status, "ex-folego").maximo === 10 ? foco("st-maximo", j) : foco("st-atual", j); },
            function () { return foco((por(ficha().status, "ex-folego").maximo === 10 ? "maximo" : "atual") + "-status-ex-folego"); }),
          conferir: function () {
            if (ficha().status.some(function (s) { return s.id.indexOf("ex-") !== 0 && s.maximo > 0 && s.atual !== s.maximo; })) return true;
            var s = por(ficha().status, "ex-folego");
            if (s.maximo > 0 && s.atual > s.maximo) return { corrigir: "O Atual (" + s.atual + ") passou do Máximo (" + s.maximo + "). O Máximo é o limite: deixe o Atual igual ou menor." };
            if (s.maximo !== 10 && s.atual !== 6) return true;
            if (s.maximo !== 10) return "O limite agora é " + s.maximo + ". Falta o Atual: quanto Nina tem neste momento.";
            if (s.atual !== 6) return "Nina tem " + s.atual + " agora. Falta o Máximo: o limite dela.";
            return "";
          },
          feitoTexto: "No modo Normal, os botões − e + mexem só no Atual." }),

        pratica({ id: "pericia", titulo: "Uma perícia simples", usa: ["ex-mirar", "ex-corpo"], modulos: ["pericias"],
          texto: ["Uma perícia rola o atributo ligado a ela e soma o próprio bônus. Para funcionar, basta isso. A descrição é opcional e ajuda a lembrar quando usar."],
          tarefa: "toque em Mirar, escolha Corpo em Atributo vinculado, ponha bônus 3, escreva uma descrição e aplique.",
          dica: "A descrição fica num título que abre, na janela da perícia. Uma frase basta.",
          alvo: daPericia("ex-mirar", function (j) {
            var p = pericia("ex-mirar");
            return p.atributoId !== "ex-corpo" ? campo("Atributo vinculado", j) : !p.bonus ? campo("Bônus", j) : !p.descricao ? campo("Descrição de", j) : null;
          }),
          conferir: function () {
            function pronta(p) { return !!(p.atributoId && p.bonus && p.descricao); }
            var criada = ficha().pericias.filter(function (p) { return p.id.indexOf("ex-") !== 0 && pronta(p); })[0];
            if (criada) { memo.pericia = criada.id; return true; }
            var p = pericia("ex-mirar");
            if (pronta(p) && p.atributoId === "ex-corpo") return true;
            var mexeu = p.atributoId !== "ex-mente" || p.bonus || p.descricao;
            if (!mexeu) return "";
            return "Falta: " + [p.atributoId !== "ex-corpo" ? "o atributo Corpo" : "", !p.bonus ? "o bônus" : "", !p.descricao ? "a descrição" : ""].filter(Boolean).join(", ") + ".";
          },
          feitoTexto: function () { var p = daMirar(); return p.nome + " rola " + comoRola(p) + ". Quem diz como os dados contam é " + T.compor(ficha(), p).atributo.nome + "."; } }),

        pratica({ id: "rolar", titulo: "Ler o resultado", usa: ["ex-mirar"], modulos: ["pericias"],
          texto: ["O total junta duas partes: a base, que veio dos dados do atributo, e o que a perícia soma."],
          tarefa: function () { return rolado ? "no total " + rolado.total + ", qual número é a base, que veio dos dados?" : "volte ao modo Normal e role " + daMirar().nome + "."; },
          dica: function () { return rolado ? "A base é o total sem o bônus da perícia (" + sinal(rolado.total - rolado.base) + ")." : "Clique no nome da perícia. Qualquer resultado serve."; },
          alvo: caminho({ modo: "normal", aba: "pericias", alvo: function () { return rolado ? null : botaoDeRolar(daMirar().id)(); } }),
          aoEntrar: function () { rolado = null; },
          conteudo: function (api) {
            if (!rolado) return null;
            var soma = rolado.total - rolado.base;
            var opcoes = [
              [rolado.total, String(rolado.total), "Esse é o total, já com o bônus. Tire " + sinal(soma) + " e sobra a base."],
              [rolado.base, String(rolado.base)],
              [soma, sinal(soma), "Esse é o que a perícia soma. A base é o que saiu nos dados."],
            ];
            return el("div.tut-opcoes", { role: "group", "aria-label": "Qual é a base" }, opcoes.map(function (x) {
              return el("button.r-botao.r-botao--mini", { type: "button", texto: x[1], disabled: api.jaFeito() || null,
                onclick: function () { if (x[0] === rolado.base) { api.feito(); api.redesenhar(); } else api.corrigir(x[2]); } });
            }));
          },
          conferir: function (d, api) {
            var p = daMirar();
            if (d.tipo === "rolagem" && !ehRolagemDe(d, p)) return "Esse foi outro teste. Role " + p.nome + ".";
            if (!ehRolagemDe(d, p)) return "";
            var r = d.resultado, base = (r.parcelas || [])[0];
            rolado = { total: r.total, base: base ? base.valor : r.total, dados: (r.rolagens || []).join(", ") };
            api.redesenhar();
            return "Saíram " + rolado.dados + " nos dados.";
          },
          feitoTexto: function () { return rolado ? "Base " + rolado.base + ", mais " + (rolado.total - rolado.base) + " da perícia: " + rolado.total + "." : "Base do atributo, mais o que a perícia soma."; } }),

        pratica({ id: "descricao", titulo: "Consultar sem rolar", usa: ["ex-mirar"], modulos: ["pericias"],
          texto: ["O “?” ao lado da perícia mostra a descrição e como ela rola. Ler não sorteia nada."],
          tarefa: function () { return "abra o “?” de " + daMirar().nome + "."; },
          dica: "Ele fica à direita da perícia, no modo Normal. Depois de ler, use Fechar.",
          alvo: caminho({ modo: "normal", aba: "pericias", janela: function (j) { return botaoCom("Fechar", j); }, alvo: function () { var b = botaoDeRolar(daMirar().id)(); return b && b.parentNode.querySelector(".pericia__sobre"); } }),
          conferir: function (d) { return d.tipo === "rolagem" ? { corrigir: "Isso rolou a perícia. Para só ler, use o “?” ao lado dela." } : ""; },
          escutar: function (api) {
            function aoClicar(ev) {
              var b = ev.target.closest ? ev.target.closest(".pericia__sobre") : null;
              if (!b) return;
              setTimeout(function () { if (janela()) api.feito(); }, 0);
            }
            document.addEventListener("click", aoClicar);
            return function () { document.removeEventListener("click", aoClicar); };
          },
          feitoTexto: "Nenhum dado foi rolado. O botão Rolar dessa janela é que rola." }),

        pratica({ id: "copia", titulo: "Duplicar e adaptar", usa: ["ex-mirar"], modulos: ["pericias"],
          texto: ["Duplicar cria outra perícia com a mesma configuração. Daí em diante as duas são independentes."],
          tarefa: function () { return "duplique " + daMirar().nome + " e, na cópia, mude o nome e o bônus."; },
          dica: "Duplicar fica no menu ⋯ da perícia, no modo Edição. A cópia aparece logo depois, com “(cópia)” no nome.",
          aoEntrar: function () { var p = daMirar(); if (p && memo.nomeOriginal === undefined) { memo.nomeOriginal = p.nome; memo.bonusOriginal = p.bonus; } },
          alvo: function () {
            var c = pericia(memo.copia), p = daMirar();
            if (!c) return daPericia(p.id, null, function () { return foco("menu-pericia-" + p.id); })();
            return daPericia(c.id, function (j) { return c.nome.indexOf(p.nome) === 0 ? foco("pe-nome", j) : c.bonus === p.bonus ? foco("pe-bonus", j) : null; })();
          },
          conferir: function () {
            var p = daMirar();
            /* A cópia nasce com a descrição da original. */
            var c = pericia(memo.copia) || ficha().pericias.filter(function (x) { return x !== p && x.id.indexOf("ex-") !== 0 && x.descricao === p.descricao; })[0];
            var original = p.nome === memo.nomeOriginal && p.bonus === memo.bonusOriginal;
            if (!c) return original ? "" : { corrigir: "Quem mudou foi a original. Volte " + memo.nomeOriginal + " ao bônus " + sinal(memo.bonusOriginal) + ", duplique e mude a cópia." };
            memo.copia = c.id;
            if (!original) return { corrigir: "A original também mudou. Deixe-a como " + memo.nomeOriginal + " " + sinal(memo.bonusOriginal) + " e mude só a cópia." };
            var falta = [c.nome.indexOf(p.nome) === 0 ? "o nome" : "", c.bonus === p.bonus ? "o bônus" : ""].filter(Boolean);
            return falta.length ? "A cópia está pronta. Agora mude " + falta.join(" e ") + " dela." : true;
          },
          feitoTexto: function () { var p = daMirar(), c = pericia(memo.copia); return c ? c.nome + " " + sinal(c.bonus) + " nasceu de " + p.nome + ", que continua " + sinal(p.bonus) + "." : "A original ficou como estava."; } }),

        pratica({ id: "habilidade", titulo: "Habilidades são textos à mão", modulos: ["habilidades"],
          texto: ["Poderes, talentos e truques entram em Habilidades, com o nome e o texto da sua mesa."],
          tarefa: function () { return memo.habilidade ? "agora abra o cartão dela para ler o texto." : "crie uma habilidade com nome e texto, ou edite Passo leve."; },
          dica: "Use + Habilidade, no modo Edição. A biblioteca Homebrew não recebe nada daqui.",
          alvo: caminho({ modo: "edicao", aba: "habilidades", janela: function (j) { return campo("Nome", j); }, alvo: function () { return memo.habilidade ? cartaoDaHabilidade() : botaoCom("+ Habilidade"); } }),
          conferir: function () {
            if (memo.habilidade) return "";
            var achada = null;
            (function andar(no) { (no.filhos || []).forEach(function (x) {
              if (x.filhos) andar(x);
              else if (x.texto && (x.id !== "ex-passo" || x.texto.indexOf("Andar em silêncio por um corredor") !== 0 || x.nome !== "Passo leve")) achada = achada || x;
            }); })(ficha().habilidades || {});
            if (!achada) return "";
            memo.habilidade = achada.id;
            memo.nomeHabilidade = achada.nome;
            return "“" + achada.nome + "” está na ficha.";
          },
          escutar: function (api) {
            return ouvirAbertura("habilidades", function (d) { return !d.classList.contains("recolhivel--pasta"); }, function (d) {
              if (!memo.habilidade) api.orientar("É assim que se lê. Agora crie a sua, ou edite esta.");
              else if (d === cartaoDaHabilidade()) api.feito();
              else api.orientar("Essa é outra. Abra “" + memo.nomeHabilidade + "”.");
            });
          },
          feitoTexto: "Os cartões ficam fechados para a lista caber na tela. Um toque abre." }),

        pratica({ id: "ataque", titulo: "Um ataque que usa a perícia", usa: ["ex-estilingue"], modulos: ["inventario", "pericias"],
          texto: ["Uma arma ataca com a perícia que você escolher nela. O botão Ataque rola essa perícia; Dano rola o dano da arma."],
          tarefa: function () {
            var i = por(itens(), "ex-estilingue");
            return i && i.periciaId ? "volte ao modo Normal e use Ataque no Estilingue." : "edite o Estilingue e escolha uma Perícia de ataque.";
          },
          dica: function () { var i = por(itens(), "ex-estilingue"); return i && i.periciaId ? "O botão Ataque fica no cartão da arma, no Inventário." : "No modo Edição, use o menu ⋯ do Estilingue e depois Editar."; },
          alvo: function () {
            var i = por(itens(), "ex-estilingue"), pronto = !!(i && i.periciaId);
            return caminho({ modo: pronto ? "normal" : "edicao", aba: "inventario", janela: function (j) { return campo("Perícia de ataque", j); },
              alvo: function () {
                var c = $$('[data-regiao="conteudo"] details.recolhivel, [data-regiao="conteudo"] .item').filter(function (n) { return /Estilingue/.test(n.textContent); })[0];
                return pronto ? botaoCom("Ataque", $('[data-regiao="conteudo"]')) : $('[aria-label="Opções de Estilingue"]') || c;
              } })();
          },
          conferir: function (d, api) {
            var i = por(itens(), "ex-estilingue");
            if (d.tipo === "rolagem" && /· Ataque/.test(d.nome || "")) return true;
            if (d.tipo === "rolagem" && /· Dano/.test(d.nome || "")) return "Esse foi o dano. O ataque é o botão ao lado.";
            api.redesenhar();
            return "";
          },
          feitoTexto: function () { var i = por(itens(), "ex-estilingue"), p = i && pericia(i.periciaId); return (p ? "O ataque rolou " + p.nome + ", com o bônus dela. " : "") + "Acertar ou errar quem decide é a mesa."; } }),

        pratica({ id: "anotacao", titulo: "Anotações da mesa", modulos: ["anotacoes"],
          texto: ["Anotações servem para pistas, nomes e combinados. Dá para escrever durante o jogo, no modo Normal."],
          tarefa: "escreva algo em O farol, ou crie outra nota.",
          dica: "Escolha a nota na lista e escreva no campo ao lado. Depois clique fora dele.",
          alvo: caminho({ aba: "anotacoes", alvo: function () { return $('[data-regiao="conteudo"] textarea') || $('[data-regiao="conteudo"]'); } }),
          conferir: function () {
            return F.todasAsNotas(ficha().anotacoes).some(function (r) { return U.aparar(r.nota.conteudo) && (r.nota.id !== "ex-nota" || r.nota.conteudo !== "A luz apagou três vezes ontem."); });
          },
          feitoTexto: "Guardado com o resto da ficha." }),

        { id: "secoes", titulo: "O resto da ficha",
          texto: ["Você não precisa preencher tudo. Ligue só o que o jogo da mesa pede:"],
          conteudo: function () {
            return lista([
              ["Defesa", "números como bloqueio ou armadura, com os nomes que você quiser"],
              ["Rituais", "magias e afins; o nome da seção pode mudar"],
              ["Aliados", "quem anda com o personagem"],
              ["Inventário", "itens, peso e mochilas"],
              ["Geral", "campos próprios e identidade"],
            ]);
          } },

        { id: "campanha", titulo: "Na mesa",
          texto: [
            "Na sua ficha, o campo Campanha (modo Edição, Editar ao lado do nome) liga o personagem a uma mesa. O mestre passa a ver os recursos, e as rolagens entram no histórico.",
            "Cada passo tem um guia na Ajuda. Eles abrem em outra aba:",
          ],
          conteudo: function () { return guias(["tutorial-universal", "universal-configurar", "universal-testes", "vincular-personagem"]); } },

        fim(["Você sabe montar e usar uma ficha Universal.", "Os outros capítulos são opcionais: fórmulas, subperícias, regras e padrões. Faça só o que a sua mesa precisar."]),
      ],
    };
  }

  /* =================================================================
     FÓRMULAS E REFERÊNCIAS
     ================================================================= */

  /* A fórmula da perícia usa a referência pedida e fecha. */
  function formulaServe(id, o) {
    var p = pericia(id), f = U.aparar(p.formula);
    if (!f) return "";
    var r = T.previaDeTexto(ficha(), f, { pericia: p });
    if (!r.ok) return { corrigir: "A fórmula ainda não fecha: " + r.mensagem };
    if (!o.pede.test(f)) return { corrigir: o.falta };
    return true;
  }
  function campoDaFormula(id) {
    return daPericia(id, function (j) { return foco("pe-formula", j); });
  }

  function formulas() {
    return {
      id: "formulas", roteiro: 1, minimo: 1,
      preparar: function () {
        return nina({
          atributos: [atr("ex-forca", "Força", "FOR", 3, "2d6", { contagem: "soma" }), atr("ex-agilidade", "Agilidade", "AGI", 2, "2d6")],
          pericias: [per("ex-escalar", "Escalar", "ex-forca", 1), per("ex-empurrar", "Empurrar", "ex-forca", 0), per("ex-saltar", "Saltar", "ex-agilidade", 0), per("ex-aguentar", "Aguentar", "ex-forca", 0)],
        });
      },
      passos: [
        { id: "abertura", titulo: "Três jeitos de citar um atributo",
          texto: ["Uma fórmula é só a conta que a ficha rola. Nela, o mesmo atributo pode entrar de três jeitos. Força tem valor 3:"],
          conteudo: function () { return lista([["@FOR", "o valor: 3. Nunca rola."], ["rolar(@FOR)", "rola Força de novo e usa o resultado"], ["ultimo(@FOR)", "usa o resultado que Força já tirou, sem rolar"]]); } },

        pratica({ id: "formula-atributo", titulo: "A fórmula de um atributo", usa: ["ex-forca"], modulos: ["atributos"],
          texto: ["Com fórmula, o atributo rola a conta escrita no lugar do dado."],
          tarefa: "em Força, use Editar, abra Fórmula no lugar do dado, escreva 2d6 + 1 e aplique.",
          dica: "Embaixo do campo aparece a conta pronta, sem rolar.",
          alvo: editor("atributo", "ex-forca", function (j) { return foco("at-formula", j); }),
          conferir: function () {
            var a = atributo("ex-forca");
            if (!F.temFormula(a)) return "";
            var r = T.previaDoAtributo(ficha(), a);
            if (!r.ok) return { corrigir: "A fórmula ainda não fecha: " + r.mensagem };
            return /d\d/i.test(r.texto) ? true : "A conta fecha, mas não rola dado nenhum. Use 2d6 + 1.";
          },
          feitoTexto: function () { return "Força agora rola " + T.previaDoAtributo(ficha(), atributo("ex-forca")).texto + "."; } }),

        pratica({ id: "heranca", titulo: "Perícia sem fórmula usa a do atributo", usa: ["ex-escalar", "ex-forca"], modulos: ["pericias"],
          texto: ["Escalar não tem fórmula. Ela usa a expressão de Força e a contagem de Força, e depois soma o próprio bônus."],
          tarefa: "no modo Normal, role Escalar.",
          dica: "Qualquer resultado serve.",
          alvo: caminho({ modo: "normal", aba: "pericias", alvo: botaoDeRolar("ex-escalar") }),
          conferir: function (d) { return ehRolagemDe(d, pericia("ex-escalar")); },
          feitoTexto: function () { return "Escalar rolou " + comoRola(pericia("ex-escalar")) + ": a conta de Força e o bônus dela."; } }),

        pratica({ id: "valor", titulo: "@FOR é só o número", usa: ["ex-empurrar", "ex-forca"], modulos: ["pericias"],
          texto: ["Para somar o valor de Força a um dado, cite @FOR. Não precisa decorar: Inserir um atributo na fórmula escreve por você."],
          tarefa: "toque em Empurrar, monte 1d20 + @FOR em Fórmula dos dados e aplique.",
          dica: "O campo fica em Fórmula no lugar do dado. Escreva 1d20. Depois, em Inserir um atributo na fórmula, escolha Força e “valor do atributo”.",
          alvo: campoDaFormula("ex-empurrar"),
          conferir: function () {
            var r = formulaServe("ex-empurrar", { pede: /@/, falta: "A conta fecha, mas não cita Força. Some @FOR." });
            return r === true && /(rolar|ultimo)\s*\(/i.test(pericia("ex-empurrar").formula) ? { corrigir: "Assim Força é rolada ou reaproveitada. Para usar só o número, cite @FOR sozinho." } : r;
          },
          feitoTexto: function () { return "Empurrar rola " + T.previaDaPericia(ficha(), pericia("ex-empurrar")).texto + ". O " + atributo("ex-forca").valor + " é o valor de Força."; } }),

        pratica({ id: "nova-rolagem", titulo: "rolar() traz um resultado pronto", usa: ["ex-saltar", "ex-forca"], modulos: ["pericias"],
          texto: ["rolar(@FOR) faz uma rolagem nova de Força e entrega só o total. Os dados de dentro já foram contados: Saltar não os conta outra vez."],
          tarefa: function () { return formulaServe("ex-saltar", { pede: /rolar\s*\(/i }) === true ? "no modo Normal, role Saltar." : "em Saltar, monte rolar(@FOR) + 2 e aplique."; },
          dica: "Em Inserir um atributo na fórmula, escolha Força e “nova rolagem dele”.",
          alvo: function () { return formulaServe("ex-saltar", { pede: /rolar\s*\(/i }) === true ? caminho({ modo: "normal", aba: "pericias", alvo: botaoDeRolar("ex-saltar") })() : campoDaFormula("ex-saltar")(); },
          conferir: function (d) {
            var r = formulaServe("ex-saltar", { pede: /rolar\s*\(/i, falta: "Falta a rolagem nova de Força: rolar(@FOR)." });
            if (r !== true) return r;
            return ehRolagemDe(d, pericia("ex-saltar")) ? true : lendoRascunho ? "A fórmula está certa. Use Aplicar e depois role Saltar." : "A fórmula está certa. Agora role Saltar.";
          },
          feitoTexto: "No resultado, Força aparece como um número só, com os dados dela ao lado. Só o + 2 é de Saltar." }),

        pratica({ id: "ultimo", titulo: "ultimo() precisa de um resultado", usa: ["ex-aguentar", "ex-forca"], modulos: ["pericias", "atributos"],
          texto: [
            "ultimo(@FOR) repete o resultado mais recente de Força, sem sortear. Se Força tirou 8, ultimo(@FOR) + 2 dá 10.",
            "Esse resultado vale só enquanto a ficha está aberta. Sem ele, a perícia não rola: o R.A.M.A. não troca por zero nem rola Força sozinho.",
          ],
          aoEntrar: function (api) { if (!api.jaFeito()) T.esquecerUltimos(); },
          tarefa: function () {
            if (formulaServe("ex-aguentar", { pede: /ultimo\s*\(/i }) !== true) return "em Aguentar, monte ultimo(@FOR) + 2 e aplique.";
            return T.ultimoDe(atributo("ex-forca")) ? "agora role Aguentar, no modo Normal." : "Força ainda não tem resultado nesta abertura da ficha. Role Força, no quadro Atributos.";
          },
          dica: "Os atributos rolam com um clique no modo Normal. Se quiser ver o aviso, tente rolar Aguentar antes.",
          alvo: function () {
            if (formulaServe("ex-aguentar", { pede: /ultimo\s*\(/i }) !== true) return campoDaFormula("ex-aguentar")();
            return caminho({ modo: "normal", aba: T.ultimoDe(atributo("ex-forca")) ? "pericias" : "", alvo: function () {
              return T.ultimoDe(atributo("ex-forca")) ? botaoDeRolar("ex-aguentar")() : $$(".atributo__caixa").filter(function (b) { return (b.getAttribute("aria-label") || "").indexOf("Rolar " + atributo("ex-forca").nome) === 0; })[0];
            } })();
          },
          conferir: function (d) {
            var r = formulaServe("ex-aguentar", { pede: /ultimo\s*\(/i, falta: "Falta reaproveitar o resultado de Força: ultimo(@FOR)." });
            if (r !== true) return r;
            if (ehRolagemDe(d, pericia("ex-aguentar"))) return true;
            var u = T.ultimoDe(atributo("ex-forca"));
            if (lendoRascunho) return "A fórmula está certa. Use Aplicar para valer na ficha.";
            return u ? "Força tirou " + u.total + "." : "";
          },
          feitoTexto: "Nenhum dado de Força foi rolado de novo: o número é o mesmo de antes." }),

        fim(["@ é o valor, rolar() é um resultado novo e ultimo() é o resultado de antes.", "Perícia sem fórmula continua usando a do atributo. Use fórmula só onde o jogo pedir."]),
      ],
    };
  }

  /* =================================================================
     SUBPERÍCIAS
     ================================================================= */

  function subpericias() {
    function sub() { return pericia(memo.sub) || ficha().pericias.filter(function (p) { return p.paiId === "ex-navegar"; })[0] || null; }
    function nav() { return pericia("ex-navegar"); }
    /* A janela da subperícia: primeiro a lista Bônus, depois o número. */
    function naSub(modoPedido) {
      return function () {
        var s = sub();
        return daPericia(s ? s.id : "ex-navegar", function (j) { return !s ? null : T.modo(s, "bonus") !== modoPedido ? foco("he-bonus", j) : s.bonus ? null : foco("pe-bonus", j); })();
      };
    }
    function tem() { return !!sub(); }
    return {
      id: "subpericias", roteiro: 1, minimo: 1,
      refazer: function (f) {
        if (tem()) return;
        var s = Object.assign(T.novaSubpericia(nav()), { nome: "Rios" });
        f.pericias.splice(f.pericias.indexOf(nav()) + 1, 0, s);
        memo.sub = s.id;
      },
      preparar: function () {
        return nina({
          atributos: [atr("ex-mente", "Mente", "MEN", 3, "2d6", { contagem: "soma" }), atr("ex-corpo", "Corpo", "COR", 2, "2d6", { contagem: "soma" })],
          pericias: [per("ex-navegar", "Navegar", "ex-mente", 2, { dadosExtras: [{ id: "ex-vento", operacao: "+", dado: "1d4" }] }), per("ex-nadar", "Nadar", "ex-corpo", 1)],
          inventario: { limite: 10, itens: [arma("ex-arpao", "Arpão", "1d8", "ex-navegar")] },
        });
      },
      passos: [
        { id: "abertura", titulo: "Uma perícia dentro da outra",
          texto: ["Subperícia é um ramo de uma perícia. Navegar pode ter Rios e Mar aberto, por exemplo.", "Ela começa igual à principal. Depois você muda só o que for diferente."] },

        pratica({ id: "criar", titulo: "Criar a subperícia", usa: ["ex-navegar"], modulos: ["pericias"],
          texto: ["A subperícia fica logo abaixo da principal e já rola, mesmo sem preencher nada."],
          tarefa: "no menu ⋯ de Navegar, use Criar subperícia… e dê um nome a ela, como Rios.",
          dica: "O menu ⋯ fica à direita de Navegar, no modo Edição. Na janela, escreva o nome e use Criar.",
          alvo: caminho({ modo: "edicao", aba: "pericias",
            janela: function (j) { return !j.dataset.editor ? null : j.dataset.editor === "editar-pericia-ex-navegar" ? foco("ed-subpericia", j) : foco("pe-nome", j); },
            alvo: function () { return foco("menu-pericia-ex-navegar"); } }),
          conferir: function () {
            var s = sub();
            if (!s) return "";
            memo.sub = s.id;
            return !s.nome || s.nome === "Nova subperícia" ? "A subperícia foi criada. Falta o nome." : true;
          },
          feitoTexto: function () { return T.rotulo(ficha(), sub() || nav()) + " rola " + comoRola(sub() || nav()) + ", igual à principal."; } }),

        pratica({ id: "rolar", tem: tem, titulo: "Rolar as duas", usa: ["ex-navegar"], modulos: ["pericias"],
          texto: ["No resultado, a subperícia mostra de onde veio cada parte: o que é herdado aparece como “de Navegar”."],
          tarefa: "no modo Normal, role Navegar e depois a subperícia.",
          dica: "A subperícia aparece recuada, embaixo da principal. A ordem não importa.",
          alvo: caminho({ modo: "normal", aba: "pericias", alvo: function () { var s = sub(); return botaoDeRolar(memo.rolouPrincipal && s ? s.id : "ex-navegar")(); } }),
          conferir: function (d) {
            var s = sub();
            if (!s) return "";
            if (d.tipo === "rolagem" && String(d.nome).indexOf(T.rotulo(ficha(), s)) === 0) memo.rolouSub = true;
            else if (ehRolagemDe(d, nav())) memo.rolouPrincipal = true;
            if (memo.rolouSub && memo.rolouPrincipal) return true;
            return memo.rolouPrincipal ? "Agora role " + s.nome + "." : memo.rolouSub ? "Agora role Navegar." : "";
          },
          feitoTexto: "As duas rolaram a mesma conta, porque a subperícia ainda herda tudo." }),

        pratica({ id: "heranca", tem: tem, titulo: "O que é herdado acompanha", usa: ["ex-navegar"], modulos: ["pericias"],
          texto: ["Enquanto a subperícia herda o bônus, mudar a principal muda as duas."],
          tarefa: "mude o Bônus de Navegar para 3.",
          dica: "É o número ao lado de Navegar; vale na hora. O da subperícia, que herda, muda junto.",
          alvo: bonusRapido("ex-navegar"),
          conferir: function () {
            var s = sub();
            if (!s) return "";
            if (T.modo(s, "bonus") !== "herdar") return "A subperícia não está herdando o bônus. Volte a lista Bônus dela para Herdar.";
            return nav().bonus !== 2;
          },
          feitoTexto: function () { var s = sub(); return s ? "Navegar " + sinal(nav().bonus) + ", " + s.nome + " " + sinal(T.bonusTotal(T.compor(ficha(), s))) + "." : "As duas mudaram juntas."; } }),

        pratica({ id: "somar", tem: tem, titulo: "Somar ao da principal", usa: ["ex-navegar"], modulos: ["pericias"],
          texto: ["Somar mantém o bônus da principal e acrescenta o da subperícia."],
          tarefa: "abra a subperícia, troque Bônus para Somar ao de Navegar, ponha 1 em Bônus dela e aplique.",
          dica: "A lista Bônus fica em O que ela herda. O campo aparece depois da escolha.",
          alvo: naSub("somar"),
          conferir: function () {
            var s = sub();
            if (!s) return "";
            var m = T.modo(s, "bonus");
            if (m === "substituir") return { corrigir: "Assim vale só o bônus da subperícia. Nesta etapa, escolha Somar." };
            return m !== "somar" ? "" : s.bonus ? true : "Falta o número em Bônus dela.";
          },
          feitoTexto: function () { var s = sub(); return s ? sinal(nav().bonus) + " de Navegar e " + sinal(s.bonus) + " dela: " + sinal(T.bonusTotal(T.compor(ficha(), s))) + "." : ""; } }),

        pratica({ id: "substituir", tem: tem, titulo: "Usar só o da subperícia", usa: ["ex-navegar"], modulos: ["pericias"],
          texto: ["Substituir troca só aquele componente. O resto continua herdado: o dado extra de Navegar, por exemplo."],
          tarefa: function () {
            var s = sub();
            return s && T.modo(s, "bonus") === "substituir" && memo.bonusNaTroca !== undefined
              ? "agora mude o Bônus de Navegar outra vez e veja a subperícia." : "abra a subperícia, troque Bônus para Usar só o desta subperícia, ponha 4 e aplique.";
          },
          dica: "Depois da primeira parte, mude o número ao lado de Navegar.",
          alvo: function () { var s = sub(); return s && T.modo(s, "bonus") === "substituir" && memo.bonusNaTroca !== undefined ? bonusRapido("ex-navegar")() : naSub("substituir")(); },
          conferir: function () {
            var s = sub();
            if (!s) return "";
            if (T.modo(s, "bonus") !== "substituir") { delete memo.bonusNaTroca; return ""; }
            if (!s.bonus) return "Falta o número em Bônus dela.";
            if (memo.bonusNaTroca === undefined) { memo.bonusNaTroca = nav().bonus; return s.nome + " vale " + sinal(s.bonus) + ", sem o bônus de Navegar."; }
            return nav().bonus !== memo.bonusNaTroca;
          },
          feitoTexto: function () { var s = sub(); return s ? "Navegar foi a " + sinal(nav().bonus) + " e " + s.nome + " continua em " + oQueSoma(s) + ": o dado extra ainda vem da principal." : "Só o bônus ficou separado."; } }),

        pratica({ id: "ataque", tem: tem, titulo: "Ataques e remoção", usa: ["ex-navegar", "ex-arpao"], modulos: ["pericias", "inventario"],
          texto: [
            "Na lista de um ataque, a subperícia aparece com a principal na frente, para duas com o mesmo nome não se confundirem.",
            "Remover a principal pergunta o que fazer com as subperícias: manter cada uma sozinha ou remover tudo. O aviso diz quais ataques perderiam a perícia.",
          ],
          tarefa: function () { var s = sub(); return "edite o Arpão e escolha " + (s ? T.rotulo(ficha(), s) : "a subperícia") + " em Perícia de ataque."; },
          dica: "Inventário, modo Edição, menu ⋯ do Arpão, Editar.",
          alvo: caminho({ modo: "edicao", aba: "inventario", janela: function (j) { return campo("Perícia de ataque", j); }, alvo: function () { return $('[aria-label="Opções de Arpão"]'); } }),
          conferir: function () { var s = sub(), i = por(itens(), "ex-arpao"); return !!s && i.periciaId === s.id; },
          feitoTexto: function () { var s = sub(); return "O ataque do Arpão agora rola " + (s ? T.rotulo(ficha(), s) : "a subperícia") + "."; } }),

        fim(["Subperícia herda tudo até você dizer o contrário, componente por componente.", "Somar acrescenta. Usar só o dela substitui aquele componente e mantém os outros."]),
      ],
    };
  }

  /* =================================================================
     REGRAS EM BLOCOS
     ================================================================= */

  function regras() {
    function cozinhar() { return pericia("ex-cozinhar"); }
    function campoDaRegra() {
      var l = T.camposDe(ficha()).filter(function (c) { return c.tipo === "opcao"; });
      return por(l, memo.campo) || l[0] || null;
    }
    /* A condição consulta o campo e está completa; o componente tem valor. */
    function ramoPronto(r, c) {
      return !!(r && r.condicao && r.condicao.itens.length && T.avaliarCondicao(ficha(), r.condicao, { pericia: cozinhar(), atributo: atributo("ex-mente") }) !== null &&
        r.condicao.itens.some(function (i) { return i.alvo === c.id && i.valor; }) && r.efeitos.some(function (e) { return e.valor; }));
    }
    function regra() {
      var c = campoDaRegra(), l = (cozinhar() && cozinhar().regras) || [];
      return por(l, memo.regra) || l.filter(function (r) { return c && ramoPronto(r.ramos[0], c); })[0] || l[0] || null;
    }
    function efeitosDe(r) { return r.efeitos.map(T.descreverEfeito).join(", ") || "nada a mais"; }
    var NOME = { se: "SE", senaoSe: "SENÃO SE", senao: "SENÃO", "": "nenhum ramo" };
    function temCampo() { return !!campoDaRegra(); }
    function tem() { return temCampo() && !!regra(); }
    return {
      id: "regras", roteiro: 1, minimo: 1,
      /* Monta de novo o que as etapas anteriores deixaram pronto. */
      refazer: function (f, passo) {
        var c = campoDaRegra(), r = regra();
        if (c && (r || passo.id === "se")) return;
        if (!c) {
          c = T.normalizarCampo({ nome: "Preparo", tipo: "opcao", escopo: "pericia", opcoes: [{ nome: "Nenhum" }, { nome: "Comum" }, { nome: "Especial" }] });
          T.garantirTestes(f).campos.push(c);
          memo.campo = c.id;
        }
        function ramo(tipo, opcao, dado) {
          var o = c.opcoes[Math.min(opcao, c.opcoes.length - 1)];
          return { tipo: tipo, condicao: { op: "e", itens: [{ fonte: "campo", alvo: c.id, cmp: "igual", valor: o && o.id }] }, efeitos: [{ tipo: "componente", nome: "Bônus", operacao: "+", valor: dado }] };
        }
        var p = cozinhar();
        p.regras = (p.regras || []).filter(function (x) { return x !== r; });
        if (passo.id === "se") return;
        var nova = T.normalizarRegra({ nome: "Regra 1", ativa: passo.id === "estados", ramos: [ramo("se", 2, "1d8")].concat(passo.id === "senao" ? [] : [ramo("senaoSe", 1, "1d6"), { tipo: "senao", efeitos: [] }]) });
        p.regras.push(nova);
        memo.regra = nova.id;
      },
      preparar: function () {
        return nina({
          atributos: [atr("ex-mente", "Mente", "MEN", 3, "2d6", { contagem: "soma" }), atr("ex-corpo", "Corpo", "COR", 2, "2d6", { contagem: "soma" })],
          pericias: [per("ex-cozinhar", "Cozinhar", "ex-mente", 1), per("ex-acampar", "Acampar", "ex-corpo", 1)],
        });
      },
      passos: [
        { id: "abertura", titulo: "Uma regra escolhe um caminho",
          texto: ["Algumas mesas mudam o teste conforme a situação. A regra em blocos faz essa escolha por você, com campos e valores seus. Exemplo desta mesa:"],
          conteudo: function () { return lista([["SE Preparo é Especial", "soma 1d8"], ["SENÃO SE é Comum", "soma 1d6"], ["SENÃO", "não soma nada"]]); } },

        pratica({ id: "campo", noRascunho: true, titulo: "O campo que a regra consulta", usa: ["ex-cozinhar"], modulos: ["pericias"],
          texto: ["Primeiro a ficha precisa de um lugar para anotar o Preparo. Isso é um campo auxiliar."],
          tarefa: "nas regras de Cozinhar, crie o campo Preparo, do tipo Opção, com Nenhum, Comum, Especial.",
          dica: "Toque em Cozinhar, abra Automação e padrões e use Regras, campos e padrões…. Em Campos auxiliares, use Criar ou editar campos… e + Campo. As opções vão numa linha só, separadas por vírgula.",
          alvo: avancado("ex-cozinhar", function (j) {
            var c = T.camposDe(ficha())[0];
            return c ? foco("fo-" + c.id, j) || foco("ft-" + c.id, j) || foco("gerir", j) : foco("+ Campo", j) || foco("gerir", j);
          }),
          conferir: function () {
            var c = campoDaRegra();
            if (!c) return T.camposDe(ficha()).length ? "O campo existe. Troque o tipo dele para Opção." : "";
            memo.campo = c.id;
            return c.opcoes.length >= 3 ? true : "Agora escreva as três opções, separadas por vírgula.";
          },
          feitoTexto: "Cada perícia pode ter a própria opção escolhida." }),

        pratica({ id: "se", noRascunho: true, tem: temCampo, titulo: "O primeiro bloco: SE", usa: ["ex-cozinhar"], modulos: ["pericias"],
          texto: ["Um bloco tem uma condição e um resultado. A condição precisa estar completa: pela metade, a regra inteira não roda."],
          tarefa: "crie uma regra em Cozinhar: SE Preparo é Especial, componente Bônus com 1d8.",
          dica: "Use + Nova regra. Escolha o campo, a comparação e o valor; em Número ou dado, escreva 1d8.",
          alvo: avancado("ex-cozinhar", function (j) { var r = regra(); return r ? foco("cv-" + r.ramos[0].id, j) && !r.ramos[0].condicao.itens[0].valor ? foco("cv-" + r.ramos[0].id, j) : foco("ev-", j) : foco("+ Nova regra", j); }),
          conferir: function () {
            var r = regra(), c = campoDaRegra();
            if (!c) return "";
            if (!r) return "";
            if (!ramoPronto(r.ramos[0], c)) return "A regra foi criada. Complete a condição com " + c.nome + " e ponha o dado no resultado.";
            memo.regra = r.id;
            return true;
          },
          feitoTexto: function () { var r = regra(); return r ? T.explicarRegra(ficha(), r).join(" ") : ""; } }),

        pratica({ id: "senao", noRascunho: true, tem: tem, titulo: "SENÃO SE e SENÃO", usa: ["ex-cozinhar"], modulos: ["pericias"],
          texto: ["Os blocos são lidos de cima para baixo e só o primeiro que valer é usado. O SENÃO fica com o que sobrar."],
          tarefa: "acrescente SENÃO SE Preparo é Comum, com 1d6, e depois um SENÃO vazio.",
          dica: "Os botões + SENÃO SE e + SENÃO ficam no fim da regra. No SENÃO SE, use + Resultado para pôr o 1d6.",
          alvo: avancado("ex-cozinhar", function (j) {
            var r = regra();
            if (!r) return foco("+ Nova regra", j);
            var s = r.ramos.filter(function (x) { return x.tipo === "senaoSe"; })[0];
            if (!s) return foco("ss-" + r.id, j);
            if (!s.condicao.itens.some(function (i) { return i.valor; })) return foco("cv-" + s.id, j);
            if (!s.efeitos.length) return foco("ef-" + s.id, j);
            return s.efeitos[0].valor ? foco("sn-" + r.id, j) || foco("cv-" + s.id, j) : foco("ev-" + s.efeitos[0].id, j);
          }),
          conferir: function () {
            var r = regra(), c = campoDaRegra();
            if (!r || !c) return "";
            var s = r.ramos.filter(function (x) { return x.tipo === "senaoSe"; })[0];
            if (!s) return "";
            if (!ramoPronto(s, c)) return "Falta completar o SENÃO SE: a condição e o resultado.";
            return r.ramos.some(function (x) { return x.tipo === "senao"; }) ? true : "Agora o SENÃO, para quando nenhum dos dois vale.";
          },
          feitoTexto: "1d8 e 1d6 nunca entram juntos: são caminhos da mesma regra." }),

        pratica({ id: "ativar", noRascunho: true, tem: tem, titulo: "Criar não é ativar", usa: ["ex-cozinhar"], modulos: ["pericias"],
          texto: ["A regra está pronta e ainda não muda nada. Em Como a perícia fica, no fim da janela, ela nem aparece."],
          tarefa: "ative a regra.",
          dica: "O interruptor fica ao lado do nome da regra.",
          alvo: avancado("ex-cozinhar", function (j) { var r = regra(); return r && foco("at-" + r.id, j); }),
          conferir: function () { var r = regra(); return !!r && r.ativa; },
          feitoTexto: "Agora ela vale. Desligar depois não apaga os blocos." }),

        pratica({ id: "estados", noRascunho: true, tem: tem, titulo: "Ver a regra escolher", usa: ["ex-cozinhar"], modulos: ["pericias"],
          texto: ["Troque o Preparo de Cozinhar e veja Como a perícia fica. Nenhum dado é rolado."],
          tarefa: "escolha dois valores diferentes de Preparo, um depois do outro.",
          dica: "A lista Preparo fica em Campos auxiliares.",
          alvo: avancado("ex-cozinhar", function (j) { var c = campoDaRegra(); return c && foco("vc-" + c.id, j); }),
          conferir: function () {
            var r = regra(), c = campoDaRegra();
            if (!r || !c) return "";
            if (!r.ativa) return "A regra está desligada. Ative de novo no interruptor.";
            var v = T.ramoQueVale(ficha(), r, { pericia: cozinhar(), atributo: atributo("ex-mente") });
            if (v.incompleta) return { corrigir: "Uma condição está incompleta. Assim a regra não roda, e o SENÃO também não." };
            var escolhido = (cozinhar().campos || {})[c.id];
            if (!escolhido) return "";
            var ramo = v.ramo ? v.ramo.tipo : "";
            if (memo.ramo === undefined) memo.ramo = ramo;
            if (memo.ramo !== ramo) return true;
            return "Vale o " + NOME[ramo] + ": " + (v.ramo ? efeitosDe(v.ramo) : "nada a mais") + ". Escolha outro valor.";
          },
          feitoTexto: function () {
            var c = T.compor(ficha(), cozinhar());
            return "Agora Cozinhar rola " + comoRola(cozinhar()) + ". " + (c.regras[0] ? "Vale só o " + NOME[c.regras[0].ramo] + "; o bônus próprio dela continua." : "");
          } }),

        fim(["Se a janela ainda está aberta, use Concluir e depois Aplicar: é aí que a regra passa a valer na ficha.", "A regra lê os blocos em ordem e usa só um. Outros bônus da perícia continuam.", "Os nomes, os campos e os valores são da sua mesa. Se não precisar de regra, não use: a perícia funciona sem ela."]),
      ],
    };
  }

  /* =================================================================
     PADRÕES
     ================================================================= */

  function padroes() {
    function padrao() { var l = T.padroesDe(ficha()); return por(l, memo.padrao) || l[0] || null; }
    function ligadas() { var x = padrao(); return x ? ficha().pericias.filter(function (p) { return T.padroesQueValem(ficha(), p).indexOf(x) >= 0; }) : []; }
    function alcance() { var l = ligadas(); return el("p.tut-alcance", { texto: l.length ? "Este padrão vale em: " + l.map(function (p) { return p.nome + " " + sinal(T.bonusTotal(T.compor(ficha(), p))); }).join(", ") + "." : "Nenhuma perícia usa este padrão ainda." }); }
    function noPadrao(id, prefixo) { return avancado(id, function (j) { var x = padrao(); return x ? foco(prefixo + x.id, j) : foco("Guardar esta perícia", j); }); }
    function tem() { return !!padrao(); }
    return {
      id: "padroes", roteiro: 1, minimo: 1,
      refazer: function (f, passo) {
        var x = padrao();
        if (!x) {
          x = T.padraoDaPericia(pericia("ex-rastrear"));
          T.garantirTestes(f).padroes.push(x);
          memo.padrao = x.id;
          memo.bonusPadrao = x.bonus;
        }
        if (passo.id === "editar" && !ligadas().length) pericia("ex-cacar").padroes = [x.id];
      },
      preparar: function () {
        return nina({
          atributos: [atr("ex-mente", "Mente", "MEN", 3, "2d6", { contagem: "soma" }), atr("ex-corpo", "Corpo", "COR", 2, "2d6", { contagem: "soma" })],
          pericias: [
            per("ex-rastrear", "Rastrear", "ex-mente", 2, { dadosExtras: [{ id: "ex-faro", operacao: "+", dado: "1d4" }] }),
            per("ex-cacar", "Caçar", "ex-corpo", 0), per("ex-pescar", "Pescar", "ex-mente", 0), per("ex-acampar", "Acampar", "ex-corpo", 0),
          ],
        });
      },
      passos: [
        { id: "abertura", titulo: "Configurar uma vez, usar em várias",
          texto: ["Rastrear tem +2 e 1d4. Outras perícias da mesa usam a mesma conta. Em vez de repetir, guarde como padrão."],
          conteudo: function () { return lista([["Vincular", "a perícia acompanha o padrão quando ele muda"], ["Copiar", "a perícia recebe os valores e fica independente"]]); } },

        pratica({ id: "guardar", titulo: "Guardar como padrão", usa: ["ex-rastrear"], modulos: ["pericias"],
          texto: ["O padrão recebe uma cópia do que a perícia tem. Rastrear continua como está."],
          tarefa: "nas regras de Rastrear, use Guardar esta perícia como padrão. Depois, Concluir e Aplicar.",
          dica: "Toque em Rastrear, abra Automação e padrões e use Regras, campos e padrões…. O botão fica na parte Padrões.",
          alvo: avancado("ex-rastrear", function (j) { return foco("Guardar esta perícia", j); }),
          conferir: function () {
            var x = padrao();
            if (!x) return "";
            if (!x.bonus && !x.dadosExtras.length && !x.formula) return "Esse padrão está vazio. Guarde Rastrear como padrão, para ele já ter o +2.";
            memo.padrao = x.id; memo.bonusPadrao = x.bonus;
            return true;
          },
          feitoTexto: function () { var x = padrao(); return x ? "O padrão “" + x.nome + "” está guardado. Ninguém usa ainda." : ""; } }),

        pratica({ id: "vincular", tem: tem, titulo: "Vincular duas perícias", usa: ["ex-cacar", "ex-pescar"], modulos: ["pericias"],
          texto: ["Antes de aplicar a várias, veja o alcance: quem usa o padrão agora."],
          conteudo: alcance,
          tarefa: "marque o padrão em Caçar e depois em Pescar, aplicando cada uma.",
          dica: "Abra as regras de cada uma, como antes. Em Padrões, marque a caixa com o nome do padrão.",
          alvo: function () { var c = pericia("ex-cacar"), x = padrao(); return noPadrao(x && c && (c.padroes || []).indexOf(x.id) >= 0 ? "ex-pescar" : "ex-cacar", "pv-")(); },
          conferir: function (d, api) {
            var x = padrao();
            if (!x) return "";
            if (d.tipo === "alterou") api.redesenhar();
            var n = [pericia("ex-cacar"), pericia("ex-pescar")].filter(function (p) { return T.padroesQueValem(ficha(), p).indexOf(x) >= 0; });
            return n.length === 2 ? true : n.length ? n[0].nome + " já acompanha o padrão. Falta a outra." : "";
          },
          feitoTexto: "As duas têm o bônus do padrão sem ninguém digitar de novo." }),

        pratica({ id: "copiar", tem: tem, titulo: "Copiar para ficar independente", usa: ["ex-acampar"], modulos: ["pericias"],
          texto: ["Acampar começa igual, mas vai seguir o próprio caminho. Para isso, copie em vez de vincular."],
          tarefa: "nas regras de Acampar, use Copiar para esta perícia e aplique.",
          dica: "O botão fica ao lado do nome do padrão. Não marque a caixa.",
          alvo: noPadrao("ex-acampar", "pc-"),
          conferir: function () {
            var x = padrao(), p = pericia("ex-acampar");
            if (!x) return "";
            if (T.padroesQueValem(ficha(), p).indexOf(x) >= 0) return { corrigir: "Assim Acampar ficou vinculada. Desmarque a caixa e use Copiar para esta perícia." };
            return !!(p.bonus || p.dadosExtras.length);
          },
          feitoTexto: "Acampar ganhou os valores, e o padrão não manda nela." }),

        pratica({ id: "editar", tem: function () { return ligadas().length > 0; }, titulo: "Mudar o padrão", usa: ["ex-cacar", "ex-acampar"], modulos: ["pericias"],
          texto: ["Mudar o padrão muda quem está vinculado. A janela dele também mostra onde ele vale. Vale para todas as perícias aumenta esse alcance para a ficha inteira: confira a lista antes de marcar."],
          conteudo: alcance,
          tarefa: "edite o padrão, mude o bônus dele para 4 e aplique.",
          dica: "Nas regras de qualquer perícia, em Padrões, use Editar… ao lado do padrão.",
          alvo: avancado("ex-cacar", function (j) { var x = padrao(); return foco("Bônus do padrão", j) || (x && foco("pe-" + x.id, j)); }, true),
          aoEntrar: function () { var p = pericia("ex-acampar"); if (p && memo.bonusDaCopia === undefined) memo.bonusDaCopia = p.bonus; },
          conferir: function (d, api) {
            var x = padrao();
            if (!x) return "";
            if (d.tipo === "alterou") api.redesenhar();
            return x.bonus !== memo.bonusPadrao;
          },
          feitoTexto: function () {
            return ligadas().map(function (p) { return p.nome; }).join(" e ") + " mudaram para " + sinal(padrao().bonus) + ". Acampar, que é cópia, continua em " + sinal(pericia("ex-acampar").bonus) + ".";
          } }),

        fim(["Vinculada, a perícia acompanha o padrão. Copiada, ela é só dela.", "Antes de mudar um padrão, olhe onde ele vale."]),
      ],
    };
  }

  function capitulos() { return [essencial(), formulas(), subpericias(), regras(), padroes()]; }

  var PARTES = ["schemaVersion", "nome", "classe", "origem", "atributos", "status", "defesa", "pericias", "testes", "modulos", "organizacao", "habilidades", "inventario", "anotacoes", "camposCustomizados"];

  /* Traz de volta só o que a etapa usa: objetos preparados que sumiram e
     seções escondidas. O resto do exercício fica como está. */
  function repor(cap, passo) {
    var f = ficha(), base = F.normalizarFicha(cap.preparar());
    function completar(aqui, la) { la.forEach(function (x) { if (!por(aqui, x.id)) aqui.push(x); }); }
    completar(f.atributos, base.atributos);
    completar(f.status, base.status);
    completar(f.pericias, base.pericias);
    completar(f.inventario.itens, base.inventario.itens);
    if (cap.refazer && passo) cap.refazer(f, passo);
    ((passo && passo.modulos) || []).forEach(function (m) { f.modulos[m] = true; });
  }

  var curso = K.criar({
    id: "universal", nome: "Universal", partes: PARTES, capitulos: capitulos, repor: repor,
    texto: "O essencial não usa fórmulas. Os avançados são opcionais e podem ser feitos em qualquer ordem.",
    usarMemo: function (m) { memo = m; },
  });

  global.RAMATutorialUniversal = { iniciar: curso.iniciar, capitulos: capitulos, recorte: curso.recorte };
})(typeof window !== "undefined" ? window : globalThis);
