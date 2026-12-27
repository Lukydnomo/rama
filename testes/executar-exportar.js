/* =====================================================================
   R.A.M.A. — testes da exportação em PDF e PNG (js/exportar/)
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-exportar.js

   Sem navegador: o canvas é um dublê que mede o texto por aproximação e
   anota cada fillText. Confere o nome dos arquivos, que cada sistema
   tem o seu modelo (e não um genérico), que o texto excedente vai para
   as páginas de continuação sem se perder, que a ficha não é alterada e
   a estrutura do PDF. Dados sintéticos (testes/exportar-amostras.js).
   ===================================================================== */

globalThis.window = globalThis;
globalThis.document = { currentScript: null, createElement: () => ({ style: {}, setAttribute() {}, appendChild() {} }) };
globalThis.navigator = globalThis.navigator || { onLine: true };
globalThis.location = globalThis.location || { search: "" };
const html = await Deno.readTextFile(new URL("../ficha/index.html", import.meta.url));
/* Os scripts da página da ficha até o modelo (js/ficha.js), sem as telas;
   depois o motor de exportação e os modelos. */
const daPagina = [...html.matchAll(/<script src="\.\.\/(js\/[^"]+)"><\/script>/g)].map((m) => m[1]);
const fim = daPagina.indexOf("js/validacao.js");
const ARQUIVOS = daPagina.slice(0, fim + 1).filter((c) => !/^js\/(tema\.js|interface\.js|densidade\.js|rede\.js)$/.test(c))
  .concat(["js/suplementos.js"])
  .concat(daPagina.filter((c) => c.startsWith("js/exportar/")))
  .concat(["testes/exportar-amostras.js"]);
for (const caminho of ARQUIVOS) {
  let codigo;
  try { codigo = await Deno.readTextFile(new URL("../" + caminho, import.meta.url)); }
  catch (e) { console.error(`Arquivo ausente: ${caminho}`); Deno.exit(1); }
  try { (0, eval)(codigo); }
  catch (e) { console.error(`Falhou ao carregar ${caminho}: ${e.message}`); Deno.exit(1); }
}

const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIMC = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(titulo) { console.log(`\n${FORTE}${titulo}${FIMC}`); },
  ok(nome, condicao, detalhe) {
    if (condicao) { passaram++; console.log(`  ${VERDE}ok${FIMC}   ${nome}`); }
    else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIMC} ${nome}${detalhe ? `  ${CINZA}${detalhe}${FIMC}` : ""}`); }
  },
  igual(nome, obtido, esperado) { t.ok(nome, obtido === esperado, obtido === esperado ? "" : `obtido ${JSON.stringify(obtido)}, esperado ${JSON.stringify(esperado)}`); },
};

/* --- o dublê do canvas --- */
function canvasDuble(w, h) {
  const textos = [], imagens = [];
  const ctx = {
    font: "10px sans-serif", fillStyle: "", strokeStyle: "", lineWidth: 1, textAlign: "left", textBaseline: "alphabetic", globalAlpha: 1, lineCap: "", lineJoin: "", letterSpacing: "0px",
    measureText(s) { const m = /(\d+(?:\.\d+)?)px/.exec(this.font); const px = m ? Number(m[1]) : 10; return { width: String(s).length * px * 0.52 }; },
    fillText(s, x, y) { textos.push({ s: String(s), x, y, font: this.font }); },
    setTransform() {}, scale() {}, translate() {}, rotate() {}, save() {}, restore() {}, clip() {},
    fillRect() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {}, arc() {}, ellipse() {}, rect() {}, roundRect() {},
    quadraticCurveTo() {}, bezierCurveTo() {}, fill() {}, stroke() {}, setLineDash() {}, drawImage(im) { imagens.push(im); },
    createLinearGradient() { return { addColorStop() {} }; },
  };
  return { width: w, height: h, textos, imagens, getContext() { return ctx; } };
}
const X = globalThis.RAMAExportar;
X._fabricaDeCanvas = canvasDuble;
function textoDe(doc) { return doc.paginas.map((p) => p.canvas.textos.map((x) => x.s).join("\n")).join("\n\f\n"); }

/* =================================================================== */
t.grupo("Nome dos arquivos");
{
  const info = { nome: "Helena Duarte", sistema: "ordem", data: new Date(2026, 10, 28), contaId: "A7F32", fichaId: "C9D81" };
  t.igual("PDF no formato do pedido", X.nomeDoArquivo(info, "pdf"), "Helena-Duarte_Ordem-I_2026-11-28_A7F32C9D81.pdf");
  t.igual("PNG página 1", X.nomeDoArquivo(info, "png", 1), "Helena-Duarte_Ordem-I_2026-11-28_A7F32C9D81_p01.png");
  t.igual("PNG página 3", X.nomeDoArquivo(info, "png", 3), "Helena-Duarte_Ordem-I_2026-11-28_A7F32C9D81_p03.png");
  t.igual("PNG página 12", X.nomeDoArquivo(info, "png", 12), "Helena-Duarte_Ordem-I_2026-11-28_A7F32C9D81_p12.png");
  const ruim = X.nomeDoArquivo({ nome: 'Zé  "o"  <Bravo>: 1/2? *Já*_|', sistema: "vampiro", data: new Date(2026, 0, 5), contaId: "DEBFC", fichaId: "6E6E0" }, "pdf");
  t.igual("caracteres proibidos no Windows somem, espaços viram hífen, acentos ficam", ruim, "Zé-o-Bravo-1-2-Já_Vampiro-V5_2026-01-05_DEBFC6E6E0.pdf");
  t.ok("nenhum caractere proibido no nome", !/[<>:"\/\\|?*\u0000-\u001f]/.test(ruim));
  t.igual("nome reservado do Windows vira o padrão", X.componente("CON"), "ficha");
  t.igual("nome vazio vira Personagem", X.nomeDoArquivo({ nome: "  ", sistema: "universal", data: new Date(2026, 1, 3), contaId: "AAAAA", fichaId: "BBBBB" }, "pdf"), "Personagem_Universal_2026-02-03_AAAAABBBBB.pdf");
  t.igual("data local com zeros", X.dataLocal(new Date(2026, 8, 7, 23, 59)), "2026-09-07");
  const sistemas = Object.keys(X.NOME_DO_SISTEMA);
  t.ok("todos os nove sistemas têm nome de arquivo", ["ordem", "ordem2", "oblivio", "vampiro", "goblins", "brutal", "tormenta20", "hda", "universal"].every((s) => sistemas.includes(s)));
  t.igual("os códigos de agente e de registro são os de RAMAUtil.codigoCurto", globalThis.RAMAUtil.codigoCurto("x").length, 5);
}

/* =================================================================== */
t.grupo("Um modelo por sistema");
const curtas = globalThis.RAMAExportarAmostras.todas(false);
const longas = globalThis.RAMAExportarAmostras.todas(true);
const ESPERADO = {
  ordem: ["ORDEM PARANORMAL", "PERÍCIAS", "ATAQUES", "Helena Duarte", "Acadêmico", "Combatente", "Aniquilador", "NEX 25%"],
  ordem2: ["ORDEM PARANORMAL RPG II", "PERÍCIAS", "ATRIBUTOS", "ALAN", "PV", "PD"],
  oblivio: ["Conhecimentos", "Fora de Ação", "Habilidade Principal:", "Dora Vasconcelos", "Motivação:", "Papel de Persona:"],
  vampiro: ["VAMPIRO", "ATRIBUTOS", "HABILIDADES", "DISCIPLINAS", "Iara Monteiro", "Brujah", "Humanidade", "Fome"],
  goblins: ["Ficha do Goblin", "FICHA DO GOBLIN", "Combate", "Habilidade", "Noção", "Vitalidade", "Equipamento", "Ferimentos:", "Gnarsh"],
  brutal: ["BRUTAL", "HABILIDADES:", "PILHA DE DADOS:", "PONTOS DE TENSÃO:", "DADO MARCADO:", "DADOS DE FUGA:", "SEQUELAS:", "Bia Teixeira", "Apito do treinador"],
  tormenta20: ["TORMENTA", "PERÍCIAS", "ATAQUES", "EQUIPAMENTO", "Sir Aldric", "FOR", "CAR"],
  hda: ["HORA DE AVENTURA", "ATRIBUTOS", "NÍVEIS DE SAÚDE", "PONTOS DE HERÓI", "PONTOS DE EXPERIÊNCIA", "DEFEITO", "PROEZAS", "EQUIPAMENTO", "HISTÓRICO", "ESTADO",
    "PERSONAGENS CONHECIDOS", "FEITIÇOS", "NOTAS", "DIÁRIO DE AVENTURAS", "TM & © Cartoon Network 2017", "Marcelina Vento", "MÚSCULOS", "Bruto", "Manopla de couro"],
  universal: ["Capitã Rhea", "NOME DO PERSONAGEM", "ATAQUES", "Exploradora", "Pistola de plasma"],
};
const orientacao = {};
for (const id of Object.keys(ESPERADO)) {
  let doc = null, erro = "";
  try { doc = X.gerar(curtas[id], { campanha: "Mesa sintética" }); } catch (e) { erro = e.message; }
  t.ok(`${id}: gera sem erro`, !!doc, erro);
  if (!doc) continue;
  t.igual(`${id}: usa o modelo do próprio sistema`, doc.sistema, id);
  const texto = textoDe(doc);
  const faltam = ESPERADO[id].filter((s) => !texto.includes(s));
  t.ok(`${id}: tem a cara da ficha de referência e os dados do personagem`, !faltam.length, "faltam: " + faltam.join(", "));
  orientacao[id] = doc.paginas[0].largura > doc.paginas[0].altura ? "paisagem" : "retrato";
}
t.igual("Oblívio é horizontal", orientacao.oblivio, "paisagem");
t.igual("Ordem II é horizontal", orientacao.ordem2, "paisagem");
t.ok("os demais são verticais", ["ordem", "vampiro", "goblins", "brutal", "tormenta20", "hda", "universal"].every((k) => orientacao[k] === "retrato"));
{
  const textos = Object.keys(ESPERADO).map((id) => textoDe(X.gerar(curtas[id], {})).split("\f")[0]);
  t.ok("as primeiras páginas dos nove sistemas são diferentes entre si", new Set(textos).size === 9);
}

/* =================================================================== */
t.grupo("Continuação: nada se perde");
for (const id of ["ordem", "oblivio", "hda", "universal"]) {
  const c = X.gerar(curtas[id], {}), l = X.gerar(longas[id], {});
  t.ok(`${id}: a ficha longa ganha páginas de continuação (${c.paginas.length} → ${l.paginas.length})`, l.paginas.length > c.paginas.length);
  const texto = textoDe(l);
  const notas = (longas[id].anotacoes.soltas || []).map((n) => n.titulo);
  t.ok(`${id}: todas as anotações aparecem`, notas.every((n) => texto.includes(n)), notas.filter((n) => !texto.includes(n)).join(", "));
}
{
  const texto = textoDe(X.gerar(longas.ordem, {}));
  const faltam = [];
  for (let i = 1; i <= 30; i++) if (!texto.includes("Habilidade extra " + i)) faltam.push(i);
  t.ok("Ordem: as 30 habilidades criadas à mão estão no documento", !faltam.length, faltam.join(","));
  const palavras = (globalThis.RAMAExportarAmostras.TEXTO_LONGO.trim().split(/\s+/));
  const contagem = texto.split(/\s+/).filter((p) => p === palavras[palavras.length - 1]).length;
  t.ok("Ordem: os textos longos saem inteiros (a última palavra aparece tantas vezes quanto foi escrita)", contagem >= 30 * 2 + 12 * 6, "contagem " + contagem);
  const u = textoDe(X.gerar(longas.universal, {}));
  const pecas = []; for (let i = 1; i <= 40; i++) if (!u.includes("Peça " + i)) pecas.push(i);
  t.ok("Universal: as 40 peças do equipamento estão no documento", !pecas.length, pecas.join(","));
  const tamanhos = X.gerar(longas.ordem, {}).paginas.flatMap((p) => p.canvas.textos.map((x) => Number((/(\d+(?:\.\d+)?)px/.exec(x.font) || [0, 0])[1])));
  t.ok("nenhum texto abaixo de 3,5 pt (legível impresso)", tamanhos.every((n) => n >= 3.5), Math.min(...tamanhos));
}

/* =================================================================== */
t.grupo("Hora de Aventura: a folha temática");
{
  const A = globalThis.RAMAExportarAmostras;
  const f = curtas.hda;
  const doc = X.gerar(f, {});
  const paginas = doc.paginas.map((p) => p.canvas.textos.map((x) => x.s));
  const p1 = paginas[0].join("\n"), p2 = paginas[1].join("\n"), resto = paginas.slice(2).map((p) => p.join("\n")).join("\n");
  t.ok("as duas páginas da folha original (aventureiro e diário) e as continuações depois", doc.paginas.length >= 3 && p1.includes("MÚSCULOS") && p2.includes("PERSONAGENS CONHECIDOS") && p2.includes("DIÁRIO"), doc.paginas.length + " páginas");
  t.ok("o crédito da arte em todas as páginas", paginas.every((p) => p.includes("TM & © Cartoon Network 2017")));
  const vm = X.modeloDe("hda").dados(f);
  const nosPaineis = vm.destaques.flatMap((a) => a.proezas.map((p) => p.titulo));
  t.ok("a proeza trocada por compra (inativa) não aparece nos painéis", !nosPaineis.includes("Amigável") && nosPaineis.includes("Apaixonado") && nosPaineis.includes("Bruto"), nosPaineis.join(", "));
  t.ok("…nem em linha nenhuma da página 1", !paginas[0].some((s) => s === "Amigável") && paginas[0].includes("Apaixonado"));
  t.ok("a compra ativa e a desfeita saem distintas", resto.includes("troca de Amigável por Apaixonado (10 XP)") && /ativa desde 18\/12\/2026/.test(resto) && resto.includes("Esperteza +1 (50 XP)") && resto.includes("desfeita em 18/12/2026 — não vale mais"));
  t.ok("o histórico narrativo fica na caixa Histórico da página 1", p1.includes("Cresceu na Floresta") && !p1.includes("Comprou:"));
  t.ok("o registro mecânico sai à parte, em «Registro da ficha»", resto.includes("REGISTRO DA FICHA") && resto.includes("Comprou: Troca Amigável por Apaixonado. (10 XP)"));
  t.ok("conhecidos, notas e diário na página 2", p2.includes("Princesa Jujuba") && p2.includes("Deve 3 moedas") && p2.includes("Dia 1: a masmorra"));
  t.ok("estado do livro e estado Homebrew pelo nome legível", p1.includes("Assustado") && p1.includes("Grudento de chiclete") && !/hbe-/.test(p1), paginas[0].filter((s) => /hbe-|Grudento|Assustado/.test(s)).join(" | "));
  t.ok("a duração dos estados aparece", p1.includes("cena") && p1.includes("2 turno(s)"));
  t.ok("saúde como na ficha: corações livres/capacidade", p1.includes("3/4"));
  t.ok("sem retrato, a nuvem avisa", p1.includes("Sem retrato"));
  const foto = { naturalWidth: 300, naturalHeight: 400, width: 300, height: 400 };
  const comFoto = X.gerar(f, { foto });
  t.ok("com retrato, a foto é desenhada na nuvem", comFoto.paginas[0].canvas.imagens.includes(foto) && !comFoto.paginas[0].canvas.textos.some((x) => x.s === "Sem retrato"));
  const arte = (w, h) => ({ naturalWidth: w, naturalHeight: h, width: w, height: h });
  const imagens = { logo: arte(800, 300), pergaminho: arte(900, 1270), moldura: arte(400, 400), caixa: arte(200, 200), divisoria: arte(654, 40), nuvem: arte(243, 191), jake: arte(116, 99),
    bmo: arte(65, 63), biscoito: arte(47, 43), medalhao: arte(60, 62), escudo: arte(45, 47), medalha: arte(40, 52), coracao: arte(27, 26), coracaoCheio: arte(27, 26) };
  let comArtes = null, erro = "";
  try { comArtes = X.gerar(f, { imagens }); } catch (e) { erro = e.message; }
  t.ok("com as artes carregadas, a folha usa as imagens (logo, moldura, corações…)", !!comArtes && ["logo", "moldura", "medalhao", "coracaoCheio", "nuvem"].every((k) => comArtes.paginas[0].canvas.imagens.includes(imagens[k])), erro);
  t.ok("…e o logo em imagem substitui o texto de reserva", !!comArtes && !comArtes.paginas[0].canvas.textos.some((x) => x.s === "HORA DE AVENTURA"));
  /* Ficha antiga: o histórico era a lista do registro. */
  const antiga = JSON.parse(JSON.stringify(f));
  antiga.hda.historico = [{ id: "a1", em: "2026-01-02T10:00:00Z", tipo: "teste", texto: "Registro de uma versão antiga" }];
  delete antiga.hda.registro;
  const docAntiga = X.gerar(antiga, {});
  const tA = docAntiga.paginas.map((p) => p.canvas.textos.map((x) => x.s).join("\n"));
  t.ok("ficha antiga: a lista do histórico vai para o registro, não para a caixa narrativa", !tA[0].includes("Registro de uma versão antiga") && tA.slice(2).join("\n").includes("Registro de uma versão antiga"));
  /* Personagem do mestre: sem pontos de Herói, uma vaga de estado. */
  const npc = JSON.parse(JSON.stringify(f));
  npc.hda.tipo = "secundaria"; npc.hda.estado.estados = [];
  const tN = X.gerar(npc, {}).paginas[0].canvas.textos.map((x) => x.s).join("\n");
  t.ok("personagem secundária: sem pontos de Herói (p. 212) e uma vaga de estado", tN.includes("Personagens do mestre não têm (p. 212)") && (tN.match(/• ESTADO •/g) || []).length === 1);
  /* Quatro atributos em destaque: quatro painéis lado a lado. */
  const quatro = JSON.parse(JSON.stringify(f));
  Object.assign(quatro.hda.atributos, { musculos: 4, maneirice: 4, esperteza: 4, cachola: 4 });
  const t4 = X.gerar(quatro, {}).paginas[0].canvas.textos.map((x) => x.s);
  t.ok("quatro destaques: quatro painéis com medalhão", ["MÚSCULOS", "MANEIRICE", "ESPERTEZA", "CACHOLA"].every((n) => t4.includes(n)), t4.filter((s) => /^[A-ZÚÇÃÉ]+$/.test(s)).join(","));
  /* Seis destaques (duas fileiras de painéis) e doze estados: nada sai da página 1. */
  const seis = JSON.parse(JSON.stringify(f));
  Object.assign(seis.hda.atributos, { musculos: 4, maneirice: 4, esperteza: 4, cachola: 4, teimosia: 4, jeitinho: 4 });
  seis.hda.estado.estados = Array.from({ length: 12 }, (_, i) => ({ id: "z" + i, chave: "assustado", duracao: { tipo: "cena" } }));
  for (const [rot, ficha] of [["três destaques", f], ["quatro destaques", quatro], ["seis destaques e doze estados", seis]]) {
    const pg = X.gerar(ficha, {}).paginas[0];
    const fora = pg.canvas.textos.filter((x) => x.y > pg.altura - 12 || x.y < 12 || x.x < 12 || x.x > pg.largura - 12);
    t.ok(rot + ": todo o texto da página 1 fica dentro da moldura", !fora.length, fora.map((x) => x.s + "@" + Math.round(x.y)).join(", "));
  }
  const tSeis = textoDe(X.gerar(seis, {}));
  t.ok("os estados que não cabem nos cartões seguem na continuação", tSeis.includes("ESTADOS (CONTINUAÇÃO)"));
  /* A ficha longa: nada some, nada encolhe. */
  const longa = X.gerar(longas.hda, {});
  const tL = textoDe(longa);
  t.ok("histórico e diário longos continuam nas páginas seguintes", tL.includes("HISTÓRICO (CONTINUAÇÃO)") && tL.includes("DIÁRIO DE AVENTURAS (CONTINUAÇÃO)"));
  const ultima = A.TEXTO_LONGO.trim().split(/\s+/).pop();
  const vezes = tL.split(/\s+/).filter((p) => p === ultima).length;
  t.ok("os textos longos saem inteiros (histórico 14, diário 30, 30 bugigangas, 72 das notas)", vezes >= 14 + 30 + 30 + 72, "contagem " + vezes);
  const tamanhos = longa.paginas.flatMap((p) => p.canvas.textos.map((x) => Number((/(\d+(?:\.\d+)?)px/.exec(x.font) || [0, 0])[1])));
  t.ok("nenhum texto abaixo de 3,5 pt", tamanhos.every((n) => n >= 3.5), Math.min(...tamanhos));
  const corpo = longa.paginas.flatMap((p) => p.canvas.textos.filter((x) => /Uma descrição comprida/.test(x.s)).map((x) => Number((/(\d+(?:\.\d+)?)px/.exec(x.font) || [0, 0])[1])));
  t.ok("o texto corrido não encolhe para caber (mesmo corpo em todas as páginas)", corpo.length > 0 && new Set(corpo).size === 1, [...new Set(corpo)].join(","));
}

/* =================================================================== */
t.grupo("A ficha não muda");
for (const id of Object.keys(curtas)) {
  const antes = JSON.stringify(curtas[id]);
  X.gerar(curtas[id], {});
  t.igual(`${id}: a ficha exportada fica idêntica`, JSON.stringify(curtas[id]), antes);
}
{
  /* A exportação usa a ficha que recebe: um valor alterado e ainda não
     salvo sai no documento. */
  const f = JSON.parse(JSON.stringify(curtas.universal));
  f.status[0].atual = 4321;
  t.ok("o valor atual da ficha (não salvo) é o que sai", textoDe(X.gerar(f, {})).includes("4321"));
  const o = globalThis.RAMAExportarAmostras.ordem();
  o.ordem.recursos.pv = 3;
  t.ok("Ordem: o PV atual alterado na página sai no documento", /\b3\b/.test(textoDe(X.gerar(o, {})).split("\f")[0]));
}
{
  /* Proficiências e resistências corrigidas à mão. */
  const ajuste = (alvo, valor) => ({ id: "resistencia-manual:" + alvo, alvo, valor, motivo: "Ajuste da ficha", manual: true });
  const o = globalThis.RAMAExportarAmostras.ordem();
  o.ordem.ajustes = [ajuste("rd:corte", 5), ajuste("resistencia:testes", 2)];
  const p1 = textoDe(X.gerar(o, {})).split("\f")[0];
  t.ok("Ordem: a resistência ajustada e os testes de resistência saem na primeira página", /corte 5/i.test(p1) && p1.includes("Testes de resistência +2"), p1.slice(0, 400));
  o.ordem.proficienciasManuais = Array.from({ length: 40 }, (_, i) => ({ texto: "Operação fictícia " + (i + 1) + " de equipamentos de contenção e transporte" }));
  o.ordem.ajustes = ["corte", "impacto", "balistico", "perfuracao", "mental", "sangue", "morte", "energia"].map((k) => ajuste("rd:" + k, 5)).concat([ajuste("resistencia:testes", 2)]);
  const paginas = textoDe(X.gerar(o, {})).split("\f"), tudo = paginas.join("\n").replace(/\s+/g, " ");
  t.ok("Ordem: com listas longas a carga continua na primeira página", paginas[0].includes("Carga (espaços)"));
  t.ok("  as 40 proficiências e as resistências estão no documento", Array.from({ length: 40 }, (_, i) => "fictícia " + (i + 1) + " de").every((x) => tudo.includes(x)) && /Resistências a dano/.test(tudo));
}
{
  /* O inventário sai com os valores do cartão, não com os de base. */
  const o = globalThis.RAMAExportarAmostras.ordem();
  o.inventario = { limite: 0, itens: [
    { id: "a", tipo: "arma", nome: "Fuzil fictício", dano: "2d10", critico: 19, multiplicador: 3, ordem: { categoria: 3, espacos: 2, quantidade: 1, grupo: "arma", arma: { proficiencia: "tatica", tipo: "fogo" }, modificacoes: [{ id: "m1", nome: "Energética", natureza: "maldicao", elemento: "energia" }, { id: "m2", nome: "Mira laser", natureza: "modificacao", calculo: { margem: 2 } }] } },
    { id: "b", tipo: "armadura", nome: "Colete fictício", defesa: 10, ordem: { categoria: 2, espacos: 5, quantidade: 1, grupo: "protecao", emUso: true, protecao: { tipo: "pesada" }, modificacoes: [{ id: "m3", nome: "Reforçada", natureza: "modificacao", calculo: { defesa: 2, espacos: 1 } }] } }] };
  const tx = textoDe(X.gerar(o, {})).replace(/\s+/g, " ");
  t.ok("Ordem: categoria e modificações da arma", tx.includes("Categoria VI ·") && tx.includes("Modificações: Energética, Mira laser."), tx.slice(-600));
  t.ok("Ordem: Defesa, espaços e uso da proteção", tx.includes("Categoria III · 6 esp.") && /Defesa \+12 · em uso/.test(tx));
  const prot = (id, nome, defesa, tipo, emUso) => ({ id, tipo: "armadura", nome, defesa, ordem: { categoria: 1, espacos: 2, quantidade: 1, grupo: "protecao", emUso, protecao: { tipo } } });
  o.inventario = { limite: 0, itens: [prot("p1", "Pesada fictícia", 12, "pesada", true), prot("p2", "Leve fictícia", 5, "leve", false), prot("p3", "Colete menor", 5, "leve", true), prot("p4", "Escudo fictício", 2, "escudo", true), prot("p5", "Broquel", 1, "escudo", false)] };
  const te = textoDe(X.gerar(o, {})).replace(/\s+/g, " ");
  t.ok("Ordem: só a pesada e o escudo saem em uso", (te.match(/· em uso/g) || []).length === 2 && /Defesa \+12 · em uso/.test(te) && /Defesa \+2 · em uso/.test(te), te.slice(-700));
  t.ok("  a marcada que não vale diz quem a supera, e a guardada diz que não soma", te.includes("Defesa +5 · superada por Pesada fictícia, não soma na Defesa") && te.includes("Defesa +5 · guardada, não soma na Defesa") && te.includes("Defesa +1 · guardado, não soma na Defesa"));
}

/* =================================================================== */
t.grupo("Configuração efetiva da ficha");
{
  const R = globalThis.RAMAOrdemRegras, OP = globalThis.RAMAOrdemOpcionais;
  const f = globalThis.RAMAExportarAmostras.ordem();
  const comNivel = JSON.parse(JSON.stringify(f));
  OP.definir(comNivel.ordem, "nexExperiencia", true);
  const tx = textoDe(X.gerar(comNivel, {}));
  t.ok("Nível + NEX: o campo mostra o nível e a exposição", /Nível \d/.test(tx) && /exposição/.test(tx));
  t.ok("Nível + NEX: a regra aparece em Configuração da ficha", tx.includes("Nível + NEX"));
  const semSan = JSON.parse(JSON.stringify(f));
  OP.definir(semSan.ordem, R.REGRA_DETERMINACAO || "jogandoSemSanidade", true);
  const ts = textoDe(X.gerar(semSan, {})).split("\f")[0];
  t.ok("Jogando sem Sanidade: PD no lugar de PE e SAN", ts.includes("PD") && !/\nSAN\n/.test(ts));
  const u = JSON.parse(JSON.stringify(curtas.universal));
  u.modulos.pericias = false; u.status[0].nome = "Vigor do Casco";
  const tu = textoDe(X.gerar(u, {}));
  t.ok("Universal: módulo desligado não aparece", !tu.includes("PERÍCIAS"));
  t.ok("Universal: nomes personalizados vêm da ficha", tu.includes("VIGOR DO CASCO"));
}

/* =================================================================== */
t.grupo("PDF");
{
  const doc = X.gerar(curtas.vampiro, {});
  const imagens = doc.paginas.map(() => ({ filtro: "FlateDecode", dados: new Uint8Array([1, 2, 3, 4]), w: 10, h: 10 }));
  const partes = X.montarPdf(imagens, doc.paginas, { titulo: "Iara — Vampiro" });
  const total = partes.reduce((s, p) => s + p.length, 0);
  const tudo = new Uint8Array(total); let k = 0; partes.forEach((p) => { tudo.set(p, k); k += p.length; });
  const s = new TextDecoder("latin1").decode(tudo);
  t.ok("começa com %PDF-1.4 e termina com %%EOF", s.startsWith("%PDF-1.4") && s.trimEnd().endsWith("%%EOF"));
  t.ok("um único arquivo com todas as páginas", s.includes("/Count " + doc.paginas.length) && (s.match(/\/Type \/Page /g) || []).length === doc.paginas.length);
  const xref = Number(/startxref\n(\d+)/.exec(s)[1]);
  t.ok("a tabela xref está onde startxref aponta", s.slice(xref, xref + 4) === "xref");
  const offs = [...s.slice(xref).matchAll(/(\d{10}) 00000 n/g)].map((m) => Number(m[1]));
  t.ok("cada objeto está no deslocamento anotado", offs.every((o, i) => s.slice(o).startsWith((i + 1) + " 0 obj")));
  t.ok("o tamanho da página é A4 (em pontos)", s.includes("/MediaBox [0 0 595.28 841.89]"));
}

console.log(`\n${FORTE}${passaram + falharam} verificações${FIMC} · ${VERDE}${passaram} ok${FIMC} · ${falharam ? VERMELHO : CINZA}${falharam} falhas${FIMC}`);
if (falharam) Deno.exit(1);
