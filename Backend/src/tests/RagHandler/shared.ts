import { promises as fs } from "fs";
import path from "path";

export interface HistoryChunk {
    chunk_id: string;
    source: string;
    hierarchy_level: number;
    word_count: number;
    text: string;
}

export interface RagHandlerCase {
    id: number;
    description: string;
    query: string;
    topic: string;
    supportable: boolean;
    relevantChunkIds: string[];
    acceptableChunkIds: string[];
    nearbyIrrelevantChunkIds: string[];
    notes: string;
}

export interface RetrievalChunkResult {
    rank: number;
    chunk_id: string;
    source: string | null;
    score: number | null;
    text: string;
    is_relevant: boolean;
    is_acceptable: boolean;
    is_nearby_irrelevant: boolean;
}

export interface RetrievalCaseResult {
    id: number;
    query: string;
    topic: string;
    supportable: boolean;
    returned_chunk_count: number;
    precision_at_1: number;
    precision_at_3: number;
    precision_at_5: number;
    recall_at_5: number | null;
    reciprocal_rank: number | null;
    support_hit: boolean;
    time_taken: number;
    retrieved_chunks: RetrievalChunkResult[];
    error?: string;
}

export interface RetrievalAggregateMetrics {
    case_count: number;
    supportable_case_count: number;
    unsupported_case_count: number;
    mean_precision_at_1: number;
    mean_precision_at_3: number;
    mean_precision_at_5: number;
    mean_recall_at_5: number | null;
    mean_mrr: number | null;
    support_hit_rate: number | null;
    unsupported_empty_rate: number | null;
    average_returned_chunk_count: number;
    error_count: number;
}

export interface RetrievalRunOutput {
    run_type: "raghandler_retrieval_eval";
    system_name: string;
    generated_at: string;
    config: Record<string, unknown>;
    aggregate: RetrievalAggregateMetrics;
    results: RetrievalCaseResult[];
}

export interface RetrievalSuiteOutput {
    run_type: "raghandler_retrieval_suite";
    generated_at: string;
    systems: RetrievalRunOutput[];
}

export const DEFAULT_DATASET_PATH = path.resolve(
    process.cwd(),
    "src/tests/RagHandler/inputs/queries.json",
);
export const DEFAULT_OUTPUTS_PATH = path.resolve(
    process.cwd(),
    "src/tests/RagHandler/outputs",
);
export const DEFAULT_RESULTS_PATH = path.resolve(
    process.cwd(),
    "src/tests/RagHandler/outputs/results.json",
);
export const DEFAULT_SUMMARY_PATH = path.resolve(
    process.cwd(),
    "src/tests/RagHandler/outputs/summary.json",
);
export const HISTORY_CHUNKS_PATH = path.resolve(
    process.cwd(),
    "docs/history-chunks.json",
);
export const DEFAULT_TOP_K = 5;

export function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

export async function loadDataset(datasetPath: string): Promise<RagHandlerCase[]> {
    const rawDataset = await fs.readFile(datasetPath, "utf8");
    const parsedDataset: unknown = JSON.parse(rawDataset);

    if (!Array.isArray(parsedDataset)) {
        throw new Error("RagHandler dataset must be a JSON array.");
    }

    return parsedDataset as RagHandlerCase[];
}

export async function loadHistoryChunks(chunksPath = HISTORY_CHUNKS_PATH): Promise<HistoryChunk[]> {
    const rawChunks = await fs.readFile(chunksPath, "utf8");
    const parsedChunks: unknown = JSON.parse(rawChunks);

    if (!Array.isArray(parsedChunks)) {
        throw new Error("History chunks file must be a JSON array.");
    }

    return parsedChunks as HistoryChunk[];
}

export async function writeJson(outputPath: string, data: unknown): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
    const chunks: T[][] = [];

    for (let index = 0; index < items.length; index += chunkSize) {
        chunks.push(items.slice(index, index + chunkSize));
    }

    return chunks;
}

export function validateDataset(dataset: RagHandlerCase[], historyChunks: HistoryChunk[]): void {
    const knownChunkIds = new Set(historyChunks.map((chunk) => chunk.chunk_id));
    const seenCaseIds = new Set<number>();

    for (const testCase of dataset) {
        if (seenCaseIds.has(testCase.id)) {
            throw new Error(`Duplicate RagHandler case id ${testCase.id}.`);
        }
        seenCaseIds.add(testCase.id);

        if (!testCase.supportable && testCase.relevantChunkIds.length > 0) {
            throw new Error(
                `Unsupported case ${testCase.id} must not define relevantChunkIds.`,
            );
        }

        const relevantSet = new Set(testCase.relevantChunkIds);
        const acceptableSet = new Set(testCase.acceptableChunkIds);
        const nearbySet = new Set(testCase.nearbyIrrelevantChunkIds);

        for (const chunkId of relevantSet) {
            if (!knownChunkIds.has(chunkId)) {
                throw new Error(`Unknown relevant chunk id '${chunkId}' in case ${testCase.id}.`);
            }
            if (nearbySet.has(chunkId)) {
                throw new Error(
                    `Chunk id '${chunkId}' cannot be both relevant and nearby irrelevant in case ${testCase.id}.`,
                );
            }
        }

        for (const chunkId of acceptableSet) {
            if (!knownChunkIds.has(chunkId)) {
                throw new Error(`Unknown acceptable chunk id '${chunkId}' in case ${testCase.id}.`);
            }
            if (relevantSet.has(chunkId)) {
                throw new Error(
                    `Chunk id '${chunkId}' cannot be both relevant and acceptable in case ${testCase.id}.`,
                );
            }
            if (nearbySet.has(chunkId)) {
                throw new Error(
                    `Chunk id '${chunkId}' cannot be both acceptable and nearby irrelevant in case ${testCase.id}.`,
                );
            }
        }

        for (const chunkId of nearbySet) {
            if (!knownChunkIds.has(chunkId)) {
                throw new Error(
                    `Unknown nearbyIrrelevant chunk id '${chunkId}' in case ${testCase.id}.`,
                );
            }
        }
    }
}

export function toRetrievedChunkResult(
    chunks: Array<{
        chunkId: string;
        source: string | null;
        score: number | null;
        text: string;
    }>,
    testCase: RagHandlerCase,
): RetrievalChunkResult[] {
    const relevantSet = new Set(testCase.relevantChunkIds);
    const acceptableSet = new Set(testCase.acceptableChunkIds);
    const nearbySet = new Set(testCase.nearbyIrrelevantChunkIds);

    return chunks.map((chunk, index) => ({
        rank: index + 1,
        chunk_id: chunk.chunkId,
        source: chunk.source,
        score: chunk.score,
        text: chunk.text,
        is_relevant: relevantSet.has(chunk.chunkId),
        is_acceptable: acceptableSet.has(chunk.chunkId),
        is_nearby_irrelevant: nearbySet.has(chunk.chunkId),
    }));
}

export function buildCaseResult(
    testCase: RagHandlerCase,
    retrievedChunks: RetrievalChunkResult[],
    timeTaken: number,
    error?: string,
): RetrievalCaseResult {
    const relevantPool = new Set([
        ...testCase.relevantChunkIds,
        ...testCase.acceptableChunkIds,
    ]);
    const supportSet = new Set(testCase.relevantChunkIds);
    const hitFlags = retrievedChunks.map((chunk) => relevantPool.has(chunk.chunk_id));
    const hitCountAt = (k: number) => hitFlags.slice(0, k).filter(Boolean).length;
    const relevantPoolSize = relevantPool.size;
    const firstHitIndex = hitFlags.findIndex(Boolean);
    const supportHit = retrievedChunks.some((chunk) => supportSet.has(chunk.chunk_id));

    return {
        id: testCase.id,
        query: testCase.query,
        topic: testCase.topic,
        supportable: testCase.supportable,
        returned_chunk_count: retrievedChunks.length,
        precision_at_1: hitCountAt(1) / 1,
        precision_at_3: hitCountAt(3) / 3,
        precision_at_5: hitCountAt(5) / 5,
        recall_at_5: relevantPoolSize > 0 ? hitCountAt(5) / relevantPoolSize : null,
        reciprocal_rank: relevantPoolSize > 0
            ? (firstHitIndex >= 0 ? 1 / (firstHitIndex + 1) : 0)
            : null,
        support_hit: supportHit,
        time_taken: timeTaken,
        retrieved_chunks: retrievedChunks,
        ...(error ? { error } : {}),
    };
}

export function buildAggregateMetrics(results: RetrievalCaseResult[]): RetrievalAggregateMetrics {
    const supportableResults = results.filter((result) => result.supportable);
    const unsupportedResults = results.filter((result) => !result.supportable);
    const recallValues = results
        .map((result) => result.recall_at_5)
        .filter((value): value is number => value !== null);
    const reciprocalRankValues = results
        .map((result) => result.reciprocal_rank)
        .filter((value): value is number => value !== null);
    const supportHitValues = supportableResults.map((result) => result.support_hit ? 1 : 0);
    const unsupportedEmptyValues = unsupportedResults.map((result) => (
        result.returned_chunk_count === 0 ? 1 : 0
    ));

    return {
        case_count: results.length,
        supportable_case_count: supportableResults.length,
        unsupported_case_count: unsupportedResults.length,
        mean_precision_at_1: average(results.map((result) => result.precision_at_1)),
        mean_precision_at_3: average(results.map((result) => result.precision_at_3)),
        mean_precision_at_5: average(results.map((result) => result.precision_at_5)),
        mean_recall_at_5: recallValues.length > 0 ? average(recallValues) : null,
        mean_mrr: reciprocalRankValues.length > 0 ? average(reciprocalRankValues) : null,
        support_hit_rate: supportHitValues.length > 0 ? average(supportHitValues) : null,
        unsupported_empty_rate: unsupportedEmptyValues.length > 0
            ? average(unsupportedEmptyValues)
            : null,
        average_returned_chunk_count: average(results.map((result) => result.returned_chunk_count)),
        error_count: results.filter((result) => Boolean(result.error)).length,
    };
}

function average(values: number[]): number {
    if (values.length === 0) {
        return 0;
    }

    const total = values.reduce((sum, value) => sum + value, 0);
    return total / values.length;
}
