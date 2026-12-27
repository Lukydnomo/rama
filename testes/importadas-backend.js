/* =====================================================================
   R.A.M.A. — testes do backend: a leitura do CRIS não existe mais
   ---------------------------------------------------------------------
   A ação `ler_ficha_cris` saiu com o importador: mesmo pedida por uma
   página antiga, ela responde que não existe e nada sai para a rede. As
   fichas que o importador criou continuam gravando e voltando inteiras.
   Dados fictícios (testes/fixtures/importadas). Chamado por
   executar-backend.js.
   ===================================================================== */

import { FICHAS_IMPORTADAS, lerFichaImportada } from "./fichas-importadas.js";

export async function testarImportadasBackend({ t, preparar, novaConta, comoFn }) {
  const havia = globalThis.UrlFetchApp;
  let consultas = 0;
  globalThis.UrlFetchApp = { fetch() { consultas++; throw new Error("nenhuma consulta externa é esperada"); } };
  try {
    t.grupo("CRIS · a ação de leitura não existe mais");
    preparar();
    const dona = comoFn(novaConta("importadas-dona"));
    const link = "https://crisordemparanormal.com/agente/FichaDeProvaCombatente";
    t.igual("ler_ficha_cris: acao_desconhecida", dona({ acao: "ler_ficha_cris", url: link }).erro, "acao_desconhecida");
    t.igual("  dentro de um lote também não existe", JSON.stringify(dona({ acao: "lote", pedidos: [{ acao: "ler_ficha_cris", url: link }] })).indexOf("retrato"), -1);
    t.igual("  e nada foi consultado fora", consultas, 0);
    t.ok("  o servidor não tem mais a função das rotas do CRIS", typeof globalThis.rotasDoCris === "undefined" && typeof globalThis.RamaCrisCore === "undefined");

    t.grupo("Fichas importadas do CRIS · gravar, editar e ler de volta");
    for (const nome of FICHAS_IMPORTADAS) {
      const { ficha } = await lerFichaImportada(nome);
      const criada = dona({ acao: "criar_personagem", dados: ficha });
      const lida = criada.ok ? dona({ acao: "ler_personagem", personagemId: criada.dados.id }) : criada;
      const d = lida.ok ? lida.dados.dados || lida.dados.ficha || lida.dados : {};
      const guardou = (x) => JSON.stringify([x.ordem.importacao, x.ordem.ajustes, x.ordem.extras, x.ordem.escolhas, x.inventario.itens.map((i) => i.ordem), x.rituais, x.retratos]);
      t.ok(nome + ": importação, ajustes, itens, rituais e retratos voltam iguais", !!d.ordem && guardou(d) === guardou(ficha), JSON.stringify(lida).slice(0, 200));
      if (!d.ordem) continue;
      d.ordem.recursos.pv = 3;
      const gravada = dona({ acao: "salvar_personagem", personagemId: criada.dados.id, dados: d, rev: lida.dados.rev });
      const relida = dona({ acao: "ler_personagem", personagemId: criada.dados.id });
      const e = relida.ok ? relida.dados.dados || relida.dados.ficha || relida.dados : {};
      t.ok("  depois de salvar uma edição, também", gravada.ok && e.ordem.recursos.pv === 3 && guardou(e) === guardou(ficha), JSON.stringify(gravada).slice(0, 200));
    }
    t.igual("nenhuma consulta externa no caminho", consultas, 0);
  } finally {
    if (havia === undefined) delete globalThis.UrlFetchApp; else globalThis.UrlFetchApp = havia;
  }
}
