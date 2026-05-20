import { promises as fs } from "fs";
import path from "path";

import OrchestratorAgent from "@/agents/OrchestratorAgent";
import { Message } from "@/db/entities/Message";
import { SenderType } from "@/helpers/types";

interface OrchestratorGoldMessage {
    senderType: string;
    content: string;
}

interface OrchestratorGoldCase {
    id: number;
    messages: OrchestratorGoldMessage[];
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/OrchestratorAgent/inputs/orchestrator-gold.json");
const OUTPUT_FILE_NAME = "ministral-3:14b.csv";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/OrchestratorAgent/outputs", OUTPUT_FILE_NAME);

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

function toMessageHistory(messages: OrchestratorGoldMessage[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `orchestrator-eval-${caseId}-${index + 1}`,
        chatId: `orchestrator-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<OrchestratorGoldCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Orchestrator gold dataset must be a JSON array.");
    }

    return parsedDataset as OrchestratorGoldCase[];
}

async function ensureCsvHeader(outputPath: string): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });

    try {
        const existingContent = await fs.readFile(outputPath, "utf8");

        if (existingContent.length > 0) {
            return;
        }
    } catch (error) {
        const nodeError = error as NodeJS.ErrnoException;
        if (nodeError.code !== "ENOENT") {
            throw error;
        }
    }

    await fs.writeFile(outputPath, "id,result,time_taken_ms\n", "utf8");
}

async function appendResult(outputPath: string, id: number, result: string, timeTakenMs: number): Promise<void> {
    await fs.appendFile(outputPath, `${id},${result},${timeTakenMs}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    await ensureCsvHeader(outputPath);

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const chatHistory = toMessageHistory(testCase.messages, testCase.id);
            const result = await OrchestratorAgent.generate(chatHistory);
            const timeTakenMs = Date.now() - startedAt;

            await appendResult(outputPath, testCase.id, result, timeTakenMs);
            console.log(`Appended case ${testCase.id}: ${result} (${timeTakenMs} ms)`);
        } catch (error) {
            const timeTakenMs = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            await appendResult(outputPath, testCase.id, "error", timeTakenMs);
        }
    }

    console.log(`Finished. Results appended to ${outputPath}`);
}

run().catch((error) => {
    console.error("Orchestrator evaluation failed.", error);
    process.exitCode = 1;
});
