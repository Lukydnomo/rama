/* =====================================================================
   R.A.M.A. — Ordem Paranormal I · exceções e revisões da mesa
   ---------------------------------------------------------------------
   As regras do RPG são a referência, e a mesa decide. Este arquivo diz o
   que as regras esperavam, o que a ficha tem e onde os dois divergem — e
   aplica as revisões sem recriar o personagem.

     criação       atributos e perícias como foram escolhidos, com a
                   procedência de cada perícia (origem, classe, livre)
     graus         a revisão manual de uma perícia é o novo ponto de
                   partida dela (grausRevisados, em progressao.js)
     situação      ativas(): o que contraria as regras AGORA. É sempre
                   recalculado: uma exceção resolvida sai daqui e continua
                   no histórico (js/registros.js)
     histórico     foto() e diferencas(): o que mudou na construção entre
                   dois momentos, em texto para o registro

   Os limites de progressão (NEX 99%, nível 20, estágio 5) não são
   tratados aqui de propósito: eles continuam valendo.

   Só cálculo: quem mostra é js/ordem/telas/ficha-revisao.js.
   ===================================================================== */

(function (global) {
  "use strict";

  function C() { return global.RAMAOrdemCatalogo; }
  function R() { return global.RAMAOrdemRegras; }
  function E() { return global.RAMAOrdemProgressao; }

  var FONTE_ATRIBUTOS = "Ordem Paranormal RPG, p. 14";
  var FONTE_AUMENTO = "Ordem Paranormal RPG, p. 26";
  var FONTE_ORIGEM = "Ordem Paranormal RPG, p. 22";
  var FONTE_ORIGENS = "Ordem Paranormal RPG, p. 16";
  var FONTE_CLASSE = "Ordem Paranormal RPG, p. 39";
  var FONTE_CARGA = "Ordem Paranormal RPG, p. 53";
  var FONTE_GRAUS = "Ordem Paranormal RPG, p. 40";

  function lista(v) { return Array.isArray(v) ? v : []; }
  function unicos(l) { return l.filter(function (k, i, t) { return k && t.indexOf(k) === i; }); }
  function nome(k) { var p = C().pericia(k); return p ? p.nome : k; }
  function nomes(l) { return l.map(nome).join(", "); }
  function nomeDoAtributo(k) { var a = C().ATRIBUTOS.filter(function (x) { return x.chave === k; })[0]; return a ? a.nome : k; }
  function nomeDoGrau(k) { return (C().grau(k) || {}).nome || k; }
  function plural(n, um, varios) { return n + " " + (n === 1 ? um : varios); }
  function divergencia(codigo, regra, esperado, escolhido, fonte, resolver) {
    return { codigo: codigo, regra: regra, esperado: esperado, escolhido: escolhido, fonte: fonte || "", resolver: resolver || null };
  }

  /* =================================================================
     ATRIBUTOS DA CRIAÇÃO
     -----------------------------------------------------------------
     regra = { pontos, reducoes, pontoPorReducao, fonte,
               porAtributo: { for: { base, maximo } } }
     A mesma conta da criação, para a ficha saber depois se a
     distribuição continua fora do previsto.
     ================================================================= */

  function saldo(atributos, regra) {
    var gastos = 0, reducoes = 0, acima = [];
    C().ATRIBUTOS.forEach(function (a) {
      var v = Number(atributos && atributos[a.chave]) || 0;
      var x = (regra.porAtributo && regra.porAtributo[a.chave]) || { base: 1, maximo: 3 };
      if (v < x.base) reducoes += x.base - v; else gastos += v - x.base;
      if (v > x.maximo) acima.push({ atributo: a.chave, nome: a.nome, valor: v, maximo: x.maximo });
    });
    return {
      disponivel: regra.pontos + Math.min(reducoes, regra.reducoes) * regra.pontoPorReducao,
      gastos: gastos, reducoes: reducoes, reducoesDemais: reducoes > regra.reducoes, acima: acima,
    };
  }

  function divergenciasDeAtributos(atributos, regra) {
    if (!regra) {
      /* Ficha sem a criação registrada: só dá para afirmar o limite do livro. */
      return C().ATRIBUTOS.filter(function (a) { return (Number(atributos && atributos[a.chave]) || 0) > C().GERACAO_ATRIBUTOS.maximoPorAumento; }).map(function (a) {
        return divergencia("atributo:" + a.chave, a.nome + " não passa de " + C().GERACAO_ATRIBUTOS.maximoPorAumento + ".", "até " + C().GERACAO_ATRIBUTOS.maximoPorAumento, String(atributos[a.chave]), FONTE_AUMENTO, { tipo: "atributo", chave: a.chave });
      });
    }
    var s = saldo(atributos, regra);
    var fonte = regra.fonte || FONTE_ATRIBUTOS;
    var saida = [];
    if (s.gastos !== s.disponivel) {
      var dif = s.gastos - s.disponivel;
      saida.push(divergencia("atributos:pontos", "A criação distribui " + plural(s.disponivel, "ponto", "pontos") + " de atributo.", String(s.disponivel),
        s.gastos + " (" + plural(Math.abs(dif), "ponto", "pontos") + (dif > 0 ? " a mais" : " a menos") + ")", fonte, { tipo: "atributos" }));
    }
    if (s.reducoesDemais) saida.push(divergencia("atributos:reducoes", "Só um atributo pode ir a 0 para render um ponto extra.", plural(regra.reducoes, "redução", "reduções"), plural(s.reducoes, "redução", "reduções"), fonte, { tipo: "atributos" }));
    s.acima.forEach(function (x) {
      saida.push(divergencia("atributo:" + x.atributo, x.nome + " começa em no máximo " + x.maximo + ".", "até " + x.maximo, String(x.valor), fonte, { tipo: "atributo", chave: x.atributo }));
    });
    return saida;
  }

  /* Muda os valores da ficha. A distribuição da criação fica como
     referência — numa ficha anterior a isto, são os valores de antes da
     primeira revisão. É para ela que "voltar ao valor da criação" volta. */
  function revisarAtributos(ordem, valores) {
    var cr = Object.assign({}, ordem.criacao || {});
    if (!cr.atributos) cr.atributos = Object.assign({}, ordem.atributos);
    ordem.criacao = cr;
    ordem.atributos = Object.assign({}, ordem.atributos);
    C().ATRIBUTOS.forEach(function (a) {
      if (valores[a.chave] === undefined) return;
      ordem.atributos[a.chave] = Math.max(0, Math.min(R().ATRIBUTO_MAXIMO, Number(valores[a.chave]) || 0));
    });
  }

  function atributoDaCriacao(ordem, chave) {
    var a = ordem.criacao && ordem.criacao.atributos;
    return a && a[chave] !== undefined ? a[chave] : null;
  }

  /* =================================================================
     PERÍCIAS DA CRIAÇÃO
     ================================================================= */

  /* O que a classe dá na criação. Quem virou agente por treinamento foi
     criado com a classe anterior: as perícias da nova vêm da transição. */
  function regraDaClasse(ordem) {
    var fase = R().faseDe(ordem);
    return C().periciasDaClasse(fase.anterior || ordem.classe, !!R().trilho(ordem).porPatente);
  }

  function treinadasNaFicha(ordem) {
    return Object.keys(ordem.pericias || {}).filter(function (k) { return C().pericia(k) && C().grau(ordem.pericias[k]).bonus > 0; });
  }

  /* De onde veio cada perícia treinada na base da ficha. Sem o registro da
     criação (fichas antigas e importadas), a origem e a classe do catálogo
     explicam o que dá, e o resto entra como escolha livre — `deduzida`. */
  function procedencia(ordem) {
    var tem = treinadasNaFicha(ordem);
    function daFicha(l) { return unicos(lista(l)).filter(function (k) { return tem.indexOf(k) >= 0; }); }
    var org = C().origem(ordem.origem);
    var origem = daFicha(lista(ordem.periciasDaOrigem).length ? ordem.periciasDaOrigem : (org ? org.pericias : []));
    var cr = ordem.criacao;
    if (cr && Array.isArray(cr.livres)) {
      var classe = daFicha(cr.classe), livres = daFicha(cr.livres);
      var outras = tem.filter(function (k) { return origem.indexOf(k) < 0 && classe.indexOf(k) < 0 && livres.indexOf(k) < 0; });
      return { origem: origem, classe: classe, livres: livres.concat(outras), deduzida: false };
    }
    var rc = regraDaClasse(ordem);
    var deClasse = lista(rc.periciasFixas).filter(function (k) { return tem.indexOf(k) >= 0; });
    lista(rc.periciasEscolhaObrigatoria).forEach(function (par) {
      var possiveis = lista(par.entre).filter(function (k) { return tem.indexOf(k) >= 0 && deClasse.indexOf(k) < 0; });
      var escolhida = possiveis.filter(function (k) { return origem.indexOf(k) < 0; })[0] || possiveis[0];
      if (escolhida) deClasse.push(escolhida);
    });
    return {
      origem: origem, classe: deClasse, deduzida: true,
      livres: tem.filter(function (k) { return origem.indexOf(k) < 0 && deClasse.indexOf(k) < 0; }),
    };
  }

  function quantasLivres(ordem) {
    var l = regraDaClasse(ordem).periciasLivres || { base: 0, atributo: "int" };
    return (Number(l.base) || 0) + (l.atributo ? Number((ordem.atributos || {})[l.atributo]) || 0 : 0);
  }

  /* O que a classe dá e quanto disso a origem já tinha treinado — cada
     repetida dá direito a outra ("escolha outra", p. 22). */
  function distribuicaoDaClasse(rc, p) {
    function daOrigem(k) { return p.origem.indexOf(k) >= 0; }
    var usadas = lista(rc.periciasFixas).slice();
    var repetidas = usadas.filter(daOrigem).length;
    var pares = lista(rc.periciasEscolhaObrigatoria).map(function (par) {
      var entre = lista(par.entre);
      var marcadas = p.classe.filter(function (k) { return entre.indexOf(k) >= 0 && usadas.indexOf(k) < 0; });
      usadas = usadas.concat(marcadas);
      var coberto = marcadas.length ? marcadas.every(daOrigem) : entre.some(daOrigem);
      if (coberto) repetidas++;
      return { entre: entre, marcadas: marcadas, coberto: coberto };
    });
    /* Uma livre que a origem passou a dar (troca de origem) também. */
    repetidas += lista(p.livres).filter(daOrigem).length;
    return { usadas: usadas, pares: pares, repetidas: repetidas };
  }

  /* Onde a escolha de perícias diverge da criação. O que uma
     repetida permite a mais não é divergência. Sem classe ainda (a
     criação em andamento), só a origem é conferida. */
  /* `origem`: a que ainda não está na ficha (janela de troca). */
  function divergenciasDePericias(ordem, p, origem) {
    var saida = [];
    var resolver = { tipo: "pericias" };
    var org = origem || C().origem(ordem.origem);
    var rc = regraDaClasse(ordem);
    var cl = C().classe(R().faseDe(ordem).anterior || ordem.classe);
    var foraDaOrigem = p.classe.concat(p.livres);
    function daOrigem(k) { return p.origem.indexOf(k) >= 0; }
    var dc = distribuicaoDaClasse(rc, p);
    var direitos = dc.repetidas;

    if (org) {
      var fixas = lista(org.pericias);
      var semElas = fixas.filter(function (k) { return !daOrigem(k) && foraDaOrigem.indexOf(k) < 0; });
      if (semElas.length) saida.push(divergencia("pericias:origem-fixas", org.nome + " treina " + nomes(fixas) + ".", nomes(fixas), "sem " + nomes(semElas), FONTE_ORIGEM, resolver));
      var escolhidas = p.origem.filter(function (k) { return fixas.indexOf(k) < 0; });
      var alvo = Number(org.periciasAEscolher) || 0;
      /* Trocar uma fixa que também vem de outra fonte é a regra do "escolha outra". */
      var trocadas = fixas.filter(function (k) { return !daOrigem(k) && foraDaOrigem.indexOf(k) >= 0; }).length;
      var sobra = Math.max(0, escolhidas.length - alvo - trocadas);
      if (escolhidas.length < alvo || sobra > direitos) {
        saida.push(divergencia("pericias:origem", org.nome + (alvo ? " deixa escolher " + plural(alvo, "perícia", "perícias") + "." : " não deixa escolher perícias."), String(alvo),
          escolhidas.length + (escolhidas.length ? " (" + nomes(escolhidas) + ")" : ""), FONTE_ORIGEM, resolver));
      } else {
        direitos -= sobra;
        var foraDaLista = org.periciasOpcoes && !trocadas && !sobra ? escolhidas.filter(function (k) { return org.periciasOpcoes.indexOf(k) < 0; }) : [];
        if (foraDaLista.length) saida.push(divergencia("pericias:origem-opcoes", org.nome + " deixa escolher entre " + nomes(org.periciasOpcoes) + ".", nomes(org.periciasOpcoes), nomes(foraDaLista), FONTE_ORIGEM, resolver));
      }
    }
    if (!cl) return saida;

    var fixasCl = lista(rc.periciasFixas);
    var faltamCl = fixasCl.filter(function (k) { return p.classe.indexOf(k) < 0 && !daOrigem(k); });
    if (faltamCl.length) saida.push(divergencia("pericias:classe-fixas", cl.nome + " treina " + nomes(fixasCl) + ".", nomes(fixasCl), "sem " + nomes(faltamCl), FONTE_CLASSE, resolver));
    dc.pares.forEach(function (par, i) {
      if (par.marcadas.length === 1 || (!par.marcadas.length && par.coberto)) return;
      saida.push(divergencia("pericias:classe-par-" + i, cl.nome + " treina uma entre " + nomes(par.entre) + ".", "uma", par.marcadas.length ? nomes(par.marcadas) : "nenhuma", FONTE_CLASSE, resolver));
    });
    var foraDaClasse = p.classe.filter(function (k) { return dc.usadas.indexOf(k) < 0; });
    if (foraDaClasse.length) saida.push(divergencia("pericias:classe-extras", cl.nome + " não treina " + nomes(foraDaClasse) + ".", "nenhuma além das da classe", nomes(foraDaClasse), FONTE_CLASSE, resolver));

    var alvoL = quantasLivres(ordem);
    if (p.livres.length < alvoL || p.livres.length > alvoL + direitos) {
      var dif = p.livres.length - alvoL;
      saida.push(divergencia("pericias:livres", cl.nome + " dá " + plural(alvoL, "perícia livre", "perícias livres") + " com este Intelecto.", String(alvoL),
        p.livres.length + " (" + Math.abs(dif) + (dif > 0 ? " a mais" : " a menos") + ")", FONTE_CLASSE, resolver));
    }
    return saida;
  }

  /* Quantas livres a mais a pessoa pode escolher por causa das repetidas. */
  function livresPorRepeticao(ordem, p) { return distribuicaoDaClasse(regraDaClasse(ordem), p).repetidas; }

  /* Troca as perícias da criação. Só sai da ficha o treino que nenhuma das
     fontes dá mais; um grau posto à mão acima de Treinado fica (a revisão
     das escolhas não é quem o deu). Escolhas, recursos, inventário e o
     resto da ficha não são tocados. Devolve { entram, saem, mantidas }. */
  function aplicarPericias(ordem, p) {
    var antes = treinadasNaFicha(ordem);
    var novas = { origem: unicos(lista(p.origem)), classe: unicos(lista(p.classe)), livres: unicos(lista(p.livres)) };
    var fica = unicos(novas.origem.concat(novas.classe, novas.livres));
    var pericias = Object.assign({}, ordem.pericias || {});
    var mantidas = [];
    antes.forEach(function (k) {
      if (fica.indexOf(k) >= 0) return;
      if (pericias[k] === "treinado") delete pericias[k]; else mantidas.push(k);
    });
    fica.forEach(function (k) { if (C().pericia(k) && !pericias[k]) pericias[k] = "treinado"; });
    var cr = Object.assign({}, ordem.criacao || {});
    /* Ficha sem a procedência guardada: o que já divergia antes desta
       revisão é herança, não uma exceção que alguém aceitou aqui. */
    if (!Array.isArray(cr.livres)) {
      cr.herdadas = Object.assign({}, cr.herdadas);
      divergenciasDePericias(ordem, procedencia(ordem)).forEach(function (d) { cr.herdadas[d.codigo] = d.escolhido; });
    }
    ordem.pericias = pericias;
    ordem.periciasDaOrigem = novas.origem;
    cr.classe = novas.classe;
    cr.livres = novas.livres.concat(mantidas);
    ordem.criacao = cr;
    /* Idade Variada: a perícia que a origem deixou de dar pode ter voltado
       por outra fonte — aí ela é treinada de verdade. */
    if (ordem.idade && lista(ordem.idade.periciasNaoRecebidas).length) {
      var nr = ordem.idade.periciasNaoRecebidas.filter(function (k) { return novas.origem.indexOf(k) >= 0 && novas.classe.indexOf(k) < 0 && novas.livres.indexOf(k) < 0; });
      ordem.idade = Object.assign({}, ordem.idade);
      if (nr.length) ordem.idade.periciasNaoRecebidas = nr; else delete ordem.idade.periciasNaoRecebidas;
    }
    return {
      entram: fica.filter(function (k) { return antes.indexOf(k) < 0; }),
      saem: antes.filter(function (k) { return fica.indexOf(k) < 0 && mantidas.indexOf(k) < 0; }),
      mantidas: mantidas,
    };
  }

  /* =================================================================
     O IMPACTO DE UMA REVISÃO
     -----------------------------------------------------------------
     O que deixa de cumprir requisito por causa dela: escolhas da
     progressão, aquisições extras e a trilha. A pessoa corrige depois (a
     Progressão mostra) ou mantém como exceção.
     ================================================================= */

  function impacto(antes, depois, contexto) {
    var a = E().estado(antes, contexto), d = E().estado(depois, contexto);
    var saida = [];
    if (!a || !d) return saida;
    Object.keys(d.avaliacoes).forEach(function (id) {
      var x = a.avaliacoes[id], y = d.avaliacoes[id];
      if (!x || !x.valido || !x.completo || (y.valido && y.completo) || y.fora) return;
      var r = lista(depois.escolhas).filter(function (e) { return e.id === id; })[0];
      saida.push({ tipo: "escolha", id: id, nome: r ? r.nome || r.tipo : "Uma escolha", etapa: y.vaga ? y.vaga.rotuloEtapa : "", motivos: y.motivos.concat(y.faltam.map(function (f) { return "Falta: " + f + "."; })), aceitavel: !!E().divergenciasAceitaveis(y) });
    });
    lista(d.extras).forEach(function (y) {
      var x = lista(a.extras).filter(function (e) { return e.ref === y.ref; })[0];
      if (x && x.valido && !y.valido) saida.push({ tipo: "extra", id: y.ref, nome: y.nome, etapa: y.rotuloEtapa, motivos: y.motivos.slice(), aceitavel: !y.motivos.some(E().ehProblemaTecnico) });
    });
    function motivoDaTrilha(est) { return est.pendencias.filter(function (p) { return p.tipo === "trilha" && p.situacao === "invalida"; })[0] || null; }
    var t = motivoDaTrilha(d);
    if (t && !motivoDaTrilha(a)) saida.push({ tipo: "trilha", id: depois.trilha, nome: (C().trilha(depois.trilha) || {}).nome || "Trilha", etapa: t.rotuloEtapa, motivos: lista(t.motivos).slice(), aceitavel: true });
    return saida;
  }

  /* Mantém como exceção da mesa o que a revisão deixou fora das regras. */
  function aceitarImpacto(ordem, itens) {
    itens.filter(function (x) { return x.aceitavel; }).forEach(function (x) {
      if (x.tipo === "escolha") E().definirIgnorarRequisitos(ordem, x.id, true);
      else if (x.tipo === "extra") {
        ordem.extras = lista(ordem.extras).map(function (e) { return e.ref === x.id && !e.excecao ? Object.assign({}, e, { excecao: { motivo: "Mantido pela mesa ao revisar a ficha" } }) : e; });
      } else if (x.tipo === "trilha") E().definirExcecao(ordem, "trilha", x.id);
    });
  }

  /* =================================================================
     A SITUAÇÃO ATUAL
     -----------------------------------------------------------------
     As divergências que valem agora. `resolver` diz o que desfaz cada
     uma. Escolha válida — por suplemento, poder ou Homebrew — não aparece:
     quem diz se ela é válida é o mesmo motor que a ficha usa.
     ================================================================= */

  function ativas(ordem, contexto) {
    if (!ordem) return [];
    var est = E().estado(ordem, contexto);
    var saida = divergenciasDeAtributos(ordem.atributos, ordem.criacao && ordem.criacao.regra);
    var cr = ordem.criacao || {};
    var herdadas = cr.herdadas || {};
    if (Array.isArray(cr.livres)) {
      saida = saida.concat(divergenciasDePericias(ordem, procedencia(ordem)).filter(function (d) { return herdadas[d.codigo] !== d.escolhido; }));
      if (!ordem.origem && cr.regra) saida.push(divergencia("pericias:origem-ausente", "Todo personagem tem uma origem.", "uma origem", "nenhuma", FONTE_ORIGENS, { tipo: "origem" }));
    }
    if (ordem.excecoes && ordem.excecoes.carga) saida.push(divergencia("carga", "A carga máxima é o dobro da capacidade.", "até o máximo", "a ficha pode passar dele", FONTE_CARGA, { tipo: "carga" }));
    companheiros(contexto).forEach(function (x) {
      x.r.excecoes.forEach(function (e) { saida.push(divergencia("companheiro:" + x.id + ":" + e.id, x.nome + " — " + e.rotulo + ": " + e.texto, "", "mantido pela mesa", "", { tipo: "companheiro" })); });
    });
    if (global.RAMAOrdemIdade) global.RAMAOrdemIdade.excecoes(ordem).forEach(function (d) { saida.push(divergencia(d.codigo, d.regra, d.esperado, d.escolhido, d.fonte, { tipo: "idade" })); });
    var rev = ordem.grausRevisados || {};
    if (Object.keys(rev).length && est) {
      var oficiais = E().grausOficiais(ordem, contexto);
      Object.keys(rev).forEach(function (k) {
        if (est.graus[k] === oficiais[k]) return;
        saida.push(divergencia("grau:" + k, "O grau de " + nome(k) + " vem das fontes da ficha.", nomeDoGrau(oficiais[k]), nomeDoGrau(est.graus[k]) + " (ajuste da mesa)", FONTE_GRAUS, { tipo: "grau", chave: k }));
      });
    }
    if (est) {
      lista(ordem.escolhas).forEach(function (r) {
        var av = est.avaliacoes[r.id];
        if (!av || !av.mantidaPelaMesa) return;
        saida.push(divergencia("escolha:" + r.id, av.motivos.join(" "), "cumprir a regra", (r.nome || r.tipo) + (av.vaga ? " (" + av.vaga.rotuloEtapa + ")" : ""), "", { tipo: "escolha", id: r.id }));
      });
      lista(est.extras).forEach(function (x) {
        if (!x.mantidaPorExcecao) return;
        saida.push(divergencia("extra:" + x.ref, x.motivos.join(" "), "cumprir a regra", x.nome, "", { tipo: "extra", ref: x.ref }));
      });
      if (est.trilhaMantida) saida.push(divergencia("trilha", "Requisito da trilha: " + est.trilhaMantida.join("; ") + ".", "cumprir o requisito", (C().trilha(ordem.trilha) || {}).nome || "", "", { tipo: "trilha" }));
    }
    return saida;
  }

  /* =================================================================
     FOTO E DIFERENÇAS
     -----------------------------------------------------------------
     A construção do personagem num mapa { alvo: { v, t } }: `v` compara,
     `t` é o texto. Fica de fora o que é jogo — recursos, condições,
     turnos — e o próprio NEX, nível e estágio (subir não é revisão; a
     etapa vai no registro).
     ================================================================= */

  var AUSENTE = {
    carga: "até o máximo", trilha: "em aberto",
    grau: "pelas regras", pericia: "destreinada", escolha: "em aberto", ajuste: "sem ajuste", extra: "não tinha", heranca: "o padrão",
    desligada: "valendo", regra: "desligada", atributoDaPericia: "o padrão", extraDaPericia: "+0", defesa: "+0", ritual: "não tinha",
  };

  /* Os companheiros animais ficam em ficha.aliados: o contexto os traz. */
  function companheiros(contexto) {
    var M = global.RAMAOrdemCompanheiro;
    return (M && contexto ? lista(contexto.aliados) : []).filter(function (a) { return a && a.id && a.tipo === "companheiro" && a.companheiro; })
      .map(function (a) { var r = M.calcular(a.companheiro); return { id: a.id, r: r, c: r.c, nome: r.c.nome || "Companheiro" }; });
  }
  function textoDaEscolhaDele(v) {
    var M = global.RAMAOrdemCompanheiro;
    function um(x) { var p = M.pericia(x) || M.poderGeral(x) || M.paranormal(x); return p ? p.nome : (nomeDoAtributo(x) || x); }
    return Array.isArray(v) ? v.map(um).join(", ") : (v && typeof v === "object" ? JSON.stringify(v) : um(String(v)));
  }

  function foto(ordem, contexto) {
    var f = {};
    if (!ordem) return f;
    if (ordem.excecoes && ordem.excecoes.carga) f.carga = { v: "sim", t: "pode passar" };
    companheiros(contexto).forEach(function (x) {
      var b = "companheiro:" + x.id, M = global.RAMAOrdemCompanheiro;
      function por(campo, v, t, rotulo) { f[b + ":" + campo] = { v: JSON.stringify(v), t: t, r: x.nome + " — " + rotulo }; }
      f[b] = { v: "sim", t: "na ficha", r: "Companheiro " + x.nome };
      por("porte", [x.c.porteInicial, x.c.portePlanejado], x.r.porteInicial.nome, "porte inicial");
      por("atributos", [x.c.distribuicao, x.c.zerado], M.ATRIBUTOS.map(function (a) { return a.sigla + " " + M.atributosIniciais(x.c)[a.chave]; }).join(" · "), "atributos de criação");
      if (x.r.origem) por("origem", x.c.origem, x.r.origem.nome, "origem");
      if (x.r.especializacao) por("especializacao", x.c.especializacao, x.r.especializacao.nome, "especialização");
      x.r.vagas.forEach(function (v) { if (x.c.escolhas[v.id] !== undefined) por("escolha:" + v.id, x.c.escolhas[v.id], textoDaEscolhaDele(x.c.escolhas[v.id]), v.rotulo); });
    });
    function por(alvo, v, t) { f[alvo] = { v: typeof v === "string" ? v : JSON.stringify(v), t: t }; }
    C().ATRIBUTOS.forEach(function (a) { var n = Number((ordem.atributos || {})[a.chave]) || 0; por("atributo:" + a.chave, n, String(n)); });
    if (ordem.classe) por("classe", ordem.classe, (C().classe(ordem.classe) || {}).nome || ordem.classe);
    if (ordem.origem) por("origem", ordem.origem, (C().origem(ordem.origem) || {}).nome || ordem.origem);
    if (ordem.trilha) por("trilha", ordem.trilha, ((C().trilha(ordem.trilha) || {}).nome || ordem.trilha) + (ordem.excecoes && ordem.excecoes.trilha === ordem.trilha ? " (exceção da mesa)" : ""));
    treinadasNaFicha(ordem).forEach(function (k) { por("pericia:" + k, ordem.pericias[k], nomeDoGrau(ordem.pericias[k])); });
    Object.keys(ordem.grausRevisados || {}).forEach(function (k) { por("grau:" + k, ordem.grausRevisados[k].grau, nomeDoGrau(ordem.grausRevisados[k].grau)); });
    lista(ordem.escolhas).forEach(function (r) {
      por("escolha:" + r.etapa, [r.valor, r.opcoes, !!r.ignorarRequisitos], (r.nome || "registrada") + (r.ignorarRequisitos ? " (mantida pela mesa)" : ""));
    });
    var af = ordem.afinidade || {};
    if (af.elemento) por("afinidade", [af.elemento, af.nomeOutro], af.elemento === "outro" ? af.nomeOutro : ((C().elemento(af.elemento) || {}).nome || af.elemento));
    /* Ajustes e regras da mesa desta ficha: a operação e a modalidade de
       herança. Recalcular não muda nada aqui — só a configuração conta. */
    var MS = global.RAMAOrdemMesa, Rg = global.RAMAOrdemRegras;
    lista(ordem.ajustes).forEach(function (a) {
      var desc = MS ? MS.descrever(a) : (a.valor > 0 ? "+" : "") + a.valor;
      f["ajuste:" + a.id] = {
        v: JSON.stringify([a.alvo, a.operacao || "somar", a.valor, a.fator, a.formula, a.arredondar || "", a.motivo, a.ativo === false]),
        t: desc + (a.motivo ? " — " + a.motivo : "") + (a.ativo === false ? " (desativada)" : ""),
        r: "Ajuste da mesa — " + (Rg && Rg.rotuloDoAlvo ? Rg.rotuloDoAlvo(a.alvo, ordem) : a.alvo),
      };
    });
    Object.keys(ordem.heranca || {}).forEach(function (k) {
      var h = ordem.heranca[k] || {};
      f["heranca:" + k] = {
        v: JSON.stringify([h.modo, !!h.antes]),
        t: (MS && MS.MODOS[h.modo] ? MS.MODOS[h.modo] : h.modo) + (h.antes ? " (antes da campanha)" : ""),
        r: "Herança da campanha — " + (Rg && Rg.rotuloDoAlvo ? Rg.rotuloDoAlvo(k, ordem) : k),
      };
    });
    lista(ordem.extras).forEach(function (x) { por("extra:" + x.ref, [x.tipo, x.chave, x.opcoes, x.atributo, x.valor, x.pericia, x.grau, !!x.excecao], (x.nome || x.chave) + (x.excecao ? " (exceção: " + x.excecao.motivo + ")" : "")); });
    lista(ordem.excluidas).forEach(function (x) { if (x && x.aquisicao) por("desligada:" + x.aquisicao, "excluida", "fora da ficha"); });
    lista(ordem.personalizacoes).forEach(function (x) { if (x && x.aquisicao && x.efeitos === "desativados") por("desligada:" + x.aquisicao, "desligada", "efeitos desligados"); });
    Object.keys(ordem.opcionais || {}).forEach(function (k) {
      var v = ordem.opcionais[k];
      if (v === true || v === "true") por("regra:" + k, "sim", "ligada");
      else if (typeof v === "string" && v) por("regra:" + k, v, v);
    });
    Object.keys(ordem.periciasAjustes || {}).forEach(function (k) {
      var a = ordem.periciasAjustes[k] || {};
      if (a.atributo) por("atributoDaPericia:" + k, a.atributo, nomeDoAtributo(a.atributo));
      if (Number(a.extra)) por("extraDaPericia:" + k, Number(a.extra), (a.extra > 0 ? "+" : "") + a.extra);
    });
    Object.keys(ordem.bonusExtra || {}).forEach(function (k) { var n = Number(ordem.bonusExtra[k]) || 0; if (n) por("defesa:" + k, n, (n > 0 ? "+" : "") + n); });
    lista(ordem.registrosDeRitual).forEach(function (r) { if (r && r.id) por("ritual:" + r.id, [r.ritualId, r.tipo], r.nome || "ritual"); });
    var id = ordem.idade || {};
    var mesa = (id.mesa || {}).desvantagens;
    if (lista(id.desvantagens).length || mesa) por("idade:desvantagens", [id.desvantagens, mesa || 0], plural(lista(id.desvantagens).length, "desvantagem", "desvantagens") + (mesa ? " (combinado da mesa)" : ""));
    if (id.beneficiosOrigem) por("idade:beneficios", id.beneficiosOrigem, nomes(lista(id.beneficiosOrigem.pericias)) + (id.beneficiosOrigem.poder ? " + poder" : ""));
    return f;
  }

  function rotuloDoAlvo(alvo, ordem) {
    var i = alvo.indexOf(":"), tipo = i < 0 ? alvo : alvo.slice(0, i), resto = i < 0 ? "" : alvo.slice(i + 1);
    switch (tipo) {
      case "atributo": return nomeDoAtributo(resto);
      case "carga": return "Carga máxima";
      case "classe": return "Classe";
      case "origem": return "Origem";
      case "trilha": return "Trilha";
      case "afinidade": return "Afinidade";
      case "pericia": return nome(resto) + " (criação)";
      case "grau": return nome(resto) + " (grau)";
      case "atributoDaPericia": return nome(resto) + " (atributo)";
      case "extraDaPericia": return nome(resto) + " (bônus extra)";
      case "defesa": return "Bônus extra de " + resto;
      case "ajuste": return "Ajuste da mesa";
      case "heranca": return "Herança da campanha";
      case "extra": return "Aquisição extra";
      case "ritual": return "Ritual fora da progressão";
      case "idade": return resto === "beneficios" ? "Benefícios da origem (idade)" : "O Peso da Idade";
      case "desligada": return "Habilidade " + (((global.RAMAOrdemPoderes && global.RAMAOrdemPoderes.poder(resto.split("|")[1] || "")) || {}).nome || resto.split("|")[1] || "");
      case "regra": {
        var r = global.RAMAOrdemOpcionais && global.RAMAOrdemOpcionais.regra ? global.RAMAOrdemOpcionais.regra(resto) : null;
        return "Regra opcional: " + (r ? r.nome : resto);
      }
      case "escolha": {
        var reg = lista(ordem && ordem.escolhas).filter(function (x) { return x.etapa === resto; })[0];
        var v = E().vagas(ordem).filter(function (x) { return x.id === resto; })[0];
        var tp = reg && E().TIPOS[reg.tipo];
        return (v ? v.rotulo : (tp ? tp.rotulo : "Escolha")) + (v && v.rotuloEtapa ? " (" + v.rotuloEtapa + ")" : "");
      }
      default: return alvo;
    }
  }

  /* `ordem`: a ficha que tem os rótulos (a de depois). */
  function diferencas(antes, depois, ordem) {
    var chaves = unicos(Object.keys(antes || {}).concat(Object.keys(depois || {})));
    return chaves.filter(function (k) {
      if (((antes[k] || {}).v) === ((depois[k] || {}).v)) return false;
      /* Um companheiro que chegou ou saiu é uma linha, não uma por escolha. */
      var m = /^(companheiro:[^:]+):/.exec(k);
      return !m || (!!antes[m[1]] && !!depois[m[1]]);
    }).map(function (k) {
      var tipo = k.split(":")[0];
      var vazio = AUSENTE[tipo] || "nada";
      var r = (depois[k] || antes[k]).r;
      return { alvo: k, rotulo: r || rotuloDoAlvo(k, ordem), de: antes[k] ? antes[k].t : vazio, para: depois[k] ? depois[k].t : (tipo === "ajuste" || tipo === "extra" || tipo === "ritual" ? "removido" : vazio) };
    });
  }

  global.RAMAOrdemRevisao = {
    saldo: saldo, divergenciasDeAtributos: divergenciasDeAtributos, revisarAtributos: revisarAtributos, atributoDaCriacao: atributoDaCriacao,
    regraDaClasse: regraDaClasse, procedencia: procedencia, quantasLivres: quantasLivres, livresPorRepeticao: livresPorRepeticao, divergenciasDePericias: divergenciasDePericias, aplicarPericias: aplicarPericias,
    impacto: impacto, aceitarImpacto: aceitarImpacto, ativas: ativas,
    foto: foto, diferencas: diferencas, nomeDoGrau: nomeDoGrau, nome: nome, nomeDoAtributo: nomeDoAtributo,
  };
})(typeof window !== "undefined" ? window : globalThis);
