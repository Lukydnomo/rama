/* =====================================================================
   R.A.M.A. — testes: progressão personalizada da ficha Universal
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-progressao.js

   Dois eixos com valores e históricos próprios; requisitos combinados;
   XP que atravessa várias etapas; compra cobrada uma vez (reenvio,
   recarga, duas abas); etapa só texto e etapa híbrida; modelo aplicado
   numa ficha já evoluída sem duplicar; modelo duplicado começando do
   estado inicial; renomear, reordenar e exportar/importar sem perder
   referências; prévia que não concede, não gasta e não sorteia.
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const ARQ = ["js/config.js", "js/util.js", "js/sistemas.js", "js/dados.js", "js/habilidades.js", "js/criaturas.js",
  "js/testes-universais.js", "js/progressao.js", "js/ficha.js", "js/validacao.js", "js/sync.js", "js/exportar/motor.js", "js/exportar/modelo-universal.js"];
for (const c of ARQ) {
  try { (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url))); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const { RAMAFicha: F, RAMADados: D, RAMATestes: T, RAMAValidacao: V, RAMASync: S, RAMAProgressao: P } = globalThis;
const copia = (x) => JSON.parse(JSON.stringify(x));
const norm = (f) => F.normalizarFicha(copia(f));
function com(dados, fn) {
  const fila = dados.slice();
  D.usarSorteio(() => { if (!fila.length) throw new Error("sorteou dado demais"); return fila.shift(); });
  try { const r = fn(); if (fila.length) throw new Error("sobraram dados: " + fila); return r; } finally { D.restaurarSorteio(); }
}
const semSorteio = (fn) => com([], fn);
const CTX = { autor: "Mestra Sintética", em: "2026-12-11T12:00:00.000Z" };

/* Uma ficha universal sintética. */
function ficha(extra) {
  return norm(Object.assign({
    schemaVersion: 41, tipoFicha: "universal", nome: "Agente Sintético",
    atributos: [{ id: "at-for", nome: "Força", sigla: "FOR", valor: 2, dado: "1d20" }, { id: "at-vig", nome: "Vigor", sigla: "VIG", valor: 1, dado: "1d20" }],
    status: [{ id: "st-vida", nome: "Vida", atual: 20, maximo: 20 }, { id: "st-energia", nome: "Energia", atual: 8, maximo: 20 }],
    pericias: [{ id: "p-luta", nome: "Luta", atributoId: "at-for", bonus: 2 }],
    camposCustomizados: [{ id: "c-marca", natureza: "marcador", nome: "Marcado", marcado: false }],
    modulos: { progressao: true },
  }, extra || {}));
}

/* Exemplo 1: Nível e Exposição, eixos independentes. */
function modeloNex() {
  return {
    id: "mod-nex", nome: "Nível e Exposição", descricao: "Dois eixos.\n\nCada um anda sozinho.",
    contadores: [{ id: "ct-xp", nome: "Experiência", sigla: "XP", inicial: 0, modo: "acumulado" }, { id: "ct-pts", nome: "Pontos", sigla: "PTS", inicial: 8, modo: "saldo" }],
    eixos: [
      { id: "ex-niv", nome: "Nível", sigla: "NIV", inicial: 1, passo: 1, maximo: 10, avanco: { manual: true, contadorId: "ct-xp", limiarInicial: 100, limiarPasso: 100 },
        etapas: [
          { id: "et-n2", valor: 2, nome: "Aprendiz II", descricao: "Converse com o mestre para escolher sua nova magia.", ganhos: [
            { id: "g-en", tipo: "fixo", alvo: { tipo: "status", id: "st-energia", parte: "maximo", chave: "Energia" }, operacao: "somar", valor: "5" },
            { id: "g-txt", tipo: "texto", nome: "Nova magia", descricao: "Converse com o mestre para escolher sua nova magia." }] },
          { id: "et-n3", valor: 3, nome: "Iniciado", ganhos: [
            { id: "g-esc", tipo: "escolha", nome: "Treino", quantidade: 1, alternativas: [
              { id: "alt-for", nome: "Mais força", ganhos: [{ id: "g-f1", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" }, operacao: "somar", valor: "1" }] },
              { id: "alt-vig", nome: "Mais vigor", ganhos: [{ id: "g-v1", tipo: "fixo", alvo: { tipo: "atributo", id: "at-vig", parte: "valor", chave: "VIG" }, operacao: "somar", valor: "1" }] }] }] },
          { id: "et-n4", valor: 4, nome: "Veterano", manual: true, descricao: "O mestre atualiza seus atributos conforme a história.", ganhos: [] },
        ],
        repeticoes: [{ id: "rp-vida", nome: "Vida por nível", inicio: 2, cada: 1, ganhos: [{ id: "g-vida", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: "5" }] }] },
      { id: "ex-exp", nome: "Exposição", sigla: "EXP", unidade: "%", inicial: 5, passo: 5, maximo: 99, avanco: { manual: true }, etapas: [], repeticoes: [] },
    ],
    melhorias: [
      { id: "mel-a", nome: "Golpe firme", custo: 3, contadorId: "ct-pts", requisitos: { op: "e", itens: [{ fonte: "eixo", alvo: "ex-niv", cmp: "maiorIgual", valor: 3 }] },
        ganhos: [{ id: "g-comp", tipo: "fixo", alvo: { tipo: "pericia", id: "p-luta", parte: "componente", chave: "Luta" }, operacao: "conceder", concessao: { nome: "Golpe firme", valor: "2" } }] },
      { id: "mel-b", nome: "Olhar do outro lado", custo: 2, contadorId: "ct-pts", requisitos: { op: "e", itens: [{ fonte: "eixo", alvo: "ex-niv", cmp: "maiorIgual", valor: 3 }, { fonte: "eixo", alvo: "ex-exp", cmp: "maiorIgual", valor: 10 }] },
        ganhos: [{ id: "g-hab", tipo: "fixo", alvo: { tipo: "habilidade", parte: "nova" }, operacao: "conceder", concessao: { nome: "Olhar do outro lado", texto: "Você vê.\n\nE é visto." } }] },
      { id: "mel-c", nome: "Fôlego", custo: 3, contadorId: "ct-pts", limite: 2, ganhos: [{ id: "g-fol", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: "3" }] },
    ],
  };
}
function comModelo(m, extra) { const f = ficha(extra); P.iniciar(f, m || modeloNex()); return norm(f); }
const st = (f, id) => f.status.find((s) => s.id === id);
const at = (f, id) => f.atributos.find((a) => a.id === id);

t.grupo("Módulo opcional e schema");
{
  t.iguais("schema 41", F.VERSAO_SCHEMA, 41);
  const nova = F.criarFicha({ nome: "Nova", tipoFicha: "universal" });
  t.ok("a ficha nova nasce com a progressão desligada", nova.modulos.progressao === false && !F.moduloAtivo(nova, "progressao"));
  t.ok("e sem bloco de progressão", nova.progressao === undefined);
  const velha = norm({ schemaVersion: 40, tipoFicha: "universal", nome: "Velha", modulos: { rituais: false } });
  t.ok("ficha da 40 abre sem progressão e com o resto como estava", velha.progressao === undefined && velha.modulos.progressao === false && velha.modulos.rituais === false && velha.modulos.pericias === true);
  const f = comModelo();
  f.modulos.progressao = false;
  const g = norm(f);
  t.ok("desligar o módulo esconde, mas não apaga o modelo nem o estado", !F.moduloAtivo(g, "progressao") && g.progressao && g.progressao.modelo.eixos.length === 2);
}

t.grupo("Exemplo 1 — dois eixos, cada um com o próprio valor");
{
  const f = comModelo();
  t.iguais("Nível 1 e Exposição 5%", [P.valorDoEixo(f, "ex-niv"), P.rotuloDoValor(P.eixoDe(P.modeloDe(f), "ex-exp"), P.valorDoEixo(f, "ex-exp"))], [1, "5%"]);
  let r = P.confirmar(f, P.planejarEvolucao(f, "ex-exp", { manual: true }), CTX);
  t.ok("avançar a Exposição à mão", r.ok, r.mensagem);
  t.iguais("Exposição 10%, Nível continua 1", [P.valorDoEixo(f, "ex-exp"), P.valorDoEixo(f, "ex-niv")], [10, 1]);
  t.ok("a melhoria que exige Nível 3 ainda não", !P.planejarCompra(f, "mel-a").ok);
  P.lancar(f, "ct-xp", 200, "Missão", CTX);
  r = P.confirmar(f, P.planejarEvolucao(f, "ex-niv"), Object.assign({ escolhas: {} }, CTX));
  t.ok("200 XP leva o Nível a 3 de uma vez", r.ok && P.valorDoEixo(f, "ex-niv") === 3, r.mensagem);
  t.iguais("  e a Exposição não mudou", P.valorDoEixo(f, "ex-exp"), 10);
  t.ok("Nível 3 libera “Golpe firme”", P.planejarCompra(f, "mel-a").ok);
  t.ok("Nível 3 E Exposição 10% libera “Olhar do outro lado”", P.planejarCompra(f, "mel-b").ok);
  const h = P.historico(f);
  t.ok("cada eixo tem o próprio histórico", h.filter((x) => x.aquisicao && x.aquisicao.eixoId === "ex-exp").length === 1 && h.filter((x) => x.aquisicao && x.aquisicao.eixoId === "ex-niv").length === 2);
  const g = comModelo();
  P.confirmar(g, P.planejarEvolucao(g, "ex-niv", { manual: true, ate: 3 }), CTX);
  t.ok("com Nível 3 e Exposição 5%, a que exige os dois continua fechada", !P.planejarCompra(g, "mel-b").ok && /Exposição/.test(P.planejarCompra(g, "mel-b").impedimentos[0]));
}

t.grupo("XP que atravessa várias etapas");
{
  const f = comModelo();
  P.lancar(f, "ct-xp", 300, "", CTX);
  const antes = copia(f);
  const plano = semSorteio(() => P.planejarEvolucao(f, "ex-niv"));
  t.iguais("a conferência mostra os três patamares (2, 3 e 4)", plano.passos.map((p) => p.valor), [2, 3, 4]);
  t.iguais("  com os ganhos de cada um", plano.passos.map((p) => p.ganhos.map((g) => g.natureza)), [["automatico", "manual", "automatico"], ["escolha", "automatico"], ["automatico"]]);
  t.ok("planejar não mexeu na ficha", JSON.stringify(f) === JSON.stringify(antes));
  const r = P.confirmar(f, plano, CTX);
  t.ok("confirmar sem escolher deixa a escolha pendente", r.ok && r.pendentes === 1, r.mensagem);
  t.iguais("Vida 20 → 35 (três +5 da repetição), Energia máx. 25, atual 8", [st(f, "st-vida").maximo, st(f, "st-energia").maximo, st(f, "st-energia").atual], [35, 25, 8]);
  t.iguais("nenhuma alternativa foi escolhida sozinha", [at(f, "at-for").valor, at(f, "at-vig").valor], [2, 1]);
  const sit = P.situacao(f);
  t.ok("a escolha aparece como pendente", sit.pendentes.length === 1 && sit.pendentes[0].ganho.nome === "Treino");
  const aq = sit.pendentes[0].aquisicao.id, ref = sit.pendentes[0].registro.ref;
  t.ok("escolha incompleta não aplica", !P.resolverEscolha(f, aq, ref, { alternativas: [] }, CTX).ok && at(f, "at-for").valor === 2);
  t.ok("escolher “Mais força”", P.resolverEscolha(f, aq, ref, { alternativas: ["alt-for"] }, CTX).ok && at(f, "at-for").valor === 3);
  t.ok("escolher de novo é recusado (sem duplicar)", P.resolverEscolha(f, aq, ref, { alternativas: ["alt-for"] }, CTX).repetida && at(f, "at-for").valor === 3);
  const rv = P.revisarEscolha(f, aq, ref, { alternativas: ["alt-vig"] }, Object.assign({ motivo: "trocou" }, CTX));
  t.ok("revisar a escolha volta a anterior e aplica a nova", rv.ok && at(f, "at-for").valor === 2 && at(f, "at-vig").valor === 2, rv.mensagem);
  t.ok("  e guarda o registro anterior", P.aquisicoes(f).find((a) => a.id === aq).revisoes[0].antes.escolhidas[0] === "alt-for");
}

t.grupo("Exemplo 2 — etapa híbrida (Aprendiz II)");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true }), CTX);
  const reaberta = norm(JSON.parse(JSON.stringify(f)));
  t.iguais("Energia máxima 20 → 25 e a atual continua 8 (também depois de reabrir)", [st(reaberta, "st-energia").maximo, st(reaberta, "st-energia").atual], [25, 8]);
  t.ok("a instrução de texto não criou magia nem habilidade", T && reaberta.habilidades.filhos.length === 0);
  const aq = P.ativas(reaberta)[0];
  t.iguais("o texto fica registrado como aplicação manual", aq.ganhos.map((g) => g.estado), ["aplicado", "manual", "aplicado"]);
}

t.grupo("Exemplo 4 — etapa só texto (Veterano)");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 3 }), CTX);
  const antes = copia(f);
  const r = P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true }), CTX);
  t.ok("concluir “Veterano” registra o avanço", r.ok && P.valorDoEixo(f, "ex-niv") === 4, r.mensagem);
  t.ok("sem mexer nos atributos", JSON.stringify(f.atributos) === JSON.stringify(antes.atributos));
  t.iguais("só a repetição de Vida (estruturada) entrou", st(f, "st-vida").maximo, st(antes, "st-vida").maximo + 5);
}

t.grupo("Exemplo 3 — compra: 8 pontos, custo 3 → 5, uma vez só");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 3 }), CTX);
  const plano = P.planejarCompra(f, "mel-a");
  t.iguais("8 pontos antes", P.valorDoContador(f, "ct-pts"), 8);
  const r = P.confirmar(f, plano, CTX);
  t.ok("comprar", r.ok, r.mensagem);
  t.iguais("5 pontos depois", P.valorDoContador(f, "ct-pts"), 5);
  const repetida = P.confirmar(f, plano, CTX);
  t.ok("repetir a confirmação (reenvio) não compra de novo", !repetida.ok && repetida.repetida && P.valorDoContador(f, "ct-pts") === 5);
  t.iguais("recarregar não cobra nem concede de novo", [P.valorDoContador(norm(f), "ct-pts"), P.ativas(norm(f)).filter((a) => a.tipo === "compra").length], [5, 1]);
  const luta = f.pericias.find((p) => p.id === "p-luta");
  t.ok("o componente concedido entra no teste de Luta", T.compor(f, luta).componentes.some((c) => c.rotulo === "Golpe firme"));
  t.ok("e a regra concedida vale sempre", T.explicarRegra(f, luta.regras[0])[0].indexOf("SEMPRE") >= 0);
}

t.grupo("Compra com resposta perdida e duas abas");
{
  const base = comModelo();
  P.confirmar(base, P.planejarEvolucao(base, "ex-niv", { manual: true, ate: 3 }), CTX);
  const aba1 = copia(base), aba2 = copia(base);
  P.confirmar(aba1, P.planejarCompra(aba1, "mel-c"), CTX);
  P.confirmar(aba2, P.planejarCompra(aba2, "mel-c"), Object.assign({}, CTX, { em: "2026-12-11T12:00:05.000Z" }));
  const m = S.mesclar(base, aba1, aba2, S.ESQUEMA_FICHA);
  const res = norm(m.estado);
  t.ok("a mesma compra nas duas abas vira uma só aquisição", P.ativas(res).filter((a) => a.tipo === "compra").length === 1, JSON.stringify(m.conflitos.map((c) => c.caminho)));
  t.iguais("  cobrada uma vez (8 → 5) e com +3 uma vez (Vida 30 → 33)", [P.valorDoContador(res, "ct-pts"), st(res, "st-vida").maximo], [5, 33]);
  t.ok("  sem conflito para a pessoa resolver", m.conflitos.length === 0, JSON.stringify(m.conflitos.map((c) => c.caminho)));
  /* compras diferentes que mexem no mesmo máximo */
  const b1 = copia(base), b2 = copia(base);
  P.lancar(b1, "ct-pts", 0.0001, "", CTX);
  P.confirmar(b1, P.planejarCompra(b1, "mel-c"), CTX);
  P.confirmar(b2, P.planejarEvolucao(b2, "ex-niv", { manual: true }), CTX);
  const m2 = S.mesclar(base, b1, b2, S.ESQUEMA_FICHA);
  const r2 = norm(m2.estado);
  t.iguais("compra numa aba (+3 Vida) e etapa na outra (+5 Vida): soma sem conflito", [st(r2, "st-vida").maximo, m2.conflitos.filter((c) => c.campo === "maximo").length], [38, 0]);
  /* ajuste à mão dos dois lados: conflito de verdade */
  const c1 = copia(base), c2 = copia(base);
  P.confirmar(c1, P.planejarCompra(c1, "mel-c"), CTX); st(c1, "st-vida").maximo += 1;
  st(c2, "st-vida").maximo += 2;
  const m3 = S.mesclar(base, c1, c2, S.ESQUEMA_FICHA);
  t.ok("ajuste à mão dos dois lados no mesmo número continua sendo conflito", m3.conflitos.some((c) => c.campo === "maximo"));
  /* um lado à mão, o outro pela progressão */
  const d1 = copia(base), d2 = copia(base);
  P.confirmar(d1, P.planejarCompra(d1, "mel-c"), CTX);
  st(d2, "st-vida").maximo = 40;
  const m4 = S.mesclar(base, d1, d2, S.ESQUEMA_FICHA);
  t.iguais("ajuste à mão numa aba (30 → 40) e compra +3 na outra: 43", st(norm(m4.estado), "st-vida").maximo, 43);
}

t.grupo("Desfazer volta só o que a aquisição pôs");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true }), CTX);
  st(f, "st-energia").maximo += 2;   // ajuste à mão depois
  const aq = P.ativas(f)[0].id;
  const imp = P.impactoDeDesfazer(f, aq);
  t.ok("o impacto vem antes e diz o que muda", imp.ok && imp.efeitos.some((e) => /Energia.*27 → 22/.test(e.texto)), JSON.stringify(imp.efeitos));
  t.ok("  e diz que o patamar do eixo volta (2 → 1)", imp.efeitos.some((e) => /→ 1$/.test(e.texto) && /2 →/.test(e.texto)), JSON.stringify(imp.efeitos));
  const r = P.desfazer(f, aq, CTX);
  t.iguais("Energia 27 → 22: o ajuste à mão (+2) ficou", st(f, "st-energia").maximo, 22);
  t.ok("a aquisição continua no histórico, desfeita", P.aquisicoes(f)[0].ativa === false && P.historico(f).some((x) => x.tipo === "desfeita"));
  t.iguais("o eixo voltou", P.valorDoEixo(f, "ex-niv"), 1);
  const r2 = P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true }), CTX);
  t.ok("refazer cria uma aquisição nova (outra geração), sem colidir", r2.ok && P.aquisicoes(f).length === 2 && P.aquisicoes(f)[1].geracao === 2, r2.mensagem);
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true }), CTX);
  t.ok("as etapas voltam de cima para baixo", !P.impactoDeDesfazer(f, P.ativas(f)[0].id).ok);
  const g = comModelo();
  P.confirmar(g, P.planejarEvolucao(g, "ex-niv", { manual: true, ate: 3 }), CTX);
  P.confirmar(g, P.planejarCompra(g, "mel-c"), CTX);
  const compra = P.ativas(g).find((a) => a.tipo === "compra").id;
  P.desfazer(g, compra, CTX);
  t.iguais("desfazer a compra devolve o custo", P.valorDoContador(g, "ct-pts"), 8);
}

t.grupo("Exemplo 5 — personagem já evoluído");
{
  const f = ficha();
  st(f, "st-vida").maximo = 35;  // os três +5 já estão na ficha
  const plano = P.planejarAdocao(f, modeloNex(), { patamares: { "ex-niv": 4 }, modo: "incorporados" });
  t.ok("a prévia lista as etapas até o patamar 4", plano.ok && plano.passos.map((p) => p.valor).join() === "2,3,4", plano.impedimentos[0]);
  const antes = copia(f);
  t.ok("planejar não mudou a ficha", JSON.stringify(f) === JSON.stringify(antes));
  P.adotar(f, plano, CTX);
  t.iguais("começar no patamar 4 com os ganhos incorporados: Vida continua 35 (não ganha +15)", st(f, "st-vida").maximo, 35);
  t.iguais("  o eixo está em 4 e as etapas ficam como incorporadas", [P.valorDoEixo(f, "ex-niv"), P.ativas(f).map((a) => a.modo).join()], [4, "incorporado,incorporado,incorporado"]);
  t.ok("  nenhuma escolha pendente inventada", P.situacao(f).pendentes.length === 0);
  const g = ficha();
  const pl = P.planejarAdocao(g, modeloNex(), { patamares: { "ex-niv": 3 }, modo: "aplicar" });
  P.adotar(g, pl, CTX);
  t.iguais("aplicar até o patamar 3: Vida 20 → 30, Energia 25, a escolha fica pendente", [st(g, "st-vida").maximo, st(g, "st-energia").maximo, P.situacao(g).pendentes.length], [30, 25, 1]);
  t.iguais("  sem cobrar custo nenhum", P.valorDoContador(g, "ct-pts"), 8);
}

t.grupo("Modelo duplicado para outro personagem");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 3 }), CTX);
  const outra = norm({ schemaVersion: 41, tipoFicha: "universal", nome: "Outra", atributos: [{ nome: "Força", sigla: "FOR", valor: 0 }, { nome: "Vigor", sigla: "VIG", valor: 0 }],
    status: [{ nome: "Vida", atual: 10, maximo: 10 }, { nome: "Energia", atual: 4, maximo: 10 }], pericias: [{ nome: "Luta", bonus: 0 }] });
  const plano = P.planejarAdocao(outra, P.modeloDe(f), {});
  t.ok("os alvos são religados pelo nome e aparecem na prévia", plano.ok && plano.religados.some((r) => r.chave === "Energia") && !plano.faltando.length, JSON.stringify(plano.faltando));
  P.adotar(outra, plano, CTX);
  t.iguais("começa no estado inicial: Nível 1, sem aquisições, contadores no inicial", [P.valorDoEixo(outra, "ex-niv"), P.aquisicoes(outra).length, P.valorDoContador(outra, "ct-pts")], [1, 0, 8]);
  P.confirmar(outra, P.planejarEvolucao(outra, "ex-niv", { manual: true }), CTX);
  t.iguais("e o ganho vai para a Energia desta ficha", outra.status.find((s) => s.nome === "Energia").maximo, 15);
  const dup = P.duplicarModelo(P.modeloDe(f));
  t.ok("duplicar dá ids novos e mantém as referências internas", dup.id !== "mod-nex" && dup.eixos[0].id !== "ex-niv" && dup.eixos[0].avanco.contadorId === dup.contadores[0].id &&
    dup.melhorias[1].requisitos.itens[1].alvo === dup.eixos[1].id && dup.melhorias[0].contadorId === dup.contadores[1].id);
  const falta = norm({ schemaVersion: 41, tipoFicha: "universal", nome: "Sem Energia", status: [{ nome: "Vida", maximo: 10 }] });
  const pf = P.planejarAdocao(falta, modeloNex(), { patamares: { "ex-niv": 2 }, modo: "aplicar" });
  t.ok("alvo que a ficha não tem: aparece como falta e impede aplicar", !pf.ok && pf.faltando.some((x) => x.chave === "Energia"));
}

t.grupo("Renomear, reordenar e exportar/importar");
{
  const f = comModelo();
  P.lancar(f, "ct-xp", 150, "Missão 1", CTX);
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 3 }), CTX);
  const pend = P.situacao(f).pendentes[0];
  P.resolverEscolha(f, pend.aquisicao.id, pend.registro.ref, { alternativas: ["alt-vig"] }, CTX);
  P.confirmar(f, P.planejarCompra(f, "mel-b"), CTX);
  P.confirmar(f, P.planejarEvolucao(f, "ex-exp", { manual: true }), CTX);
  P.confirmar(f, P.planejarCompra(f, "mel-b"), CTX);
  st(f, "st-energia").nome = "Mana";
  P.modeloDe(f).eixos.reverse();
  t.ok("renomear o recurso não rompe o vínculo", /Mana/.test(P.rotuloDoAlvo(f, P.modeloDe(f).eixos[1].etapas[0].ganhos[0].alvo)));
  const pacote = V.exportar("personagem", f);
  t.ok("o arquivo não leva ids", !JSON.stringify(pacote.dados).includes("ex-niv") && !JSON.stringify(pacote.dados).includes("st-energia"));
  const imp = V.importado(JSON.parse(JSON.stringify(pacote)));
  t.ok("importar", imp.ok, imp.mensagem || JSON.stringify(imp.problemas));
  const g = imp.dados;
  const eixoNiv = P.modeloDe(g).eixos.find((e) => e.nome === "Nível");
  t.iguais("os eixos e contadores voltam com os valores", [P.valorDoEixo(g, eixoNiv.id), P.valorDoContador(g, P.modeloDe(g).contadores.find((c) => c.sigla === "PTS").id)], [3, 6]);
  t.ok("as referências do modelo apontam para os ids novos", P.erros(P.validarModelo(P.modeloDe(g), g)).length === 0, JSON.stringify(P.erros(P.validarModelo(P.modeloDe(g), g))));
  t.ok("a escolha feita continua reconhecida", P.ativas(g).some((a) => a.ganhos.some((x) => x.estado === "concluida" && x.escolhidas.length === 1 && P.ganhoPorRef(P.modeloDe(g), x.ref))));
  t.iguais("os valores exportados são os da ficha", [g.status.find((s) => s.nome === "Mana").maximo, g.status.find((s) => s.nome === "Vida").maximo, g.atributos.find((a) => a.sigla === "VIG").valor], [25, 30, 2]);
  const hab = P.ativas(g).find((a) => a.tipo === "compra");
  const imp2 = P.impactoDeDesfazer(g, hab.id);
  t.ok("desfazer depois de importar ainda acha a habilidade concedida", imp2.ok && imp2.efeitos.some((e) => /remove a habilidade/.test(e.texto)), JSON.stringify(imp2.efeitos));
  P.desfazer(g, hab.id, CTX);
  t.ok("  e a remove", g.habilidades.filhos.length === 0);
  t.ok("a próxima etapa continua planejável", P.planejarEvolucao(g, eixoNiv.id, { manual: true }).ok);
}

t.grupo("Prévia, validação e impedimentos sem efeito parcial");
{
  const m = modeloNex();
  m.eixos[0].etapas[0].ganhos[0].valor = "1d6 + @VIG";
  const f = comModelo(m);
  const plano = semSorteio(() => P.planejarEvolucao(f, "ex-niv", { manual: true }));
  t.ok("a prévia diz que rola na confirmação, sem sortear", /rola 1d6 \+ 1 na confirmação/.test(plano.passos[0].ganhos[0].rola || ""), JSON.stringify(plano.passos[0].ganhos[0]));
  const r = com([4], () => P.confirmar(f, plano, CTX));
  t.ok("a confirmação rola uma vez e guarda", r.ok && st(f, "st-energia").maximo === 25 && P.ativas(f)[0].ganhos[0].efeitos[0].rolagem.total === 5, r.mensagem);
  const reaberta = semSorteio(() => norm(copia(f)));
  t.iguais("reabrir não rola de novo", st(reaberta, "st-energia").maximo, 25);
  semSorteio(() => P.desfazer(reaberta, P.ativas(reaberta)[0].id, CTX));
  t.iguais("desfazer tira o valor sorteado, sem rolar", st(reaberta, "st-energia").maximo, 20);

  const ruim = modeloNex();
  ruim.eixos[0].etapas[0].ganhos[0].valor = "@NADA + 1";
  ruim.eixos[0].etapas[1].requisitos = { op: "e", itens: [{ fonte: "eixo", alvo: "ex-niv", cmp: "maiorIgual", valor: 3 }] };
  ruim.melhorias[0].requisitos = { op: "e", itens: [{ fonte: "aquisicao", alvo: "mel-b", cmp: "ativo" }] };
  ruim.melhorias[1].requisitos = { op: "e", itens: [{ fonte: "aquisicao", alvo: "mel-a", cmp: "ativo" }] };
  ruim.melhorias[2].ganhos[0].alvo.id = "st-sumiu"; ruim.melhorias[2].ganhos[0].alvo.chave = "";
  ruim.eixos[1].etapas = [{ id: "et-e1", valor: 10, requisitos: { op: "e", itens: [{ fonte: "atributo", alvo: "at-x", cmp: "maiorIgual", valor: 1 }] }, ganhos: [{ id: "gq", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor" }, operacao: "somar", valor: "2 +* 3" }] }];
  const g = comModelo(ruim);
  const msgs = P.erros(P.validarModelo(P.modeloDe(g), g)).map((p) => p.mensagem).join(" | ");
  t.ok("referência inexistente vira impedimento", /NADA/.test(msgs), msgs);
  t.ok("ciclo de etapa (exige o próprio patamar)", /Ciclo: a etapa exige o próprio patamar/.test(msgs));
  t.ok("ciclo entre melhorias", /Ciclo: as melhorias exigem umas às outras/.test(msgs));
  t.ok("condição incompleta", /requisito está incompleto/.test(msgs));
  t.ok("expressão inválida", P.erros(P.validarModelo(P.modeloDe(g), g)).some((p) => p.onde.indexOf("Exposição") === 0 && !/requisito/.test(p.mensagem)));
  t.ok("alvo que sumiu", /não existe nesta ficha/.test(msgs));
  const antes = copia(g);
  const pl = P.planejarEvolucao(g, "ex-niv", { manual: true });
  t.ok("o plano com problema não confirma", !pl.ok && pl.impedimentos.length > 0);
  const tent = P.confirmar(g, Object.assign({}, pl, { impedimentos: [] }), CTX);
  t.ok("  e forçar a confirmação também não aplica nada", !tent.ok && JSON.stringify(g) === JSON.stringify(antes), tent.mensagem);
  const pe = P.planejarEvolucao(g, "ex-exp", { manual: true });
  t.ok("requisito que aponta para atributo inexistente impede, com frase", !pe.ok && /incompleto/.test(pe.impedimentos[0]), JSON.stringify(pe.impedimentos));
}

t.grupo("Custo só estruturado; aumentar o máximo não recupera o atual");
{
  const m = modeloNex();
  m.melhorias.push({ id: "mel-d", nome: "Descanso", descricao: "Custa 5 pontos, combine com o mestre.", ganhos: [{ id: "g-rec", tipo: "fixo", alvo: { tipo: "status", id: "st-energia", parte: "atual" }, operacao: "recuperar" }] });
  const f = comModelo(m);
  P.confirmar(f, P.planejarCompra(f, "mel-d"), CTX);
  t.iguais("o custo que existe só na descrição não é descontado", P.valorDoContador(f, "ct-pts"), 8);
  t.iguais("a recuperação configurada como ganho enche o atual", st(f, "st-energia").atual, 20);
  const g = comModelo();
  P.confirmar(g, P.planejarEvolucao(g, "ex-niv", { manual: true }), CTX);
  t.iguais("só o máximo, sem recuperação: o atual fica", st(g, "st-energia").atual, 8);
  t.ok("o limite de compras é respeitado", (() => { const h = comModelo(); P.confirmar(h, P.planejarCompra(h, "mel-c"), CTX); P.confirmar(h, P.planejarCompra(h, "mel-c"), CTX); return !P.planejarCompra(h, "mel-c").ok; })());
}

t.grupo("Distribuição de pontos");
{
  const m = modeloNex();
  m.eixos[1].etapas = [{ id: "et-e10", valor: 10, ganhos: [{ id: "g-dist", tipo: "distribuicao", nome: "Pontos de atributo", pontos: 3, opcoes: [
    { id: "o-for", alvo: { tipo: "atributo", id: "at-for", parte: "valor" }, custo: 1, maximo: 2, valor: "1" },
    { id: "o-vig", alvo: { tipo: "atributo", id: "at-vig", parte: "valor" }, custo: 1, valor: "1" }] }] }];
  const f = comModelo(m);
  const plano = P.planejarEvolucao(f, "ex-exp", { manual: true });
  const passo = plano.passos[0];
  t.ok("distribuição que estoura o limite não vale", !P.selecaoCompleta(P.modeloDe(f).eixos[1].etapas[0].ganhos[0], { distribuicao: { "o-for": 3 } }));
  const r = P.confirmar(f, plano, Object.assign({ escolhas: { [passo.id + "|" + passo.ganhos[0].ref]: { distribuicao: { "o-for": 2, "o-vig": 1 } } } }, CTX));
  t.iguais("2 em Força e 1 em Vigor", [r.ok, at(f, "at-for").valor, at(f, "at-vig").valor], [true, 4, 2]);
}

t.grupo("Referências nas fórmulas e nas regras dos testes");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 3 }), CTX);
  const luta = f.pericias.find((p) => p.id === "p-luta");
  luta.formula = "1d20 + @NIV";
  t.iguais("@NIV entra na fórmula da perícia", com([10], () => F.rolarPericia(f, luta)).total, 10 + 3 + 2);
  t.iguais("e no valor de referência da ficha", F.valorDeReferencia(f, "XP"), 0);
  t.ok("a fonte “progressão” nas condições dos testes", T.avaliarCondicao(f, { fonte: "progressao", alvo: "ex-niv", cmp: "maiorIgual", valor: 3 }, {}) === true);
  t.ok("  e descreve o eixo pelo nome", /Nível/.test(T.descreverCondicao ? T.descreverCondicao(f, { fonte: "progressao", alvo: "ex-niv", cmp: "maiorIgual", valor: 3 }) : "Nível"));
}

t.grupo("Exportação PDF/PNG: a progressão vai junto");
{
  const f = comModelo();
  P.confirmar(f, P.planejarEvolucao(f, "ex-niv", { manual: true, ate: 2 }), CTX);
  const X = globalThis.RAMAExportar;
  const vm = X.modeloDe("universal").dados(f);
  t.ok("os dados da exportação trazem os eixos e o histórico", vm && vm.progressao && vm.progressao.some((i) => /Nível/.test(i.titulo)) && vm.progressao.some((i) => /Aprendiz II/.test(i.titulo + (i.texto || ""))), JSON.stringify(vm && vm.progressao));
  t.ok("  com os parágrafos da descrição", vm && vm.progressao.some((i) => /Cada um anda sozinho/.test(i.texto || "")));
}

/* =====================================================================
   Revisão do pedido 35 — integridade depois de confirmar, sincronizar,
   desfazer, estornar e exportar/importar.
   ===================================================================== */
const vida = (n) => ({ id: "g-v" + n + "-" + Math.abs(n), tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: String(n) });
function modeloRev() {
  return {
    id: "mod-rev", nome: "Revisão", contadores: [
      { id: "ct-pts", nome: "Pontos", sigla: "PTS", inicial: 8, modo: "saldo" },
      { id: "ct-ouro", nome: "Ouro", sigla: "OUR", inicial: 10, modo: "saldo" },
      { id: "ct-xp", nome: "Experiência", sigla: "XP", inicial: 0, modo: "acumulado" }],
    eixos: [{ id: "ex-niv", nome: "Nível", sigla: "NIV", inicial: 1, passo: 1, maximo: 10, avanco: { manual: true, contadorId: "ct-xp", limiarInicial: 10, limiarPasso: 10 },
      etapas: [{ id: "et-2", valor: 2, nome: "Desperto", ganhos: [{ id: "g-hab", tipo: "escolha", nome: "Dom", quantidade: 1, alternativas: [
        { id: "alt-faro", nome: "Faro", ganhos: [{ id: "g-faro", tipo: "fixo", alvo: { tipo: "habilidade", parte: "nova" }, operacao: "conceder", concessao: { nome: "Faro" } }] },
        { id: "alt-garra", nome: "Garra", ganhos: [{ id: "g-garra", tipo: "fixo", alvo: { tipo: "habilidade", parte: "nova" }, operacao: "conceder", concessao: { nome: "Garra" } }] }] }] }],
      repeticoes: [] }],
    melhorias: [
      { id: "mel-couro", nome: "Couro", custo: 3, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-couro" })] },
      { id: "mel-fibra", nome: "Fibra", custo: 3, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-fibra" })] },
      { id: "mel-ta", nome: "Treino A", custo: 4, contadorId: "ct-pts", ganhos: [{ id: "g-ta", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" }, operacao: "somar", valor: "1" }] },
      { id: "mel-tb", nome: "Treino B", custo: 4, contadorId: "ct-pts", ganhos: [{ id: "g-tb", tipo: "fixo", alvo: { tipo: "atributo", id: "at-vig", parte: "valor", chave: "VIG" }, operacao: "somar", valor: "1" }] },
      { id: "mel-rep", nome: "Fôlego curto", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(1), { id: "g-rep" })] },
    ],
  };
}
const sincronizar = (base, local, servidor) => { const m = S.mesclar(base, local, servidor, S.ESQUEMA_FICHA); return { m, f: norm(m.estado) }; };
const compras = (f) => P.ativas(f).filter((a) => a.tipo === "compra");
const habs = (f) => f.habilidades.filhos.map((h) => h.nome).sort();

t.grupo("Revisão 1 — mescla entre abas");
{
  const base = comModelo(modeloRev());
  const a1 = copia(base), a2 = copia(base);
  t.ok("aba 1 compra Couro", P.confirmar(a1, P.planejarCompra(a1, "mel-couro"), CTX).ok);
  t.ok("aba 2 compra Fibra", P.confirmar(a2, P.planejarCompra(a2, "mel-fibra"), CTX).ok);
  const { m, f } = sincronizar(base, a1, a2);
  t.iguais("depois de sincronizar: duas compras, saldo 2 e Vida 30", [compras(f).length, P.valorDoContador(f, "ct-pts"), st(f, "st-vida").maximo], [2, 2, 30]);
  t.ok("  sem conflito para a pessoa resolver", m.conflitos.length === 0, JSON.stringify(m.conflitos.map((c) => c.caminho)));
  t.ok("desfazer uma delas", P.desfazer(f, compras(f)[0].id, CTX).ok);
  t.iguais("  saldo 5 e Vida 25", [P.valorDoContador(f, "ct-pts"), st(f, "st-vida").maximo], [5, 25]);

  const b = comModelo(modeloRev());
  P.lancar(b, "ct-pts", -3, "Ajuste", CTX);
  const local = copia(b), servidor = copia(b);
  t.iguais("saldo 5 nas duas abas", [P.valorDoContador(local, "ct-pts"), P.valorDoContador(servidor, "ct-pts")], [5, 5]);
  P.confirmar(servidor, P.planejarCompra(servidor, "mel-ta"), CTX);   // confirmada primeiro
  P.confirmar(local, P.planejarCompra(local, "mel-tb"), CTX);
  const r2 = sincronizar(b, local, servidor);
  t.iguais("duas compras concorrentes de 4: só a primeira fica, saldo 1", [compras(r2.f).map((a) => a.melhoriaId), P.valorDoContador(r2.f, "ct-pts")], [["mel-ta"], 1]);
  t.ok("  a segunda é recusada com explicação", r2.m.avisos.length === 1 && /Treino B.*não foi registrada.*Pontos/.test(r2.m.avisos[0]), JSON.stringify(r2.m.avisos));
  t.iguais("  e nada dela ficou: Força +1 (da primeira), Vigor como estava", [at(r2.f, "at-for").valor, at(r2.f, "at-vig").valor], [3, 1]);
  const l3 = copia(b), s3 = copia(b);
  P.confirmar(s3, P.planejarCompra(s3, "mel-ta"), CTX);
  P.confirmar(l3, P.planejarCompra(l3, "mel-ta"), CTX);
  const r3 = sincronizar(b, l3, s3);
  t.iguais("a mesma compra nas duas abas: uma só, saldo 1, Força 3", [compras(r3.f).length, P.valorDoContador(r3.f, "ct-pts"), at(r3.f, "at-for").valor], [1, 1, 3]);
  const neg = comModelo(modeloRev());
  P.lancar(neg, "ct-pts", -10, "Penalidade", CTX);
  const n1 = copia(neg), n2 = copia(neg);
  P.lancar(n2, "ct-pts", 1, "Bônus", CTX);
  const r4 = sincronizar(neg, n1, n2);
  t.iguais("saldo negativo que já existia fica como está (−1), sem aviso", [P.valorDoContador(r4.f, "ct-pts"), r4.m.avisos.length], [-1, 0]);

  const e = comModelo(modeloRev());
  const e1 = copia(e), e2 = copia(e);
  const p1 = P.planejarEvolucao(e1, "ex-niv", { manual: true }), p2 = P.planejarEvolucao(e2, "ex-niv", { manual: true });
  const k1 = p1.passos[0].id + "|" + p1.passos[0].ganhos[0].ref;
  P.confirmar(e1, p1, Object.assign({ escolhas: { [k1]: { alternativas: ["alt-faro"] } } }, CTX));
  P.confirmar(e2, p2, Object.assign({ escolhas: { [k1]: { alternativas: ["alt-garra"] } } }, CTX));
  const r5 = sincronizar(e, e1, e2);
  const aq = P.ativas(r5.f)[0];
  t.ok("a mesma evolução com escolhas diferentes: uma aquisição, a do servidor (Garra)", P.ativas(r5.f).length === 1 && aq.ganhos[0].escolhidas[0] === "alt-garra");
  t.iguais("  e só a habilidade dela na ficha (sem Faro órfã)", habs(r5.f), ["Garra"]);
  t.ok("  a pessoa fica sabendo", r5.m.avisos.some((x) => /outra escolha/.test(x)), JSON.stringify(r5.m.avisos));
  t.ok("  sem conflito", r5.m.conflitos.length === 0, JSON.stringify(r5.m.conflitos.map((c) => c.caminho)));
  P.desfazer(r5.f, aq.id, CTX);
  t.iguais("desfazer tira o que ela concedeu: nenhuma habilidade sobra", habs(r5.f), []);
}

t.grupo("Revisão 2 — conferência desatualizada e repetição");
{
  const base = comModelo(modeloRev());
  const janela = copia(base), outra = copia(base);
  const antiga = P.planejarCompra(janela, "mel-rep");
  P.confirmar(outra, P.planejarCompra(outra, "mel-rep"), CTX);
  const aba = sincronizar(base, janela, outra).f;
  const r = P.confirmar(aba, antiga, CTX);
  t.ok("confirmar a janela antiga depois da compra na outra aba é recusado", !r.ok && r.repetida, r.mensagem);
  t.iguais("  uma compra só, saldo 7", [compras(aba).length, P.valorDoContador(aba, "ct-pts")], [1, 7]);
  const nova = P.planejarCompra(aba, "mel-rep");
  t.ok("uma compra nova, deliberada, passa por conferência nova (2ª vez)", nova.passos[0].vez === 2 && P.confirmar(aba, nova, CTX).ok && compras(aba).length === 2);

  function mudouDepois(nome, mexer, esperaMudou, plano) {
    const f = comModelo(modeloRev());
    const pl = plano ? plano(f) : P.planejarCompra(f, "mel-couro");
    const antes = copia(f);
    mexer(P.modeloDe(f), f);
    const depois = copia(f);
    const r = P.confirmar(f, pl, CTX);
    if (esperaMudou) t.ok(nome, !r.ok && r.mudou && JSON.stringify(f) === JSON.stringify(depois), r.mensagem);
    else t.ok(nome, r.ok, r.mensagem);
    return antes;
  }
  mudouDepois("+5 virou +9 com os mesmos ids: pede conferência nova", (m) => { m.melhorias[0].ganhos[0].valor = "9"; }, true);
  mudouDepois("custo mudou: pede conferência nova", (m) => { m.melhorias[0].custo = 2; }, true);
  mudouDepois("contador mudou: pede conferência nova", (m) => { m.melhorias[0].contadorId = "ct-ouro"; }, true);
  mudouDepois("alvo mudou: pede conferência nova", (m) => { m.melhorias[0].ganhos[0].alvo = { tipo: "status", id: "st-energia", parte: "maximo", chave: "Energia" }; }, true);
  mudouDepois("alternativa da escolha mudou: pede conferência nova", (m) => { m.eixos[0].etapas[0].ganhos[0].alternativas[0].ganhos[0].concessao.nome = "Faro apurado"; }, true, (f) => P.planejarEvolucao(f, "ex-niv", { manual: true }));
  mudouDepois("descrição, nome do modelo e outra melhoria mudaram: confirma normalmente", (m) => { m.nome = "Outro nome"; m.melhorias[0].descricao = "Texto novo."; m.melhorias[1].custo = 1; }, false);
  const f = comModelo(modeloRev());
  st(f, "st-vida").maximo = 21;
  const pl = P.planejarCompra(f, "mel-couro");
  st(f, "st-vida").maximo = 22;   // ajuste à mão, alheio ao +5
  t.ok("ajuste à mão no alvo não invalida o +5 conferido", P.confirmar(f, pl, CTX).ok && st(f, "st-vida").maximo === 27);

  const g = comModelo(modeloRev());
  P.lancar(g, "ct-xp", 30, "", CTX);
  const tres = P.planejarEvolucao(g, "ex-niv");
  t.iguais("XP 30 libera 2, 3 e 4", tres.passos.map((p) => p.valor), [2, 3, 4]);
  const ate = Object.assign({}, tres, { passos: tres.passos.slice(0, 2) });
  t.ok("“Confirmar até” o 3 registra só 2 e 3", P.confirmar(g, ate, CTX).ok && P.valorDoEixo(g, "ex-niv") === 3 && P.ativas(g).length === 2);

  const h = comModelo(modeloNex());
  P.lancar(h, "ct-pts", 1, "Sessão", CTX);
  const ad = P.planejarAdocao(h, modeloNex(), { patamares: { "ex-niv": 3 }, modo: "aplicar" });
  t.ok("adotar aplicando os ganhos anteriores", P.adotar(h, ad, CTX).ok);
  const depois = copia(h);
  const de_novo = P.adotar(h, ad, CTX);
  t.ok("reenviar a mesma adoção é recusado, sem mexer na ficha", !de_novo.ok && de_novo.repetida && JSON.stringify(h) === JSON.stringify(depois), de_novo.mensagem);
  t.iguais("  ganho, histórico e arquivo uma vez só (Vida 30, 2 etapas, 1 arquivo)", [st(h, "st-vida").maximo, P.aquisicoes(h).length, P.estadoDe(h).arquivados.length], [30, 2, 1]);
  t.ok("  também depois de recarregar", P.adotar(norm(h), ad, CTX).repetida);
  const outraPrevia = P.planejarAdocao(h, modeloNex(), { patamares: { "ex-niv": 2 }, modo: "incorporados" });
  t.ok("uma adoção nova, com prévia nova, continua possível", outraPrevia.id !== ad.id && P.adotar(h, outraPrevia, CTX).ok);
}

t.grupo("Revisão 3 — prévia cumulativa");
{
  const m = modeloRev();
  m.eixos[0].etapas = [
    { id: "et-n2", valor: 2, nome: "Dois", ganhos: [{ id: "g-niv", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: "@NIV" }] },
    { id: "et-n3", valor: 3, nome: "Três", ganhos: [Object.assign(vida(5), { id: "g-cinco" })] }];
  const f = comModelo(m);
  P.lancar(f, "ct-xp", 20, "", CTX);
  const pl = semSorteio(() => P.planejarEvolucao(f, "ex-niv"));
  t.iguais("Vida 20 → 22 → 27 na conferência", pl.passos.map((p) => p.ganhos[0].resultado), ["Vida (máximo): 20 → 22", "Vida (máximo): 22 → 27"]);
  t.ok("e a confirmação aplica o mesmo", P.confirmar(f, pl, CTX).ok && st(f, "st-vida").maximo === 27);

  const n = modeloRev();
  n.eixos[0].etapas = [
    { id: "et-f2", valor: 2, nome: "Forte", ganhos: [{ id: "g-for", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" }, operacao: "somar", valor: "1" }] },
    { id: "et-f3", valor: 3, nome: "Mais forte", requisitos: { op: "e", itens: [{ fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 3 }] }, ganhos: [] }];
  const g = comModelo(n);
  P.lancar(g, "ct-xp", 20, "", CTX);
  const pg = P.planejarEvolucao(g, "ex-niv");
  t.iguais("Força 2 + 1 na etapa 2 cumpre “Força 3” da etapa 3: as duas na mesma conferência", pg.passos.map((p) => p.valor), [2, 3]);
  t.ok("  e confirmam juntas", P.confirmar(g, pg, CTX).ok && P.valorDoEixo(g, "ex-niv") === 3 && at(g, "at-for").valor === 3);

  const c = modeloRev();
  c.eixos[0].etapas = [
    { id: "et-c2", valor: 2, nome: "Treino", ganhos: [{ id: "g-esc", tipo: "escolha", nome: "Foco", quantidade: 1, alternativas: [
      { id: "a-f", nome: "Força", ganhos: [{ id: "g-af", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" }, operacao: "somar", valor: "1" }] },
      { id: "a-v", nome: "Vigor", ganhos: [{ id: "g-av", tipo: "fixo", alvo: { tipo: "atributo", id: "at-vig", parte: "valor", chave: "VIG" }, operacao: "somar", valor: "1" }] }] }] },
    { id: "et-c3", valor: 3, nome: "Peso", requisitos: { op: "e", itens: [{ fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 3 }] }, ganhos: [] }];
  const h = comModelo(c);
  P.lancar(h, "ct-xp", 20, "", CTX);
  const sem = P.planejarEvolucao(h, "ex-niv");
  t.ok("sem a escolha, a etapa 3 fica de fora e diz que depende da escolha pendente", sem.passos.length === 1 && sem.proxima && /escolha pendente “Foco”/.test(sem.proxima.texto), JSON.stringify(sem.proxima));
  const chave = sem.passos[0].id + "|" + sem.passos[0].ganhos[0].ref;
  const comF = P.planejarEvolucao(h, "ex-niv", { escolhas: { [chave]: { alternativas: ["a-f"] } } });
  t.iguais("escolhendo Força na conferência, a etapa 3 entra", comF.passos.map((p) => p.valor), [2, 3]);
  const comV = P.planejarEvolucao(h, "ex-niv", { escolhas: { [chave]: { alternativas: ["a-v"] } } });
  t.iguais("escolhendo Vigor, não", comV.passos.map((p) => p.valor), [2]);
  t.ok("confirmar com a escolha que a conferência usou", P.confirmar(h, comF, Object.assign({ escolhas: { [chave]: { alternativas: ["a-f"] } } }, CTX)).ok && P.valorDoEixo(h, "ex-niv") === 3);
  const hv = comModelo(c);
  P.lancar(hv, "ct-xp", 20, "", CTX);
  t.ok("confirmar com outra escolha do que a conferência mostrou pede conferência nova", P.confirmar(hv, comF, Object.assign({ escolhas: { [chave]: { alternativas: ["a-v"] } } }, CTX)).mudou && P.ativas(hv).length === 0);

  const d = modeloRev();
  d.eixos[0].etapas = [
    { id: "et-d2", valor: 2, nome: "Sorte", ganhos: [Object.assign(vida(1), { id: "g-dado", valor: "1d4" })] },
    { id: "et-d3", valor: 3, nome: "Depois", ganhos: [Object.assign(vida(5), { id: "g-d5" })] }];
  const k = comModelo(d);
  P.lancar(k, "ct-xp", 20, "", CTX);
  const pd = semSorteio(() => P.planejarEvolucao(k, "ex-niv"));
  t.ok("a etapa seguinte a um dado diz que a prévia não conta o dado", pd.passos.length === 2 && pd.passos[1].depende.some((x) => /só rola na confirmação/.test(x)), JSON.stringify(pd.passos.map((p) => p.depende)));
  t.ok("  e a prévia não sorteou nada", P.ativas(k).length === 0);
  const rd = com([3], () => P.confirmar(k, pd, CTX));
  t.ok("o dado rola uma vez, na confirmação: 20 + 3 + 5", rd.ok && st(k, "st-vida").maximo === 28, rd.mensagem);
  t.ok("  e repetir a confirmação não rola de novo", semSorteio(() => P.confirmar(k, pd, CTX)).repetida && st(k, "st-vida").maximo === 28);
}

t.grupo("Revisão 4 — desfazer substituições e estornar");
{
  const def = (n, v) => ({ id: "mel-def" + n, nome: "Define " + v, ganhos: [{ id: "g-def" + n, tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "definir", valor: String(v) }] });
  const mod = () => { const m = modeloRev(); m.melhorias = [def("a", 25), def("b", 30)]; return m; };
  const comprarAB = () => { const f = comModelo(mod()); P.confirmar(f, P.planejarCompra(f, "mel-defa"), CTX); P.confirmar(f, P.planejarCompra(f, "mel-defb"), CTX); return f; };
  const idDe = (f, mel) => P.ativas(f).find((a) => a.melhoriaId === mel).id;
  let f = comprarAB();
  t.iguais("A define 25, B define 30", st(f, "st-vida").maximo, 30);
  const imp = P.impactoDeDesfazer(f, idDe(f, "mel-defa"));
  t.ok("o impacto de desfazer A diz que fica 30 enquanto B valer e depois volta a 20", imp.efeitos.some((e) => /fica 30 enquanto “Define 30”.*volta a 20/.test(e.texto)), JSON.stringify(imp.efeitos));
  P.desfazer(f, idDe(f, "mel-defa"), CTX);
  t.iguais("desfazer A com B ativa: continua 30", st(f, "st-vida").maximo, 30);
  P.desfazer(f, idDe(f, "mel-defb"), CTX);
  t.iguais("desfazer B depois: volta a 20", st(f, "st-vida").maximo, 20);
  f = comprarAB();
  P.desfazer(f, idDe(f, "mel-defb"), CTX);
  t.iguais("na ordem inversa: desfazer B volta a 25", st(f, "st-vida").maximo, 25);
  P.desfazer(f, idDe(f, "mel-defa"), CTX);
  t.iguais("  e desfazer A volta a 20", st(f, "st-vida").maximo, 20);
  f = comprarAB();
  st(f, "st-vida").maximo = 33;   // à mão, depois das duas
  P.desfazer(f, idDe(f, "mel-defa"), CTX);
  P.desfazer(f, idDe(f, "mel-defb"), CTX);
  t.iguais("o ajuste à mão posterior (33) fica", st(f, "st-vida").maximo, 33);
  f = comModelo(mod());
  P.confirmar(f, P.planejarCompra(f, "mel-defa"), CTX);
  st(f, "st-vida").maximo = 27;   // à mão, entre A e B
  P.confirmar(f, P.planejarCompra(f, "mel-defb"), CTX);
  P.desfazer(f, idDe(f, "mel-defa"), CTX);
  P.desfazer(f, idDe(f, "mel-defb"), CTX);
  t.iguais("ajuste à mão entre A e B: desfeitas as duas, volta ao valor à mão (27)", st(f, "st-vida").maximo, 27);

  const e = comModelo(modeloRev());
  const l1 = P.lancar(e, "ct-xp", 5, "Sessão", CTX).id;
  const l2 = P.lancar(e, "ct-xp", 5, "Sessão", CTX).id;
  t.ok("estornar o primeiro", P.estornar(e, l1, CTX).ok);
  let v = P.vinculosDeEstorno(e);
  t.ok("  o segundo, igual, continua disponível", !v[l2].estornadoPor && v[l1].estornadoPor);
  t.ok("  estornar o primeiro de novo é recusado", P.estornar(e, l1, CTX).repetida);
  const imp2 = V.importado(JSON.parse(JSON.stringify(V.exportar("personagem", e))));
  const g = imp2.dados;
  const ls = P.estadoDe(g).lancamentos;
  const [g1, g2, ge] = ls;
  v = P.vinculosDeEstorno(g);
  t.ok("depois de exportar e importar (ids novos), o primeiro continua estornado", g1.id !== l1 && ge.estornoDe === g1.id && v[g1.id].estornadoPor === ge.id, JSON.stringify(ls));
  t.ok("  estornar o primeiro é recusado", P.estornar(g, g1.id, CTX).repetida);
  t.ok("  o segundo pode ser estornado uma vez", P.estornar(g, g2.id, CTX).ok && P.estornar(g, g2.id, CTX).repetida);
  t.iguais("  XP: 5 + 5 − 5 − 5 = 0", P.valorDoContador(g, "ct-xp") === undefined ? null : P.valorDoContador(g, P.modeloDe(g).contadores.find((c) => c.sigla === "XP").id), 0);

  const velho = comModelo(modeloRev());
  const o1 = P.lancar(velho, "ct-xp", 5, "Sessão", CTX).id;
  P.lancar(velho, "ct-xp", 5, "Sessão", CTX);
  P.estornar(velho, o1, CTX);
  delete P.estadoDe(velho).lancamentos[2].estornoDe;   // estorno de antes do vínculo
  const relida = norm(velho);
  t.ok("estorno antigo: o vínculo é reconhecido quando pode ser verificado", P.estadoDe(relida).lancamentos[2].estornoDe === o1);
  const perdido = norm(velho);
  P.estadoDe(perdido).lancamentos[2].id = "copia-sem-vinculo"; delete P.estadoDe(perdido).lancamentos[2].estornoDe;
  const pv = P.vinculosDeEstorno(norm(perdido));
  const [p1, p2, pe] = P.estadoDe(perdido).lancamentos;
  t.ok("cópia antiga que perdeu o vínculo: o estorno é sinalizado, sem adivinhar qual", pv[pe.id].semVinculo && pv[p1.id].ambiguo && pv[p2.id].ambiguo && !pv[p1.id].estornadoPor && !pv[p2.id].estornadoPor);
}

t.grupo("Revisão 5 — requisitos E/OU sem ciclo falso");
{
  const m = modeloRev();
  m.melhorias = [
    { id: "mel-a", nome: "A", ganhos: [], requisitos: { op: "ou", itens: [{ fonte: "aquisicao", alvo: "mel-b", cmp: "ativo" }, { fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 2 }] } },
    { id: "mel-b", nome: "B", ganhos: [], requisitos: { op: "e", itens: [{ fonte: "aquisicao", alvo: "mel-a", cmp: "ativo" }] } }];
  const f = comModelo(m);
  const erros = P.erros(P.validarModelo(P.modeloDe(f), f));
  t.ok("A exige B OU Força ≥ 2, B exige A: não é ciclo", !erros.some((p) => /Ciclo/.test(p.mensagem)), JSON.stringify(erros));
  t.ok("com Força 2, A pode ser comprada antes de B", P.planejarCompra(f, "mel-a").ok && !P.planejarCompra(f, "mel-b").ok);
  P.confirmar(f, P.planejarCompra(f, "mel-a"), CTX);
  t.ok("  e depois B", P.planejarCompra(f, "mel-b").ok);
  const outra = ficha();
  t.ok("usar esse modelo noutra ficha", P.planejarAdocao(outra, m, {}).ok && P.adotar(outra, P.planejarAdocao(outra, m, {}), CTX).ok);
  const novo = copia(m); novo.rev = 2; novo.melhorias[0].nome = "A+";
  t.ok("atualizar esse modelo", P.impactoDeAtualizacao(f, novo).ok);
  const ciclo = copia(m);
  ciclo.melhorias[0].requisitos = { op: "e", itens: [{ fonte: "aquisicao", alvo: "mel-b", cmp: "ativo" }] };
  const e2 = P.erros(P.validarModelo(ciclo, f)).filter((p) => /Ciclo/.test(p.mensagem));
  t.ok("sem a alternativa de entrada, o ciclo continua apontado (nas duas)", e2.length === 2, JSON.stringify(e2));
}

/* =====================================================================
   Revisão do v16 depois do pedido 36 — gravação com conflitos
   sucessivos, conferência desatualizada que só aparece na resposta de
   conflito, evolução que para depois de um dado, desfazer somas e
   definições, prévia cumulativa em compras e na adoção, E/OU.
   ===================================================================== */

/* O salvador de verdade (js/salvar.js) contra um servidor com revisão. */
globalThis.removeEventListener = globalThis.removeEventListener || (() => {});
globalThis.addEventListener = globalThis.addEventListener || (() => {});
document.addEventListener = () => {};
document.dispatchEvent = () => {};
const avisosDaTela = [];
globalThis.RAMAUI = { aviso() {}, avisoOk() {}, avisoErro(x) { avisosDaTela.push(x); }, avisoAtencao(x) { avisosDaTela.push(x); } };
(0, eval)(await Deno.readTextFile(new URL("../js/salvar.js", import.meta.url)));

function servidorSimulado(fichaInicial) {
  const s = {
    ficha: copia(fichaInicial), rev: 1, pedidos: [],
    enviar(dados, rev) {
      s.pedidos.push({ rev, dados: copia(dados) });
      if (rev !== s.rev) return Promise.resolve({ ok: false, erro: "conflito", rev: s.rev, dados: copia(s.ficha) });
      s.ficha = copia(dados); s.rev++;
      return Promise.resolve({ ok: true, rev: s.rev });
    },
    reler() { return norm(s.ficha); },
  };
  return s;
}
/* Uma aba: a ficha da tela, o salvador e os avisos da mescla. */
function abaDe(servidor) {
  const aba = { ficha: servidor.reler(), avisos: [], reconferir: [] };
  aba.salvador = RAMASalvador.criar({
    indicador: { definir() {}, salvoAgora() {}, parar() {} },
    esquema: S.ESQUEMA_FICHA, espera: 1, esperaMaxima: 5, discreto: true,
    instantaneo: () => aba.ficha,
    enviar: (d, r) => servidor.enviar(d, r),
    aplicar: (c) => { aba.ficha = norm(c); },
    aoAvisosDaMescla: (m) => { aba.avisos.push(...m.avisos); aba.reconferir.push(...(m.reconferir || [])); },
  });
  aba.salvador.definirBase(aba.ficha, servidor.rev);
  return aba;
}
async function assentar(aba) {
  for (let i = 0; i < 200 && aba.salvador.temPendencia(); i++) await new Promise((r) => setTimeout(r, 5));
}
/* registra as bases que a conciliação usou */
function espiarMescla() {
  const bases = [], original = S.mesclar;
  S.mesclar = function (base, local, servidor, esq) { bases.push(copia(base)); return original.call(S, base, local, servidor, esq); };
  return { bases, soltar() { S.mesclar = original; } };
}
const comprar = (f, id) => P.confirmar(f, P.planejarCompra(f, id), CTX);
const nomesDasCompras = (f) => compras(f).map((a) => a.melhoriaId).sort();
function modeloABC(custoC) {
  const m = modeloRev();
  m.melhorias = [
    { id: "mel-a", nome: "A", custo: 3, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-a" })] },
    { id: "mel-b", nome: "B", custo: 4, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-b" })] },
    { id: "mel-c", nome: "C", custo: custoC, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-c" })] },
  ];
  return m;
}
async function conflitosSucessivos(custoC) {
  const servidor = servidorSimulado(comModelo(modeloABC(custoC)));
  const abaA = abaDe(servidor), abaB = abaDe(servidor);
  const espia = espiarMescla();
  comprar(abaA.ficha, "mel-a"); abaA.salvador.alterou(); await abaA.salvador.agora();   // rev 2: A
  comprar(abaB.ficha, "mel-b"); abaB.salvador.alterou();
  await abaB.salvador.agora();                // 1º conflito (de rev 1 contra rev 2), a nova tentativa fica agendada
  const abaC = abaDe(servidor);               // lê a revisão que contém A
  comprar(abaC.ficha, "mel-c"); abaC.salvador.alterou(); abaC.salvador.agora();         // rev 3: A + C, antes da tentativa de B
  await assentar(abaC); await assentar(abaB);
  espia.soltar();
  return { servidor, abaB, bases: espia.bases, final: servidor.reler() };
}

t.grupo("Revisão v16 · 1 — conflitos sucessivos na gravação (salvador de verdade, servidor simulado)");
{
  const { servidor, abaB, bases, final } = await conflitosSucessivos(1);
  t.iguais("relida a ficha gravada: A, B e C uma vez cada", nomesDasCompras(final), ["mel-a", "mel-b", "mel-c"]);
  t.iguais("  Vida 35 e saldo 0", [st(final, "st-vida").maximo, P.valorDoContador(final, "ct-pts")], [35, 0]);
  t.iguais("  histórico com três compras, sem repetição", P.aquisicoes(final).map((a) => a.id).filter((x, i, l) => l.indexOf(x) === i).length, 3);
  t.ok("B passou por dois conflitos", bases.length === 2, "conciliações: " + bases.length);
  t.iguais("  a base da 1ª conciliação é a revisão que B leu (sem compras)", nomesDasCompras(norm(bases[0])), []);
  t.iguais("  a base da 2ª é a revisão recebida do servidor (só A): B continua pendente, identificável", nomesDasCompras(norm(bases[1] || {})), ["mel-a"]);
  t.ok("  sem aviso de recusa na aba de B", abaB.avisos.length === 0, JSON.stringify(abaB.avisos));
  t.ok("  a aba de B termina igual ao servidor", JSON.stringify(nomesDasCompras(abaB.ficha)) === JSON.stringify(nomesDasCompras(final)) && servidor.rev === 4, "rev " + servidor.rev);
}
{
  const { abaB, final } = await conflitosSucessivos(2);
  t.iguais("com C custando 2: A e C gravadas", nomesDasCompras(final), ["mel-a", "mel-c"]);
  t.iguais("  Vida 30 e saldo 3", [st(final, "st-vida").maximo, P.valorDoContador(final, "ct-pts")], [30, 3]);
  t.ok("  B recusada por saldo, com aviso explícito na aba dela", abaB.avisos.length === 1 && /“B” não foi registrada.*Pontos foi gasto antes e ficou em 3, menos que o custo \(4\)/.test(abaB.avisos[0]), JSON.stringify(abaB.avisos));
  t.ok("  nada de B na aba nem no servidor (efeito, custo, histórico)", !P.aquisicoes(abaB.ficha).some((a) => a.melhoriaId === "mel-b") && st(abaB.ficha, "st-vida").maximo === 30 && !P.aquisicoes(final).some((a) => a.melhoriaId === "mel-b"));
}

t.grupo("Revisão v16 · 2 — conferência desatualizada que só aparece na resposta de conflito");
{
  const m = modeloRev(); m.melhorias = [{ id: "mel-x", nome: "Pele", custo: 3, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-x" })] }];
  const servidor = servidorSimulado(comModelo(m));
  const velha = abaDe(servidor), outra = abaDe(servidor);
  const janela = P.planejarCompra(velha.ficha, "mel-x");           // conferência aberta: +5 por 3
  const mo = P.modeloDe(outra.ficha); mo.melhorias[0].ganhos[0].valor = "9"; mo.melhorias[0].custo = 4; mo.rev++;
  outra.salvador.alterou(); await outra.salvador.agora();             // a outra aba salva +9 por 4
  const r = P.confirmar(velha.ficha, janela, CTX);                    // a janela antiga não viu nada
  t.ok("a janela antiga confirma com a ficha da aba (+5 por 3)", r.ok && st(velha.ficha, "st-vida").maximo === 25);
  velha.salvador.alterou(); await velha.salvador.agora(); await assentar(velha);
  const final = servidor.reler();
  t.ok("a resposta de conflito traz o modelo novo: a compra fica sem efeito", compras(final).length === 0 && st(final, "st-vida").maximo === 20 && P.valorDoContador(final, "ct-pts") === 8);
  t.ok("  nem na aba", compras(velha.ficha).length === 0 && st(velha.ficha, "st-vida").maximo === 20);
  t.ok("  aviso de que a oferta mudou", velha.avisos.length === 1 && /“Pele” não foi registrada: a oferta mudou/.test(velha.avisos[0]), JSON.stringify(velha.avisos));
  t.iguais("  e a ação de conferir a oferta nova", velha.reconferir, [{ tipo: "compra", melhoriaId: "mel-x", nome: "Pele" }]);
  const nova = P.planejarCompra(velha.ficha, "mel-x");
  t.iguais("a conferência nova mostra +9 por 4", [nova.passos[0].ganhos[0].resultado, nova.passos[0].custo.valor], ["Vida (máximo): 20 → 29", 4]);
  const ultimo = servidor.pedidos[servidor.pedidos.length - 1];
  t.ok("  e nada é gravado sozinho: sem a compra, a aba já é igual ao servidor e não envia de novo", servidor.rev === 2 && compras(norm(ultimo.dados)).length === 1 && !velha.salvador.temPendencia(), "rev " + servidor.rev);
  P.confirmar(velha.ficha, nova, CTX); velha.salvador.alterou(); await velha.salvador.agora(); await assentar(velha);
  const depois = servidor.reler();
  t.iguais("  confirmada: Vida 29, saldo 4", [st(depois, "st-vida").maximo, P.valorDoContador(depois, "ct-pts"), compras(depois).length], [29, 4, 1]);
}
{
  /* as outras mudanças de oferta, pela mescla do esquema */
  function caso(nome, preparar, mexer, recusa, padrao) {
    const m = modeloRev();
    if (preparar) preparar(m);
    const base = comModelo(m);
    const local = copia(base), servidor = copia(base);
    const ok = P.confirmar(local, P.planejarCompra(local, "mel-couro"), CTX).ok;
    mexer(servidor);
    const { m: mm, f } = sincronizar(base, local, servidor);
    const ficou = compras(f).some((a) => a.melhoriaId === "mel-couro");
    if (recusa) t.ok(nome, ok && !ficou && st(f, "st-vida").maximo === 20 && mm.avisos.length === 1 && (!padrao || padrao.test(mm.avisos[0])), JSON.stringify(mm.avisos));
    else t.ok(nome, ok && ficou && st(f, "st-vida").maximo === 25 && !mm.avisos.length, JSON.stringify(mm.avisos));
  }
  caso("o contador saiu do modelo noutra aba: recusada", null, (s) => { const mo = P.modeloDe(s); mo.contadores = mo.contadores.filter((c) => c.id !== "ct-pts"); mo.melhorias[0].contadorId = ""; mo.melhorias[0].custo = 0; }, true);
  caso("a melhoria saiu do modelo: recusada", null, (s) => { P.modeloDe(s).melhorias.shift(); }, true, /retirada do modelo/);
  caso("a concessão automática virou manual, com os mesmos ids: recusada", null, (s) => { P.modeloDe(s).melhorias[0].ganhos[0].manual = true; }, true, /oferta mudou/);
  caso("mudança alheia à compra (nome do modelo, outra melhoria): concilia normalmente", null, (s) => { const mo = P.modeloDe(s); mo.nome = "Outro nome"; mo.melhorias[1].custo = 1; }, false);
}
{
  /* o requisito: Treino A comprado antes, nas duas abas */
  const m = modeloRev(); m.melhorias[0].requisitos = { op: "e", itens: [{ fonte: "aquisicao", alvo: "mel-ta", cmp: "ativo" }] };
  const base = comModelo(m); comprar(base, "mel-ta");
  const local = copia(base), servidor = copia(base);
  t.ok("com Treino A ativo, Couro pode ser comprada", comprar(local, "mel-couro").ok);
  P.desfazer(servidor, P.ativas(servidor).find((a) => a.melhoriaId === "mel-ta").id, CTX);
  const { m: mm, f } = sincronizar(base, local, servidor);
  t.ok("  Treino A desfeita noutra aba: Couro é recusada, sem efeito", !compras(f).some((a) => a.melhoriaId === "mel-couro") && st(f, "st-vida").maximo === 20 && /Requisito/.test(mm.avisos.join(" ")), JSON.stringify(mm.avisos));

  /* nova tentativa de gravação: a conferência vale a cada conflito */
  const b2 = comModelo(modeloRev());
  const l2 = copia(b2), s1 = copia(b2);
  comprar(l2, "mel-couro");
  P.modeloDe(s1).nome = "Renomeado";
  const r1 = sincronizar(b2, l2, s1);
  t.ok("1º conflito com mudança alheia: a compra fica pendente de gravação", compras(r1.f).length === 1 && !r1.m.avisos.length);
  const s2 = copia(s1); P.modeloDe(s2).melhorias[0].ganhos[0].valor = "9";
  const r2 = sincronizar(s1, r1.f, s2);
  t.ok("  2º conflito, antes da nova tentativa, com a oferta mudada: recusada", compras(r2.f).length === 0 && st(r2.f, "st-vida").maximo === 20 && /oferta mudou/.test(r2.m.avisos.join(" ")), JSON.stringify(r2.m.avisos));
}

t.grupo("Revisão v16 · 3 — etapa condicionada ao resultado de uma etapa anterior");
{
  function modeloDado() {
    const m = modeloRev();
    m.eixos[0].avanco = { manual: true, contadorId: "ct-pts", limiarInicial: 2, limiarPasso: 1 };
    m.eixos[0].etapas = [
      { id: "et-d2", valor: 2, nome: "Sorte", ganhos: [{ id: "g-d4", tipo: "fixo", alvo: { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" }, operacao: "definir", valor: "1d4" }] },
      { id: "et-d3", valor: 3, nome: "Prova", requisitos: { op: "e", itens: [{ fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 3 }] }, ganhos: [Object.assign(vida(5), { id: "g-prova" })] }];
    return m;
  }
  const f = comModelo(modeloDado());
  at(f, "at-for").valor = 3;
  const pl = semSorteio(() => P.planejarEvolucao(f, "ex-niv"));
  t.iguais("Força 3: a conferência leva até o nível 3", pl.passos.map((p) => p.valor), [2, 3]);
  t.ok("  sem sortear, e a etapa 3 aparece dependendo do dado", !pl.passos[0].depende.length && /dado de/.test(pl.passos[1].depende.join(" ")));
  const custo2 = pl.passos[0].custo.valor, custo3 = pl.passos[1].custo.valor;
  const r = com([1], () => P.confirmar(f, pl, CTX));
  t.ok("o dado dá 1: confirma só o nível 2", r.ok && r.aquisicoes.length === 1 && P.valorDoEixo(f, "ex-niv") === 2, JSON.stringify(r));
  t.iguais("  Força 1, Vida 20, só o custo do nível 2", [at(f, "at-for").valor, st(f, "st-vida").maximo, P.valorDoContador(f, "ct-pts")], [1, 20, 8 - custo2]);
  t.ok("  e diz onde parou e por quê", /parou em “Sorte”.*Prova.*ficou de fora.*Força/.test(r.parou || ""), r.parou);
  t.ok("  o nível 3 fica indisponível", !P.planejarEvolucao(f, "ex-niv").passos.length);
  t.ok("  reenviar a mesma confirmação não rola de novo", P.confirmar(f, pl, CTX).repetida);

  const g = comModelo(modeloDado()); at(g, "at-for").valor = 3;
  const pg = semSorteio(() => P.planejarEvolucao(g, "ex-niv"));
  const rg = com([4], () => P.confirmar(g, pg, CTX));
  t.ok("o dado dá 4: chega ao nível 3, com os dois custos", rg.ok && !rg.parou && P.valorDoEixo(g, "ex-niv") === 3 && st(g, "st-vida").maximo === 25 && P.valorDoContador(g, "ct-pts") === 8 - custo2 - custo3);

  const h = comModelo(modeloDado()); at(h, "at-for").valor = 3;
  const ph = semSorteio(() => P.planejarEvolucao(h, "ex-niv"));
  const ate = Object.assign({}, ph, { passos: ph.passos.slice(0, 1) });
  t.ok("“Confirmar até” o nível 2 é respeitado", com([4], () => P.confirmar(h, ate, CTX)).ok && P.valorDoEixo(h, "ex-niv") === 2);

  /* o custo da etapa seguinte também é reavaliado com o resultado */
  const mk = modeloDado();
  mk.eixos[0].etapas[0].ganhos = [{ id: "g-gasto", tipo: "fixo", alvo: { tipo: "contador", id: "ct-pts" }, operacao: "somar", valor: "-1d4" }];
  delete mk.eixos[0].etapas[1].requisitos;
  const k = comModelo(mk);
  const pk = semSorteio(() => P.planejarEvolucao(k, "ex-niv"));
  if (pk.passos.length === 2) {
    const rk = com([4], () => P.confirmar(k, pk, CTX));
    t.ok("o dado de uma etapa gasta o saldo da seguinte: ela fica de fora, sem custo", rk.ok && P.valorDoEixo(k, "ex-niv") === 2 && P.valorDoContador(k, "ct-pts") >= 0 && /Faltam/.test(rk.parou || ""), JSON.stringify(rk) + " saldo " + P.valorDoContador(k, "ct-pts"));
  } else t.ok("o dado de uma etapa gasta o saldo da seguinte (prévia com as duas)", false, JSON.stringify(pk.impedimentos) + JSON.stringify(pk.proxima));
}

t.grupo("Revisão v16 · 4 — desfazer somas e definições no mesmo campo");
{
  function modeloSD() {
    const m = modeloRev();
    m.melhorias = [
      { id: "mel-soma", nome: "Soma", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-soma" })] },
      { id: "mel-def", nome: "Define", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-def", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "definir", valor: "30" }] },
      { id: "mel-d25", nome: "Define 25", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-d25", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "definir", valor: "25" }] },
      { id: "mel-e25", nome: "Outra 25", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-e25", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "definir", valor: "25" }] },
    ];
    return m;
  }
  const idDe = (f, mel) => P.ativas(f).find((a) => a.melhoriaId === mel).id;
  const f = comModelo(modeloSD());
  comprar(f, "mel-soma"); comprar(f, "mel-def");
  t.iguais("A +5 e depois B define 30", st(f, "st-vida").maximo, 30);
  const imp = P.impactoDeDesfazer(f, idDe(f, "mel-soma"));
  t.ok("o impacto de desfazer A diz que fica 30 enquanto B valer, e depois 20", /fica 30 enquanto “Define” estiver ativa; desfeita ela, volta a 20/.test(JSON.stringify(imp)), JSON.stringify(imp));
  P.desfazer(f, idDe(f, "mel-soma"), CTX);
  t.iguais("desfazer A primeiro: continua 30", st(f, "st-vida").maximo, 30);
  const impB = P.impactoDeDesfazer(f, idDe(f, "mel-def"));
  t.ok("  o impacto de desfazer B diz 30 → 20", /30 → 20/.test(JSON.stringify(impB)), JSON.stringify(impB));
  P.desfazer(f, idDe(f, "mel-def"), CTX);
  t.iguais("  desfazer B em seguida: 20", st(f, "st-vida").maximo, 20);

  const g = comModelo(modeloSD());
  comprar(g, "mel-soma"); comprar(g, "mel-def");
  P.desfazer(g, idDe(g, "mel-def"), CTX);
  t.iguais("na ordem inversa: desfazer B volta a 25", st(g, "st-vida").maximo, 25);
  P.desfazer(g, idDe(g, "mel-soma"), CTX);
  t.iguais("  e desfazer A volta a 20", st(g, "st-vida").maximo, 20);

  const h = comModelo(modeloSD());
  comprar(h, "mel-soma"); comprar(h, "mel-def");
  st(h, "st-vida").maximo = 33;   // ajuste à mão depois de B
  P.desfazer(h, idDe(h, "mel-soma"), CTX);
  P.desfazer(h, idDe(h, "mel-def"), CTX);
  t.iguais("o ajuste à mão posterior (33) fica", st(h, "st-vida").maximo, 33);

  for (const ordem of [["a", "b"], ["b", "a"]]) {
    const base = comModelo(modeloSD());
    const l = copia(base), s = copia(base);
    comprar(s, "mel-d25"); comprar(l, "mel-e25");
    const { f: x } = sincronizar(base, l, s);
    const ids = { a: idDe(x, "mel-d25"), b: idDe(x, "mel-e25") };
    t.iguais("duas abas definem Vida 25: duas compras, Vida 25", [compras(x).length, st(x, "st-vida").maximo], [2, 25]);
    const imp1 = P.impactoDeDesfazer(x, ids[ordem[0]]);
    P.desfazer(x, ids[ordem[0]], CTX);
    t.iguais("  desfazer só " + (ordem[0] === "a" ? "a do servidor" : "a desta aba") + " mantém 25", st(x, "st-vida").maximo, 25);
    t.ok("    e o impacto mostrado dizia isso", /25/.test(JSON.stringify(imp1)) && !/→ 20/.test(JSON.stringify(imp1)), JSON.stringify(imp1));
    P.desfazer(x, ids[ordem[1]], CTX);
    t.iguais("    desfazer a outra volta a 20", st(x, "st-vida").maximo, 20);
  }
}

t.grupo("Revisão v16 · 5 — prévia cumulativa em compras e na adoção");
{
  const m = modeloRev();
  m.melhorias = [{ id: "mel-2x", nome: "Dupla", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-p1" }), Object.assign(vida(5), { id: "g-p2" })] }];
  const f = comModelo(m);
  const pl = P.planejarCompra(f, "mel-2x");
  t.iguais("dois +5 em Vida 20: 20 → 25 → 30", pl.passos[0].ganhos.map((g) => g.resultado), ["Vida (máximo): 20 → 25", "Vida (máximo): 25 → 30"]);
  t.ok("  a prévia não mexe na ficha", st(f, "st-vida").maximo === 20 && !P.aquisicoes(f).length);
  t.ok("  e termina em 30", P.confirmar(f, pl, CTX).ok && st(f, "st-vida").maximo === 30);

  const ma = modeloRev();
  ma.eixos[0].etapas = [
    { id: "et-a2", valor: 2, nome: "Dois", ganhos: [{ id: "g-aniv", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: "@NIV" }] },
    { id: "et-a3", valor: 3, nome: "Três", ganhos: [Object.assign(vida(5), { id: "g-acinco" })] }];
  const g = ficha();
  const ad = semSorteio(() => P.planejarAdocao(g, ma, { patamares: { "ex-niv": 3 }, modo: "aplicar" }));
  t.iguais("adotar até o nível 3 aplicando os ganhos: 20 → 22 → 27", ad.passos.map((p) => p.ganhos[0].resultado), ["Vida (máximo): 20 → 22", "Vida (máximo): 22 → 27"]);
  t.ok("  a prévia não mexe na ficha", st(g, "st-vida").maximo === 20 && !g.progressao);
  t.ok("  e a aplicação dá 27", P.adotar(g, ad, CTX).ok && st(g, "st-vida").maximo === 27);
  const h = ficha();
  const inc = P.planejarAdocao(h, ma, { patamares: { "ex-niv": 3 }, modo: "incorporados" });
  t.ok("o modo que só registra ganhos já incorporados continua sem aplicar", P.adotar(h, inc, CTX).ok && st(h, "st-vida").maximo === 20 && P.aquisicoes(h).every((a) => a.modo === "incorporado") && P.valorDoEixo(h, "ex-niv") === 3);
}

t.grupo("Revisão v16 · 6 — requisitos E/OU com o próprio eixo");
{
  const forca2 = { fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 2 };
  const nivel2 = { fonte: "eixo", alvo: "ex-niv", cmp: "maiorIgual", valor: 2 };
  function comReq(req, outras) {
    const m = modeloRev();
    m.eixos[0].etapas = [{ id: "et-r2", valor: 2, nome: "Dois", requisitos: req, ganhos: [] }].concat(outras || []);
    return m;
  }
  const errosDe = (m) => P.erros(P.validarModelo(P.normalizarModelo(m), ficha())).map((p) => p.mensagem);
  const m1 = comReq({ op: "ou", itens: [nivel2, forca2] });
  t.iguais("“Nível ≥ 2 OU Força ≥ 2” na etapa do nível 2: passa na validação", errosDe(m1), []);
  const f = comModelo(m1);
  const pl = P.planejarEvolucao(f, "ex-niv", { manual: true });
  t.ok("  com Força 2, a ficha avança", pl.ok && pl.passos[0].valor === 2 && P.confirmar(f, pl, CTX).ok && P.valorDoEixo(f, "ex-niv") === 2);
  t.ok("só “Nível ≥ 2”: ciclo do próprio patamar", errosDe(comReq({ op: "e", itens: [nivel2] })).some((x) => /próprio patamar/.test(x)));
  t.ok("“Nível ≥ 2 OU a própria etapa”: todas as alternativas dependem dela — ciclo", errosDe(comReq({ op: "ou", itens: [nivel2, { fonte: "aquisicao", alvo: "et-r2", cmp: "ativo" }] })).some((x) => /Ciclo/.test(x)));
  const cadeia = comReq({ op: "ou", itens: [nivel2, { fonte: "aquisicao", alvo: "et-r3", cmp: "ativo" }] },
    [{ id: "et-r3", valor: 3, nome: "Três", requisitos: { op: "e", itens: [{ fonte: "aquisicao", alvo: "et-r2", cmp: "ativo" }] }, ganhos: [] }]);
  t.ok("cadeia fechada (2 exige Nível ≥ 2 OU a 3; a 3 exige a 2): ciclo", errosDe(cadeia).filter((x) => /Ciclo/.test(x)).length === 2, JSON.stringify(errosDe(cadeia)));
  const aberta = comReq({ op: "ou", itens: [nivel2, { fonte: "aquisicao", alvo: "et-r3", cmp: "ativo" }, forca2] },
    [{ id: "et-r3", valor: 3, nome: "Três", requisitos: { op: "e", itens: [{ fonte: "aquisicao", alvo: "et-r2", cmp: "ativo" }] }, ganhos: [] }]);
  t.iguais("  com Força ≥ 2 como terceira alternativa, a cadeia abre", errosDe(aberta).filter((x) => /Ciclo/.test(x)), []);
}

/* =====================================================================
   Revisão do pedido 37 — a decisão final de cada compra pendente vem
   depois das escolhas do conflito; a oferta efetiva (o valor calculado)
   é revalidada; a ordem entre somar, definir e editar à mão.
   O conflito é resolvido pelo mesmo caminho da tela: o salvador chama
   RAMASync.abrirConflito e a escolha volta por aoResolver.
   ===================================================================== */
const conflitosVistos = [];
function escolherNoConflito(lado) {
  S.abrirConflito = (op) => {
    conflitosVistos.push(op.conflitos.map((c) => ({ caminho: c.caminho, local: c.local, servidor: c.servidor })));
    op.aoResolver(op.conflitos.map(() => lado));
  };
}
const vidaMax = (f) => st(f, "st-vida").maximo;
const pts = (f) => P.valorDoContador(f, "ct-pts");
function modeloOferta(ganho, extra) {
  const m = modeloRev();
  m.melhorias = [Object.assign({ id: "mel-x", nome: "Oferta", custo: 3, contadorId: "ct-pts", ganhos: [ganho] }, extra || {}),
    { id: "mel-outra", nome: "Outra", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(1), { id: "g-outra" })] }];
  return m;
}
const mais5 = Object.assign(vida(5), { id: "g-x5" });
const maisFor = { id: "g-xfor", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "somar", valor: "@FOR" };
const habAuto = { id: "g-xhab", tipo: "fixo", alvo: { tipo: "habilidade", parte: "nova" }, operacao: "conceder", concessao: { nome: "Couraça" } };

t.grupo("Revisão 37 · 1 — a compra recusada e o valor escolhido no conflito");
for (const lado of ["local", "servidor"]) {
  const servidor = servidorSimulado(comModelo(modeloOferta(mais5)));
  const A = abaDe(servidor), B = abaDe(servidor);
  st(A.ficha, "st-vida").maximo = 21;                          // edição à mão na aba A
  t.ok("[" + lado + "] A: Vida 21 à mão e a compra de +5 por 3", comprar(A.ficha, "mel-x").ok && vidaMax(A.ficha) === 26);
  st(B.ficha, "st-vida").maximo = 40;
  P.modeloDe(B.ficha).melhorias[0].ganhos[0].valor = "9";
  B.salvador.alterou(); await B.salvador.agora();             // B grava antes
  escolherNoConflito(lado);
  conflitosVistos.length = 0;
  A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  const vistos = conflitosVistos[0] || [];
  t.ok("  o conflito mostra a edição à mão (21) contra a outra aba (40), sem o +5 no meio",
    vistos.some((c) => /maximo$/.test(c.caminho) && c.local === 21 && c.servidor === 40), JSON.stringify(vistos));
  const final = servidor.reler();
  t.iguais("  escolhendo " + (lado === "local" ? "a edição local: Vida 21" : "a outra aba: Vida 40") + ", saldo 8, sem a compra",
    [vidaMax(final), pts(final), compras(final).length], [lado === "local" ? 21 : 40, 8, 0]);
  t.ok("  a aba fica igual ao servidor e foi avisada da oferta nova", vidaMax(A.ficha) === vidaMax(final) && A.avisos.length === 1 && /oferta mudou/.test(A.avisos[0]) && A.reconferir.length === 1, JSON.stringify(A.avisos));
}
for (const lado of ["local", "servidor"]) {
  const servidor = servidorSimulado(comModelo(modeloOferta(mais5, { requisitos: { op: "e", itens: [{ fonte: "atributo", alvo: "at-for", cmp: "maiorIgual", valor: 3 }] } })));
  const A = abaDe(servidor), B = abaDe(servidor);
  at(A.ficha, "at-for").valor = 3;
  t.ok("[" + lado + "] Força 2 → 3 à mão; a compra que exige Força ≥ 3 é confirmada", comprar(A.ficha, "mel-x").ok);
  at(B.ficha, "at-for").valor = 1;
  B.salvador.alterou(); await B.salvador.agora();
  escolherNoConflito(lado);
  A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  const final = servidor.reler();
  if (lado === "local") {
    t.iguais("  mantendo Força 3: a compra é gravada uma vez, Vida 25, saldo 5", [at(final, "at-for").valor, compras(final).length, vidaMax(final), pts(final)], [3, 1, 25, 5]);
    t.ok("  sem aviso", A.avisos.length === 0, JSON.stringify(A.avisos));
  } else {
    t.iguais("  mantendo Força 1: recusada, Vida 20, saldo 8", [at(final, "at-for").valor, compras(final).length, vidaMax(final), pts(final)], [1, 0, 20, 8]);
    t.ok("  com o motivo certo (o requisito)", A.avisos.length === 1 && /Requisito: Força é pelo menos 3/.test(A.avisos[0]), JSON.stringify(A.avisos));
  }
}

t.grupo("Revisão 37 · 2 — a oferta efetiva");
{
  const servidor = servidorSimulado(comModelo(modeloOferta(maisFor)));
  const A = abaDe(servidor), B = abaDe(servidor);
  const janela = P.planejarCompra(A.ficha, "mel-x");
  t.iguais("+@FOR com Força 2: a conferência mostra 20 → 22", janela.passos[0].ganhos[0].resultado, "Vida (máximo): 20 → 22");
  at(B.ficha, "at-for").valor = 4; B.salvador.alterou(); await B.salvador.agora();
  t.ok("a janela antiga confirma na aba (Força 2 ali)", P.confirmar(A.ficha, janela, CTX).ok && vidaMax(A.ficha) === 22);
  A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  let final = servidor.reler();
  t.iguais("no conflito chega Força 4: a compra fica sem efeito (Vida 20, saldo 8)", [vidaMax(final), pts(final), compras(final).length], [20, 8, 0]);
  t.ok("  aviso com o valor novo e a ação de conferir de novo", A.avisos.length === 1 && /valor do ganho mudou.*20 → 24/.test(A.avisos[0]) && A.reconferir[0] && A.reconferir[0].melhoriaId === "mel-x", JSON.stringify(A.avisos));
  const nova = P.planejarCompra(A.ficha, "mel-x");
  t.iguais("a conferência nova mostra +4", nova.passos[0].ganhos[0].resultado, "Vida (máximo): 20 → 24");
  P.confirmar(A.ficha, nova, CTX); A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  final = servidor.reler();
  t.iguais("  só a confirmação nova aplica: Vida 24, saldo 5, uma compra", [vidaMax(final), pts(final), compras(final).length], [24, 5, 1]);

  const f = comModelo(modeloOferta(maisFor));
  const pl = P.planejarCompra(f, "mel-x");
  at(f, "at-for").valor = 4;                                    // a mudança já chegou antes do clique
  const r = P.confirmar(f, pl, CTX);
  t.ok("a Força nova já na aba antes do clique: pede conferência nova, sem aplicar", !r.ok && r.mudou && vidaMax(f) === 20 && pts(f) === 8, r.mensagem);
}
{
  const servidor = servidorSimulado(comModelo(modeloOferta(habAuto)));
  const A = abaDe(servidor), B = abaDe(servidor);
  const janela = P.planejarCompra(A.ficha, "mel-x");
  P.modeloDe(B.ficha).manual = true; B.salvador.alterou(); await B.salvador.agora();
  t.ok("concessão automática: a janela antiga concede na aba", P.confirmar(A.ficha, janela, CTX).ok && habs(A.ficha).includes("Couraça"));
  A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  const final = servidor.reler();
  t.ok("o modelo inteiro virou manual noutra aba: sem a compra, sem a habilidade, saldo 8", compras(final).length === 0 && !habs(final).includes("Couraça") && pts(final) === 8 && !habs(A.ficha).includes("Couraça"));
  t.ok("  aviso de oferta mudada", /oferta mudou/.test(A.avisos.join(" ")), JSON.stringify(A.avisos));

  const f = comModelo(modeloOferta(habAuto));
  const pl = P.planejarCompra(f, "mel-x");
  P.modeloDe(f).manual = true;
  const r = P.confirmar(f, pl, CTX);
  t.ok("a mudança para manual já na aba antes do clique: pede conferência nova", !r.ok && r.mudou && !habs(f).length, r.mensagem);
}
{
  const servidor = servidorSimulado(comModelo(modeloOferta(mais5)));
  const A = abaDe(servidor), B = abaDe(servidor);
  st(B.ficha, "st-vida").maximo = 22;
  P.modeloDe(B.ficha).melhorias[1].nome = "Outra renomeada";
  B.salvador.alterou(); await B.salvador.agora();
  comprar(A.ficha, "mel-x"); A.salvador.alterou(); await A.salvador.agora(); await assentar(A);
  const final = servidor.reler();
  t.iguais("Vida inicial mudada noutra aba e edição alheia: o +5 fixo concilia (22 + 5), saldo 5", [vidaMax(final), pts(final), compras(final).length, A.avisos.length], [27, 5, 1, 0]);
}

t.grupo("Revisão 37 · 3 — ordem entre somar, definir e editar");
{
  function modeloOrdem() {
    const m = modeloRev();
    m.melhorias = [
      { id: "mel-soma", nome: "Soma", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-o5" })] },
      { id: "mel-def", nome: "Define", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-o30", tipo: "fixo", alvo: { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" }, operacao: "definir", valor: "30" }] }];
    return m;
  }
  const idDe = (f, mel) => P.ativas(f).find((a) => a.melhoriaId === mel).id;
  async function duasAbas(primeiro, segundo) {
    const servidor = servidorSimulado(comModelo(modeloOrdem()));
    const A = abaDe(servidor), B = abaDe(servidor);
    comprar(A.ficha, primeiro); A.salvador.alterou(); await A.salvador.agora();
    comprar(B.ficha, segundo); B.salvador.alterou(); await B.salvador.agora(); await assentar(B);
    return servidor.reler();
  }
  const f = await duasAbas("mel-soma", "mel-def");
  t.iguais("o servidor grava A (+5); B (define 30) pendente na outra aba: as duas, Vida 30", [compras(f).length, vidaMax(f)], [2, 30]);
  const g = copia(f);
  P.desfazer(f, idDe(f, "mel-def"), CTX);
  t.iguais("  desfazer B: 25", vidaMax(f), 25);
  P.desfazer(f, idDe(f, "mel-soma"), CTX);
  t.iguais("  desfazer A: 20", vidaMax(f), 20);
  P.desfazer(g, idDe(g, "mel-soma"), CTX);
  t.iguais("  na ordem inversa, desfazer A com B ativa: 30", vidaMax(g), 30);
  P.desfazer(g, idDe(g, "mel-def"), CTX);
  t.iguais("  e desfazer B depois: 20", vidaMax(g), 20);
  const h = await duasAbas("mel-def", "mel-soma");
  t.iguais("a definição de 30 gravada primeiro e a soma pendente depois: 35", [compras(h).length, vidaMax(h)], [2, 35]);

  const u = comModelo(modeloOrdem());
  comprar(u, "mel-soma");
  st(u, "st-vida").maximo = 28;
  comprar(u, "mel-def");
  t.iguais("numa aba: A → 25, à mão 28, B → 30", vidaMax(u), 30);
  const impA = JSON.stringify(P.impactoDeDesfazer(u, idDe(u, "mel-soma")));
  P.desfazer(u, idDe(u, "mel-soma"), CTX);
  t.ok("  desfazer A: fica 30, e a prévia dizia que B volta a 28", vidaMax(u) === 30 && /fica 30 enquanto “Define” estiver ativa; desfeita ela, volta a 28/.test(impA), impA);
  const impB = JSON.stringify(P.impactoDeDesfazer(u, idDe(u, "mel-def")));
  P.desfazer(u, idDe(u, "mel-def"), CTX);
  t.ok("  desfazer B: 28, como a prévia mostrava", vidaMax(u) === 28 && /30 → 28/.test(impB), impB);
}

/* =====================================================================
   REVISÃO DO PEDIDO 38 — o ganho que a ficha recebeu de fato
   A compra pendente é aplicada de novo, depois das escolhas do conflito,
   pelas mesmas regras da confirmação (limite do recurso, recuperação até
   o máximo de agora); o valor efetivo das alternativas e distribuições é
   revalidado; o desfazer de uma cadeia de somas e definições, e a
   conciliação no meio dela, deixam o histórico certo.
   ===================================================================== */
const alvoAtual = { tipo: "status", id: "st-vida", parte: "atual", chave: "Vida" };
const alvoMax = { tipo: "status", id: "st-vida", parte: "maximo", chave: "Vida" };
const vidaAt = (f) => st(f, "st-vida").atual;
const efeitosDe = (f, mel) => P.ativas(f).filter((a) => a.melhoriaId === mel).flatMap((a) => a.ganhos.flatMap((g) => g.efeitos));
async function gravar(aba) { aba.salvador.alterou(); await aba.salvador.agora(); await assentar(aba); }
function comVida(m, atual, maximo) { const f = comModelo(m); st(f, "st-vida").atual = atual; st(f, "st-vida").maximo = maximo; return norm(f); }

t.grupo("Revisão 38 · 1 — cura e recuperação depois da conciliação");
for (const [ganho, outra, esperado, desfeito, rotulo] of [
  [5, 19, 20, 19, "cura de +5 em 10/20; a outra aba grava 19/20"],
  [-5, 3, 0, 3, "dano de −5 em 10/20; a outra aba grava 3/20"]]) {
  const servidor = servidorSimulado(comVida(modeloOferta({ id: "g-cura", tipo: "fixo", alvo: alvoAtual, operacao: "somar", valor: String(ganho) }), 10, 20));
  const A = abaDe(servidor), B = abaDe(servidor);
  t.ok(rotulo + ": a aba A confirma", comprar(A.ficha, "mel-x").ok && vidaAt(A.ficha) === 10 + ganho);
  st(B.ficha, "st-vida").atual = outra; await gravar(B);
  await gravar(A);
  let final = servidor.reler();
  const ef = efeitosDe(final, "mel-x")[0] || {};
  t.iguais("  relida: Vida " + esperado + "/20, uma compra, o histórico com o efetivo (" + (esperado - outra) + ")",
    [vidaAt(final), compras(final).length, ef.delta, ef.resultado, ef.valor], [esperado, 1, esperado - outra, esperado, ganho]);
  t.ok("  a aba ficou igual ao servidor", vidaAt(A.ficha) === esperado && A.avisos.length === 0, JSON.stringify(A.avisos));
  P.desfazer(A.ficha, compras(A.ficha)[0].id, CTX); await gravar(A);
  final = servidor.reler();
  t.iguais("  desfeita, gravada e relida: Vida " + desfeito + "/20, saldo 8", [vidaAt(final), st(final, "st-vida").maximo, pts(final)], [desfeito, 20, 8]);
}
{
  const servidor = servidorSimulado(comVida(modeloOferta({ id: "g-rec", tipo: "fixo", alvo: alvoAtual, operacao: "recuperar" }), 10, 20));
  const A = abaDe(servidor), B = abaDe(servidor);
  t.ok("recuperação total com o máximo em 20: a aba A vai a 20/20", comprar(A.ficha, "mel-x").ok && vidaAt(A.ficha) === 20);
  st(B.ficha, "st-vida").maximo = 30; await gravar(B);
  await gravar(A);
  let final = servidor.reler();
  const ef = efeitosDe(final, "mel-x")[0] || {};
  t.iguais("  o máximo foi a 30 noutra aba: a recuperação preenche até 30 (registro 10 → 30)", [vidaAt(final), st(final, "st-vida").maximo, ef.anterior, ef.novo], [30, 30, 10, 30]);
  P.desfazer(A.ficha, compras(A.ficha)[0].id, CTX); await gravar(A);
  final = servidor.reler();
  t.iguais("  desfeita e relida: o atual volta a 10, o máximo fica 30, saldo 8", [vidaAt(final), st(final, "st-vida").maximo, pts(final)], [10, 30, 8]);
}

t.grupo("Revisão 38 · 2 — fórmulas em alternativas e distribuições");
{
  const forAlt = { id: "g-esc", tipo: "escolha", nome: "Treino", quantidade: 1, alternativas: [
    { id: "alt-for", nome: "Pela força", ganhos: [{ id: "g-af", tipo: "fixo", alvo: alvoMax, operacao: "somar", valor: "@FOR" }] },
    { id: "alt-um", nome: "Um", ganhos: [{ id: "g-a1", tipo: "fixo", alvo: alvoMax, operacao: "somar", valor: "1" }] }] };
  const forDist = { id: "g-dist", tipo: "distribuicao", nome: "Pontos", pontos: 2, opcoes: [
    { id: "op-v", nome: "Vida", alvo: alvoMax, valor: "@FOR", custo: 1 },
    { id: "op-e", nome: "Energia", alvo: { tipo: "status", id: "st-energia", parte: "maximo", chave: "Energia" }, valor: "1", custo: 1 }] };
  for (const [ganho, sel, antes, depois, rotulo] of [
    [forAlt, { alternativas: ["alt-for"] }, 22, 24, "alternativa +@FOR"],
    [forDist, { distribuicao: { "op-v": 2 } }, 24, 28, "2 pontos com @FOR por ponto"]]) {
    const ref = "m:mel-x:" + ganho.id;
    const com_ = (pl) => Object.assign({}, CTX, { escolhas: { [pl.passos[0].id + "|" + ref]: sel } });
    const plan = (f) => { const p0 = P.planejarCompra(f, "mel-x"); return P.planejarCompra(f, "mel-x", { escolhas: { [p0.passos[0].id + "|" + ref]: sel } }); };
    const servidor = servidorSimulado(comModelo(modeloOferta(ganho)));
    const A = abaDe(servidor), B = abaDe(servidor);
    const janela = plan(A.ficha);
    t.iguais(rotulo + " com Força 2: a conferência mostra 20 → " + antes, janela.passos[0].ganhos[0].resultado, "Vida (máximo): 20 → " + antes);
    at(B.ficha, "at-for").valor = 4; await gravar(B);
    t.ok("  a janela antiga confirma na aba (Força 2 ali)", P.confirmar(A.ficha, janela, com_(janela)).ok && vidaMax(A.ficha) === antes);
    await gravar(A);
    let final = servidor.reler();
    t.iguais("  na conciliação chega Força 4: a compra antiga fica sem efeito, custo nem registro", [vidaMax(final), pts(final), compras(final).length, at(final, "at-for").valor], [20, 8, 0, 4]);
    t.ok("  aviso do valor novo e «Conferir de novo»", A.avisos.length === 1 && /valor do ganho mudou/.test(A.avisos[0]) && new RegExp("\\+" + (depois - 20) + " em Vida").test(A.avisos[0]) && A.reconferir.length === 1, JSON.stringify(A.avisos));
    const nova = plan(A.ficha);
    t.iguais("  a conferência nova mostra 20 → " + depois, nova.passos[0].ganhos[0].resultado, "Vida (máximo): 20 → " + depois);
    t.ok("  confirmada a nova", P.confirmar(A.ficha, nova, com_(nova)).ok);
    await gravar(A);
    final = servidor.reler();
    t.iguais("  relida: Vida " + depois + ", saldo 5, uma compra", [vidaMax(final), pts(final), compras(final).length], [depois, 5, 1]);

    const f = comModelo(modeloOferta(ganho));
    const pl = plan(f);
    at(f, "at-for").valor = 4;                                  // chegou antes do clique
    const r = P.confirmar(f, pl, com_(pl));
    t.ok("  a Força 4 já na aba antes do clique: pede conferência nova, sem aplicar", !r.ok && r.mudou && vidaMax(f) === 20 && pts(f) === 8, r.mensagem);
    const pl2 = plan(f);
    t.ok("  e a conferência refeita aplica " + (depois - 20), pl2.passos[0].ganhos[0].resultado === "Vida (máximo): 20 → " + depois && P.confirmar(f, pl2, com_(pl2)).ok && vidaMax(f) === depois);
  }
}

t.grupo("Revisão 38 · 3 — desfazer uma cadeia de somas e definições");
{
  const m = modeloRev();
  m.melhorias = [
    { id: "mel-a", nome: "A", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-ca" })] },
    { id: "mel-b", nome: "B", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-cb" })] },
    { id: "mel-c", nome: "C", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-cc", tipo: "fixo", alvo: alvoMax, operacao: "definir", valor: "40" }] },
    { id: "mel-d", nome: "D", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-cd", tipo: "fixo", alvo: alvoMax, operacao: "definir", valor: "30" }] }];
  const idDe = (f, mel) => P.ativas(f).find((a) => a.melhoriaId === mel).id;
  const cadeia = comModelo(m);
  ["mel-a", "mel-b", "mel-c"].forEach((x) => comprar(cadeia, x));
  t.iguais("A +5, B +5, C define 40: Vida 40, saldo 5", [vidaMax(cadeia), pts(cadeia)], [40, 5]);
  const ordens = [["a", "b", "c"], ["a", "c", "b"], ["b", "a", "c"], ["b", "c", "a"], ["c", "a", "b"], ["c", "b", "a"]];
  for (const ordem of ordens) {
    let f = norm(cadeia);
    const ativas = new Set(["a", "b", "c"]), vistos = [], esperados = [], previas = [];
    for (const x of ordem) {
      const imp = P.impactoDeDesfazer(f, idDe(f, "mel-" + x));
      P.desfazer(f, idDe(f, "mel-" + x), CTX);
      f = norm(f);                                               // gravar e reabrir a cada passo
      ativas.delete(x);
      vistos.push(vidaMax(f));
      esperados.push(ativas.has("c") ? 40 : 20 + 5 * ["a", "b"].filter((y) => ativas.has(y)).length);
      previas.push(imp.efeitos.map((e) => e.texto).join(" | "));
    }
    t.iguais("desfazer " + ordem.join(", ").toUpperCase() + ": " + esperados.join(" → ") + ", saldo 8", [vistos, pts(f)], [esperados, 8]);
  }
  {
    let f = norm(cadeia);
    const imp = P.impactoDeDesfazer(f, idDe(f, "mel-a"));
    P.desfazer(f, idDe(f, "mel-a"), CTX); f = norm(f);
    const impB = P.impactoDeDesfazer(f, idDe(f, "mel-b"));
    t.ok("  a prévia de cada desfazer diz para onde C volta (25, depois 20)", /volta a 25/.test(imp.efeitos[0].texto) && /volta a 20/.test(impB.efeitos[0].texto), imp.efeitos[0].texto + " / " + impB.efeitos[0].texto);
  }

  /* A → 25, à mão 28, D define 30; a outra aba só renomeia */
  const servidor = servidorSimulado(comModelo(m));
  const A = abaDe(servidor), B = abaDe(servidor);
  comprar(A.ficha, "mel-a");
  st(A.ficha, "st-vida").maximo = 28;
  comprar(A.ficha, "mel-d");
  t.iguais("A: 20 → 25, à mão 28, D define 30", vidaMax(A.ficha), 30);
  B.ficha.nome = "Agente Renomeado"; await gravar(B);
  await gravar(A);
  let final = servidor.reler();
  t.iguais("  conciliada com a renomeação, gravada e relida: Vida 30, as duas compras, o nome novo", [vidaMax(final), compras(final).length, final.nome], [30, 2, "Agente Renomeado"]);
  const [efA] = efeitosDe(final, "mel-a"), [efD] = efeitosDe(final, "mel-d");
  t.iguais("  o histórico continua A 20 → 25 e D 28 → 30 (a edição à mão no meio)", [efA.resultado - efA.delta, efA.resultado, efD.anterior, efD.novo], [20, 25, 28, 30]);
  let f = norm(final);
  const impA = P.impactoDeDesfazer(f, idDe(f, "mel-a")).efeitos.map((e) => e.texto).join(" | ");
  P.desfazer(f, idDe(f, "mel-a"), CTX); f = norm(f);
  t.ok("  desfazer A: fica 30, e a prévia dizia que D volta a 28", vidaMax(f) === 30 && /fica 30 enquanto “D” estiver ativa; desfeita ela, volta a 28/.test(impA), impA);
  const impD = P.impactoDeDesfazer(f, idDe(f, "mel-d")).efeitos.map((e) => e.texto).join(" | ");
  P.desfazer(f, idDe(f, "mel-d"), CTX); f = norm(f);
  t.ok("  desfazer D: 28, como a prévia mostrava; saldo 8", vidaMax(f) === 28 && /30 → 28/.test(impD) && pts(f) === 8, impD);
}

/* =====================================================================
   REVISÃO DO PEDIDO 39 — escolha que alimenta o ganho seguinte, valor
   digitado depois de uma compra recusada, definição desfeita no meio
   de uma cadeia.
   ===================================================================== */
const alvoFor = { tipo: "atributo", id: "at-for", parte: "valor", chave: "FOR" };
const alvoVig = { tipo: "atributo", id: "at-vig", parte: "valor", chave: "VIG" };
/* o que os campos da ficha fazem com um número digitado (ver Revisão 40) */
function desfazerPrimeira(f) { const c = compras(f)[0]; return c ? P.desfazer(f, c.id, CTX) : null; }
function digitar(f, obj, chave, v) { obj[chave] = v; if (P.marcarTotal) P.marcarTotal(f, obj, chave); }

t.grupo("Revisão 39 · 1 — a escolha muda a fórmula do ganho seguinte");
{
  const escolhaFor = { id: "g-esc2", tipo: "escolha", nome: "Treino", quantidade: 1, alternativas: [
    { id: "alt-f2", nome: "Força +2", ganhos: [{ id: "g-f2", tipo: "fixo", alvo: alvoFor, operacao: "somar", valor: "2" }] },
    { id: "alt-v1", nome: "Vigor +1", ganhos: [{ id: "g-v1x", tipo: "fixo", alvo: alvoVig, operacao: "somar", valor: "1" }] }] };
  const distFor = { id: "g-dist2", tipo: "distribuicao", nome: "Pontos", pontos: 2, opcoes: [
    { id: "op-f", nome: "Força", alvo: alvoFor, valor: "1", custo: 1 },
    { id: "op-v", nome: "Vigor", alvo: alvoVig, valor: "1", custo: 1 }] };
  for (const [ganho, sel, rotulo] of [[escolhaFor, { alternativas: ["alt-f2"] }, "alternativa +2 em Força"], [distFor, { distribuicao: { "op-f": 2 } }, "2 pontos de +1 em Força"]]) {
    const modelo = () => { const m = modeloOferta(ganho); m.melhorias[0].ganhos.push(Object.assign({}, maisFor, { id: "g-vf" })); return m; };
    const ref = "m:mel-x:" + ganho.id;
    const plan = (f) => { const p0 = P.planejarCompra(f, "mel-x"); return P.planejarCompra(f, "mel-x", { escolhas: { [p0.passos[0].id + "|" + ref]: sel } }); };
    const opc = (pl) => Object.assign({}, CTX, { escolhas: { [pl.passos[0].id + "|" + ref]: sel } });
    {
      const servidor = servidorSimulado(comModelo(modelo()));
      const A = abaDe(servidor), B = abaDe(servidor);
      const janela = plan(A.ficha);
      t.iguais(rotulo + ": a conferência mostra o +@FOR com Força 4 (20 → 24)", janela.passos[0].ganhos[1].resultado, "Vida (máximo): 20 → 24");
      t.ok("  A confirma: Força 4, Vida 24", P.confirmar(A.ficha, janela, opc(janela)).ok && at(A.ficha, "at-for").valor === 4 && vidaMax(A.ficha) === 24);
      B.ficha.nome = "Agente Renomeado"; await gravar(B);
      await gravar(A);
      const final = servidor.reler();
      const aq = compras(final)[0];
      const efVida = aq ? aq.ganhos[1].efeitos[0] : {};
      t.iguais("  a outra aba só renomeou: nome novo, Força 4, Vida 24, saldo 5, uma compra",
        [final.nome, at(final, "at-for").valor, vidaMax(final), pts(final), compras(final).length], ["Agente Renomeado", 4, 24, 5, 1]);
      t.ok("  sem aviso; a escolha e o +4 efetivo ficam no histórico", A.avisos.length === 0 && aq && JSON.stringify(aq.ganhos[0].escolhidas || aq.ganhos[0].distribuicao) === JSON.stringify(sel.alternativas || sel.distribuicao) && efVida.valor === 4 && efVida.delta === 4, JSON.stringify(A.avisos));
    }
    {
      const servidor = servidorSimulado(comModelo(modelo()));
      const A = abaDe(servidor), B = abaDe(servidor);
      const janela = plan(A.ficha);
      at(B.ficha, "at-for").valor = 3; await gravar(B);
      P.confirmar(A.ficha, janela, opc(janela)); await gravar(A);
      let final = servidor.reler();
      t.iguais("  controle: B grava Força 3 antes; a compra antiga sai inteira", [at(final, "at-for").valor, vidaMax(final), pts(final), compras(final).length], [3, 20, 8, 0]);
      t.ok("  com o valor novo (+5) e «Conferir de novo»", A.avisos.length === 1 && /valor do ganho mudou/.test(A.avisos[0]) && /20 → 25/.test(A.avisos[0]) && A.reconferir.length === 1, JSON.stringify(A.avisos));
      const nova = plan(A.ficha);
      t.iguais("  a conferência nova: 20 → 25", nova.passos[0].ganhos[1].resultado, "Vida (máximo): 20 → 25");
      P.confirmar(A.ficha, nova, opc(nova)); await gravar(A);
      final = servidor.reler();
      t.iguais("  aceita: Força 5, Vida 25, saldo 5, uma compra", [at(final, "at-for").valor, vidaMax(final), pts(final), compras(final).length], [5, 25, 5, 1]);
    }
  }
}

t.grupo("Revisão 39 · 2 — o valor digitado depois de uma compra recusada");
{
  const servidor = servidorSimulado(comModelo(modeloOferta(mais5)));
  const A = abaDe(servidor), B = abaDe(servidor);
  comprar(A.ficha, "mel-x");
  digitar(A.ficha, st(A.ficha, "st-vida"), "maximo", 28);
  t.iguais("A compra +5 (25) e digita 28", vidaMax(A.ficha), 28);
  P.modeloDe(B.ficha).melhorias[0].ganhos[0].valor = "9"; await gravar(B);
  await gravar(A);
  let final = servidor.reler();
  t.iguais("  B muda a oferta para +9: recusada, Vida 28 (a digitada), saldo 8, sem compra", [vidaMax(final), pts(final), compras(final).length], [28, 8, 0]);
  t.ok("  com «Conferir de novo»", A.avisos.length === 1 && /oferta mudou/.test(A.avisos[0]) && A.reconferir.length === 1, JSON.stringify(A.avisos));
  comprar(A.ficha, "mel-x"); await gravar(A);
  final = servidor.reler();
  t.iguais("  aceita a oferta nova: Vida 37, saldo 5", [vidaMax(final), pts(final), compras(final).length], [37, 5, 1]);
  P.desfazer(A.ficha, compras(A.ficha)[0].id, CTX); await gravar(A);
  final = servidor.reler();
  t.iguais("  desfeita: Vida 28, saldo 8", [vidaMax(final), pts(final)], [28, 8]);
}
for (const [mudaOferta, lado, esperado] of [
  [true, "local", [28, 8, 0]], [true, "servidor", [40, 8, 0]],
  [false, "local", [28, 5, 1]], [false, "servidor", [45, 5, 1]]]) {
  const servidor = servidorSimulado(comModelo(modeloOferta(mais5)));
  const A = abaDe(servidor), B = abaDe(servidor);
  comprar(A.ficha, "mel-x");
  digitar(A.ficha, st(A.ficha, "st-vida"), "maximo", 28);
  st(B.ficha, "st-vida").maximo = 40;
  if (mudaOferta) P.modeloDe(B.ficha).melhorias[0].ganhos[0].valor = "9";
  await gravar(B);
  escolherNoConflito(lado);
  conflitosVistos.length = 0;
  await gravar(A);
  const vistos = conflitosVistos[0] || [];
  const final = servidor.reler();
  t.ok("as duas abas editaram a Vida" + (mudaOferta ? " e a oferta mudou" : "") + ": o conflito mostra 28 (o digitado) contra 40",
    vistos.some((c) => /maximo$/.test(c.caminho) && c.local === 28 && c.servidor === 40), JSON.stringify(vistos));
  t.iguais("  escolhendo " + lado + ": Vida " + esperado[0] + ", saldo " + esperado[1] + ", " + esperado[2] + " compra(s)", [vidaMax(final), pts(final), compras(final).length], esperado);
}

t.grupo("Revisão 39 · 3 — desfazer uma definição, adquirir outra e desfazer de novo");
{
  const m = modeloRev();
  m.melhorias = [
    { id: "mel-a", nome: "A", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-da", tipo: "fixo", alvo: alvoMax, operacao: "definir", valor: "30" }] },
    { id: "mel-b", nome: "B", custo: 1, contadorId: "ct-pts", ganhos: [Object.assign(vida(5), { id: "g-db" })] },
    { id: "mel-c", nome: "C", custo: 1, contadorId: "ct-pts", ganhos: [{ id: "g-dc", tipo: "fixo", alvo: alvoMax, operacao: "definir", valor: "40" }] }];
  const idDe = (f, mel) => P.ativas(f).find((a) => a.melhoriaId === mel).id;
  const servidor = servidorSimulado(comModelo(m));
  const A = abaDe(servidor);
  const passo = async (fn) => { fn(A.ficha); await gravar(A); A.ficha = servidor.reler(); return A.ficha; };
  const desfazerCom = async (mel) => {
    const prev = P.impactoDeDesfazer(A.ficha, idDe(A.ficha, mel)).efeitos.map((e) => e.texto).join(" | ");
    const f = await passo((x) => P.desfazer(x, idDe(x, mel), CTX));
    return { prev, f };
  };
  let f = await passo((x) => comprar(x, "mel-a"));
  t.iguais("A define 30 (gravada e relida)", vidaMax(f), 30);
  f = await passo((x) => comprar(x, "mel-b"));
  t.iguais("B soma +5: 35", vidaMax(f), 35);
  let d = await desfazerCom("mel-a");
  t.ok("desfazer A: 25, com B ativa; a prévia dizia 35 → 25", vidaMax(d.f) === 25 && /35 → 25/.test(d.prev), d.prev);
  f = await passo((x) => comprar(x, "mel-c"));
  t.iguais("só então C define 40", vidaMax(f), 40);
  const depoisDeC = copia(servidor.ficha), revDeC = servidor.rev;
  d = await desfazerCom("mel-b");
  t.ok("desfazer B: fica 40 enquanto C estiver ativa, e C passa a voltar a 20", vidaMax(d.f) === 40 && /fica 40 enquanto “C” estiver ativa; desfeita ela, volta a 20/.test(d.prev), d.prev);
  d = await desfazerCom("mel-c");
  t.ok("desfazer C: 20, como a prévia dizia", vidaMax(d.f) === 20 && /40 → 20/.test(d.prev), d.prev);
  t.iguais("  saldo 8 e nenhuma aquisição ativa", [pts(d.f), P.ativas(d.f).length], [8, 0]);

  servidor.ficha = depoisDeC; servidor.rev = revDeC;
  A.ficha = servidor.reler(); A.salvador.definirBase(A.ficha, servidor.rev);
  d = await desfazerCom("mel-c");
  t.ok("na ordem C e depois B: desfazer C dá 25 (B ativa)", vidaMax(d.f) === 25 && /40 → 25/.test(d.prev), d.prev);
  d = await desfazerCom("mel-b");
  t.ok("  desfazer B: 20, saldo 8, nenhuma ativa", vidaMax(d.f) === 20 && /25 → 20/.test(d.prev) && pts(d.f) === 8 && P.ativas(d.f).length === 0, d.prev);
}

/* =====================================================================
   REVISÃO DO PEDIDO 40 — total digitado × ajuste relativo, compras em
   lote, e a edição feita depois de uma compra na revalidação.
   `digitar` faz o que os campos da ficha fazem ao receber um número
   digitado (UI.passo e UI.campo chamam RAMAProgressao.marcarTotal);
   somar direto no objeto é o ajuste relativo (botões − e +).
   ===================================================================== */

t.grupo("Revisão 40 · 1 — várias compras pendentes seguidas de uma edição");
for (const [muda, esperado, total, rotulo] of [
  [["mel-couro", "mel-fibra"], [28, 8, []], true, "as duas ofertas mudam"],
  [["mel-couro"], [28, 5, ["mel-fibra"]], true, "só Couro muda"],
  [[], [28, 2, ["mel-couro", "mel-fibra"]], true, "a outra aba só renomeia"],
  [["mel-couro", "mel-fibra"], [23, 8, []], false, "as duas mudam, com +3 relativo em vez do total"]]) {
  const servidor = servidorSimulado(comModelo(modeloRev()));
  const A = abaDe(servidor), B = abaDe(servidor);
  comprar(A.ficha, "mel-couro"); comprar(A.ficha, "mel-fibra");
  if (total) digitar(A.ficha, st(A.ficha, "st-vida"), "maximo", 28); else st(A.ficha, "st-vida").maximo += 3;
  t.iguais(rotulo + ": A compra Couro e Fibra (30) e " + (total ? "digita 28" : "soma +3 (33)"), vidaMax(A.ficha), total ? 28 : 33);
  muda.forEach((id) => { P.melhoriaDe(P.modeloDe(B.ficha), id).ganhos[0].valor = "9"; });
  B.ficha.nome = "Agente Renomeado"; await gravar(B);
  await gravar(A);
  const final = servidor.reler();
  t.iguais("  relida: Vida " + esperado[0] + ", saldo " + esperado[1] + ", ativas " + (esperado[2].join(" e ") || "nenhuma") + ", nome novo",
    [vidaMax(final), pts(final), nomesDasCompras(final), final.nome], esperado.concat(["Agente Renomeado"]));
  t.ok("  " + muda.length + " aviso(s) de oferta mudada, cada um com «Conferir de novo»", A.avisos.length === muda.length && A.reconferir.length === muda.length && A.avisos.every((x) => /oferta mudou/.test(x)), JSON.stringify(A.avisos));
}

t.grupo("Revisão 40 · 2 — fórmula seguida de uma edição no mesmo atributo");
for (const lado of ["local", "servidor"]) {
  const m = modeloOferta({ id: "g-f1", tipo: "fixo", alvo: alvoFor, operacao: "somar", valor: "1" });
  m.melhorias[0].ganhos.push(Object.assign({}, maisFor, { id: "g-vf2" }));
  const servidor = servidorSimulado(comModelo(m));
  const A = abaDe(servidor), B = abaDe(servidor);
  t.ok("[" + lado + "] a compra dá Força 3 e Vida 23", comprar(A.ficha, "mel-x").ok && at(A.ficha, "at-for").valor === 3 && vidaMax(A.ficha) === 23);
  digitar(A.ficha, at(A.ficha, "at-for"), "valor", 5);
  at(B.ficha, "at-for").valor = 6; await gravar(B);
  escolherNoConflito(lado);
  conflitosVistos.length = 0;
  await gravar(A);
  const vistos = conflitosVistos[0] || [];
  t.ok("  o conflito mostra a Força digitada (5) contra a outra aba (6)", vistos.some((c) => /valor$/.test(c.caminho) && c.local === 5 && c.servidor === 6), JSON.stringify(vistos));
  let final = servidor.reler();
  if (lado === "local") {
    const efVida = (compras(final)[0] || { ganhos: [{}, { efeitos: [{}] }] }).ganhos[1].efeitos[0];
    t.iguais("  ficando com 5: Força 5, Vida 23, saldo 5, uma compra com +3 de Vida no histórico",
      [at(final, "at-for").valor, vidaMax(final), pts(final), compras(final).length, efVida.delta], [5, 23, 5, 1, 3]);
    t.ok("  sem aviso", A.avisos.length === 0, JSON.stringify(A.avisos));
    desfazerPrimeira(A.ficha); await gravar(A);
    final = servidor.reler();
    t.iguais("  desfeita: Força 5 continua, Vida 20, saldo 8", [at(final, "at-for").valor, vidaMax(final), pts(final)], [5, 20, 8]);
  } else {
    t.iguais("  ficando com 6: a compra antiga sai (Força 6, Vida 20, saldo 8)", [at(final, "at-for").valor, vidaMax(final), pts(final), compras(final).length], [6, 20, 8, 0]);
    t.ok("  com «Conferir de novo»", A.avisos.length === 1 && /valor do ganho mudou/.test(A.avisos[0]) && A.reconferir.length === 1, JSON.stringify(A.avisos));
    const nova = P.planejarCompra(A.ficha, "mel-x");
    t.iguais("  a conferência nova mostra +7 de Vida", nova.passos[0].ganhos[1].resultado, "Vida (máximo): 20 → 27");
  }
}

t.grupo("Revisão 40 · 3 — total digitado e ajuste relativo");
{
  const modelo = () => modeloOferta({ id: "g-a5", tipo: "fixo", alvo: alvoAtual, operacao: "somar", valor: "5" });
  for (const [total, esperado, previa] of [[true, 28, /fica 28/], [false, 23, /28 → 23/]]) {
    const servidor = servidorSimulado(comVida(modelo(), 20, 40));
    const A = abaDe(servidor);
    comprar(A.ficha, "mel-x");
    if (total) digitar(A.ficha, st(A.ficha, "st-vida"), "atual", 28); else st(A.ficha, "st-vida").atual += 3;
    await gravar(A); A.ficha = servidor.reler();
    t.iguais((total ? "digitado 28" : "+3 relativo") + " depois da compra de +5 (20/40 → 25): gravado e relido 28/40", [vidaAt(A.ficha), vidaMax(A.ficha)], [28, 40]);
    const imp = compras(A.ficha)[0] ? P.impactoDeDesfazer(A.ficha, compras(A.ficha)[0].id).efeitos.map((e) => e.texto).join(" | ") : "(sem compra)";
    desfazerPrimeira(A.ficha); await gravar(A);
    const final = servidor.reler();
    t.ok("  desfeita: " + esperado + "/40, custo devolvido; a prévia dizia o mesmo", vidaAt(final) === esperado && vidaMax(final) === 40 && pts(final) === 8 && previa.test(imp), imp + " → " + vidaAt(final));
  }
  {
    const servidor = servidorSimulado(comVida(modelo(), 20, 40));
    const A = abaDe(servidor), B = abaDe(servidor);
    comprar(A.ficha, "mel-x");
    digitar(A.ficha, st(A.ficha, "st-vida"), "atual", 28);
    st(B.ficha, "st-vida").atual = 30; await gravar(B);
    escolherNoConflito("local");
    conflitosVistos.length = 0;
    await gravar(A);
    const vistos = conflitosVistos[0] || [];
    let final = servidor.reler();
    t.ok("duas abas: o conflito mostra 28 contra 30; mantido o 28, uma compra, saldo 5",
      vistos.some((c) => /atual$/.test(c.caminho) && c.local === 28 && c.servidor === 30) && vidaAt(final) === 28 && compras(final).length === 1 && pts(final) === 5, JSON.stringify(vistos) + " " + vidaAt(final));
    A.ficha = servidor.reler();
    const imp = compras(A.ficha)[0] ? P.impactoDeDesfazer(A.ficha, compras(A.ficha)[0].id).efeitos.map((e) => e.texto).join(" | ") : "(sem compra)";
    desfazerPrimeira(A.ficha); await gravar(A);
    final = servidor.reler();
    t.ok("  desfeita depois de relida: 28/40, saldo 8, a prévia dizia o mesmo", vidaAt(final) === 28 && pts(final) === 8 && /fica 28/.test(imp), imp + " → " + vidaAt(final));
  }
}

console.log(`\n${FORTE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) Deno.exit(1);
