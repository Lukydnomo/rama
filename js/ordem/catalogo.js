/* =====================================================================
   R.A.M.A. — Ordem Paranormal · catálogo
   =====================================================================
   Os dados das regras, separados do código que os usa.

   Tudo aqui saiu dos dois livros, com a página anotada em cada entrada.
   Nada foi deduzido de memória nem preenchido por analogia: o que não
   foi encontrado está registrado como lacuna em docs/ORDEM-REGRAS.md,
   e não como um valor plausível.

   ---------------------------------------------------------------------
   FONTES
   ---------------------------------------------------------------------

     OPRPG  Ordem Paranormal RPG — Livro de Regras, v1.1, Jambô, 2022
     SAH    Sobrevivendo ao Horror, v1.2, Jambô, 2024
     AS1    Arquivos Secretos 1, v1.1, Jambô (pacote de conteúdo oficial)
     AS2    Arquivos Secretos 2, v1.0, Jambô (pacote de conteúdo oficial — Hexatombe)
     AS3    Arquivos Secretos 3, v1.0, Jambô (pacote de conteúdo oficial — mais Hexatombe)
     AS4    Arquivos Secretos 4, v1.0, Jambô (pacote de conteúdo oficial — a
            Produção do Anfitrião, Energia e a regra opcional de Hacking)
     AS5    Arquivos Secretos 5, v1.0, Jambô (pacote de conteúdo oficial — os
            Alheios, a TV Varminho e a Transmissão)
     AS6    Arquivos Secretos 6, v1.0, Jambô (pacote de conteúdo oficial — as
            Indústrias Panacea; a regra opcional Evolução Modular, p. 80–81,
            é conteúdo de fã publicado no pacote: não oficial, não canônica)
     AS7    Arquivos Secretos 7, v1.0, Jambô (pacote de conteúdo oficial —
            vampiros, terrores da fé e duas variantes de Monstruoso; as
            regras debaixo d'água, p. 92–93, vêm da Dragão Brasil #206 e o
            próprio pacote as chama de não oficiais e não canônicas)
     EXTRA  Extra (v5.1): conteúdo OFICIAL avulso, que não saiu em livro —
            marca-páginas e outros materiais promocionais. Não é Homebrew
            (que é da conta de quem criou) e não é um livro: a entrada não
            tem página, e o material de onde veio fica em `material`
            ("Marca-página de HQ"). Nada de livro ou página inventados.

   As páginas são as do LIVRO, não as do PDF.

   ---------------------------------------------------------------------
   DESCRIÇÕES SÃO RESUMOS
   ---------------------------------------------------------------------

   Os textos aqui são resumos próprios, escritos para caber numa ficha e
   para quem já tem o livro lembrar do que se trata. O R.A.M.A. não é uma
   cópia dos livros e não substitui nenhum dos dois: quem for jogar
   precisa deles.

   ---------------------------------------------------------------------
   O QUE `automacao` SIGNIFICA
   ---------------------------------------------------------------------

   Cada entrada diz honestamente o que o sistema faz com ela:

     "calculo"      o efeito entra no cálculo da ficha sozinho
     "parcial"      parte do efeito entra; o resto é anotação
     "informacao"   só o texto. O efeito depende de gasto de PE, de uma
                    condição de cena ou de decisão do mestre, e quem
                    joga aplica na hora

   Uma entrada marcada "informacao" NÃO é uma entrada quebrada. É uma
   entrada honesta: dizer que Faro para Pistas está automatizado quando
   ele exige gastar 1 PE numa cena específica seria mentir sobre o que a
   ficha faz.
   ===================================================================== */

(function (global) {
  "use strict";

  var OPRPG = "OPRPG";
  var SAH = "SAH";
  var AS1 = "AS1";
  var AS2 = "AS2";
  var AS3 = "AS3";
  var AS4 = "AS4";
  var AS5 = "AS5";
  var AS6 = "AS6";
  var AS7 = "AS7";
  var AS9 = "AS9";
  var AS11 = "AS11";
  var EXTRA = "EXTRA";

  /* Os livros, num lugar só (v2.29). Quem precisa do nome de um livro
     pergunta aqui — nomeDoLivro(sigla) — em vez de repetir uma conta
     "SAH ? … : …" que esquece o terceiro livro. A ordem é a de exibição. */
  var LIVROS = [
    { sigla: OPRPG, nome: "Ordem Paranormal RPG", curto: "Livro básico", abreviacao: "LB", edicao: "v1.1" },
    { sigla: SAH, nome: "Sobrevivendo ao Horror", curto: "Sobrevivendo ao Horror", abreviacao: "SAH", edicao: "v1.2" },
    { sigla: AS1, nome: "Arquivos Secretos 1", curto: "Arquivos Secretos 1", abreviacao: "AS1", edicao: "v1.1" },
    { sigla: AS2, nome: "Arquivos Secretos 2", curto: "Arquivos Secretos 2", abreviacao: "AS2", edicao: "v1.0" },
    /* v2.33: páginas 107–141 (poderes, itens, aliados, trilha, regras
       opcionais, veículos, animais e valores médios) e as fichas das
       equipes (p. 11–105). */
    { sigla: AS3, nome: "Arquivos Secretos 3", curto: "Arquivos Secretos 3", abreviacao: "AS3", edicao: "v1.0" },
    /* v2.38: páginas 63–73 (origens, poderes, ritual, trilha, itens e a
       regra opcional de Hacking), as fichas da Produção (p. 55–57), o
       Simulacro (p. 61), o gerador (p. 48) e o Inquérito (p. 76–78). */
    { sigla: AS4, nome: "Arquivos Secretos 4", curto: "Arquivos Secretos 4", abreviacao: "AS4", edicao: "v1.0" },
    /* v2.48: páginas 54–63 (origens, poderes, trilha, regalias, itens e
       poderes de Transmissão), os Alheios (p. 35–51), o gerador e a TV
       Varminho (p. 20–33) e os perigos complexos (p. 66–69). */
    { sigla: AS5, nome: "Arquivos Secretos 5", curto: "Arquivos Secretos 5", abreviacao: "AS5", edicao: "v1.0" },
    /* v5.3: páginas 66–76 (origens, poderes, ritual, itens, maldições e
       modificações para medicamentos, doenças e venenos), as fichas dos
       personagens (p. 28, 33, 37, 41) e das ameaças da Panacea
       (p. 56–63) e a regra opcional Evolução Modular (p. 80–81). */
    { sigla: AS6, nome: "Arquivos Secretos 6", curto: "Arquivos Secretos 6", abreviacao: "AS6", edicao: "v1.0" },
    /* v6.5: páginas 76–88 (ritual Vampirismo, itens, origens, uso de
       Religião e as duas variantes de Monstruoso), as fichas das pessoas
       (p. 40–45) e das criaturas (p. 64–73) e as regras debaixo d'água
       do Inquérito Mensal (p. 92–93, não oficiais e não canônicas). */
    { sigla: AS7, nome: "Arquivos Secretos 7", curto: "Arquivos Secretos 7", abreviacao: "AS7", edicao: "v1.0" },
    /* v6.9: Hell Hunters — o gerador de mercenários (p. 14), as fichas e
       os perfis "como aliado" (p. 20–35), origens, uso de Tática, poderes,
       trilhas Incursor e Piloto de Drone (p. 38–41), regalias para
       veículos (p. 42) e itens com os aliados drone (p. 42–48). As
       páginas 52–65 (playtest de Ordem Paranormal RPG 2) não mudam regra. */
    { sigla: AS9, nome: "Arquivos Secretos 9", curto: "Arquivos Secretos 9", abreviacao: "AS9", edicao: "v1.0" },
    /* Gaudérios e as Estradas (nov. 2026): as regras opcionais de viagem
       (p. 36–55), as regalias para veículos (p. 56–57), a missão
       Carcaças Vermelhas (p. 60–91) com os aliados (p. 92–97), o
       Inquérito Mensal (p. 102) e a regra da comunidade Limite de Dados
       (p. 103–104). Traz a origem Gaudério Abutre (p. 63), que antes só
       existia no marca-página dos Extras e agora tem o AS11 como fonte, e
       republica a motocicleta dos Gaudérios (p. 57, do AS3: mesma entrada,
       com as duas referências). */
    { sigla: AS11, nome: "Arquivos Secretos 11", curto: "Arquivos Secretos 11", abreviacao: "AS11", edicao: "v1.0" },
    /* v5.1: a fonte das publicações oficiais avulsas. Fica na mesma lista
       para valer nas etiquetas, nas bibliotecas, nos filtros e nas
       validações como qualquer fonte oficial; `avulsa` diz que não há
       página, e cada entrada leva o material em `material`. */
    { sigla: EXTRA, nome: "Extra", curto: "Extra", abreviacao: "EX", edicao: "", avulsa: true,
      descricao: "Conteúdo oficial avulso, publicado fora dos livros (marca-páginas e materiais promocionais)." },
  ];

  /* Os mapas que os módulos de catálogo usam (rótulo de filtro, nome por
     extenso, sigla de referência) saem daqui — um livro novo entra em
     todos de uma vez. */
  function mapaDosLivros(campo) {
    var m = {};
    LIVROS.forEach(function (l) { m[l.sigla] = l[campo]; });
    return m;
  }

  function livro(sigla) {
    return LIVROS.filter(function (l) { return l.sigla === sigla; })[0] || LIVROS[0];
  }

  function nomeDoLivro(sigla) { return livro(sigla || OPRPG).nome; }
  function ehAvulsa(sigla) { return !!(LIVROS.filter(function (l) { return l.sigla === sigla; })[0] || {}).avulsa; }
  function curtoDoLivro(sigla) { return livro(sigla || OPRPG).curto; }

  /* Suplementos (v6.1): a fonte vale para NOVAS escolhas no contexto da
     tela (a ficha ∩ a campanha — js/suplementos.js)? O livro básico,
     Homebrew e o que não tem fonte valem sempre; EXTRA é suplemento
     (v6.2). Nada aqui tira o
     que a ficha já tem: é só para listas de escolha. */
  function fonteDe(x) {
    if (!x) return "";
    if (typeof x === "string") return x.toUpperCase();
    return String(x.fonte || x.livro || "").toUpperCase();
  }
  /* Conteúdo republicado (AS11, v9.26): a entrada é UMA só, com a fonte
     original e as republicações. Para novas escolhas, basta uma das
     fontes estar liberada. */
  function fontesDe(x) {
    var principal = fonteDe(x) || OPRPG;
    var outras = x && typeof x === "object" && Array.isArray(x.republicacoes) ? x.republicacoes.map(function (r) { return String(r && r.fonte || "").toUpperCase(); }).filter(Boolean) : [];
    return [principal].concat(outras);
  }
  function fonteLiberada(x) {
    var S = global.RAMASuplementos;
    if (!S) return true;
    return fontesDe(x).some(function (f) { return S.fonteLiberada("ordem", f); });
  }

  /* O FILTRO DE LIVRO das listas de escolha. "Todos" reúne só o conteúdo
     oficial; o Homebrew (próprio, público ou compartilhado) é uma opção à
     parte. A procedência vem da marca da entrada, nunca do nome. */
  var LIVRO_HOMEBREW = "HOMEBREW";
  function ehHomebrew(x) { return !!x && (x.homebrew === true || String(x.fonte || "").toUpperCase() === LIVRO_HOMEBREW); }
  function noLivro(x, livro) {
    if (ehHomebrew(x) || livro === LIVRO_HOMEBREW) return ehHomebrew(x) && livro === LIVRO_HOMEBREW;
    if (!livro) return true;
    /* Republicada: aparece em cada livro liberado que a traz. */
    return fontesDe(x).indexOf(livro) >= 0 && fonteLiberada(livro);
  }
  function livrosDoFiltro(entradas) {
    return LIVROS.filter(function (l) { return entradas.some(function (x) { return noLivro(x, l.sigla); }); });
  }
  /* O filtro que vale: um livro que saiu da lista volta para "Todos"; sem
     nada oficial para escolher, a lista é a Homebrew. */
  function livroDoFiltro(entradas, livro) {
    if (entradas.length && entradas.every(ehHomebrew)) return LIVRO_HOMEBREW;
    return livro && entradas.some(function (x) { return noLivro(x, livro); }) ? livro : "";
  }

  function motivoDaFonte(x) {
    var S = global.RAMASuplementos;
    if (!S || fonteLiberada(x)) return "";
    return S.motivo("ordem", fonteDe(x) || OPRPG);
  }

  /* =================================================================
     ATRIBUTOS — OPRPG p.14-15
     ================================================================= */

  var ATRIBUTOS = [
    { chave: "agi", sigla: "AGI", nome: "Agilidade", pagina: 15 },
    { chave: "for", sigla: "FOR", nome: "Força", pagina: 15 },
    { chave: "int", sigla: "INT", nome: "Intelecto", pagina: 15 },
    { chave: "pre", sigla: "PRE", nome: "Presença", pagina: 15 },
    { chave: "vig", sigla: "VIG", nome: "Vigor", pagina: 15 },
  ];

  /* Geração de atributos — OPRPG p.14 */
  var GERACAO_ATRIBUTOS = {
    inicial: 1,
    pontos: 4,
    maximoInicial: 3,
    /* "Você pode reduzir um de seus atributos para 0 para receber 1
       ponto adicional." Um, no singular. */
    reducoesPermitidas: 1,
    pontoPorReducao: 1,
    /* Aumento de atributo em NEX 20%, 50%, 80% e 95% — OPRPG p.26.
       "Você não pode aumentar um atributo além de 5 desta forma." */
    nexDeAumento: [20, 50, 80, 95],
    maximoPorAumento: 5,
    fonte: OPRPG, pagina: 14,
  };

  /* =================================================================
     PERÍCIAS — OPRPG p.40-49
     -----------------------------------------------------------------
     O atributo-base saiu do TÍTULO de cada perícia (p.41-49), e não da
     Tabela 2.1 (p.40): a extração de texto do PDF embaralha as colunas
     da tabela, e os títulos conferem com a descrição dos atributos.
     ================================================================= */

  var PERICIAS = [
    { chave: "acrobacia",    nome: "Acrobacia",    atributo: "agi", treinada: false, carga: true,  kit: false, pagina: 41 },
    { chave: "adestramento", nome: "Adestramento", atributo: "pre", treinada: true,  carga: false, kit: false, pagina: 41 },
    { chave: "artes",        nome: "Artes",        atributo: "pre", treinada: true,  carga: false, kit: false, pagina: 41 },
    { chave: "atletismo",    nome: "Atletismo",    atributo: "for", treinada: false, carga: false, kit: false, pagina: 42 },
    { chave: "atualidades",  nome: "Atualidades",  atributo: "int", treinada: false, carga: false, kit: false, pagina: 42 },
    { chave: "ciencias",     nome: "Ciências",     atributo: "int", treinada: true,  carga: false, kit: false, pagina: 42 },
    { chave: "crime",        nome: "Crime",        atributo: "agi", treinada: true,  carga: true,  kit: true,  pagina: 42 },
    { chave: "diplomacia",   nome: "Diplomacia",   atributo: "pre", treinada: false, carga: false, kit: false, pagina: 43 },
    { chave: "enganacao",    nome: "Enganação",    atributo: "pre", treinada: false, carga: false, kit: true,  pagina: 43 },
    { chave: "fortitude",    nome: "Fortitude",    atributo: "vig", treinada: false, carga: false, kit: false, pagina: 43 },
    { chave: "furtividade",  nome: "Furtividade",  atributo: "agi", treinada: false, carga: true,  kit: false, pagina: 44 },
    { chave: "iniciativa",   nome: "Iniciativa",   atributo: "agi", treinada: false, carga: false, kit: false, pagina: 44 },
    { chave: "intimidacao",  nome: "Intimidação",  atributo: "pre", treinada: false, carga: false, kit: false, pagina: 44 },
    { chave: "intuicao",     nome: "Intuição",     atributo: "pre", treinada: false, carga: false, kit: false, pagina: 44 },
    { chave: "investigacao", nome: "Investigação", atributo: "int", treinada: false, carga: false, kit: false, pagina: 45 },
    { chave: "luta",         nome: "Luta",         atributo: "for", treinada: false, carga: false, kit: false, pagina: 45 },
    { chave: "medicina",     nome: "Medicina",     atributo: "int", treinada: false, carga: false, kit: true,  pagina: 45 },
    { chave: "ocultismo",    nome: "Ocultismo",    atributo: "int", treinada: true,  carga: false, kit: false, pagina: 46 },
    { chave: "percepcao",    nome: "Percepção",    atributo: "pre", treinada: false, carga: false, kit: false, pagina: 46 },
    { chave: "pilotagem",    nome: "Pilotagem",    atributo: "agi", treinada: true,  carga: false, kit: false, pagina: 46 },
    { chave: "pontaria",     nome: "Pontaria",     atributo: "agi", treinada: false, carga: false, kit: false, pagina: 47 },
    { chave: "profissao",    nome: "Profissão",    atributo: "int", treinada: true,  carga: false, kit: false, pagina: 47 },
    { chave: "reflexos",     nome: "Reflexos",     atributo: "agi", treinada: false, carga: false, kit: false, pagina: 47 },
    { chave: "religiao",     nome: "Religião",     atributo: "pre", treinada: true,  carga: false, kit: false, pagina: 47 },
    { chave: "sobrevivencia",nome: "Sobrevivência",atributo: "int", treinada: false, carga: false, kit: false, pagina: 48 },
    { chave: "tatica",       nome: "Tática",       atributo: "int", treinada: true,  carga: false, kit: false, pagina: 48 },
    { chave: "tecnologia",   nome: "Tecnologia",   atributo: "int", treinada: true,  carga: false, kit: true,  pagina: 48 },
    { chave: "vontade",      nome: "Vontade",      atributo: "pre", treinada: false, carga: false, kit: false, pagina: 49 },
  ];

  /* Grau de treinamento e bônus — OPRPG p.40.
     Os NEX mínimos vêm de Grau de Treinamento (OPRPG p.26): veterano a
     partir de NEX 35%, expert a partir de NEX 70%. */
  var GRAUS = [
    { chave: "destreinado", nome: "Destreinado", bonus: 0,  nexMinimo: 0 },
    { chave: "treinado",    nome: "Treinado",    bonus: 5,  nexMinimo: 0 },
    { chave: "veterano",    nome: "Veterano",    bonus: 10, nexMinimo: 35 },
    { chave: "expert",      nome: "Expert",      bonus: 15, nexMinimo: 70 },
  ];

  /* =================================================================
     CLASSES — OPRPG p.24-35
     -----------------------------------------------------------------
     `pvInicial` e companhia valem em NEX 5%. A cada 5% de NEX
     seguintes, soma-se o valor "porNex".
     ================================================================= */

  var CLASSES = [
    {
      chave: "combatente",
      nome: "Combatente",
      perfil: "agente",
      pagina: 24,
      resumo: "Perito em armas brancas e de fogo. A linha de frente contra o Outro Lado.",
      pvInicial: { base: 20, atributo: "vig" },
      pvPorNex: { base: 4, atributo: "vig" },
      peInicial: { base: 2, atributo: "pre" },
      pePorNex: { base: 2, atributo: "pre" },
      sanInicial: { base: 12, atributo: null },
      sanPorNex: { base: 3, atributo: null },
      /* Pontos de determinação, só com "Jogando sem Sanidade" (SAH p.104):
         substituem PE e Sanidade juntos. */
      pdInicial: { base: 6, atributo: "pre" },
      pdPorNex: { base: 3, atributo: "pre" },
      /* Duas escolhas obrigatórias, uma de cada par, mais livres. */
      periciasEscolhaObrigatoria: [
        { entre: ["luta", "pontaria"] },
        { entre: ["fortitude", "reflexos"] },
      ],
      periciasFixas: [],
      periciasLivres: { base: 1, atributo: "int" },
      proficiencias: ["Armas simples", "Armas táticas", "Proteções leves"],
      /* Grau de Treinamento: "um número de perícias treinadas igual a
         2 + Int" — OPRPG p.26. */
      grauTreinamentoBase: 2,
    },
    {
      chave: "especialista",
      nome: "Especialista",
      perfil: "agente",
      pagina: 28,
      resumo: "Conhecimento, esperteza e lábia. Versátil e habilidoso.",
      pvInicial: { base: 16, atributo: "vig" },
      pvPorNex: { base: 3, atributo: "vig" },
      peInicial: { base: 3, atributo: "pre" },
      pePorNex: { base: 3, atributo: "pre" },
      sanInicial: { base: 16, atributo: null },
      sanPorNex: { base: 4, atributo: null },
      pdInicial: { base: 8, atributo: "pre" },
      pdPorNex: { base: 4, atributo: "pre" },
      periciasEscolhaObrigatoria: [],
      periciasFixas: [],
      periciasLivres: { base: 7, atributo: "int" },
      proficiencias: ["Armas simples", "Proteções leves"],
      /* "igual a 5 + Int" — OPRPG p.30. */
      grauTreinamentoBase: 5,
    },
    {
      chave: "ocultista",
      nome: "Ocultista",
      perfil: "agente",
      pagina: 32,
      resumo: "Estudioso do paranormal, que domina rituais e os poderes do Outro Lado.",
      pvInicial: { base: 12, atributo: "vig" },
      pvPorNex: { base: 2, atributo: "vig" },
      peInicial: { base: 4, atributo: "pre" },
      pePorNex: { base: 4, atributo: "pre" },
      sanInicial: { base: 20, atributo: null },
      sanPorNex: { base: 5, atributo: null },
      pdInicial: { base: 10, atributo: "pre" },
      pdPorNex: { base: 5, atributo: "pre" },
      periciasEscolhaObrigatoria: [],
      periciasFixas: ["ocultismo", "vontade"],
      periciasLivres: { base: 3, atributo: "int" },
      proficiencias: ["Armas simples"],
      /* "igual a 3 + Int" — OPRPG p.34. */
      grauTreinamentoBase: 3,
      /* Escolhido pelo Outro Lado — OPRPG p.33. O círculo máximo que o
         ocultista consegue conjurar, por NEX. */
      circuloPorNex: [
        { nex: 5, circulo: 1 },
        { nex: 25, circulo: 2 },
        { nex: 55, circulo: 3 },
        { nex: 85, circulo: 4 },
      ],
    },

    /* -----------------------------------------------------------------
       PESSOAS COMUNS — antes de a Ordem aparecer
       -----------------------------------------------------------------
       Mundano (OPRPG p. 171-172) e Sobrevivente (SAH p. 30-32) NÃO têm
       NEX de agente: ficam em NEX 0% (ou nível 0, com NEX & Experiência).
       O Mundano não evolui — ao atingir NEX 5%, treina e vira agente. O
       Sobrevivente evolui em ESTÁGIOS, de 1 a 5, com incrementos fixos
       (não se soma Vigor nem Presença de novo a cada estágio).

       `perfil` separa os dois de um agente; ninguém vira Mundano ou
       Sobrevivente só por estar em NEX 0%: um combatente com NEX de
       exposição 0% (NEX & Experiência) continua combatente.
       ----------------------------------------------------------------- */
    {
      chave: "mundano",
      nome: "Mundano",
      perfil: "mundano",
      pagina: 171,
      resumo: "Uma pessoa comum, de NEX 0%, sem treinamento da Ordem. Compensa com Empenho; ao atingir NEX 5%, treina e vira agente.",
      pvInicial: { base: 8, atributo: "vig" },
      peInicial: { base: 1, atributo: "pre" },
      sanInicial: { base: 8, atributo: null },
      /* O livro não traz pontos de determinação para o Mundano (SAH
         p. 104 só lista as três classes e o Sobrevivente). */
      pdInicial: null,
      periciasEscolhaObrigatoria: [],
      periciasFixas: [],
      periciasLivres: { base: 1, atributo: "int" },
      proficiencias: ["Armas simples"],
      limitePe: 1,
    },
    {
      chave: "sobrevivente",
      nome: "Sobrevivente",
      perfil: "sobrevivente",
      pagina: 30,
      fonte: SAH,
      resumo: "Uma pessoa comum diante do horror, de NEX 0%, que evolui em estágios de 1 a 5: Empenho, trilha, aumento de atributo e Cicatrizado.",
      pvInicial: { base: 8, atributo: "vig" },
      peInicial: { base: 2, atributo: "pre" },
      sanInicial: { base: 8, atributo: null },
      /* "A cada novo estágio": valores FIXOS, sem atributo. */
      pvPorEstagio: 2,
      pePorEstagio: 1,
      sanPorEstagio: 2,
      /* SAH p. 104: "Sobrevivente. PD Iniciais: 4 + Pre. A cada novo
         estágio: 2." */
      pdInicial: { base: 4, atributo: "pre" },
      pdPorEstagio: 2,
      periciasEscolhaObrigatoria: [],
      periciasFixas: [],
      periciasLivres: { base: 1, atributo: "int" },
      proficiencias: ["Armas simples"],
      /* "Seu limite de PE é sempre 1, em qualquer estágio. Entretanto,
         você sempre pode usar pelo menos uma habilidade em seu custo
         mínimo por turno" (SAH p. 31). */
      limitePe: 1,
    },
  ];

  /* A geração de atributos de quem ainda não é agente: "começa com cada
     atributo em 1. Porém, por não ter passado pelo treinamento de
     agente, recebe apenas 3 pontos para distribuir, em vez de 4. Você
     ainda pode reduzir um único atributo para 0 para receber 1 ponto
     adicional" (OPRPG p. 171; SAH p. 30). O teto inicial é o de sempre. */
  var GERACAO_ATRIBUTOS_COMUM = {
    inicial: 1,
    pontos: 3,
    maximoInicial: 3,
    reducoesPermitidas: 1,
    pontoPorReducao: 1,
    fonte: OPRPG, pagina: 171,
  };

  /* SAH p. 31, Tabela 1.2. */
  var ESTAGIOS_SOBREVIVENTE = [
    { estagio: 1, rotulos: ["Empenho"] },
    { estagio: 2, rotulos: ["Trilha (1ª habilidade)"] },
    { estagio: 3, rotulos: ["Aumento de atributo"] },
    { estagio: 4, rotulos: ["Trilha (2ª habilidade)"] },
    { estagio: 5, rotulos: ["Cicatrizado"] },
  ];
  var ESTAGIO_MAXIMO = 5;

  /* As trilhas do Sobrevivente (SAH p. 31-32). Não são trilhas de
     agente: ficam fora de TRILHAS e são escolhidas no 2º estágio. */
  var TRILHAS_SOBREVIVENTE = [
    { chave: "durao", nome: "Durão", pagina: 31, fonte: SAH,
      resumo: "Resistente, defende a si mesmo e aos outros: atleta, segurança, trabalhador da construção civil.",
      habilidades: ["durao", "pancadaForte"] },
    { chave: "esperto", nome: "Esperto", pagina: 32, fonte: SAH,
      resumo: "Conhecimento, inteligência e persuasão: estudante, técnico, engenheiro.",
      habilidades: ["esperto", "entendido"] },
    { chave: "esoterico", nome: "Esotérico", pagina: 32, fonte: SAH,
      resumo: "Ligado a aspectos espirituais — religião, astrologia, cartomancia — ou com um sexto sentido para o Outro Lado.",
      habilidades: ["esoterico", "iniciado"] },
  ];

  /* =================================================================
     VIRAR AGENTE
     -----------------------------------------------------------------
     As duas transições são DIFERENTES, e nenhuma é uma conversão
     genérica:

     Mundano — "Atingindo NEX 5%" (OPRPG p. 172): 1 ponto de atributo
     (sem passar de 3) e os ganhos da classe escolhida. Somados ao
     Mundano, dão exatamente os valores de um agente novato.

     Sobrevivente — "Treinamento Especial" (SAH p. 32): no lugar da
     próxima subida de estágio, vira NEX 5% da classe, com ganhos
     MENORES, sem ponto de atributo, e mantém tudo o que já tinha.
     ================================================================= */

  var TRANSICOES = {
    mundano: {
      pagina: 172, fonte: OPRPG, titulo: "Atingindo NEX 5%",
      atributo: { pontos: 1, maximo: 3 },
      preservaHabilidades: false,
      classes: {
        combatente: { pv: 12, pe: 1, san: 4,
          pericias: { pares: [["fortitude", "reflexos"], ["luta", "pontaria"]], fixas: [], livres: 0 },
          proficiencias: ["Armas táticas", "Proteções leves"], habilidades: ["Ataque Especial"] },
        especialista: { pv: 8, pe: 2, san: 8,
          pericias: { pares: [], fixas: [], livres: 6 },
          proficiencias: ["Proteções leves"], habilidades: ["Eclético", "Perito"] },
        ocultista: { pv: 4, pe: 3, san: 12,
          pericias: { pares: [], fixas: ["ocultismo", "vontade"], livres: 2 },
          proficiencias: [], habilidades: ["Escolhido pelo Outro Lado"] },
      },
    },
    sobrevivente: {
      pagina: 32, fonte: SAH, titulo: "Treinamento Especial",
      atributo: null,
      preservaHabilidades: true,
      classes: {
        combatente: { pv: 8, pe: 0, san: 0,
          pericias: { pares: [["fortitude", "reflexos"], ["luta", "pontaria"]], fixas: [], livres: 0 },
          proficiencias: ["Armas táticas", "Proteções leves"], habilidades: ["Ataque Especial"] },
        especialista: { pv: 4, pe: 1, san: 4,
          pericias: { pares: [], fixas: [], livres: 6 },
          proficiencias: ["Proteções leves"], habilidades: ["Eclético", "Perito"] },
        ocultista: { pv: 0, pe: 2, san: 8,
          pericias: { pares: [], fixas: ["ocultismo", "vontade"], livres: 2 },
          proficiencias: [], habilidades: ["Escolhido pelo Outro Lado"] },
      },
    },
  };

  /* =================================================================
     O QUE CADA NEX ENTREGA — OPRPG p.25, p.29, p.33
     -----------------------------------------------------------------
     As três tabelas de progressão. `escolhas` é o que a progressão
     precisa PERGUNTAR a quem joga; o R.A.M.A. nunca escolhe sozinho.
     ================================================================= */

  var PROGRESSAO = {
    combatente: [
      { nex: 5,  rotulos: ["Ataque especial (2 PE, +5)"], escolhas: [] },
      { nex: 10, rotulos: ["Habilidade de trilha"], escolhas: ["trilha"] },
      { nex: 15, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 20, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 25, rotulos: ["Ataque especial (3 PE, +10)"], escolhas: [] },
      { nex: 30, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 35, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 40, rotulos: ["Habilidade de trilha"], escolhas: [] },
      { nex: 45, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 50, rotulos: ["Aumento de atributo", "Versatilidade"], escolhas: ["atributo", "versatilidade"] },
      { nex: 55, rotulos: ["Ataque especial (4 PE, +15)"], escolhas: [] },
      { nex: 60, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 65, rotulos: ["Habilidade de trilha"], escolhas: [] },
      { nex: 70, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 75, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 80, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 85, rotulos: ["Ataque especial (5 PE, +20)"], escolhas: [] },
      { nex: 90, rotulos: ["Poder de combatente"], escolhas: ["poderClasse"] },
      { nex: 95, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 99, rotulos: ["Habilidade de trilha"], escolhas: [] },
    ],
    especialista: [
      { nex: 5,  rotulos: ["Eclético", "Perito (2 PE, +1d6)"], escolhas: ["perito"] },
      { nex: 10, rotulos: ["Habilidade de trilha"], escolhas: ["trilha"] },
      { nex: 15, rotulos: ["Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 20, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 25, rotulos: ["Perito (3 PE, +1d8)"], escolhas: [] },
      { nex: 30, rotulos: ["Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 35, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 40, rotulos: ["Engenhosidade (veterano)", "Habilidade de trilha"], escolhas: [] },
      { nex: 45, rotulos: ["Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 50, rotulos: ["Aumento de atributo", "Versatilidade"], escolhas: ["atributo", "versatilidade"] },
      { nex: 55, rotulos: ["Perito (4 PE, +1d10)"], escolhas: [] },
      { nex: 60, rotulos: ["Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 65, rotulos: ["Habilidade de trilha"], escolhas: [] },
      { nex: 70, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 75, rotulos: ["Engenhosidade (expert)", "Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 80, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 85, rotulos: ["Perito (5 PE, +1d12)"], escolhas: [] },
      { nex: 90, rotulos: ["Poder de especialista"], escolhas: ["poderClasse"] },
      { nex: 95, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 99, rotulos: ["Habilidade de trilha"], escolhas: [] },
    ],
    ocultista: [
      { nex: 5,  rotulos: ["Escolhido pelo Outro Lado (1º círculo)"], escolhas: [] },
      { nex: 10, rotulos: ["Habilidade de trilha"], escolhas: ["trilha"] },
      { nex: 15, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 20, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 25, rotulos: ["Escolhido pelo Outro Lado (2º círculo)"], escolhas: [] },
      { nex: 30, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 35, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 40, rotulos: ["Habilidade de trilha"], escolhas: [] },
      { nex: 45, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 50, rotulos: ["Aumento de atributo", "Versatilidade"], escolhas: ["atributo", "versatilidade"] },
      { nex: 55, rotulos: ["Escolhido pelo Outro Lado (3º círculo)"], escolhas: [] },
      { nex: 60, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 65, rotulos: ["Habilidade de trilha"], escolhas: [] },
      { nex: 70, rotulos: ["Grau de treinamento"], escolhas: ["grauTreinamento"] },
      { nex: 75, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 80, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 85, rotulos: ["Escolhido pelo Outro Lado (4º círculo)"], escolhas: [] },
      { nex: 90, rotulos: ["Poder de ocultista"], escolhas: ["poderClasse"] },
      { nex: 95, rotulos: ["Aumento de atributo"], escolhas: ["atributo"] },
      { nex: 99, rotulos: ["Habilidade de trilha"], escolhas: [] },
    ],
  };

  /* =================================================================
     TRILHAS — OPRPG p.26-27, p.30-31, p.34-35
     -----------------------------------------------------------------
     Cinco por classe, quatro poderes cada, em NEX 10%, 40%, 65% e 99%.
     ================================================================= */

  function poder(nex, nome, pagina) {
    return { nex: nex, nome: nome, pagina: pagina, automacao: "informacao" };
  }

  var TRILHAS = [
    /* --- combatente --- */
    { chave: "aniquilador", classe: "combatente", nome: "Aniquilador", pagina: 26,
      resumo: "Abate alvos com eficiência e velocidade. A arma favorita fica mais barata e mais letal.",
      poderes: [poder(10, "A Favorita", 26), poder(40, "Técnica Secreta", 26),
                poder(65, "Técnica Sublime", 26), poder(99, "Máquina de Matar", 26)] },
    { chave: "comandante", classe: "combatente", nome: "Comandante de Campo", pagina: 26,
      resumo: "Coordena e auxilia aliados em combate, tirando proveito do talento do grupo.",
      poderes: [poder(10, "Inspirar Confiança", 26), poder(40, "Estrategista", 27),
                poder(65, "Brecha na Guarda", 27), poder(99, "Oficial Comandante", 27)] },
    { chave: "guerreiro", classe: "combatente", nome: "Guerreiro", pagina: 27,
      resumo: "Transformou o corpo numa arma. Golpes corpo a corpo tão fortes quanto uma bala.",
      poderes: [poder(10, "Técnica Letal", 27), poder(40, "Revidar", 27),
                poder(65, "Força Opressora", 27), poder(99, "Potência Máxima", 27)] },
    { chave: "operacoes", classe: "combatente", nome: "Operações Especiais", pagina: 27,
      resumo: "Ações calculadas e posicionamento inteligente no campo de batalha.",
      poderes: [poder(10, "Iniciativa Aprimorada", 27), poder(40, "Ataque Extra", 27),
                poder(65, "Surto de Adrenalina", 27), poder(99, "Sempre Alerta", 27)] },
    { chave: "tropadechoque", classe: "combatente", nome: "Tropa de Choque", pagina: 27,
      resumo: "Duro na queda. Se coloca entre os aliados e o perigo.",
      poderes: [poder(10, "Casca Grossa", 27), poder(40, "Cai Dentro", 27),
                poder(65, "Duro de Matar", 27), poder(99, "Inquebrável", 27)] },

    /* --- especialista --- */
    { chave: "atirador", classe: "especialista", nome: "Atirador de Elite", pagina: 30,
      resumo: "Precisão à distância, com disparos que derrubam e matam.",
      poderes: [poder(10, "Mira de Elite", 30), poder(40, "Disparo Letal", 30),
                poder(65, "Disparo Impactante", 30), poder(99, "Atirar para Matar", 30)] },
    { chave: "infiltrador", classe: "especialista", nome: "Infiltrador", pagina: 30,
      resumo: "Atinge pontos vitais e se move sem ser visto.",
      poderes: [poder(10, "Ataque Furtivo", 30), poder(40, "Gatuno", 30),
                poder(65, "Assassinar", 30), poder(99, "Sombra Fugaz", 31)] },
    { chave: "medico", classe: "especialista", nome: "Médico de Campo", pagina: 31,
      resumo: "Mantém o grupo de pé no meio do horror.",
      /* "Para escolher esta trilha, você precisa ser treinado em
         Medicina" — OPRPG p.31. */
      requisitos: [{ tipo: "treinado", pericia: "medicina" }],
      poderes: [poder(10, "Paramédico", 31), poder(40, "Equipe de Trauma", 31),
                poder(65, "Resgate", 31), poder(99, "Reanimação", 31)] },
    { chave: "negociador", classe: "especialista", nome: "Negociador", pagina: 31,
      resumo: "Resolve com a palavra o que outros resolveriam com a arma.",
      poderes: [poder(10, "Eloquência", 31), poder(40, "Discurso Motivador", 31),
                poder(65, "Eu Conheço um Cara", 31), poder(99, "Truque de Mestre", 31)] },
    { chave: "tecnico", classe: "especialista", nome: "Técnico", pagina: 31,
      resumo: "Improvisa, conserta e sempre tem o item certo na mochila.",
      poderes: [poder(10, "Inventário Otimizado", 31), poder(40, "Remendão", 31),
                poder(65, "Improvisar", 31), poder(99, "Preparado para Tudo", 31)] },

    /* --- ocultista --- */
    { chave: "conduite", classe: "ocultista", nome: "Conduíte", pagina: 34,
      resumo: "Canaliza rituais com mais força, mais rápido, e anula os dos outros.",
      poderes: [poder(10, "Ampliar Ritual", 34), poder(40, "Acelerar Ritual", 34),
                poder(65, "Anular Ritual", 34), poder(99, "Canalizar o Medo", 34)] },
    { chave: "flagelador", classe: "ocultista", nome: "Flagelador", pagina: 34,
      resumo: "Paga com o próprio corpo o preço do poder.",
      poderes: [poder(10, "Poder do Flagelo", 34), poder(40, "Abraçar a Dor", 34),
                poder(65, "Absorver Agonia", 34), poder(99, "Medo Tangível", 34)] },
    { chave: "graduado", classe: "ocultista", nome: "Graduado", pagina: 34,
      resumo: "Estudo formal do Outro Lado: mais rituais, mais eficientes.",
      poderes: [poder(10, "Saber Ampliado", 34), poder(40, "Grimório Ritualístico", 35),
                poder(65, "Rituais Eficientes", 35), poder(99, "Conhecendo o Medo", 35)] },
    { chave: "intuitivo", classe: "ocultista", nome: "Intuitivo", pagina: 35,
      resumo: "Compreende o paranormal sem estudá-lo. Mente firme diante do horror.",
      poderes: [poder(10, "Mente Sã", 35), poder(40, "Presença Poderosa", 35),
                poder(65, "Inabalável", 35), poder(99, "Presença do Medo", 35)] },
    { chave: "laminaparanormal", classe: "ocultista", nome: "Lâmina Paranormal", pagina: 35,
      resumo: "Junta ritual e combate corpo a corpo numa arma só.",
      poderes: [poder(10, "Lâmina Maldita", 35), poder(40, "Gladiador Paranormal", 35),
                poder(65, "Conjuração Marcial", 35), poder(99, "Lâmina do Medo", 35)] },

    /* --- Sobrevivendo ao Horror, p.15-29 ---
       As nove trilhas novas do suplemento. Os poderes delas estão em
       poderes.js, como os das trilhas do livro básico. */
    { chave: "agentesecreto", classe: "combatente", nome: "Agente Secreto", pagina: 15, fonte: SAH,
      resumo: "Agente de governo emprestado à Ordem: documentos que abrem portas e um sorriso que resolve.",
      poderes: [poder(10, "Carteirada", 15), poder(40, "O Sorriso", 16),
                poder(65, "Método Investigativo", 16), poder(99, "Multifacetado", 16)] },
    { chave: "cacador", classe: "combatente", nome: "Caçador", pagina: 16, fonte: SAH,
      resumo: "Decidiu não ser presa: estuda rastros e fraquezas do que espreita no escuro.",
      poderes: [poder(10, "Rastrear o Paranormal", 16), poder(40, "Estudar Fraquezas", 16),
                poder(65, "Atacar das Sombras", 17), poder(99, "Estudar a Presa", 17)] },
    { chave: "monstruoso", classe: "combatente", nome: "Monstruoso", pagina: 17, fonte: SAH,
      resumo: "Abre o próprio corpo às Entidades em troca de poder, e paga com a humanidade.",
      especial: "Usa a Progressão de NEX da regra NEX & Experiência mesmo sem a regra ligada; em NEX 75% fica permanentemente perturbado e perde o apoio da Ordem (SAH p.17-21).",
      poderes: [poder(10, "Ser Amaldiçoado", 17), poder(40, "Ser Macabro", 18),
                poder(65, "Ser Assustador", 19), poder(99, "Ser Aterrorizante", 20)] },
    { chave: "bibliotecario", classe: "especialista", nome: "Bibliotecário", pagina: 23, fonte: SAH,
      resumo: "Leitura obstinada que vira solução para situações desesperadoras.",
      poderes: [poder(10, "Conhecimento Prático", 23), poder(40, "Leitor Contumaz", 23),
                poder(65, "Rato de Biblioteca", 23), poder(99, "A Força do Saber", 23)] },
    { chave: "perseverante", classe: "especialista", nome: "Perseverante", pagina: 24, fonte: SAH,
      resumo: "O último sobrevivente do filme de terror: nunca desiste e sempre acha uma saída.",
      poderes: [poder(10, "Soluções Improvisadas", 24), poder(40, "Fuga Obstinada", 24),
                poder(65, "Determinação Inquestionável", 24), poder(99, "Só Mais um Passo…", 24)] },
    { chave: "muambeiro", classe: "especialista", nome: "Muambeiro", pagina: 25, fonte: SAH,
      resumo: "Produz ou encontra o item certo para cada ocasião.",
      poderes: [poder(10, "Mascate", 25), poder(40, "Fabricação Própria", 25),
                poder(65, "Laboratório de Campo", 25), poder(99, "Achado Conveniente", 25)] },
    { chave: "exorcista", classe: "ocultista", nome: "Exorcista", pagina: 27, fonte: SAH,
      resumo: "A fé como escudo e as palavras como espada contra o paranormal.",
      poderes: [poder(10, "Revelação do Mal", 27), poder(40, "Poder da Fé", 27),
                poder(65, "Parareligiosidade", 27), poder(99, "Chagas da Resistência", 28)] },
    { chave: "possuido", classe: "ocultista", nome: "Possuído", pagina: 28, fonte: SAH,
      resumo: "O paranormal cresce por dentro e oferece poder em troca de obediência.",
      poderes: [poder(10, "Poder Não Desejado", 28), poder(40, "As Sombras Dentro de Mim", 28),
                poder(65, "Ele Me Ensina", 28), poder(99, "Tornamo-nos Um", 28)] },
    { chave: "parapsicologo", classe: "ocultista", nome: "Parapsicólogo", pagina: 29, fonte: SAH,
      resumo: "Usa o estudo da mente para curar o que o Outro Lado perturba.",
      /* "Para escolher esta trilha, você precisa ser treinado em
         Profissão (psicólogo)" — SAH p.29. O R.A.M.A. tem uma perícia
         Profissão só; o requisito confere o treinamento nela. */
      requisitos: [{ tipo: "treinado", pericia: "profissao" }],
      requisitoNota: "O livro pede Profissão (psicólogo). A ficha confere o treinamento em Profissão; a especialidade é conferida pela mesa.",
      poderes: [poder(10, "Terapia", 29), poder(40, "Palavras-chave", 29),
                poder(65, "Reprogramação Mental", 29), poder(99, "A Sanidade Está Lá Fora", 29)] },

    /* --- Arquivos Secretos 3, p. 119 ---
       A primeira trilha "geral": é de combatente, e com a regra opcional
       Trilha Geral serve às três classes, com o nome da classe. Desligada
       a regra, a escolha de quem não é combatente fica guardada, sem
       efeito (trilhaServe). */
    { chave: "performatico", classe: "combatente", nome: "Combatente Performático", pagina: 119, fonte: AS3, geral: true,
      nomes: { combatente: "Combatente Performático", especialista: "Especialista Performático", ocultista: "Ocultista Performático" },
      resumo: "Glamour, ritmo e sinergia com a trupe: a luta vira uma performance violenta, digna de plateia.",
      poderes: [poder(10, "Ensaio", 119), poder(40, "Frase de Efeito", 119),
                poder(65, "Mosh Pit", 119), poder(99, "Rítmo Contagiante", 119)] },

    /* --- Arquivos Secretos 4, p. 69 ---
       Especialista dos explosivos autorais. Os poderes estão em
       poderes.js; as contas e os botões, em js/ordem/arquivo4.js. */
    /* --- Arquivos Secretos 5, p. 58 ---
       Ocultista das linguagens do Outro Lado e dos selos. Os poderes
       estão em poderes.js; as contas dos selos, em js/ordem/arquivo5.js. */
    { chave: "criptologista", classe: "ocultista", nome: "Criptologista do Oculto", pagina: 58, fonte: AS5,
      resumo: "Estuda as linguagens usadas para se comunicar com o Outro Lado e ensina aos aliados a aprimorar as súplicas: fabrica selos mais fáceis de usar e mais potentes.",
      poderes: [poder(10, "Método Intuitivo", 58), poder(40, "Caligrafia Eficiente", 58),
                poder(65, "Decifrar à Distância", 58), poder(99, "Selo Supremo", 58)] },

    { chave: "granadeiro", classe: "especialista", nome: "Granadeiro Blaster", pagina: 69, fonte: AS4,
      resumo: "Nerd dos explosivos: fabrica os próprios, chega à missão com eles na mochila e os torna maiores, mais rápidos e mais destrutivos.",
      poderes: [poder(10, "Meus Bebês", 69), poder(40, "Fogo Amigo", 69),
                poder(65, "O Calor do Momento", 69), poder(99, "Memória Muscular", 69)] },

    /* --- Arquivos Secretos 1, p. 45 --- */
    { chave: "maledictologo", classe: "ocultista", nome: "Maledictólogo", pagina: 45, fonte: AS1,
      resumo: "Estuda as maldições do Outro Lado para usá-las contra ele: identifica, absorve, transfere e reproduz.",
      poderes: [poder(10, "Identificação Macabra", 45), poder(40, "Compreensão de Maldições", 45),
                poder(65, "Reproduzir Maldição", 45), poder(99, "Maldição Suprema", 45)] },


    /* --- Arquivos Secretos 9, p. 40–41 (v6.9) --- */
    { chave: "incursor", classe: "combatente", nome: "Incursor", pagina: 40, fonte: AS9,
      resumo: "Treinado para invadir complexos, combater ameaças entre paredes e escombros e agir com precisão e velocidade tática.",
      poderes: [poder(10, "CQB", 40), poder(40, "Entrada Explosiva", 40), poder(65, "Proteger Reféns", 40), poder(99, "Alvo-prioritário", 40)] },
    { chave: "pilotoDeDrone", classe: "especialista", nome: "Piloto de Drone", pagina: 41, fonte: AS9,
      resumo: "Expert em drones de todo tipo: transforma o que muitos chamam de brinquedo numa ferramenta.",
      poderes: [poder(10, "Companheiro Drone", 41), poder(40, "Protetor dos Drones", 41), poder(65, "Ás dos Drones", 41), poder(99, "Mestre dos Drones", 41)] },

    /* --- Arquivos Secretos 7, p. 81–88 ---
       As duas variantes do Monstruoso (o de combatente é do SAH, chave
       "monstruoso", e não muda). Chaves PRÓPRIAS: o nome igual nunca
       colide em catálogo, importação ou concessão. As regras próprias de
       cada variante (procedimento diário, efeitos por elemento,
       sacrifícios, braços, rituais na pele) moram em js/ordem/arquivo7.js
       — nada é copiado da trilha de combatente. `progressaoDeNex`: usa a
       Progressão de NEX da regra NEX & Experiência mesmo com a regra
       desligada; `exposicaoEmDobro`: com a regra ligada, cada exposição
       conta em dobro. */
    { chave: "monstruosoEspecialista", classe: "especialista", nome: "Monstruoso", pagina: 81, fonte: AS7,
      progressaoDeNex: true, exposicaoEmDobro: true, variante: "monstruoso",
      resumo: "Variante do Monstruoso para especialistas: transforma o corpo com estratégia, em experimentos diários com componentes ritualísticos.",
      especial: "Variante do monstruoso para combatentes (SaH, pp. 17-21). Usa a Progressão de NEX da regra NEX & Experiência (SaH p. 98) mesmo sem a regra; com ela ligada, recebe o dobro de NEX sempre que se expõe ao paranormal (AS7 p. 81).",
      poderes: [poder(10, "Ser Experimentado", 81), poder(40, "Ser Testado", 82),
                poder(65, "Ser Expurgado", 83), poder(99, "Ser Apavorante", 84)] },
    { chave: "monstruosoOcultista", classe: "ocultista", nome: "Monstruoso", pagina: 85, fonte: AS7,
      progressaoDeNex: true, exposicaoEmDobro: true, variante: "monstruoso",
      resumo: "Variante do Monstruoso para ocultistas: escarifica a pele todo dia com componentes ritualísticos e marca nela os rituais, em comunicação constante com uma entidade.",
      especial: "Variante do monstruoso para combatentes (SaH, pp. 17-21). Usa a Progressão de NEX da regra NEX & Experiência (SaH p. 98) mesmo sem a regra; com ela ligada, recebe o dobro de NEX sempre que se expõe ao paranormal (AS7 p. 85).",
      poderes: [poder(10, "Ser Escarificado", 85), poder(40, "Ser Perfurado", 86),
                poder(65, "Ser Rasgado", 87), poder(99, "Ser Mutilado", 88)] },
  ];

  /* =================================================================
     ORIGENS — OPRPG p.16-21
     -----------------------------------------------------------------
     Cada origem dá duas perícias treinadas e um poder.

     `efeito` só existe nas origens cujo poder é numérico, permanente e
     calculável na ficha — essas entram na conta. `escolha` marca as
     origens cujo poder pede uma decisão (Traços do Outro Lado,
     Ferramentas Favoritas), que vira vaga na Progressão.

     As demais têm poderes que dependem de gastar PE, de uma cena, de uma
     rolagem de dano de arma ou de decisão do mestre, e são informativas
     por natureza, não por preguiça.
     ================================================================= */

  var ORIGENS = [
    { chave: "academico", nome: "Acadêmico", pagina: 16,
      pericias: ["ciencias", "investigacao"],
      poder: "Saber é Poder", automacao: "informacao",
      resumo: "Em teste com Intelecto, gaste 2 PE para receber +5." },

    { chave: "agentesaude", nome: "Agente de Saúde", pagina: 16,
      pericias: ["intuicao", "medicina"],
      poder: "Técnica Medicinal", automacao: "informacao",
      resumo: "Ao curar alguém, soma seu Intelecto no total de PV curados." },

    { chave: "amnesico", nome: "Amnésico", pagina: 16,
      pericias: [], periciasAEscolher: 2,
      periciasObservacao: "Duas à escolha do mestre.",
      poder: "Vislumbres do Passado", automacao: "informacao",
      resumo: "Uma vez por sessão, teste de Intelecto (DT 10) para reconhecer algo do passado: 1d4 PE temporários e uma informação." },

    { chave: "artista", nome: "Artista", pagina: 17,
      pericias: ["artes", "enganacao"],
      poder: "Magnum Opus", automacao: "informacao",
      resumo: "Uma vez por missão, alguém o reconhece: +5 em testes de Presença contra essa pessoa." },

    { chave: "atleta", nome: "Atleta", pagina: 17,
      pericias: ["acrobacia", "atletismo"],
      poder: "110%", automacao: "informacao",
      resumo: "Em teste de perícia com Força ou Agilidade (exceto Luta e Pontaria), gaste 2 PE para receber +5." },

    { chave: "chef", nome: "Chef", pagina: 17,
      pericias: ["fortitude", "profissao"],
      periciasObservacao: "Profissão (cozinheiro).", especialidades: { profissao: "cozinheiro" },
      poder: "Ingrediente Secreto", automacao: "informacao",
      resumo: "No interlúdio, cozinha um prato especial: você e quem se alimentar recebem o benefício de dois pratos." },

    { chave: "criminoso", nome: "Criminoso", pagina: 17,
      pericias: ["crime", "furtividade"],
      poder: "O Crime Compensa", automacao: "informacao",
      resumo: "Um item encontrado na missão não conta no seu limite de itens por patente na missão seguinte." },

    { chave: "cultistaarrependido", nome: "Cultista Arrependido", pagina: 18,
      pericias: ["ocultismo", "religiao"],
      poder: "Traços do Outro Lado", automacao: "calculo",
      efeito: { tipo: "sanidadeMetade" },
      /* O poder paranormal de Traços do Outro Lado é uma escolha: a
         ficha abre a vaga dela na Progressão. */
      escolha: { chave: "poder", tipo: "poderParanormal", rotulo: "Poder paranormal de Traços do Outro Lado" },
      resumo: "Você tem um poder paranormal à sua escolha, mas começa com METADE da Sanidade normal da sua classe." },

    { chave: "desgarrado", nome: "Desgarrado", pagina: 18,
      pericias: ["fortitude", "sobrevivencia"],
      poder: "Calejado", automacao: "calculo",
      efeito: { tipo: "pvPorNex", valor: 1 },
      resumo: "+1 PV para cada 5% de NEX." },

    { chave: "engenheiro", nome: "Engenheiro", pagina: 18,
      pericias: ["profissao", "tecnologia"],
      poder: "Ferramentas Favoritas", automacao: "calculo",
      escolha: { chave: "item", tipo: "item", excetoArmas: true, rotulo: "Item de Ferramentas Favoritas" },
      efeitoEscolha: { tipo: "categoriaItem", opcao: "item", reducao: 1 },
      resumo: "Um item à sua escolha (exceto armas) conta como uma categoria abaixo." },

    { chave: "executivo", nome: "Executivo", pagina: 18,
      pericias: ["diplomacia", "profissao"],
      poder: "Processo Otimizado", automacao: "informacao",
      resumo: "Em teste estendido ou ao revisar documentos, gaste 2 PE para receber +5." },

    { chave: "investigador", nome: "Investigador", pagina: 19,
      pericias: ["investigacao", "percepcao"],
      poder: "Faro para Pistas", automacao: "informacao",
      resumo: "Uma vez por cena, ao procurar pistas, gaste 1 PE para receber +5." },

    { chave: "lutador", nome: "Lutador", pagina: 19,
      pericias: ["luta", "reflexos"],
      /* O +2 vale na rolagem de dano da arma. A ficha de Ordem ainda não
         rola dano de arma pelas regras de Ordem, então isto é anotação. */
      poder: "Mão Pesada", automacao: "informacao",
      resumo: "+2 em rolagens de dano com ataques corpo a corpo." },

    { chave: "magnata", nome: "Magnata", pagina: 20,
      pericias: ["diplomacia", "pilotagem"],
      poder: "Patrocinador da Ordem", automacao: "calculo",
      efeito: { tipo: "creditoAcima", valor: 1 },
      resumo: "Seu limite de crédito é sempre considerado um acima do atual." },

    { chave: "mercenario", nome: "Mercenário", pagina: 20,
      pericias: ["iniciativa", "intimidacao"],
      poder: "Posição de Combate", automacao: "informacao",
      resumo: "No primeiro turno de cada cena de ação, gaste 2 PE para uma ação de movimento adicional." },

    { chave: "militar", nome: "Militar", pagina: 20,
      pericias: ["pontaria", "tatica"],
      /* Idem: vale na rolagem de dano com arma de fogo. */
      poder: "Para Bellum", automacao: "informacao",
      resumo: "+2 em rolagens de dano com armas de fogo." },

    { chave: "operario", nome: "Operário", pagina: 20,
      pericias: ["fortitude", "profissao"],
      poder: "Ferramenta de Trabalho", automacao: "informacao",
      resumo: "Escolha uma arma simples ou tática: você sabe usá-la e recebe +1 em ataque, dano e margem de ameaça com ela." },

    { chave: "policial", nome: "Policial", pagina: 20,
      pericias: ["percepcao", "pontaria"],
      poder: "Patrulha", automacao: "calculo",
      efeito: { tipo: "defesa", valor: 2 },
      resumo: "+2 em Defesa." },

    { chave: "religioso", nome: "Religioso", pagina: 20,
      pericias: ["religiao", "vontade"],
      poder: "Acalentar", automacao: "informacao",
      resumo: "+5 em Religião para acalmar; quem você acalma recebe 1d6 + sua Presença em Sanidade." },

    { chave: "servidorpublico", nome: "Servidor Público", pagina: 20,
      pericias: ["intuicao", "vontade"],
      poder: "Espírito Cívico", automacao: "informacao",
      resumo: "Ao ajudar alguém, gaste 1 PE para aumentar o bônus concedido em +2." },

    { chave: "teorico", nome: "Teórico da Conspiração", pagina: 21,
      pericias: ["investigacao", "ocultismo"],
      poder: "Eu Já Sabia", automacao: "calculo",
      efeito: { tipo: "resistenciaMental", atributo: "int" },
      resumo: "Resistência a dano mental igual ao seu Intelecto." },

    { chave: "ti", nome: "T.I.", pagina: 21,
      pericias: ["investigacao", "tecnologia"],
      poder: "Motor de Busca", automacao: "informacao",
      resumo: "Com acesso à internet, gaste 2 PE para substituir um teste de perícia por um de Tecnologia." },

    { chave: "trabalhadorrural", nome: "Trabalhador Rural", pagina: 21,
      pericias: ["adestramento", "sobrevivencia"],
      poder: "Desbravador", automacao: "parcial",
      efeito: { tipo: "ignoraTerrenoDificil" },
      resumo: "Gaste 2 PE para +5 em Adestramento ou Sobrevivência. Não sofre penalidade de deslocamento por terreno difícil." },

    { chave: "trambiqueiro", nome: "Trambiqueiro", pagina: 21,
      pericias: ["crime", "enganacao"],
      poder: "Impostor", automacao: "informacao",
      resumo: "Uma vez por cena, gaste 2 PE para substituir um teste de perícia por um de Enganação." },

    { chave: "universitario", nome: "Universitário", pagina: 21,
      pericias: ["atualidades", "investigacao"],
      poder: "Dedicação", automacao: "calculo",
      efeito: { tipo: "dedicacao" },
      resumo: "+1 PE, e mais 1 PE a cada NEX ímpar (15%, 25%…). Seu limite de PE por turno aumenta em 1." },

    { chave: "vitima", nome: "Vítima", pagina: 21,
      pericias: ["reflexos", "vontade"],
      poder: "Cicatrizes Psicológicas", automacao: "calculo",
      efeito: { tipo: "sanPorNex", valor: 1 },
      resumo: "+1 de Sanidade para cada 5% de NEX." },

    /* -----------------------------------------------------------------
       SOBREVIVENDO AO HORROR v1.2, p. 7-13 (Tabela 1.1, p. 12)
       -----------------------------------------------------------------
       Material oficial — as 10 "origens da comunidade" também: o livro
       as publica, com o crédito de quem criou (`comunidade`).

       Campos novos, todos opcionais, lidos pela criação, pela
       biblioteca, pelo cartão da habilidade e pela camada de cálculo:
         especialidades   a especialidade da perícia concedida
                          ({ profissao: "cozinheiro" })
         efeitos          efeitos permanentes objetivos, sem escolha
         escolhas         o que o poder pede para decidir (vaga
                          b.origem.<chave> na Progressão); `nexMinimo`
                          adia uma opção até o marco
         efeitosEscolha   efeitos que dependem do que foi escolhido
         acoesNoTeste     "gaste PE para…" oferecido no resultado de um
                          teste daquelas perícias, sempre por clique
         substituicoes    usar uma perícia no lugar de outra, numa
                          situação: oferecido no resultado da outra
         controles        o cartão da origem ganha botões próprios
                          (js/ordem/telas/ficha-origens.js)
       ----------------------------------------------------------------- */

    { chave: "amigoDosAnimais", nome: "Amigo dos Animais", fonte: SAH, pagina: 7, comunidade: "Gabriela “Louie” · Arsenal Paranormal",
      pericias: ["adestramento", "percepcao"],
      poder: "Companheiro Animal", automacao: "parcial", controles: true,
      resumo: "Entende intenções e sentimentos de animais e pode usar Adestramento para mudar a atitude deles. Tem um melhor amigo animal: um aliado que dá +2 numa perícia à sua escolha (aprovada pelo mestre). Em NEX 35%, ele também dá o bônus de um tipo de aliado à sua escolha; em NEX 70%, a habilidade desse tipo. Se ele morrer, você perde 10 de Sanidade permanente e fica perturbado até o fim da cena.",
      escolhas: [
        { chave: "pericia", tipo: "pericia", rotulo: "Perícia do bônus do companheiro (+2, aprovada pelo mestre)" },
        { chave: "companheiro", tipo: "texto", opcional: true, rotulo: "Nome e espécie do companheiro", limite: 80 },
        { chave: "aliado", tipo: "texto", nexMinimo: 35, rotulo: "Tipo de aliado do companheiro (NEX 35%, aprovado pelo mestre)", dica: "o tipo de aliado da regra de aliados", limite: 60 },
      ],
      efeitosEscolha: [{ tipo: "bonusPericia", opcao: "pericia", valor: 2, seNao: "companheiroPerdido" }],
      nota: "O +2 do companheiro entra na conta enquanto ele estiver vivo. O bônus e a habilidade do tipo de aliado (NEX 35% e 70%) são aplicados pela mesa." },

    { chave: "astronauta", nome: "Astronauta", fonte: SAH, pagina: 8,
      pericias: ["ciencias", "fortitude"],
      poder: "Acostumado ao Extremo", automacao: "parcial", controles: true,
      resumo: "Ao sofrer dano de fogo, de frio ou mental, gaste 1 PE para reduzir esse dano em 5. A cada uso de novo na mesma cena, o custo aumenta em +1 PE.",
      nota: "A ficha conta os usos da cena e cobra o custo certo; a redução é aplicada por você no dano." },

    { chave: "chefDoOutroLado", nome: "Chef do Outro Lado", fonte: SAH, pagina: 8, comunidade: "Julie Sathler · Ateliê Secreto",
      pericias: ["ocultismo", "profissao"], especialidades: { profissao: "cozinheiro" },
      periciasObservacao: "Ocultismo e Profissão (cozinheiro).",
      poder: "Fome do Outro Lado", automacao: "parcial", controles: true,
      resumo: "Partes de criaturas do Outro Lado viram ingredientes (itens de categoria I, 0,5 espaço; pedidos no início da missão ou tirados de criaturas derrotadas — uma por criatura Pequena ou maior). No interlúdio, 1 ingrediente e um teste de Profissão (cozinheiro) DT 15 + 1 dado, oculto pelo mestre, preparam um prato: se passou, RD 10 contra o dano do elemento da criatura; se não, vulnerabilidade a ele, até o fim da próxima cena. Cada refeição custa 1 de Sanidade permanente e, com NEX & Experiência, cada parte de criatura diferente dá +3% de NEX.",
      nota: "Ingrediente, preparo, prato e refeição são passos separados, cada um por clique. O resultado do teste fica com o mestre." },

    { chave: "colegial", nome: "Colegial", fonte: SAH, pagina: 9,
      pericias: ["atualidades", "tecnologia"],
      poder: "Poder da Amizade", automacao: "parcial", controles: true,
      resumo: "Escolha um personagem como melhor amigo. Em alcance médio dele, podendo ao menos trocar olhares, você recebe +2 em todos os testes de perícia. Se ele morrer, seu total de PE cai 1 para cada 5% de NEX até o fim da missão; na missão seguinte você pode escolher outro.",
      escolhas: [{ chave: "amigo", tipo: "texto", rotulo: "Melhor amigo (personagem)", limite: 80 }],
      nota: "O +2 só vale com o amigo por perto: um botão o ativa como efeito, e ele sai quando você encerra." },

    { chave: "cosplayer", nome: "Cosplayer", fonte: SAH, pagina: 9, comunidade: "Rafael “Damnu” e Victor Moda · Toca dos Monstros",
      pericias: ["artes", "vontade"],
      poder: "Não É Fantasia, É Cosplay!", automacao: "parcial", controles: true,
      resumo: "Faz testes de disfarce com Artes em vez de Enganação. Usando um cosplay relacionado ao teste, recebe +2 nele (vestido de um gato agente secreto, +2 para ser furtivo e se equilibrar).",
      substituicoes: [{ de: "enganacao", para: "artes", rotulo: "Disfarce: usar Artes", condicao: "Só em testes de disfarce." }],
      nota: "O +2 do cosplay entra como efeito, nas perícias que você indicar, enquanto estiver com a fantasia." },

    { chave: "diplomata", nome: "Diplomata", fonte: SAH, pagina: 9,
      pericias: ["atualidades", "diplomacia"],
      poder: "Conexões", automacao: "parcial",
      resumo: "+2 em Diplomacia. Podendo contatar um NPC capaz de ajudar, gaste 10 minutos e 2 PE para trocar um teste de perícia ligada ao conhecimento dele, feito até o fim da cena, por um teste de Diplomacia.",
      efeitos: [{ tipo: "bonusPericia", pericias: ["diplomacia"], valor: 2 }],
      nota: "O +2 em Diplomacia entra na conta. A troca pelo contato é decidida na cena." },

    { chave: "explorador", nome: "Explorador", fonte: SAH, pagina: 9, comunidade: "Guilherme “Guirassol” e João Vitor “Vapor” · Arquivo do Medo",
      pericias: ["fortitude", "sobrevivencia"],
      poder: "Manual do Sobrevivente", automacao: "parcial",
      resumo: "Para resistir a armadilhas, clima, doenças, fome, sede, fumaça, sono, sufocamento ou veneno (inclusive paranormais), gaste 2 PE para receber +5 no teste. No interlúdio, sono precário conta como normal.",
      acoesNoTeste: [{ id: "manual", rotulo: "Manual do Sobrevivente", pericias: ["fortitude", "reflexos", "vontade"], custo: 2, tipo: "bonus", valor: 5,
        condicao: "Só para resistir a armadilhas, clima, doenças, fome, sede, fumaça, sono, sufocamento ou veneno." }] },

    { chave: "experimento", nome: "Experimento", fonte: SAH, pagina: 9,
      pericias: ["atletismo", "fortitude"],
      poder: "Mutação", automacao: "calculo",
      resumo: "Resistência a dano 2 e +2 numa perícia à sua escolha originalmente baseada em Força, Agilidade ou Vigor. Em troca, sofre –1 dado em Diplomacia.",
      efeitos: [{ tipo: "resistenciaDano", dano: "geral", valor: 2 }, { tipo: "dadosPericia", pericias: ["diplomacia"], valor: -1 }],
      escolhas: [{ chave: "pericia", tipo: "pericia", atributosOriginais: ["for", "agi", "vig"], rotulo: "Perícia da Mutação (+2; originalmente de Força, Agilidade ou Vigor)" }],
      efeitosEscolha: [{ tipo: "bonusPericia", opcao: "pericia", valor: 2 }] },

    { chave: "fanaticoPorCriaturas", nome: "Fanático por Criaturas", fonte: SAH, pagina: 10, comunidade: "Everson “Akkiel” e Yasmim Furtado · Grimório Paranormal",
      pericias: ["investigacao", "ocultismo"],
      poder: "Conhecimento Oculto", automacao: "parcial", controles: true,
      resumo: "Faz testes de Ocultismo para identificar criatura a partir de imagens, rastros, indícios ou pistas que o mestre aceite: passando, descobre as características dela, mas não a identidade. Passando num teste de Ocultismo para identificar criatura, recebe +2 em todos os testes contra ela até o fim da missão.",
      nota: "O +2 vale só contra a criatura identificada: a ficha registra a criatura e o prazo, e o bônus é somado no teste contra ela." },

    { chave: "fotografo", nome: "Fotógrafo", fonte: SAH, pagina: 10,
      pericias: ["artes", "percepcao"],
      poder: "Através da Lente", automacao: "parcial",
      resumo: "Em teste de Investigação ou Percepção para achar pistas olhando por uma câmera ou analisando fotos, gaste 2 PE para receber +5. Quem se move olhando pela lente anda metade do deslocamento.",
      acoesNoTeste: [{ id: "lente", rotulo: "Através da Lente", pericias: ["investigacao", "percepcao"], custo: 2, tipo: "bonus", valor: 5,
        condicao: "Só procurando pistas por uma câmera ou em fotos." }] },

    { chave: "inventorParanormal", nome: "Inventor Paranormal", fonte: SAH, pagina: 10, comunidade: "Bruno Sargi · C.R.I.S.",
      pericias: ["profissao", "vontade"], especialidades: { profissao: "engenheiro" },
      periciasObservacao: "Profissão (engenheiro) e Vontade.",
      poder: "Invenção Paranormal", automacao: "parcial", controles: true,
      resumo: "Escolha um ritual de 1º círculo: você tem um invento paranormal (item de categoria 0, 1 espaço) que executa o efeito dele. Ativar custa uma ação padrão (ou a do ritual, se maior) e um teste de Profissão (engenheiro) DT 15, +5 por ativação na mesma missão: passando, é como conjurar a forma básica sem pagar PE; falhando, enguiça. Uma ação de interlúdio conserta e volta a DT a 15. O ritual pode ser trocado no início de cada missão.",
      escolhas: [{ chave: "ritual", tipo: "ritualCatalogo", circulo: 1, rotulo: "Ritual do invento (1º círculo)" }],
      nota: "O ritual do invento NÃO é um ritual aprendido: fica preso ao invento, não entra na aba Rituais e não conta em limite nenhum." },

    { chave: "jovemMistico", nome: "Jovem Místico", fonte: SAH, pagina: 11, comunidade: "Ramon “PlayRay” e João “Portill” · A Passagem",
      pericias: ["ocultismo", "religiao"],
      poder: "A Culpa é das Estrelas", automacao: "parcial", controles: true,
      resumo: "Escolha um número da sorte de 1 a 6. No início de cada cena, gaste 1 PE e role 1d6: se sair um número da sorte, +2 em testes de perícia até o fim da cena; se não, na próxima vez escolha mais um número. Quando rolar um número da sorte, a quantidade volta a 1.",
      escolhas: [{ chave: "numero", tipo: "escolha", valores: ["1", "2", "3", "4", "5", "6"], rotulo: "Número da sorte" }],
      nota: "Os números acumulados ficam gravados na ficha; recarregar não os reinicia." },

    { chave: "legistaDoTurnoDaNoite", nome: "Legista do Turno da Noite", fonte: SAH, pagina: 11, comunidade: "Ivo “Eddu” e Ana Beatriz “Bix” · Arquivos Confidenciais",
      pericias: ["ciencias", "medicina"],
      poder: "Luto Habitual", automacao: "parcial",
      resumo: "Sofre metade do dano mental de cenas ligadas à rotina de um legista (uma morte, um cadáver, órgãos humanos — a critério do mestre). Em teste de Medicina para primeiros socorros ou necropsia, gaste 2 PE para receber +5.",
      acoesNoTeste: [{ id: "legista", rotulo: "Luto Habitual", pericias: ["medicina"], custo: 2, tipo: "bonus", valor: 5,
        condicao: "Só em primeiros socorros ou necropsia." }] },

    { chave: "mateiro", nome: "Mateiro", fonte: SAH, pagina: 12,
      pericias: ["percepcao", "sobrevivencia"],
      poder: "Mapa Celeste", automacao: "parcial",
      resumo: "Vendo o céu, sabe os pontos cardeais e chega sem se perder a qualquer lugar em que já esteve. Em teste de Sobrevivência, gaste 2 PE para rolar de novo e ficar com o melhor. No interlúdio, sono precário conta como normal.",
      acoesNoTeste: [{ id: "mapa", rotulo: "Mapa Celeste", pericias: ["sobrevivencia"], custo: 2, tipo: "rerrolar", condicao: "" }] },

    { chave: "mergulhador", nome: "Mergulhador", fonte: SAH, pagina: 12,
      pericias: ["atletismo", "fortitude"],
      poder: "Fôlego de Nadador", automacao: "parcial",
      resumo: "+5 PV e prende a respiração por rodadas iguais ao dobro do Vigor. Passando em Atletismo para natação, avança o deslocamento normal (não a metade).",
      efeitos: [{ tipo: "pvFixo", valor: 5 }],
      nota: "Os +5 PV entram na conta. Fôlego e natação são aplicados na cena." },

    { chave: "motorista", nome: "Motorista", fonte: SAH, pagina: 13,
      pericias: ["pilotagem", "reflexos"],
      poder: "Mãos no Volante", automacao: "parcial",
      resumo: "Sem penalidade em ataques por estar num veículo em movimento. Pilotando, em teste de Pilotagem ou de resistência, gaste 2 PE para receber +5.",
      acoesNoTeste: [{ id: "volante", rotulo: "Mãos no Volante", pericias: ["pilotagem", "fortitude", "reflexos", "vontade"], custo: 2, tipo: "bonus", valor: 5,
        condicao: "Só pilotando." }] },

    { chave: "nerdEntusiasta", nome: "Nerd Entusiasta", fonte: SAH, pagina: 13, comunidade: "Daniel Dill e Lukas Castanho · Remate Paranormal",
      pericias: ["ciencias", "tecnologia"],
      poder: "O Inteligentão", automacao: "informacao",
      resumo: "O bônus da ação de interlúdio ler aumenta em +1 dado (de +1d6 para +2d6)." },

    { chave: "profetizado", nome: "Profetizado", fonte: SAH, pagina: 13,
      pericias: ["vontade"], periciasAEscolher: 1,
      periciasObservacao: "Vontade e mais uma à sua escolha, relacionada à sua premonição (a mesa confere).",
      poder: "Luta ou Fuga", automacao: "parcial", controles: true,
      resumo: "Você sabe como vai morrer: uma premonição, clara ou enigmática, da sua cena de morte (o mestre pode guardar detalhes em segredo). +2 em Vontade. Quando surge uma referência à premonição, recebe também +2 PE temporários até o fim da cena.",
      efeitos: [{ tipo: "bonusPericia", pericias: ["vontade"], valor: 2 }],
      escolhas: [{ chave: "premonicao", tipo: "texto", rotulo: "O que você sabe da premonição", dica: "só o que o personagem premuniu — detalhes secretos ficam com o mestre", limite: 200 }],
      nota: "O +2 em Vontade entra na conta. Os PE temporários chegam por um botão, quando a mesa reconhece a referência, e saem com a cena." },

    { chave: "psicologo", nome: "Psicólogo", fonte: SAH, pagina: 13, comunidade: "Luiz Giovane e Matheus Santana · Missões Ordem",
      pericias: ["intuicao", "profissao"], especialidades: { profissao: "psicólogo" },
      periciasObservacao: "Intuição e Profissão (psicólogo).",
      poder: "Terapia", automacao: "parcial", controles: true,
      resumo: "Usa Profissão (psicólogo) como Diplomacia. Uma vez por rodada, quando você ou um aliado em alcance curto falha num teste de resistência contra efeito que causa dano mental, gaste 2 PE para fazer um teste de Profissão (psicólogo) e usar esse resultado no lugar.",
      substituicoes: [{ de: "diplomacia", para: "profissao", rotulo: "Terapia: usar Profissão (psicólogo)", condicao: "" }] },

    { chave: "reporterInvestigativo", nome: "Repórter Investigativo", fonte: SAH, pagina: 13,
      pericias: ["atualidades", "investigacao"],
      poder: "Encontrar a Verdade", automacao: "parcial",
      resumo: "Usa Investigação no lugar de Diplomacia para persuadir e mudar atitude. Em teste de Investigação, gaste 2 PE para receber +5.",
      substituicoes: [{ de: "diplomacia", para: "investigacao", rotulo: "Encontrar a Verdade: usar Investigação", condicao: "Só para persuadir e mudar atitude." }],
      acoesNoTeste: [{ id: "verdade", rotulo: "Encontrar a Verdade", pericias: ["investigacao"], custo: 2, tipo: "bonus", valor: 5, condicao: "" }] },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 1 v1.1, p. 43
       -----------------------------------------------------------------
       Campos novos, opcionais:
         periciasOpcoes      as perícias à escolha ficam restritas a esta
                             lista (a criação e a troca de origem só
                             mostram estas)
         periciaPorElemento  a perícia que o elemento escolhido exige; a
                             Progressão confere se ela está treinada
       ----------------------------------------------------------------- */

    { chave: "feridoPorRitual", nome: "Ferido por Ritual", fonte: AS1, pagina: 43,
      pericias: ["ocultismo"], periciasAEscolher: 1, periciasOpcoes: ["fortitude", "vontade", "reflexos"],
      periciaPorElemento: { sangue: "fortitude", morte: "vontade", conhecimento: "vontade", energia: "reflexos" },
      periciasObservacao: "Ocultismo e a perícia do elemento do ritual que o feriu: Fortitude (Sangue), Vontade (Morte ou Conhecimento) ou Reflexos (Energia).",
      poder: "Mácula Ritualística", automacao: "parcial", controles: true,
      resumo: "Um ritual de Sangue, Morte, Conhecimento ou Energia deturpou sua vida. A entidade marcou você com um ritual de 1º círculo desse elemento, à sua escolha: você aprende a conjurá-lo (fora do limite de rituais conhecidos) e, uma vez por cena, pode conjurá-lo sem gastar PE — efeitos adicionais e formas avançadas ainda custam. Em troca, sofre –1 dado em testes de resistência contra efeitos desse elemento (rituais, poderes paranormais…).",
      escolhas: [{ chave: "elemento", tipo: "elemento", rotulo: "Elemento do ritual que o feriu" }],
      nota: "O ritual vira uma concessão na Progressão (Mácula Ritualística), restrita ao elemento escolhido. A conjuração sem PE é uma opção de “Usar ritual”, uma vez por cena. O –1 dado contra o elemento é do teste de resistência, na cena." },

    { chave: "transtornadoArrependido", nome: "Transtornado Arrependido", fonte: AS1, pagina: 43,
      pericias: ["luta", "ocultismo"],
      poder: "Sofrimento de Sangue", automacao: "parcial",
      resumo: "Resistência a dano mental 2, +1 para cada dois rituais de Sangue ou poderes paranormais de Sangue que você possua. Os pesadelos tornam sua condição de descanso sempre uma categoria pior (luxuosa vira confortável, confortável vira normal, normal vira precária).",
      efeitos: [{ tipo: "resistenciaMentalPorSangue", base: 2 }],
      nota: "A resistência mental entra na conta e sobe sozinha com os rituais de Sangue conhecidos e os poderes paranormais de Sangue. A piora do descanso é aplicada pela mesa no interlúdio." },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 4 v1.0, p. 64
       -----------------------------------------------------------------
       O quadro “Atualização · novo uso para a perícia Tecnologia”
       (Obter Informações), na mesma página, fica FORA de propósito: os
       novos usos de perícia do suplemento não entram no R.A.M.A.
       ----------------------------------------------------------------- */

    { chave: "influencerParanormal", nome: "Influencer Paranormal", fonte: AS4, pagina: 64,
      pericias: ["enganacao", "tecnologia"],
      poder: "Registrar o Paranormal", automacao: "parcial", controles: true,
      resumo: "Uma vez por cena, ação padrão e 2 PE para registrar (foto, vídeo…) uma criatura paranormal ou um ritual conjurado na mesma cena. +5 em testes contra a presença perturbadora das criaturas registradas. Numa ação de interlúdio, memoriza um único ritual registrado e pode conjurá-lo como se o conhecesse até a próxima cena de interlúdio, se tiver o NEX do círculo (1º a partir de 5%, 2º de 25%, 3º de 55%, 4º de 85%).",
      nota: "O cartão registra (uma vez por cena, 2 PE) e lista o que foi registrado. O +5 vale só contra a presença perturbadora de uma criatura registrada: ele aparece no teste de Vontade, escolhendo a criatura. O ritual memorizado (numa cena de interlúdio, até o círculo do seu NEX) fica no painel do Arquivos Secretos 4, na aba Habilidades, e abre “Usar ritual” até o próximo interlúdio — não vira ritual aprendido e não conta no limite." },

    { chave: "cacadorDeRecompensas", nome: "Caçador de Recompensas", fonte: AS4, pagina: 64,
      pericias: ["crime", "investigacao"],
      poder: "Quem Não Arrisca, Não Petisca", automacao: "parcial", controles: true,
      resumo: "+2 em testes para resistir a condições mentais e de medo. Falhando num desses testes, recebe +1d20 no próximo teste que fizer; o bônus termina no fim da cena e não acumula com ele mesmo.",
      nota: "O +2 aparece no resultado do teste de resistência, para quem confirmar que é contra condição mental ou de medo. A falha é marcada no mesmo resultado; o +1d20 fica guardado e é oferecido no próximo teste, até o fim da cena." },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 5 v1.0, p. 54
       -----------------------------------------------------------------
       O quadro “Novo uso para a perícia Tecnologia” (Rastrear Trilha
       Digital), na mesma página, não é origem nem automação: desde a
       v5.4 ele é texto de consulta em js/ordem/pericias-usos.js.
       ----------------------------------------------------------------- */

    { chave: "ufologo", nome: "Ufólogo", fonte: AS5, pagina: 54,
      pericias: ["ciencias", "ocultismo"],
      poder: "Minha Teoria Absurda", automacao: "parcial", controles: true,
      resumo: "Uma vez por missão em que há algo a ser investigado, você gasta 10 minutos para apresentar ao grupo sua tese sobre as prováveis respostas, antes de terem todas elas. Se, ao fim da missão, a tese se provar correta, você recebe +3 PE máximos e atuais.",
      nota: "O cartão registra a teoria da missão (uma por missão, a da cronologia da campanha). Quem diz se ela estava correta é o mestre, ao fim da missão: confirmada, entram +3 PE máximos (que ficam) e +3 PE atuais, uma única vez — recarregar ou salvar não concede de novo." },

    { chave: "funcionarioDeBeiraDeEstrada", nome: "Funcionário de Beira de Estrada", fonte: AS5, pagina: 54,
      pericias: ["fortitude", "intuicao"],
      poder: "Turno Invertido", automacao: "parcial", controles: true,
      resumo: "Uma vez por missão, numa cena de interlúdio, você recebe os benefícios da ação dormir sem precisar realizá-la. Além disso, +2 em testes contra qualquer efeito que tente te deixar inconsciente.",
      nota: "O cartão marca o uso da missão num interlúdio: os benefícios de dormir são aplicados pela mesa e nenhuma ação de interlúdio é gasta. O +2 aparece no resultado de um teste de resistência, para quem confirmar que o efeito tenta deixar inconsciente." },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 6 v1.0, p. 66
       -----------------------------------------------------------------
       Os custos e os benefícios valem só para aquele teste (ou aquela
       cena): trocar a perícia não muda o treinamento de nenhuma das
       duas, e o +5 não vira bônus da perícia. Os botões e o estado
       moram em js/ordem/arquivo6.js e js/ordem/telas/ficha-arquivo6.js.
       ----------------------------------------------------------------- */

    { chave: "cientistaExPanacea", nome: "Cientista Ex-Panacea", fonte: AS6, pagina: 66,
      pericias: ["atualidades", "ciencias"],
      poder: "Existe uma Explicação", automacao: "parcial",
      resumo: "Quando faz um teste de Ocultismo, você pode gastar 2 PE para usar Ciências no lugar dessa perícia.",
      substituicoes: [{ de: "ocultismo", para: "ciencias", custo: 2, rotulo: "Existe uma Explicação: usar Ciências", condicao: "" }],
      nota: "No resultado de um teste de Ocultismo, o botão cobra os 2 PE e rola Ciências no lugar — vale para aquele teste só, com o grau e os bônus de Ciências. O treinamento de Ocultismo e o de Ciências não mudam." },

    { chave: "segurancaExPanacea", nome: "Segurança Ex-Panacea", fonte: AS6, pagina: 66,
      pericias: ["luta", "pontaria"],
      poder: "Técnicas de Contenção", automacao: "parcial",
      resumo: "Quando faz uma manobra de combate, você pode gastar 2 PE para receber +5 no teste de manobra.",
      acoesNoTeste: [{ id: "contencao", rotulo: "Técnicas de Contenção", pericias: ["luta"], custo: 2, tipo: "bonus", valor: 5,
        condicao: "Só no teste de uma manobra de combate (agarrar, derrubar, desarmar, empurrar, quebrar…)." }],
      nota: "O +5 aparece no resultado de um teste de Luta, para quem confirmar que é uma manobra de combate, e vale só para ele." },

    { chave: "cobaiaSobrevivente", nome: "Cobaia Sobrevivente", fonte: AS6, pagina: 66,
      pericias: ["fortitude", "vontade"],
      poder: "Forças para Enfrentar", automacao: "parcial", controles: true,
      resumo: "Descreva ao mestre a parte mais traumática da sua história como cobaia. Numa cena com algo relacionado a esse trauma, a critério do mestre, você fica abalado. Quando isso acontecer, pode gastar 2 PE para receber, até o fim da cena, imunidade a efeitos de medo — inclusive ao abalado desta habilidade.",
      escolhas: [{ chave: "trauma", tipo: "texto", rotulo: "O trauma (a parte mais traumática da sua história como cobaia)", limite: 200 }],
      nota: "Quem decide que a cena tem algo ligado ao trauma é o mestre: o cartão registra a ocorrência e põe o abalado em Condições, com a origem. Os 2 PE dão imunidade a efeitos de medo até o fim da cena — o abalado da ocorrência sai, e a ficha recusa outra condição de medo até a cena acabar. Nada é aplicado sem o clique." },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 7 v1.0, p. 80
       -----------------------------------------------------------------
       O contato com o elemento é coisa da cena: a ficha não deduz que
       abrir um item ou ler um ritual já foi contato. O cartão registra a
       primeira vez de cada cena (2 SAN, uma vez). O +5 de Sussurros e
       Vultos é do teste em que a pessoa escolhe pagar, uma vez por teste.
       O quadro "Novo uso para a perícia Religião" (Resguardar Espírito)
       é texto de consulta em js/ordem/pericias-usos.js.
       ----------------------------------------------------------------- */

    { chave: "exorcizado", nome: "Exorcizado", fonte: AS7, pagina: 80,
      pericias: ["fortitude", "ocultismo"],
      poder: "O Que Restou", automacao: "parcial", controles: true,
      resumo: "Uma parte da criatura que o possuiu ficou. Escolha um elemento (exceto Medo): você recebe RD 5 contra o tipo dele. Sempre que entra em contato com esse elemento pela primeira vez numa cena (presenciando rituais, itens amaldiçoados, criaturas ou poderes paranormais), perde 2 de Sanidade.",
      /* v9.28: a RD serve a qualquer elemento — o Homebrew da mesa entra. */
      escolhas: [{ chave: "elemento", tipo: "elemento", aceitaHomebrew: true, rotulo: "Elemento do que restou (exceto Medo)" }],
      efeitosEscolha: [{ tipo: "resistenciaDano", opcao: "elemento", valor: 5 }],
      nota: "A RD 5 entra na conta pelo elemento escolhido. Quem diz que houve contato é a mesa: o cartão registra a primeira vez da cena e tira os 2 de Sanidade uma vez só — a segunda tentativa na mesma cena é recusada. Com Jogando sem Sanidade, a perda não se aplica (SAH p. 104), como nas outras perdas de Sanidade da ficha." },

    { chave: "sensitivoRebelde", nome: "Sensitivo Rebelde", fonte: AS7, pagina: 80,
      pericias: ["intuicao", "vontade"],
      poder: "Sussurros e Vultos", automacao: "parcial",
      resumo: "Ao lidar com outras pessoas, vozes e vultos ajudam a compreendê-las. Quando faz um teste de Diplomacia, Enganação, Intimidação ou Intuição, você pode escolher perder 2 de Sanidade para receber +5 nesse teste.",
      acoesNoTeste: [{ id: "sussurros", rotulo: "Sussurros e Vultos", pericias: ["diplomacia", "enganacao", "intimidacao", "intuicao"], custoSan: 2, tipo: "bonus", valor: 5, condicao: "" }],
      nota: "No resultado de um teste de Diplomacia, Enganação, Intimidação ou Intuição, o botão tira os 2 de Sanidade e mostra o mesmo teste com +5 — uma vez por teste. Com Jogando sem Sanidade, a perda não se aplica (SAH p. 104) e o botão diz isso." },

    /* -----------------------------------------------------------------
       ARQUIVOS SECRETOS 9 v1.0, p. 38 (v6.9)
       -----------------------------------------------------------------
       Campo novo, opcional:
         periciasPorEscolha  { opcao, pares }: o par de perícias que a
                             escolha do poder exige treinado (como
                             periciaPorElemento, do AS1)
       Em efeitosEscolha, `seOpcao` faz o efeito valer só com aquela
       escolha (Resistência do Treinamento: PV com Luta e Fortitude, PE
       com Pontaria e Reflexos).
       ----------------------------------------------------------------- */

    { chave: "treinadoHellHunters", nome: "Treinado pela Hell Hunters", fonte: AS9, pagina: 38,
      pericias: [], periciasAEscolher: 2, periciasOpcoes: ["luta", "fortitude", "pontaria", "reflexos"],
      periciasPorEscolha: { opcao: "treino", pares: { luta: ["luta", "fortitude"], pontaria: ["pontaria", "reflexos"] } },
      periciasObservacao: "Luta e Fortitude, ou Pontaria e Reflexos: o par escolhido decide a Resistência do Treinamento.",
      poder: "Resistência do Treinamento", automacao: "calculo",
      resumo: "Treinado em Luta e Fortitude ou em Pontaria e Reflexos. Com Luta e Fortitude, +2 PV no NEX 5% e +1 PV para cada 10% de NEX; com Pontaria e Reflexos, +1 PE no NEX 5% e +1 PE para cada 10% de NEX.",
      escolhas: [{ chave: "treino", tipo: "pericia", entre: ["luta", "pontaria"], rotulo: "Treinamento da Hell Hunters (Luta: Luta e Fortitude, PV · Pontaria: Pontaria e Reflexos, PE)" }],
      efeitosEscolha: [
        { tipo: "pvFixo", valor: 2, seOpcao: { treino: "luta" } },
        { tipo: "pvPorDoisDegraus", valor: 1, seOpcao: { treino: "luta" } },
        { tipo: "peFixo", valor: 1, seOpcao: { treino: "pontaria" } },
        { tipo: "pePorDoisDegraus", valor: 1, seOpcao: { treino: "pontaria" } },
      ],
      nota: "A escolha fica na Progressão e confere se o par de perícias está treinado. O bônus entra na conta: +2 PV (ou +1 PE) no NEX 5% e +1 a cada 10% de NEX — com NEX & Experiência, a cada dois níveis." },

    { chave: "veteranoConflitoArmado", nome: "Veterano de Conflito Armado", fonte: AS9, pagina: 38,
      pericias: ["luta", "pontaria"],
      poder: "Full Metal Jacket", automacao: "parcial",
      resumo: "Quando faz um teste de Luta ou Pontaria com alguma penalidade, você pode gastar 2 PE para ignorar a penalidade nesse teste.",
      nota: "No resultado de um teste de Luta ou Pontaria (perícia ou ataque) com penalidade, o botão gasta 2 PE e mostra o mesmo teste sem as penalidades numéricas — só nesse teste, por escolha de quem joga." },

    /* -----------------------------------------------------------------
       EXTRA (v5.1) — conteúdo oficial avulso, sem livro nem página
       -----------------------------------------------------------------
       Revoltado veio de um marca-página de HQ. `seEstado`: o efeito só
       entra na conta enquanto o estado da origem disser (aqui, o cartão
       "Sem aliados em alcance curto", js/ordem/telas/ficha-origens.js),
       porque a ficha não sabe onde os aliados estão. O bônus de PE é no
       LIMITE de gasto por turno, nunca no máximo de PE.
       ----------------------------------------------------------------- */

    { chave: "revoltado", nome: "Revoltado", fonte: EXTRA, material: "Marca-página de HQ",
      pericias: ["furtividade", "vontade"],
      poder: "Antes só…", automacao: "calculo", controles: true,
      resumo: "Você recebe +1 na Defesa, em testes de perícias e no seu limite de PE por turno se estiver sem nenhum aliado em alcance curto.",
      efeitos: [
        { tipo: "defesa", valor: 1, seEstado: "semAliados", condicao: "sem aliados em alcance curto" },
        { tipo: "bonusPericia", todas: true, valor: 1, seEstado: "semAliados", condicao: "sem aliados em alcance curto" },
        { tipo: "limitePe", valor: 1, seEstado: "semAliados", condicao: "sem aliados em alcance curto" },
      ],
      nota: "Os três bônus entram na conta enquanto o cartão da origem marcar \"Sem aliados em alcance curto\" — a ficha não sabe onde os aliados estão. Desmarque quando um aliado chegar a alcance curto. O +1 é no limite de PE por turno, não no total de PE." },

    /* -----------------------------------------------------------------
       EXTRA · marca-página (v9.15) — Ginasta e Dublê. Sem livro, edição
       nem página: o material é "Marca-página". Gaudério Abutre (v9.15, do
       marca-página de Arthur Cervero) passou para o Arquivos Secretos 11,
       p. 63, com o mesmo texto: mesma chave, fichas antigas iguais.
       `descricao` é o texto de ambientação da origem, transcrito como
       veio (o "sofrem" de Ginasta é do original). `resumo` é o texto
       completo do poder.
       ----------------------------------------------------------------- */

    { chave: "gauderioAbutre", nome: "Gaudério Abutre", fonte: AS11, pagina: 63,
      descricao: "Você fez parte dos valorosos Gaudérios Abutres. Mesmo longe do motoclube, ainda segue o lema ‘A gente morre por quem a gente ama’.",
      pericias: ["luta", "pilotagem"],
      poder: "Fraternidade Gaudéria", automacao: "parcial", controles: true,
      resumo: "Uma vez por rodada, quando um aliado adjacente é alvo de um ataque ou efeito, você pode gastar 1 PE para trocar de lugar com este aliado e se tornar o alvo deste ataque ou efeito. Se fizer isso, em seu próximo turno você recebe +2 em testes de ataque contra o agressor.",
      nota: "O cartão da origem gasta o 1 PE, registra o uso da rodada e o agressor, e guarda o +2 até o fim do seu próximo turno (contado pelo combate da mesa; sem ele, encerrado por você). Adjacência, troca de lugar e o redirecionamento do ataque são confirmados por quem joga: a ficha não vê o mapa. O +2 entra só no ataque que você disser que é contra o agressor." },

    { chave: "ginasta", nome: "Ginasta", fonte: EXTRA, material: "Marca-página",
      descricao: "Desde muito jovem, você passou a maior parte de sua vida em ginásios (ou talvez em antigos templos monásticos) praticando as mais difíceis acrobacias. Sua preparação foi árdua e dolorosa, mas aprimorou seu corpo, sua técnica e sua disciplina. Recrutado pela Ordo Realitas, essas se tornaram suas principais ferramentas para enfrentar o Outro Lado. E com elas, você planeja fazer as criaturas paranormais sofrem muito mais do que você sofreu em seus treinos.",
      pericias: ["acrobacia", "reflexos"],
      poder: "Mobilidade Acrobática", automacao: "calculo",
      resumo: "Você recebe +2 na Defesa e seu deslocamento aumenta em +3m.",
      efeitos: [{ tipo: "defesa", valor: 2 }, { tipo: "deslocamento", valor: 3 }],
      nota: "O +2 na Defesa e o +3m de deslocamento entram na conta, com a origem identificada na composição." },

    { chave: "duble", nome: "Dublê", fonte: EXTRA, material: "Marca-página",
      descricao: "Você sempre combinou um gosto por alta velocidade, manobras ousadas e esportes radicais com uma total falta de noção do perigo. Sua busca incessante por adrenalina o fez seguir carreira de dublê, uma profissão que lhe permitiu enfrentar o risco das mais diversas formas. Agora a serviço da Ordem, você enfim enfrentará o Medo verdadeiro e poderá colocar sua coragem — e suas perícias — à prova como nunca.",
      pericias: ["pilotagem", "reflexos"],
      poder: "Destemido", automacao: "parcial",
      resumo: "Quando faz um teste de perícia para o qual uma falha terá como consequência direta dano ou uma condição negativa, você recebe +5 nesse teste.",
      acoesNoTeste: [{ id: "destemido", rotulo: "Destemido", todas: true, custo: 0, tipo: "bonus", valor: 5,
        condicao: "Destemido vale quando uma falha neste teste terá como consequência direta dano ou uma condição negativa — a situação narrada decide. Confirma que é o caso?" }],
      nota: "No resultado de qualquer teste de perícia, o botão Destemido mostra o mesmo teste com +5, depois de você confirmar que a falha causaria diretamente dano ou condição negativa. Sem custo, só naquele teste, uma vez por teste." },
  ];

  /* =================================================================
     PATENTES — OPRPG p.51-52, Tabela 3.1
     ================================================================= */

  var PATENTES = [
    { chave: "recruta",  nome: "Recruta",              pp: 0,   credito: "Baixo",     itens: { I: 2, II: 0, III: 0, IV: 0 } },
    { chave: "operador", nome: "Operador",             pp: 20,  credito: "Médio",     itens: { I: 3, II: 1, III: 0, IV: 0 } },
    { chave: "especial", nome: "Agente especial",      pp: 50,  credito: "Médio",     itens: { I: 3, II: 2, III: 1, IV: 0 } },
    { chave: "oficial",  nome: "Oficial de operações", pp: 100, credito: "Alto",      itens: { I: 3, II: 3, III: 2, IV: 1 } },
    { chave: "elite",    nome: "Agente de elite",      pp: 200, credito: "Ilimitado", itens: { I: 3, II: 3, III: 3, IV: 2 } },
  ];

  var CREDITOS = ["Baixo", "Médio", "Alto", "Ilimitado"];

  /* =================================================================
     EVOLUÇÃO POR PATENTES — regra opcional, SAH p. 108-112
     -----------------------------------------------------------------
     A progressão passa a ser a patente, não o NEX. É "uma variante da
     regra de Nível de Experiência e Nível de Exposição" (p. 108): o NEX
     continua existindo, mas só mede a exposição.

     Tabela 2.6 (p. 108): pontos de prestígio para cada patente, o limite
     de PD por turno e a recuperação (PV ao dormir, PD ao relaxar).
     "Para efeito dos pré-requisitos e efeitos de habilidades de origem e
     classe, considere que o nível de experiência do personagem é igual
     ao seu limite de PD" (p. 109): é o DEGRAU da progressão (1, 3, 6, 10
     e 15), o que faz Calejado dar +6 PV a um agente especial.

     Tabelas 2.7 a 2.9 (p. 110-112): PV e PD por classe, perícias,
     proficiências e o que cada patente concede.
     ================================================================= */

  var EVOLUCAO_PATENTES = {
    fonte: SAH,
    pagina: 108,
    patentes: [
      { indice: 0, chave: "recruta",  nome: "Recruta",              pp: 0,   limitePd: 1,  recuperacao: 1 },
      { indice: 1, chave: "operador", nome: "Operador",             pp: 20,  limitePd: 3,  recuperacao: 2 },
      { indice: 2, chave: "especial", nome: "Agente especial",      pp: 50,  limitePd: 6,  recuperacao: 3 },
      { indice: 3, chave: "oficial",  nome: "Oficial de operações", pp: 100, limitePd: 10, recuperacao: 4 },
      { indice: 4, chave: "elite",    nome: "Agente de elite",      pp: 200, limitePd: 15, recuperacao: 5 },
    ],
    /* Escolhido pelo Outro Lado (p. 112): o círculo que o ocultista pode
       lançar em cada patente. */
    circulos: [1, 1, 2, 3, 4],
    /* "Você não pode aumentar um atributo além de 4 desta forma." */
    maximoDeAtributo: 4,
    classes: {
      combatente: {
        pagina: 110, tabela: "Tabela 2.7",
        pv: { base: 20, porPatente: 10, atributo: "vig" },
        pd: { base: 8, porPatente: 4, atributo: "pre" },
        periciasEscolhaObrigatoria: [{ entre: ["luta", "pontaria"] }, { entre: ["fortitude", "reflexos"] }],
        periciasFixas: [],
        periciasLivres: { base: 1, atributo: "int" },
        proficiencias: ["Armas simples", "Armas táticas", "Proteções leves"],
        /* O que cada patente concede: vagas de escolha e as linhas da
           tabela (a escala de Ataque Especial é do cartão da habilidade). */
        patentes: [
          { escolhas: [], rotulos: ["Ataque Especial (1 PD, +5)"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Aumento de atributo", "Poder de combatente"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilha"], rotulos: ["Ataque Especial (2 PD, +10)", "Grau de treinamento", "Poder de combatente", "Trilha (1ª habilidade)"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Ataque Especial (3 PD, +15)", "Aumento de atributo", "Poder de combatente", "Trilha (2ª habilidade)"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilhaElite"], rotulos: ["Ataque Especial (4 PD, +20)", "Grau de treinamento", "Poder de combatente", "Trilha (3ª ou 4ª habilidade)"] },
        ],
      },
      especialista: {
        pagina: 111, tabela: "Tabela 2.8",
        pv: { base: 16, porPatente: 8, atributo: "vig" },
        pd: { base: 12, porPatente: 6, atributo: "pre" },
        periciasEscolhaObrigatoria: [],
        periciasFixas: [],
        periciasLivres: { base: 7, atributo: "int" },
        proficiencias: ["Armas simples", "Proteções leves"],
        patentes: [
          { escolhas: ["perito"], rotulos: ["Eclético", "Perito (1 PD, +1d6)"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Aumento de atributo", "Poder de especialista"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilha"], rotulos: ["Perito (2 PD, +1d8)", "Grau de treinamento", "Poder de especialista", "Trilha (1ª habilidade)"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Perito (3 PD, +1d10)", "Aumento de atributo", "Poder de especialista", "Trilha (2ª habilidade)"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilhaElite"], rotulos: ["Perito (4 PD, +1d12)", "Grau de treinamento", "Poder de especialista", "Trilha (3ª ou 4ª habilidade)"] },
        ],
      },
      ocultista: {
        pagina: 112, tabela: "Tabela 2.9",
        pv: { base: 12, porPatente: 6, atributo: "vig" },
        pd: { base: 16, porPatente: 8, atributo: "pre" },
        /* "Escolha Ocultismo ou Vontade" — no livro básico são as duas. */
        periciasEscolhaObrigatoria: [{ entre: ["ocultismo", "vontade"] }],
        periciasFixas: [],
        periciasLivres: { base: 3, atributo: "int" },
        proficiencias: ["Armas simples"],
        patentes: [
          { escolhas: [], rotulos: ["Escolhido pelo Outro Lado (1º círculo)", "3 rituais de 1º círculo"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Aumento de atributo", "Poder de ocultista", "2 rituais"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilha"], rotulos: ["Escolhido pelo Outro Lado (2º círculo)", "Grau de treinamento", "Poder de ocultista", "Trilha (1ª habilidade)", "2 rituais"] },
          { escolhas: ["atributo", "poderClasse"], rotulos: ["Escolhido pelo Outro Lado (3º círculo)", "Aumento de atributo", "Poder de ocultista", "Trilha (2ª habilidade)", "2 rituais"] },
          { escolhas: ["grauTreinamento", "poderClasse", "trilhaElite"], rotulos: ["Escolhido pelo Outro Lado (4º círculo)", "Grau de treinamento", "Poder de ocultista", "Trilha (3ª ou 4ª habilidade)", "2 rituais"] },
        ],
      },
    },
    /* As escalas das habilidades automáticas, pela patente (índice). */
    estagios: {
      ataqueEspecial: [{ patente: 0, texto: "1 PD: +5" }, { patente: 2, texto: "2 PD: +10" }, { patente: 3, texto: "3 PD: +15" }, { patente: 4, texto: "4 PD: +20" }],
      perito: [{ patente: 0, texto: "1 PD: +1d6" }, { patente: 2, texto: "2 PD: +1d8" }, { patente: 3, texto: "3 PD: +1d10" }, { patente: 4, texto: "4 PD: +1d12" }],
      ecletico: [{ patente: 0, texto: "2 PD" }],
      escolhidoPeloOutroLado: [{ patente: 0, texto: "1º círculo" }, { patente: 2, texto: "2º círculo" }, { patente: 3, texto: "3º círculo" }, { patente: 4, texto: "4º círculo" }],
    },
    /* As automáticas da classe que existem nesta regra (Engenhosidade e
       Versatilidade não estão nas tabelas 2.7 a 2.9). */
    automaticas: ["ataqueEspecial", "ecletico", "perito", "escolhidoPeloOutroLado"],
  };

  function patenteDaEvolucao(indice) {
    var l = EVOLUCAO_PATENTES.patentes;
    return l[Math.max(0, Math.min(l.length - 1, Math.round(Number(indice) || 0)))];
  }
  /* A patente que os PP alcançam (o índice). */
  function indiceDePatentePorPp(pp) {
    var n = Math.max(0, Number(pp) || 0), i = 0;
    EVOLUCAO_PATENTES.patentes.forEach(function (p) { if (n >= p.pp) i = p.indice; });
    return i;
  }
  /* O degrau de progressão de cada patente: o limite de PD. */
  function degrauDaPatente(indice) { return patenteDaEvolucao(indice).limitePd; }
  /* A patente mais alta cujo degrau é <= d. */
  function indiceDoDegrauDePatente(d) {
    var i = 0;
    EVOLUCAO_PATENTES.patentes.forEach(function (p) { if (d >= p.limitePd) i = p.indice; });
    return i;
  }
  /* As perícias de classe na criação: com a regra, as do SAH (p. 110-112). */
  function periciasDaClasse(chaveClasse, porPatente) {
    /* v9.8: também a classe Homebrew registrada (mesmo índice de classe()). */
    var cl = POR_CHAVE.classes[chaveClasse] || CLASSES.filter(function (c) { return c.chave === chaveClasse; })[0];
    if (!cl) return { periciasEscolhaObrigatoria: [], periciasFixas: [], periciasLivres: { base: 0, atributo: "int" }, proficiencias: [] };
    var ep = porPatente ? EVOLUCAO_PATENTES.classes[chaveClasse] : null;
    var base = ep || cl;
    return { periciasEscolhaObrigatoria: base.periciasEscolhaObrigatoria || [], periciasFixas: base.periciasFixas || [],
      periciasLivres: base.periciasLivres || { base: 0, atributo: "int" }, proficiencias: base.proficiencias || cl.proficiencias || [] };
  }

  /* Categorias de item — OPRPG p.53. "Você pode escolher quantos itens
     quiser de categoria 0". Guardadas como número (0 a 4), mostradas em
     romano. */
  var CATEGORIAS_ITEM = [
    { valor: 0, rotulo: "0" },
    { valor: 1, rotulo: "I" },
    { valor: 2, rotulo: "II" },
    { valor: 3, rotulo: "III" },
    { valor: 4, rotulo: "IV" },
  ];

  /* =================================================================
     RITUAIS — OPRPG p.117-121
     ================================================================= */

  var ELEMENTOS = [
    { chave: "conhecimento", nome: "Conhecimento", resumo: "A entidade da consciência. Afeta a mente, revela e esconde." },
    { chave: "energia",      nome: "Energia",      resumo: "A entidade do caos. Luz, eletricidade, fogo, frio e probabilidades." },
    { chave: "morte",        nome: "Morte",        resumo: "A entidade da espiral do tempo. Energia vital e distorção do tempo." },
    { chave: "sangue",       nome: "Sangue",       resumo: "A entidade do sentimento. Fortalece o corpo e manipula emoções." },
    { chave: "medo",         nome: "Medo",         resumo: "O elemento mais misterioso. Afeta a relação do Outro Lado com a Realidade." },
  ];

  /* Afinidade — OPRPG p.110 e p.114: "Escolha um elemento entre
     Conhecimento, Energia, Morte ou Sangue." Medo não é opção. */
  var ELEMENTOS_AFINIDADE = ["conhecimento", "energia", "morte", "sangue"];

  /* "Cada elemento é efetivo contra outro e menos efetivo contra si."
     OPRPG p.118. O Medo é neutro nos dois sentidos. */
  var OPRESSAO = {
    sangue: "conhecimento",
    conhecimento: "energia",
    energia: "morte",
    morte: "sangue",
  };

  /* Custo por círculo — OPRPG p.119, Tabela 5.2. */
  var CUSTO_RITUAL = { 1: 1, 2: 3, 3: 6, 4: 10 };

  var EXECUCOES = ["Ação livre", "Ação de movimento", "Ação padrão", "Ação completa", "Maior que ação completa"];

  /* Alcances com a distância que o livro dá — OPRPG p.120. */
  var ALCANCES = [
    { chave: "pessoal",   nome: "Pessoal",   metros: 0 },
    { chave: "toque",     nome: "Toque",     metros: 0 },
    { chave: "curto",     nome: "Curto",     metros: 9 },
    { chave: "medio",     nome: "Médio",     metros: 18 },
    { chave: "longo",     nome: "Longo",     metros: 36 },
    { chave: "extremo",   nome: "Extremo",   metros: 90 },
    { chave: "ilimitado", nome: "Ilimitado", metros: null },
  ];

  /* =================================================================
     CONSTANTES DE REGRA
     ================================================================= */

  var REGRAS = {
    /* OPRPG p.36 */
    defesaBase: 10,
    defesaAtributo: "agi",
    deslocamentoPadrao: 9,

    /* OPRPG p.53 */
    espacosPorForca: 5,
    espacosForcaZero: 2,
    penalidadeSobrecarga: { defesa: -5, pericias: -5, deslocamento: -3 },

    /* OPRPG p.23 */
    nexMinimo: 5,
    nexMaximo: 99,
    passoNex: 5,

    /* OPRPG p.119 */
    limiteRituaisPorIntelecto: true,
  };

  /* =================================================================
     ÍNDICES
     ================================================================= */

  function indexar(lista, chave) {
    var mapa = {};
    lista.forEach(function (item) { mapa[item[chave || "chave"]] = item; });
    return mapa;
  }

  var POR_CHAVE = {
    atributos: indexar(ATRIBUTOS),
    pericias: indexar(PERICIAS),
    classes: indexar(CLASSES),
    trilhas: indexar(TRILHAS),
    origens: indexar(ORIGENS),
    graus: indexar(GRAUS),
    patentes: indexar(PATENTES),
    elementos: indexar(ELEMENTOS),
  };

  function pericia(chave) { return POR_CHAVE.pericias[chave] || null; }
  function classe(chave) { return POR_CHAVE.classes[chave] || null; }
  function origem(chave) { return POR_CHAVE.origens[chave] || null; }
  function trilha(chave) { return POR_CHAVE.trilhas[chave] || null; }
  function grau(chave) { return POR_CHAVE.graus[chave] || POR_CHAVE.graus.destreinado; }
  /* Transmissão (AS5 p. 46): a conexão dos Sinos de Tenebris une
     Conhecimento e Energia numa manifestação única — "as criaturas de
     Transmissão, em termos de jogo, pertencem a esses dois elementos ao
     mesmo tempo". Não é um quinto elemento de afinidade: é uma
     MANIFESTAÇÃO, que guarda os dois elementos de verdade. Os poderes
     paranormais de Transmissão (p. 62) usam o nome para se agrupar; o
     livro não dá a eles afinidade, dano ou opressão próprios.
     Intenção (v2.48.1) é a outra união impossível: Sangue e
     Conhecimento, a manifestação da Coroa de Espinhos. Os poderes
     paranormais de Intenção (AS2 p. 94-95) se agrupam por ela; a regra
     de concessão deles continua a do AS2 (contato com a Coroa, mesa). */
  var MANIFESTACOES = [
    { chave: "transmissao", nome: "Transmissão", elementos: ["conhecimento", "energia"], fonte: AS5, pagina: 46,
      resumo: "A união de Conhecimento e Energia nascida dos Sinos de Tenebris. Criaturas de Transmissão pertencem aos dois elementos ao mesmo tempo." },
    { chave: "intencao", nome: "Intenção", elementos: ["sangue", "conhecimento"], fonte: AS2, pagina: 94,
      resumo: "A união de Sangue e Conhecimento, ligada à Coroa de Espinhos. Os poderes de Intenção só valem depois do gatilho de cada um." },
  ];
  var POR_MANIFESTACAO = {};
  MANIFESTACOES.forEach(function (m) { POR_MANIFESTACAO[m.chave] = m; });

  function elemento(chave) {
    var oficial = POR_CHAVE.elementos[chave] || POR_MANIFESTACAO[chave];
    if (oficial) return oficial;
    /* v9.8: um elemento Homebrew de Ordem (sem regra oficial nenhuma). */
    var EL = global.RAMAOrdemElementos;
    var hb = EL && EL.ehHomebrew(chave) ? EL.def(chave) : null;
    return hb ? { chave: hb.chave, nome: hb.nome, resumo: hb.descricao, homebrew: true, cor: hb.cor } : null;
  }
  function manifestacao(chave) { return POR_MANIFESTACAO[chave] || null; }

  /* "agente", "mundano" ou "sobrevivente". Sem classe, "". */
  function perfilDaClasse(chave) {
    var c = classe(chave);
    return c ? (c.perfil || "agente") : "";
  }

  function ehAgente(chave) { return perfilDaClasse(chave) === "agente"; }

  function classesDeAgente() {
    return CLASSES.filter(function (c) { return (c.perfil || "agente") === "agente"; });
  }

  function trilhaSobrevivente(chave) {
    return TRILHAS_SOBREVIVENTE.filter(function (t) { return t.chave === chave; })[0] || null;
  }

  /* Os efeitos permanentes de uma origem, na forma de lista (as do livro
     básico usam `efeito`, uma só). */
  function efeitosDaOrigem(org) {
    if (!org) return [];
    if (Array.isArray(org.efeitos)) return org.efeitos;
    return org.efeito ? [org.efeito] : [];
  }

  /* As opções que o poder da origem pede, até o marco alcançado. */
  function escolhasDaOrigem(org, nexEquivalente) {
    if (!org) return [];
    var lista = Array.isArray(org.escolhas) ? org.escolhas : (org.escolha ? [org.escolha] : []);
    return lista.filter(function (op) { return !op.nexMinimo || (nexEquivalente || 0) >= op.nexMinimo; });
  }

  function efeitosDaEscolhaDaOrigem(org) {
    if (!org) return [];
    if (Array.isArray(org.efeitosEscolha)) return org.efeitosEscolha;
    return org.efeitoEscolha ? [org.efeitoEscolha] : [];
  }

  /* "Profissão (cozinheiro)": o nome da perícia com a especialidade que
     a origem dá. */
  function nomeComEspecialidade(org, chavePericia) {
    var pe = pericia(chavePericia);
    var esp = org && org.especialidades ? org.especialidades[chavePericia] : "";
    return (pe ? pe.nome : chavePericia) + (esp ? " (" + esp + ")" : "");
  }

  /* Uma trilha serve a uma classe quando é dela — ou quando é uma trilha
     geral (AS3 p. 119) e a regra opcional Trilha Geral está ligada na
     ficha, para uma classe de agente. */
  function trilhaServe(tr, chaveClasse, ordem) {
    if (!tr || !chaveClasse) return false;
    var hb = POR_CHAVE.classes[chaveClasse];
    /* Trilha Homebrew exclusiva de uma classe Homebrew: só ela (em
       qualquer versão — o vínculo é o id do registro da classe). */
    if (tr.classeHomebrew) return !!(hb && hb.homebrew && hb.homebrewId === tr.classeHomebrew);
    if (tr.classe === chaveClasse) return true;
    /* v9.8: classe Homebrew com "usa as trilhas de…" (a mesa escolheu) e,
       também, as trilhas Homebrew que ela escolheu pelo nome. */
    if (hb && hb.homebrew) return (!!hb.trilhasDe && tr.classe === hb.trilhasDe) || !!(tr.homebrew && tr.homebrewId && (hb.trilhasHomebrew || []).indexOf(tr.homebrewId) >= 0);
    if (!tr.geral || !ehAgente(chaveClasse)) return false;
    var OP = global.RAMAOrdemOpcionais;
    return !!(OP && ordem && OP.ligada(ordem, "trilhaGeral"));
  }

  /* O nome da trilha para a classe (Especialista Performático…). */
  function nomeDaTrilha(tr, chaveClasse) {
    if (!tr) return "";
    return (tr.nomes && tr.nomes[chaveClasse]) || tr.nome;
  }

  /* `ordem` (opcional): com ela, as trilhas gerais entram quando a regra
     Trilha Geral está ligada. */
  function trilhasDaClasse(chaveClasse, ordem) {
    return TRILHAS.concat(trilhasHomebrew()).filter(function (t) { return (t.classe === chaveClasse && !t.classeHomebrew) || trilhaServe(t, chaveClasse, ordem); });
  }

  function progressaoDaClasse(chaveClasse) {
    return PROGRESSAO[chaveClasse] || [];
  }

  /* =================================================================
     CLASSES HOMEBREW (v9.8, js/ordem/homebrew-ordem.js)
     -----------------------------------------------------------------
     Registradas a partir da CÓPIA que a ficha guarda (ordem.homebrew),
     com chave versionada (hbc-…): entram em classe(), na tabela de NEX
     (que também serve ao nível) e na de Patentes — só nas que a mesa
     definiu. Faltou uma: a classe não tem vagas naquele trilho (nunca
     a tabela de uma classe oficial). As oficiais não mudam.
     ================================================================= */
  var CLASSES_HOMEBREW = {};
  function registrarClasseHomebrew(d) {
    if (!d || !/^hbc-[a-z0-9-]{3,60}$/.test(String(d.chave || ""))) return null;
    var def = JSON.parse(JSON.stringify(d));
    def.homebrew = true; def.perfil = "agente";
    CLASSES_HOMEBREW[def.chave] = def;
    POR_CHAVE.classes[def.chave] = def;
    if (Array.isArray(def.progressao) && def.progressao.length) PROGRESSAO[def.chave] = def.progressao; else delete PROGRESSAO[def.chave];
    if (def.patentes && Array.isArray(def.patentes.patentes)) EVOLUCAO_PATENTES.classes[def.chave] = def.patentes; else delete EVOLUCAO_PATENTES.classes[def.chave];
    /* v9.23: Mundano e Sobrevivente também viram agente desta classe. */
    Object.keys(TRANSICOES).forEach(function (de) { TRANSICOES[de].classes[def.chave] = ganhosDeTransicao(def, de); });
    var P = global.RAMAOrdemPoderes;
    if (P && P.registrarTreinamentos) P.registrarTreinamentos(def.chave);
    /* As habilidades características: as entradas dos cartões e das
       vagas de escolha (js/ordem/habilidades-classe.js). */
    if (global.RAMAOrdemHabilidadesClasse) global.RAMAOrdemHabilidadesClasse.registrarDaClasse(def);
    return def;
  }

  /* Os ganhos da transição para uma Classe Homebrew (v9.23), pela mesma
     conta que as três do livro seguem — conferida contra a tabela, nos
     testes:
       Mundano (OPRPG p. 172): o que falta ao Mundano para chegar ao
         agente novato. PV, PE e SAN iniciais da classe menos os do
         Mundano; as perícias obrigatórias e fixas da classe, e as livres
         menos a 1 que o Mundano já tem; as proficiências que o Mundano
         não tem; as habilidades de NEX 5%.
       Sobrevivente (SAH p. 32): os mesmos, com 4 PV, 1 PE e 4 SAN a
         menos (a diferença que as três classes do livro têm entre as
         duas tabelas), nunca abaixo de 0.
     O atributo de cada recurso continua o da fase anterior: a transição
     soma números fixos, como no livro. */
  var REDUCAO_SOBREVIVENTE = (function () {
    var m = TRANSICOES.mundano.classes.especialista, s = TRANSICOES.sobrevivente.classes.especialista;
    return { pv: m.pv - s.pv, pe: m.pe - s.pe, san: m.san - s.san };
  })();
  function ganhosDeTransicao(def, de) {
    var mundano = CLASSES.filter(function (c) { return c.chave === "mundano"; })[0] || {};
    function dif(q) {
      var r = def[q + "Inicial"], b = mundano[q + "Inicial"];
      var g = Math.max(0, (r ? Number(r.base) || 0 : 0) - (b ? Number(b.base) || 0 : 0));
      return de === "sobrevivente" ? Math.max(0, g - REDUCAO_SOBREVIVENTE[q]) : g;
    }
    var livres = def.periciasLivres ? Number(def.periciasLivres.base) || 0 : 0;
    var jaTem = (mundano.proficiencias || []).map(function (p) { return String(p).toLowerCase(); });
    return {
      pv: dif("pv"), pe: dif("pe"), san: dif("san"),
      pericias: {
        pares: (def.periciasEscolhaObrigatoria || []).map(function (e) { return (e.entre || []).slice(); }).filter(function (p) { return p.length >= 2; }),
        fixas: (def.periciasFixas || []).slice(),
        livres: Math.max(0, livres - ((mundano.periciasLivres && mundano.periciasLivres.base) || 0)),
      },
      proficiencias: (def.proficiencias || []).filter(function (p) { return jaTem.indexOf(String(p).toLowerCase()) < 0; }),
      /* As só de texto (classes antigas) e as características que chegam
         no 1º marco. */
      habilidades: (def.habilidadesIniciais || []).concat((def.habilidadesCaracteristicas || []).filter(function (h) {
        return h.estagios && h.estagios[0] && h.estagios[0].nex <= 5;
      }).map(function (h) { return h.nome; })),
      homebrew: true,
    };
  }
  function classesHomebrew() { return Object.keys(CLASSES_HOMEBREW).map(function (k) { return CLASSES_HOMEBREW[k]; }); }

  /* ORIGENS e TRILHAS Homebrew (v9.9): cópias da ficha ou da biblioteca,
     com chave versionada (hbo-… / hbt-…). Entram em origem() / trilha(),
     em origensDisponiveis() e em trilhasDaClasse(); os poderes de uma
     trilha vão para RAMAOrdemPoderes (habilidadesDaTrilha). As listas
     oficiais (ORIGENS, TRILHAS) não mudam. */
  var ORIGENS_HOMEBREW = {}, TRILHAS_HOMEBREW = {};
  function registrarOrigemHomebrew(d) {
    if (!d || !/^hbo-[a-z0-9-]{3,60}$/.test(String(d.chave || ""))) return null;
    var def = JSON.parse(JSON.stringify(d));
    def.homebrew = true; def.fonte = "HOMEBREW"; def.pagina = 0;
    if (!Array.isArray(def.pericias)) def.pericias = [];
    ORIGENS_HOMEBREW[def.chave] = def;
    POR_CHAVE.origens[def.chave] = def;
    return def;
  }
  function registrarTrilhaHomebrew(d) {
    if (!d || !/^hbt-[a-z0-9-]{3,60}$/.test(String(d.chave || ""))) return null;
    var def = JSON.parse(JSON.stringify(d));
    def.homebrew = true; def.fonte = "HOMEBREW"; def.pagina = 0;
    if (!Array.isArray(def.poderes)) def.poderes = [];
    TRILHAS_HOMEBREW[def.chave] = def;
    POR_CHAVE.trilhas[def.chave] = def;
    var P = global.RAMAOrdemPoderes;
    if (P && P.registrarHabilidadesDeTrilha) P.registrarHabilidadesDeTrilha(def);
    return def;
  }
  function origensHomebrew() { return Object.keys(ORIGENS_HOMEBREW).map(function (k) { return ORIGENS_HOMEBREW[k]; }); }
  function trilhasHomebrew() { return Object.keys(TRILHAS_HOMEBREW).map(function (k) { return TRILHAS_HOMEBREW[k]; }); }
  /* As do livro e as Homebrew registradas (listas de escolha). */
  function origensDisponiveis() { return ORIGENS.concat(origensHomebrew()); }
  /* A classe cujos poderes de classe valem para esta (Homebrew: a que a
     mesa escolheu, ou nenhuma). */
  function classeDosPoderes(chave) {
    var c = POR_CHAVE.classes[chave];
    if (c && c.homebrew) return c.poderesDe || "";
    return chave;
  }

  /* A referência de livro e página, como texto, para aparecer ao lado
     de cada entrada do catálogo. */
  function referencia(entrada) {
    if (!entrada) return "";
    if (entrada.homebrew || entrada.fonte === "HOMEBREW") return "Homebrew";
    /* Extra (v5.1): sem livro e sem página — o material, quando houver. */
    var tambem = Array.isArray(entrada.republicacoes) && entrada.republicacoes.length
      ? "; também em " + entrada.republicacoes.map(function (r) { return nomeDoLivro(r.fonte) + (r.pagina ? ", p. " + r.pagina : ""); }).join("; ") : "";
    if (ehAvulsa(entrada.fonte)) return nomeDoLivro(entrada.fonte) + (entrada.material ? " · " + entrada.material : "") + tambem;
    if (!entrada.pagina) return tambem ? tambem.slice(2) : "";
    return nomeDoLivro(entrada.fonte) + ", p. " + entrada.pagina + tambem;
  }

  global.RAMAOrdemCatalogo = {
    LIVRO_HOMEBREW: LIVRO_HOMEBREW, ehHomebrew: ehHomebrew, noLivro: noLivro, livrosDoFiltro: livrosDoFiltro, livroDoFiltro: livroDoFiltro,
    registrarClasseHomebrew: registrarClasseHomebrew, classesHomebrew: classesHomebrew, classeDosPoderes: classeDosPoderes, ganhosDeTransicao: ganhosDeTransicao,
    registrarOrigemHomebrew: registrarOrigemHomebrew, registrarTrilhaHomebrew: registrarTrilhaHomebrew,
    origensHomebrew: origensHomebrew, trilhasHomebrew: trilhasHomebrew, origensDisponiveis: origensDisponiveis,
    FONTES: { OPRPG: OPRPG, SAH: SAH, AS1: AS1, AS2: AS2, AS3: AS3, AS4: AS4, AS5: AS5, AS6: AS6, AS7: AS7, AS9: AS9, AS11: AS11, EXTRA: EXTRA },
    LIVROS: LIVROS,
    fonteDe: fonteDe, fontesDe: fontesDe, fonteLiberada: fonteLiberada, motivoDaFonte: motivoDaFonte,
    ehAvulsa: ehAvulsa,
    mapaDosLivros: mapaDosLivros,
    livro: livro,
    nomeDoLivro: nomeDoLivro,
    curtoDoLivro: curtoDoLivro,

    ATRIBUTOS: ATRIBUTOS,
    GERACAO_ATRIBUTOS: GERACAO_ATRIBUTOS,
    PERICIAS: PERICIAS,
    GRAUS: GRAUS,
    CLASSES: CLASSES,
    GERACAO_ATRIBUTOS_COMUM: GERACAO_ATRIBUTOS_COMUM,
    ESTAGIOS_SOBREVIVENTE: ESTAGIOS_SOBREVIVENTE,
    ESTAGIO_MAXIMO: ESTAGIO_MAXIMO,
    TRILHAS_SOBREVIVENTE: TRILHAS_SOBREVIVENTE,
    TRANSICOES: TRANSICOES,
    PROGRESSAO: PROGRESSAO,
    TRILHAS: TRILHAS,
    ORIGENS: ORIGENS,
    PATENTES: PATENTES,
    EVOLUCAO_PATENTES: EVOLUCAO_PATENTES, patenteDaEvolucao: patenteDaEvolucao, indiceDePatentePorPp: indiceDePatentePorPp,
    degrauDaPatente: degrauDaPatente, indiceDoDegrauDePatente: indiceDoDegrauDePatente, periciasDaClasse: periciasDaClasse,
    CREDITOS: CREDITOS,
    CATEGORIAS_ITEM: CATEGORIAS_ITEM,
    ELEMENTOS: ELEMENTOS,
    ELEMENTOS_AFINIDADE: ELEMENTOS_AFINIDADE,
    MANIFESTACOES: MANIFESTACOES,
    OPRESSAO: OPRESSAO,
    CUSTO_RITUAL: CUSTO_RITUAL,
    EXECUCOES: EXECUCOES,
    ALCANCES: ALCANCES,
    REGRAS: REGRAS,

    pericia: pericia,
    classe: classe,
    origem: origem,
    trilha: trilha,
    grau: grau,
    elemento: elemento,
    manifestacao: manifestacao,
    trilhasDaClasse: trilhasDaClasse,
    trilhaServe: trilhaServe,
    nomeDaTrilha: nomeDaTrilha,
    progressaoDaClasse: progressaoDaClasse,
    perfilDaClasse: perfilDaClasse,
    efeitosDaOrigem: efeitosDaOrigem,
    escolhasDaOrigem: escolhasDaOrigem,
    efeitosDaEscolhaDaOrigem: efeitosDaEscolhaDaOrigem,
    nomeComEspecialidade: nomeComEspecialidade,
    ehAgente: ehAgente,
    classesDeAgente: classesDeAgente,
    trilhaSobrevivente: trilhaSobrevivente,
    referencia: referencia,
  };
})(typeof window !== "undefined" ? window : globalThis);
