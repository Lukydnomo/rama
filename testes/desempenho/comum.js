/* =====================================================================
   R.A.M.A. — desempenho: a mesa simulada
   ---------------------------------------------------------------------
   Um relógio que só anda quando alguém manda, o backend de verdade no
   simulador e uma mesa com dados sintéticos (1 mestre + 4 jogadores, por
   padrão). As medições (cenarios.js, sessao.js, operacoes.js) saem daqui.

   A página da campanha é uma de duas:
     · a IMPLEMENTAÇÃO (padrão): js/paginas/campanha.js, js/api.js,
       js/sincronia.js e o resto do site, de verdade, em testes/
       campanha-pagina.js, com as esperas neste relógio;
     · o MODELO (--modelo, e sempre com --ideias): uma imitação curta da
       página, onde se ensaia uma ideia antes de escrevê-la. O que ele diz é
       PROJEÇÃO, e a saída vem rotulada assim.

   Os sorteios usam sempre a mesma semente: duas rodadas iguais dão o mesmo
   número. Ver LEIA-ME.md.
   ===================================================================== */

export const arg = (n, p) => { const i = Deno.args.indexOf("--" + n); return i >= 0 ? Deno.args[i + 1] : p; };
export const tem = (n) => Deno.args.includes("--" + n);

/* ---------- o relógio e o sorteio ---------- */

const RealDate = Date; let AGORA = RealDate.UTC(2026, 11, 26, 20, 0, 0);
globalThis.Date = class extends RealDate { constructor(...a) { if (a.length) super(...a); else super(AGORA); } static now() { return AGORA; } };
let semente = 7; const rnd = () => { semente = (semente * 1103515245 + 12345) & 0x7fffffff; return semente / 0x7fffffff; };
Math.random = rnd;

const { ambiente, entrar, escrever, folha } = await import("../biblioteca-cenario.js");
const { fichasParaMedir } = await import("../medicao-fichas.js");
const { abrirCampanha } = await import("../campanha-pagina.js");
const { clicar, Evento } = await import("../dom-minimo.js");
const { setImmediate } = await import("node:timers");
const { instalarMetro } = await import("./metro.js");
export { ambiente, entrar, escrever, folha, rnd };

export const G = globalThis, M = instalarMetro(G, ambiente), MIN = 60000;
let fila = [], ord = 0;
export const em = (ms, fn) => { const e = { t: AGORA + Math.max(0, ms || 0), o: ord++, fn }; fila.push(e); return e; };
export const largar = (e) => { if (e) { e.fora = true; fila = fila.filter((x) => x !== e); } };
/* Tudo o que a página faz sem esperar o relógio (respostas, desenho) termina antes do evento seguinte. */
const assentar = async () => { await new Promise((r) => setImmediate(r)); await new Promise((r) => setImmediate(r)); };
export async function ate(t) {
  for (;;) {
    let m = null; for (const e of fila) if (!m || e.t < m.t || (e.t === m.t && e.o < m.o)) m = e;
    if (!m || m.t > t) break;
    largar(m); AGORA = Math.max(AGORA, m.t); m.fn(); if (!MODELO) await assentar();
  }
  AGORA = Math.max(AGORA, t);
}
const repetir = (fn, ms) => { const r = {}, vez = () => { r.e = em(ms, vez); fn(); }; r.e = em(ms, vez); return r; };
export const RELOGIO = { setTimeout: (f, ms) => em(ms, f), clearTimeout: largar, setInterval: repetir, clearInterval: (r) => { if (r) largar(r.e); } };

/* ---------- o que se mede ---------- */

export const IDEIAS = new Set(String(arg("ideias", "")).split(",").filter(Boolean));
export const MODELO = IDEIAS.size > 0 || tem("modelo");
const argumento = (n) => (Deno.args.find((a) => a.startsWith("--" + n + "=")) || "").slice(n.length + 3);
export const ROTULO = (IDEIAS.size ? "PROJEÇÃO no modelo, com as ideias [" + [...IDEIAS] + "]: não é o que está implementado" : MODELO ? "MODELO da página, sem ideia nenhuma" : "IMPLEMENTAÇÃO: o site de verdade") +
  " · servidor: " + (argumento("backend") || "o deste projeto") + (MODELO ? "" : " · site: " + (argumento("site") || "o deste projeto"));

let LOG = null, REDE = true;
const CAMPOS = ["http", "leituras", "gravacoes", "outras", "setNumberFormat", "getValues", "batchGet", "celulasLidas", "celulasEscritas", "bytesLidos", "bytesEscritos", "sobe", "desce", "cacheGet", "cachePut", "acertos", "faltas", "travas", "tl", "tg"];
export const semRede = (p) => { if (REDE && !p.semRede) return false; if (LOG) LOG.foraDaRede = (LOG.foraDaRede || 0) + 1; return true; };
/* Um pedido da pessoa `p`, contado. `motivo` é só para o relatório. */
export function pedir(p, corpo, motivo) {
  if (semRede(p)) return { ok: false, erro: "sem_conexao" };
  ambiente.novaExecucao(); const { r, m } = M.rodar(Object.assign({}, corpo, { token: p.token }));
  if (!LOG) return r;
  const por = LOG.por[m.acao] = LOG.por[m.acao] || { n: 0 }, q = LOG.quem[p.mestre ? "mestre" : "jogador"], mo = LOG.motivo[motivo] = LOG.motivo[motivo] || { http: 0, leituras: 0 }, min = Math.floor((AGORA - LOG.t0) / MIN);
  por.n++; for (const k of CAMPOS) { LOG[k] = (LOG[k] || 0) + m[k]; por[k] = (por[k] || 0) + m[k]; }
  LOG.ops = (LOG.ops || 0) + m.ops.length; if (m.acao === "lote") { const x = m.ops.join("+"); LOG.lotes[x] = (LOG.lotes[x] || 0) + 1; }
  q.http++; q.leituras += m.leituras; q.desce += m.desce; mo.http++; mo.leituras += m.leituras;
  LOG.min[min] = (LOG.min[min] || 0) + 1; LOG.minBG[min] = (LOG.minBG[min] || 0) + m.batchGet;
  if (!r.ok) LOG.erros[m.acao + ":" + r.erro] = (LOG.erros[m.acao + ":" + r.erro] || 0) + 1;
  return r;
}
export const novoLog = () => ({ por: {}, lotes: {}, quem: { mestre: { http: 0, leituras: 0, desce: 0 }, jogador: { http: 0, leituras: 0, desce: 0 } }, motivo: {}, min: {}, minBG: {}, erros: {}, t0: AGORA });
export const S = { FALHA: null, get LOG() { return LOG; }, set LOG(v) { LOG = v; }, get REDE() { return REDE; }, set REDE(v) { REDE = v; }, get AGORA() { return AGORA; }, set AGORA(v) { AGORA = v; } };

const mb = (n) => (n / 1048576).toFixed(1) + " MB";
/* As sete contas, sempre separadas. */
export const resumo = (l) => `requisições HTTP ${l.http || 0} (operações ${l.ops || 0}) | leituras da planilha ${l.leituras || 0} | gravações ${l.gravacoes || 0} (+${l.setNumberFormat || 0} de formato) | ao navegador ${mb(l.desce || 0)} (sobe ${mb(l.sobe || 0)}) | da planilha ${mb(l.bytesLidos || 0)} (escrito ${mb(l.bytesEscritos || 0)}) | com a trava: ${l.travas || 0} travas, ${l.tl || 0} leituras, ${l.tg || 0} gravações | serviço avançado ${l.batchGet || 0} chamadas` +
  `\n   cache: ${l.acertos || 0} acertos, ${l.faltas || 0} faltas | outras chamadas à planilha ${l.outras || 0} | mestre ${l.quem.mestre.http}/${l.quem.mestre.leituras}, jogadores ${l.quem.jogador.http}/${l.quem.jogador.leituras}${l.foraDaRede ? " | sem rede " + l.foraDaRede : ""}${Object.keys(l.erros).length ? " | ERROS " + JSON.stringify(l.erros) : ""}`;
export const porAcao = (l) => "ação (vezes/leituras/da planilha/ao navegador): " + Object.entries(l.por).sort((x, y) => y[1].leituras - x[1].leituras).map(([k, v]) => `${k} ${v.n}/${v.leituras}/${mb(v.bytesLidos)}/${mb(v.desce)}`).join("; ") + "\n   lotes: " + (Object.entries(l.lotes).map(([k, n]) => k + " ×" + n).join("; ") || "nenhum");

/* ---------- a mesa ---------- */

let nid = 0; export const oid = (p) => (p || "op") + "-" + String(++nid).padStart(12, "0");
export const bom = (r, o) => { if (!r.ok) throw new Error(o + ": " + JSON.stringify(r).slice(0, 300)); return r; };
export const FOTO = "data:image/webp;base64," + "A".repeat(15000);
export const fichas = await fichasParaMedir();
const copia = (x) => JSON.parse(JSON.stringify(x));

/* `semFotos`: ninguém enviou foto. `criaturas: "mistas"`: a primeira é uma
   criação do mestre com imagem enviada, a segunda veio do catálogo, e só a
   terceira foi escrita na hora (sem isto, as três foram).
   { gente, servico, historico, inflar, sistema }: 20 contas (com ficha, foto e
   outras campanhas), das quais `gente` nesta mesa; histórico, documentos e um
   combate com três criaturas. */
export function montar(o) {
  ambiente.limpar(); ambiente.cache.clear(); M.cache._fora = false; ambiente.servicoAvancado.desligar(); G.setupRama(); G.gerarPepper(); fila = []; REDE = true; S.FALHA = null;
  const gente = [], n = o.gente || 5, sistema = o.sistema || "ordem";
  for (let i = 0; i < 20; i++) { const u = "p" + String(i).padStart(2, "0"); G.criarUsuario(u, "Pessoa " + i, "senha-de-teste"); if (i < 14) { ambiente.novaExecucao(); const r = M.rodar({ acao: "login", usuario: u, senha: "senha-de-teste" }).r; gente.push({ i, token: r.token, id: r.agente.id, mestre: i === 0 }); } }
  const P = gente.slice(0, n), D = P[0], J = P.slice(1);
  const m = bom(pedir(D, { acao: "criar_campanha", dados: { sistema, nome: "Mesa", descricao: "Sintética." } }), "campanha").dados.id;
  if (n > 1) bom(pedir(D, { acao: "salvar_participantes", campanhaId: m, membros: J.map((x) => ({ userId: x.id, papel: "jogador" })) }), "participantes");
  for (let k = 0; k < 2; k++) bom(pedir(gente[k + 1] || D, { acao: "criar_campanha", dados: { sistema: "ordem", nome: "Outra " + k } }), "outra campanha");
  gente.forEach((g, k) => {
    const minha = k > 0 && k < n;
    for (let j = 0; j < 2; j++) {
      const d = copia(sistema === "brutal" && j === 0 ? { nome: "S", tipoFicha: "brutal", brutal: {} } : sistema === "universal" ? fichas.universal : fichas.ordem); d.nome = "Ficha " + k + "." + j; d.campanhaId = null;
      if (o.inflar && j === 0 && minha) { d.anotacoes = d.anotacoes || {}; d.anotacoes.soltas = Array.from({ length: o.inflar }, (_, q) => ({ id: "n" + q, titulo: "N" + q, conteudo: "Registro. ".repeat(1000) })); }
      const id = bom(pedir(g, { acao: "criar_personagem", dados: d }), "ficha").dados.id; if (!o.semFotos) bom(pedir(g, { acao: "salvar_foto", personagemId: id, imagem: FOTO }), "foto");
      if (j === 0 && minha) { bom(pedir(g, { acao: "vincular_personagem", campanhaId: m, personagemId: id }), "vínculo"); g.ficha = id; }
    }
  });
  J.forEach((g) => { const r = bom(pedir(g, { acao: "ler_personagem", personagemId: g.ficha }), "ler"); g.rev = r.rev; g.dados = r.dados; });
  const mesa = { P, D, J, m, gente }, historico = o.historico === undefined ? 200 : o.historico;
  for (let k = 0; k < historico; k++) rolar(mesa, J[k % Math.max(1, n - 1)] || D);
  for (let k = 0; k < 4; k++) bom(pedir(D, { acao: "salvar_documento", campanhaId: m, dados: { nome: "Doc " + k, texto: "x".repeat(1500), visiveis: J.map((x) => x.id) } }), "documento");
  const deOnde = [{}, {}, {}];
  if (o.criaturas === "mistas") {
    mesa.criacao = bom(pedir(D, { acao: "salvar_homebrew", dados: { tipo: "criatura", nome: "Vulto", visibilidade: "privado", dados: { descricao: "Sintética." } } }), "criação").dados.id;
    bom(pedir(D, { acao: "salvar_imagem_criatura", criaturaId: mesa.criacao, imagem: FOTO }), "imagem da criação");
    deOnde[0] = { origemId: mesa.criacao }; deOnde[1] = { origemId: "op.criatura.zumbi-de-sangue" };
  }
  const c = sistema === "brutal" ? {} : bom(pedir(D, { acao: "salvar_combate", campanhaId: m, dados: { nome: "Luta", estado: "ativo", visiveis: J.map((x) => x.id), participantes: J.map((x, k) => ({ id: "p" + k, tipo: "personagem", personagemId: x.ficha, ordem: 20 - k })).concat([0, 1, 2].map((k) => (Object.assign({ id: "c" + k, tipo: "criatura", nome: "Criatura " + k, ordem: 5 + k, snapshot: { descricao: "x".repeat(1200) } }, deOnde[k])))) } }), "combate").dados;
  mesa.combate = { id: c.id, rev: c.rev || 1 };
  if (o.servico) ambiente.servicoAvancado.ligar();
  return mesa;
}

/* As marcas da atualização automática antes de começar: "cheia" (todas no
   cache), "ausente" (campanha parada há mais de 6 h) ou "fora" (o cache nunca
   responde). */
export function deixarMarcas(mesa, como) {
  AGORA += 7 * 3600e3; ambiente.cache.clear();
  if (como === "cheia") G.marcarMesa(mesa.m);
  if (como === "fora") M.cache._fora = true;
}

/* ---------- o que as pessoas fazem ---------- */

export function rolar(mesa, p) { return bom(pedir(p, { acao: "registrar_rolagem", campanhaId: mesa.m, rolagemId: oid("rol"), personagemId: p.ficha || null, tipo: "pericia", nome: "Percepção", dados: { formula: "1d20+3", total: 14, dados: [11], modificador: 3 }, oculta: false }, "rolagem"), "rolar"); }
export function salvar(mesa, p) {
  const vai = () => pedir(p, { acao: "salvar_personagem", personagemId: p.ficha, rev: p.rev, dados: p.dados, operacaoId: oid() }, "salvar ficha");
  p.dados.descricaoSim = "v" + (++nid); let r = vai(); if (r.erro === "conflito") { p.rev = r.rev; r = vai(); }
  p.rev = bom(r, "salvar").rev; return r;
}
export function ajustar(mesa, quem, dono, valor) {
  const r = bom(pedir(quem, { acao: "ajustar_personagem", personagemId: dono.ficha, alvo: "status", itemId: dono.dados.status[0].id, campo: "atual", valor, campanhaId: mesa.m, operacaoId: oid() }, "ajuste no cartão"), "ajustar");
  dono.rev = r.rev; return r;
}
/* Troca ou tira ("") a foto de um personagem. */
export const trocarFoto = (mesa, p, imagem) => bom(pedir(p, { acao: "salvar_foto", personagemId: p.ficha, imagem }, "foto"), "foto");
export const trocarImagemDaCriacao = (mesa, imagem) => bom(pedir(mesa.D, { acao: "salvar_imagem_criatura", criaturaId: mesa.criacao, imagem }, "foto"), "imagem da criação");
export function turno(mesa) {
  const r = bom(pedir(mesa.D, { acao: "atualizar_combate", campanhaId: mesa.m, combateId: mesa.combate.id, rev: mesa.combate.rev, opId: oid("lote"), ops: [{ tipo: "turno", direcao: "proximo" }] }, "mestre no combate"), "turno");
  mesa.combate.rev = r.rev || (r.dados && r.dados.rev) || mesa.combate.rev + 1; return r;
}
/* Abrir a ficha é só os pedidos dela: a tela da ficha não acompanha a campanha em Ordem. */
export function abrirFicha(mesa, p) {
  pedir(p, { acao: "lote", pedidos: [{ acao: "sessao" }, { acao: "ler_personagem", personagemId: p.ficha }, { acao: "ler_foto", personagemId: p.ficha }, { acao: "listar_campanhas" }] }, "abrir página");
  pedir(p, { acao: "ler_viagens", campanhaId: mesa.m }, "abrir página"); pedir(p, { acao: "listar_homebrew", escopo: "todos" }, "abrir página");
}

/* ---------- a página da campanha ---------- */

export const pagCampanha = (mesa, p, aba, canal) => MODELO ? paginaModelo(mesa, p, aba) : paginaDeVerdade(mesa, p, aba, canal);
const ABAS = { personagens: "Personagens", rolagens: "Rolagens", combate: "Combate", documentos: "Documentos" };

/* O canal entre as abas de uma pessoa, neste relógio. */
export const canalDeAbas = () => { const canais = new Set(); return class { constructor() { canais.add(this); } postMessage(x) { const y = JSON.stringify(x); canais.forEach((c) => { if (c !== this) em(1, () => { if (c.onmessage) c.onmessage({ data: JSON.parse(y) }); }); }); } close() { canais.delete(this); } }; };

/* O que campanha/index.html carrega e pede alguma coisa ao servidor. */
const DA_PAGINA = ["criatura-painel", "ordem/companheiro", "ordem/criaturas", "imagens", "aparencia-rolagem", "paginas/ficha-rolagens"];

function paginaDeVerdade(mesa, p, aba, canal) {
  /* S.FALHA(ação, pessoa) → o servidor atende, e a resposta desta parte vira uma falha que passa. */
  const falha = (acao, r) => S.FALHA && S.FALHA(acao, p) ? { ok: false, erro: "servidor_falhou" } : r;
  const conta = (corpo) => { if (semRede(p)) throw new TypeError("Failed to fetch"); const r = pedir(p, corpo, corpo.acao === "sincronizar_campanha" ? "sincronização" : "buscas da página"); return corpo.acao === "lote" && r.ok ? { ...r, dados: { ...r.dados, respostas: corpo.pedidos.map((x, i) => falha(x.acao, r.dados.respostas[i])) } } : falha(corpo.acao, r); };
  conta.id = p.id; let pag = null;
  const visivel = (sim) => { const d = pag.G.document; d.visibilityState = sim ? "visible" : "hidden"; d.dispatchEvent(new Evento("visibilitychange")); };
  return {
    abrir: async () => { pag = await abrirCampanha(conta, mesa.m, { aba: ABAS[aba], canal, comSessao: true, relogio: RELOGIO, modulos: DA_PAGINA, telas: ["ordem/telas/efeitos-janela"] }); },
    clicar: (rotulo) => clicar(pag.botao(rotulo)),
    trocar: (qual) => clicar(pag.casca.querySelectorAll(".r-aba").find((x) => x.textContent === ABAS[qual])),
    esconder: (sim) => visivel(!sim),
    fechar: () => pag.sinc.parar(),
  };
}

/* O modelo: js/sincronia.js e aoMudarNaMesa em poucas linhas. As buscas que o
   site junta num lote, ele junta. Para ensaiar uma ideia, IDEIAS.has("nome");
   agora não há nenhuma. */
const JUNTAVEIS = ["listar_personagens_campanha", "listar_combates", "listar_documentos", "listar_rolagens"];
function paginaModelo(mesa, p, aba) {
  const s = { aba, marcas: null, lista: false, timer: null, falhas: 0, parada: false, escondida: false }, comLista = ["personagens", "combate"];
  const agendar = (f) => { largar(s.timer); if (s.parada || s.escondida) return; const base = comLista.includes(s.aba) ? 8000 : 20000; s.timer = em(Math.round(Math.min(MIN, base * Math.pow(2, f)) * (0.9 + 0.2 * rnd())), s.perguntar); };
  let junta = null; const ler = (acao, mais, motivo) => { const c = Object.assign({ acao, campanhaId: mesa.m }, mais); if (!junta || !JUNTAVEIS.includes(acao)) return pedir(p, c, motivo); junta.push(c); };
  s.lerAba = (motivo) => { if (s.aba === "combate") ler("listar_combates", {}, motivo); if (s.aba === "rolagens") ler("listar_rolagens", { pulo: 0, limite: 25 }, motivo); if (s.aba === "documentos") ler("listar_documentos", {}, motivo); if (s.aba === "diretora") ler("ler_brutal", {}, motivo); };
  s.processar = (r) => {
    if (!r.ok) return agendar(++s.falhas); s.falhas = 0;
    const partes = Object.keys(r.dados.marcas).filter((k) => s.marcas[k] !== r.dados.marcas[k]), mudou = (...x) => x.some((k) => partes.includes(k)), motivo = "releitura por mudança"; s.marcas = r.dados.marcas;
    if (mudou("membros", "campanha")) ler("ler_campanha", {}, motivo);
    const mesaMudou = mudou("personagens", "membros") && s.lista; junta = [];
    if (mesaMudou) ler("listar_personagens_campanha", {}, motivo);
    if (s.aba === "combate" && (mesaMudou || mudou("combates"))) s.lerAba(motivo);
    if (s.aba === "documentos" && mudou("documentos")) s.lerAba(motivo);
    if (mudou("rolagens")) { if (s.aba === "rolagens") s.lerAba(motivo); else ler("listar_rolagens", { pulo: 0, limite: 10 }, motivo); }
    const j = junta; junta = null; if (j.length) pedir(p, j.length > 1 ? { acao: "lote", pedidos: j } : j[0], motivo);
    if (s.aba === "diretora" && (mesaMudou || mudou("brutal"))) s.lerAba(motivo);
    agendar(0);
  };
  s.perguntar = () => { if (s.parada || s.escondida) return; const r = ler("sincronizar_campanha", {}, "sincronização"); s.processar(r); if (s.outra) s.outra(r); };
  s.receber = (r) => { if (!s.parada && !s.escondida) s.processar(r); };
  const abrirAba = () => { if (comLista.includes(s.aba) && !s.lista) { ler("listar_personagens_campanha", {}, "abrir aba"); s.lista = true; } s.lerAba("abrir aba"); };
  s.trocar = (qual) => { s.aba = qual; abrirAba(); largar(s.timer); s.timer = em(1, s.perguntar); };
  s.esconder = (v) => { s.escondida = v; largar(s.timer); if (!v) s.timer = em(300, s.perguntar); };
  s.abrir = () => { const r = pedir(p, { acao: "lote", pedidos: [{ acao: "sessao" }, { acao: "ler_campanha", campanhaId: mesa.m }, { acao: "ler_capa_campanha", campanhaId: mesa.m }] }, "abrir página"); s.marcas = r.dados.respostas[1].dados.marcas; abrirAba(); agendar(0); };
  s.fechar = () => { s.parada = true; largar(s.timer); };
  return s;
}

/* A ficha dos sistemas que acompanham a mesa (BRUTAL, Ordem 2, Hora de Aventura): só no modelo. */
export function fichaQueAcompanha(mesa, p, parte, acao) {
  const s = { marcas: {}, timer: null }, ler = () => pedir(p, { acao, campanhaId: mesa.m }, "ficha acompanha a mesa"), daqui = () => { largar(s.timer); s.timer = em(Math.round(8000 * (0.9 + 0.2 * rnd())), s.perguntar); };
  s.receber = (r) => { if (!r.ok) return; const d = Object.keys(r.dados.marcas).filter((k) => s.marcas[k] !== r.dados.marcas[k]); s.marcas = r.dados.marcas; if (d.includes(parte) || d.includes("personagens")) ler(); daqui(); };
  s.perguntar = () => { const r = pedir(p, { acao: "sincronizar_campanha", campanhaId: mesa.m }, "sincronização"); s.receber(r); if (s.outra) s.outra(r); };
  s.abrir = () => { ler(); daqui(); }; s.fechar = () => largar(s.timer); return s;
}
