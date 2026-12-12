/* =====================================================================
   R.A.M.A. — testes da Ajuda e dos tutoriais (sem navegador)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ajuda.js

   Confere o conteúdo, não a tela: artigos com id único e relacionados
   que existem; todo bloco com a fonte dele (livro com nome e edição;
   página só no formato impresso, nunca estimada); a busca por tarefa e
   por sintoma; um tutorial (artigo + percurso + ficha de exemplo) para
   cada sistema registrado em js/sistemas.js, e cada ficha de exemplo
   normalizando no próprio sistema; o "Ajuda desta tela" apontando para
   guias que existem; o roteiro do tutorial inicial, com o que cada prática
   aceita e o que corrige; e as poses do assistente com as reservas.
   ===================================================================== */

import { carregarMotores, demoGravada, preservarCriacao, receitas } from "./gerar-demos-ajuda.js";

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0; const falhas = [];
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(nome, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); } else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
};
const RAIZ = new URL("../", import.meta.url);

await carregarMotores();
(0, eval)(await Deno.readTextFile(new URL("js/ajuda/artigos.js", RAIZ)));
const A = globalThis.RAMAAjuda;
const S = globalThis.RAMASistemas;

console.log(`${FORTE}R.A.M.A. — Ajuda e tutoriais${FIM}`);

t.grupo("Artigos");
const ids = A.ARTIGOS.map((a) => a.id);
t.ok("ids únicos", new Set(ids).size === ids.length);
t.ok("área conhecida em todo artigo", A.ARTIGOS.every((a) => A.AREAS.some((x) => x.chave === a.area)));
t.ok("relacionados apontam para artigos que existem", A.ARTIGOS.every((a) => (a.relacionados || []).every((r) => ids.includes(r))), A.ARTIGOS.filter((a) => (a.relacionados || []).some((r) => !ids.includes(r))).map((a) => a.id).join(","));
t.ok("todo artigo tem título, resumo e termos", A.ARTIGOS.every((a) => a.titulo && a.resumo && (a.termos || []).length));
t.ok("cada área principal tem guias", ["personagens", "campanhas", "catalogo", "homebrew", "perfil", "faq", "primeiros-passos"].every((ar) => A.ARTIGOS.some((a) => a.area === ar)));

t.grupo("Fontes");
const blocos = A.ARTIGOS.flatMap((a) => a.blocos.map((b) => ({ a, b })));
t.ok("todo bloco diz a fonte", blocos.every(({ b }) => b.fonte), blocos.filter(({ b }) => !b.fonte).map(({ a }) => a.id).join(","));
const livros = blocos.filter(({ b }) => !b.fonte.rama);
t.ok("fonte de livro tem nome", livros.every(({ b }) => b.fonte.livro && b.fonte.livro.length > 5));
t.ok("página no formato impresso (p. N, p. N–M, p. N, N e N)", livros.every(({ b }) => !b.fonte.paginas || /^p\. \d+([–-]\d+)?((, \d+([–-]\d+)?)*( e \d+([–-]\d+)?)?)$/.test(b.fonte.paginas)), livros.filter(({ b }) => b.fonte.paginas && !/^p\. \d/.test(b.fonte.paginas)).map(({ b }) => b.fonte.paginas).join("; "));
t.ok("nenhuma página estimada", !JSON.stringify(A.ARTIGOS).match(/aprox|cerca de p|~ ?p\./i));
t.ok("sem página: só o livro e uma seção", livros.every(({ b }) => b.fonte.paginas || b.fonte.secao || b.fonte.interpretacao));
t.ok("conteúdo de fã marcado como tal", livros.filter(({ b }) => /Melhor Amigo/.test(b.fonte.livro)).every(({ b }) => b.fonte.fa) && /fã, não oficial/.test(A.textoDaFonte({ livro: "X", fa: true })));
t.ok("interpretação do RAMA marcada", /Interpretação do RAMA/.test(A.textoDaFonte(blocos.find(({ b }) => b.fonte.interpretacao).b.fonte)));
t.ok("trecho de plataforma: Funcionamento do RAMA", A.textoDaFonte({ rama: true }) === "Funcionamento do RAMA");
const ritual = A.artigo("adicionar-ritual");
t.ok("artigo com regras de fontes diferentes: cada trecho com a sua", new Set(ritual.blocos.map((b) => A.textoDaFonte(b.fonte))).size === ritual.blocos.length);
t.ok("Ordem II explica os playtests e a regra unificada", (() => { const o2 = A.artigo("tutorial-ordem2"); return o2.blocos.some((b) => /Alpha/.test(b.fonte.livro || "")) && o2.blocos.some((b) => /Beta/.test(b.fonte.livro || "")) && o2.blocos.some((b) => b.fonte.interpretacao); })());

t.grupo("Busca por tarefa e sintoma");
const primeiro = (q) => (A.buscar(q)[0] || {}).id;
const entre = (q, id, n) => A.buscar(q).slice(0, n || 3).some((a) => a.id === id);
t.ok("“compartilhar” → Compartilhar uma ficha", primeiro("compartilhar") === "compartilhar-ficha");
t.ok("“mestre” → Começar como mestre", entre("mestre", "comecar-mestre", 2));
t.ok("“compartilhar com o mestre” → vínculo e compartilhamento", entre("compartilhar com o mestre", "vincular-personagem") && entre("compartilhar com o mestre", "compartilhar-ficha"));
t.ok("“não consigo editar” → o sintoma", primeiro("não consigo editar") === "faq-nao-consigo-editar");
t.ok("“nao consigo editar” sem acento também", primeiro("nao consigo editar") === "faq-nao-consigo-editar");
t.ok("“somente leitura” → o sintoma", primeiro("somente leitura") === "faq-nao-consigo-editar");
t.ok("“importar ficha” → Importar e exportar", primeiro("importar ficha") === "importar-ficha");
t.ok("“adicionar ritual” → Adicionar ritual", primeiro("adicionar ritual") === "adicionar-ritual");
t.ok("“vampiro” acha o tutorial do sistema", entre("vampiro", "tutorial-vampiro", 2));
t.ok("busca sem resultado volta vazia (a tela oferece caminhos)", A.buscar("qwertyzx").length === 0);

t.grupo("Tutoriais por sistema");
const sistemas = S.lista().map((s) => s.id);
globalThis.document = globalThis.document || {};
(0, eval)(await Deno.readTextFile(new URL("js/ajuda/tutoriais-sistemas.js", RAIZ)));
(0, eval)(await Deno.readTextFile(new URL("js/ajuda/demos.js", RAIZ)));
const TS = globalThis.RAMAAjudaTutoriaisSistemas;
for (const id of sistemas) {
  const art = A.artigo("tutorial-" + id);
  const p = TS.percurso(id);
  /* Cursos em capítulos (testes/executar-tutorial-<sistema>.js). */
  if (A.CAPITULOS[id]) t.ok(S.de(id).nome + ": artigo com os capítulos, sem percurso simples", art.capitulos === id && A.CAPITULOS[id].length >= 5 && !p);
  else t.ok(S.de(id).nome + (S.de(id).edicao ? " (" + S.de(id).edicao + ")" : "") + ": artigo, percurso com etapa de teste e fim", !!art && !!p && p.passos.length >= 4 && p.passos.some((x) => x.id === "teste") && p.passos[p.passos.length - 1].final);
  t.ok("  o artigo aponta para a ficha de exemplo do sistema", (art.acoes || []).some((x) => x.href === "ficha/?demo=" + id));
  t.ok("  o nome no artigo traz a edição", !S.de(id).edicao || art.titulo.includes(S.de(id).edicao.replace("3ª ed.", "3ª ed")) || art.titulo.includes(S.de(id).edicao), art.titulo);
}
t.ok("nenhum percurso para sistema que não existe", TS.SISTEMAS.every((id) => sistemas.includes(id)));

t.grupo("Fichas de exemplo");
const F = globalThis.RAMAFicha;
const r = receitas();
for (const id of Object.keys(r)) {
  const arq = JSON.parse(await Deno.readTextFile(new URL("assets/ajuda/demos/" + id + ".json", RAIZ)));
  const n = F.normalizarFicha(JSON.parse(JSON.stringify(arq.ficha)));
  t.ok(id + ": o arquivo normaliza no próprio sistema", n.tipoFicha === id && F.sistemaDe(n).id === id && !!n[S.de(id).ficha.bloco]);
  t.ok("  está em dia com o gerador (schema e motor)", arq.ficha.schemaVersion === F.VERSAO_SCHEMA, "rode testes/gerar-demos-ajuda.js");
  if (arq.foto) t.ok("  a foto existe no projeto", await Deno.stat(new URL(arq.foto, RAIZ)).then(() => true, () => false));
}
t.ok("todo sistema com motor tem ficha de exemplo", sistemas.filter((id) => id !== "universal").every((id) => Object.keys(r).includes(id)));
const U = globalThis.RAMAAjudaDemos.universal();
t.ok("Universal do tutorial inicial: atributos, recursos, perícias, habilidades e itens preenchidos",
  U.ficha.tipoFicha === "universal" && U.ficha.atributos.some((a) => a.valor > 0) && U.ficha.status.every((s) => s.maximo > 0) &&
  U.ficha.pericias.length >= 6 && globalThis.RAMAHabilidades.contar(U.ficha.habilidades).habilidades >= 3 && U.ficha.inventario.itens.length >= 5);
t.ok("  a arma usa uma perícia da ficha", U.ficha.inventario.itens.some((i) => i.tipo === "arma" && U.ficha.pericias.some((p) => p.id === i.periciaId)));
t.ok("  cada abertura é uma demonstração nova (ids novos)", globalThis.RAMAAjudaDemos.universal().ficha.pericias[0].id !== U.ficha.pericias[0].id);

t.grupo("Ajuda desta tela e tutorial inicial");
const app = await Deno.readTextFile(new URL("js/app.js", RAIZ));
const mapa = app.match(/AJUDA_DA_SECAO = \{([^}]*)\}/)[1];
const destinos = [...mapa.matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
t.ok("cada seção aponta para um guia que existe", destinos.length >= 6 && destinos.every((d) => ids.includes(d)), destinos.filter((d) => !ids.includes(d)).join(","));
const ficha = await Deno.readTextFile(new URL("js/paginas/ficha.js", RAIZ));
t.ok("a ficha aponta para um guia que existe", ids.includes(ficha.match(/definirAjuda\("([a-z0-9-]+)"\)/)[1]));
t.ok("Ajuda na navegação principal", /chave: "ajuda",\s+rotulo: "Ajuda"/.test(app));
globalThis.RAMAAuth = { tutorialPendente: () => true };
(0, eval)(await Deno.readTextFile(new URL("js/ajuda/tutorial-inicial.js", RAIZ)));
const TI = globalThis.RAMAAjudaTutorialInicial;
const passos = TI.passos({ revisao: false });
const etapa = (id) => passos.find((p) => p.id === id);
t.ok("doze etapas com id único, a última com a conclusão", passos.length === 12 && new Set(passos.map((p) => p.id)).size === 12 && passos[11].final && passos[11].id === "conclusao");
t.ok("uma tarefa por prática; só abertura, áreas e conclusão são sem tarefa", passos.filter((p) => !p.tarefa).map((p) => p.id).join() === "boas-vindas,areas,conclusao");
t.ok("toda prática feita na ficha tem dica e reconhece quando falta o controle", ["recurso", "rolagem", "habilidade", "item"].every((id) => etapa(id).dica && etapa(id).disponivel));
t.ok("a abertura fala do livro do sistema e do modelo livre", /livro ou o PDF/.test(passos[0].texto.join(" ")) && /modelo é livre/.test(passos[0].texto.join(" ")));

/* Uma página de mentira: o bastante para as etapas ouvirem a ficha. */
function ensaio(p) {
  const r = { feito: 0, corrigir: [], orientar: [] }, ouvintes = [];
  const api = {
    feito: () => r.feito++, corrigir: (x) => r.corrigir.push(x), orientar: (x) => r.orientar.push(x),
    destacar() {}, redesenhar() {}, jaFeito: () => r.feito > 0, ouvir: (tipo, fn) => ouvintes.push([tipo, fn]),
  };
  if (p.aoEntrar) p.aoEntrar(api);
  if (p.esperar) p.esperar(api);
  r.emitir = (tipo, d) => ouvintes.filter((o) => o[0] === tipo).forEach((o) => o[1](Object.assign({ tipo }, d)));
  return r;
}
const fichaDemo = globalThis.RAMAAjudaDemos.universal().ficha;
let abaDemo = "geral", modoDemo = "normal";
globalThis.document.querySelector = () => null;
globalThis.document.querySelectorAll = () => [];
globalThis.RAMAFichaDemo = { ctx: () => ({ ficha: fichaDemo }), aba: () => abaDemo, modo: () => modoDemo };
const status = (n) => fichaDemo.status.find((x) => x.nome === n);

const rec = ensaio(etapa("recurso"));
status("PE").atual--; rec.emitir("alterou", {});
t.ok("PV: mexer em outro recurso não conclui nem repreende", !rec.feito && !rec.corrigir.length);
status("PV").atual++; rec.emitir("alterou", {});
t.ok("  subir o PV explica e deixa tentar de novo", !rec.feito && rec.corrigir.length === 1);
status("PV").atual--; rec.emitir("alterou", {});
t.ok("  tirar 1 conclui", rec.feito === 1);

const rol = ensaio(etapa("rolagem"));
rol.emitir("aba", { aba: "inventario" });
t.ok("rolagem: explorar outra aba não é erro", !rol.feito && !rol.corrigir.length && !rol.orientar.length);
abaDemo = "pericias";
rol.emitir("rolagem", { aba: "pericias", nome: "Percepção (PRE)", resultado: { total: 9, natural: 4, rolagens: [4] } });
t.ok("  outra perícia orienta, sem corrigir nem concluir", !rol.feito && !rol.corrigir.length && rol.orientar.length === 1);
rol.emitir("rolagem", { aba: "pericias", nome: "Investigação (INT)", resultado: { total: 6, natural: 1, rolagens: [1, 1, 1] } });
t.ok("  Investigação com resultado baixo conclui, sem correção", rol.feito === 1 && !rol.corrigir.length);
t.ok("  o resultado lido separa total, dado e bônus", (() => { const x = TI.lerRolagem({ total: 22, natural: 17, rolagens: [13, 17, 6] }); return x.total === 22 && x.dado === 17 && x.somado === 5; })());

const mod = ensaio(etapa("modos"));
mod.emitir("modo", { modo: "normal" });
t.ok("modos: só conclui depois de ir a Edição e voltar", !mod.feito && (mod.emitir("modo", { modo: "edicao" }), !mod.feito) && (mod.emitir("modo", { modo: "normal" }), mod.feito === 1));

fichaDemo.status = fichaDemo.status.filter((x) => x.nome !== "PV");
t.ok("recurso apagado na demonstração: a etapa sabe que falta", etapa("recurso").disponivel() === false);

const fonteTI = await Deno.readTextFile(new URL("js/ajuda/tutorial-inicial.js", RAIZ));
t.ok("permissão: Leitor é a resposta; Editor tem motivo", /valor: "leitor", rotulo: "Leitor", certa: true/.test(fonteTI) && /valor: "editor", rotulo: "Editor", motivo:/.test(fonteTI));
t.ok("a busca praticada aponta para um guia que existe", ids.includes("compartilhar-ficha") && /a\.id === "compartilhar-ficha"/.test(fonteTI));
const motor = await Deno.readTextFile(new URL("js/tutorial.js", RAIZ));
t.ok("nenhum progresso intermediário é guardado", !/localStorage|sessionStorage/.test(fonteTI + motor));

t.grupo("Assistente dos tutoriais");
(0, eval)(await Deno.readTextFile(new URL("js/ajuda/assistente.js", RAIZ)));
const X = globalThis.RAMAAssistente, skin = X.atual();
const FINS = ["esperar", "falar", "apontar", "corrigir"];
t.ok("a skin atual tem uma pose própria para cada finalidade", new Set(FINS.map((f) => X.resolver(skin, f))).size === 4);
for (const c of Object.keys(skin.poses)) t.ok("  existe a arte de " + c, await Deno.stat(new URL(skin.poses[c].arquivo, RAIZ)).then(() => true, () => false));
const duas = { poses: { a: { arquivo: "a" }, b: { arquivo: "b" } }, finalidades: { esperar: "a", falar: "b" } };
t.ok("skin com duas poses: as outras finalidades usam a de falar", X.resolver(duas, "apontar") === "b" && X.resolver(duas, "corrigir") === "b");
t.ok("imagem que não carregou: a próxima assume", X.resolver(skin, "corrigir", { corrigindo: true }) === "falando");
t.ok("finalidade apontando para pose inexistente: cai na reserva", X.resolver({ poses: { z: { arquivo: "z" } }, finalidades: { falar: "x" }, reserva: "z" }, "falar") === "z");
t.ok("sem nenhuma arte: só o texto", X.resolver({ poses: {} }, "falar") === "");

t.grupo("Voltar ao destino pedido");
globalThis.location = { search: "?voltar=" + encodeURIComponent("ficha/?id=abc") };
t.igual = (n, a, b) => t.ok(n, a === b, a + " ≠ " + b);
t.igual("voltar: destino do próprio site é aceito", TI.destino(), "ficha/?id=abc");
for (const ruim of ["https://outro.site/", "//outro.site", "/ficha/?id=1", "ficha/?tutorial=inicial", "javascript:alert(1)"]) {
  globalThis.location = { search: "?voltar=" + encodeURIComponent(ruim) };
  t.igual("voltar: recusa " + ruim, TI.destino(), "");
}


t.grupo("Regenerar as demos preserva a data de criação");
{
  const nota = (quando, conteudo) => ({ id: "n", titulo: "T", conteudo, criadoEm: quando, atualizadoEm: quando });
  const demo = (quando, conteudo) => ({ criadoEm: quando, atualizadoEm: quando, anotacoes: { soltas: [nota(quando, conteudo)] } });
  const igual = preservarCriacao(demo("novo", "a"), demo("antigo", "a"));
  t.igual("demo existente: criadoEm fica, atualizadoEm muda", [igual.criadoEm, igual.atualizadoEm].join(), "antigo,novo");
  t.igual("  a nota que não mudou mantém as duas datas", [igual.anotacoes.soltas[0].criadoEm, igual.anotacoes.soltas[0].atualizadoEm].join(), "antigo,antigo");
  t.igual("  a que mudou atualiza só a segunda", Object.values(preservarCriacao(demo("novo", "b"), demo("antigo", "a")).anotacoes.soltas[0]).slice(3).join(), "antigo,novo");
  const inedita = preservarCriacao(demo("novo", "a"), await demoGravada(new URL("assets/ajuda/demos/nao-existe.json", RAIZ)));
  t.igual("demo inédita: as duas datas são as da geração", [inedita.criadoEm, inedita.atualizadoEm].join(), "novo,novo");
}

console.log(`\n${FORTE}${passaram} ok${FIM}${falharam ? `, ${VERMELHO}${falharam} falharam${FIM}: ${falhas.join("; ")}` : ""}`);
if (falharam) Deno.exit(1);
