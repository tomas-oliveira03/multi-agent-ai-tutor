import { promises as fs } from "fs";
import path from "path";

import QuestionSelectorAgent from "@/agents/QuestionSelectorAgent";
import { Message } from "@/db/entities/Message";
import {
    QuestionSelectorResult,
    SenderType,
} from "@/helpers/types";

interface QuestionSelectorMessageInput {
    senderType: string;
    content: string;
}

interface QuestionSelectorCase {
    id: number;
    description: string;
    existingQuestionsForTopics: string[];
    messages: QuestionSelectorMessageInput[];
    expected: QuestionSelectorResult;
}

interface QuestionSelectorResultRow {
    id: number;
    topicStatus: QuestionSelectorResult["topicStatus"] | "error";
    topics: string[] | null;
    typeStatus: QuestionSelectorResult["typeStatus"] | "error";
    types: QuestionSelectorResult["types"];
    time_taken: number;
    error?: string;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionSelectorAgent/inputs/gold-standard.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionSelectorAgent/outputs", OUTPUT_FILE_NAME);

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

function toMessageHistory(messages: QuestionSelectorMessageInput[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `question-selector-eval-${caseId}-${index + 1}`,
        chatId: `question-selector-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<QuestionSelectorCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Question selector gold dataset must be a JSON array.");
    }

    return parsedDataset as QuestionSelectorCase[];
}

async function writeResults(outputPath: string, results: QuestionSelectorResultRow[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: QuestionSelectorResultRow[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const result = await QuestionSelectorAgent.generate(chatHistory, testCase.existingQuestionsForTopics);
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                topicStatus: result.topicStatus,
                topics: result.topics,
                typeStatus: result.typeStatus,
                types: result.types,
                time_taken: timeTaken,
            });

            console.log(`Generated result for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            const message = error instanceof Error ? error.message : String(error);

            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                topicStatus: "error",
                topics: null,
                typeStatus: "error",
                types: null,
                time_taken: timeTaken,
                error: message,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Question selector evaluation failed.", error);
    process.exitCode = 1;
});
