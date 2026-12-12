/* =====================================================================
   R.A.M.A. — testes: o console administrativo no navegador
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-admin.js

   A gramática dos comandos (js/admin/comandos.js): leitura da linha, aspas,
   validação, sugestões no ponto do cursor e a ajuda. E o que a página não
   pode fazer: guardar segredo, executar texto, mudar outra tela. Permissões,
   confirmação e operações no servidor estão em testes/admin-backend.js
   (executar-backend.js).
   ===================================================================== */

globalThis.window = globalThis;
const raiz = new URL("../", import.meta.url);
const ler = async (c) => (await Deno.readTextFile(new URL(c, raiz))).replace(/\r\n/g, "\n");
for (const c of ["js/config.js", "js/temas-dados.js", "js/admin/comandos.js"]) {
  try { (0, eval)(await ler(c)); } catch (e) { console.error("Falhou ao carregar " + c + ": " + e.message); Deno.exit(1); }
}
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const C = globalThis.RAMAAdminComandos;
const ler1 = (texto) => { const r = C.interpretar(texto); return r.ok ? [r.comando.id, r.args] : [r.erro.tipo, texto.slice(r.erro.inicio, r.erro.fim)]; };
/* O cursor fica onde está a barra vertical. */
const em = (texto) => { const i = texto.indexOf("|"); return C.analisar(texto.replace("|", ""), i); };
const valores = (a) => C.filtrar(a.opcoes, a.parcial).map((o) => o.valor);

t.grupo("Ajuda, sugestões e validação falam dos mesmos comandos");
{
  const ruins = [];
  C.COMANDOS.forEach((c) => {
    if (!C.CATEGORIAS.includes(c.categoria)) ruins.push(c.id + " sem categoria");
    if (!c.resumo || !c.exemplos.length) ruins.push(c.id + " sem explicação ou exemplo");
    c.exemplos.forEach((x) => { const r = C.interpretar(x); if (!r.ok || r.comando !== c) ruins.push(x + " → " + (r.ok ? r.comando.id : r.erro.mensagem)); });
    /* Cada palavra do comando é sugerida no lugar dela. */
    const p = c.nome.split(" ");
    p.forEach((w, i) => {
      const linha = "/" + p.slice(0, i).join(" ") + (i ? " " : "");
      if (!valores(C.analisar(linha, linha.length)).includes(w)) ruins.push(c.nome + ": não sugere " + w);
    });
    c.apelidos.forEach((x) => { if (C.porNome(x) !== c) ruins.push("apelido " + x); });
  });
  t.iguais("todo exemplo da ajuda é aceito e todo comando é sugerido", ruins, []);
  t.iguais("nenhum nome ou apelido repetido", C.COMANDOS.flatMap((c) => [c.nome, ...c.apelidos]).length, new Set(C.COMANDOS.flatMap((c) => [c.nome, ...c.apelidos])).size);
  const servidor = await ler("backend/Admin.gs");
  const pagina = await ler("js/admin/console.js");
  const semDono = C.COMANDOS.filter((c) => !(c.tipo === "local" ? pagina : servidor).match(new RegExp("['\"]" + c.id.replace(/\./g, "\\.") + "['\"]: ")));
  t.iguais("todo comando tem quem o execute", semDono.map((c) => c.id), []);
  t.ok("alteração diz o impacto", C.COMANDOS.filter((c) => c.tipo === "altera").every((c) => c.impacto || c.resumo));
}

t.grupo("Ler a linha");
t.iguais("com e sem barra", [ler1("/conta ver ana"), ler1("conta ver ana")], [["conta.ver", { conta: "ana" }], ["conta.ver", { conta: "ana" }]]);
t.iguais("aspas guardam os espaços", ler1('/conta criar ana.souza "Ana Souza"'), ["conta.criar", { login: "ana.souza", nome: "Ana Souza" }]);
t.iguais("o último texto livre dispensa as aspas", ler1("/conta criar ana.souza Ana Souza"), ["conta.criar", { login: "ana.souza", nome: "Ana Souza" }]);
t.iguais("aspa dentro das aspas", ler1(String.raw`/ficha procurar "Lia \"Fio\" Prado"`), ["ficha.procurar", { texto: 'Lia "Fio" Prado' }]);
t.iguais("o que se põe entre aspas volta igual", ['Lia Prado', 'a"b c', "simples", String.raw`c\d e`].map((x) => C.separar(C.comAspas(x))[0].texto), ['Lia Prado', 'a"b c', "simples", String.raw`c\d e`]);
t.iguais("acento e maiúscula no nome do comando", ler1("/Código Listar ativos"), ["codigo.listar", { situacao: "ativos" }]);
t.iguais("falta argumento", ler1("/conta bloquear")[0], "incompleto");
t.iguais("aspas abertas", ler1('/conta ver "Ana')[0], "incompleto");
t.iguais("o trecho inválido é apontado", [ler1("/conta apagar ana"), ler1("/skin acesso elemento-sangue secreto"), ler1("/nada")], [["invalido", "apagar"], ["invalido", "secreto"], ["invalido", "nada"]]);
t.iguais("sobra é recusada", ler1("/conta ver ana souza")[0], "invalido");
t.iguais("texto de planilha não vira fórmula", ler1('/codigo observacao 3fa8c2d1 "=1+1"')[0], "invalido");
t.iguais("login que a planilha leria como número", ler1('/conta criar 12345 "Ana"')[0], "invalido");
t.iguais("código completo no lugar do identificador", ler1("/codigo desativar RESGATE-SECRETO")[0], "invalido");
t.iguais("comandos de objeto do JavaScript não existem", ["constructor", "__proto__", "toString"].map((x) => [C.porId(x), ler1("/" + x)[0]]), [[null, "invalido"], [null, "invalido"], [null, "invalido"]]);

t.grupo("Sugestões no ponto do cursor");
t.iguais("começo do comando", valores(em("/con|")).includes("conta"), true);
t.ok("as ações do grupo", ["listar", "bloquear", "criar"].every((x) => valores(em("/conta |")).includes(x)));
{
  const a = em("/skin acesso ele| publico");
  t.iguais("no meio da linha, só o trecho do cursor", [a.arg.id, a.parcial, a.inicio, a.fim], ["skin", "ele", 13, 16]);
  t.ok("sugere só o que combina", valores(a).length > 0 && valores(a).every((v) => /ele/.test(v)));
  t.iguais("o argumento seguinte tem as opções dele", valores(em("/skin acesso elemento-sangue |")), ["publico", "privado", "padrao"]);
}
{
  const a = em("/codigo criar gerado elemento-sangue,elemento-m|");
  t.iguais("depois da vírgula, a próxima skin", [a.parcial, valores(a)], ["elemento-m", ["elemento-morte"]]);
}
t.iguais("contas, fichas e códigos vêm do servidor", ["/conta ver |", "/ficha diagnosticar l|", "/codigo ver |", "/operacao ver |"].map((x) => em(x).remoto), ["conta", "ficha", "codigo", "operacao"]);
t.iguais("nome com espaço, entre aspas", (({ remoto, parcial }) => [remoto, parcial])(em('/ficha diagnosticar "Lia Pr|"')), ["ficha", "Lia Pr"]);
t.iguais("a ajuda sugere os comandos", valores(em("/help conta bl|"))[0], "conta bloquear");
t.ok("obrigatório e opcional se distinguem", /<conta>/.test(C.sintaxe(C.porId("conta.ver"))) && /\[.*\]/.test(C.sintaxe(C.porId("conta.listar"))));

t.grupo("Segredos nunca são argumentos");
t.ok("nenhum argumento é senha ou código completo", C.COMANDOS.every((c) => c.args.every((a) => a.tipo !== "senha" && !/senha/.test(a.id))));
t.iguais("quem pede segredo", C.COMANDOS.filter((c) => c.segredos.length).map((c) => c.id).sort(), ["codigo.criar", "conta.criar", "conta.senha", "painel.senha"]);
t.ok("o código gerado não é pedido à pessoa", C.segredosDe(C.porId("codigo.criar"), { origem: "gerado" })[0].gerado && !C.segredosDe(C.porId("codigo.criar"), { origem: "escolhido" })[0].gerado);

t.grupo("A página");
{
  const js = await ler("js/admin/console.js");
  const semComentarios = js.replace(/\/\*[\s\S]*?\*\//g, "");
  t.ok("nada vai ao armazenamento do navegador", !/localStorage|sessionStorage|indexedDB|document\.cookie/.test(semComentarios));
  t.ok("nada executa texto nem escreve HTML", !/\beval\b|new Function|innerHTML|insertAdjacentHTML|document\.write/.test(semComentarios));
  t.ok("sem perguntas periódicas ao servidor", !/setInterval/.test(semComentarios));

  const css = (await ler("css/admin.css")).replace(/\/\*[\s\S]*?\*\//g, "");
  const soltos = [...css.matchAll(/(^|[{}])\s*([^{}@]+)\{/g)].flatMap((m) => m[2].split(",")).map((s) => s.trim()).filter((s) => s && !/^(body\.pagina-console|\.console-adm)/.test(s));
  t.iguais("todo seletor fica dentro do console", soltos, []);

  const html = await ler("admin/index.html");
  const faltam = [];
  for (const m of html.matchAll(/(?:src|href)="\.\.\/([^"]+)"/g)) { try { await Deno.stat(new URL(m[1], raiz)); } catch { faltam.push(m[1]); } }
  t.iguais("os arquivos da página existem", faltam, []);
  const outras = [];
  async function procurar(pasta) {
    for await (const e of Deno.readDir(new URL(pasta, raiz))) {
      if (e.isDirectory && !/^(\.|node_modules|assets|backend|docs|testes|js|css|admin$)/.test(e.name)) await procurar(pasta + e.name + "/");
      else if (e.isFile && e.name.endsWith(".html") && /css\/admin\.css|js\/admin\//.test(await ler(pasta + e.name))) outras.push(pasta + e.name);
    }
  }
  await procurar("./");
  t.iguais("nenhuma outra página carrega o console", outras, []);
}

console.log(`\n${falharam ? VERMELHO : VERDE}${passaram} passaram, ${falharam} falharam${FIM}`);
if (falharam) Deno.exit(1);
