/* =====================================================================
   R.A.M.A. — testes: as janelas da biblioteca de Homebrew
   ---------------------------------------------------------------------
     deno run --allow-read testes/executar-biblioteca-janelas.js

   A tela de verdade (js/homebrew-biblioteca.js e tudo que ela usa, com
   js/api.js) num DOM mínimo, contra o backend simulado. Enquanto uma
   janela está aberta, "outra tela" mexe na mesma biblioteca chamando o
   servidor direto: o que se confere é o que a janela diz, o que ela manda
   e o que ficou na planilha. Dados sintéticos.
   ===================================================================== */

import { instalar, clicar, escrever } from "./dom-minimo.js";
import { t, A, B, C, id, ch, op, criar, criarPasta, organizar, mover, fotografar, restaurar, linhasDe, FAROL, PRONTO, ver, PNG, ambiente, previa } from "./biblioteca-cenario.js";

const doc = instalar(globalThis);
const por = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
const Olho = class { observe() {} disconnect() {} unobserve() {} takeRecords() { return []; } };
["MutationObserver", "ResizeObserver", "IntersectionObserver"].forEach((k) => por(k, Olho));
por("matchMedia", () => ({ matches: false, addEventListener() {}, addListener() {} }));
por("scrollBy", () => {});
por("history", { state: null, replaceState(s) { this.state = s; }, pushState(s) { this.state = s; }, go() {}, back() {} });
por("RAMAPreferencias", { valor: () => null, aoMudar() {} });
por("RAMAApp", { titulo: () => doc.createElement("header") });

const ler = async (c) => (await Deno.readTextFile(new URL("../" + c, import.meta.url))).replaceAll("\r\n", "\n");
for (const c of ["util", "api", "ui", "arrastar", "gesto-icones", "ordem-manual", "homebrew-arvore", "homebrew-organizador", "homebrew-acervo", "homebrew-arvore-tela", "homebrew-gestos", "homebrew-dialogos", "homebrew-itens", "homebrew-biblioteca", "homebrew-imagem"]) (0, eval)(await ler("js/" + c + ".js"));
const U = globalThis.RAMAUtil, UI = globalThis.RAMAUI, HI = globalThis.RAMAHomebrewImagem;
por("RAMAHomebrewAdaptadores", { imagemDoRegistro: () => ({ efetiva: "ilustracao", rotulo: "Ilustração" }) });
U.esperar = () => respira(1);
const respira = (ms) => new Promise((r) => setTimeout(r, ms || 4));

/* ---------- a rede ---------- */

/* `antes[acao]`: roda quando o pedido chega, antes do servidor. `segura[acao]`:
   a resposta fica retida até `solta()`. `troca[acao]`: responde isto no lugar. */
let quem = A, rede;
por("RAMAAuth", { token: () => "", agente: () => ({ id: quem.id }), aoPerderSessao() {}, contaMudou: () => false });
por("RAMARede", {
  async postar(dados) {
    const acao = dados.acao === "organizar_homebrew" ? dados.pedido.tipo : dados.acao === "biblioteca_homebrew" ? "ler_" + (dados.area || "minha") : dados.acao;
    rede.pedidos.push(acao); rede.corpos.push(structuredClone(dados));
    await null;
    const usar = (onde) => { const x = rede[onde][acao]; delete rede[onde][acao]; return x; };
    const antes = usar("antes"), troca = usar("troca"), segura = usar("segura");
    if (antes) await antes();
    if (troca) return troca;
    const r = structuredClone(quem(structuredClone(dados)));
    if (segura) await new Promise((solta) => { segura.solta = solta; });
    return r;
  },
});

/* ---------- a tela ---------- */

/* Tudo o que só a página sabe, no mínimo: nome, tipo e sistema. */
const textos = {
  casaBusca: (r, x) => !x || U.chaveDeBusca(r.nome).includes(x), casaTipo: () => true, tipos: () => [], sistemaDe: (r) => r.sistema || "universal", nomeDoSistema: (x) => x, sistemas: () => [],
  rotulo: (r) => r.tipo, resumo: (r) => "resumo de " + r.nome, previas: (l) => l, previa: (r) => miniatura(r), miniatura: (r) => miniatura(r),
};
const miniatura = (r) => HI.miniatura(r, { reserva: U.el("span", { texto: "" }) });
/* A janela de consulta é da página: as funções dela, como estão lá. */
const pagina = await ler("js/paginas/homebrew.js");
const funcao = (nome) => { const m = new RegExp("\\n( +)(?:async )?function " + nome + "\\(").exec(pagina); if (!m) throw new Error("sem a função " + nome); return pagina.slice(m.index, pagina.indexOf("\n" + m[1] + "}\n", m.index) + m[1].length + 3); };
const daPagina = () => new Function("global", "UI", "U", "el", "B", "aspas", "chaveDe", "dadosDoItem", "duplicar", "var consultas = [];" + ["semAcesso", "comConteudo", "consultar"].map(funcao).join("\n") + "\nfunction rodapeDoRegistro() { return null; }\nreturn { consultar: consultar, perdeu: " + /perdeu: (function \(ids\) \{.*\}),\n/.exec(pagina)[1] + " };")(
  globalThis, UI, U, U.el, T, (x) => "“" + x + "”", (r) => (r.meu === false ? "f:" : "c:") + r.id, (r) => [U.el("p", { texto: "Conteúdo: " + r.descricao }), HI.grande(r, {})], (r) => duplicadas.push(r.id));
let T = null, P = null, duplicadas = [];
async function abrir(F, area) {
  quem = F || A;
  rede = { pedidos: [], corpos: [], antes: {}, troca: {}, segura: {} };
  duplicadas = [];
  doc.body.childNodes.slice().forEach((n) => doc.body.removeChild(n));
  history.state = null;
  const painel = doc.body.appendChild(doc.createElement("main"));
  T = globalThis.RAMABibliotecaHomebrew.criar({
    painel: () => painel, conta: () => quem.id, textos, perdeu: (ids) => P.perdeu(ids), catalogo: { href: "#", rotulo: "Catálogo" }, pacotes: null,
    fazer: { criar() {}, importar() {}, consultar: (r) => P.consultar(r), editar() {}, duplicar: (r) => duplicadas.push(r.id), exportar() {} },
  });
  P = daPagina();
  await T.iniciar({ area: area || "" });
  rede.pedidos.length = 0;
  return painel;
}
/* As janelas abertas, de baixo para cima: o texto e os controles da de cima. */
const janelas = () => doc.body.querySelectorAll(".r-modal").filter((m) => !m.closest(".r-fundo--saindo"));
const janela = () => janelas().pop() || null;
const titulo = () => (janela() ? janela().querySelector(".r-modal__topo .t-secao").textContent : null);
const texto = (n) => (n || janela() || doc.body).textContent;
const botao = (rotulo, onde) => (onde || janela()).querySelectorAll("button").find((b) => b.textContent === rotulo || (rotulo instanceof RegExp && rotulo.test(b.textContent)));
const mudou = () => { const x = janela() && janela().querySelector(".hbb-impacto__mudou"); return x ? x.querySelectorAll("li").map((l) => l.textContent) : null; };
const avisos = () => doc.body.querySelectorAll(".r-aviso__texto").map((n) => n.textContent);
const confirmar = () => janela().querySelector(".hbb-confirmar");
const item = (nome) => doc.body.querySelectorAll(".hbb-item").find((n) => n.dataset.chave === ch(nome));
const naTela = () => doc.body.querySelectorAll(".hbb-item").map((n) => n.querySelector(".hbb-item__nome").textContent);
/* O menu do item, e a opção pelo começo do rótulo. */
async function opcao(nome, rotulo) {
  clicar(item(nome).querySelector(".hbb-item__menu"));
  const b = doc.body.querySelectorAll(".r-menu__item").find((x) => x.textContent.startsWith(rotulo));
  if (!b) throw new Error("sem a opção " + rotulo + " em " + nome + ": " + doc.body.querySelectorAll(".r-menu__item").map((x) => x.textContent).join(", "));
  clicar(b);
  await respira();
}
async function ate(teste, oque) { for (let i = 0; i < 200; i++) { if (teste()) return; await respira(2); } throw new Error("não aconteceu: " + oque + " · " + texto()); }
const pronta = () => ate(() => confirmar() && !janela().querySelector("[aria-busy=true]") && !/Conferindo/.test(texto(janela().querySelector(".hbb-impacto"))), "a conferência");
async function clicarE(rotulo) { clicar(typeof rotulo === "string" ? botao(rotulo) : rotulo); await respira(20); }
const marcar = (n) => { n.checked = true; n.dispatchEvent(new Event("change")); };
const caixa = () => janela().querySelector("input[type=checkbox]");
/* Excluir pelo menu até a conferência aparecer; numa pasta, com o que há nela. */
async function conferirExclusao(nome) {
  await opcao(nome, "Excluir");
  if (nome.endsWith("/") && !confirmar().closest(".hbb-excluir").querySelector(".hbb-impacto")) {
    marcar(janela().querySelectorAll("input").find((n) => n.value === "tudo"));
    await clicarE(confirmar());
  }
  await pronta();
}

const existe = (nome) => linhasDe("HOMEBREW").some((h) => h.id === id[nome]);
const registro = (nome) => linhasDe("HOMEBREW").find((h) => h.id === id[nome]);
const editar = (nome, muda, F) => (F || A)({ acao: "salvar_homebrew", operacaoId: op(), dados: Object.assign(JSON.parse(registro(nome).dadosJson), { id: id[nome], tipo: registro(nome).tipo, nome: registro(nome).nome, visibilidade: registro(nome).visibilidade }, muda) });
const visibilidade = (nome, valor, F) => (F || A)({ acao: "visibilidade_homebrew", homebrewId: id[nome], visibilidade: valor });
const renomear = (pasta, nome) => organizar({ tipo: "renomear_pasta", pastaId: id[pasta], nome }, { viu: { marca: A({ acao: "biblioteca_homebrew" }).dados.organizacao.marca, minhas: [] } });
const nomeDaPasta = (pasta) => (linhasDe("PASTAS").find((p) => p.id === id[pasta]) || {}).nome;

/* ===================================================================== */

t.grupo("D · a conferência diz o que o servidor tem agora, não o que a tela lembra");
{
  await abrir(); editar("Solta", { nome: "Espada do Protagonista" });
  t.ok("a tela está mesmo atrasada", naTela().includes("Solta"));
  await conferirExclusao("Solta");
  t.igual("o título já é o de agora, e a janela diz em que a tela estava atrasada", [titulo(), mudou()], ["Excluir “Espada do Protagonista”?", ["“Solta” agora se chama “Espada do Protagonista”."]]);
  t.ok("  o nome velho só aparece nessa frase", texto().split("Solta").length === 2, texto());
  await respira(20);
  t.ok("  e a lista de baixo se atualiza sozinha", naTela().includes("Espada do Protagonista") && !naTela().includes("Solta"), naTela().join());
  await clicarE("Excluir");
  t.igual("  confirmado, sai, e o aviso usa o nome de agora", [existe("Solta"), janela(), avisos()], [false, null, ["“Espada do Protagonista” foi excluída."]]);

  restaurar(PRONTO); await abrir();
  await opcao("Campanha do Farol/", "Excluir"); marcar(janela().querySelectorAll("input").find((n) => n.value === "tudo"));
  renomear("Campanha do Farol/", "Farol Apagado"); editar("Luz do Farol", { nome: "Luz Fria" });
  await clicarE("Conferir o que sai…"); await pronta();
  t.igual("a pasta e o que há dentro dela também", [titulo(), mudou().sort()], ["Excluir “Farol Apagado” e tudo dentro", ["“Campanha do Farol” agora se chama “Farol Apagado”.", "“Luz do Farol” agora se chama “Luz Fria”."]]);
  t.ok("  nada do que a tela lembrava ficou no resto da janela", !/Campanha do Farol|Luz do Farol/.test(texto(janela().querySelector(".hbb-impacto__lista")) + texto(janela().querySelector(".hbb-impacto__onde"))));

  restaurar(PRONTO); await abrir(); A({ acao: "excluir_homebrew", homebrewId: id["Solta"] });
  await opcao("Solta", "Excluir"); await respira(20);
  t.igual("já não existe: a janela fecha e diz, sem pedir confirmação de nada", [janela(), avisos(), naTela().includes("Solta")], [null, ["Este item já não está na sua biblioteca: saiu em outra tela."], false]);

  restaurar(PRONTO); await abrir(); rede.troca.previa_excluir_homebrew = { ok: false, erro: "sem_conexao" };
  await opcao("Solta", "Excluir"); await respira(20);
  t.ok("sem conseguir conferir, não há o que confirmar: só tentar de novo", /Nada foi excluído\. Não deu para conferir/.test(texto()) && confirmar().disabled);
  await clicarE("Tentar de novo"); await pronta();
  t.igual("  e aí a conferência aparece", [titulo(), confirmar().disabled], ["Excluir “Solta”?", false]);
}

t.grupo("B e C · o que mudou de lugar com a janela aberta");
{
  restaurar(PRONTO); await abrir(); await conferirExclusao("Solta");
  t.igual("a janela diz onde ela está", texto(janela().querySelector(".hbb-impacto__onde")), "Está em “Minha biblioteca”.");
  organizar(mover("Solta", "Relíquias/")); await clicarE("Excluir");
  t.igual("B · movida: nada sai, e a janela diz para onde ela foi", [existe("Solta"), mudou(), texto(janela().querySelector(".hbb-impacto__onde"))], [true, ["“Solta” agora está em “Minha biblioteca › Relíquias”."], "Está em “Minha biblioteca › Relíquias”."]);
  t.ok("  dizendo que nada foi excluído, e anunciada", /^Nada foi excluído\./.test(texto(janela().querySelector(".hbb-impacto__mudou"))) && janela().querySelector(".hbb-impacto__mudou").getAttribute("role") === "alert");
  t.ok("  o foco volta para Cancelar", doc.activeElement === botao("Cancelar"));
  await clicarE("Excluir");
  t.igual("  conferida de novo, sai", [existe("Solta"), ver()], [false, FAROL.replace(" Solta", "")]);

  restaurar(PRONTO); await abrir(); await conferirExclusao("Campanha do Farol/"); marcar(caixa());
  t.ok("a caixa marcada libera o botão", !confirmar().disabled);
  organizar(mover("Campanha do Farol/", "Relíquias/")); const antes = linhasDe("HOMEBREW").length;
  await clicarE(confirmar());
  t.igual("C · a pasta inteira foi para outra: nada sai, e o novo caminho aparece", [linhasDe("HOMEBREW").length, mudou()], [antes, ["“Campanha do Farol” agora está em “Minha biblioteca › Relíquias”."]]);
  t.ok("  a caixa volta desmarcada e o botão travado", !caixa().checked && confirmar().disabled);

  restaurar(PRONTO); await abrir(); await opcao("Campanha do Farol/", "Abrir"); await conferirExclusao("Campanha do Farol/Armas/");
  marcar(caixa()); renomear("Campanha do Farol/", "Farol Apagado"); await clicarE(confirmar());
  t.igual("a pasta de cima trocou de nome: o lugar que a pessoa leu mudou", [mudou(), existe("Revólver da Vigília")], [["A pasta “Campanha do Farol” agora se chama “Farol Apagado”."], true]);
  marcar(caixa()); organizar(mover("Campanha do Farol/", "Relíquias/")); await clicarE(confirmar());
  t.igual("a pasta de cima foi para outra: idem", [mudou(), existe("Revólver da Vigília")], [["“Armas” agora está em “Minha biblioteca › Relíquias › Farol Apagado”."], true]);
}

t.grupo("E · quem usa o que vai sair, e os pacotes");
{
  restaurar(PRONTO);
  const classe = { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: "classe", def: {} };
  criar(A, "Vigia", { tipo: "classe", modelo: classe });
  const trilha = (nome) => criar(A, nome, { tipo: "trilha", modelo: { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: "trilha", def: { classe: "hbcl-" + id.Vigia.replace(/-/g, "").slice(0, 8) + "-vigia" } } });
  const COM_CLASSE = fotografar();
  await abrir(); await conferirExclusao("Vigia");
  t.ok("sem dependentes, a janela não fala deles", !/usa/.test(texto()));
  trilha("Trilha do Vigia"); await clicarE("Excluir");
  t.igual("uma trilha passou a usar a classe: nada sai, e ela aparece", [existe("Vigia"), mudou()], [true, ["“Trilha do Vigia” passou a usar “Vigia”."]]);
  t.ok("  com o que ela perde", /“Trilha do Vigia” usa “Vigia” e perde essa ligação\./.test(texto()), texto());
  A({ acao: "excluir_homebrew", homebrewId: id["Trilha do Vigia"] }); await clicarE("Excluir");
  t.igual("a dependente sumiu: também se diz", [existe("Vigia"), mudou()], [true, ["“Trilha do Vigia” não usa mais “Vigia”."]]);
  t.ok("  e a linha dela sai da janela", !/perde essa ligação/.test(texto()));

  /* Os pacotes guardam a própria cópia: o que muda é o que a janela diz. */
  const pacote = (pid, dados, conteudo) => A({ acao: "salvar_pacote", opId: op(), pacoteId: pid, rev: pid ? A({ acao: "ler_pacote", pacoteId: pid }).rev : undefined, dados: Object.assign({ nome: "Baú do Farol", sistema: "ordem", descricao: "Sintético.", visibilidade: "privado" }, dados), conteudo });
  const p = pacote(undefined, {}, { adicionar: [id.Vigia, id.Solta] }); await clicarE("Excluir");
  t.igual("um pacote passou a ter cópia", [existe("Vigia"), mudou()], [true, ["O pacote “Baú do Farol” passou a ter cópia de uma criação do que sai."]]);
  t.ok("  e a janela diz qual", /Fichas e pacotes guardam a própria cópia e não mudam\. Têm cópia: “Baú do Farol” \(1\)\./.test(texto()), texto());
  const r = pacote(p.dados.id, { nome: "Baú Fechado" }); await clicarE("Excluir");
  t.igual("o pacote trocou de nome", [r.ok, existe("Vigia"), mudou()], [true, true, ["O pacote “Baú do Farol” agora se chama “Baú Fechado”."]]);
  const daSolta = A({ acao: "ler_pacote", pacoteId: p.dados.id }).dados.entradas.filter((e) => e.nome === "Solta").map((e) => e.id);
  const r2 = pacote(p.dados.id, { nome: "Baú Fechado" }, { manter: daSolta }); await clicarE("Excluir");
  t.igual("a cópia saiu do pacote", [r2.ok, existe("Vigia"), mudou(), /Têm cópia/.test(texto())], [true, true, ["O pacote “Baú Fechado” não tem mais cópia do que sai."], false]);
  await clicarE("Excluir");
  t.igual("  sem mais mudanças, sai", [existe("Vigia"), janela()], [false, null]);

  /* Várias numa pasta: a dependente de fora conta, a de dentro não. */
  restaurar(COM_CLASSE); trilha("Trilha do Vigia"); criarPasta("Classes"); organizar(mover(["Vigia", "Trilha do Vigia"], "Classes/"));
  await abrir(); await conferirExclusao("Classes/");
  t.ok("quem usa e também sai não é dependente", !/perde essa ligação/.test(texto()), texto());
  organizar(mover("Trilha do Vigia", "")); marcar(caixa()); await clicarE(confirmar());
  t.igual("  tirada da pasta, passa a ser: sai do conjunto e fica sem a classe", mudou(), ["“Trilha do Vigia” não está mais no que sai.", "“Trilha do Vigia” passou a usar “Vigia”."]);
}

t.grupo("O que mais invalida a confirmação");
{
  restaurar(PRONTO); await abrir(); await conferirExclusao("Solta");
  editar("Solta", { descricao: "Outro texto." }); await clicarE("Excluir");
  t.igual("editada", [existe("Solta"), mudou()], [true, ["“Solta” foi editada."]]);
  visibilidade("Solta", "publico"); await clicarE("Excluir");
  t.igual("ficou pública: a consequência para quem a favoritou aparece", [existe("Solta"), mudou(), /delas está públicaQuem a favoritou perde o acesso\./.test(texto())], [true, ["“Solta” agora está pública."], true]);
  visibilidade("Solta", "privado"); await clicarE("Excluir");
  t.igual("voltou a ser privada", [existe("Solta"), mudou(), /pública/.test(texto(janela().querySelector(".hbb-impacto__lista")))], [true, ["“Solta” agora está privada."], false]);
  A({ acao: "salvar_imagem_criatura", criaturaId: id.Solta, imagem: PNG.replace("AAAADUlEQVR4nGNg", "AAAADUlEQVR4nGNh") }); await clicarE("Excluir");
  t.igual("trocou de imagem", [existe("Solta"), mudou()], [true, ["“Solta” foi editada."]]);
  editar("Solta", { nome: "Presa", descricao: "Mais um." }); organizar(mover("Solta", "Relíquias/")); await clicarE("Excluir");
  t.igual("duas coisas ao mesmo tempo: as duas são ditas", [existe("Solta"), mudou(), titulo()], [true, ["“Presa” agora está em “Minha biblioteca › Relíquias”.", "“Solta” agora se chama “Presa”."], "Excluir “Presa”?"]);
  await clicarE("Excluir");
  t.igual("sexta conferência sem mudanças: sai", [existe("Solta"), janela(), rede.pedidos.filter((x) => x === "excluir").length], [false, null, 6]);

  restaurar(PRONTO); await abrir(); await conferirExclusao("Campanha do Farol/"); marcar(caixa());
  criar(A, "Chegou agora"); organizar(mover("Chegou agora", "Campanha do Farol/Armas/")); organizar(mover("Espingarda Antiga", ""));
  await clicarE(confirmar());
  t.igual("entrou uma e saiu outra", [mudou(), caixa().checked, existe("Luz do Farol")], [["“Chegou agora” entrou em “Armas”.", "“Espingarda Antiga” não está mais no que sai."], false, true]);
  marcar(caixa()); organizar(mover("Chegou agora", "Campanha do Farol/Rituais/")); await clicarE(confirmar());
  t.igual("trocou de pasta lá dentro", [mudou(), confirmar().disabled], [["“Chegou agora” agora está em “Rituais”."], true]);
  marcar(caixa()); organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }); organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: id["Campanha do Farol/Rituais/"] }); await clicarE(confirmar());
  t.igual("o favorito saiu e foi favoritado de novo", mudou(), ["O favorito “Ecos do Abismo” foi removido e adicionado de novo."]);
  marcar(caixa()); await clicarE(confirmar());
  t.igual("  confirmada a última, sai o que a janela listou, e só", [["Luz do Farol", "Revólver da Vigília", "Chegou agora", "Espingarda Antiga", "Solta"].map(existe), avisos()], [[false, false, false, true, true], ["Excluído: 3 pastas e 3 criações; 1 favorito saiu da biblioteca."]]);

  /* Muitas: a palavra digitada também é a de agora. */
  restaurar(PRONTO); criarPasta("Bestiário"); for (let i = 0; i < 11; i++) { criar(A, "Fera " + i); organizar(mover("Fera " + i, "Bestiário/")); }
  await abrir(); await conferirExclusao("Bestiário/");
  const campo = () => janela().querySelector("[data-prova] input");
  escrever(campo(), " bestiário");
  t.igual("muitas: digita-se o nome da pasta", [/Digite “Bestiário” para confirmar/.test(texto()), confirmar().disabled, confirmar().textContent], [true, false, "Excluir 11 criações"]);
  renomear("Bestiário/", "Zoológico"); await clicarE(confirmar());
  t.igual("a pasta trocou de nome: a palavra é outra, o campo volta vazio e o botão travado", [mudou(), /Digite “Zoológico”/.test(texto()), campo().value, confirmar().disabled], [["“Bestiário” agora se chama “Zoológico”."], true, "", true]);
  escrever(campo(), "Bestiário");
  t.ok("  a palavra velha não serve", confirmar().disabled);
  escrever(campo(), "Zoológico"); [0, 1, 2, 3, 4].forEach((i) => editar("Fera " + i, { descricao: "Nova." })); await clicarE(confirmar());
  t.igual("muitas editadas viram uma frase só", [mudou(), confirmar().disabled], [["“Fera 0”, “Fera 1”, “Fera 2” e mais 2 foram editadas."], true]);
}

t.grupo("O que não tem a ver não atrapalha");
{
  restaurar(PRONTO); await abrir(); await conferirExclusao("Campanha do Farol/"); marcar(caixa());
  editar("Lâmina do Eclipse", { nome: "Lâmina Negra" }); organizar(mover("Medalhão de Vidro", "")); organizar(mover("Relíquias/", "", { antes: ch("Campanha do Eclipse/"), lugar: "inicio" }));
  renomear("Campanha do Eclipse/", "Eclipse"); criar(A, "Alheia"); editar("Ecos do Abismo", { nome: "Ecos do Além" }, B); criar(B, "Do Beto agora");
  await clicarE(confirmar());
  t.igual("editar, mover, renomear e criar fora do que sai: a mesma confirmação vale", [existe("Luz do Farol"), janela(), rede.pedidos.filter((x) => x === "excluir").length], [false, null, 1]);

  restaurar(PRONTO); await abrir(); await conferirExclusao("Solta");
  organizar(mover("Pública da Ana", "", { antes: ch("Campanha do Eclipse/"), lugar: "inicio" })); organizar(mover("Solta", "", { antes: ch("Campanha do Eclipse/"), lugar: "inicio" }));
  await clicarE("Excluir");
  t.igual("mudou só a posição, na mesma pasta: não é outro lugar", [existe("Solta"), janela()], [false, null]);
}

t.grupo("Várias de uma vez, e respostas que se perdem");
{
  restaurar(PRONTO); await abrir();
  ["Solta", "Relíquias/", "Pública da Ana"].forEach((nome) => clicar(item(nome).querySelector("input[type=checkbox]")));
  await clicarE(doc.body.querySelectorAll("button").find((b) => /^Excluir/.test(b.textContent))); await pronta();
  t.igual("três itens do mesmo lugar", [titulo(), texto(janela().querySelector(".hbb-impacto__onde"))], ["Excluir 3 itens selecionados", "Estão em “Minha biblioteca”."]);
  organizar(mover("Solta", "Campanha do Eclipse/")); A({ acao: "excluir_homebrew", homebrewId: id["Pública da Ana"] }); marcar(caixa()); await clicarE(confirmar());
  t.igual("um mudou de lugar e outro já saiu", [titulo(), mudou()], ["Excluir 2 itens selecionados", ["“Pública da Ana” não está mais no que sai.", "“Solta” agora está em “Minha biblioteca › Campanha do Eclipse”."]]);
  t.ok("  a janela diz o lugar de cada um e o que já não existe", /“Solta” está em “Minha biblioteca › Campanha do Eclipse”/.test(texto()) && /“Relíquias” está em “Minha biblioteca”/.test(texto()) && /Um dos itens marcados já não está na sua biblioteca\./.test(texto()), texto());
  marcar(caixa()); await clicarE(confirmar());
  t.igual("  e o resto sai", [existe("Solta"), existe("Medalhão de Vidro"), ver()], [false, false, FAROL.replace(" Relíquias(Medalhão de Vidro) Pública da Ana Solta", "")]);

  /* Chegou ao servidor, e a resposta se perdeu duas vezes. */
  restaurar(PRONTO); await abrir(); await conferirExclusao("Solta");
  const perde = () => { rede.antes.excluir = () => { quem({ ...rede.corpos[rede.corpos.length - 1] }); }; rede.troca.excluir = { ok: false, erro: "sem_conexao" }; };
  perde(); rede.troca.ler_minha = { ok: false, erro: "sem_conexao" };
  const de = rede.corpos.length; await clicarE("Excluir");
  const operacoes = rede.corpos.slice(de).filter((x) => x.pedido && x.pedido.tipo === "excluir").map((x) => x.operacaoId);
  t.igual("a exclusão chegou e a resposta se perdeu: a mesma operação de novo diz que está feita", [existe("Solta"), janela(), operacoes.length, new Set(operacoes).size], [false, null, 2, 1]);

  restaurar(PRONTO); await abrir(); await conferirExclusao("Solta");
  rede.troca.excluir = { ok: false, erro: "prazo" }; rede.troca.ler_minha = { ok: false, erro: "sem_conexao" }; const de2 = rede.corpos.length;
  await clicarE("Excluir");
  t.ok("sem saber se aconteceu, a janela diz isso, e não que nada foi excluído", /Não deu para confirmar se a exclusão aconteceu/.test(texto()) && !/Nada foi excluído/.test(texto()), texto());
  organizar(mover("Solta", "Relíquias/")); await clicarE("Excluir");
  t.igual("  o mesmo pedido volta, e o que mudou no meio ainda pergunta", [new Set(rede.corpos.slice(de2).filter((x) => x.pedido && x.pedido.tipo === "excluir").map((x) => x.operacaoId)).size, existe("Solta"), mudou()], [1, true, ["“Solta” agora está em “Minha biblioteca › Relíquias”."]]);
  await clicarE("Excluir");
  t.igual("  a confirmação nova é outra operação", [existe("Solta"), new Set(rede.corpos.slice(de2).filter((x) => x.pedido && x.pedido.tipo === "excluir").map((x) => x.operacaoId)).size], [false, 2]);
}

t.grupo("Excluir só a pasta");
{
  restaurar(PRONTO); await abrir(); await opcao("Campanha do Farol/", "Excluir");
  renomear("Campanha do Farol/", "Farol Apagado"); await clicarE("Excluir só a pasta");
  t.igual("a pasta tinha outro nome: ela fica, e a janela volta dizendo", [nomeDaPasta("Campanha do Farol/"), titulo(), texto(janela().querySelector(".hbb-impacto__mudou"))], ["Farol Apagado", "Excluir a pasta “Farol Apagado”", "Nada foi excluído. Em outra tela, “Campanha do Farol” passou a se chamar “Farol Apagado”."]);
  organizar(mover("Campanha do Farol/", "Relíquias/")); await clicarE("Excluir só a pasta");
  t.igual("foi para outra pasta: idem, com o lugar novo", [nomeDaPasta("Campanha do Farol/"), texto(janela().querySelector(".hbb-impacto__mudou"))], ["Farol Apagado", "Nada foi excluído. Em outra tela, esta pasta foi para “Minha biblioteca › Relíquias”."]);
  t.ok("  e o conteúdo iria para lá", /vão para “Relíquias”, na mesma ordem/.test(texto()), texto());
  await clicarE("Excluir só a pasta");
  t.igual("  confirmada de novo, o conteúdo ocupa o lugar dela", ver(), "Campanha do Eclipse(Armas(Lâmina do Eclipse)) Relíquias(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol) Medalhão de Vidro) Pública da Ana Solta");

  /* A lista se atualiza com a janela aberta: vale o que ela mostrava. */
  restaurar(PRONTO); await abrir(); await opcao("Relíquias/", "Excluir");
  organizar(mover("Relíquias/", "Campanha do Eclipse/")); await T.reler(); await clicarE("Excluir só a pasta");
  t.igual("mudou de lugar e a tela já sabia, mas a janela não", [!!nomeDaPasta("Relíquias/"), /esta pasta foi para “Minha biblioteca › Campanha do Eclipse”/.test(texto())], [true, true]);

  restaurar(PRONTO); criarPasta("Vazia"); await abrir(); await opcao("Vazia/", "Excluir"); renomear("Vazia/", "Em uso"); await clicarE("Excluir pasta");
  t.igual("uma pasta vazia também", [nomeDaPasta("Vazia/"), titulo(), /“Vazia” passou a se chamar “Em uso”\./.test(texto())], ["Em uso", "Excluir a pasta “Em uso”?", true]);

  restaurar(PRONTO); await abrir(); await opcao("Relíquias/", "Excluir"); organizar({ tipo: "excluir_pasta", pastaId: id["Relíquias/"] }); await T.reler(); await clicarE("Excluir só a pasta");
  t.igual("já excluída em outra tela", [janela(), avisos()], [null, ["A pasta não existe mais: foi excluída em outra tela."]]);

  /* H, pela tela: nunca organizada à mão. */
  restaurar(PRONTO); await abrir(); await opcao("Campanha do Farol/", "Excluir"); await clicarE("Excluir só a pasta");
  const esperado = ["Campanha do Eclipse", "Armas", "Rituais", "Relíquias", "Pública da Ana", "Solta"];
  t.igual("H · as filhas ocupam o lugar da pasta", naTela(), esperado);
  await abrir(); t.igual("  depois de recarregar também", naTela(), esperado);
}

t.grupo("Renomear com a janela aberta");
{
  const abrirRenomear = async (nome, novo) => { await opcao(nome, "Renomear"); escrever(janela().querySelector("input"), novo); };
  restaurar(PRONTO); await abrir(); await abrirRenomear("Relíquias/", "Tesouros"); renomear("Relíquias/", "Artefatos"); await clicarE("Renomear");
  t.igual("outra tela renomeou antes: pergunta, com os dois nomes", [nomeDaPasta("Relíquias/"), titulo(), /Agora ela se chama “Artefatos”\. Você tinha escolhido “Tesouros”\./.test(texto())], ["Artefatos", "A pasta mudou de nome em outra tela", true]);
  renomear("Relíquias/", "Guardados"); await clicarE("Usar “Tesouros”");
  t.igual("  mudou de novo com a pergunta aberta: pergunta outra vez", [nomeDaPasta("Relíquias/"), /Agora ela se chama “Guardados”/.test(texto())], ["Guardados", true]);
  await clicarE("Usar “Tesouros”");
  t.igual("  decidido, vale", [nomeDaPasta("Relíquias/"), janela(), naTela().includes("Tesouros")], ["Tesouros", null, true]);

  restaurar(PRONTO); await abrir(); await abrirRenomear("Relíquias/", "Tesouros"); renomear("Relíquias/", "Artefatos"); await T.reler(); await clicarE("Renomear");
  t.igual("a lista já tinha se atualizado, mas a janela mostrava o nome velho: também pergunta", [nomeDaPasta("Relíquias/"), titulo()], ["Artefatos", "A pasta mudou de nome em outra tela"]);
  await clicarE("Deixar “Artefatos”");
  t.igual("  deixar mantém o de lá", [nomeDaPasta("Relíquias/"), naTela().includes("Artefatos")], ["Artefatos", true]);

  /* G, pela tela: foi e voltou ao mesmo nome. */
  restaurar(PRONTO); await abrir(); await abrirRenomear("Relíquias/", "Novo"); ["Primeira", "Segunda", "Terceira", "Quarta", "Relíquias"].forEach((x) => renomear("Relíquias/", x)); await clicarE("Renomear");
  t.igual("G · foi e voltou ao mesmo nome: o texto é igual, a decisão não", [nomeDaPasta("Relíquias/"), /Ela teve outros nomes e voltou a se chamar “Relíquias”\. Você tinha escolhido “Novo”\./.test(texto())], ["Relíquias", true]);

  restaurar(PRONTO); await abrir(); await abrirRenomear("Relíquias/", "Tesouros"); organizar(mover("Relíquias/", "Campanha do Eclipse/")); await clicarE("Renomear");
  t.igual("movida em outra tela: renomear não disputa com mover", [ver(), janela()], [FAROL.replace(" Relíquias(Medalhão de Vidro)", "").replace("Lâmina do Eclipse)", "Lâmina do Eclipse) Tesouros(Medalhão de Vidro)"), null]);

  restaurar(PRONTO); await abrir(); await abrirRenomear("Relíquias/", "Tesouros"); organizar({ tipo: "excluir_pasta", pastaId: id["Relíquias/"] }); await clicarE("Renomear");
  t.igual("excluída em outra tela: avisa", [janela(), avisos()], [null, ["A pasta não existe mais: foi excluída em outra tela."]]);
}

t.grupo("Mover, desfavoritar e mudar a visibilidade com a janela aberta");
{
  restaurar(PRONTO); await abrir(); await opcao("Solta", "Mover para");
  organizar(mover("Solta", "Relíquias/")); await T.reler();
  clicar(janela().querySelectorAll("[role=treeitem]").find((n) => /Campanha do Eclipse/.test(n.textContent)) || janela().querySelectorAll("button, [data-no]").find((n) => n.textContent.startsWith("Campanha do Eclipse"))); await respira();
  await clicarE(botao(/^Mover para/));
  t.igual("mudou de lugar com o seletor aberto, e a lista já tinha se atualizado: pergunta", [ver(), titulo()], [FAROL.replace("(Medalhão de Vidro) Pública da Ana Solta", "(Medalhão de Vidro Solta) Pública da Ana"), "“Solta” mudou de lugar em outra tela"]);

  restaurar(PRONTO); await abrir(); await opcao("Solta", "Tornar pública"); editar("Solta", { nome: "Rascunho secreto" }); await clicarE("Tornar pública");
  t.igual("tornar pública o que outra tela editou: não vai, e a pergunta volta com o que mudou", [registro("Solta").visibilidade, titulo(), /Em outra tela, “Solta” passou a se chamar “Rascunho secreto”\./.test(texto())], ["privado", "Tornar “Rascunho secreto” pública?", true]);
  editar("Solta", { descricao: "Mais segredo." }); await clicarE("Tornar pública");
  t.igual("  editada de novo: outra vez", [registro("Solta").visibilidade, /Ela foi editada em outra tela\./.test(texto())], ["privado", true]);
  await clicarE("Tornar pública");
  t.igual("  confirmada com o que está lá, vai", [registro("Solta").visibilidade, janela(), avisos()], ["publico", null, ["“Rascunho secreto” agora está pública."]]);

  restaurar(PRONTO); await abrir(); await opcao("Pública da Ana", "Tornar privada"); visibilidade("Pública da Ana", "privado"); await clicarE("Tornar privada");
  t.igual("já estava como a pessoa quer: é um pedido cumprido", [registro("Pública da Ana").visibilidade, janela(), avisos()], ["privado", null, ["“Pública da Ana” agora está privada."]]);

  restaurar(PRONTO); await abrir(A, "favoritos"); visibilidade("Ecos do Abismo", "privado", B); await T.reler(); await opcao("*Ecos do Abismo", "Remover favorito");
  organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }); visibilidade("Ecos do Abismo", "publico", B); organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: "" }); await T.reler(); await clicarE("Remover");
  t.igual("favoritada de novo com a pergunta aberta: a referência nova fica", [linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === A.id).length, avisos()], [1, ["Este favorito foi removido e adicionado de novo em outra tela. Ele continua na sua biblioteca."]]);
}

t.grupo("F · quem perguntou antes não desmente quem soube depois");
{
  const vaza = () => ["Ecos do Abismo", "Beto", "Dano 3d6", "data:image"].filter((x) => (doc.body.textContent + doc.body.querySelectorAll("img").map((n) => n.getAttribute("src")).join()).includes(x));
  /* Com imagem, e posto à mão no fim da pasta. */
  restaurar(PRONTO); B({ acao: "salvar_imagem_criatura", criaturaId: id["Ecos do Abismo"], imagem: PNG });
  organizar(mover("*Ecos do Abismo", "Campanha do Farol/Rituais/", { depois: ch("Luz do Farol"), lugar: "fim" })); const COM_IMAGEM = fotografar();
  const privada = () => visibilidade("Ecos do Abismo", "privado", B), publica = () => visibilidade("Ecos do Abismo", "publico", B);

  for (const [qual, onde] of [["ler_publicas", "Públicas"], ["ler_minha", "Minha biblioteca"]]) {
    restaurar(COM_IMAGEM); HI.esquecer([id["Ecos do Abismo"]]); await abrir(A, "favoritos"); await ate(() => doc.body.querySelectorAll("img").length, "a miniatura do favorito");
    t.igual(onde + ": à vista, com autor e imagem", vaza(), ["Ecos do Abismo", "Beto", "data:image"]);
    const segura = rede.segura[qual] = {}; if (qual === "ler_publicas") T.trocarArea("publicos"); else T.reler();
    await ate(() => segura.solta, "a consulta presa"); privada();
    if (qual === "ler_publicas") T.trocarArea("favoritos");
    await opcao("*Ecos do Abismo", "Ver original"); await ate(() => /indisponível/.test(titulo()), "a recusa");
    t.igual("  aberta depois de o autor a tornar privada: a janela perde o nome, o conteúdo e as ações", [titulo(), janela().querySelectorAll(".r-modal__rodape .r-botao").map((b) => b.textContent), vaza()], ["Criação indisponível", ["Fechar"], []]);
    await clicarE("Fechar"); segura.solta(); await respira(30);
    t.igual("  a resposta de antes chega e não traz nada de volta", [vaza(), naTela()], [[], ["Criação indisponível"]]);
    T.trocarArea("publicos"); await respira(20);
    t.igual("  nem em Públicas", vaza(), []);
    T.trocarArea("meus"); T.ir(id["Campanha do Farol/Rituais/"]); await respira(10);
    t.igual("  nem na pasta em que ela está", [vaza(), naTela()], [[], ["Luz do Farol", "Criação indisponível"]]);
    publica(); await opcao("*Ecos do Abismo", "Conferir disponibilidade"); await ate(() => doc.body.querySelectorAll("img").length, "a miniatura de volta");
    t.igual("  publicada de novo: volta no mesmo lugar, com nome e imagem", [naTela(), vaza().includes("Beto") && vaza().includes("data:image"), linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === A.id).length], [["Luz do Farol", "Ecos do Abismo"], true, 1]);
  }

  /* Com alguma coisa dela aberta na hora em que a notícia chega. */
  restaurar(COM_IMAGEM); await abrir(A, "favoritos"); clicar(item("*Ecos do Abismo").querySelector(".hbb-item__menu"));
  t.ok("o menu do favorito mostra o nome", /Ecos do Abismo/.test(texto(doc.body.querySelector(".hbb-menu"))));
  privada(); await T.reler();
  t.igual("  a lista soube que ela saiu do ar: o menu fecha", [doc.body.querySelector(".hbb-menu"), vaza()], [null, []]);

  restaurar(COM_IMAGEM); await abrir(A, "favoritos"); await opcao("*Ecos do Abismo", "Ver original"); await ate(() => /Conteúdo: Dano 3d6/.test(texto()) && janela().querySelector("img"), "a consulta com a imagem");
  clicar(janela().querySelector(".hb-imagem-grande__botao")); t.igual("a consulta aberta, com a imagem ampliada por cima", [janelas().length, titulo()], [2, "Ecos do Abismo"]);
  privada(); await T.reler();
  t.igual("  a lista soube: a ampliada fecha, e a consulta fica sem nome, conteúdo e ações", [janelas().length, titulo(), janela().querySelectorAll(".r-modal__rodape .r-botao").length, vaza()], [1, "Criação indisponível", 1, []]);

  restaurar(COM_IMAGEM); await abrir(A, "favoritos"); const presa = rede.segura.ler_homebrew = {}; await opcao("*Ecos do Abismo", "Ver original"); await ate(() => presa.solta, "o conteúdo preso");
  privada(); await T.reler(); presa.solta(); await respira(30);
  t.igual("o conteúdo pedido antes chega depois da notícia: não aparece", [titulo(), vaza()], ["Criação indisponível", []]);

  restaurar(COM_IMAGEM); HI.esquecer([id["Ecos do Abismo"]]); await abrir(A, "favoritos"); const figura = rede.segura.ler_miniaturas_homebrew = {}; HI.esquecer([id["Ecos do Abismo"]]); T.redesenhar(); T.trocarArea("meus"); T.trocarArea("favoritos");
  await ate(() => figura.solta, "a miniatura presa"); privada(); await T.reler(); figura.solta(); await respira(60);
  t.igual("a miniatura pedida antes também não", vaza(), []);

  restaurar(COM_IMAGEM); await abrir(); await conferirExclusao("Campanha do Farol/");
  t.ok("na conferência de uma exclusão, o favorito aparece pelo nome", /Ecos do Abismo/.test(texto(janela())));
  const tarda = rede.segura.excluir = {}; organizar(mover("Campanha do Farol/", "Relíquias/")); marcar(caixa()); clicar(confirmar()); await ate(() => tarda.solta, "a recusa presa");
  privada(); await T.reler(); tarda.solta(); await ate(() => mudou(), "a nova conferência");
  t.igual("  a prévia montada antes da perda não o cita mais", [/Ecos do Abismo/.test(texto(janela())), /indisponível/.test(texto(janela()))], [false, true]);

  /* O que não é perda. */
  restaurar(COM_IMAGEM); await abrir(A, "favoritos"); rede.troca.ler_homebrew = { ok: false, erro: "sem_conexao" }; await opcao("*Ecos do Abismo", "Ver original"); await respira(20);
  t.ok("sem conexão ao abrir: a janela oferece tentar de novo, e o favorito continua", titulo() === "Ecos do Abismo" && !!botao("Tentar novamente") && naTela()[0] === "Ecos do Abismo", texto());
  await clicarE(botao("Tentar novamente")); await ate(() => /Conteúdo: Dano 3d6/.test(texto()), "o conteúdo");
  t.ok("  e aí abre", !!botao("Copiar para minha biblioteca")); clicar(botao("Fechar"));
  rede.troca.ler_minha = { ok: false, erro: "servidor_falhou" }; await T.reler();
  t.igual("uma leitura que falha não apaga nada", naTela(), ["Ecos do Abismo"]);

  /* O autor excluiu e fez outra com o mesmo nome. */
  B({ acao: "excluir_homebrew", homebrewId: id["Ecos do Abismo"] }); const velha = id["Ecos do Abismo"]; criar(B, "Ecos do Abismo", { visibilidade: "publico" }); await T.reler();
  t.igual("outra com o mesmo nome não herda a referência", [naTela(), linhasDe("HOMEBREW_FAVORITOS").find((f) => f.ownerId === A.id).homebrewId], [["Criação indisponível"], velha]);
  id["Ecos do Abismo"] = velha;
}

t.grupo("Um editor aberto enquanto outra tela mexe (js/api.js)");
{
  const API = globalThis.RAMAApi, x = id.Solta, dado = (campo) => JSON.parse(registro("Solta").dadosJson)[campo];
  const editor = async () => { const r = (await API.lerHomebrew(x)).dados; return { r, g: API.gravacaoDe({}, r) }; };
  const de = async (F) => { restaurar(PRONTO); await abrir(F); };
  /* O pedido chega, e a resposta não. */
  const perdida = () => { rede.antes.salvar_homebrew = () => { quem(structuredClone(rede.corpos[rede.corpos.length - 1])); }; rede.troca.salvar_homebrew = { ok: false, erro: "sem_conexao" }; };

  await de(); let { r, g } = await editor(); editar("Solta", { nome: "Solta Afiada" });
  let s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui." }), g);
  t.igual("outra tela salvou antes: nada se grava, e a recusa diz como ela está", [s.erro, s.dados.nome, registro("Solta").nome, dado("descricao")], ["homebrew_editado", "Solta Afiada", "Solta Afiada", "Sintética: Solta."]);
  editar("Solta", { nome: "Solta de Novo" }); s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui." }), g);
  t.igual("  mudou outra vez antes de a pessoa decidir: pergunta outra vez", [s.erro, s.dados.nome], ["homebrew_editado", "Solta de Novo"]);
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui." }), g);
  t.igual("  salvar de novo, sabendo disso, põe esta versão", [s.ok, registro("Solta").nome, dado("descricao")], [true, "Solta", "Daqui."]);
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui, outra vez." }), g);
  t.igual("  e a gravação seguinte do mesmo editor já sabe a versão de agora", [s.ok, dado("descricao")], [true, "Daqui, outra vez."]);

  await de(); visibilidade("Solta", "publico"); ({ r, g } = await editor()); s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Um texto." }), g);
  visibilidade("Solta", "privado"); await API.salvarHomebrew(Object.assign({}, r, { descricao: "Outro texto." }), g); s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Outro texto." }), g);
  t.igual("guardar um texto não publica de novo o que outra tela tornou privado", [s.ok, registro("Solta").visibilidade, dado("descricao")], [true, "privado", "Outro texto."]);
  s = await API.salvarHomebrew(Object.assign({}, r, { visibilidade: "privado" }), g);
  t.igual("  a visibilidade só vai quando foi trocada neste editor", ["visibilidade" in rede.corpos[rede.corpos.length - 1].dados, registro("Solta").visibilidade], [true, "privado"]);

  await de(); ({ r, g } = await editor()); perdida(); s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Um." }), g);
  t.igual("a resposta se perdeu depois de gravar", [s.ok, s.gravacaoIncerta, dado("descricao")], [false, true, "Um."]);
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Um." }), g);
  t.igual("  de novo, igual: é a mesma gravação, sem conflito consigo mesma", [s.ok, s.repetida], [true, true]);
  await de(); ({ r, g } = await editor()); perdida(); await API.salvarHomebrew(Object.assign({}, r, { descricao: "Um." }), g);
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Dois." }), g);
  t.igual("  corrigida antes de saber: entra, sem perguntar pela própria edição", [s.ok, dado("descricao")], [true, "Dois."]);
  await de(); ({ r, g } = await editor()); perdida(); await API.salvarHomebrew(Object.assign({}, r, { descricao: "Um." }), g); editar("Solta", { descricao: "De outra tela." });
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Dois." }), g);
  t.igual("  mas a edição de outra tela no meio pergunta", [s.erro, dado("descricao")], ["homebrew_editado", "De outra tela."]);

  await de(); ({ r, g } = await editor()); A({ acao: "excluir_homebrew", homebrewId: x }); let n = linhasDe("HOMEBREW").length;
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui." }), g);
  t.igual("excluída em outra tela: salvar não a traz de volta", [s.erro, existe("Solta"), linhasDe("HOMEBREW").length], ["homebrew_excluido", false, n]);
  s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Daqui.", visibilidade: "publico" }), g);
  t.igual("  salvar de novo, sabendo disso, faz outra, e privada", [s.ok, s.dados.id !== x, linhasDe("HOMEBREW").length, linhasDe("HOMEBREW").find((h) => h.id === s.dados.id).visibilidade], [true, true, n + 1, "privado"]);
  t.igual("  e a resposta diz que é outra, para o aviso não falar em “atualizada”", s.outra, true);
  await de(); ({ r, g } = await editor()); s = await API.salvarHomebrew(Object.assign({}, r, { descricao: "Comum." }), g); t.igual("  o que uma edição comum não diz", [s.ok, s.outra], [true, undefined]);

  await de(); g = API.gravacaoDe({}); const nova = { tipo: "item", nome: "Recém-feita", sistema: "ordem", visibilidade: "publico" }; perdida(); await API.salvarHomebrew(nova, g);
  const feita = linhasDe("HOMEBREW").find((h) => h.nome === "Recém-feita"); A({ acao: "excluir_homebrew", homebrewId: feita.id }); ambiente.cache.clear(); n = linhasDe("HOMEBREW").length;
  s = await API.salvarHomebrew(nova, g);
  t.igual("A · criada sem resposta, excluída em outro aparelho, e o botão Salvar outra vez: não volta", [s.erro, linhasDe("HOMEBREW").length], ["homebrew_excluido", n]);
  s = await API.salvarHomebrew(Object.assign({}, nova), API.gravacaoDe({}));
  t.igual("  criar de propósito, noutro editor, faz outra", [s.ok, s.dados.id !== feita.id], [true, true]);

  await de(); ({ r } = await editor()); A({ acao: "excluir_homebrew", homebrewId: x });
  s = await API.salvarHomebrew(Object.assign({}, r), { daFicha: true });
  t.igual("uma ficha guardando a própria cópia, com a da biblioteca excluída: faz outra, privada, sem perguntar", [s.ok, s.dados.id !== x, linhasDe("HOMEBREW").find((h) => h.id === s.dados.id).visibilidade], [true, true, "privado"]);
}

t.grupo("Com a instalação pela metade, as mesmas garantias no que ela sabe fazer");
{
  /* Falta a aba dos favoritos: as pastas são uma lista, e se exclui uma coisa por vez. */
  restaurar(PRONTO); ["Campanha do Farol/Armas/", "Campanha do Farol/Rituais/", "Campanha do Eclipse/Armas/"].forEach((p) => organizar({ tipo: "excluir_pasta", pastaId: id[p] }));
  ambiente.planilha.deleteSheet(ambiente.planilha.getSheetByName("HOMEBREW_FAVORITOS")); globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear(); const METADE = fotografar();
  await abrir(); t.ok("a biblioteca abre no modo simples", !T.G.completa() && naTela().includes("Relíquias"));
  await opcao("Solta", "Excluir"); editar("Solta", { nome: "Espada do Protagonista" }); await clicarE("Excluir"); await ate(() => /Espada do Protagonista/.test(titulo()), "a pergunta de novo");
  t.igual("editada com a pergunta aberta: não sai, e a pergunta volta com o nome de agora", [existe("Solta"), titulo()], [true, "Excluir “Espada do Protagonista”?"]);
  await clicarE("Excluir"); t.igual("  confirmada, sai", [existe("Solta"), janela()], [false, null]);

  const outroNome = async (nome) => { await respira(3); A({ acao: "renomear_pasta_homebrew", pastaId: id["Relíquias/"], nome, visto: linhasDe("PASTAS").find((p) => p.id === id["Relíquias/"]).atualizadoEm }); };
  restaurar(METADE); globalThis.esquecerCabecalhos(); await abrir(); await opcao("Relíquias/", "Excluir"); await outroNome("Achados"); await clicarE("Excluir pasta"); await respira(20);
  t.igual("a pasta mudou de nome com a pergunta aberta: ela fica, e a tela diz", [nomeDaPasta("Relíquias/"), /Achados/.test(doc.body.textContent)], ["Achados", true]);
  restaurar(METADE); globalThis.esquecerCabecalhos(); await abrir(); await opcao("Relíquias/", "Renomear"); await outroNome("Achados"); await outroNome("Relíquias");
  escrever(janela().querySelector("input"), "Tesouros"); await clicarE("Renomear"); await respira(20);
  t.igual("G · foi e voltou ao mesmo nome: também pergunta", nomeDaPasta("Relíquias/"), "Relíquias");
  restaurar(PRONTO); globalThis.esquecerCabecalhos();
}

t.fim();
