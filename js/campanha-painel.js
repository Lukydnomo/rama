/* =====================================================================
   R.A.M.A. — painel da mesa · o que cada cartão mostra
   =====================================================================
   A parte SEM tela da aba Personagens da campanha: dado um personagem
   como a listagem da campanha o entrega, devolve o resumo que o cartão
   desenha — identificação, atributos (só leitura), recursos com limites
   de edição e estatísticas secundárias.

   NENHUMA FÓRMULA MORA AQUI. Numa ficha de Ordem, máximos, atuais,
   atributos efetivos, Defesa, Bloqueio, Esquiva, limite de PE e
   deslocamento saem de
   RAMAOrdemRegras.calcular — o mesmo cálculo que a ficha completa faz,
   com os mesmos dados (o servidor manda o bloco `ordem` e os itens que
   entram na conta). Numa universal, os status e atributos são os que a
   própria ficha configurou. Numa de Oblívio, o que o servidor validou
   do resumo da Persona. Cada sistema tem o seu resumidor (RESUMIDORES,
   pelo id do registro em js/sistemas.js); nenhum é o padrão dos outros.

   O que a listagem não trouxe não vira zero: estatística ausente não
   aparece.

   PERMISSÕES VÊM DO SERVIDOR
   O cartão diz o que pode fazer com os rótulos que a listagem mandou
   (podeEditarRecursos, podeAbrirFicha, recursosVisiveis). Para outro
   jogador, a listagem manda só o resumo dos recursos — ou nada, com
   "Esconder status dos jogadores" ligada —, e é esse resumo que o
   cartão desenha, sem controles. Os rótulos são para a tela; quem
   recusa de verdade é o servidor.
   ===================================================================== */

(function (global) {
  "use strict";

  var U = global.RAMAUtil;

  /* Os mesmos limites de edição da ficha completa: Ordem em
     js/ordem/telas/ficha-ordem.js (−99 até o máximo calculado), universal em
     js/paginas/ficha-geral.js (−9999 até o máximo, ou sem teto quando o
     máximo é 0). */
  var PISO_ORDEM = -99;
  var PISO_UNIVERSAL = -9999;
  var TETO_SEM_MAXIMO = 999999;

  var CORES_UNIVERSAIS = ["azul", "verde", "cinza"];

  var RECURSOS_DE_ORDEM = {
    pv: { rotulo: "PV", nome: "Pontos de vida", cor: "vida" },
    pe: { rotulo: "PE", nome: "Pontos de esforço", cor: "esforco" },
    san: { rotulo: "SAN", nome: "Sanidade", cor: "sanidade" },
    /* Jogando sem Sanidade (SAH p.104): PD no lugar de PE e SAN. */
    pd: { rotulo: "PD", nome: "Pontos de determinação", cor: "esforco" },
  };

  function CD() { return global.RAMAOrdemCondicoes; }

  /* As condições como o cartão mostra: só as ativas ou com turnos nesta
     cena. Para quem vê a ficha inteira, sai do bloco de Ordem; para os
     outros, do resumo que o servidor mandou (e só se o status estiver
     visível). */
  function condicoesDoCartao(lista) {
    return (Array.isArray(lista) ? lista : []).map(function (c) {
      if (!c || typeof c !== "object") return null;
      var limite = c.limite === null || c.limite === undefined ? null : U.inteiro(c.limite, null);
      var contagem = Math.max(0, U.inteiro(c.contagem, 0));
      return {
        chave: U.texto(c.chave).slice(0, 40),
        nome: U.texto(c.nome).slice(0, 40) || U.texto(c.chave),
        oficial: c.oficial !== false,
        ativa: c.ativa === true,
        contagem: contagem,
        limite: limite,
        atingiu: limite !== null && contagem >= limite,
        texto: (c.ativa === true ? "" : "encerrada · ") + (limite !== null ? contagem + "/" + limite : (contagem ? String(contagem) : "")),
        /* O mesmo, por extenso, para leitor de tela: "2/3" lido em voz
           alta não diz o que é. */
        leitura: (U.texto(c.nome).slice(0, 40) || U.texto(c.chave)) + (c.ativa === true ? "" : ", encerrada") +
          (limite !== null ? ": " + contagem + " de " + limite + " inícios de turno nesta cena"
            : (contagem ? ": " + contagem + " inícios de turno nesta cena" : "")) +
          (c.oficial === false ? " (efeitos que não são condições do livro)" : ""),
      };
    }).filter(Boolean);
  }

  /* A cor de um status universal. Os nomes de sempre ganham a mesma cor
     dos recursos de Ordem (vida, esforço, sanidade) — assim "Sanidade"
     nunca fica laranja num cartão e roxa no outro. O resto alterna. */
  function corDoStatus(nome, indice) {
    var k = U.chaveDeBusca(nome);
    if (/^(vida|pv|pontos de vida|hp|saude)$/.test(k)) return "vida";
    if (/^(sanidade|san|sd)$/.test(k)) return "sanidade";
    if (/^(esforco|pe|pontos de esforco|energia|mana|pm)$/.test(k)) return "esforco";
    return CORES_UNIVERSAIS[indice % CORES_UNIVERSAIS.length];
  }

  function R() { return global.RAMAOrdemRegras; }
  function C() { return global.RAMAOrdemCatalogo; }
  function F() { return global.RAMAFicha; }

  function nomeDoCatalogo(lista, chave) {
    var achado = (lista || []).filter(function (x) { return x.chave === chave; })[0];
    return achado ? achado.nome : "";
  }

  /* ---------------- resumo ---------------- */

  function resumir(p) {
    var base = {
      id: p.id,
      nome: U.texto(p.nome) || "Sem nome",
      /* A versão da foto, não a foto: quem desenha pede a imagem a
         js/imagens.js e reaproveita o que já baixou (v2.16). */
      fotoVersao: p.fotoVersao || "",
      dono: p.dono || "",
      souDono: !!p.souDono,
      detalhado: p.detalhado !== false,
      /* null quando o servidor é de uma versão que não manda o rótulo: a
         tela decide pelo papel, como antes. */
      podeEditar: p.podeEditarRecursos === undefined ? null : !!p.podeEditarRecursos,
      podeAbrirFicha: p.podeAbrirFicha === undefined ? null : !!p.podeAbrirFicha,
      recursosOcultos: p.recursosVisiveis === false,
      recursosPendentes: !!p.recursosPendentes,
      /* A ficha não se montou no servidor (v2.15): o cartão mostra a
         identificação e o aviso, sem números nem controles. */
      ilegivel: !!p.fichaIlegivel,
      /* Para quem vê a ficha inteira: o resumo que o cálculo dá, e se o
         guardado no servidor ficou para trás. */
      resumoCalculado: null,
      resumoDesatualizado: false,
      rev: U.inteiro(p.rev, 0),
      /* O sistema da ficha, pelo registro (js/sistemas.js). Sem tipo
         (a ficha ilegível), não se supõe um. */
      tipo: p.tipoFicha ? global.RAMASistemas.de(p.tipoFicha).id : "",
      sistema: p.tipoFicha ? global.RAMASistemas.de(p.tipoFicha) : null,
      linhas: [],
      progressao: "",
      atributos: [],
      recursos: [],
      estatisticas: [],
      condicoes: [],
    };
    /* Cada sistema monta o resto do cartão. Ilegível, ou de um sistema
       sem resumidor (um que esta versão não conhece), fica a
       identificação — nenhum número inventado, nunca o cartão de outro
       sistema. */
    var resumidor = !base.ilegivel && RESUMIDORES[base.tipo];
    if (!resumidor) {
      if (base.sistema && !base.sistema.conhecido) base.linhas.push(base.sistema.nome);
      return base;
    }
    return resumidor(p, base);
  }

  /* O resumidor de cada sistema, pelo id do registro. Um sistema novo
     acrescenta o dele com registrar(). */
  var RESUMIDORES = {};
  function registrar(id, fn) { RESUMIDORES[id] = fn; }

  /* Oblívio (v3.0): o Papel identifica; Estresse por região, Coragem,
     Mazelas e o estado vêm do resumo que o servidor validou (e seguem
     "Esconder status dos jogadores"). Só leitura: Estresse muda pelas
     regras — na ficha ou na mesa da Testemunha —, nunca por um campo
     solto no cartão. */
  function resumirOblivio(p, base) {
    var CO = global.RAMAOblivioCatalogo;
    var b = p.oblivio && typeof p.oblivio === "object" ? p.oblivio : {};
    var papel = CO && CO.papel[b.papel];
    base.linhas.push("Oblívio" + (papel ? " · " + papel.nome : ""));
    if (!Array.isArray(b.regioes)) return base;
    base.progressao = b.regioes.map(function (r) {
      var nome = CO && CO.regiao[r.chave] ? CO.regiao[r.chave].nome : r.chave;
      return nome + " " + (r.estado === "ausente" ? "ausente" : r.estresse + "/" + r.limite + (r.estado === "protese" ? " (prótese)" : ""));
    }).join(" · ");
    var estado = { foraDeAcao: "Fora de Ação", morta: "Morta" }[b.estado];
    var conds = estado ? [{ chave: "estado", nome: estado, ativa: true }] : [];
    (Array.isArray(b.mazelas) ? b.mazelas : []).forEach(function (k) {
      conds.push({ chave: k, nome: CO && CO.mazela[k] ? CO.mazela[k].nome : k, ativa: true });
    });
    base.condicoes = condicoesDoCartao(conds);
    base.estatisticas = [
      { chave: "estresse", rotulo: "Estresse", valor: U.inteiro(b.estresse, 0) + "/" + U.inteiro(b.limite, 0) },
      { chave: "coragem", rotulo: "Coragem", valor: String(U.inteiro(b.coragem, 0)) },
    ];
    [["protecao", "Proteção"], ["velocidade", "Velocidade"], ["dano", "Dano"], ["folego", "Fôlego"]].forEach(function (x) {
      if (b[x[0]] !== undefined) base.estatisticas.push({ chave: x[0], rotulo: x[1], valor: String(U.inteiro(b[x[0]], 0)) });
    });
    if (b.foraDeAcao !== undefined) base.estatisticas.push({ chave: "foraDeAcao", rotulo: "Fora de Ação", valor: U.inteiro(b.foraDeAcao, 0) + "/3" });
    return base;
  }

  /* Vampiro (v5.0): clã e natureza identificam; trilhas, Fome,
     Humanidade e Potência vêm do resumo calculado no SERVIDOR com o
     motor (e seguem "Esconder status dos jogadores"). Convicções,
     Pilares e Laços nunca entram no resumo. */
  function resumirVampiro(p, base) {
    var CV = global.RAMAVampiroCatalogo;
    var b = p.vampiro && typeof p.vampiro === "object" ? p.vampiro : {};
    var cla = CV && CV.CLAS[b.cla];
    var natureza = { carnical: "Carniçal", mortal: "Mortal" }[b.natureza];
    base.linhas.push("Vampiro" + (natureza ? " · " + natureza : "") + (cla ? " · " + cla.nome : "") + (b.geracao && b.natureza === "vampiro" && b.cla !== "sangueRalo" ? " · " + b.geracao + "ª ger." : ""));
    if (!b.vitalidade) return base;
    var conds = [];
    var estado = { torpor: "Torpor", morteFinal: "Morte Final", estacado: "Estacado", besta: "Wassail", incapacitado: "Incapacitado", morte: "Morto" }[b.estado];
    if (estado) conds.push({ chave: "estado", nome: estado, ativa: true });
    if (b.frenesi) conds.push({ chave: "frenesi", nome: "Frenesi", ativa: true });
    if (b.compulsao) conds.push({ chave: "compulsao", nome: "Compulsão", ativa: true });
    base.condicoes = condicoesDoCartao(conds);
    function trilha(t) { var x = t || {}; return (U.inteiro(x.max, 0) - Math.min(U.inteiro(x.max, 0), U.inteiro(x.superficial, 0) + U.inteiro(x.agravado, 0))) + "/" + U.inteiro(x.max, 0) + (x.agravado ? " (" + x.agravado + " Agr.)" : ""); }
    base.estatisticas = [
      { chave: "vitalidade", rotulo: "Vitalidade", valor: trilha(b.vitalidade) },
      { chave: "fdv", rotulo: "Força de Vontade", valor: trilha(b.forcaDeVontade) },
    ];
    if (b.natureza === "vampiro") base.estatisticas.push({ chave: "fome", rotulo: "Fome", valor: String(U.inteiro(b.fome, 0)) });
    base.estatisticas.push({ chave: "humanidade", rotulo: "Humanidade", valor: U.inteiro(b.humanidade, 0) + (b.maculas ? " (" + b.maculas + " Mác.)" : "") });
    if (b.natureza === "vampiro") base.estatisticas.push({ chave: "potencia", rotulo: "Potência", valor: String(U.inteiro(b.potencia, 0)) });
    return base;
  }

  /* Malditos Goblins (v6.0): ocupação e nível identificam; atributos,
     ferimentos, situação e efeitos vêm do resumo calculado no SERVIDOR
     com o motor (e seguem "Esconder status dos jogadores"). */
  function resumirGoblins(p, base) {
    var R = global.RAMAGoblins;
    var b = p.goblins && typeof p.goblins === "object" ? p.goblins : {};
    base.linhas.push("Malditos Goblins" + (b.ocupacaoNome ? " · " + b.ocupacaoNome : "") + (b.nivel ? " · nível " + U.inteiro(b.nivel, 1) : ""));
    if (!b.atributos) return base;
    var conds = [];
    if (b.situacao && b.situacao !== "ativo") conds.push({ chave: "situacao", nome: R && R.SITUACOES[b.situacao] ? R.SITUACOES[b.situacao] : b.situacao, ativa: true });
    (Array.isArray(b.efeitos) ? b.efeitos : []).slice(0, 6).forEach(function (e, i) { conds.push({ chave: "efeito-" + i, nome: String(e.nome || ""), ativa: true }); });
    base.condicoes = condicoesDoCartao(conds);
    var a = b.atributos;
    base.estatisticas = [
      { chave: "ferimentos", rotulo: "Ferimentos", valor: U.inteiro(b.ferimentos, 0) + "/" + U.inteiro(a.vitalidade, 0) },
      { chave: "combate", rotulo: "Combate", valor: String(U.inteiro(a.combate, 0)) },
      { chave: "habilidade", rotulo: "Habilidade", valor: String(U.inteiro(a.habilidade, 0)) },
      { chave: "nocao", rotulo: "Noção", valor: String(U.inteiro(a.nocao, 0)) },
    ];
    if (b.medo !== null && b.medo !== undefined) base.estatisticas.push({ chave: "medo", rotulo: "Medo", valor: String(U.inteiro(b.medo, 0)) });
    if (Array.isArray(b.protecoes) && b.protecoes.length) base.progressao = b.protecoes.map(function (x) { return x.nome + " " + x.atual + "/" + x.original; }).join(" · ");
    return base;
  }

  /* BRUTAL (v7.0): o Arquétipo e os Estilos identificam. Pilhas, PT e
     Feridas são do Thriller da campanha (Mesa da Diretora), não da
     ficha — o cartão não os inventa. */
  function resumirBrutal(p, base) {
    var K = global.RAMABrutalCatalogo;
    var b = p.brutal && typeof p.brutal === "object" ? p.brutal : {};
    var estilos = (Array.isArray(b.estilos) ? b.estilos : []).map(function (e) { return K && K.ESTILOS[e] ? K.ESTILOS[e].nome : e; });
    base.linhas.push("BRUTAL" + (b.arquetipoNome ? " · " + b.arquetipoNome : "") + (estilos.length ? " · " + estilos.join(" e ") : ""));
    if (b.pronomes) base.linhas.push(String(b.pronomes).slice(0, 40));
    return base;
  }

  /* Hora de Aventura: classificação e atributos em destaque identificam;
     saúde, pontos de Herói, XP e estados vêm do resumo calculado no
     SERVIDOR com o motor (js/hda/regras.js) e seguem "Esconder status
     dos jogadores". */
  function resumirHda(p, base) {
    var K = global.RAMAHdACatalogo;
    var b = p.hda && typeof p.hda === "object" ? p.hda : {};
    var tipos = { heroi: "Herói", principal: "Personagem principal", secundaria: "Personagem secundária", figurante: "Figurante" };
    var destaque = (Array.isArray(b.destaque) ? b.destaque : []).map(function (d) {
      return (K && K.ATRIBUTO_POR_CHAVE && K.ATRIBUTO_POR_CHAVE[d.atributo] ? K.ATRIBUTO_POR_CHAVE[d.atributo].nome : String(d.atributo || "")) + " " + U.inteiro(d.valor, 2);
    });
    base.linhas.push("Hora de Aventura" + (tipos[b.tipo] ? " · " + tipos[b.tipo] : "") + (b.criacaoConcluida === false ? " · criação em andamento" : ""));
    if (destaque.length) base.linhas.push(destaque.join(" · "));
    if (!b.saude) return base;
    var conds = (Array.isArray(b.estados) ? b.estados : []).slice(0, 8).map(function (e) {
      return { chave: e.chave, nome: K && K.ESTADO_POR_CHAVE && K.ESTADO_POR_CHAVE[e.chave] ? K.ESTADO_POR_CHAVE[e.chave].nome : String(e.chave || ""), ativa: true };
    });
    if (b.foraDeCombate) conds.unshift({ chave: "fora", nome: "Fora de combate", ativa: true });
    base.condicoes = condicoesDoCartao(conds);
    base.estatisticas = [
      { chave: "saude", rotulo: "Saúde", valor: Math.max(0, U.inteiro(b.saude.capacidade, 0) - U.inteiro(b.saude.dano, 0)) + "/" + U.inteiro(b.saude.capacidade, 0) },
      b.tipo === "heroi" ? { chave: "ph", rotulo: "Pontos de Herói", valor: String(U.inteiro(b.ph, 0)) } : null,
      { chave: "xp", rotulo: "XP", valor: String(U.inteiro(b.xp, 0)) },
    ].filter(Boolean);
    return base;
  }

  /* Tormenta20 (v8.0): raça, classes e nível identificam; PV, PM, Defesa
     e condições vêm do resumo calculado no SERVIDOR com o motor (e seguem
     "Esconder status dos jogadores"). */
  function resumirTormenta20(p, base) {
    var D = global.RAMATormenta20Dados;
    var b = p.tormenta20 && typeof p.tormenta20 === "object" ? p.tormenta20 : {};
    base.linhas.push("Tormenta20" + (b.raca ? " · " + b.raca : "") + (b.classes ? " · " + b.classes : "") + (b.nivel ? " · nível " + U.inteiro(b.nivel, 1) : ""));
    if (!b.pv) return base;
    var conds = (Array.isArray(b.condicoes) ? b.condicoes : []).slice(0, 8).map(function (c) { return { chave: c, nome: D && D.CONDICAO[c] ? D.CONDICAO[c].nome : c, ativa: true }; });
    if (b.sangrando) conds.unshift({ chave: "sangrando", nome: "Sangrando", ativa: true });
    base.condicoes = condicoesDoCartao(conds);
    base.estatisticas = [
      { chave: "pv", rotulo: "PV", valor: U.inteiro(b.pv.atual, 0) + "/" + U.inteiro(b.pv.max, 0) + (b.pv.temp ? " (+" + b.pv.temp + ")" : "") },
      { chave: "pm", rotulo: "PM", valor: U.inteiro(b.pm.atual, 0) + "/" + U.inteiro(b.pm.max, 0) },
      { chave: "defesa", rotulo: "Defesa", valor: String(U.inteiro(b.defesa, 10)) },
      { chave: "iniciativa", rotulo: "Iniciativa", valor: (b.iniciativa >= 0 ? "+" : "") + U.inteiro(b.iniciativa, 0) },
    ];
    return base;
  }

  /* Ordem II (v9.0): perfil, ocupação/vocação e nível identificam; PV,
     PD, armadura, pavor e condições vêm do resumo calculado no SERVIDOR
     com o motor (e seguem "Esconder status dos jogadores"). v9.4: regras
     unificadas — o cartão mostra a ambientação, não um perfil de regras. */
  function resumirOrdem2(p, base) {
    var K = global.RAMAOrdem2Catalogo, RG = global.RAMAOrdem2;
    var x = p.ordem2 && typeof p.ordem2 === "object" ? p.ordem2 : {};
    var pr = K && K.AMBIENTACOES && K.AMBIENTACOES[x.ambientacao] ? K.AMBIENTACOES[x.ambientacao].curto : "";
    base.linhas.push("Ordem II" + (pr ? " (" + pr + ")" : "") + (x.perfilNome ? " · " + x.perfilNome : "") + (x.ocupacao ? " · " + x.ocupacao : "") + (x.nivel ? " · nível " + U.inteiro(x.nivel, 1) : ""));
    if (!x.pv) return base;
    var conds = (Array.isArray(x.condicoes) ? x.condicoes : []).filter(function (c) { return c !== "pavor"; }).slice(0, 8).map(function (c) { return { chave: c, nome: RG && RG.NOMES_CONDICAO[c] ? RG.NOMES_CONDICAO[c] : c, ativa: true }; });
    if (x.pavor) conds.unshift({ chave: "pavor", nome: "Pavor d" + x.pavor, ativa: true });
    base.condicoes = condicoesDoCartao(conds);
    base.estatisticas = [
      { chave: "pv", rotulo: "PV", valor: U.inteiro(x.pv.atual, 0) + "/" + U.inteiro(x.pv.max, 0) + (x.pv.naoLetal ? " (" + x.pv.naoLetal + " NL)" : "") },
      { chave: "pd", rotulo: "PD", valor: U.inteiro(x.pd.atual, 0) + "/" + U.inteiro(x.pd.max, 0) },
      { chave: "armadura", rotulo: "Armadura", valor: U.inteiro(x.armadura && x.armadura.atual, 0) + "/" + U.inteiro(x.armadura && x.armadura.max, 0) },
    ];
    return base;
  }

  function resumirOrdem(p, base) {
    var bruto = p.ordem && typeof p.ordem === "object" ? p.ordem : {};
    if (!R()) return base;

    /* v9.21.1: com "Esconder status dos jogadores", quem não detalha não
       vê classe, trilha nem NEX/nível (o servidor nem manda) — e o cartão
       não inventa o NEX padrão da ficha normalizada. */
    if (!base.detalhado && p.recursosVisiveis === false) return base;
    var o = R().normalizar(bruto);
    var classe = nomeDoCatalogo(C() && C().CLASSES, o.classe);
    var trilha = nomeDoCatalogo(C() && C().TRILHAS, o.trilha);
    /* A trilha do Sobrevivente mora nas escolhas: só quem recebe a ficha
       inteira a vê. */
    var PR = global.RAMAOrdemProgressao;
    var trilhaS = PR && PR.trilhaSobreviventeDe && C() && C().trilhaSobrevivente ? C().trilhaSobrevivente(PR.trilhaSobreviventeDe(o)) : null;
    if (trilhaS && !trilha) trilha = trilhaS.nome;
    if (classe || trilha) base.linhas.push([classe, trilha].filter(Boolean).join(" · "));

    var t = R().trilho(o);
    var fase = R().faseDe ? R().faseDe(o) : { comum: false };
    /* "Sobrevivente · Estágio 3" / "Mundano · NEX 0%": o estágio é a
       progressão dele; o NEX continua 0% (ou nível 0). */
    var prefixo = fase.comum && fase.perfil === "sobrevivente" ? "Estágio " + fase.estagio + " · " : "";
    base.progressao = prefixo + (t.separado ? t.rotulo + " · NEX " + R().exposicao(o) + "%" : t.rotulo);

    /* Outro jogador da mesa: a identificação e, se o mestre permitir, o
       resumo dos recursos que o servidor mandou — atual e máximo, sem
       controle. Nada é calculado a partir de dado que não veio. */
    if (!base.detalhado) {
      base.recursos = (Array.isArray(p.recursos) ? p.recursos : []).map(function (rec) {
        var def = rec && RECURSOS_DE_ORDEM[rec.chave];
        if (!def) return null;
        var maximo = U.inteiro(rec.maximo, 0);
        return {
          chave: "recurso/" + rec.chave, alvo: "recurso", itemId: rec.chave, campo: "atual",
          rotulo: def.rotulo, nome: def.nome, cor: def.cor,
          atual: U.inteiro(rec.atual, maximo), maximo: maximo,
          minimo: PISO_ORDEM, teto: maximo, cru: null,
        };
      }).filter(Boolean);
      base.condicoes = condicoesDoCartao(p.condicoes);
      return base;
    }

    var itens = (p.inventario && Array.isArray(p.inventario.itens) ? p.inventario.itens : [])
      .map(function (i) { return F() ? F().normalizarItem(i) : i; })
      .filter(Boolean);
    var inventario = { limite: 0, itens: itens };
    var c = R().calcular(o, inventario);

    base.atributos = (C() ? C().ATRIBUTOS : []).map(function (a) {
      return { sigla: a.sigla, nome: a.nome, valor: R().atributo(o, a.chave) };
    });

    var recursos = [
      { chave: "pv", rotulo: "PV", nome: "Pontos de vida", cor: "vida", conta: c.pv, atual: c.atual.pv },
    ];
    if (c.determinacao) {
      recursos.push({ chave: "pd", rotulo: "PD", nome: "Pontos de determinação", cor: "esforco", conta: c.pd, atual: c.atual.pd });
    } else {
      recursos.push({ chave: "pe", rotulo: "PE", nome: "Pontos de esforço", cor: "esforco", conta: c.pe, atual: c.atual.pe });
      recursos.push({ chave: "san", rotulo: "SAN", nome: "Sanidade", cor: "sanidade", conta: c.san, atual: c.atual.san });
    }

    base.recursos = recursos.map(function (r) {
      var guardado = o.recursos ? o.recursos[r.chave] : null;
      return {
        chave: "recurso/" + r.chave,
        alvo: "recurso",
        itemId: r.chave,
        campo: "atual",
        rotulo: r.rotulo,
        nome: r.nome,
        cor: r.cor,
        atual: r.atual,
        maximo: r.conta.total,
        minimo: PISO_ORDEM,
        teto: r.conta.total,
        /* O valor como está GUARDADO (null = nunca foi tocado, vale o
           máximo). É com ele que um conflito é conferido. */
        cru: guardado === undefined ? null : guardado,
      };
    });

    base.resumoCalculado = R().resumoDeRecursos ? R().resumoDeRecursos(o) : null;
    if (base.resumoCalculado && p.resumoRecursos !== undefined) {
      var guardado = p.resumoRecursos;
      base.resumoDesatualizado = !guardado ||
        guardado.pv !== base.resumoCalculado.pv ||
        (guardado.pe === undefined ? null : guardado.pe) !== base.resumoCalculado.pe ||
        (guardado.san === undefined ? null : guardado.san) !== base.resumoCalculado.san ||
        (guardado.pd === undefined ? null : guardado.pd) !== (base.resumoCalculado.pd === undefined ? null : base.resumoCalculado.pd);
    }
    base.condicoes = CD() ? condicoesDoCartao(CD().resumoPublico(o.condicoes)) : [];

    base.estatisticas = [
      { chave: "defesa", rotulo: "Defesa", valor: String(c.defesa.total) },
      { chave: "bloqueio", rotulo: "Bloqueio", valor: String(c.bloqueio.total) },
      { chave: "esquiva", rotulo: "Esquiva", valor: String(c.esquiva.total) },
      { chave: "limitePe", rotulo: c.determinacao ? "PD por turno" : "PE por turno", valor: String(c.limitePe.total) },
      { chave: "deslocamento", rotulo: "Deslocamento", valor: c.deslocamento.total + " m" },
    ];
    return base;
  }

  function resumirUniversal(p, base) {
    if (p.classe) base.linhas.push(U.texto(p.classe));
    if (p.origem) base.linhas.push(U.texto(p.origem));

    base.atributos = (Array.isArray(p.atributos) ? p.atributos : []).map(function (a) {
      return { sigla: U.texto(a.sigla) || U.texto(a.nome).slice(0, 3).toUpperCase(), nome: U.texto(a.nome), valor: U.inteiro(a.valor, 0) };
    });

    var outros = 0;
    base.recursos = (Array.isArray(p.status) ? p.status : []).map(function (s) {
      var maximo = U.inteiro(s.maximo, 0);
      return {
        chave: "status/" + s.id,
        alvo: "status",
        itemId: s.id,
        campo: "atual",
        rotulo: U.texto(s.nome) || "Status",
        nome: U.texto(s.nome) || "Status",
        cor: (function () {
          var cor = corDoStatus(s.nome, outros);
          if (CORES_UNIVERSAIS.indexOf(cor) >= 0) outros++;
          return cor;
        })(),
        atual: U.inteiro(s.atual, 0),
        maximo: maximo,
        minimo: PISO_UNIVERSAL,
        teto: maximo > 0 ? maximo : TETO_SEM_MAXIMO,
        cru: s.atual === undefined ? null : s.atual,
      };
    });
    return base;
  }

  /* ---------------- barra ---------------- */

  /* Quanto da barra pintar, de 0 a 100. O número mostrado continua o de
     verdade: esta conta só decide a largura. Máximo 0 com atual positivo
     enche; negativo ou máximo 0 sem nada fica vazio. */
  function preenchimento(atual, maximo) {
    var a = Number(atual);
    var m = Number(maximo);
    if (!Number.isFinite(a) || a <= 0) return 0;
    if (!Number.isFinite(m) || m <= 0) return 100;
    return Math.max(0, Math.min(100, Math.round((a / m) * 1000) / 10));
  }

  /* ---------------- edição direta ---------------- */

  /* Um número inteiro, dentro dos limites do recurso. Vazio, texto,
     decimal ou fora da faixa é recusado com o motivo — nunca vira zero. */
  function validarEntrada(texto, recurso) {
    var bruto = U.texto(texto).trim().replace(/^\+/, "").replace("−", "-");
    if (!bruto) return { ok: false, mensagem: "Digite um número." };
    if (!/^-?\d+$/.test(bruto)) return { ok: false, mensagem: "Use um número inteiro, como 12 ou -3." };
    var n = parseInt(bruto, 10);
    if (n < recurso.minimo) return { ok: false, mensagem: "O mínimo é " + recurso.minimo + "." };
    if (n > recurso.teto) return { ok: false, mensagem: "O máximo é " + recurso.teto + "." };
    return { ok: true, valor: n };
  }

  function limitar(valor, recurso) {
    return Math.max(recurso.minimo, Math.min(recurso.teto, U.inteiro(valor, 0)));
  }

  /* ---------------- concorrência ---------------- */

  /* O valor guardado de um recurso numa listagem nova. */
  function valorGuardado(p, recurso) {
    if (!p) return undefined;
    if (recurso.alvo === "recurso") {
      var rec = p.ordem && p.ordem.recursos;
      if (!rec) return null;
      return rec[recurso.itemId] === undefined ? null : rec[recurso.itemId];
    }
    var s = (Array.isArray(p.status) ? p.status : []).filter(function (x) { return String(x.id) === String(recurso.itemId); })[0];
    return s ? (s.atual === undefined ? null : s.atual) : undefined;
  }

  /* Depois de um conflito de revisão: reenviar só se ESTE recurso não
     mudou no servidor desde que o mestre começou a mexer. Se mudou (o
     jogador gastou PE na ficha), o ajuste do mestre não sobrescreve. */
  function podeReenviar(pNovo, recurso, base) {
    var agora = valorGuardado(pNovo, recurso);
    if (agora === undefined) return false;
    var normal = function (v) { return v === null || v === undefined ? null : U.inteiro(v, null); };
    return normal(agora) === normal(base);
  }

  registrar("ordem", resumirOrdem);
  registrar("oblivio", resumirOblivio);
  registrar("vampiro", resumirVampiro);
  registrar("goblins", resumirGoblins);
  registrar("brutal", resumirBrutal);
  registrar("tormenta20", resumirTormenta20);
  registrar("hda", resumirHda);
  registrar("ordem2", resumirOrdem2);
  registrar("universal", resumirUniversal);

  global.RAMAPainelMesa = {
    registrar: registrar,
    PISO_ORDEM: PISO_ORDEM,
    PISO_UNIVERSAL: PISO_UNIVERSAL,
    resumir: resumir,
    condicoesDoCartao: condicoesDoCartao,
    preenchimento: preenchimento,
    validarEntrada: validarEntrada,
    limitar: limitar,
    valorGuardado: valorGuardado,
    podeReenviar: podeReenviar,
  };
})(typeof window !== "undefined" ? window : globalThis);
