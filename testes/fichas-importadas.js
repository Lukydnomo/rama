/* =====================================================================
   R.A.M.A. — fichas de prova importadas do CRIS
   ---------------------------------------------------------------------
   O importador do CRIS não existe mais, mas as fichas que ele criou
   continuam nas contas. testes/fixtures/importadas guarda fichas JÁ
   CONVERTIDAS (com nomes, links e identificadores fictícios), do jeito
   que ficam na planilha, e os valores que a ficha calculava quando o
   importador ainda existia:

     combatente-marco          só o retrato: tudo é histórico importado
     combatente-favorita       com A Favorita escolhida e retratos
     combatente-reconstruida   todas as etapas refeitas e um poder extra
     combatente-parcial        uma etapa refeita, uma vazia, o resto não
     combatente-dividida       uma aquisição dividida em duas partes
     combatente-nivel          Nível & Experiência, marco por nível
     sobrevivente              marco por estágio
     ocultista-marco           19 rituais e ajustes com motivo
     ocultista-composta        escolhas dentro de escolhas, 3 rituais numa
                               concessão e um extra incompleto
     especialista              perícias e equipamento variados
     especialista-homebrew     item, poder e ritual próprios

   Este módulo só lê e mede: quem confere é executar-fichas-importadas.js.
   ===================================================================== */

const PASTA = new URL("./fixtures/importadas/", import.meta.url);

export const FICHAS_IMPORTADAS = [
  "combatente-marco", "combatente-favorita", "combatente-reconstruida", "combatente-parcial",
  "combatente-dividida", "combatente-nivel", "sobrevivente", "ocultista-marco",
  "ocultista-composta", "especialista", "especialista-homebrew",
];

/* { ficha, valores } de um caso, sempre uma cópia nova. */
export async function lerFichaImportada(nome) {
  return JSON.parse(await Deno.readTextFile(new URL(nome + ".json", PASTA)));
}

/* Tudo o que a ficha mostra e que a importação influencia, sem ids (eles
   mudam numa reimportação). `g` é o escopo com o motor carregado. */
export function valoresDa(g, f) {
  const R = g.RAMAOrdemRegras, E = g.RAMAOrdemProgressao, C = g.RAMAOrdemCatalogo;
  const o = f.ordem, inv = f.inventario;
  const contas = R.calcular(o, inv);
  const est = E.estado(o, { inventario: inv, rituais: f.rituais.itens });
  const total = (x) => (x && x.total !== undefined ? x.total : null);
  const uso = R.usoPorCategoria(o, inv);
  const categorias = Object.values(uso.categorias).flatMap((c) => c.itens).concat(uso.acimaDeIV);
  const espacos = R.ocupacaoDoInventario(o, inv).itens;
  return {
    identidade: [o.classe, o.origem, o.trilha || "", o.nex, o.nivel === undefined ? null : o.nivel, o.estagio === undefined ? null : o.estagio],
    atributos: C.ATRIBUTOS.map((a) => [a.chave, o.atributos[a.chave], R.atributo(o, a.chave)]),
    atuais: ["pv", "pe", "san", "pd"].map((k) => (o.recursos[k] === undefined ? null : o.recursos[k])),
    maximos: ["pv", "pe", "san", "pd", "defesa", "bloqueio", "esquiva"].map((k) => [k, total(contas[k])]),
    pericias: C.PERICIAS.map((p) => [p.chave, R.grauDaPericia(o, p.chave), R.bonusDePericia(o, p.chave, inv).total]),
    ajustes: (o.ajustes || []).map((a) => [a.alvo, a.valor, a.motivo]),
    bonusExtra: o.bonusExtra || null,
    itens: inv.itens.map((i) => {
      const x = { nome: i.nome, tipo: i.tipo, categoria: (categorias.find((c) => c.id === i.id) || {}).efetiva, espacos: (espacos.find((e) => e.id === i.id) || {}).total };
      if (i.tipo === "arma") {
        const a = R.armaEfetiva(o, inv, i, f.pericias);
        Object.assign(x, { dano: a.dano, extra: total(a.extra), margem: a.margem, multiplicador: a.multiplicador });
      }
      if (i.ordem && i.ordem.ajustesImportados) x.ajustesImportados = i.ordem.ajustesImportados;
      if (i.ordem && i.ordem.equipadoNaOrigem !== undefined) x.equipadoNaOrigem = i.ordem.equipadoNaOrigem;
      return x;
    }),
    rituais: f.rituais.itens.map((r) => [r.nome, r.elemento, r.circulo, r.ordem ? r.ordem.custo : null, !!((est.rituais.porRitual || {})[r.id] || {}).importado]),
    aquisicoes: o.importacao.aquisicoes.map((a) => [a.nome, a.chave, a.representacao, a.vaga || ""]),
    extras: est.extras.map((x) => [x.extra.chave || x.extra.tipo, x.vale]),
    adquiridos: est.adquiridos.filter((a) => a.valido).map((a) => a.chave).sort(),
    pendencias: est.pendencias.map((p) => p.id).sort(),
    historico: est.historicoImportado.length,
    etapas: E.etapasDoHistorico(o, { inventario: inv, rituais: f.rituais.itens }).map((e) => [e.id, e.situacao]),
    marco: R.minimoDoMarco(o),
    fonte: o.importacao.fonte,
  };
}
