/* =====================================================================
   R.A.M.A. — testes: Ordem II, usar um item (ou algo que gasta de uma ficha
   e vale em outra) com a gravação parada no meio
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem2-itens.js
       deno run --allow-read testes/executar-ordem2-itens.js --servico-avancado

   Os consumíveis do Gamma, um item com cargas, os preparados do Beta, a cura
   por teste e um ritual, contra o backend no Apps Script simulado. A execução
   é encerrada em cada gravação, nas duas ordens das fichas; repetir (pelo mesmo
   pedido, pelo botão “Terminar” ou usando de novo em outra página) tem de deixar
   o mesmo que um uso sem falha. `--parte=paradas|mesa` separa. Com --backend=
   <pasta>, vê-se como era antes. Dados sintéticos.
   ===================================================================== */

import { t, ambiente, A, B, C, linhasDe, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa, oid, semExecucao } from "./campanha-cenario.js";

const PARTE = (Deno.args.find((a) => a.startsWith("--parte=")) || "").slice(8), parte = (n) => !PARTE || PARTE === n;
const caso = async (nome, f) => { try { await f(); } catch (e) { t.ok(nome + ": vai até o fim", false, e.stack.slice(0, 400)); } };
const G = globalThis, O = G.RAMAOrdem2, K = G.RAMAOrdem2Catalogo, original = G.roladorDeOrdem2, copia = (x) => JSON.parse(JSON.stringify(x));

restaurar(PRONTO);
const m = novaMesa(A, "Mesa", { sistema: "ordem2" });
bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B), conta(C)] }));
const pedir = (F, operacao, opId) => F({ acao: "ordem2_operar", campanhaId: m, opId: opId || oid(), operacao });
const mestre = (operacao) => bom(pedir(A, operacao), operacao.tipo);
const ficha = (f) => bom(B({ acao: "ler_personagem", personagemId: f })), ler = (f) => ficha(f).dados.ordem2;
const salvar = (f, muda) => { const l = ficha(f); muda(l.dados.ordem2); bom(B({ acao: "salvar_personagem", personagemId: f, rev: l.rev, dados: l.dados })); };
const mesa = (F) => bom((F || B)({ acao: "ler_ordem2", campanhaId: m })).dados, estado = () => mesa(A).estado, paradas = (F) => mesa(F).paradas || [];

/* Duas fichas iguais: cada uma tem de tudo, com a vida e os PD baixos. */
const feito = O.deRapida({ perfil: "analista", vocacaoId: "curandeiro", ocupacaoId: "g_medico" }).bloco, item = (id, nome, mais) => Object.assign({ id, nome, quantidade: 1 }, mais);
const doCatalogo = (id, n) => { O.receberItem(feito, K.itemDoCatalogo(id), "livre"); const i = feito.itens[feito.itens.length - 1]; i.id = id; i.quantidade = n || 1; };
["cicatrizante", "estimulante", "anti_hemorragico", "betabloqueador", "coagulante"].forEach((x) => doCatalogo(x));
feito.itens.push(item("tres", "Pomada", { quantidade: 3, uso: { tipo: "cura", recurso: "pv", dados: [1, 4] } }), item("cargas", "Inalador", { cargas: { max: 3, atual: 2 }, uso: { tipo: "cura", recurso: "pd", dados: [1, 6] } }), item("ultima", "Ampola", { cargas: { max: 3, atual: 1 }, uso: { tipo: "armaduraContra", contra: ["fogo"], valor: 1 } }),
  item("troca", "Nebulizador", { quantidade: 2, cargas: { max: 3, atual: 1 }, uso: { tipo: "cura", recurso: "pv", dados: [1, 4] } }), item("troca2", "Gel", { quantidade: 2, cargas: { max: 3, atual: 1 }, uso: { tipo: "armaduraContra", contra: ["frio"], valor: 1 } }),
  item("balsamo", "Bálsamo", { consumivel: "balsamo" }), item("tonico", "Tônico", { consumivel: "tonico" }));
const dona = Object.values(K.HABILIDADES).find((h) => h.motor && h.motor.tipo === "consumiveis"), habil = (chave, id) => Object.assign(O.habilidadeDoCatalogo(chave), { id });
const chaveDe = (h) => Object.keys(K.HABILIDADES).find((k) => K.HABILIDADES[k] === h), curar = Object.values(K.HABILIDADES).filter((h) => h.motor && h.motor.tipo === "curaPorTeste");
feito.habilidades.push(habil(chaveDe(dona), "h-prep"), ...curar.map((h, i) => habil(chaveDe(h), "h-curar" + i)));
feito.habilidades = feito.habilidades.filter((h, i, l) => l.findIndex((x) => x.id === h.id) === i && !["analise", "prontidao"].includes((O.motorDe(h) || {}).tipo));
feito.recursos.pd.max = 20; feito.recursos.pv.max = 30; feito.recursos.pd.atual = 5; feito.recursos.pv.atual = 5; feito.estado.usos = {};
feito.itens.push(item("giz", "Giz", {}));
feito.paranormal.rituais = [["rit", {}], ["elab", { modo: "elaborado", etapas: [{ nome: "Traçar" }] }]].map(([id, mais]) => G.RAMAOrdem2Paranormal.normalizarEntrada(Object.assign({ id, nome: "Fôlego", alvo: "aliado", custoPd: 5, dt: 2, componentes: [{ nome: "Giz", item: "giz", consome: true }], efeitos: { normal: [{ tipo: "cura", recurso: "pv", valor: "1d4", quem: "alvos" }, { tipo: "dado", faces: 6, quem: "alvos" }], critico: [], falha: [], falhaCritica: [] } }, mais)));
const nova = (nome) => { const f = bom(B({ acao: "criar_personagem", dados: { nome, tipoFicha: "ordem2", atributos: [], status: [], ordem2: copia(feito) } })).dados.id; bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: f })); return f; };
const lucia = nova("Lúcia"), tomas = nova("Tomás");
mestre({ tipo: "paranormalConfigurar", config: { ativo: true } });
for (const [de, para] of [[lucia, tomas], [tomas, lucia]]) bom(pedir(B, { tipo: "conjurar", quem: de, ritual: "elab", alvos: [para], confirmar: true }));
semExecucao(); const PADRAO = fotografar(); let pronta = PADRAO;

/* d4 dá 3; os maiores, o bastante para passar no teste. */
const DADOS = (f) => f > 4 ? f - 1 : 3;
const parar = (vez, perderBuffer, op, id) => {
  restaurar(pronta); semExecucao(); G.roladorDeOrdem2 = DADOS; ambiente.matarEm({ escritas: true, vez, perderBuffer });
  const r = pedir(B, op, id), morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); ambiente.cache.clear(); return morreu ? null : r;
};
const doItem = (b, id) => { const i = b.itens.find((x) => x.id === id); return i ? [i.quantidade, i.cargas ? i.cargas.atual : null] : null; };
const historico = () => linhasDe("CAMPANHA_ROLAGENS").filter((l) => String(l.id).startsWith("o2-")).map((l) => { const d = JSON.parse(l.dadosJson); return [d.expressao, d.rolagens, d.total, d.parcelas.map((p) => [p.rotulo, p.valor])]; });
/* Tudo o que o uso muda, nas duas fichas, na mesa e no histórico. */
const alvoTem = (f) => { const b = ler(f); return [b.recursos.pv.atual, b.recursos.pd.atual, b.estado.armaduraTemp.map((a) => [a.contra, a.valor]), b.estado.semAumentoLesao, b.efeitos.map((x) => [x.alvo, x.n]), b.estado.reservas.map((x) => x.faces), Object.keys(b.estado.usos).sort(), b.estado.perdeAcao]; };
const mudou = (de, para) => { const b = ler(de), e = estado(); return JSON.stringify([b.itens.filter((i) => i.id !== "novo").map((i) => [i.id, doItem(b, i.id)]), b.recursos.pd.atual, Object.keys(b.estado.usos).length, alvoTem(para), e.registro.filter((x) => !/Início|combate|começa o ritual/i.test(x.texto)).map((x) => x.texto), e.testes.length, e.combate.declaracoes.map((d) => [d.acao, d.usada]), historico()]); };
const usarItem = (i) => (de, para) => ({ tipo: "usarItem", quem: de, item: i, alvo: para }), preparo = (i) => (de, para) => ({ tipo: "usarHabilidade", quem: de, habilidade: "h-prep", item: i, alvo: para });
const USOS = [...["cicatrizante", "estimulante", "anti_hemorragico", "betabloqueador", "coagulante", "tres", "cargas", "ultima", "troca", "troca2"].map((i) => [i, usarItem(i)]), ["balsamo", preparo("balsamo")], ["tonico", preparo("tonico")],
  ...curar.map((h, i) => [h.nome + " (teste)", (de, para) => ({ tipo: "usarHabilidade", quem: de, habilidade: "h-curar" + i, alvo: para })]), ["ritual", (de, para) => ({ tipo: "conjurar", quem: de, ritual: "rit", alvos: [para], confirmar: true })],
  ["ritual elaborado, a última etapa", (de) => ({ tipo: "ritualEtapa", quem: de, etapa: 0, confirmar: true })]];

if (parte("paradas")) {
  t.grupo("Parar em cada gravação: repetir deixa o mesmo que um uso sem falha");
  for (const [dito, faz] of USOS) await caso(dito, async () => {
    const ruins = []; let pontos = 0, soOrigem = 0, soAlvo = 0, soMesa = 0;
    for (const [de, para] of [[lucia, tomas], [tomas, lucia]]) {
      const op = faz(de, para); restaurar(pronta); semExecucao(); G.roladorDeOrdem2 = DADOS; const antes = [mudou(de, para), JSON.stringify(alvoTem(para)), JSON.stringify([ler(de).itens, ler(de).recursos, ler(de).estado])];
      bom(pedir(B, op), dito); const certo = mudou(de, para); if (certo === antes[0]) throw new Error("o uso não muda nada");
      for (const como of ["mesmo", "perder", "terminar", "de novo"]) for (let k = 1; k < 40; k++) {
        const id = oid(); if (parar(k, como === "perder", op, id)) break;
        pontos++; const linha = linhasDe("CAMPANHA_ORDEM2").find((x) => x.campanhaId === m), comecou = String(linha.opsJson).includes("comecou:" + id), feito = JSON.parse(linha.opsJson).includes(id);
        const saiu = JSON.stringify([ler(de).itens, ler(de).recursos, ler(de).estado]) !== antes[2], chegou = JSON.stringify(alvoTem(para)) !== antes[1];
        if (!feito) { if (saiu && !chegou) soOrigem++; if (chegou && !saiu) soAlvo++; if (saiu && chegou) soMesa++; }
        /* A vida seguiu: outro campo de cada ficha, e um item a mais. */
        salvar(de, (b) => { b.conceito = "mudou"; b.itens.unshift({ id: "novo", nome: "Corda", quantidade: 1 }); }); salvar(para, (b) => { b.conceito = "também"; });
        semExecucao(); ambiente.cache.clear(); G.roladorDeOrdem2 = comecou ? () => 1 : DADOS;
        const p = paradas()[0]; if (comecou !== !!p || (p && (p.retomar !== id || paradas(C).length))) ruins.push(k + " aviso " + JSON.stringify([comecou, p, paradas(C)]));
        /* Já terminada, ou nem começada: usar de novo é outro uso. */
        if (como === "de novo" && !comecou) { if (feito) continue; }
        const r = como === "terminar" && p ? pedir(B, p) : pedir(B, op, como === "de novo" ? undefined : id), ficou = mudou(de, para);
        G.roladorDeOrdem2 = () => 2; const outra = [pedir(B, op, id)]; if (p) outra.push(pedir(B, Object.assign({}, p, { retomar: id })));
        if (!r.ok || ficou !== certo || outra.some((x) => !x.repetida && (como !== "de novo" && como !== "terminar" || comecou)) || (comecou && mudou(de, para) !== certo) || paradas().length || ler(de).conceito !== "mudou" || ler(para).conceito !== "também" || !doItem(ler(de), "novo")) ruins.push([como, k, r.motivo || r.erro || r.ok, outra.map((x) => x.motivo || x.repetida), ficou === certo ? "" : ficou + " em vez de " + certo].join(" "));
      }
    }
    t.igual(dito + " (" + pontos + " paradas): termina uma vez, com os dados de antes, e o que mudou nas fichas fica", ruins.slice(0, 3), []);
    t.ok("  houve paradas com só quem usou, com só quem recebeu e com as duas fichas gravadas", soOrigem > 0 && soAlvo > 0 && soMesa > 0, [soOrigem, soAlvo, soMesa].join(" "));
  });
}

if (parte("mesa")) {
  /* Para na primeira gravação em que `quando(origem gravada, alvo gravado)`. */
  const ate = (op, de, para, quando) => {
    for (let k = 1; k < 40; k++) { const id = oid(); if (parar(k, false, op, id)) break; const tem = (f) => ler(f).operacoes.includes(id), linha = linhasDe("CAMPANHA_ORDEM2").find((x) => x.campanhaId === m); if (!JSON.parse(linha.opsJson).includes(id) && String(linha.opsJson).includes("comecou:" + id) && quando(tem(de), tem(para))) return id; }
    throw new Error("sem essa parada");
  };
  const [um, dois] = (() => { const id = oid(); for (let k = 1; k < 40; k++) { if (parar(k, false, usarItem("cicatrizante")(lucia, tomas), id)) break; const a = ler(lucia).operacoes.includes(id), b = ler(tomas).operacoes.includes(id); if (a !== b) return a ? [lucia, tomas] : [tomas, lucia]; } })();
  const soUsou = (a, b) => a && !b, soRecebeu = (a, b) => !a && b, osDois = (a, b) => a && b, ninguem = (a, b) => !a && !b, resta = (f, i) => (doItem(ler(f), i) || [])[0];
  t.grupo("A mesa, as fichas ou as contas mudaram no meio");
  await caso("cena", async () => {
    const op = usarItem("anti_hemorragico")(um, dois), temp = () => ler(dois).estado.armaduraTemp.length; let id = ate(op, um, dois, soUsou); mestre({ tipo: "novaCena" }); let r = pedir(B, op, id);
    t.igual("a proteção que não tinha chegado não vale em outra cena, e o item volta", [r.ok, temp(), resta(um, "anti_hemorragico"), /a cena já passou/.test(r.resultado.resultado ? r.resultado.eventos.join() : "")], [true, 0, 1, true]);
    t.igual("  uma vez: repetir não devolve outro, e ele pode ser usado", [pedir(B, op, id).repetida, resta(um, "anti_hemorragico"), pedir(B, op).ok, temp()], [true, 1, true, 1]);
    id = ate(op, um, dois, osDois); mestre({ tipo: "novaCena" }); r = pedir(B, op, id); t.igual("O · a que já tinha chegado e expirou não volta, nem o item", [r.ok, temp(), ler(dois).estado.usos["cena:item:anti_hemorragico"], resta(um, "anti_hemorragico")], [true, 0, undefined, 0]);
    const ao = usarItem("anti_hemorragico")(dois, um); id = ate(ao, dois, um, soRecebeu); mestre({ tipo: "novaCena" }); r = pedir(B, ao, id); t.igual("  só quem recebeu tinha gravado: o item é gasto, e a proteção não volta", [r.ok, ler(um).estado.armaduraTemp.length, resta(dois, "anti_hemorragico")], [true, 0, 0]);
    const cic = usarItem("cicatrizante")(um, dois); id = ate(cic, um, dois, soUsou); mestre({ tipo: "novaCena" }); r = pedir(B, cic, id); t.igual("a cura não depende da cena: chega", [r.ok, ler(dois).recursos.pv.atual, resta(um, "cicatrizante")], [true, 5 + 6 + 2, 0]);
    id = ate(cic, um, dois, ninguem); mestre({ tipo: "novaCena" }); r = pedir(B, cic, id); t.igual("nenhuma ficha gravada e a cena passou: nada vale, nada se gasta, e a pendência acaba", [r.ok, ler(dois).recursos.pv.atual, resta(um, "cicatrizante"), paradas().length, historico().length], [true, 5, 1, 0, 0]);
    const rit = { tipo: "conjurar", quem: um, ritual: "rit", alvos: [dois], confirmar: true }; id = ate(rit, um, dois, soUsou); mestre({ tipo: "novaCena" }); r = pedir(B, rit, id); t.igual("o ritual em outra cena: chega a cura, e não o que era da cena", [r.ok, ler(dois).recursos.pv.atual, ler(dois).estado.reservas.length], [true, 5 + 3, 0]);
  });
  await caso("volta parada", async () => {
    const op = usarItem("ultima")(um, dois), ruins = []; let voltou = 0;
    for (let j = 1; j < 20; j++) {
      const id = ate(op, um, dois, soUsou); mestre({ tipo: "novaCena" }); salvar(um, (b) => { b.itens = b.itens.filter((i) => i.id !== "ultima"); }); semExecucao();
      ambiente.matarEm({ escritas: true, vez: j, perderBuffer: false }); pedir(B, op, id); const morreu = ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); if (!morreu) break;
      if (doItem(ler(um), "ultima")) voltou++; const r = pedir(B, op, id); if (!r.ok || JSON.stringify(doItem(ler(um), "ultima")) !== "[1,1]" || ler(dois).estado.armaduraTemp.length) ruins.push([j, r.motivo || r.ok, doItem(ler(um), "ultima")]);
    }
    t.igual("devolver também pode parar, com o item já apagado da ficha: volta uma vez, com a carga", [ruins, voltou > 0], [[], true]);
  });
  await caso("cargas", async () => {
    const usos = (quantidade, max, atual, mais) => { restaurar(pronta); salvar(um, (b) => { b.itens.push(Object.assign({ id: "c", nome: "Névoa", quantidade, cargas: { max, atual }, uso: { tipo: "cura", recurso: "pv", dados: [1, 4] } }, mais)); }); semExecucao(); const saldos = []; let r; while ((r = pedir(B, usarItem("c")(um, dois))).ok && saldos.length < 20) { saldos.push(doItem(ler(um), "c").join(":")); semExecucao(); ambiente.cache.clear(); if (saldos.length === 2) salvar(um, (b) => { b.conceito = "reaberta"; }); } const antes = mudou(um, dois); pedir(B, usarItem("c")(um, dois)); return [saldos.length, saldos.join(" "), doItem(ler(um), "c"), antes === mudou(um, dois), r.motivo]; };
    t.igual("duas unidades de três cargas: seis usos, e o sétimo não muda nada", usos(2, 3, 3), [6, "2:2 2:1 1:3 1:2 1:1 0:0", [0, 0], true, "Névoa acabou."]);
    t.igual("três de quatro, com duas na unidade em uso: dez", usos(3, 4, 2).slice(0, 3), [10, "3:1 2:4 2:3 2:2 2:1 1:4 1:3 1:2 1:1 0:0", [0, 0]]);
    t.igual("uma de uma: um; e a quantidade em branco conta como uma unidade", [usos(1, 1, 1).slice(0, 3), usos(null, 2, 2).slice(0, 3)], [[1, "0:0", [0, 0]], [2, ":1 0:0", [0, 0]]]);
    t.igual("conta antiga abaixo de zero, com unidades: as que restam estão cheias", usos(1, 3, -1).slice(0, 3), [3, "1:2 1:1 0:0", [0, 0]]);
    const vazia = usos(2, 3, 0); t.igual("unidade em uso vazia, sem saber por quê: recusado, nada é gasto nem recarregado", [vazia[0], vazia[2], vazia[3], /sem cargas/.test(vazia[4])], [0, [2, 0], true, true]);
    t.igual("  um pacote de munição não entra nessa regra", usos(2, 3, 0, { municaoDe: "leve" }).slice(0, 3), [2, "1:0 0:0", [0, 0]]);
    /* A devolução, com o uso atravessando a troca e a ficha mudada depois. */
    const op = usarItem("troca2")(um, dois), volta = (muda) => { const id = ate(op, um, dois, soUsou); if (muda) salvar(um, (b) => muda(b.itens.find((i) => i.id === "troca2"), b)); mestre({ tipo: "novaCena" }); const r = pedir(B, op, id); return [r.ok, doItem(ler(um), "troca2"), pedir(B, op, id).repetida, doItem(ler(um), "troca2")]; };
    const certo = (x) => [true, x, true, x];
    t.igual("devolver na passagem entre unidades: volta uma carga, uma vez", volta(), certo([2, 1]));
    t.igual("  a unidade nova já tinha sido usada: fica uma carga a mais, sem unidade a mais", volta((i) => { i.cargas.atual = 1; }), certo([1, 2]));
    t.igual("  tudo gasto depois, item apagado, ou outra unidade recebida", [volta((i) => { i.quantidade = 0; i.cargas.atual = 0; }), volta((i, b) => { b.itens = b.itens.filter((x) => x !== i); }), volta((i) => { i.quantidade = 2; })], [certo([1, 1]), certo([1, 1]), certo([3, 1])]);
  });
  await caso("quem recebe", async () => {
    const op = usarItem("cicatrizante")(um, dois), solta = (f) => bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: f, vincular: false }));
    let id = ate(op, um, dois, soUsou); solta(dois); let r = pedir(B, op, id); t.igual("saiu da campanha sem receber: o item volta, e a ficha dele não muda", [r.ok, resta(um, "cicatrizante"), ler(dois).recursos.pv.atual], [true, 1, 5]);
    id = ate(op, um, dois, osDois); solta(dois); r = pedir(B, op, id); t.igual("  saiu depois de receber: o item fica gasto, e o histórico mostra a cura", [r.ok, resta(um, "cicatrizante"), ler(dois).recursos.pv.atual, historico().length], [true, 0, 13, 1]);
    id = ate(op, um, dois, soUsou); solta(um); r = pedir(B, op, id); t.igual("  quem usou saiu: ninguém termina por ele", [r.ok, ler(dois).recursos.pv.atual, paradas().length], [false, 5, 0]);
    const anti = usarItem("anti_hemorragico")(um, dois); id = ate(anti, um, dois, soUsou); bom(pedir(B, usarItem("anti_hemorragico")(dois, dois))); r = pedir(B, anti, id); t.igual("N · quem receberia usou outro nesta cena: fica com um só, e o item volta", [r.ok, ler(dois).estado.armaduraTemp.length, resta(um, "anti_hemorragico")], [true, 1, 1]);
  });
  await caso("fichas mudadas", async () => {
    const op = usarItem("cicatrizante")(um, dois); let id = ate(op, um, dois, soUsou); salvar(um, (b) => { b.itens = b.itens.filter((i) => i.id !== "cicatrizante"); b.habilidades = b.habilidades.filter((h) => !/curandeiro/i.test(h.nome)); }); salvar(dois, (b) => { b.recursos.pv.atual = 28; }); G.roladorDeOrdem2 = () => 1; pedir(B, paradas()[0]);
    t.igual("L, S · item apagado, sem o Curandeiro, e o outro quase cheio: o total é o de antes, e a recuperação é a de agora", [ler(dois).recursos.pv.atual, doItem(ler(um), "cicatrizante")], [30, null]);
    t.igual("  no histórico", historico().map((h) => [h[2], h[3].map((p) => p[1])]), [[8, [6, 2, 2]]]);
    /* A repetição também para, com outra recuperação já gravada. */
    id = ate(op, um, dois, soUsou); salvar(dois, (b) => { b.recursos.pv.atual = 28; }); semExecucao(); let achou = false;
    for (let j = 1; j < 12 && !achou; j++) { restaurar(pronta); id = ate(op, um, dois, soUsou); salvar(dois, (b) => { b.recursos.pv.atual = 28; }); semExecucao(); ambiente.matarEm({ escritas: true, vez: j, perderBuffer: false }); pedir(B, op, id); ambiente.novaExecucao(); ambiente.removerGanchos(); semExecucao(); achou = ler(dois).recursos.pv.atual === 30 && !historico().length; }
    pedir(B, op, id); t.igual("  parada de novo depois de chegar: ainda diz 2", [achou, historico().map((h) => h[3].map((p) => p[1]))], [true, [[6, 2, 2]]]);
    const outro = usarItem("cicatrizante")(dois, um); id = ate(outro, dois, um, soRecebeu); salvar(dois, (b) => { b.itens.find((i) => i.id === "cicatrizante").quantidade = 0; }); const r = pedir(B, outro, id); t.igual("só quem recebeu tinha gravado, e o item já não está lá: termina, sem quantidade negativa nem outra cura", [r.ok, resta(dois, "cicatrizante"), ler(um).recursos.pv.atual], [true, 0, 13]);
  });
  await caso("combate", async () => {
    restaurar(PADRAO); semExecucao(); mestre({ tipo: "iniciarCombate", personagens: [um, dois], antecipar: false }); for (let i = 0; i < 6 && !estado().combate.rodada; i++) mestre({ tipo: "proximaRodada" }); semExecucao(); pronta = fotografar();
    const op = usarItem("cicatrizante")(um, dois), acoes = () => estado().combate.declaracoes.filter((d) => d.acao === "habilidade" && d.usada).length;
    let id = ate(op, um, dois, soUsou), r = pedir(B, op, id); t.igual("M · na mesma rodada: uma ação, uma cura", [r.ok, acoes(), ler(dois).recursos.pv.atual, pedir(B, op, id).repetida, acoes()], [true, 1, 13, true, 1]);
    id = ate(op, um, dois, soUsou); mestre({ tipo: "encerrarCombate" }); mestre({ tipo: "iniciarCombate", personagens: [um, dois], antecipar: false }); r = pedir(B, op, id); t.igual("  outro combate no meio: a cura chega, e nenhuma ação dele é gasta", [r.ok, ler(dois).recursos.pv.atual, acoes()], [true, 13, 0]);
    pronta = PADRAO;
  });
  await caso("permissões", async () => {
    const op = usarItem("cicatrizante")(um, dois), id = ate(op, um, dois, soUsou), p = paradas()[0]; const nega = [pedir(C, op, id), pedir(C, p), pedir(C, op)];
    t.igual("U · outra conta não vê nem termina, nem com o id da ação", [paradas(C).length, nega.map((x) => x.ok), ler(dois).recursos.pv.atual], [0, [false, false, false], 5]);
    bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(C)] })); const r = pedir(B, p); t.igual("  quem perdeu o acesso à campanha também não", [r.ok, linhasDe("CAMPANHA_ROLAGENS").length], [false, 0]);
  });
  await caso("uso novo", async () => {
    restaurar(pronta); semExecucao(); G.roladorDeOrdem2 = DADOS; const op = usarItem("cicatrizante")(um, dois), id = oid(); bom(pedir(B, op, id)); ambiente.cache.clear(); const antes = [mudou(um, dois)], de = pedir(B, op, id), novo = pedir(B, op), fim = pedir(B, Object.assign({}, op, { retomar: "nao-existe-0001" })); 
    t.igual("J, P · resposta perdida e cache vazio: nada de novo; um uso novo do que acabou é recusado inteiro; e “Terminar” sem pendência não usa nada", [de.repetida, novo.ok, /acabou/.test(novo.motivo), fim.ok, mudou(um, dois) === antes[0]], [true, false, true, false, true]);
    const tres = usarItem("tres")(um, dois), idT = ate(tres, um, dois, soUsou), p = paradas()[0]; mestre({ tipo: "novaCena" }); bom(pedir(B, tres)); t.igual("em outra cena, usar de novo é outro uso, e a pendência continua à parte", [resta(um, "tres"), paradas().length], [1, 1]);
    bom(pedir(B, p)); const k = pedir(B, p); t.igual("K · “Terminar” em duas telas: uma vez, sem gastar outra unidade", [resta(um, "tres"), k.repetida, paradas().length, historico().length, idT.length > 0], [1, true, 0, 2, true]);
    restaurar(pronta); semExecucao(); bom(pedir(B, usarItem("cicatrizante")(um, um))); t.igual("Q · em si: cura e gasta, uma vez", [ler(um).recursos.pv.atual, resta(um, "cicatrizante"), historico().length], [13, 0, 1]);
  });
}
G.roladorDeOrdem2 = original;
t.fim();
