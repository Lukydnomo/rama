/* =====================================================================
   R.A.M.A. — testes: quanto espaço a organização de Personagens ocupa
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-organizacao-crescimento.js

   10, 50, 100 e 250 contas sintéticas, 65 movimentos EFETIVOS em cada (a
   marca final da conta é conferida), e uma operação grande interrompida em
   1 de cada 5. Mede, em separado, tudo o que a organização acrescenta:
     · as linhas de ORGANIZACAO_CONTAS, depois de tudo concluído;
     · `movimento` e `movidoPor` em PERSONAGENS_ORGANIZACAO e em PASTAS;
     · o temporário das operações interrompidas;
     · a soma, no pico e depois; e as propriedades do script.
   A tabela de docs/ENTREGA.md sai daqui.
   ===================================================================== */

import { instalarAmbiente } from "./apps-script-simulado.js";

const escrever = console.log.bind(console), ambiente = instalarAmbiente(globalThis);
console.warn = console.error = () => {};
for (const c of ["Dados", "Codigo", "Campanhas", "Sistemas", "Ordem", "Universal", "Feedback", "Oblivio", "Vampiro", "Goblins", "Brutal", "HoraDeAventura", "Tormenta20Dados", "Tormenta20", "Ordem2", "HomebrewPacotes", "HomebrewBiblioteca", "Admin"]) (0, eval)(await Deno.readTextFile(new URL("../backend/" + c + ".gs", import.meta.url)));

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0, nOp = 0;
const t = {
  linha: escrever, grupo(x) { escrever(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; escrever(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; escrever(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
};
const op = () => "op-cresc-" + String(++nOp).padStart(6, "0");
const folha = (n) => ambiente.planilha.getSheetByName(n), linhasDe = (n) => folha(n).linhas.slice(1);
const outraExecucao = () => { ambiente.removerGanchos(); return ambiente.novaExecucao(); };
function preparar() { ambiente.limpar(); globalThis.setupRama(); outraExecucao(); ambiente.cache.clear(); }
preparar();
const COL = folha("ORGANIZACAO_CONTAS").linhas[0], ic = (c) => COL.indexOf(c);

t.grupo("Crescimento · 10, 50, 100 e 250 contas, 65 movimentos cada, 1 em cada 5 com uma operação grande interrompida");
/* Só as linhas de que a organização precisa; nenhuma ficha inteira. Os ids
   têm os 36 caracteres dos de verdade. Mede-se o CONTEÚDO das células que esta
   rodada acrescentou: tudo é ASCII, então 1 caractere = 1 byte (conferido). O
   que o Google ocupa por dentro, por célula, não é documentado. */
const COLS = Object.fromEntries(["PERSONAGENS", "PASTAS", "PERSONAGENS_ORGANIZACAO"].map((n) => [n, folha(n).linhas[0]]));
const linhaCom = (aba, v) => COLS[aba].map((c) => v[c] === undefined ? "" : v[c]);
const emBytes = (s) => new TextEncoder().encode(s).length, id36 = (s) => s.padEnd(36, "0");
const bytesDasProps = () => [...ambiente.propriedades].reduce((n, [k, v]) => n + emBytes(k + v), 0);
const sinteticas = (aba) => linhasDe(aba).filter((l) => String(l[1]).startsWith("conta-sintetica"));
const contasNovas = () => sinteticas("ORGANIZACAO_CONTAS");
/* O que cada estrutura guarda agora, em caracteres. */
function medir() {
  const texto = (linhas, colunas) => linhas.map((l) => colunas.map((c) => l[c] === undefined ? "" : String(l[c])).join("")).join(""), doItem = (aba) => texto(sinteticas(aba), ["movimento", "movidoPor"].map((c) => COLS[aba].indexOf(c)));
  const conta = texto(contasNovas(), COL.map((_, i) => i)), personagens = doItem("PERSONAGENS_ORGANIZACAO"), pastas = doItem("PASTAS"), tudo = conta + personagens + pastas;
  return { conta: conta.length, personagens: personagens.length, pastas: pastas.length, total: tudo.length, ascii: emBytes(tudo) === tudo.length };
}
const MOVIMENTOS = 65;
/* Os mesmos 65 movimentos: todos num personagem, ou divididos entre a pasta e
   quatro personagens — o que enche a memória de mais linhas. */
for (const [modo, espalhados] of [["num personagem só", false], ["divididos entre a pasta e 4 personagens", true]]) for (const n of [10, 50, 100, 250]) {
  preparar(); const props = bytesDasProps();
  const contas = Array.from({ length: n }, (_, i) => ({ id: id36("conta-sintetica-" + String(i).padStart(4, "0") + "-") }));
  const agir = (u, pedido) => { ambiente.novaExecucao(); globalThis.reiniciarExecucao(); try { return globalThis.acaoOrganizarPersonagens({ pedido, operacaoId: op() }, u); } catch (e) { return { ok: false, erro: e.recusa || "servidor_falhou" }; } };
  const marcaDe = (u) => sinteticas("PERSONAGENS_ORGANIZACAO").concat(sinteticas("PASTAS")).filter((l) => l[1] === u.id).reduce((m, l) => Math.max(m, Number(l[l.length - 2]) || 0), 0);
  const ruins = []; let interrompidas = 0;
  contas.forEach((u, i) => {
    u.quantos = i % 5 === 0 ? 64 : 5; u.pasta = id36(`pasta-${String(i).padStart(4, "0")}-`); u.p = Array.from({ length: u.quantos }, (_, k) => id36(`pers-${String(i).padStart(4, "0")}-${k}-`));
    const por = (de, ate) => u.p.slice(de, ate).forEach((pid, x) => {
      const k = de + x;
      folha("PERSONAGENS").linhas.push(linhaCom("PERSONAGENS", { id: pid, ownerId: u.id, nome: "P" + k, criadoEm: "2026-01-01T00:00:00.000Z", atualizadoEm: "2026-01-01T00:00:00.000Z" }));
      folha("PERSONAGENS_ORGANIZACAO").linhas.push(linhaCom("PERSONAGENS_ORGANIZACAO", { personagemId: pid, ownerId: u.id, sistema: "universal", pastaId: k < 4 ? "" : u.pasta, posicao: 65536 * (k + 2) }));
    });
    folha("PASTAS").linhas.push(linhaCom("PASTAS", { id: u.pasta, ownerId: u.id, nome: "Grupo", criadoEm: "2026-01-01T00:00:00.000Z", posicao: 65536 }));
    por(0, 5);
    /* Cada um leva o item para a outra ponta da tela inicial: sempre muda. */
    const itens = espalhados ? ["p:" + u.pasta].concat(u.p.slice(0, 4).map((x) => "c:" + x)) : ["c:" + u.p[0]];
    for (let k = 0; k < MOVIMENTOS; k++) { const r = agir(u, { tipo: "mover", item: itens[k % itens.length], de: null, para: null, antes: null, depois: null, lugar: espalhados || k % 2 === 0 ? "fim" : "inicio" }); if (!r.ok) ruins.push(r.erro); }
    if (marcaDe(u) !== MOVIMENTOS) ruins.push(`${u.id}: ${marcaDe(u)} movimentos efetivos`);
    /* Os que só enchem a pasta entram depois: mudam nada na medição, e a
       aba simulada fica menor durante os movimentos. */
    u.encher = () => por(5, u.quantos);
  });
  contas.forEach((u) => u.encher());
  const movidos = medir();
  contas.forEach((u, i) => { if (i % 5) return; ambiente.matarEm({ aba: "PASTAS", metodo: "deleteRow" }); agir(u, { tipo: "excluir_pasta", pastaId: u.pasta }); outraExecucao(); interrompidas++; });
  const pico = medir(), pendentes = contasNovas().filter((l) => l[ic("operacao")]).length, propsNoPico = bytesDasProps();
  /* Meses depois: cada uma volta e termina o que era dela. */
  ambiente.cache.clear();
  contas.forEach((u, i) => { if (i % 5) return; const r = agir(u, { tipo: "conferir" }); if (!r.ok || r.dados.organizacao.pastas.length) ruins.push("pendente " + u.id); });
  const fim = medir(), idx = sinteticas("PERSONAGENS_ORGANIZACAO");
  t.linha(`  ${n} contas, ${contas.length * MOVIMENTOS} movimentos ${modo} (${idx.length} personagens, ${n} pastas):`);
  t.linha(`       permanente: contas ${fim.conta} · personagens ${movidos.personagens} · pastas ${movidos.pastas} · soma ${fim.conta + movidos.personagens + movidos.pastas} | temporário ${pico.conta - fim.conta} | total no pico ${pico.total} e depois ${fim.total} | propriedades ${propsNoPico - props}`);
  t.ok(`${n} contas: ${MOVIMENTOS} movimentos efetivos em cada, ${interrompidas} interrompidas e concluídas, nada nas propriedades, caracteres = bytes`,
    !ruins.length && movidos.conta === 0 && pendentes === interrompidas && propsNoPico === props && bytesDasProps() === props && [movidos, pico, fim].every((m) => m.ascii) && contasNovas().length === interrompidas && idx.length === contas.reduce((m, u) => m + u.quantos, 0) && new Set(idx.map((l) => l[0])).size === idx.length && contasNovas().every((l) => l.slice(ic("operacao")).join("") === "") && fim.personagens === movidos.personagens,
    JSON.stringify([ruins.slice(0, 3), movidos, pico, fim, pendentes]));
}

escrever(`\n${FORTE}${passaram + falharam} verificações${FIM} · ${VERDE}${passaram} ok${FIM} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIM}`);
Deno.exit(falharam ? 1 : 0);
