/* =====================================================================
   R.A.M.A. — testes: uma página do site, sem desenho
   ---------------------------------------------------------------------
   Os módulos de verdade do site, transporte incluído, com memória própria,
   falando com o backend simulado de testes/biblioteca-cenario.js no lugar do
   fetch. Duas abas são duas páginas; a outra conta é outra página.

     const p = await pagina(A)          A, B… do cenário
     p.api, p.F, p.H, p.G               RAMAApi, RAMAFicha, RAMAHabilidades e o window dela
     p.avisos                           [tipo, texto ou erro, contexto, "Tentar de novo"]
     p.rede.perder.salvar_homebrew = 1  o servidor atende, e a conexão cai antes da resposta
     p.rede.partir.salvar_homebrew = 1  o servidor atende, e a conexão cai no meio da resposta
     p.rede.tropecar.ler_homebrew = 1   o servidor atende, e volta a página de erro do Google (502)
     p.rede.cortar.salvar_homebrew = 1  o pedido não chega ao servidor
     p.rede.antes.salvar_homebrew = fn  roda antes de o pedido chegar
     p.rede.depois.ler_homebrew = fn    roda com a resposta pronta, antes de entregá-la
     p.rede.conta = B                   entraram com outra conta neste navegador
     p.rede.corpos                      o que saiu, inteiro
   Uma ação que vai dentro de um lote conta como se fosse sozinha: o que se
   arma para ela acontece com o lote que a leva.

   Com { telas: true }, a página usa o js/ui.js de verdade num DOM mínimo:
     p.naTela()                         os avisos à vista: [{ texto, botoes, no }]
     await p.tocar(/Tentar/)            clica no botão de um aviso
     p.pedidos                          o que cada aviso mandou fazer: [{ rotulo, fazer, tocar }]. Continua
                                        aqui depois de o aviso sumir da tela
     await p.naJanela(/Salvar/)         clica num botão da janela aberta
   E com qualquer uma, await p.carregar("paginas/campanha") roda mais um arquivo
   do site nela. Com --site=<pasta>, os módulos vêm do site de outra pasta: é
   como se vê um defeito antes da correção. Com { relogio }, as esperas do site
   são desse relógio ({ setTimeout, clearTimeout, setInterval, clearInterval }):
   é como testes/desempenho roda horas de sessão.

   Dados sintéticos.
   ===================================================================== */

import { instalar, clicar } from "./dom-minimo.js";

const OUTRO = (Deno.args.find((a) => a.startsWith("--site=")) || "").slice(7).replace(/\\/g, "/").replace(/\/*$/, "/");
const BASE = OUTRO.length > 1 ? new URL("file:///" + OUTRO) : new URL("../", import.meta.url);
const MODULOS = ["config", "util", "rede", "sistemas", "dados", "habilidades", "tema-modelo",
  "ordem/catalogo", "ordem/elementos", "ordem/pericias-usos", "ordem/poderes", "ordem/opcionais", "ordem/efeitos", "ordem/condicoes",
  "ordem/consumo", "ordem/inventario", "testes-universais", "ficha", "ordem/personalizacao", "ordem/aprendizado", "ordem/progressao", "ordem/ramificacao",
  "ordem/homebrew-ordem", "ordem/biblioteca", "ordem/mesa-regras", "ordem/regras", "ordem/rituais", "fichas-nativas", "criaturas", "validacao", "homebrew-adaptadores", "api"];
export const DA_BIBLIOTECA = ["ordem-manual", "homebrew-arvore", "homebrew-organizador", "homebrew-acervo", "homebrew-imagem"];

const guardados = {};
const fonte = async (c) => guardados[c] || (guardados[c] = (await Deno.readTextFile(new URL("js/" + c + ".js", BASE))).replaceAll("\r\n", "\n"));

export async function pagina(conta, mais, opcoes) {
  const telas = !!(opcoes && opcoes.telas);
  const no = () => ({ style: {}, dataset: {}, setAttribute() {}, appendChild() {} });
  const doc = { currentScript: null, hidden: false, createElement: no, addEventListener() {}, body: { appendChild() {} } };
  const G = { document: doc, navigator: { onLine: true }, location: { search: "", href: "http://localhost/" }, addEventListener() {}, setTimeout, clearTimeout, console, crypto: globalThis.crypto, performance: globalThis.performance };
  G.window = G; G.globalThis = G;
  if (telas) instalar(G);
  const rede = { corpos: [], perder: {}, partir: {}, tropecar: {}, cortar: {}, antes: {}, depois: {}, conta };
  const qual = (onde, acoes) => acoes.find((a) => onde[a]);
  const vez = (onde, acoes) => { const a = qual(onde, acoes); return onde[a] > 0 && onde[a]-- > 0; }, uma = (onde, acoes) => { const a = qual(onde, acoes), f = onde[a]; delete onde[a]; return f; };
  G.RAMAAuth = { token: () => "", agente: () => ({ id: rede.conta.id }), aoPerderSessao() {}, contaMudou: () => rede.conta !== conta };
  const caiu = () => { throw new TypeError("Failed to fetch"); };
  async function buscar(_url, o) {
    const dados = JSON.parse(o.body), acao = [dados.acao].concat(dados.acao === "lote" ? dados.pedidos.map((x) => x.acao) : []), antes = uma(rede.antes, acao);
    rede.corpos.push(dados);
    await null;
    if (antes) await antes(dados);
    if (vez(rede.cortar, acao)) caiu();
    const r = JSON.stringify(rede.conta(JSON.parse(o.body))), depois = uma(rede.depois, acao);
    if (depois) await depois();
    if (vez(rede.perder, acao)) caiu();
    if (vez(rede.partir, acao)) return { ok: true, status: 200, text: async () => { await null; caiu(); } };
    const errou = vez(rede.tropecar, acao);
    return { ok: !errou, status: errou ? 502 : 200, text: async () => errou ? "<html><body>Erro do Google</body></html>" : r };
  }
  /* As esperas do site, encurtadas; e o console dele, calado. */
  const R = Object.assign({ setTimeout: (f, ms) => setTimeout(f, (ms || 0) / 20), clearTimeout, setInterval, clearInterval }, opcoes && opcoes.relogio);
  if (opcoes && opcoes.relogio) G.requestAnimationFrame = (f) => R.setTimeout(f, 0);
  const logo = R.setTimeout, calado = Object.assign({}, console, { info() {}, warn() {}, error() {} });
  G.setTimeout = logo;
  const avisos = [], avisar = (tipo) => (x) => { avisos.push([tipo, x]); };
  if (!telas) G.RAMAUI = {
    avisoOk: avisar("ok"), avisoErro: avisar("erro"), avisoAtencao: avisar("atencao"),
    avisoDeFalha: (r, contexto, o) => { avisos.push(["falha", r.erro || "sem_resposta", contexto, (o && o.tentarDeNovo) || null, G.RAMAApi.frase(r, o)]); },
    ocupar: async (_b, f) => f(), modal: (o) => { G.ultimaJanela = o; return { fechar() { G.ultimaJanela = null; } }; },
  };
  if (!telas) Object.assign(G.RAMAUI, await daTela("ui", ["avisoDeGuardado"], { avisoOk: G.RAMAUI.avisoOk, avisoAtencao: G.RAMAUI.avisoAtencao }));
  const DE_TELA = telas ? ["Node", "HTMLElement", "Event", "matchMedia", "getComputedStyle", "requestAnimationFrame", "localStorage"] : [];
  const lista = MODULOS.concat(mais || []);
  if (telas) lista.splice(lista.indexOf("util") + 1, 0, "ui");
  const carregar = async (c) => { new Function("window", "globalThis", "document", "navigator", "location", "fetch", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "console", ...DE_TELA, await fonte(c))(G, G, G.document, G.navigator, G.location, buscar, logo, R.clearTimeout, R.setInterval, R.clearInterval, calado, ...DE_TELA.map((k) => G[k])); };
  for (const c of lista) await carregar(c);
  const p = { G, rede, avisos, telas, carregar, api: G.RAMAApi, F: G.RAMAFicha, H: G.RAMAHabilidades };
  if (telas) comTelas(p);
  return p;
}

function comTelas(p) {
  const UI = p.G.RAMAUI, deFalha = UI.avisoDeFalha, corpo = p.G.document.body, respira = () => new Promise((r) => setTimeout(r, 12));
  p.pedidos = [];
  p.naTela = () => corpo.querySelectorAll(".r-aviso").filter((n) => !n.classList.contains("r-aviso--saindo"))
    .map((n) => ({ no: n, texto: n.querySelector(".r-aviso__texto").textContent, botoes: n.querySelectorAll("button").map((b) => b.textContent).filter(Boolean) }));
  const botao = (que) => p.naTela().flatMap((a) => a.no.querySelectorAll("button")).find((b) => que.test(b.textContent));
  p.tocar = async (que) => { const b = botao(que); if (b) clicar(b); await respira(); return !!b; };
  p.fechar = (que) => { const a = p.naTela().find((x) => que.test(x.texto)); if (a) clicar(a.no.querySelectorAll("button").find((b) => b.getAttribute("aria-label") === "Fechar aviso")); return !!a; };
  p.naJanela = async (que) => { const b = corpo.querySelectorAll(".r-modal__rodape button").filter((x) => que.test(x.textContent)).pop(); if (!b) throw new Error("sem o botão " + que + " na janela"); clicar(b); await respira(); };
  UI.avisoDeFalha = (r, contexto, o) => {
    const antes = new Set(p.naTela().map((a) => a.no)), fechar = deFalha(r, contexto, o), novo = p.naTela().find((a) => !antes.has(a.no)), b = novo && novo.no.querySelectorAll("button").find((x) => x.textContent);
    if (novo && o && o.tentarDeNovo) p.pedidos.push({ rotulo: b ? b.textContent : "", fazer: o.tentarDeNovo, tocar: () => b && b.dispatchEvent(new p.G.Event("click")) });
    return fechar;
  };
}

/* Funções de dentro de um arquivo de tela, como estão lá. `escopo`: o que
   elas alcançam de fora. */
export async function daTela(arquivo, nomes, escopo) {
  const x = await fonte(arquivo);
  const corta = (nome) => {
    const m = new RegExp("\\n( +)(?:async )?function " + nome + "\\(").exec(x);
    if (!m) throw new Error("sem a função " + nome + " em " + arquivo);
    return x.slice(m.index, x.indexOf("\n" + m[1] + "}\n", m.index) + m[1].length + 3);
  };
  const chaves = Object.keys(escopo);
  return new Function(...chaves, nomes.map(corta).join("\n") + "\nreturn { " + nomes.map((n) => n + ": " + n).join(", ") + " };")(...chaves.map((k) => escopo[k]));
}
