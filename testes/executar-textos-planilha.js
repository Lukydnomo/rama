/* =====================================================================
   R.A.M.A. — testes: o texto que a pessoa escreveu é o texto que fica
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-textos-planilha.js
       deno run --allow-read testes/executar-textos-planilha.js --servico-avancado
       deno run --allow-read testes/executar-textos-planilha.js --backend=<pasta>

   A planilha lê o que recebe como se alguém o tivesse digitado: "0042"
   vira 42, "=Luz do Farol" vira fórmula. Aqui, pelo doPost e pelas linhas
   cruas: cada entrada de texto do sistema, criada e editada com cada um dos
   textos difíceis; cem regravações seguidas; as gravações de uma linha e de
   várias, com e sem o serviço avançado; uma coluna mudada sem mexer nas
   outras; cópias e importações; os números, os booleanos, as datas e o
   conteúdo serializado, que não mudam; uma coluna que a pessoa formatou à
   mão; textos de todo tipo, um atrás do outro, na mesma célula; e o que já
   estava convertido antes desta proteção, inclusive a fórmula que não diz
   qual foi o texto digitado.

   O que isto NÃO prova: como a planilha do Google lê cada texto. O
   simulador é pessimista de propósito (ver "A INTERPRETAÇÃO DO QUE SE
   ESCREVE"); testarPlanilha(), em Codigo.gs, confere na de verdade.
   Dados sintéticos.
   ===================================================================== */

import vm from "node:vm";
import { chamar, comoOSheetsGuarda, CelulaFormula, instalarAmbiente } from "./apps-script-simulado.js";
import { ambiente, t, A, B, id, op, criar, criarPasta, organizar, olhar, biblioteca, entrar, folha, linhasDe, restaurar, fotografar, mover, novaPasta, ch, PNG, PRONTO, COM_SERVICO, BACKEND, personagens } from "./biblioteca-cenario.js";

const G = globalThis, D = G.ABAS;
/* Os exemplos do pedido e mais o que a planilha confundiria, em qualquer
   idioma: número, data, hora, porcentagem, moeda, booleano, fórmula. */
const TEXTOS = ["0042", "=Luz do Farol", "+2 de Defesa", "-1 de Penalidade", "@FOR", "1d20 + @FOR", "1d20 + @EXP + @FOR", "001/2026", "01/02", "1E10", "'Relíquias", "=", "Espada — Edição 02",
  "''duas aspas", "'0042", "'=1+1", "'", "+", "-", "@", "=1+1", "=A1", "=HYPERLINK(\"https://exemplo.invalid\";\"x\")", "=IMPORTRANGE(\"x\";\"y\")", "-", "- item da lista", "+1", "-7", "007", "3.14", "1,5", "1.000", "50%", "R$ 10", "$5",
  "12:30", "Dez 1", "2 de janeiro", "Maio 2026", "jan-2", "2026-12-24", "2026-12-24T10:00:00.000Z", "1.2.3", "TRUE", "falso", "verdadeiro", "null", "0", "#ERROR!", "#NAME?", "{chave", "[x]", "~til", "|barra", "RB|x", "data:x",
  "Ficha 😀 acentuação ção", "linha\nquebrada", "\"aspas\"", "a=b", "1/2 elfo", "12345678901234567890", "1e5", "0x1F", "٤٢"];
const X = "\n";

/* O que o sistema grava, de verdade, nas colunas `somenteTexto`: aqui passa
   toda gravação desta suíte. `sintetico` fica de fora, que são os textos que
   só um teste põe lá. */
let sintetico = false;
const NAS_DO_SISTEMA = new Map();
{
  const proteger = G.protegerTextos;
  G.protegerTextos = (d, linha, coluna, valores, semFormato) => {
    if (!sintetico) valores.forEach((l) => d.colunas.forEach((c) => {
      const v = (d.somenteTexto || []).includes(c) ? l[(G.cabecalho(d).mapa[c] || 0) - coluna] : "";
      if (typeof v !== "string" || !v || G.TEXTO_INERTE.test(v)) return;
      const onde = d.nome + "." + c; if (!NAS_DO_SISTEMA.has(onde)) NAS_DO_SISTEMA.set(onde, new Set());
      NAS_DO_SISTEMA.get(onde).add(v);
    }));
    return proteger(d, linha, coluna, valores, semFormato);
  };
}

/* ---------- o que se confere em qualquer momento ---------- */

/* Toda célula de texto é texto; toda célula declarada como número ou
   booleano é o que diz ser; e nenhuma tem fórmula. */
function planilhaInteira() {
  const ruins = [];
  Object.keys(D).forEach((k) => {
    const f = folha(D[k].nome);
    if (!f || !f.linhas.length) return;
    const cab = f.linhas[0], numeros = D[k].numeros || [], logicos = D[k].logicos || [];
    f.linhas.slice(1).forEach((l, i) => cab.forEach((c, j) => {
      const v = l[j];
      if (v === undefined || v === "" || v === null) return;
      const certo = numeros.includes(c) ? typeof v === "number" : logicos.includes(c) ? typeof v === "boolean" : typeof v === "string";
      if (!certo) ruins.push(`${D[k].nome}.${c}${i + 2}: ${v instanceof CelulaFormula ? "fórmula " + v.texto : typeof v + " " + v}`);
    }));
  });
  return ruins;
}
/* O que a planilha guardou como outra coisa. `ativo` vai como texto e fica
   booleano desde sempre. */
const conversoes = () => ambiente.conversoes.filter((c) => c.coluna !== "ativo").map((c) => `${c.aba}.${c.coluna}: ${JSON.stringify(c.de)} → ${c.formula ? "fórmula" : typeof c.para === "string" ? "apóstrofo à vista" : typeof c.para}`);
const semConversao = (nome) => { const c = conversoes(), p = planilhaInteira(); t.ok(nome, !c.length && !p.length, `${c.length} conversões, ${p.length} células: ${c.concat(p).slice(0, 4).join(" ; ")}`); ambiente.conversoes.length = 0; };
const celula = (aba, chave, valor, coluna) => { const f = folha(aba), c = f.linhas[0], l = f.linhas.find((x) => x[c.indexOf(chave)] === valor); return l ? l[c.indexOf(coluna)] : undefined; };
/* Um grupo que para no meio é uma falha dele, e não do resto. */
const parte = (nome, fn) => { t.grupo(nome); try { fn(); } catch (e) { t.ok("o grupo vai até o fim", false, String(e && e.message || e).slice(0, 200)); } };
const certo = (r) => { if (!r.ok) throw new Error("recusou: " + r.erro + " " + (r.detalhe || "")); return r; };

t.grupo("O simulador converte o que não é protegido");
t.igual("um texto cru vira número, data, booleano ou fórmula", ["0042", "1E10", "001/2026", "TRUE", "=Luz do Farol", "+2 de Defesa", "@FOR"].map((x) => { const v = comoOSheetsGuarda(x); return v instanceof Date ? "data" : typeof v === "string" ? v : typeof v; }), ["number", "number", "data", "boolean", "#ERROR!", "#ERROR!", "#ERROR!"]);
t.igual("  e o que já era só texto fica", ["1d20 + @FOR", "=", "Espada — Edição 02"].map(comoOSheetsGuarda), ["1d20 + @FOR", "=", "Espada — Edição 02"]);

/* ---------- cada entrada de texto ---------- */

const mesa = certo(A({ acao: "criar_campanha", dados: { nome: "Mesa", sistema: "ordem" } })).dados.id;
certo(A({ acao: "salvar_participantes", campanhaId: mesa, membros: [{ userId: B.id, papel: "jogador" }] }));
const BASE = fotografar();
const ficha = (nome, mais) => Object.assign({ nome, tipoFicha: "universal", atributos: [{ nome: "Força", valor: 42 }], status: [] }, mais);
const porId = (lista, campo) => Object.fromEntries(lista.map((x) => [x.id, x[campo]]));
let nRef = 0;
/* A regra do nome de pasta, que é de antes: uma linha só. */
const umaLinha = (x) => x.replace(/\s+/g, " ");
const pc = (nome, descricao) => ({ acao: "salvar_pacote", opId: "op-pc-" + op(), dados: { nome, sistema: "ordem", descricao: descricao === undefined ? "x" : descricao, visibilidade: "publico" } });

/* { o que é, aba, chave, coluna, criar(texto) → id, editar(id, texto), ler() → { id: texto } } */
const ENTRADAS = [
  { nome: "nome de exibição", onde: ["USUARIOS", "id", "nome"], unico: () => A.id, editar: (i, x) => A({ acao: "salvar_perfil", dados: { nome: x } }), ler: () => ({ [A.id]: A({ acao: "ler_perfil" }).dados.nome }) },
  { nome: "nome do personagem", onde: ["PERSONAGENS", "id", "nome"], criar: (x) => A({ acao: "criar_personagem", dados: ficha(x) }), editar: (i, x) => A({ acao: "salvar_personagem", personagemId: i, dados: ficha(x) }), ler: () => porId(A({ acao: "listar_personagens" }).dados, "nome") },
  { nome: "classe do personagem", onde: ["PERSONAGENS", "id", "classe"], criar: (x) => A({ acao: "criar_personagem", dados: ficha("Fulano", { classe: x }) }), editar: (i, x) => A({ acao: "salvar_personagem", personagemId: i, dados: ficha("Fulano", { classe: x }) }), ler: () => porId(A({ acao: "listar_personagens" }).dados, "classe") },
  { nome: "nome da imagem da ficha", onde: ["PERSONAGENS_IMAGENS", "ref", "nome"], criar: (x) => { const ref = "ref-" + String(++nRef).padStart(6, "0"); return { ...A({ acao: "salvar_imagem_personagem", personagemId: personagens.iris, ref, tipo: "item", nome: x, imagem: PNG }), dados: { id: ref } }; },
    editar: (i, x) => A({ acao: "salvar_imagem_personagem", personagemId: personagens.iris, ref: i, tipo: "item", nome: x }), ler: () => Object.fromEntries(A({ acao: "listar_imagens_personagem", personagemId: personagens.iris }).dados.imagens.map((x) => [x.ref, x.nome])) },
  { nome: "pasta de Personagens", onde: ["PASTAS", "id", "nome"], porVez: 12, semRepetir: true, normal: umaLinha, criar: (x) => A({ acao: "criar_pasta", nome: x }), editar: (i, x) => A({ acao: "renomear_pasta", pastaId: i, nome: x }), ler: () => porId(A({ acao: "listar_personagens" }).pastas || A({ acao: "listar_personagens" }).organizacao.pastas, "nome") },
  { nome: "pasta da biblioteca", onde: ["PASTAS", "id", "nome"], porVez: 12, semRepetir: true, normal: umaLinha, criar: (x) => { const pid = novaPasta(); return { ...organizar({ tipo: "criar_pasta", pasta: { id: pid, nome: x }, para: "" }), dados: { id: pid } }; }, editar: (i, x) => organizar({ tipo: "renomear_pasta", pastaId: i, nome: x }, { viu: olhar() }), ler: () => porId(biblioteca().dados.organizacao.pastas, "nome") },
  { nome: "nome da criação", onde: ["HOMEBREW", "id", "nome"], criar: (x) => A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: x, sistema: "ordem", descricao: x } }), editar: (i, x) => A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { id: i, tipo: "item", nome: x, sistema: "ordem", descricao: x } }), ler: () => porId(biblioteca().dados.registros, "nome") },
  { nome: "nome do pacote", onde: ["PACOTES_HOMEBREW", "id", "nome"], porVez: 15, criar: (x) => A(Object.assign(pc(x), { conteudo: { adicionar: [id["Solta"]] } })), editar: (i, x) => A(Object.assign(pc(x), { pacoteId: i, rev: A({ acao: "ler_pacote", pacoteId: i }).rev })), ler: () => porId(A({ acao: "listar_pacotes", escopo: "meus" }).dados, "nome") },
  { nome: "descrição do pacote", onde: ["PACOTES_HOMEBREW", "id", "descricao"], porVez: 15, criar: (x) => A(Object.assign(pc("Pacote", x), { conteudo: { adicionar: [id["Solta"]] } })), editar: (i, x) => A(Object.assign(pc("Pacote", x), { pacoteId: i, rev: A({ acao: "ler_pacote", pacoteId: i }).rev })),
    ler: () => Object.fromEntries(A({ acao: "listar_pacotes", escopo: "meus" }).dados.map((p) => [p.id, A({ acao: "ler_pacote", pacoteId: p.id }).dados.descricao])) },
  { nome: "nome da campanha", onde: ["CAMPANHAS", "id", "nome"], criar: (x) => A({ acao: "criar_campanha", dados: { nome: x, sistema: "ordem", descricao: x } }), editar: (i, x) => A({ acao: "salvar_campanha", campanhaId: i, dados: { nome: x, descricao: x } }), ler: () => porId(A({ acao: "listar_campanhas" }).dados, "nome") },
  { nome: "título da nota do mestre", onde: ["CAMPANHA_NOTAS", "id", "titulo"], ...nota("titulo") },
  { nome: "pasta da nota do mestre", onde: ["CAMPANHA_NOTAS", "id", "pasta"], ...nota("pasta") },
  { nome: "conteúdo da nota do mestre", onde: ["CAMPANHA_NOTAS", "id", "conteudo"], ...nota("conteudo") },
  { nome: "nome do documento", onde: ["CAMPANHA_DOCUMENTOS", "id", "nome"], ...documento("nome") },
  { nome: "descrição do documento", onde: ["CAMPANHA_DOCUMENTOS", "id", "descricao"], ...documento("descricao") },
  { nome: "nome do combate", onde: ["CAMPANHA_COMBATES", "id", "nome"], criar: (x) => A({ acao: "salvar_combate", campanhaId: mesa, dados: { nome: x, participantes: [], estado: "preparando" } }), editar: (i, x) => A({ acao: "salvar_combate", campanhaId: mesa, dados: { id: i, nome: x, participantes: [], estado: "preparando" } }), ler: () => porId(A({ acao: "listar_combates", campanhaId: mesa }).dados, "nome") },
  { nome: "nome da rolagem", onde: ["CAMPANHA_ROLAGENS", "id", "nome"], criar: (x) => { const rid = "rolagem-" + op(); return { ...A({ acao: "registrar_rolagem", campanhaId: mesa, rolagemId: rid, tipo: "teste", nome: x, dados: { total: 7, texto: x } }), dados: { id: rid } }; }, ler: () => porId(A({ acao: "listar_rolagens", campanhaId: mesa, limite: 200 }).dados.rolagens, "nome") },
];
function nota(campo) {
  const d = (x, i) => Object.assign({ titulo: "Nota", pasta: "", conteudo: "" }, i ? { id: i } : {}, { [campo]: x });
  return { criar: (x) => A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: d(x) }), editar: (i, x) => A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: d(x, i) }), ler: () => porId(A({ acao: "listar_notas_mestre", campanhaId: mesa }).dados, campo) };
}
function documento(campo) {
  const d = (x, i) => Object.assign({ nome: "Doc", descricao: "" }, i ? { id: i } : {}, { [campo]: x });
  return { criar: (x) => A({ acao: "salvar_documento", campanhaId: mesa, dados: d(x) }), editar: (i, x) => A({ acao: "salvar_documento", campanhaId: mesa, dados: d(x, i) }), ler: () => porId(A({ acao: "listar_documentos", campanhaId: mesa }).dados, campo) };
}

t.grupo("Cada texto, em cada entrada: criado, editado, lido e na planilha");
ambiente.conversoes.length = 0;
for (const e of ENTRADAS) {
  const ruins = [], quantos = e.porVez || TEXTOS.length;
  for (let de = 0; de < TEXTOS.length; de += quantos) {
    restaurar(BASE);
    const lote = TEXTOS.slice(de, de + quantos), quer = {};
    const conferir = (quando) => { const lido = e.ler(); Object.keys(quer).forEach((i) => {
      if (lido[i] !== quer[i]) ruins.push(`${quando}, lido: ${JSON.stringify(quer[i])} → ${JSON.stringify(lido[i])}`);
      const crua = celula(e.onde[0], e.onde[1], i, e.onde[2]);
      if (crua !== quer[i]) ruins.push(`${quando}, na célula: ${JSON.stringify(quer[i])} → ${crua instanceof CelulaFormula ? "fórmula" : JSON.stringify(crua)}`);
    }); };
    const passou = (r, x) => { if (!r.ok) ruins.push(`${JSON.stringify(x)} recusado: ${r.erro}`); return r.ok; };
    const fica = e.normal || ((x) => x);
    if (e.criar) { lote.forEach((x) => { const r = e.criar(x); if (passou(r, x)) quer[r.dados.id] = fica(x); }); conferir("criado"); }
    if (e.editar) {
      if (e.unico) lote.forEach((x) => { if (passou(e.editar(e.unico(), x), x)) quer[e.unico()] = x; conferir("editado"); });
      else {
        /* Pastas não repetem nome: todas saem do caminho antes. */
        if (e.semRepetir) Object.keys(quer).forEach((i, k) => passou(e.editar(i, "livre " + k), "livre " + k));
        Object.keys(quer).forEach((i, k) => { const x = lote[(k + 1) % lote.length]; if (passou(e.editar(i, x), x)) quer[i] = fica(x); });
        conferir("editado");
      }
    }
  }
  t.ok(`${e.nome}: ${TEXTOS.length} textos`, !ruins.length, `${ruins.length} diferenças: ${ruins.slice(0, 3).join(" ; ")}`);
}
semConversao("nenhuma conversão em nenhuma coluna de nenhuma aba");

parte("O que a pessoa não digita na tela", () => {
  restaurar(BASE);
  G.criarUsuario("0042", "=Zero", "senha-de-teste");
  t.igual("conta criada pelo editor: login e nome", [celula("USUARIOS", "usuario", "0042", "usuario"), celula("USUARIOS", "usuario", "0042", "nome")], ["0042", "=Zero"]);
  const r = chamar(G, { acao: "login", usuario: "0042", senha: "senha-de-teste", agente: "=cmd|' /C calc'!A0" });
  t.ok("  que entra, com o navegador que se apresenta como fórmula", r.ok && r.agente.usuario === "0042" && celula("SESSOES", "userId", r.agente.id, "agente") === "=cmd|' /C calc'!A0");
  /* Ids que o navegador escolhe: um que é só número, um que é notação
     científica. */
  const A2 = (corpo) => chamar(G, Object.assign({ token: r.token }, corpo));
  ["12345678", "1234E567", "-1234567", "2026-12-24"].forEach((o) => certo(A2({ acao: "criar_pasta", nome: "Pasta " + o, operacaoId: o })));
  const antes = linhasDe("PASTAS").length;
  t.ok("  e um id de operação que parece número é reconhecido na repetição", ["12345678", "1234E567", "-1234567", "2026-12-24"].every((o) => A2({ acao: "criar_pasta", nome: "Pasta " + o, operacaoId: o }).ok) && linhasDe("PASTAS").length === antes, `${antes} → ${linhasDe("PASTAS").length}`);
  ambiente.propriedades.set("RAMA_ADMIN_LOGIN", "ana"); ambiente.propriedades.set("RAMA_ADMIN_SENHA", "palavra-passe-sintetica");
  G.configurarAdministrador();
  const chave = A({ acao: "admin_entrar", senha: "palavra-passe-sintetica" }).dados.chave;
  const adm = (corpo) => A(Object.assign({ adminChave: chave }, corpo));
  const fazer = (comando, args) => { const o = "op-adm-" + op(), p = adm({ acao: "admin_preparar", comando, args, operacaoId: o }); return p.ok ? adm({ acao: "admin_executar", comando, args: p.dados.args, operacaoId: o, confirmacao: p.dados.confirmacao }) : p; };
  const beto = celula("USUARIOS", "usuario", "beto", "id"), feitos = ["0042", "1E10", "01/02", "Dez 1"].map((x) => { const f = fazer("conta.nome", { conta: "beto", nome: x }); return f.ok && celula("USUARIOS", "id", beto, "nome") === x; });
  t.ok("nome trocado pelo console administrativo", feitos.every(Boolean), JSON.stringify(feitos));
  t.igual("  e a recusa do console para o que começa como fórmula continua", ["=x", "+x", "'x"].map((x) => { const f = fazer("conta.nome", { conta: "beto", nome: x }); return !f.ok && /não pode começar/.test(JSON.stringify(f)); }), [true, true, true]);
  t.ok("login trocado para um que a planilha leria como data", ["jan-2", "dez-24", "set-7"].every((x) => fazer("conta.login", { conta: beto, login: x }).ok && celula("USUARIOS", "id", beto, "usuario") === x), String(celula("USUARIOS", "id", beto, "usuario")));
  fazer("conta.nome", { conta: beto, nome: "Beto" });
  G.criarUsuario("007", "=Bond", "senha-de-teste");
  adm({ acao: "admin_consultar", comando: "conta.ver", args: { conta: "007" } });
  t.ok("a auditoria guarda texto, e nenhum alvo começa pelo que alguém digitou", linhasDe("ADMIN_AUDITORIA").length >= 9 && linhasDe("ADMIN_AUDITORIA").every((l) => /^(conta|ficha|código|console|senha|nomes)/.test(l.alvo)), linhasDe("ADMIN_AUDITORIA").map((l) => l.alvo).join(" | "));
});
semConversao("nenhuma conversão, e nada que não seja texto");

/* ---------- regravar ---------- */

t.grupo("Regravar o mesmo texto não acrescenta nem perde nada");
for (const x of ["'Relíquias", "=Luz do Farol", "0042"]) {
  restaurar(BASE);
  const n = certo(A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: { titulo: x, pasta: x, conteudo: x } })).dados.id;
  const h = certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: x, sistema: "ordem" } })).dados.id;
  const p = certo(A({ acao: "criar_personagem", dados: ficha(x) })).dados.id;
  const pasta = certo(A({ acao: "criar_pasta", nome: x })).dados.id;
  /* Sempre com o que a tela leu, como faz quem abre, salva e abre de novo. */
  for (let k = 0; k < 100; k++) {
    if (COM_SERVICO) ambiente.servicoAvancado[k % 2 ? "desligar" : "ligar"]();
    const lida = A({ acao: "listar_notas_mestre", campanhaId: mesa }).dados.find((y) => y.id === n);
    certo(A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: lida }));
    if (k % 5) continue;
    certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: Object.assign({}, A({ acao: "ler_homebrew", homebrewId: h }).dados) }));
    certo(A({ acao: "salvar_personagem", personagemId: p, dados: A({ acao: "ler_personagem", personagemId: p }).dados }));
    certo(A({ acao: "renomear_pasta", pastaId: pasta, nome: A({ acao: "listar_personagens" }).pastas ? A({ acao: "listar_personagens" }).pastas.find((y) => y.id === pasta).nome : x }));
    certo(A({ acao: "salvar_perfil", dados: { nome: k ? A({ acao: "ler_perfil" }).dados.nome : x } }));
  }
  if (COM_SERVICO) ambiente.servicoAvancado.ligar();
  const l = linhasDe("CAMPANHA_NOTAS").find((y) => y.id === n);
  t.igual(`${JSON.stringify(x)}, cem vezes`, [l.titulo, l.pasta, l.conteudo, celula("HOMEBREW", "id", h, "nome"), celula("PERSONAGENS", "id", p, "nome"), celula("PASTAS", "id", pasta, "nome"), celula("USUARIOS", "id", A.id, "nome")], Array(7).fill(x));
}
semConversao("e sem conversão no caminho");

/* ---------- as portas de gravação ---------- */

parte("Uma linha, várias, só algumas colunas: a mesma célula", () => {
  restaurar(BASE);
  const d = D.PASTAS, dentro = (fn) => { ambiente.novaExecucao(); G.reiniciarExecucao(); return G.comTrava(() => { fn(); return { ok: true }; }); };
  const agora = new Date().toISOString();
  const de = (caminho) => TEXTOS.map((x, i) => ({ id: `${caminho}-${i}`, ownerId: "dono-sintetico", nome: x, operacao: x, criadoEm: agora, atualizadoEm: agora, posicao: i, movimento: i + 1, movidoPor: x, paiId: "" }));
  const relidas = (c) => G.lerTudo(d).filter((r) => String(r.id).startsWith(c + "-"));
  const caminhos = {
    "inserir": () => dentro(() => de("inserir").forEach((r) => G.inserir(d, r))),
    "inserirLinhas": () => dentro(() => G.inserirLinhas(d, de("inserirLinhas"))),
    "ocuparLinhas": () => { dentro(() => G.inserirLinhas(d, de("sobra"))); dentro(() => G.esvaziarLinhas(d, relidas("sobra").map((r) => r._linha))); dentro(() => G.ocuparLinhas(d, de("ocuparLinhas"))); },
    "gravarRegistros": () => { dentro(() => G.inserirLinhas(d, de("velha"))); dentro(() => G.gravarRegistros(d, relidas("velha")[0]._linha, de("gravarRegistros"))); },
    "atualizarLinha": () => { dentro(() => G.inserirLinhas(d, de("atualizarLinha").map((r) => Object.assign(r, { nome: "a", operacao: "b", movidoPor: "c" })))); dentro(() => relidas("atualizarLinha").forEach((r, i) => G.atualizarLinha(d, r._linha, Object.assign(r, { nome: TEXTOS[i], operacao: TEXTOS[i], movidoPor: TEXTOS[i] })))); },
    "atualizarCampos": () => { dentro(() => G.inserirLinhas(d, de("atualizarCampos").map((r) => Object.assign(r, { nome: "a", operacao: "b", movidoPor: "c" })))); dentro(() => relidas("atualizarCampos").forEach((r, i) => G.atualizarCampos(d, Object.assign(r, { nome: TEXTOS[i], operacao: TEXTOS[i], movidoPor: TEXTOS[i] }), ["nome", "operacao", "movidoPor"]))); },
    "gravarCampos": () => { dentro(() => G.inserirLinhas(d, de("gravarCampos").map((r) => Object.assign(r, { nome: "a", operacao: "b", movidoPor: "c" })))); dentro(() => G.gravarCampos(d, relidas("gravarCampos").map((r, i) => Object.assign(r, { nome: TEXTOS[i], operacao: TEXTOS[i], movidoPor: TEXTOS[i] })), ["movidoPor", "nome", "operacao"])); },
  };
  const esperado = JSON.stringify(TEXTOS.map((x, i) => [x, x, i, i + 1, x]));
  Object.keys(caminhos).forEach((c) => {
    for (const ligado of COM_SERVICO ? [true, false] : [false]) {
      restaurar(BASE); if (COM_SERVICO) ambiente.servicoAvancado[ligado ? "ligar" : "desligar"]();
      caminhos[c]();
      const cruas = linhasDe("PASTAS").filter((r) => String(r.id).startsWith(c + "-")).map((r) => [r.nome, r.operacao, r.posicao, r.movimento, r.movidoPor]);
      /* E lidas de volta pelos dois caminhos de leitura. */
      const lidas = (COM_SERVICO ? [true, false] : [false]).map((l) => { if (COM_SERVICO) ambiente.servicoAvancado[l ? "ligar" : "desligar"](); G.reiniciarExecucao(); if (l) G.preCarregar([{ definicao: d }]); return relidas(c).map((r) => [r.nome, r.operacao, r.posicao, r.movimento, r.movidoPor]); });
      t.ok(`${c}${COM_SERVICO ? ligado ? " (serviço ligado)" : " (serviço desligado)" : ""}`, JSON.stringify(cruas) === esperado && lidas.every((l) => JSON.stringify(l) === esperado), JSON.stringify(cruas.filter((l, i) => JSON.stringify(l) !== JSON.stringify([TEXTOS[i], TEXTOS[i], i, i + 1, TEXTOS[i]])).slice(0, 2)));
    }
  });
  if (COM_SERVICO) ambiente.servicoAvancado.ligar();

  /* Mudar uma coluna de alguns registros reescreve as dos que ficam entre eles. */
  restaurar(BASE);
  dentro(() => G.inserirLinhas(d, de("meio")));
  dentro(() => { const r = relidas("meio"); G.gravarCampos(d, [r[0], r[r.length - 1]].map((x) => Object.assign(x, { nome: "novo", movidoPor: "novo" })), ["nome", "movidoPor"]); });
  const meio = linhasDe("PASTAS").filter((r) => String(r.id).startsWith("meio-"));
  t.igual("gravarCampos devolve às linhas do meio o que elas tinham", meio.slice(1, -1).map((r) => [r.nome, r.movidoPor]), TEXTOS.slice(1, -1).map((x) => [x, x]));
});
semConversao("nenhuma conversão por nenhuma das portas");

parte("Mudar uma coisa não mexe no texto das outras", () => {
  restaurar(BASE);
  /* O exemplo do pedido: a ficha "0042" na pasta "=Arquivo". */
  const p1 = certo(A({ acao: "criar_personagem", dados: ficha("0042", { classe: "1E10", origem: "=origem" }) })).dados.id, arquivo = certo(A({ acao: "criar_pasta", nome: "=Arquivo", operacaoId: "12345678" })).dados.id;
  const outra = certo(A({ acao: "criar_pasta", nome: "01/02" })).dados.id, vizinha = certo(A({ acao: "criar_pasta", nome: "+vizinha" })).dados.id, fica = certo(A({ acao: "criar_pasta", nome: "007" })).dados.id;
  const foto = () => JSON.stringify([linhasDe("PASTAS").filter((x) => x.id === arquivo || x.id === fica).map((x) => [x.nome, x.operacao]), linhasDe("PERSONAGENS").filter((x) => x.id === p1).map((x) => [x.nome, x.classe, x.origem])]);
  certo(A({ acao: "organizar_personagens", operacaoId: op(), pedido: { tipo: "mover", item: "c:" + p1, de: null, para: arquivo } }));
  const antes = foto();
  certo(A({ acao: "organizar_personagens", operacaoId: op(), pedido: { tipo: "mover", item: "c:" + p1, de: arquivo, para: arquivo } }));
  certo(A({ acao: "renomear_pasta", pastaId: outra, nome: "02/03" }));
  certo(A({ acao: "excluir_pasta", pastaId: vizinha }));
  certo(A({ acao: "organizar_personagens", operacaoId: op(), pedido: { tipo: "mover", item: "p:" + arquivo, de: null, para: null } }));
  t.igual("mover, renomear outra pasta e excluir a vizinha", foto(), antes);
  t.igual("  e tudo continua no lugar", [A({ acao: "listar_personagens" }).dados.find((x) => x.id === p1).pastaId === arquivo, celula("PASTAS", "id", outra, "nome"), celula("PASTAS", "id", vizinha, "nome")], [true, "02/03", undefined]);
  /* Outra coluna do mesmo registro. */
  certo(A({ acao: "salvar_perfil", dados: { nome: "=Ana" } }));
  certo(A({ acao: "salvar_perfil", dados: { preferencias: { tema: "escuro" } } }));
  const doc = certo(A({ acao: "salvar_documento", campanhaId: mesa, dados: { nome: "0042", descricao: "=x" } })).dados.id;
  certo(A({ acao: "salvar_imagem_documento", campanhaId: mesa, documentoId: doc, imagem: PNG }));
  const antesDaFicha = A({ acao: "ler_personagem", personagemId: p1 });
  certo(A({ acao: "vincular_personagem", campanhaId: mesa, personagemId: p1 }));
  t.igual("preferências, imagem do documento e vínculo de campanha", [celula("USUARIOS", "id", A.id, "nome"), celula("CAMPANHA_DOCUMENTOS", "id", doc, "nome"), celula("CAMPANHA_DOCUMENTOS", "id", doc, "descricao"), celula("PERSONAGENS", "id", p1, "nome"), celula("PERSONAGENS", "id", p1, "origem")], ["=Ana", "0042", "=x", "0042", "=origem"]);
  const agora = A({ acao: "ler_personagem", personagemId: p1 }).dados;
  t.ok("o atributo 42 continua número, e o nome \"0042\", texto", agora.nome === "0042" && agora.atributos[0].valor === 42 && antesDaFicha.dados.atributos[0].valor === 42);
});
semConversao("nenhuma conversão");

/* ---------- copiar, importar, procurar ---------- */

/* A retomada regrava o que a execução encerrada deixou: os nomes passam de
   novo pela planilha, vindos do registro da operação ou das próprias linhas. */
parte("Uma operação encerrada no meio, e retomada, com esses nomes", () => {
  restaurar(BASE);
  const pasta = (nome) => certo(A({ acao: "criar_pasta", nome })).dados.id, salvar = (nome, mais) => ({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: Object.assign({ tipo: "item", nome, sistema: "ordem", descricao: nome }, mais) });
  const arquivo = pasta("=Arquivo"), vizinha = pasta("01/02"), p1 = certo(A({ acao: "criar_personagem", dados: ficha("0042", { classe: "1E10", origem: "=origem" }) })).dados.id, p2 = certo(A({ acao: "criar_personagem", dados: ficha("=Luz do Farol") })).dados.id;
  const pedir = (pedido) => ({ acao: "organizar_personagens", operacaoId: op(), pedido });
  [p1, p2].forEach((x) => certo(A(pedir({ tipo: "mover", item: "c:" + x, de: null, para: vizinha }))));
  const hb = {}; ["=Arquivo", "1E10"].forEach((n) => { hb[n] = novaPasta(); certo(organizar({ tipo: "criar_pasta", pasta: { id: hb[n], nome: n }, para: "" })); });
  const cr = ["0042", "'Relíquias", "+2 de Defesa"].map((n) => certo(A(salvar(n))).dados.id);
  const levar = (itens, para) => ({ tipo: "mover", itens, para });
  certo(organizar(levar(cr.map((x) => "c:" + x), hb["=Arquivo"])));
  const PARTIDA = fotografar(), biblio = (pedido) => ({ acao: "organizar_homebrew", pedido, operacaoId: op() });
  const TEXTO = { PASTAS: ["nome"], PERSONAGENS: ["nome", "classe", "origem"], HOMEBREW: ["nome"], PACOTES_HOMEBREW: ["nome", "descricao"], PACOTES_HOMEBREW_ENTRADAS: ["nome"], USUARIOS: ["usuario", "nome"], CAMPANHAS: ["nome"], CAMPANHA_NOTAS: ["titulo", "pasta", "conteudo"] };
  const textos = () => JSON.stringify(Object.keys(TEXTO).map((a) => linhasDe(a).filter((l) => l.id).map((l) => TEXTO[a].map((c) => l[c])).map((l) => JSON.stringify(l)).sort()));
  const casos = [
    ["mover uma ficha de pasta", pedir({ tipo: "mover", item: "c:" + p1, de: vizinha, para: arquivo })],
    ["excluir a pasta com as fichas dentro", pedir({ tipo: "excluir_pasta", pastaId: vizinha })],
    ["renomear a pasta", { acao: "renomear_pasta", pastaId: arquivo, nome: "@FOR" }],
    ["salvar a ficha", { acao: "salvar_personagem", personagemId: p1, operacaoId: op(), dados: ficha("001/2026", { classe: "=Classe", origem: "-1" }) }],
    ["biblioteca: mover pasta e criações", biblio(levar(["p:" + hb["=Arquivo"], "c:" + id["Solta"]], hb["1E10"]))],
    ["biblioteca: renomear a pasta", biblio({ tipo: "renomear_pasta", pastaId: hb["1E10"], nome: "=1+1" })],
    ["biblioteca: excluir a pasta e manter o que há dentro", biblio({ tipo: "excluir_pasta", pastaId: hb["=Arquivo"] })],
    ["editar uma criação", Object.assign(salvar("007", { id: cr[0] }), { base: celula("HOMEBREW", "id", cr[0], "atualizadoEm") })],
    ["criar um pacote com as três", Object.assign(pc("1,5", "=descrição"), { conteudo: { adicionar: cr } })],
    ["criar uma campanha", { acao: "criar_campanha", operacaoId: op(), dados: { nome: "+1", sistema: "ordem" } }],
  ];
  casos.forEach(([nome, corpo]) => {
    const c = ambiente.contador, contar = () => c.setValues + c.appendRow + c.deleteRow + c.propriedadesSet + ambiente.flush.vezes, ruins = [];
    restaurar(PARTIDA); const inicio = textos(), a0 = contar(), r0 = A(corpo), n = contar() - a0, fim = textos();
    if (!r0.ok) ruins.push("sem interrupção: " + r0.erro);
    /* Criar uma campanha não tem id de operação: repetida, seria outra. */
    const repete = corpo.acao !== "criar_campanha";
    for (const perderBuffer of [false, true]) for (let k = 1; k <= n; k++) {
      const onde = `gravação ${k}${perderBuffer ? ", buffer perdido" : ""}: `;
      restaurar(PARTIDA); ambiente.matarEm({ escritas: true, vez: k, perderBuffer }); A(corpo);
      if (!ambiente.novaExecucao()) ruins.push(onde + "não morreu");
      ambiente.removerGanchos(); ambiente.cache.clear();
      const F = entrar("ana"); certo(F({ acao: "listar_personagens" })); certo(F({ acao: "biblioteca_homebrew" }));
      if (repete) F(corpo);
      const agora = textos();
      if (agora !== fim && (repete || agora !== inicio)) ruins.push(onde + agora.slice(0, 160));
    }
    t.ok(`${nome} (${2 * n} pontos)`, n > 1 && !ruins.length, ruins.slice(0, 2).join(" ; "));
  });
});
semConversao("nenhuma conversão, nem na retomada");

parte("Copiar, compartilhar, importar e procurar", () => {
  restaurar(BASE);
  const quais = ["=Luz do Farol", "0042", "'Relíquias", "1d20 + @EXP + @FOR"];
  const deLa = quais.map((x) => certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: x, sistema: "ordem", descricao: x, modelo: { versao: 1, sistema: "ordem", grupo: "item", subtipo: "arma", def: { dano: "1d6" } } } })).dados.id);
  const pac = certo(A(Object.assign(pc("001/2026", "=descrição"), { conteudo: { adicionar: deLa } }))).dados.id;
  const l = B({ acao: "ler_pacote", pacoteId: pac });
  t.igual("um pacote aberto por outra conta", [l.dados.nome, l.dados.descricao, l.dados.entradas.map((x) => x.nome).sort()], ["001/2026", "=descrição", quais.slice().sort()]);
  certo(B({ acao: "importar_pacote", pacoteId: pac, rev: l.rev, opId: "op-imp-" + op(), entradas: l.dados.entradas.map((x) => x.id) }));
  const dele = B({ acao: "listar_homebrew" }).dados.filter((x) => quais.includes(x.nome));
  t.igual("  importado: o nome e o conteúdo de cada criação", dele.map((x) => [x.nome, x.descricao]).sort(), quais.map((x) => [x, x]).sort());
  t.igual("  e na planilha, dos dois lados e no pacote", [linhasDe("HOMEBREW").filter((h) => quais.includes(h.nome)).length, linhasDe("PACOTES_HOMEBREW_ENTRADAS").filter((h) => quais.includes(h.nome)).length], [8, 4]);
  const p = certo(A({ acao: "criar_personagem", dados: ficha("0042", { classe: "=Classe", formula: "1d20 + @EXP + @FOR" }) })).dados.id;
  const copia = certo(A({ acao: "duplicar_personagem", personagemId: p })).dados.id, da = (i) => A({ acao: "ler_personagem", personagemId: i }).dados;
  t.ok("personagem duplicado: nome, classe e fórmula do sistema", String(da(copia).nome).startsWith("0042") && da(copia).classe === "=Classe" && da(copia).formula === "1d20 + @EXP + @FOR" && String(celula("PERSONAGENS", "id", copia, "nome")).startsWith("0042"), da(copia).nome);
  /* O que se exporta é o que ler_personagem devolve; o que se importa entra por criar_personagem. */
  const volta = certo(A({ acao: "criar_personagem", dados: JSON.parse(JSON.stringify(da(p))) })).dados.id;
  t.igual("personagem exportado e importado", [da(volta).nome, da(volta).classe, da(volta).formula], ["0042", "=Classe", "1d20 + @EXP + @FOR"]);
  certo(A({ acao: "salvar_compartilhamentos", personagemId: p, versao: A({ acao: "listar_compartilhamentos", personagemId: p }).dados.versao, acessos: [{ userId: B.id, papel: "leitor" }] }));
  const recebida = (B({ acao: "listar_compartilhados_comigo" }).dados || []).find((x) => x.id === p);
  t.ok("personagem compartilhado, visto por quem recebeu", !!recebida && recebida.nome === "0042" && recebida.classe === "=Classe", JSON.stringify(recebida || B({ acao: "listar_compartilhados_comigo" })).slice(0, 200));

  /* A ordem e a repetição de nomes seguem o texto que se vê. */
  ["10", "9", "=a", "1E1", "'z"].forEach((x) => certo(A({ acao: "criar_campanha", dados: { nome: x, sistema: "ordem" } })));
  const nomes = A({ acao: "listar_campanhas" }).dados.map((c) => c.nome);
  t.ok("as campanhas voltam como texto, na ordem do texto", nomes.every((x) => typeof x === "string") && JSON.stringify(nomes) === JSON.stringify(nomes.slice().sort((a, b) => a.localeCompare(b, "pt-BR"))), JSON.stringify(nomes));
  criarPasta("0042"); criarPasta("=mesmo nome");
  const igual = (x) => { const r = organizar({ tipo: "renomear_pasta", pastaId: id["0042/"], nome: x }); return r.ok ? "ok" : r.erro; };
  const normal = (() => { criarPasta("Comum"); criarPasta("Outra comum"); const r = organizar({ tipo: "renomear_pasta", pastaId: id["Comum/"], nome: "Outra comum" }); return r.ok ? "ok" : r.erro; })();
  t.igual("duas pastas com o mesmo nome são tratadas como as de nome comum", igual("=mesmo nome"), normal);
});
semConversao("nenhuma conversão");

/* ---------- o que não é texto ---------- */

parte("Números, booleanos, datas e conteúdo serializado continuam como eram", () => {
  restaurar(BASE);
  const tipos = {}, formas = {};
  const GRANDE = "data:image/gif;base64," + "A1b2".repeat(30000);
  const p = certo(A({ acao: "criar_personagem", dados: ficha("Com blocos", { anotacoes: "=x ".repeat(20000) + "😀".repeat(9000) }) })).dados.id;
  certo(A({ acao: "salvar_foto", personagemId: p, imagem: GRANDE }));
  certo(A({ acao: "salvar_capa_campanha", campanhaId: mesa, imagem: PNG, largura: 1200, altura: 400 }));
  t.ok("uma ficha em blocos e uma imagem em várias células voltam idênticas", A({ acao: "ler_personagem", personagemId: p }).dados.anotacoes === "=x ".repeat(20000) + "😀".repeat(9000) && A({ acao: "ler_foto", personagemId: p }).dados.imagem === GRANDE);
  Object.keys(D).forEach((k) => {
    const f = folha(D[k].nome), cab = f.linhas[0];
    f.linhas.slice(1).forEach((l) => cab.forEach((c, j) => { const v = l[j]; if (v === undefined || v === "") return; (tipos[k + "." + c] = tipos[k + "." + c] || new Set()).add(typeof v);
      if (/Json$|^conteudo$|^imagem|^avatar|Em$/.test(c) && typeof v === "string" && v.charAt(0) === "'") formas[k + "." + c] = v.slice(0, 20); }));
  });
  t.igual("cada coluna tem um tipo só", Object.keys(tipos).filter((c) => tipos[c].size > 1), []);
  t.igual("nenhum conteúdo serializado, imagem ou data ganhou apóstrofo", formas, {});
  const n = Object.keys(tipos).filter((c) => tipos[c].has("number")).sort(), declarados = [].concat(...Object.keys(D).map((k) => (D[k].numeros || []).map((c) => k + "." + c)));
  t.ok("as colunas com número são as declaradas como número", n.length > 12 && n.every((c) => declarados.includes(c)), n.filter((c) => !declarados.includes(c)).join());
  t.ok("a revisão da ficha é número na resposta", typeof A({ acao: "ler_personagem", personagemId: p }).rev === "number");
  const todas = [].concat(...Object.keys(D).map((k) => (D[k].numeros || []).concat(D[k].logicos || []).filter((c) => !D[k].colunas.includes(c)).map((c) => k + "." + c)));
  t.igual("e toda coluna declarada existe na aba dela", todas, []);
});

/* ---------- a coluna que alguém formatou à mão ---------- */

parte("Uma aba que alguém formatou como texto simples", () => {
  restaurar(BASE);
  ["PASTAS", "USUARIOS", "HOMEBREW"].forEach((a) => { const f = folha(a); f.getRange(1, 1, f.tamanhoDaGrade(), f.linhas[0].length).setNumberFormat("@"); });
  ambiente.conversoes.length = 0;
  const quais = ["0042", "=Luz do Farol", "+2 de Defesa", "'Relíquias", "@FOR"], pastas = quais.map((x) => certo(A({ acao: "criar_pasta", nome: x })).dados.id);
  for (let k = 0; k < 5; k++) pastas.forEach((i, j) => certo(A({ acao: "renomear_pasta", pastaId: i, nome: quais[j] })));
  quais.forEach((x) => certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: x, sistema: "ordem" } })));
  t.igual("os textos ficam como são, sem apóstrofo à vista", [pastas.map((i) => celula("PASTAS", "id", i, "nome")), linhasDe("HOMEBREW").filter((h) => quais.includes(h.nome)).length], [quais, quais.length]);
  semConversao("nenhuma conversão");
  ["PASTAS", "USUARIOS", "HOMEBREW"].forEach((a) => { const f = folha(a); f.formatos = {}; f.formatosDasCelulas = []; });
});

/* Uma planilha antiga tem colunas acrescentadas no fim, fora da ordem em que o
   código as declara: o tipo é o da coluna onde ela está. */
parte("Uma aba com as colunas em outra ordem", () => {
  restaurar(BASE);
  const f = folha("PASTAS"), cab = f.linhas[0].slice(), outra = cab.slice().reverse();
  f.linhas = f.linhas.map((l) => outra.map((c) => l[cab.indexOf(c)])); ambiente.cache.clear(); G.reiniciarExecucao();
  const quais = ["0042", "=Luz do Farol", "'Relíquias", "01/02"], pastas = quais.map((x) => certo(A({ acao: "criar_pasta", nome: x })).dados.id);
  t.igual("os textos ficam como são, ao criar", pastas.map((i) => celula("PASTAS", "id", i, "nome")), quais);
  const novos = ["+2 de Defesa", "007", "@FOR", "1E10"];
  pastas.forEach((i, j) => certo(A({ acao: "renomear_pasta", pastaId: i, nome: novos[j] })));
  t.igual("  e ao renomear", pastas.map((i) => celula("PASTAS", "id", i, "nome")), novos);
  semConversao("  e os números, como números");
});

parte("Um texto fora do esperado numa coluna de data", () => {
  restaurar(BASE); G.reiniciarExecucao();
  G.comTrava(() => { G.inserir(D.PASTAS, { id: "pasta-estranha", ownerId: A.id, nome: "x", operacao: "", criadoEm: "01/02", atualizadoEm: new Date().toISOString() }); return { ok: true }; });
  t.igual("também volta como foi", celula("PASTAS", "id", "pasta-estranha", "criadoEm"), "01/02");
  ambiente.conversoes.length = 0;
});

/* ---------- o que já estava lá ---------- */

parte("Dados de antes desta proteção", () => {
  restaurar(BASE);
  const f = folha("PASTAS"), c = f.linhas[0], u = folha("USUARIOS");
  const por = (nome, x) => { const pid = certo(A({ acao: "criar_pasta", nome })).dados.id; const l = f.linhas.find((y) => y[0] === pid); l[c.indexOf("nome")] = x; return pid; };
  const formula = (x, v) => new CelulaFormula(x, v), data = new Date(Date.UTC(2026, 1, 1));
  const velhas = { texto: por("a", "Relíquias"), apostrofo: por("b", "'Relíquias"), numero: por("c", 42), data: por("d", data), logico: por("e", true), formula: por("f", formula("=Luz do Farol", "#ERROR!")), soma: por("g", formula("=1+1", 2)), mais: por("h", formula("=+2 de Defesa", "#ERROR!")) };
  const cru = (q) => { const v = celula("PASTAS", "id", velhas[q], "nome"); return v instanceof CelulaFormula ? "fórmula " + v.texto : v instanceof Date ? "data " + v.getTime() : v; };
  const todas = () => Object.keys(velhas).map(cru), antes = JSON.stringify(todas());
  const escritas = ambiente.contador.setValues + ambiente.contador.appendRow;
  A({ acao: "listar_personagens" }); A({ acao: "resumo" }); biblioteca(); A({ acao: "listar_personagens" });
  t.ok("abrir e navegar não grava nada nem converte", JSON.stringify(todas()) === antes && ambiente.contador.setValues + ambiente.contador.appendRow === escritas);
  t.igual("um apóstrofo legítimo aparece e fica", (A({ acao: "listar_personagens" }).pastas || A({ acao: "listar_personagens" }).organizacao.pastas).filter((x) => x.id === velhas.apostrofo).map((x) => x.nome), ["'Relíquias"]);
  /* Outra coluna da mesma linha, pela gravação da linha inteira. */
  ambiente.novaExecucao(); G.reiniciarExecucao();
  G.comTrava(() => { Object.values(velhas).forEach((i) => { const r = G.acharPor(D.PASTAS, "id", i); r.posicao = 7; G.atualizarLinha(D.PASTAS, r._linha, r); }); return { ok: true }; });
  t.igual("mudar outra coluna: o íntegro e o convertido ficam; a fórmula vira o texto dela, inteiro", todas(), ["Relíquias", "'Relíquias", 42, "data " + data.getTime(), true, "=Luz do Farol", "=1+1", "=+2 de Defesa"]);
  t.ok("  e o lugar mudou em todas", Object.values(velhas).every((i) => celula("PASTAS", "id", i, "posicao") === 7));
  certo(A({ acao: "renomear_pasta", pastaId: velhas.numero, nome: "0042" }));
  t.igual("quem digita o nome de novo o tem de volta", cru("numero"), "0042");
  /* Um nome novo que parece erro de fórmula, por cima de uma: vale o novo. */
  const g = f.linhas.find((y) => y[0] === velhas.soma); g[c.indexOf("nome")] = formula("=Luz do Farol", "#ERROR!");
  certo(A({ acao: "renomear_pasta", pastaId: velhas.soma, nome: "#REF!" }));
  t.igual("  e um nome novo por cima de uma fórmula é o novo", cru("soma"), "#REF!");
  /* As linhas do meio de uma gravação de várias. */
  restaurar(BASE);
  const v2 = [por("a", "x"), por("b", formula("=Farol", "#NAME?")), por("c", 42), por("d", data), por("e", "y")];
  ambiente.novaExecucao(); G.reiniciarExecucao();
  G.comTrava(() => { const r = [v2[0], v2[4]].map((i) => G.acharPor(D.PASTAS, "id", i)); r.forEach((x) => { x.nome = "novo"; }); G.gravarCampos(D.PASTAS, r, ["nome"]); return { ok: true }; });
  t.igual("e as de outros registros, no meio de uma gravação, também", v2.map((i) => { const v = celula("PASTAS", "id", i, "nome"); return v instanceof Date ? v.getTime() : v instanceof CelulaFormula ? "fórmula" : v; }), ["novo", "=Farol", 42, data.getTime(), "novo"]);
  void u;
});

if (typeof G.contarTextosConvertidos === "function") {
  t.grupo("O diagnóstico e o conserto do que ficou de antes");
  restaurar(BASE);
  const f = folha("PASTAS"), c = f.linhas[0].indexOf("nome"), n = folha("CAMPANHA_NOTAS");
  const ids = ["=Segredo da Ana", "+2 de Defesa", "0042", "01/02", "TRUE", "Normal"].map((x) => certo(A({ acao: "criar_pasta", nome: x })).dados.id);
  const nt = certo(A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: { titulo: "T", conteudo: "x" } })).dados.id;
  /* Como a v10.0 as gravava: o texto cru. */
  ids.forEach((i, k) => { const l = f.linhas.findIndex((x) => x[0] === i) + 1; f.getRange(l, c + 1, 1, 1).setValues([[["=Segredo da Ana", "+2 de Defesa", "0042", "01/02", "TRUE", "Normal"][k]]]); });
  n.getRange(n.linhas.findIndex((x) => x[0] === nt) + 1, n.linhas[0].indexOf("conteudo") + 1, 1, 1).setValues([["=nota secreta"]]);
  const linhas = JSON.stringify(linhasDe("PASTAS")), escritas = ambiente.contador.setValues + ambiente.contador.setNumberFormat;
  ambiente.novaExecucao(); G.reiniciarExecucao();
  const r = G.contarTextosConvertidos();
  t.igual("conta por aba, coluna e tipo", r.itens.map((x) => [x.aba, x.coluna, x.formulas, x.numeros, x.datas, x.logicos]).filter((x) => /PASTAS|NOTAS/.test(x[0])).sort(), [["CAMPANHA_NOTAS", "conteudo", 1, 0, 0, 0], ["PASTAS", "nome", 2, 1, 1, 1]]);
  t.ok("sem gravar nada e sem mostrar conteúdo", JSON.stringify(linhasDe("PASTAS")) === linhas && ambiente.contador.setValues + ambiente.contador.setNumberFormat === escritas && !/Segredo|Defesa|secreta|0042/.test(JSON.stringify(r)));
  ambiente.matarEm({ escritas: true, metodo: "setValues", vez: 2 });
  ambiente.novaExecucao(); G.reiniciarExecucao();
  let parou = false; try { G.recuperarTextosDeFormulas(); } catch { parou = true; }
  parou = ambiente.novaExecucao() || parou; ambiente.removerGanchos(); G.reiniciarExecucao();
  const cons = G.recuperarTextosDeFormulas();
  const nomes = () => ids.map((i) => { const v = celula("PASTAS", "id", i, "nome"); return v instanceof Date ? "data" : v instanceof CelulaFormula ? "fórmula" : v; });
  t.ok("o conserto, encerrado no meio e rodado de novo, termina", parou && cons.recuperadas >= 1, JSON.stringify(cons));
  t.igual("  as fórmulas viram o texto delas, inteiro; o convertido fica como está", [nomes(), celula("CAMPANHA_NOTAS", "id", nt, "conteudo")], [["=Segredo da Ana", "=+2 de Defesa", 42, "data", true, "Normal"], "=nota secreta"]);
  G.reiniciarExecucao();
  t.igual("  e rodar mais uma vez não muda nada", [G.recuperarTextosDeFormulas().recuperadas, nomes()[0]], [0, "=Segredo da Ana"]);
  G.reiniciarExecucao();
  const relatorio = JSON.stringify(G.conferirInstalacao ? (() => { try { return G.conferirInstalacao(); } catch (e) { return String(e); } })() : "");
  t.ok("conferirInstalacao() avisa, com quantidades e sem conteúdo", /PASTAS\.nome \(3\)/.test(relatorio) && !/guarda como fórmula/.test(relatorio) && !/Segredo|secreta/.test(relatorio), relatorio.slice(0, 200));

  /* Uma leitura que falha não pode passar por "está tudo certo". */
  G.reiniciarExecucao(); ambiente.novaExecucao();
  ambiente.falharUmaVez({ aba: "CAMPANHA_NOTAS", metodo: "getFormulas" });
  const caiu = String(G.conferirInstalacao()); ambiente.removerGanchos();
  t.ok("  e uma aba que não pôde ser lida aparece como não conferida", /CAMPANHA_NOTAS não pôde ser conferida/.test(caiu), caiu.slice(0, 300));
  restaurar(BASE);
}

/* ---------- a mesma célula, vez após vez ---------- */

ambiente.conversoes.length = 0;

/* Um de cada categoria: o que muda o formato da célula e o que depende dele. */
const VARIADOS = ["0042", "+2 de Defesa", "01/02", "'Relíquias", "TRUE", "falso", "50%", "=1+1", "Normal", "1,5", "12:30", "Maio 2026", "@FOR", "-1", "{\"a\": 1}", "|barra", "''", "R$ 10", "=\"Luz\"", "duas\nlinhas"];
const TT = G.ABA_DE_TESTE;
/* Uma aba de teste nova, com o "@" que o setupRama() põe na coluna. */
const abaDeTeste = () => { ambiente.planilha.folhas = ambiente.planilha.folhas.filter((x) => x.nome !== TT.nome); G.reiniciarExecucao(); G.esquecerCabecalhos(); G.estruturarAba(TT, G.planilha()); return G.aba(TT); };
const noTeste = (fn) => { sintetico = true; try { return G.comTrava(() => { fn(); return { ok: true }; }); } finally { sintetico = false; } };
const POS = Object.fromEntries(TT.colunas.map((c, k) => [c, k + 1])), DE_TEXTO = ["nome", "marcado", "conteudo"];
const cruaDe = (linha, c) => { const v = (folha(TT.nome).linhas[linha - 1] || [])[POS[c] - 1]; return v instanceof CelulaFormula ? "fórmula " + v.texto : v instanceof Date ? "data" : v; };

parte("Vários textos, um atrás do outro, na mesma célula", () => {
  restaurar(BASE);
  const SEQ = ["0042", "+2 de Defesa", "0042", "01/02"];
  /* Em qualquer formato que a célula já tenha, inclusive o que uma versão
     anterior desta proteção deixou nela. */
  for (const formato of [null, "0.###############", "@", "General", "dd/MM/yyyy", "0.00%"]) {
    const f = abaDeTeste(), ficou = {};
    noTeste(() => DE_TEXTO.forEach((c) => {
      if (formato) f.getRange(2, POS[c], 1, 1).setNumberFormat(formato);
      ficou[c] = SEQ.map((x) => { G.gravarFaixa(TT, f, 2, POS[c], [[x]]); return G.lerFaixa(f, 2, POS[c], 1, 1)[0][0]; });
    }));
    t.igual(`a sequência do pedido, ${formato ? "numa célula em " + formato : "do jeito que o setupRama() deixa"}`, ficou, Object.fromEntries(DE_TEXTO.map((c) => [c, SEQ])));
  }
  /* Todo par: o segundo depois do primeiro. */
  const f = abaDeTeste(), ruins = [];
  noTeste(() => VARIADOS.forEach((a) => VARIADOS.forEach((b) => [a, b].forEach((x) => {
    G.gravarFaixa(TT, f, 2, POS.nome, [[x, 1, true, "2026-12-24T10:00:00.000Z", x, x]]);
    DE_TEXTO.forEach((c) => { if (cruaDe(2, c) !== x) ruins.push(`${c}: ${JSON.stringify(a)} e depois ${JSON.stringify(b)} → ${cruaDe(2, c)}`); });
    if (cruaDe(2, "ordem") !== 1 || cruaDe(2, "ligado") !== true) ruins.push("número ou booleano");
  }))));
  t.ok(`cada um dos ${VARIADOS.length} depois de cada outro, nas três colunas`, !ruins.length, ruins.slice(0, 4).join(" ; "));
  /* Cem trocas, relendo e regravando o que se leu. */
  const g = abaDeTeste(), tortos = [];
  noTeste(() => { for (let k = 0; k < 120; k++) {
    const x = VARIADOS[(k * 7) % VARIADOS.length];
    G.gravarFaixa(TT, g, 2, POS.nome, [[x, k, false, "", x, x]]);
    const lida = G.lerFaixa(g, 2, 1, 1, TT.colunas.length)[0];
    G.gravarFaixa(TT, g, 2, 1, [lida]);
    DE_TEXTO.forEach((c) => { if (cruaDe(2, c) !== x) tortos.push(`${k} ${c}: ${JSON.stringify(x)} → ${cruaDe(2, c)}`); });
  } });
  t.ok("cento e vinte trocas na mesma célula, cada uma lida e regravada: nada se acumula nem se perde", !tortos.length, tortos.slice(0, 4).join(" ; "));
});
semConversao("nenhuma conversão");

parte("Por cada porta, trocando o texto da célula", () => {
  restaurar(BASE);
  const n = VARIADOS.length, reg = (k, giro) => { const x = VARIADOS[(k + giro) % n]; return { id: "t" + k, nome: x, ordem: k, ligado: k % 2 === 0, criadoEm: "2026-12-24T10:00:00.000Z", marcado: x, conteudo: x }; };
  const todos = (giro) => VARIADOS.map((x, k) => reg(k, giro)), lidos = (giro) => G.lerTudo(TT).map((r, k) => Object.assign(r, reg(k, giro)));
  const PORTAS = {
    "gravarFaixa, célula a célula": (g) => VARIADOS.forEach((x, k) => DE_TEXTO.forEach((c) => G.gravarFaixa(TT, G.aba(TT), k + 2, POS[c], [[reg(k, g)[c]]]))),
    "atualizarLinha": (g) => lidos(g).forEach((r) => G.atualizarLinha(TT, r._linha, r)),
    "atualizarCampos": (g) => lidos(g).forEach((r) => G.atualizarCampos(TT, r, DE_TEXTO)),
    "gravarCampos, a tabela toda": (g) => G.gravarCampos(TT, lidos(g), DE_TEXTO),
    "gravarCampos, uma linha sim e outra não": (g) => { const r = lidos(g); G.gravarCampos(TT, r.filter((x, k) => k % 2 === 0), DE_TEXTO); G.gravarCampos(TT, lidos(g).filter((x, k) => k % 2), DE_TEXTO); },
    "gravarRegistros": (g) => G.gravarRegistros(TT, 2, todos(g)),
    "limparLinhas e a linha ocupada por outro": (g) => { G.limparLinhas(TT, 2, n); G.gravarRegistros(TT, 2, todos(g), true); },
    "deleteRow e a linha de baixo no lugar": (g) => { G.aba(TT).deleteRow(2); G.invalidar(TT); G.inserir(TT, reg(0, 0)); G.gravarRegistros(TT, 2, todos(g)); },
  };
  Object.keys(PORTAS).forEach((nome) => {
    abaDeTeste(); const ruins = [];
    noTeste(() => { G.inserirLinhas(TT, todos(0)); for (let g = 1; g < n; g += 3) {
      G.invalidar(TT); PORTAS[nome](g); G.invalidar(TT);
      G.lerTudo(TT).forEach((r, k) => { const q = reg(k, g); if (JSON.stringify(TT.colunas.map((c) => r[c])) !== JSON.stringify(TT.colunas.map((c) => q[c]))) ruins.push(JSON.stringify(q.nome) + " → " + JSON.stringify([r.nome, r.marcado, r.conteudo])); });
    } });
    t.ok(nome, !ruins.length, ruins.slice(0, 3).join(" ; "));
  });
  /* As abas de verdade que têm essas colunas, com textos que o sistema não
     escreve nelas. Estrutura real, conteúdo só deste teste. */
  restaurar(BASE);
  const erradas = [], quais = Object.keys(D).filter((k) => D[k].somenteTexto && !D[k].foraDaTrava);
  noTeste(() => quais.forEach((k) => {
    const d = D[k], chave = d.chave || d.registro, cols = d.somenteTexto.slice(0, 4), linha = G.inserirLinhas(d, [{ [chave]: "sintetico" }]);
    VARIADOS.forEach((x) => { const r = { [chave]: "sintetico", _linha: linha }; cols.forEach((c) => { r[c] = x; }); G.atualizarCampos(d, r, cols); cols.forEach((c) => { const v = celula(d.nome, chave, "sintetico", c); if (v !== x) erradas.push(`${k}.${c}: ${JSON.stringify(x)} → ${v}`); }); });
  }));
  t.ok(`as ${quais.length} abas do projeto com colunas de texto simples`, quais.length >= 10 && !erradas.length, erradas.slice(0, 4).join(" ; "));
  /* Linhas que uma exclusão deixou vagas, em abas que se reusam. */
  restaurar(BASE);
  const vagas = [];
  noTeste(() => [["PASTAS", "nome"], ["HOMEBREW", "nome"]].forEach(([k, c]) => { for (let g = 0; g < 6; g++) {
    const novos = VARIADOS.map((x, i) => ({ id: `vaga-${i}`, ownerId: "x", tipo: "item", nome: VARIADOS[(i + g * 3) % n], dadosJson: "{}" }));
    G.ocuparLinhas(D[k], novos); G.reiniciarExecucao();
    const ls = G.lerTudo(D[k]).filter((r) => String(r.id).startsWith("vaga-"));
    if (JSON.stringify(ls.map((r) => r[c]).sort()) !== JSON.stringify(novos.map((r) => r[c]).sort())) vagas.push(k + g);
    G.exec().presa = true; G.esvaziarLinhas(D[k], ls.map((r) => r._linha));
    /* A linha descansa antes de ser ocupada: aqui, o descanso já passou. */
    const f = folha(D[k].nome), h = f.linhas[0].indexOf("atualizadoEm"); ls.forEach((r) => { const l = f.linhas[r._linha - 1]; if (l && l[h]) l[h] = "2020-01-01T00:00:00.000Z"; }); G.invalidar(D[k]);
  } }));
  t.igual("linhas vagas, ocupadas seis vezes por textos de outro tipo", vagas, []);
});
semConversao("nenhuma conversão");

/* ---------- a expressão que não diz tudo ---------- */

t.grupo("O que se sabe de uma fórmula antiga, e o que não");
t.igual("a fórmula vira texto inteira, com o sinal", ["=Luz do Farol", "=+2 de Defesa", "=-Força", "=@FOR", "=1+1", "=\"Luz\""].map((x) => G.textoDaFormula(x)), ["=Luz do Farol", "=+2 de Defesa", "=-Força", "=@FOR", "=1+1", "=\"Luz\""]);
t.igual("o conteúdo do registro só decide entre os textos que dariam nela", [["=+2 de Defesa", "+2 de Defesa"], ["=+2 de Defesa", "=+2 de Defesa"], ["=+2 de Defesa", "Outro nome"], ["=Luz", "Luz"], ["=-Força", ""], ["=@FOR", 7]].map(([f, x]) => G.textoDaFormula(f, x)), ["+2 de Defesa", "=+2 de Defesa", "=+2 de Defesa", "=Luz", "=-Força", "=@FOR"]);
t.igual("ambíguas: o sinal, a célula, a função", ["=+2 de Defesa", "=-Força", "=@FOR", "= +1", "=A2", "=$B$14", "=PASTAS!C3", "=soma(1;2)", "=#REF!"].map((x) => G.textoDuvidoso(x)), Array(9).fill(true));
t.igual("  e as que só saem de um texto", ["=Luz do Farol", "=1+1", "=", "=\"Luz\"", "=Ficha2", "+2 de Defesa", "Luz", 42, ""].map((x) => G.textoDuvidoso(x)), Array(9).fill(false));

const semAnotar = () => { ambiente.propriedades.delete("RAMA_TEXTOS_CONFERIDOS"); G.reiniciarExecucao(); };
const naCelula = (aba, i, coluna, x) => { const f = folha(aba), l = f.linhas.find((y) => y[0] === i); l[f.linhas[0].indexOf(coluna)] = x; ambiente.cache.clear(); };
/* Como a v10.0 gravava: o texto cru, que a planilha interpreta. */
const digitado = (aba, i, coluna, x) => { const f = folha(aba); f.getRange(f.linhas.findIndex((y) => y[0] === i) + 1, f.linhas[0].indexOf(coluna) + 1, 1, 1).setValues([[x]]); ambiente.cache.clear(); };
const mostrar = (v) => v instanceof CelulaFormula ? "fórmula " + v.texto : v instanceof Date ? "data" : v;

parte("Recuperar: o que tem outra fonte, e o que não tem", () => {
  restaurar(BASE); semAnotar();
  const ORIGINAIS = ["=Luz do Farol", "+2 de Defesa", "=+2 de Defesa", "=-Força", "-Força", "=@FOR"];
  const pastas = ORIGINAIS.map((x, k) => certo(A({ acao: "criar_pasta", nome: "Pasta " + k })).dados.id);
  const criacoes = ORIGINAIS.map((x) => certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: x, sistema: "ordem" } })).dados.id);
  const fichas = ORIGINAIS.map((x) => certo(A({ acao: "criar_personagem", dados: ficha(x, { classe: x, origem: "Rua" }) })).dados.id);
  ORIGINAIS.forEach((x, k) => { digitado("PASTAS", pastas[k], "nome", x); digitado("HOMEBREW", criacoes[k], "nome", x); digitado("PERSONAGENS", fichas[k], "nome", x); digitado("PERSONAGENS", fichas[k], "classe", x); });
  /* Uma criação cujo conteúdo diz outra coisa: não é fonte desta célula. */
  const outra = certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: "Outro nome", sistema: "ordem" } })).dados.id;
  digitado("HOMEBREW", outra, "nome", "+7");
  digitado("HOMEBREW", outra, "nome", "+7 de Força");
  ambiente.novaExecucao(); G.reiniciarExecucao();
  const r = G.recuperarTextosDeFormulas(), nomes = (aba, ids, c) => ids.map((i) => mostrar(celula(aba, "id", i, c || "nome")));
  t.igual("sem outra fonte, a expressão fica inteira", nomes("PASTAS", pastas), ["=Luz do Farol", "=+2 de Defesa", "=+2 de Defesa", "=-Força", "=-Força", "=@FOR"]);
  t.igual("com o nome no conteúdo da criação, volta o que a pessoa digitou", nomes("HOMEBREW", criacoes), ORIGINAIS);
  t.igual("  no da ficha, também, no nome e na classe", [nomes("PERSONAGENS", fichas), nomes("PERSONAGENS", fichas, "classe")], [ORIGINAIS, ORIGINAIS]);
  t.igual("  e um conteúdo que diz outro nome não serve de fonte", nomes("HOMEBREW", [outra]), ["=+7 de Força"]);
  t.igual("a resposta conta o que recuperou, o que o conteúdo confirmou e o que é para conferir", [r.recuperadas, r.confirmadas, r.duvidosas, r.faltam], [25, 15, 6, []]);
  t.ok("  e diz a coluna e a linha, sem o conteúdo", /PASTAS\.nome, linhas \d+/.test(r.texto) && /HOMEBREW\.nome, linha \d+/.test(r.texto) && !/Defesa|Força|Farol|FOR/.test(r.texto.replace("Força de", "")), r.texto);
  /* Terminou: outra vez não muda nada. */
  const cruas = () => JSON.stringify([linhasDe("PASTAS"), linhasDe("HOMEBREW"), linhasDe("PERSONAGENS")]), antes = cruas(), escritas = ambiente.contador.setValues + ambiente.contador.setNumberFormat;
  G.reiniciarExecucao(); const r2 = G.recuperarTextosDeFormulas();
  t.ok("rodar de novo não grava nada, e a lista para conferir é a mesma", r2.recuperadas === 0 && r2.duvidosas === 6 && cruas() === antes && ambiente.contador.setValues + ambiente.contador.setNumberFormat === escritas, JSON.stringify(r2));
  G.reiniciarExecucao();
  const laudo = String(G.conferirInstalacao());
  t.ok("conferirInstalacao() lembra os que são para conferir, por coluna", /Textos para conferir com quem escreveu: PASTAS\.nome \(5\), HOMEBREW\.nome \(1\)/.test(laudo) && !/fórmula/.test(laudo), laudo.slice(0, 500));
});
ambiente.conversoes.length = 0;

parte("Encerrada em cada gravação, e rodada de novo", () => {
  restaurar(BASE); semAnotar();
  const ORIGINAIS = ["=Luz do Farol", "+2 de Defesa", "=-Força", "=1+1", "=\"Luz\""], pastas = ORIGINAIS.map((x, k) => certo(A({ acao: "criar_pasta", nome: "Pasta " + k })).dados.id);
  const h = certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: "+2 de Defesa", sistema: "ordem" } })).dados.id;
  ORIGINAIS.forEach((x, k) => digitado("PASTAS", pastas[k], "nome", x)); digitado("HOMEBREW", h, "nome", "+2 de Defesa");
  const PARTIDA = fotografar(), foto = () => JSON.stringify([pastas.map((i) => mostrar(celula("PASTAS", "id", i, "nome"))), mostrar(celula("HOMEBREW", "id", h, "nome"))]);
  const quer = JSON.stringify([["=Luz do Farol", "=+2 de Defesa", "=-Força", "=1+1", "=\"Luz\""], "+2 de Defesa"]);
  const ruins = []; let pontos = 0;
  for (let vez = 1; vez < 40; vez++) {
    restaurar(PARTIDA); G.reiniciarExecucao();
    ambiente.matarEm({ escritas: true, vez });
    let caiu = false; try { G.recuperarTextosDeFormulas(); } catch { caiu = true; }
    caiu = ambiente.novaExecucao() || caiu; ambiente.removerGanchos();
    if (!caiu) break;
    pontos++;
    if (ambiente.propriedades.get("RAMA_TEXTOS_CONFERIDOS") && /fórmula/.test(foto())) ruins.push(vez + ": anotou sem ter terminado");
    /* No meio, a linha de uma delas é regravada pelo site. */
    G.reiniciarExecucao(); G.comTrava(() => { const r = G.acharPor(D.PASTAS, "id", pastas[2]); r.posicao = vez; G.atualizarLinha(D.PASTAS, r._linha, r); return { ok: true }; });
    G.reiniciarExecucao(); const r = G.recuperarTextosDeFormulas();
    if (foto() !== quer || r.faltam.length) ruins.push(vez + ": " + foto());
  }
  t.ok("nos mesmos textos, sem perder, repetir nem reinterpretar", pontos >= 6 && !ruins.length, `${pontos} pontos; ${ruins.slice(0, 3).join(" ; ")}`);
  restaurar(PARTIDA); G.reiniciarExecucao(); ambiente.trava.negar = true; const r = G.recuperarTextosDeFormulas(); ambiente.trava.negar = false;
  t.ok("com a planilha ocupada, diz o que falta e não dá a planilha por conferida", r.recuperadas === 0 && r.faltam.length === 2 && !ambiente.propriedades.get("RAMA_TEXTOS_CONFERIDOS"), JSON.stringify(r.faltam));
  /* A outra fonte não respondeu: não é o mesmo que não existir. */
  restaurar(PARTIDA); G.reiniciarExecucao();
  if (COM_SERVICO) ambiente.servicoAvancado.desligar();
  const json = folha("HOMEBREW").linhas[0].indexOf("dadosJson") + 1; ambiente.falharUmaVez({ aba: "HOMEBREW", metodo: "getValues", filtro: (d) => d.coluna === json });
  let parou = ""; try { G.recuperarTextosDeFormulas(); } catch (e) { parou = String(e.message); }
  ambiente.removerGanchos(); if (COM_SERVICO) ambiente.servicoAvancado.ligar();
  t.ok("se o conteúdo não pôde ser lido, ela para antes de decidir", !!parou && /fórmula/.test(JSON.stringify(mostrar(celula("HOMEBREW", "id", h, "nome")))) && !ambiente.propriedades.get("RAMA_TEXTOS_CONFERIDOS"), parou);
});
ambiente.conversoes.length = 0;

parte("Mudar outra coluna de um registro que tem fórmula antiga", () => {
  const f = (x, v) => new CelulaFormula(x, v), CASOS = [["=+2 de Defesa", "#ERROR!"], ["=\"Luz\"", "Luz"], ["=A2", "id-de-outra-linha"], ["=\"\"", ""], ["=Farol", "#NAME?"], ["=1+1", 2]];
  /* Cada coluna em que alguém escreve, em cada aba, pelas portas que regravam. */
  const colunas = [].concat(...Object.keys(D).map((k) => D[k].colunas.filter((c) => G.ESCRITA_POR_ALGUEM.test(c) && !(D[k].somenteTexto || []).includes(c)).map((c) => [k, c])));
  const ruins = [], perguntas = {};
  for (const conferida of [false, true]) {
    restaurar(BASE); if (!conferida) semAnotar();
    sintetico = true;
    colunas.forEach(([k, c]) => {
      const d = D[k], chave = d.chave, outra = d.colunas.find((x) => x !== chave && x !== c && !(d.numeros || []).concat(d.logicos || []).includes(x)), casos = conferida ? CASOS.filter((x) => typeof x[1] === "number" || /^#/.test(x[1])) : CASOS;
      casos.forEach(([expressao, valor], n) => ["atualizarLinha", "atualizarCampos", "gravarCampos"].forEach((porta) => {
        G.reiniciarExecucao();
        G.comTrava(() => { G.inserirLinhas(d, ["a", "b", "c"].map((x) => ({ [chave]: `velha-${x}`, [c]: "x", [outra]: "antes" }))); return { ok: true }; });
        naCelula(d.nome, "velha-b", c, f(expressao, valor)); naCelula(d.nome, "velha-a", c, f(expressao, valor));
        G.reiniciarExecucao();
        G.comTrava(() => {
          const r = G.lerTudo(d).filter((x) => String(x[chave]).startsWith("velha-")); r.forEach((x) => { x[outra] = "depois"; });
          if (porta === "atualizarLinha") r.slice(0, 2).forEach((x) => G.atualizarLinha(d, x._linha, x));
          else if (porta === "atualizarCampos") r.slice(0, 2).forEach((x) => G.atualizarCampos(d, x, [c, outra]));
          else G.gravarCampos(d, [r[0], r[2]], [c, outra]);
          return { ok: true };
        });
        ["velha-a", "velha-b"].forEach((i) => { const v = mostrar(celula(d.nome, chave, i, c)); if (v !== expressao) ruins.push(`${conferida ? "conferida, " : ""}${k}.${c} ${porta}: ${expressao} → ${v}`); });
        const fo = folha(d.nome); fo.linhas = fo.linhas.filter((l) => !String(l[fo.linhas[0].indexOf(chave)]).startsWith("velha-"));
      }));
    });
    sintetico = false;
  }
  t.ok(`${colunas.length} colunas de texto, 3 portas, ${CASOS.length} expressões: nenhuma perde a expressão nem o sinal`, colunas.length >= 20 && !ruins.length, `${ruins.length}: ${ruins.slice(0, 4).join(" ; ")}`);
  /* A que mostra outro valor a cada leitura. */
  restaurar(BASE); semAnotar();
  const hora = certo(A({ acao: "criar_pasta", nome: "hora" })).dados.id; let n = 0;
  const viva = new CelulaFormula("=AGORA()", 0); Object.defineProperty(viva, "valor", { get: () => ++n }); naCelula("PASTAS", hora, "nome", viva);
  G.reiniciarExecucao(); G.comTrava(() => { const r = G.acharPor(D.PASTAS, "id", hora); r.posicao = 3; G.atualizarLinha(D.PASTAS, r._linha, r); return { ok: true }; });
  t.igual("a que mostra um número diferente a cada leitura, também não", mostrar(celula("PASTAS", "id", hora, "nome")), "=AGORA()");
  /* O nome está no conteúdo que vai na mesma gravação: nenhuma leitura a mais. */
  restaurar(BASE);
  const h = certo(A({ acao: "salvar_homebrew", operacaoId: op(), tentativa: 1, dados: { tipo: "item", nome: "+2 de Defesa", sistema: "ordem" } })).dados.id;
  digitado("HOMEBREW", h, "nome", "+2 de Defesa"); G.reiniciarExecucao();
  G.comTrava(() => { const r = G.acharPor(D.HOMEBREW, "id", h); r.visibilidade = "publico"; G.atualizarLinha(D.HOMEBREW, r._linha, r); return { ok: true }; });
  t.igual("e, com o nome no conteúdo da mesma linha, volta o que a pessoa digitou", [celula("HOMEBREW", "id", h, "nome"), celula("HOMEBREW", "id", h, "visibilidade")], ["+2 de Defesa", "publico"]);
  /* Um nome novo é um nome novo. */
  const p = certo(A({ acao: "criar_pasta", nome: "p" })).dados.id; semAnotar(); naCelula("PASTAS", p, "nome", f("=\"Luz\"", "Luz"));
  certo(A({ acao: "renomear_pasta", pastaId: p, nome: "Farol" }));
  t.igual("um nome novo por cima da fórmula é o novo", celula("PASTAS", "id", p, "nome"), "Farol");
});
ambiente.conversoes.length = 0;

parte("Quando se procura por fórmula antiga", () => {
  const perguntas = (fn) => { const antes = ambiente.contador.getFormulas; certo(fn()); return ambiente.contador.getFormulas - antes; };
  let vez = 0;
  const medir = () => {
    vez++;
    const p = certo(A({ acao: "criar_personagem", dados: ficha("Fulano") })).dados.id, s = certo(A({ acao: "criar_pasta", nome: "Uma " + vez })).dados.id;
    return { criar: perguntas(() => A({ acao: "criar_personagem", dados: ficha("Beltrano") })), pasta: perguntas(() => A({ acao: "criar_pasta", nome: "Duas " + vez })), salvar: perguntas(() => A({ acao: "salvar_personagem", personagemId: p, dados: ficha("Fulano") })), renomear: perguntas(() => A({ acao: "renomear_pasta", pastaId: s, nome: "Três " + vez })), foto: perguntas(() => A({ acao: "salvar_foto", personagemId: p, imagem: PNG })), ler: perguntas(() => A({ acao: "listar_personagens" })) };
  };
  restaurar(BASE);
  t.ok("uma instalação nova já nasce conferida", ambiente.propriedades.get("RAMA_TEXTOS_CONFERIDOS") === "planilha-simulada");
  t.igual("  e nenhuma gravação procura", medir(), { criar: 0, pasta: 0, salvar: 0, renomear: 0, foto: 0, ler: 0 });
  restaurar(BASE); semAnotar();
  t.igual("antes da recuperação, só quem regrava uma linha com texto de alguém, uma vez", medir(), { criar: 0, pasta: 0, salvar: 1, renomear: 1, foto: 0, ler: 0 });
  G.reiniciarExecucao(); t.ok("  e conferirInstalacao() diz que falta", /Falta rodar recuperarTextosDeFormulas\(\)/.test(String(G.conferirInstalacao())));
  G.reiniciarExecucao(); G.setupRama(); t.ok("o setupRama() de uma instalação que já existia não a dá por conferida", !ambiente.propriedades.get("RAMA_TEXTOS_CONFERIDOS"));
  G.reiniciarExecucao(); G.recuperarTextosDeFormulas();
  t.igual("depois dela, nenhuma", medir(), { criar: 0, pasta: 0, salvar: 0, renomear: 0, foto: 0, ler: 0 });
  G.reiniciarExecucao(); t.ok("  e o aviso some", !/Falta rodar recuperar/.test(String(G.conferirInstalacao())));
  ambiente.propriedades.set("RAMA_TEXTOS_CONFERIDOS", "outra-planilha"); G.reiniciarExecucao();
  t.ok("a anotação é da planilha: apontando para outra, ela não vale", !G.textosConferidos());
});

/* ---------- o teste para o Google ---------- */

if (typeof G.testarPlanilha === "function") {
  t.grupo("O teste para rodar numa planilha de teste, no Google de verdade");
  restaurar(BASE); sintetico = true;
  const abas = () => ambiente.planilha.getSheets().map((f) => f.getName()), antes = abas(), nome = ambiente.planilha.nome;
  const tudo = () => JSON.stringify(ambiente.planilha.getSheets().map((f) => [f.nome, f.linhas])), dados = tudo();
  const rodar = () => { G.reiniciarExecucao(); return String(G.testarPlanilha()); };
  const limpo = () => tudo() === dados && JSON.stringify(abas()) === JSON.stringify(antes);
  const falhou = (x) => (x.match(/^[1-7]\. ([^:,]+).*FALHA/gm) || []).map((l) => l[0]).join("");
  ambiente.planilha.nome = "RAMA"; G.reiniciarExecucao();
  let recusa = ""; try { G.testarPlanilha(); } catch (e) { recusa = String(e.message); }
  t.ok("não roda na planilha de verdade", /Nada foi feito/.test(recusa) && tudo() === dados, recusa);
  ambiente.planilha.nome = "Cópia de RAMA";
  const laudo = rodar();
  t.ok("na de teste, aprova", /RESULTADO: TUDO CERTO\.$/.test(laudo) && falhou(laudo) === "", laudo.slice(0, 900));
  t.ok("  diz por onde leu", COM_SERVICO ? /serviço avançado, [1-9]\d* vez/.test(laudo) : /serviço avançado, não está ligado/.test(laudo), laudo.slice(0, 500));
  t.ok("  e que textos a planilha guardou iguais", /"\+2 de Defesa" e "=\+2 de Defesa" ficaram =\+2 de Defesa/.test(laudo));
  t.ok("  sem mexer em nenhum dado, e sem deixar a aba", limpo());

  /* Ele acusa cada defeito no lugar dele. */
  const trocar = (o, fn) => { const guarda = {}; Object.keys(o).forEach((k) => { guarda[k] = G[k]; G[k] = o[k]; }); try { return fn(); } finally { Object.assign(G, guarda); } };
  const daNoveA = (v, tipo) => typeof v === "string" && !!v && !!tipo && tipo !== "livre" && (tipo === "simples" ? /^[=+@'-]/.test(v) : !(tipo === "data" && G.DATA_INERTE.test(v)) && !G.TEXTO_INERTE.test(v));
  const volta = trocar({ pedeApostrofo: daNoveA }, rodar);
  t.ok("com a regra de antes, reprova a proteção, e só ela", falhou(volta) === "1" && /NÃO ATUALIZE O SITE\. Falhou a proteção dos textos\./.test(volta) && /uma célula, um texto atrás do outro: o 3º, "0042" em marcado, voltou como número 42/.test(volta), volta.slice(0, 700));
  const sem = trocar({ pedeApostrofo: () => false }, rodar);
  t.ok("sem proteção nenhuma, também", /1/.test(falhou(sem)) && /virou fórmula/.test(sem), falhou(sem));
  t.ok("sem conferir de quem é a linha, reprova a linha certa, e só ela", falhou(trocar({ precisaConferir: () => false }, rodar)) === "2");
  const achar = G.textosConvertidos;
  t.ok("um diagnóstico que deixa passar um tipo reprova o diagnóstico", /5/.test(falhou(trocar({ textosConvertidos: (d) => achar(d).filter((x) => x.tipo !== "logicos") }, rodar))));
  t.ok("tirar o sinal ao recuperar reprova a recuperação, e só ela", falhou(trocar({ textoDaFormula: (f) => String(f).replace(/^=(?=[+@-])/, "") }, rodar)) === "6");
  t.ok("  sempre sem deixar a aba", limpo());

  /* Uma planilha que entende os textos crus de outro jeito. */
  const OUTRAS = {
    "+, - e @ ficam texto": (v) => /^[+@-]\D/.test(v) || v === "+2 de Defesa" ? v : undefined,
    "zero à esquerda, data e porcentagem ficam texto": (v) => /^(0042|01\/02|50%)$/.test(v) ? v : undefined,
    "em texto simples, nada vira fórmula": (v, simples) => simples ? v : undefined,
    "a expressão que não entende fica texto": (v) => /^=(Luz do|\+2|-F|@F)/.test(v) ? v : undefined,
    "o sinal de mais some da expressão": (v) => /^=?\+2 de/.test(v) ? new CelulaFormula("=2 de Defesa", "#ERROR!") : undefined,
  };
  Object.keys(OUTRAS).forEach((k) => {
    ambiente.interpretarComo(OUTRAS[k]); const x = rodar(); ambiente.interpretarComo(null);
    const difere = /o simulador supõe/.test(x) || /em texto simples, texto "=1\+1"/.test(x);
    if (k !== "o sinal de mais some da expressão") t.ok(`${k}: é diferença de leitura, e não defeito`, /TUDO CERTO/.test(x) && difere, x.slice(0, 900));
    else t.ok(`${k}: a proteção passa, e a ambiguidade que falta marcar aparece no diagnóstico`, falhou(x) === "5" && /mais de um texto, e não foi marcada/.test(x), falhou(x));
  });
  ambiente.falharUmaVez({ metodo: "setValues", vez: 1, filtro: (d) => d.nl === 1 && d.nc === 1 && d.coluna === 2 && d.linha >= G.TEXTOS_DE_TESTE.length + 2, mensagem: "texto recusado" });
  const recusou = rodar(); ambiente.removerGanchos();
  t.ok("uma gravação crua que a planilha recusa vira observação", /a planilha recusou \(texto recusado\)/.test(recusou) && /TUDO CERTO/.test(recusou), recusou.slice(0, 900));
  if (COM_SERVICO) { ambiente.servicoAvancado.falhar = 99; const x = rodar(); ambiente.servicoAvancado.falhar = 0; t.ok("ligado e sem responder, o registro diz que não vale para ele", /serviço avançado, nenhuma\. Está ligado e NÃO RESPONDEU [1-9]/.test(x), x.slice(0, 400)); }

  /* O que já estava na planilha, com um nome parecido, não é dele. */
  const minha = ambiente.planilha.insertSheet("RAMA_TESTE"), parecida = ambiente.planilha.insertSheet("RAMA_TESTE minhas contas");
  minha.linhas = [["coisa", "minha"], ["0042", 42]]; parecida.linhas = [["x"]];
  const comElas = tudo(), x = rodar();
  t.ok("uma aba RAMA_TESTE que já existia fica como estava, e é citada", tudo() === comElas && /não foi\(ram\) tocada\(s\): RAMA_TESTE, RAMA_TESTE minhas contas/.test(x) && /TUDO CERTO/.test(x), x.slice(-300));
  const pontos = []; let sobras = 0;
  for (const vez of [1, 2, 5, 40, 120, 200, 260]) {
    ambiente.matarEm({ escritas: true, vez }); G.reiniciarExecucao();
    let caiu = false; try { G.testarPlanilha(); } catch { caiu = true; } caiu = ambiente.novaExecucao() || caiu; ambiente.removerGanchos();
    const extras = ambiente.planilha.folhas.filter((f) => /^RAMA_TESTE [0-9a-f]{8}$/.test(f.nome)); sobras += extras.length;
    ambiente.planilha.folhas = ambiente.planilha.folhas.filter((f) => !extras.includes(f));
    pontos.push(caiu && extras.length <= 1 && tudo() === comElas);
  }
  t.ok("encerrado no meio, em sete pontos: nada do que existia muda ou sai", pontos.every(Boolean), JSON.stringify([pontos, sobras]));
  /* A execução morta não apaga nem a dela; a seguinte não mexe na sobra. */
  const sobra = ambiente.planilha.insertSheet("RAMA_TESTE 0a1b2c3d"); sobra.linhas = [["id"]];
  t.ok("a sobra de uma execução morta é citada, e não apagada por outra", /RAMA_TESTE 0a1b2c3d/.test(rodar()) && ambiente.planilha.folhas.includes(sobra));
  ambiente.planilha.folhas = ambiente.planilha.folhas.filter((f) => ![minha, parecida, sobra].includes(f));
  t.ok("no fim, a planilha é a mesma do começo", limpo());
  ambiente.planilha.nome = nome; G.reiniciarExecucao(); sintetico = false;

  /* O roteiro de docs/DATABASE.md: um projeto só com estes dois arquivos. */
  const mundo = vm.createContext({}), so = instalarAmbiente(mundo);
  for (const x of ["Dados", "Codigo"]) vm.runInContext(await Deno.readTextFile(new URL(x + ".gs", BACKEND)), mundo, { filename: x + ".gs" });
  so.planilha.nome = "RAMA teste"; so.planilha.insertSheet("Página1"); so.propriedades.set("RAMA_PLANILHA_ID", "planilha-simulada");
  if (COM_SERVICO) so.servicoAvancado.ligar();
  const isolado = String(vm.runInContext("testarPlanilha()", mundo));
  t.ok("num projeto só com Dados.gs e Codigo.gs, e uma planilha vazia, o roteiro funciona", /TUDO CERTO\.$/.test(isolado) && so.planilha.folhas.map((f) => f.nome).join() === "Página1", isolado.slice(0, 600));
  const conf = String(vm.runInContext("reiniciarExecucao(); conferirInstalacao()", mundo)), rec = vm.runInContext("reiniciarExecucao(); recuperarTextosDeFormulas().texto", mundo);
  t.ok("  e conferirInstalacao() e recuperarTextosDeFormulas(), que o roteiro também manda rodar ali", /PENDÊNCIAS/.test(conf) && /Não falta nenhum/.test(rec), conf.slice(0, 200) + rec);
}

/* ---------- a página da v10.0 ---------- */

parte("Pedidos da v10.0 no servidor de agora", () => {
  restaurar(BASE); ambiente.conversoes.length = 0;
  const h = certo(A({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "=Luz do Farol", sistema: "ordem", descricao: "0042" } })).dados.id;
  certo(A({ acao: "salvar_homebrew", dados: { id: h, tipo: "item", nome: "0042", sistema: "ordem", descricao: "=x" } }));
  const p = certo(A({ acao: "criar_personagem", dados: ficha("1E10") })).dados.id;
  certo(A({ acao: "salvar_personagem", personagemId: p, rev: 1, dados: ficha("+1") }));
  const s = certo(A({ acao: "criar_pasta", nome: "01/02" })).dados.id;
  certo(A({ acao: "mover_personagem", personagemId: p, pastaId: s }));
  const n = certo(A({ acao: "salvar_nota_mestre", campanhaId: mesa, dados: { titulo: "@FOR", conteudo: "-1" } })).dados.id;
  t.igual("sem os campos novos, a mesma garantia", [celula("HOMEBREW", "id", h, "nome"), celula("PERSONAGENS", "id", p, "nome"), celula("PASTAS", "id", s, "nome"), celula("CAMPANHA_NOTAS", "id", n, "titulo"), celula("CAMPANHA_NOTAS", "id", n, "conteudo")], ["0042", "+1", "01/02", "@FOR", "-1"]);
  semConversao("nenhuma conversão");
});

/* ---------- as colunas do sistema ---------- */

t.grupo("O que o sistema grava nas colunas de texto simples");
{
  const perigo = [], quais = [...NAS_DO_SISTEMA.keys()].filter((c) => !c.startsWith("ADMIN_AUDITORIA.")).sort();
  NAS_DO_SISTEMA.forEach((v, onde) => v.forEach((x) => { if (/^[=+@'-]/.test(x) || typeof comoOSheetsGuarda(x) !== "string") perigo.push(onde + ": " + JSON.stringify(x)); }));
  t.igual("nenhum fluxo real grava nelas um texto que a planilha leria de outro jeito", perigo, []);
  t.igual("  e, fora da auditoria, só uma lista de resumos vai com o apóstrofo", quais, quais.filter((c) => c === "ORGANIZACAO_CONTAS.antigas"));
}

/* ---------- ninguém passa por fora ---------- */

t.grupo("Toda gravação passa pela camada de dados");
{
  const fora = [];
  for await (const x of Deno.readDir(BACKEND)) {
    if (!x.name.endsWith(".gs") || x.name === "Dados.gs") continue;
    const texto = (await Deno.readTextFile(new URL(x.name, BACKEND))).split(X);
    texto.forEach((l, i) => { if (/\.(setValues?|appendRow|setFormulas?|setRichTextValues?|copyTo|append)\(|Values\.(update|append|batchUpdate)|batchUpdate\(/.test(l.replace(/\/\/.*$/, "")) && !/^\s*(\*|\/\*)/.test(l) && !/cache|Cache/.test(l)) fora.push(x.name + ":" + (i + 1) + " " + l.trim().slice(0, 60)); });
  }
  /* O terceiro imita, na aba temporária do teste da cópia, o que a v10.0 gravava. */
  t.igual("só o cabeçalho, no setupRama(), é gravado fora de Dados.gs", fora.map((x) => x.replace(/:\d+/, "")), ["Codigo.gs folha.appendRow(definicao.colunas);", "Codigo.gs folha.getRange(1, inicio, 1, faltando.length).setValues([fal", "Codigo.gs try { folha.getRange(linha, posicaoDeTeste(coluna), 1, 1).se"]);
  t.igual("nenhuma leitura em lote antes de a planilha receber o que esta execução gravou", ambiente.contador.loteSemFlush, 0);
}

t.fim();
