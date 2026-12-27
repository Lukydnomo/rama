/* =====================================================================
   R.A.M.A. — Ordem Paranormal · o cartão de um item do inventário
   ---------------------------------------------------------------------
   Como a ficha de Ordem MOSTRA um equipamento. Nenhuma regra mora aqui:
   os números chegam prontos de js/ordem/regras.js (armaEfetiva,
   itensEfetivos, defesaDaProtecao, protecaoEmUso) e as rolagens são as
   de SecaoInventarioOrdem.

   Duas metades:

     modelo(ctx, item, efetivos)   dados puros, sem DOM: o que há para
                                   dizer do item, separado pela NATUREZA
                                   de cada informação.
     cartao / consultar            o desenho: o cartão da lista e a
                                   janela que a grade abre.

   As partes do modelo, na ordem em que se consultam durante o jogo:

     leituras    os valores que valem agora (ataque, dano, crítico,
                 alcance; Defesa; usos). Ficam à vista com o cartão
                 FECHADO; o valor-base aparece embaixo quando é outro.
     alertas     o que pode mudar a decisão. O tom diz o tipo:
                   restricao  impede ou penaliza
                   condicao   depende de algo (ligar, vestir, a missão)
                   ativo      está valendo agora
                 e `aplicacao` diz se a ficha já conta ("aplicada") ou se
                 é a mesa que aplica ("manual").
     fatos       características curtas, lado a lado
     mods        modificações e maldições, uma a uma: o que a ficha já
                 soma (`naConta`) separado do que é com a mesa (`resto`)
     categoria,  a conta de cada valor: original, cada acréscimo ou
     defesa,     redução com a origem, e o que vale. Moram juntas em
     conta       “De onde vêm os números”
     visual      o desenho do tipo, tirado dos dados (nunca do nome)
     carga       quantidade, espaços e o que mudou os espaços
     textos      observações longas, na largura inteira

   Os módulos dos suplementos (ficha-arquivo*.js, ficha-maldicoes.js,
   ficha-idade.js) continuam devolvendo pares [rótulo, texto]. Um
   terceiro elemento, opcional, diz a natureza do par:
     { tom, aplicacao, curto }          vira alerta
     { leitura: { valor, nota } }       vira leitura
   Sem ele, o par curto vira fato e o longo vira texto. Do mesmo modo,
   uma opção do menu com `jogo: "Beber"` ganha botão no cartão.

   Depende de: RAMAUtil, RAMAUI, RAMAFicha, RAMAOrdemRegras,
               RAMAOrdemInventario, RAMAOrdemItens
   Expõe:      RAMAFichaItemOrdem
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var el = U.el;

  function R() { return global.RAMAOrdemRegras; }
  function I() { return global.RAMAOrdemInventario; }
  function IT() { return global.RAMAOrdemItens || null; }
  function S() { return global.RAMASecaoOrdemInventario; }

  /* Até aqui um valor cabe ao lado do rótulo; acima disso é explicação e
     ganha a largura inteira. */
  var CURTO = 30;
  /* Descrição maior que isto abre em duas partes. */
  var DESCRICAO_LONGA = 900;

  /* =================================================================
     O MODELO
     ================================================================= */

  function comMenos(n) { return (n < 0 ? "−" : "+") + Math.abs(n); }

  function modelo(ctx, item, efetivos) {
    var o = ctx.ficha.ordem;
    var d = I().dadosDoItem(item);
    var ef = S().efetivoDe(item, efetivos || S().preparar(ctx));
    var m = {
      id: item.id, tipo: item.tipo, nome: item.nome || "Sem nome",
      quantidade: ef.quantidade, emUso: false,
      leituras: [], alertas: [], fatos: [], mods: [], conta: [], textos: [], defesa: null,
      categoria: categoriaDe(d, ef.categoria),
      carga: cargaDe(ef),
      descricao: item.descricao || "", fonte: "", doCatalogo: !!item.origemCatalogoId,
    };

    if (item.tipo === "arma") daArma(ctx, o, item, d, m);
    else if (item.tipo === "armadura") daProtecao(ctx, item, d, m);
    if (d.capacidade) m.leituras.push({ chave: "capacidade", rotulo: "Capacidade", valor: "+" + d.capacidade, nota: d.capacidade === 1 ? "espaço a mais" : "espaços a mais" });

    m.mods = (d.modificacoes || []).map(modificacaoDe(item, d));
    if (m.categoria.acimaDeIV) {
      m.alertas.push({ tom: "restricao", titulo: "Categoria " + rotuloDaCategoria(m) + ", acima de IV",
        texto: "Não pode ser requisitado sem reduzir a categoria.", curto: "Acima de IV" });
    }

    /* O que cada módulo sabe deste item. */
    observacoesDe(ctx, item).forEach(function (par) { guardarPar(m, par); });
    efeitosNaConta(ctx, item, m);
    if (global.RAMAHomebrewFicha && item.universal) {
      global.RAMAHomebrewFicha.camposDoItem(item).forEach(function (par) { guardarPar(m, par); });
    }

    if (d.elemento && IT()) m.fatos.push({ rotulo: "Elemento", valor: IT().nomeDoElemento(d.elemento), elemento: d.elemento });
    m.elemento = d.elemento || "";
    if (item.categoria) m.fatos.push({ rotulo: "Classificação", valor: item.categoria });
    m.fatos.push({ rotulo: "Grupo", valor: (I().GRUPOS.filter(function (g) { return g.valor === d.grupo; })[0] || {}).rotulo || d.grupo });
    if (d.referencia && IT()) m.fonte = IT().NOME_FONTE[d.referencia.fonte] + ", p. " + d.referencia.pagina;

    m.linha = linhaDeTipo(item, d, m);
    m.visual = visualDe(item, d, m);
    m.lugar = global.RAMAFichaGrade && R().gradeLigada(o) ? global.RAMAFichaGrade.lugarDoItem(ctx, o, item) : "";
    return m;
  }

  /* ---------- categoria ---------- */

  function categoriaDe(d, cat) {
    /* Fora da conta dos limites (Meus Bebês, a metade acoplada), o motor
       não devolve a categoria: vale a do próprio item. */
    var fora = cat.base === null && d.categoria !== null;
    var base = fora ? d.categoria : cat.base;
    return {
      informada: base !== null, foraDaConta: fora,
      base: base, efetiva: fora ? base : cat.efetiva,
      passos: (cat.acrescimos || []).map(function (x) { return passoDe(x, 1); })
        .concat((cat.reducoes || []).map(function (x) { return passoDe(x, -1); })),
      acimaDeIV: !!cat.acimaDeIV,
    };
  }

  /* "Energética (maldição)" → o nome e a natureza, separados. */
  function passoDe(x, sinal) {
    var partes = /^(.*?)\s*\((maldição|modificação)\)$/.exec(x.fonte || "");
    var valor = sinal * x.valor;
    return { valor: valor, texto: (valor < 0 ? "−" : "+") + I().rotuloCategoria(Math.abs(valor)), rotulo: partes ? partes[1] : x.fonte, origem: partes ? partes[2] : (sinal < 0 ? "habilidade" : "") };
  }

  function rotuloDaCategoria(m) {
    return m.categoria.informada ? I().rotuloCategoria(m.categoria.efetiva) : "—";
  }

  /* ---------- carga ---------- */

  function cargaDe(ef) {
    var e = ef.espacos;
    return {
      quantidade: ef.quantidade,
      unidade: e.unitarioEfetivo, unidadeBase: e.unitario, padrao: !!e.padrao,
      total: e.total, totalBase: e.totalBase, notas: e.notas.slice(),
    };
  }

  function espacos(n) { return I().rotuloEspacos(n) + (n === 1 ? " espaço" : " espaços"); }

  /* ---------- arma ---------- */

  function alcanceDe(chave) {
    var texto = S().textos.alcance(chave);
    var p = /^(.*?)\s*\((.*)\)$/.exec(texto);
    return p ? { nome: p[1], medida: p[2] } : { nome: texto, medida: "" };
  }

  function daArma(ctx, o, item, d, m) {
    var T = S().textos;
    var a = d.arma || {};
    var ef = R().armaEfetiva(o, ctx.ficha.inventario, item, ctx.ficha.pericias);
    var temDano = !!(ef.dano || ef.tabelaD6);

    m.leituras.push({
      chave: "ataque", rotulo: "Ataque",
      valor: ef.pericia ? ef.dado + U.comSinal(ef.ataque.total) : "—",
      nota: ef.pericia ? ef.periciaNome + (ef.agilNoTeste ? " com Agilidade" : "") : "sem perícia",
      acao: "ataque", rotuloDaAcao: "Atacar com " + item.nome + (ef.periciaNome ? " (" + ef.periciaNome + "): " + ef.dado + " " + U.comSinal(ef.ataque.total) : ""),
    });
    if (!ef.pericia) m.alertas.push({ tom: "restricao", titulo: "Sem perícia de ataque", texto: "Escolha a perícia no modo edição para rolar o ataque.", curto: "Sem perícia de ataque" });

    var tipoDano = ef.tipoDano || a.tipoDano || "";
    var baseDoTipo = a.tipoDano && tipoDano !== a.tipoDano ? "tipo original " + a.tipoDano.toLowerCase() : "";
    m.leituras.push({
      chave: "dano", rotulo: "Dano",
      valor: ef.dano ? T.dano(ef) : (ef.tabelaD6 ? "por 1d6" : "—"),
      nota: tipoDano, base: baseDoTipo,
      acao: temDano ? "dano" : "danoVazio", rotuloDaAcao: "Rolar dano de " + item.nome + (temDano ? ": " + T.dano(ef) : ""),
    });
    if (ef.alternativo) {
      m.leituras.push({
        chave: "alternativo", rotulo: "Dano · " + ef.alternativo.rotulo, valor: T.dano(ef, true), nota: tipoDano,
        acao: "danoAlternativo", rotuloDaAcao: "Rolar dano de " + item.nome + " (" + ef.alternativo.rotulo + "): " + T.dano(ef, true),
      });
    }

    var multiplicadorBase = Math.max(1, U.inteiro(item.multiplicador, 2));
    var criticoMudou = ef.margemBase > 0 && (ef.margem !== ef.margemBase || ef.multiplicador !== multiplicadorBase);
    m.leituras.push({
      chave: "critico", rotulo: "Crítico",
      valor: ef.margem ? faixaDoCritico(ef.margem) + "/x" + ef.multiplicador : "—",
      nota: ef.margem ? "" : "sem crítico",
      base: criticoMudou ? "base " + faixaDoCritico(ef.margemBase) + "/x" + multiplicadorBase : "",
    });

    if (ef.alcance) {
      var al = alcanceDe(ef.alcance);
      var alBase = ef.alcance !== ef.alcanceBase ? alcanceDe(ef.alcanceBase) : null;
      m.leituras.push({
        chave: "alcance", rotulo: "Alcance", valor: al.nome, nota: al.medida,
        base: alBase ? "base " + alBase.nome + (alBase.medida ? ", " + alBase.medida : "") : "",
      });
    }

    /* Proficiência: só a falta dela é alerta. */
    var pr = ef.proficiencia;
    if (pr.exigida && pr.proficiente === false) {
      m.alertas.push({
        tom: "restricao", titulo: "Sem proficiência com " + pr.exigida.toLowerCase(),
        texto: "−2 dados nos testes de ataque (OPRPG p. 54).", aplicacao: "manual",
        curto: "Sem proficiência: −2 dados",
      });
    } else if (pr.exigida) {
      m.fatos.push({ rotulo: "Proficiência", valor: pr.proficiente ? "Proficiente (" + pr.exigida.toLowerCase() + ")" : pr.exigida });
      if (pr.proficiente && !/^Proficiente com /.test(pr.texto)) m.textos.push({ titulo: "Proficiência", linhas: [pr.texto] });
      if (pr.proficiente === null) m.textos.push({ titulo: "Proficiência", linhas: [pr.texto] });
    }

    if (IT()) {
      if (a.proficiencia) m.fatos.push({ rotulo: "Tipo", valor: IT().PROFICIENCIAS[a.proficiencia] });
      if (a.tipo) m.fatos.push({ rotulo: "Uso", valor: IT().TIPOS_ARMA[a.tipo] });
      if (a.empunhadura) m.fatos.push({ rotulo: "Empunhadura", valor: IT().EMPUNHADURAS[a.empunhadura] });
    }
    if (a.municao) m.fatos.push({ rotulo: "Munição", valor: a.municao });
    else if (a.semMunicao) m.fatos.push({ rotulo: "Munição", valor: "Não precisa" });
    if (a.capacidade) m.fatos.push({ rotulo: "Disparos", valor: a.capacidade + " por carga", nota: "contagem opcional" });

    var props = [];
    if (a.agil) props.push("Ágil: pode atacar com Agilidade.");
    if (a.arremessavel) props.push("Pode ser arremessada.");
    if (ef.automatica) props.push("Automática: dispara rajadas.");
    if (a.dadosAtaque) props.push(comMenos(a.dadosAtaque) + (Math.abs(a.dadosAtaque) === 1 ? " dado" : " dados") + " no ataque, já na conta.");
    if (ef.tabelaD6) props.push("O dano sai de 1d6: " + ef.tabelaD6.map(function (x, i) { return (i + 1) + " → " + x; }).join("; ") + ".");
    if (props.length) m.textos.unshift({ titulo: "Propriedades", linhas: props, propriedades: true });

    if (ef.acido) m.alertas.push({ tom: "condicao", titulo: "Ácido Corrosivo", texto: ef.acido, aplicacao: "aplicada" });

    /* De onde vêm os números: só o que tem parcela para mostrar. */
    if (ef.pericia && ef.ataque.parcelas.length) {
      m.conta.push({ titulo: "Bônus de ataque", passos: parcelas(ef.ataque.parcelas), total: U.comSinal(ef.ataque.total) });
    }
    if (ef.dados && ef.dados.parcelas && ef.dados.parcelas.length > 1) {
      m.conta.push({ titulo: "Dados do ataque", passos: parcelas(ef.dados.parcelas, true), total: ef.dado + (ef.dados.quantos < 1 ? " (fica o pior)" : "") });
    }
    if (ef.extra.parcelas.length) {
      m.conta.push({ titulo: "Dano além dos dados", passos: parcelas(ef.extra.parcelas), total: U.comSinal(ef.extra.total) });
    }
    var cp = ef.criticoDosPoderes;
    var doPoder = function (x) { return { texto: comMenos(x.valor), rotulo: x.fonte, origem: x.detalhe }; };
    if (cp.margem.length) m.conta.push({ titulo: "Margem de ameaça, pelos poderes", passos: cp.margem.map(doPoder), total: faixaDoCritico(ef.margem) });
    if (cp.multiplicador.length) m.conta.push({ titulo: "Multiplicador de crítico, pelos poderes", passos: cp.multiplicador.map(doPoder), total: "x" + ef.multiplicador });
  }

  /* "base 19–20/x3": o navegador quebra a linha depois do traço. */
  function semPartirFaixa(texto) {
    var p = /^(.*?)(\d+–\d+\S*)$/.exec(texto);
    return p ? [p[1], el("span.oi-junto", { texto: p[2] })] : [texto];
  }

  function faixaDoCritico(margem) { return margem >= 20 ? "20" : margem + "–20"; }

  function parcelas(lista, primeiraEhBase) {
    return lista.map(function (p, i) {
      return { texto: primeiraEhBase && i === 0 ? String(p.valor) : comMenos(p.valor), rotulo: p.rotulo, origem: p.origem || p.detalhe || "" };
    });
  }

  /* ---------- proteção ---------- */

  function daProtecao(ctx, item, d, m) {
    var def = R().defesaDaProtecao(item);
    var tipo = R().tipoDeProtecao(item);
    var escudo = tipo === "escudo";
    var uso = R().protecaoEmUso(ctx.ficha.inventario);
    var par = escudo ? uso.item : uso.escudo;
    var situacao = R().estadoDaProtecao(ctx.ficha.inventario, item, uso);
    var outra = situacao.outra;
    var vale = situacao.estado === "emUso";
    var superada = situacao.estado === "superada";

    m.emUso = vale;
    m.estado = situacao.estado;
    m.leituras.push({
      chave: "defesa", rotulo: "Defesa", valor: U.comSinal(def.total), apagada: !vale,
      nota: "", base: def.total !== def.base ? "base " + U.comSinal(def.base) : "",
    });
    m.leituras.push({
      chave: "estado", rotulo: "Uso", estado: m.estado,
      valor: vale ? "Em uso" : (superada ? "Superada" : (escudo ? "Guardado" : "Guardada")),
      nota: "", base: vale ? "" : "não soma na Defesa",
    });
    if (def.ajustes.length) {
      m.defesa = {
        base: U.comSinal(def.base), total: U.comSinal(def.total),
        passos: def.ajustes.map(function (x) { return { texto: comMenos(x.valor), rotulo: x.fonte, origem: x.detalhe || "" }; }),
      };
    }

    if (superada) {
      m.alertas.push({ tom: "restricao", titulo: "Marcada em uso, mas não vale",
        texto: outra.nome + " (" + U.comSinal(R().defesaDaProtecao(outra).total) + ") tem Defesa maior ou igual, e só " + (escudo ? "um escudo" : "uma proteção vestida") + " conta. Troque por esta, ou tire-a de uso.",
        curto: "Superada por " + outra.nome });
    }
    if (tipo === "pesada") {
      m.alertas.push({ tom: vale ? "restricao" : "condicao", titulo: "Penalidade de carga",
        texto: vale ? "−5 nas perícias com penalidade de carga (OPRPG p. 62)." : "Em uso, dá −5 nas perícias com penalidade de carga (OPRPG p. 62).",
        aplicacao: vale ? "aplicada" : "", curto: vale ? "−5 nas perícias de carga" : "" });
    }
    if (vale && par) {
      m.textos.push({ titulo: escudo ? "Com a proteção" : "Com o escudo", linhas: [
        "Soma junto com " + par.nome + " (" + U.comSinal(R().defesaDaProtecao(par).total) + "): " + U.comSinal(uso.defesa + uso.defesaEscudo) + " na Defesa ao todo."] });
    } else if (escudo) {
      m.textos.push({ titulo: "Com a proteção", linhas: ["O escudo soma junto com a proteção vestida."] });
    }
    if (tipo && IT()) m.fatos.push({ rotulo: "Tipo", valor: IT().TIPOS_PROTECAO[tipo] });
  }

  /* ---------- modificações e maldições ---------- */

  /* Frases do livro que dizem o mesmo que um `calculo` já somado. Só sai
     do texto a que bate no tipo E no número; na dúvida, a frase fica. */
  var FRASES_NA_CONTA = [
    { chave: "ataque", re: /^([+−-]\d+) (?:nos testes de|no) ataque\.?$/i },
    { chave: "dano", re: /^([+−-]\d+) (?:nas rolagens de|no) dano\.?$/i },
    { chave: "margem", re: /^([+−-]\d+) na margem de ameaça\.?$/i },
    { chave: "defesa", re: /^([+−-]\d+) na Defesa(?: fornecida)?\.?$/i },
    { chave: "espacos", re: /^([+−-]\d+) espaços?\.?$/i },
    { chave: "dadosDano", re: /^([+−-]\d+) dados? de dano do mesmo tipo(?: \(.*\))?\.?$/i },
    { chave: "alcance", re: /^Aumenta o alcance da arma em uma categoria(?: \(.*\))?\.?$/i },
    { chave: "automatica", re: /^A arma se torna automática(?: \(.*\))?\.?$/i },
  ];
  /* Compatibilidade e cor local: não é algo a aplicar na mesa. */
  var SO_INFORMA = /^(Só (em|armas|para)|Não combina|Precisa de|Sorteio do|Armas corpo a corpo brilham|Arma de ataque à distância:)/;
  /* O Compensador, a ficha trata quando a rajada é rolada. */
  var TRATADA_NA_ROLAGEM = { "op.mod.arma.compensador": true };

  /* Corta em frases sem se enganar com "p. 59". */
  function frasesDe(texto) {
    var saida = [], atual = "";
    String(texto || "").trim().split(/\s+/).forEach(function (palavra) {
      if (atual && /[.!?]\)?$/.test(atual) && !/(^|[\s(])pp?\.$/.test(atual) && /^[A-ZÀ-Ý0-9+−-]/.test(palavra)) { saida.push(atual); atual = ""; }
      atual += (atual ? " " : "") + palavra;
    });
    if (atual) saida.push(atual);
    return saida;
  }

  function dividirResumo(x) {
    var c = x.calculo || {};
    return frasesDe(x.resumo).filter(function (f) {
      return !FRASES_NA_CONTA.some(function (r) {
        var achou = c[r.chave] ? r.re.exec(f) : null;
        return achou && (achou[1] === undefined || Number(achou[1].replace("−", "-")) === Number(c[r.chave]));
      });
    });
  }

  function modificacaoDe(item, d) {
    var maldicoes = 0;
    var distancia = d.arma && d.arma.tipo && d.arma.tipo !== "corpoACorpo";
    return function (x) {
      var c = x.calculo || {};
      var conta = [];
      var plural = function (n, um, varios) { return comMenos(n) + " " + (Math.abs(n) === 1 ? um : varios); };
      if (c.ataque) conta.push(comMenos(c.ataque) + " no ataque");
      if (c.dano) conta.push(comMenos(c.dano) + " no dano");
      if (c.dadosDano) conta.push(plural(c.dadosDano, "dado de dano", "dados de dano"));
      if (c.margem) conta.push(comMenos(c.margem) + " na margem de ameaça");
      if (c.margemDobra) conta.push("dobra a margem de ameaça");
      var passos = (c.alcance || 0) + (distancia ? c.alcanceSeDistancia || 0 : 0);
      if (passos) conta.push(plural(passos, "passo de alcance", "passos de alcance"));
      if (c.defesa) conta.push(comMenos(c.defesa) + " na Defesa");
      if (c.espacos) conta.push(plural(c.espacos, "espaço por unidade", "espaços por unidade"));
      if (c.automatica) conta.push("arma automática");
      /* O acréscimo de categoria segue o do motor (R.ajustesDoItem): a
         primeira maldição soma II, as outras e as modificações, I. */
      var categoria = 0;
      if (x.natureza === "maldicao") { maldicoes += 1; categoria = maldicoes === 1 ? 2 : 1; }
      else if (!x.semAcrescimoDeCategoria) categoria = 1;
      var frases = dividirResumo(x);
      var oficialDeCombate = !!x.catalogoId && !TRATADA_NA_ROLAGEM[x.catalogoId] && (item.tipo === "arma" || item.tipo === "armadura");
      return {
        /* O que sobra do resumo depois de tirar o que a conta já diz. Só
           das oficiais de arma e proteção se sabe que o resto é manual. */
        resto: frases.filter(function (f) { return !SO_INFORMA.test(f); }).join(" "),
        informa: frases.filter(function (f) { return SO_INFORMA.test(f); }).join(" "),
        naMesa: oficialDeCombate,
        nome: x.nome, natureza: x.natureza === "maldicao" ? "maldição" : "modificação",
        elemento: x.elemento || "", nomeDoElemento: x.elemento && IT() ? IT().nomeDoElemento(x.elemento) : "",
        resumo: x.resumo || "", naConta: conta,
        categoria: categoria ? "+" + I().rotuloCategoria(categoria) : "", daTrilha: !!x.daTrilha,
        prazo: x.temporaria === "missao" ? "até o fim da missão" : (x.temporaria === "interludio" ? "até o próximo interlúdio" : ""),
        transferidaDe: x.transferidaDe || "",
        fonte: x.referencia && IT() ? IT().SIGLA_FONTE[x.referencia.fonte] + " p.\u00a0" + x.referencia.pagina : "",
      };
    };
  }

  /* ---------- o que os módulos dizem ---------- */

  function observacoesDe(ctx, item) {
    var linhas = [];
    if (global.RAMAMaldicoesDaFicha) linhas = linhas.concat(global.RAMAMaldicoesDaFicha.observacoes(ctx, item));
    if (global.RAMAFichaIdade) linhas = linhas.concat(global.RAMAFichaIdade.linhasDoItem(ctx, item));
    ["RAMAFichaArquivo2", "RAMAFichaArquivo4", "RAMAFichaArquivo5", "RAMAFichaArquivo6", "RAMAFichaArquivo7", "RAMAFichaArquivo9"].forEach(function (k) {
      if (global[k]) linhas = linhas.concat(global[k].observacoesDoItem(ctx, item));
    });
    return linhas;
  }

  function guardarPar(m, par) {
    var meta = par[2] || {};
    var texto = String(par[1]);
    if (meta.leitura) { m.leituras.push({ chave: "modulo", rotulo: par[0], valor: meta.leitura.valor, nota: meta.leitura.nota || "" }); return; }
    if (meta.tom) { m.alertas.push({ tom: meta.tom, titulo: par[0], texto: texto.charAt(0).toUpperCase() + texto.slice(1), aplicacao: meta.aplicacao || "", curto: meta.curto || "" }); return; }
    if (texto.length <= CURTO) { m.fatos.push({ rotulo: par[0], valor: texto }); return; }
    m.textos.push({ titulo: par[0], linhas: [texto] });
  }

  /* Item Homebrew de Ordem com efeito na conta: o que soma, e se soma
     agora. */
  function efeitosNaConta(ctx, item, m) {
    var d = item && item.ordem;
    var HO = global.RAMAOrdemHomebrew;
    var efs = d && Array.isArray(d.efeitos) ? d.efeitos : [];
    if (!efs.length || !HO) return;
    var sempre = d.efeitosEm === "inventario";
    var valendo = sempre || (R().itemEmUso ? R().itemEmUso(item, ctx.ficha.inventario) : false);
    m.alertas.push({
      tom: valendo ? "ativo" : "condicao", titulo: valendo ? "Efeito na conta da ficha" : "Efeito desligado",
      lista: efs.map(HO.textoEfeito).filter(Boolean),
      texto: sempre ? "Vale enquanto estiver no inventário." : (valendo ? "Valendo: o item está em uso." : "Só vale em uso. Use o item para somar."),
      aplicacao: valendo ? "aplicada" : "", curto: valendo && !sempre && item.tipo !== "armadura" ? "Em uso" : "",
    });
  }

  /* ---------- a linha de tipo ---------- */

  function linhaDeTipo(item, d, m) {
    var partes = [];
    if (item.tipo === "arma") {
      var a = d.arma || {};
      if (IT()) partes = [a.proficiencia ? IT().PROFICIENCIAS[a.proficiencia] : "", a.tipo ? IT().TIPOS_ARMA[a.tipo] : "", a.empunhadura ? IT().EMPUNHADURAS[a.empunhadura] : ""].filter(Boolean);
      if (!partes.length) partes = ["Arma"];
    } else if (item.tipo === "armadura") {
      var t = R().tipoDeProtecao(item);
      partes = [t && IT() ? IT().TIPOS_PROTECAO[t] : "Proteção"];
    } else {
      var grupo = m.fatos.filter(function (f) { return f.rotulo === "Grupo"; })[0];
      partes = [grupo ? grupo.valor : "Item"];
    }
    /* A classificação escolhida só entra se ainda não foi dita: "Munição"
       e "Munições" são a mesma coisa para quem procura. */
    var dito = U.chaveDeBusca(partes.concat(item.tipo === "arma" ? "Arma" : item.tipo === "armadura" ? "Proteção" : "").join(" "));
    var cat = String(item.categoria || "");
    var repete = U.chaveDeBusca(cat).split(/\s+/).some(function (p) { return p.length > 2 && dito.indexOf(p.slice(0, 5).replace(/s$/, "")) >= 0; });
    if (cat && !repete && !/^geral$/i.test(cat)) partes.push(cat);
    var texto = partes.join(" · ");
    /* "Escudo" embaixo de "Escudo" não informa nada; o tipo continua nas
       características. */
    return U.chaveDeBusca(texto) === U.chaveDeBusca(item.nome) ? "" : texto;
  }

  /* ---------- o desenho do tipo ---------- */

  /* Só dados estruturados: o tipo da arma e da proteção, o grupo, os
     marcadores e a origem do catálogo. O nome não decide nada; sem dado
     bastante, o desenho é o genérico. */
  function visualDe(item, d, m) {
    if (item.tipo === "arma") {
      var a = d.arma || {};
      if (a.tipo === "fogo") return "armaFogo";
      if (a.tipo === "disparo") return "arco";
      if (a.tipo === "arremesso") return "arremesso";
      if (a.tipo === "corpoACorpo" || (!a.tipo && d.pericia === "luta")) return "arma";
      return "alvo";
    }
    if (item.tipo === "armadura") return R().tipoDeProtecao(item) === "escudo" ? "protecao" : "colete";
    if (d.grupo === "municao") return "municao";
    if (d.capacidade || item.tipo === "mochila") return "mochila";
    if (d.elemento || d.amaldicoado || d.grupo === "paranormal" || d.grupo === "amaldicoado") return "ritual";
    var tem = {};
    (d.marcadores || []).forEach(function (k) { tem[k] = true; });
    var origem = String(item.origemCatalogoId || "");
    if (tem.granada) return "granada";
    if (tem.medicamento || (/^as2\.recurso\./.test(origem) && !tem.utensilio && !tem.acessorio) || /^consum/.test(U.chaveDeBusca(item.categoria || ""))) return "consumivel";
    return "item";
  }

  /* =================================================================
     O DESENHO
     ================================================================= */

  /* A marca de cada tom é forma E palavra; a cor só reforça. */
  var TONS = {
    restricao: { sinal: "▲", palavra: "Restrição: " },
    condicao: { sinal: "◇", palavra: "Depende: " },
    ativo: { sinal: "●", palavra: "Valendo: " },
  };

  function sinal(tom) {
    return el("span.oi-sinal", { "aria-hidden": "true", texto: TONS[tom].sinal });
  }

  function secao(titulo, conteudo, classe) {
    var filhos = [].concat(conteudo).filter(Boolean);
    if (!filhos.length) return null;
    return el("section.oi-secao" + (classe ? "." + classe : ""), {}, [el("h4.oi-secao__titulo", { texto: titulo })].concat(filhos));
  }

  function desenharAlerta(a) {
    var lista = a.lista && a.lista.length ? el("ul.oi-lista", {}, a.lista.map(function (x) { return el("li", { texto: x }); })) : null;
    return el("li.oi-alerta.oi-alerta--" + a.tom, {}, [
      sinal(a.tom),
      el("div.oi-alerta__corpo", {}, [
        el("strong.oi-alerta__titulo", {}, [el("span.so-leitor", { texto: TONS[a.tom].palavra }), a.titulo + (/[.:]$/.test(a.titulo) ? "" : lista ? ":" : ".")]),
        lista,
        a.texto ? el("span.oi-alerta__texto", { texto: " " + a.texto }) : null,
        a.aplicacao ? el("span.oi-alerta__aplicacao", {
          texto: a.aplicacao === "manual" ? " Aplique na mesa: a ficha não desconta sozinha." : " A ficha já conta isto.",
        }) : null,
      ]),
    ]);
  }

  /* A conta de um valor: o original, cada passo com a origem e o que
     vale. O número fica numa coluna estreita; o texto, com o resto. */
  function desenharConta(c) {
    var linha = function (texto, rotulo, origem, classe) {
      return el("div.oi-conta__linha" + (classe ? "." + classe : ""), {}, [
        el("span.oi-conta__valor", { texto: texto }),
        el("span.oi-conta__rotulo", {}, [rotulo, origem ? " " : null, origem ? el("span.oi-conta__origem", { texto: origem }) : null]),
      ]);
    };
    return el("div.oi-conta", {}, [c.base !== undefined ? linha(c.base, c.rotuloBase || "Original", "", "oi-conta__linha--base") : null]
      .concat(c.passos.map(function (p) { return linha(p.texto, p.rotulo, p.origem); }))
      .concat([linha(c.total, c.rotuloTotal || "Vale agora", "", "oi-conta__linha--total")]));
  }

  function desenharFatos(fatos) {
    if (!fatos.length) return null;
    return el("dl.oi-fatos", {}, fatos.map(function (f) {
      var dd = el("dd", {}, [f.valor, f.base ? el("span.oi-base", { texto: f.base }) : null, f.nota ? el("span.oi-base", { texto: f.nota }) : null]);
      var no = el("div.oi-fato", {}, [el("dt", { texto: f.rotulo }), dd]);
      if (f.elemento) marcarElemento(no, f.elemento);
      return no;
    }));
  }

  function marcarElemento(no, chave) {
    var EL = global.RAMAOrdemElementos;
    var hb = EL && EL.ehHomebrew(chave);
    no.classList.add("bib-elemento", "bib-elemento--" + (hb ? "homebrew" : chave));
    if (hb && EL.pintarFaixa) EL.pintarFaixa(no, chave);
    return no;
  }

  /* O custo é o que se procura no meio do texto: "2 PE" fica em destaque. */
  function comCusto(texto) {
    return String(texto).split(/(\d+ P[ED](?![A-Za-zÀ-ÿ]))/).map(function (parte, i) { return i % 2 ? el("strong", { texto: parte }) : parte; }).filter(Boolean);
  }

  /* Uma linha para quem é, uma para o que já entrou nos números e uma
     para o que se faz na mesa. Nada se diz duas vezes: a categoria fica
     no topo, e a soma dela em “De onde vêm os números”. */
  function desenharMod(x) {
    var natureza = [x.natureza + (x.nomeDoElemento ? " de " + x.nomeDoElemento : ""), x.prazo,
      x.categoria ? "categoria " + x.categoria : (x.daTrilha ? "da trilha: não muda a categoria" : "não muda a categoria"),
      x.transferidaDe ? "transferida de " + x.transferidaDe : "", x.fonte].filter(Boolean).join(" · ");
    var parte = function (tom, rotulo, filhos) {
      return el("p.oi-mod__parte.oi-mod__parte--" + tom, {}, [sinal(tom), el("span.oi-mod__rotulo", { texto: rotulo + " " })].concat(filhos));
    };
    var no = el("li.oi-mod", {}, [
      el("div.oi-mod__topo", {}, [el("strong.oi-mod__nome", { texto: x.nome }), el("span.oi-mod__natureza", { texto: natureza })]),
      x.naConta.length ? parte("ativo", "Já na conta:", [x.naConta.join(" · ") + "."]) : null,
      x.resto ? (x.naMesa ? parte("condicao", "Na mesa:", comCusto(x.resto)) : el("p.oi-mod__resumo", {}, comCusto(x.resto))) : null,
      x.informa ? el("p.oi-mod__informa", { texto: x.informa }) : null,
    ]);
    return x.elemento ? marcarElemento(no, x.elemento) : no;
  }

  /* Regras que valem para toda arma daquele tipo (js/ordem/itens.js,
     regrasGerais): estão certas, mas não são o que ESTA arma faz. */
  var REGRA_GERAL = /^\s*[•\-–]\s+(Arma ágil:|Arma automática:|Coronhada:|Contagem de munição|Até o dobro do alcance)/;

  /* A arma do catálogo separa o que é dela do resto (ambientação, regras
     gerais e fonte), que fica num recolhível. O texto escrito à mão
     continua inteiro à vista. */
  function descricaoDaArma(m) {
    if (!m.doCatalogo) return desenharDescricao(m);
    var dela = [], resto = [];
    String(m.descricao).replace(/\r\n?/g, "\n").split("\n").forEach(function (linha) {
      (/^\s*[•\-–]\s+/.test(linha) && !REGRA_GERAL.test(linha) ? dela : resto).push(linha);
    });
    var blocos = blocosDoTexto(resto.join("\n").replace(/\n{3,}/g, "\n\n"));
    return [
      dela.length ? secao("Regra desta arma", blocosDoTexto(dela.join("\n")), "oi-secao--texto") : null,
      blocos.length ? el("details.oi-mais.oi-mais--descricao", { dataset: { detalhe: "sobre:" + m.id } }, [
        el("summary", { texto: "Descrição e regras gerais" }), el("div.oi-mais__corpo.oi-secao--texto", {}, blocos)]) : null,
    ];
  }

  /* A descrição como ela foi escrita, com os parágrafos separados e as
     linhas de "•" em lista. A muito longa continua num recolhível. */
  function blocosDoTexto(bruto) {
    var texto = String(bruto || "").replace(/\r\n?/g, "\n").trim();
    var blocos = [];
    if (!texto) return blocos;
    texto.split(/\n{2,}/).forEach(function (par) {
      var lista = null, solto = [];
      var fechar = function () { if (solto.length) blocos.push(el(/^Fonte: /.test(solto[0]) ? "p.oi-fonte" : "p", { texto: solto.join("\n") })); solto = []; };
      par.split("\n").forEach(function (linha) {
        var topico = /^\s*[•\-–]\s+(.*)$/.exec(linha);
        if (!topico) { lista = null; solto.push(linha); return; }
        fechar();
        if (!lista) { lista = el("ul.oi-lista"); blocos.push(lista); }
        lista.appendChild(el("li", { texto: topico[1] }));
      });
      fechar();
    });
    return blocos;
  }

  function desenharDescricao(m) {
    var texto = String(m.descricao).trim();
    var blocos = blocosDoTexto(texto);
    if (!blocos.length) return null;
    if (texto.length <= DESCRICAO_LONGA || blocos.length < 3) return secao("Descrição", blocos, "oi-secao--texto");
    var ate = 0, soma = 0;
    while (ate < blocos.length - 1 && soma < DESCRICAO_LONGA * 0.6) soma += blocos[ate++].textContent.length;
    return secao("Descrição", blocos.slice(0, ate).concat([
      el("details.oi-mais", { dataset: { detalhe: "descricao:" + m.id } }, [el("summary", { texto: "Continuar lendo" }), el("div.oi-mais__corpo", {}, blocos.slice(ate))]),
    ]), "oi-secao--texto");
  }

  /* A carga e o registro que o topo do cartão NÃO diz. "Cat. II · 2
     espaços" já está lá em cima; aqui só o que explica ou corrige.
     `tudo` é o item sem mais nada a mostrar: o aberto nunca fica vazio. */
  function fatosDaCarga(m, tudo) {
    var c = m.carga;
    var base = function (agora, antes) { return agora !== antes ? "base " + I().rotuloEspacos(antes) : ""; };
    var porUnidade = base(c.unidade, c.unidadeBase) || (c.padrao ? "padrão do livro" : "");
    var ao = base(c.total, c.totalBase);
    return [
      tudo ? { rotulo: "Quantidade", valor: String(c.quantidade) } : null,
      tudo || porUnidade ? { rotulo: "Por unidade", valor: espacos(c.unidade), base: porUnidade } : null,
      tudo || (ao && c.quantidade > 1) ? { rotulo: "Ocupa ao todo", valor: espacos(c.total), base: ao } : null,
      tudo || !m.categoria.informada || m.categoria.foraDaConta
        ? { rotulo: "Categoria", valor: m.categoria.informada ? rotuloDaCategoria(m) : "Não informada", base: m.categoria.foraDaConta ? "fora dos limites" : "" } : null,
    ].filter(Boolean);
  }

  /* Todas as somas num lugar só: um clique mostra de onde vem cada valor. */
  function desenharContas(m) {
    var c = m.categoria, contas = m.conta.slice();
    if (m.defesa) contas.unshift(Object.assign({ titulo: "Defesa desta peça" }, m.defesa));
    if (c.passos.length) {
      contas.push({
        titulo: "Categoria", base: c.informada ? I().rotuloCategoria(c.base) : "—", rotuloBase: c.informada ? "Original" : "Não informada",
        passos: c.passos, total: rotuloDaCategoria(m), rotuloTotal: "Categoria efetiva",
      });
    }
    if (!contas.length && !m.carga.notas.length) return null;
    return el("details.oi-mais.oi-mais--conta", { dataset: { detalhe: "conta:" + m.id } }, [
      el("summary", { texto: "De onde vêm os números" }),
      el("div.oi-mais__corpo", {}, contas.map(function (x) { return el("div.oi-bloco", {}, [el("h5.oi-texto__titulo", { texto: x.titulo }), desenharConta(x)]); })
        .concat(m.carga.notas.length ? [el("div.oi-bloco", {}, [el("h5.oi-texto__titulo", { texto: "Espaços" }),
          el("ul.oi-lista", {}, m.carga.notas.map(function (n) { return el("li", { texto: n }); }))])] : [])),
    ]);
  }

  /* O que se lê com o item aberto: os avisos, o que ele faz e, ao lado,
     as características e as somas. O que já está no topo não volta. */
  function corpo(m) {
    var arma = m.tipo === "arma";
    var CARACTERISTICAS = ["Tipo", "Uso", "Empunhadura", "Proficiência", "Munição", "Disparos"];
    var noTopo = U.chaveDeBusca(m.linha + " · " + m.nome);
    var repetido = function (f) { return !f.elemento && ["Tipo", "Uso", "Empunhadura", "Classificação", "Grupo"].indexOf(f.rotulo) >= 0 && noTopo.indexOf(U.chaveDeBusca(f.valor)) >= 0; };
    var registro = m.fatos.filter(function (f) { return f.rotulo === "Classificação" || f.rotulo === "Grupo"; });
    var tecnicos = m.fatos.filter(function (f) { return CARACTERISTICAS.indexOf(f.rotulo) >= 0 && !repetido(f); })
      .sort(function (a, b) { return CARACTERISTICAS.indexOf(a.rotulo) - CARACTERISTICAS.indexOf(b.rotulo); });
    var outros = m.fatos.filter(function (f) { return CARACTERISTICAS.indexOf(f.rotulo) < 0 && registro.indexOf(f) < 0; });
    var props = m.textos.filter(function (t) { return t.propriedades; })[0];
    var textos = m.textos.filter(function (t) { return !t.propriedades; });

    var caracteristicas = secao("Características", [
      desenharFatos(tecnicos.concat(outros)),
      props ? el("ul.oi-lista", {}, props.linhas.map(function (l) { return el("li", { texto: l }); })) : null,
    ].filter(Boolean));
    var observacoes = textos.length ? secao("Observações", el("div.oi-textos", {}, textos.map(function (t) {
      return el("div.oi-texto", {}, [el("h5.oi-texto__titulo", { texto: t.titulo })].concat(t.linhas.map(function (l) { return el("p", { texto: l }); })));
    }))) : null;
    var mods = m.mods.length ? secao("Modificações e maldições", el("ul.oi-mods", {}, m.mods.map(desenharMod))) : null;
    var fonteRepetida = m.fonte && m.descricao.indexOf("Fonte: " + m.fonte) >= 0;
    var fonte = m.fonte && !fonteRepetida ? el("p.oi-fonte", { texto: "Fonte: " + m.fonte + "." }) : null;

    var frente = (arma ? [mods].concat(descricaoDaArma(m), [observacoes]) : [desenharDescricao(m), observacoes, mods]).concat([fonte]).filter(Boolean);
    var contas = desenharContas(m);
    /* A classificação que o tipo já diz (Armas, numa arma) não conta. */
    var tudo = !frente.length && !caracteristicas && !m.alertas.length;
    var fatosDoRegistro = fatosDaCarga(m, tudo).concat(tudo ? registro : registro.filter(function (f) { return !repetido(f) && !redundante(f, m); }));
    var lado = [caracteristicas, secao("Carga e registro", desenharFatos(fatosDoRegistro)), contas].filter(Boolean);
    return [
      m.alertas.length ? el("ul.oi-alertas.oi-corpo__alertas", {}, m.alertas.map(desenharAlerta)) : null,
      frente.length ? el("div.oi-corpo__frente", {}, frente) : null,
      lado.length ? el("div.oi-corpo__lado", {}, lado) : null,
    ];
  }

  /* "Armas" numa arma, "Proteções" numa proteção e o grupo que o tipo do
     item já implica: a linha de tipo diz melhor. */
  function redundante(f, m) {
    var v = U.chaveDeBusca(f.valor);
    if (m.tipo === "arma") return /^armas?$/.test(v);
    if (m.tipo === "armadura") return /^protec(ao|oes)$/.test(v);
    return f.rotulo === "Classificação" && /^(geral|municao|municoes)$/.test(v);
  }

  /* ---------- as leituras e os botões ---------- */

  function desenharLeituras(ctx, item, m, jogando) {
    if (!m.leituras.length) return null;
    var fazer = {
      ataque: function () { S().atacar(ctx, item); },
      dano: function () { S().rolarDano(ctx, item, false); },
      danoAlternativo: function () { S().rolarDano(ctx, item, false, true); },
    };
    return el("div.oi-leituras", { class: "oi-leituras--" + m.tipo }, m.leituras.map(function (l) {
      var dentro = [
        el("span.oi-leitura__rotulo", {}, [l.rotulo, l.acao && jogando ? UI.simbolo("dado", 12) : null]),
        el("span.oi-leitura__valor", { texto: l.valor }),
        l.nota ? el("span.oi-leitura__nota", { texto: l.nota }) : null,
        l.base ? el("span.oi-leitura__nota.oi-leitura__nota--base", {}, semPartirFaixa(l.base)) : null,
      ];
      var classe = "oi-leitura--" + l.chave + (l.apagada ? " oi-leitura--apagada" : "") + (l.estado ? " oi-leitura--" + l.estado : "");
      if (!l.acao || !jogando) return el("div.oi-leitura", { class: classe }, dentro);
      return el("button.oi-leitura.oi-leitura--acao", {
        type: "button", class: classe, disabled: !fazer[l.acao], "aria-label": l.rotuloDaAcao,
        title: fazer[l.acao] ? (l.acao === "ataque" ? "Rolar o ataque" : "Rolar o dano") : "Configure o dano no modo edição",
        onclick: fazer[l.acao],
      }, dentro);
    }));
  }

  /* As ações de jogo: usar a proteção, o que os módulos marcam com
     `jogo` e as ações do Modelo Universal. Administrar fica no menu. */
  function desenharAcoes(ctx, item, m, opcoes, jogando) {
    var botoes = [];
    if (item.tipo === "armadura") {
      var superada = m.estado === "superada";
      var naGrade = R().gradeLigada(ctx.ficha.ordem);
      var usar = function (rotulo, valor) {
        botoes.push(el("button.r-botao.r-botao--mini.oi-acao", {
          type: "button", texto: rotulo, "aria-label": rotulo + " " + item.nome,
          onclick: function () { S().definirProtecaoEmUso(ctx, item, valor); },
        }));
      };
      /* A superada está marcada em uso: dá para trocar por ela ou tirá-la.
         Na grade ela já está vestida, e trocar é mexer na outra. */
      if (!m.emUso && !(superada && naGrade)) usar(superada ? "Trocar por esta" : "Usar", true);
      if (m.emUso || superada) usar("Tirar de uso", false);
    }
    if (jogando && (!ctx.podeEditar || ctx.podeEditar())) {
      (opcoes || []).forEach(function (op) {
        if (!op || !op.jogo) return;
        botoes.push(el("button.r-botao.r-botao--mini.oi-acao", {
          type: "button", texto: op.jogo, title: op.rotulo, "aria-label": op.jogo + " · " + item.nome + ": " + op.rotulo,
          onclick: op.aoClicar,
        }));
      });
    }
    var HF = global.RAMAHomebrewFicha;
    var universais = HF && item.universal && jogando ? HF.acoesDoItem(ctx, item) : null;
    if (!botoes.length && !universais) return null;
    return el("div.oi-acoes", { role: "group", "aria-label": "Ações de " + (item.nome || "item") }, botoes.concat([universais]));
  }

  function desenharMarcas(m) {
    var marcas = m.alertas.filter(function (a) { return a.curto; });
    if (!marcas.length) return null;
    return el("span.oi-marcas", {}, marcas.map(function (a) {
      return el("span.oi-marca.oi-marca--" + a.tom, {}, [sinal(a.tom), el("span", { texto: a.curto })]);
    }));
  }

  function resumoDeCarga(m) {
    var c = m.carga;
    return espacos(c.total) + (c.quantidade > 1 ? " (" + I().rotuloEspacos(c.unidade) + " cada)" : "");
  }

  /* Sem imagem, o desenho do tipo (js/ui.js). A faixa do elemento é a do
     item ou a da primeira maldição dele. */
  function iconeDe(item, m, imagem) {
    if (imagem) return imagem;
    var no = el("span.oi-tipo", { "aria-hidden": "true", dataset: { visual: m.visual } }, [UI.simbolo(m.visual, 20)]);
    var elemento = m.elemento || (m.mods.filter(function (x) { return x.elemento; })[0] || {}).elemento;
    return elemento ? marcarElemento(no, elemento) : no;
  }

  /* A identificação corre numa linha só enquanto cabe: o nome, o que é, o
     registro e o que pesa na decisão. */
  function cabeca(m, item, comNome) {
    return el("span.oi-cabeca", {}, [
      comNome ? el("span.recolhivel__titulo", {}, [m.nome, m.quantidade > 1 ? el("span.oi-quantidade", { texto: " ×" + m.quantidade }) : null])
        : (m.quantidade > 1 ? el("span.oi-quantidade", { texto: "×" + m.quantidade }) : null),
      el("span.oi-apoio", {}, [
        UI.etiquetaColorida(item.etiqueta),
        m.linha ? el("span.oi-linha-tipo", { texto: m.linha }) : null,
        m.lugar ? el("span.oi-lugar", { texto: m.lugar }) : null,
        desenharMarcas(m),
      ]),
      el("span.oi-registro", {}, [el("span", { texto: "Cat. " + rotuloDaCategoria(m) }), " · ", el("span", { texto: resumoDeCarga(m) })]),
    ]);
  }

  /* extras: { efetivos, opcoes, icone, alca } */
  function cartao(ctx, item, extras) {
    var x = extras || {};
    var m = modelo(ctx, item, x.efetivos);
    var jogando = !ctx.emEdicao();
    var idCorpo = "item-corpo-" + item.id;

    var resumo = el("summary.recolhivel__topo.oi-topo", { "aria-controls": idCorpo }, [
      x.alca ? el("span.recolhivel__alca", { onclick: function (ev) { ev.preventDefault(); ev.stopPropagation(); } }, [x.alca]) : null,
      el("span.recolhivel__seta", { "aria-hidden": "true" }),
      iconeDe(item, m, x.icone),
      cabeca(m, item, true),
    ]);
    resumo.setAttribute("aria-expanded", "false");
    /* O corpo fica FORA do <details>, depois das ações: aberto, o item
       não empurra Ataque e Dano para baixo do texto. O CSS mostra o corpo
       pelo [open] do vizinho — sem script no meio do caminho. */
    var gaveta = el("details.recolhivel.oi-gaveta", { dataset: { detalhe: "item:" + item.id } }, [resumo]);
    gaveta.addEventListener("toggle", function () { resumo.setAttribute("aria-expanded", String(gaveta.open)); });

    var leituras = desenharLeituras(ctx, item, m, jogando);
    var acoes = desenharAcoes(ctx, item, m, x.opcoes, jogando);
    var jogo = leituras || acoes ? el("div.oi-jogo", {
      /* O que não é botão também abre e fecha o item. */
      onclick: function (ev) { if (!ev.target.closest("button")) gaveta.open = !gaveta.open; },
    }, [leituras, acoes]) : null;

    return el("div.oi-item", { class: ["oi-item--" + item.tipo, m.emUso ? "oi-item--em-uso" : "", item.tipo === "arma" || m.alertas.some(function (a) { return a.curto; }) ? "oi-item--com-apoio" : "", acoes && !leituras && acoes.children.length === 1 ? "oi-item--uma-acao" : ""].join(" ").trim(), dataset: { itemId: item.id } }, [
      gaveta,
      jogo,
      el("div.oi-menu", {}, [UI.menu(x.opcoes || [], { rotulo: "Opções de " + item.nome, icone: "tresPontos" })]),
      el("div.oi-corpo", { id: idCorpo }, corpo(m)),
    ]);
  }

  /* =================================================================
     A CONSULTA — o mesmo item, numa janela
     -----------------------------------------------------------------
     A grade mostra peças, não cartões. Consultar abre o item com as
     mesmas leituras, ações e textos. Uma ação que muda a ficha refaz a
     janela; se o item saiu do inventário, ela fecha.

     `montar(ctx, item)` devolve { opcoes, icone } — os mesmos da lista.
     ================================================================= */

  function consultar(ctx, item, montar) {
    var id = item.id;
    var caixa = el("div.oi-consulta");
    var janela = null;

    function atual() { return (ctx.ficha.inventario.itens || []).filter(function (i) { return i.id === id; })[0] || null; }

    var dentro = Object.create(ctx);
    ["redesenhar", "atualizar"].forEach(function (nome) {
      if (typeof ctx[nome] !== "function") return;
      dentro[nome] = function () { var r = ctx[nome].apply(ctx, arguments); pintar(); return r; };
    });

    function pintar() {
      var it = atual();
      if (!it) { if (janela) janela.fechar(); return; }
      var foco = document.activeElement && caixa.contains(document.activeElement) ? document.activeElement.getAttribute("aria-label") : null;
      var abertos = {};
      U.$$("details", caixa).forEach(function (d) { abertos[d.dataset.detalhe] = d.open; });
      var m = modelo(dentro, it, null);
      var x = montar ? montar(dentro, it) : {};
      var jogando = !ctx.emEdicao();
      U.trocar(caixa, [el("div.oi-item.oi-item--consulta", { class: ["oi-item--" + it.tipo, m.emUso ? "oi-item--em-uso" : ""].join(" ").trim() }, [
        el("div.oi-topo", {}, [iconeDe(it, m, x.icone), cabeca(m, it, false)]),
        el("div.oi-jogo", {}, [desenharLeituras(dentro, it, m, jogando), desenharAcoes(dentro, it, m, x.opcoes, jogando)]),
        x.opcoes ? el("div.oi-menu", {}, [UI.menu(x.opcoes, { rotulo: "Opções de " + it.nome, icone: "tresPontos" })]) : null,
        el("div.oi-corpo", {}, corpo(m)),
      ])]);
      U.$$("details", caixa).forEach(function (d) { if (abertos[d.dataset.detalhe]) d.open = true; });
      if (foco) U.$$("button", caixa).some(function (b) { if (b.getAttribute("aria-label") !== foco) return false; b.focus({ preventScroll: true }); return true; });
    }

    pintar();
    janela = UI.modal({ titulo: item.nome || "Item", classe: "oi-janela", largo: true, fundoFecha: true, conteudo: caixa, botoes: [{ rotulo: "Fechar" }] });
    return janela;
  }

  global.RAMAFichaItemOrdem = { modelo: modelo, cartao: cartao, consultar: consultar };
})(window);
