/* =====================================================================
   R.A.M.A. — testes: as mesas dos sistemas, com a resposta perdida e com
   outra tela decidindo no meio
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-mesas.js
       deno run --allow-read testes/executar-campanha-mesas.js --servico-avancado

   A página da campanha e as janelas da ficha, de verdade, contra o backend no
   Apps Script simulado: BRUTAL, Ordem II e Hora de Aventura, que mandam cada
   ação; e as mesas que se gravam inteiras (Vampiro, Goblins, Tormenta20,
   Oblívio, e em Ordem Hexatombe e Hacking). Para cada ação, o pedido não chega,
   ou chega e a resposta se perde; a pessoa repete pelo mesmo botão; outro
   mestre decide no meio. Vale o que ficou na mesa e nas fichas, e o que saiu da
   página. O pedido sem os campos novos, de um site antigo, vale como antes.

   Para acrescentar um sistema: uma linha em MESAS e um bloco com os casos dele.
   Os avisos do resto da página estão em executar-campanha-avisos.js. Dados
   sintéticos.
   ===================================================================== */

import { t, ambiente, A, B, C, linhasDe, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";
import { bom, conta, estragarFicha, novaMesa, oid, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha, acionar, MESAS, respira } from "./campanha-pagina.js";
import { pagina } from "./biblioteca-cliente.js";
import { clicar, escolher, escrever as porNoCampo, Evento, No } from "./dom-minimo.js";

/* O que o rascunho de um campo usa: quem escreve entra nele antes, e o botão de
   recuperar vem depois dele. */
No.prototype.insertAdjacentElement = function (onde, n) { return this.parentNode.insertBefore(n, onde === "afterend" ? this.nextSibling : this); };
const escrever = (n, texto) => { if (n) n.dispatchEvent(new Evento("focusin")); porNoCampo(n, texto); };

/* A campanha da ana, com o beto jogando e o caio também de mestre. `semear`
   prepara a mesa; cada caso começa dali. */
async function montar(sistema, semear) {
  restaurar(PRONTO);
  const s = MESAS[sistema], m = novaMesa(A, "Mesa", { sistema }), molde = await pagina(B, s.modulos, { telas: true });
  if (s.arruma) s.arruma(molde);
  bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
  const ficha = molde.F.criarFicha({ nome: "Bento", tipoFicha: sistema });
  if (s.bloco) ficha[sistema] = s.bloco(molde.G);
  const f = bom(B({ acao: "criar_personagem", dados: ficha })).dados.id;
  bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: f }));
  const mesa = {
    m, f,
    dados: (F) => bom((F || A)({ acao: s.ler, campanhaId: m })).dados,
    estado: () => mesa.dados().estado,
    /* Um pedido direto, sem a página. */
    pedir: (F, operacao, rev, opId) => F({ acao: s.operar, campanhaId: m, opId: opId || oid(), operacao, rev }),
    /* O outro mestre, vendo a mesa de agora. */
    outro: (operacao) => bom(mesa.pedir(C, operacao, mesa.dados().rev), "caio"),
    /* A mesa que se grava inteira: a de agora, com uma mudança. */
    grava: (F, muda) => { const l = bom(F({ acao: s.ler, campanhaId: m })), e = l.dados.estado; muda(e); return bom(F({ acao: s.salvar, campanhaId: m, rev: l.rev || l.dados.rev || 0, opId: oid(), estado: e })); },
    async abrir(F, o) {
      if (!(o && o.segue)) restaurar(mesa.pronta);
      const p = await abrirCampanha(F || A, m, { modulos: s.modulos, telas: s.telas });
      if (o && o.sessao) p.G.sessionStorage = o.sessao;
      if (s.arruma) s.arruma(p);
      await p.aba(s.aba); await respira(30);
      return comMesa(p, s.operar);
    },
    /* A ficha do Bento, só com o que as janelas dela usam. */
    async abrirFicha(F, o) {
      if (!(o && o.segue)) restaurar(mesa.pronta);
      const p = await pagina(F || B, s.modulos, { telas: true });
      p.casca = p.G.document.body; p.botao = (que) => p.casca.querySelectorAll("button").find((b) => que.test(b.textContent)) || null;
      p.enviados = (acao) => p.rede.corpos.filter((c) => c.acao === acao);
      p.clicar = async (que) => { clicar(p.botao(que)); await respira(20); };
      if (o && o.sessao) p.G.sessionStorage = o.sessao;
      for (const c of s.daFicha) await p.carregar(c);
      const J = p.G[s.jogo], ctx = { ficha: Object.assign({}, bom(await p.api.lerPersonagem(f)).dados, { campanhaId: m }), personagemId: f, podeEditar: () => true, atualizar() {}, alterou() {} };
      p.reler = () => J.carregar(ctx, true);
      await p.reler();
      return Object.assign(comMesa(p, s.operar), { ctx, J });
    },
  };
  await semear(mesa);
  semExecucao(); mesa.pronta = fotografar();
  return mesa;
}

function comMesa(p, acao) {
  p.janela = () => p.G.document.body.querySelectorAll(".r-modal").pop() || null;
  p.naForma = (rotulo, valor) => { const c = p.janela().querySelectorAll(".r-campo").find((x) => x.querySelector("label") && x.querySelector("label").textContent.indexOf(rotulo) === 0); escrever(c.querySelector("input, textarea, select"), valor); };
  p.valorNa = (rotulo) => { const c = p.janela() && p.janela().querySelectorAll(".r-campo").find((x) => x.querySelector("label") && x.querySelector("label").textContent.indexOf(rotulo) === 0); return c ? c.querySelector("input, textarea, select").value : "(sem a janela)"; };
  /* A aba de dentro da mesa: a última com esse nome. */
  p.dentro = async (nome) => { clicar(p.casca.querySelectorAll(".r-aba").filter((x) => x.textContent === nome).pop()); await respira(20); };
  /* O que a tela diz: nos avisos e dentro da janela aberta. */
  p.avisos = () => p.naTela().map((a) => a.texto).concat(p.G.document.body.querySelectorAll(".r-modal__recado").map((x) => x.textContent)).join(" | ");
  p.saiu = () => p.enviados(acao);
  /* Os ids diferentes que saíram: cada um é uma intenção. */
  p.ids = () => new Set(p.saiu().map((c) => c.opId)).size;
  /* Um pedido sem resposta, até a tela dizer. Quem repete sozinho na rede cai
     em todas. `qual`: a ação, se não é a de sempre. */
  p.semResposta = async (modo, fazer, qual) => {
    const ditos = () => p.naTela().map((a) => a.no).concat(p.G.document.body.querySelectorAll(".r-modal__recado")), tinha = new Set(ditos());
    p.rede[modo][qual || acao] = 9; await fazer();
    for (let i = 0; i < 80 && !ditos().some((n) => !tinha.has(n)); i++) await respira(10);
    p.rede[modo][qual || acao] = 0; await respira(20);
  };
  return p;
}
const MODOS = [["não chegou", "cortar"], ["chegou, e a resposta se perdeu", "perder"]];
/* As rolagens que uma ação do servidor deixou no histórico. */
const rolagensDe = (opId) => linhasDe("CAMPANHA_ROLAGENS").filter((l) => String(l.id).includes(opId)).map((l) => JSON.parse(l.dadosJson).rolagens);
/* A sessão de uma aba do navegador, que atravessa páginas e contas. */
const caixa = () => { const x = new Map(); return { getItem: (k) => x.has(k) ? x.get(k) : null, setItem: (k, v) => { x.set(k, String(v)); }, removeItem: (k) => { x.delete(k); }, get length() { return x.size; } }; };
/* Um caso que nem termina é uma falha, e os outros seguem. */
async function caso(nome, fn) { try { await fn(); } catch (e) { t.ok(nome + ": vai até o fim", false, e.message.slice(0, 160)); } }

const SEM_RESPOSTA = (a) => /O SERVIDOR NÃO RESPONDEU/.test(a.texto);
/* O mesmo botão, depois de uma resposta perdida: vale uma vez, e a tela diz. */
async function mesmoBotao(p, nome, modo, clique, valor, uma, duas) {
  const mais = async () => { const n = p.saiu().length; await clique(); for (let i = 0; i < 40 && p.saiu().length === n; i++) await respira(10); await respira(60); };
  await p.semResposta(modo, clique); await respira(60);
  await mais();
  t.igual(nome + ": repetir pelo mesmo botão vale uma vez", [valor(), p.ids()], [uma, 1]);
  if (modo === "perder") t.ok("  e a tela diz que o primeiro tinha chegado", /tinha chegado/.test(p.avisos()), p.avisos());
  t.igual("  e o aviso de antes sai da tela", p.naTela().filter(SEM_RESPOSTA).length, 0);
  if (duas === undefined) return;
  await mais();
  t.igual("  a vez seguinte é outra ação", valor(), duas);
}
/* Uma janela de ação: fica aberta, com o que se escolheu, até o servidor aceitar. */
async function daJanela(p, nome, modo, abrir, campo, valorEscrito, confirmar, valor, uma) {
  await abrir(); p.naForma(campo, valorEscrito);
  await p.semResposta(modo, () => p.naJanela(confirmar));
  t.igual(nome + ": sem resposta, a janela fica com o que se escolheu", p.valorNa(campo), valorEscrito);
  if (!p.janela()) return;
  const comBotao = p.naTela().filter((a) => SEM_RESPOSTA(a) && a.botoes.length).length;
  t.igual("  e diz como repetir: num aviso com o botão, ou ali dentro, sem cobrir o da janela", [comBotao + p.janela().querySelectorAll(".r-modal__recado").length, p.naTela().filter(SEM_RESPOSTA).length], [1, comBotao]);
  await p.naJanela(confirmar); await respira(30);
  t.igual("  repetir nela vale uma vez, e ela fecha", [valor(), p.ids(), !!p.janela()], [uma, 1, false]);
}

/* =====================================================================
   BRUTAL
   ===================================================================== */
{
  const mesa = await montar("brutal", async (x) => {
    x.outro({ tipo: "configurarAssassino", modelo: "bruto", aplicarPilha: true });
    x.outro({ tipo: "ajustarDiretora", campo: "pilha", delta: 9 });
    x.outro({ tipo: "marcador", alvo: x.f, nome: "Infecção", valor: 2 });
  });
  const sob = () => mesa.estado().sobreviventes[mesa.f], infeccao = () => sob().marcadores[0].valor, pilha = () => mesa.estado().diretora.pilha;
  const TINHA = (restaurar(mesa.pronta), pilha());

  t.grupo("BRUTAL · a mesa: o mesmo botão, depois de uma resposta perdida");
  for (const [dito, modo] of MODOS) await caso("“+1” " + dito, async () => {
    const p = await mesa.abrir();
    await mesmoBotao(p, "“Pilha da Diretora +1” " + dito, modo, () => p.clicar(/^Pilha da Diretora \+1$/), pilha, TINHA + 1, TINHA + 2);
  });
  for (const [dito, modo] of MODOS) await caso("“Dar PT” " + dito, async () => {
    const p = await mesa.abrir();
    await daJanela(p, "“Dar PT” " + dito, modo, () => p.clicar(/^\+ Desafio$/), "Quantos", "3", /^Dar PT$/, () => sob().pt, 3);
  });
  for (const [dito, modo] of MODOS) await caso("“+ Marcador” " + dito, async () => {
    const p = await mesa.abrir();
    await daJanela(p, "“+ Marcador” " + dito, modo, () => p.clicar(/^\+ Marcador$/), "Condição", "Possessão", /^Dar$/, () => sob().marcadores.length, 2);
  });

  t.grupo("BRUTAL · a mesa: outra tela mudou antes");
  await caso("marcador", async () => {
    const p = await mesa.abrir();
    mesa.outro({ tipo: "marcador", alvo: mesa.f, acao: "ajustar", marcador: sob().marcadores[0].id, valor: 5 });
    await p.clicar(/^Infecção \+1$/); await respira(30);
    t.igual("o “+” de um marcador visto em 2 não derruba o 5 de agora", infeccao(), 5);
    t.ok("  a tela mostra o de agora e pede para conferir", /Infecção 5/.test(p.casca.querySelectorAll("[aria-label]").map((x) => x.getAttribute("aria-label")).join("|")) && /mudou em outra janela/.test(p.avisos()), p.avisos());
    await p.clicar(/^Infecção \+1$/); await respira(30);
    t.igual("  e o “+” seguinte conta dele", infeccao(), 6);
    restaurar(mesa.pronta);
    bom(mesa.pedir(A, { tipo: "marcador", alvo: mesa.f, acao: "ajustar", marcador: sob().marcadores[0].id, valor: 4 }));
    t.igual("  um site antigo, que não diz de onde parte, ajusta como antes", infeccao(), 4);
  });
  await caso("sessão", async () => {
    const p = await mesa.abrir(); mesa.outro({ tipo: "novaSessao" });
    await p.clicar(/^Nova sessão$/); await respira(30);
    t.igual("“Nova sessão” que outra tela já começou: uma só", mesa.estado().sessao, 2);
    restaurar(mesa.pronta); bom(mesa.pedir(A, { tipo: "novaSessao" })); t.igual("  de um site antigo, como antes", mesa.estado().sessao, 2);
  });
  await caso("thriller", async () => {
    const p = await mesa.abrir(); await p.clicar(/^Novo Thriller$/); mesa.outro({ tipo: "novoThriller" }); mesa.outro({ tipo: "darPt", alvo: mesa.f, valor: 3, motivo: "Desafio" }); await p.sincronizar(); await respira(30);
    await p.naJanela(/^Começar$/); await respira(30);
    t.igual("“Novo Thriller” confirmado depois de outra tela começar um: o dela segue", sob().pt, 3);
    await p.clicar(/^Novo Thriller$/); await p.naJanela(/^Começar$/); await respira(30); t.igual("  pedir de novo, vendo o de agora, vale", sob().pt, 0);
  });
  await caso("vez", async () => {
    restaurar(mesa.pronta); mesa.outro({ tipo: "iniciarEncontro", participantes: [mesa.f], meta: 5 });
    const antes = mesa.pronta; mesa.pronta = fotografar();
    try {
      const p = await mesa.abrir(), vez = () => { const e = mesa.estado().encontro; return e.rodada + ": " + e.ordem[e.vez]; };
      if (vez() !== "1: " + mesa.f) mesa.outro({ tipo: "passarVez" });
      await p.sincronizar(); await respira(30);
      mesa.outro({ tipo: "passarVez" }); const agora = vez();
      await p.clicar(/^Passar a vez dela$/); await respira(30);
      t.igual("“Passar a vez dela” com a vez já passada: não pula o seguinte", vez(), agora);
    } finally { mesa.pronta = antes; }
  });

  t.grupo("BRUTAL · as janelas da ficha");
  for (const [dito, modo] of MODOS) await caso("teste " + dito, async () => {
    const p = await mesa.abrirFicha(), rolagens = () => mesa.estado().rolagens.length, antes = rolagens();
    p.G.RAMABrutalFicha.abrirTeste(p.ctx, {}); await respira();
    await p.semResposta(modo, () => p.naJanela(/^Rolar$/));
    t.ok("“Rolar” " + dito + ": a janela do teste fica", !!p.janela());
    if (!p.janela()) return;
    await p.naJanela(/^Rolar$/); await respira(30);
    t.igual("  de novo nela: uma rolagem só, e ela fecha", [rolagens() - antes, p.ids(), !!p.janela()], [1, 1, false]);
  });
}

/* =====================================================================
   ORDEM II
   ===================================================================== */
{
  const mesa = await montar("ordem2", async (x) => {
    x.outro({ tipo: "ponto", ponto: { nome: "Cofre", descricao: "Trancado", revelado: true, pistas: [{ pericias: ["percepcao"], dt: 6, texto: "Pegadas" }], contextual: "", notaPrivada: "" } });
  });
  const resumo = () => mesa.dados().personagens[0].resumo, ponto = () => mesa.estado().investigacao.pontos.find((x) => x.nome === "Cofre") || null;
  const PV = (restaurar(mesa.pronta), resumo().pv.atual);

  t.grupo("Ordem II · a mesa: o mesmo botão, depois de uma resposta perdida");
  for (const [dito, modo] of MODOS) await caso("“Nova missão” " + dito, async () => {
    const p = await mesa.abrir();
    await mesmoBotao(p, "“Nova missão” " + dito, modo, () => p.clicar(/^Nova missão/), () => mesa.estado().missao.numero, 2);
  });
  for (const [dito, modo] of MODOS) await caso("“Dano…” " + dito, async () => {
    const p = await mesa.abrir(); await p.dentro("Personagens");
    await daJanela(p, "“Dano…” " + dito, modo, () => p.clicar(/^Dano…$/), "Quanto", "2", /^Aplicar$/, () => resumo().pv.atual, PV - 2);
  });
  await caso("condições", async () => {
    const p = await mesa.abrir(); await p.dentro("Personagens"); await p.clicar(/^Condições…$/);
    const caixa = p.janela().querySelectorAll("input")[0], tem = () => (resumo().condicoes || []).includes("caido");
    const marcar = async (v) => { caixa.checked = v; caixa.dispatchEvent(new p.G.Event("change")); await respira(30); };
    await p.semResposta("cortar", () => marcar(true));
    t.igual("uma condição que não chegou não fica marcada na janela", [caixa.checked, tem()], [false, false]);
    await marcar(true); t.igual("  marcar de novo vale", [caixa.checked, tem()], [true, true]);
  });

  /* ---------- o ponto de interesse ---------- */
  const editar = async (nome) => {
    const p = await mesa.abrir();
    await p.dentro("Quadro"); if (nome !== false) { await p.clicar(/^Editar$/); await respira(20); }
    p.por = async (rotulo, texto) => { escrever(p.campo(rotulo), texto); await respira(); };
    p.salvar = async () => { await p.clicar(/^Salvar ponto$/); await respira(30); };
    p.aberto = () => !!p.casca.querySelector(".o2-editor-ponto");
    return p;
  };
  const DESCRICAO = "Descrição básica (os jogadores ouvem)", NOTA = "Nota privada / solução (só o Mestre)";
  const doCaio = (muda) => mesa.outro({ tipo: "ponto", ponto: Object.assign({}, ponto(), muda) });

  t.grupo("Ordem II · “Salvar ponto” com outro mestre no mesmo ponto");
  for (const sincroniza of [true, false]) await caso("campos diferentes", async () => {
    const p = await editar(), quando = sincroniza ? "a tela já sabia" : "a tela não sabia";
    await p.por(NOTA, "A senha é 7"); doCaio({ descricao: "Arrombado" });
    if (sincroniza) { await p.sincronizar(); await respira(40); }
    await p.salvar(); if (p.aberto()) await p.salvar();
    t.igual("cada um mudou um campo (" + quando + "): ficam os dois", [ponto().descricao, ponto().notaPrivada], ["Arrombado", "A senha é 7"]);
  });
  for (const sincroniza of [true, false]) await caso("mesmo campo", async () => {
    const p = await editar(), quando = sincroniza ? "a tela já sabia" : "a tela não sabia";
    await p.por(DESCRICAO, "Aberto"); doCaio({ descricao: "Arrombado" });
    if (sincroniza) { await p.sincronizar(); await respira(40); }
    await p.salvar();
    t.igual("o mesmo campo (" + quando + "): nada por cima, e o que se escreveu fica", [ponto().descricao, p.campo(DESCRICAO).value, p.aberto()], ["Arrombado", "Aberto", true]);
    if (!sincroniza) await p.salvar();
    t.ok("  a tela diz o que está lá", /Descrição básica: agora “Arrombado”/.test(p.avisos()), p.avisos());
    await p.salvar(); t.igual("  salvar de novo, sabendo, troca", [ponto().descricao, p.aberto()], ["Aberto", false]);
  });
  await caso("pistas", async () => {
    const p = await editar(); await p.clicar(/^\+ Linha$/);
    const linhas = p.casca.querySelectorAll(".o2-editor-ponto__pista"); escrever(linhas[1].querySelector("textarea"), "Fio cortado");
    doCaio({ descricao: "Arrombado", pistas: ponto().pistas.map((q) => Object.assign({}, q, { dt: 9 })) }); await p.sincronizar(); await respira(40);
    await p.salvar();
    t.igual("o quadro mudou dos dois lados: nada por cima", [ponto().pistas.map((q) => q.dt + " " + q.texto), p.aberto()], [["9 Pegadas"], true]);
    t.ok("  e a tela diz", /Quadro de informações: agora “1 linha”/.test(p.avisos()), p.avisos());
  });
  await caso("removido", async () => {
    const p = await editar(); await p.por(NOTA, "A senha é 7"); mesa.outro({ tipo: "removerPonto", id: ponto().id }); await p.sincronizar(); await respira(40);
    await p.salvar(); t.igual("removido enquanto se editava: não volta sozinho", [ponto(), p.saiu().length], [null, 0]);
    t.igual("  e o que se escreveu fica", p.aberto() && p.campo(NOTA).value, "A senha é 7");
  });
  for (const [dito, modo] of MODOS) for (const sincroniza of [true, false]) await caso("sem resposta", async () => {
    const p = await editar(); await p.por(DESCRICAO, "Aberto"); await p.clicar(/^\+ Linha$/);
    const linhas = p.casca.querySelectorAll(".o2-editor-ponto__pista"); escrever(linhas[1].querySelector("textarea"), "Fio cortado"); await respira();
    await p.semResposta(modo, () => p.clicar(/^Salvar ponto$/));
    t.igual("“Salvar ponto” " + dito + (sincroniza ? ", e a tela sincroniza" : "") + ": o editor fica com o que se escreveu", [p.aberto(), p.aberto() && p.campo(DESCRICAO).value], [true, "Aberto"]);
    if (sincroniza) { await p.sincronizar(); await respira(40); }
    await p.salvar();
    t.igual("  de novo: vale uma vez, sem conflito com ele mesmo", [ponto().descricao, ponto().pistas.map((q) => q.texto), mesa.estado().investigacao.pontos.length, p.aberto()], ["Aberto", ["Pegadas", "Fio cortado"], 1, false]);
  });
  await caso("ponto novo", async () => {
    const p = await editar(false); await p.clicar(/^\+ Ponto de interesse$/); await p.por("Nome", "Porão");
    await p.semResposta("perder", () => p.clicar(/^Salvar ponto$/)); await p.salvar();
    t.igual("um ponto novo com a resposta perdida: um só", mesa.estado().investigacao.pontos.map((x) => x.nome), ["Cofre", "Porão"]);
  });
  await caso("site antigo", async () => {
    restaurar(mesa.pronta);
    bom(mesa.pedir(A, { tipo: "ponto", ponto: Object.assign({}, ponto(), { descricao: "Sem revisão" }) }));
    t.igual("um pedido sem revisão grava como antes", ponto().descricao, "Sem revisão");
    t.igual("  e um com a revisão velha é recusado", [mesa.pedir(A, { tipo: "ponto", ponto: Object.assign({}, ponto(), { descricao: "Velho" }) }, 0).erro, ponto().descricao], ["conflito", "Sem revisão"]);
  });

  t.grupo("Ordem II · criar e editar um ponto de interesse");
  {
    const linhas = (p) => p.casca.querySelectorAll(".o2-editor-ponto__pista"), sel = (l, i) => l.querySelectorAll("select")[i];
    const rotulo = (s) => s.querySelectorAll("option").filter((o) => o.value === s.value).map((o) => o.textContent)[0], na = (l, de) => Array.from(l.querySelectorAll(de));
    const editarO = async (p, nome) => { clicar(Array.from(p.casca.querySelectorAll("article")).find((x) => x.textContent.indexOf(nome) >= 0).querySelectorAll("button").find((b) => b.textContent === "Editar")); await respira(20); };
    const achar = (nome) => mesa.estado().investigacao.pontos.find((x) => x.nome === nome), antes = mesa.pronta;
    for (const amb of ["contemporaneo", "vigilia"]) await caso("ponto em " + amb, async () => {
      restaurar(antes); mesa.outro({ tipo: "configurar", ambientacao: amb }); mesa.pronta = fotografar();
      const esp = amb === "vigilia" ? "folclore" : "atualidades", nome = amb === "vigilia" ? "Aptidão (Folclore)" : "Aptidão (Atualidades)";
      const p = await editar(false); await p.clicar(/^\+ Ponto de interesse$/);
      t.ok(amb + ": o editor abre, com todas as especializações, as da ambientação primeiro", p.aberto() && (() => { const v = Array.from(sel(linhas(p)[0], 0).querySelectorAll("option")).map((o) => o.value).filter((x) => /^aptidao:/.test(x)); return v.length === 11 && v.indexOf("aptidao:" + esp) < 6; })());
      await p.por("Nome", "Jornal velho"); await p.por(DESCRICAO, "Pilha de jornais."); await p.por("Descrição contextual (só o Mestre)", "Um deles é de amanhã."); await p.por(NOTA, "Senha: 0310");
      escrever(na(linhas(p)[0], "textarea")[0], "Há um recorte solto."); await p.clicar(/^\+ Linha$/);
      const l = linhas(p)[1]; escolher(sel(l, 0), "aptidao:" + esp); escrever(na(l, "input")[0], "9"); escrever(na(l, "textarea")[0], "A data não existe."); await p.salvar();
      const g = achar("Jornal velho"), quadro = (x) => x.pistas.map((q) => [q.pericias.join("+"), q.dt, q.texto]);
      t.igual("  salva tudo", [p.aberto(), g && quadro(g), g && [g.descricao, g.contextual, g.notaPrivada, g.revelado]], [false, [["percepcao", 6, "Há um recorte solto."], ["aptidao:" + esp, 9, "A data não existe."]], ["Pilha de jornais.", "Um deles é de amanhã.", "Senha: 0310", true]]);
      await editarO(p, "Jornal velho"); const r = linhas(p)[1];
      t.igual("  e reabre com tudo no lugar", [rotulo(sel(linhas(p)[0], 0)), rotulo(sel(r, 0)), sel(r, 1).value, na(r, "input")[0].value, p.campo(NOTA).value], ["Percepção", nome, "", "9", "Senha: 0310"]);
      escrever(na(r, "input")[0], "12"); escolher(sel(r, 1), "ocultismo"); await p.salvar();
      t.igual("  mudar a DT e pôr uma perícia alternativa", [p.aberto(), quadro(achar("Jornal velho"))[1]], [false, ["aptidao:" + esp + "+ocultismo", 12, "A data não existe."]]);
      const gravado = JSON.stringify(mesa.estado()), saiu = p.saiu().length; await editarO(p, "Jornal velho");
      await p.por(DESCRICAO, "Outra coisa"); escolher(sel(linhas(p)[1], 0), "luta"); await p.clicar(/^\+ Linha$/); await p.clicar(/^Cancelar$/);
      t.igual("  cancelar não grava nem envia nada", [p.aberto(), JSON.stringify(mesa.estado()) === gravado, p.saiu().length - saiu], [false, true, 0]);
      const doJogador = JSON.stringify(mesa.dados(B));
      t.ok("  quem joga vê o ponto, sem o contexto nem a nota", /Pilha de jornais/.test(doJogador) && !/0310|de amanhã|notaPrivada/.test(doJogador));
    });
    await caso("pistas de outra origem", async () => {
      restaurar(antes); mesa.outro({ tipo: "configurar", ambientacao: "vigilia" });
      const pericias = [["aptidao:exatas"], ["aptidao:erudicao"], ["inspecionar"], ["aptidao:heráldica", "aptidao"]];
      mesa.outro({ tipo: "ponto", ponto: { nome: "Brasão", descricao: "Pedra", pistas: pericias.map((k, i) => ({ pericias: k, dt: 5 + i, texto: "Pista " + i })) } }); mesa.pronta = fotografar();
      const p = await editar(false); await editarO(p, "Brasão");
      t.igual("especialização de fora da ambientação, sem acento, com o nome antigo ou própria: aparece certa", Array.from(linhas(p)).map((l) => rotulo(sel(l, 0))), ["Aptidão (Exatas)", "Aptidão (Erudição)", "Inspecionar", "Aptidão (heráldica)"]);
      escrever(na(linhas(p)[1], "input")[0], "8"); await p.salvar();
      t.igual("  mudar só uma DT não troca nenhuma perícia", [achar("Brasão").pistas.map((q) => q.pericias), achar("Brasão").pistas[1].dt], [pericias, 8]);
    });
    mesa.pronta = antes;
  }

  t.grupo("Ordem II · o que se configura e o que avança");
  await caso("fases", async () => {
    restaurar(mesa.pronta); mesa.outro({ tipo: "iniciarCombate", personagens: [mesa.f], antecipar: false });
    const antes = mesa.pronta, ordem = () => mesa.estado().combate.ordemFases.join("+"); mesa.pronta = fotografar();
    try {
      for (const sincroniza of [true, false]) {
        const p = await mesa.abrir(); await p.dentro("Combate");
        escolher(p.campo("3ª fase"), ""); mesa.outro({ tipo: "configurarFases", preset: "quatro" });
        if (sincroniza) { await p.sincronizar(); await respira(40); }
        await p.clicar(/^Salvar a ordem$/); await respira(40); const depois = ordem();
        t.igual("a ordem das fases trocada por outro mestre (" + (sincroniza ? "a tela já sabia" : "a tela não sabia") + "): a antiga não volta", [/suporte/.test(depois), /geral/.test(depois)], [true, false]);
      }
      const p = await mesa.abrir(); await p.dentro("Combate"); mesa.outro({ tipo: "aplicarFase" });
      const etapa = () => { const c = mesa.estado().combate; return c.rodada + "/" + c.fase + "/" + c.etapa; }, agora = etapa();
      await p.clicar(/^Rolar a /); await respira(30);
      t.igual("“Rolar a fase” que outra tela já rolou: não aplica o resultado", etapa(), agora);
      await p.clicar(/^Aplicar a /); await respira(30); t.ok("  a tela mostra a de agora, e aplicar vale", etapa() !== agora, etapa());
    } finally { mesa.pronta = antes; }
  });
  await caso("ambientação", async () => {
    const p = await mesa.abrir(); await p.dentro("Configuração");
    const s = p.casca.querySelectorAll("select").find((x) => x.querySelectorAll("option").some((o) => o.value === "vigilia")), outras = s.querySelectorAll("option").map((o) => o.value).filter((v) => v !== mesa.estado().ambientacao);
    escolher(s, outras[0]); mesa.outro({ tipo: "configurar", ambientacao: outras[1] || "vigilia" });
    await p.clicar(/^Salvar/); await respira(30);
    t.igual("a ambientação que outro mestre acabou de trocar não é trocada sem se saber", mesa.estado().ambientacao, outras[1] || "vigilia");
  });
  await caso("cena", async () => {
    let p = await mesa.abrir(); await p.clicar(/^Encerrar a cena e abrir a próxima$/); mesa.outro({ tipo: "novaCena", nome: "Porão" }); await p.sincronizar(); await respira(30);
    await p.naJanela(/^Encerrar e abrir/); await respira(30);
    t.igual("“Encerrar a cena” que outra tela já encerrou: a nova fica", [mesa.estado().cena.numero, mesa.estado().cena.nome], [2, "Porão"]);
    p = await mesa.abrir(); mesa.outro({ tipo: "novaMissao", nome: "O Farol" }); await p.clicar(/^Nova missão/); await respira(30);
    t.igual("“Nova missão” que outra tela já começou: a dela fica", [mesa.estado().missao.numero, mesa.estado().missao.nome], [2, "O Farol"]);
    p = await mesa.abrir(); await p.dentro("Combate"); mesa.outro({ tipo: "iniciarCombate", personagens: [mesa.f], antecipar: false }); mesa.outro({ tipo: "adicionarNpc", npc: { nome: "Vulto", pv: 9 } });
    await p.clicar(/^Iniciar$/); await respira(30);
    t.igual("“Iniciar” um combate que outra tela já começou: os de lá ficam", mesa.estado().combate.participantes.map((x) => x.nome), ["Bento", "Vulto"]);
    restaurar(mesa.pronta); bom(mesa.pedir(A, { tipo: "novaCena" })); bom(mesa.pedir(A, { tipo: "novaMissao" })); bom(mesa.pedir(A, { tipo: "iniciarCombate", personagens: [mesa.f] })); bom(mesa.pedir(A, { tipo: "aplicarFase" }));
    t.igual("  de um site antigo, que não diz de onde parte, avançam como antes", [mesa.estado().cena.numero, mesa.estado().missao.numero, mesa.estado().combate.etapa], [2, 2, "rolada"]);
  });

  t.grupo("Ordem II · as janelas da ficha");
  for (const [dito, modo] of MODOS) await caso("teste " + dito, async () => {
    const p = await mesa.abrirFicha(), testes = () => mesa.estado().testes.length;
    p.G.RAMAOrdem2Tela.abrirTeste(p.ctx, { dt: 7 }); await respira(); p.naForma("Modificador", "2");
    await p.semResposta(modo, () => p.naJanela(/^Rolar$/));
    t.igual("“Rolar” " + dito + ": a janela fica com o que se escolheu", p.valorNa("Modificador"), "2");
    if (!p.janela()) return;
    await p.naJanela(/^Rolar$/); await respira(40);
    t.igual("  de novo nela: um teste só", [testes(), p.ids()], [1, 1]);
    t.ok("  e ela dá lugar ao resultado", !p.janela() || !/^Rolar$/m.test(p.janela().querySelectorAll(".r-modal__rodape button").map((b) => b.textContent).join("\n")));
  });
  /* As escolhas depois da rolagem: o +1 da Análise sai antes de o dado rolar de
     novo, e a resposta dele se perde. */
  await caso("depois da rolagem", async () => {
    /* Todo dado sai 3: num que já está no máximo não há +1. */
    const dado = globalThis.roladorDeOrdem2; globalThis.roladorDeOrdem2 = () => 3;
    const antes = mesa.pronta, R = globalThis.RAMAOrdem2, dela = R.dePreset("rhiona"), de = (tipo) => R.habilidadesDoTipo(dela, tipo)[0];
    dela.habilidades.push(Object.assign({}, R.habilidadesDoTipo(R.dePreset("sira"), "prontidao")[0], { id: "h-prontidao" })); de("analise").estado.marcadores = 4;
    restaurar(antes); const l = bom(B({ acao: "ler_personagem", personagemId: mesa.f })); l.dados.ordem2 = dela; bom(B({ acao: "salvar_personagem", personagemId: mesa.f, rev: l.rev, dados: l.dados }));
    semExecucao(); mesa.pronta = fotografar();
    const daMesa = () => mesa.estado().testes.slice(-1)[0], sobram = () => R.habilidadesDoTipo(bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados.ordem2, "analise")[0].estado.marcadores;
    for (const [dito, modo, relida] of [["", ""], ...MODOS, ["chegou, e a mesa foi relida", "perder", true]]) {
      const p = await mesa.abrirFicha(), T = p.G.RAMAOrdem2Tela, janelas = () => p.G.document.body.querySelectorAll(".r-modal").length;
      const r = await p.api.ordem2Operar(mesa.m, oid(), { tipo: "teste", quem: mesa.f, pedido: { pericia: dela.base.pericias.find((x) => x.chave === "luta").id, dt: 13 } }); await p.reler();
      T.abrirPosRolagem(p.ctx, daMesa().id, r.resultado.resultado.opcoes); await respira(20);
      const botao = (dado, que) => p.janela().querySelectorAll(".o2-pos__linha")[dado].querySelectorAll("button").find((b) => que.test(b.textContent)), livres = () => Number((p.janela().textContent.match(/(\d+) marcador/) || [])[1]);
      clicar(botao(0, /^\+1$/)); await respira(10);
      const outra = async () => { clicar(botao(1, /^Prontid/)); await respira(80); };
      if (modo) await p.semResposta(modo, outra); else { await outra(); t.igual("pós-rolagem: rolar um dado de novo continua na mesma janela", [janelas(), livres(), daMesa().pos.ajustes.length], [1, 3, 1]); }
      if (relida) { await p.reler(); await outra(); t.igual("  relida a mesa, o +1 que chegou não aparece somado outra vez", [livres(), daMesa().pos.ajustes.length, daMesa().pos.trocas.length], [3, 1, 1]); }
      await p.naJanela(/^Confirmar/); await respira(80);
      t.igual("pós-rolagem" + (dito ? ", " + dito : "") + ": confirmar soma o +1 uma vez, e gasta um marcador", [daMesa().estado, daMesa().pos.ajustes.length, sobram(), janelas()], ["final", 1, 3, 1]);
    }
    mesa.pronta = antes;
    globalThis.roladorDeOrdem2 = dado;
  });
  await caso("ficha sem campanha", async () => {
    const p = await mesa.abrirFicha(), G = p.G;
    p.ctx.ficha.campanhaId = ""; await p.reler();
    p.ctx.ficha.ordem2.paranormal.rituais = [G.RAMAOrdem2Paranormal.normalizarEntrada({ nome: "Runa" })];
    p.casca.appendChild(G.RAMASecaoOrdem2Paranormal.aba(p.ctx));
    await p.clicar(/^Editar$/); p.naForma("Nome", "Runa do Farol"); await p.naJanela(/^Salvar$/); await respira(20);
    t.igual("sem campanha, salvar um ritual da ficha muda o ritual e fecha a janela", [p.ctx.ficha.ordem2.paranormal.rituais.map((r) => r.nome), !!p.janela()], [["Runa do Farol"], false]);
  });
}

/* =====================================================================
   ORDEM II, A AÇÃO QUE PARA NO MEIO
   ---------------------------------------------------------------------
   As fichas gravam uma a uma, e a mesa por último. A execução é encerrada em
   cada gravação, com e sem perder o que ainda não tinha ido para a planilha.
   ===================================================================== */
{
  const mesa = await montar("ordem2", async (x) => {
    x.g = bom(B({ acao: "duplicar_personagem", personagemId: x.f, operacaoId: oid() })).dados.id;
    bom(B({ acao: "vincular_personagem", campanhaId: x.m, personagemId: x.g }));
    for (const f of [x.f, x.g]) for (let i = 0; i < 15 && x.dados().personagens.find((z) => z.id === f).resumo.pv.atual > 0; i++) x.outro({ tipo: "dano", personagem: f, valor: 3, danoTipo: "fisico", externo: false });
  });
  const pvs = () => [mesa.f, mesa.g].map((f) => mesa.dados().personagens.find((z) => z.id === f).resumo.pv.atual), cena = () => mesa.estado().cena.numero;
  const parar = (vez, perderBuffer, F, op, id) => {
    restaurar(mesa.pronta); semExecucao(); ambiente.matarEm({ escritas: true, vez, perderBuffer });
    const r = mesa.pedir(F, op, undefined, id), morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao();
    return morreu ? null : r;
  };

  t.grupo("Ordem II · a ação que parou entre as fichas e a mesa");
  await caso("nova cena", async () => {
    t.igual("duas fichas com 0 PV (encerrar a cena devolve 1 a cada uma)", pvs(), [0, 0]);
    const op = { tipo: "novaCena", nome: "Porão", de: "1" }, ruins = [], meio = [];
    let pontos = 0;
    for (const perder of [false, true]) for (let k = 1; k < 60; k++) {
      const id = oid(); if (parar(k, perder, A, op, id)) break;
      pontos++;
      if (cena() === 1 && pvs().some((v) => v === 1)) meio.push(k);
      const r = mesa.pedir(A, op, undefined, id), ficou = JSON.stringify([r.ok, cena(), pvs()]);
      const de = mesa.pedir(A, op, undefined, id);
      if (ficou !== "[true,2,[1,1]]" || !de.repetida || JSON.stringify([cena(), pvs()]) !== "[2,[1,1]]") ruins.push(k + (perder ? "p" : "") + " " + ficou);
    }
    t.igual("parada em cada gravação (" + pontos + " pontos, " + meio.length + " com só parte feita): repetir termina, uma vez em cada ficha", ruins, []);
    t.ok("  houve paradas com uma ficha já gravada e a mesa não", meio.length > 0);
  });
  await caso("com outra ação no meio", async () => {
    const op = { tipo: "novaCena", de: "1" }; let feitas = 0;
    for (let k = 2; k < 60; k++) {
      const id = oid(); if (parar(k, false, A, op, id)) break;
      if (cena() !== 1 || !pvs().includes(1)) continue;
      feitas++; mesa.outro({ tipo: "pedirTeste", alvos: [mesa.f], rotulo: "Percepção", dt: 7 });
      const r = mesa.pedir(A, op, undefined, id);
      if (!r.ok || cena() !== 2 || pvs().join() !== "1,1" || !mesa.estado().pedidos.length) { t.igual("outra ação antes da repetição (parada " + k + ")", [r.erro || r.ok, cena(), pvs()], [true, 2, [1, 1]]); return; }
    }
    t.ok("outra ação entre a parada e a repetição: ela fica, e a repetição termina a dela (" + feitas + " casos)", feitas > 0);
  });
  await caso("a mesa seguiu", async () => {
    const op = { tipo: "novaCena", nome: "Porão", de: "1" };
    for (let k = 2; k < 60; k++) {
      const id = oid(); if (parar(k, false, A, op, id)) break;
      if (cena() !== 1 || !pvs().includes(1)) continue;
      mesa.outro({ tipo: "novaCena", nome: "Do caio" });
      const r = mesa.pedir(A, op, undefined, id);
      t.igual("outro mestre encerrou a cena antes da repetição: vale a dele, e a tela sabe", [r.erro, mesa.estado().cena.nome, cena(), pvs()], ["conflito", "Do caio", 2, [1, 1]]);
      return;
    }
    t.ok("houve parada no meio", false);
  });
  await caso("não dá para refazer", async () => {
    const pd = () => mesa.dados().personagens.find((z) => z.id === mesa.f).resumo.pd.atual; restaurar(mesa.pronta); const tudo = pd(), op = { tipo: "gastar", quem: mesa.f, recurso: "pd", valor: tudo };
    for (let k = 2; k < 60; k++) {
      const id = oid(); if (parar(k, false, B, op, id)) break;
      if (pd() !== 0 || mesa.estado().registro.some((x) => /gasta/.test(x.texto))) continue;
      const r = mesa.pedir(B, op, undefined, id);
      t.igual("a ficha já pagou e a mesa não registrou: não cobra de novo", [r.ok, pd()], [false, 0]);
      t.ok("  e diz que parou no meio, em vez de dar por feita", /parou no meio: Bento já recebeu/.test(r.motivo || ""), r.motivo);
      return;
    }
    t.ok("houve parada no meio", false);
  });
  await caso("sem parar", async () => {
    restaurar(mesa.pronta); const id = oid(), op = { tipo: "dano", personagem: mesa.f, valor: 1, danoTipo: "emocional", externo: true };
    bom(mesa.pedir(A, op, undefined, id)); const linha = linhasDe("CAMPANHA_ORDEM2").find((x) => x.campanhaId === mesa.m), ops = JSON.parse(linha.opsJson);
    t.igual("uma ação que termina deixa só o id dela", [ops.filter((x) => x.indexOf(id) >= 0), ops.some((x) => /^comecou:/.test(x))], [[id], false]);
    t.igual("  e repetida não faz nada", mesa.pedir(A, op, undefined, id).repetida, true);
  });
  await caso("primeira ação da mesa", async () => {
    const semMesa = (() => { restaurar(mesa.pronta); const G = globalThis; semExecucao(); G.apagarLinhas(G.ABAS.CAMPANHA_ORDEM2, linhasDe("CAMPANHA_ORDEM2").map((x) => x._linha)); semExecucao(); return fotografar(); })(), antes = mesa.pronta;
    mesa.pronta = semMesa;
    try {
      const op = { tipo: "novaCena", de: "1" }, ruins = []; let pontos = 0;
      for (let k = 1; k < 60; k++) { const id = oid(); if (parar(k, false, A, op, id)) break; pontos++; const r = mesa.pedir(A, op, undefined, id); if (!r.ok || cena() !== 2 || pvs().join() !== "1,1" || linhasDe("CAMPANHA_ORDEM2").length !== 1) ruins.push([k, r.erro || r.ok, cena(), pvs()]); }
      t.igual("a primeira ação de uma mesa sem registro, parada em cada gravação (" + pontos + "): termina, com um registro só", ruins, []);
    } finally { mesa.pronta = antes; }
  });
  await caso("mesa de antes", async () => {
    restaurar(mesa.pronta); const id = oid(), op = { tipo: "novaCena", de: "1" }; bom(mesa.pedir(A, op, undefined, id));
    const G = globalThis, linha = linhasDe("CAMPANHA_ORDEM2").find((x) => x.campanhaId === mesa.m); semExecucao(); linha.opsJson = "[]"; G.atualizarCampos(G.ABAS.CAMPANHA_ORDEM2, linha, ["opsJson"]); semExecucao();
    t.igual("a mesa já esqueceu o id e a ficha não: é repetição, e não uma que parou", [mesa.pedir(A, op, undefined, id).repetida, cena()], [true, 2]);
  });
  await caso("com dados", async () => {
    /* Um bálsamo cura 2d4. A ação refeita vale com os dados da primeira vez. */
    const G = globalThis, original = G.roladorDeOrdem2, tipo = (h) => (G.RAMAOrdem2.motorDe(h) || {}).tipo;
    const bloco = G.RAMAOrdem2Catalogo.PRESETS.map((x) => G.RAMAOrdem2.dePreset(x.id)).find((b) => b.itens.some((i) => i.consumivel === "balsamo") && b.habilidades.some((h) => tipo(h) === "consumiveis"));
    bloco.recursos.pv.atual = 1; bloco.itens.find((i) => i.consumivel === "balsamo").quantidade = 3; restaurar(mesa.pronta);
    const f = bom(B({ acao: "criar_personagem", dados: { nome: "Muirenn", tipoFicha: "ordem2", atributos: [], status: [], ordem2: bloco } })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: f }));
    semExecucao(); const base = mesa.pronta, ficha = () => bom(B({ acao: "ler_personagem", personagemId: f })).dados.ordem2, op = { tipo: "usarHabilidade", quem: f, habilidade: bloco.habilidades.find((h) => tipo(h) === "consumiveis").id, item: bloco.itens.find((i) => i.consumivel === "balsamo").id }, resta = () => ficha().itens.find((i) => i.id === op.item).quantidade;
    mesa.pronta = fotografar(); const ruins = []; let pontos = 0, meio = 0;
    try {
      const potes = resta();
      for (const perder of [false, true]) for (let k = 1; k < 60; k++) {
        const id = oid(); G.roladorDeOrdem2 = () => 3; if (parar(k, perder, B, op, id)) break;
        pontos++; const curou = ficha().recursos.pv.atual - 1; if (curou && !rolagensDe(id).length) meio++;
        G.roladorDeOrdem2 = () => 1; const r = mesa.pedir(B, op, undefined, id), pv = ficha().recursos.pv.atual - 1, h = rolagensDe(id);
        if (!r.ok || (curou && pv !== curou) || h.length !== 1 || h[0][0] + h[0][1] !== pv || potes - resta() !== 1 || !mesa.pedir(B, op, undefined, id).repetida) ruins.push(k + (perder ? "p" : "") + " " + JSON.stringify([r.erro || r.ok, curou, pv, h, potes - resta()]));
      }
      t.igual("um bálsamo parado em cada gravação (" + pontos + "): refeito com os mesmos dados, cura uma vez, e o histórico mostra o que curou", ruins, []);
      t.ok("  houve paradas com a cura na ficha e nada no histórico", meio > 0);
    } finally { mesa.pronta = base; G.roladorDeOrdem2 = original; }
  });
  await caso("motivar", async () => {
    /* Curandeiro motiva por Vínculo: duas fichas gravam (a relação gasta de um, os PD do outro). */
    const G = globalThis, O = G.RAMAOrdem2, original = G.roladorDeOrdem2, feito = O.deRapida({ perfil: "analista", vocacaoId: "curandeiro", ocupacaoId: "g_medico" });
    if (!feito.ok) throw new Error(feito.erros.join("; "));
    restaurar(mesa.pronta); const base = mesa.pronta, ler = (f) => bom(B({ acao: "ler_personagem", personagemId: f })).dados.ordem2;
    const nova = (nome, bloco) => { const f = bom(B({ acao: "criar_personagem", dados: { nome, tipoFicha: "ordem2", atributos: [], status: [], ordem2: bloco } })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: f })); return f; };
    const aliado = JSON.parse(JSON.stringify(feito.bloco)); aliado.recursos.pd.max = 10; aliado.recursos.pd.atual = 1; const amigo = nova("Tomás", aliado);
    feito.bloco.relacoes = [{ id: "rel-lig", nome: "Tomás", grau: 2, alvoPersonagemId: amigo }, { id: "rel-solta", nome: "Irmã", grau: 2 }]; feito.bloco.recursos.pd.max = 10; feito.bloco.recursos.pd.atual = 1; const quem = nova("Lúcia", feito.bloco);
    { const l = bom(B({ acao: "ler_personagem", personagemId: amigo })); l.dados.ordem2.relacoes = [{ id: "rel-volta", nome: "Lúcia", grau: 2, alvoPersonagemId: quem }]; bom(B({ acao: "salvar_personagem", personagemId: amigo, rev: l.rev, dados: l.dados })); }
    const pd = (f) => ler(f || amigo).recursos.pd.atual, gasta = (r, f) => !!ler(f || quem).relacoes.find((x) => x.id === r).usadaEm, motivar = (r, f) => ({ tipo: "invocarRelacao", quem: f || quem, relacao: r, beneficio: "motivar" });
    const historico = (id) => linhasDe("CAMPANHA_ROLAGENS").filter((l) => String(l.id).includes(id)).map((l) => JSON.parse(l.dadosJson)).map((d) => [d.expressao, d.rolagens, d.total, d.parcelas.map((p, i) => [i === 2 ? ":quem:" : p.rotulo, p.valor])]);
    semExecucao(); mesa.pronta = fotografar(); const ruins = [], certo = JSON.stringify([["d4+d4+2", [1, 2], 5, [["2d4", 3], ["Curandeiro do Gamma", 2], [":quem:", 5]]]]); let pontos = 0, soCurado = 0, soGasta = 0;
    const dados = (...v) => { const q = v.slice(); return () => q.length ? q.shift() : 4; };
    try {
      for (const [rel, de1, para] of [["rel-lig", quem, amigo], ["rel-volta", amigo, quem]]) for (const perder of [false, true]) for (let k = 1; k < 60; k++) {
        const id = oid(), op = motivar(rel, de1); G.roladorDeOrdem2 = dados(1, 2); if (parar(k, perder, B, op, id)) break;
        pontos++; const curado = pd(para) === 6, gastou = gasta(rel, de1); if (curado && !gastou) soCurado++; if (gastou && !curado) soGasta++;
        G.roladorDeOrdem2 = curado || gastou ? dados(4, 4) : dados(1, 2);
        const r = mesa.pedir(B, op, undefined, id), de = mesa.pedir(B, op, undefined, id), h = historico(id);
        if (!r.ok || !de.repetida || pd(para) !== 6 || pd(de1) !== 1 || !gasta(rel, de1) || JSON.stringify(h) !== certo || mesa.estado().registro.filter((x) => /motiva/.test(x.texto)).length !== 1) ruins.push(rel + k + (perder ? "p" : "") + " " + JSON.stringify([r.erro || r.motivo || r.ok, de.repetida, pd(para), gasta(rel, de1), h]));
      }
      t.igual("Curandeiro motiva, parado em cada gravação (" + pontos + "): repetir termina, +5 PD uma vez, a relação gasta uma vez, uma linha no histórico e uma no registro", ruins, []);
      t.ok("  houve paradas com só a ficha curada gravada, e com só a relação gasta", soCurado > 0 && soGasta > 0, soCurado + " e " + soGasta);
      restaurar(mesa.pronta); semExecucao(); G.roladorDeOrdem2 = dados(1, 2); const id = oid(); bom(mesa.pedir(B, motivar("rel-solta"), undefined, id)); const de = mesa.pedir(B, motivar("rel-solta"), undefined, id);
      t.igual("sem ficha ligada: o histórico e o registro da mesa dizem 5, e repetir não muda nada", [de.repetida, pd(), JSON.stringify(historico(id)) === certo, mesa.estado().registro.filter((x) => /\[1, 2\] \+ 2 \(Curandeiro do Gamma\) = 5 PD para Irmã/.test(x.texto)).length], [true, 1, true, 1]);
      restaurar(mesa.pronta); semExecucao(); bom(mesa.pedir(A, { tipo: "dano", personagem: amigo, valor: 1, danoTipo: "emocional", externo: false })); bom(mesa.pedir(A, { tipo: "temporarios", personagem: amigo, recurso: "pd", valor: 4 }));
      const dano = { tipo: "dano", personagem: amigo, valor: 2, danoTipo: "emocional", externo: true }, ve = () => { const b = ler(amigo); return [b.recursos.pd.atual, b.recursos.pdTemp, b.estado.pendentes.length]; }, passos = [];
      for (let i = 0; i < 2; i++) { const x = oid(); bom(mesa.pedir(A, dano, undefined, x)); passos.push(ve()); mesa.pedir(A, dano, undefined, x); passos.push(ve()); }
      t.igual("0 PD e 4 temporários, dois danos de 2, cada um repetido: o teste de trauma só no que zera, e um só", passos, [[0, 2, 0], [0, 2, 0], [0, 0, 1], [0, 0, 1]]);
    } finally { mesa.pronta = base; G.roladorDeOrdem2 = original; }
  });
  await caso("relação parada no meio", async () => {
    /* Quem ajuda tem Mentoria (rola um teste) e Devoção por quem recebe. */
    const G = globalThis, O = G.RAMAOrdem2, original = G.roladorDeOrdem2, feito = O.deRapida({ perfil: "analista", vocacaoId: "robusto", ocupacaoId: "g_medico" });
    if (!feito.ok) throw new Error(feito.erros.join("; "));
    restaurar(mesa.pronta); const base = mesa.pronta, ficha = (f) => bom(B({ acao: "ler_personagem", personagemId: f })), ler = (f) => ficha(f).dados.ordem2;
    const nova = (nome, bloco) => { const f = bom(B({ acao: "criar_personagem", dados: { nome, tipoFicha: "ordem2", atributos: [], status: [], ordem2: bloco } })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: f })); return f; };
    const amigo = nova("Tomás", JSON.parse(JSON.stringify(feito.bloco))), dela = feito.bloco;
    dela.habilidades.push(O.habilidadeDoCatalogo("mentoria")); dela.relacoes = [{ id: "rel", nome: "Tomás", grau: 3, alvoPersonagemId: amigo }]; const quem = nova("Lúcia", dela);
    semExecucao(); mesa.pronta = fotografar();
    const com = { tipo: "ajudar", quem, alvo: amigo, pericia: "medicina", alvoPasso: "pericia", relacao: "rel" }, dado = { tipo: "invocarRelacao", quem, relacao: "rel", beneficio: "teste" }, extra = { tipo: "invocarRelacao", quem, relacao: "rel", beneficio: "acaoExtra" };
    const linhasDela = () => mesa.estado().registro.filter((x) => /Lúcia/.test(x.texto) && /ajuda Tomás com|invoca Tomás/.test(x.texto)).length;
    /* [relação gasta, o benefício, quantas linhas no registro]: feita é [true, 1, 1]. */
    const daAjuda = () => mesa.estado().ajudas.filter((a) => a.ajudante === quem && a.bonusRelacao === 12 && a.passos === 1).length;
    const casos = [["Ajudar", com, daAjuda], ["o dado", dado, () => ler(quem).estado.reservas.filter((r) => r.faces === 12).length], ["a ação extra", extra, () => ler(quem).estado.acaoExtra]];
    const gasta = () => !!ler(quem).relacoes[0].usadaEm, tudo = (n) => JSON.stringify([gasta(), n(), linhasDela()]);
    const mexe = () => { const l = ficha(quem); l.dados.ordem2.conceito = "mudou no meio"; bom(B({ acao: "salvar_personagem", personagemId: quem, rev: l.rev, dados: l.dados })); };
    const cria2 = () => { let n = 0; return () => (n++, 4); };
    try {
      for (const [dito, op, quantos] of casos) for (const outraPagina of [false, true]) {
        const ruins = []; let pontos = 0, meio = 0;
        for (const perder of [false, true]) for (let k = 1; k < 60; k++) {
          const id = oid(); G.roladorDeOrdem2 = cria2(); if (parar(k, perder, B, op, id)) break;
          pontos++; const parou = gasta() && !linhasDela(); if (parou) meio++;
          const avisada = (bom(B({ acao: "ler_ordem2", campanhaId: mesa.m })).dados.paradas || []).length;
          mexe(); G.roladorDeOrdem2 = () => 1; semExecucao(); ambiente.cache.clear();
          const r = mesa.pedir(B, op, undefined, outraPagina && parou ? oid() : id), ficou = tudo(quantos); semExecucao();
          const de = mesa.pedir(B, op, undefined, id), h = rolagensDe(id).concat(rolagensDe("zz")), sobra = (bom(B({ acao: "ler_ordem2", campanhaId: mesa.m })).dados.paradas || []).length;
          if (!r.ok || !de.repetida || ficou !== "[true,1,1]" || tudo(quantos) !== ficou || ler(quem).conceito !== "mudou no meio" || sobra || (parou && avisada !== 1) || (op === com && (h.length !== 1 || (parou && h[0].some((v) => v !== 4))))) ruins.push(k + (perder ? "p" : "") + " " + JSON.stringify([r.erro || r.motivo || r.ok, de.repetida || de.motivo, ficou, h, avisada, sobra, ler(quem).conceito]));
        }
        t.igual(dito + (outraPagina ? ", repetido de outra página" : "") + ", parado em cada gravação (" + pontos + "): termina uma vez, com os dados de antes, sem desfazer o que mudou na ficha", ruins, []);
        t.ok("  houve paradas com a relação gasta e a mesa sem nada", meio > 0, String(meio));
      }
      /* A mesa seguiu: nada entra em outra cena ou combate. */
      const combate = () => { bom(mesa.pedir(A, { tipo: "iniciarCombate", personagens: [quem, amigo], antecipar: false })); }, fim = () => bom(mesa.pedir(A, { tipo: "encerrarCombate" }));
      const pronta0 = mesa.pronta; restaurar(pronta0); semExecucao(); combate(); semExecucao(); const emCombate = fotografar();
      const mudou = [["outra cena", pronta0, () => bom(mesa.pedir(A, { tipo: "novaCena" }))], ["o combate acabou", emCombate, fim], ["outro combate, com os mesmos", emCombate, () => { fim(); combate(); }]];
      for (const [quando, foto, seguir] of mudou) for (const [dito, op, quantos] of casos) {
        mesa.pronta = foto; const ruins = []; let meio = 0;
        for (let k = 1; k < 60; k++) {
          const id = oid(); G.roladorDeOrdem2 = cria2(); if (parar(k, false, B, op, id)) break;
          const antes = gasta(), feitaNaMesa = linhasDela(); if (antes && !feitaNaMesa) meio++;
          seguir(); const r = mesa.pedir(B, op, undefined, id), ve = [r.ok, gasta(), quantos()]; mesa.pedir(B, op, undefined, id);
          /* Nada gravado: recusa, sem gastar. Gravada a ficha: Ajudar devolve a relação; o que já estava na ficha terminou lá. */
          const espera = feitaNaMesa ? [true, true, op === com && quando !== "outra cena" ? 1 : op === dado && quando !== "outra cena" ? 1 : 0] : !antes ? [k === 1, k === 1, k === 1 ? 1 : 0] : [true, op !== com, op === dado && quando !== "outra cena" ? 1 : 0];
          if (JSON.stringify(ve) !== JSON.stringify(espera) || JSON.stringify([gasta(), quantos()]) !== JSON.stringify(espera.slice(1))) ruins.push(k + " " + JSON.stringify([ve, espera, r.motivo]));
        }
        t.igual(dito + ", e " + quando + " antes da repetição: não vale lá, nem gasta a relação por nada", ruins, []);
        t.ok("  houve paradas com a relação gasta", meio > 0, String(meio));
      }
      /* Devolver a relação também pode parar; e ela não volta de novo por cima de um uso novo. */
      mesa.pronta = pronta0; const ruins = []; let voltou = 0;
      for (let k = 1; k < 60; k++) for (let j = 1; j < 60; j++) {
        const id = oid(); G.roladorDeOrdem2 = cria2(); if (parar(k, false, B, com, id)) { k = 60; break; }
        if (!gasta() || linhasDela()) break;
        bom(mesa.pedir(A, { tipo: "novaCena" })); semExecucao();
        ambiente.matarEm({ escritas: true, vez: j, perderBuffer: false }); mesa.pedir(B, com, undefined, id); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break;
        const livre = !gasta(); if (livre) { voltou++; bom(mesa.pedir(B, dado)); }
        const r = mesa.pedir(B, com, undefined, id), usos = ler(quem).estado.reservas.length;
        if (!r.ok || gasta() !== livre || daAjuda() || usos !== (livre ? 1 : 0)) ruins.push(k + "/" + j + " " + JSON.stringify([r.erro || r.motivo || r.ok, gasta(), livre, daAjuda(), usos]));
      }
      t.igual("devolver a relação, parado em cada gravação: volta uma vez, e um uso novo no meio fica", ruins, []);
      t.ok("  houve paradas com a relação já devolvida", voltou > 0, String(voltou));
      /* Quem receberia saiu; ou quem repete não conduz mais. */
      let vistos = 0;
      for (let k = 1; k < 60; k++) {
        const id = oid(); G.roladorDeOrdem2 = cria2(); if (parar(k, false, B, com, id)) break;
        if (!gasta() || linhasDela()) continue;
        const G0 = globalThis, linha = linhasDe("CAMPANHA_ORDEM2").find((x) => x.campanhaId === mesa.m), ve = (papel) => G0.paradasDaMesaOrdem2(linha, mesa.estado(), papel).length;
        t.igual("a ação parada aparece para quem conduz e para o mestre, e não para os outros", [ve({ mestre: false, pode: [quem] }), ve({ mestre: true, pode: [] }), ve({ mestre: false, pode: [amigo] })], [1, 1, 0]);
        const id2 = id;
        vistos++; bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: amigo, vincular: false })); semExecucao();
        const r = mesa.pedir(B, com, undefined, id2); t.igual("quem receberia a ajuda saiu da campanha: ela não vale, e a relação volta", [r.ok, gasta(), daAjuda(), /saiu da mesa/.test(JSON.stringify(r.resultado || r.motivo))], [true, false, 0, true]);
        break;
      }
      t.ok("  houve parada para isso", vistos === 1);
    } finally { mesa.pronta = base; G.roladorDeOrdem2 = original; }
  });
  await caso("uma ficha que não se monta", async () => {
    restaurar(mesa.pronta); const conserta = estragarFicha(mesa.g), id = oid(), op = { tipo: "novaCena", de: "1" }, r = mesa.pedir(A, op, undefined, id), numero = cena(), dela = { tipo: "dano", personagem: mesa.g, valor: 1, danoTipo: "emocional", externo: true }, nela = mesa.pedir(A, dela).erro, missao = mesa.pedir(A, { tipo: "novaMissao", nome: "Outra", de: "1" }).erro;
    const pericia = bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados.ordem2.base.pericias[0].id, outras = [[A, { tipo: "dano", personagem: mesa.f, valor: 1, danoTipo: "emocional", externo: true }], [B, { tipo: "teste", quem: mesa.f, pedido: { pericia, dt: 7 } }], [A, { tipo: "iniciarCombate", personagens: [mesa.f], antecipar: false }]].map(([F, o]) => mesa.pedir(F, o)).filter((x) => !x.ok); conserta();
    t.igual("encerrar a cena com uma das fichas ilegível: recusado inteiro, dizendo qual", [r.erro, /A ficha de .*Bento.* não se montou/.test(r.motivo || ""), numero, pvs()], ["ficha_ilegivel", true, 1, [0, 0]]);
    t.igual("  um dano nela também", nela, "ficha_ilegivel");
    t.igual("  e a missão nova, que tira os pontos temporários de cada ficha (Gamma)", missao, "ficha_ilegivel");
    t.igual("  e o que não precisa dela continua: o dano em outra, um teste, o combate", outras.map((x) => JSON.stringify(x).slice(0, 200)), []);
    restaurar(mesa.pronta); estragarFicha(mesa.g)(); t.igual("  consertada, o mesmo pedido vale para as duas", [mesa.pedir(A, op, undefined, id).ok, cena(), pvs()], [true, 2, [1, 1]]);
  });

  t.grupo("Ordem II · a biblioteca de rituais e a cena, com outro mestre");
  const biblioteca = () => mesa.estado().paranormal.biblioteca, ritual = () => biblioteca()[0] || null;
  const base = mesa.pronta; restaurar(base); mesa.outro({ tipo: "ritualSalvar", ritual: { nome: "Círculo", notas: "Giz", custoPd: 2 } }); semExecucao(); mesa.pronta = fotografar();
  const doCaio = (muda) => mesa.outro({ tipo: "ritualSalvar", ritual: Object.assign({}, ritual(), muda) });
  const editar = async (que) => { const p = await mesa.abrir(); await p.dentro("Paranormal"); await p.clicar(que || /^Editar$/); await respira(20); return p; };
  for (const sincroniza of [true, false]) await caso("editar", async () => {
    const p = await editar(); p.naForma("Notas", "Giz e sal"); doCaio({ custoPd: 5 });
    if (sincroniza) { await p.sincronizar(); await respira(40); }
    await p.naJanela(/^Salvar$/); await respira(30);
    t.igual("a entrada que outro mestre mudou (" + (sincroniza ? "a tela já sabia" : "a tela não sabia") + "): nada por cima, e a janela fica", [ritual().custoPd, ritual().notas, p.valorNa("Notas")], [5, "Giz", "Giz e sal"]);
    if (!sincroniza) { await p.naJanela(/^Salvar$/); await respira(30); }
    t.ok("  dizendo por quê", /Mudou em outra tela enquanto você editava/.test(p.avisos()), p.avisos());
    await p.naJanela(/^Salvar$/); await respira(30); t.igual("  salvar de novo, sabendo, troca, e a janela fecha", [ritual().notas, biblioteca().length, !!p.janela()], ["Giz e sal", 1, false]);
  });
  await caso("removida", async () => {
    const p = await editar(); p.naForma("Notas", "Giz e sal"); mesa.outro({ tipo: "ritualRemover", id: ritual().id }); await p.sincronizar(); await respira(40);
    await p.naJanela(/^Salvar$/); await respira(30); t.igual("removida enquanto se editava: não volta sozinha, e o texto fica", [biblioteca().length, p.valorNa("Notas")], [0, "Giz e sal"]);
  });
  await caso("remover", async () => {
    const p = await editar(/^Remover$/); doCaio({ notas: "Do caio" }); await p.naJanela(/^Remover$/); await respira(30);
    t.igual("“Remover” a que outro mestre acabou de mudar: ela fica", ritual() && ritual().notas, "Do caio");
  });
  for (const [dito, modo] of MODOS) await caso("nova " + dito, async () => {
    const p = await mesa.abrir(); await p.dentro("Paranormal");
    await daJanela(p, "“+ Nova entrada” " + dito, modo, () => p.clicar(/^\+ Nova entrada$/), "Nome", "Selo", /^Salvar$/, () => biblioteca().length, 2);
  });
  await caso("nova, mudada depois", async () => {
    const p = await mesa.abrir(); await p.dentro("Paranormal"); await p.clicar(/^\+ Nova entrada$/); await respira(20); p.naForma("Nome", "Selo"); await p.semResposta("perder", () => p.naJanela(/^Salvar$/)); p.naForma("Nome", "Selo maior");
    for (let i = 0; i < 2 && p.janela(); i++) { await p.naJanela(/^Salvar$/); await respira(30); }
    t.igual("a primeira tinha chegado, e o nome mudou depois: uma entrada só, com o nome novo", biblioteca().map((x) => x.nome), ["Círculo", "Selo maior"]);
  });
  await caso("a cena", async () => {
    mesa.pronta = base; const presentes = () => mesa.estado().proc.presentes, p = await mesa.abrir(); await p.dentro("Cena");
    mesa.outro({ tipo: "configurarCena", presentes: [mesa.f] });
    await p.clicar(/^Salvar$/); await respira(40);
    t.igual("quem está na cena, trocado por outro mestre: salvar da tela velha não desfaz", presentes(), [mesa.f]);
    restaurar(base); bom(mesa.pedir(A, { tipo: "configurarCena", jogadores: 5, presentes: [mesa.f] })); t.igual("  de um site antigo, grava como antes", presentes(), [mesa.f]);
  });
}

/* =====================================================================
   HORA DE AVENTURA
   ---------------------------------------------------------------------
   A ação sem resposta fica guardada na aba do navegador, e a tela oferece
   “Tentar de novo” numa faixa.
   ===================================================================== */
{
  const mesa = await montar("hda", async (x) => {
    x.outro({ tipo: "salvarArea", area: { nome: "Ponte", notas: "", ligacoes: [] } });
    x.outro({ tipo: "adicionarParticipante", participante: { tipo: "local", nome: "Gunter", classe: "figurante", jogador: false, oculto: false } });
    x.outro({ tipo: "notaPrivada", texto: "Primeira" });
  });
  const estado = mesa.estado, nota = () => estado().privado.notas, regra = () => estado().config.areas, registro = () => estado().registro.map((r) => r.texto), dela = (nome) => estado().participantes.find((x) => x.nome === nome);
  const marcada = () => mesa.dados().personagens[0].resumo.saude.dano, PONTE = (restaurar(mesa.pronta), estado().areas[0].id), HEROI = dela("Bento").id;
  const aba = async (o, F) => { const p = await mesa.abrir(F, Object.assign({ sessao: caixa() }, o)); return p; };
  const faixas = (p) => p.casca.querySelectorAll(".hda-aviso--rede"), daFaixa = (p, que, i) => faixas(p)[i || 0] ? faixas(p)[i || 0].querySelectorAll("button").find((b) => b.textContent === que) : null;
  const tocar = async (b) => { clicar(b); await respira(40); };
  const chega = async (p) => { await p.sincronizar(); await respira(60); };
  /* As ações dos casos: o que a pessoa faz na tela. */
  const porNota = async (p, texto) => { await p.dentro("Registro e notas"); escrever(p.casca.querySelectorAll("textarea")[0], texto); await respira(); };
  const porRegra = async (p, v) => { await p.dentro("Áreas"); escolher(p.casca.querySelectorAll("select").find((x) => x.querySelectorAll("option").some((o) => o.value === "controlado")), v); await respira(); };
  const porDano = async (p) => { await p.clicar(/^Dano em Bento$/); await p.naJanela(/^Confirmar$/); await respira(); };

  t.grupo("Hora de Aventura · a mesa, as fichas e o histórico, com a execução acabando no meio");
  {
    restaurar(mesa.pronta); const G = globalThis, g = bom(B({ acao: "duplicar_personagem", personagemId: mesa.f, operacaoId: oid() })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: g }));
    const bloco = (f) => bom(B({ acao: "ler_personagem", personagemId: f })).dados.hda, xp = () => [mesa.f, g].map((f) => mesa.dados().personagens.find((z) => z.id === f).resumo.xp), ph = () => [mesa.f, g].map((f) => bloco(f).estado.ph), espera = () => mesa.dados().pendentes || 0;
    for (const f of [mesa.f, g]) { const l = bom(B({ acao: "ler_personagem", personagemId: f })); l.dados.hda.estado.ph = 5; bom(B({ acao: "salvar_personagem", personagemId: f, rev: l.rev, dados: l.dados })); }
    semExecucao(); const duas = fotografar(), nota = () => mesa.outro({ tipo: "registrarNota", texto: "Pausa" });
    /* Para no primeiro ponto em que a mesa já gravou e `falta` ainda vale. */
    const pararCom = (pedir, falta) => { for (let k = 1; k < 30; k++) { restaurar(duas); semExecucao(); ambiente.matarEm({ escritas: true, vez: k }); pedir(); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) return false; if (espera() && falta()) return true; } return false; };
    const conceder = { tipo: "concederXP", concessoes: [mesa.f, g].map((p) => ({ participante: p, valor: 5 })) };

    await caso("ficha ilegível antes", async () => {
      restaurar(duas); const id = oid(), pedir = () => mesa.pedir(A, conceder, undefined, id); let conserta = estragarFicha(g); const r = pedir(), outra = mesa.pedir(A, { tipo: "aplicarDano", participante: mesa.f, niveis: 1 }), pend = espera(); conserta();
      t.igual("XP para duas, com uma das fichas ilegível: recusado inteiro, dizendo qual, sem deixar nada por terminar", [r.erro, /A ficha de .*Bento.* não se montou/.test(r.motivo || ""), pend, xp()], ["ficha_ilegivel", true, 0, [0, 0]]);
      t.ok("  a ação que não mexe nela continua", outra.ok, JSON.stringify(outra).slice(0, 200));
      t.igual("  e, consertada, o mesmo pedido dá às duas, uma vez", [pedir().ok, xp(), pedir().repetida, xp()], [true, [5, 5], true, [5, 5]]);
    });
    await caso("ficha ilegível no meio", async () => {
      const id = oid(), pedir = () => mesa.pedir(A, conceder, undefined, id); if (!pararCom(pedir, () => xp()[1] === 0)) { t.ok("houve parada no meio", false); return; }
      const conserta = estragarFicha(g), n = nota(), so = bloco(mesa.f).progressao ? xp()[0] : xp()[0], pend = espera(), de = pedir(); conserta();
      t.igual("a mesa gravou, e uma das fichas deixou de se montar: as outras ações seguem, a legível recebe, e a parte dela espera", [!!n.ok, so, pend, de.erro], [true, 5, 1, "parcial"]);
      nota(); t.igual("  consertada, recebe na ação seguinte, sem ninguém pedir", [xp(), espera()], [[5, 5], 0]);
      t.igual("  e o pedido de antes é repetição", [pedir().repetida, xp()], [true, [5, 5]]);
    });
    await caso("quem paga ilegível", async () => {
      const id = oid(), pedir = () => mesa.pedir(A, { tipo: "ganharPH", participante: g, motivo: "ajuda", de: mesa.f }, undefined, id); if (!pararCom(pedir, () => ph().join() === "5,5")) { t.ok("houve parada no meio", false); return; }
      const conserta = estragarFicha(mesa.f); nota(); const semPagar = bloco(g).estado.ph, pend = espera(); conserta(); nota();
      t.igual("um ponto de Herói que sai de uma ficha ilegível: a outra não ganha antes, e os dois lados fecham depois", [semPagar, pend, ph(), espera()], [5, 1, [4, 6], 0]);
    });
    await caso("rolagem", async () => {
      const original = G.roladorDeHda, antes = mesa.pronta; restaurar(duas);
      bom(mesa.pedir(B, { tipo: "iniciarResolucao", ator: mesa.f, acao: "perceber", atributo: "esperteza", resolucaoId: "r1" })); G.roladorDeHda = () => 2; bom(mesa.pedir(B, { tipo: "rolarResolucao", resolucao: "r1" }));
      const res = estado().resolucoes.find((x) => x.id === "r1"), op = { tipo: "repetir", resolucao: "r1", dados: [res.rolagem.dados[0].id], v: res.v }, base = (semExecucao(), fotografar()), ruins = [], sem = []; let pontos = 0;
      try {
        for (let k = 1; k < 30; k++) {
          restaurar(base); semExecucao(); const id = oid(); G.roladorDeHda = () => 6; ambiente.matarEm({ escritas: true, vez: k }); mesa.pedir(B, op, undefined, id); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break; pontos++;
          G.roladorDeHda = () => 5; const r = mesa.pedir(B, op, undefined, id), face = estado().resolucoes.find((x) => x.id === "r1").rolagem.dados[0].face, h = rolagensDe(id);
          if (!r.ok || ph()[0] !== 4 || h.length > 1 || (h.length && !h[0].includes(face))) ruins.push(k + " " + JSON.stringify([r.erro || r.ok, ph(), face, h])); if (!h.length) sem.push(k);
        }
      } finally { G.roladorDeHda = original; mesa.pronta = antes; }
      t.igual("rolar de novo com um ponto de Herói, parado em cada gravação (" + pontos + "): paga uma vez, e o histórico mostra a rolagem que ficou na mesa", ruins, []);
      t.ok("  e ela só falta quando a execução acaba na gravação dela", pontos > 3 && sem.length <= 1, "sem rolagem: " + sem.join(", "));
    });
  }

  t.grupo("Hora de Aventura · a ação sem resposta, com outra decisão depois");
  const CASOS = [
    ["a nota privada", (p) => porNota(p, "O Rei Gelado mente"), () => mesa.outro({ tipo: "notaPrivada", texto: "A coroa está na Ponte" }), nota, "A coroa está na Ponte"],
    ["a regra das áreas, ligada e desligada por outro mestre", (p) => porRegra(p, "controlado"), () => { mesa.outro({ tipo: "configurarMesa", config: { areas: "controlado" } }); mesa.outro({ tipo: "configurarMesa", config: { areas: "abstrato" } }); }, regra, "abstrato"],
    ["um dano de uma cena que já acabou", porDano, () => mesa.outro({ tipo: "encerrarCena" }), marcada, 0],
  ];
  for (const [nome, fazer, depois, valor, fica] of CASOS) await caso(nome, async () => {
    let p = await aba(); await p.semResposta("cortar", () => fazer(p));
    t.igual(nome + ": sem resposta, a faixa oferece tentar de novo", faixas(p).length, 1);
    const velho = daFaixa(p, "Tentar de novo"), pedido = p.saiu()[0], n = p.saiu().length;
    depois(); await chega(p);
    t.igual("  a decisão de outro mestre chega: a faixa sai", faixas(p).length, 0);
    t.ok("  dizendo por quê", /a mesa mudou depois: ela não será mais enviada/.test(p.avisos()), p.avisos());
    await tocar(velho); t.igual("  o botão antigo não manda nada", [p.saiu().length, valor()], [n, fica]);
    t.igual("  e o servidor recusa o pedido antigo", [mesa.pedir(A, pedido.operacao, pedido.rev, pedido.opId).erro, valor()], ["conflito", fica]);
    p = await aba(); await p.semResposta("cortar", () => fazer(p)); depois(); await tocar(daFaixa(p, "Tentar de novo"));
    t.igual("  a tela ainda não sabia: tentar não passa por cima, e a faixa sai", [valor(), faixas(p).length], [fica, 0]);
  });
  await caso("o que se escreveu", async () => {
    const p = await aba(); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente")); mesa.outro({ tipo: "notaPrivada", texto: "Do caio" }); await chega(p);
    const campo = () => p.casca.querySelectorAll("textarea")[0].value; t.igual("a nota superada: a tela mostra a de agora", campo(), "Do caio");
    await p.clicar(/^Recuperar o que você digitou$/); t.igual("  e o que se escreveu está a um clique, sem gravar", [campo(), nota()], ["O Rei Gelado mente", "Do caio"]);
  });
  await caso("escolher de novo", async () => {
    const p = await aba(); await p.semResposta("perder", () => porNota(p, "O Rei Gelado mente")); mesa.outro({ tipo: "notaPrivada", texto: "Do caio" }); await chega(p);
    await porNota(p, "O Rei Gelado mente"); await respira(30);
    t.igual("a nota que tinha chegado, e outro mestre trocou: escrever a mesma, vendo a dele, vale no primeiro toque", [nota(), p.ids()], ["O Rei Gelado mente", 2]);
  });
  await caso("sem relação", async () => {
    const p = await aba(); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente"));
    mesa.outro({ tipo: "configurarMesa", config: { areas: "controlado" } }); mesa.outro({ tipo: "encerrarCena" }); mesa.outro({ tipo: "registrarNota", texto: "Chove", publico: true }); await chega(p);
    t.igual("o que mudou não tem relação: a faixa fica", faixas(p).length, 1); await tocar(daFaixa(p, "Tentar de novo"));
    t.igual("  e tentar vale, sem desfazer o resto", [nota(), regra(), faixas(p).length], ["O Rei Gelado mente", "controlado", 0]);
  });

  t.grupo("Hora de Aventura · chegou, e a resposta se perdeu");
  await caso("dano", async () => {
    let p = await aba(); await p.semResposta("perder", () => porDano(p)); await tocar(daFaixa(p, "Tentar de novo"));
    t.igual("um dano que tinha chegado: tentar de novo não soma outro", [marcada(), faixas(p).length], [1, 0]);
    p = await aba(); await p.semResposta("perder", () => porNota(p, "O Rei Gelado mente")); await chega(p);
    t.igual("uma nota que tinha chegado, e a tela sincroniza: a faixa sai", [nota(), faixas(p).length], ["O Rei Gelado mente", 0]);
    t.ok("  dizendo que ela já vale", /tinha chegado, e já vale/.test(p.avisos()), p.avisos());
    p = await aba(); await p.semResposta("perder", () => porDano(p)); await porDano(p); await respira(30);
    t.igual("um dano que tinha chegado, repetido pelo mesmo botão: um só", [marcada(), p.ids()], [1, 1]); await porDano(p); await respira(30); t.igual("  a vez seguinte é outro dano", marcada(), 2);
    p = await aba(); await p.semResposta("perder", () => porRegra(p, "controlado")); await chega(p);
    for (const v of ["abstrato", "controlado"]) { await porRegra(p, v); await respira(30); }
    t.igual("uma regra que tinha chegado, desligada e ligada de novo: a tela já sabia, e cada escolha vale no primeiro toque", [regra(), p.ids(), faixas(p).length], ["controlado", 3, 0]);
  });
  await caso("anotar", async () => {
    for (const [dito, modo] of MODOS) {
      const p = await aba(); await p.dentro("Registro e notas"); const anotar = async () => { await p.clicar(/^Anotar$/); await respira(); };
      escrever(p.campo("Anotar no registro"), "Chegaram à Ponte"); await p.semResposta(modo, anotar);
      t.igual("“Anotar” " + dito + ": o texto fica", p.campo("Anotar no registro").value, "Chegaram à Ponte");
      await anotar(); await respira(30); t.igual("  de novo: uma anotação só", registro().filter((x) => /Chegaram à Ponte/.test(x)).length, 1);
    }
  });

  for (const [dito, modo] of MODOS) await caso("“+ Área” " + dito, async () => {
    const p = await aba(); await p.dentro("Áreas"); await daJanela(p, "“+ Área” " + dito, modo, () => p.clicar(/^\+ Área$/), "Nome", "Porão", /^Guardar$/, () => estado().areas.length, 2);
    t.igual("  sem sobrar faixa", faixas(p).length, 0);
  });
  for (const [dito, modo] of MODOS) await caso("“+ Competição” " + dito, async () => {
    const p = await aba(); await daJanela(p, "“+ Competição” " + dito, modo, async () => { await p.clicar(/^\+ Competição$/); p.janela().querySelectorAll("fieldset input").forEach((c) => { c.checked = true; c.dispatchEvent(new p.G.Event("change")); }); }, "Nome", "Corrida", /^Abrir a competição$/, () => estado().competicoes.length, 1);
    t.igual("  sem sobrar faixa", faixas(p).length, 0);
  });

  t.grupo("Hora de Aventura · mais de uma sem resposta, e as que já saíram");
  await caso("duas", async () => {
    const p = await aba(); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente")); await p.semResposta("cortar", () => porRegra(p, "controlado"));
    t.igual("duas ações sem resposta: as duas faixas", faixas(p).length, 2);
    await tocar(daFaixa(p, "Tentar de novo")); await tocar(daFaixa(p, "Tentar de novo")); t.igual("  e as duas ainda podem valer", [nota(), regra(), faixas(p).length], ["O Rei Gelado mente", "controlado", 0]);
  });
  await caso("descartada", async () => {
    let p = await aba(); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente")); let velho = daFaixa(p, "Tentar de novo"), n = p.saiu().length;
    await tocar(daFaixa(p, "Descartar")); await p.naJanela(/^(Descartar|Confirmar)/); await respira(40); await tocar(velho);
    t.igual("descartada: o botão antigo não manda nada", [p.saiu().length, nota(), faixas(p).length], [n, "Primeira", 0]);
    p = await aba(); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente")); velho = daFaixa(p, "Tentar de novo"); await tocar(velho); mesa.outro({ tipo: "notaPrivada", texto: "Do caio" }); n = p.saiu().length; await tocar(velho);
    t.igual("  já concluída: também não", [p.saiu().length, nota()], [n, "Do caio"]);
  });
  await caso("descartada e refeita", async () => {
    for (const [que, larga] of [["descartado", async (p) => { await tocar(daFaixa(p, "Descartar")); await p.naJanela(/^Descartar|^Confirmar/); await respira(40); }], ["de uma cena que acabou", async (p) => { mesa.outro({ tipo: "encerrarCena" }); await chega(p); }]]) {
      const sessao = caixa(); let p = await aba({ sessao }); await p.semResposta("cortar", () => porDano(p)); await larga(p); await p.semResposta("perder", () => porDano(p));
      p = await aba({ sessao, segue: true }); await tocar(daFaixa(p, "Tentar de novo")); t.igual("um dano " + que + ", feito outra vez sem resposta, e a página recarregada: vale um", [marcada(), faixas(p).length], [1, 0]);
    }
  });
  await caso("recarregar", async () => {
    const sessao = caixa(); let p = await aba({ sessao }); await p.semResposta("cortar", () => porNota(p, "O Rei Gelado mente")); mesa.outro({ tipo: "notaPrivada", texto: "Do caio" });
    p = await aba({ sessao, segue: true }); t.igual("a página recarregada com a mesa já mudada: não oferece nem envia", [faixas(p).length, p.saiu().length, nota()], [0, 0, "Do caio"]);
  });

  t.grupo("Hora de Aventura · a ação é da conta que a fez");
  await caso("outra conta", async () => {
    const sessao = caixa(); let p = await aba({ sessao }); await p.semResposta("cortar", () => porNota(p, "Só a Ana sabe"));
    for (const [quem, F] of [["outro mestre", C], ["um jogador", B]]) {
      const q = await aba({ sessao, segue: true }, F); t.igual("na mesma aba, " + quem + " não a vê nem a envia", [faixas(q).length, /Só a Ana sabe/.test(q.texto()), q.saiu().length, nota()], [0, false, 0, "Primeira"]);
    }
    const velho = daFaixa(p, "Tentar de novo"), n = p.saiu().length; p.rede.conta = C; await tocar(velho); await tocar(velho);
    t.igual("  entraram com outra conta com a página aberta: o botão não envia", [p.saiu().length, nota()], [n, "Primeira"]);
    p = await aba({ sessao, segue: true }); t.igual("  de volta à conta dela, ela continua lá", faixas(p).length, 1);
    await tocar(daFaixa(p, "Tentar de novo")); t.igual("  e pode valer", [nota(), faixas(p).length], ["Só a Ana sabe", 0]);
  });
  await caso("sem dono", async () => {
    const sessao = caixa(), op = { opId: oid(), op: { tipo: "notaPrivada", texto: "De quem?" }, rotulo: "" };
    sessao.setItem("rama:hda:pendente:" + mesa.m + ":mesa", JSON.stringify(op)); sessao.setItem("rama:hda:pendente:" + mesa.m + ":" + mesa.f, JSON.stringify(op));
    const p = await aba({ sessao }); t.igual("uma guardada sem a conta não aparece nem é enviada", [faixas(p).length, p.saiu().length, nota()], [0, 0, "Primeira"]);
  });

  t.grupo("Hora de Aventura · janelas abertas enquanto outra tela decide");
  const participante = async (p, nome) => { await p.clicar(new RegExp("^Mais ações com " + nome + "$")); await tocar(p.G.document.body.querySelectorAll("button").filter((b) => /^Mais… \(área/.test(b.textContent)).pop()); };
  await caso("campos diferentes", async () => {
    const p = await aba(); await participante(p, "Gunter"); p.naForma("Nome", "Gunter, o Pinguim"); mesa.outro({ tipo: "editarParticipante", participante: dela("Gunter").id, dados: { area: PONTE } }); mesa.outro({ tipo: "notaPrivada", participante: dela("Gunter").id, texto: "É o Orgalorg" });
    await p.naJanela(/^Guardar$/); await respira(40); if (p.janela()) { await p.naJanela(/^Guardar$/); await respira(40); }
    const g = estado().participantes.find((x) => /^Gunter/.test(x.nome)); t.igual("um participante mudado nos dois lados, em campos diferentes: ficam os dois", [g.nome, g.area, estado().privado.participantes[g.id]], ["Gunter, o Pinguim", PONTE, "É o Orgalorg"]);
  });
  await caso("mesmo campo", async () => {
    const p = await aba(); await participante(p, "Gunter"); p.naForma("Nome", "Pinguim"); mesa.outro({ tipo: "editarParticipante", participante: dela("Gunter").id, dados: { nome: "Orgalorg" } }); await chega(p);
    await p.naJanela(/^Guardar$/); await respira(40); t.igual("  no mesmo campo: nada por cima, e a janela fica com o que se escreveu", [estado().participantes[1].nome, p.valorNa("Nome")], ["Orgalorg", "Pinguim"]);
    t.ok("  a tela diz o que está lá", /Nome: agora “Orgalorg”/.test(p.avisos()), p.avisos()); await p.naJanela(/^Guardar$/); await respira(40); t.igual("  salvar de novo, sabendo, troca", [estado().participantes[1].nome, !!p.janela()], ["Pinguim", false]);
  });
  for (const [dito, modo] of MODOS) await caso("volta atrás " + dito, async () => {
    const p = await aba(), deLa = (nome) => mesa.outro({ tipo: "editarParticipante", participante: dela("Gunter").id, dados: { nome } }), nome = () => estado().participantes[1].nome;
    await participante(p, "Gunter"); p.naForma("Nome", "Pinguim"); await p.semResposta(modo, () => p.naJanela(/^Guardar$/)); const id = estado().participantes[1].id;
    if (modo === "cortar") deLa("Outro");
    mesa.outro({ tipo: "editarParticipante", participante: id, dados: { nome: "Gunter" } }); await chega(p); if (p.janela()) { await p.naJanela(/^Guardar$/); await respira(40); }
    t.igual("  o nome que " + dito + ", e outro mestre voltou ao de antes: não é trocado de novo sem a tela dizer", [nome(), !!p.janela(), /Nome: agora “Gunter”/.test(p.avisos())], ["Gunter", true, true]);
    await p.naJanela(/^Guardar$/); await respira(40); t.igual("    e, sabendo, é", [nome(), !!p.janela()], ["Pinguim", false]);
  });
  await caso("nova aventura", async () => {
    const p = await aba(); await p.clicar(/^Mais do tempo da mesa$/); await tocar(p.G.document.body.querySelectorAll("button").filter((b) => b.textContent === "Nova aventura").pop());
    mesa.outro({ tipo: "iniciarAventura" }); mesa.outro({ tipo: "aplicarDano", participante: HEROI, niveis: 1 }); await chega(p); await p.naJanela(/^(Nova aventura|Começar|Confirmar)/); await respira(40);
    t.igual("“Nova aventura” que outra tela já começou: a de lá segue", [estado().tempo.aventura, marcada()], [2, 1]);
  });
  await caso("fim da cena", async () => {
    restaurar(mesa.pronta); mesa.outro({ tipo: "aplicarDano", participante: HEROI, niveis: 20 }); const p = await aba({ segue: true });
    await p.clicar(/^Fim da cena$/); mesa.outro({ tipo: "encerrarCena" }); mesa.outro({ tipo: "aplicarDano", participante: HEROI, niveis: 1 }); await chega(p); await p.naJanela(/^Encerrar a cena$/); await respira(40);
    t.igual("“Fim da cena” que outra tela já encerrou: a nova segue como está", [estado().tempo.cena, marcada()], [2, 1]);
  });

  t.grupo("Hora de Aventura · na ficha de quem joga");
  await caso("mover", async () => {
    const naFicha = (p) => p.J.faixas(p.ctx), botao = (no) => no.querySelectorAll("button")[0], op = { tipo: "moverParticipante", participante: HEROI, area: PONTE };
    let p = await mesa.abrirFicha(B, { sessao: caixa() }); await p.semResposta("cortar", () => p.J.operar(p.ctx, op)); const velho = botao(naFicha(p)[0]), n = p.saiu().length;
    mesa.outro(op); mesa.outro(Object.assign({}, op, { area: "" })); await p.reler();
    t.igual("“mover” sem resposta, e o mestre moveu e tirou: a faixa sai", naFicha(p).length, 0); await tocar(velho); t.igual("  e o botão antigo não manda nada", [p.saiu().length, dela("Bento").area], [n, ""]);
    p = await mesa.abrirFicha(B, { sessao: caixa() }); await p.semResposta("cortar", () => p.J.operar(p.ctx, op)); await tocar(botao(naFicha(p)[0]));
    t.igual("  sem nada no meio, tentar de novo vale", [dela("Bento").area, naFicha(p).length, p.ids()], [PONTE, 0, 1]);
    t.ok("  um toque a mais com o primeiro a caminho não solta a ação", !p.G.RAMAHdATela.respostaDefinitiva({ ok: false, erro: "superada", superada: true }));
  });

  t.grupo("Hora de Aventura · o servidor");
  await caso("revisão", async () => {
    restaurar(mesa.pronta); const M = globalThis.RAMAHdAMesa, rev = mesa.dados().rev;
    mesa.outro({ tipo: "notaPrivada", texto: "Do caio" });
    t.igual("a revisão que a pessoa via decide", [mesa.pedir(A, { tipo: "notaPrivada", texto: "Velha" }, rev).erro, nota()], ["conflito", "Do caio"]);
    t.igual("  para um jogador também, com a mesa que ele vê", [mesa.pedir(B, { tipo: "moverParticipante", participante: HEROI, area: PONTE }, rev).ok, dela("Bento").area], [true, PONTE]);
    t.igual("  um pedido sem revisão vale como antes", [mesa.pedir(A, { tipo: "notaPrivada", texto: "Sem revisão" }).ok, nota()], [true, "Sem revisão"]);
    const m = { mudou: { desde: 0, de: {} } }, soma = { tipo: "aplicarDano", participante: HEROI, niveis: 1 };
    t.igual("  uma revisão velha demais, ou que ainda não existe, não vale", [M.superada(m, soma, 10, 209), M.superada(m, soma, 10, 210), M.superada(m, soma, 12, 10)], [null, { por: "" }, { por: "" }]);
    const g0 = dela("Gunter").id, fichas = [HEROI, g0]; for (let i = 0; i < 20; i++) mesa.outro({ tipo: "salvarArea", area: { nome: "Área " + i, notas: "", ligacoes: [] } });
    for (const a of estado().areas) mesa.outro({ tipo: "salvarArea", id: a.id, area: Object.assign({}, a, { notas: "x" }) });
    for (const id of fichas) { ["nome", "classe", "ativo", "oculto", "area"].forEach((k) => mesa.outro({ tipo: "editarParticipante", participante: id, dados: { [k]: { nome: "Outro", classe: "figurante", ativo: true, oculto: false, area: PONTE }[k] } })); mesa.outro({ tipo: "definirDesempate", participante: id, valor: 1 }); mesa.outro({ tipo: "notaPrivada", participante: id, texto: "x" }); }
    for (const k of ["areas", "economia"]) mesa.outro({ tipo: "configurarMesa", config: { [k]: k === "areas" ? "controlado" : true } }); for (const tipo of ["iniciarCombate", "encerrarCena"]) mesa.outro({ tipo });
    const g = estado().mudou; t.ok("  o que se guarda para isso não cresce sem fim", Object.keys(g.de).length <= 40, String(Object.keys(g.de).length));
    t.igual("  e do que já saiu dali não se diz que vale", mesa.pedir(A, { tipo: "notaPrivada", texto: "Velha" }, rev).erro, "conflito");
  });
}

/* =====================================================================
   AS MESAS QUE SE GRAVAM INTEIRAS
   ---------------------------------------------------------------------
   Vampiro, Goblins, Oblívio e Tormenta20 (e, em Ordem, Hexatombe, Hacking e
   Perigos) gravam o estado todo, com RAMAFila.mesa (js/fila.js), e algumas
   levam às fichas o que a mesa fez. Qualquer uma das partes pode ficar sem
   resposta. Um caso por parte, em três sistemas; os outros, no que têm de
   próprio.
   ===================================================================== */
const INTEIRAS = {
  vampiro: { nome: "Vampiro", oQue: "“Nova noite”", fazer: (p) => p.clicar(/^Nova noite/), feita: (e) => e.noite, doCaio: (e) => { e.epoca = "1890"; }, la: (e) => e.epoca },
  goblins: { nome: "Goblins", oQue: "“Novo dia”", fazer: (p) => p.clicar(/^Novo dia \(todos/), feita: (e) => e.dia - 1, doCaio: (e) => { e.notas = "Do caio"; }, la: (e) => e.notas },
  oblivio: { nome: "Oblívio", oQue: "“Abrir Missão”", umaSo: true, fazer: async (p) => { await p.clicar(/^Abrir Missão$/); p.naForma("Nome", "Alfa"); await p.naJanela(/^Abrir$/); }, feita: (e) => (e.missao ? 1 : 0) + e.missoes.length, doCaio: (e) => { e.ajustes.errante = "cheio"; }, la: (e) => e.ajustes.errante },
};
for (const sistema of Object.keys(INTEIRAS)) {
  const S = INTEIRAS[sistema], mesa = await montar(sistema, async () => {}), s = MESAS[sistema];
  const mesaFeita = () => S.feita(mesa.estado()), naFicha = () => bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados[sistema].operacoes.length, ficou = () => [mesaFeita(), naFicha()];
  const tentar = async (p, modo, qual) => { const n = p.pedidos.length; await p.semResposta(modo, () => S.fazer(p), qual); await respira(30); return p.pedidos.length > n ? p.pedidos[p.pedidos.length - 1] : null; };
  const vezes = (p) => new Set(p.enviados(s.salvar).map((c) => c.opId)).size;
  const aberta = async (F, o) => { const p = await mesa.abrir(F, o); p.vale = () => p.naTela().filter((a) => a.botoes.length).length; return p; };

  t.grupo(S.nome + " · a mesa inteira: " + S.oQue + " sem resposta");
  for (const [dito, modo] of MODOS) await caso(dito, async () => {
    let p = await aberta(), velho = await tentar(p, modo, s.salvar); const antes = modo === "perder" ? 1 : 0;
    t.igual("a gravação " + dito + ": as fichas ainda não recebem nada", ficou(), [antes, 0]);
    velho.tocar(); await respira(60); t.igual("  “Tentar de novo”: uma vez na mesa e uma nas fichas", ficou().concat(vezes(p)), [1, 1, 1]);
    t.igual("  e, concluída, o aviso antigo não manda nada", [await acionar(p, velho, [s.salvar, s.operar]), ficou()], [0, [1, 1]]);
    p = await aberta(); await tentar(p, modo, s.salvar); await S.fazer(p); await respira(60);
    t.igual("  o mesmo botão, em vez do aviso: termina aquela, e não faz outra", ficou().concat(vezes(p)), [1, 1, 1]);
    t.ok("    e a tela diz", /tinha ficado sem resposta está gravado/.test(p.avisos()), p.avisos());
    if (!S.umaSo) { await S.fazer(p); await respira(60); t.igual("    a vez seguinte é outra", ficou(), [2, 2]); }
    p = await aberta(); velho = await tentar(p, modo, s.salvar); await p.aba("Visão geral"); await p.aba(s.aba); await respira(30); velho.tocar(); await respira(60);
    t.igual("  sair da aba e voltar não a perde", ficou().concat(vezes(p)), [1, 1, 1]);
    p = await aberta(); velho = await tentar(p, modo, s.operar);
    t.igual("a mesa gravou, e às fichas " + dito, ficou(), [1, antes]); velho.tocar(); await respira(60);
    t.igual("  “" + velho.rotulo + "”: a mesa não se repete, e cada ficha recebe uma vez", ficou().concat(vezes(p), await acionar(p, velho, [s.salvar, s.operar])), [1, 1, 1, 0]);
  });
  await caso("outra tela", async () => {
    for (const sincroniza of [true, false]) {
      const p = await aberta(), velho = await tentar(p, "cortar", s.salvar); mesa.grava(C, S.doCaio); const la = S.la(mesa.estado());
      if (sincroniza) { await p.sincronizar(); await respira(60); t.igual("outro mestre gravou depois, e a tela soube: o aviso sai", p.vale(), 0); }
      await acionar(p, velho, [s.salvar, s.operar]);
      t.igual((sincroniza ? "  acionado mesmo assim" : "outro mestre gravou, e a tela não sabia: tentar") + " não passa por cima, e as fichas não recebem", [S.la(mesa.estado())].concat(ficou()), [la, 0, 0]);
      t.ok("  a tela diz que não entrou", /não entrou\./.test(p.avisos()), p.avisos());
      await S.fazer(p); await respira(60); t.igual("  repetir, sabendo, vale sobre o que está lá", [S.la(mesa.estado())].concat(ficou()), [la, 1, 1]);
    }
  });
  await caso("fechada", async () => {
    let p = await aberta(), velho = await tentar(p, "cortar", s.salvar); p.fechar(/./); const n = p.enviados(s.salvar).length;
    t.igual("fechada no ×: nada sai", [await acionar(p, velho, [s.salvar, s.operar]), ficou()], [0, [0, 0]]);
    await S.fazer(p); await respira(60); t.igual("  a ação feita de novo é outra, e vale", ficou().concat(p.enviados(s.salvar).length - n), [1, 1, 1]);
    p = await aberta(); await tentar(p, "perder", s.salvar); p.fechar(/./); await S.fazer(p); await respira(60);
    t.igual("  fechada, e ela tinha chegado: as fichas recebem o que faltava, sem uma segunda", ficou(), [1, 1]);
  });
  /* Sair da aba e voltar faz outra tela da mesma mesa. */
  await caso("a caminho", async () => {
    const p = await aberta(); let soltar; p.rede.depois[s.salvar] = () => new Promise((r) => { soltar = r; });
    await S.fazer(p); await p.aba("Visão geral"); await p.aba(s.aba); await respira(30); if (!S.umaSo) await S.fazer(p);
    soltar(); await respira(80); t.igual("sair da aba com a ação a caminho e voltar: ela termina ali, e outra não sai no meio", ficou().concat(vezes(p)), [1, 1, 1]);
    if (S.umaSo) return;
    await S.fazer(p); await respira(60); t.igual("  a tela nova já está na mesa de agora: a seguinte vale, sem acusar outra janela", [ficou(), /Outr[ao] (janela|tela)/.test(p.avisos())], [[2, 2], false]);
  });
  await caso("chegou, e outra tela seguiu", async () => {
    const p = await aberta(), velho = await tentar(p, "perder", s.salvar); mesa.grava(C, S.doCaio); velho.tocar(); await respira(60);
    t.igual("tinha chegado, e outro mestre gravou depois: vale uma vez, a mesa dele fica, e a tela diz", ficou().concat(S.la(mesa.estado()) === p.la0, /mudou em outra tela depois dele/.test(p.avisos())), [1, 1, false, true]);
  });
  await caso("outra conta", async () => {
    const p = await aberta(), velho = await tentar(p, "cortar", s.salvar); p.rede.conta = C;
    await acionar(p, velho, [s.salvar, s.operar]); t.igual("outra conta entrou no navegador: o aviso não grava por ela", ficou(), [0, 0]);
  });
}

/* ---------- só nas fichas: o mesmo gesto, outra vez ---------- */
{
  const xp = (mesa) => { const x = bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados.vampiro.xp; return x.recebido; };
  const mesa = await montar("vampiro", async () => {});
  t.grupo("Vampiro, Goblins e Tormenta20 · XP, progressão e dano: o mesmo botão, depois de uma resposta perdida");
  for (const [dito, modo] of MODOS) await caso("vampiro " + dito, async () => {
    const p = await mesa.abrir(), forma = () => p.casca.querySelectorAll("div").find((x) => x.getAttribute("data-formulario") === "conceder-xp");
    const c = forma().querySelectorAll("input").find((i) => i.type === "checkbox"); c.checked = true; c.dispatchEvent(new p.G.Event("change")); await respira();
    await mesmoBotao(p, "Vampiro, “Conceder” " + dito, modo, async () => { clicar(forma().querySelectorAll("button").find((b) => b.textContent === "Conceder")); await respira(); }, () => xp(mesa), 1);
  });
  await caso("vampiro, em outra ordem", async () => {
    restaurar(mesa.pronta); const zoe = bom(B({ acao: "criar_personagem", dados: Object.assign(bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados, { id: undefined, nome: "Zoe" }) })).dados.id;
    bom(B({ acao: "vincular_personagem", campanhaId: mesa.m, personagemId: zoe }));
    const p = await mesa.abrir(A, { segue: true }), dar = (quem) => p.api.vampiroOperar(mesa.m, oid(), { tipo: "xp", personagens: quem, valor: 1, motivo: "Fim da sessão" });
    p.rede.perder.vampiro_operar = 9; await dar([mesa.f, zoe]); p.rede.perder.vampiro_operar = 0; const r = await dar([zoe, mesa.f]);
    t.igual("as mesmas pessoas, marcadas em outra ordem: é o mesmo pedido", [xp(mesa), xp({ f: zoe }), p.ids(), r.reconhecida], [1, 1, 1, true]);
    bom(await dar([zoe])); t.igual("  e outras pessoas são outro", [xp(mesa), xp({ f: zoe }), p.ids()], [1, 2, 2]);
  });
}
{
  const mesa = await montar("goblins", async () => {}), historico = () => bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados.goblins.historico.length;
  const dado = globalThis.roladorDeGoblins; globalThis.roladorDeGoblins = () => 3;
  for (const [dito, modo] of MODOS) await caso("goblins " + dito, async () => {
    const p = await mesa.abrir(); await p.clicar(/^\+ Bento$/); await respira(40);
    await mesmoBotao(p, "Goblins, “Derrotou um oponente” " + dito, modo, () => p.clicar(/^Derrotou um oponente$/), historico, 1, 2);
  });
  await caso("goblin sem ocupação", async () => {
    restaurar(mesa.pronta); let rolou = 0; globalThis.roladorDeGoblins = () => { rolou++; return 6; };
    const l = bom(B({ acao: "ler_personagem", personagemId: mesa.f })); l.dados.goblins.ocupacao = ""; bom(B({ acao: "salvar_personagem", personagemId: mesa.f, rev: l.rev, dados: l.dados }));
    const antes = historico(), p = await mesa.abrir(A, { segue: true }); await p.clicar(/^\+ Bento$/); await respira(40); await p.clicar(/^Derrotou um oponente$/); await respira(40);
    t.igual("sem ocupação, a campanha diz o que falta, sem rolar nem gravar", [/ainda não tem ocupação\. Escolha uma, na ficha/.test(p.avisos()), rolou, historico() - antes], [true, 0, 0]);
  });
  globalThis.roladorDeGoblins = dado;
}
{
  const mesa = await montar("tormenta20", async () => {}), ficha = () => bom(B({ acao: "ler_personagem", personagemId: mesa.f })).dados.tormenta20, xp = () => ficha().xp;
  for (const [dito, modo] of MODOS) await caso("t20 " + dito, async () => {
    let p = await mesa.abrir(); const inicio = ficha().recursos.pv;
    await daJanela(p, "Tormenta20, “Dano” " + dito, modo, () => p.clicar(/^Dano$/), "Dano", "3", /^Aplicar$/, () => ficha().operacoes.length, 1);
    t.ok("  o dano entrou uma vez", ficha().recursos.pv !== inicio);
    const distribuir = async () => { p = await mesa.abrir(); await p.clicar(/^Registrar desafio$/); await respira(20); escrever(p.janela().querySelectorAll("input").find((x) => x.type !== "checkbox"), "Ponte"); await p.naJanela(/^Registrar$/); await respira(40); await p.clicar(/^Preparar distribuição$/); await respira(30); };
    const quanto = () => p.janela().querySelectorAll("input").filter((x) => x.type !== "checkbox")[0], confirmar = () => p.naJanela(/^Confirmar e aplicar$/);
    await distribuir(); escrever(quanto(), "300"); await p.semResposta(modo, confirmar); if (p.janela()) { await confirmar(); await respira(40); }
    t.igual("“Confirmar e aplicar” " + dito + ", e de novo: a recompensa entra uma vez", [xp(), p.ids()], [300, 1]);
    await distribuir(); escrever(quanto(), "300"); await p.semResposta(modo, confirmar); if (p.janela()) { escrever(quanto(), "500"); await confirmar(); await respira(40); }
    t.igual("  com o valor trocado no meio: " + (modo === "perder" ? "vale o que tinha chegado, e a tela não diz que foram 500" : "vale o novo"), [xp(), /: 500 XP/.test(p.avisos())], modo === "perder" ? [300, false] : [500, true]);
  });
}

/* ---------- o que uma janela monta fora dos campos ---------- */
{
  const mesa = await montar("tormenta20", async () => {}), encontros = () => mesa.estado().encontros.map((e) => e.grupos.map((g) => g.quantidade).join("+"));
  for (const [dito, modo] of MODOS) await caso("encontro " + dito, async () => {
    const p = await mesa.abrir(), somar = async () => { clicar(p.janela().querySelectorAll("button").find((b) => b.textContent === "Somar")); await respira(); }, salvar = async () => { await p.naJanela(/^Salvar$/); await respira(60); };
    await p.clicar(/^Montar encontro$/); await somar(); await p.semResposta(modo, () => p.naJanela(/^Salvar$/), "salvar_tormenta20"); await somar(); await somar(); await salvar();
    t.ok("“Montar encontro” " + dito + ", e somando mais dois: a janela não fecha como se eles tivessem ido", !!p.janela() || encontros().join() === "3", encontros().join() + " | " + p.avisos());
    if (p.janela()) { await salvar(); }
    t.igual("  e salvar de novo grava os três", [encontros().pop(), !!p.janela()], ["3", false]);
  });
}

/* ---------- em Ordem ---------- */
{
  restaurar(PRONTO);
  const m = novaMesa(A, "Farol", { sistema: "ordem" }), molde = await pagina(B, ["ordem/hexatombe", "ordem/hacking"], { telas: true }), H = molde.G.RAMAHexatombe, HK = molde.G.RAMAHacking;
  bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C, "mestre")] }));
  const base = molde.F.criarFicha({ nome: "Bento", tipoFicha: "ordem" }); base.ordem.opcionais = Object.assign({}, base.ordem.opcionais, { participacaoHexatombe: true });
  const f = bom(B({ acao: "criar_personagem", dados: base })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: f }));
  const grava = (F, qual, muda) => { const l = bom(F({ acao: "ler_" + qual, campanhaId: m })), e = (qual === "hexatombe" ? H : HK).normalizar(l.dados.estado); muda(e); return bom(F({ acao: "salvar_" + qual, campanhaId: m, rev: l.rev || 0, opId: oid(), estado: e })); };
  const la = (qual) => bom(A({ acao: "ler_" + qual, campanhaId: m })).dados.estado;
  grava(A, "hexatombe", (e) => {
    H.ligar(e, true); H.salvarEquipe(e, { id: "eq-corvos01", nome: "Corvos" }); H.salvarEquipe(e, { id: "eq-lobos001", nome: "Lobos" });
    bom(H.salvarParticipante(e, { id: "pt-bento001", nome: "Bento", personagemId: f, equipeId: "eq-corvos01", vivo: true, desertor: { desde: 0, motivo: "saiu" } }));
    bom(H.salvarParticipante(e, { id: "pt-nino0001", nome: "Nino", equipeId: "eq-lobos001", vivo: true, sacrificio: true, estigma: "prazer" }));
    bom(H.avancarDia(e)); e.equipes[0].estoque.agua = 5; e.equipes[0].estoque.comida = 5;
  });
  grava(A, "hacking", (e) => { HK.ligar(e, true); HK.criarCena(e, { nome: "Servidor", dt: 20, notas: "senha fraca", psVisivel: false }); });
  semExecucao(); const PRONTA = fotografar();
  const abrir = async (aba, acao) => { restaurar(PRONTA); const p = comMesa(await abrirCampanha(A, m, { aba }), acao); await respira(60); return p; };
  const menu = async (p, de, item) => { await p.clicar(new RegExp("^Ações de " + de + "$")); await respira(30); const l = p.G.document.body.querySelectorAll("button").filter((x) => x.textContent.trim() === item); clicar(de === "Bento" ? l[0] : l[l.length - 1]); await respira(40); };
  const lancados = () => (bom(B({ acao: "ler_personagem", personagemId: f })).dados.ordem.hexatombe || { lancamentos: [] }).lancamentos.filter((l) => !l.desfeito).length;
  const morto = () => !la("hexatombe").participantes.find((x) => x.nome === "Nino").vivo, bento = () => la("hexatombe").participantes.find((x) => x.nome === "Bento");

  t.grupo("Hexatombe e Hacking · a mesa sem resposta, e as fichas");
  for (const [dito, modo] of MODOS) await caso("morte " + dito, async () => {
    const p = await abrir("Hexatombe", "salvar_hexatombe"); await menu(p, "Nino", "Registrar morte"); const matar = () => p.naJanela(/^Registrar a morte$/);
    await p.semResposta(modo, matar); t.igual("“Registrar a morte” " + dito + ": nenhuma ficha recebe o castigo antes da mesa", [morto(), lancados()], [modo === "perder", 0]);
    if (p.janela()) { await matar(); await respira(80); }
    t.igual("  de novo na janela: uma morte, e o castigo uma vez", [morto(), la("hexatombe").sacrificios.length, bento().castigos, lancados(), !!p.janela()], [true, 1, 1, 2, false]);
    t.igual("  sem sobrar nada por levar", la("hexatombe").pendentes, []);
  });
  await caso("consumo", async () => {
    const p = await abrir("Hexatombe", "salvar_hexatombe"); await menu(p, "Bento", "Consumo do dia"); p.naForma("Água consumida", "0"); p.naForma("Comida consumida", "1");
    grava(C, "hexatombe", (e) => bom(H.consumir(e, "pt-bento001", 1, 1))); await p.naJanela(/^Registrar$/); await respira(60);
    t.igual("o consumo que outro mestre já registrou: a janela antiga não o troca, e a ficha não perde nada", [bento().consumo["1"], lancados()], [{ agua: 1, comida: 1 }, 0]);
  });
  const cenas = () => la("hacking").cenas.map((c) => c.nome + "/" + c.notas);
  for (const [dito, modo] of MODOS) await caso("nova cena " + dito, async () => {
    const p = await abrir("Hacking", "salvar_hacking");
    await daJanela(p, "“Nova cena de hacking” " + dito, modo, async () => { await p.clicar(/^Nova cena de hacking…$/); const c = p.janela().querySelectorAll("input"); escrever(c[1], "15"); }, "Sistema-alvo", "Celular", /^Criar$/, () => cenas().length, 2);
  });
  for (const [dito, modo] of MODOS) for (const sincroniza of [true, false]) await caso("editar cena " + dito, async () => {
    const p = await abrir("Hacking", "salvar_hacking"), quando = dito + (sincroniza ? ", e a tela soube" : ", e a tela não soube"); await p.clicar(/^Editar…$/); await respira(20); escrever(p.janela().querySelector("textarea"), "senha fraca (p. 72)");
    await p.semResposta(modo, () => p.naJanela(/^Salvar$/)); grava(C, "hacking", (e) => { HK.editarCena(e.cenas[0], { nome: "Servidor da Ordo", notas: "o alarme avisa o Kian" }); });
    if (sincroniza) { await p.sincronizar(); await respira(60); }
    if (p.janela()) { await p.naJanela(/^Salvar$/); await respira(40); }
    t.igual("“Editar…” " + quando + ": a cena que outro mestre mudou depois fica", cenas(), ["Servidor da Ordo/o alarme avisa o Kian"]);
  });
}

t.fim();
