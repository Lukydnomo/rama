/* =====================================================================
   R.A.M.A. — testes: os avisos e as janelas da página de uma campanha
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-avisos.js
       deno run --allow-read testes/executar-campanha-avisos.js --servico-avancado

   js/paginas/campanha*.js, js/api.js e js/ui.js de verdade, contra o backend no
   Apps Script simulado. Um pedido não chega, ou chega e a resposta se perde; a
   pessoa decide outra coisa, aqui ou em outra tela; e o “Tentar de novo” antigo
   é acionado pelo botão, pela função guardada e pelos dois ao mesmo tempo. Vale
   o que ficou nas abas, e o que saiu da página.

   As mesas dos sistemas estão em executar-campanha-mesas.js; as rolagens, os
   ajustes rápidos e o combate, em executar-campanha-filas.js. Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, C, linhasDe, fotografar, restaurar, PNG, personagens } from "./biblioteca-cenario.js";
import { bom, campanhaCheia, combatesDe, comRelogioLento, conta, documento, novaMesa, restos, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, abrirLista, acionar, respira } from "./campanha-pagina.js";
import { escrever } from "./dom-minimo.js";

const G = globalThis, OUTRA_CAPA = "data:image/png;base64,AAAA";
G.criarUsuario("aurora", "Aurora", "senha-de-teste"); G.criarUsuario("bento", "Bento", "senha-de-teste");
const m = novaMesa(A, "Mesa", { sistema: "ordem", descricao: "Primeira." });
bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele }));
semExecucao();
const PRONTA = fotografar();

/* ---------- o que está nas abas ---------- */
const linha = () => linhasDe("CAMPANHAS").find((l) => l.id === m), dados = () => JSON.parse(linha().dadosJson || "{}"), rev = () => Number(linha().rev);
const conf = () => [linha().nome, dados().descricao, linha().visibilidade === "publico" ? "Pública" : "Privada", dados().rolagensMestreOcultas ? "Ocultas" : "Visíveis"].join(" / ");
const nomes = {}; linhasDe("USUARIOS").forEach((u) => { nomes[u.id] = u.nome; });
const gente = () => linhasDe("CAMPANHA_MEMBROS").filter((l) => l.campanhaId === m).map((l) => nomes[l.userId]).sort().join("+") || "ninguém";
const mecanica = (aba) => { const l = linhasDe(aba).find((x) => x.campanhaId === m); return l ? (l.ativo === true || l.ativo === "true" ? "ligada" : "desligada") + " " + l.rev : "nunca"; };
const capa = () => { const l = linhasDe("CAMPANHA_CAPAS").find((x) => x.campanhaId === m); return !l ? "nenhuma" : l.imagem === OUTRA_CAPA ? "nova" : "primeira"; };
const porCapa = (imagem) => bom(A({ acao: "salvar_capa_campanha", campanhaId: m, imagem, largura: 1200, altura: 400 }));
const status = () => dados().ocultarStatusJogadores ? "escondido" : "à vista";
const docs = () => linhasDe("CAMPANHA_DOCUMENTOS").filter((l) => l.campanhaId === m), notas = () => linhasDe("CAMPANHA_NOTAS").filter((l) => l.campanhaId === m);

/* ---------- a pessoa na tela ---------- */
const MODOS = [["não chegou", "cortar"], ["chegou, e a resposta se perdeu", "perder"]];
const n = (p, acao) => p.enviados(acao).length;
const ultimo = (p) => p.pedidos[p.pedidos.length - 1];
const digitar = async (p, rotulo, texto) => { escrever(p.campo(rotulo), texto); await respira(); };
const abrir = async (aba, F) => { restaurar(PRONTA); return abrirCampanha(F || A, m, { aba: aba || "Configurações" }); };
const voltarAba = async (p, aba) => { await p.aba("Visão geral"); await p.aba(aba); };
/* Um pedido que falha, até o aviso dele. Quem repete sozinho na rede cai em
   todas. */
async function falhando(p, modo, acao, fazer) {
  const antes = p.pedidos.length, tinha = new Set(p.naTela().map((a) => a.no)), falhou = () => p.naTela().some((a) => !tinha.has(a.no));
  p.rede[modo][acao] = 9; await fazer();
  for (let i = 0; i < 80 && !falhou(); i++) await respira(10);
  p.rede[modo][acao] = 0; await respira(20);
  return p.pedidos.length > antes ? ultimo(p) : null;
}
const trocarSistema = async (p, id) => {
  const r = p.casca.querySelectorAll("input").find((i) => i.name === "trocar-sistema" && i.value === id);
  r.checked = true; r.dispatchEvent(new p.G.Event("change")); await p.clicar(/^Trocar de sistema…$/); await respira(30); await p.naJanela(/Trocar para/); await respira(30);
};
const doMenu = async (p, menu, item) => {
  await p.clicar(menu);
  const b = p.G.document.body.querySelectorAll("button").filter((x) => x.textContent === item).pop();
  if (!b) throw new Error("sem “" + item + "” em " + menu);
  await p.clicar(b); await respira(20);
};
const janela = (p) => p.G.document.body.querySelectorAll(".r-modal").pop() || null;
const naForma = (p, rotulo, texto) => { const c = janela(p).querySelectorAll(".r-campo").find((x) => x.querySelector("label") && x.querySelector("label").textContent === rotulo); escrever(c.querySelector("input, textarea, select"), texto); };
const avisos = (p) => p.naTela().map((a) => a.texto).join(" | ");
const noCorpo = async (p, que) => { const b = janela(p).querySelectorAll(".r-modal__corpo button").find((x) => que.test(x.textContent)); if (!b) throw new Error("sem o botão " + que + " no corpo da janela"); await p.clicar(b); };
/* O que a janela aberta diz antes dos botões (UI.recado). */
const recado = (p) => { const j = janela(p), r = j && j.querySelector(".r-modal__recado"); return r && r.nextSibling === j.querySelector(".r-modal__rodape") ? r.textContent : ""; };

/* =====================================================================
   CONFIGURAÇÕES
   ===================================================================== */

t.grupo("Configurações: o aviso antigo não passa por cima da decisão nova");
for (const [como, modo] of MODOS) {
  const p = await abrir();
  const velho = await falhando(p, modo, "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  t.ok(como + ": o aviso oferece repetir", !!velho && /Tentar de novo/.test(velho.rotulo) && conf() === "Mesa / Primeira. / " + (modo === "perder" ? "Pública" : "Privada") + " / Visíveis", conf());
  await p.clicar(/^Privada$/); await p.clicar(/^Ocultas$/); await p.clicar(/^Salvar campanha$/); await respira(30);
  const certa = "Mesa / Primeira. / Privada / Ocultas", r = rev();
  t.igual("  privada e com as rolagens ocultas, por decisão nova", conf(), certa);
  t.ok("  o aviso antigo saiu da tela", !p.botoes().some((b) => /Tentar/.test(b)));
  t.igual("  o botão, a função guardada e os dois juntos não mandam nada", await acionar(p, velho, ["salvar_campanha"]), 0);
  t.ok("  e a campanha ficou como estava, na mesma revisão", conf() === certa && rev() === r, conf() + " rev " + rev());
}
{
  /* A decisão nova é de outra tela, e esta ainda não sabe. */
  for (const [como, modo] of MODOS) {
    const p = await abrir(), velho = await falhando(p, modo, "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
    const q = await abrirCampanha(C, m, { aba: "Configurações" });
    if (modo === "cortar") await digitar(q, "Descrição", "Do Caio."); else await q.clicar(/^Privada$/);
    await q.clicar(/^Ocultas$/); await q.clicar(/^Salvar campanha$/); await respira(30);
    const certa = conf(), r = rev();
    t.ok(como + ": outra tela decidiu depois", /Privada \/ Ocultas/.test(certa), certa);
    await p.tocar(/Tentar de novo/); await respira(40);
    t.ok("  repetir não grava, e a tela diz por quê", conf() === certa && rev() === r && /mudou em outra tela/.test(avisos(p)), conf() + " | " + avisos(p));
    t.ok("  a página passou a mostrar a de lá, com o que a pessoa escolheu à espera", p.botao(/^Ocultas$/).getAttribute("aria-pressed") === "true" && /Conferir|Descartar|Alterações não salvas/.test(p.texto()));
    t.igual("  e o antigo continua mudo", await acionar(p, velho, ["salvar_campanha"]), 0);
  }
}

t.grupo("Configurações: cada envio leva um momento só do formulário");
{
  const p = await abrir();
  const velho = await falhando(p, "cortar", "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  await digitar(p, "Nome", "Rascunho"); await digitar(p, "Descrição", "Outra."); await p.clicar(/^Privada$/); await p.clicar(/^Ocultas$/);
  t.ok("mexer no formulário tira a validade do aviso", !p.botoes().some((b) => /Tentar/.test(b)) && (await acionar(p, velho, ["salvar_campanha"])) === 0 && conf() === "Mesa / Primeira. / Privada / Visíveis", conf());
  await p.clicar(/^Salvar campanha$/); await respira(30);
  t.igual("  salvar de novo manda o que está à vista, inteiro", conf(), "Rascunho / Outra. / Privada / Ocultas");
}
{
  /* Com o pedido no ar. */
  const p = await abrir();
  p.rede.antes.salvar_campanha = async () => { escrever(p.campo("Nome"), "Rascunho"); await p.clicar(/^Privada$/); await p.clicar(/^Ocultas$/); };
  await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); await respira(60);
  t.igual("mexer com o pedido a caminho não muda o que ele grava", conf(), "Mesa / Primeira. / Pública / Visíveis");
  t.ok("  e o que se mexeu continua no formulário, por salvar", p.campo("Nome").value === "Rascunho" && /Alterações não salvas/.test(p.texto()) && p.botao(/^Privada$/).getAttribute("aria-pressed") === "true");
  await p.clicar(/^Salvar campanha$/); await respira(30);
  t.igual("  salvo, vale", conf(), "Rascunho / Primeira. / Privada / Ocultas");
}
{
  const p = await abrir();
  p.rede.cortar.salvar_campanha = 1; p.rede.antes.salvar_campanha = async () => { escrever(p.campo("Nome"), "Rascunho"); };
  await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); await respira(60);
  t.ok("mexido com o pedido no ar, a falha dele não oferece repetir o que já mudou", !p.botoes().some((b) => /Tentar/.test(b)) && /salve de novo/.test(avisos(p)) && conf() === "Mesa / Primeira. / Privada / Visíveis", avisos(p));
}

t.grupo("Configurações: a repetição que ainda vale");
for (const [como, modo] of MODOS.concat([["a conexão caiu no meio da resposta", "partir"]])) {
  const p = await abrir(), r = rev();
  await falhando(p, modo, "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  await voltarAba(p, "Configurações");
  t.ok(como + ": o aviso continua depois de trocar de aba", p.botoes().some((b) => /Tentar/.test(b)));
  const k = ultimo(p); k.tocar(); k.tocar(); await respira(60);
  t.ok("  dois toques, uma aplicação", conf() === "Mesa / Primeira. / Pública / Visíveis" && rev() === r + 1, conf() + " rev " + rev());
  t.ok("  a tela diz que gravou, sem nada por salvar", /Campanha atualizada/.test(avisos(p)) && p.casca.querySelectorAll(".config-pendente").every((x) => x.hidden));
  t.igual("  depois de concluída, não manda mais", await acionar(p, k, ["salvar_campanha"]), 0);
}
{
  /* A sincronização conta que o pedido sem resposta tinha chegado. */
  const p = await abrir();
  await falhando(p, "perder", "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  await p.sincronizar(); await respira(30);
  t.ok("a sincronização reconhece o que tinha chegado, e o aviso sai", !p.botoes().some((b) => /Tentar/.test(b)) && /Campanha atualizada/.test(avisos(p)), avisos(p));
}
{
  const p = await abrir();
  await falhando(p, "cortar", "salvar_campanha", async () => { await digitar(p, "Nome", "Mesa nova"); await p.clicar(/^Salvar campanha$/); });
  const antes = n(p, "salvar_campanha");
  t.ok("fechar o aviso pelo × não grava nem mexe no formulário", p.fechar(/NÃO RESPONDEU/) && (await respira(40), n(p, "salvar_campanha")) === antes && p.campo("Nome").value === "Mesa nova" && conf() === "Mesa / Primeira. / Privada / Visíveis");
}
{
  /* A resposta demora, e outra tela grava e é vista antes dela. */
  const p = await abrir();
  p.rede.depois.salvar_campanha = async () => { bom(C({ acao: "salvar_campanha", campanhaId: m, dados: { nome: "Do Caio", visibilidade: "privado" } })); await p.sincronizar(); await respira(30); };
  await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); await respira(80);
  t.ok("a resposta atrasada não faz a tela voltar", p.campo("Nome").value === "Do Caio" && p.botao(/^Privada$/).getAttribute("aria-pressed") === "true" && conf() === "Do Caio / Primeira. / Privada / Visíveis", p.campo("Nome").value + " | " + conf());
}

/* =====================================================================
   PARTICIPANTES, MECÂNICA, SISTEMA, CAPA E STATUS
   ===================================================================== */

{
  /* A decisão seguinte bate na própria anterior, que tinha chegado, e a segunda
     ida dela é que fica sem resposta. */
  for (const [como, modo] of MODOS) {
    const p = await abrir(); await falhando(p, "perder", "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
    await p.clicar(/^Ocultas$/); p.rede.depois.salvar_campanha = () => { p.rede.antes.salvar_campanha = () => { p.rede[modo].salvar_campanha = 9; }; };
    await p.clicar(/^Salvar campanha$/); for (let i = 0; i < 40 && !/pode ter chegado/.test(avisos(p)); i++) await respira(10); p.rede[modo].salvar_campanha = 0;
    t.ok("a segunda decisão, sem resposta na segunda ida (" + como + "): ninguém é acusado de ter mexido", !/outra tela|Nada foi gravado/.test(avisos(p)) && p.botoes().some((b) => /Tentar/.test(b)), avisos(p));
    await p.tocar(/Tentar de novo/); await respira(40);
    t.igual("  e repetir conclui", conf(), "Mesa / Primeira. / Pública / Ocultas");
  }
}

t.grupo("Participantes: a composição antiga não volta");
for (const [como, modo] of MODOS) {
  restaurar(PRONTA); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [] }));
  const p = await abrirCampanha(A, m, { aba: "Configurações" });
  const velho = await falhando(p, modo, "salvar_participantes", async () => { await p.marcar("@aurora", true); await p.marcar("@bento", true); await p.clicar(/^Salvar participantes$/); });
  await voltarAba(p, "Configurações");
  await p.marcar("@bento", false); await p.marcar("@caio", true); await p.clicar(/^Salvar participantes$/); await respira(30);
  t.igual(como + ": a mesma quantidade, com outra pessoa", gente(), "Aurora+Caio");
  t.igual("  o aviso antigo não manda nada", await acionar(p, velho, ["salvar_participantes"]), 0);
  t.igual("  nem tira o Caio, nem traz o Bento", gente(), "Aurora+Caio");
}
{
  restaurar(PRONTA); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [] }));
  const p = await abrirCampanha(A, m, { aba: "Configurações" });
  await falhando(p, "cortar", "salvar_participantes", async () => { await p.marcar("@aurora", true); await p.clicar(/^Salvar participantes$/); });
  bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] }));
  await p.tocar(/Tentar de novo/); await respira(40);
  t.ok("outra tela mudou a lista: repetir não grava, e a escolha daqui fica por salvar", gente() === "Caio" && p.marca("@caio").checked && p.marca("@aurora").checked && /mudou em outra tela/.test(avisos(p)), gente() + " | " + avisos(p));
  await p.clicar(/^Salvar participantes$/); await respira(30);
  t.igual("  conferida e salva, ficam os dois", gente(), "Aurora+Caio");
}

t.grupo("Mecânica: ligada e desligada depois, o aviso antigo não religa");
for (const [rotulo, chave, aba, sim] of [["Hexatombe", "hexatombe", "CAMPANHA_HEXATOMBE", /Desligar/], ["Hacking", "hacking", "CAMPANHA_HACKING", null], ["Perigos complexos", "perigos", "CAMPANHA_PERIGOS", null]]) {
  for (const [como, modo] of MODOS) {
    const p = await abrir(), velho = await falhando(p, modo, "salvar_" + chave, () => p.marcar(rotulo, true));
    await p.sincronizar(); await voltarAba(p, "Configurações");
    if (!p.marca(rotulo).checked) { await p.marcar(rotulo, true); await respira(30); }
    await p.marcar(rotulo, false); await respira(); if (janela(p)) await p.naJanela(sim || /Desligar/); await respira(30);
    const certa = mecanica(aba);
    t.ok(rotulo + ", " + como + ": desligada por decisão posterior", /^desligada/.test(certa), certa);
    t.ok("  o antigo não manda nem liga", (await acionar(p, velho, ["salvar_" + chave])) === 0 && mecanica(aba) === certa, mecanica(aba));
  }
}
for (const [como, modo] of MODOS) {
  /* Ligada e desligada por outra tela: o estado é igual ao do começo. */
  const p = await abrir(), velho = await falhando(p, modo, "salvar_hexatombe", () => p.marcar("Hexatombe", true));
  const q = await abrirCampanha(C, m, { aba: "Configurações" });
  if (!q.marca("Hexatombe").checked) { await q.marcar("Hexatombe", true); await respira(30); }
  await q.marcar("Hexatombe", false); await respira(); await q.naJanela(/Desligar/); await respira(30);
  const certa = mecanica("CAMPANHA_HEXATOMBE");
  await p.tocar(/Tentar de novo/); await respira(60);
  t.ok(como + ": outra tela ligou e desligou, e o antigo não liga", mecanica("CAMPANHA_HEXATOMBE") === certa && /^desligada/.test(certa) && !p.marca("Hexatombe").checked && (await acionar(p, velho, ["salvar_hexatombe"])) === 0, mecanica("CAMPANHA_HEXATOMBE") + " | " + avisos(p));
}
{
  const p = await abrir();
  await falhando(p, "cortar", "salvar_hexatombe", () => p.marcar("Hexatombe", true));
  await p.tocar(/Tentar de novo/); await respira(40);
  t.ok("a que ainda vale liga, uma vez", /^ligada/.test(mecanica("CAMPANHA_HEXATOMBE")) && p.marca("Hexatombe").checked, mecanica("CAMPANHA_HEXATOMBE"));
}

t.grupo("Suplementos: a janela fica com o que foi marcado, e o aviso antigo não volta");
{
  const quais = () => { const x = (dados().suplementos || {}).ordem; return !x ? "todos" : x.join(" ") || "só o básico"; };
  const abrirJanela = async (p) => { await p.clicar(/^Gerenciar suplementos$/); await respira(20); };
  for (const [como, modo] of MODOS) {
    const p = await abrir(); await abrirJanela(p); await noCorpo(p, /^Só o livro básico$/);
    const velho = await falhando(p, modo, "salvar_campanha", () => p.naJanela(/^Salvar$/));
    t.ok(como + ": a janela continua aberta", !!janela(p) && !!velho && quais() === (modo === "perder" ? "só o básico" : "todos"), quais());
    await noCorpo(p, /^Ativar todos$/);
    t.ok("  marcar outra coisa tira a validade do aviso", !p.botoes().some((b) => /Tentar/.test(b)) && (await acionar(p, velho, ["salvar_campanha"])) === 0);
  }
  /* Outra tela mexeu: conta o que mudou, e salvar de novo é a resposta. */
  const p = await abrir(); await abrirJanela(p); await noCorpo(p, /^Só o livro básico$/);
  bom(C({ acao: "salvar_campanha", campanhaId: m, dados: { suplementos: { sistema: "ordem", ids: ["ordem.sah"] } } })); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("outra tela decidiu com a janela aberta: nada é gravado, e a janela diz o que mudou", quais() === "ordem.sah" && !!janela(p) && /Saiu: Arquivos Secretos 1/.test(recado(p)), quais() + " | " + avisos(p) + recado(p));
  await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("  salvar de novo é a resposta", quais() === "só o básico" && !janela(p), quais());
}
{
  /* O que depende de um suplemento desligado só se desliga. */
  restaurar(PRONTA); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { limiteDeDados: true } })); bom(A({ acao: "salvar_hexatombe", campanhaId: m, rev: 0, opId: crypto.randomUUID(), estado: { ativo: true } }));
  bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { suplementos: { sistema: "ordem", ids: [] } } })); const p = await abrirCampanha(A, m, { aba: "Configurações" });
  for (const [que, ficou] of [["Limite de Dados nas ameaças", () => !dados().limiteDeDados], ["Hexatombe", () => /^desligada/.test(mecanica("CAMPANHA_HEXATOMBE"))]]) {
    const caixa = p.marca(que), diz = () => caixa.closest(".pilha--curta").querySelector(".t-aviso").textContent, antes = [caixa.checked, caixa.disabled, /desligar/.test(diz())];
    await p.marcar(que, false); if (janela(p)) await p.naJanela(/^Desligar$/); await respira(40);
    t.igual(que + ", com o suplemento desligado: dá para desligar, e depois a caixa trava", [antes, ficou(), caixa.checked, caixa.disabled, /ligue o suplemento acima/.test(diz())], [[true, false, true], true, false, true, true]);
  }
}

t.grupo("Regras da mesa: o rascunho junta o que mudou, e o aviso antigo não volta");
{
  const DE_REGRAS = ["ordem/catalogo", "ordem/elementos", "ordem/poderes", "ordem/opcionais", "ordem/idade", "ordem/efeitos", "ordem/condicoes", "ordem/consumo", "ordem/inventario", "ordem/personalizacao", "ordem/aprendizado", "ordem/progressao", "ordem/habilidades-classe", "ordem/homebrew-ordem", "ordem/grade", "ordem/mesa-regras", "ordem/regras"];
  const PE2 = { id: "r-pe", alvo: "pe", operacao: "multiplicar", fator: 2, motivo: "PE em dobro" }, PV5 = { id: "r-pv", alvo: "pv", operacao: "somar", valor: 5, motivo: "Mais PV" };
  const regras = () => (dados().regrasOrdem || { operacoes: [] }).operacoes.map((o) => o.id + (o.ativo === false ? "×" : "") + (o.fator || o.valor)).join(" ");
  const gravar = (F, ops) => bom(F({ acao: "salvar_campanha", campanhaId: m, dados: { regrasOrdem: { operacoes: ops } } }));
  const comRegras = async () => { restaurar(PRONTA); gravar(A, [PE2, PV5]); return abrirCampanha(A, m, { aba: "Configurações", modulos: DE_REGRAS, telas: ["ordem/telas/mesa-editor"] }); };
  const TIRAR_PE = /^Remover .*(PE|Pontos de Esforço)/i, nasRegras = (p, que) => p.clicar(p.casca.querySelector(".mesa-campanha").querySelectorAll("button").find((b) => que.test(b.textContent) || que.test(b.getAttribute("aria-label") || "")));
  for (const [como, modo] of MODOS) {
    const p = await comRegras(); await nasRegras(p, TIRAR_PE);
    const velho = await falhando(p, modo, "salvar_campanha", () => p.clicar(/^Salvar regras$/));
    t.ok(como + ": o rascunho continua, e o aviso oferece repetir", !!velho && regras() === (modo === "perder" ? "r-pv5" : "r-pe2 r-pv5"), regras());
    await nasRegras(p, /^Descartar$/);
    t.ok("  descartar o rascunho tira a validade do aviso", (await acionar(p, velho, ["salvar_campanha"])) === 0 && regras() === (modo === "perder" ? "r-pv5" : "r-pe2 r-pv5"), regras());
  }
  /* Duas telas com o editor aberto, cada uma numa regra; depois, na mesma. */
  let p = await comRegras(); await nasRegras(p, TIRAR_PE); gravar(C, [PE2, Object.assign({}, PV5, { valor: 9 })]); await nasRegras(p, /^Salvar regras$/); await respira(40);
  t.ok("outra tela mudou outra regra: nada é gravado, e o rascunho junta as duas", regras() === "r-pe2 r-pv9" && /já estão no rascunho/.test(avisos(p)) && !p.casca.querySelector(".mesa-campanha").querySelectorAll("button").some((b) => TIRAR_PE.test(b.getAttribute("aria-label") || "")), regras() + " | " + avisos(p));
  await nasRegras(p, /^Salvar regras$/); await respira(40);
  t.igual("  conferido e salvo, valem as duas", regras(), "r-pv9");
  p = await comRegras(); await nasRegras(p, /^Desativar$/); gravar(C, [Object.assign({}, PE2, { fator: 3 }), PV5]); await nasRegras(p, /^Salvar regras$/); await respira(40);
  t.ok("a mesma regra mudou dos dois lados: nada é gravado, e o editor diz qual", regras() === "r-pe3 r-pv5" && /Mudaram aqui e em outra tela: /.test(p.casca.querySelector(".mesa-campanha").textContent), regras());
}

t.grupo("Viagens: o que se usa uma vez sai uma vez, e o que outro mestre mudou não some");
{
  const oid = () => crypto.randomUUID(), operar = (F, operacao) => bom(F({ acao: "viagem_operar", campanhaId: m, opId: oid(), operacao }), operacao.tipo);
  const vg = () => { const e = bom(A({ acao: "ler_viagens", campanhaId: m })).dados.estado; return e.viagens.find((x) => x.id === e.atualId) || e.viagens[e.viagens.length - 1]; }, estepes = () => vg().veiculos[0].reservas.estepe;
  restaurar(PRONTA); operar(A, { tipo: "ligar", ativo: true }); operar(A, { tipo: "nova_viagem", nome: "Serra" }); operar(A, { tipo: "veiculo", acao: "criar", modelo: "carroPopular" });
  operar(A, { tipo: "veiculo", veiculoId: vg().veiculos[0].id, dados: { equipamentos: ["estepe", "estepe"] } }); semExecucao(); const NA_ESTRADA = fotografar(), havia = estepes();
  const naViagem = async () => { restaurar(NA_ESTRADA); const p = await abrirCampanha(A, m, { aba: "Viagens" }); await respira(30); return p; };
  for (const [como, modo] of MODOS) {
    const p = await naViagem(); await falhando(p, modo, "viagem_operar", () => p.clicar(/^Usar estepe$/));
    await p.clicar(/^Usar estepe$/); await respira(40);
    t.ok(como + ": “Usar estepe” outra vez usa um só", estepes() === havia - 1 && (modo === "cortar" || /não somou outro/.test(avisos(p))), estepes() + " de " + havia + " | " + avisos(p));
    await p.clicar(/^Usar estepe$/); await respira(40);
    t.igual("  e uma terceira, depois de respondida, usa mais um", estepes(), havia - 2);
  }
  let p = await naViagem(); const area = () => p.casca.querySelectorAll("textarea").find((x) => /Notas do mestre/.test(x.getAttribute("aria-label") || ""));
  escrever(area(), "Da Ana."); operar(C, { tipo: "preparar", notas: "Do Caio." }); operar(C, { tipo: "notas", texto: "Do Caio." }); await p.clicar(area().parentNode.querySelectorAll("button").find((b) => /Guardar/.test(b.textContent))); await respira(40);
  t.ok("a nota que outro mestre reescreveu não é trocada sem aviso", vg().notas === "Do Caio." && /Isto mudou em outra tela antes/.test(avisos(p)) && area().value === "Do Caio.", vg().notas + " | " + area().value + " | " + avisos(p));
  escrever(area(), "Do Caio. E da Ana."); await p.clicar(area().parentNode.querySelectorAll("button").find((b) => /Guardar/.test(b.textContent))); await respira(40);
  t.igual("  vista a de lá, guardar põe a sua", vg().notas, "Do Caio. E da Ana.");
  p = await naViagem(); const guardar = () => p.clicar(area().parentNode.querySelectorAll("button").find((b) => /Guardar/.test(b.textContent)));
  escrever(area(), "Da Ana."); await falhando(p, "perder", "viagem_operar", guardar); operar(C, { tipo: "notas", texto: "Do Caio." }); await guardar(); await respira(40);
  t.ok("a nota que chegou sem resposta, e outro mestre reescreveu: repetir não diz que guardou", vg().notas === "Do Caio." && /outra tela mudou isto depois/.test(avisos(p)) && !/atualizadas/.test(avisos(p)), vg().notas + " | " + avisos(p));
  p = await naViagem(); await p.clicar(/^Preparar…$/); naForma(p, "Destino", "Porto"); await falhando(p, "perder", "viagem_operar", () => p.naJanela(/^Salvar$/)); operar(C, { tipo: "preparar", destino: "Farol" }); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("a preparação que chegou sem resposta, e outro mestre trocou: a janela fica, e diz o que há lá", vg().destino === "Farol" && /Destino: agora “Farol”/.test(recado(p)) && !/atualizada/.test(avisos(p)), vg().destino + " | " + recado(p) + " | " + avisos(p));
  await p.naJanela(/^Salvar$/); await respira(40); t.ok("  salvar de novo, sabendo, vale", vg().destino === "Porto" && !janela(p), vg().destino);
  const viagens = () => bom(A({ acao: "ler_viagens", campanhaId: m })).dados.estado.viagens.length;
  for (const [abre, faz] of [[/^Nova viagem…$/, /^Criar$/]]) for (const [como, modo] of MODOS) {
    p = await naViagem(); const antes = viagens(); await p.clicar(abre); await falhando(p, modo, "viagem_operar", () => p.naJanela(faz)); await p.sincronizar(); await respira(30); await p.naJanela(faz); await respira(40);
    t.ok(String(faz).slice(2, -2) + " " + como + ", com a mesa relida no meio: a janela faz uma só", viagens() === antes + 1 && !janela(p), viagens() - antes + " | " + avisos(p));
  }
  p = await naViagem(); const usar = () => p.clicar(/^Usar estepe$/); await falhando(p, "partir", "viagem_operar", usar); await usar(); await respira(40);
  t.ok("a conexão caiu no meio da resposta: também é sem resposta, e o mesmo botão usa um só", estepes() === havia - 1 && /não somou outro/.test(avisos(p)), estepes() + " de " + havia + " | " + avisos(p));
  /* No site, a página guarda a conta com que abriu. */
  p = await naViagem(); p.G.RAMAAuth.agente = () => ({ id: A.id }); await falhando(p, "perder", "viagem_operar", usar); p.rede.conta = B; await usar(); await respira(30); p.rede.conta = A; await usar(); await respira(40);
  t.igual("outra conta entra e sai do navegador no meio: o gesto continua o mesmo", estepes(), havia - 1);
  p = await naViagem(); await p.clicar(/^Preparar…$/); operar(C, { tipo: "preparar", origem: "Vila", destino: "Porto" }); naForma(p, "Destino", "Serra Alta"); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("preparar com outra tela mexendo: a janela diz o que há lá, dentro dela", vg().destino === "Porto" && /Destino: agora “Porto”/.test(recado(p)), vg().destino + " | " + recado(p) + " | " + avisos(p));
  await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("  salvar de novo põe só o que se mudou aqui", vg().destino === "Serra Alta" && vg().origem === "Vila" && !janela(p), JSON.stringify([vg().origem, vg().destino]) + recado(p));
}

t.grupo("Sistema: o aviso antigo não traz o anterior de volta");
for (const [como, modo] of MODOS) {
  const p = await abrir(), velho = await falhando(p, modo, "salvar_campanha", () => trocarSistema(p, "vampiro"));
  await p.sincronizar(); await voltarAba(p, "Configurações"); await trocarSistema(p, "universal");
  const r = rev();
  t.ok(como + ": fica o escolhido depois, e o antigo não grava", dados().sistema === "universal" && (await acionar(p, velho, ["salvar_campanha"])) === 0 && dados().sistema === "universal" && rev() === r, dados().sistema);
}

t.grupo("Capa: a remoção antiga não leva a imagem nova");
for (const [como, modo] of MODOS) {
  restaurar(PRONTA); porCapa(PNG);
  const p = await abrirCampanha(A, m), velho = await falhando(p, modo, "salvar_capa_campanha", async () => { await p.clicar(/^Remover$/); await p.naJanela(/Remover/); });
  porCapa(OUTRA_CAPA);
  await p.tocar(/Tentar de novo/); await respira(60);
  t.ok(como + ": outra tela pôs outra capa, e ela fica", capa() === "nova" && (await acionar(p, velho, ["salvar_capa_campanha"])) === 0 && capa() === "nova", capa() + " | " + avisos(p));
}
{
  restaurar(PRONTA); porCapa(PNG);
  const p = await abrirCampanha(A, m);
  await falhando(p, "cortar", "salvar_capa_campanha", async () => { await p.clicar(/^Remover$/); await p.naJanela(/Remover/); });
  await p.aba("Configurações"); await digitar(p, "Nome", "Mesa rebatizada"); await p.clicar(/^Salvar campanha$/); await respira(30);
  t.ok("um nome novo não tira a validade da remoção", p.botoes().some((b) => /Tentar/.test(b)), JSON.stringify(p.botoes()));
  await p.tocar(/Tentar de novo/); await respira(60);
  t.ok("  repetida, tira a capa e deixa o nome novo", capa() === "nenhuma" && linha().nome === "Mesa rebatizada", capa() + " / " + linha().nome);
}

t.grupo("Status dos jogadores: esconder e mostrar");
for (const [como, modo] of MODOS) {
  const p = await abrir("Personagens"), chave = async () => { await p.clicar(p.casca.querySelector("#mesa-ocultar-status")); await respira(20); };
  const velho = await falhando(p, modo, "salvar_campanha", chave);
  await p.sincronizar(); if (status() === "à vista") await chave();
  if (p.casca.querySelector("#mesa-ocultar-status").getAttribute("aria-checked") !== "true") await p.sincronizar();
  await chave();
  t.ok(como + ": mostrar de novo vale, e o aviso antigo não esconde", status() === "à vista" && (await acionar(p, velho, ["salvar_campanha"])) === 0 && status() === "à vista", status());
}

t.grupo("Tirar uma ficha da campanha");
{
  const outra = () => bom(B({ acao: "criar_campanha", dados: { sistema: "ordem", nome: "Outra mesa" } })).dados.id, onde = () => linhasDe("PERSONAGENS").find((l) => l.id === personagens.dele).campanhaId;
  const tirar = async (p) => { await doMenu(p, /Mais ações/, "Tirar da campanha"); await p.naJanela(/Tirar da campanha/); await respira(30); };
  for (const [como, modo] of MODOS) {
    let p = await abrir("Personagens"), velho; const o = outra();
    velho = await falhando(p, modo, "vincular_personagem", () => tirar(p));
    bom(B({ acao: "vincular_personagem", campanhaId: o, personagemId: personagens.dele }));
    await p.tocar(/Tentar de novo/); await respira(40); await acionar(p, velho, ["vincular_personagem"]);
    t.ok(como + ": a ficha que foi para outra mesa fica lá", onde() === o);
    p = await abrir("Personagens"); velho = await falhando(p, modo, "vincular_personagem", () => tirar(p));
    bom(A({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele, vincular: false })); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: personagens.dele }));
    await p.tocar(/Tentar de novo/); await respira(40); await acionar(p, velho, ["vincular_personagem"]);
    t.ok("  a que saiu e voltou para esta fica aqui", onde() === m);
  }
  const p = await abrir("Personagens"); await falhando(p, "cortar", "vincular_personagem", () => tirar(p));
  await p.tocar(/Tentar de novo/); await respira(40);
  t.ok("a que ainda vale tira, e a ficha continua com quem é dela", onde() === "" && bom(B({ acao: "ler_personagem", personagemId: personagens.dele })).ok);
}

/* =====================================================================
   UMA AO LADO DA OUTRA, E A CONTA
   ===================================================================== */

t.grupo("Decisões independentes continuam independentes");
{
  const p = await abrir();
  await falhando(p, "cortar", "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  await falhando(p, "cortar", "salvar_participantes", async () => { await p.marcar("@aurora", true); await p.clicar(/^Salvar participantes$/); });
  const [um, dois] = p.pedidos.slice(-2);
  t.ok("os dois avisos ficam", p.botoes().filter((b) => /Tentar/.test(b)).length === 2);
  await um.fazer(); await respira(40);
  t.ok("resolver um não tira o outro", /Pública/.test(conf()) && p.botoes().filter((b) => /Tentar/.test(b)).length === 1 && !/Aurora/.test(gente()), conf() + " | " + gente());
  await dois.fazer(); await respira(40);
  t.ok("  que ainda vale, e grava só o dele", /Aurora/.test(gente()) && /Pública/.test(conf()), gente());
}

t.grupo("Outra conta, sem permissão, campanha excluída");
{
  const p = await abrir(), velho = await falhando(p, "cortar", "salvar_campanha", async () => { await p.clicar(/^Pública$/); await p.clicar(/^Salvar campanha$/); });
  p.rede.conta = C;
  t.ok("com outra conta neste navegador, nada sai em nome dela", (await acionar(p, velho, ["salvar_campanha"])) === 0 && /Privada/.test(conf()), conf());
  const depois = n(p, "salvar_participantes"); await p.marcar("@aurora", true); await p.clicar(/^Salvar participantes$/); await respira(30);
  t.ok("  nem por um botão da página", n(p, "salvar_participantes") === depois && !/Aurora/.test(gente()));
}
{
  restaurar(PRONTA);
  const q = await abrirCampanha(C, m, { aba: "Configurações" });
  const velho = await falhando(q, "cortar", "salvar_campanha", async () => { await q.clicar(/^Pública$/); await q.clicar(/^Salvar campanha$/); });
  bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); await velho.fazer(); await respira(40);
  t.ok("quem deixou de ser mestre não grava pelo aviso antigo", /Privada/.test(conf()) && !/sem o botão/.test(avisos(q)), conf() + " | " + avisos(q));
}
{
  restaurar(PRONTA);
  const q = await abrirCampanha(C, m, { aba: "Configurações" });
  const um = await falhando(q, "cortar", "salvar_campanha", async () => { await q.clicar(/^Pública$/); await q.clicar(/^Salvar campanha$/); });
  const dois = await falhando(q, "cortar", "salvar_participantes", async () => { await q.marcar("@aurora", true); await q.clicar(/^Salvar participantes$/); });
  bom(A({ acao: "excluir_campanha", campanhaId: m })); await um.fazer(); await respira(40);
  t.ok("a campanha excluída tira a página de quem estava nela", /Sem acesso a esta campanha/.test(q.texto()) && !q.botoes().some((b) => /Tentar/.test(b)), q.texto().slice(0, 120));
  t.ok("  e nenhum aviso dela manda mais nada", (await acionar(q, dois, ["salvar_participantes"])) === 0 && !linhasDe("CAMPANHA_MEMBROS").some((l) => l.campanhaId === m));
}

t.grupo("Excluir a campanha pela página");
for (const [como, modo] of MODOS) {
  const p = await abrir();
  await falhando(p, modo, "excluir_campanha", async () => { await p.clicar(/^Excluir campanha$/); await p.naJanela(/^Excluir$/); });
  t.ok(como + ": sem resposta, a página não diz que excluiu nem que falhou", p.foiPara === "" && /pode ter chegado ou não/.test(avisos(p)), avisos(p) + p.foiPara);
  await p.tocar(/Tentar de novo/); await respira(60);
  t.ok("  repetir termina, e leva à lista", !linha() && /campanhas\//.test(p.foiPara), p.foiPara);
}
{
  const p = await abrir(), velho = await falhando(p, "cortar", "excluir_campanha", async () => { await p.clicar(/^Excluir campanha$/); await p.naJanela(/^Excluir$/); });
  await digitar(p, "Nome", "Fica"); await p.clicar(/^Salvar campanha$/); await respira(30);
  t.ok("quem continua usando a campanha tira a validade da exclusão antiga", (await acionar(p, velho, ["excluir_campanha"])) === 0 && linha().nome === "Fica");
}

/* =====================================================================
   DOCUMENTOS E NOTAS
   ===================================================================== */

t.grupo("Documentos: a janela que cria faz um só");
for (const [como, modo] of MODOS) {
  const p = await abrir("Documentos");
  await p.clicar(/^\+ Documento$/); naForma(p, "Nome", "Carta"); naForma(p, "Descrição", "Um.");
  await falhando(p, modo, "salvar_documento", () => p.naJanela(/^Criar$/));
  t.ok(como + ": a janela fica, e o aviso diz que pode ter chegado", !!janela(p) && /pode ter chegado ou não/.test(avisos(p)), avisos(p));
  naForma(p, "Descrição", "Um. E mais."); await p.naJanela(/^Criar$/); await respira(40);
  t.igual("  “Criar” outra vez, com mais texto: um documento, com o texto de agora", docs().map((d) => d.nome + ": " + d.descricao), ["Carta: Um. E mais."]);
  t.ok("  e a janela fechou", !janela(p));
}
{
  const p = await abrir("Documentos");
  await p.clicar(/^\+ Documento$/); naForma(p, "Nome", "Carta"); naForma(p, "Descrição", "Um.");
  await falhando(p, "perder", "salvar_documento", () => p.naJanela(/^Criar$/));
  bom(C({ acao: "salvar_documento", campanhaId: m, rev: 1, dados: { id: docs()[0].id, nome: "Carta do Caio", descricao: "Um.", visiveis: [] } }));
  naForma(p, "Descrição", "Dois."); await p.naJanela(/^Criar$/); await respira(40);
  t.igual("outra tela mudou o nome do que a primeira tentativa criou: junta", docs().map((d) => d.nome + ": " + d.descricao), ["Carta do Caio: Dois."]);
}

t.grupo("Documentos: editar com outra tela mexendo");
{
  const comDoc = async () => { restaurar(PRONTA); const d = documento(A, m, "Mapa"); return [await abrirCampanha(A, m, { aba: "Documentos" }), d]; }, deLa = (d, r, x) => bom(C({ acao: "salvar_documento", campanhaId: m, rev: r, dados: Object.assign({ id: d, nome: "Mapa", descricao: "", visiveis: [] }, x) }));
  let [p, d] = await comDoc();
  await doMenu(p, /Opções de Mapa/, "Editar"); deLa(d, 1, { visiveis: [B.id] }); naForma(p, "Descrição", "Do porão."); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("cada um mexeu num campo: ficam os dois", docs()[0].descricao === "Do porão." && docs()[0].visiveisJson === JSON.stringify([B.id]), JSON.stringify(docs()[0]));
  [p, d] = await comDoc();
  await doMenu(p, /Opções de Mapa/, "Editar"); deLa(d, 1, { descricao: "Do sótão.", visiveis: [B.id] }); naForma(p, "Descrição", "Do porão."); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("o mesmo campo: nada é gravado, e a janela diz o que há lá", docs()[0].descricao === "Do sótão." && /Descrição: agora “Do sótão\.”/.test(recado(p)) && !avisos(p), recado(p) + " | " + avisos(p));
  await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("  salvar de novo é a resposta, e só nesse campo", docs()[0].descricao === "Do porão." && docs()[0].visiveisJson === JSON.stringify([B.id]) && !janela(p), JSON.stringify(docs()[0]));
  [p, d] = await comDoc();
  await doMenu(p, /Opções de Mapa/, "Editar"); naForma(p, "Descrição", "Um."); await falhando(p, "perder", "salvar_documento", () => p.naJanela(/^Salvar$/));
  naForma(p, "Descrição", "Um e dois."); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("o próprio envio, que tinha chegado, não é tomado por outra tela", docs()[0].descricao === "Um e dois." && !janela(p) && !/outra tela/.test(avisos(p)), avisos(p));
  t.ok("  e o aviso dele sai quando salva", !/pode ter chegado/.test(avisos(p)), avisos(p));
  for (const [como, modo] of MODOS) {
    [p, d] = await comDoc(); await doMenu(p, /Opções de Mapa/, "Editar");
    const beto = janela(p).querySelectorAll("label").find((x) => x.textContent === nomes[B.id]).querySelector("input"); beto.checked = true; beto.dispatchEvent(new p.G.Event("change"));
    await falhando(p, modo, "salvar_documento", () => p.naJanela(/^Salvar$/)); if (modo === "cortar") deLa(d, 1, { visiveis: [B.id] });
    deLa(d, 2, { visiveis: [] }); await p.naJanela(/^Salvar$/); await respira(40);
    t.ok("o acesso que se deu (" + como + ") e outro mestre tirou não volta sem se saber", docs()[0].visiveisJson === "[]" && /Quem pode ver: agora/.test(recado(p)), docs()[0].visiveisJson + " | " + recado(p) + " | " + avisos(p));
    await p.naJanela(/^Salvar$/); await respira(40); t.ok("  e, sabendo, volta", docs()[0].visiveisJson === JSON.stringify([B.id]) && !janela(p), docs()[0].visiveisJson);
  }

  [p, d] = await comDoc();
  await doMenu(p, /Opções de Mapa/, "Editar"); naForma(p, "Descrição", "Reescrito."); bom(C({ acao: "excluir_documento", campanhaId: m, documentoId: d })); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("excluído em outra tela: pergunta antes de criar outro", !docs().length && /Este documento foi excluído/.test(janela(p).textContent));
  await p.naJanela(/^Cancelar$/); await respira(30);
  t.ok("  sem sobra do recado de antes", !recado(p));
  t.ok("  cancelar deixa a janela com o que foi escrito", !docs().length && /Editar documento/.test(janela(p).textContent) && janela(p).querySelectorAll("textarea")[0].value === "Reescrito.");
  await p.naJanela(/^Salvar$/); await respira(30); await p.naJanela(/^Salvar como novo$/); await respira(40);
  t.ok("  e salvar como novo cria um, com outro id", docs().length === 1 && docs()[0].descricao === "Reescrito." && docs()[0].id !== d);

  [p, d] = await comDoc();
  await p.clicar(/Opções de Mapa/); deLa(d, 1, { nome: "Mapa do cofre" });
  await p.clicar(p.G.document.body.querySelectorAll("button").filter((x) => x.textContent === "Excluir").pop()); await respira(20); await p.naJanela(/^Excluir$/); await respira(40);
  t.ok("excluir o que mudou depois não exclui, e mostra como está", docs().length === 1 && /Nada foi excluído/.test(avisos(p)) && /Mapa do cofre/.test(p.texto()), avisos(p));
  [p, d] = await comDoc();
  await falhando(p, "perder", "excluir_documento", async () => { await doMenu(p, /Opções de Mapa/, "Excluir"); await p.naJanela(/^Excluir$/); });
  if (docs().length) throw new Error("cenário: a exclusão devia ter chegado");
  await doMenu(p, /Opções de Mapa/, "Excluir"); await p.naJanela(/^Excluir$/); await respira(40);
  t.ok("excluir de novo o que já saiu não é erro", /já não estava na campanha/.test(avisos(p)) && !/Mapa/.test(p.texto()), avisos(p));

  /* A imagem. O editor de recorte é de outra suíte: aqui, só o que ele entrega. */
  [p, d] = await comDoc();
  const enviar = []; p.G.RAMAEditorImagem = { escolher: async (_q, o) => { let r; for (const f of enviar.splice(0)) { await f(); r = await o.aoUsar({ imagem: PNG }); } return r; } };
  const img = () => { const l = linhasDe("CAMPANHA_DOCUMENTOS_IMAGENS").find((x) => x.documentoId === d); return l ? l.imagem : ""; };
  enviar.push(() => bom(C({ acao: "salvar_imagem_documento", campanhaId: m, documentoId: d, imagem: OUTRA_CAPA }))); await doMenu(p, /Opções de Mapa/, "Trocar imagem"); await respira(40);
  t.ok("a imagem que outra tela pôs enquanto se escolhia fica", img() === OUTRA_CAPA && /Outra tela trocou a imagem/.test(avisos(p)), avisos(p));
  enviar.push(() => 0, () => 0); await p.sincronizar(); await doMenu(p, /Opções de Mapa/, "Trocar imagem"); await respira(40);
  t.ok("  e usar de novo, avisado, troca", img() === PNG);
}

t.grupo("Notas do mestre");
{
  const nota = (x) => bom(A({ acao: "salvar_nota_mestre", campanhaId: m, dados: Object.assign({ titulo: "Segredo", conteudo: "Um." }, x) })).dados.id;
  let p = await abrir("Notas");
  await p.clicar(/^\+ Nota$/); naForma(p, "Título", "Segredo"); naForma(p, "Conteúdo", "Um."); await falhando(p, "perder", "salvar_nota_mestre", () => p.naJanela(/^Criar$/));
  await p.naJanela(/^Criar$/); await respira(40);
  t.igual("criar com a resposta perdida, e de novo: uma nota", notas().map((x) => x.titulo + ": " + x.conteudo), ["Segredo: Um."]);
  restaurar(PRONTA); let id = nota(); p = await abrirCampanha(A, m, { aba: "Notas" });
  await doMenu(p, /Opções da nota/, "Editar"); await respira(5);
  bom(C({ acao: "salvar_nota_mestre", campanhaId: m, dados: { id, titulo: "Segredo", conteudo: "Do Caio." } })); naForma(p, "Conteúdo", "Da Ana."); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("a nota que outro mestre reescreveu não é sobrescrita sem aviso", notas()[0].conteudo === "Do Caio." && /Conteúdo: agora “Do Caio\.”/.test(recado(p)), notas()[0].conteudo + " | " + recado(p));
  naForma(p, "Conteúdo", "Do Caio. E da Ana."); await p.naJanela(/^Salvar$/); await respira(40);
  t.igual("  juntado à mão, salva", notas()[0].conteudo, "Do Caio. E da Ana.");
  restaurar(PRONTA); id = nota(); p = await abrirCampanha(A, m, { aba: "Notas" });
  await doMenu(p, /Opções da nota/, "Editar"); naForma(p, "Conteúdo", "Dois."); await falhando(p, "perder", "salvar_nota_mestre", () => p.naJanela(/^Salvar$/));
  await respira(5); bom(C({ acao: "salvar_nota_mestre", campanhaId: m, dados: { id, titulo: "Segredo", conteudo: "Um." } })); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("a nota que chegou, e outro mestre voltou ao que era: não é trocada de novo sem aviso", notas()[0].conteudo === "Um." && /Conteúdo: agora “Um\.”/.test(recado(p)), notas()[0].conteudo + " | " + recado(p));
  restaurar(PRONTA); id = nota(); p = await abrirCampanha(A, m, { aba: "Notas" });
  await doMenu(p, /Opções da nota/, "Editar"); bom(C({ acao: "excluir_nota_mestre", campanhaId: m, notaId: id })); await p.naJanela(/^Salvar$/); await respira(40);
  t.ok("a nota excluída não volta sozinha", !notas().length && /Esta nota foi excluída/.test(janela(p).textContent));
  restaurar(PRONTA); id = nota(); p = await abrirCampanha(A, m, { aba: "Notas" });
  await respira(5); bom(C({ acao: "salvar_nota_mestre", campanhaId: m, dados: { id, titulo: "Segredo", conteudo: "Do Caio." } }));
  await doMenu(p, /Opções da nota/, "Excluir"); await p.naJanela(/^Excluir$/); await respira(40);
  t.ok("nem é excluída por quem viu a de antes", notas().length === 1 && /Nada foi excluído/.test(avisos(p)), avisos(p));
}

/* =====================================================================
   A LISTA DE CAMPANHAS
   ===================================================================== */

t.grupo("A lista de campanhas");
{
  const minhas = () => linhasDe("CAMPANHAS").filter((l) => l.ownerId === A.id && l.id !== m), criarNa = async (p, nome) => { await p.clicar(/^\+ Nova campanha$/); naForma(p, "Nome", nome); const r = janela(p).querySelectorAll("input").find((i) => i.name === "sistema-da-campanha" && i.value === "universal"); r.checked = true; };
  for (const [como, modo] of MODOS) {
    restaurar(PRONTA); const p = await abrirLista(A); await criarNa(p, "Nova"); await falhando(p, modo, "criar_campanha", () => p.naJanela(/^Criar$/));
    naForma(p, "Descrição", "Com descrição."); await p.naJanela(/^Criar$/); await respira(60);
    t.ok(como + ": “Criar” outra vez faz uma campanha, com o que está na janela, e a abre", minhas().length === 1 && JSON.parse(minhas()[0].dadosJson).descricao === "Com descrição." && p.foiPara.includes(minhas()[0].id), JSON.stringify(minhas().map((l) => l.nome)) + p.foiPara);
  }
  restaurar(PRONTA); let p = await abrirLista(A);
  await criarNa(p, "Nova"); p.rede.conta = B; await p.naJanela(/^Criar$/); await respira(30);
  t.ok("com outra conta no navegador, a janela aberta não cria em nome dela", !linhasDe("CAMPANHAS").some((l) => l.nome === "Nova"), avisos(p));
  restaurar(PRONTA); p = await abrirLista(A); await criarNa(p, "Nova"); await falhando(p, "perder", "criar_campanha", () => p.naJanela(/^Criar$/));
  const saiu = minhas()[0].id; bom(A({ acao: "excluir_campanha", campanhaId: saiu })); await p.naJanela(/^Criar$/); await respira(40);
  t.ok("a que o primeiro envio criou saiu por outra tela: pergunta antes de criar outra", !minhas().length && /Esta campanha foi excluída/.test(janela(p).textContent), janela(p) && janela(p).textContent.slice(0, 120));
  await p.naJanela(/^Salvar como novo$/); await respira(60);
  t.ok("  e cria, com outro id", minhas().length === 1 && minhas()[0].id !== saiu && p.foiPara.includes(minhas()[0].id), p.foiPara);

  restaurar(PRONTA); p = await abrirLista(A);
  await doMenu(p, /Opções de Mesa/, "Renomear"); bom(C({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade: "publico", rolagensMestreOcultas: true } }));
  naForma(p, "Nome", "Mesa rebatizada"); await p.naJanela(/^Salvar$/); await respira(60);
  t.igual("renomear pela lista não desfaz o que outro mestre mudou", conf(), "Mesa rebatizada / Primeira. / Pública / Ocultas");
  restaurar(PRONTA); p = await abrirLista(A);
  await doMenu(p, /Opções de Mesa/, "Renomear"); naForma(p, "Nome", "Um"); await falhando(p, "perder", "salvar_campanha", () => p.naJanela(/^Salvar$/)); naForma(p, "Nome", "Dois"); await p.naJanela(/^Salvar$/); await respira(60);
  t.ok("  nem toma o próprio envio, que tinha chegado, por outra tela", /^Dois/.test(conf()) && !janela(p) && !/outra tela/.test(avisos(p)), conf() + " | " + avisos(p));

  for (const [como, modo] of MODOS) {
    const deLa = (visibilidade) => bom(C({ acao: "salvar_campanha", campanhaId: m, dados: { visibilidade } }));
    restaurar(PRONTA); p = await abrirLista(A); await doMenu(p, /Opções de Mesa/, "Renomear"); await noCorpo(p, /^Pública$/); await falhando(p, modo, "salvar_campanha", () => p.naJanela(/^Salvar$/));
    if (modo === "cortar") deLa("publico");
    deLa("privado"); await p.naJanela(/^Salvar$/); await respira(60);
    t.ok("Pública, que " + como + "; outro mestre volta a Privada: salvar de novo na mesma janela não a troca", /Privada/.test(conf()) && /Visibilidade: agora “Privada”/.test(recado(p)), conf() + " | " + recado(p) + " | " + avisos(p));
    await p.naJanela(/^Salvar$/); await respira(60);
    t.ok("  e outra vez, sabendo, troca", /Pública/.test(conf()) && !janela(p) && !/RESPONDEU/i.test(avisos(p)), conf() + " | " + avisos(p));
  }

  const excluir = async (p) => { await doMenu(p, /Opções de Mesa/, "Excluir"); await p.naJanela(/^Excluir$/); };
  for (const [como, modo] of MODOS) {
    restaurar(PRONTA); p = await abrirLista(A); await falhando(p, modo, "excluir_campanha", () => excluir(p));
    await p.tocar(/Tentar de novo/); await respira(60);
    t.ok(como + ": excluir pela lista, repetido, termina e a campanha sai", !linha() && !/Mesa/.test(p.casca.querySelector(".registros") ? p.casca.querySelector(".registros").textContent : "") && /removida/.test(avisos(p)), avisos(p));
  }
}

t.grupo("A exclusão que não cabe num pedido");
{
  restaurar(PRONTA);
  const cheia = campanhaCheia(A, "Mesa enorme", []), cs = combatesDe(cheia); semExecucao(); const CHEIA = fotografar();
  /* O servidor com o relógio andando depressa: cada pedido dá conta de pouco. */
  const lenta = Object.assign((corpo) => comRelogioLento(1500, () => A(corpo)), { id: A.id });
  const faixa = (p) => { const f = p.casca.querySelector(".campanhas-saida"); return f && !f.hidden ? f.textContent : ""; }, falta = () => Object.keys(restos(cheia, cs)).length;
  const excluir = async (p) => { await doMenu(p, /Opções de Mesa enorme/, "Excluir"); await p.naJanela(/^Excluir$/); };
  const ate = async (que) => { for (let i = 0; i < 300 && !que(); i++) await respira(10); return que(); };

  let p = await abrirLista(lenta); await excluir(p); await ate(() => faixa(p));
  t.ok("a lista já não mostra a campanha, e diz que está terminando", /Terminando de excluir “Mesa enorme”/.test(faixa(p)) && falta() > 0 && !p.casca.querySelectorAll(".registro__nome").some((x) => /enorme/.test(x.textContent)), faixa(p) + " " + falta());
  t.ok("  termina sozinha, e a faixa sai", await ate(() => !faixa(p)) && !falta(), JSON.stringify(restos(cheia, cs)));
  const feitas = n(p, "listar_campanhas"); await respira(150);
  t.ok("  e para de perguntar", n(p, "listar_campanhas") === feitas);

  restaurar(CHEIA); p = await abrirLista(lenta); p.rede.antes.listar_campanhas = null; await excluir(p); await ate(() => faixa(p)); p.rede.cortar.listar_campanhas = 9;
  t.ok("sem conexão no meio, a faixa diz o que falta e oferece continuar", await ate(() => /Falta tirar uma parte/.test(faixa(p))) && falta() > 0, faixa(p));
  p.rede.cortar.listar_campanhas = 0;
  const q = await abrirLista(lenta);
  t.ok("  outra página da mesma conta continua, sem a primeira", /Terminando/.test(faixa(q)) && await ate(() => !faixa(q)) && !falta(), faixa(q));
  await p.clicar(/^Continuar agora$/); await ate(() => !faixa(p));
  t.ok("  e a primeira, ao continuar, vê que acabou", !faixa(p));

  restaurar(PRONTA); p = await abrirLista(A);
  t.ok("sem nada saindo, não há faixa nem consulta a mais", !faixa(p) && n(p, "listar_campanhas") === 1);
}

ambiente.novaExecucao();
t.fim();
