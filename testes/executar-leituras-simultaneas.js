/* =====================================================================
   R.A.M.A. — testes: o que se devolve é do registro que se autorizou
   ---------------------------------------------------------------------
       deno run --allow-read testes/executar-leituras-simultaneas.js
       deno run --allow-read testes/executar-leituras-simultaneas.js --servico-avancado
       deno run --allow-read testes/executar-leituras-simultaneas.js --backend=<pasta>

   Uma leitura acha a linha, confere a permissão e só depois traz o que
   pesa. Entre uma coisa e outra, outra execução pode excluir uma linha de
   cima: o número continua valendo, e passa a ser de outra pessoa.

   Aqui cada leitura do sistema roda com outra execução no meio, em CADA
   ponto em que ela vai à planilha: uma linha de cima que sai, o próprio
   registro que sai, um conteúdo trocado, uma permissão tirada. A resposta
   tem de ser a de antes ou a de depois, registro por registro — e quem
   continua existindo e autorizado tem de vir. Depois, os cinco casos que a
   Rodada 7D registrou, um a um; as leituras que falham no meio, que não
   podem virar "não existe" nem gravar por cima; e o que cada coisa custa
   quando ninguém mexe em nada.

   O simulador roda uma execução por vez: a "outra" entra inteira num ponto
   escolhido. É mais severo que a planilha (até entre as faixas de um mesmo
   lote), mas não mede disputa de verdade. Dados sintéticos.
   ===================================================================== */

import { chamar } from "./apps-script-simulado.js";
import { ambiente, t, A, B, C, id, op, criar, criarPasta, organizar, folha, linhasDe, restaurar, fotografar, ch, mover, COM_SERVICO } from "./biblioteca-cenario.js";

const G = globalThis, D = G.ABAS;
const certo = (r) => { if (!r || !r.ok) throw new Error("recusou: " + (r && r.erro) + " " + ((r && r.detalhe) || "")); return r; };
const parte = (nome, fn) => { t.grupo(nome); try { fn(); } catch (e) { t.ok("o grupo vai até o fim", false, String(e && e.stack || e).slice(0, 400)); } };
/* Uma imagem que diz de quem é. As grandes ocupam várias células, e cada
   pedaço continua dizendo. */
const IMG = (quem, tamanho) => { const m = "data:image/png;base64,"; const dele = "/" + quem.replace(/[^A-Za-z0-9]/g, "") + "/"; return m + dele.repeat(Math.ceil((tamanho || 200) / dele.length)); };
const GRANDE = 100000;

/* ---------- o cenário: linhas de contas diferentes, alternadas ---------- */

const p = {}, dono = { ana: A, beto: B, caio: C };
const novo = (quem, nome, mais) => { p[nome] = certo(dono[quem]({ acao: "criar_personagem", dados: Object.assign({ nome, tipoFicha: "ordem", atributos: [], status: [], classe: "Classe de " + nome, segredo: "ficha de " + nome }, mais) })).dados.id; };
novo("ana", "Aurora"); novo("caio", "Caio"); novo("ana", "Bento", { diario: "diário de Bento " + "b".repeat(60000) }); novo("beto", "Davi"); novo("caio", "Cora", { diario: "diário de Cora " + "c".repeat(60000) }); novo("ana", "Bia"); novo("beto", "Dora");
const mesas = {};
[["ana", "Mesa da Ana"], ["caio", "Mesa do Caio"], ["ana", "Outra da Ana"], ["beto", "Mesa do Beto"]].forEach(([quem, nome]) => { mesas[nome] = certo(dono[quem]({ acao: "criar_campanha", dados: { nome, sistema: "ordem", descricao: "descrição da " + nome } })).dados.id; });
const M = mesas["Mesa da Ana"], MC = mesas["Mesa do Caio"];
certo(A({ acao: "salvar_participantes", campanhaId: M, membros: [{ userId: B.id, papel: "jogador" }] }));
certo(C({ acao: "salvar_participantes", campanhaId: MC, membros: [{ userId: B.id, papel: "jogador" }] }));
certo(B({ acao: "salvar_participantes", campanhaId: mesas["Mesa do Beto"], membros: [{ userId: A.id, papel: "jogador" }] }));
certo(C({ acao: "vincular_personagem", campanhaId: MC, personagemId: p.Caio })); certo(A({ acao: "vincular_personagem", campanhaId: M, personagemId: p.Bento }));
certo(B({ acao: "vincular_personagem", campanhaId: M, personagemId: p.Davi })); certo(C({ acao: "vincular_personagem", campanhaId: MC, personagemId: p.Cora })); certo(A({ acao: "vincular_personagem", campanhaId: M, personagemId: p.Bia }));
const DONO_DE = { Aurora: A, Bento: A, Bia: A, Davi: B, Dora: B, Caio: C, Cora: C };
["Aurora", "Caio", "Bento", "Davi", "Cora", "Bia", "Dora"].forEach((n, i) => certo(DONO_DE[n]({ acao: "salvar_foto", personagemId: p[n], imagem: IMG("foto de " + n, i % 3 === 2 ? GRANDE : 200) })));
/* Duas imagens em cada ficha, uma delas grande. */
["Aurora", "Caio", "Bento", "Cora", "Bia"].forEach((n) => [1, 2].forEach((k) => certo(DONO_DE[n]({ acao: "salvar_imagem_personagem", personagemId: p[n], ref: "ref-" + n + "-0" + k, tipo: "retrato", nome: "retrato " + k + " de " + n, imagem: IMG("retrato " + k + " de " + n, k === 2 ? GRANDE : 200) }))));
const compartilhar = (F, nome, com) => { const l = certo(F({ acao: "listar_compartilhamentos", personagemId: p[nome] })); certo(F({ acao: "salvar_compartilhamentos", personagemId: p[nome], versao: l.dados.versao, acessos: com.map((x) => ({ userId: x.id, papel: "leitor" })) })); };
compartilhar(C, "Cora", [A]); compartilhar(A, "Bento", [B]); compartilhar(B, "Dora", [A]); compartilhar(A, "Bia", [B, C]);
[["ana", A], ["caio", C], ["beto", B]].forEach(([n, F], i) => certo(F({ acao: "salvar_perfil", dados: { avatar: IMG("avatar de " + n, i ? GRANDE : 200) } })));
Object.keys(mesas).forEach((n, i) => certo(({ "Mesa da Ana": A, "Mesa do Caio": C, "Outra da Ana": A, "Mesa do Beto": B })[n]({ acao: "salvar_capa_campanha", campanhaId: mesas[n], imagem: IMG("capa de " + n, i % 2 ? GRANDE : 200), largura: 1200 + i, altura: 400 + i })));
const notas = {}, docs = {}, combates = {};
[["ana", M], ["caio", MC], ["ana", M], ["ana", mesas["Outra da Ana"]], ["caio", MC], ["ana", M]].forEach(([q, m], i) => { const n = "nota " + i + " de " + q; notas[n] = certo(dono[q]({ acao: "salvar_nota_mestre", campanhaId: m, dados: { titulo: n, pasta: "pasta " + i, conteudo: "conteúdo da " + n } })).dados.id; });
[["ana", M], ["caio", MC], ["ana", M], ["caio", MC], ["ana", M]].forEach(([q, m], i) => {
  const n = "doc " + i + " de " + q; docs[n] = certo(dono[q]({ acao: "salvar_documento", campanhaId: m, dados: { nome: n, descricao: "descrição do " + n, visiveis: [B.id] } })).dados.id;
  certo(dono[q]({ acao: "salvar_imagem_documento", campanhaId: m, documentoId: docs[n], imagem: IMG("imagem do " + n, i % 2 ? GRANDE : 200) }));
});
[["ana", M, "Aurora"], ["caio", MC, "Caio"], ["ana", M, "Bento"], ["caio", MC, "Cora"], ["ana", M, "Bia"]].forEach(([q, m, quem], i) => { const n = "combate " + i + " de " + q; combates[n] = certo(dono[q]({ acao: "salvar_combate", campanhaId: m, dados: { nome: n, estado: "ativo", visiveis: [B.id], participantes: quem === "Aurora" ? [{ id: "npc-" + i, tipo: "npc", nome: "npc do " + n, ordem: 1 }] : [{ id: "pj-" + i, tipo: "personagem", personagemId: p[quem], nome: quem, ordem: 5 }] } })).dados.id; });
for (let i = 0; i < 8; i++) { const [q, m] = i % 2 ? ["caio", MC] : ["ana", M]; certo(dono[q]({ acao: "registrar_rolagem", campanhaId: m, rolagemId: "rolagem-de-" + q + "-" + i, tipo: "teste", nome: "rolagem " + i + " de " + q, dados: { total: i, texto: "texto da rolagem " + i + " de " + q } })); }
/* Criações com imagem, públicas e privadas, dos três; e pacotes. */
[[C, "Relicário do Caio"], [A, "Sinete da Ana"], [B, "Máscara do Beto"], [C, "Véu do Caio"], [A, "Âmbar da Ana"]].forEach(([F, n], i) => { criar(F, n, { visibilidade: i % 2 ? "privado" : "publico", descricao: "descrição de " + n }); certo(F({ acao: "salvar_imagem_criatura", criaturaId: id[n], imagem: IMG("imagem de " + n, i % 2 ? GRANDE : 200), miniatura: IMG("miniatura de " + n) })); });
const pacotes = {};
[["caio", ["Relicário do Caio", "Véu do Caio"]], ["ana", ["Sinete da Ana", "Âmbar da Ana"]], ["beto", ["Máscara do Beto"]]].forEach(([q, criacoes]) => { const n = "pacote de " + q; pacotes[n] = certo(dono[q]({ acao: "salvar_pacote", opId: "op-pacote-" + q, dados: { nome: n, sistema: "ordem", descricao: "descrição do " + n, visibilidade: "publico" }, conteudo: { adicionar: criacoes.map((c) => id[c]) }, capa: { acao: "trocar", imagem: IMG("capa do " + n, q === "ana" ? GRANDE : 200) } })).dados.id; });
/* As mesas de cada sistema: uma campanha de cada conta, com estado. */
const SISTEMAS = [["brutal", "ler_brutal", "CAMPANHA_BRUTAL"], ["hda", "ler_hda", "CAMPANHA_HDA"], ["goblins", "ler_goblins", "CAMPANHA_GOBLINS"], ["tormenta20", "ler_tormenta20", "CAMPANHA_TORMENTA20"], ["ordem2", "ler_ordem2", "CAMPANHA_ORDEM2"], ["vampiro", "ler_vampiro", "CAMPANHA_VAMPIRO"], ["oblivio", "ler_oblivio", "CAMPANHA_OBLIVIO"]];
const PRONTO = fotografar();
const esperar = (ms) => { const ate = Date.now() + ms; while (Date.now() < ate); };
esperar(3);
/* Tudo o que se gravar daqui em diante é de quem mexeu. */
const COMECO = new Date().toISOString(), AGORA = "(a hora da mexida)";

/* ---------- a outra execução ---------- */

/* Roda como se fosse outro pedido, com a memória dele, e devolve a do
   primeiro. Acabou: o que ela gravou já está na planilha. */
function outraExecucao(fn) { const minha = G._EXEC; G._EXEC = null; try { return fn(); } finally { G.SpreadsheetApp.flush(); G._EXEC = minha; } }
const apagarLinha = (aba, qual) => { const f = folha(aba); const i = typeof qual === "function" ? f.linhas.findIndex((l, k) => k && qual(Object.fromEntries(f.linhas[0].map((c, j) => [c, l[j]])))) : qual; if (i > 0 && i < f.linhas.length) f.deleteRow(i + 1); };
/* O que se compara: cada valor da resposta, pelo caminho até ele, com os
   itens das listas chamados pelo id. */
function valores(v, caminho, saida) {
  if (Array.isArray(v)) v.forEach((x, i) => valores(x, caminho + "/" + (x && typeof x === "object" ? x.id || x.ref || x.personagemId || x.userId || i : i), saida));
  else if (v && typeof v === "object") Object.keys(v).forEach((k) => valores(v[k], caminho + "." + k, saida));
  else saida[caminho] = typeof v === "string" && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v) && v > COMECO ? AGORA : v;
  return saida;
}
/* `hora` é a do servidor ao responder: não é conteúdo de ninguém. */
const lido = (r) => { if (!r.ok) return null; const v = valores(r, "", {}); delete v[".hora"]; return v; };
/* Quem foi excluído no meio pode vir sem uma parte. Nunca com a de outro. */
const vazio = (v) => v === "" || v === null || v === 0 || v === false;
/* A versão diz ao site qual imagem ele tem guardada: a de antes com a versão
   de agora ficaria lá para sempre. */
const descasada = (v, a, d) => Object.keys(v).find((k) => { const m = /^(.*)\.(versao|atualizadoEm)$/.exec(k); return m && v[k] === AGORA && a[k] !== AGORA && [".imagem", ".miniatura"].some((c) => { const i = m[1] + c; return d && v[i] !== undefined && a[i] !== d[i] && v[i] === a[i]; }); });

/* Uma leitura com alguém mexendo no meio, em cada ponto. `inteiro`: a resposta
   é toda de antes ou toda de depois, e não metade de cada; `fora`, o que é
   lido à parte (quantas pessoas têm a ficha, contado noutra aba). */
function noMeio(nome, ler, mexidas, opcoes) {
  const o = opcoes || {}, ruins = [], falhas = {};
  let rodadas = 0;
  const preparar = (quente) => { restaurar(o.de || PRONTO); if (o.antes) o.antes(); if (quente) ler(); };
  preparar(); const calma = ler(), calma2 = ler();
  if (!calma.ok) { t.ok(nome, false, "nem sem ninguém mexendo: " + calma.erro); return; }
  /* O que muda sozinho de uma leitura para a outra (uma hora) não conta. */
  const a = lido(calma), b2 = lido(calma2), solto = new Set(Object.keys(a).filter((k) => a[k] !== b2[k]));
  Object.keys(mexidas).forEach((qual) => {
    preparar(); outraExecucao(mexidas[qual]); const depois = ler(), d = lido(depois);
    [false, true].forEach((quente) => {
      for (let vez = 1; vez <= 60; vez++) {
        preparar(quente);
        let entrou = false;
        ambiente.antesDe({ metodo: "getValues", vez }, () => { entrou = true; outraExecucao(mexidas[qual]); });
        const r = ler(); ambiente.removerGanchos();
        if (!entrou) break;
        rodadas++;
        const onde = `${qual}, antes da leitura ${vez}${quente ? " (cache)" : ""}`;
        if (!r.ok) { if (!(!depois.ok && r.erro === depois.erro)) { falhas[r.erro] = (falhas[r.erro] || 0) + 1; ruins.push(`${onde}: respondeu ${r.erro}`); } continue; }
        const v = lido(r);
        const trocado = Object.keys(v).find((k) => !solto.has(k) && v[k] !== a[k] && !(d && v[k] === d[k]) && !((!d || d[k] === undefined) && vazio(v[k])));
        if (trocado) { falhas.trocado = (falhas.trocado || 0) + 1; ruins.push(`${onde}: ${trocado} = ${String(v[trocado]).slice(0, 60)}`); continue; }
        const como = (x) => !!x && Object.keys(Object.assign({}, x, v)).every((k) => solto.has(k) || k === o.fora || x[k] === v[k]);
        if (o.inteiro && !como(a) && !como(d)) { falhas.misturado = (falhas.misturado || 0) + 1; ruins.push(`${onde}: metade de antes, metade de depois (${[a, d].map((x) => x && Object.keys(Object.assign({}, x, v)).filter((k) => !solto.has(k) && x[k] !== v[k]).slice(0, 3).join(" ")).join(" | ")})`); continue; }
        const velha = descasada(v, a, d);
        if (velha) { falhas.versao = (falhas.versao || 0) + 1; ruins.push(`${onde}: a imagem de antes com a versão de agora (${velha})`); continue; }
        const sumiu = Object.keys(a).find((k) => !solto.has(k) && d && a[k] === d[k] && v[k] !== a[k]);
        if (sumiu) { falhas.sumiu = (falhas.sumiu || 0) + 1; ruins.push(`${onde}: faltou ${sumiu}`); }
      }
    });
  });
  t.ok(`${nome} (${rodadas} pontos)`, rodadas > 0 && !ruins.length, `${ruins.length} erradas ${JSON.stringify(falhas)}: ${ruins.slice(0, 3).join(" ; ")}`);
}

const linha = (aba, coluna, valor) => () => apagarLinha(aba, (l) => String(l[coluna]) === String(valor));
const primeira = (aba) => () => apagarLinha(aba, 1);
const duas = (aba) => () => { apagarLinha(aba, 1); apagarLinha(aba, 1); };
const excluirFicha = (nome) => () => certo(DONO_DE[nome]({ acao: "excluir_personagem", personagemId: p[nome] }));
/* As abas sem nenhuma linha de sobra: quando uma sai, a faixa que se ia ler já
   não cabe na aba, e a planilha responde com um erro. */
const SEM_SOBRA = { antes: () => ambiente.planilha.folhas.forEach((f) => { f.maxLinhas = f.linhas.length; }) };

/* ---------- 1. cada leitura ---------- */

t.grupo("Fotos, retratos e avatares, com alguém mexendo no meio");
const FOTOS = { "sai a de cima": primeira("PERSONAGENS_FOTOS"), "saem duas de cima": duas("PERSONAGENS_FOTOS"), "sai a ficha de cima": primeira("PERSONAGENS"), "Aurora é excluída": excluirFicha("Aurora"), "Caio é excluído": excluirFicha("Caio") };
noMeio("a foto da própria ficha", () => A({ acao: "ler_foto", personagemId: p.Bento }), Object.assign({ "a própria é excluída": excluirFicha("Bento"), "a foto é trocada": () => certo(A({ acao: "salvar_foto", personagemId: p.Bento, imagem: IMG("foto nova de Bento", GRANDE + 7000) })), "a foto é tirada": () => certo(A({ acao: "salvar_foto", personagemId: p.Bento, imagem: "" })) }, FOTOS));
noMeio("a foto de uma ficha recebida", () => A({ acao: "ler_foto", personagemId: p.Cora }), Object.assign({ "o acesso é tirado": () => compartilhar(C, "Cora", []), "sai o acesso de cima": primeira("PERSONAGENS_ACESSOS") }, FOTOS));
noMeio("a foto de quem está na mesa, para o mestre", () => A({ acao: "ler_foto", personagemId: p.Davi }), Object.assign({ "a mesa de cima é excluída": () => certo(C({ acao: "excluir_campanha", campanhaId: MC })), "o jogador sai da mesa": () => certo(A({ acao: "salvar_participantes", campanhaId: M, membros: [] })) }, FOTOS));
noMeio("várias fotos de uma vez", () => A({ acao: "ler_fotos", personagemIds: ["Aurora", "Bento", "Bia", "Cora", "Davi"].map((n) => p[n]) }), Object.assign({ "uma das pedidas é excluída": excluirFicha("Bia"), "uma é trocada": () => certo(A({ acao: "salvar_foto", personagemId: p.Bia, imagem: IMG("foto nova de Bia", GRANDE) })) }, FOTOS));
noMeio("avatares", () => A({ acao: "ler_avatares", userIds: [A.id, B.id, C.id] }), { "sai o de cima": primeira("PERFIS"), "um é trocado": () => certo(B({ acao: "salvar_perfil", dados: { avatar: IMG("avatar novo de beto", GRANDE + 3000) } })), "um é tirado": () => certo(C({ acao: "salvar_perfil", dados: { avatar: "" } })) });
noMeio("o próprio perfil", () => B({ acao: "ler_perfil" }), { "sai o perfil de cima": primeira("PERFIS"), "saem dois": duas("PERFIS"), "sai a conta de cima": primeira("USUARIOS") });
noMeio("as imagens de uma ficha", () => A({ acao: "ler_imagens_personagem", personagemId: p.Bento, refs: ["ref-Bento-01", "ref-Bento-02"] }), { "sai a de cima": primeira("PERSONAGENS_IMAGENS"), "saem duas": duas("PERSONAGENS_IMAGENS"), "Aurora é excluída": excluirFicha("Aurora"), "uma das pedidas é excluída": () => certo(A({ acao: "excluir_imagem_personagem", personagemId: p.Bento, ref: "ref-Bento-01" })), "a própria ficha é excluída": excluirFicha("Bento") });
noMeio("a lista das imagens de uma ficha", () => A({ acao: "listar_imagens_personagem", personagemId: p.Bento }), { "sai a de cima": primeira("PERSONAGENS_IMAGENS"), "Aurora é excluída": excluirFicha("Aurora") });

t.grupo("Fichas");
const FICHAS = { "sai a de cima": primeira("PERSONAGENS"), "saem duas de cima": duas("PERSONAGENS"), "Aurora é excluída": excluirFicha("Aurora"), "saem blocos de cima": () => { for (let i = 0; i < 3; i++) apagarLinha("PERSONAGENS_BLOCOS", 1); } };
noMeio("abrir uma ficha em blocos", () => A({ acao: "ler_personagem", personagemId: p.Bento }), Object.assign({ "a própria é excluída": excluirFicha("Bento"), "é salva duas vezes": () => { [1, 2].forEach((v) => certo(A({ acao: "salvar_personagem", personagemId: p.Bento, dados: { nome: "Bento " + v, tipoFicha: "ordem", atributos: [], status: [], classe: "Classe " + v, segredo: "versão " + v, diario: ("v" + v).repeat(30000) } }))); } }, FICHAS, { "saem blocos de cima": () => {} }), { inteiro: true, fora: ".acesso.compartilhamentos" });
noMeio("  e a lista, numa aba sem linha de sobra", () => A({ acao: "listar_personagens" }), FICHAS, SEM_SOBRA);
noMeio("abrir uma ficha recebida, em blocos", () => A({ acao: "ler_personagem", personagemId: p.Cora }), Object.assign({ "o acesso é tirado": () => compartilhar(C, "Cora", []), "Caio é excluído": excluirFicha("Caio") }, FICHAS, { "saem blocos de cima": excluirFicha("Bento") }));
noMeio("listar personagens", () => A({ acao: "listar_personagens" }), Object.assign({ "uma da lista é excluída": excluirFicha("Bia"), "sai a organização de cima": primeira("PERSONAGENS_ORGANIZACAO") }, FICHAS));
noMeio("as recebidas", () => A({ acao: "listar_compartilhados_comigo" }), Object.assign({ "sai o acesso de cima": primeira("PERSONAGENS_ACESSOS"), "uma deixa de ser compartilhada": () => compartilhar(C, "Cora", []) }, FICHAS));
noMeio("com quem uma ficha está", () => A({ acao: "listar_compartilhamentos", personagemId: p.Bia }), Object.assign({ "sai o acesso de cima": primeira("PERSONAGENS_ACESSOS") }, FICHAS));
noMeio("o acesso a uma ficha", () => B({ acao: "acesso_personagem", personagemId: p.Bento }), Object.assign({ "o acesso é tirado": () => compartilhar(A, "Bento", []) }, FICHAS));

t.grupo("Campanhas");
const MESAS = { "sai a campanha de cima": primeira("CAMPANHAS"), "a do Caio é excluída": () => certo(C({ acao: "excluir_campanha", campanhaId: MC })), "sai o participante de cima": primeira("CAMPANHA_MEMBROS") };
noMeio("listar campanhas", () => B({ acao: "listar_campanhas" }), Object.assign({ "a pessoa sai de uma": () => certo(A({ acao: "salvar_participantes", campanhaId: M, membros: [] })) }, MESAS));
noMeio("abrir uma campanha", () => B({ acao: "ler_campanha", campanhaId: mesas["Mesa do Beto"] }), MESAS);
noMeio("os personagens da mesa", () => A({ acao: "listar_personagens_campanha", campanhaId: M }), Object.assign({ "Bento é excluído": excluirFicha("Bento") }, MESAS, { "sai a ficha de cima": primeira("PERSONAGENS"), "sai a foto de cima": primeira("PERSONAGENS_FOTOS"), "Aurora é excluída": excluirFicha("Aurora") }));
noMeio("as notas do mestre", () => A({ acao: "listar_notas_mestre", campanhaId: M }), Object.assign({ "sai a nota de cima": primeira("CAMPANHA_NOTAS"), "saem duas notas": duas("CAMPANHA_NOTAS"), "uma nota é excluída": () => certo(A({ acao: "excluir_nota_mestre", campanhaId: M, notaId: notas["nota 2 de ana"] })), "uma nota é mudada": () => certo(A({ acao: "salvar_nota_mestre", campanhaId: M, dados: { id: notas["nota 2 de ana"], titulo: "nota 2 mudada", conteudo: "conteúdo mudado" } })) }, MESAS));
noMeio("os documentos, para o jogador", () => B({ acao: "listar_documentos", campanhaId: M }), Object.assign({ "sai o documento de cima": primeira("CAMPANHA_DOCUMENTOS"), "um deixa de ser visível": () => certo(A({ acao: "salvar_documento", campanhaId: M, dados: { id: docs["doc 2 de ana"], nome: "doc 2 de ana", descricao: "descrição do doc 2 de ana", visiveis: [] } })) }, MESAS));
noMeio("a imagem de um documento", () => B({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }), Object.assign({ "sai o documento de cima": primeira("CAMPANHA_DOCUMENTOS"), "sai a imagem de cima": primeira("CAMPANHA_DOCUMENTOS_IMAGENS"), "saem duas imagens": duas("CAMPANHA_DOCUMENTOS_IMAGENS"), "o acesso é tirado": () => certo(A({ acao: "salvar_documento", campanhaId: M, dados: { id: docs["doc 2 de ana"], nome: "doc 2 de ana", visiveis: [] } })), "o próprio é excluído": () => certo(A({ acao: "excluir_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] })), "a imagem é trocada": () => certo(A({ acao: "salvar_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"], imagem: IMG("imagem nova", GRANDE) })) }, MESAS));
noMeio("os combates", () => B({ acao: "listar_combates", campanhaId: M }), Object.assign({ "sai o combate de cima": primeira("CAMPANHA_COMBATES"), "saem dois": duas("CAMPANHA_COMBATES"), "um é excluído": () => certo(A({ acao: "excluir_combate", campanhaId: M, combateId: combates["combate 2 de ana"] })) }, MESAS));
noMeio("a imagem do turno", () => A({ acao: "ler_imagem_do_turno", campanhaId: M, combateId: combates["combate 2 de ana"] }), Object.assign({ "sai o combate de cima": primeira("CAMPANHA_COMBATES"), "sai a foto de cima": primeira("PERSONAGENS_FOTOS"), "Aurora é excluída": excluirFicha("Aurora") }, MESAS));
noMeio("as rolagens", () => A({ acao: "listar_rolagens", campanhaId: M }), Object.assign({ "sai a rolagem de cima": primeira("CAMPANHA_ROLAGENS"), "saem duas": duas("CAMPANHA_ROLAGENS"), "as da outra mesa são limpas": () => certo(C({ acao: "limpar_rolagens", campanhaId: MC })) }, MESAS));
noMeio("a capa de uma campanha", () => A({ acao: "ler_capa_campanha", campanhaId: mesas["Mesa do Beto"] }), Object.assign({ "sai a capa de cima": primeira("CAMPANHA_CAPAS"), "saem duas": duas("CAMPANHA_CAPAS") }, MESAS));
noMeio("as capas de várias", () => B({ acao: "ler_capas", campanhaIds: Object.values(mesas) }), Object.assign({ "sai a capa de cima": primeira("CAMPANHA_CAPAS"), "saem duas": duas("CAMPANHA_CAPAS") }, MESAS));
noMeio("o resumo da página inicial", () => A({ acao: "resumo" }), Object.assign({}, MESAS, { "sai a ficha de cima": primeira("PERSONAGENS"), "sai a criação de cima": primeira("HOMEBREW") }));

t.grupo("Homebrew");
const CRIACOES = { "sai a criação de cima": primeira("HOMEBREW"), "saem duas": duas("HOMEBREW"), "sai a imagem de cima": primeira("CRIATURAS_IMAGENS"), "a do Caio é excluída": () => certo(C({ acao: "excluir_homebrew", homebrewId: id["Relicário do Caio"] })), "a vaga é ocupada por outra": () => { certo(C({ acao: "excluir_homebrew", homebrewId: id["Relicário do Caio"] })); criar(B, "Nova do Beto"); } };
/* Deixa de ser pública e muda de conteúdo: o de agora não é de quem lia. */
const FECHA = { "uma pública vira privada, com outro conteúdo": () => certo(B({ acao: "salvar_homebrew", dados: { id: id["Máscara do Beto"], tipo: "item", nome: "Nome secreto", sistema: "ordem", visibilidade: "privado", descricao: "descrição secreta" } })) };
noMeio("a biblioteca", () => A({ acao: "biblioteca_homebrew" }), CRIACOES);
noMeio("  numa aba sem linha de sobra", () => A({ acao: "biblioteca_homebrew" }), Object.assign({ "sai a organização de cima": primeira("PERSONAGENS_ORGANIZACAO"), "sai a pasta de cima": primeira("PASTAS") }, CRIACOES), SEM_SOBRA);
noMeio("as públicas", () => A({ acao: "biblioteca_homebrew", area: "publicas" }), Object.assign({}, FECHA, CRIACOES));
noMeio("a lista inteira (v10.0)", () => A({ acao: "listar_homebrew" }), Object.assign({}, FECHA, CRIACOES));
noMeio("  com as pastas, numa aba sem linha de sobra", () => A({ acao: "listar_homebrew", escopo: "meus", comOrganizacao: true }), Object.assign({ "sai a organização de cima": primeira("PERSONAGENS_ORGANIZACAO") }, CRIACOES), SEM_SOBRA);
noMeio("  e as públicas dela", () => A({ acao: "listar_homebrew", escopo: "publicos" }), Object.assign({}, FECHA, CRIACOES));
noMeio("uma criação", () => A({ acao: "ler_homebrew", homebrewId: id["Âmbar da Ana"] }), Object.assign({ "a própria é excluída": () => certo(A({ acao: "excluir_homebrew", homebrewId: id["Âmbar da Ana"] })) }, CRIACOES));
noMeio("uma criação pública de outra conta", () => A({ acao: "ler_homebrew", homebrewId: id["Máscara do Beto"] }), Object.assign({}, FECHA, { "deixa de ser pública": () => certo(B({ acao: "visibilidade_homebrew", homebrewId: id["Máscara do Beto"], visibilidade: "privado" })) }, CRIACOES));
noMeio("a imagem de uma criação", () => A({ acao: "ler_imagem_criatura", criaturaId: id["Âmbar da Ana"] }), CRIACOES);
noMeio("as miniaturas", () => A({ acao: "ler_miniaturas_homebrew", ids: ["Sinete da Ana", "Âmbar da Ana", "Relicário do Caio", "Máscara do Beto"].map((n) => id[n]) }), CRIACOES);
const PACOTES = { "sai o pacote de cima": primeira("PACOTES_HOMEBREW"), "sai a entrada de cima": primeira("PACOTES_HOMEBREW_ENTRADAS"), "saem duas entradas": duas("PACOTES_HOMEBREW_ENTRADAS"), "sai a imagem de cima": primeira("PACOTES_HOMEBREW_IMAGENS"), "sai a capa de cima": primeira("PACOTES_HOMEBREW_CAPAS"), "o do Caio é excluído": () => certo(C({ acao: "excluir_pacote", pacoteId: pacotes["pacote de caio"] })) };
noMeio("os pacotes públicos", () => A({ acao: "listar_pacotes", escopo: "publicos" }), PACOTES);
const TROCA = { "é salvo com outra criação": () => { const r = certo(A({ acao: "ler_pacote", pacoteId: pacotes["pacote de ana"] })); certo(A({ acao: "salvar_pacote", opId: "op-troca-da-ana", pacoteId: r.dados.id, rev: r.rev, dados: { nome: "pacote de ana, 2", sistema: "ordem", descricao: "outra descrição", visibilidade: "publico" }, conteudo: { manter: [r.dados.entradas[0].id], adicionar: [id["Sinete da Ana"]], atualizar: [r.dados.entradas[0].id] } })); } };
noMeio("um pacote", () => B({ acao: "ler_pacote", pacoteId: pacotes["pacote de ana"] }), Object.assign({}, TROCA, PACOTES), { inteiro: true });
noMeio("as capas dos pacotes", () => A({ acao: "ler_capas_pacotes", pacoteIds: Object.values(pacotes) }), PACOTES);
restaurar(PRONTO);
const doPacote = linhasDe("PACOTES_HOMEBREW_ENTRADAS").filter((e) => e.pacoteId === pacotes["pacote de ana"]).map((e) => e.id);
noMeio("as imagens de um pacote", () => B({ acao: "ler_imagens_pacote", pacoteId: pacotes["pacote de ana"], entradas: doPacote }), PACOTES);
noMeio("as imagens inteiras de um pacote", () => B({ acao: "ler_imagens_pacote", pacoteId: pacotes["pacote de ana"], entradas: doPacote, completa: true }), PACOTES);

/* ---------- o conteúdo que muda de lugar, ou de partes, quando é salvo ---------- */

parte("Conteúdo em partes, regravado enquanto alguém lê", () => {
  /* Fichas do formato antigo (até a v2.14, uma célula só), que passam para
     blocos quando são salvas; sem o resumo do painel, a mesa lê a ficha. */
  restaurar(PRONTO);
  const cab = folha("PERSONAGENS").linhas[0], revs = {};
  ["Bia", "Davi"].forEach((n) => {
    const r = certo(DONO_DE[n]({ acao: "ler_personagem", personagemId: p[n] })), l = folha("PERSONAGENS").linhas.find((x) => x[0] === p[n]);
    revs[n] = r.rev; l[cab.indexOf("fichaJson")] = JSON.stringify(Object.assign({}, r.dados, { segredo: "ficha antiga de " + n })); l[cab.indexOf("armazenamento")] = ""; l[cab.indexOf("resumo")] = "";
    apagarLinha("PERSONAGENS_BLOCOS", (x) => x.personagemId === p[n]);
  });
  const ANTIGAS = fotografar();
  t.ok("(as duas abrem do formato antigo)", certo(A({ acao: "ler_personagem", personagemId: p.Bia })).dados.segredo === "ficha antiga de Bia");
  const salvar = (n) => () => { const r = certo(DONO_DE[n]({ acao: "ler_personagem", personagemId: p[n] })); certo(DONO_DE[n]({ acao: "salvar_personagem", personagemId: p[n], rev: r.rev, dados: r.dados })); };
  const passam = { "Bia é salva e passa para blocos": salvar("Bia"), "as duas são salvas": () => { salvar("Bia")(); salvar("Davi")(); }, "sai a ficha de cima": primeira("PERSONAGENS") };
  noMeio("abrir uma ficha do formato antigo", () => A({ acao: "ler_personagem", personagemId: p.Bia }), passam, { de: ANTIGAS, inteiro: true });
  noMeio("a mesa com fichas do formato antigo", () => A({ acao: "listar_personagens_campanha", campanhaId: M }), passam, { de: ANTIGAS });

  /* Combates que não cabem numa célula. O segundo salvamento usa de novo as
     linhas do primeiro: quem lia encontra outra versão no mesmo lugar. */
  restaurar(PRONTO);
  const grande = (quem, versao) => [1, 2].map((k) => ({ id: "cr-" + k, tipo: "criatura", nome: "criatura " + k + " de " + quem, ordem: k, snapshot: { texto: ("combate de " + quem + ", versão " + versao + ". ").repeat(1300) } }));
  const guardados = {};
  [["ana", M], ["caio", MC], ["ana", M]].forEach(([q, m], i) => { const n = q + " " + i; guardados[n] = certo(dono[q]({ acao: "salvar_combate", campanhaId: m, dados: { nome: "grande " + n, estado: "ativo", visiveis: [B.id], participantes: grande(n, 1) } })).dados.id; });
  const regravar = (n, vezes) => () => { for (let v = 2; v < 2 + vezes; v++) certo(dono[n.split(" ")[0]]({ acao: "salvar_combate", campanhaId: n[0] === "a" ? M : MC, dados: { id: guardados[n], nome: "grande " + n, estado: "ativo", visiveis: [B.id], participantes: grande(n, v) } })); };
  t.ok("(e estão mesmo em blocos)", linhasDe("CAMPANHA_COMBATES_BLOCOS").length >= 6);
  const GRANDES = fotografar(), mexem = { "um é salvo": regravar("ana 0", 1), "é salvo três vezes": regravar("ana 0", 3), "o da outra mesa é excluído": () => certo(C({ acao: "excluir_combate", campanhaId: MC, combateId: guardados["caio 1"] })), "saem blocos de cima": () => certo(A({ acao: "excluir_combate", campanhaId: M, combateId: guardados["ana 0"] })) };
  noMeio("os combates grandes", () => A({ acao: "listar_combates", campanhaId: M }), mexem, { de: GRANDES });
  noMeio("a vez num combate grande", () => A({ acao: "ler_imagem_do_turno", campanhaId: M, combateId: guardados["ana 2"] }), mexem, { de: GRANDES });

  /* Um combate cujos blocos sumiram de verdade continua dito ilegível, sem
     levar os outros nem repetir a leitura para sempre. */
  restaurar(GRANDES); apagarLinha("CAMPANHA_COMBATES_BLOCOS", (x) => x.combateId === guardados["ana 0"]);
  const r = A({ acao: "listar_combates", campanhaId: M });
  t.ok("um combate sem os blocos dele não derruba a lista", r.ok && r.dados.length === 5 && JSON.stringify(r.dados.find((x) => x.id === guardados["ana 2"])).includes("combate de ana 2, versão 1") && !!r.dados.find((x) => x.id === guardados["ana 0"]), JSON.stringify(r).slice(0, 200));
});

t.grupo("Várias leituras num pedido só");
noMeio("um lote com foto, notas, documento e capas", () => { const r = A({ acao: "lote", pedidos: [{ acao: "ler_foto", personagemId: p.Bento }, { acao: "listar_notas_mestre", campanhaId: M }, { acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 4 de ana"] }, { acao: "ler_capas", campanhaIds: [M, mesas["Mesa do Beto"]] }] }); return r; },
  { "sai a foto de cima": primeira("PERSONAGENS_FOTOS"), "sai a nota de cima": primeira("CAMPANHA_NOTAS"), "sai a imagem de cima": primeira("CAMPANHA_DOCUMENTOS_IMAGENS"), "a mesa do Caio é excluída": () => certo(C({ acao: "excluir_campanha", campanhaId: MC })), "Aurora é excluída": excluirFicha("Aurora") });

/* ---------- 2. os casos registrados na 7D ---------- */

parte("Os cinco casos da Rodada 7D, pelo nome", () => {
  const casos = [
    ["ler_foto", "PERSONAGENS_FOTOS", excluirFicha("Aurora"), () => A({ acao: "ler_foto", personagemId: p.Bento }).dados.imagem, IMG("foto de Bento", GRANDE)],
    ["ler_fotos", "PERSONAGENS_FOTOS", excluirFicha("Aurora"), () => A({ acao: "ler_fotos", personagemIds: [p.Bento, p.Bia] }).dados[p.Bia].imagem, IMG("foto de Bia", GRANDE)],
    ["ler_imagens_personagem", "PERSONAGENS_IMAGENS", excluirFicha("Aurora"), () => A({ acao: "ler_imagens_personagem", personagemId: p.Bento, refs: ["ref-Bento-01", "ref-Bento-02"] }).dados.imagens["ref-Bento-02"], IMG("retrato 2 de Bento", GRANDE)],
    ["listar_notas_mestre", "CAMPANHA_NOTAS", () => certo(A({ acao: "excluir_nota_mestre", campanhaId: M, notaId: notas["nota 0 de ana"] })), () => A({ acao: "listar_notas_mestre", campanhaId: M }).dados.find((n) => n.id === notas["nota 2 de ana"]).conteudo, "conteúdo da nota 2 de ana"],
    ["ler_imagem_documento", "CAMPANHA_DOCUMENTOS_IMAGENS", () => certo(A({ acao: "excluir_documento", campanhaId: M, documentoId: docs["doc 0 de ana"] })), () => A({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }).dados.imagem, IMG("imagem do doc 2 de ana")],
  ];
  casos.forEach(([nome, aba, mexer, ler, quer]) => {
    const saiu = [];
    for (let vez = 1; vez <= 6; vez++) { restaurar(PRONTO); let foi = false; ambiente.antesDe({ aba, metodo: "getValues", vez }, () => { foi = true; outraExecucao(mexer); }); let v; try { v = ler(); } catch (e) { v = "erro " + e.message; } ambiente.removerGanchos(); if (!foi) break; saiu.push(v === quer ? "certa" : String(v).slice(0, 60)); }
    t.ok(`${nome}: a resposta é sempre a do registro pedido`, saiu.length > 0 && saiu.every((x) => x === "certa"), JSON.stringify(saiu));
  });
});

parte("Vinte fotos, uma excluída no meio", () => {
  restaurar(PRONTO);
  const ids = []; for (let i = 0; i < 20; i++) { const n = "Lote " + i; const F = i % 4 ? A : C; const x = certo(F({ acao: "criar_personagem", dados: { nome: n, tipoFicha: "universal", atributos: [], status: [] } })).dados.id; certo(F({ acao: "salvar_foto", personagemId: x, imagem: IMG("foto do lote " + i, i % 5 === 1 ? GRANDE : 300) })); if (F === A) ids.push([x, i]); }
  for (let i = 20; ids.length < 20; i++) { const x = certo(A({ acao: "criar_personagem", dados: { nome: "Lote " + i, tipoFicha: "universal", atributos: [], status: [] } })).dados.id; certo(A({ acao: "salvar_foto", personagemId: x, imagem: IMG("foto do lote " + i, 300) })); ids.push([x, i]); }
  const foto = fotografar(), esperada = (i) => IMG("foto do lote " + i, i < 20 && i % 5 === 1 ? GRANDE : 300);
  let ruins = 0, pontos = 0, comOnze = 0;
  for (let vez = 1; vez <= 8; vez++) {
    restaurar(foto); let foi = false; ambiente.antesDe({ aba: "PERSONAGENS_FOTOS", metodo: "getValues", vez }, () => { foi = true; outraExecucao(() => certo(A({ acao: "excluir_personagem", personagemId: ids[4][0] }))); });
    const r = A({ acao: "ler_fotos", personagemIds: ids.map((x) => x[0]) }); ambiente.removerGanchos(); if (!foi) break;
    pontos++; const d = r.dados || {};
    ids.forEach(([x, i], k) => { if (k === 4) { if (d[x] && d[x].imagem !== esperada(i)) ruins++; else if (!d[x]) comOnze++; } else if (!d[x] || d[x].imagem !== esperada(i)) ruins++; });
  }
  t.ok("as outras dezenove vêm certas em todos os pontos; a excluída não ganha a foto de ninguém", pontos > 0 && !ruins, `${pontos} pontos, ${ruins} erradas`);
  void comOnze;
});

/* ---------- 3. permissão ---------- */

parte("O que se tira deixa de valer na consulta seguinte", () => {
  const casos = [
    ["compartilhamento de ficha", () => A({ acao: "ler_personagem", personagemId: p.Cora }), () => compartilhar(C, "Cora", [])],
    ["  e a foto dela", () => A({ acao: "ler_foto", personagemId: p.Cora }), () => compartilhar(C, "Cora", [])],
    ["  e as imagens dela", () => A({ acao: "ler_imagens_personagem", personagemId: p.Cora, refs: ["ref-Cora-01"] }), () => compartilhar(C, "Cora", [])],
    ["participação numa campanha", () => B({ acao: "ler_campanha", campanhaId: M }), () => certo(A({ acao: "salvar_participantes", campanhaId: M, membros: [] }))],
    ["documento escondido", () => B({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }), () => certo(A({ acao: "salvar_documento", campanhaId: M, dados: { id: docs["doc 2 de ana"], nome: "doc 2 de ana", visiveis: [] } }))],
    ["criação que deixa de ser pública", () => A({ acao: "ler_imagem_criatura", criaturaId: id["Máscara do Beto"] }), () => certo(B({ acao: "salvar_homebrew", dados: { id: id["Máscara do Beto"], tipo: "item", nome: "Máscara do Beto", sistema: "ordem", visibilidade: "privado", descricao: "x" } }))],
  ];
  casos.forEach(([nome, ler, tirar]) => { restaurar(PRONTO); const antes = ler(), quente = ler(); tirar(); const depois = ler(); t.ok(nome, antes.ok && quente.ok && (!depois.ok || !depois.dados.imagem) && !/foto|retrato|imagem do/i.test(JSON.stringify(depois.dados || "")), JSON.stringify([antes.ok, depois]).slice(0, 160)); });
  /* E o que se grava DEPOIS de tirar o acesso não sai numa leitura que já
     tinha começado: a imagem nova só existe para quem ainda pode ver. */
  const nova = IMG("imagem secreta nova", GRANDE), pequena = IMG("imagem secreta nova", 300), ruins = [];
  let pontos = 0;
  for (let vez = 1; vez <= 20; vez++) {
    restaurar(PRONTO); let foi = false;
    ambiente.antesDe({ metodo: "getValues", vez }, () => { foi = true; outraExecucao(() => { certo(A({ acao: "salvar_documento", campanhaId: M, dados: { id: docs["doc 2 de ana"], nome: "doc 2 de ana", visiveis: [] } })); esperar(2); certo(A({ acao: "salvar_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"], imagem: nova })); }); });
    const r = B({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }); ambiente.removerGanchos(); if (!foi) break;
    pontos++; if (JSON.stringify(r).includes("secreta")) ruins.push(vez);
  }
  t.ok("escondido e trocado no meio da leitura: a imagem nova não sai", pontos > 2 && !ruins.length, `${pontos} pontos; saiu em ${ruins}`);
  /* O mesmo com cada coisa que se vê por uma permissão guardada noutra aba. */
  const sai = (nome, ler, mexer, fica) => {
    const maus = []; let n = 0;
    for (let vez = 1; vez <= 40; vez++) {
      restaurar(PRONTO); let foi = false;
      ambiente.antesDe({ metodo: "getValues", vez }, () => { foi = true; outraExecucao(mexer); });
      const r = ler(); ambiente.removerGanchos(); if (!foi) break;
      n++; if (/secret/.test(JSON.stringify(r)) || (fica && !fica(r))) maus.push(vez);
    }
    t.ok(nome, n > 2 && !maus.length, `${n} pontos; em ${maus}`);
  };
  [["grande", nova], ["pequena", pequena]].forEach(([tamanho, imagem]) => {
    sai(`  nem a foto ${tamanho} trocada de quem deixou de compartilhar, no lote`, () => A({ acao: "ler_fotos", personagemIds: [p.Cora, p.Bento] }), () => { compartilhar(C, "Cora", [B]); esperar(2); certo(C({ acao: "salvar_foto", personagemId: p.Cora, imagem })); }, (r) => r.ok && r.dados[p.Bento]);
  });
  sai("  nem a miniatura nova de uma criação que virou privada", () => A({ acao: "ler_miniaturas_homebrew", ids: [id["Máscara do Beto"], id["Âmbar da Ana"]] }), () => { certo(B({ acao: "visibilidade_homebrew", homebrewId: id["Máscara do Beto"], visibilidade: "privado" })); esperar(2); certo(B({ acao: "salvar_imagem_criatura", criaturaId: id["Máscara do Beto"], imagem: pequena, miniatura: pequena })); }, (r) => r.ok && r.dados[id["Âmbar da Ana"]]);
  /* Três vezes: a segunda usa de novo as linhas dos blocos que se lia. */
  const reescrever = (F, nome) => { for (let i = 0; i < 3; i++) { const r = certo(F({ acao: "ler_personagem", personagemId: p[nome] })); certo(F({ acao: "salvar_personagem", personagemId: p[nome], rev: r.rev, dados: Object.assign({}, r.dados, { segredo: "conteúdo secreto " + i }) })); } };
  /* Fica com o Beto: com ninguém, a contagem guardada no cache já fecharia. */
  const fecha = () => { compartilhar(C, "Cora", [B]); esperar(2); reescrever(C, "Cora"); };
  sai("  nem a ficha salva por quem deixou de compartilhá-la", () => A({ acao: "ler_personagem", personagemId: p.Cora }), fecha);
  sai("  nem num lote, onde o acesso já foi lido pela ação de antes", () => A({ acao: "lote", pedidos: [{ acao: "ler_foto", personagemId: p.Cora }, { acao: "ler_personagem", personagemId: p.Cora }] }), fecha);
  sai("  nem a que saiu da mesa, para o mestre dela", () => A({ acao: "ler_personagem", personagemId: p.Davi }), () => { certo(B({ acao: "desvincular_personagem", campanhaId: M, personagemId: p.Davi })); esperar(2); reescrever(B, "Davi"); });
});

/* Quem grava anota a hora quando começa, e a planilha só recebe depois: a hora
   pode ser de antes desta leitura. A imagem e a versão dela continuam sendo da
   mesma gravação, e a que ocupa várias células nunca vem emendada. */
parte("Uma imagem que chega no meio da leitura, com hora de antes dela", () => {
  restaurar(PRONTO);
  const semMini = id["Sinete da Ana"], cabImg = folha("CRIATURAS_IMAGENS").linhas[0];
  folha("CRIATURAS_IMAGENS").linhas.find((l) => l[0] === semMini)[cabImg.indexOf("miniatura")] = "";
  const DE = fotografar(), par = (r, x) => r.ok && x ? [x.imagem || x.miniatura || x, x.versao || x.atualizadoEm || ""] : ["recusou", r.erro];
  const casos = [
    ["ler_fotos", "PERSONAGENS_FOTOS", p.Aurora, 300, () => { const r = A({ acao: "ler_fotos", personagemIds: [p.Aurora, p.Bento] }); return par(r, r.dados && r.dados[p.Aurora]); }],
    ["ler_fotos, em várias células", "PERSONAGENS_FOTOS", p.Bento, 150000, () => { const r = A({ acao: "ler_fotos", personagemIds: [p.Aurora, p.Bento] }); return par(r, r.dados && r.dados[p.Bento]); }],
    ["ler_foto", "PERSONAGENS_FOTOS", p.Bento, 150000, () => { const r = A({ acao: "ler_foto", personagemId: p.Bento }); return par(r, r.dados); }],
    ["ler_avatares", "PERFIS", C.id, 300, () => { const r = A({ acao: "ler_avatares", userIds: [B.id, C.id] }); return par(r, r.dados && r.dados[C.id]); }],
    ["ler_capas", "CAMPANHA_CAPAS", M, 300, () => { const r = A({ acao: "ler_capas", campanhaIds: [M, mesas["Mesa do Beto"]] }); return par(r, r.dados && r.dados[M]); }],
    ["miniaturas", "CRIATURAS_IMAGENS", id["Âmbar da Ana"], 300, () => { const r = A({ acao: "ler_miniaturas_homebrew", ids: [id["Âmbar da Ana"], semMini] }); return par(r, r.dados && r.dados[id["Âmbar da Ana"]]); }],
    ["miniatura de uma criação antiga, que só tem a imagem", "CRIATURAS_IMAGENS", semMini, 150000, () => { const r = A({ acao: "ler_miniaturas_homebrew", ids: [id["Âmbar da Ana"], semMini] }); return par(r, r.dados && r.dados[semMini]); }],
    ["ler_imagem_documento", "CAMPANHA_DOCUMENTOS_IMAGENS", docs["doc 2 de ana"], 150000, () => { const r = A({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }); return par(r, r.dados); }],
  ];
  const ruins = []; let pontos = 0;
  casos.forEach(([nome, aba, chave, tamanho, ler]) => {
    const coluna = aba === "PERFIS" ? "avatar" : "imagem";
    /* A linha nova, já com a hora de antes. */
    const trocar = () => {
      const f = folha(aba), cab = f.linhas[0], l = f.linhas.find((x) => x[0] === chave), reg = { atualizadoEm: COMECO };
      G.aplicarImagem(D[aba], reg, coluna, IMG("a que chegou no meio", tamanho)); if (cab.includes("miniatura")) reg.miniatura = l[cab.indexOf("miniatura")] ? IMG("miniatura que chegou no meio", 300) : "";
      Object.keys(reg).forEach((c) => { l[cab.indexOf(c)] = reg[c]; });
    };
    restaurar(DE); const antes = JSON.stringify(ler()); restaurar(DE); outraExecucao(trocar); const depois = JSON.stringify(ler());
    if (antes === depois || /recusou/.test(antes + depois)) { ruins.push(nome + ": não trocou " + antes.slice(0, 60)); return; }
    [false, true].forEach((quente) => {
      for (let vez = 1; vez <= 30; vez++) {
        restaurar(DE); if (quente) ler(); let foi = false;
        ambiente.antesDe({ metodo: "getValues", vez }, () => { foi = true; outraExecucao(trocar); });
        const v = JSON.stringify(ler()); ambiente.removerGanchos(); if (!foi) break;
        pontos++; if (v !== antes && v !== depois) ruins.push(`${nome}, antes da leitura ${vez}: ${v.slice(0, 50)}…${v.slice(-40)}`);
      }
    });
  });
  t.ok(`vem a de antes com a versão de antes, ou a de agora com a de agora (${pontos} pontos)`, pontos > 40 && !ruins.length, `${ruins.length}: ${ruins.slice(0, 3).join(" ; ")}`);
});

/* ---------- 4. falhas ---------- */

parte("Uma leitura que falha não vira “não existe”", () => {
  const leituras = {
    ler_foto: () => A({ acao: "ler_foto", personagemId: p.Bento }), ler_fotos: () => A({ acao: "ler_fotos", personagemIds: [p.Bento, p.Bia] }), ler_personagem: () => A({ acao: "ler_personagem", personagemId: p.Bento }), listar_personagens: () => A({ acao: "listar_personagens" }),
    listar_compartilhados_comigo: () => A({ acao: "listar_compartilhados_comigo" }), ler_imagens_personagem: () => A({ acao: "ler_imagens_personagem", personagemId: p.Bento, refs: ["ref-Bento-01", "ref-Bento-02"] }), listar_imagens_personagem: () => A({ acao: "listar_imagens_personagem", personagemId: p.Bento }),
    listar_notas_mestre: () => A({ acao: "listar_notas_mestre", campanhaId: M }), ler_imagem_documento: () => A({ acao: "ler_imagem_documento", campanhaId: M, documentoId: docs["doc 2 de ana"] }), listar_documentos: () => A({ acao: "listar_documentos", campanhaId: M }), listar_combates: () => A({ acao: "listar_combates", campanhaId: M }), listar_rolagens: () => A({ acao: "listar_rolagens", campanhaId: M }),
    listar_campanhas: () => A({ acao: "listar_campanhas" }), ler_campanha: () => A({ acao: "ler_campanha", campanhaId: M }), listar_personagens_campanha: () => A({ acao: "listar_personagens_campanha", campanhaId: M }), ler_capas: () => A({ acao: "ler_capas", campanhaIds: [M] }), biblioteca_homebrew: () => A({ acao: "biblioteca_homebrew" }), listar_homebrew: () => A({ acao: "listar_homebrew" }),
    ler_miniaturas_homebrew: () => A({ acao: "ler_miniaturas_homebrew", ids: [id["Sinete da Ana"], id["Âmbar da Ana"]] }), ler_pacote: () => A({ acao: "ler_pacote", pacoteId: pacotes["pacote de ana"] }), ler_imagens_pacote: () => A({ acao: "ler_imagens_pacote", pacoteId: pacotes["pacote de ana"], entradas: doPacote }), ler_avatares: () => A({ acao: "ler_avatares", userIds: [B.id, C.id] }), ler_perfil: () => A({ acao: "ler_perfil" }), resumo: () => A({ acao: "resumo" }),
  };
  const RECUPERAVEIS = ["servidor_falhou", "ocupado"], ruins = [], falsas = new Set();
  let pontos = 0, comErro = 0;
  Object.keys(leituras).forEach((nome) => {
    restaurar(PRONTO); const calma = lido(leituras[nome]()), outra = lido(leituras[nome]()), linhas = JSON.stringify(ambiente.planilha.folhas.map((f) => f.linhas));
    for (let vez = 1; vez <= 60; vez++) {
      for (const metodo of ["getValues", "getLastRow", "getMaxRows"]) {
        restaurar(PRONTO); ambiente.falharUmaVez({ metodo, vez }); const r = leituras[nome](); const restou = ambiente.ganchosPendentes(); ambiente.removerGanchos();
        if (restou) continue;
        pontos++;
        if (!r.ok) { comErro++; if (!RECUPERAVEIS.includes(r.erro)) { falsas.add(nome); ruins.push(`${nome}, ${metodo} ${vez}: ${r.erro}`); } continue; }
        /* A biblioteca que não conseguiu conferir a organização diz isso
           (`incerta`), e vai sem a marca: o site não decide nada por ela. */
        const v = lido(r), incerta = v[".dados.organizacao.incerta"] === true;
        const falta = Object.keys(calma).find((k) => calma[k] === outra[k] && v[k] !== calma[k] && !(incerta && k === ".dados.organizacao.marca"));
        if (falta) { falsas.add(nome); ruins.push(`${nome}, ${metodo} ${vez}: ${falta} = ${String(v[falta]).slice(0, 30)}`); }
        if (JSON.stringify(ambiente.planilha.folhas.map((f) => f.linhas)) !== linhas) ruins.push(`${nome}, ${metodo} ${vez}: gravou`);
      }
    }
  });
  t.ok(`cada leitura, com uma falha em cada chamada à planilha (${pontos} pontos, ${comErro} com erro recuperável)`, pontos > 200 && !ruins.length, `${ruins.length} erradas em ${[...falsas].join()}: ${ruins.slice(0, 4).join(" ; ")}`);
});

parte("Uma falha de leitura não apaga a mesa de um sistema", () => {
  /* A linha da mesa existe; achá-la falha uma vez. Antes isso era lido como
     "ainda não há mesa", e a operação seguinte criava uma vazia por cima. */
  restaurar(PRONTO);
  const ruins = [];
  let pontos = 0;
  SISTEMAS.forEach(([sistema, ler, aba]) => {
    if (!D[aba] || !folha(aba)) return;
    restaurar(PRONTO);
    const m = certo(A({ acao: "criar_campanha", dados: { nome: "Mesa de " + sistema, sistema } })).dados.id;
    const inicial = A({ acao: ler, campanhaId: m });
    if (!inicial.ok) { ruins.push(sistema + ": " + inicial.erro); return; }
    /* Uma mesa em andamento, gravada como o sistema grava. */
    ambiente.novaExecucao(); G.reiniciarExecucao();
    const registro = { campanhaId: m, atualizadoEm: new Date().toISOString(), rev: 7, opsJson: "[]", dadosJson: JSON.stringify({ marcaDaMesa: "em andamento", clima: "tenso" }) };
    if (D[aba].colunas.includes("ativo")) registro.ativo = true;
    G.comTrava(() => { const ja = G.linhaLeve(D[aba], "campanhaId", m); if (ja) G.apagarLinha(D[aba], ja._linha); G.inserir(D[aba], registro); return { ok: true }; });
    const foto = fotografar(), calma = A({ acao: ler, campanhaId: m });
    for (let vez = 1; vez <= 6; vez++) {
      restaurar(foto); ambiente.falharUmaVez({ aba, metodo: "getValues", vez });
      const r = A({ acao: ler, campanhaId: m }), restou = ambiente.ganchosPendentes(); ambiente.removerGanchos(); if (restou) break;
      pontos++;
      if (r.ok && Number(r.rev) !== Number(calma.rev)) ruins.push(`${ler}, leitura ${vez}: revisão ${r.rev} em vez de ${calma.rev}`);
      if (linhasDe(aba).filter((l) => l.campanhaId === m).length !== 1) ruins.push(`${ler}: ${linhasDe(aba).length} linhas`);
    }
  });
  t.ok(`as mesas dos sistemas (${pontos} pontos)`, pontos >= SISTEMAS.length && !ruins.length, `${ruins.length}: ${ruins.slice(0, 4).join(" ; ")}`);

  /* Quem abriu a mesa numa falha dessas a via vazia, na revisão 0. Salvar
     assim, com a leitura falhando outra vez, punha uma segunda linha. */
  const salvas = []; pontos = 0;
  SISTEMAS.filter(([s]) => ["goblins", "tormenta20", "vampiro", "oblivio"].includes(s)).forEach(([sistema, , aba]) => {
    restaurar(PRONTO);
    const m = certo(A({ acao: "criar_campanha", dados: { nome: "Mesa de " + sistema, sistema } })).dados.id;
    const salvar = (rev) => A({ acao: "salvar_" + sistema, campanhaId: m, opId: op(), rev, estado: {} });
    certo(salvar(0)); const foto = fotografar(), antes = JSON.stringify(linhasDe(aba));
    for (let vez = 1; vez <= 6; vez++) {
      restaurar(foto); ambiente.falharUmaVez({ aba, metodo: "getValues", vez });
      const r = salvar(0), restou = ambiente.ganchosPendentes(); ambiente.removerGanchos(); if (restou) break;
      pontos++;
      if (r.ok || JSON.stringify(linhasDe(aba)) !== antes) salvas.push(`${sistema}, leitura ${vez}: ${JSON.stringify(r).slice(0, 60)}, ${linhasDe(aba).length} linhas`);
    }
    restaurar(foto); if (salvar(0).erro !== "conflito") salvas.push(sistema + ": sem falha, devia ser conflito");
  });
  t.ok(`  e salvar por cima, com a leitura falhando, não cria outra (${pontos} pontos)`, pontos >= 4 && !salvas.length, salvas.slice(0, 4).join(" ; "));

  /* O mesmo, uma a uma: "não há" só quando não há. */
  const perguntas = { registroDoThriller: "CAMPANHA_BRUTAL", brutalTemMesa: "CAMPANHA_BRUTAL", registroDoCovil: "CAMPANHA_GOBLINS", goblinsTemCovil: "CAMPANHA_GOBLINS", registroDaMesaHda: "CAMPANHA_HDA", hdaTemMesa: "CAMPANHA_HDA", registroDaMesaOrdem2: "CAMPANHA_ORDEM2", ordem2TemMesa: "CAMPANHA_ORDEM2", registroDaMesaT20: "CAMPANHA_TORMENTA20", tormenta20TemMesa: "CAMPANHA_TORMENTA20",
    registroDaCronica: "CAMPANHA_VAMPIRO", vampiroTemCronica: "CAMPANHA_VAMPIRO", registroDoOblivio: "CAMPANHA_OBLIVIO", oblivioTemMesa: "CAMPANHA_OBLIVIO", mesaDeOblivioLigadaNaV3: "CAMPANHA_OBLIVIO", registroDoHexatombe: "CAMPANHA_HEXATOMBE", hexatombeAtivo: "CAMPANHA_HEXATOMBE", registroDoHacking: "CAMPANHA_HACKING", hackingAtivo: "CAMPANHA_HACKING", registroDosPerigos: "CAMPANHA_PERIGOS", perigosAtivo: "CAMPANHA_PERIGOS", registroDasViagens: "CAMPANHA_VIAGENS", viagensAtivo: "CAMPANHA_VIAGENS", registroDosPlanos: "PLANOS_EVOLUCAO" };
  const calou = [], semAba = [];
  Object.entries(perguntas).forEach(([fn, aba]) => {
    restaurar(PRONTO); G.reiniciarExecucao();
    const chave = D[aba].chave, reg = { atualizadoEm: new Date().toISOString(), rev: 3, dadosJson: "{}" }; reg[chave] = "alguem"; if (D[aba].colunas.includes("ativo")) reg.ativo = true;
    G.comTrava(() => { G.inserir(D[aba], reg); return { ok: true }; });
    G.reiniciarExecucao(); if (!G[fn]("alguem")) calou.push(fn + " não acha a que existe");
    G.reiniciarExecucao(); if (G[fn]("ninguém")) calou.push(fn + " acha a que não existe");
    G.reiniciarExecucao(); ambiente.falharUmaVez({ aba, metodo: "getValues" });
    try { calou.push(`${fn} respondeu ${JSON.stringify(G[fn]("alguem")).slice(0, 20)}`); } catch (_e) { /* a falha sobe */ }
    ambiente.removerGanchos();
    ambiente.planilha.deleteSheet(folha(aba)); ambiente.cache.clear(); G.reiniciarExecucao();
    try { if (G[fn]("alguem")) semAba.push(fn); } catch (e) { semAba.push(`${fn}: ${e.message}`); }
  });
  t.ok(`  as ${Object.keys(perguntas).length} perguntas “há mesa?” não confundem uma falha com “não há”`, !calou.length, calou.slice(0, 5).join(" ; "));
  t.ok("  e, sem a aba (instalação anterior), respondem que não há", !semAba.length, semAba.slice(0, 5).join(" ; "));
  restaurar(PRONTO);
});

parte("O serviço avançado que cai no meio", () => {
  if (!COM_SERVICO) { t.ok("só com --servico-avancado", true); return; }
  const ruins = [];
  [["ler_fotos", () => A({ acao: "ler_fotos", personagemIds: [p.Bento, p.Bia] })], ["listar_personagens", () => A({ acao: "listar_personagens" })], ["listar_notas_mestre", () => A({ acao: "listar_notas_mestre", campanhaId: M })], ["biblioteca_homebrew", () => A({ acao: "biblioteca_homebrew" })]].forEach(([nome, ler]) => {
    restaurar(PRONTO); const calma = lido(ler()), outra = lido(ler());
    for (const quantas of [1, 2, 5]) { restaurar(PRONTO); ambiente.servicoAvancado.falhar = quantas; const r = ler(); ambiente.servicoAvancado.falhar = 0; const v = lido(r) || {}; if (Object.keys(calma).some((k) => calma[k] === outra[k] && v[k] !== calma[k])) ruins.push(nome + " " + quantas + " " + (r.erro || "")); }
  });
  t.ok("a leitura segue pelo caminho comum, com a mesma resposta", !ruins.length, ruins.join());
});

/* ---------- 5. sem fim ---------- */

parte("Se a planilha não para de mudar, a leitura desiste com um erro que se tenta de novo", () => {
  restaurar(PRONTO);
  let n = 0;
  const sempre = () => { n++; if (n > 400) return; const f = folha("PERSONAGENS_FOTOS"); outraExecucao(() => { const l = f.linhas.splice(1, 1)[0]; f.linhas.push(l); }); ambiente.antesDe({ aba: "PERSONAGENS_FOTOS", metodo: "getValues" }, sempre); };
  ambiente.antesDe({ aba: "PERSONAGENS_FOTOS", metodo: "getValues" }, sempre);
  const r = A({ acao: "ler_foto", personagemId: p.Bento }); ambiente.removerGanchos();
  t.ok("sem repetir para sempre, e sem a foto de ninguém", n < 60 && (r.ok ? r.dados.imagem === IMG("foto de Bento", GRANDE) : r.erro === "ocupado"), `${n} leituras, ${JSON.stringify(r).slice(0, 80)}`);
  t.ok("  e a leitura seguinte responde", A({ acao: "ler_foto", personagemId: p.Bento }).ok);
});

t.ok("nenhuma leitura em lote antes de a planilha receber o que a execução gravou", ambiente.contador.loteSemFlush === 0, String(ambiente.contador.loteSemFlush));
void chamar; void criarPasta; void organizar; void ch; void mover;
t.fim();
