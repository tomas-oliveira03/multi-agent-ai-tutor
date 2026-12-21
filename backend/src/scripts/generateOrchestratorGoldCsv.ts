import { promises as fs } from "fs";
import path from "path";

interface OrchestratorGoldCase {
    id: number;
    goldLabel: string;
    contextRequired: boolean;
}

const DEFAULT_INPUT_PATH = path.resolve(process.cwd(), "src/tests/inputs/orchestrator-gold.json");
const DEFAULT_OUTPUT_PATH = path.resolve(process.cwd(), "src/tests/inputs/orchestrator-gold.csv");

function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

function escapeCsvValue(value: string | number | boolean): string {
    const normalizedValue = String(value);

    if (!/[",\n]/.test(normalizedValue)) {
        return normalizedValue;
    }

    return `"${normalizedValue.replace(/"/g, "\"\"")}"`;
}

async function loadDataset(datasetPath: string): Promise<OrchestratorGoldCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Orchestrator gold dataset must be a JSON array.");
    }

    return parsedDataset as OrchestratorGoldCase[];
}

function toCsv(dataset: OrchestratorGoldCase[]): string {
    const lines = dataset.map((testCase) => {
        if (typeof testCase.id !== "number" || Number.isNaN(testCase.id)) {
            throw new Error("Each case must have a numeric id.");
        }

        if (typeof testCase.goldLabel !== "string" || testCase.goldLabel.length === 0) {
            throw new Error(`Case ${testCase.id} must have a non-empty goldLabel.`);
        }

        if (typeof testCase.contextRequired !== "boolean") {
            throw new Error(`Case ${testCase.id} must have a boolean contextRequired.`);
        }

        return [
            escapeCsvValue(testCase.id),
            escapeCsvValue(testCase.goldLabel),
            escapeCsvValue(testCase.contextRequired),
        ].join(",");
    });

    return `id,label,contextRequired\n${lines.join("\n")}\n`;
}

async function run(): Promise<void> {
    const inputPath = resolveCliPath(process.argv[2], DEFAULT_INPUT_PATH);
    const outputPath = resolveCliPath(process.argv[3], DEFAULT_OUTPUT_PATH);

    const dataset = await loadDataset(inputPath);
    const csv = toCsv(dataset);

    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, csv, "utf8");

    console.log(`Generated ${dataset.length} rows at ${outputPath}`);
}

run().catch((error) => {
    console.error("Failed to generate orchestrator gold CSV.", error);
    process.exitCode = 1;
});
