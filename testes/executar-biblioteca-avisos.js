/* =====================================================================
   R.A.M.A. — testes: um aviso vale só para o que ele mostrou
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-avisos.js
       deno run --allow-read testes/executar-biblioteca-avisos.js --servico-avancado

   A ficha guarda na biblioteca, a resposta se perde, outra tela mexe no
   meio e a pessoa repete pelo menu, com o aviso anterior ainda à vista. Os
   avisos são os de js/ui.js, num DOM mínimo; o transporte e as funções das
   fichas, os do site; o backend, o de verdade no Apps Script simulado.

   Cada "antigo" é acionado de três jeitos: pelo botão que já saiu da tela,
   pela função que o aviso recebeu, e pelos dois juntos. Confere os pedidos
   que saem e as linhas gravadas. As letras A são os critérios da Rodada 7E.
   Dados sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, op, linhasDe, restaurar, PRONTO, personagens } from "./biblioteca-cenario.js";
import { pagina, daTela } from "./biblioteca-cliente.js";
import { FLUXOS, RITUAL, escopoDe } from "./biblioteca-fluxos.js";

const copia = (x) => JSON.parse(JSON.stringify(x));
const respira = (ms) => new Promise((r) => setTimeout(r, ms || 15));
const linha = (x) => linhasDe("HOMEBREW").find((h) => h.id === x) || null;
const conteudo = (x) => { const h = linha(x); return h ? JSON.parse(h.dadosJson) : {}; };
const editar = (x, muda) => { const d = A({ acao: "ler_homebrew", homebrewId: x }).dados, base = d.atualizadoEm; ["criadoEm", "atualizadoEm", "meu"].forEach((k) => delete d[k]); const r = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, base, dados: Object.assign(d, muda) }); if (!r.ok) throw new Error("não editou: " + r.erro); };
const excluir = (x) => { const r = A({ acao: "excluir_homebrew", homebrewId: x }); if (!r.ok) throw new Error("não excluiu: " + r.erro); ambiente.cache.clear(); };
const foto = () => JSON.stringify(linhasDe("HOMEBREW"));
const gravacoes = (p) => p.rede.corpos.filter((c) => /^(salvar_homebrew|copiar_personagem)$/.test(c.acao)).length;
const botoes = (p) => p.naTela().flatMap((a) => a.botoes);

/* Aciona um pedido antigo, de todo jeito. → [gravações que saíram, mudou a planilha?] */
async function antigo(p, velho) {
  const n = gravacoes(p), antes = foto(), vista = JSON.stringify(botoes(p));
  velho.tocar(); await respira();
  await velho.fazer(); await respira();
  await Promise.all([velho.fazer(), velho.fazer()]); await respira();
  return [gravacoes(p) - n, foto() !== antes, JSON.stringify(botoes(p)) === vista];
}
const NADA = [0, false, true];

/* Uma ficha com a cópia de `x`, o envio feito e a resposta perdida. */
async function perdida(fl, partida) {
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), x = partida ? A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, partida) }).dados.id : "", tela = await fl.abrir(p, x, fl.valores[0]), n = linhasDe("HOMEBREW").length;
  p.rede.perder.salvar_homebrew = 1;
  await tela.clicar(); await respira();
  return { p, x, tela, velho: p.pedidos[0], novas: () => linhasDe("HOMEBREW").length - n };
}

for (const nome of Object.keys(FLUXOS)) {
  const fl = FLUXOS[nome], [daFicha, doEditor, revista] = fl.valores, NOVA = nome === "item do inventário" ? "4d4" : "antiga", valor = (x) => conteudo(x)[fl.campo];
  t.grupo("A · " + nome);
  {
    const c = await perdida(fl, NOVA), p = c.p;
    t.igual("sem resposta, o aviso oferece tentar de novo, e o envio tinha chegado", [botoes(p), valor(c.x)], [["Tentar de novo"], daFicha]);
    editar(c.x, { [fl.campo]: doEditor }); const rev = linha(c.x).rev;
    await c.tela.clicar(); await respira();
    t.igual("A1 · editada em outra tela e repetida pelo menu: a edição fica, e o único aviso é o da decisão", [valor(c.x), linha(c.x).rev, botoes(p)], [doEditor, rev, ["Guardar a da ficha"]]);
    t.igual("A2 · o primeiro “Tentar de novo”, de todo jeito: nenhum pedido, e a edição fica", [await antigo(p, c.velho), valor(c.x)], [NADA, doEditor]);
    const outro = p.pedidos[p.pedidos.length - 1];
    editar(c.x, { [fl.campo]: "Outra vez" });
    await p.tocar(/Guardar a da ficha/); await respira();
    t.igual("A4 · mudou de novo enquanto a pessoa decidia: fica, e a pergunta volta", [valor(c.x), botoes(p)], ["Outra vez", ["Guardar a da ficha"]]);
    t.igual("  a decisão anterior já não vale", await antigo(p, outro), NADA);
    const n = gravacoes(p), r = linha(c.x).rev;
    await p.tocar(/Guardar a da ficha/); await respira();
    t.igual("A3 · a decisão de agora: uma gravação só", [valor(c.x), gravacoes(p) - n, linha(c.x).rev - r, c.novas(), botoes(p)], [daFicha, 1, 1, 0, []]);
    const usados = []; for (const v of p.pedidos) usados.push(await antigo(p, v));
    t.igual("  e nenhum dos avisos usados faz mais nada", usados, p.pedidos.map(() => NADA));
    c.tela.muda(revista); await c.tela.clicar(); await respira();
    t.igual("  um envio novo, depois de concluído, grava normalmente", [valor(c.x), linha(c.x).rev - r], [revista, 2]);
  }
  {
    const c = await perdida(fl, NOVA), p = c.p; editar(c.x, { [fl.campo]: doEditor });
    await c.tela.clicar(); await respira(); await c.tela.clicar(); await respira(); await Promise.all([c.tela.clicar(), c.tela.clicar()]); await respira();
    t.igual("com a pergunta aberta, o menu só pergunta de novo", [valor(c.x), c.novas(), botoes(p)], [doEditor, 0, ["Guardar a da ficha"]]);
    p.fechar(/MUDOU EM OUTRA TELA/); const depois = foto();
    t.igual("  fechar o aviso não muda nada", [foto() === depois, c.tela.naFicha(), botoes(p)], [true, [daFicha, c.x], []]);
    t.igual("  e o que ele oferecia acabou", await antigo(p, p.pedidos[p.pedidos.length - 1]), NADA);
    await c.tela.clicar(); await respira();
    t.igual("  depois de fechado, enviar pelo menu é uma gravação nova", [valor(c.x), c.novas()], [daFicha, 0]);
  }
  {
    const c = await perdida(fl, NOVA), p = c.p; excluir(c.x);
    await c.tela.clicar(); await respira();
    t.igual("A5 · excluída em outra tela e repetida pelo menu: nada volta, e só “Guardar como nova” cria", [linha(c.x), c.novas(), botoes(p)], [null, -1, ["Guardar como nova"]]);
    t.igual("A6 · o primeiro “Tentar de novo”: nada aparece", [await antigo(p, c.velho), c.novas()], [NADA, -1]);
    await c.tela.clicar(); await respira();
    t.igual("  nem pelo menu, com a pergunta aberta", [c.novas(), botoes(p)], [-1, ["Guardar como nova"]]);
    const decisao = p.pedidos[p.pedidos.length - 1];
    await p.tocar(/Guardar como nova/); await respira(); const y = c.tela.naFicha()[1];
    t.igual("A7 · a decisão cria uma, privada, e a ficha aponta para ela", [c.novas(), linha(y) && linha(y).visibilidade, y !== c.x, valor(y)], [0, "privado", true, daFicha]);
    t.igual("  acionada de novo, não cria outra", [await antigo(p, decisao), await antigo(p, c.velho), c.novas()], [NADA, NADA, 0]);
  }
  {
    const c = await perdida(fl, NOVA), p = c.p, rev = linha(c.x).rev;
    await c.tela.clicar(); await respira();
    t.igual("A8 · recuperada pelo menu: a mesma gravação, e o aviso antigo sai", [linha(c.x).rev, botoes(p)], [rev, []]);
    t.igual("  acionado, não aumenta a revisão", [await antigo(p, c.velho), linha(c.x).rev], [NADA, rev]);
  }
  {
    const c = await perdida(fl, ""), p = c.p;
    await c.tela.clicar(); await respira();
    t.igual("sem vínculo: recuperada pelo menu, uma só, e a ficha aponta para ela", [c.novas(), !!linha(c.tela.naFicha()[1])], [1, true]);
    t.igual("  o aviso antigo não cria outra", [await antigo(p, c.velho), c.novas()], [NADA, 1]);
  }
  {
    const c = await perdida(fl, NOVA), p = c.p; c.tela.muda(revista);
    await c.tela.clicar(); await respira();
    t.igual("A13 · a ficha mudou antes de repetir: vai a de agora", [valor(c.x), c.novas(), botoes(p)], [revista, 0, []]);
    const d = await perdida(fl, NOVA); editar(d.x, { [fl.campo]: doEditor }); d.tela.muda(revista); await d.tela.clicar(); await respira(); await d.p.tocar(/Guardar a da ficha/); await respira();
    t.igual("  com uma edição no meio, só depois da decisão", [valor(d.x), d.novas()], [revista, 0]);
  }
  {
    const c = await perdida(fl, NOVA), p = c.p, deles = JSON.stringify(linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id));
    p.rede.conta = B; const n = gravacoes(p);
    await c.velho.fazer(); await respira(); await c.tela.clicar(); await respira();
    t.igual("A14 · entraram com outra conta: nada sai, por nenhum caminho", [gravacoes(p) - n, JSON.stringify(linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id)) === deles], [0, true]);
    p.rede.conta = A; await c.tela.clicar(); await respira();
    t.igual("  de volta à conta, o menu retoma a mesma", [valor(c.x), c.novas()], [daFicha, 0]);
  }
  {
    /* A decisão também pode ficar sem resposta. */
    const c = await perdida(fl, NOVA), p = c.p; editar(c.x, { [fl.campo]: doEditor }); await c.tela.clicar(); await respira();
    p.rede.perder.salvar_homebrew = 1; await p.tocar(/Guardar a da ficha/); await respira(); const segundo = p.pedidos[p.pedidos.length - 1];
    t.igual("a decisão sem resposta oferece retomar a mesma", [valor(c.x), botoes(p)], [daFicha, ["Tentar de novo"]]);
    editar(c.x, { [fl.campo]: doEditor }); await p.tocar(/Tentar de novo/); await respira();
    t.igual("  e retomar não passa por cima do que veio depois dela", [valor(c.x), botoes(p)], [doEditor, ["Guardar a da ficha"]]);
    t.igual("  nem os avisos de antes", [await antigo(p, c.velho), await antigo(p, segundo)], [NADA, NADA]);
  }
}

/* ===================================================================== */

t.grupo("A · Ritual");
{
  const ecos = () => linhasDe("HOMEBREW").filter((h) => h.nome === "Eco Salgado").length;
  let c = await perdida(RITUAL, "");
  await c.tela.clicar(); await respira();
  t.igual("A9 · recuperado pelo menu: uma cópia, sem aviso pendente", [ecos(), botoes(c.p)], [1, []]);
  t.igual("  o antigo “Tentar de novo” não cria a segunda", [await antigo(c.p, c.velho), ecos()], [NADA, 1]);
  await c.tela.clicar(); await respira();
  t.igual("A10 · um envio novo, de propósito, cria outra", ecos(), 2);

  c = await perdida(RITUAL, ""); const x = linhasDe("HOMEBREW").pop().id; excluir(x);
  await c.tela.clicar(); await respira();
  t.igual("A5 · excluído em outra tela: só “Guardar como nova” cria", [ecos(), botoes(c.p)], [0, ["Guardar como nova"]]);
  t.igual("  o antigo não", [await antigo(c.p, c.velho), ecos()], [NADA, 0]);
  await c.tela.clicar(); await respira(); t.igual("  nem o menu, com a pergunta aberta", [ecos(), botoes(c.p)], [0, ["Guardar como nova"]]);
  await c.p.tocar(/Guardar como nova/); await respira();
  t.igual("A7 · a decisão cria uma, privada", [ecos(), linhasDe("HOMEBREW").pop().visibilidade, botoes(c.p)], [1, "privado", []]);

  c = await perdida(RITUAL, ""); const y = linhasDe("HOMEBREW").pop().id; editar(y, { efeito: "Do editor." });
  await c.tela.clicar(); await respira();
  t.igual("editado em outra tela: fica, sem segunda cópia", [ecos(), conteudo(y).efeito, await antigo(c.p, c.velho), ecos()], [1, "Do editor.", NADA, 1]);
}

/* ===================================================================== */

t.grupo("A11 · Dois itens sem resposta ao mesmo tempo");
{
  const fl = FLUXOS["item do inventário"];
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), um = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, "4d4") }).dados.id, dois = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, "5d4") }).dados.id;
  const i1 = await fl.abrir(p, um, "1d6"), i2 = await fl.abrir(p, dois, "1d8");
  p.rede.perder.salvar_homebrew = 2; await i1.clicar(); await i2.clicar(); await respira();
  t.igual("dois avisos, um de cada, e cada um diz de qual fala", [botoes(p), p.naTela().every((a) => a.texto.includes("“Lança do Farol”"))], [["Tentar de novo", "Tentar de novo"], true]);
  editar(um, { dano: "9d9" }); editar(dois, { dano: "8d8" });
  await i1.clicar(); await respira(); await p.tocar(/Guardar a da ficha/); await respira();
  t.igual("resolvido um, o do outro continua à vista", [conteudo(um).dano, conteudo(dois).dano, botoes(p)], ["1d6", "8d8", ["Tentar de novo"]]);
  await p.tocar(/Tentar de novo/); await respira();
  t.igual("  e ainda serve, com a pergunta dele", [conteudo(dois).dano, botoes(p)], ["8d8", ["Guardar a da ficha"]]);
  await p.tocar(/Guardar a da ficha/); await respira();
  t.igual("  até o fim", [conteudo(um).dano, conteudo(dois).dano, botoes(p)], ["1d6", "1d8", []]);
}

/* ===================================================================== */

t.grupo("A12 · Cliques seguidos, respostas fora de ordem, retomadas ao mesmo tempo");
{
  const fl = FLUXOS["item do inventário"], abrir = async (partida) => {
    restaurar(PRONTO);
    const p = await pagina(A, [], { telas: true }), x = partida ? A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, partida) }).dados.id : "", tela = await fl.abrir(p, x, "1d6"), n = linhasDe("HOMEBREW").length;
    return { p, x, tela, novas: () => linhasDe("HOMEBREW").length - n };
  };
  let c = await abrir("4d4"); const rev = linha(c.x).rev;
  await Promise.all([c.tela.clicar(), c.tela.clicar(), c.tela.clicar()]); await respira();
  t.igual("três cliques de uma vez: uma gravação, e um aviso", [conteudo(c.x).dano, linha(c.x).rev - rev, c.p.naTela().length], ["1d6", 1, 1]);

  c = await abrir(""); await Promise.all([c.tela.clicar(), c.tela.clicar()]); await respira();
  t.igual("  sem vínculo: uma criação", [c.novas(), c.tela.naFicha()[1] === linhasDe("HOMEBREW").pop().id], [1, true]);

  /* O primeiro sai com 1d6, o segundo com 2d8; a resposta do primeiro fica presa. */
  c = await abrir("4d4"); let solta; const presa = new Promise((r) => { solta = r; });
  c.p.rede.depois.salvar_homebrew = () => presa;
  const um = c.tela.clicar(); await respira(); c.tela.muda("2d8"); await c.tela.clicar(); await respira();
  const visto = c.p.naTela().map((a) => a.texto), fica = foto(); solta(); await um; await respira();
  t.igual("a resposta do primeiro clique chega depois da do segundo: não muda nem diz nada", [conteudo(c.x).dano, foto() === fica, JSON.stringify(c.p.naTela().map((a) => a.texto)) === JSON.stringify(visto)], ["2d8", true, true]);

  /* E quando a atrasada é a falha. */
  c = await abrir("4d4"); const outra = new Promise((r) => { solta = r; });
  c.p.rede.depois.salvar_homebrew = async () => { await outra; c.p.rede.perder.salvar_homebrew = 1; };
  const dois = c.tela.clicar(); await respira(); await c.tela.clicar(); await respira(); solta(); await dois; await respira();
  t.igual("  uma falha atrasada não traz de volta “Tentar de novo”", [conteudo(c.x).dano, botoes(c.p)], ["1d6", []]);

  /* Ritual: o primeiro dá certo, e o segundo clique fica sem resposta. */
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), tela = await RITUAL.abrir(p, "", "Da ficha."), ecos = () => linhasDe("HOMEBREW").filter((h) => h.nome === "Eco Salgado").length;
  let vez = 0; const cair = async () => { if (++vez === 2) p.rede.perder.salvar_homebrew = 1; else p.rede.depois.salvar_homebrew = cair; };
  p.rede.depois.salvar_homebrew = cair;
  await Promise.all([tela.clicar(), tela.clicar()]); await respira();
  if (botoes(p).length) { await p.tocar(/Tentar de novo/); await respira(); }
  t.igual("ritual, dois cliques e uma resposta perdida: uma cópia", [ecos(), botoes(p)], [1, []]);

  /* O menu e o aviso no mesmo instante. */
  const d = await perdida(fl, "4d4"), r0 = linha(d.x).rev;
  await Promise.all([d.velho.fazer(), d.tela.clicar(), d.velho.fazer()]); await respira();
  t.igual("o menu e o aviso no mesmo instante: a mesma gravação", [conteudo(d.x).dano, linha(d.x).rev - r0, d.novas(), botoes(d.p)], ["1d6", 0, 0, []]);
  const e = await perdida(fl, "4d4"); editar(e.x, { dano: "1d10" });
  await Promise.all([e.velho.fazer(), e.tela.clicar(), e.tela.clicar()]); await respira();
  t.igual("  com edição no meio: ela fica, com uma pergunta só", [conteudo(e.x).dano, botoes(e.p)], ["1d10", ["Guardar a da ficha"]]);
  excluir(e.x); await e.p.tocar(/Guardar a da ficha/); await respira();
  t.igual("  excluída enquanto a pessoa decidia: a pergunta passa a ser outra", [e.novas(), botoes(e.p)], [-1, ["Guardar como nova"]]);
}
{
  /* A pergunta da versão, ao refazer a decisão, também pode ficar sem resposta. */
  const fl = FLUXOS["item do inventário"], c = await perdida(fl, "4d4"), p = c.p; editar(c.x, { dano: "1d10" }); await c.tela.clicar(); await respira();
  p.rede.cortar.ler_homebrew = 9; await c.tela.clicar(); await respira(200); p.rede.cortar.ler_homebrew = 0;
  t.igual("sem saber como está lá, oferece tentar de novo", botoes(p), ["Tentar de novo"]);
  await p.tocar(/Tentar de novo/); await respira();
  t.igual("  e “Tentar de novo” não decide por ninguém", [conteudo(c.x).dano, botoes(p)], ["1d10", ["Guardar a da ficha"]]);
}
{
  /* O servidor ocupado depois de um envio sem resposta: a dúvida continua. */
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), tela = await RITUAL.abrir(p, "", "Da ficha."), ecos = () => linhasDe("HOMEBREW").filter((h) => h.nome === "Eco Salgado").length;
  p.rede.perder.salvar_homebrew = 1; await tela.clicar(); await respira();
  ambiente.trava.negar = true; await tela.clicar(); await respira(); ambiente.trava.negar = false;
  t.igual("servidor ocupado na retomada: continua oferecendo a mesma", [ecos(), botoes(p)], [1, ["Tentar de novo"]]);
  await tela.clicar(); await respira();
  t.igual("  e o menu não cria a segunda", [ecos(), botoes(p)], [1, []]);
}

/* ===================================================================== */

t.grupo("As cópias que usam o mesmo aviso");
{
  /* Duplicar, na biblioteca. */
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }), copias = () => linhasDe("HOMEBREW").filter((h) => /\(cópia\)$/.test(h.nome)).length, dito = [];
  const bib = { RAIZ: "a raiz", feito: (x) => dito.push(x), reler: async () => {}, mostrar() {} };
  const f = await daTela("paginas/homebrew", ["copiar"], Object.assign(escopoDe(p), { B: bib, aspas: (x) => x, aoCriar: async () => {}, ondeFicou: () => "", V: {} }));
  const original = Object.assign(p.F.criarItem("arma", { nome: "Lança do Farol", dano: "1d6" }), { tipo: "item" });
  p.rede.perder.salvar_homebrew = 1; await f.copiar(original, null, true); await respira();
  t.igual("Duplicar sem resposta", [copias(), botoes(p)], [1, ["Tentar de novo"]]);
  await p.tocar(/Tentar de novo/); await respira();
  t.igual("  retomado: a mesma cópia", [copias(), botoes(p)], [1, []]);
  t.igual("  o aviso usado não faz outra", [await antigo(p, p.pedidos[0]), copias()], [NADA, 1]);
}
{
  /* O catálogo de criaturas e o de ameaças. */
  for (const [que, arquivo, nome, chama] of [
    ["Copiar uma criatura", "paginas/criaturas-biblioteca", "copiarParaHomebrew", (f, x) => f.copiarParaHomebrew(x, null)],
    ["Copiar uma ameaça", "paginas/catalogo", "gravarCopia", (f, x) => f.gravarCopia(x, {})]]) {
    restaurar(PRONTO);
    const p = await pagina(A, [], { telas: true }), modelo = Object.assign(p.G.RAMACriaturas.criar({ nome: "Guardião (cópia)" }), { tipo: "criatura" }), copias = () => linhasDe("HOMEBREW").filter((h) => h.nome === "Guardião (cópia)").length;
    const f = await daTela(arquivo, [nome], Object.assign(escopoDe(p), { OC: () => ({ copiaParaHomebrew: () => copia(modelo) }), estado: {}, o: {} }));
    p.rede.perder.salvar_homebrew = 1; await chama(f, copia(modelo)); await respira(); await p.tocar(/Tentar de novo/); await respira();
    t.igual(que + ": retomada, uma cópia; o aviso usado não faz outra", [copias(), await antigo(p, p.pedidos[0]), copias()], [1, NADA, 1]);
  }
}
{
  /* A cópia de uma ficha: pela própria ficha e pela lista das recebidas. */
  const fichas = () => linhasDe("PERSONAGENS").filter((l) => l.ownerId === A.id).length;
  const abrir = {
    "Copiar a ficha aberta": async (p) => { const f = await daTela("paginas/ficha", ["copiarParaBiblioteca"], Object.assign(escopoDe(p), { estado: { ficha: { nome: "Íris" }, personagemId: personagens.iris }, copiaEmCurso: false, operacaoDaCopia: null, envioDaCopia: null })); return () => f.copiarParaBiblioteca(); },
    "Copiar uma ficha recebida": async (p) => { const f = await daTela("paginas/personagens", ["copiarRecebida"], Object.assign(escopoDe(p), { recebidos: { copiando: {}, operacoes: {} }, desenhar() {}, carregarRecebidos() {}, meusDesatualizados: false })); return () => f.copiarRecebida({ id: personagens.iris, nome: "Íris" }); },
  };
  for (const que of Object.keys(abrir)) {
    restaurar(PRONTO);
    const p = await pagina(A, [], { telas: true }), copiar = await abrir[que](p), n = fichas();
    p.rede.perder.copiar_personagem = 1; await copiar(); await respira();
    t.igual(que + " sem resposta", [fichas() - n, botoes(p)], [1, ["Tentar de novo"]]);
    await copiar(); await respira();
    t.igual("  retomada pelo botão de origem: a mesma, e o aviso antigo sai", [fichas() - n, botoes(p).includes("Tentar de novo")], [1, false]);
    t.igual("  acionado, não faz a segunda", [(await antigo(p, p.pedidos[0]))[0], fichas() - n], [0, 1]);
    await copiar(); await respira(); t.igual("  outra cópia, de propósito, continua possível", fichas() - n, 2);
    p.rede.perder.copiar_personagem = 1; await copiar(); await respira(); p.rede.conta = B; const deB = linhasDe("PERSONAGENS").filter((l) => l.ownerId === B.id).length, m = gravacoes(p);
    await p.pedidos[p.pedidos.length - 1].fazer(); await copiar(); await respira();
    t.igual("  com outra conta neste navegador, nada sai", [gravacoes(p) - m, linhasDe("PERSONAGENS").filter((l) => l.ownerId === B.id).length - deB], [0, 0]);
  }
}
{
  /* Duplicar uma criação que ainda não tinha sido lida: a leitura falha, a
     pessoa clica de novo, e o aviso da leitura fica para trás. */
  restaurar(PRONTO);
  const p = await pagina(A, [], { telas: true }); let falhar = true, feitas = 0;
  const bib = { ocupar() {}, acervo: { conteudo: async () => falhar ? { ok: false, erro: "sem_conexao" } : { ok: true, dados: {} } } };
  const f = await daTela("paginas/homebrew", ["comConteudo"], Object.assign(escopoDe(p), { B: bib, chaveDe: () => "c:1", semLer: {}, semAcesso: () => "" }));
  const ir = () => f.comConteudo({ leve: true, nome: "X" }, "cópia", async () => { feitas++; });
  await ir(); falhar = false; await ir(); await respira();
  await p.pedidos[0].fazer(); await respira();
  t.igual("Duplicar, com a leitura que falhou antes: uma cópia", [feitas, botoes(p)], [1, []]);
}

t.fim();
