import "dotenv/config";
import { promises as fs } from "fs";
import path from "path";

import ExplanationAgent from "@/agents/ExplanationAgent";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { Detail, SenderType, Style, Tone } from "@/helpers/types";

interface ExplanationAgentProfileInput {
    globalLevel: number;
    confidence: number;
    topicLevels: Record<string, number>;
    strengths: string[];
    difficulties: string[];
    preferedStyle: Style;
    preferedDetail: Detail;
    preferedTone: Tone;
    summary: string;
}

interface ExplanationAgentMessageInput {
    senderType: string;
    content: string;
}

interface ExplanationAgentCase {
    id: number;
    profile: ExplanationAgentProfileInput;
    question: string;
    messages: ExplanationAgentMessageInput[];
    contextChunks: string[];
    relevantMemories: string[];
    relevantEpisodes: string[];
    weakBaselineMemories?: string[];
    weakBaselineEpisodes?: string[];
}

interface ExplanationAgentResult {
    id: number;
    variant: EvaluationVariant;
    response: string;
    time_taken: number;
}

type EvaluationVariant = "full-memory" | "no-memory" | "weak-memory" | "all";

interface CliOptions {
    datasetPath: string;
    outputPath: string;
    variant: EvaluationVariant;
    memorySensitiveOnly: boolean;
}

const DEFAULT_INPUT_PATH = path.resolve(
    process.cwd(),
    "src/tests/ExplanationAgent/inputs/explanations.json",
);
const DEFAULT_OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(
    process.cwd(),
    "src/tests/ExplanationAgent/outputs",
    DEFAULT_OUTPUT_FILE_NAME,
);
const DEFAULT_OUTPUTS_DIRECTORY = path.resolve(
    process.cwd(),
    "src/tests/ExplanationAgent/outputs",
);
const DEFAULT_OUTPUT_BASENAME = path.basename(
    DEFAULT_OUTPUT_FILE_NAME,
    path.extname(DEFAULT_OUTPUT_FILE_NAME),
);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function parseArgs(argv: string[]): CliOptions {
    const positional: string[] = [];
    let variant: EvaluationVariant = "full-memory";
    let memorySensitiveOnly = false;

    for (let index = 0; index < argv.length; index += 1) {
        const arg = argv[index];
        if (!arg) {
            continue;
        }

        if (arg === "--variant") {
            const value = argv[index + 1] as EvaluationVariant | undefined;
            if (!value) {
                throw new Error("Missing value for --variant");
            }

            if (!["full-memory", "no-memory", "weak-memory", "all"].includes(value)) {
                throw new Error(`Unsupported variant '${value}'`);
            }

            variant = value;
            index += 1;
            continue;
        }

        if (arg === "--memory-sensitive-only") {
            memorySensitiveOnly = true;
            continue;
        }

        positional.push(arg);
    }

    return {
        datasetPath: resolveCliPath(positional[0], DEFAULT_INPUT_PATH),
        outputPath: resolveCliPath(
            positional[1],
            variant === "all" ? DEFAULT_OUTPUTS_DIRECTORY : DEFAULT_OUTPUT_PATH,
        ),
        variant,
        memorySensitiveOnly,
    };
}

function filterMemorySensitiveCases(dataset: ExplanationAgentCase[]): ExplanationAgentCase[] {
    return dataset.filter((testCase) => (
        testCase.relevantMemories.length > 0
        || testCase.relevantEpisodes.length > 0
    ));
}

function parseSenderType(senderType: string): SenderType {
    if (senderType === SenderType.STUDENT) {
        return SenderType.STUDENT;
    }

    if (senderType === SenderType.TUTOR) {
        return SenderType.TUTOR;
    }

    throw new Error(`Unsupported senderType: ${senderType}`);
}

function toProfile(profile: ExplanationAgentProfileInput, caseId: number): Profile {
    return Object.assign(new Profile(), {
        id: `explanation-profile-${caseId}`,
        userId: `explanation-user-${caseId}`,
        globalLevel: profile.globalLevel,
        confidence: profile.confidence,
        topicLevels: profile.topicLevels,
        strengths: profile.strengths,
        difficulties: profile.difficulties,
        preferedStyle: profile.preferedStyle,
        preferedDetail: profile.preferedDetail,
        preferedTone: profile.preferedTone,
        summary: profile.summary,
    });
}

function toMessageHistory(messages: ExplanationAgentMessageInput[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `explanation-eval-${caseId}-${index + 1}`,
        chatId: `explanation-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<ExplanationAgentCase[]> {
    if (datasetPath.endsWith(".json")) {
        const rawDataset = await fs.readFile(datasetPath, "utf8");
        const parsedDataset: unknown = JSON.parse(rawDataset);

        if (!Array.isArray(parsedDataset)) {
            throw new Error("Explanation agent dataset must be a JSON array.");
        }

        return parsedDataset as ExplanationAgentCase[];
    }

    const resolvedPath = require.resolve(datasetPath);
    delete require.cache[resolvedPath];
    const loadedModule = require(resolvedPath) as { default?: unknown };
    const parsedDataset = loadedModule.default;

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Explanation agent dataset module must default-export an array.");
    }

    return parsedDataset as ExplanationAgentCase[];
}

async function writeResults(outputPath: string, results: ExplanationAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

function getVariantOutputPath(baseOutputPath: string, variant: Exclude<EvaluationVariant, "all">): string {
    const statsLikeDirectory = !path.extname(baseOutputPath);
    if (statsLikeDirectory) {
        return path.resolve(baseOutputPath, `${DEFAULT_OUTPUT_BASENAME}.${variant}.json`);
    }

    if (variant === "full-memory") {
        return baseOutputPath;
    }

    const directory = path.dirname(baseOutputPath);
    const extension = path.extname(baseOutputPath);
    const basename = path.basename(baseOutputPath, extension);
    return path.resolve(directory, `${basename}.${variant}${extension}`);
}

function getVariantInputs(
    testCase: ExplanationAgentCase,
    variant: Exclude<EvaluationVariant, "all">,
): {
    relevantMemories: string[];
    relevantEpisodes: string[];
} {
    if (variant === "no-memory") {
        return {
            relevantMemories: [],
            relevantEpisodes: [],
        };
    }

    if (variant === "weak-memory") {
        return {
            relevantMemories: testCase.weakBaselineMemories ?? [],
            relevantEpisodes: testCase.weakBaselineEpisodes ?? [],
        };
    }

    return {
        relevantMemories: testCase.relevantMemories,
        relevantEpisodes: testCase.relevantEpisodes,
    };
}

async function runVariant(
    dataset: ExplanationAgentCase[],
    variant: Exclude<EvaluationVariant, "all">,
    outputPath: string,
): Promise<void> {
    const results: ExplanationAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const profile = toProfile(testCase.profile, testCase.id);
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const variantInputs = getVariantInputs(testCase, variant);

            const response = await ExplanationAgent.generate(
                profile,
                testCase.question,
                testCase.contextChunks,
                chatHistory,
                variantInputs.relevantMemories,
                variantInputs.relevantEpisodes,
            );
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                variant,
                response,
                time_taken: timeTaken,
            });

            console.log(`[${variant}] Generated response for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            console.error(`[${variant}] Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                variant,
                response: "error",
                time_taken: timeTaken,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished ${variant}. Results written to ${outputPath}`);
}

async function run(): Promise<void> {
    const options = parseArgs(process.argv.slice(2));
    const loadedDataset = await loadDataset(options.datasetPath);
    const dataset = options.memorySensitiveOnly
        ? filterMemorySensitiveCases(loadedDataset)
        : loadedDataset;

    if (dataset.length === 0) {
        throw new Error("No memory-sensitive explanation cases found in the selected dataset.");
    }

    if (options.memorySensitiveOnly) {
        console.log(`Using ${dataset.length}/${loadedDataset.length} memory-sensitive cases.`);
    }

    if (options.variant === "all") {
        const outputDirectory = options.outputPath;
        for (const variant of ["full-memory", "no-memory", "weak-memory"] as const) {
            await runVariant(
                dataset,
                variant,
                getVariantOutputPath(outputDirectory, variant),
            );
        }

        return;
    }

    await runVariant(
        dataset,
        options.variant,
        getVariantOutputPath(options.outputPath, options.variant),
    );
}

run().catch((error) => {
    console.error("Explanation agent evaluation failed.", error);
    process.exitCode = 1;
});
