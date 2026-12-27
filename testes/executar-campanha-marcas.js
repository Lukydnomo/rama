/* =====================================================================
   R.A.M.A. — testes: as marcas da mesa que o cache perdeu
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-campanha-marcas.js
       deno run --allow-read testes/executar-campanha-marcas.js --servico-avancado

   Nenhuma marca dura mais de seis horas no cache: a campanha que ficou parada
   começa sem elas. Quem é da mesa cria as que faltam ao perguntar o que mudou,
   e as páginas deixam de buscar tudo de novo a cada minuto. O que se confere:
   nenhuma mudança se perde por causa disso, com outra pessoa gravando ou
   perguntando no meio, e um cache que não guarda nada continua funcionando.
   Quem grava uma marca põe sempre um valor inédito: nunca um que leu antes. (A
   página diante disso: executar-campanha-lote.js --parte=manutencao.)
   Relógio simulado; dados sintéticos.
   ===================================================================== */

import { A, ambiente, B, C, COM_SERVICO, entrar, escrever, fotografar, linhasDe, restaurar, t } from "./biblioteca-cenario.js";
import { bom, conta, novaFicha, novaMesa, rolar, semExecucao } from "./campanha-cenario.js";
import { abrirCampanha } from "./campanha-pagina.js";

const G = globalThis, PARTES = G.PARTES_DA_MESA, MIN = 60000, H = 60 * MIN;
const real = Date.now.bind(Date); let adiante = 0; Date.now = () => real() + adiante;
const andar = (ms) => { adiante += ms; semExecucao(); };
const caso = async (nome, fn) => { restaurar(PRONTA); adiante = 0; semExecucao(); try { await fn(); } catch (e) { t.ok(nome + ": terminou", false, String(e && e.stack || e).slice(0, 300)); } finally { G.CacheService = SERVICO; ambiente.removerGanchos(); } };

const m = novaMesa(A, "Farol", { sistema: "universal" });
bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
const fichaDoB = novaFicha(B, "Sintética", m); rolar(A, m);
const publica = novaMesa(C, "Aberta", { visibilidade: "publico" });
const SERVICO = G.CacheService; ambiente.cache.clear(); const PRONTA = fotografar();

const perguntar = (F, id) => F({ acao: "sincronizar_campanha", campanhaId: id || m });
const marcas = (F) => bom(perguntar(F), "sincronizar").dados.marcas;
const mudaram = (a, b) => Object.keys(Object.assign({}, a, b)).filter((k) => a[k] !== b[k]).sort();
const reais = (x) => Object.values(x).every((v) => /^[tL]/.test(v)), deReserva = (x) => !("limpeza" in x) && Object.values(x).every((v) => /^r\d+$/.test(v));
/* `limpeza` não tem marca de reserva (A LIMPEZA DO HISTÓRICO, em Campanhas.gs). */
const noCache = (id) => [...ambiente.cache.keys()].filter((k) => k.startsWith("rama.mesa." + id));
/* O serviço de cache com alguma coisa trocada. */
const cacheCom = (troca) => { const c = SERVICO.getScriptCache(); G.CacheService = { getScriptCache: () => Object.assign({}, c, troca(c)) }; };
/* `fn` roda como outra execução. */
const outra = (fn) => { const e = G._EXEC; G._EXEC = null; try { return fn(); } finally { G._EXEC = e; } };

t.grupo("A campanha que ficou parada");
await caso("vazia", async () => {
  t.ok("ao abrir, ler_campanha não cria marca nenhuma", deReserva(bom(A({ acao: "ler_campanha", campanhaId: m })).dados.marcas) && !noCache(m).length);
  const a = marcas(A); t.ok("a primeira pergunta cria as " + PARTES.length, reais(a) && Object.keys(a).length === PARTES.length);
  const b = marcas(B); t.igual("a segunda pessoa recebe as mesmas", mudaram(a, b), []);
  let igual = true; for (let i = 0; i < 40; i++) { andar(MIN); if (mudaram(a, marcas(i % 2 ? A : B)).length) igual = false; }
  t.ok("40 minutos sem ninguém mexer: nada muda", igual);
  /* Passa dos prazos de sessão e papel (2 e 5 min) antes de contar. */
  andar(10 * MIN); marcas(B); ambiente.contador.zerar(); andar(MIN); marcas(B); t.igual("e, passado mais um minuto, a pergunta não lê a planilha", ambiente.contador.getValues + ambiente.contador.batchGet, 0);
});
await caso("uma sessão longa", async () => {
  const a = marcas(A); let vistas = a, trocas = [];
  for (let i = 0; i < 20; i++) { andar(H / 2); const x = marcas(B); trocas = trocas.concat(mudaram(vistas, x)); vistas = x; }
  t.igual("dez horas de mesa aberta: cada marca vence uma vez, e é criada de novo uma vez", trocas.sort(), PARTES.slice().sort());
  andar(7 * H); const z = marcas(A); t.igual("sete horas sem ninguém: todas são criadas de novo, uma vez", [mudaram(a, z).length, mudaram(z, marcas(B))], [PARTES.length, []]);
});
await caso("só rolagens", async () => {
  /* Cada gravação adia a renovação de todas: as que ninguém grava vencem. */
  marcas(A); let vistas = marcas(B), relidas = 0; for (let i = 0; i < 24; i++) { andar(H / 2); bom(rolar(A, m)); const x = marcas(B); relidas += mudaram(vistas, x).filter((p) => p !== "rolagens").length; vistas = x; }
  t.ok("doze horas só de rolagens: as outras partes são relidas no máximo uma vez a cada seis horas", reais(vistas) && relidas <= 2 * (PARTES.length - 1), relidas);
});

t.grupo("O cache perde só uma parte");
await caso("uma perdida", async () => {
  const a = marcas(A); andar(MIN);
  ambiente.cache.delete(G.chaveDaMarca(m, "documentos")); const b = marcas(B);
  t.igual("só ela muda", mudaram(a, b), ["documentos"]); t.igual("e continua com o valor novo", mudaram(b, marcas(A)), []);
});
await caso("a pergunta não regrava o que leu", async () => {
  const gravadas = []; marcas(A); cacheCom((c) => ({ putAll: (x, s) => { gravadas.push(...Object.keys(x).filter((k) => k.startsWith("rama.mesa."))); return c.putAll(x, s); }, put: (k, v, s) => { if (k.startsWith("rama.mesa.")) gravadas.push(k); return c.put(k, v, s); } }));
  for (let i = 0; i < 11; i++) { andar(H / 2); marcas(i % 2 ? A : B); } t.igual("cinco horas e meia de perguntas: nenhuma marca é gravada", gravadas, []);
  andar(H); const antes = [...ambiente.cache.values()]; const z = marcas(A); t.ok("  vencidas, só entram valores que ninguém viu", gravadas.length === PARTES.length && Object.values(z).every((v) => !antes.includes(v)));
});

t.grupo("Outra pessoa no meio");
await caso("gravação antes e depois de criar", async () => {
  for (const [onde, prender] of [
    ["entre procurar e criar", (c, fn) => ({ putAll: (x, s) => { fn(); return c.putAll(x, s); } })],
    ["entre criar e conferir", (c, fn) => ({ putAll: (x, s) => { const r = c.putAll(x, s); fn(); return r; } })],
  ]) {
    restaurar(PRONTA); semExecucao(); const antes = bom(B({ acao: "ler_campanha", campanhaId: m })).dados.marcas; let vez = 0;
    cacheCom((c) => prender(c, () => { if (vez++) return; G.CacheService = SERVICO; outra(() => bom(rolar(B, m))); }));
    const a = marcas(A); G.CacheService = SERVICO; semExecucao();
    t.ok("uma rolagem " + onde + ": quem perguntou busca depois, e ela já está lá", vez > 0 && mudaram(antes, a).includes("rolagens") && bom(A({ acao: "listar_rolagens", campanhaId: m, limite: 10 })).dados.rolagens.length === 2);
    const b = marcas(B); t.ok("  quem estava com a página aberta também vê a parte mudar", mudaram(antes, b).includes("rolagens")); t.igual("  e as duas pessoas param nas mesmas marcas", [marcas(A), marcas(C)], [b, b]);
    bom(rolar(B, m)); const v = marcas(A); bom(rolar(B, m)); t.igual("  a rolagem seguinte muda só rolagens", mudaram(v, marcas(A)), ["rolagens"]);
  }
});
await caso("duas pessoas criando", async () => {
  let vez = 0, b; cacheCom((c) => ({ putAll: (x, s) => { if (!vez++) { G.CacheService = SERVICO; b = outra(() => marcas(B)); } return c.putAll(x, s); } }));
  const a = marcas(A); G.CacheService = SERVICO; semExecucao();
  t.ok("as duas criam ao mesmo tempo: valem as marcas de uma delas", reais(a) && reais(b) && mudaram(a, b).length === PARTES.length);
  t.igual("na pergunta seguinte, todas têm as mesmas", [A, B, C].map((F) => mudaram(a, marcas(F))), [[], [], []]);
});

t.grupo("O cache não ajuda");
await caso("não guarda", async () => {
  cacheCom(() => ({ get: () => null, getAll: () => ({}), put() {}, putAll() {} }));
  /* Dentro do mesmo minuto o valor é um só: a página não relê a cada pergunta. */
  adiante += MIN - (Date.now() % MIN); const a = marcas(A); semExecucao(); const b = marcas(A);
  t.ok("não guarda o que recebe: fica a marca de reserva", deReserva(a)); t.igual("  a mesma dentro do minuto", b, a);
  andar(MIN); t.igual("  e outra no minuto seguinte", mudaram(a, marcas(A)).length, PARTES.length - 1);
});
await caso("não se deixa ler", async () => {
  const a = marcas(A), antes = JSON.stringify([...ambiente.cache].filter(([k]) => k.startsWith("rama.mesa."))); let gravou = 0;
  cacheCom((c) => ({ getAll: () => { throw new Error("cache fora do ar"); }, putAll: (x, s) => { gravou++; return c.putAll(x, s); } }));
  t.ok("a leitura falha: reserva, e nenhuma marca boa é trocada", deReserva(marcas(A)) && !gravou && JSON.stringify([...ambiente.cache].filter(([k]) => k.startsWith("rama.mesa."))) === antes);
  G.CacheService = SERVICO; semExecucao(); t.igual("  quando volta, são as de antes", mudaram(a, marcas(A)), []);
});
await caso("não aceita gravar", async () => {
  cacheCom(() => ({ putAll: () => { throw new Error("cache cheio"); } })); t.ok("a gravação falha: reserva, e a pergunta responde", deReserva(marcas(A)));
});

await caso("recusa a gravação de uma mudança", async () => {
  const a = marcas(A); cacheCom(() => ({ putAll: () => { throw new Error("cache cheio"); } })); bom(rolar(B, m)); G.CacheService = SERVICO; semExecucao();
  t.igual("a marca que não entrou não deixa a antiga no lugar: a pergunta seguinte traz outra, só nessa parte", mudaram(a, marcas(A)), ["limpeza", "rolagens"]);
});

t.grupo("Quem pode criar");
await caso("de fora", async () => {
  const D = (() => { G.criarUsuario("dora", "Dora", "senha-de-teste"); return entrar("dora"); })();
  t.igual("quem não é da campanha é recusado", perguntar(D).erro, "nao_encontrado"); t.igual("  e não deixa marca no cache", noCache(m).length, 0);
  t.igual("um id que não existe também não", [perguntar(A, "nao-existe").erro, noCache("nao-existe").length], ["nao_encontrado", 0]);
  const e = bom(perguntar(A, publica)).dados; t.igual("quem só assiste a uma campanha pública cria só as duas que recebe", [e.papel, reais(e.marcas), Object.keys(e.marcas).sort(), noCache(publica).length], ["espectador", true, ["campanha", "membros"], 2]);
});
await caso("saiu da mesa", async () => {
  marcas(B); marcas(B); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); semExecucao();
  t.igual("quem sai da mesa deixa de receber as marcas na pergunta seguinte", perguntar(B).erro, "nao_encontrado");
});

t.grupo("A página da campanha, de verdade");
await caso("página", async () => {
  const p = await abrirCampanha(A, m, { aba: "Personagens" }), pedidos = () => ["ler_campanha", "listar_personagens_campanha", "listar_rolagens"].map((a) => p.enviados(a).length), chegaram = [];
  p.G.RAMARolagens = { exibir: (_r, o) => chegaram.push(o.nome) }; /* o cartão de dados não entra neste DOM */
  const abriu = pedidos(); await p.sincronizar(); const depois = pedidos();
  t.igual("sem marca nenhuma no começo, a primeira pergunta relê cada parte uma vez", depois.map((n, i) => n - abriu[i]), [1, 1, 1]);
  for (let i = 0; i < 10; i++) { andar(MIN); await p.sincronizar(); }
  t.igual("  e, nos dez minutos seguintes, mais nada", pedidos(), depois);
  andar(MIN); bom(rolar(B, m)); await p.sincronizar(); t.igual("a rolagem de outra pessoa chega uma vez, e só o histórico é buscado", [pedidos().map((n, i) => n - depois[i]), chegaram], [[0, 0, 1], ["Rolagem"]]);
  const antes = pedidos(); bom(A({ acao: "salvar_campanha", campanhaId: m, dados: { nome: "Farol Novo" } })); await p.sincronizar();
  t.ok("o nome trocado noutra tela aparece", pedidos()[0] === antes[0] + 1 && /Farol Novo/.test(p.texto()));
});

if (COM_SERVICO) escrever("\n(com o serviço avançado do Sheets)");
t.fim();
