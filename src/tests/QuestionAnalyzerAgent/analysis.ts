import { promises as fs } from "fs";
import path from "path";

import { BloomLevel } from "@/helpers/types";

interface QuestionAnalyzerExpected {
    bloomLevel: BloomLevel;
    difficultyLevel: number;
}

interface QuestionAnalyzerCase {
    id: number;
    description: string;
    expected: QuestionAnalyzerExpected;
}

interface QuestionAnalyzerCsvRow {
    id: number;
    predictedBloomLevel: string;
    predictedDifficultyLevel: string;
    timeTakenMs: number;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAnalyzerAgent/inputs/gold-standard.json");
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/QuestionAnalyzerAgent/outputs/gpt-4o.csv");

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

async function loadCsv(outputPath: string): Promise<QuestionAnalyzerCsvRow[]> {
    const rawCsv = await fs.readFile(outputPath, "utf8");
    const lines = rawCsv.split("\n").map((line) => line.trim()).filter(Boolean);

    if (lines.length === 0) {
        throw new Error("Question analyzer CSV is empty.");
    }

    const [header, ...rows] = lines;
    if (header !== "id,predicted_bloom_level,predicted_difficulty_level,time_taken_ms") {
        throw new Error("Unexpected CSV header for question analyzer output.");
    }

    return rows.map((row) => {
        const [id, predictedBloomLevel, predictedDifficultyLevel, timeTakenMs] = row.split(",");

        if (
            id === undefined ||
            predictedBloomLevel === undefined ||
            predictedDifficultyLevel === undefined ||
            timeTakenMs === undefined
        ) {
            throw new Error(`Malformed CSV row: ${row}`);
        }

        return {
            id: Number(id),
            predictedBloomLevel,
            predictedDifficultyLevel,
            timeTakenMs: Number(timeTakenMs),
        };
    });
}

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(datasetPath);
    const predictions = await loadCsv(outputPath);
    const expectedById = new Map(dataset.map((item) => [item.id, item]));

    let bloomMatches = 0;
    let difficultyMatches = 0;
    let exactMatches = 0;
    let absoluteDifficultyError = 0;
    let validRows = 0;

    for (const row of predictions) {
        const gold = expectedById.get(row.id);
        if (!gold) {
            continue;
        }

        if (row.predictedBloomLevel === "error" || row.predictedDifficultyLevel === "error") {
            continue;
        }

        const predictedDifficulty = Number(row.predictedDifficultyLevel);
        const bloomMatch = row.predictedBloomLevel === gold.expected.bloomLevel;
        const difficultyMatch = predictedDifficulty === gold.expected.difficultyLevel;

        validRows++;
        absoluteDifficultyError += Math.abs(predictedDifficulty - gold.expected.difficultyLevel);

        if (bloomMatch) {
            bloomMatches++;
        }

        if (difficultyMatch) {
            difficultyMatches++;
        }

        if (bloomMatch && difficultyMatch) {
            exactMatches++;
        }
    }

    console.log("QuestionAnalyzerAgent analysis");
    console.log(`- Gold cases: ${dataset.length}`);
    console.log(`- Prediction rows: ${predictions.length}`);
    console.log(`- Valid rows analyzed: ${validRows}`);
    console.log(`- Bloom accuracy: ${bloomMatches}/${validRows}`);
    console.log(`- Difficulty exact accuracy: ${difficultyMatches}/${validRows}`);
    console.log(`- Full exact accuracy: ${exactMatches}/${validRows}`);
    console.log(`- Mean absolute difficulty error: ${validRows === 0 ? "n/a" : (absoluteDifficultyError / validRows).toFixed(2)}`);
}

run().catch((error) => {
    console.error("Question analyzer analysis failed.", error);
    process.exitCode = 1;
});
