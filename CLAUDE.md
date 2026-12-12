# R.A.M.A. — instruções para o Claude

Site estático (HTML, CSS e JavaScript puro, sem build) com backend em Google
Apps Script (`backend/*.gs`) e uma planilha como banco. Respostas e relatórios
para a pessoa: **em português**.

## Fluxo de trabalho: a entrega em desenvolvimento

Os pedidos se acumulam numa **entrega aberta** até a pessoa dizer “fecha essa
versão” (ou equivalente: “fecha a versão”, “pode fechar”, “gera a versão”). O
estado da entrega mora em [`docs/ENTREGA.md`](docs/ENTREGA.md) — é dali que uma
conversa nova continua o trabalho, sem depender do histórico do chat.

1. **Antes de trabalhar**: leia `docs/ENTREGA.md` e rode `git status` /
   `git diff --stat`. Confira se as alterações presentes batem com o registro;
   o que não estiver lá pode ser trabalho de outra pessoa ou de outra conversa
   — preserve e pergunte se precisar mexer.
2. **A cada pedido**: implemente, faça as verificações pertinentes (testes do
   terminal, navegador pelo servidor local) e atualize `docs/ENTREGA.md`.
   Diga à pessoa **como testar** (qual conta, qual tela, o que observar).
3. **O registro acumula**: o comportamento implementado, as pendências, o que
   foi verificado, o que depende do teste da pessoa e as mudanças de backend
   (arquivos `.gs` a atualizar no Apps Script, `setupRama`, propriedades).
   Consolide itens repetidos; ideias abandonadas e alterações revertidas saem do
   resumo. Guarde referências a arquivos e decisões, nunca diffs inteiros.
4. **“Fecha essa versão”**:
   - confira o conjunto efetivo (`git status`, `git diff`) contra o registro;
     se não houver mudança nenhuma desde o último fechamento, diga isso e **não**
     crie versão vazia;
   - resolva o que for recuperável (testes quebrados, sobras de depuração,
     documentação desatualizada); o que não der, explique antes de fechar;
   - classifique sozinho, pela política do comentário de `js/versao.js`, o
     **efeito coletivo** das mudanças efetivas desde a versão pública anterior
     (major, minor ou revisão — nunca a maior mudança isolada, nunca pelo
     volume). Agrupe as partes de uma mesma funcionalidade antes de contar
     evoluções (pedidos, arquivos e telas não contam); com cinco ou mais
     evoluções independentes de nível minor, reavalie explicitamente se o
     conjunto chega a major — sem promoção automática — e escreva a
     conclusão. Calcule o número com `RAMAVersion.proxima(numero, classe)`:
     formato `X.Y`, revisão em letras (`10.2a`); antigos `X.Y.Z` valem como
     posição da revisão (9.26.0 → 9.26a / 9.27 / 10.0). Não pergunte o nível
     à pessoa; justifique a classe em poucas linhas no resumo do fechamento;
   - escreva **um único** registro em `js/versao.js` para a entrega inteira:
     codinome inédito (`grep -c '"NOME"' js/versao.js` tem de dar 0 antes de
     gravar) e a **data real do dia**;
   - **com comentário** — `Fecha a versão com comentário "<mensagem>"` (ou
     equivalente): grave a mensagem **literal** em `notaDev` desse registro
     novo, fora de `mudancas` (parágrafos, aspas e acentos como vieram; quebras
     de linha como `\n` na string). Não resuma, não corrija, não traduza. Sem
     comentário, o registro sai sem `notaDev` — nunca copie a nota de uma
     versão anterior. A nota não muda a classe nem o número da versão. A tela
     mostra «Nota do dev» no aviso de atualização e no cartão da versão;
   - a nota da versão no README (seção “Atualizar o backend”, dizendo se só o
     site muda ou quais `.gs` atualizar) e a linha “o que a pessoa vê: vX” na
     seção Versionamento;
   - commit local só com os arquivos e trechos da entrega, mensagem
     `vNÚMERO CODINOME: resumo` (o número público, ex.: `v9.27`) terminando em
     `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`;
   - marque a entrega como fechada em `docs/ENTREGA.md` (versão, commit, data)
     — esse arquivo entra no próprio commit.
5. **O pedido seguinte** abre uma entrega nova: zere `docs/ENTREGA.md` a partir
   do modelo que está nele.

**Só a versão pública é nossa**: identificadores de desenvolvimento (nomes,
números, sufixos, referências a commits de dev) são da pessoa — não criar,
atualizar, automatizar nem padronizar.

**Durante uma entrega aberta**: nada de commit, nenhum registro em
`js/versao.js`, nenhum codinome — terminar uma tarefa não fecha a entrega. Só
uma instrução explícita da pessoa abre exceção. O fechamento autoriza o commit;
**push, deploy e publicação** precisam de autorização própria.

Mudança de dados (schema da ficha, `versaoFormato`, formato de armazenamento)
acompanha a mudança que a exigiu e fica registrada na entrega. Os números das
versões já publicadas nunca mudam.

## Testar localmente

- **A pessoa**: duplo clique em `Abrir testes.cmd` (raiz). Abre o servidor
  simulado em `http://localhost:8124/__testes`, com contas fictícias (dona,
  editora, leitora, mestre) e dados guardados em `testes/dados-locais/`
  (fora do Git). `Restaurar dados de teste.cmd` volta ao conjunto inicial.
- **O Claude**, para verificar no navegador: `preview_start` com
  **`rama-medicao`** (porta 8125, dados só na memória, recomeça a cada partida
  — não mexe nos dados da pessoa). Entre por
  `http://localhost:8125/__entrar?conta=dona&para=/personagens/` (nunca digite
  senha). A conta `novata` tem o tutorial inicial pendente;
  `/__tutorial?conta=…&estado=pendente` devolve qualquer conta ao tutorial. Use **`rama-testes`** (porta 8124, os dados da pessoa) só quando ela
  pedir para ver algo nos dados dela — e não rode as duas na mesma porta.
- Arquivo do site mudou → atualizar a página basta. Arquivo `.gs` mudou → o
  servidor precisa ser reiniciado (os dados guardados continuam); diga isso à
  pessoa no retorno da tarefa.
- Pare servidores com `preview_stop`; nunca mate todos os processos `deno`.
- Testes do terminal: `deno run --allow-read testes/executar.js` (e os
  `testes/executar-*.js` da área tocada; Ajuda e tutoriais:
  `deno run --allow-read testes/executar-ajuda.js`; exportação em PDF/PNG:
  `deno run --allow-read testes/executar-exportar.js`; habilidades de classe
  Homebrew de Ordem: `deno run --allow-read testes/executar-habilidades-classe.js`; Personagens de Idade Variada (Ordem): `deno run --allow-read testes/executar-idade.js`; atributos, perícias e regras da Universal: `deno run --allow-read testes/executar-testes-universais.js`; efeitos com rolagem, Ninja Urbano e filtro de armas (Ordem): `deno run --allow-read testes/executar-rolagens-efeitos.js`; exceções, revisões e registros do sistema (Ordem): `deno run --allow-read testes/executar-revisoes.js`; console administrativo: `deno run --allow-read testes/executar-admin.js`; curso da Universal e avanço dos tutoriais: `deno run --allow-read testes/executar-tutorial-universal.js`; curso de Ordem Paranormal: `deno run --allow-read testes/executar-tutorial-ordem.js`; curso de BRUTAL: `deno run --allow-read testes/executar-tutorial-brutal.js`; regras da mesa sobre valores calculados (Ordem): `deno run --allow-read testes/executar-mesa-regras.js`; progressão personalizada (Universal): `deno run --allow-read testes/executar-progressao.js`); módulo compartilhado
  com o backend (perigos, hacking, viagens; `js/ordem/mesa-regras.js` → `backend/Ordem.gs`; `js/registros.js` → `backend/Codigo.gs`; `js/admin/comandos.js` → `backend/Admin.gs`) mudou → `deno run --allow-read
  --allow-write testes/copiar-modulo-gs.js js/ordem/viagens.js backend/Ordem.gs`;
  o ambiente de testes em si:
  `deno run --allow-run --allow-read --allow-write --allow-net --allow-env testes/executar-servidor-testes.js`.

## Regras do projeto

- Dados de teste sempre **sintéticos**. Nenhum segredo no frontend; nunca
  confie no frontend para autorização; nada de migração destrutiva.
- Preserve as quebras de linha dos arquivos que editar.
- Imagens novas em `assets/rituais`, `assets/criaturas` ou `assets/dados`:
  converter para WebP e regenerar o mapa (`python testes/otimizar-imagens.py
  --aplicar <pasta>` e `deno run --allow-read --allow-write
  testes/gerar-mapa-imagens.js`), sem esperar pedido. Símbolo de ritual novo:
  também `python testes/aparar-simbolos.py --aplicar` (margem transparente).
- Git: não apague `.git/packed-refs.lock` (o aviso de `pack-refs` depois do
  commit é inofensivo); evite `git stash`; nunca faça `amend` de commit que não
  seja seu.
