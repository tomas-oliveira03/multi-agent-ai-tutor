import { AppDataSource, initializeDatabase } from "@/db";
import { ProfileHistory } from "@/db/entities/ProfileHistory";
import { User } from "@/db/entities/User";
import { Detail, Style, Tone } from "@/helpers/types";

const DEFAULT_USER_ID = "63ef5e50-14cc-46bc-ac30-cf49bec5ebcf";
const HISTORY_COUNT = 20;

const strengthsByLevel = [
    ["sintaxe basica", "recordacao de vocabulario"],
    ["reconhecimento de padroes", "resolucao guiada de problemas"],
    ["exercicios autonomos", "ligacao entre conceitos"],
    ["depuracao", "analise de compromissos tecnicos"],
    ["visao sistemica", "explicacao clara de conceitos"],
];

const difficultiesByLevel = [
    ["enunciados complexos", "confianca sob pressao"],
    ["exercicios com varias etapas", "retencao de casos limite"],
    ["terminologia avancada", "gestao do tempo"],
    ["decisoes de otimizacao", "explicacao de pressupostos"],
    ["cenarios ambiguos", "equilibrio entre rapidez e rigor"],
];

const summaryTemplates = [
    "O aluno ainda esta a consolidar fundamentos, mas mostra envolvimento constante.",
    "O aluno liga conceitos nucleares com maior consistencia entre exercicios.",
    "O aluno resolve tarefas de dificuldade media com autonomia crescente.",
    "O aluno demonstra bom raciocinio e melhor correcao de erros.",
    "O aluno opera perto de um nivel avancado com desempenho estavel.",
];

function clampLevel(value: number): number {
    return Math.max(1, Math.min(5, value));
}

function getGlobalLevel(index: number): number {
    return Math.min(5, Math.floor(index / 4) + 1);
}

function createMockHistory(userId: string): Array<Omit<ProfileHistory, "id" | "user">> {
    const now = Date.now();

    return Array.from({ length: HISTORY_COUNT }, (_, index) => {
        const globalLevel = getGlobalLevel(index);
        const levelIndex = globalLevel - 1;
        const createdAt = new Date(now - (HISTORY_COUNT - index - 1) * 24 * 60 * 60 * 1000);
        const strengths = strengthsByLevel[levelIndex] ?? strengthsByLevel[strengthsByLevel.length - 1]!;
        const difficulties = difficultiesByLevel[levelIndex] ?? difficultiesByLevel[difficultiesByLevel.length - 1]!;
        const summary = summaryTemplates[levelIndex] ?? summaryTemplates[summaryTemplates.length - 1]!;

        return {
            userId,
            globalLevel,
            confidence: Math.min(95, 35 + index * 3),
            topicLevels: {
                algoritmos: clampLevel(globalLevel + (index % 2 === 0 ? 0 : 1)),
                bases_de_dados: clampLevel(globalLevel),
                backend: clampLevel(globalLevel + (index >= 12 ? 1 : 0)),
                depuracao: clampLevel(globalLevel - (index < 4 ? 0 : 1) + (index >= 16 ? 1 : 0)),
            },
            strengths,
            difficulties,
            preferedStyle: index < 8 ? Style.DIRECT : Style.SOCRATIC,
            preferedDetail: index < 6 ? Detail.MEDIUM : index < 14 ? Detail.LONG : Detail.SHORT,
            preferedTone: index < 10 ? Tone.NEUTRAL : index < 16 ? Tone.ENCOURAGING : Tone.FORMAL,
            summary: `${summary} Registo simulado ${index + 1}/${HISTORY_COUNT}.`,
            createdAt,
        };
    });
}

async function main(): Promise<void> {
    const userId = process.argv[2] ?? DEFAULT_USER_ID;

    await initializeDatabase();

    try {
        const user = await AppDataSource.getRepository(User).findOne({
            where: { id: userId },
        });

        if (!user) {
            throw new Error(`User not found: ${userId}`);
        }

        const historyEntries = createMockHistory(userId);

        await AppDataSource.transaction(async (manager) => {
            await manager.getRepository(ProfileHistory).insert(historyEntries);
        });

        console.log(`Inserted ${historyEntries.length} mock profile history rows for user ${userId}.`);
        console.log("Global level progression:", historyEntries.map((entry) => entry.globalLevel).join(", "));
    } finally {
        await AppDataSource.destroy();
    }
}

main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
});
