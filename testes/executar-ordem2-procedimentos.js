/* =====================================================================
   R.A.M.A. — testes dos procedimentos de cena de Ordem II
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-ordem2-procedimentos.js

   O quadro, os desafios, as ferramentas da Ordo Realitas, a sobrecarga e
   os agarres com o que o MESTRE monta; as pistas ligadas a documentos; e
   as mesas gravadas no tempo das missões prontas, que o motor não tem
   mais (testes/fixtures/ordem2-mesas-antigas.json, dados inventados).
   Dados: uma FILA combinada, nada sorteado.
   ===================================================================== */

const ARQUIVOS = ["js/ordem2/catalogo.js", "js/ordem2/gamma.js", "js/ordem2/regras.js", "js/ordem2/motor.js", "js/ordem2/mesa.js", "js/ordem2/ameacas.js", "js/ordem2/procedimentos.js"];
globalThis.window = globalThis;
for (const caminho of ARQUIVOS) {
  const codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url));
  try { (0, eval)(codigo); } catch (e) { console.error(`Falhou ao carregar ${caminho}: ${e.message}\n${e.stack}`); Deno.exit(1); }
}

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const falhas = [];
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIM}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${nome}`); }
    else { falharam++; falhas.push(nome); console.log(`  ${VERMELHO}FALHOU${FIM} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIM}` : ""}`); }
  },
  igual(nome, obtido, esperado) { const ok = Object.is(obtido, esperado); t.ok(nome, ok, ok ? "" : `obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`); },
  iguais(nome, obtido, esperado) { const a = JSON.stringify(obtido), b = JSON.stringify(esperado); t.ok(nome, a === b, a === b ? "" : `obtido ${a}, esperado ${b}`); },
};

const K = globalThis.RAMAOrdem2Catalogo, R = globalThis.RAMAOrdem2, MO = globalThis.RAMAOrdem2Motor, ME = globalThis.RAMAOrdem2Mesa, P = globalThis.RAMAOrdem2Proc, A = globalThis.RAMAOrdem2Ameacas;
const PAC = globalThis.PACOTE_SINTETICO_ORDEM2;

function fila(...faces) {
  const q = faces.flat();
  const f = (n) => { if (!q.length) throw new Error("fila de dados vazia (d" + n + ")"); return q.shift(); };
  f.resta = () => q.length;
  return f;
}
const nada = (n) => { throw new Error("rolou sem esperar (d" + n + ")"); };
const MESTRE = { mestre: true, pode: [] };
const jog = (...ids) => ({ mestre: false, pode: ids });

/* Uma mesa como o servidor faz: normaliza, aplica e só grava se deu certo. */
const copia = (x) => JSON.parse(JSON.stringify(x));
function novaMesa(perfil, presets) {
  const fichas = {};
  (presets || []).forEach((id) => { fichas[id] = { nome: K.preset(id).nome, bloco: R.dePreset(id) }; });
  return { estado: ME.estadoVazio(perfil || "beta-vigilia"), fichas };
}
function operar(m, op, papel, rolar, extra) {
  const e = ME.normalizar(copia(m.estado)), fs = copia(m.fichas);
  const r = ME.aplicar(e, fs, op, papel || MESTRE, rolar || nada, extra || {});
  if (r.ok) { m.estado = copia(ME.normalizar(e)); m.fichas = fs; }
  return r;
}
const lido = (m) => ME.normalizar(copia(m.estado));
const vistaDe = (m, papel, ctx) => ME.vista(lido(m), papel, ctx);
function bl(m, pid) { return m.fichas[pid].bloco; }
const textos = (r) => (r.eventos || []).map((x) => x.texto).join(" | ") + (r.motivo || "");

/* =================================================================== */
t.grupo("Catálogo · fases, ferramentas, ameaças");
{
  t.iguais("três fases (Beta p. 18) e quatro (Beta pp. 32, 69)", [K.ORDEM_FASES_PADRAO, K.ORDEM_FASES_4], [["geral", "distancia", "corpo"], ["suporte", "distancia", "corpo", "final"]]);
  t.iguais("Defender-se vai para Suporte; Mover-se para Final (4 fases)", [K.faseDaAcao("defender", K.ORDEM_FASES_4), K.faseDaAcao("mover", K.ORDEM_FASES_4), K.faseDaAcao("defender", K.ORDEM_FASES_PADRAO)], ["suporte", "final", "geral"]);
  t.iguais("rádio: 6 → 0, 7–9 → 2, 10–12 → 3, 13+ → todos (Alpha p. 76)", [6, 7, 9, 10, 12, 13].map(K.falsosDoRadio), [0, 2, 2, 3, 3, "todos"]);
  t.iguais("UV 3 cargas, pó 5 (Alpha pp. 67, 69)", [K.FERRAMENTAS.uv.cargas, K.FERRAMENTAS.po.cargas], [3, 5]);
  const af = A.porId("afogado").ordem2, au = A.porId("aughisk").ordem2, cr = A.porId("cria-da-floresta").ordem2;
  t.iguais("Afogado (p. 33): PV 10, Físico d8, Atletismo d8, Luta d6, Garras RA+1", [af.pv, af.atributos.fisico, af.pericias.atletismo, af.pericias.luta, af.acoes[0].dano], [10, 8, 8, 6, 1]);
  t.iguais("Aughisk (p. 43): PV 40, Luta d10, Espada RA+4, Coice RA+3", [au.pv, au.pericias.luta, au.acoes[0].dano, au.acoes[1].dano], [40, 10, 4, 3]);
  t.iguais("Crias da Floresta (p. 71): PV 10, Físico d6, Garras RA+1", [cr.pv, cr.atributos.fisico, cr.acoes[0].dano], [10, 6, 1]);
  t.iguais("ameaças com a página do arquivo e a do texto", [af.fonte.pagina, af.fonte.paginaNoTexto, au.fonte.pagina, au.fonte.paginaNoTexto, cr.fonte.pagina, cr.fonte.paginaNoTexto], [33, 35, 43, 46, 71, 73]);
  t.ok("aughisk sem RD inventada (lacuna registrada)", au.rd === null && au.lacunas.length === 1);
  t.ok("Presença Aterradora sem NEX: Disciplina DT 10 reduz à metade", au.habilidades[0].motor.dt === 10 && au.habilidades[0].motor.sucesso.metade === true && !/NEX 35/.test(JSON.stringify(au.habilidades[0].motor)));
  t.ok("o Enigma de Medo não traz a solução no catálogo público", !/cr[aâ]nio|tocha/i.test(au.habilidades.find((h) => h.id === "enigma").texto));
  const npc1 = A.paraNpc(af, "Afogado 1"), npc2 = A.paraNpc(af, "Afogado 2");
  npc1.pv = 3;
  t.ok("cada ocorrência tem PV e ações próprios", npc2.pv === 10 && npc1.ataques !== npc2.ataques);
}

t.grupo("Fechadura · alto, baixo, exato (Alpha p. 24; Beta p. 16)");
{
  t.iguais("senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto", MO.respostaDaFechadura([3, 5, 2], [4, 5, 1]), ["baixo", "exato", "alto"]);
  t.iguais("tentativas por rodada pelo Crime: d4 1 … d12 5", [4, 6, 8, 10, 12].map(MO.tentativasDeDestrancar), [1, 2, 3, 4, 5]);
}

const ESCRITORIO = { id: "escritorio", nome: "Escritório abandonado", descricao: "Papéis no chão.", revelado: true, contextual: "SEGREDO-CONTEXTO", notaPrivada: "SEGREDO-NOTA",
  pistas: [{ id: "carta", pericias: ["percepcao"], dt: 4, texto: "Uma carta rasgada.", documentoId: "doc-carta" }, { id: "data", pericias: ["mestre"], dt: 0, texto: "SEGREDO-DATA" }],
  ferramentas: { uv: { texto: "Uma digital brilha." }, emf: { texto: "" }, laboratorio: { texto: "É tinta comum.", sequencia: 5 }, radio: { conjuntos: ["saia daqui", "a porta"], falsos: ["FALSO um", "FALSO dois", "FALSO três"] } } };
const comPonto = (...presets) => { const m = novaMesa("contemporaneo", presets); operar(m, { tipo: "ponto", ponto: ESCRITORIO }); return m; };

t.grupo("Quadro · o ponto do Mestre se basta (criar, editar, reabrir)");
{
  const m = comPonto("alan", "val");
  const ponto = () => lido(m).investigacao.pontos[0];
  const criado = JSON.stringify(ponto());
  operar(m, { tipo: "revelarPonto", id: "escritorio", revelado: false });
  operar(m, { tipo: "revelarPonto", id: "escritorio", revelado: true });
  operar(m, { tipo: "encerrarRodada", rodada: 1 });
  operar(m, { tipo: "ferramentaPosse", ferramenta: "uv", personagem: "alan" });
  t.igual("G · outras ações da mesa não mexem no ponto", JSON.stringify(ponto()), criado);
  const rev = Object.assign(copia(ponto()), { descricao: "Papéis e uma cadeira." }); rev.pistas[0].texto = "Uma carta, colada.";
  operar(m, { tipo: "ponto", ponto: rev });
  operar(m, { tipo: "relatorio", quem: "alan", campo: K.RELATORIO[0].id, texto: "x", v: 0 }, jog("alan"));
  t.iguais("  editado, fica como o Mestre deixou, com a ligação e as leituras", [ponto().descricao, ponto().pistas[0].texto, ponto().pistas[0].documentoId, Object.keys(ponto().ferramentas).sort().join()], ["Papéis e uma cadeira.", "Uma carta, colada.", "doc-carta", "laboratorio,radio,uv"]);
  t.igual("  abrir de novo não tira nada", JSON.stringify(ME.normalizar(copia(lido(m)))), JSON.stringify(lido(m)));
  const vj = JSON.stringify(vistaDe(m, jog("alan"), { documentos: {} }));
  t.ok("a vista não traz contexto, nota, pista por descobrir, leitura nem documento", vj.includes("Escritório abandonado") && !/SEGREDO|doc-carta|digital brilha|FALSO|Uma carta/.test(vj));
  const inv = operar(m, { tipo: "investigar", quem: "val", ponto: "escritorio", pericia: "percepcao", modo: "nada" }, jog("val"));
  t.ok("investigar acha a pista pela perícia", inv.ok && lido(m).investigacao.descobertas.val.some((d) => d.pista === "carta"), textos(inv));
  const g1 = operar(m, { tipo: "revelarPista", ponto: "escritorio", pista: "data", para: "grupo" }), g2 = operar(m, { tipo: "revelarPista", ponto: "escritorio", pista: "data", para: "grupo" });
  t.ok("revelar ao grupo vale uma vez", g1.ok && !g2.ok && vistaDe(m, jog("alan"), {}).proc.grupo.length === 1);
}

t.grupo("Pistas ligadas a documentos");
{
  const m = comPonto("alan", "val");
  const q = { ponto: "escritorio", pista: "carta" };
  const so = operar(m, Object.assign({ tipo: "revelarPista", para: ["alan"] }, q));
  t.ok("Q · revelar sem pedir não compartilha nada", so.ok && so.documentos.length === 0);
  const semAcesso = JSON.stringify(vistaDe(m, jog("alan"), { documentos: {} }));
  t.ok("  sem acesso ao documento, nem sinal dele", semAcesso.includes("Uma carta rasgada") && !/documento|doc-carta/i.test(semAcesso));
  t.iguais("P · com acesso, a pista traz o id e o nome", vistaDe(m, jog("alan"), { documentos: { "doc-carta": "Carta do Zelador" } }).investigacao.descobertas.alan[0].documento, { id: "doc-carta", nome: "Carta do Zelador" });
  const vj = vistaDe(m, jog("alan"), { documentos: {} });
  t.igual("  a tela de quem joga (sem as pistas do ponto) procura a ligação sem quebrar", ME.documentoDaPista(vj, vj.investigacao.descobertas.alan[0]), "");
  t.ok("  sem a lista de documentos (jogo local), também nada", !/documento/i.test(JSON.stringify(vistaDe(m, jog("alan")))));
  const c = operar(m, Object.assign({ tipo: "revelarPista", para: ["val"], compartilhar: true, documentoId: "doc-carta" }, q));
  t.iguais("R · compartilhar ao revelar: só quem recebe", c.documentos, [{ documentoId: "doc-carta", personagens: ["val"] }]);
  const outro = operar(m, Object.assign({ tipo: "compartilharDocumento", para: ["alan"], documentoId: "doc-velho" }, q));
  t.ok("  a tela mostrava outro documento: conflito, nada compartilhado", !outro.ok && outro.conflito === true);
  t.iguais("  compartilhar depois, com quem já tem a pista", operar(m, Object.assign({ tipo: "compartilharDocumento", para: ["alan"], documentoId: "doc-carta" }, q)).documentos, [{ documentoId: "doc-carta", personagens: ["alan"] }]);
  const n = comPonto("alan", "val");
  t.ok("  quem não tem a pista não entra", !operar(n, Object.assign({ tipo: "compartilharDocumento", para: ["alan"], documentoId: "doc-carta" }, q)).ok);
  t.ok("  quem joga não compartilha", !operar(m, Object.assign({ tipo: "compartilharDocumento", para: ["alan"], documentoId: "doc-carta" }, q), jog("alan")).ok);
  const trocado = copia(lido(m).investigacao.pontos[0]); trocado.pistas[0].documentoId = "doc-novo";
  operar(m, { tipo: "ponto", ponto: trocado });
  t.igual("trocar a ligação vale para quem já descobriu", vistaDe(m, jog("alan"), { documentos: { "doc-novo": "Outra", "doc-carta": "Carta" } }).investigacao.descobertas.alan[0].documento.id, "doc-novo");
  trocado.pistas[0].documentoId = ""; operar(m, { tipo: "ponto", ponto: trocado });
  t.ok("tirar a ligação também; o texto da pista fica", !vistaDe(m, jog("alan"), { documentos: { "doc-novo": "Outra", "doc-carta": "Carta" } }).investigacao.descobertas.alan[0].documento && lido(m).investigacao.descobertas.alan[0].texto === "Uma carta rasgada.");
  t.iguais("  sem ligação à vista, quais documentos ler", ME.documentosLigados(lido(novaMesa("contemporaneo", ["alan"]))), []);
}

t.grupo("Desafios montados pelo Mestre");
{
  const m = novaMesa("contemporaneo", ["alan", "val", "rhiona"]);
  const novo = (d) => { const r = operar(m, { tipo: "desafioMestre", acao: "criar", desafio: Object.assign({ publico: true }, d) }, MESTRE, () => 1); return r.ok ? lido(m).proc.desafios.slice(-1)[0].id : r; };
  const de = (id) => lido(m).proc.desafios.find((d) => d.id === id);
  const cofre = novo({ tipo: "destrancar", nome: "Cofre", config: { dados: 3, faces: 6, max: 3 }, segredo: { senha: [3, 5, 2] } });
  const r1 = operar(m, { tipo: "desafioAgir", id: cofre, acao: "tentar", quem: "alan", valores: [4, 5, 1] }, jog("alan"));
  t.iguais("tranca 3-5-2, tentativa 4-5-1 → baixo, exato, alto", r1.resultado.resposta, ["baixo", "exato", "alto"]);
  t.ok("  a senha não vai ao jogador", !/segredo|"senha"|\[3,5,2\]/.test(JSON.stringify(vistaDe(m, jog("alan")))));
  const porta = novo({ tipo: "arrombar", nome: "Porta", config: { dt: 7, pa: 10 } });
  const pv0 = bl(m, "val").recursos.pv.atual;
  operar(m, { tipo: "desafioAgir", id: porta, acao: "tentar", quem: "val", confirmar: true }, jog("val"), fila(6, 5));
  t.iguais("arrombar gasta 1 PV e soma a RA", [bl(m, "val").recursos.pv.atual, de(porta).dados.pa], [pv0 - 1, 6]);
  const cel = novo({ tipo: "hackSocial", nome: "Celular", config: { perguntas: ["Nome da mãe?", "Ano?"], necessarias: 2 }, segredo: { respostas: [["Fulana de Tal"], ["1999"]] } });
  const errou = operar(m, { tipo: "desafioAgir", id: cel, acao: "responder", quem: "val", pergunta: 0, resposta: "gato" }, jog("val"));
  t.ok("hack social: a resposta errada conta (com as tentativas da Intuição)", errou.ok && de(cel).por.val.erros === 1 && de(cel).por.val.tentativas > 0, textos(errou));
  operar(m, { tipo: "desafioAgir", id: cel, acao: "responder", quem: "rhiona", pergunta: 0, resposta: "fulana de tal" }, jog("rhiona"));
  operar(m, { tipo: "desafioAgir", id: cel, acao: "responder", quem: "rhiona", pergunta: 1, resposta: "1999" }, jog("rhiona"));
  t.igual("  duas certas abrem", de(cel).estado, "vencido");
  t.ok("  as respostas não vão ao jogador", !JSON.stringify(vistaDe(m, jog("val")).proc.desafios).includes("Fulana"));
  const esc = novo({ tipo: "equilibrio", nome: "Viga", config: { sucessos: 3, falha: { dano: "1d4" } } });
  operar(m, { tipo: "desafioAgir", id: esc, acao: "rolar", quem: "rhiona" }, jog("rhiona"), fila(2, 8));
  t.iguais("equilíbrio 2 e 8: caindo, e recarregar mantém", [de(esc).por.rhiona.caindo, de(esc).por.rhiona.d10.join()], [true, "2,8"]);
  const pedra = novo({ tipo: "sustentar", nome: "Portão", config: { dt: 7, porRodada: 1 } });
  const er = operar(m, { tipo: "desafioAgir", id: pedra, acao: "erguer", quem: "rhiona", confirmar: true }, jog("rhiona"), fila(6, 6));
  operar(m, { tipo: "desafioAgir", id: pedra, acao: "passar", quem: "alan" }, jog("alan"));
  t.ok("sustentar: ergue, e só uma pessoa passa por rodada", er.ok && !operar(m, { tipo: "desafioAgir", id: pedra, acao: "passar", quem: "val" }, jog("val")).ok);
}

t.grupo("Operações das missões prontas: recusa segura");
{
  const m = comPonto("alan"), antes = JSON.stringify(m.estado);
  const velhas = [{ tipo: "carregarCena", pacote: "x", cena: "y" }, { tipo: "descarregarCena" }, { tipo: "flag", chave: "a" }, { tipo: "anexo", id: "a" }, { tipo: "item", id: "a", com: "alan" },
    { tipo: "desafioMestre", acao: "criar", desafio: { tipo: "senha", nome: "Teclado" } }, { tipo: "encontro", acao: "bloqueio", pcs: [] }, { tipo: "encontro", acao: "iniciar" }, { tipo: "perseguicao", acao: "iniciar" },
    { tipo: "efeitoEmGrupo", efeito: "horror" }, { tipo: "compendium", acao: "marcar", quem: "alan", sinal: "a" }];
  const r = velhas.map((o) => operar(m, o));
  t.ok("todas recusadas com motivo, e nada muda", r.every((x) => !x.ok && x.motivo) && JSON.stringify(m.estado) === antes, r.map((x, i) => velhas[i].tipo + ":" + (x.ok ? "PASSOU" : x.motivo)).join(" | "));
}

t.grupo("Ferramentas da Ordo Realitas no ponto do Mestre");
{
  const m = comPonto("alan", "val");
  const posse = (f, p) => operar(m, { tipo: "ferramentaPosse", ferramenta: f, personagem: p });
  posse("uv", "alan");
  t.ok("quem não tem a ferramenta não usa", !operar(m, { tipo: "usarFerramenta", quem: "val", ferramenta: "uv", ponto: "escritorio" }, jog("val")).ok);
  const uv = operar(m, { tipo: "usarFerramenta", quem: "alan", ferramenta: "uv", ponto: "escritorio" }, jog("alan"));
  t.ok("UV mostra o texto do Mestre e gasta 1 de 3 cargas", uv.ok && /digital brilha/.test(uv.resultado.leitura.texto) && lido(m).proc.ferramentas.cargas.uv === 2);
  posse("emf", "alan");
  const emf = operar(m, { tipo: "usarFerramenta", quem: "alan", ferramenta: "emf", ponto: "escritorio" }, jog("alan"));
  t.ok("sem texto: sem reação", emf.ok && /[Ss]em reação/.test(emf.resultado.leitura.texto));
  posse("laser", "val");
  const lz = operar(m, { tipo: "usarFerramenta", quem: "val", ferramenta: "laser" }, jog("val"));
  t.ok("o laser aponta os pontos que têm leitura", lz.ok && /Escritório/.test(lz.resultado.leitura.texto), textos(lz));
  posse("radio", "alan");
  operar(m, { tipo: "usarFerramenta", quem: "alan", ferramenta: "radio", ponto: "escritorio", confirmar: true }, jog("alan"), fila(4, 4, Array(12).fill(1)));
  const leit = lido(m).investigacao.descobertas.alan.find((d) => d.ferramenta === "radio");
  t.ok("rádio 8: saem 2 falsas, ficam 3 frases", leit && leit.conjuntos.length === 3 && leit.conjuntos.filter((c) => /FALSO/.test(c)).length === 1, JSON.stringify(leit));
  posse("laboratorio", "alan");
  const lb = operar(m, { tipo: "usarFerramenta", quem: "alan", ferramenta: "laboratorio", ponto: "escritorio" }, jog("alan"));
  [1, 2, 3, 3, 4].forEach((v) => operar(m, { tipo: "laboratorio", id: lb.resultado.laboratorio, acao: "rolar" }, jog("alan"), fila(v)));
  const fim = operar(m, { tipo: "laboratorio", id: lb.resultado.laboratorio, acao: "concluir" }, jog("alan"));
  t.ok("laboratório: a sequência de 5 dados revela o resultado", fim.ok && fim.resultado.sucesso === true && lido(m).investigacao.descobertas.alan.some((d) => /tinta comum/.test(d.texto)), textos(fim));
  posse("compendium", "val");
  t.igual("sem licença, o compêndio não abre", vistaDe(m, jog("alan")).proc.compendium.acesso, false);
  operar(m, { tipo: "compendium", acao: "permitir", personagem: "alan" }, jog("val"));
  t.igual("quem carrega permite e o aliado consulta", vistaDe(m, jog("alan")).proc.compendium.acesso, true);
}

t.grupo("Afogar e escapar (Beta pp. 32–33) · dano no fim da rodada, uma vez");
{
  const f = novaMesa("beta-vigilia", ["rhiona"]);
  operar(f, { tipo: "iniciarCombate", personagens: ["rhiona"], antecipar: false });
  operar(f, { tipo: "adicionarAmeaca", ameaca: "afogado", quantidade: 1 });
  const af = lido(f).combate.participantes.find((p) => p.ameaca === "afogado");
  t.ok("ocorrência do Afogado com PV 10 e as duas ações", af.bloco.recursos.pv.max === 10 && af.ataques.length === 2);
  const afogar = af.ataques.find((a) => a.efeitos.indexOf("afogar") >= 0);
  operar(f, { tipo: "declarar", ator: af.id, acao: "agredirCorpo", alvo: "pc-rhiona", arma: afogar.id });
  ["geral", "geral", "distancia", "distancia"].forEach(() => operar(f, { tipo: "aplicarFase" }));
  operar(f, { tipo: "aplicarFase" }, MESTRE, fila(6, 5));
  const r2 = operar(f, { tipo: "aplicarFase" });
  t.ok("Afogar acerta: agarra, sem dano imediato", lido(f).proc.agarres.length === 1, textos(r2));
  const outra = operar(f, { tipo: "declarar", quem: "rhiona", acao: "agredirCorpo", alvo: af.id }, jog("rhiona"));
  t.ok("a vítima só pode tentar escapar", !outra.ok);
  const pv = bl(f, "rhiona").recursos.pv.atual;
  operar(f, { tipo: "proximaRodada", rodada: 1 }, MESTRE, fila(4));
  t.igual("fim da rodada: perde 1d6 (4)", bl(f, "rhiona").recursos.pv.atual, pv - 4);
  const rep = operar(f, { tipo: "proximaRodada", rodada: 1 }, MESTRE, fila(4));
  t.ok("repetir o fim da rodada: sem dano duplicado", !rep.ok && bl(f, "rhiona").recursos.pv.atual === pv - 4);
}

t.grupo("Mesas do tempo das missões prontas");
{
  const velhas = JSON.parse(await Deno.readTextFile(new URL("fixtures/ordem2-mesas-antigas.json", import.meta.url)));
  for (const nome of Object.keys(velhas)) {
    const e = ME.normalizar(copia(velhas[nome])), x = JSON.stringify(e);
    t.igual(nome + " · Y · abrir outra vez não tira nem repete nada", JSON.stringify(ME.normalizar(JSON.parse(x))), x);
    const meu = e.investigacao.pontos.find((p) => p.nome === "Escritório abandonado");
    t.iguais("  o que é do Mestre fica: ponto, pistas, nota, desafio e efeito", [meu.pistas.length, meu.notaPrivada, meu.revelado, e.proc.desafios.map((d) => d.nome).join(), e.proc.preparados.efeitos.map((f) => f.nome).join()], [2, "MINHA-NOTA", true, "Porta", "Fumaça"]);
    t.ok("  pista já descoberta fica", e.investigacao.descobertas.alan.some((d) => d.texto === "Uma carta rasgada."));
    t.ok("  a missão sai: sem pontos vazios, tabelas, encontro, perseguição ou esconderijo dela", e.investigacao.pontos.every((p) => p.nome && p.nome !== "?") && !e.proc.tabelas.length && !e.proc.encontro && !e.proc.perseguicao && !e.proc.esconderijo && !/pacote|sintetico|"flags"|"anexos"/.test(x), x.match(/.{60}(pacote|sintetico|"flags"|"anexos").{40}/)?.[0]);
    const m = { estado: copia(velhas[nome]), fichas: novaMesa("", ["alan", "val", "rhiona"]).fichas };
    const passos = [operar(m, { tipo: "ponto", ponto: ESCRITORIO }), operar(m, { tipo: "desafioAgir", id: e.proc.desafios[0].id, acao: "responder", quem: "alan", texto: "O corvo" }, jog("alan")), operar(m, { tipo: "encerrarRodada", rodada: lido(m).proc.rodada }, MESTRE, () => 1)];
    t.ok("F, H · a mesa segue: ponto novo, desafio do Mestre e a rodada", passos.every((r) => r.ok), passos.map(textos).join(" / "));
  }
  const sala = ME.normalizar(copia(velhas.sala));
  t.ok("a pista do grupo, a leitura e a pista solta têm texto próprio e ficam", sala.proc.grupo[0].texto === "Uma caixa tem fundo falso." && sala.investigacao.descobertas.alan.some((d) => d.ferramenta === "termometro") && sala.investigacao.descobertas.val[0].texto === "Uma pista só minha.");
  const editado = ME.normalizar(Object.assign(copia(velhas.sala), { investigacao: { pontos: [{ id: "p", origem: "pacote", nome: "Mesa da cozinha", descricao: "Texto do Mestre.", revelado: true, pistas: [{ id: "a", pericias: ["percepcao"], dt: 4, texto: "Condicionada.", requer: ["desafio:x"] }] }] } })).investigacao.pontos[0];
  t.iguais("ponto de missão que o Mestre reescreveu fica; dependia do que saiu, volta oculto", [editado.nome, editado.pistas[0].texto, editado.revelado], ["Mesa da cozinha", "Condicionada.", false]);
}

console.log(`\n${FORTE}${passaram} ok${FIM}, ${falharam ? VERMELHO : ""}${falharam} falha(s)${FIM}.`);
if (falharam) { console.log("Falharam:\n  " + falhas.join("\n  ")); Deno.exit(1); }
