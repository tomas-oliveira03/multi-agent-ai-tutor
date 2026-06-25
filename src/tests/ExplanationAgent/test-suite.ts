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
}

interface ExplanationAgentResult {
    id: number;
    response: string;
    time_taken: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/ExplanationAgent/inputs/explanations.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/ExplanationAgent/outputs/", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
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
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Explanation agent dataset must be a JSON array.");
    }

    return parsedDataset as ExplanationAgentCase[];
}

async function writeResults(outputPath: string, results: ExplanationAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: ExplanationAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const profile = toProfile(testCase.profile, testCase.id);
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const response = await ExplanationAgent.generate(
                profile,
                testCase.question,
                testCase.contextChunks,
                chatHistory,
                testCase.relevantMemories,
                testCase.relevantEpisodes,
            );
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                response,
                time_taken: timeTaken,
            });

            console.log(`Generated response for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                response: "error",
                time_taken: timeTaken,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Explanation agent evaluation failed.", error);
    process.exitCode = 1;
});
