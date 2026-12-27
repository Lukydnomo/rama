/* =====================================================================
   R.A.M.A. — testes: a página Sobre e os créditos
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-sobre.js

   Os dados de js/creditos.js (equipe, ferramentas, referências), o que
   some quando não existe, os três acessos à página e a lista de sistemas
   vinda do registro. O desenho é conferido no navegador.
   ===================================================================== */

globalThis.window = globalThis;
const ler = (c) => Deno.readTextFile(new URL("../" + c, import.meta.url));
for (const c of ["js/sistemas.js", "js/creditos.js"]) (0, eval)(await ler(c));
const VERDE = "\x1b[32m", VERMELHO = "\x1b[31m", CINZA = "\x1b[90m", FORTE = "\x1b[1m", FIM = "\x1b[0m";
let passaram = 0, falharam = 0;
const t = {
  grupo(x) { console.log(`\n${FORTE}${x}${FIM}`); },
  ok(n, c, d) { if (c) { passaram++; console.log(`  ${VERDE}ok${FIM}   ${n}`); } else { falharam++; console.log(`  ${VERMELHO}FALHOU${FIM} ${n}${d ? `  ${CINZA}${d}${FIM}` : ""}`); } },
  iguais(n, a, b) { const x = JSON.stringify(a), y = JSON.stringify(b); t.ok(n, x === y, `obtido ${x}, esperado ${y}`); },
};
const { RAMACreditos: C, RAMASistemas: S } = globalThis;

t.grupo("A equipe");
{
  const e = C.equipe();
  t.iguais("os quatro integrantes, uma vez cada, na ordem", e.map((p) => p.nome).slice(0, 4), ["Lukydnomo", "boloesquizo", "Idro", "Miyuki"]);
  t.ok("ids, nomes e números não se repetem", ["id", "nome", "ordem"].every((k) => new Set(e.map((p) => p[k])).size === e.length));
  t.iguais("todas as funções de quem criou", e.slice(0, 2).map((p) => p.funcoes), [
    ["Idealização", "Propriedade do projeto", "Desenvolvimento", "Direção", "Design"], ["Cocriação", "Ilustração", "Design", "Beta tester"]]);
  t.ok("Idro testa no mobile, na etiqueta e no texto", e[2].id === "idro" && e[2].funcoes.join() === "Beta tester no mobile" && /no celular/.test(e[2].descricao));
  t.ok("toda pessoa tem função e descrição", e.every((p) => p.funcoes.length && p.descricao));
  const faltam = [];
  for (const p of e) if (p.imagem) { try { await Deno.stat(new URL("../" + p.imagem.caminho, import.meta.url)); } catch { faltam.push(p.imagem.caminho); } }
  t.iguais("toda imagem cadastrada existe em assets/equipe/", faltam, []);
}

t.grupo("O que falta não aparece; o que vem errado é ignorado");
{
  const vazia = C.pessoa({ id: "x", ordem: 9, nome: "Teste" });
  t.iguais("sem nada opcional", [vazia.imagem, vazia.mensagem, vazia.links, vazia.funcoes], [null, "", [], []]);
  const cheia = C.pessoa({ id: "x", ordem: 9, nome: "Teste", imagem: { arquivo: "teste.webp", alt: "Alt", pixel: true }, mensagem: " Oi \n", links: [{ rotulo: "Um", url: "https://exemplo.invalid/a" }] });
  t.iguais("imagem, recado e link", [cheia.imagem, cheia.mensagem, cheia.links.length], [{ caminho: "assets/equipe/teste.webp", alt: "Alt", pixel: true }, "Oi", 1]);
  t.ok("imagem só da pasta da equipe", ["../x.webp", "https://a/b.webp", "a/b.webp", "x.svg", "x"].every((a) => C.pessoa({ imagem: { arquivo: a } }).imagem === null));
  t.iguais("link só https e com rótulo", C.pessoa({ links: [{ rotulo: "a", url: "javascript:alert(1)" }, { rotulo: "b", url: "http://x.invalid" }, { url: "https://x.invalid" }, null] }).links, []);
}

t.grupo("Inteligência artificial");
{
  t.iguais("Claude e ChatGPT, com empresa e função", C.FERRAMENTAS.map((f) => [f.nome, f.empresa, !!f.funcao, !!f.descricao]), [["Claude", "Anthropic", true, true], ["ChatGPT", "OpenAI", true, true]]);
  t.ok("sem número de versão de modelo", !/\d/.test(JSON.stringify(C.FERRAMENTAS)));
  t.ok("ferramenta não é pessoa da equipe", !C.equipe().some((p) => /claude|chatgpt/i.test(p.nome)));
}

t.grupo("Sistemas de referência");
const pagina = await ler("js/paginas/sobre.js");
{
  const ids = S.lista().map((s) => s.id);
  t.ok("a página lê a lista do registro, sem cópia", /RAMASistemas\.lista\(\)/.test(pagina) && !/Tormenta20|Oblívio|Goblins/.test(pagina));
  t.iguais("nenhuma referência a sistema que não existe", Object.keys(C.REFERENCIAS).filter((id) => !ids.includes(id)), []);
  t.iguais("ferramenta própria: só a Universal", ids.filter((id) => C.referencia(id).proprio), ["universal"]);
  t.iguais("sistema sem referência cadastrada não ganha nada inventado", C.referencia("sistema-novo"), { proprio: false, publicacao: "", edicao: "", criacao: [], autores: [], arte: [], links: [] });
  const outros = ids.filter((id) => !C.referencia(id).proprio);
  t.iguais("todo sistema de terceiros tem autoria, publicação e página oficial", outros.filter((id) => { const r = C.referencia(id); return !(r.autores.length && r.publicacao && r.links.length); }), []);
  t.iguais("nenhum link perdido na validação", outros.filter((id) => C.referencia(id).links.length !== C.REFERENCIAS[id].links.length), []);
}

t.grupo("Os caminhos até a página, e o que ela não faz");
{
  const app = await ler("js/app.js"), home = await ler("js/paginas/home.js"), html = await ler("sobre/index.html");
  t.ok("menu do agente, com ícone da biblioteca", /rotulo: "Sobre o R\.A\.M\.A\.", icone: "cracha"[^\n]*U\.url\("sobre\/"\)/.test(app) && /\n    cracha: "M/.test(await ler("js/ui.js")));
  t.ok("rodapé, com a versão ainda abrindo o histórico", /app-rodape__sobre", \{ href: U\.url\("sobre\/"\)/.test(app) && /onclick: function \(\) \{ abrirChangelog\(\); \}/.test(app));
  t.ok("Home: a última seção", /aviso\(\),\s*porTras\(\),\s*\]\);/.test(home) && /U\.url\("sobre\/"\), texto: "Conhecer o projeto"/.test(home));
  t.ok("fora da navegação principal", !/chave: "sobre"/.test(app));
  t.ok("passa pela sessão como toda página", /RAMAApp\.iniciar\("sobre"/.test(pagina) && html.includes("js/auth.js"));
  t.ok("não pede dado nenhum ao servidor nem usa quem entrou", !/RAMAApi|RAMAAuth|fetch\(|agente\.|function \(agente/.test(pagina + (await ler("js/creditos.js"))));
}

console.log(`\n${FORTE}${passaram} ok${falharam ? `, ${falharam} falha(s)` : ""}${FIM}`);
if (falharam) Deno.exit(1);
