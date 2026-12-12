/* =====================================================================
   R.A.M.A. — o curso de BRUTAL (Corte Rápido)
   ---------------------------------------------------------------------
   Um capítulo essencial (jogar com a Sobrevivente) e cinco opcionais,
   sobre o motor de js/ajuda/curso.js. As práticas usam os controles de
   verdade da ficha e da Mesa da Diretora; o motor de regras é o de
   sempre (js/brutal/mesa.js), sem uma segunda implementação.

   ONDE O JOGO ACONTECE
     treino da ficha     os capítulos de uma Sobrevivente só (essencial,
                         testes, apegos): o Thriller de treino que toda
                         ficha sem campanha já tem, guardado na própria
                         ficha de exercício
     Thriller fictício   Encontro e Mesa da Diretora: várias Sobreviventes
                         e um Assassino, guardados no exercício (apoio
                         "thriller") e operados pela ficha e pela Mesa com
                         o mesmo motor (RAMABrutalThriller.usarExercicio).
                         Não é campanha: nada vai para o servidor além do
                         progresso do tutorial, e a perspectiva Diretora ×
                         Sobrevivente é simulação, sem permissão nenhuma
     criação             a janela de verdade (opcoes.exercicio em
                         brutal-criar.js), com o rascunho no exercício

   Os botões "Fazer a vez das fictícias" e "Diretora fictícia" do painel
   são a simulação declarada: passam a vez ou encerram pelo motor, com o
   papel da Diretora, sem rolar dados e com registro no Thriller.

   FONTES: BRUTAL — Corte Rápido, com as páginas conferidas no projeto
   (docs/BRUTAL.md). O que não tem página é funcionamento do RAMA; as
   leituras das lacunas aparecem como interpretação.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var F = global.RAMAFicha;
  var K = global.RAMACurso;
  var el = U.el;
  var ficha = K.ficha, $ = K.$, $$ = K.$$, botaoCom = K.botaoCom, caminho = K.caminho, pratica = K.pratica, lista = K.lista, fim = K.fim;

  function C() { return global.RAMABrutalCatalogo; }
  function M() { return global.RAMABrutalMesa; }
  function B() { return global.RAMABrutal; }
  function TH() { return global.RAMABrutalThriller; }
  function uiDaFicha() { return (global.RAMABrutalFicha && global.RAMABrutalFicha.ui) || {}; }
  function ctx() { return K.demo().ctx(); }

  /* As anotações da tentativa e o que o exercício guarda fora da ficha. */
  var memo = {};
  var apoio = {}, apoioMudou = function () {};

  function avisar(tipo) {
    try { document.dispatchEvent(new CustomEvent("rama:demo", { detail: { tipo: tipo } })); } catch (e) { /* sem CustomEvent */ }
  }
  function n(x, um, varios) { return x + " " + (x === 1 ? um : varios); }

  function fonte(paginas) {
    var A = global.RAMAAjuda;
    return el("p.tut-fonte", { texto: A.textoDaFonte(A.fonte("BRUTAL", { paginas: paginas })) });
  }
  function doRama(t) { return el("p.tut-fonte", { texto: "Funcionamento do RAMA" + (t ? ": " + t : "") }); }
  function leitura(t) { return el("p.tut-fonte", { texto: "Interpretação do RAMA: " + t }); }

  /* =================================================================
     AS FICHAS DE EXERCÍCIO
     ================================================================= */

  /* { nome, arquetipo, item, relacao, desejo, treino(estado, sobrevivente) } */
  function sobrevivente(o) {
    var bloco = B().normalizar({ arquetipo: o.arquetipo, pronomes: o.pronomes || "ela/dela", interprete: "",
      apegos: { item: { nome: o.item, texto: "" }, relacao: { nome: o.relacao, texto: "" }, desejo: { texto: o.desejo } } });
    var f = F.criarFicha({ tipoFicha: "brutal", nome: o.nome, brutal: bloco });
    if (o.treino) {
      var e = M().treino(f.brutal, "eu");
      e.sobreviventes.eu.nome = o.nome;
      o.treino(e, e.sobreviventes.eu);
      f.brutal.treino = M().normalizar(e);
    }
    return f;
  }
  /* Um capítulo de uma Sobrevivente só não tem Thriller fictício. */
  function soTreino(f) { delete apoio.thriller; return f; }

  function iva() {
    return soTreino(sobrevivente({ nome: "Iva Martins", arquetipo: "cetica", item: "Bloco de notas", relacao: "O irmão mais novo",
      desejo: "Provar que o fantasma do acampamento é um homem de verdade." }));
  }
  function bia() {
    return soTreino(sobrevivente({ nome: "Bia Rocha", arquetipo: "atleta", item: "Tênis de corrida", relacao: "A treinadora",
      desejo: "Ela trocou o resultado da última prova e ninguém sabe.",
      treino: function (e, s) {
        s.recursos = [{ id: "ex-lanterna", nome: "Lanterna", usos: 2 }];
        s.marcadores = [{ id: "ex-tornozelo", tipo: "condicao", nome: "Tornozelo torcido", valor: 5 }];
        s.incapacitados = ["ligeiro"];
      } }));
  }
  function caio() {
    return soTreino(sobrevivente({ nome: "Caio Lemos", arquetipo: "nerd", item: "Câmera instantânea", relacao: "A avó",
      desejo: "Ele apagou as fotos que provavam onde o primo estava naquela noite.",
      treino: function (e, s) { s.pilha = 5; s.pt = 4; } }));
  }

  /* ---------------- o treino da ficha ---------------- */
  function treino() { var b = ficha().brutal; return b.treino ? M().normalizar(b.treino) : M().treino(b, "eu"); }
  function eu() { var e = treino(); return { e: e, s: M().sob(e, "eu") || M().sobreviventeVazio("eu", ficha().nome) }; }
  function rolar() { return global.RAMABrutalTela ? global.RAMABrutalTela.rolador(6) : 1 + Math.floor(Math.random() * 6); }
  var DIRETORA = { diretora: true, pode: [] };
  /* "Trazer de volta" no treino: pelo motor, com o papel da mesa (o treino
     é de uma pessoa só) e registro, sem rolar nada. */
  function noTreino(op) {
    var b = ficha().brutal, e = treino();
    var r = M().aplicar(e, Object.assign({ quem: "eu" }, op), { diretora: true, pode: ["eu"] }, rolar);
    if (r.ok) b.treino = M().normalizar(e);
    return r;
  }
  function rolagensDe(e, id) { return e.rolagens.filter(function (r) { return r.quem === id; }); }
  function rolagem(e, id) { return id ? e.rolagens.filter(function (r) { return r.id === id; })[0] || null : null; }

  /* ---------------- o Thriller fictício ---------------- */
  function thriller() { return apoio.thriller && apoio.thriller.estado ? M().normalizar(M().copiar(apoio.thriller.estado)) : null; }
  function quem() { return apoio.thriller ? String(apoio.thriller.quem || "") : ""; }
  function perspectiva() { return apoio.thriller && apoio.thriller.perspectiva === "diretora" ? "diretora" : "sobrevivente"; }
  /* O que cabe na conta: o estado inteiro, com o registro mais curto. */
  function compacto(e) {
    var c = M().copiar(e);
    c.registro = (c.registro || []).slice(-40);
    c.privado = (c.privado || []).slice(-40);
    c.rolagens = (c.rolagens || []).slice(-12);
    return c;
  }
  function gravar(e) { apoio.thriller.estado = compacto(e); apoioMudou(); }
  function naMesa(e, op) { return M().aplicar(e, op, DIRETORA, rolar); }
  function figurante(e, id, nome, arquetipo, extra) {
    var s = M().sobreviventeVazio(id, nome);
    s.arquetipo = arquetipo;
    s.estilos = C().ARQUETIPOS[arquetipo].estilos.slice();
    e.sobreviventes[id] = Object.assign(s, extra || {});
  }
  function atualizarFicha() {
    var c = ctx();
    if (c.alterou) c.alterou();
    if (c.atualizar) c.atualizar(["bloco", "conteudo"]);
    else if (c.redesenhar) c.redesenhar();
  }

  /* O que a ficha e a Mesa usam no lugar do treino (brutal-comum.js). */
  var provedor = {
    tem: function () { return !!(apoio.thriller && apoio.thriller.estado && apoio.thriller.quem); },
    estado: function () { return thriller(); },
    quem: function () { return quem(); },
    perspectiva: function () { return perspectiva(); },
    podeTrocar: function () { return !!(apoio.thriller && apoio.thriller.podeTrocar); },
    trocarPerspectiva: function (p) { apoio.thriller.perspectiva = p === "diretora" ? "diretora" : "sobrevivente"; apoioMudou(); },
    gravar: function (e) { gravar(e); },
    aba: function () { return (apoio.thriller && apoio.thriller.mesaAba) || "jogo"; },
    lembrarAba: function (k) { apoio.thriller.mesaAba = String(k).slice(0, 20); apoioMudou(); avisar("mesa"); },
  };

  /* =================================================================
     RECONHECER A AÇÃO
     ================================================================= */

  function aoEvento(tipo, seletor, fn) {
    function h(ev) { var no = ev.target && ev.target.closest ? ev.target.closest(seletor) : null; if (no) setTimeout(function () { fn(no); }, 0); }
    document.addEventListener(tipo, h, true);
    return function () { document.removeEventListener(tipo, h, true); };
  }
  function responder(api, r) {
    if (api.jaFeito()) return;
    if (r === true) { api.feito(); api.redesenhar(); }
    else if (r && r.corrigir) api.corrigir(r.corrigir);
    else if (typeof r === "string" && r) api.orientar(r);
  }
  /* Uma prática que também confere quando a pessoa toca ou muda um
     controle que não avisa a ficha (as abas do cartão do Arquétipo, a
     Dificuldade). Com `vivo`, o painel acompanha cada ação no Thriller
     (de quem é a vez muda o que o painel oferece). */
  function praticar(p) {
    return pratica(Object.assign({}, p, {
      escutar: function (api) {
        var soltar = [];
        if (p.toques) soltar.push(aoEvento("click", p.toques, function () { responder(api, p.conferir({ tipo: "toque" }, api)); }));
        if (p.mudancas) soltar.push(aoEvento("change", p.mudancas, function () { responder(api, p.conferir({ tipo: "mudanca" }, api)); }));
        if (p.vivo) api.ouvir("brutal", function () { setTimeout(function () { if (!api.jaFeito()) api.redesenhar(); }, 0); });
        if (p.escutar) soltar.push(p.escutar(api));
        return function () { soltar.forEach(function (f) { if (f) f(); }); };
      },
    }));
  }

  function principal(j) { return $$(".r-modal__rodape .r-botao--principal", j).pop() || $$(".r-botao--principal", j).pop(); }
  function abaDoCartao(chave, depois) {
    return function () { return uiDaFicha().aba !== chave ? $('.brt-aba[data-aba="' + chave + '"]') : (depois ? depois() : null); };
  }
  function itemDoCartao(nome) {
    return $$(".brt-item").filter(function (i) { var t = $(".brt-item__nome", i); return t && t.textContent.trim() === nome; })[0] || null;
  }
  function botaoDoItem(nome) { var i = itemDoCartao(nome); return i ? $("button", i) : null; }
  function naFicha(alvo, janela) { return caminho({ alvo: alvo, janela: janela || principal }); }
  /* Na janela do teste: a caixa que a etapa pede, enquanto desmarcada; depois, Rolar. */
  function marcaOuRolar(er) {
    return function (j) { var m = $$(".r-marca", j).filter(function (l) { return er.test(l.textContent); })[0]; return m && !$("input", m).checked ? m : principal(j); };
  }

  /* As palavras de uma rolagem de verdade: o que saiu, o resultado e para
     onde foram as falhas. Nunca diz que todos os dados rolados se perdem. */
  function falhasDe(r) { return r.faces.filter(function (f) { return f < r.dificuldade; }).length; }
  function destinoDasFalhas(r, k) {
    if (!k) return "Nenhum dado falhou: todos continuam na Pilha Comum.";
    if (r.destino === "sacrificar") return (k === 1 ? "A falha foi SACRIFICADA: saiu" : k + " falhas foram SACRIFICADAS: saíram") + " da Pilha Comum para a Pilha da Diretora, como nas cenas Livre e Suspense.";
    if (r.destino === "descartar") return (k === 1 ? "A falha foi DESCARTADA: foi" : k + " falhas foram DESCARTADAS: foram") + " para a Pilha de Descarte" + (r.susto ? ", como em todo Teste de Susto" : "") + ".";
    return "As falhas ficam na Pilha Comum.";
  }
  function comentario(r) {
    if (!r) return "";
    var k = falhasDe(r), bons = r.faces.length - k;
    return "Você arriscou " + n(r.faces.length, "dado", "dados") + " (" + r.faces.join(", ") + "), com sucesso em " + r.dificuldade + "+: " +
      n(r.sucessos, "sucesso", "sucessos") + (r.complexo ? " num Teste Complexo" : "") + ", " + (r.superado ? "superado" : "falhou") + ". " +
      destinoDasFalhas(r, k) + (bons && k ? " " + (bons === 1 ? "O dado que deu sucesso continua" : "Os " + bons + " que deram sucesso continuam") + " com você." : "");
  }

  /* =================================================================
     1. JOGAR COM A SOBREVIVENTE (essencial)
     ================================================================= */

  function vantagemPossivel() {
    var x = eu(), e = x.e, s = x.s;
    if (s.teste) return true;
    if (M().vantagensDe(e, s).some(function (k) { return !M().motivoDaVantagem(e, s, k); })) return true;
    var possiveis = s.pt + (s.sessaoUsos["apego:item"] ? 0 : 2) + (s.sessaoUsos["apego:relacao"] ? 0 : 2);
    return possiveis >= 3;
  }
  function sustoDe(e) { return rolagensDe(e, "eu").filter(function (r) { return r.susto; }).pop() || null; }

  function sobreviventeCap() {
    return {
      id: "sobrevivente", roteiro: 1, minimo: 1, preparar: iva,
      repor: function (passo) {
        var x = eu();
        if (["teste", "susto"].indexOf(passo.id) >= 0 && x.s.pilha < 1 && !x.s.teste) noTreino({ tipo: "ajustar", alvo: "eu", campo: "pilha", delta: 2 });
        if (passo.id === "vantagem" && !vantagemPossivel()) noTreino({ tipo: "darPt", alvo: "eu", valor: Math.max(1, 3 - x.s.pt), motivo: "Trazer de volta (tutorial)" });
      },
      passos: [
        { id: "inicio", titulo: "O tabuleiro da Sobrevivente",
          texto: ["Iva Martins é uma Sobrevivente de exercício. O alto da ficha é o tabuleiro, e cada botão vira uma ação do mesmo motor que roda numa campanha.",
            lista([["À esquerda", "identidade e o Arquétipo: Vantagens, Habilidades, Ações, Iniciativa e Detalhes"], ["No meio", "Ferida, Marcadores, Recursos, Dificuldade, Rolagens e as pilhas"], ["À direita", "Pontos de Tensão e os botões de dados"]]),
            "Sem campanha, a ficha joga um treino, e você faz o papel da mesa. Numa campanha de BRUTAL, quem conduz é a Diretora.", doRama()] },
        praticar({ id: "arquetipo", titulo: "Arquétipo, Estilos e Habilidade",
          texto: ["O Arquétipo dá dois Estilos, uma Habilidade e a posição na Iniciativa. Iva é Cética: Firme e Sagaz.", fonte("p. 6 e 9")],
          tarefa: "abra Habilidades, no cartão do Arquétipo.", dica: "As abas ficam embaixo dos Estilos. Consultar não usa nada.",
          alvo: abaDoCartao("habilidades"), toques: ".brt-aba",
          conferir: function () { return uiDaFicha().aba === "habilidades" ? true : null; },
          feitoTexto: "Benefício da Dúvida não tem botão: aparece sozinho quando Iva rola um Teste de Susto. Os Apegos ficam em Detalhes." }),
        pratica({ id: "pilhas", titulo: "As quatro pilhas",
          texto: [lista([["Pilha Comum", "a dela, de 0 a 6 dados; os testes arriscam dados daqui"], ["Pilha de Fuga", "só existe num Encontro; completá-la é escapar"],
            ["Pilha de Descarte", "uma só, da mesa"], ["Pilha da Diretora", "recebe os dados sacrificados e paga as ações do Assassino"]]),
            "Dados Marcadores (Ferida, condições) não são pilhas: não rolam e não contam.", fonte("p. 3, 4 e 22")],
          tarefa: "abra a aba Thriller e ache a Pilha da Diretora e o Descarte do treino.", dica: "É a segunda aba, embaixo do tabuleiro.",
          alvo: caminho({ aba: "thriller", alvo: function () { return $(".brt-thriller"); } }),
          conferir: function () { return K.demo().aba() === "thriller" ? true : null; },
          feitoTexto: "No treino, a Diretora é só a contagem do que foi sacrificado. Numa campanha, o Thriller é o da mesa: pilhas, PT e Feridas desta ficha valem só ali." }),
        pratica({ id: "marcas", titulo: "Tensão, Ferida, Sequela e Marcadores", janelas: true,
          texto: [lista([["Pontos de Tensão", "a chama, de 0 a 10; vêm de Desafios e Apegos e pagam Vantagens"], ["Ferida", "um Dado Marcador que soma a cada ferimento"],
            ["Sequela", "o contador ao lado da Ferida"], ["Marcadores", "condições com valor de 1 a 6"]]), fonte("p. 3, 5 e 13")],
          tarefa: "toque no + dos Pontos de Tensão.", dica: "Fica ao lado da chama, à direita. Dá para cancelar a janela.",
          alvo: naFicha(function () { return $('button[aria-label="Pontos de Tensão +"]'); }, function (j) { return botaoCom("Cancelar", j); }),
          conferir: function (d) { return d.tipo === "janela" && /Pontos de Tensão/.test(d.titulo) ? true : null; },
          feitoTexto: "No treino, você faz a mesa e pode conceder PT. Numa campanha, só a Diretora concede, por Desafios." }),
        pratica({ id: "teste", titulo: "Abrir um teste",
          texto: ["Testar arrisca dados da Pilha Comum. O sucesso vem em 4 ou mais; um Estilo dela tira 1 da Dificuldade. Num teste comum, 1 sucesso basta.",
            "A janela mostra a Dificuldade e para onde vão as falhas antes de rolar: fora do Encontro, para a Diretora. Num teste pedido, a Diretora pode escolher outro destino.", fonte("p. 4 e 6")],
          tarefa: "toque em ROLAR, escolha um Estilo de Iva e quantos dados, confira a Dificuldade e role.", dica: "Firme ou Sagaz baixam para 3+. Falhar não atrapalha a prática.",
          tem: function () { var x = eu(); return x.s.pilha >= 1 || !!x.s.teste || !!memo.teste; },
          alvo: naFicha(function () { return $(".brt-grande--rolar"); }),
          conferir: function () {
            var x = eu();
            var feitos = rolagensDe(x.e, "eu").filter(function (r) { return !r.susto && !r.acao; });
            var bom = feitos.filter(function (r) { return r.estilo && x.s.estilos.indexOf(r.estilo) >= 0; }).pop();
            if (bom) { memo.teste = bom.id; return true; }
            if (memo.teste) return true;
            if (x.s.teste && x.s.teste.susto) return "Esse é um Teste de Susto, a próxima etapa. Decida no alto da ficha e role um teste comum.";
            if (feitos.length) return "Esse teste foi sem um Estilo de Iva, e a Dificuldade ficou em 4+. Role outro escolhendo Firme ou Sagaz.";
            return null;
          },
          feitoTexto: function () { return comentario(rolagem(eu().e, memo.teste)) + " Falhar faz parte do jogo: a prática vale do mesmo jeito."; } }),
        pratica({ id: "susto", titulo: "Teste de Susto",
          texto: ["O Teste de Susto usa 1 dado, e a falha é DESCARTADA: vai para a Pilha de Descarte, não para a Diretora.",
            "A Habilidade de Iva deixa repetir o Susto. Por isso o resultado espera a decisão dela antes de valer.", fonte("p. 4 e 9")],
          tarefa: "role um Teste de Susto.", dica: "Na janela do ROLAR, marque “É um Teste de Susto”.",
          tem: function () { var x = eu(); return x.s.pilha >= 1 || !!x.s.teste || !!sustoDe(x.e); },
          alvo: naFicha(function () { return $(".brt-grande--rolar"); }, marcaOuRolar(/Susto/)),
          conferir: function () {
            var x = eu();
            if ((x.s.teste && x.s.teste.susto) || sustoDe(x.e)) return true;
            if (x.s.teste) return "Há um teste esperando a decisão: confirme no alto da ficha antes do Susto.";
            return null;
          },
          feitoTexto: function () {
            var x = eu();
            return x.s.teste ? "O dado rolou, mas o teste ainda não terminou: nada saiu da pilha. No alto da ficha, a decisão espera. Se recarregar a página agora, as mesmas faces voltam." : "O Susto já foi decidido.";
          } }),
        pratica({ id: "decidir", titulo: "Rolar não é finalizar",
          texto: ["Repetir rola o dado de novo, uma vez só. Confirmar fecha o teste com o que está na mesa. Só então a falha sai da pilha."],
          tarefa: "decida: repita o Susto ou confirme o resultado.", dica: "Os botões estão no aviso, no alto da ficha.",
          alvo: naFicha(function () { return $(".brt-pendente .r-botao--principal"); }),
          conferir: function () {
            var x = eu();
            if (x.s.teste) return null;
            var r = sustoDe(x.e);
            if (r) { memo.susto = r.id; return true; }
            return memo.susto ? true : null;
          },
          feitoTexto: function () {
            var r = rolagem(eu().e, memo.susto);
            if (!r) return "O teste foi fechado.";
            return "O Susto ficou em " + r.faces[0] + " (sucesso em " + r.dificuldade + "+): " + (r.superado ? "superado. O dado continua com Iva." : "falhou. " + destinoDasFalhas(r, 1)) +
              (r.repetido ? " O Benefício da Dúvida já foi usado neste teste." : "");
          } }),
        pratica({ id: "apego", titulo: "Usar um Apego",
          texto: [lista([["Item Icônico", "+2 PT, uma vez por sessão"], ["Relação Afetiva", "+2 PT, uma vez por sessão"], ["Desejo Obscuro", "+3 PT, uma vez só, para sempre"]]),
            "Usar um Apego é trazê-lo para a cena. O R.A.M.A. conta os PT e o limite.", fonte("p. 7")],
          tarefa: "em Detalhes, use o Item Icônico ou a Relação Afetiva.", dica: "Detalhes é a última aba do cartão do Arquétipo.",
          alvo: naFicha(abaDoCartao("detalhes", function () { return botaoDoItem("Item Icônico: Bloco de notas") || botaoDoItem("Relação Afetiva: O irmão mais novo"); })),
          toques: ".brt-aba",
          conferir: function () {
            var s = eu().s;
            if (memo.apego || s.sessaoUsos["apego:item"] || s.sessaoUsos["apego:relacao"]) { memo.apego = true; return true; }
            if (s.desejoRevelado) return "O Desejo também rende PT, mas uma vez só, para sempre. Para esta prática, use o Item Icônico ou a Relação Afetiva.";
            return null;
          },
          feitoTexto: "+2 PT. O mesmo botão agora diz que o Apego já foi usado nesta sessão: o limite também aparece junto." }),
        praticar({ id: "indisponivel", titulo: "Quando algo não pode",
          texto: ["Ação indisponível fica com o botão apagado e o motivo escrito embaixo. No celular também, sem precisar passar o mouse."],
          tarefa: "abra Vantagens e ache por que Tratar Feridas está indisponível.", dica: "Vantagens é a primeira aba do cartão do Arquétipo.",
          alvo: abaDoCartao("vantagens", function () { var i = itemDoCartao("Tratar Feridas"); return i ? $(".brt-motivo", i) || i : null; }),
          toques: ".brt-aba",
          conferir: function (d) {
            if (d.tipo === "toque" && uiDaFicha().aba === "vantagens") memo.motivo = true;
            return memo.motivo ? true : null;
          },
          feitoTexto: "O Corte Rápido manda conferir o custo de Tratar Feridas numa descrição que não traz o número. O R.A.M.A. não inventa: fica indisponível até a Diretora definir o custo nas Lacunas da Mesa." }),
        pratica({ id: "vantagem", titulo: "Usar uma Vantagem",
          texto: ["Vantagens valem fora do Encontro, custam Pontos de Tensão e voltam pela recarga. Em cada uma, a chama é o custo e a etiqueta é a recarga.", fonte("p. 8")],
          tarefa: "use uma Vantagem disponível.",
          dica: "Com 2 PT, Resistir à Dor serve se a Pilha Comum tiver menos de 6 dados. Com o outro Apego, você chega a 4 PT e Caçar Recursos (3 PT) também fica disponível.",
          tem: function () { return !!memo.vantagem || vantagemPossivel(); },
          alvo: naFicha(abaDoCartao("vantagens", function () { return $$(".brt-item button").filter(function (b) { return !b.disabled && b.textContent.trim() === "Usar"; })[0] || null; })),
          conferir: function (d) {
            if (d.tipo === "brutal" && d.ok && d.op.tipo === "vantagem") memo.vantagem = d.op.chave.slice(0, 40);
            if (!memo.vantagem) { var s = eu().s; var k = Object.keys(s.usos).filter(function (u) { return /^v:/.test(u); })[0]; if (k) memo.vantagem = k.slice(2, 42); }
            return memo.vantagem ? true : null;
          },
          feitoTexto: function () {
            var x = eu(), k = memo.vantagem, v = k && M().definicaoDaVantagem(x.e, k);
            if (!v) return "A Vantagem foi usada.";
            var rec = (C().RECARGAS[M().recargaDaVantagem(x.e, k)] || {}).nome || "";
            return v.nome + (v.custo ? ": custou " + v.custo + " PT" : "") + ". Recarga: " + rec + ". Ela fica marcada como usada até lá.";
          } }),
        fim(["Você já joga com a ficha: testes, Susto, Apegos e Vantagens, sabendo para onde vão os dados.",
          "Os capítulos opcionais aprofundam testes, recargas, o Encontro com outras Sobreviventes e a Mesa da Diretora."]),
      ],
    };
  }

  /* =================================================================
     2. CRIAÇÃO E IDENTIDADE
     ================================================================= */

  function rascunho() { return apoio.criacao || {}; }
  function abrirCriacao(api) {
    if (K.janela() || !global.RAMABrutalCriar) return;
    if (!apoio.criacao) { apoio.criacao = { arquetipo: "", nome: "" }; apoioMudou(); }
    global.RAMABrutalCriar.abrir({ exercicio: {
      rascunho: apoio.criacao,
      aoMudar: function (r) { apoio.criacao = r; apoioMudou(); avisar("criacao"); },
      aoCriar: function (f) {
        delete apoio.criacao;
        memo.criada = true;
        K.demo().trocarFicha(soTreino(f));
        ctx().alterou();
        apoioMudou();
        api.redesenhar();
        avisar("criacao");
      },
    } });
    avisar("criacao");
  }
  function botaoDaCriacao(api) {
    if (memo.criada) return null;
    return el("button.r-botao.r-botao--mini.r-botao--principal.tut__abrir", { type: "button", texto: apoio.criacao ? "Continuar a criação" : "Abrir a criação", onclick: function () { abrirCriacao(api); } });
  }
  function naCriacao(alvo) { return function () { var j = K.janela(); return j ? K.visivel(alvo(j)) || null : null; }; }
  var CAMPOS_DA_CRIACAO = [["nome", "Nome"], ["item", "Item Icônico"], ["relacao", "Relação Afetiva"], ["desejo", "Desejo Obscuro"]];
  function faltamNaCriacao() { var r = rascunho(); return CAMPOS_DA_CRIACAO.filter(function (c) { return !String(r[c[0]] || "").trim(); }); }

  function criacao() {
    return {
      id: "criacao", roteiro: 1, minimo: 1, preparar: iva,
      passos: [
        pratica({ id: "abrir", titulo: "A criação de verdade", conteudo: botaoDaCriacao,
          texto: ["É a mesma janela de Personagens → Novo personagem. Aqui ela termina numa ficha de exercício: nada entra nos seus personagens."],
          tarefa: "abra a criação.", dica: "Use o botão deste painel. Se fechar a janela, o rascunho continua.",
          alvo: function () { return null; },
          conferir: function () { return memo.criada || apoio.criacao ? true : null; },
          feitoTexto: "Uma pergunta só: quem é você? O resto vem embaixo." }),
        pratica({ id: "arquetipo", titulo: "Escolher o Arquétipo", conteudo: botaoDaCriacao,
          texto: ["Nada é sorteado: Estilos, Habilidade, Vantagens de Estilo e Iniciativa vêm do Arquétipo.", fonte("p. 6 e 9–12")],
          tarefa: "escolha uma carta.", dica: "A carta escolhida mostra embaixo o que o Arquétipo dá.",
          alvo: naCriacao(function (j) { return $('.brt-carta[aria-checked="false"]', j); }),
          conferir: function () { return memo.criada || rascunho().arquetipo ? true : null; },
          feitoTexto: "Trocar de carta depois não perde o que você escreveu." }),
        pratica({ id: "identidade", titulo: "Nome e Apegos", conteudo: botaoDaCriacao,
          texto: ["Os Apegos dizem o que importa para ela e rendem Pontos de Tensão no jogo. O Desejo Obscuro é segredo.", fonte("p. 7")],
          tarefa: "dê um nome e escreva os três Apegos.", dica: "O que você escreve fica no rascunho, mesmo pausando.",
          alvo: naCriacao(function (j) { var f = faltamNaCriacao()[0]; return f ? K.campo(f[1], j) : null; }),
          conferir: function () {
            if (memo.criada) return true;
            var faltam = faltamNaCriacao();
            if (!faltam.length) return true;
            return faltam.length < CAMPOS_DA_CRIACAO.length ? "Falta: " + faltam.map(function (c) { return c[1]; }).join(", ") + "." : null;
          },
          feitoTexto: "Pronomes e intérprete são opcionais." }),
        pratica({ id: "criar", titulo: "Criar a ficha de exercício", conteudo: botaoDaCriacao,
          texto: ["Sem campanha, a ficha nasce com um treino. Numa conta de verdade, aqui também se escolhe a campanha."],
          tarefa: "crie a ficha de exercício.", dica: "É o último botão da janela.",
          alvo: naCriacao(principal),
          conferir: function () { return memo.criada ? true : null; },
          feitoTexto: "Esta ficha existe só no tutorial." }),
        pratica({ id: "conferir", titulo: "A ficha nova",
          texto: ["Toda Sobrevivente começa um Thriller com 6 dados e 0 Pontos de Tensão.", fonte("p. 3 e 5")],
          tem: function () { return !!memo.criada; }, refazer: function () { memo.criada = true; },
          tarefa: "abra a aba Thriller e veja o treino da ficha nova.", dica: "É a segunda aba, embaixo do tabuleiro.",
          alvo: caminho({ aba: "thriller", alvo: function () { return $(".brt-thriller"); } }),
          conferir: function () { return memo.criada && K.demo().aba() === "thriller" ? true : null; },
          feitoTexto: "Em Personagens → Novo personagem, a mesma janela cria a ficha de verdade." }),
        fim(["Você passou pela criação inteira. Para valer, abra Personagens e toque em Novo personagem."]),
      ],
    };
  }

  /* =================================================================
     3. TESTES, RECURSOS E HABILIDADES
     ================================================================= */

  function lanterna(s) { return s.recursos.filter(function (r) { return r.nome === "Lanterna"; })[0] || null; }
  function gastou(s) { var l = lanterna(s); return !l || l.usos < 2; }
  function ultimo(e, filtro) { return rolagensDe(e, "eu").filter(filtro).pop() || null; }

  function exemploComplexo() {
    var exemplos = [[5, 2, 1], [5, 4, 1], [6, 5, 4]];
    return el("div.tut-exemplo", { role: "group", "aria-label": "Exemplo ilustrativo de Teste Complexo" }, [
      el("p.t-mini", { texto: "Exemplo ilustrativo, não é uma rolagem: três dados com sucesso em 4+." }),
      lista(exemplos.map(function (f) {
        var c = M().contar({ faces: f, dificuldade: 4, complexo: true, garantidos: 0 });
        return [f.join(", "), n(c.total, "sucesso", "sucessos") + ": " + (c.superado ? "supera" : "falha")];
      })),
    ]);
  }

  function testes() {
    return {
      id: "testes", roteiro: 1, minimo: 1, preparar: bia,
      repor: function (passo) {
        var s = eu().s;
        if (passo.id === "recurso" && !lanterna(s)) noTreino({ tipo: "recurso", nome: "Lanterna", usos: 2 });
        if (["recurso", "complexo", "susto"].indexOf(passo.id) >= 0 && eu().s.pilha < 1 && !s.teste) noTreino({ tipo: "ajustar", alvo: "eu", campo: "pilha", delta: 2 });
      },
      passos: [
        praticar({ id: "dificuldade", titulo: "O que muda a Dificuldade",
          texto: [lista([["Base", "sucesso em 4+"], ["Estilo dela", "−1"], ["Cada Recurso usado", "−1"], ["Estilo incapacitado", "não reduz"]]),
            "Exemplo preparado: Bia Rocha é Atleta (Potente e Ligeiro), com Ligeiro incapacitado.", fonte("p. 4, 6 e 8")],
          tarefa: "no cartão Dificuldade, escolha Ligeiro e depois Potente, e compare.", dica: "O número grande é “Acima de”: o dado precisa passar dele.",
          alvo: function () { return $(".brt-dificuldade select"); }, mudancas: ".brt-dificuldade select",
          conferir: function () {
            var est = uiDaFicha().estilo;
            if (est === "ligeiro") memo.incapacitado = true;
            if (est === "potente") memo.seu = true;
            if (memo.incapacitado && memo.seu) return true;
            if (memo.incapacitado) return "Ligeiro está incapacitado: a Dificuldade ficou em 4+. Agora escolha Potente.";
            if (memo.seu) return "Potente é dela: a Dificuldade baixou para 3+. Agora veja Ligeiro.";
            return null;
          },
          feitoTexto: "Com o Estilo incapacitado, a Vantagem dele também não vale. Tomar Jeito recupera o Estilo." }),
        pratica({ id: "recurso", titulo: "Um Recurso no teste",
          texto: ["Recursos têm usos, e cada um marcado no teste tira 1 da Dificuldade. Bia tem uma Lanterna com 2 usos.",
            "Bia é Atleta: com um Dado Marcador, a Resiliência deixa trocar um dado rolado pelo valor do marcador. Por isso o teste dela espera uma decisão.", fonte("p. 8 e 9")],
          tarefa: "role um teste com a Lanterna marcada.", dica: "Na janela do ROLAR, marque a Lanterna embaixo do Estilo.",
          tem: function () { var s = eu().s; return !!memo.lanterna || !!s.teste || (!!lanterna(s) && s.pilha >= 1); },
          alvo: naFicha(function () { return $(".brt-grande--rolar"); }, marcaOuRolar(/Lanterna/)),
          conferir: function () {
            var s = eu().s;
            if ((s.teste && s.teste.recursos.some(function (id) { var l = lanterna(s); return l && l.id === id; })) || (lanterna(s) && lanterna(s).usos < 2)) { memo.lanterna = true; return true; }
            if (memo.lanterna) return true;
            if (s.teste) return "O teste espera a decisão, mas sem a Lanterna. Confirme este no alto da ficha e role outro marcando a Lanterna.";
            return null;
          },
          feitoTexto: function () {
            var s = eu().s, l = lanterna(s);
            return s.teste ? "O teste rolou e espera a decisão de Bia. A Lanterna continua com " + n(l ? l.usos : 0, "uso", "usos") + ": nada é gasto antes de o resultado ser confirmado." : "O uso da Lanterna já foi descontado.";
          } }),
        pratica({ id: "finalizar", titulo: "Rolar e finalizar",
          texto: ["Enquanto a decisão espera, nada sai da pilha e nenhum Recurso é gasto. Recarregar a página traz as mesmas faces.",
            "Trocar um dado pela Resiliência (toque no dado, escolha o marcador) ou confirmar fecha o teste."],
          tarefa: "decida: troque um dado pelo marcador ou confirme.", dica: "Os botões estão no aviso, no alto da ficha.",
          tem: function () { var s = eu().s; return !!s.teste || gastou(s) || !!memo.finalizado || (!!lanterna(s) && s.pilha >= 1); },
          alvo: naFicha(function () { return $(".brt-pendente .r-botao--principal") || $(".brt-grande--rolar"); }, marcaOuRolar(/Lanterna/)),
          conferir: function () {
            var x = eu();
            if (x.s.teste) return null;
            if (gastou(x.s) || memo.finalizado) {
              if (!memo.finalizado) { var r = ultimo(x.e, function (y) { return !y.susto; }); memo.finalizado = r ? r.id : "sim"; }
              return true;
            }
            return "Não há teste esperando: role um com a Lanterna marcada, como na etapa anterior, e decida aqui.";
          },
          feitoTexto: function () {
            var x = eu(), l = lanterna(x.s), r = rolagem(x.e, memo.finalizado);
            return "Agora sim: a Lanterna ficou com " + n(l ? l.usos : 0, "uso", "usos") + ". " + (r ? comentario(r) : "") +
              (x.s.usos["h:resiliencia"] ? " A Resiliência foi usada e volta no fim de um Encontro." : "");
          } }),
        pratica({ id: "complexo", titulo: "Teste Complexo", conteudo: exemploComplexo,
          texto: ["No Teste Complexo, os sucessos têm de ser exatamente 2: 1 falha, 2 supera, 3 falha. A Diretora diz quando um teste é Complexo.", fonte("p. 4")],
          tarefa: "role um Teste Complexo.", dica: "Na janela do ROLAR, marque “Teste Complexo”. Com 3 dados ou mais, dá para passar do ponto.",
          tem: function () { var x = eu(); return !!memo.complexo || !!x.s.teste || x.s.pilha >= 1; },
          alvo: naFicha(function () { return $(".brt-grande--rolar"); }, marcaOuRolar(/Complexo/)),
          conferir: function () {
            var x = eu();
            var r = ultimo(x.e, function (y) { return y.complexo && !y.susto; });
            if (r) { memo.complexo = r.id; return true; }
            if (memo.complexo) return true;
            if (x.s.teste && x.s.teste.complexo) return "O Teste Complexo rolou e espera a decisão de Bia: confirme no alto da ficha.";
            return null;
          },
          feitoTexto: function () {
            var r = rolagem(eu().e, memo.complexo);
            if (!r) return "O Teste Complexo foi resolvido.";
            return "Você tirou " + n(r.sucessos, "sucesso", "sucessos") + ": " + (r.sucessos === 2 ? "exatamente 2, superado." : r.sucessos > 2 ? "passou de 2, e num Complexo isso é falha." : "menos de 2, falhou.") + " " + destinoDasFalhas(r, falhasDe(r));
          } }),
        pratica({ id: "susto", titulo: "Teste de Susto, até o fim",
          texto: ["O Susto usa sempre 1 dado, e a falha vai para o Descarte. Estilo e Recursos continuam valendo na Dificuldade.", fonte("p. 4")],
          tarefa: "role um Teste de Susto e finalize.", dica: "Marque “É um Teste de Susto” na janela do ROLAR.",
          tem: function () { var x = eu(); return !!memo.sustoFim || !!x.s.teste || x.s.pilha >= 1; },
          alvo: naFicha(function () { return $(".brt-pendente .r-botao--principal") || $(".brt-grande--rolar"); }, marcaOuRolar(/Susto/)),
          conferir: function () {
            var x = eu();
            var r = ultimo(x.e, function (y) { return y.susto; });
            if (r) { memo.sustoFim = r.id; return true; }
            if (memo.sustoFim) return true;
            if (x.s.teste && x.s.teste.susto) return "O Susto rolou: decida no alto da ficha para terminar.";
            return null;
          },
          feitoTexto: function () { var r = rolagem(eu().e, memo.sustoFim); return r ? "O Susto ficou em " + r.faces[0] + ": " + (r.superado ? "superado." : "falhou. " + destinoDasFalhas(r, 1)) : "O Susto foi resolvido."; } }),
        fim(["Comum, Complexo e Susto; Estilos, Recursos e um resultado que espera decisão. Falhar continua sendo parte do jogo, nunca um erro do tutorial."]),
      ],
    };
  }

  /* =================================================================
     4. APEGOS, TENSÃO E VANTAGENS
     ================================================================= */

  function ptPossiveis(s) {
    return s.pt + (s.sessaoUsos["apego:item"] ? 0 : 2) + (s.sessaoUsos["apego:relacao"] ? 0 : 2) + (s.desejoRevelado ? 0 : 3);
  }

  function apegos() {
    return {
      id: "apegos", roteiro: 1, minimo: 1, preparar: caio,
      repor: function (passo) {
        var s = eu().s;
        var precisa = passo.id === "planejar" ? 3 : passo.id === "choque" ? 6 : 0;
        if (precisa && ptPossiveis(s) < precisa) noTreino({ tipo: "darPt", alvo: "eu", valor: precisa - s.pt, motivo: "Trazer de volta (tutorial)" });
      },
      passos: [
        pratica({ id: "item", titulo: "Apegos de sessão",
          texto: ["Item Icônico e Relação Afetiva rendem +2 PT, uma vez por sessão cada. Caio Lemos é Nerd e começa com 4 PT.", fonte("p. 7")],
          tarefa: "em Detalhes, use o Item Icônico ou a Relação Afetiva.", dica: "Detalhes é a última aba do cartão do Arquétipo.",
          alvo: naFicha(abaDoCartao("detalhes", function () { return botaoDoItem("Item Icônico: Câmera instantânea"); })),
          conferir: function () {
            var s = eu().s;
            if (memo.apego || s.sessaoUsos["apego:item"] || s.sessaoUsos["apego:relacao"]) { memo.apego = true; return true; }
            if (s.desejoRevelado) return "Esse foi o Desejo Obscuro, que tem etapa própria. Para esta, use o Item ou a Relação.";
            return null;
          },
          feitoTexto: "+2 PT. O botão mostra “Já usado nesta sessão” até a próxima sessão." }),
        pratica({ id: "planejar", titulo: "Uma Vantagem com efeito pendente",
          texto: ["Planejar Fuga (Ligeiro, 3 PT) não age na hora: no começo do próximo Encontro, deixa mover 1 dado para a Pilha de Fuga.", fonte("p. 8"),
            leitura("a recarga do Planejar Fuga traz “6 pts” no Corte Rápido. Até a Diretora escolher outra nas Lacunas, vale até o efeito pendente ser usado.")],
          tarefa: "use Planejar Fuga.", dica: "Está em Vantagens, com a chama do custo à esquerda.",
          tem: function () { var s = eu().s; return !!memo.planejou || s.pendentes.planejarFuga || ptPossiveis(s) >= 3; },
          alvo: naFicha(abaDoCartao("vantagens", function () { return botaoDoItem("Planejar Fuga"); })),
          conferir: function () {
            if (eu().s.pendentes.planejarFuga) memo.planejou = true;
            return memo.planejou ? true : null;
          },
          feitoTexto: "O efeito ficou pendente: o botão agora diz “Já há uma fuga planejada para o próximo Encontro”. No Encontro, um botão no alto da ficha move o dado." }),
        pratica({ id: "sessao", titulo: "Sessão, Encontro, uma vez só",
          texto: [lista([["Início de uma sessão", "Item Icônico e Relação Afetiva"], ["Fim de um Encontro", "Resistir à Dor, Surpreender, Compartilhar Forças"],
            ["Encontro, Livre", "Choque de Realidade"], ["Uma vez só", "Desejo Obscuro"]]), fonte("p. 7 e 8")],
          tarefa: "na aba Thriller, comece uma Nova sessão do treino.", dica: "É um dos botões do painel do treino.",
          alvo: caminho({ aba: "thriller", alvo: function () { return botaoCom("Nova sessão"); } }),
          conferir: function () { return eu().e.sessao >= 2 ? true : null; },
          feitoTexto: function () { return "Sessão " + eu().e.sessao + ": o Item Icônico e a Relação Afetiva voltaram. O Planejar Fuga continua pendente, porque espera um Encontro."; } }),
        pratica({ id: "desejo", titulo: "Revelar o Desejo Obscuro",
          texto: ["O Desejo Obscuro rende +3 PT uma vez só. Revelado, não volta em sessão nenhuma nem em outro Thriller, e a revelação fica gravada na ficha.", fonte("p. 7"),
            "Aqui, só a ficha de exercício muda. Os seus personagens não mudam."],
          tarefa: "em Detalhes, revele o Desejo Obscuro de Caio.", dica: "O botão pede confirmação, com o aviso de que é para sempre.",
          alvo: naFicha(abaDoCartao("detalhes", function () { var i = $$(".brt-item").filter(function (x) { return /Desejo Obscuro/.test(x.textContent); })[0]; return i ? $("button", i) : null; })),
          conferir: function () { return ficha().brutal.apegos.desejo.revelado ? true : null; },
          feitoTexto: "+3 PT. Na aba Sobrevivente, o Desejo aparece como revelado, com a data. Uma Nova sessão não traz ele de volta." }),
        pratica({ id: "choque", titulo: "Pré-requisitos preparados",
          texto: ["Choque de Realidade custa 6 PT e dá +1 dado na Pilha Comum. Caio começou com menos de 6 dados, e os Apegos de hoje bastam para os PT: nada depende de sorte.",
            "Numa mesa, usar Choque de Realidade dá 1 Ponto de Horror à Diretora.", fonte("p. 8 e 12")],
          tarefa: "use Choque de Realidade.", dica: "Precisa de 6 PT e de menos de 6 dados. Se faltar PT, o motivo aparece embaixo do botão.",
          tem: function () { var s = eu().s; return !!memo.choque || !!s.usos["v:choqueDeRealidade"] || (ptPossiveis(s) >= 6 && s.pilha < 6); },
          alvo: naFicha(abaDoCartao("vantagens", function () { return botaoDoItem("Choque de Realidade"); })),
          conferir: function () { if (eu().s.usos["v:choqueDeRealidade"]) memo.choque = true; return memo.choque ? true : null; },
          feitoTexto: "−6 PT e +1 dado. A recarga “Encontro, Livre” volta quando um Encontro acaba ou uma cena Livre começa (leitura do RAMA)." }),
        fim(["Custos, recargas e efeitos pendentes ficam escritos em cada Vantagem. O Desejo Obscuro é o único que nunca volta."]),
      ],
    };
  }

  /* =================================================================
     5. ENCONTRO, COOPERAÇÃO E FUGA (Thriller fictício)
     ================================================================= */

  function lia() {
    return sobrevivente({ nome: "Lia Prado", arquetipo: "heroina", item: "Apito de salva-vidas", relacao: "A irmã caçula",
      desejo: "Ela deixou o amigo para trás no incêndio do ano passado." });
  }
  function thrillerDoEncontro() {
    var e = M().estadoVazio();
    figurante(e, "ex-lia", "Lia Prado", "heroina", { pilha: 4, pt: 2 });
    figurante(e, "ex-teo", "Téo Vidal", "inocente", { pilha: 2 });
    figurante(e, "ex-rafa", "Rafa Nunes", "nerd", { pilha: 5 });
    e.descarte = 2;
    naMesa(e, { tipo: "configurarAssassino", modelo: "bruto", aplicarPilha: true });
    naMesa(e, { tipo: "iniciarEncontro", participantes: ["ex-lia", "ex-teo", "ex-rafa"], meta: 3 });
    return { versao: 1, quem: "ex-lia", perspectiva: "sobrevivente", podeTrocar: false, mesaAba: "jogo", estado: compacto(M().normalizar(e)) };
  }
  function prepararEncontro() { var f = lia(); apoio.thriller = thrillerDoEncontro(); return f; }

  function ela(e) { return M().sob(e, quem()); }
  function podeAgir(e) { return !!(e && e.encontro && M().emEncontro(e, ela(e))); }
  /* A vez das fictícias: cada uma passa a vez, e o Assassino também. */
  function passarAteEla(e) {
    for (var i = 0; i < 12 && e.encontro && M().daVez(e) !== quem() && M().emEncontro(e, ela(e)); i++) {
      if (!naMesa(e, { tipo: "passarVez" }).ok) break;
    }
  }
  /* "Trazer de volta" no Encontro: um Encontro novo com as mesmas, se o
     outro acabou; dados para ela, se a pilha esvaziou; a vez dela. */
  function retomarEncontro(meta) {
    if (!apoio.thriller) apoio.thriller = thrillerDoEncontro();
    var e = thriller(), s = ela(e);
    if (s.situacao === "morta") naMesa(e, { tipo: "situacao", alvo: s.id, situacao: "viva" });
    if (!e.encontro) {
      var ids = M().naCena(e).filter(function (y) { return y.situacao === "viva"; }).map(function (y) { return y.id; });
      var menor = Math.min.apply(null, ids.map(function (id) { return M().sob(e, id).pilha; }));
      if (!(e.diretora.pilha > menor)) naMesa(e, { tipo: "ajustarDiretora", campo: "pilha", delta: menor + 1 - e.diretora.pilha });
      naMesa(e, { tipo: "iniciarEncontro", participantes: ids, meta: e.lacunas.ultimaMeta || meta || 3 });
    }
    if (ela(e).pilha < 1) naMesa(e, { tipo: "ajustar", alvo: quem(), campo: "pilha", delta: 2 });
    passarAteEla(e);
    gravar(e);
  }

  /* A simulação declarada do painel: a vez das fictícias e a Diretora
     fictícia encerrando o Encontro. Pelo motor, com registro. */
  function simularVez() { var x = thriller(); if (!x) return; passarAteEla(x); gravar(x); atualizarFicha(); }
  function simularEncerramento() {
    var x = thriller();
    if (!x || !x.encontro) return;
    naMesa(x, { tipo: "encerrarEncontro", motivo: "decisão da Diretora (simulação do tutorial)." });
    gravar(x); atualizarFicha();
  }

  function vezDasFicticias(api) {
    var e = thriller();
    if (!e || !e.encontro) return null;
    var s = ela(e);
    if (!M().emEncontro(e, s)) return el("p.t-mini", { texto: s && s.situacao === "fugiu" ? s.nome + " escapou deste Encontro." : "Ela não está neste Encontro." });
    var vez = M().daVez(e);
    if (vez === quem()) return el("p.t-mini", { texto: "É a vez de " + s.nome + " (rodada " + e.encontro.rodada + ")." });
    return el("div.tut-atalhos", {}, [
      el("p.t-mini", { texto: "Agora é a vez " + (vez === "assassino" ? "do Assassino" : "de " + M().sob(e, vez).nome) + ". Simulação: as outras Sobreviventes e o Assassino são fictícios. O botão passa a vez de cada um, sem rolar dados, até chegar a " + s.nome + "." }),
      el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Fazer a vez das fictícias", onclick: function () { simularVez(); api.redesenhar(); } }),
    ]);
  }
  function outraAcao(d, esperada) {
    return d.tipo === "brutal" && d.ok && d.op.tipo === "acaoEncontro" && d.op.acao !== esperada
      ? "Essa Ação também vale no jogo. Para esta prática, espere a sua vez (botão do painel) e use a pedida." : null;
  }
  function acaoNaFicha(nome) { return function () { var i = itemDoCartao(nome); return i ? $("button", i) : null; }; }

  function encontro() {
    return {
      id: "encontro", roteiro: 1, minimo: 1, preparar: prepararEncontro,
      carregar: function () { return global.RAMATutorial.carregar(["js/brutal/telas/campanha-brutal.js"]); },
      repor: function (passo) { if (["ajudar", "folego", "fuga"].indexOf(passo.id) >= 0) retomarEncontro(3); },
      passos: [
        praticar({ id: "vez", titulo: "A vez de cada uma",
          texto: ["Este Thriller é fictício: Lia Prado (esta ficha), Téo Vidal e Rafa Nunes contra o Bruto, um Assassino pronto. O Encontro já começou.",
            "Cada uma age na sua vez, pela Iniciativa do Arquétipo, e o Assassino é sempre o último. A faixa do alto diz de quem é a vez.", fonte("p. 21")],
          tarefa: "abra Iniciativa, no cartão do Arquétipo.", dica: "A vez atual aparece marcada na lista.",
          alvo: abaDoCartao("iniciativa"), toques: ".brt-aba",
          conferir: function () { return uiDaFicha().aba === "iniciativa" ? true : null; },
          feitoTexto: "Heroína é a primeira da Iniciativa. Depois vêm Téo, Rafa e o Bruto." }),
        praticar({ id: "acoes", titulo: "Teste × Ação de Encontro",
          texto: ["No Encontro, o ROLAR comum fica indisponível: na sua vez, você escolhe uma Ação de Encontro, ou responde a um teste que a Diretora pedir. Vantagens também não valem.",
            lista([["Ajudar Alguém", "teste no Estilo apropriado; cada sucesso vira um dado doado"], ["Arriscar Tudo", "sem teste: descarta a Pilha Comum para alguém escapar; uma vez por Encontro e por sessão, e nunca sendo a última na cena"],
              ["Distrair", "Complexo Desenrolado; encarece o MATAR"], ["Partir Para Cima", "Potente; o sucesso faz a Diretora descartar 1 dado"],
              ["Recuperar Fôlego", "sem teste: +1 dado"], ["Vazar Dali", "Ligeiro; os sucessos vão para a Pilha de Fuga"]]),
            "No Encontro, as falhas são descartadas.", fonte("p. 21–23")],
          tarefa: "abra Ações, no cartão do Arquétipo.", dica: "Cada Ação mostra o Estilo do teste e, quando não pode, o motivo.",
          alvo: abaDoCartao("acoes"), toques: ".brt-aba",
          conferir: function () { return uiDaFicha().aba === "acoes" ? true : null; },
          feitoTexto: "O ROLAR, à direita, explica por que não vale agora. Uma Ação por vez, só na sua vez." }),
        praticar({ id: "ajudar", titulo: "Cooperar", conteudo: vezDasFicticias, vivo: true,
          texto: ["Ajudar Alguém: cada sucesso vira um dado doado à aliada, até 6 na pilha dela; as falhas ficam com você.",
            "Téo é Inocente: com a Carência, os dados doados saem do Descarte, e não de você, uma vez por sessão.", fonte("p. 11 e 22")],
          tarefa: "na vez de Lia, use Ajudar Alguém em Téo.", dica: "Ações → Ajudar Alguém → Fazer. Doar pouco ou nada também conclui.",
          tem: function () { return !!memo.ajudou || podeAgir(thriller()); },
          alvo: naFicha(abaDoCartao("acoes", acaoNaFicha("Ajudar Alguém"))),
          conferir: function (d) {
            var e = thriller();
            if (memo.ajudou || (e && e.rolagens.some(function (r) { return r.quem === quem() && r.acao === "ajudarAlguem"; }))) { memo.ajudou = true; return true; }
            return outraAcao(d, "ajudarAlguem");
          },
          feitoTexto: "A vez de Lia acabou. O registro, na aba Thriller, mostra quantos dados Téo recebeu e de onde vieram." }),
        praticar({ id: "folego", titulo: "Recuperar o fôlego", conteudo: vezDasFicticias, vivo: true,
          texto: ["Recuperar Fôlego não tem teste: +1 dado na Pilha Comum.", fonte("p. 23"),
            leitura("o dado vem do Descarte quando há; senão, é um dado novo. A Diretora pode mudar isso nas Lacunas.")],
          tarefa: "na próxima vez de Lia, Recupere o Fôlego.", dica: "Primeiro, o botão do painel faz a vez das fictícias.",
          tem: function () { var e = thriller(); return !!memo.folego || (podeAgir(e) && ela(e).pilha < 6); },
          alvo: naFicha(abaDoCartao("acoes", acaoNaFicha("Recuperar Fôlego"))),
          conferir: function (d) {
            if (d.tipo === "brutal" && d.ok && d.op.tipo === "acaoEncontro" && d.op.acao === "recuperarFolego") memo.folego = true;
            return memo.folego ? true : outraAcao(d, "recuperarFolego");
          },
          feitoTexto: "+1 dado, e a vez passou." }),
        praticar({ id: "fuga", titulo: "Vazar Dali", conteudo: vezDasFicticias, vivo: true,
          texto: ["Vazar Dali (Ligeiro): cada sucesso move um dado da Pilha Comum para a Pilha de Fuga; um 6 adianta mais um. Completar a Pilha de Fuga é escapar.", fonte("p. 22–23"),
            "A Diretora escolhe o tamanho da Pilha de Fuga a cada Encontro, e quem joga não vê. Por ser exercício, o painel conta: aqui são 3."],
          tarefa: "na vez de Lia, tente Vazar Dali.", dica: "Heroína não tem Ligeiro: a Dificuldade é 4+. Falhar também conclui.",
          tem: function () { var e = thriller(); return !!memo.fuga || (podeAgir(e) && ela(e).pilha >= 1); },
          alvo: naFicha(abaDoCartao("acoes", acaoNaFicha("Vazar Dali"))),
          conferir: function (d) {
            var e = thriller();
            var r = e && e.rolagens.filter(function (y) { return y.quem === quem() && y.acao === "vazarDali"; }).pop();
            if (r) memo.fuga = r.id;
            return memo.fuga ? true : outraAcao(d, "vazarDali");
          },
          feitoTexto: function () {
            var e = thriller(), s = e && ela(e);
            if (!s) return "";
            return s.situacao === "fugiu" ? s.nome + " completou a Pilha de Fuga e escapou do Encontro." : "Pilha de Fuga: " + s.fuga + " de 3. As falhas foram descartadas.";
          } }),
        pratica({ id: "encerrar", titulo: "O fim do Encontro",
          texto: ["O Encontro acaba quando o Assassino ESCAPA, quando a Pilha da Diretora esvazia, quando todas escapam ou morrem, ou quando a Diretora encerra.", fonte("p. 23")],
          conteudo: function (api) {
            var e = thriller();
            if (!e || !e.encontro) return null;
            return el("div.tut-atalhos", {}, [
              el("p.t-mini", { texto: "Simulação: a Diretora deste Thriller é fictícia. O botão encerra o Encontro por ela, pelo motor." }),
              el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Diretora fictícia: encerrar o Encontro", onclick: function () { simularEncerramento(); api.redesenhar(); } }),
            ]);
          },
          tarefa: "encerre o Encontro pelo botão da Diretora fictícia e veja para onde foram os dados.", dica: "O botão está neste painel.",
          alvo: function () { return null; },
          conferir: function () { var e = thriller(); return e && !e.encontro ? true : null; },
          feitoTexto: "Os dados da Pilha de Fuga voltaram para a Pilha Comum de cada uma, até 6; o que passa vai para o Descarte. A cena voltou a Livre, e o que recarrega no fim de um Encontro voltou a valer." }),
        fim(["A vez, as seis Ações de Encontro, a cooperação e a fuga. Num Thriller de verdade, as outras Sobreviventes são das outras jogadoras, e o Assassino é da Diretora."]),
      ],
    };
  }

  /* =================================================================
     6. MESA DA DIRETORA (simulação)
     ================================================================= */

  function nina() {
    return sobrevivente({ nome: "Nina Sá", arquetipo: "valentona", item: "Jaqueta de couro", relacao: "Faísca, o cachorro",
      desejo: "Ela sabe quem pichou o ginásio, e foi ela." });
  }
  function thrillerDaDiretora() {
    var e = M().estadoVazio();
    figurante(e, "ex-nina", "Nina Sá", "valentona", {});
    figurante(e, "ex-icaro", "Ícaro Mendes", "atleta", { pilha: 5 });
    figurante(e, "ex-bel", "Bel Duarte", "esbelta", { pilha: 2 });
    return { versao: 1, quem: "ex-nina", perspectiva: "diretora", podeTrocar: true, mesaAba: "jogo", estado: compacto(M().normalizar(e)) };
  }
  function prepararMesa() { var f = nina(); apoio.thriller = thrillerDaDiretora(); return f; }

  var ACOES_DO_ASSASSINO = ["ferir", "matar", "assustar", "possuir", "restringir", "escapar", "segurar", "incapacitar", "devorar", "sintoCheiro", "acidentar"];
  function naMesaDaTela(aba, alvo) {
    return caminho({ aba: "thriller", janela: principal, alvo: function () {
      if (perspectiva() !== "diretora") return $('[data-perspectiva="diretora"]');
      if (aba && provedor.aba() !== aba) return $('[data-mesa-aba="' + aba + '"]');
      return alvo ? alvo() : null;
    } });
  }
  function pedidoDela(e) {
    return (memo.pedido && M().pedido(e, memo.pedido)) || e.pedidos.filter(function (p) { return p.alvos.indexOf(quem()) >= 0; }).pop() || null;
  }

  function diretora() {
    return {
      id: "diretora", roteiro: 1, minimo: 1, preparar: prepararMesa,
      carregar: function () { return global.RAMATutorial.carregar(["js/brutal/telas/campanha-brutal.js"]); },
      repor: function (passo) {
        if (!apoio.thriller) apoio.thriller = thrillerDaDiretora();
        var e = thriller(), s = ela(e);
        if (passo.id === "responder") {
          if (s.pilha < 1) naMesa(e, { tipo: "ajustar", alvo: s.id, campo: "pilha", delta: 2 });
          var p = pedidoDela(e);
          if (!p || (!p.aberto && !p.respostas[s.id])) { naMesa(e, { tipo: "pedirTeste", teste: "comum", alvos: [s.id], rotulo: "Teste pedido de novo (Trazer de volta)" }); memo.pedido = e.pedidos[e.pedidos.length - 1].id; }
        }
        if ((passo.id === "encontro" || passo.id === "acao") && !e.encontro && M().motivoDoEncontro(e, [])) {
          var menor = Math.min.apply(null, M().naCena(e).filter(function (y) { return y.situacao === "viva"; }).map(function (y) { return y.pilha; }));
          naMesa(e, { tipo: "ajustarDiretora", campo: "pilha", delta: Math.max(1, menor + 1 - e.diretora.pilha) });
        }
        if (passo.id === "acao" && !e.encontro) naMesa(e, { tipo: "iniciarEncontro", participantes: M().naCena(e).filter(function (y) { return y.situacao === "viva"; }).map(function (y) { return y.id; }), meta: e.lacunas.ultimaMeta || 3 });
        gravar(e);
      },
      passos: [
        pratica({ id: "assassino", titulo: "Preparar o Thriller",
          texto: ["Simulação: você faz a Diretora de um Thriller fictício, com Nina Sá (esta ficha), Ícaro Mendes e Bel Duarte. É a Mesa da campanha, sem campanha nenhuma.",
            "Um Assassino pronto traz Ameaças, Ações Únicas, Apavoro e os números iniciais.", fonte("p. 17–20")],
          tarefa: "na aba Assassino da Mesa, escolha um dos quatro prontos e salve, com “Pôr a Pilha e os PH iniciais agora” marcado.", dica: "A Mesa fica na aba Thriller, em Ver como: Diretora.",
          alvo: naMesaDaTela("assassino", function () { var c = $(".brt-cartas--assassinos .brt-carta--escolhida"); return c ? botaoCom("Salvar o Assassino") : $(".brt-cartas--assassinos .brt-carta"); }),
          conferir: function () {
            var e = thriller(), a = e.assassino;
            if (C().ASSASSINOS[a.modelo] && e.diretora.pilha > 0) return true;
            if (C().ASSASSINOS[a.modelo]) return "O Assassino está salvo, mas a Pilha da Diretora continua vazia: marque “Pôr a Pilha e os PH iniciais agora” e salve de novo.";
            if (a.modelo === "personalizado") return "Um personalizado também vale numa mesa, mas pede números que o Corte Rápido não traz. Para esta prática, escolha um dos quatro prontos.";
            return null;
          },
          feitoTexto: function () { var e = thriller(); return e.assassino.nome + ": Pilha da Diretora com " + n(e.diretora.pilha, "dado", "dados") + " e " + e.diretora.ph + " Ponto(s) de Horror."; } }),
        pratica({ id: "intento", titulo: "Pilha, Horror e Intentos",
          texto: [lista([["Pilha da Diretora", "dados para as ações do Assassino; recebe os sacrificados"], ["Pontos de Horror", "pagam Ações Únicas e Apavoros"],
            ["Intentos automáticos", "o R.A.M.A. confere sozinho: morte ou Ferida no Encontro, Choque de Realidade, falha num Susto pedido"],
            ["Intentos narrativos", "a Diretora marca: beijo, Armadilha, suspiro no Susto"]]), fonte("p. 12–16")],
          tarefa: "na aba Jogo da Mesa, marque um Intento narrativo.", dica: "Os Intentos ficam no fim da aba Jogo.",
          alvo: naMesaDaTela("jogo", function () { return botaoCom("Sobreviventes se beijaram"); }),
          conferir: function (d) {
            if (d.tipo === "brutal" && d.ok && d.op.tipo === "intento") memo.intento = true;
            return memo.intento ? true : null;
          },
          feitoTexto: "Os PH entram na hora, e só a Diretora vê: o registro privado fica na aba Registro da Mesa." }),
        pratica({ id: "pedido", titulo: "Pedir um teste",
          texto: ["A Diretora pede testes comuns, Complexos ou de Susto, para quem estiver na cena. O destino das falhas segue a cena, a não ser que ela escolha outro.", fonte("p. 4")],
          tarefa: "peça um teste que inclua Nina.", dica: "“Testes pedidos”, na aba Jogo. Nina é a ficha que você joga na próxima etapa.",
          alvo: naMesaDaTela("jogo", function () { return botaoCom("Pedir o teste"); }),
          conferir: function () {
            var e = thriller();
            var p = e.pedidos.filter(function (x) { return x.alvos.indexOf(quem()) >= 0; }).pop();
            if (p) { memo.pedido = p.id.slice(0, 80); return true; }
            if (e.pedidos.length) return "O teste foi pedido, mas não para Nina. Peça outro marcando Nina.";
            return null;
          },
          feitoTexto: "O pedido aparece no alto da ficha de quem testa." }),
        pratica({ id: "responder", titulo: "A resposta da Sobrevivente",
          texto: ["Trocar de perspectiva mostra o Thriller como uma jogadora veria: sem os Pontos de Horror, a ficha do Assassino e a meta da Fuga. A sua conta continua com as mesmas permissões."],
          tarefa: "troque para Nina e responda ao teste pedido.", dica: "Em Ver como, escolha Nina. O pedido aparece no alto da ficha, com o botão Responder.",
          tem: function () { var e = thriller(), p = pedidoDela(e); return !!(p && (p.aberto || p.respostas[quem()])) && (ela(e).pilha >= 1 || !!(p && p.respostas[quem()])); },
          alvo: caminho({ aba: "thriller", janela: principal, alvo: function () {
            if (perspectiva() !== "sobrevivente") return $('[data-perspectiva="sobrevivente"]');
            return $(".brt-pedido .r-botao--principal");
          } }),
          conferir: function () {
            var e = thriller(), p = pedidoDela(e);
            if (p && p.respostas[quem()]) return true;
            if (perspectiva() === "sobrevivente") return "Você está vendo como Nina: responda no alto da ficha, onde diz “A Diretora pede”.";
            return null;
          },
          feitoTexto: "A resposta entrou no Thriller: como Diretora, ela aparece na lista de testes pedidos." }),
        pratica({ id: "cena", titulo: "Mudar a cena",
          texto: ["Livre e Suspense: o perigo ainda não se revelou, e as falhas são sacrificadas. O Encontro começa por um botão próprio.", fonte("p. 4")],
          tarefa: "volte para a Diretora e mude a cena para Suspense.", dica: "A cena fica no alto da Mesa.",
          alvo: naMesaDaTela("", function () { return botaoCom("Suspense"); }),
          conferir: function () {
            var e = thriller();
            if (perspectiva() === "diretora" && (e.cena === "suspense" || e.encontro)) return true;
            if (e.cena === "suspense") return "A cena já é Suspense. Volte para a Diretora em Ver como.";
            return null;
          },
          feitoTexto: "Suspense: a tensão sobe, e as falhas continuam indo para a Diretora." }),
        pratica({ id: "encontro", titulo: "Começar um Encontro",
          texto: ["A Pilha da Diretora tem de ser maior que a de alguma Sobrevivente na cena.", fonte("p. 21"),
            leitura("o tamanho da Pilha de Fuga é decisão da Diretora a cada Encontro, de 1 a 6: o Corte Rápido não traz o valor de cada Assassino.")],
          tarefa: "inicie um Encontro e escolha o tamanho da Pilha de Fuga.", dica: "Iniciar Encontro, na aba Jogo. Dificultar custa 4 PH e é opcional.",
          tem: function () { var e = thriller(); return !!e.encontro || !M().motivoDoEncontro(e, []); },
          alvo: naMesaDaTela("jogo", function () { return botaoCom("Iniciar Encontro"); }),
          conferir: function () { return thriller().encontro ? true : null; },
          feitoTexto: "A Iniciativa ficou pelo Arquétipo, com o Assassino por último. A meta da Fuga fica escondida das jogadoras." }),
        pratica({ id: "acao", titulo: "Uma ação do Assassino",
          texto: ["As Ações Gerais custam dados da Pilha ou nada; as Únicas e os Apavoros custam Pontos de Horror. Um 6 no FERIR deixa a decisão com a Diretora: morte instantânea ou MUTILAR.", fonte("p. 13–15"),
            "As Sobreviventes daqui são fictícias: passe a vez delas para chegar ao turno do Assassino."],
          tarefa: "passe a vez das Sobreviventes e, no turno do Assassino, faça uma ação dele.", dica: "“Passar a vez dela” até a vez do Assassino. Depois, FERIR, ASSUSTAR ou outra.",
          tem: function () { return !!memo.acao || !!thriller().encontro; },
          alvo: naMesaDaTela("jogo", function () { var e = thriller(); return e.encontro && M().daVez(e) !== "assassino" ? botaoCom("Passar a vez dela") : botaoCom("FERIR"); }),
          conferir: function (d) {
            if (d.tipo === "brutal" && d.ok && ACOES_DO_ASSASSINO.indexOf(d.op.tipo) >= 0) memo.acao = d.op.tipo;
            return memo.acao ? true : null;
          },
          feitoTexto: function () {
            var t = { ferir: "FERIR gastou 1 dado da Pilha da Diretora e deu um Dado Marcador de Ferida.", assustar: "ASSUSTAR pediu um Teste de Susto e gastou um dos Sustos do Encontro.",
              escapar: "ESCAPAR encerrou o Encontro, e o Assassino levou mais 1 dado." }[memo.acao] || "A ação pagou o custo dela e entrou no registro.";
            return t + " Para seguir o Encontro, “Fim do turno do Assassino”.";
          } }),
        pratica({ id: "lacunas", titulo: "Onde ficam as lacunas",
          texto: ["Onde o Corte Rápido não traz número, a Diretora decide: de onde vem o dado recebido, o custo de Tratar Feridas, a recarga de Planejar Fuga. O R.A.M.A. não inventa custos.", doRama()],
          tarefa: "abra Lacunas e Vantagens, na Mesa.", dica: "É a terceira aba da Mesa.",
          alvo: naMesaDaTela("lacunas", function () { return $(".brt-mesa details summary"); }),
          conferir: function () { return perspectiva() === "diretora" && provedor.aba() === "lacunas" ? true : null; },
          feitoTexto: "Até a Diretora definir, Tratar Feridas fica indisponível, com o motivo. Efeitos automáticos o motor aplica; eventos narrativos ficam com ela." }),
        fim(["Isso foi uma simulação: a Mesa de verdade fica na campanha de BRUTAL, e cada jogadora age pela própria ficha."]),
      ],
    };
  }

  /* =================================================================
     O CURSO
     ================================================================= */

  function capitulos() { return [sobreviventeCap(), criacao(), testes(), apegos(), encontro(), diretora()]; }

  var PARTES = ["schemaVersion", "nome", "brutal", "anotacoes"];

  function repor(cap, passo) {
    if (cap.repor) cap.repor(passo);
    if (passo && passo.refazer) passo.refazer(ficha());
  }

  /* Um Thriller guardado que não serve (sem a Sobrevivente da ficha) não
     entra: o capítulo oferece "Trazer de volta". */
  function thrillerValido(t) {
    return !!(t && typeof t === "object" && t.estado && typeof t.estado === "object" && typeof t.quem === "string" &&
      t.estado.sobreviventes && t.estado.sobreviventes[t.quem]);
  }

  var curso = K.criar({
    id: "brutal", nome: "BRUTAL", partes: PARTES, capitulos: capitulos, repor: repor,
    texto: "Comece por Jogar com a Sobrevivente. Os outros são opcionais, em qualquer ordem; o da Mesa da Diretora é uma simulação.",
    usarMemo: function (m) { memo = m; },
    apoio: {
      ler: function () { return apoio; },
      abrir: function (dados, mudou) {
        apoio = U.copiar(dados);
        apoioMudou = mudou;
        if (apoio.thriller && !thrillerValido(apoio.thriller)) delete apoio.thriller;
        if (TH() && TH().usarExercicio) TH().usarExercicio(provedor);
      },
    },
  });

  global.RAMATutorialBrutal = {
    iniciar: curso.iniciar, capitulos: capitulos, recorte: curso.recorte, repor: repor, provedor: provedor,
    apoio: function () { return apoio; }, simular: { vez: simularVez, encerrar: simularEncerramento },
  };
})(typeof window !== "undefined" ? window : globalThis);
