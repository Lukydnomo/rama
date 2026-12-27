/* =====================================================================
   R.A.M.A. — testes na linha de comando
   ---------------------------------------------------------------------
   Roda os mesmos casos de testes/casos.js fora do navegador, para dar
   para conferir o motor de dados sem abrir uma aba.

       deno run --allow-read testes/executar.js

   Os módulos do sistema são scripts clássicos que se penduram em
   `window`. Aqui `window` é o próprio escopo global, e o `document`
   existe só o suficiente para o util.js descobrir a raiz do site — que
   fora do navegador não serve para nada mesmo.
   ===================================================================== */

const ARQUIVOS = [
  "js/config.js",
  "js/util.js", "js/sistemas.js",
  "js/dados.js",
  "js/habilidades.js",
  "js/ordem/catalogo.js",
  "js/ordem/pericias-usos.js",
  "js/ordem/poderes.js",
  "js/ordem/opcionais.js",
  "js/ordem/efeitos.js",
  "js/ordem/condicoes.js",
  "js/ordem/consumo.js",
  "js/ordem/inventario.js",
  "js/ordem/personalizacao.js",
  "js/ordem/aprendizado.js",
  "js/ordem/progressao.js",
  "js/ordem/ramificacao.js",
  "js/ordem/biblioteca.js",
  "js/ordem/grade.js",
  "js/ordem/companheiro.js",
  "js/ordem/mesa-regras.js", "js/ordem/regras.js",
  "js/ordem/itens-dados.js",
  "js/ordem/itens.js",
  "js/ordem/rituais-dados.js",
  "js/ordem/rituais.js",
  "js/ordem/maldicoes.js",
  "js/ordem/arquivo2.js",
  "js/ordem/arquivo3.js",
  "js/ordem/arquivo4.js",
  "js/ordem/arquivo5.js",
  "js/ordem/arquivo6.js", "js/ordem/arquivo7.js", "js/ordem/arquivo9.js",
  "js/ordem/hacking.js",
  "js/ordem/perigos.js",
  "js/ordem/hexatombe.js",
  "js/criaturas.js",
  "js/temas-dados.js",
  "js/oblivio/catalogo.js",
  "js/oblivio/ameacas-dados.js",
  "js/oblivio/buraco-dados.js",
  "js/oblivio/regras.js",
  "js/vampiro/catalogo.js",
  "js/vampiro/disciplinas-dados.js",
  "js/vampiro/antagonistas-dados.js",
  "js/vampiro/dados.js",
  "js/vampiro/regras.js",
  "js/vampiro/poderes.js",
  "js/vampiro/cronica.js",
  "js/ordem2/catalogo.js", "js/ordem2/gamma.js",
  "js/ordem2/regras.js",
  "js/ordem2/motor.js",
  "js/ordem2/mesa.js",
  "js/hda/catalogo.js", "js/hda/acoes.js", "js/hda/proezas.js", "js/hda/bestiario.js", "js/hda/motor.js", "js/hda/regras.js", "js/hda/mesa.js",
  "js/tema-modelo.js",
  "js/testes-universais.js", "js/ficha.js",
  "js/organizar.js",
  "js/campanha-painel.js",
  "js/validacao.js",
  "js/sync.js",
  "js/versao.js",
  "testes/casos.js",
];

/* ---------- ambiente mínimo ---------- */

globalThis.window = globalThis;
globalThis.document = {
  currentScript: null,
  createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }),
};
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };

/* ---------- carga ---------- */

/* URL em vez de caminho de texto: o repositório pode estar numa pasta
   com espaco ou acento, e a URL cuida disso sozinha. */
for (const caminho of ARQUIVOS) {
  const codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url));
  try {
    (0, eval)(codigo);
  } catch (e) {
    console.error(`Falhou ao carregar ${caminho}: ${e.message}`);
    Deno.exit(1);
  }
}

/* ---------- coletor ---------- */

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";

let passaram = 0;
let falharam = 0;
const falhas = [];

const t = {
  grupo(titulo) {
    console.log(`\n${FORTE}${titulo}${FIM}`);
  },
  ok(nome, condicao, detalhe) {
    if (condicao) {
      passaram++;
      console.log(`  ${VERDE}ok${FIM}   ${nome}`);
    } else {
      falharam++;
      falhas.push(nome);
      console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`);
    }
  },
  igual(nome, obtido, esperado) {
    const igual = Object.is(obtido, esperado);
    t.ok(nome, igual, igual ? "" : `obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`);
  },
  iguais(nome, obtido, esperado) {
    const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
    t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`);
  },
};

/* ---------- execução ---------- */

console.log(`${FORTE}R.A.M.A. — testes${FIM}`);

try {
  globalThis.RAMACasos(t);
} catch (e) {
  falharam++;
  console.error(`\n${VERMELHO}Os testes pararam com uma exceção:${FIM} ${e.message}`);
  console.error(e.stack);
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);

if (falhas.length) {
  console.log(`\n${VERMELHO}Falhou:${FIM}`);
  falhas.forEach((f) => console.log(`  · ${f}`));
}

Deno.exit(falharam ? 1 : 0);
