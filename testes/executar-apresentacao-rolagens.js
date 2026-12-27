/* =====================================================================
   R.A.M.A. — testes: a apresentação e o transporte das rolagens
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-apresentacao-rolagens.js

   O que o motor entrega por execução (sem mudar sorteio nem conta), a
   ida e volta produção → registro → leitura, registros antigos, a
   proteção de tamanho, a fila que não trava e a leitura que o cartão e
   o histórico fazem. O que depende de tela (corte, pilha, tempo, foco)
   é conferido no navegador — docs/INTERFACE.md, "Resultado de rolagem".
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.location = globalThis.location || { search: "" };
globalThis.addEventListener = globalThis.addEventListener || (() => {});
for (const c of ["js/config.js", "js/util.js", "js/dados.js", "js/historico.js", "js/paginas/ficha-rolagens.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const { RAMADados: D, RAMAHistorico: H, RAMARolagens: R } = globalThis;
const fio = (x) => JSON.parse(JSON.stringify(x));

let sorteios = 0;
function rolar(formula, faces) {
  let i = 0;
  sorteios = 0;
  D.usarSorteio((n) => { sorteios++; return Math.min(faces[i++ % faces.length], n); });
  try { return D.formula({ nome: "Teste", formula, contagem: "soma" }); } finally { D.restaurarSorteio(); }
}
/* O caso real do pedido: 7, 15, 11, 9, 18, 15. */
const CASO = [1, 2, 2, 3, 5, 5, 5, 1, 3, 4, 4, 2, 3, 3, 3, 1, 6, 6, 6, 2, 6, 5, 4, 1];
const recebe = (r, o) => H.paraExibir(fio(H.dadosDe(r, o)), r.tipo);

t.grupo("O motor entrega cada execução");
const caso = rolar("6#4d6d1", CASO);
{
  t.iguais("6#4d6d1: os seis valores, na ordem", caso.repeticoes, [7, 15, 11, 9, 18, 15]);
  t.iguais("  um sorteio por dado, nem mais nem menos", sorteios, 24);
  t.iguais("  a primeira execução com os próprios dados", caso.rodadas[0], { valor: 7, dados: [{ texto: "4d6d1", rolagens: [1, 2, 2, 3], marcas: ["descartado", "", "", ""] }] });
  t.iguais("  as faces continuam na ordem do sorteio", caso.rolagens, CASO);
  t.ok("simples não carrega nada a mais", rolar("2d20k1", [6, 15]).rodadas === undefined && rolar("4d6d1", [1, 2, 3, 4]).rodadas === undefined);
  t.iguais("cada execução guarda o próprio resultado", rolar("3#1d20 >= 15", [12, 15, 20]).rodadas.map((x) => x.sucesso), [false, true, true]);
  t.iguais("explosão e Fate marcados na execução", [rolar("2#1d6!", [6, 2, 3]).rodadas[0].dados[0].marcas, rolar("2#4dF", [1, 2, 3, 3]).rodadas[0].dados[0].fate], [["", "explosao"], true]);
  const muitas = rolar("100d6+100d8+100d10", [1, 2, 3]);
  t.iguais("mais de 200 faces: as rodadas têm todas", [muitas.rolagens.length, muitas.rodadas[0].dados.map((d) => d.rolagens.length)], [200, [100, 100, 100]]);
}

t.grupo("Ida e volta: quem recebe vê o que quem rolou viu");
{
  const v = recebe(caso);
  t.iguais("os seis resultados, não a soma", R.repeticoesDe(v).map((x) => x.valor), [7, 15, 11, 9, 18, 15]);
  t.iguais("  faces e descartados de cada um", v.rodadas, caso.rodadas);
  t.ok("  a linha do histórico não anuncia 75", !/75/.test(caso.totalTexto) && R.repeticoesDe(v).length === 6);
  const c = recebe(rolar("1d20 >= 15", [12]));
  t.iguais("comparação: número e falha", R.vereditoDe(c), { texto: "12", sucesso: false });
  const f = recebe(rolar("4dF", [1, 2, 3, 3]));
  t.iguais("Fate: os símbolos", R.textoDasFaces(f.rolagens, f.marcas, f.fate), "−, 0, +, +");
  const vinte = rolar("20#4d6d1", [1, 5, 3, 6, 2]);
  t.iguais("20 × 4 dados: nenhuma marca se perde (antes paravam em 60)", recebe(vinte).marcas, vinte.marcas);
  t.iguais("vinte resultados inteiros (antes o texto parava em 200 letras)", R.repeticoesDe(recebe(rolar("20#100d20+1000", [20]))).map((x) => x.valor), Array(20).fill(3000));
  t.iguais("Fome, explosão e crítico atravessam; marca estranha não", recebe({ rolagens: [1, 2, 3, 4], marcas: ["fome", "explosao", "critico", "<b>"] }).marcas, ["fome", "explosao", "critico", ""]);
  t.ok("as notas do cartão não são enviadas", !JSON.stringify(H.dadosDe(Object.assign({}, caso), { notas: ["segredo"] })).includes("segredo"));
}

t.grupo("Registros antigos");
{
  const antigo = { expressao: "6#4d6d1", rolagens: CASO, natural: null, total: 75, selecao: null, critico: false, totalTexto: caso.totalTexto, parcelas: caso.parcelas };
  const v = H.paraExibir(antigo, "soma");
  t.iguais("repetida antiga: valores pelas parcelas numeradas", R.repeticoesDe(v).map((x) => x.valor), [7, 15, 11, 9, 18, 15]);
  t.ok("  com a conta escrita e sem inventar faces por execução", R.repeticoesDe(v)[0].detalhe.startsWith("4d6d1") && R.repeticoesDe(v)[0].dados === null);
  const cmp = rolar("3#1d20 >= 15", [12, 15, 20]);
  t.iguais("  sucesso e falha pela conta de cada uma", R.repeticoesDe({ parcelas: cmp.parcelas }).map((x) => x.sucesso), [false, true, true]);
  t.iguais("comparação antiga: só o texto basta", R.vereditoDe({ totalTexto: "12 · falha" }), { texto: "12", sucesso: false });
  t.ok("registro vazio, nulo ou de outro formato não quebra", [null, undefined, {}, [], { parcelas: "x", rolagens: 3, rodadas: {}, repeticoes: "a" }].every((x) => { const y = H.paraExibir(x, "x"); return R.repeticoesDe(y) === null && R.vereditoDe(y) === null && Array.isArray(y.rolagens); }));
  const o2 = H.paraExibir({ expressao: "d4+d4", rolagens: [2, 1], natural: null, total: 5, selecao: null, parcelas: [], critico: false, servidor: true }, "ordem2");
  t.iguais("Ordem II, cicatrizante de antes, sem a parcela do bônus: total e dados como ficaram, e nenhuma parcela inventada", [o2.total, o2.rolagens, o2.parcelas.length], [5, [2, 1], 0]);
  const mot = H.paraExibir({ expressao: "d4+d4+2", rolagens: [1, 2], natural: null, total: 5, selecao: null, parcelas: [{ rotulo: "Curandeiro", valor: 2 }], critico: false, servidor: true }, "ordem2");
  t.iguais("  e o Motivar de antes, só com “Curandeiro”", [mot.total, mot.parcelas.map((x) => [x.rotulo, x.valor])], [5, [["Curandeiro", 2]]]);
  t.ok("parcelas comuns não viram repetição", R.repeticoesDe({ parcelas: [{ rotulo: "Dado", valor: 3 }, { rotulo: "Bônus", valor: 2 }] }) === null);
}

t.grupo("Tamanho");
{
  const gigante = rolar("20#100d1000+100d1000+100d1000+100d1000+100d1000+100d1000", [999, 1000, 512]);
  const d = H.dadosDe(gigante);
  t.ok("a maior rolagem cabe na célula da planilha (45.000)", JSON.stringify(d).length <= 40000, String(JSON.stringify(d).length));
  t.iguais("  e nenhum resultado se perde", R.repeticoesDe(H.paraExibir(fio(d))).map((x) => x.valor), gigante.repeticoes);
  t.ok("  o registro diz que foi resumido", d.resumida === true && H.paraExibir(fio(d)).resumida === true);
  t.ok("a rolagem comum não é resumida", H.dadosDe(caso).resumida === undefined);
}

/* O pedido 7: na conta resumida, as execuções perdiam as faces E o fim da
   conta (" — sucesso"), e a mesa via os números sem saber quais passaram. */
t.grupo("Conta resumida: valores e vereditos exatos");
{
  const letra = (x) => x === undefined ? "-" : x ? "s" : "f";
  const letras = (r) => R.repeticoesDe(r).map((x) => letra(x.sucesso)).join("");
  const valores = (r) => R.repeticoesDe(r).map((x) => x.valor);
  /* 600 dados por execução, com uma face só em cada: o valor é 600 × face. */
  const FACES = [900, 749, 750, 751, 100, 1000, 749, 750, 1, 800, 700, 760, 740, 750, 999, 2, 751, 749, 500, 750];
  const ESPERADO = FACES.map((f) => f * 600 >= 450000 ? "s" : "f").join("");
  const SORTEIO = FACES.flatMap((f) => Array(600).fill(f));
  const conta = "20#100d1000+100d1000+100d1000+100d1000+100d1000+100d1000";
  const mista = rolar(conta + " >= 450000", SORTEIO);
  t.iguais("no motor: valores e vereditos conhecidos", [mista.repeticoes, letras(mista)], [FACES.map((f) => f * 600), ESPERADO]);
  const d = fio(H.dadosDe(mista));
  t.ok("serializada: resumida, sem as faces por execução, dentro do limite", d.resumida === true && d.rodadas === undefined && JSON.stringify(d).length <= 40000);
  t.iguais("  com o veredito de cada posição", d.vereditos, ESPERADO);
  t.ok("  e as contas cortadas já não o diziam (o defeito)", d.parcelas.every((p) => !/ — (sucesso|falha)$/.test(p.detalhe)));
  const lida = H.paraExibir(d, "soma");
  t.iguais("lida depois: os mesmos valores e vereditos", [valores(lida), letras(lida)], [mista.repeticoes, ESPERADO]);
  t.ok("  apresentada como conta resumida", lida.resumida === true && R.repeticoesDe(lida).every((x) => x.dados === null));
  const semComparar = H.paraExibir(fio(H.dadosDe(rolar(conta, SORTEIO))), "soma");
  t.iguais("sem comparação: nenhum veredito, nem depois de resumida", [semComparar.resumida, semComparar.vereditos, letras(semComparar)], [true, undefined, "-".repeat(20)]);
  /* O alvo também rola: a execução i sorteia 600 faces e mais 1 do alvo. */
  const alvos = FACES.map((_, i) => i % 3 ? 1 : 1000);
  const contaAlvo = conta.replace(/\+100d1000$/, "") + " >= 1d1000*400";
  const movel = rolar(contaAlvo, FACES.flatMap((f, i) => Array(500).fill(f).concat(alvos[i])));
  const esperadoMovel = FACES.map((f, i) => f * 500 >= alvos[i] * 400 ? "s" : "f").join("");
  t.iguais("alvo que também rola: o veredito é o do motor", [letras(movel), letras(H.paraExibir(fio(H.dadosDe(movel))))], [esperadoMovel, esperadoMovel]);
  t.ok("  e a sequência é mista", /s/.test(esperadoMovel) && /f/.test(esperadoMovel));
  const curta = H.dadosDe(rolar("3#1d20 >= 15", [12, 15, 20]));
  t.iguais("rolagem curta: não é resumida e também leva os vereditos", [curta.resumida, curta.vereditos], [undefined, "fss"]);
  t.iguais("posição sem comparação continua sem veredito, mesmo com outras julgadas", letras({ repeticoes: [1, 2, 3], vereditos: "s-f", parcelas: [{ rotulo: "#1", detalhe: "a" }, { rotulo: "#2", detalhe: "b — sucesso" }, { rotulo: "#3", detalhe: "c" }] }), "s-f");
  t.iguais("vereditos malformados ou de outro tamanho são ignorados", [H.paraExibir({ vereditos: "<b>" }).vereditos, H.paraExibir({ vereditos: ["s"] }).vereditos, letras({ repeticoes: [1, 2, 3], vereditos: "sf" })], [undefined, undefined, "---"]);
}

t.grupo("Uma rolagem, um registro");
{
  const enviados = [];
  let resposta = { ok: true };
  globalThis.RAMAApi = { ehErroDeSessao: () => false, registrarRolagem: (_c, r) => { enviados.push(r); return Promise.resolve(resposta); } };
  const espera = () => new Promise((z) => setTimeout(z, 5));
  H.configurar({ campanhaId: "c1", personagemId: "p1" });
  H.registrar(caso, { nome: "Uma" });
  await espera();
  t.iguais("registrar envia uma vez", enviados.map((x) => x.nome), ["Uma"]);
  resposta = { ok: false, erro: "dados_grandes" };
  const avisar = console.warn; console.warn = () => {};
  H.registrar(caso, { nome: "Recusada" });
  await espera();
  resposta = { ok: true };
  H.registrar(caso, { nome: "Seguinte" });
  await espera();
  console.warn = avisar;
  t.iguais("recusada por tamanho não trava a fila (antes repetia para sempre)", enviados.map((x) => x.nome), ["Uma", "Recusada", "Seguinte"]);
}

t.grupo("Regras da casa, no código");
{
  const cartao = await Deno.readTextFile(new URL("../js/paginas/ficha-rolagens.js", import.meta.url));
  t.ok("o cartão não sorteia ao montar, abrir ou recolher", !/RAMADados\.(?!formula|MAX)/.test(cartao.slice(0, cartao.indexOf("function campoLivre"))) );
  t.ok("só mostrar() registra", (cartao.match(/RAMAHistorico\.registrar/g) || []).length === 1);
  for (const [arq, nome] of [["js/paginas/perfil.js", "Perfil"], ["js/tema-editor.js", "editor de temas"]]) {
    const s = await Deno.readTextFile(new URL("../" + arq, import.meta.url));
    t.ok(nome + ": a prévia é o cartão real, inerte", s.includes("RAMARolagens.previas(") && s.includes("inert"));
  }
  const css = await Deno.readTextFile(new URL("../css/componentes.css", import.meta.url));
  const pilha = /\n\.rolagens \{[^}]*\}/.exec(css)[0];
  t.ok("a pilha não corta os cartões", !/overflow/.test(pilha) && /max-height/.test(pilha));
}

console.log(`\n${FORTE}${passaram} ok${falharam ? `, ${falharam} falha(s)` : ""}${FIM}`);
if (falharam) Deno.exit(1);
