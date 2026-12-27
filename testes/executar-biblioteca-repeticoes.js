/* =====================================================================
   R.A.M.A. — testes: o que se pediu entra uma vez, e como se pediu
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-repeticoes.js
       deno run --allow-read testes/executar-biblioteca-repeticoes.js --servico-avancado

   Os módulos de verdade do site (js/api.js, a ficha, o editor de imagem)
   contra o backend no Apps Script simulado, com a resposta perdida depois de
   o servidor gravar, outra aba mexendo no meio e pedidos de antes chegando
   de novo: a criação nova nasce com a visibilidade escolhida; uma imagem
   retirada não volta; e "Tentar de novo", na ficha, não passa por cima do
   que se decidiu depois. As letras A a C e E são os critérios da Rodada 7D.
   Confere a resposta, o aviso e as linhas gravadas nas abas. Dados
   sintéticos.
   ===================================================================== */

import { ambiente, t, A, B, C, id, op, PNG, organizar, mover, ver, biblioteca, linhasDe, folha, fotografar, restaurar, PRONTO } from "./biblioteca-cenario.js";
import { pagina, daTela, DA_BIBLIOTECA } from "./biblioteca-cliente.js";
import { FLUXOS, escopoDe } from "./biblioteca-fluxos.js";

const copia = (x) => JSON.parse(JSON.stringify(x));
const linha = (x) => linhasDe("HOMEBREW").find((h) => h.id === x) || null;
const conteudo = (x) => { const h = linha(x); return h ? JSON.parse(h.dadosJson) : null; };
const chamadas = (n) => linhasDe("HOMEBREW").filter((h) => h.nome === n);
const respira = (ms) => new Promise((r) => setTimeout(r, ms || 5));
/* Uma edição feita em outra aba, no editor da biblioteca. */
const editar = (x, muda) => { const d = A({ acao: "ler_homebrew", homebrewId: x }).dados, base = d.atualizadoEm; ["criadoEm", "atualizadoEm", "meu"].forEach((k) => delete d[k]); const r = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, base, dados: Object.assign(d, muda) }); if (!r.ok) throw new Error("não editou: " + r.erro); return r; };
const excluirEmOutraTela = (x) => { const r = A({ acao: "excluir_homebrew", homebrewId: x }); if (!r.ok) throw new Error("não excluiu: " + r.erro); ambiente.cache.clear(); };
/* O que outra conta alcança de uma criação, por cada porta. */
const alcanca = (F, x) => [F({ acao: "ler_homebrew", homebrewId: x }).ok, biblioteca(F, { area: "publicas" }).dados.registros.some((r) => r.id === x),
  organizar({ tipo: "favoritar", itens: ["f:" + x], para: "" }, null, F).ok && biblioteca(F).dados.favoritos.some((f) => f.id === x)];
const TUDO = [true, true, true], NADA = [false, false, false];
const PNG2 = PNG + "AAAA", PNG3 = PNG + "BBBB", NOMES = { [PNG]: "A", [PNG2]: "B", [PNG3]: "C", "": "nenhuma" };
const daAna = id["Pública da Ana"];
const lerImagem = (F, x) => F({ acao: "ler_imagem_criatura", criaturaId: x || daAna });
const qual = (F, x) => { const r = lerImagem(F || A, x); return r.ok ? NOMES[r.dados.imagem] || "?" : r.erro; };

/* =====================================================================
   A · A VISIBILIDADE DE UMA CRIAÇÃO NOVA É A ESCOLHIDA
   ===================================================================== */

/* Cada tipo como o editor dele monta: quase todos já nascem com um id local. */
const NOVAS = [
  ["ritual de Ordem", (p) => Object.assign(p.F.criarRitual({ nome: "Maré Alta", circulo: "2", elemento: "Morte", versoes: [{ nome: "Discente", custo: 2 }] }), { tipo: "ritual" })],
  ["habilidade avulsa", (p) => Object.assign(p.H.criarHabilidade({ nome: "Olho do Farol", texto: "Sintética." }), { tipo: "habilidade" })],
  ["item", (p) => p.F.criarItem("arma", { nome: "Lança do Farol", dano: "1d8" })],
  ["criatura", (p) => p.G.RAMACriaturas.criar({ nome: "Guardião do Farol" })],
  ["criatura nativa de Vampiro", (p) => Object.assign(p.G.RAMACriaturas.criarNativa("vampiro", {}), { nome: "Vigia da Doca" })],
  ["modelo estrutural (progressão)", () => ({ tipo: "progressao", nome: "Trilha do Farol", descricao: "", sistema: "universal", modelo: { sistema: "universal", grupo: "estrutural", subtipo: "progressao", def: { nome: "Trilha do Farol" } } })],
];
t.grupo("A1 a A3 · Uma criação nova nasce com a visibilidade escolhida");
for (const [que, montar] of NOVAS) {
  const visto = [];
  for (const visibilidade of ["publico", "privado"]) {
    restaurar(PRONTO);
    const p = await pagina(A), r = await p.api.salvarHomebrew(Object.assign(montar(p), { visibilidade }), p.api.gravacaoDe(null, null)), x = r.dados && r.dados.id;
    visto.push([r.ok, linha(x).visibilidade, alcanca(B, x), alcanca(C, x)]);
  }
  t.igual(que + ": pública, outra conta encontra, consulta e favorita; privada, ninguém", visto, [[true, "publico", TUDO, TUDO], [true, "privado", NADA, NADA]]);
}
{
  restaurar(PRONTO);
  const p = await pagina(A), sem = p.F.criarRitual({ nome: "Sem escolha" }); sem.tipo = "ritual"; delete sem.visibilidade;
  const r = await p.api.salvarHomebrew(sem, p.api.gravacaoDe(null, null));
  t.igual("sem escolher nada, nasce privada", linha(r.dados.id).visibilidade, "privado");
  const inventada = await p.api.salvarHomebrew(Object.assign(p.F.criarItem("arma", { nome: "Qualquer" }), { visibilidade: "todos" }), p.api.gravacaoDe(null, null));
  t.igual("  e um valor que não existe também", linha(inventada.dados.id).visibilidade, "privado");
}

t.grupo("A4 · Conteúdo, versões e ids de dentro");
{
  restaurar(PRONTO);
  const p = await pagina(A, DA_BIBLIOTECA);
  const rit = Object.assign(p.F.criarRitual({ nome: "Maré Alta", circulo: "2", elemento: "Morte", execucao: "Padrão", alcance: "Curto", descricao: "Texto longo.\nCom linhas.", versoes: [{ nome: "Discente", custo: 2, efeito: "Mais." }, { nome: "Verdadeiro", custo: 5, efeito: "Muito mais." }] }), { tipo: "ritual", visibilidade: "publico" });
  const g = p.api.gravacaoDe(null, null), r = await p.api.salvarHomebrew(rit, g), x = r.dados.id;
  const img = await p.G.RAMAHomebrewImagem.enviar(x, PNG, true), lido = A({ acao: "ler_homebrew", homebrewId: x }).dados, volta = p.F.normalizarRitual(lido);
  const semTopo = (y) => { const c = copia(y); ["id", "tipo", "visibilidade", "origemHomebrewId"].forEach((k) => delete c[k]); return c; };
  t.igual("reaberto, é o mesmo ritual, com os ids das versões", [semTopo(volta), volta.versoes.map((v) => v.id)], [semTopo(p.F.normalizarRitual(rit)), rit.versoes.map((v) => v.id)]);
  t.igual("  com a imagem, para quem criou e para outra conta", [img.ok, qual(A, x), qual(B, x)], [true, "A", "A"]);
  t.ok("  e o id é o do servidor, não o que o editor sorteou", x !== rit.id && !linha(rit.id));
  const hab = Object.assign(p.H.criarHabilidade({ nome: "Com efeitos", texto: "x", efeitosOrdem: [{ id: "ef-1", tipo: "defesa", valor: 2 }] }), { tipo: "habilidade", visibilidade: "privado" });
  const h = await p.api.salvarHomebrew(hab, p.api.gravacaoDe(null, null));
  t.igual("  os efeitos de uma habilidade também", conteudo(h.dados.id).efeitosOrdem, copia(hab).efeitosOrdem);
}

t.grupo("A5 · Um editor aberto enquanto a criação é excluída em outra tela");
{
  restaurar(PRONTO);
  const p = await pagina(A), x = id["Pública da Ana"], reg = A({ acao: "ler_homebrew", homebrewId: x }).dados, g = p.api.gravacaoDe(null, reg), n = linhasDe("HOMEBREW").length;
  excluirEmOutraTela(x);
  const rascunho = Object.assign({}, reg, { descricao: "O que eu escrevi." }), r = await p.api.salvarHomebrew(rascunho, g);
  t.igual("salvar é recusado, e nada volta", [r.erro, linha(x), linhasDe("HOMEBREW").length], ["homebrew_excluido", null, n - 1]);
  t.ok("  a pessoa lê o que aconteceu e o que pode fazer", /EXCLUÍDA/.test(p.api.frase(r).titulo) && /como uma criação nova, privada/.test(p.api.frase(r).texto), JSON.stringify(p.api.frase(r)));
  const de = await p.api.salvarHomebrew(rascunho, g), novo = de.dados.id;
  t.igual("  salvando de novo, por decisão dela, é outra criação, privada, com o rascunho", [de.ok, de.outra, novo !== x, linha(x), linha(novo).visibilidade, conteudo(novo).descricao, alcanca(B, novo), alcanca(B, x)], [true, true, true, null, "privado", "O que eu escrevi.", NADA, NADA]);
  excluirEmOutraTela(novo);
  t.igual("  excluída também, a mesma janela não a traz de volta", [(await p.api.salvarHomebrew(rascunho, g)).erro, linha(novo)], ["homebrew_excluido", null]);
}

t.grupo("A6 · Copiar a criação de outra conta");
{
  restaurar(PRONTO);
  const p = await pagina(A), x = id["Ecos do Abismo"], original = B({ acao: "ler_homebrew", homebrewId: x }).dados, antes = JSON.stringify(linha(x));
  const dela = A({ acao: "ler_homebrew", homebrewId: x }).dados, c = p.F.normalizarRitual(dela); delete c.id; c.tipo = "ritual"; c.visibilidade = "privado"; c.nome += " (cópia)";
  const r = await p.api.salvarHomebrew(c, { pastaId: "" });
  t.igual("a cópia é minha, privada e com outra identidade; a original não muda", [r.ok, linha(r.dados.id).ownerId, linha(r.dados.id).visibilidade, r.dados.id !== x, JSON.stringify(linha(x)) === antes], [true, A.id, "privado", true, true]);
  /* Uma página antiga mandava a cópia com o id da original. */
  const velha = A({ acao: "salvar_homebrew", dados: Object.assign({}, original, { nome: "Com o id dela" }) });
  t.igual("mandada com o id da original, não herda a visibilidade dela", [velha.ok, linha(velha.dados.id).ownerId, linha(velha.dados.id).visibilidade, velha.dados.id !== x, JSON.stringify(linha(x)) === antes], [true, A.id, "privado", true, true]);
  /* Um arquivo exportado: outra criação a cada arquivo, uma só por arquivo. */
  const V = p.G.RAMAValidacao, meu = id["Pública da Ana"], reg = A({ acao: "ler_homebrew", homebrewId: meu }).dados, arquivo = JSON.stringify(V.exportar(V.tipoDeExportacao(reg), reg)), lido = V.importado(JSON.parse(arquivo)), g = {};
  t.ok("importada de um arquivo, vem sem id e sem visibilidade pública", lido.ok && !lido.dados.id && lido.dados.visibilidade !== "publico" && !arquivo.includes(meu), JSON.stringify(lido).slice(0, 200));
  p.rede.perder.salvar_homebrew = 1; const r1 = await p.api.salvarHomebrew(lido.dados, g), r2 = await p.api.salvarHomebrew(V.importado(JSON.parse(arquivo)).dados, g);
  t.igual("  a resposta se perde e a mesma janela repete: uma cópia, privada, e a original intacta", [r1.gravacaoIncerta, r2.ok, r2.dados.id !== meu, linha(r2.dados.id).visibilidade, chamadas("Pública da Ana").length, linha(meu).visibilidade], [true, true, true, "privado", 2, "publico"]);
}

t.grupo("A7 · A resposta da criação se perde");
for (const [que, muda] of [["o mesmo rascunho", null], ["corrigido antes de repetir", { nome: "Maré Alta, revista" }]]) {
  restaurar(PRONTO);
  const p = await pagina(A), rit = Object.assign(p.F.criarRitual({ nome: "Maré Alta" }), { tipo: "ritual", visibilidade: "publico" }), g = p.api.gravacaoDe(null, null), n = linhasDe("HOMEBREW").length;
  p.rede.perder.salvar_homebrew = 1;
  const r1 = await p.api.salvarHomebrew(rit, g); ambiente.cache.clear();
  /* O editor monta outro registro a cada clique, com outro id local. */
  const r2 = await p.api.salvarHomebrew(Object.assign(p.F.criarRitual({ nome: "Maré Alta" }), { tipo: "ritual", visibilidade: "publico" }, muda), g);
  t.igual(que + ": uma criação só, pública", [r1.gravacaoIncerta, r2.ok, linhasDe("HOMEBREW").length - n, linha(r2.dados.id).nome, linha(r2.dados.id).visibilidade, alcanca(B, r2.dados.id)], [true, true, 1, muda ? muda.nome : "Maré Alta", "publico", TUDO]);
}
{
  restaurar(PRONTO);
  const p = await pagina(A), rit = Object.assign(p.F.criarRitual({ nome: "Maré Alta" }), { tipo: "ritual", visibilidade: "publico" }), g = p.api.gravacaoDe(null, null);
  p.rede.perder.salvar_homebrew = 1; await p.api.salvarHomebrew(rit, g);
  const x = chamadas("Maré Alta")[0].id; A({ acao: "visibilidade_homebrew", homebrewId: x, visibilidade: "privado" });
  await p.api.salvarHomebrew(rit, g);
  t.igual("tornada privada no meio: repetir não publica de novo", [chamadas("Maré Alta").length, linha(x).visibilidade, alcanca(B, x)], [1, "privado", NADA]);
  excluirEmOutraTela(x);
  const ultimo = p.rede.corpos.filter((k) => k.acao === "salvar_homebrew").pop();
  t.igual("  excluída: o mesmo pedido não a traz", [A(copia(ultimo)).erro, chamadas("Maré Alta").length], ["homebrew_excluido", 0]);
}

/* =====================================================================
   B · UMA IMAGEM RETIRADA NÃO VOLTA
   ===================================================================== */

const versao = (x) => lerImagem(A, x).dados.versao;
const por = (imagem, mais, x) => A(Object.assign({ acao: "salvar_imagem_criatura", criaturaId: x || daAna, imagem, miniatura: imagem }, mais));
const linhasDaImagem = (x) => linhasDe("CRIATURAS_IMAGENS").filter((l) => String(l.criaturaId).startsWith(x || daAna));
const mini = (F, x) => { const m = F({ acao: "ler_miniaturas_homebrew", ids: [x || daAna] }).dados[x || daAna]; return m ? NOMES[m.miniatura] || "?" : "nenhuma"; };
const resposta = (r) => r.ok ? (r.repetida ? "repetida" : r.dados.mantida ? "mantida" : "ok") : r.erro;

t.grupo("B1 e B2 · O primeiro envio, chegando de novo depois da retirada");
for (const [que, extra, esperado] of [["com visto vazio", { visto: "" }, "imagem_mudou"], ["com soSeNaoHouver", { soSeNaoHouver: true }, "mantida"], ["com os dois", { visto: "", soSeNaoHouver: true }, "imagem_mudou"]]) {
  restaurar(PRONTO);
  por(PNG, extra); const antes = qual(B); por("", { visto: versao() }); ambiente.cache.clear();
  const de = por(PNG, extra);
  t.igual(que + ": continua sem imagem, para a dona e para outra conta", [antes, resposta(de), de.dados.removida, qual(A), qual(B), mini(A), mini(B)], ["A", esperado, true, "nenhuma", "nenhuma", "nenhuma", "nenhuma"]);
  por("", { visto: versao() }); por(PNG, extra);
  t.igual("  nem depois de retirar de novo o que já não há", [qual(B), linhasDaImagem().length], ["nenhuma", 1]);
}

t.grupo("B3 e B4 · Pedidos de antes não passam por cima do que veio depois");
{
  restaurar(PRONTO);
  por(PNG, { visto: "" }); const v1 = versao(); por("", { visto: v1 }); por(PNG2, { visto: versao() });
  t.igual("A, retirada, B: a retirada e os envios antigos", [resposta(por("", { visto: v1 })), resposta(por(PNG, { visto: "" })), resposta(por(PNG, { soSeNaoHouver: true })), qual()], ["imagem_mudou", "imagem_mudou", "mantida", "B"]);
  restaurar(PRONTO);
  por(PNG, { visto: "" }); const a1 = versao(); por(PNG2, { visto: a1 }); por(PNG, { visto: versao() });
  t.igual("A, B, A de propósito: um pedido feito sobre o primeiro A", [resposta(por(PNG3, { visto: a1 })), resposta(por("", { visto: a1 })), qual()], ["imagem_mudou", "imagem_mudou", "A"]);
  /* Uma sequência longa: nenhuma versão volta a valer. */
  restaurar(PRONTO);
  const vistas = [""]; for (let k = 0; k < 24; k++) { por(k % 3 === 2 ? "" : k % 3 ? PNG2 : PNG, { visto: versao() }); vistas.push(versao()); }
  const fim = qual(), atual = vistas.pop(), entrou = vistas.filter((v) => por(PNG3, { visto: v }).ok || por("", { visto: v }).ok && qual() !== fim);
  t.igual("depois de 24 decisões, nenhuma das 24 versões de antes serve de base", [new Set(vistas).size, entrou, qual() === fim, versao() === atual, linhasDaImagem().length], [24, [], true, true, 1]);
}

t.grupo("B5 e B6 · Uma decisão nova entra, e a repetição é uma só");
{
  restaurar(PRONTO);
  const p = await pagina(A, DA_BIBLIOTECA), HI = p.G.RAMAHomebrewImagem;
  const v0 = versao(); await HI.enviar(daAna, PNG, false, v0); await HI.enviar(daAna, "", false, versao());
  const v = versao();
  t.ok("retirada, ela tem versão, e é ela que o editor lê ao abrir", v && v !== v0 && lerImagem(A).dados.imagem === "");
  t.igual("  incluída de novo por escolha, entra", [(await HI.enviar(daAna, PNG, false, v)).ok, qual(B), mini(B)], [true, "A", "A"]);
  for (const [que, imagem, esperado] of [["uma inclusão", PNG2, "B"], ["uma retirada", "", "nenhuma"]]) {
    /* A página de erro do Google: o transporte repete sozinho. */
    let vista = versao(); p.rede.corpos.length = 0; p.rede.tropecar.salvar_imagem_criatura = 1;
    let r = await HI.enviar(daAna, imagem, false, vista);
    t.igual(que + " com a resposta perdida, repetida na hora: um resultado, sem conflito", [r.ok, r.repetida, p.rede.corpos.filter((k) => k.acao === "salvar_imagem_criatura").length, versao(), qual()], [true, true, 2, (r.dados || {}).atualizadoEm, esperado]);
    /* A conexão que cai: quem repete é a pessoa, pela mesma janela. */
    por(PNG3, { visto: versao() }); vista = versao(); p.rede.perder.salvar_imagem_criatura = 1;
    const caiu = await HI.enviar(daAna, imagem, false, vista), quando = versao(); r = await HI.enviar(daAna, imagem, false, vista);
    t.igual("  e pela pessoa", [caiu.erro, r.ok, r.repetida, versao() === quando, qual()], ["sem_conexao", true, true, true, esperado]);
  }
}

t.grupo("B7 · O que outra conta vê");
{
  const deFora = async () => {
    const p = await pagina(B, DA_BIBLIOTECA), HI = p.G.RAMAHomebrewImagem;
    const ac = p.G.RAMAAcervoHomebrew.criar({ api: p.api, esperar: () => respira(1), esquecerImagens: (l) => HI.esquecer(l), conferirImagens: (m) => HI.conferir(m), perdeu() {}, mudou() {}, recusado() {}, incerto() {}, avisar() {}, pendente() {}, sobraram() {} });
    return { p, HI, ac, mostra: async () => { const r = ac.registro("f:" + daAna), x = ac.temImagem(r) === false ? "" : await HI.paraFicha(daAna); return [NOMES[x], NOMES[await HI.fonteGrande(Object.assign({ tipo: "item", sistema: "ordem" }, r), {})()]]; } };
  };
  for (const [que, fez, fica] of [["retirada", () => por("", { visto: versao() }), "nenhuma"], ["trocada", () => por(PNG2, { visto: versao() }), "B"], ["retirada, e outra posta no lugar", () => { por("", { visto: versao() }); por(PNG2, { visto: versao() }); }, "B"]]) {
    const visto = [];
    for (const area of ["publicas", "minha"]) {
      restaurar(PRONTO); por(PNG, { visto: "" }); organizar({ tipo: "favoritar", itens: ["f:" + daAna], para: "" }, null, B);
      const d = await deFora(); await d.ac.carregar("minha"); await d.ac.carregar("publicas");
      const antes = await d.mostra(); fez(); await d.ac.carregar(area); visto.push([antes, await d.mostra()]);
    }
    t.igual(que + ": miniatura e imagem inteira, atualizando só Públicas ou só a biblioteca", visto, [[["A", "A"], [fica, fica]], [["A", "A"], [fica, fica]]]);
  }
  {
    /* Sem atualizar lista nenhuma: abrir a consulta já pergunta de novo. */
    restaurar(PRONTO); por(PNG, { visto: "" });
    const d = await deFora(); await d.ac.carregar("publicas"); const r = d.ac.registro("f:" + daAna), antes = await d.mostra();
    por("", { visto: versao() }); const lido = await d.ac.conteudo(r);
    t.igual("aberta de novo, sem atualizar a página: a consulta não mostra a retirada", [antes[1], lido.ok, NOMES[await d.HI.fonteGrande(Object.assign({ tipo: "item" }, lido.dados), {})()]], ["A", true, "nenhuma"]);
  }
  {
    restaurar(PRONTO); por(PNG, { visto: "" }); organizar({ tipo: "favoritar", itens: ["f:" + daAna], para: "" }, null, B);
    const d = await deFora(); await d.ac.carregar("minha");
    let solta; const presa = new Promise((r) => { solta = r; }); d.p.rede.depois.ler_miniaturas_homebrew = () => presa;
    const noPrazo = (x) => Promise.race([x, respira(200).then(() => "")]), vindo = d.HI.paraFicha(daAna); await respira(40);
    por("", { visto: versao() }); await d.ac.carregar("minha"); solta();
    t.igual("uma miniatura pedida antes da retirada, chegando depois dela", [NOMES[await noPrazo(vindo)], NOMES[await noPrazo(d.HI.paraFicha(daAna))]], ["nenhuma", "nenhuma"]);
  }
  restaurar(PRONTO); por(PNG, { visto: "" }); const antes = biblioteca(B, { area: "publicas" }).dados.comImagem[daAna], v = versao(); por("", { visto: v });
  t.igual("a lista diz a versão da imagem de cada uma, e nada da retirada", [antes === v, daAna in biblioteca(B, { area: "publicas" }).dados.comImagem, daAna in biblioteca().dados.comImagem], [true, false, false]);
}

t.grupo("B8 · Excluída, a criação leva tudo da imagem");
for (const [que, sem] of [["com imagem", false], ["com a imagem retirada", true]]) {
  restaurar(PRONTO);
  const n = linhasDe("CRIATURAS_IMAGENS").length; por(PNG, { visto: "" }); if (sem) por("", { visto: versao() });
  const X = { acao: "salvar_imagem_criatura", criaturaId: daAna, imagem: PNG, visto: "" }; excluirEmOutraTela(daAna);
  const nova = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: "Pública da Ana", visibilidade: "publico" } }).dados.id;
  t.igual(que + ": outra de mesmo nome nasce sem nenhuma, e o envio antigo não acha ninguém", [linhasDe("CRIATURAS_IMAGENS").length - n, qual(A, nova), qual(B, nova), A(copia(X)).erro], [0, "nenhuma", "nenhuma", "nao_encontrado"]);
}
{
  /* Na planilha: uma linha por criação, reaproveitada, com ou sem imagem. */
  restaurar(PRONTO); const n = linhasDe("CRIATURAS_IMAGENS").length, f = ambiente.planilha.getSheetByName("CRIATURAS_IMAGENS"), altura = () => f.linhas.length;
  por(PNG, { visto: "" }); const h = altura(); for (let k = 0; k < 30; k++) por(k % 2 ? PNG : "", { visto: versao() });
  por("", { visto: versao() }); const l = linhasDaImagem()[0] || {};
  t.igual("30 trocas depois: a mesma linha, e a da retirada não guarda imagem nenhuma", [linhasDe("CRIATURAS_IMAGENS").length - n, altura() - h, l.criaturaId, Object.keys(l).filter((k) => l[k] !== "").sort()], [1, 0, daAna + "#retirada", ["atualizadoEm", "criaturaId", "ownerId"]]);
}

/* =====================================================================
   C · "TENTAR DE NOVO", NA FICHA
   ===================================================================== */

/* Clica, e a resposta some (`cortar`: o pedido nem chega). → a página, o
   aviso e o que dá para fazer com ele. */
async function semResposta(fl, partida, cortar, estado) {
  restaurar(estado || PRONTO);
  const p = await pagina(A), x = partida ? A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, partida) }).dados.id : "", tela = await fl.abrir(p, x, fl.valores[0]), n = linhasDe("HOMEBREW").length;
  p.rede[cortar ? "cortar" : "perder"].salvar_homebrew = 1;
  await tela.clicar();
  const aviso = p.avisos.pop();
  return { p, x, tela, aviso, novas: () => linhasDe("HOMEBREW").length - n, deNovo: async () => { const f = [aviso].concat(p.avisos).filter((a) => a[0] === "falha").pop()[3]; p.avisos.length = 0; await f(); await respira(); return p.avisos.map((a) => a.slice(0, 2).join(": ")); } };
}
const valorDe = (fl, x) => (conteudo(x) || {})[fl.campo], ultimo = (l) => l[l.length - 1] || "";
for (const nome of Object.keys(FLUXOS)) {
  const fl = FLUXOS[nome], [daFicha, doEditor, revista] = fl.valores, antiga = "antiga";
  const NOVA = { "item do inventário": "4d4" }[nome] || antiga;
  t.grupo("C · " + nome);
  {
    const c = await semResposta(fl, NOVA); editar(c.x, { [fl.campo]: doEditor }); const rev = linha(c.x).rev, av = await c.deNovo();
    t.igual("C1 · editada em outra tela no meio: a edição fica, a ficha guarda a própria cópia", [c.aviso[1], valorDe(fl, c.x), linha(c.x).rev === rev, c.novas(), c.tela.naFicha(), ultimo(av)], ["sem_conexao", doEditor, true, 0, [daFicha, c.x], "falha: homebrew_editado"]);
    const frase = c.p.avisos.pop()[4];
    t.ok("  o aviso diz o que houve e oferece guardar a da ficha", /outra tela/i.test(frase.titulo) && frase.acao === "Guardar a da ficha");
    await c.tela.clicar();
    t.igual("  o menu, com a pergunta aberta, pergunta outra vez e não grava", [valorDe(fl, c.x), c.novas(), c.p.avisos.pop()[1]], [doEditor, 0, "homebrew_editado"]);
  }
  {
    const c = await semResposta(fl, NOVA); editar(c.x, { [fl.campo]: doEditor }); await c.deNovo(); await c.deNovo();
    t.igual("  ou pelo botão do aviso", [valorDe(fl, c.x), c.novas()], [daFicha, 0]);
  }
  {
    const c = await semResposta(fl, NOVA), l = JSON.stringify(linha(c.x)), av = await c.deNovo();
    t.igual("C2 · sem ninguém no meio: uma atualização, sem outra revisão", [valorDe(fl, c.x), JSON.stringify(linha(c.x)) === l, c.novas(), ultimo(av).slice(0, 2)], [daFicha, true, 0, "ok"]);
  }
  {
    const c = await semResposta(fl, NOVA, true), antes = valorDe(fl, c.x), av = await c.deNovo();
    t.igual("C3 · o primeiro pedido nem chegou: a repetição grava", [antes, valorDe(fl, c.x), linha(c.x).rev, c.novas(), ultimo(av).slice(0, 2)], [NOVA, daFicha, 2, 0, "ok"]);
  }
  {
    const c = await semResposta(fl, NOVA); excluirEmOutraTela(c.x); const av = await c.deNovo();
    t.igual("C4 · excluída em outra tela no meio: nada reaparece, e a ficha fica com a dela", [linha(c.x), c.novas(), c.tela.naFicha()[0], ultimo(av)], [null, -1, daFicha, "falha: homebrew_excluido"]);
    t.igual("  o aviso oferece guardar como nova", c.p.avisos[c.p.avisos.length - 1][4].acao, "Guardar como nova");
    await c.deNovo(); const y = c.tela.naFicha()[1];
    t.igual("C5 · guardar a da ficha, de propósito: outra identidade, privada; a excluída continua fora", [y !== c.x, linha(y) && linha(y).visibilidade, valorDe(fl, y), linha(c.x), c.novas(), alcanca(B, y)], [true, "privado", daFicha, null, 0, NADA]);
  }
  {
    const c = await semResposta(fl, NOVA); c.tela.muda(revista); await c.deNovo();
    t.igual("C6 · a ficha mudou antes de repetir: vai a mudança", [valorDe(fl, c.x), c.novas()], [revista, 0]);
    const d = await semResposta(fl, NOVA); editar(d.x, { [fl.campo]: doEditor }); d.tela.muda(revista); const av = await d.deNovo();
    t.igual("  mas não por cima de uma edição do meio", [valorDe(fl, d.x), d.tela.naFicha()[0], ultimo(av)], [doEditor, revista, "falha: homebrew_editado"]);
  }
  {
    const c = await semResposta(fl, NOVA), velho = c.p.rede.corpos.filter((k) => k.acao === "salvar_homebrew").pop();
    editar(c.x, { [fl.campo]: doEditor }); editar(c.x, { [fl.campo]: daFicha }); c.tela.muda(revista); const rev = linha(c.x).rev, av = await c.deNovo();
    t.igual("C7 · foi e voltou ao mesmo texto em outra tela: igual não é a mesma", [valorDe(fl, c.x), linha(c.x).rev === rev, ultimo(av)], [daFicha, true, "falha: homebrew_editado"]);
    editar(c.x, { [fl.campo]: doEditor }); ambiente.cache.clear();
    t.igual("  e o pedido original, inteiro, também não entra", [A(copia(velho)).erro, valorDe(fl, c.x)], ["homebrew_editado", doEditor]);
  }
  {
    const c = await semResposta(fl, NOVA), dela = JSON.stringify(linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id)), l = JSON.stringify(linha(c.x)); c.p.rede.conta = B; const av = await c.deNovo();
    t.igual("C9 · entraram com outra conta: nada vai para a biblioteca dela", [JSON.stringify(linhasDe("HOMEBREW").filter((h) => h.ownerId === B.id)) === dela, JSON.stringify(linha(c.x)) === l, ultimo(av)], [true, true, "falha: conta_mudou"]);
  }
  {
    const c = await semResposta(fl, ""), y = linhasDe("HOMEBREW").pop().id, av = await c.deNovo();
    t.igual("sem vínculo nenhum, a primeira ida cria uma só, e a ficha passa a apontar para ela", [c.novas(), linha(y).visibilidade, valorDe(fl, y), c.tela.naFicha()[1], ultimo(av).slice(0, 2)], [1, "privado", daFicha, y, "ok"]);
  }
  {
    const c = await semResposta(fl, ""), y = linhasDe("HOMEBREW").pop().id; editar(y, { [fl.campo]: doEditor }); const rev = linha(y).rev, av = await c.deNovo();
    t.igual("  editada lá antes de repetir: a edição fica, e o aviso não diz que a da ficha é a de lá", [c.novas(), valorDe(fl, y), linha(y).rev, c.tela.naFicha(), ultimo(av).split(":")[0], /mudou lá depois deste envio/.test(ultimo(av))], [1, doEditor, rev, [daFicha, y], "atencao", true]);
    if (c.tela.versao) t.igual("  e a versão anotada na ficha é a que ela tem, para “Procurar atualização” achar a de lá", [c.tela.versao(), rev], [1, 2]);
  }
}

t.grupo("C · Antes do setupRama(): sem onde anotar de quem foi a última gravação");
{
  restaurar(PRONTO);
  const f = folha("HOMEBREW"), k = f.linhas[0].indexOf("gravacao"); f.linhas.forEach((l) => l.splice(k, 1));
  globalThis.esquecerCabecalhos(); ambiente.novaExecucao();
  const SEM = fotografar(), fl = FLUXOS["item do inventário"], abrir = (cortar) => { globalThis.esquecerCabecalhos(); return semResposta(fl, "4d4", cortar, SEM); };
  let c = await abrir(); const l = JSON.stringify(linha(c.x)); await c.deNovo();
  t.igual("o mesmo envio de novo: uma atualização só", [valorDe(fl, c.x), JSON.stringify(linha(c.x)) === l, c.novas()], ["1d6", true, 0]);
  c = await abrir(true); await c.deNovo(); t.igual("  um que não tinha chegado entra", [valorDe(fl, c.x), linha(c.x).rev], ["1d6", 2]);
  c = await abrir(); editar(c.x, { dano: "1d10" }); let av = await c.deNovo(); t.igual("  o editado no meio fica", [valorDe(fl, c.x), ultimo(av)], ["1d10", "falha: homebrew_editado"]);
  c = await abrir(); excluirEmOutraTela(c.x); av = await c.deNovo(); t.igual("  o excluído no meio também", [linha(c.x), ultimo(av)], [null, "falha: homebrew_excluido"]);
  c = await abrir(); c.tela.muda("2d8"); av = await c.deNovo(); const antes = valorDe(fl, c.x); await c.deNovo();
  t.igual("  a ficha que mudou antes de repetir pergunta primeiro, e depois entra", [ultimo(av), antes, valorDe(fl, c.x), c.novas()], ["falha: homebrew_editado", "1d6", "2d8", 0]);
  globalThis.setupRama(); ambiente.novaExecucao(); const cab = folha("HOMEBREW").linhas[0], foto = JSON.stringify(folha("HOMEBREW").linhas);
  globalThis.setupRama(); ambiente.novaExecucao();
  t.igual("setupRama() cria a coluna no fim, vazia, e outra vez não muda nada", [cab[cab.length - 1], linhasDe("HOMEBREW").some((h) => h.gravacao), JSON.stringify(folha("HOMEBREW").linhas) === foto], ["gravacao", false, true]);
}

t.grupo("C8 · Ritual: cada ida cria um, e a repetição é a mesma ida");
{
  const f = async (p) => { const rit = p.F.criarRitual({ nome: "Eco Salgado", efeito: "Da ficha." }), ctx = { personagemId: "p1", ficha: { rituais: { itens: [rit] } } }, x = await daTela("paginas/ficha-rituais", ["enviarParaHomebrew"], escopoDe(p)); return { rit, ir: () => x.enviarParaHomebrew(ctx, rit) }; };
  const preparar = async () => { restaurar(PRONTO); const p = await pagina(A), d = await f(p); p.rede.perder.salvar_homebrew = 1; await d.ir(); const aviso = p.avisos.pop(); return { p, d, x: chamadas("Eco Salgado")[0].id, deNovo: async () => { p.avisos.length = 0; await aviso[3](); await respira(); return ultimo(p.avisos.map((a) => a.slice(0, 2).join(": "))); } }; };
  let c = await preparar();
  t.igual("repetir não duplica", [(await c.deNovo()).slice(0, 2), chamadas("Eco Salgado").length], ["ok", 1]);
  await c.d.ir(); t.igual("  e outra ida, depois de dar certo, é outra criação", chamadas("Eco Salgado").length, 2);
  c = await preparar(); editar(c.x, { efeito: "Do editor." }); const av = await c.deNovo();
  t.igual("editado na biblioteca no meio: a edição fica, nada se duplica, e o aviso conta", [chamadas("Eco Salgado").length, conteudo(c.x).efeito, /^atencao: .*mudou lá depois/.test(av)], [1, "Do editor.", true]);
  c = await preparar(); excluirEmOutraTela(c.x);
  t.igual("excluído no meio: não volta", [await c.deNovo(), chamadas("Eco Salgado").length], ["falha: homebrew_excluido", 0]);
}

t.grupo("C · Sem resposta nem para saber qual é a versão de agora");
{
  const fl = FLUXOS["item do inventário"];
  for (const [que, acontece, esperado] of [["editada depois do clique", (x) => editar(x, { dano: "1d10" }), ["1d10", "falha: homebrew_editado"]], ["excluída depois do clique", excluirEmOutraTela, [undefined, "falha: homebrew_excluido"]], ["ninguém mexeu", () => {}, ["1d6", "ok"]]]) {
    restaurar(PRONTO);
    const p = await pagina(A), x = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, "4d4") }).dados.id, tela = await fl.abrir(p, x, "1d6");
    await respira(20);
    /* A pergunta da versão é repetida sozinha: todas caem. */
    p.rede.cortar.ler_homebrew = 9; await tela.clicar(); const aviso = p.avisos.pop(), enviou = p.rede.corpos.some((k) => k.acao === "salvar_homebrew"); p.rede.cortar.ler_homebrew = 0;
    acontece(x); p.avisos.length = 0; await aviso[3](); await respira();
    t.igual(que + ": repetir não passa por cima", [enviou, valorDe(fl, x), ultimo(p.avisos.map((a) => a.slice(0, 2).join(": "))).slice(0, esperado[1].length)], [false, ...esperado]);
    t.ok("  e o primeiro aviso diz que nada foi enviado, sem prometer que se repete sozinho", /^Nada foi enviado/.test(aviso[4].texto) && !/sozinho/.test(aviso[4].texto) && !!aviso[4].titulo, JSON.stringify(aviso[4]));
  }
}
{
  /* A mesma criação guardada em duas fichas: cada uma pergunta a versão. */
  const fl = FLUXOS["item do inventário"];
  restaurar(PRONTO);
  const p = await pagina(A), x = A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: fl.nova(p, "4d4") }).dados.id, um = await fl.abrir(p, x, "1d6"), revs = [];
  for (const v of ["1d6", "2d6", "3d6"]) { um.muda(v); await um.clicar(); revs.push([valorDe(fl, x), linha(x).rev]); }
  t.igual("sem falha nenhuma, cada Guardar atualiza a mesma criação", revs, [["1d6", 2], ["2d6", 3], ["3d6", 4]]);
  t.igual("  e o conteúdo mecânico chega inteiro", Object.keys(conteudo(x)).filter((k) => !["id"].includes(k)).length > 5, true);
}

/* =====================================================================
   E5 · QUEM AINDA ESTÁ COM A PÁGINA DA V10.0 ABERTA
   ---------------------------------------------------------------------
   Ela manda { acao, dados }: sem operação, sem versão, sem data. O id é o
   da criação ao editar, e um sorteado na hora quando a habilidade ou o
   ritual é novo (os dois pedidos têm a mesma forma). Ela não repete
   salvar_homebrew sozinha; repete salvar_imagem_criatura, sem `visto`.
   ===================================================================== */

t.grupo("E5 · Pedidos como os da v10.0");
{
  const velho = (dados) => A({ acao: "salvar_homebrew", dados: copia(dados) }), LOCAL = "0f0e0d0c-1111-4222-8333-444455556666";
  const comId = { id: LOCAL, tipo: "ritual", nome: "Maré Antiga", circulo: "1", visibilidade: "publico" }, semId = { tipo: "item", nome: "Boia Antiga", visibilidade: "publico" };
  restaurar(PRONTO);
  const r = velho(comId), x = r.dados.id;
  t.igual("um ritual novo e público, com o id que o editor sorteou: nasce público", [r.ok, linha(x).visibilidade, alcanca(B, x)], [true, "publico", TUDO]);
  t.igual("  o mesmo pedido de novo: a mesma criação", [velho(comId).dados.id === x, chamadas("Maré Antiga").length], [true, 1]);
  excluirEmOutraTela(x);
  t.igual("  e, excluída, ele não a traz de volta", [velho(comId).erro, chamadas("Maré Antiga").length], ["homebrew_excluido", 0]);

  const y = id["Pública da Ana"], meu = A({ acao: "ler_homebrew", homebrewId: y }).dados, semDatas = copia(meu); ["meu", "criadoEm", "atualizadoEm"].forEach((k) => delete semDatas[k]);
  t.igual("editar: vale a última gravação, como na v10.0", [velho(Object.assign({}, semDatas, { descricao: "Pela página antiga." })).dados.id === y, conteudo(y).descricao, linha(y).visibilidade], [true, "Pela página antiga.", "publico"]);
  const n = linhasDe("HOMEBREW").length; excluirEmOutraTela(y);
  t.igual("  excluída em outra tela, salvar nela é recusado", [velho(semDatas).erro, linhasDe("HOMEBREW").length], ["homebrew_excluido", n - 1]);

  /* A mesma página, clicando em Criar outra vez: o editor sorteia outro id a
     cada clique, e nada no pedido diz que é a mesma intenção. */
  restaurar(PRONTO);
  const p = await pagina(A), noEditor = { ritual: () => p.F.criarRitual({ nome: "Maré Antiga", circulo: "1" }), habilidade: () => p.H.criarHabilidade({ nome: "Maré Antiga", texto: "Sintética." }) };
  for (const tipo of ["ritual", "habilidade"]) {
    restaurar(PRONTO);
    const clicar = () => Object.assign(noEditor[tipo](), { tipo, visibilidade: "publico" }), um = clicar(), dois = clicar();
    t.igual(tipo + ": o mesmo pedido repetido é a mesma criação; outro clique em Criar é outra", [velho(um).ok, velho(um).ok, chamadas("Maré Antiga").length, velho(dois).ok, chamadas("Maré Antiga").length], [true, true, 1, true, 2]);
  }

  /* O limite: sem id e sem operação, nada diz que é o mesmo pedido. */
  restaurar(PRONTO);
  const a = velho(semId).dados.id; organizar({ tipo: "favoritar", itens: ["f:" + a], para: "" }, null, B); A({ acao: "visibilidade_homebrew", homebrewId: a, visibilidade: "privado" }); excluirEmOutraTela(a);
  const b = velho(semId).dados.id;
  t.igual("sem id nenhum, repetido depois da exclusão: a excluída não volta; nasce outra, com a visibilidade do pedido", [linha(a), b !== a, linha(b).visibilidade, alcanca(B, a)[0]], [null, true, "publico", false]);
  t.igual("  e o favorito da antiga não passa para a nova", [biblioteca(B).dados.favoritos.filter((f) => [a, b].includes(f.id)).length, linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.homebrewId === b).length], [0, 0]);
  const v = A({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "Cópia antiga", visibilidade: "privado" } });
  t.igual("  uma cópia privada continua privada", linha(v.dados.id).visibilidade, "privado");

  restaurar(PRONTO);
  por(PNG, {}); t.igual("a imagem, sem dizer o que se via: vale o último pedido", [qual(B), resposta(por("", {})), qual(B), resposta(por(PNG2, {})), qual(B)], ["A", "ok", "nenhuma", "ok", "B"]);
  por("", {}); t.igual("  retirada por ela, um envio do site de agora feito antes não a traz", [resposta(por(PNG, { visto: "" })), resposta(por(PNG, { soSeNaoHouver: true })), qual(B)], ["imagem_mudou", "mantida", "nenhuma"]);
}

/* =====================================================================
   E3 E E4 · O FAVORITO QUE VOLTA, E ABRIR NÃO CONVERTE NADA
   ===================================================================== */

t.grupo("E3 · Um favorito que sai do ar volta para onde estava");
{
  restaurar(PRONTO);
  organizar(mover("*Ecos do Abismo", "Campanha do Farol/Rituais/", { lugar: "fim" })); organizar(mover("Medalhão de Vidro", "Campanha do Farol/Rituais/", { lugar: "fim" }));
  const x = id["Ecos do Abismo"], antes = ver(), deAna = JSON.stringify(linhasDe("HOMEBREW_FAVORITOS")), visivel = (v) => B({ acao: "visibilidade_homebrew", homebrewId: x, visibilidade: v }).ok;
  const vistos = [visivel("privado"), ver(), visivel("publico"), ver()];
  t.igual("entre as mesmas duas criações, nos dois momentos", vistos, [true, antes.replace("*Ecos do Abismo", "*?"), true, antes]);
  t.ok("  sem gravar nada na conta de quem favoritou", antes.includes("Rituais(Luz do Farol *Ecos do Abismo Medalhão de Vidro)") && JSON.stringify(linhasDe("HOMEBREW_FAVORITOS")) === deAna, antes);
}

t.grupo("E4 · Abrir a biblioteca e consultar não grava nada");
{
  restaurar(PRONTO); por(PNG, {});
  const foto = () => JSON.stringify(ambiente.planilha.folhas.filter((f) => f.getName() !== "SESSOES").map((f) => f.linhas)), antes = foto();
  for (const F of [A, B, C]) { biblioteca(F); biblioteca(F, { area: "publicas" }); F({ acao: "listar_homebrew", escopo: "todos" }); F({ acao: "ler_homebrew", homebrewId: daAna }); lerImagem(F); mini(F); F({ acao: "listar_pacotes", escopo: "meus" }); F({ acao: "listar_pacotes", escopo: "publicos" }); }
  t.ok("três contas, todas as consultas: a planilha é a mesma", foto() === antes);
}

t.fim();
