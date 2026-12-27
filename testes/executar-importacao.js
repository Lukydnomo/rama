/* =====================================================================
   R.A.M.A. — testes: a ficha que vem de um arquivo, e o goblin antigo
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-importacao.js
       deno run --allow-read testes/executar-importacao.js --servico-avancado

   Os módulos de verdade do site (a janela de importar do Perfil, a criação
   de um goblin) contra o backend no Apps Script simulado. Uma ficha importada
   é independente: sem campanha nem acessos, com as ligações entre as próprias
   partes. E um goblin não perde um descritor ou uma característica que o
   catálogo não conhece, nem a arma favorita ou uma magia do Bruxo: a escolha
   fica, sem valer nada, até a pessoa trocar. Com a resposta perdida, repetir a
   importação pelo mesmo botão retoma a mesma, sem criar outra ficha. Vale o
   que ficou gravado, lido de novo do servidor. Com --site=<pasta> e
   --backend=<pasta>, vê-se como era antes; com --custo, quantas viagens à
   planilha cada caminho faz. Dados sintéticos.
   ===================================================================== */

import { t, A, B, C, ambiente, escrever as dizer, linhasDe, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";
import { bom, conta, novaMesa } from "./campanha-cenario.js";
import { pagina, daTela } from "./biblioteca-cliente.js";
import { clicar, escolher, escrever } from "./dom-minimo.js";

const copia = (x) => JSON.parse(JSON.stringify(x)), respira = (ms) => new Promise((r) => setTimeout(r, ms || 15));
const caso = async (nome, f) => { try { await f(); } catch (e) { t.ok(nome, false, e.message); } };
const ler = (F, id) => bom(F({ acao: "ler_personagem", personagemId: id })), linha = (id) => linhasDe("PERSONAGENS").find((x) => x.id === id) || {};
const criar = (F, dados) => bom(F({ acao: "criar_personagem", dados })).dados.id;
const CUSTO = Deno.args.includes("--custo"), medir = async (nome, f) => { ambiente.contador.zerar(); await f(); const c = ambiente.contador.instantaneo(); dizer("  " + nome + ": " + (c.getValues + c.batchGet) + " leituras, " + (c.setValues + c.appendRow) + " gravações, " + c.chamadasSheets + " viagens, " + c.bytesEscritos + " bytes escritos"); };
const GOBLINS = ["goblins/catalogo", "goblins/dados", "goblins/regras", "goblins/mesa"];

/* O Perfil: a janela de importar, aberta pelo botão dele. */
async function perfil(F, mais) {
  const p = await pagina(F, ["registros", "importar"].concat(mais || []), { telas: true }), G = p.G;
  const tela = await daTela("paginas/perfil", ["importarFicha"], { global: G, UI: G.RAMAUI, U: G.RAMAUtil, location: G.location });
  p.janela = () => G.document.body.querySelectorAll(".r-modal").pop();
  p.importar = async (arquivo) => {
    const antes = new Set(linhasDe("PERSONAGENS").map((x) => x.id)); tela.importarFicha(); await respira();
    escrever(p.janela().querySelector("textarea"), typeof arquivo === "string" ? arquivo : JSON.stringify(arquivo)); await respira();
    p.dizia = p.janela().textContent; await p.naJanela(/^Importar$/); await respira(30);
    const novas = linhasDe("PERSONAGENS").filter((x) => !antes.has(x.id)); return novas.length === 1 ? novas[0].id : "(entraram " + novas.length + ")";
  };
  /* A janela aberta com o arquivo, e o botão tocado uma vez. `rede`: quantos
     envios se perdem (o site repete sozinho antes de desistir). */
  p.abrir = async () => { tela.importarFicha(); await respira(); };
  p.colar = async (arquivo) => { escrever(p.janela().querySelector("textarea"), typeof arquivo === "string" ? arquivo : JSON.stringify(arquivo)); await respira(); };
  p.tocarImportar = async (como) => { if (como) p.rede[como].criar_personagem = 99; const n = p.rede.corpos.length; await p.naJanela(/^Importa/); for (let i = 0; i < 400 && p.janela() && /Importando/.test(p.janela().textContent); i++) await respira(); if (como) p.rede[como].criar_personagem = 0; return p.rede.corpos.slice(n).filter((c) => c.acao === "criar_personagem").map((c) => c.operacaoId); };
  p.recado = () => { const r = p.janela() && p.janela().querySelector(".r-modal__recado"); return r ? r.textContent : ""; };
  p.exportar = (id, F2) => copia(G.RAMAValidacao.exportar("personagem", G.RAMAFicha.normalizarFicha(ler(F2 || F, id).dados)));
  return p;
}

/* =====================================================================
   A FICHA IMPORTADA
   ===================================================================== */
{
  restaurar(PRONTO);
  const farol = novaMesa(A, "Farol"); bom(A({ acao: "salvar_participantes", campanhaId: farol, membros: [conta(B)] }));
  const p = await perfil(A), F = p.F, ficha = F.criarFicha({ nome: "Lia", tipoFicha: "universal", classe: "Batedora", campanhaId: farol });
  const agi = ficha.atributos[1]; ficha.pericias = [{ id: "per-0001", nome: "Rastrear", atributoId: agi.id, bonus: 7 }]; const per = ficha.pericias[0];
  ficha.inventario.itens = [F.normalizarItem({ tipo: "arma", nome: "Arco", dano: "1d6", periciaId: per.id, descricao: "Corda nova" })];
  ficha.anotacoes.soltas = [{ id: "nota-01", titulo: "Diário", conteudo: "O farol apagou." }];
  const lia = criar(A, ficha); bom(A({ acao: "salvar_compartilhamentos", personagemId: lia, versao: A({ acao: "listar_compartilhamentos", personagemId: lia }).dados.versao, acessos: [{ userId: C.id, papel: "editor" }] }));
  const CENA = fotografar(), arquivo = p.exportar(lia), original = JSON.stringify([linha(lia), ler(A, lia).dados]);
  /* Um arquivo de antes: diz a campanha, o dono e o id. */
  const antigo = copia(arquivo); Object.assign(antigo.dados, { campanhaId: farol, ownerId: B.id, id: lia, compartilhamentos: 3, meuAcesso: { papel: "dono" }, token: "x" });
  const avulsa = (id) => [linha(id).campanhaId || "", ler(A, id).dados.campanhaId];

  t.grupo("Importar · a ficha nasce independente");
  t.ok("o arquivo não leva a campanha", !JSON.stringify(arquivo).includes(farol) && !("campanhaId" in arquivo.dados));
  for (const [dito, arq] of [["deste site", arquivo], ["de antes, com a campanha", antigo]]) await caso("A " + dito, async () => {
    restaurar(CENA); const nova = await p.importar(arq);
    t.igual("arquivo " + dito + ", na conta da própria mestre: sem campanha, na planilha e na ficha", avulsa(nova), ["", null]);
    t.igual("  a original não muda", JSON.stringify([linha(lia), ler(A, lia).dados]), original);
    t.igual("  a nova é dela, com outra identidade e sem acessos", [linha(nova).ownerId === A.id, nova !== lia, ler(A, nova).acesso ? ler(A, nova).acesso.compartilhamentos : 0, C({ acao: "ler_personagem", personagemId: nova }).ok, C({ acao: "ler_personagem", personagemId: lia }).ok], [true, true, 0, false, true]);
    t.ok("  a janela diz que começa sem campanha", /independente e começa sem campanha/.test(p.dizia) && /nenhuma — a ficha começa sem campanha/.test(p.dizia), p.dizia.slice(-300));
    const d = ler(A, nova).dados, a = d.pericias[0], arco = d.inventario.itens[0];
    t.igual("  vem o que é do personagem, e as partes continuam ligadas", [d.classe, d.anotacoes.soltas[0].conteudo, a.bonus, a.atributoId === d.atributos[1].id, a.atributoId !== agi.id, arco.periciaId === a.id, arco.descricao], ["Batedora", "O farol apagou.", 7, true, true, true, "Corda nova"]);
    const l = ler(A, nova); l.dados.campanhaId = farol; bom(A({ acao: "salvar_personagem", personagemId: nova, rev: l.rev, dados: l.dados }));
    t.igual("  e entra na campanha depois, quando a pessoa escolhe", linha(nova).campanhaId, farol);
  });
  for (const [dito, conta2, arq] of [["que participa da campanha", B, antigo], ["de fora dela", C, antigo]]) await caso("B " + dito, async () => {
    restaurar(CENA); const q = await perfil(conta2), nova = await q.importar(arq);
    t.igual("noutra conta, " + dito + ": sem campanha, e só dela", [linha(nova).campanhaId || "", linha(nova).ownerId === conta2.id, A({ acao: "ler_personagem", personagemId: nova }).ok], ["", true, false]);
    t.ok("  e não entrou na mesa", [A({ acao: "ler_campanha", campanhaId: farol }), A({ acao: "listar_personagens", campanhaId: farol })].every((r) => bom(r) && !JSON.stringify(r).includes(nova)));
  });
  await caso("C", async () => {
    restaurar(CENA); const outra = copia(antigo); outra.dados.campanhaId = "nao-existe-01"; const n1 = await p.importar(outra);
    let s = {}; do { s = bom(A({ acao: "excluir_campanha", campanhaId: farol })); } while (s.dados && s.dados.continua); const n2 = await p.importar(antigo);
    t.igual("campanha que nunca existiu, ou já excluída: importa normalmente", [avulsa(n1), avulsa(n2)], [["", null], ["", null]]);
  });
  await caso("D", async () => {
    restaurar(CENA); const r = await p.api.criarPersonagem(F.criarFicha({ nome: "Noa", tipoFicha: "universal", campanhaId: farol }));
    t.igual("criar escolhendo a campanha continua vinculando", [linha(r.dados.id).campanhaId, ler(A, r.dados.id).dados.campanhaId], [farol, farol]);
    t.igual("  e normalizar uma ficha não tira o vínculo dela", F.normalizarFicha(ler(A, r.dados.id).dados).campanhaId, farol);
  });
  await caso("Ordem", async () => {
    restaurar(CENA); await p.carregar("ordem/arquivo2"); const o = F.criarFicha({ nome: "Oto", tipoFicha: "ordem" }); o.ordem.hexatombe = { campanhaId: farol, dia: 2, lancamentos: [] };
    const nova = await p.importar(Object.assign(copia(antigo), { dados: copia(o) })), h = ler(A, nova).dados.ordem.hexatombe;
    t.igual("Ordem: o dia do Hexatombe vem, a campanha dele não", [h.dia, h.campanhaId || ""], [2, ""]);
    t.ok("  e nem o arquivo a leva", !JSON.stringify(p.G.RAMAValidacao.exportar("personagem", o)).includes(farol) && o.ordem.hexatombe.campanhaId === farol);
  });

  t.grupo("Importar · a resposta que se perdeu");
  const minhas = (F2) => linhasDe("PERSONAGENS").filter((x) => x.ownerId === (F2 || A).id && x.id !== lia && x.nome !== "Íris" && x.nome !== "Otto" && x.nome !== "Do Beto");
  const outro = copia(arquivo); outro.dados.nome = "Mara";
  /* O cache do servidor esquece em 10 minutos, ou antes. */
  const esquecer = () => ambiente.cache.clear(), comeca = async (F2) => { restaurar(CENA); const q = await perfil(F2 || A); await q.abrir(); await q.colar(arquivo); return q; };
  for (const [letra, como, dito, cedo] of [["A", "perder", "o servidor criou, e a resposta se perdeu", 1], ["B", "cortar", "o pedido nem chegou", 0]]) await caso(letra, async () => {
    const q = await comeca(), a = await q.tocarImportar(como), depois = minhas().length, diz = q.recado(), b = await q.tocarImportar();
    t.igual(letra + " · " + dito + ": repetir pelo mesmo botão deixa uma ficha", [depois, minhas().length, new Set(a.concat(b)).size], [cedo, 1, 1]);
    t.ok("  a janela diz como repetir, e até onde isso vale", /pode ter sido criada ou não/.test(diz) && /“Importar” de novo nesta janela/.test(diz) && /Se fechar a janela, confira em Personagens/.test(diz), diz);
    const fim = q.naTela().pop(); t.igual("  no fim, a janela fecha e oferece abrir a ficha", [!q.janela(), /Abrir ficha/.test((fim || { botoes: [] }).botoes.join())], [true, true]);
    await q.tocar(/Abrir ficha/); t.ok("  e é a que foi criada", String(q.G.location.href).includes(minhas()[0].id), q.G.location.href);
    t.ok("  dizendo que não entrou outra, quando já existia", /nenhuma outra/.test(fim.texto) === !!cedo, fim.texto);
  });
  await caso("C", async () => {
    const q = await comeca(), ops = []; for (const c of ["perder", "cortar", "perder", ""]) ops.push(...await q.tocarImportar(c)); t.igual("C · três sem resposta seguidas: uma ficha, uma operação", [minhas().length, new Set(ops).size], [1, 1]);
  });
  for (const [dito, meio] of [["", () => {}], [", com o servidor já sem a lembrança do cache", esquecer]]) await caso("D" + dito, async () => {
    const q = await comeca(); await q.tocarImportar("perder"); const f = minhas()[0], l = ler(A, f.id); l.dados.nome = "Lia, a Velha"; l.dados.campanhaId = farol; bom(A({ acao: "salvar_personagem", personagemId: f.id, rev: l.rev, dados: l.dados, operacaoId: "op-outra-tela-01" })); meio();
    const antes = JSON.stringify(ler(A, f.id)); await q.tocarImportar(); t.igual("D · alterada em outra tela antes de repetir" + dito + ": uma ficha, com a alteração", [minhas().length, JSON.stringify(ler(A, f.id)) === antes, minhas()[0].nome], [1, true, "Lia, a Velha"]);
  });
  await caso("D vínculo", async () => {
    const q = await comeca(); await q.tocarImportar("perder"); const f = minhas()[0]; bom(A({ acao: "vincular_personagem", campanhaId: farol, personagemId: f.id })); esquecer(); await q.tocarImportar();
    t.igual("  posta numa campanha antes de repetir: uma ficha, e continua lá", minhas().map((x) => [x.id === f.id, x.campanhaId]), [[true, farol]]);
  });
  await caso("E", async () => {
    const q = await comeca(), a = await q.tocarImportar("perder"); await q.colar(outro); const b = await q.tocarImportar();
    t.igual("E · outro arquivo depois da falha: entra o novo, por outra operação", [minhas().map((x) => x.nome).sort(), a[0] !== b[0]], [["Lia", "Mara"], true]);
    const r = await comeca(); await r.tocarImportar("perder"); await r.colar(outro); await r.tocarImportar("cortar"); await r.colar(arquivo); await r.tocarImportar();
    t.igual("  voltar ao primeiro arquivo retoma o primeiro", minhas().map((x) => x.nome), ["Lia"]);
    const s = await comeca(); await s.tocarImportar("perder"); await s.colar(JSON.stringify(arquivo, null, 2)); await s.tocarImportar(); t.igual("  o mesmo arquivo, só com outros espaços, não é outro", minhas().length, 1);
  });
  await caso("F", async () => {
    const q = await comeca(); await q.tocarImportar("perder"); await q.naJanela(/^Cancelar$/); await q.abrir(); await q.colar(arquivo); await q.tocarImportar();
    t.igual("F · fechar a janela e importar de novo: outra ficha", [minhas().length, new Set(minhas().map((x) => x.id)).size], [2, 2]);
    const r = await comeca(); await r.tocarImportar(); await r.abrir(); await r.colar(arquivo); await r.tocarImportar(); t.igual("  e o mesmo depois de uma que deu certo", minhas().length, 2);
  });
  await caso("G", async () => {
    const q = await comeca(); await q.tocarImportar("cortar"); q.rede.conta = B; const saiu = await q.tocarImportar(), diz = q.naTela().map((x) => x.texto).join();
    t.igual("G · outra conta entrou no meio: nada sai em nome dela", [saiu.length, minhas(A).length, minhas(B).length, /OUTRA CONTA ENTROU/.test(diz)], [0, 0, 0, true]);
    q.rede.conta = A; await q.tocarImportar(); t.igual("  de volta à conta de antes, a mesma continua", [minhas(A).length, minhas(B).length], [1, 0]);
  });
  await caso("no ar", async () => {
    const q = await comeca(); let solta; q.rede.depois.criar_personagem = () => new Promise((r) => { solta = r; }); await q.naJanela(/^Importar/); await respira(30); await q.colar(outro); await q.colar(arquivo); await q.tocarImportar(); if (solta) solta(); await respira(60);
    t.igual("dois toques com a primeira resposta ainda a caminho: uma ficha, um aviso", [minhas().length, q.naTela().filter((x) => /Abrir ficha/.test(x.botoes.join())).length, !!q.janela()], [1, 1, false]);
  });
  await caso("excluída", async () => {
    const q = await comeca(); await q.tocarImportar("perder"); const f = minhas()[0].id; bom(A({ acao: "excluir_personagem", personagemId: f })); await q.tocarImportar();
    t.igual("a ficha excluída antes de repetir: a importação cria outra", [minhas().length, minhas()[0].id !== f], [1, true]);
  });
  await caso("custo", async () => {
    if (!CUSTO) return;
    let q = await comeca(); await medir("importar, sem falha", () => q.tocarImportar());
    q = await comeca(); q.rede.perder.criar_personagem = 99; await q.naJanela(/^Importar$/); while (/Importando/.test(q.janela().textContent)) await respira(); q.rede.perder.criar_personagem = 0; await medir("repetir pelo botão", () => q.tocarImportar());
    q = await comeca(); await q.tocarImportar("perder"); esquecer(); await medir("repetir pelo botão, sem o cache", () => q.tocarImportar());
  });

  t.grupo("Importar · as ligações dos blocos nativos");
  await caso("blocos", async () => {
    restaurar(CENA); const ida = async (sistema, bloco) => ler(A, await p.importar({ rama: true, tipo: "personagem", versaoFormato: 1, dados: p.G.RAMAValidacao.exportar("personagem", Object.assign(F.criarFicha({ nome: "Zé", tipoFicha: "universal" }), { tipoFicha: sistema, [sistema]: bloco })).dados })).dados[sistema];
    const g = await ida("goblins", { itens: [{ id: "it-1", nome: "Adaga" }, { id: "it-2", nome: "Anel", equipado: true }], efeitos: [{ id: "ef-1", nome: "Do anel", item: "it-2" }] });
    t.igual("Goblins: o efeito continua do anel que o deu", [g.itens.map((i) => i.id === g.efeitos[0].item), g.itens[1].id !== "it-2"], [[false, true], true]);
    const v = await ida("vampiro", { convicoes: [{ id: "cv-1", texto: "Nunca" }, { id: "cv-2", texto: "Sempre" }], pilares: [{ id: "pi-1", nome: "Ana", convicaoId: "cv-2" }] });
    t.igual("Vampiro: o Pilar continua da Convicção dele", v.convicoes.map((c) => c.id === v.pilares[0].convicaoId), [false, true]);
    const h = await ida("hda", { proezas: [{ id: "p1", chave: "a", inativa: { porCompra: "op-9" } }, { id: "px-op-9", chave: "b", compra: "op-9" }], xp: { compras: [{ id: "op-9", tipo: "trocarProeza", proezaAntiga: "p1", proezaNova: "px-op-9" }] } }), c = (h.xp.compras || [])[0];
    t.igual("Hora de Aventura: a compra continua ligada às proezas", c ? [h.proezas[0].inativa.porCompra === c.id, h.proezas[1].compra === c.id, c.proezaAntiga === h.proezas[0].id, c.proezaNova === h.proezas[1].id] : "sem a compra", [true, true, true, true]);
  });
}

/* =====================================================================
   O GOBLIN COM ESCOLHAS QUE NÃO EXISTEM MAIS
   ===================================================================== */
{
  restaurar(PRONTO);
  const p = await pagina(B, ["registros"].concat(GOBLINS, ["goblins/telas/goblins-comum", "goblins/telas/goblins-criar"]), { telas: true }), R = p.G.RAMAGoblins, Cat = p.G.RAMAGoblinsCatalogo;
  const TRES = [{ id: "ca-1", chave: "pintas", quantidade: null }, { id: "ca-2", chave: "olhosDeVidro", quantidade: 4 }, { id: "ca-3", chave: "bombaRelogio", quantidade: null }];
  const fichaDe = (extra) => { const o = R.fichaVazia(); o.ocupacao = "gatuno"; o.descritor = "mediocre"; o.equipamentoInicial = 0; o.caracteristicas = [{ id: "c", chave: "pintas" }]; R.concluirCriacao(o, () => 1); return Object.assign(p.F.criarFicha({ nome: "Zug", tipoFicha: "goblins" }), { goblins: Object.assign(o, copia(extra)) }); };
  const zug = criar(B, fichaDe({ descritor: "rabugento", supimpa: "nocao", caracteristicas: TRES })), CENA = fotografar();
  const bloco = (id) => ler(B, id || zug).dados.goblins, escolhas = (id) => [bloco(id).descritor, bloco(id).caracteristicas];
  const abrirFicha = async () => { const r = await p.api.lerPersonagem(zug); return { rev: r.rev, ficha: p.F.normalizarFicha(r.dados) }; };
  const salvar = async (l) => bom(await p.api.salvarPersonagem(zug, l.rev, l.ficha));

  t.grupo("Goblins · uma escolha que não existe mais fica guardada");
  t.igual("a criação da ficha guarda o descritor e as três, na ordem, com a quantidade", escolhas(), ["rabugento", TRES]);
  await caso("F e G", async () => {
    for (let i = 0; i < 2; i++) { const l = await abrirFicha(); l.ficha.nome = "Zug " + i; l.ficha.goblins.nomeDeFamilia = "Torto"; await salvar(l); }
    t.igual("mudar outra coisa e salvar, duas vezes: nada se perde, troca ou repete", [ler(B, zug).dados.nome, bloco().nomeDeFamilia].concat(escolhas()), ["Zug 1", "Torto", "rabugento", TRES]);
  });
  await caso("J", async () => {
    const o = R.normalizar(bloco()), limpo = R.normalizar(Object.assign(copia(bloco()), { descritor: "", caracteristicas: [] })), v = (x) => Cat.CHAVES_ATRIBUTO.map((a) => R.calcular(x).atributos[a].valor);
    t.igual("não vale nada nas contas: nem a escolha de +1 que veio com o descritor", v(o), v(limpo));
    t.igual("o resumo da mesa diz qual é, e que não está disponível", R.resumoParaMesa(o).caracteristicas, ["Pintas", "“olhosDeVidro” (indisponível) (4)", "Bomba-relógio"]);
    t.ok("  o que existe continua funcionando", R.bombaRelogio(o, () => 2).ok);
    t.igual("  e a progressão também", (() => { const x = copia(o); const r = R.derrotouOponente(x, {}, () => 6); return [r.ok, x.nivel, x.descritor, x.caracteristicas.length]; })(), [true, 2, "rabugento", 3]);
    const nova = copia(o); nova.criacao.concluida = false;
    t.ok("não conta como escolha para concluir uma criação", R.pendencias(nova).some((x) => /descritor desta ficha não existe mais/.test(x)) && !R.concluirCriacao(nova, () => 1).ok);
    const so = copia(nova); so.descritor = "mediocre"; so.caracteristicas = [copia(TRES[1])]; t.ok("  nem a característica, se for a única", R.pendencias(so).some((x) => /característica desta ficha não existe mais/.test(x)));
    so.caracteristicas.push(copia(TRES[0])); t.igual("  com outra que existe, basta", R.pendencias(so), []);
  });
  t.igual("vazio continua vazio, e o que não tem forma de escolha não entra", (() => { const o = R.normalizar({ descritor: "<b>x</b>", caracteristicas: [{}, null, { chave: "a b" }, { chave: "x".repeat(61) }, { chave: 7 }, { chave: { a: 1 } }, { chave: "pintas" }, { chave: "sumida", quantidade: -3 }] }); return [R.normalizar({}).descritor, o.descritor, o.caracteristicas.map((x) => [x.chave, x.quantidade]), R.escolhasIndisponiveis(R.normalizar({})).descritor]; })(), ["", "", [["pintas", null], ["sumida", 0]], ""]);
  t.igual("um nome que todo objeto tem não passa por definição", (() => { const o = R.normalizar({ descritor: "constructor", caracteristicas: [{ chave: "toString" }] }); return [R.calcular(o).atributos.nocao.valor, R.escolhasIndisponiveis(o).caracteristicas.length]; })(), [2, 1]);
  await caso("volta", async () => {
    Cat.DESCRITORES.rabugento = { nome: "Rabugento", mod: { nocao: 1 }, texto: "" }; Cat.CARACTERISTICAS.olhosDeVidro = { nome: "Olhos de vidro", texto: "", quantidade: "1d6" };
    const o = R.normalizar(bloco()); t.igual("se a definição volta, a escolha volta a valer", [R.calcular(o).atributos.nocao.composicao.map((x) => x.fonte), R.resumoParaMesa(o).caracteristicas[1], R.escolhasIndisponiveis(o).descritor], [["Base", "Rabugento"], "Olhos de vidro (4)", ""]);
    delete Cat.DESCRITORES.rabugento; delete Cat.CARACTERISTICAS.olhosDeVidro;
  });

  t.grupo("Goblins · a janela da criação");
  const janela = () => p.G.document.body.querySelectorAll(".r-modal").pop(), botao = (que) => janela().querySelectorAll("button").find((b) => que.test(b.textContent) || que.test(b.getAttribute("aria-label") || ""));
  const campos = (rotulo) => janela().querySelectorAll(".r-campo").filter((c) => c.querySelector("label") && c.querySelector("label").textContent.trim() === rotulo).map((c) => c.querySelector("select, input"));
  const texto = (s) => s.querySelectorAll("option").filter((o) => o.value === s.value).map((o) => o.textContent)[0];
  const abrir = async (etapa) => { restaurar(CENA); const l = await abrirFicha(); l.mudou = 0; p.G.RAMAGoblinsCriar.abrir({ ctx: { ficha: l.ficha, personagemId: zug, podeEditar: () => true, atualizar() {}, alterou() { l.mudou++; } }, etapa }); await respira(); return l; };
  const equipar = async () => { for (let i = 0; i < 5; i++) { const r = janela().querySelectorAll("input").find((x) => x.getAttribute("name") === "gob-eq"); if (r) { r.dispatchEvent(new p.G.Event("change")); return; } clicar(botao(/^Próximo$/)); await respira(); } throw new Error("sem o equipamento"); };
  await caso("H cancelar", async () => {
    const l = await abrir("ocupacao"); t.igual("abre na etapa pedida, com o descritor antigo escolhido e dito", [texto(campos("Descritor")[0]), /Este descritor não existe mais no catálogo/.test(janela().textContent)], ["“rabugento” (indisponível)", true]);
    escolher(campos("Descritor")[0], "mediocre"); await p.naJanela(/^Salvar sem concluir$/).catch(() => {}); t.igual("  (trocar e salvar troca)", l.ficha.goblins.descritor, "mediocre");
    const m = await abrir("ocupacao"); escolher(campos("Descritor")[0], "mediocre"); clicar(botao(/^Fechar/)); await respira();
    t.igual("  cancelar não muda nada", [m.mudou, m.ficha.goblins.descritor, m.ficha.goblins.caracteristicas], [0, "rabugento", TRES]);
  });
  await caso("H ocupação", async () => {
    const l = await abrir(); clicar(botao(/^3\. Ocupação$/)); await respira(); escolher(campos("Ocupação")[0], "lider"); await respira();
    await equipar(); await p.naJanela(/^Concluir a criação$/); await salvar(l);
    t.igual("trocar só a ocupação, numa ficha já criada: conclui, e as antigas ficam", [bloco().ocupacao].concat(escolhas()), ["lider", "rabugento", TRES]);
  });
  await caso("I trocar", async () => {
    const l = await abrir("caracteristica"); t.ok("a característica antiga aparece, com a quantidade e o que fazer", /“olhosDeVidro” \(indisponível\) \(4\) — não existe mais no catálogo/.test(janela().textContent));
    escolher(campos("Trocar por")[0], "azul"); await respira(); await p.naJanela(/^Concluir a criação$/); await salvar(l);
    const d = bloco().caracteristicas; t.igual("trocar a segunda: a nova fica no lugar dela, e as outras duas não mudam", [d.map((x) => x.chave), d[0], d[2], d[1].id !== "ca-2", bloco().descritor], [["pintas", "azul", "bombaRelogio"], TRES[0], TRES[2], true, "rabugento"]);
  });
  await caso("I tirar", async () => {
    let l = await abrir("caracteristica"); clicar(botao(/^Tirar “olhosDeVidro”/)); await respira(); await p.naJanela(/^Concluir a criação$/); await salvar(l);
    t.igual("tirar a segunda: ficam as outras duas", bloco().caracteristicas, [TRES[0], TRES[2]]);
    l = await abrir("ocupacao"); escolher(campos("Descritor")[0], "mediocre"); await respira(); await p.naJanela(/^Concluir a criação$/); await salvar(l);
    t.igual("trocar o descritor: vale o novo, e as características ficam", escolhas(), ["mediocre", TRES]);
    l = await abrir("ocupacao"); escolher(campos("Descritor")[0], ""); await respira(); await p.naJanela(/^Salvar sem concluir$/); await salvar(l);
    t.igual("tirar o descritor: fica vazio, e as características ficam", escolhas(), ["", TRES]);
  });

  t.grupo("Goblins · arma favorita e magias do Bruxo que não existem mais");
  const MAG = ["fogo", "sumico", "cura"], daOcupacao = (ocupacao, extra) => { const f = fichaDe({}); Object.assign(f.goblins, copia(extra || {}), { ocupacao }); f.goblins.itens = [{ id: "it-esp", chave: "espada", categoria: "arma", nome: "Espada", equipado: true }, { id: "it-vel", chave: "espadaVelha", categoria: "arma", nome: "Espada velha", equipado: true, personalizado: { arma: { bonus: 1, maos: 1, ataque: "corporal" } } }]; return f; };
  const esc = (o) => Object.assign({ armaFavorita: "", especieInimiga: "", magias: [], grupoWar: "", equipamentoWar: [], inicialCthulin: "" }, o);
  const merc = criar(B, daOcupacao("mercenario", { escolhas: esc({ armaFavorita: "espadaVelha" }) })), bruxo = criar(B, daOcupacao("bruxo", { escolhas: esc({ magias: MAG }) })), tres = criar(B, daOcupacao("bruxo", { escolhas: esc({ magias: ["x1", "x2", "x3"] }) })), CENA2 = fotografar();
  const lerF = async (id) => { const r = await p.api.lerPersonagem(id); return { rev: r.rev, ficha: p.F.normalizarFicha(r.dados) }; }, grava = async (id, l) => bom(await p.api.salvarPersonagem(id, l.rev, l.ficha)), guardadas = (id) => { const e = bloco(id).escolhas; return e.armaFavorita || e.magias; };
  const abrirDe = async (id, etapa) => { restaurar(CENA2); const l = await lerF(id); p.G.RAMAGoblinsCriar.abrir({ ctx: { ficha: l.ficha, personagemId: id, podeEditar: () => true, atualizar() {}, alterou() {} }, etapa: etapa || "equipamento" }); await respira(); return l; };
  const mestre = (o, chave) => R.montarAtaque(o, { armaId: o.itens.find((i) => i.chave === chave).id }), caixa = (nome) => janela().querySelectorAll(".r-marca").find((x) => x.textContent.trim() === nome).querySelector("input"), marcar = async (nome, v) => { const c = caixa(nome); c.checked = v; c.dispatchEvent(new p.G.Event("change")); await respira(); };
  await caso("H", async () => {
    restaurar(CENA2); for (let i = 0; i < 2; i++) { const l = await lerF(merc); l.ficha.nome = "Zug " + i; await grava(merc, l); }
    const o = R.normalizar(bloco(merc)); t.igual("H · mudar o nome e salvar, duas vezes: a arma favorita continua, sem o bônus", [ler(B, merc).dados.nome, o.escolhas.armaFavorita, JSON.stringify([mestre(o, "espada"), mestre(o, "espadaVelha")]).includes("Mestre de Armas")], ["Zug 1", "espadaVelha", false]);
    t.igual("  a ficha diz qual é", [R.nomeDaArma(o), R.escolhasIndisponiveis(o).arma], ["“espadaVelha” (indisponível)", "“espadaVelha” (indisponível)"]);
    Cat.ARMAS.espadaVelha = Object.assign({}, Cat.ARMAS.espada, { nome: "Espada velha" }); const c = mestre(R.normalizar(bloco(merc)), "espadaVelha").composicao || []; delete Cat.ARMAS.espadaVelha;
    t.igual("N · se a arma volta, o bônus volta, uma vez só", c.filter((x) => x.fonte === "Mestre de Armas").length, 1);
    const w = R.normalizar(Object.assign(bloco(merc), { escolhas: esc({ armaFavorita: "espadaSerra" }) })); t.igual("uma arma de adaptação desligada não é uma que não existe", [w.escolhas.armaFavorita, R.nomeDaArma(w), R.escolhasIndisponiveis(w).arma], ["espadaSerra", "Espada Serra (adaptação desligada)", ""]);
  });
  await caso("I", async () => {
    restaurar(CENA2); for (let i = 0; i < 2; i++) { const l = await lerF(bruxo); l.ficha.nome = "Zug " + i; await grava(bruxo, l); }
    const o = R.normalizar(bloco(bruxo)); t.igual("I · Bruxo com uma que não existe: as três ficam, na ordem, e só as outras funcionam", [guardadas(bruxo), R.magiasDisponiveis(o).map((x) => x.magia), R.conjurar(copia(o), { magia: "fogo" }, () => 3).ok, R.conjurar(copia(o), { magia: "sumico" }, () => 3).ok], [MAG, ["fogo", "cura"], true, false]);
    t.igual("  e um nome que todo objeto tem não vira magia", (() => { const x = R.normalizar(Object.assign(copia(o), { escolhas: esc({ magias: ["constructor"], armaFavorita: "toString" }) })); return [R.magiasDisponiveis(x).length, R.conjurar(x, { magia: "constructor" }, () => 3).ok, R.nomeDaArma(x)]; })(), [0, false, "“toString” (indisponível)"]);
    t.igual("  no máximo três, sem repetir, e sem o que não tem forma de escolha", R.normalizar(Object.assign(copia(o), { escolhas: esc({ magias: ["fogo", "fogo", { a: 1 }, "<b>", "invocacao", "y1", "y2", "cura"], armaFavorita: "<i>" }) })).escolhas, esc({ magias: ["fogo", "invocacao", "y1"] }));
    t.igual("  uma magia que existe e não é do Bruxo fica anotada, sem poder ser conjurada", (() => { const x = R.normalizar(Object.assign(copia(o), { escolhas: esc({ magias: ["fogo", "invocacao"] }) })); return [R.magiasDisponiveis(x).map((m) => m.magia), R.conjurar(x, { magia: "invocacao" }, () => 3).ok, R.escolhasIndisponiveis(x).magias.length]; })(), [["fogo"], false, 1]);
    Cat.MAGIAS.sumico = Object.assign({}, Cat.MAGIAS.gelo, { nome: "Sumiço" }); Cat.MAGIAS_DO_BRUXO.push("sumico"); const v = R.normalizar(bloco(bruxo)); t.igual("N · se a magia volta, volta a funcionar, no lugar dela", [R.magiasDisponiveis(v).map((x) => x.magia), R.escolhasIndisponiveis(v).magias], [MAG, []]); delete Cat.MAGIAS.sumico; Cat.MAGIAS_DO_BRUXO.pop();
  });
  if (CUSTO) { restaurar(CENA2); let l = await lerF(bruxo); await medir("salvar um goblin", () => grava(bruxo, l)); l = await lerF(bruxo); await medir("salvar de novo", () => grava(bruxo, l)); }
  await caso("J", async () => {
    const l = await abrirDe(tres); t.igual("J · as três sem existir: cada uma com a própria troca", [campos("Trocar por").length, guardadas(tres)], [3, ["x1", "x2", "x3"]]);
    escolher(campos("Trocar por")[1], "gelo"); await respira(); escolher(campos("Trocar por")[1], "morte"); await respira(); t.ok("  a já escolhida não aparece de novo", !campos("Trocar por")[0].querySelectorAll("option").some((x) => x.value === "gelo"));
    await p.naJanela(/^Concluir a criação$/); await grava(tres, l); t.igual("  trocadas a segunda e a terceira, a primeira fica", guardadas(tres), ["x1", "gelo", "morte"]);
  });
  await caso("K", async () => {
    let l = await abrirDe(bruxo); t.ok("K · a janela diz que a magia não existe mais", /“sumico” \(indisponível\) — não existe mais no catálogo/.test(janela().textContent));
    await marcar("Relâmpago", true); t.igual("  marcar outra com três escolhidas não tira nenhuma, e diz o que fazer", [l.ficha.goblins.escolhas.magias, caixa("Relâmpago").checked, /troque ou tire a que não existe mais/.test(p.naTela().map((x) => x.texto).join())], [MAG, false, true]);
    escolher(campos("Trocar por")[0], "relampago"); await respira(); await p.naJanela(/^Concluir a criação$/); await grava(bruxo, l); t.igual("  trocar: a nova fica no lugar, e as outras não mudam", guardadas(bruxo), ["fogo", "relampago", "cura"]);
    l = await abrirDe(bruxo); clicar(botao(/^Tirar “sumico”/)); await respira(); await marcar("Morte", true); await p.naJanela(/^Concluir a criação$/); await grava(bruxo, l); t.igual("  tirar e marcar outra", guardadas(bruxo), ["fogo", "cura", "morte"]);
    l = await abrirDe(bruxo); clicar(botao(/^Tirar “sumico”/)); await respira(); await p.naJanela(/^Salvar sem concluir$/); await grava(bruxo, l); t.igual("  só tirar", guardadas(bruxo), ["fogo", "cura"]);
    l = await abrirDe(merc); t.igual("  a arma antiga aparece escolhida", texto(campos("Arma favorita (Mestre de Armas)")[0]), "“espadaVelha” (indisponível)"); escolher(campos("Arma favorita (Mestre de Armas)")[0], "espada"); await respira(); await p.naJanela(/^Concluir a criação$/); await grava(merc, l);
    t.igual("  trocar a arma: vale a nova", [guardadas(merc), JSON.stringify(mestre(R.normalizar(bloco(merc)), "espada")).includes("Mestre de Armas")], ["espada", true]);
    l = await abrirDe(merc); escolher(campos("Arma favorita (Mestre de Armas)")[0], ""); await respira(); await p.naJanela(/^Salvar sem concluir$/); await grava(merc, l); t.igual("  tirar a arma: fica vazia", bloco(merc).escolhas.armaFavorita, "");
  });
  await caso("L", async () => {
    let l = await abrirDe(bruxo); clicar(botao(/^Tirar “sumico”/)); await respira(); clicar(botao(/^Fechar/)); await respira(); t.igual("L · cancelar não muda nada", l.ficha.goblins.escolhas.magias, MAG);
    l = await abrirDe(bruxo, "ocupacao"); escolher(campos("Ocupação")[0], "lider"); await respira(); await equipar(); await p.naJanela(/^Concluir a criação$/); await grava(bruxo, l); t.igual("  trocar só a ocupação: as magias ficam guardadas", [bloco(bruxo).ocupacao, guardadas(bruxo)], ["lider", MAG]);
    t.igual("  e quem não usa magias não é avisado delas", R.escolhasIndisponiveis(R.normalizar(bloco(bruxo))).magias, []);
    restaurar(CENA2); const m = novaMesa(A, "Covil", { sistema: "goblins" }); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); for (const id of [merc, bruxo]) bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: id })); globalThis.roladorDeGoblins = () => 6;
    for (const [n, id] of [[1, merc], [2, bruxo]]) bom(A({ acao: "goblins_operar", campanhaId: m, opId: "op-gob-000000" + n, operacao: { tipo: "progressao", personagem: id, oponente: "" } })); delete globalThis.roladorDeGoblins;
    t.igual("  uma ação da mesa também não as tira", [bloco(merc).nivel, guardadas(merc), bloco(bruxo).nivel, guardadas(bruxo)], [2, "espadaVelha", 2, MAG]);
  });
  await caso("M", async () => {
    restaurar(CENA2); const q = await perfil(B), um = await q.importar(q.exportar(merc)), dois = await q.importar(q.exportar(bruxo)); t.igual("M · exportar e importar: as escolhas vêm na nova", [guardadas(um), guardadas(dois), um !== merc], ["espadaVelha", MAG, true]);
  });
  await caso("N", async () => {
    restaurar(CENA2); const def = Cat.normalizarMagiaHomebrew({ nome: "Estilhaço", resultados: [{ texto: "Nada" }, { texto: "Um" }, { texto: "Dois" }, { texto: "Três" }], homebrewId: "c3c3c3c3" }), id = criar(B, daOcupacao("bruxo", { escolhas: esc({ magias: ["fogo", def.chave, "sumico"] }), homebrew: { magias: { [def.chave]: def } } })), o = R.normalizar(bloco(id));
    t.igual("N · a magia Homebrew com a cópia na ficha funciona, ao lado de uma que não existe", [o.escolhas.magias, R.magiasDisponiveis(o).map((x) => x.magia), o.homebrew.magias[def.chave].nome, R.conjurar(copia(o), { magia: def.chave }, () => 3).ok], [["fogo", def.chave, "sumico"], ["fogo", def.chave], "Estilhaço", true]);
    t.igual("  sem cópia nem biblioteca, fica guardada e com nome legível", (() => { const x = R.normalizar(Object.assign(copia(o), { escolhas: esc({ magias: ["hbgm-zzzzzzzz-abcdef"] }), homebrew: {} })); return [x.escolhas.magias, R.escolhasIndisponiveis(x).magias]; })(), [["hbgm-zzzzzzzz-abcdef"], ["Magia Homebrew (indisponível)"]]);
  });
  await caso("O", async () => {
    const nova = (ocupacao, e) => { const o = R.fichaVazia(); Object.assign(o, { ocupacao, descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }], escolhas: esc(e) }); const x = copia(o), r = R.concluirCriacao(x, () => 1); return [r.ok, r.ok ? "" : r.motivo]; };
    t.igual("O · uma criação nova não conclui com a arma que não existe", nova("mercenario", { armaFavorita: "espadaVelha" }), [false, "A arma favorita desta ficha não existe mais: escolha outra."]);
    t.igual("  nem com uma magia que não existe", [nova("bruxo", { magias: MAG }), nova("bruxo", { magias: ["fogo", "gelo", "cura"] })[0]], [[false, "Magias: escolha 3 (2/3 — uma das escolhidas não existe mais)."], true]);
    t.igual("  e vazio continua sendo outra coisa", [nova("mercenario", {})[1], nova("bruxo", {})[1]], ["Mestre de Armas: escolha a arma favorita.", "Magias: escolha 3 (0/3)."]);
  });

  t.grupo("Goblins · turminha, equipamento do WarGoblin e item inicial do Cthulin que não existem mais");
  const WAR = Cat.WARGOBLIN, G0 = copia(WAR.grupos), MD = Object.keys(G0).find((k) => /Mecânicos Doidos/.test(G0[k].nome)), OUTRA = Object.keys(G0).find((k) => k !== MD && G0[k].ocupacao !== G0[MD].ocupacao);
  const deWar = () => { const o = R.fichaVazia(); Object.assign(o, { ocupacao: G0[MD].ocupacao, descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }], escolhas: esc({ grupoWar: MD, equipamentoWar: ["pistolaBolter", "espadaSerra"], magias: ["fogo", "gelo", "cura"], armaFavorita: "espada" }) }); o.opcoes.adaptacoes.wargoblin = true; const r = R.concluirCriacao(o, () => 1); if (!r.ok) throw new Error(r.motivo); return Object.assign(p.F.criarFicha({ nome: "Zog", tipoFicha: "goblins" }), { goblins: o }); };
  const deCthulin = () => { const f = fichaDe({}), o = R.fichaVazia(); Object.assign(o, { ocupacao: "gatuno", descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }], escolhas: esc({ inicialCthulin: "chapeu" }) }); o.opcoes.adaptacoes.cthulin = true; R.concluirCriacao(o, () => 1); f.nome = "Shub"; f.goblins = o; return f; };
  /* O catálogo perde as opções: o Chapéu continua existindo como item. */
  const some = () => { delete WAR.grupos[MD]; WAR.equipamento = WAR.equipamento.filter((k) => k !== "espadaSerra"); Cat.CTHULIN.inicial = Cat.CTHULIN.inicial.filter((k) => k !== "chapeu"); }, volta = () => { Object.assign(WAR.grupos, copia(G0)); WAR.equipamento = EQ0.slice(); Cat.CTHULIN.inicial = IN0.slice(); }, EQ0 = WAR.equipamento.slice(), IN0 = Cat.CTHULIN.inicial.slice();
  const zog = criar(B, deWar()), shub = criar(B, deCthulin()); { const l = await lerF(zog), i = l.ficha.goblins.itens; i[0].nome = "Mexida"; l.ficha.goblins.itens = i.filter((x) => x.chave !== "pistolaBolter"); await grava(zog, l); }
  Object.assign(CENA2, fotografar()); some();
  const war = (id) => { const e = bloco(id || zog).escolhas; return [e.grupoWar, e.equipamentoWar]; }, ANTIGAS = [MD, ["pistolaBolter", "espadaSerra"]], bolsa = (id) => JSON.stringify(bloco(id).itens), dito = () => R.escolhasIndisponiveis(R.normalizar(bloco(zog)));
  await caso("L", async () => {
    restaurar(CENA2); const itens = bolsa(zog); for (let i = 0; i < 2; i++) { const l = await lerF(zog); l.ficha.nome = "Zog " + i; await grava(zog, l); }
    t.igual("L · WarGoblin: mudar o nome e salvar, duas vezes: a turminha, os dois equipamentos e o inventário ficam", [ler(B, zog).dados.nome, war(), bolsa(zog) === itens], ["Zog 1", ANTIGAS, true]);
    t.ok("  a ficha diz o que não existe mais", dito().turminha === "“" + MD + "” (indisponível)" && dito().equipamentoWar.length === 1 && /\(indisponível\)$/.test(dito().equipamentoWar[0]), JSON.stringify(dito()));
    t.igual("  e o nome da ocupação continua legível", R.nomeDaOcupacao(R.normalizar(bloco(zog))), Cat.OCUPACOES[G0[MD].ocupacao].nome);
    volta(); t.igual("  se voltam ao catálogo, voltam a valer", [R.nomeDaOcupacao(R.normalizar(bloco(zog))), dito().turminha, dito().equipamentoWar], [G0[MD].nome, "", []]); some();
  });
  await caso("M cthulin", async () => {
    restaurar(CENA2); const itens = bolsa(shub), l = await lerF(shub); l.ficha.nome = "Shub 2"; await grava(shub, l); const o = R.normalizar(bloco(shub));
    t.igual("M · Cthulin: o item inicial que não é mais uma opção fica, e o Chapéu do inventário também", [o.escolhas.inicialCthulin, R.escolhasIndisponiveis(o).inicialCthulin, bolsa(shub) === itens, JSON.parse(itens).some((x) => x.chave === "chapeu")], ["chapeu", Cat.itemDoCatalogo("chapeu").def.nome + " (indisponível)", true, true]);
    const j = await abrirDe(shub); t.ok("  a janela o mostra escolhido, e diz o que fazer", /\(indisponível\)$/.test(texto(campos("Cthulin: comece com")[0])) && /não existe mais entre as opções/.test(janela().textContent));
    escolher(campos("Cthulin: comece com")[0], "livroEspecial"); await respira(); await p.naJanela(/^Concluir a criação$/); await grava(shub, j); t.igual("  trocar vale para a escolha, e não dá o item de novo", [bloco(shub).escolhas.inicialCthulin, bolsa(shub) === itens], ["livroEspecial", true]);
  });
  await caso("N war", async () => {
    let l = await abrirDe(zog); const itens = bolsa(zog); t.ok("N · a janela mostra o equipamento antigo no lugar dele", /não existe mais entre as opções\. Ocupa um dos dois/.test(janela().textContent) && /Os itens do inventário não mudam/.test(janela().textContent) && campos("Trocar por").length === 1);
    escolher(campos("Trocar por")[0], WAR.equipamento.find((k) => k !== "pistolaBolter")); await respira(); await p.naJanela(/^Concluir a criação$/); await grava(zog, l);
    t.igual("  trocar só ele: a turminha antiga e o outro ficam, e o inventário também", [war()[0], war()[1][0], war()[1].length, war()[1][1] !== "espadaSerra", bolsa(zog) === itens], [MD, "pistolaBolter", 2, true, true]);
    l = await abrirDe(zog); clicar(botao(/^Tirar .*indisponível/)); await respira(); await p.naJanela(/^Salvar sem concluir$/); await grava(zog, l); t.igual("  tirar só ele", war(), [MD, ["pistolaBolter"]]);
    l = await abrirDe(zog, "ocupacao"); const tur = () => campos("Turminha (WarGoblin 40k, p. 36)")[0]; t.ok("  a turminha antiga aparece escolhida", /\(indisponível\)$/.test(texto(tur())) && /Esta turminha não existe mais/.test(janela().textContent));
    escolher(tur(), OUTRA); await respira(); await p.naJanela(/^Salvar sem concluir$/); await grava(zog, l); t.igual("  escolher outra traz a ocupação dela, e o equipamento antigo fica", [bloco(zog).ocupacao, war(), bolsa(zog) === itens], [G0[OUTRA].ocupacao, [OUTRA, ANTIGAS[1]], true]);
    l = await abrirDe(zog, "ocupacao"); escolher(tur(), OUTRA); await respira(); clicar(botao(/^Fechar/)); await respira(); t.igual("  cancelar não muda nada", [l.ficha.goblins.escolhas.grupoWar, l.ficha.goblins.escolhas.equipamentoWar], ANTIGAS);
  });
  await caso("O adaptação", async () => {
    restaurar(CENA2); const liga = async (id, k, v) => { const l = await lerF(id); l.ficha.goblins.opcoes.adaptacoes[k] = v; await grava(id, l); }; await liga(zog, "wargoblin", false); await liga(shub, "cthulin", false);
    t.igual("O · desligar a adaptação guarda as escolhas, sem aviso nenhum", [war(), dito().turminha, dito().equipamentoWar, bloco(shub).escolhas.inicialCthulin, R.escolhasIndisponiveis(R.normalizar(bloco(shub))).inicialCthulin], [ANTIGAS, "", [], "chapeu", ""]);
    await liga(zog, "wargoblin", true); await liga(shub, "cthulin", true); t.igual("  ligar de novo as traz", [war(), dito().equipamentoWar.length, bloco(shub).escolhas.inicialCthulin], [ANTIGAS, 1, "chapeu"]);
  });
  await caso("P", async () => {
    for (const [nome, id] of [["WarGoblin", zog], ["Cthulin", shub]]) { let l = await abrirDe(id); const itens = bolsa(id); for (let i = 0; i < 2; i++) { await p.naJanela(/^Concluir a criação$/); await grava(id, l); l = await lerF(id); p.G.RAMAGoblinsCriar.abrir({ ctx: { ficha: l.ficha, personagemId: id, podeEditar: () => true, atualizar() {}, alterou() {} }, etapa: "equipamento" }); await respira(); } clicar(botao(/^Fechar/)); await respira(); t.igual("P · " + nome + ": abrir, concluir de novo e cancelar não dá nem devolve item (o vendido não volta, o mexido fica)", bolsa(id) === itens, true); }
    const pk = R.fichaVazia(); Object.assign(pk, { ocupacao: "treinador", descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }] }); pk.opcoes.adaptacoes.pokepragas = true; R.concluirCriacao(pk, () => 1); const deu = pk.adaptacoes.pokepragas.pragas.length; pk.adaptacoes.pokepragas.pragas = []; R.concluirCriacao(pk, () => 1, { ocupacaoAntes: "treinador" });
    t.igual("  nem a PokéPraga inicial de quem já a soltou", [deu, pk.adaptacoes.pokepragas.pragas.length], [1, 0]); pk.ocupacao = "treinador"; R.concluirCriacao(pk, () => 1, { ocupacaoAntes: "gatuno" }); t.igual("  quem acaba de virar Treinador ganha a dele", pk.adaptacoes.pokepragas.pragas.length, 1);
  });
  await caso("Q", async () => {
    const nova = (ad, e) => { const o = R.fichaVazia(); Object.assign(o, { ocupacao: "gatuno", descritor: "mediocre", equipamentoInicial: 0, caracteristicas: [{ id: "c", chave: "pintas" }], escolhas: esc(e) }); o.opcoes.adaptacoes[ad] = true; const r = R.concluirCriacao(o, () => 1); return [r.ok, r.ok ? "" : r.motivo]; }, dois = WAR.equipamento.slice(0, 2);
    t.igual("Q · uma criação nova não conclui com a turminha que não existe", nova("wargoblin", { grupoWar: MD, equipamentoWar: dois }), [false, "WarGoblin: a turminha desta ficha não existe mais: escolha outra."]);
    t.igual("  nem com o equipamento", nova("wargoblin", { grupoWar: OUTRA, equipamentoWar: [dois[0], "espadaSerra"] }), [false, "WarGoblin: escolha dois equipamentos (1/2 — um dos escolhidos não existe mais)."]);
    t.igual("  nem com o item inicial do Cthulin", nova("cthulin", { inicialCthulin: "chapeu" }), [false, "Cthulin: o item inicial desta ficha não existe mais: escolha outro."]);
    t.igual("  e vazio continua sendo outra coisa", [nova("wargoblin", {})[1], nova("cthulin", {})[1]], ["WarGoblin: escolha a turminha.", "Cthulin: comece com um Chapéu ou um Livro Especial."]);
    const f = R.normalizar({ escolhas: esc({ grupoWar: "<b>", equipamentoWar: ["pistolaBolter", { a: 1 }, "pistolaBolter", "x1"], inicialCthulin: { a: 1 } }) }).escolhas; t.igual("  o que não tem forma de escolha não entra, e são dois no máximo", [f.grupoWar, f.equipamentoWar, f.inicialCthulin], ["", ["pistolaBolter", "pistolaBolter"], ""]);
    const proto = R.normalizar({ escolhas: esc({ grupoWar: "constructor" }), opcoes: { adaptacoes: { wargoblin: true } } }); t.ok("  um nome que todo objeto tem não vira turminha", !R.defDaTurminha("constructor") && /indisponível/.test(R.escolhasIndisponiveis(proto).turminha));
  });
  for (const [ditoP, mais] of [["no Perfil", []], ["numa página com as regras", GOBLINS]]) await caso("R " + ditoP, async () => {
    restaurar(CENA2); const q = await perfil(B, mais), um = await q.importar(q.exportar(zog)), dois = await q.importar(q.exportar(shub)), itens = (id) => bloco(id).itens.map((x) => [x.chave, x.nome]);
    t.igual("R · exportar e importar " + ditoP + ": as escolhas vêm, com o inventário como estava", [war(um), bloco(dois).escolhas.inicialCthulin, itens(um), itens(dois)], [ANTIGAS, "chapeu", itens(zog), itens(shub)]);
  });
  volta();

  t.grupo("Goblins · Homebrew, arquivo e campanha");
  await caso("K", async () => {
    restaurar(CENA); const def = Cat.normalizarDescritorHomebrew({ nome: "Esperto", mod: { nocao: 1 }, texto: "Pensa.", homebrewId: "b2b2b2b2" });
    const id = criar(B, fichaDe({ descritor: def.chave, homebrew: { descritores: { [def.chave]: def } } })), o = bloco(id);
    t.igual("com a cópia na ficha, o descritor Homebrew vale", [o.descritor === def.chave, o.homebrew.descritores[def.chave].nome, R.calcular(R.normalizar(o)).atributos.nocao.valor, R.escolhasIndisponiveis(R.normalizar(o)).descritor], [true, "Esperto", 3, ""]);
    const orfa = R.normalizar({ descritor: "hbgd-zzzzzzzz-abcdef" }); t.igual("  sem a cópia nem a biblioteca, fica guardado como indisponível", [orfa.descritor, R.nomeDoDescritor(orfa)], ["hbgd-zzzzzzzz-abcdef", "Descritor Homebrew (indisponível)"]);
  });
  for (const [dito, mais] of [["no Perfil", []], ["numa página com as regras", GOBLINS]]) await caso("L " + dito, async () => {
    restaurar(CENA); const q = await perfil(B, mais), nova = await q.importar(q.exportar(zug)), d = bloco(nova);
    t.igual("exportar e importar " + dito + ": as escolhas antigas vêm na nova", [nova !== zug, d.descritor, d.supimpa, d.caracteristicas.map((x) => [x.chave, x.quantidade]), new Set(d.caracteristicas.map((x) => x.id)).size], [true, "rabugento", "nocao", TRES.map((x) => [x.chave, x.quantidade]), 3]);
  });
  await caso("campanha", async () => {
    restaurar(CENA); const m = novaMesa(A, "Covil", { sistema: "goblins" }); bom(A({ acao: "salvar_participantes", campanhaId: m, membros: [conta(B)] })); bom(B({ acao: "vincular_personagem", campanhaId: m, personagemId: zug }));
    const x = bom(A({ acao: "ler_goblins", campanhaId: m })).dados; t.ok("a mesa abre e mostra a característica indisponível", JSON.stringify(x).includes("“olhosDeVidro” (indisponível) (4)"));
    globalThis.roladorDeGoblins = () => 6; bom(A({ acao: "goblins_operar", campanhaId: m, opId: "op-gob-0000001", operacao: { tipo: "progressao", personagem: zug, oponente: "" } })); delete globalThis.roladorDeGoblins;
    t.igual("  uma ação da mesa na ficha não tira as escolhas", [bloco().nivel].concat(escolhas()), [2, "rabugento", TRES]);
  });
}
t.fim();
