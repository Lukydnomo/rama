/* =====================================================================
   R.A.M.A. — testes: a biblioteca de Homebrew no servidor
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-biblioteca-servidor.js
       deno run --allow-read testes/executar-biblioteca-servidor.js --servico-avancado

   As ações chamadas DIRETO, sem a tela: subpastas, mover em conjunto, as
   duas exclusões, favoritos (o ciclo inteiro, com o autor mudando o
   original), dois aparelhos, pedidos atrasados e repetidos, o que uma conta
   alcança da outra, a planilha antes e depois do setupRama(), e quanto cada
   consulta custa. Dados sintéticos.
   ===================================================================== */

import { chamar } from "./apps-script-simulado.js";
import { ambiente, t, A, B, C, entrar, id, nomes, op, ch, PNG, COM_SERVICO, criar, criarPasta, novaPasta, organizar, mover, previa, excluir, biblioteca, comoOSite, ver, cru, alheias, conteudos, conta, pendente, olhar, folha, linhasDe, restaurar, fotografar, personagens, PRONTO, FAROL } from "./biblioteca-cenario.js";

const ECLIPSE = "Campanha do Eclipse(Armas(Lâmina do Eclipse))", FAROL_INTEIRA = "Campanha do Farol(Armas(Espingarda Antiga Revólver da Vigília) Rituais(*Ecos do Abismo Luz do Farol))";
/* Recusado, e nada mudou na planilha inteira. */
const tudo = () => JSON.stringify(ambiente.planilha.folhas.map((f) => f.linhas));
function recusa(nome, fazer, erro) { const antes = tudo(), r = fazer(); t.ok(nome, !r.ok && r.erro === erro && tudo() === antes, `veio ${r.ok ? "ok" : r.erro}${tudo() === antes ? "" : ", e a planilha mudou"}`); return r; }

/* =====================================================================
   HIERARQUIA
   ===================================================================== */

t.grupo("Subpastas");
restaurar(PRONTO);
recusa("para dentro de si mesma", () => organizar(mover("Campanha do Farol/", "Campanha do Farol/")), "destino_dentro");
recusa("para dentro de uma descendente", () => organizar(mover("Campanha do Farol/", "Campanha do Farol/Rituais/")), "destino_dentro");
recusa("para uma pasta que não existe", () => organizar({ tipo: "mover", itens: [ch("Solta")], para: novaPasta() }), "pasta_nao_encontrada");
recusa("para uma pasta de Personagens da mesma conta", () => organizar({ tipo: "mover", itens: [ch("Solta")], para: personagens.pasta }), "dados_invalidos");
recusa("para a pasta de outra conta", () => organizar(mover("Solta", "Baú do Beto/")), "pasta_nao_encontrada");
recusa("a pasta de outra conta", () => organizar(mover("Baú do Beto/", "Relíquias/")), "nao_encontrado");
recusa("a criação de outra conta", () => organizar(mover("Segredo do Beto", "Relíquias/")), "nao_encontrado");
recusa("a pública de outra conta, como se fosse própria", () => organizar({ tipo: "mover", itens: ["c:" + id["Ecos do Abismo"]], para: "" }), "nao_encontrado");
recusa("nome repetido entre irmãs", () => organizar({ tipo: "criar_pasta", pasta: { id: novaPasta(), nome: "ARMAS" }, para: id["Campanha do Farol/"] }), "pasta_repetida");
recusa("criar com o id de uma pasta de outra conta", () => organizar({ tipo: "criar_pasta", pasta: { id: id["Baú do Beto/"], nome: "Minha" }, para: "" }), "dados_invalidos");
recusa("criar dentro da pasta de outra conta", () => organizar({ tipo: "criar_pasta", pasta: { id: novaPasta(), nome: "Intrusa" }, para: id["Baú do Beto/"] }), "pasta_nao_encontrada");
{
  const conflito = recusa("mover para onde já há uma Armas", () => organizar(mover("Campanha do Eclipse/Armas/", "Campanha do Farol/")), "nomes_em_conflito");
  t.igual("  diz qual, com quem e sugere outro nome", conflito.dados.conflitos, [{ id: id["Campanha do Eclipse/Armas/"], nome: "Armas", com: id["Campanha do Farol/Armas/"], sugestao: "Armas (2)" }]);
}
{
  let caminho = "Campanha do Farol/Armas";
  for (let i = 3; i <= 8; i++) { caminho += "/N" + i; criarPasta(caminho); }
  const r = recusa("o nono nível", () => organizar({ tipo: "criar_pasta", pasta: { id: novaPasta(), nome: "N9" }, para: id[caminho + "/"] }), "profundidade");
  t.igual("  e diz o limite", r.dados.limite, 8);
  recusa("mover uma árvore que passaria dele", () => organizar(mover("Campanha do Farol/", "Relíquias/")), "profundidade");
  t.igual("a biblioteca informa os limites antes", biblioteca().dados.organizacao.limites, { niveis: 8, pastas: 300, favoritos: 1000, conjunto: 500 });
}
restaurar(PRONTO);
{
  const antes = conteudos();
  organizar(mover(["Campanha do Farol/", "Campanha do Farol/Armas/", "Revólver da Vigília"], "Relíquias/"));
  t.igual("pasta, filha e neto marcados juntos: vai uma árvore só (exemplo E)", ver(), ECLIPSE + " Relíquias(" + FAROL_INTEIRA + " Medalhão de Vidro) Pública da Ana Solta");
  t.ok("  nenhuma criação foi tocada: conteúdo, revisão, visibilidade e datas", conteudos() === antes);
  t.igual("  o mesmo noutro aparelho", ver(entrar("ana")), ver());
  const m = biblioteca().dados.organizacao.marca, r = organizar(mover("Campanha do Farol/", "Relíquias/"));
  t.igual("para onde já está: nada muda, nem conta como operação", [r.ok, r.dados.organizacao.marca], [true, m]);
}

t.grupo("Pedidos malformados");
restaurar(PRONTO);
for (const [n, p] of [["sem tipo", {}], ["tipo desconhecido", { tipo: "esvaziar" }], ["mover sem itens", { tipo: "mover", itens: [], para: "" }], ["chave estranha", { tipo: "mover", itens: ["x:" + id.Solta], para: "" }],
  ["chave com espaço", { tipo: "mover", itens: ["c: " + id.Solta], para: "" }], ["itens que não são lista", { tipo: "mover", itens: { 0: ch("Solta") }, para: "" }], ["destino numérico", { tipo: "mover", itens: [ch("Solta")], para: 12 }],
  ["pasta sem nome", { tipo: "criar_pasta", pasta: { id: novaPasta(), nome: "  " }, para: "" }], ["id de pasta curto", { tipo: "criar_pasta", pasta: { id: "hb-curto-12", nome: "X" }, para: "" }], ["id sem o prefixo", { tipo: "criar_pasta", pasta: { id: "00000000-0000-4000-8000-000000000000", nome: "X" }, para: "" }],
  ["favoritar com chave de criação", { tipo: "favoritar", itens: ["c:" + id["Ecos do Abismo"]], para: "" }], ["desfavoritar uma pasta", { tipo: "desfavoritar", itens: [ch("Relíquias/")] }], ["pedido em texto", "mover"], ["pedido em lista", [1]]]) {
  recusa(n, () => organizar(p), "dados_invalidos");
}
recusa("sem o id da operação", () => A({ acao: "organizar_homebrew", pedido: mover("Solta", "Relíquias/") }), "dados_invalidos");
recusa("sem sessão", () => (ambiente.novaExecucao(), chamar(globalThis, { acao: "organizar_homebrew", pedido: mover("Solta", "Relíquias/"), operacaoId: op() })), "sem_token");
{
  const r = recusa("mais itens do que cabem num pedido", () => organizar({ tipo: "mover", itens: Array.from({ length: 501 }, (_, i) => "c:sintetica-" + i), para: "" }), "muitos_itens");
  t.igual("  e diz quantos cabem", r.dados.limite, 500);
}

/* =====================================================================
   EXCLUIR
   ===================================================================== */

t.grupo("Excluir com tudo dentro");
restaurar(PRONTO);
{
  A({ acao: "visibilidade_homebrew", homebrewId: id["Luz do Farol"], visibilidade: "publico" });
  const p = previa("Campanha do Farol/").dados;
  t.igual("a prévia (exemplo D): três pastas, três criações, uma pública, um favorito", [p.pastas.length, p.criacoes.map((x) => nomes[x]).sort(), p.publicas.map((x) => nomes[x]), p.favoritos.map((x) => nomes[x])], [3, ["Espingarda Antiga", "Luz do Farol", "Revólver da Vigília"], ["Luz do Farol"], ["Ecos do Abismo"]]);
  const antes = tudo(); previa("Campanha do Farol/");
  t.ok("  pedir a prévia não grava nada", tudo() === antes);
  recusa("sem o selo da prévia", () => organizar({ tipo: "excluir", itens: [ch("Campanha do Farol/")] }), "previa_mudou");
  recusa("com um selo inventado", () => organizar({ tipo: "excluir", itens: [ch("Campanha do Farol/")], selo: "0".repeat(32) }), "previa_mudou");
  const imagens = linhasDe("CRIATURAS_IMAGENS").length;
  t.ok("com o selo certo, sai tudo de uma vez", organizar(excluir("Campanha do Farol/")).ok);
  t.igual("  o resto fica, sem sobra nenhuma na planilha", [ver(), cru().sobras, linhasDe("CRIATURAS_IMAGENS").length], [ECLIPSE + " Relíquias(Medalhão de Vidro) Pública da Ana Solta", 0, imagens - 1]);
  t.ok("  Ecos do Abismo continua na conta do autor", biblioteca(B).dados.registros.some((r) => r.id === id["Ecos do Abismo"]) && B({ acao: "ler_homebrew", homebrewId: id["Ecos do Abismo"] }).ok);
}
restaurar(PRONTO);
{
  /* Exemplo I: a décima primeira chega de outro aparelho depois da prévia. */
  criarPasta("Dez"); for (let i = 1; i <= 10; i++) criar(A, "Dez " + i);
  organizar(mover(Array.from({ length: 10 }, (_, i) => "Dez " + (i + 1)), "Dez/"));
  const confirmado = excluir("Dez/");
  criar(A, "Décima primeira"); organizar(mover("Décima primeira", "Dez/"));
  const r = recusa("uma criação entrou depois da prévia: nada sai (exemplo I)", () => organizar(confirmado), "previa_mudou");
  t.igual("  e volta a prévia de agora, com as onze", [r.dados.previa.criacoes.length, r.dados.previa.selo !== confirmado.selo, r.dados.previa.criacoes.includes(id["Décima primeira"])], [11, true, true]);
  const contada = { tipo: "excluir", itens: [ch("Dez/")], selo: r.dados.previa.selo };
  A({ acao: "visibilidade_homebrew", homebrewId: id["Dez 1"], visibilidade: "publico" });
  recusa("  uma delas virou pública: a pessoa confere de novo", () => organizar(contada), "previa_mudou");
  const e = excluir("Dez/"), f = A({ acao: "ler_homebrew", homebrewId: id["Dez 2"] }).dados;
  A({ acao: "salvar_homebrew", dados: Object.assign({}, f, { descricao: "Editada noutro aparelho." }) });
  recusa("  uma foi editada: idem", () => organizar(e), "previa_mudou");
  const g = excluir("Dez/"); organizar(mover("Dez 3", null));
  recusa("  uma saiu da pasta: idem, e ela não vai junto", () => organizar(g), "previa_mudou");
  t.ok("  decidida sobre o que há agora, sai", organizar(excluir("Dez/")).ok && ver().includes("Dez 3") && !ver().includes("Dez 1") && !ver().includes("Décima"));
}
restaurar(PRONTO);
{
  const vazia = criarPasta("Vazia"), corpo = { acao: "organizar_homebrew", pedido: excluir("Vazia/"), operacaoId: op() };
  t.igual("uma pasta vazia: só ela", [previa("Vazia/").dados.pastas, previa("Vazia/").dados.criacoes], [[vazia], []]);
  t.ok("  sai", A(corpo).ok && !ver().includes("Vazia"));
  t.igual("  repetir o que já foi feito é sucesso, sem efeito", [A(corpo).ok, ver()], [true, FAROL]);
}
{
  const r = recusa("excluir a criação de outra conta", () => organizar({ tipo: "excluir", itens: ["c:" + id["Segredo do Beto"], ch("Solta")], selo: previa("Solta").dados.selo.replace(/^./, "x") }), "previa_mudou");
  t.igual("  ela nem entra na prévia", r.dados.previa.criacoes, [id.Solta]);
  organizar({ tipo: "excluir", itens: ["c:" + id["Segredo do Beto"], "c:" + id["Ecos do Abismo"], "p:" + id["Baú do Beto/"], ch("Solta")], selo: previa("Solta").dados.selo });
  t.ok("  e, confirmando, só sai o que é desta conta", !ver().includes("Solta") && ver(B).includes("Segredo do Beto") && ver(B).includes("Baú do Beto") && linhasDe("HOMEBREW").some((h) => h.id === id["Ecos do Abismo"]));
}
restaurar(PRONTO);
{
  /* O que a exclusão não alcança, mas a pessoa deve saber. */
  const vigia = criar(A, "Vigia", { tipo: "classe", modelo: { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: "classe", def: {} } });
  criar(A, "Trilha do Vigia", { tipo: "trilha", modelo: { versao: 1, sistema: "ordem", grupo: "estrutural", subtipo: "trilha", def: { classeHomebrew: "hbc-" + vigia.replace(/-/g, "").slice(0, 12) + "-vigia" } } });
  const pac = A({ acao: "salvar_pacote", opId: op(), dados: { nome: "Caixa do Farol", sistema: "ordem", descricao: "", visibilidade: "privado" }, conteudo: { adicionar: [id["Solta"], vigia] } });
  B({ acao: "salvar_pacote", opId: op(), dados: { nome: "Do Beto", sistema: "ordem", descricao: "", visibilidade: "privado" }, conteudo: { adicionar: [id["Segredo do Beto"]] } });
  const p = previa(["Vigia", "Solta"]).dados;
  t.igual("a prévia avisa: um pacote meu tem cópia de duas, e uma trilha usa a classe", [p.pacotes, p.usadas.map((x) => [x.nome, x.usa])], [[{ id: pac.dados.id, nome: "Caixa do Farol", criacoes: 2, origens: [id.Solta, vigia].sort() }], [["Trilha do Vigia", [vigia]]]]);
  t.igual("  excluindo a trilha junto, ela não é um aviso", previa(["Vigia", "Trilha do Vigia"]).dados.usadas, []);
  organizar(excluir(["Vigia", "Solta"]));
  const lido = A({ acao: "ler_pacote", pacoteId: pac.dados.id });
  t.ok("  o pacote continua com as cópias dele", lido.ok && lido.dados.qtd === 2, JSON.stringify(lido).slice(0, 200));
}

t.grupo("Excluir a pasta e manter o conteúdo");
restaurar(PRONTO);
{
  criarPasta("Armas");
  const r = recusa("subir com nome repetido: decide antes, e nada muda", () => organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }), "nomes_em_conflito");
  const nomesNovos = {}; r.dados.conflitos.forEach((c) => { nomesNovos[c.id] = c.sugestao; });
  t.ok("  com o nome novo, sobe", organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"], nomes: nomesNovos }).ok && ver().startsWith("Armas() Campanha do Eclipse(Armas(Lâmina do Eclipse)) Armas (2)(Espingarda Antiga Revólver da Vigília) Rituais("), ver());
  t.igual("  excluir de novo a que já saiu é sucesso, sem efeito", organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }).ok, true);
}

/* =====================================================================
   FAVORITOS
   ===================================================================== */

t.grupo("Favoritar");
restaurar(PRONTO);
{
  criar(B, "Outra do Beto", { visibilidade: "publico" });
  const F2 = entrar("ana"), pedido = (para) => ({ tipo: "favoritar", itens: [ch("*Outra do Beto")], para: para || "" });
  t.ok("dois aparelhos, várias vezes: uma referência só", [organizar(pedido()), organizar(pedido(), null, F2), organizar(pedido()), organizar(pedido(id["Relíquias/"]), null, F2)].every((r) => r.ok) && linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === A.id && f.homebrewId === id["Outra do Beto"]).length === 1);
  t.igual("  e favoritar de novo não a muda de pasta", ver().includes("Relíquias(Medalhão de Vidro)"), true);
  organizar(mover("*Outra do Beto", "Campanha do Farol/Armas/"));
  const d = biblioteca().dados;
  t.igual("numa subpasta: a mesma referência, na pasta e em Favoritos", [d.organizacao.favoritos.filter((f) => f.id === id["Outra do Beto"]).length, d.favoritos.filter((f) => f.id === id["Outra do Beto"]).length, ver().includes("Armas(Espingarda Antiga *Outra do Beto Revólver da Vigília)")], [1, 1, true]);
  organizar(mover("*Outra do Beto", null));
  t.ok("retirada da pasta: continua favorita, na raiz", ver().endsWith("*Outra do Beto Pública da Ana Solta"), ver());
  t.igual("a original chega com o nome de quem a fez", d.favoritos.find((f) => f.id === id["Outra do Beto"]).autor, "Beto");
  t.ok("  e como de outra conta, só para consulta", d.favoritos.every((f) => f.meu === false && f.visibilidade === "publico") && d.registros.every((r) => r.meu === true && !("autor" in r)));
  recusa("favoritar a própria criação", () => organizar({ tipo: "favoritar", itens: ["f:" + id["Pública da Ana"]], para: "" }), "nao_encontrado");
  const privada = recusa("favoritar uma privada de outra conta", () => organizar({ tipo: "favoritar", itens: ["f:" + id["Segredo do Beto"]], para: "" }), "nao_encontrado");
  const inexistente = recusa("favoritar uma que não existe", () => organizar({ tipo: "favoritar", itens: ["f:00000000-0000-4000-8000-000000000000"], para: "" }), "nao_encontrado");
  const semIds = (r) => JSON.stringify(Object.assign({}, r.dados, { organizacao: 0, indisponiveis: r.dados.indisponiveis.length }));
  t.igual("  as duas respostas são iguais: não dizem se ela existe", semIds(privada), semIds(inexistente));
  LIMITE_FAVORITOS = linhasDe("HOMEBREW_FAVORITOS").filter((f) => f.ownerId === A.id).length;
  criar(B, "Mais uma", { visibilidade: "publico" });
  recusa("o limite de favoritos", () => organizar({ tipo: "favoritar", itens: [ch("*Mais uma")], para: "" }), "limite_favoritos");
  LIMITE_FAVORITOS = 1000;
}

t.grupo("O ciclo de um favorito (exemplos F e G)");
restaurar(PRONTO);
{
  const eco = id["Ecos do Abismo"], editar = (extra) => { const f = B({ acao: "ler_homebrew", homebrewId: eco }).dados; return B({ acao: "salvar_homebrew", dados: Object.assign({}, f, extra) }); };
  const favorito = () => biblioteca().dados.favoritos.find((f) => f.id === eco) || null, referencia = () => biblioteca().dados.organizacao.favoritos.find((f) => f.id === eco) || null;
  B({ acao: "salvar_imagem_criatura", criaturaId: eco, imagem: PNG });
  /* A cópia: o registro inteiro, relido, salvo como novo (o fluxo da tela). */
  const inteiro = A({ acao: "ler_homebrew", homebrewId: eco }).dados, copia = A({ acao: "salvar_homebrew", operacaoId: op(), dados: Object.assign({}, inteiro, { id: undefined, visibilidade: "privado" }) }).dados.id;
  /* A ficha: o que o editor de ficha grava é uma cópia do conteúdo. */
  const fichaId = A({ acao: "criar_personagem", dados: { nome: "Usa o ritual", tipoFicha: "universal", atributos: [], status: [], habilidades: [{ id: "h1", nome: inteiro.nome, texto: inteiro.descricao, origemHomebrewId: eco }] } }).dados.id;
  const naFicha = () => (A({ acao: "ler_personagem", personagemId: fichaId }).dados.habilidades || [])[0].texto;
  t.igual("a ficha guardou o texto de quando foi usado", naFicha(), "Dano 3d6.");
  const lugar = referencia().pastaId;

  editar({ descricao: "Dano 4d6.", nome: "Ecos do Abismo Maior" });
  t.igual("F · o autor atualiza: o favorito acompanha, a cópia e a ficha não", [favorito().descricao, favorito().nome, A({ acao: "ler_homebrew", homebrewId: copia }).dados.descricao, naFicha()], ["Dano 4d6.", "Ecos do Abismo Maior", "Dano 3d6.", "Dano 3d6."]);

  editar({ visibilidade: "privado", descricao: "Texto que só o autor pode ler." });
  t.igual("G · o autor torna privada: a referência fica na pasta, sem conteúdo", [favorito(), referencia() && referencia().pastaId === lugar, ver().includes("Rituais(Luz do Farol *?)")], [null, true, true]);
  const resposta = JSON.stringify(biblioteca());
  t.ok("  a resposta não traz nome, texto nem autor", !/Ecos do Abismo|só o autor|Beto/.test(resposta.replace(/"registros":\[.*?\],"favoritos"/, "")), resposta.slice(0, 200));
  t.igual("  nem as outras portas", [
    A({ acao: "ler_homebrew", homebrewId: eco }).erro, A({ acao: "ler_imagem_criatura", criaturaId: eco }).erro, JSON.stringify(A({ acao: "ler_miniaturas_homebrew", ids: [eco] }).dados),
    A({ acao: "listar_homebrew", escopo: "todos" }).dados.some((x) => x.id === eco), biblioteca(A, { area: "publicas" }).dados.registros.some((x) => x.id === eco), eco in biblioteca().dados.comImagem,
    A({ acao: "salvar_pacote", opId: op(), dados: { nome: "Tentativa", sistema: "ordem", descricao: "", visibilidade: "privado" }, conteudo: { adicionar: [eco] } }).erro,
    A({ acao: "visibilidade_homebrew", homebrewId: eco, visibilidade: "publico" }).erro, A({ acao: "excluir_homebrew", homebrewId: eco }).erro, A({ acao: "salvar_imagem_criatura", criaturaId: eco, imagem: PNG }).erro],
  ["nao_encontrado", "nao_encontrado", "{}", false, false, false, "nao_encontrado", "nao_encontrado", "nao_encontrado", "nao_encontrado"]);
  t.ok("  a referência ainda se move e se confere", organizar(mover("*Ecos do Abismo", "Relíquias/")).ok && organizar(mover("*Ecos do Abismo", "Campanha do Farol/Rituais/")).ok);
  const p = previa("Campanha do Farol/Rituais/"); t.ok("  a prévia de exclusão só a conta, sem nome", p.dados.favoritos.length === 1 && !/Ecos|só o autor/.test(JSON.stringify(p)));
  t.igual("  a cópia e a ficha continuam", [A({ acao: "ler_homebrew", homebrewId: copia }).ok, naFicha()], [true, "Dano 3d6."]);

  editar({ visibilidade: "publico" });
  t.igual("republicada: a mesma referência volta, na mesma pasta", [favorito() && favorito().nome, referencia().pastaId === lugar], ["Ecos do Abismo Maior", true]);

  B({ acao: "excluir_homebrew", homebrewId: eco });
  criar(B, "Ecos do Abismo Maior", { visibilidade: "publico" });
  t.igual("excluída, e outra criada com o mesmo nome: a referência não passa para a nova", [favorito(), biblioteca().dados.favoritos.length, referencia() !== null, ver().includes("*?")], [null, 0, true, true]);
  t.ok("  privada ou excluída, a resposta é a mesma", JSON.stringify(referencia()).replace(/"posicao":[^,]*,/, "") === JSON.stringify({ id: eco, pastaId: lugar, posicao: null, desde: referencia().desde }).replace(/"posicao":[^,]*,/, ""));
  organizar({ tipo: "desfavoritar", itens: ["f:" + eco] });
  t.igual("desfavoritar tira de todo lugar, e deixa a cópia", [referencia(), A({ acao: "ler_homebrew", homebrewId: copia }).ok], [null, true]);
}

t.grupo("Quem sabe o quê");
restaurar(PRONTO);
{
  const doAutor = JSON.stringify([biblioteca(B), B({ acao: "ler_homebrew", homebrewId: id["Ecos do Abismo"] }), B({ acao: "listar_homebrew" })]);
  t.ok("o autor não fica sabendo quem favoritou, nem em que pasta", !doAutor.includes(A.id) && !/Rituais|Campanha do Farol|"favoritad/.test(doAutor));
  const pub = biblioteca(C, { area: "publicas" }).dados;
  t.igual("as públicas de outras contas, com autor", pub.registros.map((r) => [r.nome, r.autor]).sort(), [["Ecos do Abismo", "Beto"], ["Pública da Ana", "Ana"]]);
  t.ok("  sem as próprias, sem pasta de ninguém e sem as privadas", !biblioteca(A, { area: "publicas" }).dados.registros.some((r) => r.nome === "Pública da Ana") && !/hb-0|Segredo|pastaId|organizacao/.test(JSON.stringify(pub)));
  t.ok("nenhuma resposta leva o id de outra conta", ![biblioteca(), biblioteca(A, { area: "publicas" })].some((r) => JSON.stringify(r).includes(B.id)));
  const E = JSON.stringify(biblioteca().dados.registros[0]);
  t.ok("o registro da lista não traz pasta, posição nem favorito", !/pasta|posicao|favorit/i.test(E), E);
  t.ok("nem o registro inteiro, o que se exporta", !/pasta|posicao|favorit|movimento/i.test(JSON.stringify(A({ acao: "ler_homebrew", homebrewId: id["Revólver da Vigília"] }))));
}

/* =====================================================================
   DOIS APARELHOS
   ===================================================================== */

t.grupo("Dois aparelhos, a partir da mesma tela");
/* Dois gestos feitos sobre a mesma biblioteca, um depois do outro. */
function disputa(p1, p2) { restaurar(PRONTO); const v1 = olhar(), v2 = olhar(); return [organizar(typeof p1 === "function" ? p1() : p1, { viu: v1 }), organizar(p2, { viu: v2 }), v2]; }
{
  let [a, b] = disputa(mover("Solta", "Relíquias/"), mover("Luz do Farol", "Relíquias/"));
  t.igual("movimentos independentes ficam os dois", [a.ok, b.ok, ver().includes("Relíquias(Luz do Farol Medalhão de Vidro Solta)")], [true, true, true]);
  [a, b] = disputa(mover("Solta", "Relíquias/"), mover("Solta", "Campanha do Eclipse/"));
  t.igual("o mesmo registro para lugares diferentes: o segundo pergunta", [a.ok, b.erro, b.dados.itens, ver().includes("Relíquias(Medalhão de Vidro Solta)")], [true, "organizacao_mudou", [ch("Solta")], true]);
  t.igual("  com a biblioteca de agora na recusa", b.dados.organizacao.vinculos[id.Solta], [id["Relíquias/"]]);
  t.ok("  decidido sobre ela, vai", organizar(mover("Solta", "Campanha do Eclipse/"), { viu: olhar() }).ok && ver().includes("Campanha do Eclipse(Armas(Lâmina do Eclipse) Solta)"));
  [a, b] = disputa(mover("Solta", "Relíquias/"), mover("Solta", "Relíquias/"));
  t.igual("para o mesmo lugar não é conflito", [a.ok, b.ok], [true, true]);
  [a, b] = disputa(mover(["Solta", "Luz do Farol"], "Relíquias/"), mover(["Lâmina do Eclipse", "Solta", "Medalhão de Vidro"], "Campanha do Farol/"));
  t.igual("num conjunto, um só mudou: nada vai pela metade", [b.erro, b.dados.itens, ver().includes("Armas(Lâmina do Eclipse)")], ["organizacao_mudou", [ch("Solta")], true]);

  /* Exemplo H. */
  [a, b] = disputa(mover("Campanha do Farol/", "Relíquias/"), mover("Relíquias/", "Campanha do Farol/"));
  t.igual("Farol em Relíquias e Relíquias em Farol: o segundo é recusado (exemplo H)", [a.ok, b.erro, ver()], [true, "destino_dentro", ECLIPSE + " Relíquias(" + FAROL_INTEIRA + " Medalhão de Vidro) Pública da Ana Solta"]);
  [a, b] = disputa(mover("Campanha do Farol/", "Relíquias/"), mover("Solta", "Campanha do Farol/Armas/"));
  t.igual("a pasta foi para outro lugar: guardar nela continua valendo", [b.ok, ver().includes("Armas(Espingarda Antiga Revólver da Vigília Solta)")], [true, true]);
  [a, b] = disputa({ tipo: "excluir_pasta", pastaId: id["Relíquias/"] }, mover("Solta", "Relíquias/"));
  t.igual("a pasta de destino saiu: fica onde estava, e diz", [b.erro, ver().includes("Solta"), cru().sobras], ["pasta_nao_encontrada", true, 0]);
  [a, b] = disputa(mover("Campanha do Eclipse/", "Relíquias/"), { tipo: "excluir_pasta", pastaId: id["Campanha do Eclipse/"] });
  t.igual("excluir uma pasta que outro aparelho mudou de lugar: pergunta", [b.erro, b.dados.itens], ["organizacao_mudou", [ch("Campanha do Eclipse/")]]);
  [a, b] = disputa({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Achados", visto: "Relíquias" }, { tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Tesouros", visto: "Relíquias" });
  t.igual("dois nomes para a mesma pasta: o segundo fica sabendo", [a.ok, b.erro, b.dados.nome, ver().includes("Achados(")], [true, "nome_mudou", "Achados", true]);
  [a, b] = disputa({ tipo: "renomear_pasta", pastaId: id["Relíquias/"], nome: "Achados", visto: "Relíquias" }, mover("Relíquias/", "Campanha do Eclipse/"));
  t.igual("trocar o nome não atrapalha quem a move", [a.ok, b.ok, ver().includes("Campanha do Eclipse(Achados(Medalhão de Vidro) Armas(Lâmina do Eclipse))")], [true, true, true]);
  [a, b] = disputa(() => excluir("Campanha do Eclipse/"), mover("Lâmina do Eclipse", null));
  t.igual("excluída num aparelho, movida no outro: não volta", [a.ok, b.erro, ver().includes("Lâmina")], [true, "nao_encontrado", false]);
}
{
  restaurar(PRONTO); const v = olhar(), um = op(), dois = op();
  organizar(mover("Solta", "Relíquias/"), { viu: v, operacaoId: um });
  t.ok("dois gestos seguidos do mesmo aparelho não brigam entre si", organizar(mover("Solta", "Campanha do Eclipse/"), { viu: { marca: v.marca, minhas: [um] }, operacaoId: dois }).ok);
  const pid = novaPasta(), criarOp = op(), c = organizar({ tipo: "criar_pasta", pasta: { id: pid, nome: "Nova" }, para: "" }, { viu: v, operacaoId: criarOp });
  t.ok("criar uma pasta e usá-la em seguida, sem esperar a resposta", c.ok && organizar({ tipo: "mover", itens: [ch("Solta")], para: pid }, { viu: { marca: v.marca, minhas: [um, dois, criarOp] } }).ok && ver().includes("Nova(Solta)"));
}

t.grupo("Pedidos repetidos e atrasados");
{
  restaurar(PRONTO); const v = olhar(), opM = op(), vai = { acao: "organizar_homebrew", pedido: mover("Solta", "Relíquias/"), operacaoId: opM, viu: v };
  A(vai); organizar(mover("Solta", null), { viu: olhar() }); ambiente.cache.clear();
  t.igual("repetido depois de voltar ao lugar de origem: não desfaz", [A(vai).dados.repetida, ver()], [true, FAROL]);
  for (let i = 0; i < 12; i++) organizar(mover("Solta", i % 2 ? null : "Relíquias/"), { viu: olhar() });
  t.igual("  nem depois de doze mudanças: velho demais para saber, pergunta", [A(vai).erro, A(vai).dados.antigo, ver()], ["organizacao_mudou", true, FAROL]);

  restaurar(PRONTO); const viu = olhar(), pid = novaPasta(), nasce = { acao: "organizar_homebrew", pedido: { tipo: "criar_pasta", pasta: { id: pid, nome: "Uma vez" }, para: "" }, operacaoId: op(), viu };
  A(nasce); A(nasce);
  t.igual("criar repetido: uma pasta só", linhasDe("PASTAS").filter((p) => p.nome === "Uma vez").length, 1);
  organizar({ tipo: "renomear_pasta", pastaId: pid, nome: "Outro nome" });
  t.igual("  renomeada depois: a repetição devolve a mesma, com o nome novo", [A(nasce).dados.pastaId, ver().includes("Outro nome"), ver().includes("Uma vez")], [pid, true, false]);
  organizar({ tipo: "excluir_pasta", pastaId: pid });
  t.igual("  excluída: a repetição não a traz de volta", [A(nasce).ok, ver()], [true, FAROL]);

  restaurar(PRONTO); criar(B, "Vai e volta", { visibilidade: "publico" });
  const viuF = olhar(), fav = { acao: "organizar_homebrew", pedido: { tipo: "favoritar", itens: [ch("*Vai e volta")], para: "" }, operacaoId: op(), viu: viuF };
  A(fav); organizar({ tipo: "desfavoritar", itens: [ch("*Vai e volta")] }); ambiente.cache.clear();
  t.igual("favoritar repetido depois de desfavoritar: não volta", [A(fav).dados.repetida, ver().includes("Vai e volta")], [true, false]);
  organizar({ tipo: "favoritar", itens: [ch("*Vai e volta")], para: "" });
  const desde = biblioteca().dados.organizacao.favoritos.find((f) => f.id === id["Vai e volta"]).desde, tira = { acao: "organizar_homebrew", pedido: { tipo: "desfavoritar", itens: [ch("*Vai e volta")], desde: { [ch("*Vai e volta")]: desde } }, operacaoId: op() };
  A(tira); ambiente.novaExecucao();
  const agora = Date.now; Date.now = () => agora() + 5000;
  { const D = globalThis.Date; globalThis.Date = class extends D { constructor(...a) { a.length ? super(...a) : super(D.now()); } }; organizar({ tipo: "favoritar", itens: [ch("*Vai e volta")], para: "" }); globalThis.Date = D; }
  Date.now = agora;
  t.igual("desfavoritar repetido depois de favoritar de novo: a nova referência fica", [A(tira).ok, ver().includes("*Vai e volta")], [true, true]);
  tira.operacaoId = op();
  t.igual("  nem um pedido atrasado, sobre a referência de antes, a tira", [A(tira).erro, ver().includes("*Vai e volta")], ["organizacao_mudou", true]);

  /* Um pedido tão atrasado que a conta já não lembra dele. */
  restaurar(PRONTO); const antigo = { acao: "organizar_homebrew", pedido: { tipo: "criar_pasta", pasta: { id: novaPasta(), nome: "Antiga" }, para: "" }, operacaoId: op(), viu: olhar() };
  A(antigo); organizar({ tipo: "excluir_pasta", pastaId: antigo.pedido.pasta.id });
  for (let i = 0; i < 70; i++) { const p = novaPasta(); organizar({ tipo: "criar_pasta", pasta: { id: p, nome: "Passa" }, para: "" }); organizar({ tipo: "excluir_pasta", pastaId: p }); }
  ambiente.cache.clear();
  t.igual("depois de 140 operações, criar a pasta excluída pergunta em vez de repetir", [A(antigo).erro, A(antigo).dados.antigo, ver()], ["organizacao_mudou", true, FAROL]);
}

t.grupo("Quando os dados não bastam");
{
  restaurar(PRONTO); const corpo = { acao: "organizar_homebrew", pedido: excluir("Campanha do Farol/"), operacaoId: op() };
  ambiente.matarEm({ escritas: true, vez: 3 }); A(corpo); ambiente.novaExecucao(); ambiente.removerGanchos();
  t.ok("a exclusão parou depois de anotada", pendente());
  /* Enquanto isso, à mão, alguém guarda a Solta na pasta que vai sair. */
  { const f = folha("PERSONAGENS_ORGANIZACAO"), c = f.linhas[0], l = c.map(() => ""); l[c.indexOf("personagemId")] = id.Solta; l[c.indexOf("ownerId")] = A.id; l[c.indexOf("sistema")] = "homebrew"; l[c.indexOf("pastaId")] = id["Campanha do Farol/Armas/"]; f.linhas.push(l); }
  t.igual("o que não estava na decisão não sai: ficam a pasta dela e as de cima, e a conta é avisada", [ver(), cru().sobras, biblioteca().dados.organizacao.aviso.itens], [ECLIPSE + " Campanha do Farol(Armas(Solta)) Relíquias(Medalhão de Vidro) Pública da Ana", 0, [ch("Solta")]]);
  organizar({ tipo: "conferir" }, { operacaoId: undefined });
  t.ok("  o aviso sai depois de conferido", !biblioteca().dados.organizacao.aviso);
}
{
  restaurar(PRONTO); ambiente.matarEm({ escritas: true, vez: 3 }); organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }); ambiente.novaExecucao(); ambiente.removerGanchos(); ambiente.cache.clear();
  const f = folha("ORGANIZACAO_CONTAS"), c = f.linhas[0].indexOf("operacao"), l = f.linhas.find((x) => x[0] === "homebrew:" + A.id);
  l[c] = String(l[c]).slice(0, -9) + "corrompido";
  const d = biblioteca().dados;
  t.igual("registro ilegível: nada é aplicado às cegas, a biblioteca abre e a conta é avisada", [d.organizacao.aviso.tipo, d.registros.length, cru().sobras], ["ilegivel", 7, 0]);
  t.ok("  e o texto original fica guardado", linhasDe("ORGANIZACAO_CONTAS").some((x) => x.area === "evidencia" && /corrompido/.test(x.operacao)));
}

/* =====================================================================
   ÁREAS E CONTAS SEPARADAS
   ===================================================================== */

t.grupo("Personagens e outras contas");
restaurar(PRONTO);
{
  const fora = alheias();
  organizar(mover(["Campanha do Eclipse/", "Solta"], "Relíquias/")); organizar(excluir("Campanha do Farol/")); organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] });
  t.ok("mover, excluir e desfavoritar não tocam em nenhuma linha que não seja da biblioteca da ana", alheias() === fora);
  restaurar(PRONTO);
  const antes = JSON.stringify([cru(), conta()]);
  A({ acao: "organizar_personagens", pedido: { tipo: "excluir_pasta", pastaId: personagens.pasta }, operacaoId: op() });
  t.igual("e organizar Personagens não toca na biblioteca, nem no registro dela", JSON.stringify([cru(), conta()]), antes);
  /* Uma pendência em cada área: cada uma termina a sua. */
  restaurar(PRONTO);
  const pendenciaHb = () => { ambiente.matarEm({ escritas: true, vez: 2 }); organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }); ambiente.novaExecucao(); ambiente.removerGanchos(); };
  pendenciaHb();
  const linhaHb = JSON.stringify(conta());
  t.ok("com uma operação da biblioteca por terminar, listar Personagens não a toca", pendente() && A({ acao: "listar_personagens" }).ok && JSON.stringify(conta()) === linhaHb);
  t.ok("  e abrir a biblioteca a termina", ver().startsWith("Campanha do Eclipse(Armas(Lâmina do Eclipse)) Armas(") && !pendente());
}

/* =====================================================================
   AS AÇÕES DE ANTES E A INSTALAÇÃO
   ===================================================================== */

t.grupo("Quem ainda está com a página anterior aberta");
restaurar(PRONTO);
{
  const l = A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true });
  t.igual("a listagem de antes continua com o conteúdo inteiro, e as pastas como lista", [l.ok, l.dados.length, l.dados.every((d) => !d.leve), l.organizacao.disponivel, l.organizacao.pastas.length, l.organizacao.vinculos[id["Luz do Farol"]]], [true, 7, true, true, 6, id["Campanha do Farol/Rituais/"]]);
  t.ok("  sem favoritos misturados às criações próprias", !l.dados.some((d) => d.id === id["Ecos do Abismo"]));
  const c = A({ acao: "criar_pasta_homebrew", nome: "Pela ação antiga", operacaoId: op() });
  t.ok("criar, mover, renomear e excluir pela ação antiga", c.ok && A({ acao: "mover_homebrew", homebrewId: id.Solta, pastaId: c.dados.id }).ok && A({ acao: "renomear_pasta_homebrew", pastaId: c.dados.id, nome: "Renomeada" }).ok && ver().includes("Renomeada(Solta)")
    && A({ acao: "excluir_pasta_homebrew", pastaId: c.dados.id }).dados.liberados === 1 && ver() === FAROL.replace(" Pública da Ana Solta", " Solta Pública da Ana"), ver());
  const v = olhar(); A({ acao: "mover_homebrew", homebrewId: id.Solta, pastaId: id["Relíquias/"] });
  t.igual("a página nova percebe o que a antiga moveu", organizar(mover("Solta", "Campanha do Eclipse/"), { viu: v }).erro, "organizacao_mudou");
}

t.grupo("A planilha antes e depois do setupRama()");
{
  /* A instalação do pedido 16: pastas de um nível, sem as estruturas novas. */
  restaurar(PRONTO);
  const semColuna = (aba, col) => { const f = folha(aba), i = f.linhas[0].indexOf(col); f.linhas.forEach((l) => l.splice(i, 1)); };
  ["Campanha do Farol/Armas/", "Campanha do Farol/Rituais/", "Campanha do Eclipse/Armas/"].forEach((p) => organizar({ tipo: "excluir_pasta", pastaId: id[p] }));
  organizar({ tipo: "desfavoritar", itens: [ch("*Ecos do Abismo")] }); B({ acao: "organizar_homebrew", pedido: { tipo: "excluir_pasta", pastaId: id["Baú do Beto/Fundo/"] }, operacaoId: op() });
  semColuna("PASTAS", "paiId"); semColuna("HOMEBREW", "resumo"); ambiente.planilha.deleteSheet(folha("HOMEBREW_FAVORITOS"));
  globalThis.esquecerCabecalhos(); ambiente.novaExecucao(); ambiente.cache.clear();
  const pastasAntes = JSON.stringify(linhasDe("PASTAS")), vinculosAntes = JSON.stringify(linhasDe("PERSONAGENS_ORGANIZACAO")), conteudoAntes = JSON.stringify(linhasDe("HOMEBREW"));

  const falta = String(globalThis.conferirInstalacao()); ambiente.novaExecucao();
  t.ok("conferirInstalacao() diz o que falta e o que rodar", /PASTAS[^\n]*paiId/.test(falta) && /HOMEBREW[^\n]*resumo/.test(falta) && falta.includes("HOMEBREW_FAVORITOS") && falta.includes("setupRama") && !falta.includes("HomebrewBiblioteca.gs"), falta);
  let d = biblioteca().dados;
  t.igual("sem as estruturas novas a biblioteca abre, com as pastas, e diz que está incompleta", [d.registros.length, d.favoritos, d.organizacao.completa, d.organizacao.disponivel, d.organizacao.pastas.map((p) => p.nome).sort(), d.organizacao.vinculos[id["Luz do Farol"]]], [7, [], false, true, ["Campanha do Eclipse", "Campanha do Farol", "Relíquias"], id["Campanha do Farol/"]]);
  t.ok("  em versão leve do mesmo jeito", d.registros.every((r) => r.leve && r.nome && r.modelo));
  recusa("  o que precisa delas diz do que precisa", () => organizar(mover("Solta", "Relíquias/")), "instalacao_incompleta");
  recusa("  favoritar também", () => organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: "" }), "instalacao_incompleta");
  recusa("  e a prévia da exclusão coletiva", () => previa("Relíquias/"), "instalacao_incompleta");
  t.ok("  as públicas, com autor, funcionam", biblioteca(A, { area: "publicas" }).dados.registros.every((r) => r.autor === "Beto"));
  const novaCriacao = A({ acao: "salvar_homebrew", operacaoId: op(), pastaId: id["Relíquias/"], dados: { tipo: "item", nome: "Antes do setup" } });
  t.ok("  criar, mover, publicar e excluir continuam pelas ações de antes", novaCriacao.ok && novaCriacao.pasta && A({ acao: "mover_homebrew", homebrewId: novaCriacao.dados.id, pastaId: id["Campanha do Farol/"] }).ok
    && A({ acao: "visibilidade_homebrew", homebrewId: novaCriacao.dados.id, visibilidade: "publico" }).ok && A({ acao: "excluir_homebrew", homebrewId: novaCriacao.dados.id }).ok);

  const relatorio = globalThis.setupRama(); ambiente.novaExecucao();
  t.igual("setupRama() cria a aba e as colunas, no fim", [folha("PASTAS").linhas[0].slice(-1)[0], folha("HOMEBREW").linhas[0].slice(-1)[0], !!folha("HOMEBREW_FAVORITOS")], ["paiId", "resumo", true]);
  t.ok("  e prepara a versão leve das criações que já existiam", /versão leve preparada/.test(relatorio) && linhasDe("HOMEBREW").every((h) => h.resumo), relatorio.split("\n").slice(-2).join(" "));
  const sem = (l, k) => JSON.stringify(l.map((x) => { const y = Object.assign({}, x); delete y[k]; return y; }));
  t.ok("  sem tocar nas pastas, nos vínculos nem no conteúdo", sem(linhasDe("PASTAS"), "paiId") === pastasAntes && JSON.stringify(linhasDe("PERSONAGENS_ORGANIZACAO")) === vinculosAntes && sem(linhasDe("HOMEBREW"), "resumo") === conteudoAntes);
  d = biblioteca().dados;
  t.igual("as pastas de antes estão na raiz, com as mesmas criações", [d.organizacao.completa, d.organizacao.pastas.every((p) => p.paiId === ""), ver()], [true, true, "Campanha do Eclipse(Lâmina do Eclipse) Campanha do Farol(Espingarda Antiga Revólver da Vigília Luz do Farol) Relíquias(Medalhão de Vidro) Pública da Ana Solta"]);
  const foto = tudo(); const de_novo = globalThis.setupRama(); ambiente.novaExecucao();
  t.ok("rodar setupRama() outra vez não muda nada", tudo() === foto && /versão leve em dia/.test(de_novo));
  t.ok("  e agora subpastas e favoritos funcionam", organizar(mover("Campanha do Eclipse/", "Relíquias/")).ok && organizar({ tipo: "favoritar", itens: [ch("*Ecos do Abismo")], para: id["Relíquias/"] }).ok && ver().includes("Relíquias(Campanha do Eclipse(Lâmina do Eclipse) *Ecos do Abismo Medalhão de Vidro)"));
}
{
  /* O resto atualizado, e o arquivo novo não. */
  restaurar(PRONTO);
  const fonte = await Deno.readTextFile(new URL("../backend/HomebrewBiblioteca.gs", import.meta.url));
  const doArquivo = [...fonte.matchAll(/^(?:function|var|const|let) +(\w+)/gm)].map((m) => m[1]).concat(["RAMAArvoreHomebrew", "RAMAHomebrewLeve"]).map((n) => [n, globalThis[n]]);
  const instalar = (sim) => { doArquivo.forEach(([n, v]) => { globalThis[n] = sim ? v : undefined; }); globalThis.CACHE_ROTAS = null; ambiente.novaExecucao(); };
  instalar(false);
  const laudo = String(globalThis.conferirInstalacao()); ambiente.novaExecucao();
  t.ok("sem HomebrewBiblioteca.gs, conferirInstalacao() avisa", /AVISOS[^]*HomebrewBiblioteca\.gs não está no projeto/.test(laudo), laudo);
  recusa("  as ações novas não existem", () => A({ acao: "biblioteca_homebrew" }), "acao_desconhecida");
  const l = A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true });
  const n = A({ acao: "salvar_homebrew", operacaoId: op(), pastaId: id["Relíquias/"], dados: { tipo: "item", nome: "Sem o arquivo" } });
  t.ok("  listar, criar numa pasta, mover e excluir continuam", l.ok && l.dados.length === 7 && l.organizacao.pastas.length === 6 && n.ok && n.pasta && A({ acao: "mover_homebrew", homebrewId: n.dados.id, pastaId: id["Campanha do Farol/"] }).ok
    && A({ acao: "excluir_homebrew", homebrewId: n.dados.id }).ok, JSON.stringify([l.ok, n]));
  instalar(true);
  t.ok("  e, com ele colado, tudo volta, no mesmo lugar", ver() === FAROL && !String(globalThis.conferirInstalacao()).includes("HomebrewBiblioteca.gs"), ver());
  ambiente.novaExecucao();
}
{
  /* As colunas novas ficam no meio de outras que a mesa criou. */
  restaurar(PRONTO);
  const f = folha("PASTAS"); f.linhas.forEach((l, i) => l.splice(3, 0, i ? "anotação da mesa" : "minha coluna"));
  globalThis.esquecerCabecalhos(); ambiente.novaExecucao();
  t.ok("uma coluna da mesa no meio da aba não atrapalha", organizar(mover("Campanha do Eclipse/", "Relíquias/")).ok && organizar({ tipo: "excluir_pasta", pastaId: id["Campanha do Farol/"] }).ok && ver().includes("Relíquias(" + ECLIPSE) && cru().arvore === ver() && !cru().sobras, ver());
}

/* =====================================================================
   A VERSÃO LEVE, EM DIA
   ===================================================================== */

t.grupo("A versão leve acompanha cada gravação");
restaurar(PRONTO);
{
  const L = globalThis.RAMAHomebrewLeve;
  /* O que a lista mostra é sempre o que o conteúdo diz agora. */
  const emDia = (F) => biblioteca(F).dados.registros.every((r) => { const h = linhasDe("HOMEBREW").find((x) => x.id === r.id), certo = L.de(JSON.parse(h.dadosJson)); return Object.keys(certo).filter((k) => k !== "cita" && k !== "tipo").every((k) => JSON.stringify(certo[k]) === JSON.stringify(r[k])) && r.nome === h.nome && r.visibilidade === h.visibilidade; });
  const guardados = () => linhasDe("HOMEBREW").every((h) => h.resumo.startsWith(globalThis.carimboDoResumo(h)));
  t.ok("ao criar", emDia() && guardados());
  const f = A({ acao: "ler_homebrew", homebrewId: id.Solta }).dados;
  A({ acao: "salvar_homebrew", dados: Object.assign({}, f, { nome: "Solta II", descricao: "Outra.", modelo: Object.assign({}, f.modelo, { def: { dano: "4d6" } }) }) });
  t.ok("ao editar", emDia() && guardados() && biblioteca().dados.registros.find((r) => r.id === id.Solta).modelo.def.dano === "4d6");
  A({ acao: "visibilidade_homebrew", homebrewId: id.Solta, visibilidade: "publico" });
  t.ok("ao publicar pela lista", emDia() && guardados() && A({ acao: "ler_homebrew", homebrewId: id.Solta }).dados.modelo.def.dano === "4d6");
  const rev = A({ acao: "ler_homebrew", homebrewId: id.Solta }).rev;
  t.igual("  publicar de novo não grava nada", [A({ acao: "visibilidade_homebrew", homebrewId: id.Solta, visibilidade: "publico" }).rev, rev], [rev, rev]);
  /* Alguém muda a célula à mão: o carimbo não bate, e vale o conteúdo. */
  { const x = folha("HOMEBREW"), c = x.linhas[0], l = x.linhas.find((y) => y[0] === id.Solta); l[c.indexOf("dadosJson")] = JSON.stringify(Object.assign(JSON.parse(l[c.indexOf("dadosJson")]), { descricao: "À mão." })); l[c.indexOf("rev")] = Number(l[c.indexOf("rev")]) + 1; }
  t.igual("mudada na planilha com outra revisão: vale o conteúdo", biblioteca().dados.registros.find((r) => r.id === id.Solta).descricao, "À mão.");
  recusa("a versão leve não volta como se fosse o registro", () => A({ acao: "salvar_homebrew", dados: biblioteca().dados.registros[0] }), "dados_invalidos");
}

/* =====================================================================
   O CUSTO
   ===================================================================== */

t.grupo("Quanto custa" + (COM_SERVICO ? " (com o serviço avançado)" : ""));
{
  restaurar(PRONTO);
  /* Uma conta grande, direto nas linhas: 600 criações pesadas da ana, 400
     públicas do beto (200 favoritas da ana), 60 pastas em três níveis. */
  const cab = (aba) => folha(aba).linhas[0], linha = (aba, o) => cab(aba).map((c) => o[c] === undefined ? "" : o[c]);
  const pesado = JSON.stringify({ tipo: "item", descricao: "Texto de regra. ".repeat(60), modelo: { versao: 1, sistema: "ordem", grupo: "item", subtipo: "arma", def: { dano: "2d6", efeitos: Array.from({ length: 30 }, (_, i) => ({ id: "e" + i, texto: "Efeito comprido de verdade. ".repeat(8) })) } } });
  const quando = "2026-01-10T10:00:00.000Z", pasta = (i) => "hb-grande" + String(i).padStart(3, "0") + "-0000-4000-8000-000000000000";
  for (let i = 0; i < 60; i++) folha("PASTAS").linhas.push(linha("PASTAS", { id: pasta(i), ownerId: A.id, nome: "Pasta " + i, criadoEm: quando, paiId: i < 10 ? "" : pasta(i < 30 ? i % 10 : 10 + i % 20) }));
  for (let i = 0; i < 1000; i++) {
    const h = { id: "grande-" + String(i).padStart(5, "0"), ownerId: i < 600 ? A.id : B.id, tipo: "item", nome: "Criação " + i, visibilidade: i < 600 ? "privado" : "publico", dadosJson: pesado, criadoEm: quando, atualizadoEm: quando, rev: 1 };
    folha("HOMEBREW").linhas.push(linha("HOMEBREW", globalThis.comResumo(Object.assign({}, h), JSON.parse(pesado))));
    if (i < 600) folha("PERSONAGENS_ORGANIZACAO").linhas.push(linha("PERSONAGENS_ORGANIZACAO", { personagemId: h.id, ownerId: A.id, sistema: "homebrew", pastaId: pasta(i % 60), atualizadoEm: quando }));
    else if (i < 800) folha("HOMEBREW_FAVORITOS").linhas.push(linha("HOMEBREW_FAVORITOS", { id: "fv-" + i, ownerId: A.id, homebrewId: h.id, pastaId: pasta(i % 60), criadoEm: quando }));
  }
  folha("HOMEBREW").maxLinhas = folha("PERSONAGENS_ORGANIZACAO").maxLinhas = 3000;
  const GRANDE = fotografar(), c = ambiente.contador;
  const medir = (f, limpar) => { if (limpar !== false) ambiente.cache.clear(); c.zerar(); const r = f(), x = c.instantaneo(); return Object.assign(x, { r, gravacoes: x.setValues + x.appendRow + x.deleteRow }); };
  biblioteca(); let m = medir(() => biblioteca(), false);
  t.igual("abrir 607 criações e 201 favoritos: a resposta tem todos", [m.r.dados.registros.length, m.r.dados.favoritos.length, m.r.dados.organizacao.pastas.length], [607, 201, 66]);
  const bytes = JSON.stringify(m.r).length, inteira = JSON.stringify(A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true })).length;
  /* A 21ª, sem o serviço, confere de quem é cada data de imagem: a coluna do
     id não cabe na mesma faixa sem trazer as imagens junto. */
  t.ok(`  em ${m.chamadasSheets} chamadas à planilha, sem gravar nada, e ${Math.round(bytes / 1024)} KB em vez de ${Math.round(inteira / 1024)} KB`, m.chamadasSheets <= (COM_SERVICO ? 8 : 21) && !m.gravacoes && bytes < inteira / 3, JSON.stringify(m.chamadasSheets));
  const pequena = (() => { restaurar(PRONTO); biblioteca(); return medir(() => biblioteca(), false); })();
  t.ok(`  o mesmo número de chamadas de uma biblioteca de sete (${pequena.chamadasSheets}): não cresce com a conta`, m.chamadasSheets <= pequena.chamadasSheets + 3, `${m.chamadasSheets} × ${pequena.chamadasSheets}`);
  restaurar(GRANDE);
  const cinquenta = Array.from({ length: 50 }, (_, i) => "c:grande-" + String(i).padStart(5, "0"));
  m = medir(() => organizar({ tipo: "mover", itens: cinquenta, para: pasta(5) }));
  t.ok(`mover cinquenta: ${m.gravacoes} gravações`, m.r.ok && m.gravacoes <= 8, JSON.stringify([m.r.erro, m.gravacoes]));
  restaurar(GRANDE); m = medir(() => organizar({ tipo: "mover", itens: ["p:" + pasta(0)], para: pasta(1) }));
  t.ok(`mover uma árvore de três níveis: ${m.gravacoes} gravação`, m.r.ok && m.gravacoes === 1, JSON.stringify([m.r.erro, m.gravacoes]));
  const inteiraAntes = JSON.stringify(biblioteca().dados.organizacao.vinculos);
  t.ok("  e nenhum vínculo de dentro muda", JSON.stringify(biblioteca().dados.organizacao.vinculos) === inteiraAntes);
  restaurar(GRANDE); organizar({ tipo: "mover", itens: cinquenta, para: pasta(59) });
  const p59 = A({ acao: "previa_excluir_homebrew", itens: ["p:" + pasta(59)] }).dados;
  m = medir(() => organizar({ tipo: "excluir", itens: ["p:" + pasta(59)], selo: p59.selo }));
  t.ok(`excluir uma pasta com ${p59.criacoes.length} criações e ${p59.favoritos.length} favoritos: ${m.gravacoes} gravações`, m.r.ok && m.gravacoes <= 14, JSON.stringify([m.r.erro, m.gravacoes]));
  t.igual("  e nada sobra na planilha", cru().sobras, 0);
  restaurar(GRANDE); m = medir(() => organizar({ tipo: "excluir_pasta", pastaId: pasta(0) }));
  t.ok(`excluir uma pasta mantendo o conteúdo: ${m.gravacoes} gravações`, m.r.ok && m.gravacoes <= 9, JSON.stringify([m.r.erro, m.gravacoes]));

  /* O conjunto máximo, numa operação só: cabe na anotação. */
  restaurar(GRANDE);
  const quinhentas = Array.from({ length: 500 }, (_, i) => "c:grande-" + String(i).padStart(5, "0"));
  m = medir(() => organizar({ tipo: "mover", itens: quinhentas, para: "" }));
  t.ok("quinhentas de uma vez cabem", m.r.ok && !pendente(), m.r.erro);
  restaurar(GRANDE);
  ambiente.matarEm({ escritas: true, vez: 3 }); organizar({ tipo: "mover", itens: quinhentas, para: "" }); ambiente.novaExecucao(); ambiente.removerGanchos();
  t.ok("  e, interrompidas, terminam na consulta seguinte", pendente() && Object.keys(biblioteca().dados.organizacao.vinculos).filter((k) => /^grande/.test(k)).length === 100 && !pendente());
  restaurar(GRANDE);
  const demais = Array.from({ length: 60 }, (_, i) => "p:" + pasta(i)), pr = A({ acao: "previa_excluir_homebrew", itens: demais }).dados;
  t.igual("excluir mais de quinhentas criações de uma vez: a prévia já diz que não cabe", [pr.criacoes.length, pr.limite], [600, 500]);
  recusa("  e o servidor recusa inteiro, antes de tocar em nada", () => organizar({ tipo: "excluir", itens: demais, selo: pr.selo }), "muitos_itens");
}

t.fim();
