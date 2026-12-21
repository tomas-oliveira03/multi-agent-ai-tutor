import path from "path";

import RagHandler, {
    QDRANT_SUBJECT_COLLECTION,
    RAG_MINIMUM_SCORE,
    RagQueryResult,
} from "@/server/services/RagHandler";

import { KeywordBaselineRanker } from "./keywordBaseline";
import {
    buildAggregateMetrics,
    buildCaseResult,
    DEFAULT_DATASET_PATH,
    DEFAULT_RESULTS_PATH,
    DEFAULT_SUMMARY_PATH,
    DEFAULT_TOP_K,
    loadDataset,
    loadHistoryChunks,
    RagHandlerCase,
    RetrievalRunOutput,
    RetrievalSuiteOutput,
    toRetrievedChunkResult,
    validateDataset,
    writeJson,
} from "./shared";

interface EvaluationSystemConfig {
    name: string;
    source: "raghandler" | "keyword" | "empty";
    threshold?: number;
}

async function run(): Promise<void> {
    const dataset = await loadDataset(DEFAULT_DATASET_PATH);
    const historyChunks = await loadHistoryChunks();
    validateDataset(dataset, historyChunks);

    const keywordBaseline = new KeywordBaselineRanker(historyChunks);
    const ragRawResults = await fetchRagRawResults(dataset);
    const systems: EvaluationSystemConfig[] = [
        {
            name: "raghandler-default",
            source: "raghandler",
            threshold: RAG_MINIMUM_SCORE,
        },
        {
            name: "keyword-baseline",
            source: "keyword",
        },
        {
            name: "no-retrieval",
            source: "empty",
        },
    ];

    const systemOutputs: RetrievalRunOutput[] = [];
    const aggregateSummaries: Array<{
        system_name: string;
        aggregate: RetrievalRunOutput["aggregate"];
    }> = [];

    for (const system of systems) {
        const runOutput = await evaluateSystem(
            system,
            dataset,
            keywordBaseline,
            ragRawResults,
        );
        systemOutputs.push(runOutput);
        aggregateSummaries.push({
            system_name: runOutput.system_name,
            aggregate: runOutput.aggregate,
        });
    }

    const suiteOutput: RetrievalSuiteOutput = {
        run_type: "raghandler_retrieval_suite",
        generated_at: new Date().toISOString(),
        systems: systemOutputs,
    };

    await writeJson(DEFAULT_RESULTS_PATH, suiteOutput);
    console.log(`Wrote retrieval results to ${DEFAULT_RESULTS_PATH}`);

    await writeJson(DEFAULT_SUMMARY_PATH, aggregateSummaries);
    console.log(`Wrote aggregate summary to ${DEFAULT_SUMMARY_PATH}`);
}

async function fetchRagRawResults(
    dataset: RagHandlerCase[],
): Promise<Map<number, { results: RagQueryResult[]; timeTaken: number; error?: string }>> {
    const rawResults = new Map<number, { results: RagQueryResult[]; timeTaken: number; error?: string }>();
    await assertLiveRagAvailable(dataset[0]);

    for (const testCase of dataset) {
        const startedAt = Date.now();

        try {
            const results = await RagHandler.queryDetailed(
                testCase.query,
                QDRANT_SUBJECT_COLLECTION,
                {
                    limit: DEFAULT_TOP_K,
                    scoreThreshold: 0,
                },
            );

            rawResults.set(testCase.id, {
                results,
                timeTaken: Date.now() - startedAt,
            });
            console.log(`Fetched RagHandler raw results for case ${testCase.id}`);
        } catch (error) {
            const message = formatError(error);
            rawResults.set(testCase.id, {
                results: [],
                timeTaken: Date.now() - startedAt,
                error: message,
            });
            console.error(`Failed RagHandler retrieval for case ${testCase.id}: ${message}`);
        }
    }

    return rawResults;
}

async function assertLiveRagAvailable(testCase: RagHandlerCase | undefined): Promise<void> {
    if (!testCase) {
        throw new Error("RagHandler dataset is empty.");
    }

    try {
        await RagHandler.queryDetailed(
            testCase.query,
            QDRANT_SUBJECT_COLLECTION,
            {
                limit: 1,
                scoreThreshold: 0,
            },
        );
    } catch (error) {
        const message = formatError(error);
        throw new Error(
            [
                "Live RagHandler retrieval is unavailable.",
                `QDRANT_URL must point to a running Qdrant subject collection, and embeddings must be reachable.`,
                `Current failure: ${message}`,
                "If you want the full live evaluation, start Qdrant and hydrate the collection with: npm run hydrate:collection",
            ].join(" "),
        );
    }
}

async function evaluateSystem(
    system: EvaluationSystemConfig,
    dataset: RagHandlerCase[],
    keywordBaseline: KeywordBaselineRanker,
    ragRawResults: Map<number, { results: RagQueryResult[]; timeTaken: number; error?: string }>,
): Promise<RetrievalRunOutput> {
    const results = dataset.map((testCase) => {
        if (system.source === "empty") {
            return buildCaseResult(testCase, [], 0);
        }

        if (system.source === "keyword") {
            const startedAt = Date.now();
            const ranked = keywordBaseline.rank(testCase.query, DEFAULT_TOP_K);
            const retrievedChunks = toRetrievedChunkResult(
                ranked.map((chunk) => ({
                    chunkId: chunk.chunkId,
                    source: chunk.source,
                    score: chunk.score,
                    text: chunk.text,
                })),
                testCase,
            );

            return buildCaseResult(testCase, retrievedChunks, Date.now() - startedAt);
        }

        const rawResult = ragRawResults.get(testCase.id);
        if (!rawResult) {
            return buildCaseResult(
                testCase,
                [],
                0,
                `Missing raw RagHandler result for case ${testCase.id}.`,
            );
        }

        const threshold = system.threshold ?? RAG_MINIMUM_SCORE;
        const filteredResults = rawResult.results.filter((result) => result.score >= threshold);
        const retrievedChunks = toRetrievedChunkResult(
            filteredResults.map((result) => ({
                chunkId: result.chunkId,
                source: result.source,
                score: result.score,
                text: result.text,
            })),
            testCase,
        );

        return buildCaseResult(
            testCase,
            retrievedChunks,
            rawResult.timeTaken,
            rawResult.error,
        );
    });

    return {
        run_type: "raghandler_retrieval_eval",
        system_name: system.name,
        generated_at: new Date().toISOString(),
        config: {
            source: system.source,
            limit: DEFAULT_TOP_K,
            ...(system.source === "raghandler"
                ? {
                    query_collection: QDRANT_SUBJECT_COLLECTION,
                    raw_threshold: 0,
                    threshold: system.threshold ?? RAG_MINIMUM_SCORE,
                }
                : {}),
        },
        aggregate: buildAggregateMetrics(results),
        results,
    };
}

run().catch((error) => {
    console.error("RagHandler evaluation failed.", error);
    process.exitCode = 1;
});

function formatError(error: unknown): string {
    if (!(error instanceof Error)) {
        return String(error);
    }

    const parts = [error.message];
    let cause: unknown = error.cause;

    while (cause) {
        if (cause instanceof Error) {
            parts.push(cause.message);
            cause = cause.cause;
            continue;
        }

        if (typeof cause === "object") {
            const shapedCause = cause as {
                code?: string;
                errno?: number;
                syscall?: string;
                address?: string;
                port?: number;
            };
            const fields = [
                shapedCause.code,
                shapedCause.errno !== undefined ? String(shapedCause.errno) : undefined,
                shapedCause.syscall,
                shapedCause.address,
                shapedCause.port !== undefined ? String(shapedCause.port) : undefined,
            ].filter(Boolean);
            if (fields.length > 0) {
                parts.push(fields.join(" "));
            }
        }

        break;
    }

    return parts.join(" | ");
}
