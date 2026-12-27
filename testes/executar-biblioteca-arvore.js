/* =====================================================================
   R.A.M.A. — testes: a árvore da biblioteca de Homebrew e a versão leve
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-arvore.js

   Sem tela e sem servidor:
     js/homebrew-arvore.js   pastas dentro de pastas, nomes, ordem, mover um
                             conjunto, as duas exclusões, ciclos, limite
     js/homebrew-leve.js     a versão da lista diz o mesmo que o registro
                             inteiro, em todo sistema e tipo
   E que as cópias no servidor são as mesmas dos arquivos do site.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ler = (c) => Deno.readTextFile(new URL("../" + c, import.meta.url));
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js", "js/tema-modelo.js",
  "js/ordem/catalogo.js", "js/ordem/elementos.js", "js/ordem/pericias-usos.js", "js/ordem/poderes.js", "js/ordem/opcionais.js", "js/ordem/efeitos.js", "js/ordem/condicoes.js",
  "js/ordem/consumo.js", "js/ordem/inventario.js", "js/testes-universais.js", "js/ficha.js", "js/ordem/personalizacao.js", "js/ordem/aprendizado.js", "js/ordem/progressao.js", "js/ordem/ramificacao.js",
  "js/ordem/homebrew-ordem.js", "js/ordem/biblioteca.js", "js/ordem/mesa-regras.js", "js/ordem/regras.js", "js/ordem/rituais.js"]
  .concat(["dados", "expressao", "racas", "classes-a", "classes-b", "classes-c", "origens", "deuses", "poderes", "equipamento",
    "magias", "magias-1", "ameacas", "ameacas-1", "parceiros", "itens-magicos", "itens-magicos-2", "mesa-dados", "regras", "mesa", "homebrew-t20"].map((a) => "js/tormenta20/" + a + ".js"))
  .concat(["catalogo", "dados", "regras", "mesa", "homebrew-goblins"].map((n) => "js/goblins/" + n + ".js"))
  .concat(["catalogo", "disciplinas-dados", "antagonistas-dados", "dados", "regras", "poderes", "cronica", "homebrew-vampiro"].map((n) => "js/vampiro/" + n + ".js"))
  .concat(["catalogo", "gamma", "regras", "motor", "mesa", "ameacas", "procedimentos", "evolucao", "paranormal", "homebrew-ordem2"].map((n) => "js/ordem2/" + n + ".js"))
  .concat(["catalogo", "ameacas-dados", "buraco-dados", "regras", "combate", "ameacas", "mesa", "buraco", "habilidades", "homebrew-oblivio"].map((n) => "js/oblivio/" + n + ".js"))
  .concat(["catalogo", "regras", "mesa", "homebrew-brutal"].map((n) => "js/brutal/" + n + ".js"))
  .concat(["catalogo", "acoes", "proezas", "bestiario", "motor", "regras", "homebrew-hda"].map((n) => "js/hda/" + n + ".js"))
  .concat(["js/fichas-nativas.js", "js/criaturas.js", "js/validacao.js", "js/homebrew-adaptadores.js", "js/pacotes-homebrew.js", "js/homebrew-recursos.js", "js/ordem-manual.js", "js/homebrew-arvore.js", "js/homebrew-leve.js"]);
for (const c of ARQ) {
  try { (0, eval)(await ler(c)); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, "veio " + x + ", esperado " + y); },
};
const A = globalThis.RAMAArvoreHomebrew;

/* =====================================================================
   A BIBLIOTECA DO FAROL
   ===================================================================== */

/* Um estado escrito como árvore: "Pasta/": {…}, "criação", "*favorito". O
   id de cada um sai do caminho, para duas pastas "Armas" serem duas. */
function montar(arvore) {
  const e = { pastas: [], itens: [] };
  (function descer(no, pai) {
    Object.keys(no).forEach((nome) => {
      const pasta = nome.endsWith("/"), limpo = nome.replace(/\/$/, "").replace(/^\*/, "");
      const id = (pai ? pai + "_" : "") + limpo.replace(/[^A-Za-z]/g, "");
      if (pasta) { e.pastas.push({ id, nome: limpo, paiId: pai, posicao: null }); descer(no[nome], id); }
      else e.itens.push({ chave: (nome[0] === "*" ? "f:" : "c:") + limpo.replace(/[^A-Za-z]/g, ""), pastaId: pai, posicao: null, nome: limpo });
    });
  })(arvore, "");
  return e;
}
const FAROL = {
  "Campanha do Farol/": { "Armas/": { "Revólver da Vigília": 1, "Espingarda Antiga": 1 }, "Rituais/": { "*Ecos do Abismo": 1, "Luz do Farol": 1 } },
  "Campanha do Eclipse/": { "Armas/": { "Lâmina do Eclipse": 1 } },
  "Relíquias/": { "Medalhão de Vidro": 1 },
};
const farol = () => montar(FAROL);
/* A árvore de volta, com os nomes, na ordem em que aparece. */
function escrever(estado) {
  const m = A.montar(estado), nome = {};
  estado.pastas.forEach((p) => { nome["p:" + p.id] = p.nome; });
  estado.itens.forEach((x) => { nome[x.chave] = (A.ehFavorito(x.chave) ? "*" : "") + (x.nome || "?"); });
  return (function descer(id) {
    return m.ordem[id].map((k) => A.ehPasta(k) ? nome[k] + "(" + descer(A.idDa(k)) + ")" : nome[k]).join(" ");
  })("");
}
const P = (id) => "p:" + id;
const mover = (e, itens, para, extra) => A.aplicar(e, Object.assign({ tipo: "mover", itens, para }, extra));

t.grupo("A árvore");
{
  const e = farol(), m = A.montar(e);
  t.igual("duas pastas Armas, em diretórios diferentes (exemplo A)", escrever(e),
    "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol)) Relíquias(Medalhão de Vidro)");
  t.igual("o caminho e o nível de uma subpasta", [m.info.CampanhadoFarol_Armas.caminho, m.info.CampanhadoFarol_Armas.nivel], [["CampanhadoFarol", "CampanhadoFarol_Armas"], 2]);
  t.igual("as contagens: filhos diretos e ao todo", [m.info.CampanhadoFarol.pastas, m.info.CampanhadoFarol.itens, m.info.CampanhadoFarol.todasAsPastas, m.info.CampanhadoFarol.todos, m.info[""].todos], [2, 0, 2, 4, 6]);
  t.igual("de quem é filho", [m.paiDe("f:EcosdoAbismo"), m.paiDe(P("Relquias")), m.paiDe("c:nada")], ["CampanhadoFarol_Rituais", "", null]);
}
{
  /* Planilha mexida à mão. */
  const e = { pastas: [{ id: "a", nome: "A", paiId: "b" }, { id: "b", nome: "B", paiId: "a" }, { id: "c", nome: "C", paiId: "sumiu" }, { id: "d", nome: "D", paiId: "d" }], itens: [{ chave: "c:x", nome: "X", pastaId: "nada" }] };
  t.igual("pai em círculo ou inexistente vale como raiz, e nada some", escrever(e), "A(B()) C() D() X");
}

t.grupo("Mover");
{
  const antes = farol(), r = mover(antes, [P("CampanhadoFarol")], "Relquias");
  t.igual("a árvore inteira vai junto (exemplo B)", escrever(r.estado),
    "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Relíquias(Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol)) Medalhão de Vidro)");
  t.igual("e só a linha dela muda", [Object.keys(r.pastas), Object.keys(r.itens), r.movidos], [["CampanhadoFarol"], [], [P("CampanhadoFarol")]]);
  t.igual("o estado de antes fica intacto", escrever(antes), escrever(farol()));
}
{
  const r = mover(farol(), [P("CampanhadoFarol"), P("CampanhadoFarol_Armas"), "c:RevlverdaViglia"], "Relquias");
  t.igual("pasta, filha e neto marcados juntos: a árvore vai uma vez (exemplo E)", [r.movidos, Object.keys(r.itens)], [[P("CampanhadoFarol")], []]);
  t.ok("e a estrutura interna não muda", escrever(r.estado).includes("Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília)"));
}
{
  const r = mover(farol(), ["c:LuzdoFarol", "f:EcosdoAbismo", P("CampanhadoEclipse_Armas")], "Relquias");
  t.igual("um conjunto misto: cada um uma vez", r.movidos.slice().sort(), ["c:LuzdoFarol", "f:EcosdoAbismo", P("CampanhadoEclipse_Armas")].sort());
  t.igual("no destino, pela ordem natural", escrever(r.estado), "Campanha do Eclipse() Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais()) Relíquias(Armas(Lâmina do Eclipse) *Ecos do Abismo Luz do Farol Medalhão de Vidro)");
  t.ok("e ninguém ganhou número", r.estado.itens.every((x) => x.posicao === null) && r.estado.pastas.every((x) => x.posicao === null));
}
{
  const e = farol();
  t.igual("para dentro de si mesma: recusa", mover(e, [P("CampanhadoFarol")], "CampanhadoFarol").erro, "destino_dentro");
  t.igual("para um descendente: recusa", mover(e, [P("CampanhadoFarol")], "CampanhadoFarol_Armas"), { ok: false, erro: "destino_dentro", itens: [P("CampanhadoFarol")] });
  t.igual("para uma pasta que não existe: recusa", mover(e, ["c:LuzdoFarol"], "nada").erro, "pasta_nao_encontrada");
  t.igual("o que já não existe não impede os outros", [mover(e, ["c:sumiu", "c:LuzdoFarol"], "").faltaram, mover(e, ["c:sumiu"], "").erro], [["c:sumiu"], "nao_encontrado"]);
  const r = mover(e, ["c:MedalhodeVidro"], "Relquias");
  t.ok("para onde já está: nada muda", r.ok && !r.mudou && !r.movidos.length);
  t.ok("a pasta para o pai em que está: nada muda", !mover(e, [P("CampanhadoFarol_Armas")], "CampanhadoFarol").mudou);
}
{
  /* Exemplo H: A moveu Farol para Relíquias; B, com a tela antiga, move
     Relíquias para dentro de Farol. */
  const depoisDeA = mover(farol(), [P("CampanhadoFarol")], "Relquias").estado;
  t.igual("o segundo movimento, válido na tela antiga, daria um círculo: recusa", mover(depoisDeA, [P("Relquias")], "CampanhadoFarol").erro, "destino_dentro");
}
{
  const r = mover(farol(), [P("CampanhadoEclipse_Armas")], "CampanhadoFarol");
  t.igual("nome repetido no destino: volta o conflito, com sugestão", [r.erro, r.conflitos], ["nomes_em_conflito", [{ id: "CampanhadoEclipse_Armas", nome: "Armas", com: "CampanhadoFarol_Armas", sugestao: "Armas (2)" }]]);
  const s = mover(farol(), [P("CampanhadoEclipse_Armas")], "CampanhadoFarol", { nomes: { CampanhadoEclipse_Armas: "Armas do Eclipse" } });
  t.ok("com o nome novo, ela entra", s.ok && s.pastas.CampanhadoEclipse_Armas.nome === "Armas do Eclipse" && s.pastas.CampanhadoEclipse_Armas.paiId === "CampanhadoFarol");
  t.igual("um nome novo que também repete: outro conflito", mover(farol(), [P("CampanhadoEclipse_Armas")], "CampanhadoFarol", { nomes: { CampanhadoEclipse_Armas: "rituais" } }).conflitos[0].com, "CampanhadoFarol_Rituais");
  t.ok("caixa e espaços não distinguem nomes", mover(montar({ "Baú/": {}, "Dentro/": { "BAÚ/": {} } }), [P("Dentro_BA")], "").erro === "nomes_em_conflito");
}
{
  const dois = mover(montar({ "A/": { "Armas/": {} }, "B/": { "Armas/": {} }, "Fim/": {} }), [P("A_Armas"), P("B_Armas")], "Fim");
  t.igual("dois do próprio conjunto com o mesmo nome", dois.conflitos.map((c) => [c.id, c.sugestao]), [["B_Armas", "Armas (2)"]]);
}
{
  let e = { pastas: [], itens: [] };
  for (let i = 1; i <= A.NIVEIS; i++) e = A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "n" + i, nome: "N" + i }, para: i > 1 ? "n" + (i - 1) : "" }).estado;
  t.igual("oito níveis cabem", A.montar(e).info["n" + A.NIVEIS].nivel, 8);
  t.igual("o nono não", A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "n9", nome: "N9" }, para: "n8" }), { ok: false, erro: "profundidade", limite: 8 });
  const solta = A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "alta", nome: "Alta" }, para: "" }).estado;
  t.igual("mover uma árvore que passaria do limite: recusa", mover(solta, [P("n1")], "alta"), { ok: false, erro: "profundidade", itens: [P("n1")], limite: 8 });
  t.ok("a que cabe exatamente, entra", mover(solta, [P("n2")], "alta").ok);
  const onde = A.destinosPara(solta, [P("n2")]);
  t.igual("a tela sabe por que um destino não serve", ["n2", "n5", "n1", "alta", ""].map(onde), ["dentro", "dentro", "aqui", "", ""]);
  t.igual("inclusive por profundidade", A.destinosPara(solta, [P("n1")])("alta"), "fundo");
}

t.grupo("A ordem de um diretório");
{
  const e = montar({ "B/": {}, "A/": {}, "z": 1, "m": 1, "*fav": 1 });
  e.itens.push({ chave: "f:indisponivel", pastaId: "", posicao: null, nome: "" });
  t.igual("sem ninguém arrumar: pastas, conteúdos por nome, indisponível no fim", escrever(e), "A() B() *fav m z *?");
  const r = mover(e, ["c:z"], "", { antes: "c:m", depois: "f:fav" });
  t.igual("pôr entre dois", escrever(r.estado), "A() B() *fav z m *?");
  t.igual("só ele foi movido por vontade", r.movidos, ["c:z"]);
  const s = mover(r.estado, [P("B")], "", { lugar: "inicio" });
  t.igual("uma pasta também muda de lugar, e fica entre conteúdos se quiserem", escrever(mover(s.estado, [P("A")], "", { antes: "c:m", depois: "c:z" }).estado), "B() *fav z A() m *?");
  const c = mover(e, ["c:z", "f:fav", P("B")], "", { lugar: "inicio" });
  t.igual("um conjunto entra na ordem em que veio", escrever(c.estado), "z *fav B() A() m *?");
  t.igual("repetir o mesmo gesto não muda nada", mover(c.estado, ["c:z", "f:fav", P("B")], "", { lugar: "inicio" }).mudou, false);
  t.igual("vizinho que outra tela tirou dali: destino_mudou", mover(e, ["c:z"], "", { antes: "c:sumiu", depois: "c:tambem" }).erro, "destino_mudou");
  t.igual("o que outra tela moveu depois do que se viu: pergunta", mover(e, ["c:z", "c:m"], "A", { mexidos: { "c:m": true } }), { ok: false, erro: "organizacao_mudou", itens: ["c:m"] });
  t.ok("a não ser que já esteja lá", mover(e, ["c:z"], "", { mexidos: { "c:z": true } }).ok);
}
{
  /* Quem chega sem lugar escolhido não mexe na arrumação do destino. */
  let e = montar({ "D/": { "um": 1, "dois": 1, "tres": 1 }, "solto": 1 });
  e = mover(e, ["c:um"], "D", { lugar: "inicio" }).estado;
  const antes = JSON.stringify(e.itens.filter((x) => x.pastaId === "D"));
  const r = mover(e, ["c:solto"], "D");
  t.igual("chegar sem lugar: uma linha só", [Object.keys(r.itens), JSON.stringify(r.estado.itens.filter((x) => x.pastaId === "D" && x.chave !== "c:solto"))], [["c:solto"], antes]);
}

t.grupo("Pastas: criar e renomear");
{
  const e = farol();
  t.igual("nome repetido entre irmãs: recusa", A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "nova", nome: " relíquias " }, para: "" }).erro, "pasta_repetida");
  t.ok("o mesmo nome em outro diretório: pode", A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "nova", nome: "Relíquias" }, para: "CampanhadoFarol" }).ok);
  t.igual("dentro de uma que não existe: recusa", A.aplicar(e, { tipo: "criar_pasta", pasta: { id: "nova", nome: "X" }, para: "nada" }).erro, "pasta_nao_encontrada");
  t.igual("renomear para o nome de uma irmã: recusa", A.aplicar(e, { tipo: "renomear_pasta", pastaId: "CampanhadoFarol_Armas", nome: "Rituais" }).erro, "pasta_repetida");
  const r = A.aplicar(e, { tipo: "renomear_pasta", pastaId: "CampanhadoFarol_Armas", nome: "ARMAS" });
  t.igual("trocar só a caixa: pode, e só o nome muda", [r.ok, r.pastas], [true, { CampanhadoFarol_Armas: { paiId: "CampanhadoFarol", posicao: null, nome: "ARMAS" } }]);
}

t.grupo("Excluir a pasta e manter o conteúdo (exemplo C)");
{
  const r = A.aplicar(farol(), { tipo: "excluir_pasta", pastaId: "CampanhadoFarol" });
  t.igual("Armas e Rituais sobem para a raiz, inteiras", escrever(r.estado),
    "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Relíquias(Medalhão de Vidro)");
  t.igual("só saiu uma pasta, e nenhuma criação", [r.excluidas, r.removidos, r.liberados], [["CampanhadoFarol"], [], 2]);
  const s = A.aplicar(farol(), { tipo: "excluir_pasta", pastaId: "CampanhadoFarol_Rituais" });
  t.igual("numa subpasta, sobem só um nível", s.estado.itens.filter((x) => x.pastaId === "CampanhadoFarol").map((x) => x.nome).sort(), ["Ecos do Abismo", "Luz do Farol"]);
  const c = A.aplicar(montar({ "Fora/": { "Armas/": {} }, "Armas/": {} }), { tipo: "excluir_pasta", pastaId: "Fora" });
  t.igual("subir com nome repetido: conflito antes de qualquer coisa", [c.erro, c.conflitos[0].id, c.conflitos[0].sugestao], ["nomes_em_conflito", "Fora_Armas", "Armas (2)"]);
  t.ok("o nome da própria pasta que sai não conta", A.aplicar(montar({ "Armas/": { "Armas/": {} } }), { tipo: "excluir_pasta", pastaId: "Armas" }).ok);
  let e = montar({ "A/": {}, "M/": { "dois": 1, "um": 1 }, "Z/": {} });
  e = mover(e, ["c:um"], "M", { lugar: "inicio" }).estado;
  t.igual("na ordem que tinham, no lugar da pasta", escrever(A.aplicar(e, { tipo: "excluir_pasta", pastaId: "M" }).estado), "A() um dois Z()");
  t.igual("a pasta que outra tela moveu: pergunta", A.aplicar(farol(), { tipo: "excluir_pasta", pastaId: "Relquias", mexidos: { "p:Relquias": true } }).erro, "organizacao_mudou");
}

t.grupo("Excluir a pasta e todo o conteúdo (exemplo D)");
{
  const e = farol(), a = A.alvos(e, [P("CampanhadoFarol")]);
  t.igual("três pastas, três criações próprias e um favorito", [a.pastas.length, a.criacoes.slice().sort(), a.favoritos], [3, ["EspingardaAntiga", "LuzdoFarol", "RevlverdaViglia"], ["EcosdoAbismo"]]);
  const soIds = (a) => ({ pastas: a.pastas, criacoes: a.criacoes, favoritos: a.favoritos });
  t.igual("na ordem em que aparecem na biblioteca, qualquer que seja a da planilha", soIds(A.alvos({ pastas: e.pastas.slice().reverse(), itens: e.itens.slice().reverse() }, [P("CampanhadoFarol")])),
    { pastas: ["CampanhadoFarol", "CampanhadoFarol_Armas", "CampanhadoFarol_Rituais"], criacoes: ["EspingardaAntiga", "RevlverdaViglia", "LuzdoFarol"], favoritos: ["EcosdoAbismo"] });
  const r = A.aplicar(e, { tipo: "excluir", itens: [P("CampanhadoFarol")] });
  t.igual("o resto fica", escrever(r.estado), "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Relíquias(Medalhão de Vidro)");
  t.igual("a pasta e algo de dentro marcados juntos: cada um uma vez", A.alvos(e, [P("CampanhadoFarol"), P("CampanhadoFarol_Armas"), "c:LuzdoFarol", "c:LuzdoFarol"]).criacoes.length, 3);
  t.igual("o que já não existe não conta, e a conta diz quantos eram", [soIds(A.alvos(e, ["c:nada", P("nada")])), A.alvos(e, ["c:nada", P("nada"), "c:nada"]).ausentes], [{ pastas: [], criacoes: [], favoritos: [] }, 2]);
}

t.grupo("Favoritos");
{
  const e = farol();
  const r = A.aplicar(e, { tipo: "favoritar", itens: [{ chave: "f:Novo", nome: "Novo" }, { chave: "f:EcosdoAbismo", nome: "Ecos" }], para: "Relquias" });
  t.igual("entra só quem ainda não era, na pasta pedida", [r.novos, r.movidos], [[{ chave: "f:Novo", pastaId: "Relquias", posicao: null }], ["f:Novo"]]);
  t.ok("os dois já eram: nada muda", !A.aplicar(r.estado, { tipo: "favoritar", itens: [{ chave: "f:Novo" }, { chave: "f:EcosdoAbismo" }], para: "" }).mudou);
  const d = A.aplicar(e, { tipo: "desfavoritar", itens: ["f:EcosdoAbismo", "c:LuzdoFarol"] });
  t.igual("desfavoritar tira a referência, e nunca uma criação própria", d.removidos, ["f:EcosdoAbismo"]);
}

/* =====================================================================
   A VERSÃO LEVE
   ===================================================================== */

const L = globalThis.RAMAHomebrewLeve, AD = globalThis.RAMAHomebrewAdaptadores, CR = globalThis.RAMACriaturas, RT = globalThis.RAMAOrdemRituais || globalThis.RAMARituais;
const pagina = await ler("js/paginas/homebrew.js");
/* As funções da página que dizem o que a linha mostra e o que se pesquisa,
   extraídas pelo nome. */
function funcao(nome) {
  const i = pagina.indexOf("  function " + nome + "(");
  if (i < 0) throw new Error("a página não tem " + nome);
  const fim = pagina.indexOf("\n  }\n", i), umaLinha = pagina.indexOf("\n", i);
  return pagina.slice(i, pagina.slice(i, umaLinha).trimEnd().endsWith("}") && pagina.slice(i, umaLinha).includes("{ ") ? umaLinha : fim + 4);
}
const tela = new Function("global", "U", "F", "AD", "RT", "SUBTIPOS_DE_PODER",
  "var fichas = null; function nomeDoSistema(s) { return s; }\n" + ["fichaDaBusca", "textoDaBusca", "resumoDe", "resumoDaCriatura", "rotuloDe", "rotuloDoTipo", "categoria", "simboloDoRitual"].map(funcao).join("\n") +
  "\nreturn { fichaDaBusca: fichaDaBusca, textoDaBusca: textoDaBusca, resumoDe: resumoDe, rotuloDe: rotuloDe, categoria: categoria };")(globalThis, globalThis.RAMAUtil, globalThis.RAMAFicha, () => AD, () => RT, ["poder"]);
const vista = (r) => JSON.stringify([(({ sistema, grupo, subtipo }) => ({ sistema, grupo, subtipo }))(tela.fichaDaBusca(r)), tela.rotuloDe(r), tela.resumoDe(r), tela.categoria(r), tela.textoDaBusca(r), r.etiqueta || null, r.pacote || null]);
const daLista = (r) => Object.assign(JSON.parse(JSON.stringify(L.de(r))), { id: r.id, nome: r.nome, tipo: r.tipo });

t.grupo("A versão leve diz o mesmo que o registro inteiro");
const longo = "Texto comprido de regra, com condição, exceção e exemplo. ".repeat(40);
const cheio = (i) => ({ id: "efeito-" + i, nome: "Efeito " + i, texto: longo, descricao: longo, valor: i, alvo: "forca", tipo: "bonus" });
/* Um `def` com tudo o que os resumos leem, e pesado. */
const DEF = {
  dano: "2d6", margem: 19, mult: 3, defesa: 4, disciplinas: ["a", "b"], poderesHb: [cheio(1), cheio(2), cheio(3)], habilidadesUnicas: [cheio(1), cheio(2)], pericias: ["luta", "pontaria"], poderes: [cheio(1)], poderesProprios: [cheio(1), cheio(2)],
  efeitos: [cheio(1), cheio(2), cheio(3), cheio(4)], niveis: ["a", "b", "c"], tipo: "leve", cla: "brujah", estresse: 2, iniciativa: 3, estilos: { corte: 2, impacto: 1 }, mod: { forca: 1 }, escolha: "um", bonus: 2, durabilidade: 5, arma: "faca",
  chave: "hbx-1234abcd-nome", armadura: 2, circulo: 2, cura: "1d6", grupoT20: "combate", acao: "completa", unico: { nome: "Único", texto: longo }, pv: { inicial: 16, nivel: 4 }, pm: 4, magias: { tipo: "arcana", lista: [cheio(1)] }, energia: 3, tamanho: "medio",
  habilidades: [{ id: "corpo", texto: longo }, { id: "h1", texto: longo }, { id: "h2", texto: longo }], categoria: 2, espacos: 1, critico: 19, multiplicador: 2, elemento: "sangue", permiteAfinidade: true, classe: "combatente", classeHomebrewNome: "Vigia",
  periciasAEscolher: 2, poder: { nome: "P", texto: longo }, pvInicial: { base: 20, atributo: "vig" }, patentes: [cheio(1)], atributo: "forca", resumo: "Resumo curto.", narrativo: "Texto", valor: 2, sucesso: 1, nivel: 2, disciplina: "auspicios", raridade: "raro",
};
{
  let diferentes = [], total = 0, pesados = [];
  Object.keys(AD.SISTEMAS).forEach((s) => ["item", "habilidade", "estrutural"].forEach((g) => AD.subtipos(s, g).forEach((spec) => {
    const tipo = g === "estrutural" ? spec.chave : g === "habilidade" ? "habilidade" : "item";
    [{}, DEF].forEach((def) => {
      const r = { id: "leve-" + s + "-" + spec.chave, tipo, nome: "Criação de " + spec.chave, sistema: s, descricao: "Descrição de teste. " + (def === DEF ? longo : ""), etiqueta: { texto: "Raro", cor: "#aa3311" }, pacote: { id: "pacote-1", nome: "Pacote", rev: 2 },
        modelo: { versao: 1, sistema: s, grupo: g, subtipo: spec.chave, def: JSON.parse(JSON.stringify(def)) } };
      total++;
      let a, b;
      try { a = vista(r); b = vista(daLista(r)); } catch (e) { a = e.message; b = null; }
      if (a !== b) diferentes.push(s + "/" + g + "/" + spec.chave + " " + (def === DEF ? "cheio" : "vazio") + ": " + a + " × " + b);
      if (JSON.stringify(L.de(r)).length > 9000) pesados.push(s + "/" + spec.chave + " " + JSON.stringify(L.de(r)).length);
    });
  })));
  t.ok("em todo sistema e tipo do Homebrew (" + total + " exemplos)", total > 100 && !diferentes.length, diferentes.slice(0, 3).join("\n         "));
  t.ok("e nunca passa de 9 mil caracteres, nem com o registro enorme", !pesados.length, pesados.slice(0, 5).join(", "));
}
{
  const antigos = [
    { tipo: "arma", dano: "1d8", danoExtra: "1d4", critico: 19, multiplicador: 3, efeitos: [cheio(1), cheio(2)] },
    { tipo: "armadura", defesa: 5 }, { tipo: "mochila", reducaoPeso: 2.5 }, { tipo: "item", peso: 1.5 },
    { tipo: "ritual", elemento: "sangue", circulo: 2, execucao: "Padrão", formas: [cheio(1)] },
    { tipo: "ritual", ordem: { elemento: "morte", elementos: ["morte", "sangue"], todosOsElementos: true }, circulo: 1, catalogoId: "op.ritual.cicatrizacao" },
    { tipo: "habilidade", origem: "Origem" },
    { tipo: "criatura", status: [{ id: "vida", nome: "PV", atual: 10, maximo: 80 }], atributos: { forca: 3 }, habilidades: [cheio(1), cheio(2)] },
    { tipo: "criatura", sistema: "ordem", ordem: { vd: 120, elementos: ["sangue", "medo"], tamanho: "Grande", tipo: "Criatura", habilidades: [cheio(1), cheio(2), cheio(3)] }, status: [{ id: "san", maximo: 1 }, { id: "vida", nome: "PV", atual: 1, maximo: 300 }] },
    { tipo: "criatura", sistema: "ordem", ordem: { nivel: "Cultista", elementos: [] }, status: [{ id: "vida", maximo: 20 }] },
    { tipo: "criatura", sistema: "tormenta20", tormenta20: { nd: "1/4", pv: 12, ataques: [cheio(1)] } },
    { tipo: "criatura", sistema: "goblins", goblins: { vitalidade: 5 } }, { tipo: "criatura", sistema: "vampiro", vampiro: { vitalidade: 7 } },
    { tipo: "criatura", sistema: "oblivio", oblivio: { grau: 2, dano: "1d6" } }, { tipo: "criatura", sistema: "ordem2", ordem2: { pv: 30, rd: 5, atributos: { forca: 2 } } },
    { tipo: "criatura", sistema: "hda", hda: { tipo: "principal", tamanho: "grande", atributos: { forca: 4 }, proezas: [] } },
  ].map((r, i) => Object.assign({ id: "antigo-" + i, nome: "Antiga " + i, descricao: longo }, r));
  const ruins = antigos.filter((r) => { try { return vista(r) !== vista(daLista(r)); } catch (e) { return true; } });
  t.ok("nos registros sem modelo e nas criaturas de cada sistema (" + antigos.length + ")", !ruins.length, ruins.map((r) => r.nome + ": " + vista(r).slice(0, 300) + " × " + vista(daLista(r)).slice(0, 300)).slice(0, 2).join("\n"));
}
{
  const pesada = { id: "x", tipo: "criatura", nome: "Enorme", descricao: "Curta", imagem: "data:image/png;base64,AAAA", retrato: "data:image/png;base64,AAAA", ordem: { vd: 10, habilidades: Array.from({ length: 80 }, (_, i) => cheio(i)) } };
  const leve = L.de(pesada);
  t.ok("imagem embutida não entra", !JSON.stringify(leve).includes("data:image"));
  t.ok("de uma ficha de " + Math.round(JSON.stringify(pesada).length / 1024) + " KB para menos de 6 KB", JSON.stringify(leve).length < 6000, String(JSON.stringify(leve).length));
  t.igual("a descrição vai inteira até o limite", L.de({ descricao: "d".repeat(5000) }).descricao.length, L.DESCRICAO);
  t.igual("nada para enxugar também serve", [L.de(null), L.de("x"), L.de([])], [{}, {}, {}]);
}
{
  const trilha = { nome: "Trilha", modelo: { sistema: "ordem", grupo: "estrutural", subtipo: "trilha", def: { classe: "hbc-0123456789ab-vigia", poderes: [{ id: "hbp-fedcba98-golpe" }] } } };
  const leve = L.de(trilha);
  t.igual("reconhece a criação que ela usa, pelo id curto da chave", L.usa(leve, ["01234567-89ab-cdef-0000-000000000000", "fedcba98-7654-3210-0000-000000000000", "aaaaaaaa-0000-0000-0000-000000000000"]),
    ["01234567-89ab-cdef-0000-000000000000", "fedcba98-7654-3210-0000-000000000000"]);
  t.igual("e não inventa ligação", L.usa(L.de({ descricao: "sem chaves" }), ["01234567-89ab-cdef-0000-000000000000"]), []);
}

t.grupo("As cópias no servidor");
const biblioteca = await ler("backend/HomebrewBiblioteca.gs");
for (const c of ["js/homebrew-arvore.js", "js/homebrew-leve.js"]) {
  const i = biblioteca.indexOf("/* >>> " + c + " */"), f = biblioteca.indexOf("/* <<< " + c + " */");
  t.ok(c + " é a mesma nos dois lados", i > 0 && f > i && biblioteca.slice(i, f).includes((await ler(c)).trim()));
}

console.log(falharam ? `\n${VERMELHO}${falharam} falharam${FIM}, ${passaram} passaram` : `\n${VERDE}Todos os ${passaram} testes passaram.${FIM}`);
if (falharam) Deno.exit(1);
