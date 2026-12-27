/* =====================================================================
   R.A.M.A. — a ficha acompanha a mesa da campanha (BRUTAL, Ordem 2 e
   Hora de Aventura)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-sincronia-fichas.js

   Usa a sincronia de verdade (js/sincronia.js) e a leitura de verdade de
   cada sistema; só o servidor e o relógio são simulados. Dados
   sintéticos.
   ===================================================================== */

import { instalar } from "./dom-minimo.js";

instalar(globalThis);
for (const c of ["js/config.js", "js/util.js", "js/sincronia.js", "js/brutal/telas/brutal-comum.js", "js/ordem2/telas/o2-comum.js", "js/hda/telas/hda-comum.js"]) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error(`Falhou ao carregar ${c}: ${e.message}`); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
function igual(n, a, b) {
  const x = JSON.stringify(a), y = JSON.stringify(b);
  if (x === y) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}  ${CINZA}obtido ${x}, esperado ${y}${FIM}`); }
}
globalThis.RAMAUI = { aviso() {}, avisoAtencao() {}, avisoErro() {}, avisoDeFalha() {}, avisoOk() {} };

/* O relógio não anda sozinho: cada caso pergunta quando quer. */
let sinc = null, adiante = 0; const real = Date.now.bind(Date); Date.now = () => real() + adiante;
const depois = async (ms) => { adiante += ms || 8000; await sinc.perguntar(); };
const criar = RAMASincronia.criar;
RAMASincronia.criar = (o) => (sinc = criar(Object.assign({ relogio: { definir: () => 1, limpar() {} } }, o)));

const SISTEMAS = [
  { nome: "BRUTAL", parte: "brutal", jogo: () => RAMABrutalThriller, ler: "lerBrutal", operar: "brutalOperar" },
  { nome: "Ordem 2", parte: "ordem2", jogo: () => RAMAOrdem2Jogo, ler: "lerOrdem2", operar: "ordem2Operar" },
  { nome: "Hora de Aventura", parte: "hda", jogo: () => RAMAHdAJogo, ler: "lerHda", operar: "hdaOperar" },
];
for (const s of SISTEMAS) {
  console.log(`\n${FORTE}${s.nome}${FIM}`);
  let caso = 0;
  /* Um servidor com uma mesa (cena) e as marcas dela. */
  const preparar = async () => {
    const srv = { cena: 1, leituras: 0, falha: "", espera: null };
    globalThis.RAMAApi = {
      comoPedido: (x) => JSON.stringify(x),
      [s.ler]: async () => { srv.leituras++; if (srv.falha) return { ok: false, erro: srv.falha }; return { ok: true, dados: { rev: srv.cena, estado: { cena: srv.cena }, mestre: true, pode: [] } }; },
      [s.operar]: () => new Promise((r) => { srv.responder = r; }),
      sincronizarCampanha: async () => srv.falha === "sem_permissao" ? { ok: false, erro: srv.falha } : ({ ok: true, dados: { marcas: { campanha: "a", membros: "b", personagens: srv.ficha || "c", [s.parte]: "m" + srv.cena } } }),
    };
    const ctx = { ficha: { nome: "Teste", campanhaId: s.parte + "-" + (++caso) }, personagemId: "f1", podeEditar: () => true, desenhos: 0, atualizar() { ctx.desenhos++; }, alterou() {} };
    s.jogo().parar();
    await s.jogo().carregar(ctx, true);
    return { srv, ctx, cena: () => { const d = s.jogo().dados(ctx); return d ? d.estado.cena : null; } };
  };

  { /* 1. a mudança entre abrir a ficha e a primeira pergunta */
    const m = await preparar();
    m.srv.cena = 2;
    await sinc.perguntar();
    igual("mudou antes da primeira pergunta: a ficha já mostra", m.cena(), 2);
    m.srv.cena = 3; await sinc.perguntar();
    igual("mudou depois: continua acompanhando", m.cena(), 3);
    const antes = m.srv.leituras; await sinc.perguntar();
    igual("sem mudança, não lê de novo", m.srv.leituras, antes);
  }
  { /* 2. a releitura igual não mexe na tela */
    const m = await preparar(), antes = m.ctx.desenhos;
    await sinc.perguntar();
    igual("a primeira pergunta, sem mudança, não redesenha a tela", m.ctx.desenhos, antes);
  }
  { /* 3. a releitura que falha */
    const m = await preparar();
    m.srv.cena = 2; m.srv.falha = "sem_conexao";
    await sinc.perguntar();
    igual("a releitura falhou por conexão: a mesa que estava aberta fica", [s.jogo().modo(m.ctx), m.cena()], ["campanha", 1]);
    const eram = m.srv.leituras; for (let i = 0; i < 30; i++) await depois();
    igual("…falhando por 4 minutos, as tentativas se espaçam", m.srv.leituras - eram <= 7 && m.srv.leituras - eram >= 4, true);
    m.srv.falha = ""; await depois(60000);
    igual("…e a pergunta seguinte tenta de novo", m.cena(), 2);
    m.srv.cena = 3; m.srv.falha = "sem_permissao"; await sinc.perguntar();
    igual("tirada da campanha: a mesa sai da tela", s.jogo().modo(m.ctx) === "campanha", false);
    m.srv.falha = ""; await s.jogo().carregar(m.ctx, true); m.srv.cena = 4; await sinc.perguntar();
    igual("…e, se voltar a ter acesso, a ficha volta a acompanhar", m.cena(), 4);
  }
  { /* 4. a mudança que chega durante uma ação */
    const m = await preparar();
    await sinc.perguntar();
    const acao = s.jogo().operar(m.ctx, { tipo: "teste", quem: "f1" }, { silencioso: true });
    for (let i = 0; i < 5; i++) await null;
    m.srv.cena = 2; await sinc.perguntar();
    m.srv.responder({ ok: false, erro: "recusado", motivo: "" }); await acao;
    await sinc.perguntar();
    igual("mudou durante uma ação recusada: aparece na pergunta seguinte", m.cena(), 2);
  }
  { /* 5. a mudança que outra aba traz com uma leitura no ar */
    const m = await preparar(); await sinc.perguntar();
    const ler = RAMAApi[s.ler]; let soltar; RAMAApi[s.ler] = async () => { const r = await ler(); await new Promise((ok) => { soltar = ok; }); return r; };
    m.srv.cena = 2; const ida = sinc.perguntar(); for (let i = 0; i < 9; i++) await null; RAMAApi[s.ler] = ler;
    m.srv.cena = 3; const outra = sinc.perguntar(); for (let i = 0; i < 9; i++) await null; soltar(); await ida; await outra;
    igual("mudou de novo com a leitura da primeira no ar: a ficha fica com a última", m.cena(), 3);
    const n = m.srv.leituras; for (let i = 0; i < 5; i++) await depois(); igual("…e para de ler", m.srv.leituras, n);
  }
  if (s.parte !== "brutal") { /* 6. a própria ficha, sendo editada quando muda em outro lugar */
    const m = await preparar(); await sinc.perguntar(); let r = { ok: false, ocupada: true, motivo: "editando" }, vezes = 0; globalThis.RAMAFichaPainel = { recarregarSeLivre: async () => { vezes++; return r; } };
    m.srv.ficha = "nova"; await depois(); const lidas = m.srv.leituras; await depois(); r = { ok: true }; await depois(); const n = vezes; for (let i = 0; i < 4; i++) await depois();
    igual("a ficha em edição se atualiza quando fica livre, sem reler a mesa", [n, vezes, m.srv.leituras], [3, 3, lidas]);
    delete globalThis.RAMAFichaPainel;
  }
  s.jogo().parar();
}
console.log(`\n${FORTE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) Deno.exit(1);
