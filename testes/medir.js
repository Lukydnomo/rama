/* =====================================================================
   R.A.M.A. — medição de custo
   ---------------------------------------------------------------------
       deno run --allow-read testes/medir.js
       deno run --allow-read --allow-write testes/medir.js --json depois.json
       deno run --allow-read testes/medir.js --comparar antes.json
       deno run --allow-read testes/medir.js --backend caminho/da/versao/antiga
       deno run --allow-read testes/medir.js --servico-avancado
       deno run --allow-read testes/medir.js --grande
       deno run --allow-read testes/medir.js --no-meio

   `--backend` aceita uma pasta relativa à raiz do projeto ou um caminho
   absoluto. `--servico-avancado` (v2.46) liga, no simulador, o serviço
   avançado do Sheets (batchGet): as leituras em lote. Sem a opção, é o
   caminho padrão de uma implantação que não o habilitou. `--grande` dá à
   conta medida sessenta fichas, trezentas criações, trinta campanhas e uma
   mesa com muitas notas e documentos. `--no-meio` mede também quanto a mais
   custa uma leitura quando outra conta exclui algo no meio dela.

   Monta uma mesa de tamanho realista — 20 contas, fichas com foto,
   campanhas de tamanhos diferentes, histórico de rolagens — e conta o
   que cada operação custa ao Google Sheets.

   ---------------------------------------------------------------------
   O QUE ESTE ARQUIVO PODE E O QUE NÃO PODE DIZER
   ---------------------------------------------------------------------

   PODE dizer: quantas chamadas ao serviço do Sheets uma operação faz,
   quantas células ela atravessa, quantas fichas ela remonta e quantos
   bytes a resposta tem. Esses números são propriedades do código, não
   do ambiente, e comparar duas versões por eles é legítimo.

   NÃO PODE dizer: quanto tempo a operação leva no Google, quantas
   pessoas o sistema aguenta, nem que porcentagem de melhoria alguém vai
   sentir. A planilha aqui é um array em memória. Latência de rede,
   fila do LockService e cota de execução simultânea NÃO existem neste
   arquivo, e nenhum número daqui deve ser apresentado como se
   existissem.

   Para medir TEMPO de verdade existem duas coisas, as duas contra uma
   implantação real: o procedimento em docs/PERFORMANCE.md e o
   diagnóstico do próprio backend (ligarDiagnostico(), que registra uma
   linha "R.A.M.A. perf" por requisição).

   ---------------------------------------------------------------------
   CENÁRIOS
   ---------------------------------------------------------------------
   Cache vazio e aquecido, ficha pequena e grande, mesa de dois e de
   oito personagens, histórico com 1.500 rolagens. O mesmo conjunto de
   dados para as duas versões comparadas: `--backend` carrega os .gs de
   outra pasta e mede a mesma mesa.
   ===================================================================== */

import { instalarAmbiente, chamarMedindo } from "./apps-script-simulado.js";

const escrever = console.log.bind(console);

function argumento(nome, padrao) {
  const i = Deno.args.indexOf(nome);
  return i >= 0 && Deno.args[i + 1] ? Deno.args[i + 1] : padrao;
}

const PASTA = argumento("--backend", "backend");
const GRANDE = Deno.args.includes("--grande");
const ARQUIVOS = ["Dados.gs", "Codigo.gs", "Campanhas.gs", "Sistemas.gs", "Ordem.gs", "Universal.gs", "HomebrewBiblioteca.gs", "HomebrewPacotes.gs"];

const ambiente = instalarAmbiente(globalThis);

const ABSOLUTA = /^([A-Za-z]:[\\/]|\/)/.test(PASTA);
for (const arquivo of ARQUIVOS) {
  let codigo;
  try {
    codigo = await Deno.readTextFile(ABSOLUTA
      ? new URL("file:///" + PASTA.replace(/\\/g, "/").replace(/^\//, "") + "/" + arquivo)
      : new URL("../" + PASTA + "/" + arquivo, import.meta.url));
  } catch (e) {
    escrever(`  (sem ${PASTA}/${arquivo})`);
    continue;
  }
  (0, eval)(codigo);
}

ambiente.propriedades.set("RAMA_ITERACOES", "50");

/* =====================================================================
   A MESA
   ---------------------------------------------------------------------
   Vinte contas, porque é o número que o pedido cita. As fichas levam
   foto e conteúdo de verdade: medir com fichas vazias esconderia
   exatamente o custo que se quer enxergar.
   ===================================================================== */

const CONTAS = 20;
const FICHAS_POR_CONTA = 3;
const ROLAGENS = 1500;

/* Uma foto de 256×256 em JPEG dá algo entre 8 e 20 KB depois do base64.
   15 KB é o meio do caminho. */
const FOTO = "data:image/jpeg;base64," + "R".repeat(15000);
const AVATAR = "data:image/jpeg;base64," + "A".repeat(6000);

function fichaDeTeste(nome, extra) {
  const ficha = {
    nome,
    classe: "Combatente",
    origem: "Militar",
    schemaVersion: 2,
    atributos: ["FOR", "AGI", "INT", "PRE", "VIG"].map((sigla, i) => ({
      id: "a" + i, nome: sigla, sigla, valor: 1 + (i % 3), dado: "d20",
    })),
    status: [
      { id: "s1", nome: "Vida", atual: 20, maximo: 30 },
      { id: "s2", nome: "Esforço", atual: 5, maximo: 8 },
      { id: "s3", nome: "Sanidade", atual: 12, maximo: 12 },
    ],
    /* Perícias, inventário e anotações são o volume real de uma ficha
       em uso. Sem eles a medição só provaria que uma ficha vazia é
       barata. */
    pericias: Array.from({ length: 30 }, (_, i) => ({
      id: "p" + i, nome: "Perícia " + i, bonus: i % 5, atributoId: "a" + (i % 5), dadosExtras: [],
    })),
    inventario: {
      limite: 20,
      itens: Array.from({ length: 25 }, (_, i) => ({
        id: "i" + i, tipo: "item", nome: "Item " + i, categoria: "Geral",
        peso: 1, descricao: "Descrição razoavelmente comprida do item número " + i + ".",
      })),
    },
    anotacoes: {
      pastas: [{ id: "f1", nome: "Diário", notas: [
        { id: "n1", titulo: "Sessão 1", conteudo: "x".repeat(1200) },
      ] }],
      soltas: [],
    },
    habilidades: [],
    rituais: { nomeSecao: "Rituais", rotulos: {}, lista: [] },
  };

  /* A ficha grande: anotações de verdade, das que passaram a caber
     depois da v2.15 e que agora moram em vários blocos. */
  if (extra) {
    ficha.anotacoes.pastas[0].notas = Array.from({ length: extra }, (_, i) => ({
      id: "n" + i, titulo: "Sessão " + i, conteudo: "Registro de campo. ".repeat(1000),
    }));
  }

  return ficha;
}

function montarMesa() {
  ambiente.limpar();
  setupRama();
  gerarPepper();

  const contas = [];

  for (let i = 0; i < CONTAS; i++) {
    const login = "agente" + String(i).padStart(2, "0");
    criarUsuario(login, "Agente " + i, "senha-de-teste");
    const r = chamarMedindo(globalThis, { acao: "login", usuario: login, senha: "senha-de-teste" }).dados;
    contas.push({ login, token: r.token, id: r.agente.id, personagens: [] });
  }

  const como = (c) => (corpo) => chamarMedindo(globalThis, Object.assign({ token: c.token }, corpo)).dados;

  /* Avatar em metade das contas: a lista de participantes e o editor de
     membros carregam avatar, e sem nenhum o custo some da medição. */
  contas.forEach((c, i) => { if (i % 2 === 0) como(c)({ acao: "salvar_perfil", dados: { avatar: AVATAR } }); });

  /* Três campanhas: a primeira grande, com quase todo mundo; a segunda
     pequena, de duas pessoas. */
  const mestre = contas[0];
  const campanhas = [];
  for (let i = 0; i < 3; i++) {
    const r = como(mestre)({ acao: "criar_campanha", dados: { sistema: "ordem", nome: "Mesa " + i } });
    campanhas.push(r.dados.id);
  }

  como(mestre)({
    acao: "salvar_participantes",
    campanhaId: campanhas[0],
    membros: contas.slice(1, 8).map((c) => ({ userId: c.id, papel: "jogador" })),
  });
  como(mestre)({
    acao: "salvar_participantes",
    campanhaId: campanhas[1],
    membros: contas.slice(8, 10).map((c) => ({ userId: c.id, papel: "jogador" })),
  });

  contas.forEach((c) => {
    for (let k = 0; k < FICHAS_POR_CONTA; k++) {
      const r = como(c)({ acao: "criar_personagem", dados: fichaDeTeste(c.login + " #" + k) });
      c.personagens.push(r.dados.id);
      como(c)({ acao: "salvar_foto", personagemId: r.dados.id, imagem: FOTO });
    }
  });

  /* A primeira ficha de cada jogador entra na Mesa 0; a Mesa 1 fica com
     duas fichas. */
  contas.slice(0, 8).forEach((c) => {
    como(c)({ acao: "vincular_personagem", campanhaId: campanhas[0], personagemId: c.personagens[0] });
  });
  contas.slice(8, 10).forEach((c) => {
    como(c)({ acao: "vincular_personagem", campanhaId: campanhas[1], personagemId: c.personagens[0] });
  });

  /* Uma ficha grande de verdade: ~300 KB, vários blocos. */
  const dono = contas[3];
  const grande = como(dono)({ acao: "criar_personagem", dados: fichaDeTeste("Ficha grande", 15) });
  const fichaGrande = grande.dados.id;
  como(dono)({ acao: "salvar_foto", personagemId: fichaGrande, imagem: FOTO });

  /* Histórico de verdade: uma campanha que já jogou algumas sessões. */
  for (let i = 0; i < ROLAGENS; i++) {
    const autor = contas[i % 8];
    como(autor)({
      acao: "registrar_rolagem",
      campanhaId: campanhas[0],
      rolagemId: "rolagem-" + String(i).padStart(6, "0"),
      personagemId: autor.personagens[0],
      tipo: "pericia",
      nome: "Percepção",
      dados: { formula: "1d20+3", total: 14, dados: [11], modificador: 3 },
    });
  }

  /* Homebrew: cada conta com alguns registros. */
  contas.forEach((c) => {
    for (let k = 0; k < 4; k++) {
      como(c)({ acao: "salvar_homebrew", dados: { tipo: "item", nome: "Coisa " + k, peso: 1, descricao: "y".repeat(300) } });
    }
  });

  return { contas, campanhas, mestre, como, fichaGrande };
}

/* =====================================================================
   O MEDIDOR
   ===================================================================== */

const resultados = [];
/* `--rastro "trecho do rótulo"` (v2.46): lista cada chamada ao Sheets dos
   cenários cujo rótulo contém o trecho — aba, método e faixa. */
const RASTRO = argumento("--rastro", "");

function medir(rotulo, conta, corpo, opcoes) {
  const o = opcoes || {};
  /* Cache vazio: o Google descarta entradas quando quer, e a primeira
     pessoa a abrir a tela depois disso paga o caminho inteiro. */
  if (o.cacheVazio) ambiente.cache.clear();

  ambiente.contador.zerar();
  const rastrear = RASTRO && rotulo.indexOf(RASTRO) >= 0 && ambiente.ligarRastro;
  if (rastrear) ambiente.ligarRastro();
  const r = chamarMedindo(globalThis, Object.assign({ token: conta.token }, corpo));
  const c = ambiente.contador.instantaneo();
  if (rastrear) {
    escrever("## " + rotulo);
    ambiente.tirarRastro().forEach((x) => escrever("   " + x.metodo + "(" + x.aba +
      (x.linha ? " L" + x.linha + "x" + x.nl + " C" + x.coluna + "x" + x.nc : "") + (x.faixas ? " " + x.faixas + " faixas" : "") + ")"));
  }

  resultados.push({
    rotulo,
    chamadas: c.chamadasSheets,
    celulas: c.celulasLidas + c.celulasEscritas,
    planilhaBytes: c.bytesLidos + c.bytesEscritos,
    bytes: r.bytes,
    ok: r.dados && r.dados.ok !== false,
  });

  return r.dados;
}

/* A mesma leitura com OUTRA pessoa excluindo algo antes de cada ida à
   planilha: quanto custa no pior ponto, e em quantos nada precisou ser
   relido. As chamadas da outra pessoa ficam fora da conta. */
const noMeio = [];
function medirNoMeio(rotulo, conta, corpo, outra) {
  const folhas = ambiente.planilha.folhas.map((f) => [f, f.linhas.map((l) => l.slice()), f.maxLinhas]);
  const voltar = () => { ambiente.removerGanchos(); ambiente.novaExecucao(); ambiente.cache.clear(); folhas.forEach(([f, linhas, max]) => { f.linhas = linhas.map((l) => l.slice()); f.maxLinhas = max; }); };
  const ler = () => { ambiente.contador.zerar(); const r = chamarMedindo(globalThis, Object.assign({ token: conta.token }, corpo)).dados; return { ok: r.ok, chamadas: ambiente.contador.chamadasSheets, bytes: ambiente.contador.bytesLidos }; };
  voltar();
  const paz = ler(), pontos = [];
  for (let vez = 1; vez < 200; vez++) {
    voltar(); let entrou = false;
    ambiente.antesDe({ metodo: "getValues", vez }, () => {
      entrou = true;
      const minha = globalThis._EXEC, ate = ambiente.contador.instantaneo(); globalThis._EXEC = null;
      const r = chamarMedindo(globalThis, Object.assign({ token: outra[0].token }, outra[1])).dados;
      globalThis._EXEC = minha; Object.keys(ate).forEach((k) => { if (k !== "chamadasSheets") ambiente.contador[k] = ate[k]; });
      if (!r.ok) throw new Error(outra[1].acao + " recusou: " + r.erro);
    });
    const r = ler(); if (!entrou) break; pontos.push(r);
  }
  voltar();
  const pior = pontos.reduce((a, b) => (b.chamadas > a.chamadas ? b : a), pontos[0]);
  noMeio.push({ rotulo, paz, pior, pontos: pontos.length, iguais: pontos.filter((p) => p.chamadas <= paz.chamadas).length, falhas: pontos.filter((p) => !p.ok).length });
}

escrever("\nMontando a mesa: " + CONTAS + " contas, " +
  (CONTAS * FICHAS_POR_CONTA + 1) + " fichas com foto, 3 campanhas, " +
  ROLAGENS + " rolagens…");

const mesa = montarMesa();
const mestre = mesa.mestre;
const jogador = mesa.contas[3];
const forasteiro = mesa.contas[19];

/* Compartilhamento (v2.44): a segunda ficha do jogador, com uma conta
   como Editor e outra como Leitor. Numa versão sem compartilhamento os
   cenários que dependem disso aparecem como recusados. */
const editor = mesa.contas[4];
const leitor = mesa.contas[5];
const fichaCompartilhada = jogador.personagens[1];
{
  const l = mesa.como(jogador)({ acao: "listar_compartilhamentos", personagemId: fichaCompartilhada });
  if (l && l.ok) {
    mesa.como(jogador)({ acao: "salvar_compartilhamentos", personagemId: fichaCompartilhada, versao: l.dados.versao,
      acessos: [{ userId: editor.id, papel: "editor" }, { userId: leitor.id, papel: "leitor" }] });
  }
}

/* Pede e exige: um cenário mal montado mediria uma recusa. */
const certo = (conta, corpo) => {
  const r = mesa.como(conta)(corpo);
  if (!r || !r.ok) throw new Error(corpo.acao + " recusou ao montar: " + (r && r.erro));
  return r;
};
let nOperacao = 0;
const operacao = () => "op-medida-" + String(++nOperacao).padStart(6, "0");
const idDePasta = (n) => "hb-" + String(n).padStart(8, "0") + "-0000-4000-8000-000000000000";

if (GRANDE) {
  for (let i = 0; i < 57; i++) {
    const p = certo(jogador, { acao: "criar_personagem", dados: fichaDeTeste("Da conta grande #" + i) }).dados.id;
    certo(jogador, { acao: "salvar_foto", personagemId: p, imagem: FOTO });
    jogador.personagens.push(p);
  }
  for (let i = 0; i < 300; i++) certo(jogador, { acao: "salvar_homebrew", dados: { tipo: "item", nome: "Criação " + i, peso: 1, descricao: "y".repeat(300) } });
  for (let i = 0; i < 27; i++) {
    const c = certo(mestre, { acao: "criar_campanha", dados: { sistema: "ordem", nome: "Outra mesa " + i } }).dados.id;
    certo(mestre, { acao: "salvar_participantes", campanhaId: c, membros: [{ userId: jogador.id, papel: "jogador" }] });
  }
}

const COM_SERVICO = Deno.args.includes("--servico-avancado");
if (COM_SERVICO) ambiente.servicoAvancado.ligar();

escrever("Medindo…\n");

/* --------- as telas que a pessoa abre --------- */

medir("sessao (toda página abre com uma)", jogador, { acao: "sessao" });
medir("resumo (tela inicial)", jogador, { acao: "resumo" });
medir("listar_personagens (meus personagens)", jogador, { acao: "listar_personagens" });
medir("ler_personagem (ficha pequena)", jogador, { acao: "ler_personagem", personagemId: jogador.personagens[0] });
medir("ler_personagem (ficha de 300 KB)", jogador, { acao: "ler_personagem", personagemId: mesa.fichaGrande });
medir("ler_foto (abrir ficha)", jogador, { acao: "ler_foto", personagemId: jogador.personagens[0] });
medir("listar_campanhas", jogador, { acao: "listar_campanhas" });
medir("listar_homebrew (biblioteca)", jogador, { acao: "listar_homebrew", escopo: "meus" });

/* --------- a mesa --------- */

medir("ler_campanha (mestre)", mestre, { acao: "ler_campanha", campanhaId: mesa.campanhas[0] });
medir("listar_personagens_campanha — 8 fichas", mestre,
  { acao: "listar_personagens_campanha", campanhaId: mesa.campanhas[0] });
medir("listar_personagens_campanha — 8 fichas, cache vazio", mestre,
  { acao: "listar_personagens_campanha", campanhaId: mesa.campanhas[0] }, { cacheVazio: true });
medir("listar_personagens_campanha — 2 fichas", mestre,
  { acao: "listar_personagens_campanha", campanhaId: mesa.campanhas[1] });
medir("sincronizar_campanha (nada mudou)", mestre,
  { acao: "sincronizar_campanha", campanhaId: mesa.campanhas[0] });
medir("sincronizar_campanha (cache vazio)", mestre,
  { acao: "sincronizar_campanha", campanhaId: mesa.campanhas[0] }, { cacheVazio: true });
medir("listar_rolagens — 1ª página de 1500", mestre,
  { acao: "listar_rolagens", campanhaId: mesa.campanhas[0], limite: 25 });
/* A décima página do jeito que CADA versão pagina: a v2.15 por posição
   ("pule 225"), a v2.16 por cursor. É a mesma ação de quem usa — rolar
   o histórico até a décima página —, medida como ela realmente
   acontece. */
function decimaPagina() {
  const primeira = chamarMedindo(globalThis, {
    token: mestre.token, acao: "listar_rolagens", campanhaId: mesa.campanhas[0], limite: 25,
  }).dados;

  if (!primeira.dados || !primeira.dados.proximo) {
    return { acao: "listar_rolagens", campanhaId: mesa.campanhas[0], limite: 25, pulo: 225 };
  }

  let cursor = primeira.dados.proximo;
  for (let i = 0; i < 8; i++) {
    const r = chamarMedindo(globalThis, {
      token: mestre.token, acao: "listar_rolagens", campanhaId: mesa.campanhas[0], limite: 25, cursor,
    }).dados;
    if (!r.dados || !r.dados.proximo) break;
    cursor = r.dados.proximo;
  }
  return { acao: "listar_rolagens", campanhaId: mesa.campanhas[0], limite: 25, cursor };
}

medir("listar_rolagens — página 10", mestre, decimaPagina());

/* --------- fichas compartilhadas (v2.44) --------- */

medir("ler_personagem (Editor, ficha compartilhada)", editor, { acao: "ler_personagem", personagemId: fichaCompartilhada });
medir("acesso_personagem (Leitor, a vigia da ficha)", leitor, { acao: "acesso_personagem", personagemId: fichaCompartilhada });
medir("listar_compartilhados_comigo (Leitor)", leitor, { acao: "listar_compartilhados_comigo" });
medir("LOTE: abrir ficha compartilhada (Editor)", editor, {
  acao: "lote",
  pedidos: [
    { acao: "sessao" },
    { acao: "ler_personagem", personagemId: fichaCompartilhada },
    { acao: "ler_foto", personagemId: fichaCompartilhada },
    { acao: "listar_campanhas" },
  ],
});
medir("listar_usuarios (editor de participantes)", mestre, { acao: "listar_usuarios" });
medir("listar_documentos", mestre, { acao: "listar_documentos", campanhaId: mesa.campanhas[0] });
medir("listar_combates", mestre, { acao: "listar_combates", campanhaId: mesa.campanhas[0] });

/* --------- gravações --------- */

/* Duas gravações antes de medir: a terceira é a que mostra o custo de
   quem está JOGANDO — a ficha que já tem faixa de blocos para
   reaproveitar. A primeira de todas é sempre mais cara. */
function aquecerGravacao(conta, personagemId, quantas) {
  for (let i = 0; i < quantas; i++) {
    const lida = chamarMedindo(globalThis, { token: conta.token, acao: "ler_personagem", personagemId }).dados;
    chamarMedindo(globalThis, {
      token: conta.token, acao: "salvar_personagem", personagemId,
      rev: lida.rev, dados: lida.dados,
    });
  }
}

aquecerGravacao(jogador, jogador.personagens[0], 2);

const fichaViva = chamarMedindo(globalThis, {
  token: jogador.token, acao: "ler_personagem", personagemId: jogador.personagens[0],
}).dados;

medir("salvar_personagem (ficha pequena)", jogador, {
  acao: "salvar_personagem", personagemId: jogador.personagens[0],
  rev: fichaViva.rev, dados: fichaViva.dados,
});

aquecerGravacao(jogador, mesa.fichaGrande, 2);

const grandeViva = chamarMedindo(globalThis, {
  token: jogador.token, acao: "ler_personagem", personagemId: mesa.fichaGrande,
}).dados;

medir("salvar_personagem (ficha de 300 KB)", jogador, {
  acao: "salvar_personagem", personagemId: mesa.fichaGrande,
  rev: grandeViva.rev, dados: grandeViva.dados,
});

medir("ajustar_personagem (botão − do mestre)", mestre, {
  acao: "ajustar_personagem", personagemId: mesa.contas[3].personagens[0],
  alvo: "status", itemId: "s1", campo: "atual", valor: 18,
});

medir("registrar_rolagem (com 1500 no histórico)", jogador, {
  acao: "registrar_rolagem", campanhaId: mesa.campanhas[0],
  rolagemId: "rolagem-medida-000001", personagemId: jogador.personagens[0],
  tipo: "ataque", nome: "Faca", dados: { formula: "1d20", total: 9, dados: [9] },
});

medir("salvar_foto", jogador, {
  acao: "salvar_foto", personagemId: jogador.personagens[0], imagem: FOTO,
});

/* --------- as imagens sob demanda, se esta versão tiver --------- */

const temFotos = typeof rotaDe === "function" && !!rotaDe("ler_fotos");

if (temFotos) {
  const daMesa = chamarMedindo(globalThis, {
    token: mestre.token, acao: "listar_personagens_campanha", campanhaId: mesa.campanhas[0],
  }).dados.dados.map((p) => p.id);

  medir("ler_fotos (8 cartões da mesa)", mestre, { acao: "ler_fotos", personagemIds: daMesa });
  medir("ler_avatares (8 participantes)", mestre, {
    acao: "ler_avatares", userIds: mesa.contas.slice(0, 8).map((c) => c.id),
  });
}

/* --------- o lote --------- */

const temLote = typeof rotaDe === "function" && !!rotaDe("lote");

if (temLote) {
  medir("LOTE: abrir ficha (sessao+ficha+foto+campanhas)", jogador, {
    acao: "lote",
    pedidos: [
      { acao: "sessao" },
      { acao: "ler_personagem", personagemId: jogador.personagens[0] },
      { acao: "ler_foto", personagemId: jogador.personagens[0] },
      { acao: "listar_campanhas" },
    ],
  });

  medir("LOTE: abrir campanha (sessao+campanha+mesa)", mestre, {
    acao: "lote",
    pedidos: [
      { acao: "sessao" },
      { acao: "ler_campanha", campanhaId: mesa.campanhas[0] },
      { acao: "listar_personagens_campanha", campanhaId: mesa.campanhas[0] },
    ],
  });
}

/* --------- forasteiro: o custo de dizer não --------- */

medir("recusa a ficha alheia", forasteiro, {
  acao: "ler_personagem", personagemId: jogador.personagens[0],
});

/* --------- textos, imagens, biblioteca e pastas (Rodada 9A) ---------
   Montados só agora, para não mudar os números de cima. As linhas de duas
   contas ficam alternadas nas abas, como numa instalação de verdade. */
{
  const n = GRANDE ? { notas: 60, documentos: 30, imagens: 20, comImagem: 40, pastas: 12 } : { notas: 6, documentos: 4, imagens: 4, comImagem: 6, pastas: 3 };
  const GIF = "data:image/gif;base64," + "G".repeat(150000), MINI = "data:image/webp;base64," + "M".repeat(4000);
  const [M0, M1] = mesa.campanhas, ficha = jogador.personagens[0], refs = [], notas = [], documentos = [];
  if (COM_SERVICO) ambiente.servicoAvancado.desligar();

  for (let i = 0; i < n.notas; i++) [M0, M1].forEach((c) => { const x = certo(mestre, { acao: "salvar_nota_mestre", campanhaId: c, dados: { titulo: "Nota " + i, pasta: "Sessões", conteudo: "Registro. ".repeat(200) } }).dados.id; if (c === M0) notas.push(x); });
  for (let i = 0; i < n.documentos; i++) [M0, M1].forEach((c) => {
    const x = certo(mestre, { acao: "salvar_documento", campanhaId: c, dados: { nome: "Documento " + i, descricao: "Um papel.", visiveis: [] } }).dados.id;
    certo(mestre, { acao: "salvar_imagem_documento", campanhaId: c, documentoId: x, imagem: i === 1 ? GIF : FOTO });
    if (c === M0) documentos.push(x);
  });
  for (let i = 0; i < n.imagens; i++) [jogador, editor].forEach((c) => { const ref = "ref-medida-" + String(i).padStart(3, "0"); certo(c, { acao: "salvar_imagem_personagem", personagemId: c.personagens[0], ref, tipo: "item", nome: "Item " + i, imagem: FOTO }); if (c === jogador) refs.push(ref); });
  const criacoes = [];
  for (let i = 0; i < n.comImagem; i++) [jogador, editor].forEach((c) => {
    const x = certo(c, { acao: "salvar_homebrew", dados: { tipo: "item", nome: "Com imagem " + i, peso: 1, descricao: "z".repeat(300) } }).dados.id;
    /* As últimas, uma em cada cinco, são GIFs: só eles passam de uma célula. */
    certo(c, { acao: "salvar_imagem_criatura", criaturaId: x, imagem: i >= n.comImagem * 0.8 ? GIF : FOTO, miniatura: MINI }); if (c === jogador) criacoes.push(x);
  });
  const deFichas = [], daBiblioteca = [];
  for (let i = 0; i < n.pastas; i++) {
    deFichas.push(certo(jogador, { acao: "criar_pasta", nome: "Pasta " + i }).dados.id);
    daBiblioteca.push(idDePasta(i)); certo(jogador, { acao: "organizar_homebrew", operacaoId: operacao(), pedido: { tipo: "criar_pasta", pasta: { id: idDePasta(i), nome: "Pasta " + i }, para: "" } });
  }
  jogador.personagens.forEach((p, i) => { if (i % 2) certo(jogador, { acao: "organizar_personagens", operacaoId: operacao(), pedido: { tipo: "mover", item: "c:" + p, de: null, para: deFichas[i % n.pastas] } }); });
  if (COM_SERVICO) ambiente.servicoAvancado.ligar();

  const fotos = jogador.personagens.slice(0, 40);
  medir("listar_personagens (com pastas)", jogador, { acao: "listar_personagens" });
  medir("ler_fotos (as da lista: " + fotos.length + ")", jogador, { acao: "ler_fotos", personagemIds: fotos });
  medir("listar_imagens_personagem", jogador, { acao: "listar_imagens_personagem", personagemId: ficha });
  medir("ler_imagens_personagem (" + refs.length + ")", jogador, { acao: "ler_imagens_personagem", personagemId: ficha, refs });
  medir("ler_imagens_personagem (uma)", jogador, { acao: "ler_imagens_personagem", personagemId: ficha, refs: refs.slice(0, 1) });
  medir("listar_notas_mestre (" + n.notas + ")", mestre, { acao: "listar_notas_mestre", campanhaId: M0 });
  medir("ler_imagem_documento", mestre, { acao: "ler_imagem_documento", campanhaId: M0, documentoId: documentos[2] });
  medir("ler_imagem_documento (GIF, várias células)", mestre, { acao: "ler_imagem_documento", campanhaId: M0, documentoId: documentos[1] });
  medir("biblioteca_homebrew", jogador, { acao: "biblioteca_homebrew" });
  medir("biblioteca_homebrew, cache vazio", jogador, { acao: "biblioteca_homebrew" }, { cacheVazio: true });
  medir("biblioteca_homebrew (públicas)", jogador, { acao: "biblioteca_homebrew", area: "publicas" });
  const comuns = criacoes.slice(0, Math.ceil(n.comImagem * 0.8));
  medir("ler_miniaturas_homebrew (" + comuns.length + ")", jogador, { acao: "ler_miniaturas_homebrew", ids: comuns });
  medir("ler_miniaturas_homebrew (" + criacoes.length + ", " + (criacoes.length - comuns.length) + " de GIFs)", jogador, { acao: "ler_miniaturas_homebrew", ids: criacoes });

  medir("ler_homebrew", jogador, { acao: "ler_homebrew", homebrewId: criacoes[0] });

  const nova = medir("salvar_homebrew (criar)", jogador, { acao: "salvar_homebrew", operacaoId: operacao(), tentativa: 1, dados: { tipo: "item", nome: "=Luz do Farol", peso: 1, descricao: "z".repeat(300) } });
  medir("salvar_homebrew (editar)", jogador, { acao: "salvar_homebrew", operacaoId: operacao(), tentativa: 1, dados: { id: nova.dados.id, tipo: "item", nome: "0042", peso: 1, descricao: "z".repeat(300) } });
  medir("criar_pasta (Personagens)", jogador, { acao: "criar_pasta", nome: "=Arquivo" });
  medir("renomear_pasta (Personagens)", jogador, { acao: "renomear_pasta", pastaId: deFichas[0], nome: "0042" });
  medir("mover um personagem para uma pasta", jogador, { acao: "organizar_personagens", operacaoId: operacao(), pedido: { tipo: "mover", item: "c:" + jogador.personagens[0], de: null, para: deFichas[1] } });
  medir("biblioteca: mover " + criacoes.length + " criações", jogador, { acao: "organizar_homebrew", operacaoId: operacao(), pedido: { tipo: "mover", itens: criacoes.map((x) => "c:" + x), para: daBiblioteca[1] } });
  medir("salvar_nota_mestre (editar)", mestre, { acao: "salvar_nota_mestre", campanhaId: M0, dados: { id: notas[1], titulo: "+2 de Defesa", pasta: "Sessões", conteudo: "- uma lista" } });
  medir("salvar_documento (editar)", mestre, { acao: "salvar_documento", campanhaId: M0, dados: { id: documentos[2], nome: "001/2026", descricao: "Um papel.", visiveis: [] } });
  medir("salvar_campanha", mestre, { acao: "salvar_campanha", campanhaId: M1, dados: { nome: "-1 de Penalidade", descricao: "x" } });
  medir("salvar_perfil (nome)", jogador, { acao: "salvar_perfil", dados: { nome: "'Relíquias" } });

  if (Deno.args.includes("--no-meio")) {
    const daMesa = jogador.personagens[0], vizinha = mesa.contas[2], dele = vizinha.personagens[1];
    const semAFicha = [vizinha, { acao: "excluir_personagem", personagemId: dele }], semAMesa = [mestre, { acao: "excluir_campanha", campanhaId: M0 }];
    medirNoMeio("ler_foto", jogador, { acao: "ler_foto", personagemId: ficha }, semAFicha);
    medirNoMeio("ler_fotos (" + fotos.length + ")", jogador, { acao: "ler_fotos", personagemIds: fotos }, semAFicha);
    medirNoMeio("listar_personagens", jogador, { acao: "listar_personagens" }, semAFicha);
    medirNoMeio("ler_personagem", jogador, { acao: "ler_personagem", personagemId: daMesa }, semAFicha);
    medirNoMeio("ler_personagem (Editor, ficha compartilhada)", editor, { acao: "ler_personagem", personagemId: fichaCompartilhada }, semAFicha);
    medirNoMeio("listar_personagens_campanha — 8 fichas", mestre, { acao: "listar_personagens_campanha", campanhaId: M0 }, semAFicha);
    medirNoMeio("ler_imagens_personagem (" + refs.length + ")", editor, { acao: "ler_imagens_personagem", personagemId: editor.personagens[0], refs }, [jogador, { acao: "excluir_imagem_personagem", personagemId: ficha, ref: refs[0] }]);
    medirNoMeio("listar_campanhas", mestre, { acao: "listar_campanhas" }, semAMesa);
    medirNoMeio("ler_campanha", mestre, { acao: "ler_campanha", campanhaId: M1 }, semAMesa);
    medirNoMeio("listar_notas_mestre", mestre, { acao: "listar_notas_mestre", campanhaId: M1 }, [mestre, { acao: "excluir_nota_mestre", campanhaId: M0, notaId: notas[0] }]);
    medirNoMeio("ler_imagem_documento", mestre, { acao: "ler_imagem_documento", campanhaId: M0, documentoId: documentos[2] }, [mestre, { acao: "excluir_documento", campanhaId: M0, documentoId: documentos[0] }]);
    medirNoMeio("biblioteca_homebrew", editor, { acao: "biblioteca_homebrew" }, [jogador, { acao: "excluir_homebrew", homebrewId: criacoes[0] }]);
    medirNoMeio("ler_miniaturas_homebrew (" + comuns.length + ")", jogador, { acao: "ler_miniaturas_homebrew", ids: comuns.slice(1) }, [jogador, { acao: "excluir_homebrew", homebrewId: criacoes[0] }]);
  }
}

/* =====================================================================
   RELATÓRIO
   ===================================================================== */

function alinhar(texto, largura) {
  const t = String(texto);
  return t.length >= largura ? t : t + " ".repeat(largura - t.length);
}
function direita(texto, largura) {
  const t = String(texto);
  return t.length >= largura ? t : " ".repeat(largura - t.length) + t;
}
function kb(bytes) {
  if (bytes < 1024) return bytes + " B";
  return (bytes / 1024).toFixed(1) + " KB";
}

escrever(alinhar("operação", 46) + direita("chamadas", 9) + direita("da planilha", 13) + direita("resposta", 11));
escrever("-".repeat(79));

resultados.forEach((r) => {
  escrever(
    alinhar(r.rotulo, 46) +
    direita(r.chamadas, 9) +
    direita(kb(r.planilhaBytes), 13) +
    direita(kb(r.bytes), 11) +
    (r.ok ? "" : "   (recusada)")
  );
});

const total = resultados.reduce((s, r) => s + r.chamadas, 0);
const daPlanilha = resultados.reduce((s, r) => s + r.planilhaBytes, 0);

escrever("-".repeat(79));
escrever(alinhar("TOTAL", 46) + direita(total, 9) + direita(kb(daPlanilha), 13));

escrever("");
if (noMeio.length) {
  escrever(alinhar("com outra pessoa excluindo no meio", 46) + direita("em paz", 14) + direita("no pior ponto", 18) + direita("sem reler", 14));
  escrever("-".repeat(92));
  noMeio.forEach((r) => escrever(alinhar(r.rotulo, 46) + direita(r.paz.chamadas + " / " + kb(r.paz.bytes), 14) + direita(r.pior.chamadas + " / " + kb(r.pior.bytes), 18) +
    direita(r.iguais + " de " + r.pontos, 14) + (r.falhas ? "   (" + r.falhas + " recusadas)" : "")));
  escrever("");
}

escrever("chamadas   = viagens ao serviço do Sheets");
escrever("da planilha = dados que atravessaram entre o Sheets e o script");
escrever("resposta   = o que o navegador baixou");
escrever("Isto NAO mede tempo nem capacidade. Ver docs/PERFORMANCE.md.");
escrever("");

/* =====================================================================
   COMPARAÇÃO
   ---------------------------------------------------------------------
   `--comparar arquivo.json` põe lado a lado a medição de agora e a de
   antes, casadas pelo rótulo. Rótulo que só existe de um lado aparece
   como novo ou como ausente — mudar o nome de um cenário não pode
   parecer melhoria.
   ===================================================================== */

if (Deno.args.includes("--comparar")) {
  const caminho = argumento("--comparar", "");
  const antes = JSON.parse(await Deno.readTextFile(caminho));
  const porRotulo = {};
  antes.forEach((r) => { porRotulo[r.rotulo] = r; });

  escrever("ANTES → DEPOIS  (" + caminho + ")");
  escrever(alinhar("operação", 46) + direita("chamadas", 14) + direita("da planilha", 20) + direita("resposta", 20));
  escrever("-".repeat(100));

  resultados.forEach((r) => {
    const a = porRotulo[r.rotulo];
    if (!a) {
      escrever(alinhar(r.rotulo, 46) + direita("(novo) " + r.chamadas, 14) +
        direita(kb(r.planilhaBytes), 20) + direita(kb(r.bytes), 20));
      return;
    }
    escrever(
      alinhar(r.rotulo, 46) +
      direita(a.chamadas + " → " + r.chamadas, 14) +
      direita(kb(a.planilhaBytes) + " → " + kb(r.planilhaBytes), 20) +
      direita(kb(a.bytes) + " → " + kb(r.bytes), 20)
    );
  });

  const ausentes = antes.filter((a) => !resultados.some((r) => r.rotulo === a.rotulo));
  ausentes.forEach((a) => escrever(alinhar(a.rotulo, 46) + direita("(não medido agora)", 54)));
  escrever("");
}

/* Saída legível por máquina, para comparar duas versões sem olho no
   olho. Guardada em arquivo só quando pedida. */
if (Deno.args.includes("--json")) {
  const destino = argumento("--json", "medicao.json");
  await Deno.writeTextFile(destino, JSON.stringify(resultados, null, 2));
  escrever("Gravado em " + destino + "\n");
}
