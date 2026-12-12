/* =====================================================================
   R.A.M.A. — o assistente dos tutoriais
   ---------------------------------------------------------------------
   Os roteiros e o motor (js/tutorial.js) só falam em FINALIDADES:

     esperar    aguardando a pessoa
     falar      explicando, ou comentando o que deu certo
     apontar    há um controle em destaque para usar
     corrigir   a tentativa não era a da etapa; vem com a orientação

   Cada SKIN diz quais poses tem e qual delas atende cada finalidade. Não
   precisa ter quatro, nem uma por finalidade: o que faltar segue a cadeia
   de RESERVAS, depois a pose `reserva`, depois a primeira que houver. Uma
   imagem que não carrega sai da lista e a próxima assume; sem nenhuma, o
   painel fica só com o texto, que sempre diz tudo.

   TROCAR A ARTE PROVISÓRIA: ponha os arquivos (personagem de corpo inteiro
   em pé, retrato 1:2, fundo transparente, pés na base) em
   assets/assistente/<skin>/ e aponte `arquivo` para eles. Outra proporção
   também cabe, sem cortar. `olhaPara: "esquerda"` numa pose que aponta
   deixa o tutorial espelhá-la quando o controle está do outro lado.
   ===================================================================== */

(function (global) {
  "use strict";

  var RESERVAS = {
    esperar: ["esperar", "falar"],
    falar: ["falar", "esperar"],
    apontar: ["apontar", "falar", "esperar"],
    corrigir: ["corrigir", "falar", "esperar"],
  };

  var PASTA = "assets/assistente/provisoria/";
  var SKINS = {
    provisoria: {
      poses: {
        parado: { arquivo: PASTA + "parado.svg" },
        falando: { arquivo: PASTA + "falando.svg" },
        apontando: { arquivo: PASTA + "apontando.svg", olhaPara: "esquerda" },
        corrigindo: { arquivo: PASTA + "corrigindo.svg" },
      },
      finalidades: { esperar: "parado", falar: "falando", apontar: "apontando", corrigir: "corrigindo" },
      reserva: "parado",
    },
  };
  var ATUAL = "provisoria";

  /* A pose que atende a finalidade, ou "" se a skin não tem nenhuma. */
  function resolver(skin, finalidade, quebradas) {
    var s = skin || {};
    var poses = s.poses || {};
    var usos = s.finalidades || {};
    var fora = quebradas || {};
    function serve(p) { return !!(p && poses[p] && poses[p].arquivo && !fora[p]); }
    var tentativas = (RESERVAS[finalidade] || RESERVAS.esperar).map(function (f) { return usos[f]; })
      .concat([s.reserva], Object.keys(poses));
    for (var i = 0; i < tentativas.length; i++) if (serve(tentativas[i])) return tentativas[i];
    return "";
  }

  /* O lugar do assistente. As poses ficam empilhadas e já carregadas:
     trocar é só mostrar outra, sem piscar nem mudar o tamanho dele.
     Decorativo (aria-hidden): a instrução está sempre em texto. */
  function criar(skin) {
    var U = global.RAMAUtil;
    var s = skin || SKINS[ATUAL];
    var quebradas = {};
    var imagens = {};
    var finalidade = "esperar";
    var lado = "esquerda";
    var caixa = U.el("span.assistente", { "aria-hidden": "true" });

    Object.keys(s.poses || {}).forEach(function (chave) {
      var pose = s.poses[chave];
      if (!pose || !pose.arquivo) return;
      var img = U.el("img.assistente__pose", {
        src: U.url(pose.arquivo), alt: "", draggable: "false", decoding: "async",
        onerror: function () { quebradas[chave] = true; pintar(); },
      });
      imagens[chave] = img;
      caixa.appendChild(img);
    });

    function pintar() {
      var escolhida = resolver(s, finalidade, quebradas);
      caixa.hidden = !escolhida;
      caixa.dataset.finalidade = finalidade;
      Object.keys(imagens).forEach(function (chave) {
        var ativa = chave === escolhida;
        var olha = s.poses[chave].olhaPara;
        imagens[chave].classList.toggle("assistente__pose--ativa", ativa);
        imagens[chave].classList.toggle("assistente__pose--espelhada", !!olha && olha !== lado);
      });
    }

    pintar();
    return {
      no: caixa,
      definir: function (f, paraOLado) {
        var novoLado = paraOLado || lado;
        if (f === finalidade && novoLado === lado) return;
        finalidade = f;
        lado = novoLado;
        pintar();
      },
    };
  }

  global.RAMAAssistente = { SKINS: SKINS, resolver: resolver, criar: criar, atual: function () { return SKINS[ATUAL]; } };
})(typeof window !== "undefined" ? window : globalThis);
