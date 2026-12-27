/* =====================================================================
   R.A.M.A. — Ordem Paranormal · cálculo
   =====================================================================
   A camada que transforma as ESCOLHAS de um personagem nos NÚMEROS da
   ficha dele.

   ---------------------------------------------------------------------
   A REGRA QUE SUSTENTA TODO O RESTO
   ---------------------------------------------------------------------

   Valor calculado NÃO é gravado. Nunca.

   O que fica guardado na ficha é só o que uma pessoa escolheu — classe,
   origem, NEX, atributos, graus de perícia, as decisões de cada etapa —,
   o que ela gastou, e os ajustes manuais que ela pediu. Todo número
   derivado é recalculado do zero quando alguém pergunta.

   Isso não é elegância: é o que torna três defeitos clássicos
   IMPOSSÍVEIS, em vez de improváveis.

     · bônus aplicado duas vezes. Não existe "somar o bônus da origem
       ao PV gravado", porque não existe PV gravado. O total nasce da
       soma completa toda vez, e somar a mesma parcela duas vezes exigiria
       ela estar duas vezes na lista;

     · recurso gasto que volta sozinho. O que está guardado é quanto
       PV a pessoa TEM, não quanto ela perdeu. Recalcular o máximo não
       toca no atual — e quando o máximo cai, o atual é aparado, nunca
       reposto;

     · ajuste legítimo apagado. Ajustes manuais são uma parcela como
       qualquer outra, com rótulo próprio. Recalcular os sobrepõe
       somando, não substituindo.

   ---------------------------------------------------------------------
   AS SEIS COISAS QUE NÃO SE MISTURAM
   ---------------------------------------------------------------------

     escolhido      classe, origem, trilha, NEX, atributos, perícias,
                    as escolhas registradas em cada etapa
     calculado      PV máximo, PE máximo, Defesa, carga, bônus de perícia
     permanente     efeitos de origem, de habilidade e de poder
     temporário     ajustes que valem até alguém os tirar
     recurso        PV/PE/SAN atuais — o que sobrou depois do gasto
     ajuste manual  o que a mesa decidiu à mão, com motivo anotado

   ---------------------------------------------------------------------
   DE ONDE VÊM OS EFEITOS DE PROGRESSÃO
   ---------------------------------------------------------------------

   progressao.js percorre as etapas e devolve atributos e graus
   efetivos, poderes adquiridos e uma lista de efeitos. Esta camada só
   SOMA essa lista nas contas certas. Nenhum poder é tratado por nome
   aqui: um efeito novo é um tipo novo de efeito, não um `if` a mais.

   ---------------------------------------------------------------------
   COMPOSIÇÃO
   ---------------------------------------------------------------------

   Todo valor calculado volta com a conta aberta: de onde veio cada
   parcela, quanto ela vale e qual regra a produziu. Uma ficha que diz
   "Defesa 17" sem dizer por quê obriga quem joga a confiar; uma que diz
   "10 base + 2 Agilidade + 2 Patrulha + 3 colete" deixa conferir.
   ===================================================================== */

/* esse comentário só serve pra um recommit, já que o github é incapaz de fazer um rerun de actions */
/* vou tirar caso pegar o token do fortnite */

(function (global) {
  "use strict";

  var C = global.RAMAOrdemCatalogo;

  function E() { return global.RAMAOrdemProgressao; }
  function I() { return global.RAMAOrdemInventario; }
  function CD() { return global.RAMAOrdemCondicoes; }
  function EF() { return global.RAMAOrdemEfeitos || null; }

  /* As condições e os efeitos aplicados que estão valendo nesta ficha
     (js/ordem/efeitos.js), com o que o rastreador de morrendo e
     enlouquecendo diz. Sem o módulo, nada muda nas contas. */
  function efeitosDaFicha(ficha) {
    if (!EF() || !ficha || !ficha.condicoes) return null;
    var cond = ficha.condicoes;
    var extra = CD() && CD().extrasDoRastreador ? CD().extrasDoRastreador(cond) : {};
    return { cond: cond, extra: extra };
  }

  /* Soma na conta as parcelas de um efeito combinado, e mostra — com
     valor 0 — o que não acumulou e por quê. */
  function somarEfeitos(c, combinado) {
    if (!combinado) return;
    combinado.parcelas.forEach(function (x) { c.soma(x.rotulo, x.valor, x.origem); });
    /* As que se sorteiam em cada uso aparecem com valor 0 e são trocadas
       pelo resultado em `rolarConta`, na hora de rolar. */
    (combinado.rolagens || []).forEach(function (x) {
      c.soma(x.rotulo + (x.tipoDano ? " · " + x.tipoDano : "") + " (" + EF().textoDaRolagem(x) + " a cada uso)", 0, x.origem || "efeito");
      c.parcelas[c.parcelas.length - 1].rolagem = x;
    });
    combinado.ignorados.forEach(function (x) {
      c.soma(x.rotulo + " (" + (x.texto || (x.valor > 0 ? "+" : "") + x.valor) + ", não acumula)", 0, x.motivo);
    });
  }

  /* As rolagens que ainda vão sair, por extenso: "+1d6". Para o dano
     escrito na ficha e no PDF — não sorteia nada. */
  function textoDasRolagens(c) {
    return rolagensDaConta(c).map(function (x) { return EF().textoDaRolagem(x); }).join("");
  }

  function rolagensDaConta(c) {
    return (c && c.parcelas || []).filter(function (x) { return !!x.rolagem; }).map(function (x) { return x.rolagem; });
  }

  /* UMA execução: sorteia as rolagens "a cada uso" da conta e devolve uma
     conta nova, com elas como parcelas. Quem rola chama uma vez e usa a
     conta devolvida em tudo daquele resultado. A original não muda. */
  function rolarConta(c) {
    if (!rolagensDaConta(c).length) return c;
    var n = Object.assign({}, c, { parcelas: [], total: c.total });
    c.parcelas.forEach(function (x) {
      if (!x.rolagem) { n.parcelas.push(x); return; }
      var p = EF().rolarUso(x.rolagem);
      n.parcelas.push(p);
      n.total += p.valor;
    });
    return n;
  }

  /* "Jogando sem Sanidade" (SAH p.104): PE e Sanidade saem, e os dois
     viram um recurso só, pontos de determinação. A chave da regra é a
     mesma desde a v2.3 (`semSanidade`). */
  var REGRA_DETERMINACAO = "semSanidade";

  function usaDeterminacao(ficha) {
    if (!!(ficha && ficha.opcionais && ficha.opcionais[REGRA_DETERMINACAO] === true)) return true;
    /* Evolução por Patentes "usa Pontos de Determinação (veja 'Jogando
       Sem Sanidade')" (SAH p. 108) — para quem tem patente, o agente.
       Mundano e Sobrevivente seguem como estavam. */
    return porPatente(ficha);
  }

  /* =================================================================
     EVOLUÇÃO POR PATENTES (regra opcional, SAH p. 108-112)
     -----------------------------------------------------------------
     A PATENTE CONQUISTADA é guardada à parte dos pontos de prestígio
     (`patenteConquistada`, o índice 0 a 4): perder PP não rebaixa ("ele
     não é rebaixado", p. 109). Ela sobe sozinha quando os PP alcançam a
     patente seguinte — inclusive várias de uma vez — e só desce pela mão
     da mesa (modo edição). Com a regra desligada, o campo fica guardado
     e não faz nada.
     ================================================================= */

  var REGRA_PATENTES = "evolucaoPatentes";

  function regraDePatentesLigada(ficha) {
    return !!(ficha && ficha.opcionais && ficha.opcionais[REGRA_PATENTES] === true);
  }
  /* A regra vale para o agente: Mundano e Sobrevivente não têm patente. */
  function porPatente(ficha) {
    return regraDePatentesLigada(ficha) && !faseDe(ficha).comum;
  }
  function indiceConquistado(ficha) {
    var guardado = Math.max(0, Math.min(4, inteiro(ficha && ficha.patenteConquistada, 0)));
    return Math.max(guardado, C.indiceDePatentePorPp(ficha && ficha.prestigio));
  }
  /* A patente de progressão, com o que ela dá (Tabela 2.6). */
  function patenteDeProgressao(ficha) {
    var i = indiceConquistado(ficha);
    var p = C.patenteDaEvolucao(i);
    var pp = Math.max(0, inteiro(ficha && ficha.prestigio, 0));
    var proxima = i < 4 ? C.patenteDaEvolucao(i + 1) : null;
    return {
      indice: i, chave: p.chave, nome: p.nome, limitePd: p.limitePd, recuperacao: p.recuperacao,
      prestigio: pp, minimo: p.pp, abaixoDoMinimo: pp < p.pp,
      peloPrestigio: C.indiceDePatentePorPp(pp),
      proxima: proxima ? { nome: proxima.nome, pp: proxima.pp, faltam: Math.max(0, proxima.pp - pp) } : null,
    };
  }
  /* Grava a promoção que os PP alcançaram (nunca rebaixa). Devolve as
     patentes ganhas agora, da mais baixa à mais alta. */
  function registrarPromocao(ficha) {
    if (!ficha) return [];
    var antes = Math.max(0, Math.min(4, inteiro(ficha.patenteConquistada, 0)));
    var agora = Math.max(antes, C.indiceDePatentePorPp(ficha.prestigio));
    ficha.patenteConquistada = agora;
    var ganhas = [];
    for (var i = antes + 1; i <= agora; i++) ganhas.push(C.patenteDaEvolucao(i));
    return ganhas;
  }

  /* =================================================================
     COMPOSIÇÃO
     ================================================================= */

  function conta() {
    return {
      parcelas: [],
      total: 0,
      soma: function (rotulo, valor, origem) {
        var n = Math.round(Number(valor) || 0);
        if (n === 0 && !origem) return this;
        this.parcelas.push({ rotulo: rotulo, valor: n, origem: origem || "" });
        this.total += n;
        return this;
      },
      /* Um piso, quando a regra tem um. Entra como parcela própria para
         a conta continuar fechando na tela. */
      piso: function (minimo, rotulo) {
        if (this.total >= minimo) return this;
        var falta = minimo - this.total;
        this.parcelas.push({ rotulo: rotulo || "Mínimo", valor: falta, origem: "" });
        this.total = minimo;
        return this;
      },
    };
  }

  /* =================================================================
     A FICHA DE ORDEM, VAZIA
     ================================================================= */

  function fichaVazia() {
    return {
      /* --- escolhido --- */
      nex: C.REGRAS.nexMinimo,
      /* Só usado com a regra opcional NEX & Experiência. Guardado
         sempre, para ligar e desligar a regra não perder o valor. */
      nivel: 1,
      /* Estágio do Sobrevivente (SAH p. 30-31), de 1 a 5. Só vale para
         quem é — ou foi — Sobrevivente; nas outras classes fica guardado
         sem efeito. Não é nível nem NEX. */
      estagio: 1,
      /* A trajetória: quem era antes de virar agente (v2.21). Uma
         entrada por transição, com o estágio em que ela aconteceu. */
      trajetoria: [],
      /* A sessão de jogo atual — o que é "uma vez por sessão" conta
         nela, separado da cena (condições). */
      sessao: { id: "", iniciadaEm: "" },
      /* Sacrifícios permanentes (Cicatrizado): cada um tira 1 do máximo
         para sempre, e aparece na conta com a origem. */
      sacrificios: [],
      /* Origens (v2.23): as perícias que a origem deu (as fixas e as
         escolhidas, já com as trocas por repetição), as especialidades
         de Profissão da ficha e o estado dos poderes de origem que
         guardam algo entre usos (números da sorte, invento, refeições…),
         por origem. */
      periciasDaOrigem: [],
      especialidades: [],
      estadoDasOrigens: {},
      classe: "",
      origem: "",
      trilha: "",
      atributos: { agi: 1, for: 1, int: 1, pre: 1, vig: 1 },
      /* chave da perícia → grau. O que não está aqui é destreinado. */
      pericias: {},
      prestigio: 0,
      patenteConquistada: 0,

      /* --- decisões de progressão, por etapa (progressao.js) --- */
      escolhas: [],
      /* --- rituais aprendidos fora da progressão: estudo em campo e
             concessão da mesa --- */
      registrosDeRitual: [],
      /* --- versões personalizadas de habilidades oficiais
             (personalizacao.js): apresentação por aquisição --- */
      personalizacoes: [],
      /* --- habilidades automáticas excluídas da ficha --- */
      excluidas: [],
      /* --- como cada aba ordena a lista (só apresentação) --- */
      organizacao: normalizarOrganizacao(null),
      /* --- bônus extra de Defesa, Bloqueio e Esquiva --- */
      bonusExtra: { defesa: 0, bloqueio: 0, esquiva: 0 },
      /* --- por perícia: atributo escolhido e bônus extra (só o que
             difere do padrão) --- */
      periciasAjustes: {},
      /* --- registros de texto livre da v2.3, preservados --- */
      progressao: [],
      /* --- afinidade elemental --- */
      afinidade: { elemento: "", nomeOutro: "", adiada: false },

      /* --- regra de patente e limites manuais --- */
      patente: { aplicar: true, limites: null },

      /* --- recurso: o que sobrou. `pd` só vale com "Jogando sem
             Sanidade"; PE e SAN ficam guardados enquanto isso --- */
      recursos: { pv: null, pe: null, san: null, pd: null },

      /* --- condições contadas por turno: morrendo, enlouquecendo e os
             contadores da mesa (condicoes.js) --- */
      condicoes: CD() ? CD().vazio() : {},
      componentes: global.RAMAOrdemConsumo ? global.RAMAOrdemConsumo.normalizarControle(null) : {},
      consumos: [],

      /* --- ajuste manual, com motivo --- */
      ajustes: [],

      /* --- temporário: fica até alguém tirar --- */
      temporarios: { pv: 0, pe: 0, san: 0, defesa: 0, capacidade: 0 },
      /* v9.22.0: campos personalizados (embaixo das perícias na aba Geral):
         rolagem, contador, recurso, anotação e marcador. */
      camposPersonalizados: [],
      /* v9.23.0: Inventário em grade (Extras) — o corpo (slots extras) e
         as colunas de cada grade. Guardado mesmo com a regra desligada. */
      inventarioGrade: { slotsExtras: [], colunas: {} },

      /* --- Arquivos Secretos 1 (v2.29) ---
         temporariosDeCena     pontos temporários que somem com a cena
                               (Saúde Sobrenatural, Sangue Prazeroso,
                               rubra): um por fonte, o novo substitui o
                               velho da mesma fonte
         retencoes             rituais com duração retida (regra opcional
                               Reter Ritual): os PE retidos saem do máximo
         maldicoesMemorizadas  as maldições que o Maledictólogo guardou
                               (Reproduzir Maldição)
         contadores            usos que a regra conta para sempre (doses
                               de rubra já usadas) */
      temporariosDeCena: [],
      retencoes: [],
      maldicoesMemorizadas: [],
      contadores: {},

      /* --- Arquivos Secretos 2 (v2.30): ver js/ordem/arquivo2.js --- */
      intencao: { contato: { registrado: false, em: "", nota: "", por: "" }, poderes: [] },
      formaSuprema: { configurada: false, aprovada: false, nome: "", descricao: "", sugestoes: [], custoComPd: "", ativa: null, historico: [] },
      sintonizacoes: [],
      pendentes: [],
      fortalecimentos: [],
      reservas: [],
      marcas: {},
      hexatombe: { campanhaId: "", dia: 0, lancamentos: [] },

      /* --- regras opcionais ligadas --- */
      opcionais: {},
    };
  }

  /* =================================================================
     TRILHO DE PROGRESSÃO
     -----------------------------------------------------------------
     Quantos degraus de evolução o personagem subiu.

     Sem a regra opcional, é o NEX: 5% é o primeiro degrau, 99% é o
     vigésimo.

     Com NEX & Experiência ligada (SAH p.98), quem manda na progressão é
     o NÍVEL DE EXPERIÊNCIA, e o NEX passa a medir só exposição. O livro
     é explícito sobre o que muda de trilho: Benefícios por NEX,
     pré-requisitos de habilidade de classe (exceto poderes paranormais)
     e efeitos de origens e habilidades baseados em NEX.

     "Para estas regras, considere que 1 nível equivale a 5% de NEX."

     Por isso esta função existe: nenhum cálculo lê `ficha.nex`
     diretamente para fins de progressão. Todos passam por aqui.
     ================================================================= */

  function separaNivelENex(ficha) {
    return !!(ficha && ficha.opcionais && ficha.opcionais.nexExperiencia);
  }

  /* =================================================================
     A FASE DO PERSONAGEM
     -----------------------------------------------------------------
     Classe, NEX, nível e estágio são quatro coisas:

       mundano        NEX 0% (nível 0 com NEX & Experiência). Não evolui
                      como mundano; ao atingir NEX 5%, vira agente.
       sobrevivente   NEX 0% (nível 0), evolui em ESTÁGIOS de 1 a 5.
       agente         combatente, especialista ou ocultista, com NEX (ou
                      nível) a partir de 5% (1). Pode ter uma trajetória
                      anterior — mundano ou sobrevivente —, e então os
                      recursos partem do que aquela fase deu.

     Ninguém vira Mundano ou Sobrevivente por estar em NEX 0%: um
     combatente com NEX de exposição 0% continua combatente.
     ================================================================= */

  var ESTAGIO_MAXIMO = 5;

  function estagioValido(v) {
    return Math.max(1, Math.min(ESTAGIO_MAXIMO, inteiro(v, 1)));
  }

  /* A transição que vale: a trajetória só conta se leva à classe atual.
     Trocar a classe à mão depois não apaga a trajetória — ela fica
     guardada, sem efeito, e a ficha avisa. */
  function transicaoValida(ficha) {
    var tr = ficha && Array.isArray(ficha.trajetoria) ? ficha.trajetoria[0] : null;
    if (!tr || !tr.de || !tr.para) return null;
    if (tr.para !== ficha.classe) return null;
    if (!C.ehAgente(tr.para) || C.ehAgente(tr.de) || !C.classe(tr.de)) return null;
    return tr;
  }

  function faseDe(ficha) {
    var perfil = C.perfilDaClasse(ficha && ficha.classe);
    if (perfil === "mundano") return { perfil: "mundano", comum: true, estagio: 0, anterior: "", transicao: null };
    if (perfil === "sobrevivente") {
      return { perfil: "sobrevivente", comum: true, estagio: estagioValido(ficha.estagio), anterior: "", transicao: null };
    }
    var tr = perfil === "agente" ? transicaoValida(ficha) : null;
    return {
      perfil: perfil,
      comum: false,
      estagio: 0,
      anterior: tr ? tr.de : "",
      /* O estágio em que o Sobrevivente virou agente: é o que as
         habilidades de estágio preservadas enxergam. */
      estagioAnterior: tr && tr.de === "sobrevivente" ? estagioValido(tr.estagio) : 0,
      transicao: tr,
      /* Guardada mas sem efeito: a classe foi trocada depois. */
      trajetoriaSemEfeito: !tr && ficha && Array.isArray(ficha.trajetoria) && ficha.trajetoria.length > 0,
    };
  }

  /* O que a ficha mostra ao lado do nome: "Mundano · NEX 0%",
     "Sobrevivente · Estágio 3", "Combatente · NEX 15%". Com NEX &
     Experiência, o nível e a exposição aparecem separados. */
  function rotuloDeProgressao(ficha) {
    var classe = C.classe(ficha && ficha.classe);
    var nome = classe ? classe.nome : "Sem classe";
    var fase = faseDe(ficha || {});
    var sep = separaNivelENex(ficha);
    var exp = sep ? " · exposição " + exposicao(ficha) + "%" : "";
    if (fase.perfil === "mundano") return nome + " · " + (sep ? "Nível 0" : "NEX 0%") + exp;
    if (fase.perfil === "sobrevivente") return nome + " · Estágio " + fase.estagio + (sep ? " · Nível 0" + exp : " · NEX 0%");
    var t = trilho(ficha);
    return nome + " · " + t.rotulo + exp;
  }

  /* =================================================================
     MARCO DE ESTADO IMPORTADO (v2.34)
     -----------------------------------------------------------------
     O importador do CRIS saiu do R.A.M.A.; as fichas que ele criou
     continuam. Uma ficha dessas chegou com o estado ATUAL — atributos,
     graus, poderes —, sem a história de quando cada coisa veio.
     `ordem.importacao.marco` diz até onde a progressão é esse retrato:
     as etapas até ali aparecem como histórico indisponível, sem vaga
     para receber de novo; acima dele, a evolução é a normal. Ver js/ordem/progressao.js (vagaHistorica). É dado de fichas
     existentes: não remover nem converter.
     ================================================================= */

  /* v9.16: "progressao" — virou a escolha de uma etapa reconstruída
     (`vaga`); "extra" — virou uma aquisição extra (`extra`); "parte" —
     é parte de outra aquisição importada (`parteDe`), sem conta própria. */
  var REPRESENTACOES = ["importada", "regras", "item", "texto", "progressao", "extra", "parte"];
  /* "~": a parte de uma entrada dividida (poder:abc~p1). */
  var REF_SEGURA = /^[A-Za-z0-9_.:~-]{1,80}$/;

  /* A reconstrução do histórico (v9.16, ver progressao.js). */
  function normalizarReconstrucao(b) {
    if (!b || typeof b !== "object") return null;
    var saida = { versao: 1, retrato: { atributos: {}, pericias: {} }, vagas: {}, absorvidos: {} };
    var rt = b.retrato && typeof b.retrato === "object" ? b.retrato : {};
    C.ATRIBUTOS.forEach(function (a) {
      if (rt.atributos && rt.atributos[a.chave] !== undefined) saida.retrato.atributos[a.chave] = Math.max(0, Math.min(9, inteiro(rt.atributos[a.chave], 0)));
    });
    Object.keys(rt.pericias || {}).slice(0, 80).forEach(function (k) {
      if (C.pericia(k) && C.grau(rt.pericias[k]).chave === rt.pericias[k]) saida.retrato.pericias[k] = rt.pericias[k];
    });
    Object.keys(b.vagas || {}).slice(0, 200).forEach(function (k) {
      if (/^[A-Za-z0-9.-]{1,60}$/.test(k) && (b.vagas[k] === "desconhecida" || b.vagas[k] === "vazia")) saida.vagas[k] = b.vagas[k];
    });
    Object.keys(b.absorvidos || {}).slice(0, 200).forEach(function (k) {
      var ab = b.absorvidos[k];
      if (!/^[A-Za-z0-9.-]{1,60}$/.test(k) || !ab || typeof ab !== "object") return;
      var x = { atributos: {}, graus: {} };
      C.ATRIBUTOS.forEach(function (a) { var n = inteiro(ab.atributos && ab.atributos[a.chave], 0); if (n) x.atributos[a.chave] = Math.max(-9, Math.min(9, n)); });
      Object.keys(ab.graus || {}).slice(0, 80).forEach(function (p) { var n = inteiro(ab.graus[p], 0); if (n && C.pericia(p)) x.graus[p] = Math.max(-3, Math.min(3, n)); });
      if (Object.keys(x.atributos).length || Object.keys(x.graus).length) saida.absorvidos[k] = x;
    });
    return saida;
  }
  var MODOS_DO_MARCO = ["nex", "nivel", "estagio"];

  function textoLimitado(v, n) { return String(v === undefined || v === null ? "" : v).replace(/[\u0000-\u001F]/g, " ").slice(0, n); }
  function carimboValido(v) { return typeof v === "string" && !isNaN(new Date(v).getTime()) ? v.slice(0, 40) : ""; }
  function opcoesSeguras(v, profundidade) {
    if (profundidade > 4 || v === null || v === undefined) return undefined;
    if (typeof v === "string") return v.slice(0, 200);
    if (typeof v === "number") return isFinite(v) ? v : undefined;
    if (typeof v === "boolean") return v;
    if (Array.isArray(v)) return v.slice(0, 20).map(function (x) { return opcoesSeguras(x, profundidade + 1); }).filter(function (x) { return x !== undefined; });
    if (typeof v === "object") {
      var s = {};
      Object.keys(v).slice(0, 20).forEach(function (k) {
        if (!/^[A-Za-z0-9_]{1,40}$/.test(k)) return;
        var x = opcoesSeguras(v[k], profundidade + 1);
        if (x !== undefined) s[k] = x;
      });
      return s;
    }
    return undefined;
  }

  function normalizarImportacao(b) {
    if (!b || typeof b !== "object" || b.sistema !== "cris") return null;
    var f = b.fonte && typeof b.fonte === "object" ? b.fonte : {};
    var m = b.marco && typeof b.marco === "object" ? b.marco : {};
    var url = /^https:\/\/crisordemparanormal\.com\/agente\/[A-Za-z0-9_-]{1,128}$/.test(String(f.url || "")) ? String(f.url) : "";
    var vistos = {};
    return {
      versao: 1,
      sistema: "cris",
      fonte: {
        url: url,
        documentId: /^[A-Za-z0-9_-]{1,128}$/.test(String(f.documentId || "")) ? String(f.documentId) : "",
        lidoEm: carimboValido(f.lidoEm),
        updateTime: carimboValido(f.updateTime),
        adaptador: textoLimitado(f.adaptador, 40),
      },
      marco: {
        modo: MODOS_DO_MARCO.indexOf(m.modo) >= 0 ? m.modo : "nex",
        nex: Math.max(0, Math.min(99, inteiro(m.nex, 0))),
        nivel: m.nivel === null || m.nivel === undefined ? null : Math.max(0, Math.min(20, inteiro(m.nivel, 0))),
        estagio: m.estagio === null || m.estagio === undefined ? null : Math.max(0, Math.min(5, inteiro(m.estagio, 0))),
        degrau: Math.max(0, Math.min(40, inteiro(m.degrau, 0))),
      },
      estadoAtualComoBase: true,
      aquisicoes: (Array.isArray(b.aquisicoes) ? b.aquisicoes : []).map(function (a) {
        if (!a || typeof a !== "object") return null;
        var ref = /^[A-Za-z0-9_.:-]{1,80}$/.test(String(a.ref || "")) ? String(a.ref) : "";
        if (!ref || vistos[ref]) return null;
        vistos[ref] = true;
        var chave = /^[A-Za-z0-9.:_-]{1,80}$/.test(String(a.chave || "")) ? String(a.chave) : "";
        var saida = {
          ref: ref, chave: chave,
          nome: textoLimitado(a.nome, 120),
          nomeOriginal: textoLimitado(a.nomeOriginal, 160),
          tipo: textoLimitado(a.tipo, 20),
          elemento: textoLimitado(a.elemento, 20),
          afinidade: a.afinidade === true,
          procedencia: textoLimitado(a.procedencia, 160),
          representacao: REPRESENTACOES.indexOf(a.representacao) >= 0 ? a.representacao : "texto",
          nota: textoLimitado(a.nota, 300),
        };
        /* v9.16: de que entrada do CRIS veio (e de que parte dela), e o
           que a representa agora — por chaves estáveis, nunca por nome. */
        if (REF_SEGURA.test(String(a.entrada || ""))) saida.entrada = String(a.entrada);
        if (REF_SEGURA.test(String(a.componente || ""))) saida.componente = String(a.componente);
        if (saida.representacao === "progressao" && /^[A-Za-z0-9.-]{1,60}$/.test(String(a.vaga || ""))) saida.vaga = String(a.vaga);
        if (saida.representacao === "extra" && REF_SEGURA.test(String(a.extra || ""))) saida.extra = String(a.extra);
        if (saida.representacao === "parte" && REF_SEGURA.test(String(a.parteDe || ""))) saida.parteDe = String(a.parteDe);
        if (saida.representacao === "progressao" && !saida.vaga) saida.representacao = "importada";
        if (saida.representacao === "extra" && !saida.extra) saida.representacao = "importada";
        if (saida.representacao === "parte" && !saida.parteDe) saida.representacao = "importada";
        var op = opcoesSeguras(a.opcoes, 0);
        if (op && typeof op === "object" && !Array.isArray(op) && Object.keys(op).length) saida.opcoes = op;
        return saida;
      }).filter(Boolean).slice(0, 300),
      revisoes: (Array.isArray(b.revisoes) ? b.revisoes : []).map(function (r) {
        if (!r || typeof r !== "object") return null;
        return { codigo: textoLimitado(r.codigo, 60), campo: textoLimitado(r.campo, 80), valor: textoLimitado(r.valor, 120), texto: textoLimitado(r.texto, 300) };
      }).filter(Boolean).slice(0, 120),
      observacoes: (Array.isArray(b.observacoes) ? b.observacoes : []).map(function (t) { return textoLimitado(t, 300); }).filter(Boolean).slice(0, 120),
      ajustes: (Array.isArray(b.ajustes) ? b.ajustes : []).map(function (a) {
        if (!a || typeof a !== "object") return null;
        return { alvo: textoLimitado(a.alvo, 80), valor: inteiro(a.valor, 0), motivo: textoLimitado(a.motivo, 300) };
      }).filter(Boolean).slice(0, 200),
      criticos: (Array.isArray(b.criticos) ? b.criticos : []).map(function (c) {
        if (!c || typeof c !== "object") return null;
        return { item: textoLimitado(c.item, 120), origem: textoLimitado(c.origem, 120), rama: textoLimitado(c.rama, 120) };
      }).filter(Boolean).slice(0, 60),
      /* Os rituais que vieram na importação, pelo id na ficha: conhecidos
         sem a aquisição de origem (a exportação os leva como #ref:). */
      rituais: (Array.isArray(b.rituais) ? b.rituais : []).filter(function (id) {
        return typeof id === "string" && id.length > 0 && id.length <= 80;
      }).slice(0, 300),
      reconstrucao: normalizarReconstrucao(b.reconstrucao) || undefined,
    };
  }

  /* O mínimo que NEX, nível e estágio podem ter numa ficha importada: o
     marco. Abaixo dele não há história reconstruída. null = sem marco. */
  function minimoDoMarco(ficha) {
    var imp = ficha && ficha.importacao;
    if (!imp || !imp.marco) return null;
    /* v9.16: reconstruída por inteiro, a ficha é como uma nativa — o
       marco fica como procedência e não segura mais nada. */
    if (imp.reconstrucao && E() && E().reconstrucaoCompleta && global.RAMAOrdemPoderes && E().reconstrucaoCompleta(ficha)) return null;
    return { modo: imp.marco.modo, nex: imp.marco.nex, nivel: imp.marco.nivel, estagio: imp.marco.estagio, degrau: imp.marco.degrau };
  }

  function trilho(ficha) {
    var fase = faseDe(ficha || {});
    if (fase.comum) {
      var sep = separaNivelENex(ficha);
      return {
        passos: 0,
        rotulo: sep ? "Nível 0" : "NEX 0%",
        curto: sep ? "Nv 0" : "0%",
        nexEquivalente: 0,
        separado: sep,
        comum: true,
        perfil: fase.perfil,
        estagio: fase.estagio,
      };
    }
    if (porPatente(ficha)) {
      var pt = patenteDeProgressao(ficha);
      return {
        /* "O nível de experiência é igual ao limite de PD" (SAH p. 109). */
        passos: pt.limitePd,
        rotulo: pt.nome,
        curto: pt.nome,
        nexEquivalente: pt.limitePd * 5,
        separado: false,
        porPatente: true,
        patente: pt.indice,
      };
    }
    if (separaNivelENex(ficha)) {
      var nivel = Math.max(1, inteiro(ficha.nivel, 1));
      return {
        passos: nivel,
        rotulo: "Nível " + nivel,
        curto: "Nv " + nivel,
        nexEquivalente: nivel * 5,
        separado: true,
      };
    }

    var nex = nexValido(ficha && ficha.nex);
    return {
      passos: Math.round(nex / C.REGRAS.passoNex),
      rotulo: "NEX " + nex + "%",
      curto: nex + "%",
      nexEquivalente: nex,
      separado: false,
    };
  }

  /* O NEX de verdade — exposição ao Outro Lado. Com a regra separada,
     ele NÃO manda na progressão, mas continua mandando em afinidade
     elemental, poderes paranormais e imunidade à Presença Perturbadora
     (SAH p.98). */
  function exposicao(ficha) {
    /* Sem NEX & Experiência, quem ainda não é agente está em NEX 0%: o
       NEX é o próprio trilho, e ele é zero (OPRPG p. 171; SAH p. 30). */
    if (!separaNivelENex(ficha) && C.perfilDaClasse(ficha && ficha.classe) !== "agente" && ficha && ficha.classe) return 0;
    return nexValido(ficha && ficha.nex);
  }

  function nexValido(valor) {
    var n = inteiro(valor, C.REGRAS.nexMinimo);
    if (n < 0) n = 0;
    if (n > C.REGRAS.nexMaximo) n = C.REGRAS.nexMaximo;
    return n;
  }

  /* =================================================================
     ESTADO DE PROGRESSÃO
     ================================================================= */

  /* O catálogo de poderes só é carregado nas páginas que calculam a
     ficha de Ordem (a ficha e a criação). Nas outras, a conta de
     progressão não existe — e o que depende dela volta ao valor base,
     em vez de quebrar a página. */
  function estadoDe(ficha, inventario) {
    if (!E() || !global.RAMAOrdemPoderes || !ficha) return null;
    return E().estado(ficha, inventario ? { inventario: inventario } : null);
  }

  function efeitosDaProgressao(ficha, inventario) {
    var est = estadoDe(ficha, inventario);
    return est ? est.efeitos : [];
  }

  /* =================================================================
     MODIFICADORES PERMANENTES
     -----------------------------------------------------------------
     Reunidos num lugar só: o efeito da origem e todos os efeitos que a
     progressão produziu. É esta lista que alimenta os cálculos — e é
     por ela ser montada do zero a cada chamada que um bônus não tem
     como entrar duas vezes.
     ================================================================= */

  function modificadores(ficha, inventario) {
    if (CICLO && ficha) {
      var marcaM = marcaDoCalculo(ficha, inventario);
      var jaM = lembrado(CICLO.modificadores, ficha, marcaM);
      if (jaM) return jaM.valor;
      var montada = montarModificadores(ficha, inventario);
      lembrar(CICLO.modificadores, ficha, marcaM, montada);
      return montada;
    }
    return montarModificadores(ficha, inventario);
  }

  function montarModificadores(ficha, inventario) {
    var lista = [];

    var origem = C.origem(ficha.origem);
    /* Personagens de Idade Variada: Criança e Adolescente que não
       escolheram o poder como benefício da origem não o recebem. */
    var IDm = global.RAMAOrdemIdade;
    if (IDm && !IDm.recebePoderDeOrigem(ficha)) origem = null;
    C.efeitosDaOrigem(origem).forEach(function (ef) {
      /* Efeito condicional (Antes só…, Revoltado, v5.1): só vale enquanto
         o estado da origem disser — e sai da conta quando deixa de dizer. */
      if (ef.seEstado && !estadoLigado(ficha, origem.chave, ef.seEstado)) return;
      lista.push({
        fonte: origem.poder,
        detalhe: "Origem: " + origem.nome + (ef.condicao ? " · " + ef.condicao : ""),
        efeito: ef,
      });
    });

    efeitosDaProgressao(ficha, inventario).forEach(function (ef) {
      if (ef.seEstado && !estadoLigado(ficha, ef.origemDoEstado, ef.seEstado)) return;
      lista.push({ fonte: ef.fonte, detalhe: ef.detalhe + (ef.seEstado && ef.condicao ? " · " + ef.condicao : ""), efeito: ef });
    });

    /* Aliados do Arquivos Secretos 3 acompanhando o personagem: só os
       bônus fixos (o resto fica nos botões). */
    if (A3()) {
      A3().efeitosDeAliados(ficha).forEach(function (ef) {
        lista.push({ fonte: ef.fonte, detalhe: ef.detalhe, efeito: ef });
      });
    }

    /* Arquivos Secretos 5 (v2.48): teorias confirmadas do Ufólogo, o que
       outra ficha deu a esta (Aura, Parede, Direção, Gaiola), Direção
       Defensiva de quem dirige, o poder emprestado da cena e os itens EM
       USO (empunhados ou vestidos — nunca só na mochila). */
    if (A5()) {
      A5().efeitos(ficha, inventario).forEach(function (m) { lista.push(m); });
    }

    /* Arquivos Secretos 6 (v5.3): Especialista em Proteção Leve, só com
       uma proteção LEVE em uso. */
    if (A6()) {
      A6().efeitos(ficha, inventario).forEach(function (m) { lista.push(m); });
    }

    /* Arquivos Secretos 7 (v6.5): a penalidade social das variantes de
       Monstruoso (a do maior marco, uma só), os efeitos do procedimento
       de HOJE (dia da cronologia) e o que vale na cena (Vasos do Tato,
       a infecção da Apóstata). Montado do zero: recarregar não soma. */
    if (A7()) {
      A7().efeitos(ficha, inventario).forEach(function (m) { lista.push(m); });
    }

    /* Arquivos Secretos 9 (v6.9): os bônus passivos dos drones do
       inventário (o tipo e as modificações de cada um), menos os
       quebrados. As habilidades dos drones são da tela. */
    if (A9()) {
      A9().efeitos(ficha, inventario).forEach(function (m) { lista.push(m); });
    }

    /* Personagens de Idade Variada (OPRPG p. 172-174): os traços da faixa
       atual e as desvantagens escolhidas, montados do zero (js/ordem/idade.js). */
    if (IDm) IDm.modificadores(ficha).forEach(function (m) { lista.push(m); });

    /* Itens Homebrew com efeito na conta: no inventário, ou só em uso
       (proteção em uso, vestido ou empunhado). */
    efeitosDeItensHomebrew(inventario).forEach(function (m) { lista.push(m); });

    return lista;
  }

  function itemEmUso(item, inventario) {
    var d = item.ordem || {};
    if (item.tipo === "armadura") {
      var uso = protecaoEmUso(inventario);
      return uso.item === item || uso.escudo === item;
    }
    return d.vestida === true || d.empunhada === true || d.emUso === true;
  }
  function efeitosDeItensHomebrew(inventario) {
    var saida = [];
    itensDe(inventario).forEach(function (item) {
      var d = item.ordem;
      if (!d || !Array.isArray(d.efeitos) || !d.efeitos.length) return;
      var sempre = d.efeitosEm === "inventario";
      if (!sempre && !itemEmUso(item, inventario)) return;
      d.efeitos.forEach(function (ef) {
        saida.push({ fonte: item.nome || "Item", detalhe: sempre ? "Item no inventário" : "Item em uso", efeito: Object.assign({}, ef), item: item.id });
      });
    });
    return saida;
  }

  /* =================================================================
     CICLO DE CÁLCULO (v2.46)
     -----------------------------------------------------------------
     ciclo(fn) roda fn com a memória do ciclo aberta: dentro dela, o
     estado da progressão (RAMAOrdemProgressao), a lista de modificadores
     permanentes e o resultado de calcular() são feitos UMA vez para a
     mesma ficha e o mesmo inventário, e reaproveitados nas outras
     perguntas do mesmo desenho. Ciclos aninhados se juntam ao de fora.

     A reutilização confere identidade e uma marca de números e
     referências (nada é serializado). Ela vale só enquanto o ciclo dura:
     a tela abre um ciclo por desenho, depois da mudança da pessoa, e o
     fecha ao terminar — então um valor nunca é o de antes de uma mudança
     local, salva ou não. Quem chama calcular() fora de um ciclo recebe o
     cálculo de sempre.
     ================================================================= */

  var CICLO = null;

  function ciclo(fn) {
    var abriu = !CICLO;
    if (abriu) CICLO = { calculos: typeof Map !== "undefined" ? new Map() : null, modificadores: typeof Map !== "undefined" ? new Map() : null };
    var Ep = E();
    if (Ep && Ep.abrirCiclo) Ep.abrirCiclo();
    var med = global.RAMAMedicao;
    try {
      return fn();
    } finally {
      var fim = Ep && Ep.fecharCiclo ? Ep.fecharCiclo() : null;
      if (abriu) {
        CICLO = null;
        if (med && fim) {
          med.contar("progressao.reaproveitada", fim.reaproveitados);
          med.contar("progressao.calculada", fim.calculados);
        }
      }
    }
  }

  function emCiclo() { return !!CICLO; }

  /* A marca do que calcular() lê além da progressão: os recursos atuais,
     as condições aplicadas, as regras opcionais e o que muda a carga. */
  function marcaDoCalculo(ficha, inventario) {
    var r = ficha.recursos || {};
    var cond = ficha.condicoes || {};
    var itens = inventario && Array.isArray(inventario.itens) ? inventario.itens : null;
    return [
      inventario, itens, itens ? itens.length : -1,
      r.pv, r.pe, r.san, r.pd, ficha.recursos,
      ficha.condicoes, Array.isArray(cond.efeitos) ? cond.efeitos.length : -1,
      ficha.opcionais, ficha.atributos, ficha.nex, ficha.nivel, ficha.classe, ficha.origem,
      ficha.bonusExtra, ficha.ajustes, ficha.periciasAjustes, ficha.sacrificios,
      Array.isArray(ficha.sacrificios) ? ficha.sacrificios.length : -1,
      ficha.barganhaInsana, ficha.estadoDasOrigens, ficha.arquivo5, ficha.arquivo6, ficha.arquivo7, ficha.arquivo9,
      ficha.idade, ficha.idade ? JSON.stringify(ficha.idade) : "",
      ficha.grausRevisados, ficha.excecoes,
      ficha.heranca, Array.isArray(ficha.ajustes) ? ficha.ajustes.length : -1, MESA.versao,
      ficha.proficienciasManuais,
    ];
  }

  function mesmaMarca(a, b) {
    if (!a || !b || a.length !== b.length) return false;
    for (var i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  function lembrado(mapa, ficha, marca) {
    if (!mapa) return null;
    var lista = mapa.get(ficha);
    if (!lista) return null;
    for (var i = 0; i < lista.length; i++) if (mesmaMarca(lista[i].marca, marca)) return lista[i];
    return null;
  }

  function lembrar(mapa, ficha, marca, valor) {
    if (!mapa) return;
    var lista = mapa.get(ficha) || [];
    lista.push({ marca: marca, valor: valor });
    mapa.set(ficha, lista);
  }

  function efeitosDoTipo(ficha, tipo, inventario) {
    return modificadores(ficha, inventario).filter(function (m) { return m.efeito.tipo === tipo; });
  }

  /* =================================================================
     ATRIBUTOS
     -----------------------------------------------------------------
     `atributoBase` é o que está gravado: o valor da criação e os
     ajustes que a mesa fez à mão. `atributo` é o que vale na conta: a
     base mais os aumentos de atributo e os efeitos de poder, somados
     na ordem das etapas.
     ================================================================= */

  function atributoBase(ficha, chave) {
    return inteiro(ficha && ficha.atributos ? ficha.atributos[chave] : 0, 0);
  }

  /* opcoes.semSacrificio (v6.5): o sacrifício de Ser Testado (AS7 p. 82)
     "não afeta PV, PE, SAN ou número de perícias treinadas" — as contas
     de recurso pedem o atributo sem ele. Os +1 do dia (procedimento das
     variantes de Monstruoso) valem em tudo. */
  function atributo(ficha, chave, opcoes) {
    var est = estadoDe(ficha);
    var v = (est && est.atributos && est.atributos[chave] !== undefined) ? est.atributos[chave] : atributoBase(ficha, chave);
    return A7() ? v + A7().ajusteDeAtributo(ficha, chave, opcoes) : v;
  }
  function atributoSemSacrificio(ficha, chave) { return atributo(ficha, chave, { semSacrificio: true }); }

  /* A conta aberta de um atributo: base e cada efeito. */
  function composicaoDoAtributo(ficha, chave) {
    var c = conta();
    c.soma("Valor da ficha", atributoBase(ficha, chave), "criação e ajustes à mão");
    var orgHb = C.origem(ficha && ficha.origem);
    var IDa = global.RAMAOrdemIdade;
    if (orgHb && orgHb.homebrew && !(IDa && !IDa.recebePoderDeOrigem(ficha))) (orgHb.efeitos || []).forEach(function (ef) {
      if (ef.tipo === "atributo" && ef.atributo === chave) c.soma(orgHb.poder, ef.valor, "Origem: " + orgHb.nome);
    });
    efeitosDaProgressao(ficha).forEach(function (ef) {
      if ((ef.tipo === "aumentoAtributo" || ef.tipo === "atributo") && ef.atributo === chave) {
        c.soma(ef.fonte, ef.valor, ef.detalhe);
      }
    });
    if (A7()) {
      A7().partesDoAtributo(ficha, chave).forEach(function (p) {
        c.soma(p.fonte, p.valor, "até o fim do dia" + (p.nota ? " · " + p.nota : ""));
      });
    }
    return c;
  }

  /* =================================================================
     PONTOS DE VIDA, ESFORÇO E SANIDADE
     -----------------------------------------------------------------
     OPRPG p.25, p.29, p.33. O valor inicial vale no primeiro degrau; a
     partir dele, cada degrau soma o incremento da classe.
     ================================================================= */

  function passosDoEfeito(ficha, ef) {
    if (ef.trilho === "exposicao" && E()) return E().degrauDeExposicao(exposicao(ficha));
    var t = trilho(ficha);
    return t.comum ? 0 : Math.max(1, t.passos);
  }

  /* A base de quem é — ou foi — Mundano ou Sobrevivente: o valor
     inicial da classe e, no Sobrevivente, o incremento FIXO por estágio
     ("A cada novo estágio: +2 PV, +1 PE, +2 SAN"; PD +2, SAH p. 104).
     Vigor e Presença NÃO se somam de novo a cada estágio. Devolve false
     quando a classe não tem tabela para o recurso (PD do Mundano). */
  function baseDeComum(c, ficha, cl, qual, estagio, atribPe) {
    var inicial = cl[qual + "Inicial"];
    if (!inicial) return false;
    var chave = inicial.atributo ? ((qual === "pe" || qual === "pd") && atribPe ? atribPe : inicial.atributo) : null;
    var valorAtrib = chave ? atributoSemSacrificio(ficha, chave) : 0;
    c.soma(cl.nome + ", inicial", inicial.base + valorAtrib,
      chave ? "base " + inicial.base + " + " + siglaDe(chave) + " " + valorAtrib : "");
    var porEstagio = cl[qual + "PorEstagio"];
    if (porEstagio && estagio > 1) {
      c.soma((estagio - 1) + "× novo estágio", porEstagio * (estagio - 1),
        porEstagio + " por estágio, fixo, até o " + estagio + "º (Sobrevivendo ao Horror, p. " + (qual === "pd" ? 104 : 30) + ")");
    }
    return true;
  }

  function maximoDeRecurso(ficha, qual) {
    var c = conta();
    var classe = C.classe(ficha.classe);
    if (!classe) return c;

    var t = trilho(ficha);
    var fase = faseDe(ficha);
    /* Quem não é agente está no degrau 0: nada "por NEX" soma ainda. */
    var passos = fase.comum ? 0 : Math.max(1, t.passos);

    var inicial = classe[qual + "Inicial"];
    var porNex = classe[qual + "PorNex"];

    /* Evolução por Patentes (SAH p. 110-112): PV e PD pela tabela da
       classe — inicial + atributo, e mais (base + atributo) a cada nova
       patente. Não há PE nem Sanidade. Os efeitos que contam por degrau
       (Calejado) usam o limite de PD como nível (p. 109). */
    if (t.porPatente && (qual === "pv" || qual === "pd")) {
      var tabEp = C.EVOLUCAO_PATENTES.classes[classe.chave] && C.EVOLUCAO_PATENTES.classes[classe.chave][qual];
      if (tabEp) {
        inicial = { base: tabEp.base, atributo: tabEp.atributo };
        porNex = { base: tabEp.porPatente, atributo: tabEp.atributo };
        if (qual === "pv") {
          var tabelaTroca = efeitosDoTipo(ficha, "tabelaDePv")[0];
          if (tabelaTroca) c.aviso = tabelaTroca.fonte + " troca a tabela de PV por NEX; com Evolução por Patentes vale a tabela da patente (" + C.nomeDoLivro("SAH") + ", p. " + C.EVOLUCAO_PATENTES.classes[classe.chave].pagina + ").";
        }
      }
    }
    if (!fase.comum && (!inicial || !porNex)) return c;

    /* Vitalidade Sofrida (AS3 p. 108): a tabela de PV muda para 24 + Vig
       e 6 + Vig, nos níveis que já tem e nos futuros. É uma TROCA da
       tabela, não um bônus: a conta é refeita com ela, uma vez só. */
    var tabelaPv = qual === "pv" && !fase.comum && !t.porPatente ? efeitosDoTipo(ficha, "tabelaDePv")[0] : null;
    if (tabelaPv) {
      inicial = Object.assign({}, inicial, { base: tabelaPv.efeito.inicial });
      porNex = Object.assign({}, porNex, { base: tabelaPv.efeito.porNex });
    }

    /* Pontos de determinação (SAH p.104): "todos os demais efeitos e
       mecânicas relacionados a pontos de esforço se aplicam diretamente a
       pontos de determinação". Então os PD somam, além da tabela da
       classe, tudo o que soma PE — e nada do que soma Sanidade ("ignore
       as demais referências a Sanidade"). */
    var comoPe = qual === "pe" || qual === "pd";

    /* Racionalidade Inflexível troca a Presença pelo Intelecto no
       cálculo dos PE (SAH p.35). */
    var atribPe = null;
    if (comoPe) {
      efeitosDoTipo(ficha, "atributoDoPe").forEach(function (m) { atribPe = m.efeito.atributo; });
    }
    if (fase.comum) {
      /* Mundano ou Sobrevivente, hoje. */
      if (!baseDeComum(c, ficha, classe, qual, fase.estagio, atribPe)) {
        c.semTabela = qual === "pd"
          ? "O livro não traz pontos de determinação para o " + classe.nome + " (Sobrevivendo ao Horror, p. 104, lista só as três classes e o Sobrevivente). A base fica em 0; um ajuste da mesa, se houver, aparece separado."
          : "";
      }
    } else {
      var chavePorNex = porNex.atributo ? (atribPe || porNex.atributo) : null;
      var atribPorNex = chavePorNex ? atributoSemSacrificio(ficha, chavePorNex) : 0;

      var anterior = fase.anterior ? C.classe(fase.anterior) : null;
      var ganhos = anterior && C.TRANSICOES[fase.anterior] ? C.TRANSICOES[fase.anterior].classes[classe.chave] : null;

      if (t.porPatente) {
        var tabC = C.EVOLUCAO_PATENTES.classes[classe.chave];
        var chaveEp = inicial.atributo ? ((qual === "pd") && atribPe ? atribPe : inicial.atributo) : null;
        var atribEp = chaveEp ? atributoSemSacrificio(ficha, chaveEp) : 0;
        var porPat = porNex.base + atribEp;
        c.soma(classe.nome + ", recruta (" + tabC.tabela + ")", inicial.base + atribEp,
          "base " + inicial.base + " + " + siglaDe(chaveEp) + " " + atribEp + " — Sobrevivendo ao Horror, p. " + tabC.pagina);
        if (t.patente > 0) {
          c.soma(t.patente + "× nova patente", porPat * t.patente, porPat + " por patente (" + porNex.base + " + " + siglaDe(chaveEp) + " " + atribEp + ") até " + t.rotulo);
        }
      } else if (anterior && ganhos && !(qual === "pd" && fase.anterior === "mundano")) {
        /* Agente que foi Mundano ou Sobrevivente: parte do que aquela
           fase deu, soma os ganhos da transição e, dali em diante, sobe
           como a classe nova. */
        baseDeComum(c, ficha, anterior, qual, fase.estagioAnterior, atribPe);
        var tr = C.TRANSICOES[fase.anterior];
        /* Com "Jogando sem Sanidade", o que soma PE soma PD (SAH p. 104):
           o ganho de PE da transição vale para os PD; o de Sanidade, não. */
        var ganho = qual === "pd" ? (ganhos.pe || 0) : (ganhos[qual] || 0);
        c.soma(tr.titulo + " (" + classe.nome + ")", ganho,
          (qual === "pd" ? "o ganho de PE da transição vale para os PD — " : "") +
          C.nomeDoLivro(tr.fonte) + ", p. " + tr.pagina);
      } else {
        /* Agente de sempre — e o Mundano que virou agente, nos PD: o
           livro não tem PD de Mundano, e a transição dele dá exatamente
           os valores de um agente novato; os PD seguem a tabela da classe
           a partir daí. Ver docs/ORDEM-REGRAS.md. */
        var chaveInicial = inicial.atributo ? (atribPe || inicial.atributo) : null;
        var atribInicial = chaveInicial ? atributoSemSacrificio(ficha, chaveInicial) : 0;
        c.soma(classe.nome + ", inicial" + (tabelaPv ? " (" + tabelaPv.fonte + ")" : ""), inicial.base + atribInicial,
          (chaveInicial ? "base " + inicial.base + " + " + siglaDe(chaveInicial) + " " + atribInicial : "") +
          (anterior ? " — sem tabela de PD para o " + anterior.nome + ", vale a da classe desde a transição" : ""));
      }

      if (passos > 1 && !t.porPatente) {
        var porDegrau = porNex.base + atribPorNex;
        c.soma((passos - 1) + "× degrau de progressão" + (tabelaPv ? " (" + tabelaPv.fonte + ")" : ""), porDegrau * (passos - 1),
          porDegrau + " por degrau até " + t.rotulo);
      }
    }

    /* --- efeitos de origem, por degrau de progressão ---
       "Calejado: +1 PV para cada 5% de NEX" (OPRPG p.18). Com a regra
       de NEX & Experiência, o próprio livro diz que isso vira "+1 PV
       por nível" (SAH p.98) — que é o que `trilho` já entrega. */
    var chaveDegrau = qual === "pv" ? "pvPorNex" : (qual === "san" ? "sanPorNex" : null);
    if (chaveDegrau) {
      efeitosDoTipo(ficha, chaveDegrau).forEach(function (m) {
        c.soma(m.fonte, m.efeito.valor * passos, m.detalhe);
      });
    }

    /* --- PV fixos de habilidade (Durão, SAH p. 31) --- */
    if (qual === "pv") {
      efeitosDoTipo(ficha, "pvFixo").forEach(function (m) {
        c.soma(m.fonte, m.efeito.valor, m.detalhe);
      });
      /* "+1 PV para cada 10% de NEX" (Treinado pela Hell Hunters, AS9
         p. 38): um a cada dois degraus. */
      efeitosDoTipo(ficha, "pvPorDoisDegraus").forEach(function (m) {
        var n2 = Math.floor(passos / 2);
        c.soma(m.fonte, m.efeito.valor * n2, "1 a cada 10% de NEX × " + n2);
      });
    }

    /* --- efeitos de poder e habilidade, por degrau --- */
    var porDegrauDoPoder = qual === "pv" ? "pvPorDegrau" : (comoPe ? "pePorDegrau" : null);
    if (porDegrauDoPoder) {
      efeitosDoTipo(ficha, porDegrauDoPoder).forEach(function (m) {
        var n = passosDoEfeito(ficha, m.efeito);
        c.soma(m.fonte, m.efeito.valor * n,
          m.efeito.valor + " por " + (m.efeito.trilho === "exposicao" ? "5% de NEX de exposição" : "degrau") + " × " + n);
      });
    }

    if (comoPe) {
      efeitosDoTipo(ficha, "dedicacao").forEach(function (m) {
        /* "+1 PE, e mais 1 PE adicional a cada NEX ímpar (15%, 25%…)"
           — OPRPG p.21. Os degraus ímpares são o 3º (15%), o 5º (25%)…
           ou seja, um a cada dois degraus a partir do terceiro. */
        var extras = passos >= 3 ? Math.floor((passos - 1) / 2) : 0;
        c.soma(m.fonte, 1 + extras, m.detalhe);
      });
      efeitosDoTipo(ficha, "pePorDoisDegraus").forEach(function (m) {
        var n = Math.floor(passos / 2);
        c.soma(m.fonte, m.efeito.valor * n, "1 a cada 2 degraus × " + n);
      });
      efeitosDoTipo(ficha, "peFixo").forEach(function (m) {
        c.soma(m.fonte, m.efeito.valor, m.detalhe);
      });
      efeitosDoTipo(ficha, "peAtributo").forEach(function (m) {
        c.soma(m.fonte, atributoSemSacrificio(ficha, m.efeito.atributo), siglaDe(m.efeito.atributo) + " somado aos PE");
      });
    }

    if (qual === "san") {
      /* SAN fixa (efeito de origem, trilha, poder ou habilidade Homebrew),
         antes da metade do Cultista Arrependido. */
      efeitosDoTipo(ficha, "sanFixo").forEach(function (m) {
        c.soma(m.fonte, m.efeito.valor, m.detalhe);
      });
      /* Transcender: "você recebe o poder escolhido, mas não ganha
         Sanidade neste aumento de NEX" (OPRPG p.26). */
      efeitosDoTipo(ficha, "sanPerdidaTranscender").forEach(function (m) {
        c.soma("Transcender", -porNex.base, "Sanidade não ganha em " + m.detalhe);
      });

      /* Sanidade pela metade (Cultista Arrependido, OPRPG p.18). Entra
         depois de tudo, porque o livro fala em "metade da Sanidade
         normal para sua classe" — o que já foi somado até aqui. */
      var metade = efeitosDoTipo(ficha, "sanidadeMetade");
      if (metade.length) {
        var perdido = c.total - Math.floor(c.total / 2);
        c.soma(metade[0].fonte, -perdido, metade[0].detalhe + " — metade da Sanidade da classe");
      }
    }

    /* Poderes de origem que mexem nos recursos (SAH p. 8-13), sempre a
       partir de um registro feito por clique:
         Poder da Amizade — o melhor amigo morreu: –1 PE por 5% de NEX até
           o fim da missão (com NEX & Experiência, por nível);
         Luta ou Fuga — +2 PE temporários até o fim da cena;
         Fome do Outro Lado — cada refeição, –1 de Sanidade permanente
           (com Jogando sem Sanidade, referência a Sanidade é ignorada). */
    if (comoPe) {
      var col = estadoDaOrigem(ficha, "colegial");
      if (col && col.amigoPerdido && passos > 0) {
        c.soma("Poder da Amizade · melhor amigo morreu", -passos, "–1 por 5% de NEX, até o fim da missão (SAH p. 9)");
      }
      var pro = estadoDaOrigem(ficha, "profetizado");
      var cenaAtual = (ficha.condicoes && ficha.condicoes.cena && ficha.condicoes.cena.id) || "inicial";
      if (pro && pro.peTemporarios && pro.cena && pro.cena === cenaAtual) {
        c.soma("Luta ou Fuga · temporários", pro.peTemporarios, "até o fim da cena (SAH p. 13)");
      }
    }
    if (qual === "san") {
      var chef = estadoDaOrigem(ficha, "chefDoOutroLado");
      if (chef && chef.refeicoes) c.soma("Fome do Outro Lado · refeições", -chef.refeicoes, "–1 de Sanidade permanente por refeição (SAH p. 8)");
      /* Barganha Insana (v2.41): cada conjuração resolvida tira o seu 1d4
         do máximo, para sempre. */
      var barganha = perdaDaBarganha(ficha);
      if (barganha.total) {
        c.soma("Barganha Insana · Sanidade permanente", -barganha.total,
          barganha.quantas + " conjuração(ões), 1d4 = " + barganha.dados.join(", "));
      }
    }

    /* Sacrifícios permanentes (Cicatrizado, SAH p. 31): cada um tira 1
       do máximo, para sempre, com a origem na conta. O de PE vale para
       os PD com "Jogando sem Sanidade" — é mecânica de PE. */
    var recursoDoSacrificio = qual === "pv" ? "pv" : (comoPe ? "pe" : "");
    if (recursoDoSacrificio) {
      var sacrificados = (ficha.sacrificios || []).filter(function (x) { return x && x.recurso === recursoDoSacrificio; });
      if (sacrificados.length) {
        c.soma("Cicatrizado · sacrifício permanente", -sacrificados.length,
          sacrificados.length + " × 1 " + recursoDoSacrificio.toUpperCase() + " sacrificado para sempre");
      }
    }

    /* Pontos temporários desta cena (Saúde Sobrenatural, Sangue
       Prazeroso, rubra — AS1 p. 44, 47 e 54). */
    temporariosDaCena(ficha, qual).forEach(function (x) {
      c.soma(x.fonte || "Temporário", x.valor, "até o fim da cena");
    });

    /* Forma suprema (AS2 p. 97): +20 PV e +10 PE atuais e máximos. O
       que soma PE soma PD sem Sanidade (SAH p. 104). */
    if (formaAtivaDe(ficha)) {
      if (qual === "pv") c.soma("Forma suprema", A2().BENEFICIOS_DA_FORMA.pv, "enquanto ativa (Arquivos Secretos 2, p. 97)");
      if (comoPe) c.soma("Forma suprema", A2().BENEFICIOS_DA_FORMA.pe, "enquanto ativa (Arquivos Secretos 2, p. 97)");
    }

    /* Hexatombe (AS2 p. 11, 20 e 24): sede (–10 PV máx.), fome (–10 PE
       máx.), recompensas de Intenção e o desertor — cada lançamento com
       origem, e um lançamento desfeito não conta. */
    if (A2()) {
      var chaveHex = qual === "pv" ? "pvMax" : (comoPe ? "peMax" : "");
      if (chaveHex) {
        A2().lancamentosValendo(ficha, chaveHex).forEach(function (l) {
          c.soma(l.origem || "Hexatombe", l.valor, (l.motivo || "") + (l.dia ? " · dia " + l.dia : ""));
        });
      }
    }

    /* Regras da Paixão (AS3 p. 124): o laço íntimo dá 1d8 PV e PE atuais
       e máximos, anotados à parte; o que soma PE soma PD. */
    if (A3() && (qual === "pv" || comoPe)) {
      A3().bonusDaPaixao(ficha, qual === "pv" ? "pv" : "pe").forEach(function (x) {
        c.soma("Paixão · " + x.nome, x.valor, "Regras da Paixão (Arquivos Secretos 3, p. 124)");
      });
    }

    /* Reter Ritual (AS1 p. 58): enquanto retido, o custo sai do máximo
       — e é mecânica de PE, então vale para os PD sem Sanidade. */
    if (comoPe) {
      var retidas = retencoesValendo(ficha);
      if (retidas.length && peRetidos(ficha)) {
        c.soma("Rituais retidos", -peRetidos(ficha), retidas.length + " ritual(is) com duração retida — " +
          retidas.map(function (x) { return x.nome + " " + x.pe; }).join(", ") + " (Arquivos Secretos 1, p. 58)");
      }
    }

    /* Um ajuste da mesa nos PE é mecânica de PE: com a regra ligada, ele
       vale para os PD — e volta aos PE quando ela é desligada. */
    if (qual === "pd") aplicarMesa(c, ficha, "pe");
    aplicarMesa(c, ficha, qual);

    /* Desertor do Hexatombe (AS2 p. 11): "PV máximos são reduzidos pela
       metade" — depois de tudo, sobre o total. */
    if (qual === "pv" && A2() && A2().lancamentosValendo(ficha, "pvMetade").length && c.total > 0) {
      c.soma("Desertor do Hexatombe", -Math.floor(c.total / 2), "PV máximos pela metade (Arquivos Secretos 2, p. 11)");
    }

    c.piso(0);
    return c;
  }

  function pontosDeVida(ficha) { return maximoDeRecurso(ficha, "pv"); }
  function pontosDeEsforco(ficha) { return maximoDeRecurso(ficha, "pe"); }
  function sanidade(ficha) { return maximoDeRecurso(ficha, "san"); }
  function determinacao(ficha) { return maximoDeRecurso(ficha, "pd"); }

  /* =================================================================
     LIMITE DE PE POR TURNO — OPRPG p.23, Tabela 1.2
     ================================================================= */

  /* Efeitos no LIMITE de gasto por turno (Antes só…, v5.1) — nunca no
     máximo de PE. */
  function somarLimiteDePe(c, ficha) {
    efeitosDoTipo(ficha, "limitePe").forEach(function (m) {
      c.soma(m.fonte, m.efeito.valor, m.detalhe + " — limite de PE por turno");
    });
  }

  function limiteDeEsforco(ficha) {
    var c = conta();
    var t = trilho(ficha);
    var classe = C.classe(ficha && ficha.classe);

    if (t.comum && classe && classe.limitePe) {
      /* Sobrevivente: "sempre 1, em qualquer estágio. Entretanto, você
         sempre pode usar pelo menos uma habilidade em seu custo mínimo
         por turno" (SAH p. 31). O Mundano não tem tabela própria; o
         R.A.M.A. usa o mesmo 1 — o custo do Empenho, a única habilidade
         dele. Ver docs/ORDEM-REGRAS.md. */
      c.soma(classe.nome, classe.limitePe, t.perfil === "sobrevivente"
        ? "sempre 1, em qualquer estágio (SAH p. 31)"
        : "NEX 0%: o livro não traz limite; vale o custo do Empenho");
      c.excecao = "Pelo menos uma habilidade pode ser usada no custo mínimo por turno, mesmo acima do limite.";
      somarLimiteDePe(c, ficha);
      aplicarMesa(c, ficha, "limitePe");
      c.piso(1);
      return c;
    }

    c.soma(t.rotulo, t.passos, "1 por degrau de progressão");

    efeitosDoTipo(ficha, "dedicacao").forEach(function (m) {
      c.soma(m.fonte, 1, m.detalhe + " — limite de PE por turno +1");
    });
    somarLimiteDePe(c, ficha);

    aplicarMesa(c, ficha, "limitePe");
    c.piso(1);
    return c;
  }

  /* =================================================================
     DEFESA — OPRPG p.36
     ================================================================= */

  function defesa(ficha, inventario) {
    var c = conta();

    c.soma("Base", C.REGRAS.defesaBase, "OPRPG p.36");

    /* A proteção em uso soma a Defesa cadastrada nela — uma vez, seja
       qual for a quantidade (duas proteções leves na mochila não são
       duas vestidas). As que não estão em uso não somam. O escudo em
       uso acumula (OPRPG p. 62). Modificações entram como parcelas. */
    var protecao = protecaoEmUso(inventario);

    /* Sintonização Mental com Proteção (AS2 p. 83): com a proteção
       sintonizada vestida, outro atributo no lugar da Agilidade, até o
       próximo interlúdio. */
    var sintP = A2() && protecao.item ? A2().sintonizacaoValendo(ficha, "protecao", protecao.item.id) : null;
    if (sintP) c.soma(nomeDoAtributoCurto(sintP.atributo), atributo(ficha, sintP.atributo), "no lugar da Agilidade: Sintonização Mental com Proteção (AS2 p. 83)");
    else c.soma("Agilidade", atributo(ficha, "agi"));
    if (formaAtivaDe(ficha)) c.soma("Forma suprema", A2().BENEFICIOS_DA_FORMA.defesa, "enquanto ativa (Arquivos Secretos 2, p. 97)");
    /* Rítmo Contagiante (AS3 p. 119): +5 até o fim do combate (a cena),
       +1 por crítico do performático. */
    var ritmo = A3() ? A3().defesaDoRitmo(ficha) : 0;
    if (ritmo) c.soma("Rítmo Contagiante", ritmo, "até o fim do combate (Arquivos Secretos 3, p. 119)");
    if (protecao.item) {
      var couraca = A3() && protecao.item.origemCatalogoId === ID_COURACA ? A3().bonusDaCouraca(ficha, protecao.item.id) : 0;
      if (couraca) protecao.composicao = { base: protecao.composicao.base, ajustes: protecao.composicao.ajustes.concat([{ fonte: couraca + " semana(s) de uso (AS3 p. 115)", valor: couraca }]) };
      c.soma(protecao.item.nome, protecao.composicao.base, "proteção em uso");
      protecao.composicao.ajustes.forEach(function (x) {
        c.soma(protecao.item.nome + " · " + x.fonte, x.valor, "modificação da proteção em uso");
      });
    }
    if (protecao.escudo) {
      c.soma(protecao.escudo.nome, protecao.composicaoEscudo.base, "escudo em uso — acumula com a proteção (OPRPG p.62)");
      protecao.composicaoEscudo.ajustes.forEach(function (x) {
        c.soma(protecao.escudo.nome + " · " + x.fonte, x.valor, "modificação do escudo em uso");
      });
    }
    c.avisos = protecao.avisos;

    efeitosDoTipo(ficha, "defesa", inventario).forEach(function (m) {
      c.soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    var carga = capacidade(ficha, inventario);
    if (carga.sobrecarregado) {
      c.soma("Sobrecarregado", C.REGRAS.penalidadeSobrecarga.defesa, "OPRPG p.53");
    }

    if (ficha.temporarios && ficha.temporarios.defesa) {
      c.soma("Temporário", ficha.temporarios.defesa, "até o fim da cena");
    }

    somarExtra(c, ficha, "defesa", "Bônus extra de Defesa");
    aplicarMesa(c, ficha, "defesa", { inventario: inventario });

    /* Condições e efeitos: a Defesa geral entra na conta; a que depende
       de quem ataca (caído: −5 contra corpo a corpo, +5 contra à
       distância) fica ao lado, como observação. */
    var ef = efeitosDaFicha(ficha);
    c.contextuais = [];
    if (ef) {
      somarEfeitos(c, EF().bonusEm(ef.cond, ef.extra, ["defesa"]));
      c.contextuais = EF().contextuais(ef.cond, ef.extra).filter(function (x) { return /^defesa:/.test(x.alvo); });
    }
    return c;
  }

  /* =================================================================
     BLOQUEIO E ESQUIVA
     -----------------------------------------------------------------
     Bloqueio = valor de Fortitude + bônus extra de Bloqueio.
     Esquiva  = Defesa FINAL + valor de Reflexos + bônus extra de Esquiva.

     "Valor da perícia" é o bônus numérico dela — grau, poderes,
     penalidade de carga, ajustes da mesa e o bônus extra da perícia —,
     o mesmo que entra na rolagem, sem os dados do atributo. Ele vem de
     bonusDePericia: um extra de Fortitude aparece no Bloqueio porque já
     está em Fortitude, e não é somado de novo aqui.

     O bônus em testes de resistência (Reflexos Defensivos, Mente Sã…)
     vale quando a perícia é usada para RESISTIR. Bloquear e esquivar não
     são testes de resistência, então ele não entra — do mesmo jeito que
     não entra no bônus geral dessas perícias.

     A Esquiva usa a Defesa como ela sai de `defesa()`, já com proteção,
     poderes, sobrecarga, temporário, ajustes e o extra de Defesa: é UMA
     parcela, e as parcelas da Defesa não são repetidas.
     ================================================================= */

  function bloqueio(ficha, inventario) {
    var c = conta();
    var fortitude = bonusDePericia(ficha, "fortitude", inventario, false);
    parcelasDaPericia(c, "Fortitude", fortitude);
    /* Bônus de Bloqueio de efeito (Homebrew: origem, trilha, poder,
       habilidade de classe). */
    efeitosDoTipo(ficha, "bloqueio", inventario).forEach(function (m) { c.soma(m.fonte, m.efeito.valor, m.detalhe); });
    somarExtra(c, ficha, "bloqueio", "Bônus extra de Bloqueio");
    aplicarMesa(c, ficha, "bloqueio", { inventario: inventario });
    /* v9.21.2: o Bloqueio é RD — nunca negativo, mesmo com Fortitude −5.
       Só o total para no 0: as parcelas continuam as de verdade, sem
       uma compensação inventada. */
    if (c.total < 0) c.total = 0;
    c.pericia = fortitude.total;
    return c;
  }

  function esquiva(ficha, inventario) {
    var c = conta();
    var def = defesa(ficha, inventario);
    c.soma("Defesa final", def.total, "a Defesa inteira, já com os modificadores e o extra de Defesa");
    var reflexos = bonusDePericia(ficha, "reflexos", inventario, false);
    parcelasDaPericia(c, "Reflexos", reflexos);
    efeitosDoTipo(ficha, "esquiva", inventario).forEach(function (m) { c.soma(m.fonte, m.efeito.valor, m.detalhe); });
    somarExtra(c, ficha, "esquiva", "Bônus extra de Esquiva");
    aplicarMesa(c, ficha, "esquiva", { inventario: inventario });
    c.defesa = def.total;
    c.pericia = reflexos.total;
    return c;
  }

  /* O valor de uma perícia entra aberto na composição — "Reflexos ·
     Veterano +10", "Reflexos · Bônus extra +2" —, e a soma continua
     sendo exatamente o bônus da perícia. Perícia com bônus 0 e nenhuma
     parcela aparece como uma linha "+0", para a conta não esconder que
     ela foi considerada. */
  function parcelasDaPericia(c, nome, contaDaPericia) {
    if (!contaDaPericia.parcelas.length) {
      c.soma(nome, 0, "valor da perícia");
      return;
    }
    contaDaPericia.parcelas.forEach(function (x) {
      c.soma(nome + " · " + x.rotulo, x.valor, x.origem || "valor da perícia");
    });
  }

  /* =================================================================
     DESLOCAMENTO — OPRPG p.36, p.53
     ================================================================= */

  function deslocamento(ficha, inventario) {
    var c = conta();
    /* Tampinha (Criança, Personagens de Idade Variada): o deslocamento
       da criança é 6 m — no lugar do padrão, não somado a ele. */
    var baseIdade = global.RAMAOrdemIdade ? global.RAMAOrdemIdade.deslocamentoBase(ficha) : null;
    if (baseIdade) c.soma(baseIdade.fonte, baseIdade.valor, baseIdade.detalhe);
    else c.soma("Padrão", C.REGRAS.deslocamentoPadrao, "OPRPG p.36");

    efeitosDoTipo(ficha, "deslocamento", inventario).forEach(function (m) {
      c.soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    var carga = capacidade(ficha, inventario);
    if (carga.sobrecarregado) {
      c.soma("Sobrecarregado", C.REGRAS.penalidadeSobrecarga.deslocamento, "OPRPG p.53");
    }

    aplicarMesa(c, ficha, "deslocamento", { inventario: inventario });
    c.piso(0);

    var ef = efeitosDaFicha(ficha);
    if (ef) {
      var d = EF().deslocamento(ef.cond, ef.extra, c.total);
      d.parcelas.forEach(function (x) {
        c.parcelas.push({ rotulo: x.rotulo + (x.texto ? " (" + x.texto + ")" : ""), valor: x.valor, origem: "condição ou efeito" });
        c.total += x.valor;
      });
      c.total = Math.max(0, Math.round(c.total * 10) / 10);
    }
    return c;
  }

  /* =================================================================
     CAPACIDADE DE CARGA — OPRPG p.53
     -----------------------------------------------------------------
     "Você pode carregar um número de espaços de itens igual a 5 por
     ponto de Força (se tiver Força 0, pode carregar apenas 2 espaços)."

     Três números, mostrados separados:

       calculada   a regra: Força, poderes, itens que aumentam a
                   capacidade e ajustes da mesa
       temporário  o ajuste com sinal que quem joga pôs à mão, e que
                   fica até ser tirado — nenhuma duração é inventada
       final       calculada + temporário, nunca abaixo de zero

     O ajuste temporário muda a CAPACIDADE. Ele não mexe na carga dos
     itens, na Força nem nos limites por categoria.
     ================================================================= */

  function gradeLigada(ficha) {
    var O = global.RAMAOrdemOpcionais;
    return !!(O && global.RAMAOrdemGrade && O.ligada(ficha, "inventarioGrade"));
  }

  function capacidade(ficha, inventario) {
    var forca = atributo(ficha, "for");
    var comp = conta();

    var somaAtributo = efeitosDoTipo(ficha, "capacidadeForcaMais", inventario)[0];
    var extra = somaAtributo ? atributo(ficha, somaAtributo.efeito.atributo) : 0;
    var base = forca + extra;

    if (base <= 0) {
      comp.soma("Força 0", C.REGRAS.espacosForcaZero, "OPRPG p.53");
    } else if (somaAtributo) {
      comp.soma("Força " + forca + " + " + siglaDe(somaAtributo.efeito.atributo) + " " + extra,
        base * C.REGRAS.espacosPorForca, somaAtributo.fonte + " · 5 por ponto");
    } else {
      comp.soma("Força " + forca, base * C.REGRAS.espacosPorForca, "5 espaços por ponto · OPRPG p.53");
    }

    efeitosDoTipo(ficha, "capacidade", inventario).forEach(function (m) {
      comp.soma(m.fonte, m.efeito.valor, m.detalhe);
    });
    efeitosDoTipo(ficha, "capacidadeAtributo", inventario).forEach(function (m) {
      comp.soma(m.fonte, atributo(ficha, m.efeito.atributo), siglaDe(m.efeito.atributo) + " somado à capacidade");
    });

    /* Itens que aumentam a capacidade (Mochila Militar, OPRPG p.66).
       Cada item conta uma vez, não por unidade: duas mochilas na
       quantidade não viram duas mochilas vestidas.
       Inventário em grade (v9.23.0, Extras): eles viram RECIPIENTES —
       cada um uma grade de C células — e saem da conta de B. */
    var emGrade = gradeLigada(ficha);
    var recipientes = [];
    itensDe(inventario).forEach(function (item) {
      var d = I() ? I().dadosDoItem(item) : { capacidade: 0 };
      if (!(d.capacidade > 0)) return;
      if (emGrade) recipientes.push({ id: item.id, nome: item.nome || "Mochila", celulas: d.capacidade, item: item });
      else comp.soma(item.nome || "Item", d.capacidade, "item que aumenta a capacidade");
    });

    aplicarMesa(comp, ficha, "capacidade", { inventario: inventario });

    var calculada = Math.max(0, comp.total);
    var temporario = inteiro(ficha.temporarios ? ficha.temporarios.capacidade : 0, 0);
    var bruto = calculada + temporario;
    var final = Math.max(0, bruto);

    var ocupacao = ocupacaoDoInventario(ficha, inventario);

    if (emGrade) {
      /* B: o limite normal sem as mochilas, com as outras fontes e o
         temporário. As mochilas entram DEPOIS, sobre o valor ainda sem
         piso: um ajuste negativo come primeiro a contribuição delas
         (limite = máx(0, bruto + C) — o mesmo da conta sem grade). */
      var semPiso = comp.total + temporario;
      var B = Math.max(0, semPiso);
      var somaC = recipientes.reduce(function (s, r) { return s + r.celulas; }, 0);
      var S = Math.max(0, semPiso + somaC) - B;
      /* Só a unidade SEGURADA nas mãos deixa de pesar. */
      var G = global.RAMAOrdemGrade;
      var livreNaMao = 0;
      ocupacao.itens.forEach(function (oc) {
        var item = itensDe(inventario).filter(function (i) { return i.id === oc.id; })[0];
        var n = G && item ? G.seguradas(item) : 0;
        if (!n) return;
        var tirar = Math.min(oc.total, n * oc.unitarioEfetivo);
        if (tirar > 0) { oc.segurado = Math.round(tirar * 100) / 100; oc.totalNaGrade = Math.round((oc.total - tirar) * 100) / 100; livreNaMao += tirar; }
      });
      var ocupado = Math.max(0, Math.round((ocupacao.total - livreNaMao) * 100) / 100);
      var limiteG = B + S;
      var mesaMaxG = aplicarMesaNumero(ficha, "cargaMaxima", 2 * B + S, { limitar: true, inventario: inventario, incidental: true });
      var maximoG = mesaMaxG.total;
      return {
        composicao: comp,
        calculada: calculada,
        temporario: temporario,
        final: limiteG,
        abaixoDeZero: bruto < 0,
        semTemporario: calculada,
        limite: limiteG,
        maximo: maximoG,
        ocupado: ocupado,
        itens: ocupacao.itens,
        sobrecarregado: ocupado > limiteG,
        acimaDoMaximo: ocupado > maximoG,
        mesaMaximo: mesaMaxG.conta,
        forca: forca,
        grade: {
          B: B, S: S, somaMochilas: somaC, principal: 2 * B,
          recipientes: recipientes, segurado: Math.round(livreNaMao * 100) / 100,
          ocupadoTotal: ocupacao.total,
        },
      };
    }

    /* "Você não pode ultrapassar o dobro desse limite." — com a regra
       da mesa para a carga máxima, quando houver. */
    var mesaMax = aplicarMesaNumero(ficha, "cargaMaxima", final * 2, { limitar: true, inventario: inventario, incidental: true });
    return {
      composicao: comp,
      calculada: calculada,
      temporario: temporario,
      final: final,
      /* O ajuste levaria abaixo de zero: a tela diz isso por extenso em
         vez de mostrar um número negativo ou esconder o ajuste. */
      abaixoDeZero: bruto < 0,
      semTemporario: calculada,

      limite: final,
      maximo: mesaMax.total,
      mesaMaximo: mesaMax.conta,
      ocupado: ocupacao.total,
      itens: ocupacao.itens,
      sobrecarregado: ocupacao.total > final,
      acimaDoMaximo: ocupacao.total > mesaMax.total,
      forca: forca,
    };
  }

  /* =================================================================
     PROTEÇÃO EM USO
     -----------------------------------------------------------------
     No R.A.M.A. uma proteção (item do tipo "armadura") só soma na
     Defesa quando está EM USO — `ordem.emUso` no item.

     Vale UMA proteção vestida e UM escudo. "Bônus na Defesa fornecido
     por um escudo acumula com o de uma proteção" (OPRPG p. 62): o escudo
     é a proteção marcada com `ordem.protecao.tipo = "escudo"` (todo
     escudo do catálogo vem assim; um item antigo sem o tipo conta como
     proteção vestida, como sempre contou). A tela garante um de cada ao
     marcar; se vierem dois marcados (dois aparelhos, um arquivo
     importado), vale o de maior Defesa e a composição avisa.

     A Defesa de cada proteção é a cadastrada mais o que as modificações
     e maldições aplicadas somam (Reforçada, Cinética, Letárgica) — cada
     uma como parcela própria na composição.
     ================================================================= */

  function tipoDeProtecao(item) {
    var d = I() ? I().dadosDoItem(item) : ((item && item.ordem) || {});
    return d.protecao && d.protecao.tipo ? d.protecao.tipo : "";
  }

  function defesaDaProtecao(item, ficha) {
    var base = inteiro(item && item.defesa, 0);
    var ajustes = ajustesDoItem(item).defesa;
    /* Armadura dos Couraças (AS3 p. 115): +1 por semana de uso, até +20. */
    if (ficha && A3() && item && item.origemCatalogoId === ID_COURACA) {
      var semanas = A3().bonusDaCouraca(ficha, item.id);
      if (semanas) ajustes = ajustes.concat([{ fonte: semanas + " semana(s) de uso", valor: semanas }]);
    }
    var total = base + somaDe(ajustes);
    var mesaItem = ficha && item && item.id ? aplicarMesaNumero(ficha, "item:" + item.id + ":defesa", total) : null;
    if (mesaItem && mesaItem.mesa) {
      ajustes = ajustes.concat([{ fonte: "Regra da mesa", valor: mesaItem.total - total }]);
      total = mesaItem.total;
    }
    return { base: base, ajustes: ajustes, total: total, mesa: mesaItem && mesaItem.mesa ? mesaItem.mesa : null };
  }

  /* O que uma proteção do inventário vale agora: "emUso" (soma na Defesa),
     "superada" (marcada em uso, mas outra do mesmo tipo vale mais) ou
     "guardada". `outra` é a que supera. O cartão e a exportação leem daqui. */
  function estadoDaProtecao(inventario, item, emUso) {
    var uso = emUso || protecaoEmUso(inventario);
    if (uso.item === item || uso.escudo === item) return { estado: "emUso", outra: null };
    var outra = tipoDeProtecao(item) === "escudo" ? uso.escudo : uso.item;
    return outra && item.ordem && item.ordem.emUso === true ? { estado: "superada", outra: outra } : { estado: "guardada", outra: null };
  }

  function protecaoEmUso(inventario) {
    var protecoes = itensDe(inventario).filter(function (i) { return i.tipo === "armadura"; });
    var emUso = function (i) { return !!(i.ordem && i.ordem.emUso === true); };
    var maior = function (lista) {
      var escolhida = null;
      lista.forEach(function (i) {
        if (!escolhida || defesaDaProtecao(i).total > defesaDaProtecao(escolhida).total) escolhida = i;
      });
      return escolhida;
    };

    var vestidas = protecoes.filter(function (i) { return tipoDeProtecao(i) !== "escudo"; });
    var escudos = protecoes.filter(function (i) { return tipoDeProtecao(i) === "escudo"; });
    var marcadasVestidas = vestidas.filter(emUso);
    var marcadosEscudos = escudos.filter(emUso);
    var escolhida = maior(marcadasVestidas);
    var escudo = maior(marcadosEscudos);

    var avisos = [];
    if (marcadasVestidas.length > 1) {
      avisos.push("Mais de uma proteção está marcada em uso; só a de maior Defesa (" + escolhida.nome + ") conta. Deixe só uma em uso no inventário.");
    }
    if (marcadosEscudos.length > 1) {
      avisos.push("Mais de um escudo está marcado em uso; só o de maior Defesa (" + escudo.nome + ") conta.");
    }
    if (!marcadasVestidas.length && !marcadosEscudos.length && protecoes.length) {
      avisos.push((protecoes.length === 1 ? protecoes[0].nome + " está" : "Há proteções") +
        " no inventário, mas nenhuma está em uso. Use o botão “Usar” no cartão da proteção para somar a Defesa dela.");
    }

    return {
      item: escolhida,
      defesa: escolhida ? defesaDaProtecao(escolhida).total : 0,
      composicao: escolhida ? defesaDaProtecao(escolhida) : null,
      escudo: escudo,
      defesaEscudo: escudo ? defesaDaProtecao(escudo).total : 0,
      composicaoEscudo: escudo ? defesaDaProtecao(escudo) : null,
      /* "impõe –5 em testes de perícias que sofrem penalidade de carga"
         (OPRPG p. 62) — só a proteção pesada, e só em uso. */
      pesadaEmUso: !!escolhida && tipoDeProtecao(escolhida) === "pesada",
      marcadas: marcadasVestidas.concat(marcadosEscudos),
      protecoes: protecoes,
      avisos: avisos,
    };
  }

  function itensDe(inventario) {
    return (inventario && Array.isArray(inventario.itens)) ? inventario.itens.filter(Boolean) : [];
  }

  /* =================================================================
     MODIFICAÇÕES E MALDIÇÕES DE UM ITEM
     -----------------------------------------------------------------
     O que cada modificação ou maldição aplicada soma, lido do RETRATO
     guardado no próprio item (`ordem.modificacoes`) — nunca do catálogo,
     que pode mudar ou nem estar carregado.

       categoria   +I por modificação (OPRPG p. 60); a primeira maldição
                   do item soma II e as seguintes, I (p. 144)
       o resto     o que o retrato traz em `calculo`: espaços, Defesa,
                   ataque, dano, dados de dano, margem, alcance

     Nada disto é gravado: o item guarda os valores-base, e tirar a
     modificação desfaz a conta na leitura seguinte.
     ================================================================= */

  function ajustesDoItem(item) {
    var d = I() ? I().dadosDoItem(item) : ((item && item.ordem) || {});
    var saida = {
      categoria: [], espacos: [], defesa: [], ataque: [], dano: [], dadosDano: [],
      margem: [], margemDobra: [], alcance: [], alcanceSeDistancia: [], multiplicador: [],
      automatica: false, lista: [],
    };
    var maldicoes = 0;
    (d.modificacoes || []).forEach(function (m) {
      saida.lista.push(m);
      var fonte = m.nome;
      if (m.natureza === "maldicao") {
        maldicoes++;
        saida.categoria.push({ valor: maldicoes === 1 ? 2 : 1, fonte: fonte + " (maldição)" });
      } else if (!m.semAcrescimoDeCategoria) {
        saida.categoria.push({ valor: 1, fonte: fonte + " (modificação)" });
      }
      var c = m.calculo || {};
      ["espacos", "defesa", "ataque", "dano", "dadosDano", "margem", "alcance", "alcanceSeDistancia"].forEach(function (k) {
        if (c[k]) saida[k].push({ valor: c[k], fonte: fonte });
      });
      if (c.margemDobra) saida.margemDobra.push({ fonte: fonte });
      if (c.automatica) saida.automatica = true;
    });
    /* Ajuste residual de importação (v2.34): uma parcela com origem por
       dimensão. Tirar uma modificação muda a conta; o ajuste não a refaz. */
    var imp = d.ajustesImportados;
    if (imp) {
      ["categoria", "espacos", "defesa", "ataque", "dano", "dadosDano", "margem", "multiplicador"].forEach(function (k) {
        if (imp[k]) saida[k].push({ valor: imp[k], fonte: "Importação (diferença observada)", detalhe: imp.motivo || "" });
      });
    }
    return saida;
  }

  function numeroCurto(v) { return String(Math.round(v * 100) / 100).replace(".", ","); }

  /* Duas aplicações seguidas no mesmo número (todas as armas, depois
     esta): o total da segunda, as duas contas. */
  function encadearMesa(a, b) {
    if (!b.mesa) return a;
    if (!a.mesa) return b;
    b.conta.mesas = (a.conta.mesas || []).concat(b.conta.mesas || []);
    return b;
  }

  function somaDe(lista) {
    return (lista || []).reduce(function (s, x) { return s + (Number(x.valor) || 0); }, 0);
  }

  /* Quanto cada item ocupa, com as exceções das habilidades. */
  function ocupacaoDoInventario(ficha, inventario) {
    var itens = itensDe(inventario);
    var meio = efeitosDoTipo(ficha, "meioEspaco", inventario)[0];

    var reducoes = {};
    efeitosDoTipo(ficha, "espacoItem", inventario).forEach(function (m) {
      (m.efeito.itens || []).forEach(function (id) {
        (reducoes[id] = reducoes[id] || []).push({ valor: m.efeito.reducao || 1, fonte: m.fonte });
      });
    });

    /* Municiador Ambulante (AS9 p. 39): os pacotes preparados no último
       municiar não ocupam espaço — contados pacote a pacote, na ordem do
       inventário, até o número preparado. */
    var pacotesLivres = A9() && ficha.arquivo9 && A9().temPoder(ficha, "municiadorAmbulante") ? ficha.arquivo9.municiar.pacotes : 0;

    var total = 0;
    var lista = itens.map(function (item) {
      var e = I() ? I().espacosDoItem(item) : { unitario: Math.max(0, Number(item.espacos) || 0), padrao: false, quantidade: 1 };
      var unitario = e.unitario;
      var notas = [];

      /* Modificações que mudam o espaço (Discreta −1; Reforçada e
         Blindada +1): por unidade, antes de tudo, nunca abaixo de 0. */
      var ajustesEspaco = ajustesDoItem(item).espacos;
      if (ajustesEspaco.length) {
        unitario = Math.max(0, Math.round((unitario + somaDe(ajustesEspaco)) * 100) / 100);
        ajustesEspaco.forEach(function (x) {
          notas.push(x.fonte + ": " + (x.valor > 0 ? "+" : "−") + Math.abs(x.valor) + " espaço por unidade");
        });
      }

      /* Regra da mesa nos espaços deste item, por unidade. */
      var mesaEspaco = aplicarMesaNumero(ficha, "item:" + item.id + ":espacos", unitario, { limitar: true, inventario: inventario, incidental: true });
      if (mesaEspaco.mesa) {
        notas.push("Regra da mesa: " + numeroCurto(unitario) + " → " + numeroCurto(mesaEspaco.total) + " espaço(s) por unidade");
        unitario = mesaEspaco.total;
      }

      /* Inventário Organizado: "itens [...] que normalmente ocupam meio
         espaço (0,5), em vez disso ocupam 1/4 de espaço" (SAH p.34). */
      if (meio && unitario === 0.5) {
        unitario = 0.25;
        notas.push(meio.fonte + ": meio espaço vira um quarto");
      }

      var soma = unitario * e.quantidade;

      /* Arquivos Secretos 4 (v2.38). Foco Gravitacional: o equipamento
         escolhido ocupa 0 espaços enquanto está guardado (uma unidade;
         empunhado, volta a pesar). Lança-granadas: as granadas carregadas
         continuam pesando, no próprio lançador. */
      var d4 = I() ? I().dadosDoItem(item) : {};
      if (A4() && ficha.arquivo4 && ficha.arquivo4.foco && ficha.arquivo4.foco.itens.indexOf(item.id) >= 0 && !d4.empunhada) {
        var semPeso = Math.min(unitario, soma);
        if (semPeso > 0) { soma -= semPeso; notas.push("Foco Gravitacional: guardado, ocupa 0 espaços"); }
      }
      if (d4.lancador && d4.lancador.carregadas && d4.lancador.carregadas.length) {
        var dasGranadas = d4.lancador.carregadas.reduce(function (s, g) { return s + (g.espacos === undefined ? 1 : g.espacos); }, 0);
        if (dasGranadas) { soma += dasGranadas; notas.push(d4.lancador.carregadas.length + " granada(s) carregada(s): +" + dasGranadas + " espaço(s)"); }
      }

      /* Revólver compacto: treinado em Crime, UMA unidade não ocupa
         espaço (SAH p. 37). */
      var dadosArma = item.tipo === "arma" && I() ? I().dadosDoItem(item).arma : null;
      var semEspaco = dadosArma && dadosArma.semEspacoSeTreinado;
      if (semEspaco && C.pericia(semEspaco) && grauDaPericia(ficha, semEspaco) !== "destreinado") {
        var livre = Math.min(unitario, soma);
        if (livre > 0) {
          soma -= livre;
          notas.push("Treinado em " + C.pericia(semEspaco).nome + ": uma unidade não ocupa espaço");
        }
      }

      /* Mochila de Utilidades: "um item [...] ocupa 1 espaço a menos"
         (OPRPG p.29). Um item — uma unidade —, nunca abaixo de zero. */
      (reducoes[item.id] || []).forEach(function (r) {
        var tirar = Math.min(r.valor, unitario);
        if (tirar > 0) {
          soma -= tirar;
          notas.push(r.fonte + ": −" + tirar + " espaço");
        }
      });

      if (pacotesLivres > 0 && A9().ehMunicao(item) && soma > 0) {
        var preparados = Math.min(pacotesLivres, e.quantidade);
        var semPesoM = Math.min(soma, preparados * unitario);
        pacotesLivres -= preparados;
        if (semPesoM > 0) { soma -= semPesoM; notas.push("Municiador Ambulante: " + preparados + " pacote(s) preparado(s) não ocupam espaço"); }
      }

      /* Duas casas: 0,1 × 3 é 0,3, e não 0,30000000000000004 — que
         passaria do limite por um fio. */
      soma = Math.max(0, Math.round(soma * 100) / 100);
      total += soma;

      return {
        id: item.id,
        nome: item.nome,
        unitario: e.unitario,
        unitarioEfetivo: unitario,
        quantidade: e.quantidade,
        total: soma,
        padrao: e.padrao,
        notas: notas,
      };
    });

    return { total: Math.round(total * 100) / 100, itens: lista };
  }

  /* =================================================================
     VALORES EFETIVOS DE CADA ITEM
     -----------------------------------------------------------------
     A ÚNICA origem do que a tela mostra de um item: categoria original
     e efetiva, espaços por unidade (original e efetivo), quantidade,
     ocupação total da pilha (original e efetiva) e os modificadores com
     a fonte de cada um. Sai das mesmas duas contas que a carga e os
     limites por categoria usam — cabeçalho, detalhes, carga e patente
     não têm como divergir.

     Nada disto é gravado: o item guarda só os valores-base, e os
     efetivos nascem de novo a cada leitura. Zero é um resultado válido
     e nunca é trocado pelo valor-base.
     ================================================================= */

  function itensEfetivos(ficha, inventario) {
    var ocupacao = ocupacaoDoInventario(ficha, inventario);
    var uso = usoPorCategoria(ficha, inventario);

    var categoria = {};
    var guardar = function (x) {
      categoria[x.id] = { base: x.base, efetiva: x.efetiva, reducoes: x.reducoes.slice(), acrescimos: (x.acrescimos || []).slice(), acimaDeIV: x.efetiva > 4 };
    };
    CATEGORIAS.forEach(function (n) { uso.categorias[n].itens.forEach(guardar); });
    uso.acimaDeIV.forEach(guardar);

    var porId = {};
    ocupacao.itens.forEach(function (o) {
      var totalBase = Math.round(o.unitario * o.quantidade * 100) / 100;
      porId[o.id] = {
        id: o.id,
        nome: o.nome,
        quantidade: o.quantidade,
        espacos: {
          unitario: o.unitario,
          unitarioEfetivo: o.unitarioEfetivo,
          padrao: o.padrao,
          totalBase: totalBase,
          total: o.total,
          modificado: o.total !== totalBase || o.unitarioEfetivo !== o.unitario,
          notas: o.notas.slice(),
        },
        categoria: categoria[o.id] || { base: null, efetiva: null, reducoes: [], acrescimos: [], acimaDeIV: false },
      };
    });

    return { porId: porId, ocupado: ocupacao.total, categorias: uso.categorias, semCategoria: uso.semCategoria, acimaDeIV: uso.acimaDeIV };
  }

  /* =================================================================
     ATAQUE E DANO DE UMA ARMA — OPRPG p. 54–59
     -----------------------------------------------------------------
     Os botões Ataque e Dano de uma arma da ficha de Ordem rolam com os
     números DE ORDEM — o grau e os poderes da perícia, o atributo
     efetivo —, pelo mesmo motor de dados da ficha universal.

       perícia     a escolhida na arma; sem ela, Luta para corpo a
                   corpo e Pontaria para o resto (p. 54)
       atributo    o da perícia; arma ágil usa Agilidade se for maior
                   (p. 59). A penalidade em dados da arma (motosserra:
                   −1) tira dados do teste
       ataque      o bônus da perícia, o bônus da arma e o que as
                   modificações somam (Certeira, Alongada)
       dano        os dados da arma (+ dados de Calibre Grosso), e soma
                   Força em corpo a corpo e arremesso; arco composto e
                   estilingue também; arma ágil soma o maior entre
                   Força e Agilidade; disparo e fogo, nada (p. 54)
       margem      a da arma; Predadora dobra antes de qualquer aumento,
                   e Perigosa e Mira Laser somam +2 (p. 60, 146);
                   Golpe de Sorte soma +1 e, com a afinidade, +1 no
                   multiplicador (p. 115)

     O que depende de escolha na hora — rajada, dois canos, mirar, pagar
     PE, alcance dobrado — fica com quem joga.
     ================================================================= */

  var PASSOS_ALCANCE = ["curto", "medio", "longo", "extremo"];
  var PENALIDADE_PROTECAO_PESADA = -5;

  /* `periciasUniversais`: a lista de perícias do corpo da ficha. Uma
     arma criada antes da v2.13 guarda só `periciaId`, apontando para
     essa lista; o NOME dela ("Luta") leva à perícia de Ordem. */
  function periciaDaArma(item, periciasUniversais) {
    var d = I() ? I().dadosDoItem(item) : {};
    if (d.pericia && C.pericia(d.pericia)) return d.pericia;
    if (item && item.periciaId && Array.isArray(periciasUniversais)) {
      var universal = periciasUniversais.filter(function (p) { return p && p.id === item.periciaId; })[0];
      var chave = universal ? chaveDeTexto(universal.nome) : "";
      var deOrdem = C.PERICIAS.filter(function (p) { return chaveDeTexto(p.nome) === chave; })[0];
      if (deOrdem) return deOrdem.chave;
    }
    var a = d.arma || {};
    if (a.tipo === "corpoACorpo") return "luta";
    if (a.tipo) return "pontaria";
    return "";
  }

  function aumentarDados(expressao, mais) {
    var m = /^(\d+)d(\d+)$/.exec(String(expressao || "").trim().toLowerCase());
    if (!m) return String(expressao || "");
    return Math.max(1, parseInt(m[1], 10) + (mais || 0)) + "d" + m[2];
  }

  function nomeDoAtributoCurto(k) {
    var a = C.ATRIBUTOS.filter(function (x) { return x.chave === k; })[0];
    return a ? a.nome : k;
  }

  /* Acoplável (AS2 p. 71): a arma principal de um par acoplado. A outra
     metade não ataca nem conta sozinha enquanto o par estiver unido. */
  function acoplamentoDe(inventario, item) {
    var d = I() ? I().dadosDoItem(item) : ((item && item.ordem) || {});
    var ac = d.acoplavel;
    if (!ac || !ac.acoplada || !ac.principal || !ac.par) return null;
    var par = itensDe(inventario).filter(function (x) { return x && x.id === ac.par; })[0];
    if (!par) return null;
    return { aprimoramento: ac.aprimoramento === "multiplicador" ? "multiplicador" : "margem", parNome: par.nome, par: par };
  }

  function metadeAcoplada(item) {
    var d = I() ? I().dadosDoItem(item) : ((item && item.ordem) || {});
    return !!(d.acoplavel && d.acoplavel.acoplada && !d.acoplavel.principal);
  }

  /* As armas e os pacotes de munição de um inventário: onde um efeito como
     Amaldiçoar Arma pode ficar. O livro (p. 124) pede arma corpo a corpo ou
     munição; a arma à distância entra também porque há mesas que não contam
     munição e põem o efeito direto nela. */
  function alvosDeVinculo(inventario) {
    var CO = global.RAMAOrdemConsumo;
    var lista = itensDe(inventario).map(function (item) {
      if (!item) return null;
      if (CO && CO.ehMunicao(item)) return { id: item.id, nome: item.nome, tipo: "municao" };
      return item.tipo === "arma" ? { id: item.id, nome: item.nome || "Arma sem nome", tipo: "arma" } : null;
    }).filter(Boolean);
    /* Duas Facas: a ordem no inventário diz qual é qual. */
    var vistos = Object.create(null);
    lista.forEach(function (x) { vistos[x.nome] = (vistos[x.nome] || 0) + 1; });
    var posicao = Object.create(null);
    lista.forEach(function (x) {
      var n = x.nome;
      if (vistos[n] < 2) return;
      posicao[n] = (posicao[n] || 0) + 1;
      x.nome = n + " (" + posicao[n] + "ª no inventário)";
    });
    return lista;
  }

  /* Os pacotes de munição com efeito que ESTE disparo pode ter usado.
     `certa` só quando a ficha sabe de qual pacote o tiro saiu: munição
     associada à arma, um pacote só e nenhuma carregada na arma. Nos
     outros casos, quem rola responde. */
  function municoesVinculadas(ficha, inventario, arma) {
    var CO = global.RAMAOrdemConsumo;
    var ef = efeitosDaFicha(ficha);
    if (!ef || !CO || !CO.usaMunicao(arma)) return [];
    var achada = CO.municaoDaArma(inventario, arma);
    var d = I() ? I().dadosDoItem(arma) : {};
    var associada = !!(d.contagem && d.contagem.municao && achada.item);
    var pedida = chaveDeTexto(d.arma && d.arma.municao);
    var vistos = {};
    return (ef.cond.efeitos || []).map(function (inst) {
      var v = inst.vinculo;
      if (!v || v.tipo !== "municao" || !v.item || vistos[v.item] || !EF().ativa(inst)) return null;
      var item = itensDe(inventario).filter(function (x) { return x && x.id === v.item; })[0];
      if (!item) return null;
      if (associada ? achada.item.id !== item.id : (pedida && chaveDeTexto(item.nome) !== pedida && item.origemCatalogoId !== d.arma.municao)) return null;
      vistos[v.item] = true;
      var quantos = Number((I() ? I().dadosDoItem(item) : {}).quantidade) || 1;
      return { id: item.id, nome: item.nome, efeito: inst.nome,
        certa: associada && CO.ligada(ficha, "contagemMunicao") && quantos === 1 && !CO.capacidade(arma) };
    }).filter(Boolean);
  }

  /* As armas que um poder cobre, pelos dados da arma: { proficiencia,
     tipos }. Ninja Urbano usa a mesma regra na proficiência e no dano. */
  function armaCoberta(armas, a) {
    return !!(armas && a && a.proficiencia === armas.proficiencia && armas.tipos.indexOf(a.tipo) >= 0);
  }

  /* `uso.municoes`: os pacotes que ESTE disparo usou, quando se sabe. */
  function armaEfetiva(ficha, inventario, item, periciasUniversais, uso) {
    var d = I() ? I().dadosDoItem(item) : {};
    var a = d.arma || {};
    var aj = ajustesDoItem(item);
    var avisos = [];

    var chave = periciaDaArma(item, periciasUniversais);
    var pe = chave ? C.pericia(chave) : null;
    if (!pe) avisos.push("Escolha a perícia de ataque de " + (item.nome || "a arma") + " no modo edição.");

    var atributoDoTeste = pe ? atributoDaPericia(ficha, chave) : "";
    var agil = false;
    if (a.agil && atributoDoTeste && atributo(ficha, "agi") > atributo(ficha, atributoDoTeste)) {
      atributoDoTeste = "agi";
      agil = true;
    }
    /* Sintonização Mental com Arma (AS2 p. 83): até o próximo
       interlúdio, o atributo escolhido no ataque e no dano. */
    var sintA = A2() ? A2().sintonizacaoValendo(ficha, "arma", item.id) : null;
    if (sintA && pe) { atributoDoTeste = sintA.atributo; agil = false; }
    var quantosDados = atributoDoTeste ? atributo(ficha, atributoDoTeste) : 0;
    /* Os dados a mais e a menos da arma e do momento entram como parcelas
       próprias (com o Limite de Dados, o positivo é limitado antes das
       reduções — AS11 p. 103). */
    var parcelasDeDados = [];
    if (a.dadosAtaque && atributoDoTeste) parcelasDeDados.push({ rotulo: item.nome || "Arma", valor: a.dadosAtaque, detalhe: "dados de ataque da arma" });
    /* Ambidestria (AS3 p. 108): –1d20 nos ataques até o próximo turno. */
    var ambi = A3() ? A3().dadosDeAmbidestria(ficha) : 0;
    if (ambi && atributoDoTeste) parcelasDeDados.push({ rotulo: "Ambidestria", valor: ambi, detalhe: "até o próximo turno (AS3 p. 108)" });
    /* Arma envelhecida pelo Escudo Espiral Temporal (AS6 p. 71): −1 dado. */
    var velha = A6() ? A6().dadosDeEnvelhecimento(item) : 0;
    if (velha && atributoDoTeste) parcelasDeDados.push({ rotulo: "Arma envelhecida", valor: velha, detalhe: "Escudo Espiral Temporal (AS6 p. 71)" });
    /* O contexto do ataque: corpo a corpo ou à distância. Um efeito que
       vale só num deles não vira bônus de todo ataque. */
    var contexto = { ataque: a.tipo === "corpoACorpo" ? "corpo" : (a.tipo ? "distancia" : (chave === "luta" ? "corpo" : "distancia")),
      /* A arma e a munição deste uso: um efeito vinculado só vale nelas. */
      item: item.id, municoes: (uso && uso.municoes) || [] };
    var dados = dadosDoTeste(ficha, chave, Object.assign({ atributo: atributoDoTeste, inventario: inventario, parcelasDeDados: parcelasDeDados }, contexto), quantosDados);
    var dado = atributoDoTeste ? dados.expressao : "-2d20";

    var ataque = pe ? bonusDePericia(ficha, chave, inventario, contexto) : conta();
    if (a.bonusAtaque) ataque.soma(item.nome || "Arma", a.bonusAtaque, "bônus de ataque da arma");
    /* Ácido Corrosivo (AS5 p. 57): só no ataque desarmado ou na arma
       escolhida; o item não muda — o ajuste sai daqui e some no fim da
       cena. */
    var acido = A5() ? A5().acidoNaArma(ficha, item, !!a.desarmado) : null;
    if (acido) ataque.soma("Ácido Corrosivo", acido.ataque, acido.afinidade ? "afinidade (AS5 p. 57)" : "até o fim da cena (AS5 p. 57)");
    aj.ataque.forEach(function (x) { ataque.soma(x.fonte, x.valor, "modificação da arma"); });
    aplicarMesa(ataque, ficha, "armas:ataque", { inventario: inventario, incidental: true, para: item && item.id ? ["item:" + item.id + ":ataque"] : [] });
    if (item && item.id) aplicarMesa(ataque, ficha, "item:" + item.id + ":ataque", { inventario: inventario, incidental: true });

    var maisDados = somaDe(aj.dadosDano);
    var acop = acoplamentoDe(inventario, item);
    var baseDano = item.dano;
    if (acop) {
      /* Acoplável (AS2 p. 71): o dano da forma separada (o de duas mãos,
         quando a arma tem) mais um dado do mesmo tipo. */
      baseDano = a.danoAlternativo && a.danoAlternativo.dano ? a.danoAlternativo.dano : item.dano;
      maisDados += 1;
    }
    var dano = aumentarDados(baseDano, maisDados);
    var alternativo = (!acop && a.danoAlternativo) ? { dano: aumentarDados(a.danoAlternativo.dano, maisDados), rotulo: a.danoAlternativo.rotulo } : null;
    var tabelaD6 = a.danoPorD6 ? a.danoPorD6.map(function (x) { return aumentarDados(x, maisDados); }) : null;

    var extra = conta();
    var atributoDano = a.atributoDano || "";
    if (atributoDano === "melhor" || (atributoDano === "for" && a.agil)) {
      var forca = atributo(ficha, "for");
      var agilidade = atributo(ficha, "agi");
      if (agilidade > forca) extra.soma("Agilidade", agilidade, "arma ágil: Agilidade no lugar de Força (OPRPG p.59)");
      else extra.soma("Força", forca, "OPRPG p.54");
    } else if (atributoDano === "for") {
      extra.soma("Força", atributo(ficha, "for"), "OPRPG p.54");
    } else if (atributoDano === "agi") {
      extra.soma("Agilidade", atributo(ficha, "agi"), "atributo no dano da arma");
    } else if (atributoDano === "pre") {
      extra.soma("Presença", atributo(ficha, "pre"), "Presença no dano em vez de Força ou Agilidade (Instrumento Elétrico de Combate, AS3 p. 109)");
    } else if (atributoDano === "int" || atributoDano === "vig") {
      extra.soma(nomeDoAtributoCurto(atributoDano), atributo(ficha, atributoDano), "atributo escolhido para o dano da arma");
    }
    /* A arma sintonizada troca o atributo do dano, quando a arma soma um. */
    if (sintA && extra.parcelas.length) {
      var antigo = extra.parcelas[0];
      extra.total -= antigo.valor;
      extra.parcelas.shift();
      extra.soma(nomeDoAtributoCurto(sintA.atributo), atributo(ficha, sintA.atributo), "Sintonização Mental com Arma (AS2 p. 83)");
    }
    /* Rancor (recompensa de Intenção no Hexatombe): +5 de dano. */
    if (A2()) {
      A2().lancamentosValendo(ficha, "dano").forEach(function (l) { extra.soma(l.origem || "Hexatombe", l.valor, l.motivo || ""); });
    }
    aj.dano.forEach(function (x) { extra.soma(x.fonte, x.valor, "modificação da arma"); });
    if (acido) extra.soma("Ácido Corrosivo", acido.dano, "dano químico até o fim da cena (AS5 p. 57)");
    /* Dano com um grupo de armas (Ninja Urbano: +2). O mesmo poder duas
       vezes conta uma. */
    var somados = {};
    efeitosDoTipo(ficha, "danoArma", inventario).forEach(function (m) {
      if (somados[m.fonte] || !armaCoberta(m.efeito.armas, a)) return;
      somados[m.fonte] = true;
      extra.soma(m.fonte, m.efeito.valor, m.detalhe || "bônus de dano com a arma");
    });
    aplicarMesa(extra, ficha, "armas:dano", { inventario: inventario, incidental: true, para: item && item.id ? ["item:" + item.id + ":dano"] : [] });
    if (item && item.id) aplicarMesa(extra, ficha, "item:" + item.id + ":dano", { inventario: inventario, incidental: true });
    var efDano = efeitosDaFicha(ficha);
    if (efDano) somarEfeitos(extra, EF().bonusEm(efDano.cond, efDano.extra, ["dano", "dano:" + contexto.ataque], contexto));

    var margemBase = inteiro(item.critico, 0);
    var margem = margemBase;
    var efIntencao = A2() ? A2().efeitosDaIntencao(ficha) : { margem: 0, danoDados: "", fontes: [] };
    var multiplicadorBase = Math.max(1, inteiro(item.multiplicador, 2));
    /* Uma arma sem crítico continua sem. */
    var dosPoderes = margemBase > 0 ? criticoDosPoderes(ficha, inventario) : { margem: [], multiplicador: [] };
    if (margemBase > 0) {
      var faces = 21 - Math.min(20, margemBase);
      if (aj.margemDobra.length) faces *= 2;
      faces += somaDe(aj.margem);
      if (acop && acop.aprimoramento === "margem") faces += 1;
      faces += efIntencao.margem || 0;
      /* Ensaio (Combatente Performático, AS3 p. 119): até o próximo
         interlúdio. */
      faces += A3() ? A3().margemDoEnsaio(ficha) : 0;
      faces += somaDe(dosPoderes.margem);
      margem = Math.max(1, 21 - faces);
    }
    if (acop && acop.aprimoramento === "multiplicador") multiplicadorBase += 1;
    multiplicadorBase = Math.max(1, multiplicadorBase + somaDe(aj.multiplicador) + somaDe(dosPoderes.multiplicador));
    /* As regras da mesa nos parâmetros do crítico: a margem (o menor
       resultado NATURAL que ameaça) e o multiplicador. O d20 rolado não
       muda; muda o número com que ele é comparado. */
    var mesaMargem = null, mesaMultiplicador = null;
    if (margemBase > 0) {
      mesaMargem = aplicarMesaNumero(ficha, "armas:margem", margem, { limitar: true, inventario: inventario, incidental: true, para: item && item.id ? ["item:" + item.id + ":margem"] : [] });
      if (item && item.id) mesaMargem = encadearMesa(mesaMargem, aplicarMesaNumero(ficha, "item:" + item.id + ":margem", mesaMargem.total, { limitar: true, inventario: inventario, incidental: true }));
      margem = mesaMargem.total;
    }
    mesaMultiplicador = aplicarMesaNumero(ficha, "armas:multiplicador", multiplicadorBase, { limitar: true, inventario: inventario, incidental: true, para: item && item.id ? ["item:" + item.id + ":multiplicador"] : [] });
    if (item && item.id) mesaMultiplicador = encadearMesa(mesaMultiplicador, aplicarMesaNumero(ficha, "item:" + item.id + ":multiplicador", mesaMultiplicador.total, { limitar: true, inventario: inventario, incidental: true }));
    multiplicadorBase = mesaMultiplicador.total;

    var alcance = a.alcance || "";
    var passos = somaDe(aj.alcance) + (a.tipo && a.tipo !== "corpoACorpo" ? somaDe(aj.alcanceSeDistancia) : 0);
    if (alcance && passos) {
      alcance = PASSOS_ALCANCE[Math.max(0, Math.min(PASSOS_ALCANCE.length - 1, PASSOS_ALCANCE.indexOf(alcance) + passos))];
    }

    return {
      pericia: chave,
      periciaNome: pe ? pe.nome : "",
      atributoDoTeste: atributoDoTeste,
      agilNoTeste: agil,
      dado: dado,
      dados: dados,
      contexto: contexto.ataque,
      ataque: ataque,
      dano: dano,
      alternativo: alternativo,
      tabelaD6: tabelaD6,
      extra: extra,
      danoExtraManual: item.danoExtra || "",
      /* "Mais": o dano depois dele é adicional e não multiplica no
         crítico, salvo indicação expressa (AS2 p. 104) — o Machado do
         Mutilador é a exceção. */
      extraMultiplica: !!a.extraMultiplica,
      /* Dados de dano que vêm de fora da arma (O Sabor do Silêncio). */
      danoDados: efIntencao.danoDados ? [{ dados: efIntencao.danoDados, fonte: efIntencao.fontes.join(", ") }] : [],
      acoplada: acop ? { par: acop.parNome, aprimoramento: acop.aprimoramento } : null,
      sintonizada: sintA ? sintA.atributo : "",
      margem: margem,
      margemBase: margemBase,
      criticoDosPoderes: dosPoderes,
      multiplicador: multiplicadorBase,
      mesaMargem: mesaMargem && mesaMargem.mesa ? mesaMargem : null,
      mesaMultiplicador: mesaMultiplicador && mesaMultiplicador.mesa ? mesaMultiplicador : null,
      alcance: alcance,
      alcanceBase: a.alcance || "",
      automatica: !!(a.automatica || aj.automatica),
      proficiencia: proficienciaDaArma(ficha, item),
      modificacoes: aj.lista,
      avisos: avisos,
      /* Ácido Corrosivo: o tipo do dano muda para químico na cena. */
      tipoDano: acido ? acido.tipoDano : (a.tipoDano || ""),
      acido: acido ? acido.nota : "",
    };
  }

  /* O que os poderes somam no crítico dos ataques do personagem (Golpe
     de Sorte). O mesmo poder adquirido duas vezes conta uma; a afinidade
     é outra linha dele, com outro efeito. */
  function criticoDosPoderes(ficha, inventario) {
    var saida = { margem: [], multiplicador: [] };
    [["margemAmeaca", "margem"], ["multiplicadorCritico", "multiplicador"]].forEach(function (par) {
      var vistos = {};
      efeitosDoTipo(ficha, par[0], inventario).forEach(function (m) {
        if (vistos["f:" + m.fonte]) return;
        vistos["f:" + m.fonte] = true;
        saida[par[1]].push({ fonte: m.fonte, valor: inteiro(m.efeito.valor, 0), detalhe: m.detalhe || "" });
      });
    });
    return saida;
  }

  /* A proficiência que a arma exige, contra as da ficha. É AVISO: a
     penalidade (−2 dados no ataque, OPRPG p. 54) não é aplicada
     sozinha, porque proficiências de poderes vêm em texto e a mesa pode
     ter decidido outra coisa. */
  var PROFICIENCIA_EXIGIDA = { simples: "Armas simples", tatica: "Armas táticas", pesada: "Armas pesadas" };

  function chaveDeTexto(texto) {
    return global.RAMAUtil && global.RAMAUtil.chaveDeBusca ? global.RAMAUtil.chaveDeBusca(texto) : String(texto || "").toLowerCase();
  }

  function proficienciaDaArma(ficha, item) {
    var d = I() ? I().dadosDoItem(item) : {};
    var a = d.arma || {};
    if (!a.proficiencia) return { exigida: "", proficiente: null, texto: "" };
    var exigida = PROFICIENCIA_EXIGIDA[a.proficiencia];
    /* Instrumento Elétrico de Combate (AS3 p. 109): "arma tática
       amaldiçoada de Energia que só você recebe proficiência para usar". */
    var inst = ficha && ficha.arquivo3 && ficha.arquivo3.instrumento;
    if (inst && inst.itemId && item && item.id === inst.itemId) {
      return { exigida: exigida, proficiente: true, texto: "Proficiente: o Instrumento Elétrico de Combate é seu (Arquivos Secretos 3, p. 109)." };
    }
    var lista = proficiencias(ficha);
    if (!lista.length && !(ficha.proficienciasManuais || []).length) {
      return { exigida: exigida, proficiente: null, texto: "Sem classe definida, a ficha não sabe as proficiências." };
    }
    var alvo = chaveDeTexto(exigida);
    var municaoLonga = /balas longas/.test(chaveDeTexto(a.municao));
    var proficiente = lista.some(function (p) {
      var t = chaveDeTexto(p.texto);
      if (t === alvo) return true;
      if (p.armas) return armaCoberta(p.armas, a);
      if (a.proficiencia === "tatica" && t.indexOf("armas taticas") === 0) {
        if (/exceto de fogo/.test(t)) {
          return a.tipo !== "fogo" && ((/corpo a corpo/.test(t) && a.tipo === "corpoACorpo") || (/disparo/.test(t) && a.tipo === "disparo"));
        }
        if (/de fogo/.test(t)) return a.tipo === "fogo";
      }
      if (/armas de fogo que usam balas longas/.test(t)) return a.tipo === "fogo" && municaoLonga;
      return false;
    });
    return {
      exigida: exigida,
      proficiente: proficiente,
      texto: proficiente
        ? "Proficiente com " + exigida.toLowerCase() + "."
        : "Sem proficiência com " + exigida.toLowerCase() + " nesta ficha: −2 dados nos testes de ataque (OPRPG p.54). A penalidade não entra sozinha.",
    };
  }

  /* =================================================================
     PERÍCIAS — OPRPG p.40
     ================================================================= */

  /* O maior valor de atributo que a ficha representa. O livro para em 3 na
     criação e em 5 nos aumentos; passar disso é exceção da mesa, com aviso. */
  var ATRIBUTO_MAXIMO = 9;

  /* A criação como ela foi: a distribuição dos atributos, a regra que valia
     (pontos, base e teto de cada um) e a procedência das perícias que não
     são da origem (as da origem estão em `periciasDaOrigem`). */
  function normalizarCriacao(b) {
    if (!b || typeof b !== "object" || Array.isArray(b)) return null;
    var saida = {};
    function lista(v) {
      return (Array.isArray(v) ? v : []).filter(function (k, i, l) { return typeof k === "string" && !!C.pericia(k) && l.indexOf(k) === i; });
    }
    function numero(v, minimo, maximo, padrao) { return Math.max(minimo, Math.min(maximo, inteiro(v, padrao))); }
    if (b.atributos && typeof b.atributos === "object") {
      saida.atributos = {};
      C.ATRIBUTOS.forEach(function (a) { saida.atributos[a.chave] = numero(b.atributos[a.chave], 0, ATRIBUTO_MAXIMO, 1); });
    }
    if (b.regra && typeof b.regra === "object") {
      var porA = b.regra.porAtributo && typeof b.regra.porAtributo === "object" ? b.regra.porAtributo : {};
      saida.regra = { pontos: numero(b.regra.pontos, 0, 30, 4), reducoes: numero(b.regra.reducoes, 0, 5, 1), pontoPorReducao: numero(b.regra.pontoPorReducao, 0, 5, 1),
        fonte: String(b.regra.fonte || "").slice(0, 80), porAtributo: {} };
      C.ATRIBUTOS.forEach(function (a) {
        var x = porA[a.chave] || {};
        saida.regra.porAtributo[a.chave] = { base: numero(x.base, 0, 5, 1), maximo: numero(x.maximo, 0, 5, 3) };
      });
    }
    if (Array.isArray(b.classe) || Array.isArray(b.livres)) { saida.classe = lista(b.classe); saida.livres = lista(b.livres); }
    if (b.herdadas && typeof b.herdadas === "object" && !Array.isArray(b.herdadas)) {
      saida.herdadas = {};
      Object.keys(b.herdadas).slice(0, 12).forEach(function (k) {
        if (/^pericias:[a-z0-9-]{2,30}$/.test(k)) saida.herdadas[k] = String(b.herdadas[k] || "").slice(0, 400);
      });
      if (!Object.keys(saida.herdadas).length) delete saida.herdadas;
    }
    return Object.keys(saida).length ? saida : null;
  }

  function grauBaseDaPericia(ficha, chave) {
    /* Revisado pela mesa: é o ponto de partida da perícia (progressao.js). */
    var rv = ficha.grausRevisados && ficha.grausRevisados[chave];
    if (rv && rv.grau) return C.grau(rv.grau).chave;
    var g = ficha.pericias && ficha.pericias[chave];
    var base = C.grau(g).chave;
    /* Personagens de Idade Variada: a perícia da origem que Criança ou
       Adolescente não escolheu conta como destreinada enquanto a regra vale. */
    return global.RAMAOrdemIdade ? global.RAMAOrdemIdade.grauBase(ficha, chave, base) : base;
  }

  /* O grau da ficha com a progressão, sem o que vale só por um tempo. */
  function grauPermanente(ficha, chave) {
    var est = estadoDe(ficha);
    return (est && est.graus && est.graus[chave]) ? est.graus[chave] : grauBaseDaPericia(ficha, chave);
  }

  /* O grau que vale: o da ficha, subido pelas escolhas de progressão. */
  function grauDaPericia(ficha, chave) {
    var proprio = grauPermanente(ficha, chave);
    /* Dead Man Switch recebido (AS5 p. 57): o MESMO grau de quem
       transmitiu, enquanto valer — vale o maior dos dois, e a perícia
       própria não muda. */
    var recebido = A5() ? A5().grauRecebido(ficha, chave) : null;
    if (recebido && C.grau(recebido.grau).bonus > C.grau(proprio).bonus) proprio = recebido.grau;
    /* Arquivos Secretos 7: graus que valem por um tempo (Ser Apavorante
       de Conhecimento, Vasos do Tato, estágio I da Apóstata) — o maior
       vale, e o grau gravado na ficha não muda. */
    var temp = A7() ? A7().grauTemporario(ficha, chave) : null;
    if (temp && C.grau(temp.grau).bonus > C.grau(proprio).bonus) proprio = temp.grau;
    return proprio;
  }

  function fontesDoGrau(ficha, chave) {
    var est = estadoDe(ficha);
    var fontes = est && est.fontesGrau ? (est.fontesGrau[chave] || []) : [];
    var recebido = A5() ? A5().grauRecebido(ficha, chave) : null;
    if (recebido && grauDaPericia(ficha, chave) === recebido.grau) fontes = fontes.concat([{ fonte: recebido.fonte, detalhe: recebido.detalhe }]);
    var temp = A7() ? A7().grauTemporario(ficha, chave) : null;
    if (temp && grauDaPericia(ficha, chave) === temp.grau) fontes = fontes.concat([{ fonte: temp.fonte, detalhe: temp.grau }]);
    return fontes;
  }

  /* `teste`: o contexto do teste — { ataque: "corpo" | "distancia" } num
     ataque com arma. `false` pede o VALOR da perícia, sem os efeitos que
     valem só em testes (Bloqueio e Esquiva usam o valor, não um teste). */
  function bonusDePericia(ficha, chave, inventario, teste) {
    var c = conta();
    var pe = C.pericia(chave);
    if (!pe) return c;

    var g = C.grau(grauDaPericia(ficha, chave));
    var fontes = fontesDoGrau(ficha, chave);
    var origemGrau = fontes.length
      ? "OPRPG p.40 · " + fontes.map(function (f) { return f.fonte + " (" + f.detalhe + ")"; }).join(", ")
      : "OPRPG p.40";
    c.soma(g.nome, g.bonus, origemGrau);

    efeitosDoTipo(ficha, "bonusPericia", inventario).forEach(function (m) {
      /* `soTeste`: vale em TESTES da perícia — o valor dela usado em
         Bloqueio e Esquiva (teste === false) não muda (as desvantagens de
         idade "–5 em testes de Fortitude/Reflexos"). */
      if (m.efeito.soTeste && teste === false) return;
      /* `todas` (v5.1): todo teste de perícia. */
      if (m.efeito.todas || (m.efeito.pericias || []).indexOf(chave) >= 0) c.soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    /* Um modificador em testes "baseados em" um atributo, pelo atributo
       que a perícia usa AGORA (Rabugento: –5 em perícias de Presença,
       exceto Intimidação). Só em testes. */
    if (teste !== false) {
      efeitosDoTipo(ficha, "modTestesDoAtributo", inventario).forEach(function (m) {
        if ((m.efeito.exceto || []).indexOf(chave) >= 0) return;
        if (atributoDaPericia(ficha, chave) === m.efeito.atributo) c.soma(m.fonte, m.efeito.valor, siglaDe(m.efeito.atributo) + " · " + m.detalhe);
      });
    }

    efeitosDoTipo(ficha, "bonusPericiaAtributo", inventario).forEach(function (m) {
      if (m.efeito.pericia === chave) {
        c.soma(m.fonte, atributo(ficha, m.efeito.atributo), siglaDe(m.efeito.atributo) + " somado");
      }
    });

    /* "Soma sua Força em testes baseados nesse atributo" (AS7 p. 81): o
       atributo da perícia, como ela é rolada agora. */
    efeitosDoTipo(ficha, "bonusTestesAtributo", inventario).forEach(function (m) {
      var at = m.efeito.atributo;
      if (at && atributoDaPericia(ficha, chave) === at) c.soma(m.fonte, atributo(ficha, at), siglaDe(at) + " somado · " + m.detalhe);
    });

    efeitosDoTipo(ficha, "bonusSeTreinado", inventario).forEach(function (m) {
      if (m.efeito.pericia === chave && g.bonus > 0) c.soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    /* "Você é considerado treinado" (aliados do AS3, p. 117): destreinado,
       vale o bônus de treinado; já treinado, o extra do perfil (Pomba: +2). */
    efeitosDoTipo(ficha, "treinadoPorAliado", inventario).forEach(function (m) {
      if ((m.efeito.pericias || []).indexOf(chave) < 0) return;
      if (g.bonus <= 0) c.soma(m.fonte, C.grau("treinado").bonus, "considerado treinado · " + m.detalhe);
      else if (m.efeito.seJaTreinado) c.soma(m.fonte, m.efeito.seJaTreinado, "já era treinado · " + m.detalhe);
    });

    /* Penalidade de carga: só nas perícias marcadas com carga. A
       proteção pesada em uso impõe a mesma −5 (OPRPG p. 62). */
    if (pe.carga) {
      var carga = capacidade(ficha, inventario);
      if (carga.sobrecarregado) {
        c.soma("Sobrecarregado", C.REGRAS.penalidadeSobrecarga.pericias, "OPRPG p.53");
      }
      var emUso = protecaoEmUso(inventario);
      if (emUso.pesadaEmUso) {
        c.soma(emUso.item.nome + " (proteção pesada em uso)", PENALIDADE_PROTECAO_PESADA, "OPRPG p.62");
      }
    }

    /* Desertor do Hexatombe: –1 em testes por sacrifício, até –6 (AS2
       p. 11), lançado com origem. */
    if (A2()) {
      A2().lancamentosValendo(ficha, "testes").forEach(function (l) {
        c.soma(l.origem || "Hexatombe", l.valor, l.motivo || "");
      });
    }

    var ajuste = ajusteDePericia(ficha, chave);
    if (ajuste.extra) c.soma("Bônus extra", ajuste.extra, "ajuste da ficha");

    /* As regras da mesa: todas as perícias, depois esta. Os ajustes antigos
       de uma perícia (os da importação do CRIS) são "somar" desta. */
    aplicarMesa(c, ficha, "pericias", { inventario: inventario });
    aplicarMesa(c, ficha, "pericia:" + chave, { inventario: inventario });

    /* Condições e efeitos aplicados — ao teste, com o contexto dele. Não
       tocam no grau nem no bônus extra: saem quando o efeito sai. */
    var ef = teste === false ? null : efeitosDaFicha(ficha);
    if (ef) {
      var t = Object.assign({ pericia: chave, atributo: atributoDaPericia(ficha, chave) }, teste || {});
      somarEfeitos(c, EF().bonusNoTeste(ef.cond, ef.extra, t));
    }
    return c;
  }

  /* O que os efeitos somam num teste de atributo puro (sem perícia). */
  function bonusDeAtributo(ficha, chave) {
    var c = conta();
    var ef = efeitosDaFicha(ficha);
    if (ef) somarEfeitos(c, EF().bonusNoTeste(ef.cond, ef.extra, { atributoPuro: true, atributo: chave }));
    return c;
  }

  /* O que a ficha personalizou numa perícia: o atributo usado e um bônus
     extra. Nada disto muda o grau de treinamento. */
  function ajusteDePericia(ficha, chave) {
    var a = ficha.periciasAjustes && ficha.periciasAjustes[chave];
    return {
      atributo: a && a.atributo ? a.atributo : "",
      extra: a ? inteiro(a.extra, 0) : 0,
    };
  }

  /* O atributo padrão da perícia: o do catálogo, ou o que um poder
     troca — A Força do Saber, Racionalidade Inflexível. */
  function atributoPadraoDaPericia(ficha, chave) {
    var pe = C.pericia(chave);
    if (!pe) return "";
    var escolhido = pe.atributo;
    efeitosDoTipo(ficha, "atributoBasePericia").forEach(function (m) {
      if (m.efeito.pericia === chave) escolhido = m.efeito.atributo;
    });
    return escolhido;
  }

  /* O atributo que a perícia usa. A escolha feita na ficha vale sobre o
     padrão; sem escolha, é o padrão. */
  function atributoDaPericia(ficha, chave) {
    var padrao = atributoPadraoDaPericia(ficha, chave);
    if (!padrao) return "";
    /* Sinestesia Paranormal (AS4 p. 66): enquanto vale, a perícia usa o
       atributo da outra do par. O treinamento e os vínculos não mudam;
       encerrar devolve o de sempre. */
    if (A4()) {
      var troca = A4().atributoDaSinestesia(ficha, chave, function (k) {
        return ajusteDePericia(ficha, k).atributo || atributoPadraoDaPericia(ficha, k);
      });
      if (troca) return troca;
    }
    var escolhido = ajusteDePericia(ficha, chave).atributo;
    return escolhido || padrao;
  }

  /* Os dados que a perícia rola: um d20 por ponto do atributo-base.
     Atributo 0 rola 2d20 e pega o pior — que é o `-2d20` do motor. */
  function dadoDePericia(ficha, chave, teste) {
    if (!C.pericia(chave)) return "1d20";
    return dadosDoTeste(ficha, chave, teste).expressao;
  }

  /* Os dados de um teste, abertos: o atributo, os dados a mais ou a
     menos das condições e efeitos, e a expressão final. Com menos de um
     dado, rola-se mais e fica-se com o pior (efeitos.js). */
  function dadosDoTeste(ficha, chave, teste, base) {
    var pe = chave ? C.pericia(chave) : null;
    var atrib = teste && teste.atributoPuro ? teste.atributo : ((teste && teste.atributo) || (pe ? atributoDaPericia(ficha, chave) : ""));
    var valor = base !== undefined ? base : atributo(ficha, atrib);
    var c = conta();
    c.soma(atrib ? "Dados de " + siglaDe(atrib) : "Dados", valor, "1d20 por ponto do atributo");
    (teste && Array.isArray(teste.parcelasDeDados) ? teste.parcelasDeDados : []).forEach(function (p) { if (p && p.valor) c.soma(p.rotulo, p.valor, p.detalhe || ""); });
    var ef = efeitosDaFicha(ficha);
    if (ef && (pe || (teste && teste.atributoPuro))) {
      var t = Object.assign({ pericia: pe ? chave : "", atributo: atrib }, teste || {});
      somarEfeitos(c, EF().dadosNoTeste(ef.cond, ef.extra, t));
    }
    /* Dados a mais ou a menos numa perícia, permanentes (Mutação, SAH
       p. 9: –1 dado em Diplomacia). Não é bônus numérico. */
    if (pe) {
      var invT = (teste && teste.inventario) || inventarioVisto(ficha);
      efeitosDoTipo(ficha, "dadosPericia", invT).forEach(function (m) {
        if ((m.efeito.pericias || []).indexOf(chave) < 0) return;
        /* Drone Atirador (AS9 p. 44): "+1d20 em testes de ataque". */
        if (m.efeito.soAtaque && !(teste && teste.ataque)) return;
        c.soma(m.fonte, m.efeito.valor, m.detalhe);
      });
      /* "Considerado treinado; se já for, +1d20" (Roy e o Drone Médico,
         AS9 p. 27 e 45): o dado a mais só para quem já era treinado. */
      efeitosDoTipo(ficha, "treinadoPorAliado", invT).forEach(function (m) {
        if (!m.efeito.seJaTreinadoDados || (m.efeito.pericias || []).indexOf(chave) < 0) return;
        if (C.grau(grauDaPericia(ficha, chave)).bonus > 0) c.soma(m.fonte, m.efeito.seJaTreinadoDados, "já era treinado · " + m.detalhe);
      });
    }
    /* Desertor do Hexatombe: –1 dado em testes (AS2 p. 11). */
    if (A2() && (pe || (teste && teste.atributoPuro))) {
      A2().lancamentosValendo(ficha, "dadosTestes").forEach(function (l) {
        c.soma(l.origem || "Hexatombe", l.valor, l.motivo || "");
      });
    }
    /* Limite de Dados (AS11 p. 103–104, regra da comunidade): o atributo
       e os acréscimos positivos somam no máximo 5; as reduções entram
       depois. O atributo da ficha não muda. */
    var positivos = 0, negativos = 0;
    c.parcelas.forEach(function (p) { if (p.valor > 0) positivos += p.valor; else negativos += p.valor; });
    var limite = limiteDeDadosLigado(ficha);
    var quantos = c.total;
    var parcelas = c.parcelas;
    if (limite && positivos > LIMITE_DE_DADOS) {
      quantos = LIMITE_DE_DADOS + negativos;
      parcelas = c.parcelas.concat([{ rotulo: "Limite de Dados", valor: LIMITE_DE_DADOS - positivos, detalhe: positivos + " → " + LIMITE_DE_DADOS + " dados positivos (AS11 p. 103, regra da comunidade)" }]);
    }
    return { expressao: expressaoDosDados(ficha, quantos), quantos: quantos, parcelas: parcelas, base: valor, positivos: positivos, negativos: negativos, limite: limite };
  }

  var LIMITE_DE_DADOS = 5;
  function limiteDeDadosLigado(ficha) {
    var OP = global.RAMAOrdemOpcionais;
    return !!(OP && ficha && OP.ligada(ficha, "limiteDeDados"));
  }
  /* A expressão de uma quantidade de dados: com o Limite de Dados, −3 ou
     menos rola cinco (o menor). */
  function expressaoDosDados(ficha, quantos) {
    var n = Math.round(Number(quantos) || 0);
    if (limiteDeDadosLigado(ficha)) n = Math.max(-3, Math.min(LIMITE_DE_DADOS, n));
    return EF() ? EF().expressaoDeDados(n) : (n <= 0 ? "-" + (2 - n) + "d20" : n + "d20");
  }
  /* Dados que uma ação acrescenta DEPOIS da composição (+1d20 de um
     poder, –1 de um efeito): com o Limite de Dados, o positivo continua
     limitado a 5 e a redução entra depois. */
  function expressaoComDados(ficha, dados, delta) {
    var d = Math.round(Number(delta) || 0);
    if (!limiteDeDadosLigado(ficha) || !dados || dados.positivos === undefined) return expressaoDosDados(ficha, (dados ? dados.quantos : 0) + d);
    var pos = Math.min(LIMITE_DE_DADOS, dados.positivos + Math.max(0, d));
    return expressaoDosDados(ficha, pos + dados.negativos + Math.min(0, d));
  }

  /* Teste de atributo puro (OPRPG p. 75), com os efeitos que valem em
     "todos os testes" e em testes daquele atributo. */
  function dadoDeAtributo(ficha, chave) {
    return dadosDoTeste(ficha, "", { atributoPuro: true, atributo: chave });
  }

  /* =================================================================
     PATENTE — OPRPG p.51-52
     -----------------------------------------------------------------
     A regra de patente é uma chave da ficha, "Aplicar regras de
     patente". Ligada (o padrão, e o comportamento de toda ficha
     anterior a esta chave), ela controla três coisas:

       · a patente em si, derivada dos pontos de prestígio;
       · o limite de crédito, com o efeito de Patrocinador da Ordem;
       · o limite de itens por categoria (Tabela 3.1).

     Desligada, nenhuma das três é calculada. Os pontos de prestígio
     continuam guardados, e os limites por categoria passam a ser os
     definidos à mão pela mesa — guardados à parte, para voltar a valer
     se a chave for desligada de novo depois.

     Limite `null` é "sem limite". Limite `0` é "nenhum item". Os dois
     nunca se confundem.
     ================================================================= */

  var CATEGORIAS = [0, 1, 2, 3, 4];

  function regraDePatente(ficha) {
    return !(ficha && ficha.patente && ficha.patente.aplicar === false);
  }

  function patente(ficha) {
    var pp = inteiro(ficha.prestigio, 0);

    var atual = C.PATENTES[0];
    C.PATENTES.forEach(function (p) { if (pp >= p.pp) atual = p; });
    /* Com Evolução por Patentes, crédito e equipamento são os da patente
       CONQUISTADA — perder PP não rebaixa (SAH p. 109). */
    if (porPatente(ficha)) atual = C.PATENTES[indiceConquistado(ficha)] || atual;

    var indiceCredito = C.CREDITOS.indexOf(atual.credito);
    efeitosDoTipo(ficha, "creditoAcima").forEach(function (m) {
      indiceCredito = Math.min(C.CREDITOS.length - 1, indiceCredito + m.efeito.valor);
    });

    var aplicada = regraDePatente(ficha);
    var comum = faseDe(ficha).comum;
    var semMesa = !!(arguments[1] && arguments[1].semMesa);

    return {
      aplicada: aplicada,
      /* Mundano e Sobrevivente não têm patente: nem Recruta, nem
         "patente de mundano" (OPRPG p. 171). */
      semPatente: comum,
      patente: atual,
      credito: C.CREDITOS[indiceCredito],
      creditoElevado: indiceCredito !== C.CREDITOS.indexOf(atual.credito),
      /* A tabela da patente, sempre disponível para mostrar. */
      itens: atual.itens,
      limites: semMesa ? limitesPorCategoria(ficha, atual) : comMesaNasCategorias(ficha, limitesPorCategoria(ficha, atual)),
      prestigio: pp,
    };
  }

  /* Mundano e Sobrevivente não usam o sistema de patentes: "escolha um
     item de categoria I e quantos itens de categoria 0 quiser, desde que
     sejam itens que você pudesse ter por sua origem" (OPRPG p. 171; SAH
     p. 31). O limite é o da regra; o que a origem permite é decisão da
     mesa. Com a regra de patente desligada, valem os limites manuais,
     como em qualquer ficha. */
  function limitesDeComum(ficha) {
    var saida = {};
    var nome = C.classe(ficha.classe) ? C.classe(ficha.classe).nome : "";
    CATEGORIAS.forEach(function (n) {
      saida[n] = n === 0
        ? { limite: null, origem: "comum", texto: "Quantos quiser, desde que a origem permita — decisão da mesa (" + nome + ")." }
        : { limite: n === 1 ? 1 : 0, origem: "comum", texto: nome + ": um item de categoria I, sem patente (OPRPG p. 171)." };
    });
    return saida;
  }

  function limitesPorCategoria(ficha, patenteAtual) {
    var saida = {};
    if (regraDePatente(ficha) && faseDe(ficha).comum) return limitesDeComum(ficha);
    if (regraDePatente(ficha)) {
      var tabela = patenteAtual || C.PATENTES[0];
      CATEGORIAS.forEach(function (n) {
        /* "Você pode escolher quantos itens quiser de categoria 0"
           (OPRPG p.53). Na tabela, "—" é nenhum item. */
        saida[n] = n === 0
          ? { limite: null, origem: "patente", texto: "Categoria 0 não tem limite (OPRPG p.53)." }
          : { limite: tabela.itens[C.CATEGORIAS_ITEM[n].rotulo] || 0, origem: "patente", texto: tabela.nome + ", Tabela 3.1 (OPRPG p.52)." };
      });
      return saida;
    }

    var manuais = ficha.patente && ficha.patente.limites ? ficha.patente.limites : {};
    CATEGORIAS.forEach(function (n) {
      var v = manuais[String(n)];
      saida[n] = {
        limite: v === null || v === undefined ? null : v,
        origem: "manual",
        texto: v === null || v === undefined ? "Sem limite definido pela mesa." : "Definido pela mesa.",
      };
    });
    return saida;
  }

  /* A regra da mesa no limite de cada categoria que tem um número. */
  function comMesaNasCategorias(ficha, limites) {
    [1, 2, 3, 4].forEach(function (n) {
      var l = limites[n];
      if (!l || typeof l.limite !== "number") return;
      var r = aplicarMesaNumero(ficha, "categoria:" + ["", "I", "II", "III", "IV"][n], l.limite, { limitar: true, incidental: true });
      if (!r.mesa) return;
      limites[n] = Object.assign({}, l, { limite: r.total, mesa: r.mesa, conta: r.conta, texto: (l.texto ? l.texto + " " : "") + "Regra da mesa: " + l.limite + " → " + r.total + "." });
    });
    return limites;
  }

  /* Os limites da patente atual, no formato manual — é com eles que a
     configuração manual começa na primeira vez que a regra é
     desligada, para nada mudar de uma hora para a outra. */
  function limitesDaTabela(ficha) {
    var atual = patente(Object.assign({}, ficha, { patente: { aplicar: true } }), { semMesa: true });
    var saida = {};
    CATEGORIAS.forEach(function (n) { saida[String(n)] = atual.limites[n].limite; });
    return saida;
  }

  /* Liga ou desliga a regra de patente. Não apaga item nenhum e não
     perde a configuração manual. */
  function definirRegraDePatente(ficha, aplicar) {
    if (!ficha.patente || typeof ficha.patente !== "object") ficha.patente = { aplicar: true, limites: null };
    var aviso = null;
    if (!aplicar && !ficha.patente.limites) {
      ficha.patente.limites = limitesDaTabela(ficha);
      aviso = "Os limites manuais começaram iguais aos da patente atual. Ajuste no modo edição.";
    }
    ficha.patente.aplicar = !!aplicar;
    return { ok: true, aviso: aviso };
  }

  /* Quantos itens de cada categoria o inventário tem, contra o limite.

     Cada UNIDADE conta como um item: três granadas de categoria I são
     três itens de categoria I. A categoria contada é a EFETIVA, depois
     das habilidades que a reduzem. */
  function usoPorCategoria(ficha, inventario) {
    var reducoes = {};
    function reduzir(id, valor, fonte) {
      (reducoes[id] = reducoes[id] || []).push({ valor: valor, fonte: fonte });
    }

    efeitosDoTipo(ficha, "categoriaItem", inventario).forEach(function (m) {
      (m.efeito.itens || []).forEach(function (id) { reduzir(id, m.efeito.reducao || 1, m.fonte); });
    });

    /* A Favorita cai I; Técnica Secreta faz cair II; Máquina de Matar,
       III (OPRPG p.26). A redução acompanha a trilha, não se soma. */
    var est = estadoDe(ficha, inventario);
    var temTrilha = function (chave) {
      return !!est && est.adquiridos.some(function (a) {
        return a.valido && a.completo !== false && !a.efeitosDesativados && a.chave === chave && a.via === "trilha";
      });
    };
    efeitosDoTipo(ficha, "categoriaFavorita", inventario).forEach(function (m) {
      var nivel = 1 + (temTrilha("tecnicaSecreta") ? 1 : 0) + (temTrilha("maquinaDeMatar") ? 1 : 0);
      (m.efeito.itens || []).forEach(function (id) { reduzir(id, nivel, m.fonte); });
    });

    var porGrupo = efeitosDoTipo(ficha, "categoriaGrupo", inventario);

    var limites = patente(ficha).limites;
    var categorias = {};
    CATEGORIAS.forEach(function (n) {
      categorias[n] = {
        categoria: n, rotulo: C.CATEGORIAS_ITEM[n].rotulo, usados: 0, itens: [],
        limite: limites[n].limite, origem: limites[n].origem, texto: limites[n].texto, excedido: false
      };
    });
    var semCategoria = [];
    /* "Categorias Acima de IV" (OPRPG p. 53): um item com modificações e
       maldições pode passar de IV; só entra no limite se habilidades o
       trouxerem de volta a IV ou menos. Acima disso ele fica numa lista
       à parte, que a tela mostra como aviso. */
    var acimaDeIV = [];
    /* Meus Bebês (AS4 p. 69): os explosivos autorais do início da missão
       não contam no limite de itens (mas pesam na carga). */
    var foraDoLimite = [];

    itensDe(inventario).forEach(function (item) {
      var d = I() ? I().dadosDoItem(item) : { categoria: null, quantidade: 1, grupo: "geral" };
      if (d.foraDoLimite) { foraDoLimite.push({ id: item.id, nome: item.nome, quantidade: d.quantidade, motivo: "Meus Bebês: explosivo autoral do início da missão" }); return; }
      if (d.categoria === null) { semCategoria.push({ id: item.id, nome: item.nome, quantidade: d.quantidade }); return; }

      var lista = (reducoes[item.id] || []).slice();
      porGrupo.forEach(function (m) {
        if (d.grupo === m.efeito.grupo) lista.push({ valor: m.efeito.reducao || 1, fonte: m.fonte });
      });

      var acrescimos = ajustesDoItem(item).categoria;
      /* Acoplável (AS2 p. 71): o par unido é UM item, de categoria +I; a
         outra metade não conta enquanto estiver acoplada. */
      if (metadeAcoplada(item)) return;
      if (acoplamentoDe(inventario, item)) acrescimos = acrescimos.concat([{ valor: 1, fonte: "Acoplada" }]);
      var total = lista.reduce(function (s, r) { return s + r.valor; }, 0);
      var efetiva = Math.max(0, d.categoria + somaDe(acrescimos) - total);

      var registro = {
        id: item.id, nome: item.nome, quantidade: d.quantidade,
        base: d.categoria, efetiva: efetiva, reducoes: lista, acrescimos: acrescimos,
      };
      if (efetiva > 4) { acimaDeIV.push(registro); return; }

      categorias[efetiva].usados += d.quantidade;
      categorias[efetiva].itens.push(registro);
    });

    CATEGORIAS.forEach(function (n) {
      var cat = categorias[n];
      cat.excedido = cat.limite !== null && cat.usados > cat.limite;
    });

    return { categorias: categorias, semCategoria: semCategoria, acimaDeIV: acimaDeIV, foraDoLimite: foraDoLimite, aplicada: regraDePatente(ficha) };
  }

  /* =================================================================
     RESISTÊNCIAS E PROFICIÊNCIAS
     ================================================================= */

  var ROTULOS_DANO = {
    mental: "Dano mental", paranormal: "Dano paranormal", geral: "Todos os tipos de dano",
    balistico: "Dano balístico", impacto: "Dano de impacto", perfuracao: "Dano de perfuração", corte: "Dano de corte"
  };

  function resistencias(ficha, inventario) {
    var dano = {};
    function contaDe(tipo) {
      if (!dano[tipo]) {
        var el = C.elemento(tipo);
        dano[tipo] = { tipo: tipo, rotulo: el ? el.nome : (ROTULOS_DANO[tipo] || tipo), conta: conta() };
      }
      return dano[tipo].conta;
    }

    efeitosDoTipo(ficha, "resistenciaDano", inventario).forEach(function (m) {
      if (m.efeito.dano) contaDe(m.efeito.dano).soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    /* Eu Já Sabia: resistência a dano mental igual ao Intelecto
       (OPRPG p.21). */
    efeitosDoTipo(ficha, "resistenciaMental", inventario).forEach(function (m) {
      contaDe("mental").soma(m.fonte, atributo(ficha, m.efeito.atributo || "int"), m.detalhe);
    });

    /* Sofrimento de Sangue (Transtornado Arrependido, AS1 p. 43): RD
       mental 2, +1 a cada dois rituais ou poderes paranormais de Sangue. */
    efeitosDoTipo(ficha, "resistenciaMentalPorSangue", inventario).forEach(function (m) {
      var n = quantosDeSangue(ficha, inventario);
      contaDe("mental").soma(m.fonte, (m.efeito.base || 0) + Math.floor(n.total / 2),
        m.detalhe + " · " + (m.efeito.base || 0) + " + " + Math.floor(n.total / 2) + " (" + n.rituais + " ritual(is) e " + n.poderes + " poder(es) de Sangue)");
    });

    /* Sangue Prazeroso (AS1 p. 47): RD 5 enquanto machucado. */
    var efeitosMachucado = efeitosDoTipo(ficha, "resistenciaDanoMachucado", inventario);
    if (efeitosMachucado.length && machucado(ficha)) {
      efeitosMachucado.forEach(function (m) { contaDe("geral").soma(m.fonte, m.efeito.valor, m.detalhe + " · machucado"); });
    }

    /* Arquivos Secretos 2: a RD da Intenção ativa (Filho da Dor, 25), a
       recompensa de Obsessão no Hexatombe e as vestimentas com RD (Elmo
       do Colosso, vestido). */
    if (A2()) {
      var efI = A2().efeitosDaIntencao(ficha);
      if (efI.rd) contaDe("geral").soma(efI.fontes.join(", "), efI.rd, "Intenção ativa (AS2 p. 95)");
      A2().lancamentosValendo(ficha, "rd").forEach(function (l) {
        contaDe("geral").soma(l.origem || "Hexatombe", l.valor, l.motivo || "");
      });
    }
    itensDe(inventario).forEach(function (item) {
      var dv = I() ? I().dadosDoItem(item) : (item.ordem || {});
      if (dv.vestida && dv.rd) contaDe("geral").soma(item.nome, dv.rd, "vestimenta vestida");
    });

    /* Armadura dos Couraças em uso (AS3 p. 115): RD balístico, impacto e
       perfuração 5, Sangue 10, e vulnerabilidade a Morte. */
    var vulnerabilidades = [];
    var emUsoC = protecaoEmUso(inventario);
    if (emUsoC.item && emUsoC.item.origemCatalogoId === ID_COURACA) {
      ["balistico", "impacto", "perfuracao"].forEach(function (t) { contaDe(t).soma(emUsoC.item.nome, 5, "proteção em uso (AS3 p. 115)"); });
      contaDe("sangue").soma(emUsoC.item.nome, 10, "proteção em uso (AS3 p. 115)");
      vulnerabilidades.push({ tipo: "morte", rotulo: "Morte", fonte: emUsoC.item.nome });
    }

    var testes = conta();
    efeitosDoTipo(ficha, "resistenciaTestes", inventario).forEach(function (m) {
      testes.soma(m.fonte, m.efeito.valor, m.detalhe);
    });

    var paranormal = conta();
    efeitosDoTipo(ficha, "resistenciaTestesParanormal", inventario).forEach(function (m) {
      paranormal.soma(m.fonte, m.efeito.valor, m.detalhe);
    });
    aplicarMesa(testes, ficha, "resistencia:testes", { inventario: inventario, incidental: true });
    aplicarMesa(paranormal, ficha, "resistencia:paranormal", { inventario: inventario, incidental: true });

    /* Resistência a um tipo de dano: a que a ficha tem e a que uma regra
       da mesa cria (sobre 0). */
    alvosComMesa(ficha).forEach(function (k) {
      var m = /^rd:([a-z]+)$/.exec(k);
      if (m) contaDe(m[1]);
    });
    Object.keys(dano).forEach(function (k) {
      aplicarMesa(dano[k].conta, ficha, "rd:" + k, { inventario: inventario, limitar: true, incidental: true });
    });

    return {
      dano: Object.keys(dano).map(function (k) { return dano[k]; }),
      testes: testes,
      testesParanormal: paranormal,
      vulnerabilidades: vulnerabilidades,
    };
  }

  function proficienciasDasRegras(ficha) {
    var classe = C.classe(ficha.classe);
    var lista = classe ? classe.proficiencias.map(function (p) { return { texto: p, fonte: classe.nome }; }) : [];
    efeitosDoTipo(ficha, "proficiencia").forEach(function (m) {
      if (!lista.some(function (x) { return x.texto === m.efeito.texto; })) {
        lista.push(m.efeito.armas ? { texto: m.efeito.texto, fonte: m.fonte, armas: m.efeito.armas } : { texto: m.efeito.texto, fonte: m.fonte });
      }
    });
    return lista;
  }

  function proficiencias(ficha) {
    var lista = proficienciasDasRegras(ficha);
    var manuais = ficha.proficienciasManuais || [];
    if (!manuais.length) return lista;
    var retiradas = Object.create(null);
    manuais.forEach(function (m) { if (m.retirada) retiradas[m.id] = true; });
    lista = lista.filter(function (p) { return !retiradas[idDeProficiencia(p.texto)]; });
    manuais.forEach(function (m) {
      if (m.retirada || lista.some(function (p) { return idDeProficiencia(p.texto) === m.id; })) return;
      lista.push({ texto: m.texto, fonte: "Ajuste da ficha", manual: true });
    });
    return lista;
  }

  /* O que a pessoa corrigiu à mão no modo Edição: uma proficiência a mais
     ou uma das regras que não vale nesta ficha. Guarda só a diferença — a
     lista das regras continua vindo da classe e dos poderes. */
  var PROFICIENCIAS_DO_LIVRO = ["Armas simples", "Armas táticas", "Armas pesadas", "Proteções leves", "Proteções pesadas"];
  var MAX_PROFICIENCIAS_MANUAIS = 40;

  /* O id vem de texto livre: quem o usa como chave parte de um mapa sem
     protótipo, ou uma proficiência chamada "Constructor" se perderia. */
  function idDeProficiencia(texto) { return chaveDeTexto(String(texto || "").trim().replace(/\s+/g, " ")).slice(0, 80); }

  function normalizarProficienciasManuais(bruto) {
    var vistos = Object.create(null);
    return (Array.isArray(bruto) ? bruto : []).map(function (x) {
      var texto = x && typeof x === "object" ? String(x.texto || "").replace(/[\u0000-\u001F\u007F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) : "";
      var id = idDeProficiencia(texto);
      if (!id || vistos[id]) return null;
      vistos[id] = true;
      return x.retirada === true ? { id: id, texto: texto, retirada: true } : { id: id, texto: texto };
    }).filter(Boolean).slice(0, MAX_PROFICIENCIAS_MANUAIS);
  }

  function temProficiencia(ficha, texto) {
    var id = idDeProficiencia(texto);
    return !!id && proficiencias(ficha).some(function (p) { return idDeProficiencia(p.texto) === id; });
  }

  /* Liga ou desliga uma proficiência. Voltar ao que as regras dizem apaga
     a correção, em vez de guardar uma que não muda nada. Pedir o que já
     vale não mexe em correção nenhuma: só restaurarProficiencia tira uma
     que hoje coincide com as regras. Devolve false, sem mudar nada, quando
     seria preciso uma correção além do limite. */
  function definirProficiencia(ficha, texto, tem) {
    var id = idDeProficiencia(texto);
    if (!id) return false;
    if (temProficiencia(ficha, texto) === !!tem) return true;
    var dasRegras = proficienciasDasRegras(ficha).some(function (p) { return idDeProficiencia(p.texto) === id; });
    var lista = (ficha.proficienciasManuais || []).filter(function (m) { return m.id !== id; });
    if (!!tem !== dasRegras) {
      if (lista.length >= MAX_PROFICIENCIAS_MANUAIS) return false;
      lista = normalizarProficienciasManuais(lista.concat([tem ? { texto: texto } : { texto: texto, retirada: true }]));
    }
    if (lista.length) ficha.proficienciasManuais = lista; else delete ficha.proficienciasManuais;
    return true;
  }

  /* Tira a correção e devolve a proficiência ao que as regras dizem hoje. */
  function restaurarProficiencia(ficha, texto) {
    var id = idDeProficiencia(texto);
    var antes = ficha.proficienciasManuais || [];
    var lista = antes.filter(function (m) { return m.id !== id; });
    if (lista.length === antes.length) return false;
    if (lista.length) ficha.proficienciasManuais = lista; else delete ficha.proficienciasManuais;
    return true;
  }

  /* Todas as que a tela de edição lista: as do livro, as das regras desta
     ficha e as corrigidas à mão, com a origem de cada uma. `correcao` diz
     se há uma correção guardada — inclusive a que hoje não muda nada (a
     classe que dava a proficiência retirada mudou): ela ocupa lugar no
     limite e volta a valer com a fonte, então precisa aparecer. */
  function proficienciasParaEditar(ficha) {
    var valem = Object.create(null), saida = [], vistos = Object.create(null), corrigidas = Object.create(null);
    proficiencias(ficha).forEach(function (p) { valem[idDeProficiencia(p.texto)] = true; });
    (ficha.proficienciasManuais || []).forEach(function (m) { corrigidas[m.id] = m.retirada ? "retirada" : "adicionada"; });
    var regras = proficienciasDasRegras(ficha);
    function por(texto) {
      var id = idDeProficiencia(texto);
      if (!id || vistos[id]) return;
      vistos[id] = true;
      var fontes = regras.filter(function (p) { return idDeProficiencia(p.texto) === id; }).map(function (p) { return p.fonte; });
      saida.push({
        id: id, texto: texto, tem: !!valem[id], fonte: fontes.join(", "), correcao: corrigidas[id] || "",
        doLivro: PROFICIENCIAS_DO_LIVRO.some(function (t) { return idDeProficiencia(t) === id; }),
      });
    }
    PROFICIENCIAS_DO_LIVRO.forEach(por);
    regras.forEach(function (p) { por(p.texto); });
    (ficha.proficienciasManuais || []).forEach(function (m) { por(m.texto); });
    return saida;
  }

  /* O ajuste de uma resistência (ou dos testes de resistência) feito no
     painel é uma operação de somar desta ficha, como as da aba Regras. O
     id fixo por alvo deixa uma só por valor, também em dois aparelhos.
     Na aba Regras a mesma operação pode virar outra coisa (multiplicar,
     fórmula, outro valor): aí ela deixa de ser o ajuste do painel. */
  function idDoAjusteDeResistencia(alvo) { return "resistencia-manual:" + alvo; }

  function operacaoDeResistencia(ficha, alvo) {
    var id = idDoAjusteDeResistencia(alvo);
    return (ficha.ajustes || []).filter(function (x) {
      return x && (x.id === id || x.id === id + "~2") && x.alvo === alvo && (!x.operacao || x.operacao === "somar");
    })[0] || null;
  }

  function ajusteDeResistencia(ficha, alvo) {
    var a = operacaoDeResistencia(ficha, alvo);
    return a ? inteiro(a.valor, 0) : 0;
  }

  /* Devolve false, sem mudar nada, quando o alvo não é uma resistência ou
     quando a ficha já tem o máximo de operações: uma a mais sumiria ao
     salvar (normalizarOperacoes corta no mesmo limite). */
  function definirAjusteDeResistencia(ficha, alvo, valor) {
    if (!/^(rd:[a-z]{2,40}|resistencia:(testes|paranormal))$/.test(String(alvo || ""))) return false;
    var v = Math.max(-LIMITE_EXTRA, Math.min(LIMITE_EXTRA, inteiro(valor, 0)));
    var id = idDoAjusteDeResistencia(alvo);
    var lista = Array.isArray(ficha.ajustes) ? ficha.ajustes : [];
    var antes = operacaoDeResistencia(ficha, alvo);
    /* Lista nova sempre: a memória do cálculo olha a referência dela. */
    if (!v) ficha.ajustes = lista.filter(function (x) { return x !== antes; });
    else if (antes) ficha.ajustes = lista.map(function (x) { return x === antes ? Object.assign({}, x, { valor: v }) : x; });
    else {
      if (MS() && lista.length >= MS().MAX_OPERACOES) return false;
      if (lista.some(function (x) { return x && x.id === id; })) id += "~2";
      ficha.ajustes = lista.concat([{ id: id, alvo: alvo, valor: v, motivo: "Ajuste da ficha", manual: true }]);
    }
    return true;
  }

  /* O que o ajuste do painel faz na conta de hoje, para a tela explicar:
       ""           não há ajuste, ou ele entra na conta
       "desligado"  desativado na aba Regras
       "campanha"   o valor segue só as regras da campanha
       "formula"    uma fórmula depois dele trocou a conta inteira */
  function situacaoDoAjusteDeResistencia(ficha, alvo, c) {
    var op = operacaoDeResistencia(ficha, alvo);
    if (!op || !inteiro(op.valor, 0)) return "";
    if (op.ativo === false) return "desligado";
    var parcela = ((c && c.parcelas) || []).filter(function (p) { return p.mesa && p.mesa.origem === "ficha" && p.mesa.id === op.id; })[0];
    if (!parcela) return "campanha";
    return parcela.substituida ? "formula" : "";
  }

  /* =================================================================
     RITUAIS — OPRPG p.119, p.33
     ================================================================= */

  function rituais(ficha, contexto) {
    var classe = C.classe(ficha.classe);
    var t = trilho(ficha);

    var circuloMaximo = 0;
    if (classe && classe.circuloPorNex) {
      classe.circuloPorNex.forEach(function (faixa) {
        if (t.nexEquivalente >= faixa.nex) circuloMaximo = faixa.circulo;
      });
    }

    /* O limite por Intelecto conta SÓ o que veio de Aprender Ritual:
       "ocultistas aprendem rituais através de suas habilidades de
       classe. Esses rituais não contam no limite" (OPRPG p.119). Sem o
       motor de progressão carregado, sobra o limite sem a conta —
       nenhuma página que não calcula a ficha precisa dela. */
    var est = estadoDe(ficha, contexto && contexto.inventario ? contexto.inventario : null);
    var aprendizado = est && est.rituais ? est.rituais : null;

    /* Iniciado (SAH p. 32): o Sobrevivente Esotérico "aprende e pode
       conjurar" um ritual de 1º círculo — sem NEX, e sem liberar outros. */
    if (!circuloMaximo && est && est.adquiridos.some(function (a) { return a.chave === "iniciado" && a.valido !== false; })) {
      circuloMaximo = 1;
    }

    return {
      limitePorIntelecto: atributo(ficha, "int"),
      limite: aprendizado ? aprendizado.limite : null,
      aprendizado: aprendizado,
      circuloMaximo: circuloMaximo,
      custoPorCirculo: C.CUSTO_RITUAL,
      /* Rituais Eficientes (Graduado, OPRPG p.35) soma +5 na DT de
         resistir a TODOS os rituais do personagem. */
      dtExtra: somaDeDtDeRitual(ficha),
      /* Ritual Potente e Ritual Intenso (OPRPG p. 34; AS1 p. 44): o
         atributo entra nas rolagens de dano e de cura dos rituais. */
      rolagemExtra: somaDeRolagemDeRitual(ficha),
      /* <Habilidade> Aprimorada (AS1 p. 46): +2 na DT de UM ritual ou
         habilidade, +5 com duas escolhas para o mesmo. */
      dtAprimorada: dtAprimoradaPorAlvo(ficha),
    };
  }

  function somaDeRolagemDeRitual(ficha) {
    var total = 0;
    var partes = [];
    var vistos = {};
    efeitosDaProgressao(ficha).forEach(function (ef) {
      if (ef.tipo !== "rolagemDeRitual" || !ef.atributo || vistos[ef.fonte]) return;
      vistos[ef.fonte] = true;
      var v = atributo(ficha, ef.atributo);
      total += v;
      partes.push({ fonte: ef.fonte, valor: v, detalhe: siglaDe(ef.atributo) });
    });
    return { total: total, partes: partes };
  }

  function chaveDeAlvo(v) {
    var s = String(v || "").trim().toLowerCase();
    if (s.normalize) s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    return s.replace(/\s+/g, " ");
  }

  function dtAprimoradaPorAlvo(ficha) {
    var contagem = {};
    var nomes = {};
    efeitosDaProgressao(ficha).forEach(function (ef) {
      if (ef.tipo !== "dtAprimorada" || !ef.alvo) return;
      var k = chaveDeAlvo(ef.alvo);
      if (!k) return;
      contagem[k] = (contagem[k] || 0) + 1;
      nomes[k] = ef.alvo;
    });
    var saida = {};
    Object.keys(contagem).forEach(function (k) {
      saida[k] = { alvo: nomes[k], vezes: Math.min(2, contagem[k]), valor: contagem[k] >= 2 ? 5 : 2 };
    });
    return saida;
  }

  /* O atributo da DT dos rituais: Presença, ou o que um efeito troca
     (Ser Escarificado, AS7 p. 85, até o fim do dia). */
  function atributoDaDt(ficha) {
    var at = "pre";
    efeitosDoTipo(ficha, "atributoDaDt").forEach(function (m) { if (m.efeito.atributo) at = m.efeito.atributo; });
    return at;
  }

  function dtAprimoradaDe(ficha, nome) {
    var mapa = dtAprimoradaPorAlvo(ficha);
    return mapa[chaveDeAlvo(nome)] || null;
  }

  function somaDeDtDeRitual(ficha) {
    var total = 0;
    var partes = [];
    efeitosDaProgressao(ficha).forEach(function (ef) {
      if (ef.tipo !== "dtRitual") return;
      total += inteiro(ef.valor, 0);
      partes.push({ fonte: ef.fonte, valor: inteiro(ef.valor, 0), detalhe: ef.detalhe || "" });
    });
    return { total: total, partes: partes };
  }

  /* =================================================================
     AJUSTES E REGRAS DA MESA
     -----------------------------------------------------------------
     Os ajustes antigos (somar, com motivo) e as operações novas
     (multiplicar, fórmula) moram em `ficha.ajustes`; as da campanha
     chegam por definirRegrasDaCampanha (a página que abriu a ficha sabe
     a campanha). js/ordem/mesa-regras.js monta a sequência de cada alvo e
     faz a conta; aqui elas entram NO PONTO de cada número, sobre o total
     que chegou até ali. Nada é guardado: recalcular refaz do zero.

     O ponto de cada alvo é o do ajuste da mesa de sempre — então uma
     ficha só com ajustes antigos dá o mesmo número de antes. Condições e
     efeitos do momento entram depois (um teste com "Lento" parte do
     deslocamento já com a regra da mesa).
     ================================================================= */

  function MS() { return global.RAMAOrdemMesa || null; }

  var MESA = { regras: null, campanhaId: "", nome: "", versao: 0 };

  /* `regras`: o que a campanha guarda (regrasOrdem), ou null para ficha
     sem campanha. `info`: { id, nome } da campanha, para a tela dizer de
     onde veio. */
  function definirRegrasDaCampanha(regras, info) {
    var M = MS();
    var norm = regras && M ? M.normalizarRegrasDaCampanha(regras) : null;
    var campanhaId = info && info.id ? String(info.id) : "";
    var nome = info && info.nome ? String(info.nome) : "";
    /* As mesmas regras de novo (a tela chama a cada desenho): nada muda,
       e a versão — que entra na marca do cálculo — também não. */
    var chave = JSON.stringify([norm && norm.operacoes, campanhaId, nome]);
    if (chave === MESA.chave) return;
    MESA = { regras: norm, campanhaId: campanhaId, nome: nome, versao: MESA.versao + 1, chave: chave };
  }
  function contextoDaMesa() { return MESA; }
  function operacoesDaCampanha() { return MESA.regras ? MESA.regras.operacoes : []; }

  function somarAjustes(c, ficha, alvo) {
    (ficha.ajustes || []).forEach(function (a) {
      if (!a || a.alvo !== alvo) return;
      c.soma(a.motivo || "Ajuste manual", a.valor, "ajuste da mesa");
    });
  }

  /* Tem operação (da campanha ou da ficha) para este alvo? É o que deixa
     as contas sem regra no caminho de sempre, sem custo. */
  function temMesa(ficha, alvo) {
    var i, ops = operacoesDaCampanha();
    for (i = 0; i < ops.length; i++) if (ops[i].alvo === alvo) return true;
    var loc = ficha && Array.isArray(ficha.ajustes) ? ficha.ajustes : [];
    for (i = 0; i < loc.length; i++) if (loc[i] && loc[i].alvo === alvo) return true;
    return false;
  }

  /* Os nomes que a tela usa para os alvos de padrão. */
  function nomesDaFicha(ficha) {
    return function (tipo, chave) {
      if (tipo === "pericia") return C.pericia(chave) ? C.pericia(chave).nome : "";
      if (tipo === "rd") return C.elemento(chave) ? "dano de " + C.elemento(chave).nome : (ROTULOS_DANO[chave] ? ROTULOS_DANO[chave].toLowerCase() : "");
      if (tipo === "item") {
        var item = itensDe(inventarioVisto(ficha)).filter(function (x) { return x && x.id === chave; })[0];
        return item ? item.nome : "";
      }
      return "";
    };
  }

  function rotuloDoAlvo(alvo, ficha, nomeExtra) {
    var M = MS();
    var nomes = nomesDaFicha(ficha);
    var a = M ? M.alvo(alvo, function (tipo, chave) { return (nomeExtra && nomeExtra(tipo, chave)) || nomes(tipo, chave); }) : null;
    if (a) return a.rotulo;
    var m = /^pericia:(.+)$/.exec(String(alvo || ""));
    if (m) return "Perícia: " + (C.pericia(m[1]) ? C.pericia(m[1]).nome : m[1]);
    return String(alvo || "");
  }

  /* Quem está sendo calculado agora por causa de uma fórmula. Entrar de
     novo no mesmo alvo da mesma ficha é um ciclo. */
  var PILHA_MESA = [];

  function erroDeCiclo(ficha, alvo) {
    var caminho = PILHA_MESA.filter(function (x) { return x.ficha === ficha; }).map(function (x) { return x.alvo; })
      .filter(function (k, i, todos) { return i === 0 || todos[i - 1] !== k; });
    var i = caminho.indexOf(alvo);
    var nomes = caminho.slice(i < 0 ? 0 : i).concat([alvo]).map(function (k) { return rotuloDoAlvo(k, ficha); });
    var e = new Error("Ciclo entre valores: " + nomes.join(" → ") + ". Uma fórmula não pode depender do próprio resultado.");
    e.ciclo = true;
    return e;
  }

  /* O valor que uma fórmula cita: atributo, progressão ou o valor
     EFETIVO de outro alvo (com as regras da mesa dele). */
  function valorDeReferencia(ficha, ref, inventario) {
    var inv = inventario || inventarioVisto(ficha);
    switch (ref) {
      case "agi": case "for": case "int": case "pre": case "vig": return atributo(ficha, ref);
      case "nex": return inteiro(ficha.nex, 0);
      case "nivel": return inteiro(ficha.nivel, 1);
      case "estagio": return inteiro(ficha.estagio, 1);
      case "passos": return trilho(ficha).passos || 0;
      case "prestigio": return Math.max(0, inteiro(ficha.prestigio, 0));
    }
    /* A marca diz qual valor a fórmula pediu: as contas que calculam
       vários valores juntos (capacidade e carga máxima, resistências, os
       números de uma arma) pulam a regra do que está em cálculo e não foi
       pedido, em vez de acusar um ciclo que não existe. */
    PILHA_MESA.push({ ficha: ficha, alvo: ref, referencia: true });
    try {
      return valorEfetivo(ficha, ref, inv);
    } finally {
      PILHA_MESA.pop();
    }
  }

  /* O valor que a fórmula em cálculo pediu por último (ou ""). */
  function pedidoDaFormula(ficha) {
    for (var i = PILHA_MESA.length - 1; i >= 0; i--) {
      if (PILHA_MESA[i].ficha === ficha && PILHA_MESA[i].referencia) return PILHA_MESA[i].alvo;
    }
    return "";
  }

  function valorEfetivo(ficha, ref, inv) {
    switch (ref) {
      case "pv": case "pe": case "san": case "pd": return maximoDeRecurso(ficha, ref).total;
      case "defesa": return defesa(ficha, inv).total;
      case "bloqueio": return bloqueio(ficha, inv).total;
      case "esquiva": return esquiva(ficha, inv).total;
      case "deslocamento": return deslocamento(ficha, inv).total;
      case "capacidade": return capacidade(ficha, inv).limite;
      case "cargaMaxima": return capacidade(ficha, inv).maximo;
      case "limitePe": return limiteDeEsforco(ficha).total;
      case "rituais:dt": {
        var RT = global.RAMAOrdemRituais;
        var dt = RT && RT.dtDeResistencia ? RT.dtDeResistencia(ficha) : null;
        if (!dt) throw new Error("Esta ficha não tem DT de rituais.");
        return dt.total;
      }
      case "resistencia:testes": return resistencias(ficha, inv).testes.total;
      case "resistencia:paranormal": return resistencias(ficha, inv).testesParanormal.total;
    }
    var m = /^categoria:(I|II|III|IV)$/.exec(ref);
    if (m) {
      var n = ["", "I", "II", "III", "IV"].indexOf(m[1]);
      var lim = patente(ficha).limites[n];
      if (!lim || lim.limite === null) throw new Error("A categoria " + m[1] + " não tem limite nesta ficha.");
      return lim.limite;
    }
    m = /^pericia:(.+)$/.exec(ref);
    if (m) {
      if (!C.pericia(m[1])) throw new Error("@{" + ref + "} não é uma perícia.");
      return bonusDePericia(ficha, m[1], inv, false).total;
    }
    m = /^rd:(.+)$/.exec(ref);
    if (m) {
      var achado = resistencias(ficha, inv).dano.filter(function (x) { return x.tipo === m[1]; })[0];
      return achado ? achado.conta.total : 0;
    }
    m = /^item:(.+):(ataque|dano|margem|multiplicador|defesa|espacos)$/.exec(ref);
    if (m) {
      var item = itensDe(inv).filter(function (x) { return x && x.id === m[1]; })[0];
      if (!item) throw new Error("O item de @{" + ref + "} não está no inventário.");
      if (m[2] === "defesa") return defesaDaProtecao(item, ficha).total;
      if (m[2] === "espacos") {
        var oc = ocupacaoDoInventario(ficha, inv).itens.filter(function (x) { return x.id === item.id; })[0];
        return oc ? oc.unitarioEfetivo : 0;
      }
      var arma = armaEfetiva(ficha, inv, item);
      if (m[2] === "ataque") return arma.ataque.total;
      if (m[2] === "dano") return arma.extra.total;
      return m[2] === "margem" ? arma.margem : arma.multiplicador;
    }
    throw new Error("@{" + ref + "} não pode ser citado numa fórmula.");
  }

  function textoDoPasso(p) {
    var M = MS();
    var op = p.op;
    if (op.operacao === "multiplicar" || op.operacao === "formula") {
      return (op.operacao === "formula" ? "Fórmula da mesa " : "Regra da mesa ") + M.descrever(op) + (op.motivo ? " — " + op.motivo : "");
    }
    return op.motivo || (p.origem === "campanha" ? "Regra da campanha" : "Ajuste manual");
  }

  /* Aplica a sequência do alvo na conta, no ponto em que é chamada.
       opcoes.inventario  o inventário, para as fórmulas que citam valores
       opcoes.limitar     aplica o mínimo/máximo do alvo aqui (quando a
                          conta não tem um limite próprio depois)
     A conta ganha uma parcela por operação (a diferença que ela fez) e
     `mesa` com tudo o que a tela mostra. Os ajustes antigos aparecem como
     sempre apareceram: o motivo, o valor, "ajuste da mesa". */
  function aplicarMesa(c, ficha, alvo, opcoes) {
    if (!ficha || !temMesa(ficha, alvo)) return c;
    var M = MS();
    if (!M) { somarAjustes(c, ficha, alvo); return c; }
    var o = opcoes || {};
    if (PILHA_MESA.some(function (x) { return x.ficha === ficha && x.alvo === alvo && !x.referencia; })) {
      /* Calculado junto com o valor pedido, sem ser ele nem entrar
         nele (`para`: os valores que partem deste): segue sem a regra
         (o resultado aqui é descartado). O que foi pedido, ou o que a
         conta de fato usa, é ciclo de verdade. */
      var pedido = pedidoDaFormula(ficha);
      if (o.incidental && pedido !== alvo && (o.para || []).indexOf(pedido) < 0) return c;
      throw erroDeCiclo(ficha, alvo);
    }
    var def = Object.assign({}, M.alvo(alvo, nomesDaFicha(ficha)) || {});
    var limites = { minimo: def.minimo, maximo: def.maximo };
    if (!o.limitar) { delete def.minimo; delete def.maximo; }
    var seq = M.sequencia(alvo, operacoesDaCampanha(), ficha.ajustes, ficha.heranca);
    var original = c.total;
    PILHA_MESA.push({ ficha: ficha, alvo: alvo });
    var r;
    try {
      r = M.executar(original, seq.passos, def, function (ref) { return valorDeReferencia(ficha, ref, o.inventario); });
    } finally {
      PILHA_MESA.pop();
    }
    r.passos.forEach(function (p) {
      if (p.inativa || p.erro) return;
      var delta = Math.round((p.depois - p.antes) * 100) / 100;
      if (p.op.operacao === "formula") c.parcelas.forEach(function (x) { x.substituida = true; });
      if (!delta && p.op.operacao !== "formula" && p.op.operacao !== "multiplicar" && !(Number(p.op.valor))) return;
      c.parcelas.push({
        rotulo: textoDoPasso(p), valor: delta,
        origem: p.origem === "campanha" ? "regra da campanha" : "ajuste da mesa",
        mesa: { origem: p.origem, operacao: p.op.operacao || "somar", antes: p.antes, depois: p.depois, id: p.op.id },
      });
    });
    if (r.limite) c.parcelas.push({ rotulo: "Limite do alvo (" + r.limite + ")", valor: Math.round((r.resultado - r.semLimite) * 100) / 100, origem: "" });
    c.total = r.resultado;
    var info = {
      alvo: alvo, rotulo: def.rotulo || rotuloDoAlvo(alvo, ficha), modo: seq.modo, antes: seq.antes, escolhido: seq.escolhido,
      original: original, resultado: r.resultado, semLimite: r.semLimite, passos: r.passos, guardadas: seq.guardadas,
      erros: r.erros, limite: r.limite, limites: limites, casas: def.casas || 0,
      campanha: MESA.nome || "",
    };
    c.mesas = (c.mesas || []).concat([info]);
    c.mesa = info;
    if (CAPTURA && CAPTURA.ficha === ficha && CAPTURA.alvo === alvo && !CAPTURA.mesa) CAPTURA.mesa = info;
    return c;
  }

  /* A prévia de um alvo pede a conta dele e guarda a primeira `mesa`
     que sair para esse alvo (a do valor pedido). */
  var CAPTURA = null;

  /* O mesmo, para um número que não vem de uma conta (DTs, margem). */
  function aplicarMesaNumero(ficha, alvo, valor, opcoes) {
    if (!ficha || !temMesa(ficha, alvo)) return { total: valor, mesa: null, conta: null };
    var c = conta();
    c.parcelas.push({ rotulo: "Cálculo das regras", valor: valor, origem: "" });
    c.total = valor;
    aplicarMesa(c, ficha, alvo, opcoes);
    return { total: c.total, mesa: c.mesa || null, conta: c };
  }

  /* O que a ficha herda e o que ela tem, alvo por alvo, para a tela:
     todos os alvos com alguma operação (da campanha ou da ficha). */
  function alvosComMesa(ficha) {
    var vistos = {}, lista = [];
    operacoesDaCampanha().concat(ficha && Array.isArray(ficha.ajustes) ? ficha.ajustes : []).forEach(function (op) {
      if (!op || !op.alvo || vistos[op.alvo]) return;
      vistos[op.alvo] = true;
      lista.push(op.alvo);
    });
    return lista;
  }

  /* A prévia de um alvo, para a tela das regras da mesa: o valor e a
     sequência (original → cada operação → resultado). Os alvos que
     valem para muitos (todas as perícias, todas as armas, a DT das
     habilidades, a DT de um ritual) mostram um exemplo, e dizem qual.
     Nada é gravado; com as regras de outra campanha, a tela troca o
     contexto em volta (definirRegrasDaCampanha) e devolve depois. */
  function previaDoAlvo(ficha, alvo, inventario) {
    var inv = inventario || inventarioVisto(ficha);
    var M = MS();
    var def = M ? M.alvo(alvo, nomesDaFicha(ficha)) : null;
    if (!def) return { ok: false, erro: "Alvo desconhecido." };
    var antes = CAPTURA;
    CAPTURA = { ficha: ficha, alvo: alvo, mesa: null };
    try {
      var valor = null, amostra = "";
      var armas = function () {
        return itensDe(inv).filter(function (x) { return x && x.tipo === "arma"; });
      };
      if (alvo === "pericias") {
        valor = bonusDePericia(ficha, "luta", inv, false).total;
        amostra = "exemplo: Luta";
      } else if (/^armas:/.test(alvo)) {
        var a = armas()[0];
        if (!a) return { ok: true, valor: null, mesa: null, amostra: "", semAmostra: "Nenhuma arma no inventário para mostrar o exemplo." };
        var ef = armaEfetiva(ficha, inv, a);
        var campo = alvo.split(":")[1];
        valor = campo === "ataque" ? ef.ataque.total : campo === "dano" ? ef.extra.total : campo === "margem" ? ef.margem : ef.multiplicador;
        amostra = "exemplo: " + (a.nome || "a primeira arma");
      } else if (alvo === "habilidades:dt") {
        var maior = Math.max.apply(null, ["agi", "for", "int", "pre", "vig"].map(function (k) { return atributo(ficha, k); }));
        valor = aplicarMesaNumero(ficha, alvo, 10 + (trilho(ficha).passos || 0) + maior).total;
        amostra = "exemplo: 10 + nível de exposição + o maior atributo";
      } else if (def.ritual) {
        var RT = global.RAMAOrdemRituais;
        var dt = RT && RT.dtDeResistencia ? RT.dtDeResistencia(ficha) : null;
        if (!dt) return { ok: true, valor: null, mesa: null, amostra: "", semAmostra: "Esta ficha não tem DT de rituais." };
        valor = aplicarMesaNumero(ficha, alvo, dt.total).total;
        amostra = "sobre a DT dos rituais, sem os bônus próprios do ritual";
      } else {
        valor = valorDeReferencia(ficha, alvo, inv);
      }
      var mesa = CAPTURA.mesa;
      return { ok: true, valor: mesa ? mesa.resultado : valor, final: valor, mesa: mesa, amostra: amostra };
    } catch (e) {
      return { ok: false, erro: e && e.message ? e.message : String(e) };
    } finally {
      CAPTURA = antes;
    }
  }

  /* O valor efetivo de um alvo e a conta dele, para a prévia: a tela
     muda a ficha (uma cópia) e pergunta de novo. */
  function contaDoAlvo(ficha, alvo, inventario) {
    var inv = inventario || inventarioVisto(ficha);
    try {
      return { ok: true, valor: valorDeReferencia(ficha, alvo, inv) };
    } catch (e) {
      return { ok: false, erro: e && e.message ? e.message : String(e) };
    }
  }

  /* O bônus extra de Defesa, Bloqueio ou Esquiva: um número guardado na
     ficha, que fica até alguém mudar ou zerar. Zero não vira parcela. */
  var ESTATISTICAS_COM_EXTRA = ["defesa", "bloqueio", "esquiva"];
  var LIMITE_EXTRA = 99;

  function bonusExtra(ficha, qual) {
    return ficha.bonusExtra ? inteiro(ficha.bonusExtra[qual], 0) : 0;
  }

  function somarExtra(c, ficha, qual, rotulo) {
    var v = bonusExtra(ficha, qual);
    if (v) c.soma(rotulo, v, "bônus extra");
  }

  function criarAjuste(alvo, valor, motivo) {
    return {
      id: (global.RAMAUtil ? global.RAMAUtil.uuid() : String(Math.random())),
      alvo: String(alvo || ""),
      valor: inteiro(valor, 0),
      motivo: String(motivo || "").slice(0, 120),
      manual: true,
    };
  }

  /* =================================================================
     RECURSOS ATUAIS
     -----------------------------------------------------------------
     `null` quer dizer "nunca foi tocado" e vale o máximo. É diferente de
     0, que quer dizer "gastou tudo".
     ================================================================= */

  function recursoAtual(ficha, qual, maximo) {
    var guardado = ficha.recursos ? ficha.recursos[qual] : null;
    if (guardado === null || guardado === undefined) return maximo;
    var n = inteiro(guardado, maximo);
    return Math.min(n, maximo);
  }

  /* =================================================================
     BARGANHA INSANA (v2.41)
     -----------------------------------------------------------------
     O ritual restaura na hora (PV e PE ao máximo, condições negativas
     encerradas — quem aplica é a tela, no "Usar ritual") e cobra no fim
     da cena: 1d4 de Sanidade PERMANENTE por conjuração. O que mora aqui
     é o registro dessa cobrança, em `ficha.barganhaInsana`, fora da
     lista de rituais — tirar o ritual da ficha não apaga o que já foi
     conjurado:

       pendentes   [{ id, cena, em, d4? }]   uma por conjuração; `d4` fica
                   guardado assim que sai, e recarregar ou repetir não
                   sorteia de novo
       resolvidas  [{ id, cena, em, d4, resolvidaEm }] ou, com Jogando
                   sem Sanidade, [{ …, ignorada: true }] (SAH p. 104:
                   referências a Sanidade são ignoradas; nada é
                   convertido em outro recurso)

     A perda entra no MÁXIMO da Sanidade, como Fome do Outro Lado: é uma
     parcela da conta, recalculada sempre, e a atual é aparada pelo
     mecanismo de sempre (aparar). Conjurações = pendentes + resolvidas,
     só para consulta: a transformação em Luzídio é decisão do mestre.
     ================================================================= */

  var ID_BARGANHA = "op.ritual.barganha-insana";
  var MAX_BARGANHA = 500;

  function idDeBarganha(v) { return String(v || "").replace(/[^A-Za-z0-9_:-]/g, "").slice(0, 80); }

  function normalizarBarganha(bruto) {
    var b = bruto && typeof bruto === "object" ? bruto : {};
    var vistos = {};
    function registro(r, resolvida) {
      if (!r || typeof r !== "object") return null;
      var id = idDeBarganha(r.id);
      if (!id || vistos[id]) return null;
      var d4 = Math.round(Number(r.d4));
      var saida = { id: id, cena: String(r.cena || "").slice(0, 80), em: String(r.em || "").slice(0, 40) };
      if (d4 >= 1 && d4 <= 4) saida.d4 = d4;
      if (resolvida) {
        if (r.ignorada === true) saida.ignorada = true;
        else if (!saida.d4) return null;
        saida.resolvidaEm = String(r.resolvidaEm || "").slice(0, 40);
      }
      vistos[id] = true;
      return saida;
    }
    /* As resolvidas primeiro: um id que aparece nas duas listas (duas
       abas que se cruzaram) conta como resolvido, uma vez. */
    var resolvidas = (Array.isArray(b.resolvidas) ? b.resolvidas : []).map(function (r) { return registro(r, true); }).filter(Boolean);
    var pendentes = (Array.isArray(b.pendentes) ? b.pendentes : []).map(function (r) { return registro(r, false); }).filter(Boolean);
    return { pendentes: pendentes.slice(-MAX_BARGANHA), resolvidas: resolvidas.slice(-MAX_BARGANHA) };
  }

  function barganhaInsana(ficha) {
    if (!ficha) return { pendentes: [], resolvidas: [] };
    if (!ficha.barganhaInsana || typeof ficha.barganhaInsana !== "object") ficha.barganhaInsana = { pendentes: [], resolvidas: [] };
    var b = ficha.barganhaInsana;
    if (!Array.isArray(b.pendentes)) b.pendentes = [];
    if (!Array.isArray(b.resolvidas)) b.resolvidas = [];
    return b;
  }

  /* Uma conjuração confirmada. O id é o da operação do "Usar ritual":
     o mesmo id de novo não registra outra. */
  function registrarBarganha(ficha, id, cena, semSanidade) {
    var b = barganhaInsana(ficha);
    var rid = idDeBarganha(id);
    if (!rid) return { ok: false, motivo: "Conjuração sem identificação." };
    if (b.pendentes.concat(b.resolvidas).some(function (r) { return r.id === rid; })) return { ok: true, repetida: true };
    var agora = new Date().toISOString();
    var r = { id: rid, cena: String(cena || "inicial"), em: agora };
    if (semSanidade) { r.ignorada = true; r.resolvidaEm = agora; b.resolvidas.push(r); }
    else b.pendentes.push(r);
    return { ok: true, ignorada: !!semSanidade };
  }

  /* O 1d4 de uma pendente, guardado assim que sai. Já sorteado, devolve
     o mesmo: nada é rolado duas vezes. */
  function sortearBarganha(ficha, id, d4) {
    var p = barganhaInsana(ficha).pendentes.filter(function (r) { return r.id === id; })[0];
    if (!p) return { ok: false, motivo: "Essa perda não está mais pendente." };
    if (p.d4) return { ok: true, d4: p.d4, jaSorteado: true };
    var v = Math.round(Number(d4));
    if (!(v >= 1 && v <= 4)) return { ok: false, motivo: "O resultado de 1d4 vai de 1 a 4." };
    p.d4 = v;
    return { ok: true, d4: v, jaSorteado: false };
  }

  /* Aplica a perda de uma pendente já sorteada: ela passa a contar no
     máximo da Sanidade. Repetir não aplica de novo. */
  function resolverBarganha(ficha, id) {
    var b = barganhaInsana(ficha);
    if (b.resolvidas.some(function (r) { return r.id === id; })) return { ok: true, repetida: true };
    var p = b.pendentes.filter(function (r) { return r.id === id; })[0];
    if (!p) return { ok: false, motivo: "Essa perda não está pendente." };
    if (!p.d4) return { ok: false, motivo: "Role o 1d4 antes." };
    b.pendentes = b.pendentes.filter(function (r) { return r.id !== id; });
    b.resolvidas.push({ id: p.id, cena: p.cena, em: p.em, d4: p.d4, resolvidaEm: new Date().toISOString() });
    if (b.resolvidas.length > MAX_BARGANHA) b.resolvidas = b.resolvidas.slice(-MAX_BARGANHA);
    aparar(ficha, maximosDosRecursos(ficha));
    return { ok: true, perda: p.d4 };
  }

  /* Jogando sem Sanidade (SAH p. 104): a pendente vira registro sem
     perda — nada é convertido em outro recurso. */
  function ignorarBarganha(ficha, id) {
    var b = barganhaInsana(ficha);
    var p = b.pendentes.filter(function (r) { return r.id === id; })[0];
    if (!p) return { ok: true, repetida: true };
    b.pendentes = b.pendentes.filter(function (r) { return r.id !== id; });
    b.resolvidas.push({ id: p.id, cena: p.cena, em: p.em, ignorada: true, resolvidaEm: new Date().toISOString() });
    return { ok: true };
  }

  /* Total perdido para sempre, e de que conjurações. */
  function perdaDaBarganha(ficha) {
    var b = ficha && ficha.barganhaInsana;
    var lista = b && Array.isArray(b.resolvidas) ? b.resolvidas.filter(function (r) { return !r.ignorada && r.d4 >= 1; }) : [];
    return { total: lista.reduce(function (s, r) { return s + r.d4; }, 0), quantas: lista.length, dados: lista.map(function (r) { return r.d4; }) };
  }

  function conjuracoesDaBarganha(ficha) {
    var b = ficha && ficha.barganhaInsana;
    return b ? (b.pendentes || []).length + (b.resolvidas || []).length : 0;
  }

  function aparar(ficha, maximos) {
    if (!ficha.recursos) ficha.recursos = { pv: null, pe: null, san: null, pd: null };
    ["pv", "pe", "san", "pd"].forEach(function (qual) {
      var atual = ficha.recursos[qual];
      if (atual === null || atual === undefined) return;
      var teto = maximos[qual];
      if (teto === undefined || teto === null) return;
      if (inteiro(atual, 0) > teto) ficha.recursos[qual] = teto;
    });
    return ficha.recursos;
  }

  /* Os máximos que `aparar` confere, para quem mexeu nas escolhas. PE e
     SAN continuam sendo aparados com "Jogando sem Sanidade" ligada: eles
     ficam guardados e voltam quando a regra for desligada. */
  function maximosDosRecursos(ficha) {
    return {
      pv: pontosDeVida(ficha).total,
      pe: pontosDeEsforco(ficha).total,
      san: sanidade(ficha).total,
      pd: determinacao(ficha).total,
    };
  }

  /* =================================================================
     O PANORAMA
     ================================================================= */

  /* O último inventário calculado com cada ficha (v6.9): os dados de um
     teste (dadosDoTeste) não recebem o inventário de quem chama, e os
     drones do AS9 dão dados pelo inventário. Sem inventário visto, nada
     muda. */
  var INVENTARIO_VISTO = typeof WeakMap !== "undefined" ? new WeakMap() : null;
  function inventarioVisto(ficha) { return INVENTARIO_VISTO && ficha && typeof ficha === "object" ? INVENTARIO_VISTO.get(ficha) : undefined; }

  function calcular(ficha, inventario) {
    var med = global.RAMAMedicao;
    if (INVENTARIO_VISTO && ficha && typeof ficha === "object" && inventario) INVENTARIO_VISTO.set(ficha, inventario);
    if (CICLO && ficha) {
      var marca = marcaDoCalculo(ficha, inventario);
      var ja = lembrado(CICLO.calculos, ficha, marca);
      if (ja) { if (med) med.contar("calcular.reaproveitado"); return ja.valor; }
      var feito = calcularDoZero(ficha, inventario);
      lembrar(CICLO.calculos, ficha, marca, feito);
      if (med) med.contar("calcular.feito");
      return feito;
    }
    if (med) med.contar("calcular.feito");
    return calcularDoZero(ficha, inventario);
  }

  function calcularDoZero(ficha, inventario) {
    var pv = pontosDeVida(ficha);
    var pe = pontosDeEsforco(ficha);
    var san = sanidade(ficha);
    var comPd = usaDeterminacao(ficha);
    var pd = comPd ? determinacao(ficha) : null;

    return {
      trilho: trilho(ficha),
      fase: faseDe(ficha),
      rotulo: rotuloDeProgressao(ficha),
      exposicao: exposicao(ficha),
      estado: estadoDe(ficha, inventario),

      pv: pv, pe: pe, san: san, pd: pd,
      /* Com "Jogando sem Sanidade", os recursos em jogo são PV e PD. */
      determinacao: comPd,

      atual: {
        pv: recursoAtual(ficha, "pv", pv.total),
        pe: recursoAtual(ficha, "pe", pe.total),
        san: recursoAtual(ficha, "san", san.total),
        pd: pd ? recursoAtual(ficha, "pd", pd.total) : null,
      },

      limitePe: limiteDeEsforco(ficha),
      defesa: defesa(ficha, inventario),
      bloqueio: bloqueio(ficha, inventario),
      esquiva: esquiva(ficha, inventario),
      deslocamento: deslocamento(ficha, inventario),
      carga: capacidade(ficha, inventario),
      categorias: usoPorCategoria(ficha, inventario),
      patente: patente(ficha),
      rituais: rituais(ficha),
      resistencias: resistencias(ficha, inventario),
      proficiencias: proficiencias(ficha),
      efeitos: resumoDosEfeitos(ficha, pv, san, comPd),
    };
  }

  /* O que a tela de condições precisa, pronto: as condições valendo
     (diretas, derivadas e do rastreador), restrições, ações que pedem
     um teste ou rolagem, e os modificadores que não entram numa conta
     geral (Defesa contra corpo a corpo, custo de PE, resistência). As
     automáticas — machucado e perturbado — vêm dos recursos atuais. */
  function resumoDosEfeitos(ficha, pv, san, comPd) {
    var ef = efeitosDaFicha(ficha);
    if (!ef) return null;
    var atualPv = recursoAtual(ficha, "pv", pv.total);
    var atualSan = recursoAtual(ficha, "san", san.total);
    var automaticas = [];
    if (pv.total > 0 && atualPv * 2 < pv.total) automaticas.push({ chave: "machucado", nome: "Machucado", motivo: "PV " + atualPv + " de " + pv.total });
    if (!comPd && san.total > 0 && atualSan * 2 < san.total) automaticas.push({ chave: "perturbado", nome: "Perturbado", motivo: "Sanidade " + atualSan + " de " + san.total });
    return {
      condicoes: EF().condicoesEfetivas(ef.cond, ef.extra),
      restricoes: EF().restricoes(ef.cond, ef.extra),
      acoes: EF().acoes(ef.cond, ef.extra),
      contextuais: EF().contextuais(ef.cond, ef.extra),
      automaticas: automaticas,
    };
  }

  /* O RESUMO QUE A MESA VÊ
     -----------------------------------------------------------------
     O máximo de PV, PE e Sanidade, para os outros jogadores da campanha
     verem a vida do personagem sem receberem a ficha (ver "Resumo de
     recursos" em backend/Campanhas.gs). É calculado aqui, pelo mesmo
     motor, por quem pode ver a ficha inteira: a própria ficha ao
     gravar, a criação guiada e o painel da campanha do dono ou do
     mestre. Com "Jogando sem Sanidade", PE e Sanidade são nulos e vem o
     máximo de PD; sem ela, `pd` é nulo. */
  function resumoDeRecursos(ficha) {
    var comPd = usaDeterminacao(ficha);
    /* Inteiros, como o servidor guarda: um total fracionário nunca
       bateria com o guardado, e o painel regravaria o resumo a cada
       atualização. */
    return {
      pv: Math.round(pontosDeVida(ficha).total),
      pe: comPd ? null : Math.round(pontosDeEsforco(ficha).total),
      san: comPd ? null : Math.round(sanidade(ficha).total),
      pd: comPd ? Math.round(determinacao(ficha).total) : null,
    };
  }

  /* =================================================================
     AUXILIARES
     ================================================================= */

  function siglaDe(chave) {
    var a = C.ATRIBUTOS.filter(function (x) { return x.chave === chave; })[0];
    return a ? a.sigla : chave;
  }

  function inteiro(valor, padrao) {
    var n = parseInt(valor, 10);
    return Number.isFinite(n) ? n : padrao;
  }

  /* Fichas que passaram pela missão pronta do AS11 guardavam em `arquivo11`
     os temporários que ela deu e que acabavam com ela. Sai, uma vez, o menor
     entre o que ela deu e o que a ficha ainda tem (a regra do fim da missão),
     e o registro sai junto. */
  function tirarTemporariosDaMissao(temporarios, velho) {
    ((velho && Array.isArray(velho.temporarios)) ? velho.temporarios : []).forEach(function (t) {
      if (!t || t.expirado || t.desfeito || ["pv", "pe", "san"].indexOf(t.recurso) < 0) return;
      temporarios[t.recurso] -= Math.min(Math.max(0, inteiro(t.valor, 0)), Math.max(0, temporarios[t.recurso]));
    });
  }

  /* =================================================================
     NORMALIZAÇÃO
     -----------------------------------------------------------------
     O bloco `ordem` da ficha, lido da planilha ou de um arquivo. Aceita
     o que faltar e recusa o que não faz sentido, sem apagar nada que
     possa ser aproveitado.
     ================================================================= */

  var ELEMENTOS_DA_AFINIDADE = ["conhecimento", "energia", "morte", "sangue", "outro"];

  function normalizar(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var vazia = fichaVazia();

    /* v9.8: as definições Homebrew que a ficha usa (cópias) entram no
       catálogo ANTES de a classe ser conferida — senão a chave de uma
       classe Homebrew seria apagada aqui. */
    var homebrew = global.RAMAOrdemHomebrew ? global.RAMAOrdemHomebrew.normalizarBloco(b.homebrew)
      : (b.homebrew && typeof b.homebrew === "object" ? JSON.parse(JSON.stringify(b.homebrew)) : null);
    if (homebrew && global.RAMAOrdemHomebrew) global.RAMAOrdemHomebrew.registrar(homebrew);
    /* Numa página sem o módulo, as cópias ainda entram no catálogo — e a
       classe Homebrew nunca é apagada por uma página que não a conhece. */
    else if (homebrew && C.registrarClasseHomebrew) {
      Object.keys(homebrew.classes || {}).forEach(function (k) { C.registrarClasseHomebrew(Object.assign({}, homebrew.classes[k], { chave: k })); });
      if (C.registrarOrigemHomebrew) Object.keys(homebrew.origens || {}).forEach(function (k) { C.registrarOrigemHomebrew(Object.assign({}, homebrew.origens[k], { chave: k })); });
      if (C.registrarTrilhaHomebrew) Object.keys(homebrew.trilhas || {}).forEach(function (k) { C.registrarTrilhaHomebrew(Object.assign({}, homebrew.trilhas[k], { chave: k })); });
    }
    var classesValidas = C.classesHomebrew ? C.CLASSES.concat(C.classesHomebrew()) : C.CLASSES;
    /* v9.9: origens e trilhas Homebrew (as da cópia da ficha e as da
       biblioteca já carregada). Uma chave hbo-/hbt- com a cópia na ficha
       nunca é apagada aqui, mesmo sem o catálogo saber dela. */
    var origensValidas = C.origensDisponiveis ? C.origensDisponiveis() : C.ORIGENS;
    var trilhasValidas = C.trilhasHomebrew ? C.TRILHAS.concat(C.trilhasHomebrew()) : C.TRILHAS;
    function copiaHomebrew(campo, padrao, chave) {
      return homebrew && homebrew[campo] && padrao.test(String(chave || "")) && homebrew[campo][chave] ? chave : "";
    }

    var ficha = {
      nex: nexValido(b.nex),
      nivel: Math.max(1, Math.min(20, inteiro(b.nivel, 1))),
      nivelDefinido: b.nivelDefinido === true,
      estagio: estagioValido(b.estagio),
      trajetoria: normalizarTrajetoria(b.trajetoria),
      sessao: normalizarSessao(b.sessao),
      sacrificios: normalizarSacrificios(b.sacrificios),
      periciasDaOrigem: (Array.isArray(b.periciasDaOrigem) ? b.periciasDaOrigem : [])
        .filter(function (k, i, l) { return typeof k === "string" && !!C.pericia(k) && l.indexOf(k) === i; }).slice(0, 6),
      especialidades: (Array.isArray(b.especialidades) ? b.especialidades : [])
        .map(function (x) { return String(x || "").trim().slice(0, 40); }).filter(function (x, i, l) { return x && l.indexOf(x) === i; }).slice(0, 12),
      estadoDasOrigens: normalizarEstadoDasOrigens(b.estadoDasOrigens),
      classe: chaveConhecida(b.classe, classesValidas) || (homebrew && homebrew.classes && /^hbc-[a-z0-9-]{3,60}$/.test(String(b.classe || "")) && homebrew.classes[b.classe] ? b.classe : ""),
      origem: chaveConhecida(b.origem, origensValidas) || copiaHomebrew("origens", /^hbo-[a-z0-9-]{3,60}$/, b.origem),
      trilha: chaveConhecida(b.trilha, trilhasValidas) || copiaHomebrew("trilhas", /^hbt-[a-z0-9-]{3,60}$/, b.trilha),
      prestigio: Math.max(0, inteiro(b.prestigio, 0)),
      /* Evolução por Patentes: a patente conquistada (índice 0 a 4), à
         parte dos PP. Guardada sempre; só vale com a regra. */
      patenteConquistada: Math.max(0, Math.min(4, inteiro(b.patenteConquistada, 0))),
      atributos: {},
      pericias: {},
      escolhas: [],
      personalizacoes: [],
      excluidas: [],
      organizacao: normalizarOrganizacao(b.organizacao),
      bonusExtra: normalizarBonusExtra(b.bonusExtra),
      periciasAjustes: normalizarAjustesDePericia(b.periciasAjustes),
      progressao: [],
      afinidade: normalizarAfinidade(b.afinidade),
      patente: normalizarPatente(b.patente),
      recursos: { pv: null, pe: null, san: null, pd: null },
      ajustes: [],
      temporarios: { pv: 0, pe: 0, san: 0, defesa: 0, capacidade: 0 },
      opcionais: global.RAMAOrdemOpcionais
        ? global.RAMAOrdemOpcionais.normalizar(b.opcionais)
        : {},
    };

    /* A trilha precisa ser da classe escolhida. Uma trilha de ocultista
       numa ficha de combatente não é um valor que se conserte; é um
       vínculo quebrado, e ele some. */
    var t = C.trilha(ficha.trilha);
    /* Exceção: uma trilha geral (AS3 p. 119) fica — desligar a regra
       Trilha Geral não apaga a escolha (a progressão a suspende). */
    /* E uma classe Homebrew que usa as trilhas de uma oficial (v9.9; antes
       a trilha escolhida por ela sumia aqui). */
    var classeHb = C.classe(ficha.classe);
    var serveHb = !!(t && classeHb && classeHb.homebrew && C.trilhaServe(t, ficha.classe, ficha));
    if (t && ficha.classe && t.classe !== ficha.classe && !(t.geral && C.ehAgente(ficha.classe)) && !serveHb) ficha.trilha = "";

    var atribBruto = (b.atributos && typeof b.atributos === "object") ? b.atributos : {};
    C.ATRIBUTOS.forEach(function (a) {
      ficha.atributos[a.chave] = Math.max(0, Math.min(ATRIBUTO_MAXIMO, inteiro(atribBruto[a.chave], vazia.atributos[a.chave])));
    });

    var periciasBruto = (b.pericias && typeof b.pericias === "object") ? b.pericias : {};
    C.PERICIAS.forEach(function (p) {
      var g = C.grau(periciasBruto[p.chave]);
      if (g.chave !== "destreinado") ficha.pericias[p.chave] = g.chave;
    });

    /* As decisões de cada etapa. Uma escolha que deixou de ser válida
       NÃO é apagada aqui — ela é sinalizada pelo motor de progressão,
       para quem joga decidir. Sem o módulo carregado, o que veio é
       preservado como veio. */
    ficha.escolhas = E()
      ? E().normalizarEscolhas(b.escolhas)
      : (Array.isArray(b.escolhas) ? b.escolhas.slice() : []);

    /* Aprendizado de ritual fora da progressão — estudo em campo e
       concessão da mesa (v2.18). Mesmo cuidado: sem o motor, passa como
       veio, e nunca some numa gravação. */
    /* v9.5: o plano da Ramificação ativo nesta ficha e os recibos do que
       ele já aplicou (js/ordem/ramificacao.js). Sem o módulo, passa como
       veio — nunca some numa gravação. */
    if (homebrew) ficha.homebrew = homebrew;
    /* v9.9: uma classe, origem ou trilha Homebrew que a ficha usa e cuja
       cópia ainda não está nela (escolhida numa lista vinda da biblioteca)
       ganha a cópia agora — quem abrir a ficha depois não depende de
       biblioteca nenhuma. */
    if (global.RAMAOrdemHomebrew && global.RAMAOrdemHomebrew.embutir) {
      [ficha.classe, ficha.origem, ficha.trilha].forEach(function (k) { if (k) global.RAMAOrdemHomebrew.embutir(ficha, k); });
    }
    ficha.ramificacao = global.RAMAOrdemRamificacao
      ? global.RAMAOrdemRamificacao.normalizarRamificacao(b.ramificacao)
      : (b.ramificacao && typeof b.ramificacao === "object" ? JSON.parse(JSON.stringify(b.ramificacao)) : null);

    /* Aquisições extras (v9.16): fora das vagas normais. Sem o motor,
       passam como vieram — nunca somem numa gravação. */
    var extras = (E() && E().normalizarExtras)
      ? E().normalizarExtras(b.extras)
      : (Array.isArray(b.extras) ? JSON.parse(JSON.stringify(b.extras)) : []);
    if (extras.length) ficha.extras = extras;

    /* As revisões da mesa: o grau revisado de cada perícia, a criação (de
       onde veio cada perícia e como os atributos foram distribuídos) e as
       exceções aceitas. Só existem quando há algo; sem o módulo, passam
       como vieram. */
    var revisados = (E() && E().normalizarRevisados)
      ? E().normalizarRevisados(b.grausRevisados)
      : (b.grausRevisados && typeof b.grausRevisados === "object" ? JSON.parse(JSON.stringify(b.grausRevisados)) : null);
    if (revisados) ficha.grausRevisados = revisados;
    var criacao = normalizarCriacao(b.criacao);
    if (criacao) ficha.criacao = criacao;
    var ex = b.excecoes && typeof b.excecoes === "object" ? b.excecoes : {}, exLimpas = {};
    if (C.trilha(ex.trilha)) exLimpas.trilha = String(ex.trilha);
    if (ex.carga === true) exLimpas.carga = true;
    if (Object.keys(exLimpas).length) ficha.excecoes = exLimpas;

    ficha.registrosDeRitual = (E() && E().normalizarRegistrosDeRitual)
      ? E().normalizarRegistrosDeRitual(b.registrosDeRitual)
      : (Array.isArray(b.registrosDeRitual) ? JSON.parse(JSON.stringify(b.registrosDeRitual)) : []);

    /* Sem o módulo carregado (uma página que não edita habilidades), as
       personalizações passam como vieram — nunca somem numa gravação. */
    ficha.personalizacoes = global.RAMAOrdemPersonalizacao
      ? global.RAMAOrdemPersonalizacao.normalizar(b.personalizacoes)
      : (Array.isArray(b.personalizacoes) ? JSON.parse(JSON.stringify(b.personalizacoes)) : []);
    ficha.excluidas = global.RAMAOrdemPersonalizacao
      ? global.RAMAOrdemPersonalizacao.normalizarExcluidas(b.excluidas)
      : (Array.isArray(b.excluidas) ? JSON.parse(JSON.stringify(b.excluidas)) : []);

    /* Os registros de texto livre da v2.3: guardados como vieram. */
    (Array.isArray(b.progressao) ? b.progressao : []).forEach(function (e) {
      if (!e || typeof e !== "object") return;
      ficha.progressao.push({
        id: e.id || (global.RAMAUtil ? global.RAMAUtil.uuid() : String(Math.random())),
        nex: inteiro(e.nex, 0),
        tipo: String(e.tipo || "").slice(0, 40),
        valor: String(e.valor === undefined || e.valor === null ? "" : e.valor).slice(0, 120),
        rotulo: String(e.rotulo || "").slice(0, 120),
      });
    });

    var rec = (b.recursos && typeof b.recursos === "object") ? b.recursos : {};
    ["pv", "pe", "san", "pd"].forEach(function (qual) {
      var v = rec[qual];
      ficha.recursos[qual] = (v === null || v === undefined || v === "") ? null : inteiro(v, null);
    });

    /* Condições contadas por turno (v2.19). Sem o módulo, passam como
       vieram: uma página que não as desenha não pode apagá-las. */
    ficha.condicoes = CD()
      ? CD().normalizar(b.condicoes)
      : (b.condicoes && typeof b.condicoes === "object" ? JSON.parse(JSON.stringify(b.condicoes)) : {});

    /* Controle de componentes e registro de usos (v2.20, regras
       opcionais). Sem o módulo, passam como vieram. */
    var CS = global.RAMAOrdemConsumo || null;
    ficha.componentes = CS
      ? CS.normalizarControle(b.componentes)
      : (b.componentes && typeof b.componentes === "object" ? JSON.parse(JSON.stringify(b.componentes)) : {});
    ficha.consumos = CS
      ? CS.normalizarRegistros(b.consumos)
      : (Array.isArray(b.consumos) ? JSON.parse(JSON.stringify(b.consumos)) : []);

    /* Os ajustes e as regras da mesa desta ficha (js/ordem/mesa-regras.js):
       um ajuste antigo — somar, com motivo — sai exatamente como entrou. */
    if (MS()) ficha.ajustes = MS().normalizarOperacoes(b.ajustes, "ficha");
    else {
      (Array.isArray(b.ajustes) ? b.ajustes : []).forEach(function (a) {
        if (!a || typeof a !== "object" || !a.alvo) return;
        ficha.ajustes.push(Object.assign({}, a, {
          id: a.id || (global.RAMAUtil ? global.RAMAUtil.uuid() : String(Math.random())),
          alvo: String(a.alvo).slice(0, 120),
          motivo: String(a.motivo || "").slice(0, 120),
          manual: true,
        }, a.operacao ? {} : { valor: inteiro(a.valor, 0) }));
      });
    }
    /* A modalidade de herança de cada alvo: só quando a pessoa escolheu
       (sem o campo, a ficha antiga continua sem ele). */
    var heranca = MS() ? MS().normalizarHeranca(b.heranca) : (b.heranca && typeof b.heranca === "object" ? JSON.parse(JSON.stringify(b.heranca)) : {});
    if (Object.keys(heranca).length) ficha.heranca = heranca;

    /* As proficiências corrigidas à mão: só existe quando há alguma. */
    var profs = normalizarProficienciasManuais(b.proficienciasManuais);
    if (profs.length) ficha.proficienciasManuais = profs;

    /* Personagens de Idade Variada: só existe quando há algo — uma
       ficha antiga continua sem o campo e mecanicamente igual. Sem o
       módulo, passa como veio. */
    var idade = global.RAMAOrdemIdade ? global.RAMAOrdemIdade.normalizar(b.idade)
      : (b.idade && typeof b.idade === "object" ? JSON.parse(JSON.stringify(b.idade)) : null);
    if (idade) ficha.idade = idade;

    ficha.temporariosDeCena = normalizarTemporariosDeCena(b.temporariosDeCena);
    ficha.camposPersonalizados = normalizarCamposPersonalizados(b.camposPersonalizados);
    /* O índice das habilidades à mão com efeitos (refeito da árvore pela
       ficha; ver RAMAFicha.atualizarEfeitosDeHabilidades). */
    if (global.RAMAOrdemHomebrew && global.RAMAOrdemHomebrew.normalizarIndiceDeHabilidades) {
      var idxHab = global.RAMAOrdemHomebrew.normalizarIndiceDeHabilidades(b.efeitosDeHabilidades);
      if (idxHab.length) ficha.efeitosDeHabilidades = idxHab;
    } else if (Array.isArray(b.efeitosDeHabilidades)) ficha.efeitosDeHabilidades = JSON.parse(JSON.stringify(b.efeitosDeHabilidades));
    ficha.inventarioGrade = global.RAMAOrdemGrade ? global.RAMAOrdemGrade.normalizarConfig(b.inventarioGrade)
      : (b.inventarioGrade && typeof b.inventarioGrade === "object" ? JSON.parse(JSON.stringify(b.inventarioGrade)) : { slotsExtras: [], colunas: {} });
    ficha.retencoes = normalizarRetencoes(b.retencoes);
    ficha.maldicoesMemorizadas = normalizarMaldicoesMemorizadas(b.maldicoesMemorizadas);
    ficha.contadores = normalizarContadores(b.contadores);
    /* Marco de estado importado (v2.34): só existe na ficha importada. */
    var importacao = normalizarImportacao(b.importacao);
    if (importacao) {
      if (!importacao.reconstrucao) delete importacao.reconstrucao;
      ficha.importacao = importacao;
    }
    if (A2()) A2().normalizar(ficha, b);
    /* Arquivos Secretos 3 (v2.33). Sem o módulo, passa como veio. */
    if (A3()) A3().normalizar(ficha, b);
    else if (b.arquivo3 && typeof b.arquivo3 === "object") ficha.arquivo3 = JSON.parse(JSON.stringify(b.arquivo3));
    /* Arquivos Secretos 4 (v2.38). Sem o módulo, passa como veio. */
    if (A4()) A4().normalizar(ficha, b);
    else if (b.arquivo4 && typeof b.arquivo4 === "object") ficha.arquivo4 = JSON.parse(JSON.stringify(b.arquivo4));
    /* Arquivos Secretos 5 (v2.48). Sem o módulo, passa como veio. */
    if (A5()) A5().normalizar(ficha, b);
    else if (b.arquivo5 && typeof b.arquivo5 === "object") ficha.arquivo5 = JSON.parse(JSON.stringify(b.arquivo5));
    /* Arquivos Secretos 6 (v5.3). Sem o módulo, passa como veio. */
    if (A6()) A6().normalizar(ficha, b);
    else if (b.arquivo6 && typeof b.arquivo6 === "object") ficha.arquivo6 = JSON.parse(JSON.stringify(b.arquivo6));
    /* Arquivos Secretos 7 (v6.5). Sem o módulo, passa como veio. */
    if (A7()) A7().normalizar(ficha, b);
    else if (b.arquivo7 && typeof b.arquivo7 === "object") ficha.arquivo7 = JSON.parse(JSON.stringify(b.arquivo7));
    /* Arquivos Secretos 9 (v6.9). Sem o módulo, passa como veio. */
    if (A9()) A9().normalizar(ficha, b);
    else if (b.arquivo9 && typeof b.arquivo9 === "object") ficha.arquivo9 = JSON.parse(JSON.stringify(b.arquivo9));
    /* Barganha Insana (v2.41): as conjurações e as perdas pendentes. */
    if (b.barganhaInsana && typeof b.barganhaInsana === "object") ficha.barganhaInsana = normalizarBarganha(b.barganhaInsana);

    var temp = (b.temporarios && typeof b.temporarios === "object") ? b.temporarios : {};
    ["pv", "pe", "san", "defesa"].forEach(function (qual) {
      ficha.temporarios[qual] = inteiro(temp[qual], 0);
    });
    tirarTemporariosDaMissao(ficha.temporarios, b.arquivo11);
    var limiteTemp = global.RAMAOrdemInventario ? global.RAMAOrdemInventario.LIMITES.ajusteTemporario : 99;
    ficha.temporarios.capacidade = Math.max(-limiteTemp, Math.min(limiteTemp, inteiro(temp.capacidade, 0)));

    /* Evolução por Patentes: os PP que chegaram a uma patente a deixam
       conquistada — e salvar e reabrir com menos PP não rebaixa. */
    if (porPatente(ficha)) registrarPromocao(ficha);

    return ficha;
  }

  /* A ordem de exibição de cada aba — personalizada, de adição, A–Z ou
     Z–A — e a ordem personalizada das habilidades que vêm das regras
     (ids de aquisição). É apresentação: nenhuma conta lê isto. Modo
     ausente ou desconhecido é "personalizada", o comportamento de antes.

     v2.19 acrescenta, sem mudar a ordem de ficha nenhuma:
       rituais.criterios     ["circulo", "elemento"] — agrupar por um, pelos
                             dois, em qualquer prioridade, ou por nenhum
       pericias              { modo: az | maior | menor | personalizada,
                               ordem: [chaves de perícia] }
       habilidades.lugares   { idDaAquisição: idDaPasta } — a pasta em que
                             uma habilidade das regras aparece
       habilidades.ordem     { idDaPasta ou "*": ["r:…", "n:…"] } — a
                             posição dela entre as da mesa, naquela pasta */
  var ID_DE_ORGANIZACAO = /^[A-Za-z0-9_.:|#-]+$/;
  var CRITERIOS_DE_RITUAL = ["circulo", "elemento"];
  var MODOS_DE_PERICIA = ["az", "maior", "menor", "personalizada"];

  function listaDeIds(bruto, limite, filtro) {
    var vistas = {};
    return (Array.isArray(bruto) ? bruto : [])
      .map(function (id) { return String(id || "").slice(0, 160); })
      .filter(function (id) {
        if (!id || vistas[id] || !ID_DE_ORGANIZACAO.test(id)) return false;
        if (filtro && !filtro(id)) return false;
        vistas[id] = true;
        return true;
      })
      .slice(0, limite);
  }

  function normalizarOrganizacao(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var modo = function (aba) {
      var valor = b[aba] && typeof b[aba] === "object" ? b[aba].modo : "";
      return global.RAMAUtil ? global.RAMAUtil.modoDeOrdem(valor) : (valor || "personalizada");
    };
    var hab = b.habilidades && typeof b.habilidades === "object" ? b.habilidades : {};
    var rit = b.rituais && typeof b.rituais === "object" ? b.rituais : {};
    var per = b.pericias && typeof b.pericias === "object" ? b.pericias : {};

    var lugares = {};
    if (hab.lugares && typeof hab.lugares === "object" && !Array.isArray(hab.lugares)) {
      Object.keys(hab.lugares).slice(0, 500).forEach(function (id) {
        var pasta = String(hab.lugares[id] || "").slice(0, 160);
        if (ID_DE_ORGANIZACAO.test(id) && id.length <= 160 && pasta && ID_DE_ORGANIZACAO.test(pasta)) lugares[id] = pasta;
      });
    }
    var ordemHab = {};
    if (hab.ordem && typeof hab.ordem === "object" && !Array.isArray(hab.ordem)) {
      Object.keys(hab.ordem).slice(0, 200).forEach(function (conteiner) {
        if (!ID_DE_ORGANIZACAO.test(conteiner) && conteiner !== "*") return;
        var ids = listaDeIds(hab.ordem[conteiner], 500, function (id) { return /^[rn]:/.test(id); });
        if (ids.length) ordemHab[conteiner.slice(0, 160)] = ids;
      });
    }

    return {
      habilidades: { modo: modo("habilidades"), regras: listaDeIds(hab.regras, 500), lugares: lugares, ordem: ordemHab },
      rituais: {
        modo: modo("rituais"),
        criterios: listaDeIds(rit.criterios, 2, function (c) { return CRITERIOS_DE_RITUAL.indexOf(c) >= 0; }),
      },
      inventario: { modo: modo("inventario") },
      pericias: {
        modo: MODOS_DE_PERICIA.indexOf(per.modo) >= 0 ? per.modo : "az",
        ordem: listaDeIds(per.ordem, 60, function (k) { return !!C.pericia(k); }),
      },
    };
  }

  function extraValido(valor) {
    return Math.max(-LIMITE_EXTRA, Math.min(LIMITE_EXTRA, inteiro(valor, 0)));
  }

  /* v9.22.0 — campos personalizados. Até 30, cada um de um tipo:
       rolagem    { formula }                 (a sintaxe das fórmulas, com @AGI, @Luta…)
       contador   { valor, minimo?, maximo? } (sem limite quando vazio)
       recurso    { valor, maximo }           (atual e máximo, com barra)
       anotacao   { texto }
       marcador   { marcado }
     O que não vale para o tipo é descartado; nada é calculado aqui. */
  var TIPOS_DE_CAMPO = ["rolagem", "contador", "recurso", "anotacao", "marcador"];
  var MAX_CAMPOS = 30;
  function normalizarCamposPersonalizados(bruto) {
    var lista = Array.isArray(bruto) ? bruto : [];
    var vistos = {};
    function limitado(v, padrao) {
      if (v === null || v === undefined || v === "") return padrao;
      var n = inteiro(v, padrao === null ? 0 : padrao);
      return Math.max(-99999, Math.min(99999, n));
    }
    return lista.filter(function (c) { return c && typeof c === "object" && TIPOS_DE_CAMPO.indexOf(c.tipo) >= 0; }).slice(0, MAX_CAMPOS).map(function (c) {
      var id = String(c.id || "").slice(0, 60) || (global.RAMAUtil ? global.RAMAUtil.uuid() : String(Math.random()));
      if (vistos[id]) id = global.RAMAUtil ? global.RAMAUtil.uuid() : id + "-" + Math.random();
      vistos[id] = true;
      var x = { id: id, tipo: c.tipo, nome: String(c.nome || "").trim().slice(0, 60) };
      if (c.tipo === "rolagem") x.formula = String(c.formula || "").trim().slice(0, 200);
      if (c.tipo === "contador") {
        x.minimo = limitado(c.minimo, null);
        x.maximo = limitado(c.maximo, null);
        if (x.minimo !== null && x.maximo !== null && x.maximo < x.minimo) x.maximo = x.minimo;
        x.valor = limitado(c.valor, x.minimo !== null ? x.minimo : 0);
        if (x.minimo !== null) x.valor = Math.max(x.minimo, x.valor);
        if (x.maximo !== null) x.valor = Math.min(x.maximo, x.valor);
      }
      if (c.tipo === "recurso") {
        x.maximo = Math.max(0, limitado(c.maximo, 0));
        x.valor = Math.max(0, Math.min(x.maximo, limitado(c.valor, x.maximo)));
      }
      if (c.tipo === "anotacao") x.texto = String(c.texto || "").slice(0, 2000);
      if (c.tipo === "marcador") x.marcado = c.marcado === true;
      return x;
    });
  }

  function normalizarBonusExtra(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    return { defesa: extraValido(b.defesa), bloqueio: extraValido(b.bloqueio), esquiva: extraValido(b.esquiva) };
  }

  /* Só perícias do catálogo e atributos que existem. Uma perícia sem
     atributo trocado e com extra 0 não é guardada. */
  function normalizarAjustesDePericia(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var saida = {};
    Object.keys(b).forEach(function (chave) {
      if (!C.pericia(chave)) return;
      var a = b[chave];
      if (!a || typeof a !== "object") return;
      var atributo = C.ATRIBUTOS.some(function (x) { return x.chave === a.atributo; }) ? a.atributo : "";
      var extra = extraValido(a.extra);
      if (!atributo && !extra) return;
      var item = {};
      if (atributo) item.atributo = atributo;
      if (extra) item.extra = extra;
      saida[chave] = item;
    });
    return saida;
  }

  /* Grava o ajuste de uma perícia na ficha, já normalizado. `mudanca` é
     { atributo } e/ou { extra }; atributo "" restaura o padrão. */
  function definirAjusteDePericia(ficha, chave, mudanca) {
    if (!C.pericia(chave)) return false;
    var atual = Object.assign({}, (ficha.periciasAjustes || {})[chave] || {}, mudanca || {});
    var todos = Object.assign({}, ficha.periciasAjustes || {});
    todos[chave] = atual;
    ficha.periciasAjustes = normalizarAjustesDePericia(todos);
    return true;
  }

  function definirBonusExtra(ficha, qual, valor) {
    if (ESTATISTICAS_COM_EXTRA.indexOf(qual) < 0) return false;
    ficha.bonusExtra = normalizarBonusExtra(Object.assign({}, ficha.bonusExtra || {}, (function () {
      var o = {}; o[qual] = valor; return o;
    })()));
    return true;
  }

  function normalizarAfinidade(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    /* v9.8: um elemento Homebrew de Ordem também (sem efeito mecânico). */
    var elemento = ELEMENTOS_DA_AFINIDADE.indexOf(b.elemento) >= 0 || /^hbe-[a-z0-9-]{3,60}$/.test(String(b.elemento || "")) ? b.elemento : "";
    return {
      elemento: elemento,
      /* O nome do elemento Homebrew fica guardado mesmo quando a
         afinidade é trocada para outro elemento: voltar para "Outro" não
         pede para digitar tudo de novo. */
      nomeOutro: String(b.nomeOutro || "").trim().slice(0, 60),
      adiada: b.adiada === true,
    };
  }

  function normalizarPatente(bruto) {
    var b = (bruto && typeof bruto === "object") ? bruto : {};
    var limites = null;
    if (b.limites && typeof b.limites === "object") {
      limites = {};
      CATEGORIAS.forEach(function (n) {
        var v = b.limites[String(n)];
        if (v === null || v === undefined || v === "") { limites[String(n)] = null; return; }
        var num = inteiro(v, null);
        limites[String(n)] = num === null ? null : Math.max(0, Math.min(99, num));
      });
    }
    return {
      /* Ausente é ligada: é o comportamento de toda ficha gravada antes
         desta chave existir. */
      aplicar: b.aplicar !== false,
      limites: limites,
    };
  }

  var ID_SIMPLES = /^[A-Za-z0-9_.:|#-]{1,80}$/;

  function carimbo(v) {
    var t = typeof v === "string" ? v.slice(0, 40) : "";
    return /^\d{4}-\d{2}-\d{2}T/.test(t) ? t : "";
  }

  /* Uma transição por ficha: de Mundano ou Sobrevivente para uma das três
     classes de agente. O resto é descartado — nunca uma segunda. */
  function normalizarTrajetoria(bruto) {
    var lista = Array.isArray(bruto) ? bruto : [];
    var saida = [];
    lista.forEach(function (t) {
      if (saida.length || !t || typeof t !== "object") return;
      var de = String(t.de || "");
      var para = String(t.para || "");
      if (!C.classe(de) || C.ehAgente(de) || !C.ehAgente(para)) return;
      saida.push({
        id: ID_SIMPLES.test(String(t.id || "")) ? String(t.id) : "tr-" + (global.RAMAUtil ? global.RAMAUtil.uuid() : String(Date.now())),
        de: de,
        para: para,
        estagio: de === "sobrevivente" ? estagioValido(t.estagio) : 0,
        em: carimbo(t.em),
        nota: String(t.nota || "").slice(0, 200),
      });
    });
    return saida;
  }

  function normalizarSessao(bruto) {
    var b = bruto && typeof bruto === "object" ? bruto : {};
    return {
      id: ID_SIMPLES.test(String(b.id || "")) ? String(b.id) : "",
      iniciadaEm: carimbo(b.iniciadaEm),
    };
  }

  var RECURSOS_SACRIFICAVEIS = ["pv", "pe"];
  var MOTIVOS_DE_SACRIFICIO = ["danoMental", "gastoPe", "danoFisico"];

  function normalizarSacrificios(bruto) {
    var vistos = {};
    return (Array.isArray(bruto) ? bruto : []).map(function (x) {
      if (!x || typeof x !== "object") return null;
      var id = String(x.id || "");
      if (!ID_SIMPLES.test(id) || vistos[id]) return null;
      if (RECURSOS_SACRIFICAVEIS.indexOf(x.recurso) < 0) return null;
      vistos[id] = true;
      return {
        id: id,
        recurso: x.recurso,
        motivo: MOTIVOS_DE_SACRIFICIO.indexOf(x.motivo) >= 0 ? x.motivo : "",
        sessao: ID_SIMPLES.test(String(x.sessao || "")) ? String(x.sessao) : "",
        em: carimbo(x.em),
        nota: String(x.nota || "").slice(0, 120),
      };
    }).filter(Boolean).slice(0, 60);
  }

  /* =================================================================
     ARQUIVOS SECRETOS 1 — o que a ficha guarda (v2.29)
     ================================================================= */

  var RECURSOS_TEMPORARIOS = ["pv", "pe", "pd"];
  var CHAVE_DE_FONTE = /^[A-Za-z0-9_]{1,40}$/;

  function normalizarTemporariosDeCena(bruto) {
    var vistos = {};
    return (Array.isArray(bruto) ? bruto : []).map(function (x) {
      if (!x || typeof x !== "object") return null;
      var chave = String(x.chave || "");
      if (!CHAVE_DE_FONTE.test(chave) || RECURSOS_TEMPORARIOS.indexOf(x.recurso) < 0) return null;
      if (vistos[chave + "|" + x.recurso]) return null;
      vistos[chave + "|" + x.recurso] = true;
      return {
        chave: chave,
        recurso: x.recurso,
        valor: Math.max(0, Math.min(999, inteiro(x.valor, 0))),
        cena: ID_SIMPLES.test(String(x.cena || "")) ? String(x.cena) : "",
        fonte: String(x.fonte || "").slice(0, 80),
      };
    }).filter(function (x) { return x && x.valor > 0 && x.cena; }).slice(0, 12);
  }

  function normalizarRetencoes(bruto) {
    var vistos = {};
    return (Array.isArray(bruto) ? bruto : []).map(function (x) {
      if (!x || typeof x !== "object") return null;
      var id = String(x.id || "");
      if (!ID_SIMPLES.test(id) || vistos[id]) return null;
      vistos[id] = true;
      var pe = Math.max(0, Math.min(99, inteiro(x.pe, 0)));
      /* Um ritual retido de graça (Mácula) não prende PE, mas continua
         retido: o registro vale pelo ritual, não pelo número. */
      if (!x.nome && !x.ritualId) return null;
      return {
        id: id,
        ritualId: ID_SIMPLES.test(String(x.ritualId || "")) ? String(x.ritualId) : "",
        nome: String(x.nome || "").slice(0, 120),
        versao: String(x.versao || "").slice(0, 40),
        pe: pe,
        circulo: Math.max(0, Math.min(4, inteiro(x.circulo, 0))),
        recurso: x.recurso === "pd" ? "pd" : "pe",
        negativo: x.negativo === true,
        cena: ID_SIMPLES.test(String(x.cena || "")) ? String(x.cena) : "",
        desde: carimbo(x.desde),
      };
    }).filter(Boolean).slice(0, 30);
  }

  function normalizarMaldicoesMemorizadas(bruto) {
    var vistos = {};
    var ELEMENTOS = ["sangue", "morte", "conhecimento", "energia", "medo"];
    return (Array.isArray(bruto) ? bruto : []).map(function (x) {
      if (!x || typeof x !== "object") return null;
      var id = String(x.id || "");
      var nome = String(x.nome || "").trim().slice(0, 80);
      if (!ID_SIMPLES.test(id) || vistos[id] || !nome) return null;
      vistos[id] = true;
      var saida = {
        id: id,
        catalogoId: /^[a-z0-9.-]{1,80}$/.test(String(x.catalogoId || "")) ? String(x.catalogoId) : "",
        nome: nome,
        resumo: String(x.resumo || "").slice(0, 300),
        em: carimbo(x.em),
      };
      if (ELEMENTOS.indexOf(x.elemento) >= 0) saida.elemento = x.elemento;
      if (x.referencia && typeof x.referencia === "object" && /^[A-Z0-9]{2,6}$/.test(String(x.referencia.fonte || ""))) {
        saida.referencia = { fonte: String(x.referencia.fonte), pagina: Math.max(0, Math.min(999, inteiro(x.referencia.pagina, 0))) };
      }
      return saida;
    }).filter(Boolean).slice(0, 30);
  }

  var CONTADORES = ["rubra"];

  function normalizarContadores(bruto) {
    var b = bruto && typeof bruto === "object" && !Array.isArray(bruto) ? bruto : {};
    var saida = {};
    CONTADORES.forEach(function (k) {
      var n = Math.max(0, Math.min(999, inteiro(b[k], 0)));
      if (n) saida[k] = n;
    });
    return saida;
  }

  function cenaDe(ficha) {
    return (ficha && ficha.condicoes && ficha.condicoes.cena && ficha.condicoes.cena.id) || "inicial";
  }

  /* Os pontos temporários desta cena, por recurso. */
  function temporariosDaCena(ficha, recurso) {
    var cena = cenaDe(ficha);
    return (Array.isArray(ficha && ficha.temporariosDeCena) ? ficha.temporariosDeCena : []).filter(function (x) {
      return x && x.recurso === recurso && x.cena === cena && x.valor > 0;
    });
  }

  /* Reter Ritual (regra opcional, AS1 p. 58-59). Com a regra desligada
     as retenções ficam guardadas, sem tirar nada do máximo. */
  function retencoesValendo(ficha) {
    var OPC = global.RAMAOrdemOpcionais;
    if (!OPC || !OPC.ligada(ficha, "reterRitual")) return [];
    return (Array.isArray(ficha && ficha.retencoes) ? ficha.retencoes : []).filter(Boolean);
  }

  function peRetidos(ficha) {
    return retencoesValendo(ficha).reduce(function (t, x) { return t + x.pe; }, 0);
  }

  /* Machucado: metade dos PV ou menos (OPRPG p. 82). */
  function A2() { return global.RAMAOrdemArquivo2 || null; }
  function A3() { return global.RAMAOrdemArquivo3 || null; }
  function A4() { return global.RAMAOrdemArquivo4 || null; }
  function A5() { return global.RAMAOrdemArquivo5 || null; }
  function A6() { return global.RAMAOrdemArquivo6 || null; }
  function A7() { return global.RAMAOrdemArquivo7 || null; }
  function A9() { return global.RAMAOrdemArquivo9 || null; }
  var ID_COURACA = "as3.amaldicoado.armadura-dos-couracas";

  /* Forma suprema ativa (AS2 p. 97). */
  function formaAtivaDe(ficha) { return !!(A2() && A2().formaAtiva(ficha)); }

  function machucado(ficha) {
    var maximo = pontosDeVida(ficha).total;
    var atual = recursoAtual(ficha, "pv", maximo);
    return maximo > 0 && atual <= Math.floor(maximo / 2);
  }

  /* Rituais e poderes paranormais de Sangue que a ficha possui
     (Transtornado Arrependido, AS1 p. 43). Aprender Ritual não conta
     como poder aqui — o ritual que ele ensina já conta, e contar os dois
     seria contar o mesmo ritual duas vezes. A segunda escolha de um
     poder pela afinidade também não é outro poder. */
  function quantosDeSangue(ficha, inventario) {
    var est = estadoDe(ficha, inventario);
    if (!est) return { rituais: 0, poderes: 0, total: 0 };
    var vistos = {};
    var rituais = ((est.rituais && est.rituais.aprendizados) || []).filter(function (a) {
      if (!a || a.substituidoEm || !a.ritualId || vistos[a.ritualId]) return false;
      if (!Array.isArray(a.elementos) || a.elementos.indexOf("sangue") < 0) return false;
      vistos[a.ritualId] = true;
      return true;
    }).length;
    var poderes = (est.adquiridos || []).filter(function (a) {
      return a && a.valido !== false && a.tipo === "paranormal" && a.elemento === "sangue" && !a.afinidade && a.chave !== "aprenderRitual";
    }).length;
    return { rituais: rituais, poderes: poderes, total: rituais + poderes };
  }

  /* O estado dos poderes de origem, por origem. Só campos conhecidos,
     cada um no tipo e na faixa certos: é daqui que saem PE, Sanidade e
     números da sorte. O de uma origem que a ficha não tem mais fica
     guardado — volta se a origem voltar. */
  var CAMPOS_DE_ESTADO = {
    amigoDosAnimais: { companheiroPerdido: "bool" },
    astronauta: { cena: "id", usos: "int" },
    chefDoOutroLado: { refeicoes: "int", partes: "lista" },
    colegial: { amigoPerdido: "bool" },
    feridoPorRitual: { cena: "id" },
    inventorParanormal: { ativacoes: "int", enguicado: "bool" },
    jovemMistico: { numeros: "numeros", adicionar: "bool", cena: "id" },
    profetizado: { peTemporarios: "int", cena: "id" },
    revoltado: { semAliados: "bool" },
    /* v9.15: Fraternidade Gaudéria — o uso da rodada e o agressor. */
    gauderioAbutre: { usoAberto: "bool", liberado: "bool", agressor: "texto", cena: "id" },
  };

  function normalizarEstadoDasOrigens(bruto) {
    var b = bruto && typeof bruto === "object" && !Array.isArray(bruto) ? bruto : {};
    var saida = {};
    Object.keys(CAMPOS_DE_ESTADO).forEach(function (org) {
      var e = b[org] && typeof b[org] === "object" ? b[org] : null;
      if (!e) return;
      var campos = CAMPOS_DE_ESTADO[org];
      var n = {};
      Object.keys(campos).forEach(function (k) {
        var v = e[k];
        var tipo = campos[k];
        if (tipo === "bool") n[k] = v === true;
        else if (tipo === "int") n[k] = Math.max(0, Math.min(999, inteiro(v, 0)));
        else if (tipo === "id") n[k] = ID_SIMPLES.test(String(v || "")) ? String(v) : "";
        else if (tipo === "texto") n[k] = String(v === undefined || v === null ? "" : v).trim().slice(0, 80);
        else if (tipo === "lista") n[k] = (Array.isArray(v) ? v : []).map(function (x) { return String(x || "").trim().slice(0, 60); }).filter(Boolean).slice(0, 60);
        else if (tipo === "numeros") {
          n[k] = (Array.isArray(v) ? v : []).map(function (x) { return inteiro(x, 0); })
            .filter(function (x, i, l) { return x >= 1 && x <= 6 && l.indexOf(x) === i; }).slice(0, 6);
        }
      });
      saida[org] = n;
    });
    return saida;
  }

  /* Um campo do estado de uma origem, ligado ou não. Ao contrário de
     estadoDaOrigem, vale também para o poder recebido por Flashback. */
  function estadoLigado(ficha, chave, campo) {
    var e = ficha && ficha.estadoDasOrigens && ficha.estadoDasOrigens[chave];
    return !!(e && e[campo] === true);
  }

  function estadoDaOrigem(ficha, chave) {
    var e = ficha && ficha.estadoDasOrigens && ficha.estadoDasOrigens[chave];
    return e && ficha.origem === chave ? e : null;
  }

  /* As especialidades de Profissão que a ficha tem: a da origem e as
     anotadas à mão. Ser treinado em Profissão vale para ESTAS — a
     ficha não dá todas as especialidades por ter a perícia. */
  function especialidadesDeProfissao(ficha) {
    var org = C.origem(ficha && ficha.origem);
    var lista = [];
    if (org && org.especialidades && org.especialidades.profissao) {
      lista.push({ nome: org.especialidades.profissao, fonte: "Origem: " + org.nome });
    }
    (ficha && Array.isArray(ficha.especialidades) ? ficha.especialidades : []).forEach(function (x) {
      if (!lista.some(function (y) { return String(y.nome).toLowerCase() === String(x).toLowerCase(); })) lista.push({ nome: x, fonte: "Anotada na ficha" });
    });
    return lista;
  }

  function chaveConhecida(valor, lista) {
    var v = String(valor === undefined || valor === null ? "" : valor);
    var achou = lista.filter(function (x) { return x.chave === v; })[0];
    return achou ? achou.chave : "";
  }

  global.RAMAOrdemRegras = {
    itemEmUso: itemEmUso,
    normalizar: normalizar,
    normalizarCamposPersonalizados: normalizarCamposPersonalizados,
    gradeLigada: gradeLigada,
    TIPOS_DE_CAMPO: TIPOS_DE_CAMPO,
    acoplamentoDe: acoplamentoDe,
    metadeAcoplada: metadeAcoplada,
    formaAtivaDe: formaAtivaDe,
    peRetidos: peRetidos,
    retencoesValendo: retencoesValendo,
    temporariosDaCena: temporariosDaCena,
    quantosDeSangue: quantosDeSangue,
    machucado: machucado,
    dtAprimoradaDe: dtAprimoradaDe,
    cenaDe: cenaDe,
    fichaVazia: fichaVazia,
    normalizarImportacao: normalizarImportacao,
    minimoDoMarco: minimoDoMarco,

    trilho: trilho,
    faseDe: faseDe,
    rotuloDeProgressao: rotuloDeProgressao,
    estagioValido: estagioValido,
    ESTAGIO_MAXIMO: ESTAGIO_MAXIMO,
    normalizarTrajetoria: normalizarTrajetoria,
    normalizarSacrificios: normalizarSacrificios,
    normalizarEstadoDasOrigens: normalizarEstadoDasOrigens,
    estadoDaOrigem: estadoDaOrigem,
    especialidadesDeProfissao: especialidadesDeProfissao,
    exposicao: exposicao,
    separaNivelENex: separaNivelENex,
    nexValido: nexValido,

    estado: estadoDe,
    modificadores: modificadores,

    atributo: atributo,
    atributoSemSacrificio: atributoSemSacrificio,
    atributoDaDt: atributoDaDt,
    atributoBase: atributoBase,
    composicaoDoAtributo: composicaoDoAtributo,

    pontosDeVida: pontosDeVida,
    pontosDeEsforco: pontosDeEsforco,
    sanidade: sanidade,
    determinacao: determinacao,
    usaDeterminacao: usaDeterminacao,
    porPatente: porPatente,
    regraDePatentesLigada: regraDePatentesLigada,
    patenteDeProgressao: patenteDeProgressao,
    registrarPromocao: registrarPromocao,
    REGRA_DETERMINACAO: REGRA_DETERMINACAO,
    maximosDosRecursos: maximosDosRecursos,
    limiteDeEsforco: limiteDeEsforco,
    defesa: defesa,
    bloqueio: bloqueio,
    esquiva: esquiva,
    bonusExtra: bonusExtra,
    ESTATISTICAS_COM_EXTRA: ESTATISTICAS_COM_EXTRA,
    LIMITE_EXTRA: LIMITE_EXTRA,
    deslocamento: deslocamento,
    capacidade: capacidade,
    ocupacaoDoInventario: ocupacaoDoInventario,
    itensEfetivos: itensEfetivos,
    protecaoEmUso: protecaoEmUso,
    estadoDaProtecao: estadoDaProtecao,
    tipoDeProtecao: tipoDeProtecao,
    defesaDaProtecao: defesaDaProtecao,
    ajustesDoItem: ajustesDoItem,
    armaEfetiva: armaEfetiva,
    criticoDosPoderes: criticoDosPoderes,
    alvosDeVinculo: alvosDeVinculo,
    rolarConta: rolarConta,
    municoesVinculadas: municoesVinculadas,
    textoDasRolagens: textoDasRolagens,
    bonusDeAtributo: bonusDeAtributo,
    rolagensDaConta: rolagensDaConta,
    periciaDaArma: periciaDaArma,
    proficienciaDaArma: proficienciaDaArma,
    patente: patente,
    regraDePatente: regraDePatente,
    definirRegraDePatente: definirRegraDePatente,
    limitesDaTabela: limitesDaTabela,
    usoPorCategoria: usoPorCategoria,
    rituais: rituais,
    resistencias: resistencias,
    proficiencias: proficiencias,
    proficienciasParaEditar: proficienciasParaEditar,
    definirProficiencia: definirProficiencia,
    temProficiencia: temProficiencia,
    ajusteDeResistencia: ajusteDeResistencia,
    definirAjusteDeResistencia: definirAjusteDeResistencia,
    situacaoDoAjusteDeResistencia: situacaoDoAjusteDeResistencia,
    restaurarProficiencia: restaurarProficiencia,
    MAX_PROFICIENCIAS_MANUAIS: MAX_PROFICIENCIAS_MANUAIS,

    grauDaPericia: grauDaPericia,
    grauPermanente: grauPermanente,
    ATRIBUTO_MAXIMO: ATRIBUTO_MAXIMO,
    normalizarCriacao: normalizarCriacao,
    grauBaseDaPericia: grauBaseDaPericia,
    fontesDoGrau: fontesDoGrau,
    bonusDePericia: bonusDePericia,
    ajusteDePericia: ajusteDePericia,
    definirAjusteDePericia: definirAjusteDePericia,
    definirBonusExtra: definirBonusExtra,
    atributoPadraoDaPericia: atributoPadraoDaPericia,
    atributoDaPericia: atributoDaPericia,
    dadoDePericia: dadoDePericia,
    dadosDoTeste: dadosDoTeste,
    expressaoDosDados: expressaoDosDados,
    expressaoComDados: expressaoComDados,
    limiteDeDadosLigado: limiteDeDadosLigado,
    LIMITE_DE_DADOS: LIMITE_DE_DADOS,
    dadoDeAtributo: dadoDeAtributo,
    aumentarDados: aumentarDados,

    criarAjuste: criarAjuste,
    /* Regras da mesa (operações sobre valores calculados). */
    definirRegrasDaCampanha: definirRegrasDaCampanha,
    contextoDaMesa: contextoDaMesa,
    operacoesDaCampanha: operacoesDaCampanha,
    aplicarMesa: aplicarMesa,
    aplicarMesaNumero: aplicarMesaNumero,
    alvosComMesa: alvosComMesa,
    rotuloDoAlvo: rotuloDoAlvo,
    contaDoAlvo: contaDoAlvo,
    previaDoAlvo: previaDoAlvo,
    temMesa: temMesa,
    recursoAtual: recursoAtual,
    aparar: aparar,
    ciclo: ciclo,
    emCiclo: emCiclo,
    ID_BARGANHA: ID_BARGANHA,
    normalizarBarganha: normalizarBarganha,
    barganhaInsana: barganhaInsana,
    registrarBarganha: registrarBarganha,
    sortearBarganha: sortearBarganha,
    resolverBarganha: resolverBarganha,
    ignorarBarganha: ignorarBarganha,
    perdaDaBarganha: perdaDaBarganha,
    conjuracoesDaBarganha: conjuracoesDaBarganha,

    calcular: calcular,
    resumoDeRecursos: resumoDeRecursos,

    normalizarOrganizacao: normalizarOrganizacao,
    CRITERIOS_DE_RITUAL: CRITERIOS_DE_RITUAL,
    MODOS_DE_PERICIA: MODOS_DE_PERICIA,
  };
})(typeof window !== "undefined" ? window : globalThis);
