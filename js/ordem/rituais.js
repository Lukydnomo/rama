/* =====================================================================
   R.A.M.A. — Ordem Paranormal · catálogo de rituais
   =====================================================================
   O que se faz com os dados de js/ordem/rituais-dados.js: carregar sob
   demanda, normalizar, buscar, filtrar, descrever e transformar uma
   entrada num RITUAL DE FICHA. Sem tela: a janela "Da biblioteca" da
   aba Rituais fica em js/paginas/ficha-rituais-biblioteca.js.

   Também é aqui que mora o bloco `ordem` de um ritual da ficha
   (elemento, círculo, custo e a referência do livro) — o mesmo papel que
   js/ordem/inventario.js faz para um item.

   ---------------------------------------------------------------------
   CÓPIA, NUNCA VÍNCULO
   ---------------------------------------------------------------------

   paraFicha() devolve os dados de um ritual NOVO, com os campos e as
   versões preenchidos, e `origemCatalogoId` como rastro. A ficha guarda
   a cópia inteira: o catálogo pode mudar, ser corrigido ou nem estar
   carregado, e o ritual da ficha continua igual. O catálogo carregado é
   congelado (Object.freeze).

   ---------------------------------------------------------------------
   CUSTO ADICIONAL x CUSTO TOTAL
   ---------------------------------------------------------------------

   A forma básica custa o PE do círculo (Tabela 5.2: 1, 3, 6, 10). Uma
   forma avançada AUMENTA esse custo: "Discente (+3 PE)" de um ritual de
   2º círculo custa 3 + 3 = 6 PE no total. O catálogo guarda o
   ACRÉSCIMO, e o total é calculado — nunca somado duas vezes.

   Conjurar não acontece aqui: adicionar um ritual à ficha não gasta PE,
   não rola dado e não aplica efeito nenhum.
   ===================================================================== */

(function (global) {
  "use strict";

  function C() { return global.RAMAOrdemCatalogo; }
  function U() { return global.RAMAUtil; }

  var ARQUIVO_DADOS = "js/ordem/rituais-dados.js";

  /* =================================================================
     SÍMBOLO DO RITUAL (v6.11)
     -----------------------------------------------------------------
     Como as imagens das criaturas: a pasta sai do id estável do ritual
     oficial, pelo PREFIXO do id (não pela fonte exibida, que às vezes é
     corrigida):  op.ritual.cicatrizacao → assets/rituais/op/cicatrizacao/
     simbolo.webp. Na ficha (e nas cópias da Homebrew), o vínculo é o
     `origemCatalogoId`; na biblioteca, o próprio `id`. Sem vínculo, ou
     se o arquivo não carregar, vale o símbolo provisório compartilhado.
     Trocar uma arte é só trocar o arquivo: nada aqui muda.

     v7.2: o formato é WebP. Os símbolos que continuam em PNG (o PNG saiu
     menor) estão no mapa abaixo, GERADO a partir do disco por
     testes/gerar-mapa-imagens.js — cada um carrega pelo caminho certo na
     primeira tentativa, sem tentar .webp e cair no .png.
     ================================================================= */

/* >>> mapa gerado (testes/gerar-mapa-imagens.js) */
  var SIMBOLO_PROVISORIO = "assets/rituais/provisorio.webp";
  var SIMBOLOS_EM_PNG = {};
  /* <<< mapa gerado */
  var ID_DE_RITUAL = /^(op|sah|as[0-9]{1,2})\.ritual\.([a-z0-9][a-z0-9.-]*)$/;

  function idDoSimbolo(alvo) {
    if (typeof alvo === "string") return ID_DE_RITUAL.test(alvo) ? alvo : "";
    if (!alvo || typeof alvo !== "object") return "";
    if (ID_DE_RITUAL.test(String(alvo.origemCatalogoId || ""))) return alvo.origemCatalogoId;
    if (ID_DE_RITUAL.test(String(alvo.simboloCatalogoId || ""))) return alvo.simboloCatalogoId;
    if (ID_DE_RITUAL.test(String(alvo.id || ""))) return alvo.id;
    return "";
  }
  /* O caminho relativo à raiz do site ("" quando não há ritual oficial). */
  function caminhoDoSimbolo(alvo) {
    var m = ID_DE_RITUAL.exec(idDoSimbolo(alvo));
    if (!m) return "";
    var pasta = m[1] + "/" + m[2];
    return "assets/rituais/" + pasta + "/simbolo." + (SIMBOLOS_EM_PNG[pasta] ? "png" : "webp");
  }
  function urlDe(caminho) { var u = U(); return u && u.url ? u.url(caminho) : caminho; }
  function imagemDoRitual(alvo) {
    var c = caminhoDoSimbolo(alvo);
    return { url: urlDe(c || SIMBOLO_PROVISORIO), provisorio: urlDe(SIMBOLO_PROVISORIO), oficial: !!c, catalogoId: idDoSimbolo(alvo) };
  }
  /* A miniatura (ou, com grande: true, o símbolo da consulta). Carrega
     sob demanda; falhando, troca uma vez pelo provisório. Decorativa: o
     nome do ritual já está ao lado. */
  function simbolo(alvo, opcoes) {
    var u = U();
    if (!u || !u.el || typeof document === "undefined") return null;
    var o = opcoes || {};
    var im = imagemDoRitual(alvo);
    var lado = o.grande ? 100 : 40;
    var img = u.el("img.ritual-simbolo__img", {
      src: im.url, alt: "", width: lado, height: lado, loading: "lazy", decoding: "async", draggable: "false",
    });
    img.addEventListener("error", function trocar() {
      img.removeEventListener("error", trocar);
      if (img.getAttribute("src") !== im.provisorio) img.setAttribute("src", im.provisorio);
    });
    var caixa = u.el("span.ritual-simbolo" + (o.grande ? ".ritual-simbolo--grande" : ""), { "aria-hidden": "true", dataset: { ritual: im.catalogoId || "" } }, [img]);
    /* v9.14: um ritual que veio da Homebrew com símbolo próprio mostra o
       dele (a miniatura, pela referência — a imagem não entra na ficha), se
       a conta alcançar a criação; senão, o oficial ou o provisório. */
    var hb = alvo && typeof alvo === "object" ? String(alvo.origemHomebrewId || "") : "";
    var HI = global.RAMAHomebrewImagem;
    if (hb && HI && HI.paraFicha) HI.paraFicha(hb).then(function (src) { if (src) { img.setAttribute("src", src); caixa.classList.add("ritual-simbolo--proprio"); } });
    return caixa;
  }
  var PRAZO_CARGA_MS = 20000;

  /* Os cinco elementos do Outro Lado (OPRPG p. 118). A ordem é a do
     livro, e é a que a biblioteca mostra. */
  var ELEMENTOS = [
    { chave: "conhecimento", nome: "Conhecimento" },
    { chave: "energia", nome: "Energia" },
    { chave: "morte", nome: "Morte" },
    { chave: "sangue", nome: "Sangue" },
    { chave: "medo", nome: "Medo" },
  ];

  var CIRCULOS = [1, 2, 3, 4];
  var OFICIAIS_FIXOS = ["conhecimento", "energia", "morte", "sangue", "medo"];

  /* v9.8: elementos Homebrew de Ordem (js/ordem/elementos.js). O campo
     aceita os oficiais e os Homebrew; a definição viaja copiada em
     `elementosHomebrew` e é registrada ao normalizar. Uma chave hbe-…
     sem definição é preservada como referência pendente. */
  function EL() { return global.RAMAOrdemElementos || null; }
  function elementoAceito(k) { return EL() ? EL().aceito(k) : OFICIAIS_FIXOS.indexOf(k) >= 0; }
  function copiasDeElementos(bruto, chaves) {
    if (!EL()) return null;
    EL().registrarMapa(bruto && bruto.elementosHomebrew);
    var hb = (chaves || []).filter(function (k) { return EL().ehHomebrew(k); });
    if (!hb.length) return null;
    var m = EL().copiasPara(hb);
    /* Uma pendente (sem definição) continua com a cópia que já veio, se veio. */
    hb.forEach(function (k) { if (!m[k] && bruto && bruto.elementosHomebrew && bruto.elementosHomebrew[k]) m[k] = JSON.parse(JSON.stringify(bruto.elementosHomebrew[k])); });
    return Object.keys(m).length ? m : null;
  }


  /* Custo em PE da forma básica, por círculo (OPRPG p. 119, Tabela 5.2).
     Vem do catálogo de regras quando ele está carregado — uma fonte só. */
  var CUSTO_PADRAO = { 1: 1, 2: 3, 3: 6, 4: 10 };

  /* Os livros vêm do registro único (C.LIVROS, v2.29); sem o catálogo
     carregado (um teste isolado), vale a lista abaixo — que precisa
     acompanhar o registro: um livro novo entra nos dois. */
  var LIVROS_PADRAO = [
    ["OPRPG", "Livro básico", "Ordem Paranormal RPG", "LB"],
    ["SAH", "Sobrevivendo ao Horror", "Sobrevivendo ao Horror", "SAH"],
    ["AS1", "Arquivos Secretos 1", "Arquivos Secretos 1", "AS1"],
    ["AS2", "Arquivos Secretos 2", "Arquivos Secretos 2", "AS2"],
    ["AS3", "Arquivos Secretos 3", "Arquivos Secretos 3", "AS3"],
    ["AS4", "Arquivos Secretos 4", "Arquivos Secretos 4", "AS4"],
    ["AS5", "Arquivos Secretos 5", "Arquivos Secretos 5", "AS5"],
    ["AS6", "Arquivos Secretos 6", "Arquivos Secretos 6", "AS6"],
    ["AS7", "Arquivos Secretos 7", "Arquivos Secretos 7", "AS7"],
    ["AS9", "Arquivos Secretos 9", "Arquivos Secretos 9", "AS9"],
    ["EXTRA", "Extra", "Extra", "EX"],
  ];
  function mapaDeLivros(campo, indice) {
    var Cat = global.RAMAOrdemCatalogo;
    if (Cat && Cat.mapaDosLivros) return Cat.mapaDosLivros(campo);
    var m = {};
    LIVROS_PADRAO.forEach(function (l) { m[l[0]] = l[indice]; });
    return m;
  }
  var ROTULO_FONTE = mapaDeLivros("curto", 1);
  var NOME_FONTE = mapaDeLivros("nome", 2);
  var SIGLA_FONTE = mapaDeLivros("abreviacao", 3);

  var ROTULO_ESCOPO = { alvo: "Alvo", area: "Área", efeito: "Efeito" };

  var TIPOS_DE_ROLAGEM = { dano: "Dano", cura: "Cura", outra: "Rolagem" };

  var ROMANOS = { 1: "1º", 2: "2º", 3: "3º", 4: "4º" };

  /* =================================================================
     UTILITÁRIOS
     ================================================================= */

  function normalizarTexto(texto) {
    return String(texto || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  }

  function custoDoCirculo(circulo) {
    var tabela = (C() && C().CUSTO_RITUAL) || CUSTO_PADRAO;
    return tabela[circulo] || 0;
  }

  function nomeDoElemento(chave) {
    var e = ELEMENTOS.filter(function (x) { return x.chave === chave; })[0];
    if (!e && EL()) return EL().nome(chave);
    return e ? e.nome : String(chave || "");
  }

  function rotuloCirculo(circulo) {
    return (ROMANOS[circulo] || String(circulo)) + " círculo";
  }

  function congelar(obj) {
    if (!obj || typeof obj !== "object" || Object.isFrozen(obj)) return obj;
    Object.keys(obj).forEach(function (k) { congelar(obj[k]); });
    return Object.freeze(obj);
  }

  function copia(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }

  /* =================================================================
     NORMALIZAÇÃO DO CATÁLOGO
     ================================================================= */

  function escopoDaEntrada(e) {
    if (e.alvo) return { tipo: "alvo", rotulo: ROTULO_ESCOPO.alvo, texto: e.alvo };
    if (e.area) return { tipo: "area", rotulo: ROTULO_ESCOPO.area, texto: e.area };
    if (e.efeito) return { tipo: "efeito", rotulo: ROTULO_ESCOPO.efeito, texto: e.efeito };
    return null;
  }

  /* As versões de uma entrada, sempre com a Normal na frente e com o
     custo TOTAL calculado a partir do círculo. */
  function normalizarVersoes(e) {
    var base = custoDoCirculo(e.circulo);
    var brutas = Array.isArray(e.versoes) ? e.versoes.slice() : [];
    var normal = brutas.filter(function (v) { return normalizarTexto(v.nome) === "normal"; })[0] || { nome: "Normal" };
    var avancadas = brutas.filter(function (v) { return normalizarTexto(v.nome) !== "normal"; });

    return [normal].concat(avancadas).map(function (v, i) {
      var adicional = i === 0 ? 0 : Math.max(0, Number(v.custo) || 0);
      return {
        nome: v.nome || (i === 0 ? "Normal" : "Versão"),
        basica: i === 0,
        custo: adicional,
        custoTotal: base + adicional,
        requisito: v.requisito || "",
        alteracoes: v.alteracoes || "",
        dano: v.dano || "",
        danoExtra: v.danoExtra || "",
        rolagens: (Array.isArray(v.rolagens) ? v.rolagens : []).map(function (r) {
          return {
            tipo: TIPOS_DE_ROLAGEM[r.tipo] ? r.tipo : "outra",
            rotulo: r.rotulo || TIPOS_DE_ROLAGEM[r.tipo] || "Rolagem",
            expressao: r.expressao || "",
            extra: r.extra || "",
          };
        }),
      };
    });
  }

  function normalizarEntrada(bruto) {
    var e = copia(bruto);
    e.elementos = (Array.isArray(e.elemento) ? e.elemento : [e.elemento]).filter(Boolean);
    e.elemento = e.elementos[0] || "";
    /* Vários elementos ao mesmo tempo (AS1 p. 49) é outra coisa que
       "um elemento escolhido" (Amaldiçoar Arma): só a entrada que diz
       `todosOsElementos` pertence a todos de uma vez. */
    e.todosOsElementos = !!(e.todosOsElementos && e.elementos.length > 1);
    e.requisitoRitual = e.requisitoRitual || "";
    e.circulo = Math.max(1, Math.min(4, Number(e.circulo) || 1));
    e.custo = custoDoCirculo(e.circulo);
    e.efeitos = Array.isArray(e.efeitos) ? e.efeitos : [];
    e.notas = Array.isArray(e.notas) ? e.notas : [];
    /* Publicação com erro (AS2): o texto impresso e a leitura adotada,
       lado a lado — nunca uma substituição silenciosa. */
    e.divergencias = Array.isArray(e.divergencias) ? e.divergencias : [];
    e.alias = Array.isArray(e.alias) ? e.alias : [];
    e.escopo = escopoDaEntrada(e);
    e.versoes = normalizarVersoes(e);
    e.nomesDosElementos = e.elementos.map(nomeDoElemento);
    e.classificacao = rotuloCirculo(e.circulo) + " · " + e.nomesDosElementos.join(e.todosOsElementos ? " e " : ", ");
    e.chaveBusca = normalizarTexto([e.nome].concat(e.alias).join(" | "));
    return e;
  }

  function normalizarCatalogo(dados) {
    var rituais = (dados && Array.isArray(dados.rituais) ? dados.rituais : []).map(normalizarEntrada);
    var porId = {};
    rituais.forEach(function (e) { porId[e.id] = e; });
    return congelar({ versao: dados && dados.versao, rituais: rituais, porId: porId });
  }

  /* =================================================================
     CARGA SOB DEMANDA
     -----------------------------------------------------------------
     O catálogo não vem com a página: entra na primeira vez que alguém
     abre a biblioteca. Uma falha de rede não fica guardada.
     ================================================================= */

  var pronto = null;
  var emCarga = null;

  function carregar() {
    if (pronto) return Promise.resolve(pronto);
    if (global.RAMAOrdemRituaisDados) {
      pronto = normalizarCatalogo(global.RAMAOrdemRituaisDados);
      return Promise.resolve(pronto);
    }
    if (emCarga) return emCarga;
    if (typeof document === "undefined" || !document.createElement) {
      return Promise.reject(new Error("sem_documento"));
    }

    emCarga = new Promise(function (ok, falha) {
      var script = document.createElement("script");
      var prazo = null;
      function terminar(erro) {
        clearTimeout(prazo);
        script.onload = script.onerror = null;
        if (erro) {
          if (script.parentNode) script.parentNode.removeChild(script);
          falha(erro);
          return;
        }
        if (!global.RAMAOrdemRituaisDados) { falha(new Error("vazio")); return; }
        pronto = normalizarCatalogo(global.RAMAOrdemRituaisDados);
        ok(pronto);
      }
      script.src = U() && U().url ? U().url(ARQUIVO_DADOS) : ARQUIVO_DADOS;
      script.async = true;
      script.onload = function () { terminar(null); };
      script.onerror = function () { terminar(new Error("rede")); };
      prazo = setTimeout(function () { terminar(new Error("prazo")); }, PRAZO_CARGA_MS);
      (document.head || document.body || document.documentElement).appendChild(script);
    });

    emCarga.then(null, function () { emCarga = null; });
    return emCarga.then(function (c) { emCarga = null; return c; });
  }

  function catalogoPronto() { return pronto; }

  /* =================================================================
     BUSCA E FILTROS
     ================================================================= */

  /* Suplemento desligado (v6.1, js/suplementos.js): fora das NOVAS
     escolhas. O que a ficha já tem não passa por aqui. */
  function liberada(fonte) {
    var Cat = global.RAMAOrdemCatalogo;
    return !Cat || !Cat.fonteLiberada || Cat.fonteLiberada(fonte);
  }

  /* filtros: { busca, elemento, circulo, fonte, incluirDesligados } —
     cada um vazio quer dizer "todos", e eles se combinam. */
  function filtrar(catalogo, filtros) {
    var f = filtros || {};
    var termo = normalizarTexto(f.busca);
    var circulo = f.circulo === "" || f.circulo === undefined || f.circulo === null ? null : Number(f.circulo);
    return (catalogo ? catalogo.rituais : []).filter(function (e) {
      if (termo && e.chaveBusca.indexOf(termo) < 0) return false;
      if (f.elemento && e.elementos.indexOf(f.elemento) < 0) return false;
      if (circulo && e.circulo !== circulo) return false;
      if (f.fonte && e.fonte !== f.fonte) return false;
      if (!f.incluirDesligados && !liberada(e.fonte)) return false;
      return true;
    });
  }

  /* Quantos resultados cada valor de um filtro teria, com os OUTROS
     filtros aplicados — é o que deixa a contagem do chip honesta. */
  function contagens(catalogo, filtros) {
    var f = filtros || {};
    var semElemento = filtrar(catalogo, { busca: f.busca, circulo: f.circulo, fonte: f.fonte });
    var semCirculo = filtrar(catalogo, { busca: f.busca, elemento: f.elemento, fonte: f.fonte });
    var semFonte = filtrar(catalogo, { busca: f.busca, elemento: f.elemento, circulo: f.circulo });

    var elementos = {};
    ELEMENTOS.forEach(function (el) {
      elementos[el.chave] = semElemento.filter(function (e) { return e.elementos.indexOf(el.chave) >= 0; }).length;
    });
    var circulos = {};
    CIRCULOS.forEach(function (n) {
      circulos[n] = semCirculo.filter(function (e) { return e.circulo === n; }).length;
    });
    var fontes = {};
    Object.keys(ROTULO_FONTE).forEach(function (k) {
      fontes[k] = semFonte.filter(function (e) { return e.fonte === k; }).length;
    });

    return {
      elementos: elementos, circulos: circulos, fontes: fontes,
      todosElementos: semElemento.length,
      todosCirculos: semCirculo.length,
      todasFontes: semFonte.length,
      total: filtrar(catalogo, f).length,
    };
  }

  /* As fontes que o catálogo carregado realmente tem — o filtro de livro
     só aparece quando há mais de uma. */
  function fontesDoCatalogo(catalogo) {
    var vistas = {};
    (catalogo ? catalogo.rituais : []).forEach(function (e) { if (liberada(e.fonte)) vistas[e.fonte] = true; });
    /* Na ordem de FONTES (a do registro de livros). */
    return FONTES.filter(function (k) { return vistas[k]; }).concat(Object.keys(vistas).filter(function (k) { return FONTES.indexOf(k) < 0; }));
  }

  function ordenarPorNome(a, b) { return a.nome.localeCompare(b.nome, "pt-BR"); }

  /* Agrupado por círculo, e dentro dele em ordem alfabética: é como o
     livro organiza a lista de rituais. */
  function porCirculo(entradas) {
    return CIRCULOS.map(function (n) {
      return {
        circulo: n,
        titulo: rotuloCirculo(n),
        custo: custoDoCirculo(n),
        entradas: entradas.filter(function (e) { return e.circulo === n; }).sort(ordenarPorNome),
      };
    }).filter(function (g) { return g.entradas.length; });
  }

  /* =================================================================
     APRESENTAÇÃO
     ================================================================= */

  /* O que cabe na linha fechada: nada vazio, e nada repetido — círculo
     e elemento já estão na linha de classificação, acima. */
  /* A linha do ritual ao lado das etiquetas de elemento: o círculo, e
     "todos os elementos" quando o ritual pede todos (a etiqueta sozinha
     não diz). O elemento já está na etiqueta: não se repete. */
  function linhaSemElementos(e) {
    return rotuloCirculo(e.circulo) + (e.todosOsElementos && (e.elementos || []).length > 1 ? " · exige todos os elementos" : "");
  }

  function resumoCompacto(e) {
    var pares = [["Custo", e.custo + " PE"]];
    if (e.execucao) pares.push(["Execução", e.execucao]);
    if (e.alcance) pares.push(["Alcance", e.alcance]);
    if (e.duracao) pares.push(["Duração", e.duracao]);
    return pares;
  }

  /* Pares [rótulo, valor] dos detalhes. Só o que existe. */
  function detalhes(e) {
    var p = [];
    function par(r, v) { if (v !== null && v !== undefined && v !== "") p.push([r, String(v)]); }
    par(e.todosOsElementos ? "Elementos" : "Elemento", e.nomesDosElementos.join(e.todosOsElementos ? " e " : ", "));
    par("Círculo", rotuloCirculo(e.circulo));
    par("Custo", e.custo + " PE (forma básica)");
    par("Execução", e.execucao);
    par("Alcance", e.alcance);
    if (e.escopo) par(e.escopo.rotulo, e.escopo.texto);
    par("Duração", e.duracao);
    par("Resistência", e.resistencia);
    par("Fonte", referencia(e));
    return p;
  }

  function referencia(e) {
    /* Extra (v5.1): conteúdo oficial avulso — sem livro nem página. */
    if (e.fonte === "EXTRA") return (NOME_FONTE.EXTRA || "Extra") + (e.material ? " · " + e.material : "");
    return (NOME_FONTE[e.fonte] || e.fonte) + (e.pagina > 0 ? ", p. " + e.pagina : " (página não informada)");
  }

  /* Rituais do catálogo cuja fonte foi corrigida depois de copiados para
     fichas. A cópia guarda a fonte de quando foi trazida; aqui ela passa
     a mostrar a certa, sem trocar id, mecânica nem vínculos — o mesmo
     ritual, não outro. Barganha Insana veio de um marca-página (v5.1). */
  var FONTES_CORRIGIDAS = {
    "op.ritual.barganha-insana": {
      fonte: "EXTRA", material: "Marca-página",
      textos: [
        ["Fonte: Ordem Paranormal RPG (página não informada).", "Fonte: Extra · Marca-página."],
        ["Nota: Entrada do livro básico por decisão da mesa: o ritual não foi localizado nos PDFs disponíveis, e a página não é informada.",
          "Nota: Conteúdo oficial avulso (Extra): o ritual veio de um marca-página, não de um livro — por isso não há página."],
      ],
    },
  };

  function corrigirFonteDoCatalogo(ritual) {
    var c = ritual && FONTES_CORRIGIDAS[ritual.origemCatalogoId];
    if (!c) return ritual;
    if (ritual.ordem && ritual.ordem.referencia) ritual.ordem.referencia = { fonte: c.fonte, material: c.material };
    ["complemento", "descricao"].forEach(function (campo) {
      if (typeof ritual[campo] !== "string") return;
      c.textos.forEach(function (par) { ritual[campo] = ritual[campo].split(par[0]).join(par[1]); });
    });
    return ritual;
  }

  /* Regras que acompanham o tipo de ritual — escritas uma vez aqui, e
     não repetidas em cada entrada do arquivo de dados. */
  function regrasGerais(e) {
    var r = [];
    r.push("Conjurar exige a ação indicada, " + e.custo + " PE, uma mão livre e gesticular; o limite de PE por turno vale para o custo total (OPRPG p. 119).");
    if (e.elemento === "medo") {
      r.push("Rituais de Medo não pedem componentes, mas só Marcados os conjuram. Cada conjuração custa dano mental igual ao custo em PE e 1 ponto de Sanidade permanente — 2 na forma discente, 3 na verdadeira (OPRPG p. 121).");
      r.push("Não existe afinidade com Medo, então ela nunca é pré-requisito aqui.");
    } else {
      r.push("Exige componentes ritualísticos do elemento, e o Custo do Paranormal: Ocultismo contra DT 20 + o custo em PE; falhando, dano mental igual ao custo, e por 5 ou mais também 1 ponto de Sanidade permanente (OPRPG p. 121).");
    }
    if (e.todosOsElementos) {
      r.push("Ritual de vários elementos: pertence a " + e.nomesDosElementos.join(" e ") + " ao mesmo tempo. Aprender segue a regra de sempre, mais duas exigências: os pré-requisitos com todas as entidades e afinidade com pelo menos um dos elementos (Arquivos Secretos 1, p. 49).");
    }
    if (e.versoes.length > 1) {
      r.push("Só uma forma avançada por conjuração, e o que a linha dela não menciona continua igual (OPRPG p. 121).");
    }
    if (e.resistencia) {
      r.push("A DT da resistência é 10 + nível de exposição + Presença do conjurador (OPRPG p. 121).");
    }
    return r;
  }

  /* O que a entrada exige de quem conjura. */
  function requisitos(e) {
    var r = [];
    r.push("Conjurar " + rotuloCirculo(e.circulo) + " (aprender rituais vem do poder Aprender Ritual ou das habilidades de ocultista).");
    e.versoes.forEach(function (v) {
      if (!v.basica && v.requisito) r.push(v.nome + ": requer " + v.requisito + ".");
    });
    if (e.escolha && e.escolha.tipo === "elemento") {
      r.push("O elemento é escolhido ao aprender o ritual e não muda depois.");
    }
    if (e.todosOsElementos) {
      r.push("Aprender: afinidade com " + e.nomesDosElementos.join(" ou ") + " (Arquivos Secretos 1, p. 49).");
    }
    if (e.requisitoRitual) {
      var base = pronto && pronto.porId[e.requisitoRitual];
      r.push("Aprender: só quem já conjura " + (base ? base.nome : "o ritual de origem") + ".");
    }
    return r;
  }

  /* O que a ficha faz com o ritual — dito com honestidade. */
  function naFicha(e) {
    var partes = ["Os campos do ritual e as versões entram preenchidos."];
    var temRolagem = e.versoes.some(function (v) { return v.dano || v.rolagens.length; });
    if (temRolagem) partes.push("As versões com expressão de dados ganham botão de rolagem, pelo mesmo motor de dados da ficha.");
    else partes.push("Este ritual não tem expressão de dados: nenhum botão de rolagem é inventado para ele.");
    partes.push("O custo em PE é mostrado (básico e total de cada versão), mas conjurar é da mesa: a ficha não gasta PE, não aplica condição e não faz teste de resistência.");
    return {
      automacao: temRolagem ? "parcial" : "texto",
      texto: partes.join(" "),
    };
  }

  /* Quantas cópias de uma entrada já estão na ficha (pelo rastro). */
  function quantasNaFicha(e, rituais) {
    return (rituais || []).filter(function (r) { return r && r.origemCatalogoId === e.id; }).length;
  }

  /* =================================================================
     A FICHA OLHANDO O RITUAL
     -----------------------------------------------------------------
     Avisos, nunca bloqueios: a mesa decide. Nada aqui muda NEX,
     afinidade, nível ou escolha de progressão.
     ================================================================= */

  function conferencias(e, ordem) {
    var avisos = [];
    var R = global.RAMAOrdemRegras;
    if (!R || !ordem) return avisos;

    if (modoDoElemento(e, ordem) === "dinamico") avisos.push(NOTA_DINAMICO);

    var rit = R.rituais(ordem);
    if (!rit.circuloMaximo) {
      avisos.push("Nesta ficha, a classe não conjura rituais por NEX. Registrar o ritual não muda isso — aprender vem de uma escolha de progressão, como o poder Aprender Ritual.");
    } else if (e.circulo > rit.circuloMaximo) {
      avisos.push("Nesta ficha, o círculo máximo é o " + ROMANOS[rit.circuloMaximo] + " (NEX " + ordem.nex + "%): este ritual é de " + rotuloCirculo(e.circulo) + ".");
    }

    var limitePe = R.limiteDeEsforco ? R.limiteDeEsforco(ordem).total : 0;
    if (limitePe) {
      var caras = e.versoes.filter(function (v) { return v.custoTotal > limitePe; });
      if (caras.length) {
        avisos.push("O limite de PE por turno desta ficha é " + limitePe + ": " +
          caras.map(function (v) { return v.nome + " (" + v.custoTotal + " PE)"; }).join(", ") +
          " ficaria fora do alcance.");
      }
    }

    var afinidade = ordem.afinidade && ordem.afinidade.elemento;
    var exigemAfinidade = e.versoes.filter(function (v) { return /afinidade/i.test(v.requisito); });
    if (exigemAfinidade.length && e.elemento !== "medo") {
      if (!afinidade) {
        avisos.push("Formas avançadas deste ritual pedem afinidade, e esta ficha ainda não tem afinidade elemental.");
      } else if (e.elementos.indexOf(afinidade) < 0) {
        avisos.push("A afinidade desta ficha é " + nomeDoElemento(afinidade) + "; as formas que pedem afinidade com " + e.nomesDosElementos.join(" ou ") + " não se aplicam.");
      }
    }

    if (e.elemento === "medo") {
      avisos.push("Ritual de Medo: cada conjuração custa Sanidade permanente (1, 2 na discente, 3 na verdadeira) e dano mental igual ao custo em PE.");
    }
    return avisos;
  }

  /* O que muda num ritual por causa de ONDE ele está guardado. O
     grimório de Graduado não é uma pasta com outro nome: conjurar de lá
     tem condição própria (OPRPG p.35). */
  function condicoesDoDestino(destino) {
    var A = global.RAMAOrdemAprendizado;
    if (!A || destino !== A.DESTINOS.grimorio.chave) return [];
    return [
      "Está no grimório: para conjurar, é preciso empunhá-lo e gastar uma ação completa folheando para relembrar o ritual.",
      "O grimório ocupa 1 espaço no inventário. Perdido, é replicado com duas ações de interlúdio.",
    ];
  }

  /* A DT de resistência dos rituais desta ficha — informação, não
     automação: 10 + nível de exposição + Presença (OPRPG p. 121). O
     "nível de exposição" é o mesmo degrau de progressão que o motor já
     usa em PV, PE e limite de esforço. */
  function dtDeResistencia(ordem) {
    var R = global.RAMAOrdemRegras;
    if (!R || !ordem || !R.trilho) return null;
    var t = R.trilho(ordem);
    if (!t || !t.passos) return null;
    /* Ser Escarificado (AS7 p. 85) troca a Presença pelo atributo do
       elemento, no dia da escarificação. */
    var atDt = R.atributoDaDt ? R.atributoDaDt(ordem) : "pre";
    var presenca = R.atributo(ordem, atDt);
    /* Habilidades que sobem a DT de todos os rituais — hoje só Rituais
       Eficientes, de Graduado (OPRPG p.35). Vem da progressão, não de
       uma segunda tabela aqui. */
    var extra = (R.rituais ? (R.rituais(ordem).dtExtra || null) : null) || { total: 0, partes: [] };
    /* A regra da mesa para a DT dos rituais entra sobre esse total. */
    var calculada = 10 + t.passos + presenca + extra.total;
    var mesa = R.aplicarMesaNumero ? R.aplicarMesaNumero(ordem, "rituais:dt", calculada) : { total: calculada, mesa: null };
    return {
      total: mesa.total,
      calculada: calculada,
      mesa: mesa.mesa,
      nivel: t.passos,
      rotulo: t.rotulo,
      presenca: presenca,
      atributoDt: atDt,
      extra: extra.total,
      partesExtra: extra.partes,
    };
  }

  /* =================================================================
     ESCOLHA AO ADICIONAR
     ================================================================= */

  function opcoesDaEscolha(escolha) {
    if (!escolha) return [];
    if (escolha.tipo === "elemento") {
      var lista = Array.isArray(escolha.opcoes) && escolha.opcoes.length
        ? escolha.opcoes
        : ELEMENTOS.map(function (e) { return e.chave; });
      return lista.map(function (k) { return { valor: k, rotulo: nomeDoElemento(k) }; });
    }
    return [];
  }

  function validarEscolha(escolha, valor) {
    if (!escolha) return { ok: true, valor: null, rotulo: "" };
    var bruto = valor === undefined || valor === null ? "" : String(valor).trim();
    if (!bruto) return { ok: false, mensagem: "Escolha: " + String(escolha.rotulo || "opção").toLowerCase() + "." };
    var opcao = opcoesDaEscolha(escolha).filter(function (o) { return o.valor === bruto; })[0];
    if (!opcao) return { ok: false, mensagem: (escolha.rotulo || "Escolha") + ": opção inválida." };
    return { ok: true, valor: opcao.valor, rotulo: opcao.rotulo };
  }

  /* =================================================================
     ENTRADA → RITUAL DA FICHA
     -----------------------------------------------------------------
     Devolve { ok, dados } para RAMAFicha.criarRitual(dados), ou
     { ok:false, mensagem }. Não toca na ficha: quem chama insere.
     ================================================================= */

  function paraFicha(e, opcoes) {
    var o = opcoes || {};
    if (!e) return { ok: false, mensagem: "Ritual desconhecido." };

    /* `semEscolha`: o elemento fica para a conjuração (Amaldiçoar Arma no
       modo Dinâmico, ou um ritual conjurado sem ser aprendido). Sem
       escolha não há elemento — nunca o primeiro da lista. */
    var semEscolha = !!(e.escolha && o.semEscolha && !o.escolha);
    var escolhida = semEscolha ? { ok: true, valor: null, rotulo: "" } : validarEscolha(e.escolha, o.escolha);
    if (!escolhida.ok) return { ok: false, mensagem: escolhida.mensagem };

    var elemento = escolhida.valor || (semEscolha ? "" : e.elemento);
    var dados = {
      nome: e.nome,
      circulo: rotuloCirculo(e.circulo),
      elemento: e.todosOsElementos ? e.nomesDosElementos.join(" e ") : (elemento ? nomeDoElemento(elemento) : ""),
      execucao: e.execucao || "",
      alcance: e.alcance || "",
      alvo: e.alvo || "",
      area: e.area || "",
      efeito: e.efeito || "",
      duracao: e.duracao || "",
      resistencia: e.resistencia || "",
      /* v2.32: a descrição é só o efeito; as formas avançadas já vão
         estruturadas em `versoes`, e regras gerais, notas, divergências
         e fonte vão para `complemento` — uma região à parte no cartão. */
      descricao: descricaoPrincipal(e, escolhida),
      complemento: complementoDaInstancia(e),
      origemCatalogoId: e.id,
      ordem: Object.assign(elemento ? { elemento: elemento } : {}, {
        circulo: e.circulo,
        custo: e.custo,
        referencia: e.material ? { fonte: e.fonte, material: e.material } : { fonte: e.fonte, pagina: e.pagina },
      }, e.todosOsElementos ? { elementos: e.elementos.slice(), todosOsElementos: true } : {}),
      versoes: e.versoes.map(function (v) {
        var versao = { nome: v.nome, dano: v.dano, danoExtra: v.danoExtra };
        if (!v.basica && v.custo) versao.custo = v.custo;
        if (v.requisito) versao.requisito = v.requisito;
        if (v.alteracoes) versao.alteracoes = v.alteracoes;
        if (v.rolagens.length) {
          versao.rolagens = v.rolagens.map(function (r) {
            return { tipo: r.tipo, rotulo: r.rotulo, expressao: r.expressao, extra: r.extra };
          });
        }
        return versao;
      }),
    };

    return { ok: true, dados: dados };
  }

  /* A linha que a descrição das cópias anteriores à v2.32 trazia para
     cada forma avançada. O cartão a reconhece pelo texto EXATO, montado
     com os dados do próprio ritual — nunca por palavra solta. */
  function linhaDeVersaoGerada(nome, adicional, total, requisito, alteracoes) {
    return "• " + nome + " (+" + adicional + " PE, total " + total + " PE)" +
      (requisito ? " — requer " + requisito : "") + ": " + (alteracoes || "veja o livro");
  }

  function descricaoPrincipal(e, escolhida) {
    var partes = [e.resumo];
    if (escolhida && escolhida.rotulo && e.escolha) partes.push(e.escolha.rotulo + ": " + escolhida.rotulo + ".");
    if (e.efeitos.length) partes.push(e.efeitos.map(function (x) { return "• " + x; }).join("\n"));
    var texto = partes.filter(Boolean).join("\n\n");
    return texto.slice(0, 8000);
  }

  function complementoDaInstancia(e) {
    var partes = [];
    var regras = regrasGerais(e);
    if (regras.length) partes.push(regras.map(function (x) { return "• " + x; }).join("\n"));
    if (e.notas.length) partes.push(e.notas.map(function (x) { return "Nota: " + x; }).join("\n"));
    if (e.divergencias.length) {
      partes.push(e.divergencias.map(function (d) {
        return "Divergência — " + d.trecho + ". Impresso: " + d.publicado + " Adotado: " + d.adotado;
      }).join("\n"));
    }
    partes.push("Fonte: " + referencia(e) + ".");
    return partes.filter(Boolean).join("\n\n").slice(0, 8000);
  }

  /* A descrição única das cópias até a v2.31 (resumo, efeitos, versões,
     regras e fonte). Continua aqui para quem quiser o texto corrido. */
  function descricaoDaInstancia(e, escolhida) {
    var partes = [e.resumo];
    if (escolhida && escolhida.rotulo && e.escolha) partes.push(e.escolha.rotulo + ": " + escolhida.rotulo + ".");
    if (e.efeitos.length) partes.push(e.efeitos.map(function (x) { return "• " + x; }).join("\n"));

    var avancadas = e.versoes.filter(function (v) { return !v.basica; });
    if (avancadas.length) {
      partes.push(avancadas.map(function (v) {
        return linhaDeVersaoGerada(v.nome, v.custo, v.custoTotal, v.requisito, v.alteracoes);
      }).join("\n"));
    }

    var regras = regrasGerais(e);
    if (regras.length) partes.push(regras.map(function (x) { return "• " + x; }).join("\n"));
    if (e.notas.length) partes.push(e.notas.map(function (x) { return "Nota: " + x; }).join("\n"));
    if (e.divergencias.length) {
      partes.push(e.divergencias.map(function (d) {
        return "Divergência — " + d.trecho + ". Impresso: " + d.publicado + " Adotado: " + d.adotado;
      }).join("\n"));
    }
    partes.push("Fonte: " + referencia(e) + ".");

    var texto = partes.filter(Boolean).join("\n\n");
    return texto.length <= 8000 ? texto : texto.slice(0, 8000);
  }

  /* =================================================================
     O BLOCO `ordem` DE UM RITUAL DA FICHA
     -----------------------------------------------------------------
     Só os campos que as regras leem como número: elemento, círculo,
     custo em PE da forma básica e a referência do livro. O resto do
     ritual é texto, igual numa ficha universal.
     ================================================================= */

  var FONTES = Object.keys(SIGLA_FONTE);

  function normalizarDados(bruto) {
    if (!bruto || typeof bruto !== "object") return null;
    var saida = {};

    var elemento = String(bruto.elemento || "");
    if (elementoAceito(elemento)) saida.elemento = elemento;

    /* Ritual de vários elementos (AS1 p. 49): a lista inteira, e a marca
       de que ele pertence a todos de uma vez. */
    if (Array.isArray(bruto.elementos)) {
      var lista = bruto.elementos.map(String).filter(function (k, i, l) {
        return elementoAceito(k) && l.indexOf(k) === i;
      });
      if (lista.length > 1 && bruto.todosOsElementos === true) {
        saida.elementos = lista;
        saida.todosOsElementos = true;
        if (!saida.elemento) saida.elemento = lista[0];
      }
    }

    var copias = copiasDeElementos(bruto, [saida.elemento].concat(saida.elementos || []));
    if (copias) saida.elementosHomebrew = copias;

    var circulo = Math.round(Number(bruto.circulo));
    if (circulo >= 1 && circulo <= 4) saida.circulo = circulo;

    var custo = Math.round(Number(bruto.custo));
    if (Number.isFinite(custo) && custo >= 0 && custo <= 999) saida.custo = custo;

    if (bruto.referencia && typeof bruto.referencia === "object") {
      var fonte = String(bruto.referencia.fonte || "");
      var pagina = Math.round(Number(bruto.referencia.pagina));
      if (FONTES.indexOf(fonte) >= 0 && pagina > 0 && pagina < 2000) {
        saida.referencia = { fonte: fonte, pagina: pagina };
      } else if (FONTES.indexOf(fonte) >= 0) {
        /* Fonte sem página: conteúdo Extra (v5.1), com o material dele. */
        saida.referencia = { fonte: fonte };
        var material = String(bruto.referencia.material || "").trim().slice(0, 80);
        if (material) saida.referencia.material = material;
      }
    }

    return Object.keys(saida).length ? saida : null;
  }

  /* Os dados de Ordem de um ritual qualquer, com o custo derivado do
     círculo quando ele não vem gravado. */
  function dadosDoRitual(ritual) {
    var d = (ritual && ritual.ordem && typeof ritual.ordem === "object") ? normalizarDados(ritual.ordem) : null;
    var saida = d || {};
    if (saida.circulo && saida.custo === undefined) saida.custo = custoDoCirculo(saida.circulo);
    return saida;
  }

  /* O custo total de uma versão: o da forma básica mais o acréscimo
     dela. Nunca soma o básico duas vezes. */
  function custoDaVersao(ritual, versao) {
    var d = dadosDoRitual(ritual);
    var base = d.custo !== undefined ? d.custo : (d.circulo ? custoDoCirculo(d.circulo) : null);
    if (base === null || base === undefined) return null;
    var adicional = versao && versao.custo ? Math.max(0, Math.round(Number(versao.custo) || 0)) : 0;
    return { base: base, adicional: adicional, total: base + adicional };
  }

  /* =================================================================
     AMALDIÇOAR ARMA: ELEMENTO FIXO OU DINÂMICO
     -----------------------------------------------------------------
     A regra publicada (OPRPG p. 124) escolhe o elemento ao aprender: é o
     modo Fixo, o padrão. No Dinâmico (regra opcional da ficha, uma
     adaptação da mesa), cada conjuração escolhe o seu.

     O elemento do aprendizado mora no próprio ritual e NÃO muda com o
     modo nem com o uso. Quem conjura trabalha com uma cópia do ritual com
     o elemento daquela vez (comElemento); quem mostra usa naVisao. O
     reconhecimento é pelo vínculo com o catálogo, nunca pelo nome.
     ================================================================= */

  var AMALDICOAR_ARMA = "op.ritual.amaldicoar-arma";
  var ELEMENTOS_DE_AMALDICOAR = ["conhecimento", "energia", "morte", "sangue"];
  var NOTA_DINAMICO = "Dinâmico, adaptação desta mesa: o elemento é escolhido a cada conjuração, entre Conhecimento, Energia, " +
    "Morte e Sangue. Pela regra publicada, ele é escolhido ao aprender o ritual (Ordem Paranormal RPG, p. 124).";

  /* "" (não é este ritual), "fixo" ou "dinamico". Serve para o ritual da
     ficha e para a entrada do catálogo. */
  function modoDoElemento(ritual, ordem) {
    var id = ritual ? (ritual.origemCatalogoId || (ritual.escolha ? ritual.id : "")) : "";
    if (id !== AMALDICOAR_ARMA) return "";
    var OP = global.RAMAOrdemOpcionais;
    return OP && OP.ligada(ordem, "amaldicoarDinamico") ? "dinamico" : "fixo";
  }

  /* O elemento com que o ritual foi aprendido; "" quando não há. */
  function elementoFixo(ritual) {
    var d = dadosDoRitual(ritual);
    if (d.elemento) return d.elemento;
    var texto = String((ritual && ritual.elemento) || "").trim().toLowerCase();
    return ELEMENTOS.filter(function (e) { return e.nome.toLowerCase() === texto; }).map(function (e) { return e.chave; })[0] || "";
  }

  /* A linha do elemento na descrição: uma só, depois do resumo. */
  function comLinhaDoElemento(descricao, linha) {
    var blocos = String(descricao || "").split(/\n\s*\n/).filter(function (b) { return b.trim() && !/^Elemento do ritual: [^\n]*$/.test(b.trim()); });
    if (linha) blocos.splice(1, 0, linha);
    return blocos.join("\n\n");
  }

  function copiaSemElemento(ritual) {
    var ordem = Object.assign({}, ritual.ordem || {});
    delete ordem.elemento;
    delete ordem.elementos;
    delete ordem.todosOsElementos;
    return Object.assign({}, ritual, { ordem: ordem });
  }

  /* Uma CÓPIA do ritual com o elemento desta conjuração. */
  function comElemento(ritual, elemento) {
    var c = copiaSemElemento(ritual);
    c.ordem.elemento = elemento;
    c.elemento = nomeDoElemento(elemento);
    c.descricao = comLinhaDoElemento(ritual.descricao, "Elemento do ritual: " + c.elemento + ".");
    return c;
  }

  /* Modo Fixo sem elemento: grava a escolha no próprio ritual. */
  function fixarElemento(ritual, elemento) {
    if (!ritual || ELEMENTOS_DE_AMALDICOAR.indexOf(elemento) < 0) return false;
    var c = comElemento(ritual, elemento);
    ritual.ordem = c.ordem;
    ritual.elemento = c.elemento;
    ritual.descricao = c.descricao;
    return true;
  }

  /* O ritual como a ficha o mostra e agrupa. Devolve o próprio ritual
     quando não há o que mudar; nunca altera o que recebeu. */
  function naVisao(ritual, ordem) {
    var modo = modoDoElemento(ritual, ordem);
    if (!modo || (modo === "fixo" && elementoFixo(ritual))) return ritual;
    /* Um elemento escrito à mão, que não é do livro, fica como está. */
    if (modo === "fixo" && String(ritual.elemento || "").trim()) return ritual;
    var c = copiaSemElemento(ritual);
    c.elemento = modo === "dinamico" ? "Elemento escolhido ao usar" : "Elemento a escolher";
    c.descricao = comLinhaDoElemento(ritual.descricao, modo === "dinamico" ? NOTA_DINAMICO : "");
    return c;
  }

  global.RAMAOrdemRituais = {
    AMALDICOAR_ARMA: AMALDICOAR_ARMA,
    ELEMENTOS_DE_AMALDICOAR: ELEMENTOS_DE_AMALDICOAR,
    NOTA_DINAMICO: NOTA_DINAMICO,
    modoDoElemento: modoDoElemento,
    elementoFixo: elementoFixo,
    comElemento: comElemento,
    fixarElemento: fixarElemento,
    naVisao: naVisao,
    SIMBOLO_PROVISORIO: SIMBOLO_PROVISORIO,
    idDoSimbolo: idDoSimbolo,
    caminhoDoSimbolo: caminhoDoSimbolo,
    imagemDoRitual: imagemDoRitual,
    simbolo: simbolo,
    linhaDeVersaoGerada: linhaDeVersaoGerada,
    descricaoPrincipal: descricaoPrincipal,
    complementoDaInstancia: complementoDaInstancia,
    descricaoDaInstancia: descricaoDaInstancia,
    ELEMENTOS: ELEMENTOS,
    CIRCULOS: CIRCULOS,
    ROTULO_FONTE: ROTULO_FONTE,
    NOME_FONTE: NOME_FONTE,
    SIGLA_FONTE: SIGLA_FONTE,
    TIPOS_DE_ROLAGEM: TIPOS_DE_ROLAGEM,

    carregar: carregar,
    catalogoPronto: catalogoPronto,
    normalizarCatalogo: normalizarCatalogo,
    normalizarTexto: normalizarTexto,

    filtrar: filtrar,
    contagens: contagens,
    fontesDoCatalogo: fontesDoCatalogo,
    porCirculo: porCirculo,

    resumoCompacto: resumoCompacto,
    detalhes: detalhes,
    regrasGerais: regrasGerais,
    requisitos: requisitos,
    naFicha: naFicha,
    referencia: referencia,
    corrigirFonteDoCatalogo: corrigirFonteDoCatalogo,
    rotuloCirculo: rotuloCirculo,
    linhaSemElementos: linhaSemElementos,
    nomeDoElemento: nomeDoElemento,
    custoDoCirculo: custoDoCirculo,
    quantasNaFicha: quantasNaFicha,

    conferencias: conferencias,
    condicoesDoDestino: condicoesDoDestino,
    dtDeResistencia: dtDeResistencia,

    opcoesDaEscolha: opcoesDaEscolha,
    validarEscolha: validarEscolha,
    paraFicha: paraFicha,

    normalizarDados: normalizarDados,
    dadosDoRitual: dadosDoRitual,
    custoDaVersao: custoDaVersao,

    /* Só para os testes: esquece o que foi carregado. */
    _esquecer: function () { pronto = null; emCarga = null; },
  };
})(typeof window !== "undefined" ? window : globalThis);
