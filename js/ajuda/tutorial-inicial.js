/* =====================================================================
   R.A.M.A. — o roteiro do tutorial inicial
   ---------------------------------------------------------------------
   Doze etapas curtas sobre a ficha Universal de demonstração (Rafa
   Duarte), rodadas por js/tutorial.js. Uma tarefa por etapa, feita nos
   controles de verdade da ficha ou respondida no painel.

   O QUE CONTA COMO FEITO está em cada etapa e é a própria tarefa: PV que
   desceu, a perícia pedida rolada, um item aberto pela pessoa. Um clique
   qualquer, outro campo ou um resultado de antes não contam.

   O QUE CONTA COMO TENTATIVA ERRADA (api.corrigir) é só uma resposta à
   pergunta da etapa ou o controle dela usado ao contrário. Explorar a
   ficha, trocar de aba, demorar ou tirar um resultado baixo não é erro.

   O estado de cada etapa vive nesta página enquanto ela estiver aberta:
   voltar mostra o que foi feito; recarregar começa de novo. A conclusão
   só é gravada no fim (concluir_tutorial, idempotente), e a revisão não
   grava nada.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var el = U.el;
  function demo() { return global.RAMAFichaDemo; }
  function ficha() { var d = demo(); return d ? d.ctx().ficha : null; }
  function $(s) { return document.querySelector(s); }
  function estreito() { return global.matchMedia && global.matchMedia("(max-width: 760px)").matches; }

  /* Para onde voltar no fim: só um caminho do próprio site. */
  function destino() {
    var v = U.parametro("voltar");
    if (!v || /^[a-z]+:|^\/\/|\\|^\//i.test(v) || /^ficha\/\?tutorial=/.test(v)) return "";
    return v;
  }

  /* ---------------- perguntas respondidas no painel ---------------- */

  /* Opções com uma resposta certa. Escolher a errada explica o motivo e
     deixa tentar de novo; o grupo se atualiza no lugar (foco e rolagem
     ficam onde estão). memoria.escolha sobrevive a voltar de etapa. */
  function pergunta(api, memoria, rotulo, opcoes) {
    var botoes = opcoes.map(function (o) {
      return el("button.r-botao.r-botao--mini", {
        type: "button", texto: o.rotulo,
        onclick: function () {
          memoria.escolha = o.valor;
          pintar();
          if (o.certa) api.feito(); else api.corrigir(o.motivo);
        },
      });
    });
    function pintar() {
      botoes.forEach(function (b, i) {
        var ativa = memoria.escolha === opcoes[i].valor;
        b.setAttribute("aria-pressed", String(ativa));
        b.classList.toggle("r-botao--principal", ativa);
      });
    }
    pintar();
    return el("div.tut-opcoes", { role: "group", "aria-label": rotulo }, botoes);
  }

  /* Clique da pessoa que abriu um cartão recolhível da seção. Um cartão
     que já estava aberto, ou que a tela redesenhou aberto, não conta. */
  function ouvirAbertura(aba, serve, fn) {
    function aoClicar(ev) {
      var s = ev.target && ev.target.closest ? ev.target.closest('[data-regiao="conteudo"] details > summary') : null;
      var d = s && s.parentNode;
      if (!d || d.open || !demo() || demo().aba() !== aba || !serve(d)) return;
      setTimeout(function () { if (d.open) fn(d); }, 0);
    }
    document.addEventListener("click", aoClicar, true);
    return function () { document.removeEventListener("click", aoClicar, true); };
  }
  function ehHabilidade(d) { return !d.classList.contains("recolhivel--pasta"); }
  function ehItem(d) { return !d.classList.contains("inventario-lista-recolhida"); }
  function cartao(serve) {
    return Array.prototype.filter.call(document.querySelectorAll('[data-regiao="conteudo"] details.recolhivel'), serve)[0] || null;
  }

  /* ---------------- a ficha de exemplo ---------------- */

  function pv() { var f = ficha(); return f ? (f.status || []).filter(function (s) { return s.nome === "PV"; })[0] || null : null; }
  function caixaDoPv() {
    return Array.prototype.filter.call(document.querySelectorAll(".status"), function (n) {
      var nome = n.querySelector(".status__nome");
      return nome && nome.textContent === "PV";
    })[0] || null;
  }
  function investigacao() {
    return Array.prototype.filter.call(document.querySelectorAll('[data-regiao="conteudo"] .pericia'), function (n) { return /^Rolar Investigação/.test(n.getAttribute("aria-label") || ""); })[0] || null;
  }
  function emEdicao() { var d = demo(); return !!d && d.modo() === "edicao"; }
  function botaoNormal() { return $(".modo__opcao:not(.modo__opcao--edicao)"); }
  /* A prática só existe no modo Normal: primeiro o caminho até ele. */
  function noNormal(fn) { return function () { return emEdicao() ? botaoNormal() : fn(); }; }
  function naAba(chave, fn) {
    return noNormal(function () { var d = demo(); return d && d.aba() === chave ? fn() : $("#aba-" + chave); });
  }

  /* A rolagem como o cartão do resultado a mostra: número grande, dados e
     parcelas. O cartão da tela some sozinho; este fica para a leitura. */
  function lerRolagem(r) {
    var total = Number(r && (r.total !== undefined ? r.total : r.principal));
    var dado = Number(r && r.natural);
    if (!isFinite(total)) return null;
    return { total: total, dado: isFinite(dado) && dado > 0 ? dado : null, dados: (r.rolagens || []).slice(), somado: isFinite(dado) ? total - dado : null };
  }

  function passos(o) {
    var revisao = !!(o && o.revisao);
    var rolado = null;

    return [
      /* ---------------------------------------------------------- */
      { id: "boas-vindas", titulo: "Boas-vindas ao R.A.M.A.", rotuloProximo: "Começar",
        texto: [
          "O R.A.M.A. guarda suas fichas, faz as contas, rola os dados e reúne a mesa numa campanha.",
          "Você vai praticar na ficha de Rafa Duarte, um exemplo no modelo Universal. Esse modelo é livre: atributos, recursos e perícias mudam conforme o jogo da mesa.",
          "As contas prontas não substituem as regras. Leia o livro ou o PDF do seu sistema e combine com a mesa o que vale.",
          "Nada do que você mexer aqui vai para a sua conta. Só a conclusão do tutorial é registrada, no fim.",
        ].slice(0, revisao ? 3 : 4).concat(revisao ? ["Nada do que você mexer aqui vai para a sua conta, e a sua conclusão continua registrada."] : []) },

      /* ---------------------------------------------------------- */
      { id: "areas", titulo: "Onde fica cada coisa",
        texto: ["O menu leva às áreas do R.A.M.A." + (estreito() ? " No celular, ele abre no botão ☰." : "") + " Por enquanto, só conheça os nomes."],
        alvo: function () { return estreito() ? $(".app-nav__alternar") : $(".app-nav"); },
        conteudo: function () {
          return el("dl.tut-lista", {}, [
            ["Personagens", "suas fichas e as compartilhadas com você"],
            ["Campanhas", "as mesas: fichas, combate e rolagens"],
            ["Catálogo", "o conteúdo de cada sistema, com livro e página"],
            ["Homebrew", "o que você cria para a sua mesa"],
            ["Perfil", "conta, aparência e importações"],
            ["Ajuda", "guias, tutoriais e perguntas frequentes"],
          ].map(function (x) { return el("div", {}, [el("dt", { texto: x[0] }), el("dd", { texto: x[1] })]); }));
        } },

      /* ---------------------------------------------------------- */
      (function () {
        var entrou = false;
        return { id: "modos", titulo: "Normal e Edição",
          texto: [
            "Normal é para jogar: gastar recursos, rolar, consultar.",
            "Edição é para montar a ficha: criar, apagar e mudar nomes e valores.",
          ],
          tarefa: function () { return entrou ? "Veja os campos que apareceram e volte para Normal." : "Entre no modo Edição, no topo da ficha."; },
          feitoTexto: "Durante o jogo, deixe em Normal: a estrutura fica protegida.",
          dica: function () { return entrou ? "O botão Normal fica ao lado de Edição, no topo da ficha." : "São dois botões lado a lado no topo da ficha: Normal e Edição."; },
          alvo: function () { return entrou ? botaoNormal() : $(".modo__opcao--edicao"); },
          aoEntrar: function () { if (emEdicao()) entrou = true; },
          esperar: function (api) {
            api.ouvir("modo", function (d) {
              if (d.modo === "edicao") { entrou = true; api.destacar(); }
              else if (entrou) api.feito();
            });
          } };
      })(),

      /* ---------------------------------------------------------- */
      (function () {
        var antes = null;
        function atual() { var s = pv(); return s ? Number(s.atual) : null; }
        return { id: "recurso", titulo: "Gastar um recurso",
          texto: ["Rafa tropeçou na escada e perdeu 1 ponto de vida. Os recursos mudam com − e +, ou digitando o número."],
          tarefa: "Tire 1 ponto de PV.",
          feitoTexto: "A ficha grava sozinha: o aviso fica no topo. Aqui a gravação é simulada.",
          dica: function () { return emEdicao() ? "Volte para Normal, no topo da ficha. Depois use o − ao lado do número de PV." : "Use o − ao lado do número de PV."; },
          disponivel: function () { return !!pv() && !!caixaOuEdicao(); },
          aoEntrar: function () { antes = atual(); },
          alvo: noNormal(caixaDoPv),
          esperar: function (api) {
            api.ouvir("alterou", function () {
              var agora = atual();
              var era = antes;
              antes = agora;
              if (agora === null || era === null || agora === era) return;
              if (agora < era) api.feito();
              else api.corrigir("O PV subiu de " + era + " para " + agora + ". Para tirar vida, use o −, do outro lado do número.");
            });
          } };
        function caixaOuEdicao() { return emEdicao() || caixaDoPv(); }
      })(),

      /* ---------------------------------------------------------- */
      { id: "rolagem", titulo: "Rolar uma perícia",
        texto: ["Há um bilhete escondido na biblioteca. Para procurar, Rafa testa Investigação: um clique na perícia já rola. Tirar pouco também faz parte do jogo."],
        tarefa: "Abra a aba Perícias e role Investigação.",
        feitoTexto: "O resultado apareceu na tela. Na próxima etapa, você vai lê-lo com calma.",
        dica: function () {
          if (emEdicao()) return "A perícia só rola no modo Normal. Volte para ele, no topo da ficha.";
          return demo() && demo().aba() === "pericias" ? "Clique em Investigação, a linha em destaque." : "Abra a aba Perícias, em destaque.";
        },
        disponivel: function () {
          var f = ficha();
          return !!$("#aba-pericias") && !!f && (f.pericias || []).some(function (p) { return p.nome === "Investigação"; });
        },
        alvo: naAba("pericias", investigacao),
        esperar: function (api) {
          api.ouvir("aba", function () { api.destacar(); });
          api.ouvir("rolagem", function (d) {
            if (!/^Investigação( \(|$)/.test(d.nome || "")) {
              if (d.aba === "pericias") api.orientar("Essa rolagem foi de " + String(d.nome || "outra perícia").replace(/ \([^)]*\)$/, "") + ", e funciona do mesmo jeito. Agora role Investigação.");
              return;
            }
            rolado = lerRolagem(d.resultado) || rolado;
            api.feito();
          });
        } },

      /* ---------------------------------------------------------- */
      (function () {
        var memoria = {};
        return { id: "resultado", titulo: "Ler o resultado",
          texto: ["Este é o resultado da sua rolagem, como aparece na tela: o total em cima, os dados no meio e, embaixo, o que foi somado."],
          tarefa: "Qual número você diria à mesa?",
          feitoTexto: "É o total: o dado que vale mais os bônus. Se deu certo, quem diz é a regra do jogo e quem conduz a mesa.",
          conteudo: function (api) {
            var r = rolado || { total: 17, dado: 12, dados: [12, 7, 4], somado: 5 };
            var marcado = false;
            var opcoes = [{ valor: r.total, rotulo: String(r.total), certa: true }];
            if (r.dado !== null && r.dado !== r.total) opcoes.unshift({ valor: r.dado, rotulo: String(r.dado), motivo: r.dado + " é só o dado. Falta somar o bônus da perícia: procure o total, em cima." });
            if (r.somado && r.somado !== r.total && r.somado !== r.dado) opcoes.push({ valor: r.somado, rotulo: U.comSinal(r.somado), motivo: U.comSinal(r.somado) + " é só o bônus. Ele já entrou na conta: procure o total, em cima." });
            return el("div", {}, [
              el("div.tut-resultado", {}, [
                el("span.tut-resultado__nome", { texto: "Investigação" }),
                el("strong.tut-resultado__total", { texto: String(r.total) }),
                r.dados.length ? el("span.tut-resultado__dados", {}, r.dados.map(function (v) {
                  var vale = !marcado && v === r.dado;
                  if (vale) marcado = true;
                  return el("span.face", { class: vale ? "face--principal" : "", texto: String(v) });
                })) : null,
                r.somado ? el("span.tut-resultado__soma", { texto: "Dado " + r.dado + " e bônus " + U.comSinal(r.somado) }) : null,
              ]),
              pergunta(api, memoria, "Qual número você diria à mesa?", opcoes),
            ]);
          } };
      })(),

      /* ---------------------------------------------------------- */
      { id: "habilidade", titulo: "Consultar uma habilidade",
        texto: ["O que Rafa sabe fazer de especial fica em Habilidades. Um clique no nome abre o texto; outro fecha."],
        tarefa: "Na aba Habilidades, abra uma habilidade para ler.",
        feitoTexto: "Leia o texto com calma. Ele diz quando usar e quanto custa.",
        dica: function () { return demo() && demo().aba() === "habilidades" ? "Clique no nome em destaque. As pastas só agrupam: dentro delas há mais habilidades." : "Abra a aba Habilidades, em destaque."; },
        disponivel: function () { var f = ficha(), H = global.RAMAHabilidades; return !!$("#aba-habilidades") && !!f && (!H || H.contar(f.habilidades).habilidades > 0); },
        alvo: naAba("habilidades", function () { return cartao(function (d) { return ehHabilidade(d) && d.offsetParent !== null && !d.parentNode.closest("details:not([open])"); }); }),
        esperar: function (api) {
          api.ouvir("aba", function () { api.destacar(); });
          return ouvirAbertura("habilidades", ehHabilidade, function () { api.feito(); });
        } },

      /* ---------------------------------------------------------- */
      { id: "item", titulo: "Consultar um item",
        texto: ["O Inventário funciona do mesmo jeito: o nome abre a descrição. O menu ⋯ de cada item tem editar, duplicar e mover."],
        tarefa: "Na aba Inventário, abra um item para ler.",
        feitoTexto: "Assim você confere um item sem mudar nada nele.",
        dica: function () { return demo() && demo().aba() === "inventario" ? "Clique no nome do item em destaque." : "Abra a aba Inventário, em destaque."; },
        disponivel: function () { var f = ficha(); return !!$("#aba-inventario") && !!f && ((f.inventario || {}).itens || []).length > 0; },
        alvo: naAba("inventario", function () { return cartao(ehItem); }),
        esperar: function (api) {
          api.ouvir("aba", function () { api.destacar(); });
          return ouvirAbertura("inventario", ehItem, function () { api.feito(); });
        } },

      /* ---------------------------------------------------------- */
      (function () {
        var memoria = {};
        return { id: "permissoes", titulo: "Campanha e acesso à ficha",
          texto: [
            "Vincular a ficha a uma campanha deixa quem conduz a mesa abrir e ajustar essa ficha. Não é preciso compartilhar.",
            "Compartilhar dá acesso a outra pessoa, como Leitor ou como Editor.",
            "Situação: Bia quer acompanhar a ficha de Rafa entre as sessões, sem mexer em nada.",
          ],
          tarefa: "Que acesso você daria a Bia?",
          feitoTexto: "Com Leitor, Bia consulta a ficha e nada muda nela. Numa ficha sua, isso fica em Opções da ficha (⋯) → Compartilhar….",
          dica: "Um dos dois acessos permite mudar a ficha. Bia só quer acompanhar.",
          conteudo: function (api) {
            return pergunta(api, memoria, "Acesso para Bia", [
              { valor: "editor", rotulo: "Editor", motivo: "Com Editor, Bia poderia mudar a ficha inteira. Para quem só vai acompanhar, escolha o acesso que não altera nada." },
              { valor: "leitor", rotulo: "Leitor", certa: true },
            ]);
          } };
      })(),

      /* ---------------------------------------------------------- */
      (function () {
        var previa = { estilo: "", tema: "", densidade: "" };
        function aplicar() {
          var I = global.RAMAInterface, T = global.RAMATema, D = global.RAMADensidade;
          if (I && I.definirPrevia) I.definirPrevia(previa.estilo || null);
          if (T && T.definirPrevia) T.definirPrevia(previa.tema ? { modo: previa.tema } : null);
          if (D && D.definirPrevia) D.definirPrevia(previa.densidade || null);
        }
        function desfazer() { previa = { estilo: "", tema: "", densidade: "" }; aplicar(); }
        /* O que está na tela agora, com ou sem prévia. */
        function naTela() {
          var r = document.documentElement;
          return { estilo: r.getAttribute("data-interface") || "legacy", tema: r.getAttribute("data-tema") || "", densidade: r.getAttribute("data-densidade") || "confortavel" };
        }
        return { id: "personalizar", titulo: "Deixar do seu jeito",
          texto: ["Estilo, tema e densidade mudam a aparência de tudo. Aqui é uma prévia: ao sair desta etapa, volta como estava. Para guardar, use Perfil → Aparência."],
          tarefa: "Escolha uma opção diferente da atual e veja a tela mudar.",
          feitoTexto: "Experimente as outras, se quiser.",
          dica: "As opções marcadas são as atuais. Escolha uma que não esteja marcada.",
          aoSair: desfazer,
          conteudo: function (api) {
            var grupos = [];
            function pintar() {
              var t = naTela();
              grupos.forEach(function (g) {
                g.botoes.forEach(function (b) {
                  var ativa = t[g.campo] === b.valor;
                  b.no.setAttribute("aria-pressed", String(ativa));
                  b.no.classList.toggle("r-botao--principal", ativa);
                });
              });
            }
            function grupo(campo, rotulo, opcoes) {
              var botoes = opcoes.map(function (x) {
                return { valor: x[0], no: el("button.r-botao.r-botao--mini", { type: "button", texto: x[1], onclick: function () {
                  var era = naTela()[campo];
                  previa[campo] = x[0];
                  aplicar();
                  pintar();
                  if (naTela()[campo] !== era) api.feito();
                  else api.orientar("A tela já estava em " + x[1] + ". Escolha uma opção que não esteja marcada.");
                } }) };
              });
              grupos.push({ campo: campo, botoes: botoes });
              return el("div.tut-ajuste", {}, [
                el("span.tut-rotulo", { texto: rotulo }),
                el("div.tut-opcoes", { role: "group", "aria-label": rotulo }, botoes.map(function (b) { return b.no; })),
              ]);
            }
            var caixa = el("div.tut-personalizar", {}, [
              grupo("estilo", "Estilo", [["legacy", "Legacy"], ["modern20", "Modern20"]]),
              grupo("tema", "Tema", [["claro", "Claro"], ["escuro", "Escuro"]]),
              grupo("densidade", "Densidade", [["confortavel", "Confortável"], ["compacta", "Compacta"]]),
            ]);
            pintar();
            return caixa;
          } };
      })(),

      /* ---------------------------------------------------------- */
      (function () {
        var busca = "";
        return { id: "ajuda", titulo: "Achar ajuda depois",
          texto: [
            "Na Ajuda, descreva o que você quer fazer ou o que não deu certo. Esta busca é a mesma de lá.",
            "Situação: você quer deixar Bia ver a sua ficha e não lembra como.",
          ],
          tarefa: "Busque e escolha o guia que explica isso.",
          feitoTexto: "Na Ajuda, o guia abre inteiro. Em qualquer página, o menu ⋯ do agente tem Ajuda desta tela, com o guia daquele lugar.",
          dica: "Digite “compartilhar” e escolha o guia sobre compartilhar uma ficha.",
          alvo: function () { return null; },
          conteudo: function (api) {
            var A = global.RAMAAjuda;
            var lista = el("ul.tut-busca__resultados");
            function escolher(a) {
              if (a.id === "compartilhar-ficha") api.feito();
              else api.corrigir("“" + a.titulo + "” trata de outro assunto. Você quer dar acesso a outra pessoa: procure por “compartilhar”.");
            }
            function pintar() {
              var achados = A && busca.trim() ? A.buscar(busca, { limite: 4 }) : [];
              U.trocar(lista, achados.length ? achados.map(function (a) {
                return el("li", {}, [el("button.tut-busca__guia", { type: "button", onclick: function () { escolher(a); } }, [
                  el("strong", { texto: a.titulo }), el("span", { texto: a.resumo }),
                ])]);
              }) : busca.trim() ? [el("li.t-mini", { texto: "Nenhum guia com essas palavras. Tente descrever a ação, como “compartilhar”." })] : []);
            }
            var campo = el("input.r-entrada", {
              type: "search", value: busca, placeholder: "O que você quer fazer?", "aria-label": "Buscar na Ajuda",
              oninput: function (ev) { busca = ev.target.value; pintar(); },
            });
            pintar();
            return el("div.tut-busca", {}, [campo, lista]);
          } };
      })(),

      /* ---------------------------------------------------------- */
      (function () {
        var estado = revisao ? "revisao" : "pronto"; /* pronto · gravando · falhou · outraConta · concluido */
        var erro = "";
        async function concluir(api) {
          if (estado === "gravando" || estado === "concluido") return;
          var Auth = global.RAMAAuth;
          /* O pedido vale para a conta da sessão guardada: com outra conta
             aberta neste navegador, concluiria a errada. */
          if (Auth.contaMudou && Auth.contaMudou()) { estado = "outraConta"; api.redesenhar(); return; }
          estado = "gravando"; erro = ""; api.redesenhar();
          var r = null;
          try { r = await global.RAMAApi.concluirTutorial(); } catch (e) { r = null; }
          if (estado === "concluido") return;
          if (r && r.ok) {
            Auth.marcarTutorialConcluido(r.tutorial && r.tutorial.inicial);
            estado = "concluido";
            api.liberar();
          } else {
            estado = "falhou";
            erro = r ? global.RAMAApi.recado(r) : "Sem resposta do servidor.";
          }
          api.redesenhar();
        }
        function atalhos(api) {
          var d = revisao ? "" : destino();
          var lista = [];
          if (d) lista.push({ rotulo: "Continuar de onde eu vinha", href: U.url(d) });
          lista.push({ rotulo: "Criar meu personagem", href: U.url("personagens/?novo=1") });
          lista.push({ rotulo: "Ver campanhas", href: U.url("campanhas/") });
          if (!revisao) lista.push({ rotulo: "Abrir a Ajuda", href: U.url("ajuda/") });
          return el("div.tut-atalhos", {}, lista.map(function (x, i) {
            return el("a.r-botao.r-botao--mini" + (i || revisao ? "" : ".r-botao--principal"), { href: x.href, texto: x.rotulo });
          }).concat(revisao ? [el("button.r-botao.r-botao--mini.r-botao--principal", { type: "button", texto: "Encerrar revisão", onclick: function () { api.encerrar(); } })] : []));
        }
        return { id: "conclusao", titulo: revisao ? "Fim da revisão" : "Tudo pronto", final: true,
          concluida: function () { return estado === "revisao" || estado === "concluido"; },
          texto: ["Você já sabe consultar, gastar, rolar e pedir ajuda. O próximo passo é a sua ficha, com o livro do sistema por perto."],
          conteudo: function (api) {
            if (estado === "revisao") return el("div.tut-fim", {}, [el("p", { texto: "A sua conclusão continua registrada e nada desta demonstração foi gravado." }), atalhos(api)]);
            if (estado === "concluido") return el("div.tut-fim", { role: "status" }, [el("p.tut-fim__ok", { texto: "Conclusão registrada na sua conta. Ela vale em qualquer aparelho." }), atalhos(api)]);
            if (estado === "outraConta") return el("div.tut-fim", {}, [
              el("p.tut-fim__erro", { role: "alert", texto: "Outra conta entrou neste navegador, em outra aba. Para não concluir o tutorial dela no seu lugar, recarregue a página." }),
              el("button.r-botao.r-botao--principal", { type: "button", texto: "Recarregar", onclick: function () { location.reload(); } }),
            ]);
            return el("div.tut-fim", {}, [
              estado === "falhou" ? el("p.tut-fim__erro", { role: "alert", texto: "A conclusão não foi registrada. " + erro + " Você continua nesta etapa e pode tentar de novo." }) : null,
              el("button.r-botao.r-botao--principal", {
                type: "button", "aria-disabled": String(estado === "gravando"),
                texto: estado === "gravando" ? "Registrando…" : (estado === "falhou" ? "Tentar de novo" : "Concluir tutorial"),
                onclick: function () { concluir(api); },
              }),
            ]);
          },
          esperar: function (api) {
            if (revisao || !global.RAMAAuth.aoConcluirTutorialEmOutraAba) return;
            return global.RAMAAuth.aoConcluirTutorialEmOutraAba(function () {
              if (estado === "concluido") return;
              estado = "concluido"; api.liberar(); api.redesenhar();
            });
          } };
      })(),
    ];
  }

  global.RAMAAjudaTutorialInicial = { passos: passos, destino: destino, lerRolagem: lerRolagem };
})(window);
