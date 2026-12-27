/* =====================================================================
   R.A.M.A. — testes de Ordem II: as ferramentas que o Mestre monta
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem2-ferramentas-mestre.js

   Pergunta e resposta, efeito em grupo e encontro em etapas e ondas,
   montados na mesa pelo Mestre.
   Dados: fila combinada (nada ao acaso). Conteúdo sintético.
   ===================================================================== */

const ARQUIVOS = ["catalogo", "gamma", "regras", "motor", "mesa", "ameacas", "procedimentos", "evolucao", "paranormal"].map((n) => "js/ordem2/" + n + ".js");
globalThis.window = globalThis;
for (const c of ARQUIVOS) (0, eval)(await Deno.readTextFile(new URL("../" + c, import.meta.url)));

let passaram = 0; const falhas = [];
const grupo = (x) => console.log("\n" + x);
const ok = (nome, c, d) => { if (c) { passaram++; console.log("  ok   " + nome); } else { falhas.push(nome); console.log("  FALHOU " + nome + (d ? "  " + d : "")); } };
const igual = (n, a, b) => ok(n, JSON.stringify(a) === JSON.stringify(b), "obtido " + JSON.stringify(a) + ", esperado " + JSON.stringify(b));

const K = globalThis.RAMAOrdem2Catalogo, R = globalThis.RAMAOrdem2, ME = globalThis.RAMAOrdem2Mesa, P = globalThis.RAMAOrdem2Proc, A = globalThis.RAMAOrdem2Ameacas;
const copia = (x) => JSON.parse(JSON.stringify(x));
const MESTRE = { mestre: true, pode: [] }, jog = (...ids) => ({ mestre: false, pode: ids });
const fila = (...v) => { const f = (n) => { if (!v.length) throw new Error("fila vazia (d" + n + ")"); const x = v.shift(); if (x > n) throw new Error(x + " não cabe num d" + n); return x; }; f.sobra = v; return f; };
const nada = (n) => { throw new Error("rolou sem esperar (d" + n + ")"); };
const um = () => 1;
function mesa(...nomes) {
  const fichas = {};
  nomes.forEach((k) => { fichas[k] = { nome: k.toUpperCase(), bloco: R.dePreset(K.PRESETS[0].id) }; });
  return { estado: copia(ME.normalizar(ME.estadoVazio("contemporaneo"))), fichas };
}
/* Como o servidor: lê o JSON, normaliza, aplica e só grava se deu certo. */
const lido = (m) => ME.normalizar(copia(m.estado));
function op(m, o, papel, rolar) {
  const e = lido(m), fs = copia(m.fichas);
  Object.keys(fs).forEach((k) => { fs[k].bloco = R.normalizar(fs[k].bloco); });
  const r = ME.aplicar(e, fs, o, papel || MESTRE, rolar || nada, {});
  if (r.ok) { m.estado = copia(e); m.fichas = copia(fs); }
  return r;
}
const vista = (m, ...ids) => ME.vista(lido(m), jog(...ids), {});
const tx = (r) => (r.eventos || []).map((x) => x.texto).join(" | ") + (r.motivo || "");
const pv = (m, k) => m.fichas[k].bloco.recursos.pv.atual;

/* =================================================================== */
grupo("Pergunta e resposta");
{
  const m = mesa("ana", "bia");
  const criar = (config, segredo, extra) => op(m, { tipo: "desafioMestre", acao: "criar", desafio: Object.assign({ tipo: "resposta", nome: "Porta", publico: true, config, segredo }, extra || {}) });
  const ultimo = () => m.estado.proc.desafios.slice(-1)[0];
  const responder = (d, o, quem = "ana", rolar) => op(m, Object.assign({ tipo: "desafioAgir", id: d.id, acao: "responder", quem }, o), jog(quem), rolar);
  ok("sem pergunta, sem resposta ou com dano inválido: recusado, nada criado", [criar({}, { aceitas: ["x"] }), criar({ pergunta: "?" }, {}), criar({ pergunta: "?", falha: { dano: "muito" } }, { aceitas: ["x"] })].every((r) => !r.ok && r.motivo) && !m.estado.proc.desafios.length);
  const semDuas = criar({ modo: "opcoes", pergunta: "?", opcoes: ["Sol"] }, { certas: ["Sol"] }), fora = criar({ modo: "opcoes", pergunta: "?", opcoes: ["Sol", "Lua"] }, { certas: ["Mar"] });
  ok("opções: pede duas, e a combinação só usa as da lista", /duas opções/.test(semDuas.motivo) && /opções da lista/.test(fora.motivo));

  criar({ pergunta: "Quem veio?", max: 3, falha: { dano: "1d6", tipo: "fisico", texto: "Um choque." }, aoResolver: "A porta abre" }, { aceitas: ["O Corvo", "ave-negra"] });
  const d = ultimo(), v0 = JSON.stringify(vista(m, "ana"));
  ok("quem joga vê a pergunta e o limite, nunca a resposta nem o dano", v0.includes("Quem veio?") && !/corvo|ave-negra|segredo|aceitas|1d6|choque/i.test(v0), v0.slice(0, 200));
  const antes = pv(m, "ana"), r1 = responder(d, { texto: "gato" }, "ana", fila(4));
  ok("errar conta, tira o dano combinado e diz o texto", r1.ok && pv(m, "ana") === antes - 4 && /Um choque/.test(tx(r1)) && ultimo().dados.erros === 1, tx(r1) + " " + pv(m, "ana") + "/" + antes);
  ok("vazio não gasta tentativa", !responder(d, { texto: "  " }).ok && ultimo().dados.erros === 1);
  const r2 = responder(d, { texto: "o  CORVÓ" });
  ok("acerta sem ligar para maiúscula, acento e espaço", r2.ok && ultimo().estado === "vencido" && /A porta abre/.test(tx(r2)), tx(r2));
  ok("resolvido, não aceita outra", !responder(d, { texto: "gato" }).ok);

  criar({ pergunta: "Código?", max: 2 }, { aceitas: ["1,5"] });
  const c = ultimo();
  responder(c, { texto: "15" });
  igual("números não se confundem: 15 não é 1,5", [ultimo().estado, ultimo().dados.erros], ["aberto", 1]);
  responder(c, { texto: "2" }, "bia");
  ok("o limite é da pergunta, de todos juntos; depois, ninguém tenta", ultimo().estado === "bloqueado" && !responder(c, { texto: "1,5" }).ok);
  op(m, { tipo: "desafioMestre", id: c.id, acao: "reabrir" });
  ok("reabrir zera os erros", ultimo().estado === "aberto" && responder(c, { texto: "1,5" }).ok && ultimo().estado === "vencido");

  criar({ pergunta: "Nome?", bloqueio: { erros: 2, rodadas: 1 } }, { aceitas: ["sim"] });
  const b = ultimo();
  responder(b, { texto: "a" }); responder(b, { texto: "b" });
  const preso = responder(b, { texto: "sim" });
  ok("trava depois de dois erros, até o fim da rodada seguinte", !preso.ok && /fim da rodada 2/.test(preso.motivo) && vista(m, "ana").proc.desafios.slice(-1)[0].dados.ate === 2, tx(preso));
  op(m, { tipo: "encerrarRodada", rodada: 1 }); ok("  na 2ª ainda travado", !responder(b, { texto: "sim" }).ok);
  const naCena = copia(m);
  op(m, { tipo: "encerrarRodada", rodada: 2 }); ok("  na 3ª destrava", responder(b, { texto: "sim" }).ok && ultimo().estado === "vencido");
  m.estado = naCena.estado; m.fichas = naCena.fichas;
  op(m, { tipo: "novaCena", nome: "Outra", cenaTipo: "livre" });
  ok("  a cena nova recomeça as rodadas e solta a trava", responder(b, { texto: "sim" }).ok);

  criar({ modo: "opcoes", ordenado: true, pergunta: "A ordem?", opcoes: ["Sol", "Lua", "Mar"] }, { certas: ["Lua", "Sol"] });
  const o = ultimo(), vo = vista(m, "ana").proc.desafios.slice(-1)[0];
  ok("com ordem: as opções aparecem como foram escritas, sem dizer quantas são", JSON.stringify(vo.config.opcoes) === '["Sol","Lua","Mar"]' && !JSON.stringify(vo).includes("certas"));
  responder(o, { escolhas: ["Sol", "Lua"] }); const aberto = ultimo().estado; responder(o, { escolhas: ["Lua", "Sol"] });
  igual("  a ordem trocada erra; a certa resolve", [aberto, ultimo().estado], ["aberto", "vencido"]);
  criar({ modo: "opcoes", pergunta: "Quais?", opcoes: ["Sol", "Lua", "Mar"] }, { certas: ["Lua", "Sol"] });
  const s = ultimo();
  responder(s, { escolhas: ["Lua", "Sol", "Mar"] }); const resto = ultimo().estado; responder(s, { escolhas: ["Sol", "Lua"] });
  igual("  sem ordem: marcar tudo erra; só as certas resolvem", [resto, ultimo().estado], ["aberto", "vencido"]);
  criar({ pergunta: "Oculta?" }, { aceitas: ["x"] }, { publico: false });
  ok("ainda oculta: não aparece nem aceita resposta de quem joga", !JSON.stringify(vista(m, "ana")).includes("Oculta?") && !responder(ultimo(), { texto: "x" }).ok);
  ok("só o Mestre cria", !op(m, { tipo: "desafioMestre", acao: "criar", desafio: {} }, jog("ana")).ok);
}

/* =================================================================== */
grupo("Efeito em grupo");
{
  const m = mesa("ana", "bia", "caio");
  const salvar = (dado, extra) => op(m, Object.assign({ tipo: "preparadoSalvar", que: "efeito", dado }, extra || {}));
  const l = () => m.estado.proc.preparados.efeitos;
  ok("sem nome, sem efeito ou com dano inválido: recusado", [{ dano: "1d6" }, { nome: "Nada" }, { nome: "X", dano: "2x" }, { nome: "X", dano: "99d6" }].every((x) => !salvar(x).ok) && !l().length);
  const r = salvar({ nome: "Desabamento", pericia: "acrobacia", dt: 40, dano: "2d6", sucesso: "metade", caido: true, abrigo: 6 });
  ok("guardado na campanha, com versão", r.ok && l().length === 1 && l()[0].versao === 1, tx(r));
  const ef = l()[0];
  ok("quem joga não recebe a lista", !/Desabamento|preparados/.test(JSON.stringify(vista(m, "ana"))));
  ok("quem joga não guarda, não remove e não aplica", [{ tipo: "preparadoSalvar", que: "efeito", dado: ef }, { tipo: "preparadoRemover", que: "efeito", id: ef.id }, { tipo: "efeitoEmGrupo", efeito: ef.id, alvos: ["ana"] }].every((o) => !op(m, o, jog("ana"), um).ok));
  const antes = ["ana", "bia", "caio"].map((k) => pv(m, k));
  ok("ninguém marcado não vira todos", !op(m, { tipo: "efeitoEmGrupo", efeito: ef.id, alvos: [] }, MESTRE, um).ok && !op(m, { tipo: "efeitoEmGrupo", efeito: ef.id }, MESTRE, um).ok);
  const ap = op(m, { tipo: "efeitoEmGrupo", efeito: ef.id, alvos: ["ana", "bia"] }, MESTRE, um);
  igual("falhando: dano inteiro e caído, só em quem foi marcado", [["ana", "bia", "caio"].map((k, i) => antes[i] - pv(m, k)), m.fichas.ana.bloco.estado.caido, m.fichas.caio.bloco.estado.caido === true], [[2, 2, 0], true, false]);
  ok("  cada um com o próprio teste no registro", ap.rolagens.length === 2);
  salvar(Object.assign({}, ef, { dt: 2 }), { de: "1" });
  igual("editar troca a mesma entrada e sobe a versão", [l().length, l()[0].versao, l()[0].dt], [1, 2, 2]);
  const velho = salvar(Object.assign({}, ef, { nome: "Antigo" }), { de: "1" });
  ok("a edição de uma tela atrasada é recusada como conflito", !velho.ok && velho.conflito === true && l()[0].nome === "Desabamento");
  ok("  e a remoção também", op(m, { tipo: "preparadoRemover", que: "efeito", id: ef.id, de: "1" }).conflito === true && l().length === 1);
  const p0 = pv(m, "caio"); op(m, { tipo: "efeitoEmGrupo", efeito: ef.id, alvos: ["caio"] }, MESTRE, (n) => n === 6 ? 3 : n);
  igual("passando: metade do dano, sem cair", [p0 - pv(m, "caio"), m.fichas.caio.bloco.estado.caido === true], [3, false]);
  salvar({ nome: "Maré", pericia: "", dano: "3", danoTipo: "emocional" });
  const pd0 = m.fichas.caio.bloco.recursos.pd.atual, rs = op(m, { tipo: "efeitoEmGrupo", efeito: l()[1].id, alvos: ["caio"] });
  ok("sem teste: atinge direto, no PD", rs.ok && m.fichas.caio.bloco.recursos.pd.atual === pd0 - 3 && !rs.rolagens.length, tx(rs));
  m.fichas.bia.bloco.estado.morto = true;
  ok("quem morreu não é atingido", !op(m, { tipo: "efeitoEmGrupo", efeito: l()[1].id, alvos: ["bia"] }).ok);
  for (let i = 0; i < 12; i++) salvar({ nome: "E" + i, dano: "1" });
  ok("o limite recusa em vez de cortar", l().length === 12 && !salvar({ nome: "Sobra", dano: "1" }).ok);
  ok("remover", op(m, { tipo: "preparadoRemover", que: "efeito", id: ef.id }).ok && l().length === 11 && !op(m, { tipo: "preparadoRemover", que: "efeito", id: ef.id }).ok);
}

/* =================================================================== */
grupo("Encontro em etapas e ondas");
{
  const m = mesa("ana", "bia");
  const salvar = (dado) => op(m, { tipo: "preparadoSalvar", que: "encontro", dado });
  const l = () => m.estado.proc.preparados.encontros, en = () => m.estado.proc.encontro;
  const npcs = () => m.estado.combate.participantes.filter((p) => p.tipo === "npc");
  const rodada = () => op(m, { tipo: "proximaRodada", rodada: m.estado.combate.rodada }, MESTRE, um);
  const cai = () => npcs().forEach((p) => { p.bloco.recursos.pv.atual = 0; p.bloco.estado.inconsciente = true; });
  const af = { ameaca: "afogado", contagem: "porPersonagem", quantidade: 1, primeira: 1, intervalo: 2, chegada: 1, maximo: 2 };
  ok("sem nome, sem etapa, etapa sem nome ou ameaça sem ficha: recusado", [{ etapas: [{ nome: "A" }] }, { nome: "X" }, { nome: "X", etapas: [{}] }, { nome: "X", etapas: [{ nome: "A", ondas: { ameaca: "nao-existe" } }] }, { nome: "X", etapas: [{ nome: "A", ondas: { ameaca: "ellen-trechend" } }] }].every((x) => !salvar(x).ok) && !l().length);
  salvar({ nome: "Cais", etapas: [{ id: "a", nome: "Chegada", texto: "LEMBRETE-DO-MESTRE", avanco: "rodadas", rodadas: 2 }, { id: "b", nome: "Maré alta", avanco: "derrotados", ondas: af }, { id: "c", nome: "Fuga", avanco: "mestre" }] });
  const x = l()[0], iniciar = { tipo: "encontro", acao: "iniciar", preparado: x.id };
  ok("guardado; sem combate não começa", x.etapas.length === 3 && /Inicie o combate/.test(op(m, iniciar).motivo) && !en());
  op(m, { tipo: "iniciarCombate", personagens: ["ana", "bia"], antecipar: false });
  const r = op(m, iniciar);
  ok("começa na primeira etapa; o lembrete é só do Mestre", r.ok && en().etapa === "a" && r.eventos.filter((y) => /LEMBRETE/.test(y.texto)).every((y) => y.privado), tx(r));
  const v = JSON.stringify(vista(m, "ana"));
  ok("quem joga vê o nome da etapa, e não o lembrete, as próximas nem as ondas", v.includes("Chegada") && !/Cais|LEMBRETE|Maré alta|Fuga|afogado|preparados/i.test(v));
  ok("outro não começa por cima", !op(m, iniciar).ok);
  rodada(); const ainda = en().etapa; const r3 = rodada();
  igual("depois de 2 rodadas passa sozinha, já com a 1ª onda (uma por personagem)", [ainda, en().etapa, npcs().length, m.estado.combate.rodada], ["a", "b", 2, 3]);
  ok("  e avisa quando agem", /a partir da rodada 4/.test(tx(r3)) && npcs().every((p) => p.chegaEm === 4), tx(r3));
  cai(); rodada();
  igual("caídos entre as ondas: espera a última", [en().etapa, npcs().length], ["b", 2]);
  rodada();
  igual("a 2ª onda vem na 3ª rodada da etapa, com nomes novos", [en().ondas.geradas.length, npcs().map((p) => p.nome)], [2, ["Afogado 1", "Afogado 2", "Afogado 3", "Afogado 4"]]);
  rodada(); const segura = en().etapa; cai(); rodada();
  igual("com inimigo de pé não passa; todos caídos depois da última, passa", [segura, en().etapa, en().ondas], ["b", "c", null]);
  const de = String(ME.daqui(lido(m), { tipo: "encontro" }).de);
  op(m, { tipo: "encontro", acao: "etapa", etapa: "b", de });
  igual("o Mestre volta uma etapa: as ondas recomeçam na hora", [en().etapa, en().ondas.geradas.length], ["b", 1]);
  ok("  a outra tela, atrasada, não repete a troca", op(m, { tipo: "encontro", acao: "etapa", etapa: "b", de }).conflito === true);
  ok("  etapa que não existe é recusada", !op(m, { tipo: "encontro", acao: "etapa", etapa: "zzz" }).ok);
  op(m, { tipo: "preparadoRemover", que: "encontro", id: x.id });
  ok("remover o guardado não mexe no que está em andamento", !l().length && en().ativo && en().config.nome === "Cais");
  const f = op(m, { tipo: "encerrarCombate" });
  ok("o fim do combate encerra o encontro", en() === null && /encerrado com o combate/.test(tx(f)) && !vista(m, "ana").proc.encontro, tx(f));

  /* Contagens. */
  const n = (o, pcs, num) => P.contagemDaOnda(Object.assign({ contagem: "porPersonagem", quantidade: 1 }, o), pcs, num);
  igual("contagem: por personagem, metade, fixa e crescente", [n({ quantidade: 2 }, 3, 1), n({ contagem: "metade" }, 5, 1), n({ contagem: "metade" }, 1, 1), n({ contagem: "fixa", quantidade: 4 }, 2, 1), n({ contagem: "fixa", quantidade: 4, crescente: true }, 2, 3)], [6, 2, 1, 4, 12]);

  /* Homebrew, e o combate cheio. */
  const ficha = copia(A.porId("afogado").ordem2);
  salvar({ nome: "Multidão", etapas: [{ id: "a", nome: "Cerco", ondas: { ameaca: "hb:1", contagem: "fixa", quantidade: 12, primeira: 1, intervalo: 1, chegada: 0 } }], fichas: { "hb:1": { nome: "Vulto", ordem2: ficha }, "hb:2": { nome: "Sobra", ordem2: ficha } } });
  igual("a ameaça do Homebrew vai copiada; a que ninguém usa, não", Object.keys(l()[0].fichas), ["hb:1"]);
  op(m, { tipo: "iniciarCombate", personagens: ["ana", "bia"] }); op(m, { tipo: "encontro", acao: "iniciar", preparado: l()[0].id });
  igual("entra com o nome dela", [npcs().length, npcs()[0].nome], [12, "Vulto 1"]);
  rodada(); const cheio = rodada();
  ok("o combate para nos 30 participantes, avisando o Mestre", m.estado.combate.participantes.length === 30 && cheio.eventos.some((y) => y.privado && /só 4 de 12/.test(y.texto)), m.estado.combate.participantes.length + " " + tx(cheio));
  const agora = op(m, { tipo: "encontro", acao: "ondaAgora" });
  ok("  sem lugar, a onda na hora é recusada", !agora.ok && /30 participantes/.test(agora.motivo));
  cai(); rodada();
  const nomes = npcs().map((p) => p.nome);
  ok("  os caídos de ondas dão lugar aos novos, sem nome repetido", npcs().filter((p) => p.bloco.recursos.pv.atual > 0).length === 12 && new Set(nomes).size === nomes.length && m.estado.combate.participantes.length === 30, nomes.join());
  op(m, { tipo: "encontro", acao: "ondas", valor: false }); const parado = npcs().length; rodada();
  igual("parar as ondas", npcs().length, parado);
  op(m, { tipo: "novaCena", nome: "Depois", cenaTipo: "livre" });
  ok("a cena nova encerra o encontro e guarda o preparado", en() === null && l().length === 1);

  const longo = "x".repeat(400), muitas = Array.from({ length: 8 }, (_, i) => ({ nome: "E" + i, texto: longo }));
  const rs = [1, 2, 3, 4].map((i) => salvar({ nome: "Longo " + i, etapas: muitas }));
  ok("o que não cabe na mesa é recusado, sem cortar nada", rs.some((y) => !y.ok && /espaço da mesa/.test(y.motivo)) && JSON.stringify(m.estado.proc.preparados).length <= 10000 && l().slice(1).every((y) => y.etapas.length === 8));
}

/* =================================================================== */
grupo("Campanhas gravadas antes destas ferramentas");
{
  const m = mesa("ana", "bia");
  const velha = copia(m.estado); delete velha.proc.preparados;
  const nv = ME.normalizar(copia(velha));
  ok("uma mesa gravada antes desta entrega abre com as listas vazias, igual no resto", JSON.stringify(nv.proc.preparados) === '{"efeitos":[],"encontros":[]}' && JSON.stringify(Object.assign({}, nv.proc, { preparados: 0 })) === JSON.stringify(Object.assign({}, ME.normalizar(copia(m.estado)).proc, { preparados: 0 })));
}

console.log("\n" + passaram + " ok, " + falhas.length + " falha(s).");
if (falhas.length) { console.log("Falharam:\n  " + falhas.join("\n  ")); Deno.exit(1); }
