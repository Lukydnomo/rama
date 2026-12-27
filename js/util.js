/* =====================================================================
   R.A.M.A. — utilidades
   ---------------------------------------------------------------------
   O que não pertence a nenhum módulo específico e é usado por todos:
   identificadores, datas, números, DOM e comparação.

   Regra para entrar aqui: ser usado por pelo menos dois módulos e não
   ter dono natural. Isto não é um depósito de funções órfãs.
   ===================================================================== */

(function (global) {
  "use strict";

  /* =================================================================
     IDENTIFICADORES
     -----------------------------------------------------------------
     Todo registro que persiste nasce com um id que não muda nunca.
     Nome muda, posição na lista muda, linha da planilha muda — o id
     não. É o que permite renomear e reordenar sem quebrar referência.
     ================================================================= */

  function uuid() {
    if (global.crypto && global.crypto.randomUUID) return global.crypto.randomUUID();
    /* Navegador antigo: 16 bytes do gerador criptográfico montados à mão
       na forma v4. Math.random ficaria de fora — id previsível é id que
       colide. */
    var b = new Uint8Array(16);
    (global.crypto || global.msCrypto).getRandomValues(b);
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    var h = [];
    for (var i = 0; i < 16; i++) h.push(b[i].toString(16).padStart(2, "0"));
    return h.slice(0, 4).join("") + "-" + h.slice(4, 6).join("") + "-" +
           h.slice(6, 8).join("") + "-" + h.slice(8, 10).join("") + "-" +
           h.slice(10, 16).join("");
  }

  /* Código curto e legível para mostrar na interface (REGISTRO // 2F91A).
     É enfeite derivado do id, não identidade: nunca use para procurar. */
  function codigoCurto(id) {
    var texto = String(id || "");
    var soma = 5381;
    for (var i = 0; i < texto.length; i++) soma = ((soma * 33) ^ texto.charCodeAt(i)) >>> 0;
    return soma.toString(16).toUpperCase().padStart(5, "0").slice(-5);
  }

  /* =================================================================
     DATAS
     -----------------------------------------------------------------
     No banco tudo é ISO em UTC. Na tela tudo é horário local de quem
     está olhando, no formato brasileiro. A conversão acontece só aqui.
     ================================================================= */

  function agoraISO() { return new Date().toISOString(); }

  function paraData(valor) {
    if (!valor) return null;
    if (valor instanceof Date) return isNaN(valor.getTime()) ? null : valor;
    var d = new Date(valor);
    return isNaN(d.getTime()) ? null : d;
  }

  function dataCurta(valor) {
    var d = paraData(valor);
    if (!d) return "—";
    return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
  }

  function horaCurta(valor) {
    var d = paraData(valor);
    if (!d) return "";
    return d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }

  function dataHora(valor) {
    var d = paraData(valor);
    if (!d) return "—";
    return dataCurta(d) + " " + horaCurta(d);
  }

  /* "agora", "há 5 min", "há 2 h", "há 3 d" — o suficiente para o
     indicador de sincronização sem virar biblioteca de datas. */
  function haQuanto(quando) {
    var d = paraData(quando);
    if (!d) return "";
    var s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
    if (s < 45) return "agora";
    if (s < 3600) return "há " + Math.round(s / 60) + " min";
    if (s < 86400) return "há " + Math.round(s / 3600) + " h";
    return "há " + Math.round(s / 86400) + " d";
  }

  /* =================================================================
     NÚMEROS
     -----------------------------------------------------------------
     Campo de texto devolve string, e string vazia vira NaN. Toda
     entrada numérica passa por aqui antes de virar dado.
     ================================================================= */

  function inteiro(valor, padrao) {
    var n = parseInt(valor, 10);
    return Number.isFinite(n) ? n : (padrao === undefined ? 0 : padrao);
  }

  function numero(valor, padrao) {
    if (typeof valor === "number") return Number.isFinite(valor) ? valor : (padrao || 0);
    var texto = String(valor === undefined || valor === null ? "" : valor).trim().replace(",", ".");
    var n = parseFloat(texto);
    return Number.isFinite(n) ? n : (padrao === undefined ? 0 : padrao);
  }

  function limitar(n, minimo, maximo) {
    return Math.min(maximo, Math.max(minimo, n));
  }

  /* Peso aceita meio quilo, mas não aceita dízima infinita na tela. */
  function peso(valor) {
    var n = Math.max(0, numero(valor, 0));
    return Math.round(n * 100) / 100;
  }

  function comSinal(n) {
    var v = numero(n, 0);
    return (v >= 0 ? "+" : "") + v;
  }

  /* =================================================================
     TEXTO
     ================================================================= */

  function texto(valor) {
    return String(valor === undefined || valor === null ? "" : valor);
  }

  function aparar(valor, limite) {
    var t = texto(valor).trim();
    return limite ? t.slice(0, limite) : t;
  }

  /* Sem acento e em minúsculas: é assim que a busca compara, para
     "Percepção" ser encontrado por "percepcao". */
  function chaveDeBusca(valor) {
    return texto(valor)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  /* =================================================================
     ETIQUETA COLORIDA
     -----------------------------------------------------------------
     A etiqueta abaixo do nome de uma habilidade ou item ("ENERGIA" em
     roxo). É APRESENTAÇÃO: nenhuma regra lê o texto dela. Tem dados
     próprios — { texto, cor } — e não reaproveita a cor de contorno da
     habilidade, a categoria do item nem o elemento de um poder.

     Texto vazio = sem etiqueta (null). A cor é sempre um hexadecimal de
     seis dígitos; qualquer outra coisa vira a cor padrão. O texto nunca
     vira HTML (é pintado com textContent) e a cor nunca vira CSS por
     concatenação (vai por style.setProperty, já validada).
     ================================================================= */

  var ETIQUETA_LIMITE = 32;
  var ETIQUETA_COR_PADRAO = "#7E6BB5";
  var CORES_ETIQUETA = [
    { nome: "Roxo", valor: "#7E6BB5" },
    { nome: "Vermelho", valor: "#A33B3B" },
    { nome: "Laranja", valor: "#C2702E" },
    { nome: "Amarelo", valor: "#D8B43A" },
    { nome: "Verde", valor: "#4F8A4B" },
    { nome: "Azul", valor: "#3B6EA3" },
    { nome: "Cinza", valor: "#6B6B73" },
    { nome: "Branco", valor: "#E6E6EA" },
  ];

  function corDeEtiqueta(valor) {
    var v = aparar(valor, 7);
    if (/^#[0-9a-fA-F]{6}$/.test(v)) return v.toUpperCase();
    if (/^#[0-9a-fA-F]{3}$/.test(v)) {
      return ("#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]).toUpperCase();
    }
    return "";
  }

  function normalizarEtiqueta(valor) {
    if (!valor || typeof valor !== "object") return null;
    /* Sem quebra de linha nem caractere de controle: é uma etiqueta de
       uma linha só. */
    var t = texto(valor.texto).replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim().slice(0, ETIQUETA_LIMITE);
    if (!t) return null;
    return { texto: t, cor: corDeEtiqueta(valor.cor) || ETIQUETA_COR_PADRAO };
  }

  /* Preto ou branco, o que tiver mais contraste com o fundo (luminância
     relativa do WCAG). */
  function corDoTextoSobre(fundo) {
    var hex = corDeEtiqueta(fundo) || ETIQUETA_COR_PADRAO;
    var canal = function (i) {
      var c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    };
    var l = 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
    var contrasteBranco = 1.05 / (l + 0.05);
    var contrastePreto = (l + 0.05) / 0.05;
    return contrastePreto >= contrasteBranco ? "#08080A" : "#FFFFFF";
  }

  /* =================================================================
     ORDEM DE EXIBIÇÃO DAS LISTAS
     -----------------------------------------------------------------
     Quatro modos, escolhidos por aba na ficha de Ordem:

       personalizada  a ordem guardada na ficha (Subir e Descer mexem nela)
       adicao         a data em que cada coisa ENTROU na ficha
                      (`adicionadoEm`). O que é anterior a esse carimbo
                      vem primeiro, na ordem guardada.
       az / za        pelo nome, sem diferença de acento nem de
                      maiúscula, e "Nível 2" antes de "Nível 10"

     Só a TELA ordena: a lista gravada não é reescrita por nenhum modo.
     Empate sempre desempata pela posição guardada, para a ordem não
     "pular" entre um desenho e outro.
     ================================================================= */

  var MODOS_DE_ORDEM = ["personalizada", "adicao", "az", "za"];

  function modoDeOrdem(valor) {
    return MODOS_DE_ORDEM.indexOf(valor) >= 0 ? valor : "personalizada";
  }

  function compararNomes(a, b) {
    return texto(a).localeCompare(texto(b), "pt-BR", { sensitivity: "base", numeric: true });
  }

  /* Um carimbo de adição válido (ISO) ou vazio. */
  function carimbo(valor) {
    return paraData(valor) ? new Date(valor).toISOString() : "";
  }

  /* acesso: { nome(x), adicionado(x), grupo(x) } — `grupo` (opcional)
     separa blocos em A–Z e Z–A, como pastas antes de habilidades. */
  function ordenarLista(lista, modo, acesso) {
    var a = acesso || {};
    var nome = a.nome || function (x) { return x && x.nome; };
    var adicionado = a.adicionado || function (x) { return x && x.adicionadoEm; };
    var grupo = a.grupo || function () { return 0; };
    var m = modoDeOrdem(modo);
    var indexada = (Array.isArray(lista) ? lista : []).map(function (x, i) { return { x: x, i: i }; });

    if (m === "az" || m === "za") {
      var direcao = m === "az" ? 1 : -1;
      indexada.sort(function (p, q) {
        return (grupo(p.x) - grupo(q.x)) || (direcao * compararNomes(nome(p.x), nome(q.x))) || (p.i - q.i);
      });
    } else if (m === "adicao") {
      indexada.sort(function (p, q) {
        var tp = carimbo(adicionado(p.x));
        var tq = carimbo(adicionado(q.x));
        if (!tp !== !tq) return tp ? 1 : -1;
        if (tp !== tq) return tp < tq ? -1 : 1;
        return p.i - q.i;
      });
    }
    return indexada.map(function (p) { return p.x; });
  }

  /* Troca um elemento de lugar com o vizinho VISÍVEL (a lista pode estar
     filtrada), mexendo só nas duas posições da lista guardada. */
  function moverEntreVisiveis(listaGuardada, visiveis, alvo, direcao) {
    var pos = visiveis.indexOf(alvo);
    var vizinho = pos < 0 ? null : visiveis[pos + (direcao < 0 ? -1 : 1)];
    if (!vizinho) return false;
    var i = listaGuardada.indexOf(alvo);
    var j = listaGuardada.indexOf(vizinho);
    if (i < 0 || j < 0) return false;
    listaGuardada[i] = vizinho;
    listaGuardada[j] = alvo;
    return true;
  }

  function iniciais(nome) {
    var partes = texto(nome).trim().split(/\s+/).filter(Boolean);
    if (!partes.length) return "?";
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
  }

  /* =================================================================
     CÓPIA E COMPARAÇÃO
     -----------------------------------------------------------------
     A comparação é canônica: "3" e 3 são o mesmo número, e a ordem das
     chaves de um objeto não muda o que ele é. Sem isto o sistema
     acusaria conflito de sincronização onde não existe nenhum.
     ================================================================= */

  function copiar(valor) {
    if (valor === undefined || valor === null) return valor;
    if (global.structuredClone) {
      try { return global.structuredClone(valor); } catch (e) { /* cai no JSON */ }
    }
    return JSON.parse(JSON.stringify(valor));
  }

  function vazio(v) { return v === undefined || v === null || v === ""; }

  function canonico(v) {
    if (vazio(v)) return "";
    if (typeof v === "number") return "n:" + v;
    if (typeof v === "boolean") return "b:" + v;
    if (typeof v === "string") {
      var t = v.trim();
      if (t !== "" && /^-?\d+(\.\d+)?$/.test(t)) return "n:" + Number(t);
      return "s:" + t;
    }
    if (Array.isArray(v)) return "a:[" + v.map(canonico).join(",") + "]";
    if (typeof v === "object") {
      var chaves = Object.keys(v).filter(function (k) { return !vazio(v[k]); }).sort();
      return "o:{" + chaves.map(function (k) { return k + ":" + canonico(v[k]); }).join(",") + "}";
    }
    return "s:" + String(v);
  }

  function iguais(a, b) { return canonico(a) === canonico(b); }

  /* O que um editor muda num registro que pode ter mudado enquanto ele
     estava aberto. `base` é a cópia de quando abriu, `minha` o que saiu
     do formulário, `viva` como o registro está agora: campo que a pessoa
     não tocou fica como está agora. Devolve os campos de `minha` prontos
     para o Object.assign. */
  function objetoSimples(v) { return !!v && typeof v === "object" && !Array.isArray(v); }
  function juntarEdicao(base, minha, viva) {
    var sai = {};
    Object.keys(minha).forEach(function (k) {
      var b = base && base[k], m = minha[k], v = viva && viva[k];
      if (iguais(b, v)) sai[k] = m;
      else if (iguais(m, b)) sai[k] = v;
      else if (objetoSimples(m) && objetoSimples(b) && objetoSimples(v)) {
        var dentro = juntarEdicao(b, m, v);
        Object.keys(v).forEach(function (c) { if (!(c in m) && !(c in b)) dentro[c] = v[c]; });
        sai[k] = dentro;
      } else sai[k] = m;
    });
    return sai;
  }

  /* Um formulário aberto enquanto outra tela pode mudar a mesma coisa. Os
     valores são simples (texto, sim ou não) e moram aqui, e não nos campos:
       base      sobre o que a pessoa escreveu
       meu       o que está nos campos
       conferir  { campo: true }, o que mudou aqui e lá, para ela escolher
     Campo em que ela não mexeu acompanha; o que ela mexeu fica. */
  function rascunhoDe(valores) {
    function copia(v) { return Object.assign({}, v); }
    function por(onde, k, v) { if (v === undefined) delete onde[k]; else onde[k] = v; }
    var r = { base: copia(valores), meu: copia(valores), conferir: {} };

    /* `agora`: como está lá. `daqui`: quem mudou foi esta mesma página, num
       envio que ficou sem resposta. → os campos que mudaram lá. */
    r.acompanhar = function (agora, daqui) {
      return Object.keys(Object.assign({}, r.base, r.meu, agora)).filter(function (k) {
        var mudou = r.base[k] !== agora[k];
        if (mudou) {
          if (r.meu[k] === r.base[k]) por(r.meu, k, agora[k]);
          else if (r.meu[k] !== agora[k] && !daqui) r.conferir[k] = true;
          por(r.base, k, agora[k]);
        }
        if (r.meu[k] === r.base[k]) delete r.conferir[k];
        return mudou;
      });
    };
    r.mudou = function () { return Object.keys(Object.assign({}, r.base, r.meu)).some(function (k) { return r.meu[k] !== r.base[k]; }); };
    r.enviado = function () { return copia(r.meu); };
    r.gravou = function (enviado) { r.base = copia(enviado); r.conferir = {}; };
    r.descartar = function () { r.meu = copia(r.base); r.conferir = {}; };
    return r;
  }

  /* =================================================================
     LISTAS
     ================================================================= */

  function porId(lista, id) {
    var alvo = String(id);
    return (lista || []).find(function (r) { return r && String(r.id) === alvo; }) || null;
  }

  function indiceDe(lista, id) {
    var alvo = String(id);
    return (lista || []).findIndex(function (r) { return r && String(r.id) === alvo; });
  }

  function indexar(lista, chave) {
    var mapa = Object.create(null);
    (lista || []).forEach(function (r) {
      if (r && !vazio(r[chave || "id"])) mapa[String(r[chave || "id"])] = r;
    });
    return mapa;
  }

  /* =================================================================
     DOM
     -----------------------------------------------------------------
     Um construtor pequeno, para o JavaScript montar o que é conteúdo
     sem escrever HTML em string. Markup que é estrutura da página
     continua no .html; o que nasce de dado nasce aqui.
     ================================================================= */

  function $(seletor, raiz) { return (raiz || document).querySelector(seletor); }
  function $$(seletor, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(seletor)); }

  /* el("div.classe", { attrs }, [filhos]) — atributos com nome real
     (class, aria-label), e dataset/eventos por chave especial. */
  function el(descricao, atributos, filhos) {
    var partes = String(descricao).split(".");
    var tag = partes.shift() || "div";
    var node = document.createElement(tag);
    if (partes.length) node.className = partes.join(" ");

    var a = atributos || {};
    Object.keys(a).forEach(function (chave) {
      var valor = a[chave];
      if (valor === undefined || valor === null || valor === false) return;

      if (chave === "class") { node.className = (node.className + " " + valor).trim(); return; }
      if (chave === "texto") { node.textContent = valor; return; }
      if (chave === "html")  { node.innerHTML = valor; return; }   // só para SVG interno confiável
      if (chave === "dataset") {
        Object.keys(valor).forEach(function (d) { node.dataset[d] = valor[d]; });
        return;
      }
      if (chave === "estilo") { Object.assign(node.style, valor); return; }
      if (chave.indexOf("on") === 0 && typeof valor === "function") {
        node.addEventListener(chave.slice(2).toLowerCase(), valor);
        return;
      }
      if (valor === true) { node.setAttribute(chave, ""); return; }
      node.setAttribute(chave, String(valor));
    });

    anexar(node, filhos);
    return node;
  }

  function anexar(pai, filhos) {
    if (filhos === undefined || filhos === null || filhos === false) return pai;
    if (Array.isArray(filhos)) {
      filhos.forEach(function (f) { anexar(pai, f); });
      return pai;
    }
    pai.appendChild(filhos instanceof Node ? filhos : document.createTextNode(String(filhos)));
    return pai;
  }

  function limpar(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  function trocar(node, filhos) {
    return manterLugar(node, function () {
      /* v9.19.0: o esqueleto do Modern20 que sai daqui deixa o conteúdo
         entrar com uma transição curta (RAMAUI._antesDeTrocar). Continua
         síncrono: limpa e anexa agora; a transição não segura nada. */
      var depois = global.RAMAUI && global.RAMAUI._antesDeTrocar ? global.RAMAUI._antesDeTrocar(node) : null;
      limpar(node);
      var r = anexar(node, filhos);
      if (depois) depois();
      return r;
    });
  }

  /* =================================================================
     MANTER O LUGAR
     -----------------------------------------------------------------
     Redesenhar um pedaço da tela troca os elementos por outros, e com
     eles iriam a rolagem das listas internas, o foco e os recolhíveis
     abertos. manterLugar(no, mudar) faz a mudança e devolve tudo:

     - cada lista que rola por dentro volta ao item que estava à vista;
     - o controle que a pessoa acabou de usar continua na mesma altura,
       mesmo que tenha aparecido algo acima dele;
     - o foco vai para o controle correspondente (menos em campo de
       texto: no celular isso reabriria o teclado).

     O reconhecimento é pelo texto dos itens. Se nada do que estava à
     vista existe no conteúdo novo, é outro conteúdo (outra etapa, outra
     aba): nada é reposicionado. Pelo mesmo motivo, o que a tela fizer
     depois (voltar ao topo, revelar um erro) vale sobre isto.

     Só olha para o que a pessoa rolou, abriu ou usou: numa tela parada,
     trocar() não mede nada.
     ================================================================= */

  var ITENS = "button,a[href],summary,label,input,select,textarea,li,article,h3,h4,tr,[data-foco]";
  var ROTULADOS = /^(INPUT|SELECT|TEXTAREA)$/;
  var RECENTE = 1500;
  var rolados = [];   // listas com rolagem própria em que algo rolou
  var abertos = [];   // recolhíveis que a pessoa abriu ou fechou
  var uso = { no: null, em: 0, toque: false };
  var mantendo = false;
  var doc = global.document;

  function lembrarDe(lista, no) { if (lista.indexOf(no) < 0) lista.push(no); }
  function usou(ev) {
    uso.no = ev.target && ev.target.nodeType === 1 ? ev.target : null;
    uso.em = Date.now();
    if (ev.type === "pointerdown") uso.toque = ev.pointerType === "touch";
    var s = ev.type === "click" && uso.no && uso.no.closest ? uso.no.closest("summary") : null;
    if (s && s.parentNode && s.parentNode.tagName === "DETAILS") lembrarDe(abertos, s.parentNode);
  }
  if (doc && doc.addEventListener && doc.documentElement && doc.documentElement.getBoundingClientRect) {
    doc.addEventListener("scroll", function (ev) {
      if (ev.target && ev.target.nodeType === 1 && ev.target !== doc.documentElement && ev.target !== doc.body) lembrarDe(rolados, ev.target);
    }, { capture: true, passive: true });
    ["pointerdown", "click", "keydown"].forEach(function (t) { doc.addEventListener(t, usou, { capture: true, passive: true }); });
  }

  function paraLista(x) { return Array.prototype.slice.call(x); }
  function alturaDe(no) { return no.getBoundingClientRect().top; }

  /* O primeiro texto de verdade do item: o nome, que não muda quando ele é
     marcado. Um campo se reconhece pelo rótulo. */
  function nomeDoItem(no) {
    if (no.dataset && no.dataset.foco) return "#" + no.dataset.foco;
    var t = "";
    if (ROTULADOS.test(no.tagName)) {
      /* O `name` por último: há grupos que nascem com um nome novo. */
      t = no.getAttribute("aria-label") || (no.labels && no.labels[0] && no.labels[0].textContent) || no.getAttribute("placeholder") || no.name || "";
      return no.tagName + (no.type || "") + "|" + t.replace(/\s+/g, " ").trim().slice(0, 80);
    }
    var anda = doc.createTreeWalker(no, 4), n;
    while (!t && (n = anda.nextNode())) { if (/[0-9A-Za-zÀ-ɏ]{2}/.test(n.data)) t = n.data; }
    t = t || no.getAttribute("aria-label") || no.getAttribute("title") || "";
    return t ? no.tagName + "|" + t.replace(/\s+/g, " ").trim().slice(0, 80) : "";
  }

  /* Os itens de uma área, pelo nome. */
  function itensDe(area) {
    var porNome = Object.create(null), lista = [];
    paraLista(area.querySelectorAll(ITENS)).forEach(function (no) {
      var nome = nomeDoItem(no);
      if (!nome) return;
      var iguais = porNome[nome] || (porNome[nome] = []);
      lista.push({ no: no, nome: nome, vez: iguais.length });
      iguais.push(no);
    });
    return { lista: lista, porNome: porNome };
  }

  /* O mesmo item no conteúdo novo. Entre repetidos (um "Selecionar" por
     cartão), só quando a quantidade continua igual. */
  function mesmoItem(x, antes, agora) {
    var iguais = agora.porNome[x.nome];
    if (!iguais) return null;
    if (iguais.length === 1 && antes.porNome[x.nome].length === 1) return iguais[0];
    return iguais.length === antes.porNome[x.nome].length ? iguais[x.vez] : null;
  }

  /* O item de mesmo nome dentro do mesmo registro; registro que sumiu,
     ou repetido nele, não volta. */
  function noMesmoRegistro(x, agora, raiz) {
    var l = (agora.porNome[x.item.nome] || []).filter(function (no) { return registrosDe(no, raiz).chave === x.registro; });
    return l.length === 1 ? l[0] : null;
  }

  /* O que está à vista numa faixa da tela, com a altura de cada um.
     `fora`: listas internas, que têm a própria referência. */
  function foto(itens, topo, base, fora, usado) {
    var f = { itens: itens, vistos: [], usado: null, primeiro: 0 };
    itens.lista.forEach(function (x, i) {
      if (f.vistos.length >= 40 && (!usado || f.usado)) return;
      if (fora && fora.some(function (n) { return n.contains(x.no); })) return;
      var r = x.no.getBoundingClientRect();
      if (!r.height || r.bottom <= topo + 1 || r.top >= base - 1) return;
      if (!f.vistos.length) f.primeiro = i;
      x.y = r.top - topo;
      if (f.vistos.length < 40) f.vistos.push(x);
      /* Marcar, abrir ou preencher: o próprio controle é a referência. */
      if (x.no === usado && x.no.matches("[aria-pressed],[aria-checked],[aria-selected],[aria-expanded],summary,input,select,textarea,label")) f.usado = x;
    });
    return f;
  }

  /* Quanto o conteúdo se deslocou. Sem um item marcado, vale a mediana do
     que estava à vista: um item que mudou de lugar não puxa a tela junto.
     Fora das listas, pouca coisa em comum é outra etapa ou outra aba.
     null: nada a acompanhar. */
  function desvio(f, agora, topo, lista) {
    var no = f.usado ? mesmoItem(f.usado, f.itens, agora) : null;
    if (no && no.getBoundingClientRect().height) return alturaDe(no) - topo - f.usado.y;
    var ds = [];
    f.vistos.forEach(function (x) {
      var n = mesmoItem(x, f.itens, agora);
      if (n && n.getBoundingClientRect().height) ds.push(alturaDe(n) - topo - x.y);
    });
    if (!lista && ds.length * 3 < f.vistos.length) return null;
    if (ds.length) return ds.sort(function (a, b) { return a - b; })[Math.floor((ds.length - 1) / 2)];
    /* O que se via saiu: o vizinho mais próximo que ficou. */
    if (!lista || !f.vistos.length) return null;
    var l = f.itens.lista, i = f.primeiro;
    for (var d = 1; d < l.length; d++) {
      var perto = [l[i + d], l[i - d]];
      for (var k = 0; k < 2; k++) {
        var v = perto[k] && mesmoItem(perto[k], f.itens, agora);
        if (v && v.getBoundingClientRect().height) return alturaDe(v) - topo;
      }
    }
    return null;
  }

  /* A lista equivalente, entre as da mesma classe. */
  function seletorDe(no) { return no.tagName.toLowerCase() + (no.classList.length ? "." + global.CSS.escape(no.classList[0]) : ""); }
  function endereco(no, raiz) {
    var s = seletorDe(no);
    return { seletor: s, vez: paraLista(raiz.querySelectorAll(s)).indexOf(no) };
  }
  function noEndereco(e, raiz) { return raiz.querySelectorAll(e.seletor)[e.vez] || null; }

  function quemRola(no) {
    for (var n = no; n && n !== doc.body && n !== doc.documentElement; n = n.parentElement) {
      if (/(auto|scroll)/.test(global.getComputedStyle(n).overflowY)) return n;
    }
    return doc.scrollingElement || doc.documentElement;
  }

  function buscando() {
    var a = doc.activeElement;
    return !!(a && a.tagName === "INPUT" && uso.em > Date.now() - RECENTE &&
      (a.type === "search" || /busc|pesquis|procur/i.test((a.getAttribute("aria-label") || "") + (a.placeholder || ""))));
  }

  function guardarLugar(raiz) {
    if (!doc || !raiz || !raiz.isConnected || !raiz.firstChild || !global.CSS || !global.CSS.escape) return null;
    rolados = rolados.filter(function (n) { return n.isConnected; });
    abertos = abertos.filter(function (n) { return n.isConnected; });
    var ativo = doc.activeElement;
    var usado = uso.no && uso.no.isConnected && uso.em > Date.now() - RECENTE && raiz.contains(uso.no) ? uso.no : null;
    var foco = ativo && ativo !== raiz && raiz.contains(ativo) ? ativo : null;
    /* A lista do próprio controle entra mesmo que o aviso de rolagem ainda
       não tenha chegado. */
    for (var n = (usado || foco); n && n !== raiz.parentNode; n = n.parentNode) if (n.scrollTop) lembrarDe(rolados, n);
    var listas = rolados.filter(function (n) { return raiz.contains(n) && (n.scrollTop || n.scrollLeft); });
    var detalhes = abertos.filter(function (n) { return raiz.contains(n) && n !== raiz; });
    if (!usado && !foco && !listas.length && !detalhes.length) return null;

    var controle = usado && usado.closest(ITENS);
    if (controle && !raiz.contains(controle)) controle = null;
    var g = { raiz: raiz, itens: null, listas: [], detalhes: [], foco: null, fora: null, tamanho: 0 };
    if (controle || foco || detalhes.length) g.itens = itensDe(raiz);
    function itemDe(no) { return no ? g.itens.lista.filter(function (i) { return i.no === no; })[0] || null : null; }

    /* Um recolhível dentro de um registro (data-registro: o PN, o
       cartão) é aquele registro, não a posição: "Notas e visibilidade"
       se repete em cada PN, e depois de reordenar a posição abria o de
       outro. */
    detalhes.forEach(function (d) {
      var s = d.querySelector("summary");
      var x = itemDe(s);
      var reg = s ? registrosDe(s, raiz) : null;
      if (x) g.detalhes.push({ item: x, aberto: d.open, registro: reg && reg.explicito ? reg.chave : null });
    });

    /* Uma busca digitada mostra os resultados do começo. */
    var digitando = buscando();
    listas.forEach(function (n) {
      var r = n.getBoundingClientRect();
      g.listas.push({
        no: n, endereco: n === raiz ? null : endereco(n, raiz), x: n.scrollLeft, antes: n.scrollTop,
        foto: n.scrollTop && !digitando && r.height ? foto(itensDe(n), r.top, r.bottom, null, controle) : null,
      });
    });

    if (foco && !/^(TEXTAREA)$/.test(foco.tagName) && !(foco.tagName === "INPUT" && !/^(checkbox|radio|button)$/.test(foco.type))) {
      g.foco = itemDe(foco);
    }

    if (controle && raiz.parentElement) {
      var rolador = quemRola(raiz.parentElement);
      var pagina = rolador === (doc.scrollingElement || doc.documentElement);
      var caixa = pagina ? { top: 0, bottom: global.innerHeight } : rolador.getBoundingClientRect();
      var dentro = listas.filter(function (n) { return n.contains(controle); })[0];
      g.fora = { rolador: rolador, topo: pagina ? 0 : null, antes: rolador.scrollTop, caixa: null, foto: null };
      if (dentro && dentro !== raiz) g.fora.caixa = { endereco: endereco(dentro, raiz), y: alturaDe(dentro) - caixa.top };
      else if (!dentro) g.fora.foto = foto(g.itens, caixa.top, caixa.bottom, listas, controle);
      else g.fora = null;
    }
    return g;
  }

  /* Põe a rolagem no lugar, se ninguém mexeu nela desde a última vez. */
  function rolarPara(x, no, d) {
    if (d !== null && Math.abs(d) >= 1) no.scrollTop += d;
    x.deixado = no.scrollTop;
  }

  /* Nada se mexeu depois que o lugar foi devolvido. */
  function parado(g) {
    return g.listas.every(function (l) { return !l.agora || l.deixado === undefined || l.agora.scrollTop === l.deixado; }) &&
      (!g.fora || g.fora.rolador.scrollTop === g.fora.deixado);
  }

  function devolverLugar(g, revisao) {
    var raiz = g.raiz;
    if (!raiz.isConnected) return;
    var tamanho = raiz.getElementsByTagName("*").length;
    if (revisao && tamanho === g.tamanho && parado(g)) return;
    g.tamanho = tamanho;
    var agora = g.itens ? itensDe(raiz) : null;
    if (!revisao) {
      g.detalhes.forEach(function (d) {
        var s = d.registro ? noMesmoRegistro(d, agora, raiz) : mesmoItem(d.item, g.itens, agora);
        if (!s || !s.parentNode || s.parentNode.tagName !== "DETAILS") return;
        if (s.parentNode.open !== d.aberto) s.parentNode.open = d.aberto;
        lembrarDe(abertos, s.parentNode);
      });
    }
    g.listas.forEach(function (l) {
      var n = l.endereco ? noEndereco(l.endereco, raiz) : raiz;
      if (!n) return;
      l.agora = n;
      if (revisao && l.deixado !== undefined && n.scrollTop !== l.deixado && n.scrollTop !== l.antes) return;
      if (!revisao && l.x && n !== raiz) n.scrollLeft = l.x;
      if (!l.foto) return;
      rolarPara(l, n, desvio(l.foto, itensDe(n), alturaDe(n), true));
      lembrarDe(rolados, n);
    });
    var f = g.fora;
    if (f && f.rolador.isConnected && (!revisao || f.rolador.scrollTop === f.deixado || f.rolador.scrollTop === f.antes)) {
      var topo = f.topo === null ? alturaDe(f.rolador) : 0;
      if (f.caixa) {
        var c = noEndereco(f.caixa.endereco, raiz);
        rolarPara(f, f.rolador, c ? alturaDe(c) - topo - f.caixa.y : null);
      } else rolarPara(f, f.rolador, desvio(f.foto, agora, topo, false));
    }
    if (g.foco && (!doc.activeElement || doc.activeElement === doc.body)) {
      var alvo = mesmoItem(g.foco, g.itens, agora);
      if (alvo && !alvo.disabled) alvo.focus({ preventScroll: true });
    }
  }

  /* Para devolver o foco a um controle que pode ser redesenhado enquanto
     uma janela está por cima dele. Devolve a função que o acha. */
  function lembrarControle(no) {
    if (!no || !no.closest || no === doc.body) return function () { return null; };
    var area = no.closest(".r-modal__corpo, main") || doc.body;
    var nome = nomeDoItem(no);
    var vez = nome ? paraLista(area.querySelectorAll(ITENS)).filter(function (x) { return x.tagName === no.tagName && nomeDoItem(x) === nome; }).indexOf(no) : -1;
    return function () {
      if (no.isConnected) return no;
      if (vez < 0 || !area.isConnected) return null;
      return paraLista(area.querySelectorAll(ITENS)).filter(function (x) { return x.tagName === no.tagName && nomeDoItem(x) === nome; })[vez] || null;
    };
  }

  /* Devolve o foco sem rolar a tela. No toque, um campo de texto fica de
     fora: o teclado do celular abriria sozinho. */
  function devolverFoco(no) {
    if (!no || !no.focus) return false;
    if (uso.toque && (no.tagName === "TEXTAREA" || (no.tagName === "INPUT" && !/^(checkbox|radio|button|range|color|file)$/.test(no.type)))) return false;
    no.focus({ preventScroll: true });
    return doc.activeElement === no;
  }

  /* Outra etapa de um assistente começa do começo. */
  function aoTopo(no) {
    var rolador = no && no.closest && no.closest(".r-modal__corpo");
    if (rolador) rolador.scrollTop = 0;
  }

  function manterLugar(node, mudar) {
    if (mantendo) return mudar();
    var g = null, r;
    try { g = guardarLugar(node); } catch (e) { g = null; }
    mantendo = true;
    try { r = mudar(); } finally { mantendo = false; }
    if (g) {
      try { devolverLugar(g, false); } catch (e) { return r; }
      /* Há telas que trocam a moldura e só depois enchem a lista. Confere
         uma vez, no fim desta mesma tarefa, antes de a tela ser pintada. */
      Promise.resolve().then(function () { try { devolverLugar(g, true); } catch (e) { /* fica como está */ } });
    }
    return r;
  }

  /* =================================================================
     RASCUNHOS NUM REDESENHO
     -----------------------------------------------------------------
     As mesas das campanhas redesenham a ferramenta inteira quando a
     sincronização traz uma mudança de outra pessoa (outra conta, outra
     janela, uma ficha que mudou) e depois da própria ação. manterLugar
     devolve rolagem, foco de botão e recolhíveis, mas não o que a pessoa
     DIGITOU: o campo novo nascia vazio e o foco ia embora no meio da
     frase.

     manterRascunhos(raiz, mudar, { envio }) devolve cada campo de texto,
     seleção ou caixa de marcar que a pessoa mexeu ao MESMO campo no
     conteúdo novo — se o servidor não trocou o valor dele nesse
     meio-tempo; se trocou, vale o do servidor e o campo ganha o botão de
     recuperar (texto, campo vazio ou escolha).

     O mesmo campo: o rótulo dentro do mesmo formulário e dos mesmos
     registros. Registros: os ancestrais com data-registro, de fora para
     dentro (o PN, a cena, o cartão). Formulário: o ancestral mais próximo
     com data-formulario ou, sem ele, o <details> mais próximo (pelo
     título, sem os algarismos — "Registro (3)" e "Registro (4)" são o
     mesmo) — "Nome" do "+ Novo PN" não é o "Nome" da Coterie. A posição
     só desempata dentro de um mesmo registro e com a mesma quantidade;
     fora de registro, um rótulo repetido não se adivinha. Registro que
     sumiu, campo que ficou desabilitado ou somente leitura e escopo que
     mudou (data-rascunho-escopo da raiz: campanha, ferramenta, papel)
     invalidam o rascunho.

     O envio (prepararEnvio, no começo da ação) guarda, pela identidade
     acima, os campos que a ação manda e o valor que foi:
       - o próprio campo, quando é a mudança dele que grava;
       - o formulário do botão: o data-formulario em volta ou, sem ele, o
         grupo mais próximo que tem campos — desde que não tenha outros
         botões fora do ramo do próprio botão (aí é um painel com vários
         formulários, e o botão não é de nenhum: "Novo dia" ao lado das
         regras opcionais) — sem atravessar um item de lista, um registro,
         um <details> ou um <summary>. "Tirar" um Princípio (num <li> sem
         campos) não manda nada;
       - o botão que manda só parte do formulário diz qual com
         data-envia (seletor dentro do formulário; vazio: nenhum) —
         "ASSUSTAR" leva os alvos de "Pedir o teste", não o "O quê";
       - nunca um campo que grava sozinho (aprendido no uso: a mudança
         dele pediu uma gravação — tentarGravar(raiz), primeira linha da
         operação, antes de recusar por já estar gravando).
     confirmarEnvio(envio), assim que o servidor confirma, faz desses
     valores a nova base no primeiro redesenho seguinte — o de fundo, se
     chegar antes do redesenho da ação (efeitos nas fichas ainda a
     caminho), ou o da ação. Nele, o que foi enviado e não mudou depois
     sai; qualquer outro valor é edição feita durante a gravação —
     inclusive voltar ao valor de antes — e continua, sem aviso de
     conflito, se o servidor mostrar o valor confirmado (ou, num
     formulário de criação, o formulário zerado); se mostrar outro (uma
     revisão mais nova — num campo persistido, até o valor de antes do
     envio), é conflito. Persistido: o campo que grava sozinho ou que está
     num data-persistido (notas e regras com botão "Salvar"). O resto — outros formulários,
     ações que não mandam campos — continua.

     Conflito de verdade: a recuperação (texto, até vazio; seleção cuja
     opção ainda exista; caixa marcada ou desmarcada) fica guardada por
     campo e volta a cada redesenho — inclusive o redesenho final da ação
     já confirmada — enquanto o campo existir, estiver editável, o escopo
     for o mesmo e o campo não mostrar já a escolha da pessoa. Recuperar
     devolve o valor ao campo e não grava; no texto, a saída do campo
     grava, como qualquer edição.

     Restaurar não grava: os eventos vão no campo novo ("input"; "change"
     se a pessoa já tinha saído dele, para quem guarda o valor ao mudar),
     dentro de restaurandoRascunhos() — as ações das ferramentas não
     gravam nessa janela. Se ela ainda está no campo de texto, o "change"
     fica para quando sair: a saída que normalmente grava continua
     gravando.

     Quem recebe a ação (campoDeAlvo): um seletor de personagem mostra
     alguém mesmo sem a pessoa tocar nele. Se a lista muda no redesenho,
     continua em quem estava, pelo id; se essa ficha saiu, ele fica sem
     ninguém e diz quem saiu, em vez de passar para a primeira da lista, e
     alvoDe(campo) recusa a ação até a pessoa escolher. As caixas de uma
     pessoa levam o id dela em data-rascunho: o nome muda e se repete. Numa
     lista que nasce com todos marcados (data-todos), quem chega depois de a
     pessoa ter mexido nela entra desmarcado.
     ================================================================= */

  var RASCUNHO = /^(text|search|number|email|url|tel|checkbox|)$/;
  var temMapas = typeof WeakMap === "function" && typeof WeakSet === "function";
  var valorAoEntrar = temMapas ? new WeakMap() : null;
  var mexidos = temMapas ? new WeakSet() : null;
  /* raiz → o envio confirmado, até o redesenho da própria ação. */
  var confirmados = temMapas ? new WeakMap() : null;
  /* raiz → { escopo, itens: [{ chave, explicito, vez, eram, valor }] } */
  var recuperaveis = temMapas ? new WeakMap() : null;
  /* raiz → chaves dos campos que gravam sozinhos. */
  var sozinhos = temMapas ? new WeakMap() : null;
  var restaurando = 0;
  var gatilho = { no: null, em: 0, tipo: "" };

  function ehRascunho(no) {
    return !!no && (no.tagName === "TEXTAREA" || no.tagName === "SELECT" ||
      (no.tagName === "INPUT" && RASCUNHO.test(no.getAttribute("type") || "")));
  }
  function marcavel(no) { return no.tagName === "INPUT" && no.type === "checkbox"; }
  function deTexto(no) { return no.tagName === "TEXTAREA" || (no.tagName === "INPUT" && !marcavel(no)); }
  function valorDe(no) { return marcavel(no) ? (no.checked ? "1" : "") : no.value; }
  function porValor(no, v) { if (marcavel(no)) no.checked = v === "1"; else no.value = v; }
  function cabe(no, v) {
    return no.tagName !== "SELECT" || paraLista(no.options).some(function (op) { return op.value === v; });
  }

  if (doc && doc.addEventListener && temMapas) {
    /* O valor de partida: ao entrar no campo ou, se o foco veio sem
       evento (janela sem foco), logo antes da primeira mudança. A caixa
       de marcar clicada pelo rótulo não recebe nada antes: a partida é o
       contrário do que ela mostra na primeira mudança. */
    ["focusin", "beforeinput", "pointerdown", "keydown"].forEach(function (t) {
      doc.addEventListener(t, function (ev) {
        if (ehRascunho(ev.target) && !valorAoEntrar.has(ev.target)) valorAoEntrar.set(ev.target, valorDe(ev.target));
      }, true);
    });
    ["input", "change"].forEach(function (t) {
      doc.addEventListener(t, function (ev) {
        var c = ev.target;
        if (!ehRascunho(c) || restaurando) return;
        if (!valorAoEntrar.has(c)) {
          /* Sem partida (foco sem evento): a caixa vale o contrário do que
             mostra; o seletor, a opção com que foi desenhado. */
          if (marcavel(c)) valorAoEntrar.set(c, c.checked ? "" : "1");
          else if (c.tagName === "SELECT") {
            var ops = paraLista(c.options), d = ops.filter(function (op) { return op.defaultSelected; })[0] || ops[0];
            if (d) valorAoEntrar.set(c, d.value);
          }
        }
        mexidos.add(c);
      }, true);
    });
    /* De onde partiu a ação em curso: o clique no botão ou o "change" do
       campo que grava ao sair (em captura, antes de quem trata). */
    ["click", "change", "submit"].forEach(function (t) {
      doc.addEventListener(t, function (ev) {
        if (!restaurando && ev.target && ev.target.nodeType === 1) { gatilho.no = ev.target; gatilho.em = Date.now(); gatilho.tipo = t; }
      }, true);
    });
  }

  /* Os registros em volta do campo. O id (data-registro) vale sobre
     tudo; sem nenhum, o nome de cada item de lista em volta (li, tr,
     article: o primeiro texto, como o nome do PN) — e então a posição
     nunca desempata. */
  function registrosDe(no, raiz) {
    var ids = [], nomes = [];
    for (var n = no.parentElement; n && n !== raiz; n = n.parentElement) {
      var id = n.getAttribute && n.getAttribute("data-registro");
      if (id) ids.unshift(id);
      else if (/^(LI|TR|ARTICLE)$/.test(n.tagName)) nomes.unshift(nomeDoItem(n) || "?");
    }
    return ids.length ? { chave: "#" + ids.join("/"), explicito: true } : { chave: nomes.join("/"), explicito: false };
  }

  /* O formulário do campo: data-formulario ou o <details> mais próximo. */
  function grupoDe(no, raiz) {
    for (var n = no.parentElement; n && n !== raiz; n = n.parentElement) {
      var f = n.getAttribute && n.getAttribute("data-formulario");
      if (f) return "f:" + f;
      if (n.tagName === "DETAILS") {
        var s = paraLista(n.children).filter(function (c) { return c.tagName === "SUMMARY"; })[0];
        var t = s ? (s.querySelector(".recolhivel__titulo") || s).textContent : "";
        return "d:" + t.replace(/[0-9]+/g, "").replace(/\s+/g, " ").trim().slice(0, 80);
      }
    }
    return "";
  }

  function camposDe(raiz) {
    var porChave = Object.create(null), lista = [];
    paraLista(raiz.querySelectorAll("input, textarea, select")).forEach(function (c) {
      if (!ehRascunho(c)) return;
      var reg = registrosDe(c, raiz);
      var chave = reg.chave + "|" + grupoDe(c, raiz) + "|" + (c.getAttribute("data-rascunho") || nomeDoItem(c));
      var iguais = porChave[chave] || (porChave[chave] = []);
      lista.push({ no: c, chave: chave, explicito: reg.explicito, vez: iguais.length });
      iguais.push(c);
    });
    lista.forEach(function (x) { x.eram = porChave[x.chave].length; });
    return { lista: lista, porChave: porChave };
  }
  function itemDe(no, campos) { return campos.lista.filter(function (x) { return x.no === no; })[0] || null; }

  /* O mesmo campo em dois desenhos: chave única nos dois, ou com id de
     registro e a mesma quantidade. */
  function mesmaChave(a, b) {
    if (a.chave !== b.chave) return false;
    if (a.eram === 1 && b.eram === 1) return true;
    return !!(a.explicito && b.explicito && a.vez === b.vez && a.eram === b.eram);
  }
  function acharCampo(x, agora) {
    var l = agora.lista.filter(function (y) { return mesmaChave(x, y); });
    return l.length === 1 ? l[0].no : null;
  }

  function aprendidos(raiz) {
    var s = sozinhos.get(raiz);
    if (!s) { s = Object.create(null); sozinhos.set(raiz, s); }
    return s;
  }

  /* Os campos que a ação que parte de `g` manda (ver o comentário do
     bloco). */
  var FRONTEIRA = /^(LI|TR|ARTICLE|UL|OL|TABLE|DETAILS|SUMMARY)$/;
  function enviadosPor(g, raiz) {
    var l = grupoEnviado(g, raiz);
    /* O botão que manda só parte do formulário diz qual (data-envia, um
       seletor dentro dele; vazio: nada) — "ASSUSTAR" leva os alvos de
       "Pedir o teste", não o "O quê". */
    var b = g && g.closest && g.closest("[data-envia]");
    if (!b || !raiz.contains(b)) return l;
    var sel = b.getAttribute("data-envia");
    return sel ? l.filter(function (c) { return !!c.closest(sel); }) : [];
  }
  function grupoEnviado(g, raiz) {
    if (!g || !raiz.contains(g)) return [];
    if (ehRascunho(g)) return [g];
    var passo = g.closest && g.closest(".r-passo");
    if (passo && raiz.contains(passo)) return paraLista(passo.querySelectorAll("input")).filter(ehRascunho);
    var campos = camposDe(raiz), sabe = aprendidos(raiz);
    function doGrupo(n) {
      return paraLista(n.querySelectorAll("input, textarea, select")).filter(function (c) {
        if (!ehRascunho(c)) return false;
        var x = itemDe(c, campos);
        return !(x && sabe[x.chave]);
      });
    }
    var form = g.closest && g.closest("[data-formulario]");
    if (form && raiz.contains(form)) return doGrupo(form);
    /* Outro botão de ação no grupo, fora do ramo de onde o clique veio
       (os do passo e o "Recuperar" não contam). */
    function outrosBotoes(n, ramo) {
      return paraLista(n.querySelectorAll("button")).some(function (b) {
        return !ramo.contains(b) && !b.closest(".r-passo") && !b.classList.contains("rascunho-recuperar");
      });
    }
    for (var n = g.parentElement, ramo = g; n && n !== raiz.parentElement; ramo = n, n = n.parentElement) {
      var l = doGrupo(n);
      if (l.length) return outrosBotoes(n, ramo) ? [] : l;
      if (n === raiz || FRONTEIRA.test(n.tagName) || n.hasAttribute("data-registro")) return [];
    }
    return [];
  }

  /* O envio da ação que começa agora. */
  function prepararEnvio(raiz) {
    var envio = { raiz: raiz, escopo: raiz && raiz.getAttribute ? raiz.getAttribute("data-rascunho-escopo") || "" : "", itens: [], confirmado: false };
    if (!raiz || !raiz.querySelectorAll || !temMapas) return envio;
    var g = gatilho.no && Date.now() - gatilho.em < RECENTE && raiz.contains(gatilho.no) ? gatilho.no
      : doc.activeElement && raiz.contains(doc.activeElement) ? doc.activeElement : null;
    var nos = enviadosPor(g, raiz);
    if (!nos.length) return envio;
    var campos = camposDe(raiz);
    campos.lista.forEach(function (x) {
      if (nos.indexOf(x.no) < 0) return;
      /* partida: o que o campo mostrava antes da edição enviada — o
         formulário de criação volta a ela depois de confirmar. */
      /* proprio: foi a mudança do próprio campo que pediu a gravação.
         persistido: o campo mostra o valor guardado no servidor (grava
         sozinho, ou está num data-persistido: notas e regras com botão
         "Salvar"); o resto é formulário de criação, que zera depois de
         mandar. */
      envio.itens.push({ chave: x.chave, explicito: x.explicito, vez: x.vez, eram: x.eram, valor: valorDe(x.no),
        partida: valorAoEntrar.has(x.no) ? valorAoEntrar.get(x.no) : null, proprio: x.no === g,
        persistido: x.no === g || !!x.no.closest("[data-persistido]") });
    });
    return envio;
  }

  /* Toda tentativa de gravar passa aqui primeiro — antes de a ferramenta
     recusar por já estar gravando: se foi a mudança do próprio campo que
     a pediu, ele grava sozinho e não vai junto com os botões em volta,
     desde a primeira vez (mesmo que essa caia numa gravação em curso). */
  function tentarGravar(raiz) {
    if (!raiz || !raiz.querySelectorAll || !temMapas || restaurando) return;
    var g = gatilho.no;
    if (!g || gatilho.tipo !== "change" || Date.now() - gatilho.em >= RECENTE || !raiz.contains(g) || !ehRascunho(g)) return;
    var x = itemDe(g, camposDe(raiz));
    if (x) aprendidos(raiz)[x.chave] = true;
  }

  /* O servidor confirmou: os valores enviados são a nova base desta raiz
     até o redesenho da própria ação. */
  function confirmarEnvio(envio) {
    if (!envio || !envio.raiz || !temMapas) return;
    /* Uma vez: o redesenho final da ação não apaga a recuperação de um
       conflito que chegou depois da confirmação. */
    if (envio.confirmado) return;
    envio.confirmado = true;
    confirmados.set(envio.raiz, envio);
    var r = recuperaveis.get(envio.raiz);
    /* Sai só a recuperação da edição que esta gravação confirmou (mesmo
       campo, mesmo escopo, mesmo valor): uma edição feita depois do envio —
       texto, campo vazio ou escolha — continua a um clique. */
    if (r && r.escopo === envio.escopo) r.itens = r.itens.filter(function (p) { return !envio.itens.some(function (e) { return mesmaChave(e, p) && e.valor === p.valor; }); });
  }

  function restaurandoRascunhos() { return restaurando > 0; }

  function manterRascunhos(raiz, mudar, opcoes) {
    if (!doc || !temMapas || !raiz || !raiz.isConnected || !raiz.querySelectorAll) return mudar();
    var o = opcoes || {};
    var proprio = o.envio && o.envio.raiz === raiz ? o.envio : null;
    if (proprio) confirmarEnvio(proprio);
    var escopo = raiz.getAttribute("data-rascunho-escopo") || "";
    /* O envio confirmado vale no primeiro redesenho depois da confirmação
       (o de fundo, se vier antes, ou o da ação): dali em diante cada campo
       novo já nasce com a base certa. */
    var envio = confirmados.get(raiz);
    if (envio && (envio.escopo !== escopo || envio.consumido)) envio = null;
    var ativo = doc.activeElement;
    var antes = camposDe(raiz);
    var guardados = [];
    antes.lista.forEach(function (x) {
      var c = x.no, valor = valorDe(c);
      var focado = c === ativo;
      var base = valorAoEntrar.has(c) ? valorAoEntrar.get(c) : valor;
      var mexido = mexidos.has(c) && valorAoEntrar.has(c) && valor !== base;
      /* (Um campo que grava sozinho só vai na gravação que ele mesmo
         pediu, mesmo que o envio de um botão tenha sido preparado antes de
         se saber disso.) */
      var foi = envio ? envio.itens.filter(function (e) { return mesmaChave(e, x) && (e.proprio || !aprendidos(raiz)[x.chave]); })[0] : null;
      /* Enviado e confirmado: a base é o valor que foi. O igual a ele sai;
         qualquer outro é edição feita depois do envio — inclusive voltar
         ao valor de antes. Campo persistido: o desenho novo tem de mostrar
         o valor confirmado; outro valor — até o de antes do envio, que
         outra janela pode ter restaurado — veio de uma revisão mais nova:
         conflito. Formulário de criação: voltar à partida (vazio) é o
         zerar esperado, não conflito. */
      var aceitos = [base];
      if (foi) { base = foi.valor; mexido = valor !== foi.valor; aceitos = foi.persistido ? [foi.valor] : [foi.valor, foi.partida]; }
      var alvo = !foi && c.hasAttribute("data-alvo");
      if (!focado && !mexido && !alvo) return;
      guardados.push({
        alvo: alvo ? (paraLista(c.options).filter(function (op) { return op.value === valor; })[0] || { textContent: "" }).textContent : null, saiu: c.getAttribute("data-saiu") || "",
        item: x, valor: valor, base: base, aceitos: aceitos, mexido: mexido, focado: focado,
        selecao: focado && deTexto(c) ? [c.selectionStart, c.selectionEnd, c.selectionDirection] : null,
      });
    });
    var r = mudar();
    if (envio) envio.consumido = true;
    if (proprio && confirmados.get(raiz) === proprio) confirmados.delete(raiz);
    if (!raiz.isConnected) return r;
    if ((raiz.getAttribute("data-rascunho-escopo") || "") !== escopo) { recuperaveis.delete(raiz); return r; }
    var agora = camposDe(raiz);
    restaurando++;
    try {
      if (guardados.some(function (g) { return g.mexido && g.item.no.hasAttribute("data-todos"); })) agora.lista.forEach(function (x) {
        if (!x.no.hasAttribute("data-todos") || !x.no.checked || acharCampo(x, antes)) return;
        x.no.checked = false;
        x.no.dispatchEvent(new Event("change", { bubbles: true }));
      });
      guardados.forEach(function (g) {
        var n = acharCampo(g.item, agora);
        if (!n || n.tagName !== g.item.no.tagName || (n.type || "") !== (g.item.no.type || "") || n.disabled || n.readOnly) return;
        /* A base do campo novo é o que ele mostrou ao nascer: a próxima
           comparação é com o servidor de agora. */
        var desenhado = valorDe(n);
        valorAoEntrar.set(n, desenhado);
        if (g.alvo !== null) { if (g.mexido) mexidos.add(n); manterAlvo(n, g); }
        else if (g.mexido && desenhado !== g.valor) {
          if (g.aceitos.indexOf(desenhado) < 0) guardarRecuperacao(raiz, escopo, itemDe(n, agora), g.valor);
          else if (cabe(n, g.valor)) {
            porValor(n, g.valor);
            mexidos.add(n);
            n.dispatchEvent(new Event("input", { bubbles: true }));
            if (g.focado && deTexto(n)) gravarAoSair(n);
            else {
              n.dispatchEvent(new Event("change", { bubbles: true }));
              /* Fora do campo: a edição fica pendente e a próxima saída
                 dele grava, pelo fluxo de sempre (a primeira tentativa pode
                 ter caído numa gravação em curso). */
              if (deTexto(n)) gravarAoSair(n);
            }
          }
        }
        if (g.focado && (!doc.activeElement || doc.activeElement === doc.body || !doc.activeElement.isConnected)) {
          /* A pessoa estava escrevendo ali: o recolhível em volta estava
             aberto, e continua aberto para o foco voltar. */
          for (var d = n.closest && n.closest("details"); d; d = d.parentElement && d.parentElement.closest("details")) {
            if (!d.open) d.open = true;
            lembrarDe(abertos, d);
          }
          n.focus({ preventScroll: true });
          if (g.selecao) { try { n.setSelectionRange(g.selecao[0], g.selecao[1], g.selecao[2] || "none"); } catch (e) { /* tipo sem seleção */ } }
        }
      });
      pintarRecuperacoes(raiz, escopo, agora);
    } finally { restaurando--; }
    return r;
  }

  /* O seletor novo continua em quem o de antes mostrava. */
  function manterAlvo(n, g) {
    if (valorDe(n) === g.valor) return;
    if (!cabe(n, g.valor)) {
      var saiu = g.valor ? g.alvo : g.saiu;
      n.insertBefore(el("option", { value: "", texto: saiu ? "Escolha (" + saiu + " saiu)" : "Escolha" }), n.firstChild);
      n.setAttribute("data-saiu", saiu);
      g.valor = "";
    }
    porValor(n, g.valor);
    n.dispatchEvent(new Event("input", { bubbles: true }));
    n.dispatchEvent(new Event("change", { bubbles: true }));
  }
  /* → o próprio campo (UI.campo de seleção), marcado como quem recebe a ação. */
  function campoDeAlvo(campo) { campo.entrada.setAttribute("data-alvo", ""); return campo; }
  /* → o id escolhido, ou "" depois de pedir a escolha. */
  function alvoDe(campo) {
    var v = campo.entrada.value;
    if (!v) { global.RAMAUI.avisoAtencao("Escolha de novo quem recebe: quem estava escolhido saiu."); campo.entrada.focus(); }
    return v;
  }

  /* O servidor trocou o valor que a pessoa estava mudando: vale o dele, e
     o texto dela fica guardado, a um clique, enquanto o campo existir. */
  function tipoDe(no) { return no.tagName + (no.type || ""); }
  function guardarRecuperacao(raiz, escopo, x, valor) {
    if (!x) return;
    var r = recuperaveis.get(raiz);
    if (!r || r.escopo !== escopo) { r = { escopo: escopo, itens: [] }; recuperaveis.set(raiz, r); }
    r.itens = r.itens.filter(function (p) { return !mesmaChave(p, x); });
    r.itens.push({ chave: x.chave, explicito: x.explicito, vez: x.vez, eram: x.eram, valor: valor, tipo: tipoDe(x.no) });
  }
  /* Onde fica o botão: depois do rótulo da caixa de marcar (dentro dele,
     o clique marcaria a caixa), depois do campo nos outros. */
  function ondeRecuperar(n) { return marcavel(n) ? (n.closest("label") || n) : n; }

  function pintarRecuperacoes(raiz, escopo, agora) {
    var r = recuperaveis.get(raiz);
    if (!r) return;
    if (r.escopo !== escopo) { recuperaveis.delete(raiz); return; }
    r.itens = r.itens.filter(function (p) {
      var n = acharCampo(p, agora);
      /* Some com o campo, sem permissão de editar, com outro tipo de
         campo, sem a opção escolhida ou quando o campo já mostra a
         escolha da pessoa (não há mais conflito). */
      if (!n || n.disabled || n.readOnly || tipoDe(n) !== p.tipo || !cabe(n, p.valor) || valorDe(n) === p.valor) return false;
      /* A posição pode ter mudado (vez, quantidade): segue o campo. */
      var x = itemDe(n, agora);
      p.vez = x.vez; p.eram = x.eram;
      if (!valorAoEntrar.has(n)) valorAoEntrar.set(n, valorDe(n));
      var prox = ondeRecuperar(n).nextElementSibling;
      if (!(prox && prox.classList.contains("rascunho-recuperar"))) oferecerRecuperar(raiz, n, p);
      return true;
    });
  }

  function oferecerRecuperar(raiz, n, p) {
    var ao = ondeRecuperar(n);
    if (!ao.parentNode) return;
    var texto = !deTexto(n) ? "Recuperar a sua escolha" : p.valor === "" ? "Recuperar o campo vazio" : "Recuperar o que você digitou";
    var b = el("button.r-botao.r-botao--mini.rascunho-recuperar", {
      type: "button", texto: texto,
      title: "Outra janela ou outra pessoa mudou este campo enquanto você digitava. O valor de agora é o do servidor.",
      onclick: function () {
        var r = recuperaveis.get(raiz);
        if (r) r.itens = r.itens.filter(function (q) { return q !== p; });
        b.remove();
        if (!n.isConnected || n.disabled || n.readOnly || !cabe(n, p.valor)) return;
        /* Volta ao campo sem gravar (as ações recusam durante a
           restauração); no texto, sair do campo grava, como qualquer
           edição; a escolha fica pendente até a pessoa mudá-la de novo
           ou mandar o formulário. */
        restaurando++;
        try {
          /* A partida é o valor do servidor que estava à vista: o valor
             recuperado é uma edição, e um redesenho seguinte o devolve. */
          valorAoEntrar.set(n, valorDe(n));
          porValor(n, p.valor);
          mexidos.add(n);
          n.dispatchEvent(new Event("input", { bubbles: true }));
          if (!deTexto(n)) n.dispatchEvent(new Event("change", { bubbles: true }));
        } finally { restaurando--; }
        n.focus({ preventScroll: true });
        if (deTexto(n)) gravarAoSair(n);
      },
    });
    ao.insertAdjacentElement("afterend", b);
  }

  /* O valor devolvido não passou por um "change" do próprio campo: se a
     pessoa sair sem o navegador disparar um (ele dispara antes do "blur"
     quando ela digitou mais), o change acontece aqui, antes do clique que
     a tirou do campo. */
  function gravarAoSair(n) {
    var houve = false;
    function viu() { houve = true; }
    n.addEventListener("change", viu);
    n.addEventListener("blur", function sair() {
      n.removeEventListener("blur", sair);
      n.removeEventListener("change", viu);
      if (!houve) n.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }

  /* Diagnóstico (testes e conferência no navegador): as chaves dos
     campos, as repetidas que não se restauram e o que um botão mandaria. */
  function diagnosticoDeRascunhos(raiz, no) {
    var c = camposDe(raiz);
    return {
      campos: c.lista.map(function (x) { return { chave: x.chave, ambiguo: x.eram > 1 && !x.explicito }; }),
      envio: no ? enviadosPor(no, raiz).map(function (n) { var x = itemDe(n, c); return x ? x.chave : ""; }) : [],
      recuperaveis: (recuperaveis && recuperaveis.get(raiz) || { itens: [] }).itens.map(function (p) { return p.chave; }),
    };
  }

  /* =================================================================
     LEITURAS EM ORDEM
     -----------------------------------------------------------------
     Uma leitura de fundo que saiu antes de uma gravação e chega depois
     dela traria o estado anterior: a tela, a revisão da próxima gravação
     e o papel de quem lê voltariam no tempo. ordemDeLeituras() é por
     ferramenta (um escopo: a mesma campanha e a mesma parte):

       var vez = leituras.pedir();          antes de perguntar
       leituras.aceitar(vez, rev)           a resposta vale?
       leituras.gravou(rev)                 gravação confirmada: devolve se
                                            o estado dela ainda vale
       leituras.trocar()                    o contexto mudou

     Com revisão comparável (número), vale a mais nova ou igual: a
     atualização legítima de outra janela (14 depois de 13) entra; a 12
     atrasada, não. Com a mesma, vale a pedida por último: a resposta também
     traz as fichas, que mudam sem mudar a revisão da mesa. Sem revisão, vale
     a ordem: a leitura pedida antes da
     última gravação confirmada, ou antes de outra já aceita, sai. A troca
     de contexto invalida o que estava a caminho.

     A confirmação atrasada também: se uma leitura mais nova (a 10) já foi
     aceita quando chega a confirmação da 9, gravou(9) devolve false — a
     gravação está confirmada (envio, efeitos), mas o estado e a revisão da
     tela continuam os da 10. Sem revisão comparável, devolve true.
     ================================================================= */

  function ordemDeLeituras() {
    var contexto = 0, pedidas = 0, ultimaGravacao = 0, ultimaAceita = 0, rev = null;
    function num(v) { if (v === undefined || v === null || v === "") return null; var n = Number(v); return isFinite(n) ? n : null; }
    return {
      pedir: function () { return { n: ++pedidas, contexto: contexto }; },
      aceitar: function (vez, revisao) {
        if (!vez || vez.contexto !== contexto) return false;
        var r = num(revisao);
        if (r !== null && rev !== null) { if (r < rev || (r === rev && vez.n < ultimaAceita)) return false; }
        else if (vez.n <= ultimaGravacao || vez.n < ultimaAceita) return false;
        ultimaAceita = Math.max(ultimaAceita, vez.n);
        if (r !== null) rev = rev === null ? r : Math.max(rev, r);
        return true;
      },
      gravou: function (revisao) {
        ultimaGravacao = pedidas;
        var r = num(revisao);
        var vale = r === null || rev === null || r >= rev;
        if (r !== null) rev = rev === null ? r : Math.max(rev, r);
        return vale;
      },
      trocar: function () { contexto++; rev = null; ultimaGravacao = pedidas; },
      revisao: function () { return rev; },
    };
  }

  /* SVG precisa de namespace; sem isto o navegador cria um elemento HTML
     com nome de tag SVG, que não desenha nada. */
  function svg(nome, atributos, filhos) {
    var node = document.createElementNS("http://www.w3.org/2000/svg", nome);
    var a = atributos || {};
    Object.keys(a).forEach(function (k) { node.setAttribute(k, String(a[k])); });
    (Array.isArray(filhos) ? filhos : [filhos]).forEach(function (f) {
      if (f instanceof Node) node.appendChild(f);
    });
    return node;
  }

  /* =================================================================
     TEMPO
     ================================================================= */

  function esperar(ms) {
    return new Promise(function (ok) { setTimeout(ok, ms); });
  }

  /* umPorVez() → emOrdem(fn): as buscas de uma lista, uma de cada vez e na
     ordem em que foram pedidas. Sem nenhuma em andamento, `fn` começa na hora:
     é o que deixa o pedido dela ir junto dos outros (RAMAApi.juntas). */
  function umPorVez() {
    var ultima = null;
    return function (fn) {
      var esta = ultima ? ultima.then(fn, fn) : new Promise(function (ok) { ok(fn()); });
      function fim() { if (ultima === esta) ultima = null; }
      ultima = esta;
      esta.then(fim, fim);
      return esta;
    };
  }

  function debounce(fn, ms) {
    var timer = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, ms);
    };
  }

  /* =================================================================
     ENDEREÇO
     -----------------------------------------------------------------
     O site é publicado debaixo de uma pasta no GitHub Pages
     (usuario.github.io/rama/), então nada pode usar caminho absoluto.
     A raiz é descoberta a partir do próprio <script src>.
     ================================================================= */

  var RAIZ = (function () {
    var atual = document.currentScript;
    if (atual && atual.src) {
      /* .../js/util.js  ->  .../ */
      return atual.src.replace(/js\/util\.js.*$/, "");
    }
    return "./";
  })();

  function raiz() { return RAIZ; }

  function url(caminho) {
    return RAIZ + String(caminho || "").replace(/^\//, "");
  }

  function parametro(nome) {
    return new URLSearchParams(location.search).get(nome) || "";
  }

  global.RAMAUtil = {
    uuid: uuid,
    codigoCurto: codigoCurto,
    agoraISO: agoraISO,
    paraData: paraData,
    dataCurta: dataCurta,
    horaCurta: horaCurta,
    dataHora: dataHora,
    haQuanto: haQuanto,
    inteiro: inteiro,
    numero: numero,
    limitar: limitar,
    peso: peso,
    comSinal: comSinal,
    texto: texto,
    aparar: aparar,
    chaveDeBusca: chaveDeBusca,
    ETIQUETA_LIMITE: ETIQUETA_LIMITE,
    ETIQUETA_COR_PADRAO: ETIQUETA_COR_PADRAO,
    CORES_ETIQUETA: CORES_ETIQUETA,
    corDeEtiqueta: corDeEtiqueta,
    normalizarEtiqueta: normalizarEtiqueta,
    corDoTextoSobre: corDoTextoSobre,
    MODOS_DE_ORDEM: MODOS_DE_ORDEM,
    modoDeOrdem: modoDeOrdem,
    compararNomes: compararNomes,
    carimbo: carimbo,
    ordenarLista: ordenarLista,
    moverEntreVisiveis: moverEntreVisiveis,
    iniciais: iniciais,
    copiar: copiar,
    vazio: vazio,
    canonico: canonico,
    iguais: iguais,
    juntarEdicao: juntarEdicao,
    rascunhoDe: rascunhoDe,
    porId: porId,
    indiceDe: indiceDe,
    indexar: indexar,
    $: $,
    $$: $$,
    el: el,
    anexar: anexar,
    limpar: limpar,
    trocar: trocar,
    manterLugar: manterLugar,
    manterRascunhos: manterRascunhos,
    campoDeAlvo: campoDeAlvo,
    alvoDe: alvoDe,
    prepararEnvio: prepararEnvio,
    tentarGravar: tentarGravar,
    confirmarEnvio: confirmarEnvio,
    diagnosticoDeRascunhos: diagnosticoDeRascunhos,
    restaurandoRascunhos: restaurandoRascunhos,
    ordemDeLeituras: ordemDeLeituras,
    aoTopo: aoTopo,
    lembrarControle: lembrarControle,
    devolverFoco: devolverFoco,
    svg: svg,
    esperar: esperar,
    umPorVez: umPorVez,
    debounce: debounce,
    raiz: raiz,
    url: url,
    parametro: parametro,
  };

  /* =================================================================
     MEDIÇÃO LOCAL (v2.46)
     -----------------------------------------------------------------
     Contadores e tempos da interface — redesenhos completos e parciais,
     cálculos reaproveitados, gravações enviadas e poupadas, consultas
     compartilhadas entre abas. Somas de inteiros numa memória que morre
     com a página: nada sai do navegador, nada é gravado, e nenhuma
     decisão depende disto. Serve para medir antes e depois:

       RAMAMedicao.ver()     { contagens: {...}, tempos: { nome: {n, totalMs, maxMs} } }
       RAMAMedicao.zerar()
     ================================================================= */
  var contagens = {};
  var tempos = {};
  var relogio = (global.performance && global.performance.now) ? function () { return global.performance.now(); } : function () { return Date.now(); };

  global.RAMAMedicao = {
    agora: relogio,
    contar: function (nome, n) { contagens[nome] = (contagens[nome] || 0) + (n === undefined ? 1 : n); },
    tempo: function (nome, ms) {
      var t = tempos[nome] || (tempos[nome] = { n: 0, totalMs: 0, maxMs: 0 });
      t.n++;
      t.totalMs = Math.round((t.totalMs + ms) * 100) / 100;
      if (ms > t.maxMs) t.maxMs = Math.round(ms * 100) / 100;
    },
    ver: function () { return { contagens: JSON.parse(JSON.stringify(contagens)), tempos: JSON.parse(JSON.stringify(tempos)) }; },
    zerar: function () { contagens = {}; tempos = {}; },
  };
})(window);
