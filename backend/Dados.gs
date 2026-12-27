/* =====================================================================
   R.A.M.A. — dados
   =====================================================================
   Terceiro arquivo do Apps Script, e o mais baixo: é aqui que o sistema
   toca a planilha. Nenhuma decisão de permissão mora neste arquivo —
   ele não sabe quem está pedindo. Ele sabe ler barato e gravar sem
   estragar.

   Os três arquivos precisam existir na implantação:

     Dados.gs      este — esquema das abas e acesso ao Sheets
     Codigo.gs     entrada, sessão, permissões, personagens, homebrew
     Campanhas.gs  tudo o que é campanha

   O Apps Script avalia todos os .gs no mesmo escopo global antes de
   atender qualquer requisição, e declarações de função são içadas entre
   arquivos. Por isso a ordem entre eles não importa — desde que nenhuma
   `var` de topo dependa de outra `var` de topo de outro arquivo. Este
   arquivo respeita essa regra: só ABAS é declarada no topo, e ela não
   depende de nada.

   ---------------------------------------------------------------------
   POR QUE ESTE ARQUIVO EXISTE
   ---------------------------------------------------------------------

   Até a v2 toda busca era `lerTudo()` seguido de um laço. Numa planilha
   de mesa pequena isso é irrelevante; com vinte pessoas jogando ao mesmo
   tempo, não é. Três coisas davam errado:

   1. LER TUDO LÊ TUDO. `acharPor(PERSONAGENS, 'id', x)` baixava o
      fichaJson de TODOS os personagens do sistema para achar um.
      Sessenta fichas de 8 KB são meio megabyte por requisição, e a
      requisição fazia isso três ou quatro vezes.

   2. LER DE NOVO O QUE JÁ SE LEU. Validar a sessão lia USUARIOS e
      SESSOES inteiras; a ação seguinte lia de novo; conferir a campanha
      lia CAMPANHA_MEMBROS uma vez por campanha do usuário.

   3. LER DENTRO DA TRAVA. Gravar um personagem segurava a trava global
      do script durante a leitura completa da aba. Com vinte pessoas,
      cada uma esperava a leitura da anterior.

   A resposta é a mesma para os três: ler só as colunas necessárias,
   guardar o que já foi lido enquanto a execução dura, e entrar na trava
   já sabendo o que vai fazer.

   ---------------------------------------------------------------------
   COLUNA LEVE E COLUNA PESADA
   ---------------------------------------------------------------------

   Toda aba tem um punhado de colunas curtas — id, dono, nome, datas — e
   normalmente UMA coluna que carrega o peso: o fichaJson, a imagem em
   base64, o dadosJson. `leves` diz quantas colunas do começo são as
   curtas.

   Com isso dá para varrer uma aba inteira sem tocar no peso:

     lerLeves()  varre só as colunas curtas — serve para listar,
                 filtrar, contar e ACHAR
     lerLinha()  traz UMA linha completa, já que agora se sabe qual

   Achar um registro passa a custar uma varredura barata mais uma linha,
   em vez de uma varredura cara.

   ---------------------------------------------------------------------
   O CABEÇALHO MANDA
   ---------------------------------------------------------------------

   As posições das colunas saem do cabeçalho REAL da aba, não da ordem
   em que estão escritas aqui. Isso conserta um problema silencioso: o
   setupRama acrescenta coluna nova no FIM da aba, mas na lista abaixo
   ela pode estar no meio. Uma planilha criada na v1 e atualizada para a
   v2 tem `visibilidade` como última coluna do HOMEBREW, enquanto o
   código a declara em quinto lugar — ler por posição devolveria uma
   coluna pelo valor de outra.

   Ler pelo NOME não tem esse problema, seja qual for a ordem física.
   ===================================================================== */

/* =====================================================================
   ESQUEMA
   ---------------------------------------------------------------------
     colunas  os nomes, na ordem em que uma aba NOVA é criada
     chave    a coluna que identifica a linha (para achar e para
              conferir antes de gravar)
     leves    quantas colunas do começo são baratas de ler. Ausente
              quer dizer "todas".
     numeros  as colunas em que o sistema grava número
     logicos  as que guardam verdadeiro ou falso
     somenteTexto   as de conteúdo do sistema, que o setupRama formata como
                    texto simples ("@"). É defesa a mais: quem protege o
                    texto é a gravação, em qualquer formato
     foraDaTrava    a aba que recebe linhas também de quem não está com a
                    trava: só appendRow, que o Google serializa sozinho
     campanha       o que acontece com as linhas quando a campanha delas é
                    excluída (Campanhas.gs, "EXCLUIR UMA CAMPANHA"):
                      raiz   a linha da própria campanha, a última a sair
                      sai    só existe por causa dela, e sai junto
                      solta  não é dela: só perde o `campanhaId`
                      fica   cita a campanha, e é conservada
                    Toda aba que guarde dado de campanha, ou só a cite, diz
                    um destes; a que não disser é recusada por
                    testes/executar-campanha-exclusao.js
     pai            { aba, coluna }: cada linha pertence a um registro de
                    outra aba, e é essa coluna que o cita

   Toda coluna que não está em `numeros` nem em `logicos` é TEXTO, e o que
   for gravado nela volta como foi escrito: ver "O QUE É TEXTO CONTINUA
   TEXTO", junto das portas de escrita. Uma coluna nova com número precisa
   dizer isso aqui.
   ===================================================================== */

var ABAS = {
  USUARIOS: {
    nome: 'USUARIOS',
    colunas: ['id', 'usuario', 'nome', 'hashSenha', 'salt', 'iteracoes', 'ativo', 'criadoEm', 'atualizadoEm'],
    chave: 'id',
    numeros: ['iteracoes'],
    logicos: ['ativo'],
  },
  SESSOES: {
    nome: 'SESSOES',
    colunas: ['tokenHash', 'userId', 'criadoEm', 'ultimaAtividade', 'expiraEm', 'ativo', 'agente'],
    chave: 'tokenHash',
    numeros: ['criadoEm', 'ultimaAtividade', 'expiraEm'],
    logicos: ['ativo'],
  },
  PERFIS: {
    /* O avatar é base64 e vem logo na segunda coluna. Varrer PERFIS
       para achar um userId não pode arrastar o avatar de todo mundo. */
    nome: 'PERFIS',
    colunas: ['userId', 'avatar', 'preferenciasJson', 'atualizadoEm', 'avatarCont'].concat(continuacoesExtras('avatar')),
    chave: 'userId',
    leves: 1,
    pesadas: ['avatar', 'avatarCont'].concat(continuacoesExtras('avatar')),
    somenteTexto: ['avatarCont'].concat(continuacoesExtras('avatar')),
  },
  DESBLOQUEIOS: {
    /* As recompensas de cada conta (v2.40) — hoje, temas de dados. Uma
       linha por conta e recompensa. SÓ o resgate de código, no servidor,
       escreve aqui: salvar perfil, preferências ou ficha nunca concede
       nada, e nada aqui vem do navegador. */
    nome: 'DESBLOQUEIOS',
    colunas: ['id', 'userId', 'tipo', 'recompensaId', 'origemCodigoId', 'concedidoEm'],
    chave: 'id',
  },
  CODIGOS_RESGATE: {
    /* Configuração PRIVADA do desenvolvedor (v2.40). O código não fica
       em texto: fica o SHA-256 dele com o RAMA_PEPPER, mais um rótulo
       para reconhecê-lo ("NE…26 (8)") e as recompensas. Cadastrar,
       desativar e listar pelo editor do Apps Script: cadastrarCodigo,
       desativarCodigo, reativarCodigo, listarCodigos. */
    nome: 'CODIGOS_RESGATE',
    colunas: ['id', 'codigoHash', 'rotulo', 'recompensasJson', 'ativo', 'criadoEm', 'atualizadoEm', 'nota'],
    chave: 'id',
    logicos: ['ativo'],
  },
  RESGATES: {
    /* Cada resgate feito (v2.40): um código, uma vez por conta. O
       `operacaoId` é o do pedido — a repetição do MESMO pedido, depois de
       uma falha de rede, reconhece a concessão já feita. */
    nome: 'RESGATES',
    colunas: ['id', 'userId', 'codigoId', 'operacaoId', 'criadoEm', 'recompensasJson'],
    chave: 'id',
  },
  PERSONAGENS: {
    /* `armazenamento` entrou na v2.15 e é o MANIFESTO da ficha em blocos
       (ver "Conteúdo em blocos", abaixo). Vazio quer dizer formato
       antigo: a ficha inteira está em `fichaJson`. Preenchido, a ficha
       está em PERSONAGENS_BLOCOS e `fichaJson` guarda só um aviso para
       uma versão antiga do servidor não abrir a ficha como se estivesse
       vazia. Fica DEPOIS de fichaJson de propósito: numa planilha
       atualizada o setupRama a acrescenta no fim, e declarada no mesmo
       lugar as duas ordens coincidem.

       `resumo` entrou na v2.16 e é a PROJEÇÃO do personagem: o punhado
       de campos que o painel da mesa e o combate desenham, gravado
       junto com a ficha e lido sem abrir a ficha. Ver "A projeção do
       personagem" em Codigo.gs. Vazio quer dizer "não tenho" — e aí o
       painel remonta aquela ficha, como fazia antes. */
    nome: 'PERSONAGENS',
    campanha: 'solta',
    colunas: ['id', 'ownerId', 'nome', 'campanhaId', 'classe', 'origem', 'criadoEm', 'atualizadoEm', 'rev', 'fichaJson', 'armazenamento', 'resumo'],
    chave: 'id',
    leves: 9,
    pesadas: ['fichaJson'],
    numeros: ['rev'],
  },
  PERSONAGENS_FOTOS: {
    /* A foto mora fora da ficha de propósito: é o campo mais pesado e o
       que menos muda. Junto no fichaJson, cada tecla digitada numa
       anotação reenviaria a imagem inteira — e a célula tem limite. */
    nome: 'PERSONAGENS_FOTOS',
    colunas: ['personagemId', 'ownerId', 'imagem', 'atualizadoEm', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'personagemId',
    leves: 2,
    pesadas: ['imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  PERSONAGENS_IMAGENS: {
    /* As imagens da ficha (v9.13): a biblioteca de retratos e as imagens
       das anotações. Fora do fichaJson pela mesma razão da foto — a
       ficha guarda só as REFERÊNCIAS (`ref`), e cada imagem é pedida
       quando aparece. `id` é a linha (único); `ref` é o nome da imagem
       dentro da ficha, e uma cópia do personagem leva as linhas com a
       mesma ref e outro id. `tipo` "retrato" ou "anotacao"; `alvo` é a
       nota de uma imagem de anotação. Ler segue a leitura da ficha;
       gravar, a edição — conferidas pelo personagem em cada pedido. */
    nome: 'PERSONAGENS_IMAGENS',
    colunas: ['id', 'personagemId', 'ref', 'ownerId', 'tipo', 'nome', 'alvo', 'criadoEm', 'atualizadoEm', 'imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'id',
    leves: 9,
    pesadas: ['imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  PERSONAGENS_BLOCOS: {
    /* A ficha em pedaços, cada um abaixo do limite seguro da célula
       (v2.15). Uma linha por bloco; os blocos de uma gravação formam uma
       GERAÇÃO, e o manifesto em PERSONAGENS.armazenamento diz qual
       geração vale. Nenhuma ação lê esta aba direto: tudo passa pela
       conferência de acesso do personagem, em Codigo.gs.

       As seis primeiras colunas são leves — achar os blocos de uma
       ficha varre só elas. `conteudo` é texto puro: o setupRama marca a
       coluna com o formato "@", e cada bloco ainda vai entre marcadores
       (BLOCO_ABRE / BLOCO_FECHA) para nunca virar fórmula nem número.

       A ficha cita a campanha no próprio texto, e a cópia fica como está:
       quem decide o vínculo é a coluna de PERSONAGENS. */
    nome: 'PERSONAGENS_BLOCOS',
    campanha: 'fica',
    colunas: ['personagemId', 'geracao', 'indice', 'total', 'tamanho', 'criadoEm', 'conteudo'],
    registro: 'personagemId',
    leves: 6,
    somenteTexto: ['conteudo'],
    pesadas: ['conteudo'],
    numeros: ['indice', 'total', 'tamanho'],
  },
  PASTAS: {
    /* As pastas pessoais da página Personagens (v2.26). O id é do
       servidor e não muda: renomear troca só `nome`, e os vínculos
       apontam para o id. `operacao` é o id da criação — a mesma criação
       chegando de novo devolve a pasta que já existe, em vez de outra.
       As pastas da biblioteca de Homebrew moram aqui também: o id delas
       começa por `hb-`, e uma área não enxerga a outra.

       `posicao` é o lugar da pasta na tela inicial de Personagens (modo
       Ícones), na mesma sequência dos personagens soltos. Vazia: ainda
       sem lugar escolhido (js/ordem-manual.js). Coluna opcional: numa
       planilha sem ela, tudo funciona menos a ordem manual.

       `movimento` e `movidoPor` dizem quando e por quais operações ela foi
       movida por vontade de alguém (Codigo.gs, "A operação de
       organização").

       `paiId` é só do Homebrew: a pasta em que esta está. Vazia, a raiz da
       biblioteca, que é onde ficam todas as pastas de antes da coluna.
       Personagens não tem subpastas. */
    nome: 'PASTAS',
    colunas: ['id', 'ownerId', 'nome', 'operacao', 'criadoEm', 'atualizadoEm', 'posicao', 'movimento', 'movidoPor', 'paiId'],
    chave: 'id',
    numeros: ['posicao', 'movimento'],
  },
  PERSONAGENS_ORGANIZACAO: {
    /* O índice da organização pessoal (v2.26): uma linha por personagem,
       com o SISTEMA da ficha e a PASTA do dono. Metadado próprio, fora da
       ficha e fora da linha de PERSONAGENS: salvar a ficha não reescreve
       esta aba, então uma gravação atrasada não traz de volta uma pasta
       antiga — e mover não mexe em revisão, campanha nem conteúdo.
       Tudo leve: a listagem lê esta aba inteira sem abrir ficha nenhuma.

       `sistema` é o tipoFicha guardado na ficha, como estava: vazio quer
       dizer ficha antiga, sem o campo (o modelo universal, pela
       compatibilidade de sempre); um valor desconhecido fica como veio.
       `sistema` = 'homebrew' marca o vínculo de uma criação da
       biblioteca: `personagemId` traz então o id dela. Só tem linha quem
       já esteve numa pasta ou ganhou um lugar.

       `posicao` é o lugar do personagem (ou da criação) DENTRO de onde ele
       está: na raiz, se `pastaId` é vazio, ou na pasta. Opcional, como a
       de PASTAS. `movimento` e `movidoPor`, também. */
    nome: 'PERSONAGENS_ORGANIZACAO',
    colunas: ['personagemId', 'ownerId', 'sistema', 'pastaId', 'atualizadoEm', 'posicao', 'movimento', 'movidoPor'],
    chave: 'personagemId',
    numeros: ['posicao', 'movimento'],
  },
  ORGANIZACAO_CONTAS: {
    /* O estado da organização de uma conta (Codigo.gs, "A operação de
       organização"): a sequência dos movimentos e, enquanto não termina, a
       operação que mexe em mais de uma linha. Uma linha por conta que
       precisou, e nunca um histórico. `area` = 'evidencia' é o texto de um
       registro que não conferiu, guardado para investigar: nada o regrava.
       `area` = 'excluidas' são as impressões digitais das criações de
       Homebrew que a conta excluiu, 12 caracteres cada (Codigo.gs, "O que
       foi excluído não volta"): só cresce com exclusões, e uma linha guarda
       mais de 20 mil. */
    nome: 'ORGANIZACAO_CONTAS',
    colunas: ['id', 'ownerId', 'area', 'sequencia', 'base', 'atualizadoEm', 'aviso', 'resumo', 'antigas', 'origem',
      'operacao', 'operacao2', 'operacao3', 'operacao4', 'operacao5', 'operacao6'],
    chave: 'id',
    leves: 7,
    pesadas: ['operacao', 'operacao2', 'operacao3', 'operacao4', 'operacao5', 'operacao6'],
    somenteTexto: ['aviso', 'resumo', 'antigas', 'origem', 'operacao', 'operacao2', 'operacao3', 'operacao4', 'operacao5', 'operacao6'],
    numeros: ['sequencia', 'base'],
  },
  PERSONAGENS_ACESSOS: {
    /* O compartilhamento direto de fichas (v2.44): uma linha por ficha e
       conta destinatária, com o papel ("editor" ou "leitor"). Fora da
       ficha e fora da linha de PERSONAGENS: salvar o conteúdo nunca toca
       aqui, exportar não leva, e só `salvar_compartilhamentos` — do DONO,
       conferido pela sessão — escreve. `ownerId` é o dono da ficha no
       momento da concessão, para a faxina e o diagnóstico; a permissão
       vale pelo dono ATUAL do personagem. Tudo leve. */
    nome: 'PERSONAGENS_ACESSOS',
    colunas: ['id', 'personagemId', 'ownerId', 'userId', 'papel', 'criadoEm', 'atualizadoEm'],
    chave: 'id',
  },
  HOMEBREW: {
    /* `visibilidade` entrou na v2. Registro antigo fica com a célula
       vazia, e vazio é lido como 'privado' — nenhuma biblioteca que já
       existia vira pública sozinha. Numa planilha atualizada ela está
       fisicamente no fim; o cabeçalho resolve.

       `resumo` é a versão leve do conteúdo (js/homebrew-leve.js), com o
       carimbo da linha de que saiu: o que a lista da biblioteca lê em vez
       de `dadosJson`. Nunca decide nada: vazia ou de outra versão, a lista
       lê o conteúdo. Começa por "|", para não ser confundida com o JSON
       (ver "Duas gramáticas na mesma aba").

       `gravacao` diz qual pedido deixou o conteúdo como está: a impressão
       da operação e o número do rascunho, uns 14 caracteres. É a da ÚLTIMA
       gravação, e só dela; vazia, foi um pedido sem operação ou uma mudança
       que não é do conteúdo (ver QUEM GRAVOU POR ÚLTIMO, em Codigo.gs).

       Uma criação excluída deixa a linha vaga, e outra a ocupa depois
       (esvaziarLinhas, ocuparLinhas): nenhuma muda de lugar enquanto alguém
       lê sem a trava. */
    nome: 'HOMEBREW',
    colunas: ['id', 'ownerId', 'tipo', 'nome', 'visibilidade', 'criadoEm', 'atualizadoEm', 'rev', 'dadosJson', 'resumo', 'gravacao'],
    chave: 'id',
    leves: 8,
    json: 'dadosJson',
    numeros: ['rev'],
    /* A célula do resumo começa dizendo de que criação e de que revisão ela
       é, e quem a lê confere (carimboDoResumo). */
    carimbo: ['resumo'],
  },
  HOMEBREW_FAVORITOS: {
    /* As criações públicas de OUTRAS contas que esta guardou: uma
       referência, e nunca uma cópia. Nada do conteúdo mora aqui, nem o
       nome: quem deixou de poder ver a criação vê que ela está
       indisponível, e só. O id sai da conta e da criação, então o mesmo
       favorito não entra duas vezes. `pastaId`, `posicao`, `movimento` e
       `movidoPor` são os do índice (PERSONAGENS_ORGANIZACAO): o favorito é
       organizado junto com as criações próprias. */
    nome: 'HOMEBREW_FAVORITOS',
    colunas: ['id', 'ownerId', 'homebrewId', 'pastaId', 'criadoEm', 'atualizadoEm', 'posicao', 'movimento', 'movidoPor'],
    chave: 'id',
    numeros: ['posicao', 'movimento'],
  },
  CRIATURAS_IMAGENS: {
    /* Mesma razão da foto de personagem: imagem fora do JSON que é
       reenviado a cada edição. v9.14: guarda a imagem de QUALQUER criação
       do Homebrew (retrato, ilustração ou símbolo), pela id do registro —
       o nome da aba e da coluna ficam por compatibilidade. `miniatura` é a
       versão pequena que as listas pedem em lote; um retrato antigo sem
       ela serve a imagem inteira.

       Uma imagem RETIRADA de propósito deixa a linha, sem a imagem e com a
       hora: `criaturaId` passa a ser o id seguido de "#retirada", que não é
       o de criação nenhuma, e por isso ninguém a toma por uma imagem. É o
       que distingue "tiraram" de "nunca houve" (ver IMAGEM DE CRIATURA, em
       Codigo.gs). No máximo uma por criação: pôr outra imagem ocupa a mesma
       linha, e excluir a criação a libera. */
    nome: 'CRIATURAS_IMAGENS',
    colunas: ['criaturaId', 'ownerId', 'imagem', 'atualizadoEm', 'imagemCont', 'miniatura'].concat(continuacoesExtras('imagem')),
    chave: 'criaturaId',
    leves: 2,
    pesadas: ['imagem', 'imagemCont', 'miniatura'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  PACOTES_HOMEBREW: {
    /* Pacotes de Homebrew (v9.6, HomebrewPacotes.gs): os metadados LEVES
       de cada pacote (as 15 primeiras colunas: o que a galeria e "Meus
       pacotes" listam sem abrir conteúdo nem capa). `codigoHash` é só o
       HASH do código de acesso (pepper do servidor) — o código em claro
       nunca é gravado. `estado` "montando" = uma gravação em curso: não
       aparece como pacote válido para ninguém além do dono. `opCriacao`
       e `opsJson` reconhecem o reenvio de uma gravação. */
    nome: 'PACOTES_HOMEBREW',
    colunas: ['id', 'ownerId', 'sistema', 'nome', 'visibilidade', 'estado', 'rev', 'qtd', 'tiposJson', 'temCapa',
      'codigoHash', 'codigoEm', 'opCriacao', 'criadoEm', 'atualizadoEm', 'descricao', 'opsJson'],
    chave: 'id',
    leves: 15,
    pesadas: ['descricao', 'opsJson'],
    numeros: ['rev', 'qtd'],
  },
  PACOTES_HOMEBREW_ENTRADAS: {
    /* Uma linha por entrada: a CÓPIA dos dados da criação no momento em
       que entrou (dadosJson, até uma célula, como no HOMEBREW). Editar ou
       apagar o original não muda nada aqui. `origemId` e
       `origemAtualizadaEm` só servem ao dono ("Atualizar pela criação
       original"). */
    nome: 'PACOTES_HOMEBREW_ENTRADAS',
    colunas: ['id', 'pacoteId', 'ownerId', 'tipo', 'nome', 'ordem', 'origemId', 'copiadoEm', 'origemAtualizadaEm', 'dadosJson'],
    chave: 'id',
    leves: 9,
    pesadas: ['dadosJson'],
    hora: 'copiadoEm',
    numeros: ['ordem'],
  },
  PACOTES_HOMEBREW_IMAGENS: {
    /* A imagem de uma criatura que entrou num pacote — cópia da
       CRIATURAS_IMAGENS daquele momento, para a importação levar junto. */
    nome: 'PACOTES_HOMEBREW_IMAGENS',
    colunas: ['entradaId', 'pacoteId', 'imagem', 'atualizadoEm', 'imagemCont', 'miniatura'].concat(continuacoesExtras('imagem')),
    chave: 'entradaId',
    leves: 2,
    pesadas: ['imagem', 'imagemCont', 'miniatura'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  PACOTES_HOMEBREW_CAPAS: {
    /* A capa do pacote, já recortada na moldura 2:3 (320 × 480). Fora dos
       metadados: a lista não lê imagem; os cartões pedem as capas
       visíveis em lote (ler_capas_pacotes), com a mesma permissão do
       pacote. */
    nome: 'PACOTES_HOMEBREW_CAPAS',
    colunas: ['pacoteId', 'ownerId', 'atualizadoEm', 'largura', 'altura', 'imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'pacoteId',
    leves: 5,
    numeros: ['largura', 'altura'],
    pesadas: ['imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  PACOTES_HOMEBREW_IMPORTACOES: {
    /* O recibo de cada cópia importada: quem, de qual pacote e entrada,
       para qual registro novo do HOMEBREW, com o opId do pedido. Serve
       para reconhecer reenvio e "já está na sua biblioteca" sem tocar na
       cópia (as edições de quem importou são dela). Uma cópia apagada
       deixa de contar. Tudo leve. */
    nome: 'PACOTES_HOMEBREW_IMPORTACOES',
    colunas: ['id', 'pacoteId', 'entradaId', 'userId', 'homebrewId', 'opId', 'criadoEm'],
    chave: 'id',
  },
  CAMPANHAS: {
    nome: 'CAMPANHAS',
    campanha: 'raiz',
    colunas: ['id', 'ownerId', 'nome', 'visibilidade', 'criadoEm', 'atualizadoEm', 'rev', 'dadosJson'],
    chave: 'id',
    leves: 7,
    json: 'dadosJson',
    numeros: ['rev'],
  },

  /* ---------------------------------------------------------------
     As tabelas da campanha.

     Nada disto cabia dentro do dadosJson da campanha: rolagens crescem
     sem fim, documentos carregam imagem, notas e combates têm
     permissão própria e são editados de forma independente. Enfiados
     num só JSON, abrir a campanha baixaria tudo e uma nota nova
     reescreveria o histórico inteiro.
     --------------------------------------------------------------- */

  CAMPANHA_MEMBROS: {
    /* O vínculo entre conta e campanha, por ID permanente. Nunca por
       nome ou usuário: renomear uma conta não pode dar nem tirar
       acesso de ninguém. */
    nome: 'CAMPANHA_MEMBROS',
    campanha: 'sai',
    colunas: ['id', 'campanhaId', 'userId', 'papel', 'criadoEm'],
    chave: 'id',
  },
  CAMPANHA_ROLAGENS: {
    /* A aba que mais cresce. Tudo o que a listagem precisa para
       filtrar e ordenar está nas oito primeiras colunas; o resultado
       da rolagem, que é o volume, fica na nona e só é lido para as
       linhas da página pedida. */
    nome: 'CAMPANHA_ROLAGENS',
    campanha: 'sai',
    colunas: ['id', 'campanhaId', 'autorUserId', 'personagemId', 'tipo', 'nome',
              'visibilidade', 'criadoEm', 'dadosJson'],
    chave: 'id',
    leves: 8,
  },
  CAMPANHA_DOCUMENTOS: {
    nome: 'CAMPANHA_DOCUMENTOS',
    campanha: 'sai',
    colunas: ['id', 'campanhaId', 'nome', 'descricao', 'visiveisJson',
              'criadoEm', 'atualizadoEm', 'rev'],
    chave: 'id',
    numeros: ['rev'],
  },
  CAMPANHA_DOCUMENTOS_IMAGENS: {
    nome: 'CAMPANHA_DOCUMENTOS_IMAGENS',
    campanha: 'sai',
    pai: { aba: 'CAMPANHA_DOCUMENTOS', coluna: 'documentoId' },
    colunas: ['documentoId', 'campanhaId', 'imagem', 'atualizadoEm', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'documentoId',
    leves: 2,
    pesadas: ['imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
  CAMPANHA_NOTAS: {
    /* Privadas do mestre. Nenhuma resposta destinada a jogador toca
       nesta aba. */
    nome: 'CAMPANHA_NOTAS',
    campanha: 'sai',
    colunas: ['id', 'campanhaId', 'personagemId', 'pasta', 'titulo',
              'criadoEm', 'atualizadoEm', 'conteudo'],
    chave: 'id',
    leves: 7,
    pesadas: ['conteudo'],
  },
  CAMPANHA_COMBATES: {
    /* `armazenamento` entrou na v2.28 e é o MANIFESTO do combate em
       blocos, como o da ficha: vazio quer dizer que o combate inteiro
       está em `dadosJson`; preenchido, ele está em
       CAMPANHA_COMBATES_BLOCOS. Uma criatura de Ordem completa ocupa
       alguns KB, e um combate com vários chefes passa do limite de uma
       célula. Fica depois de dadosJson pelo mesmo motivo da ficha. */
    nome: 'CAMPANHA_COMBATES',
    campanha: 'sai',
    colunas: ['id', 'campanhaId', 'nome', 'estado', 'visiveisJson',
              'criadoEm', 'atualizadoEm', 'rev', 'dadosJson', 'armazenamento'],
    chave: 'id',
    leves: 8,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_COMBATES_BLOCOS: {
    /* O combate em pedaços (v2.28), com as mesmas regras e as mesmas
       funções dos blocos de ficha (gravarGeracao, lerGeracoes…). Nenhuma
       ação lê esta aba direto: tudo passa pela permissão do combate, em
       Campanhas.gs. */
    nome: 'CAMPANHA_COMBATES_BLOCOS',
    campanha: 'sai',
    pai: { aba: 'CAMPANHA_COMBATES', coluna: 'combateId' },
    colunas: ['combateId', 'geracao', 'indice', 'total', 'tamanho', 'criadoEm', 'conteudo'],
    registro: 'combateId',
    leves: 6,
    somenteTexto: ['conteudo'],
    pesadas: ['conteudo'],
    numeros: ['indice', 'total', 'tamanho'],
  },
  CAMPANHA_HEXATOMBE: {
    /* O modo Hexatombe da campanha (v2.30, Arquivos Secretos 2): uma
       linha por campanha, com o estado normalizado (equipes, participantes,
       sacrifícios, base, estoques, mapa, diário). Só o mestre grava; o
       jogador recebe a vista filtrada (Campanhas.gs, "HEXATOMBE"). `ops`
       guarda os últimos lotes aplicados, para a repetição não contar
       duas vezes. */
    nome: 'CAMPANHA_HEXATOMBE',
    campanha: 'sai',
    colunas: ['campanhaId', 'ativo', 'dia', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 5,
    pesadas: ['dadosJson'],
    numeros: ['dia', 'rev'],
    logicos: ['ativo'],
  },
  CAMPANHA_HACKING: {
    /* A regra opcional de Hacking da campanha (v2.38, Arquivos Secretos
       4): uma linha por campanha, com as cenas de hacking normalizadas
       (sistema, PS, agentes e dados virtuais, backdoors, vírus,
       imprevistos, histórico). Só o mestre grava; o jogador recebe a
       vista filtrada (Campanhas.gs, "HACKING"). `ops` guarda os últimos
       lotes aplicados, para a repetição não contar duas vezes. */
    nome: 'CAMPANHA_HACKING',
    campanha: 'sai',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
    logicos: ['ativo'],
  },
  CAMPANHA_PERIGOS: {
    /* Os perigos complexos da campanha (v2.48, Arquivos Secretos 5,
       p. 66–69): mecânica opcional, uma linha por campanha, com as
       instâncias (rodada, participantes, sucessos, falhas, registro). Só
       o mestre grava; o jogador recebe só os perigos em que um personagem
       dele está (Campanhas.gs, "PERIGOS COMPLEXOS"). `ops` guarda os
       últimos lotes aplicados, para a repetição não contar duas vezes. */
    nome: 'CAMPANHA_PERIGOS',
    campanha: 'sai',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
    logicos: ['ativo'],
  },
  CAMPANHA_VIAGENS: {
    /* As viagens nas estradas da campanha (Arquivos Secretos 11,
       p. 36–57): mecânica opcional de Ordem, uma linha por campanha. O
       mestre prepara e conduz por viagem_operar; os jogadores leem
       a vista filtrada (Ordem.gs, "VIAGENS NAS ESTRADAS"). `ops` guarda os
       últimos opIds aplicados: a repetição devolve o resultado gravado. */
    nome: 'CAMPANHA_VIAGENS',
    campanha: 'sai',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
    logicos: ['ativo'],
  },
  CAMPANHA_OBLIVIO: {
    /* A mesa de Oblívio (v3.0): missão, cenas, Ordem de Ação, fileiras,
       Farol, encontro e Buraco — uma linha por campanha. Só a Testemunha
       (mestre) grava o estado inteiro; operações de jogo validadas
       passam por oblivio_operar (Oblivio.gs). `opsJson` guarda os
       últimos ids aplicados. `ativo`: a mesa ligada em Configurações
       (a aba Oblívio aparece para todos), lido sem abrir o estado. */
    nome: 'CAMPANHA_OBLIVIO',
    campanha: 'sai',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
    logicos: ['ativo'],
  },
  CAMPANHA_VAMPIRO: {
    /* A crônica de Vampiro: A Máscara (v4.1): sessões, noites, cenas,
       Princípios, coterie e Domínio, PNs, Mapa de Relacionamentos,
       conflitos, testes estendidos, Memoriam, Prestação e o registro —
       uma linha por campanha. Só o Narrador (mestre) grava o estado;
       os jogadores recebem a vista (Vampiro.gs). Trocar o sistema da
       campanha não apaga a linha: ela volta quando Vampiro voltar. */
    nome: 'CAMPANHA_VAMPIRO',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_GOBLINS: {
    /* O Covil de Malditos Goblins (v6.0): regras opcionais e adaptações
       da campanha, o dia, o combate (participantes, ordem, rodada,
       efeitos, ações demoradas), os sorteios das tabelas, masmorras,
       Bando Rival, negociações e o registro — uma linha por campanha.
       Só o mestre grava o estado inteiro; ataques e magias dos
       jogadores contra inimigos passam por goblins_operar (Goblins.gs).
       Trocar o sistema não apaga a linha. */
    nome: 'CAMPANHA_GOBLINS',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_BRUTAL: {
    /* A Mesa da Diretora de BRUTAL (v7.0): o THRILLER da campanha —
       cena, sessão, a Pilha da Diretora, Pontos de Horror, o Descarte,
       o Assassino, as lacunas configuradas, o estado de jogo de cada
       Sobrevivente (pilhas, PT, Feridas, Marcadores, recargas), o
       Encontro (Iniciativa, vez, Fuga), testes pedidos e o registro —
       uma linha por campanha. A ficha da Sobrevivente fica fora: a
       mesma ficha em outra campanha começa outro Thriller. Toda mudança
       passa por brutal_operar (Brutal.gs), com opId. Trocar o sistema
       não apaga a linha. */
    nome: 'CAMPANHA_BRUTAL',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_TORMENTA20: {
    /* A mesa do Mestre de Tormenta20 (v8.0): regras da campanha, dia e
       cena, o combate (personagens e ocorrências independentes de
       ameaças com PV, condições e recargas próprios, iniciativa,
       surpresa, rodada, vez), encontros, desafios para XP, tesouros
       rolados, distribuições aplicadas (por opId), perigos complexos,
       notas do mestre e o registro — uma linha por campanha. O que muda
       fichas (recompensa, dano, descanso, magia contra ameaça) passa por
       tormenta20_operar (Tormenta20.gs), com opId nas duas pontas.
       Trocar o sistema não apaga a linha. */
    nome: 'CAMPANHA_TORMENTA20',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_HDA: {
    /* A Mesa de Ooo de Hora de Aventura: tempo (aventura, sessão, cena,
       combate, rodada e a vez), iniciativa, áreas, participantes (as
       fichas vinculadas e os locais do mestre, com bloco próprio),
       resoluções em andamento com os dados já rolados, registro e as
       notas privadas do mestre — uma linha por campanha. Saúde, PH e
       estados dos heróis moram na FICHA; o que a mesa muda nelas passa
       por hda_operar (HoraDeAventura.gs), com opId nas duas pontas e o
       diário em pendentesJson (a operação que muda várias fichas fica
       ali até todas receberem). Trocar o sistema não apaga a linha. */
    nome: 'CAMPANHA_HDA',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson', 'pendentesJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson', 'pendentesJson'],
    numeros: ['rev'],
  },
  CAMPANHA_ORDEM2: {
    /* A mesa de Ordem Paranormal RPG II (Experimental, v9.0): perfil de
       regras e ambientação da campanha, missão e cena, testes pedidos e
       testes aguardando escolhas pós-rolagem, ajudas, investigação
       (pontos de interesse com pistas por perícia/limiar e notas
       privadas, descobertas por personagem, travas da cena), combate em
       fases (participantes, NPCs com bloco próprio, declarações, rodada)
       e o registro — uma linha por campanha. PV, PD e o estado de cada
       personagem moram na FICHA; o que a mesa muda nela passa por
       ordem2_operar (Ordem2.gs), com opId nas duas pontas. Trocar o
       sistema não apaga a linha. */
    nome: 'CAMPANHA_ORDEM2',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  ADMIN_OPERACOES: {
    /* Cada operação do console administrativo (Admin.gs), pelo id que o
       navegador gerou: é por aqui que repetir um pedido recupera o resultado
       em vez de aplicar de novo, e que uma rotina em lotes é retomada. Nunca
       guarda senha nem código. */
    nome: 'ADMIN_OPERACOES',
    campanha: 'fica',
    colunas: ['id', 'userId', 'comando', 'estado', 'marca', 'criadoEm', 'atualizadoEm', 'planoJson', 'progressoJson', 'resultadoJson'],
    chave: 'id',
    leves: 7,
  },
  ADMIN_AUDITORIA: {
    /* O registro do que foi feito pelo console. Só recebe linhas novas:
       nenhuma ação o altera ou apaga. */
    nome: 'ADMIN_AUDITORIA',
    campanha: 'fica',
    colunas: ['id', 'quando', 'autorId', 'autor', 'acao', 'alvo', 'operacaoId', 'resultado', 'detalhesJson'],
    chave: 'id',
    leves: 8,
    somenteTexto: ['autor', 'acao', 'alvo', 'operacaoId', 'resultado', 'detalhesJson'],
    foraDaTrava: true,
  },
  TUTORIAIS_PROGRESSO: {
    /* O progresso dos tutoriais voluntários em capítulos: uma
       linha por conta e capítulo. Fora de PERFIS.preferenciasJson, onde
       moram o tema e a conclusão do tutorial inicial: nada aqui muda nem
       depende deles. `rev` só cresce, mesmo quando a tentativa recomeça —
       é o que barra a gravação atrasada de uma tentativa antiga —, e
       `opsJson` guarda os envios já aplicados. `dadosJson` é a ficha de
       EXERCÍCIO (sem imagens): não é personagem e nenhuma ação a lê como
       ficha. Codigo.gs, "Progresso dos tutoriais". */
    nome: 'TUTORIAIS_PROGRESSO',
    colunas: ['id', 'userId', 'tutorial', 'capitulo', 'roteiro', 'tentativa', 'rev', 'situacao', 'etapa', 'feitasJson',
      'iniciadoEm', 'atualizadoEm', 'concluidoEm', 'opsJson', 'dadosJson'],
    chave: 'id',
    leves: 13,
    pesadas: ['dadosJson'],
    somenteTexto: ['feitasJson', 'opsJson', 'dadosJson'],
    numeros: ['roteiro', 'rev'],
  },
  PLANOS_EVOLUCAO: {
    /* Ramificação (v9.5): os planos de evolução de uma ficha de Ordem
       Paranormal — só do DONO da ficha (ler/salvar exigem dono; Mestre,
       Editor e Leitor nunca recebem). Uma linha por personagem, fora da
       ficha: salvar um plano não grava a ficha nem muda a revisão dela.
       `rev` + `opsJson` (opIds já aplicados) protegem de duas abas e de
       reenvio. A ATIVAÇÃO e os recibos moram na própria ficha
       (`ordem.ramificacao`). Excluir a ficha apaga a linha. */
    nome: 'PLANOS_EVOLUCAO',
    colunas: ['personagemId', 'ownerId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'personagemId',
    leves: 4,
    pesadas: ['dadosJson'],
    numeros: ['rev'],
  },
  CAMPANHA_CAPAS: {
    /* A capa (banner) da campanha. Fora do dadosJson pelo mesmo motivo
       da foto de personagem: é o campo mais pesado e o que menos muda.
       Dentro do JSON da campanha, salvar a descrição reenviaria a
       imagem inteira. As quatro primeiras colunas são leves — dá para
       saber se existe capa, de que tamanho e de quando, sem ler a
       imagem. */
    nome: 'CAMPANHA_CAPAS',
    campanha: 'sai',
    colunas: ['campanhaId', 'atualizadoEm', 'largura', 'altura', 'imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'campanhaId',
    leves: 4,
    numeros: ['largura', 'altura'],
    pesadas: ['imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    somenteTexto: ['imagemCont'].concat(continuacoesExtras('imagem')),
  },
};

/* =====================================================================
   LIMITES
   ---------------------------------------------------------------------
   Três números diferentes, que não podem ser confundidos:

     MAX_CELULA          o limite seguro de UMA célula. O Google aceita
                         50.000 caracteres; 45.000 deixa margem. Protege
                         cada bloco de ficha e todo campo que ainda mora
                         numa célula só (imagens, homebrew, notas,
                         combates). NÃO é mais o limite de uma ficha.

     LIMITE_TOTAL_FICHA  o limite operacional de uma ficha INTEIRA, que
                         mora em blocos. Não é teto do Google — são 23
                         blocos, e a aba aguenta milhões de células. É o
                         ponto a partir do qual cada salvamento
                         automático, que envia e regrava a ficha inteira,
                         passa a segurar a trava de TODO o sistema por
                         segundos: com uma mesa de vinte pessoas, a
                         gravação de uma vira espera para as outras. Uma
                         ficha acima disso é recusada com uma mensagem
                         que diz o tamanho e o limite, e nada do que está
                         na tela se perde. A mesa que precisar de mais
                         muda o número aqui — o site não guarda cópia
                         dele: lê da resposta de erro.

     requisição          o corpo e a resposta de uma chamada, e o tempo
                         de uma execução (6 minutos no Apps Script). Uma
                         ficha dentro do limite acima fica muito longe
                         dos dois.
   ===================================================================== */

var MAX_CELULA = 45000;

/* =====================================================================
   IMAGEM EM DUAS CÉLULAS (v2.28.1)
   ---------------------------------------------------------------------
   Um GIF animado de até 50 KB vai inteiro, e em data URL isso dá ~68
   mil caracteres — mais que uma célula do Google (50 mil). A imagem
   passa a caber em DUAS: a coluna de sempre (`imagem`, `avatar`) com
   o começo, e a de continuação (`imagemCont`, `avatarCont`) com o
   resto, depois de um "~" que impede a planilha de ler o pedaço como
   fórmula ou número. Imagem que cabe numa célula fica só na primeira,
   como sempre — nenhuma imagem antiga muda.
   ===================================================================== */

/* v9.19.2: até 1 MB de arquivo. A mesma ideia, em mais células: a
   coluna de sempre e até 31 de continuação (`imagemCont`, `imagemCont2`
   … `imagemCont31`), cada uma com o "~" na frente. Um GIF de 1 MB em
   data URL dá ~1,4 milhão de caracteres: 32 células de 45 mil cabem com
   folga. Imagem menor ocupa só as células de que precisa (as outras
   ficam vazias), e nada do que já estava gravado muda. Sem o setupRama()
   desta versão, só as colunas que já existem valem: uma imagem que
   precise de mais é recusada (instalacao_incompleta), nunca cortada. */
function maxPartesImagem() { return 32; }
var MAX_PARTES_IMAGEM = maxPartesImagem();
var MAX_IMAGEM = MAX_PARTES_IMAGEM * MAX_CELULA - 1;
var MARCA_CONTINUACAO = '~';

/* colunaContinuacao('imagem') → imagemCont; (…, 2) → imagemCont2. */
function colunaContinuacao(coluna, i) { return coluna + 'Cont' + (i > 1 ? String(i) : ''); }

/* As colunas que a v9.19.2 acrescenta às abas de imagem (Cont2…Cont31).
   Função, e não variável, porque as definições das abas vêm antes. */
function continuacoesExtras(coluna) {
  var lista = [];
  for (var i = 2; i < maxPartesImagem(); i++) lista.push(colunaContinuacao(coluna, i));
  return lista;
}

/* Quantas colunas de continuação a aba tem de verdade, em sequência. */
function continuacoesDisponiveis(definicao, coluna) {
  var n = 0;
  while (n < MAX_PARTES_IMAGEM - 1 && temColuna(definicao, colunaContinuacao(coluna, n + 1))) n++;
  return n;
}

/* A imagem cabe nesta aba como ela está agora (antes do setupRama, só
   nas colunas que já existem)? */
function cabeImagem(definicao, coluna, texto) {
  var partes = Math.max(1, Math.ceil(String(texto || '').length / MAX_CELULA));
  return partes <= MAX_PARTES_IMAGEM && partes - 1 <= continuacoesDisponiveis(definicao, coluna);
}

/* Sem a aba, sem a coluna. Uma falha de leitura sobe: tomada por "não tem",
   uma imagem sairia cortada. */
function temColuna(definicao, nome) {
  return !!cabecalhoConhecido(definicao) || abaExiste(definicao) ? !!cabecalho(definicao).mapa[nome] : false;
}

/* A imagem inteira de um registro lido com as colunas pesadas. */
function imagemDe(registro, coluna) {
  if (!registro) return '';
  var texto = String(registro[coluna] || '');
  for (var i = 1; i < MAX_PARTES_IMAGEM; i++) {
    var cont = String(registro[colunaContinuacao(coluna, i)] || '');
    if (cont.charAt(0) !== MARCA_CONTINUACAO) break;
    texto += cont.slice(1);
  }
  return texto;
}

/* Põe a imagem no registro, em uma ou duas células. Devolve a lista de
   colunas a gravar, ou null quando ela precisa da segunda célula e a
   aba ainda não tem a coluna (setupRama não rodou) — quem chamou
   recusa em vez de gravar a imagem cortada. */
function aplicarImagem(definicao, registro, coluna, texto) {
  var t = String(texto || '');
  if (!cabeImagem(definicao, coluna, t)) return null;
  var disponiveis = continuacoesDisponiveis(definicao, coluna);
  registro[coluna] = t.slice(0, MAX_CELULA);
  var gravar = [coluna];
  /* Toda continuação que existe é escrita: as que sobram ficam vazias,
     para um GIF menor não herdar o fim do anterior. */
  for (var i = 1; i <= disponiveis; i++) {
    var pedaco = t.slice(i * MAX_CELULA, (i + 1) * MAX_CELULA);
    registro[colunaContinuacao(coluna, i)] = pedaco ? MARCA_CONTINUACAO + pedaco : '';
    gravar.push(colunaContinuacao(coluna, i));
  }
  return gravar;
}

/* As imagens de várias linhas: { linha: { imagem, versao } }, e a versão é a
   da mesma leitura. Uma imagem só continua noutra célula quando enche a
   primeira; então a primeira de todas vem numa viagem, e as que encheram são
   lidas de novo, INTEIRAS e de uma vez: o começo de uma versão nunca é colado
   no fim de outra. */
function imagensComVersao(definicao, linhas, coluna) {
  var saida = {};
  if (!linhas.length) return saida;

  function guardar(estas, lidas, continuacoes) {
    estas.forEach(function (l) {
      var r = { atualizadoEm: lidas.atualizadoEm[l._linha] };
      r[definicao.chave] = l[definicao.chave];
      [coluna].concat(continuacoes).forEach(function (c) { r[c] = lidas[c][l._linha]; });
      conferirMomento(definicao, r);
      saida[l._linha] = { imagem: imagemDe(r, coluna), versao: String(r.atualizadoEm || '') };
    });
  }

  guardar(linhas, lerColunas(definicao, linhas, [coluna, 'atualizadoEm']), []);
  var cheias = linhas.filter(function (l) { return saida[l._linha].imagem.length >= MAX_CELULA; }), nomes = [];
  if (cheias.length) for (var i = 1; i <= continuacoesDisponiveis(definicao, coluna); i++) nomes.push(colunaContinuacao(coluna, i));
  if (nomes.length) guardar(cheias, lerColunas(definicao, cheias, [coluna, 'atualizadoEm'].concat(nomes), 'tudo'), nomes);
  return saida;
}

/* A mesma coisa com as miniaturas; quem não tem uma vai com a imagem
   inteira. A versão vem na faixa da miniatura: a de antes nunca passa pela de
   agora, nem o contrário. */
function miniaturasComVersao(definicao, linhas) {
  var saida = {}, comMini = linhas.length && temColuna(definicao, 'miniatura');
  var lidas = comMini ? lerColunas(definicao, linhas, ['atualizadoEm', 'miniatura'], 'pedidas') : null;
  var semMini = linhas.filter(function (l) { return !lidas || !lidas.miniatura[l._linha]; });
  if (lidas) {
    linhas.forEach(function (l) {
      var r = { atualizadoEm: lidas.atualizadoEm[l._linha] };
      r[definicao.chave] = l[definicao.chave];
      conferirMomento(definicao, r);
      saida[l._linha] = { imagem: String(lidas.miniatura[l._linha] || ''), versao: String(r.atualizadoEm || '') };
    });
  }
  return Object.assign(saida, imagensComVersao(definicao, semMini, 'imagem'));
}

/* Só as imagens: { linha: imagem }. */
function imagensDasLinhas(definicao, linhas, coluna) {
  var lidas = imagensComVersao(definicao, linhas, coluna), saida = {};
  Object.keys(lidas).forEach(function (l) { saida[l] = lidas[l].imagem; });
  return saida;
}
var LIMITE_TOTAL_FICHA = 1000000;

/* =====================================================================
   A EXECUÇÃO
   ---------------------------------------------------------------------
   Uma requisição do Apps Script é uma execução isolada: memória
   própria, que morre junto com a resposta. Guardar aqui o que já foi
   lido é seguro por construção — não existe segunda pessoa dentro desta
   memória, e ela não sobrevive à resposta.

   O que fica guardado, e por quanto tempo:

     propriedades   Script Properties, uma leitura por execução
     planilha       o objeto da planilha, uma abertura por execução
     folhas         o objeto de cada aba tocada
     cabecalhos     o mapa nome→coluna de cada aba tocada
     varreduras     o resultado de lerTudo/lerLeves de cada aba

   As varreduras são o único item com risco, e o risco tem nome:
   ler ANTES da trava e gravar DEPOIS, em cima de dado que envelheceu
   enquanto se esperava a vez. Por isso `comTrava` esvazia as varreduras
   ao obter a trava — tudo o que for lido de dentro da região crítica é
   lido de novo, do jeito que tem de ser.
   ===================================================================== */

var _EXEC = null;

function exec() {
  if (!_EXEC) {
    _EXEC = {
      propriedades: null,
      planilha: null,
      folhas: {},
      cabecalhos: {},
      varreduras: {},
      /* Os contadores desta requisição. Ver "O medidor", abaixo. */
      medidor: novoMedidor(),
      /* A última linha com conteúdo de cada aba, vista pela última
         varredura. Esquecida junto com as varreduras — ao obter a trava e
         a cada gravação na aba —, então dentro da trava ela é a de agora,
         e acrescentar linhas não precisa perguntar de novo. */
      ultimas: {},
      /* Linhas completas já lidas nesta execução (v2.46), por aba e
         número. Duas ações do mesmo lote que abrem a mesma ficha leem a
         linha uma vez. Esquecidas junto com as varreduras: ao obter a
         trava e a cada gravação na aba. */
      linhas: {},
      /* Colunas inteiras trazidas pela pré-carga em lote (v2.46), por aba
         e coluna: { valores: { linha: valor }, chaves: { linha: id } }.
         Esquecidas como as varreduras. */
      colunas: {},
      /* Sobe a cada trava obtida. Um registro lido na geração 2 não pode
         ser gravado com um número de linha colhido na geração 1. */
      geracao: 0,
      /* O tipo de cada coluna física de cada aba tocada (tiposPorPosicao). */
      tipos: {},
      /* Esta execução está com a trava? Já gravou alguma coisa? E há
         gravação que a planilha ainda não recebeu (flush)? */
      presa: false,
      gravou: false,
      porEnviar: false,
      /* Quando esta leitura começou, e as versões que apareceram depois
         disso (conferirMomento). */
      comecou: Date.now(),
      vistas: {},
    };
  }
  return _EXEC;
}

/* Esvazia o que pode ter envelhecido. Os objetos da planilha e o
   cabeçalho ficam: aba não muda de nome nem de colunas no meio de uma
   requisição, e reabrir custaria uma chamada à toa. */
function esquecerVarreduras() {
  var e = exec();
  e.varreduras = {};
  e.ultimas = {};
  e.linhas = {};
  e.colunas = {};
  e.geracao++;
}

/* Só para os testes: recomeça a execução do zero. Em produção cada
   requisição já começa com o global limpo. */
function reiniciarExecucao() {
  _EXEC = null;
}

/* Esquece tudo o que foi LIDO, para ler de novo. Fica o que não muda no meio
   de uma requisição (os objetos da planilha, os cabeçalhos) e o que é desta
   execução, e não da leitura. */
function recomecarExecucao() {
  var antes = exec();
  reiniciarExecucao();
  var agora = exec();
  ['planilha', 'idDaPlanilha', 'folhas', 'cabecalhos', 'cacheDeCabecalhos', 'assinatura', 'tipos',
    'servico', 'servicoFalhou', 'medidor', 'presa', 'gravou', 'porEnviar', 'vistas', 'marcasVistas'].forEach(function (k) {
    if (antes[k] !== undefined) agora[k] = antes[k];
  });
  agora.geracao = antes.geracao + 1;
  anotar('releituras');
}

/* Chamado pelo setupRama: qualquer mudança de coluna sai de circulação
   na hora, em vez de esperar as seis horas do cache. */
function esquecerCabecalhos() {
  avancarEpoca();
  var antes = exec();
  reiniciarExecucao();
  /* A trava e o que já foi gravado são da execução, e não da memória dela. */
  ['presa', 'gravou', 'porEnviar'].forEach(function (k) { exec()[k] = antes[k]; });
}

/* =====================================================================
   O MEDIDOR
   ---------------------------------------------------------------------
   Contadores da execução: quantas viagens ao Sheets, quantas células
   atravessaram, quantas fichas foram remontadas, quanto tempo a trava
   custou. Nada aqui decide coisa alguma — é só o que permite dizer
   ONDE o tempo foi parar em vez de adivinhar.

   A contagem é sempre feita: são somas de inteiros na memória da
   execução, e ela morre com a resposta. O que o interruptor liga e
   desliga (RAMA_DIAGNOSTICO, em Script Properties) é o registro no log
   e o campo `diag` da resposta — ver `diagnosticoLigado()` em
   Codigo.gs. Nada é gravado na planilha por causa disto.

   O que NUNCA entra num contador nem num log: token, senha, conteúdo de
   ficha, nome de pessoa, id de conta. Contadores são números.
   ===================================================================== */

function novoMedidor() {
  return {
    /* viagens ao serviço do Sheets, por tipo */
    chamadas: 0,
    leituras: 0,
    escritas: 0,
    /* células que atravessaram numa direção ou na outra */
    celulas: 0,
    /* CacheService */
    cacheAcertos: 0,
    cacheFalhas: 0,
    /* fichas remontadas a partir do conteúdo guardado, e blocos lidos */
    fichas: 0,
    blocos: 0,
    /* resumos de personagem aproveitados e reconstruídos */
    resumosUsados: 0,
    resumosRefeitos: 0,
    /* milissegundos esperando a trava, segurando a trava e
       conferindo quem está pedindo */
    msTrava: 0,
    msPresa: 0,
    msSessao: 0,
  };
}

function medidor() {
  var e = exec();
  if (!e.medidor) e.medidor = novoMedidor();
  return e.medidor;
}

/* Uma chamada que não move células (getLastRow, getMaxRows, deleteRow,
   abrir a planilha, achar a aba). */
function anotarChamada(quantas) {
  var m = medidor();
  m.chamadas += (quantas || 1);
}

function anotarLeitura(celulas) {
  var m = medidor();
  m.chamadas++;
  m.leituras++;
  m.celulas += (celulas || 0);
}

function anotarEscrita(celulas) {
  var m = medidor();
  m.chamadas++;
  m.escritas++;
  m.celulas += (celulas || 0);
}

function anotar(campo, quanto) {
  var m = medidor();
  m[campo] = (m[campo] || 0) + (quanto === undefined ? 1 : quanto);
}

/* =====================================================================
   AS DUAS PORTAS DO SHEETS
   ---------------------------------------------------------------------
   Toda leitura e toda gravação de faixa passam por estas duas funções.
   Não é enfeite de contagem: com elas existe UM lugar para medir, UM
   lugar para registrar e UM lugar onde o texto é protegido. Chamar
   getRange().getValues() ou setValues() direto é considerado engano.
   ===================================================================== */

function lerFaixa(folha, linha, coluna, nLinhas, nColunas) {
  anotarLeitura(nLinhas * nColunas);
  return folha.getRange(linha, coluna, nLinhas, nColunas).getValues();
}

/* Uma faixa que estava dentro da aba quando se decidiu lê-la. Se outra
   execução apagou linhas e a aba encolheu, não é falha do serviço: é a
   planilha que mudou. Qualquer outro erro sobe como veio. */
function lerFaixaDaAba(definicao, linha, coluna, nLinhas, nColunas) {
  var folha = aba(definicao);
  try {
    return lerFaixa(folha, linha, coluna, nLinhas, nColunas);
  } catch (erro) {
    if (grade(folha) < linha + nLinhas - 1) throw planilhaMudou(definicao);
    throw erro;
  }
}

/* `vagas`: as linhas não têm nada de ninguém, e não há o que conferir nelas. */
function gravarFaixa(definicao, folha, linha, coluna, valores, vagas) {
  var nc = (valores.length && valores[0]) ? valores[0].length : 0;
  var pronto = protegerTextos(definicao, linha, coluna, vagas ? valores : comFormulasDeVolta(definicao, folha, linha, coluna, valores));
  marcarGravacao();
  for (var i = 0; i < pronto.faixas.length; i += FAIXAS_POR_VEZ) {
    anotar('formatos');
    folha.getRangeList(pronto.faixas.slice(i, i + FAIXAS_POR_VEZ)).setNumberFormat(FORMATO_LITERAL);
  }
  anotarEscrita(valores.length * nc);
  folha.getRange(linha, coluna, valores.length, nc).setValues(pronto.valores);
}

/* Toda porta de escrita avisa: o que esta execução gravou pode estar ainda
   no buffer do Apps Script, e daqui em diante ela não pode mais recomeçar
   do zero. */
function marcarGravacao() {
  var e = exec();
  e.gravou = true;
  e.porEnviar = true;
}

/* =====================================================================
   O QUE É TEXTO CONTINUA TEXTO
   ---------------------------------------------------------------------
   setValues e appendRow entregam o valor como se alguém o tivesse digitado
   na célula. "=Luz do Farol" vira fórmula, "0042" vira 42, "01/02" vira
   data — e a coluna seguinte da mesma linha, que ninguém mudou, passa pelo
   mesmo caminho a cada gravação. Quem escreveu foi uma pessoa, num campo
   de nome: a planilha não pode entender outra coisa.

   O CONTRATO
     Coluna de texto devolve o texto que recebeu, qualquer que seja, por
     quantas gravações passar. Quem não é texto diz isso no esquema
     (`numeros`, `logicos`), e segue como sempre foi. As datas do sistema
     são texto ISO nas colunas de nome terminado em "Em", e a planilha não
     as reconhece como data.

   COMO
     O apóstrofo na frente é a forma da própria planilha dizer "isto é
     texto". Ele não faz parte do valor: a célula guarda o texto sem ele, e
     é o texto que getValues e o serviço avançado devolvem. Posto aqui, na
     última linha antes da planilha, ninguém mais precisa saber que existe
     — não há o que tirar ao ler, não há o que se acumule ao regravar, e um
     backend anterior a isto lê as mesmas células. O texto que JÁ começa com
     apóstrofo vai com dois, e volta com o dele.

     Numa célula formatada como texto simples ("@") a regra é outra: o
     apóstrofo pode ficar à vista, e nem ela impede que "+2 de Defesa" vire
     fórmula. Por isso as células que recebem o apóstrofo recebem junto um
     formato que não é de texto; o texto não muda de aparência por isso.

   O FORMATO QUE A CÉLULA JÁ TEM NÃO CONTA
     A decisão sai só do texto que vai ser gravado, nunca do que se supõe
     sobre a célula: ela pode ter recebido outro formato de uma gravação
     anterior, do setupRama, da própria planilha ou de alguém. Vale também
     para as colunas de `somenteTexto`, que o setupRama põe em "@": lá o
     formato é defesa a mais, e não o que protege. A exceção é a linha nova
     do appendRow (`semFormato`), que não tem história: a aba que o usa
     nunca é regravada, e o "@" da coluna está inteiro.

   O QUE VAI SEM ELE
     Só o que a planilha comprovadamente deixa como está, em qualquer
     formato: JSON, bloco de ficha, continuação de imagem, imagem em data
     URL, UUID e resumo SHA-256. Adivinhar quais OUTROS textos são
     inofensivos dependeria do idioma da planilha ("Maio 2026", "1,5",
     "Dez 1"): tudo o mais vai protegido.

   Nada disto proíbe, corta ou troca caractere algum.
   ===================================================================== */

/* Um padrão numérico documentado, e que não é o de texto simples. */
var FORMATO_LITERAL = '0.###############';
var TEXTO_INERTE = /^(?:[{\[~|]|RB\||data:|sha256:[0-9a-f]{64}$|(?:[a-z]{1,12}-)?[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$)/i;
var DATA_INERTE = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;

/* O tipo de cada coluna FÍSICA: 'livre' (número, lógico), 'simples'
   (conteúdo do sistema, `somenteTexto`), 'data' ou 'texto'. A coluna que a
   aba não declara fica sem tipo, e não é tocada. */
function tiposPorPosicao(definicao) {
  var e = exec(), cab = cabecalho(definicao), guardado = e.tipos[definicao.nome];
  if (guardado && guardado.cab === cab) return guardado.tipos;

  var livres = (definicao.numeros || []).concat(definicao.logicos || []), simples = definicao.somenteTexto || [], tipos = [];
  definicao.colunas.forEach(function (c, i) {
    if (!cab.posicoes[i]) return;
    tipos[cab.posicoes[i]] = livres.indexOf(c) >= 0 ? 'livre' : simples.indexOf(c) >= 0 ? 'simples' :
      colunaDeData(c) || c === 'quando' ? 'data' : 'texto';
  });
  e.tipos[definicao.nome] = { cab: cab, tipos: tipos };
  return tipos;
}

function pedeApostrofo(v, tipo, semFormato) {
  if (typeof v !== 'string' || !v || !tipo || tipo === 'livre') return false;
  if (tipo === 'simples' && semFormato) return /^[=+@'-]/.test(v);
  if (tipo === 'data' && DATA_INERTE.test(v)) return false;
  return !TEXTO_INERTE.test(v);
}

/* As linhas como a planilha deve recebê-las, sem mexer nas de quem chamou,
   e em `faixas` (notação A1) só as células que levam o apóstrofo: o formato
   das vizinhas não é assunto desta gravação. */
function protegerTextos(definicao, linha, coluna, valores, semFormato) {
  var tipos = tiposPorPosicao(definicao), abertas = {}, faixas = [];
  var saida = valores.map(function (crua, i) {
    var copia = null, desde = -1;
    for (var j = 0; j <= crua.length; j++) {
      if (j < crua.length && pedeApostrofo(crua[j], tipos[coluna + j], semFormato)) {
        if (!copia) copia = crua.slice();
        copia[j] = "'" + crua[j];
        if (desde < 0) desde = j;
      } else if (desde >= 0) {
        var chave = desde + ':' + j, f = abertas[chave];
        if (f && f.fim === linha + i - 1) f.fim++;
        else faixas.push(abertas[chave] = { inicio: linha + i, fim: linha + i, de: coluna + desde, ate: coluna + j - 1 });
        desde = -1;
      }
    }
    return copia || crua;
  });
  return { valores: saida, faixas: faixas.map(function (f) { return letraDaColuna(f.de) + f.inicio + ':' + letraDaColuna(f.ate) + f.fim; }) };
}

/* O QUE JÁ ESTAVA CONVERTIDO
   Antes desta proteção, um nome podia ter virado número, data, verdadeiro
   ou falso, ou fórmula. Regravar a linha por causa de OUTRA coluna devolve
   à célula o que se leu dela, e isso é o certo para os três primeiros: o
   original se perdeu, e adivinhá-lo seria inventar. Com a fórmula, não: ela
   ainda guarda o que se sabe do texto, e escrever por cima o que ela mostra
   ("#ERROR!") apagaria a última cópia dele. Então a planilha é perguntada,
   uma vez por gravação, e a fórmula vira TEXTO, inteira.

   QUANDO SE PERGUNTA
     Sempre que a gravação traz, numa coluna de texto, um valor que só uma
     conversão explica: um número, uma data, "#ERROR!". Mas a fórmula que
     resulta num texto comum (="Luz", ou uma que cita outra célula) não se
     distingue de um texto pelo valor. Enquanto a planilha não passar por
     recuperarTextosDeFormulas(), toda REGRAVAÇÃO de uma coluna em que
     alguém escreve pergunta também: uma chamada a mais cada, e nenhuma
     expressão se perde. Terminada a recuperação, não há mais fórmula, e o
     que se grava daqui em diante não cria outra: ela anota de que planilha
     se trata em PROPRIEDADE_TEXTOS_CONFERIDOS, e a chamada a mais acaba.
     Uma instalação nova já nasce anotada. Linhas novas ou vagas nunca
     perguntam.

   O QUE VOLTA, E O QUE NÃO SE SABE
     "+2 de Defesa" digitado vira "=+2 de Defesa", e "=+2 de Defesa"
     digitado, também: pela célula, não há como saber qual foi. E a planilha
     pode ter reescrito a que cita célula ou função. Volta o que ela guarda,
     sem tirar nada, e textoDuvidoso() diz que aquilo é para revisar. Só uma
     coisa desfaz a dúvida: o mesmo campo, íntegro, dentro do conteúdo do
     mesmo registro, dizendo um dos textos que dariam nesta fórmula. */
var ERRO_DE_FORMULA = /^#[^\s]{1,11}$/;
var PROPRIEDADE_TEXTOS_CONFERIDOS = 'RAMA_TEXTOS_CONFERIDOS';
/* As colunas em que alguém escrevia antes da proteção. Não precisa crescer:
   uma coluna criada depois não tem fórmula antiga. */
var ESCRITA_POR_ALGUEM = /^(?:nome|classe|origem|titulo|pasta|descricao|conteudo|rotulo|nota|agente)$/;

function textosConferidos() {
  var e = exec();
  if (e.textosConferidos === undefined) {
    var qual = propriedade(PROPRIEDADE_TEXTOS_CONFERIDOS, '');
    e.textosConferidos = !!qual && qual === idDaPlanilha();
  }
  return e.textosConferidos;
}
function anotarTextosConferidos() {
  if (textosConferidos()) return;
  definirPropriedade(PROPRIEDADE_TEXTOS_CONFERIDOS, idDaPlanilha());
  exec().textosConferidos = true;
}

function pareceConvertido(v, tipo) {
  if (tipo !== 'texto' && tipo !== 'simples') return false;
  return typeof v === 'string' ? ERRO_DE_FORMULA.test(v) : v !== undefined && v !== null;
}

/* O texto que uma fórmula vira: ela inteira. `sabido` é o que o conteúdo do
   mesmo registro diz do campo, e só vale se for um dos textos que, digitados,
   dariam nesta fórmula. */
function textoDaFormula(formula, sabido) {
  var f = String(formula);
  return typeof sabido === 'string' && /^[+@-]/.test(sabido) && '=' + sabido === f ? sabido : f;
}

/* Este texto, vindo de uma fórmula, pode não ser o que a pessoa digitou? */
function textoDuvidoso(texto) {
  return typeof texto === 'string' && /^=/.test(texto) &&
    (/^=\s*[+@-]/.test(texto) || /(?:^|[^a-zà-ÿ0-9_])\$?[a-z]{1,3}\$?\d+(?![a-zà-ÿ0-9_])|[a-zà-ÿ_][\wà-ÿ.]*\s*\(|#REF!/i.test(texto));
}

/* O campo de uma coluna dentro do conteúdo em JSON do registro. */
function campoDoConteudo(conteudo, coluna) {
  return conteudo && typeof conteudo === 'object' && typeof conteudo[coluna] === 'string' ? conteudo[coluna] : undefined;
}

function comFormulasDeVolta(definicao, folha, linha, coluna, valores) {
  var tipos = tiposPorPosicao(definicao), cab = cabecalho(definicao), escritas = {}, nomes = {};
  definicao.colunas.forEach(function (c, i) {
    var p = cab.posicoes[i];
    nomes[p] = c;
    if (p && tipos[p] === 'texto' && ESCRITA_POR_ALGUEM.test(c)) escritas[p] = true;
  });
  if (textosConferidos()) escritas = {};
  function suspeita(v, j) { return pareceConvertido(v, tipos[coluna + j]) || !!escritas[coluna + j]; }
  if (!valores.some(function (crua) { return crua.some(suspeita); })) return valores;

  var faixa = folha.getRange(linha, coluna, valores.length, valores[0].length);
  anotarLeitura(valores.length * valores[0].length);
  var formulas = faixa.getFormulas();
  if (!formulas.some(function (l) { return l.some(Boolean); })) return valores;

  anotarLeitura(valores.length * valores[0].length);
  var vistos = faixa.getValues();
  var posicaoDoJson = cab.mapa.dadosJson || 0;
  return valores.map(function (crua, i) {
    return crua.map(function (v, j) {
      var f = formulas[i][j];
      if (!f || !suspeita(v, j)) return v;
      /* Um texto diferente do que a fórmula mostra é um texto novo. Já um
         número ou uma data, numa coluna de texto, só pode ter saído dela,
         mesmo que ela agora mostre outro (a que diz a hora). */
      if (typeof v === 'string' && String(vistos[i][j]) !== v) return v;
      var json = textoDuvidoso(f) && posicaoDoJson >= coluna ? crua[posicaoDoJson - coluna] : '';
      return textoDaFormula(f, json ? campoDoConteudo(lerJson(json, null), nomes[coluna + j]) : undefined);
    });
  });
}

/* As colunas em que alguém escreve, em faixas: as de texto entre as leves, e
   cada texto corrido que mora entre as pesadas (a nota do mestre, a descrição
   do pacote). O que o sistema serializa começa com um marcador que a planilha
   não converte. */
function faixasDeTexto(definicao) {
  var tipos = tiposPorPosicao(definicao), cab = cabecalho(definicao), n = quantasLeves(definicao), leves = [], faixas = [];
  definicao.colunas.forEach(function (c, i) {
    var x = { coluna: c, posicao: cab.posicoes[i] }, tipo = tipos[x.posicao];
    if (tipo !== 'texto' && tipo !== 'simples') return;
    if (i < n) leves.push(x);
    else if (tipo === 'texto' && !/Json$|^(imagem|avatar|miniatura|armazenamento|resumo|gravacao)$/.test(c)) faixas.push([x]);
  });
  return leves.length ? [leves].concat(faixas) : faixas;
}

/* Cada texto que a planilha converteu nesta aba: { coluna, posicao, linha,
   tipo: 'formulas'|'numeros'|'datas'|'logicos', formula }. E, com o tipo
   'duvidas', cada texto que já é texto e pode ter vindo de uma fórmula que
   não diz tudo (textoDuvidoso). Só lê. */
function textosConvertidos(definicao) {
  var folha = aba(definicao), n = ultimaLinha(folha) - 1, achados = [];
  if (n < 1) return achados;
  faixasDeTexto(definicao).forEach(function (colunas) {
    var posicoes = colunas.map(function (x) { return x.posicao; }), de = Math.min.apply(null, posicoes), nc = Math.max.apply(null, posicoes) - de + 1;
    var valores = lerFaixa(folha, 2, de, n, nc);
    anotarLeitura(n * nc);
    folha.getRange(2, de, n, nc).getFormulas().forEach(function (formulas, i) {
      colunas.forEach(function (x) {
        var f = formulas[x.posicao - de], v = valores[i][x.posicao - de];
        var tipo = f ? 'formulas' : typeof v === 'number' ? 'numeros' : typeof v === 'boolean' ? 'logicos' : ehData(v) ? 'datas' : textoDuvidoso(v) ? 'duvidas' : '';
        if (tipo) achados.push({ coluna: x.coluna, posicao: x.posicao, linha: i + 2, tipo: tipo, formula: f || (tipo === 'duvidas' ? v : '') });
      });
    });
  });
  return achados;
}

function ultimaLinha(folha) {
  anotarChamada();
  return folha.getLastRow();
}

function grade(folha) {
  anotarChamada();
  return folha.getMaxRows();
}



/* =====================================================================
   LEITURAS EM LOTE — O SERVIÇO AVANÇADO DO SHEETS (opcional, v2.46)
   ---------------------------------------------------------------------
   `getRange().getValues()` lê UMA faixa retangular por viagem, e achar o
   tamanho da aba custa outra (`getLastRow`), além de abrir a aba
   (`getSheetByName`). Varrer quatro abas pequenas para decidir um acesso
   eram doze viagens.

   `Sheets.Spreadsheets.Values.batchGet` lê VÁRIAS faixas numa viagem só,
   de abas diferentes, e aceita faixa aberta no fim ("'ABA'!A2:I"): a
   resposta vem até a última linha com conteúdo, sem `getLastRow`. Ele é
   do serviço avançado "Google Sheets API", que precisa ser ligado no
   editor do Apps Script (Serviços → Google Sheets API → Adicionar, com o
   identificador `Sheets`). Ver docs/PERFORMANCE.md.

   O CAMINHO DE SEMPRE CONTINUA SENDO O PADRÃO
     · sem o serviço habilitado, nada aqui é usado: `Sheets` não existe e
       toda leitura segue por getValues, como antes;
     · `RAMA_SHEETS_API = 0` em Script Properties desliga o atalho mesmo
       com o serviço habilitado;
     · se a chamada falhar — cota, erro interno, API desabilitada no
       projeto, autorização —, o erro vai para o log (console.error quando
       é configuração, console.warn quando é passageiro) e a execução
       inteira volta ao caminho de sempre. A leitura nunca fica sem
       resposta por causa do atalho.

   O QUE É DIFERENTE NA RESPOSTA, E COMO FICA IGUAL
     · células vazias no fim de cada linha e linhas vazias no fim da
       faixa NÃO vêm: aqui elas voltam como '' até o tamanho pedido;
     · `UNFORMATTED_VALUE`: números, zero e booleanos chegam como número e
       booleano — o mesmo que getValues entrega;
     · data é o único tipo que getValues entrega como objeto Date. O
       R.A.M.A. grava datas como texto ISO ou milissegundos, mas uma
       célula que a planilha tenha transformado em data chegaria aqui como
       texto formatado. As colunas de data (nome terminado em "Em", e
       `ultimaAtividade`) são conferidas: valor que não seja ISO, número ou
       vazio faz ESTA leitura voltar ao caminho de sempre;
     · a ordem e a quantidade de faixas da resposta são conferidas com o
       pedido; qualquer divergência volta ao caminho de sempre.
   ===================================================================== */

var PROPRIEDADE_SERVICO_SHEETS = 'RAMA_SHEETS_API';

function servicoAvancado() {
  var e = exec();
  if (e.servico !== undefined) return e.servico;
  var s = null;
  try {
    if (typeof Sheets !== 'undefined' && Sheets && Sheets.Spreadsheets && Sheets.Spreadsheets.Values &&
        typeof Sheets.Spreadsheets.Values.batchGet === 'function' &&
        String(propriedade(PROPRIEDADE_SERVICO_SHEETS, '1')) !== '0') {
      s = Sheets;
    }
  } catch (erro) {
    s = null;
  }
  e.servico = s;
  return s;
}

function idDaPlanilha() {
  var e = exec();
  if (!e.idDaPlanilha) {
    e.idDaPlanilha = propriedade('RAMA_PLANILHA_ID', '') || planilha().getId();
  }
  return e.idDaPlanilha;
}

function letraDaColuna(n) {
  var s = '';
  var x = n;
  while (x > 0) {
    var r = (x - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    x = Math.floor((x - 1) / 26);
  }
  return s;
}

/* nl ausente: faixa aberta, até a última linha com conteúdo. Sem coluna
   (coluna 0): a linha inteira, "'ABA'!1:1" — o cabeçalho, de qualquer
   largura. */
function faixaA1(nome, linha, coluna, nl, nc) {
  if (!coluna) return "'" + String(nome).replace(/'/g, "''") + "'!" + linha + ':' + linha;
  return "'" + String(nome).replace(/'/g, "''") + "'!" +
    letraDaColuna(coluna) + linha + ':' + letraDaColuna(coluna + nc - 1) + (nl ? String(linha + nl - 1) : '');
}

/* A falha do atalho é registrada uma vez por execução, com a natureza
   dela: configuração (o serviço existe mas a API não está liberada para
   o projeto, ou falta autorização) ou passageira. */
function registrarFalhaDoServico(erro) {
  var texto = String(erro && erro.message ? erro.message : erro);
  var configuracao = /has not been used|is disabled|not enabled|PERMISSION_DENIED|insufficient|authoriz|autoriz|Requested entity was not found/i.test(texto);
  anotar('loteFalhou', 1);
  if (configuracao) {
    console.error('R.A.M.A.: o serviço avançado do Sheets não respondeu por configuração ou autorização — seguindo pelo caminho padrão. ' +
      'Confira docs/PERFORMANCE.md ("Leituras em lote"). Detalhe: ' + texto);
  } else {
    console.warn('R.A.M.A.: leitura em lote falhou agora — seguindo pelo caminho padrão nesta requisição. Detalhe: ' + texto);
  }
}

var REGEX_DATA_ISO = /^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/;

function colunaDeData(nome) {
  return /Em$/.test(nome) || nome === 'ultimaAtividade';
}

/* Lê as faixas pedidas numa viagem. pedidos: [{ nome, linha, coluna,
   nl (ausente = aberta), nc, definicao?, colunasDeData? }]. Devolve um
   array paralelo de matrizes completadas com '', ou null quando o atalho
   não está disponível, falhou ou devolveu algo que não confere — e aí
   quem chamou segue pelo caminho de sempre. */
function lerFaixasEmLote(pedidos) {
  if (!pedidos || !pedidos.length) return [];
  var S = servicoAvancado();
  var e = exec();
  if (!S || e.servicoFalhou) return null;

  var faixas = pedidos.map(function (p) { return faixaA1(p.nome, p.linha, p.coluna, p.nl, p.nc); });
  /* O lote lê a planilha por outro caminho e não enxerga o que esta execução
     gravou e ainda está no buffer. */
  if (e.porEnviar) { SpreadsheetApp.flush(); e.porEnviar = false; }
  var resposta;
  try {
    anotarChamada();
    anotar('leituras', 1);
    anotar('lotesSheets', 1);
    resposta = S.Spreadsheets.Values.batchGet(idDaPlanilha(), {
      ranges: faixas,
      majorDimension: 'ROWS',
      valueRenderOption: 'UNFORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING',
    });
  } catch (erro) {
    e.servicoFalhou = true;
    registrarFalhaDoServico(erro);
    return null;
  }

  var recebidas = (resposta && resposta.valueRanges) || [];
  if (recebidas.length !== pedidos.length) {
    e.servicoFalhou = true;
    registrarFalhaDoServico(new Error('o lote devolveu ' + recebidas.length + ' faixas para ' + pedidos.length + ' pedidas'));
    return null;
  }

  var celulas = 0;
  var saida = [];
  for (var i = 0; i < pedidos.length; i++) {
    var p = pedidos[i];
    var vr = recebidas[i] || {};
    /* A faixa devolvida tem de ser da aba pedida: a API devolve na mesma
       ordem, e isto confere que não houve troca. */
    var nomeDevolvido = String(vr.range || '').replace(/!.*$/, '').replace(/^'|'$/g, '').replace(/''/g, "'");
    if (vr.range !== undefined && nomeDevolvido !== String(p.nome)) {
      e.servicoFalhou = true;
      registrarFalhaDoServico(new Error('faixa trocada no lote: pedida ' + p.nome + ', veio ' + nomeDevolvido));
      return null;
    }
    var valores = Array.isArray(vr.values) ? vr.values : [];
    var nl = p.nl ? p.nl : valores.length;
    /* Linha inteira: a largura é a que veio (pelo menos a pedida). */
    var nc = p.coluna ? p.nc : Math.max(p.nc || 0, valores[0] ? valores[0].length : 0);
    var matriz = [];
    for (var l = 0; l < nl; l++) {
      var crua = valores[l] || [];
      var linha = [];
      for (var c = 0; c < nc; c++) {
        var v = crua[c];
        linha.push(v === undefined || v === null ? '' : v);
      }
      matriz.push(linha);
    }
    celulas += nl * nc;

    /* Datas: só texto ISO, número ou vazio passam. */
    if (p.colunasDeData && p.colunasDeData.length) {
      for (var d = 0; d < p.colunasDeData.length; d++) {
        var col = p.colunasDeData[d];
        for (var r = 0; r < matriz.length; r++) {
          var x = matriz[r][col];
          if (x === '' || typeof x === 'number' || (typeof x === 'string' && REGEX_DATA_ISO.test(x))) continue;
          anotar('loteDataDivergente', 1);
          saida.push(null);
          matriz = null;
          break;
        }
        if (!matriz) break;
      }
      if (!matriz) continue;
    }
    saida.push(matriz);
  }
  medidor().celulas += celulas;
  return saida;
}

/* As colunas de data dentro de um recorte [menor..maior] da aba. */
function colunasDeDataNoRecorte(definicao, cab, menor, maior) {
  var saida = [];
  definicao.colunas.forEach(function (nome, i) {
    if (!colunaDeData(nome)) return;
    var p = cab.posicoes[i];
    if (p >= menor && p <= maior) saida.push(p - menor);
  });
  return saida;
}

/* PRÉ-CARGA DE VARREDURAS
   As abas que uma ação vai varrer, lidas numa viagem e guardadas onde a
   varredura de sempre procuraria (e.varreduras). Depois disso lerLeves e
   lerTudo respondem da memória, com registros IGUAIS aos que a varredura
   montaria — mesmas colunas, mesmo número de linha, mesma gramática.

   lista: [{ definicao, tudo?, extras?: ['coluna', …] }]
     tudo     a varredura completa (lerTudo) em vez da leve
     extras   colunas fora das leves lidas inteiras na mesma viagem e
              servidas depois por lerCelulas (a data da foto, por exemplo).
              Os ids vêm outra vez, depois delas: é por eles que se sabe de
              quem é cada valor

   Só entram abas cujo cabeçalho já está conhecido (na memória ou no
   cache): uma aba nova ou ausente segue pelo caminho de sempre. NÃO grava
   `e.ultimas` — a faixa aberta termina na última linha com conteúdo NAS
   COLUNAS PEDIDAS, e quem acrescenta linhas precisa da última da aba. */
function preCarregar(lista) {
  if (!servicoAvancado() || exec().servicoFalhou) return 0;
  var e = exec();
  var pedidos = [];
  var destinos = [];

  /* Cabeçalhos que ainda não se sabe (cache vazio ou expirado): todos numa
     viagem antes, para a pré-carga não pular essas abas. */
  var semCabecalho = (lista || []).filter(function (item) { return !cabecalhoConhecido(item.definicao); });
  if (semCabecalho.length) {
    var vistos = {};
    semCabecalho = semCabecalho.filter(function (item) {
      if (vistos[item.definicao.nome]) return false;
      vistos[item.definicao.nome] = true;
      return true;
    });
    var linhas = lerFaixasEmLote(semCabecalho.map(function (item) {
      return { nome: item.definicao.nome, linha: 1, coluna: 0, nl: 1, nc: item.definicao.colunas.length };
    }));
    if (!linhas) return 0;
    semCabecalho.forEach(function (item, i) {
      if (!linhas[i]) return;
      e.cabecalhos[item.definicao.nome] = montarCabecalho(item.definicao, linhas[i][0]);
    });
    guardarCabecalhos();
    anotar('cabecalhosEmLote', semCabecalho.length);
  }

  (lista || []).forEach(function (item) {
    var definicao = item.definicao;
    var n = quantasLeves(definicao);
    var completa = item.tudo || n >= definicao.colunas.length;
    var rotulo = completa ? 'tudo' : 'leves';
    var chave = definicao.nome + '#' + rotulo;
    var cab = cabecalhoConhecido(definicao);
    if (!cab) return;

    if (!e.varreduras[chave]) {
      var quantas = completa ? definicao.colunas.length : n;
      var posicoes = cab.posicoes.slice(0, quantas);
      var menor = 0, maior = 0;
      posicoes.forEach(function (p) {
        if (!p) return;
        if (!menor || p < menor) menor = p;
        if (p > maior) maior = p;
      });
      if (menor) {
        pedidos.push({ nome: definicao.nome, linha: 2, coluna: menor, nc: maior - menor + 1,
          colunasDeData: colunasDeDataNoRecorte(definicao, cab, menor, maior) });
        destinos.push({ tipo: 'varredura', definicao: definicao, cab: cab, chave: chave, quantas: quantas, menor: menor, leve: !completa });
      }
    }

    var avulsas = (item.extras || []).filter(function (coluna) { return cab.mapa[coluna] && !e.colunas[definicao.nome + '#' + coluna]; });
    avulsas.forEach(function (coluna) {
      pedidos.push({ nome: definicao.nome, linha: 2, coluna: cab.mapa[coluna], nc: 1, colunasDeData: colunaDeData(coluna) ? [0] : [] });
      destinos.push({ tipo: 'coluna', chave: definicao.nome + '#' + coluna });
    });
    if (avulsas.length) {
      pedidos.push({ nome: definicao.nome, linha: 2, coluna: cab.posicoes[definicao.colunas.indexOf(definicao.chave)], nc: 1 });
      destinos.push({ tipo: 'chaves', de: avulsas.map(function (coluna) { return definicao.nome + '#' + coluna; }) });
    }
  });

  if (!pedidos.length) return 0;
  var respostas = lerFaixasEmLote(pedidos);
  if (!respostas) return 0;

  var guardadas = 0, avulsas = {};
  function porLinha(valores) {
    var saida = {};
    valores.forEach(function (l, k) { saida[k + 2] = l[0]; });
    return saida;
  }
  destinos.forEach(function (d, i) {
    var valores = respostas[i];
    if (!valores) return; /* esta faixa não conferiu: fica para o caminho de sempre */
    if (d.tipo === 'coluna') { avulsas[d.chave] = porLinha(valores); return; }
    if (d.tipo === 'chaves') {
      var ids = porLinha(valores);
      d.de.forEach(function (chave) {
        if (!avulsas[chave]) return;
        e.colunas[chave] = { valores: avulsas[chave], chaves: ids };
        guardadas++;
      });
      return;
    }
    var colunas = d.definicao.colunas.slice(0, d.quantas);
    e.varreduras[d.chave] = valores.map(function (crua, k) {
      var daLinha = posicoesParaLinha(d.definicao, d.cab, crua, d.menor);
      var registro = montarRegistro(d.definicao, colunas, daLinha.slice(0, d.quantas), d.menor, crua, k + 2, d.leve);
      if (daLinha !== d.cab.posicoes) registro._ordemDeclarada = true;
      return registro;
    });
    guardadas++;
  });
  anotar('preCarregadas', guardadas);
  return guardadas;
}

/* Uma faixa só (v2.46). Com o serviço avançado e a aba ainda não aberta
   nesta execução, vai pelo lote: uma viagem em vez de duas (abrir a aba
   e ler). Com a aba já aberta, ou sem o serviço, é o getValues de
   sempre — o tipo dos valores é exatamente o mesmo. */
function lerFaixaUnica(definicao, linha, coluna, nl, nc) {
  var e = exec();
  if (servicoAvancado() && !e.servicoFalhou && !e.folhas[definicao.nome]) {
    var cab = cabecalhoConhecido(definicao);
    var datas = cab ? colunasDeDataNoRecorte(definicao, cab, coluna, coluna + nc - 1) : [];
    var r = lerFaixasEmLote([{ nome: definicao.nome, linha: linha, coluna: coluna, nl: nl, nc: nc, colunasDeData: datas }]);
    if (r && r[0]) return r[0];
  }
  return lerFaixaDaAba(definicao, linha, coluna, nl, nc);
}

/* O cabeçalho, se já se sabe — sem ler a planilha para descobrir. */
function cabecalhoConhecido(definicao) {
  var e = exec();
  if (e.cabecalhos[definicao.nome]) return e.cabecalhos[definicao.nome];
  var doCache = cabecalhosDoCache();
  if (doCache && doCache[definicao.nome]) {
    e.cabecalhos[definicao.nome] = doCache[definicao.nome];
    return doCache[definicao.nome];
  }
  return null;
}

/* =====================================================================
   PROPRIEDADES
   ---------------------------------------------------------------------
   `getProperties()` traz todas de uma vez. Antes, cada `propriedade()`
   era uma chamada ao serviço — e `planilha()` chamava uma por vez que
   alguém tocasse numa aba.
   ===================================================================== */

function propriedades() {
  var e = exec();
  if (!e.propriedades) {
    e.propriedades = PropertiesService.getScriptProperties().getProperties() || {};
  }
  return e.propriedades;
}

function propriedade(chave, padrao) {
  var v = propriedades()[chave];
  return (v === null || v === undefined || v === '') ? padrao : v;
}

/* Escrever uma propriedade invalida a cópia desta execução. */
function definirPropriedade(chave, valor) {
  exec().gravou = true;
  PropertiesService.getScriptProperties().setProperty(chave, String(valor));
  exec().propriedades = null;
}

function apagarPropriedade(chave) {
  exec().gravou = true;
  PropertiesService.getScriptProperties().deleteProperty(chave);
  exec().propriedades = null;
}

/* Uma propriedade só, como está AGORA, sem reler todas as outras. Uma
   falha do serviço sobe: vazio quer dizer que ela não existe. */
function propriedadeAgora(chave) {
  var v = PropertiesService.getScriptProperties().getProperty(chave), e = exec();
  v = v === null || v === undefined ? '' : String(v);
  if (e.propriedades) e.propriedades[chave] = v;
  return v;
}

/* Esquece a cópia desta execução: a próxima leitura é a de agora. Para
   decidir, dentro da trava, sobre algo que outra requisição pode ter mudado. */
function relerPropriedades() {
  exec().propriedades = null;
}

/* =====================================================================
   PLANILHA E ABAS
   ===================================================================== */

function planilha() {
  var e = exec();
  if (e.planilha) return e.planilha;

  var id = propriedade('RAMA_PLANILHA_ID', '');
  anotarChamada();
  if (id) { e.planilha = SpreadsheetApp.openById(id); return e.planilha; }

  var ativa = SpreadsheetApp.getActiveSpreadsheet();
  if (ativa) { e.planilha = ativa; return e.planilha; }

  throw new Error('Sem planilha: defina RAMA_PLANILHA_ID em Script Properties ou vincule o script a uma planilha.');
}

/* Cada aba é procurada uma vez por execução, pelo nome.

   A tentação aqui é trocar isto por `getSheets()` uma vez e um mapa
   nome→aba. Não vale: montar o mapa pede `getName()` de cada aba da
   planilha (são dezesseis), e se o Google cobrar por isso a conta piora
   em vez de melhorar. Este arquivo mede chamadas; ele não tem como
   decidir o que o serviço cobra por dentro. O ganho seguro é o outro:
   tocar em MENOS abas por requisição. */
function aba(definicao) {
  if (!abaExiste(definicao)) throw new Error('A aba ' + definicao.nome + ' não existe. Rode setupRama().');
  return exec().folhas[definicao.nome];
}

/* A aba existe? Diferente de um try em aba(): se a planilha não responder,
   o erro sobe, em vez de parecer que ela não existe. */
function abaExiste(definicao) {
  var e = exec();
  if (e.folhas[definicao.nome]) return true;
  anotarChamada();
  var folha = planilha().getSheetByName(definicao.nome);
  if (folha) e.folhas[definicao.nome] = folha;
  /* Apagada à mão: o cabeçalho guardado ainda a daria por existente. */
  else if (cabecalhosDoCache()) cacheApagar(chaveDosCabecalhos());
  return !!folha;
}

/* fn(), ou `sem` quando a aba ainda não foi criada (o setupRama desta versão
   não rodou). Só isso: um erro de leitura sobe. Tomado por "a aba não existe",
   ele faria quem pergunta concluir que não há nada gravado, e a gravação
   seguinte começaria do zero por cima do que há. */
function seAbaExistir(definicao, sem, fn) {
  if (!cabecalhoConhecido(definicao) && !abaExiste(definicao)) return sem;
  try {
    return fn();
  } catch (erro) {
    if ((erro && erro.recusa) || abaExiste(definicao)) throw erro;
    return sem;
  }
}

/* O mapa nome→número da coluna, lido do cabeçalho de verdade.

   Uma coluna declarada aqui mas ausente da planilha fica com posição
   zero: quem lê recebe string vazia, quem grava não escreve nada. É o
   comportamento certo para uma aba que ainda não passou pelo setupRama
   desta versão — funciona degradado em vez de estourar.

   ---------------------------------------------------------------------
   POR QUE OS CABEÇALHOS FICAM EM CACHE
   ---------------------------------------------------------------------

   Ler o cabeçalho é uma chamada ao Sheets por aba tocada. Uma
   requisição que encosta em quatro abas paga quatro viagens antes de
   ler o primeiro dado útil — para buscar uma linha que praticamente
   nunca muda.

   Por isso os cabeçalhos de TODAS as abas moram numa única entrada de
   cache, carregada de uma vez na primeira necessidade. Uma leitura de
   cache no lugar de quatro do Sheets.

     chave       'rama.cabecalhos.' + a época + '.' + a assinatura do
                 esquema (v2.15)
     validade    seis horas
     invalidação setupRama() avança a época; toda entrada anterior
                 deixa de valer na hora
     ausência    lê da planilha, aba por aba, e regrava

   A ASSINATURA DO ESQUEMA
   ---------------------------------------------------------------------
   O cache é do projeto, não da versão: uma implantação nova e uma
   antiga, no ar uma depois da outra, leem as mesmas chaves. E o mapa
   guardado leva a LARGURA da linha — quantas colunas uma gravação
   escreve. Um backend que declara dez colunas lendo o mapa de outro que
   declara onze gravaria vazio na décima primeira. Foi o risco real
   achado na v2.15: voltar a implantação para a v2.14 com o mapa da v2.15
   no cache apagaria o manifesto das fichas em blocos na primeira
   gravação.

   Por isso a chave leva um resumo das colunas declaradas. Versões com o
   mesmo desenho de planilha dividem o cache; versões com desenhos
   diferentes nunca leem o mapa uma da outra — cada uma calcula o seu a
   partir da planilha.

   O cabeçalho de uma aba muda quando o setupRama acrescenta coluna, e
   é exatamente aí que a época avança. Mexer nas colunas À MÃO, direto
   na planilha, é o caso que este cache não cobre — e a saída é a mesma
   de sempre: rodar setupRama() depois. A gravação ainda confere a
   coluna-chave antes de escrever, então uma referência errada é
   recusada em vez de aplicada.

   Nada aqui é privado: é o nome das colunas, o mesmo para todo mundo. */

var SEGUNDOS_CACHE_CABECALHO = 21600;

function chaveDosCabecalhos() { return 'rama.cabecalhos.' + epoca() + '.' + assinaturaDoEsquema(); }

/* Doze caracteres do SHA-256 dos nomes das abas e das colunas
   declaradas. Calculada uma vez por execução. */
function assinaturaDoEsquema() {
  var e = exec();
  if (e.assinatura) return e.assinatura;

  var desenho = Object.keys(ABAS).map(function (k) {
    return ABAS[k].nome + ':' + ABAS[k].colunas.join(',');
  }).join('|');

  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, desenho, Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < 6; i++) {
    var b = (bytes[i] + 256) % 256;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  e.assinatura = hex;
  return hex;
}

function cabecalhosDoCache() {
  var e = exec();
  if (e.cacheDeCabecalhos !== undefined) return e.cacheDeCabecalhos;

  var bruto = cacheLer(chaveDosCabecalhos());
  e.cacheDeCabecalhos = bruto ? lerJson(bruto, null) : null;
  return e.cacheDeCabecalhos;
}

function guardarCabecalhos() {
  var e = exec();
  var guardar = {};

  var doCache = cabecalhosDoCache() || {};
  Object.keys(doCache).forEach(function (k) { guardar[k] = doCache[k]; });
  Object.keys(e.cabecalhos).forEach(function (k) { guardar[k] = e.cabecalhos[k]; });

  e.cacheDeCabecalhos = guardar;
  cacheGravar(chaveDosCabecalhos(), JSON.stringify(guardar), SEGUNDOS_CACHE_CABECALHO);
}

function cabecalho(definicao) {
  var e = exec();
  var guardado = e.cabecalhos[definicao.nome];
  if (guardado) return guardado;

  var doCache = cabecalhosDoCache();
  if (doCache && doCache[definicao.nome]) {
    e.cabecalhos[definicao.nome] = doCache[definicao.nome];
    return doCache[definicao.nome];
  }

  var folha = aba(definicao);
  anotarChamada();
  var largura = Math.max(folha.getLastColumn(), definicao.colunas.length);
  var linha = lerFaixa(folha, 1, 1, 1, largura)[0];

  guardado = montarCabecalho(definicao, linha);
  e.cabecalhos[definicao.nome] = guardado;
  guardarCabecalhos();
  return guardado;
}

/* O cabeçalho a partir da linha 1 já lida — pelo getValues de sempre ou
   pela pré-carga em lote (v2.46). Uma conta só para os dois caminhos. */
function montarCabecalho(definicao, linhaLida) {
  var linha = (linhaLida || []).slice();
  while (linha.length < definicao.colunas.length) linha.push('');
  var guardado;

  var mapa = {};
  for (var i = 0; i < linha.length; i++) {
    var nome = String(linha[i]).trim();
    if (nome && !mapa[nome]) mapa[nome] = i + 1;
  }

  /* Quais posições o cabeçalho já reivindica para alguma coluna
     DECLARADA. Só elas contam: uma coluna que a mesa acrescentou por
     conta própria não impede nada. */
  var reivindicadas = {};
  definicao.colunas.forEach(function (c) { if (mapa[c]) reivindicadas[mapa[c]] = c; });

  /* ---------------------------------------------------------------
     A REDE DE SEGURANÇA DO CABEÇALHO
     ---------------------------------------------------------------
     Até a v2.1 este arquivo lia as colunas por POSIÇÃO e ignorava o
     cabeçalho. Ler pelo NOME conserta a aba cujas colunas estão fora
     da ordem declarada — mas troca um problema por outro: se o
     cabeçalho não tiver o nome exato, a coluna passa a ser lida como
     VAZIA.

     Isso é catastrófico em silêncio. Numa aba USUARIOS cujo cabeçalho
     perdeu "hashSenha", toda senha do mundo passa a estar errada, e a
     tela diz "usuário ou senha incorretos" sem nenhuma pista de que o
     problema é a planilha.

     Então: nome primeiro, posição declarada como rede. A rede só é
     usada quando a posição não pertence a NENHUMA outra coluna
     declarada — porque ler a coluna do vizinho seria pior do que ler
     vazio.

     As duas listas são diferentes de propósito:

       recuperadas  o nome sumiu do cabeçalho, mas a posição declarada
                    estava livre e a coluna continua legível. É um
                    AVISO: vale consertar, não impede nada.

       ilegiveis    o nome sumiu e a posição declarada pertence a outra
                    coluna. Aí a coluna volta vazia de verdade, e quem
                    depende dela precisa parar em vez de tratar o vazio
                    como resposta. */
  var recuperadas = [];
  var ilegiveis = [];

  var posicoes = definicao.colunas.map(function (c, i) {
    if (mapa[c]) return mapa[c];

    var declarada = i + 1;
    if (reivindicadas[declarada]) { ilegiveis.push(c); return 0; }

    recuperadas.push(c);
    return declarada;
  });

  var maior = 0;
  posicoes.forEach(function (p) { if (p > maior) maior = p; });

  guardado = {
    mapa: mapa,
    posicoes: posicoes,
    /* 1, 2, 3… — a ordem em que o código declara as colunas. É a
       gramática das linhas gravadas pela v2 numa aba desalinhada. */
    declaradas: definicao.colunas.map(function (c, i) { return i + 1; }),
    /* Os nomes que o cabeçalho não tinha mas a posição salvou. */
    recuperadas: recuperadas,
    /* Os nomes que nem a posição salvou: estes voltam vazios. */
    ilegiveis: ilegiveis,
    largura: Math.max(maior, 1),
    /* Verdadeiro quando a ordem física bate com a declarada. É o caso
       de toda planilha criada por esta versão, e o caminho em que a
       leitura por faixa é mais justa. */
    alinhado: posicoes.every(function (p, i) { return p === i + 1; }),
  };

  return guardado;
}

/* Onde a coluna está, pelo nome ou, perdido o nome, pela posição declarada:
   a mesma conta das leituras. 0: ilegível. */
function posicaoDaColuna(definicao, nome) {
  return cabecalho(definicao).posicoes[definicao.colunas.indexOf(nome)] || 0;
}

/* As colunas que voltam VAZIAS porque nem o nome nem a posição
   resolveram. Vazio quer dizer que a aba está legível.

   Não confundir com `recuperadas`: essas o cabeçalho perdeu, mas a
   posição declarada salvou, e o dado continua chegando inteiro. */
function colunasIlegiveis(definicao) {
  return seAbaExistir(definicao, definicao.colunas.slice(), function () { return cabecalho(definicao).ilegiveis || []; });
}

/* As colunas que o cabeçalho perdeu e a posição declarada salvou.
   Vale consertar com setupRama(), mas nada está quebrado. */
function colunasRecuperadas(definicao) {
  return seAbaExistir(definicao, [], function () { return cabecalho(definicao).recuperadas || []; });
}

/* Quantas colunas do começo da declaração são baratas. */
function quantasLeves(definicao) {
  var n = definicao.leves;
  if (!n || n > definicao.colunas.length) return definicao.colunas.length;
  return n;
}

/* =====================================================================
   LEITURA
   ===================================================================== */

/* =====================================================================
   O CONTEÚDO É DO REGISTRO QUE FOI PEDIDO
   ---------------------------------------------------------------------
   Achar a linha e ler o que há nela são dois momentos. Entre um e outro,
   outra execução pode excluir um registro mais acima: as linhas sobem, e o
   número guardado passa a ser o do registro de outra pessoa. O número da
   linha diz onde procurar, e nunca quem está lá.

   A REGRA
     Quem lê conteúdo por número de linha lê também de quem a linha é, na
     mesma faixa ou DEPOIS do conteúdo, e compara com o registro que tinha:
     o id e as colunas que decidem o acesso. Uma linha só sobe. Então, se o
     registro estava nela antes e está nela depois, estava nela no meio.
     Conferir ANTES de ler o conteúdo não provaria nada.

   QUANDO NÃO CONFERE
     Nada sai. planilhaMudou() interrompe a ação inteira, e
     refazendoSeMudou() a faz de novo com a permissão e as linhas de agora:
     o registro que só mudou de lugar é achado onde está, o que foi excluído
     não é achado, e o que deixou de ser desta pessoa é recusado.
     Depois de três vezes, a resposta é `ocupado`, que o site já sabe tentar
     de novo.

   O QUE NÃO PASSA POR AQUI
     A varredura (lerLeves, lerTudo) é uma faixa só, e por isso inteira. Os
     blocos da ficha e do combate se conferem pelo conteúdo: dono, geração,
     posição e SHA-256. Dentro da trava ninguém mais escreve.
   ===================================================================== */

var TENTATIVAS_DE_LEITURA = 3;

function planilhaMudou(definicao) {
  var erro = new Error('A aba ' + definicao.nome + ' mudou enquanto era lida.');
  erro.recusa = 'ocupado';
  erro.releitura = true;
  return erro;
}

/* fn(), de novo quando a planilha mudou no meio da leitura. Só enquanto nada
   foi gravado: repetir uma gravação não é ler de novo. Se ela já aconteceu, a
   falha sobe como outra qualquer, sem o `ocupado` que diria que nada houve. */
function refazendoSeMudou(fn) {
  var gravouAntes = exec().gravou;
  try {
    for (var vez = 1; ; vez++) {
      exec().gravou = false;
      try {
        return fn();
      } catch (erro) {
        if (!erro || !erro.releitura) throw erro;
        if (exec().gravou) throw new Error(erro.message);
        if (vez >= TENTATIVAS_DE_LEITURA) throw erro;
        recomecarExecucao();
      }
    }
  } finally {
    if (gravouAntes) exec().gravou = true;
  }
}

/* O ACESSO É DECIDIDO ANTES, E O CONTEÚDO PODE TER MUDADO DEPOIS
   Uma imagem mora numa aba, e quem pode vê-la é decidido em outra. Entre as
   duas, o mestre pode tirar o acesso E trocar a imagem: a decisão valia para
   a imagem antiga, e a nova nunca foi mostrada a esta pessoa. Um conteúdo
   gravado depois que esta leitura começou faz a ação recomeçar, com a
   permissão de agora. Na segunda vez que a mesma versão aparece, a permissão
   já foi lida depois dela, e ela sai. */
function conferirMomento(definicao, registro) {
  var e = exec();
  if (!registro || e.presa || e.gravou) return registro;
  if (!(instanteDe(String(registro.atualizadoEm || '')) > e.comecou)) return registro;
  var versao = definicao.nome + '#' + registro[definicao.chave] + '#' + registro.atualizadoEm;
  if (e.vistas[versao]) return registro;
  e.vistas[versao] = true;
  throw planilhaMudou(definicao);
}

/* =====================================================================
   DUAS GRAMÁTICAS NA MESMA ABA
   ---------------------------------------------------------------------
   Este bloco existe por causa de um problema concreto e silencioso.

   O QUE ACONTECEU
   ---------------------------------------------------------------------
   A v2 acrescentou a coluna `visibilidade` ao HOMEBREW e às CAMPANHAS.
   O setupRama põe coluna nova no FIM da aba — é a única forma de não
   mover dado de lugar. Mas o código declara `visibilidade` no MEIO da
   lista, e a v2 lia e gravava por POSIÇÃO na lista declarada.

   Numa planilha criada já na v2, os dois coincidem e nada acontece.
   Numa planilha que veio da v1, não coincidem, e a aba passou a ter
   linhas em duas gramáticas diferentes:

     linha da v1   segue o cabeçalho: …, criadoEm, atualizadoEm, rev,
                   dadosJson, e a última célula vazia
     linha da v2   segue a lista declarada: …, visibilidade, criadoEm,
                   atualizadoEm, rev, dadosJson

   Ler tudo pelo cabeçalho conserta as linhas da v1 e quebra as da v2.
   Ler tudo por posição faz o contrário. Nenhuma das duas serve sozinha.

   COMO ISTO SE RESOLVE
   ---------------------------------------------------------------------
   Cada linha diz de qual gramática ela é, e o sinal é o JSON: numa aba
   dessas há sempre uma coluna que guarda um objeto serializado, e um
   objeto serializado começa com chave. A célula que estiver com o JSON
   revela qual leitura vale para AQUELA linha.

   Nada é movido. A escolha é de leitura, e acontece só nas abas cujo
   cabeçalho está fora da ordem declarada — que o `alinhado` já sabe
   dizer. Quando a aba está alinhada, este código não roda.

   A primeira gravação numa linha da v2 reescreve todas as colunas pelo
   cabeçalho, e ela passa a ser uma linha normal. O conserto é
   progressivo e nunca precisa de uma passagem que reorganize a
   planilha inteira.
   ===================================================================== */

function pareceJson(valor) {
  var t = String(valor === undefined || valor === null ? '' : valor);
  return t.charAt(0) === '{' || t.charAt(0) === '[';
}

function posicoesParaLinha(definicao, cab, crua, deslocamento) {
  if (cab.alinhado || !definicao.json) return cab.posicoes;

  var i = definicao.colunas.indexOf(definicao.json);
  if (i < 0) return cab.posicoes;

  var porNome = cab.posicoes[i];
  var porOrdem = i + 1;
  if (!porNome || porNome === porOrdem) return cab.posicoes;

  var doNome = crua[porNome - deslocamento];
  var daOrdem = crua[porOrdem - deslocamento];

  /* O cabeçalho tem a última palavra: só quando ele NÃO aponta para um
     JSON e a ordem declarada aponta é que a linha é lida da outra
     forma. Assim uma célula vazia dos dois lados não muda nada. */
  if (pareceJson(doNome)) return cab.posicoes;
  if (pareceJson(daOrdem)) return cab.declaradas;

  return cab.posicoes;
}

/* Monta um registro a partir de uma linha crua e das posições das
   colunas que foram lidas. */
function montarRegistro(definicao, colunas, posicoes, deslocamento, crua, numeroDaLinha, leve) {
  var registro = { _linha: numeroDaLinha, _geracao: exec().geracao };
  if (leve) registro._leve = true;

  for (var i = 0; i < colunas.length; i++) {
    var p = posicoes[i];
    registro[colunas[i]] = p > 0 ? crua[p - deslocamento] : '';
  }
  return registro;
}

/* Varredura genérica: lê `colunas` de todas as linhas de dados.

   O Sheets só entrega UMA faixa retangular por chamada, então a faixa
   vai do menor ao maior número de coluna pedido. Numa planilha criada
   por esta versão as colunas leves são as primeiras e a faixa é justa;
   numa planilha antiga, cujo setupRama empurrou coluna nova para o fim,
   a faixa pode pegar mais do que o necessário. Ainda assim é correto —
   e continua sendo menos do que ler tudo, quando dá. */
function varrer(definicao, quantasColunas, rotulo) {
  var e = exec();
  var chaveDoCache = definicao.nome + '#' + rotulo;
  if (e.varreduras[chaveDoCache]) return e.varreduras[chaveDoCache];

  var folha = aba(definicao);
  var cab = cabecalho(definicao);
  var ultima = ultimaLinha(folha);
  e.ultimas[definicao.nome] = ultima;

  if (ultima < 2) { e.varreduras[chaveDoCache] = []; return []; }

  var colunas = definicao.colunas.slice(0, quantasColunas);
  var posicoes = cab.posicoes.slice(0, quantasColunas);

  var menor = 0, maior = 0;
  posicoes.forEach(function (p) {
    if (!p) return;
    if (!menor || p < menor) menor = p;
    if (p > maior) maior = p;
  });
  if (!menor) { e.varreduras[chaveDoCache] = []; return []; }

  var valores = lerFaixaDaAba(definicao, 2, menor, ultima - 1, maior - menor + 1);
  var leve = quantasColunas < definicao.colunas.length;

  var saida = valores.map(function (crua, i) {
    var daLinha = posicoesParaLinha(definicao, cab, crua, menor);
    var registro = montarRegistro(definicao, colunas, daLinha.slice(0, quantasColunas),
      menor, crua, i + 2, leve);
    if (daLinha !== cab.posicoes) registro._ordemDeclarada = true;
    return registro;
  });

  e.varreduras[chaveDoCache] = saida;
  return saida;
}

/* Todas as linhas, completas. Continua existindo porque algumas ações
   realmente precisam de tudo — mas deixou de ser o caminho padrão. */
function lerTudo(definicao) {
  return varrer(definicao, definicao.colunas.length, 'tudo');
}

/* Todas as linhas, só as colunas baratas.

   O que volta daqui serve para achar, filtrar, contar e listar. NÃO
   serve para gravar de volta: os registros vêm marcados com `_leve` e
   `atualizarLinha` recusa gravá-los, porque escrever um registro sem as
   colunas pesadas apagaria o fichaJson de alguém. */
function lerLeves(definicao) {
  var n = quantasLeves(definicao);
  if (n >= definicao.colunas.length) return lerTudo(definicao);
  return varrer(definicao, n, 'leves');
}

/* Uma linha, completa, pelo número. Fora da trava ela pode já ser a de outro
   registro: quem quer um registro chama acharPor, que confere.

   Lida uma vez por execução (v2.46): a segunda pergunta pela mesma linha
   — `ler_personagem` e `ler_foto` no mesmo lote, por exemplo — recebe
   uma CÓPIA do que já veio, sem outra viagem. A memória cai junto com as
   varreduras (trava obtida, gravação na aba), então o que se lê dentro da
   trava é sempre o de agora. Cópia porque quem recebe o registro o altera
   antes de gravar; os campos são valores simples, e a cópia rasa basta. */
function lerLinha(definicao, numeroDaLinha) {
  if (!numeroDaLinha || numeroDaLinha < 2) return null;

  var e = exec();
  var chave = definicao.nome + '#' + numeroDaLinha;
  var guardada = e.linhas[chave];
  if (guardada && guardada._geracao === e.geracao) {
    anotar('linhasReaproveitadas', 1);
    return Object.assign({}, guardada);
  }

  var cab = cabecalho(definicao);
  var crua = lerFaixaUnica(definicao, numeroDaLinha, 1, 1, cab.largura)[0];

  var daLinha = posicoesParaLinha(definicao, cab, crua, 1);
  var registro = montarRegistro(definicao, definicao.colunas, daLinha, 1, crua, numeroDaLinha, false);
  if (daLinha !== cab.posicoes) registro._ordemDeclarada = true;
  e.linhas[chave] = Object.assign({}, registro);
  return registro;
}

/* Acha por qualquer coluna e devolve o registro COMPLETO.

   O caminho é varredura barata para descobrir a linha, mais uma leitura
   dessa linha. Duas chamadas ao Sheets em vez de uma, e é justamente aí
   que está o ganho: a primeira não arrasta as colunas pesadas de todo
   mundo e a segunda arrasta as de uma linha só.

   Quando a coluna procurada não está entre as leves, não há atalho: cai
   na varredura completa.

   A linha que volta é conferida: tem de ser a do registro que a varredura
   achou. Se entre uma viagem e outra ele mudou de lugar, é procurado de
   novo; se foi excluído, a segunda varredura não o acha, e é null. */
function acharPor(definicao, coluna, valor) {
  var alvo = String(valor);
  if (!alvo) return null;

  var n = quantasLeves(definicao);
  var completo = n >= definicao.colunas.length;
  var dentroDasLeves = definicao.colunas.indexOf(coluna) >= 0 &&
                       definicao.colunas.indexOf(coluna) < n;

  if (completo || !dentroDasLeves) {
    var todos = lerTudo(definicao);
    for (var i = 0; i < todos.length; i++) {
      if (String(todos[i][coluna]) === alvo) return todos[i];
    }
    return null;
  }

  for (var vez = 1; ; vez++) {
    var leves = lerLeves(definicao), leve = null;
    for (var j = 0; j < leves.length && !leve; j++) {
      if (String(leves[j][coluna]) === alvo) leve = leves[j];
    }
    if (!leve) return null;

    var registro = null;
    try {
      registro = lerLinha(definicao, leve._linha);
    } catch (erro) {
      if (!erro.releitura) throw erro;
    }
    if (registro && String(registro[coluna]) === alvo &&
        (!definicao.chave || String(registro[definicao.chave]) === String(leve[definicao.chave]))) return registro;
    if (vez >= TENTATIVAS_DE_LEITURA) throw planilhaMudou(definicao);
    anotar('releituras');
    invalidar(definicao);
  }
}

/* A linha de uma aba de imagens, inteira, com a imagem que se pode mostrar
   agora: ver conferirMomento. */
function acharImagem(definicao, coluna, valor) {
  return conferirMomento(definicao, acharPor(definicao, coluna, valor));
}

/* AS MESAS DOS SISTEMAS: uma linha por campanha, numa aba de cada um
   Sem a aba (setupRama desta versão ainda não rodou), não há mesa. Uma falha
   de leitura sobe: tomada por "não há mesa", a gravação seguinte poria uma
   vazia no lugar do jogo que já existe. */
function mesaDaCampanha(definicao, campanhaId) {
  return seAbaExistir(definicao, null, function () { return acharPor(definicao, 'campanhaId', String(campanhaId)); });
}
/* A mesma linha, só com as colunas leves. */
function mesaLeveDaCampanha(definicao, campanhaId) {
  return seAbaExistir(definicao, null, function () { return linhaLeve(definicao, 'campanhaId', String(campanhaId)); });
}
/* A chave que liga a mecânica nesta campanha. */
function mesaLigada(definicao, campanhaId) {
  var leve = mesaLeveDaCampanha(definicao, campanhaId);
  return !!leve && (leve.ativo === true || String(leve.ativo) === 'true');
}
function faltaAba(definicao) {
  return abaExiste(definicao) ? null : { ok: false, erro: 'instalacao_incompleta', detalhe: definicao.nome };
}

/* UMA AÇÃO DA MESA EM VÁRIAS PARTES
   Ela pode alcançar várias fichas, e a mesa também: são gravações
   separadas, e a execução pode acabar entre duas. Cada parte guarda o id da
   ação. A que não é a última guarda também quais vinham depois, e a operação
   que cada uma tinha por último: `parte:<id>|<quem>:<última>,…`, com o fim de
   cada id. O pedido repetido sabe assim quem já recebeu e o que faltou.

   Só faltou a parte que se vê sem a ação e ainda com a operação de antes. A que
   saiu da campanha, ou cuja lista já deu a volta, não prova nada: a ação passa
   por terminada, e ninguém recebe duas vezes. A marca vai na mesma gravação do
   id. Cada lista guarda as das últimas ações: a que perdeu a dela também passa
   por terminada. */
var PARTE_DA_ACAO = 'parte:', MARCAS_POR_LISTA = 12;
/* Nenhuma lista de operações é cortada antes disto. */
var LISTA_SEM_CORTE = 80;
function fimDoId(x) { return String(x).replace(/[:,|]/g, '').slice(-8); }
/* `depois`: { quem: as operações que guarda }, das que ainda serão gravadas. */
function marcarParte(operacoes, opId, depois) {
  if (operacoes.indexOf(opId) < 0) operacoes.push(opId);
  var vem = Object.keys(depois).map(function (k) {
    var antes = depois[k].filter(function (x) { return x !== opId && String(x).indexOf(PARTE_DA_ACAO) !== 0; });
    return fimDoId(k) + ':' + (antes.length ? fimDoId(antes[antes.length - 1]) : '');
  });
  if (vem.length) operacoes.push(PARTE_DA_ACAO + opId + '|' + vem.join(','));
  operacoes.filter(function (x) { return String(x).indexOf(PARTE_DA_ACAO) === 0; }).slice(0, -MARCAS_POR_LISTA)
    .forEach(function (x) { operacoes.splice(operacoes.indexOf(x), 1); });
}
/* `fichas`: { id: { ficha, antes } }, com `antes` do bloco do sistema. */
function fichasQueMudaram(fichas, bloco) {
  return Object.keys(fichas).filter(function (id) { return JSON.stringify(fichas[id].ficha[bloco]) !== fichas[id].antes; });
}
function operacoesDasFichas(fichas, ids, bloco) {
  var saida = {};
  ids.forEach(function (id) { saida[id] = fichas[id].ficha[bloco].operacoes; });
  return saida;
}
/* `partes`: { quem: as operações que guarda }. `vale(quem)`: esta parte ainda
   recebe — todas, na primeira vez; depois, só as que faltaram. */
function andamentoDaAcao(opId, partes) {
  var marca = PARTE_DA_ACAO + opId + '|', antes = {}, receberam = [], feita = false;
  Object.keys(partes).forEach(function (k) {
    if (partes[k].indexOf(opId) < 0) return;
    receberam.push(k);
    var minha = partes[k].filter(function (x) { return String(x).indexOf(marca) === 0; })[0];
    if (!minha) { feita = true; return; }
    minha.slice(marca.length).split(',').forEach(function (x) { var p = x.split(':'); antes[p[0]] = p[1] || ''; });
  });
  var faltam = Object.keys(partes).filter(function (k) {
    var ultima = antes[fimDoId(k)];
    if (ultima === undefined || receberam.indexOf(k) >= 0) return false;
    return ultima ? partes[k].some(function (x) { return fimDoId(x) === ultima; }) : partes[k].length < LISTA_SEM_CORTE;
  });
  return {
    feita: feita || (receberam.length > 0 && !faltam.length), receberam: receberam,
    vale: function (k) { return !receberam.length || faltam.indexOf(k) >= 0; },
  };
}
/* A ficha está na campanha e não se consegue ler: não é uma que saiu, e a ação
   que a alcança não pode passar sem ela. */
function acaoSemAFicha(registro, lido) {
  if (lido.erro !== 'ficha_ilegivel') return lido;
  return { ok: false, erro: lido.erro, motivo: 'A ficha de ' + String(registro.nome || 'um personagem').slice(0, 120) + ' não se montou por inteiro, e nada foi aplicado. Quem administra o R.A.M.A. pode recuperá-la.' };
}
/* Quando o que falta depende de dados que já foram rolados. */
function acaoPelaMetade(nomes) {
  return {
    ok: false, erro: 'parou_no_meio',
    motivo: 'Esta ação parou no meio: ' + nomes.join(', ').replace(/, ([^,]*)$/, ' e $1') + (nomes.length > 1 ? ' já receberam' : ' já recebeu') +
      ' a parte dela, e o resto não entrou. Acerte à mão o que faltou.',
  };
}

/* Lê colunas pesadas para um punhado de linhas conhecidas.

   Duas estratégias possíveis, e a escolha entre elas é a decisão mais
   delicada deste arquivo:

     linha a linha   uma chamada por linha. Lê exatamente o que precisa
                     e nada mais, ao custo de várias viagens.
     faixa inteira   uma chamada só, da primeira à última linha pedida.
                     Uma viagem, ao custo de arrastar junto as linhas do
                     meio que ninguém pediu.

   A ESCOLHA, E A SUPOSIÇÃO POR TRÁS DELA
   ---------------------------------------------------------------------

   A conta é: a faixa desperdiça (vão − pedidas) células; as chamadas
   individuais gastam (pedidas − 1) viagens a mais. Trocar uma pela
   outra exige saber quanto vale uma viagem em células, e esse número
   depende do ambiente.

   PESO_DA_CHAMADA é essa estimativa: uma viagem ao Sheets é tratada
   como valendo cerca de vinte células pesadas desperdiçadas. Vem da
   recomendação da própria documentação do Apps Script, que insiste em
   agrupar chamadas aos serviços; NÃO vem de medição numa implantação
   real, e está escrito aqui para poder ser questionado com dados
   quando alguém os tiver.

   O comportamento que a regra produz:

     8 linhas juntas numa aba de 60   → uma faixa. Sete viagens a menos
                                        valem as células do meio.
     3 linhas espalhadas numa de 60   → três leituras. Puxar 60 fichas
                                        para ler 3 não se justifica.
     8 linhas espalhadas numa de 500  → oito leituras. A faixa aqui
                                        seria quase a aba inteira.

   E há um teto: acima de LIMITE_INDIVIDUAL leituras avulsas a faixa
   vence de qualquer jeito, porque trinta viagens numa requisição é o
   tipo de coisa que estoura o tempo de execução.

   CÉLULA LEVE E CÉLULA PESADA NÃO VALEM O MESMO
   ---------------------------------------------------------------------
   A conta acima trata toda célula desperdiçada como igual, e isso
   estava errado para a coluna que mais importa. Medindo a tela "Meus
   personagens" numa planilha de sessenta fichas: para trazer as QUATRO
   fotos do dono, a faixa arrastava as sessenta — 900 KB de imagem em
   base64 para usar 60 KB. O desperdício era aceito porque "cinquenta e
   seis células" parecia pouco.

   Então a coluna pesada — a que fica depois das leves na declaração da
   aba: imagem, avatar, conteúdo de bloco — tem peso próprio:
   PESO_DA_CHAMADA_PESADA células desperdiçadas já valem uma viagem a
   mais. Três, e não vinte, porque uma célula dessas tem dezenas de
   milhares de caracteres e uma viagem tem alguns milissegundos. Como o
   outro, é uma ESTIMATIVA declarada aqui para poder ser corrigida com
   dados de uma implantação real. */

var PESO_DA_CHAMADA = 20;
var PESO_DA_CHAMADA_PESADA = 3;
var LIMITE_INDIVIDUAL = 25;

/* `alvos` são os registros devolvidos por lerLeves(): só eles dizem de quem
   é a linha e em que gramática ela está. Números de linha, só dentro da
   trava, onde ninguém mais escreve. Devolve { linha: valor }. */
function lerCelulas(definicao, alvos, coluna) {
  return lerColunas(definicao, alvos, [coluna])[coluna];
}

/* O que decide quem pode ver uma linha, nas abas que têm estas colunas. */
var COLUNAS_DE_ACESSO = ['ownerId', 'userId', 'autorUserId', 'campanhaId', 'personagemId', 'pacoteId',
  'papel', 'visibilidade', 'visiveisJson', 'estado', 'codigoHash'];

/* VÁRIAS COLUNAS DE UM PUNHADO DE LINHAS: { coluna: { linha: valor } }

   Junto vem a identidade de cada linha: o id e as colunas de acesso (ver O
   CONTEÚDO É DO REGISTRO QUE FOI PEDIDO). Se entre ela e o que se pede não há
   uma coluna pesada que ninguém pediu, vai tudo numa faixa só: a linha é
   inteira de um momento, e o registro recebe as colunas leves dele, para o
   nome de uma versão não sair com o conteúdo de outra. Havendo, cada trecho é
   uma faixa, e a do id é a última; com o serviço avançado, todas na mesma
   viagem.

   `junto`, para o que não pode sair de duas versões: 'pedidas' põe numa faixa
   só as colunas pedidas; 'tudo', também a identidade. */
/* Uma linha de cada aba, relida agora: [{ definicao, registro, inteira }].

   É para decidir DENTRO da trava sobre o que já se achou fora dela, sem varrer
   as abas de novo. Volta só com as colunas leves, a não ser que se peça a linha
   inteira (precisa ser, na aba que tem coluna JSON: é ela que diz a ordem). A
   linha que já não é a daquele registro volta null: quem pergunta procura de
   novo. Com o serviço avançado, é uma viagem só. */
function relerLinhas(pedidos) {
  var pronto = pedidos.map(function (p) {
    var cab = cabecalho(p.definicao), n = p.inteira ? p.definicao.colunas.length : quantasLeves(p.definicao);
    var ultima = Math.max.apply(null, cab.posicoes.slice(0, n));
    return { definicao: p.definicao, registro: p.registro, cab: cab, n: n, leve: n < p.definicao.colunas.length, nome: p.definicao.nome,
      linha: p.registro._linha, coluna: 1, nl: 1, nc: ultima, colunasDeData: colunasDeDataNoRecorte(p.definicao, cab, 1, ultima) };
  });
  var lote = pronto.length > 1 ? lerFaixasEmLote(pronto) : null;
  return pronto.map(function (p, i) {
    var crua = lote && lote[i] ? lote[i][0] : null;
    if (!crua) {
      try { crua = lerFaixaUnica(p.definicao, p.linha, 1, 1, p.nc)[0]; } catch (erro) { if (!erro.releitura) throw erro; return null; }
    }
    var daLinha = posicoesParaLinha(p.definicao, p.cab, crua, 1);
    var r = montarRegistro(p.definicao, p.definicao.colunas.slice(0, p.n), daLinha, 1, crua, p.linha, p.leve);
    if (daLinha !== p.cab.posicoes) r._ordemDeclarada = true;
    return String(r[p.definicao.chave]) === String(p.registro[p.definicao.chave]) ? r : null;
  });
}

function lerColunas(definicao, alvos, colunas, junto) {
  var saida = {};
  colunas.forEach(function (c) { saida[c] = {}; });

  var restantes = daPreCarga(definicao, alvos || [], colunas, saida), grupos = [[], []];
  /* Linhas de gramáticas diferentes têm as colunas em lugares diferentes.
     Na esmagadora maioria das abas existe um grupo só. */
  restantes.forEach(function (alvo) {
    if (typeof alvo === 'number' ? alvo : alvo._linha) grupos[alvo._ordemDeclarada ? 1 : 0].push(alvo);
  });
  grupos.forEach(function (grupo, i) {
    if (grupo.length) lerGrupoDeLinhas(definicao, grupo, colunas, i === 1, junto, saida);
  });
  return saida;
}

/* Este alvo precisa provar de quem é? Lido dentro da trava, não. */
function precisaConferir(definicao, alvo) {
  var e = exec();
  if (typeof alvo === 'number') {
    if (e.presa) return false;
    throw new Error('Leitura recusada em ' + definicao.nome + ': fora da trava, um número de linha não diz de quem ela é.');
  }
  return !!definicao.chave && alvo[definicao.chave] !== undefined && !(e.presa && alvo._geracao === e.geracao);
}

/* As colunas que a pré-carga em lote já trouxe inteiras (v2.46), com os ids
   lidos depois delas. Só vale para linhas na gramática de agora. Devolve os
   alvos que ainda é preciso ler. */
function daPreCarga(definicao, alvos, colunas, saida) {
  var prontas = colunas.map(function (c) { return exec().colunas[definicao.nome + '#' + c]; });
  if (!prontas.every(Boolean)) return alvos;

  var restantes = alvos.filter(function (alvo) {
    if (alvo._ordemDeclarada) return true;
    var linha = typeof alvo === 'number' ? alvo : alvo._linha, confere = precisaConferir(definicao, alvo);
    if (!linha) return false;
    prontas.forEach(function (p, i) {
      if (confere && String(p.chaves[linha]) !== String(alvo[definicao.chave])) throw planilhaMudou(definicao);
      saida[colunas[i]][linha] = p.valores[linha] === undefined ? '' : p.valores[linha];
    });
    return false;
  });
  anotar('celulasDaPreCarga', (alvos.length - restantes.length) * colunas.length);
  return restantes;
}

function ehData(v) { return Object.prototype.toString.call(v) === '[object Date]'; }

function lerGrupoDeLinhas(definicao, alvos, colunas, declarada, junto, saida) {
  var cab = cabecalho(definicao);
  function posicaoLeve(nome) { var i = definicao.colunas.indexOf(nome); return declarada ? i + 1 : cab.posicoes[i]; }
  function posicao(nome) { return declarada ? definicao.colunas.indexOf(nome) + 1 : cab.mapa[nome] || 0; }
  function emOrdem(a, b) { return a - b; }
  function semRepetir(v, i, lista) { return !i || v !== lista[i - 1]; }

  var quero = colunas.filter(posicao);
  if (!quero.length) return;

  /* Pesada é a coluna DECLARADA como tal: imagem, conteúdo de bloco, ficha
     antiga. Não basta "não estar entre as leves": a data de uma foto também
     não está, e ela é barata. */
  var pesadas = definicao.pesadas || [];
  var leves = definicao.colunas.slice(0, quantasLeves(definicao)).filter(posicaoLeve);
  var conferidos = alvos.filter(function (alvo) { return precisaConferir(definicao, alvo); });
  /* A célula que já diz de quem é (`carimbo`) é conferida por quem a lê. */
  var dizDeQuemE = quero.every(function (c) { return (definicao.carimbo || []).indexOf(c) >= 0; });
  var identidade = !conferidos.length || dizDeQuemE ? [] : leves.filter(function (c) {
    return conferidos[0][c] !== undefined && (c === definicao.chave || COLUNAS_DE_ACESSO.indexOf(c) >= 0);
  });

  /* Os trechos: colunas vizinhas numa faixa só. */
  var posicoes = quero.map(posicao).concat(identidade.map(posicaoLeve)).sort(emOrdem).filter(semRepetir);
  var noCaminho = pesadas.concat(definicao.json || []).map(posicao).filter(function (p) { return p && posicoes.indexOf(p) < 0; });
  var pedidas = quero.map(posicao), trechos = [];
  posicoes.forEach(function (p) {
    var t = trechos[trechos.length - 1];
    var juntas = !!t && (junto === 'tudo' || (junto === 'pedidas' && pedidas.indexOf(t.fim) >= 0 && pedidas.indexOf(p) >= 0));
    if (!t || (!juntas && noCaminho.some(function (x) { return x > t.fim && x < p; }))) trechos.push({ inicio: p, fim: p, linhas: {} });
    else t.fim = p;
  });
  var doId = identidade.length ? posicaoLeve(definicao.chave) : 0;
  trechos.forEach(function (t) {
    t.temId = doId >= t.inicio && doId <= t.fim ? 1 : 0;
    t.pesado = pesadas.some(function (c) { return posicao(c) >= t.inicio && posicao(c) <= t.fim; });
  });
  trechos.sort(function (a, b) { return a.temId - b.temId || a.inicio - b.inicio; });

  /* As linhas: da primeira à última, ou uma a uma. */
  var linhas = alvos.map(function (alvo) { return typeof alvo === 'number' ? alvo : alvo._linha; }).sort(emOrdem).filter(semRepetir);
  var vao = linhas[linhas.length - 1] - linhas[0] + 1, pedidos = [];
  trechos.forEach(function (t) {
    var peso = t.pesado ? PESO_DA_CHAMADA_PESADA : PESO_DA_CHAMADA;
    if ((t.temId && !t.pesado && trechos.length > 1) || linhas.length > LIMITE_INDIVIDUAL ||
        vao - linhas.length <= peso * (linhas.length - 1)) pedidos.push({ trecho: t, linha: linhas[0], nl: vao });
    else linhas.forEach(function (l) { pedidos.push({ trecho: t, linha: l, nl: 1 }); });
  });

  lerPedidos(definicao, pedidos, posicaoLeve).forEach(function (matriz, i) {
    matriz.forEach(function (crua, k) { pedidos[i].trecho.linhas[pedidos[i].linha + k] = crua; });
  });
  function celula(linha, p) {
    var t = trechos.filter(function (x) { return p >= x.inicio && p <= x.fim; })[0];
    return t.linhas[linha][p - t.inicio];
  }

  conferidos.forEach(function (registro) {
    identidade.forEach(function (c) {
      var agora = celula(registro._linha, posicaoLeve(c)), antes = registro[c];
      if (c !== definicao.chave && (ehData(agora) || ehData(antes))) return;
      if (String(agora) !== String(antes)) throw planilhaMudou(definicao);
    });
  });
  if (identidade.length && trechos.length === 1) {
    leves.forEach(function (c) {
      var p = posicaoLeve(c);
      if (p < trechos[0].inicio || p > trechos[0].fim) return;
      conferidos.forEach(function (registro) {
        var agora = celula(registro._linha, p);
        if (registro[c] !== undefined && !ehData(agora) && !ehData(registro[c])) registro[c] = agora;
      });
    });
  }

  quero.forEach(function (c) {
    var p = posicao(c);
    linhas.forEach(function (l) { saida[c][l] = celula(l, p); });
  });
}

/* As faixas, NESTA ordem: numa viagem com o serviço avançado, ou uma a uma. */
function lerPedidos(definicao, pedidos, posicaoLeve) {
  function largura(p) { return p.trecho.fim - p.trecho.inicio + 1; }
  if (pedidos.length === 1) return [lerFaixaUnica(definicao, pedidos[0].linha, pedidos[0].trecho.inicio, pedidos[0].nl, largura(pedidos[0]))];

  var datas = definicao.colunas.filter(colunaDeData).map(posicaoLeve);
  var emLote = lerFaixasEmLote(pedidos.map(function (p) {
    return {
      nome: definicao.nome, linha: p.linha, coluna: p.trecho.inicio, nl: p.nl, nc: largura(p),
      colunasDeData: datas.filter(function (d) { return d >= p.trecho.inicio && d <= p.trecho.fim; }).map(function (d) { return d - p.trecho.inicio; }),
    };
  }));
  if (emLote && emLote.every(Boolean)) return emLote;
  return pedidos.map(function (p) { return lerFaixaDaAba(definicao, p.linha, p.trecho.inicio, p.nl, largura(p)); });
}

/* Linhas COMPLETAS, por número. Quem chama confere, em cada uma, de quem ela
   é: os blocos de uma ficha (montarGeracao) e as rolagens de uma campanha.

   Números próximos viram uma faixa só: pular até PESO_DA_CHAMADA linhas no
   meio custa menos que uma viagem a mais. Os blocos de uma geração nascem
   lado a lado, então ler uma ficha em blocos costuma ser UMA chamada.

   Uma faixa que já não existe (a aba encolheu depois da varredura) não
   derruba a leitura: as linhas dela voltam ausentes, e quem pediu
   percebe que a varredura envelheceu. Uma falha do serviço, sim: ela não
   quer dizer que as linhas não existem. */
function lerLinhas(definicao, numeros) {
  var visto = {};
  var unicos = [];
  (numeros || []).forEach(function (n) {
    var l = Number(n);
    if (l >= 2 && !visto[l]) { visto[l] = true; unicos.push(l); }
  });
  if (!unicos.length) return [];
  unicos.sort(function (a, b) { return a - b; });

  var cab = cabecalho(definicao);
  var porLinha = {};

  /* As faixas: linhas próximas viram uma só (a mesma conta de sempre). */
  var faixas = [];
  var a = 0;
  while (a < unicos.length) {
    var ini = unicos[a];
    var ult = ini;
    var b = a + 1;
    while (b < unicos.length && unicos[b] - ult - 1 <= PESO_DA_CHAMADA) { ult = unicos[b]; b++; }
    faixas.push({ inicio: ini, fim: ult, de: a, ate: b });
    a = b;
  }

  /* Mais de uma faixa e o serviço avançado ligado (v2.46): todas numa
     viagem. Uma faixa que não confira (ou o lote inteiro) segue pelo
     caminho de sempre. */
  var emLote = faixas.length > 1 ? lerFaixasEmLote(faixas.map(function (f) {
    return { nome: definicao.nome, linha: f.inicio, coluna: 1, nl: f.fim - f.inicio + 1, nc: cab.largura,
      colunasDeData: colunasDeDataNoRecorte(definicao, cab, 1, cab.largura) };
  })) : null;

  var i = 0;
  var f = 0;
  while (i < unicos.length) {
    var inicio = unicos[i];
    var fim = inicio;
    var j = i + 1;
    while (j < unicos.length && unicos[j] - fim - 1 <= PESO_DA_CHAMADA) { fim = unicos[j]; j++; }

    var valores = emLote && emLote[f] ? emLote[f] : null;
    if (!valores) {
      try {
        valores = lerFaixaUnica(definicao, inicio, 1, fim - inicio + 1, cab.largura);
      } catch (erro) {
        if (!erro.releitura) throw erro;
        valores = [];
      }
    }
    f++;

    for (var k = i; k < j; k++) {
      var l = unicos[k];
      var crua = valores[l - inicio];
      if (!crua) continue;
      var daLinha = posicoesParaLinha(definicao, cab, crua, 1);
      porLinha[l] = montarRegistro(definicao, definicao.colunas, daLinha, 1, crua, l, false);
    }
    i = j;
  }

  return unicos.map(function (l) { return porLinha[l]; }).filter(Boolean);
}

/* Uma coluna inteira, para todas as linhas de dados.

   O caso de uso é procurar por um valor quando não interessa mais nada
   da linha — saber se um id já existe, por exemplo. Ler uma coluna
   custa uma fração de ler oito.

   Devolve um mapa valor→número da linha. Valor repetido fica com a
   PRIMEIRA linha, que é a mesma escolha que um laço de busca faria. */
function lerColuna(definicao, coluna) {
  var e = exec();
  var chaveDoCache = definicao.nome + '#coluna:' + coluna;
  if (e.varreduras[chaveDoCache]) return e.varreduras[chaveDoCache];

  var posicao = cabecalho(definicao).mapa[coluna] || 0;
  var folha = aba(definicao);
  var ultima = ultimaLinha(folha);
  e.ultimas[definicao.nome] = ultima;

  var mapa = {};
  if (posicao && ultima >= 2) {
    var valores = lerFaixaDaAba(definicao, 2, posicao, ultima - 1, 1);
    for (var i = 0; i < valores.length; i++) {
      var v = String(valores[i][0]);
      if (v !== '' && mapa[v] === undefined) mapa[v] = i + 2;
    }
  }

  e.varreduras[chaveDoCache] = mapa;
  return mapa;
}

/* O número da linha em que um valor aparece, ou zero. */
function linhaDe(definicao, coluna, valor) {
  var mapa = lerColuna(definicao, coluna);
  var linha = mapa[String(valor)];
  return linha || 0;
}

/* TODAS as linhas em que cada valor aparece, para uma ou duas colunas
   VIZINHAS lidas de uma vez.

   É o índice barato de uma aba que cresce: uma chamada, uma ou duas
   colunas curtas, em vez das seis colunas leves. Com duas colunas, a
   chave é `valor1 + '\n' + valor2` — é assim que a aba de blocos acha
   as linhas de uma geração sem arrastar o conteúdo de ninguém.

   Fica guardado entre as varreduras da execução, então uma gravação na
   aba o invalida junto com o resto. */
function linhasPorValor(definicao, colunas) {
  var e = exec();
  var nomes = [].concat(colunas);
  var chaveDoCache = definicao.nome + '#por:' + nomes.join(',');
  if (e.varreduras[chaveDoCache]) return e.varreduras[chaveDoCache];

  var posicoes = nomes.map(function (c) { return posicaoDaColuna(definicao, c); });

  var mapa = {};
  var folha = aba(definicao);
  var ultima = ultimaLinha(folha);
  e.ultimas[definicao.nome] = ultima;

  var menor = 0, maior = 0;
  posicoes.forEach(function (p) {
    if (!p) return;
    if (!menor || p < menor) menor = p;
    if (p > maior) maior = p;
  });

  if (menor && ultima >= 2) {
    var valores = lerFaixaDaAba(definicao, 2, menor, ultima - 1, maior - menor + 1);
    for (var i = 0; i < valores.length; i++) {
      var partes = [];
      var vazio = true;
      for (var j = 0; j < posicoes.length; j++) {
        var v = posicoes[j] ? String(valores[i][posicoes[j] - menor]) : '';
        if (v !== '') vazio = false;
        partes.push(v);
      }
      /* Linha em branco (bloco recolhido) não entra no índice. */
      if (vazio) continue;
      var chave = partes.join('\n');
      if (!mapa[chave]) mapa[chave] = [];
      mapa[chave].push(i + 2);
    }
  }

  e.varreduras[chaveDoCache] = mapa;
  return mapa;
}

/* As colunas leves de uma faixa contígua de linhas. Uma chamada, e sem
   tocar na coluna pesada — é o que a gravação usa para conferir que as
   linhas que ela vai reaproveitar são mesmo as que ela pensa. */
function lerFaixaLeve(definicao, inicio, quantas) {
  if (!(inicio >= 2) || !(quantas >= 1)) return [];

  var cab = cabecalho(definicao);
  var n = quantasLeves(definicao);
  var colunas = definicao.colunas.slice(0, n);
  var posicoes = cab.posicoes.slice(0, n);

  var menor = 0, maior = 0;
  posicoes.forEach(function (p) {
    if (!p) return;
    if (!menor || p < menor) menor = p;
    if (p > maior) maior = p;
  });
  if (!menor) return [];

  var valores;
  try {
    valores = lerFaixa(aba(definicao), inicio, menor, quantas, maior - menor + 1);
  } catch (erro) {
    return [];
  }

  return valores.map(function (crua, i) {
    return montarRegistro(definicao, colunas, posicoes, menor, crua, inicio + i, true);
  });
}

/* Deixa linhas EM BRANCO, sem apagá-las.

   A diferença é toda: apagar uma linha puxa para cima todas as de
   baixo, e qualquer número de linha guardado por outra ficha passa a
   apontar para o lugar errado. Deixar em branco não mexe em ninguém —
   e a linha em branco pode ser reaproveitada pela próxima geração do
   mesmo personagem, que é o caso comum.

   Quem apaga de verdade são as ferramentas de manutenção, que rodam
   raramente e no editor. */
function limparLinhas(definicao, inicio, quantas) {
  if (!(inicio >= 2) || !(quantas >= 1)) return 0;

  var cab = cabecalho(definicao);
  var vazias = [];
  for (var i = 0; i < quantas; i++) {
    var linha = [];
    for (var j = 0; j < cab.largura; j++) linha.push('');
    vazias.push(linha);
  }

  gravarFaixa(definicao, aba(definicao), inicio, 1, vazias, true);
  invalidar(definicao);
  return quantas;
}

/* Várias linhas vagas numa viagem só, estejam onde estiverem. É a exclusão
   das abas do Homebrew: cinquenta criações espalhadas seriam cinquenta
   deleteRow, e cada um deslocaria o que outra pessoa está lendo. A linha
   vaga não aparece para ninguém, e ocuparLinhas() a usa de novo. Só DENTRO
   da trava.

   A aba que se lê em dois tempos (primeiro as colunas leves, depois o
   conteúdo pelo número da linha) fica com a hora em `atualizadoEm`: quem
   leu as leves antes da exclusão ainda pode vir buscar o conteúdo daquela
   linha, e não pode encontrar nela a criação de outra pessoa. Por isso ela
   só é ocupada depois de DESCANSO_DA_LINHA_MS, mais do que dura uma
   execução do Apps Script. */
var DESCANSO_DA_LINHA_MS = 35 * 60 * 1000;
var FAIXAS_POR_VEZ = 250;

/* Em que coluna fica essa hora: `atualizadoEm`, ou a que a aba declarar. */
function colunaDaHora(definicao) { return definicao.hora || 'atualizadoEm'; }

function emDoisTempos(definicao) { return quantasLeves(definicao) < definicao.colunas.length; }

/* Números de linha em faixas seguidas, de cima para baixo, sem repetir. */
function emFaixas(linhas) {
  var visto = {}, faixas = [];
  (linhas || []).map(Number).filter(function (n) {
    if (!(n >= 2) || visto[n]) return false;
    return (visto[n] = true);
  }).sort(function (a, b) { return a - b; }).forEach(function (n) {
    var f = faixas[faixas.length - 1];
    if (f && f.fim === n - 1) f.fim = n; else faixas.push({ inicio: n, fim: n });
  });
  return faixas;
}

/* Limpa as colunas `de` a `ate` (letras) de várias faixas, poucas viagens. */
function limparFaixas(definicao, faixas, de, ate, hora) {
  var folha = aba(definicao), agora = new Date().toISOString();
  function lista(parte, a, b) { return folha.getRangeList(parte.map(function (f) { return a + f.inicio + ':' + b + f.fim; })); }
  marcarGravacao();
  for (var i = 0; i < faixas.length; i += FAIXAS_POR_VEZ) {
    var parte = faixas.slice(i, i + FAIXAS_POR_VEZ);
    anotarChamada();
    lista(parte, de, ate).clearContent();
    if (!hora) continue;
    anotarChamada();
    lista(parte, hora, hora).setValue(agora);
  }
  invalidar(definicao);
}

function esvaziarLinhas(definicao, linhas) {
  var faixas = emFaixas(linhas);
  if (!faixas.length) return 0;
  var cab = cabecalho(definicao), posicao = cab.mapa[colunaDaHora(definicao)];
  limparFaixas(definicao, faixas, 'A', letraDaColuna(cab.largura), emDoisTempos(definicao) && posicao ? letraDaColuna(posicao) : '');
  return faixas.reduce(function (n, f) { return n + f.fim - f.inicio + 1; }, 0);
}

/* Uma coluna só, de várias linhas: soltar trinta fichas de uma campanha é uma
   viagem, sem ler nem regravar ficha nenhuma. Só DENTRO da trava. */
function esvaziarColuna(definicao, linhas, coluna) {
  var faixas = emFaixas(linhas), posicao = posicaoDaColuna(definicao, coluna);
  if (!faixas.length || !posicao) return;
  limparFaixas(definicao, faixas, letraDaColuna(posicao), letraDaColuna(posicao), '');
}

/* =====================================================================
   ESCRITA
   ---------------------------------------------------------------------
   Toda gravação passa por aqui, e toda gravação invalida as varreduras
   da aba tocada. Sem isso, a leitura seguinte dentro da MESMA execução
   devolveria o estado anterior — o tipo de erro que só aparece quando
   duas coisas acontecem na mesma requisição.
   ===================================================================== */

function invalidar(definicao) {
  var e = exec();
  delete e.ultimas[definicao.nome];
  var prefixo = definicao.nome + '#';
  Object.keys(e.varreduras).forEach(function (k) {
    if (k.indexOf(prefixo) === 0) delete e.varreduras[k];
  });
  Object.keys(e.linhas).forEach(function (k) {
    if (k.indexOf(prefixo) === 0) delete e.linhas[k];
  });
  Object.keys(e.colunas).forEach(function (k) {
    if (k.indexOf(prefixo) === 0) delete e.colunas[k];
  });
}

function linhaCrua(definicao, registro) {
  var cab = cabecalho(definicao);
  var crua = [];
  for (var i = 0; i < cab.largura; i++) crua.push('');

  definicao.colunas.forEach(function (c, i) {
    var p = cab.posicoes[i];
    if (!p) return;
    crua[p - 1] = registro[c] === undefined ? '' : registro[c];
  });

  return crua;
}

/* Uma linha nova. Com a trava, ela vai para a primeira linha livre, que é
   sabida: só assim o formato das células dela pode ser dito antes do texto.
   Sem a trava, é o appendRow, que o Google serializa sozinho — o caminho da
   auditoria (`foraDaTrava`), cujas colunas nunca começam com o que a pessoa
   digitou. */
function inserir(definicao, registro) {
  if (exec().presa && !definicao.foraDaTrava) { inserirLinhas(definicao, [registro]); return; }

  var crua = linhaCrua(definicao, registro);
  marcarGravacao();
  anotarEscrita(crua.length);
  aba(definicao).appendRow(protegerTextos(definicao, 1, 1, [crua], true).valores[0]);
  invalidar(definicao);
}

/* Várias linhas numa chamada só, logo abaixo da última linha com
   conteúdo. Devolve o número da primeira linha escrita.

   Escrever numa faixa além da grade da aba estoura no Google. Perguntar
   o tamanho da grade a cada gravação seria uma viagem a mais em toda
   gravação, para um caso raro — então a gravação tenta direto, e só
   quando estoura é que a grade é conferida e cresce, com folga (a
   próxima não paga de novo, e a aba sempre fica com linhas em branco no
   fim: o Google não deixa apagar todas as linhas não congeladas). Se a
   grade não era o problema, o erro original sobe.

   Só DENTRO da trava: duas execuções calculando a mesma "última linha"
   escreveriam uma por cima da outra. O appendRow o Google serializa
   sozinho; uma faixa, não. */
var FOLGA_DA_GRADE = 200;

function inserirLinhas(definicao, registros) {
  if (!registros || !registros.length) return 0;

  var folha = aba(definicao);
  var cab = cabecalho(definicao);
  var vista = exec().ultimas[definicao.nome];
  var ultima = vista !== undefined ? vista : ultimaLinha(folha);
  var inicio = ultima + 1;
  var necessario = ultima + registros.length;
  var linhas = registros.map(function (r) { return linhaCrua(definicao, r); });

  try {
    gravarFaixa(definicao, folha, inicio, 1, linhas, true);
  } catch (erro) {
    var tamanhoDaGrade = grade(folha);
    if (necessario <= tamanhoDaGrade) throw erro;
    anotarChamada();
    folha.insertRowsAfter(tamanhoDaGrade, necessario - tamanhoDaGrade + FOLGA_DA_GRADE);
    gravarFaixa(definicao, folha, inicio, 1, linhas, true);
  }

  invalidar(definicao);
  /* A última linha da aba é a que acabou de entrar: a próxima não pergunta. */
  exec().ultimas[definicao.nome] = necessario;
  return inicio;
}

/* Põe registros nas linhas que uma exclusão deixou vagas e, acabando elas,
   no fim: a aba não cresce para sempre com o que já foi excluído. Só DENTRO
   da trava, que é onde a varredura leve é a de agora. */
var FAIXAS_VAGAS_POR_VEZ = 10;

/* Sem nada além da hora em que foi esvaziada. */
function linhaEmBranco(definicao, r) {
  var hora = colunaDaHora(definicao);
  return Object.keys(r).every(function (k) { return k.charAt(0) === '_' || k === hora || r[k] === '' || r[k] === null; });
}
/* Os registros de uma aba pelo id, e se ela serve de prova: só numa aba com
   registros, e nenhuma linha escrita sem id (sinal de que mexeram nela à mão),
   um id que não está ali não existe. */
function registrosDaAba(definicao) {
  var linhas = cabecalho(definicao).mapa.id ? lerLeves(definicao) : [], r = { prova: linhas.length > 0, por: {} };
  linhas.forEach(function (l) {
    if (l.id) r.por[String(l.id)] = l;
    else if (!linhaEmBranco(definicao, l)) r.prova = false;
  });
  return r;
}
function linhasVagas(definicao, quantas) {
  var hora = colunaDaHora(definicao);
  var vagas = lerLeves(definicao).filter(function (r) { return linhaEmBranco(definicao, r); });
  if (!vagas.length || !emDoisTempos(definicao)) return vagas.filter(function (r) { return !r[hora]; });
  /* Sem a hora, não foi esvaziarLinhas() quem a deixou assim. */
  function descansou(quando) { return Date.now() - Date.parse(String(quando || '')) > DESCANSO_DA_LINHA_MS; }
  if (vagas[0][hora] !== undefined) return vagas.filter(function (r) { return descansou(r[hora]); });

  /* A hora fica fora das colunas leves. Quase sempre as primeiras vagas já
     servem. Se alguma acabou de vagar, ela não pode esconder as outras: as
     mais de cima são também as mais reusadas, e a aba cresceria uma linha por
     exclusão. Aí a coluna é lida até a última vaga, numa chamada só. */
  function livresEntre(linhas, numeros) {
    var horas = lerCelulas(definicao, numeros, hora);
    return linhas.filter(function (r) { return descansou(horas[r._linha]); });
  }
  var primeiras = vagas.slice(0, quantas), resto = vagas.slice(quantas);
  var livres = livresEntre(primeiras, primeiras);
  if (livres.length < primeiras.length && resto.length) {
    var numeros = [];
    for (var n = resto[0]._linha; n <= resto[resto.length - 1]._linha; n++) numeros.push(n);
    livres = livres.concat(livresEntre(resto, numeros));
  }
  return livres;
}

function ocuparLinhas(definicao, registros) {
  if (!registros || !registros.length) return;
  var livres = linhasVagas(definicao, registros.length).map(function (r) { return r._linha; }), i = 0, feitos = 0;
  for (var faixas = 0; i < livres.length && feitos < registros.length && faixas < FAIXAS_VAGAS_POR_VEZ; faixas++) {
    var inicio = livres[i], quantas = 0;
    while (livres[i] === inicio + quantas && feitos + quantas < registros.length) { quantas++; i++; }
    gravarRegistros(definicao, inicio, registros.slice(feitos, feitos + quantas), true);
    feitos += quantas;
  }
  if (feitos < registros.length) inserirLinhas(definicao, registros.slice(feitos));
}

/* Grava registros numa faixa que já se sabe qual é — e que quem chamou
   já conferiu. Só DENTRO da trava, e só sobre linhas em branco ou sobre
   as da geração que está sendo descartada. */
function gravarRegistros(definicao, inicio, registros, vagas) {
  if (!registros || !registros.length) return 0;
  gravarFaixa(definicao, aba(definicao), inicio, 1,
    registros.map(function (r) { return linhaCrua(definicao, r); }), vagas);
  invalidar(definicao);
  return inicio;
}

/* O número da linha guardado num registro é uma referência que pode
   envelhecer: basta alguém apagar uma linha acima dele. Enquanto a
   trava está com esta execução isso não acontece — e é por isso que o
   registro carrega a geração em que foi lido.

   Mesma geração: a linha é a que se pensa que é, e grava direto.
   Geração diferente: confere a coluna-chave antes de escrever, e se
   ela não bater, procura o registro de novo pelo id. Uma célula lida a
   mais é barato; gravar a ficha de alguém por cima da de outra pessoa
   não tem conserto. */
function atualizarLinha(definicao, numeroDaLinha, registro) {
  if (registro && registro._leve) {
    throw new Error('Gravação recusada: registro de ' + definicao.nome +
      ' foi lido sem as colunas pesadas e gravá-lo apagaria o conteúdo.');
  }

  var linha = conferirLinha(definicao, numeroDaLinha, registro);
  if (!linha) {
    throw new Error('Gravação recusada: a linha de ' + definicao.nome +
      ' não corresponde mais ao registro ' + registro[definicao.chave] + '.');
  }

  gravarFaixa(definicao, aba(definicao), linha, 1, [linhaCrua(definicao, registro)]);
  invalidar(definicao);
}

/* Grava só algumas colunas de uma linha que já existe.

   Existe para um caso concreto: trocar a foto de um personagem. Pela
   via normal seria preciso ler a linha inteira — inclusive a imagem
   ANTIGA, quinze mil caracteres que vão ser jogados fora — só para
   devolvê-la completa com um campo diferente. Aqui a imagem velha nunca
   é lida.

   O Sheets entrega uma faixa retangular por chamada, então as colunas
   pedidas são agrupadas em corridas contíguas: campos vizinhos saem
   numa gravação só. A conferência da linha é a mesma de
   `atualizarLinha` — gravar por cima do registro errado é o erro que
   esta camada existe para não cometer. */
function atualizarCampos(definicao, registro, campos) {
  /* Gravar SÓ algumas colunas de uma linha escrita na outra gramática
     deixaria a linha metade numa e metade noutra. A gravação completa
     normaliza; a parcial não pode. Hoje nenhuma aba com coluna JSON usa
     este caminho, então isto é uma trava para o futuro — e falha alto
     em vez de corromper em silêncio. */
  if (registro && registro._ordemDeclarada) {
    throw new Error('Gravação parcial recusada em ' + definicao.nome +
      ': a linha está na ordem antiga e precisa ser regravada inteira.');
  }

  var linha = conferirLinha(definicao, registro._linha, registro);
  if (!linha) {
    throw new Error('Gravação recusada: a linha de ' + definicao.nome +
      ' não corresponde mais ao registro ' + registro[definicao.chave] + '.');
  }

  var mapa = cabecalho(definicao).mapa;

  var pares = campos
    .map(function (c) { return { coluna: mapa[c] || 0, valor: registro[c] === undefined ? '' : registro[c] }; })
    .filter(function (par) { return par.coluna > 0; })
    .sort(function (a, b) { return a.coluna - b.coluna; });

  if (!pares.length) return;

  var folha = aba(definicao);
  var corrida = [pares[0]];

  function despejar() {
    gravarFaixa(definicao, folha, linha, corrida[0].coluna, [corrida.map(function (par) { return par.valor; })]);
  }

  for (var i = 1; i < pares.length; i++) {
    if (pares[i].coluna === corrida[corrida.length - 1].coluna + 1) {
      corrida.push(pares[i]);
      continue;
    }
    despejar();
    corrida = [pares[i]];
  }
  despejar();

  invalidar(definicao);
}

/* Grava algumas colunas de VÁRIAS linhas de uma aba leve, numa viagem por
   corrida de colunas vizinhas. As linhas de outros registros que ficam no
   meio da faixa recebem de volta, cru, o que já tinham, lido agora: só
   DENTRO da trava. Uma linha só, ou linhas seguidas, nem precisam da
   leitura. */
function gravarCampos(definicao, registros, colunas) {
  if (!registros.length) return;
  if (registros.length === 1) { atualizarCampos(definicao, registros[0], colunas); return; }
  var mapa = cabecalho(definicao).mapa, folha = aba(definicao), porLinha = {};
  registros.forEach(function (r) {
    var linha = conferirLinha(definicao, r._linha, r);
    if (!linha) throw new Error('Gravação recusada: a linha de ' + definicao.nome + ' não corresponde mais ao registro ' + r[definicao.chave] + '.');
    porLinha[linha] = r;
  });
  var linhas = Object.keys(porLinha).map(Number);
  var primeira = Math.min.apply(null, linhas), quantas = Math.max.apply(null, linhas) - primeira + 1;
  var corridas = [];
  colunas.map(function (c) { return { nome: c, coluna: mapa[c] || 0 }; })
    .filter(function (c) { return c.coluna > 0; })
    .sort(function (a, b) { return a.coluna - b.coluna; })
    .forEach(function (c) {
      var ultima = corridas[corridas.length - 1];
      if (ultima && ultima[ultima.length - 1].coluna + 1 === c.coluna) ultima.push(c); else corridas.push([c]);
    });
  corridas.forEach(function (corrida) {
    var faixa = quantas === linhas.length ? [] : lerFaixa(folha, primeira, corrida[0].coluna, quantas, corrida.length);
    for (var i = 0; i < quantas; i++) {
      var r = porLinha[primeira + i];
      if (r) faixa[i] = corrida.map(function (c) { var v = r[c.nome]; return v === undefined || v === null ? '' : v; });
    }
    gravarFaixa(definicao, folha, primeira, corrida[0].coluna, faixa);
  });
  invalidar(definicao);
}

function conferirLinha(definicao, numeroDaLinha, registro) {
  var e = exec();
  if (registro && registro._geracao === e.geracao) return numeroDaLinha;

  var chave = definicao.chave;
  if (!chave || registro[chave] === undefined) return numeroDaLinha;

  var posicao = cabecalho(definicao).mapa[chave] || 0;
  if (!posicao) return numeroDaLinha;

  try {
    if (String(lerFaixaDaAba(definicao, numeroDaLinha, posicao, 1, 1)[0][0]) === String(registro[chave])) return numeroDaLinha;
  } catch (erro) {
    if (!erro.releitura) throw erro;
  }

  /* A linha se mexeu. Procura de novo — e desta vez sem cache, porque o
     cache é justamente o que pode estar errado. */
  invalidar(definicao);
  var achado = acharPor(definicao, chave, registro[chave]);
  return achado ? achado._linha : 0;
}

function apagarLinha(definicao, numeroDaLinha) {
  anotarChamada();
  marcarGravacao();
  aba(definicao).deleteRow(numeroDaLinha);
  invalidar(definicao);
}

/* Apaga várias linhas de uma vez, de baixo para cima.

   A ordem não é estética: apagar a linha 5 puxa a 6 para o lugar dela.
   Indo do fim para o começo, cada número continua valendo quando chega
   a sua vez. */
function apagarLinhas(definicao, linhas) {
  var visto = {};
  var ordenadas = [];
  (linhas || []).forEach(function (l) {
    var n = Number(l);
    if (n >= 2 && !visto[n]) { visto[n] = true; ordenadas.push(n); }
  });
  ordenadas.sort(function (a, b) { return b - a; });
  if (!ordenadas.length) return 0;

  var folha = aba(definicao);

  /* O Google não deixa apagar TODAS as linhas não congeladas de uma
     aba. Uma linha em branco no fim garante que sempre sobre uma. */
  marcarGravacao();
  var tamanhoDaGrade = grade(folha);
  if (tamanhoDaGrade - ordenadas.length < 2) {
    anotarChamada();
    folha.insertRowsAfter(tamanhoDaGrade, 1);
  }

  /* Linhas vizinhas saem numa chamada só: os blocos de uma geração
     nascem juntos, e apagar uma geração de dez blocos custa uma viagem,
     não dez. */
  var i = 0;
  while (i < ordenadas.length) {
    var fim = ordenadas[i];
    var inicio = fim;
    var j = i + 1;
    while (j < ordenadas.length && ordenadas[j] === inicio - 1) { inicio = ordenadas[j]; j++; }
    anotarChamada();
    if (inicio === fim) folha.deleteRow(fim);
    else folha.deleteRows(inicio, fim - inicio + 1);
    i = j;
  }

  invalidar(definicao);
  return ordenadas.length;
}

/* =====================================================================
   TRAVA
   ---------------------------------------------------------------------
   O LockService impede que duas execuções do script mexam na mesma
   região ao mesmo tempo. Ele resolve um problema diferente do `rev`:

     lock  — duas gravações simultâneas embaralhando linhas da planilha
     rev   — alguém salvando por cima de uma versão que já mudou

   Uma não substitui a outra. Sem lock, duas gravações concorrentes
   podem escrever na mesma linha; sem rev, a segunda gravação apaga em
   silêncio o trabalho da primeira mesmo tendo esperado a vez.

   O QUE MUDOU NESTA VERSÃO, E POR QUÊ
   ---------------------------------------------------------------------

   A trava do Apps Script é do SCRIPT INTEIRO. Não existe trava por
   linha, por aba ou por registro — a plataforma não oferece isso, e
   fingir que oferece seria pior do que não ter. Com vinte pessoas, toda
   gravação do sistema passa por esta fila, uma de cada vez.

   Como a fila é inevitável, o que dá para encurtar é o tempo de cada
   um dentro dela. Duas mudanças:

   1. Ao OBTER a trava, as varreduras são esquecidas. O que for lido de
      dentro da região crítica é lido agora, e não aproveitado de antes
      de entrar na fila. Sem isto, o cache por execução viraria um jeito
      elegante de reintroduzir a condição de corrida que o `rev`
      existe para evitar.

   2. O que dá para fazer antes de entrar, é feito antes de entrar:
      serializar JSON, medir tamanho, validar formato. Só a leitura da
      revisão, a decisão e a escrita ficam dentro.

   E uma terceira, desde a v2.15:

   3. O Apps Script guarda as escritas num buffer e só as manda para a
      planilha quando precisa. Soltar a trava com escritas ainda no
      buffer deixaria a próxima execução ler a planilha SEM elas — e
      responder "deu certo" antes de a gravação existir. Por isso, antes
      de soltar a trava e antes de a resposta sair, SpreadsheetApp.flush()
      manda tudo. É o que a documentação do LockService recomenda. Se o
      envio falhar, a falha sobe: a resposta vira erro, e nunca um "salvo"
      sobre uma gravação que não chegou.
   ===================================================================== */

var ESPERA_TRAVA_MS = 25000;

/* `espera` (ms) só para quem prefere seguir sem a trava a esperar por ela. */
function comTrava(fn, espera) {
  var trava = LockService.getScriptLock();

  var pedida = Date.now();
  var obtida = trava.tryLock(espera || ESPERA_TRAVA_MS);
  anotar('msTrava', Date.now() - pedida);
  if (!obtida) return { ok: false, erro: 'ocupado' };

  esquecerVarreduras();
  exec().presa = true;

  var entrou = Date.now();
  try {
    var resultado = fn();
    SpreadsheetApp.flush();
    exec().porEnviar = false;
    return resultado;
  } finally {
    exec().presa = false;
    anotar('msPresa', Date.now() - entrou);
    trava.releaseLock();
  }
}

/* =====================================================================
   CACHE ENTRE EXECUÇÕES
   ---------------------------------------------------------------------
   O CacheService sobrevive à requisição; a memória da execução, não.
   Isso o torna útil e perigoso pelo mesmo motivo, então este arquivo
   oferece só o encanamento, e cada uso decide a política — chave,
   validade e invalidação — no lugar onde a regra mora.

   Três limites que valem para todo uso, sem exceção:

   1. O cache NUNCA é a única fonte de um dado essencial. Se ele vier
      vazio, o caminho da planilha precisa existir e funcionar. O Google
      descarta entradas quando quer, e um sistema que depende de o cache
      estar lá é um sistema que quebra sem aviso.

   2. Nada privado vai para uma chave que outra pessoa consiga formar.
      Chave derivada de segredo de quem pede, ou nada.

   3. Cache não substitui persistência, controle de concorrência nem
      idempotência. Ele acelera; não decide.

   A ÉPOCA
   ---------------------------------------------------------------------
   Um número guardado em Script Properties e carimbado em toda entrada
   de cache que dependa de identidade ou permissão. Trocar senha,
   desativar conta ou mexer em participantes incrementa esse número —
   e toda entrada carimbada com o valor anterior deixa de valer na hora,
   sem precisar procurar e apagar chave por chave, o que o CacheService
   não permite fazer.

   É grosso: uma revogação invalida o cache de todo mundo. É também
   raro, e o custo de errar para este lado é uma leitura a mais.
   ===================================================================== */

function epoca() {
  return String(propriedade('RAMA_EPOCA', '1'));
}

function avancarEpoca() {
  var atual = Number(propriedade('RAMA_EPOCA', '1')) || 1;
  definirPropriedade('RAMA_EPOCA', String(atual + 1));
}

function cache() {
  return CacheService.getScriptCache();
}

/* Ler, gravar e apagar sem nunca deixar o cache derrubar a requisição.
   Uma falha do CacheService é um cache que não ajudou, não um erro. */
function cacheLer(chave) {
  var valor = null;
  try { valor = cache().get(chave); } catch (erro) { valor = null; }
  anotar(valor === null || valor === undefined ? 'cacheFalhas' : 'cacheAcertos');
  return valor;
}

function cacheGravar(chave, valor, segundos) {
  try { cache().put(chave, valor, segundos); } catch (erro) { /* seguiu sem cache */ }
}

function cacheGravarVarios(valores, segundos) {
  try { cache().putAll(valores, segundos); } catch (erro) { /* seguiu sem cache */ }
}

function cacheApagar(chave) {
  try { cache().remove(chave); } catch (erro) { /* seguiu sem cache */ }
}

/* =====================================================================
   JSON
   ---------------------------------------------------------------------
   Para o JSON PEQUENO das outras abas (configuração de campanha,
   homebrew, combate): corrompido, volta o padrão e o log guarda o
   motivo — uma descrição de campanha em branco não custa nada.

   A FICHA não passa mais por aqui (v2.15). Ficha que volta vazia pode
   ser salva por cima da original, e aí o que era um defeito de leitura
   vira perda de dados. A leitura da ficha, em Codigo.gs, devolve um
   erro identificável (`ficha_ilegivel`) em vez de um objeto vazio.
   ===================================================================== */

function lerJson(texto, padrao) {
  try {
    if (!texto) return padrao;
    var v = JSON.parse(texto);
    return (v && typeof v === 'object') ? v : padrao;
  } catch (erro) {
    console.warn('JSON inválido na planilha: ' + erro);
    return padrao;
  }
}

/* =====================================================================
   CONTEÚDO EM BLOCOS
   ---------------------------------------------------------------------
   Até a v2.14 a ficha inteira morava numa célula só, a `fichaJson`, e a
   célula do Google aceita 50.000 caracteres. Uma ficha com anotações,
   rituais e habilidades longas passava disso e simplesmente deixava de
   salvar. Aumentar o limite não resolve (o teto é do Google); comprimir
   só adia (texto cresce). Esta camada guarda um texto de QUALQUER
   tamanho em quantos blocos forem precisos, cada um abaixo do limite
   seguro da célula, numa aba própria.

   ---------------------------------------------------------------------
   AS PEÇAS
   ---------------------------------------------------------------------

     bloco       uma linha da aba de blocos: de quem é, de que geração,
                 que posição, quantos são no total, o tamanho do pedaço,
                 quando foi escrito e o pedaço em si
     geração     um conjunto completo de blocos, gravado de uma vez. Uma
                 geração NUNCA é alterada depois de escrita: gravar de
                 novo é escrever uma geração nova
     manifesto   o que diz qual geração vale, e como conferi-la: formato,
                 versão, geração, quantidade de blocos, tamanho total e
                 o SHA-256 do texto. Mora no registro principal, e quem
                 decide trocá-lo é quem chamou (o personagem, em
                 Codigo.gs)

   ---------------------------------------------------------------------
   POR QUE ISTO É SEGURO SEM TRANSAÇÃO
   ---------------------------------------------------------------------

   O Sheets não tem transação: várias escritas não viram uma só. A
   segurança vem da ORDEM e de uma troca atômica no fim:

     1. a geração nova é escrita em linhas NOVAS — nada do que já existe
        é tocado, então a versão anterior continua inteira e legível;
     2. as linhas escritas são lidas de volta e conferidas (quantidade,
        posição, tamanho e o texto inteiro) antes de qualquer outra
        coisa;
     3. só então o registro principal troca de manifesto, numa gravação
        de UMA linha — que o Sheets aplica inteira ou não aplica;
     4. a limpeza das gerações velhas vem depois, e falhar nela não
        desfaz nada.

   Uma queda entre 1 e 3 deixa blocos que ninguém aponta: lixo, não
   estrago. A ficha continua na versão anterior, e a limpeza recolhe o
   lixo depois.

   ---------------------------------------------------------------------
   O MARCADOR DE CADA BLOCO
   ---------------------------------------------------------------------

   setValues trata o texto como se alguém o tivesse digitado: um pedaço
   de JSON que começasse com "=" viraria fórmula; um que fosse "12345"
   viraria número; um que terminasse em espaço poderia perdê-lo. Por
   isso cada bloco é gravado entre BLOCO_ABRE e BLOCO_FECHA — um começo
   que nenhuma regra de conversão reconhece, e um fim que protege o
   último caractere. A leitura confere os dois e o tamanho declarado; o
   SHA-256 do texto remontado confere o resto.

   ---------------------------------------------------------------------
   PAR SUBSTITUTO
   ---------------------------------------------------------------------

   Um emoji ocupa DUAS unidades num texto JavaScript. Cortar entre elas
   deixaria meio emoji em cada bloco — e meio emoji não existe em UTF-8,
   então a planilha trocaria cada metade por "?". O corte nunca cai
   entre as duas.
   ===================================================================== */

/* ---------------------------------------------------------------------
   O LOCALIZADOR (v2.16)
   ---------------------------------------------------------------------
   Até a v2.15, achar os blocos de uma ficha custava uma varredura das
   seis colunas leves da aba INTEIRA — de todas as fichas, de todas as
   gerações — para ficar com duas linhas. Numa planilha com centenas de
   personagens isso é o custo dominante de abrir uma ficha.

   Agora o manifesto guarda ONDE a geração foi escrita:

     local: { linha, blocos }

   A leitura vai direto nessas linhas, numa chamada. E ela confere tudo
   o que já conferia — personagem, geração, posição, marcadores, tamanho
   e SHA-256 do texto inteiro —, porque um número de linha é uma PISTA,
   nunca uma prova. Se a pista falhar, a leitura cai no índice de duas
   colunas (personagem + geração) e acha as linhas de verdade. Nenhum
   checksum, nenhuma conferência de completude e nenhuma retentativa
   foram removidas para isto caber.

   PARA A PISTA NÃO ENVELHECER
   ---------------------------------------------------------------------
   Um número de linha só envelhece quando alguém APAGA uma linha acima
   dele. Então a gravação parou de apagar: ela deixa em branco as linhas
   da geração descartada (limparLinhas) e, quando o tamanho permite,
   escreve a geração nova exatamente nelas. Um personagem salvo cem
   vezes fica alternando entre duas faixas de linhas, sem deslocar nada
   e sem fazer a aba crescer.

   Apagar de verdade (o que desloca) ficou para as ferramentas de
   manutenção do editor: limparBlocosOrfaos() e compactarBlocos(). Elas
   rodam raramente, e depois delas a primeira leitura de cada ficha cai
   no índice — que é o caminho correto, só mais lento — e a gravação
   seguinte grava a pista nova.
   --------------------------------------------------------------------- */

var FORMATO_BLOCOS = 'blocos';
var VERSAO_BLOCOS = 1;
var BLOCO_ABRE = 'RB|';
var BLOCO_FECHA = '|RB';

/* Quanto texto útil cabe num bloco: o limite seguro da célula menos os
   marcadores. Função, e não `var`, para não depender da ordem em que as
   `var` de topo deste arquivo são avaliadas. */
function tamanhoDoBloco() {
  return MAX_CELULA - BLOCO_ABRE.length - BLOCO_FECHA.length;
}

/* Um par substituto sozinho (meio emoji) vira a sequência \uXXXX. Num
   texto JSON isso só pode acontecer dentro de uma string, e ali o
   caractere cru e o escape são a MESMA coisa para o JSON.parse — o
   objeto volta idêntico. O motor do Apps Script já escapa isso no
   JSON.stringify; isto é a garantia para quando não escapar. */
function semSubstitutoSolto(texto) {
  var t = String(texto);
  var partes = null;
  var desde = 0;
  for (var i = 0; i < t.length; i++) {
    var c = t.charCodeAt(i);
    if (c < 0xD800 || c > 0xDFFF) continue;
    if (c <= 0xDBFF && i + 1 < t.length) {
      var d = t.charCodeAt(i + 1);
      if (d >= 0xDC00 && d <= 0xDFFF) { i++; continue; }
    }
    if (!partes) partes = [];
    partes.push(t.slice(desde, i), '\\u' + c.toString(16));
    desde = i + 1;
  }
  if (!partes) return t;
  partes.push(t.slice(desde));
  return partes.join('');
}

/* O texto em pedaços de até `tamanho` unidades, sem partir um par
   substituto. Juntar os pedaços devolve o texto exato. */
function dividirEmBlocos(texto, tamanho) {
  var t = String(texto);
  var max = Math.max(2, Math.floor(Number(tamanho) || 0));
  var partes = [];
  var i = 0;
  while (i < t.length) {
    var fim = Math.min(i + max, t.length);
    if (fim < t.length) {
      var c = t.charCodeAt(fim - 1);
      if (c >= 0xD800 && c <= 0xDBFF) fim--;
    }
    partes.push(t.slice(i, fim));
    i = fim;
  }
  return partes;
}

/* SHA-256 do texto em UTF-8, com o nome do algoritmo na frente — assim
   uma versão futura pode trocar de algoritmo sem ambiguidade. */
function resumoDoTexto(texto) {
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(texto), Utilities.Charset.UTF_8);
  var hex = '';
  for (var i = 0; i < bytes.length; i++) {
    var b = (bytes[i] + 256) % 256;
    hex += (b < 16 ? '0' : '') + b.toString(16);
  }
  return 'sha256:' + hex;
}

function novaGeracao() {
  return 'g-' + Utilities.getUuid();
}

/* ---------------------------------------------------------------------
   O manifesto, lido de uma célula.

     null                 a célula está vazia: o registro está no formato
                          antigo, com o conteúdo inteiro na própria linha
     { invalido, motivo } há algo ali, mas não é um manifesto que esta
                          versão entenda — ninguém lê nem grava por cima
     o manifesto          pronto para ser conferido
   --------------------------------------------------------------------- */
function manifestoDe(valor) {
  var texto = String(valor === undefined || valor === null ? '' : valor).trim();
  if (!texto) return null;

  var m = null;
  try { m = JSON.parse(texto); } catch (erro) { m = null; }
  if (!m || typeof m !== 'object' || m.formato !== FORMATO_BLOCOS) {
    return { invalido: true, motivo: 'manifesto_ilegivel' };
  }
  /* Um manifesto de versão futura (outra forma de guardar, outro
     algoritmo) não é lido nem sobrescrito por esta versão. */
  if (Number(m.versao) !== VERSAO_BLOCOS) return { invalido: true, motivo: 'formato_desconhecido' };

  var blocos = Number(m.blocos);
  var tamanho = Number(m.tamanho);
  if (!m.geracao || !(blocos >= 1) || Math.floor(blocos) !== blocos ||
      !(tamanho >= 0) || !/^sha256:[0-9a-f]{64}$/.test(String(m.hash || ''))) {
    return { invalido: true, motivo: 'manifesto_ilegivel' };
  }
  return m;
}

/* ---------------------------------------------------------------------
   GRAVAR
   --------------------------------------------------------------------- */

/* Escreve uma geração nova para `registroId` e devolve o que o manifesto
   precisa. NÃO confere e NÃO publica: isso é de quem chamou, que ainda
   pode desistir. As linhas entram de uma vez, numa chamada só.

   `reaproveitar` ({ linha, blocos }) é uma faixa que quem chamou JÁ
   conferiu ser da geração que está sendo descartada — nunca a que vale.
   Cabendo, a geração nova é escrita ali; não cabendo, vai para o fim da
   aba. */
function gravarGeracao(defBlocos, registroId, texto, reaproveitar) {
  var t = String(texto);
  var partes = dividirEmBlocos(t, tamanhoDoBloco());
  if (!partes.length) partes = [''];

  var geracao = novaGeracao();
  var agora = new Date().toISOString();
  var colId = defBlocos.registro;

  var registros = partes.map(function (parte, i) {
    var r = {
      geracao: geracao,
      indice: i,
      total: partes.length,
      tamanho: parte.length,
      criadoEm: agora,
      conteudo: BLOCO_ABRE + parte + BLOCO_FECHA,
    };
    r[colId] = String(registroId);
    return r;
  });

  var cabe = reaproveitar && Number(reaproveitar.blocos) >= partes.length &&
             Number(reaproveitar.linha) >= 2;

  var primeira = cabe
    ? gravarRegistros(defBlocos, Number(reaproveitar.linha), registros)
    : inserirLinhas(defBlocos, registros);

  return {
    geracao: geracao,
    blocos: partes.length,
    tamanho: t.length,
    hash: resumoDoTexto(t),
    criadoEm: agora,
    primeiraLinha: primeira,
    reaproveitou: !!cabe,
  };
}

/* Lê de volta as linhas que gravarGeracao acabou de escrever e confere
   que o texto remontado é EXATAMENTE o que foi mandado. É aqui que uma
   conversão de tipo, um corte ou uma linha fora do lugar aparecem —
   antes de o manifesto apontar para ela. */
function conferirGeracao(defBlocos, registroId, gravado, textoOriginal) {
  var linhas = [];
  for (var i = 0; i < gravado.blocos; i++) linhas.push(gravado.primeiraLinha + i);

  var lidos = lerLinhas(defBlocos, linhas);
  var montado = montarGeracao(defBlocos, lidos, registroId, gravado);
  if (!montado.ok) return montado;
  if (montado.texto !== String(textoOriginal)) return { ok: false, motivo: 'integridade' };
  return { ok: true };
}

/* A faixa de um localizador, conferida linha a linha: é mesmo deste
   registro e desta geração? Devolve as linhas leves ou null. Uma
   chamada, sem tocar no conteúdo.

   É o que autoriza escrever por cima: sem esta conferência, um número
   de linha velho mandaria a gravação escrever sobre os blocos de outra
   ficha. */
function conferirFaixaDaGeracao(defBlocos, registroId, geracao, local) {
  if (!local) return null;
  var inicio = Number(local.linha);
  var quantas = Number(local.blocos);
  if (!(inicio >= 2) || !(quantas >= 1)) return null;

  var leves = lerFaixaLeve(defBlocos, inicio, quantas);
  if (leves.length !== quantas) return null;

  var colId = defBlocos.registro;
  for (var i = 0; i < leves.length; i++) {
    if (String(leves[i][colId]) !== String(registroId)) return null;
    if (String(leves[i].geracao) !== String(geracao)) return null;
  }
  return leves;
}

/* Duas faixas se sobrepõem? A geração que vale nunca pode ser o alvo de
   uma gravação — esta é a conferência que garante isso mesmo se um
   manifesto vier com números estranhos. */
function faixasSeCruzam(a, b) {
  if (!a || !b) return false;
  var ai = Number(a.linha), af = ai + Number(a.blocos) - 1;
  var bi = Number(b.linha), bf = bi + Number(b.blocos) - 1;
  return ai <= bf && bi <= af;
}

/* ---------------------------------------------------------------------
   LER
   --------------------------------------------------------------------- */

/* Junta as linhas de uma geração e confere tudo o que dá para conferir:

     · cada linha é mesmo deste registro e desta geração — uma linha que
       mudou de lugar entre a varredura e a leitura é 'deslocado', e
       quem chamou procura de novo;
     · cada posição de 0 a blocos−1 aparece, uma vez (uma cópia idêntica
       é tolerada; duas diferentes, não);
     · marcadores e tamanho de cada bloco batem;
     · o texto inteiro tem o tamanho e o SHA-256 do manifesto.

   O JSON NÃO é interpretado aqui: primeiro o texto é provado inteiro. */
function montarGeracao(defBlocos, registros, registroId, manifesto) {
  anotar('blocos', registros.length);
  var colId = defBlocos.registro;
  var n = Number(manifesto.blocos);
  var porPosicao = {};

  for (var i = 0; i < registros.length; i++) {
    var r = registros[i];
    if (String(r[colId]) !== String(registroId) || String(r.geracao) !== String(manifesto.geracao)) {
      return { ok: false, motivo: 'deslocado' };
    }

    var p = Number(r.indice);
    if (!(p >= 0) || p >= n || Math.floor(p) !== p || Number(r.total) !== n) {
      return { ok: false, motivo: 'integridade' };
    }

    var bruto = r.conteudo;
    if (typeof bruto !== 'string') return { ok: false, motivo: 'integridade' };
    var fim = bruto.length - BLOCO_FECHA.length;
    if (bruto.indexOf(BLOCO_ABRE) !== 0 || fim < BLOCO_ABRE.length || bruto.slice(fim) !== BLOCO_FECHA) {
      return { ok: false, motivo: 'integridade' };
    }
    var carga = bruto.slice(BLOCO_ABRE.length, fim);
    if (carga.length !== Number(r.tamanho)) return { ok: false, motivo: 'integridade' };

    if (porPosicao[p] !== undefined) {
      if (porPosicao[p] !== carga) return { ok: false, motivo: 'bloco_duplicado' };
      continue;
    }
    porPosicao[p] = carga;
  }

  var partes = [];
  for (var k = 0; k < n; k++) {
    if (porPosicao[k] === undefined) return { ok: false, motivo: 'bloco_ausente' };
    partes.push(porPosicao[k]);
  }

  var texto = partes.join('');
  if (texto.length !== Number(manifesto.tamanho)) return { ok: false, motivo: 'integridade' };
  if (resumoDoTexto(texto) !== String(manifesto.hash)) return { ok: false, motivo: 'integridade' };

  return { ok: true, texto: texto };
}

/* As linhas de uma geração, pelo índice de duas colunas — o caminho de
   quando o localizador não existe (manifesto de antes da v2.16) ou não
   vale (a aba foi compactada). Uma chamada, duas colunas curtas. */
function linhasDaGeracao(defBlocos, registroId, geracao) {
  var mapa = linhasPorValor(defBlocos, [defBlocos.registro, 'geracao']);
  return (mapa[String(registroId) + '\n' + String(geracao)] || []).slice();
}

/* As linhas (leves) de cada registro e geração, a partir de UMA
   varredura das colunas curtas da aba de blocos. Usada pelo
   diagnóstico e pela manutenção, que precisam de data e total; o
   caminho de leitura usa o localizador e o índice curto. */
function indiceDeBlocos(defBlocos) {
  var colId = defBlocos.registro;
  var indice = {};
  lerLeves(defBlocos).forEach(function (r) {
    var id = String(r[colId] || '');
    var g = String(r.geracao || '');
    if (!indice[id]) indice[id] = {};
    if (!indice[id][g]) indice[id][g] = [];
    indice[id][g].push(r);
  });
  return indice;
}

/* Lê e confere a geração de vários registros de uma vez.

   pedidos: [{ id, manifesto }]
   devolve: { id: { ok, texto } | { ok: false, motivo } }

   Uma varredura das colunas curtas para achar as linhas, e o conteúdo
   só das linhas pedidas — agrupado em faixas, porque os blocos de uma
   geração nascem juntos e costumam estar lado a lado. Nenhum bloco de
   outra ficha é lido. */
function lerGeracoes(defBlocos, pedidos) {
  var saida = {};
  if (!pedidos || !pedidos.length) return saida;

  var linhasDe = {};
  var pelaPista = {};

  pedidos.forEach(function (p) {
    var local = p.manifesto && p.manifesto.local;
    if (local && Number(local.linha) >= 2 && Number(local.blocos) >= 1) {
      var linhas = [];
      for (var i = 0; i < Number(local.blocos); i++) linhas.push(Number(local.linha) + i);
      linhasDe[p.id] = linhas;
      pelaPista[p.id] = true;
      return;
    }
    linhasDe[p.id] = linhasDaGeracao(defBlocos, p.id, p.manifesto.geracao);
  });

  var refazer = montarPedidos(defBlocos, pedidos, linhasDe, saida, pelaPista);

  /* A pista não valeu (a aba foi compactada, uma linha saiu do lugar):
     o índice de duas colunas diz onde os blocos estão de verdade. */
  if (refazer.length) {
    var outras = {};
    refazer.forEach(function (p) {
      outras[p.id] = linhasDaGeracao(defBlocos, p.id, p.manifesto.geracao);
    });
    montarPedidos(defBlocos, refazer, outras, saida, {});
  }

  return saida;
}

/* Lê as linhas apontadas, monta cada geração e devolve os pedidos que
   falharam POR PISTA — esses ainda têm uma segunda chance. */
function montarPedidos(defBlocos, pedidos, linhasDe, saida, pelaPista) {
  var alvos = [];
  pedidos.forEach(function (p) { alvos = alvos.concat(linhasDe[p.id] || []); });

  var porLinha = {};
  if (alvos.length) {
    lerLinhas(defBlocos, alvos).forEach(function (r) { porLinha[r._linha] = r; });
  }

  var refazer = [];

  pedidos.forEach(function (p) {
    var registros = (linhasDe[p.id] || []).map(function (l) { return porLinha[l]; }).filter(Boolean);
    var montado = registros.length
      ? montarGeracao(defBlocos, registros, p.id, p.manifesto)
      : { ok: false, motivo: 'bloco_ausente' };

    if (!montado.ok && pelaPista[p.id]) { refazer.push(p); return; }
    saida[p.id] = montado;
  });

  return refazer;
}

/* ---------------------------------------------------------------------
   LIMPAR
   --------------------------------------------------------------------- */

/* As linhas das gerações de um registro, menos as de `manter`
   ({ geracao: true }). */
function linhasDeGeracoes(defBlocos, registroId, manter) {
  var guardar = manter || {};
  var prefixo = String(registroId) + '\n';
  var mapa = linhasPorValor(defBlocos, [defBlocos.registro, 'geracao']);

  var linhas = [];
  Object.keys(mapa).forEach(function (chave) {
    if (chave.indexOf(prefixo) !== 0) return;
    if (guardar[chave.slice(prefixo.length)]) return;
    linhas = linhas.concat(mapa[chave]);
  });
  return linhas;
}

/* Deixa em branco as linhas indicadas, em faixas contíguas — os blocos
   de uma geração nascem juntos, então costuma ser uma chamada só.
   Ninguém é deslocado: ver "O localizador". */
function limparBlocos(defBlocos, linhas) {
  var visto = {};
  var ordenadas = [];
  (linhas || []).forEach(function (l) {
    var n = Number(l);
    if (n >= 2 && !visto[n]) { visto[n] = true; ordenadas.push(n); }
  });
  if (!ordenadas.length) return 0;
  ordenadas.sort(function (a, b) { return a - b; });

  var i = 0;
  while (i < ordenadas.length) {
    var inicio = ordenadas[i];
    var fim = inicio;
    var j = i + 1;
    while (j < ordenadas.length && ordenadas[j] === fim + 1) { fim = ordenadas[j]; j++; }
    limparLinhas(defBlocos, inicio, fim - inicio + 1);
    i = j;
  }

  return ordenadas.length;
}

/* Recolhe as gerações de um registro, menos as de `manter`. Chamado
   DENTRO da trava: nada que um manifesto aponte sai daqui. As linhas
   ficam em branco em vez de serem apagadas, para não deslocar os
   localizadores das outras fichas. Devolve quantas linhas saíram. */
function apagarGeracoes(defBlocos, registroId, manter) {
  return limparBlocos(defBlocos, linhasDeGeracoes(defBlocos, registroId, manter));
}

/* As gerações de um registro, com linhas e data, para diagnóstico e
   limpeza: { geracao: { linhas: [...], criadoEm, quantos, total } } */
function geracoesDe(defBlocos, registroId) {
  var porGeracao = indiceDeBlocos(defBlocos)[String(registroId)] || {};
  var saida = {};
  Object.keys(porGeracao).forEach(function (g) {
    var leves = porGeracao[g];
    saida[g] = {
      linhas: leves.map(function (r) { return r._linha; }),
      quantos: leves.length,
      total: Number(leves[0].total) || 0,
      criadoEm: String(leves[0].criadoEm || ''),
    };
  });
  return saida;
}
