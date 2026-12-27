# R.A.M.A.

**Rede de Arquivamento Multiversal de Agentes** — sistema pessoal de fichas de
RPG: personagens, rolagens, inventário, homebrew e anotações.

Site estático no GitHub Pages, backend em Google Apps Script, dados numa
planilha do Google. Sem build, sem npm, sem servidor próprio.

```
Navegador  ──POST JSON──►  Apps Script (app da Web)  ──►  Google Sheets
(GitHub Pages)                  toda a segurança            fonte da verdade
```

A planilha é a **fonte da verdade**. `localStorage` guarda só a sessão e
preferências de tela — nunca é tratado como banco.

---

## Estrutura

```
/
  index.html            Home: apresentação do sistema e por onde começar
  personagens/          lista de personagens
  campanhas/            lista de campanhas
  campanha/             uma campanha (?id=...)
  homebrew/             biblioteca de itens
  perfil/               conta, aparência, temas de dados e importações (uma seção por vez)
  ficha/                a ficha (?id=...)
  testes/               casos de teste, no navegador e no terminal
  assets/criaturas/     retrato 1:1 e corpo inteiro de cada criatura do catálogo (trocáveis)
  assets/dados/         temas de dados: máscara, arte de cada tema e versão, e o kit de modelo
  assets/sistemas/      capa de cada sistema (miniatura otimizada; nunca o PDF)

  css/
    tokens.css          cor (paleta clara e escura), espaço, traço, tempo — os valores literais
    base.css            reset, @font-face, tipografia, véu de CRT
    componentes.css     botão, campo, painel, cartão, modal, aviso…
    layout.css          cabeçalho, navegação, listas, rodapé
    ficha.css           só o que é exclusivo da ficha
    oblivio.css         Oblívio: criação, corpo, ataque, mesa da Testemunha (v3.0)
    vampiro.css         Vampiro: criação, ficha, rolagem com Fome, Crônica (v5.0)
    goblins.css         Malditos Goblins: ficha oficial, dados que explodem, criação, Covil (v6.0)
    brutal.css          BRUTAL: a ficha-tabuleiro, as cartas dos Arquétipos, a Mesa da Diretora (v7.0)
    tormenta20.css      Tormenta20: ficha com parcelas, criação em 8 passos, magia com aprimoramentos, Mesa (v8.0)
    ordem2.css          Ordem Paranormal RPG II: ficha, mesa, criação e diálogos de teste (v9.0)
    admin.css           o console administrativo, isolado das outras telas (vale nos dois estilos)
    perfil.css          o Perfil: cabeçalho compacto, navegação por seções, coleção de temas (v8.2)
    personagens.css     Personagens: as Pastas laterais do desktop (v8.3)
    homebrew-biblioteca.css  a biblioteca de Homebrew: árvore, lista, grade, seleção e janelas
    (os suplementos — volumes, switches e a animação — estão em componentes.css, v6.1)
    (estas folhas SÃO o estilo Legacy: a aparência da v2.48.4, intocada)
    interface.css       o seletor de estilo do editor de temas (vale nos dois estilos)
    densidade.css       a densidade compacta, centralizada (a par Modern20 em modern20/)
    modern20/           o estilo Modern20 (v2.49): uma folha par de cada uma acima,
                        carregada logo depois dela e presa a data-interface="modern20"

  js/
    config.js           ÚNICO arquivo a editar ao publicar
    util.js             ids, datas, números, DOM, comparação canônica
    rede.js             transporte: POST, prazos, retentativas
    api.js              uma função por ação do servidor
    auth.js             sessão, portão de entrada, guarda de página
    tema-modelo.js      temas personalizáveis: o que muda, validação e o resolvedor único (no <head>)
    tema.js             tema na tela: prévia → ficha → conta → aparelho (no <head>)
    interface.js        estilo da interface (Legacy ou Modern20) da conta, no <head>
    densidade.js        densidade (Confortável ou Compacta) deste aparelho, no <head> (v5.2)
    tema-editor.js      o editor de temas, o mesmo no Perfil e na ficha
    dados.js            motor de dados — o único Math.random do sistema
    ficha.js            modelo da ficha, padrões e normalização
    validacao.js        validação central, incluindo importação
    sync.js             conciliação de três vias e tela de conflito
    salvar.js           debounce com prazo máximo, fila, backoff, revisão
    coordenacao.js      leituras equivalentes divididas entre abas do mesmo navegador
    imagem.js           decodificação (com orientação EXIF), recorte, redução e codificação
    imagem-editor.js    o editor de recorte e enquadramento, o mesmo para todo envio de imagem
    importar.js         janela de importação com prévia
    ui.js               avisos, janelas, menus, indicadores, recolhível
    app.js              casca: cabeçalho, navegação, preferências, changelog
    feedback.js         a janela de Feedback do menu do agente (envio pelo servidor)
    versao.js           FONTE ÚNICA da versão e do changelog
    habilidades.js      modelo e árvore recursiva de habilidades
    organizar.js        o que muda de lugar ao reorganizar uma lista (filtro, pastas, grupos)
    sistemas.js         o registro central dos sistemas de RPG e das capacidades de cada um (v4.0)
    capa-sistema.js     a capa do sistema (volume de livro) ao lado do nome — qualquer sistema
    personagens-organizacao.js  Personagens: pasta aberta, busca, sistema e agrupamento
    pastas-tela.js      Personagens: a tela das pastas
    ordem-manual.js     a conta da ordem manual de Personagens (cópia em Codigo.gs)
    gesto-icones.js     toque, toque longo, arraste e rolagem (Personagens e Homebrew)
    personagens-icones.js  a tela inicial de Personagens no celular (modo Ícones)
    homebrew-arvore.js  a conta da biblioteca de Homebrew: subpastas, ordem, mover, excluir (cópia no .gs)
    homebrew-leve.js    a versão da criação que a lista usa (cópia no .gs)
    homebrew-acervo.js  as criações e os favoritos carregados, e o que está indisponível
    homebrew-organizador.js  a fila dos gestos, as consultas e a seleção
    homebrew-biblioteca.js   a biblioteca na tela; com -itens, -arvore-tela, -gestos e -dialogos
    arrastar.js         o gesto de arrastar e soltar, o mesmo nas cinco abas
    criaturas.js        o modelo de criatura: universal e Ordem, sistema x origem, ocorrências
    criatura-painel.js  a ficha de criatura na tela (combate, aliados, biblioteca, Homebrew)
    fila.js             fila de gravação por entidade
    campanha-painel.js  o que cada cartão do painel da mesa mostra (sem fórmula própria)
    sincronia.js        atualização automática da campanha: marcas, ritmo, espera
    combate-turnos.js   ordem, turno e rodada do combate (as mesmas regras do servidor)
    combate-fila.js     fila de alterações de um combate: lote, repetição, conflito
    ordem/              o módulo de Ordem Paranormal: as regras, em camada própria…
      telas/            …e as telas que só Ordem tem (ficha, criação, escolhas,
                        Arquivos Secretos, Hexatombe, Hacking, Perigos, condições)
      catalogo.js       origens, classes, trilhas, perícias e patentes
      poderes.js        poderes de classe, gerais, paranormais e de trilha
      progressao.js     vagas de escolha, requisitos, pendências e efeitos
      inventario.js     espaços, quantidade, categoria e dados de item
      personalizacao.js versões personalizadas e exclusão de habilidades oficiais
      biblioteca.js     o catálogo de poderes arrumado para "Da biblioteca"
      itens-dados.js    o catálogo de itens dos dois livros (carregado sob demanda)
      itens.js          busca, filtros e a cópia de uma entrada para a ficha
      rituais-dados.js  o catálogo de rituais dos dois livros (sob demanda)
      rituais.js        busca, filtros, a cópia para a ficha e os avisos dela
      regras.js         os cálculos, com a composição de cada número
      opcionais.js      as regras opcionais, uma chave para cada
      condicoes.js      morrendo, enlouquecendo e contadores da mesa, por início de turno
      criaturas-dados.js o catálogo de criaturas dos dois livros (sob demanda)
      criaturas.js      carga, conversão, busca, filtros e conferência do catálogo de criaturas
    oblivio/            o módulo de Oblívio (v3.0): motor puro, copiado em backend/Oblivio.gs…
      telas/            …e as telas: criação, corpo, Persona, testes, ataque, mesa da Testemunha
      catalogo.js       Papéis, Habilidades, Conhecimentos, equipamentos, Mazelas, Fardos…
      ameacas-dados.js  as 18 Ameaças, com efeitos estruturados
      buraco-dados.js   as tabelas do Buraco, cada linha em eventos
      regras.js         a Persona: cálculo, criação, Estresse, Coragem, momentos
      combate.js        testes, ataque com resolução pendente, Proteção, dano
      ameacas.js        instâncias de Ameaça e comportamentos
      mesa.js           a mesa da Testemunha: Missão, cenas, fileiras, Farol, encontro
      buraco.js         construção e exploração de Buracos
      habilidades.js    habilidades com ativação e ações específicas
    vampiro/            o módulo de Vampiro: A Máscara V5 (v5.0): motor puro, copiado em backend/Vampiro.gs…
      telas/            …e as telas: criação em 12 etapas, ficha, Disciplinas, a Crônica do Narrador
      catalogo.js       Atributos, Habilidades, clãs, Predadores, Vantagens, Fichas de Conhecimento…
      disciplinas-dados.js as Disciplinas, todos os poderes do básico, rituais e Alquimia
      antagonistas-dados.js mortais, animais, vampiros e criaturas
      dados.js          dados de Fome, críticos e bestiais, Força de Vontade, Checagens, conflito
      regras.js         a ficha em camadas e as regras: Fome, Humanidade, frenesi, Torpor, XP…
      poderes.js        usar poderes, rituais e alquimia
      cronica.js        a crônica do Narrador e a vista dos jogadores
    goblins/            o módulo de Malditos Goblins 3ª ed. (v6.0): motor puro, copiado em backend/Goblins.gs…
      telas/            …e as telas: criação guiada/manual/aleatória, ficha, Covil do mestre
      catalogo.js       todas as tabelas do livro, com página, e as inconsistências registradas
      dados.js          d6: hits, explosões em cadeia, explosão de goblin, sorteios, quantidades, pescaria
      regras.js         a ficha em camadas: combate, magia, técnicas, itens, níveis, adaptações
      mesa.js           o Covil: combate, sorteios, masmorra, Bando Rival, negociação
    brutal/             o módulo de BRUTAL Corte Rápido (v7.0): motor puro, copiado em backend/Brutal.gs…
      telas/            …e as telas: as cartas dos Arquétipos, a ficha-tabuleiro, a Mesa da Diretora
      catalogo.js       Arquétipos, Estilos, Vantagens, Ações, Assassinos, Apavoros, Intentos e as lacunas
      regras.js         a ficha persistente: Arquétipo, Apegos, detalhes e o treino sem campanha
    tormenta20/         o módulo de Tormenta20 — Jogo do Ano (v8.0): motor e catálogos, copiados nos .gs…
      telas/            …e as telas: criação, ficha, a Mesa do Mestre
      regras.js         o motor: cálculo com parcelas, acúmulo, combate, manobras, magias, progressão
      mesa.js           a mesa: combate, ameaças independentes, encontros, XP, tesouro, perigos
      magias*.js, ameacas*.js, classes-*.js, itens-magicos*.js …  os catálogos do Livro Básico, com página
    ordem2/             Ordem Paranormal RPG II — Experimental (v9.0), à parte de ordem/: copiado no Ordem2.gs…
      telas/            …e as telas: criação (pronta, livre, guiada), ficha, a mesa do Mestre
      catalogo.js       perícias, perfis, habilidades, as 14 fichas prontas, tabelas, divergências e decisões
      regras.js         a ficha: dados-base, efeitos, recursos, presets e a criação guiada
      motor.js          o teste (4 dados/3 somados, pavor, crítico, RA/RB), dano, lesões e traumas
      mesa.js           a mesa: testes e pós-rolagem, investigação, combate em fases, a vista do jogador
      ameacas.js        ameaças nativas (Afogado, Aughisk, Crias, Ellén Trechend, inventário do Alpha) (v9.1)
      procedimentos.js  quadro, desafios, ferramentas, sobrecarga, ondas, perseguição, esconderijo (v9.1)
      evolucao.js       evolução experimental: modo livre e por marcos, registros e desfazer (v9.2)
      paranormal.js     módulo paranormal experimental: biblioteca, conjurar, elaborado, efeitos (v9.2)
      mesa.js           o Thriller: pilhas, testes, cenas, Encontro, ações do Assassino, vista das jogadoras
    historico.js        rolagem → histórico da campanha, num funil só
    temas-dados.js      catálogo dos temas de dados e regras puras (copiado no Codigo.gs)
    aparencia-rolagem.js o dado e o fundo de cada rolagem: captura, ícone e aplicação no cartão
    admin/              console administrativo: os comandos (copiados no Admin.gs) e a tela
    paginas/            as telas da plataforma e as seções de ficha que todo sistema usa

  backend/
    Dados.gs            núcleo: esquema das abas e acesso ao Sheets
    Codigo.gs           núcleo: sessão, permissões, personagens, compartilhamento, homebrew, perfil
    Campanhas.gs        núcleo: campanhas, sistema da campanha, rolagens, documentos, notas, combate
    Sistemas.gs         núcleo: o registro dos sistemas, a compatibilidade e as portas (v4.0)
    HomebrewPacotes.gs  Homebrew: os Pacotes e os códigos de compartilhamento
    HomebrewBiblioteca.gs  Homebrew: subpastas, favoritos e ações em conjunto (com cópias dos módulos do site)
    Ordem.gs            sistema Ordem Paranormal: recursos, condições, Hexatombe, Hacking, Perigos…
    Oblivio.gs          sistema Oblívio: a mesa da Testemunha e as operações entre fichas (cópia do motor)
    Vampiro.gs          sistema Vampiro: a crônica do Narrador e as operações entre fichas (cópia do motor)
    Goblins.gs          sistema Malditos Goblins: o Covil e as operações entre fichas e mesa (cópia do motor)
    Brutal.gs           sistema BRUTAL: a Mesa da Diretora, o Thriller e as rolagens no servidor (cópia do motor)
    Tormenta20.gs       sistema Tormenta20: a Mesa do Mestre e as operações entre fichas e ameaças (cópia do motor)
    Tormenta20Dados.gs  os catálogos de Tormenta20 (cópia de js/tormenta20/)
    Ordem2.gs           sistema Ordem Paranormal RPG II: a mesa, as operações com opId e as rolagens no servidor (cópia do motor)
    Universal.gs        sistema Universal: atributos e status livres no painel da mesa
    Feedback.gs         feedback entregue num canal do Discord (opcional)
    Admin.gs            console administrativo do site (opcional)
    appsscript.json     manifesto do projeto

  docs/
    DATABASE.md         abas, colunas e o porquê de cada uma
    API.md              todas as ações, entradas e saídas
    CHARACTER_SCHEMA.md o formato da ficha, campo a campo
    PERMISSIONS.md      quem alcança o quê, e onde isso é decidido
    CAMPAIGNS.md        campanhas, combate, histórico e criaturas
    PERFORMANCE.md      o que custa caro, o que foi feito e como medir
    ORDEM-REGRAS.md     matriz de regras de Ordem: fonte, página e lacunas
    INTERFACE.md        Legacy e Modern20: arquitetura, inventário de telas e como verificar
    OBLIVIO.md          Oblívio: matriz de cobertura, interpretações e lacunas do livro
    VAMPIRO.md          Vampiro V5: matriz de cobertura, interpretações e lacunas do livro
    GOBLINS.md          Malditos Goblins 3ª ed.: matriz de cobertura, interpretações e lacunas do livro
    BRUTAL.md           BRUTAL Corte Rápido: ficha × Thriller, cobertura, decisões da Diretora e lacunas
    TORMENTA20.md       Tormenta20 Jogo do Ano: ficha, efeitos, cobertura por capítulo e lacunas com página
    SISTEMAS.md         a plataforma e os sistemas: núcleo × módulos, registro, como entra um sistema
    FICHA-ORDEM.md      a composição da ficha de Ordem e o inventário de campos (antes → depois)
```

---

## Como rodar localmente

Não há build. Sirva a pasta por HTTP — **debaixo de um subdiretório**, para um
caminho absoluto esquecido quebrar aqui e não na publicação:

```bash
python -m http.server 8099 --directory ..
```

E abra `http://localhost:8099/rama/`.

`file://` também abre, mas o `localStorage` fica instável — prefira HTTP.

### Abrir testes (Windows, um clique)

Duplo clique em **`Abrir testes.cmd`**, na raiz. Ele sobe o servidor de testes
(o backend de verdade dentro do simulador do Apps Script, `testes/servidor-local.js`)
e abre o navegador em `http://localhost:8124/__testes`, onde se escolhe a conta
fictícia: **dona**, **editora**, **leitora** ou **mestre** (senha de todas no
formulário comum: `senha-de-teste`). Precisa do [Deno](https://deno.com)
(`winget install DenoLand.Deno`); sem ele, a janela diz como instalar.

- **Os dados continuam**: fichas, campanhas, aliados, inventários e
  compartilhamentos ficam em `testes/dados-locais/` (fora do Git) e voltam
  iguais ao abrir de novo. Cada gravação é atômica e guarda o estado anterior;
  arquivo ilegível nunca é apagado — o servidor explica e pergunta como seguir.
- **Encerrar**: feche a janela do servidor (ou Ctrl+C nela).
- **Já está aberto?** Abrir de novo só abre o navegador. Porta 8124 ocupada
  por outro programa: a janela diz qual e como continuar.
- **Restaurar**: `Restaurar dados de teste.cmd` (pede para digitar SIM) ou o
  botão em `/__testes` (pede confirmação) voltam ao conjunto fictício inicial;
  o estado de antes fica em `testes/dados-locais/estado.antes-de-restaurar.json`.
- **Mudou o site?** Atualize a página. **Mudou um `.gs`?** Feche e abra o
  servidor — os dados continuam.

Sem `--dados`, o mesmo servidor é o de medição, com tudo só na memória (ver
Testes). O acesso ao backend real continua pelo HTTP acima.

### Testes

Há conjuntos de testes no terminal e páginas específicas no navegador.

**Manter o lugar ao redesenhar** — abra `testes/lugar.html`. Marca opções em listas que
rolam e confere a posição, o foco e os recolhíveis.

**Fechamento de janelas** — abra `testes/janelas.html`. Confere a confirmação de
clique fora, a preservação dos campos ao voltar, janelas sobrepostas, foco,
rolagem e o fechamento por uma ação que termina enquanto a pergunta está aberta.
Os testes usam a interface real, sem acessar o backend.

**Skeleton Loading** — abra `testes/esqueleto.html`. Confere que o Legacy
recebe exatamente o carregamento de antes, o esqueleto acessível do Modern20,
a troca de estilo no meio do carregamento, a concorrência entre regiões e a
transição de chegada; embaixo, uma galeria das formas. Para ver nas telas
reais com rede lenta, o servidor de teste tem `/__atraso?ms=…`.

**Modelo e motor de dados** — 2299 verificações. No navegador, abra `testes/`;
no terminal:

```bash
deno run --allow-read testes/executar.js
```

**A plataforma e os sistemas (v4.0)** — o registro do site
(`testes/executar-pastas.js`, com as capacidades de cada sistema e as regras de
compatibilidade) e o do servidor (`testes/sistemas-backend.js`, dentro de
`executar-backend.js`): os dois registros dizem o mesmo, campanha nova sem
sistema é recusada, a campanha antiga segue a regra explícita, trocar o sistema
suspende as ferramentas do anterior sem apagar nada e devolve tudo na volta, a
ficha de outro sistema não é convertida nem desvinculada, o cartão da mesa é do
sistema da ficha (um desconhecido nunca vira Universal) e um arquivo de sistema
ausente não derruba o núcleo.

**Criaturas** — 88 verificações: o catálogo contra o inventário dos livros (ids
únicos, campos obrigatórios, expressões válidas, contagem por livro e natureza),
testes com expressão própria, dano composto e crítico, criatura antiga intacta,
ida e volta da ficha de Ordem, ocorrências independentes, Enigma e fases, filtros,
modelo oficial imutável, as imagens de cada criatura e a exportação/importação:

```bash
deno run --allow-read testes/executar-criaturas.js
```

**Fichas importadas do CRIS** — o importador não existe mais; as fichas que ele
criou, sim. Onze fichas fictícias já convertidas (`testes/fixtures/importadas`)
são abertas, editadas, salvas, exportadas e reimportadas, e têm de dar os mesmos
atributos, máximos, perícias, itens, rituais, poderes, ajustes, procedência e
etapas de quando foram importadas. Também: evoluir acima do marco, refazer,
trocar e desfazer etapas, e aquisições extras. A gravação no servidor e a ação
`ler_ficha_cris`, que não existe mais, estão em `testes/importadas-backend.js`,
dentro de `executar-backend.js`:

```bash
deno run --allow-read testes/executar-fichas-importadas.js
```

Cobrem expressões de dado válidas e inválidas, dado principal, perícia, dano,
crítico, a ficha padrão, peso do inventário, habilidades e a árvore recursiva,
rituais, versões de ritual com dano, rótulos compartilhados, categorias,
migração de ficha antiga, importação e versionamento. E a camada de Ordem
Paranormal: catálogo, fórmulas conferidas contra exemplos dos livros,
recálculo que não acumula bônus nem restaura recurso gasto, regras opcionais e
a separação entre nível e NEX; o motor de progressão — cada tipo de pendência,
requisitos e repetição, concessão automática sem duplicação, revisão com
dependências, afinidade (inclusive adiada e Homebrew), patente com limites
manuais, carga por quantidade e o ajuste temporário de capacidade. E o Possuído,
que não escolhe poder de ocultista: as vagas só aceitam Transcender, a escolha
antiga não é apagada e a regra opcional NEX & Experiência devolve a vaga.

E o catálogo de itens: as 244 entradas conferidas contra as tabelas dos livros
(categoria, espaços, dano, crítico, alcance, tipo de dano), busca e filtros, a
cópia de cada tipo de item para a ficha com os campos mecânicos preenchidos,
snapshot independente com catálogo congelado, ataque e dano de arma (ágil,
atributo no dano, penalidade de dados, margem dobrada por Predadora, tabela de
1d6), proteção e escudo na Defesa, penalidade da proteção pesada, modificações e
maldições (acréscimo de categoria, não acumulação, incompatibilidade, oposição de
elementos, remoção que devolve o valor-base) e a ficha atravessando salvar,
exportar e importar com tudo isso.

E o aprendizado de rituais (v2.17): os três rituais iniciais do ocultista e o
ritual de cada avanço de NEX, com o círculo conferido na ETAPA que concedeu — uma
concessão de NEX 20% continua só de 1º círculo num personagem de NEX 99%; Saber
Ampliado e o grimório de Graduado, cada um com a quantidade e o círculo que o
livro dá (o grimório com "rituais iguais ao Intelecto", contado no Intelecto
daquela etapa); escolher pela metade e voltar depois; um ritual ocupando uma
concessão só; recalcular, salvar, reabrir, exportar e importar sem conceder de
novo nem duplicar ritual nenhum; trocar trilha, classe ou NEX guardando a escolha
em vez de apagar o ritual; o limite por Intelecto contando só Aprender Ritual; as
duas variantes de SAH p.113; nível e NEX separados mandando cada um no que é seu;
associar um ritual antigo sem criar outra cópia; os rituais que uma trilha concede
pelo nome, conferidos um a um contra o catálogo; e a exceção da mesa, que entra
marcada e com o motivo escrito.

E o aprendizado revisto na v2.18: o contexto de cada aquisição (de onde veio, a
regra, o limite, por que um ritual está ocupado); a gravação como operação única,
que aplica numa cópia, confere e só então troca — nada pela metade, nada em
dobro ao repetir, nenhuma cópia sem aquisição; Transcender → Aprender Ritual em
combatente, especialista e ocultista, com o círculo pelo NEX de exposição da
etapa, o limite por Intelecto, o ritual de outra aquisição recusado, o ritual da
ficha usado sem cópia, o elemento do poder vindo do ritual e o caminho
Versatilidade → Transcender → Aprender Ritual sobrevivendo a salvar e reabrir; a
troca que o poder permite (as duas pontas, a regra de quem sai, o grimório de
fora); o estudo em campo que precisa de confirmação e guarda o degrau; a
concessão da mesa que não resolve pendência; Homebrew e ritual escrito à mão;
fichas antigas e arquivos (a troca pela metade da v2.17, registros exportados e
importados, lista embaralhada sem palpite); e ligar e desligar regras sem apagar
nada. Cada garantia nova foi conferida também por mutação: 26 alterações
propositais no código, todas pegas pelos testes.

E as condições e a organização da v2.19: morrendo e enlouquecendo pela regra de
OPRPG p.88 — três inícios de turno na mesma cena, não consecutivos; curar 1 PV que
encerra a inconsciência e não o morrendo; encerrar que não apaga a contagem e o
retorno que a continua; "+1" com a condição inativa ou no limite recusado; "−1"
que descarta o turno do combate; cena nova que zera a conta e mantém a condição —;
Jogando sem Sanidade com os PD de cada classe, o que soma PE somando PD, gastar
PD sem condição nenhuma, dano mental maior que os PD (enlouquecendo) e abaixo da
metade (perturbado), e PE e SAN guardados sem conversão ao ligar e desligar a
regra; contadores da mesa desligados por padrão, sem prazo inventado, ativados só
por gasto ou dano com origem; os rituais por círculo e por elemento, separados e
juntos, nas duas prioridades, com Homebrew, dados ausentes e um ritual com dois
elementos aparecendo uma vez só; as perícias pelo total, com negativos e empates;
a ordem personalizada que sobrevive à troca de modo; mover com filtro sem
embaralhar os ocultos; pastas sem ciclo e sem passar da profundidade; notas
mudando de pasta sem duplicar na conciliação; reordenar aqui sem atropelar o PV
ou a nota editados lá; e exportar e importar levando condições e o lugar das
habilidades das regras.

E o catálogo de rituais: os 98 rituais conferidos contra os dois livros (elemento,
círculo, execução, alcance, alvo/área/efeito, duração, resistência, página e o
custo de cada versão), busca e filtros combinados, a cópia que vira ritual de ficha
com campos e versões preenchidos, custo adicional que nunca vira custo total duas
vezes, cura que não é tratada como dano, ritual sem dado que não ganha expressão
nenhuma, avisos da ficha (círculo, limite de PE, afinidade, Sanidade do Medo) que
avisam sem bloquear, adicionar que não resolve pendência de progressão, a migração
do texto de "Efeito" para "Descrição" numa ficha antiga e a ficha atravessando
salvar, exportar e importar.

**Permissões, concorrência e armazenamento do backend** — 1467 verificações, que
rodam também com o serviço avançado do Sheets simulado (as leituras em lote da
v2.46 têm de dar o mesmo resultado que o caminho padrão):

```bash
deno run --allow-read testes/executar-backend.js
```

```bash
deno run --allow-read testes/executar-backend.js --servico-avancado
```

Carregam os três arquivos do Apps Script num simulador da plataforma
(`testes/apps-script-simulado.js`) e entram por `doPost`, como uma requisição de
verdade. É onde se confirma que um usuário não alcança o que não é dele —
inclusive mandando o pedido direto, sem passar pela interface. Cobrem também
revisão conflitante, gravação repetida, cache ausente, revogação de sessão,
contenção da trava e planilha com as colunas fora de ordem — e, da campanha, a
capa, o que cada jogador recebe nos cartões e no combate (com e sem "Esconder
status dos jogadores"), o resumo de recursos, as marcas da atualização automática,
as operações em lote do combate (repetição pelo `opId`, conflito, lote atômico) e
as regras de turno e rodada, rodadas também contra a cópia do navegador em 400
combates sorteados. E a listagem das bibliotecas da ficha: só o que a conta
alcança, sem o privado de outra conta, sem habilidade nem criatura entre os itens
— inclusive a habilidade antiga gravada com a coluna `item` — e o tipo `ritual`
com o mesmo tratamento.

E a ficha em blocos (v2.15), com um simulador que faz o que o Google faz — célula
acima de 50 000 caracteres recusada, texto que vira fórmula ou número, meio emoji
que vira "�", grade de linhas que estoura: fichas de 44 mil a 1 milhão de
caracteres salvas, reabertas e comparadas caractere por caractere; os limites
exatos entre blocos, com emoji partido na borda; acentos, aspas, barras, quebras
de linha, `=SOMA()`, blocos só de dígitos; ficha antiga lida e migrada na gravação,
setup que não converte nada e roda duas vezes; doze gravações que não acumulam;
falha ao gravar os blocos, na conferência, na publicação e no envio final (flush)
deixando a versão anterior inteira; resposta perdida que não aplica duas vezes
(salvar, criar, duplicar, ajustar); bloco ausente, duplicado, corrompido ou sem
marcador virando erro — nunca ficha vazia —, com diagnóstico e restauração da
geração anterior; leitura concorrente com uma gravação que desloca as linhas;
ajuste rápido do mestre, vínculo, cartões, combate, duplicação, importação,
exportação e exclusão numa ficha grande; limpeza de órfãos; o cache de cabeçalhos
que não passa de uma versão para outra; e outra conta sem alcançar nada disso.

E o que a v2.16 mudou para ser mais barato, cada garantia com o seu caso: o painel
da mesa que não remonta ficha nenhuma nem lê um bloco (conferido pelo contador do
próprio backend) e devolve o cartão idêntico ao que a ficha daria; a projeção
recusada quando é de outra gravação, de outra versão do formato ou grande demais;
toda gravação que mexe no painel mantendo-a em dia — salvar, ajuste rápido, resumo
de recursos, entrar e sair da mesa, duplicar, restaurar; listar que nunca grava
para consertá-la; o localizador de blocos que não deixa uma pista velha gravar por
cima dos blocos de outra ficha; a gravação que não desloca os blocos de ninguém,
nem quando a ficha encolhe; o histórico por cursor sem repetir nem pular, com
rolagem nova no topo, com id fora da ordem das linhas, com as linhas deslocadas
por uma limpeza de outra campanha e com o id do cursor apagado; as imagens em lote
com a regra de quem pode ver; o diretório de contas que não guarda segredo e
esquece o nome trocado na hora; e o diagnóstico que fica de fora da resposta quando
está desligado.

E a contagem de turnos da v2.19, pelo `doPost` do combate: o início do turno do
personagem contado uma vez, e o de outro participante nunca; turnos não
consecutivos na mesma cena; o lote repetido, a outra aba do mestre com revisão
velha e a jogadora tentando passar o turno sem contar nada; voltar turno tirando
só o início desfeito, sem desfazer o que a jogadora fez depois e sem contar de
novo quem recebe a vez; o turno descartado à mão que não volta; o limite; a
integração desligada; a ficha antiga sem condições, a ficha fora da campanha e a
ficha ilegível (o turno anda e o mestre é avisado); encerrar o combate sem zerar a
cena, e outro combate na mesma cena continuando a conta; as condições alheias
seguindo "Esconder status dos jogadores" nos cartões e no combate, sem eventos; e
o PD no resumo, no painel e no ajuste rápido. As regras de contagem do servidor e
as do navegador rodam os mesmos 300 casos sorteados e dão o mesmo resultado.

**Feedback** — 89 verificações, sem navegador e sem rede: validação, o pedido
que vai ao servidor, a página de origem (sem id nem nome de personagem), um
envio por vez com o mesmo id de operação ao repetir, as mensagens de erro, os
limites iguais aos de `backend/Feedback.gs` e a costura com o menu, as páginas e
as folhas de estilo. O lado do servidor (Discord simulado: payload, menções,
tamanhos, respostas 200/204/429/4xx/5xx, rede, freio, repetição) está em
`testes/feedback-backend.js`, dentro de `executar-backend.js`:

```bash
deno run --allow-read testes/executar-feedback.js
```

**Console administrativo** — os comandos e a tela, sem navegador (o servidor está em
`testes/admin-backend.js`, dentro de `executar-backend.js`); e a exclusão de uma conta, com
três contas e algo de cada uma em toda aba: o que sai, o que fica, a execução encerrada em
cada gravação e em cada leitura, pedidos que já estavam no caminho, quem lê enquanto ela
sai e o que muda entre a pergunta e a confirmação. Uma aba nova sem destino declarado faz a suíte falhar. Aceita `--servico-avancado`:

```bash
deno run --allow-read testes/executar-admin.js
deno run --allow-read testes/executar-conta-exclusao.js
```

**Textos e leituras simultâneas** — o que a planilha faria com cada texto, e de quem é a linha que
se leu. A primeira grava nomes como “=Luz do Farol”, “0042” e “+2 de Defesa” em cada campo de texto,
regrava, copia, importa, procura e encerra a operação no meio, com um simulador que converte o que não
for protegido; troca textos de todo tipo na mesma célula; e confere os dados de antes, o diagnóstico, o
conserto e o próprio `testarPlanilha()`. A segunda põe outra conta excluindo, trocando ou retirando
acesso em cada ponto em que uma leitura vai à planilha. As duas aceitam `--servico-avancado`. O que só o
Google responde está em `testarPlanilha()` ([`docs/DATABASE.md`](docs/DATABASE.md), “Conferir no Google
de verdade”):

```bash
deno run --allow-read testes/executar-textos-planilha.js
deno run --allow-read testes/executar-leituras-simultaneas.js
```

**Campanhas: excluir, gravar ao mesmo tempo e tentar de novo** — cinco conjuntos, com as telas e o
servidor de verdade no simulador. Na ordem: uma campanha que passou por todos os sistemas é excluída,
com a execução encerrada em cada gravação e a recuperação também, e as sobras das versões anteriores são
contadas e recolhidas; cada gravação é atravessada por quem exclui, tira o acesso ou decide outra coisa, e
as ações que mexem em várias fichas são encerradas entre elas; os avisos e as janelas da página, com o
pedido que não chegou ou a resposta perdida; as mesas dos sistemas, do mesmo jeito; e as rolagens, os
ajustes rápidos e o combate. Todas aceitam `--servico-avancado`, e `--backend=<pasta> --site=<pasta>` para
rodar contra outra cópia do código:

```bash
deno run --allow-read testes/executar-campanha-exclusao.js
deno run --allow-read testes/executar-campanha-simultaneas.js
deno run --allow-read testes/executar-campanha-avisos.js
deno run --allow-read testes/executar-campanha-mesas.js
deno run --allow-read testes/executar-campanha-filas.js
deno run --allow-read testes/executar-avisos-pilha.js
```

**Oblívio** — 494 verificações do motor, sem navegador e sem rede: catálogo e
páginas, criação (pontos, especializações, distribuição do corpo, equipamento),
Mutáveis, Estresse (transbordo, Ferida, Durável), Coragem (os cinco usos, saldo,
Coragem Cega, perda e Pavor), Mazelas e os meios de remoção, Fora de Ação e
Fardos, inventário, modificações e fabricação, testes e disputa, ataque com
resolução pendente, Proteção completa e restante, dano, as Ameaças e seus
comportamentos, a mesa (cenas, turnos, fileiras, Farol e Escuridão), o Buraco e
todas as habilidades e ações. O lado do servidor (cópia fiel do motor no `.gs`,
permissões, vista dos jogadores, operações entre fichas, repetição) está em
`testes/oblivio-backend.js`, dentro de `executar-backend.js`. Mudou algo em
`js/oblivio/`? Gere de novo a cópia do servidor antes de testar:

```bash
deno run --allow-read --allow-write testes/gerar-oblivio-gs.js
```

```bash
deno run --allow-read testes/executar-oblivio.js
```

**Página Criaturas e pedido de acesso** — 30 verificações: os geradores por
sistema (rolador fixo), o menu, o que cada página carrega e as regras do portão.
O servidor do pedido está em `testes/acesso-backend.js` (dentro de
`executar-backend.js`), com o Discord simulado.

```bash
deno run --allow-read testes/executar-criaturas-pagina.js
```

**Catálogo** — 63 verificações: as categorias de cada sistema (só as com
conteúdo), entradas com nome, busca, referência e consulta que abre, os filtros
de Ordem, os itens novos de Vampiro V5 (p. 378–381) sem duplicar armas,
Projetos e Jogo Ponderado, BRUTAL (Arquétipos, Estilos, Vantagens com as
lacunas, Ações e Assassinos), Tormenta20 (raças, classes, magias com filtros,
ameaças com ND fracionário e "Copiar para o Homebrew", perigos, condições), e
que a página é só consulta. Os links antigos de
`criaturas/` estão em `executar-criaturas-pagina.js`.

```bash
deno run --allow-read testes/executar-catalogo.js
```

**Arquivos Secretos 7** — 152 verificações: fonte e suplemento, origens,
Resguardar Espírito, Vampirismo, os cinco itens, as trilhas Monstruoso (marcos,
elemento, procedimento do dia, sacrifícios, braços, Tatuagem, reação, 4º
círculo), dia, cena e rodada sem repetir ao recarregar, infecção, regras debaixo
d'água, as ameaças e a persistência (exportar e importar; o schema é o 31 desde a Evolução por Patentes).

```bash
deno run --allow-read testes/executar-as7.js
```

**Arquivos Secretos 9** — 114 verificações: fonte e suplemento ligado e
desligado, as duas escolhas de Treinado pela Hell Hunters (PV ou PE), Full
Metal Jacket, Analisar Perigo, os requisitos dos quatro poderes, o ciclo dos
dados de Tática de Abordagem, Municiador Ambulante na carga, Incursor (CQB,
reféns, alvo-prioritário), Piloto de Drone (marcos, modificações sem
categoria, segundo drone), os drones (passivo × duas mãos, categoria até IV),
os itens, as regalias, Jason Bloom como combatente e como aliado, o gerador e a
persistência (schema 31, exportar e importar).

```bash
deno run --allow-read testes/executar-as9.js
```

**Símbolos dos rituais** — 23 verificações: toda pasta de ritual oficial com um
PNG 100 × 100 de verdade, o caminho pelo prefixo do id, o vínculo pela ficha
(`origemCatalogoId`), pelas cópias da Homebrew (`simboloCatalogoId`) e o
provisório compartilhado. Os provisórios que faltarem saem de
`testes/gerar-simbolos-rituais.js` (ver `assets/rituais/LEIA-ME.md`).

```bash
deno run --allow-read testes/executar-simbolos-rituais.js
```

**Suplementos** — 47 verificações: cadastro e capas, seleção ausente × vazia,
ficha ∩ campanha, catálogos de Ordem (rituais, itens, biblioteca, usos de
perícia), progressão, regra opcional ≠ suplemento, persistência e o que já
está em uso. O servidor está em `testes/sistemas-backend.js`.

```bash
deno run --allow-read testes/executar-suplementos.js
```

**Ficha de Ordem no navegador** — 68 verificações com o Chrome instalado (sem
interface, pelo DevTools Protocol) contra o servidor local: o bloco de cima sem
controles, a tira em grupos, a Geral (pentagrama, recursos, defesa, ataques,
perícias), o ajuste manual sem redesenho, a condição crítica no topo, os atalhos
do resumo, os ajustes na aba Regras, o modo edição, a patente desligada, Mundano,
Sobrevivente, a Evolução por Patentes (promoção, PP sem rebaixar, desligar) e
o celular a 390 px. Dados sintéticos; rode com o servidor
recém-iniciado (o teste muda a ficha). `RAMA_CHROME` indica outro Chrome.

```bash
deno run --allow-read --allow-net --allow-env testes/servidor-local.js
```

```bash
deno run --allow-run --allow-net --allow-read --allow-write --allow-env testes/ficha-ordem-interface.js
```

**Malditos Goblins** — 253 verificações do motor e da mesa, sem navegador e
sem rede, com os dados combinados: hits, dificuldade, explosões em cadeia
(automáticas e uma a uma), explosão de goblin e Voz Goblin, parada de 0 dados,
sorteios e quantidades, pescaria, criação e camadas sem duplicar, ferimentos
iguais × maiores que a Vitalidade, redução temporária, ataque, munição, recarga,
arremesso, esquiva, bloqueio e durabilidade, Sorte, Resistência e Imunidade,
magias, técnicas e usos do dia, efeitos que expiram por marco, ações demoradas,
progressão básica e épica, itens mágicos, as cinco adaptações e o Covil
(sorteios únicos, combate, a masmorra do exemplo do livro, negociação, Bando
Rival). O lado do servidor está em `testes/goblins-backend.js`. Mudou algo em
`js/goblins/`? Gere de novo a cópia do servidor:

```bash
deno run --allow-read --allow-write testes/gerar-goblins-gs.js
```

```bash
deno run --allow-read testes/executar-goblins.js
```

**BRUTAL — Corte Rápido** — 122 verificações do motor, sem navegador e sem
rede, com os dados combinados: catálogo e lacunas, ficha × Thriller (a mesma
ficha em dois Thrillers), testes em Livre e Suspense (sacrificar), Teste
Complexo com 1, 2 e 3 sucessos, Susto (descartar, Intentos, Benefício da
Dúvida), o Encontro (condição, meta da Fuga, Iniciativa, vez, as seis Ações,
Carência, Arriscar Tudo, fim e recargas), FERIR, Sequelas, MUTILAR, SEGURAR,
INCAPACITAR, Possuir, Restringir, Devorar, Vantagens (inclusive uma da mesa que
reduz a próxima Ferida), Apegos, PT, permissões e a vista das jogadoras. O lado
do servidor está em `testes/brutal-backend.js` (uma Diretora e duas jogadoras,
repetição de `opId`, `rev`, isolamento). Mudou algo em `js/brutal/`? Gere de
novo a cópia do servidor:

```bash
deno run --allow-read --allow-write testes/gerar-brutal-gs.js
```

```bash
deno run --allow-read testes/executar-brutal.js
```

**Tormenta20 — Jogo do Ano** — 114 verificações do motor, sem navegador e sem
rede, com os dados fixados: compra e rolagem de atributos, evolução com e sem
multiclasse, Constituição que recalcula PV preservando o dano, armadura e
sobrecarga nas perícias certas, Bola de Fogo com aprimoramento e o limite de PM,
sustentada (início do turno, uma por vez, sem PM termina), metamagia,
engenhoca, crítico com dado extra, munição, manobras com desempate,
sangramento e estabilização, encontro com ND fracionário, descanso, tesouro e
XP sem duplicar, Ofício por especialização e salvar, reabrir, exportar e
importar. O servidor (permissões, operações uma vez por `opId`, manobras,
recompensas) está em `testes/tormenta20-backend.js`, dentro de
`executar-backend.js`.

```bash
deno run --allow-read testes/executar-tormenta20.js
```

**Vampiro: A Máscara** — 257 verificações do motor, sem navegador e sem rede,
com os dados combinados (uma fila de faces: o motor nunca sorteia sozinho):
criação nas 12 etapas e as restrições, camadas sem duplicar, dados de Fome,
críticos e falhas bestiais, Força de Vontade, Checagens, dano e cura, frenesi,
Compulsões, Humanidade, Máculas, Remorso, Pilares, Torpor, estaca, sol, fogo,
Ressonância, alimentação, Laços, Diablerie, XP nível a nível, Fichas de
Conhecimento, poderes, rituais, alquimia, a crônica e a vista dos jogadores. O
lado do servidor está em `testes/vampiro-backend.js`, dentro de
`executar-backend.js`. Mudou algo em `js/vampiro/`? Gere de novo a cópia do
servidor antes de testar:

```bash
deno run --allow-read --allow-write testes/gerar-vampiro-gs.js
```

```bash
deno run --allow-read testes/executar-vampiro.js
```

**Transporte do frontend e carga das páginas** — 228 verificações:

```bash
deno run --allow-read testes/executar-frontend.js
```

O site e o Apps Script são publicados separadamente e podem estar em versões
diferentes. Estes testes trancam as duas regras que valem nesse intervalo: o
lote é otimização e não requisito, e o portão de login só aparece quando o
problema é mesmo a sessão.

Também leem a lista de scripts do HTML de cada página que calcula ficha de
Ordem e conferem que o motor está inteiro (`js/ordem/poderes.js` antes de
`progressao.js` e `regras.js`) — e que o cartão da campanha calcula os mesmos
números que a ficha. Sem os poderes, o cálculo volta ao valor base em silêncio.

E, com relógio e servidor falsos: o anúncio de toda operação (barra de atividade,
segundo plano), a fila do combate (espera de ~5 s, um lote no ar por vez, edição
durante o envio, repetição com o mesmo `opId` depois de prazo, conflito
independente reaplicado, conflito no mesmo campo decidido pela pessoa, resposta
velha que não apaga valor novo) e a sincronização (ritmo, pausa com a página
escondida, espera crescente, perda de acesso). E o catálogo de itens carregado sob
demanda: um script só, falha que rejeita e não fica guardada, nova tentativa que
carrega, e nenhuma página levando o catálogo junto.

E as imagens sob demanda (v2.16): três cartões que pedem numa viagem só, o que já
chegou não sendo pedido de novo nem depois de trocar de página, versão nova sendo
buscada, personagem sem foto que não vira pedido repetido, falha que não fica
guardada e trinta cartões virando duas viagens em vez de trinta. E a medição da
viagem: o tempo do servidor separado do tempo de rede, e a viagem continuando
medida quando o servidor não manda números.

**Tema claro e escuro e temas personalizáveis** — 187 verificações:

```bash
deno run --allow-read testes/executar-tema.js
```

Preferência → tema efetivo (com e sem `prefers-color-scheme`), o aparelho trocando
de tema com o site aberto, o cache por conta, a troca de conta sem herdar o tema,
a sessão trazendo o tema salvo em outro aparelho, a falha de rede sem falso
"salvo", alternâncias rápidas (um pedido por vez, só o último valor, resposta
velha sem passar por cima) e outra aba da mesma conta. O lado do servidor —
remendo sem apagar as outras preferências, valores recusados, conta tirada da
sessão — está na suíte do backend (`testes/tema-backend.js`).

**Editor de imagem** — 40 verificações da geometria no Deno e 48 no navegador:

```bash
deno run --allow-read testes/executar-editor-imagem.js
```

No terminal: destinos, enquadramento inicial de imagens quadradas, verticais e
horizontais, zoom e deslocamento que nunca deixam espaço vazio nem deformam a
proporção (1.000 sequências aleatórias) e o tamanho salvo sem ampliação. No
navegador, abra `testes/editor-imagem.html`: rosto fora do centro, prévia igual ao
arquivo salvo, arraste, pinça, teclado, redefinir, cancelar e Esc dentro de outro
formulário, confirmação dupla, transparência sem fundo preto, foto de celular com
orientação EXIF, GIF original preservado e conversão estática explícita, GIF
grande, documento inteiro e recorte livre, capa 1500 × 500, limite de saída,
falha de envio, arquivo inválido e abrir/fechar sem acumular janelas. Desde a
v9.20.0, também o recorte que mantém a animação do GIF.

**Recorte de GIF animado** — `deno run --allow-read testes/executar-gif.js`:
LZW de ida e volta, leitura (paletas, entrelaçamento, transparência, descartes,
tempos e repetição) e o recorte (animação, cores, transparente, quadros iguais
juntados e só o que muda nos quadros seguintes).

**Pastas e sistemas em Personagens** — 96 verificações:

```bash
deno run --allow-read testes/executar-pastas.js
```

O registro de sistemas (`js/sistemas.js`: conhecidos, ficha antiga sem
`tipoFicha` tratada como universal, identificador desconhecido preservado) e a
conta da listagem (`js/personagens-organizacao.js`): Todos, Sem pasta e uma pasta;
busca e sistema dentro da seleção; agrupar por sistema; os estados vazios; e nada
mudando de pasta por filtrar ou agrupar. O lado do servidor — criar (sem duplicar
na repetição), renomear sem quebrar vínculos, mover e retirar, excluir pasta sem
excluir personagem, duplicar na mesma pasta, salvar a ficha sem trazer a pasta
antiga de volta, conta contra conta (inclusive mestre de mesa), fichas anteriores
ao índice e a listagem sem abrir fichas — está em `testes/pastas-backend.js`.

A ordem manual e a tela inicial do celular — a conta da ordem, o que é toque, toque
longo, arraste ou rolagem, e a fila de gravação contra respostas perdidas e
velhas — estão em `testes/executar-ordem-manual.js`; o servidor, em
`testes/ordem-manual-backend.js` (dentro de `executar-backend.js`). A organização
inteira ou por terminar — a execução encerrada em cada gravação, a recuperação por
outro aparelho e duas telas mexendo ao mesmo tempo — está em
`testes/executar-organizacao-integridade.js` (também com `--servico-avancado`).

**A biblioteca de Homebrew** — onze conjuntos, 1.180 verificações:

```bash
deno run --allow-read testes/executar-biblioteca-arvore.js
deno run --allow-read testes/executar-biblioteca-organizador.js
deno run --allow-read testes/executar-biblioteca-acervo.js
deno run --allow-read testes/executar-biblioteca-pagina.js
deno run --allow-read testes/executar-biblioteca-servidor.js
deno run --allow-read testes/executar-biblioteca-integridade.js
deno run --allow-read testes/executar-biblioteca-decisoes.js
deno run --allow-read testes/executar-biblioteca-janelas.js
deno run --allow-read testes/executar-biblioteca-repeticoes.js
deno run --allow-read testes/executar-biblioteca-avisos.js
deno run --allow-read testes/executar-pacotes-integridade.js
```

Na ordem: a conta da árvore e a versão leve de cada tipo; a fila dos gestos, com duas
telas e respostas perdidas; o ciclo de um favorito; onde uma criação nova entra; as
ações do servidor chamadas direto (permissões, concorrência, instalação, custo); a
execução encerrada em cada gravação; os pedidos antigos e as confirmações que ficaram
para trás (o que foi excluído, conferido, renomeado, editado ou importado); o mesmo
pelas janelas, com outra tela mexendo no meio e respostas fora de ordem; a visibilidade
de uma criação nova, a imagem retirada e “Tentar de novo” na ficha, pelo caminho que o
site de agora e o da v10.0 usam; os avisos de verdade, com os botões antigos acionados
depois de a gravação ter andado; e os pacotes, com a execução encerrada em cada gravação
de criar, alterar, importar e excluir, conferindo as linhas de cada aba. As sete últimas
aceitam `--servico-avancado`.

E a gravação da ficha em blocos do lado do navegador: a resposta que se perde faz
o salvador repetir o MESMO pedido (mesma ficha, revisão e id de operação), a edição
feita no meio-tempo sobe no pedido seguinte, "Salvo" só depois da confirmação, erro
que repetir não resolve (ficha acima do limite, ficha ilegível) para de insistir
sem perder nada, e a fila do mestre repete o ajuste que falhou antes do clique
seguinte — sem descartá-lo. E as mensagens: nenhuma manda apagar habilidades,
rituais ou anotações.

**As janelas "Da biblioteca" no navegador** — 171 verificações (173 em largura de
celular). Sirva a pasta por HTTP e abra `testes/biblioteca.html`: as janelas de
verdade abrem com uma ficha de teste e o roteiro confere, nas duas bibliotecas, as
origens, busca e filtros, detalhes sob demanda, inclusão de cada tipo (com
quantidade, escolha e sem duplicar por clique duplo), aplicação de modificação pelo
menu do item, versões de ritual com custo adicional e total, adicionar que não
gasta PE nem rola dado, os estados de erro e de biblioteca vazia, o teclado (setas
nas abas, Esc, foco de volta) e o layout na largura da janela — abra num tamanho de
celular para conferir a versão estreita. A Homebrew é simulada nessa página; as
permissões dela são testadas no backend.

E, desde a v2.18, a biblioteca de rituais presa a uma aquisição: a janela de pé
**sem** `css/ficha.css` (como na criação guiada), sem rolagem dentro de rolagem; a
escolha provisória de uma concessão (a conta no rodapé, o estado de cada ritual
com o motivo, detalhes que não selecionam, clique duplo que não alterna duas
vezes, cancelar que descarta, o resumo antes de gravar, confirmar que grava uma
vez só); e Transcender → Aprender Ritual de ponta a ponta — a biblioteca no
contexto do poder, a cópia pendente que só entra ao confirmar, o elemento vindo
do ritual, cancelar sem deixar ritual nem poder, e confirmar sem duplicar.

**Arrastar e soltar no navegador** — 126 verificações (131 em largura de celular,
com toque). Sirva a pasta por HTTP e abra `testes/arrastar.html`: as cinco abas de
verdade — habilidades, rituais, inventário, perícias e anotações — abrem com uma
ficha de Ordem de teste, e o roteiro arrasta com eventos de ponteiro de mouse e de
toque e move pelo teclado. Confere a prévia sem gravação no meio, a gravação uma
vez ao soltar, o destino recusado com o motivo (pasta dentro de si mesma ou de uma
subpasta, ritual trocando de lugar ou de grupo, pasta entre as notas), Esc e o
cancelamento do sistema, a rolagem perto das bordas, o clique depois do arraste
que não abre nada, o limiar que separa toque de arraste, o filtro do inventário
sem mexer nos ocultos, a habilidade das regras numa pasta sem virar Homebrew, os
critérios dos rituais, as perícias pelo total com o foco preservado ao editar, as
notas organizadas fora do modo edição, gravar e reabrir a ficha com a mesma ordem,
a conciliação com o outro aparelho e a ficha universal, que ganha o gesto sem
ganhar regra de Ordem. Com `?parar=1` a página abre sem rodar, para
investigar à mão.

Cada garantia nova da v2.19 foi conferida também por mutação: 55 alterações
propositais nas três suítes do terminal e 6 no gesto de arrastar, pela página do
navegador. Todas as do terminal foram pegas; das do gesto, cinco — a sexta é
equivalente: tirar a guarda de clique da alça não muda nada, porque a alça é um
botão, e um botão dentro do resumo de um cartão não o abre.

**Coordenação entre abas** — 19 verificações (respostas divididas entre abas da
mesma conta, nunca entre contas; aba que fecha ou falha no meio; troca de sessão;
gravação nenhuma coordenada):

```bash
deno run --allow-read testes/executar-coordenacao.js
```

**Custo das operações** — não é teste, é medição:

```bash
deno run --allow-read testes/medir.js
```

```bash
deno run --allow-read testes/medir-salvamento.js
```

`testes/servidor-local.js` serve o site com o backend simulado e contas sintéticas,
para medir a interface no navegador (`testes/medir-interface.js`). Sem `--dados`
os dados vivem só na memória; com `--dados`, é o ambiente de testes do dia a dia
(“Abrir testes”, acima), conferido por:

```bash
deno run --allow-run --allow-read --allow-write --allow-net --allow-env testes/executar-servidor-testes.js
```

Ver [docs/PERFORMANCE.md](docs/PERFORMANCE.md) para o que esses números podem e
não podem dizer.

---

## Configurar do zero

### 1. Criar a planilha

Crie uma planilha nova no Google Drive. Copie o id da URL:

```
https://docs.google.com/spreadsheets/d/ISTO_AQUI_E_O_ID/edit
```

Não precisa criar aba nenhuma à mão — o passo 3 faz isso.

### 2. Criar o Apps Script

Em <https://script.google.com>, crie um projeto novo.

O R.A.M.A. é a plataforma, e cada sistema de RPG é um módulo dela (v4.0). Os
arquivos são de dois tipos.

**O núcleo — quatro arquivos, e os quatro precisam existir:**

1. cole `backend/Codigo.gs` no editor, substituindo o `Codigo.gs` padrão;
2. crie um arquivo chamado **`Campanhas`** (o botão `+` ao lado de
   Arquivos) e cole `backend/Campanhas.gs` nele;
3. crie um arquivo chamado **`Dados`** e cole `backend/Dados.gs` nele;
4. crie um arquivo chamado **`Sistemas`** e cole `backend/Sistemas.gs` nele.

**Os sistemas — um arquivo por sistema:** **`Ordem`** (`backend/Ordem.gs`),
**`Oblivio`** (`backend/Oblivio.gs`) e **`Universal`** (`backend/Universal.gs`).
Instale os três. Sem o arquivo de um sistema, as fichas dele abrem e gravam
normalmente, mas as ferramentas de mesa dele (o Hexatombe de Ordem, a mesa da
Testemunha de Oblívio…) respondem que o servidor não conhece a ação, e o cartão
do painel mostra só a identificação. `conferirInstalacao()` diz qual falta.

**O Homebrew — dois arquivos:** **`HomebrewPacotes`** (`backend/HomebrewPacotes.gs`)
e **`HomebrewBiblioteca`** (`backend/HomebrewBiblioteca.gs`). Sem o primeiro não há
Pacotes; sem o segundo, a biblioteca abre com pastas de um nível, sem favoritos nem
ações em conjunto.

> O Apps Script lê todos os `.gs` no mesmo escopo e iça as declarações de
> função entre arquivos, então a ordem em que eles aparecem não importa.
> São vários por manutenção — separar arquivos não deixa nada mais rápido.
>
> Faltando o `Dados.gs`, o sistema não tem como ler nada, e toda ação
> responde `instalacao_incompleta` em vez de uma pilha de execução.
> `conferirInstalacao()` diz qual arquivo está faltando.

Em **Configurações do projeto**, marque "Mostrar arquivo de manifesto
appsscript.json" e cole o conteúdo de `backend/appsscript.json`.

Ainda em Configurações do projeto → **Propriedades do script**, adicione:

| Propriedade        | Valor                                            |
|--------------------|--------------------------------------------------|
| `RAMA_PLANILHA_ID` | o id copiado no passo 1                          |
| `RAMA_ITERACOES`   | `10000` (opcional — veja "Senhas" abaixo)        |

O `RAMA_PEPPER` **não** se preenche à mão: o passo 3 gera.

### 3. Preparar o banco

No editor do Apps Script, rode estas funções, nesta ordem, pelo seletor de
função (autorize o acesso quando o Google pedir):

1. **`setupRama()`** — cria as abas e os cabeçalhos.
   Pode rodar quantas vezes quiser: não apaga nada e não sobrescreve aba já
   configurada. Quando uma versão futura acrescentar colunas, é ela que as
   acrescenta.

2. **`gerarPepper()`** — cria o segredo do servidor, **uma única vez**.
   Trocar o pepper depois invalida todas as senhas já cadastradas.

3. **`criarPrimeiroUsuario()`** — abra a função, troque o usuário, o nome e a
   senha pelos seus, salve e rode.
   **Depois apague a senha do editor.**

4. **`conferirInstalacao()`** — diz o que ainda falta, se faltar algo. Também
   confere, aba por aba, se o cabeçalho ainda tem todas as colunas que o
   código procura, e conta, por coluna, os textos que a planilha tinha
   transformado em fórmula, número ou data. Só lê, e não mostra nenhum deles.

5. **`diagnosticarLogin("usuario")`** — só quando um login certo for recusado.
   Diz se o pepper existe, se a conta foi encontrada e está ativa, se o
   cabeçalho de `USUARIOS` está são e se a derivação da senha roda. Não
   imprime hash, sal nem pepper, e não conta qual foi a senha testada.

6. **`recuperarTextosDeFormulas()`** — numa instalação que já existia, **uma
   vez, uns minutos depois de publicar a versão nova**, mesmo que
   `conferirInstalacao()` não liste nenhuma fórmula. Transforma em texto o que a
   planilha tinha como fórmula, sem tirar nada, e lista o que é para conferir
   com quem escreveu. Se parar no meio, rode de novo. Até lá nada se perde, mas
   cada regravação faz uma consulta a mais. Numa instalação nova não precisa
   ([`docs/DATABASE.md`](docs/DATABASE.md), “Os dados de antes”).

### 4. Publicar o app da Web

**Implantar → Nova implantação → Tipo: App da Web**

| Campo            | Valor              |
|------------------|--------------------|
| Executar como    | **Eu**             |
| Quem tem acesso  | **Qualquer pessoa**|

Copie a URL que termina em `/exec`.

> "Qualquer pessoa" libera o **endereço**, não os dados. Sem token válido toda
> ação responde erro. É o que permite um site no GitHub Pages conversar com o
> script sem exigir login do Google de cada pessoa.

### 5. Apontar o frontend

Em `js/config.js`:

```js
window.RAMA_CONFIG = {
  API_URL: "https://script.google.com/macros/s/AKfy.../exec",
  ...
};
```

É o único arquivo do frontend que muda. Nunca coloque aqui senha, hash, sal, id
de planilha ou qualquer segredo — este arquivo é público.

### 6. Testar a conexão

Abra o site, entre, vá em **Perfil → Testar conexão**. Ele mostra o tempo de
resposta e o nome da planilha.

### 7. Feedback pelo Discord (opcional)

O item **Feedback** do menu do agente entrega cada mensagem num canal do
Discord, por um webhook. O endereço do webhook é um segredo — quem o tem publica
no canal — e por isso mora **só** nas propriedades do script: nunca no
`config.js`, no HTML, numa resposta da API ou no log.

1. **Criar o webhook.** No Discord: Configurações do servidor (ou do canal) →
   **Integrações → Webhooks → Novo webhook**. Escolha o canal que vai receber o
   feedback (de preferência um canal só da equipe) e clique em **Copiar URL do
   webhook**. Ela tem a forma `https://discord.com/api/webhooks/{id}/{token}`.
2. **Instalar o arquivo.** No Apps Script, crie um arquivo chamado
   **`Feedback`** (botão `+` ao lado de Arquivos) e cole `backend/Feedback.gs`.
   Confira se o `Codigo.gs` é o desta versão (é ele que anuncia a ação) e se o
   manifesto tem o escopo `script.external_request` (o `appsscript.json` do
   projeto já tem).
3. **Guardar o endereço.** Configurações do projeto → **Propriedades do script**
   → adicione a chave **`RAMA_FEEDBACK_WEBHOOK`** com a URL copiada, sem espaços.
   Valor que não tem o formato de um webhook do Discord é ignorado (a ação
   responde como não configurada).
4. **Publicar.** Implantar → Gerenciar implantações → editar → **Nova versão**.
   Na primeira vez, o Google pede para autorizar "conectar a um serviço
   externo" — é o `UrlFetchApp` falando com o Discord.
5. **Testar.** No site, menu do agente → **Feedback**, escolha "Outro
   feedback", escreva um assunto e uma descrição e envie. O site só mostra
   "Feedback enviado" depois de o Discord confirmar a mensagem; ela deve aparecer
   no canal com o tipo, "Anônimo" (ou o seu nome, se marcou), a versão e a
   página.

Sem a propriedade, a janela continua lá, e o envio responde "Feedback
indisponível" sem mostrar detalhe nenhum. Para trocar ou desligar, edite ou apague
a propriedade — não é preciso nova implantação para isso. Se o webhook for
apagado no Discord, o envio também passa a responder "indisponível", e o log de
execuções do Apps Script registra o código HTTP (nunca o endereço nem o texto).

Limites, no servidor: um envio a cada 30 segundos e 8 por hora por conta, 60 por
hora no total; envio que falha não conta. Ficam no topo de `backend/Feedback.gs`.

### 8. Console administrativo (opcional)

Uma conta só, a sua, ganha no menu do agente o **Console administrativo**: contas,
códigos de resgate, acesso às skins de dados, diagnóstico e manutenção, por comandos
(`/help` lista todos). Ele pede uma **senha administrativa** própria, diferente da senha
da conta, e bloqueia sozinho depois de 15 minutos parado ou uma hora no total.

Das contas: `/conta criar`, `/conta nome`, `/conta login`, `/conta limpar-foto`, `/conta senha`,
`/conta bloquear` e `/conta excluir`. Excluir não tem volta: leva as fichas, as campanhas que a conta
criou (para todo mundo) e o Homebrew dela, mostra antes o que sai e pede o login digitado (outra vez,
se algo mudar nesse meio-tempo). Para só
impedir alguém de entrar, `/conta bloquear`. O que fica está em `docs/DATABASE.md`.

1. **Instalar o arquivo.** Crie um arquivo chamado **`Admin`** e cole `backend/Admin.gs`.
   `Codigo.gs` e `Dados.gs` precisam ser os desta versão.
2. **Escolher a conta e a senha.** Configurações do projeto → **Propriedades do script** →
   crie **`RAMA_ADMIN_LOGIN`** (o login da sua conta) e **`RAMA_ADMIN_SENHA`** (10
   caracteres ou mais).
3. **Rodar `configurarAdministrador()`.** Ele guarda o identificador da conta e a senha
   derivada, **apaga as duas propriedades** e cria as abas `ADMIN_OPERACOES` e
   `ADMIN_AUDITORIA`.
4. **Publicar** uma nova versão da implantação.

**Esqueceu a senha administrativa?** Repita os passos 2 e 3: as elevações abertas caem e a
senha nova passa a valer, sem nova implantação. **Para fechar o console de vez**, rode
`removerAdministrador()`. Sem configuração válida, nenhuma conta administra pelo site.

---

## Publicar no GitHub Pages

1. Suba os arquivos para o repositório.
2. **Settings → Pages → Source: Deploy from a branch**, branch `main`, pasta `/`.
3. O site sai em `https://SEU-USUARIO.github.io/rama/`.

Todos os caminhos do projeto são relativos e a raiz é descoberta a partir do
próprio `<script src>`, então funciona debaixo de subpasta sem ajuste.

**A pasta `backend/` vai junto, e isso é intencional**: o `Codigo.gs` não contém
segredo nenhum — ele os lê das Script Properties. Publicá-lo não expõe nada.

### Atualizar o backend

**v11.0 — CONSTELAÇÃO (marco):** Hora de Aventura como sistema nativo;
biblioteca de Homebrew com pastas; tela inicial de Personagens no celular;
edição da ficha Universal por janelas; Ordem II no Playtest Gamma; inventário de
Ordem refeito; página Sobre; ações interrompidas que terminam uma vez só. Saem o
importador do CRIS e as aventuras prontas. **Backend muda, nesta ordem:**

1. Rode `testarPlanilha()` num projeto de teste **separado**, com `Dados.gs` e
   `Codigo.gs`. Sem “TUDO CERTO” no fim, não atualize.
2. **Apague** `Cris.gs` e `Ordem2Pacotes`. **Crie** `HoraDeAventura.gs` e
   `HomebrewBiblioteca.gs`.
3. **Atualize** `Admin.gs`, `Brutal.gs`, `Campanhas.gs`, `Codigo.gs`, `Dados.gs`,
   `Feedback.gs`, `Goblins.gs`, `HomebrewPacotes.gs`, `Oblivio.gs`, `Ordem.gs`,
   `Ordem2.gs`, `Sistemas.gs`, `Tormenta20.gs` e `Vampiro.gs`.
4. Rode **`setupRama()`**; se disser que falta algo, rode de novo.
5. Crie uma nova versão da implantação, e só depois publique o site.
6. Minutos depois, rode **`recuperarTextosDeFormulas()`** uma vez, nunca antes de
   publicar.

Ficha no schema 42, sem conversão destrutiva. Detalhes e arquivos do site em
`docs/ENTREGA.md`.

**v10.0 — TRILHA (marco):** progressão personalizada e regras de teste completas
na ficha Universal; regras da mesa, exceções, revisão e registros do sistema em
Ordem; cursos da Ajuda com avanço guardado e tutorial inicial refeito; revisão
de interface em todo o R.A.M.A. (Legacy e Modern20); console administrativo; a
Nota do dev no changelog. **Backend muda:** atualize `Codigo.gs`, `Dados.gs`,
`Ordem.gs` e `Campanhas.gs`, acrescente `Admin.gs` (novo), **rode
`setupRama()`** (cria `TUTORIAIS_PROGRESSO`) e crie uma nova versão da
implantação. Sem `setupRama`, os cursos funcionam e guardam o avanço só no
aparelho. O console administrativo é opcional: propriedades e
`configurarAdministrador()` na seção 8. Ficha no schema 41, sem conversão
destrutiva. Site: os módulos novos e as telas listadas em `docs/ENTREGA.md`.

**Progressão** — `deno run --allow-read testes/executar-progressao.js`;
**regras da Universal** — `deno run --allow-read testes/executar-testes-universais.js`;
**regras da mesa** — `deno run --allow-read testes/executar-mesa-regras.js`;
**console** — `deno run --allow-read testes/executar-admin.js`.

**v9.28 — GRISALHO:** Personagens de Idade Variada em Ordem (criação e
ficha), efeito na conta em habilidades à mão, rituais e itens Homebrew, mais
tipos de efeito nos Homebrew, poder de classe geral, item amaldiçoado e
filtros de livro só com conteúdo. **Só o site muda** — nenhum `.gs`, nenhuma
versão nova da implantação.

**Idade Variada** — `deno run --allow-read testes/executar-idade.js`.

**v9.27 — MOLDE:** habilidades características nas classes Homebrew de Ordem
(etapa Habilidades no editor: concedidas nos marcos sem vaga de poder, com
escolha, melhorias, custos e efeitos que a ficha aplica; predefinições das
oficiais) e a versão pública no formato X.Y com revisão em letras. **Backend
muda:** atualize `Feedback.gs` (a versão no formato novo) e crie uma nova
versão da implantação. Site: `js/ordem/habilidades-classe.js` e
`js/ordem/telas/ficha-habilidades-classe.js` (novos), `js/ordem/homebrew-ordem.js`,
`js/ordem/catalogo.js`, `js/ordem/poderes.js`, `js/ordem/progressao.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ordem-criar.js`,
`js/paginas/homebrew-classe.js`, `css/homebrew.css`, `css/modern20/homebrew.css`,
as páginas que carregam `homebrew-ordem.js`, `js/app.js` e `js/versao.js`.

**Habilidades de classe** — `deno run --allow-read testes/executar-habilidades-classe.js`.

**v9.26.0 — TRANSCRITO:** exportação da ficha em PDF e PNG no modelo de cada
sistema; Arquivos Secretos 11 (viagens nas estradas, Carcaças Vermelhas,
regalias, aliados e Limite de Dados); aba Ajuda e tutorial inicial; forma de
progressão de Ordem na primeira etapa da criação. **Backend muda:** atualize
`Ordem.gs`, `Dados.gs`, `Sistemas.gs`, `Campanhas.gs` e `Codigo.gs`, **rode
`setupRama()`** (cria a aba `CAMPANHA_VIAGENS`) e crie uma nova versão da
implantação. Sem `setupRama`, a ferramenta de viagens responde
`instalacao_incompleta`; enquanto o Apps Script não for atualizado, o site não
exige o tutorial. Site: `js/exportar/` (novo), `js/ajuda/` (novo), `ajuda/`
(novo), `js/ordem/viagens.js` e as telas novas do AS11, `js/ficha.js` (schema
38) e as demais listadas em `docs/ENTREGA.md`.

**Exportação** — `deno run --allow-read testes/executar-exportar.js`;
**AS11** — `deno run --allow-read testes/executar-as11.js`;
**Ajuda** — `deno run --allow-read testes/executar-ajuda.js`.

**v9.25.2 — SOBREPOSTO:** o resultado do dado aparece por cima de janela aberta
(a ficha do aliado), em vez de atrás dela. **Só o site muda.** Site:
`css/tokens.css`, `css/componentes.css` e `js/versao.js`.

**v9.25.1 — MOSTRUARIO:** no Companheiro Animal, os poderes (de companheiro,
paranormais e de Elo) são escolhidos numa janela com busca, filtro por elemento,
descrição, requisitos e motivo de indisponível, como na ficha de Ordem; Placas
Sanguinolentas passa a indisponível (pede ritual). **Só o site muda.** Site:
`js/ordem/companheiro.js`, `js/ordem/telas/companheiro-ficha.js`, `css/ficha.css`,
`css/modern20/ficha.css` e `js/versao.js`.

**v9.25.0 — FOCINHO:** Companheiro Animal na ficha de Ordem (suplemento de fã
“Melhor Amigo da Ordem”, de @_Lesm0_): “Criar aliado” oferece aliado
convencional ou companheiro animal, com criação guiada, ficha jogável e evolução
de NEX 5% a 99%. **Só o site muda.** Site: `js/ordem/companheiro.js` (novo),
`js/ordem/telas/companheiro-ficha.js` (novo), `js/ordem/telas/companheiro-criar.js`
(novo), `js/paginas/ficha-aliados.js`, `js/criaturas.js`, `css/ficha.css`,
`css/modern20/ficha.css`, as páginas que carregam as criaturas e `js/versao.js`.

**Companheiro Animal** — `deno run --allow-read testes/executar-companheiro.js`:
números de criação e de 10%, substitutas de perícia, marcos 60→75, crescimento,
Elo que cai e volta, Transcender, Cobaia, conexão, trauma e normalização.

**v9.24.0 — EMBLEMA:** ícone (imagem recortada) nos itens do inventário.
**Backend muda:** atualize `Codigo.gs` (tipo `item` nas imagens da ficha) e crie
uma nova versão da implantação. Site: `js/ficha.js`, `js/imagem-editor.js`,
`js/paginas/ficha-inventario.js`, `js/ordem/telas/ficha-grade.js`,
`css/ficha.css`, `css/modern20/ficha.css` e `js/versao.js`.

**v9.23.3 — DESCARTE:** lixeira no inventário em grade (uma unidade por vez,
com confirmação). **Só o site muda.** Site: `js/ordem/telas/ficha-grade.js`,
`css/ficha.css`, `css/modern20/ficha.css` e `js/versao.js`.

**v9.23.2 — ATALHO:** no computador, o clique direito num slot do corpo abre
um menu de contexto pequeno no lugar do clique; no celular, nada muda. **Só o
site muda.** Site: `js/ordem/telas/ficha-grade.js`, `css/ficha.css`,
`css/modern20/ficha.css` e `js/versao.js`.

**v9.23.1 — RECOLHA:** com o inventário em grade, a lista antiga fica
recolhida por padrão e a grade ganha “+ Adicionar” e “Da biblioteca”. **Só o
site muda.** Site: `js/paginas/ficha-inventario.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ficha-grade.js`,
`css/ficha.css` e `js/versao.js`.

**v9.23.0 — ENCAIXE:** regra opcional “Inventário em grade” (Extras) na ficha
de Ordem: grade principal, mochilas com grade própria, corpo e mãos, formas à
escolha e arraste ou toque para a posição exata. **Só o site muda.** Site:
`js/ordem/grade.js` (novo), `js/ordem/telas/ficha-grade.js` (novo),
`js/ordem/regras.js`, `js/ordem/inventario.js`, `js/ordem/opcionais.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ordem-criar.js`,
`js/paginas/ficha-inventario.js`, `js/paginas/ficha-inventario-biblioteca.js`,
`css/ficha.css`, `css/modern20/ficha.css`, as páginas que carregam as regras de
Ordem e `js/versao.js`.

**Inventário em grade** — `deno run --allow-read testes/executar-grade.js`:
capacidade com mochilas, mãos e duas mãos, slots extras, formas, frações,
espaço zero, fichas antigas, desligar e religar.

**v9.22.0 — ANEXO:** campos personalizados na ficha de Ordem (rolagem,
contador, recurso, anotação e marcador), embaixo das Perícias. **Só o site
muda.** Site: `js/ordem/regras.js`, `js/ordem/telas/ficha-ordem.js`,
`css/ficha.css`, `css/modern20/ficha.css` e `js/versao.js`.

**v9.21.3 — RESPIRO:** texto não fica mais espremido em uma letra por linha;
listas de rótulo e valor dividem melhor a largura. **Só o site muda.** Site:
as folhas em `css/` e `css/modern20/componentes.css`, e `js/versao.js`.

**v9.21.2 — CHÃO:** o Bloqueio da ficha de Ordem nunca fica abaixo de 0.
**Só o site muda.** Site: `js/ordem/regras.js` e `js/versao.js`.

**v9.21.1 — VÉU:** em Ordem e Ordem II, esconder os status dos jogadores
esconde também classe, origem e NEX/nível no cartão. **Backend muda:** atualize
`Campanhas.gs`, `Ordem.gs` e `Ordem2.gs` e crie uma nova versão da implantação.
Site: `js/campanha-painel.js` e `js/versao.js`.

**v9.21.0 — GRAMÁTICA:** fórmulas de dados com a sintaxe inteira do Rollem
(v1, e min/max/ev do v2) em toda rolagem que aceita fórmula, inclusive a rolagem
livre da campanha. **Só o site muda.** Site: `js/dados.js`,
`js/paginas/ficha-rolagens.js`, `js/paginas/campanha-secoes.js`,
`js/historico.js`, `css/componentes.css` e `js/versao.js`.

**v9.20.0 — ENQUADRO:** GIF animado pode ser recortado mantendo a animação,
como as fotos. **Só o site muda.** Site: `js/gif.js` (novo), `js/imagem-editor.js`,
`js/imagem.js`, as páginas que abrem o editor (`personagens/`, `perfil/`,
`homebrew/`, `ficha/`, `campanha/`) e `js/versao.js`.

**v9.19.2 — FÔLEGO:** GIF animado até 1 MB (antes, 50 KB). **Backend muda:**
atualize `Dados.gs` e `Codigo.gs`, rode `setupRama()` (cria as colunas
`imagemCont2`…`imagemCont31` e `avatarCont2`…`avatarCont31`) e crie uma nova
versão da implantação. Site: `js/imagem.js` e `js/versao.js`.

**v9.19.1 — PISO:** na ficha de Ordem, apagar os PV/PE/SAN temporários
deixa 0. **Só o site muda.** Site: `js/ui.js`, `js/ordem/telas/ficha-ordem.js`
e `js/versao.js`.

**v9.19.0 — ESBOÇO:** Skeleton Loading exclusivo do Modern20 — enquanto o
conteúdo chega, cada tela mostra um esqueleto do que vai aparecer; o Legacy
mantém os carregamentos de sempre. **Só o site muda.** Site: `js/ui.js`,
`js/util.js`, `js/interface.js`, `js/auth.js`, `js/imagens.js`, as telas que
carregam conteúdo (`js/paginas/`, `js/ordem/telas/`, `js/ordem2/telas/`,
`js/oblivio/telas/`, `js/vampiro/telas/`, `js/goblins/telas/`,
`js/brutal/telas/`, `js/tormenta20/telas/`, `js/compartilhar.js`,
`js/retratos.js`, `js/tema-editor.js`, `js/homebrew-imagem.js`),
`css/modern20/componentes.css`, `css/modern20/layout.css`,
`css/modern20/densidade.css`, `css/modern20/perfil.css` e `js/versao.js`.

**v9.18.9 — REARRANJO:** em Personagens, no Modern20, trocar a Exibição
(Abas ↔ Pastas laterais no computador, Abas ↔ Ícones no celular) anima: as
pastas, os cartões e os filtros deslizam até o lugar novo e o destaque do
seletor corre. **Só o site muda.** Site: `js/movimento.js`,
`js/paginas/personagens.js`, `css/modern20/componentes.css` e `js/versao.js`.

**v9.18.8 — EIXO:** o símbolo do R.A.M.A. fica centralizado no quadro da
abertura no Modern20 (antes ficava deslocado para a esquerda). **Só o site
muda.** Site: `css/layout.css`, `css/modern20/layout.css`,
`css/modern20/base.css` e `js/versao.js`.

**v9.18.7 — MOLA:** interruptores do Modern20 sem piscar, com movimento
contínuo de mola e a bola esticando ao apertar. **Só o site muda.** Site:
`js/movimento.js`, `css/modern20/tokens.css`, `css/modern20/componentes.css`
e `js/versao.js`.

**v9.18.6 — GANGORRA:** no Modern20 os interruptores animam mesmo quando a
tela redesenha o cartão. **Só o site muda.** Site: `js/movimento.js` e
`js/versao.js`.

**v9.18.5 — PRUMO:** a marca animada do carregamento some inteira no fim da
volta, sem ficar só com os nós soltos. **Só o site muda.** Site:
`css/componentes.css` e `js/versao.js`.

**v9.18.4 — INTERRUPTOR:** regras opcionais ligam e desligam sem janela de
confirmação; o que muda fica escrito no cartão. **Só o site muda.** Site:
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ordem-criar.js` e
`js/versao.js`.

**v9.18.3 — ELÁSTICO:** o campo de temporários acompanha o número (1 a 5
dígitos). **Só o site muda.** Site: `js/ordem/telas/ficha-ordem.js`,
`css/ficha.css` e `js/versao.js`.

**v9.18.2 — DESAPERTO:** o campo de temporários dos recursos fica compacto e
não espreme mais “Aplicar com as regras”. **Só o site muda.** Site:
`js/ordem/telas/ficha-ordem.js`, `css/ficha.css` e `js/versao.js`.

**v9.18.1 — AGUÇADO:** Fortalecimento Sensorial como efeito de ritual
aplicável. **Só o site muda.** Site: `js/ordem/efeitos.js` e `js/versao.js`.

**v9.18.0 — SOBREPESO:** PV, PE e Sanidade temporários na ficha de Ordem
(passam do máximo e são perdidos e gastos primeiro). **Só o site muda.** Site:
`js/ordem/condicoes.js`, `js/ordem/telas/ficha-ordem.js`, as telas que gastam
recurso (`js/paginas/ficha-rituais.js`, `js/ordem/telas/ficha-origens.js` e
`ficha-arquivo2…9.js`), `css/ficha.css` e `js/versao.js`.

**v9.17.4 — PENEIRA:** fórmulas de dados (rolagem livre incluída) aceitam
manter os maiores ou menores: `3d20k1`, `3d20kh2`, `3d20kl1`. **Só o site
muda.** Site: `js/dados.js`, `js/paginas/ficha-rolagens.js` e `js/versao.js`.

**v9.17.3 — CONSTÂNCIA:** valores fixos de ritual (PV temporários de Tela de
Ruído e afins) aparecem sem botão de rolar e sem o erro de expressão. **Só o
site muda.** Site: `js/paginas/ficha-rituais.js` e `js/versao.js`.

**v9.17.2 — FRANQUEZA:** no modo edição das perícias de Ordem, o seletor de
grau mostra o grau efetivo (sem o “efetivo:” à parte). **Só o site muda.**
Site: `js/ordem/telas/ficha-ordem.js` e `js/versao.js`.

**v9.17.1 — DISCRIÇÃO:** a infecção da Apóstata sai da faixa de botões da
seção Condições e entra na janela “+ Adicionar condição”. **Só o site muda.**
Site: `js/ordem/telas/efeitos-janela.js`, `js/ordem/telas/ficha-arquivo7.js`,
`js/ordem/telas/ficha-ordem.js` e `js/versao.js`.

**v9.17.0 — CADÊNCIA:** overhaul do movimento e das microinterações do
Modern20 (tokens de movimento, `js/movimento.js`, abas, recolhíveis, janelas,
menus, avisos, botões ocupados, recursos da ficha, etapas dos assistentes).
**Só o site muda.** Site: `js/movimento.js` (novo, carregado antes de
`js/ui.js` em todas as páginas), `js/ui.js`, `js/interface.js`,
`js/paginas/perfil.js`, `js/paginas/personagens.js`, `js/paginas/campanhas.js`,
`js/paginas/ficha.js`, `js/ordem/telas/ficha-ordem.js`,
`js/ordem/telas/ordem-criar.js`, `js/importar-cris-tela.js`,
`css/interface.css`, `css/modern20/tokens.css`, `componentes.css`,
`ficha.css`, `home.css`, `layout.css`, os `index.html` das páginas e
`js/versao.js`.

**v9.16.0 — ESTRATIGRAFIA:** reconstrução da progressão na importação do CRIS
(etapa por etapa, procedência de cada poder e ritual, entradas divididas em
partes) e aquisições extras na aba Progressão. **Só o site muda** — o Apps
Script não precisa de atualização (a ficha continua um JSON opaco para ele).
A ficha sobe para o schema 37: publique o site inteiro de uma vez. Site:
`js/importar-cris.js`, `js/importar-cris-tela.js`, `js/ordem/progressao.js`,
`js/ordem/regras.js`, `js/ordem/telas/ordem-escolhas.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ficha.js`, `css/componentes.css` e
`js/versao.js`.

**v9.15.0 — MOTOCLUBE:** filtro “Todas” na Origem da criação de Ordem e as
origens Gaudério Abutre, Ginasta e Dublê (Extra · marca-página). **Só o site
muda.** Site: `js/ordem/catalogo.js`, `js/ordem/regras.js`,
`js/ordem/telas/ordem-criar.js`, `js/ordem/telas/ficha-origens.js`,
`js/ordem/telas/ficha-ordem.js`, `js/paginas/catalogo.js` e `js/versao.js`.

**v9.14.0 — ICONOGRAFIA:** imagem opcional em toda criação do Homebrew e a
faixa de cor dos elementos Homebrew de Ordem.
1. Troque **`Dados.gs`**, **`Codigo.gs`** e **`HomebrewPacotes.gs`**. Nenhum
   arquivo novo.
2. **Rode `setupRama()`**: ele acrescenta a coluna `miniatura` em
   `CRIATURAS_IMAGENS` e em `PACOTES_HOMEBREW_IMAGENS` (nenhuma aba nova;
   nada existente muda de lugar).
3. Crie uma versão nova da implantação.

Sem o Apps Script novo, as imagens das criaturas continuam como antes e as
listas ficam sem miniatura (nada quebra); sem `setupRama()`, as miniaturas não
são gravadas e a lista usa a imagem inteira. Site: `js/homebrew-imagem.js`
(novo), `js/homebrew-adaptadores.js`, `js/api.js`, `js/imagem-editor.js`,
`js/criatura-painel.js`, `js/ordem/elementos.js`, `js/ordem/rituais.js`,
`js/ordem/homebrew-ordem.js`, `js/paginas/homebrew.js`,
`js/paginas/homebrew-editor.js`, `js/paginas/homebrew-criatura.js`,
`js/paginas/homebrew-criatura-sistemas.js`, `js/paginas/homebrew-classe.js`,
`js/paginas/homebrew-origem-trilha.js`, `js/paginas/homebrew-raca-t20.js`,
`js/paginas/homebrew-origem-divindade-t20.js`, `js/paginas/homebrew-pacotes.js`,
`js/paginas/criaturas-biblioteca.js`, `js/paginas/ficha-rituais.js`,
`css/componentes.css`, `css/homebrew.css`, `homebrew/index.html`,
`ficha/index.html` e `js/versao.js`.

**v9.13.0 — RELICÁRIO:** imagens nas anotações e biblioteca de retratos com
conjuntos.
1. Troque **`Dados.gs`** e **`Codigo.gs`**. Nenhum arquivo novo.
2. **Rode `setupRama()`**: ele cria a aba `PERSONAGENS_IMAGENS`.
3. Crie uma versão nova da implantação.

Sem a aba (setupRama não rodou), as ações respondem `instalacao_incompleta`: a
nota avisa ao inserir imagem, e Retratos oferece trocar só a foto, como antes.
Site: `js/imagens-ficha.js` e `js/retratos.js` (novos), `js/api.js`,
`js/ficha.js`, `js/paginas/ficha.js`, `js/paginas/ficha-geral.js`,
`js/paginas/ficha-anotacoes.js`, `js/ordem/telas/ficha-ordem.js`,
`js/brutal/telas/ficha-brutal.js`, `css/ficha.css`, `ficha/index.html` e
`js/versao.js`. A ficha sobe para o schema 36: publique o site junto com o
backend.

**v9.12.0 — ASTROLÁBIO:** atalhos Por sistema na lateral de Personagens. **Só o
site muda.** Site: `js/paginas/personagens.js`, `css/personagens.css` e
`js/versao.js`.

**v9.11.1 — CAMAFEU:** retrato da ficha de Vampiro em tamanho fixo. **Só o
site muda.** Site: `css/vampiro.css` e `js/versao.js`.

**v9.11.0 — ARREMESSO:** rolagem livre na ficha (expressões e fórmulas de
dados). **Só o site muda.** Site: `js/paginas/ficha-rolagens.js`,
`js/paginas/ficha.js`, `js/ordem/telas/ficha-ordem.js`, `css/ficha.css` e
`js/versao.js`.

**v9.10.2 — MOSTRUÁRIO:** aba Públicas do Homebrew com as suas públicas e as
de outras contas em seções separadas. **Só o site muda.** Site:
`js/paginas/homebrew.js`, `css/homebrew.css` e `js/versao.js`.

**v9.10.1 — CRIVO:** filtros da biblioteca Homebrew para todos os tipos.
**Só o site muda.** Site: `js/paginas/homebrew.js` e `js/versao.js`.

**v9.10.0 — BRASÃO:** Poder de classe Homebrew de Ordem, exclusivo de uma
Classe Homebrew ou de uma classe do livro, e a classe escolhe os seus.
**Só o site muda.** Site: `js/ordem/poderes.js`, `js/ordem/homebrew-ordem.js`,
`js/ordem/progressao.js`, `js/homebrew-adaptadores.js`,
`js/paginas/homebrew-classe.js`, `js/paginas/homebrew-origem-trilha.js`,
`js/paginas/homebrew-editor.js`, `js/paginas/homebrew.js` e `js/versao.js`.

**v9.9.0 — LIAME:** Trilha Homebrew exclusiva de uma Classe Homebrew, e a
classe escolhe as suas trilhas Homebrew. **Só o site muda.** Site:
`js/ordem/catalogo.js`, `js/ordem/homebrew-ordem.js`, `js/ordem/progressao.js`,
`js/homebrew-adaptadores.js`, `js/paginas/homebrew-classe.js`,
`js/paginas/homebrew-origem-trilha.js` e `js/versao.js`.

**v9.8.0 — UMBRAL:** Poder paranormal Homebrew de Ordem. **Só o site muda.**
Site: `js/ordem/poderes.js`, `js/ordem/homebrew-ordem.js`,
`js/ordem/progressao.js`, `js/ordem/telas/ordem-escolhas.js`,
`js/homebrew-adaptadores.js`, `js/paginas/homebrew-editor.js`,
`js/paginas/homebrew-origem-trilha.js`, `js/paginas/homebrew.js` e
`js/versao.js`.

**v9.7.1 — RÓTULO:** nome do elemento Homebrew na ficha da criatura e na
consulta. **Só o site muda.** Site: `js/criatura-painel.js`,
`js/paginas/homebrew-editor.js` e `js/versao.js`.

**v9.7.0 — DIALETO:** Homebrew nativo por sistema e Modelo Universal.
1. Troque **`Codigo.gs`**, **`HomebrewPacotes.gs`**, **`Ordem.gs`**,
   **`Ordem2.gs`**, **`Tormenta20.gs`**, **`Tormenta20Dados.gs`**,
   **`Vampiro.gs`**, **`Oblivio.gs`**, **`Goblins.gs`** e **`Brutal.gs`**.
   Nenhum arquivo novo.
2. **`setupRama()` não é necessário**: nenhuma aba nova.
3. Crie uma versão nova da implantação.

Site: `js/` (com os novos `homebrew-adaptadores.js`, `homebrew-recursos.js`,
`homebrew-versoes.js` e os `homebrew-*` de cada sistema), `css/componentes.css`,
`css/homebrew.css`, `css/modern20/homebrew.css` e as páginas da raiz,
`campanha/`, `campanhas/`, `catalogo/`, `ficha/`, `homebrew/`, `perfil/` e
`personagens/`. O histórico do desenvolvimento
está em `docs/HOMEBREW-SISTEMAS.md`, e a cobertura em
`docs/HOMEBREW-COBERTURA.md`.

**v9.6.0 — BROCHURA:** Pacotes de Homebrew.
1. Adicione **`HomebrewPacotes.gs`** (novo) e troque **`Dados.gs`** e **`Codigo.gs`**.
2. **Rode `setupRama()`**: ele cria as cinco abas `PACOTES_HOMEBREW*`.
3. Crie uma versão nova da implantação.

Sem o arquivo, as rotas respondem `acao_desconhecida`; sem `setupRama`,
`instalacao_incompleta`, e a aba Pacotes explica. Site:
`js/pacotes-homebrew.js`, `js/paginas/homebrew-pacotes.js`,
`js/paginas/homebrew.js`, `js/imagem-editor.js`, `js/api.js`,
`homebrew/index.html`, `css/homebrew.css`, `css/modern20/homebrew.css` e
`js/versao.js`. Detalhes em `docs/HOMEBREW-PACOTES.md`.

**v9.5.0 — FORQUILHA:** Ramificação (planos de evolução de Ordem). Troque
**`Dados.gs`**, **`Ordem.gs`**, **`Codigo.gs`** e **`Sistemas.gs`**, **rode
`setupRama()`** (cria a aba `PLANOS_EVOLUCAO`) e crie uma versão nova da
implantação. Sem o `setupRama`, salvar um plano responde
`instalacao_incompleta` (a tela avisa e mantém o rascunho). Site:
`js/ordem/ramificacao.js`, `js/ordem/telas/ficha-ramificacao.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/progressao.js`,
`js/ordem/regras.js`, `js/paginas/ficha.js`, `js/api.js`, `ficha/index.html`,
`css/ficha.css`, `css/modern20/ficha.css` e `js/versao.js`. Detalhes em
`docs/FICHA-ORDEM.md`.

**v9.4.1 — VIZINHO:** só site (`js/sistemas.js`, `js/versao.js`): Ordem II ao lado de Ordem I na escolha de sistema. Sem mudança no Apps Script.

**v9.4.0 — UNÍSSONO:** Ordem II com regras unificadas. Troque **`Ordem2.gs`** e
**`Codigo.gs`** e crie uma versão nova da implantação. **`setupRama()` não é
necessário** e **não há passo manual antes de abrir
uma campanha existente** (a migração acontece ao ler e é gravada na próxima
escrita). Site: `js/ordem2/` (inclui `telas/`), `js/paginas/catalogo.js`,
`js/campanha-painel.js`, `js/importar.js` e `js/versao.js`. Detalhes em
`docs/ORDEM2.md`.

**v9.3.0 — DEGRAU:** criação de Ordem II em etapas e a progressão do 1 ao 10.
Troque **`Ordem2.gs`** e **`Codigo.gs`** e crie uma versão nova da implantação.
**`setupRama()` não é necessário**. Site:
`js/ordem2/evolucao.js`, `js/ordem2/telas/` (inclui o novo `o2-evolucao.js`),
`js/sistemas.js`, `css/ordem2.css`, `css/modern20/ordem2.css`, `js/versao.js`
e as páginas `ficha/` e `campanha/`. Detalhes em `docs/ORDEM2.md`.

**v9.2.0 — SIGILO:** a ficha de Ordem II no estilo do livro, evolução e o
módulo paranormal (experimentais). Troque `Ordem2.gs` e crie uma versão nova da
implantação. **`setupRama()` não é necessário.**
Site: `js/ordem2/evolucao.js`, `js/ordem2/paranormal.js`, `js/ordem2/regras.js`,
`js/ordem2/telas/` (inclui o novo `o2-paranormal.js`), `js/sistemas.js`,
`css/ordem2.css`, `css/modern20/ordem2.css`, `js/versao.js` e as páginas
`ficha/`, `campanha/`, `personagens/`, `catalogo/`. Detalhes em
`docs/ORDEM2.md`.

**v9.1.0 — LAMPARINA:** procedimentos de cena de Ordem II pela mesa. Troque
`Ordem2.gs` e `Codigo.gs` e crie uma versão nova da implantação. O arquivo
**Ordem2Pacotes**, que esta versão pedia, **não existe mais**: se estiver no
projeto do Apps Script, apague.
**`setupRama()` não é necessário.** Site: `js/ordem2/`, `css/ordem2.css`,
`css/modern20/ordem2.css`, `js/criaturas.js`, `js/fichas-nativas.js`,
`js/paginas/homebrew*.js`, `js/paginas/catalogo.js`, `js/versao.js` e as páginas
`personagens/`, `ficha/`, `campanha/`, `catalogo/`, `homebrew/`. Detalhes em
`docs/ORDEM2.md`.

**v9.0.0 — BRUMA:** Ordem Paranormal RPG II (Experimental). Crie o arquivo
**Ordem2** com `backend/Ordem2.gs`, troque `Sistemas.gs`, `Dados.gs` e
`Campanhas.gs`, rode **`setupRama()`** uma vez (cria `CAMPANHA_ORDEM2`) e crie
uma versão nova da implantação. Site: `js/ordem2/`, `css/ordem2.css`,
`css/modern20/ordem2.css`, `assets/sistemas/ordem2-capa*`, as páginas
`personagens/`, `ficha/`, `campanha/` e `catalogo/` e os arquivos de núcleo do
changelog. Detalhes em `docs/ORDEM2.md`.

**v8.3.0 — MARGEM:** só o site (Pastas laterais em Personagens, no desktop).
Publique `personagens/index.html`, `js/paginas/personagens.js`, `js/arrastar.js`,
`js/ui.js`, `css/personagens.css`, `css/modern20/personagens.css` e
`js/versao.js`. Nada de `.gs`.

**v8.2.1 — RECORTE:** só o site (Exibição Abas/Ícones só no celular, em
Personagens). Publique `js/paginas/personagens.js` e `js/versao.js`. Nada de `.gs`.

**v8.2.0 — VESTÍBULO:** só o site (o Perfil refeito). Publique
`perfil/index.html`, `js/paginas/perfil.js`, `css/perfil.css`,
`css/modern20/perfil.css` e `js/versao.js`. Nada de `.gs`.

**v8.1.1 — RETOQUE:** só o site (bônus importados do CRIS editáveis). Publique
`js/ordem/telas/ficha-ordem.js` e `js/versao.js`. Nada de `.gs`.

**v8.1.0 — ESTANDARTE:** só o site (a ficha e a criação de Tormenta20
reorganizadas). Publique `js/tormenta20/telas/ficha-t20.js`,
`js/tormenta20/telas/t20-criar.js`, `js/tormenta20/telas/t20-comum.js`,
`js/sistemas.js`, `css/tormenta20.css`, `css/modern20/tormenta20.css` e
`js/versao.js`. Nada de `.gs`.

**v8.0.1 — FRONTISPÍCIO:** só o site (a capa de Tormenta20). Publique
`assets/sistemas/tormenta20-capa.webp`, `assets/sistemas/tormenta20-capa-pequena.webp`,
`js/sistemas.js` e `js/versao.js`. Nada de `.gs`.

**v8.0.0 — BIFURCAÇÃO:** Tormenta20 — Jogo do Ano como sistema completo.
**Crie** os arquivos `Tormenta20` e `Tormenta20Dados` no Apps Script com
`backend/Tormenta20.gs` e `backend/Tormenta20Dados.gs`, **troque**
`Sistemas.gs` (o sistema no registro), `Dados.gs` (a aba
`CAMPANHA_TORMENTA20`), `Campanhas.gs` (a parte `tormenta20` da sincronia) e
`Codigo.gs` (o resumo das ameaças de Tormenta20 no Homebrew), rode
**`setupRama()`** uma vez (cria a aba; repetir não muda nada) e **crie uma
versão nova da implantação**. Publique o site — inclusive `js/tormenta20/`,
`css/tormenta20.css`, `css/modern20/tormenta20.css`, `js/sistemas.js`,
`js/api.js`, `js/ficha.js`, `js/validacao.js`, `js/criaturas.js`,
`js/fichas-nativas.js`, `js/campanha-painel.js`, `js/paginas/personagens.js`,
`js/paginas/campanha.js`, `js/paginas/catalogo.js`, `js/paginas/homebrew.js`,
`js/paginas/homebrew-criatura-sistemas.js`, `js/versao.js` e as páginas
`personagens/`, `ficha/`, `campanha/`, `catalogo/` e `homebrew/`. O schema da
ficha sobe para 34 sem conversão: abas abertas na versão anterior pedem para
recarregar. Sem o `setupRama()`, só a Mesa recusa gravar
(`instalacao_incompleta`); sem os `.gs` novos ou a versão nova da implantação,
ela responde `acao_desconhecida` (as fichas de Tormenta20 continuam abrindo e
calculando no navegador).

**v7.2.1 — GAZUA:** só o site. Publique `js/importar-cris.js`,
`js/importar-cris-tela.js` e `js/versao.js`; o Apps Script não muda.

**v7.2.0 — ADUANA:** só o site (o novo assistente de Importar do CRIS). Publique
`js/importar-cris.js`, `js/importar-cris-tela.js`, `css/componentes.css`,
`css/modern20/componentes.css` e `js/versao.js`. O Apps Script **não precisa**
ser republicado: `Cris.gs` e `Codigo.gs` não mudaram — a leitura do CRIS, a
criação da ficha e a gravação no Homebrew usam as ações que já existem.

**v7.1.1 — PRENSA:** imagens em WebP. Publique o site inteiro de `assets/rituais`,
`assets/criaturas` e `assets/dados` (os `.webp` novos; os `.png` trocados saíram
da árvore), mais `js/ordem/rituais.js`, `js/criaturas.js`, `js/temas-dados.js` e
`js/versao.js`. O Apps Script **não precisa** ser republicado: a cópia do
catálogo de temas no `Codigo.gs` mudou só nos caminhos das imagens, que o
servidor não usa (ele guarda e confere id e versão do tema). Troque o
`Codigo.gs` na próxima publicação do backend, para as cópias continuarem
idênticas.

**v7.1.0 — VETOR:** só o site (fórmulas nos atributos da ficha Universal).
Publique `js/ficha.js`, `js/paginas/ficha-geral.js`, `js/validacao.js`,
`js/versao.js`, `css/ficha.css` e `css/modern20/ficha.css`. O schema da ficha
sobe para 33 sem conversão: abas abertas na versão anterior pedem para
recarregar. Nada de `.gs`.

**v7.0.1 — LACRE:** só o site (a abertura animada do histórico depois de uma
atualização). Publique `js/app.js`, `js/ui.js`, `js/versao.js`, `css/layout.css`
e `css/modern20/layout.css`. Nada de `.gs`.

**v7.0.0 — CARNIFICINA:** BRUTAL — Corte Rápido como sistema completo.
**Crie** o arquivo `Brutal` no Apps Script com `backend/Brutal.gs`, **troque**
`Sistemas.gs` (o sistema no registro), `Dados.gs` (a aba `CAMPANHA_BRUTAL`) e
`Campanhas.gs` (a parte `brutal` da sincronia), rode **`setupRama()`** uma vez
(cria a aba; repetir não muda nada) e **crie uma versão nova da implantação**.
Publique o site — inclusive `js/brutal/`, `css/brutal.css`, `assets/brutal/`,
`assets/sistemas/brutal-capa*.webp`, `js/sistemas.js`, `js/api.js`,
`js/ficha.js`, `js/campanha-painel.js`, `js/paginas/personagens.js`,
`js/paginas/campanha.js`, `js/paginas/catalogo.js` e as páginas `personagens/`,
`ficha/` (que passa a carregar também `js/sincronia.js`), `campanha/` e
`catalogo/`. O schema da ficha sobe para 32 sem conversão: abas abertas na
versão anterior pedem para recarregar. Sem o `setupRama()`, só a Mesa da
Diretora recusa gravar (`instalacao_incompleta`); sem o `Brutal.gs` ou a versão
nova da implantação, ela responde `acao_desconhecida` (as fichas de BRUTAL
continuam abrindo, no treino).

**v6.13.0 — INSÍGNIA:** Evolução por Patentes calculada. Só o site: publique
`js/ordem/catalogo.js`, `js/ordem/regras.js`, `js/ordem/progressao.js`,
`js/ordem/aprendizado.js`, `js/ordem/opcionais.js`,
`js/ordem/telas/ficha-ordem.js`, `js/ordem/telas/ordem-criar.js`,
`js/ordem/telas/ordem-escolhas.js`, `js/ficha.js` (schema 31, sem conversão) e
`js/versao.js`. Nada de `.gs` nem `setupRama()`.

**v6.12.1 — GRAVURA:** só imagens. Publique os 70 `simbolo.png` novos em
`assets/rituais/op/` e `js/versao.js`. Nada de `.gs`.

**v6.12.0 — SUMÁRIO:** o Catálogo no lugar de Criaturas. **Troque**
`Vampiro.gs` (a cópia de `js/vampiro/catalogo.js` ganhou os itens do capítulo
Itens e as referências da mesa; nenhuma regra do servidor muda) e **crie uma
versão nova da implantação**; sem `setupRama()`. Publique a página nova `catalogo/` (com `js/paginas/catalogo.js`), `criaturas/index.html` e
`js/paginas/criaturas.js` (agora só encaminham para o Catálogo), `js/app.js`,
`js/paginas/homebrew.js`, `js/vampiro/catalogo.js` e `css/componentes.css`. Sem
mudança de schema nem de formato de registro.

**v6.11.0 — SINETE:** só o site (símbolos dos rituais). Publique a pasta nova
`assets/rituais/` inteira, `js/ordem/rituais.js`, `js/ui.js`, `js/ficha.js`,
`js/paginas/ficha-rituais.js`, `js/paginas/ficha-rituais-biblioteca.js`,
`js/paginas/homebrew.js`, `css/tokens.css`, `css/componentes.css`,
`css/modern20/componentes.css`, `css/densidade.css` e `css/homebrew.css`.
Nada de `.gs`.

**v6.10.0 — FICHEIRO:** só o site (o Homebrew reorganizado). Publique
`js/paginas/homebrew.js`, os arquivos novos `css/homebrew.css` e
`css/modern20/homebrew.css`, `homebrew/index.html`, `css/densidade.css`,
`css/modern20/densidade.css`, `js/paginas/homebrew-criatura.js` e os dois
`componentes.css`. Nada de `.gs`.

**v6.9.0 — ESCOLTA:** Arquivos Secretos 9: Hell Hunters como suplemento de
Ordem. **Troque** `Sistemas.gs` (o suplemento `ordem.as9` no cadastro) e
`Campanhas.gs` (o AS9 como fonte de criatura) e **crie uma versão nova da
implantação**. Sem `setupRama()`: nada de aba nova. Publique o site — inclusive
os arquivos novos `js/ordem/arquivo9.js` e `js/ordem/telas/ficha-arquivo9.js`,
as capas `assets/sistemas/ordem-as9-capa*.webp`, as imagens
`assets/criaturas/as9/` e as páginas `ficha/`, `criaturas/`, `homebrew/` e
`perfil/`, que passam a carregá-los. O schema da ficha sobe para 30 sem
conversão (abas abertas na versão anterior pedem para recarregar).

**v6.8.0 — VIVEIRO:** criaturas de Oblívio, Vampiro e Goblins no Homebrew.
**Troque** `Codigo.gs` (o resumo da criatura passa a dizer o sistema dela) e
**crie uma versão nova da implantação**; sem `setupRama()`. Publique o site —
inclusive o arquivo novo `js/paginas/homebrew-criatura-sistemas.js`,
`js/criaturas.js`, `js/criatura-painel.js`, `js/paginas/homebrew.js`,
`js/paginas/homebrew-criatura.js`, `js/paginas/criaturas-biblioteca.js`,
`js/api.js`, `homebrew/index.html` e os dois `componentes.css`. Sem o
`Codigo.gs` novo, o site ainda recusa usar essas criaturas no combate (confere
ao ler a ficha), mas elas aparecem na lista do seletor.

**v6.7.0 — PRANCHETA:** só o site (a ficha de criatura de cada sistema).
Publique `js/criatura-painel.js`, o arquivo novo `js/fichas-nativas.js`,
`js/paginas/criaturas.js`, `criaturas/index.html`, `css/componentes.css` e
`css/modern20/componentes.css`. Nada de `.gs`.

**v6.6.2 — LOMBADA:** só o site: publique `criaturas/index.html`,
`js/paginas/criaturas.js`, `css/componentes.css` e `css/modern20/componentes.css`
(a estante de sistemas na página Criaturas). Nada de `.gs`.

**v6.6.1 — AMPULHETA:** só o site: publique `js/ordem/telas/ficha-arquivo3.js`
(o painel do AS3 só quando serve à ficha). Nada de `.gs`.

**v6.6.0 — ALCATEIA:** página Criaturas e pedido de acesso no login.
**Troque** `Feedback.gs` (a ação pública `solicitar_acesso`, pelo mesmo
`RAMA_FEEDBACK_WEBHOOK` do feedback) e **crie uma versão nova da implantação**.
Sem `setupRama()`. Publique o site — inclusive a página nova `criaturas/`,
`js/paginas/criaturas.js`, `js/geradores-criaturas.js`,
`js/paginas/criaturas-biblioteca.js`, `js/paginas/homebrew.js`, `js/app.js`,
`js/auth.js`, `js/api.js`, `css/componentes.css` e as páginas `homebrew/`,
`campanha/` e `ficha/`. Sem mudança de schema. Com o webhook ausente, o pedido de
acesso responde "indisponível" e nada sai; os pedidos chegam ao canal do
feedback, e a conta é criada à mão com `criarUsuario(usuario, nome, senha)`.

**v6.5.0 — MEMBRANA:** Arquivos Secretos 7 como suplemento de Ordem.
**Troque** `Sistemas.gs` (o suplemento `ordem.as7` no cadastro) e
`Campanhas.gs` (o AS7 como fonte de criatura e o piso de PV ao trocar de forma
na ocorrência) e **crie uma versão nova da implantação**. Sem `setupRama()`:
nada de aba nova. Publique o site — inclusive os arquivos novos
`js/ordem/arquivo7.js`, `js/ordem/telas/ficha-arquivo7.js`,
`js/ordem/criaturas-as7.js`, as capas `assets/sistemas/ordem-as7-capa*.webp` e
as imagens `assets/criaturas/as7/`, e as páginas `ficha/`, `campanha/`,
`homebrew/` e `perfil/`, que passam a carregá-los. O schema da ficha sobe para
29 sem conversão (abas abertas na versão anterior pedem para recarregar).

**v6.4.1 — AQUARELA:** só o site: publique `css/ficha.css` (cores dos recursos no
Legacy). Nada de `.gs`.

**v6.4.0 — PENTAGRAMA:** só o site (a ficha de Ordem reorganizada). Publique
`js/ordem/telas/ficha-ordem.js`, `js/paginas/ficha.js`,
`js/paginas/ficha-inventario.js`, `js/sistemas.js` e as folhas
`css/ficha.css`, `css/modern20/ficha.css` e `css/densidade.css`. Nada de `.gs`,
sem `setupRama()` e sem mudança de schema.

**v6.3.1 — PAVIO:** só o site (a tela de carregamento). Publique `js/ui.js`,
`js/auth.js` e as folhas `css/componentes.css`, `css/layout.css` e os pares do
Modern20. Nada de `.gs`.

**v6.3.0 — VITRAL:** só o site (a Home renovada). Publique o site — inclusive
`index.html`, `js/paginas/home.js` e `css/home.css`. Nada de `.gs`.

**v6.2.0 — APENDICE:** os Extras de Ordem viram suplemento habilitável.
**Troque** `Sistemas.gs` (o cadastro) e crie uma versão nova da implantação;
publique o site — inclusive `js/suplementos.js` e
`assets/sistemas/ordem-extra-capa*.webp`. Sem `setupRama()`.

**v6.1.0 — ESTANTE:** suplementos habilitáveis. **Troque** `Sistemas.gs` (o
cadastro dos suplementos e a trava das ferramentas), `Campanhas.gs` (a escolha
da campanha) e `Ordem.gs` (Hexatombe, Hacking, Perigos e Sincronia conferem o
suplemento) e **crie uma versão nova da implantação**. Sem `setupRama()`: nada
de aba nova. Publique o site — inclusive `js/suplementos.js`,
`js/ordem/fontes-em-uso.js`, `assets/sistemas/ordem-*-capa*.webp` e as páginas
`personagens/`, `ficha/` e `campanha/`. O schema da ficha sobe para 28 sem
conversão (fichas antigas ficam com todos os suplementos ligados).

**v6.0.0 — ESTOPIM:** Malditos Goblins (3ª edição) como sistema completo.
**Crie** o arquivo `Goblins` no Apps Script com `backend/Goblins.gs`, **troque**
`Sistemas.gs` (o sistema no registro), `Dados.gs` (a aba `CAMPANHA_GOBLINS`) e
`Campanhas.gs` (a parte `goblins` da sincronia), rode **`setupRama()`** uma vez
(cria a aba; repetir não muda nada) e **crie uma versão nova da implantação**.
Publique o site — inclusive `js/goblins/`, `css/goblins.css`,
`css/modern20/goblins.css`, `assets/sistemas/goblins-capa*.webp` e as páginas
`personagens/`, `ficha/` e `campanha/`, que passam a carregá-los. O schema da
ficha sobe para 27 sem conversão: abas abertas na versão anterior pedem para
recarregar. Sem o `setupRama()`, só o Covil recusa gravar
(`instalacao_incompleta`); sem o `Goblins.gs` ou a versão nova da implantação,
o Covil responde `acao_desconhecida`.

**v5.4.0 — MANUAL:** só o site (a consulta dos usos das perícias de Ordem).
Publique o site — inclusive `js/ordem/pericias-usos.js`,
`js/ordem/telas/pericia-consulta.js` e `ficha/index.html`. Nada de `.gs`.

**v5.3.0 — PANACEA:** publique o site (inclusive `js/ordem/arquivo6.js`,
`js/ordem/telas/ficha-arquivo6.js` e `assets/criaturas/as6/`) e atualize
`backend/Campanhas.gs` (aceita o id `as6.criatura.*` no retrato do combate),
criando uma versão nova da implantação. Sem `setupRama()`.

**v5.2.0 — ADENSAR:** só o site (a densidade da interface). Publique o site —
inclusive `js/densidade.js`, `css/densidade.css`, `css/modern20/densidade.css` e
as sete páginas `index.html`, que passam a carregá-los. Nada de `.gs`, versão da
implantação ou `setupRama()`: a densidade fica só no navegador.

**v5.1.0 — MARCADOR:** só o site (a origem Revoltado, a fonte Extra e a fonte
corrigida de Barganha Insana). Publique o site; não precisa trocar `.gs`, criar
versão da implantação nem rodar `setupRama()`. Nada é convertido: uma ficha com
Barganha Insana continua com o mesmo ritual e passa a mostrar a fonte Extra.

**v5.0.0 — LINHAGEM:** Vampiro: A Máscara (V5) como sistema completo. **Crie**
o arquivo `Vampiro` no Apps Script com `backend/Vampiro.gs`, **troque**
`Sistemas.gs` (o registro ganha `vampiro`), `Dados.gs` (a aba nova) e
`Campanhas.gs` (a parte `vampiro` da sincronia), rode **`setupRama()`** uma vez
(cria a aba `CAMPANHA_VAMPIRO`; repetir é seguro e não apaga nada) e crie uma
**nova versão** da implantação; só então publique o site — inclusive as pastas
novas `js/vampiro/` e `js/vampiro/telas/`, `css/vampiro.css`,
`css/modern20/vampiro.css`, as capas `assets/sistemas/vampiro-capa.webp` e
`vampiro-capa-pequena.webp`, e `ficha/`, `personagens/` e `campanha/index.html`,
que passam a carregá-los. O `Codigo.gs` não muda por causa do Vampiro. Nada
existente é convertido: as fichas passam ao schema 25 na primeira gravação, sem
mudar de forma; abas abertas na versão anterior recusam fichas 25 e pedem para
recarregar. Sem o `setupRama()`, só a crônica recusa gravar
(`instalacao_incompleta`); sem o `Vampiro.gs` ou sem a versão nova da
implantação, a aba Crônica não acha `ler_vampiro` e uma campanha não pode ser
criada como Vampiro (o servidor velho não conhece o sistema).

**v4.0.0 — ALICERCE:** a plataforma separada dos sistemas. **Crie** três
arquivos no Apps Script — `Sistemas` (`backend/Sistemas.gs`), `Ordem`
(`backend/Ordem.gs`) e `Universal` (`backend/Universal.gs`) —, **troque**
`Codigo.gs`, `Campanhas.gs` e `Oblivio.gs` e crie uma **nova versão** da
implantação; só então publique o site, inclusive as pastas novas
`js/ordem/telas/` e `js/oblivio/telas/` (as telas de Ordem e de Oblívio saíram de
`js/paginas/`) e todas as páginas `index.html`, que passam a carregar
`js/sistemas.js` logo depois de `js/util.js`. **Não precisa de `setupRama()`**:
nenhuma aba ou coluna nova — o sistema da campanha fica no `dadosJson` dela. O
`Dados.gs` não muda. Nada é convertido: fichas e campanhas existentes continuam
como estão. Uma campanha anterior à v4.0 não diz o sistema e segue a regra de
compatibilidade (Ordem Paranormal; Oblívio se a mesa da v3.0 estava ligada nela);
o sistema fica escrito quando o mestre salvar as configurações dela. **Faltando o
`Sistemas.gs`**, gravar fichas e abrir campanhas responde erro —
`conferirInstalacao()` avisa. Sem a versão nova da implantação, o site novo não
consegue criar campanhas (o servidor velho não guarda o sistema) e a troca de
sistema avisa que o backend precisa ser atualizado.

**v3.0.0 — FAROL:** Oblívio como sistema completo. **Crie** o arquivo `Oblivio`
no Apps Script com `backend/Oblivio.gs`, **troque** `Dados.gs`, `Codigo.gs` e
`Campanhas.gs`, rode **`setupRama()`** uma vez (cria a aba `CAMPANHA_OBLIVIO`;
repetir é seguro e não apaga nada) e crie uma **nova versão** da implantação; só
então publique o site — inclusive as pastas novas `js/oblivio/` e
`assets/sistemas/`, os arquivos novos `js/capa-sistema.js`,
`js/oblivio/telas/oblivio-criar.js`, `js/oblivio/telas/oblivio-corpo.js`,
`js/oblivio/telas/ficha-oblivio.js`, `js/oblivio/telas/ficha-oblivio-jogo.js`,
`js/oblivio/telas/ficha-oblivio-mesa.js`, `js/oblivio/telas/campanha-oblivio.js`,
`css/oblivio.css` e `css/modern20/oblivio.css`, e `personagens/`, `ficha/` e
`campanha/index.html`, que passam a carregá-los. Nada existente é convertido:
fichas universais e de Ordem continuam como estão e passam ao schema 24 na
primeira gravação; abas abertas na versão anterior recusam fichas 24 e pedem para
recarregar. Sem o `setupRama()`, só a mesa de Oblívio recusa gravar
(`instalacao_incompleta`); sem o `Oblivio.gs` ou sem a versão nova da
implantação, a aba Oblívio da campanha não acha `ler_oblivio`.

**v2.50.0 — OUVIDORIA:** o Feedback do menu do agente. **Crie** o arquivo
`Feedback` no Apps Script com `backend/Feedback.gs`, **troque** o `Codigo.gs`
(ele anuncia a ação nova), adicione a propriedade **`RAMA_FEEDBACK_WEBHOOK`** com
a URL do webhook do Discord e crie uma **nova versão** da implantação (o passo a
passo está em "7. Feedback pelo Discord"). Publique o site — inclusive o arquivo
novo `js/feedback.js` e os sete `index.html`, que passam a carregá-lo. Sem
`setupRama()`, sem aba nova e sem migração. Com o site novo e o Apps Script
antigo, a janela abre e o envio explica que o servidor precisa ser atualizado;
sem a propriedade, que o feedback não está configurado.

**v2.49.2 — ARAUTO:** o Legacy volta a ser o estilo padrão, e a primeira página
aberta depois de uma atualização mostra o histórico de versões. **Troque** o
`Codigo.gs` (o padrão do estilo mora nele: com o antigo, a sessão de quem nunca
escolheu continua dizendo Modern20), crie uma **nova versão** da implantação e
publique `js/app.js`, `js/interface.js`, `js/tema-editor.js` e `js/versao.js`.
Sem `setupRama()` e sem migração; quem já gravou uma escolha fica com ela.

**v2.49.1 — RECATO:** só o site. Publique `js/app.js`, `js/tema-editor.js`,
`js/paginas/perfil.js`, `css/interface.css` e `js/versao.js`. Sem mudança no
Apps Script.

**v2.49.0 — ANVERSO:** a identidade visual Modern20, com o Legacy à escolha no
Perfil. **Troque** o `Codigo.gs` (ele passa a aceitar e devolver a preferência
`estiloInterface`), crie uma **nova versão** da implantação e publique o site
inteiro — inclusive a pasta nova `css/modern20/`, `css/interface.css` e
`js/interface.js`. Sem `setupRama()`, sem coluna nova e sem migração. Com o site
novo e o `Codigo.gs` antigo, tudo funciona: a escolha de estilo fica só no
aparelho, e o Perfil avisa que falta atualizar o Apps Script.

**v2.48.4 — LISTRA:** só o site (histórico de versões mais legível).
Publique o site; nada de `.gs`, versão da implantação nem `setupRama()`.

**v2.48.3 — PRATELEIRA:** só o site (aba Regras em categorias, com busca e filtro).
Publique o site; nada de `.gs`, versão da implantação nem `setupRama()`.

**v2.48.2 — DISJUNTOR:** Transmissão e benefícios de aliados viram regras
opcionais da ficha. **Troque** o `Campanhas.gs` (a Sincronia confere a regra nas
duas fichas), crie uma **nova versão** da implantação e publique o site. Sem
`setupRama()` e sem migração.

**v2.48.1 — AMÁLGAMA:** só o site (poderes de Intenção e Transmissão juntos em
Poderes paranormais). Nada de `.gs`, versão da implantação nem `setupRama()`.

**v2.48.0 — SINTONIA:** Arquivos Secretos 5. **Troque** `Dados.gs`, `Codigo.gs` e
`Campanhas.gs`, rode **`setupRama()`** uma vez (cria a aba `CAMPANHA_PERIGOS`;
repetir é seguro e não apaga nada), crie uma **nova versão** da implantação e só
então publique o site. Nada existente é convertido: fichas antigas abrem com o
estado do AS5 vazio e passam ao schema 23 na primeira gravação. Sem o
`setupRama()`, só os perigos complexos recusam gravar (`instalacao_incompleta`);
sem a versão nova da implantação, a Sincronia Conectiva não acha
`sincronia_operar`. Abas abertas na versão anterior recusam fichas 23 e pedem para
recarregar.

**v2.47.0 — COMUTADOR:** só o site (Hexatombe e Hacking opcionais por campanha,
em Configurações → Mecânicas opcionais). Nada de `.gs`, versão da implantação nem
`setupRama()`.

**v2.46.0 — ENXUTO:** desempenho. Troque `Dados.gs`, `Codigo.gs` e `Campanhas.gs`
no Apps Script, crie uma versão nova da implantação e publique o site. Não há aba,
coluna nem formato novo: `setupRama()` não é necessário, e nenhuma ficha é migrada.
Opcional — leituras em lote: no editor, **Serviços** → **Google Sheets API** (v4,
identificador `Sheets`) → **Adicionar**, e crie a versão da implantação depois
disso (o Google pode pedir autorização de novo). Sem o serviço, tudo funciona pelo
caminho de sempre; com ele ligado, a Script Property `RAMA_SHEETS_API` = `0`
desliga sem mexer na implantação. Ver [docs/PERFORMANCE.md](docs/PERFORMANCE.md),
"Leituras em lote — como ligar" e "Validar numa implantação".

**v2.45.0 — BALUARTE:** só o site (campos da Defesa na ficha universal). Nada de
`.gs` nem `setupRama()`. Abas abertas na versão anterior recusam fichas 22 e pedem
para recarregar.

**v2.44.0 — CHAVEIRO:** compartilhamento de fichas. Troque `Codigo.gs`,
`Campanhas.gs` e `Dados.gs` no Apps Script, rode `setupRama()` uma vez (cria a aba
`PERSONAGENS_ACESSOS`; rodar de novo não muda nada), crie uma versão nova da
implantação e publique o site. Nenhuma ficha é migrada. Com o site novo e o
servidor antigo, a aba “Compartilhados comigo” diz que o servidor precisa ser
atualizado e o resto funciona como antes.

**v2.43.0 — ÁBACO:** só o site (fórmulas nas perícias da ficha universal).
Publique o site; nada de `.gs` nem `setupRama()`. Abas abertas na versão anterior
recusam fichas 21 e pedem para recarregar.

**v2.42.0 — FILEIRA:** só o site (a ordem das perícias da ficha universal).
Publique o site; nada de `.gs` nem `setupRama()`. Abas abertas na versão anterior
recusam fichas 20 e pedem para recarregar.

**v2.41.0 — PENHOR:** só o site (o ritual Barganha Insana). Publique o site; não
precisa trocar `.gs`, criar versão da implantação nem rodar `setupRama()`. Abas
abertas na versão anterior recusam fichas 19 e pedem para recarregar.

**v2.40.1 — FRISO:** só o site (o fundo dos temas de dados se repete nas laterais
quando falta largura). Publique o site; trocar o `Codigo.gs` é opcional — mudou só
um comentário na cópia do catálogo.

**v2.40.0 — SILHUETA:** temas de dados. **Troque** `Codigo.gs`, `Campanhas.gs` e
`Dados.gs`, rode **`setupRama()`** (cria `DESBLOQUEIOS`, `CODIGOS_RESGATE` e
`RESGATES`; repetir é seguro), crie uma **nova versão** da implantação e só então
publique o site (com a pasta `assets/dados/`). Os códigos são cadastrados pelo
editor: `cadastrarCodigo('MEU-CODIGO', ['sigilo-violeta'])`; `desativarCodigo` para
encerrar sem tirar o que já foi concedido. Criar um tema novo, exportar os assets e
registrar no catálogo: `assets/dados/modelo/LEIA-ME.md`. Sem o `setupRama()`, o
resgate responde `instalacao_incompleta` e o resto funciona com o dado padrão.

**v2.39.0 — ESCANINHO:** só o site (aba Regras em gavetas). Publique o site; não
precisa trocar `.gs`, criar versão da implantação nem rodar `setupRama()`.

**v2.38.0 — SIMULACRO:** Arquivos Secretos 4. **Troque** `Codigo.gs`,
`Campanhas.gs` e `Dados.gs`, rode **`setupRama()`** (cria a aba
`CAMPANHA_HACKING`; repetir é seguro e não apaga nada), crie uma **nova versão**
da implantação e só então publique o site. Nada existente é convertido: fichas
antigas abrem com o estado do AS4 vazio e passam ao schema 17 na primeira
gravação. Sem o `setupRama()`, só a regra de Hacking recusa gravar
(`instalacao_incompleta`); o resto funciona. Abas abertas na versão anterior
recusam fichas 17 e pedem para recarregar.

**v2.37.0 — PALETA:** **troque** o `Codigo.gs` (o servidor deixa as cores de
Ordem Paranormal só no tema das fichas de Ordem) e crie uma **nova versão** da
implantação; publique o site. Sem `setupRama()`. Exportar e importar temas é só
do site. Quem ainda não implantou a v2.36.0 faz as duas de uma vez: basta o
`Codigo.gs` desta versão.

**v2.36.0 — MATIZ:** **troque** o `Codigo.gs` (o servidor passa a aceitar e
validar os temas da conta e a sanear o tema de cada ficha) e crie uma **nova
versão** da implantação; publique o site. Não precisa de `setupRama()` nem de
coluna nova: os temas da conta moram em `PERFIS.preferenciasJson` e o da ficha
dentro da própria ficha. Sem a troca, o servidor antigo recusa salvar temas
personalizados da conta (o editor diz que não salvou) e Sistema, Claro e Escuro
seguem funcionando; o tema das fichas funciona, mas sem a segunda conferência do
servidor e sem a proteção contra abas antigas.

**v2.35.0 — VITRINE:** **troque** o `Codigo.gs` (o servidor passa a aceitar e a
devolver a preferência `exibicaoPastas`) e crie uma **nova versão** da
implantação; publique o site. Não precisa de `setupRama()` nem de coluna nova:
a preferência mora em `PERFIS.preferenciasJson`, que já existe. Sem a troca, a
exibição em Ícones funciona, mas fica guardada só no aparelho, e a página avisa.

**v2.34.2 — CONTRAPROVA:** só o site muda; publique o site.

**v2.34.1 — BAGAGEM:** troque o `Cris.gs` e crie uma **nova versão** da
implantação; publique o site.

**v2.34.0 — TRASLADO:** importação de fichas públicas do CRIS. **Acrescente** o
arquivo novo `Cris.gs` ao projeto do Apps Script e **troque** o `Codigo.gs` (o
roteador passa a perguntar por `rotasDoCris()`); crie uma **nova versão** da
implantação e publique o site. Não precisa de `setupRama()` nem de aba nova. O
manifesto (`appsscript.json`) já declara `script.external_request`, a permissão
do `UrlFetchApp`; se o editor pedir autorização ao salvar ou implantar, aceite.
Sem o `Cris.gs`, o botão "Importar do CRIS" explica que o servidor precisa ser
atualizado — o resto funciona igual.

**v2.33.0 — PICADEIRO:** Arquivos Secretos 3. Troque o `Campanhas.gs` (modo
Hexatombe com trocas e obras; formas que somam PV atuais) e crie uma **nova versão**
da implantação; publique o site. Não precisa de `setupRama()` (nenhuma aba ou
coluna nova). Fichas antigas abrem iguais: tudo do AS3 começa desligado.

**v2.31.0 — CONSENTIMENTO:** as mecânicas do Hexatombe viram regras opcionais
da ficha. Troque o `Campanhas.gs` e crie uma nova versão da implantação; publique o
site. Não precisa de `setupRama()`. Fichas da v2.30.0 mantêm os dados, sem
efeito até a regra ser ligada na aba Regras.

**v2.30.0 — ESTIGMA:** Arquivos Secretos 2 e o modo Hexatombe. Troque os três
`.gs`, rode **`setupRama()`** (cria a aba `CAMPANHA_HEXATOMBE`), crie uma **nova
versão** da implantação e só então publique o site. Nada existente é convertido.
Sem o `setupRama()`, só o modo Hexatombe recusa gravar (`instalacao_incompleta`);
o resto funciona.

**v2.29.0 — MÁCULA:** conteúdo do Arquivos Secretos 1. Publique o site. No
backend, só o `Campanhas.gs` mudou (uma linha, para o retrato das ameaças do AS1
no painel do turno): troque-o e crie uma nova versão da implantação. Não precisa
de `setupRama()`.

**v2.28.1 — AMPLITUDE:** GIF animado de até **50 KB**. Troque os três `.gs`, rode
**`setupRama()`** (colunas `imagemCont` nas abas de imagem e `avatarCont` em
`PERFIS`), crie uma nova versão da implantação e publique o site. Um GIF de 50 KB
não cabe numa célula do Google; o servidor guarda a imagem em até duas.

**v2.28.0 — BESTIÁRIO:** criaturas de Ordem Paranormal, biblioteca e combate
em blocos. Troque os três `.gs`, rode **`setupRama()`** (cria a aba
`CAMPANHA_COMBATES_BLOCOS` e a coluna `CAMPANHA_COMBATES.armazenamento`), crie uma
**nova versão** da implantação e só então publique o site. Combates, fichas,
aliados e criaturas existentes não são convertidos. Sem o `setupRama()`, um
combate que passe do limite de uma célula é recusado com `instalacao_incompleta`
— nada é gravado pela metade; os menores continuam funcionando.


**v2.24.1 — PULSO:** GIFs mantêm a animação em todos os seletores de imagem:
personagens, criaturas, aliados, avatar, documentos e capa da campanha. Publique
o site e atualize `Campanhas.gs` na implantação do Apps Script para aceitar capas
GIF. Sem novas abas/colunas ou mudança do schema 14.

O GIF é guardado integralmente: até **29.982 bytes** (aprox. 29 KB), para caber nos
40.000 caracteres do processamento atual. GIFs maiores são recusados com aviso,
sem substituir a imagem anterior. Não há compressão animada automática. Fotos
estáticas mantêm compressão/recorte; GIFs conservam dimensões e animação originais
e são enquadrados pela exibição. Capas GIF usam centro da imagem, sem editor de
recorte, e aceitam até 4096 px em cada dimensão.

Teste em `testes/imagens.html` ou com
`node testes/imagens-interface.mjs /caminho/do/pacote/playwright` (opcionalmente
`RAMA_CHROME` indicando um Chrome instalado). A suíte do backend também verifica
os bytes dos GIFs após gravar/ler todos os tipos de imagem e as permissões.

**v2.24.0 — CONFLUÊNCIA:** módulos configuráveis na universal, novas universais
sem perícias, nome de Ordem editável e Aliados nos dois modelos. Schema 14:
fichas antigas mantêm os módulos habilitados e todos os dados existentes.

Publique os arquivos do site e atualize **`backend/Campanhas.gs`** no Apps Script,
criando uma nova versão da implantação existente, para o combate consultar nomes
atuais. Sem novas abas/colunas; não é necessário rodar `setupRama()` se a instalação
já estava na v2.23. Não foi feita publicação automática.

Aliados usam o modelo/editor de criaturas, imagens comprimidas e blocos da ficha,
com revisão e conciliação. Cópias são independentes; o original privado alheio
continua bloqueado no servidor. Não há entrada automática no combate. O limite
existente de 1.000.000 de caracteres por ficha inclui aliados/imagens; erros não truncam dados.

As suítes existentes incluem os casos novos. Teste de interface com Playwright:

```sh
node testes/aliados-interface.mjs /caminho/do/pacote/playwright
```

`RAMA_CHROME` pode indicar um executável instalado. O teste intercepta a API e
usa dados fictícios, sem acessar o Apps Script real. Exercita os dois modelos
em 1280 e 390 px. O simulador cobre autorização, revisão, imagens maiores que uma
célula e nomes no combate. Esses testes não substituem conferir a implantação Google.

Verificação local desta entrega (01/10/2026, v2.27): **2.288** verificações de
modelos, **1.075** do backend simulado, **228** de transporte/fila, **52** do tema,
**35** das pastas e **40** da geometria do editor de imagem, no Deno; no navegador,
com o servidor simulado e dados fictícios, `testes/` (2.288), editor de imagem
(48), imagens (19), bibliotecas (171) e janelas (21), todas passando. O editor foi
exercitado em todos os pontos de envio — avatar, foto na criação e na ficha,
criatura, aliado, capa (estática e GIF) e documento — em 1024 e 375 px, nos dois
temas. `testes/imagens-interface.mjs` e `aliados-interface.mjs` (Playwright)
foram ajustados aos rótulos novos, mas não rodaram aqui (sem Node). Nenhuma
planilha real foi alterada; isso não substitui conferir a implantação Google.

Cole a versão nova no editor do Apps Script e faça **Implantar → Gerenciar
implantações → editar (lápis) → Versão: Nova versão**. Editar a implantação
existente mantém a mesma URL; criar uma implantação nova gera outra URL e
exigiria mexer no `config.js`.

Se a atualização acrescentar abas ou colunas, rode `setupRama()` de novo. Ele
cria só o que falta e nunca apaga o que existe.

**Atualizando para a v2.15 (a ficha em blocos)**, nesta ordem:

1. cole os três `.gs` novos no editor do Apps Script;
2. rode **`setupRama()`** — cria a aba `PERSONAGENS_BLOCOS`, a coluna
   `armazenamento` no fim de `PERSONAGENS` e o formato texto do conteúdo dos
   blocos. Não converte ficha nenhuma: cada ficha passa para blocos sozinha, na
   próxima gravação. O relatório diz quantas já estão em blocos;
3. rode `conferirInstalacao()` — tem de terminar sem pendências;
4. **Implantar → Gerenciar implantações → editar → Versão: Nova versão**;
5. publique o site.

**Atualizando para a v2.16 (o painel sem abrir ficha)**, na mesma ordem: cole os
três `.gs`, rode **`setupRama()`** (que acrescenta a coluna `resumo` em
`PERSONAGENS`), rode `conferirInstalacao()`, crie a **Nova versão** da implantação
e publique o site. Nenhuma ficha é convertida: cada uma ganha a projeção do painel
na próxima gravação, e até lá o painel a remonta como fazia antes. Para resolver em
lote, sem esperar, rode `reconstruirResumos()` quantas vezes ele pedir — ele
trabalha em lotes de 25 e diz quantas faltam.

O site e o servidor desta versão mudam juntos duas respostas: as listagens passam a
mandar a VERSÃO da foto e do avatar em vez da imagem, e o histórico pagina por
cursor. Um site antigo contra o servidor novo mostra as iniciais no lugar das fotos
e um "Carregar mais" que repete a primeira página; um site novo contra o servidor
antigo mostra as fotos normalmente (ele as manda embutidas) e pagina como antes.
Publicar os dois na mesma janela evita as duas coisas.

**Atualizando para a v2.17 (o aprendizado de rituais): só o site.** Esta versão
não toca no backend — nenhum `.gs` mudou, não há `setupRama()` a rodar e não há
implantação nova a criar. O que ela acrescenta mora na ficha, dentro de
`ordem.escolhas`, e o servidor guarda isso como já guardava o resto. Um site
antigo abrindo uma ficha da v2.17 mostra os rituais e ignora os vínculos, sem
apagá-los; nenhuma ficha é convertida e o `schemaVersion` não muda.

**Atualizando para a v2.18 (o seletor de rituais e as aquisições): só o site.**
Nenhum `.gs` mudou, não há `setupRama()` a rodar nem implantação nova a criar. O
`schemaVersion` sobe de 8 para 9 **sem converter nada**: uma ficha 8 abre igual, e
passa a 9 na próxima gravação. A subida existe porque a v2.18 guarda um campo novo
no bloco de Ordem (`registrosDeRitual`) e uma troca de Aprender Ritual mais funda do
que a v2.17 lia — uma aba ainda aberta na versão anterior descartaria os dois ao
gravar. Com o schema 9, essa aba recusa a ficha e pede para recarregar; nada se
perde. Depois de publicar, peça a quem estiver com a ficha aberta para recarregar
a página.

**Atualizando para a v2.27 (editor de recorte de imagens): só o site.** Nenhum
`.gs` mudou, não há `setupRama()` nem implantação nova. Os limites de imagem são os
mesmos (40.000 caracteres por imagem; GIF original até ~29 KB) e o servidor
continua conferindo formato e tamanho.

**Atualizando para a v2.26 (pastas e sistemas em Personagens): backend, planilha e
site.** Mudaram `Dados.gs` (duas abas novas) e `Codigo.gs` (as ações `criar_pasta`,
`renomear_pasta`, `excluir_pasta`, `mover_personagem` e o sistema e a pasta na
listagem). Cole os três `.gs` no editor, **rode `setupRama()`** — ele cria as abas
`PASTAS` e `PERSONAGENS_ORGANIZACAO` sem tocar nas outras —, faça **Implantar →
Gerenciar implantações → editar (lápis) → Versão: Nova versão** e publique o site.
Nenhuma ficha é convertida: todas começam em "Sem pasta", e o sistema de cada uma é
lido uma vez e anotado no índice na primeira listagem da conta (até 25 por
listagem). Para fazer isso de uma vez, rode `indexarPersonagens()` no editor
(opcional, repetível). Com o site novo e o backend antigo, a lista aparece completa,
sem pastas, com um aviso; sem o `setupRama()`, a lista mostra os sistemas e avisa
que as pastas dependem da planilha.

**Atualizando para a v2.25 (tema claro e escuro): backend e site.** Mudou
`Codigo.gs`: o login e a `sessao` passam a devolver `agente.preferencias.tema`, e o
`salvar_perfil` grava preferências por remendo, com validação. **Sem aba nem coluna
nova** — o tema mora em `PERFIS.preferenciasJson`, que já existia, e **não é preciso
rodar `setupRama()`**. Cole os três `.gs` no editor, faça **Implantar → Gerenciar
implantações → editar (lápis) → Versão: Nova versão** (a URL continua a mesma) e
publique o site. Com o site novo e o backend antigo, o tema segue o aparelho e a
escolha no Perfil avisa que não foi salva na conta — nada se perde.

**Atualizando para a v2.23 (origens do Sobrevivendo ao Horror): só o site.** O
backend não mudou. Publique o site e peça a quem estiver com uma ficha aberta para
recarregar (o schema subiu para 13).

**Atualizando para a v2.21 (Mundano e Sobrevivente): backend e site.** Mudou
`Campanhas.gs`: o resumo que os colegas recebem traz o estágio do Sobrevivente.
Sem aba nem coluna nova — **não é preciso rodar `setupRama()`**. Cole os três
`.gs`, crie uma **nova versão** da implantação, publique o site e peça a quem
estiver com uma ficha aberta para recarregar (o schema subiu para 12).

**Atualizando para a v2.20 (efeitos, munição e componentes): backend e site.**
Mudou `Campanhas.gs`: as ações `efeito_personagem` (aplicar, renovar e encerrar
condições e efeitos, com a permissão conferida no servidor) e `ler_imagem_do_turno`,
a contagem da duração dos efeitos pelos turnos do combate e a opção de vida das
criaturas. Não há aba nem coluna nova — **não é preciso rodar `setupRama()`**. Cole os
três `.gs`, crie uma **nova versão** da implantação, publique o site e peça a quem
estiver com uma ficha aberta para recarregar (o schema subiu para 11; uma aba antiga
recusa a ficha em vez de descartar os campos novos).

**Atualizando para a v2.19 (condições e organização): backend e site.** Mudaram
`Codigo.gs` e `Campanhas.gs`: o lote do combate passa a contar o início de turno
nas fichas, o resumo de recursos aceita PD e o ajuste rápido também. Não há aba nem
coluna nova, então **não é preciso rodar `setupRama()`**:

1. cole os três `.gs` (sempre juntos) no editor do Apps Script;
2. **Implantar → Gerenciar implantações → editar → Versão: Nova versão**;
3. publique o site;
4. peça a quem estiver com uma ficha aberta para recarregar a página.

O `schemaVersion` sobe de 9 para 10 **sem converter nada** (o bloco de Ordem ganhou
`condicoes`, `recursos.pd` e preferências novas de organização): uma ficha 9 abre
igual e passa a 10 na próxima gravação, e uma aba ainda na v2.18 recusa a ficha em
vez de descartar os campos novos. Um site antigo diante do servidor novo continua
funcionando — só não manda condição nenhuma para contar. O site novo diante do
servidor antigo grava as fichas, mas o combate não conta turnos, o resumo com PD
não é aceito (o painel fica com o anterior) e o ajuste rápido de PD é recusado —
por isso o servidor vai primeiro.

Sem o passo 2 da v2.15, as fichas antigas continuam abrindo, mas nenhuma ficha salva
(`instalacao_incompleta`) — nada é gravado pela metade. **Não volte a implantação
para uma versão anterior à v2.15** sem necessidade: a versão antiga não sabe abrir
as fichas que já estão em blocos (o site mostra que o servidor precisa ser
atualizado). O manifesto e os blocos sobrevivem à volta, e reimplantar a v2.15
devolve tudo — ver "Voltar a uma versão anterior do backend" em
[docs/DATABASE.md](docs/DATABASE.md). Para diagnosticar ou recuperar uma ficha:
`diagnosticarPersonagem(id)`, `restaurarGeracaoAnterior(id)`,
`reconstruirResumos()` e `limparBlocosOrfaos()`, no editor. Para medir o que está
custando caro numa implantação de verdade, `ligarDiagnostico()` e
`desligarDiagnostico()` — ver [docs/PERFORMANCE.md](docs/PERFORMANCE.md).

Troque sempre **os três `.gs` juntos** (`Dados.gs`, `Codigo.gs`, `Campanhas.gs`):
eles se chamam entre si, e um arquivo de uma versão com os outros de outra pode
responder `instalacao_incompleta` ou pior. Publique o site **depois** da nova
versão do Apps Script: um site novo diante de um backend velho perde as ações que
ainda não existem lá.

---

## Senhas

Ficam **só** no Apps Script, e nunca em texto:

- derivadas com PBKDF2-HMAC-SHA256, sal por usuário e um *pepper* do servidor;
- o pepper vive nas Script Properties, **fora da planilha** — quem conseguir uma
  cópia do arquivo ainda não consegue testar senhas;
- a comparação é de tempo constante;
- oito tentativas erradas bloqueiam o usuário por 15 minutos.

`RAMA_ITERACOES` controla o custo. Rode **`medirDerivacao()`** para ver quanto
tempo o seu projeto leva; algo entre 300 ms e 1,5 s é um bom alvo. Menos protege
pouco, mais irrita quem entra.

Para trocar uma senha: `/conta senha` no console administrativo, ou
`trocarSenha('usuario', 'nova-senha')` no editor (apague a senha do editor depois). As
sessões daquele usuário são encerradas junto.

Para acrescentar alguém: `criarUsuario('login', 'Nome', 'senha')`. Para excluir, só pelo
`/conta excluir` do console: apagar a linha de `USUARIOS` à mão deixa as fichas, as campanhas e o
Homebrew da pessoa sem dono.

---

## Fontes

A identidade usa a família **PixelMplus**, que tem licença própria e **não
acompanha este repositório**. Sem ela o sistema cai na monoespaçada do sistema
operacional e continua inteiro — só muda a letra.

Para instalar, veja `assets/fonts/LEIA-ME.md`.

A ficha de Hora de Aventura usa a **Walter Turncoat** (Apache License 2.0), que já vem em
`assets/fonts/`, com a licença ao lado.

---

## Como o sistema se comporta

**Janelas.** Clicar no fundo, fora de uma janela, abre a confirmação "Fechar
janela?". "Voltar à janela" preserva o preenchimento; "Fechar janela" confirma o
fechamento e descarta o que ainda não foi salvo. A confirmação não fecha ao clicar
fora dela. Janelas que já exigem uma decisão continuam ignorando cliques no fundo.
Os botões de fechar/cancelar, a tecla Esc e o fechamento após salvar mantêm o
comportamento anterior. A proteção é compartilhada pelos formulários do site.

**Imagens.** Toda imagem que sobe passa pelo mesmo editor de recorte: avatar da
conta (prévia redonda, arquivo quadrado), foto do personagem na criação e na ficha,
criatura do Homebrew, aliado, capa da campanha (faixa 3:1) e imagem de documento
(inteira por padrão, ou recorte livre). Arraste a imagem, use o zoom (controle,
− e +, roda do mouse ou pinça) e as posições; a miniatura ao lado é exatamente o
arquivo que vai ser salvo. Nada é enviado nem substituído antes de **Usar imagem**:
num formulário ainda não salvo (criação de personagem, criatura, aliado) o recorte
só atualiza o rascunho; nos demais, o envio acontece com o editor aberto e uma
falha não perde o enquadramento. GIF animado vai como está (até ~29 KB) ou, por
escolha explícita, vira imagem estática recortada. Transparência é preservada
(WebP ou PNG, nunca fundo preto), e fotos de celular abrem na orientação certa.

**Pastas e sistemas (Personagens).** Cada conta organiza os seus personagens em
pastas próprias — uma ficha em no máximo uma pasta, e uma pasta pode misturar
sistemas. "Todos os personagens" mostra tudo, "Sem pasta" só o que não está
organizado, e abrir uma pasta restringe a lista a ela. Busca e filtro de sistema
atuam sobre o que está aberto; "Agrupar por sistema" só arruma o resultado em
grupos. Para mover: arraste o cartão pela alça (⠿) até uma pasta, ou toque na
alça / use "Mover para pasta…" no menu (teclado e celular). O cartão fica
"Movendo…" até o servidor confirmar. Excluir a pasta manda os personagens dela
para "Sem pasta", com confirmação; excluir personagem continua sendo outra ação.
A pasta aberta, o filtro e o agrupamento ficam no endereço da página.

**Exibição no celular: Abas ou Ícones.** A escolha fica ao lado do título
"Pastas" e é salva na conta, sem mexer no tema, na pasta aberta nem nos filtros
(no computador a escolha é outra: Abas ou Pastas laterais). **Abas** é a faixa de
sempre. **Ícones** é uma grade de pastas com os retratos (ou as iniciais) de até
quatro pessoas de dentro e a contagem no canto ("2 de 5" quando há busca ou
filtro de sistema). No Legacy as pastas são dossiês em pixel, com a contagem na
aba; no Modern20, pastas de canto redondo. Tocar numa pasta a abre num painel por cima, com os
personagens dela, o menu de cada um e as ações de renomear e excluir; fecha pelo
botão, por Esc ou tocando fora. Quem não está em pasta continua na página, em
lista, sob o título "Sem pasta". Para mover, arraste pela alça (⠿) até uma pasta
— de dentro do painel também — ou até "Sem pasta" para retirar; "Mover para
pasta…" continua no menu. Com muitas pastas, parte delas fica dobrada em "Mais N
pastas"; um arraste mostra todas enquanto dura.

**Por sistema.** No celular (nas Abas e nos Ícones) e nas Pastas laterais do
computador, um atalho por sistema mostra todos os personagens dele, de qualquer
pasta. É um filtro pronto, não uma pasta: não recebe arraste nem muda ninguém de
lugar. No celular é uma fileira com as capas dos livros; tocar de novo na capa
aberta volta à visão geral, e a fileira não aparece para quem tem um sistema só.
"Agrupar por sistema" existe só nas Abas e só arruma a lista.

**Voltar da ficha** devolve a página como estava: pasta ou sistema, busca e
posição da lista.

**A biblioteca de Homebrew.** Um gerenciador de arquivos, separado de Personagens e
dos Pacotes: pastas dentro de pastas (até 8 níveis), lista ou grade, ordem própria,
seleção de vários e busca por pasta, com subpastas ou em tudo. No computador há uma
árvore ao lado e um caminho clicável; no celular, uma pasta por vez. Mover é
arrastando, pelo menu, pela barra da seleção ou pelo teclado, e não muda conteúdo,
imagem, visibilidade nem datas. Excluir uma pasta pergunta: só ela (o conteúdo sobe um
nível, no lugar dela) ou ela e tudo o que há nela, com a lista do que sai antes de
confirmar. Se outra tela mudar algo nesse meio-tempo, nada sai: a janela diz o que mudou
e pergunta de novo. O que foi excluído não volta por um pedido atrasado.

**Favoritos.** A estrela em Públicas guarda uma referência ao original de outra
pessoa, que também pode ir para as suas pastas. Quem criou continua dono: se mudar, a
mudança aparece; se tornar privada ou excluir, o favorito vira "Criação indisponível".
Para mexer, copie para a sua biblioteca.

**Criaturas.** "+ Criatura" (combate), "Da biblioteca" (aliados) e "Catálogo de
criaturas" (Homebrew) abrem a mesma biblioteca: a aba **Ordem Paranormal** traz as
ameaças dos dois livros (com página) e a aba **Homebrew**, as suas e as públicas.
Busca e filtros se combinam — livro, natureza (paranormal, pessoa, animal),
elementos (qualquer um ou todos os marcados) e faixa de VD — e cada linha abre a
ficha completa para consulta antes de escolher. Escolher leva uma **cópia**: o
catálogo não é editável (copie para o Homebrew) e mudar uma ocorrência não muda o
modelo nem as outras. Na ficha de Ordem, os números já incluem os modificadores do
livro; "—" é "não se aplica", e "veja texto" é mostrado, nunca rolado. Rolar é
consulta + sorteio, nunca aplicação: ataques rolam um teste por ataque (×2 = dois)
com crítico pelo natural, o dano sai do cartão de cada acerto, por clique, e
dano de tipos diferentes mostra o total de cada tipo. Cada ocorrência guarda PV,
PE, fases, usos, marcadores, Enigma resolvido e uma anotação; resolver o Enigma
muda o que a mesa vê, sem apagar o valor de referência. Nada é descontado de
alvo nenhum, nenhuma condição é aplicada a outro ser e nenhum bloqueio ou esquiva
é rolado sozinho. O jogador vê a lista e a ordem do combate — nunca a ficha.

**Tema.** O padrão segue o tema do aparelho (`prefers-color-scheme`) e acompanha a
troca com o site aberto; aparelho que não informa fica no claro. No **Perfil**,
pelo lápis ao lado do avatar, dá para escolher Seguir o aparelho, Claro ou Escuro:
a tela troca na hora, sem recarregar nem perder o que estiver sendo editado, e a
escolha vai para a conta (vale em qualquer aparelho). Se a conta não guardar, o
editor diz e o rascunho continua aberto. Sem conta — no login,
por exemplo — vale o do aparelho; trocar de conta nunca herda o tema da anterior.
`js/tema.js` roda no `<head>`, antes do CSS, para a página não piscar no tema
errado. As duas paletas moram em `css/tokens.css`; fotos, capas, criaturas e cores
escolhidas por quem joga não são invertidas nem reescritas.

**Temas personalizáveis (v2.36).** O lápis ao lado de "Trocar avatar", no
Perfil ("Tema e estilo do site"), abre o editor do **tema da conta**: Seguir
o aparelho, os temas prontos Claro e Escuro (com amostras) e os seus temas —
criar a partir de um pronto ou de outro tema, dar nome, editar, duplicar e
excluir (excluir o que está em uso pede o substituto). O lápis ao lado de Normal/Edição, na ficha ("Personalizar
tema desta ficha"), abre o mesmo editor para o **tema daquela ficha**: Usar o
tema da conta (o padrão), Seguir o aparelho, Claro, Escuro, uma cópia de um tema
da conta ou um tema próprio. A ordem é sempre: tema da ficha → tema da conta →
aparelho. O editor tem categorias (fundo e superfícies, cabeçalho e seleções,
texto, botões, campos e foco, mensagens e destaque, sombras e efeitos) — todas
do site inteiro, sem nada de um sistema. Só no tema de uma ficha de Ordem aparece
a categoria a mais "Ordem Paranormal: elementos e graus". Há ainda opções avançadas recolhidas, seletor de cor com campo de
texto (o que não é cor é apontado e a cor anterior continua valendo),
transparência, gradiente linear ou radial com 2 a 8 pontos, restaurar uma
propriedade ou a categoria, uma prévia com os componentes de verdade e a
conferência de contraste (cada parte de um gradiente), com sugestões que só
entram num clique. Tudo é rascunho até Salvar/Aplicar: a página atrás mostra o
rascunho, a janela do editor fica sempre num tema legível, e Cancelar ou Esc
devolvem tudo como era. Um tema é dado (cores, transparência, gradientes), nunca
CSS: `js/tema-modelo.js` valida e é o único que gera as propriedades, e o
servidor valida de novo. Cada tema pode ser **exportado** como arquivo `.json`
(baixar ou copiar) e **importado** no tema do site ou no de uma ficha, nesta ou em
outra conta: a prévia mostra o tema e avisa o que ficou de fora (valores
inválidos, cores de um sistema que não é o do destino), e ele entra como tema
novo no rascunho do editor.

**Salvamento.** A tela muda na hora; o envio vai atrás, juntando alterações
seguidas num só POST (400 ms). Só uma gravação voa por vez — o que chegar
durante o voo entra na fila. O indicador diz sempre onde as coisas estão:
`Salvo`, `Salvando…`, `Alterações pendentes`, `Sem conexão`, `Erro ao salvar`,
`Conflito`.

**Conflito.** Cada registro tem uma revisão. Se ela mudou no servidor, a
gravação é recusada e o estado atual volta junto. O sistema compara três
versões — a última confirmada, a desta tela e a do servidor — e junta sozinho
tudo o que não se cruzou. Só o que os dois lados mudaram vira pergunta, com os
dois valores lado a lado. **Nada do que foi digitado desaparece.**

**Rede.** Leitura pode ser repetida (com espera crescente); gravação não, para
não duplicar registro. "Sem internet" e "o servidor recusou" são mensagens
diferentes, porque são problemas diferentes.

**Permissão.** O servidor confere o dono em **toda** leitura e **toda**
gravação. O `ownerId` nunca vem do pedido: é derivado da sessão. Trocar o id no
console não abre o registro de outra conta.

---

## Limitações conhecidas

- **Sistemas: o que a v4.0 não faz.** Trocar o sistema de uma campanha não
  converte fichas: uma ficha de outro sistema continua vinculada, com o cartão do
  sistema dela, mas sem as ferramentas de mesa da campanha. Uma ficha de um
  sistema que esta versão não conhece abre só para leitura. Os estilos de cada
  sistema ainda moram nas folhas comuns (`css/ficha.css`, `css/campanha.css`),
  com exceção de `css/oblivio.css`; a seção Rituais e as bibliotecas de itens e
  rituais são compartilhadas e acrescentam o que é de Ordem quando a ficha é de
  Ordem. Um sistema novo (por exemplo, Brutal) entra pelo registro e por um
  arquivo próprio no servidor e no site — ver `docs/SISTEMAS.md`; esta versão não
  traz nenhum sistema além de Ordem, Oblívio e Universal.
- **Oblívio: o que fica com a Testemunha.** As disputas específicas das Ameaças
  (Salto de Mola, Engolfar, Mão Leve…) aparecem com o texto e são conduzidas com
  as ferramentas de teste; a queda de atributo da Drenagem, o resultado de uma
  disputa contra uma Ameaça e as decisões que o livro deixa à mesa também. Uma
  ficha numa campanha joga no tempo da mesa; avulsa, no tempo dos botões da aba
  Estado. As lacunas do PDF (Ameaças de Jogo, Partida Solo, Equipamento
  Corrompido…) não foram inventadas. Ver `docs/OBLIVIO.md`.
- **Criaturas: o que fica com o mestre.** O R.A.M.A. não aplica dano, cura,
  condições nem resistências a outro ser, não decide alvos nem áreas e não zera
  usos por cena sozinho (há o contador e o botão). No crítico de um dano em
  várias partes, só os dados da primeira parte multiplicam. O modelo de espectro
  inesquecido (SAH p. 131) não é montado automaticamente — o catálogo traz a
  ficha de exemplo. As imagens das criaturas são provisórias até serem trocadas
  em `assets/criaturas/`.

- **O histórico de rolagens é lido inteiro do lado do servidor** antes de ser
  paginado. Para uma mesa isso é irrelevante; para dezenas de milhares de
  linhas, o mestre precisará limpar o histórico de vez em quando.
- **Um mestre só por campanha na interface.** O banco já guarda o papel por
  membro e aceita mais de um mestre, mas a tela não oferece promover ninguém.
- **Combate tem turno e rodada, e as condições contadas por turno.** Morrendo,
  enlouquecendo e a duração dos efeitos aplicados contam pelos turnos (v2.19,
  v2.20); não há grid, distância nem ações por turno.
- **Quando o jogador aplica um efeito pela própria ficha (v2.20)**, o momento da
  aplicação é o relógio do aparelho dele — é o que decide se o fim do turno em
  andamento conta. Pelo painel do mestre, o momento é o do servidor.
- **Duas recargas simultâneas da mesma arma em dois aparelhos (v2.20)** somam as
  duas: a carregada pode passar da capacidade até alguém ajustar. Disparos e
  gastos simultâneos somam corretamente.
- **Efeitos com teste ou decisão da mesa não rolam sozinhos (v2.20).** Sangrando,
  Em Chamas, Confuso e afins mostram a ação e o botão para rolar; quem joga
  decide. Efeitos de rituais estruturados são cinco (ver docs/ORDEM-REGRAS.md);
  os outros entram como efeito da mesa, com os modificadores escritos à mão.
- **A atualização automática não é tempo real.** O navegador pergunta a cada ~8 s
  nas abas Personagens e Combate e a cada ~20 s nas outras: a mudança de outra
  pessoa chega em 2 a 15 s (até ~25 s fora das abas de mesa), mais quando o Apps
  Script está acordando. Cada pergunta é uma execução do Apps Script.
- **Alterações pendentes do combate vivem na memória da aba.** Uma falha de rede
  não as perde, mas fechar a aba antes de elas subirem perde — por isso o
  navegador pede confirmação.
- **O máximo de PV, PE e SAN que os outros jogadores veem é calculado no navegador
  do dono ou do mestre**, porque o motor de regras não roda no Apps Script. Uma
  ficha importada, ou não salva desde a v2.12, aparece sem números para os outros
  até o dono ou o mestre abrir a aba Personagens ou salvar a ficha.
- **O painel lateral do combate carrega a página da ficha** dentro da aba (mesma
  origem). É a ficha de verdade, com o mesmo salvamento — e o mesmo tempo de
  abertura de uma ficha.
- **Uma ficha tem limite total de 1 milhão de caracteres de JSON** (v2.15; antes,
  45 000, o de uma célula). É um limite de operação, não do Google: cada salvamento
  automático envia e regrava a ficha inteira, e numa ficha enorme isso segura a
  trava do sistema por segundos. Acima dele o servidor recusa com
  `ficha_grande_demais`, dizendo o tamanho e o limite; nada se perde na tela, e o
  site oferece exportar. O número fica em `LIMITE_TOTAL_FICHA`, em
  `backend/Dados.gs`.
- **Os campos da ficha continuam com limite próprio**, que não é do armazenamento:
  uma anotação tem até 20 000 caracteres, a descrição de um ritual até 8 000, a de
  um item até 2 000 (`js/ficha.js`). A ficha cresce com mais anotações, rituais e
  habilidades. Um valor maior do que isso que chegue por fora da tela — um arquivo
  importado editado à mão — é cortado ao abrir, e espaços e quebras de linha nas
  pontas de um texto são aparados. O servidor guarda e devolve exatamente o que
  recebeu; quem corta é a normalização da ficha no navegador (`U.aparar`).
- **Salvar e abrir uma ficha custam mais chamadas à planilha do que na v2.14**
  (salvar: 13 → 17; abrir: 5 → 7, contados no simulador) — o preço de conferir
  cada gravação e cada leitura. A v2.16 devolveu parte disso com o localizador de
  blocos. Ver [docs/PERFORMANCE.md](docs/PERFORMANCE.md).
- **As imagens passaram a ter custo próprio (v2.16)**: elas saíram das listagens e
  são pedidas em lote, só quando faltam. Quem abre a mesa pela primeira vez num
  aparelho baixa as fotos uma vez; depois disso, não baixa mais enquanto elas não
  mudarem. O armazenamento do navegador é por aparelho e pode ser descartado por
  ele a qualquer momento — o efeito é baixar de novo, nunca perder dado.
- **O histórico cobra uma coluna por página (v2.16)**: achar as rolagens de uma
  campanha custa ler a coluna `campanhaId` da aba inteira (uma chamada). Com
  dezenas de milhares de rolagens isso volta a pesar, e aí a saída continua sendo
  o botão "Limpar" do mestre — ou um índice persistido, que não cabia nesta
  entrega.
- **Outros campos grandes ainda moram numa célula**: o combate (com o snapshot de
  cada criatura), a nota do mestre, o homebrew e as imagens. Todos recusam acima
  do limite em vez de cortar; o combate é o que mais pode crescer. Ver "Os outros
  campos grandes" em [docs/DATABASE.md](docs/DATABASE.md).
- **Fotos estáticas são miniaturas** de 256 px, comprimidas no navegador.
  GIFs preservam o arquivo animado original e precisam ter até 29.982 bytes.
- **Sem histórico de alterações.** Há `criadoEm` e `atualizadoEm`; o schema está
  preparado para auditoria, mas ela não foi construída.
- **O freio de tentativas usa CacheService**, que é volátil. Ele cumpre a janela
  de 15 minutos, mas não sobrevive a uma reinicialização do projeto.
- **Histórico de rolagens vive só na aba** e não sobe para a planilha.
- **A biblioteca Homebrew não versiona.** Editar um modelo não muda as fichas
  que já o usam — isso é de propósito —, mas também não há como ver o que mudou.
- **O catálogo de itens preenche campos, não interpreta efeitos.** Dano, crítico,
  categoria, espaços, Defesa e as modificações entram nas contas; efeitos com
  custo em PE, ação, condição ou escolha ficam no texto do item, para a mesa
  aplicar. A ficha não desconta munição, não liga munição a arma (Dum dum e
  Explosiva ficam no pacote) e não aplica sozinha a penalidade por falta de
  proficiência — ela avisa. O que é automático e o que é manual está entrada por
  entrada em [docs/ORDEM-REGRAS.md](docs/ORDEM-REGRAS.md).
- **O catálogo de rituais também não conjura.** Adicionar preenche campos e
  versões e rola o que a versão tem (dano, cura, outros dados), com o custo em PE
  escrito — mas a ficha não gasta PE, não faz teste de resistência, não aplica
  condição e não desconta Sanidade. Registrar um ritual não resolve pendência de
  progressão: aprender continua sendo a escolha na aba Progressão.
- **O aprendizado de rituais é do ocultista (v2.17).** Quem concede rituais por
  progressão é a classe Ocultista e as trilhas dela — mais os rituais que algumas
  trilhas dão pelo nome, em qualquer classe. Outras classes só aprendem pelo poder
  paranormal Aprender Ritual, que é o único aprendizado que conta no limite por
  Intelecto.
- **As regras de aprendizado são conferidas no navegador (v2.18).** A tela, a
  gravação e toda leitura usam a mesma função; o Apps Script continua conferindo
  sessão, dono, revisão e tamanho, e guarda a ficha sem conhecer regra de Ordem.
  Uma aquisição inválida que chegue por fora da tela (arquivo editado à mão) não é
  recusada pelo servidor — ela aparece na Progressão com o motivo e não conta como
  aprendida.
- **O estudo em campo é registrado, não jogado.** Com a regra B de SAH p.113, a
  ficha mostra a DT e pede a confirmação da mesa, mas não rola o teste de
  Ocultismo nem gasta a ação de interlúdio.
- **Graduado não muda com os limites de SAH p.113.** As duas regras falam do
  ritual de Escolhido pelo Outro Lado; Saber Ampliado e o grimório seguem o texto
  da trilha. É leitura registrada em `docs/ORDEM-REGRAS.md` (lacuna 25).
- **Evolução por Patentes não muda as concessões de ritual.** A tabela do
  ocultista por patente (Sobrevivendo ao Horror, p. 112) dá dois rituais por
  patente, e essa regra opcional ainda não tem o trilho de progressão estruturado:
  com ela ligada, as concessões continuam seguindo os degraus de NEX ou de nível.
  Ver `docs/ORDEM-REGRAS.md`.
- **Aprender um ritual não mexe no NEX.** Com NEX & Experiência, o livro soma o
  círculo do ritual ao NEX de exposição (SAH p. 99). O R.A.M.A. avisa e deixa o
  ajuste com a mesa: subir um campo da ficha a cada leitura faria recalcular
  conceder progressão.
- **As condições não rolam testes (v2.19).** Medicina contra morrendo e
  Diplomacia contra enlouquecendo são rolados por quem joga; a ficha encerra a
  condição quando alguém aperta Encerrar. No limite, ela mostra o resultado da
  regra — e não apaga a ficha nem transfere nada. Loucura Não Letal (OPRPG p.175)
  é citada, não aplicada; machucado e lesões não são marcados.
- **Fora do combate, a contagem é à mão (v2.19).** Só o combate da campanha tem
  identidade de turno. Se mestre e jogador apertarem "+1 início de turno" pelo
  mesmo turno, a ficha registra os dois — o "−1" corrige. O servidor não confere
  regra de condição: ele conta o turno do combate e guarda o que a ficha manda.
- **Jogando sem Sanidade é parcial (v2.19).** PD substituem PE e SAN nas contas,
  nos custos e nas condições; a redução dos dados de dano mental das criaturas,
  as visões de Medo, O Custo do Paranormal em PD e as ações de interlúdio ficam
  com a mesa. O Mundano não tem tabela de PD no livro: a ficha fica com base 0 e
  diz por quê (v2.21).
- **Mundano e Sobrevivente (v2.21).** O Empenho é oferecido no resultado do teste
  (depois do dado); o trauma de Cicatrizado é um lembrete, e a mesa decide quando ele
  vale; a combinação com NEX & Experiência e com Jogando sem Sanidade depois da
  transição segue leituras documentadas em docs/ORDEM-REGRAS.md, porque o livro não
  a trata. A lista de personagens mostra a classe, sem o estágio.
- **Na ficha universal, arrastar vale para habilidades, rituais e anotações
  (v2.19).** O inventário dela continua com as armas primeiro, e as perícias não
  ganharam ordem nova: a ordem por bônus é da ficha de Ordem, que é a que tem o
  total calculado. A página de testes confere o gesto com eventos de ponteiro e
  teclado — o mesmo caminho do navegador —, mas não substitui experimentar num
  celular de verdade.
- **"Os Limites da Compreensão Humana" mudou de significado na v2.17.** Até a
  v2.16 essa chave descrevia um teto de perícias, que não é a regra dessa página
  do livro; ela agora é o limite de rituais por aprendizado lento, e ganhou uma
  irmã para o aprendizado em campo. Uma ficha que já tinha a chave ligada não
  recebia nada antes e passa a receber a regra certa.

## Próximos passos sugeridos

1. Auditoria: quem mudou o quê e quando, aproveitando o `rev` que já existe.
2. Promover um segundo mestre pela interface (o banco já suporta).
3. Aplicativo instalável (Service Worker) para a ficha abrir sem rede.
4. Outras condições e efeitos temporários (machucado, lesões, fatigado, duração
   de efeitos), que hoje moram no bônus temporário e no texto.
5. Guardar no navegador as alterações pendentes do combate, para sobreviverem a
   fechar a aba (revalidadas contra o servidor ao voltar).

---

## Versionamento

**A versão do sistema vive só em `js/versao.js`**, e é sempre o primeiro
registro do `CHANGELOG`. O rodapé lê dali; clicar nele abre o histórico.

Três números diferentes, que não se misturam:

| | Onde | O que é |
|---|---|---|
| versão do aplicativo | `js/versao.js` | o que a pessoa vê: v11.0 |
| `schemaVersion` | `js/ficha.js` | o formato da FICHA |
| `versaoFormato` | `js/config.js` | o formato dos arquivos de importação |

A cada versão fechada: um registro novo no topo, com codinome inédito e a data
real. Um fechamento com comentário (`Fecha a versão com comentário "…"`) guarda
o texto literal em `notaDev`, que aparece como «Nota do dev» no aviso de
atualização e no cartão daquela versão no histórico; sem comentário, não há
nota. Desde a v9.26.0 o número público é **X.Y**, com a revisão em letras
minúsculas coladas ao segundo bloco (`10.2`, `10.2a`, `10.2b` … `10.2z`,
`10.2aa`); os registros antigos `X.Y.Z` ficam como foram publicados e o
terceiro número vale como a posição da revisão (`9.25.2` = `9.25b`), para
comparar e ordenar. Os pedidos se acumulam numa entrega
em desenvolvimento ([docs/ENTREGA.md](docs/ENTREGA.md)) sem commit nem registro
até a ordem de fechar a versão, que gera um registro só para o conjunto — o
passo a passo está no [CLAUDE.md](CLAUDE.md). Em resumo: **major** (`X+1.0`) é
uma transformação importante na experiência central; **minor** (`X.Y+1`) são
funcionalidades novas ou uma evolução relevante dos fluxos; **revisão**
(`X.Ya`) são correções, refinos e ajustes localizados. A classe sai do **efeito
conjunto** da entrega — não da maior mudança isolada nem do volume — e é
escolhida no fechamento, com uma justificativa curta. As partes de uma mesma
funcionalidade contam como uma evolução (pedidos, arquivos e telas não contam);
com cinco ou mais evoluções independentes de nível minor, o fechamento reavalia
por escrito se o conjunto chega a major, sem promoção automática — e uma
transformação dos fluxos centrais pode ser major com menos. Uma minor importante pode
levar o campo opcional `destaque: true`, que só muda o selo no histórico, nunca
o número. A política inteira mora só no comentário de `js/versao.js`; a versão pública não se mistura com
`schemaVersion` nem com `versaoFormato`.

---

## O primeiro acesso é lento — e isso é normal

O Apps Script **hiberna**. Depois de um tempo parado, a primeira chamada precisa
subir o contêiner de execução no Google, e isso pode passar de meio minuto. As
seguintes respondem na hora. É o motivo de "só a primeira vez dá erro".

O R.A.M.A. lida com isso sozinho:

- **A primeira tentativa tem prazo curto de propósito** (12 s). Se o servidor
  estiver dormindo, ela vai estourar de qualquer jeito — e abortar o pedido
  **não cancela a execução do lado do Google**, que continua e acaba de acordar
  o contêiner. A tentativa seguinte, com prazo maior, encontra tudo quente.
- **Leituras e gravações idempotentes repetem sozinhas** quando o prazo estoura.
  Só as ações que criam registro é que não repetem — repetir `criar_personagem`
  criaria dois personagens.
- **A tela de entrada acorda o servidor enquanto você digita a senha**, com um
  ping disparado assim que ela aparece. Os segundos de arranque acontecem
  durante a digitação.
- Se a espera passar da primeira tentativa, a tela de carregamento **explica**
  que o servidor está acordando, em vez de ficar com uma barra andando sem dizer
  nada.

Se mesmo assim o erro aparecer com frequência, há dois ajustes:

1. **`TEMPO_LIMITE_MS` em `js/config.js`** — aumente (o padrão é 30 000 ms por
   tentativa).
2. **`RAMA_ITERACOES` nas Script Properties** — este afeta só o *login*. Rode
   `medirDerivacao()` no editor do Apps Script: se as iterações estiverem
   levando muitos segundos, o login soma esse tempo ao arranque. Um alvo
   razoável é de 300 ms a 1,5 s.
