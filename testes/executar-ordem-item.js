/* =====================================================================
   R.A.M.A. — testes do cartão de item do inventário de Ordem Paranormal
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem-item.js

   js/ordem/telas/ficha-item.js só APRESENTA o que o motor calcula. Aqui
   se confere, com os scripts reais da ficha num DOM mínimo, que:
     1. cada valor mostrado é o do motor (js/ordem/regras.js);
     2. a natureza de cada aviso é a certa (restrição, condição, ativo;
        aplicado pela ficha ou à mão);
     3. nada do que os módulos dizem se perde;
     4. os botões do cartão chamam as mesmas ações, uma vez;
     5. a ficha Universal não passa por aqui.
   Largura, tema e letra ampliada se conferem no navegador.
   ===================================================================== */

import { clicar, instalar } from "./dom-minimo.js";

const doc = instalar(globalThis);
const raiz = new URL("../", import.meta.url);
const pagina = await Deno.readTextFile(new URL("ficha/index.html", raiz));
const scripts = [...pagina.matchAll(/<script src="\.\.\/(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((c) => !/paginas\/ficha\.js$|js\/app\.js$|js\/versao\.js$/.test(c));
const naoCarregou = [];
for (const c of scripts) { try { (0, eval)(await Deno.readTextFile(new URL(c, raiz))); } catch (e) { naoCarregou.push(c + ": " + e.message); } }

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  igual(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const G = globalThis, R = G.RAMAOrdemRegras, I = G.RAMAOrdemInventario, F = G.RAMAFicha, X = G.RAMAFichaItemOrdem, S = G.RAMASecaoOrdemInventario;
t.grupo("Carga dos scripts da ficha");
t.ok("ficha-item.js e o inventário carregam", !!(X && S && G.RAMASecaoInventario), naoCarregou.slice(0, 5).join(" | "));
t.ok("ficha-item.js vem depois de ficha-ordem.js e antes da página", scripts.indexOf("js/ordem/telas/ficha-item.js") > scripts.indexOf("js/ordem/telas/ficha-ordem.js"));

/* ---------------- a ficha ---------------- */
const criar = (tipo, d) => Object.assign(F.criarItem(tipo, d), { id: d.id });
const mod = (id, nome, natureza, calculo, mais) => Object.assign({ id, nome, natureza, resumo: "Resumo de " + nome + ".", calculo }, mais || {});
const fuzil = () => criar("arma", { id: "fuzil", nome: "Fuzil de precisão", categoria: "Armas", dano: "2d10", critico: 19, multiplicador: 3, descricao: "Arma de uso militar.\n\n• Primeira regra.\n• Segunda regra.\n\nFonte: Ordem Paranormal RPG, p. 58.",
  ordem: { espacos: 2, quantidade: 1, categoria: 3, grupo: "arma", referencia: { fonte: "ordem-paranormal-rpg", pagina: 58 }, pericia: "pontaria",
    arma: { proficiencia: "tatica", tipo: "fogo", empunhadura: "duasMaos", alcance: "longo", tipoDano: "Balístico", municao: "Balas longas", capacidade: 1 },
    modificacoes: [mod("a", "Energética", "maldicao", {}, { elemento: "energia" }), mod("b", "Mira laser", "modificacao", { margem: 2 }), mod("c", "Mira telescópica", "modificacao", { alcance: 1 })] } });
function contexto(itens, extra, o) {
  const ficha = F.normalizar ? F.normalizar({ nome: "Íris", sistema: "ordem", ordem: { classe: "ocultista", nex: 60 } }) : {};
  ficha.sistema = "ordem";
  ficha.ordem = R.normalizar(Object.assign({ classe: "ocultista", origem: "academico", nex: 60, atributos: { agi: 1, for: 1, int: 2, pre: 3, vig: 1 }, pericias: { pontaria: { grau: "expert" } } }, extra || {}));
  ficha.inventario = { itens: itens.map((i) => F.normalizarItem(i)), limite: 0 };
  const c = { ficha, personagemId: "f1", gravacoes: 0, desenhos: 0, podeEditar: () => true, emEdicao: () => false, alterou() { c.gravacoes++; }, atualizar() { c.desenhos++; }, redesenhar() { c.desenhos++; }, irParaAba() {}, aba: () => "inventario" };
  return Object.assign(c, o || {});
}
const item = (ctx, id) => ctx.ficha.inventario.itens.find((i) => i.id === id);
const leitura = (m, k) => m.leituras.find((l) => l.chave === k);
const alerta = (m, re) => m.alertas.find((a) => re.test(a.titulo));

t.grupo("Arma complexa: os números são os do motor");
{
  const ctx = contexto([fuzil()]), it = item(ctx, "fuzil"), m = X.modelo(ctx, it), ef = R.armaEfetiva(ctx.ficha.ordem, ctx.ficha.inventario, it, ctx.ficha.pericias);
  t.igual("ataque", leitura(m, "ataque").valor, ef.dado + (ef.ataque.total < 0 ? "" : "+") + ef.ataque.total);
  t.igual("dano com o tipo na nota", [leitura(m, "dano").valor.indexOf(ef.dano) === 0, leitura(m, "dano").nota], [true, "Balístico"]);
  t.igual("crítico efetivo e base separados", [leitura(m, "critico").valor, leitura(m, "critico").base], ["17–20/x3", "base 19–20/x3"]);
  t.igual("alcance efetivo e base separados", [leitura(m, "alcance").valor, leitura(m, "alcance").nota, /^base Longo/.test(leitura(m, "alcance").base)], ["Extremo", "90 m", true]);
  t.igual("categoria: original, passos e efetiva", [m.categoria.base, m.categoria.passos.map((p) => p.texto + " " + p.rotulo + " " + p.origem), m.categoria.efetiva, m.categoria.acimaDeIV],
    [3, ["+II Energética maldição", "+I Mira laser modificação", "+I Mira telescópica modificação"], 7, true]);
  t.igual("a soma dos passos fecha com a efetiva", m.categoria.base + m.categoria.passos.reduce((s, p) => s + p.valor, 0), m.categoria.efetiva);
  t.igual("cada modificação diz o mesmo acréscimo que o motor somou", m.mods.map((x) => x.categoria), m.categoria.passos.map((p) => p.texto));
  t.igual("cada modificação diz o que muda na conta", m.mods.map((x) => x.naConta), [[], ["+2 na margem de ameaça"], ["+1 passo de alcance"]]);
  t.igual("natureza e elemento", [m.mods[0].natureza, m.mods[0].nomeDoElemento, m.mods[1].natureza], ["maldição", "Energia", "modificação"]);
  const p = alerta(m, /Sem proficiência/);
  t.igual("sem proficiência: restrição, aplicada à mão", [p.tom, p.aplicacao, /−2 dados/.test(p.texto)], ["restricao", "manual", true]);
  t.ok("a penalidade manual NÃO entrou no dado", leitura(m, "ataque").valor.indexOf("1d20") === 0);
  t.ok("quantidade e espaços", m.carga.quantidade === 1 && m.carga.unidade === 2 && m.carga.total === 2);
}

t.grupo("Golpe de Sorte no cartão da arma");
{
  const ctx = contexto([fuzil()], { extras: [{ ref: "xafort", tipo: "poder", chave: "afortunado", opcoes: {} }, { ref: "xgolpe", tipo: "poder", chave: "golpeDeSorte", opcoes: {} }] }), m = X.modelo(ctx, item(ctx, "fuzil"));
  t.igual("o crítico soma o poder à mira laser", [leitura(m, "critico").valor, leitura(m, "critico").base], ["16–20/x3", "base 19–20/x3"]);
  const c = m.conta.find((x) => /Margem/.test(x.titulo));
  t.igual("a conta diz de onde veio", [c.passos.map((p) => p.texto + " " + p.rotulo), c.total], [["+1 Golpe de Sorte"], "16–20"]);
  t.ok("sem a afinidade, o multiplicador não aparece", !m.conta.some((x) => /Multiplicador/.test(x.titulo)));
  t.ok("sem o poder, a conta não aparece", !X.modelo(contexto([fuzil()]), fuzil()).conta.some((x) => /Margem|crítico/.test(x.titulo)));
}

t.grupo("Proteções: em uso, guardada e superada");
{
  const prot = (id, nome, defesa, tipo, uso) => criar("armadura", { id, nome, defesa, ordem: Object.assign({ espacos: 2, categoria: 1, grupo: "protecao", protecao: { tipo } }, uso ? { emUso: true } : {}) });
  const ctx = contexto([prot("pes", "Proteção pesada", 10, "pesada", true), prot("lev", "Proteção leve", 5, "leve"), prot("ant", "Colete antigo", 5, "leve", true), prot("esc", "Escudo", 2, "escudo", true)]);
  const M = (id) => X.modelo(ctx, item(ctx, id));
  t.igual("estados", ["pes", "lev", "ant", "esc"].map((id) => M(id).estado), ["emUso", "guardada", "superada", "emUso"]);
  t.ok("superada diz por quem", /Proteção pesada/.test(alerta(M("ant"), /não vale/).texto));
  t.igual("pesada em uso: restrição que a ficha já conta", [alerta(M("pes"), /Penalidade/).tom, alerta(M("pes"), /Penalidade/).aplicacao], ["restricao", "aplicada"]);
  const uso = R.protecaoEmUso(ctx.ficha.inventario);
  t.ok("a soma com o escudo é a do motor", M("esc").textos.some((x) => x.linhas[0].indexOf("+" + (uso.defesa + uso.defesaEscudo) + " na Defesa") > 0));
  ctx.ficha.inventario.itens[0].ordem.emUso = false; delete ctx.ficha.inventario.itens[0].ordem.emUso;
  t.igual("pesada guardada: só avisa, sem dizer que está na conta", [alerta(M("pes"), /Penalidade/).tom, alerta(M("pes"), /Penalidade/).aplicacao], ["condicao", ""]);
}

t.grupo("Itens simples, antigos e com efeito");
{
  const ctx = contexto([criar("item", { id: "corda", nome: "Corda", ordem: { espacos: 1, categoria: 0, grupo: "geral" } }), { id: "velho", tipo: "item", nome: "Caderno antigo" },
    criar("item", { id: "hb", nome: "Medalha", ordem: { espacos: 0, categoria: 1, grupo: "geral", efeitos: [{ alvo: "pericia", chave: "vontade", valor: 1 }] } }),
    criar("item", { id: "moch", nome: "Mochila militar", ordem: { espacos: 0, categoria: 1, grupo: "geral", capacidade: 2 } })]);
  const c = X.modelo(ctx, item(ctx, "corda")), v = X.modelo(ctx, item(ctx, "velho"));
  t.igual("simples: sem leituras, alertas, contas nem textos vazios", [c.leituras, c.alertas, c.conta, c.textos, c.mods], [[], [], [], [], []]);
  const titulos = X.cartao(ctx, item(ctx, "corda"), {}).querySelectorAll(".oi-secao__titulo").map((n) => n.textContent);
  t.igual("simples aberto: só carga e registro", titulos, ["Carga e registro"]);
  t.igual("item sem bloco de Ordem: categoria não informada, espaço padrão", [v.categoria.informada, v.carga.padrao, v.carga.total], [false, true, 1]);
  t.igual("mochila: a capacidade é leitura", [leitura(X.modelo(ctx, item(ctx, "moch")), "capacidade").valor], ["+2"]);
  const h = item(ctx, "hb");
  if (h.ordem && h.ordem.efeitos && h.ordem.efeitos.length) {
    t.igual("efeito desligado depende de uso", X.modelo(ctx, h).alertas.map((a) => [a.tom, a.aplicacao]), [["condicao", ""]]);
    h.ordem.emUso = true;
    t.igual("efeito em uso já está na conta", X.modelo(ctx, h).alertas.map((a) => [a.tom, a.aplicacao]), [["ativo", "aplicada"]]);
  }
}

t.grupo("Nada do que os módulos dizem se perde");
{
  const antes = G.RAMAFichaArquivo2.observacoesDoItem, longo = "Explicação comprida do suplemento, que precisa da largura inteira para ser lida.";
  G.RAMAFichaArquivo2.observacoesDoItem = () => [["Curto", "valor"], ["Longo", longo], ["Aviso", "Só na missão.", { tom: "condicao", curto: "Só na missão" }], ["Usos", "2 de 3", { leitura: { valor: "2 de 3", nota: "restantes" } }]];
  const ctx = contexto([fuzil()]), m = X.modelo(ctx, item(ctx, "fuzil")), texto = X.cartao(ctx, item(ctx, "fuzil"), {}).textContent;
  G.RAMAFichaArquivo2.observacoesDoItem = antes;
  t.ok("curto vira característica", m.fatos.some((f) => f.rotulo === "Curto" && f.valor === "valor"));
  t.ok("longo vira texto na largura inteira", m.textos.some((x) => x.titulo === "Longo" && x.linhas[0] === longo));
  t.ok("com tom vira alerta", alerta(m, /Aviso/).tom === "condicao");
  t.ok("leitura fica à vista", m.leituras.some((l) => l.valor === "2 de 3"));
  t.ok("tudo aparece no cartão, com a descrição e a fonte", ["valor", longo, "Só na missão.", "2 de 3", "Primeira regra.", "Segunda regra.", "p. 58"].every((x) => texto.indexOf(x) >= 0));
}

t.grupo("O cartão: ações, menu e modo edição");
{
  const ctx = contexto([fuzil()]), it = item(ctx, "fuzil"), chamadas = [];
  const guarda = [S.atacar, S.rolarDano]; S.atacar = () => chamadas.push("ataque"); S.rolarDano = (c, a, critico) => chamadas.push("dano" + (critico ? "!" : ""));
  const no = X.cartao(ctx, it, { opcoes: [{ rotulo: "Beber tudo", jogo: "Beber", aoClicar: () => chamadas.push("beber") }, { rotulo: "Remover", aoClicar() {} }] });
  const botoes = no.querySelectorAll("button"), rotulo = (r) => botoes.find((b) => (b.getAttribute("aria-label") || "").indexOf(r) === 0);
  clicar(rotulo("Atacar com Fuzil de precisão")); clicar(rotulo("Rolar dano de Fuzil de precisão")); clicar(rotulo("Beber · Fuzil de precisão"));
  t.igual("um clique, uma ação", chamadas, ["ataque", "dano", "beber"]);
  t.ok("o menu continua com tudo, inclusive a ação que virou botão", no.querySelectorAll(".r-menu__item").map((b) => b.textContent).join("|") === "Beber tudo|Remover");
  t.ok("administração não vira botão", !rotulo("Remover"));
  t.igual("o cartão guarda a própria identidade ao redesenhar", no.querySelector("details").dataset.detalhe, "item:fuzil");
  t.ok("as ações vêm antes do texto", no.textContent.indexOf("Pontaria") < no.textContent.indexOf("Modificações e maldições"));
  const ed = X.cartao(Object.assign({}, ctx, { emEdicao: () => true }), it, { opcoes: [{ rotulo: "Beber tudo", jogo: "Beber", aoClicar() {} }] });
  t.ok("em edição: os valores continuam, os botões de jogo saem", !ed.querySelector(".oi-leitura--acao") && !ed.querySelector(".oi-acao") && ed.textContent.indexOf("17–20/x3") >= 0);
  const leitor = X.cartao(Object.assign({}, ctx, { podeEditar: () => false }), it, { opcoes: [{ rotulo: "Beber tudo", jogo: "Beber", aoClicar() {} }] });
  t.ok("quem só lê não ganha o botão que altera a ficha", !leitor.querySelector(".oi-acao"));
  [S.atacar, S.rolarDano] = guarda;
}

t.grupo("Tipo do item pelos dados, não pelo nome");
{
  const arma = (id, tipo, nome) => criar("arma", { id, nome: nome || "Peça", dano: "1d6", critico: 20, multiplicador: 2, ordem: { espacos: 1, categoria: 0, grupo: "arma", arma: { proficiencia: "simples", tipo } } });
  const geral = (id, ordem, mais) => Object.assign(criar("item", { id, nome: "Peça", ordem: Object.assign({ espacos: 1, categoria: 0, grupo: "geral" }, ordem) }), mais || {});
  const L = [["armaFogo", arma("v1", "fogo")], ["arco", arma("v2", "disparo", "Katana")], ["arma", arma("v3", "corpoACorpo", "Fuzil")], ["arremesso", arma("v4", "arremesso")],
    ["colete", criar("armadura", { id: "v5", nome: "Escudo", defesa: 5, ordem: { protecao: { tipo: "leve" } } })], ["protecao", criar("armadura", { id: "v6", nome: "Colete", defesa: 2, ordem: { protecao: { tipo: "escudo" } } })],
    ["municao", geral("v7", { grupo: "municao" })], ["mochila", geral("v8", { capacidade: 2 })], ["ritual", geral("v9", { grupo: "paranormal" })], ["item", geral("v10", {})], ["item", { id: "v11", tipo: "item", nome: "Pistola velha" }]];
  const ctx = contexto(L.map((x) => x[1]));
  t.igual("arma de fogo, arco, corpo a corpo, colete, escudo, munição, mochila, paranormal e genérico", L.map((x) => X.modelo(ctx, item(ctx, x[1].id)).visual), L.map((x) => x[0]));
  t.igual("o cartão usa o desenho do tipo", L.map((x) => { const n = X.cartao(ctx, item(ctx, x[1].id), {}).querySelector(".oi-tipo"); return n && n.dataset.visual; }), L.map((x) => x[0]));
}

t.grupo("Modificação: o que está na conta e o que se aplica na mesa, sem repetir");
{
  const f = fuzil();
  f.ordem.modificacoes[1].resumo = "+2 na margem de ameaça."; f.ordem.modificacoes[2].resumo = "Aumenta o alcance da arma em uma categoria. Permite usar Ataque Furtivo em qualquer alcance."; f.ordem.modificacoes[2].catalogoId = "op.mod.arma.mira-telescopica";
  f.ordem.modificacoes.push(mod("d", "Estranha", "modificacao", { margem: 2 }, { resumo: "+3 na margem de ameaça." }));
  const ctx = contexto([f]), m = X.modelo(ctx, item(ctx, "fuzil")), txt = X.cartao(ctx, item(ctx, "fuzil"), {}).textContent;
  t.igual("a frase igual ao cálculo sai; o resto fica", m.mods.slice(1).map((x) => x.resto), ["", "Permite usar Ataque Furtivo em qualquer alcance.", "+3 na margem de ameaça."]);
  t.igual("“margem de ameaça” da Mira laser aparece uma vez", txt.split("+2 na margem de ameaça").length - 1, 2 /* Mira laser e Estranha, uma cada */);
  t.ok("categoria acima de IV avisa com o número", !!alerta(m, /Categoria VIII, acima de IV/));
}

t.grupo("Proteção superada: botões e o que cada um muda");
{
  const prot = (id, nome, defesa, tipo, uso) => criar("armadura", { id, nome, defesa, ordem: Object.assign({ espacos: 2, categoria: 1, grupo: "protecao", protecao: { tipo } }, uso ? { emUso: true } : {}) });
  const monta = () => contexto([prot("pes", "Proteção pesada", 12, "pesada", true), prot("lev", "Proteção leve", 5, "leve"), prot("ant", "Colete antigo", 5, "leve", true), prot("esc", "Escudo", 2, "escudo", true)]);
  const estados = (c) => ["pes", "lev", "ant", "esc"].map((id) => X.modelo(c, item(c, id)).estado[0]).join("");
  const bots = (c, id) => X.cartao(c, item(c, id), {}).querySelectorAll(".oi-acoes button").map((b) => b.textContent);
  let c = monta();
  t.igual("em uso, guardada e superada", [bots(c, "pes"), bots(c, "lev"), bots(c, "ant")], [["Tirar de uso"], ["Usar"], ["Trocar por esta", "Tirar de uso"]]);
  S.definirProtecaoEmUso(c, item(c, "ant"), false);
  t.igual("tirar a superada de uso não mexe na que vale", [estados(c), R.protecaoEmUso(c.ficha.inventario).defesa], ["egge", 12]);
  c = monta(); S.definirProtecaoEmUso(c, item(c, "pes"), false);
  t.igual("tirar a pesada: a que continuava marcada passa a valer", [estados(c), R.protecaoEmUso(c.ficha.inventario).defesa], ["ggee", 5]);
  c = monta(); S.definirProtecaoEmUso(c, item(c, "ant"), true);
  t.igual("trocar por esta: uma só vestida, o escudo fica", estados(c), "ggee");
}

t.grupo("Painel de proficiências e resistências (Edição)");
{
  const TX = ["Teste A", "Teste-A", "Teste_A", "Teste / A"];
  const painel = (o) => { const c = contexto([], o, { emEdicao: () => true, campanhas: [], nomeDaCampanha: () => "" }); c.monta = () => { const n = doc.createElement("div"); doc.body.replaceChildren ? doc.body.replaceChildren(n) : doc.body.appendChild(n); [].concat(G.RAMASecaoOrdemGeral.aba(c)).forEach((x) => x && n.appendChild(x)); return n; }; return c; };
  const caixas = (n) => n.querySelectorAll(".proficiencias-edicao input"), nomes = (n) => n.querySelectorAll(".proficiencias-edicao label").map((l) => l.querySelector("span").childNodes[0].textContent);
  let c = painel({ proficienciasManuais: TX.map((texto) => ({ texto })) }), n = c.monta();
  const ids = caixas(n).map((x) => x.getAttribute("id"));
  t.igual("nomes parecidos têm ids diferentes", new Set(ids).size, ids.length);
  t.igual("cada rótulo aponta para a própria caixa", n.querySelectorAll(".proficiencias-edicao label").map((l) => l.getAttribute("for")), ids);
  const alvo = caixas(n)[nomes(n).indexOf("Teste-A")]; alvo.checked = false; alvo.dispatchEvent(new Event("change"));
  t.igual("desmarcar “Teste-A” tira só ela", c.ficha.ordem.proficienciasManuais.map((p) => p.texto), ["Teste A", "Teste_A", "Teste / A"]);
  t.ok("  e ela continua na lista para voltar atrás", nomes(c.monta()).includes("Teste-A"));
  c.emEdicao = () => false; c.monta(); c.emEdicao = () => true;
  t.ok("  até a edição terminar", !nomes(c.monta()).includes("Teste-A"));

  c = painel({ proficienciasManuais: Array.from({ length: R.MAX_PROFICIENCIAS_MANUAIS }, (_, i) => ({ texto: "Ofício " + i })) }); n = c.monta();
  const antes = JSON.stringify(c.ficha.ordem), simples = caixas(n)[nomes(n).indexOf("Armas simples")];
  simples.checked = false; simples.dispatchEvent(new Event("change"));
  const aviso = n.querySelector("[role=\"alert\"]");
  t.igual("no limite: a caixa volta, a ficha não muda e a tela avisa", [simples.checked, JSON.stringify(c.ficha.ordem) === antes, c.gravacoes, /Armas simples.*40 correções/.test(aviso.textContent)], [true, true, 0, true]);
}

t.grupo("Isolamento");
{
  const inv = await Deno.readTextFile(new URL("js/paginas/ficha-inventario.js", raiz)), css = await Deno.readTextFile(new URL("css/ordem-item.css", raiz)), m20 = await Deno.readTextFile(new URL("css/modern20/ordem-item.css", raiz));
  t.ok("só a ficha com perfil de Ordem usa o cartão novo", /if \(perfilDe\(ctx\)\) \{\s*return global\.RAMAFichaItemOrdem\.cartao/.test(inv));
  t.ok("a lista muda de molde só quando tem o cartão novo", /\.itens:has\(> \.oi-item\)/.test(css) && !/(^|\})\s*\.itens\s*[,{]/.test(css));
  const classes = (x) => [...x.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/(^|\})\s*([^{}@]+)\{/g)].map((k) => k[2]).filter((s) => !/\.oi-|&|:root/.test(s));
  t.igual("nenhuma regra fora das classes do item", classes(css).concat(classes(m20)).map((x) => x.trim()).filter(Boolean), []);
}

console.log(`\n${passaram} passaram, ${falharam} falharam`);
/* Um script da ficha deixa um relógio ligado: sem isto o processo não termina. */
Deno.exit(falharam ? 1 : 0);
