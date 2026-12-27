/* =====================================================================
   R.A.M.A. — testes da organização da página Personagens (v2.26)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-pastas.js

   O registro de sistemas (js/sistemas.js) e a conta da listagem
   (js/personagens-organizacao.js): pasta aberta, busca, filtro de
   sistema, agrupamento, atalhos por sistema e estados vazios. Sem DOM e sem rede; dados
   sintéticos. O lado do servidor está em testes/pastas-backend.js.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { createElement: () => ({}), addEventListener() {}, querySelector: () => null };

for (const caminho of ["js/util.js", "js/sistemas.js", "js/personagens-organizacao.js"]) {
  (0, eval)(await Deno.readTextFile(new URL("../" + caminho, import.meta.url)));
}

const S = globalThis.RAMASistemas;
const O = globalThis.RAMAOrganizacaoPersonagens;

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  igual(nome, obtido, esperado) {
    const a = JSON.stringify(obtido), b = JSON.stringify(esperado);
    t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`);
  },
};

/* ---------- registro de sistemas ---------- */

t.grupo("Registro de sistemas");
t.igual("Ordem Paranormal é conhecido", [S.de("ordem").nome, S.de("ordem").conhecido], ["Ordem Paranormal", true]);
t.igual("Universal é conhecido", [S.de("universal").nome, S.de("universal").antigo], ["Universal", false]);
t.igual("ficha antiga (vazio) segue a compatibilidade: universal, marcada como antiga", [S.de("").id, S.de("").antigo, S.de(undefined).id, S.de(null).id], ["universal", true, "universal", "universal"]);
const futuro = S.de("Sistema-Futuro");
t.igual("identificador desconhecido fica com o próprio id", [futuro.id, futuro.conhecido], ["sistema-futuro", false]);
t.ok("  e com nome que diz que não é reconhecido", /não reconhecido/.test(futuro.nome) && futuro.nome.indexOf("sistema-futuro") >= 0);
t.igual("a lista traz os conhecidos na ordem de exibição", S.lista().map((s) => s.id), ["ordem", "ordem2", "oblivio", "vampiro", "goblins", "brutal", "tormenta20", "hda", "universal"]);
t.igual("os desconhecidos vêm depois", [S.de("zeta"), S.de("universal"), S.de("alfa"), S.de("ordem")].sort(S.comparar).map((s) => s.id), ["ordem", "universal", "alfa", "zeta"]);

t.grupo("Registro de sistemas — capacidades (v4.0)");
t.ok("cada sistema conhecido declara as abas da ficha e o bloco fixo",
  S.lista().every((s) => s.ficha.abas.length > 0 && !!s.ficha.blocoSuperior && s.ficha.abas[0].chave === "geral"));
t.ok("cada sistema conhecido declara as ferramentas e mecânicas de campanha",
  S.lista().every((s) => Array.isArray(s.campanha.ferramentas) && Array.isArray(s.campanha.mecanicas) && !!s.campanha.mestre));
t.igual("o combate do núcleo vale em Ordem e Universal, não em Oblívio",
  ["ordem", "universal", "oblivio"].map((id) => S.temFerramenta(id, "combate")), [true, true, false]);
t.igual("a mesa da Testemunha é de Oblívio", [S.temFerramenta("oblivio", "oblivio"), S.donoDaFerramenta("oblivio")], [true, "oblivio"]);
t.igual("as mecânicas dos Arquivos Secretos são de Ordem", ["hexatombe", "hacking", "perigos"].map(S.donoDaFerramenta), ["ordem", "ordem", "ordem"]);
t.ok("nenhuma mecânica tem dois donos", (() => {
  const vistas = {};
  return S.lista().every((s) => s.campanha.mecanicas.concat(s.campanha.ferramentas.map((c) => ({ chave: c }))).every((m) => {
    if (vistas[m.chave] && vistas[m.chave] !== s.id && m.chave !== "combate") return false;
    vistas[m.chave] = s.id;
    return true;
  }));
})());
t.igual("sistema desconhecido: nenhuma ferramenta, nenhuma aba", [S.de("sistema-futuro").campanha.ferramentas.length, S.de("sistema-futuro").ficha.abas.length, S.temFerramenta("sistema-futuro", "combate")], [0, 0, false]);
t.igual("campanha que diz o sistema: ele, sem herança", S.daCampanha({ sistema: "Universal" }).id + "/" + S.daCampanha({ sistema: "universal" }).herdado, "universal/false");
t.igual("campanha antiga (servidor sem o campo): Ordem, herdado", [S.daCampanha({}).id, S.daCampanha({}).herdado], ["ordem", true]);
t.igual("campanha antiga com a mesa de Oblívio da v3.0: Oblívio, herdado", [S.daCampanha({ oblivio: true }).id, S.daCampanha({ oblivio: true }).herdado], ["oblivio", true]);
t.igual("o servidor manda a herança: ela é respeitada", S.daCampanha({ sistema: "ordem", sistemaHerdado: true }).herdado, true);
t.igual("campanha de um sistema desconhecido não cai na regra antiga", S.daCampanha({ sistema: "sistema-futuro" }).id, "sistema-futuro");
t.ok("os nomes das ferramentas servem para explicar uma troca", S.nomeDaFerramenta("hexatombe") === "Hexatombe" && S.nomeDaFerramenta("oblivio") === "mesa da Testemunha");
t.igual("os tipos de ficha são os do registro", S.idsDeFicha(), ["ordem", "ordem2", "oblivio", "vampiro", "goblins", "brutal", "tormenta20", "hda", "universal"]);

/* ---------- dados sintéticos ---------- */

const PASTAS = [{ id: "sabado", nome: "Campanha de sábado" }, { id: "morto", nome: "Arquivo morto" }];
const base = () => [
  { id: "1", nome: "Lia Ordem", campanha: "Mesa", classe: "Combatente", origem: "Militar", sistema: "ordem", pastaId: "sabado" },
  { id: "2", nome: "Beto Livre", campanha: "", classe: "Bardo", origem: "", sistema: "universal", pastaId: "sabado" },
  { id: "3", nome: "Caio Antigo", campanha: "", classe: "", origem: "", sistema: "", pastaId: null },
  { id: "4", nome: "Duda Futura", campanha: "", classe: "", origem: "", sistema: "sistema-futuro", pastaId: null },
  { id: "5", nome: "Eva Ordem", campanha: "Outra", classe: "Ocultista", origem: "Acadêmico", sistema: "ordem", pastaId: null },
  { id: "6", nome: "Fábio Pendente", campanha: "", classe: "", origem: "", sistema: null, pastaId: "morto" },
];
const ids = (lista) => lista.map((p) => p.id);

t.grupo("Pasta aberta");
let r = base();
t.igual("Todos considera todas as pastas", ids(O.montar(r, PASTAS, { pasta: "todos" }).visiveis), ["1", "2", "3", "4", "5", "6"]);
t.igual("Sem pasta só os não organizados", ids(O.montar(r, PASTAS, { pasta: "sem-pasta" }).visiveis), ["3", "4", "5"]);
t.igual("abrir uma pasta restringe aos dela", ids(O.montar(r, PASTAS, { pasta: "sabado" }).visiveis), ["1", "2"]);
t.igual("pasta que não existe mais volta para Todos", O.montar(r, PASTAS, { pasta: "apagada" }).pasta, "todos");
t.igual("contagens por pasta", O.montar(r, PASTAS, {}).contagens, { todos: 6, semPasta: 3, porPasta: { sabado: 2, morto: 1 } });
t.igual("vínculo para pasta inexistente conta como Sem pasta", O.contagens([{ id: "x", pastaId: "sumiu" }], PASTAS).semPasta, 1);

t.grupo("Busca e sistema dentro da seleção");
t.igual("filtro Ordem dentro da pasta (uma pasta mistura sistemas)", ids(O.montar(r, PASTAS, { pasta: "sabado", sistema: "ordem" }).visiveis), ["1"]);
t.igual("filtro Universal inclui as fichas antigas", ids(O.montar(r, PASTAS, { pasta: "todos", sistema: "universal" }).visiveis), ["2", "3"]);
t.igual("filtro do sistema desconhecido", ids(O.montar(r, PASTAS, { pasta: "todos", sistema: "sistema-futuro" }).visiveis), ["4"]);
t.igual("busca por nome atua na seleção", ids(O.montar(r, PASTAS, { pasta: "sem-pasta", busca: "eva" }).visiveis), ["5"]);
t.igual("busca por campanha, classe e origem, sem acento", [
  ids(O.montar(r, PASTAS, { busca: "outra" }).visiveis),
  ids(O.montar(r, PASTAS, { busca: "bardo" }).visiveis),
  ids(O.montar(r, PASTAS, { busca: "academico" }).visiveis),
], [["5"], ["2"], ["5"]]);
t.igual("busca e sistema juntos", ids(O.montar(r, PASTAS, { busca: "ordem", sistema: "ordem", pasta: "sabado" }).visiveis), ["1"]);
t.igual("a busca não acha o que está fora da pasta aberta", ids(O.montar(r, PASTAS, { pasta: "sabado", busca: "eva" }).visiveis), []);

t.grupo("Agrupar por sistema");
const g = O.montar(r, PASTAS, { pasta: "todos", agrupar: true }).grupos;
t.igual("grupos na ordem do registro, desconhecido e pendente no fim", g.map((x) => x.sistema.id), ["ordem", "universal", "sistema-futuro", "?"]);
t.igual("cada grupo com os seus", g.map((x) => ids(x.itens)), [["1", "5"], ["2", "3"], ["4"], ["6"]]);
t.igual("agrupar dentro da pasta", O.montar(r, PASTAS, { pasta: "sabado", agrupar: true }).grupos.map((x) => x.sistema.id), ["ordem", "universal"]);
t.igual("agrupar com filtro: um grupo só", O.montar(r, PASTAS, { sistema: "ordem", agrupar: true }).grupos.length, 1);
t.ok("sem agrupar, não há grupos", O.montar(r, PASTAS, {}).grupos === null);
t.igual("o pendente é diferente da ficha antiga", [O.sistemaDe({ sistema: null }).pendente, O.sistemaDe({ sistema: "" }).id], [true, "universal"]);

t.grupo("Sistemas oferecidos no filtro");
const ofertas = O.montar(r, PASTAS, { pasta: "sabado" }).sistemas;
t.igual("os conhecidos sempre, com a contagem da seleção", ofertas.map((o) => [o.sistema.id, o.n]), [["ordem", 1], ["ordem2", 0], ["oblivio", 0], ["vampiro", 0], ["goblins", 0], ["brutal", 0], ["tormenta20", 0], ["hda", 0], ["universal", 1]]);
t.igual("os desconhecidos presentes entram", O.montar(r, PASTAS, { pasta: "todos" }).sistemas.map((o) => o.sistema.id), ["ordem", "ordem2", "oblivio", "vampiro", "goblins", "brutal", "tormenta20", "hda", "universal", "sistema-futuro", "?"]);

t.grupo("Estados vazios");
t.igual("sem nenhum personagem", O.montar([], PASTAS, {}).vazio, "nenhum");
t.igual("pasta vazia", O.montar(r, PASTAS.concat([{ id: "nova", nome: "Nova" }]), { pasta: "nova" }).vazio, "pasta");
t.igual("todos em pastas", O.montar(r.filter((p) => p.pastaId), PASTAS, { pasta: "sem-pasta" }).vazio, "sem-pasta");
t.igual("filtros sem resultado", O.montar(r, PASTAS, { busca: "ninguém com este nome" }).vazio, "filtros");
t.igual("com resultado, nenhum estado vazio", O.montar(r, PASTAS, {}).vazio, null);
t.ok("filtrando é sinalizado", O.montar(r, PASTAS, { busca: " x " }).filtrando && O.montar(r, PASTAS, { sistema: "ordem" }).filtrando && !O.montar(r, PASTAS, {}).filtrando);

t.grupo("Exibição em ícones (v2.35): contagens filtradas e prévia");
r = base();
t.ok("sem busca nem sistema, não há contagem filtrada", O.montar(r, PASTAS, {}).filtradas === null);
const cf = O.montar(r, PASTAS, { sistema: "ordem" }).filtradas;
t.igual("com o sistema: quantos de cada pasta passam", cf, { todos: 2, semPasta: 1, porPasta: { sabado: 1, morto: 0 } });
t.igual("  a mesma conta da lista aberta em cada pasta",
  [O.montar(r, PASTAS, { pasta: "sabado", sistema: "ordem" }).visiveis.length, O.montar(r, PASTAS, { pasta: "sem-pasta", sistema: "ordem" }).visiveis.length],
  [cf.porPasta.sabado, cf.semPasta]);
t.igual("busca também conta por pasta", O.montar(r, PASTAS, { busca: "ordem" }).filtradas.porPasta, { sabado: 1, morto: 0 });
t.igual("as contagens totais não mudam com o filtro", O.montar(r, PASTAS, { sistema: "ordem" }).contagens, O.montar(r, PASTAS, {}).contagens);
t.igual("prévia: os primeiros e quantos sobram", [ids(O.previa(r, 4).itens), O.previa(r, 4).resto], [["1", "2", "3", "4"], 2]);
t.igual("prévia de pasta vazia", [O.previa([], 4).itens.length, O.previa([], 4).resto], [0, 0]);
t.igual("prévia menor que o limite", [O.previa(r.slice(0, 2), 4).itens.length, O.previa(r.slice(0, 2), 4).resto], [2, 0]);

t.grupo("Atalhos por sistema: o exemplo do pedido");
/* Campanha A: 3 de Ordem e 2 de Vampiro; Campanha B: 4 de Ordem; sem
   pasta: 2 de Ordem e 1 de Hora de Aventura. */
const CAMP = [{ id: "A", nome: "Campanha A" }, { id: "B", nome: "Campanha B" }];
const mesa = () => [["ordem", "A", 3], ["vampiro", "A", 2], ["ordem", "B", 4], ["ordem", null, 2], ["hda", null, 1]]
  .flatMap(([sistema, pastaId, n]) => Array.from({ length: n }, (_, i) => ({ id: `${sistema}-${pastaId}-${i}`, nome: `Pessoa ${i} ${pastaId || "solta"}`, sistema, pastaId })));
let x = mesa();
const resumo = (lista, busca) => O.atalhos(lista, busca).map((a) => [a.sistema.id, a.n, a.total]);
t.igual("nove de Ordem, dois de Vampiro, um de Hora de Aventura", resumo(x), [["ordem", 9, 9], ["vampiro", 2, 2], ["hda", 1, 1]]);
const aberto = (e) => O.conferirAtalho(Object.assign({ pasta: "todos", busca: "", sistema: "", porSistema: "", guardado: "" }, e), x, true);
let e = aberto({ pasta: "A", porSistema: "ordem" });
const nove = O.montar(x, CAMP, e).visiveis;
t.igual("o atalho aberto mostra os nove, uma vez cada, com e sem pasta", [nove.length, new Set(ids(nove)).size, nove.filter((p) => !p.pastaId).length], [9, 9, 2]);
x[0].pastaId = "B";
t.igual("mover um deles de pasta não muda a contagem", resumo(x)[0], ["ordem", 9, 9]);
t.igual("com busca: dois entre os nove", resumo(x, "solta"), [["ordem", 2, 9], ["vampiro", 0, 2], ["hda", 1, 1]]);
t.igual("  a mesma conta da lista aberta", O.montar(x, CAMP, Object.assign({}, e, { busca: "solta" })).visiveis.length, 2);
t.igual("conta sem personagens não tem atalhos", O.atalhos([], "").length, 0);
t.igual("sistema desconhecido e o que falta identificar também têm atalho", O.atalhos(base(), "").map((a) => a.sistema.id), ["ordem", "universal", "sistema-futuro", "?"]);

t.grupo("Atalho aberto: telas e exclusões");
x = mesa();
const sel = (y) => [y.pasta, y.sistema, y.porSistema, y.guardado];
t.igual("numa tela sem atalhos, os mesmos personagens e o atalho guardado", sel(e = O.conferirAtalho(aberto({ porSistema: "vampiro" }), x, false)), ["todos", "vampiro", "", "vampiro"]);
t.igual("  repetir a conferência não o perde", sel(O.conferirAtalho(e, x, false)), ["todos", "vampiro", "", "vampiro"]);
t.igual("  de volta a uma tela com atalhos, reabre", sel(O.conferirAtalho(e, x, true)), ["todos", "vampiro", "vampiro", ""]);
t.igual("  mas não por cima de uma pasta escolhida no caminho", sel(O.conferirAtalho(Object.assign({}, e, { pasta: "A" }), x, true)), ["A", "vampiro", "", ""]);
t.igual("  nem de outro filtro", sel(O.conferirAtalho(Object.assign({}, e, { sistema: "ordem" }), x, true)), ["todos", "ordem", "", ""]);
t.igual("sem mais ninguém do sistema, sai dele e do filtro", sel(O.conferirAtalho({ pasta: "todos", sistema: "hda", porSistema: "hda" }, x.filter((p) => p.sistema !== "hda"), true)), ["todos", "", "", ""]);
t.igual("sem atalho aberto, nada muda", sel(aberto({ pasta: "A", sistema: "ordem" })), ["A", "ordem", "", ""]);

t.grupo("Muitas pastas no celular");
const muitas = Array.from({ length: 20 }, (_, i) => ({ id: "p" + i, nome: "Pasta " + i }));
let d = O.dobrar(muitas, "todos", 6, 3);
t.igual("dobra o que passa do limite", [d.visiveis.length, d.escondidas.length], [6, 14]);
t.igual("poucas a mais não compensam dobrar", O.dobrar(muitas.slice(0, 9), "todos", 6, 3).escondidas.length, 0);
d = O.dobrar(muitas, "p15", 6, 3);
t.ok("a pasta aberta fica à vista", ids(d.visiveis).includes("p15") && d.visiveis.length === 6);
t.igual("  e nenhuma se perde nem se repete", [...ids(d.visiveis), ...ids(d.escondidas)].sort(), ids(muitas).sort());

t.grupo("Voltar ao lugar");
const lugar = { conta: "u1", em: 1000, endereco: "?porSistema=ordem", estado: { pasta: "todos", busca: "ana", porSistema: "ordem" } };
const volta = (m) => !!O.lugarParaVoltar(lugar, Object.assign({ conta: "u1", em: 2000, navegacao: "navigate", daFicha: false, endereco: "" }, m));
t.ok("pelo botão de voltar do aparelho", volta({ navegacao: "back_forward", endereco: "?porSistema=ordem" }));
t.ok("ao recarregar", volta({ navegacao: "reload", endereco: "?porSistema=ordem" }));
t.ok("pela seta da ficha, com o endereço limpo", volta({ daFicha: true }));
t.ok("abrir a página pela navegação começa do começo", !volta({}));
t.ok("um endereço que pede outra pasta manda nele mesmo", !volta({ daFicha: true, endereco: "?pasta=x" }) && !volta({ navegacao: "back_forward", endereco: "?pasta=x" }));
t.ok("outra conta não recebe o lugar desta", !volta({ daFicha: true, conta: "u2" }) && !volta({ daFicha: true, conta: "" }));
t.ok("lugar antigo ou estragado não vale", !volta({ daFicha: true, em: 1000 + 7 * 3600e3 }) && !O.lugarParaVoltar({ conta: "u1" }, { conta: "u1" }) && !O.lugarParaVoltar(null, { conta: "u1" }));

t.grupo("A página: atalho é filtro, não pasta");
/* A tela das pastas mora em js/pastas-tela.js; na página fica o que é um
   personagem. */
const fonte = (await Deno.readTextFile(new URL("../js/paginas/personagens.js", import.meta.url))) + (await Deno.readTextFile(new URL("../js/pastas-tela.js", import.meta.url)));
const trecho = (nome) => { const m = new RegExp("\\n( +)function " + nome + "\\(").exec(fonte); return m ? fonte.slice(m.index, fonte.indexOf("\n" + m[1] + "}\n", m.index)) : ""; };
t.ok("a estante e a lateral não recebem arraste", ["estanteDeSistemas", "atalhosDeSistema"].every((n) => trecho(n).length > 200 && !trecho(n).includes("arrastarPasta")));
t.ok("a estante não depende de Agrupar por sistema", !trecho("estanteDeSistemas").includes("agrupar") && trecho("atalhosLigados") && !trecho("atalhosLigados").includes("agrupar"));
t.ok("toda escolha de pasta sai do sistema", trecho("abrirPasta").includes("c.aoEscolherPasta(id)") && trecho("abrirPastaEmIcone").includes("abrirPasta(id)") && fonte.includes("aoEscolherPasta: sairDoSistema"));
t.ok("tocar de novo na capa aberta sai do sistema", trecho("estanteDeSistemas").includes('c.escolherSistema(aberto ? "" : s.id)') && fonte.includes("else fecharAtalhoDeSistema(); }") && trecho("fecharAtalhoDeSistema").includes("sairDoSistema()"));
t.ok("Agrupar por sistema é só das Abas: nem opção nem efeito nos Ícones", fonte.includes("function podeAgrupar() { return !modoLateral() && !modoIcones(); }"));
t.ok("não há uma segunda seção de sistemas nos Ícones", !fonte.includes("gruposEmIcones"));
t.ok("as prévias não leem ficha nem foto por conta própria", !/RAMAApi/.test(trecho("iconeDePasta") + trecho("miniatura") + trecho("gradeDePastas")));

t.grupo("Os dossiês são só do Legacy");
const folha = async (c) => (await Deno.readTextFile(new URL("../css/" + c, import.meta.url))).replaceAll("\r\n", "\n").replace(/\/\*[\s\S]*?\*\//g, "");
const dossies = (await folha("personagens.css")).split("\n").filter((l) => l.includes(".pasta-icone") && /[{,]\s*(\S.*)?$/.test(l));
t.ok("toda regra dos dossiês exclui o Modern20", dossies.length > 25 && dossies.every((l) => l.trim().startsWith('html:not([data-interface="modern20"])')));
t.ok("a marca em pixel fica fora das folhas comuns", (await folha("layout.css")).includes(".pasta-icone__marca { display: none; }") && !(await folha("modern20/layout.css")).includes("pasta-icone__marca"));

const telaFonte = (await Deno.readTextFile(new URL("../js/pastas-tela.js", import.meta.url))).replaceAll("\r\n", "\n");
const funcao = (texto, nome) => { const m = new RegExp("\\n( +)(?:async )?function " + nome + "\\(").exec(texto); if (!m) throw new Error("sem a função " + nome); return texto.slice(m.index, texto.indexOf("\n" + m[1] + "}\n", m.index) + m[1].length + 3); };

t.grupo("Resposta perdida: pergunta à organização antes de dizer que não mudou");
{
  const montar = (c) => new Function("c", funcao(telaFonte, "semResposta") + funcao(telaFonte, "chegou") + "\nreturn chegou;")(c);
  let lidas = 0;
  const chegou = montar({ reconferir: async () => { lidas++; return true; } });
  t.igual("caiu a rede e o servidor tinha feito: vale", [await chegou({ ok: false, erro: "sem_conexao" }, () => true), lidas], [true, 1]);
  t.igual("caiu a rede e não tinha feito: não vale", [await chegou({ ok: false, erro: "prazo" }, () => false), lidas], [false, 2]);
  t.igual("recusa de verdade não relê nada", [await chegou({ ok: false, erro: "pasta_nao_encontrada" }, () => true), lidas], [false, 2]);
  t.igual("nem a releitura respondeu: não afirma", await montar({ reconferir: async () => false })({ ok: false, erro: "sem_conexao" }, () => true), false);
  t.ok("criar repete com o mesmo id de operação para o mesmo nome", /operacoes\[nome\] = global\.RAMAApi\.novaOperacao\(\)/.test(telaFonte) && /c\.api\.criar\(nome, operacoes\[nome\]\)/.test(telaFonte));
}

t.grupo("Nada muda de lugar ao filtrar ou agrupar");
r = base();
const antes = JSON.stringify(r);
O.montar(r, PASTAS, { pasta: "sabado", busca: "lia", sistema: "ordem", agrupar: true });
O.montar(r, PASTAS, { pasta: "todos", sistema: "sistema-futuro", agrupar: true });
t.ok("os registros saem idênticos (pasta e sistema intactos)", JSON.stringify(r) === antes);

console.log(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
if (falhas.length) { console.log(`\n${VERMELHO}Falhou:${FIM}`); falhas.forEach((f) => console.log(`  · ${f}`)); }
Deno.exit(falharam ? 1 : 0);
