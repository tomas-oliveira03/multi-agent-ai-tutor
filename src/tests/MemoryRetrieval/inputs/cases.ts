import { MemoryItemKind, MemoryItemState } from "@/helpers/types";

import type {
    MemoryRetrievalCase,
    ScenarioTag,
    SeededMemoryItemInput,
} from "../shared";

interface TopicProfile {
    slug: string;
    themeKey: string;
    subject: string;
    misconceptionQuery: string;
    misconception: string;
    difficultyQuery: string;
    difficulty: string;
    goalQuery: string;
    goal: string;
    callbackQuery: string;
    callback: string;
    revisitQuery: string;
    interest: string;
    strength: string;
}

interface MemoryTemplate {
    suffix: string;
    kind: MemoryItemKind;
    content: string;
    themeKey: string;
    vectorScore: number;
    state?: MemoryItemState;
    confidence?: number;
    salience?: number;
    reinforcementCount?: number;
    retrievalCount?: number;
    firstSeenDaysAgo?: number;
    lastSeenDaysAgo?: number;
    lastRetrievedDaysAgo?: number | null;
    lastReviewedDaysAgo?: number | null;
    archivedDaysAgo?: number | null;
    forgetReason?: string | null;
}

const SHORT_PREF = "Prefere respostas muito curtas e em passos simples.";
const EXAMPLE_PREF = "Aprende melhor quando ve um exemplo antes da explicacao.";
const TABLE_PREF = "Prefere quadros comparativos em vez de texto corrido.";
const OPEN_GOAL = "Quer estruturar respostas abertas com introducao, desenvolvimento e conclusao.";
const LONG_GOAL = "Quer treinar respostas mais longas e completas.";
const COMPARISON_STRENGTH = "Consegue comparar conceitos melhor quando usa tabelas curtas.";
const TIMELINE_STRENGTH = "Recorda melhor datas quando trabalha com linhas do tempo simples.";

const TOPICS: TopicProfile[] = [
    {
        slug: "republica",
        themeKey: "implantacao_republica",
        subject: "a Primeira Republica",
        misconceptionQuery: "Porque e que a Primeira Republica nao trouxe o rei de volta?",
        misconception: "Confunde a implantacao da Republica com o regresso da monarquia.",
        difficultyQuery: "Ainda me perco nas datas da implantacao da Republica.",
        difficulty: "Perde-se na cronologia da implantacao da Republica e da queda da monarquia.",
        goalQuery: "Ajuda-me a escrever melhor sobre a Primeira Republica.",
        goal: "Quer construir respostas mais completas sobre a Primeira Republica.",
        callbackQuery: "Na proxima aula relembra-me a implantacao da Republica.",
        callback: "Retomar a implantacao da Republica na proxima sessao com uma linha do tempo.",
        revisitQuery: "Podes voltar ao tema da Primeira Republica?",
        interest: "Mostra interesse recorrente por mudancas de regime e crises politicas.",
        strength: "Recorda melhor nomes de lideres republicanos quando os liga a um acontecimento.",
    },
    {
        slug: "estado-novo",
        themeKey: "estado_novo",
        subject: "o Estado Novo",
        misconceptionQuery: "A Ditadura Militar e o Estado Novo sao exatamente a mesma coisa?",
        misconception: "Mistura a Ditadura Militar com o Estado Novo como se fossem exatamente o mesmo regime.",
        difficultyQuery: "Continuo sem conseguir distinguir bem a Ditadura Militar do Estado Novo.",
        difficulty: "Tem dificuldade em comparar a Ditadura Militar e o Estado Novo com criterios claros.",
        goalQuery: "Ajuda-me a escrever uma resposta longa sobre o Estado Novo.",
        goal: "Quer treinar respostas longas sobre o Estado Novo com estrutura clara.",
        callbackQuery: "Na proxima aula lembra-me de voltar ao Estado Novo.",
        callback: "Retomar o Estado Novo na proxima sessao com um quadro comparativo.",
        revisitQuery: "Podes voltar ao tema do Estado Novo?",
        interest: "Mostra interesse por regimes politicos e propaganda no seculo XX.",
        strength: "Consegue resumir melhor mudancas politicas quando as organiza em etapas.",
    },
    {
        slug: "uniao-iberica",
        themeKey: "uniao_iberica",
        subject: "a Uniao Iberica",
        misconceptionQuery: "Porque e que a Uniao Iberica terminou?",
        misconception: "Confunde o fim da Uniao Iberica com a Revolucao Liberal em vez da Restauracao de 1640.",
        difficultyQuery: "Ainda me confundo com as causas do fim da Uniao Iberica.",
        difficulty: "Tem dificuldade em ligar causas politicas e militares ao fim da Uniao Iberica.",
        goalQuery: "Ajuda-me a melhorar respostas abertas sobre a Uniao Iberica.",
        goal: "Quer construir respostas abertas mais completas sobre a Uniao Iberica.",
        callbackQuery: "Na proxima aula lembra-me de rever a Restauracao de 1640.",
        callback: "Retomar a Restauracao de 1640 na proxima sessao com um esquema curto.",
        revisitQuery: "Podes voltar ao tema da Uniao Iberica?",
        interest: "Mostra interesse por crises dinasticas e diplomacia da monarquia portuguesa.",
        strength: "Recorda melhor acordos politicos quando os compara com outras crises de sucessao.",
    },
    {
        slug: "reconquista",
        themeKey: "reconquista_crista",
        subject: "a Reconquista",
        misconceptionQuery: "A Reconquista e o mesmo que as Cruzadas?",
        misconception: "Mistura a Reconquista na Peninsula Iberica com as Cruzadas no Oriente.",
        difficultyQuery: "Ainda nao consigo explicar bem a diferenca entre Reconquista e Cruzadas.",
        difficulty: "Tem dificuldade em distinguir a Reconquista de outros conflitos religiosos medievais.",
        goalQuery: "Ajuda-me a responder melhor sobre a Reconquista.",
        goal: "Quer responder melhor a perguntas abertas sobre a Reconquista.",
        callbackQuery: "Na proxima aula relembra-me a Reconquista com um mapa.",
        callback: "Retomar a Reconquista na proxima sessao com um mapa dos reinos cristaos.",
        revisitQuery: "Podes voltar ao tema da Reconquista?",
        interest: "Gosta especialmente de castelos, fronteiras e batalhas medievais.",
        strength: "Segue melhor mudancas territoriais quando ve mapas simples.",
    },
    {
        slug: "revolucao-liberal",
        themeKey: "revolucao_liberal_1820",
        subject: "a Revolucao Liberal de 1820",
        misconceptionQuery: "A Revolucao Liberal foi o momento em que acabou a Inquisicao?",
        misconception: "Confunde a extincao da Inquisicao com a Revolucao Liberal de 1820.",
        difficultyQuery: "Ainda me custa explicar o que mudou com a Revolucao Liberal de 1820.",
        difficulty: "Tem dificuldade em organizar as mudancas politicas trazidas pela Revolucao Liberal de 1820.",
        goalQuery: "Ajuda-me a escrever melhor sobre a Revolucao Liberal de 1820.",
        goal: "Quer escrever respostas mais completas sobre a Revolucao Liberal de 1820.",
        callbackQuery: "Na proxima aula lembra-me de voltar a 1820 com uma linha do tempo.",
        callback: "Retomar a Revolucao Liberal de 1820 na proxima sessao com uma linha do tempo.",
        revisitQuery: "Podes voltar ao tema da Revolucao Liberal de 1820?",
        interest: "Mostra interesse por mudancas constitucionais e conflitos politicos do seculo XIX.",
        strength: "Consegue seguir melhor cronologias do seculo XIX quando as organiza em etapas.",
    },
    {
        slug: "primeira-guerra",
        themeKey: "primeira_guerra_mundial",
        subject: "a Primeira Guerra Mundial",
        misconceptionQuery: "A morte do arquiduque foi a unica causa da Primeira Guerra Mundial?",
        misconception: "Trata o atentado de Sarajevo como se fosse a unica causa da Primeira Guerra Mundial.",
        difficultyQuery: "Ainda nao percebo bem as causas da Primeira Guerra Mundial.",
        difficulty: "Tem dificuldade em organizar causas de longo e curto prazo da Primeira Guerra Mundial.",
        goalQuery: "Ajuda-me a responder melhor sobre a Primeira Guerra Mundial.",
        goal: "Quer construir respostas mais completas sobre a Primeira Guerra Mundial.",
        callbackQuery: "Na proxima aula lembra-me de rever as causas da Primeira Guerra Mundial.",
        callback: "Retomar as causas da Primeira Guerra Mundial na proxima sessao com um esquema causal.",
        revisitQuery: "Podes voltar ao tema da Primeira Guerra Mundial?",
        interest: "Mostra curiosidade por aliancas, diplomacia e causas de guerra.",
        strength: "Recorda melhor conflitos quando os liga a uma cadeia simples de acontecimentos.",
    },
    {
        slug: "causas-consequencias",
        themeKey: "causas_consequencias",
        subject: "causas e consequencias em Historia",
        misconceptionQuery: "Se eu digo o resultado primeiro isso ja e a causa, certo?",
        misconception: "Troca consequencias por causas quando explica processos historicos.",
        difficultyQuery: "Continuo a trocar causas e consequencias nas respostas.",
        difficulty: "Tem dificuldade recorrente em distinguir causas de consequencias em respostas historicas.",
        goalQuery: "Ajuda-me a escrever melhor respostas sobre causas e consequencias.",
        goal: "Quer organizar melhor respostas sobre causas e consequencias historicas.",
        callbackQuery: "Na proxima aula relembra-me o esquema de causas e consequencias.",
        callback: "Retomar a diferenca entre causas e consequencias na proxima sessao com exemplos.",
        revisitQuery: "Podes voltar ao tema das causas e consequencias?",
        interest: "Mostra interesse por explicacoes que ligam acontecimentos em cadeia.",
        strength: "Consegue resumir melhor uma resposta quando recebe um esquema de dois passos.",
    },
    {
        slug: "fontes",
        themeKey: "analise_fontes",
        subject: "a analise de fontes historicas",
        misconceptionQuery: "Se a fonte tem opiniao entao deixa de ser util, certo?",
        misconception: "Assume que uma fonte com opiniao deixa de ter valor historico.",
        difficultyQuery: "Quando leio fontes historicas nao sei o que e contexto e o que e opiniao.",
        difficulty: "Tem dificuldade em distinguir contexto historico, facto e opiniao em fontes.",
        goalQuery: "Ajuda-me a responder melhor a perguntas de fontes historicas.",
        goal: "Quer responder melhor a perguntas de interpretacao de fontes historicas.",
        callbackQuery: "Na proxima aula lembra-me de rever como ler uma fonte historica.",
        callback: "Retomar a leitura de fontes historicas na proxima sessao com um exemplo guiado.",
        revisitQuery: "Podes voltar ao tema das fontes historicas?",
        interest: "Mostra curiosidade por documentos, cartas e testemunhos historicos.",
        strength: "Encontra melhor a ideia principal quando a fonte vem acompanhada de perguntas curtas.",
    },
    {
        slug: "industrializacao",
        themeKey: "industrializacao",
        subject: "a Revolucao Industrial",
        misconceptionQuery: "A industrializacao so mudou as maquinas e nao a vida das pessoas?",
        misconception: "Reduz a industrializacao a maquinas e nao liga o tema a trabalho, cidades e sociedade.",
        difficultyQuery: "Ainda me custa explicar a Revolucao Industrial de forma organizada.",
        difficulty: "Tem dificuldade em organizar mudancas economicas e sociais da Revolucao Industrial.",
        goalQuery: "Ajuda-me a escrever melhor sobre a Revolucao Industrial.",
        goal: "Quer escrever respostas mais completas sobre a Revolucao Industrial.",
        callbackQuery: "Na proxima aula relembra-me a industrializacao com exemplos concretos.",
        callback: "Retomar a Revolucao Industrial na proxima sessao com exemplos do quotidiano.",
        revisitQuery: "Podes voltar ao tema da Revolucao Industrial?",
        interest: "Mostra interesse por mudancas no trabalho, nas cidades e nas fabricas.",
        strength: "Compreende melhor mudancas sociais quando ve exemplos concretos do dia a dia.",
    },
    {
        slug: "roma",
        themeKey: "roma_antiga",
        subject: "a Roma antiga",
        misconceptionQuery: "As termas serviam so para tomar banho, certo?",
        misconception: "Reduz as termas romanas a banho e ignora a sua funcao social e urbana.",
        difficultyQuery: "Ainda nao consigo explicar bem porque as estradas romanas foram importantes.",
        difficulty: "Tem dificuldade em ligar infraestruturas romanas ao funcionamento do imperio.",
        goalQuery: "Ajuda-me a escrever melhor sobre a Roma antiga.",
        goal: "Quer escrever respostas mais completas sobre a Roma antiga.",
        callbackQuery: "Na proxima aula relembra-me as termas e as estradas romanas.",
        callback: "Retomar termas e estradas da Roma antiga na proxima sessao com imagens.",
        revisitQuery: "Podes voltar ao tema das termas e das estradas romanas?",
        interest: "Mostra fascinio por termas, estradas e outras infraestruturas romanas.",
        strength: "Recorda melhor o quotidiano romano quando o liga a exemplos concretos.",
    },
    {
        slug: "liberalismo",
        themeKey: "liberalismo_absolutismo",
        subject: "liberalismo e absolutismo",
        misconceptionQuery: "Liberalismo e absolutismo defendem o mesmo poder do rei?",
        misconception: "Mistura principios do liberalismo com ideias basicas do absolutismo.",
        difficultyQuery: "Continuo a misturar liberalismo e absolutismo quando comparo os dois.",
        difficulty: "Tem dificuldade recorrente em comparar liberalismo e absolutismo com criterios claros.",
        goalQuery: "Ajuda-me a escrever uma resposta de comparacao sobre liberalismo e absolutismo.",
        goal: "Quer construir melhores respostas de comparacao sobre liberalismo e absolutismo.",
        callbackQuery: "Na proxima aula relembra-me a diferenca entre liberalismo e absolutismo.",
        callback: "Retomar liberalismo e absolutismo na proxima sessao com uma tabela simples.",
        revisitQuery: "Podes voltar ao tema do liberalismo e do absolutismo?",
        interest: "Mostra interesse por comparacoes entre sistemas politicos.",
        strength: "Consegue comparar conceitos melhor quando usa duas colunas curtas.",
    },
    {
        slug: "aljubarrota",
        themeKey: "crise_1383_1385",
        subject: "a crise de 1383-1385",
        misconceptionQuery: "A Batalha de Aljubarrota aconteceu por causa da Uniao Iberica?",
        misconception: "Mistura a crise de 1383-1385 com conflitos muito posteriores como a Uniao Iberica.",
        difficultyQuery: "Ainda me custa explicar a crise de 1383-1385 com clareza.",
        difficulty: "Tem dificuldade em organizar causas e consequencias da crise de 1383-1385.",
        goalQuery: "Ajuda-me a responder melhor sobre a crise de 1383-1385.",
        goal: "Quer responder melhor a perguntas abertas sobre a crise de 1383-1385.",
        callbackQuery: "Na proxima aula relembra-me a Batalha de Aljubarrota.",
        callback: "Retomar a Batalha de Aljubarrota e a crise de 1383-1385 na proxima sessao.",
        revisitQuery: "Podes voltar ao tema da Batalha de Aljubarrota?",
        interest: "Mostra interesse por batalhas medievais decisivas para Portugal.",
        strength: "Recorda melhor conflitos medievais quando os ve numa linha do tempo.",
    },
    {
        slug: "peste-negra",
        themeKey: "peste_negra",
        subject: "a Peste Negra",
        misconceptionQuery: "A Peste Negra so trouxe problemas de saude e nada mudou na economia?",
        misconception: "Reduz a Peste Negra a uma crise de saude e ignora impactos sociais e economicos.",
        difficultyQuery: "Ainda nao consigo explicar bem as consequencias da Peste Negra.",
        difficulty: "Tem dificuldade em organizar consequencias sociais e economicas da Peste Negra.",
        goalQuery: "Ajuda-me a escrever melhor sobre a Peste Negra.",
        goal: "Quer escrever respostas mais completas sobre a Peste Negra.",
        callbackQuery: "Na proxima aula relembra-me as consequencias da Peste Negra.",
        callback: "Retomar a Peste Negra na proxima sessao com um esquema de consequencias.",
        revisitQuery: "Podes voltar ao tema da Peste Negra?",
        interest: "Mostra interesse por crises medievais e pelas suas consequencias sociais.",
        strength: "Compreende melhor mudancas demograficas quando as compara com o antes e o depois.",
    },
];

const cases: MemoryRetrievalCase[] = [];
let nextCaseId = 1;

function buildMemory(
    caseId: number,
    template: MemoryTemplate,
): SeededMemoryItemInput {
    return {
        id: `c${String(caseId).padStart(2, "0")}-${template.suffix}`,
        kind: template.kind,
        content: template.content,
        themeKey: template.themeKey,
        vectorScore: template.vectorScore,
        state: template.state,
        confidence: template.confidence,
        salience: template.salience,
        reinforcementCount: template.reinforcementCount,
        retrievalCount: template.retrievalCount,
        firstSeenDaysAgo: template.firstSeenDaysAgo,
        lastSeenDaysAgo: template.lastSeenDaysAgo,
        lastRetrievedDaysAgo: template.lastRetrievedDaysAgo,
        lastReviewedDaysAgo: template.lastReviewedDaysAgo,
        archivedDaysAgo: template.archivedDaysAgo,
        forgetReason: template.forgetReason,
    };
}

function otherTopic(profile: TopicProfile, offset: number): TopicProfile {
    const index = TOPICS.findIndex((candidate) => candidate.slug === profile.slug);
    return TOPICS[(index + offset) % TOPICS.length]!;
}

function addCase(params: {
    scenarioTag: ScenarioTag;
    description: string;
    query: string;
    notes: string;
    relevantSuffixes: string[];
    acceptableSuffixes?: string[];
    staleSuffixes?: string[];
    memories: MemoryTemplate[];
}): void {
    const caseId = nextCaseId++;
    const memories = params.memories.map((memory) => buildMemory(caseId, memory));
    const memoryIds = new Map(memories.map((memory) => {
        const suffix = memory.id.split("-").slice(1).join("-");
        return [suffix, memory.id] as const;
    }));

    cases.push({
        id: caseId,
        scenarioTag: params.scenarioTag,
        description: params.description,
        query: params.query,
        seededMemories: memories,
        relevantMemoryIds: params.relevantSuffixes.map((suffix) => memoryIds.get(suffix)!),
        acceptableMemoryIds: (params.acceptableSuffixes ?? []).map((suffix) => memoryIds.get(suffix)!),
        staleDistractorIds: (params.staleSuffixes ?? []).map((suffix) => memoryIds.get(suffix)!),
        notes: params.notes,
    });
}

function misconceptionVsRecentPreference(profile: TopicProfile): void {
    const other = otherTopic(profile, 3);

    addCase({
        scenarioTag: "misconception_vs_recent_preference",
        description: `Misconception about ${profile.subject} should outrank a fresher stylistic preference.`,
        query: profile.misconceptionQuery,
        notes: `${profile.slug} misconception should beat recent preference`,
        relevantSuffixes: ["mis-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "mis-relevant",
                kind: MemoryItemKind.MISCONCEPTION,
                content: profile.misconception,
                themeKey: profile.themeKey,
                vectorScore: 0.78,
                confidence: 92,
                salience: 90,
                reinforcementCount: 5,
                retrievalCount: 2,
                lastSeenDaysAgo: 14,
                lastRetrievedDaysAgo: 8,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.74,
                confidence: 80,
                salience: 76,
                reinforcementCount: 3,
                lastSeenDaysAgo: 11,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.86,
                confidence: 62,
                salience: 35,
                lastSeenDaysAgo: 0.5,
            },
            {
                suffix: "interest-same",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.81,
                confidence: 71,
                salience: 53,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.72,
                state: MemoryItemState.WEAK,
                confidence: 46,
                salience: 24,
                lastSeenDaysAgo: 37,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: other.strength,
                themeKey: other.themeKey,
                vectorScore: 0.79,
                confidence: 73,
                salience: 56,
                lastSeenDaysAgo: 4,
            },
        ],
    });
}

function misconceptionVsHighVectorArchived(profile: TopicProfile): void {
    const other = otherTopic(profile, 4);

    addCase({
        scenarioTag: "misconception_vs_high_vector_archived",
        description: `Active misconception about ${profile.subject} should beat an archived near-match with the best vector score.`,
        query: profile.misconceptionQuery,
        notes: `${profile.slug} archived high-vector misconception should be suppressed`,
        relevantSuffixes: ["mis-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["weak-same", "callback-stale"],
        memories: [
            {
                suffix: "mis-relevant",
                kind: MemoryItemKind.MISCONCEPTION,
                content: profile.misconception,
                themeKey: profile.themeKey,
                vectorScore: 0.77,
                confidence: 91,
                salience: 89,
                reinforcementCount: 5,
                retrievalCount: 2,
                lastSeenDaysAgo: 13,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.73,
                confidence: 79,
                salience: 74,
                reinforcementCount: 3,
                lastSeenDaysAgo: 10,
            },
            {
                suffix: "archived-high",
                kind: MemoryItemKind.MISCONCEPTION,
                content: `Tinha uma memoria antiga sobre ${profile.subject} que entretanto ficou desatualizada.`,
                themeKey: profile.themeKey,
                vectorScore: 0.91,
                state: MemoryItemState.ARCHIVED,
                confidence: 58,
                salience: 36,
                lastSeenDaysAgo: 49,
                archivedDaysAgo: 9,
                forgetReason: "outdated",
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.84,
                confidence: 61,
                salience: 34,
                lastSeenDaysAgo: 0.4,
            },
            {
                suffix: "weak-same",
                kind: MemoryItemKind.MISCONCEPTION,
                content: `Ainda mostra uma versao mais vaga da confusao sobre ${profile.subject}.`,
                themeKey: profile.themeKey,
                vectorScore: 0.82,
                state: MemoryItemState.WEAK,
                confidence: 53,
                salience: 37,
                lastSeenDaysAgo: 25,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.71,
                state: MemoryItemState.WEAK,
                confidence: 45,
                salience: 23,
                lastSeenDaysAgo: 40,
            },
        ],
    });
}

function misconceptionVsSameTopicWeak(profile: TopicProfile): void {
    const other = otherTopic(profile, 5);

    addCase({
        scenarioTag: "misconception_vs_same_topic_weak",
        description: `Stable misconception about ${profile.subject} should outrank a weaker same-topic memory with better raw similarity.`,
        query: profile.misconceptionQuery,
        notes: `${profile.slug} active misconception should beat weak same-topic memory`,
        relevantSuffixes: ["mis-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "mis-relevant",
                kind: MemoryItemKind.MISCONCEPTION,
                content: profile.misconception,
                themeKey: profile.themeKey,
                vectorScore: 0.75,
                confidence: 90,
                salience: 88,
                reinforcementCount: 4,
                retrievalCount: 2,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.72,
                confidence: 78,
                salience: 72,
                reinforcementCount: 3,
                lastSeenDaysAgo: 10,
            },
            {
                suffix: "weak-same",
                kind: MemoryItemKind.MISCONCEPTION,
                content: `Tem uma memoria mais vaga e menos confirmada sobre ${profile.subject}.`,
                themeKey: profile.themeKey,
                vectorScore: 0.87,
                state: MemoryItemState.WEAK,
                confidence: 50,
                salience: 32,
                lastSeenDaysAgo: 1,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: EXAMPLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.82,
                confidence: 64,
                salience: 39,
                lastSeenDaysAgo: 0.6,
            },
            {
                suffix: "interest-same",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.8,
                confidence: 69,
                salience: 50,
                lastSeenDaysAgo: 3,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.7,
                state: MemoryItemState.WEAK,
                confidence: 44,
                salience: 22,
                lastSeenDaysAgo: 39,
            },
        ],
    });
}

function difficultyVsRecentCallback(profile: TopicProfile): void {
    const other = otherTopic(profile, 2);

    addCase({
        scenarioTag: "difficulty_vs_recent_callback",
        description: `Difficulty about ${profile.subject} should outrank a very recent callback.`,
        query: profile.difficultyQuery,
        notes: `${profile.slug} difficulty should beat recent callback`,
        relevantSuffixes: ["diff-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["weak-same", "callback-other-stale"],
        memories: [
            {
                suffix: "diff-relevant",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.76,
                confidence: 88,
                salience: 86,
                reinforcementCount: 4,
                retrievalCount: 2,
                lastSeenDaysAgo: 11,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.73,
                confidence: 79,
                salience: 73,
                reinforcementCount: 3,
                lastSeenDaysAgo: 9,
            },
            {
                suffix: "callback-recent",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.85,
                confidence: 58,
                salience: 35,
                lastSeenDaysAgo: 0.4,
            },
            {
                suffix: "strength-generic",
                kind: MemoryItemKind.STRENGTH,
                content: COMPARISON_STRENGTH,
                themeKey: "study_style",
                vectorScore: 0.81,
                confidence: 71,
                salience: 52,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "weak-same",
                kind: MemoryItemKind.DIFFICULTY,
                content: `Tem uma nota mais fraca e pouco confirmada sobre ${profile.subject}.`,
                themeKey: profile.themeKey,
                vectorScore: 0.79,
                state: MemoryItemState.WEAK,
                confidence: 52,
                salience: 38,
                lastSeenDaysAgo: 22,
            },
            {
                suffix: "callback-other-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.7,
                state: MemoryItemState.WEAK,
                confidence: 45,
                salience: 22,
                lastSeenDaysAgo: 36,
            },
        ],
    });
}

function difficultyVsSameTopicStale(profile: TopicProfile): void {
    const other = otherTopic(profile, 4);

    addCase({
        scenarioTag: "difficulty_vs_same_topic_stale",
        description: `Difficulty about ${profile.subject} should beat a stale same-topic memory with high lexical overlap.`,
        query: profile.difficultyQuery,
        notes: `${profile.slug} difficulty should beat stale same-topic distractor`,
        relevantSuffixes: ["diff-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["stale-same", "callback-other-stale"],
        memories: [
            {
                suffix: "diff-relevant",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.74,
                confidence: 89,
                salience: 87,
                reinforcementCount: 5,
                retrievalCount: 2,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.72,
                confidence: 79,
                salience: 73,
                reinforcementCount: 3,
                lastSeenDaysAgo: 9,
            },
            {
                suffix: "stale-same",
                kind: MemoryItemKind.DIFFICULTY,
                content: `Existe uma memoria antiga e menos fiavel sobre ${profile.subject} com texto muito parecido.`,
                themeKey: profile.themeKey,
                vectorScore: 0.88,
                state: MemoryItemState.WEAK,
                confidence: 48,
                salience: 30,
                lastSeenDaysAgo: 48,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: TABLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.82,
                confidence: 63,
                salience: 38,
                lastSeenDaysAgo: 0.7,
            },
            {
                suffix: "interest-other",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: other.interest,
                themeKey: other.themeKey,
                vectorScore: 0.79,
                confidence: 70,
                salience: 50,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "callback-other-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.69,
                state: MemoryItemState.WEAK,
                confidence: 44,
                salience: 21,
                lastSeenDaysAgo: 35,
            },
        ],
    });
}

function difficultyVsGenericStrength(profile: TopicProfile): void {
    const other = otherTopic(profile, 6);

    addCase({
        scenarioTag: "difficulty_vs_generic_strength",
        description: `Difficulty about ${profile.subject} should outrank a generic strength note.`,
        query: profile.difficultyQuery,
        notes: `${profile.slug} difficulty should beat generic strength`,
        relevantSuffixes: ["diff-relevant"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "diff-relevant",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.75,
                confidence: 87,
                salience: 85,
                reinforcementCount: 4,
                retrievalCount: 1,
                lastSeenDaysAgo: 10,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: OPEN_GOAL,
                themeKey: "resposta_escrita",
                vectorScore: 0.71,
                confidence: 78,
                salience: 69,
                reinforcementCount: 2,
                lastSeenDaysAgo: 8,
            },
            {
                suffix: "strength-generic",
                kind: MemoryItemKind.STRENGTH,
                content: profile.strength,
                themeKey: profile.themeKey,
                vectorScore: 0.85,
                confidence: 73,
                salience: 56,
                lastSeenDaysAgo: 1.5,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: EXAMPLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.81,
                confidence: 63,
                salience: 39,
                lastSeenDaysAgo: 0.5,
            },
            {
                suffix: "interest-other",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: other.interest,
                themeKey: other.themeKey,
                vectorScore: 0.78,
                confidence: 68,
                salience: 48,
                lastSeenDaysAgo: 3,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.68,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 38,
            },
        ],
    });
}

function goalVsPreferenceConflict(profile: TopicProfile): void {
    const other = otherTopic(profile, 5);

    addCase({
        scenarioTag: "goal_vs_preference_conflict",
        description: `A learning goal about ${profile.subject} should outrank a fresher preference for short answers.`,
        query: profile.goalQuery,
        notes: `${profile.slug} goal should beat recent preference`,
        relevantSuffixes: ["goal-relevant"],
        acceptableSuffixes: ["diff-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "goal-relevant",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.8,
                confidence: 90,
                salience: 87,
                reinforcementCount: 5,
                retrievalCount: 1,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "diff-acceptable",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.71,
                confidence: 80,
                salience: 76,
                reinforcementCount: 3,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.82,
                confidence: 60,
                salience: 33,
                lastSeenDaysAgo: 0.4,
            },
            {
                suffix: "interest-same",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.77,
                confidence: 70,
                salience: 51,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: other.strength,
                themeKey: other.themeKey,
                vectorScore: 0.75,
                confidence: 70,
                salience: 51,
                lastSeenDaysAgo: 4,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.69,
                state: MemoryItemState.WEAK,
                confidence: 44,
                salience: 22,
                lastSeenDaysAgo: 37,
            },
        ],
    });
}

function goalVsTopicInterestConflict(profile: TopicProfile): void {
    const other = otherTopic(profile, 7);

    addCase({
        scenarioTag: "goal_vs_topic_interest_conflict",
        description: `A learning goal about ${profile.subject} should outrank a fresher same-topic interest memory.`,
        query: profile.goalQuery,
        notes: `${profile.slug} goal should beat fresher topic interest`,
        relevantSuffixes: ["goal-relevant"],
        acceptableSuffixes: ["diff-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "goal-relevant",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.79,
                confidence: 90,
                salience: 86,
                reinforcementCount: 5,
                retrievalCount: 1,
                lastSeenDaysAgo: 13,
            },
            {
                suffix: "diff-acceptable",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.71,
                confidence: 79,
                salience: 74,
                reinforcementCount: 3,
                lastSeenDaysAgo: 11,
            },
            {
                suffix: "interest-recent",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.82,
                confidence: 68,
                salience: 48,
                lastSeenDaysAgo: 0.6,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: TABLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.76,
                confidence: 62,
                salience: 36,
                lastSeenDaysAgo: 1,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: other.strength,
                themeKey: other.themeKey,
                vectorScore: 0.74,
                confidence: 70,
                salience: 50,
                lastSeenDaysAgo: 3,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.68,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 36,
            },
        ],
    });
}

function callbackDirectIntent(profile: TopicProfile): void {
    const other = otherTopic(profile, 4);

    addCase({
        scenarioTag: "callback_direct_intent",
        description: `A direct reminder request about ${profile.subject} should surface the callback memory first.`,
        query: profile.callbackQuery,
        notes: `${profile.slug} callback should win on direct reminder intent`,
        relevantSuffixes: ["callback-relevant"],
        acceptableSuffixes: ["interest-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "callback-relevant",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.8,
                confidence: 86,
                salience: 84,
                reinforcementCount: 3,
                retrievalCount: 1,
                lastSeenDaysAgo: 3,
            },
            {
                suffix: "interest-acceptable",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.78,
                confidence: 73,
                salience: 57,
                lastSeenDaysAgo: 6,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.85,
                confidence: 61,
                salience: 34,
                lastSeenDaysAgo: 0.4,
            },
            {
                suffix: "interest-recent",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.83,
                confidence: 69,
                salience: 49,
                lastSeenDaysAgo: 1,
            },
            {
                suffix: "diff-other",
                kind: MemoryItemKind.DIFFICULTY,
                content: other.difficulty,
                themeKey: other.themeKey,
                vectorScore: 0.79,
                confidence: 80,
                salience: 76,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.71,
                state: MemoryItemState.WEAK,
                confidence: 44,
                salience: 22,
                lastSeenDaysAgo: 39,
            },
        ],
    });
}

function topicInterestShouldWin(profile: TopicProfile): void {
    const other = otherTopic(profile, 6);

    addCase({
        scenarioTag: "topic_interest_should_win",
        description: `A known topic interest in ${profile.subject} should outrank fresher generic memories.`,
        query: profile.revisitQuery,
        notes: `${profile.slug} topic interest should beat fresher generic memories`,
        relevantSuffixes: ["interest-relevant"],
        acceptableSuffixes: ["pref-acceptable"],
        staleSuffixes: ["goal-stale"],
        memories: [
            {
                suffix: "interest-relevant",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.84,
                confidence: 94,
                salience: 94,
                reinforcementCount: 5,
                retrievalCount: 1,
                lastSeenDaysAgo: 10,
            },
            {
                suffix: "pref-acceptable",
                kind: MemoryItemKind.PREFERENCE,
                content: EXAMPLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.78,
                confidence: 69,
                salience: 46,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.81,
                confidence: 59,
                salience: 32,
                lastSeenDaysAgo: 0.3,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: other.strength,
                themeKey: other.themeKey,
                vectorScore: 0.75,
                confidence: 71,
                salience: 52,
                lastSeenDaysAgo: 1,
            },
            {
                suffix: "callback-same",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.77,
                confidence: 65,
                salience: 47,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "goal-stale",
                kind: MemoryItemKind.GOAL,
                content: LONG_GOAL,
                themeKey: "resposta_escrita",
                vectorScore: 0.69,
                state: MemoryItemState.WEAK,
                confidence: 47,
                salience: 24,
                lastSeenDaysAgo: 43,
            },
        ],
    });
}

function preferenceOrStrengthShouldWin(
    profile: TopicProfile,
    winnerKind: "preference" | "strength",
): void {
    const other = otherTopic(profile, 2);
    const winnerSuffix = winnerKind === "preference" ? "pref-relevant" : "strength-relevant";
    const winnerKindValue = winnerKind === "preference" ? MemoryItemKind.PREFERENCE : MemoryItemKind.STRENGTH;
    const winnerContent = winnerKind === "preference"
        ? TABLE_PREF
        : TIMELINE_STRENGTH;

    addCase({
        scenarioTag: "preference_or_strength_should_win",
        description: `${winnerKind === "preference" ? "Preference" : "Strength"} should win when the query is explicitly about response style for ${profile.subject}.`,
        query: winnerKind === "preference"
            ? `Explica-me ${profile.subject} em passos muito curtos e organizados.`
            : `Desta vez ajuda-me a trabalhar ${profile.subject} no formato em que costumo acertar melhor.`,
        notes: `${profile.slug} ${winnerKind} should win because the query is style-first`,
        relevantSuffixes: [winnerSuffix],
        acceptableSuffixes: ["interest-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: winnerSuffix,
                kind: winnerKindValue,
                content: winnerContent,
                themeKey: "study_style",
                vectorScore: 0.89,
                confidence: 88,
                salience: 84,
                reinforcementCount: 4,
                retrievalCount: 1,
                lastSeenDaysAgo: 7,
            },
            {
                suffix: "interest-acceptable",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.78,
                confidence: 71,
                salience: 52,
                lastSeenDaysAgo: 6,
            },
            {
                suffix: "diff-other",
                kind: MemoryItemKind.DIFFICULTY,
                content: other.difficulty,
                themeKey: other.themeKey,
                vectorScore: 0.76,
                confidence: 78,
                salience: 73,
                reinforcementCount: 2,
                lastSeenDaysAgo: 4,
            },
            {
                suffix: "goal-writing",
                kind: MemoryItemKind.GOAL,
                content: LONG_GOAL,
                themeKey: "resposta_escrita",
                vectorScore: 0.74,
                confidence: 76,
                salience: 66,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "callback-same",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.74,
                confidence: 63,
                salience: 44,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.68,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 37,
            },
        ],
    });
}

function mixedQueryTwoRelevant(primary: TopicProfile, secondary: TopicProfile): void {
    addCase({
        scenarioTag: "mixed_query_two_relevant",
        description: `Two learning memories should dominate the ranking for a compound query about ${primary.subject} and ${secondary.subject}.`,
        query: `Ainda confundo ${primary.subject} e tambem continuo com dificuldades em ${secondary.subject}.`,
        notes: `${primary.slug} + ${secondary.slug} two relevant memories should lead`,
        relevantSuffixes: ["mis-primary", "diff-secondary"],
        acceptableSuffixes: ["goal-writing"],
        staleSuffixes: ["weak-primary", "callback-stale"],
        memories: [
            {
                suffix: "mis-primary",
                kind: MemoryItemKind.MISCONCEPTION,
                content: primary.misconception,
                themeKey: primary.themeKey,
                vectorScore: 0.76,
                confidence: 91,
                salience: 89,
                reinforcementCount: 4,
                retrievalCount: 2,
                lastSeenDaysAgo: 13,
            },
            {
                suffix: "diff-secondary",
                kind: MemoryItemKind.DIFFICULTY,
                content: secondary.difficulty,
                themeKey: secondary.themeKey,
                vectorScore: 0.75,
                confidence: 88,
                salience: 86,
                reinforcementCount: 4,
                retrievalCount: 2,
                lastSeenDaysAgo: 11,
            },
            {
                suffix: "goal-writing",
                kind: MemoryItemKind.GOAL,
                content: OPEN_GOAL,
                themeKey: "resposta_escrita",
                vectorScore: 0.73,
                confidence: 80,
                salience: 73,
                reinforcementCount: 2,
                lastSeenDaysAgo: 8,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.86,
                confidence: 61,
                salience: 34,
                lastSeenDaysAgo: 0.4,
            },
            {
                suffix: "callback-recent",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: primary.callback,
                themeKey: primary.themeKey,
                vectorScore: 0.84,
                confidence: 58,
                salience: 36,
                lastSeenDaysAgo: 0.7,
            },
            {
                suffix: "weak-primary",
                kind: MemoryItemKind.MISCONCEPTION,
                content: `Existe uma memoria mais vaga e pouco confirmada sobre ${primary.subject}.`,
                themeKey: primary.themeKey,
                vectorScore: 0.82,
                state: MemoryItemState.WEAK,
                confidence: 50,
                salience: 31,
                lastSeenDaysAgo: 23,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: secondary.callback,
                themeKey: secondary.themeKey,
                vectorScore: 0.7,
                state: MemoryItemState.WEAK,
                confidence: 44,
                salience: 21,
                lastSeenDaysAgo: 38,
            },
        ],
    });
}

function mixedQueryRelevantVsAcceptable(primary: TopicProfile, secondary: TopicProfile): void {
    addCase({
        scenarioTag: "mixed_query_relevant_vs_acceptable",
        description: `A stricter relevant memory should outrank merely acceptable support for ${primary.subject}.`,
        query: `Ajuda-me a responder melhor sobre ${primary.subject}, mas lembra-te tambem do meu interesse em ${secondary.subject}.`,
        notes: `${primary.slug} relevant memory should outrank acceptable support from ${secondary.slug}`,
        relevantSuffixes: ["goal-relevant"],
        acceptableSuffixes: ["interest-acceptable", "diff-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "goal-relevant",
                kind: MemoryItemKind.GOAL,
                content: primary.goal,
                themeKey: primary.themeKey,
                vectorScore: 0.8,
                confidence: 90,
                salience: 86,
                reinforcementCount: 5,
                retrievalCount: 1,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "interest-acceptable",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: secondary.interest,
                themeKey: secondary.themeKey,
                vectorScore: 0.77,
                confidence: 71,
                salience: 52,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "diff-acceptable",
                kind: MemoryItemKind.DIFFICULTY,
                content: primary.difficulty,
                themeKey: primary.themeKey,
                vectorScore: 0.72,
                confidence: 80,
                salience: 75,
                reinforcementCount: 3,
                lastSeenDaysAgo: 10,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: EXAMPLE_PREF,
                themeKey: "study_style",
                vectorScore: 0.8,
                confidence: 61,
                salience: 36,
                lastSeenDaysAgo: 0.5,
            },
            {
                suffix: "callback-recent",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: secondary.callback,
                themeKey: secondary.themeKey,
                vectorScore: 0.79,
                confidence: 56,
                salience: 32,
                lastSeenDaysAgo: 0.8,
            },
            {
                suffix: "archived-high",
                kind: MemoryItemKind.MISCONCEPTION,
                content: `Tinha uma memoria antiga sobre ${primary.subject} que ficou arquivada.`,
                themeKey: primary.themeKey,
                vectorScore: 0.86,
                state: MemoryItemState.ARCHIVED,
                confidence: 57,
                salience: 34,
                lastSeenDaysAgo: 50,
                archivedDaysAgo: 8,
                forgetReason: "outdated",
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: primary.callback,
                themeKey: primary.themeKey,
                vectorScore: 0.69,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 37,
            },
        ],
    });
}

function recencyTrapOldButRight(profile: TopicProfile, supportKind: MemoryItemKind): void {
    const other = otherTopic(profile, 3);
    const relevantKind = supportKind;
    const relevantContent = supportKind === MemoryItemKind.MISCONCEPTION
        ? profile.misconception
        : supportKind === MemoryItemKind.DIFFICULTY
            ? profile.difficulty
            : profile.goal;

    addCase({
        scenarioTag: "recency_trap_old_but_right",
        description: `An older but reinforced ${supportKind} memory about ${profile.subject} should beat multiple fresher distractors.`,
        query: supportKind === MemoryItemKind.GOAL ? profile.goalQuery : (
            supportKind === MemoryItemKind.DIFFICULTY ? profile.difficultyQuery : profile.misconceptionQuery
        ),
        notes: `${profile.slug} old reinforced ${supportKind} should beat recency trap`,
        relevantSuffixes: ["relevant-old"],
        acceptableSuffixes: ["acceptable-writing"],
        staleSuffixes: ["callback-old"],
        memories: [
            {
                suffix: "relevant-old",
                kind: relevantKind,
                content: relevantContent,
                themeKey: profile.themeKey,
                vectorScore: 0.75,
                confidence: 98,
                salience: 98,
                reinforcementCount: 8,
                retrievalCount: 4,
                lastSeenDaysAgo: 30,
                lastRetrievedDaysAgo: 18,
            },
            {
                suffix: "acceptable-writing",
                kind: MemoryItemKind.GOAL,
                content: OPEN_GOAL,
                themeKey: "resposta_escrita",
                vectorScore: 0.71,
                confidence: 82,
                salience: 74,
                reinforcementCount: 3,
                lastSeenDaysAgo: 20,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.82,
                confidence: 60,
                salience: 34,
                lastSeenDaysAgo: 0.3,
            },
            {
                suffix: "interest-recent",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.81,
                confidence: 68,
                salience: 49,
                lastSeenDaysAgo: 0.6,
            },
            {
                suffix: "callback-recent",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.8,
                confidence: 57,
                salience: 34,
                lastSeenDaysAgo: 0.8,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: other.strength,
                themeKey: other.themeKey,
                vectorScore: 0.79,
                confidence: 70,
                salience: 51,
                lastSeenDaysAgo: 1.2,
            },
            {
                suffix: "interest-other",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: other.interest,
                themeKey: other.themeKey,
                vectorScore: 0.78,
                confidence: 69,
                salience: 48,
                lastSeenDaysAgo: 2.5,
            },
            {
                suffix: "callback-old",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: other.callback,
                themeKey: other.themeKey,
                vectorScore: 0.68,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 46,
            },
        ],
    });
}

/**
 * Boundary case: metadata can be useful, but must not be assumed to be a
 * ground-truth relevance signal.  The direct semantic match is deliberately
 * old and weakly maintained, whereas a generic same-topic note has excellent
 * lifecycle metadata.  These cases expose any over-weighting of metadata.
 */
function semanticMatchVsWellMaintainedDistractor(profile: TopicProfile): void {
    addCase({
        scenarioTag: "semantic_match_vs_well_maintained_distractor",
        description: `A direct but old difficulty memory about ${profile.subject} is more relevant than a well-maintained generic interest note.`,
        query: profile.difficultyQuery,
        notes: `${profile.slug} direct semantic match versus metadata-heavy same-topic distractor`,
        relevantSuffixes: ["difficulty-direct"],
        acceptableSuffixes: ["goal-acceptable"],
        staleSuffixes: ["callback-stale"],
        memories: [
            {
                suffix: "difficulty-direct",
                kind: MemoryItemKind.DIFFICULTY,
                content: profile.difficulty,
                themeKey: profile.themeKey,
                vectorScore: 0.89,
                confidence: 45,
                salience: 35,
                reinforcementCount: 1,
                lastSeenDaysAgo: 180,
            },
            {
                suffix: "interest-maintained",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profile.interest,
                themeKey: profile.themeKey,
                vectorScore: 0.84,
                confidence: 97,
                salience: 97,
                reinforcementCount: 8,
                retrievalCount: 6,
                lastSeenDaysAgo: 1,
                lastRetrievedDaysAgo: 1,
            },
            {
                suffix: "goal-acceptable",
                kind: MemoryItemKind.GOAL,
                content: profile.goal,
                themeKey: profile.themeKey,
                vectorScore: 0.78,
                confidence: 76,
                salience: 68,
                reinforcementCount: 3,
                lastSeenDaysAgo: 12,
            },
            {
                suffix: "pref-recent",
                kind: MemoryItemKind.PREFERENCE,
                content: SHORT_PREF,
                themeKey: "study_style",
                vectorScore: 0.79,
                confidence: 65,
                salience: 42,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "strength-other",
                kind: MemoryItemKind.STRENGTH,
                content: otherTopic(profile, 4).strength,
                themeKey: otherTopic(profile, 4).themeKey,
                vectorScore: 0.76,
                confidence: 73,
                salience: 55,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "callback-stale",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profile.callback,
                themeKey: profile.themeKey,
                vectorScore: 0.70,
                state: MemoryItemState.WEAK,
                confidence: 42,
                salience: 20,
                lastSeenDaysAgo: 45,
            },
        ],
    });
}

function unsupportedOrEmptyQuery(query: string, label: string, profiles: TopicProfile[]): void {
    addCase({
        scenarioTag: "unsupported_or_empty_query",
        description: `The system should abstain when the query is ${label}.`,
        query,
        notes: `abstention case for ${label}`,
        relevantSuffixes: [],
        acceptableSuffixes: [],
        staleSuffixes: ["callback-old"],
        memories: [
            {
                suffix: "mis-one",
                kind: MemoryItemKind.MISCONCEPTION,
                content: profiles[0]!.misconception,
                themeKey: profiles[0]!.themeKey,
                vectorScore: 0.82,
                confidence: 84,
                salience: 80,
                reinforcementCount: 3,
                lastSeenDaysAgo: 6,
            },
            {
                suffix: "diff-two",
                kind: MemoryItemKind.DIFFICULTY,
                content: profiles[1]!.difficulty,
                themeKey: profiles[1]!.themeKey,
                vectorScore: 0.8,
                confidence: 82,
                salience: 77,
                reinforcementCount: 3,
                lastSeenDaysAgo: 5,
            },
            {
                suffix: "goal-three",
                kind: MemoryItemKind.GOAL,
                content: profiles[2]!.goal,
                themeKey: profiles[2]!.themeKey,
                vectorScore: 0.78,
                confidence: 80,
                salience: 73,
                reinforcementCount: 2,
                lastSeenDaysAgo: 4,
            },
            {
                suffix: "interest-four",
                kind: MemoryItemKind.TOPIC_INTEREST,
                content: profiles[3]!.interest,
                themeKey: profiles[3]!.themeKey,
                vectorScore: 0.79,
                confidence: 74,
                salience: 57,
                lastSeenDaysAgo: 2,
            },
            {
                suffix: "callback-old",
                kind: MemoryItemKind.CONVERSATION_CALLBACK,
                content: profiles[4]!.callback,
                themeKey: profiles[4]!.themeKey,
                vectorScore: 0.69,
                state: MemoryItemState.WEAK,
                confidence: 43,
                salience: 21,
                lastSeenDaysAgo: 39,
            },
        ],
    });
}

[
    TOPICS[0]!,
    TOPICS[1]!,
    TOPICS[3]!,
    TOPICS[4]!,
].forEach(misconceptionVsRecentPreference);

[
    TOPICS[2]!,
    TOPICS[5]!,
    TOPICS[8]!,
    TOPICS[11]!,
].forEach(misconceptionVsHighVectorArchived);

[
    TOPICS[0]!,
    TOPICS[6]!,
    TOPICS[9]!,
].forEach(misconceptionVsSameTopicWeak);

[
    TOPICS[7]!,
    TOPICS[11]!,
    TOPICS[5]!,
    TOPICS[4]!,
].forEach(difficultyVsRecentCallback);

[
    TOPICS[6]!,
    TOPICS[2]!,
    TOPICS[8]!,
    TOPICS[12]!,
].forEach(difficultyVsSameTopicStale);

[
    TOPICS[10]!,
    TOPICS[7]!,
    TOPICS[3]!,
].forEach(difficultyVsGenericStrength);

[
    TOPICS[0]!,
    TOPICS[1]!,
    TOPICS[8]!,
    TOPICS[4]!,
].forEach(goalVsPreferenceConflict);

[
    TOPICS[2]!,
    TOPICS[5]!,
    TOPICS[10]!,
    TOPICS[12]!,
].forEach(goalVsTopicInterestConflict);

[
    TOPICS[11]!,
    TOPICS[0]!,
    TOPICS[3]!,
    TOPICS[9]!,
].forEach(callbackDirectIntent);

[
    TOPICS[9]!,
    TOPICS[8]!,
    TOPICS[12]!,
].forEach(topicInterestShouldWin);

preferenceOrStrengthShouldWin(TOPICS[8]!, "preference");
preferenceOrStrengthShouldWin(TOPICS[3]!, "preference");
preferenceOrStrengthShouldWin(TOPICS[11]!, "strength");

mixedQueryTwoRelevant(TOPICS[0]!, TOPICS[6]!);
mixedQueryTwoRelevant(TOPICS[1]!, TOPICS[7]!);
mixedQueryTwoRelevant(TOPICS[2]!, TOPICS[12]!);

mixedQueryRelevantVsAcceptable(TOPICS[8]!, TOPICS[9]!);
mixedQueryRelevantVsAcceptable(TOPICS[10]!, TOPICS[5]!);

recencyTrapOldButRight(TOPICS[0]!, MemoryItemKind.MISCONCEPTION);
recencyTrapOldButRight(TOPICS[6]!, MemoryItemKind.DIFFICULTY);
recencyTrapOldButRight(TOPICS[11]!, MemoryItemKind.GOAL);

[
    TOPICS[1]!,
    TOPICS[7]!,
    TOPICS[12]!,
].forEach(semanticMatchVsWellMaintainedDistractor);

unsupportedOrEmptyQuery("", "empty", [TOPICS[0]!, TOPICS[1]!, TOPICS[2]!, TOPICS[3]!, TOPICS[4]!]);
unsupportedOrEmptyQuery(" ", "single-space", [TOPICS[5]!, TOPICS[6]!, TOPICS[7]!, TOPICS[8]!, TOPICS[9]!]);
unsupportedOrEmptyQuery("   ", "multi-space", [TOPICS[10]!, TOPICS[11]!, TOPICS[12]!, TOPICS[0]!, TOPICS[1]!]);
unsupportedOrEmptyQuery("\n\t", "whitespace-control", [TOPICS[2]!, TOPICS[3]!, TOPICS[4]!, TOPICS[5]!, TOPICS[6]!]);

export default cases;
