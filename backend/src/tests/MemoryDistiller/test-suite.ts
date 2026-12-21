import "dotenv/config";
import { promises as fs } from "fs";
import path from "path";

import { b, ChatRole } from "@/baml/baml_client";
import type { MemoryEpisodeSummary } from "@/baml/baml_client";
import { SenderType } from "@/helpers/types";

interface MemoryDistillerMessageInput {
    senderType: string;
    content: string;
}

interface MemoryDistillerCase {
    id: number;
    description: string;
    profileSummary?: string;
    messages: MemoryDistillerMessageInput[];
}

interface MemoryDistillerResult {
    id: number;
    summary_short: string | "error";
    summary_long: string | null;
    theme_key: string | null;
    theme_label: string | null;
    importance: number | "error";
    confidence: number | "error";
    memory_items: MemoryEpisodeSummary["memory_items"] | null;
    time_taken: number;
    error?: string;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/MemoryDistiller/inputs/episodes.json");
const OUTPUT_FILE_NAME = "gpt-4o.json";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/MemoryDistiller/outputs", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function parseSenderType(senderType: string): ChatRole {
    if (senderType === SenderType.STUDENT) {
        return ChatRole.Student;
    }

    if (senderType === SenderType.TUTOR) {
        return ChatRole.Tutor;
    }

    throw new Error(`Unsupported senderType: ${senderType}`);
}

async function loadDataset(datasetPath: string): Promise<MemoryDistillerCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Memory distiller dataset must be a JSON array.");
    }

    return parsedDataset as MemoryDistillerCase[];
}

async function writeResults(outputPath: string, results: MemoryDistillerResult[]): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(results, null, 2)}\n`, "utf8");
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const results: MemoryDistillerResult[] = [];

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const response = await b.MemoryDistillerRequest({
                chatHistory: testCase.messages.map((message) => ({
                    role: parseSenderType(message.senderType),
                    content: message.content,
                })),
                profile_summary: testCase.profileSummary ?? null,
            });
            const timeTaken = Date.now() - startedAt;

            results.push({
                id: testCase.id,
                summary_short: response.summary_short,
                summary_long: response.summary_long ?? null,
                theme_key: response.theme_key,
                theme_label: response.theme_label,
                importance: response.importance,
                confidence: response.confidence,
                memory_items: response.memory_items ?? [],
                time_taken: timeTaken,
            });

            console.log(`Generated distillation for case ${testCase.id} (${timeTaken} ms)`);
        } catch (error) {
            const timeTaken = Date.now() - startedAt;
            const message = error instanceof Error ? error.message : String(error);

            console.error(`Failed case ${testCase.id}`, error);
            results.push({
                id: testCase.id,
                summary_short: "error",
                summary_long: null,
                theme_key: null,
                theme_label: null,
                importance: "error",
                confidence: "error",
                memory_items: null,
                time_taken: timeTaken,
                error: message,
            });
        }
    }

    await writeResults(outputPath, results);
    console.log(`Finished. Results written to ${outputPath}`);
}

run().catch((error) => {
    console.error("Memory distiller evaluation failed.", error);
    process.exitCode = 1;
});
