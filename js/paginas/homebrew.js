/* =====================================================================
   R.A.M.A. — Homebrew
   ---------------------------------------------------------------------
   A biblioteca do agente: itens, armas, armaduras e mochilas criados à
   mão, guardados uma vez e reaproveitados em qualquer ficha.

   A relação com o inventário é de MODELO e CÓPIA, nunca de vínculo
   vivo. Trazer algo daqui para uma ficha cria um item novo, com id
   próprio, que só guarda de onde veio. Assim ajustar o dano da espada
   na biblioteca não muda, semanas depois, a espada de um personagem
   que já estava em jogo.

   Quem mostra e organiza (pastas, lista, grade, favoritos, as quatro
   áreas) é js/homebrew-biblioteca.js. Aqui ficam as coisas que só esta
   página sabe: como se diz e se procura uma criação, os editores, a
   consulta, a cópia, a exportação e a importação.

   A LISTA TRAZ VERSÕES LEVES (js/homebrew-leve.js). Abrir, editar,
   duplicar e exportar pedem a criação inteira nessa hora, em
   `comConteudo` — é assim que a de outra conta só abre enquanto for
   pública, e que ninguém edita uma versão velha.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;
  var UI = global.RAMAUI;
  var F = global.RAMAFicha;
  var V = global.RAMAValidacao;
  var D = global.RAMADados;
  var el = U.el;
  function RT() { return global.RAMAOrdemRituais || null; }

  var B = null;   // a biblioteca (js/homebrew-biblioteca.js)

  /* v9.7: os filtros agrupam como o + Criar — Item reúne arma, armadura,
     mochila e os itens de cada sistema; Habilidade reúne os rituais (que
     também têm o filtro próprio). Os tipos gravados não mudam. */
  var TIPOS = [
    { chave: "", rotulo: "Tudo" },
    { chave: "g:item", rotulo: "Itens" },
    { chave: "g:habilidade", rotulo: "Habilidades" },
    { chave: "p:poder", rotulo: "Poderes" },
    { chave: "s:ritual", rotulo: "Rituais" },
    { chave: "g:criatura", rotulo: "Criaturas" },
  ];
  /* Os tipos estruturais (elemento, classe, origem…) ganham um filtro cada,
     que só aparece quando a biblioteca tem algum. "Poderes" junta os
     subtipos de poder (o de T20, o paranormal e o de classe de Ordem). */
  var SUBTIPOS_DE_PODER = ["poder", "poderParanormal", "poderClasse"];
  var PLURAIS = {
    elemento: "Elementos", classe: "Classes", origem: "Origens", trilha: "Trilhas", raca: "Raças", divindade: "Divindades",
    ocupacao: "Ocupações", descritor: "Descritores", arquetipo: "Arquétipos", estilo: "Estilos", papel: "Papéis",
    motivacao: "Motivações", mazela: "Mazelas", fardo: "Fardos", cla: "Clãs", predador: "Predadores", disciplina: "Disciplinas",
    vantagem: "Vantagens", perfil: "Perfis", vocacao: "Vocações", conhecimento: "Fichas de Conhecimento", assassino: "Assassinos", ameaca: "Ameaças",
    apavoro: "Apavoros", pokepraga: "PokéPragas", receita: "Receitas", progressao: "Modelos de progressão",
    defeito: "Defeitos", estado: "Estados", acao: "Ações",
  };
  function tiposDoFiltro(lista) {
    var estruturais = [];
    lista.forEach(function (r) {
      var f = fichaDaBusca(r);
      if (f.grupo === "estrutural" && estruturais.indexOf(f.subtipo) < 0) estruturais.push(f.subtipo);
    });
    estruturais.sort(function (a, b) { return (PLURAIS[a] || a).localeCompare(PLURAIS[b] || b, "pt-BR"); });
    return TIPOS.concat(estruturais.map(function (st) { return { chave: "e:" + st, rotulo: PLURAIS[st] || (st.charAt(0).toUpperCase() + st.slice(1)) }; }));
  }
  function AD() { return global.RAMAHomebrewAdaptadores || null; }
  /* O que os filtros perguntam de um registro, montado uma vez por carga:
     numa biblioteca de centenas, digitar não refaz o resumo de cada ficha
     de criatura. */
  function guardaDeFichas() { return typeof WeakMap === "undefined" ? null : new WeakMap(); }
  var fichas = guardaDeFichas();
  function fichaDaBusca(r) {
    var f = fichas && fichas.get(r);
    if (f) return f;
    var A = AD();
    f = { sistema: A ? A.sistemaDe(r) : "universal", grupo: A ? A.grupoDe(r) : r.tipo, subtipo: A ? A.subtipoDe(r) : r.tipo, texto: null };
    if (fichas) fichas.set(r, f);
    return f;
  }
  function textoDaBusca(r) {
    var f = fichaDaBusca(r);
    if (f.texto === null) f.texto = U.chaveDeBusca(r.nome + " " + (r.descricao || "") + " " + (r.autor || "") + " " + rotuloDe(r) + " " + resumoDe(r) + " " + nomeDoSistema(f.sistema));
    return f.texto;
  }
  function casaFiltro(r, chave) {
    if (!chave) return true;
    var f = fichaDaBusca(r), resto = chave.slice(2);
    if (!AD()) return r.tipo === resto;
    if (chave === "s:ritual") return f.subtipo === "ritual";
    if (chave === "p:poder") return f.grupo === "habilidade" && SUBTIPOS_DE_PODER.indexOf(f.subtipo) >= 0;
    if (chave.indexOf("e:") === 0) return f.grupo === "estrutural" && f.subtipo === resto;
    return f.grupo === resto;
  }
  function sistemaDoRegistro(r) { return fichaDaBusca(r).sistema; }
  function nomeDoSistema(id) { var s = global.RAMASistemas.lista().filter(function (x) { return x.id === id; })[0]; return s ? s.nome : id; }

  function PK() { return global.RAMAHomebrewPacotes || null; }
  function OH() { return global.RAMAOrdemHomebrew || null; }
  /* As classes, trilhas e poderes de Ordem, inteiros: quem vai criar ou
     editar pode precisar deles; quem só organiza, não. */
  function prepararOrdem() { if (OH()) OH().carregarBiblioteca(); }
  function aspas(t) { return "“" + t + "”"; }
  function chaveDe(r) { var A = global.RAMAArvoreHomebrew; return r.meu === false ? A.doFavorito(r.id) : A.daCriacao(r.id); }

  global.RAMAApp.iniciar("homebrew", async function () {
    /* v9.8: os elementos Homebrew de Ordem entram nos seletores (ritual,
       criatura, item) e nos resumos da lista, sem esperar. */
    if (OH()) OH().carregarElementos().then(function (l) { if (l.length) { fichas = guardaDeFichas(); B.redesenhar(); } });
    var painel = U.$("#painel-homebrew");
    B = global.RAMABibliotecaHomebrew.criar({
      painel: function () { return painel; },
      conta: function () {
        var a = global.RAMAAuth && global.RAMAAuth.agente ? global.RAMAAuth.agente() : null;
        return a ? String(a.id || a.usuario || "") : "";
      },
      textos: {
        casaBusca: function (r, chave) { return !chave || textoDaBusca(r).indexOf(chave) >= 0; },
        casaTipo: casaFiltro, tipos: tiposDoFiltro,
        sistemaDe: sistemaDoRegistro, nomeDoSistema: nomeDoSistema, sistemas: function () { return global.RAMASistemas.lista(); },
        rotulo: rotuloDe, resumo: resumoDaLinha, previas: previasDaPasta, previa: miniaturaDaPasta, miniatura: miniatura,
      },
      fazer: {
        criar: escolherTipo, importar: importar, consultar: function (r) { consultar(r); },
        editar: function (r) { prepararOrdem(); comConteudo(r, "abertura", function (x) { editar(x); }); }, duplicar: duplicar, exportar: function (r) { comConteudo(r, "exportação", exportar); },
      },
      perdeu: function (ids) { consultas.slice().forEach(function (x) { if (ids.indexOf(x.id) >= 0) x.fecharConteudo(); }); },
      /* v6.6: o catálogo oficial mora na página Criaturas (consultar e
         copiar para cá). Aqui ficam só as criações. */
      catalogo: { href: U.url("catalogo/?sistema=ordem&categoria=criaturas"), rotulo: "Catálogo oficial" },
      pacotes: PK() ? {
        total: PK().total, acoes: PK().acoesDoCabecalho,
        painel: function () { return PK().painel({ aoMudar: B.atualizarCabecalho, irParaMinhas: function (ids) { irPara("meus", ids); } }); },
      } : null,
    });
    /* Link direto de um pacote (?pacote=id): abre a aba Pacotes e o pacote,
       se esta conta o alcança. O código NUNCA vem pelo endereço.
       ?mostrar=id: a criação que o Perfil acabou de importar. */
    var link = PK() && U.parametro("pacote"), novo = U.parametro("mostrar");
    await B.iniciar({ area: link ? "pacotes" : novo ? "meus" : "" });
    if (link) PK().abrirPorLink(link);
    if (novo) B.mostrar([novo]);
  });

  function irPara(area, ids) { return ids && ids.length ? B.mostrar(ids) : B.trocarArea(area); }

  /* A criação inteira, na hora de usar: `fn(registro)` só roda com ela. */
  var semLer = {};   // "chave|para quê" → o aviso da última leitura que falhou
  async function comConteudo(registro, oque, fn, aviso) {
    if (!registro.leve) return fn(registro);
    var k = chaveDe(registro), o = k + "|" + oque, antes = semLer[o];
    /* O botão de um aviso de antes: já se leu, ou se pediu de novo, depois. */
    if (aviso && aviso !== antes) return;
    delete semLer[o];
    if (antes && antes.fechar) antes.fechar();
    B.ocupar(k, "Abrindo…");
    var r = await B.acervo.conteudo(registro);
    B.ocupar(k, "");
    if (r.ok) return fn(r.dados);
    if (r.erro === "nao_encontrado") UI.avisoAtencao(semAcesso(registro));
    else {
      var este = semLer[o] = {};
      este.fechar = UI.avisoDeFalha(r, oque, { tentarDeNovo: function () { comConteudo(registro, oque, fn, este); } });
    }
  }
  /* A de outra conta que saiu do ar não é citada pelo nome. */
  function semAcesso(r) {
    return r.meu === false ? "Esta criação não está mais disponível: quem a criou a tornou privada ou a excluiu." : aspas(r.nome) + " não está mais na sua biblioteca: ela pode ter sido excluída em outra aba.";
  }

  /* =================================================================
     A CRIAÇÃO NOVA — onde ela entrou, e como achá-la
     ================================================================= */

  /* Criar com uma pasta aberta põe nela. O destino { id, nome } é o de
     quando o + Criar foi aberto e vai COM o editor até a gravação: outro
     editor, aberto antes de este terminar, leva o dele. */
  function comoDestino(id) {
    var p = id ? B.G.pasta(id) : null;
    return p ? { id: p.id, nome: p.nome } : null;
  }

  /* Depois de gravar um registro NOVO. `id` é o que o servidor devolveu a
     ESTA gravação: nunca se deduz pela diferença entre duas listas, porque
     outra aba pode ter criado algo no meio.

     A pasta foi no próprio pedido de criar. Uma RETOMADA (o registro já
     existia: a resposta de antes se perdeu) nunca move nada, porque alguém
     pode tê-lo organizado desde então. */
  async function aoCriar(id, destino, gravacao) {
    var r = (gravacao && gravacao.resposta) || {};
    var ida = !id || !destino ? null
      : r.repetida ? { como: "retomada" }
      : r.pasta && r.pasta.pastaId === destino.id ? { como: "guardada" }
      : { como: "recusada", resposta: { ok: false, erro: (r.pasta || {}).erro || "acao_desconhecida" } };
    if (r.editada) UI.avisoAtencao("Esta criação já tinha sido salva e foi editada em outra sessão. A edição de lá foi mantida.", { duracao: 12000 });
    var leu = await B.reler();
    relatar(id, destino, ida, leu, false);
  }

  /* O que dizer de uma criação salva. O lugar só é citado quando a lista
     foi lida depois (`leu`) ou o servidor confirmou a pasta. Nada aqui
     grava conteúdo. `pedida`: a pessoa mandou conferir, e quer a resposta
     mesmo quando está tudo certo. */
  function relatar(id, destino, ida, leu, pedida) {
    var temPastas = B.G.disponivel();
    if (!id) {
      UI.avisoAtencao("A criação foi salva, mas o servidor não disse qual é ela. Procure-a pelo nome" + (temPastas ? " em “Sem pasta”." : " na lista."),
        { acao: temPastas ? { rotulo: "Ver “Sem pasta”", aoClicar: function () { B.ir(B.SOLTAS); } } : null, duracao: 15000 });
      return;
    }
    var chave = global.RAMAArvoreHomebrew.daCriacao(id), r = leu ? B.acervo.registro(chave) : null, como = ida ? ida.como : "";
    if (!leu) {
      UI.avisoAtencao(como === "guardada" ? "A criação foi salva em " + aspas(destino.nome) + ", mas a lista não atualizou."
        : como === "recusada" ? "A criação foi salva, mas não foi para " + aspas(destino.nome) + ": " + motivo(ida) + "."
        : "A criação foi salva, mas a lista não atualizou.",
        { acao: { rotulo: "Conferir de novo", aoClicar: function () { conferir(id, destino, ida); } }, duracao: 20000 });
      return;
    }
    if (!r) { UI.avisoAtencao("A criação foi salva, mas não está mais na biblioteca: ela pode ter sido excluída em outra aba."); return; }

    var lugar = B.G.lugarDe(chave);
    if (!destino || lugar === destino.id || (como === "guardada" && temPastas)) {
      if (pedida && temPastas) B.feito(aspas(r.nome) + " está em " + aspas(B.nomeDoLugar(lugar)) + ".");
      if (B.area() === "meus") B.apontar([id], pedida); else B.mostrar([id]);
      return;
    }
    if (!temPastas) {
      UI.avisoAtencao(aspas(r.nome) + (como === "recusada" ? " foi salva, mas não foi para " + aspas(destino.nome) + ": " + motivo(ida) + "." : " foi salva" + (como === "guardada" ? " em " + aspas(destino.nome) : "") + ", mas as pastas não carregaram agora."));
      B.apontar([id], true);
      return;
    }
    var existe = !!B.G.pasta(destino.id);
    UI.avisoAtencao(como === "retomada"
      ? aspas(r.nome) + " já tinha sido salva e está em " + aspas(B.nomeDoLugar(lugar)) + ". O lugar dela não foi mudado."
      : !existe
      ? aspas(r.nome) + " foi salva. A pasta " + aspas(destino.nome) + " não existe mais, e a criação está em " + aspas(B.nomeDoLugar(lugar)) + "."
      : aspas(r.nome) + " foi salva, mas está em " + aspas(B.nomeDoLugar(lugar)) + ": " + motivo(ida) + ".",
      { acao: existe ? { rotulo: "Mover para " + aspas(destino.nome), aoClicar: function () { B.mover([chave], destino.id); } }
        : { rotulo: "Mostrar", aoClicar: function () { B.mostrar([id]); } }, duracao: 15000 });
    B.apontar([id], true);
  }
  function motivo(ida) { return global.RAMADialogosHomebrew.frase(ida.resposta); }
  /* Só lê: quem decide mover de novo é a pessoa. */
  async function conferir(id, destino, ida) {
    var leu = await B.reler();
    relatar(id, destino, ida, leu, true);
  }
  /* ", em “Armas”", quando se sabe. */
  function ondeFicou(id) {
    var k = global.RAMAArvoreHomebrew.daCriacao(id);
    return id && B.G.disponivel() && B.acervo.registro(k) ? " em " + aspas(B.nomeDoLugar(B.G.lugarDe(k))) : "";
  }

  /* =================================================================
     COMO UMA CRIAÇÃO APARECE
     -----------------------------------------------------------------
     A miniatura, o símbolo do tipo e um resumo que serve para escolher
     (dano e crítico, Defesa, elemento e círculo, a estatística principal).
     A descrição longa e o código do registro ficam na consulta.
     ================================================================= */

  /* Uma amostra variada: primeiro o que tem imagem, um de cada tipo e
     sistema; depois outras imagens; e só então os símbolos, sem repetir —
     doze armas sem imagem são uma espada, não quatro. */
  function previasDaPasta(lista, n) {
    var saida = [], vistos = {}, dentro = {};
    function por(teste, chave) {
      for (var i = 0; i < lista.length && saida.length < n; i++) {
        var r = lista[i], k = chave && chave(r);
        if (dentro[r.id] || !teste(r) || (k && vistos[k])) continue;
        if (k) vistos[k] = true;
        dentro[r.id] = true;
        saida.push(r);
      }
    }
    var variedade = function (r) { return "i:" + sistemaDoRegistro(r) + ":" + categoria(r); };
    por(temImagem, variedade);
    por(temImagem);
    por(function (r) { return !temImagem(r); }, function (r) { return "s:" + categoria(r); });
    return saida;
  }
  function temImagem(r) {
    if (B.acervo.temImagem(r)) return true;
    var f = fichaDaBusca(r);
    if (f.simbolo === undefined) f.simbolo = !!simboloDoRitual(r);
    return f.simbolo;
  }
  function simboloDoRitual(r) { return r.tipo === "ritual" && RT() && RT().simbolo ? RT().simbolo(r) : null; }

  /* O símbolo do que a criação é, para quem não tem imagem. */
  function categoria(r) {
    var f = fichaDaBusca(r);
    if (f.grupo === "criatura") return "criatura";
    if (f.grupo === "estrutural") return "estrutura";
    if (f.grupo === "habilidade") return /ritual|magia|disciplina/.test(f.subtipo) ? "ritual" : "habilidade";
    if (r.tipo === "arma" || /arma/.test(f.subtipo) && !/armadura/.test(f.subtipo)) return "arma";
    if (r.tipo === "armadura" || /protecao|armadura|escudo/.test(f.subtipo)) return "protecao";
    if (r.tipo === "mochila" || /mochila|recipiente/.test(f.subtipo)) return "mochila";
    return "item";
  }

  /* A imagem da criação, pedida só quando a linha aparece e só de quem tem
     (o servidor diz quais; se não disse, o lote de sempre descobre); sem
     ela, o símbolo do ritual ou o do tipo. */
  function miniatura(r) {
    var HI = global.RAMAHomebrewImagem;
    var reserva = simboloDoRitual(r) || el("span.hbb-tipo", { "aria-hidden": "true", dataset: { categoria: categoria(r) } }, [UI.simbolo(categoria(r), 22)]);
    return (HI && r.id && B.acervo.temImagem(r) !== false && HI.miniatura(r, { reserva: reserva })) || reserva;
  }
  function miniaturaDaPasta(r) { return el("span.pasta-icone__mini.hb-previa", { dataset: { categoria: categoria(r) } }, [miniatura(r)]); }

  function resumoDe(r) {
    if (r.modelo && AD()) return AD().resumo(r);
    var p = [];
    if (r.tipo === "arma") {
      p.push("Dano " + (r.dano || "—") + (r.danoExtra ? "+" + r.danoExtra : ""));
      p.push("Crítico " + (r.critico ? r.critico + "/x" + (r.multiplicador || 2) : "—"));
    } else if (r.tipo === "armadura") {
      p.push("Defesa " + U.inteiro(r.defesa, 0));
    } else if (r.tipo === "mochila") {
      p.push("Reduz " + U.peso(r.reducaoPeso) + " de peso");
    } else if (r.tipo === "item") {
      p.push("Peso " + U.peso(r.peso));
    } else if (r.tipo === "ritual") {
      if (r.elemento) p.push(String(r.elemento).replace(/^./, function (c) { return c.toUpperCase(); }));
      /* v9.8: sem o texto, os elementos de Ordem (oficiais e Homebrew) pelo nome. */
      else if (r.ordem && (r.ordem.elemento || (r.ordem.elementos || []).length) && RT() && RT().nomeDoElemento) {
        var ks = r.ordem.todosOsElementos && (r.ordem.elementos || []).length ? r.ordem.elementos : [r.ordem.elemento];
        p.push(ks.map(function (k) { return RT().nomeDoElemento(k); }).join(" e "));
      }
      if (r.circulo) p.push(/^\d+$/.test(String(r.circulo)) ? r.circulo + "º círculo" : String(r.circulo));
      if (r.execucao) p.push(r.execucao);
    } else if (r.tipo === "habilidade") {
      if (r.origem) p.push(r.origem);
    } else if (r.tipo === "criatura") {
      p = p.concat(resumoDaCriatura(r));
    }
    return p.filter(Boolean).join(" · ");
  }

  function resumoDaCriatura(r) {
    var CR = global.RAMACriaturas;
    var p = [];
    try {
      var c = CR.normalizar(r);
      var sis = CR.sistemaDe(c);
      p.push(CR.NOMES_DOS_SISTEMAS[sis] || "Universal");
      if (sis === "oblivio" && c.oblivio) { p.push("Grau " + c.oblivio.grau); p.push("Dano " + c.oblivio.dano); }
      else if (sis === "vampiro" && c.vampiro) { if (c.vampiro.vitalidade) p.push("Vitalidade " + c.vampiro.vitalidade); }
      else if (sis === "goblins" && c.goblins) p.push("Vitalidade " + c.goblins.vitalidade);
      else if (sis === "tormenta20" && c.tormenta20) p.push("ND " + c.tormenta20.nd + " · PV " + c.tormenta20.pv);
      else if (sis === "ordem2" && c.ordem2) p.push(global.RAMAFichasNativas ? global.RAMAFichasNativas.linhaOrdem2(c.ordem2) : "Ordem II");
      else if (sis === "hda" && c.hda) p.push(global.RAMAFichasNativas ? global.RAMAFichasNativas.linhaHda(c.hda) : "Hora de Aventura");
      else {
        var s = CR.resumo(c);
        if (typeof s.vd === "number") p.push("VD " + s.vd); else if (s.nivel) p.push(s.nivel);
        if (s.pv) p.push(s.pv + " PV");
      }
    } catch (e) { /* criatura estranha: só o nome */ }
    return p;
  }

  /* O resumo não repete o que a linha do tipo já diz ("Arma · Ordem
     Paranormal" seguido de "Arma", ou o sistema da criatura de novo). */
  function semRepetir(resumo, ditos) {
    var vistos = ditos.map(function (x) { return U.chaveDeBusca(x); });
    return String(resumo || "").split(" · ").filter(function (p) { return p && vistos.indexOf(U.chaveDeBusca(p)) < 0; }).join(" · ");
  }
  function resumoDaLinha(r) {
    var s = sistemaDoRegistro(r);
    return semRepetir(resumoDe(r), [rotuloDe(r), s !== "universal" || r.modelo ? nomeDoSistema(s) : ""]);
  }

  /* =================================================================
     A CONSULTA
     -----------------------------------------------------------------
     A criatura pela ficha inteira (o painel de sempre); o resto com os
     detalhes, a descrição longa e o código do registro. A janela abre já,
     e o conteúdo entra nela quando chega.
     ================================================================= */

  /* v9.14: a imagem maior da consulta. Uma entrada de pacote mostra a
     cópia guardada NAQUELA versão do pacote (imagemPacote) — nunca busca a
     criação original pelo id da entrada. */
  function fonteDaImagem(registro, opcoesConsulta) {
    var oc = opcoesConsulta || {};
    if (oc.imagemPacote) return oc.imagemPacote;
    if (oc.semRegistro) return null;
    return { id: registro.id };
  }
  function imagemDaConsulta(registro, opcoesConsulta, reserva) {
    var HI = global.RAMAHomebrewImagem;
    var fonte = fonteDaImagem(registro, opcoesConsulta);
    if (!HI || !fonte || (!fonte.id && !fonte.pacote)) return reserva || null;
    return HI.grande(registro, { fonte: fonte, reserva: reserva });
  }

  /* As consultas abertas de criações de outras contas. A biblioteca avisa
     quando uma sai do ar (`perdeu`), por qualquer caminho que ela soube. */
  var consultas = [];

  function consultar(registro, opcoesConsulta) {
    var oc = opcoesConsulta || {}, meu = registro.meu !== false, perdida = false;
    var editor = registro.modelo && global.RAMAHomebrewEditor, criatura = !editor && registro.tipo === "criatura";
    var m = UI.modal({
      titulo: registro.nome, largo: !!editor || criatura || registro.tipo === "ritual",
      conteudo: registro.leve ? [UI.carregando("Abrindo a criação", { forma: "lista", linhas: 3 })] : conteudo(registro),
      botoes: [{ rotulo: "Fechar", classe: "r-botao--fantasma" }].concat(oc.semRegistro ? [] : meu
        ? [{ rotulo: "Editar", classe: "r-botao--principal", aoClicar: function (fechar) { fechar(); comConteudo(registro, "abertura", function (x) { editar(x); }); } }]
        : [B.G.completa() ? estrela() : null, { rotulo: "Copiar para minha biblioteca", classe: "r-botao--principal", aoClicar: function (fechar) { fechar(); duplicar(registro); } }].filter(Boolean)),
      aoFechar: function () { consultas = consultas.filter(function (x) { return x !== aberta; }); },
    });
    var aberta = { id: registro.id, fecharConteudo: fecharConteudo };
    if (!meu && !oc.semRegistro) consultas.push(aberta);
    if (registro.leve) ler();

    function estrela() {
      var tem = !!B.G.favorito(registro.id);
      return { rotulo: tem ? "Remover dos favoritos" : "Favoritar", aoClicar: function (fechar) { fechar(); if (tem) B.desfavoritar([chaveDe(registro)]); else B.favoritar([registro.id]); } };
    }
    function conteudo(r) {
      return [meu ? null : el("p.hbb-autoria", { texto: registro.autor ? "Criação de " + registro.autor : "Criação de outra conta" })].concat(
        editor ? [imagemDaConsulta(r, oc), global.RAMAHomebrewEditor.consulta(r)] : criatura ? [fichaDaCriatura(r, oc)] : dadosDoItem(r, oc),
        [oc.semRegistro ? (editor || criatura ? null : el("p.t-mini", { texto: "Entrada de pacote: a cópia guardada no pacote. Importar cria uma criação nova na sua biblioteca." })) : rodapeDoRegistro(r)]);
    }
    async function ler() {
      var r = await B.acervo.conteudo(registro);
      if (!m.janela.isConnected || perdida) return;
      if (r.ok) { U.trocar(m.corpo, conteudo(r.dados)); return; }
      if (r.erro !== "nao_encontrado") {
        U.trocar(m.corpo, [UI.erroDeTela(r, function () { U.trocar(m.corpo, [UI.carregando("Abrindo a criação", { forma: "lista", linhas: 3 })]); ler(); })]);
        return;
      }
      fecharConteudo();
    }
    /* Saiu do ar com a janela aberta: vão embora o conteúdo, as ações e, se
       é de outra conta, o nome. A imagem ampliada a partir daqui é outra
       janela, por cima desta e com o mesmo título. */
    function fecharConteudo() {
      perdida = true;
      var abertas = U.$$(".r-fundo:not(.r-fundo--saindo)");
      abertas.slice(abertas.indexOf(m.janela.parentNode) + 1).forEach(function (x) {
        if (x.querySelector(".t-secao").textContent === registro.nome) x.querySelector(".r-modal__topo .r-icone").click();
      });
      var tinhaFoco = m.janela.contains(document.activeElement);
      if (!meu) m.janela.querySelector(".r-modal__topo .t-secao").textContent = "Criação indisponível";
      U.trocar(m.corpo, [el("p", { role: "status", texto: semAcesso(registro) })]);
      var botoes = U.$$(".r-modal__rodape .r-botao", m.janela);
      botoes.slice(1).forEach(function (b) { b.remove(); });
      if (tinhaFoco && !m.janela.contains(document.activeElement)) botoes[0].focus();
    }
  }

  function dadosDoItem(registro, opcoesConsulta) {
    return [
      el("div.faixa", { estilo: { gap: "var(--e1)" } }, [
        el("span.r-etiqueta", { texto: rotuloDoTipo(registro.tipo) }),
        registro.visibilidade === "publico" ? el("span.r-etiqueta", { texto: "Pública" }) : null,
      ]),
      imagemDaConsulta(registro, opcoesConsulta),
      registro.tipo === "ritual" ? detalhesDoRitual(registro)
        : registro.tipo === "habilidade" ? detalhesDaHabilidade(registro) : detalhes(registro),
      registro.tipo !== "ritual" && registro.descricao ? el("p.item__descricao", { texto: registro.descricao }) : null,
    ];
  }

  function detalhesDaHabilidade(r) {
    return el("div.pilha--curta", { class: "pilha" }, [
      r.origem ? el("p.t-mini", { texto: "Origem: " + r.origem }) : null,
      r.texto ? el("p.item__descricao", { texto: r.texto }) : null,
    ]);
  }

  function rodapeDoRegistro(r) {
    /* v9.6: a procedência de uma cópia importada de um pacote. */
    var doPacote = r.pacote && r.pacote.nome ? " · copiada do pacote " + r.pacote.nome + (r.pacote.importadoEm ? " em " + U.dataCurta(r.pacote.importadoEm) : "") : "";
    return el("p.t-mini.hb-registro", { texto: "Registro // " + U.codigoCurto(r.id) + (r.atualizadoEm ? " · " + U.dataCurta(r.atualizadoEm) : "") + doPacote });
  }

  /* A ficha inteira de uma criatura, só para leitura. */
  function fichaDaCriatura(registro, opcoesConsulta) {
    /* v9.14: o retrato salvo (o de antes também, sem novo envio) tem
       prioridade sobre a arte do catálogo; o corpo inteiro do livro fica. */
    var HI = global.RAMAHomebrewImagem;
    var fonte = fonteDaImagem(registro, opcoesConsulta);
    var imagem = HI && fonte ? HI.fonteGrande(registro, { fonte: fonte.pacote ? fonte : null }) : null;
    return global.RAMACriaturaPainel.criar(registro, { consulta: true, rotulo: opcoesConsulta.semRegistro ? "Pacote" : "Homebrew", imagem: imagem }).raiz;
  }

  /* O rótulo de um registro: o subtipo do adaptador (Arma, Magia…) ou o tipo de antes. */
  function rotuloDe(r) { return r.modelo && AD() ? (r.universal && r.universal.rotuloTipo) || AD().rotuloDoSubtipo(r) : rotuloDoTipo(r.tipo); }

  function rotuloDoTipo(tipo) {
    if (tipo === "criatura") return "Criatura";
    if (tipo === "habilidade") return "Habilidade";
    if (tipo === "ritual") return "Ritual";
    return F.rotuloDoTipo(tipo);
  }

  /* v9.14: o campo de imagem dos editores antigos (habilidade, ritual e
     item sem `modelo`). */
  function campoImagem(registro, extra) {
    return global.RAMAHomebrewImagem ? global.RAMAHomebrewImagem.campo(Object.assign({ registro: registro && registro.id ? registro : null }, extra)) : null;
  }
  async function subirImagem(campoImg, r, registro) {
    if (campoImg) await campoImg.salvarEm((r.dados && r.dados.id) || (registro && registro.id));
  }

  /* Editor de habilidade avulsa. Reusa o mesmo modelo da ficha, para
     não existirem dois schemas de habilidade no sistema. */
  function editarHabilidade(registro, aoNovo) {
    var gravacao = global.RAMAApi.gravacaoDe(aoNovo, registro); // a mesma a cada tentativa
    var H = global.RAMAHabilidades;
    var criando = !registro;
    var h = criando ? H.criarHabilidade({}) : H.normalizarHabilidade(registro);
    var cor = h.cor;
    var negrito = !!h.negrito;
    var etiqueta = U.normalizarEtiqueta(h.etiqueta);
    var visibilidade = (registro && registro.visibilidade) || "privado";

    var nome = UI.campo({ rotulo: "Nome", valor: h.nome, limite: 120 });
    var origem = UI.campo({ rotulo: "Origem", valor: h.origem, limite: 60 });
    var texto = UI.campo({ rotulo: "Texto", tipo: "area", valor: h.texto, linhas: 6, limite: 8000 });
    var imgHab = campoImagem(registro, { sistema: "universal", grupo: "habilidade", subtipo: "habilidade" });
    var efeitosOrdem = global.RAMAEditorDeEfeitosOrdem ? global.RAMAEditorDeEfeitosOrdem.bloco({
      efeitos: h.efeitosOrdem || [], titulo: "Efeito na conta (fichas de Ordem Paranormal, opcional)",
      ajuda: "Numa ficha de Ordem, entra nos números enquanto a habilidade estiver nela (com o nome dela como origem). Nas outras fichas, só o texto aparece.",
    }) : null;

    var seletorVis = el("div.filtros__grupo", { role: "group", "aria-label": "Visibilidade" },
      [{ v: "privado", r: "Privada" }, { v: "publico", r: "Pública" }].map(function (op) {
        return el("button.filtro", {
          type: "button",
          "aria-pressed": String(visibilidade === op.v),
          texto: op.r,
          onclick: function (ev) {
            visibilidade = op.v;
            U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
              b.setAttribute("aria-pressed", String(b === ev.target));
            });
          },
        });
      })
    );

    UI.modal({
      titulo: criando ? "Nova habilidade" : "Editar habilidade",
      largo: true,
      conteudo: el("div.pilha", {}, [
        nome,
        UI.campoEtiqueta({ valor: etiqueta, aoMudar: function (v) { etiqueta = v; } }),
        origem, texto,
        efeitosOrdem ? efeitosOrdem.el : null,
        el("label.r-marca", {}, [
          el("input", { type: "checkbox", checked: negrito,
            onchange: function (ev) { negrito = ev.target.checked; } }),
          el("span", { texto: "Texto em negrito" }),
        ]),
        UI.seletorDeCor({ valor: cor, aoMudar: function (v) { cor = v; } }),
        imgHab ? imgHab.el : null,
        el("div.r-campo", {}, [
          el("span.r-rotulo", { texto: "Visibilidade" }),
          seletorVis,
          el("p.r-ajuda", { texto: "Pública: outras contas encontram esta habilidade como GERAL e podem copiá-la." }),
        ]),
      ]),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar", classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            var valor = nome.entrada.value.trim();
            if (!valor) { nome.marcarErro("Informe um nome."); return; }

            var pronta = H.criarHabilidade({
              nome: valor, origem: origem.entrada.value.trim(),
              texto: texto.entrada.value, cor: cor, negrito: negrito, etiqueta: etiqueta,
              efeitosOrdem: efeitosOrdem ? efeitosOrdem.valor() : (h.efeitosOrdem || []),
            });
            pronta.tipo = "habilidade";
            pronta.visibilidade = visibilidade;
            if (registro && registro.id) pronta.id = registro.id;

            var r = await global.RAMAApi.salvarHomebrew(pronta, gravacao);
            if (!r.ok) { UI.avisoDeFalha(r, "gravação"); return; }
            await subirImagem(imgHab, r, registro);

            fechar();
            await (criando ? aoNovo(r.dados && r.dados.id) : r.outra ? aoCriar(r.dados.id) : recarregar());
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  /* Um ritual da biblioteca: os campos preenchidos e as versões. O
     schema é o mesmo da ficha — não existe ritual de dois formatos. */
  function detalhesDoRitual(r) {
    /* v2.32: o mesmo desenho do cartão da ficha (conjuração, efeito,
       formas avançadas e complemento). */
    var S = global.RAMASecaoRituais;
    if (S && S.apresentacao) {
      var rit = F.normalizarRitual(r) || r;
      return el("div.ritual-corpo", {}, [S.marcasDoRitual(null, rit)].concat(S.apresentacao(rit, { simbolo: !!(RT() && RT().simbolo) })).filter(Boolean));
    }
    var linhas = [];
    F.CAMPOS_RITUAL.forEach(function (campo) {
      if (campo === F.CAMPO_LONGO_RITUAL) return;
      var valor = U.aparar(r[campo]);
      if (valor) linhas.push([F.ROTULOS_RITUAL_PADRAO[campo], valor]);
    });
    var versoes = (r.versoes || []).map(function (v) {
      var extras = [];
      if (v.dano) extras.push(v.dano + (v.danoExtra ? "+" + v.danoExtra : ""));
      if (v.custo) extras.push("+" + v.custo + " PE");
      return v.nome + (extras.length ? " (" + extras.join(", ") + ")" : "");
    });
    if (versoes.length) linhas.push(["Versões", versoes.join(" · ")]);

    return el("dl.r-dados", {}, linhas.reduce(function (saida, par) {
      saida.push(el("dt", { texto: par[0] }));
      saida.push(el("dd", { texto: par[1] }));
      return saida;
    }, []));
  }

  /* Editor de ritual avulso: os MESMOS campos do editor da ficha
     (js/paginas/ficha-rituais.js), com a visibilidade da biblioteca por
     cima. Dois formulários de ritual divergiriam na primeira mudança. */
  function editarRitual(registro, aoNovo) {
    var gravacao = global.RAMAApi.gravacaoDe(aoNovo, registro);
    gravacao.idsDasVersoes = []; // sorteados na primeira tentativa, e só nela
    var S = global.RAMASecaoRituais;
    if (!S || !S.camposDoRitual) {
      UI.avisoErro("O editor de rituais não carregou nesta página.");
      return;
    }
    var criando = !registro;
    var atual = criando ? F.criarRitual({}) : (F.normalizarRitual(registro) || F.criarRitual({}));
    var visibilidade = (registro && registro.visibilidade) || "privado";

    var campos = S.camposDoRitual(atual, { comOrdem: true });

    var seletorVis = el("div.filtros__grupo", { role: "group", "aria-label": "Visibilidade" },
      [{ v: "privado", r: "Privado" }, { v: "publico", r: "Público" }].map(function (op) {
        return el("button.filtro", {
          type: "button",
          "aria-pressed": String(visibilidade === op.v),
          texto: op.r,
          onclick: function (ev) {
            visibilidade = op.v;
            U.$$(".filtro", ev.target.parentNode).forEach(function (b) {
              b.setAttribute("aria-pressed", String(b === ev.target));
            });
          },
        });
      })
    );

    /* v9.14: o símbolo próprio do ritual; sem ele, o oficial ou o provisório. */
    var imgRit = campoImagem(registro, { sistema: "ordem", grupo: "habilidade", subtipo: "ritual" });
    UI.modal({
      titulo: criando ? "Novo ritual" : "Editar ritual",
      largo: true,
      conteudo: el("div.pilha", {}, campos.elementos.concat([
        imgRit ? imgRit.el : null,
        el("div.r-campo", {}, [
          el("span.r-rotulo", { texto: "Visibilidade" }),
          seletorVis,
          el("p.r-ajuda", { texto: "Público: outras contas encontram este ritual na biblioteca e podem copiá-lo." }),
        ]),
      ])),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar", classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            var dados = campos.coletar();
            if (!dados) return;

            var pronto = F.criarRitual(dados);
            (pronto.versoes || []).forEach(function (v, i) { v.id = gravacao.idsDasVersoes[i] = gravacao.idsDasVersoes[i] || v.id; });
            /* O vínculo com o ritual oficial (o símbolo) sobrevive à edição. */
            if (atual.origemCatalogoId) pronto.origemCatalogoId = atual.origemCatalogoId;
            if (atual.simboloCatalogoId) pronto.simboloCatalogoId = atual.simboloCatalogoId;
            pronto.tipo = "ritual";
            pronto.visibilidade = visibilidade;
            if (registro && registro.id) pronto.id = registro.id;

            var r = await global.RAMAApi.salvarHomebrew(pronto, gravacao);
            if (!r.ok) { UI.avisoDeFalha(r, "gravação"); return; }
            await subirImagem(imgRit, r, registro);

            fechar();
            await (criando ? aoNovo(r.dados && r.dados.id) : r.outra ? aoCriar(r.dados.id) : recarregar());
          },
        },
      ],
    });

    campos.focar();
  }

  function detalhes(r) {
    var linhas = [];

    if (r.tipo === "mochila") linhas.push(["Reduz", U.peso(r.reducaoPeso) + " de peso"]);
    else linhas.push(["Peso", String(U.peso(r.peso))]);

    if (r.tipo === "arma") {
      linhas.push(["Dano", (r.dano || "—") + (r.danoExtra ? " + " + r.danoExtra : "")]);
      linhas.push(["Crítico", r.critico ? r.critico + " / x" + r.multiplicador : "—"]);
    }

    if (r.tipo === "armadura") linhas.push(["Defesa", String(U.inteiro(r.defesa, 0))]);

    return el("dl.r-dados", {}, linhas.reduce(function (saida, par) {
      saida.push(el("dt", { texto: par[0] }));
      saida.push(el("dd", { texto: par[1] }));
      return saida;
    }, []));
  }

  /* =================================================================
     CRIAR E EDITAR
     ================================================================= */

  /* + Criar em três grupos (v6.10): Equipamentos, Criaturas e
     Habilidades e rituais. Os editores são os de sempre; Criatura abre a
     escolha de sistema pelas capas (e Vampiro, os dois modelos). Criar
     fora de Minha biblioteca leva para lá quando o novo é gravado. */
  /* v9.7: + Criar abre o seletor de sistema (js/paginas/homebrew-editor.js);
     os editores de criatura, ritual e habilidade de sempre continuam os
     mesmos, chamados de lá. */
  function escolherTipo(pastaId) {
    prepararOrdem();
    var destino = comoDestino(pastaId);
    function aoNovo(id) { return aoCriar(id, destino, aoNovo.gravacao); }
    aoNovo.pastaId = destino && destino.id;
    if (global.RAMAHomebrewEditor) {
      global.RAMAHomebrewEditor.criar({
        sistemaSugerido: B.sistema(),
        aoSalvar: aoNovo,
        editarCriatura: function (s) {
          if (s === "vampiro") { escolherModeloVampiro(aoNovo); return; }
          if (s === "universal") { editar(null, "criatura", null, aoNovo); return; }
          editar(null, "criatura", { sistema: s }, aoNovo);
        },
        editarRitual: function () { editar(null, "ritual", null, aoNovo); },
        editarHabilidadeLegada: function () { editar(null, "habilidade", null, aoNovo); },
      });
      return;
    }
    escolherTipoAntigo(aoNovo);
  }
  function escolherTipoAntigo(aoNovo) {
    var m = UI.modal({
      titulo: "Criar na biblioteca",
      conteudo: el("div.pilha.hb-criar", {}, [
        grupo("Equipamentos", "Vão para o inventário das fichas como cópia.", [
          opcao("Item", "Nome, peso e descrição.", "item"),
          opcao("Arma", "Perícia de ataque, dano, crítico e multiplicador.", "arma"),
          opcao("Armadura", "Com um valor de defesa.", "armadura"),
          opcao("Mochila", "Reduz o peso total carregado.", "mochila"),
        ]),
        grupo("Criaturas", "Para o combate, os aliados e a consulta.", [
          opcao("Criatura", "Escolha o sistema: Ordem Paranormal, Oblívio, Vampiro, Malditos Goblins ou a ficha universal.", "criatura-sistema"),
        ]),
        grupo("Habilidades e rituais", "Textos e rituais prontos para levar às fichas.", [
          opcao("Habilidade", "Texto informativo, com cor e origem.", "habilidade"),
          opcao("Ritual", "Campos do ritual e versões, com dano e custo.", "ritual"),
        ]),
      ]),
    });

    function grupo(titulo, ajuda, opcoes) {
      return el("section.hb-criar__grupo", { "aria-label": titulo }, [
        el("h3.t-secao.hb-criar__titulo", { texto: titulo }),
        el("p.t-mini", { texto: ajuda }),
        el("div.hb-criar__opcoes", {}, opcoes),
      ]);
    }

    function opcao(rotulo, ajuda, tipo) {
      return el("button.r-botao.r-botao--bloco.hb-criar__opcao", {
        type: "button",
        onclick: function () {
          m.fechar();
          if (tipo === "criatura-sistema") escolherSistemaDaCriatura(aoNovo); else editar(null, tipo, null, aoNovo);
        },
      }, [
        el("span.t-secao", { texto: rotulo }),
        el("span.t-mini", { texto: ajuda }),
      ]);
    }
  }

  /* v6.8: uma "Criatura" só, e o sistema escolhido pelas capas (como na
     página Criaturas). Vampiro pergunta o modelo do livro: o compacto
     dos antagonistas (p. 370) ou a ficha completa (p. 374). */
  var CRIATURA_POR_SISTEMA = {
    ordem: "Ficha de ameaça: VD, elementos, Presença Perturbadora, defesas, ações, formas e Enigma de Medo.",
    oblivio: "Ameaça: Grau, Dano, Proteção, Velocidade, Estresse e Regiões, atributos, habilidades e recompensa.",
    vampiro: "Antagonista: paradas padrão e excepcionais, ou a ficha completa com Atributos, Habilidades e Disciplinas.",
    goblins: "Inimigo: Combate, Noção, Habilidade e Vitalidade, bônus da arma, proteção e efeitos.",
    tormenta20: "Ameaça de Tormenta20: ND, Defesa, resistências, PV, ataques, habilidades e magias.",
    ordem2: "Ameaça de Ordem II: dados de atributo e perícia, PV, ações com RA + n, habilidades e lacunas. Entra no combate pela mesa de Ordem II.",
    hda: "Personagem ou criatura de Hora de Aventura: classificação, tamanho, atributos e proezas do Catálogo. Entra na Mesa de Ooo pelo mestre.",
    universal: "Mini ficha livre: status, atributos, perícias, ataques e habilidades.",
  };
  function escolherSistemaDaCriatura(aoNovo) {
    var Capa = global.RAMACapaSistema;
    var m = UI.modal({
      titulo: "Nova criatura · sistema",
      largo: true,
      conteudo: el("div.pilha--curta", { class: "pilha" }, [
        el("p.t-mini", { texto: "Cada sistema tem a ficha do próprio livro. Criaturas de Oblívio, Vampiro e Goblins ficam para consulta no Homebrew; as ameaças de Tormenta20 entram no combate pela Mesa da campanha de Tormenta20; o combate e os aliados de Ordem usam Ordem e Universal." }),
        el("div.hb-sistemas", { role: "list" }, global.RAMASistemas.lista().filter(function (s) { return CRIATURA_POR_SISTEMA[s.id]; }).map(function (s) {
          return el("button.hb-sistemas__opcao", {
            type: "button", role: "listitem", dataset: { sistema: s.id },
            onclick: function () {
              m.fechar();
              if (s.id === "vampiro") { escolherModeloVampiro(aoNovo); return; }
              if (s.id === "universal") { editar(null, "criatura", null, aoNovo); return; }
              editar(null, "criatura", { sistema: s.id }, aoNovo);
            },
          }, [
            Capa ? Capa.elemento(s, { tamanho: "p" }) : null,
            el("span.hb-sistemas__textos", {}, [el("span.hb-sistemas__nome", { texto: s.nome }), el("span.t-mini", { texto: CRIATURA_POR_SISTEMA[s.id] })]),
          ]);
        })),
      ]),
    });
  }
  function escolherModeloVampiro(aoNovo) {
    var m = UI.modal({
      titulo: "Nova criatura · Vampiro",
      conteudo: el("div.pilha--curta", { class: "pilha" }, [["compacto", "Antagonista compacto", "Paradas de dados padrão e excepcionais, Vitalidade, Força de Vontade e regras especiais (p. 370–373)."],
        ["completo", "Ficha completa", "Atributos, Habilidades, Disciplinas, Humanidade e Potência do Sangue (p. 374–377)."]].map(function (x) {
        return el("button.r-botao.r-botao--bloco", {
          type: "button", estilo: { flexDirection: "column", alignItems: "flex-start", gap: "2px", textTransform: "none", padding: "var(--e3)" },
          onclick: function () { m.fechar(); editar(null, "criatura", { sistema: "vampiro", modelo: x[0] }, aoNovo); },
        }, [el("span.t-secao", { texto: x[1] }), el("span.t-mini", { texto: x[2] })]);
      })),
    });
  }

  /* Depois de EDITAR: a pasta não muda, só a lista é relida. Se a que estava
     aberta foi excluída em outra tela, o que entrou é outra criação
     (`outra`), e quem mostra onde ela está é `aoCriar`. */
  function recarregar() { return B.reler(); }
  /* Sem registro, é uma criação: `aoNovo(id)` leva o id gravado. */
  function editar(registro, tipoNovo, opcoesCriatura, aoNovo) {
    if (registro && registro.modelo && registro.modelo.grupo === "estrutural" && registro.modelo.subtipo === "classe" && registro.modelo.sistema === "tormenta20" && global.RAMAHomebrewClasseT20) {
      global.RAMAHomebrewClasseT20.editor({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (registro && registro.modelo && registro.modelo.grupo === "estrutural" && registro.modelo.subtipo === "classe" && registro.modelo.sistema === "ordem" && global.RAMAHomebrewClasse) {
      global.RAMAHomebrewClasse.editor({ registro: registro, aoSalvar: recarregar });
      return;
    }
    /* v9.9: Origem e Trilha de Ordem têm editores próprios. */
    var stHb = registro && registro.modelo && registro.modelo.grupo === "estrutural" ? registro.modelo.subtipo : "";
    if (stHb === "raca" && global.RAMAHomebrewRacaT20) {
      global.RAMAHomebrewRacaT20.editor({ registro: registro, aoSalvar: recarregar });
      return;
    }
    var sisHb = registro && registro.modelo ? registro.modelo.sistema : "";
    /* Schema 41: o modelo de progressão da Universal. */
    if (sisHb === "universal" && stHb === "progressao" && global.RAMAHomebrewProgressao) {
      global.RAMAHomebrewProgressao.editor({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "ordem2" && (stHb === "perfil" || stHb === "vocacao" || stHb === "ocupacao") && global.RAMAHomebrewOrdem2) {
      global.RAMAHomebrewOrdem2[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "vampiro" && ["cla", "predador", "disciplina", "vantagem", "conhecimento"].indexOf(stHb) >= 0 && global.RAMAHomebrewVampiro) {
      global.RAMAHomebrewVampiro[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "oblivio" && ["papel", "motivacao", "mazela", "fardo"].indexOf(stHb) >= 0 && global.RAMAHomebrewOblivio) {
      global.RAMAHomebrewOblivio[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "brutal" && ["arquetipo", "estilo", "assassino", "ameaca", "apavoro"].indexOf(stHb) >= 0 && global.RAMAHomebrewBrutal) {
      global.RAMAHomebrewBrutal[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "goblins" && (stHb === "ocupacao" || stHb === "descritor") && global.RAMAHomebrewGoblins) {
      global.RAMAHomebrewGoblins[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "tormenta20" && registro.modelo.grupo === "habilidade" && registro.modelo.subtipo === "poder" && global.RAMAHomebrewT20Estruturais) {
      global.RAMAHomebrewT20Estruturais.poder({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "tormenta20" && (stHb === "origem" || stHb === "divindade") && global.RAMAHomebrewT20Estruturais) {
      global.RAMAHomebrewT20Estruturais[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "ordem" && registro.modelo.grupo === "habilidade" && registro.modelo.subtipo === "poderClasse" && global.RAMAHomebrewOrigemTrilha) {
      global.RAMAHomebrewOrigemTrilha.poderClasse({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "ordem" && registro.modelo.grupo === "habilidade" && registro.modelo.subtipo === "poderParanormal" && global.RAMAHomebrewOrigemTrilha) {
      global.RAMAHomebrewOrigemTrilha.poder({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (sisHb === "ordem" && (stHb === "origem" || stHb === "trilha") && global.RAMAHomebrewOrigemTrilha) {
      global.RAMAHomebrewOrigemTrilha[stHb]({ registro: registro, aoSalvar: recarregar });
      return;
    }
    if (registro && registro.modelo && global.RAMAHomebrewEditor) {
      global.RAMAHomebrewEditor.editor({ registro: registro, aoSalvar: function () { if (global.RAMAOrdemHomebrew) global.RAMAOrdemHomebrew.carregarBiblioteca(true); recarregar(); } });
      return;
    }
    var criando = !registro;
    var tipo = registro ? registro.tipo : tipoNovo;

    /* Criatura e habilidade têm editores próprios: os campos delas não
       se parecem em nada com peso e dano. */
    if (tipo === "criatura" || tipo === "criatura-ordem") {
      global.RAMAHomebrewCriatura.editar(criando ? null : registro, criando ? aoNovo : recarregar,
        tipo === "criatura-ordem" ? { sistema: global.RAMACriaturas.SISTEMA_ORDEM } : opcoesCriatura);
      return;
    }
    if (tipo === "habilidade") {
      editarHabilidade(criando ? null : registro, aoNovo);
      return;
    }
    if (tipo === "ritual") {
      editarRitual(criando ? null : registro, aoNovo);
      return;
    }

    var atual = registro || F.criarItem(tipo, {});
    var gravacao = global.RAMAApi.gravacaoDe(aoNovo, registro);

    var nome = UI.campo({ rotulo: "Nome", valor: atual.nome, limite: 80 });
    /* A categoria acompanha o modelo para chegar junto na ficha quando
       o item for copiado — senão ela teria de ser redigitada a cada
       personagem que usasse a mesma espada. */
    var categoria = UI.campo({
      rotulo: "Categoria", valor: atual.categoria, limite: 60,
      ajuda: "Livre. Vai junto quando este modelo entrar num inventário.",
    });
    var descricao = UI.campo({ rotulo: "Descrição", tipo: "area", valor: atual.descricao, linhas: 3, limite: 2000 });

    var etiqueta = U.normalizarEtiqueta(atual.etiqueta);
    var campoEtiqueta = UI.campoEtiqueta({ valor: etiqueta, aoMudar: function (v) { etiqueta = v; } });

    var campos = [nome, campoEtiqueta, categoria];
    var extras = { categoria: categoria, etiqueta: function () { return etiqueta; } };

    if (tipo === "mochila") {
      extras.reducao = UI.campo({ rotulo: "Redução de peso", tipo: "numero", valor: atual.reducaoPeso });
      campos.push(extras.reducao);
    } else {
      extras.peso = UI.campo({ rotulo: "Peso", tipo: "numero", valor: atual.peso });
      campos.push(extras.peso);
    }

    if (tipo === "arma") {
      extras.dano = UI.campo({ rotulo: "Dano", valor: atual.dano, limite: 12, ajuda: "NdX, ex. 2d10" });
      extras.danoExtra = UI.campo({
        rotulo: "Dano extra", valor: atual.danoExtra, limite: 20,
        ajuda: "Número (4) ou dado (1d6). Nunca multiplica no crítico.",
      });
      extras.critico = UI.campo({ rotulo: "Crítico", tipo: "numero", valor: atual.critico, ajuda: "0 desliga." });
      extras.multiplicador = UI.campo({ rotulo: "Multiplicador", tipo: "numero", valor: atual.multiplicador });

      campos.push(el("div.editar-grade", {}, [extras.dano, extras.danoExtra]));
      campos.push(el("div.editar-grade", {}, [extras.critico, extras.multiplicador]));

      /* A perícia de ataque é escolhida na ficha, e não aqui: o modelo
         da biblioteca não sabe quais perícias existem em cada
         personagem. */
      campos.push(el("p.t-mini", { texto: "A perícia de ataque é escolhida na ficha, quando a arma entrar no inventário." }));
    }

    if (tipo === "armadura") {
      extras.defesa = UI.campo({ rotulo: "Defesa", tipo: "numero", valor: atual.defesa });
      campos.push(extras.defesa);
    }

    campos.push(descricao);
    /* v9.14: a ilustração do item. */
    var imgItem = campoImagem(registro, { sistema: "universal", grupo: "item", subtipo: "equipamento" });
    if (imgItem) campos.push(imgItem.el);

    UI.modal({
      titulo: (criando ? "Nova " : "Editar ") + F.rotuloDoTipo(tipo).toLowerCase(),
      conteudo: el("div.pilha", {}, campos),
      botoes: [
        { rotulo: "Cancelar", classe: "r-botao--fantasma" },
        {
          rotulo: criando ? "Criar" : "Salvar",
          classe: "r-botao--principal",
          aoClicar: async function (fechar) {
            var montado = coletar(tipo, atual, nome, descricao, extras);
            if (!montado) return;

            var r = await global.RAMAApi.salvarHomebrew(montado, gravacao);
            if (!r.ok) { UI.avisoDeFalha(r, "gravação na biblioteca"); return; }
            await subirImagem(imgItem, r, registro);

            fechar();
            await (criando ? aoNovo(r.dados && r.dados.id) : r.outra ? aoCriar(r.dados.id) : recarregar());
            B.feito(criando || r.outra ? "Registro criado." : "Registro atualizado.");
          },
        },
      ],
    });

    nome.entrada.focus();
  }

  function coletar(tipo, base, nome, descricao, extras) {
    var dados = {
      nome: nome.entrada.value.trim(),
      categoria: extras.categoria ? extras.categoria.entrada.value.trim() : "",
      descricao: descricao.entrada.value,
      /* Espaços, quantidade e categoria de Ordem Paranormal, quando o
         modelo veio de uma ficha de Ordem. A biblioteca não os edita,
         mas também não pode perdê-los numa edição do nome. */
      ordem: base.ordem,
      etiqueta: extras.etiqueta ? extras.etiqueta() : base.etiqueta,
    };

    nome.marcarErro("");
    if (!dados.nome) { nome.marcarErro("Informe um nome."); nome.entrada.focus(); return null; }

    if (tipo === "mochila") {
      var red = V.peso(extras.reducao.entrada.value);
      extras.reducao.marcarErro(red.ok ? "" : red.mensagem);
      if (!red.ok) return null;
      dados.reducaoPeso = red.valor;
    } else {
      var p = V.peso(extras.peso.entrada.value);
      extras.peso.marcarErro(p.ok ? "" : p.mensagem);
      if (!p.ok) return null;
      dados.peso = p.valor;
    }

    if (tipo === "arma") {
      var d = V.dadoOpcional(extras.dano.entrada.value);
      extras.dano.marcarErro(d.ok ? "" : d.mensagem);
      if (!d.ok) return null;

      var c = V.critico(extras.critico.entrada.value);
      extras.critico.marcarErro(c.ok ? "" : c.mensagem);
      if (!c.ok) return null;

      var m = V.multiplicador(extras.multiplicador.entrada.value);
      extras.multiplicador.marcarErro(m.ok ? "" : m.mensagem);
      if (!m.ok) return null;

      var extra = extras.danoExtra.entrada.value.trim();
      if (extra && !/^[+-]?\d+$/.test(extra) && !D.valida(extra)) {
        extras.danoExtra.marcarErro("Use um número (4) ou uma expressão de dado (1d6).");
        return null;
      }
      extras.danoExtra.marcarErro("");

      dados.dano = d.valor;
      dados.danoExtra = extra;
      dados.critico = c.valor;
      dados.multiplicador = m.valor;
    }

    if (tipo === "armadura") {
      var def = V.inteiroEntre(extras.defesa.entrada.value, -999, 999, "A defesa");
      extras.defesa.marcarErro(def.ok ? "" : def.mensagem);
      if (!def.ok) return null;
      dados.defesa = def.valor;
    }

    var item = F.criarItem(tipo, dados);
    if (base.id) item.id = base.id;
    return item;
  }

  /* =================================================================
     DUPLICAR, EXPORTAR, IMPORTAR
     ================================================================= */

  /* A cópia fica na pasta em que o original está à vista; a de quem está em
     Favoritos ou em Públicas começa fora de pasta. Lido no clique. */
  function duplicar(registro) {
    var daqui = B.area() === "meus", destino = daqui ? comoDestino(B.G.lugarDe(chaveDe(registro))) : null;
    return comConteudo(registro, "cópia", function (inteiro) { return copiar(inteiro, destino, daqui); });
  }
  async function copiar(registro, destino, daqui) {
    var copia = registro.modelo ? JSON.parse(JSON.stringify(registro)) : registro.tipo === "criatura"
      ? global.RAMACriaturas.normalizar(registro)
      : (registro.tipo === "habilidade"
          ? global.RAMAHabilidades.normalizarHabilidade(registro)
          : registro.tipo === "ritual" ? (F.normalizarRitual(registro) || F.criarRitual({ nome: registro.nome })) : F.normalizarItem(registro));

    /* Sem id: o servidor cria um registro novo sob quem pediu. É assim
       que copiar algo público de outra conta não vira edição do
       original. */
    delete copia.id;
    copia.tipo = registro.tipo;
    copia.visibilidade = "privado";
    copia.nome = registro.nome + " (cópia)";

    var gravacao = { pastaId: destino && destino.id };
    await gravarCopia(gravacao);

    /* "Tentar de novo" retoma ESTA cópia, até ela terminar; outro Duplicar é
       outra. */
    async function gravarCopia(envio) {
      var r = await global.RAMAApi.salvarHomebrew(copia, envio);
      if (!r.ok) { UI.avisoDeFalha(r, "duplicação", { nome: copia.nome, tentarDeNovo: function () { gravarCopia(r.retomar); } }); return; }
      /* v9.14: a imagem vai junto (um arquivo da cópia, independente). */
      if (global.RAMAHomebrewImagem && registro.id && r.dados && r.dados.id) {
        var ri = await global.RAMAHomebrewImagem.copiar(registro.id, r.dados.id);
        if (ri && !ri.ok) UI.avisoAtencao("A cópia foi criada, mas a imagem não foi copiada. Adicione-a pelo editor.");
      }

      /* De Públicas ou de Favoritos a pessoa continua onde está. */
      var nova = r.dados && r.dados.id;
      if (!daqui && nova) {
        await B.reler();
        B.feito("Cópia criada em " + aspas(B.RAIZ) + ".", { acao: { rotulo: "Mostrar", aoClicar: function () { B.mostrar([nova]); } } });
        return;
      }
      await aoCriar(nova, destino, gravacao);
      B.feito("Cópia criada" + ondeFicou(nova) + ".");
    }
  }

  function exportar(registro) {
    var texto = JSON.stringify(V.exportar(V.tipoDeExportacao(registro), registro), null, 2);

    var area = el("textarea.r-area", { rows: 12, readonly: true, "aria-label": "Registro em JSON" });
    area.value = texto;

    UI.modal({
      titulo: "Exportar " + registro.nome,
      largo: true,
      conteudo: [
        el("p", { texto: "Copie e guarde num arquivo .json. Ele pode ser importado aqui ou em outra conta." }),
        area,
      ],
      botoes: [
        {
          rotulo: "Copiar", classe: "r-botao--principal",
          aoClicar: async function () {
            try { await navigator.clipboard.writeText(texto); UI.avisoOk("Copiado."); }
            catch (e) { area.select(); UI.avisoAtencao("Use Ctrl+C — o texto está selecionado."); }
          },
        },
        { rotulo: "Fechar", classe: "r-botao--fantasma" },
      ],
    });
  }

  /* Para a aba Pacotes consultar uma entrada com o mesmo desenho. */
  global.RAMAHomebrew = { consultar: consultar, irPara: irPara };

  /* O arquivo entra na pasta aberta, como o que se cria. */
  function importar(pastaId) {
    var destino = comoDestino(pastaId);
    global.RAMAImportar.abrir({
      /* sem `tipo`: a biblioteca aceita item, criatura e habilidade, e a
         janela reconhece qual é pelo próprio arquivo */
      aoConfirmar: async function (dados, gravacao) {
        if (destino) gravacao.pastaId = destino.id;
        var r = await global.RAMAApi.salvarHomebrew(dados, gravacao);
        if (!r.ok) { UI.avisoDeFalha(r, "importação"); return false; }
        var id = r.dados && r.dados.id;
        await aoCriar(id, destino, gravacao);
        B.feito(dados.nome + " foi importado para a biblioteca" + (ondeFicou(id) ? "," + ondeFicou(id) : "") + ".");
        return true;
      },
    });
  }
})(window);
