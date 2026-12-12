# Entrega em desenvolvimento

O estado da entrega aberta — o que já foi feito desde a última versão publicada
e o que falta. O fluxo está no [CLAUDE.md](../CLAUDE.md): os pedidos se acumulam
aqui, sem commit e sem registro em `js/versao.js`, até a pessoa dizer “fecha
essa versão”. No fechamento, este arquivo vira o resumo da versão e entra no
commit; o pedido seguinte recomeça a partir do modelo no fim.

## Situação

- **Estado:** fechada — v10.0 TRILHA, 12/12/2026 (commit `v10.0 TRILHA`)
- **Base:** v9.28 GRISALHO (commit `ee93f84`)
- **Aberta em:** 02/12/2026
- **Classe:** major (ver Fechamentos).

## Pedidos desta entrega

### 1. Ficha Universal: contagem, referências, descrições, subperícias e regras em blocos (02/12/2026)

**Comportamento implementado**

- Módulo novo `js/testes-universais.js`: compõe, prevê e rola atributos, perícias e
  subperícias por um caminho só (a aba Perícias, os ataques e o PDF usam o mesmo).
- **Atributos:** "Como os dados contam" sempre à mostra, valendo para o dado e para a
  fórmula; a perícia sem fórmula usa a expressão efetiva do atributo, com a contagem
  dele, e soma bônus e dados uma vez, depois.
- **Referências:** `@FOR` (valor), `rolar(@FOR)`, `ultimo(@FOR)` e `@ATRIBUTO` (o
  vinculado), com um seletor para inserir. Sem resultado anterior, recusa e explica;
  círculos entre rolagens são recusados. Renomear e excluir atributo consideram todas.
- **Perícias:** descrição (o "?" no modo Normal, que nunca rola), subperícias com
  herdar/somar/substituir, duplicar (com ou sem subperícias), excluir a principal
  mostrando o impacto e podendo manter as subperícias como independentes.
- **Avançado…** (`js/paginas/ficha-regras-teste.js`, opcional): regras SE / SENÃO SE /
  SENÃO com E/OU e grupos, campos auxiliares com nomes livres, padrões compartilhados
  (vincular ou copiar) e exceções locais. Regra nova nasce desligada.
- Ataques oferecem subperícias ("Principal › Sub"); PDF/PNG com descrições e regras
  por extenso; importação, cópia e sincronização preservam os vínculos.

**Decisões**

- Schema **39**. Sobe também por um esquecimento da v9.28: `ordem.idade` e os efeitos de
  itens, habilidades e rituais entraram na ficha sem subir o número, e uma aba antiga
  poderia descartá-los ao gravar.
- O "último resultado" vive na página aberta; não é gravado.
- Condição incompleta: a regra inteira não roda (nem o SENÃO), com aviso.
- A trava de profundidade da exportação subiu de 12 para 20 níveis: os grupos de
  condições dentro de um padrão não passavam.

**Muda em fichas existentes**

- Perícia sem fórmula ligada a um atributo COM fórmula passa a rolar a fórmula do
  atributo (antes rolava só o campo de dado). Foi pedido.

**Verificado**

- `testes/executar-testes-universais.js` (novo, 66) com os exemplos e critérios do
  pedido; todas as `testes/executar*.js` e o servidor de testes sem falha.
- Navegador (`rama-medicao`, Lia): subperícia, regra do exemplo montada por cliques e
  rolada (10 + 1d4 + 1d6), salvar e reabrir, duplicar, padrão, seletor de ataque,
  nenhum sorteio em prévias e consultas; Legacy, Modern20 e 375 px sem estouro.

**Depende do teste da pessoa**

- Montar uma perícia simples, uma subperícia e uma regra do próprio sistema.

**Backend**

- Nenhum `.gs` muda.

### 2. Ordem I: modificador “Rolagem”, Ninja Urbano e filtro de armas (03/12/2026)

**Comportamento implementado**

- **Rolagem nos efeitos:** novo tipo de modificador, em qualquer alvo (dano, ataque, testes,
  Defesa…): expressão (`1d6`, `2d4+1`), somar ou subtrair, tipo de dano e frequência —
  “A cada uso” (sorteio novo por rolagem) ou “Uma vez, ao aplicar” (resultado guardado).
  Também no editor de versões do ritual Homebrew.
- No dano, as rolagens e os bônus fixos ficam fora da multiplicação do crítico.
- Defesa e custo em PE “a cada uso” têm botão próprio para rolar; consultas, prévias e
  PDF mostram a expressão, sem sortear.
- **Amaldiçoar Arma:** normal, discente e verdadeiro, com o elemento, ligado a UMA arma ou
  pacote de munição. Armas à distância também podem recebê-lo direto, para mesas
  que não contam munição (pedido da pessoa). Em “Usar ritual” escolhe-se o alvo na mesma janela. Se a ficha não
  sabe de qual pacote saiu o tiro, pergunta antes de gastar qualquer coisa.
- **Ninja Urbano:** proficiência com armas táticas corpo a corpo e de disparo, e +2 no dano
  delas. Em Habilidades → Da biblioteca, todo poder de classe, geral, paranormal ou de trilha
  entra valendo (aquisição extra), nunca só como anotação; abre janela se ele pede uma escolha.
  Sem cumprir os requisitos, ou já tendo o poder, pergunta se a pessoa tem certeza. Uma cópia só de texto, intacta, é trocada
  pelo poder ao trazê-lo de novo; as que já estão nas fichas não mudam sozinhas.
- **Biblioteca de armas:** filtro “Classificação” (leves, simples, táticas, pesadas) que
  combina com os outros, numa lista só; “Modificações para armas” continua à parte.

**Decisões**

- Continua no schema **39** (ainda não publicado). `resultado.rolagem` não se chama `id`
  porque a exportação remove os campos `id`.
- Efeitos que não acumulam são escolhidos pela média, antes do sorteio. O mesmo efeito em
  armas diferentes convive; na mesma arma, pergunta se substitui.
- Ninja Urbano: uma fonte soma o +2 uma vez só, mesmo adquirida de dois jeitos.

**Muda em fichas existentes**

- Bônus numérico de efeito em “Todos os testes” ou num atributo passa a entrar também no
  teste de atributo puro; antes era ignorado ali.
- Quem já tem Ninja Urbano pela Progressão ganha o +2 no dano sem fazer nada.

**Verificado**

- `testes/executar-rolagens-efeitos.js` (novo, 52); as 51 suítes `testes/executar*.js` e o
  servidor de testes (43) sem falha.
- Navegador (`rama-medicao`, Jeff): Legacy no computador e Modern20 em 375 px — editor,
  expressão inválida, resultado fixo após recarregar, sorteio novo a cada dano, Katana com
  Força +3 e Ninja +2, “Usar ritual” com clique duplo cobrando 1 vez, efeito só na arma
  escolhida, filtros de armas.

**Depende do teste da pessoa**

- Aplicar um efeito pelo mestre, em campanha, com o `Ordem.gs` novo publicado.

**Backend**

- `Ordem.gs` muda (aceita `rolagem` e `vinculo`): atualizar no Apps Script e publicar nova
  versão da implantação. Sem `setupRama`. Localmente, reiniciar o servidor de testes.

### 3. Ordem I: “Todos” só com conteúdo oficial (03/12/2026)

**Comportamento implementado**

- “Todas” / “Todos os livros” reúne só o oficial; Homebrew (próprio, público ou
  compartilhado) é uma opção à parte. Vale na etapa Origem da criação, em “Trocar origem”,
  na escolha de poder (Progressão e aquisição extra) e nas escolhas de trilha.
- Busca, contagens e estados vazios seguem o filtro. A escolha que ficou de fora aparece
  identificada (“Escolha atual: … (Homebrew)”) e continua valendo.
- Transição para agente: as Classes Homebrew ficam em seção própria.
- A biblioteca oficial de Habilidades mostrava trilhas Homebrew; não mostra mais.

**Decisões**

- Uma regra só, em `js/ordem/catalogo.js` (`ehHomebrew`, `noLivro`, `livroDoFiltro`), pela
  marca da entrada, nunca pelo nome. A tela usa `seletorDeLivro` (`ordem-escolhas.js`).
- Origem (abas) e poder (botões) não usavam seletor suspenso: agora usam, como os outros.
- Se a lista só tem Homebrew (classe Homebrew com trilhas próprias), ela aparece direto.
- Catálogo, rituais, itens e criaturas já separavam; não mudaram.

**Verificado**

- `testes/executar-homebrew-ordem.js` (6 novos) e todas as `testes/executar*.js`.
- Navegador: criação, “Trocar origem”, poder e trilha em Legacy; “Trocar origem” também em
  Modern20 a 375 px.

**Depende do teste da pessoa:** conferir com o Homebrew da própria conta. **Backend:** nada.

### 4. Ordem I: escala dos símbolos e Amaldiçoar Arma Fixo ou Dinâmico (03/12/2026)

**Comportamento implementado**

- **Símbolos:** 19 artes oficiais tinham margem transparente sobrando e saíam pequenas
  (Amaldiçoar Arma, Aprimorar Físico e Aprimorar Mente na metade). A margem foi recortada, sem
  mexer em nenhum pixel do desenho. As outras artes e as imagens das contas não mudaram.
- **Regra “Amaldiçoar Arma: elemento”** (aba Regras, Rituais e paranormal): Fixo (livro, padrão)
  ou Dinâmico (adaptação da mesa).
- **Dinâmico:** adquirir não pede elemento; “Usar ritual” pede, antes de confirmar. O elemento
  decide custo, componentes, catalisador, a afinidade do Verdadeiro e o tipo do dano. A ficha e
  o PDF mostram “Elemento escolhido ao usar”.
- **Volta ao Fixo:** o elemento aprendido reaparece; sem um, “Usar ritual” pede e guarda.

**Decisões**

- O elemento do aprendizado fica no ritual nos dois modos; o de cada uso, só no efeito aplicado.
  Reconhecimento pelo vínculo com o catálogo, nunca pelo nome (cópias Homebrew ficam fora).
- Na mesma arma, outro elemento não encerra o efeito anterior: os dois ficam ativos, não somam,
  e no empate vale o último.
- Afinidade que falta é aviso, não bloqueio, como os outros avisos da janela.
- Aquisição limitada a um elemento guarda esse elemento mesmo no Dinâmico: é o único que serve.
- Rituais conjurados sem aprender (AS4, AS5, AS7): Amaldiçoar Arma também pede o elemento. A
  janela do AS7 abria sem o nome e os dados do ritual; corrigido.

**Verificado**

- `testes/executar-rolagens-efeitos.js` (18 novos), `testes/executar-simbolos-rituais.js` e todas
  as `testes/executar*.js`.
- Navegador (`rama-medicao`, Jeff): Fixo e Dinâmico, cancelar, clique triplo cobrando 1 vez, Morte
  numa arma e Energia noutra, ida e volta entre os modos, reabrir; símbolos em Legacy e Modern20,
  confortável e compacto, 1200 e 375 px.

**Depende do teste da pessoa:** usar com os componentes e a afinidade de um ocultista da mesa.
**Backend:** nada.

### 5. Fichas demo: data de criação preservada ao regenerar (03/12/2026)

- `testes/gerar-demos-ajuda.js` mantém o `criadoEm` gravado e só renova o `atualizadoEm`; demo
  inédita recebe os dois. As sete demos (e a nota da de Ordem) voltaram à data original, do
  commit `debab63`; o resto do conteúdo não mudou.
- **Verificado:** `testes/executar-ajuda.js` (4 novos) e o gerador rodado numa cópia do projeto.
  **Backend:** nada. Arquivos: os dois scripts e `assets/ajuda/demos/*.json`.

### 6. Ordem I: exceções da mesa, revisão da criação e histórico inalterável (04/12/2026)

**Comportamento implementado**

- **Fora das regras:** o que o livro impede vira aviso com o esperado, o escolhido e a página, e
  “Confirmar mesmo assim”. Vale na criação (atributos, origem, classe, perícias), nas escolhas da
  Progressão (poder, trilha, grau, extras), rituais, troca de origem, idade, carga na grade e
  companheiro animal. A escolha entra na conta de verdade.
- **Revisão:** em modo Edição, graus e atributos formam uma revisão só, com uma confirmação.
  As perícias da criação são a primeira linha de Progressão → Escolhas feitas (“Revisar”, no modo Edição;
  também na aba Perícias, não mais nas Anotações). A janela separa origem, classe e livres, e mostra o
  impacto nas outras escolhas.
- **Grau revisado:** vale na hora em bônus, rolagens e requisitos, e os aumentos seguintes partem dele.
  “Voltar ao cálculo” devolve o valor das regras.
- **Anotações → Registros do sistema:** situação atual (só o que diverge agora) e histórico.
  Autoria e data vêm da sessão e do servidor; nada é editado nem apagado.

**Decisões**

- Continuam impedindo: NEX acima de 99%, nível acima de 20, permissões, conteúdo indisponível e
  referência inválida. Atributo gravável vai até 9. No companheiro, uma escolha em branco é pendência,
  não exceção.
- O histórico vai na gravação normal da ficha, sem requisição extra. O servidor une por `ref`.
- Ficha antiga começa sem histórico, e o que já divergia não é tratado como exceção aceita.
- Continua no schema **39**.

**Muda em fichas existentes**

- A importação do C.R.I.S. mantém atributo até 9 (antes cortava em 5).

**Verificado**

- `testes/executar-revisoes.js` (novo, 75), `testes/registros-backend.js` (novo: adulterar, omitir,
  repetir, dois aparelhos, copiar e importar), todas as `testes/executar*.js` e o servidor de testes.
- Navegador: criação com 5 pontos; poder, grau e ritual fora das regras; Luta Veterano → Treinado e
  volta; atributos; troca de origem; companheiro; sair da edição com revisão pendente. Legacy no
  computador e em 375 px; Modern20 em 375 px (Anotações e revisão das perícias) e na troca de origem.
- Corrigido durante a conferência: uma mudança da edição sumia do histórico se outra revisão fosse
  confirmada antes de ela ser gravada.

**Depende do teste da pessoa**

- Janela de idade e carga na grade (conferidas só por teste de terminal); editar a mesma ficha com
  duas contas reais, para ver a autoria.
- “Planejar evolução” (Progressão) não foi revisado: pode ainda impedir escolhas fora das regras no plano.

**Backend**

- `Codigo.gs` muda: atualizar no Apps Script e publicar nova versão da implantação. Sem `setupRama`.
  Até lá, os registros ficam na ficha sem autoria nem data confirmadas.

### 7. Rolagem que saltava ao selecionar opções (04/12/2026)

**Comportamento implementado**

- Marcar, desmarcar ou abrir algo numa lista mantém a pessoa no ponto em que estava, em todos os
  sistemas: a página, a janela e as listas internas, com o foco no controle usado e os recolhíveis abertos.
- A escolha não sobe mais para o começo da lista de poderes.
- Fechar uma janela devolve a de baixo como estava. No toque, o teclado do celular não reabre sozinho.
- Trocar de etapa na criação (Ordem, Oblívio, Vampiro, companheiro) começa do topo.

**Decisões**

- Um mecanismo só, em `U.trocar` / `U.manterLugar` (`js/util.js`): reconhece os itens pelo texto. Sem nada
  em comum é outro conteúdo, e nada é reposicionado. Busca digitada mostra os resultados do início.
- O que a tela rolar depois, de propósito, vale sobre o mecanismo.

**Verificado**

- `testes/lugar.html` (novo, 13), `janelas.html` (46), `arrastar.html` (134), `biblioteca.html` (todas),
  as `testes/executar*.js` e o servidor de testes.
- Navegador: assistentes de criação e fichas de todos os sistemas, Homebrew e catálogo, em Legacy no
  computador; ficha e criação de Ordem e mais cinco assistentes em Modern20 a 375 px; clique e teclado reais.
- `testes/biblioteca.js` estava desatualizado (contagens antigas e o pedido 6): corrigido.

**Depende do teste da pessoa:** rolar com o dedo num celular de verdade; uma campanha com combate em
andamento (a de teste não tem conteúdo longo). **Backend:** nada.

### 8. Ordem I: biblioteca de suplementos (04/12/2026)

**Comportamento implementado**

- Uma linha por suplemento, em grupos recolhíveis com contagem, busca e filtro de estado. O livro
  básico é uma linha sem controle. Expandir mostra a descrição; os avisos ficam na própria linha.
- A criação e a campanha mostram o resumo e “Gerenciar suplementos”; a ficha abre pelo menu, como antes.
- Escolha do tipo de ficha: cartões compactos (capa, nome, edição e uma frase), cada um com a própria
  altura. “Detalhes” abre o texto inteiro do sistema. O cartão de Ordem traz também “11 suplementos
  ativos · Gerenciar”, que só abre a biblioteca. Clicar no resto do cartão abre a criação.
- Categoria com três ou mais suplementos tem um interruptor no cabeçalho (todos, parcial, nenhum), que
  vale também para os itens ocultos. Parcial ativa todos.
- Suplemento novo no cadastro, com `grupo` e `ordem`, aparece sozinho na lista, na busca e nas contagens.

**Decisões**

- Quem deixa de corresponder ao filtro ao ser alternado fica no lugar até a busca ou o filtro mudar.
- Salvar sem ter mudado nada não grava: a seleção ausente (todos) continua ausente.
- Na campanha, a edição passou da página para a janela, com o mesmo salvamento.
- A animação dos volumes saindo de trás do livro saiu junto com a capa grande.

**Verificado**

- Todas as `testes/executar*.js` sem falha, com casos novos em `executar-suplementos.js`.
- Navegador: criação, ficha (dona e leitora) e campanha (mestre), com suplementos sintéticos;
  Legacy no computador, densidade compacta e Modern20 em 375 px, sem rolagem horizontal.

**Depende do teste da pessoa:** toque num celular de verdade. **Backend:** nada.

### 9. Ordem I: atributos na criação com regras de idade (04/12/2026)

**Comportamento implementado**

- Na criação, o atributo em que ninguém mexeu acompanha a base da idade (Criança: FOR e VIG 0;
  Adolescente: FOR 0), sem gastar nem render ponto. O que foi distribuído não muda sozinho.
- A orientação de idade fica junto aos pontos que faltam, e não mais em cada atributo.

**Verificado:** navegador (Criança, Adolescente, regra ligada e desligada no meio, avançar e voltar),
Legacy e Modern20 em 375 px; `executar-idade.js` e `executar-revisoes.js`. **Backend:** nada.
Arquivos: `js/ordem/telas/ordem-criar.js`, `css/componentes.css`.

### 10. Temas de dados públicos e privados (04/12/2026)

**Comportamento implementado**

- Cada tema tem `acesso: "publico"` ou `"privado"` em `js/temas-dados.js` (ausente = privado). Hoje todos
  estão privados: a escolha é da pessoa. O campo muda sem trocar id, arte nem desbloqueios.
- Público: toda conta escolhe e usa nas rolagens, sem código e sem gravar nada na conta. Perfil e editor
  da ficha mostram públicos e desbloqueados numa lista só, com a procedência.
- Quem autoriza é o catálogo do servidor. Se a consulta falhar, os públicos continuam à vista.

**Verificado:** `executar-backend.js` (casos novos em `dados-backend.js`) e `executar-dados.js`; navegador com
dois temas marcados como públicos só para o teste (Perfil, ficha, salvar, reabrir, rolar, consulta com falha).

**Backend:** `Codigo.gs` (já na lista do pedido 6). Sem `setupRama`. Marcar um tema como público pede copiar o
catálogo para o `Codigo.gs` e publicar os dois; o passo a passo está em `assets/dados/modelo/LEIA-ME.md`.

Arquivos: `js/temas-dados.js`, `backend/Codigo.gs`, `js/paginas/perfil.js`, `js/tema-editor.js`, `css/perfil.css`,
`js/ajuda/artigos.js`, `testes/dados-backend.js`, `testes/executar-tema.js`, `assets/dados/modelo/`, `docs/API.md`, `docs/PERMISSIONS.md`.

### 11. Console administrativo (04/12/2026)

**No changelog:** tudo deste pedido vai só em “Técnico” (regra em `js/versao.js`, junto das categorias).

**Comportamento implementado**

- Uma conta só, a autorizada, vê “Console administrativo” no menu do agente (`admin/`). Comandos com
  sugestões, complemento em cinza, histórico e `/help`, com o visual do chat do Minecraft Java.
- Pede senha administrativa própria; bloqueia com 15 min parado, 1 h no total, ao sair ou ao perder a sessão.
- Contas, códigos, acesso às skins, diagnóstico, manutenção, restauração de ficha e auditoria: 50 comandos.
- Toda alteração mostra alvo e impacto e pede confirmação. Resposta perdida: o console pergunta como a
  mesma operação terminou. Rotinas demoradas andam em lotes e podem ser retomadas.
- O acesso das skins mudado no console vale sobre o catálogo, sem publicar nada.

**Decisões**

- Código já existente nunca é alterado por “criar”: o console aponta o código e o comando para mudá-lo.
- Desfazer a última gravação íntegra pede a palavra “desfazer”; o histórico protegido da ficha não perde registros.
- `encerrarSessoesDe` grava a planilha antes de avançar a época do cache: a sessão encerrada cai na hora.

**Verificado**

- `executar-backend.js` (2434, com `admin-backend.js`), `executar-admin.js` (novo, 37), todas as
  `testes/executar*.js` e o servidor de testes.
- Navegador: Legacy e Modern20 (claro), computador e 375 px: sugestões, segredos, confirmação, código
  gerado, resposta perdida, restauração, sessão encerrada e conta comum recusada.

**Depende do teste da pessoa:** teclado virtual num celular de verdade; o tempo das rotinas no Apps Script.

**Backend:** `Admin.gs` (novo), `Codigo.gs` e `Dados.gs`; depois `RAMA_ADMIN_LOGIN` e `RAMA_ADMIN_SENHA` nas
propriedades e `configurarAdministrador()`, que cria `ADMIN_OPERACOES` e `ADMIN_AUDITORIA` (passo a passo no
README, seção 8). Recuperação: repetir os mesmos passos.

Arquivos: `backend/Admin.gs`, `js/admin/`, `js/paginas/admin.js`, `admin/index.html`, `css/admin.css`,
`testes/admin-backend.js`, `testes/executar-admin.js` (novos); `backend/Codigo.gs`, `backend/Dados.gs`, `js/api.js`,
`js/auth.js`, `js/app.js`, `js/ui.js`, `js/temas-dados.js`, `js/paginas/ficha.js`, `js/paginas/perfil.js`,
`testes/servidor-local.js`, `testes/executar-backend.js`, `README.md`, `CLAUDE.md`, `docs/API.md`,
`docs/PERMISSIONS.md`, `docs/DATABASE.md`, `assets/dados/modelo/LEIA-ME.md`.

### 12. Menu principal ao girar o celular (04/12/2026)

Abrir a página em pé e deitar o aparelho escondia o menu até recarregar. Agora ele acompanha a largura nova,
nos dois sentidos (`js/app.js`). No Modern20 deitado, a barra cabe numa linha só (`css/modern20/layout.css`). **Verificado:** 375 px ↔ 812 px, em Legacy e Modern20. **Backend:** nada.

### 13. Tutorial inicial, assistente e aba Ajuda (04/12/2026)

**Comportamento implementado**

- Tutorial inicial refeito: doze etapas curtas na ficha Universal de exemplo, uma tarefa por etapa, com dica e
  “Ir até o controle”. Só a ação pedida libera o avanço; tentativa errada explica e deixa repetir. Na situação
  da Bia, Editor corrige e Leitor avança. Resultado baixo e exploração não são erro.
- Recarregar antes do fim recomeça; quem já concluiu não refaz e pode revisar pela Ajuda.
- Assistente provisório com quatro poses, um personagem AO LADO do painel (pedido da pessoa: fora da caixa do
  texto, mais ou menos da altura dela). No celular, de pé na beira do painel. Arte trocável por configuração.
- O painel não cobre controles: telas largas abrem uma coluna; com uma janela da ficha aberta, ele encolhe.
  Vale também para os percursos por sistema, com os roteiros de antes.
- Ajuda: busca em destaque, “Aprender praticando” separado de “Consultar um guia”, perguntas frequentes e
  Feedback. Endereços e identificadores dos guias continuam.

**Corrigido no caminho**

- O menu do agente tirava a pessoa do tutorial obrigatório e ele recomeçava do zero.
- Com outra conta aberta no mesmo navegador, concluir valia para a conta errada.
- Apagar na demonstração o que a etapa usa prendia a pessoa: agora dá para restaurar a ficha de exemplo.

**Verificado:** `executar-ajuda.js` (107), `executar`, `frontend`, `movimento`, `tema` e `admin`. Navegador:
percurso inteiro com conclusão gravada, falha simulada, revisão, percurso de Ordem, Legacy e Modern20, 375 px
a 1366 px.

**Depende do teste da pessoa:** teclado virtual num celular de verdade. **Backend:** nada.

Arquivos: `js/ajuda/assistente.js` e `assets/assistente/` (novos); `js/tutorial.js`, `js/ajuda/tutorial-inicial.js`,
`js/ajuda/artigos.js`, `js/paginas/ajuda.js`, `js/paginas/ficha.js`, `js/app.js`, `js/auth.js`, `ajuda/index.html`,
`css/ajuda.css`, `css/modern20/ajuda.css`, `testes/executar-ajuda.js`, `docs/AJUDA.md`.

### 14. Curso da ficha Universal, com avanço guardado (04/12/2026)

**Comportamento implementado**

- Ajuda → Universal abre uma lista de capítulos: um essencial, sem fórmula nem bloco, e quatro avançados opcionais
  (fórmulas e referências, subperícias, regras em blocos, padrões). Cada um tem a própria conclusão.
- As práticas usam os controles da ficha de Nina Prado, uma ficha fictícia. Vale a configuração ou a rolagem
  pedida, por qualquer caminho; tentativa errada explica e deixa repetir; resultado baixo não é erro.
- Pausar, recarregar ou trocar de aparelho continua de onde parou, com a ficha de exercício e os mesmos ids.
  Recomeçar é escolha, com confirmação. Capítulo concluído pode ser consultado ou refeito.
- O painel diz se está salvo na conta ou só no aparelho. Sem rede, nada se perde. Se outra aba ou aparelho avançou,
  a pessoa escolhe qual continua. Exercício que não abre mais oferece manter as etapas feitas ou recomeçar.
- Apagou o que a etapa usa: “Trazer de volta” repõe só isso.
- O tutorial inicial e os percursos dos outros sistemas continuam recomeçando ao recarregar (Ordem Paranormal
  ganhou curso próprio no pedido 15).

**Corrigido no caminho:** no Modern20, o destaque do controle quase sumia; a altura reservada ao painel às vezes
ficava atrasada e ele encostava na janela aberta.

**Verificado:** `executar-tutorial-universal.js` (novo, 49), `executar-ajuda.js` (107), `executar-backend.js` (2460) e
as demais suítes. Navegador: os cinco capítulos até o fim, pausa e recarga, recomeço, duas abas, duas contas, rede
caída, exercício incompatível, Legacy e Modern20 (claro e escuro), 396 px e 1366 px.

**Depende do teste da pessoa:** retomar em outro aparelho de verdade e o teclado virtual do celular.

**Backend:** `Codigo.gs` e `Dados.gs`; rodar `setupRama()` (cria `TUTORIAIS_PROGRESSO`) e nova versão da
implantação. Sem isso, o curso funciona e guarda só no aparelho.

Arquivos: `js/ajuda/tutorial-universal.js`, `js/ajuda/progresso.js`, `testes/executar-tutorial-universal.js` (novos);
`backend/Codigo.gs`, `backend/Dados.gs`, `js/tutorial.js`, `js/salvar.js`, `js/api.js`, `js/paginas/ficha.js`,
`js/paginas/ajuda.js`, `js/ajuda/artigos.js`, `js/ajuda/tutoriais-sistemas.js`, `ajuda/index.html`, `css/ajuda.css`,
`css/modern20/ajuda.css`, `testes/tutorial-backend.js`, `testes/executar-ajuda.js`, `CLAUDE.md`, `docs/AJUDA.md`,
`docs/API.md`, `docs/DATABASE.md`, `docs/PERMISSIONS.md`.

### 15. Curso de Ordem Paranormal, com avanço guardado (04/12/2026)

**Comportamento implementado**

- Ajuda → Ordem Paranormal abre nove capítulos: um essencial (usar a ficha em sessão) e oito opcionais (criação,
  progressão, outras formas de progressão, rituais, regras e exceções, grade, aliados, classes). Cada um diz quantas
  práticas tem e o que convém fazer antes, e tem a própria conclusão.
- As práticas usam os controles da ficha, em fichas fictícias próprias para o assunto. Alguns capítulos trocam de
  personagem; o exercício anterior volta como estava.
- A criação guiada e a Ramificação funcionam de verdade, mas terminam no exercício: nada vira personagem, plano,
  Homebrew ou rolagem de mesa. Pausar no meio da criação guarda a etapa e o que foi preenchido.
- Regras citam livro e página; o que é do RAMA, de fã ou regra de mesa aparece identificado.
- O curso da Universal passou a usar a mesma base (`js/ajuda/curso.js`), sem mudar para quem usa.

**Corrigido no caminho**

- “Usar ritual”: escolher a arma agora já marca o registro do efeito. Antes dava para gastar os PE e a arma ficar sem nada.
- Tutoriais: o destaque acompanha cartões e menus que abrem. No celular, o painel encolhe ao tocar na janela aberta.

**Verificado:** `executar-tutorial-ordem.js` (novo, 63), `executar-backend.js` (2472), as 55 suítes `testes/executar*.js` e
o servidor de testes (43) sem falha. Navegador: os nove capítulos até o fim, pausa no meio da criação, retomada de efeitos, grade e aliados sem duplicar, Legacy e Modern20,
375 px e 1280 px.

**Depende do teste da pessoa:** retomar em outro aparelho e arrastar peças da grade com o dedo.

**Backend:** o mesmo `Codigo.gs` do pedido 14, agora aceitando `ordem`. Sem a versão nova publicada, o curso funciona
e guarda só no aparelho.

Arquivos: `js/ajuda/tutorial-ordem.js`, `js/ajuda/curso.js`, `testes/executar-tutorial-ordem.js` (novos);
`backend/Codigo.gs`, `backend/Dados.gs`, `js/tutorial.js`, `js/ajuda/progresso.js`, `js/ajuda/tutorial-universal.js`,
`js/ajuda/artigos.js`, `js/ajuda/tutoriais-sistemas.js`, `js/paginas/ajuda.js`, `js/paginas/ficha.js`,
`js/ordem/telas/ordem-criar.js`, `ficha-ramificacao.js`, `ficha-consumo.js`, `css/ajuda.css`, `testes/tutorial-backend.js`,
`testes/executar-ajuda.js`, `CLAUDE.md`, `docs/AJUDA.md`, `docs/API.md`, `docs/DATABASE.md`.

### 16. Revisão da criação de Ordem Paranormal em grupos (06/12/2026)

**Comportamento implementado**

- A etapa Revisão da criação guiada de Ordem I passou de uma lista longa de rótulos para grupos: identidade e
  progressão, recursos e Defesa, atributos, perícias e proficiências, situação da criação. A composição em duas
  colunas daqui foi trocada pela de faixas do pedido 18.
- O NEX deixou de aparecer duas vezes (na classe e numa linha própria). A progressão mostra só o que vale para a
  configuração: NEX; nível de experiência e NEX de exposição; patente e NEX de exposição; estágio (Sobrevivente).
  O bônus de idade fica numa linha própria.
- Recursos: PV, PE e Sanidade, ou PV e PD quando PD os substitui (Jogando sem Sanidade, Evolução por Patentes),
  sempre com a Defesa.
- A forma de progressão entrou na identidade. O aviso comprido do fim e o botão "Alterar na etapa Conceito" deram
  lugar ao "Editar" do grupo.
- A situação diz o estado da ficha: pronta, decisões pendentes (dá para criar e resolver na Progressão) ou exceções
  aceitas (a ficha pode ser criada; ficam nas Anotações). As exceções não aparecem como erro. Cada exceção tem
  "Rever em <etapa>".
- Atalhos "Editar" e "Alterar" levam à etapa sem mexer nas outras escolhas. Uma faixa no alto dá "Voltar à revisão",
  que confere o mesmo que o Continuar das etapas do meio, com o mesmo aviso de fora das regras.
- Nenhum bloqueio novo e nenhum cálculo novo: a revisão só lê o rascunho e os cálculos de sempre.

**Verificado:** `executar-tutorial-ordem.js` (63) e SUITES (4497). Navegador (servidor de medição), 1280 px e 375 px,
Legacy e Modern20: agente com quatro exceções; "Rever em Classe" e volta à revisão, inclusive com o aviso de exceção
no caminho; troca para Evolução por Patentes pelo "Editar" (patente, NEX de exposição e PD, sem PE nem Sanidade);
Nível + NEX no nível 4 com cinco pendências e quatro exceções. A ficha criada tem os mesmos números da revisão (PV 21,
PD 9, DEF 11, Recruta). Sem rolagem horizontal; rodapé com Cancelar, Voltar e Criar sempre visível.

**Depende do teste da pessoa:** Sobrevivente com idade variada e regras opcionais ligadas, no celular de verdade.

**Backend:** nada muda.

Arquivos: `js/ordem/telas/ordem-criar.js`, `css/componentes.css`, `css/modern20/componentes.css`.

### 17. Curso de BRUTAL em capítulos, com avanço guardado (06/12/2026)

O antigo percurso curto de BRUTAL virou um curso como os da Universal e de Ordem, no mesmo motor
(`RAMACurso`, `RAMAProgressoTutorial`), com práticas nos controles reais da ficha e da Mesa.

- **Capítulos:** “A Sobrevivente” (essencial, 9 práticas) e cinco opcionais — Criação (5), Testes, Recursos e
  Habilidades (5), Apegos, Tensão e Vantagens (5), Encontro, cooperação e Fuga (6) e Mesa da Diretora (8, simulação).
  Testes, Apegos e Encontro pedem o essencial antes.
- **Regras** citadas de “BRUTAL — Corte Rápido” com página conferida (p. 3, 4, 6, 7, 8, 21–23): Complexo é
  exatamente 2 sucessos; Sacrificar não é Descartar; não se afirma que todo dado rolado se perde; Dados
  Marcadores não são pilhas. As lacunas aparecem como lacunas, sem custo inventado, e o que é comportamento do
  R.A.M.A. vem separado da regra.
- **Práticas:** rolagem que falha também conclui; nenhuma pede face específica. O exemplo de Complexo com
  faces fixas é estático e identificado como exemplo.
- **Avanço:** um teste ou Susto pendente volta com as mesmas faces; reabrir não cobra de novo (custo de
  Vantagem e Recurso gastos uma vez só). “Trazer de volta” repõe dados ou Tensão por operação do motor,
  registrada como “Trazer de volta (tutorial)”.
- **Isolamento:** o Thriller fictício e o rascunho ficam no `apoio` do progresso; nada cria ou altera
  campanha, personagem ou Homebrew. O modo exercício de `brutal-comum.js` só vale na demonstração e numa
  ficha sem campanha; “Ver como” Diretora/Sobrevivente é simulação sem permissão nenhuma.
- Ajuda: artigo “Tutorial: BRUTAL” reescrito, com “Abrir o tutorial” e o mapa dos capítulos.

**Verificado:** `executar-tutorial-brutal.js` (87, novo), `executar-backend.js` (2483, com o grupo “Progresso do
curso de BRUTAL”), `executar.js` (4497), `executar-brutal.js` (122), `executar-ajuda.js` (107), cursos da
Universal (49) e de Ordem (63); as 57 suítes `testes/executar*.js` sem falha. Navegador (servidor de medição,
conta dona): capítulo essencial inteiro — comentário da rolagem real, Susto pendente que volta com a mesma face
depois de recarregar, limite de Apego, motivo de Tratar Feridas, Resistir à Dor; Encontro (vez, Ajudar Alguém,
botão de simulação, Recuperar Fôlego, Vazar Dali, Thriller idêntico ao recarregar, encerramento devolvendo os
dados da Fuga à Pilha Comum); Mesa da Diretora nas 8 práticas, com a troca de vista; Criação com rascunho
restaurado e nenhum personagem na conta. 375 px em Legacy e Modern20 sem rolagem horizontal; sem erros no console.

**Depende do teste da pessoa:** continuar em outro aparelho; queda de rede no meio de um capítulo; celular de
verdade; teclado e leitor de tela no painel e na Mesa.

**Backend:** atualizar `backend/Codigo.gs` no Apps Script (`brutal` em `TUTORIAIS_COM_PROGRESSO`,
`PARTES_DO_EXERCICIO` e `APOIOS_DO_EXERCICIO`). O servidor local precisa ser reiniciado.

Arquivos: `js/ajuda/tutorial-brutal.js` e `testes/executar-tutorial-brutal.js` (novos); `js/tutorial.js`,
`js/ajuda/artigos.js`, `js/ajuda/tutoriais-sistemas.js`, `js/brutal/telas/brutal-comum.js`, `brutal-criar.js`,
`ficha-brutal.js`, `campanha-brutal.js`, `backend/Codigo.gs`, `testes/tutorial-backend.js`, `CLAUDE.md`,
`docs/AJUDA.md`, `docs/API.md`, `docs/DATABASE.md`, `docs/BRUTAL.md`.

### 18. Revisão da criação de Ordem I como dossiê, em faixas (06/12/2026)

**Comportamento implementado**

- A Revisão deixou as duas pilhas independentes (identidade e perícias à esquerda, números à direita) e passou a
  quatro faixas de largura total, lidas de cima para baixo:
  1. **Identidade e progressão**, emoldurada: o nome em destaque, o conceito (quando há) e duas linhas de dados —
     origem, classe ou perfil e trilha (ou o equipamento do Sobrevivente/Mundano); forma de progressão, nível/NEX/
     estágio/patente, NEX de exposição, idade e bônus de idade. Cada linha se divide entre os dados que tem; o que é
     longo ocupa a linha inteira.
  2. **Números**: Recursos e Defesa em caixas grandes, ao lado dos Atributos numa linha enxuta com separadores finos
     (empilhados no celular).
  3. **Escolhas**: perícias agrupadas por grau (Veterano, Treinado…, já com o aumento de grau decidido na revisão),
     com a marca "origem"/"classe"; proficiências; e, quando existem, os rituais escolhidos (com a concessão) e o que
     já foi decidido na revisão, lado a lado se couber.
  4. **Conferência final**, emoldurada, logo antes do rodapé: o estado (pronta, pendências, exceções), o "Fora das
     regras" com "Rever em <etapa>" e o motivo, e as pendências em duas colunas, cada uma com o botão de resolver.
- Toda ação fica no canto direito do cabeçalho do seu bloco ("Editar" das seções; "Alterar" de origem e classe no
  canto do próprio dado). A explicação de como mudar virou uma linha curta sob o título, ligada ao botão
  (`aria-describedby`); o "Já decidido" saiu da identidade para as escolhas, e o "Nada pendente" repetido sumiu
  quando a ficha está pronta.
- Legacy e Modern20 com a linguagem de cada um (moldura reta e mono no Legacy; cantos, realce e rótulos sem
  caixa-alta no Modern20). O "Fora das regras" dentro da conferência usa o traço de aviso à esquerda, sem segunda
  moldura.
- Só apresentação: os mesmos cálculos, pendências, exceções, atalhos e dados de criação.
- O texto longo quebra com `overflow-wrap: break-word` (o teste de tema recusa `anywhere`, que deixava a
  coluna encolher a uma letra por linha).

**Verificado:** `executar.js` (4497), `executar-tutorial-ordem.js` (63), `executar-tema.js` (321), `executar-revisoes.js` (75),
`executar-idade.js` (71), `executar-homebrew-ordem.js` (209), `executar-suplementos.js` (56), `executar-ajuda.js`
(107). Navegador (servidor de medição), Legacy e Modern20, 1280 px e 375 px: nome longo; Nível + NEX no nível 4 com
pendências e exceção; Somente NEX 40% com aumento de grau (Veterano separado de Treinado) e "Já decidido";
Sobrevivente sem origem (equipamento em linha inteira); Evolução por Patentes (PV, PD e DEF). Editar atributos →
Voltar à revisão mudou só os atributos e o PV. A ficha criada tem os números da revisão (PV 17, PD 13, DEF 13,
Recruta). Sem rolagem horizontal e sem erros no console.

**Depende do teste da pessoa:** muitos rituais escolhidos na revisão de um ocultista; leitor de tela.

**Backend:** nada muda.

Arquivos: `js/ordem/telas/ordem-criar.js`, `css/componentes.css`, `css/modern20/componentes.css`.

### 19. Ordem I: regras da mesa sobre valores calculados (07/12/2026)

**Comportamento implementado**

- Os "Ajustes da mesa" viraram **operações sobre valores calculados**: somar/subtrair, multiplicar (fator
  fracionário, 1,5 e 0,5) e fórmula própria (substitui o que chegou até ali). Cada operação entra no ponto em que o
  número é calculado, sobre o **total efetivo** que chega ali (20 + 5 = 25, × 2 = 50), na ordem da lista (↑↓).
  Só a configuração fica guardada: a conta refaz tudo a cada vez, então recalcular nunca reaplica, e mudar um
  máximo nunca devolve recurso gasto (PE atual 8 continua 8 com o máximo de 25 para 50).
- **Cobertura**: PV/PE/SAN/PD máximos (com PD, o que vale para PE vale para PD — SAH p. 104), Defesa, Bloqueio,
  Esquiva, deslocamento (meio metro), capacidade e carga máxima, limite de PE/PD por turno, limites de itens por
  categoria, todas as perícias ou uma, ataque/dano fixo/margem/multiplicador de todas as armas ou de um item,
  Defesa de uma proteção, espaços de um item, DT de todos os rituais ou de um, DT das habilidades, resistências
  (testes, paranormal e cada tipo de dano). Valores globais e específicos (item, perícia, ritual) separados. Campos
  preenchidos (idade, NEX, nível) não viram fórmula.
- **Campanha** (Configurações, só o mestre): editor com prévia contra os personagens da campanha (ou um exemplo),
  rascunho até "Salvar regras", histórico com autor e hora do servidor. Vale para as fichas de Ordem vinculadas —
  as de agora e as que entrarem depois — sem gravar nada nelas. Na Visão geral, todo membro vê as regras que valem.
  O servidor confere a permissão (`exigirMestre`) e a regra (alvo, fórmula, referência, ciclo) e recusa sem gravar.
- **Ficha** (aba Regras, painel "Regras da mesa"): um cartão por valor com a prévia original → cada operação
  ("Da campanha", só leitura; "Desta ficha", editável, ativável, reordenável) → resultado; modalidade por valor
  (herdar, complementar — campanha antes ou depois — ou substituir), com o resultado de cada opção calculado na
  hora; "Voltar a herdar" e "Restaurar cálculo padrão". Sem escolha: complementar se a ficha tem operação ativa
  naquele valor, herdar se não tem. Nada aparece duas vezes; trocar ou tirar a campanha muda a herança e deixa as
  operações da ficha. Os ajustes antigos e os do CRIS continuam "somar", com motivo e o selo "do CRIS".
- **Fórmulas** como dados interpretados (nunca JavaScript): `+ − * /`, parênteses, `piso teto arred abs min max`,
  `@{original}`, `@{anterior}`, atributos, progressão e o valor efetivo de outro alvo (com seletor de referências).
  Autorreferência, referência inexistente, função desconhecida, ciclo (inclusive pelas regras: Defesa ↔ Esquiva),
  divisão por zero e resultado não finito bloqueiam a gravação; na conta, a operação com erro não é aplicada e o
  erro aparece no lugar. Arredondamento no passo (para baixo, o padrão; para cima ou o mais próximo) e o limite do
  alvo depois (recursos ≥ 0, Limite de PE ≥ 1, margem 1–20, multiplicador 1–10), explicados no editor e na prévia.
- A mesma conta vale na ficha, nas ações e rolagens (margem e multiplicador efetivos; o natural do d20 continua o
  da rolagem), nos cartões e no combate da campanha, na criação (pela campanha escolhida) e na exportação PDF/PNG.
  A composição mostra o antes → depois de multiplicar e fórmula, e risca o que a fórmula substituiu.
- **Fora da campanha**: o JSON leva as regras da campanha como operações da ficha, com "substituir" nos valores
  tocados (reimportar numa campanha com regras não dobra nada), e os alvos de item/ritual atravessam por posição;
  a cópia de uma ficha recebida (que não leva campanha) faz o mesmo no servidor; duplicar a própria ficha mantém a
  campanha e herda. Importar ou copiar não dá vínculo nem permissão na campanha.
- **Histórico**: a mudança efetiva na ficha vira registro do sistema "Regras da mesa"/"Ajuste da mesa" (ao sair do
  modo edição, como as demais revisões); recalcular não cria registro. A marca do cálculo inclui as regras da
  campanha (invalidação do cache); a tela não chama o Apps Script ao calcular.

**Verificado:** `executar-mesa-regras.js` (73, novo: exemplos 1–3, saldo, recalcular dez vezes, fracionários,
ciclos e erros, legado e CRIS, armas, perícias, RD, carga, categorias, DTs, JSON e cópia, backend idêntico),
`executar-backend.js` (2516, com o grupo "Regras da mesa": jogador recusado por pedido direto, histórico
carimbado e não forjável, recusas sem gravar, ficha vinculada depois recebendo a regra, sair da campanha sem
perder ajuste local, compartilhada, cópia e duplicação), `executar-tema.js` (321) e todas as outras suítes.
Navegador (servidor de medição): mestre cria PE ×2 com prévia (Jeff 32 → 64) e salva com histórico; a ficha do
Jeff herda (PD 86 com Jogando sem Sanidade); operação local ×3 → complementar 192, substituir 96 (persistiu ao
recarregar; o da campanha "fora da conta"; PD atual 1 intacto); voltar a herdar gerou o registro ao sair da
edição; fórmula de Defesa 17 → 14 com a Esquiva acompanhando e a composição riscada; ciclo, autorreferência e
`alert(1)` bloqueados no editor; regra de campanha com fórmula (Defesa + piso(NEX/20)) na ficha; jogadora sem aba
Configurações, com o resumo na Visão geral, e recusada (`sem_permissao`) ao gravar direto; cartão da campanha com
o mesmo PD; exportação JSON com as regras achatadas. Legacy e Modern20, 1280 px e 375 px, sem rolagem horizontal
nem erros no console.

**Depende do teste da pessoa:** uma campanha real com várias fichas e regras em alvos de item; mestre editando
regras com fichas abertas (as fichas recalculam ao abrir ou recarregar); leitor de tela no editor.

**Backend:** atualizar no Apps Script `Campanhas.gs`, `Codigo.gs` e `Ordem.gs` (traz a cópia de
`js/ordem/mesa-regras.js`). Nenhuma aba nova; `setupRama` não é necessário. Servidor local: reiniciar.

### 20. Acabamento visual do fluxo de personagens (08/12/2026)

**Diagnóstico** (capturas do estado inicial, por impacto na tarefa)

1. Personagens no celular cortava o nome com reticências e virava cartões altos com colunas vazias; no desktop,
   onze cartões com moldura, fundo e sombra iguais, campanha misturada com classe e origem, "Sem campanha" escrito
   e data e código com o peso da identidade.
2. No alto da página, a Exibição selecionada, a pasta aberta e "+ Adicionar personagem" tinham o mesmo
   preenchimento cheio no Modern20 (a ação principal não se destacava); a dica "Para mover…" ocupava uma linha
   fixa entre as pastas e a busca.
3. Na criação de Ordem, o impedimento e o aviso de fora das regras apareciam no fim do corpo, longe do botão (e
   fora da vista com o corpo rolado); no celular, o rodapé empilhava três botões cheios; Cancelar pesava como
   Voltar.
4. Na Revisão, as exceções eram ditas três vezes (estado, grupo e rodapé), cada título tinha uma dica explicando
   o óbvio, "Editar"/"Alterar" eram botões emoldurados no meio dos dados, os indicadores repetiam sigla e nome
   por extenso com alturas diferentes e o cartão de pendência ficava espremido em meia coluna.
5. A escolha do sistema já funcionava bem; o aviso de que a escolha não muda vinha depois da grade, com a
   justificativa interna, e os cartões de uma fileira tinham alturas diferentes.
6. Sombra: documentada "só no que flutua", mas o painel em repouso, cartões de dados e destaques de estado do
   Modern20 tinham sombra.

**Comportamento implementado**

- **Personagens**: a lista é uma moldura com linhas (`.registros--personagens`, também em Compartilhados, nos
  grupos por sistema, nas pastas laterais e no painel dos ícones); nome sem corte; abaixo dele a identidade
  (etiqueta do sistema, classe, origem) e, recuado, o contexto ("Campanha: …", "Pasta: …", só quando existe); a
  data e o código recuam. No celular: retrato e alça numa coluna estreita, menu no alto, data numa linha só. A
  dica de mover virou a ajuda recolhida "Como mover para uma pasta" (`<details>`). No Modern20, a pasta aberta e a
  Exibição escolhida usam o fundo suave da seleção; o preenchimento cheio fica só na ação principal (o Legacy
  mantém a seleção invertida). O seletor Abas | Pastas laterais continua no cabeçalho.
- **Escolha do sistema**: o aviso ("O sistema fica gravado na ficha e não muda depois: não há conversão
  automática entre os modelos.") abre a janela, antes da grade; cartões da mesma fileira com a mesma altura e o
  conteúdo alinhado no alto. Detalhes e Gerenciar suplementos ficam como estavam.
- **Criação de Ordem I**: trilha numerada (o número vem do CSS; no celular só o passo atual mostra o nome, e o
  nome continua para o leitor de tela; vale também na criação de aliado); a mensagem do Continuar mora no rodapé,
  à esquerda dos botões; Cancelar é ação de texto, Voltar é botão comum; no celular, Voltar e Continuar lado a
  lado e Cancelar embaixo. Texto da Forma de progressão encurtado.
- **Revisão**: dicas redundantes saíram (ficam só a de trocar a forma de progressão e as de PD); Editar/Alterar
  são ação de texto sublinhada; indicadores com a sigla à vista e o nome por extenso para o leitor de tela; a
  Conferência final diz a situação numa linha ("Dá para criar agora. 1 decisão pendente fica na aba Progressão;
  2 exceções aceitas ficam registradas nas Anotações.") e os grupos Fora das regras (traço tracejado) e Falta
  decidir (traço cheio) dizem o que fazer; o cartão de pendência ocupa a largura; o rodapé diz "2 exceções ficam
  registradas nas Anotações." ao lado de "Criar mesmo assim". Rascunho, atalhos de edição, "Voltar à revisão",
  cálculos, validações e o aviso de fora das regras por etapa não mudaram.
- **Escala ampliada**: o passo dos atributos e o filtro de sistema encolhem em vez de passar da largura.
- **Capa desenhada** (sistema sem arte, como a Universal): nome com mais de 7 letras diminui a letra em vez de
  virar "UNIVER…" (`.capa-sistema__titulo--longo`; medido: cabe inteiro nos dois estilos).
- **Sombra (Modern20)**: regra por papel — flutua (janela, menu, aviso, barras presas), responde ao ponteiro (só
  em hover/foco), controle que se aperta ou objeto desenhado (relevo 1), conteúdo no fluxo (nenhuma). Saiu a
  sombra de repouso de `.r-painel`, `.cris-entrada`, `.mesa-cartao`, `.home-numero`, `.home-sistema`,
  `.ajuda-busca`, `.o2-faixa`, `.perfil-destaque`, `.t20-ameaca` e dos estados (condições críticas, item em uso,
  a vez em Goblins — esta ganhou um traço interno). Comentário dos tokens e cabeçalhos das folhas alinhados.
- **docs/INTERFACE.md**: seção "Composição: critérios comuns" (ordem de leitura, agrupar, estrutura conforme a
  função, medidas, sombra, decisões de cada estilo), com exemplos; corrigida a frase "O Legacy não foi tocado".

**Verificado:** `executar-tema.js` (329, com o grupo novo "Acabamento do fluxo de personagens"), `executar.js`
(4497), `executar-frontend.js` (249), `executar-tutorial-ordem.js` (63), `executar-ajuda.js` (107),
`executar-movimento.js` (59), `executar-revisoes.js` (75), `executar-tutorial-universal.js` (49) e as demais
suítes. Navegador (servidor de medição, dados sintéticos: 11 personagens de 7 sistemas, nomes e campanha longos,
duas pastas, conta sem personagens): 92 capturas antes e 92 depois, nas mesmas condições (11 telas × Legacy e
Modern20, claro e escuro, 1280 e 375 px, mais a lista vazia) — Personagens, pasta aberta, lista vazia, escolha do sistema, Conceito,
Atributos (com o aviso), Origem, Perícias e Revisão com pendência e exceções —, sem rolagem horizontal na página
nem no corpo das janelas; também com escala 150% e densidade Compacta. Editar a origem a partir da Revisão e
voltar: nome e classe preservados, origem trocada, foco no título da etapa. Teclado: Enter abre a ajuda de mover;
o foco percorre alça, linha e menu com contorno visível. Pastas laterais com as linhas novas.

**Depende do teste da pessoa:** leitor de tela real na trilha numerada e nos indicadores. (Temas personalizados e
as telas que perderam a sombra de repouso foram conferidos no pedido 21.)

**Backend:** nenhuma mudança; só o site.

### 21. Consolidação do fluxo de personagens: etapas, toque, siglas e conferências (09/12/2026)

**Comportamento implementado**
- **Etapas no celular** (criação de Ordem, até 560 px): no lugar da trilha de números, "Etapa N de 6" sobre o nome
  da etapa e o seletor "Ir para outra etapa…", com "número. nome" de cada uma — a atual "(atual)", as ainda não
  alcançadas "(ainda não)" e desativadas. Voltar pelo seletor mantém o rascunho (vindo da Revisão, aparece
  "Voltar à revisão"); ir adiante passa pelas validações do Continuar (`irParaRevisao(destino)`). Na tela larga a
  trilha com os nomes continua; o título da etapa perdeu o número repetido. A criação de companheiro não mudou.
- **Áreas de toque**: Editar, Alterar e Rever em… da Revisão continuam ação de texto sublinhada, agora com
  `min-height`/`min-width` de `--alvo-toque` (40 px; 32 px só na Compacta com mouse) e respiro lateral.
- **Siglas da Revisão**: legenda recolhida "O que significam as siglas" (um `<details>`, sem um botão por sigla)
  com os nomes que o projeto já usa — PV, PE, SAN ou PD conforme a forma, DEF e os cinco atributos. Os
  indicadores mantêm o nome para o leitor de tela; abrir a legenda não muda nada.
- **Ajuda recolhida comum** `.r-ajuda-recolhida` (componentes.css + Modern20): resumo com a altura do alvo de
  toque e foco visível; "Como mover para uma pasta" passou a usá-la (as regras próprias saíram de personagens.css).
- `docs/INTERFACE.md`: ação de texto com área inteira, etapas no celular, legenda das siglas, ajuda comum,
  inventário e verificação.

**Verificado:** `executar-tema.js` (334, com 5 verificações novas: seletor, trilha no celular, ida e volta, área
de toque, legenda), `executar.js` (4497), `executar-frontend.js` (249), `executar-tutorial-ordem.js` (63),
`executar-ajuda.js` (107), `executar-movimento.js` (59), `executar-revisoes.js` (75),
`executar-tutorial-universal.js` (49), `executar-exportar.js` (69), `executar-idade.js` (71). Navegador (servidor
de medição, dados sintéticos, Chrome sem janela):
- a 375 px, nos dois estilos: Atributos → seletor "1. Conceito" → nome preservado; de volta a "2. Atributos" pelo
  seletor, o ponto distribuído continua; com o nome apagado o seletor não avança e o rodapé diz "O agente precisa
  de um nome.";
- as 8 ações da Revisão (Editar ×3, Alterar ×2, a legenda, Rever em ×2) medem ao menos 40 × 40 px, sem nenhuma
  sobreposição, em 1280 e 375, Legacy e Modern20; com 150% + Compacta: 32 px com mouse (o mínimo do projeto
  nesse caso) e 40 px no celular. Teclado: foco visível em Alterar, Enter leva a Origem com o foco no título,
  troca de origem, Enter em "Voltar à revisão" → nome e classe preservados, origem nova;
- legenda aberta mostra as 9 siglas com o nome; nenhuma rolagem horizontal na página nem no corpo da janela;
- temas personalizados "Sépia" (claro) e "Abismo" (escuro), com cores fora do padrão, nos dois estilos:
  superfícies, textos, seleção (pasta aberta), ação principal e anel de foco (com a cor de foco do tema) legíveis;
- Legacy escuro com o efeito de tela antiga ligado e desligado (Personagens e Revisão): o véu aparece (diferença
  em toda a tela) sem prejudicar a leitura;
- Modern20 claro e escuro, com as sombras de repouso antigas reinjetadas para comparar: Home, Campanha (mesa),
  Perfil, Ajuda, ficha de Ordem, ficha de Ordem II (faixa de recursos) e Mesa de Tormenta20 (cartão de ameaça) —
  grupos, seleção, ações e estados continuam reconhecíveis pelo traço e pelo fundo; nenhuma regressão a corrigir.

**Depende do teste da pessoa:** leitor de tela real no seletor de etapas e na legenda; toque num celular de
verdade (as medidas foram feitas com emulação de toque).

**Backend:** nenhuma mudança; só o site.

### 22. Trilha de etapas clicável no desktop (Ordem I) (09/12/2026)

**Comportamento implementado:** na criação de Ordem, na tela larga, cada etapa já alcançada (menos a atual) da
trilha é um botão ("número nome", sublinhado, altura do alvo de toque, foco visível) que chama o mesmo `irPara` do
seletor do celular: voltar não exige concluir a etapa atual e mantém o rascunho (vindo da Revisão, aparece
"Voltar à revisão"); avançar passa pelas validações do Continuar. Etapas não alcançadas continuam texto sem ação;
a atual mantém `aria-current="step"` e a moldura. A trilha agora alinha os passos pelo centro (o botão mais alto
deixava "1 Conceito" abaixo do passo atual). Celular sem mudança (a trilha segue escondida, com o seletor).

**Verificado:** `executar-tema.js` (verificação nova da trilha). Navegador (medição, 1280 px, Legacy e Modern20):
de Perícias, clicar Origem abre Origem com a origem marcada; Classe e Atributos conservam escolha e ponto; da
Revisão, Origem pela trilha → troca → "Voltar à revisão" mostra a origem nova com nome e classe iguais; com o nome
apagado, clicar Perícias fica em Conceito com "O agente precisa de um nome."; teclado: Tab do X chega a
"1 Conceito", Enter abre a etapa com o foco no título; passos alinhados.

**Backend:** nenhuma mudança; só o site.

### 23. Catálogo, Homebrew e bibliotecas: consulta, lista e retorno (09/12/2026)

**Diagnóstico (telas renderizadas + código), por prioridade:**
1. Homebrew: depois de salvar uma edição a lista virava esqueleto e a rolagem voltava ao topo (o foco caía no
   `body`); no Catálogo, voltar pelo navegador perdia busca, filtros, entradas abertas e posição.
2. Repetição: a linha do Homebrew dizia o tipo duas vezes ("Arma · Ordem Paranormal — Arma") e, nas criaturas, o
   sistema duas vezes; os itens de Ordem não resumiam a mecânica para comparar; no pacote, cada entrada repetia o
   sistema do próprio pacote; nas Criaturas do Catálogo, 241 faixas "Copiar para o Homebrew".
3. Lista: no Catálogo e nas bibliotecas das fichas, cada entrada era uma caixa solta; a contagem não dizia quais
   filtros valiam nem oferecia "Limpar" com resultados; a regra "fonte só recorta a consulta" só aparecia em
   Criaturas.
4. Defeitos: capa desenhada do pacote com o título quebrado letra a letra na janela larga (recuo em % medindo o
   pai); biblioteca de rituais da ficha com rolagem lateral a 375 px (valor longo em `nowrap`); tabela de valores
   médios do editor de criatura vazando a 150%; aba Pacotes cortada na borda a 375 px; seletor de sistema do
   Homebrew ocupando uma faixa inteira; conjuração do ritual numa tira de oito linhas no celular.

**Comportamento implementado:**
- **Catálogo**: linha de situação ("24 de 108 entradas · Elemento: Energia") com "Limpar filtros" (alvo de toque)
  só quando há o que limpar e há resultados; a nota "Filtrar por fonte só muda esta consulta: não liga suplementos
  nem altera fichas ou campanhas." nas listas com filtro de fonte; voltar pelo navegador (só `back_forward`, sessão
  da aba) restaura busca, filtros, entradas abertas, limite e rolagem; entrar pelo menu começa do zero. As Criaturas de Ordem
  continuam abrindo a biblioteca com `homebrew: false` (o oficial separado do Homebrew; nada mudou no conteúdo).
- **Estante de sistemas no celular**: quatro capas por fileira (278 px em vez de ~380; nomes inteiros).
- **Bibliotecas** (Catálogo e fichas, `.bib-itens`): uma moldura com linha entre as entradas; a aberta ganha o fundo
  secundário; Modern20 com cantos só na primeira e na última. Conjuração do ritual no celular com o símbolo em cima
  e os campos em duas colunas. Pares rótulo–valor quebram o valor longo dentro da linha.
- **Criaturas do Catálogo**: sem ações de ficha, "Copiar para o Homebrew" fica na linha do topo, com o nome no
  rótulo acessível; nas fichas e campanhas (com ações) a faixa de ações continua.
- **Homebrew**: o resumo não repete tipo nem sistema; itens de Ordem resumem dano e crítico, Defesa, elemento,
  categoria e espaços (`RAMAHomebrewAdaptadores.resumo`); o sistema é um filtro da barra; no celular as três áreas
  cabem; salvar, duplicar ou excluir recarrega a mesma área sem esqueleto, com a rolagem e o foco devolvidos; trocar
  de área — inclusive a ida a Minhas criações depois de criar fora dela — segue do topo, filtros zerados.
- **Pacotes**: a entrada não repete o sistema do pacote; capa desenhada com o recuo pela própria largura.
- **Editor de criatura**: a tabela de valores médios rola dentro do bloco.
- Editores (item, ritual, classe, criatura), fluxo Sistema → Tipo, rascunhos, opções avançadas e o resumo "o que é
  automático / o que é manual" ficaram como estavam (conferidos, sem reescrita).
- `docs/INTERFACE.md`: "Consultar, filtrar e voltar (Catálogo, bibliotecas e Homebrew)" — os três contextos, lista
  em linhas, linha × detalhes, situação da consulta, voltar sem perder o lugar, filtros na mesma faixa, uma ação por
  linha, valor longo, contexto implícito.

**Verificado:** `executar-tema.js` (351, grupo novo "Catálogo e Homebrew" com 16 verificações),
`executar-homebrew-sistemas.js` (59, 3 novas do resumo de itens de Ordem), `executar.js` (4497),
`executar-frontend.js` (249), `executar-catalogo.js` (63), `executar-criaturas.js` (188),
`executar-criaturas-pagina.js` (59), `executar-pacotes.js` (17), todas as `executar-homebrew-*.js`,
`executar-ajuda.js`, `executar-tutorial-*.js`, `executar-movimento.js`, `executar-revisoes.js`. Navegador (servidor
de medição, Homebrew sintético: arma de nome e descrição longos, item geral, item paranormal, duas criaturas,
classe Vigilante, habilidade, rituais, pacote público "Dossiê do hospital"):
- capturas antes/depois nas mesmas condições (Legacy e Modern20; claro e escuro; 1280 e 375 px): Catálogo de
  Ordem (rituais filtrados com detalhe aberto, itens, criaturas, origens sem resultado), Tormenta20, Vampiro;
  Homebrew (Minhas, Públicas, Pacotes, pacote aberto); criar (Sistema → Tipo); editores de item, ritual, classe e
  criatura; consulta de item; biblioteca de rituais da ficha. O "antes" serviu os arquivos originais pelo navegador
  (interceptação), sem mexer no repositório;
- voltar ao Catálogo pelo navegador: rolagem 1181 → 1181, filtro "Energia" e a entrada aberta restaurados;
- Homebrew a 375 px: editar e salvar "Lanterna" → rolagem 476 → 476, foco em "Opções de Lanterna";
- contextos: biblioteca de rituais de uma ficha só com o livro básico (`suplementos: []`) mostra 82 rituais; o
  Catálogo geral, 108; consultar o Catálogo não alterou a ficha;
- permissões: a conta `editora` abre o pacote público da `dona` pelo link e só vê Importar e Consultar (com o aviso
  de cópias privadas, sem sincronização); a `dona` vê Editar, Gerar código, Copiar link e Excluir; Públicas separa
  "Minhas públicas" e "De outras contas";
- 375 px com 150% e Compacta, nos dois estilos: Catálogo, Homebrew e os editores de item, classe e criatura sem
  rolagem lateral; "Limpar filtros" e "Copiar" com 40 px;
- tema personalizado escuro "Musgo" (cores fora do padrão): seleção, ação principal, foco e superfícies distintos.

**Depende do teste da pessoa:** leitor de tela real na situação da consulta e no botão de copiar com o nome;
toque num aparelho de verdade; o retorno ao Catálogo em outros navegadores (o restauro depende do tipo de
navegação informado pelo navegador).

**Pendências / próximas rodadas:** a linha dos rituais oficiais repete o elemento (no texto e na etiqueta
colorida), mas vem dos dados compartilhados com a biblioteca da ficha — fica para a rodada dos dados; a biblioteca
de criaturas embutida (Ordem) mantém a própria consulta, mas não entra no restauro ao voltar pelo navegador.

**Backend:** nenhuma mudança; só o site.

### 24. Campos personalizados da Universal com os tipos de Ordem I (09/12/2026)

**Comportamento implementado:** o painel "Campos personalizados" da ficha Universal (aba Geral) passa a
oferecer os mesmos tipos da ficha de Ordem I, além do rolável de sempre:
- rolagem por fórmula (`1d20 + @FOR`, `2d6!`, `4d6d1`; o `@` lê o valor do atributo);
- rolável (valor e dado);
- contador (mínimo e máximo opcionais);
- recurso (atual/máximo, com barra);
- anotação (o antigo "informação");
- marcador.

Na edição: um botão "+ Campo" (começa como rolagem 1d20) e, em cada campo, nome, tipo (trocar mantém o nome),
configuração do tipo, subir/descer e apagar com confirmação — o mesmo desenho e as mesmas classes do painel de
Ordem. Fora da edição só se usa: rolar, contar, marcar. Renomear a sigla de um atributo leva junto a fórmula dos
campos; nas regras de teste, contador e recurso contam como número e marcador como ligado/desligado; PDF/PNG
resumem cada tipo — e os campos de Ordem (rolagem, recurso, anotação), que antes saíam vazios no PDF, agora saem
com o resumo. O rolável chamava a rolagem com os argumentos trocados; agora rola pelo mesmo caminho de um
atributo sem fórmula. Correção compartilhada: na anotação (Ordem e Universal), o nome deixava um vão de 8rem
acima do texto.

**Rolagens do Rollem nos campos (ajuste do pedido 24):** o motor já aceitava a sintaxe inteira nos campos de
rolagem, mas a dica só mostrava três exemplos, e na Universal `rolar(@FOR)` e `ultimo(@FOR)` eram recusadas no
clique. Agora:
- a dica da sintaxe (`RAMADados.AJUDA_DA_SINTAXE` e `EXEMPLOS_DA_SINTAXE`) é uma só para a rolagem livre e os
  campos de Ordem e da Universal: exemplos no rótulo e a lista completa no `title`;
- na Universal o campo rola por `RAMATestes.rolarFormula` (`@FOR` é o valor, `rolar(@FOR)` uma rolagem nova,
  `ultimo(@FOR)` o último resultado), com prévia por `RAMATestes.previaDaFormula`;
- em Ordem, uma fórmula com `rolar()`/`ultimo()` desliga o botão e diz por quê, antes do clique.

**Mudança de dados:** `schemaVersion` 39 → 40, sem conversão. `camposCustomizados[].natureza` aceita
`formula` ({ formula }), `contador` ({ valor, minimo, maximo }), `recurso` ({ valor, maximo }) e `marcador`
({ marcado }); natureza desconhecida vira `informacao`. Uma aba aberta na versão anterior recusa a ficha em vez de
transformar os campos novos em texto ao gravar. Documentado em `docs/CHARACTER_SCHEMA.md`.

**Verificado:** `executar-testes-universais.js` (78, 12 novas: normalização e limites de cada tipo, campos
antigos intactos, trocar de tipo, fórmula com @FOR, renomear a sigla, regras, PDF/PNG, exportar e importar,
resumo dos campos de Ordem no PDF; mais 4: `rolar(@FOR)`, `ultimo(@FOR)`, prévia e a sintaxe do Rollem nos
campos — 82 no total), `executar.js` (4497), `executar-as7/as9/as11/suplementos.js` (o número do
schema), `executar-exportar.js`, `executar-tema.js`, `executar-frontend.js`, `executar-tutorial-universal.js`.
Navegador (medição, ficha Universal da `dona`): criar os seis tipos, configurar (máximo 6, texto, fórmula), rolar
a fórmula e o rolável, contador +2, marcar, recarregar — tudo preservado, sem erro no console. Campos com
`rolar(@FOR) + 1d6`, `6#4d6d1` (seis totais), `1d20+5 >= 15` (sucesso/falha) e `10d6 >> 4` (sucessos) rolam na
Universal; em Ordem `10d6 >> 4` rola e `rolar(@AGI) + 2` deixa o botão desligado com o aviso.

**Depende do teste da pessoa:** os campos novos numa ficha Universal real; abrir a ficha numa aba antiga (deve
recusar e pedir para recarregar).

**Backend:** nenhuma mudança; só o site.

### 25. Política de versão: impacto conjunto e o limiar de cinco evoluções (10/12/2026)

**Comportamento implementado:** só a política (nenhuma versão nova). No comentário de `js/versao.js` (a fonte
única): minor pode reunir várias evoluções compatíveis; major pesa profundidade, alcance e mudança nos fluxos
principais; uma evolução é uma capacidade independente percebida por quem usa — partes da mesma funcionalidade
contam juntas, e pedidos, arquivos, commits, telas ou sistemas não são evoluções; com cinco ou mais evoluções de
nível minor, o fechamento reavalia por escrito se o conjunto chega a major, sem promoção automática; uma
transformação dos fluxos centrais pode ser major com menos de cinco; só conta a entrega que fecha. O CLAUDE.md
(passo do fechamento) e o README (seção Versionamento) resumem o mesmo.

**Verificado:** `executar.js` (4497; os testes de versão seguem passando — o formato e `RAMAVersion.proxima` não
mudaram). Leitura cruzada das três fontes, sem orientação conflitante.

**Valerá no próximo fechamento:** a classificação desta entrega aplica a regra nova (agrupar os pedidos da entrega em
evoluções antes de contar).

**Backend:** nenhuma mudança.

### 26. Fichas em uso: Universal e Ordem I — hierarquia, densidade e celular (10/12/2026)

**Diagnóstico (antes):** Universal — a grade de perícias abria buracos ao lado de um grupo com subperícias e
cortava nomes longos com reticências; a aba Geral punha o registro (código, datas, revisão) antes dos campos
personalizados, e cada campo esticava a largura toda (o nome a um palmo do valor); a moldura do modo Edição,
recuada para dentro, riscava rótulos e campos; a 375 px as abas só começavam a 1.457 px (atributos dois por
linha em caixas altas, status em uma coluna com nome cortado). Ordem I — no celular cada perícia era um bloco
de três linhas com rótulo em cada campo (as 28 passavam de 3.000 px); "Carga e capacidade" ocupava ~540 px
antes da lista de itens; o botão "Dano · duas mãos" quebrava o texto em três linhas; o rótulo "Agrupar" dos
rituais ficava colado no alto dos botões; na Progressão, o planejador (Ramificação) ficava entre o NEX e as
escolhas pendentes; no celular, o menu "…" do cabeçalho caía sozinho numa linha. O resumo da sessão, a
separação "ajuste manual × aplicar com as regras" dos recursos e a aba Regras já estavam claros — sem mudança.

**Comportamento implementado:**
- Universal, Perícias: as perícias correm em colunas (`.pericias--colunas`), a principal junto das
  subperícias (recuadas); nomes inteiros, quebrando a linha. A grade das criaturas (`.pericias`) não muda.
- Universal, Geral: campos personalizados primeiro, em colunas (~24rem × escala; a anotação ocupa a linha);
  o registro depois, numa linha só.
- Modo Edição (as duas fichas): a moldura de aviso fica por fora da ficha.
- Celular e painel do combate (≤ 560 px): o selo do salvamento cede a largura (nunca abaixo da palavra mais
  longa) e o "…" fica na primeira linha — com texto a 150%, o "…" desce de linha em vez de o selo passar por
  baixo do seletor de modo;
  até três atributos por linha (dois com texto ampliado ou com quatro atributos — nunca "4 + 1"); status e
  defesa pela largura; nome do status inteiro. Ordem: fora da edição, cada perícia em duas linhas (nome,
  marcas, total e dado; embaixo atributo, grau, treino e extra) — a edição mantém o bloco rotulado.
- Ordem, Inventário: na tela larga, a conta da capacidade e os limites por categoria lado a lado
  (`.ordem-carga`); os botões de item (Ataque, Dano, "Dano · duas mãos") quebram inteiros para a linha de
  baixo (`.item__acoes`, compartilhado com a Universal e o painel de criatura).
- Ordem, Rituais: "Agrupar" alinhado aos botões (só o rótulo dentro de `.filtros__grupo` se centra; os ~30
  grupos de filtro das outras telas, sem rótulo dentro, não mudam).
- Ordem, Progressão: escolhas pendentes logo abaixo do NEX; a Ramificação depois delas.
- Ajuste do pedido 24: as sete demos da Ajuda regeradas para o schema 40 (`executar-ajuda.js` acusava 7).
- Critérios consolidados em `docs/INTERFACE.md` (“Fichas em uso (Universal e Ordem I)”).

**Verificado:** `executar.js` (4497), `executar-frontend.js` (249), `executar-tema.js` (351),
`executar-testes-universais.js` (82), `executar-ajuda.js` (107), `executar-tutorial-universal.js` (49),
`executar-tutorial-ordem.js` (63), `executar-movimento.js` (59), `executar-exportar.js` (69),
`executar-ramificacao.js` (64), `executar-grade.js` (43), `executar-suplementos.js` (56),
`executar-rolagens-efeitos.js` (70), `executar-criaturas.js` (188), `executar-goblins.js` (253),
`executar-catalogo.js` (63). Navegador (medição, conta `dona`; fichas sintéticas "Bia (simples)" com três
atributos próprios, "Lia completa (teste)" com subperícia de nome longo, regras, padrão e seis tipos de campo,
"Jeff (medição)" e "Jeff PD (variação)" com PD, NEX e Experiência e inventário em grade):
- Lia a 375 px: abas de 1.457 → 1.093 px; cabeçalho de 155 → 109 px; sem rolagem lateral;
- Jeff a 375 px: abas a 364 px, "…" na primeira linha; a página da aba Perícias de 3.869 → 2.788 px (Legacy),
  3.813 → 2.689 (Modern20) e 4.022 → 2.894 com texto a 150% e Compacta;
- Lia a 1.280 px, aba Geral: página de 1.452 → 1.277 px; "Carga e capacidade" de Jeff, ~540 → ~460 px no
  Modern20 (a lista de itens sobe, mesmo com a linha a mais do "Dano · duas mãos");
- consultar o total (a conta) e o nome (os usos) de Luta: abre as janelas, nenhuma rolagem, nenhuma
  requisição, o selo continua "Salvo agora";
- painel do combate de verdade (conta `mestre`, combate de teste na "Mesa de medição", janela de 960 px →
  iframe de 473 px) e a ficha em `?painel=1` a 470 px: Lia com atributos 3 + 2, Jeff com as perícias em duas
  linhas, sem cabeçalho de tabela nem rolagem lateral;
- os tutoriais consultam `.pericia__sobre`, `.pericia`, `.status` e `.status__nome`, que mantêm nome e papel;
- capturas antes/depois (mesmas fichas e condições; o "antes" com `js/` e `css/` copiados antes desta rodada,
  interceptados no navegador): Legacy claro e Modern20 claro a 1.280 px, Legacy escuro e Modern20 escuro a
  375 px, todas as abas das quatro fichas; 375 px com texto a 150% e densidade Compacta; tema personalizado
  escuro "Musgo". Dos 204 quadros, os 31 iguais são as telas de Ordem a 1.280 px que a rodada não tocou. As
  capturas acharam um defeito do próprio ajuste, já corrigido: com texto a 150%, o selo do salvamento encolhia
  abaixo da palavra e passava por baixo do seletor de modo.

**Depende do teste da pessoa:** toque num aparelho de verdade (as perícias de Ordem em duas linhas e os
atributos em três colunas); leitor de tela nas linhas da tabela de perícias (a ordem visual mudou só no
celular; a do leitor é a mesma de antes); as fichas reais dela, com nomes e quantidades próprios; o painel do
combate durante uma sessão (trocar de participante com alteração pendente).

**Pendências / 8ª rodada:** tratadas no pedido 30 (o que continua está lá).

**Backend:** nenhuma mudança; só o site.

### 27. Fichas dos outros seis sistemas: criação e uso, Legacy e Modern20 (10/12/2026)

**Diagnóstico (antes):** Oblívio — sem foto, o retrato vazio crescia até a largura do bloco (~690 × 690 px a
1.280 px) e empurrava Coragem, as abas e o corpo para baixo da dobra (abas a 966 px); Vampiro, Goblins,
Tormenta20 e Ordem II fixam o retrato, Oblívio não. BRUTAL — na aba Sobrevivente, as oito cartas de Arquétipo
inteiras vinham antes do que o Arquétipo dá e dos Apegos (Apegos a 2.404 px a 1.280 px), embora a troca seja
rara na sessão. Vampiro — na aba Personagem, o tempo de jogo (sessão, noite, cena, turno: ação da sessão)
vinha depois da identidade (consulta). Criação no celular: a trilha de 12 etapas do Vampiro ocupava cinco
linhas (topo de 160 px a 375 px) e a de 8 do Oblívio, três (86 px). Toque (auditoria a 375 px): nomes que
rolam teste no Vampiro com 19 px de altura, nomes de atributo dos Goblins com 19 e as pílulas de página com
18, o ✎ do Arquétipo de BRUTAL com 20 × 19 e "Ver progressão" de Ordem II com 22. Ordem II e Tormenta20, no
celular e com texto a 150%: títulos de seção recolhível cortados em reticências, perdendo páginas e
qualificadores ("Minijogos (Alpha pp. 24–25; Beta pp. 16–…", "Sugestão de patamar para a mesa (experim…").
Sem mudança: o livro de três colunas de Ordem II, a barra de recursos fixa do Ordem II no celular (37 px, com
94 px de reserva no fim da página: não cobre nada), a ficha e a criação de Tormenta20 (trilha de 8 passos em
duas linhas), a criação direta de BRUTAL e a dos Goblins (trilha de texto em duas linhas).

**Comportamento implementado:**
- Oblívio: retrato no tamanho de cabeçalho, como Vampiro e Goblins (6,5rem; 4,5rem até 640 px) — abas de
  966 → 392 px a 1.280 px; a foto e o botão de trocar continuam.
- BRUTAL, aba Sobrevivente: com Arquétipo escolhido, o que ele dá vem primeiro e as cartas ficam num
  `<details>` "Trocar o Arquétipo — as 8 cartas" ("Ver as 8 cartas…" sem permissão de edição); sem Arquétipo,
  as cartas abertas, como antes. Trocar continua pedindo confirmação. O ✎ do cartão do Arquétipo abre a troca:
  vindo do Thriller, a aba nasce com ela aberta; na própria aba, abre a que está na tela, rola para baixo do
  topo fixo e põe o foco no resumo. Apegos de 2.404 → 1.511 px a 1.280 px. Modern20: o resumo em texto
  corrido.
- Vampiro, aba Personagem: Atributos, Habilidades, Tempo de jogo, Identidade, Campanha.
- Criação de Vampiro e de Oblívio no celular (≤ 560 px): no lugar da trilha, "Etapa N de M" e o seletor
  `.criacao-nav` de Ordem I, com todas as etapas (navegação livre) e a mesma marca da trilha ("✓",
  "· pendente"); depois de ir, o foco volta ao seletor. No Vampiro, a capa fica ao lado. Topo de 160 → 48 px
  (Vampiro) e 86 → 48 px (Oblívio). Acima de 560 px, a trilha de sempre.
- Toque (`@media (pointer: coarse)`): nomes que rolam teste no Vampiro (a linha até os pontos) e nos Goblins,
  o ✎ de BRUTAL e "Ver progressão" de Ordem II com `--alvo-toque`; a pílula de página dos Goblins com 24 px.
  Com mouse, nada muda.
- Ficha (todas, inclusive Ordem I e Universal): o título de seção recolhível quebra a linha em vez de terminar
  em reticências ("Ataque Especial · 3 PE: +10" em Ordem I, a 375 px); fora da ficha o componente continua numa
  linha.
- Goblins, criação: a referência com frase ("1º dado coluna… · p. 4") quebra a linha, com "p. N" inteiro
  (`.gob-fonte--texto`); a referência curta continua numa linha.
- Critérios em `docs/INTERFACE.md` (“Fichas dos outros sistemas”).

**Verificado:** `executar.js` (4497), `executar-frontend.js` (249), `executar-tema.js` (351),
`executar-movimento.js` (59), `executar-ajuda.js` (107), `executar-tutorial-brutal.js` (87),
`executar-tutorial-universal.js` (49), `executar-tutorial-ordem.js` (63), `executar-exportar.js` (69),
`executar-ordem2.js` (171), `executar-ordem2-unificada.js` (49), `executar-tormenta20.js` (114),
`executar-vampiro.js` (257), `executar-oblivio.js` (494), `executar-brutal.js` (122), `executar-goblins.js`
(253), `executar-grade.js` (43) e os Homebrew de BRUTAL (33), Vampiro (42), Oblívio (31), Goblins (53) e
sistemas (59). Navegador (medição, conta `dona`; uma ficha simples e uma completa por sistema, "R5 …
simples/completa", a completa sendo a demo da Ajuda):
- criação de Vampiro e Oblívio a 375 px com toque: o seletor leva à etapa, o foco volta a ele, o nome digitado
  continua ao voltar e seguir; a 1.280 px, a trilha;
- BRUTAL: abrir e fechar a troca e o ✎ (da própria aba e do Thriller) não mudam o selo "Salvo agora"; foco do
  teclado visível no resumo (Modern20 escuro);
- curso de BRUTAL (`?demo=brutal`, painel lateral): capítulo "Criação e identidade" — abrir a criação e
  escolher uma carta marcam "✓ Feito"; nenhum passo do curso aponta para o conteúdo da aba Sobrevivente;
- painel estreito (`?painel=1` a 480 px): Oblívio com retrato de 54 px e abas a 348 px, sem rolagem lateral;
- alvos com toque: Força (Vampiro) 246 × 40, Combate (Goblins) 135 × 40, pílula 44 × 24, ✎ 40 × 40;
- capturas antes/depois (mesmas fichas e condições; o "antes" com `js/` e `css/` copiados antes desta
  rodada, interceptados no navegador): Legacy claro a 1.280 px e Legacy claro e Modern20 escuro a 375 px (todas
  as abas das 12 fichas e cada etapa das seis criações, com os três modos de Ordem II); 375 px com texto a 150% e
  Compacta; tema personalizado "Musgo" (Modern20 a 1.280, Legacy a 375). Dos 393 quadros, 189 iguais (Tormenta20
  inteiro, as criações de Ordem II, BRUTAL e Goblins a 100%, as abas não tocadas) e 204 diferentes. Auditoria
  automática a 375 px: alvos pequenos de 512 para 162 ocorrências (41 tipos resolvidos; ficam os passos da
  trilha de Tormenta20, os links de pendência da revisão do Vampiro e os pontos da criação do Vampiro); a 150%
  com Compacta, os títulos cortados resolvidos (fica o nome no cabeçalho de Tormenta20, repetido no campo
  Nome). Os "sobrepostos" novos são conteúdo rolando sob o rodapé fixo das janelas de criação e as cartas do
  `<details>` fechado (conferido: o campo dos Apegos recebe o toque; as cartas não estão visíveis);
- defeito anterior à rodada, achado pela captura e corrigido: Goblins, etapa Característica, a 375 px com texto
  a 150% — a referência "1º dado coluna, 2º linha; “Role 2 vezes” rola duas · p. 4" numa linha só fazia a janela
  rolar 108 px de lado (69 no Modern20); agora quebra a linha e a janela não rola (o texto é o mesmo).

**Depende do teste da pessoa:** toque num aparelho de verdade (o seletor de etapas do Vampiro e do Oblívio,
os nomes que rolam teste com a área maior); as fichas reais dela em Oblívio sem foto e em BRUTAL com Arquétipo
Homebrew; leitor de tela no seletor de etapas (lê "Ir para outra etapa" e o nome de cada uma).

**Pendências / 8ª rodada:** tratadas no pedido 30 (o que continua está lá). O retrato vazio 3:4 da Ordem II fica, por ser identidade do sistema.

**Backend:** nenhuma mudança; só o site.

### 28. Campanhas: listagem, navegação, seções compartilhadas e mesas, Legacy e Modern20 (10/12/2026)

**Diagnóstico (antes):** Listagem — cada campanha era um cartão com a descrição inteira (a do Vampiro, de
quatro linhas, dobrava a altura da linha), o nome cortado em reticências no celular ("R6 Universal — Campanha
com um nom…") e o papel repetido para quem não participa ("Pública" duas vezes); no Modern20 escuro, a etiqueta
forte ("Mestre", "Diretora", "Testemunha") tinha texto claro sobre fundo claro. Campanha — a descrição repetida
no topo de todas as abas empurrava mesa, combate e ferramentas para baixo; sem capa, o mestre via uma faixa 3:1
vazia (~415 px a 1.280 px) com o nome repetido; a 375 px, depois de um redesenho a aba aberta ficava fora da
tira (Configurações, Viagens, Combate) e nenhuma aba parecia selecionada. Configurações — as oito cartas de
sistema dominavam a página antes de participantes e regras; "Salvar campanha" e "Salvar participantes" não
diziam o que gravavam, e as mecânicas (que valem na hora) não diziam que não têm botão. Documentos — o mestre lia
"2 com acesso", sem saber quem; títulos e rótulos cortados a 375 px. Combate — selecionar outro participante na
vez de alguém não dizia que era só consulta. Cartões da mesa — o resumo cortado ("Guerreiro 1 · níve…",
"Braço d…"). Ferramentas — a sincronização (8 a 20 s) redesenha a ferramenta inteira: o texto digitado e não
enviado sumia e o foco ia para o corpo da página (conferido na Crônica: "Novo Princípio" e o motivo de Máculas
apagados por um vínculo feito por outra conta); a Crônica do Vampiro, com todos os formulários de criação
abertos, tinha 3.909 px a 1.280 px; as regras opcionais dos Goblins empurravam o combate; na Mesa de
Tormenta20 os botões de ação colavam no nome.

**Comportamento implementado:**
- Listagem (`js/paginas/campanhas.js`, `css/layout.css` + Modern20): linhas numa moldura
  (`.registros--campanhas`), como Personagens. Nome inteiro (quebra), etiquetas de sistema e papel, contexto
  ("N personagem(ns) seu(s)…"; "Nenhum personagem seu vinculado" para quem joga; "Você não participa" para quem
  só vê a pública, sem etiqueta de papel), descrição em duas linhas e menor, data e "Linha // X" no fim. A 560 px
  ou menos, a data desce para uma linha só. Modern20: a etiqueta forte usa a cor de texto da seleção.
- Topo da campanha: título, trilha e "Todas as campanhas"; a descrição inteira vai para a Visão geral, entre a
  capa e a mesa. Sem capa, o mestre vê uma linha: "Esta campanha ainda não tem capa. + Adicionar capa". O nome
  sobre a capa quebra a linha.
- Tira de abas: a cada desenho, se a aba aberta não está à vista, ela é centralizada na tira (sem rolar a
  página); a borda esmaece do lado em que há mais abas (`data-mais`, máscara em CSS).
- Configurações: Campanha, Participantes, Sistema da campanha, Suplementos, Mecânicas opcionais, Regras da
  mesa, Zona de risco. Ao lado de cada Salvar, o que ele grava ("Grava nome, descrição, visibilidade e rolagens
  do mestre — só este bloco."; "Grava só a lista de participantes. Ao tirar alguém da campanha, os personagens
  dessa pessoa saem da mesa junto."); nas mecânicas, "Cada caixa vale na hora, sem botão de salvar.". A troca de
  sistema fica num `<details>` "Trocar o sistema da campanha", com a explicação antes das cartas; a troca em si
  e a confirmação não mudaram.
- Documentos: o mestre vê quem recebe — "só você" (ninguém marcado continua sendo só o mestre), "toda a mesa",
  "para Dona" / "para Dona, Editora e mais N", e "· N fora da mesa" para quem saiu. O título do recolhível e
  o rótulo quebram a linha no painel da campanha.
- Combate (mestre): acima da ficha consultada, no painel ao lado e na gaveta, "Só consulta. Rodada N: a vez
  continua com X — passar o turno é em “Próximo turno”." (traço tracejado); na vez, "consultando quem está com a
  vez" (traço cheio). Escolher não muda a vez; passar continua sendo o botão.
- Cartões da mesa e ordem de combate: nome e linhas de resumo quebram a linha em vez de cortar.
- Rascunhos (`U.manterRascunhos`, `js/util.js`): nas dez ferramentas (Hexatombe, Hacking, Perigos, Viagens,
  Crônica, Covil, Oblívio, Diretora, Mesa de Tormenta20 e de Ordem II), o redesenho que vem da sincronização
  devolve ao campo de mesmo rótulo o texto ou a escolha que a pessoa mexeu e não enviou, com foco e seleção —
  se o servidor não trocou aquele valor no meio-tempo (se trocou, vale o do servidor). O campo devolvido recebe
  "input" e, ao sair (ou na hora, se a pessoa já tinha saído), "change", para o formulário guardar o valor. O
  redesenho da própria ação (U.trocar) continua limpando o formulário enviado.
- Crônica (Vampiro): "+ Novo PN", "+ Nova relação", "+ Novo conflito", "+ Novo teste estendido", "+ Entrar em
  Memoriam" e "+ Registrar favor" recolhidos; abertos, continuam abertos depois de gravar (o formulário volta
  limpo). Princípios e Anotar como antes.
- Covil (Goblins): regras opcionais e a gravação num `<details>` "Regras opcionais e adaptações · N
  ligada(s)"; a nota diz "Marcar não muda nada até salvar.".
- Mesa de Tormenta20: cada personagem numa linha, quem é e estado à esquerda; Dano, Condição e Teste de
  sangramento juntos à direita (no estreito, descem juntos).
- Critérios em `docs/INTERFACE.md` ("Campanhas: listagem, navegação e mesas") e a linha de Campanhas do
  inventário de telas.

**Verificado:** `executar.js` (4497), `executar-frontend.js` (249), `executar-coordenacao.js` (19),
`executar-tema.js` (351), `executar-movimento.js` (59), `executar-ajuda.js` (107), `executar-mesa-regras.js` (73),
`executar-backend.js` (2516), `executar-vampiro.js` (257), `executar-goblins.js` (253), `executar-tormenta20.js`
(114), `executar-brutal.js` (122), `executar-oblivio.js` (494), `executar-ordem2.js` (171),
`executar-ordem2-missoes.js` (140), `executar-revisoes.js` (75), `executar-suplementos.js` (56), os tutoriais
(Universal 49, Ordem 63, BRUTAL 87), `executar-dados.js` (79) e `executar-feedback.js` (89). `testes/lugar.html`
(navegador): 20 de 20, com sete casos novos de `U.manterRascunhos` (texto, foco e seleção devolvidos; campo já
deixado; "change" ao sair; valor novo do servidor vence; a própria ação limpa). Navegador (medição; campanhas
"R6 …" com as demos da Ajuda e campanhas "Z teste …" para as ações):
- critério 6 (Ordem I, "Z Ocultista NEX 25"): Regras da mesa, "+ Regra", PE × 2 — a prévia mostra 25 → 50;
  acrescentada ao rascunho, a campanha no servidor continua com `operacoes: []` e a ficha com a mesma revisão;
  "Descartar" volta a "Nenhuma regra.";
- critério 2: documento só para a Dona — a Dona recebe, a Editora não; desmarcada a Dona, a resposta do servidor
  para ela não traz mais o documento;
- critério 3 (375 px, mestre, combate ativo com a vez de Jeff): ver a ficha da Aberração abre a gaveta com a nota
  de consulta, a vez continua com Jeff; Esc fecha e o foco volta ao nome, com contorno visível;
- critério 4: na Crônica, com texto em "Novo Princípio" e no motivo de Máculas, a Dona vincula uma ficha — a
  ferramenta redesenha, os dois textos continuam, o foco volta ao campo com o cursor onde estava; "Adicionar"
  grava e limpa;
- critério 5: abrir todos os recolhíveis das dez ferramentas (consulta) não muda a revisão de nenhuma; clique duplo
  em "Adicionar PN" (Crônica) e em "Salvar e aplicar às fichas" (Covil) grava uma vez (revisão +1, um PN só);
- regras opcionais dos Goblins abertas por clique continuam abertas depois de salvar, com a contagem nova;
- tira de abas a 375 px: depois de abrir Viagens, a tira rola até a aba e as duas bordas esmaecem;
- Crônica (R6, 1.280 px): 3.909 → 3.015 px; resumos dos formulários com 40 px de altura;
- capturas antes/depois (mesmas campanhas e dados; o "antes" com `js/` e `css/` copiados antes desta rodada,
  interceptados no navegador; a listagem do "antes" refeita com as mesmas campanhas do "depois"): mestre, Dona
  e Leitora (pública do Vampiro) em Legacy claro a 1.280 px e Modern20 escuro a 375 px — listagem, criação, todas
  as abas das oito campanhas "R6" e o combate com uma ficha consultada; mestre e Dona a 375 px com texto a 150% e
  Compacta (Legacy claro e Modern20 escuro); tema personalizado "Musgo" (Modern20 a 1.280, Legacy a 375). Dos 474
  quadros, 27 iguais e 447 diferentes. Auditoria automática: textos cortados de 43 → 0 (100%), 152 → 0 (150% com
  Compacta) e 41 → 0 (Musgo) — nomes da listagem, títulos de documento, nome e resumo dos cartões da mesa, nomes
  na ordem de combate; nenhuma página rola de lado (só a tira de abas, de propósito); os alvos pequenos que
  restam são anteriores (pendências abaixo); os "sobrepostos" são o link da linha sob o botão de opções, como
  antes;
- dois ajustes que as capturas pediram: na gaveta do celular a nota de consulta encostava na borda e abria um
  vão até a ficha — agora fica no recuo da ficha; na ordem de combate, com texto a 150%, os nomes cortavam
  ("Aberração…", "R6 ordem…", anterior à rodada) — agora quebram a linha e a etiqueta do tipo desce.

**Depende do teste da pessoa:** a sincronização de verdade (duas janelas ou duas contas, com a planilha) enquanto
digita numa ferramenta; toque num aparelho na tira de abas (rolar até a aba escondida, o esmaecido); leitor de
tela na nota de consulta do combate e nos rótulos "para Dona" dos documentos; as campanhas reais dela com capa e
descrição longa.

**Pendências / 8ª rodada:** tratadas no pedido 30.

**Backend:** nenhuma mudança; só o site.

### 29. Home, Perfil, Ajuda, tutoriais, entrada e suporte, Legacy e Modern20 (10/12/2026)

**Diagnóstico (capturas do antes, Legacy claro 1.280 e Modern20 escuro 375):** na Home do celular, leque de
capas, sigla, título, parágrafo e três números vinham antes das ações (~700 px); "Por onde começar" repetia os
destinos. No Perfil, o texto dizia que o efeito de tela antiga segue a conta (é deste navegador). Na Ajuda, a
busca só ia para o endereço com Enter, e Voltar depois de abrir um resultado perdia o termo; o artigo de curso
tinha onze botões "Começar" principais e nenhum destaque para a tentativa em andamento. No tutorial, a tarefa
vinha depois de três ou quatro parágrafos (no celular, abaixo da dobra do painel). No histórico a 375 px os
títulos cortavam ("v9.26.0 — TRANSCRITO") e eram mais de cem cartões numa coluna. As falhas de conexão do login,
do pedido de acesso e do Feedback usavam a frase geral, que promete reenvio automático (vale para a ficha, não
para esses formulários).

**Comportamento:**
- Home (`js/paginas/home.js`, `css/home.css`, Modern20): logo abaixo do título, "+ Criar personagem"
  (principal, `personagens/?novo=1`, o destino que já existia) e "Ver meus personagens"; depois "Outros
  destinos" (Campanhas, Catálogo, Homebrew, Ajuda, uma linha cada); o parágrafo de apresentação por último.
  Saíram os números e "Por onde começar". O leque de capas fica (decorativo), depois do texto no celular. A
  estante pelo registro de sistemas, edições, suplementos e créditos não mudaram.
- Perfil (`js/paginas/perfil.js`, `css/perfil.css`, Modern20):
  - Aparência em dois blocos: "No editor de aparência" (tema e estilo com "segue a conta"; tela antiga com "só
    neste navegador", e "aparece no Legacy" quando o Modern20 está em uso; botão "Personalizar aparência") e
    "Só neste navegador" (tamanho e densidade). Os valores em uso são os confirmados, não os da prévia do editor
    aberto por cima. O editor, a prévia reversível e o tema da ficha não mudaram.
  - Temas de dados: "Desbloqueados nesta conta" (ou a linha que aponta para Resgatar código) e "Públicos · de
    todas as contas".
  - Importações: cartões "Ficha do R.A.M.A.", "Item para o Homebrew" e "Ficha do CRIS", cada um com "Tenho …" e
    o verbo do botão ("Escolher arquivo", "Colar link"); os fluxos e formatos são os de antes.
- Ajuda (`js/paginas/ajuda.js`, `js/ajuda/progresso.js`, `css/ajuda.css`, Modern20):
  - a busca entra no endereço a cada digitação e sugestão (`replaceState` com `?busca=`); abrir um resultado
    guarda o guia aberto no estado da entrada; Voltar devolve termo, resultados e foco no resultado. `?guia=`
    direto continua igual.
  - capítulos: um só botão principal (o Continuar da tentativa mais recente, ou o primeiro a fazer); faixa
    "Em andamento" com o nome, a situação e "Continuar"; o atalho do topo de um artigo de curso fica comum.
  - os guias "Personalizar a aparência" e "Importar ficha" acompanham os nomes novos (`js/ajuda/artigos.js`).
- Tutoriais (`css/ajuda.css`, Modern20): a tarefa da vez fica presa na base da área rolável do painel, com fundo
  opaco — com texto longo, texto a 150% ou pouca altura, o contexto rola por trás e "Sua vez" / "Tente de novo" /
  "Feito" não sai de vista; o controle destacado continua visível acima do painel. Nenhum texto foi escondido (uma
  primeira versão recolhia a explicação longa, mas na etapa "Campanha e acesso à ficha" o parágrafo recolhido era
  a situação que a pergunta usa — descartada). `js/tutorial.js`, estados, poses, regras do obrigatório e da
  revisão, recolher, Pausar e identificadores não mudaram.
- Entrada (`js/auth.js`, `css/componentes.css`):
  - login: falta de campo diz qual e põe o cursor nele; sem resposta do servidor (rede, prazo, servidor fora)
    diz para conferir a internet e tocar em "Acessar arquivo" de novo, com o usuário mantido; senha recusada pede
    conferir. A senha continua limpa depois de cada tentativa.
  - pedido de acesso: prévia entre os campos e o botão (no celular, logo abaixo dos campos); o recado e o botão
    numa faixa abaixo das duas colunas; sucesso diz que a conta só existe depois do cadastro pelo administrador;
    falha de conexão diz que nada foi enviado e que "Tentar novamente" não duplica. Senha mascarada com o olho e o
    aviso antes de enviar, como antes.
- Feedback (`js/feedback.js`, `css/componentes.css`): o que vai junto (versão, página, data) virou uma lista à
  vista; falha de conexão com a frase própria (nada enviado; "Tentar novamente" não duplica); a página Ajuda,
  Catálogo e Criaturas aparecem pelo nome no contexto.
- Histórico (`js/app.js`, `css/layout.css`, Modern20): "Versão atual" aberta no alto; "Versões anteriores" por
  série (a 9 aberta, as outras recolhidas); títulos quebram a linha. A regra do aviso "foi atualizado" não mudou.
- Critérios em `docs/INTERFACE.md` ("Home, Perfil, Ajuda, tutoriais, entrada e suporte") e as linhas da Home e
  do Perfil no inventário.

**Verificado:** `executar.js` (4497), `executar-frontend.js` (249), `executar-tema.js` (351),
`executar-movimento.js` (59), `executar-ajuda.js` (107), `executar-feedback.js` (89), `executar-coordenacao.js`
(19), `executar-backend.js` (2516), `executar-dados.js` (79) e os tutoriais (Universal 49, Ordem 63, BRUTAL 87).
Navegador (medição):
- critério 1: Dona na Home a 375 px — as duas ações logo abaixo do título; "+ Criar personagem" abre
  `personagens/?novo=1` com "Que tipo de ficha?";
- critério 2: no editor, prévia do Modern20 (a tela muda, origem "prévia"), Cancelar → Legacy e o tema da conta
  de volta; a lista em uso diz onde vale cada valor;
- critério 3: "compartilhar ficha" digitado sem Enter → `?busca=` no endereço; abrir o 2º resultado e Voltar →
  termo, 12 resultados e foco no resultado aberto; `?guia=compartilhar-ficha` direto abre o artigo;
- critério 4: `novata` — obrigatório, sem Encerrar; avançar e recarregar volta à etapa 1. Dona — "(revisão)",
  com Encerrar, e o texto de conclusão já registrada. Curso de Ordem: prática do resumo feita ("Exercício salvo
  na sua conta"), Pausar → lista com a faixa "Em andamento, 1 prática feita · Continuar" → Continuar volta à
  etapa 2, com a prática feita e a mesma ficha de exercício;
- painel a 375 × 600 com texto a 150% e Compacta: na etapa "Normal e Edição" o texto rola por trás e a tarefa
  continua inteira na base, com o controle destacado à vista;
- critério 5 (375 px com toque emulado): etapa "Gastar um recurso" — Dica aberta, "+" no PV → "Tente de novo"
  com a pose de correção, Próximo travado, tarefa, dica e controle visíveis juntos; "−" pelo teclado (Enter) →
  "Feito", Próximo liberado. Curso de Ordem, "De onde vem um número": "Ir até o controle" recolhe o painel com a
  tarefa à vista e foca o "MÁX 28 ="; tocar abre a janela da conta e o painel recolhido mostra "Feito" e
  "Próximo" por baixo dela;
- critério 6: Feedback com o Discord simulado em falha → "O feedback não foi entregue … O que você escreveu
  continua aqui", foco em "Tentar novamente"; de volta ao normal, tentar de novo entrega uma vez. Pedido de
  acesso sem rede (chamada recusada no navegador) → frase de conexão, campos mantidos, senha mascarada; com a
  rede de volta, "Tentar novamente" pede a confirmação e entrega uma vez. Login: só usuário → "Informe a senha."
  com o cursor na senha; sem rede → frase de conexão com o usuário mantido. Histórico pelo rodapé: versão atual
  aberta, nove séries, nenhum título cortado a 375 px;
- capturas antes/depois (mesmo servidor de medição; o "antes" com `js/`, `css/` e as páginas da Home, Perfil e
  Ajuda copiados antes da rodada, interceptados no navegador): entrada, pedido de acesso, Home, as quatro seções do
  Perfil, Ajuda (início, busca, curso, guia), Feedback, histórico, tutorial inicial (revisão, etapa com tarefa e
  dica), curso de Ordem e `novata` — em Legacy claro a 1.280 px e Modern20 escuro a 375 px; as mesmas a 375 px com
  texto a 150% e Compacta; e com o tema personalizado "Musgo" (Modern20 a 1.280, Legacy a 375). Dos 108 quadros,
  56 iguais e 52 diferentes (os iguais são os tutoriais e a ficha, onde nada mudou na altura de 812 px — a tarefa
  presa só aparece com pouca altura, conferida no navegador). Auditoria automática: títulos cortados do histórico
  2 → 0 e 16 → 0 (150%); os 51 cortes que restam a 150% são nomes de perícia da ficha de Ordem dentro do curso,
  iguais antes e depois (da ficha, fora desta rodada); um corte igual no Musgo (a mesma perícia). Um ajuste que as
  capturas pediram: a 150% a linha "Tenho …" das Importações (mais longa agora) empurrava a página para o lado
  (+31/+47 px) — agora quebra a linha; recapturado, sem rolagem lateral. Os "sobrepostos" são o olho da senha
  sobre o campo, de propósito.

**Depende do teste da pessoa:** a conta real dela na Home e no Perfil (temas de dados desbloqueados de verdade,
códigos); o envio real ao Discord do Feedback e do pedido de acesso; o tutorial num celular de verdade, com
teclado virtual aberto e pouca altura; leitor de tela no painel do tutorial ("Mais sobre esta etapa") e na faixa
"Em andamento".

**Limitações:** o leque de capas da Home continua (decorativo) e ocupa ~130 px no celular depois do texto; a
série 9 do histórico tem 56 versões numa lista só (recolhidas); "Ir até o controle" recolhe o painel, como antes.

**Pendências / 8ª rodada:** tratadas no pedido 30, que traz também o roteiro de teste manual.

**Backend:** nenhuma mudança; só o site.

### 30. 8ª rodada: integridade em Campanhas, pendências de interface e fluxos completos, Legacy e Modern20 (11/12/2026)

**Rascunhos e sincronização em Campanhas** (refinados no pedido 31: confirmação antes dos efeitos, envio
por identidade e formulário, recuperação persistente) (`js/util.js` e as dez ferramentas que redesenham inteiras:
Crônica, Covil, Mesa da Testemunha, Mesa da Diretora, Mesa de Tormenta20, Mesa de Ordem II, Hexatombe, Hacking,
Perigos e Viagens; `js/paginas/campanha.js`):
- Identidade do rascunho: campo + registro + conta + campanha + ferramenta (papel e exercício entram no escopo).
  O registro vem da cadeia explícita de `data-registro` (id do PN, da relação, da intenção…); sem id, o nome do
  item, e com nomes repetidos não adivinha pela posição. Os recolhíveis abertos seguem a mesma identidade: ao
  reordenar, "Notas e visibilidade" continua aberto no mesmo PN, e o recolhível em volta de um campo com foco
  reabre antes de devolver o foco.
- Ação própria (`U.prepararEnvio`): só o formulário de onde a ação partiu e só os valores enviados e confirmados
  saem; o que foi digitado durante a gravação e os outros formulários ficam. Redesenho de fora mantém rascunho,
  foco, cursor e seleção.
- Conflito: vale o servidor; aparece "Recuperar o que você digitou", que devolve o texto ao campo sem gravar.
  Restaurar nunca grava sozinho (`U.restaurandoRascunhos`).
- Ordem das leituras (`U.ordemDeLeituras`): a resposta de uma leitura pedida antes de uma gravação, ou com revisão
  menor que a da tela, é descartada; sem revisão, vale a ordem do pedido; troca de campanha, ferramenta ou papel
  descarta as respostas pendentes.

**Mesa, combate e toque:**
- Gaveta e painel de consulta do combate: "Vez de X · Exibindo Y" e, embaixo, "Rodada N. Ajustar PV e notas desta
  criatura aqui não passa a vez — passar é em “Próximo turno”" (na ficha de jogador, "Ajustar a ficha aqui…"),
  fiel ao que dá para editar ali. Fechar devolve o foco ao botão que abriu; trocar de participante com gravação
  pendente espera a gravação.
- Mesa de Ordem II: "Pedir" é o único botão principal. "Carregar a cena" (rara, com confirmação) virou botão
  comum. O fim de cena desceu para o painel "Encerrar a cena · Cena N", com a linha das consequências à vista e o
  botão "Encerrar a cena e abrir a próxima"; a confirmação diz o que acontece e "Não dá para voltar à cena
  encerrada."
- Hexatombe: Intenções em linhas curtas (nome, etiqueta Desbloqueada/Bloqueada, estado), "Missão e recompensa"
  recolhida, desbloqueadas primeiro, título "Intenções · N de M desbloqueada(s)"; "Registrar cumprimento…" abre a
  escolha de quem cumpriu. A vista do jogador usa a mesma linha.
- Goblins: os "p. N" das faixas de regra têm 40 px de altura (no meio do texto continuam na altura da linha). O
  interruptor das regras opcionais: caixa de 14 px dentro de um rótulo de 299 × 40 px (o toque pega o rótulo).

**Personagens, Catálogo, rituais:**
- Personagens no celular: foto, corpo, alça (28 px) e menu em quatro colunas, data na segunda linha — linhas de
  128 → 102 e 111 → 85 px.
- Catálogo → Ordem → Criaturas e aliados: Voltar do navegador devolve busca, filtros, elementos, o item aberto, o
  limite e a posição (`consulta()` da biblioteca embutida, `aoCarregar`).
- Linha do ritual oficial: sem os elementos repetidos ao lado da etiqueta (`RT().linhaSemElementos`, só na
  apresentação; "exige todos os elementos" quando é o caso).
- Cartão fechado do ritual na ficha: "Custo X PE · Execução · Alcance", "+ N formas avançadas", a etiqueta "DT N
  nesta ficha" (valor em jogo, separado dos dados do livro) e "Retido · X PE"; "Usar ritual" só aberto.

**Fichas e criação:**
- Universal a 375 px: "Ir para as seções ↓" no fim da identidade (rola até a aba aberta e põe o foco nela);
  caixas de atributo mais baixas. A 470–480 px os três status ocupam duas linhas, sem um sozinho.
- Ordem I: cabeçalho por largura do próprio bloco (`@container`, em `em`, acompanha o tamanho do texto): a 125 e
  150% o selo do salvamento ocupa a linha inteira e modo, lápis e menu descem juntos. Perícias rápidas em duas
  linhas quando a coluna fica estreita: 0 nomes cortados a 150% (eram 23).
- Tela baixa (até 560 × 640 ou 480 de altura): o cabeçalho da ficha rola com a página em vez de ficar preso — a
  375 × 560 com 150% ele ocupava um terço da altura, junto da barra fixa de ações.
- Tormenta20: no celular a barra fixa mostra Teste, Atacar, Manobra (rolam de lado) e "Turno e cena ▴", um menu que
  abre para cima com Início do turno, Fim de cena, Descansar e Condição (Sangrando continua à vista quando vale).
  Passos da criação com alvo de toque e foco visível.
- Vampiro: pontos da criação com 28 px (36 no toque), contíguos, círculo desenhado por dentro; na tela larga o
  nome encosta nos pontos (coluna de 10em); no toque, as linhas com nome perdem a borda e o respiro duplicado (40
  → 36 px de passo efetivo, aba 3.820 → 3.636 px).
- Oblívio: barras de Estresse limitadas a 34em (eram ~900 px na tela larga); na criação estreita, nome do
  atributo inteiro e o passo à direita (Determinação deixou de quebrar no meio a 125 e 150%).

**Ajuda, entrada e suporte:**
- Curso com tentativa em andamento: só a faixa "Em andamento · Continuar" é principal; nenhum cartão concorre.
- Pedido de acesso e Feedback sem resposta: "Não conseguimos confirmar o envio. Confira a conexão e tente
  novamente" + que os dados continuam e que a mesma mensagem não chega duas vezes; senha mascarada, mesmo id de
  operação no reenvio. Recusa confirmada: o que falhou e o que fazer (429 → "Canal ocupado… (cerca de N s)"; 404 →
  "Pedido indisponível… Fale direto com quem administra o R.A.M.A.").

**Verificado:**
- Suítes: `executar.js` 4.497; frontend 249, coordenação 19, tema 351, movimento 59, ajuda 107, feedback 89, os
  três cursos (49/63/87), catálogo 63, criaturas-pagina 59, criaturas 188, os sete sistemas, as quatro de Ordem II,
  backend 2.516, mesa-regras 73 e as demais da lista do CLAUDE.md, 0 falhas; `testes/lugar.html` 40 certas, 0
  falhas (novas: reordenar com recolhível aberto, tirar e incluir PN, sem id e nomes repetidos, envio pelo
  formulário de origem, edição durante a gravação, conflito e recuperar, leituras 12/13/14, sem revisão, troca de
  escopo). Um teste antigo de criaturas-pagina esperava a frase de sucesso do pedido de acesso de antes do pedido
  29 — atualizado.
- Navegador (`rama-medicao`, dados fictícios):
  - Crônica com dois PNs: reordenar (o rascunho e o recolhível seguem o PN; foco e seleção mantidos; nada
    gravado); tirar um e incluir outro (ninguém recebe o texto, nem ao sair do campo); trocar de aba descarta.
  - Dois formulários: enviar o Princípio com 1,5 s de atraso e clique duplo → 1 gravação, o campo enviado limpa,
    "Nome da cena" e a edição feita no trânsito ficam; falha simulada mantém tudo; conflito na Época → o servidor
    vale, "Recuperar o que você digitou" devolve sem gravar.
  - Leituras: resposta velha (rev 8) depois da gravação da 9 ignorada; a gravação seguinte sem conflito; a
    atualização da 11 vinda de outra janela entra.
  - Envio sem resposta (o servidor recebe, a resposta se perde) no Feedback e no pedido de acesso: mensagem nova,
    dados e máscara mantidos, reenvio com o mesmo id → o Discord simulado recebe 1. Documento só para Dona: a
    editora não recebe nem na resposta crua; revogado, a lista esvazia e a imagem responde "não encontrado".
  - Consulta sem gravar (perícias, composição do total, cartões de ritual): rev 2 → 2.
  - Combate a 475 px: nota fiel, Escape devolve o foco ao gatilho, troca com PV pendente espera e grava (rev 2 →
    3) sem passar a vez; "Próximo turno" muda a nota.
  - Catálogo de criaturas: Sangue + busca "a" + Carente aberto, rolado a 752 px → Personagens → Voltar: tudo igual
    (32 criaturas, Carente aberto, y 752).
  - Ajuda (curso de Ordem com tentativa): 1 principal na página, o "Continuar" da faixa.
  - Covil a 375 px; Hexatombe a 375 px (seis intenções de 81 px, resumo de 40 px); Mesa de Ordem II (um principal;
    diálogo do encerramento conferido e cancelado).
  - Medidas citadas acima: Personagens, Universal 375/475, Ordem 100/125/150%, Tormenta20 375 com 150%, Vampiro
    375/1.280 e criação, Oblívio 1.280 e criação a 375 (100/125/150%), cartão de ritual.
  - Modern20 a 375 px: barra e menu de Tormenta20, linhas de Personagens (90–110 px), sem rolagem lateral; Ordem a
    1.280 px com 100 e 150%: 0 cortes nas perícias rápidas.
  - Caso de maior risco: Tormenta20 a 375 × 560, 150%, Compacta e tema personalizado "Musgo" — menu inteiro acima
    da barra, sem rolagem lateral; motivou a regra do cabeçalho em tela baixa (conferida: deixa de ficar preso).
  - Cortes de título a 375 px com 150%: Catálogo (oito categorias, títulos quebram a linha) e as abas das campanhas
    de Vampiro e de Ordem com recolhíveis abertos — 0 cortes (só os textos para leitor de tela, ocultos de
    propósito).

**Depende do teste da pessoa:** aparelho de verdade (toque nos pontos do Vampiro, menu "Turno e cena", tela baixa
com teclado virtual); leitor de tela (nota da gaveta, faixa "Em andamento", recolhíveis reabertos); Discord e
Apps Script reais no pedido de acesso e no Feedback; duas pessoas de verdade editando a Crônica ao mesmo tempo;
"Registrar cumprimento…" com uma intenção desbloqueada (na mesa de medição todas estavam bloqueadas).

**Limitações:** não há capturas "antes" desta rodada — o antes são as medidas registradas nos pedidos 26–29 e
repetidas aqui; troca de perfil, de exercício e de campanha com rascunho, e a resposta sem revisão, só nos testes
de `lugar.html` (o escopo entra na identidade por construção); os comportamentos aprovados nas rodadas anteriores
(retrato vazio do Oblívio, Arquétipo e Apegos do BRUTAL, referências dos Goblins, rascunhos da Ordem II por modo,
seletores, trilha da Ordem I) foram conferidos pelas suítes, sem nova passada visual.

**Pendências que continuam:** perícias de Ordem na edição, no celular, no bloco de três linhas; no cartão fechado
do ritual, a quebra pode deixar um "·" no começo da segunda linha; os "p. N" no meio do texto dos Goblins seguem a
altura da linha; a aba Personagem do Vampiro no celular continua mais longa que antes do pedido 27.

**Roteiro de teste manual (servidor local, `Abrir testes.cmd` → `http://localhost:8124/__testes`):** contas
fictícias; duas contas = janela comum + privativa; duas janelas da mesma conta = mesmo perfil. 375 px: F12 → modo
dispositivo. 150% e Compacta: Perfil → Aparência → "Só neste navegador".
1. Personagens e criação de Ordem I (dona): a 375 px, ficha de nome longo numa pasta — nome inteiro, campanha e
   menu ⋯ na linha. "+ Adicionar personagem" → Ordem → criação guiada: Conceito, avançar, voltar pelo seletor
   "Etapa N de M"; avançar com obrigatório vazio (aviso e cursor no campo). Tela larga: voltar por uma etapa
   alcançada na trilha. Na Revisão, trocar a Origem: nome, classe e atributos ficam.
2. Catálogo e Homebrew: Ordem → Criaturas e aliados → um elemento (ex.: Sangue) e uma busca → abrir uma criatura
   mais abaixo → Personagens pelo menu → Voltar: filtros, criatura aberta e posição iguais. Rituais com filtro de
   elemento: a linha não repete o elemento da etiqueta. Homebrew: editar e salvar um ritual próprio → lista no
   mesmo lugar, com o foco.
3. Universal e Ordem I: Universal a 375 px → "Ir para as seções ↓" (rola e põe o foco na aba aberta); um contador
   e um campo rolável; no combate estreito (470–480 px), três status em duas linhas. Ordem a 150% + Compacta:
   perícias rápidas com nome inteiro, total e dado (Tab passa pelo nome e pelo total). Ritual fechado: "Custo · Execução
   · Alcance", "+ N formas avançadas", "DT N nesta ficha"; "Usar ritual" só aberto; abrir e fechar não muda PE.
4. Tormenta20, Vampiro e Oblívio: T20 — passos da criação com foco visível; ficha a 375 px: Teste, Atacar,
   Manobra e "Turno e cena ▴" (Início do turno, Fim de cena, Descansar, Condição; abre para cima); a 375 × 560 o
   cabeçalho rola com a página. Vampiro — pontos vizinhos na criação (cada um um alvo, sem vão), voltar pelo
   seletor e conferir o rascunho; a 1.280 px, nome junto dos pontos. Oblívio — Determinação e Mente inteiras na
   criação estreita, retrato vazio na ficha, Estresse com largura de leitura na tela larga.
5. BRUTAL, Goblins e Ordem II: BRUTAL — Apegos no Sobrevivente; ✎ do Arquétipo abre as cartas; Cancelar mantém o
   anterior (repetir com um Arquétipo Homebrew, se houver). Goblins — "p. N" nas faixas das regras do Covil;
   Característica da criação a 150%. Ordem II — preencher uma etapa na "Criação guiada", trocar para "Ficha
   pronta" e voltar; na Mesa, "Pedir" é o único principal; "Encerrar a cena e abrir a próxima" mostra as
   consequências e "Não dá para voltar à cena encerrada." (Cancelar).
6. Campanhas e combate (mestre): Mesa de medição (ou outra de Ordem) → Combate → "+ Novo combate" com um
   personagem e uma criatura → "Iniciar combate". Na vez do personagem, "Ver a ficha de" a criatura: "Vez de X ·
   Exibindo Y" e "Rodada 1. Ajustar PV e notas desta criatura aqui não passa a vez…"; Esc fecha e o foco volta
   ao botão; ajustar PV e trocar logo de participante (espera gravar); "Próximo turno" muda a nota. A 375 px,
   Configurações (fim da tira) continua à vista depois de uma atualização.
7. Documentos e regras: "+ Documento", "Quem pode ver" só Dona → rótulo "para Dona"; dona vê, editora não;
   Editar → desmarcar Dona → Salvar: some para dona. Configurações → "+ Regra": "Procurar o valor" (PE), "Fator"
   2, "Prévia com" uma ficha → o PE dobra; Cancelar, sem "Salvar regras".
8. Crônica e rascunhos: campanha de Vampiro em duas janelas → Crônica. Escrever em "Novo Princípio" e em outro
   formulário (ex.: o nome da cena); enviar só o Princípio → o outro texto fica. Cursor (com seleção) no campo que
   restou; na outra janela, alterar outro registro (um PN): texto, foco e seleção ficam. Reordenar PNs com "Notas e
   visibilidade" aberto: continua aberto no mesmo PN. As duas janelas no mesmo campo: quem grava depois vê o
   valor do servidor e "Recuperar o que você digitou". Repetir num Covil ou numa Mesa da Diretora.
9. Home, Perfil e Ajuda: a 375 px, "+ Criar personagem" e "Ver meus personagens" logo abaixo do título. Perfil →
   Aparência → "Personalizar aparência" → pré-visualizar o outro estilo → Cancelar; "No editor de aparência"
   (segue a conta) e "Só neste navegador"; Temas de dados e Importações. Ajuda: "compartilhar ficha" sem Enter →
   abrir um guia → Voltar (termo, resultados, foco). Curso: começar, Pausar, voltar → só a faixa "Em andamento ·
   Continuar" em destaque; Continuar volta à etapa e ao exercício.
10. Tutorial e suporte: novata — recarregar no meio do tutorial inicial → primeira etapa. Curso: ação errada → "Tente
    de novo"; corrigir pelo teclado → "Feito"; com pouca altura, a tarefa presa na base e "Ir até o controle".
    "Solicitar acesso" e Feedback com dados fictícios (prévia antes de "Enviar pedido"). Sem resposta (F12 → Rede
    → Offline): "Não conseguimos confirmar o envio…", campos mantidos, senha mascarada; com a rede de volta,
    "Tentar novamente" entrega uma vez. Recusas: `http://localhost:8124/__feedback?modo=429` (ou `404`), depois
    `?modo=ok`. Rodapé → "Ver o histórico de versões" a 375 px: títulos inteiros.
11. Aparelho e acessibilidade: a 8124 só atende este computador — o celular de verdade precisa de outro ambiente.
    Com leitor de tela (ex.: NVDA): etapa atual, controles de perícia, a nota "Vez de X · Exibindo Y" e "para
    Dona". Anotar à parte das verificações emuladas.

**Backend:** nenhuma mudança; só o site.

### 31. Campanhas: rascunhos e sincronização que restaram da 8ª rodada (11/12/2026)

**Comportamento implementado** (`js/util.js`, as dez ferramentas de Campanhas, `css/campanha.css`):
- **Gravação confirmada protege já**: assim que o servidor confirma, `leituras.gravou(rev)` e o novo
  `U.confirmarEnvio(envio)` valem — antes dos efeitos nas fichas (Crônica, Mesa da Testemunha, Covil) e,
  por uniformidade, nas outras sete. Uma leitura antiga que chegue com os efeitos a caminho não volta a tela
  nem a revisão; a releitura de depois dos efeitos (Covil) e as atualizações legítimas entram. O id dos
  efeitos e o `mem.ocupado` não mudaram (aplicação única, inclusive no "Tentar de novo").
- **Envio pela identidade do campo, não pelo nó**: `prepararEnvio` guarda chave e valor de cada campo
  enviado; vale também quando outro redesenho acontece entre a confirmação e o da ação. O que a ação manda:
  o próprio campo (quando é a mudança dele que grava); o `data-formulario` em volta do botão; sem ele, o grupo
  mais próximo com campos, só se não tiver outros botões fora do ramo do botão (painel com vários formulários
  → nada), sem atravessar item de lista, registro, `<details>` ou `<summary>`; nunca um campo que grava sozinho
  (aprendido no uso). "Tirar", "Nova noite", "Novo dia", "Começar…" e afins não mandam campo nenhum.
- **Identidade com formulário**: chave = registros + formulário (`data-formulario` ou título do `<details>`
  sem algarismos) + rótulo. Caixas de marcar entram no rascunho (partida = o contrário do que mostram na
  primeira mudança; seletor sem partida = a opção desenhada). Marcados à mão onde o rótulo se repetia ou o
  grupo misturava formulários: Crônica (tempo — nova história, sessão, nova noite, cena —, Princípios, ações
  do PN, os formulários de "Nas fichas" e os "+ Novo…"), Mesa de Tormenta20 (Novo dia / Fim de cena), Mesa de
  Ordem II ("Pedir um teste", "Iniciar combate"). `.formulario-contido { display: contents }` mantém o layout.
- **Edição durante a gravação**: o campo enviado e editado de novo no trânsito fica com a edição, sobre o valor
  confirmado — sem "Recuperar", sem novo envio; com o foco nele, sair grava (como antes); fora dele, a edição
  fica pendente.
- **Conflito de verdade**: vale o servidor; "Recuperar o que você digitou" fica guardado por campo e volta a cada
  redesenho enquanto o campo existir, estiver editável e o escopo for o mesmo; registro removido, campo só
  leitura ou escopo trocado apagam. Recuperar põe o texto (com o valor do servidor como partida) e não grava; o
  envio confirmado do mesmo campo também apaga a recuperação.
- `U.diagnosticoDeRascunhos(raiz, botão)`: chaves, repetidas e o que um botão mandaria (testes e auditoria).

**Reproduzido, corrigido e verificado (navegador, `rama-medicao`, dados fictícios; respostas controladas
envolvendo `RAMAApi` — leitura presa, efeitos presos, marca da sincronização simulada):**
- Crônica, "Nova noite (despertar)" — **reproduzido** com a ordem antiga (cópia temporária do arquivo, depois
  restaurada, mesmo hash): leitura da 12 presa, gravação 13, leitura solta com os efeitos presos → a tela ficou
  na Noite 2 e a alteração seguinte saiu da 12 e deu conflito. **Corrigido**: leitura da 8 presa, gravação 9,
  leitura solta no meio dos efeitos → tela na Noite 1, efeitos uma vez (1 chamada, não repetida), a alteração
  seguinte saiu da 9 (→ 10) e a de outra janela (11) entrou.
- Mesa da Testemunha ("Abrir cena", momento `inicioDaCena`): leitura da 0 descartada depois da gravação 1, tela
  "Cena 1", efeitos uma vez, alteração seguinte da 1 (→ 2), atualização de fora (3) entrou. Covil ("Novo dia",
  `novoDia`): leitura da 0 descartada, a releitura dos efeitos (1) entrou, "Dia 2", seguinte da 1 (→ 2).
- "Novo Princípio" com texto + "Tirar" um Princípio → texto e o "Nome da cena" continuam; "Adicionar" → só o
  Princípio sai. "Nova noite" com rascunhos em "Nova história", "Nome da cena" e "Novo Princípio" → os três
  ficam; "Abrir cena" → só o nome da cena sai (os campos que antes iam juntos no mesmo painel, pela auditoria).
- "+ Novo PN" com nome, modelo (Criminoso) e "Visível aos jogadores"; outra janela inclui um PN → os três ficam
  no formulário certo, com o foco no nome; os "Nome" do conflito e do teste estendido continuam vazios;
  "Adicionar PN" cria o PN visível e com o modelo, e limpa o formulário.
- Época: "Noites novas" com a gravação presa, "Noites novas de dezembro" escrito no trânsito → confirmação sem
  aviso e sem envio (1 gravação em 2,5 s); sair gravou a edição (19 → 20).
- Conflito real na Época (outra janela grava enquanto a pessoa escreve) → valor do servidor e "Recuperar";
  outra atualização redesenha (PN de fora) → continuam; recuperar → texto de volta, 0 gravações, foco no campo.
- Notas privadas de um PN com o recolhível aberto: lista reordenada por fora → o texto segue o PN, aberto, com
  foco e seleção; PN substituído → ninguém recebe; nenhuma gravação da tela.
- **Auditoria dos consumidores** (`diagnosticoDeRascunhos` em cada aba): achou e corrigiu "Nova noite"/"Abrir
  cena" mandando os campos vizinhos e rótulos repetidos sem formulário na Crônica ("Tipo", "Motivo",
  "Personagem", a caixa do PC); "Novo dia", "Começar…" e "Gerar o Bando Rival" mandando regras opcionais e o
  formulário de inimigo no Covil; "Novo dia" do Tormenta20 com as regras; a caixa da personagem repetida na
  Ordem II. Depois: nenhuma chave repetida em Crônica, Covil, Mesa da Testemunha, Mesa da Diretora, Mesa de
  Tormenta20, as subabas da Ordem II e as quatro mecânicas de Ordem; cada botão de envio manda só o próprio
  formulário.
- Testes: `testes/lugar.html` 60 certas, 0 falhas (novas: Tirar ao lado de "Novo Princípio", "Nome" em três
  formulários com seletor e caixa, edição em trânsito com e sem foco, redesenho de fundo entre confirmação e
  ação, recuperação que sobrevive, segue o PN e acaba com registro, papel e acesso); `executar.js` 4.497;
  frontend 249, coordenação 19, tema 351, vampiro 257, goblins 253, oblivio 494, tormenta20 114, ordem2 171,
  ordem2-unificada 49, ordem2-missoes 140, brutal 122, as9 114, as11 88 — 0 falhas.

**Limitações** (as de campo automático, ASSUSTAR e recuperação só de texto foram fechadas no pedido 32):
reproduzidos antes da correção, no navegador, só o caso das leituras (Crônica); os de rascunho
foram confirmados no código (os pontos indicados) e verificados depois. Um campo que grava sozinho só é
reconhecido depois de gravar uma vez nesta aba (se a primeira mudança cair numa gravação em curso, um botão
do mesmo grupo ainda pode tratá-lo como enviado). Na Mesa da Diretora, "ASSUSTAR" usa os alvos do formulário de
"Pedir o teste" e por isso conta como envio dele (um texto igual ao do envio em "O quê" sairia junto). Seletor e
caixa em conflito: vale o servidor, sem "Recuperar" (só campos de texto). Duas pessoas de verdade e o Apps
Script real: teste da pessoa.

**Backend:** nenhuma mudança; só o site.

### 32. Campanhas: pendências de rascunho do pedido 31 (11/12/2026)

**Comportamento implementado** (`js/util.js`, as dez ferramentas de Campanhas, `js/brutal/telas/campanha-brutal.js`):
- **Botão que manda só parte do formulário**: `data-envia` (seletor dentro do formulário; vazio = nada). Na
  Mesa da Diretora, o painel Testes virou `data-formulario="pedir-teste"` e "ASSUSTAR" declara
  `.brt-recursos-teste`: leva só os alvos; "O quê", tipo e destino continuam depois dele. "Pedir o teste"
  manda os cinco campos.
- **Campo que grava sozinho reconhecido desde o primeiro uso**: `U.tentarGravar(alvo)` é a primeira linha da
  operação nas dez ferramentas, antes da recusa por "já gravando"; a mudança do próprio campo o marca. Um envio
  de botão preparado antes disso também não o conta (só a gravação pedida pelo próprio campo conta). Fora do
  campo, a edição restaurada fica pendente e grava na próxima saída dele.
- **Base da edição = valor confirmado da própria operação**: qualquer valor diferente do enviado é edição
  feita no trânsito — inclusive voltar ao valor de antes. O desenho novo pode mostrar o valor confirmado ou,
  num formulário de criação, voltar à partida (vazio) sem conflito; outro valor é revisão mais nova →
  conflito. O envio confirmado vale no primeiro redesenho depois da confirmação e `confirmarEnvio` age uma vez:
  o redesenho final da operação não apaga a recuperação de um conflito chegado antes dele.
- **Recuperação de texto vazio, seleção e caixa**: o conflito guarda o valor da pessoa qualquer que seja
  ("Recuperar o campo vazio", "Recuperar a sua escolha", "Recuperar o que você digitou"); some se o campo mudar
  de tipo, perder a opção, ficar só leitura, sumir, mudar de escopo ou já mostrar a escolha da pessoa.
  Recuperar põe o valor (seleção e caixa com "change" dentro da restauração) e não grava; o botão da caixa
  fica depois do rótulo.

**Verificado no `rama-medicao` (dados fictícios; gravação presa e solta à mão, sincronização forçada):**
- Mesa da Diretora: "O quê" = "Ouvir o porão", tipo Complexo, um alvo desmarcado → ASSUSTAR mandou
  `{tipo: assustar, alvos: [o marcado]}`; depois, "O quê" e o tipo continuaram e só a caixa enviada voltou ao
  padrão. "Pedir o teste" mandou teste, alvos, rótulo e destino (o diagnóstico: os cinco campos) e o
  formulário inteiro limpou.
- Crônica, aba recém-aberta: com "Adicionar" Princípio preso, a Época editada e deixada (tentativa recusada)
  → a confirmação preservou o texto, nenhuma gravação extra; entrar e sair da Época gravou (rev 2).
- A → B → A: "Noites de outono" salvo, "Noites de primavera" enviado e preso, "Noites de outono" escrito de
  novo → B gravado (rev 6), A no campo com foco, sem aviso e sem segunda gravação. (Este caso pegou um erro da
  primeira versão desta rodada — o envio do próprio campo, já reconhecido como automático, era ignorado —
  corrigido e coberto no `lugar.html`.)
- B "Lua cheia" confirmado, C "Lua cheia sobre o porto" escrito no trânsito, D gravado por outra janela →
  a tela mostrou D com "Recuperar o que você digitou"; outra mudança de fora redesenhou e a opção ficou;
  recuperar devolveu C com foco e 0 gravações. Na Época não há efeitos nas fichas, então o redesenho final vem
  logo após a confirmação: a ordem "D antes do redesenho final" foi coberta no `lugar.html`.
- Época apagada e gravada por outra janela → "Recuperar o campo vazio" → campo vazio, servidor intacto.
- Tipo de coterie e "Até 3 jogadores" mudados com outra gravação presa → mantidos depois dela e de outro
  redesenho; outra janela grava Cérbero → vale Cérbero com "Recuperar a sua escolha" → volta Campeões sem
  gravar; outra janela grava a mesma escolha e marca a mesma caixa → sem aviso; caixa desmarcada pendente
  com o servidor marcado → continua desmarcada num redesenho. Botão abaixo do seletor (retrato).
- Testes: `testes/lugar.html` 80 certas, 0 falhas (20 novas: ASSUSTAR/Pedir, 1º uso com ação em curso, A→B→A,
  B/C/D com recuperação que sobrevive ao redesenho final, vazio, seleção existente e sumida, caixas, escolhas
  iguais); `executar.js` 4.497, frontend 249, coordenação 19, tema 351, vampiro 257, goblins 253, oblivio 494,
  tormenta20 114, ordem2 171, ordem2-unificada 49, ordem2-missoes 140, brutal 122, as9 114, as11 88 — 0 falhas.

**Limitações:** retrato só no estilo em uso no servidor de medição (o botão é o `r-botao--mini` comum). Se
uma revisão mais nova trouxer exatamente o valor de antes do envio (fechado no pedido 33), ela é tomada por formulário zerado e a
edição fica sem aviso. Duas pessoas de verdade e o Apps Script real: teste da pessoa.

**Backend:** nenhuma mudança; só o site.

### 33. Campanhas: revisão posterior × formulário zerado, e confirmação atrasada (11/12/2026)

**Comportamento implementado:**
- **Persistido × criação** (`js/util.js`): cada campo enviado leva `persistido` — grava sozinho, ou está
  num `data-persistido`. No persistido, a base depois da confirmação é só o valor confirmado: outro valor
  numa revisão posterior — até o de antes do envio, restaurado por outra janela — é conflito (vale o servidor,
  "Recuperar" oferece a edição local). No formulário de criação, o zerar depois de mandar continua aceito e
  o texto escrito depois do clique fica como rascunho. Marcados `data-persistido` (os únicos campos
  persistidos dentro das ferramentas que gravam por botão): regras opcionais e notas do Covil
  (`js/goblins/telas/campanha-goblins.js`), Farol da Mesa da Testemunha (`js/oblivio/telas/campanha-oblivio.js`),
  Ambientação, jogadores na cena e configuração paranormal da Ordem II (`js/ordem2/telas/campanha-o2.js`,
  `o2-procedimentos.js`, `o2-paranormal.js`). Os formulários em janela (modal) ficam fora dos rascunhos.
- **Confirmação atrasada** (`U.ordemDeLeituras().gravou(rev)` devolve se o estado dela ainda vale): com uma
  revisão mais nova já aceita, a confirmação não substitui o estado nem a revisão da tela — o envio é
  confirmado (`U.confirmarEnvio`) e os efeitos seguem uma vez pelo fluxo existente. Sem revisão comparável,
  vale, como antes. Aplicado no retorno de gravação e no de conflito das dez ferramentas
  (`if (leituras.gravou(rev)) receber(g)` / `mem.dados = r.dados`).

**Verificado:**
- `testes/lugar.html` 90 certas, 0 falhas (10 novas): Época persistida — A, B enviado, C no trânsito, B
  confirmado e a "revisão 10" com A antes do primeiro redesenho → mostra A com recuperar C; o redesenho final
  mantém; sair do campo preserva A sem envio; recuperar devolve C sem enviar. O mesmo com notas
  `data-persistido` e botão; com o desenho da própria confirmação (B), C fica sem conflito. "Novo Princípio":
  formulário zerado com o texto novo como rascunho, também com um redesenho de fundo antes do da ação.
  `gravou(9)` depois de aceitar a 10 → false e revisão 10; `gravou(11)` → true; sem revisão → true. Os
  testes do persistido falham com o código do pedido 32 (aceitava a partida como zerar).
- Crônica no `rama-medicao` (dados fictícios; leitura de fundo parada antes de ir ao servidor, resposta da
  gravação segura): tela na 8; leitura parada; Época "Noites da 9" gravada (base 8 → rev 9, resposta segura);
  outra janela grava a 10; a leitura vai e traz a 10 (aceita: tela "Outra janela (10)", com recuperar o texto
  em trânsito); a confirmação da 9 chega → a tela continua na 10 e a recuperação sai (o envio confirmou); a
  gravação seguinte saiu com **base 10** (→ 11). Ordem inversa: leitura da 11 segura, gravação 11 → 12, leitura
  solta → descartada, tela "Noites da 12", seguinte com base 12 (→ 13). "Novo Princípio" com a gravação presa
  e outro texto escrito → Princípio na lista, campo com o texto novo, sem aviso. Época A → B → A → B gravado,
  A no campo, sem aviso.
- Suítes: `executar.js` 4.497; frontend 249, coordenação 19, tema 351, vampiro 257, goblins 253, oblivio 494,
  tormenta20 114, ordem2 171, ordem2-unificada 49, ordem2-missoes 140, brutal 122, as9 114, as11 88 — 0 falhas.

**Limitações:** o caso da revisão 10 antes do primeiro redesenho foi verificado no `lugar.html` (na Época da
Crônica o redesenho final segue a confirmação sem espera). Um campo persistido novo, gravado por botão, precisa
do `data-persistido` — sem ele é tratado como formulário de criação. Duas pessoas de verdade e o Apps Script
real: teste da pessoa.

**Backend:** nenhuma mudança; só o site.

### 34. Campanhas: a confirmação atrasada só encerra a recuperação do que confirmou (11/12/2026)

**Comportamento implementado** (`js/util.js`, `U.confirmarEnvio`): a recuperação some só quando é da edição
que a gravação confirmou — mesmo campo, mesmo escopo, **mesmo valor**. Uma edição posterior ainda não
enviada (texto, campo vazio ou escolha) continua a um clique depois da confirmação. Estado e revisão mais
novos aceitos e o recuperar sem gravar ficam como no pedido 33.

**Verificado:**
- `testes/lugar.html` 95 certas, 0 falhas (5 novas): leitura da 10 (D) antes da confirmação da 9 (B) com C
  digitado → D com recuperar C; a confirmação chega → D e a recuperação continuam; recuperar devolve C sem
  enviar. Sem C → a leitura oferece recuperar B, a confirmação de B a remove e fica D. Edição posterior vazia →
  "Recuperar o campo vazio" sobrevive à confirmação.
- Crônica no `rama-medicao` (leitura de fundo parada antes de ir ao servidor, resposta da gravação segura):
  A na 8; B enviado (base 8 → 9, resposta segura); C digitado; outra janela grava D (10); a leitura traz a 10 →
  D com "Recuperar o que você digitou"; a confirmação da 9 chega → D e a opção continuam; recuperar → C, 0
  gravações; sair do campo gravou C com **base 10** (→ 11). Sem C: B2 enviado (11 → 12), D2 de outra janela
  (13), a leitura oferece recuperar B2; confirmada a 12 → a opção some e o campo continua D2.
- `executar.js` 4.497, frontend 249, vampiro 257 — 0 falhas.

**Backend:** nenhuma mudança; só o site.

### 35. Universal: progressão personalizada (módulo opcional) (11/12/2026)

**Comportamento implementado**

- **Módulo opcional** "Progressão personalizada" em Configurar módulos (nasce desligado; a
  aba Progressão só aparece ligada). Desligar esconde, sem apagar nem reaplicar nada.
- **Motor** `js/progressao.js` (`RAMAProgressao`, sem DOM): modelo separado do estado;
  vários eixos com id, nome, sigla, unidade/rótulos, valor inicial, passo e máximo, cada um
  com etapas, ganhos repetidos em intervalos e as próprias formas de avanço (manual, por
  contador com limiares, por requisitos); contadores acumulados ou de saldo; melhorias
  compradas com o saldo (custo só no campo Custo, cobrado uma vez).
- **Ganhos:** fixos (somar, definir, conceder, recuperar) sobre atributos, máximo/atual de
  recursos, Defesa e seus campos, perícias (bônus, dado extra, componente de teste,
  subperícia nova), perícia e habilidade novas, campos personalizados e contadores;
  escolha entre alternativas; distribuição de pontos com custo, máximo e repetição; e
  "Só texto / Aplicação manual" no modelo inteiro, na etapa ou no ganho. Aumentar o
  máximo não recupera o atual. Requisitos E/OU (até 3 níveis) sobre eixos, contadores,
  aquisições, atributos, recursos, perícias e campos.
- **Conferência antes de tudo:** situação atual → resultado previsto, cada etapa
  intermediária com os ganhos, seletores de escolha e distribuição, "Confirmar até", e os
  impedimentos (referência inexistente, ciclo, condição incompleta, expressão inválida)
  sem efeito parcial. Prévia e validação não concedem, não gastam e não sorteiam; o dado
  de um ganho rola na confirmação e fica guardado.
- **Histórico:** etapa ou compra, eixo, escolhas, ganhos, custo, autor e momento;
  Desfazer (com impacto: os números e o patamar que voltam, dependências e contador
  negativo), Revisar escolha, Escolher pendente, Lançar e Estornar. O registro anterior
  fica.
- **Reutilização:** "Salvar na biblioteca" e o tipo Homebrew **Modelo de progressão**
  (Universal, estrutural, com ilustração opcional, filtro próprio e pacotes); "Usar modelo
  da biblioteca" pergunta o patamar inicial e se os ganhos anteriores **já estão na ficha**
  ou **devem ser aplicados**, com prévia e os alvos religados pelo nome; "Procurar
  atualização" mostra o impacto e só troca a definição quando a pessoa aplica, sem
  reaplicar nem tirar o que já foi aplicado. Trocar de modelo arquiva o histórico.
- **Integração:** `@SIGLA` de eixo ou contador nas fórmulas e nas regras da Universal
  (fonte "Eixo ou contador da progressão"); o componente concedido entra nos testes como
  regra fixa ("SEMPRE", só consulta); PDF/PNG com a seção Progressão (modelo, eixos,
  contadores, aquisições com descrições e ganhos), com continuação.
- **Integridade:** ids determinísticos — recarregar, repetir o envio ou sincronizar duas
  abas não duplica nem cobra de novo; a mescla entre abas (`RAMASync`, hook `preparar`)
  junta aquisições diferentes e soma ganhos e ajustes à mão no mesmo número quando só um
  lado mexeu à mão. Exportar/importar e copiar refazem os ids e as referências.
- Editor (ficha e Homebrew): seções Modelo, Contadores, Eixos, Melhorias e Conferência do
  modelo ao vivo; "Adicionar etapa/ganho/escolha/distribuição/texto", duplicar, mover; o
  item recém-adicionado abre; renomear atualiza os seletores sem repintar; etiquetas
  Automático (sólida), Escolha (contorno) e Aplicação manual (tracejada).

**Decisões**

- Schema **41** (o bloco `progressao` é opcional; ver `docs/CHARACTER_SCHEMA.md`). Uma ficha
  até a 40 abre igual; o módulo é o único `MODULOS_OPCIONAIS` (desligado por padrão).
- Os ganhos escrevem direto nos campos da ficha e a aquisição guarda o efeito; desfazer
  reverte só o próprio efeito (o ajuste à mão posterior fica, e vira nota quando o valor
  foi trocado depois).
- Contadores e patamares são derivados, nunca gravados.
- Ao escolher o contador de um eixo, os limiares começam em 10/+10 (editáveis); limiar
  sem aumento e sem máximo gera aviso (liberaria vários patamares de uma vez).
- O modelo de progressão é da Universal: nos outros sistemas, o Homebrew o mostra como
  incompatível; os testes de matriz e de cobertura foram ajustados a isso.
- Sem chamadas ao Apps Script por tecla nem por recálculo: a ficha grava pelo fluxo de
  sempre; a biblioteca só no salvar e no procurar.

**Verificado**

- `testes/executar-progressao.js` (novo, 101): os cinco exemplos e os critérios — dois
  eixos com históricos próprios, XP que atravessa etapas, compra repetida/resposta perdida
  com uma aquisição só, etapa só texto e híbrida também depois de normalizar, adoção numa
  ficha existente sem duplicar e preservando ajustes, modelo duplicado do estado inicial,
  renomear/reordenar/exportar/importar mantendo referências, mescla entre abas, PDF.
- Todas as `testes/executar*.js` sem falha (schema 41 nos que conferem o número; demos da
  Ajuda regeradas).
- Navegador (`rama-medicao`, Lia, dona): módulo ligado; modelo criado por cliques
  (contador Experiência, eixo Nível pelo contador, etapa com +5 no máximo de PE e um ganho
  de texto); lançar 12 XP → Evoluir → conferência → PE 15/15 → 15/20; recarregar sem
  duplicar; Desfazer → 15/15 e Nível 1; modelo no Homebrew (criar, reabrir); "Usar outro
  modelo" no patamar 2 como já incorporado (PE não muda); atualização para a versão 2 com
  impacto. Legacy e Modern20, 1280 px e 375 px sem estouro, conferência como folha no
  celular; console sem erros.

**Depende do teste da pessoa**

- Montar um modelo da própria mesa com dois eixos e uma melhoria; uma escolha e uma
  distribuição na conferência; o PDF com a seção Progressão; a leitora vendo sem botões.

**Backend**

- `backend/Codigo.gs`: `'progressao'` em `TIPOS_HOMEBREW` e `universal: ['progressao']` em
  `ESTRUTURAIS_POR_SISTEMA` (salvar o Modelo de progressão no Homebrew). Atualizar no Apps
  Script; o servidor de testes precisa ser reiniciado.

### 36. Universal: integridade da progressão — revisão do pedido 35 (11/12/2026)

**Comportamento implementado**

- **Mescla entre abas** (`prepararMescla`, `js/progressao.js`):
  - compras diferentes no mesmo número somam: Vida 20 com +5 de cada aba dá 30, e não 25;
    a mescla só deixava de juntar quando os dois lados ficavam com o mesmo valor;
  - a mesma aquisição confirmada nas duas abas fica com a versão do servidor inteira. O
    que só a versão local criou (a habilidade da outra escolha) sai, e o que a do
    servidor criou entra. Sem habilidade órfã, e o desfazer tira o que ela concedeu;
  - o gasto novo de uma aba precisa caber no saldo que o servidor deixou. Se não cabe, a
    aquisição é recusada inteira (custo, ganhos, escolhas e registro), e as etapas
    seguintes do mesmo eixo vão junto. O aviso vem por `RAMASync.mesclar(...).avisos`,
    que `js/salvar.js` mostra. Saldo negativo que já existia não é mexido.
- **Conferência = o que se autoriza:** a tela confirma o plano que mostrou, cortado em
  "Confirmar até", e não um plano gerado no clique.
  - Cada passo tem uma impressão digital: id, custo e contador, a definição de cada
    ganho (sem descrição) e o número calculado.
  - Se ela mudou, nada é aplicado (`mudou`) e a janela mostra a conferência nova.
  - Se o passo já foi registrado (outra aba ou reenvio), a confirmação é recusada
    (`repetida`). Uma compra nova passa por conferência nova.
- **Adoção idempotente:** a prévia tem id. `estado.adocao` guarda a última, e reenviar
  a mesma não aplica, não registra e não arquiva de novo. A tela confirma a prévia que
  mostrou.
- **Prévia cumulativa:** cada etapa é projetada numa cópia em que as anteriores já
  entraram, com as escolhas feitas na conferência.
  - +@NIV mostra 20 → 22 → 27; o +1 de Força libera "Força 3" na mesma conferência.
  - Escolha pendente ou ganho com dado ficam fora da conta e aparecem em `depende` ("A
    prévia desta etapa ainda não conta…").
  - Trocar a escolha refaz a prévia sem perder o foco. A prévia continua sem sortear.
- **Desfazer substituições:** com A definindo 25 e B definindo 30, desfazer A deixa 30
  e passa a B o "antes" (20); desfazer B depois volta a 20. Na ordem inversa, 25 e
  depois 20. Somas posteriores entram na conta e o ajuste à mão fica. O impacto diz isso.
- **Estorno pelo vínculo:** `estornoDe` no lançamento. Dois créditos iguais são
  independentes. Exportar e importar mantém quem está estornado.
  - Um estorno antigo ganha o vínculo quando o hash confere.
  - Uma cópia que perdeu o vínculo marca o estorno como "sem vínculo verificável" e
    avisa nos lançamentos que ele poderia desfazer, sem casar por motivo e valor
    (`vinculosDeEstorno`).
- **Requisitos E/OU:** o ciclo é calculado pelo que tem porta de entrada. A exige
  (B OU Força ≥ 2) e B exige A não é ciclo, e o modelo pode ser usado e atualizado.
  Dependência mútua sem alternativa continua apontada (em melhorias e etapas).

**Decisões**

- A trava de saldo vale para o gasto novo; lançamento, desfazer e estorno continuam
  podendo deixar saldo negativo.
- Na disputa entre abas, vale o que o servidor confirmou primeiro; a aba que perdeu é
  avisada. A recusa não entra no histórico, porque a aquisição não aconteceu.
- A digital não inclui descrição, nome do modelo nem o valor atual do alvo: um ajuste à
  mão no alvo não invalida o "+5" conferido.
- Schema continua 41: `estornoDe` e `adocao` são campos opcionais novos, e fichas
  anteriores abrem iguais.

**Verificado**

- `testes/executar-progressao.js`: 171 testes (eram 101), com os cinco grupos
  "Revisão". Duas mutações no motor provaram que os testes pegam as falhas antigas: a
  volta da condição "lados iguais" na mescla e a comparação da digital desligada deram 8
  falhas.
- Todas as `testes/executar*.js` sem falha (executar 4498, backend 2516).
- Navegador (`rama-medicao`, dona, ficha sintética "Ravi (revisão 35)" importada pelo
  Perfil):
  - estorno depois de importar: o primeiro crédito "estornado", o segundo estornável uma
    vez só;
  - duas abas comprando Couro e Fibra: duas compras, saldo 2, Vida 30, conciliado sem
    disputa; desfazer uma deu saldo 5 e Vida 25;
  - saldo 5 com Treino A e Treino B (4 cada): ficou a primeira, saldo 1, e a outra aba
    mostrou "“Fibra” não foi registrada…" (repetido com saldo 4 e custo 3);
  - janela antiga de compra repetível confirmada depois da compra na outra aba: uma
    compra só (saldo 0, Vida 31);
  - conferência de três etapas com 31 → 33 → 38 e o aviso da escolha pendente; escolher
    Força refez a prévia, e a confirmação aplicou o mesmo;
  - no Modern20: "Confirmar até" Forte com Vigor registrou só uma etapa;
  - celular 375 px como folha inferior, sem estouro; Legacy e Modern20 sem erros no
    console.
- Só no terminal:
  - a conferência recusada por mudança (+5 → +9, custo, contador, alvo, alternativa);
  - o reenvio da adoção;
  - desfazer A/B com substituição;
  - estorno antigo sem vínculo;
  - E/OU no validador;
  - a mesma etapa com escolhas diferentes em duas abas.

**Depende do teste da pessoa**

- Duas abas com a conta dela comprando ao mesmo tempo; a conferência antiga depois de
  outra aba salvar; uma ficha antiga com estornos reexportada.

**Backend**

- Nenhuma mudança (o `Codigo.gs` do pedido 35 continua sendo o único).

### 37. Universal: casos restantes da progressão — revisão do v16 depois do pedido 36 (11/12/2026)

**Comportamento implementado**

- **Conflitos sucessivos na gravação** (`js/salvar.js`):
  - depois de conciliar, a base passa a ser a revisão que o servidor devolveu, e não mais o
    estado mesclado;
  - a compra ainda por gravar continua sendo alteração desta aba;
  - no segundo conflito ela não é mais tratada como gravada e apagada lá: A, B e C de 3, 4 e
    1 ficam as três, com Vida 35 e saldo 0.
- **Conferência depois da mescla** (`RAMASync.mesclar` → gancho `finalizar` do esquema da
  ficha → `RAMAProgressao.validarMescla`):
  - cada aquisição que só esta aba tem é replanejada, numa cópia, com o modelo, o saldo e os
    requisitos que o servidor trouxe, uma a uma e na ordem;
  - a aquisição guarda a digital da definição autorizada (`digital`). Mudou o ganho (+5 → +9),
    o custo, o contador, a concessão passou a manual, a melhoria ou o contador saiu, ou um
    requisito se perdeu por desfazer noutra aba: ela sai inteira da ficha mesclada (efeitos,
    custo e registro);
  - vale também a cada nova tentativa de gravação;
  - a trava de saldo do pedido 36 virou parte dessa conferência: com C custando 2, B é
    recusada, com aviso;
  - mudança alheia à operação concilia normalmente;
  - os avisos voltam em `m.avisos`, com `m.reconferir`. `js/paginas/ficha.js` mostra o aviso
    com "Conferir de novo", que abre a conferência da oferta de agora. Nada é confirmado
    sozinho.
- **Etapa a etapa** (`confirmar`):
  - a partir da segunda etapa, cada uma é planejada de novo com a ficha como as anteriores a
    deixaram, com o dado já rolado e a escolha aplicada;
  - se o requisito ou o custo não fecham, a evolução para ali; a etapa e as seguintes ficam
    sem efeito e sem custo, e `parou` explica (Força 3 → 1d4 dá 1 → para no nível 2);
  - a etapa que a conferência marcou como dependente de dado ou escolha é conferida pela
    definição (`digitalDef`); as outras, pela digital inteira;
  - a nota da conferência diz que o requisito e o custo dela são conferidos com o resultado.
- **Desfazer somas e definições:**
  - A +5 e depois B define 30: desfazer A mantém 30 e tira 5 do "antes" de B; desfazer B
    depois volta a 20. Na ordem inversa dá 25 e depois 20;
  - duas definições de 25 feitas em abas diferentes (mesmo "antes"): desfazer uma mantém
    25;
  - o impacto mostrado sai da mesma conta (`contextoDe`, `seguinteDe`, `anteriorDe`).
- **Prévia cumulativa** em compras com mais de um ganho (20 → 25 → 30) e na adoção que
  aplica ganhos (20 → 22 → 27). As duas usam `registrarPasso` numa cópia, sem sortear e na
  ordem da aplicação. O modo "incorporados" não mudou.
- **Requisito com o próprio eixo:** "Nível ≥ 2 OU Força ≥ 2" na etapa do nível 2 passa na
  validação e avança. Só "Nível ≥ 2", a etapa exigindo a si mesma ou uma cadeia fechada de
  etapas continuam sendo ciclo.

**Decisões**

- A recusa na mescla não deixa histórico, porque a aquisição não aconteceu.
- A aba que confirmou vê "Compra registrada." e, na volta do conflito, o aviso de recusa.
- Uma aquisição antiga sem `digital` só passa pelo saldo e pelos requisitos.
- Schema continua 41.

**Verificado**

- `testes/executar-progressao.js`: 238 testes (eram 171), com os grupos "Revisão v16 · 1–6".
  - Os conflitos sucessivos e a oferta mudada correm pelo `RAMASalvador` de verdade contra
    um servidor simulado com revisão.
  - A ficha relida no fim confere compras, Vida, saldo, histórico, avisos e a base de cada
    conciliação.
  - Mutações reintroduzidas (todas desfeitas):
    - base mesclada: 5 falhas;
    - sem a conferência da mescla: 19;
    - sem etapa a etapa: 4;
    - soma sem olhar a definição posterior: 5;
    - sem definição concorrente e sem prévia de compra: 3;
    - ciclo sem a própria etapa: 4.
- Todas as `testes/executar*.js` sem falha (frontend 249, executar 4498, backend 2516).
- Navegador (`rama-medicao`, dona, ficha sintética "Nara (revisão v16)" importada pelo
  Perfil; o dado fixado em 1 pelo gancho de sorteio de testes do `RAMADados`):
  - **Legacy, Evoluir com Força 3:** a conferência mostra a nota de dependência na Prova;
    confirmar deixa nível 2 e Força 1, com o aviso "A evolução parou em “Sorte”…", e grava;
  - **Legacy, duas abas:** a conferência da Pele (+5 por 3) ficou aberta enquanto a outra
    aba salvava +9 por 4. A confirmação antiga voltou recusada, com "Conferir de novo" (8 → 4,
    20 → 29). O servidor relido ficou sem a compra;
  - **Modern20:** o mesmo, com a Dupla mudando de custo 1 para 2. Confirmada a oferta nova,
    o servidor relido tem uma compra, custo 2, Vida 30. A evolução também parou depois do
    dado;
  - nenhum erro no console.
- Só no terminal:
  - conflitos sucessivos A/B/C, porque o navegador não deixa segurar a nova tentativa entre
    dois conflitos;
  - contador ou melhoria retirados, concessão que passou a manual, requisito perdido;
  - desfazer A/B e definições concorrentes;
  - prévia cumulativa da adoção;
  - E/OU no validador.

**Depende do teste da pessoa**

- Duas abas com a conta dela: uma muda o modelo e a outra confirma uma conferência aberta
  antes; uma evolução com dado que pode deixar a etapa seguinte sem requisito.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.

### 38. Universal: conciliação, conferência e reversão da progressão — revisão do pedido 37 (11/12/2026)

**Comportamento implementado**

- **A compra pendente é decidida depois das escolhas do conflito** (`js/sync.js`,
  `js/salvar.js`):
  - `RAMASync.mesclar` não roda mais o `finalizar` sozinho quando há conflito. Devolve
    `concluir()`, que `conciliar` chama depois de `aplicarEscolhas` (ou logo, sem conflito);
  - os avisos da mescla saem depois disso, já com a decisão final.
- **A edição à mão aparece limpa no conflito** (`prepararMescla`):
  - as aquisições que só esta aba tem saem da cópia local antes de juntar os campos;
  - o conflito mostra a Vida 21 digitada, e não 21 + 5 da compra;
  - depois das escolhas, `validarMescla` confere cada uma, na ordem, sobre o que ficou
    (`conferirNova`):
    - aceita: é reaplicada sobre o valor escolhido (`aplicarNova`). A soma entra em cima do
      valor atual; a definição guarda o "antes" de agora; o que ela criou vem da cópia
      local;
    - recusada: fica sem custo, efeito, concessão nem registro. As edições legítimas da
      mesma aba ficam;
    - etapas seguintes do mesmo eixo caem junto ("dependia de…").
  - Resultados:
    - Vida 20, saldo 8, A digita 21 e compra +5 por 3, B grava 40 e muda o ganho para +9.
      Escolhendo este aparelho: Vida 21, saldo 8, sem compra; escolhendo o servidor: Vida
      40, sem compra;
    - requisito disputado (Força 2; A põe 3 e compra o que pede Força ≥ 3; B grava 1).
      Ficando 3: uma compra, Vida 25, saldo 5. Ficando 1: recusada pelo requisito, Vida 20,
      saldo 8.
- **Oferta efetiva** (`digitalDoPasso`, `conferirNova`):
  - a aquisição guarda `digitalDef` (definição: custo, contador, forma de aplicar, ganhos e
    se cada um é manual) e `digital` (definição + valor previsto);
  - `+@FOR` por 3 com Força 2, e a outra aba grava Força 4: a definição é a mesma, mas o
    valor mudou. A compra é recusada com "agora: +4" e «Conferir de novo»; só a nova
    confirmação aplica (Vida 24, saldo 5, uma compra);
  - melhoria que concede habilidade automática, com o modelo inteiro passando a manual: a
    definição muda e a compra é recusada;
  - vale com a mudança já na ficha antes do clique ou só aparecendo no conflito;
  - edição alheia, ou mudança da Vida inicial que mantém o sentido do +5 fixo, junta
    normalmente.
- **Ordem entre somar, definir e editar à mão** (`aplicarFixo`, `reverterEfeito`):
  - a soma guarda `resultado` (o valor logo depois dela);
  - desfazer a soma só tira o delta do "antes" de uma definição posterior quando esse
    "antes" ainda é o resultado mais as somas no meio. Uma edição à mão entre as duas fica;
  - o servidor grava A (+5) e B (define 30) está pendente na outra aba: ficam as duas, Vida
    30. Desfazer B dá 25, depois A dá 20. Na ordem inversa: desfazer A mantém 30, depois B
    dá 20;
  - define 30 gravado antes e +5 pendente: 35;
  - aba única: A (25), à mão 28, B (30). Desfazer A mantém 30 e B volta a 28; a prévia do
    desfazer diz o mesmo.

**Decisões**

- Nada da compra recusada fica para reverter: ela nunca entra na ficha mesclada.
- A deduplicação (a mesma aquisição nas duas abas fica com a do servidor), a base
  confirmada pelo servidor entre conflitos sucessivos e as rolagens já registradas não
  mudaram. A conferência reaproveita o `rolagem` da aquisição.
- Fichas existentes:
  - aquisição com só `digital` confere contra a forma antiga e a nova;
  - sem nenhuma das duas, só passa pelo saldo e pelos requisitos;
  - soma sem `resultado` ajusta como antes.
- Schema continua 41 (campos novos opcionais).

**Verificado**

- `testes/executar-progressao.js`: 273 testes (eram 238), com os grupos "Revisão 37 · 1–3".
  - Os conflitos correm pelo `RAMASalvador` de verdade, contra o servidor simulado. As
    escolhas são resolvidas como a ficha faz (um lado por conflito) e a ficha é relida no
    fim.
  - Mutações reintroduzidas, todas desfeitas:
    - decidir antes das escolhas: 2 falhas;
    - não tirar as novas antes da mescla: 6;
    - sem conferir o valor efetivo: 4;
    - definição sem "manual": 3;
    - soma sem olhar a edição à mão: 2.
- Todas as `testes/executar*.js` sem falha (frontend 249, executar 4498, backend 2516).
- Navegador (`rama-medicao`, dona, "Nara (revisão v16)" importada, duas abas da mesma
  ficha):
  - **Legacy, conflito de valor com compra no mesmo envio:**
    - B grava Força 6 e Pontos 8 → 2. A põe Força 4 e confirma a Pele;
    - o conflito mostrou só "Força · Valor: 4 / 6", sem aviso antes da escolha;
    - escolhido este aparelho, veio o aviso "em outro aparelho, Pontos… ficou em 2, menos
      que o custo (3)";
    - servidor relido: Força 4, Vida 41, Pontos 2, sem compra.
  - **Legacy, edição à mão e compra:**
    - o conflito de Vida mostrou 41 contra 45 (a edição, sem o ganho da compra);
    - escolhido 41, o servidor ficou com 41;
    - a conferência antiga confirmada depois foi refeita na hora (+9 → +5), sem aplicar.
  - **Modern20, conflito de valor + «Conferir de novo»:**
    - B grava Força 6 e muda a Pele de +9 para +7. A põe Força 5 e confirma a Pele +9 no
      mesmo envio;
    - o conflito mostrou só Força (5 / 6). Escolhido este aparelho, veio "a oferta mudou…"
      com «Conferir de novo»;
    - a conferência nova mostrou +7 (41 → 48) e Pontos 12 → 9;
    - confirmada, o servidor relido tem Força 5, Vida 48, Pontos 9 e uma compra de +7 no
      histórico.
- Só no terminal:
  - escolha do servidor;
  - requisito disputado (manter 3 / manter 1);
  - `+@FOR` com Força mudada;
  - concessão que passou a manual;
  - edição alheia e Vida inicial;
  - toda a ordem somar/definir/desfazer.

**Depende do teste da pessoa**

- Duas abas com a conta dela: editar à mão o mesmo campo que uma compra muda e escolher
  cada lado no conflito; mudar a oferta numa aba e usar «Conferir de novo» na outra.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.

### 39. Universal: integridade dos ganhos da progressão — revisão do pedido 38 (12/12/2026)

**Comportamento implementado**

- **A conciliação aplica de novo pelas regras da confirmação** (`reaplicarNova` em
  `js/progressao.js`, no lugar de `aplicarNova`):
  - a compra pendente passa por `registrarPasso` sobre a ficha como ficou depois das
    escolhas, com as escolhas e os sorteios registrados (o dado não é refeito);
  - o efeito gravado é o que entrou de fato;
  - cura fixa de +5 em 10/20 com a outra aba gravando 19/20: fica 20/20, registro `delta` +1
    (`valor` 5). Desfeita, gravada e relida: 19/20;
  - dano de −5 com a outra aba gravando 3/20: 0/20, `delta` −3; desfeito: 3/20;
  - recuperação total com o máximo indo de 20 a 30 noutra aba: preenche até 30 (registro
    10 → 30); desfeita, o atual volta a 10 e o máximo fica 30;
  - a soma usa a mesma função na confirmação e na conciliação (`somarNoAlvo`, com o limite
    do atual entre 0 e o máximo). O desfazer também respeita esse limite;
  - o histórico da ficha mostra "entrou +1 (19 → 20)" quando o limite cortou.
- **Valor efetivo de alternativas e distribuições:**
  - na conciliação, a reaplicação compara o `valor` de cada efeito com o registrado: a
    alternativa `+@FOR` escolhida com Força 2 (+2) e a outra aba com Força 4 (+4) é
    recusada inteira, sem custo, efeito nem registro, com "agora: +4 em Vida (máximo)" e
    «Conferir de novo». O mesmo vale para 2 pontos com `@FOR` por ponto (+4 → +8);
  - na própria aba, a conferência ganha `digitalVista` (a digital do que a tela mostrou,
    com o número de cada alternativa e de cada opção por ponto). A Força 4 chegando antes
    do clique faz a confirmação pedir conferência nova;
  - a conferência de compra recebe as escolhas feitas na janela (`planejarCompra(ficha,
    id, { escolhas })`) e mostra o resultado da alternativa escolhida ("Vida (máximo): 20
    → 24"). Cada alternativa mostra o número da fórmula ("+@FOR em Vida (máximo) (@FOR =
    4)") e cada opção de distribuição também (`previaDoValor`).
- **Desfazer uma cadeia** (`empurrarCadeia` em `reverterEfeito`):
  - desfeita uma soma, o `resultado` das somas seguintes e o "antes" da primeira definição
    posterior baixam pelo mesmo `delta`, até uma edição à mão no meio;
  - sem definição adiante, o número inteiro baixa e as somas seguintes acompanham;
  - A +5, B +5, C define 40, em Vida 20: nas seis ordens, 40 enquanto C está ativa, 20 +
    somas ativas depois, 20 e saldo de volta no fim. Antes, desfazer A e depois B deixava C
    voltando a 25.
- **Edições à mão entre as novas** (`cadeiasDasNovas`, `deslocaveis`, `tirarNovas`):
  - antes, a conciliação levava a edição feita depois de uma compra para antes dela. A
    20 → 25, digitado 28, D define 30 virava A 23 → 28, e desfazer A e D dava 23;
  - agora a ficha local sai da preparação com o valor de antes da primeira nova, e cada
    ajuste à mão volta logo depois da aquisição em que foi feito, aceita ou não;
  - isso vale quando a outra aba não editou o mesmo número à mão e esta não mexeu nele por
    outra aquisição. Senão, fica como antes: a edição daqui vai toda para antes das novas,
    e é ela que aparece no conflito;
  - a decisão sai só da base, da versão local e da do servidor, e a preparação e a decisão
    final chegam ao mesmo resultado.

**Decisões**

- `digital` e `digitalDef` gravados continuam com a mesma fórmula; históricos existentes
  conferem como antes. `digitalVista` é só da conferência na tela, não é gravada.
- Uma alternativa não escolhida que mudou de valor não recusa a compra na conciliação: só
  as escolhidas contam. Na tela, qualquer número mostrado que mude pede conferência nova.
- A edição à mão feita depois de uma compra recusada continua como ajuste relativo.
- Schema continua 41. Os campos usados (`valor`, `delta`, `resultado`) já existiam.

**Verificado**

- `deno run --allow-read testes/executar-progressao.js`: 315 testes (eram 273), com os
  grupos "Revisão 38 · 1–3".
  - Os 42 novos foram escritos antes da correção; 24 falhavam no código do pedido 38.
  - Os casos de concorrência correm pelo `RAMASalvador` contra o Apps Script simulado; a
    ficha é relida depois da compra e depois do desfazer, comparando recurso, saldo e
    efeitos gravados.
  - As seis ordens de desfazer A/B/C são normalizadas a cada passo (gravar e reabrir).
  - Mutações reintroduzidas, todas desfeitas:
    - reaplicação sem conferir o valor das escolhas: 8 falhas;
    - digital da tela sem as alternativas: 4;
    - sem empurrar a cadeia: 9;
    - edições à mão sempre antes das novas: 3;
    - reaplicar somando o delta registrado: 18;
    - compra sem a escolha na prévia: 6.
- Todas as `testes/executar*.js` (menos o servidor de testes) com saída 0: executar 4498,
  frontend 249, backend 2516.
- Navegador (`rama-medicao`, dona, ficha sintética "Iara (revisão 39)" importada pelo
  Perfil):
  - **Legacy, escolha com conferência nova:**
    - a conferência do Treino mostrou «+@FOR em Vida (máximo) (@FOR = 2)» e 20 → 22;
    - com ela aberta, a outra aba gravou Força 4. A confirmação antiga voltou recusada:
      "agora: +4 em Vida (máximo)", com «Conferir de novo»;
    - a conferência nova mostrou @FOR = 4 e 20 → 24;
    - confirmada, a ficha relida tem Vida 24, Pontos 5 e uma compra «Pela força».
  - **Modern20, reversão após recarga:**
    - A, B e C comprados (Vida 40, Pontos 2);
    - recarregando a cada passo: desfazer A mostrou "volta a 29" e ficou 40; desfazer B
      mostrou "volta a 24" e ficou 40; desfazer C mostrou 40 → 24 e ficou 24, com Pontos
      5;
    - nenhum erro no console.
- Só no terminal:
  - cura, dano e recuperação conciliados;
  - distribuição com `@FOR`;
  - mudança de Força antes do clique;
  - as seis ordens;
  - A / à mão / D com a renomeação na outra aba.

**Depende do teste da pessoa**

- Duas abas com a conta dela:
  - uma cura ou recuperação confirmada numa enquanto a outra grava o recurso;
  - uma alternativa com fórmula escolhida enquanto a outra muda o atributo.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.

### 40. Universal: escolhas na revalidação, valor digitado e definição desfeita — revisão do pedido 39 (12/12/2026)

**Comportamento implementado**

- **A revalidação usa as escolhas já feitas** (`conferirNova`, `escolhasDe` em
  `js/progressao.js`):
  - a prévia refeita na conciliação passa as alternativas e distribuições registradas a
    `planejarCompra` / `planejarEvolucao`, na ordem dos ganhos. Antes, uma compra com "+2
    em Força" seguido de `+@FOR` era comparada com Força 2 e recusada sem motivo;
  - se a escolha foi feita depois da confirmação (pendente na hora), a prévia sem escolhas
    também confere com a digital. O valor de cada efeito continua conferido na
    reaplicação, com os sorteios registrados;
  - B só renomeou: nome novo, Força 4, Vida 24, saldo 5, uma compra com a escolha e o +4
    no histórico, sem aviso. O mesmo vale com 2 pontos de +1 em Força;
  - B gravou Força 3 antes: a compra antiga sai inteira, com "agora: … 20 → 25" e
    «Conferir de novo». Aceita a oferta nova: Força 5, Vida 25, saldo 5, uma compra.
- **O número digitado depois de uma compra** (`cadeiasDasNovas`, `deslocaveis`,
  `validarMescla`):
  - a edição entre as novas guarda o número digitado e o valor de antes da aquisição.
    Volta como esse número, deslocado só pelo que a outra aba mudou antes dela, aceita a
    compra ou não. Antes, voltava como diferença: compra +5 recusada e 28 digitado davam 23;
  - B muda a oferta para +9: Vida 28, saldo 8, sem a compra. «Conferir de novo» com +9 dá
    37; desfeita, 28 e saldo 8;
  - **as duas abas editaram o número** (`absorve`): o conflito mostra o digitado (28)
    contra o da outra aba (40), e não mais 23.
    - Ficando com 28, ele não muda: a compra aceita entra no histórico como foi feita aqui
      (saldo 5) e a recusada sai (saldo 8);
    - ficando com 40, a compra aceita soma em cima (45) e a recusada sai.
- **Desfazer uma definição** (`moverSomas` em `reverterEfeito`):
  - desfeita uma definição, o `resultado` das somas registradas depois dela anda o mesmo
    tanto (até uma substituição adiante);
  - A define 30, B +5 (35), desfazer A (25), C define 40. Desfazer B mantém 40, e C passa a
    voltar a 20; desfazer C, 20, saldo 8, nada ativo. Na ordem C e depois B: 25 e 20.
    Antes, C voltava a 25.

**Decisões**

- Fora de `desloca` e `absorve` (por exemplo, esta aba também mexeu no número por outra
  aquisição), vale a regra anterior.
- Com `absorve` e o número daqui escolhido, desfazer depois a compra aceita segue a regra
  de uma soma com edição à mão depois dela: tira o +5 do número atual (28 → 23), como na
  própria aba.
- Schema continua 41. Nenhum campo novo é gravado.

**Verificado**

- `deno run --allow-read testes/executar-progressao.js`: 353 testes (eram 315), com os
  grupos "Revisão 39 · 1–3".
  - Os novos foram escritos antes da correção; 16 falhavam no código do pedido 39.
  - Os casos concorrentes passam pelo `RAMASalvador` e pelo Apps Script simulado. A ficha
    relida é conferida em nome, atributos, Vida, saldo, escolhas, avisos e efeitos do
    histórico. No terceiro caso, cada aquisição e cada desfazer é gravado e relido, e a
    prévia de cada desfazer é comparada com o resultado.
  - Mutações reintroduzidas, todas desfeitas:
    - conferência sem as escolhas registradas: 6 falhas;
    - edição como diferença (a regra do pedido 39): 3;
    - sem o caso das duas abas editando: 5;
    - definição desfeita sem mover as somas: 2.
- Todas as `testes/executar*.js` (menos o servidor de testes) com saída 0: executar 4498,
  frontend 249, backend 2516.
- Navegador: não verificado neste pedido. A tela não mudou; as mudanças são do motor.

**Depende do teste da pessoa**

- Duas abas com a conta dela:
  - compra com uma escolha que muda o atributo usado pelo ganho seguinte, enquanto a outra
    aba renomeia ou muda o atributo;
  - compra seguida de um número digitado, com a oferta mudada na outra aba;
  - definir, somar, desfazer a definição, definir de novo e desfazer.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.

### 41. Universal: total digitado × ajuste relativo, compras em lote e edição posterior na revalidação — revisão do pedido 40 (12/12/2026)

**Comportamento implementado**

- **Total digitado** (`marcarTotal` em `js/progressao.js`; controles em `js/ui.js`,
  `js/paginas/ficha-geral.js`, `js/paginas/ficha-pericias.js`):
  - digitar um número num campo que a progressão também altera faz desse número o total
    dali em diante. Cada efeito ativo que já tinha mexido nele ganha `absorvido: true`.
    Os campos cobertos são Vida e outros status (atual pelo campo do `UI.passo` ou pelo
    modo edição, e máximo), o valor do atributo, a defesa, os campos personalizados e o
    bônus da perícia;
  - `UI.passo` passa a dizer ao `aoMudar` se o número veio digitado (`{ digitado }`). Os
    botões − e + e as setas são ajuste relativo e não marcam nada;
  - desfazer devolve o custo uma vez e reverte o resto da compra, mas não mexe no número
    absorvido. A prévia diz "Vida (atual) fica 28: o total digitado depois desta aquisição
    continua valendo";
  - a marca é gravada no efeito e atravessa gravar, reabrir e exportar. Históricos antigos
    não têm a marca e desfazem pela diferença, como antes.
- **Conciliação** (`cadeiasDasNovas`, `validarMescla`, `reaplicarNova`):
  - a edição entre as novas volta como total quando é absorvida: o número digitado, mais o
    que as aquisições da outra aba puseram nele, nunca deslocado pelo que uma compra
    recusada do mesmo lote deixou de pôr. Sem a marca (ajuste relativo ou histórico
    antigo), volta pela diferença;
  - **duas abas na mesma chave, com o total daqui escolhido**: a revalidação parte do valor
    de antes das novas. Assim, a Força 5 digitada depois da compra não muda o `+@FOR` que
    ela autorizou. As edições voltam no lugar delas e, no fim, fica o número escolhido. Os
    efeitos aceitos entram no histórico com a marca. Isso substitui a chave `manter` do
    pedido 40;
  - **com o número da outra aba escolhido**: o total daqui foi descartado, e as novas
    entram sobre o escolhido, sem a marca. Uma mudança anterior à compra que altere o ganho
    autorizado recusa a compra inteira, com «Conferir de novo», sem cobrança, efeito ou
    aquisição.

**Resultados por cenário** (ficha relida depois da conciliação e do desfazer)

1. Couro e Fibra (+5 por 3 cada, Vida máxima 20, saldo 8) e Vida 28 digitada:
   - a outra aba muda as duas ofertas: Vida 28, saldo 8, nenhuma ativa, 2 avisos com
     «Conferir de novo» (antes: 23);
   - muda só Couro: Vida 28, saldo 5, só Fibra ativa, 1 aviso (antes: 23);
   - só renomeia: nome novo, Vida 28, saldo 2, as duas ativas, sem aviso;
   - controle com +3 relativo no lugar do total, as duas mudando: 23, saldo 8.
2. Força 2, compra "+1 Força, depois `+@FOR` na Vida" (Força 3, Vida 23), Força 5 digitada
   e Força 6 gravada pela outra aba. O conflito mostra 5 contra 6:
   - ficando com 5: Força 5, Vida 23, saldo 5, uma compra com +3 de Vida no histórico, sem
     aviso (antes: recusada com "agora 20 → 26"). Desfeita: Força 5, Vida 20, saldo 8;
   - ficando com 6: Força 6, Vida 20, saldo 8, nenhuma ativa, aviso "o valor do ganho
     mudou" com «Conferir de novo». A conferência nova mostra Vida 20 → 27.
3. Vida 20/40, compra +5 na atual:
   - 28 digitado, gravado e relido, depois desfeito: 28/40, saldo 8, prévia "fica 28"
     (antes: 23);
   - +3 relativo: 23/40, saldo 8, prévia "28 → 23";
   - duas abas (a outra grava 30) com o 28 mantido: uma compra, saldo 5; relida e desfeita,
     fica 28, saldo 8.

**Decisões**

- A marca vai para todos os efeitos ativos que já tinham mexido no número, de qualquer
  aquisição anterior à digitação. Aquisições feitas depois do total não são marcadas.
- Uma definição (`definir`) seguida de um total digitado também fica absorvida: desfazê-la
  mantém o número.
- O pedido 40 registrava que, com o 28 escolhido, desfazer depois dava 23. Com o total
  marcado no controle, passa a dar 28, como o critério 3 pede. Sem a marca (ajuste
  relativo, histórico antigo), continua 23.
- O schema continua 41. `absorvido` é um campo opcional do efeito; a normalização só o
  guarda quando é `true`.

**Verificado**

- `deno run --allow-read testes/executar-progressao.js`: 381 testes (eram 353), com os
  grupos "Revisão 40 · 1–3". Os testes da revisão 39 que digitam 28 passaram a usar o
  caminho do total (`digitar`, que chama `marcarTotal` como os campos da ficha).
  - Os novos foram escritos antes da correção; 7 verificações falhavam no código do pedido
    40.
  - Os casos concorrentes passam pelo `RAMASalvador` e pelo Apps Script simulado. A ficha
    relida é conferida em Vida, Força, saldo, aquisições ativas, nome, `delta` no histórico,
    avisos e «Conferir de novo». O desfazer é gravado e relido, e a prévia é comparada com o
    resultado.
  - Mutações reintroduzidas, todas desfeitas (`cmp` igual ao original):
    - marca nunca gravada: 8 falhas;
    - desfazer ignorando a marca: 3;
    - edição sempre como diferença: 6;
    - revalidação com a edição posterior: 2;
    - marca perdida ao reaplicar na conciliação: 2.
- Todas as `testes/executar*.js` (menos o servidor de testes) terminam com saída 0.
- Navegador (`rama-medicao`, conta dona, ficha sintética "Iara (revisão 40)", Vida 20/40,
  Cura +5 por 3):
  - compra (25), 28 digitado no campo da Vida com Enter, recarga: 28. A prévia do desfazer
    diz "Vida (atual) fica 28: o total digitado depois desta aquisição continua valendo ·
    devolve 3 a Pontos". Desfeita e recarregada: 28/40, Pontos 8;
  - compra de novo (33), três cliques no botão +, recarga: 36. A prévia diz "Vida (atual):
    36 → 31". Desfeita e recarregada: 31/40, Pontos 8;
  - nenhum erro no console.

**Depende do teste da pessoa**

- Com a conta dela:
  - comprar, digitar um total e desfazer; comprar, usar − e + e desfazer;
  - duas abas: duas compras e um total digitado, com a outra aba mudando uma oferta;
  - duas abas: compra com `+@FOR`, Força digitada aqui e outra Força gravada na outra aba,
    escolhendo cada lado.
- Os caminhos do modo edição (status, atributo, defesa, perícia, campo personalizado)
  chamam a mesma função, mas só o campo da Vida foi exercitado no navegador.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.


### 42. Changelog: «Nota do dev» opcional por versão (12/12/2026)

**Comportamento implementado**

- **Campo `notaDev`** no próprio registro de `js/versao.js`, fora de `mudancas`, opcional.
  `RAMAVersion.notaDev(registro)` devolve o texto, ou `null` quando o campo está ausente,
  não é texto, está vazio ou só tem espaços. Tira só as linhas em branco das pontas; o
  miolo fica como foi escrito. A regra do campo está documentada no comentário do topo de
  `js/versao.js`.
- **Aviso de atualização** (`abrirChangelog({ novidade: true })`, `notaDoDev` em
  `js/app.js`):
  - «Nota do dev» aparece logo abaixo do número e do codinome, antes da explicação do
    histórico e da lista de mudanças;
  - o cartão da versão atual não repete a nota, que aparece uma vez só na janela.
- **Histórico pelo rodapé:** a nota fica dentro do cartão da versão, logo depois do título
  e antes de «Adicionado», «Alterado» e das outras categorias. Vale também para as
  versões anteriores, cada uma com a sua.
- **Texto simples:** nó de texto com `white-space: pre-wrap`, sem `innerHTML` nem crases
  virando código. Parágrafos, aspas e acentos ficam como vieram.
- **Estilo:** bloco de largura inteira, fundo sutil e borda em `--cor-paranormal`, a cor do
  tema.
  - Legacy (`css/layout.css`): borda fina com 3 px à esquerda e o rótulo no estilo das
    categorias;
  - Modern20 (`css/modern20/layout.css`): borda de 1 px arredondada e o fundo
    `--m20-destaque-suave`;
  - palavra longa quebra com `overflow-wrap: break-word`, porque a regra do projeto proíbe
    `anywhere`.
- **Fechamento com comentário** (`CLAUDE.md`, passo 4, e um resumo no README, seção
  Versionamento):
  - `Fecha a versão com comentário "<mensagem>"` grava a mensagem literal em `notaDev` do
    registro novo;
  - sem comentário, o registro sai sem o campo e nunca copia a nota de uma versão
    anterior;
  - a nota não muda a classe nem o número.
- Não mudou: a frequência do aviso (`novidadesDaVersao`, uma vez por versão e por
  navegador), a classificação e as regras de fechamento e publicação. Nenhum registro
  publicado ganhou nota.

**Verificado**

- `testes/casos.js`:
  - grupo novo "Versionamento — Nota do dev": dois parágrafos com aspas e acentos voltam
    literais; ausente, vazia, só espaços ou não texto dão `null`; o miolo é preservado;
    toda nota existente fica fora de `mudancas`; nenhuma nota se repete entre versões;
  - `notaDev` entrou na lista de campos conhecidos do registro.
- `deno run --allow-read testes/executar.js`: 4505 ok.
- `executar-tema.js`: 351 ok. Ele recusou a primeira versão do CSS, que usava
  `overflow-wrap: anywhere`; a versão final usa `break-word`.
- `executar-frontend.js`: 249 ok. `executar-ajuda.js` e `executar-tutorial-universal.js`
  terminam sem falha.
- Navegador (`rama-medicao`, conta dona). Os registros de teste foram injetados só na
  página, nada foi gravado em `js/versao.js`: 99.1 com nota de dois parágrafos, aspas,
  acentos e uma palavra longa; 99.0 com nota só de espaços; 98.9 com nota própria.
  - Aviso (Legacy e Modern20, 375 px): a ordem é número e codinome, Nota do dev,
    explicação, legenda, histórico. A nota aparece uma vez no topo (o cartão 99.1 não
    repete), a 99.0 fica sem bloco e a 98.9 tem a nota dela no cartão. O bloco ocupa a
    largura inteira (343 px) e o texto não transborda.
  - Chamar o aviso de novo na mesma versão não abre nada.
  - Pelo rodapé (Modern20 e Legacy): a nota fica no cartão 99.1 antes de «Adicionado» e
    «Corrigido», e na 98.9; a 99.0 não tem bloco.
  - Recarregar na versão real (9.28, já vista) não abre o aviso, e o histórico real não tem
    nenhum bloco de nota.
  - Nenhum erro no console. A chave `rama.versao.vista` do navegador voltou para 9.28.

**Depende do teste da pessoa**

- Ver a nota real depois do fechamento com comentário: o aviso abre na primeira página
  da versão nova, e o rodapé mostra a nota depois disso.
- Conferir a aparência em temas de cor personalizados.

**Backend**

- Nenhuma mudança. Só arquivos do site: atualizar a página basta.
## Arquivos tocados

`js/testes-universais.js`, `js/paginas/ficha-regras-teste.js` e
`testes/executar-testes-universais.js` (novos); `js/dados.js`, `js/ficha.js`,
`js/validacao.js`, `js/sync.js`, `js/paginas/ficha-geral.js`,
`js/paginas/ficha-pericias.js`, `js/paginas/ficha-inventario.js`,
`js/exportar/modelo-universal.js`, `js/ajuda/artigos.js`,
`js/ajuda/tutoriais-sistemas.js`, `assets/ajuda/demos/*.json` (regerados),
`css/ficha.css`, `css/modern20/ficha.css`, as páginas e os testes que carregam
`js/ficha.js`, `docs/CHARACTER_SCHEMA.md`, `CLAUDE.md`, `docs/ENTREGA.md`.

Do pedido 2: `testes/executar-rolagens-efeitos.js` (novo); `js/ordem/efeitos.js`,
`js/ordem/regras.js`, `js/ordem/poderes.js`, `js/ordem/itens.js`, em `js/ordem/telas/`:
`efeitos-janela.js`, `ficha-ordem.js`, `ficha-consumo.js`, `ficha-origens.js`,
`ficha-arquivo3/4/5/7/9.js`, `ordem-escolhas.js`; em `js/paginas/`: `ficha-habilidades.js`,
`ficha-rituais.js`, `ficha-inventario-biblioteca.js`, `campanha-combate.js`;
`js/exportar/modelo-ordem.js`, `css/componentes.css`, `backend/Ordem.gs`,
`testes/casos.js`, `docs/ORDEM-REGRAS.md`.

Do pedido 3: `js/ordem/catalogo.js`, `js/ordem/biblioteca.js`, `js/ordem/telas/ordem-criar.js`,
`ordem-escolhas.js`, `ficha-origens.js`, `ficha-ordem.js`, `testes/executar-homebrew-ordem.js`.

Do pedido 4: `testes/aparar-simbolos.py` (novo), 19 `assets/rituais/*/*/simbolo.webp`,
`assets/rituais/LEIA-ME.md`; `js/ordem/opcionais.js`, `rituais.js`, `efeitos.js`, `js/organizar.js`,
`js/ordem/telas/ficha-consumo.js`, `ficha-ordem.js`, `ficha-arquivo4/5/7.js`, `js/paginas/ficha-rituais.js`,
`ficha-rituais-biblioteca.js`, `js/exportar/modelo-ordem.js`, `js/ajuda/artigos.js`, `css/componentes.css`,
`testes/casos.js`, `executar-rolagens-efeitos.js`, `executar-simbolos-rituais.js`, `CLAUDE.md` e os dois
documentos de regra e schema.

Do pedido 6: `js/registros.js`, `js/ordem/revisao.js`, `js/ordem/telas/ficha-revisao.js`,
`testes/executar-revisoes.js`, `testes/registros-backend.js` (novos); `backend/Codigo.gs`, `js/ficha.js`,
`salvar.js`, `sync.js`, `validacao.js`, `importar-cris.js`; em `js/ordem/`: `regras.js`, `progressao.js`,
`idade.js`, `companheiro.js`; em `js/ordem/telas/`: `ordem-criar.js`, `ordem-escolhas.js`, `ficha-ordem.js`,
`ficha-origens.js`, `ficha-idade.js`, `ficha-grade.js`, `companheiro-criar.js`, `companheiro-ficha.js`;
`js/paginas/ficha.js`, `ficha-anotacoes.js`, `ficha-rituais-biblioteca.js`; `js/ajuda/artigos.js`, `css/ficha.css`
e `css/componentes.css` (e os do Modern20); as páginas e os testes que carregam os módulos novos;
`CLAUDE.md` e os dois documentos de regra e schema.

Do pedido 7: `js/util.js`, `js/ui.js`, `js/paginas/ficha.js`, `js/ordem/telas/ordem-escolhas.js`, `ordem-criar.js`,
`ficha-ordem.js`, `companheiro-criar.js`, `js/oblivio/telas/oblivio-criar.js`, `js/vampiro/telas/vampiro-criar.js`,
`testes/lugar.html` e `lugar.js` (novos), `testes/biblioteca.js`, `README.md`.

Do pedido 8: `js/suplementos.js`, `js/ordem/fontes-em-uso.js`, `js/ordem/telas/ordem-criar.js`,
`js/paginas/personagens.js`, `campanha.js`; `css/componentes.css`, `css/densidade.css`,
`css/modern20/componentes.css`; `testes/executar-suplementos.js`, `docs/SISTEMAS.md`.

Do pedido 19: `js/ordem/mesa-regras.js`, `js/ordem/telas/mesa-editor.js`, `testes/executar-mesa-regras.js`,
`testes/mesa-regras-backend.js` (novos); `js/ordem/regras.js`, `rituais.js`, `revisao.js`; em `js/ordem/telas/`:
`ficha-ordem.js`, `ficha-revisao.js`, `ficha-arquivo2.js`, `ficha-arquivo3.js`, `ordem-criar.js`; `js/paginas/ficha.js`,
`ficha-rituais.js`, `campanha.js`; `js/validacao.js`; `css/componentes.css`, `css/modern20/componentes.css`;
`backend/Campanhas.gs`, `Codigo.gs`, `Ordem.gs`; as páginas e os testes que carregam o motor de Ordem (script do
módulo) e `ficha/`, `campanha/`, `testes/arrastar.html` (o editor); `testes/executar-backend.js`; `CLAUDE.md`,
`docs/ORDEM-REGRAS.md`, `API.md`, `PERMISSIONS.md`, `DATABASE.md`, `CHARACTER_SCHEMA.md`, `CAMPAIGNS.md`,
`FICHA-ORDEM.md`.

Do pedido 20: `js/paginas/personagens.js`, `js/ordem/telas/ordem-criar.js`, `js/capa-sistema.js`; `css/personagens.css`,
`css/componentes.css`; em `css/modern20/`: `personagens.css`, `layout.css`, `componentes.css`, `tokens.css`,
`campanha.css`, `home.css`, `ajuda.css`, `ordem2.css`, `perfil.css`, `tormenta20.css`, `ficha.css`, `goblins.css`,
`oblivio.css`, `vampiro.css`, `brutal.css` (comentário); `testes/executar-tema.js`; `docs/INTERFACE.md`.

Do pedido 21: `js/ordem/telas/ordem-criar.js`, `js/paginas/personagens.js`; `css/componentes.css`,
`css/personagens.css`; `css/modern20/componentes.css`, `css/modern20/personagens.css`; `testes/executar-tema.js`;
`docs/INTERFACE.md`.

Do pedido 22: `js/ordem/telas/ordem-criar.js`; `css/componentes.css`, `css/modern20/componentes.css`;
`testes/executar-tema.js`; `docs/INTERFACE.md`.

Do pedido 23: `js/paginas/catalogo.js`, `js/paginas/homebrew.js`, `js/paginas/homebrew-pacotes.js`,
`js/paginas/criaturas-biblioteca.js`, `js/homebrew-adaptadores.js`; `css/componentes.css`, `css/homebrew.css`,
`css/ficha.css`, `css/modern20/componentes.css`; `testes/executar-tema.js`, `testes/executar-homebrew-sistemas.js`;
`docs/INTERFACE.md`.

Do pedido 24: `js/ficha.js` (schema 40), `js/paginas/ficha-geral.js`, `js/testes-universais.js`,
`js/exportar/motor.js`, `js/dados.js`, `js/paginas/ficha-rolagens.js`, `js/ordem/telas/ficha-ordem.js`; `css/ficha.css`; `testes/executar-testes-universais.js`, `testes/casos.js`,
`testes/executar-as7.js`, `testes/executar-as9.js`, `testes/executar-as11.js`, `testes/executar-suplementos.js`;
`docs/CHARACTER_SCHEMA.md`.

Do pedido 25: `js/versao.js` (só o comentário da política), `CLAUDE.md`, `README.md`.

Do pedido 26: `js/paginas/ficha-pericias.js`, `js/paginas/ficha-geral.js`, `js/ordem/telas/ficha-ordem.js`;
`css/ficha.css`, `css/modern20/ficha.css`, `css/componentes.css`, `css/layout.css`;
`assets/ajuda/demos/*.json` (regeradas, schema 40); `docs/INTERFACE.md`.

Do pedido 27: `js/brutal/telas/ficha-brutal.js`, `js/vampiro/telas/ficha-vampiro.js`,
`js/vampiro/telas/vampiro-criar.js`, `js/oblivio/telas/oblivio-criar.js`, `js/goblins/telas/goblins-comum.js`;
`css/oblivio.css`, `css/brutal.css`, `css/modern20/brutal.css`, `css/vampiro.css`, `css/goblins.css`,
`css/ordem2.css`, `css/ficha.css`; `docs/INTERFACE.md`.

Do pedido 28: `js/util.js` (`manterRascunhos`), `js/paginas/campanhas.js`, `js/paginas/campanha.js`,
`js/paginas/campanha-secoes.js`, `js/paginas/campanha-combate.js`, `js/ordem/telas/campanha-hexatombe.js`,
`campanha-hacking.js`, `campanha-perigos.js`, `campanha-viagens.js`, `js/vampiro/telas/campanha-vampiro.js`,
`js/goblins/telas/campanha-goblins.js`, `js/oblivio/telas/campanha-oblivio.js`,
`js/brutal/telas/campanha-brutal.js`, `js/ordem2/telas/campanha-o2.js`, `js/tormenta20/telas/campanha-t20.js`;
`css/layout.css`, `css/campanha.css`, `css/goblins.css`, `css/vampiro.css`, `css/tormenta20.css`,
`css/modern20/layout.css`, `css/modern20/componentes.css`, `css/modern20/campanha.css`,
`css/modern20/goblins.css`, `css/modern20/vampiro.css`, `css/modern20/tormenta20.css`; `testes/lugar.js`;
`docs/INTERFACE.md`.

Do pedido 29: `js/paginas/home.js`, `js/paginas/perfil.js`, `js/paginas/ajuda.js`, `js/ajuda/progresso.js`,
`js/ajuda/artigos.js`, `js/auth.js`, `js/feedback.js`, `js/app.js`, `js/util.js` (só um comentário); `css/home.css`,
`css/perfil.css`, `css/ajuda.css`, `css/componentes.css`, `css/layout.css`, `css/modern20/home.css`,
`css/modern20/perfil.css`, `css/modern20/ajuda.css`, `css/modern20/layout.css`; `docs/INTERFACE.md`.

Do pedido 30: `js/util.js`, `js/paginas/campanha.js`, `js/paginas/campanha-combate.js`,
`js/vampiro/telas/campanha-vampiro.js`, `js/goblins/telas/campanha-goblins.js`,
`js/oblivio/telas/campanha-oblivio.js`, `js/brutal/telas/campanha-brutal.js`, `js/tormenta20/telas/campanha-t20.js`,
`js/ordem2/telas/campanha-o2.js`, `js/ordem2/telas/o2-procedimentos.js`, em `js/ordem/telas/`:
`campanha-hexatombe.js`, `campanha-hacking.js`, `campanha-perigos.js`, `campanha-viagens.js`; `js/paginas/catalogo.js`,
`js/paginas/criaturas-biblioteca.js`, `js/ordem/rituais.js`, `js/paginas/ficha-rituais-biblioteca.js`,
`js/paginas/ficha-rituais.js`, `js/paginas/ficha-geral.js`, `js/tormenta20/telas/ficha-t20.js`,
`js/ajuda/progresso.js`, `js/auth.js`, `js/feedback.js`; `css/campanha.css`, `css/goblins.css`,
`css/personagens.css`, `css/componentes.css`, `css/ficha.css`, `css/tormenta20.css`, `css/vampiro.css`,
`css/modern20/vampiro.css`, `css/oblivio.css`; `testes/lugar.js`, `testes/executar-criaturas-pagina.js`;
`docs/INTERFACE.md`.

Do pedido 31: `js/util.js`; `js/vampiro/telas/campanha-vampiro.js`, `js/oblivio/telas/campanha-oblivio.js`,
`js/goblins/telas/campanha-goblins.js`, `js/tormenta20/telas/campanha-t20.js`, `js/brutal/telas/campanha-brutal.js`,
`js/ordem2/telas/campanha-o2.js`, em `js/ordem/telas/`: `campanha-hexatombe.js`, `campanha-hacking.js`,
`campanha-perigos.js`, `campanha-viagens.js`; `css/campanha.css`; `testes/lugar.js`; `docs/INTERFACE.md`.

Do pedido 32: `js/util.js`; as mesmas dez ferramentas (`U.tentarGravar`); `js/brutal/telas/campanha-brutal.js`
(formulário e `data-envia`); `testes/lugar.js`; `docs/INTERFACE.md`.

Do pedido 33: `js/util.js`; as mesmas dez ferramentas (confirmação atrasada); `data-persistido` em
`js/goblins/telas/campanha-goblins.js`, `js/oblivio/telas/campanha-oblivio.js`, `js/ordem2/telas/campanha-o2.js`,
`js/ordem2/telas/o2-procedimentos.js`, `js/ordem2/telas/o2-paranormal.js`; `testes/lugar.js`; `docs/INTERFACE.md`.

Do pedido 34: `js/util.js`; `testes/lugar.js`; `docs/INTERFACE.md`.

Do pedido 35: `js/progressao.js`, `js/paginas/progressao-editor.js`, `js/paginas/ficha-progressao.js`,
`js/paginas/homebrew-progressao.js`, `css/progressao.css`, `css/modern20/progressao.css`,
`testes/executar-progressao.js` (novos); `js/ficha.js`, `js/sistemas.js`, `js/dados.js`,
`js/testes-universais.js`, `js/sync.js`, `js/validacao.js`, `js/homebrew-adaptadores.js`,
`js/pacotes-homebrew.js`, `js/paginas/ficha-regras-teste.js`, `js/paginas/homebrew.js`,
`js/paginas/homebrew-editor.js`, `js/exportar/modelo-universal.js`, `js/ajuda/tutorial-universal.js`,
`backend/Codigo.gs`; as páginas que carregam `js/ficha.js` (e `ficha/` e `homebrew/` com o editor e o
CSS); `testes/casos.js`, `executar-as7/9/11.js`, `executar-suplementos.js`,
`executar-homebrew-matriz.js`; `assets/ajuda/demos/*.json` (regerados); `docs/CHARACTER_SCHEMA.md`,
`CLAUDE.md`.

Do pedido 36: `js/progressao.js`, `js/paginas/ficha-progressao.js`, `js/sync.js`, `js/salvar.js`,
`testes/executar-progressao.js`, `docs/CHARACTER_SCHEMA.md`.

Do pedido 37: `js/salvar.js`, `js/sync.js`, `js/progressao.js`, `js/paginas/ficha-progressao.js`,
`js/paginas/ficha.js`, `testes/executar-progressao.js`, `docs/CHARACTER_SCHEMA.md`.

Do pedido 38: `js/sync.js`, `js/salvar.js`, `js/progressao.js`, `testes/executar-progressao.js`,
`docs/CHARACTER_SCHEMA.md`.

Do pedido 39: `js/progressao.js`, `js/paginas/ficha-progressao.js`, `testes/executar-progressao.js`,
`docs/CHARACTER_SCHEMA.md`.

Do pedido 40: `js/progressao.js`, `testes/executar-progressao.js`, `docs/CHARACTER_SCHEMA.md`.

Do pedido 41: `js/progressao.js`, `js/ui.js`, `js/paginas/ficha-geral.js`,
`js/paginas/ficha-pericias.js`, `testes/executar-progressao.js`, `docs/CHARACTER_SCHEMA.md`.

Do pedido 42: `js/versao.js` (só o comentário e `notaDev`; nenhum registro), `js/app.js`,
`css/layout.css`, `css/modern20/layout.css`, `testes/casos.js`, `CLAUDE.md`, `README.md`.

## Fechamentos

<!-- Ao fechar: “vX.Y.Z CODINOME — commit abc1234 — DD/MM/AAAA”, e a Situação
     passa a “fechada”. Um novo pedido zera as seções acima com o modelo. -->

- v10.0 TRILHA — commit `v10.0 TRILHA` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 12/12/2026. Pedidos 1 a 42, com a Nota
  do dev literal da pessoa em `notaDev`.
  - **Classe: major.** Agrupando os pedidos, há nove evoluções independentes,
    sete delas de nível minor: progressão personalizada; regras de teste,
    referências e campos da Universal; regras da mesa, exceções, revisão e
    registros em Ordem; efeitos com rolagem, suplementos e filtros em Ordem;
    cursos e tutorial inicial; revisão de interface em todo o app; console
    administrativo. Por passar do limiar de cinco, reavaliei.
  - Primeiro pesei 9.29 com destaque, porque os fluxos continuam os mesmos.
    A pessoa questionou, e a reavaliação mudou a conclusão. Os pedidos 20 a 34
    reorganizaram, juntos, as fichas dos oito sistemas, a criação, Campanhas e
    a navegação (listas, abas, Home, Perfil, Ajuda), nos dois estilos. É o
    caso que a política descreve como major: "mudanças coordenadas em fichas,
    campanhas e navegação que reorganizam a experiência principal". Com isso,
    a ficha Universal passa a ser montável de verdade (regras e progressão), e
    quem entra pela primeira vez aprende por cursos. A diferença percebida
    antes e depois atinge todas as jornadas, e não só uma área.
  - Volume e número de pedidos não pesaram.
  - Backend: `Codigo.gs`, `Dados.gs`, `Ordem.gs`, `Campanhas.gs`, `Admin.gs`
    (novo), `setupRama()` e nova versão da implantação; o console é opcional
    (`configurarAdministrador()`).
  - Todas as suítes `testes/executar*.js` passaram no fechamento (inclusive o
    servidor de testes). `testes/__pycache__/` ficou fora do commit.

- v9.28 GRISALHO — commit `v9.28 GRISALHO` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 02/12/2026. Pedidos 1 a 5. Classe
  minor: capacidades novas e compatíveis (regra de idade, efeitos na conta em
  habilidades/itens/rituais, poder geral, item amaldiçoado), sem reorganizar
  a experiência central nem mudar dados de forma incompatível. Backend: nenhum
  `.gs`. Todas as suítes `testes/executar*.js` passaram no fechamento
  (inclusive o servidor de testes).

- v9.27 MOLDE — commit `v9.27 MOLDE` (o próprio commit que traz este
  arquivo; o hash está no `git log`) — 28/11/2026. Pedidos 1 e 2. Backend:
  `Feedback.gs` e nova versão da implantação. Todas as suítes
  `testes/executar*.js` passaram no fechamento (inclusive o servidor de testes).

- v9.26.0 TRANSCRITO — commit `v9.26.0 TRANSCRITO` (o próprio commit que traz
  este arquivo; o hash está no `git log`) — 28/11/2026. Pedidos 1 a 8.
  Backend: `Ordem.gs`, `Dados.gs`, `Sistemas.gs`, `Campanhas.gs`, `Codigo.gs`,
  `setupRama()` e nova versão da implantação. Todas as suítes
  `testes/executar*.js` passaram no fechamento (inclusive o servidor de testes).

---

## Modelo (para abrir a próxima entrega)

```
## Situação
- **Estado:** aberta
- **Base:** vX.Y.Z CODINOME (commit `abc1234`)
- **Aberta em:** DD/MM/AAAA
- **Classe prevista:** revisão | minor | major — efeito conjunto (decidida no fechamento)

## Pedidos desta entrega
### 1. Título (DD/MM/AAAA)
**Comportamento implementado** · **Decisões** · **Verificado** ·
**Depende do teste da pessoa** · **Backend** · **Pendências**

## Arquivos tocados
```
