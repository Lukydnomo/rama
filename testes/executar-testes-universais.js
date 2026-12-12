/* =====================================================================
   R.A.M.A. — testes: os testes da ficha Universal (atributos, perícias,
   subperícias, padrões e regras em blocos)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-testes-universais.js

   A contagem do atributo com e sem fórmula; @FOR, rolar(@FOR) e
   ultimo(@FOR); herança com herdar/somar/substituir; SE / SENÃO SE /
   SENÃO com E/OU; padrões compartilhados e exceções; duplicar com
   vínculos próprios; e tudo atravessando salvar, importar e sincronizar.
   Compor e prever nunca sorteiam.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js", "js/criaturas.js",
  "js/testes-universais.js", "js/ficha.js", "js/validacao.js", "js/sync.js", "js/exportar/motor.js", "js/exportar/modelo-universal.js"];
for (const c of ARQ) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const { RAMAFicha: F, RAMADados: D, RAMATestes: T, RAMAValidacao: V, RAMASync: S } = globalThis;
const copia = (x) => JSON.parse(JSON.stringify(x));
const norm = (f) => F.normalizarFicha(copia(f));

/* Rola com os dados combinados e confere que nem faltou nem sobrou dado. */
function com(dados, fn) {
  const fila = dados.slice();
  D.usarSorteio(() => { if (!fila.length) throw new Error("sorteou dado demais"); return fila.shift(); });
  try { const r = fn(); if (fila.length) throw new Error("sobraram dados: " + fila); return r; } finally { D.restaurarSorteio(); }
}
/* Nada dentro de fn pode sortear. */
const semSorteio = (fn) => com([], fn);

function base() {
  T.esquecerUltimos();
  return norm({
    schemaVersion: 39, tipoFicha: "universal", nome: "Sintética",
    atributos: [
      { id: "at-for", nome: "Força", sigla: "FOR", valor: 3, dado: "3d6", contagem: "maior" },
      { id: "at-agi", nome: "Agilidade", sigla: "AGI", valor: 2, dado: "1d20" },
    ],
    pericias: [
      { id: "p-luta", nome: "Luta", atributoId: "at-for", bonus: 3 },
      { id: "p-crime", nome: "Crime", atributoId: "at-agi", bonus: 2, dadosExtras: [{ id: "x1", operacao: "+", dado: "1d4" }] },
    ],
  });
}
const per = (f, id) => f.pericias.find((p) => p.id === id);
const atr = (f, id) => f.atributos.find((a) => a.id === id);

t.grupo("Contagem do atributo, com e sem fórmula");
{
  const f = base(), forca = atr(f, "at-for"), luta = per(f, "p-luta");
  for (const [c, total, natural] of [["soma", 15, undefined], ["maior", 9, 6], ["menor", 5, 2]]) {
    forca.contagem = c;
    const r = com([2, 4, 6], () => F.rolarPericia(f, luta));
    t.iguais(`3d6 [2,4,6] por “${c}”, com bônus +3 → ${total}`, [r.total, r.natural], [total, natural]);
  }
  forca.formula = "3d6"; forca.contagem = "soma";
  t.iguais("com fórmula a mesma contagem vale, e a perícia usa a fórmula do atributo", com([2, 4, 6], () => F.rolarPericia(f, luta)).total, 15);
  forca.formula = "";
  t.ok("apagar a fórmula não reinicia a contagem", norm(f).atributos[0].contagem === "soma");
  forca.formula = "2d6 + 1"; forca.dado = "1d20";
  const r = com([4, 3], () => F.rolarPericia(f, luta));
  t.iguais("a fórmula preenchida vence o campo de dado; o bônus entra uma vez", [r.total, r.parcelas.filter((p) => p.rotulo === "Bônus").length], [11, 1]);
}
{
  const f = norm({ schemaVersion: 38, tipoFicha: "universal", nome: "Velha", atributos: [
    { id: "a", nome: "Força", sigla: "FOR", valor: 1, dado: "2d20", formula: "", contagem: "soma" },
    { id: "b", nome: "Vigor", sigla: "VIG", valor: 1, dado: "-2d20", formula: "", contagem: "maior" },
    { id: "c", nome: "Mente", sigla: "MEN", valor: 1, dado: "1d20", formula: "2d6", contagem: "soma" }] });
  t.iguais("ficha até a 38: sem fórmula volta a valer o maior (como rolava); com fórmula, a contagem dela fica", f.atributos.map((a) => a.contagem), ["maior", "maior", "soma"]);
  t.iguais("“-2d20” continua valendo o menor", com([15, 4], () => F.rolarAtributo(f, f.atributos[1])).total, 4);
}

t.grupo("@FOR, rolar(@FOR) e ultimo(@FOR)");
{
  const f = base(), forca = atr(f, "at-for"), luta = per(f, "p-luta");
  forca.formula = "2d6 + 1"; forca.contagem = "soma";
  luta.bonus = 2;
  luta.formula = "rolar(@FOR)";
  let r = com([4, 3], () => F.rolarPericia(f, luta));
  t.iguais("nova rolagem: 2d6+1 = 8; com +2, o teste dá 10", r.total, 10);
  t.iguais("  o resultado do atributo continua 8", T.ultimoDe(forca).total, 8);
  luta.formula = "ultimo(@FOR) + @FOR";
  r = semSorteio(() => F.rolarPericia(f, luta));
  t.iguais("último + valor: 8 + 3, +2 de bônus, sem sortear", r.total, 13);
  forca.valor = 5; forca.formula = "1d4";
  t.iguais("mudar o atributo depois não recalcula o resultado anterior", semSorteio(() => F.rolarPericia(f, luta)).total, 8 + 5 + 2);
  luta.formula = "1d20 + rolar(@FOR) + ultimo(@FOR) + @FOR"; luta.contagem = "maior";
  r = com([11, 2], () => F.rolarPericia(f, luta));
  t.iguais("as três juntas, cada uma com o seu sentido (11 + 2 + 8 + 5 + 2)", [r.total, r.natural], [28, 11]);
  luta.formula = "2d6 + rolar(@FOR)"; luta.contagem = "maior"; forca.formula = "3d6"; forca.contagem = "soma";
  r = com([5, 1, 2, 4, 6], () => F.rolarPericia(f, luta));
  t.iguais("a contagem da perícia vale para os dados dela e não reconta os do atributo", r.total, 5 + 12 + 2);
  T.esquecerUltimos();
  luta.formula = "ultimo(@AGI) + 1";
  r = semSorteio(() => F.rolarPericia(f, luta));
  t.ok("sem resultado anterior: recusa e explica, sem virar zero", !r.ok && /Agilidade ainda não tem resultado/.test(r.mensagem), r.mensagem);
  luta.formula = "rolar(@FOR) + rolar(@XYZ)";
  r = com([1, 1, 1], () => F.rolarPericia(f, luta));
  t.ok("uma rolagem que falha no meio não deixa “último resultado”", !r.ok && T.ultimoDe(forca) === null);
  t.ok("a validação aceita fórmula só com rolagens e números", V.pericia({ nome: "X", atributoId: null, formula: "rolar(@FOR) + 2" }).ok && !V.pericia({ nome: "X", atributoId: null, formula: "@FOR + 2" }).ok);
  t.ok("rolar() não pode ser quantidade de dado nem entrar em ev()", !D.lerFormula("(rolar(@FOR))d6").ok && !D.lerFormula("ev(rolar(@FOR))").ok && !D.lerFormula("rolar(3)").ok);
  t.ok("fora da ficha, rolar() é recusado com explicação", /ficha Universal/.test(D.formula({ formula: "rolar(@FOR)" }).mensagem));
}
{
  const f = base(), forca = atr(f, "at-for"), agi = atr(f, "at-agi"), luta = per(f, "p-luta");
  forca.formula = "@FOR d6"; forca.contagem = "soma";
  t.ok("@FOR na fórmula de Força continua valendo (é o valor)", com([1, 2, 3], () => F.rolarAtributo(f, forca)).total === 6);
  forca.formula = "rolar(@AGI)"; agi.formula = "rolar(@FOR) + 1d4";
  t.ok("círculo entre rolagens: recusado na rolagem e na prévia", /círculo/.test(F.rolarAtributo(f, forca).mensagem) && !F.previaDoAtributo(f, agi).ok && !F.previaDaPericia(f, luta).ok);
  t.ok("  e já enquanto se digita", /círculo/.test(T.previaDeTexto(f, "ultimo(@FOR) + 1d6", { atributo: forca }).mensagem));
  agi.formula = "";
  luta.formula = "rolar(@{Força}) + ultimo(@for)";
  forca.sigla = "STR"; F.renomearReferencia(f, "FOR", "STR");
  forca.nome = "Potência"; F.renomearReferencia(f, "Força", "Potência");
  t.iguais("renomear acompanha as novas referências", luta.formula, "rolar(@{Potência}) + ultimo(@STR)");
  t.iguais("excluir sabe quem cita", F.formulasQueUsam(f, forca).map((x) => x.nome), ["Luta"]);
  luta.formula = "rolar(@STR)";
  const r = com([17], () => F.rolarPericia(f, luta));
  t.iguais("o crítico olha o natural do atributo, não o total", [r.natural, r.total], [17, 20]);
}
{
  const f = base(), luta = per(f, "p-luta");
  luta.formula = "1d20 + @ATRIBUTO";
  t.iguais("@ATRIBUTO é o atributo vinculado: trocar o vínculo basta", [F.previaDaPericia(f, luta).texto, (luta.atributoId = "at-agi", F.previaDaPericia(f, luta).texto)], ["1d20 + 3", "1d20 + 2"]);
}

t.grupo("Subperícias: herdar, somar, substituir");
function comSub(modos, extra) {
  const f = base();
  f.pericias.push(Object.assign(T.novaSubpericia(per(f, "p-crime")), { id: "p-arr", nome: "Arrombamento", bonus: 5, modos: modos }, extra || {}));
  return norm(f);
}
{
  let f = comSub(undefined), s = per(f, "p-arr");
  let r = com([10, 3], () => F.rolarPericia(f, s));
  t.iguais("herdando tudo: atributo, +2 e 1d4 da principal (o +5 guardado não entra)", [r.total, r.nome], [15, "Crime › Arrombamento"]);
  f = comSub({ bonus: "somar" }); r = com([10, 3], () => F.rolarPericia(f, per(f, "p-arr")));
  t.iguais("somar: +2 da principal e +5 dela, cada um com a origem", [r.total, r.parcelas.some((p) => p.rotulo === "Bônus de Crime" && p.valor === 2)], [20, true]);
  f = comSub({ bonus: "substituir", dados: "substituir" }, { dadosExtras: [{ dado: "1d6" }] });
  r = com([10, 6], () => F.rolarPericia(f, per(f, "p-arr")));
  t.iguais("substituir: só o dela (10 + 5 + 1d6), sem acumular com o original", r.total, 21);
  f = comSub({ atributo: "proprio" }, { atributoId: "at-for" });
  t.iguais("só o atributo personalizado; o bônus continua herdado", [T.compor(f, per(f, "p-arr")).atributo.sigla, F.bonusDaPericia(per(f, "p-arr"), f)], ["FOR", 2]);
  f = comSub(undefined);
  per(f, "p-crime").bonus = 9; per(f, "p-crime").atributoId = "at-for";
  t.iguais("mudar a principal acompanha o que é herdado", [F.bonusDaPericia(per(f, "p-arr"), f), T.compor(f, per(f, "p-arr")).atributo.sigla], [9, "FOR"]);
  t.iguais("a principal continua rolando direto", com([2, 2, 5, 1], () => F.rolarPericia(f, per(f, "p-crime"))).total, 5 + 9 + 1);
}
{
  const f = norm({ schemaVersion: 39, nome: "X", atributos: [{ id: "a", nome: "Força", sigla: "FOR", dado: "1d20" }], pericias: [
    { id: "1", nome: "Um", paiId: "2", atributoId: "a" }, { id: "2", nome: "Dois", paiId: "1", atributoId: "a" }, { id: "3", nome: "Órfã", paiId: "sumiu", atributoId: null, modos: { bonus: "herdar" }, bonus: 4 },
    { id: "4", nome: "Si mesma", paiId: "4", atributoId: "a" }] });
  t.ok("vínculo circular, inexistente ou consigo mesma é desfeito", !per(f, "4").paiId && !per(f, "3").paiId && f.pericias.filter((p) => p.paiId).length === 1);
  t.ok("  e a órfã continua rolando, com o bônus dela", per(f, "3").atributoId === "a" && F.bonusDaPericia(per(f, "3"), f) === 4);
}
{
  const f = comSub({ bonus: "somar" });
  per(f, "p-crime").regras = [T.normalizarRegra({ nome: "R", ativa: true, ramos: [{ condicao: { itens: [{ fonte: "atributo", alvo: "at-agi", cmp: "maiorIgual", valor: 1 }] }, efeitos: [{ tipo: "componente", nome: "Sempre", valor: "4" }] }] })];
  const antes = F.bonusDaPericia(per(f, "p-arr"), f), previa = F.previaDaPericia(f, per(f, "p-arr")).texto;
  T.tornarIndependente(f, per(f, "p-arr"));
  f.pericias = f.pericias.filter((p) => p.id !== "p-crime");
  const g = norm(f);
  t.iguais("excluir a principal mantendo a subperícia: ela rola o mesmo que antes", [F.bonusDaPericia(per(g, "p-arr"), g), F.previaDaPericia(g, per(g, "p-arr")).texto, com([10, 3], () => F.rolarPericia(g, per(g, "p-arr"))).total], [antes, previa, 10 + 11 + 3]);
}

t.grupo("Regras em blocos (o exemplo da campanha)");
function comRegras() {
  const f = base(), luta = per(f, "p-luta");
  luta.formula = "ultimo(@AGI)"; luta.bonus = 0;
  f.testes = { campos: [{ id: "c-tre", nome: "Treinada", tipo: "marcador" }, { id: "c-esp", nome: "Especializada", tipo: "marcador" }], padroes: [] };
  luta.regras = [{ id: "r1", nome: "Conhecimento", ativa: true, ramos: [
    { tipo: "se", condicao: { op: "e", itens: [{ fonte: "campo", alvo: "c-esp", cmp: "ativo" }] }, efeitos: [{ tipo: "componente", nome: "Bônus de conhecimento", valor: "1d8" }] },
    { tipo: "senaoSe", condicao: { op: "e", itens: [{ fonte: "campo", alvo: "c-tre", cmp: "ativo" }] }, efeitos: [{ tipo: "componente", nome: "Bônus de conhecimento", valor: "1d6" }] },
    { tipo: "senao", efeitos: [] }] }];
  const g = norm(f);
  com([10], () => F.rolarAtributo(g, atr(g, "at-agi")));
  return g;
}
{
  const f = comRegras(), luta = per(f, "p-luta");
  t.iguais("SENÃO: base 10 e nada a mais", semSorteio(() => F.rolarPericia(f, luta)).total, 10);
  luta.campos = { "c-tre": true };
  t.iguais("SENÃO SE “Treinada”: +1d6 (4) → 14", com([4], () => F.rolarPericia(f, luta)).total, 14);
  luta.campos = { "c-tre": true, "c-esp": true };
  const r = com([7], () => F.rolarPericia(f, luta));
  t.iguais("SE “Especializada”: +1d8 (7) → 17, sem acumular o d6", r.total, 17);
  t.ok("  o cartão diz o que a regra fez", r.notas.some((n) => /Conhecimento.*\+1d8/.test(n)), JSON.stringify(r.notas));
  luta.regras[0].ativa = false;
  t.iguais("desativada, a regra não muda nada (e não é apagada)", [semSorteio(() => F.rolarPericia(f, luta)).total, norm(f).pericias[0].regras.length], [10, 1]);
  t.iguais("a explicação é legível", T.explicarRegra(f, luta.regras[0])[1], "SENÃO SE “Treinada” está ativo: definir “Bônus de conhecimento” como +1d6.");
  luta.regras[0].ativa = true;
  luta.regras[0].ramos[0].condicao.itens[0].alvo = "sumiu";
  const c = semSorteio(() => T.compor(f, luta));
  t.ok("condição que aponta para o que não existe: a regra inteira não roda, com aviso", !c.componentes.length && /falta completar/.test(c.avisos[0]));
}
{
  const f = comRegras(), luta = per(f, "p-luta");
  const regra = (nome, itens, efeitos, op) => T.normalizarRegra({ nome, ativa: true, ramos: [{ condicao: { op: op || "e", itens }, efeitos }] });
  const forte = { fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 3 }, rapido = { fonte: "atributo", alvo: "at-agi", cmp: "maior", valor: 5 };
  const vale = (itens, op) => T.avaliarCondicao(f, { op: op || "e", itens }, { pericia: luta, atributo: atr(f, "at-for") });
  t.iguais("E / OU e grupos dentro de grupos", [vale([forte, rapido]), vale([forte, rapido], "ou"), vale([forte, { op: "ou", itens: [rapido, { fonte: "pericia", cmp: "igual", valor: "p-luta" }] }]), vale([])], [false, true, true, null]);
  luta.regras = [regra("A", [forte], [{ tipo: "componente", nome: "Apoio", valor: "2" }, { tipo: "bonus", valor: 1 }]),
    regra("B", [forte], [{ tipo: "componente", nome: "Outro", valor: "3" }, { tipo: "bonus", valor: 7 }]),
    regra("C", [forte], [{ tipo: "componente", nome: "apoio", valor: "5" }])];
  const c = T.compor(f, luta);
  t.iguais("regras independentes combinam; o mesmo componente (e o mesmo campo) vale o da última", [T.bonusTotal(c), c.avisos.length], [7 + 3 + 5, 2]);
  luta.regras[2].ramos[0].efeitos[0].acumula = true;
  t.iguais("  a menos que peça para somar", T.bonusTotal(T.compor(f, luta)), 7 + 3 + 2 + 5);
  luta.formula = ""; luta.regras = [regra("Soma", [forte], [{ tipo: "contagem", valor: "soma" }])];
  t.iguais("trocar a contagem vale também para o dado do atributo", com([2, 4, 6], () => F.rolarPericia(f, luta)).total, 12);
  luta.regras = [regra("Base", [forte], [{ tipo: "rolagem", formula: "1d100" }])];
  t.iguais("trocar a rolagem-base", F.previaDaPericia(f, luta).texto, "1d100");
  luta.regras = [];
  atr(f, "at-agi").regras = [regra("Ágil", [{ fonte: "atributo", alvo: "at-agi", cmp: "igual", valor: 2 }], [{ tipo: "componente", nome: "Embalo", valor: "2" }])];
  t.iguais("atributos também têm regras", com([10], () => F.rolarAtributo(f, atr(f, "at-agi"))).total, 12);
  t.ok("campo de texto, número e opção", (() => {
    const g = norm(Object.assign(copia(f), { testes: { campos: [{ id: "t", nome: "Estilo", tipo: "texto", escopo: "ficha", valor: "Dança com Facas" }, { id: "n", nome: "Grau", tipo: "numero", valor: 2 },
      { id: "o", nome: "Escola", tipo: "opcao", opcoes: [{ id: "o1", nome: "Norte" }, { id: "o2", nome: "Sul" }], valor: "o2" }] } }));
    const v = (x) => T.avaliarCondicao(g, x, { pericia: per(g, "p-luta") });
    return v({ fonte: "campo", alvo: "t", cmp: "contem", valor: "facas" }) && v({ fonte: "campo", alvo: "n", cmp: "maior", valor: "1" }) && v({ fonte: "campo", alvo: "o", cmp: "igual", valor: "o2" }) && !v({ fonte: "campo", alvo: "o", cmp: "vazio" });
  })());
}

t.grupo("Padrões compartilhados e exceções");
{
  const f = base();
  f.testes = { campos: [], padroes: [
    { id: "pd-geral", nome: "Da mesa", todas: true, bonus: 1 },
    { id: "pd-tec", nome: "Técnica", formula: "1d20 + @ATRIBUTO", contagem: "maior", bonus: 2, regras: [{ id: "r-t", nome: "Sempre", ativa: true, ramos: [{ condicao: { itens: [{ fonte: "atributo", alvo: "at-for", cmp: "maior", valor: 0 }] }, efeitos: [{ tipo: "componente", nome: "Extra", valor: "4" }] }] }] }] };
  per(f, "p-luta").padroes = ["pd-tec"]; per(f, "p-crime").padroes = ["pd-tec"];
  f.pericias.push(Object.assign(T.novaSubpericia(per(f, "p-crime")), { id: "p-arr", nome: "Arrombamento", semRegras: ["r-t"] }));
  const g = norm(f);
  const b = (id) => F.bonusDaPericia(per(g, id), g);
  t.iguais("todas + vinculado + próprio; a subperícia tem a exceção local", [b("p-luta"), b("p-crime"), b("p-arr")], [1 + 2 + 3 + 4, 1 + 2 + 2 + 4, 1 + 2 + 2]);
  t.iguais("a fórmula do padrão vale para quem não tem a sua", [F.previaDaPericia(g, per(g, "p-luta")).texto, F.previaDaPericia(g, per(g, "p-crime")).texto], ["1d20 + 3", "1d20 + 2"]);
  g.testes.padroes[1].bonus = 10;
  t.iguais("mudar o padrão acompanha os vínculos; a exceção permanece", [b("p-luta"), b("p-arr")], [18, 13]);
  per(g, "p-luta").semPadroes = ["pd-geral"];
  t.iguais("dispensar um padrão geral numa perícia só", [b("p-luta"), b("p-crime")], [17, 17]);
  T.copiarPadrao(g, per(g, "p-luta"), g.testes.padroes[1]);
  const copiado = b("p-luta");
  g.testes.padroes[1].bonus = 0; g.testes.padroes[1].regras = [];
  t.iguais("copiar é independente: mudar o padrão depois não muda a cópia", [copiado, b("p-luta")], [17, 17]);
}

t.grupo("Duplicar");
{
  const f = comRegras(), luta = per(f, "p-luta");
  f.pericias.push(Object.assign(T.novaSubpericia(luta), { id: "p-esp", nome: "Espadas" }));
  luta.regras[0].ramos[0].condicao.itens.push({ fonte: "pericia", cmp: "dentro", valor: "p-luta" });
  const nova = T.duplicarPericia(f, luta, true);
  const g = norm(f), n = per(g, nova.id), subs = T.subsDe(g, n);
  t.iguais("a cópia tem nome próprio e as subperícias dela", [n.nome, subs.length, subs[0].nome, T.subsDe(g, per(g, "p-luta")).length], ["Luta (cópia)", 1, "Espadas", 1]);
  t.ok("o vínculo interno aponta para a cópia; o de fora (campo) continua", n.regras[0].ramos[0].condicao.itens[1].valor === n.id && n.regras[0].ramos[0].condicao.itens[0].alvo === "c-esp" && n.regras[0].id !== "r1");
  n.regras[0].ramos[1].efeitos[0].valor = "1d12";
  t.iguais("mexer na cópia não mexe na original", per(g, "p-luta").regras[0].ramos[1].efeitos[0].valor, "1d6");
  const r2 = T.duplicarRegra(n.regras, n.regras[0]);
  t.ok("duplicar um bloco", n.regras.length === 2 && r2.id !== n.regras[0].id && r2.nome === "Conhecimento (cópia)");
}

t.grupo("Salvar, importar, sincronizar e exportar");
{
  const f = comRegras(), luta = per(f, "p-luta");
  luta.descricao = "Primeira linha\n<b>segunda</b>"; luta.campos = { "c-tre": true };
  f.pericias.push(Object.assign(T.novaSubpericia(luta), { id: "p-esp", nome: "Espadas", modos: { bonus: "somar" }, bonus: 1 }));
  f.testes.campos.push({ id: "c-op", nome: "Escola", tipo: "opcao", opcoes: [{ id: "op-n", nome: "Norte" }, { id: "op-s", nome: "Sul" }], valor: "op-s" });
  f.testes.padroes.push({ id: "pd", nome: "Grupo", todas: false, regras: [{ id: "r-p", nome: "Funda", ativa: true, ramos: [{ condicao: { op: "e", itens: [{ op: "ou", itens: [
    { op: "e", itens: [{ fonte: "campo", alvo: "c-op", cmp: "igual", valor: "op-s" }] }, { fonte: "pericia", cmp: "igual", valor: "p-esp" }] }] }, efeitos: [{ tipo: "componente", nome: "Fundo", valor: "3" }] }] }] });
  luta.padroes = ["pd"]; per(f, "p-esp").semRegras = ["r1"];
  f.inventario.itens.push({ id: "i1", tipo: "arma", nome: "Sabre", periciaId: "p-esp", dano: "1d8" });
  const n = norm(f);
  t.iguais("salvar e reabrir preserva tudo (a segunda leitura é idêntica à primeira)", norm(n).pericias, n.pericias);
  const volta = V.importado(copia(V.exportar("personagem", n)));
  const g = volta.dados, l2 = g.pericias.find((p) => p.nome === "Luta"), e2 = g.pericias.find((p) => p.nome === "Espadas");
  t.ok("importar: ids novos e todos os vínculos refeitos", volta.ok && l2.id !== "p-luta" && e2.paiId === l2.id && g.inventario.itens[0].periciaId === e2.id && l2.padroes[0] === g.testes.padroes[0].id && e2.semRegras[0] === l2.regras[0].id, JSON.stringify(volta.avisos));
  const cond = g.testes.padroes[0].regras[0].ramos[0].condicao.itens[0].itens;
  t.ok("  inclusive os grupos de condições mais fundos, as opções e os campos", cond[0].itens[0].alvo === g.testes.campos[2].id && cond[0].itens[0].valor === g.testes.campos[2].opcoes[1].id && cond[1].valor === e2.id && l2.campos[g.testes.campos[0].id] === true, JSON.stringify(cond));
  t.ok("  e a descrição com as quebras de linha", l2.descricao === "Primeira linha\n<b>segunda</b>");
  t.iguais("  a conta continua a mesma", [F.bonusDaPericia(e2, g), F.previaDaPericia(g, e2).ok], [F.bonusDaPericia(per(n, "p-esp"), n), true]);
  const local = copia(n), remoto = copia(n);
  per(local, "p-luta").regras[0].ramos[0].efeitos[0].valor = "1d10"; per(remoto, "p-luta").regras[0].nome = "Saber"; remoto.testes.campos[0].nome = "Estudada";
  const m = S.mesclar(copia(n), local, remoto, S.ESQUEMA_FICHA);
  const rm = per(m.estado, "p-luta").regras[0];
  t.ok("sincronizar: mudanças em partes diferentes da mesma regra se juntam", !m.conflitos.length && rm.nome === "Saber" && rm.ramos[0].efeitos[0].valor === "1d10" && m.estado.testes.campos[0].nome === "Estudada", JSON.stringify(m.conflitos.map((c) => c.caminho)));
  const simples = norm({ schemaVersion: 39, nome: "S", atributos: [{ id: "a", nome: "Força", sigla: "FOR", dado: "1d20" }], pericias: [{ id: "p", nome: "Luta", atributoId: "a" }] });
  t.iguais("uma perícia simples não ganha campo nenhum", [Object.keys(simples.pericias[0]).length, "testes" in simples], [10, false]);
  const vm = semSorteio(() => globalThis.RAMAExportar.modeloDe("universal").dados(n));
  t.ok("PDF/PNG: subperícia identificada, descrição e regras legíveis, sem rolar nada", vm.pericias.some((p) => /Espadas/.test(p.nome) && p.sub) && vm.testes.some((x) => /segunda/.test(x.texto)) && vm.testes.some((x) => /SENÃO SE/.test(x.texto)));
}

t.grupo("Campos personalizados: os tipos de Ordem na universal (schema 40)");
{
  const base = { schemaVersion: 39, nome: "C", atributos: [{ id: "a", nome: "Força", sigla: "FOR", valor: 3, dado: "1d20" }], camposCustomizados: [
    { id: "c1", natureza: "informacao", nome: "Nota", valor: "texto" },
    { id: "c2", natureza: "rolavel", nome: "Sorte", valor: 2, dado: "1d6" },
    { id: "c3", natureza: "formula", nome: "Golpe", formula: "1d20 + @FOR" },
    { id: "c4", natureza: "contador", nome: "Balas", valor: 99, minimo: 0, maximo: 6 },
    { id: "c5", natureza: "recurso", nome: "Fôlego", valor: -3, maximo: 5 },
    { id: "c6", natureza: "marcador", nome: "Inspirado", marcado: true },
    { id: "c7", natureza: "estranho", nome: "Velho", valor: 5 },
  ] };
  const n = norm(base), c = n.camposCustomizados;
  t.iguais("os campos antigos abrem como estavam", [c[0], c[1]], [{ id: "c1", natureza: "informacao", nome: "Nota", valor: "texto" }, { id: "c2", natureza: "rolavel", nome: "Sorte", valor: 2, dado: "1d6" }]);
  t.iguais("cada tipo novo guarda só o seu, com os limites", [c[2].formula, [c[3].valor, c[3].minimo, c[3].maximo], [c[4].valor, c[4].maximo], c[5].marcado, "valor" in c[5]], ["1d20 + @FOR", [6, 0, 6], [0, 5], true, false]);
  t.iguais("tipo desconhecido vira anotação, sem perder o nome", [c[6].natureza, c[6].nome, c[6].valor], ["informacao", "Velho", "5"]);
  t.iguais("contador sem limites: mínimo e máximo nulos; máximo menor que o mínimo sobe", [F.normalizarCampo({ natureza: "contador", nome: "X", valor: 4 }).maximo, F.normalizarCampo({ natureza: "contador", nome: "X", minimo: 5, maximo: 1 }).maximo], [null, 5]);
  t.iguais("trocar o tipo mantém id e nome e zera o resto", (() => { const x = F.criarCampo("recurso", c[3]); return [x.id, x.nome, x.natureza, x.valor, x.maximo, "minimo" in x]; })(), ["c4", "Balas", "recurso", 10, 10, false]);
  t.ok("a segunda leitura é idêntica à primeira", JSON.stringify(norm(n).camposCustomizados) === JSON.stringify(c));
  const r = com([14], () => D.formula({ nome: "Golpe", formula: c[2].formula, contagem: "soma", valorDe: (x) => F.valorDeReferencia(n, x) }));
  t.iguais("a rolagem por fórmula usa o valor do atributo (@FOR)", r.total, 17);
  const ren = copia(n); F.renomearReferencia(ren, "FOR", "FRÇ");
  t.iguais("renomear a sigla leva junto a fórmula do campo", ren.camposCustomizados[2].formula, "1d20 + @FRÇ");
  t.iguais("regras: contador e recurso são números; marcador é ligado/desligado", [T.tipoDaCondicao(n, { fonte: "custom", alvo: "c4" }), T.tipoDaCondicao(n, { fonte: "custom", alvo: "c6" })], ["numero", "marcador"]);
  const vm = semSorteio(() => globalThis.RAMAExportar.modeloDe("universal").dados(n));
  t.iguais("PDF/PNG: cada tipo com o seu resumo", vm.campos.map((x) => x.direita || x.texto), ["texto", "+2 · 1d6", "1d20 + @FOR", "6 / 6", "0 / 5", "■ sim", "5"]);
  const volta = V.importado(copia(V.exportar("personagem", n)));
  t.ok("exportar e importar preserva os tipos", volta.ok && volta.dados.camposCustomizados.map((x) => x.natureza).join() === "informacao,rolavel,formula,contador,recurso,marcador,informacao");
  const f2 = norm({ schemaVersion: 40, nome: "R", atributos: [{ id: "a", nome: "Força", sigla: "FOR", valor: 3, dado: "1d20" }] });
  const rr = com([12, 5], () => T.rolarFormula(f2, "Golpe", "rolar(@FOR) + 1d6"));
  t.iguais("campo de rolagem: rolar(@FOR) rola o atributo de novo, como nas fórmulas da ficha", [rr.ok, rr.total], [true, 17]);
  const ru = semSorteio(() => T.rolarFormula(f2, "Eco", "ultimo(@FOR) + 2"));
  t.iguais("  e ultimo(@FOR) usa o último resultado, sem sortear", [ru.ok, ru.total], [true, 14]);
  t.ok("  a prévia mostra o que o atributo rola", T.previaDaFormula(f2, "rolar(@FOR) + 2").ok);
  t.ok("a sintaxe do Rollem passa nos campos de rolagem (repetir, contar, comparar)", ["6#4d6d1", "10d6 >> 4", "1d20+5 >= 15", "4dF", "B5!", "ev(2d6)"].every((x) => semSorteio(() => T.previaDaFormula(f2, x)).ok));
  t.iguais("Ordem no PDF: rolagem, recurso e anotação com o seu resumo (antes saíam vazios)", globalThis.RAMAExportar.itensDosCampos([{ tipo: "rolagem", nome: "A", formula: "2d6" }, { tipo: "recurso", nome: "B", valor: 1, maximo: 3 }, { tipo: "anotacao", nome: "C", texto: "oi" }]).map((x) => x.direita || x.texto), ["2d6", "1 / 3", "oi"]);
}

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : ""}${falharam} falha(s)${FIM}.`);
if (falharam) Deno.exit(1);
