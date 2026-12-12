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
   ===================================================================== */

var ABAS = {
  USUARIOS: {
    nome: 'USUARIOS',
    colunas: ['id', 'usuario', 'nome', 'hashSenha', 'salt', 'iteracoes', 'ativo', 'criadoEm', 'atualizadoEm'],
    chave: 'id',
  },
  SESSOES: {
    nome: 'SESSOES',
    colunas: ['tokenHash', 'userId', 'criadoEm', 'ultimaAtividade', 'expiraEm', 'ativo', 'agente'],
    chave: 'tokenHash',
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
    colunas: ['id', 'ownerId', 'nome', 'campanhaId', 'classe', 'origem', 'criadoEm', 'atualizadoEm', 'rev', 'fichaJson', 'armazenamento', 'resumo'],
    chave: 'id',
    leves: 9,
    pesadas: ['fichaJson'],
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
       (BLOCO_ABRE / BLOCO_FECHA) para nunca virar fórmula nem número. */
    nome: 'PERSONAGENS_BLOCOS',
    colunas: ['personagemId', 'geracao', 'indice', 'total', 'tamanho', 'criadoEm', 'conteudo'],
    registro: 'personagemId',
    leves: 6,
    somenteTexto: ['conteudo'],
    pesadas: ['conteudo'],
  },
  PASTAS: {
    /* As pastas pessoais da página Personagens (v2.26). O id é do
       servidor e não muda: renomear troca só `nome`, e os vínculos
       apontam para o id. `operacao` é o id da criação — a mesma criação
       chegando de novo devolve a pasta que já existe, em vez de outra. */
    nome: 'PASTAS',
    colunas: ['id', 'ownerId', 'nome', 'operacao', 'criadoEm', 'atualizadoEm'],
    chave: 'id',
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
       compatibilidade de sempre); um valor desconhecido fica como veio. */
    nome: 'PERSONAGENS_ORGANIZACAO',
    colunas: ['personagemId', 'ownerId', 'sistema', 'pastaId', 'atualizadoEm'],
    chave: 'personagemId',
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
       fisicamente no fim; o cabeçalho resolve. */
    nome: 'HOMEBREW',
    colunas: ['id', 'ownerId', 'tipo', 'nome', 'visibilidade', 'criadoEm', 'atualizadoEm', 'rev', 'dadosJson'],
    chave: 'id',
    leves: 8,
    json: 'dadosJson',
  },
  CRIATURAS_IMAGENS: {
    /* Mesma razão da foto de personagem: imagem fora do JSON que é
       reenviado a cada edição. v9.14: guarda a imagem de QUALQUER criação
       do Homebrew (retrato, ilustração ou símbolo), pela id do registro —
       o nome da aba e da coluna ficam por compatibilidade. `miniatura` é a
       versão pequena que as listas pedem em lote; um retrato antigo sem
       ela serve a imagem inteira. */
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
    colunas: ['id', 'ownerId', 'nome', 'visibilidade', 'criadoEm', 'atualizadoEm', 'rev', 'dadosJson'],
    chave: 'id',
    leves: 7,
    json: 'dadosJson',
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
    colunas: ['id', 'campanhaId', 'userId', 'papel', 'criadoEm'],
    chave: 'id',
  },
  CAMPANHA_ROLAGENS: {
    /* A aba que mais cresce. Tudo o que a listagem precisa para
       filtrar e ordenar está nas oito primeiras colunas; o resultado
       da rolagem, que é o volume, fica na nona e só é lido para as
       linhas da página pedida. */
    nome: 'CAMPANHA_ROLAGENS',
    colunas: ['id', 'campanhaId', 'autorUserId', 'personagemId', 'tipo', 'nome',
              'visibilidade', 'criadoEm', 'dadosJson'],
    chave: 'id',
    leves: 8,
  },
  CAMPANHA_DOCUMENTOS: {
    nome: 'CAMPANHA_DOCUMENTOS',
    colunas: ['id', 'campanhaId', 'nome', 'descricao', 'visiveisJson',
              'criadoEm', 'atualizadoEm', 'rev'],
    chave: 'id',
  },
  CAMPANHA_DOCUMENTOS_IMAGENS: {
    nome: 'CAMPANHA_DOCUMENTOS_IMAGENS',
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
    colunas: ['id', 'campanhaId', 'nome', 'estado', 'visiveisJson',
              'criadoEm', 'atualizadoEm', 'rev', 'dadosJson', 'armazenamento'],
    chave: 'id',
    leves: 8,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_COMBATES_BLOCOS: {
    /* O combate em pedaços (v2.28), com as mesmas regras e as mesmas
       funções dos blocos de ficha (gravarGeracao, lerGeracoes…). Nenhuma
       ação lê esta aba direto: tudo passa pela permissão do combate, em
       Campanhas.gs. */
    nome: 'CAMPANHA_COMBATES_BLOCOS',
    colunas: ['combateId', 'geracao', 'indice', 'total', 'tamanho', 'criadoEm', 'conteudo'],
    registro: 'combateId',
    leves: 6,
    somenteTexto: ['conteudo'],
    pesadas: ['conteudo'],
  },
  CAMPANHA_HEXATOMBE: {
    /* O modo Hexatombe da campanha (v2.30, Arquivos Secretos 2): uma
       linha por campanha, com o estado normalizado (equipes, participantes,
       sacrifícios, base, estoques, mapa, diário). Só o mestre grava; o
       jogador recebe a vista filtrada (Campanhas.gs, "HEXATOMBE"). `ops`
       guarda os últimos lotes aplicados, para a repetição não contar
       duas vezes. */
    nome: 'CAMPANHA_HEXATOMBE',
    colunas: ['campanhaId', 'ativo', 'dia', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 5,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_HACKING: {
    /* A regra opcional de Hacking da campanha (v2.38, Arquivos Secretos
       4): uma linha por campanha, com as cenas de hacking normalizadas
       (sistema, PS, agentes e dados virtuais, backdoors, vírus,
       imprevistos, histórico). Só o mestre grava; o jogador recebe a
       vista filtrada (Campanhas.gs, "HACKING"). `ops` guarda os últimos
       lotes aplicados, para a repetição não contar duas vezes. */
    nome: 'CAMPANHA_HACKING',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_PERIGOS: {
    /* Os perigos complexos da campanha (v2.48, Arquivos Secretos 5,
       p. 66–69): mecânica opcional, uma linha por campanha, com as
       instâncias (rodada, participantes, sucessos, falhas, registro). Só
       o mestre grava; o jogador recebe só os perigos em que um personagem
       dele está (Campanhas.gs, "PERIGOS COMPLEXOS"). `ops` guarda os
       últimos lotes aplicados, para a repetição não contar duas vezes. */
    nome: 'CAMPANHA_PERIGOS',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_VIAGENS: {
    /* As viagens nas estradas da campanha (Arquivos Secretos 11,
       p. 36–91): mecânica opcional de Ordem, uma linha por campanha, com
       as viagens e os controles de Carcaças Vermelhas. O mestre prepara e
       conduz; os jogadores fazem as próprias operações (dados de caçada,
       Sonnenblume, passageiro, pessoa querida) por viagem_operar, e leem
       a vista filtrada (Ordem.gs, "VIAGENS NAS ESTRADAS"). `ops` guarda os
       últimos opIds aplicados: a repetição devolve o resultado gravado. */
    nome: 'CAMPANHA_VIAGENS',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_OBLIVIO: {
    /* A mesa de Oblívio (v3.0): missão, cenas, Ordem de Ação, fileiras,
       Farol, encontro e Buraco — uma linha por campanha. Só a Testemunha
       (mestre) grava o estado inteiro; operações de jogo validadas
       passam por oblivio_operar (Oblivio.gs). `opsJson` guarda os
       últimos ids aplicados. `ativo`: a mesa ligada em Configurações
       (a aba Oblívio aparece para todos), lido sem abrir o estado. */
    nome: 'CAMPANHA_OBLIVIO',
    colunas: ['campanhaId', 'ativo', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 4,
    pesadas: ['dadosJson'],
  },
  CAMPANHA_VAMPIRO: {
    /* A crônica de Vampiro: A Máscara (v4.1): sessões, noites, cenas,
       Princípios, coterie e Domínio, PNs, Mapa de Relacionamentos,
       conflitos, testes estendidos, Memoriam, Prestação e o registro —
       uma linha por campanha. Só o Narrador (mestre) grava o estado;
       os jogadores recebem a vista (Vampiro.gs). Trocar o sistema da
       campanha não apaga a linha: ela volta quando Vampiro voltar. */
    nome: 'CAMPANHA_VAMPIRO',
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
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
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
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
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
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
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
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
    colunas: ['campanhaId', 'atualizadoEm', 'rev', 'opsJson', 'dadosJson'],
    chave: 'campanhaId',
    leves: 3,
    pesadas: ['dadosJson'],
  },
  ADMIN_OPERACOES: {
    /* Cada operação do console administrativo (Admin.gs), pelo id que o
       navegador gerou: é por aqui que repetir um pedido recupera o resultado
       em vez de aplicar de novo, e que uma rotina em lotes é retomada. Nunca
       guarda senha nem código. */
    nome: 'ADMIN_OPERACOES',
    colunas: ['id', 'userId', 'comando', 'estado', 'marca', 'criadoEm', 'atualizadoEm', 'planoJson', 'progressoJson', 'resultadoJson'],
    chave: 'id',
    leves: 7,
  },
  ADMIN_AUDITORIA: {
    /* O registro do que foi feito pelo console. Só recebe linhas novas:
       nenhuma ação o altera ou apaga. */
    nome: 'ADMIN_AUDITORIA',
    colunas: ['id', 'quando', 'autorId', 'autor', 'acao', 'alvo', 'operacaoId', 'resultado', 'detalhesJson'],
    chave: 'id',
    leves: 8,
    somenteTexto: ['autor', 'alvo', 'resultado', 'detalhesJson'],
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
  },
  CAMPANHA_CAPAS: {
    /* A capa (banner) da campanha. Fora do dadosJson pelo mesmo motivo
       da foto de personagem: é o campo mais pesado e o que menos muda.
       Dentro do JSON da campanha, salvar a descrição reenviaria a
       imagem inteira. As quatro primeiras colunas são leves — dá para
       saber se existe capa, de que tamanho e de quando, sem ler a
       imagem. */
    nome: 'CAMPANHA_CAPAS',
    colunas: ['campanhaId', 'atualizadoEm', 'largura', 'altura', 'imagem', 'imagemCont'].concat(continuacoesExtras('imagem')),
    chave: 'campanhaId',
    leves: 4,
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

function temColuna(definicao, nome) {
  try { return !!cabecalho(definicao).mapa[nome]; } catch (erro) { return false; }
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

/* A imagem de várias linhas, lendo as duas colunas. */
/* A primeira continuação é lida para todas as linhas (como sempre); da
   segunda em diante, só para as linhas cuja célula anterior veio CHEIA —
   uma imagem pequena não custa leitura nenhuma a mais. */
function imagensDasLinhas(definicao, linhas, coluna) {
  var inicio = lerCelulas(definicao, linhas, coluna);
  var saida = {};
  linhas.forEach(function (l) { saida[l._linha] = String(inicio[l._linha] || ''); });
  var pendentes = linhas;
  for (var i = 1; i < MAX_PARTES_IMAGEM && pendentes.length; i++) {
    var nome = colunaContinuacao(coluna, i);
    if (!temColuna(definicao, nome)) break;
    var cont = lerCelulas(definicao, pendentes, nome);
    var cheias = [];
    pendentes.forEach(function (l) {
      var c = String(cont[l._linha] || '');
      if (c.charAt(0) !== MARCA_CONTINUACAO) return;
      saida[l._linha] += c.slice(1);
      if (c.length - 1 >= MAX_CELULA) cheias.push(l);
    });
    pendentes = cheias;
  }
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
         e coluna: { linha: valor }. Esquecidas como as varreduras. */
      colunas: {},
      /* Sobe a cada trava obtida. Um registro lido na geração 2 não pode
         ser gravado com um número de linha colhido na geração 1. */
      geracao: 0,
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

/* Chamado pelo setupRama: qualquer mudança de coluna sai de circulação
   na hora, em vez de esperar as seis horas do cache. */
function esquecerCabecalhos() {
  avancarEpoca();
  reiniciarExecucao();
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
   lugar para registrar e UM lugar onde um limite futuro caberia. Chamar
   getRange().getValues() direto neste arquivo é considerado engano.
   ===================================================================== */

function lerFaixa(folha, linha, coluna, nLinhas, nColunas) {
  anotarLeitura(nLinhas * nColunas);
  return folha.getRange(linha, coluna, nLinhas, nColunas).getValues();
}

function gravarFaixa(folha, linha, coluna, valores) {
  var nc = (valores.length && valores[0]) ? valores[0].length : 0;
  anotarEscrita(valores.length * nc);
  folha.getRange(linha, coluna, valores.length, nc).setValues(valores);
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
              servidas depois por lerCelulas (a data da foto, por exemplo)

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

    (item.extras || []).forEach(function (coluna) {
      var chaveColuna = definicao.nome + '#' + coluna;
      if (e.colunas[chaveColuna]) return;
      var p = cab.mapa[coluna];
      if (!p) return;
      pedidos.push({ nome: definicao.nome, linha: 2, coluna: p, nc: 1, colunasDeData: colunaDeData(coluna) ? [0] : [] });
      destinos.push({ tipo: 'coluna', chave: chaveColuna });
    });
  });

  if (!pedidos.length) return 0;
  var respostas = lerFaixasEmLote(pedidos);
  if (!respostas) return 0;

  var guardadas = 0;
  destinos.forEach(function (d, i) {
    var valores = respostas[i];
    if (!valores) return; /* esta faixa não conferiu: fica para o caminho de sempre */
    if (d.tipo === 'coluna') {
      var porLinha = {};
      valores.forEach(function (l, k) { porLinha[k + 2] = l[0]; });
      e.colunas[d.chave] = porLinha;
      guardadas++;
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
  return lerFaixa(aba(definicao), linha, coluna, nl, nc);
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
  PropertiesService.getScriptProperties().setProperty(chave, String(valor));
  exec().propriedades = null;
}

function apagarPropriedade(chave) {
  PropertiesService.getScriptProperties().deleteProperty(chave);
  exec().propriedades = null;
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
  var e = exec();
  var guardada = e.folhas[definicao.nome];
  if (guardada) return guardada;

  anotarChamada();
  var folha = planilha().getSheetByName(definicao.nome);
  if (!folha) throw new Error('A aba ' + definicao.nome + ' não existe. Rode setupRama().');

  e.folhas[definicao.nome] = folha;
  return folha;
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

/* As colunas que voltam VAZIAS porque nem o nome nem a posição
   resolveram. Vazio quer dizer que a aba está legível.

   Não confundir com `recuperadas`: essas o cabeçalho perdeu, mas a
   posição declarada salvou, e o dado continua chegando inteiro. */
function colunasIlegiveis(definicao) {
  try {
    return cabecalho(definicao).ilegiveis || [];
  } catch (erro) {
    return definicao.colunas.slice();
  }
}

/* As colunas que o cabeçalho perdeu e a posição declarada salvou.
   Vale consertar com setupRama(), mas nada está quebrado. */
function colunasRecuperadas(definicao) {
  try {
    return cabecalho(definicao).recuperadas || [];
  } catch (erro) {
    return [];
  }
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

  var valores = lerFaixa(folha, 2, menor, ultima - 1, maior - menor + 1);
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

/* Uma linha, completa.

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
   na varredura completa. */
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

  var leves = lerLeves(definicao);
  for (var j = 0; j < leves.length; j++) {
    if (String(leves[j][coluna]) === alvo) return lerLinha(definicao, leves[j]._linha);
  }
  return null;
}

/* Lê UMA coluna pesada para um punhado de linhas conhecidas.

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

/* `alvos` aceita números de linha ou os próprios registros devolvidos
   por lerLeves(). Os registros são a forma preferida, porque só eles
   dizem em que gramática a linha está — ver "Duas gramáticas na mesma
   aba", acima. Numa aba alinhada os dois dão no mesmo. */
function lerCelulas(definicao, alvos, coluna) {
  var saida = {};
  if (!alvos || !alvos.length) return saida;

  /* A coluna inteira já veio na pré-carga em lote (v2.46): responde da
     memória. Só vale para linhas na gramática de agora (uma linha de
     ordem declarada lê outra posição, e segue pelo caminho de sempre). */
  var pronta = exec().colunas[definicao.nome + '#' + coluna];
  if (pronta) {
    var restantes = [];
    alvos.forEach(function (alvo) {
      var numero = typeof alvo === 'number' ? alvo : alvo._linha;
      if (!numero) return;
      if (typeof alvo === 'object' && alvo._ordemDeclarada) { restantes.push(alvo); return; }
      saida[numero] = pronta[numero] === undefined ? '' : pronta[numero];
    });
    anotar('celulasDaPreCarga', alvos.length - restantes.length);
    if (!restantes.length) return saida;
    alvos = restantes;
  }

  var cab = cabecalho(definicao);
  var indice = definicao.colunas.indexOf(coluna);
  var padrao = cab.mapa[coluna] || 0;

  /* Pesada é a coluna DECLARADA como tal: imagem, conteúdo de bloco,
     ficha antiga. Não basta "não estar entre as leves" — a data de uma
     foto também não está, e ela é barata. */
  var pesada = (definicao.pesadas || []).indexOf(coluna) >= 0;

  /* Linhas de gramáticas diferentes ficam em colunas diferentes, então
     cada grupo é lido por conta própria. Na esmagadora maioria das abas
     existe um grupo só. */
  var grupos = {};

  alvos.forEach(function (alvo) {
    var numero = typeof alvo === 'number' ? alvo : alvo._linha;
    if (!numero) return;

    var posicao = padrao;
    if (typeof alvo === 'object' && alvo._ordemDeclarada && indice >= 0) posicao = indice + 1;
    if (!posicao) return;

    if (!grupos[posicao]) grupos[posicao] = [];
    grupos[posicao].push(numero);
  });

  Object.keys(grupos).forEach(function (posicao) {
    lerBloco(definicao, grupos[posicao], Number(posicao), saida, pesada);
  });

  return saida;
}

function lerBloco(definicao, linhas, posicao, saida, pesada) {
  var folha = aba(definicao);
  var ordenadas = linhas.slice().sort(function (a, b) { return a - b; });
  var menor = ordenadas[0];
  var maior = ordenadas[ordenadas.length - 1];
  var vao = maior - menor + 1;

  var desperdicio = vao - ordenadas.length;
  var viagensPoupadas = ordenadas.length - 1;
  var peso = pesada ? PESO_DA_CHAMADA_PESADA : PESO_DA_CHAMADA;

  var porFaixa = ordenadas.length > LIMITE_INDIVIDUAL ||
                 desperdicio <= peso * viagensPoupadas;

  if (porFaixa) {
    var bloco = lerFaixa(folha, menor, posicao, vao, 1);
    ordenadas.forEach(function (l) { saida[l] = bloco[l - menor][0]; });
    return;
  }

  /* Linhas espalhadas (v2.46): com o serviço avançado, todas numa viagem
     só, sem arrastar as do meio. Sem ele, uma leitura por linha. */
  var emLote = lerFaixasEmLote(ordenadas.map(function (l) {
    return { nome: definicao.nome, linha: l, coluna: posicao, nl: 1, nc: 1 };
  }));
  if (emLote && emLote.every(function (m) { return !!m; })) {
    ordenadas.forEach(function (l, i) { saida[l] = emLote[i][0][0]; });
    return;
  }

  ordenadas.forEach(function (l) {
    saida[l] = lerFaixa(folha, l, posicao, 1, 1)[0][0];
  });
}

/* Linhas COMPLETAS, por número, para um punhado de linhas conhecidas.

   Números próximos viram uma faixa só — a mesma conta de lerBloco:
   pular até PESO_DA_CHAMADA linhas no meio custa menos que uma viagem a
   mais. Os blocos de uma geração nascem lado a lado, então ler uma
   ficha em blocos costuma ser UMA chamada.

   Uma faixa que já não existe (a aba encolheu depois da varredura) não
   derruba a leitura: as linhas dela voltam ausentes, e quem pediu
   percebe que a varredura envelheceu. */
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

  var folha = null;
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
        valores = folha ? lerFaixa(folha, inicio, 1, fim - inicio + 1, cab.largura)
                        : lerFaixaUnica(definicao, inicio, 1, fim - inicio + 1, cab.largura);
      } catch (erro) {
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
    var valores = lerFaixa(folha, 2, posicao, ultima - 1, 1);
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

  var mapaDeColunas = cabecalho(definicao).mapa;
  var posicoes = nomes.map(function (c) { return mapaDeColunas[c] || 0; });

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
    var valores = lerFaixa(folha, 2, menor, ultima - 1, maior - menor + 1);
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

  gravarFaixa(aba(definicao), inicio, 1, vazias);
  invalidar(definicao);
  return quantas;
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

function inserir(definicao, registro) {
  var crua = linhaCrua(definicao, registro);
  anotarEscrita(crua.length);
  aba(definicao).appendRow(crua);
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
    gravarFaixa(folha, inicio, 1, linhas);
  } catch (erro) {
    var tamanhoDaGrade = grade(folha);
    if (necessario <= tamanhoDaGrade) throw erro;
    anotarChamada();
    folha.insertRowsAfter(tamanhoDaGrade, necessario - tamanhoDaGrade + FOLGA_DA_GRADE);
    gravarFaixa(folha, inicio, 1, linhas);
  }

  invalidar(definicao);
  return inicio;
}

/* Grava registros numa faixa que já se sabe qual é — e que quem chamou
   já conferiu. Só DENTRO da trava, e só sobre linhas em branco ou sobre
   as da geração que está sendo descartada. */
function gravarRegistros(definicao, inicio, registros) {
  if (!registros || !registros.length) return 0;
  gravarFaixa(aba(definicao), inicio, 1,
    registros.map(function (r) { return linhaCrua(definicao, r); }));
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

  gravarFaixa(aba(definicao), linha, 1, [linhaCrua(definicao, registro)]);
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
    gravarFaixa(folha, linha, corrida[0].coluna, [corrida.map(function (par) { return par.valor; })]);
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

function conferirLinha(definicao, numeroDaLinha, registro) {
  var e = exec();
  if (registro && registro._geracao === e.geracao) return numeroDaLinha;

  var chave = definicao.chave;
  if (!chave || registro[chave] === undefined) return numeroDaLinha;

  var posicao = cabecalho(definicao).mapa[chave] || 0;
  if (!posicao) return numeroDaLinha;

  var atual = lerFaixa(aba(definicao), numeroDaLinha, posicao, 1, 1)[0][0];
  if (String(atual) === String(registro[chave])) return numeroDaLinha;

  /* A linha se mexeu. Procura de novo — e desta vez sem cache, porque o
     cache é justamente o que pode estar errado. */
  invalidar(definicao);
  var achado = acharPor(definicao, chave, registro[chave]);
  return achado ? achado._linha : 0;
}

function apagarLinha(definicao, numeroDaLinha) {
  anotarChamada();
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

function comTrava(fn) {
  var trava = LockService.getScriptLock();

  var pedida = Date.now();
  var obtida = trava.tryLock(ESPERA_TRAVA_MS);
  anotar('msTrava', Date.now() - pedida);
  if (!obtida) return { ok: false, erro: 'ocupado' };

  esquecerVarreduras();

  var entrou = Date.now();
  try {
    var resultado = fn();
    SpreadsheetApp.flush();
    return resultado;
  } finally {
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
