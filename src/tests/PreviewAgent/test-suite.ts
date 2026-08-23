import { promises as fs } from "fs";
import path from "path";

import PreviewAgent from "@/agents/PreviewAgent";
import { Message } from "@/db/entities/Message";
import { SenderType } from "@/helpers/types";

interface PreviewAgentMessage {
    senderType: string;
    content: string;
}

interface PreviewAgentCase {
    id: number;
    messages: PreviewAgentMessage[];
}

interface PreviewAgentResult {
    id: number;
    response: string;
    time_taken: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/PreviewAgent/inputs/conversations.json");
const OUTPUT_FILE_NAME = "gpt-4.1-nano.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/PreviewAgent/outputs", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    return cliValue ? path.resolve(process.cwd(), cliValue) : fallbackPath;
}

function parseSenderType(senderType: string): SenderType {
    if (senderType === SenderType.STUDENT || senderType === SenderType.TUTOR) {
        return senderType;
    }

    throw new Error(`Unsupported senderType: ${senderType}`);
}

function toMessageHistory(messages: PreviewAgentMessage[], caseId: number): Message[] {
    return messages.map((message, index) => Object.assign(new Message(), {
        id: `preview-eval-${caseId}-${index + 1}`,
        chatId: `preview-eval-${caseId}`,
        senderType: parseSenderType(message.senderType),
        content: message.content,
        createdAt: new Date(index),
    }));
}

async function loadDataset(datasetPath: string): Promise<PreviewAgentCase[]> {
    const parsedDataset: unknown = JSON.parse(await fs.readFile(datasetPath, "utf8"));
    if (!Array.isArray(parsedDataset)) {
        throw new Error("Preview agent dataset must be a JSON array.");
    }

    return parsedDataset as PreviewAgentCase[];
}

async function writeResults(outputPath: string, results: PreviewAgentResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);
    const dataset = await loadDataset(datasetPath);
    const results: PreviewAgentResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const response = await PreviewAgent.generate(toMessageHistory(testCase.messages, testCase.id));
            const timeTaken = Date.now() - startedAt;
            results.push({ id: testCase.id, response, time_taken: timeTaken });
            console.log(`Generated response for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            results.push({ id: testCase.id, response: "error", time_taken: timeTaken });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Preview agent evaluation failed.", error);
    process.exitCode = 1;
});
