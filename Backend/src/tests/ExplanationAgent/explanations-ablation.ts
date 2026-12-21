type ProfileInput = {
    globalLevel: number;
    confidence: number;
    topicLevels: Record<string, number>;
    strengths: string[];
    difficulties: string[];
    preferedStyle: "direct" | "socratic";
    preferedDetail: "short" | "medium" | "long";
    preferedTone: "encouraging" | "neutral" | "formal";
    summary: string;
};

type MessageInput = {
    senderType: "student" | "tutor";
    content: string;
};

type ExplanationAblationCase = {
    id: number;
    profile: ProfileInput;
    question: string;
    messages: MessageInput[];
    contextChunks: string[];
    relevantMemories: string[];
    relevantEpisodes: string[];
    weakBaselineMemories: string[];
    weakBaselineEpisodes: string[];
};

type LegacyExplanationCase = Omit<ExplanationAblationCase, "weakBaselineMemories" | "weakBaselineEpisodes">;

type TopicTemplate = {
    title: string;
    topicLabel: string;
    contextChunk: string;
    misconceptionQuestion: string;
    misconceptionMemory: string;
    misconceptionEpisode: string;
    guidanceQuestion: string;
    guidanceMemory: string;
    guidanceEpisode: string;
    strength: string;
    difficulty: string;
    summary: string;
};

const legacyCases = require("./inputs/explanations.json") as LegacyExplanationCase[];

function buildWeakBaselineMemories(testCase: LegacyExplanationCase): string[] {
    if (testCase.relevantMemories.length === 0 && testCase.relevantEpisodes.length === 0) {
        return [];
    }

    const genericMemory = testCase.profile.strengths[0]
        ?? testCase.profile.difficulties[0]
        ?? `O aluno já trabalhou ${testCase.question} de forma geral.`;

    return [
        genericMemory.startsWith("O aluno")
            ? genericMemory
            : `O aluno já mostrou esta tendência: ${genericMemory}`,
    ];
}

function buildWeakBaselineEpisodes(testCase: LegacyExplanationCase): string[] {
    if (testCase.relevantMemories.length === 0 && testCase.relevantEpisodes.length === 0) {
        return [];
    }

    return [
        `Numa conversa anterior, o aluno falou deste tema de forma geral, sem uma dificuldade específica claramente isolada.`,
    ];
}

const normalizedLegacyCases: ExplanationAblationCase[] = legacyCases.map((testCase) => ({
    ...testCase,
    weakBaselineMemories: buildWeakBaselineMemories(testCase),
    weakBaselineEpisodes: buildWeakBaselineEpisodes(testCase),
}));

const TOPICS: TopicTemplate[] = [
    {
        title: "Revolução Francesa",
        topicLabel: "Revolução Francesa",
        contextChunk: "A Revolução Francesa resultou de desigualdade social, crise financeira da monarquia e influência das ideias iluministas.",
        misconceptionQuestion: "Pode explicar-me outra vez porque é que a Revolução Francesa não aconteceu só por causa da fome?",
        misconceptionMemory: "O aluno tende a reduzir a Revolução Francesa à fome e esquece as causas políticas e sociais.",
        misconceptionEpisode: "Numa sessão anterior, o aluno explicou a Revolução Francesa apenas com a crise do pão e precisou de ajuda para separar causas sociais, políticas e económicas.",
        guidanceQuestion: "Pode ajudar-me a organizar uma resposta melhor sobre as causas da Revolução Francesa?",
        guidanceMemory: "O aluno quer praticar respostas mais estruturadas com categorias claras para causas históricas.",
        guidanceEpisode: "Numa conversa anterior, o tutor prometeu voltar às causas da Revolução Francesa com uma estrutura em três blocos.",
        strength: "Percebe melhor quando a explicação começa pela ideia principal.",
        difficulty: "Confunde causas políticas e sociais.",
        summary: "Aluno com bases frágeis, que precisa de estrutura clara e separação explícita de categorias.",
    },
    {
        title: "Estado Novo",
        topicLabel: "Estado Novo",
        contextChunk: "O Estado Novo foi um regime autoritário liderado por Salazar, distinto da Ditadura Militar embora relacionado com ela na cronologia política do século XX.",
        misconceptionQuestion: "Qual é mesmo a diferença entre a Ditadura Militar e o Estado Novo?",
        misconceptionMemory: "O aluno mistura Ditadura Militar e Estado Novo como se fossem exatamente o mesmo regime.",
        misconceptionEpisode: "Numa sessão anterior, o aluno respondeu como se a Ditadura Militar e o Estado Novo fossem a mesma fase sem diferenças institucionais relevantes.",
        guidanceQuestion: "Pode ajudar-me a fazer uma resposta mais completa sobre o Estado Novo?",
        guidanceMemory: "O aluno quer respostas longas mas com comparação explícita entre regimes e poucas abstrações de uma vez.",
        guidanceEpisode: "O tutor tinha combinado regressar ao Estado Novo usando uma comparação curta com a Ditadura Militar.",
        strength: "Consegue comparar melhor quando vê dois critérios de cada vez.",
        difficulty: "Tem dificuldade em distinguir fases políticas próximas.",
        summary: "Aluno intermédio, com dificuldades de comparação histórica e preferência por explicações comparativas curtas.",
    },
    {
        title: "Roma Antiga",
        topicLabel: "Roma Antiga",
        contextChunk: "As estradas e termas romanas foram infraestruturas centrais para circulação, administração, vida social e integração do império.",
        misconceptionQuestion: "Pode explicar melhor porque é que as estradas romanas eram importantes e não eram só caminhos?",
        misconceptionMemory: "O aluno reduz as estradas romanas a deslocação física e não liga a infraestrutura ao funcionamento do império.",
        misconceptionEpisode: "Noutra conversa, o aluno mostrou muito interesse pelas estradas romanas, mas respondeu de forma demasiado concreta, sem ligar o tema ao império e à administração.",
        guidanceQuestion: "Pode voltar ao tema das termas e das estradas romanas de uma forma mais interessante?",
        guidanceMemory: "O aluno envolve-se mais quando o quotidiano romano é usado como porta de entrada para a explicação.",
        guidanceEpisode: "O tutor tinha prometido retomar termas e estradas romanas porque esse foi o tema em que o aluno mostrou mais curiosidade.",
        strength: "Liga-se bem a exemplos do dia a dia.",
        difficulty: "Tem dificuldade em ligar detalhes concretos ao quadro histórico geral.",
        summary: "Aluno que aprende melhor com exemplos concretos e com ligação ao quotidiano.",
    },
    {
        title: "Revolução Industrial",
        topicLabel: "Revolução Industrial",
        contextChunk: "A Revolução Industrial transformou produção, trabalho, cidades e relações sociais, não se limitando ao aparecimento de máquinas.",
        misconceptionQuestion: "Pode explicar porque é que a Revolução Industrial não mudou só as fábricas?",
        misconceptionMemory: "O aluno reduz a Revolução Industrial às máquinas e esquece mudanças sociais e urbanas.",
        misconceptionEpisode: "Numa sessão anterior, o aluno descreveu a industrialização quase só como inovação técnica e ignorou trabalho, cidades e sociedade.",
        guidanceQuestion: "Ajude-me a escrever uma resposta melhor sobre a Revolução Industrial.",
        guidanceMemory: "O aluno quer respostas mais completas sobre mudanças no trabalho e nas cidades, mas perde-se se a explicação não tiver sequência clara.",
        guidanceEpisode: "O tutor tinha dito que voltaria à industrialização com uma sequência 'produção, trabalho, cidade, sociedade'.",
        strength: "Compreende melhor com exemplos do quotidiano.",
        difficulty: "Tem dificuldade em organizar consequências sociais em sequência.",
        summary: "Aluno de nível intermédio que beneficia de estrutura sequencial e exemplos sociais concretos.",
    },
    {
        title: "Reconquista",
        topicLabel: "Reconquista",
        contextChunk: "A Reconquista foi um processo de avanço dos reinos cristãos na Península Ibérica, distinto das Cruzadas no Oriente.",
        misconceptionQuestion: "Pode lembrar-me por que razão a Reconquista não é a mesma coisa que as Cruzadas?",
        misconceptionMemory: "O aluno mistura Reconquista e Cruzadas sempre que aparecem guerras religiosas medievais.",
        misconceptionEpisode: "Noutra conversa, o aluno tratou Reconquista e Cruzadas como se fossem um único fenómeno religioso e militar.",
        guidanceQuestion: "Ajude-me a responder melhor a uma pergunta aberta sobre a Reconquista.",
        guidanceMemory: "O aluno quer respostas abertas mais estruturadas quando o tema envolve geografia e conflito político.",
        guidanceEpisode: "O tutor tinha prometido regressar à Reconquista com um mapa simples dos reinos cristãos.",
        strength: "Segue melhor mudanças territoriais com mapas e comparações curtas.",
        difficulty: "Confunde processos medievais que partilham linguagem religiosa.",
        summary: "Aluno com dificuldade em distinguir processos históricos medievais semelhantes.",
    },
    {
        title: "Primeira Guerra Mundial",
        topicLabel: "Primeira Guerra Mundial",
        contextChunk: "A Primeira Guerra Mundial teve causas de longo prazo, como rivalidades, alianças e militarismo, e um detonador imediato em Sarajevo.",
        misconceptionQuestion: "Pode explicar-me por que motivo a guerra não começou só porque o arquiduque morreu?",
        misconceptionMemory: "O aluno trata Sarajevo como causa única e esquece rivalidades e alianças anteriores.",
        misconceptionEpisode: "Numa conversa anterior, o aluno respondeu à pergunta sobre causas da guerra como se apenas o atentado explicasse o conflito.",
        guidanceQuestion: "Pode ajudar-me a organizar uma resposta melhor sobre as causas da Primeira Guerra Mundial?",
        guidanceMemory: "O aluno melhora quando as causas são divididas entre longo prazo e curto prazo.",
        guidanceEpisode: "O tutor tinha prometido regressar às causas da guerra com uma divisão explícita entre contexto de fundo e detonador imediato.",
        strength: "Consegue seguir cadeias causais quando há dois níveis bem marcados.",
        difficulty: "Tem dificuldade em separar causa imediata e causas estruturais.",
        summary: "Aluno que precisa de estrutura causal muito explícita para não reduzir explicações a um único fator.",
    },
    {
        title: "Implantação da República",
        topicLabel: "Implantação da República",
        contextChunk: "A implantação da República em 1910 marcou o fim da monarquia em Portugal e não o seu regresso.",
        misconceptionQuestion: "Pode explicar outra vez por que razão a República não trouxe o rei de volta?",
        misconceptionMemory: "O aluno confunde a implantação da República com um possível regresso da monarquia.",
        misconceptionEpisode: "Noutra sessão, o aluno falou da República como se esta tivesse restaurado a monarquia, revelando fragilidade na cronologia política.",
        guidanceQuestion: "Ajude-me a organizar melhor uma resposta sobre a implantação da República.",
        guidanceMemory: "O aluno quer respostas cronológicas simples com antes, mudança e consequência.",
        guidanceEpisode: "O tutor tinha combinado regressar a 1910 com uma linha do tempo curta para consolidar a cronologia política.",
        strength: "Recorda melhor quando a cronologia é apresentada em três momentos.",
        difficulty: "Perde-se facilmente na sucessão de regimes políticos.",
        summary: "Aluno com dificuldades de cronologia contemporânea, que precisa de sequências temporais simples.",
    },
    {
        title: "Peste Negra",
        topicLabel: "Peste Negra",
        contextChunk: "A Peste Negra teve efeitos demográficos, económicos e sociais, incluindo quebra populacional e mudanças no trabalho.",
        misconceptionQuestion: "Pode explicar por que motivo a Peste Negra não foi só uma crise de saúde?",
        misconceptionMemory: "O aluno reduz a Peste Negra à mortalidade e esquece efeitos sociais e económicos.",
        misconceptionEpisode: "Numa conversa anterior, o aluno falou da Peste Negra apenas como epidemia, sem ligar o tema ao trabalho e à sociedade.",
        guidanceQuestion: "Ajude-me a responder melhor sobre as consequências da Peste Negra.",
        guidanceMemory: "O aluno quer respostas mais completas sobre consequências históricas, mas precisa de exemplos concretos.",
        guidanceEpisode: "O tutor tinha prometido regressar às consequências da Peste Negra com um esquema antes/depois.",
        strength: "Percebe melhor mudanças históricas quando vê contraste entre antes e depois.",
        difficulty: "Tem dificuldade em ligar demografia, economia e sociedade na mesma explicação.",
        summary: "Aluno que beneficia de explicações por contraste e de exemplos de consequência histórica.",
    },
];

function buildMessages(topicTitle: string, variant: "misconception" | "guidance"): MessageInput[] {
    if (variant === "misconception") {
        return [
            {
                senderType: "student",
                content: `Estou a rever ${topicTitle} e continuo confuso.`,
            },
            {
                senderType: "tutor",
                content: "Vamos voltar ao essencial e separar as ideias com calma.",
            },
        ];
    }

    return [
        {
            senderType: "student",
            content: `Quero melhorar as minhas respostas sobre ${topicTitle}.`,
        },
        {
            senderType: "tutor",
            content: "Podemos organizar isso melhor e retomar o ponto principal.",
        },
    ];
}

function buildProfile(topic: TopicTemplate, variant: "misconception" | "guidance"): ProfileInput {
    if (variant === "misconception") {
        return {
            globalLevel: 2,
            confidence: 39,
            topicLevels: {
                [topic.topicLabel]: 2,
            },
            strengths: [topic.strength],
            difficulties: [topic.difficulty],
            preferedStyle: "direct",
            preferedDetail: "medium",
            preferedTone: "encouraging",
            summary: topic.summary,
        };
    }

    return {
        globalLevel: 3,
        confidence: 47,
        topicLevels: {
            [topic.topicLabel]: 3,
        },
        strengths: [topic.strength],
        difficulties: [topic.difficulty],
        preferedStyle: "direct",
        preferedDetail: "long",
        preferedTone: "neutral",
        summary: `${topic.summary} Também quer melhorar a estrutura das respostas escritas.`,
    };
}

function buildExtraCases(startId: number): ExplanationAblationCase[] {
    const cases: ExplanationAblationCase[] = [];
    let currentId = startId;

    for (const topic of TOPICS) {
        cases.push({
            id: currentId++,
            profile: buildProfile(topic, "misconception"),
            question: topic.misconceptionQuestion,
            messages: buildMessages(topic.title, "misconception"),
            contextChunks: [topic.contextChunk],
            relevantMemories: [topic.misconceptionMemory],
            relevantEpisodes: [topic.misconceptionEpisode],
            weakBaselineMemories: [
                `O aluno já mostrou dificuldades gerais neste tema e beneficia de explicações simples.`,
            ],
            weakBaselineEpisodes: [
                `Numa conversa anterior, o aluno referiu este tema, mas sem uma dificuldade específica isolada.`,
            ],
        });

        cases.push({
            id: currentId++,
            profile: buildProfile(topic, "guidance"),
            question: topic.guidanceQuestion,
            messages: buildMessages(topic.title, "guidance"),
            contextChunks: [topic.contextChunk],
            relevantMemories: [topic.guidanceMemory],
            relevantEpisodes: [topic.guidanceEpisode],
            weakBaselineMemories: [
                `O aluno gosta de explicações mais organizadas quando estuda este tema.`,
            ],
            weakBaselineEpisodes: [
                `O tutor já tinha falado deste tema com o aluno, mas sem deixar uma orientação muito específica.`,
            ],
        });
    }

    return cases;
}

const extraCases = buildExtraCases(normalizedLegacyCases.length + 1);

const ablationCases: ExplanationAblationCase[] = [
    ...normalizedLegacyCases,
    ...extraCases,
];

export default ablationCases;
