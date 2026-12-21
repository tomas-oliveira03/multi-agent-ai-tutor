import "dotenv/config";
import { promises as fs } from "fs";
import path from "path";

import QuestionAnalyzerAgent from "@/agents/QuestionAnalyzerAgent";
import {
    QuestionAnswer,
    QuestionType,
} from "@/helpers/types";

interface QuestionAnalyzerQuestionInput {
    topic: string;
    type: QuestionType;
    content: string;
    answer: QuestionAnswer;
    source: string;
}

interface QuestionAnalyzerExpected {
    bloomLevel: string;
    difficultyLevel: number;
}

interface QuestionAnalyzerCase {
    id: number;
    description: string;
    question: QuestionAnalyzerQuestionInput;
    expected: QuestionAnalyzerExpected;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAnalyzerAgent/inputs/gold-standard.json");
const OUTPUT_FILE_NAME = "gpt-4o.csv";
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAnalyzerAgent/outputs", OUTPUT_FILE_NAME);

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

async function loadDataset(datasetPath: string): Promise<QuestionAnalyzerCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Question analyzer gold dataset must be a JSON array.");
    }

    return parsedDataset as QuestionAnalyzerCase[];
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

    await fs.writeFile(outputPath, "id,predicted_bloom_level,predicted_difficulty_level,time_taken_ms\n", "utf8");
}

async function appendResult(
    outputPath: string,
    id: number,
    predictedBloomLevel: string,
    predictedDifficultyLevel: number | string,
    timeTakenMs: number,
): Promise<void> {
    await fs.appendFile(
        outputPath,
        `${id},${predictedBloomLevel},${predictedDifficultyLevel},${timeTakenMs}\n`,
        "utf8",
    );
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    await ensureCsvHeader(outputPath);

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const prediction = await QuestionAnalyzerAgent.generate(testCase.question);
            const timeTakenMs = Date.now() - startedAt;

            await appendResult(
                outputPath,
                testCase.id,
                prediction.bloomLevel,
                prediction.difficultyLevel,
                timeTakenMs,
            );

            console.log(
                `Appended case ${testCase.id}: ${prediction.bloomLevel}, ${prediction.difficultyLevel} (${timeTakenMs} ms)`,
            );
        } catch (error) {
            const timeTakenMs = Date.now() - startedAt;
            console.error(`Failed case ${testCase.id}`, error);
            await appendResult(outputPath, testCase.id, "error", "error", timeTakenMs);
        }
    }

    console.log(`Finished. Results appended to ${outputPath}`);
}

run().catch((error) => {
    console.error("Question analyzer evaluation failed.", error);
    process.exitCode = 1;
});
