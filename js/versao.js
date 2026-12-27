/* =====================================================================
   R.A.M.A. — versão
   =====================================================================
   A FONTE ÚNICA da versão do sistema.

   O primeiro registro do CHANGELOG é SEMPRE a versão atual. Não existe
   nenhuma outra constante, em nenhum arquivo, dizendo qual versão o
   R.A.M.A. está — o rodapé, a tela de changelog e qualquer coisa que
   venha depois leem daqui. Assim tela e histórico não têm como
   divergir, que é o defeito clássico de versão escrita à mão em dois
   lugares.

   ---------------------------------------------------------------------
   TRÊS COISAS DIFERENTES, QUE NÃO SE MISTURAM
   ---------------------------------------------------------------------

     versão do aplicativo   está aqui. É o que a pessoa vê: v2.19.0.
     schemaVersion          está em js/ficha.js. É o formato da FICHA,
                            e só sobe quando a ficha muda de forma.
     versaoFormato          está em js/config.js. É o formato dos
                            arquivos de importação/exportação.

   Elas sobem em ritmos próprios. A v2.19.0 leva schemaVersion 10 e
   versaoFormato 1 — e isso é normal: a v2.15 mudou ONDE a ficha é guardada
   (em blocos, no backend), a v2.16 mudou como ela é ACHADA e o que o painel
   lê para desenhar um cartão, e a v2.17 acrescentou decisões dentro de
   `ordem.escolhas`, que é uma coleção aberta desde que existe. Nenhuma das
   três mudou o que é uma ficha. A v2.18 mudou: o bloco de Ordem ganhou
   `registrosDeRitual`, e o schema subiu para 9 SEM conversão, só para uma
   aba aberta na versão anterior recusar a ficha em vez de descartar o
   campo ao gravar. A v2.19 fez o mesmo, pelo mesmo motivo: `condicoes`,
   `recursos.pd` e as preferências novas de `organizacao` levaram o schema
   a 10, também sem conversão. O arquivo de importação continua no mesmo
   formato. A
   forma de guardar tem a própria versão, no manifesto de cada ficha
   (`formato: "blocos"`, `versao: 1` — ver docs/DATABASE.md). A última
   subida de schema com migração foi a v2.14.0: o texto longo do ritual
   saiu de `efeito` e foi para `descricao`, junto com o rótulo
   personalizado.

   ---------------------------------------------------------------------
   A POLÍTICA DE VERSÃO PÚBLICA (desde a v9.26.0) — ESTE É O ÚNICO LUGAR
   ---------------------------------------------------------------------
   O README e o CLAUDE.md só resumem e apontam para cá. Vale para os
   próximos registros; os já publicados ficam com o número e as notas
   que receberam (nada é renumerado, e a troca de formato não cria uma
   major artificial).

   FORMATO: dois blocos numéricos e uma revisão opcional em letras
   minúsculas coladas ao segundo bloco.

     MAJOR    (X+1).0   uma transformação importante na experiência
                        central do R.A.M.A., pela profundidade, pelo
                        alcance e pela mudança nos fluxos principais.
     MINOR    X.(Y+1)   funcionalidades novas ou evoluções compatíveis
                        dos fluxos existentes — uma entrega pode reunir
                        várias delas e continuar minor. Sai a letra.
     REVISÃO  X.Y + a   correções, refinamentos e ajustes localizados:
                        10.2 → 10.2a → 10.2b … 10.2z → 10.2aa → 10.2ab.

   Nenhum bloco avança ou reinicia por quantidade de entregas (não há
   cota). Os registros antigos X.Y.Z continuam válidos: o terceiro número
   é a posição da revisão (0 sem letra, 1 = "a", 2 = "b"…), só para
   comparar, ordenar e continuar a sequência — 9.26.0 → revisão 9.26a,
   minor 9.27, major 10.0; de X.Y.2, a próxima revisão é X.Yc.
   proxima(numero, classe), no fim deste arquivo, calcula o número.

   A CLASSIFICAÇÃO É AUTOMÁTICA E OLHA O CONJUNTO. No fechamento de uma
   entrega, avalia-se o efeito COLETIVO das mudanças efetivas entre a
   versão pública anterior e o resultado final (o que foi revertido no
   meio não conta). Não se classifica item por item para pegar o maior:
     · alterações pequenas que, juntas, permitem uma tarefa completa antes
       impossível podem fazer uma minor;
     · mudanças coordenadas em fichas, campanhas e navegação que
       reorganizam a experiência principal podem fazer uma major, mesmo
       sem uma mudança isolada desse tamanho;
     · dezenas de correções localizadas, que preservam fluxos e
       capacidades, continuam revisão — volume não promove.

   CONTAR EVOLUÇÕES. Uma evolução é uma capacidade ou melhoria
   independente que quem usa percebe. As partes de uma mesma
   funcionalidade contam juntas: eixos, experiência, escolhas, descrições
   e histórico de um sistema de progressão novo são UMA evolução. Pedidos,
   prompts, arquivos, commits, telas ou sistemas tocados não são
   evoluções — dividir um trabalho em oito pedidos não muda a classe.
   Primeiro agrupar, depois avaliar.

   O LIMIAR DE CINCO. Se a entrega reúne pelo menos cinco evoluções
   independentes que, sozinhas, justificariam minor, quem fecha REAVALIA
   explicitamente se o impacto conjunto chega a major — e escreve a
   conclusão. O limiar pede análise, não promove: cinco melhorias
   compatíveis e localizadas (filtros, atalhos, consultas) continuam
   minor quando não transformam a experiência central. E o contrário:
   uma reformulação integrada dos fluxos principais (criar e usar as
   fichas, por exemplo) pode ser major com menos de cinco evoluções.
   Conta só o resultado efetivo desde a última versão pública, dentro da
   entrega que fecha; não há contador acumulado entre versões publicadas.
   Pesa: a diferença percebida por quem usa antes e depois; a abrangência
   sobre áreas e jornadas; a profundidade nos fluxos existentes; as
   capacidades novas que as partes formam juntas; as consequências para
   compatibilidade, dados e hábitos. NÃO pesam: arquivos, linhas,
   commits, itens no changelog nem a quantidade de sistemas adicionados.
   Quem fecha escolhe a classe sozinho e justifica em poucas linhas, no
   resumo do fechamento, pelo resultado coletivo — sem pedir à pessoa
   para decidir entre major, minor e revisão.

   Só a versão PÚBLICA é daqui. Identificadores de desenvolvimento
   (nomes, números, sufixos, referências a commits) são da pessoa e não
   se criam, atualizam nem padronizam aqui.

   O DESTAQUE (opcional, independente do número)
     `destaque: true` num registro MINOR marca uma expansão importante,
     sem promovê-la a major. Major já é marco por definição e revisão é
     ajuste, então nenhuma das duas leva o campo (os testes recusam). O
     histórico mostra "Marco" nas majors, "Destaque" nas minors marcadas
     e "revisão" nas revisões; tipo(), destaque() e comparar(), no fim
     deste arquivo, derivam isso do número, nos dois formatos.

   A versão pública NÃO move schemaVersion, versaoFormato nem o formato
   de armazenamento, e vice-versa (ver o quadro acima).

   UMA ENTREGA = UM REGISTRO NOVO NO TOPO, só no fechamento autorizado.
   Durante a entrega aberta (docs/ENTREGA.md) a versão pública não muda;
   o passo a passo está no CLAUDE.md, na raiz.

   O codinome é uma palavra, em maiúsculas, sem número e sem espaço, e
   não se repete. Os temas são os do R.A.M.A.: arquivo, registro,
   ramificação, nó, linha, rede, multiverso, anomalia — nunca os do
   projeto que serviu de referência.

   NOTA DO DEV (`notaDev`, opcional): um recado da pessoa para aquela
   versão, fora de `mudancas`. Só entra quando o fechamento traz um
   comentário ("Fecha a versão com comentário "…""), com o texto literal
   (parágrafos separados por linha em branco). Fechamento sem comentário
   não tem o campo, e a nota de uma versão nunca passa para a seguinte.
   A tela mostra como texto simples; ausente ou só espaços, não aparece.
   ===================================================================== */

(function (global) {
  "use strict";

  /* Ordem de exibição das categorias. Categoria vazia não aparece.
     Tudo do console administrativo vai SÓ em "Técnico", inclusive o que é
     novo ou corrigido: quem usa o R.A.M.A. normalmente não tem acesso a ele. */
  var CATEGORIAS = [
    "Adicionado", "Alterado", "Melhorado", "Corrigido",
    "Removido", "Visual", "Conteúdo", "Performance", "Técnico",
  ];

  var CHANGELOG = [
    {
      versao: "11.0",
      codinome: "CONSTELAÇÃO",
      data: "27/12/2026",
      notaDev: "ano novo yay",
      mudancas: {
        "Adicionado": [
          "Hora de Aventura: Roleplaying Game como sistema nativo: criação guiada, ficha temática, rolagem com Pontos de Herói e magníficos, Mesa de Ooo na campanha, catálogo (proezas, ações, objetos, magia, personagens e criaturas), Homebrew, exportação em PDF/PNG e artigo na Ajuda.",
          "Homebrew com pastas dentro de pastas: Minha biblioteca, Favoritos, Públicas e Pacotes, em lista ou grade, com seleção múltipla, arrastar, “Mover para…”, ordem própria e busca em toda a biblioteca. A estrela guarda uma criação pública de outra conta.",
          "Personagens no celular, modo Ícones: uma tela inicial com pastas e fichas na ordem que você quiser. Segure para ver as opções ou arrastar, e solte uma ficha sobre outra para criar uma pasta. A fileira Por sistema também chegou ao celular.",
          "Ordem Paranormal RPG II no Playtest Gamma: criação rápida, por ficha pronta ou livre; vocação, natureza, patamar, riqueza, carga, pontos temporários e condições; combate em três fases; Arsenal; vocações e ocupações Homebrew.",
          "Ordem II, para o Mestre: perguntas com resposta, efeitos em grupo, encontros em etapas e ondas, e pistas que levam a documentos da campanha.",
          "Ordem Paranormal: proficiências e resistências editáveis no modo Edição, e a regra opcional “Afinidade pela segunda escolha”.",
          "Página “Sobre o R.A.M.A.”: a história, a equipe, o uso de IA e os agradecimentos.",
        ],
        "Alterado": [
          "Ficha Universal, modo Edição: cada parte se edita numa janela própria, com Aplicar e Cancelar, e nada muda antes de aplicar. O que outra tela mudou no meio é preservado.",
          "Ordem Paranormal: o inventário mostra Ataque, Dano, Defesa e cargas já no cartão fechado, e o item aberto explica de onde vêm os números.",
          "Ordem Paranormal: desenvolvida a afinidade, os poderes do elemento dela recebem a versão com afinidade sozinhos. Golpe de Sorte entra na conta das armas.",
          "Ordem II: as regras gerais seguem o Gamma, depois o Beta e o Alpha, num conjunto só.",
          "Resultados de rolagem: as repetidas mostram cada resultado numa casa, e as extensas abrem os detalhes no próprio cartão, sem cortar nada.",
        ],
        "Melhorado": [
          "Ação que uma queda interrompe termina uma vez só ao repetir, sem duplicar nem perder: criar ficha, trocar foto, organizar pastas, excluir campanha e as ações das mesas. Em Ordem II, um uso que parou no meio ganha o botão “Terminar”.",
          "Campanhas: duas pessoas mexendo ao mesmo tempo não apagam a mudança uma da outra, e a ficha acompanha a mesa desde que abre.",
          "Vários avisos ao mesmo tempo se organizam numa pilha que recolhe, sem cobrir menus e janelas.",
        ],
        "Corrigido": [
          "Campanha aberta: mudanças que não apareciam depois de uma falha de rede, rolagens que paravam em conexão lenta e imagem antiga de quem está com a vez.",
          "Histórico de rolagens: o que foi limpo não volta com uma resposta atrasada.",
          "BRUTAL: seleção vazia de alvos não vira mais “todos”, e quem sai da campanha no meio do Encontro continua na conta.",
          "Ordem II: itens com cargas e mais de uma unidade rendem todos os usos, e a ação extra acaba com o combate.",
          "Repetidas com comparação chegam aos outros dizendo quais passaram.",
          "A exportação de Ordem em PDF/PNG imprime as resistências a dano.",
        ],
        "Removido": [
          "Importador de fichas do CRIS. As fichas já importadas continuam como estão.",
          "Aventuras e missões prontas. Regras, criaturas e ferramentas continuam, e as campanhas que já usavam uma missão não perdem os dados.",
        ],
        "Performance": [
          "Campanha aberta: as buscas da atualização vão numa requisição só, e imagens e rolagens que não mudaram não são buscadas de novo.",
        ],
        "Técnico": [
          "Textos que a planilha interpretaria como fórmula ou número são gravados como texto; `recuperarTextosDeFormulas()` conserta os antigos. Leituras não trazem mais a linha vizinha quando outra conta exclui algo no meio.",
          "Console administrativo: trocar nome de exibição e login, tirar a foto e excluir conta; `/manutencao` conta e recolhe sobras de campanhas e Homebrew.",
          "Ficha no schema 42, sem conversão destrutiva. Backend: apagar `Cris.gs`; criar `HoraDeAventura.gs` e `HomebrewBiblioteca.gs`; atualizar os demais `.gs`; `setupRama()`.",
        ],
      },
    },
    {
      versao: "10.0",
      codinome: "TRILHA",
      data: "12/12/2026",
      notaDev: "Desculpem pela demora! Quis caprichar nesta atualização e acabei levando mais tempo do que planejava. Obrigado pela paciência!\n\nNa semana que vem, não teremos atualização. Na semana seguinte, volto a todo vapor.",
      mudancas: {
        "Adicionado": [
          "Progressão personalizada na ficha Universal (módulo opcional, em Configurar módulos): eixos com etapas e ganhos repetidos, contadores de experiência ou de saldo, melhorias compradas, escolhas entre alternativas e distribuição de pontos, requisitos E/OU. Tudo passa por uma conferência antes de valer (situação atual → resultado previsto) e fica num histórico com autor e data, onde cada aquisição pode ser desfeita com a prévia do que volta. Os modelos vão para a biblioteca e para o Homebrew (tipo novo “Modelo de progressão”). Duas abas ou dois aparelhos comprando ao mesmo tempo não cobram duas vezes nem aplicam oferta que mudou: a compra é conferida de novo, e um número digitado à mão continua valendo como total.",
          "Ficha Universal com regras de teste completas: “Como os dados contam” em todo atributo, referências `@FOR`, `rolar(@FOR)` e `ultimo(@FOR)` com seletor, descrição das perícias, subperícias (herdar, somar ou substituir), duplicar perícia e o “Avançado…”: regras SE / SENÃO SE / SENÃO em blocos, campos auxiliares e padrões compartilhados. Os ataques oferecem as subperícias.",
          "Campos personalizados da Universal com os tipos da ficha de Ordem: rolagem por fórmula, rolável, contador, recurso com barra, anotação e marcador.",
          "Ordem Paranormal: regras da mesa sobre valores calculados — somar, multiplicar ou trocar por fórmula PV/PE/SAN/PD, Defesa, perícias, armas, DTs, carga e resistências, na ordem da lista e com prévia contra os personagens da campanha. Recalcular nunca reaplica, e aumentar um máximo não devolve o que foi gasto.",
          "Ordem Paranormal: “Fora das regras” vira aviso com o esperado, o escolhido e a página, e “Confirmar mesmo assim” (criação, Progressão, rituais, troca de origem, idade, carga e companheiro). Revisão de graus, atributos e perícias da criação no modo Edição, e Registros do sistema nas Anotações: o que diverge agora e um histórico que não se edita nem se apaga.",
          "Ordem Paranormal: modificador “Rolagem” nos efeitos (dano, ataque, testes, Defesa…), a cada uso ou uma vez ao aplicar; Amaldiçoar Arma ligado a uma arma ou pacote de munição, com a regra da mesa Fixo ou Dinâmico para o elemento; Ninja Urbano; filtro “Classificação” na biblioteca de armas; biblioteca de suplementos com grupos, busca e interruptor por categoria.",
          "Cursos na Ajuda, com avanço guardado na conta: Universal (um capítulo essencial e quatro avançados), Ordem Paranormal e BRUTAL em capítulos, com práticas nos controles reais da ficha. Pausar, recarregar ou trocar de aparelho continua de onde parou.",
          "Tutorial inicial refeito em doze etapas curtas, uma tarefa por etapa, com um assistente ao lado do painel que nunca cobre os controles.",
          "Nota do dev: um recado opcional por versão, mostrado no aviso de atualização e no cartão da versão no histórico.",
        ],
        "Alterado": [
          "Revisão de interface em todo o R.A.M.A., no Legacy e no Modern20: Personagens e Campanhas em listas de linhas com o nome inteiro; criação com trilha de etapas clicável, avisos junto do botão e a Revisão de Ordem como dossiê em faixas; fichas dos oito sistemas com hierarquia mais clara e menos rolagem no celular; campanha sem a descrição repetida em todas as abas e com a aba aberta sempre à vista; Home, Perfil, Ajuda, entrada e suporte reorganizados; o histórico de versões agrupado por série.",
          "Catálogo, Homebrew e bibliotecas das fichas: lista única com resumo da mecânica, contagem com os filtros que valem e “Limpar”; salvar no Homebrew e voltar pelo navegador mantêm busca, filtros e posição.",
          "Em Ordem, “Todos” e “Todos os livros” reúnem só o conteúdo oficial; o Homebrew é uma opção à parte, e a escolha atual que ficou de fora aparece identificada.",
          "Na criação de Ordem com regras de idade, o atributo que ninguém mexeu acompanha a base da idade.",
        ],
        "Melhorado": [
          "Marcar, desmarcar ou abrir algo numa lista mantém a página, a janela e as listas no ponto em que estavam, com o foco no controle usado. Fechar uma janela devolve a de baixo como estava.",
          "Campanhas: o rascunho de uma ferramenta sobrevive à sincronização e a revisões feitas por outra conta, e a confirmação que chega atrasada não apaga o que foi digitado depois.",
          "Símbolos de 19 rituais oficiais sem a margem transparente que os deixava pequenos.",
        ],
        "Corrigido": [
          "O menu principal se ajusta ao girar o celular.",
          "Regerar as fichas de exemplo da Ajuda preserva a data de criação.",
        ],
        "Técnico": [
          "Backend muda: atualize Codigo.gs, Dados.gs, Ordem.gs e Campanhas.gs, acrescente Admin.gs (novo), rode setupRama() (cria TUTORIAIS_PROGRESSO) e crie uma nova versão da implantação. Console administrativo, para a conta autorizada: senha própria nas propriedades RAMA_ADMIN_LOGIN e RAMA_ADMIN_SENHA e configurarAdministrador() (cria ADMIN_OPERACOES e ADMIN_AUDITORIA), com comandos de contas, códigos, diagnóstico, manutenção, restauração de ficha e auditoria; passo a passo no README.",
          "Schema da ficha 41 (o bloco `progressao` da Universal é opcional), sem conversão destrutiva. Temas de dados com acesso público ou privado (todos privados por enquanto). Módulos novos: js/progressao.js, js/testes-universais.js, js/ordem/mesa-regras.js, js/ordem/revisao.js, js/registros.js, js/ajuda/curso.js e js/admin/. Testes em testes/executar-progressao.js, executar-testes-universais.js, executar-mesa-regras.js, executar-revisoes.js, executar-rolagens-efeitos.js, executar-admin.js e executar-tutorial-*.js.",
        ],
      },
    },
    {
      versao: "9.28",
      codinome: "GRISALHO",
      data: "02/12/2026",
      mudancas: {
        "Adicionado": [
          "Personagens de Idade Variada (Ordem Paranormal RPG, p. 172-174), regra opcional de Ordem: idade e o interruptor “Aplicar regras de idade” na primeira etapa da criação e no cartão da regra na aba Regras. Criança, Adolescente, Jovem, Adulto, Maduro e Idoso com atributos, benefícios de origem, Vivência, NEX inicial (ou nível, com Nível + NEX), desvantagens de O Peso da Idade e Decrepitude; efeitos na conta com a origem à vista e ações assistidas para Gota, Pulmão Ruim e Tosse. Envelhecer em jogo e corrigir a idade da criação são diferentes, e nada soma duas vezes. Mundano, Sobrevivente e Evolução por Patentes: idade só informativa.",
          "Efeito na conta em mais lugares de Ordem: tipos novos nos Homebrew (Esquiva, Bloqueio, deslocamento, atributo, SAN, limite de PE e resistência a dano), habilidades criadas à mão, rituais (“efeito na ficha ao usar”, aplicado pela aba Condições) e itens Homebrew (em uso ou no inventário, com o botão Usar).",
          "Poder de classe Homebrew “geral” (qualquer classe) e o tipo Item amaldiçoado no Homebrew de Ordem.",
        ],
        "Alterado": [
          "Os filtros de livro e de elemento da escolha de poderes mostram só o que tem opção naquela vaga.",
        ],
        "Técnico": [
          "Só o site muda. js/ordem/idade.js, js/ordem/telas/ficha-idade.js e js/paginas/efeitos-ordem-editor.js (novos); a idade fica em ordem.idade (só quando há), com o bônus inicial aplicado sob procedência. Testes em testes/executar-idade.js.",
        ],
      },
    },
    {
      versao: "9.27",
      codinome: "MOLDE",
      data: "28/11/2026",
      mudancas: {
        "Adicionado": [
          "Classes Homebrew de Ordem: habilidades características. A etapa nova Habilidades do editor cria habilidades que a classe concede sozinha nos marcos, sem ocupar vaga de poder, com escolha de perícias, melhorias em marcos seguintes (cada uma substitui a anterior), marcos e custos próprios em Patentes e efeitos que a ficha aplica: passivos entram na conta (com a habilidade como origem); os de uso aparecem no resultado do teste, do ataque ou do dano, com confirmação do custo em PE ou PD.",
          "Predefinições adaptáveis de Ataque Especial, Eclético, Perito, Engenhosidade (ligada ao Eclético) e Escolhido pelo Outro Lado (usa a tabela de círculos da classe). “Começar de” uma classe oficial já traz as dela; a oficial nunca muda.",
        ],
        "Alterado": [
          "O antigo campo “Habilidades iniciais” (texto) virou parte da etapa Habilidades: ao abrir uma classe antiga no editor, cada linha vira uma habilidade sem efeito no 1º marco, que agora aparece como cartão na ficha. Classes e fichas existentes só mudam ao salvar e com a atualização explícita da versão.",
          "Versão pública no formato X.Y, com a revisão em letras (9.27, 9.27a, 9.27b…). O histórico mostra “revisão” nas correções; as versões antigas ficam como foram publicadas e continuam na ordem certa, e quem já viu uma versão antiga não a recebe de novo como novidade.",
        ],
        "Técnico": [
          "Backend muda: atualize Feedback.gs (aceita a versão no formato novo) e crie uma nova versão da implantação. js/ordem/habilidades-classe.js e js/ordem/telas/ficha-habilidades-classe.js (novos); a escolha usa a vaga opcoesBeneficio b.hbh-<chave>; a habilidade guarda `chave` (não `id`, que a importação apaga). RAMAVersion ganhou valida, partes e proxima. Testes em testes/executar-habilidades-classe.js.",
        ],
      },
    },
    {
      versao: "9.26.0",
      codinome: "TRANSCRITO",
      data: "28/11/2026",
      destaque: true,
      mudancas: {
        "Adicionado": [
          "Exportar a ficha em PDF e PNG: Opções da ficha (⋯) → Exportar ficha agora tem Baixar PDF (um arquivo com todas as páginas) e Baixar PNG (uma imagem por página). Cada sistema tem o seu modelo, inspirado na ficha que ele distribui: Ordem Paranormal, Ordem II (Experimental), Oblívio, Vampiro V5, Malditos Goblins, BRUTAL, Tormenta20 e um modelo neutro para a Universal. Sai o que está na tela, mesmo antes de salvar, com os números das regras da ficha; o que não cabe vai para páginas de continuação no mesmo estilo. O nome do arquivo leva o personagem, o sistema, a data e os códigos de Agente e Registro. O JSON continua igual.",
          "Arquivos Secretos 11: Gaudérios e as Estradas, com capa. Viagens nas estradas como mecânica opcional da campanha de Ordem: itinerários, 17 veículos, navegação, condução, encontros e acidentes pelas tabelas, com o mestre aplicando as consequências; dentro dela, os controles da missão Carcaças Vermelhas (perseguição, dados de caçada, cenas, confronto final e reféns). Cada jogador vê só o que foi liberado, e tudo pode ser desfeito com o histórico.",
          "Arquivos Secretos 11 na ficha: dados de caçada no resultado dos testes, Troca Tiro e Dá Porrada, Ajuda Como Dá, o cardápio do Sonnenblume, as 11 regalias novas dos Veículos Operacionais (as menores ocupam um terço de vaga), os aliados Bruna, Nicole e Rômulo e a regra opcional Limite de Dados (fichas e ameaças).",
          "Aba Ajuda: guias por área com busca, tutoriais por sistema com ficha de exemplo, perguntas frequentes e o botão “Ajuda desta tela” no cabeçalho de todas as páginas.",
          "Tutorial inicial, uma vez por conta: oito etapas curtas numa ficha de exemplo (modos, rolagens, habilidades e itens, campanhas e permissões, personalização). Dá para refazer pela Ajuda.",
        ],
        "Alterado": [
          "Criação guiada de Ordem: a forma de progressão (Somente NEX, Nível + NEX ou Evolução por Patentes) é escolhida na primeira etapa, Conceito, e os campos mudam na hora. A forma que não está disponível não aparece. A Revisão mostra a forma escolhida, com um atalho para trocar.",
          "A origem Gaudério Abutre saiu dos Extras e passou ao Arquivos Secretos 11 (p. 63). Fichas que já a têm continuam iguais.",
          "O suplemento Arquivos Secretos 7 passa a se chamar “Arquivos Secretos 7: Vampiros”.",
        ],
        "Corrigido": [
          "Seis símbolos de ritual que não eram quadrados (AS1, AS2 e AS7) foram encaixados em 1000 × 1000 sem cortar a arte.",
        ],
        "Técnico": [
          "Backend muda: atualize Ordem.gs, Dados.gs, Sistemas.gs, Campanhas.gs e Codigo.gs, rode setupRama() (cria CAMPANHA_VIAGENS) e crie uma nova versão da implantação. Schema da ficha 38 (bloco ordem.arquivo11 e reservas dos veículos). Módulo compartilhado js/ordem/viagens.js copiado em Ordem.gs (testes/copiar-modulo-gs.js).",
          "js/exportar/ (motor de páginas em canvas, PDF sem perdas e um modelo por sistema), testada por testes/executar-exportar.js. Ambiente de testes de um clique (Abrir testes.cmd) e o fluxo de entrega em docs/ENTREGA.md.",
        ],
      },
    },
    {
      versao: "9.25.2",
      codinome: "SOBREPOSTO",
      data: "27/11/2026",
      mudancas: {
        "Corrigido": [
          "O resultado de uma rolagem feita dentro de uma janela aberta (a ficha do Companheiro Animal, por exemplo) aparecia atrás dela, e era preciso fechar a janela para ver o dado. Agora o resultado fica por cima de qualquer janela; os avisos continuam acima dele.",
        ],
        "Técnico": [
          "Nova camada --z-rolagem (55), entre --z-modal (50) e --z-aviso (60), usada por .rolagens. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.25.1",
      codinome: "MOSTRUARIO",
      data: "27/11/2026",
      mudancas: {
        "Melhorado": [
          "Companheiro Animal: poderes de companheiro, poderes paranormais e poderes de Elo agora são escolhidos numa janela igual à da ficha de Ordem, com busca, filtro por elemento, a descrição e a afinidade de cada poder, os requisitos marcados (✓/✗) e o motivo de um poder estar indisponível. A escolha feita aparece na ficha com a descrição inteira, em vez de só o nome numa lista.",
        ],
        "Corrigido": [
          "Companheiro Animal: Placas Sanguinolentas mostrava “Requisito do livro (conferir pela mesa)” e podia ser escolhida. O requisito é conjurar um ritual de Sangue, e o companheiro não aprende rituais: agora aparece como indisponível, com o motivo escrito.",
        ],
        "Técnico": [
          "RAMAOrdemCompanheiro.candidatos(calculo, idDaVaga): as opções de uma vaga de poder com a mesma validação da vaga. Testes em testes/executar-companheiro.js. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.25.0",
      codinome: "FOCINHO",
      data: "27/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: Companheiro Animal, do suplemento de fã “Melhor Amigo da Ordem” (de @_Lesm0_). Na aba Aliados, “Criar aliado” agora oferece “Aliado convencional” (o editor de sempre) ou “Companheiro animal”, com criação guiada: conceito, porte (minúsculo a grande, com crescimento de filhote), atributos, 14 origens, especialização (Agressor, Utilitário ou Predador) e perícias. Cancelar não grava nada.",
          "Ficha jogável do companheiro, aberta pela lista de aliados: PV, PE e COR com dano, gasto e recuperação; Defesa, resistências, deslocamento, limite de PE por turno, perícias e ataques com rolagem; Elo de 0 a 100% com os ajustes da tabela, obediência e poderes de Elo; trauma ao chegar a COR 0; inventário próprio com armas e proteções adaptadas.",
          "Evolução de NEX 5% a 99% pela aba Progressão: cada decisão fica no seu marco (atributos, poderes, graus de treinamento, conexão em 50%, crescimento), e reabrir, sincronizar ou recalcular nunca concede nada de novo. Uma escolha de Elo continua guardada se o Elo cair e volta quando ele sobe. Disponível em Legacy e Modern20.",
        ],
        "Técnico": [
          "js/ordem/companheiro.js (RAMAOrdemCompanheiro, motor puro), js/ordem/telas/companheiro-ficha.js e companheiro-criar.js; aliado com tipo \"companheiro\" e bloco companheiro, preservado por RAMACriaturas.normalizarAliados. Documentado em docs/FICHA-ORDEM.md; testes em testes/executar-companheiro.js. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.24.0",
      codinome: "EMBLEMA",
      data: "26/11/2026",
      mudancas: {
        "Adicionado": [
          "Ícone nos itens do inventário (todas as fichas): ao criar ou editar um item, “Escolher imagem” abre o editor de recorte de sempre (quadrado, com arrastar, zoom e GIF animado), e “Tirar ícone” remove. O ícone aparece no cartão do item e, com o Inventário em grade, na peça, no corpo e nas faixas.",
        ],
        "Técnico": [
          "Atualizar Codigo.gs e criar nova versão da implantação: PERSONAGENS_IMAGENS aceita o tipo `item` (até 100 por ficha). O item guarda só `imagemRef`; uma cópia (duplicar) divide a ref, e a imagem sai do servidor quando nenhum item a usa mais. Destino `item` no editor de imagem.",
        ],
      },
    },
    {
      versao: "9.23.3",
      codinome: "DESCARTE",
      data: "26/11/2026",
      mudancas: {
        "Adicionado": [
          "Inventário em grade: uma lixeira ao lado das grades. Arraste uma peça até ela (computador) ou toque na peça e depois na lixeira (celular) para tirar UMA unidade do inventário — numa pilha, as outras continuam onde estão; a última leva o item. Sempre pede confirmação antes, e cancelar deixa tudo como estava.",
        ],
      },
    },
    {
      versao: "9.23.2",
      codinome: "ATALHO",
      data: "26/11/2026",
      mudancas: {
        "Alterado": [
          "Inventário em grade, no computador: o clique direito num slot do corpo abre um menu pequeno na posição do clique, como os menus do sistema (Adicionar slot extra; Excluir slot nos extras), em vez de uma janela no meio da tela. Setas navegam, Enter escolhe; Esc, clicar fora ou rolar a página fecham. No celular, o toque prolongado continua abrindo a janela de antes.",
        ],
      },
    },
    {
      versao: "9.23.1",
      codinome: "RECOLHA",
      data: "26/11/2026",
      mudancas: {
        "Alterado": [
          "Inventário em grade: a lista de itens antiga fica recolhida por padrão (“Lista de itens — editar, atacar, usar”, abre com um clique), e “+ Adicionar” e “Da biblioteca” aparecem também no painel da grade.",
        ],
      },
    },
    {
      versao: "9.23.0",
      codinome: "ENCAIXE",
      data: "26/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: regra opcional “Inventário em grade”, nos Extras (aba Regras, Equipamento e carga; desligada por padrão). Os itens ganham lugar numa grade principal de 2 × B células (B: o limite normal sem as mochilas), em mochilas com grades próprias (+C = C células, com o nome da mochila) e no corpo — cabeça, peitoral, mãos, pernas e pés. Sem penalidade até B + mochilas; máximo absoluto 2 × B + mochilas.",
          "Você escolhe a posição exata: no computador, segure, arraste e solte (a sombra da peça inteira mostra se cabe); no celular, toque na peça e depois na célula — a parte pela qual você pegou cai ali. Forma e orientação à escolha (formas prontas, girar, espelhar, desenhar qualquer forma ligada), frações dividindo uma célula (1,5 = uma célula e meia) e itens de espaço 0 na faixa do recipiente.",
          "Corpo e mãos: a unidade segurada na mão não pesa; vestida continua contando. Arma de duas mãos ocupa as duas. Proteção vestida fica em uso (soma na Defesa). Clique direito ou toque prolongado num slot cria um slot extra para sobrepor peças (camisa e casaco) ou exclui um extra, escolhendo para onde vai o que estava nele.",
          "Fichas existentes: ligar organiza sozinho, uma vez, o que ainda não tem lugar; o que não couber fica em “A organizar”, visível e contado. Desligar volta à lista de sempre, e religar recupera as posições. Disponível em Legacy e Modern20.",
        ],
        "Técnico": [
          "js/ordem/grade.js (RAMAOrdemGrade, puro: formas, encaixe, corpo, montagem), js/ordem/telas/ficha-grade.js (a tela), ordem.grade.unidades nos itens e ordem.inventarioGrade na ficha; RAMAOrdemRegras.capacidade com o ramo da grade. Documentado em docs/FICHA-ORDEM.md; testes em testes/executar-grade.js. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.22.0",
      codinome: "ANEXO",
      data: "24/11/2026",
      mudancas: {
        "Adicionado": [
          "Ficha de Ordem: “Campos personalizados” embaixo das Perícias, na aba Geral. No modo edição, crie até 30 campos de cinco tipos — Rolagem (qualquer fórmula, como 1d20+@AGI ou 2d6+@Luta, com @ valendo o atributo ou o bônus da perícia), Contador (só o atual, ou o atual com um máximo), Recurso (atual e máximo, com barra), Anotação e Marcador —, dê nome, reordene e apague. Fora da edição é só usar: rolar, contar e marcar, e tudo fica salvo na ficha.",
        ],
        "Técnico": [
          "ordem.camposPersonalizados, normalizado por RAMAOrdemRegras.normalizarCamposPersonalizados; js/ordem/telas/ficha-ordem.js (painelCamposPersonalizados), css/ficha.css e css/modern20/ficha.css. Documentado em docs/FICHA-ORDEM.md; testes em testes/casos.js. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.21.3",
      codinome: "RESPIRO",
      data: "24/11/2026",
      mudancas: {
        "Corrigido": [
          "Texto espremido em uma letra (ou uma palavra) por linha, no computador e no celular, dependendo do tamanho da tela: em todo o site, o texto não encolhe mais abaixo da maior palavra — o que não cabe desce de linha inteiro, e só uma palavra maior que o espaço todo é partida.",
          "Listas de rótulo e valor (como “Itens por categoria (definidos pela mesa)” na ficha de Ordem, e os pares de Oblívio, Vampiro, Tormenta20, Ordem II e BRUTAL): o rótulo ocupa no máximo 45% da largura e quebra por palavras; o valor fica com o resto.",
          "Atributos na criação de personagem de Ordem: sigla, nome, controle e dado descem de linha quando falta espaço, em vez de deixar o nome com largura zero.",
        ],
        "Técnico": [
          "overflow-wrap: anywhere → break-word em todas as folhas (anywhere deixava o mínimo do texto em 1 caractere dentro de linhas flex e grades); r-dados e os pares com fit-content(45%) minmax(0, 1fr); .criacao-atributo em flex com quebra. O teste de tema impede a volta. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.21.2",
      codinome: "CHÃO",
      data: "24/11/2026",
      mudancas: {
        "Corrigido": [
          "Ficha de Ordem: o Bloqueio nunca fica negativo. Com Fortitude −5 (ou qualquer penalidade), ele aparece como 0 — sem parcela de compensação na conta. Vale também no cartão da mesa e na importação do CRIS.",
        ],
      },
    },
    {
      versao: "9.21.1",
      codinome: "VÉU",
      data: "24/11/2026",
      mudancas: {
        "Corrigido": [
          "Campanhas de Ordem Paranormal (e Ordem II): com “Esconder status dos jogadores” ligado, o cartão dos personagens dos outros jogadores esconde também a classe, a origem, a trilha e o NEX (ou nível/estágio); em Ordem II, o perfil, a ocupação e o nível. Fica o nome, o jogador e o retrato. O mestre e o dono continuam vendo tudo.",
        ],
        "Técnico": [
          "Atualizar Campanhas.gs, Ordem.gs e Ordem2.gs e criar nova versão da implantação: quem não detalha o personagem nem recebe esses campos. js/campanha-painel.js não monta a progressão quando os status estão escondidos. Teste no backend.",
        ],
      },
    },
    {
      versao: "9.21.0",
      codinome: "GRAMÁTICA",
      data: "22/11/2026",
      mudancas: {
        "Adicionado": [
          "Fórmulas de dados com a sintaxe inteira do Rollem, em todo lugar que aceita fórmula: a rolagem livre das fichas de todos os sistemas, a rolagem livre da campanha e as fórmulas de atributo e perícia. Agora vale: d% e dF (Fate), explodir (3d6!, 2d6!5), manter e descartar (4d6k3, 4d6kl1, 4d6d1, 4d6dh1), crítico (1d20c19), todos iguais rolam de novo (2d6daro, 3d6taro, 4d6aro), somar ou tirar de cada dado (4d6--2), contar sucessos (10d6 >> 4, 10d6 << 3), Burning Wheel (B5, G5, W5, B5!), comparar (1d20+5 >= 15 → sucesso ou falha), repetir (6#4d6d1, cada um com o seu total) e min(2d6), max(2d6), ev(2d6) para o mínimo, o máximo e a média possíveis.",
          "No cartão da rolagem, os dados descartados aparecem riscados, os críticos em negrito, os de explosão com a marca de explosão e o Fate como − 0 +. Repetições e comparações mostram o resultado por extenso, também no histórico da campanha.",
        ],
        "Alterado": [
          "Rolagem livre da campanha: passa a usar o mesmo leitor de fórmulas da ficha (antes aceitava só NdX, até 12 caracteres). Por isso 2d20 agora soma os dois dados, como no Rollem; o maior e o menor são 2d20k1 e 2d20kl1.",
        ],
        "Técnico": [
          "js/dados.js: lerFormula ganhou repetição, comparação, ++/--, <</>>, os sufixos de dado e Burning Wheel; um avaliador só (rolarDado) para o sorteio de verdade e para a estatística (intervalo, média exata ou por enumeração, simulação com semente fixa). Documentado em docs/CHARACTER_SCHEMA.md; testes em testes/casos.js. Só o site muda.",
        ],
      },
    },
    {
      versao: "9.20.0",
      codinome: "ENQUADRO",
      data: "22/11/2026",
      mudancas: {
        "Adicionado": [
          "GIF animado pode ser recortado SEM perder a animação, igual às fotos: na janela do GIF, “Recortar mantendo a animação” abre o mesmo editor de enquadramento (arrastar, zoom, pinça, teclado), e a área escolhida vale para todos os quadros, com os mesmos tempos e a mesma repetição. O resultado já sai no tamanho do destino (256 px no avatar e nas fotos, por exemplo), o que costuma deixar o arquivo muitas vezes menor.",
          "Um GIF grande demais para ir inteiro (mais de 1 MB, ou largo demais para a capa) também pode ser recortado assim. Se mesmo recortado passar de 1 MB, o editor avisa e continua aberto para escolher uma área menor.",
        ],
        "Técnico": [
          "js/gif.js (RAMAGif), sem biblioteca: lê o GIF quadro a quadro (LZW, paletas, entrelaçamento, transparência, descartes), recorta e reduz cada quadro por média de área, monta uma paleta única de até 255 cores e recodifica — sem transparência, os quadros seguintes levam só o que mudou e quadros iguais viram tempo a mais no anterior. Testes em testes/executar-gif.js e no editor (testes/editor-imagem.html). Só o site muda.",
        ],
      },
    },
    {
      versao: "9.19.2",
      codinome: "FÔLEGO",
      data: "22/11/2026",
      mudancas: {
        "Melhorado": [
          "GIF animado agora pode ter até 1 MB (antes, 50 KB), em todos os lugares que aceitam imagem: avatar, foto e imagens do personagem, criatura, aliado, capa da campanha, documento e pacotes Homebrew. Continua indo inteiro, sem recompressão; acima de 1 MB, o aviso pede uma versão menor.",
        ],
        "Técnico": [
          "Atualizar Dados.gs e Codigo.gs, rodar setupRama() (colunas imagemCont2 a imagemCont31, e avatarCont2 a avatarCont31 em PERFIS, nas oito abas de imagem) e criar nova versão da implantação. A imagem passa a caber em até 32 células; a leitura só busca as células extras das imagens que precisam delas. Sem o setupRama(), uma imagem que precise de mais colunas é recusada (instalacao_incompleta), nunca cortada. Testes: GIF de 1 MB em todos os destinos (backend 2217).",
        ],
      },
    },
    {
      versao: "9.19.1",
      codinome: "PISO",
      data: "22/11/2026",
      mudancas: {
        "Corrigido": [
          "Ficha de Ordem: apagar o número de PV, PE ou SAN temporários e sair do campo agora deixa 0, em vez de voltar ao valor anterior.",
        ],
        "Técnico": [
          "RAMAUI.passo ganhou a opção vazioVale (o número que vale quando o campo fica vazio); os demais campos numéricos continuam voltando ao valor anterior.",
        ],
      },
    },
    {
      versao: "9.19.0",
      codinome: "ESBOÇO",
      data: "22/11/2026",
      mudancas: {
        "Melhorado": [
          "Skeleton Loading exclusivo do Modern20: enquanto o conteúdo chega, cada tela mostra um esqueleto do que vai aparecer, no lugar de marca, mensagem e barra. Personagens antecipam personagens (com a faixa de pastas nas Abas, a lateral nas Pastas laterais e os ícones no celular), Campanhas e pacotes antecipam cartões com capa, a ficha antecipa retrato, recursos e blocos (com os do sistema quando ele já é conhecido, e neutra quando não), catálogos e bibliotecas antecipam registros, mesas antecipam participantes, o Perfil antecipa identificação e grupos de configuração, e a biblioteca de retratos reserva as miniaturas.",
          "A abertura protegida do Modern20 virou um esqueleto neutro de página: nada da conta aparece antes de a sessão ser conferida. O aviso de servidor acordando continua.",
          "O esqueleto só aparece se a espera passar de um instante (nada pisca em respostas rápidas), tem um brilho suave que atravessa os blocos, segue o tema (claro, escuro e personalizados) e a densidade, e fica parado com “reduzir movimento”. Quando o conteúdo chega, ele entra com uma transição curta, sem esperar nada para liberar os controles.",
          "Imagens que chegam depois (retratos e capas) reservam o espaço e mostram o esqueleto só ali; imagem ausente continua com as iniciais e imagem com falha ganha uma moldura tracejada.",
          "Trocar de estilo com a tela carregando adapta a apresentação na hora, sem recomeçar a consulta. O Legacy mantém exatamente os carregamentos de antes, e botões ocupados, uploads com progresso e o selo de sincronização continuam como eram.",
        ],
        "Técnico": [
          "RAMAUI.carregando(mensagem, { forma, … }) com as formas lista, cartoes, icones, ficha, painel, mesa, retratos, relatorio, imagem e blocos, compostas das primitivas de RAMAUI.esqueleto; RAMAUI.readaptarCarregamentos (chamado por interface.js na troca de estilo); U.trocar dá a transição de chegada sem deixar de ser síncrono. Testes em testes/esqueleto.html (navegador) e testes/executar-movimento.js; o servidor de teste ganhou /__atraso para simular rede lenta. Documentado em docs/INTERFACE.md.",
        ],
      },
    },
    {
      versao: "9.18.9",
      codinome: "REARRANJO",
      data: "22/11/2026",
      mudancas: {
        "Melhorado": [
          "Personagens, Modern20: trocar a Exibição agora anima — Abas ↔ Pastas laterais no computador e Abas ↔ Ícones no celular. As pastas, os cartões dos personagens e os filtros saem de onde estavam e deslizam com mola até o lugar novo; o que só existe no arranjo novo surge curto, em escada; e o destaque do seletor corre do botão antigo ao novo. Pasta aberta, busca, filtro e agrupamento continuam iguais. No Legacy e com “reduzir movimento”, troca na hora como antes.",
        ],
        "Técnico": [
          "RAMAMovimento.rearranjar(raiz, mudar, { seletor, chave, pilula }): guarda a posição de cada elemento pela chave antes de redesenhar e anima o novo de lá (só translate, com --m20-mov-mola e --m20-curva-mola; até 80 itens, só o que está à vista); a pílula do seletor segmentado corre atrás dos botões (.m20-pilula). Testes em testes/executar-movimento.js.",
        ],
      },
    },
    {
      versao: "9.18.8",
      codinome: "EIXO",
      data: "21/11/2026",
      mudancas: {
        "Corrigido": [
          "Modern20: o símbolo do R.A.M.A. na tela de abertura (e nas telas de entrada) ficava deslocado para a esquerda dentro do quadro. Agora fica centralizado.",
        ],
        "Técnico": [
          "O svg da marca usa a classe .marca, a mesma do link da marca no topo; as regras do topo (margem à direita no Modern20, flex e espaçamento) passam a valer só para a.marca.",
        ],
      },
    },
    {
      versao: "9.18.7",
      codinome: "MOLA",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Modern20: os interruptores piscavam ao ligar e desligar — nas telas que redesenham o cartão, o interruptor novo aparecia por um quadro já na posição final antes de começar a se mover. Agora o movimento é um só, contínuo, do ponto em que a bola está até o fim, mesmo com redesenhos no meio e cliques seguidos.",
        ],
        "Melhorado": [
          "Interruptores no estilo do Switch do Animate UI: a bola desliza com uma mola de verdade (passa um quase nada do ponto e assenta), estica enquanto você aperta, e o trilho muda de cor junto. Com “reduzir movimento”, muda na hora.",
        ],
      },
    },
    {
      versao: "9.18.6",
      codinome: "GANGORRA",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Modern20: os interruptores (regras da ficha de Ordem, regras de patente, criação guiada, mesa da campanha, editor de temas) agora animam ao ligar e desligar — a bola corre e o trilho muda de cor —, mesmo nas telas que redesenham o cartão inteiro ao mudar a regra. Clicar de novo no meio segue de onde a bola está. No Legacy e com “reduzir movimento”, muda na hora como antes.",
        ],
      },
    },
    {
      versao: "9.18.5",
      codinome: "PRUMO",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Marca animada do carregamento: no fim de cada volta os ramos se apagavam antes dos nós, e a marca aparecia por um instante só com os quadrados soltos, parecendo torta. Agora ela se desenha, fica inteira e some toda junta antes de recomeçar.",
        ],
      },
    },
    {
      versao: "9.18.4",
      codinome: "INTERRUPTOR",
      data: "20/11/2026",
      mudancas: {
        "Alterado": [
          "Regras opcionais (aba Regras da ficha de Ordem, regras de patente e a criação guiada): o interruptor liga e desliga na hora, sem janela de confirmação — nenhuma regra converte, apaga ou reconfigura nada. O que muda ao ligar ou desligar está escrito no próprio cartão da regra; na criação, com decisões já tomadas, um aviso passageiro diz o que mudou.",
        ],
      },
    },
    {
      versao: "9.18.3",
      codinome: "ELÁSTICO",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Recursos da ficha de Ordem: o número dos temporários cortava já com dois dígitos. Agora o campo acompanha o tamanho do número, de 1 a 5 dígitos (até 99999), nos dois estilos.",
        ],
      },
    },
    {
      versao: "9.18.2",
      codinome: "DESAPERTO",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Recursos da ficha de Ordem: o campo de temporários alargava a coluna do valor atual e espremia “Aplicar com as regras” (rótulo quebrado e botões empilhados). Agora ele é uma linha compacta (“Temp.” e o controle), com a explicação na dica, e Dano, Cura e Gastar voltam a caber lado a lado.",
        ],
      },
    },
    {
      versao: "9.18.1",
      codinome: "AGUÇADO",
      data: "20/11/2026",
      mudancas: {
        "Adicionado": [
          "Fortalecimento Sensorial (OPRPG p. 133) entra como efeito de ritual em “+ Adicionar condição → Efeito de ritual”: +1 dado em Investigação, Luta, Percepção e Pontaria até o fim da cena; o Verdadeiro soma +10 na Defesa e em Reflexos. O −1 dado dos inimigos (Discente) e a imunidade a surpreendido e desprevenido (Verdadeiro) ficam escritos no efeito, para a mesa acompanhar.",
        ],
      },
    },
    {
      versao: "9.18.0",
      codinome: "SOBREPESO",
      data: "20/11/2026",
      mudancas: {
        "Adicionado": [
          "Ficha de Ordem: PV, PE e Sanidade temporários. Cada recurso ganhou o campo “Temporários”, logo abaixo do atual, que pode passar do máximo. Dano, Dano mental e Gastar (inclusive o custo de rituais e poderes) tiram primeiro dos temporários e só o resto chega ao valor normal — com o aviso de quanto foi absorvido. Cura e recuperação não enchem os temporários. O resumo do topo mostra “+N” ao lado do recurso.",
        ],
      },
    },
    {
      versao: "9.17.4",
      codinome: "PENEIRA",
      data: "20/11/2026",
      mudancas: {
        "Adicionado": [
          "Rolagem livre e fórmulas de dados: manter os maiores ou os menores. 3d20k1 rola três d20 e fica com o maior ([3, 10, 20] → 20); 3d20kl1 fica com o menor (→ 3); 4d6kh3 soma os três maiores. Sem número, mantém um. O resultado mostra todos os dados rolados e o que ficou.",
        ],
      },
    },
    {
      versao: "9.17.3",
      codinome: "CONSTÂNCIA",
      data: "20/11/2026",
      mudancas: {
        "Corrigido": [
          "Rituais com valor fixo em vez de dado (os PV temporários de Tela de Ruído e de outros dois rituais do livro): o botão de rolar dava o erro “não é uma expressão válida”. Agora o valor aparece sozinho na faixa do ritual, sem botão de rolagem, porque não há o que rolar.",
        ],
      },
    },
    {
      versao: "9.17.2",
      codinome: "FRANQUEZA",
      data: "20/11/2026",
      mudancas: {
        "Alterado": [
          "Ficha de Ordem, Perícias no modo edição: o seletor de grau mostra o grau que a perícia tem de verdade — o da criação somado ao que a progressão e os poderes deram (uma perícia Expert aparece como Expert), sem o “efetivo:” embaixo. Os graus abaixo do que a progressão já dá continuam na lista, mas não podem ser escolhidos; escolher um grau acima grava esse grau na ficha.",
        ],
      },
    },
    {
      versao: "9.17.1",
      codinome: "DISCRIÇÃO",
      data: "20/11/2026",
      mudancas: {
        "Alterado": [
          "Ficha de Ordem, Condições: “Infectado pela Apóstata” (Arquivos Secretos 7) não tem mais um botão próprio na seção. Ele aparece na janela “+ Adicionar condição”, no topo da lista de condições, e abre o mesmo registro de antes.",
        ],
      },
    },
    {
      versao: "9.17.0",
      codinome: "CADÊNCIA",
      data: "19/11/2026",
      mudancas: {
        "Melhorado": [
          "Modern20: uma linguagem só de movimento em todo o site — pressionar responde em ~100 ms, hover e foco em ~150 ms, abas, menus e recolhíveis em ~200 ms, janelas em ~240 ms. Tudo pode ser interrompido: clicar de novo no meio de uma transição segue de onde ela está, sem esperar nem voltar ao começo.",
          "Abas (fichas, campanhas, biblioteca e as demais): um traço desliza da aba antiga para a nova e só o painel trocado entra. No Perfil e nas pastas laterais, o indicador continua o mesmo, agora partindo de onde está quando a troca é rápida.",
          "Recolhíveis (rituais, habilidades, poderes, itens, detalhes e gavetas): abrem e fecham com a altura, a seta acompanha o clique na hora e nada fica cortado ou com espaço vazio depois.",
          "Janelas e folhas entram e saem com fundo e conteúdo juntos; a janela que está saindo já não recebe clique, e foco, Esc e confirmações continuam iguais. Menus surgem do botão que os abriu; avisos entram e saem curtos.",
          "Botões que esperam o servidor mantêm a largura e, depois da resposta, mostram por um instante se deu certo ou não — só quando a resposta diz. O selo de sincronização e a tela de carregamento não piscam em esperas curtas.",
          "Fichas: ajustar um recurso atualiza o número na hora e a barra desliza até o valor novo, com um destaque breve no resumo; um redesenho por dano ou cura não faz a barra recomeçar do zero nem anima a ficha inteira.",
          "Criação de Ordem e importação do CRIS: avançar e voltar de etapa (ou de seção) entram do lado certo; recalcular e conferir não animam. Listas de personagens e campanhas aparecem com uma escada curta só na primeira vez; capas dos sistemas ganham uma inclinação leve sob o mouse; a Home abre em escada curta.",
          "Com “reduzir movimento” no sistema (inclusive mudando com a página aberta), todo estado chega na hora. O Legacy não muda.",
        ],
        "Técnico": [
          "Tokens --m20-mov-*, --m20-curva-*, --m20-desloc-*, --m20-pressao e --m20-inclinacao em css/modern20/tokens.css; js/movimento.js (RAMAMovimento) com canais interrompíveis, fim único com prazo e delegação de evento (sem observar mutações); testes/executar-movimento.js e a bateria de janelas nos dois estilos.",
        ],
      },
    },
    {
      versao: "9.16.0",
      codinome: "ESTRATIGRAFIA",
      data: "19/11/2026",
      mudancas: {
        "Adicionado": [
          "Importar do CRIS, nova seção “Progressão e procedência”: escolha “Reconstruir a progressão” e diga, etapa por etapa até o NEX importado, o que veio em cada uma — o poder de classe de NEX 15%, o atributo de NEX 20%, as perícias do Grau de Treinamento, os rituais de cada concessão. O que você não souber fica como etapa desconhecida, e uma vaga que nunca foi preenchida pode ser marcada como “não preenchida”. Nada fica conferido sem você confirmar.",
          "Cada poder e ritual importado responde duas perguntas separadas: “O que é isso?” e “Como foi adquirido?”. A procedência pode ser uma etapa (as compatíveis primeiro, com quem já ocupa cada uma e o motivo das que não cabem), uma escolha interna de outra entrada (Transcender → poder paranormal, Expansão de Conhecimento → poder de outra classe, Versatilidade → trilha), parte da mesma aquisição, um item, uma aquisição extra, uma concessão da mesa ou “aquisição conhecida, etapa desconhecida”. Cada entrada mostra o resumo: o que era → o que virou → de onde veio → conferida.",
          "Visão da progressão no assistente, com as etapas, o que veio em cada uma, as aquisições extras e o que ficou sem etapa; ela e a revisão por assunto editam as mesmas decisões. “Sugerir associações” propõe o primeiro poder compatível para cada etapa em aberto, e só aplica com o botão.",
          "Uma entrada do CRIS que mistura várias coisas pode ser dividida em partes, cada uma com destino e procedência; o texto original fica como referência e renomear não perde as decisões.",
          "Na reconstrução, a base de criação devolve o que cada etapa dá e o valor final continua o do CRIS: Atributos mostram “criação + etapa”, e o máximo de Sanidade diz quando o Transcender de uma etapa reconstruída muda a conta. A conferência final separa o que ficou automatizado, extra, sem histórico, como texto ou fora.",
          "Aba Progressão: as etapas do histórico importado aparecem com Reconstruir, Não preenchida, Trocar e Desfazer, pela janela de escolha de sempre. Reconstruída por inteiro, a ficha deixa de ser segurada pelo marco e evolui como uma criada no R.A.M.A.",
          "Aba Progressão, em qualquer ficha de Ordem: “Aquisições extras” — poder, atributo ou treino recebidos fora das vagas normais, com procedência, etapa (se conhecida), dependência de item, de outra aquisição ou de uma condição, e exceção a requisitos com motivo obrigatório. Um extra não fica válido só por ser extra.",
        ],
        "Técnico": [
          "Schema da ficha 37: ordem.extras e ordem.importacao.reconstrucao (retrato do CRIS, etapas marcadas e o que a base devolveu); as aquisições importadas ganham a entrada de origem e as representações progressao, extra e parte. Uma aba de versão anterior recusa a ficha em vez de descartá-los.",
        ],
      },
    },
    {
      versao: "9.15.0",
      codinome: "MOTOCLUBE",
      data: "18/11/2026",
      mudancas: {
        "Adicionado": [
          "Criação de Ordem, etapa Origem: o filtro “Todas” vem primeiro e já selecionado. Ele reúne as origens dos livros, dos suplementos ligados nesta criação e as Homebrew acessíveis, em ordem alfabética, com a fonte em cada cartão. A busca (nome da origem ou do poder) vale na lista inteira; os filtros por livro, Extra e Homebrew continuam, com as contagens. Trocar de filtro ou pesquisar não desmarca a origem escolhida — o aviso diz quando ela está fora da lista — e busca, filtro e escolha ficam ao avançar e voltar.",
          "Três origens novas em Extra (marca-página): Gaudério Abutre (Luta e Pilotagem; Fraternidade Gaudéria), Ginasta (Acrobacia e Reflexos; Mobilidade Acrobática) e Dublê (Pilotagem e Reflexos; Destemido), com a descrição e o texto completo do poder — na criação, na troca de origem, na biblioteca e no catálogo.",
          "Ginasta: +2 na Defesa e +3m de deslocamento entram na conta, com a origem na composição; trocar de origem tira os dois.",
          "Dublê: no resultado de qualquer teste de perícia, Destemido mostra o mesmo teste com +5 depois de quem joga confirmar que a falha causaria diretamente dano ou condição negativa — só naquele teste, sem custo.",
          "Gaudério Abutre: o cartão da origem ativa Fraternidade Gaudéria (1 PE, uma vez por rodada), registra o agressor e guarda o +2 até o fim do seu próximo turno; no resultado de um ataque, o +2 entra por clique, confirmando que o ataque é contra o agressor. A mesa confirma adjacência e troca de lugar.",
        ],
      },
    },
    {
      versao: "9.14.0",
      codinome: "ICONOGRAFIA",
      data: "16/11/2026",
      mudancas: {
        "Adicionado": [
          "Homebrew: toda criação pode ter uma imagem opcional, da criação inteira — retrato (criaturas, ameaças, inimigos, antagonistas, PokéPragas, o Assassino e a Ameaça de BRUTAL), ilustração (todo item; classe, raça, origem, trilha, perfil, ocupação, clã, predador, divindade, receita, papel, arquétipo, apego) ou símbolo (rituais, magias, poderes, técnicas, habilidades, elementos, disciplinas, vantagens e defeitos, descritores, motivações, mazelas, fardos, estilos e apavoros). No modelo Universal Em branco, quem cria escolhe entre ilustração e ícone. A imagem não muda nenhuma regra.",
          "Editores: Adicionar imagem, Trocar e Remover, com prévia e o editor de recorte do R.A.M.A. Símbolos vão inteiros, na proporção do desenho e com o fundo transparente. Cancelar ou falhar no envio mantém a imagem anterior.",
          "Biblioteca: miniatura ao lado do nome em Minhas criações e em Públicas (pedidas em lote, só as linhas que aparecem) e a imagem maior em Consultar e Consultar ficha. Sem imagem própria, fica a arte oficial ou o símbolo provisório do ritual.",
          "A imagem vai junto ao duplicar, ao montar um pacote (a entrada mostra a imagem daquela versão do pacote) e ao importar. Um ritual Homebrew com símbolo próprio mostra o símbolo na ficha.",
        ],
        "Corrigido": [
          "Criaturas: os retratos já salvos agora aparecem na lista e no painel da criatura, sem precisar enviar de novo; o retrato próprio tem prioridade sobre a arte do livro, e o corpo inteiro do livro continua a um clique.",
          "Elementos Homebrew de Ordem: a faixa lateral usa a cor da definição do elemento (a da criatura, ritual ou item que o leva, ou a da biblioteca), em vez de uma cor genérica — nas etiquetas, nos seletores, nas listas e nas consultas. A cor neutra tracejada fica só para quem não tem cor válida. Uma cópia antiga que vem com uma criatura não substitui mais a definição da sua biblioteca nos seletores.",
        ],
        "Técnico": [
          "CRIATURAS_IMAGENS guarda a imagem de qualquer criação (com a coluna nova `miniatura`); ações novas ler_miniaturas_homebrew e ler_imagens_pacote; salvar_imagem_criatura aceita a miniatura e remove com imagem vazia; o pacote copia e importa a imagem de qualquer tipo. A capacidade de ter imagem vem do sistema, do grupo e do subtipo (RAMAHomebrewAdaptadores.imagemDe), com a matriz de cobertura testada.",
        ],
      },
    },
    {
      versao: "9.13.0",
      codinome: "RELICÁRIO",
      data: "16/11/2026",
      destaque: true,
      mudancas: {
        "Adicionado": [
          "Anotações com imagens, em todos os sistemas: Inserir imagem anexa uma ou várias do aparelho, com legenda opcional, reordenação e remoção uma a uma. As miniaturas abrem em tamanho maior ao clicar ou tocar. Cancelar a escolha ou uma falha no envio não mexe no texto nem nas imagens que já estão na nota.",
          "Retratos do personagem: no modo edição, clicar na foto abre a biblioteca de retratos do personagem e os conjuntos. A biblioteca guarda várias imagens, em uso ou não; cada uma pode ser renomeada e usada em vários conjuntos sem duplicar o arquivo. Limpar uma posição não apaga a imagem, e excluir da biblioteca avisa antes quais conjuntos perdem a foto.",
          "Conjuntos de retratos (Civil, Em missão…): cada um com nome, duplicável e ativável, com as posições Normal, Machucado e, em Ordem Paranormal, Enlouquecendo. Testar mostra a prévia de cada posição sem mexer na vida, na sanidade nem nas condições. Uma ficha que já tem foto ganha um conjunto inicial com ela no Normal, sem configurar nada.",
          "Retrato automático: acompanha o estado real da ficha e volta ao Normal quando a condição termina, com a prioridade Enlouquecendo → Machucado → Normal (posição sem imagem é pulada). Machucado usa o estado de cada sistema: o Machucado de Ordem, a Ferida do Oblívio, a Vitalidade Debilitada de Vampiro, os ferimentos de Goblins, e PV abaixo da metade em Ordem II, Tormenta20 e na ficha Universal (pelo status PV ou Vida). Brutal não guarda as Feridas na ficha: lá a troca é manual. Fixar retrato mantém a foto escolhida até voltar ao automático.",
        ],
        "Técnico": [
          "Aba nova PERSONAGENS_IMAGENS e as ações listar_imagens_personagem, ler_imagens_personagem, salvar_imagem_personagem e excluir_imagem_personagem: ler pede a leitura da ficha, gravar pede a edição, e uma ref de outra ficha não abre nada. Limites de 30 retratos e 60 imagens de anotação por personagem (12 por nota), mostrados antes do envio. Ao abrir a ficha, só o retrato em uso é baixado; as miniaturas vêm quando a biblioteca abre. Duplicar o personagem leva as imagens; excluí-lo as apaga.",
          "Schema da ficha 36: nota.imagens e ficha.retratos guardam só referências. Uma aba de versão anterior recusa a ficha em vez de descartá-las.",
        ],
      },
    },
    {
      versao: "9.12.0",
      codinome: "ASTROLÁBIO",
      data: "16/11/2026",
      mudancas: {
        "Adicionado": [
          "Personagens, Pastas laterais: com Agrupar por sistema ligado, a lateral ganha a seção Por sistema — um atalho para cada sistema que tem personagens, com a contagem. Clicar mostra todas as fichas desse sistema, de qualquer pasta ou de Sem pasta; Todos volta para todas as fichas, sem filtro de sistema e mantendo a busca. Os atalhos só navegam: não são pastas, ninguém muda de lugar e nada se solta neles. Desligar o agrupamento esconde os atalhos; no celular e nas abas nada muda.",
        ],
      },
    },
    {
      versao: "9.11.1",
      codinome: "CAMAFEU",
      data: "16/11/2026",
      mudancas: {
        "Corrigido": [
          "Ficha de Vampiro: o retrato da personagem ocupava quase toda a largura do topo. Agora tem tamanho fixo ao lado do nome, como nas outras fichas.",
        ],
      },
    },
    {
      versao: "9.11.0",
      codinome: "ARREMESSO",
      data: "15/11/2026",
      mudancas: {
        "Adicionado": [
          "Ficha: rolagem livre. Um campo pequeno para rolar qualquer expressão de dados, com contas e fórmulas — 2d6+3, 1d20*2, max(1d8, 1d8)+2, (@FOR)d20. Na ficha de Ordem fica em cima de Condições e efeitos, e @AGI, @FOR, @INT, @PRE e @VIG valem o atributo; nos outros sistemas fica no alto da aba principal. A rolagem aparece no canto e entra no histórico da campanha, como as outras.",
        ],
        "Técnico": ["Usa o leitor de fórmulas de RAMADados (somando todos os dados); a ficha não muda e o servidor também não."],
      },
    },
    {
      versao: "9.10.2",
      codinome: "MOSTRUÁRIO",
      data: "15/11/2026",
      mudancas: {
        "Melhorado": [
          "Homebrew, aba Públicas: agora mostra também as suas criações públicas, separadas em duas seções — Minhas públicas e De outras contas. Fica fácil ver o que de seu está publicado, e as dos outros continuam como antes.",
        ],
        "Técnico": ["A aba Públicas lista com escopo \u201ctodos\u201d e deixa de fora as suas privadas; o servidor não muda."],
      },
    },
    {
      versao: "9.10.1",
      codinome: "CRIVO",
      data: "15/11/2026",
      mudancas: {
        "Corrigido": [
          "Homebrew: os filtros da biblioteca só tinham Itens, Habilidades, Rituais e Criaturas. Elementos, classes, origens, trilhas, raças e os demais tipos estruturais ficavam sem filtro. Agora cada tipo que existe na biblioteca ganha o seu, e há um filtro de Poderes (o de Tormenta20, o paranormal e o de classe de Ordem).",
        ],
      },
    },
    {
      versao: "9.10.0",
      codinome: "BRASÃO",
      data: "15/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: Poder de classe Homebrew (+ Criar → Ordem Paranormal → Habilidade → Poder de classe) — de uma classe do livro ou só de uma Classe Homebrew sua, com requisitos (atributo, perícia treinada, NEX), efeitos na conta, escolha de perícia e o grupo da Evolução Modular.",
          "Ele aparece na vaga de Poder de classe da classe dele; o exclusivo, só na Classe Homebrew dele, em qualquer versão dela. A ficha guarda a cópia.",
          "E o contrário: no editor de Classe, além dos poderes oficiais, você marca os poderes de classe Homebrew que a classe usa. Os feitos só para ela aparecem marcados e entram sempre.",
        ],
        "Técnico": ["Subtipo poderClasse no grupo Habilidade de Ordem (o servidor já aceitava). RAMAOrdemHomebrew.normalizarPoderClasse (chave hbpc- versionada; classeHomebrew pelo id do registro) e ordem.homebrew.poderesClasse; classe com poderesHomebrew. RAMAOrdemPoderes.registrarPoderClasseHomebrew e poderHomebrewServe, usados por poderesDeClasse, pertenceAClasse e grupoModular. testes/executar-homebrew-ordem.js: 18 verificações novas (165)."],
      },
    },
    {
      versao: "9.9.0",
      codinome: "LIAME",
      data: "15/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: uma Trilha Homebrew pode ser só de uma Classe Homebrew sua. No editor de Trilha, o campo Classe lista também as suas classes; a trilha passa a aparecer só na vaga de Trilha dessa classe, em qualquer versão dela.",
          "E o contrário: no editor de Classe, além das trilhas oficiais, você marca as trilhas Homebrew que a classe usa. As feitas só para ela aparecem marcadas e entram sempre.",
        ],
        "Técnico": ["Trilha: classeHomebrew (o id do registro da classe, não a chave versionada). Classe: trilhasHomebrew (ids). trilhaServe decide as duas coisas, e trilhasDaClasse e Dominar Habilidade Ritualística passam por ele. Nos pacotes, o vínculo segue as cópias pela troca de ids da importação. testes/executar-homebrew-ordem.js: 11 verificações novas (147)."],
      },
    },
    {
      versao: "9.8.0",
      codinome: "UMBRAL",
      data: "15/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: Poder paranormal Homebrew (+ Criar → Ordem Paranormal → Habilidade → Poder paranormal) — elemento (oficial, Homebrew ou nenhum), requisito como \u201cSangue 1\u201d, texto, efeitos na conta, escolha de perícia e a linha de Afinidade com efeitos próprios.",
          "Ele aparece em Transcender e nas outras vagas de poder paranormal da Progressão, junto dos do livro. A Progressão confere o requisito, e com afinidade no elemento dá para escolhê-lo uma segunda vez. A ficha guarda a cópia (e a do elemento Homebrew).",
        ],
        "Técnico": ["Subtipo poderParanormal no grupo Habilidade de Ordem (o servidor já aceitava). RAMAOrdemHomebrew.normalizarPoder (chave hbpp- versionada) e ordem.homebrew.poderes; RAMAOrdemPoderes.registrarParanormalHomebrew e paranormaisDisponiveis; candidatosParanormais usa os dois. Editor em js/paginas/homebrew-origem-trilha.js. testes/executar-homebrew-ordem.js: 16 verificações novas (136)."],
      },
    },
    {
      versao: "9.7.1",
      codinome: "RÓTULO",
      data: "15/11/2026",
      mudancas: {
        "Corrigido": [
          "A ficha da criatura mostrava a chave crua de um elemento Homebrew (como HBE-DESTINO-…) em vez do nome.",
          "A consulta de um elemento Homebrew repetia as linhas Forte contra e Fraco contra (uma com a chave, outra com o nome).",
        ],
      },
    },
    {
      versao: "9.7.0",
      codinome: "DIALETO",
      data: "15/11/2026",
      destaque: true,
      mudancas: {
        "Adicionado": [
          "Homebrew nativo por sistema: + Criar abre primeiro o sistema (Universal em destaque) e depois os tipos dele, cada um com os campos e as regras daquele RPG. Na biblioteca, Itens reúne armas, armaduras e mochilas, Habilidades reúne os rituais, e há filtro por sistema.",
          "Modelo Universal: campos próprios (texto, número com faixa, lista, referências, fórmula de dado, recurso) e ações com usos, custo, teste e efeito. Na ficha Universal, a ação rola, mostra o que muda e aplica ao confirmar. Levadas a uma ficha de sistema, as ações entram no painel “Ações Homebrew” e usam os recursos nativos: Ordem (PV, PE, SAN, PD), Ordem II (PV, PD), Tormenta20 (PV, PM), Goblins (Vitalidade pelos ferimentos) e Vampiro (Vitalidade e Força de Vontade). Em Oblívio e BRUTAL, o recurso fica com a mesa; teste e usos funcionam. Em Ordem e Tormenta20, dá para somar uma perícia nativa ao teste.",
          "Itens Homebrew nas fichas de todos os sistemas, com as regras de cada um (a arma de T20 dá ataque, a proteção de Goblins conta, a arma de Vampiro usa a base do V5).",
          "Ordem Paranormal: Elemento (nome, cor, símbolo, relações e afinidade — aceito em rituais, criaturas, itens, poderes de regra genérica, maldições e no Exorcizado, nunca herdando a regra de um oficial), Classe (atributos por marco, perícias, proficiências, tabelas de NEX e Patentes, conjuração de rituais por círculo, transição de Mundano e Sobrevivente), Origem e Trilha (poderes com efeitos na conta e escolha de perícia). Entram na criação, na progressão e na Ramificação.",
          "Ordem Paranormal RPG II: Perfil e Ocupação Homebrew na criação.",
          "Tormenta20: Raça (atributos, tamanho, habilidades com efeitos, escolha de perícia, de magia ou de poder geral, e variantes), Origem, Divindade, Classe (PV e PM, perícias, magias, habilidades por nível e poderes, também em multiclasse), Magia (lançada pelo motor, com PM, dano e cura) e Poder (geral ou da Tormenta). Habilidades e poderes podem ser ativados: o botão Usar cobra os PM e cria o efeito ativo.",
          "Vampiro: Clã, Predador, Disciplina (até dez poderes que o motor cobra, rola e marca), Poder de Disciplina avulso, Vantagem e Defeito, e Ficha de Conhecimento (1 a 5 níveis). Aparecem na criação e nas compras com XP.",
          "Oblívio: Papel (Estresse, Conhecimentos, Habilidade Principal e Únicas), Motivação, Mazela, Fardo e Habilidade (com ação e limite de uso que o botão Usar confere).",
          "Malditos Goblins: Ocupação (técnicas de 1 vez por dia), Descritor, Magia (conjurada como as do livro, pelos hits), Técnica, PokéPraga e Receita.",
          "BRUTAL: Arquétipo e Estilo para as Sobreviventes; Assassino, Ameaça e Apavoro para a Diretora, com o Intento Único e o Apavoro como botões da mesa (PH e recarga contados); Vantagem com efeito que o motor aplica.",
          "Toda ficha guarda a própria cópia do que usa: mudar a biblioteca não muda um personagem em jogo, e o Mestre não precisa da sua biblioteca. O painel “Homebrew desta ficha”, em todos os sistemas, lista as cópias e oferece atualizar para uma versão nova, com confirmação.",
          "Pacotes: ao montar, a ficha avisa quando uma criação usa outra que não está no pacote e oferece incluir; ao importar, “Selecionar também” traz a dependência, e o servidor remapeia as chaves para as cópias.",
        ],
        "Corrigido": [
          "Exportar um registro na página Homebrew não funcionava.",
          "A Classe e a Origem de Tormenta20 abriam o editor e as regras das de Ordem (ao criar, editar ou importar de arquivo).",
          "Tormenta20: o poder geral escolhido numa habilidade de raça (Propósito de Criação do golem, Memória Póstuma do osteon) ficava gravado, mas não entrava na conta da ficha.",
          "Ordem Paranormal: num ritual de vários elementos, a lista agora pode ser editada; numa Classe Homebrew com as trilhas de uma classe do livro, a trilha sumia ao reabrir; a confirmação de uma escolha da Progressão não trazia de volta as cópias Homebrew que pôs na ficha.",
          "Vampiro: comprar com XP ou adicionar à mão algo Homebrew não gravava a cópia na ficha.",
        ],
        "Técnico": ["Novos js/homebrew-adaptadores.js (adaptadores por sistema e o motor das ações Universais), js/homebrew-recursos.js (recursos nativos), js/homebrew-versoes.js (painel de versões), os módulos homebrew-* de cada sistema e os editores em js/paginas/. Chaves versionadas hbXX-<id>-<hash> nos mesmos mapas dos motores; cópias em <sistema>.homebrew, garantidas depois de cada operação. Servidor: tipos estruturais por sistema em salvar_homebrew, dependências e remapeamento de chaves nos pacotes, motores regenerados. Inventário de cobertura em docs/HOMEBREW-COBERTURA.md (gerado pela matriz de regressão, testes/executar-homebrew-matriz.js); histórico em docs/HOMEBREW-SISTEMAS.md. Novas suítes testes/executar-homebrew-*.js."],
      },
    },
    {
      versao: "9.6.0",
      codinome: "BROCHURA",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "Pacotes, no Homebrew: reúna criaturas, armas, armaduras, itens, mochilas, rituais e habilidades de um sistema (ou Universal) num livrinho com nome, descrição e capa 2:3. Ele nasce privado, e cada entrada é uma cópia de agora: mudar o original não muda o pacote, a menos que você escolha Atualizar pela criação original.",
          "Compartilhar por código (gerar, copiar, gerar outro, revogar) ou publicar na galeria de Pacotes públicos. O endereço sozinho não abre um pacote privado.",
          "Abrir com código: prévia com capa e conteúdo por tipo, consulta, e importar tudo ou só o que quiser. As cópias ficam privadas e editáveis em Minhas criações, com a procedência. Repetir o envio não duplica, e revogar ou excluir o pacote não apaga o que já foi copiado.",
          "Uma criatura só entra em pacote do sistema dela, sem conversão; rituais, em Ordem Paranormal e Universal. O motivo aparece na seleção.",
        ],
        "Técnico": ["Novo backend/HomebrewPacotes.gs (oito rotas) e cinco abas PACOTES_HOMEBREW_* (rode setupRama). Código guardado só como hash com o pepper, conferido a cada leitura e importação; rev e opId no salvar e no importar; estado 'montando' durante a gravação. Destino \"pacote\" no RAMAEditorImagem (2:3, 320 × 480, estático). Novos js/pacotes-homebrew.js e js/paginas/homebrew-pacotes.js, testes/pacotes-backend.js e testes/executar-pacotes.js."],
      },
    },
    {
      versao: "9.5.0",
      codinome: "FORQUILHA",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "Ramificação, na ficha de Ordem Paranormal: Planejar evolução, na aba Progressão, abre um espaço de simulação com planos (até 8 por ficha), o alvo (NEX, nível e exposição, patente ou estágio) e as escolhas de cada marco, pelas mesmas janelas da Progressão. Nada disso muda a ficha.",
          "Resumo antes → depois (PV, PE, SAN ou PD, limite por turno, Defesa, atributos, perícias, poderes e rituais, com o marco de origem) e comparação Ficha atual × plano ou Plano A × Plano B. Escolhas que deixaram de fechar ficam em Revisar, com o motivo.",
          "Aplicação automática: com um plano ativo, cada avanço real da progressão aplica as escolhas daquele marco, em ordem e conferidas de novo. O que não fecha fica pendente, sem substituto, e nada é concedido duas vezes. Se o Mestre subir o NEX, o plano age na próxima vez que a dona ou o dono abrir a ficha.",
          "Os planos são só do dono da ficha, conferido no servidor, e acompanham a conta em qualquer aparelho. Salvar um plano não grava a ficha.",
        ],
        "Corrigido": ["O servidor lista os sistemas na mesma ordem do site (Ordem II ao lado de Ordem I)."],
        "Técnico": ["Novo js/ordem/ramificacao.js (núcleo puro, sobre RAMAOrdemProgressao/RAMAOrdemRegras) e js/ordem/telas/ficha-ramificacao.js. ordem.ramificacao (ativação e recibos) e escolhas[].procedencia na ficha. Aba PLANOS_EVOLUCAO com rev/opId e as rotas ler/salvar_planos_evolucao (Ordem.gs). Novos testes/executar-ramificacao.js e testes/ramificacao-backend.js."],
      },
    },
    {
      versao: "9.4.1",
      codinome: "VIZINHO",
      data: "14/11/2026",
      mudancas: {
        "Corrigido": ["Na escolha de sistema, Ordem Paranormal RPG II aparece logo ao lado de Ordem Paranormal."],
      },
    },
    {
      versao: "9.4.0",
      codinome: "UNÍSSONO",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem II com um único conjunto de regras (Regras unificadas do R.A.M.A., não oficial): Contos da Vigília quando revisa uma mecânica geral, nomenclatura contemporânea e o que só o Alpha tem (Máquinas, Tecnologia, ferramentas da Ordo Realitas, sobrecarga, hacking). Alpha e Beta viram fonte; Contemporâneo e Contos da Vigília são ambientações que só mudam sugestões.",
          "Uma lista de 22 perícias, com aliases: Bruxaria é Ocultismo, Inspecionar é Pesquisar, Ofício e Metalurgia são a mesma. Um catálogo de ocupações com sugestões por ambientação.",
          "Habilidades de perfil com o efeito mais recente para todos: Ímpeto (barra de 5), Avaliação (o efeito da Análise) e Prontidão (2 PD para rolar de novo). O texto original fica na procedência da ficha.",
          "Investigação num fluxo só: Investigar, depois Observar ou Examinar; Interagir sem passiva. O crítico examinando avisa o Mestre, sem inventar descoberta. Compartilhar usa Pesquisar, DT 10.",
          "Fichas e campanhas antigas migram sozinhas e de forma repetível: nada é rolado, cobrado ou apagado, e um aviso aparece uma vez. Ganhos de evolução de Inspecionar e Pesquisar ficam no caminho certo, sem somar.",
        ],
        "Corrigido": [
          "Sobrecarga e maldição do Ídolo não aplicam duas vezes (nem pulam) ao alternar entre rodadas de exploração e de combate.",
          "Uma aba antiga não consegue mais trocar a regra de uma ficha ou campanha de Ordem II.",
        ],
        "Técnico": ["Motor sem ramos por playtest (perfilRegras/perfil viraram legado em migracao.de). Os mesmos normalizar fazem a migração no navegador e no Ordem2.gs; salvar_personagem passa as fichas de Ordem II por eles. Novo testes/executar-ordem2-unificada.js; as suítes antigas tiveram os esperados das regras que mudaram atualizados."],
      },
    },
    {
      versao: "9.3.0",
      codinome: "DEGRAU",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "Criação de Ordem II em etapas: primeiro \"Como você quer criar?\" (guiada, ficha pronta ou livre), depois uma escolha por vez, com \"Passo X de Y\", Voltar e Continuar e uma revisão com \"Editar\" em cada seção. Cada modo guarda o próprio rascunho enquanto a janela está aberta.",
          "Na guiada: atributos com − e +, perícias agrupadas pelo atributo com busca e \"Ver só as melhoradas\", o contador de passos sempre à vista e o motivo de não poder subir. Trocar entre Alpha e Beta diz o que muda e pede confirmação. Se a campanha usa outra versão, aparece o aviso, com as duas correções.",
          "Na ficha pronta: filtro Alpha/Beta, a prévia só do personagem escolhido (detalhes abertos quando você quiser) e o nome editável antes de copiar.",
          "Progressão de Ordem II do nível 1 ao 10 numa aba Evolução: o nível atual e o próximo, o que falta fazer, a escolha da melhoria com prévia (\"Mente d8 → d10\", \"PV máx. 16 → 18; PV atuais continuam 9\"), a trilha nível a nível e o histórico com desfazer. Ao lado do NÍVEL, \"Ver progressão\" ou a ação pendente.",
          "Na campanha, o Mestre libera o marco na mesa, aprova ou recusa a habilidade proposta e pode cancelar o marco. A recusa volta para a escolha, sem perder o marco. Na ficha sem campanha, o dono ativa \"por marcos\" (recomendado) e sobe de nível ali mesmo.",
        ],
        "Corrigido": [
          "O nível de Ordem II não muda mais pela Identidade, contornando os registros: só pela aba Evolução.",
          "Uma gravação comum da ficha, de uma aba antiga ou adulterada, não altera mais o nível nem a evolução de um personagem numa campanha de Ordem II.",
          "Criar uma ficha de Ordem II com a conexão instável não gera mais duas fichas: tentar de novo repete o mesmo envio.",
        ],
        "Técnico": ["Novo js/ordem2/telas/o2-evolucao.js (a evolução saiu de o2-paranormal.js); o2-criar.js reescrito como assistente. O servidor confere o modo, o id do marco e o nível (subirNivel não aceita mais o atalho local do navegador) e preserva nível e evolução na gravação comum (Codigo.gs + Ordem2.gs). Novo testes/executar-ordem2-etapa4.js."],
      },
    },
    {
      versao: "9.2.0",
      codinome: "SIGILO",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "A ficha de Ordem II reorganizada no estilo da ficha do livro: nome grande, a etiqueta do perfil, a ocupação ou vocação e a caixa de NÍVEL no topo; PV e PD em quadradinhos; a aba Ficha com ATRIBUTOS e PERÍCIAS (\"NOME [d] + [d] ATRIBUTO\", a linha inteira rola) à esquerda, o retrato no centro e as HABILIDADES à direita, com o título em etiqueta e os números em destaque. No celular, uma coluna.",
          "Evolução de Ordem II (Experimental — regra do R.A.M.A.): nível de 1 a 10, patamar à parte e NEX só como anotação. No modo livre, o Mestre define o nível. No modo por marcos, o Mestre confirma um nível e quem joga escolhe uma melhoria (+1 passo num atributo ou perícia até d12, +2 PV, +2 PD ou uma habilidade que o Mestre aprova), sempre com antes e depois.",
          "As melhorias ficam registradas à parte dos valores impressos, com a procedência; desfazer tira só aquela operação (dependências primeiro) e nunca devolve dano antigo. Atualizar uma ficha pronta só com prévia e confirmação, e os registros são preservados.",
          "Módulo paranormal experimental de Ordem II, desligado por padrão: a biblioteca do Mestre de rituais, poderes e objetos (experimental, procedimento de missão ou consulta), ensinar aos personagens e conjurar com prévia de ação, custo, DT, alvo e pré-requisitos. Rituais imediatos e elaborados (etapas, componentes, ordem), efeitos separados para sucesso, crítico, falha e falha crítica, e forçar a conjuração como opção.",
          "Sem campanha, a própria ficha liga o módulo, cria rituais e muda o modo de evolução.",
        ],
        "Corrigido": [
          "Habilidades de Ordem II ganhas por evolução somem só quando o registro dela é desfeito; as impressas nunca são tocadas.",
        ],
        "Técnico": ["Novos js/ordem2/evolucao.js, js/ordem2/paranormal.js e js/ordem2/telas/o2-paranormal.js; os dois motores entram no Ordem2.gs (8 arquivos). Custos cobrados uma vez na confirmação, com o mesmo opId sem cobrar de novo; o resumo da mesa leva a evolução e os rituais; nenhuma aba nova."],
      },
    },
    {
      versao: "9.1.0",
      codinome: "LAMPARINA",
      data: "14/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem II: as missões dos playtests jogáveis pela mesa — o Ato I e o Ato II da Maldição do Ídolo de Pedra (Alpha) e as duas missões do Beta (o Aughisk e Ellén Trechend). O Mestre carrega a cena, anuncia os pontos e decide as revelações; o site cuida de contadores, testes e efeitos.",
          "Quadro de investigação: pontos ocultos ou anunciados, pistas com pré-requisito, personagem exclusivo, número de jogadores e anexo; o que cada personagem e o grupo já sabem (a mesma pista não rende duas vezes); revelação manual; em Recapitular, Compartilhar e Interagir, o Mestre escolhe a pista nova entre as que a pessoa ainda não tem.",
          "Desafios de acesso com as regras próprias: destrancar (senha secreta, tentativas pelo Crime e limite da fechadura), senha de teclado com bloqueio, arrombar, alcançar seguro ou arriscado, sustentar, equilíbrio com dados de reserva, escalar, travessias por áreas, hack técnico (problema com tempo) e social (perguntas e chances), enigmas e o encaixe de runas.",
          "As ferramentas da Ordo Realitas (Ato II): quem leva cada uma, empréstimo e cargas, a leitura de cada ponto, o laser por ambiente, o rádio que tira os conjuntos falsos, o laboratório (a sequência de 4 a 6 dados) e o compêndio, consultado por quem o carrega e por quem ele permitir, com as evidências comparáveis.",
          "Sobrecarga mental e a maldição do Ídolo por rodada (o porão com o preset exato), aplicadas uma vez por rodada, com suspensão e isenção.",
          "Encontros: troca entre três e quatro fases sem perder ação, ondas de afogados e de crias, o roteiro do aughisk, tributo, bloqueio da entrada da gruta, afogar e escapar, efeitos em grupo, perseguições (a enxurrada e as três cabeças) e o esconderijo da mata.",
          "Ameaças nativas de Ordem II no Catálogo, no Homebrew e na mesa: Afogado, Aughisk, Crias da Floresta, Ellén Trechend (efeitos) e o inventário do Alpha, sem preencher o que o texto não imprime. Cada ocorrência tem PV e ações próprios.",
        ],
        "Corrigido": [
          "Destrancar em Ordem II respondia alto e baixo ao contrário do exemplo do livro (senha 3-5-2, tentativa 4-5-1 → baixo, exato, alto).",
          "Trocar o perfil de regras da campanha sem escolher a ambientação agora usa a ambientação do perfil.",
        ],
        "Técnico": ["Novos js/ordem2/ameacas.js, js/ordem2/procedimentos.js e js/ordem2/telas/o2-procedimentos.js, copiados no Ordem2.gs (testes/gerar-ordem2-gs.js). O conteúdo do Mestre (pontos, pistas, senhas, soluções, roteiros e o compêndio) mora em backend/Ordem2Pacotes.local.gs, fora do git e do site, e é hidratado no servidor a cada leitura; a planilha guarda só o estado dinâmico. Handouts, mapas, tokens e músicas ficam como referência (sha256, sem duplicar), ligados a um documento da campanha que só aparece para quem recebeu a pista. Servidor: troque Ordem2.gs e Codigo.gs, crie o arquivo Ordem2Pacotes com backend/Ordem2Pacotes.local.gs e crie uma versão nova da implantação; setupRama() não é necessário. Site: js/ordem2/ (e telas/), css/ordem2.css, css/modern20/ordem2.css, js/criaturas.js, js/fichas-nativas.js, js/paginas/homebrew.js, homebrew-criatura-sistemas.js e catalogo.js, js/versao.js e as páginas personagens/, ficha/, campanha/, catalogo/ e homebrew/. Testes: testes/executar-ordem2-missoes.js (pacote sintético em testes/fixtures/) e a sessão nova em testes/ordem2-backend.js. Fontes, fatos, inferências, propostas e divergências com o teste que fixa em docs/ORDEM2.md."],
      },
    },
    {
      versao: "9.0.0",
      codinome: "BRUMA",
      data: "13/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal RPG II — Experimental, como sistema próprio (à parte de Ordem Paranormal: nenhuma ficha, campanha, suplemento ou importador da primeira edição muda). Baseado nos playtests Alpha (pp. 14–26) e Beta (pp. 2 e 6–25) e nas fichas dos extras, com a fonte de cada regra.",
          "Criação em três caminhos: Ficha pronta (Alan, os cinco do Ato II e os oito do Beta, com a prévia completa — perícias, habilidades, equipamento, relações, idade e as diferenças impressas — antes de copiar), Criação livre e Criação guiada (experimental: d6 nos atributos com 2 passos, perícias d4 com 8 passos e 16 PV/12 PD de referência de mesa, editáveis).",
          "A ficha na ordem das de Rhiona e Alan: retrato, perfil, ocupação/vocação, nível e a variante no topo; Físico, Mente, Emoção, PV, PD, armadura e pavor sempre à mão (no celular, presos no rodapé); uma linha por perícia com dado, atributo-base e o botão de teste; seções de Habilidades, Investigação, Combate, Relações, Inventário e Anotações.",
          "O teste completo: atributo + perícia contra DT 7, até quatro dados com três somados (a soma sugere os três maiores e dá para escolher), RA e RB, crítico e falha crítica, pavor separado anulando os menores, passos com a fonte escrita, e as escolhas pós-rolagem antes de valer — Análise ±1, Prontidão, Olhar Infalível, Mentoria.",
          "As habilidades das fichas automatizadas (Ímpeto nas três versões, Análise, Avaliação, Prontidão Alpha e Beta, Foco Mental, Curandeiro, Plano Estratégico, Arsenal de Herborista, o lobo de Rowan, Guardiã, Instinto de Sobrevivência e as demais); relações com graus, uma invocação por missão e motivação entre fichas.",
          "A mesa de Ordem II na campanha: missão e cena, testes pedidos, investigação por pontos de interesse com pistas por perícia e notas privadas (Investigar, Observar, Examinar, Interagir, Recapitular e Compartilhar), combate em três fases configuráveis com ações simultâneas e ataque mútuo, o conflito simplificado do Alpha, dano físico e emocional, armadura, lesões, traumas, moribundo e morte lenta, pavor e correções do Mestre no histórico. Tudo rolado no servidor.",
          "Ordem II no Catálogo (perícias, perfis e ocupações, habilidades, fichas prontas, regras e tabelas, divergências) e a capa nova no seletor, na campanha e no Catálogo, inteira, sem corte.",
        ],
        "Corrigido": [
          "O changelog da v8.3.0 usava uma categoria que não existe (\"Novo\"); agora é \"Adicionado\".",
        ],
        "Técnico": ["Novo backend/Ordem2.gs (sistemaOrdem2, ler_ordem2 e ordem2_operar com opId na mesa e em cada ficha que muda, rev nas configurações, rolagens no servidor), copiado de js/ordem2/ por testes/gerar-ordem2-gs.js, e a aba CAMPANHA_ORDEM2: crie o arquivo Ordem2, troque Sistemas.gs, Dados.gs e Campanhas.gs, rode setupRama() e crie uma versão nova da implantação. Schema 35, sem conversão. Site: js/ordem2/ e js/ordem2/telas/, css/ordem2.css e css/modern20/ordem2.css, assets/sistemas/ordem2-capa (PNG original e WebP sem perda), js/sistemas.js, js/api.js, js/ficha.js, js/validacao.js, js/importar.js, js/campanha-painel.js, js/capa-sistema.js, css/componentes.css, js/paginas/personagens.js, campanha.js e catalogo.js, e as páginas personagens/, ficha/, campanha/ e catalogo/. Fontes, fatos, inferências, propostas e divergências com o teste que fixa em docs/ORDEM2.md. Testes: testes/executar-ordem2.js, testes/ordem2-backend.js e Ordem II em testes/casos.js."],
      },
    },
    {
      versao: "8.3.0",
      codinome: "MARGEM",
      data: "13/11/2026",
      mudancas: {
        "Adicionado": [
          "Pastas laterais em Personagens, no computador. Ao lado de “+ Adicionar personagem”, a Exibição escolhe entre Abas e Pastas laterais. Nas Pastas laterais, Meus personagens vira duas colunas: à esquerda, Todos, Sem pasta e as suas pastas em linhas compactas, com a contagem à direita e “+ Nova pasta” no fim; à direita, o nome da pasta, quantos personagens ela tem, o menu da pasta (Renomear, Excluir pasta), a busca, o filtro de sistema, “Agrupar por sistema” e os cartões de sempre. Trocar de pasta atualiza a lista ali mesmo, sem janela por cima.",
          "A lateral fica presa na tela enquanto você percorre as fichas, e a lista de pastas rola sozinha quando é longa. Todos e Sem pasta ficam sempre no alto. Nomes longos aparecem cortados, com o nome inteiro ao passar o mouse.",
          "Mover pela lateral: arraste a ficha pela alça (⠿) até uma pasta. As pastas que podem receber se destacam, e a linha inteira aceita a soltura. Soltar em “Sem pasta” retira a ficha da pasta; “Todos” é só consulta e diz isso durante o arraste. “Mover para pasta…”, no menu da ficha, continua como caminho pelo teclado. As pastas também andam pelas setas, Home e End.",
        ],
        "Melhorado": [
          "A escolha do computador fica guardada só neste navegador e começa em Abas. Ela não mexe na preferência do celular: até 760px continuam valendo Abas ou Ícones, como a conta já guardava. Atravessar esse limite, girando ou redimensionando a tela, mantém a pasta, a busca, o filtro e o agrupamento.",
        ],
        "Visual": [
          "A pasta aberta tem fundo discreto, a barra na borda, “▸” e negrito, sem depender só da cor. Na troca, a barra desliza e a lista entra com um fade curto, nas curvas e cores do RAMA. A página não pula: no fundo de uma lista longa, a pasta nova começa à vista, logo abaixo do cabeçalho. Com o movimento reduzido do sistema, nada anima. Legacy e Modern20.",
        ],
        "Técnico": ["Só o site: js/paginas/personagens.js (modo `lateral`, a mesma `O.montar`, `filtros` e `resultado` das abas; escolha do desktop em localStorage `rama.personagens.exibicaoDesktop`), css/personagens.css e css/modern20/personagens.css (novas), personagens/index.html, js/arrastar.js (`data-arrastar-pasta-inteira`: a linha inteira é destino) e js/ui.js (símbolos `lateral` e `semPasta`). Testes em testes/executar-tema.js. Nada de .gs."],
      },
    },
    {
      versao: "8.2.1",
      codinome: "RECORTE",
      data: "13/11/2026",
      mudancas: {
        "Melhorado": [
          "Em Personagens, a escolha de Exibição (Abas ou Ícones) agora só aparece no celular. No computador a página mostra sempre as abas de pastas, mesmo que a conta tenha Ícones salvo — a escolha continua guardada e volta a valer ao abrir no celular. Girar ou redimensionar a tela troca sozinho, sem perder pasta, busca nem filtro.",
        ],
        "Técnico": ["Só o site: js/paginas/personagens.js (exibicaoEfetiva: Ícones só com a tela até 760px, o mesmo corte do resto do site; a preferência `exibicaoPastas` não muda). Nada de .gs."],
      },
    },
    {
      versao: "8.2.0",
      codinome: "VESTÍBULO",
      data: "13/11/2026",
      mudancas: {
        "Melhorado": [
          "O Perfil foi refeito. Abre com um cabeçalho compacto (avatar, nome e @usuário; a data da conta e o código do agente ficam em “Detalhes da conta”) e mostra uma seção por vez: Conta, Aparência, Temas de dados e Importações. No computador, a navegação fica ao lado; no celular, em botões compactos acima do conteúdo. Abre em Conta (ou na seção do endereço) e continua na mesma seção ao salvar ou fechar um editor.",
          "Conta: Trocar avatar (com o editor de recorte) e Editar nome à vista. O campo de nome só abre ao editar, com Salvar e Cancelar (Enter e Esc também). Se a gravação falhar, o que foi digitado fica e dá para tentar de novo. Remover avatar virou ação secundária, com confirmação. Testar conexão, servidor e Encerrar sessão ficam num bloco à parte; o resultado do teste aparece no próprio bloco.",
          "Aparência: Personalizar aparência abre o editor de sempre (tema, Legacy/Modern20, efeito de tela antiga), e a seção mostra o tema e o estilo em uso. Tamanho da interface e Densidade ficam em “Neste aparelho”, com a opção atual marcada (✓) e escrita.",
          "Temas de dados: a coleção e Resgatar código em destaque, cada tema com miniatura e nome; a descrição e a prévia da rolagem abrem no próprio tema. Há aviso de carregamento, de coleção vazia e de falha, com Tentar novamente. Depois de um resgate, o tema novo pisca a borda uma vez quando a janela fecha.",
          "Importações: Importar ficha do RAMA e Importar item para o Homebrew (recebem arquivo .json) e Importar ficha do CRIS (usa o link público, com a revisão por seção), cada um com uma linha de orientação.",
        ],
        "Visual": [
          "Movimento curto, com as curvas do RAMA: o indicador acompanha a seção escolhida, o conteúdo entra com um fade de poucos pixels, e só o bloco que muda anima ao editar o nome ou abrir um tema. Nada bloqueia os controles nem faz a página pular, e tudo some com o movimento reduzido do sistema. A seção ativa é marcada pelo indicador e pelo “▸”, não só pela cor, e a navegação funciona pelas setas, Home e End.",
        ],
        "Técnico": ["Só o site: js/paginas/perfil.js (reescrito; salvar ou mudar uma preferência atualiza só o trecho afetado), css/perfil.css e css/modern20/perfil.css (novas) e perfil/index.html. Testes: o Perfil em testes/executar-tema.js; testes/servidor-local.js ganhou /__codigo para cadastrar um código de resgate sintético. Nada de .gs."],
      },
    },
    {
      versao: "8.1.1",
      codinome: "RETOQUE",
      data: "12/11/2026",
      mudancas: {
        "Melhorado": [
          "Os bônus que vieram da importação do CRIS agora são editáveis. Em Regras → Ajustes da mesa, cada ajuste ganhou “Editar” (valor e motivo; zero remove). Os importados levam a etiqueta “do CRIS”, e os de perícia aparecem pelo nome (“Perícia: Luta”) em vez da chave interna.",
          "No editor do item (modo edição), as diferenças que a importação gravou no item — bônus no teste de ataque, dano, dados de dano, margem, multiplicador, Defesa, espaços e categoria — aparecem em “Ajustes da importação (CRIS)” para corrigir ou zerar.",
        ],
        "Técnico": ["Só o site: js/ordem/telas/ficha-ordem.js (abrirAjuste edita um ajuste existente; o editor do item lê e grava `ordem.ajustesImportados`). O bônus extra de Defesa, Esquiva e Bloqueio já era editável na composição. Nada de .gs nem de schema."],
      },
    },
    {
      versao: "8.1.0",
      codinome: "ESTANDARTE",
      data: "12/11/2026",
      mudancas: {
        "Melhorado": [
          "A ficha de Tormenta20 foi reorganizada pela ficha oficial. No topo: raça, origem, classe e divindade como num formulário, a barra de XP, os seis atributos (clique para rolar), Pontos de Vida e de Mana com o atual em destaque, a Defesa num escudo e deslocamento, penalidade, carga, tamanho e CD de magia num quadro só.",
          "As ações principais (Teste, Atacar, Lançar magia, Manobra) ficam à esquerda; a rotina do turno (início do turno, fim de cena, descanso, condição) fica à direita, mais discreta.",
          "De onde vem cada número abre num balão pelo “i”, sem empurrar a tela.",
          "As abas viraram Combate, Perícias, Habilidades, Magias, Equipamento, Parceiros, Progressão e Anotações.",
          "Combate: a tabela de ataques como a da ficha (teste, dano, crítico, tipo, alcance), em que o teste é o botão de atacar, e as resistências e condições lado a lado.",
          "Perícias: a coluna da ficha oficial (total, ½ nível, atributo, treino, outros), em duas colunas. ● marca as treinadas; o total rola na hora e o nome abre o teste com CD e usos.",
          "Habilidades: raça e origem, classe e poderes, sem as entradas técnicas que se repetiam. O caminho, a linhagem ou a escolha feita aparece no nome.",
          "Magias: atributo-chave, CD e limite em cima, e cartas por círculo com custo, execução, alcance, duração e a descrição sob demanda.",
          "Equipamento: tibares, carga e itens vestidos em destaque. Cada item tem um seletor de onde está e um menu ⋯ com usar, editar, vender e remover.",
          "A criação ficou mais direta: passos clicáveis com ✓, a compra de atributos em quadros com os pontos restantes em destaque, raças, origens, classes e divindades em cartas com os detalhes da escolhida embaixo, as magias iniciais com a descrição, e um resumo ao lado que mostra atributos, PV, PM e Defesa enquanto você escolhe.",
        ],
        "Visual": [
          "O jeito de Tormenta, com as cores do tema: quadros com a faixa de pincel vermelha sob o título e cantos marcados, atributos com a sigla sobre o traço vermelho, a Defesa em escudo, dourado nas perícias treinadas. No celular, as ações ficam fixas na base, PV e PM lado a lado e o resumo da criação numa linha.",
        ],
        "Técnico": ["Só o site: js/tormenta20/telas/ficha-t20.js, t20-criar.js e t20-comum.js (rolavel e secao), js/sistemas.js (nomes das abas), css/tormenta20.css e css/modern20/tormenta20.css. Nada de .gs nem de schema."],
      },
    },
    {
      versao: "8.0.1",
      codinome: "FRONTISPÍCIO",
      data: "12/11/2026",
      mudancas: {
        "Visual": [
          "Tormenta20 ganhou a capa do Livro Básico (Jogo do Ano) no lugar da lombada provisória: na escolha do sistema da ficha e da campanha, na estante do Catálogo e no topo da ficha.",
        ],
        "Técnico": ["Só o site: assets/sistemas/tormenta20-capa.webp (320 px) e tormenta20-capa-pequena.webp (160 px), tiradas da capa do PDF, e js/sistemas.js (capa e capaAlt). Nada de .gs."],
      },
    },
    {
      versao: "8.0.0",
      codinome: "BIFURCAÇÃO",
      data: "12/11/2026",
      mudancas: {
        "Adicionado": [
          "Tormenta20 — Jogo do Ano como sistema jogável, só com o Livro Básico. Crie o personagem num passo a passo de 8 etapas: atributos por compra de 10 pontos (Tabela 1-1) ou seis rolagens de 4d6 descartando o menor, raça (as 17, com variantes e escolhas), origem (as 35 ou uma própria), classe (as 14), divindade, magias e o equipamento inicial do livro — arma simples, marcial se proficiente, armadura ou brunea, escudo leve e T$ 4d6.",
          "A ficha na hierarquia da ficha oficial: identidade, atributos, PV e PM com barras, Defesa, deslocamento, penalidade de armadura e carga em espaços à mão; ataques, perícias, poderes, magias, inventário, parceiros, progressão e anotações nas abas. Todo número abre as parcelas: base, raça, nível, item, magia, condição. No celular, as ações de jogo ficam fixas na base da tela.",
          "Níveis 1 a 20 com XP, patamares e multiclasse (a segunda classe não repete PV iniciais, perícias nem proficiências), requisitos de poder conferidos no nível que vai ser alcançado, e mudanças de atributo que recalculam PV e PM sem perder o dano sofrido.",
          "As 198 magias do 1º ao 5º círculo com aprimoramentos: antes de confirmar, a prévia mostra custo, execução, alcance, área ou alvo, resistência, dano e efeito; truques, \u201cmuda\u201d que não acumula, limite de PM por fonte, CD pelo atributo-chave certo, testes em armadura e em condições ruins, uma sustentada por vez com 1 PM no início do turno, e os poderes Magia Acelerada, Ampliada e Discreta como aprimoramentos de qualquer magia.",
          "Combate pelas regras do livro: ataque contra a Defesa antes do crítico, crítico que multiplica só os dados da arma, manobras (agarrar, derrubar, desarmar, empurrar, quebrar) com teste oposto, situações de combate, RD, imunidades, vulnerabilidades, PV temporários, não letal, sangramento com Constituição CD 15, estabilização e morte; munição gasta a cada disparo; as 35 condições com sobreposição e expiração.",
          "Engenhocas do Inventor (fabricar e ativar com a CD do livro, +5 por ativação no dia, aprimoramentos até a Inteligência, penalidade de armadura e enguiçar), parceiros com graus e a variante de parceiros vulneráveis, descanso, compra, venda e fabricação por Ofício — agora com a especialização separada de cada Ofício.",
          "A Mesa do Mestre em toda campanha de Tormenta20: iniciativa e surpresa, as 80 ameaças do livro (ND fracionário incluso) como ocorrências independentes, com PV, condições e recargas próprias; ataques, magias e manobras entre jogadores e ameaças rolados e aplicados no servidor; encontros com ND, desafios e XP, tesouro pela Tabela 8-1 com prévia editável, distribuição de XP, tibares e itens às fichas, perigos complexos rodada a rodada, ferramentas do capítulo 6 e notas só do Mestre. Os jogadores veem o estado aparente das ameaças, não os PV.",
          "Tormenta20 no Catálogo: raças, classes, origens, divindades, perícias e usos, poderes (gerais e de classe, com requisitos), magias com filtros por tipo, círculo e escola, equipamento, itens mágicos, ameaças com a ficha completa e \u201cCopiar para o Homebrew\u201d, perigos, condições, manobras, parceiros e a tabela de NPC. No Homebrew, a ameaça de Tormenta20 tem formulário próprio.",
        ],
        "Técnico": ["Novos backend/Tormenta20.gs (sistemaTormenta20, ler_tormenta20, salvar_tormenta20 e tormenta20_operar com opId e rev, rolagens no servidor) e backend/Tormenta20Dados.gs (os catálogos), copiados de js/tormenta20/ por testes/gerar-tormenta20-gs.js, e a aba CAMPANHA_TORMENTA20: crie os dois arquivos, troque Sistemas.gs, Dados.gs, Campanhas.gs e Codigo.gs, rode setupRama() e crie uma versão nova da implantação. Schema 34, sem conversão; exportar e importar levam as referências do catálogo do bloco como idT20. Site: js/tormenta20/, css/tormenta20.css, css/modern20/tormenta20.css e as páginas personagens/, ficha/, campanha/, catalogo/ e homebrew/. Cobertura por capítulo e lacunas com página em docs/TORMENTA20.md. Testes: testes/executar-tormenta20.js (aceitação do motor), testes/tormenta20-backend.js e Tormenta20 em testes/executar-catalogo.js."],
      },
    },
    {
      versao: "7.2.1",
      codinome: "GAZUA",
      data: "11/11/2026",
      mudancas: {
        "Corrigido": [
          "Importar do CRIS: escolher um item do catálogo que pede uma opção (o Kit de perícia pede a perícia) deixava a entrada em “Precisa de destino” de novo. Agora o seletor pede a opção junto — já sugerida pelo nome, como Kit de Crime → Crime — e a entrada fica conferida.",
        ],
        "Técnico": ["Só o site: js/importar-cris.js aceita `escolha` no destino do catálogo e lê a opção pelo nome do CRIS (escolhaPeloNome); js/importar-cris-tela.js mostra o campo da opção. 259 verificações em testes/executar-cris.js."],
      },
    },
    {
      versao: "7.2.0",
      codinome: "ADUANA",
      data: "11/11/2026",
      mudancas: {
        "Adicionado": [
          "Importar do CRIS virou um assistente em etapas (Carregar ficha → Revisar por seção → Conferir e criar), ainda pelo Perfil. Depois de ler o link, ele mostra o nome da personagem e quantas sugestões estão prontas e quantas entradas precisam de destino.",
          "Revisão por seção, como na ficha de Ordem: identidade e progressão, atributos, perícias, recursos e defesas, inventário e ataques, poderes e habilidades, rituais e anotações. Cada entrada mostra o que veio do CRIS → como fica no R.A.M.A. (lado a lado no computador, empilhado no celular), com Confirmar e Alterar; descrições, cálculos e diferenças ficam em Detalhes. Nada começa conferido — nem o que foi reconhecido sozinho. “Confirmar as sugestões desta seção” mostra antes a lista com os destinos e não resolve o que está sem destino ou em conflito.",
          "“O que é isso na sua ficha?”: um seletor com busca no Catálogo e no Homebrew (suas criações e os públicos), com os mais prováveis primeiro. Dá para usar um item, ritual ou poder como base mantendo o nome do CRIS (a Lâmina da Véspera sobre a Espada), editar nome e descrição da cópia, aplicar uma entrada como modificação ou maldição de outro item, criar um personalizado a partir dos dados do CRIS (com os campos do tipo) e escolher se ele também vai para o Homebrew, guardar em Anotações ou não importar.",
          "O vínculo de cada ataque com a arma fica à vista e pode ser corrigido: o ataque acompanha a arma escolhida mesmo com outro nome, ou vira uma arma própria, vai para Anotações ou fica de fora.",
          "Toda escolha refaz a prévia. Se ela mudar algo já conferido, o assistente diz exatamente o que voltou para a revisão, com o antes e o depois; o resto continua conferido. “Ir para a próxima pendência” leva à primeira entrada que falta.",
          "Conferir e criar mostra o resumo da ficha e as diferenças que afetam o jogo; a comparação completa fica em Ver detalhes. Criar ficha e Baixar JSON do RAMA só liberam quando todas as entradas foram conferidas ou receberam destino; depois de criar, Abrir ficha.",
        ],
        "Alterado": [
          "Nome idêntico com tipo, círculo ou elemento incompatível (uma arma com nome de proteção, um ritual do catálogo com outro círculo) agora pede decisão em vez de valer o catálogo calado. Nome com mais de uma correspondência e item, ritual ou poder sem correspondência também pedem destino.",
          "Quando você escolhe outro item do catálogo ou do Homebrew, vale o modelo escolhido (dado, crítico, categoria, espaços, Defesa); só o que é do ataque (bônus no teste e parte fixa do dano) acompanha a arma. A Defesa ganhou a escolha entre manter o valor do CRIS e usar a conta do R.A.M.A.",
        ],
        "Técnico": ["Só o site: js/importar-cris.js devolve `entradas` (seção, antes → depois, destino, estado e uma assinatura do resultado) e aceita `decisoes.destinos` e `decisoes.vinculos` por chave estável do CRIS; funções puras situacao, confirmarSecao, reconciliarConfirmacoes e sugerirDestinos. js/importar-cris-tela.js reescrito; estilos em css/componentes.css e css/modern20/componentes.css. A criação continua com operacaoId fixo por leitura (sem duplicar), a foto continua opcional e Cancelar descarta o rascunho. O Homebrew só é gravado para o personalizado marcado, ao criar a ficha, uma vez cada. Testes: 254 verificações em testes/executar-cris.js (Vesper, ficha sintética nova em testes/fixtures/cris); testes/servidor-local.js simula o CRIS com essas fichas."],
      },
    },
    {
      versao: "7.1.1",
      codinome: "PRENSA",
      data: "11/11/2026",
      mudancas: {
        "Performance": [
          "Símbolos dos rituais, retratos e corpo inteiro das criaturas e temas de dados passam a WebP: 524 imagens convertidas e cerca de 36 MB a menos (de 90,4 MB para 54,8 MB) — páginas de rituais, criaturas e rolagens com tema carregam mais rápido, sobretudo no celular.",
          "Símbolos, máscaras e camadas dos dados foram convertidos sem perda (idênticos pixel a pixel). Em 5 artes grandes, uma qualidade 90 ou 85 conferida no tamanho de exibição economiza muito mais sem diferença visível; 108 retratos e corpos que já eram PNGs otimizados continuam em PNG.",
        ],
        "Técnico": ["js/ordem/rituais.js e js/criaturas.js montam .webp e consultam um mapa GERADO (testes/gerar-mapa-imagens.js) das imagens que continuam em PNG: cada uma carrega pelo caminho certo na primeira tentativa. O símbolo provisório agora é assets/rituais/provisorio.webp, e continua sendo o reserva de qualquer símbolo que não carregar. js/temas-dados.js aponta para os WebP (ids, versões, códigos e vínculos dos temas iguais) e a cópia em backend/Codigo.gs foi sincronizada — só texto: o servidor não usa os caminhos. Novos: testes/otimizar-imagens.py (converte com as mesmas regras) e testes/medidas-imagem.js; gerador de provisórios, testes e os LEIA-ME de assets/ atualizados."],
      },
    },
    {
      versao: "7.1.0",
      codinome: "VETOR",
      data: "11/11/2026",
      mudancas: {
        "Adicionado": [
          "Fórmulas nos atributos da ficha Universal, como nas perícias: \"@FOR d20 + @AGI\", \"(@VIG/2 + 1)d6\", funções como teto e max, e a escolha de como os dados contam (o maior, o menor ou a soma). Vazia, o atributo rola o dado de sempre.",
          "No modo normal, a caixa do atributo mostra o que a fórmula rola com os valores de agora (\"3d20 + 2\"); com erro, avisa em vez de rolar. No modo edição, a prévia acompanha a digitação e o erro aparece embaixo do campo, sem apagar o que foi escrito.",
        ],
        "Alterado": [
          "Renomear a sigla ou o nome de um atributo atualiza também as fórmulas dos atributos, e remover um atributo avisa quantas fórmulas de perícias e de atributos o citam.",
        ],
        "Técnico": ["Só o site: js/ficha.js (schema 33, sem conversão: o atributo ganhou `formula` e `contagem`; rolarAtributo e previaDoAtributo), js/paginas/ficha-geral.js, js/validacao.js, css/ficha.css e css/modern20/ficha.css. Nada de .gs."],
      },
    },
    {
      versao: "7.0.1",
      codinome: "LACRE",
      data: "10/11/2026",
      mudancas: {
        "Visual": [
          "Depois de uma atualização, o histórico se abre como um registro: uma linha corre o cabeçalho, o painel se expande e o conteúdo entra, com a versão e o codinome em destaque. Sem a sequência para quem pediu menos movimento ou desligou os efeitos.",
        ],
        "Melhorado": [
          "O aviso de versão nova espera a página montar, a aba estar à vista e nenhuma outra janela aberta, e só conta como visto depois de aparecer de verdade. Uma página antiga ainda aberta não rebaixa a versão registrada.",
          "Clicar fora do histórico fecha direto, sem perguntar.",
        ],
        "Técnico": ["Só o site: js/app.js, js/ui.js (RAMAUI.quandoSemModais), css/layout.css e css/modern20/layout.css. Nada de .gs nem de schema."],
      },
    },
    {
      versao: "7.0.0",
      codinome: "CARNIFICINA",
      data: "10/11/2026",
      mudancas: {
        "Adicionado": [
          "BRUTAL — Corte Rápido como sistema jogável: crie uma Sobrevivente escolhendo um dos oito Arquétipos em cartas (Atleta, Cética, Esbelta, Heroína, Inocente, Nerd, Relaxada e Valentona), com os Estilos, a Habilidade e a Iniciativa do livro, e Apegos que rendem Pontos de Tensão.",
          "A ficha é um tabuleiro de jogo: Pontos de Tensão, Ferida, Sequela, Marcadores, Recursos, Dificuldade, as Rolagens, a Pilha da Intérprete e a Pilha de Fuga sempre à vista, os botões Arriscar Tudo, Descartar, Sacrificar e Rolar, e Vantagens, Habilidades, Ações, Iniciativa e Detalhes ao alcance — com o motivo de cada coisa indisponível.",
          "Testes comuns e Complexos (exatamente dois sucessos), Testes de Susto, falhas sacrificadas em cena Livre e Suspense e descartadas no Encontro, Recursos, Vantagens com custo e recarga, e as seis Ações de Encontro, com Pilha de Fuga e escapada.",
          "A Mesa da Diretora em toda campanha de BRUTAL: cenas, sessões, a Pilha da Diretora e os Pontos de Horror, testes pedidos, o Encontro com a condição de entrada conferida e a Iniciativa organizada, as ações do Assassino (Ferir, Matar, Mutilar, Assustar, Escapar, Possuir, Restringir, Segurar, Incapacitar, Devorar, Acidentar), Apavoros, Intentos automáticos e os quatro Assassinos prontos ou um personalizado.",
          "BRUTAL no Catálogo: Arquétipos, Estilos, Vantagens, Ações e Assassinos, com os mesmos dados da ficha e da mesa.",
        ],
        "Alterado": [
          "O que o Corte Rápido não define (o tamanho da Pilha de Fuga de cada Assassino, o custo de Tratar Feridas, o fim da habilidade da Valentona…) aparece como decisão da Diretora no ponto de uso, com a lacuna registrada — nenhum valor oficial inventado.",
        ],
        "Técnico": ["Novo backend/Brutal.gs (ler_brutal, brutal_operar com opId e rev; rolagens no servidor) e a aba CAMPANHA_BRUTAL: crie o arquivo, troque Sistemas.gs, Dados.gs e Campanhas.gs, rode setupRama() e crie uma versão nova da implantação. A ficha guarda quem a Sobrevivente é; o jogo de cada campanha fica no Thriller da Mesa da Diretora. Schema 32, sem conversão. Site: js/brutal/, css/brutal.css, assets/brutal/, a capa e as páginas personagens/, ficha/, campanha/ e catalogo/."],
      },
    },
    {
      versao: "6.13.0",
      codinome: "INSÍGNIA",
      data: "06/11/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: a regra opcional Evolução por Patentes (Sobrevivendo ao Horror, p. 108–112) passa a ser calculada. Com ela ligada, o agente progride de recruta a agente de elite pelos pontos de prestígio (0, 20, 50, 100 e 200 PP), com PV, PD, perícias, poderes, aumentos de atributo (até 4), grau de treinamento e habilidades de trilha das tabelas 2.7 a 2.9, e Pontos de Determinação no lugar de PE e Sanidade.",
          "Promoção automática, inclusive de várias patentes de uma vez. A patente conquistada fica guardada à parte dos PP: perder PP não rebaixa, nem depois de salvar e reabrir. No modo edição, a mesa pode corrigir a patente.",
          "Em agente de elite, a escolha entre a 3ª e a 4ª habilidade da trilha.",
          "Ocultista: três rituais de 1º círculo na criação e dois a cada nova patente, fora do limite de conhecidos; 2º círculo em agente especial, 3º em oficial de operações e 4º em agente de elite, conferidos pela patente que concedeu a vaga.",
          "Condições: Dormir e Relaxar numa cena de interlúdio recuperam PV e PD pela coluna de recuperação da patente (1 a 5).",
        ],
        "Alterado": [
          "O limite de PD da patente vale como nível para efeitos e requisitos de origem e classe; o NEX continua, à parte, como exposição ao paranormal. Crédito e equipamento (com Aplicar regras de patente) são os da patente conquistada.",
          "Os avisos de implementação parcial na criação, na Progressão e na aba Rituais deram lugar ao que a regra faz. O que o livro não define — aprendizado em campo ou lento junto com as patentes — é dito na tela, com a leitura adotada.",
          "Desligar a regra esconde o trilho das patentes e volta ao cálculo por NEX sem apagar nenhuma escolha. Continua incompatível com NEX & Experiência; Mundano e Sobrevivente seguem como antes.",
        ],
        "Técnico": ["Só o site: js/ordem/catalogo.js (EVOLUCAO_PATENTES), js/ordem/regras.js, js/ordem/progressao.js (vagas p<patente>.<tipo>), js/ordem/aprendizado.js, js/ordem/opcionais.js, js/ordem/telas/ficha-ordem.js, js/ordem/telas/ordem-criar.js, js/ordem/telas/ordem-escolhas.js e js/ficha.js. Schema 31, sem conversão: o campo novo ordem.patenteConquistada, para uma aba da versão anterior recusar a ficha em vez de perder a patente ao gravar. Nada de .gs."],
      },
    },
    {
      versao: "6.12.1",
      codinome: "GRAVURA",
      data: "06/11/2026",
      mudancas: {
        "Visual": [
          "Símbolos definitivos de 70 rituais de Ordem Paranormal no lugar dos provisórios: aparecem no Catálogo, na biblioteca de rituais, na aba Rituais das fichas (inclusive nas que já tinham esses rituais) e no Homebrew.",
        ],
        "Técnico": ["Só imagens: assets/rituais/op/<ritual>/simbolo.png, cada uma num quadrado transparente de 1000 × 1000, centralizada e sem recorte nem deformação. Nada de código, .gs ou schema."],
      },
    },
    {
      versao: "6.12.0",
      codinome: "SUMÁRIO",
      data: "06/11/2026",
      mudancas: {
        "Adicionado": [
          "Catálogo no menu principal, no lugar de Criaturas: o conteúdo oficial dos sistemas numa página de consulta, sem ficha nem campanha. Escolha o sistema pela capa, a categoria e busque ou abra uma entrada.",
          "Ordem Paranormal: rituais (com os símbolos), itens e equipamentos, poderes, habilidades de classe e trilha, origens, criaturas e aliados (com a ficha completa e Copiar para o Homebrew), usos de perícias e geradores, com filtros por fonte, elemento, círculo, tipo, classe e VD onde se aplicam.",
          "Oblívio: Ameaças, equipamentos e modificações, habilidades, papéis, conhecimentos, motivações, mazelas, fardos e geradores. Malditos Goblins: inimigos, armas, proteções, equipamentos, itens mágicos, magias, ocupações e técnicas, características, adaptações, tabelas de aventura e geradores.",
          "Vampiro: A Máscara: antagonistas, disciplinas e poderes, rituais de Feitiçaria de Sangue, Alquimia Sangue-Ralo, clãs, tipos de predador, vantagens e defeitos, Fichas de Conhecimento e equipamentos — agora com o capítulo Itens completo (Saco Antissol, Caoscópio, MirasX, armas camufladas e incendiárias caseiras, lançador de redes e o equipamento sobrenatural, p. 378–381) e, em Referências da mesa, Projetos (p. 415–418) e a Orientação para o Jogo Ponderado (p. 419–423).",
        ],
        "Alterado": [
          "Links antigos de Criaturas continuam funcionando: levam ao Catálogo no mesmo sistema, em Criaturas ou em Geradores. No Homebrew, o atalho virou Catálogo oficial.",
        ],
        "Técnico": ["Só o site: catalogo/ e js/paginas/catalogo.js (novos), criaturas/index.html e js/paginas/criaturas.js (encaminhamento), js/app.js, js/paginas/homebrew.js, js/vampiro/catalogo.js (EQUIPAMENTOS, GRUPOS_DE_EQUIPAMENTO, REFERENCIAS_DA_MESA e a página das armas e armaduras) e css/componentes.css. A página só lê os mesmos dados das fichas e campanhas: não liga suplementos nem muda regras de aquisição. Testes em testes/executar-catalogo.js. backend/Vampiro.gs só recebe a cópia atualizada de js/vampiro/catalogo.js (troque o arquivo e crie uma versão nova da implantação; sem setupRama). Sem schema."],
      },
    },
    {
      versao: "6.11.0",
      codinome: "SINETE",
      data: "06/11/2026",
      mudancas: {
        "Adicionado": [
          "Símbolos dos rituais de Ordem Paranormal: uma miniatura ao lado do nome na biblioteca de rituais, na aba Rituais da ficha e no Homebrew, e o símbolo maior junto aos dados de conjuração na consulta aberta. A arte aparece inteira, sobre uma placa escura que funciona nos temas claros.",
          "Cada ritual do catálogo tem a própria pasta em assets/rituais, com um símbolo provisório para ser trocado pela arte definitiva sem mexer no código. Rituais oficiais já salvos nas fichas ganham o símbolo sozinhos; cópias via Homebrew mantêm o do ritual de origem; rituais criados do zero, e qualquer imagem que não carregue, mostram o provisório compartilhado.",
        ],
        "Corrigido": [
          "Duplicar um ritual no Homebrew passa a gerar um ritual (antes a cópia era tratada como item).",
        ],
        "Técnico": ["Só o site: js/ordem/rituais.js (caminho pelo prefixo do id: op.ritual.cicatrizacao → assets/rituais/op/cicatrizacao/simbolo.png), js/ui.js (recolhível com miniatura antes do nome), js/paginas/ficha-rituais.js, js/paginas/ficha-rituais-biblioteca.js, js/paginas/homebrew.js, js/ficha.js (o vínculo só visual `simboloCatalogoId` nas cópias da Homebrew; as regras de aquisição não mudam), css/tokens.css (papel --cor-placa-simbolo), css/componentes.css, css/modern20/componentes.css, css/densidade.css, css/homebrew.css e as imagens assets/rituais/ (108 pastas + provisorio.png). Gerador: testes/gerar-simbolos-rituais.js (só cria o que falta). Sem mudança de schema nem de .gs."],
      },
    },
    {
      versao: "6.10.0",
      codinome: "FICHEIRO",
      data: "06/11/2026",
      mudancas: {
        "Melhorado": [
          "Homebrew reorganizado: + Criar como ação principal, Importar ao lado e o Catálogo oficial de criaturas como link. Minhas criações e Públicas ficam logo abaixo do título e continuam ali carregando, com erro e com a biblioteca vazia.",
          "Busca, filtros por tipo e a contagem numa barra compacta; digitar só atualiza os resultados, sem perder o foco. Biblioteca vazia e “nenhum resultado para esses filtros” são mensagens diferentes, a segunda com Limpar filtros.",
          "A lista mostra nome, tipo e um resumo de cada registro (dano e crítico, Defesa, elemento e círculo, sistema e a estatística principal da criatura). O nome abre a consulta, com a descrição e o código do registro; o menu de três pontos fica à parte. No celular, duas linhas por registro, sem rolagem lateral.",
          "+ Criar em três grupos: Equipamentos, Criaturas e Habilidades e rituais. Criar, importar ou copiar estando em Públicas leva o resultado para Minhas criações.",
          "No editor de criatura de Ordem, cada elemento marcado mostra ✓ e fundo destacado, sem mudar o tamanho do botão.",
        ],
        "Corrigido": [
          "No modo compacto, o texto das buscas passava por baixo da lupa.",
        ],
        "Técnico": ["Só o site: js/paginas/homebrew.js, os arquivos novos css/homebrew.css e css/modern20/homebrew.css (carregados em homebrew/index.html), css/densidade.css, css/modern20/densidade.css, js/paginas/homebrew-criatura.js e os dois componentes.css. Nada de .gs, schema nem formato de registro."],
      },
    },
    {
      versao: "6.9.0",
      codinome: "ESCOLTA",
      data: "06/11/2026",
      mudancas: {
        "Adicionado": [
          "Arquivos Secretos 9: Hell Hunters (v1.0) como suplemento de Ordem Paranormal, com capa, entre o Arquivos Secretos 7 e os Extras. Desligado na ficha ou na campanha, o conteúdo sai das escolhas novas sem apagar o que já foi gravado.",
          "Origens Treinado pela Hell Hunters e Veterano de Conflito Armado. No Treinado, a escolha do treino exige o par de perícias certo: Luta e Fortitude dão +2 PV, mais 1 a cada dois NEX; Pontaria e Reflexos dão +1 PE, mais 1 a cada dois NEX. Full Metal Jacket aparece no resultado dos testes de Luta e Pontaria com penalidade: por 2 PE, mostra o mesmo teste sem ela.",
          "Analisar Perigo na consulta de Tática (treinado, DT 15, ação de movimento). No resultado de um teste de Tática, “Usar como Analisar Perigo” dá +2 em testes e na Defesa (+1 a cada 5 acima da DT) até o fim do seu próximo turno, uma vez por cena.",
          "Poderes de Combatente Municiador Ambulante, Ripostar Ousado, Tática de Abordagem e Tiro Intuitivo, com os requisitos do livro. Municiar e Tática de Abordagem são ações da cena de interlúdio. Os pacotes preparados não ocupam espaço. O plano guarda os dados de tática, que se gastam em testes, dano e cura (seus ou de um aliado) e somem no início do próximo interlúdio.",
          "Trilha Incursor (Combatente): CQB treina Pontaria, Luta ou dá +2 nas duas e anula o −5 contra alvo engajado por 1 PE; Entrada Explosiva; Proteger Reféns (até três por rodada); Alvo-prioritário, com o VD informado pelo mestre.",
          "Trilha Piloto de Drone (Especialista): o drone da trilha vai para o inventário. As modificações da trilha (1, 3 e 6) não contam para a categoria; em 99%, a escolha entre 6 modificações e um segundo drone com 3. Evitar efeito negativo custa 3 PE, ou 1 com Mestre dos Drones. Ás dos Drones permite tentar de novo.",
          "Drone de combate tático com os sete tipos de aliado drone, também como modificações (até a categoria IV). O bônus é passivo; a habilidade só com o drone operado com as duas mãos, a não ser com o Drone Inteligente. Os drones aparecem na aba Aliados, com estado (danificado, quebrado).",
          "Itens Aríete Portátil, Boroscópio Articulado, Capacete Tático, DMR, Escudo Balístico LED, Espingarda Serrada, Lançador de Granadas Portátil (as regras do lançador do AS4, uma granada), Machado Tático, Pistola Taser (arma, diferente do taser operacional) e Dardos Condutores.",
          "Regalias Central de Drones, Estação de Armas e Lançadores de Fumaça nos Veículos Operacionais do AS3, com o AS9 ligado.",
          "Os oito Hell Hunters (Jason Bloom, Karen Brown, Troy Walker, Roy Stevens, Stella Green, Arnold Strolley, Chloe Grey e Ryder Staten) como Pessoas para o combate, com o Treinamento Tático já contado nos números, e o perfil Como aliado de cada um, com os bônus fixos ligados em “acompanhando”.",
          "Gerador de Mercenários Hell Hunters em Criaturas → Ordem → Geradores: coluna, dois traços e duas características de aparência. Só narrativa.",
        ],
        "Melhorado": [
          "Os dados de um teste de perícia passam a contar o que vem do inventário (o +1d20 dos drones). O do Drone Atirador vale só em ataques.",
        ],
        "Técnico": [
          "js/ordem/arquivo9.js (regras e estado) e js/ordem/telas/ficha-arquivo9.js (tela). Ficha no schema 30, com `ordem.arquivo9` e `as9` no item, sem conversão; ids de operação em toda ação que muda a ficha. Precisa do site e do Apps Script novo (Sistemas.gs e Campanhas.gs, sem setupRama). Testes em testes/executar-as9.js; cobertura e leituras em docs/ORDEM-REGRAS.md.",
        ],
      },
    },
    {
      versao: "6.8.0",
      codinome: "VIVEIRO",
      data: "05/11/2026",
      mudancas: {
        "Adicionado": [
          "No Homebrew, criaturas de Oblívio, Vampiro: A Máscara e Malditos Goblins, cada uma com a ficha do próprio livro: a Ameaça de Oblívio (Grau, Dano, Proteção, Velocidade, Estresse e Regiões, atributos, conhecimento especializado, habilidades com o tipo de ação e tabela de recompensa), o antagonista de Vampiro (compacto ou completo) e o inimigo dos Goblins (com 0, “—” e “?” e o bônus da arma e a proteção à parte). Prévia antes de salvar; consultar, duplicar, exportar e importar funcionam como nas outras.",
        ],
        "Alterado": [
          "“Criar na biblioteca” tem uma opção só, Criatura, e o sistema se escolhe pelas capas: Ordem Paranormal, Oblívio, Vampiro, Malditos Goblins ou a ficha universal. O cartão da criatura mostra o sistema.",
          "O combate e os aliados de Ordem continuam usando só criaturas de Ordem e universais; as de outros sistemas ficam para consulta.",
        ],
        "Técnico": ["js/criaturas.js (modelo dos outros sistemas), js/paginas/homebrew-criatura-sistemas.js (novo: editores), js/criatura-painel.js (consulta pela ficha nativa), js/paginas/homebrew.js, js/paginas/homebrew-criatura.js, js/paginas/criaturas-biblioteca.js, js/api.js, homebrew/index.html e os CSS. No servidor, backend/Codigo.gs só passa a resumir a criatura com o sistema dela (troque o arquivo e crie uma versão nova da implantação; sem setupRama). Sem mudança de schema."],
      },
    },
    {
      versao: "6.7.0",
      codinome: "PRANCHETA",
      data: "05/11/2026",
      mudancas: {
        "Melhorado": [
          "A ficha de criatura de cada sistema segue o arranjo do próprio livro. Ordem Paranormal: VD, PV, Defesa, tipo e tamanho no topo, com os elementos logo abaixo; Presença Perturbadora, sentidos, defesa e resistências, atributos e perícias numa coluna e habilidades e ações na outra; listas vazias não aparecem mais com “—”. Enigma de Medo e o perfil Como aliado aparecem só quando existem.",
          "Na consulta, as formas alternativas (Fúria Sanguinária de Raziel, os patamares da Apóstata…) podem ser vistas com os números de cada uma, sem gravar nada.",
          "Oblívio: Grau, Dano, Proteção, Velocidade e Tamanho no topo; Limite de Estresse e Regiões separados; os cinco atributos, o conhecimento especializado, as habilidades com o tipo de ação e a tabela de recompensa.",
          "Vampiro V5: o modelo compacto dos antagonistas (paradas padrão e excepcionais, Vitalidade, Força de Vontade, especial) e o completo (Atributos por categoria, Habilidades, Disciplinas, Humanidade e Potência do Sangue); Fome só onde se aplica.",
          "Malditos Goblins: o bloco curto do livro (Combate, Noção, Habilidade, Vitalidade), com o bônus da arma e a proteção à parte e a diferença entre 0, sem atributo (—) e indefinido (?).",
          "No PC, números e ações lado a lado; no celular e no painel do combate, os blocos empilham com os destaques no topo.",
        ],
        "Técnico": ["Só o site: js/criatura-painel.js, js/fichas-nativas.js (novo), js/paginas/criaturas.js, criaturas/index.html, css/componentes.css e css/modern20/componentes.css. Sem mudança de catálogo, regra nem schema. A ficha Universal e o editor do Homebrew continuam como estavam."],
      },
    },
    {
      versao: "6.6.2",
      codinome: "LOMBADA",
      data: "05/11/2026",
      mudancas: {
        "Visual": [
          "Na página Criaturas, o sistema se escolhe numa pequena estante de capas (como a escolha de sistema em Personagens): uma fileira no PC e uma grade no celular, com o escolhido marcado como Selecionado. A capa sobe um pouco no hover e no foco; com movimento reduzido, não se mexe.",
          "Trocar de sistema mantém a seção aberta: em Geradores, aparecem os geradores do outro sistema. A escolha funciona pelo teclado (setas, Home e End) e o foco fica no cartão escolhido.",
        ],
        "Técnico": ["Só o site: criaturas/index.html (carrega js/capa-sistema.js), js/paginas/criaturas.js, css/componentes.css e css/modern20/componentes.css."],
      },
    },
    {
      versao: "6.6.1",
      codinome: "AMPULHETA",
      data: "05/11/2026",
      mudancas: {
        "Melhorado": [
          "Na ficha de Ordem, o painel do Arquivos Secretos 3 (aba Habilidades) só mostra o que serve à ficha. A cronologia da campanha aparece quando algo do AS3 conta por ela (Entrada Triunfal, Boas Recordações, Veículos Operacionais, itens e aliados do AS3); os bônus de um aliado performático, quando há um recebido valendo, quando a ficha é da trilha Performático ou com a regra Trilha Geral ligada. Sem nada disso, o painel some.",
        ],
        "Técnico": ["Só o site: js/ordem/telas/ficha-arquivo3.js. Nada de regra, schema nem .gs."],
      },
    },
    {
      versao: "6.6.0",
      codinome: "ALCATEIA",
      data: "05/11/2026",
      mudancas: {
        "Adicionado": [
          "Página Criaturas no menu principal, com um seletor de sistema para duas seções. Catálogo: em Ordem, o catálogo oficial com Fonte (Todas as fontes, Livro básico e os suplementos que têm criaturas), VD, elementos, natureza, a fonte em cada resultado e Copiar para o Homebrew; em Oblívio, Vampiro e Malditos Goblins, as Ameaças, os antagonistas e os inimigos do livro, com busca e o filtro de cada sistema. O filtro só consulta: não muda os suplementos de fichas nem de campanhas.",
          "Geradores: em Ordem, Transtornados, Produção do Anfitrião e Funcionários da TV Varminho; em Oblívio, o Encontro do Buraco; em Malditos Goblins, os encontros aleatórios. Todos com Sortear de novo, e os mesmos que a mesa usa. Sistema sem gerador mostra um estado vazio.",
          "No login, “Não tem login? Solicite um!”: nome de exibição, nome de usuário e senha provisória (mascarada, com revelar), com a prévia do pedido ao lado (embaixo no celular). O pedido vai para o administrador pelo Discord, depois de um aviso; ele cria a conta à mão. Nada é criado nem aberto antes disso.",
        ],
        "Alterado": [
          "O catálogo oficial de criaturas saiu do Homebrew (o botão leva à página Criaturas). O Homebrew fica com as criaturas personalizadas e com criar, editar, compartilhar e importar.",
        ],
        "Técnico": [
          "js/geradores-criaturas.js (geradores por sistema, sobre a lógica de cada um) e criaturas/ + js/paginas/criaturas.js. A biblioteca de criaturas (combate e aliados) ganhou o modo embutido e usa os mesmos geradores. Ação pública nova solicitar_acesso em backend/Feedback.gs, pelo webhook do feedback, com freio próprio; enviar_feedback continua exigindo sessão. Precisa do site e do Apps Script novo (Feedback.gs, sem setupRama).",
        ],
      },
    },
    {
      versao: "6.5.0",
      codinome: "MEMBRANA",
      data: "05/11/2026",
      mudancas: {
        "Adicionado": [
          "Arquivos Secretos 7 (v1.0) como suplemento de Ordem Paranormal, com capa, entre o Arquivos Secretos 6 e os Extras. Começa ligado na ficha nova e respeita a escolha da ficha e da campanha, como os outros.",
          "Origens Exorcizado e Sensitivo Rebelde. O Que Restou dá RD 5 contra o elemento escolhido e registra o primeiro contato de cada cena com a perda de 2 SAN uma vez (quem diz que houve contato é a mesa). Sussurros e Vultos aparece no resultado dos testes de Diplomacia, Enganação, Intimidação e Intuição: perde 2 SAN e mostra o mesmo teste com +5.",
          "Trilhas Monstruoso para Especialista e para Ocultista, separadas da Monstruoso do Sobrevivendo ao Horror. O experimento ou a escarificação do dia é um botão no cartão: consome o componente, rola a recuperação e liga os efeitos do elemento até o próximo dia da cronologia, sem repetir ao recarregar. Sacrifícios de Ser Testado (que não mexem em PV, PE, SAN nem na quantidade de perícias), braços de Ser Expurgado, rituais marcados na pele, reação de Ser Perfurado, +2 na DT de Ser Rasgado e os rituais de 4º círculo de Ser Mutilado e de Ser Apavorante só no dia.",
          "Ritual Vampirismo, com o corpo da cena e os cinco vasos: cada vaso uma vez por corpo, o corpo encerrado no fim da cena nunca mais serve, e o que os vasos dão (ataques, cura, perícia, ritual) dura só a cena.",
          "Itens Carranca Caçadora, Cajado da Cruz de Sangue, Pé de Coelho, Sal Dourado e Terço Maculado, com os benefícios nas condições do livro (empunhado, vestido, uma vez por cena, por usos).",
          "Resguardar Espírito na consulta dos usos de Religião.",
          "Ameaças Raziel, O Verdadeiro Raziel, Alvira, Sabara, Velisar e Zéfero (Pessoas), Incinerado, Stryzga e a Apóstata. No combate, o painel da ocorrência controla os ritos e os patamares da Apóstata, o Enigma de Medo, os fios e Gnosis Absoluta; o sangue de Alvira; a combustão do Incinerado; as alimentações da Stryzga e as armadilhas de Velisar. A Fúria Sanguinária de Raziel é uma forma que começa com pelo menos 200 PV.",
          "Mentem Corrumpere na ficha de quem foi infectado: estágio, teste diário (DT 20 +1 por dia), falhas seguidas e o que cada estágio dá.",
          "Regras debaixo d'água (Arquivos Secretos 7, p. 92–93) como regra opcional, desligada por padrão e marcada como não oficial e não canônica. Ligada, as penalidades só valem com a ficha submersa; a Pressão pede Fortitude por profundidade e aplica o resultado.",
        ],
        "Melhorado": [
          "Na ficha de quem joga sem Sanidade, os botões que custariam SAN dizem que a perda não se aplica antes do clique.",
        ],
        "Técnico": [
          "js/ordem/arquivo7.js (regras e estado), js/ordem/telas/ficha-arquivo7.js (tela) e js/ordem/criaturas-as7.js (painel das ameaças). Ficha no schema 29 com `ordem.arquivo7`, sem conversão; ids de operação em toda ação que muda a ficha. Precisa do site e do Apps Script novo (Sistemas.gs e Campanhas.gs, sem setupRama). Testes em testes/executar-as7.js; cobertura e leituras em docs/ORDEM-REGRAS.md.",
        ],
      },
    },
    {
      versao: "6.4.1",
      codinome: "AQUARELA",
      data: "04/11/2026",
      mudancas: {
        "Visual": [
          "No Legacy, os recursos da ficha de Ordem ganharam a cor de cada um na barra e no traço lateral (PV, PE, Sanidade e PD), como no Modern20.",
        ],
        "Técnico": ["Só o site: css/ficha.css."],
      },
    },
    {
      versao: "6.4.0",
      codinome: "PENTAGRAMA",
      data: "04/11/2026",
      mudancas: {
        "Melhorado": [
          "Ficha de Ordem reorganizada para sessões longas. Acima das abas fica só uma linha: a identificação e o resumo da sessão (PV, PE e SAN ou PD, Defesa, condições críticas, efeitos ativos e escolhas pendentes). Cada item do resumo leva ao lugar onde aquilo se muda.",
          "A aba Geral virou a visão de jogo, como a página 1 da ficha de papel: atributos, recursos e defesa de um lado; condições, ataques e perícias do outro; e, embaixo, o personagem. No celular, tudo numa sequência.",
          "Atributos em volta do centro, com AGI em cima, FOR e INT nos lados e PRE e VIG embaixo. O círculo inteiro rola, e “conta” fica ao lado, nunca dentro do botão. No modo edição, viram cartões com o controle de valor.",
          "Recursos com as camadas escritas: o número grande é o ajuste manual; “Aplicar com as regras” (Dano, Cura, Gastar…) fica separado, com rótulo; uma barra mostra quanto sobrou.",
          "Condições pedem atenção quando precisam: Morrendo, Enlouquecendo, Inconsciente e Perturbado sobem para o topo da Geral e aparecem no resumo. A sugestão de PV ou SAN em 0 é tracejada. Sem nada ativo, o painel fica compacto; interlúdio, combate e imunidades ficam num recolhível.",
          "Ataques na Geral, com teste, dano e crítico: as armas do inventário, com os mesmos botões do Inventário. Perícias em consulta rápida ao lado (nome: usos; total: conta; dado: rolar), na ordem escolhida na aba Perícias.",
          "A tira de abas em três grupos: jogo (Geral, Perícias), personagem (Habilidades, Rituais, Inventário, Anotações, Aliados) e preparação (Progressão, Regras). Os Ajustes da mesa foram para a aba Regras.",
          "Na aba Perícias, o total é um número que abre a conta e o dado é o botão da linha. No Inventário, a proteção em uso ganha um traço.",
        ],
        "Corrigido": [
          "Dano, Cura e as outras ações de recurso partem do valor de agora, mesmo logo depois de um ajuste manual (antes, usavam o valor de quando a ficha foi desenhada).",
        ],
        "Técnico": [
          "Só o site: js/ordem/telas/ficha-ordem.js, js/paginas/ficha.js (grupos da tira), js/sistemas.js (ordem e `grupo` das abas de Ordem), js/paginas/ficha-inventario.js (classeDoItem), css/ficha.css, css/modern20/ficha.css e css/densidade.css. Sem mudança de schema nem de regra. Inventário de campos em docs/FICHA-ORDEM.md; teste de navegador em testes/ficha-ordem-interface.js.",
        ],
      },
    },
    {
      versao: "6.3.1",
      codinome: "PAVIO",
      data: "31/10/2026",
      mudancas: {
        "Melhorado": [
          "Tela de carregamento renovada: a marca do R.A.M.A. se desenha enquanto o arquivo abre — o tronco cresce, os ramos se abrem e os nós acendem —, com o nome por extenso e uma grade leve ao fundo.",
          "O carregamento dentro das telas ganhou a mesma marca animada, menor, acima do texto e da barra.",
        ],
        "Técnico": [
          "Só o site: RAMAUI.marca(tamanho, { animada }), js/auth.js (a abertura), css/componentes.css, css/layout.css e os pares do Modern20. Com movimento reduzido, tudo fica parado.",
        ],
      },
    },
    {
      versao: "6.3.0",
      codinome: "VITRAL",
      data: "31/10/2026",
      mudancas: {
        "Melhorado": [
          "Home renovada: a abertura apresenta o R.A.M.A. com os livros dos sistemas em leque, os números do arquivo (sistemas e suplementos) e os atalhos para começar.",
          "Nova seção “Uma estante de sistemas”: cada sistema com capa, resumo, o que a ficha faz e, em Ordem Paranormal, os suplementos habilitáveis. Um sistema novo aparece ali sozinho.",
          "Os textos da Home falam dos cinco sistemas, das ferramentas de mesa de cada um e dos suplementos — não mais em “dois modelos de ficha”.",
        ],
        "Técnico": [
          "Só o site: js/paginas/home.js, css/home.css, css/modern20/home.css, css/densidade.css e index.html (que passa a carregar js/capa-sistema.js e js/suplementos.js).",
        ],
      },
    },
    {
      versao: "6.2.0",
      codinome: "APENDICE",
      data: "31/10/2026",
      mudancas: {
        "Adicionado": [
          "Os Extras de Ordem Paranormal (conteúdo oficial avulso: marca-páginas e materiais promocionais) são um suplemento, com capa própria, ao lado de Sobrevivendo ao Horror e dos Arquivos Secretos. Começam ligados na ficha nova e entram em “Ligar todos” e “Só o livro básico”.",
        ],
        "Melhorado": [
          "Fichas e campanhas sem escolha de suplementos continuam com tudo ligado, Extras incluídos. O que uma ficha já usa dos Extras (o Revoltado, Barganha Insana) continua valendo mesmo desligado.",
        ],
        "Técnico": [
          "Suplemento ordem.extra (fonte EXTRA) em js/suplementos.js e backend/Sistemas.gs. Precisa do site e do Apps Script novo (sem setupRama).",
        ],
      },
    },
    {
      versao: "6.1.0",
      codinome: "ESTANTE",
      data: "31/10/2026",
      mudancas: {
        "Adicionado": [
          "Suplementos habilitáveis. Ao escolher Ordem Paranormal numa ficha nova, os sete suplementos saem de trás do livro básico, cada um com capa, descrição e um switch: Sobrevivendo ao Horror e os Arquivos Secretos 1 a 6 (o 3 é Hexatombe — Parte II). Todos começam ligados; “Só o livro básico” desliga todos.",
          "A seleção vale para as novas escolhas da ficha: origens, classes, trilhas, poderes, rituais, itens, modificações, maldições, criaturas, usos de perícia e regras opcionais. Muda depois em Opções da ficha → Suplementos.",
          "Na campanha, o mestre escolhe os suplementos permitidos (Configurações → Suplementos), guardados por sistema. Nas fichas da campanha vale o que as duas permitem; Hexatombe, Hacking, Perigos e Sincronia não iniciam com o suplemento deles desligado.",
        ],
        "Melhorado": [
          "Nada some: o que a ficha já usa de um suplemento desligado continua valendo e aparece na Identidade, com a fonte. Ligar um suplemento não liga nenhuma regra opcional nem mecânica de mesa.",
          "Capas dos suplementos recortadas sem margem branca.",
        ],
        "Técnico": [
          "Módulo js/suplementos.js (cadastro, seleção, contexto e o componente), espelhado em backend/Sistemas.gs. Ficha no schema 28 com `suplementos` (ausente = todos; vazio = só o livro básico). Erro novo suplemento_desligado. Precisa do site e do Apps Script novo (sem setupRama).",
        ],
      },
    },
    {
      versao: "6.0.0",
      codinome: "ESTOPIM",
      data: "31/10/2026",
      mudancas: {
        "Adicionado": [
          "Malditos Goblins (3ª edição) como sistema completo, com a capa do livro: ficha com a cara da ficha oficial (nome, nível, ocupação, característica, os quatro atributos, equipamento e ferimentos) e criação guiada, manual ou aleatória, rolando nas tabelas de nome, ocupação, descritor e característica (com “Role 2 vezes” e os olhos extras).",
          "Os dados do jogo: hit em 4, 5 ou 6; cada 6 explode em cadeia (sozinho ou um a um, “pode rolar”); teste fácil e difícil; todos os dados em 1 explodem o goblin — menos com a Voz Goblin. Cada rolagem mostra os dados, as explosões, de onde vem cada dado e o que o resultado quer dizer.",
          "Combate: ataque com arma, munição, recarga e arremesso; esquiva que tira hits e impede o próximo ataque; bloqueio que gasta a durabilidade de cada proteção; Sorte, Arcano e Condutor Mágico; as manobras do livro (Catapulta, Pendurar, Duas Armas, Cacunda, Derrubar, Ciranda…).",
          "Todas as técnicas das seis ocupações (Mestre de Armas, Inimigo, Ataque Furtivo, Ataque Brutal, Tiro Certeiro, Resistência, Imunidade, Grito de Guerra, Humilhação, Implacável…), com os usos “1 vez por dia” e efeitos que duram até um marco do jogo (próximo ataque, turnos, fim da batalha, fim do dia).",
          "As sete magias (e a Invocação do Cthulin) com os quatro resultados: o que cai em quem conjurou é aplicado; o que pede alvo vai para a mesa. Itens mágicos com efeito (poções, anel, bracelete, coroa, Martelo do Poder, Necronomicon…), Galinha Explosiva e Veneno com tempo.",
          "Ferimentos: morre com MAIS ferimentos que a Vitalidade; noite de descanso; níveis ao derrotar oponentes, explosão de alegria no 4 ou Níveis Épicos; morreu, explodiu ou enlouqueceu, o parente que vem vingar ganha ficha nova de nível 1 e a antiga fica.",
          "As cinco adaptações, que se ligam e desligam sem perder nada: Chamado de Cthulin (Medo, eventos sobrenaturais, Horrores), PokéPragas (captura, batalhas e evolução), WarGoblin 40k, Goblin High (reações, conversa, romance, brigas) e Vale dos Goblins (fazenda, horta, pescaria em minijogo, construções e cozinha).",
          "O Covil do mestre na campanha: combate com ordem manual e surpresa, todos os inimigos do livro com os números exatos, ataques dos inimigos com a reação do goblin, sorteios de todas as tabelas (aventuras, encontros, locais, itens mágicos), Bando Rival, negociação, gerador de masmorra e as ferramentas para jogar sem mestre.",
        ],
        "Técnico": [
          "Ficha no schema 27 (tipoFicha \"goblins\"). Módulos js/goblins/ e backend/Goblins.gs (ler_goblins, salvar_goblins, goblins_operar), aba CAMPANHA_GOBLINS. Ataques e magias de jogador contra o Covil e técnicas em aliados são rolados no servidor e entram no histórico. Precisa do site, do Apps Script novo e de setupRama().",
        ],
      },
    },
    {
      versao: "5.4.0",
      codinome: "MANUAL",
      data: "31/10/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: clicar no nome de uma perícia abre a descrição e todos os usos dela — treinamento, DT, ação, custo, resultado, restrições e a página de cada um. As 28 perícias do livro básico, Blindar a Mente (Arquivos Secretos 1), Obter Informações (Arquivos Secretos 4) e Rastrear Trilha Digital (Arquivos Secretos 5).",
          "Os usos que só existem dentro de uma regra de Sobrevivendo ao Horror (investigação, medo, perseguição, furtividade e fabricação em campo) aparecem à parte, em “Usos em regras específicas”.",
        ],
        "Técnico": [
          "Só consulta: abrir não grava, não rola e não gasta nada, e funciona com acesso de leitura, em edição, com a ordem personalizada e na Profissão com especialidades. Módulos js/ordem/pericias-usos.js (os textos) e js/ordem/telas/pericia-consulta.js (a janela). Só o site.",
        ],
      },
    },
    {
      versao: "5.3.0",
      codinome: "PANACEA",
      data: "30/10/2026",
      mudancas: {
        "Conteúdo": [
          "Ordem Paranormal: Arquivos Secretos 6, v1.0, como fonte própria (AS6, com páginas — não é Extra). Origens Cientista Ex-Panacea, Segurança Ex-Panacea e Cobaia Sobrevivente; nove poderes de classe, três gerais e três paranormais (Escudo Espiral Temporal, Grilhões de Lodo, Salto de Dados); o ritual Hesitação Forçada (três formas); Anel Invertido, Aplicador de Adrenalina, Lança-nitrogênio; maldições e modificações para medicamentos; cinco doenças e cinco venenos; as fichas de Alice Cruzes, Ketan Arjuna, Laila Verdante, Dr. Neruda, cientista, manda-chuva e segurança da Panacea, hikikomori, marca-passo, Estímulo e experimento Ssabáka, e quatro perfis como aliado.",
          "Regra opcional Evolução Modular (AS6 p. 80–81), marcada como conteúdo de fã, não oficial: vagas de combate e de utilidade, Versatilidade modular, classificação central dos poderes de classe (os ambíguos documentados e reclassificáveis pela mesa) e associação das escolhas já feitas, sem perder nem duplicar ao ligar e desligar.",
        ],
        "Adicionado": [
          "Painel do Arquivos Secretos 6 (aba Habilidades): marca do Salto de Dados, área dos Grilhões, Hesitação Forçada sobre a ficha, o recebido de Grão-Mestre e o rebote do Aplicador. Em Condições, doenças e venenos com estágios, efeitos com origem e histórico.",
          "Botões nos cartões: Paramédico (d12 e como movimento), Equipe de Trauma (até três condições), Farmacêutico de Campo, Escudo, Grilhões, Salto de Dados; no resultado dos testes, Análise Combativa, Doutor em Emergências, Resgatar da Morte, tratamento guardado e a rolagem de novo da Hesitação; em Usar ritual, Grão-Mestre em Elemento (+1 PE); na rolagem de dano, Dominador de Elemento; no inventário, Aplicar medicamento.",
        ],
        "Técnico": [
          "Ficha no schema 26 (`ordem.arquivo6`, `associadoDe` na escolha, `envelhecida` e `usosFarmaceutico` no item). Módulos novos js/ordem/arquivo6.js e js/ordem/telas/ficha-arquivo6.js; testes/executar-as6.js. Backend: só o padrão de id das criaturas em Campanhas.gs (retrato das fichas do AS6) — atualizar o arquivo e criar uma versão nova da implantação; sem setupRama().",
        ],
      },
    },
    {
      versao: "5.2.1",
      codinome: "PRESTIGIO",
      data: "29/10/2026",
      mudancas: {
        "Corrigido": [
          "Ordem Paranormal: com \"Aplicar regras de patente\" desligada, a aba Progressão não mostra mais o campo de Pontos de prestígio nem o aviso \"Guardado. A regra de patente está desligada\". O NEX (ou o nível e o NEX, com NEX & Experiência) ocupa a largura toda, sem espaço vazio.",
          "Os Pontos de prestígio continuam guardados: ao religar a regra na aba Regras, o campo volta com o valor de antes. A regra opcional \"Evolução por Patentes\" não mudou.",
        ],
        "Técnico": [
          "O campo depende de RAMAOrdemRegras.regraDePatente, a mesma condição do resto da patente. Só o site. Conferido no navegador: desligar, recarregar, NEX & Experiência, religar com o valor guardado, no Legacy e no Modern20, nas densidades Confortável e Compacta.",
        ],
      },
    },
    {
      versao: "5.2.0",
      codinome: "ADENSAR",
      data: "29/10/2026",
      mudancas: {
        "Adicionado": [
          "Densidade da interface, em Perfil → Exibição → Densidade: Confortável (a apresentação de sempre, o padrão) ou Compacta, que aproxima painéis, listas e seções para caber mais informação na tela — perícias, inventário, habilidades, rituais, bibliotecas, janelas e a mesa da campanha, em todos os sistemas.",
          "A escolha vale só neste aparelho, como o tamanho da interface: não vai para a conta nem para as fichas. É aplicada antes de a página aparecer e muda na hora, sem recarregar: o que você estava digitando, os filtros, as abas, as seções abertas e o foco continuam onde estavam.",
        ],
        "Visual": [
          "A Compacta não diminui as letras nem esconde nada: só o espaço entre as coisas. Textos longos mantêm a entrelinha. No celular e em telas de toque os botões continuam do tamanho de sempre; com mouse, ficam um pouco mais baixos. Funciona no Legacy e no Modern20, com qualquer tema e com a interface ampliada.",
        ],
        "Técnico": [
          "js/densidade.js no <head> de todas as páginas (atributo data-densidade, chave local rama.pref.densidade, outra aba acompanha) e css/densidade.css por último, com a par css/modern20/densidade.css. As regras ficam todas presas a :root[data-densidade=\"compacta\"]; os tokens de espaço não mudam, e o alvo de toque só diminui com ponteiro fino. Novo testes/medir-densidade.js, para conferir no navegador. Só o site.",
          "Testes: 268 tema (densidade: padrão, escolha guardada, troca sem servidor, outra aba, páginas e folha), 3501 regras, 249 frontend e as demais — todas passando. Conferido no navegador com fichas e campanhas de Ordem, Oblívio e Vampiro, nos dois estilos, no celular e a 150%: de 9% a 20% menos altura por aba, sem cortes, sobreposições ou rolagem lateral.",
        ],
      },
    },
    {
      versao: "5.1.1",
      codinome: "CABEÇALHO",
      data: "29/10/2026",
      mudancas: {
        "Melhorado": [
          "Cartões de rituais: as rolagens de cada versão (Normal, Discente, Verdadeiro e as personalizadas, com o tipo, a fórmula e o dado) ficam no cabeçalho, na linha do nome, à direita — à vista com o ritual aberto ou fechado. Rolar continua sem gastar PE nem componentes, e clicar no dado não abre nem fecha o cartão.",
          "\"Usar ritual\" aparece só com o ritual aberto, no fim do conteúdo, e some junto com os detalhes ao recolher. A conjuração segue o mesmo fluxo de antes.",
        ],
        "Visual": [
          "A faixa de baixo dos cartões de ritual saiu: nada de controles repetidos nem espaço vazio. Em tela estreita, as rolagens descem para uma linha própria dentro do cabeçalho, sem cobrir o nome, cortar fórmulas ou criar rolagem lateral — no Legacy e no Modern20, também com temas personalizados.",
        ],
        "Técnico": [
          "UI.recolhivel ganhou a opção `topo` (controles no cabeçalho que não alternam o cartão); a `faixa` dos demais componentes não mudou. Só o site. Testes: 3490 regras, 249 frontend e 252 tema, todos passando.",
        ],
      },
    },
    {
      versao: "5.1.0",
      codinome: "MARCADOR",
      data: "29/10/2026",
      mudancas: {
        "Adicionado": [
          "Ordem Paranormal: a origem Revoltado, de um marca-página de HQ, na criação, na troca de origem, na Progressão e na biblioteca. Perícias treinadas Furtividade e Vontade. Poder Antes só…: +1 na Defesa, em testes de perícia e no limite de PE por turno enquanto você estiver sem nenhum aliado em alcance curto.",
          "Como a ficha não sabe onde os aliados estão, o cartão da origem tem a marca \"Sem aliados em alcance curto\", dizendo quando o benefício está ativo. Marcada, os três bônus entram na conta, cada um com a sua parcela; desmarcada, saem. O bônus é no limite de gasto por turno — o total de PE não muda.",
          "A fonte Extra, para conteúdo oficial avulso que não saiu em livro (marca-páginas e materiais promocionais). Ela aparece nas etiquetas, nas bibliotecas e nos filtros como as fontes dos livros, sem se confundir com Homebrew, e mostra o material de onde veio em vez de uma página.",
        ],
        "Corrigido": [
          "Barganha Insana estava classificado como Livro de Regras, \"página não informada\". Ele veio de um marca-página: agora a fonte é Extra · Marca-página. O ritual é o mesmo — id, mecânica e vínculos —, e as fichas que já o têm passam a mostrar a fonte certa sem ganhar outro ritual.",
        ],
        "Técnico": [
          "Fonte EXTRA no registro único (C.LIVROS, `avulsa`), com o campo `material` e a referência sem página (C.referencia). Efeitos de origem condicionais (`seEstado`, também no poder recebido por Flashback), `bonusPericia` com `todas` e o efeito `limitePe`. Só o site: nenhum `.gs`, nenhuma versão da implantação, nenhum setupRama(). Documentação: docs/ORDEM-REGRAS.md e docs/CHARACTER_SCHEMA.md.",
          "Testes: 3480 regras (Revoltado, os três bônus e a desmarcação, Flashback, Extra nos filtros e na biblioteca, Barganha Insana numa ficha antiga), 1757 backend, 257 Vampiro, 249 frontend, 252 tema, 57 pastas e as demais — todas passando.",
        ],
      },
    },
    {
      versao: "5.0.0",
      codinome: "LINHAGEM",
      data: "29/10/2026",
      mudancas: {
        "Adicionado": [
          "Vampiro: A Máscara, 5ª edição (V5), um sistema completo dentro do R.A.M.A.: em Personagens → Adicionar, escolha Vampiro (com a capa do livro). A ficha é de Vampiro do começo ao fim, e as fichas que você já tem não mudam. Só o livro básico da V5 — nada de Pontos de Sangue, Virtudes ou regras de edições antigas.",
          "Criação guiada em 12 etapas, com volta livre a qualquer uma: conceito, clã (os sete, Caitiff ou Sangue-Ralo, com a Perdição), Senhor e o Mar do Tempo (Criança da Noite, Neófito, Ancilla) com a geração, Atributos 4/3/3/3/2/2/2/2/1, uma das três distribuições de Habilidades com as especializações gratuitas, Disciplinas com um poder por ponto (amálgamas e pré-requisitos conferidos), tipo de Predador, Vantagens, Defeitos e Fichas de Conhecimento, Convicções e Pilares, Ambição e Desejo, a XP inicial nível a nível e a revisão. Vitalidade e Força de Vontade calculadas na hora.",
          "Dados de Fome: cada nível de Fome troca um dado comum por um dado de Fome, que aparece em losango, com símbolo e com o texto para leitor de tela — também no histórico da campanha (\"de Fome: …\"). Pares de 10, vitória crítica, crítico bestial e falha bestial (a consequência é escolhida pela mesa, nunca sorteada), vencer a um custo e a rolagem que fica aberta até concluir: rerrolar até 3 dados comuns com Força de Vontade, uma vez, e julgar a Dificuldade que veio depois.",
          "Fome, Checagens de Sangue, Surto, Rubor de Vida, cura de Superficial e Agravado, a tabela de Potência do Sangue e a geração; alimentação com o plano antes de confirmar (matar uma vítima é sempre uma escolha confirmada), caçada pelo Predador e pelo território, Ressonância e as 26 Discrasias, Laços de Sangue, carniçais e Diablerie.",
          "Humanidade com Máculas, Remorso, Degeneração, Convicções e Pilares; frenesi de fúria, fome e terror (resistir ou Curtir a Onda) e as Compulsões; Torpor, estaca, sol, fogo e Morte Final (a ficha fica para consulta).",
          "Disciplinas com todos os poderes do livro básico, custos cobrados antes e efeitos com duração; Rituais de Feitiçaria de Sangue; Alquimia Sangue-Ralo com os três métodos, a destilação e as doses prontas. As 25 Fichas de Conhecimento, nível a nível, com as exclusivas de clã.",
          "Experiência nível a nível, com o custo de cada passo, a Ressonância e o Sangue provado quando a regra pede; cada número da ficha mostra de onde vem (criação, clã, Predador, experiência, ajuste) e recalcular nunca cura nem devolve um custo.",
          "Campanhas de Vampiro, conduzidas pelo Narrador, com a aba Crônica: história, sessão, noite, cena e turno chegando às fichas na hora certa (a sessão não é uma noite; a noite traz a Checagem do despertar; o fim da sessão, Ambição, XP e Remorso), XP, Máculas, dano e Diablerie nas fichas, Princípios da Crônica, coterie e Domínio, PNs e antagonistas do livro, o Mapa de Relacionamentos, conflitos, testes estendidos, Memoriam, favores e o registro. Os jogadores veem só o que o Narrador mostra.",
        ],
        "Melhorado": [
          "Os cartões da mesa mostram, numa ficha de Vampiro, o clã, a geração, Vitalidade, Força de Vontade, Fome, Humanidade com as Máculas e a Potência, com \"Esconder status dos jogadores\" valendo como sempre. Convicções, Pilares e Laços nunca aparecem ali.",
        ],
        "Visual": [
          "Telas de Vampiro no Legacy e no Modern20, também no celular: pontos ●○, trilhas com \"/\" e \"X\", Fome em losangos, Máculas tracejadas. As cores vêm do tema (a Fome usa a cor do Sangue), e o vermelho fica reservado à Fome.",
        ],
        "Técnico": [
          "Ficha no schema 25 (`tipoFicha: \"vampiro\"`, bloco `vampiro`), sem conversão: uma aba anterior recusa a ficha em vez de descartar o bloco. Motor puro em js/vampiro/ (catálogo, Disciplinas, antagonistas, dados, regras, poderes, crônica), copiado fielmente em backend/Vampiro.gs (testes/gerar-vampiro-gs.js). Cada ação tem id de operação e não se aplica duas vezes.",
          "Backend: arquivo novo backend/Vampiro.gs com ler_vampiro, salvar_vampiro e vampiro_operar; aba CAMPANHA_VAMPIRO. O Narrador recebe a crônica; os jogadores, a vista calculada no servidor (sem PNs ocultos, notas ou relações privadas). Beber de outro vampiro e Direto da Fonte pedem permissão nas duas fichas, e uma ação contra outro personagem nunca abre a ficha dele.",
          "Atualizar o backend: criar o Vampiro.gs; trocar Sistemas.gs, Dados.gs e Campanhas.gs; rodar setupRama() uma vez; nova versão da implantação; depois o site (js/vampiro/, css/vampiro.css, as capas e as páginas). Regras, páginas impressa e do PDF, interpretações e lacunas: docs/VAMPIRO.md.",
          "Testes: 257 do motor (testes/executar-vampiro.js); 1757 backend (também com o serviço avançado; testes/vampiro-backend.js); 3436 regras, 494 Oblívio, 252 tema, 249 frontend, 213 CRIS, 188 criaturas, 89 feedback, 73 dados, 57 pastas, 40 editor de imagem, 19 coordenação — todas passando. Verificado no navegador com o backend simulado (não numa implantação real).",
        ],
      },
    },
    {
      versao: "4.0.0",
      codinome: "ALICERCE",
      data: "28/10/2026",
      mudancas: {
        "Adicionado": [
          "Toda campanha tem um sistema de RPG — Ordem Paranormal, Oblívio ou Universal —, escolhido ao criar, com a capa de cada um. O sistema decide as ferramentas da mesa: Ordem tem o Combate com condições e efeitos por turno, a Sincronia e as mecânicas dos Arquivos Secretos; Oblívio tem a mesa da Testemunha; Universal tem o Combate sem regra imposta.",
          "Trocar o sistema de uma campanha, em Configurações → Sistema da campanha. Antes de confirmar, a tela mostra o que fica suspenso, o que passa a valer, o que volta guardado e quantas fichas vinculadas são de outro sistema. Nada é convertido, desvinculado ou apagado: voltar ao sistema anterior devolve tudo como estava (o Hexatombe, a mesa da Testemunha, os combates).",
        ],
        "Melhorado": [
          "O R.A.M.A. virou a plataforma, e cada sistema um módulo dela, do mesmo nível: Ordem deixa de ser o jeito padrão de a mesa funcionar e Oblívio deixa de ser uma chave ligada por cima. A mesa da Testemunha é a ferramenta de toda campanha de Oblívio, sem nada para ligar.",
          "O sistema aparece na lista de campanhas, no topo da campanha (com o nome de quem conduz: Mestre ou Testemunha) e no seletor de campanha da ficha, que avisa quando a campanha é de outro sistema.",
          "Uma ficha de um sistema que esta versão não conhece não vira mais Universal: abre só para leitura, com o aviso, e nada é gravado por cima dela. Numa página sem as regras de Ordem, o bloco de Ordem da ficha passa a ser preservado, em vez de sumir.",
          "Os cartões do painel da mesa e a lista do combate são feitos pelo sistema de cada ficha; uma ficha de sistema desconhecido mostra só a identificação, sem números inventados.",
        ],
        "Visual": [
          "Escolha do sistema com rádios e a capa de cada sistema, e o painel do sistema da campanha, no Legacy e no Modern20, também no celular.",
        ],
        "Técnico": [
          "Registro central dos sistemas e das capacidades de cada um, nos dois lados: js/sistemas.js (abas e bloco da ficha, motor, resumo para a mesa, ferramentas e mecânicas de campanha) e backend/Sistemas.gs (o mesmo registro, as regras de compatibilidade e as portas). Os dois dizem o mesmo — um teste confere.",
          "Servidor separado em núcleo (Dados.gs, Codigo.gs, Campanhas.gs, Sistemas.gs) e um arquivo por sistema: Ordem.gs (resumo de recursos, ajuste de PV/PE/SAN/PD, condições e efeitos por turno, Hexatombe, Hacking, Perigos e Sincronia, que saíram de Codigo.gs e Campanhas.gs), Oblivio.gs e Universal.gs. Uma ferramenta de outro sistema responde outro_sistema; um arquivo de sistema ausente não derruba o núcleo. A função sistemaDaFicha, que estava duplicada em Codigo.gs, ficou uma só.",
          "Site no mesmo critério: as telas de Ordem foram para js/ordem/telas/ e as de Oblívio para js/oblivio/telas/; js/paginas/ ficou com as telas da plataforma e as seções de ficha comuns. Modelo da ficha, página da ficha, criação, painel da mesa e campanha perguntam ao registro em vez de testar \"ordem\" ou \"universal\".",
          "Regras de compatibilidade explícitas, só para registros antigos: ficha sem tipoFicha é Universal; campanha sem sistema é Ordem Paranormal, ou Oblívio se a mesa da v3.0 estava ligada nela — e o sistema fica escrito ao salvar as configurações. Campanha nova sem sistema é recusada. O sistema mora no dadosJson da campanha: nenhuma aba ou coluna nova, nenhum setupRama().",
          "Atualizar o backend: criar Sistemas.gs, Ordem.gs e Universal.gs; trocar Codigo.gs, Campanhas.gs e Oblivio.gs; nova versão da implantação; depois o site (pastas js/ordem/telas/ e js/oblivio/telas/ e todas as páginas). Documentação: docs/SISTEMAS.md.",
          "Testes: 1719 backend (também com o serviço avançado; testes/sistemas-backend.js novo), 3422 regras, 57 registro e pastas, 494 Oblívio, 252 tema, 249 frontend, 213 CRIS, 188 criaturas, 89 feedback, 55 dados, 40 editor de imagem, 19 coordenação — todas passando. Verificado no navegador com o backend simulado (não numa implantação real).",
        ],
      },
    },
    {
      versao: "3.0.0",
      codinome: "FAROL",
      data: "28/10/2026",
      mudancas: {
        "Adicionado": [
          "Oblívio, um sistema completo dentro do R.A.M.A.: em Personagens → Adicionar, escolha Oblívio (agora cada sistema aparece com a capa do livro ao lado do nome). A ficha é de Oblívio do começo ao fim — nunca vira Universal — e as fichas que você já tem não mudam.",
          "Criação guiada em 8 etapas: Persona, Papel (os cinco, com a Habilidade Principal), 10 pontos de Atributo, Conhecimentos Especializados (3 do Papel e mais metade da Mente), o limite de Estresse distribuído nas cinco regiões do corpo (com sugestão), equipamento inicial com espaços e requisitos, Motivação (escolhida ou rolada) e revisão com o que ainda falta.",
          "O corpo da Persona: Torso, braços e pernas, cada um com o seu Estresse, numa figura e numa lista. Região esgotada não pode ser arriscada; o Torso esgotado deixa Fora de Ação; próteses, Aprimorar o Corpo e Ir Além (Sobrecarga) para quem joga com menos regiões.",
          "Testes de Conhecimento em 1D20 com a Zona de Acerto do livro (Reduzida, Normal, Aumentada), especialização, ajuda, Utensílio, Plano de Contingência e disputa. Coragem com os cinco usos (Aumentar Atributo, Aumentar Extremo, Comprar Sucesso, Recuperar Estresse, Reduzir Extremo), recompensas e perda — e recalcular a ficha nunca devolve o que foi gasto.",
          "Ataque com os dados presos às regiões ANTES de rolar: cada clique numa região é um dado (até 5). Depois de rolar, o ataque fica pendente enquanto há escolha — comprar sucesso, aumentar o Extremo, Dar uma Mãozinha, Empunhadura, Corte Relâmpago — e só “Concluir” põe o Estresse das falhas em cada região e calcula o dano. A Proteção do alvo tem a completa e a restante, com o desgaste somando entre atacantes; Mirar mira uma região.",
          "Todas as habilidades dos cinco Papéis e as Gerais, com limites por rodada, cena, Descanso, Partida e Missão. Inventário com o catálogo do livro, espaços, carregar por região, Duráveis que absorvem Estresse, recarga, as 15 modificações e Fabricar (teste de Saber, Recursos e Kit de Reparos). Mazelas, Fora de Ação (a terceira vez na Missão mata), Fardos, Descanso com Fogueira e Ração, Missão e progressão.",
          "A mesa da Testemunha: na campanha, ligue Oblívio em Configurações → Mecânicas opcionais. A aba Oblívio conduz Missão, Partida, cenas (Combate, Descanso, Interação, Tensão) com a Ordem de Ação, turnos e rodadas, as fileiras (a posição é o alcance), o Farol e a Escuridão, os encontros com as 18 Ameaças (ataques, dano, derrota, retornos e os comportamentos de cada uma) e a exploração de Buracos, com todas as tabelas do livro.",
          "Jogando numa campanha, a ficha anda no tempo da mesa: fim de turno, de rodada e de cena chegam sozinhos; o ataque escolhe a Ameaça do encontro; uma habilidade num aliado é aplicada pela mesa, sem abrir a ficha dele para você; e quando uma Ameaça acerta, você escolhe na ficha a região (e o Durável) que recebe.",
        ],
        "Melhorado": [
          "Os cartões da mesa mostram, numa Persona de Oblívio, o Papel, o Estresse por região, Coragem, Mazelas, Fora de Ação na Missão, Proteção, Velocidade, Dano e Fôlego, com “Esconder status dos jogadores” valendo como sempre.",
        ],
        "Visual": [
          "Capa de sistema: um pequeno volume de livro ao lado do nome do sistema, na escolha do tipo de ficha, no topo da ficha de Oblívio e na criação guiada — no Legacy e no Modern20. Sistema sem capa ganha uma lombada com o nome, nunca uma capa inventada.",
          "Telas de Oblívio no Legacy e no Modern20, também no celular. Estresse e Coragem têm cor própria no editor de temas de uma ficha de Oblívio.",
        ],
        "Técnico": [
          "Ficha no schema 24 (`tipoFicha: \"oblivio\"`, bloco `oblivio`); uma aba anterior recusa a ficha em vez de descartar o bloco. Nada é convertido. Motor puro em js/oblivio/ (catálogo, Ameaças, Buraco, regras, combate, mesa, habilidades), copiado fielmente em backend/Oblivio.gs (gerado por testes/gerar-oblivio-gs.js). Cada ação tem id de operação e não se aplica duas vezes.",
          "Backend: arquivo novo backend/Oblivio.gs com ler_oblivio, salvar_oblivio e oblivio_operar; aba CAMPANHA_OBLIVIO. O servidor confere quem age e onde: a Testemunha grava a mesa e avança o tempo; um jogador age só pela Persona que pode editar, e os alvos têm de ser fichas de Oblívio da mesma campanha; os jogadores recebem só a vista deles. Atualizar Dados.gs, Codigo.gs e Campanhas.gs, criar o Oblivio.gs, rodar setupRama() uma vez e criar uma versão nova da implantação.",
          "Regras com página impressa e do PDF, divergências do livro registradas como interpretações (não erratas) — várias viram ajuste da mesa — e as lacunas do PDF: docs/OBLIVIO.md.",
          "Testes: 494 do motor em testes/executar-oblivio.js; 1667 backend (também com o serviço avançado; testes/oblivio-backend.js); 3398 regras (7 novos: a ficha de Oblívio no modelo, gravação e importação), 252 tema, 249 frontend, 213 CRIS, 188 criaturas, 89 feedback, 55 dados, 43 pastas, 40 editor de imagem, 19 coordenação — todas passando. Verificado no navegador com o backend simulado (não numa implantação real).",
        ],
      },
    },
    {
      versao: "2.50.0",
      codinome: "OUVIDORIA",
      data: "27/10/2026",
      mudancas: {
        "Adicionado": [
          "Feedback: no menu do agente (os três pontos ao lado do seu nome, em toda página), envie uma sugestão de melhoria, relate um bug ou deixe outra opinião sem sair do site. A mensagem chega a um canal da equipe do R.A.M.A. no Discord.",
          "No relato de bug aparecem, opcionais, os passos para reproduzir, o comportamento esperado e o observado. A versão do site e a página de onde você escreveu (por exemplo, “Ficha — Inventário”) vão junto; a data e a hora também.",
          "Você escolhe se o seu nome aparece na mensagem. Sem marcar, ela chega como Anônimo — e nada da sua ficha, das suas campanhas ou da sua conta vai junto.",
        ],
        "Melhorado": [
          "Escolher um item num menu devolve o foco ao botão do menu: quem usa o teclado continua de onde estava quando a janela aberta por ele fecha.",
        ],
        "Visual": [
          "Os itens do menu do agente ganharam ícones (Perfil, efeitos, Feedback e Sair), no Legacy e no Modern20.",
        ],
        "Técnico": [
          "Ação nova `enviar_feedback`, em arquivo novo (`backend/Feedback.gs`), anunciada ao núcleo por `rotasDoFeedback()`. O endereço do webhook mora só na propriedade do script `RAMA_FEEDBACK_WEBHOOK`; o navegador nunca fala com o Discord. Sem a propriedade, a ação responde `feedback_indisponivel`.",
          "O servidor confere tudo de novo: sessão, categoria, tamanhos (texto grande é recusado, nunca cortado), menções desarmadas (`allowed_mentions` vazio) e só responde sucesso quando o Discord confirma a mensagem (`?wait=true`). Freio por conta (um a cada 30 s, 8 por hora) e do canal (60 por hora) no CacheService, com a trava só pelo instante de contar; envio que falha não conta, e o mesmo id de operação não posta duas vezes. Nada é gravado na planilha.",
          "Testes: 108 novos no backend (1617), com o Discord simulado; 89 em `testes/executar-feedback.js` (validação, pedido, página de origem, um envio por vez, mensagens, limites iguais aos do servidor, costura com o site).",
        ],
      },
    },
    {
      versao: "2.49.2",
      codinome: "ARAUTO",
      data: "27/10/2026",
      mudancas: {
        "Adicionado": [
          "Depois de uma atualização, a primeira página que você abre mostra o histórico de versões, com a versão nova aberta e as anteriores recolhidas. Aparece uma vez por versão em cada aparelho; depois, o histórico continua no número da versão, no rodapé.",
        ],
        "Alterado": [
          "O Legacy volta a ser o estilo padrão de quem ainda não escolheu. O Modern20 continua à escolha no editor de temas do Perfil, e quem já salvou uma escolha fica com ela. No editor, o Legacy agora vem primeiro.",
          "Nova política de versão, a partir dos próximos lançamentos: MAJOR passa a marcar um marco do R.A.M.A. — uma transformação da plataforma ou da experiência, quebrando compatibilidade ou não —, MINOR continua sendo funcionalidade, módulo ou expansão, mesmo grande, e PATCH, manutenção e refino. As versões já publicadas ficam com o número que receberam.",
        ],
        "Visual": [
          "O histórico de versões mostra a natureza de cada lançamento: o selo “Marco” nas majors, “Destaque” nas minors que trazem uma expansão importante e “manutenção” ao lado da data nas patches. Uma linha no topo explica os três.",
        ],
        "Técnico": [
          "`RAMAInterface.PADRAO` e `PREFERENCIAS_PADRAO.estiloInterface` (Codigo.gs) passam a `legacy` — atualizar o Codigo.gs e criar uma versão nova da implantação; sem `setupRama()`. O aviso de versão guarda a última vista em `rama.versao.vista` (por aparelho), abre pela casca em `RAMAApp.iniciar` e não aparece na ficha embutida no combate nem sem armazenamento local.",
          "Versionamento: a política inteira (critérios, o que não conta, o destaque) mora só no comentário de js/versao.js; o README resume. Campo opcional `destaque: true`, aceito só numa minor; `RAMAVersion.tipo`, `destaque` e `comparar` derivam a classe do número, sem campo novo nos registros antigos. A versão pública continua sem mover `schemaVersion`, `versaoFormato` ou o formato de armazenamento.",
          "Testes: 252 tema (8 novos), 3362 regras (26 novos de versionamento: comparação número a número, classe, destaque e registros antigos intactos), 1509 backend, com os casos de padrão invertidos para o Legacy.",
        ],
      },
    },
    {
      versao: "2.49.1",
      codinome: "RECATO",
      data: "27/10/2026",
      mudancas: {
        "Alterado": [
          "A aparência mora num lugar só: o lápis ao lado do avatar, no Perfil, abre o editor com tema, estilo da interface e efeito de tela antiga. Exibição deixou de repetir “Sistema”, “Outros temas…” e “Trocar estilo…” e ficou só com o tamanho da interface.",
          "O efeito de tela antiga virou um interruptor logo abaixo da opção Legacy no editor. Ele segue o editor: mostra na hora, “Salvar tema” guarda e “Cancelar” desfaz. A miniatura do Legacy perde as linhas quando o efeito está desligado.",
        ],
        "Técnico": [
          "O efeito continua sendo deste aparelho (`rama.pref.efeitos`): mudar só ele não faz pedido nenhum ao servidor. `RAMAApp.previaEfeitos` mostra sem gravar; o atalho “Ligar/Desligar efeitos” do menu da conta continua. Só o site muda, sem nova implantação do Apps Script.",
          "Testes: 244 tema (11 novos).",
        ],
      },
    },
    {
      versao: "2.49.0",
      codinome: "ANVERSO",
      data: "27/10/2026",
      mudancas: {
        "Adicionado": [
          "Modern20, a nova identidade visual do R.A.M.A.: uma ferramenta de mesa sóbria e confortável para sessões longas, com letra de leitura, números grandes e comparáveis, cantos leves, superfícies bem separadas e sombra só no que flutua. É o estilo padrão de quem ainda não escolheu.",
          "Estilo da interface no editor de temas do Perfil (o lápis ao lado do avatar, ou “Outros temas…” / “Trocar estilo…”): Legacy ou Modern20, cada um com uma miniatura e o selo “Selecionado”. Escolher mostra a prévia na página inteira; Salvar grava na conta, Cancelar volta ao estilo de antes.",
          "A escolha é da conta: vale em todas as páginas, em qualquer aparelho, e já abre no estilo certo. Cada pessoa vê o próprio estilo — inclusive nas fichas compartilhadas, nas campanhas e na ficha embutida no combate.",
        ],
        "Alterado": [
          "O visual de antes continua inteiro como Legacy: fonte pixel, caixa-alta, traço fino e efeito de tela antiga, exatamente como na v2.48.4.",
          "Estilo e cores são coisas separadas: Claro, Escuro, Sistema, os temas personalizados e o tema próprio de cada ficha valem nos dois estilos, e trocar de estilo não regrava nem converte tema nenhum. Os temas de dados seguem à parte.",
          "Trocar de estilo com a página aberta não perde nada: janelas e menus abertos continuam abertos, o que foi digitado fica, a ficha, a aba, os filtros e a rolagem continuam onde estavam. Nada é salvo na ficha e nenhuma ação de campanha é disparada.",
        ],
        "Visual": [
          "Modern20 em todas as telas: cabeçalho numa barra só (seções na mesma linha da marca; no celular, no menu ☰), abas sublinhadas, filtros segmentados, painéis com título no cabeçalho, janelas com canto e sombra (folha que sobe de baixo no celular), avisos e notificações de rolagem em cartão, estados vazio e de carregamento mais leves.",
          "Na ficha: atributos e números com algarismos de largura fixa; PV, PE, SAN e PD com a cor de cada recurso no traço de cima e o nome escrito; valores calculados com cara de resultado, campos editáveis com cara de campo; perícias de Ordem como tabela de leitura rápida. A aba Regras mantém categorias, busca e filtro.",
          "Na mesa e no combate: recursos com ponto colorido e barra, a vez marcada pela cor de destaque, traço grosso e o texto “Vez de…”, condições e pendências mais legíveis.",
        ],
        "Técnico": [
          "`js/interface.js` (no `<head>`, depois de `tema.js`) põe `data-interface` no `<html>` antes da primeira pintura, com cache por conta em `rama.interface.<id>`; `auth.js` sincroniza com a sessão. Salvar é otimista e honesto: um pedido por vez, só a última escolha vale, falha volta ao estilo da conta; servidor anterior à v2.49 deixa a escolha só no aparelho (estado `local`).",
          "As folhas do Legacy não mudaram. O Modern20 mora em `css/modern20/`, uma folha par de cada uma, carregada logo depois dela e presa a `:where(:root[data-interface=\"modern20\"])` — sem `!important` e sem regra solta (testes/executar-tema.js confere). Os tons `--m20-*` são misturas dos papéis do tema, recalculadas em cada contexto com tema próprio. Única adição de estrutura: `data-recurso` no recurso da ficha de Ordem.",
          "Backend: `Codigo.gs` aceita, devolve e valida `preferencias.estiloInterface` (`legacy` | `modern20`, padrão `modern20`). Sem coluna nova e sem `setupRama()`. Inventário de telas, arquitetura e verificação em docs/INTERFACE.md.",
          "Testes: 3328 regras, 249 frontend, 233 tema (46 novos: preferência e isolamento das folhas), 1509 backend (11 novos), e as demais suítes. O Legacy foi comparado com a v2.48.4 servida lado a lado: estilos calculados idênticos, elemento a elemento, nas 10 abas da ficha de Ordem, nas 8 da universal, em Personagens e nas abas da campanha.",
        ],
      },
    },
    {
      versao: "2.48.4",
      codinome: "LISTRA",
      data: "27/10/2026",
      mudancas: {
        "Visual": [
          "O histórico de versões ficou mais fácil de ler: cada categoria tem uma etiqueta com cor própria (verde para Adicionado, azul para Alterado, amarelo para Corrigido, vermelho para Removido, cinza para Técnico), uma faixa lateral e a quantidade de itens; as mudanças viram uma lista com marcadores e espaço entre elas, numa largura confortável de leitura.",
          "Nomes de código entre crases aparecem destacados, como `OP.CATEGORIAS`, em vez de mostrar as crases.",
        ],
        "Técnico": [
          "`abrirChangelog` (js/app.js) monta o texto com nós de texto e `code`, sem innerHTML; estilos novos em css/layout.css, só com variáveis de tema. Só o site muda.",
        ],
      },
    },
    {
      versao: "2.48.3", codinome: "PRATELEIRA", data: "27/10/2026",
      mudancas: {
        "Alterado": [
          "A aba Regras das fichas de Ordem foi reorganizada em sete categorias temáticas — Personagem e progressão; Rituais e paranormal; Combate e sobrevivência; Poderes e trilhas; Aliados e vínculos; Exploração e transporte; Hexatombe e desafios — no lugar das três gavetas (Configurações da ficha, Regras opcionais, Regras de mesa). Cada categoria abre e fecha e mostra quantas regras tem e quantas estão ligadas; na primeira vez só Personagem e progressão vem aberta, e depois vale o que você abriu. “Expandir categorias” e “Recolher categorias” mexem em todas de uma vez.",
          "Cada cartão mostra, discretamente, a fonte e se a regra é configuração da ficha, muda a ficha ou é regra de mesa. A explicação longa no alto virou uma orientação curta.",
        ],
        "Adicionado": [
          "Busca “Buscar regra…” (nome, resumo e fonte, sem diferença de acento) e filtro Todas / Ligadas / Desligadas. Com filtro, só aparecem as categorias com resultado, abertas enquanto você procura, com a contagem do que está exibido; sem resultado, um botão limpa tudo. Limpar a busca devolve as categorias como estavam.",
        ],
        "Técnico": [
          "Registro único `OP.CATEGORIAS` em js/ordem/opcionais.js (`categoriaDe`, `natureza`, `categorizar`; regra sem categoria vai para “Outras regras”). Busca, filtro e aberturas são estado de tela por ficha: escondem e mostram cartões sem redesenhar, sem marcar a ficha como alterada e sem salvamento. Ligar uma chave mantém busca, filtro, categorias, cartões abertos, rolagem e foco (`data-foco` na chave; com o cartão fora do filtro, o foco vai para o filtro). Nenhuma regra, chave gravada ou efeito mudou; só o site muda. Testes: 3307 regras (novos: cada regra numa categoria só, ordem, “Outras regras”, natureza) e as demais suítes passando; verificado no navegador com o backend simulado: categorias e contagens, busca com e sem acento, filtro, estado vazio, restauração das aberturas, ligar e desligar (inclusive em “Ligadas”), foco e rolagem, ausência de requisições ao só organizar, ficha em leitura, desktop e celular.",
        ],
      },
    },
    {
      versao: "2.48.2", codinome: "DISJUNTOR", data: "27/10/2026",
      mudancas: {
        "Alterado": [
          "As mecânicas do Arquivos Secretos 5 que apareciam em toda ficha de Ordem agora são regras opcionais, desligadas por padrão, na aba Regras: “Poderes de Transmissão” (a seção Sino de Transmissão e os cinco poderes de Transmissão) e “Benefícios recebidos de aliados” (a seção Recebido de aliados). Desligadas, as seções somem, os poderes de Transmissão não podem ser escolhidos nem funcionam e os bônus recebidos saem das contas.",
          "Desligar não apaga nada: o Sino, os portadores, a sincronia e os benefícios registrados ficam guardados — a aba Regras avisa — e voltam ao religar. Quem tem Aura de Confiança, Parede de Carne ou Dead Man Switch continua usando o próprio poder.",
        ],
        "Técnico": [
          "Chaves `poderesDeTransmissao` e `beneficiosDeAliados` em js/ordem/opcionais.js; `regraLigada`, `dadosGuardados` e `MOTIVOS` em js/ordem/arquivo5.js; os poderes de Transmissão pedem `comRegra`. O servidor (sincronia_operar) recusa com `sem_sincronia`/`regra_desligada` se qualquer das duas fichas estiver com a regra desligada — atualizar Campanhas.gs e criar uma versão nova da implantação; sem `setupRama()`. Fichas criadas na v2.48.0 com esses dados precisam ligar as regras para voltar a usá-los. Testes: 3290 regras e 1498 backend (também com o serviço avançado), as demais suítes passando; verificado no navegador com o backend simulado (desligado por padrão, ligar, recarregar, desligar).",
        ],
      },
    },
    {
      versao: "2.48.1", codinome: "AMÁLGAMA", data: "27/10/2026",
      mudancas: {
        "Alterado": [
          "Os poderes de Intenção agora ficam em “Poderes paranormais” na biblioteca de habilidades, ao lado dos de Transmissão — a aba própria deles saiu. As duas manifestações aparecem depois dos elementos, com os elementos que unem no título: Transmissão (Conhecimento + Energia) e Intenção (Sangue + Conhecimento). O cartão diz “Poder paranormal · Intenção”, e os filtros de elemento e de tipo tratam os dois como poderes paranormais.",
          "A forma de obter cada um não mudou: Transmissão continua em Transcender, com o Sino confirmado; Intenção continua concedida pela mesa na seção Intenção da aba Habilidades (contato com a Coroa de Espinhos), sem Transcender nem afinidade.",
        ],
        "Técnico": [
          "Intenção entrou em `C.MANIFESTACOES` (elementos Sangue e Conhecimento); a aba `paranormais` da biblioteca junta `PODERES_PARANORMAIS` e `PODERES_INTENCAO` por manifestação, e a lista de Intenção continua separada para não entrar em Transcender. Só o site muda. Testes: 3276 regras (novos: manifestação, Transcender recusado para Intenção, seção e filtros) e as demais suítes passando; verificado no navegador com o backend simulado.",
        ],
      },
    },
    {
      versao: "2.48.0", codinome: "SINTONIA", data: "27/10/2026",
      mudancas: {
        "Adicionado": [
          "Arquivos Secretos 5 (v1.0) inteiro no sistema, com fonte e página em tudo: as origens Ufólogo e Funcionário de Beira de Estrada; nove poderes de classe, três gerais e três paranormais (Ácido Corrosivo, Dead Man Switch, Paralinguística Ampliada); a trilha Criptologista do Oculto; nove regalias de veículo; seis itens; dez ameaças com as quatro variações do Hospedeiro Parasitado e a forma monstruosa dos Doppelgangers; e o gerador de funcionários da TV Varminho na biblioteca de criaturas.",
          "Transmissão como manifestação paranormal (Conhecimento + Energia): filtro e etiqueta na biblioteca de criaturas e cinco poderes de Transmissão. Eles pedem a conexão com o Sino de Transmissão, registrada na ficha e confirmada pelo mestre, e só funcionam com outro portador marcado. Na Sincronia Conectiva, gastar PE de um aliado ou assumir o dano dele passa pelo servidor, que confere o consentimento das duas fichas, a campanha e o recurso — e nunca cobra duas vezes a mesma operação. SAN fica de fora, como no livro.",
          "Selos do Criptologista: fabricar no interlúdio (2 por ação, mais com a trilha), máximo pela Presença, autoria gravada no selo e “Usar ritual” com o selo — teste de uso com a DT certa (Caligrafia Eficiente, Selo Supremo), sem a base de PE e consumindo exatamente uma unidade.",
          "Perigos complexos como terceira mecânica opcional da campanha (Configurações → Mecânicas opcionais): Explosão em Contagem Regressiva, Fuga de Horda, Navio Naufragando, Prédio Ocupado e Chuva de Sangue. O mestre cria instâncias que continuam entre sessões, com rodadas, uma ação por personagem, sucessos, falhas e um registro que separa dano de perda de recurso; o jogador vê só os perigos em que está. Ligar os perigos não liga Hexatombe nem Hacking.",
        ],
        "Alterado": [
          "Veículos (Veículos Operacionais): tanque até 10 dados com a Conversão de Combustível, tabela de velocidade da Indução Forçada, nitro uma vez por cena, imunidade a eletricidade da Vedação Hermética, +5 na Defesa dos ocupantes com a Gaiola, regalia extra do Apaixonado por Veículos e o +2 na Defesa da Direção Defensiva.",
          "Efeitos com bônus ou penalidade em dados podem ser invertidos pelo Ruído de Comunicação até o fim da cena; itens do AS5 só dão benefícios quando empunhados, vestidos ou usados — nunca só por estarem na mochila.",
        ],
        "Técnico": [
          "Ficha no schema 23 (`ordem.arquivo5`, `invertido` no efeito, `selo`/`pecas`/`modoSkate` no item, regalia `extra`); uma aba anterior recusa a ficha em vez de descartar os campos. Módulos novos: js/ordem/arquivo5.js, js/ordem/perigos.js (copiado em Campanhas.gs), js/paginas/ficha-arquivo5.js e js/paginas/campanha-perigos.js. Backend: ações ler_perigos, salvar_perigos e sincronia_operar; aba CAMPANHA_PERIGOS — atualizar Dados.gs, Codigo.gs e Campanhas.gs, rodar setupRama() uma vez e criar uma versão nova da implantação. Retratos das ameaças do AS5 são provisórios (assets/criaturas/as5). “Rastrear Trilha Digital” ficou fora, por pedido; as leituras de trechos ambíguos estão em docs/ORDEM-REGRAS.md como interpretações, não erratas.",
          "Testes: 3260 regras, 1497 backend (também com o serviço avançado; 30 novas em testes/as5-backend.js), 188 criaturas, 213 CRIS, 249 frontend, 187 tema, 55 dados, 43 pastas, 40 editor de imagem, 19 coordenação — todas passando. Verificado no navegador com o backend simulado (não numa implantação real): teoria do Ufólogo, Meditação, uso de selo com clique duplo, perigo do Navio de ponta a ponta, vista do jogador, filtro de Transmissão, gerador da Varminho e a tela no celular.",
        ],
      },
    },
    {
      versao: "2.47.0", codinome: "COMUTADOR", data: "27/10/2026",
      mudancas: {
        "Alterado": [
          "Hexatombe e Hacking passaram a ser mecânicas opcionais de cada campanha: desligadas, as abas não aparecem para ninguém — nem para o mestre, que antes as via em toda campanha. Campanhas novas começam com as duas desligadas; as que já usavam continuam com elas.",
        ],
        "Adicionado": [
          "Configurações da campanha ganhou o painel “Mecânicas opcionais”, onde o mestre liga e desliga o Hexatombe (Arquivos Secretos 2) e o Hacking (Arquivos Secretos 4). Desligar não apaga nada: ao ligar de novo, dia, equipes, cenas e diário voltam como estavam. A mudança chega sozinha às janelas abertas dos jogadores; quem estava na aba que sumiu vai para a Visão geral, e quem estava em outra aba não perde o que estava fazendo.",
        ],
        "Técnico": [
          "Só o site muda: o interruptor é o `ativo` que cada mecânica já guardava (CAMPANHA_HEXATOMBE, CAMPANHA_HACKING), gravado por salvar_hexatombe e salvar_hacking, que conferem que é o mestre. `definirAtivo` nos módulos das duas abas; `ctx.definirMecanica` troca só a tira de abas. As regras das fichas (Participação no Hexatombe e as outras) continuam escolhidas por ficha. Verificado no navegador com o backend simulado: padrão desligado, ligar e desligar pelas Configurações e pela aba, cancelar a confirmação, dados preservados, propagação para a jogadora e recusa a quem não é mestre.",
        ],
      },
    },
    {
      versao: "2.46.0", codinome: "ENXUTO", data: "26/10/2026",
      mudancas: {
        "Performance": [
          "A ficha não se redesenha mais inteira a cada clique. Ela é montada em cinco partes (topo, avisos, bloco de atributos e recursos, abas e seção aberta) e uma mudança troca só as que dependem dela: Dano, Cura, Nova cena, condições e trocar de aba deixaram de refazer o cabeçalho e o resto da página. Com a aba Perícias aberta, Dano e Cura passaram de 133 ms para 113 ms de trabalho no navegador; trocar três abas, de 95 ms para 56 ms (medido nesta máquina, com uma ficha de Ordem completa). Foco, seleção, texto ainda não confirmado, rolagem e recolhíveis abertos ficam como estavam — antes, um redesenho fechava o que estava aberto.",
          "As regras de Ordem calculam uma vez por desenho. A progressão, os modificadores e o resultado da ficha eram refeitos — e a ficha serializada — centenas de vezes por desenho; agora são reaproveitados dentro dele (624 → 4 serializações num desenho da aba Perícias). Os valores e as explicações são os mesmos.",
          "O salvamento automático junta mais e nunca adia para sempre: espera 800 ms (antes 400) e manda em até 4 s desde a primeira alteração pendente, mesmo digitando sem parar (antes, um texto contínuo ficava só na tela até a pessoa parar). Uma alteração que volta ao que o servidor já tem não grava. Em sequências reproduzíveis de edição, 37 gravações viraram 21. “Salvar agora”, fechar a aba e mudar de aba continuam mandando na hora.",
          "Abas do mesmo navegador dividem as consultas. Duas abas com a mesma campanha aberta faziam cada uma a sua pergunta de sincronização; agora uma pergunta e as outras recebem a resposta na hora (14 → 8 perguntas por minuto com duas cópias da mesa). O mesmo vale para a conferência de acesso de uma ficha compartilhada. Só leituras são divididas, nunca gravações, e só entre abas da mesma conta; nenhuma credencial passa entre as abas.",
          "O backend lê menos a planilha: a linha da ficha é lida uma vez por requisição, o salvamento só confere a campanha quando ela muda, e a ficha sem compartilhamentos não varre a aba de acessos. Com o serviço avançado do Google Sheets ligado (opcional, ver docs/PERFORMANCE.md), as leituras de várias abas vêm numa viagem só: no simulador, listar personagens caiu de 19 para 2 viagens, abrir uma campanha de 30 para 7, e a soma dos 33 cenários de 470 para 218. Sem o serviço, tudo funciona pelo caminho de sempre (470 → 442).",
        ],
        "Técnico": [
          "Ficha em regiões (`atualizar(regioes)` em js/paginas/ficha.js) com `.ficha__regiao { display: contents }`; ciclo de cálculo (`RAMAOrdemRegras.ciclo`, `RAMAOrdemProgressao.abrirCiclo`) reaproveitado por identidade e marca, sem serialização e sem cache entre desenhos; js/coordenacao.js (`RAMACoordenacao`, BroadcastChannel `rama.coordenacao.v1`, chave + conta, espera de 6 s, sem eleição de líder) usado por js/sincronia.js e pela vigia da ficha; `DEBOUNCE_MS` 800 e `DEBOUNCE_MAXIMO_MS` 4000; `RAMAMedicao` (js/util.js) com contadores locais.",
          "Backend: `lerFaixasEmLote` e `preCarregar` em Dados.gs com `Sheets.Spreadsheets.Values.batchGet` quando o serviço existe (faixas abertas, células vazias completadas, conferência de quantidade, ordem e aba, guarda de datas, erro de configuração em `console.error` e passageiro em `console.warn`, volta ao `getValues` pelo resto da execução; `RAMA_SHEETS_API = 0` desliga); `abasDaAcao` em Codigo.gs; marca do índice e contagem de compartilhamentos no CacheService (só erra para o lado de negar). Diagnóstico ganha `lotes`, `preCarregadas` e `loteFalhou`. Sem coluna, aba ou formato novo: atualizar Dados.gs, Codigo.gs e Campanhas.gs e criar uma versão nova da implantação; `setupRama()` não é necessário.",
          "Testes: suíte do backend inteira nos dois caminhos (1467 verificações com e sem o serviço avançado); testes/lote-backend.js (equivalência registro a registro e as voltas ao caminho padrão); testes/executar-coordenacao.js (19); salvamento e ciclo de cálculo em executar-frontend.js e executar-cris.js. Ferramentas novas: testes/servidor-local.js, testes/medir-interface.js, testes/medir-salvamento.js e opções `--servico-avancado`, `--backend` e `--rastro` em testes/medir.js. Os números acima são do simulador e do navegador local — nenhum veio de uma implantação real.",
        ],
      },
    },
    {
      versao: "2.45.0", codinome: "BALUARTE", data: "26/10/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha universal, o painel Defesa ganhou “+ Campo” no modo edição: crie campos com nome e valor próprios (Armadura, CA, Reflexo…), renomeie e remova. DT, Esquiva, Bloqueio e Resistência também podem sair da tela — o valor fica guardado e volta pelo mesmo “+ Campo”.",
        ],
        "Técnico": [
          "`defesa.campos` ([{ id, nome, valor }], até 30) e `defesa.ocultos` (chaves dos quatro de sempre). Sincronização casa os campos pelo id. Ficha no schema 22. Só o site muda. Testes: 7 novos (normalização, ficha antiga, exportar e importar, sincronização); verificado no navegador: criar, remover com confirmação, esconder e restaurar, salvar e recarregar.",
        ],
      },
    },
    {
      versao: "2.44.0", codinome: "CHAVEIRO", data: "08/10/2026",
      mudancas: {
        "Adicionado": [
          "Compartilhar fichas com outras contas, pelo menu de três pontos da ficha (“Compartilhar…”): busca por nome ou usuário, várias pessoas de uma vez, Editor ou Leitor para cada uma, troca de papel e remoção. A janela trabalha num rascunho — Cancelar não muda nada, e Salvar confirma no servidor.",
          "Editor altera a ficha ORIGINAL, pelo mesmo salvamento, revisão e conciliação do dono. Leitor abre a ficha só para consulta: sem modo Edição, campos só de leitura, e qualquer controle que mexeria na ficha é desfeito com aviso. Os dois podem “Copiar para minha biblioteca”.",
          "Aba “Compartilhados comigo” na página de personagens, com nome, retrato, sistema, dono e papel de cada ficha recebida, busca e filtros por sistema e acesso, abrir a original e copiar. A busca e os filtros de cada aba ficam como estavam ao trocar de aba.",
          "A ficha aberta mostra de quem ela é e com que acesso está aberta, e percebe mudanças: traz a versão gravada por outra pessoa, para de gravar se o acesso de Editor virar Leitor (o que não subiu fica na tela, sem ir para a original) e avisa quando o acesso acaba.",
        ],
        "Técnico": [
          "Nova aba PERSONAGENS_ACESSOS (setupRama). A resolução de acesso virou capacidades (ler, editar, copiar, gerenciar, dono), somando as portas: dono, mestre da campanha e compartilhamento. personagemAcessivel() exige editar por padrão; leituras pedem leitura; rolagem, ajuste e efeito da mesa continuam só de dono ou mestre. Ações novas: listar_compartilhamentos, salvar_compartilhamentos (com versão da lista), listar_compartilhados_comigo, acesso_personagem e copiar_personagem (com id de operação). Excluir a ficha encerra os compartilhamentos.",
          "Copiar lê a original no servidor; a cópia é da conta que pediu, sem campanha, sem acessos, com o retrato, e o tema de dados conferido contra a coleção de quem copiou. Duplicar a própria ficha continua igual. O salvador para de insistir em sem_permissao e nao_encontrado, sem descartar o que está pendente.",
          "Testes: 100 novos no backend (papéis, recusas por chamada direta, conflito de versão, Editor e dono na mesma ficha, rebaixar, remover, cópia e retentativa, mestre e campanha, tema de dados, exclusão) e 14 no frontend. Verificado no navegador com o servidor simulado: compartilhar e cancelar, a aba recebida e os filtros, o Leitor sem nenhuma gravação, a atualização vinda do Editor, a revogação e o rebaixamento com alteração pendente, a cópia e o celular.",
        ],
      },
    },
    {
      versao: "2.43.0", codinome: "ÁBACO", data: "07/10/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha universal, a perícia pode ter uma fórmula para os dados, no lugar do dado do atributo: @FOR d6 usa o valor de FOR como quantidade; (@FOR/2 + 1)d6 + @INT usa metade dele mais um, e soma INT. Vale @SIGLA ou @{Nome do atributo}, + − × ÷, parênteses e piso, teto, arred, abs, min e max.",
          "O atributo vinculado ficou opcional: “Nenhum (só a fórmula)”. Com fórmula, você escolhe como os dados contam — somar todos, ou valer o maior (ou o menor) do primeiro grupo, que é o que decide crítico.",
          "Enquanto você digita, a ficha mostra a conta com os valores de agora (“3d6 + 2”) ou o erro, sem apagar o que foi escrito. No modo normal, o botão da perícia mostra o que ela rola; a rolagem mostra cada dado e a conta inteira. O ataque da arma usa a fórmula da perícia também.",
          "Renomear a sigla ou o nome de um atributo atualiza as fórmulas que o citam. Remover um atributo avisa quantas fórmulas o usam.",
        ],
        "Técnico": [
          "Motor de fórmulas em js/dados.js, sem eval: leitura com mensagens de erro, prévia, rolagem com a mesma soma de bônus, temporário e dados extras da rolagem do atributo. Limites: 200 caracteres, 12 dados, 100 por grupo, 1000 faces. A perícia ganhou `formula` e `contagem`, e `atributoId` aceita null. Ficha no schema 21. Só o site muda.",
          "Testes: 29 novos (leitura, prévia, erros, limites, soma, maior, menor, arredondamento, quantidade zero, dados extras, normalização, rolagem pela ficha, renomear atributo, validação, exportar e importar, sincronização). Verificado no navegador com uma ficha universal: perícia sem atributo, prévia e erro ao vivo, rolagem, salvar e recarregar, renomear a sigla.",
        ],
      },
    },
    {
      versao: "2.42.0", codinome: "FILEIRA", data: "07/10/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha universal, as perícias ganharam o mesmo “Ordenar” da ficha de Ordem: alfabética, maior bônus primeiro, menor bônus primeiro ou personalizada. A escolha fica guardada na ficha e vale no modo normal e no de edição.",
          "Na ordem personalizada, no modo edição, cada perícia tem uma alça para arrastar — ou, com o foco nela, ↑ e ↓. A primeira vez parte da ordem que estava na tela, e trocar para outra ordem e voltar não perde o que foi arrumado.",
        ],
        "Corrigido": [
          "A ordem alfabética das perícias da universal agora entende números: “Perícia 2” vem antes de “Perícia 10”.",
        ],
        "Técnico": [
          "`organizacao.pericias` ({ modo, arrumada }) na ficha; a ordem personalizada é a própria lista `pericias`, e o bônus comparado é o fixo + temporário que o botão mostra. Ficha no schema 20 (uma aba antiga perderia a marca e reordenaria por cima do arraste). Só o site muda.",
          "Testes: 9 novos no modelo (padrão, normalização, gravar e reabrir, exportar e importar, sincronização) e 9 na tela de arrastar, no lugar do que garantia que a universal não tinha ordem. Verificado no navegador com uma ficha universal: ordens, alça pelo teclado, salvar e recarregar.",
        ],
      },
    },
    {
      versao: "2.41.0", codinome: "PENHOR", data: "06/10/2026",
      mudancas: {
        "Adicionado": [
          "Ritual Barganha Insana (Morte, 3º círculo, 6 PE; completa, pessoal, você, instantânea), na biblioteca, na busca, nos filtros de Morte, 3º círculo e livro básico, e no aprendizado pelos mesmos caminhos dos outros rituais. Entra no livro básico sem página: ele não está em nenhum PDF disponível, e a ficha mostra “página não informada”.",
          "Usar o ritual, depois de pagar o custo, devolve os PV e os PE (PD com Jogando sem Sanidade) ao máximo efetivo e encerra as condições negativas — as do livro e morrendo, enlouquecendo, inconsciente e perturbado. Outros efeitos ficam; um efeito sem classificação que atrapalha aparece para você marcar. A Sanidade não é recuperada e nada temporário entra.",
          "A perda de 1d4 de Sanidade permanente fica pendente para o fim da cena, uma por conjuração. Ao trocar de cena, a ficha pede para rolar e aplicar; o painel de Condições mostra as pendências e tem “A cena terminou: resolver”. Cada perda tira do máximo da Sanidade, com a origem na conta, e a atual acompanha se ficar acima dele.",
        ],
        "Técnico": [
          "`ordem.barganhaInsana` (pendentes e resolvidas, por id), fora da lista de rituais: tirar o ritual não apaga nada. O 1d4 fica guardado na pendência assim que sai — recarregar, sincronizar ou repetir não sorteia de novo nem perde duas vezes. Com Jogando sem Sanidade, a conjuração é registrada sem perda (SAH p. 104). Ficha no schema 19; exportar e importar levam as pendências. Só o site muda.",
          "Testes: 31 novos (catálogo, filtros, aprendizado, custo, perda permanente, retentativas, Sem Sanidade e persistência); a importação do CRIS agora reconhece Barganha Insana no catálogo. Verificado no navegador: biblioteca, uso com morrendo e Abalado ativos, duas conjurações na mesma cena e a resolução no fim da cena.",
        ],
      },
    },
    {
      versao: "2.40.1", codinome: "FRISO", data: "06/10/2026",
      mudancas: {
        "Corrigido": [
          "Fundo dos temas de dados em linhas baixas (o histórico da campanha): quando a imagem, escalada pela altura, fica mais estreita que a linha, ela agora se repete nas laterais até preencher, em vez de deixar faixas de cor sólida dos lados. A repetição é só na horizontal — topo e base continuam alinhados, nada é cortado em cima ou embaixo e a imagem não deforma. Nas notificações, em que a imagem costuma ser mais larga que o cartão, nada muda.",
        ],
        "Técnico": [
          "`background-repeat: repeat-x` no fundo do tema (o véu continua sem repetir), em js/aparencia-rolagem.js. O comentário do contrato mudou em js/temas-dados.js e na cópia do Codigo.gs, sem efeito no servidor: atualizar o Codigo.gs é opcional, basta publicar o site. Kit (assets/dados/modelo/LEIA-ME.md) atualizado.",
        ],
      },
    },
    {
      versao: "2.40.0", codinome: "SILHUETA", data: "06/10/2026",
      mudancas: {
        "Adicionado": [
          "Temas de dados: o dado e o fundo das notificações de rolagem de cada personagem. A conta desbloqueia por código; cada ficha escolhe o seu no editor de tema da ficha, em “Tema dos dados”, com prévia do dado e da notificação. Um tema desbloqueado vale para todas as fichas da conta, ao mesmo tempo e sem gastar nada.",
          "No Perfil, o painel Recompensas com “Resgatar código” (código, confirmação, andamento, a recompensa com prévia e mensagens para código errado, encerrado, já usado e falha de conexão) e a coleção de temas de dados da conta.",
          "O dado padrão, sempre disponível, acompanha o tema efetivo da ficha — o próprio, o herdado da conta ou o do aparelho —, sem propriedade separada para mexer. Os temas desbloqueados têm imagem, camadas, fundo e cores próprios, que as cores da ficha não alteram.",
          "Na campanha, a rolagem de outro jogador aparece no canto, em qualquer aba, com o dado e o fundo do personagem que rolou; o histórico mostra cada rolagem com a aparência do momento em que foi feita. Ver o dado de outra pessoa não dá o tema a ninguém.",
          "Dois temas de exemplo (Modelo técnico e Sigilo Violeta) e o kit de modelo em assets/dados/modelo/, com o passo a passo para criar, exportar, registrar e liberar um tema.",
        ],
        "Melhorado": [
          "O dado entra ao lado do resultado na notificação, com o espaço reservado dos dois lados para o total continuar no centro; nome, expressão, dados, crítico, parcelas, notas e botões ficam onde estavam. Empilhamento, duração e fechamento das notificações não mudam.",
          "O fundo de um tema é uma imagem só, escalada pela altura do cartão (topo com topo, base com base), sem repetir, cortar em cima ou embaixo, nem deformar; o excedente lateral some e, se faltar largura, a superfície do tema completa as laterais.",
          "Asset que não carrega cai num dado de reserva, sem deslocar nada; a rolagem continua legível.",
        ],
        "Técnico": [
          "js/temas-dados.js (catálogo versionado e regras puras, copiado no Codigo.gs e conferido por teste) e js/aparencia-rolagem.js (captura, ícone com máscara alfa e camadas na mesma tela, aplicação no cartão). RAMARolagens.exibir separa mostrar uma rolagem recebida de registrar uma nova; a aparência vai com o resultado e é validada no servidor (id e versão do catálogo, desbloqueio da conta dona, cores em hexadecimal, sem CSS, HTML ou URL).",
          "Ficha no schema 18 (`aparencia.dados`), preservada ao trocar cores, sincronizar, duplicar, exportar e importar; importar para uma conta sem o tema volta ao padrão com aviso, e uma gravação de versão anterior não apaga a escolha. Ações `resgatar_codigo` e `listar_desbloqueios`; abas DESBLOQUEIOS, CODIGOS_RESGATE e RESGATES; código guardado só como hash com o RAMA_PEPPER; freio de 10 tentativas por 15 minutos por conta; cadastrarCodigo, desativarCodigo, reativarCodigo e listarCodigos no editor. Troque os três .gs, rode setupRama() e crie uma nova versão da implantação.",
          "Testes: 35 no servidor (resgate válido, inválido, repetido, desativado, mesma operação, dois códigos com o mesmo tema, freio, coleção em outro aparelho, escolha na ficha pelo dono, pelo mestre, por importação e por cliente antigo, e a aparência das rolagens), 25 na ficha e no catálogo, 25 nos assets; verificado no navegador simulado em celular e desktop.",
        ],
      },
    },
    {
      versao: "2.39.0", codinome: "ESCANINHO", data: "04/10/2026",
      mudancas: {
        "Melhorado": [
          "Aba Regras da ficha de Ordem em gavetas que abrem e fecham pela etiqueta: Configurações da ficha, Regras opcionais e Regras de mesa, cada uma com “N regras · M ligadas” à vista mesmo fechada.",
          "Cada regra virou um cartão compacto, lado a lado em grade como os itens do inventário: fechado, o nome, o resumo e a chave, que liga e desliga sem abrir o cartão; aberto, o efeito, a automação, a fonte, os avisos e os parâmetros. Fechado, o cartão ainda avisa quando a regra não pode ser ligada ou tem dados guardados.",
          "“Configuração da ficha” passou a se chamar “Configurações da ficha” e reúne, além da patente, NEX & Experiência e Jogando sem Sanidade.",
          "Ligar uma regra não fecha mais a gaveta nem o cartão em que você estava; no modo edição, com a patente desligada, o cartão da patente já abre nos limites por categoria. No celular, os cartões ficam em uma coluna.",
        ],
        "Técnico": [
          "Só o site muda: nenhuma troca de .gs, nova implantação ou `setupRama()`. Gaveta = `details.r-painel.r-gaveta` com a etiqueta no `summary`; cartões em `.ordem-regras` (grade igual à de `.itens`) com o `recolhivel` de sempre e a chave nas ações do cabeçalho.",
        ],
      },
    },
    {
      versao: "2.38.0", codinome: "SIMULACRO", data: "04/10/2026",
      mudancas: {
        "Adicionado": [
          "Arquivos Secretos 4 nas bibliotecas, com página e filtro de livro combinável: origens Influencer Paranormal e Caçador de Recompensas; 19 poderes (9 de classe, 3 gerais e 3 de Energia, mais a trilha Granadeiro Blaster); o ritual Backup (normal, discente e verdadeiro); granadas de gás lacrimogêneo, de tinta e Ctrl+C Ctrl+V, o lançador de granadas e as modificações Adesiva, Dupla e Programada.",
          "Ameaças da Produção com ficha completa — Assistente de Produção (VD 40), Produtor (VD 80) e Diretor (VD 200) — e o Simulacro, com os estágios troyan, krypto, vvorm e botnetz (VD 32, 64, 128 e 256) na mesma ocorrência e o Exorcismo Digital como procedimento: participantes, requisitos, teste estendido com DT 4d10 rolada; o primeiro sucesso desativa Saltar, e aprisionar e destruir são etapas separadas.",
          "Na ficha, o painel do Arquivos Secretos 4 (aba Habilidades) e os controles de cada poder: Registrar o Paranormal e o ritual memorizado até o próximo interlúdio; o +1d20 do Caçador; exercícios com +1d8 também no dano; Análise Conturbada com os voluntários; Profissão Perigo numa troca só; Quase Novo com modificação que sai sozinha no interlúdio seguinte; Explorador da Névoa com o desconto no “Usar ritual”; Sinestesia com os atributos trocados enquanto vale; Terrores Noturnos com o uso único; Foco Gravitacional (0 espaços guardado, 25% ao empunhar); Sobrepor Imprevisível; e o chamariz do Backup com troca de lugar, sentidos na cópia e dissipação.",
          "Explosivos: “Usar explosivo” com DT, área, resistência e efeito; explosivos autorais do Granadeiro (entregues uma vez por missão, fora do limite de itens, com o autor), Fogo Amigo, a chance de 25% do Calor do Momento no uso, Memória Muscular dobrando os dados; a cadeia do Ctrl+C; granadas programadas com temporizador em turnos do jogo; e o lança-granadas com 6 granadas 40 mm, cada uma com as próprias modificações, contra um ser (ataque) ou um ponto (sem ataque).",
          "Chuva de Balas: +10 por pacote de balas com a contagem de munição e, antes do dano de uma arma de fogo, quantos pacotes inteiros sacrificar (+2 dados cada), sem devolver munição ao recarregar a ficha.",
          "Regra opcional de Hacking, desligada por padrão, na aba Hacking da campanha: cenas com sistema-alvo e PS, agentes com dados virtuais, as cinco ações pelo treino em Tecnologia (até duas por turno), Imprevistos Digitais confirmados pelo mestre no fim da rodada, acesso por uma cena, backdoors e vírus; a cena continua entre sessões, e o jogador vê só as cenas do próprio personagem. Tudo é acontecimento do RPG — nenhum dispositivo, rede ou arquivo de verdade.",
          "Na biblioteca de criaturas, o Gerador de Produção do Anfitrião (perfil, dois traços e duas características, só narrativa) e, no painel da criatura, o Inquérito Paranormal: as ajudas contra o Apóstolo do Sangue e o nidere, registradas pelo mestre só na ocorrência em que valerem.",
        ],
        "Técnico": [
          "js/ordem/arquivo4.js e js/paginas/ficha-arquivo4.js; js/ordem/hacking.js, copiado dentro do Campanhas.gs (um teste confere a cópia) e js/paginas/campanha-hacking.js. Ficha no schema 17 (`ordem.arquivo4` e campos do item: autoria, limite, modelo 40 mm, granadas carregadas, Quase Novo), com as listas novas casando pelo id na sincronização. Ocorrência de criatura com `procedimento:<id>`, conferido no servidor. Ações `ler_hacking` e `salvar_hacking` (só o mestre grava, com `rev` e `opId`) e a aba `CAMPANHA_HACKING`: troque `Codigo.gs`, `Campanhas.gs` e `Dados.gs`, rode `setupRama()` e crie uma nova versão da implantação.",
          "Fora do escopo por pedido: os usos novos de perícias do suplemento (como “Obter Informações”) não entram em perícia, menu, ação, biblioteca nem automação. As leituras do que o livro não diz estão em docs/ORDEM-REGRAS.md e, no Hacking, na própria aba.",
          "Testes: 104 novos na ficha e nas regras (poderes, origens, explosivos, munição, persistência e Hacking), 23 nas criaturas (estágios, procedimento, gerador e Inquérito) e 27 no servidor (Hacking de ponta a ponta e o procedimento); verificado no navegador simulado em desktop e celular.",
        ],
      },
    },
    {
      versao: "2.37.0", codinome: "PALETA", data: "04/10/2026",
      mudancas: {
        "Adicionado": [
          "Exportar e importar temas em JSON. Cada tema seu (no tema do site) e o tema próprio de uma ficha têm “Exportar”, que mostra o arquivo para baixar ou copiar — como está no editor naquele momento. “Importar tema (.json)” aceita o arquivo ou o texto colado, mostra o tema com amostras antes de entrar e avisa o que ficou de fora; o tema importado entra como novo no rascunho e só é gravado ao salvar ou aplicar.",
        ],
        "Corrigido": [
          "O tema do site deixou de ter campos de Ordem Paranormal: saíram as barras de PV, PE e Sanidade, os status universais, os elementos e os graus de treinamento, e “Destaque paranormal” virou “Destaque”. Ficam só categorias do site inteiro — fundo e superfícies, cabeçalho e seleções, texto, botões, campos e foco, mensagens e destaque, sombras e efeitos —, e a prévia mostra só componentes gerais.",
          "Os elementos e os graus de Ordem passam a ser personalizáveis só no tema de uma ficha de Ordem, em categoria própria e com a prévia deles; numa ficha universal não aparecem. As barras da mesa da campanha seguem a paleta do tema, como antes.",
          "Janelas por cima do editor (importar, exportar, confirmações) com texto que herdava a cor do rascunho; agora usam todas o tema legível do editor.",
        ],
        "Técnico": [
          "Propriedades com `sistema` em js/tema-modelo.js (`tokensDe`, `categoriasDe`); a lista de temas da conta e o tema de uma ficha universal descartam as de Ordem, no navegador e no servidor (`TEMA_TOKENS_SISTEMA`). Pacote `{ rama, tipo: \"tema\", versaoTema, sistema, dados }` com `exportarTema`/`importarTema`. Troque o `Codigo.gs` e crie uma nova versão da implantação; sem `setupRama()`.",
          "Testes: 25 novos no tema (nenhum rótulo geral fala de um sistema, cores de Ordem por contexto, arquivo de tema com CSS, versão nova, tamanho e ida e volta), 4 no servidor e 2 na ficha.",
        ],
      },
    },
    {
      versao: "2.36.0", codinome: "MATIZ", data: "04/10/2026",
      mudancas: {
        "Adicionado": [
          "Temas personalizáveis. No Perfil, o lápis ao lado de “Trocar avatar” (“Personalizar tema do site”) abre o tema da conta: Seguir o aparelho, os temas prontos Claro e Escuro com amostras e os seus temas — criar a partir de um pronto ou de outro tema, dar nome, editar, duplicar e excluir. Excluir o tema em uso pede o que fica no lugar. “Sistema” continua no Perfil, a um clique.",
          "Na ficha, o lápis ao lado de Normal/Edição (“Personalizar tema desta ficha”) abre o mesmo editor só para aquela ficha: Usar o tema da conta (o padrão, com a conta de quem vê), Seguir o aparelho, Claro, Escuro, uma cópia de um tema da conta ou um tema próprio. A cópia é independente: apagar o tema da conta não muda a ficha. O tema vale só nela — sair volta ao da conta, e duas fichas em abas diferentes ficam cada uma com o seu.",
          "Editor por categorias (fundo e superfícies; cabeçalho, abas e seleções; texto; botões; campos, bordas e foco; barras de recursos; mensagens e destaques; elementos e graus; sombras e efeitos), com opções avançadas recolhidas, seletor de cor e campo de texto (#RGB, #RRGGBB, rgb()), transparência e, no fundo, nas superfícies, no cabeçalho, nas seleções e nos botões, gradiente linear ou radial com 2 a 8 pontos (cor, transparência e posição de cada um, ângulo, centro e forma).",
          "Prévia com os componentes de verdade (cabeçalho, cartão, textos, link, campo, botões em estado normal e desligado, foco, barras de PV/PE/SAN, mensagens, elementos e grau) e conferência de contraste que olha cada parte de um gradiente, com sugestões que só entram num clique.",
        ],
        "Melhorado": [
          "Tudo é rascunho até Salvar ou Aplicar: a página atrás mostra o rascunho ao vivo, a janela do editor fica sempre num tema legível, “Desfazer alterações” volta ao que estava e Cancelar, Esc ou o X descartam e devolvem a página como era. Aplicar na ficha não redesenha nada (o que estiver sendo digitado fica) e diz a verdade: salvo, pendente ou não salvo.",
          "A ordem é uma só em todo o site: tema da ficha → tema da conta → aparelho. Seguir o aparelho acompanha a troca ao vivo; temas fixos e personalizados não mudam com ela. A cor da barra do navegador e o esquema dos controles nativos acompanham o tema.",
          "Valores inválidos são apontados sem perder o último bom; um personalizado que deixou de existir cai no aparelho, nunca numa página sem estilo.",
        ],
        "Técnico": [
          "CSS com papéis semânticos: --cor-* é sempre cor sólida (texto, borda, sombra, color-mix) e --fundo-* é o preenchimento, o único que recebe gradiente. js/tema-modelo.js valida e é o único que gera as propriedades; um tema é dado versionado (cores, transparência, gradientes), nunca CSS, url() ou HTML.",
          "Preferências `tema: \"personalizado\"`, `temaAtivo` e `temas` (até 12) em `salvar_perfil`, validadas no servidor; a sessão traz o tema ativo. Ficha com `aparencia` (schema 16, nas duas fichas), saneada ao criar e salvar e mantida quando uma versão antiga grava sem o campo. Troque o `Codigo.gs` e crie uma nova versão da implantação; sem `setupRama()`.",
          "Testes: 86 novos no tema (modelo, paletas iguais às do CSS, prioridade, caches por conta e ficha, prévia, salvamento fora de ordem), 34 no servidor e 11 na ficha, mais Perfil e ficha no navegador em desktop e celular.",
        ],
      },
    },
    {
      versao: "2.35.0", codinome: "VITRINE", data: "03/10/2026",
      mudancas: {
        "Adicionado": [
          "Personagens: controle “Exibição” com Abas (como sempre) e Ícones. Em Ícones, as pastas viram uma grade de pastas compactas, como as de aplicativos no celular, com miniaturas de quem está dentro (retrato ou iniciais, “+N” quando há mais), nome e contagem — “2 de 5” com busca ou filtro de sistema.",
          "Tocar numa pasta a abre num painel por cima, com os personagens dela, o menu de cada um e as ações de renomear e excluir; fecha pelo botão, por Esc ou tocando fora, com uma transição curta (sem ela, com movimento reduzido), e o foco volta ao ícone.",
          "Quem não está em pasta continua na página, em lista, sob “Sem pasta”. Arrastar pela alça até o ícone de uma pasta move; de dentro do painel aberto também — ele sai da frente durante o gesto —, e soltar em “Sem pasta” retira da pasta.",
          "Com “Agrupar por sistema” em Ícones, os sistemas da pasta escolhida viram ícones que abrem só os personagens daquele sistema, com Universal (incluindo as fichas antigas), sistemas desconhecidos e os ainda não identificados.",
        ],
        "Melhorado": [
          "A escolha de exibição fica salva na conta, junto do tema e sem mexer nele; pasta aberta, busca, sistema e agrupamento continuam no endereço da página e não mudam ao trocar.",
          "Janelas só de visualização podem fechar direto pelo fundo, e o arraste avisa quando começa e termina — o que deixa o painel sair da frente dos destinos.",
        ],
        "Técnico": [
          "Preferência `exibicaoPastas` (\"abas\" | \"icones\") em `salvar_perfil` e na sessão; módulo `js/preferencias.js` com cache por conta. Troque o `Codigo.gs` e crie uma nova versão da implantação; sem `setupRama()`. Servidor antigo: a escolha fica no aparelho, com aviso.",
          "Testes: 8 novos na organização das pastas, 10 no servidor e 24 nas preferências, mais a página no navegador em desktop, celular e temas claro e escuro.",
        ],
      },
    },
    {
      versao: "2.34.2", codinome: "CONTRAPROVA", data: "03/10/2026",
      mudancas: {
        "Adicionado": [
          "Importar do CRIS: conferência completa da ficha que será criada. Cada valor que o CRIS mostra (identidade, atributos, recursos atuais e máximos, defesas, cada perícia com grau, atributo e total, carga, cada item, cada ataque com dano, crítico, perícia e teste, cada ritual, poderes e contagens) é relido na ficha já normalizada e de novo depois de exportar e importar; o que não sai como o esperado aparece como “Divergente”. A tabela agrupa por assunto, conta cada situação e abre só com o que difere.",
        ],
        "Melhorado": [
          "Importar do CRIS reconhece as alterações de exposição do NEX & Experiência (Arrepios na Espinha, Coincidências Inexplicáveis); as opções que mudam contas vão para a revisão, com a sugestão quando os números do CRIS apontam uma só (o atributo somado aos PE, a perícia com −5).",
          "Procedência mais precisa: “provavelmente Versatilidade” para o primeiro poder de outra trilha da classe e “Especialista Diletante ou Expansão de Conhecimento” para poderes de outra classe.",
          "Uma modificação escrita só no nome do item (“Balas Curtas (Explosiva)”) é aplicada quando o catálogo a tem e ela cabe no item.",
        ],
        "Corrigido": [
          "Expansão de Conhecimento e Especialista Diletante oferecem também os poderes de classe que o Sobrevivendo ao Horror abre a todos (Combater com Duas Armas e outros).",
          "Importar do CRIS: um crítico fora do que o R.A.M.A. aceita (×999) fica no limite (×10) com aviso, em vez de virar ×7 sem explicação; o ataque sem item nasce com a margem e o multiplicador do CRIS.",
          "Importar do CRIS: o aviso de dado subtraído aparecia em ataques sem dado subtraído.",
        ],
        "Técnico": [
          "Só o site muda; o Apps Script não precisa de nova versão. Testes: 25 novos na importação, com o caso Meko (ficha do CRIS refeita à mão no R.A.M.A.) e a conferência sem divergência em 13 fichas reais.",
        ],
      },
    },
    {
      versao: "2.34.1", codinome: "BAGAGEM", data: "03/10/2026",
      mudancas: {
        "Corrigido": [
          "Importar do CRIS: fichas com NEX & Experiência não eram lidas (o CRIS guarda o progresso como “55%”, que é o nível 11).",
          "Importar do CRIS: a mochila como espaço negativo deixava a ficha sobrecarregada no R.A.M.A., e a importação desfazia as penalidades com ajustes permanentes. Agora a carga é uma decisão da revisão (o padrão mantém o estado do CRIS com um ajuste de capacidade), e a sobrecarga nunca vira ajuste de perícia, Defesa ou deslocamento.",
          "Importar do CRIS: PV, PE ou SAN atuais acima do máximo viram pontos temporários, em vez de ficar acima do máximo.",
        ],
        "Melhorado": [
          "Importar do CRIS reconhece “Resistir a Sangue” (e os outros elementos), rituais com sufixo (“Hemofagia - Grimório”) e “Componentes Ritualísticos de (elemento)”; a penalidade de proteção pesada entra na decisão das perícias com efeito automático.",
          "O servidor registra no log de execução o motivo de uma leitura do CRIS que falha, e a tela explica quando falta a autorização de serviço externo do Apps Script.",
        ],
        "Técnico": [
          "Troque o `Cris.gs` e crie uma nova versão da implantação; publique o site. Testes: 10 novos na importação e 1 no servidor; dez fichas públicas do CRIS conferidas por leitura direta.",
        ],
      },
    },
    {
      versao: "2.34.0", codinome: "TRASLADO", data: "03/10/2026",
      mudancas: {
        "Adicionado": [
          "Importar do CRIS, no Perfil: cole o link de uma ficha pública do CRIS e o R.A.M.A. mostra a prévia (identidade, classe, origem, trilha, NEX, atributos, recursos, defesas e o que veio), a comparação CRIS × R.A.M.A. com o motivo de cada diferença e as decisões a revisar. Consultar, revisar e baixar não criam nada; só “Criar ficha” cria, uma vez só.",
          "A conversão usa as fábricas e os catálogos do R.A.M.A.: itens, modificações, maldições, poderes e rituais reconhecidos entram como do catálogo; o resto entra como item, habilidade ou ritual personalizado, com o texto em texto puro, sem ir para a Homebrew.",
          "Ficha importada tem um marco: as etapas até ele aparecem como histórico indisponível, sem pedir escolha nem inventar aquisições; acima dele a progressão segue normal; abaixo dele NEX, nível e estágio não descem.",
          "“Baixar JSON RAMA” gera o arquivo da ficha convertida, que importa pelo botão Importar ficha.",
        ],
        "Melhorado": [
          "A importação de arquivo avisa na prévia os vínculos que um arquivo antigo não deixa reconstruir.",
          "A aba Progressão mostra o painel da ficha importada (marco, histórico, poderes importados e procedência, críticos); a aba Rituais mostra os rituais importados como conhecidos.",
        ],
        "Corrigido": [
          "Exportar e importar uma ficha não religa mais as perícias da ficha principal à Força: atributo de perícia, perícia de item, arma favorita e outros vínculos atravessam o arquivo.",
        ],
        "Técnico": [
          "Ação `ler_ficha_cris` no arquivo novo `Cris.gs` (só leitura, link validado, GET sem credenciais, lista branca de campos, 20 consultas a cada 5 minutos por conta). Acrescente o `Cris.gs`, troque o `Codigo.gs` e crie uma nova versão da implantação; sem `setupRama()`.",
          "Schema da ficha 15: `ordem.importacao`, e no item `ordem.ajustesImportados` e `ordem.equipadoNaOrigem`; `atributoDano` aceita Intelecto, Vigor e nenhum. Na exportação, vínculos internos saem como `#ref:`.",
          "Testes: 171 na nova suíte da importação (Jeff e Gina como casos reais guardados, mais casos sintéticos) e 42 no servidor, mais o fluxo no navegador, em celular e nos temas claro e escuro.",
        ],
      },
    },
    {
      versao: "2.33.0", codinome: "PICADEIRO", data: "03/10/2026",
      mudancas: {
        "Adicionado": [
          "Arquivos Secretos 3 (v1.0) como fonte oficial, com filtro próprio nas bibliotecas de habilidades, itens e criaturas.",
          "Nove poderes (p. 108-109): Guardião da Tropa, Vitalidade Sofrida, Flagelo Bem Aproveitado, Recuperação Flagelante, Ambidestria, Entrada Triunfal, Papinho Sedutor, Conhecimento de Direção Precognitiva e Instrumento Elétrico de Combate — com botões, ações no resultado dos testes e a arma do instrumento criada no inventário.",
          "Poderes de Sacrifício (p. 110-111), categoria própria na biblioteca: concedidos pelo estigma de quem é Digno de Sacrifício, sem ocupar vaga, com custo, DT Pre + 5, os ramos de cada resultado e o gatilho de Fruto da Ambição.",
          "Trilha Combatente Performático (Ensaio, Frase de Efeito, Mosh Pit, Rítmo Contagiante) e a regra opcional Trilha Geral, que a abre para especialistas e ocultistas.",
          "Itens: Paçoca, Garra do Harpia, Bloody Mary Batizada, Crânio Dominador, Gaiola do Corvo, Camiseta Psikolera, Dupla Obsessiva (maça e florete) e Armaduras dos Couraças, com os usos no menu do item.",
          "Fichas das três equipes — PSIKOLERA (com a Hora do Show como forma da mesma ocorrência), Couraças e Pássaros —, 15 perfis de aliado e os aliados animais Serpente, Corvo e Gato.",
          "Regras opcionais da ficha, todas desligadas: Poderes de Sacrifício, Trilha Geral, Batalhas de Intenções, Jogos do Circo, Boas Recordações, Regras da Paixão, Veículos Operacionais e Animais Treinados, num painel na aba Habilidades com a cronologia da campanha (missão, dia, semana e sessão).",
          "Veículos operacionais como instâncias dos modelos do livro: Defesa com a Agilidade de quem dirige, regalias, velocidade de manobra, combustível em d6, pontos vitais, dano massivo e reparos.",
          "Modo Hexatombe da campanha: Trocas de Recursos e Tempo de Construção de Base, regras da mesa desligadas por padrão.",
          "Valores Médios para Criaturas (p. 141) no editor de criaturas: linha do VD, forte/média/fraca por resistência, ameaça da realidade e prévia antes de aplicar.",
        ],
        "Melhorado": [
          "Aliados do AS3 “acompanhando” somam os bônus fixos na ficha; rolar de novo (fica o melhor ou fica o novo) e trocar o d20 pelo valor guardado aparecem nos resultados, com o uso marcado em cada aliado.",
          "“Usar ritual” paga PE com PV pelo Poder do Flagelo e desconta 1 PE dos rituais de Sangue com Torvo.",
          "A aba Proficiências e resistências mostra vulnerabilidades.",
        ],
        "Técnico": [
          "Bloco opcional `ordem.arquivo3`, formas com `somaAtuais`, habilidades de criatura com `especial`, e `regrasAs3`, `obras` e `trocas` no estado do Hexatombe. Sem conversão e sem `setupRama()`: troque o `Campanhas.gs` e crie uma nova versão da implantação.",
          "Testes: 105 novos na suíte principal, 15 nas criaturas e 1 no servidor, mais a ficha, o painel, a Homebrew e a campanha no navegador, em celular e nos temas claro e escuro.",
        ],
      },
    },
    {
      versao: "2.32.0", codinome: "PALIMPSESTO", data: "02/10/2026",
      mudancas: {
        "Melhorado": [
          "Cartão de ritual em regiões: círculo e elemento como marcas sob o nome (uma por elemento nos rituais de vários elementos), grade de conjuração com rótulo e valor, o efeito como texto de leitura (parágrafos, quebras e listas, com largura confortável), um bloco por forma avançada (custo adicional e total, requisito, alterações e rolagens) e um complemento à parte com aprendizado, regras, notas e fonte (recolhível quando é longo).",
          "A faixa do cartão fechado agrupa as rolagens por versão e diz o tipo de cada uma (dano, cura, PV temporários…), ao lado de “Usar ritual”.",
          "Conhecidos, Grimório e Registros com títulos, contagens e bordas próprias (cheia, dupla e tracejada), sem depender só da cor.",
          "A consulta da biblioteca e a Homebrew usam a mesma grade e o mesmo desenho do cartão.",
        ],
        "Alterado": [
          "Cópias oficiais novas guardam só o efeito na descrição; as formas avançadas ficam nos blocos das versões e as regras gerais, notas e fonte num campo de complemento, editável. Cópias antigas mantêm o texto inteiro — só some o parágrafo que repete, linha por linha, as formas avançadas geradas pela ficha.",
        ],
        "Corrigido": [
          "Salvar um ritual de vários elementos pelo editor não perde mais a lista de elementos.",
        ],
        "Técnico": [
          "Campo opcional `complemento` no ritual (normalização, editor, Homebrew, importação e exportação). Só o site muda.",
          "Testes: 4 novos na suíte principal, mais os cartões no navegador (Âncora Temporal, cura, vários elementos, cópia antiga, texto livre com parágrafos), edição, biblioteca e Homebrew, em celular e nos temas claro e escuro.",
        ],
      },
    },
    {
      versao: "2.31.1", codinome: "SINALIZADOR", data: "02/10/2026",
      mudancas: {
        "Melhorado": [
          "As rolagens do canto viram notificações: a mais nova entra embaixo e as anteriores sobem; cada uma fica 5 segundos na tela, e passar o mouse, tocar, clicar ou focar nela reinicia a contagem.",
        ],
        "Corrigido": [
          "O botão de dispensar a rolagem saiu de cima do dado: agora fica no cabeçalho, ao lado da expressão.",
        ],
      },
    },
    {
      versao: "2.31.0", codinome: "CONSENTIMENTO", data: "02/10/2026",
      mudancas: {
        "Adicionado": [
          "Regras opcionais Poderes de Intenção, Formas Supremas e Participação no Hexatombe (Arquivos Secretos 2), separadas e desligadas por padrão, ao lado de Aliados em Perigo. Intenção e forma suprema valem sem Hexatombe; estar numa campanha com o modo ativo não liga nada na ficha.",
          "Biblioteca de habilidades: categoria Poderes de Intenção (os cinco, com gatilho, uso, efeito, duração, limites e as divergências das fichas de NPC) e filtros combináveis de livro, elemento, tipo e trilha, com contagem, estado vazio e “Limpar busca e filtros”.",
        ],
        "Alterado": [
          "A aba Habilidades só mostra Intenção, forma suprema e Hexatombe com a regra ligada — cada seção na sua, com título e resumo do que aparece; sem nenhuma, nada aparece.",
          "Uma decisão só para tela, contas e ações: com a regra desligada, os estados guardados não somam, não tiram, não cobram e não oferecem ação. Desligar com efeito ativo encerra só os modificadores daquela regra; religar não reativa, não cobra de novo e não concede de novo.",
          "A campanha não lança mais em ficha que não liga a Participação no Hexatombe: o lançamento fica pendente na aba Hexatombe, marcado como suspenso.",
          "A cópia de texto de um poder de Intenção avisa que não concede o poder nem registra o contato; o selo “concedido na Intenção” marca os que já vieram pelo fluxo próprio.",
        ],
        "Corrigido": [
          "A faixa de categorias das bibliotecas rola de lado com barra visível, mouse, toque e teclado (setas, Home, End), mantém a posição ao redesenhar e mostra a categoria escolhida, sem alargar a janela.",
          "Livros nos filtros de itens e rituais na ordem do registro de livros.",
        ],
        "Técnico": [
          "Troque o Campanhas.gs (lancar_hexatombe respeita a ficha; responde recusados com o motivo) e crie uma nova versão da implantação. Sem setupRama().",
          "RAMAOrdemArquivo2.regraLigada, suspenderRegra e dadosGuardados; RAMAOrdemOpcionais.definir chama a suspensão ao desligar. Fichas da v2.30.0 mantêm os dados, sem efeito até a regra ser ligada (a aba Regras avisa que há dados guardados).",
          "Testes: 47 novos na suíte principal (2580) e 2 no backend (1159), mais os fluxos no navegador (painel oculto e por seção, biblioteca com filtros e rolagem em celular, temas claro e escuro, lançamento suspenso na campanha).",
        ],
      },
    },
    {
      versao: "2.30.0", codinome: "ESTIGMA", data: "02/10/2026",
      mudancas: {
        "Conteúdo": [
          "Arquivos Secretos 2 (v1.0, pacote oficial) no R.A.M.A., com livro e página em cada entrada e resumos próprios: 7 poderes de classe, 15 poderes gerais, 5 poderes paranormais com afinidade, os 5 poderes de Intenção, 4 rituais, 18 itens (água, comida, sucata, 7 itens de recurso, o Catalisador Sofisticado e Horrorizado e 7 itens amaldiçoados), a regra opcional Aliados em Perigo, as 17 fichas de ameaças e pessoas (com as 6 formas transformadas) e os 11 perfis “como aliado”.",
          "O livro aparece em busca, filtros de fonte, seletores e bibliotecas como “Arquivos Secretos 2”. As inconsistências da publicação ficam registradas com o texto publicado e a leitura adotada.",
        ],
        "Adicionado": [
          "Modo Hexatombe na campanha (aba Hexatombe, ativada pelo mestre): seis dias com fases ajustáveis, equipes, participantes e sacrifícios com estigma, herança do estigma e a escolha da Coroa, desertores e o castigo de cada sacrifício, base com melhorias (DT 20, falha por 5 gasta a sucata), estoques e produção diária, consumo de água e comida, mapa com caminhos já percorridos, teste de jornada e consequências, procura de recursos, as quatro tabelas de encontros, intenções desbloqueadas e cumpridas e a Lua de Sangue. Avançar o dia não resolve nada sozinho.",
          "O que o Hexatombe muda na ficha chega como lançamento com origem e id estável (sede, fome, desertor, castigo, recompensa de intenção): repetir não duplica, desfazer marca, e o que não chegou fica pendente para reenviar.",
          "Formas transformadas na MESMA ocorrência de criatura (Mutilador Noturno, Colosso, X, Fantasma, a forma de Labirinto e Juan Diabólico): trocar de forma muda os PV máximos e nunca restaura os atuais; estados, usos e anotações continuam. Funciona no combate, nos aliados e na consulta.",
          "Perfis “como aliado” sem PV nem PE inventados, com o cartão “Como aliado” e o vínculo à ficha de ameaça — Agatha (AS1) passou a usar o mesmo cartão.",
          "Aliados em Perigo (regra opcional): “Uso arriscado (1d6)” em cada aliado, ferimentos contados por cena e a morte no segundo só depois da confirmação da mesa.",
          "Poderes com conta ou botão: Especialista em Matar (patamares por NEX, cada +4 no ataque ou no dano), Marteladas (três danos desarmados somados num só, testes só para o crítico), Dominar Habilidade Ritualística (uma habilidade de trilha de ocultista com NEX e dependência conferidos, até três), Liturgia (+2 na DT até o próximo interlúdio), Sintonização Mental com Arma e com Proteção, Arte da Música Macabra (“o próximo…” guardado e gasto uma vez), poderes de Intenção (contato com a Coroa, gatilho, ferimentos contados, uso por cena, efeito ativo) e a forma alternativa de “As Máscaras na Sua Mesa” (aprovação, SAN por rodada, +20 PV, +10 PE e +10 Defesa, morrendo ao sair com menos de 20 PV).",
          "Itens com regra: bandagem (com álcool, 2d8+2), incenso uma vez por dia, pedra de amolar na primeira cena, Catalisador Sofisticado (3d6 por cena, 1d6 por ritual), A Antena (um ritual contido e libertado sem ações nem PE), Faca Predadora, armas acopláveis (acoplar, separar, duas mãos, categoria, dado, margem ou multiplicador, Combater com Duas Armas) e o dano extra do Machado do Mutilador que multiplica no crítico.",
        ],
        "Técnico": [
          "Troque os três .gs, rode setupRama() (aba CAMPANHA_HEXATOMBE) e crie uma nova versão da implantação antes de publicar o site. Ações novas: ler_hexatombe, salvar_hexatombe (rev + opId) e lancar_hexatombe (id estável); ler_campanha diz se o modo está ligado; criatura_instancia aceita a chave forma. O jogador recebe a vista filtrada no servidor — equipe rival só com o nome, nada de notas do mestre.",
          "Novos js/ordem/hexatombe.js (as regras, copiado byte a byte em Campanhas.gs e conferido por teste), js/paginas/campanha-hexatombe.js, js/ordem/arquivo2.js e js/paginas/ficha-arquivo2.js. Campos novos e opcionais na ficha (intencao, formaSuprema, sintonizacoes, pendentes, fortalecimentos, reservas, marcas, hexatombe), nos itens, nos aliados (perigo) e na criatura (formas, pvBase, aliada, instancia.forma). Fichas e combates antigos abrem iguais.",
          "Testes: 118 novos na suíte principal (2533), 28 nas criaturas (124) e 33 no backend (1157), mais os fluxos no navegador (morte de sacrifício, intenção lançada na ficha, vista do jogador, troca de forma, Aliados em Perigo) em celular e nos temas claro e escuro.",
        ],
      },
    },
    {
      versao: "2.29.0", codinome: "MÁCULA", data: "02/10/2026",
      mudancas: {
        "Conteúdo": [
          "Arquivos Secretos 1 (v1.1, pacote oficial) no R.A.M.A., com livro e página em cada entrada e resumos próprios: 2 origens (Ferido por Ritual e Transtornado Arrependido), a trilha de ocultista Maledictólogo, 4 poderes de ocultista, 5 poderes gerais, 4 poderes paranormais de Sangue, 2 rituais (Passagem de Conhecimento e a versão Expandida), 3 itens paranormais, 3 itens amaldiçoados de Sangue, 2 regras opcionais e as 12 fichas de ameaças e aliada no bestiário.",
          "O livro aparece em busca, filtros de fonte, seletores e bibliotecas (origens, poderes, rituais, itens e criaturas) como “Arquivos Secretos 1”, ao lado do livro básico e do Sobrevivendo ao Horror.",
        ],
        "Adicionado": [
          "Ritual de vários elementos (AS1 p. 49): Passagem de Conhecimento é de Sangue E Conhecimento — diferente de Amaldiçoar Arma, que é de um elemento escolhido. Aprender exige afinidade com pelo menos um dos elementos, em qualquer aquisição que não seja concessão da mesa; a versão Expandida exige a base já conhecida. A biblioteca e a gravação dizem o motivo da recusa.",
          "Ferido por Ritual: o elemento escolhido decide a perícia da origem (conferida na Progressão) e abre a Mácula Ritualística — uma concessão de ritual de 1º círculo do elemento, fora do limite, para qualquer classe; em “Usar ritual”, conjurar sem o PE do círculo uma vez por cena.",
          "Transtornado Arrependido: resistência a dano mental 2, +1 a cada dois rituais ou poderes paranormais de Sangue, calculada sozinha.",
          "Maledictólogo: Identificação Macabra (+1d10 por 1 PE no resultado de Ocultismo), Compreensão de Maldições (aprender o ritual de um item, fora do limite, e transferir maldições para outro item ou para uma tatuagem), Reproduzir Maldição (memorizar e aplicar até o fim da missão, sem passar da categoria IV) e Maldição Suprema (três categorias a menos nessa conta).",
          "Poderes com conta ou botão: Ritual Intenso soma a Presença nas rolagens de dano e cura dos rituais; Saúde Sobrenatural, Sangue Prazeroso (RD 5 machucado e os 20 PV da afinidade), Sangue Corrosivo e Cicatrizes Expostas registram custo, uso da cena e efeito; Placas Sanguinolentas dá a Defesa ao usar um ritual de Sangue; Curiosidade Oculta troca Vontade por Ocultismo por 2 PE; Habilidade Aprimorada soma +2 (+5 com duas escolhas) na DT do ritual na aba Rituais.",
          "Requisitos novos na Progressão: conjurar ritual de um círculo (e de um elemento), regra opcional ligada (Reter Ritual de Combate) e condição declarada (ter cicatrizes); repetição até duas vezes na mesma escolha.",
          "Regra opcional Reter Ritual (desligada): rituais de duração cena podem ser retidos — os PE saem do atual e do máximo, com –1 de Sanidade; a aba Rituais lista os retidos com “Deixar de reter”, “Liberar com calma” (Ocultismo DT 20 + custo) e o aviso de perda de foco.",
          "Regra opcional Transcender com Itens (desligada): uma vaga por intervalo de NEX alcançado, com o item amaldiçoado do inventário e um poder do mesmo elemento; o item passa a constar como mundano.",
          "Rubra: “Usar uma dose” gasta a dose, aplica +5 em Força, Agilidade e Vigor e 10 PV temporários e mostra a DT de Vontade, que sobe com os usos. Armas com dano de outro tipo (Arpão do Pescador, Marreta Transtornada) somam o dado extra fora do crítico.",
          "Gerador de Transtornados na biblioteca de criaturas (perfil, dois traços e duas marcas de aparência).",
        ],
        "Técnico": [
          "Só o site muda — exceto uma linha de Campanhas.gs (o retrato do turno reconhece ids as1.criatura.*): troque o Campanhas.gs e crie uma nova versão da implantação para o retrato das ameaças do AS1 aparecer no painel do turno. Sem isso, tudo funciona e só esse retrato fica de fora. Não precisa de setupRama().",
          "Campos novos e opcionais no bloco ordem (temporariosDeCena, retencoes, maldicoesMemorizadas, contadores, estadoDasOrigens.feridoPorRitual), nos rituais (elementos e todosOsElementos), nos itens (tatuagem; maldição temporária e de origem) e nas armas (tipoDanoExtra); registro de ritual do tipo maldicao. Fichas antigas abrem iguais, com tudo vazio; exportar e importar levam os campos.",
          "Novos js/ordem/maldicoes.js (regra do Maledictólogo) e js/paginas/ficha-maldicoes.js (menu do item). O livro entrou no registro único C.LIVROS, e as telas pedem o nome do livro a ele.",
          "Testes: 94 novos na suíte principal (2412), 8 nas criaturas (96) e os fluxos no navegador (Mácula, Reter Ritual, Compreensão de Maldições, Rubra, transferência de maldição, Transcender com Itens e o gerador).",
        ],
      },
    },
    {
      versao: "2.28.1", codinome: "AMPLITUDE", data: "02/10/2026",
      mudancas: {
        "Alterado": [
          "GIF animado agora pode ter até 50 KB (antes, ~29 KB), em todos os lugares que aceitam imagem: avatar, foto do personagem, criatura, aliado, capa da campanha e documento. Continua indo inteiro, sem recompressão; acima de 50 KB, o aviso de sempre pede uma versão menor.",
        ],
        "Técnico": [
          "Atualizar Dados.gs, Codigo.gs e Campanhas.gs, rodar setupRama() (colunas imagemCont em PERSONAGENS_FOTOS, CRIATURAS_IMAGENS, CAMPANHA_DOCUMENTOS_IMAGENS e CAMPANHA_CAPAS, e avatarCont em PERFIS) e criar nova versão da implantação. Um GIF de 50 KB passa de uma célula do Google (~68 mil caracteres): a imagem passa a ser guardada em até duas células, e volta byte a byte. Imagens que cabem numa célula não mudam. Sem o setupRama(), uma imagem que precise da segunda célula é recusada (instalacao_incompleta), nunca cortada.",
          "Testes: 8 novos no backend (1124), com GIF de 50 KB em todos os destinos.",
        ],
      },
    },
    {
      versao: "2.28.0", codinome: "BESTIÁRIO", data: "02/10/2026",
      mudancas: {
        "Adicionado": [
          "Catálogo oficial de criaturas de Ordem Paranormal: as 67 ameaças do livro básico (49 paranormais, 11 pessoas e 7 animais), as 5 facetas do Anfitrião como variantes e as 32 do Sobrevivendo ao Horror (13 paranormais — com O Terminal, da missão O Terminal do Fim —, 11 pessoas — com os NPCs da missão Noite de Compras — e 8 animais). Cada ficha traz livro e página, e o texto é resumo próprio, com os números, testes e condições do livro.",
          "Biblioteca de criaturas, a mesma no combate, nos aliados e no Homebrew: abas Ordem Paranormal e Homebrew, busca e filtros combináveis (livro, natureza, elementos — qualquer um ou todos os marcados —, faixa de VD) e consulta da ficha completa antes de escolher. “Copiar para o Homebrew” cria uma cópia privada e editável; o modelo oficial não muda.",
          "Ficha de ameaça de Ordem: VD ou nível, elementos, natureza, tipo e tamanho, Presença Perturbadora (DT, dano mental e imunidade), Percepção, Iniciativa e sentidos, Defesa, Fortitude, Reflexos e Vontade, PV e machucado, PE, resistências, imunidades e vulnerabilidades, atributos, perícias com expressão própria, deslocamentos, habilidades, ações (padrão, movimento, completa, livre e reação) com ataques, fases e Enigma de Medo. “Não informado”, “não se aplica” (—) e “veja texto” aparecem como tais e nunca são rolados.",
          "Rolagens da ficha pelo motor de sempre: testes e perícias (“3d20+10”; “-2d20” é o pior de dois d20), ataques que rolam cada um da quantidade do livro (×2 = dois testes) com crítico pelo natural, dano em partes de tipos diferentes com o total de cada tipo, dano mental da Presença, iniciativa e as rolagens de cada habilidade. O dano sai do cartão de cada acerto, por clique, e tudo vai para o histórico da mesa com o nome da ocorrência e a visibilidade da mesa.",
          "Cada ocorrência — no combate ou como aliado — tem estado próprio: PV e PE, fases (flores da Dama de Sangue, metamorfoses, atos), usos de habilidades limitadas, marcadores (“Murcha”, “Em recarga”), Enigma de Medo resolvido e uma anotação. Resolver o Enigma ou ativar uma fase muda o que a mesa vê (Defesa, testes, resistências, habilidades desativadas), sem reescrever os valores de referência.",
          "Editor de criatura de Ordem no Homebrew, com todos os campos da ficha, ações com ataques e rolagens, fases e Enigma. As criaturas universais continuam com o editor de antes.",
          "Imagens provisórias para cada criatura do catálogo em assets/criaturas: retrato 1:1 e corpo inteiro (qualquer tamanho), trocáveis mantendo o nome do arquivo. O retrato aparece na biblioteca, no cabeçalho da ficha, no cartão do aliado e no painel do turno do jogador; o corpo inteiro abre pelo retrato.",
        ],
        "Alterado": [
          "“+ Criatura” no combate abre a biblioteca, que fica aberta para acrescentar várias ocorrências; “Da biblioteca”, nos aliados, também. No combate, “Usar na ordem” no cartão da iniciativa grava o total como iniciativa daquela ocorrência — só com o clique do mestre.",
          "Nada é aplicado sozinho: nenhum dano é descontado, nenhuma condição vai para outro ser e nenhum bloqueio ou esquiva é rolado. Sistema de regras (ordem ou universal) e origem (catálogo ou Homebrew) passam a ser campos separados; Homebrew é origem, não sistema.",
        ],
        "Técnico": [
          "Atualizar Dados.gs, Codigo.gs e Campanhas.gs, rodar setupRama() (aba CAMPANHA_COMBATES_BLOCOS e coluna CAMPANHA_COMBATES.armazenamento) e criar nova versão da implantação. Um combate que passa do limite seguro de uma célula vai para blocos, com as mesmas funções e conferências (SHA-256) dos blocos de ficha; os pequenos continuam inteiros em dadosJson e nenhum combate antigo é convertido.",
          "Nova operação de combate criatura_instancia (fase, uso, marcador, Enigma, anotação), conferida no servidor com a mesma regra do site; listar_homebrew aceita `resumo` e manda só o que a lista desenha; ler_imagem_do_turno indica o retrato do catálogo sem mandar nada da ficha. O jogador continua sem receber ficha, PV escondido ou estado de criatura.",
          "Novos js/ordem/criaturas-dados.js (o catálogo, carregado só quando a biblioteca abre), js/ordem/criaturas.js (carga, conversão, busca, conferência) e js/paginas/criaturas-biblioteca.js. js/criaturas.js ganhou o modelo multi-sistema; js/dados.js, testes com expressão própria, dano composto e somas; js/criatura-painel.js desenha as duas fichas. Criaturas antigas, aliados e combates continuam funcionando sem migração; a exportação leva os ids de referência da ficha de Ordem como `chave`.",
          "Testes: 88 das criaturas (novo executar-criaturas.js: catálogo contra o inventário, ids, expressões, compatibilidade, ida e volta, ocorrências, filtros, exportação), 41 novas no backend (1116) e os fluxos no navegador em 1024 e 375 px, nos dois temas.",
        ],
      },
    },
    {
      versao: "2.27.0", codinome: "MOLDURA", data: "01/10/2026",
      mudancas: {
        "Adicionado": [
          "Editor de recorte e enquadramento para toda imagem enviada: avatar da conta, foto do personagem (criação e ficha), criatura do Homebrew, aliados, capa da campanha e imagens de documentos. Prévia com a área aproveitada em destaque, arrastar a imagem (mouse, toque e pinça), zoom, posições, “Redefinir enquadramento”, “Cancelar” e “Usar imagem”.",
          "A proporção segue o destino: 1:1 para avatares e retratos (com prévia redonda onde a exibição é redonda, sem transformar o arquivo em círculo), faixa 3:1 para a capa e, nos documentos, a imagem inteira por padrão ou recorte livre.",
        ],
        "Alterado": [
          "Nada é enviado nem substituído antes de “Usar imagem”. Em criações e edições ainda não salvas, o recorte só atualiza o rascunho; cancelar o editor (ou Esc) não fecha o formulário de baixo nem apaga o que foi preenchido. Uma falha de envio mantém o editor aberto com o mesmo enquadramento.",
          "GIF animado: “Usar GIF original” mantém a animação e os limites atuais; recortar exige converter para imagem estática, só por escolha explícita e com a prévia do resultado. Um GIF grande demais para ficar animado ainda pode ser convertido.",
          "A capa da campanha passou a usar o mesmo editor, com o mesmo resultado de antes (até 1500 × 500).",
        ],
        "Corrigido": [
          "Imagens com transparência não ganham mais fundo preto: viram WebP ou PNG, nunca JPEG.",
          "Fotos de celular abrem na orientação certa (EXIF) antes do recorte.",
          "Uma imagem que não cabe no limite depois da compressão é recusada com o motivo, em vez de seguir para o servidor.",
        ],
        "Técnico": [
          "js/imagem-editor.js: um modal só, configurado por destino (avatar, retrato, criatura, aliado, capa, documento). Recorte feito sobre a imagem original decodificada e só depois reduzido e codificado (js/imagem.js: codificar, com validação do data URL e do limite). Bitmaps, observadores e eventos são liberados ao fechar. Só o site mudou.",
          "Testes: 40 da geometria (novo executar-editor-imagem.js) e 48 no navegador (testes/editor-imagem.html), com imagens sintéticas.",
        ],
      },
    },
    {
      versao: "2.26.0", codinome: "FICHÁRIO", data: "01/10/2026",
      mudancas: {
        "Adicionado": [
          "Pastas na página Personagens: criar, renomear, abrir e excluir pastas próprias da conta. Cada personagem fica em no máximo uma pasta, e uma pasta pode misturar sistemas. “Todos os personagens” mostra tudo; “Sem pasta”, só o que não está organizado.",
          "Mover para uma pasta arrastando o cartão pela alça (⠿), com os destinos à vista durante o arraste e a confirmação ao soltar; ou tocando na alça / “Mover para pasta…” no menu, pelo teclado e no celular. “Retirar da pasta” devolve para “Sem pasta”.",
          "Filtro Sistema (Todos, Ordem Paranormal, Universal e qualquer outro presente) e “Agrupar por sistema”, que funcionam dentro da pasta aberta e junto com a busca.",
        ],
        "Alterado": [
          "Excluir uma pasta explica que os personagens dela vão para “Sem pasta” e pede confirmação; nenhum personagem é excluído junto. Duplicar mantém a pasta e o sistema da original.",
          "A pasta aberta, o filtro e o agrupamento ficam no endereço da página: recarregar volta ao mesmo lugar. Estados vazios distintos para pasta vazia, nenhum personagem e filtros sem resultado, com “Limpar filtros”.",
        ],
        "Técnico": [
          "Atualizar Dados.gs e Codigo.gs, rodar setupRama() (abas PASTAS e PERSONAGENS_ORGANIZACAO) e criar nova versão da implantação. Pastas e sistema são um índice próprio e leve: mover não toca na ficha, na revisão nem na campanha, e salvar a ficha não traz uma pasta antiga de volta. Só o dono organiza — nem o mestre da mesa.",
          "Fichas existentes começam em “Sem pasta”; o sistema de cada uma é lido uma vez e anotado (ou de uma vez por indexarPersonagens()). Ficha sem tipoFicha segue como universal; identificador desconhecido aparece como “não reconhecido”, sem sumir nem ser alterado. Os sistemas ficam num registro único, js/sistemas.js.",
          "Testes: 35 da organização (novo executar-pastas.js), 61 novas no backend (1075) e a página exercitada no navegador em 1024 e 375 px, nos dois temas.",
        ],
      },
    },
    {
      versao: "2.25.0", codinome: "PENUMBRA", data: "01/10/2026",
      mudancas: {
        "Adicionado": [
          "Modo claro completo. O padrão acompanha o tema do aparelho — inclusive quando ele muda com o site aberto — e o tema claro vale quando o aparelho não informa.",
          "Perfil → Exibição → Tema: Sistema, Claro ou Escuro. A troca é imediata, sem recarregar e sem perder o que estiver sendo editado, e a escolha fica salva na conta, valendo em qualquer aparelho. A tela diz quando salvou e quando não foi possível salvar, com “Tentar de novo”.",
        ],
        "Visual": [
          "Paleta clara própria, com a mesma tipografia, bordas e organização. Login, início, Perfil, fichas universais e de Ordem, campanhas, combate, bibliotecas, Homebrew, aliados, janelas, menus, avisos e campos nos dois temas.",
          "Barras de recurso, cores paranormais, graus, etiquetas, sombras, véu das janelas e linhas de tela antiga ajustados a cada tema. Fotos, capas, criaturas e cores escolhidas por quem joga não são invertidas nem reescritas; etiquetas ganharam um contorno fino para não sumir no fundo.",
          "O botão da versão no rodapé deixou de usar o cinza do sistema.",
        ],
        "Técnico": [
          "Atualizar Codigo.gs e criar nova versão da implantação: login e sessão trazem o tema salvo; salvar_perfil grava preferências por remendo (as outras ficam), valida os valores e usa sempre a conta da sessão. Sem aba, coluna ou setupRama.",
          "js/tema.js no <head> de todas as páginas: preferência separada do tema efetivo, cache por conta, um salvamento por vez com só o último valor, sem resposta velha passando por cima. Cores fixas viraram tokens semânticos em css/tokens.css.",
          "Testes: 52 do tema (novo executar-tema.js), 1014 no backend (24 novas) e revisão dos dois temas no navegador, no computador e no celular, com varredura de contraste.",
        ],
      },
    },
    {
      versao: "2.24.1", codinome: "PULSO", data: "29/09/2026",
      mudancas: {
        "Corrigido": [
          "GIFs preservam a animação em fotos de personagens, criaturas, aliados, avatares, documentos e capas de campanha. Antes eram convertidos em imagem parada.",
        ],
        "Alterado": [
          "Capas GIF têm prévia animada e exibição centralizada. Fotos estáticas mantêm o editor de recorte. GIFs acima de 29.982 bytes recebem aviso para escolher uma versão menor; não são congelados ou truncados.",
        ],
        "Técnico": [
          "Arquivo GIF preservado integralmente dentro do limite existente de 40.000 caracteres de saída. Atualizar Campanhas.gs e a implantação do Apps Script para aceitar GIF na capa. Sem mudança de schema ou novas abas.",
        ],
      },
    },
    {

      versao: "2.24.0", codinome: "CONFLUÊNCIA", data: "29/09/2026",
      mudancas: {
        "Adicionado": [
          "Configurar módulos na universal: esconder e reativar atributos, recursos, defesa, perícias, habilidades, rituais, inventário, anotações e aliados sem apagar conteúdo ou alterar permissões.",
          "Aliados nas fichas universais e de Ordem: criar, importar cópias independentes da biblioteca, editar, consultar, ajustar recursos, rolar e remover com confirmação. Sem entrada automática no combate.",
        ],
        "Alterado": [
          "Novas universais começam sem perícias. Fichas existentes mantêm suas listas; Ordem continua com suas perícias próprias.",
          "Nome de Ordem editável na identificação. Listagens, cartões e combate consultam o nome atual; nomes históricos das ações são preservados.",
        ],
        "Técnico": [
          "Schema 14: módulos ausentes ficam ativos, aliados ausentes viram lista vazia. Aliados e imagens comprimidas usam blocos, revisão, conciliação por ID e exportação dos vínculos internos.",
          "Consulta compartilhada de criaturas e rolagens pelo mostrador/histórico centrais. Atualizar Campanhas.gs e a implantação do Apps Script para os nomes atuais no combate; sem novas abas ou colunas.",
        ],
      },
    },
    {
      versao: "2.23.1",
      codinome: "RESGUARDO",
      data: "29/09/2026",
      mudancas: {
        "Corrigido": [
          "Clicar fora de uma janela pede confirmação antes de fechá-la, evitando perder por acidente o preenchimento de personagens, itens, rituais, habilidades e outros formulários. Voltar à janela preserva o conteúdo preenchido.",
        ],
        "Técnico": [
          "Proteção central no componente de janelas, incluindo janelas sobrepostas e fechamento durante uma ação assíncrona. Só o site mudou; sem alteração de schema ou backend.",
        ],
      },
    },
    {
      versao: "2.23.0",
      codinome: "PROVENIÊNCIA",
      data: "27/09/2026",
      mudancas: {
        "Adicionado": [
          "As 20 origens do Sobrevivendo ao Horror (p. 7-13), com poder, perícias, fonte e página, para qualquer classe e sem exigir regra opcional: Amigo dos Animais, Astronauta, Chef do Outro Lado, Colegial, Cosplayer, Diplomata, Explorador, Experimento, Fanático por Criaturas, Fotógrafo, Inventor Paranormal, Jovem Místico, Legista do Turno da Noite, Mateiro, Mergulhador, Motorista, Nerd Entusiasta, Profetizado, Psicólogo e Repórter Investigativo. As da comunidade são oficiais, com o crédito guardado.",
          "Efeitos na conta: +2 em Diplomacia (Diplomata), resistência a dano 2, +2 na perícia escolhida e –1 dado em Diplomacia (Experimento), +5 PV (Mergulhador), +2 em Vontade (Profetizado) e o +2 do companheiro animal enquanto ele estiver vivo.",
          "No resultado do teste, por clique: os “gaste 2 PE para +5” das origens, o rolar de novo do Mateiro e as trocas de perícia numa situação (Terapia, Encontrar a Verdade, disfarce com Artes). O mostrador de rolagens aceita várias ações.",
          "Controles no cartão da origem, com estado gravado: morte do companheiro animal, usos de Acostumado ao Extremo na cena, ingrediente, preparo e refeição do Chef, Poder da Amizade e o melhor amigo, cosplay, criatura identificada, o invento (DT por ativação, enguiço e manutenção), os números da sorte e os PE temporários de Luta ou Fuga.",
          "Trocar a origem de uma ficha existente, no modo edição, com as perícias que saem, as já treinadas e as substitutas antes de confirmar.",
          "Profissão com especialidade: “Profissão (cozinheiro)”, “(engenheiro)”, “(psicólogo)” vêm da origem, e outras podem ser anotadas; o treinamento vale para as listadas, não para todas.",
        ],
        "Alterado": [
          "A criação guiada separa as origens por livro, busca pela origem e pelo poder e trata a perícia fixa e a escolhida juntas (Profetizado). O poder da origem que pede decisão aparece em “Falta decidir”, com as opções liberadas pelo marco de NEX.",
          "A aba Origens da biblioteca lista as 46 origens, em duas seções.",
        ],
        "Técnico": [
          "schemaVersion 12 → 13, sem conversão: o bloco de Ordem ganhou `periciasDaOrigem`, `especialidades` e `estadoDasOrigens`. Só o site mudou.",
          "Flashback dá só o poder: os efeitos fixos da origem, sem as perícias e sem o que depende de uma escolha dela. O ritual do invento fica preso ao invento, sem virar ritual aprendido.",
          "Testes: 2190 no modelo (46 novas sobre as origens) e verificação no navegador, no computador e no celular.",
        ],
      },
    },
    {
      versao: "2.22.0",
      codinome: "PROCEDÊNCIA",
      data: "27/09/2026",
      mudancas: {
        "Adicionado": [
          "Aba Origens na biblioteca de habilidades (Ordem Paranormal): o poder de cada origem do catálogo, com a origem, a descrição e a página. A busca acha pelo nome do poder e pelo nome da origem. Trazer um deles copia o texto, com uma confirmação que diz que a cópia não troca a origem nem concede o benefício.",
        ],
        "Alterado": [
          "O poder da origem saiu do painel Identidade da aba Geral e passou para a aba Habilidades, como cartão automático: nome, “Origem · <nome>”, descrição, automação, página e a escolha feita (ou pendente na Progressão). Aparece em toda ficha de Ordem, inclusive Mundano, Sobrevivente e sem classe escolhida, e acompanha a troca de origem. O campo Origem continua na aba Geral.",
        ],
        "Técnico": [
          "O cartão tem id estável (orig|<origem>) e é só apresentação: o efeito da origem continua vindo do catálogo na camada de cálculo, sem aplicar de novo nem desligar nada, e as escolhas da Progressão não mudam. Sem mudança no formato da ficha nem no backend — só o site.",
          "Testes: 2133 no modelo (5 novas sobre a aba Origens) e a verificação no navegador, no computador e no celular.",
        ],
      },
    },
    {
      versao: "2.21.0",
      codinome: "TRAVESSIA",
      data: "27/09/2026",
      mudancas: {
        "Adicionado": [
          "Mundano (Ordem Paranormal RPG, p. 171-172): pessoa comum de NEX 0%, com PV 8 + Vigor, PE 1 + Presença, Sanidade 8, 1 + Intelecto perícias, armas simples e Empenho. Sem patente: o equipamento é um item de categoria I e itens de categoria 0 que a origem permita.",
          "Sobrevivente (Sobrevivendo ao Horror, p. 30-32): pessoa comum que evolui em estágios de 1 a 5, com incrementos fixos (+2 PV, +1 PE, +2 SAN por estágio), limite de PE sempre 1, Empenho, trilha no 2º e 4º estágio (Durão, Esperto e Esotérico, com todas as habilidades e escolhas), aumento de atributo no 3º (teto 3) e Cicatrizado no 5º. Pode ser criado direto em qualquer estágio, com o que falta decidir na Progressão.",
          "Empenho na rolagem de perícia: o resultado oferece +2 por 1 PE (ou PD), no mesmo teste, sem rolar de novo e sem virar bônus permanente.",
          "Iniciado aprende um ritual de 1º círculo pela biblioteca e pelo modelo de aquisição de sempre, mesmo em NEX 0%, sem liberar outros rituais.",
          "Cicatrizado com trauma registrado (elemento e perigo), marcador de sessão de jogo separado da cena, e sacrifícios permanentes de PV ou PE, uma vez por sessão, que ficam gravados e aparecem na conta do máximo.",
          "Virar agente: uma janela com a classe, o resumo do que muda — máximos antes e depois, o que fica, substituições, o que vai faltar decidir — e a confirmação. Mundano segue “Atingindo NEX 5%” (1 ponto de atributo, teto 3, e os ganhos da classe); Sobrevivente segue “Treinamento Especial” (ganhos menores, sem ponto de atributo, no lugar da próxima subida de estágio, mantendo tudo — com Pancada Forte e Entendido virando −1 PE em Ataque Especial e Perito, e o ritual de Iniciado somado aos três iniciais do ocultista). A trajetória fica registrada na ficha.",
          "Sobrevivente com Jogando sem Sanidade: PD 4 + Presença e +2 por estágio (SAH p. 104).",
        ],
        "Alterado": [
          "A criação guiada pergunta o perfil — agente da Ordem, Mundano ou Sobrevivente — na primeira etapa, antes dos atributos, porque ele muda a distribuição (3 pontos em vez de 4). Trocar de perfil não apaga nada: a tela aponta o que precisa ser ajustado.",
          "Classe, NEX, nível e estágio são mostrados separados: “Mundano · NEX 0%”, “Sobrevivente · Estágio 3”, e a exposição com NEX & Experiência. Um combatente com NEX de exposição 0% continua combatente.",
          "O cartão da campanha mostra o estágio do Sobrevivente; a biblioteca de habilidades ganhou as abas Mundano e Sobrevivente.",
        ],
        "Técnico": [
          "schemaVersion 11 → 12, sem conversão: o bloco de Ordem aceita as classes novas e ganhou `estagio`, `trajetoria`, `sessao` e `sacrificios`. Uma aba aberta na versão anterior recusa a ficha em vez de apagar a classe nova ao gravar.",
          "O backend mudou (Campanhas.gs), sem aba nem coluna nova: o resumo que os colegas recebem traz o estágio. Cole os três `.gs`, crie uma nova versão da implantação e só depois publique o site.",
          "A transição grava só a trajetória, com id de operação: os ganhos são recalculados dela, e repetir, reabrir ou salvar de novo não concede nada duas vezes. Os recursos atuais não são restaurados. Exportar e importar levam estágio, trajetória e sacrifícios; a conciliação casa trajetória e sacrifícios pelo id.",
          "Regras, leituras e limitações em docs/ORDEM-REGRAS.md: o limite de PE do Mundano, os PD depois da transição e o Empenho do Mundano, que o livro não diz que fica.",
          "Testes: 2117 no modelo (95 novas), 934 no backend (7 novas); biblioteca, arrastar e a página geral no navegador passando; 6 mutações nas garantias novas, todas pegas.",
        ],
      },
    },
    {
      versao: "2.20.0",
      codinome: "RASTRO",
      data: "26/09/2026",
      mudancas: {
        "Adicionado": [
          "\"+ Adicionar condição\" na ficha de Ordem, sem destravar o modo edição: a biblioteca com as 38 condições do livro (Ordem Paranormal RPG, p. 310-311), com busca, categoria, explicação e página; efeitos de rituais (Coincidência Forçada, Armadura de Sangue, Embaralhar, Ódio Incontrolável, Forma Monstruosa); e efeitos criados pela mesa. Cada aplicação é independente: origem, descrição, modificadores, duração, quem aplicou, cena e combate. Ajustar uma aplicação não muda o catálogo — ela guarda o modelo e fica marcada como ajustada.",
          "Os efeitos entram nas contas: o total das perícias, a explicação de cada parcela, as rolagens, a Defesa, o deslocamento e o dano, sem mexer no treinamento nem no bônus manual. Bônus, dados a mais ou a menos e restrições de uso são coisas separadas; o que vale só corpo a corpo ou à distância só entra nesse ataque. Acúmulo pela regra do livro (p. 312-313): a mesma condição e efeitos do mesmo tipo de fonte não somam, e o que ficou de fora aparece explicado. Condições que trazem outras (Agarrado traz Desprevenido e Imóvel) continuam valendo enquanto alguma fonte as causar; imunidades por condição ou por categoria.",
          "Duração: até o fim da cena, por turnos (de quem — o afetado ou outro participante —, no início ou no fim), até ser removido ou especial. Aplicar durante um turno não gasta aquele turno; +1 turno, −1 para corrigir, editar, encerrar e reativar. No combate, os turnos contam sozinhos, uma vez; voltar turno desfaz só o que desfez; nova cena encerra só os efeitos de cena.",
          "O mestre aplica condições pelo painel de combate: escolhe o alvo, a condição ou o efeito, revisa e confirma — com o mesmo modelo e as mesmas funções da ficha.",
          "Regras opcionais \"Contagem de munição\" (OPRPG p. 174) e \"Controle de componentes ritualísticos\" (OPRPG p. 119), desligadas por padrão e por ficha. A munição ganha um painel na aba Geral (carregada em cada arma, reserva no próprio item — um saldo só —, recarga, reposição e ajuste) e o ataque ganha uma confirmação compacta: o que gasta, o saldo depois, atacar e registrar ou atacar sem registrar. Rajada gasta 10 balas, com −1 dado no ataque e +2 dados de dano; a espingarda de cano duplo dispara os dois canos (Sobrevivendo ao Horror). Rolar o dano depois não gasta de novo.",
          "\"Usar ritual\" em cada ritual da ficha de Ordem: versão, custo em PE ou PD, componentes (Medo e afinidade dispensam; Selo, acólito, Camuflar Ocultismo e Improvisar Componentes como dispensas; catalisador e Conjuração Complexa gastam), tudo revisto antes de confirmar. Funciona para ritual sem dano — e Coincidência Forçada pode ser registrada no próprio personagem na mesma confirmação.",
          "Para os jogadores, o combate mostra a imagem de quem tem o turno — a foto do personagem ou a imagem da criatura —, acompanhando a passagem de turno.",
          "\"Mostrar vida das criaturas aos jogadores\", por combate e desligado por padrão: desligado, o servidor não envia PV, máximo nem nada que os revele; ligado, só o resumo da vida.",
        ],
        "Removido": [
          "Os contadores da mesa de exaustão e desmaio da v2.19, que vieram de um mal-entendido: a configuração, os gatilhos e a integração com os turnos saíram. Os registros antigos são descartados ao ler — nunca viram turnos de enlouquecendo. Exausto e Inconsciente continuam na biblioteca, como as condições do livro.",
        ],
        "Alterado": [
          "Enlouquecendo usa a Sanidade ou os pontos de determinação, conforme a regra ligada — uma contagem só. Gastar PE ou PD para pagar uma habilidade não ativa condição nenhuma (SAH p. 104-105).",
        ],
        "Técnico": [
          "schemaVersion 10 → 11, sem conversão: `condicoes` ganhou `efeitos` e `imunidades` e perdeu `mesa`; o bloco de Ordem ganhou `componentes` e `consumos`; o item, `ordem.contagem`.",
          "O backend mudou (Campanhas.gs), sem aba nem coluna nova: cole os três `.gs`, crie uma nova versão da implantação e só depois publique o site. Novas ações `efeito_personagem` (o jogador só no próprio personagem, o mestre nos da campanha, conferido no servidor; quem aplicou e quando vêm da sessão) e `ler_imagem_do_turno`; o combate guarda `turnoDesde` e `config`.",
          "Cada gasto confirmado leva um id: clique repetido, resposta perdida, recarga ou outra aba não gastam de novo. Dois aparelhos gastando munição ou componentes ao mesmo tempo têm os gastos somados, nunca abaixo de zero. Exportar e importar levam as aplicações, os turnos contados, o registro de consumo e a munição associada a cada arma.",
          "Testes: 2022 no modelo (115 novas), 927 no backend (21 novas), 226 no transporte do frontend; testes/arrastar.html com 126 verificações (131 no celular) e testes/biblioteca.html com 171. Mutações nas garantias novas: 6, todas pegas.",
        ],
      },
    },
    {
      versao: "2.19.0",
      codinome: "LIMIAR",
      data: "25/09/2026",
      mudancas: {
        "Adicionado": [
          "Condições na ficha de Ordem, num painel logo abaixo dos recursos: Morrendo, ligado ao PV, e Enlouquecendo, ligado à Sanidade — ou aos pontos de determinação, com \"Jogando sem Sanidade\". Cada uma mostra se está ativa e quantos inícios de turno já contaram na cena (\"Morrendo: 1 de 3\", com marcadores), com +1 início de turno, −1 para corrigir, Encerrar e Nova cena. A regra é a do livro (Ordem Paranormal RPG, p. 88): contam os inícios do turno do próprio personagem, três na mesma cena, não necessariamente seguidos; curar 1 PV encerra a inconsciência e não o morrendo, que pede Medicina (DT 20) ou um efeito específico; enlouquecendo termina com Diplomacia (DT 20) ou com 1 de Sanidade curado. Encerrar não apaga os turnos da cena — se a condição voltar, a conta continua. No limite, a ficha mostra o resultado da regra; nada é apagado e a ficha não muda de dono.",
          "Ações com origem ao lado de cada recurso: Dano e Cura no PV, Dano mental e Recuperar na Sanidade, Gastar e Recuperar nos PE, Gastar, Dano mental e Recuperar nos PD. Só elas ligam ou desligam condições. O número digitado continua sendo ajuste manual: muda o valor e mais nada, e quando o PV ou a Sanidade chegam a 0 assim, a ficha só sugere a condição.",
          "Contadores da mesa para exaustão e desmaio, que o livro não conta por turno: começam desligados, dizem que são regra da mesa, e a mesa escolhe o limite, se ativam só à mão ou quando os PE ou PD chegam a 0 por gasto ou dano, e escreve a consequência. Nenhum prazo é inventado e nada acontece sozinho.",
          "Rituais agrupados por círculo e por elemento — um, outro ou os dois, com a prioridade à vista (\"Círculo, depois elemento\", o padrão, ou o contrário) e a ordem de sempre desempatando dentro de cada grupo. O círculo vem dos dados do ritual, em ordem numérica, nunca do nome; o elemento da mesa forma o próprio grupo; o que não tem dado fica em \"não informado\", no fim; e um ritual com dois elementos aparece uma vez só. Conhecidos, Grimório e Registros continuam separados.",
          "Perícias em ordem alfabética, do maior bônus para o menor, do menor para o maior ou personalizada. O bônus comparado é o total que a linha mostra — treino, extra e os demais modificadores, pelo mesmo cálculo —, com empate pelo nome. Editar o extra não move a linha a cada tecla: a lista se reorganiza ao confirmar, com o foco no lugar.",
          "Arrastar e soltar em habilidades, rituais, inventário, perícias e anotações, pela alça ⠿: o cartão levado ao lado do ponteiro, a linha de destino, o destino recusado já durante o arraste, com o motivo, Esc para cancelar, rolagem sozinha perto da borda, mouse, toque (a página continua rolando fora da alça) e teclado — ↑ e ↓ com o foco na alça. Subir e Descer continuam no menu, como alternativa.",
          "Pastas por arraste. Nas habilidades, um item entra, sai ou muda de pasta, e as pastas mudam de lugar — nunca para dentro de si mesmas ou de uma subpasta. As habilidades das regras também vão para as pastas, como preferência de apresentação: não viram Homebrew e a aquisição não muda. Nas anotações, notas mudam de pasta ou saem dela e as pastas mudam de ordem, também fora do modo edição, para quem pode editar a ficha.",
        ],
        "Alterado": [
          "\"Jogando sem Sanidade\" passou a ser a regra do livro, e não só esconder a Sanidade (Sobrevivendo ao Horror, p. 104-105): PE e Sanidade viram pontos de determinação — 6, 8 ou 10 + Presença, e 3, 4 ou 5 + Presença a cada NEX, por classe —, o que soma PE soma PD, custos em PE são pagos com PD, gastar PD não causa condição nenhuma, dano mental maior que os PD deixa enlouquecendo e abaixo da metade deixa perturbado, e recuperar 1 PD encerra enlouquecendo. Os PE e a Sanidade guardados não são convertidos: desligar a regra devolve os valores de antes. O painel da mesa e o combate mostram PV e PD.",
          "Num modo de ordem automático (A–Z, Z–A, por adição, por bônus), a alça some e aparece \"Usar ordem personalizada\": arrastar não é aceito para ser desfeito em seguida. Trocar de modo nunca apaga a ordem personalizada guardada.",
        ],
        "Melhorado": [
          "O combate da campanha conta morrendo, enlouquecendo e os contadores da mesa sozinho: só no início do turno do próprio personagem, uma vez por turno — o mesmo turno visto pelo mestre e pelo jogador, reenviado pela rede ou relido numa recarga não conta de novo. Voltar turno retira só o início desfeito, sem desfazer o que foi corrigido depois; encerrar o combate não zera a cena, e outro combate na mesma cena continua a conta. Cada ficha pode desligar a integração.",
          "O painel da campanha e a lista do combate mostram as condições ativas com a contagem da cena, com a mesma visibilidade dos recursos: com \"Esconder status dos jogadores\", os outros jogadores não as recebem.",
        ],
        "Corrigido": [
          "\"Mover\", na árvore de habilidades, oferecia pastas que deixariam a árvore mais funda do que a ficha guarda — a parte mais funda seria cortada ao reabrir. Esses destinos não aparecem mais, e o arraste os recusa com o motivo.",
        ],
        "Técnico": [
          "schemaVersion 9 → 10, sem conversão: o bloco de Ordem ganhou `condicoes`, `recursos.pd` e, em `organizacao`, os critérios dos rituais, a ordem das perícias e o lugar das habilidades das regras. Uma ficha antiga abre como estava — sem condição ativa, perícias em ordem alfabética, rituais sem grupo, habilidades onde estavam —, e uma aba aberta na versão anterior recusa a ficha em vez de descartar os campos ao gravar.",
          "O backend mudou (Codigo.gs e Campanhas.gs), sem aba nem coluna nova: cole os três `.gs`, crie uma nova versão da implantação — setupRama() não é necessário — e só depois publique o site. O lote do combate grava o início de turno nas fichas pela mesma gravação de sempre (revisão, blocos, projeção), só em ficha que continua na campanha; o resumo de recursos e o ajuste rápido aceitam PD; e o mestre é avisado quando uma ficha ilegível não pôde ser contada.",
          "Uma implementação de arrastar (js/arrastar.js) e uma de reorganizar (js/organizar.js) para as cinco abas. A conciliação ganhou três garantias: reordenar aqui não atropela o PV nem o texto de uma nota editados em outro aparelho, uma nota movida de pasta não fica duplicada, e os inícios de turno se unem pelo id. Exportar e importar levam as condições e o lugar das habilidades das regras.",
          "Regras, fontes e leituras em docs/ORDEM-REGRAS.md: a divergência entre a p. 88 e o apêndice de condições (p. 310-311), seguida pela p. 88; quando perturbado termina com PD; e por que exaustão e desmaio são contadores da mesa.",
          "Testes: 1906 no modelo (133 novas), 897 no backend (85 novas), 226 no transporte do frontend e uma página nova, testes/arrastar.html, que arrasta de verdade nas cinco abas com mouse, toque e teclado — 126 verificações, 131 em largura de celular. Mutações propositais nas garantias novas: 55 nas suítes do terminal, todas pegas; 6 no gesto de arrastar, 5 pegas pela página do navegador e a sexta equivalente (sem efeito observável).",
        ],
      },
    },
    {
      versao: "2.18.0",
      codinome: "VÍNCULO",
      data: "25/09/2026",
      mudancas: {
        "Corrigido": [
          "O seletor de rituais aparecia cinza e apertado na criação guiada. Os estilos da biblioteca moravam num arquivo que só a página da ficha carrega, e a janela, aberta na lista de personagens, chegava sem nenhum. Eles passaram para os componentes comuns, e cada ritual voltou a ter hierarquia: o nome em destaque, a classificação embaixo, custo, execução, alcance e duração com rótulo, e etiquetas com o elemento e o livro de origem.",
          "A lista de rituais rolava dentro da janela, que também rola. Numa escolha, agora é uma rolagem só.",
          "Transcender → Aprender Ritual podia perder o ritual na gravação: a limpeza das opções cortava no quarto nível, e o caminho Versatilidade → Transcender → Aprender Ritual — ou a troca dentro de Transcender — fica mais fundo do que isso. Agora ela vai a oito.",
          "A troca que Aprender Ritual permite guardava só o ritual que saía. Agora são as duas pontas, obrigatórias juntas: sai um ritual conhecido antes daquela etapa (o do grimório fica de fora), e o que entra toma o lugar dele e segue a regra daquela aquisição. O que saiu continua na ficha, marcado como substituído.",
          "Aprender Ritual deixava escolher qualquer elemento para o poder. O livro diz que ele \"conta como um poder do elemento do ritual escolhido\" (Ordem Paranormal RPG, p. 114): o elemento agora vem do ritual, e outro é recusado com o motivo.",
        ],
        "Melhorado": [
          "Cada ritual do seletor diz o próprio estado — Disponível, Selecionado ou Indisponível —, com o motivo por extenso, num controle ao lado do botão de detalhes: consultar um ritual não o seleciona, e o cartão deixou de ser um botão com botões dentro. O rodapé conta o que falta (\"Escolhidos: 2 de 3 · faltam 1\"), e busca, filtros e a posição da lista ficam onde estavam.",
          "Escolher numa aquisição é provisório até confirmar. \"Revisar e confirmar\" mostra o resumo — cada ritual, se é cópia nova ou um que já está na ficha, e a que aquisição fica preso —, e Cancelar, fechar ou Esc descartam a seleção e devolvem o foco a quem abriu.",
          "Transcender → Aprender Ritual abre a mesma biblioteca de rituais, com Ordem Paranormal e Homebrew, no contexto do poder: o círculo que ele alcança naquela etapa, o limite por Intelecto e os rituais da ficha que podem ocupá-lo sem virar cópia. A cópia nova só entra na ficha junto com a escolha confirmada; cancelar não deixa ritual nem poder para trás.",
          "Um ritual que já está na ficha, sem aquisição, pode ocupar uma concessão ou Aprender Ritual sem ganhar outra cópia. Um ritual que já é de outra aquisição aparece indisponível, com o motivo: um ritual não quita duas.",
        ],
        "Adicionado": [
          "Estudo em campo, para o limite por aprendizado em campo (Sobrevivendo ao Horror, p. 113). \"Registrar estudo em campo\" pede a fonte (composição, objeto amaldiçoado ou selo), uma nota e a confirmação de que a fonte foi achada e o teste de Ocultismo passou — selecionar o ritual não prova nada disso. A ficha mostra a DT (20, 25, 30 ou 35) e não rola o teste.",
          "Concessão da mesa: um ritual pode ser marcado como conhecido por decisão da mesa, como exceção declarada. Isso não resolve pendência nenhuma.",
          "A aba Rituais separa Conhecidos, Grimório e Registros sem aquisição, com a origem de cada ritual (a aquisição, a etapa, se conta no limite, o que ele substituiu) e as saídas no menu: prender a uma aquisição aberta, registrar o estudo, registrar como concessão da mesa, soltar.",
          "Os avisos das regras opcionais que mexem no aprendizado aparecem iguais na aba Rituais e na Progressão: Evolução por Patentes (que o R.A.M.A. ainda não calcula — o aviso traz os números do livro), os dois limites de Sobrevivendo ao Horror e o NEX que sobe ao aprender um ritual, com NEX & Experiência.",
        ],
        "Alterado": [
          "Toda aquisição de ritual é gravada por uma porta só, como operação única: aplica numa cópia, recalcula a progressão, confere e só então troca. Ou tudo entra, ou nada; uma escolha inválida mostra \"Não foi gravado\" e o motivo, em vez de virar registro manual; e repetir a confirmação não duplica ritual nem aquisição.",
          "O limite de rituais conhecidos passou a ser conferido na escolha: um Aprender Ritual que passaria do Intelecto daquela etapa é recusado, com o motivo.",
          "Um estudo em campo ou uma concessão da mesa registrados numa etapa que a ficha não alcança mais (o NEX foi corrigido para baixo) ficam guardados, sem efeito, como uma escolha acima do NEX atual — e voltam a valer sozinhos.",
        ],
        "Técnico": [
          "schemaVersion 8 → 9, sem conversão: o bloco de Ordem ganhou `registrosDeRitual`, que uma aba aberta na versão anterior descartaria ao gravar. Com a subida, ela recusa a ficha e pede para recarregar. Não requer nada do backend: nenhum `.gs` mudou, não há setupRama() a rodar nem implantação nova.",
          "A regra de cada aquisição mora numa função só (avaliarContraRegra), consultada pela biblioteca, pela gravação e por toda leitura da ficha. O servidor continua guardando a ficha sem conhecer regras de Ordem: o que chega inválido por fora da tela aparece na Progressão com o motivo e não conta como aprendido.",
          "Leituras registradas em docs/ORDEM-REGRAS.md, com a fonte de cada uma: Graduado não muda com os limites de Sobrevivendo ao Horror (as duas regras falam de Escolhido pelo Outro Lado); a troca de Aprender Ritual segue a regra do que sai; e o que o livro não diz sobre patentes fica com a mesa.",
          "Exportar e importar levam também os registros de ritual pela posição na lista, com a mesma guarda: nenhum vínculo é refeito no palpite.",
          "Testes: 1773 no modelo (86 novas), 812 no backend, 219 no transporte do frontend e 171 no navegador (173 em largura de celular), agora abrindo a janela sem o arquivo de estilo da ficha. Vinte e seis mutações propositais nas garantias novas; todas foram pegas por algum teste.",
        ],
      },
    },
    {
      versao: "2.17.0",
      codinome: "GRIMÓRIO",
      data: "23/09/2026",
      mudancas: {
        "Adicionado": [
          "O ocultista deixou de controlar os rituais da classe no papel. A ficha agora sabe quantos rituais ele pode aprender em cada etapa, mostra as escolhas que faltam com a conta aberta (\"Escolhidos: 1 de 3\") e resolve cada uma pela biblioteca de rituais que já existia. São os três rituais iniciais de 1º círculo e mais um a cada avanço de NEX (Ordem Paranormal RPG, p. 32).",
          "A trilha Graduado entrou inteira: Saber Ampliado dá um ritual de 1º círculo e mais um a cada círculo novo; o Grimório Ritualístico guarda rituais de 1º ou 2º círculo iguais ao Intelecto, mais um por círculo novo — esse opcional, porque o livro diz \"pode incluir\". E Rituais Eficientes passou a somar +5 na DT de resistir aos seus rituais (p. 35).",
          "O grimório não é uma pasta com outro nome: os rituais dele ficam numa seção própria da aba Rituais, com a condição de uso escrita — para conjurar, é preciso empunhá-lo e gastar uma ação completa folheando — e fora da contagem de rituais conhecidos.",
          "Abrir a biblioteca por uma pendência abre a MESMA janela de sempre, presa àquela concessão: o topo diz de onde o benefício veio e quantos faltam, os filtros já abrem no círculo certo, cada ritual diz se é elegível ali, e o que não é continua à vista, com o motivo e com a saída \"só registrar na ficha, sem concessão\".",
          "O limite de rituais conhecidos virou conta de verdade: ele conta só o que veio do poder Aprender Ritual, que é o que o livro manda (p. 119), e aparece na aba Rituais e na Progressão.",
          "Os rituais que uma trilha concede pelo nome — Canalizar o Medo, Medo Tangível, Presença do Medo, Conhecendo o Medo, Lâmina do Medo, Amaldiçoar Arma e os de Ser Aterrorizante — aparecem como concessão automática, com um botão que traz a cópia. O R.A.M.A. não escreve na ficha sozinho.",
          "Aprender Ritual passou a escolher um ritual DA FICHA, em vez de um nome digitado, com o círculo conferido pelo NEX de exposição (1º; 2º a partir de 45%; 3º a partir de 75%) e com a substituição que o poder permite, marcada como troca das regras.",
          "Duas regras opcionais novas, as do Sobrevivendo ao Horror p. 113: o limite por aprendizado lento (um ritual só a cada degrau ímpar) e o limite por aprendizado em campo (nenhum por avanço; rituais são encontrados e estudados na mesa).",
        ],
        "Alterado": [
          "Na criação de um ocultista, os três rituais iniciais aparecem em \"Falta decidir\" e podem ser escolhidos ali mesmo. A revisão lista o que foi escolhido, com a concessão de cada um, e a ficha nasce com os rituais dentro.",
          "Cada ritual da ficha mostra de onde veio: a habilidade que o concedeu, a etapa, se está no grimório e se conta no limite. Um ritual sem concessão continua legítimo — registro da mesa, aprendizado em campo ou ficha anterior — e o menu dele oferece prendê-lo a uma concessão aberta, sem criar outra cópia.",
          "\"Os Limites da Compreensão Humana\" descrevia um teto de perícias, que não é a regra dessa página do livro. Agora ela é o limite de rituais por aprendizado lento, e ganhou uma irmã para o aprendizado em campo. Uma ficha que já tinha a chave ligada não recebia nada antes e passa a receber a regra certa.",
        ],
        "Corrigido": [
          "Exportar e importar uma ficha não perde mais de onde cada ritual veio. A importação troca todos os ids, então o arquivo leva cada vínculo como posição na lista e a importação o refaz — só quando o ritual daquela posição ainda é o mesmo. Quando não é, nenhum vínculo é refeito no palpite: a concessão volta a ficar pendente, com os rituais do lado.",
        ],
        "Técnico": [
          "Não requer nada do backend: nenhum `.gs` mudou, não há setupRama() a rodar e não há implantação nova a criar. O que a versão acrescenta mora em `ordem.escolhas`, e o schemaVersion continua 8. Um site antigo abrindo uma ficha da v2.17 mostra os rituais e ignora os vínculos, sem apagá-los.",
          "O vínculo é com o ID do ritual na ficha, e um ritual ocupa uma concessão só: a etapa mais antiga reivindica primeiro, e a segunda que apontar para ele aparece com o motivo, sem apagar nada. Nada da conta é gravado — quantos faltam, o limite e a separação entre conhecido e grimório saem do motor a cada leitura.",
          "O círculo é conferido na ETAPA que concedeu: uma concessão de NEX 20% continua só de 1º círculo num personagem de NEX 99%. Trocar trilha, classe ou baixar o NEX não apaga ritual: a concessão some, o registro fica guardado com o motivo e o vínculo volta sozinho se a concessão voltar.",
          "Com nível e NEX separados, cada benefício olha o que é dele: as concessões de classe e de trilha seguem o NÍVEL, e Aprender Ritual continua olhando o NEX de exposição (Sobrevivendo ao Horror, p. 98). Aprender um ritual sobe o NEX pelo círculo dele (p. 99), e isso a ficha avisa em vez de fazer sozinha.",
          "js/ordem/aprendizado.js é novo: ele responde \"quantos rituais, de que círculo, vindos de onde, guardados onde\" sem tela, sem ficha e sem o catálogo de rituais carregado. A tabela dos rituais concedidos pelo nome é conferida contra o catálogo por teste.",
          "Testes: 1687 no modelo (126 novas), 812 no backend e 219 no transporte do frontend. Vinte e cinco mutações propositais nas garantias novas; todas foram pegas por algum teste.",
        ],
      },
    },
    {
      versao: "2.16.0",
      codinome: "PISTA",
      data: "20/09/2026",
      mudancas: {
        "Performance": [
          "Abrir a mesa deixou de carregar as fichas. O painel desenha os cartões a partir de um resumo gravado junto com cada ficha, em vez de abrir as oito fichas inteiras e jogar fora quase tudo: numa mesa de oito personagens, o que atravessa a planilha caiu de 525 KB para 27 KB, e o que o navegador baixa, de 124 KB para 6,6 KB. Os números do cartão continuam sendo calculados pelas mesmas regras, no navegador.",
          "As fotos e os avatares saíram das listagens. Em vez da imagem, a listagem manda a VERSÃO dela, e o navegador pede em lote só as que ainda não tem — começando pelos cartões que estão à vista. O que já foi baixado fica guardado no aparelho e só é buscado de novo quando a imagem muda. \"Meus personagens\" caiu de 60 KB para 1,1 KB de resposta; o editor de participantes, de 61 KB para 2,5 KB.",
          "Uma página do histórico deixou de custar o histórico inteiro. Antes, mostrar 25 rolagens varria as 1.500 linhas da aba; agora um índice de uma coluna acha as rolagens da campanha e a página lê só o que vai mostrar — de 254 KB para 65 KB, e a décima página custa menos do que a primeira custava.",
          "Abrir uma ficha ficou mais barato: o manifesto passou a guardar ONDE os blocos estão, e a leitura vai direto lá em vez de varrer a aba de blocos inteira (9 → 7 chamadas). Salvar também (20 → 17), e a aba parou de crescer a cada gravação: a ficha roda entre as mesmas faixas de linhas.",
          "Abrir uma campanha carrega a aba que está aberta, e só ela: a Visão geral mostra participantes, não fichas, então a mesa passou a ser buscada quando alguém abre Personagens, Combate ou Notas. O lote de abertura caiu de 558 KB para 35 KB.",
        ],
        "Adicionado": [
          "Medição de verdade, para quando \"está lento\": ligarDiagnostico(), no editor do Apps Script, faz cada requisição registrar quanto tempo passou no servidor, quantas chamadas à planilha ela fez, quantas fichas remontou e quanto do cache acertou. No navegador, RAMARede.medicoes() separa o tempo do servidor do tempo de rede. Desligado por padrão, não grava nada na planilha e não registra token, nome nem conteúdo de ficha.",
          "reconstruirResumos(), no editor: refaz em lote o resumo do painel das fichas gravadas antes desta versão, 25 por vez, com ponto de retomada. Não é obrigatório — cada ficha ganha o dela na próxima gravação.",
          "A capa da campanha aparece também na lista de campanhas, no lugar das iniciais. Ela chega pelo mesmo caminho das outras imagens: a lista manda a versão, o navegador pede em lote e reaproveita o que já baixou.",

        ],
        "Alterado": [
          "O botão do histórico diz \"Carregar mais\", sem contar quantas faltam. Contar exigia varrer o histórico inteiro a cada página — e, para quem não é mestre, a conta ainda incluía as rolagens ocultas, que essa pessoa nem vê.",
          "Um cartão da mesa continua de pé mesmo que os blocos daquela ficha se percam: ele mostra os últimos números confirmados, e o erro aparece ao abrir ou ajustar a ficha, que são os caminhos que tocam o conteúdo. Sem resumo gravado, o cartão volta a dizer que a ficha não se montou, como na v2.15.",
          "Desfazer a última gravação (restaurarGeracaoAnterior) também acerta o cartão da mesa, em vez de deixá-lo mostrando o que foi desfeito.",
        ],
        "Corrigido": [
          "O histórico podia pular uma rolagem ao carregar mais. A página seguinte era pedida por posição (\"pule 25\"), e uma rolagem nova no topo empurrava todas uma casa. Agora ela é pedida por cursor — \"mais velhas que esta\" —, e nada é repetido nem pulado, nem com a mesa rolando dados enquanto alguém lê.",
        ],
        "Técnico": [
          "Requer nova implantação dos três .gs e setupRama(), que acrescenta a coluna `resumo` em PERSONAGENS. Nenhuma ficha é convertida e nada é apagado; rodar duas vezes dá o mesmo resultado. Sem o setup, o painel funciona como na v2.15 (remontando as fichas) e conferirInstalacao() avisa.",
          "Site e servidor mudam juntos duas respostas: as listagens mandam a versão da foto e do avatar em vez da imagem, e o histórico pagina por cursor. Site antigo com servidor novo mostra as iniciais no lugar das fotos e um \"Carregar mais\" que repete a primeira página; publique os dois na mesma janela.",
          "A gravação de ficha parou de APAGAR linhas na aba de blocos: ela deixa em branco a faixa que saiu de circulação e escreve a geração nova nela. Apagar deslocaria todas as linhas de baixo e envelheceria o localizador das outras fichas. Quem apaga é limparBlocosOrfaos(), que agora recolhe também as linhas em branco — e, depois dela, a primeira leitura de cada ficha usa o índice e a gravação seguinte grava a pista nova.",
          "Ficam vivas três faixas por ficha: a que vale, a anterior (ponto de volta) e a reutilizável, que é onde a próxima gravação escreve. Uma gravação que morre no meio estraga só a reutilizável — a que vale e o ponto de volta ficam inteiros.",
          "O diretório de contas (id → nome) virou uma entrada de cache de cinco minutos, no lugar de quatro varreduras da aba USUARIOS por tela. Ele guarda usuário, nome e se a conta está ativa; nada mais. Trocar o próprio nome apaga a entrada na hora.",
          "testes/medir.js ganhou cenários (cache vazio e aquecido, ficha de 300 KB, mesa de dois e de oito, avatares), a opção --backend para medir outra versão sobre os mesmos dados e --comparar para pôr as duas lado a lado.",
          "A imagem de um cartão é pedida quando ele chega perto da tela, mas com prazo: se o navegador não avisar que ele está à vista — aba em segundo plano, página ainda não pintada —, ela é pedida assim mesmo depois de um instante. Priorizar o que está à vista é otimização; a imagem chegar é requisito.",
          "Testes: 1561 no modelo, 812 no backend (111 novas) e 219 no transporte do frontend (25 novas). Vinte e uma mutações propositais nas garantias novas; vinte foram pegas por algum teste.",

        ],
      },
    },
    {
      versao: "2.15.0",
      codinome: "MOSAICO",
      data: "18/09/2026",
      mudancas: {
        "Corrigido": [
          "Ficha grande deixava de salvar. A ficha inteira morava numa célula da planilha, e a célula do Google aceita 50 mil caracteres: passando de ~45 mil, o servidor recusava a gravação e o site tentava de novo para sempre, sem dizer por quê. Agora a ficha é guardada em blocos e salva, reabre e é editada inteira — nada é cortado e ninguém precisa simplificar a ficha.",
          "Ficha corrompida abria em branco. Um JSON ilegível virava uma ficha vazia na tela — e uma ficha vazia na tela é uma ficha que alguém edita e salva por cima da original. Agora a leitura confere o conteúdo e, se ele não se montar, a ficha não abre: aparece o motivo, e nada é gravado por cima.",
          "A resposta perdida virava conflito com a própria gravação. Quando o servidor terminava de gravar mas a resposta não chegava ao navegador, a nova tentativa era acusada de conflito (e o painel do mestre dizia que o recurso tinha \"mudado em outro aparelho\"). Agora cada gravação leva um id de operação, a repetição é o mesmo pedido, e o servidor a reconhece sem aplicar de novo.",
          "No painel do mestre, um clique feito enquanto um ajuste falhava no caminho podia ser descartado. A fila agora repete o ajuste que falhou e manda o clique mais novo em seguida.",
        ],
        "Adicionado": [
          "A ficha em blocos: uma aba nova, PERSONAGENS_BLOCOS, guarda cada ficha em quantos pedaços forem precisos, todos abaixo do limite seguro da célula, com um manifesto na linha do personagem (geração, quantidade de blocos, tamanho e SHA-256 do texto). Cada gravação escreve uma geração nova, confere o que a planilha guardou e só então troca o manifesto, numa gravação de uma linha — uma falha no meio deixa a versão anterior inteira.",
          "Limite total de uma ficha: 1 milhão de caracteres (antes, os 45 mil de uma célula). Acima dele a gravação é recusada com o tamanho e o limite na mensagem, nada se perde na tela e o site para de insistir sozinho — oferecendo exportar a ficha.",
          "Exportar ficha ganhou \"Baixar arquivo\": a ficha vem num .json pronto, em vez de só uma caixa de texto para copiar — a cópia de segurança de uma ficha grande.",
          "Ferramentas no editor do Apps Script: diagnosticarPersonagem(id) diz como a ficha está guardada e se ela se monta (sem imprimir o conteúdo); restaurarGeracaoAnterior(id) faz a versão anterior voltar a valer, depois de conferi-la; limparBlocosOrfaos() recolhe os blocos que nenhuma ficha aponta. conferirInstalacao() passa a avisar quando há blocos sem dono.",
        ],
        "Alterado": [
          "Toda leitura e gravação de ficha passa por uma camada só no backend — abrir, criar, salvar, duplicar, importar, excluir, o ajuste rápido do mestre, o resumo de recursos, os cartões da mesa e os recursos do combate. O navegador continua recebendo a ficha inteira, como antes, sem saber de blocos.",
          "A ficha antiga não é convertida de uma vez: ela continua abrindo como sempre e passa para blocos sozinha na próxima gravação que der certo.",
          "O vínculo de campanha passa a valer pela coluna do personagem, que é a que decide permissão: tirar ou pôr uma ficha numa mesa grava só colunas, sem reler nem reescrever a ficha, e a ficha aberta mostra sempre o vínculo da coluna.",
          "Uma ficha que não se monta aparece no painel da mesa como tal, sem números nem botões de ajuste — e as outras fichas da mesa continuam carregando.",
          "As mensagens de erro de gravação dizem o motivo (limite total, ficha que não se monta, arquivo que não confirmou a gravação) sem nunca sugerir apagar habilidades, rituais ou anotações.",
          "Criar, importar e duplicar personagem podem ser repetidos com segurança quando a resposta demora: a mesma criação chegando de novo devolve o personagem que a primeira criou.",
        ],
        "Performance": [
          "Abrir e salvar uma ficha custam mais chamadas à planilha, contadas no simulador: salvar 13 → 18, abrir 5 → 9, ajuste do mestre 9 → 17 — o preço de conferir cada gravação e cada leitura. Os blocos de uma ficha nascem lado a lado e são lidos numa chamada; a limpeza reaproveita a varredura já feita; a grade da aba só é consultada quando a gravação não cabe. A listagem de personagens não mudou e não toca nos blocos.",
        ],
        "Técnico": [
          "Requer nova implantação do Apps Script (os três .gs) e setupRama(), que cria a aba PERSONAGENS_BLOCOS, a coluna armazenamento no fim de PERSONAGENS e o formato texto do conteúdo dos blocos. Nenhuma ficha é convertida, nenhuma aba, linha ou coluna é apagada ou movida, e rodar duas vezes dá o mesmo resultado. Sem o setup, as fichas antigas abrem e nenhuma salva (instalacao_incompleta).",
          "Cada bloco é gravado entre marcadores e a coluna é texto puro: um pedaço de JSON nunca vira fórmula, número ou data. O corte nunca parte um emoji ao meio.",
          "comTrava() passa a chamar SpreadsheetApp.flush() antes de soltar a trava: o Apps Script guarda as escritas num buffer, e sem isto a próxima execução podia ler a planilha sem elas — e a resposta \"salvo\" sair antes de a gravação existir.",
          "O cache de cabeçalhos das abas passa a ter a assinatura das colunas declaradas na chave. Sem isso, voltar a implantação para a v2.14 com o mapa da v2.15 no cache apagaria o manifesto das fichas em blocos na primeira gravação — conferido rodando o backend real da v2.14 sobre a mesma planilha simulada. Voltar a uma versão anterior continua desaconselhado: ela não abre as fichas em blocos (o site avisa que o servidor precisa ser atualizado), mas o manifesto e os blocos sobrevivem, e reimplantar a v2.15 devolve tudo.",
          "O simulador do Apps Script dos testes faz o que o Google faz: recusa célula acima de 50 mil caracteres, converte texto em fórmula, número ou booleano, troca meio emoji por U+FFFD, tem grade de linhas, não deixa apagar todas as linhas, e permite derrubar uma chamada ou pôr outra execução no meio de uma leitura. Com ele, o defeito original aparece nos testes.",
          "Testes: 1546 no modelo (as 15 a mais são as conferências do versionamento sobre este registro), 701 no backend (232 novas) e 194 no transporte do frontend (43 novas). Dezoito mutações propositais na camada de blocos e cinco no salvador e na fila, cada uma pega por algum teste.",
        ],
      },
    },
    {
      versao: "2.14.1",
      codinome: "HOSPEDEIRO",
      data: "17/09/2026",
      mudancas: {
        "Corrigido": [
          "Trilha Possuído: a ficha deixava escolher poder de ocultista. “Sempre que receber um novo poder de ocultista, em vez disso você recebe o poder Transcender” (Poder Não Desejado, Sobrevivendo ao Horror, p. 28). Agora as seis vagas de poder de ocultista — e o poder de ocultista da Versatilidade, que é a mesma coisa por outra porta — só aceitam Transcender: a tela mostra Transcender sozinho, com o motivo e a fonte escritos.",
          "Poder geral entra na troca, porque o Sobrevivendo ao Horror o define como poder de todas as classes (p. 33): recebê-lo seria receber um poder de ocultista.",
          "O que não é poder de ocultista continua livre para o Possuído: o primeiro poder de outra trilha (na Versatilidade e em Ele Me Ensina), poder de outra classe e poder paranormal. E o Transcender recebido pela troca custa a Sanidade daquele aumento de NEX, como qualquer outro.",
          "Ficha feita antes, ou troca de trilha: a escolha antiga NÃO é apagada. Fica marcada com o motivo, os efeitos dela ficam suspensos, e a mesa pode mantê-la com “Manter mesmo assim”.",
        ],
        "Alterado": [
          "O resumo de Poder Não Desejado traz os números do livro: 3 pontos de possessão mais 2 por Transcender, gasto até a Presença por turno, 10 PV ou 2 PE por ponto e 1 ponto de volta ao dormir. Os pontos de possessão continuam com a mesa — a ficha não tem esse recurso, e a habilidade diz isso.",
          "Vaga de escolha com uma opção só não mostra mais busca, filtros nem contagem.",
        ],
        "Técnico": [
          "Com NEX & Experiência ligada a troca não é aplicada: Transcender deixa de ser poder de classe (SAH p.98) e não sobra poder para receber no lugar. O livro não resolve o encontro das duas regras; a vaga fica livre, e a divergência está nas lacunas de docs/ORDEM-REGRAS.md.",
          "Mudaram só js/ordem/progressao.js, js/ordem/poderes.js e js/paginas/ordem-escolhas.js. Sem backend e sem schema: esta versão não pede nova implantação do Apps Script (a da v2.14.0 continua necessária para a biblioteca Homebrew de rituais).",
          "Testes: 1531 verificações no modelo (44 novas), 469 no backend, 151 no transporte do frontend e 131 na página testes/biblioteca.html.",
        ],
      },
    },
    {
      versao: "2.14.0",
      codinome: "COMPÊNDIO",
      data: "17/09/2026",
      mudancas: {
        "Adicionado": [
          "Aba Rituais da ficha de Ordem: botão “Da biblioteca”, no mesmo padrão das outras bibliotecas, com duas origens — Ordem Paranormal (o catálogo dos dois livros) e Homebrew (os rituais da própria conta e os que outras contas publicaram). Criar ritual à mão continua exatamente como era.",
          "Catálogo oficial com 98 rituais: os 82 do livro básico (toda a Lista de Rituais, p. 122–143) e os 16 do Sobrevivendo ao Horror (p. 48–56). Cada entrada traz elemento, círculo, execução, alcance, alvo, área ou efeito, duração, resistência, resumo em redação própria, as versões que existem, os requisitos, o custo em PE e o livro com a página.",
          "Filtros do material: elemento (Conhecimento, Energia, Morte, Sangue, Medo e “Todos”), círculo (1º ao 4º e “Todos”) e livro, que só aparece porque há duas fontes. Cada filtro mostra quantos resultados tem contando os outros, a busca ignora acento e maiúsculas, e a busca, os filtros e a posição da lista continuam onde estavam depois de cada inclusão.",
          "Cada resultado mostra nome, elemento e círculo, com custo, execução, alcance e duração de relance; abrir mostra os campos, os efeitos, as versões com o custo adicional e o total, os requisitos, as regras que acompanham (componentes, Custo do Paranormal, Invocando o Medo) e o que a ficha faz — ou não faz — com aquele ritual.",
          "“Adicionar à ficha” preenche os campos e as versões de uma vez, sem copiar descrição nem cadastrar dano à mão. Adicionar NÃO é conjurar: nenhum PE é gasto, nenhum dado é rolado, nenhum efeito é aplicado, e a confirmação diz isso. Um clique duplo não vira dois registros; incluir de novo, de propósito, cria outra cópia com id independente e a janela informa quantas já existem.",
          "Rolagens por versão, com tipo: dano continua dano, cura aparece como cura (“Cura — Ritual · Versão”, no mostrador e no histórico da campanha) e o que não é nem um nem outro aparece com o rótulo do livro (PV temporários, dado de auxílio). Ritual sem expressão de dados não ganha botão nenhum — dos 98, 61 não têm dado para rolar.",
          "Avisos da ficha ao consultar um ritual, sem bloquear nada: círculo acima do que a classe conjura, custo total além do limite de PE por turno, forma avançada que pede afinidade, preço em Sanidade dos rituais de Medo e a DT de resistência da ficha (10 + nível de exposição + Presença, OPRPG p. 121).",
          "Campos novos no ritual, nas duas fichas: Elemento, Execução, Área, Resistência e Descrição. Alvo, Área e Efeito são três campos diferentes, como no livro — um ritual usa o que precisa. Os rótulos continuam configuráveis por seção.",
          "Editor de versões com dano extra (a parte fixa de um 3d4+3), custo adicional em PE, requisito e o que a versão muda em relação à básica. As rolagens que vieram do catálogo são preservadas e mostradas.",
          "Homebrew de rituais: o tipo `ritual` existe na biblioteca, com o MESMO editor e o mesmo schema da ficha. “Enviar à biblioteca” aparece no menu de cada ritual da ficha, e a página Homebrew lista, cria e edita rituais como faz com itens, criaturas e habilidades.",
        ],
        "Alterado": [
          "O texto longo do ritual saiu do campo “Efeito” e passou para “Descrição”, porque “Efeito:” é uma das linhas do livro (o que o ritual cria). A ficha antiga é migrada na leitura: o texto vai para Descrição e o rótulo personalizado vai com ele — quem chamava o campo de “O que faz” continua vendo “O que faz”. Nada é apagado.",
          "A faixa de rolagens do cartão do ritual mostra o tipo de cada uma e o custo em PE da forma básica e das versões avançadas.",
          "O estado vazio da aba Rituais oferece os dois caminhos: criar à mão ou abrir a biblioteca.",
        ],
        "Conteúdo": [
          "Livro básico: os 82 rituais do capítulo (Conhecimento 19, Energia 19, Morte 19, Sangue 19 e Medo 9, contando Amaldiçoar Arma nos quatro elementos em que o livro a coloca), com as formas discente e verdadeira que cada um tem.",
          "Sobrevivendo ao Horror: os 16 rituais novos (quatro por elemento, de Conhecimento, Energia, Morte e Sangue).",
          "Divergências registradas entrada por entrada: Milagre Ionizante impresso como 3º círculo num capítulo com um ritual por círculo, Deflagração de Energia sem duração e com dano “3d10 x 10”, Eco Espiral e Transfusão Vital sem expressão fixa para rolar, Espirais da Perdição com a mesma penalidade nas duas formas avançadas, “Alvos” no plural em três rituais, “Alvo ou Área” em Dissipar Ritual e a área de Purgatório escrita como alvo.",
        ],
        "Técnico": [
          "Novos js/ordem/rituais-dados.js (o catálogo como dado puro, carregado sob demanda na primeira abertura da janela e congelado na memória), js/ordem/rituais.js (busca, filtros, apresentação, a cópia que vira ritual de ficha, o bloco `ordem` do ritual e os avisos da ficha) e js/paginas/ficha-rituais-biblioteca.js (a janela). Nenhuma página carrega o catálogo junto, e a ficha nunca o envia na gravação.",
          "listar_homebrew e salvar_homebrew aceitam o tipo `ritual`. Requer nova implantação do Apps Script (só backend/Codigo.gs mudou) — sem ela, a biblioteca de rituais Homebrew fica vazia, porque o servidor antigo grava o tipo como `item`. setupRama() não é necessário: nenhuma aba nova.",
          "schemaVersion 7 → 8, com a única migração do projeto: `efeito` → `descricao` no ritual (texto e rótulo), feita na leitura de fichas de schema 7 ou menor. Uma aba aberta na versão anterior recusa a ficha nova e pede para recarregar, em vez de gravar por cima.",
          "O editor de ritual da ficha é reaproveitado pela página Homebrew (RAMASecaoRituais.camposDoRitual), para não existirem dois formulários de ritual. RAMAUI.vazio ganhou ação secundária.",
          "Documentação: três trechos de docs/ORDEM-REGRAS.md que a v2.13.0 deveria ter atualizado (mapa dos arquivos, proteção em uso com escudo e proteção pesada, e a linha de equipamentos do SAH) não tinham sido aplicados; entraram agora.",
          "Testes: 1487 verificações no modelo (122 novas), 469 no backend (9 novas), 151 no transporte do frontend (13 novas) e a página testes/biblioteca.html, que agora cobre as duas bibliotecas no navegador — 131 verificações, 133 em largura de celular.",
        ],
      },
    },
    {
      versao: "2.13.0",
      codinome: "ALMOXARIFADO",
      data: "17/09/2026",
      mudancas: {
        "Adicionado": [
          "Inventário da ficha de Ordem: botão “Da biblioteca”, no mesmo lugar e com o mesmo desenho do da aba Habilidades, com duas origens — Ordem Paranormal (o catálogo dos dois livros) e Homebrew (os itens da própria conta e os que outras contas publicaram). Criar item à mão continua exatamente como era.",
          "Catálogo oficial com 244 entradas: 183 itens (45 armas, 9 munições, 3 proteções, 79 equipamentos gerais e paranormais e 47 itens amaldiçoados) e 61 melhorias (26 modificações e 35 maldições). Cada entrada traz nome, tipo e classificação, categoria de 0 a IV, espaços, resumo em redação própria, as propriedades mecânicas que se aplicam e o livro com a página.",
          "Cinco abas de navegação — Armas, Munições, Proteções, Geral e Itens Amaldiçoados —, com seções por dentro (armas simples, táticas e pesadas; acessórios, explosivos, operacionais e paranormais; maldições por tipo de item), busca por nome que ignora acento e maiúsculas, e filtros de fonte, tipo de equipamento, categoria e elemento. A categoria de navegação e a categoria de equipamento são campos diferentes e aparecem separadas.",
          "Cada resultado mostra um resumo compacto — dano, crítico, alcance, tipo de dano, Defesa, duração ou conteúdo da munição, categoria, espaços e a fonte — e abre os detalhes só quando alguém pede, com efeitos, requisitos, o que a ficha automatiza, o que fica no controle manual e as notas de conferência do livro.",
          "“Adicionar ao inventário” cria uma cópia independente na ficha, com id próprio e referência à origem. A quantidade aparece onde faz sentido (munição, consumível, granada, catalisador, medicamento), a confirmação é discreta, a janela continua aberta com a mesma busca e os mesmos filtros, e um clique duplo não vira dois itens — clicar de novo, de propósito, vira.",
          "Arma do catálogo alimenta os botões Ataque e Dano que já existiam: perícia de Ordem (Luta ou Pontaria, com grau e poderes), dados do atributo, arma ágil, penalidade de dados da motosserra, margem de ameaça e multiplicador, alcance, dano alternativo (duas mãos, dois canos, baioneta fixada) e a tabela de 1d6 do Arcabuz dos Moretti.",
          "Proteção do catálogo entra GUARDADA e só soma Defesa quando posta em uso. Escudo agora é um tipo próprio e acumula com a proteção vestida (OPRPG p. 62); proteção pesada em uso tira 5 das perícias que sofrem penalidade de carga.",
          "Modificações e maldições não entram como itens: no menu do item, “Modificações e maldições…” abre a biblioteca já na aba certa, mostra o que aquele item aceita e aplica como um retrato guardado nele. Categoria sobe I por modificação e II na primeira maldição (I nas seguintes), iguais não se acumulam, Reforçada não combina com Discreta, Ferrolho automático não entra em arma já automática e maldições de elementos opressores não convivem no mesmo item.",
          "Aba Inventário da ficha de Ordem: aviso quando a patente ainda não libera itens amaldiçoados, painel “Preço das maldições” com o custo de cada elemento e aviso de item que passou da categoria IV.",
          "Editor do item numa ficha de Ordem: “Como a arma ataca” (perícia, proficiência, tipo, empunhadura, alcance, tipo de dano, munição, atributo somado ao dano, ágil, automática), “Tipo de proteção” (leve, pesada ou escudo) e a lista de modificações e maldições aplicadas, com Remover.",
        ],
        "Alterado": [
          "Na ficha de Ordem, o cartão do item mostra Dano, Crítico e Defesa EFETIVOS — com o que as modificações somam — e a composição da Defesa lista a proteção e o escudo em parcelas separadas. Os valores-base continuam gravados no item, e tirar a modificação devolve os números originais.",
          "A perícia de ataque de uma arma numa ficha de Ordem passou a ser uma perícia de Ordem, escolhida no editor. Uma arma criada antes desta versão continua atacando: a ficha lê a perícia universal que ela já apontava, pelo nome, e o dano extra digitado à mão continua valendo.",
          "A ficha Universal não muda: a janela continua só com a Homebrew, sem catálogo de Ordem, e os itens dela não ganham campo novo nenhum.",
        ],
        "Conteúdo": [
          "Livro básico: Tabela 3.3 (34 armas), 3.4 (munições), 3.5 (modificações de armas e de munições), 3.6 (proteções), 3.7 (modificações de proteções), 3.8 (equipamentos gerais), 3.9 (modificações de acessórios), 3.10 (itens paranormais), os 28 itens amaldiçoados especiais e as 35 maldições para armas, proteções e acessórios (p. 144–151).",
          "Sobrevivendo ao Horror: Tabela 1.4 (11 armas e a modificação Carregador rápido), Tabela 1.5 (45 acessórios, explosivos, itens operacionais, medicamentos, catalisadores e itens paranormais, com as duas modificações do capítulo) e Tabela 1.6 (19 itens amaldiçoados).",
          "Ficaram fora por não serem itens: coronhada, armas improvisadas e ataques desarmados, a contagem de munição opcional (que aparece como nota nas munições e nas armas de fogo) e a fabricação em campo. Onde os dois livros divergem, o catálogo segue um deles e diz qual — a picareta usa as estatísticas do Sobrevivendo ao Horror, e não as da marreta do livro básico.",
        ],
        "Técnico": [
          "Novos js/ordem/itens-dados.js (o catálogo como dado puro, carregado sob demanda na primeira abertura da janela e congelado na memória), js/ordem/itens.js (busca, filtros, apresentação, a conversão de uma entrada em item de ficha e as regras de aplicação de modificações) e js/paginas/ficha-inventario-biblioteca.js (a janela). Nenhuma página carrega o catálogo junto, e a ficha nunca o envia na gravação: o item guarda só a própria cópia.",
          "listar_homebrew aceita `tipos`: o servidor filtra por tipo antes de ler o conteúdo, e habilidade e criatura não chegam à biblioteca de itens. Requer nova implantação do Apps Script (só backend/Codigo.gs mudou) — sem ela a janela filtra no navegador e funciona igual. setupRama() não é necessário: nenhuma aba nova.",
          "schemaVersion 6 → 7, sem conversão: os campos novos do item são opcionais e uma ficha 6 abre igual. A subida impede que uma aba ainda aberta na versão anterior descarte esses campos ao gravar.",
          "Testes: 1363 verificações no modelo (198 novas), 460 no backend (13 novas), 138 no transporte do frontend (18 novas) e uma página nova — testes/biblioteca.html — que abre a janela de verdade no navegador e confere origens, busca, filtros, inclusão de cada tipo, aplicação de modificação, teclado e largura de celular (86 verificações).",
        ],
      },
    },
    {
      versao: "2.12.0",
      codinome: "VIGÍLIA",
      data: "17/09/2026",
      mudancas: {
        "Adicionado": [
          "Campanha: a mesa se atualiza sozinha. Quem está com a campanha aberta vê, sem recarregar a página, os recursos, iniciativas, rodada e turno, participantes, permissões, capa, documentos e rolagens que outra pessoa mudou. Não é tempo real: o navegador pergunta a cada ~8 s nas abas Personagens e Combate e a cada ~20 s nas outras, para de perguntar com a página escondida e espera mais depois de uma falha — uma mudança costuma chegar em 2 a 15 s.",
          "Visão geral: capa da campanha. O mestre importa uma imagem, ajusta o recorte numa prévia na proporção da faixa (aproximação e posição, arrastando ou pelas setas) e salva, troca ou remove. A capa segue a visibilidade da campanha.",
          "Aba Personagens: os jogadores veem os recursos atuais e máximos de todos os personagens da mesa — PV, PE e SAN nas fichas de Ordem, os status configurados nas universais —, editam só os dos próprios personagens e têm “Abrir ficha” só neles.",
          "Chave do mestre “Esconder status dos jogadores”, na aba Personagens: ligada, cada jogador vê os recursos só dos próprios personagens, nos cartões e na lista do combate. O servidor deixa de enviar os números dos outros, e quem está com a campanha aberta recebe a mudança sozinho.",
          "Combate: rodada e turno. “Iniciar combate” começa a rodada 1 com o primeiro da ordem; “Próximo turno” e “Voltar turno”, só do mestre, seguem a iniciativa, mudam de rodada no fim da ordem e não voltam antes do começo. O turno é guardado pelo participante e continua certo depois de recarregar, reordenar, acrescentar ou remover alguém.",
          "Combate: a ficha do participante selecionado abre num painel ao lado da lista (numa gaveta, no celular), só para o mestre. Personagem abre a própria ficha, com o mesmo salvamento e as mesmas rolagens; criatura mostra a instância deste combate, e mexer na vida dela não muda o modelo nem as outras cópias.",
          "Carregamento: toda operação com a planilha acende uma barra fina no topo, e o botão que a disparou mostra “Salvando…”, “Enviando imagem…” ou “Removendo…” até terminar, sem aceitar um segundo clique. As atualizações automáticas mostram só um selo discreto “Atualizando…”. Falha de rede oferece “Tentar de novo”.",
        ],
        "Alterado": [
          "Combate: iniciativa e vida de criatura esperam ~5 s sem nova digitação (~1,2 s para vida) e sobem juntas, num lote. A barra “Alterações pendentes” mostra quando vai salvar e tem “Salvar agora”. Enquanto houver iniciativa por enviar, turno, iniciar, encerrar e remover ficam travados, com o motivo. Trocar de aba ou esconder a página envia o que falta; fechar a página com algo pendente pede confirmação.",
          "“Quem pode ver” de cada combate saiu do menu de opções e foi para os controles abaixo da lista.",
          "Clicar no nome de um participante do combate o seleciona para consulta — não passa a vez.",
        ],
        "Corrigido": [
          "Combate: digitar várias iniciativas seguidas disparava gravações com a mesma revisão. A segunda voltava como conflito, a tela recarregava e a iniciativa ainda sendo digitada se perdia. Iniciar e encerrar também recarregavam depois de um tempo fixo, às vezes antes de a gravação terminar.",
          "Combate: um conflito real (outro mestre, outra aba) não descarta mais tudo. O que é independente é reaplicado; quando as duas pessoas mudaram o mesmo campo, a tela pergunta qual valor fica. Uma resposta perdida pela rede é repetida sem ser aplicada duas vezes — um “Próximo turno” não pula ninguém.",
        ],
        "Removido": [
          "O bloco “Panorama” da Visão geral da campanha.",
        ],
        "Técnico": [
          "Novas ações: sincronizar_campanha (marcas de cada parte da campanha, lidas do cache), ler_capa_campanha e salvar_capa_campanha (aba nova CAMPANHA_CAPAS), atualizar_resumo_personagem (o máximo de PV, PE e SAN guardado na ficha de Ordem, para a mesa) e atualizar_combate (lote de operações com rev e opId, tudo ou nada). listar_personagens_campanha e listar_combates filtram os recursos no servidor; salvar_combate preserva turno e opIds. Novos js/sincronia.js, js/combate-turnos.js (as regras de turno do servidor, conferidas pelos testes) e js/combate-fila.js; RAMAApi.aoOperar e RAMAUI.ocupar.",
          "Requer nova implantação do Apps Script com os três arquivos (Dados.gs, Codigo.gs e Campanhas.gs) e rodar setupRama() para criar a aba CAMPANHA_CAPAS, antes de publicar o site. Nada é migrado nem apagado: combates antigos em andamento começam na rodada 1 com o primeiro da ordem.",
        ],
      },
    },
    {
      versao: "2.11.1",
      codinome: "ESPELHO",
      data: "13/09/2026",
      mudancas: {
        "Corrigido": [
          "Aba Personagens da campanha: os cartões de fichas de Ordem mostravam atributos, PV, Sanidade, Defesa, Bloqueio, Esquiva e deslocamento diferentes da ficha. A página não carregava o catálogo de poderes, e o cálculo ignorava a progressão inteira — aumentos de atributo, poderes, efeitos de trilha e poderes que mudam a capacidade de carga (o que ainda punha o personagem em sobrecarga). Agora o cartão mostra os mesmos números da ficha.",
        ],
        "Técnico": [
          "campanha/index.html carrega js/ordem/poderes.js antes de progressao.js. testes/executar-frontend.js lê os scripts de cada página que calcula ficha de Ordem e compara o cartão da campanha com a ficha. Não requer nova implantação do Apps Script.",
        ],
      },
    },
    {
      versao: "2.11.0",
      codinome: "BÚSSOLA",
      data: "13/09/2026",
      mudancas: {
        "Adicionado": [
          "Criação de ficha de Ordem Paranormal: a Revisão mostra, acima de “Falta decidir”, as regras opcionais que mudam a progressão — NEX & Experiência e Evolução por Patentes —, com a mesma chave da aba Regras. Assim dá para decidir se a mesa usa NEX ou nível antes de resolver as pendências.",
          "Com NEX & Experiência ligada na criação, a Revisão e a etapa Conceito pedem nível de experiência e NEX por exposição, e as pendências passam a seguir o nível.",
        ],
        "Alterado": [
          "Na criação, ligar NEX & Experiência começa o nível no equivalente ao NEX escolhido, e desligar volta o NEX ao equivalente ao nível — o personagem fica no mesmo ponto da progressão. Com decisões já tomadas, a troca pede confirmação e não apaga nada.",
        ],
        "Corrigido": [
          "Os cartões de “Falta decidir” da criação apareciam sem estilo, com o nome colado na explicação (“TrilhaEscolha uma trilha…”).",
        ],
        "Técnico": [
          "Campo `progressao` e função `deProgressao()` em js/ordem/opcionais.js. Os estilos de .ordem-pendencia, .ordem-regra e .r-interruptor saíram de css/ficha.css para css/componentes.css, porque a criação abre na página Personagens. Não requer nova implantação do Apps Script.",
        ],
      },
    },
    {
      versao: "2.10.1",
      codinome: "CAMADA",
      data: "13/09/2026",
      mudancas: {
        "Corrigido": [
          "Na página da ficha, o menu dos três pontinhos ao lado da foto de perfil abria por baixo da barra Normal/Edição, e “Sair” ficava escondido. A navegação do topo agora fica acima dessa barra.",
        ],
      },
    },
    {
      versao: "2.10.0",
      codinome: "ALISTAMENTO",
      data: "13/09/2026",
      mudancas: {
        "Adicionado": [
          "Aba Personagens da campanha: botão “+ Adicionar personagem”, para mestre e jogadores. Ele lista os seus personagens que ainda não estão na campanha e adiciona com um clique, sem abrir a ficha. Personagem que está em outra campanha aparece com o aviso de que sai de lá.",
          "Ficha de Ordem Paranormal: seletor “Campanha” no modo edição (aba Geral, painel Identidade), o mesmo da ficha universal. No modo normal, a campanha aparece na identidade.",
          "O dono também pode tirar o próprio personagem da campanha pelo menu do cartão — antes só o mestre tinha essa opção.",
        ],
        "Alterado": [
          "O seletor de campanha das fichas mostra só as campanhas em que você é mestre ou jogador. Quem abre a ficha como mestre vê a campanha, mas não troca: para onde o personagem vai é decisão do dono.",
          "A mesa vazia sugere “Adicionar personagem” em vez de mandar a pessoa para a ficha.",
        ],
        "Corrigido": [
          "O mestre que editava a ficha de um jogador conseguia, salvando, levá-la para outra campanha dele — até uma em que o jogador nem estava. O servidor agora mantém a campanha de uma ficha salva por quem não é dono.",
          "Escolher na ficha uma campanha que você só observa parecia funcionar e era descartado ao salvar. Ela não aparece mais no seletor.",
          "A ficha guardada podia continuar dizendo uma campanha recusada pelo servidor. Agora a campanha dentro da ficha é sempre a que o servidor aceitou.",
        ],
        "Técnico": [
          "Novo RAMASecaoGeral.campoCampanha, usado pelas duas fichas; ctx.ehDono() e ctx.definirCampanha() na ficha (a troca também reaponta o histórico de rolagens). O botão da campanha usa listar_personagens e vincular_personagem, sem ação nova. Requer nova implantação do Apps Script (backend/Codigo.gs: criar_personagem e salvar_personagem).",
        ],
      },
    },
    {
      versao: "2.9.1",
      codinome: "SUTURA",
      data: "13/09/2026",
      mudancas: {
        "Visual": [
          "Nas perícias da ficha de Ordem Paranormal, os graus de treinamento passam a usar uma cor só (#402A7E) no nome e no bônus do grau: Treinado só com a cor, Veterano em negrito, Expert em negrito e itálico. O nome do grau continua escrito, e o estilo depende só do grau.",
        ],
      },
    },
    {
      versao: "2.9.0",
      codinome: "ALINHAVO",
      data: "13/09/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha de Ordem Paranormal, Defesa e Movimento ganha Bloqueio (bônus de Fortitude) e Esquiva (Defesa + bônus de Reflexos), cada um com a composição aberta ao clicar.",
          "Bônus extra de Defesa, Bloqueio e Esquiva dentro da composição de cada um, com Aplicar e Zerar. Funciona no modo normal e fica guardado até alguém mudar.",
          "Perícias: no modo edição, cada perícia pode usar outro atributo (com “Restaurar atributo padrão”) e ter um bônus extra. O atributo trocado muda os dados da rolagem; o extra entra no total, na rolagem, no Bloqueio e na Esquiva.",
        ],
        "Alterado": [
          "A tabela de perícias ganhou colunas alinhadas — perícia, atributo, grau, treino, extra, total, rolagem e notas — e vira um bloco compacto por perícia no celular.",
          "O grau de treinamento tem cor própria: treinado verde, veterano azul, expert laranja, sempre com o nome escrito.",
        ],
        "Corrigido": [
          "O ícone de rolar aparecia como um quadrado vazio: os pontos do dado agora aparecem.",
        ],
        "Técnico": [
          "Bloqueio, Esquiva e os extras saem de js/ordem/regras.js e chegam iguais à ficha e aos cartões da campanha. Novos campos opcionais `ordem.bonusExtra` e `ordem.periciasAjustes`; fichas antigas leem zero e atributos padrão. Não requer nova implantação do Apps Script.",
        ],
      },
    },
    {
      versao: "2.8.0",
      codinome: "PANORAMA",
      data: "13/09/2026",
      mudancas: {
        "Alterado": [
          "A aba Personagens da campanha virou uma grade de cartões compactos: foto e identificação no topo, atributos numa linha, barras de PV, PE e Sanidade no centro, estatísticas embaixo e “Abrir ficha” no rodapé. Vários cartões por linha no desktop, um no celular.",
          "O ajuste rápido fica nas barras: [−], [+] e o número, que abre um campo (Enter confirma, Esc cancela). Os atributos continuam à vista, só para consulta — a edição deles é na ficha.",
          "“Tirar da campanha” saiu de perto dos recursos e foi para um menu separado, com confirmação. A ficha não é apagada.",
        ],
        "Corrigido": [
          "Para fichas de Ordem Paranormal, o painel mostrava e ajustava os status e atributos universais de nascimento, que a ficha de Ordem não usa. Agora mostra PV, PE, Sanidade, Defesa, PE por turno e deslocamento calculados pelas mesmas regras da ficha, e o ajuste vai para os recursos de verdade.",
          "Um ajuste do mestre que batia em conflito era reenviado mesmo quando o jogador tinha acabado de mexer no mesmo recurso. Agora ele só é reenviado se aquele recurso não mudou; se mudou, a tela mostra o valor novo e avisa.",
          "O servidor aceitava um valor vazio no ajuste rápido e o gravava como 0. Agora recusa.",
          "Uma falha ao buscar os personagens aparecia como “nenhum personagem na mesa”. Agora mostra o erro, com “Tentar novamente”.",
        ],
        "Técnico": [
          "O ajuste rápido ganha o alvo `recurso` (PV, PE e Sanidade da ficha de Ordem, só o atual) e confere, pela campanha informada, que o personagem continua vinculado a ela. Outros jogadores da mesa recebem de uma ficha de Ordem alheia só a identificação.",
          "Requer nova implantação do Apps Script (backend/Campanhas.gs).",
        ],
      },
    },
    {
      versao: "2.7.1",
      codinome: "COURAÇA",
      data: "12/09/2026",
      mudancas: {
        "Corrigido": [
          "Na ficha de Ordem Paranormal, a Defesa cadastrada numa proteção não chegava à Defesa da ficha. Agora a proteção em uso soma uma vez (a quantidade não multiplica) e aparece na composição: Base 10 + Agilidade 3 + Proteção Leve 5 = 18.",
          "O resumo do item recolhido mostrava a categoria e os espaços originais mesmo com modificadores como Mochila de Utilidades. Agora mostra os valores efetivos (Categoria: I · Espaços: 0), e os detalhes explicam a transformação e a fonte.",
        ],
        "Adicionado": [
          "Botão “Usar” no cartão das proteções, com o estado à vista: só uma proteção fica em uso por vez. Sem nenhuma em uso, a composição da Defesa explica por que a do inventário não entrou.",
        ],
        "Técnico": [
          "Cabeçalho, detalhes, carga total e limites por categoria passam a ler os mesmos valores efetivos (R.itensEfetivos). Com mais de uma unidade, o resumo separa espaços por unidade e ocupação total.",
        ],
      },
    },
    {
      versao: "2.7.0",
      codinome: "TRIAGEM",
      data: "12/09/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha de Ordem Paranormal, as abas Habilidades, Rituais e Inventário têm uma barra “Ordenar” com quatro modos: Personalizada, Ordem de adição, A–Z e Z–A. O modo fica gravado na ficha e vale em qualquer aparelho.",
          "Na ordem personalizada, Subir e Descer mudam a posição de cada um — inclusive das habilidades que vêm das regras e dos itens do inventário. Com um filtro de categoria ligado, o item troca com o vizinho visível.",
          "Habilidades, pastas, itens e rituais passam a guardar quando entraram na ficha, para a ordem de adição. O que é anterior a esta versão vem primeiro, na ordem guardada.",
        ],
        "Alterado": [
          "No inventário da ficha de Ordem, a ordem padrão passa a ser a personalizada (a lista guardada) em vez de armas primeiro. A ficha universal continua como era.",
        ],
      },
    },
    {
      versao: "2.6.0",
      codinome: "VARIANTE",
      data: "12/09/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha de Ordem Paranormal, as habilidades oficiais (automáticas de classe, de trilha e poderes escolhidos) podem ser editadas no modo edição. Editar cria uma versão personalizada só daquela ocorrência, naquela ficha; o catálogo e as outras fichas não mudam.",
          "A versão personalizada mantém a automação do original, e o editor diz isso. Quando o original tem efeitos na conta, dá para desativá-los naquela ocorrência, sem mexer em outros bônus nem nos ajustes manuais.",
          "Ações “Salvar na minha biblioteca Homebrew” (sempre privada) e “Restaurar versão oficial”, que volta ao texto atual do catálogo.",
          "Botão “Excluir” nas habilidades oficiais: um poder escolhido por engano tem a escolha desfeita e a etapa volta a ficar pendente; uma habilidade automática sai da lista e da conta e fica em “Habilidades oficiais excluídas”, restaurável.",
          "Etiqueta colorida opcional abaixo do nome de habilidades e itens, nas fichas Universal e de Ordem e na Homebrew, com paleta, cor personalizada e prévia no editor. É só identificação visual: não muda elemento, categoria nem nenhuma regra.",
        ],
        "Técnico": [
          "schemaVersion sobe de 5 para 6, sem converter nenhum dado: uma aba aberta com a versão anterior deixa de gravar por cima de personalizações e etiquetas.",
          "Cada aquisição de Ordem ganha um id estável (etapa + chave do poder), usado pelas personalizações e exclusões.",
        ],
      },
    },
    {
      versao: "2.5.3",
      codinome: "FRAÇÃO",
      data: "12/09/2026",
      mudancas: {
        "Alterado": [
          "Na ficha de Ordem Paranormal, os espaços por unidade de um item aceitam qualquer número a partir de 0 (0,1, 0,3, 2,75…), guardado com duas casas decimais. Antes só frações de quarto eram aceitas.",
        ],
      },
    },
    {
      versao: "2.5.2",
      codinome: "ETIQUETA",
      data: "12/09/2026",
      mudancas: {
        "Corrigido": [
          "Num cartão de item estreito, a linha de tipo e categoria ocupava a largura inteira e o nome do item sumia.",
        ],
        "Visual": [
          "Os itens do inventário mostram o nome em destaque e, logo abaixo, os dados em rótulo e valor: Categoria e Espaços na ficha de Ordem (e Quantidade, quando há mais de um), Peso na universal, Dano nas armas e Defesa nas proteções. Tipo e classificação ficam por último, mais discretos.",
          "A descrição do item aberto usa a fonte do texto corrido, maior e mais clara.",
          "Um item simples não estica mais até a altura da arma ao lado.",
        ],
      },
    },
    {
      versao: "2.5.1",
      codinome: "REALINHO",
      data: "12/09/2026",
      mudancas: {
        "Corrigido": [
          "O campo de busca das janelas (biblioteca de habilidades e de itens, escolhas da Progressão) ocupava um bloco de mais de 200px de altura. Agora tem a altura de um campo comum.",
        ],
      },
    },
    {
      versao: "2.5.0",
      codinome: "ACERVO",
      data: "12/09/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha de Ordem Paranormal, o botão “Da biblioteca” da aba Habilidades mostra também as habilidades oficiais: abas de Combatente, Especialista e Ocultista (habilidades de classe, poderes e trilhas), Poderes gerais e Poderes paranormais por elemento, com busca.",
          "Cada habilidade oficial mostra origem, livro, resumo, afinidade, pré-requisitos e página, e avisa quando já está na ficha.",
        ],
        "Corrigido": [
          "Habilidades enviadas à biblioteca Homebrew eram gravadas como item e não apareciam em lugar nenhum como habilidade. As que já foram gravadas assim voltam a aparecer, sem migração.",
          "Janelas largas não passam mais da largura da tela no celular.",
        ],
        "Técnico": [
          "Requer nova implantação do Apps Script (backend/Codigo.gs) para a correção da Homebrew.",
        ],
      },
    },
    {
      versao: "2.4.2",
      codinome: "GAVETA",
      data: "12/09/2026",
      mudancas: {
        "Alterado": [
          "Na ficha de Ordem Paranormal, o painel “Carga e capacidade” saiu da aba Geral e virou o topo da aba Inventário, com a conta, o ajuste temporário e os itens por categoria logo acima dos itens.",
          "O painel “Poderes e habilidades” saiu da aba Geral: as habilidades automáticas, os poderes da trilha e os escolhidos agora ficam na aba Habilidades, na mesma lista das habilidades criadas à mão.",
        ],
      },
    },
    {
      versao: "2.4.1",
      codinome: "PREFÁCIO",
      data: "12/09/2026",
      mudancas: {
        "Alterado": [
          "A Home virou uma apresentação do R.A.M.A.: o que as fichas, a ficha de Ordem Paranormal, as campanhas e a biblioteca Homebrew fazem, e por onde começar.",
          "Cada seção tem um atalho direto para a aba correspondente, e a abertura leva a criar personagem.",
        ],
        "Removido": [
          "O painel de contagens e de últimos registros saiu da Home. Os personagens, as campanhas e a Homebrew continuam listados nas próprias abas.",
        ],
        "Visual": [
          "As ilustrações da Home são montadas com os traços da própria interface, sem imagens: acompanham a escala de texto do Perfil e funcionam no celular.",
        ],
        "Performance": [
          "A Home não consulta mais o servidor além da conferência da sessão.",
        ],
      },
    },
    {
      versao: "2.4.0",
      codinome: "ENCRUZILHADA",
      data: "12/09/2026",
      mudancas: {
        "Adicionado": [
          "Na ficha de Ordem Paranormal, cada pendência de progressão tem o seu botão — Escolher poder, Escolher atributo, Escolher perícias, Resolver — que abre a escolha certa, com as opções que cabem naquela etapa e o motivo das que não cabem.",
          "Catálogo de poderes com livro e página em cada entrada: os poderes de classe dos dois livros, os 34 poderes gerais e os 30 poderes paranormais do Livro de Regras e do Sobrevivendo ao Horror, e as habilidades das 24 trilhas — incluindo as nove trilhas novas do suplemento.",
          "Transcender, Versatilidade, Expansão de Conhecimento e outros poderes que dão poderes abrem a segunda escolha na mesma janela, com as opções internas de cada um (elemento, perícias, item, ritual).",
          "Afinidade elemental: ao chegar a NEX 50%, a escolha abre uma vez, com Conhecimento, Energia, Morte, Sangue ou um elemento Homebrew com nome. Dá para decidir depois; a pendência fica na Progressão.",
          "Chave “Aplicar regras de patente” na aba Regras. Desligada, a mesa define quantos itens de cada categoria são permitidos, e a configuração fica guardada para a próxima vez.",
          "Bônus temporário de capacidade, com sinal, no modo edição. A ficha mostra a conta inteira: capacidade calculada, ajuste e capacidade final.",
          "Itens de Ordem têm espaços, quantidade, categoria e grupo. A carga ocupada é calculada sozinha, e cada categoria mostra quantos itens usa contra o limite.",
          "Painel “Poderes e habilidades” na aba Geral, com tudo o que o personagem já recebeu, de onde veio e se entra na conta, entra em parte ou é anotação.",
        ],
        "Alterado": [
          "As habilidades de trilha deixaram de aparecer como “Falta decidir”: elas chegam sozinhas quando o NEX alcança a etapa. Só a trilha em si é escolhida.",
          "A criação guiada resolve as pendências no próprio resumo, com as mesmas janelas da ficha. Continua dando para criar o personagem com pendências em aberto.",
          "Revisar uma escolha no modo edição mostra antes o que sai, o que entra e quais escolhas posteriores deixam de cumprir requisito. Nada é apagado: o que perde requisito fica marcado, e a mesa pode manter mesmo assim.",
          "Aumentos de atributo e de grau escolhidos na progressão somam por cima do valor da ficha, com a conta aberta. Recarregar ou recalcular nunca concede o mesmo benefício de novo.",
        ],
        "Corrigido": [
          "A carga do inventário de Ordem ficava sempre em zero, porque os itens não tinham espaços. Agora cada item ocupa o que o livro diz — 1 espaço quando não informado.",
          "A origem Amnésico não deixava escolher as duas perícias da origem na criação.",
          "Mão Pesada e Para Bellum apareciam como “entra na conta” sem somar em rolagem nenhuma. Agora aparecem como anotação, que é o que são hoje.",
          "A aba Progressão ou Regras voltava para Geral ao recarregar a ficha.",
        ],
        "Técnico": [
          "Motor de progressão em js/ordem/progressao.js: cada vaga tem id estável (d3.poderClasse, b.aFavorita, afinidade), e os efeitos das escolhas são recalculados na ordem das etapas, nunca gravados.",
          "schemaVersion 5: o bloco de Ordem ganhou escolhas, afinidade, patente e o ajuste temporário de capacidade; os itens ganharam espaços, quantidade e categoria. Fichas antigas abrem sem migração.",
          "Uma página com o código anterior que abrir uma ficha gravada por esta versão avisa e pede para recarregar, em vez de gravar por cima.",
          "A sincronização junta escolhas de progressão feitas em aparelhos diferentes registro a registro. O catálogo de poderes só carrega nas páginas da ficha e da criação.",
        ],
      },
    },
    {
      versao: "2.3.1",
      codinome: "ÍNDICE",
      data: "11/09/2026",
      mudancas: {
        "Corrigido": [
          "O login recusava a senha certa quando a linha de cabeçalho da aba USUARIOS não estava com os nomes exatos. A v2.1 passou a ler as colunas pelo nome; sem o nome, hashSenha e salt voltavam vazios e nenhuma senha conferia — e a tela dizia “usuário ou senha incorretos”, sem nenhuma pista de que o problema era a planilha.",
          "Agora o nome continua mandando, e a posição declarada entra como rede quando o nome sumiu. Cabeçalho apagado, renomeado, em maiúsculas ou com uma coluna a mais na frente deixaram de trancar todo mundo para fora.",
          "Quando nem a rede pode agir — a posição declarada já pertence a outra coluna — o login recusa dizendo que a instalação está incompleta, em vez de acusar a senha. Esse aviso sai antes de procurar a conta, então ele não revela se o usuário existe.",
        ],
        "Técnico": [
          "conferirInstalacao() passou a listar, aba por aba, quais colunas voltam vazias e quais estão sendo lidas pela posição em vez do nome.",
          "Nova função de manutenção no editor do Apps Script: diagnosticarLogin(“luky”) diz se o pepper existe, se a conta foi encontrada e está ativa, se o cabeçalho está são e se a derivação da senha roda. Ela nunca imprime hash, salt nem pepper.",
        ],
      },
    },
    {
      versao: "2.3.0",
      codinome: "PARALELO",
      data: "10/09/2026",
      mudancas: {
        "Adicionado": [
          "O R.A.M.A. passou a ter dois tipos de ficha. Ao criar um personagem, você escolhe entre Ordem Paranormal — com as regras dos livros — e Universal, o modelo flexível de sempre.",
          "Ficha de Ordem Paranormal com criação guiada em seis passos, na ordem do livro: conceito, atributos, origem, classe, perícias e revisão. Dá para começar em NEX 5% ou já adiantado; a revisão reúne o que aquele NEX acumulou.",
          "PV, PE, Sanidade, Defesa, deslocamento, carga, limite de PE por turno e patente são calculados pelas regras. Todo número calculado abre a conta no clique: valor-base, cada bônus, cada penalidade e o total.",
          "As 28 perícias com atributo-base, grau de treinamento e bônus, com o dado certo em cada uma. Perícia que exige treinamento aparece travada quando você não é treinado nela.",
          "Catálogo com as 26 origens, as 3 classes, as 15 trilhas e as 5 patentes, cada entrada com o livro e a página de onde saiu.",
          "Área de Regras opcionais com as dez regras do Sobrevivendo ao Horror, uma chave para cada. Todas começam desligadas, e ligar mostra antes o que vai mudar.",
          "A regra de separar nível e NEX, implementada de verdade: com ela ligada, o nível manda em PV, PE, Sanidade, habilidades de classe e efeitos de origem, e o NEX passa a medir só a exposição ao Outro Lado.",
          "Ajustes manuais da mesa, com motivo anotado. Eles aparecem na composição do número, separados do que as regras produziram, e sobrevivem a qualquer recálculo.",
        ],
        "Alterado": [
          "Toda ficha criada até hoje continua funcionando exatamente como antes, e passa a ser identificada como Universal. Nenhum dado foi convertido, movido ou perdido.",
          "O tipo fica gravado num campo próprio. Nada no sistema adivinha o sistema pelo nome dos atributos, das seções ou do personagem.",
          "Não existe conversão automática entre os dois modelos nesta entrega. Ela teria de adivinhar o que vira o quê, e adivinhar aqui é perder trabalho em silêncio.",
        ],
        "Corrigido": [
          "Os poderes de origem com efeito numérico entram na conta sozinhos: Calejado, Cicatrizes Psicológicas, Patrulha, Mão Pesada, Para Bellum, Dedicação, Eu Já Sabia, Patrocinador da Ordem e Traços do Outro Lado.",
          "Recalcular a ficha nunca aplica o mesmo bônus duas vezes, nunca devolve recurso gasto e nunca apaga um ajuste da mesa. Valor calculado não é gravado: ele nasce da soma completa toda vez que alguém pergunta.",
        ],
        "Técnico": [
          "As regras de Ordem ficam numa camada própria, em js/ordem. A ficha Universal não sabe que ela existe e não recebeu nenhuma verificação de sistema.",
          "Habilidades, Rituais, Inventário e Anotações são as MESMAS seções nos dois tipos de ficha. Um ritual é um ritual.",
          "A rolagem de Ordem usa o motor de dados e o mostrador central de sempre — mesmo histórico de campanha, mesma idempotência, nenhum interpretador novo.",
          "A matriz de regras, com fonte, página e o que está automatizado, está em docs/ORDEM-REGRAS.md, junto com as lacunas que não foram preenchidas por dedução.",
        ],
      },
    },
    {
      versao: "2.2.0",
      codinome: "RAMIFICAÇÃO",
      data: "10/09/2026",
      mudancas: {
        "Adicionado": [
          "Rituais agora têm dano, e mais de uma versão. Cada versão tem nome e expressão próprios: Normal 6d8, Discente 10d8, Verdadeiro 14d8 — ou o que a sua mesa usar.",
          "Os nomes são livres. Crie, renomeie e remova versões à vontade; nenhum ritual é obrigado a ter Discente e Verdadeiro, e dois rituais podem usar vocabulários diferentes.",
          "Na ficha, cada versão com dano ganha o próprio dado ao lado do nome do ritual. O resultado sai identificado: “Dano — Crepúsculo · Discente”.",
          "A rolagem entra no histórico da campanha como qualquer outra, com autoria e visibilidade iguais às do resto.",
        ],
        "Alterado": [
          "O dano do ritual é opcional. Ritual que não causa dano deixa o campo em branco, e a versão simplesmente não aparece na ficha — campo vazio nunca vira zero.",
          "Rituais gravados antes desta versão abrem com a versão Normal em branco, sem perder nada e sem pedir nada a ninguém. schemaVersion foi para 3.",
        ],
        "Corrigido": [
          "Os botões de Ataque e Dano de uma arma só apareciam depois de abrir o item, embora existissem para não precisar disso. A causa era o próprio recolhível: um bloco fechado não desenha nada além do título, nem o que for pendurado nele depois. Agora essa faixa fica de fora, e continua à vista com o item fechado.",
        ],
        "Técnico": [
          "As versões são uma coleção com id estável, e não campos fixos chamados danoDiscente e danoVerdadeiro. O nome exibido é conteúdo; a identidade é o id — renomear uma versão não move o dano dela para lugar nenhum.",
          "A rolagem reusa o motor de dados e o mostrador central, sem segundo interpretador de expressão e sem caminho paralelo até o histórico.",
          "Duplicar um ritual gera ids novos para as versões, para a cópia não ficar colada no original na hora de conciliar duas edições.",
          "Rituais entraram no esquema de conciliação: dois aparelhos mexendo em rituais diferentes agora casam ritual a ritual e versão a versão, em vez de brigarem pela lista inteira.",
        ],
      },
    },
    {
      versao: "2.1.1",
      codinome: "DESCOMPASSO",
      data: "10/09/2026",
      mudancas: {
        "Corrigido": [
          "Abrir uma ficha ou uma campanha pedia login de novo, mesmo com a sessão válida — e o login funcionava sem resolver nada, porque o problema não era a senha. A tela inicial continuava logada, o que tornava o defeito ainda mais confuso.",
          "A causa: o site e o Apps Script são publicados separadamente, e a v2.1.0 fez essas duas telas dependerem de uma ação que só existe no servidor atualizado. Um servidor ainda na versão anterior respondia que não conhecia a ação, e o site entendia isso como sessão inválida.",
          "Agora essa ação é otimização, e não requisito: um servidor que não a conhece faz o site voltar ao caminho de sempre, sem que ninguém perceba além de a tela demorar um pouco mais.",
          "O portão de login passou a aparecer só quando o problema é mesmo a sessão. Qualquer outra recusa do servidor mostra o que aconteceu e um botão de tentar de novo, em vez de pedir uma senha que não vai adiantar.",
        ],
      },
    },
    {
      versao: "2.1.0",
      codinome: "VAZÃO",
      data: "10/09/2026",
      mudancas: {
        "Melhorado": [
          "Abrir uma ficha passou a ser uma única ida ao servidor, em vez de quatro. Abrir uma campanha, uma em vez de três. Cada ida ao Apps Script custa o tempo de ele acordar, e esse tempo era pago uma vez por chamada.",
          "As telas de lista deixaram de baixar o que não mostram. Ver os seus personagens não lê mais a ficha completa nem a foto de todos os personagens do sistema; abrir o painel da mesa não lê mais as fichas de quem não está nela.",
          "O histórico de rolagens ficou muito mais leve: uma página traz o resultado das rolagens que ela mostra, e não o de todas as que existem.",
          "Os botões de mais e menos do painel do mestre agora juntam cliques seguidos num envio só. Antes, seis cliques rápidos viravam seis gravações, cinco delas recusadas por conflito — e o número piscava de volta para um valor que ninguém pediu.",
          "Conferir quem está conectado deixou de custar duas leituras da planilha em toda requisição.",
          "Pedidos iguais disparados ao mesmo tempo pela mesma tela agora viram um só.",
        ],
        "Corrigido": [
          "Numa planilha criada na v1 e atualizada para a v2, a coluna de visibilidade entrou no fim da aba enquanto o sistema a procurava no meio. O efeito era grave e silencioso: itens da biblioteca e campanhas criados antes da atualização podiam aparecer vazios. O sistema passou a ler pelo NOME da coluna, e reconhece linha por linha as duas formas que a planilha pode ter — sem mover nenhuma célula.",
          "Uma referência a número de linha guardada durante a requisição podia envelhecer se outra coisa apagasse uma linha acima dela. Toda gravação agora confere o identificador antes de escrever.",
        ],
        "Alterado": [
          "A limpeza de sessões vencidas passou a rodar no máximo uma vez por dia, em vez de a cada entrada. Numa noite de mesa, dezenove pessoas pagavam por uma faxina que a primeira já tinha feito.",
          "As esperas entre tentativas ganharam variação aleatória. Quando o servidor tropeça, ele tropeça para todo mundo ao mesmo tempo — e voltar todos juntos refaz a rajada que causou a falha.",
        ],
        "Técnico": [
          "O Apps Script passou a ter três arquivos: Dados.gs (novo), Codigo.gs e Campanhas.gs. A divisão é de manutenção; o que ficou mais rápido está no jeito de ler, não no número de arquivos.",
          "Ação nova de lote, só para leitura, que agrupa várias consultas numa requisição. Cada uma continua passando pela própria conferência de permissão.",
          "Cache curto da sessão, carimbado com uma época que sair da conta, trocar a senha ou desativar o usuário faz avançar — revogação continua imediata.",
          "As regiões protegidas por trava encurtaram: o que dá para preparar antes de entrar na fila é preparado antes.",
        ],
      },
    },
    {
      versao: "2.0.0",
      codinome: "CONVERGÊNCIA",
      data: "10/09/2026",
      mudancas: {
        "Adicionado": [
          "Campanhas deixaram de ser uma lista simples e viraram uma mesa de verdade: participantes, personagens, histórico de rolagens, documentos, anotações do mestre e combates.",
          "Campanhas agora são públicas ou privadas. Numa privada, só entra quem o mestre convidar; numa pública, qualquer agente encontra a campanha, mas o conteúdo continua restrito a quem o mestre escolher.",
          "O mestre abre e edita as fichas dos personagens vinculados à campanha dele, e ajusta PV, status e atributos direto no painel da mesa.",
          "Histórico de rolagens da campanha: tudo o que é rolado numa ficha vinculada aparece para a mesa, com os dados sorteados e as parcelas do resultado.",
          "O mestre pode rolar sem personagem, pela Rolagem livre, e escolher se as próprias rolagens aparecem para os jogadores ou ficam ocultas.",
          "Documentos de campanha, com imagem e escolha de exatamente quem pode ver cada um — inclusive ninguém além do mestre.",
          "Anotações privadas do mestre, gerais ou ligadas a um personagem.",
          "Combates salvos: o mestre monta a lista, acrescenta criaturas, digita a iniciativa de cada participante e a ordem se organiza do maior para o menor.",
          "Criaturas no Homebrew, com status, atributos, perícias, ataques e habilidades — e só o que a criatura realmente tem.",
          "A ficha ganhou a seção HABILIDADES, com pastas dentro de pastas, cor de identificação e opção de texto em negrito.",
          "A ficha ganhou a seção RITUAIS, cujo nome pode ser trocado por Magias, Técnicas ou o que a sua mesa usar — e os cinco campos também podem ser renomeados.",
          "Itens do inventário agora têm categoria, e a seção pode ser filtrada por ela.",
          "Tela de histórico de versões, aberta pela versão no rodapé.",
        ],
        "Alterado": [
          "Itens do inventário e registros de rituais aparecem recolhidos, mostrando só o nome. Os botões de Ataque e Dano das armas continuam à vista.",
          "A biblioteca Homebrew separa o que é seu do que outras contas publicaram. Você usa o público como modelo, mas só o dono edita ou apaga.",
          "A lista de campanhas mostra o seu papel em cada uma e abre a tela da campanha.",
        ],
        "Melhorado": [
          "A ficha avisa de forma destacada quando você a abriu como mestre, e não como dono.",
          "Ao excluir uma pasta de habilidades com conteúdo, o sistema pergunta se você quer manter as habilidades ou apagar tudo.",
        ],
        "Técnico": [
          "Fichas gravadas na versão anterior continuam abrindo: a normalização cria habilidades, rituais e categoria vazios sem pedir nada a ninguém. schemaVersion foi para 2.",
          "O backend passou a ter dois arquivos: Codigo.gs e Campanhas.gs. Rode setupRama() de novo para criar as abas novas.",
          "Toda autorização é decidida no servidor a partir da sessão e das relações no banco. Papel, dono ou permissão enviados pelo navegador são ignorados.",
          "Rolagens registradas carregam um identificador próprio, então uma retentativa de rede nunca vira duas linhas no histórico — e nunca refaz o sorteio.",
          "118 verificações automáticas cobrindo permissões entre contas, além das 249 do motor de dados e do modelo da ficha.",
        ],
      },
    },
    {
      versao: "1.0.0",
      codinome: "ARQUIVO",
      data: "03/09/2026",
      mudancas: {
        "Adicionado": [
          "Primeira versão funcional do R.A.M.A.: login, personagens, ficha completa, motor de dados, inventário, Homebrew, anotações e perfil.",
          "Ficha com modo normal e modo edição, cinco atributos, PV, PE, Sanidade, defesa e as 28 perícias.",
          "Motor de dados com seleção do maior ou do menor, rolagem de perícia, dano somado e crítico multiplicando a quantidade de dados-base.",
          "Salvamento com espera curta, fila e conciliação de três vias quando dois aparelhos alteram a mesma ficha.",
        ],
      },
    },
  ];

  /* A versão atual é o primeiro registro. Não existe outra definição. */
  var atual = CHANGELOG[0];

  /* ---- o número público, nos dois formatos ----
     Desde a v9.26.0 o formato é X.Y, com a revisão em letras minúsculas
     coladas ao segundo bloco (10.2, 10.2a, 10.2b … 10.2z, 10.2aa). Os
     registros antigos ficam como foram publicados (X.Y.Z): o terceiro
     número é a POSIÇÃO da revisão — 0 é sem letra, 1 é "a", 2 é "b" —,
     então 9.25.2 e 9.25b são o mesmo ponto da sequência para comparar e
     ordenar. Nada no histórico é reescrito. */
  var FORMATO = /^(\d+)\.(\d+)(?:\.(\d+)|([a-z]+))?$/;

  function valida(v) { return FORMATO.test(String(v || "")); }

  /* "a" → 1, "z" → 26, "aa" → 27, "ab" → 28 (base 26 sem zero). */
  function posicaoDaLetra(s) {
    var n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 96);
    return n;
  }
  function letraDaPosicao(n) {
    var s = "";
    while (n > 0) { var r = (n - 1) % 26; s = String.fromCharCode(97 + r) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }

  /* [X, Y, revisão]; a revisão é 0 sem letra (ou terceiro número 0). */
  function partes(v) {
    var m = FORMATO.exec(String(v || ""));
    if (!m) return [0, 0, 0];
    var r = m[3] !== undefined ? Number(m[3]) : (m[4] ? posicaoDaLetra(m[4]) : 0);
    return [Number(m[1]), Number(m[2]), r];
  }

  /* < 0 se a vem antes de b; bloco a bloco, nunca como texto (9.10 vem
     depois de 9.9; 10.2z antes de 10.2aa; 9.25.2 = 9.25b). */
  function comparar(a, b) {
    var x = partes(a), y = partes(b);
    for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i];
    return 0;
  }

  /* A próxima versão pública a partir de `atualNumero`, no formato novo:
     "major" → (X+1).0; "minor" → X.(Y+1); "revisao" → X.Y + próxima letra. */
  function proxima(atualNumero, classe) {
    var p = partes(atualNumero);
    if (classe === "major") return (p[0] + 1) + ".0";
    if (classe === "minor") return p[0] + "." + (p[1] + 1);
    return p[0] + "." + p[1] + letraDaPosicao(p[2] + 1);
  }

  /* "major" (X.0), "minor" (X.Y) ou "revisao" (X.Ya; nos antigos, X.Y.Z
     com Z > 0): o próprio número diz a classe. */
  function tipo(registro) {
    var p = partes(registro.versao);
    if (p[2] > 0) return "revisao";
    return p[1] === 0 ? "major" : "minor";
  }

  /* "marco" para toda major, "destaque" para a minor marcada, null para
     o resto. O campo só vale numa minor; fora dela é ignorado aqui (e
     recusado pelos testes). */
  /* O texto da Nota do dev do registro, ou null quando não há (campo
     ausente, que não é texto, vazio ou só com espaços). Sem as linhas em
     branco das pontas; o miolo fica como foi escrito. */
  function notaDev(registro) {
    var n = registro && registro.notaDev;
    if (typeof n !== "string" || !n.trim()) return null;
    return n.replace(/^\s*\n/, "").replace(/\s+$/, "");
  }

  function destaque(registro) {
    var t = tipo(registro);
    if (t === "major") return "marco";
    return t === "minor" && registro.destaque === true ? "destaque" : null;
  }

  global.RAMAVersion = {
    changelog: CHANGELOG,
    categorias: CATEGORIAS,
    tipo: tipo,
    destaque: destaque,
    notaDev: notaDev,
    comparar: comparar,
    valida: valida,
    partes: partes,
    proxima: proxima,
    atual: atual,
    rotulo: "v" + atual.versao + " — " + atual.codinome,
    numero: atual.versao,
    codinome: atual.codinome,
  };
})(typeof window !== "undefined" ? window : globalThis);
