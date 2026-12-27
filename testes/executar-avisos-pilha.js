/* =====================================================================
   R.A.M.A. — testes: os avisos dividem a tela com a página
   ---------------------------------------------------------------------
     deno run --allow-read testes/executar-avisos-pilha.js

   O js/ui.js e a API de verdade, num DOM mínimo com alturas de mentira: o que
   fica à vista, o que se recolhe e o que continua valendo. (O desenho se
   confere no navegador.) Recolher não é fechar; e um aviso superado não volta,
   nem recolhido, nem escondido por um menu ou por uma janela.
   ===================================================================== */

import { t, A, PRONTO, restaurar, linhasDe } from "./biblioteca-cenario.js";
import { pagina, daTela } from "./biblioteca-cliente.js";
import { No, clicar } from "./dom-minimo.js";

/* A coluna dos avisos, de baixo para cima, numa tela de `TELA` px. */
let TELA = 800, LARGURA = 1200, menuEm = null, janelaEm = null;
const cls = (n, c) => (n.className || "").split(/\s+/).includes(c), vazio = { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
const altura = (n) => n.hidden || !n.parentNode ? 0 : cls(n, "r-avisos__mais") ? 36 : cls(n, "r-aviso--fixo") ? 140 : cls(n, "r-aviso") ? 60 : 0;
const caixa = (top, bottom) => ({ top, bottom, left: 380, right: 820, width: 440, height: bottom - top });
Object.defineProperty(No.prototype, "offsetHeight", { configurable: true, get() { return altura(this); } });
No.prototype.getBoundingClientRect = function () {
  if (cls(this, "r-menu__lista")) return this.hidden || !menuEm ? vazio : caixa(...menuEm);
  if (cls(this, "r-modal")) return janelaEm ? caixa(...janelaEm) : vazio;
  const area = cls(this, "r-avisos") ? this : this.parentNode && cls(this.parentNode, "r-avisos") ? this.parentNode : null;
  if (!area) return vazio;
  let y = TELA - 16;
  const postos = area.children.filter((c) => altura(c)).reverse().map((c) => { const r = caixa(y - altura(c), y); y = r.top - 8; return [c, r]; });
  return this === area ? (postos.length ? caixa(y + 8, TELA - 16) : vazio) : (postos.find((x) => x[0] === this) || [0, vazio])[1];
};
const respira = (ms) => new Promise((r) => setTimeout(r, ms || 12));
async function nova(tela, largura) {
  TELA = tela || 800; LARGURA = largura || 1200; menuEm = janelaEm = null; restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), G = p.G, corpo = G.document.body;
  G.innerHeight = TELA; G.innerWidth = LARGURA;
  const observar = []; G.MutationObserver = class { constructor(f) { this.f = f; observar.push(this); } observe() { this.on = true; } disconnect() { this.on = false; } takeRecords() { return []; } };
  return Object.assign(p, {
    UI: G.RAMAUI, corpo, mudou: async () => { observar.filter((o) => o.on).forEach((o) => o.f([])); await respira(); }, vigia: () => observar.some((o) => o.on),
    vistos: () => cls(corpo.querySelector(".r-avisos"), "r-avisos--sob-menu") ? "nada" : corpo.querySelectorAll(".r-aviso").filter((n) => !n.hidden).map((n) => n.querySelector(".r-aviso__texto").textContent),
    mais: () => { const b = corpo.querySelector(".r-avisos__mais"); return b.hidden ? "" : b.textContent; },
    abrir: () => clicar(corpo.querySelector(".r-avisos__mais")),
    no: (que) => corpo.querySelectorAll(".r-aviso").find((n) => n.textContent.includes(que)),
    icone: (que, rotulo) => p.no(que).querySelectorAll("button").find((b) => b.getAttribute("aria-label") === rotulo),
  });
}
/* Um aviso que espera decisão, contando o que ele fez. */
function espera(p, nome) {
  const c = { usou: 0, dispensou: 0 };
  c.fechar = p.UI.avisoErro(nome, { fixo: true, acao: { rotulo: "Tentar de novo", aoClicar: () => { c.usou++; } }, aoDispensar: () => { c.dispensou++; } });
  c.botao = p.no(nome).querySelectorAll("button").find((b) => b.textContent === "Tentar de novo");
  return c;
}

t.grupo("O que fica à vista");
{
  const p = await nova(900);
  const a = espera(p, "Lanterna"), b = espera(p, "Colete"); p.UI.avisoOk("Equipado."); p.UI.avisoOk("Usado.");
  t.igual("cabendo, todos: os passageiros de um lado, os que esperam junto da borda, na ordem em que vieram", [p.vistos(), p.mais()], [["Equipado.", "Usado.", "Lanterna", "Colete"], ""]);
  clicar(a.botao);
  t.igual("resolver um deixa o outro, com o botão dele", [p.vistos(), a.usou, b.usou], [["Equipado.", "Usado.", "Colete"], 1, 0]);
  clicar(b.botao); t.igual("  que faz a operação dele", [a.usou, b.usou], [1, 1]);
}
{
  const p = await nova(640, 320);   // cabem 320 px
  const a = espera(p, "Lanterna"), b = espera(p, "Colete"); espera(p, "Corda");
  p.UI.avisoOk("Equipado."); p.UI.avisoOk("Usado.");
  t.igual("tela pequena: o último que espera decisão e a última resposta; o resto, atrás de um botão", [p.vistos(), p.mais()], [["Usado.", "Corda"], "Mais 3 avisos"]);
  p.abrir();
  t.igual("  que mostra todos", [p.vistos().length, p.mais()], [5, ""]);
  t.ok("  com o foco no primeiro que voltou, sem cair no botão que grava", p.G.document.activeElement.getAttribute("aria-label") && p.G.document.activeElement !== a.botao);
  clicar(a.botao); clicar(b.botao); t.igual("  cada botão com a sua operação", [a.usou, b.usou], [1, 1]);
}
{
  const p = await nova(640, 320); ["Lanterna", "Colete", "Corda"].forEach((x) => espera(p, x));
  const b = p.corpo.querySelector(".r-avisos__mais"); t.ok("o botão diz o que faz, e o que falta ver é um erro", /Mostrar/.test(b.getAttribute("aria-label")) && b.getAttribute("aria-expanded") === "false" && cls(b, "r-avisos__mais--erro"));
}

t.grupo("Recolher não é fechar");
{
  const p = await nova(); const a = espera(p, "Lanterna"), b = espera(p, "Colete");
  clicar(p.icone("Colete", "Recolher aviso"));
  t.igual("recolher tira os dois da vista, sem usar nem dispensar nenhum", [p.vistos(), p.mais(), a.usou + b.usou, a.dispensou + b.dispensou], [[], "2 avisos", 0, 0]);
  t.ok("  e o foco vai para o botão que os traz", p.G.document.activeElement === p.corpo.querySelector(".r-avisos__mais"));
  p.UI.avisoOk("Usado."); t.igual("  uma resposta passageira aparece", [p.vistos(), p.mais()], [["Usado."], "Mais 2 avisos"]);
  espera(p, "Corda"); t.igual("  um novo que espera decisão também, sem abrir os outros", [p.vistos(), p.mais()], [["Usado.", "Corda"], "Mais 2 avisos"]);
  p.abrir(); clicar(a.botao); clicar(p.icone("Colete", "Fechar aviso"));
  t.igual("de volta à vista: um se usa, o outro se dispensa", [a.usou, a.dispensou, b.usou, b.dispensou], [1, 0, 0, 1]);
  t.ok("um aviso passageiro não tem o que recolher", !p.icone("Usado.", "Recolher aviso") && !!p.icone("Usado.", "Fechar aviso"));
}
{
  const p = await nova(); const a = espera(p, "Lanterna"), b = espera(p, "Colete");
  clicar(p.icone("Colete", "Recolher aviso")); a.fechar();
  t.igual("superado enquanto recolhido: sai da conta", p.mais(), "1 aviso");
  p.abrir(); clicar(a.botao); t.igual("  não volta, e o botão guardado não faz nada", [p.vistos(), a.usou], [["Colete"], 0]);
  b.fechar(); t.igual("  sem nenhum, o botão some e ninguém mais vigia a página", [p.mais(), p.vigia()], ["", false]);
}
{
  /* O mesmo com um envio de verdade: a ficha guarda um item na biblioteca. */
  const p = await nova(), item = Object.assign(p.F.criarItem("item", { nome: "Lanterna" }), { tipo: "item" }), n = () => linhasDe("HOMEBREW").filter((h) => h.nome === "Lanterna").length, antes = n();
  const guardar = async (retomar) => { const r = await p.api.salvarHomebrew(item, retomar || p.api.gravacaoDaFicha("f|1")); if (!r.ok) p.UI.avisoDeFalha(r, "envio", { daFicha: true, nome: item.nome, tentarDeNovo: () => guardar(r.retomar) }); await respira(); };
  p.rede.perder.salvar_homebrew = 1; await guardar();
  const velho = p.pedidos[0]; clicar(p.icone("Lanterna", "Recolher aviso"));
  await guardar(); t.igual("o clique de novo na ficha conclui, e o aviso recolhido sai", [n() - antes, p.mais(), p.naTela().length], [1, "", 0]);
  const saiu = p.rede.corpos.length; await velho.fazer(); velho.tocar(); await respira();
  t.igual("  a ação dele já não manda nada", [p.rede.corpos.length - saiu, n() - antes], [0, 1]);
}

t.grupo("Menus, janelas e o fim da página");
{
  const p = await nova(); const a = espera(p, "Lanterna"), menu = p.UI.menu([{ rotulo: "Remover", aoClicar() {} }]); p.corpo.appendChild(menu);
  const lista = menu.querySelector(".r-menu__lista"); lista.hidden = false; menuEm = [100, 200]; await p.mudou();
  t.igual("um menu longe dos avisos: eles ficam", p.vistos(), ["Lanterna"]);
  menuEm = [600, 760]; await p.mudou(); t.igual("um menu embaixo deles: somem, e o menu fica livre", p.vistos(), "nada");
  p.UI.avisoOk("Usado."); await respira(300); t.igual("  o que chega nessa hora espera para ser lido", p.corpo.querySelectorAll(".r-aviso").length, 2);
  lista.hidden = true; await p.mudou(); t.igual("  fechado o menu, voltam", p.vistos(), ["Usado.", "Lanterna"]);
  await respira(300); t.igual("  e o passageiro tem o tempo dele", p.vistos(), ["Lanterna"]);
  lista.hidden = false; await p.mudou(); a.fechar(); lista.hidden = true; await p.mudou();
  t.igual("superado enquanto o menu o escondia: não volta", [p.vistos(), p.mais()], [[], ""]);
}
{
  const p = await nova(640, 320), raiz = p.G.document.documentElement; const a = espera(p, "Lanterna");
  janelaEm = [40, 500]; const m = p.UI.modal({ titulo: "Editar", botoes: [{ rotulo: "Salvar" }] }); await p.mudou();
  t.igual("uma janela embaixo do aviso: ele se recolhe", [p.vistos(), p.mais(), raiz.getAttribute("data-avisos-janela")], [[], "1 aviso", null]);
  janelaEm = [40, 640]; const falha = espera(p, "Salvar o item");
  t.igual("  a falha da própria janela aparece, e a janela abre lugar para ela", [p.vistos(), p.mais(), raiz.getAttribute("data-avisos-janela")], [["Salvar o item"], "Mais 1 aviso", "pe"]);
  const c = p.UI.modal({ titulo: "Confirmar", botoes: [{ rotulo: "Sim" }] }); await p.mudou();
  t.igual("  outra janela por cima: os dois esperam, e ela já nasce no lugar", [p.vistos(), p.mais(), raiz.getAttribute("data-avisos-janela")], [[], "2 avisos", "pe"]);
  c.fechar(); await p.mudou(); t.igual("  fechada, a falha volta para a janela dela", p.vistos(), ["Salvar o item"]);
  m.fechar(); await p.mudou();
  t.igual("sem janela, os dois à vista outra vez, e nada foi usado nem dispensado", [p.vistos().concat(p.mais()), raiz.getAttribute("data-avisos-janela"), a.usou + a.dispensou + falha.usou + falha.dispensou], [["Lanterna", "Salvar o item", ""], null, 0]);
}
{
  const p = await nova(), folga = () => (p.corpo.querySelector(".r-avisos-folga") || { style: {} }).style.height;
  p.UI.avisoOk("Usado."); t.ok("um aviso passageiro não mexe na altura da página", !folga());
  const a = espera(p, "Lanterna"); t.igual("o que espera decisão dá, no fim dela, o espaço que ocupa", folga(), 60 + 8 + 140 + 8 + "px");
  clicar(p.icone("Lanterna", "Recolher aviso")); a.fechar(); await respira(300); t.igual("  e o devolve", folga(), "0px");
}

t.grupo("O que os avisos dizem");
{
  const p = await nova(), dito = (o) => { p.UI.avisoDeFalha({ ok: false, erro: "sem_conexao", gravacaoIncerta: true }, "x", Object.assign({ tentarDeNovo() {} }, o)); return p.naTela().pop().texto; };
  const copia = dito({ origemRetoma: true }), outra = dito({});
  t.ok("cópia de uma ficha: o botão de origem também retoma a mesma", /próprio botão de copiar retomam esta mesma/.test(copia) && /sem duplicar/.test(copia) && !/faz outra/.test(copia));
  t.ok("duplicar uma criação: o botão de origem faz outra", /pelo botão de origem faz outra/.test(outra));
  const fonte = async (c) => await Deno.readTextFile(new URL("../js/" + c + ".js", import.meta.url));
  t.ok("quem retoma pelo botão de origem são as duas cópias de ficha, e só elas", (await Promise.all(["paginas/ficha", "paginas/personagens"].map(fonte))).every((x) => x.split("origemRetoma: true").length === 2)
    && !/origemRetoma/.test((await Promise.all(["paginas/homebrew", "paginas/catalogo", "paginas/criaturas-biblioteca"].map(fonte))).join("")));
}
{
  /* Progressão → Usar modelo da biblioteca, com a lista e a leitura falhando. */
  const p = await nova(), regs = [{ id: "m1", tipo: "progressao", nome: "Trilha do Farol", meu: true }]; let lista = { ok: false, erro: "sem_conexao" }, lido = { ok: false, erro: "prazo" }, adotou = 0;
  const Api = { listarHomebrew: async () => lista, frase: p.api.frase, semResposta: p.api.semResposta }, f = await daTela("paginas/ficha-progressao", ["motivoDaFalha", "abrirBiblioteca"], { el: p.G.RAMAUtil.el, U: p.G.RAMAUtil, UI: p.UI, global: { RAMAApi: Api }, console: { warn() {} }, P: () => ({ modeloDe: () => null }), lerModeloDaBiblioteca: async () => lido, adotar: () => { adotou++; }, mostrarAtualizacao() {} });
  const janela = () => p.corpo.querySelector(".r-modal"), texto = () => janela().textContent;
  for (const erro of ["sem_conexao", "prazo", "ocupado", "servidor_falhou", "um_erro_novo", undefined]) {
    lista = { ok: false, erro, dados: { segredo: "x" } }; f.abrirBiblioteca({ ficha: {} }); await respira();
    t.ok("a lista falha (" + erro + "): uma frase, na janela", /Não deu para abrir a lista/.test(texto()) && /Nada mudou na ficha/.test(texto()) && !/object Object|segredo|undefined|\{|se repete sozinho/.test(texto()));
    await p.naJanela(/Fechar/);
  }
  lista = { ok: true, dados: regs }; f.abrirBiblioteca({ ficha: {} }); await respira();
  const escolher = async () => { clicar(janela().querySelector(".prog-biblioteca")); await respira(); };
  await escolher(); t.ok("o modelo escolhido não abre: a janela e a lista continuam, com o motivo", !!janela() && /“Trilha do Farol” não abriu/.test(texto()) && !/object Object/.test(texto()) && !!janela().querySelector(".prog-biblioteca") && !adotou);
  lido = { ok: true, modelo: {} }; await escolher(); t.igual("  escolher de novo abre", [adotou, !!janela()], [1, false]);
}
{
  /* O lugar do indicador e dos botões: o desenho se confere no navegador. */
  const ler = async (c) => (await Deno.readTextFile(new URL("../" + c, import.meta.url))).replaceAll("\r\n", "\n");
  const [con, inv, css, m20] = await Promise.all(["js/admin/console.js", "js/paginas/ficha-inventario.js", "css/ficha.css", "css/modern20/ficha.css"].map(ler));
  t.ok("o console reserva o lugar de “Atualizando…” na linha do título", /console-adm__frente[\s\S]{0,400}seloDeAtividade/.test(con));
  t.ok("os botões do inventário ficam no fluxo, no Legacy", /classe: "inventario-painel"/.test(inv) && /\.inventario-painel > \.r-painel__acoes \{\s*position: static;/.test(css));
  t.ok("  e o Modern20 fica como era", /& \.inventario-painel > \.r-painel__acoes \{[^}]*margin: 0;/.test(m20));
}

t.fim();
