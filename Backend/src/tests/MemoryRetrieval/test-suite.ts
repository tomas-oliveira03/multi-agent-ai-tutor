import "dotenv/config";

import MemoryRetrievalService, {
    RankedMemoryItemCandidate,
} from "@/server/services/MemoryRetrievalService";

import {
    BENCHMARK_REFERENCE_TIME,
    buildAggregateMetrics,
    buildCaseResult,
    buildMemoryItemCandidates,
    buildRetrievedMemoryResult,
    buildScenarioBreakdown,
    DEFAULT_DATASET_PATH,
    DEFAULT_RESULTS_PATH,
    DEFAULT_SUMMARY_PATH,
    DEFAULT_TOP_K,
    loadDataset,
    MemoryRetrievalCase,
    MemoryRetrievalRunOutput,
    MemoryRetrievalSuiteOutput,
    resolveCliPath,
    validateDataset,
    writeJson,
} from "./shared";

interface EvaluationSystemConfig {
    name: string;
    source: "current-reranked" | "pure-vector" | "recency-only" | "no-memory";
}

type BenchmarkRankedCandidate = {
    payload: RankedMemoryItemCandidate["payload"];
    vectorScore: number;
    retentionScore: number | null;
    finalScore: number | null;
};

async function run(): Promise<void> {
    const datasetPath = resolveCliPath(process.argv[2], DEFAULT_DATASET_PATH);
    const resultsPath = resolveCliPath(process.argv[3], DEFAULT_RESULTS_PATH);
    const summaryPath = resolveCliPath(process.argv[4], DEFAULT_SUMMARY_PATH);
    const dataset = await loadDataset(datasetPath);
    validateDataset(dataset);

    const referenceTime = new Date(BENCHMARK_REFERENCE_TIME);
    const systems: EvaluationSystemConfig[] = [
        { name: "current-reranked", source: "current-reranked" },
        { name: "pure-vector", source: "pure-vector" },
        { name: "recency-only", source: "recency-only" },
        { name: "no-memory", source: "no-memory" },
    ];

    const systemOutputs = await withMockedNow(referenceTime, async () => {
        const outputs: MemoryRetrievalRunOutput[] = [];

        for (const system of systems) {
            outputs.push(await evaluateSystem(system, dataset, datasetPath, referenceTime));
        }

        return outputs;
    });

    const suiteOutput: MemoryRetrievalSuiteOutput = {
        run_type: "memory_retrieval_suite",
        generated_at: new Date().toISOString(),
        reference_time: BENCHMARK_REFERENCE_TIME,
        systems: systemOutputs,
    };

    const aggregateSummaries = systemOutputs.map((output) => ({
        system_name: output.system_name,
        aggregate: output.aggregate,
        scenario_breakdown: output.scenario_breakdown,
    }));

    await writeJson(resultsPath, suiteOutput);
    console.log(`Wrote memory retrieval results to ${resultsPath}`);

    await writeJson(summaryPath, aggregateSummaries);
    console.log(`Wrote memory retrieval summary to ${summaryPath}`);
}

async function evaluateSystem(
    system: EvaluationSystemConfig,
    dataset: MemoryRetrievalCase[],
    datasetPath: string,
    referenceTime: Date,
): Promise<MemoryRetrievalRunOutput> {
    const results = dataset.map((testCase) => {
        const rankedCandidates = rankCase(system, testCase, referenceTime);
        const retrievedMemories = rankedCandidates.map((candidate, index) => (
            buildRetrievedMemoryResult(candidate, index + 1, testCase)
        ));

        console.log(`[${system.name}] evaluated case ${testCase.id}`);
        return buildCaseResult(testCase, retrievedMemories);
    });

    return {
        run_type: "memory_retrieval_eval",
        system_name: system.name,
        generated_at: new Date().toISOString(),
        config: {
            source: system.source,
            top_k: DEFAULT_TOP_K,
            dataset_path: datasetPath,
            candidate_source: "seeded-offline",
            reference_time: BENCHMARK_REFERENCE_TIME,
        },
        aggregate: buildAggregateMetrics(results),
        scenario_breakdown: buildScenarioBreakdown(results),
        results,
    };
}

function rankCase(
    system: EvaluationSystemConfig,
    testCase: MemoryRetrievalCase,
    referenceTime: Date,
): BenchmarkRankedCandidate[] {
    if (system.source === "no-memory" || testCase.query.trim().length === 0) {
        return [];
    }

    const candidates = buildMemoryItemCandidates(testCase, referenceTime);

    if (system.source === "current-reranked") {
        return MemoryRetrievalService.rankMemoryItemCandidates(candidates, DEFAULT_TOP_K)
            .map((candidate) => ({
                payload: candidate.payload,
                vectorScore: candidate.vectorScore,
                retentionScore: candidate.retentionScore,
                finalScore: candidate.finalScore,
            }));
    }

    if (system.source === "pure-vector") {
        return candidates
            .slice()
            .sort((left, right) => {
                if (right.vectorScore !== left.vectorScore) {
                    return right.vectorScore - left.vectorScore;
                }

                return left.payload.id.localeCompare(right.payload.id);
            })
            .slice(0, DEFAULT_TOP_K)
            .map((candidate) => ({
                payload: candidate.payload,
                vectorScore: candidate.vectorScore,
                retentionScore: null,
                finalScore: null,
            }));
    }

    return candidates
        .filter((candidate) => candidate.payload.archived_at === null)
        .slice()
        .sort((left, right) => {
            const leftTimestamp = Date.parse(left.payload.last_seen_at);
            const rightTimestamp = Date.parse(right.payload.last_seen_at);

            if (rightTimestamp !== leftTimestamp) {
                return rightTimestamp - leftTimestamp;
            }

            return left.payload.id.localeCompare(right.payload.id);
        })
        .slice(0, DEFAULT_TOP_K)
        .map((candidate) => ({
            payload: candidate.payload,
            vectorScore: candidate.vectorScore,
            retentionScore: null,
            finalScore: null,
        }));
}

async function withMockedNow<T>(referenceTime: Date, fn: () => Promise<T>): Promise<T> {
    const originalNow = Date.now;
    Date.now = () => referenceTime.getTime();

    try {
        return await fn();
    } finally {
        Date.now = originalNow;
    }
}

run().catch((error) => {
    console.error("Memory retrieval evaluation failed.", error);
    process.exitCode = 1;
});
