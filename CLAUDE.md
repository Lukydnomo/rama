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
  Homebrew de Ordem: `deno run --allow-read testes/executar-habilidades-classe.js`; Personagens de Idade Variada (Ordem): `deno run --allow-read testes/executar-idade.js`; atributos, perícias e regras da Universal: `deno run --allow-read testes/executar-testes-universais.js`; efeitos com rolagem, Ninja Urbano e filtro de armas (Ordem): `deno run --allow-read testes/executar-rolagens-efeitos.js`; exceções, revisões e registros do sistema (Ordem): `deno run --allow-read testes/executar-revisoes.js`; console administrativo: `deno run --allow-read testes/executar-admin.js`; curso da Universal e avanço dos tutoriais: `deno run --allow-read testes/executar-tutorial-universal.js`; curso de Ordem Paranormal: `deno run --allow-read testes/executar-tutorial-ordem.js`; curso de BRUTAL: `deno run --allow-read testes/executar-tutorial-brutal.js`; quem recebe a ação e quem saiu da campanha (BRUTAL): `deno run --allow-read testes/executar-brutal-saidas.js` (também com `--servico-avancado`; `--parte=srv|rec|tela` separa); regras da mesa sobre valores calculados (Ordem): `deno run --allow-read testes/executar-mesa-regras.js`; progressão personalizada (Universal): `deno run --allow-read testes/executar-progressao.js`; Hora de Aventura: `deno run --allow-read testes/executar-hda.js` e, para as telas, `deno run --allow-read testes/executar-hda-telas.js`, e para quem recebe cada efeito, `deno run --allow-read testes/executar-hda-acoes.js`; modo Edição da ficha Universal (rascunho, cancelar, concorrência): `deno run --allow-read testes/executar-edicao-universal.js`; cartão de item do inventário de Ordem: `deno run --allow-read testes/executar-ordem-item.js`; afinidade de cada aquisição de um poder repetível (Ordem): `deno run --allow-read testes/executar-afinidade-aquisicoes.js`; a ficha acompanhando a mesa da campanha (BRUTAL, Ordem 2, Hora de Aventura): `deno run --allow-read testes/executar-sincronia-fichas.js`; regras do Playtest Gamma (Ordem II): `deno run --allow-read testes/executar-ordem2-gamma.js`; usar um item, preparado, cura por teste ou ritual com a gravação parada no meio (Ordem II): `deno run --allow-read testes/executar-ordem2-itens.js` (também com `--servico-avancado`; `--parte=paradas|mesa` separa); ferramentas de cena que o Mestre monta (Ordem II): `deno run --allow-read testes/executar-ordem2-ferramentas-mestre.js`; quadro, pistas com documento, desafios e mesas antigas com missão pronta (Ordem II): `deno run --allow-read testes/executar-ordem2-procedimentos.js`; fichas antigas importadas do CRIS (o importador não existe mais, os dados sim): `deno run --allow-read testes/executar-fichas-importadas.js`; tela inicial de Personagens no celular (ordem manual, gestos, fila): `deno run --allow-read testes/executar-ordem-manual.js`; integridade da organização de Personagens (execução encerrada no meio, duas telas): `deno run --allow-read testes/executar-organizacao-integridade.js`; onde a organização guarda o que falta terminar, pedidos antigos, migração e pasta por sobreposição: `deno run --allow-read testes/executar-organizacao-registro.js`; quanto espaço a organização ocupa: `deno run --allow-read testes/executar-organizacao-crescimento.js`; biblioteca de Homebrew: `deno run --allow-read testes/executar-biblioteca-arvore.js` (a conta da árvore e a versão leve), `testes/executar-biblioteca-organizador.js`, `testes/executar-biblioteca-acervo.js` e `testes/executar-biblioteca-pagina.js` (a tela contra o servidor simulado), `testes/executar-biblioteca-servidor.js` (ações, permissões, instalação e custo), `testes/executar-biblioteca-integridade.js` (execução encerrada no meio), `testes/executar-biblioteca-decisoes.js` (pedidos antigos, o que foi excluído, o que foi conferido) `testes/executar-biblioteca-janelas.js` (as janelas com outra tela mexendo no meio), `testes/executar-biblioteca-avisos.js` (avisos antigos com “Tentar de novo”) e `testes/executar-biblioteca-repeticoes.js` (visibilidade de uma criação nova, imagem retirada, “Tentar de novo” na ficha, clientes de agora e da v10.0), as seis últimas também com `--servico-avancado`; pacotes de Homebrew encerrados no meio: `deno run --allow-read testes/executar-pacotes-integridade.js` (também com `--servico-avancado`); excluir uma conta pelo console: `deno run --allow-read testes/executar-conta-exclusao.js` (também com `--servico-avancado`; uma aba nova precisa de destino ali); textos que a planilha interpretaria (gravação, dados de antes, diagnóstico; uma coluna nova de número ou verdadeiro/falso entra em `numeros` ou `logicos`): `deno run --allow-read testes/executar-textos-planilha.js`, e leituras com outra conta mexendo no meio: `deno run --allow-read testes/executar-leituras-simultaneas.js` (as duas também com `--servico-avancado`); trocar ou tirar a foto com outra tela decidindo no meio: `deno run --allow-read testes/executar-foto.js` (também com `--servico-avancado`; `--custo` mede); criar uma ficha com a resposta perdida, nas janelas dos nove sistemas, a foto da criação, duplicar e o próximo goblin: `deno run --allow-read testes/executar-criacao.js` (também com `--servico-avancado`; uma janela de criação nova usa `RAMAUI.criacaoDeFicha` e entra em `SISTEMAS`); os avisos na tela (vários ao mesmo tempo, recolher, menus e janelas): `deno run --allow-read testes/executar-avisos-pilha.js`; importar uma ficha (sem campanha, ligações internas, resposta perdida) e as escolhas antigas dos Goblins: `deno run --allow-read testes/executar-importacao.js` (também com `--servico-avancado`); campanhas: `deno run --allow-read testes/executar-campanha-exclusao.js` (excluir até o fim, encerrada no meio, e as sobras antigas; uma aba que guarde ou cite campanha precisa dizer o destino em `campanha`, no `Dados.gs`), `testes/executar-campanha-simultaneas.js` (cada gravação com outra pessoa excluindo, tirando o acesso ou decidindo no meio; ações interrompidas entre várias fichas), `testes/executar-campanha-avisos.js` (os avisos e as janelas da página), `testes/executar-campanha-mesas.js` (as mesas dos sistemas com a resposta perdida) e `testes/executar-campanha-filas.js` (rolagens, ajustes rápidos e combate) e `testes/executar-campanha-desfechos.js` (rolagem atrasada depois de limpar, encerrar só o combate que estava à vista e o Desejo Obscuro na mesa e na ficha; `--parte=historico|encerrar|desejo` separa) e `testes/executar-campanha-marcas.js` (as marcas da atualização automática que o cache perdeu) e `testes/executar-campanha-lote.js` (as buscas da atualização numa requisição só, a volta da que falhou, na página e nas mesas dos sistemas, e as mesas acompanhando as fichas sem trocar quem recebe a ação; `--parte=lote|recuperacao|fichas|rolagens|limpeza|atividade|cache|manutencao|abertura` separa), as oito também com `--servico-avancado`); a imagem de quem está com a vez no combate: `deno run --allow-read testes/executar-imagem-do-turno.js` (também com `--servico-avancado`); módulo compartilhado
  com o backend (perigos, hacking, viagens; `js/ordem/mesa-regras.js` → `backend/Ordem.gs`; `js/registros.js` → `backend/Codigo.gs`; `js/admin/comandos.js` → `backend/Admin.gs`; `js/ordem-manual.js` → `backend/Codigo.gs`; `js/homebrew-arvore.js` e `js/homebrew-leve.js` → `backend/HomebrewBiblioteca.gs`) mudou → `deno run --allow-read
  --allow-write testes/copiar-modulo-gs.js js/ordem/viagens.js backend/Ordem.gs`;
  desempenho das campanhas (requisições e leituras, antes e depois de uma mudança): `testes/desempenho/`, ver o `LEIA-ME.md` de lá;
  o ambiente de testes em si:
  `deno run --allow-run --allow-read --allow-write --allow-net --allow-env testes/executar-servidor-testes.js`.

## Regras do projeto

- **Aventuras prontas ficam de fora.** O R.A.M.A. implementa regras, opções de personagem, criaturas, equipamentos, habilidades, geradores e ferramentas reutilizáveis. Aventuras e missões prontas não devem ser implementadas sem solicitação expressa do responsável pelo projeto.
  Ao incorporar livros, suplementos, Arquivos Secretos e playtests, avalie cada mecânica pela sua utilidade independente da narrativa original. Quando pertinente, disponibilize-a como uma ferramenta configurável pelo Mestre, desvinculada dos acontecimentos da aventura.
  Criaturas, NPCs, personagens prontos e outros conteúdos mecânicos provenientes de aventuras podem integrar o catálogo de forma independente.
  Essa diretriz não restringe a criação de campanhas, missões, cenas, documentos, pistas, desafios ou histórias próprias pelos usuários.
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
