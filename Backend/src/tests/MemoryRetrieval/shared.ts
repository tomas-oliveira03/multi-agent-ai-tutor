import { promises as fs } from "fs";
import path from "path";

import { MemoryItemKind, MemoryItemState } from "@/helpers/types";
import { MemoryItemVectorCandidate } from "@/server/services/MemoryVectorIndexService";
import { MemoryItemPayload, MEMORY_VECTOR_ENTITY_ITEM } from "@/server/services/memoryVectorMapper";

export const SCENARIO_TAGS = [
    "misconception_vs_recent_preference",
    "misconception_vs_high_vector_archived",
    "misconception_vs_same_topic_weak",
    "difficulty_vs_recent_callback",
    "difficulty_vs_same_topic_stale",
    "difficulty_vs_generic_strength",
    "goal_vs_preference_conflict",
    "goal_vs_topic_interest_conflict",
    "callback_direct_intent",
    "topic_interest_should_win",
    "preference_or_strength_should_win",
    "mixed_query_two_relevant",
    "mixed_query_relevant_vs_acceptable",
    "recency_trap_old_but_right",
    "semantic_match_vs_well_maintained_distractor",
    "unsupported_or_empty_query",
] as const;

export type ScenarioTag = typeof SCENARIO_TAGS[number];

export interface SeededMemoryItemInput {
    id: string;
    kind: MemoryItemKind;
    content: string;
    themeKey: string;
    vectorScore: number;
    state?: MemoryItemState;
    confidence?: number;
    salience?: number;
    reinforcementCount?: number;
    retrievalCount?: number;
    firstSeenDaysAgo?: number;
    lastSeenDaysAgo?: number;
    lastRetrievedDaysAgo?: number | null;
    lastReviewedDaysAgo?: number | null;
    archivedDaysAgo?: number | null;
    forgetReason?: string | null;
}

export interface MemoryRetrievalCase {
    id: number;
    scenarioTag: ScenarioTag;
    description: string;
    query: string;
    seededMemories: SeededMemoryItemInput[];
    relevantMemoryIds: string[];
    acceptableMemoryIds: string[];
    staleDistractorIds: string[];
    notes: string;
}

export interface RetrievedMemoryResult {
    rank: number;
    memory_id: string;
    kind: MemoryItemKind;
    state: MemoryItemState;
    vector_score: number;
    retention_score: number | null;
    final_score: number | null;
    last_seen_at: string;
    text: string;
    is_relevant: boolean;
    is_acceptable: boolean;
    is_stale_distractor: boolean;
    is_archived: boolean;
}

export interface MemoryRetrievalCaseResult {
    id: number;
    scenario_tag: ScenarioTag;
    description: string;
    query: string;
    has_stale_candidates: boolean;
    has_archived_candidates: boolean;
    returned_memory_count: number;
    precision_at_1: number;
    precision_at_3: number;
    precision_at_5: number;
    recall_at_5: number | null;
    reciprocal_rank: number | null;
    relevant_hit: boolean;
    stale_distractor_retrieved: boolean;
    archived_memory_retrieved: boolean;
    stale_distractor_precedes_relevant: boolean | null;
    archived_memory_precedes_relevant: boolean | null;
    relevant_misconception_hit: boolean | null;
    expected_empty_success: boolean | null;
    notes: string;
    retrieved_memories: RetrievedMemoryResult[];
    error?: string;
}

export interface MemoryRetrievalAggregateMetrics {
    case_count: number;
    targeted_case_count: number;
    expected_empty_case_count: number;
    all_case_precision_at_1: number;
    all_case_precision_at_3: number;
    all_case_precision_at_5: number;
    targeted_precision_at_1: number | null;
    targeted_precision_at_3: number | null;
    targeted_precision_at_5: number | null;
    targeted_recall_at_5: number | null;
    targeted_mrr: number | null;
    targeted_hit_rate: number | null;
    stale_suppression_rate: number | null;
    archived_suppression_rate: number | null;
    misconception_recall: number | null;
    expected_empty_success_rate: number | null;
    average_returned_memory_count: number;
    error_count: number;
}

export interface ScenarioAggregateSummary {
    scenario_tag: ScenarioTag;
    aggregate: MemoryRetrievalAggregateMetrics;
}

export interface MemoryRetrievalRunOutput {
    run_type: "memory_retrieval_eval";
    system_name: string;
    generated_at: string;
    config: Record<string, unknown>;
    aggregate: MemoryRetrievalAggregateMetrics;
    scenario_breakdown: ScenarioAggregateSummary[];
    results: MemoryRetrievalCaseResult[];
}

export interface MemoryRetrievalSuiteOutput {
    run_type: "memory_retrieval_suite";
    generated_at: string;
    reference_time: string;
    systems: MemoryRetrievalRunOutput[];
}

export const BENCHMARK_REFERENCE_TIME = "2026-01-01T12:00:00.000Z";
export const DEFAULT_TOP_K = 5;
export const DEFAULT_DATASET_PATH = path.resolve(
    process.cwd(),
    "src/tests/MemoryRetrieval/inputs/cases.ts",
);
export const DEFAULT_OUTPUTS_PATH = path.resolve(
    process.cwd(),
    "src/tests/MemoryRetrieval/outputs",
);
export const DEFAULT_RESULTS_PATH = path.resolve(
    process.cwd(),
    "src/tests/MemoryRetrieval/outputs/results.json",
);
export const DEFAULT_SUMMARY_PATH = path.resolve(
    process.cwd(),
    "src/tests/MemoryRetrieval/outputs/summary.json",
);

const MEMORY_KIND_VALUES = new Set(Object.values(MemoryItemKind));
const MEMORY_STATE_VALUES = new Set(Object.values(MemoryItemState));
const SCENARIO_TAG_VALUES = new Set<ScenarioTag>(SCENARIO_TAGS);

export function resolveCliPath(cliValue: string | undefined, fallbackPath: string): string {
    if (!cliValue) {
        return fallbackPath;
    }

    return path.resolve(process.cwd(), cliValue);
}

export async function loadDataset(datasetPath: string): Promise<MemoryRetrievalCase[]> {
    if (datasetPath.endsWith(".json")) {
        const rawDataset = await fs.readFile(datasetPath, "utf8");
        const parsedDataset: unknown = JSON.parse(rawDataset);

        if (!Array.isArray(parsedDataset)) {
            throw new Error("Memory retrieval dataset must be a JSON array.");
        }

        return parsedDataset as MemoryRetrievalCase[];
    }

    const resolvedPath = require.resolve(datasetPath);
    delete require.cache[resolvedPath];
    const loadedModule = require(resolvedPath) as { default?: unknown };
    const parsedDataset = loadedModule.default;

    if (!Array.isArray(parsedDataset)) {
        throw new Error("Memory retrieval dataset module must default-export an array.");
    }

    return parsedDataset as MemoryRetrievalCase[];
}

export async function writeJson(outputPath: string, data: unknown): Promise<void> {
    await fs.mkdir(path.dirname(outputPath), { recursive: true });
    await fs.writeFile(outputPath, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

export function validateDataset(dataset: MemoryRetrievalCase[]): void {
    const seenCaseIds = new Set<number>();

    for (const testCase of dataset) {
        if (seenCaseIds.has(testCase.id)) {
            throw new Error(`Duplicate MemoryRetrieval case id ${testCase.id}.`);
        }
        seenCaseIds.add(testCase.id);

        if (!SCENARIO_TAG_VALUES.has(testCase.scenarioTag)) {
            throw new Error(`Unsupported scenarioTag '${testCase.scenarioTag}' in case ${testCase.id}.`);
        }

        const trimmedQuery = testCase.query.trim();
        const relevantPoolSize = testCase.relevantMemoryIds.length + testCase.acceptableMemoryIds.length;
        const minimumCandidateCount = relevantPoolSize === 0 ? 5 : 6;

        if (testCase.seededMemories.length < minimumCandidateCount) {
            throw new Error(
                `Case ${testCase.id} must have at least ${minimumCandidateCount} seeded memories.`,
            );
        }

        if (relevantPoolSize === 0 && trimmedQuery.length !== 0) {
            throw new Error(
                `Abstention case ${testCase.id} must use an empty or whitespace-only query.`,
            );
        }

        const seenMemoryIds = new Set<string>();
        for (const memory of testCase.seededMemories) {
            if (seenMemoryIds.has(memory.id)) {
                throw new Error(`Duplicate memory id '${memory.id}' in case ${testCase.id}.`);
            }
            seenMemoryIds.add(memory.id);

            if (!MEMORY_KIND_VALUES.has(memory.kind)) {
                throw new Error(`Unsupported kind '${memory.kind}' in case ${testCase.id}.`);
            }

            if (memory.state && !MEMORY_STATE_VALUES.has(memory.state)) {
                throw new Error(`Unsupported state '${memory.state}' in case ${testCase.id}.`);
            }

            if (!Number.isFinite(memory.vectorScore)) {
                throw new Error(`Invalid vectorScore for memory '${memory.id}' in case ${testCase.id}.`);
            }
        }

        const relevantSet = new Set(testCase.relevantMemoryIds);
        const acceptableSet = new Set(testCase.acceptableMemoryIds);
        const staleSet = new Set(testCase.staleDistractorIds);

        for (const memoryId of relevantSet) {
            if (!seenMemoryIds.has(memoryId)) {
                throw new Error(`Unknown relevant memory id '${memoryId}' in case ${testCase.id}.`);
            }
            if (acceptableSet.has(memoryId) || staleSet.has(memoryId)) {
                throw new Error(`Memory id '${memoryId}' has overlapping labels in case ${testCase.id}.`);
            }
        }

        for (const memoryId of acceptableSet) {
            if (!seenMemoryIds.has(memoryId)) {
                throw new Error(`Unknown acceptable memory id '${memoryId}' in case ${testCase.id}.`);
            }
            if (staleSet.has(memoryId)) {
                throw new Error(`Memory id '${memoryId}' cannot be acceptable and stale in case ${testCase.id}.`);
            }
        }

        for (const memoryId of staleSet) {
            if (!seenMemoryIds.has(memoryId)) {
                throw new Error(`Unknown stale memory id '${memoryId}' in case ${testCase.id}.`);
            }
        }
    }
}

export function buildMemoryItemCandidates(
    testCase: MemoryRetrievalCase,
    referenceTime: Date,
): MemoryItemVectorCandidate[] {
    return testCase.seededMemories.map((memory) => ({
        payload: toMemoryItemPayload(testCase.id, memory, referenceTime),
        vectorScore: memory.vectorScore,
    }));
}

export function buildRetrievedMemoryResult(
    candidate: {
        payload: MemoryItemPayload;
        vectorScore: number;
        retentionScore: number | null;
        finalScore: number | null;
    },
    rank: number,
    testCase: MemoryRetrievalCase,
): RetrievedMemoryResult {
    const relevantSet = new Set(testCase.relevantMemoryIds);
    const acceptableSet = new Set(testCase.acceptableMemoryIds);
    const staleSet = new Set(testCase.staleDistractorIds);

    return {
        rank,
        memory_id: candidate.payload.id,
        kind: candidate.payload.kind,
        state: candidate.payload.state,
        vector_score: candidate.vectorScore,
        retention_score: candidate.retentionScore,
        final_score: candidate.finalScore,
        last_seen_at: candidate.payload.last_seen_at,
        text: candidate.payload.content,
        is_relevant: relevantSet.has(candidate.payload.id),
        is_acceptable: acceptableSet.has(candidate.payload.id),
        is_stale_distractor: staleSet.has(candidate.payload.id),
        is_archived: candidate.payload.archived_at !== null || candidate.payload.state === MemoryItemState.ARCHIVED,
    };
}

export function buildCaseResult(
    testCase: MemoryRetrievalCase,
    retrievedMemories: RetrievedMemoryResult[],
    error?: string,
): MemoryRetrievalCaseResult {
    const relevantPool = new Set([
        ...testCase.relevantMemoryIds,
        ...testCase.acceptableMemoryIds,
    ]);
    const hitFlags = retrievedMemories.map((memory) => relevantPool.has(memory.memory_id));
    const hitCountAt = (k: number) => hitFlags.slice(0, k).filter(Boolean).length;
    const relevantPoolSize = relevantPool.size;
    const firstHitIndex = hitFlags.findIndex(Boolean);
    const relevantHit = retrievedMemories.some((memory) => relevantPool.has(memory.memory_id));
    const staleDistractorRetrieved = retrievedMemories.some((memory) => memory.is_stale_distractor);
    const archivedMemoryRetrieved = retrievedMemories.some((memory) => memory.is_archived);
    const firstRelevantIndex = retrievedMemories.findIndex((memory) => relevantPool.has(memory.memory_id));
    const firstStaleIndex = retrievedMemories.findIndex((memory) => memory.is_stale_distractor);
    const firstArchivedIndex = retrievedMemories.findIndex((memory) => memory.is_archived);
    const relevantMisconceptionIds = new Set(
        testCase.seededMemories
            .filter((memory) => (
                testCase.relevantMemoryIds.includes(memory.id)
                && memory.kind === MemoryItemKind.MISCONCEPTION
            ))
            .map((memory) => memory.id),
    );
    const relevantMisconceptionHit = relevantMisconceptionIds.size > 0
        ? retrievedMemories.some((memory) => relevantMisconceptionIds.has(memory.memory_id))
        : null;
    const expectedEmpty = relevantPoolSize === 0;

    return {
        id: testCase.id,
        scenario_tag: testCase.scenarioTag,
        description: testCase.description,
        query: testCase.query,
        has_stale_candidates: testCase.staleDistractorIds.length > 0,
        has_archived_candidates: testCase.seededMemories.some((memory) => (
            (memory.state ?? MemoryItemState.ACTIVE) === MemoryItemState.ARCHIVED
            || (memory.archivedDaysAgo !== null && memory.archivedDaysAgo !== undefined)
        )),
        returned_memory_count: retrievedMemories.length,
        precision_at_1: hitCountAt(1) / 1,
        precision_at_3: hitCountAt(3) / 3,
        precision_at_5: hitCountAt(5) / 5,
        recall_at_5: relevantPoolSize > 0 ? hitCountAt(5) / relevantPoolSize : null,
        reciprocal_rank: relevantPoolSize > 0
            ? (firstHitIndex >= 0 ? 1 / (firstHitIndex + 1) : 0)
            : null,
        relevant_hit: relevantHit,
        stale_distractor_retrieved: staleDistractorRetrieved,
        archived_memory_retrieved: archivedMemoryRetrieved,
        stale_distractor_precedes_relevant: testCase.staleDistractorIds.length > 0 && relevantPoolSize > 0
            ? firstStaleIndex >= 0 && (firstRelevantIndex < 0 || firstStaleIndex < firstRelevantIndex)
            : null,
        archived_memory_precedes_relevant: testCase.seededMemories.some((memory) => (
            (memory.state ?? MemoryItemState.ACTIVE) === MemoryItemState.ARCHIVED
            || (memory.archivedDaysAgo !== null && memory.archivedDaysAgo !== undefined)
        )) && relevantPoolSize > 0
            ? firstArchivedIndex >= 0 && (firstRelevantIndex < 0 || firstArchivedIndex < firstRelevantIndex)
            : null,
        relevant_misconception_hit: relevantMisconceptionHit,
        expected_empty_success: expectedEmpty ? retrievedMemories.length === 0 : null,
        notes: testCase.notes,
        retrieved_memories: retrievedMemories,
        ...(error ? { error } : {}),
    };
}

export function buildAggregateMetrics(
    results: MemoryRetrievalCaseResult[],
): MemoryRetrievalAggregateMetrics {
    const targetedResults = results.filter((result) => result.recall_at_5 !== null);
    const expectedEmptyResults = results.filter((result) => result.expected_empty_success !== null);
    const recallValues = targetedResults
        .map((result) => result.recall_at_5)
        .filter((value): value is number => value !== null);
    const reciprocalRankValues = targetedResults
        .map((result) => result.reciprocal_rank)
        .filter((value): value is number => value !== null);
    const hitValues = targetedResults.map((result) => result.relevant_hit ? 1 : 0);
    const staleSuppressionValues = results
        .map((result) => result.stale_distractor_precedes_relevant)
        .filter((value): value is boolean => value !== null)
        .map((value) => value ? 0 : 1);
    const archivedSuppressionValues = results
        .map((result) => result.archived_memory_precedes_relevant)
        .filter((value): value is boolean => value !== null)
        .map((value) => value ? 0 : 1);
    const misconceptionValues = results
        .map((result) => result.relevant_misconception_hit)
        .filter((value): value is boolean => value !== null)
        .map((value) => value ? 1 : 0);
    const expectedEmptyValues = expectedEmptyResults
        .map((result) => result.expected_empty_success ? 1 : 0);

    return {
        case_count: results.length,
        targeted_case_count: targetedResults.length,
        expected_empty_case_count: expectedEmptyResults.length,
        all_case_precision_at_1: average(results.map((result) => result.precision_at_1)),
        all_case_precision_at_3: average(results.map((result) => result.precision_at_3)),
        all_case_precision_at_5: average(results.map((result) => result.precision_at_5)),
        targeted_precision_at_1: targetedResults.length > 0
            ? average(targetedResults.map((result) => result.precision_at_1))
            : null,
        targeted_precision_at_3: targetedResults.length > 0
            ? average(targetedResults.map((result) => result.precision_at_3))
            : null,
        targeted_precision_at_5: targetedResults.length > 0
            ? average(targetedResults.map((result) => result.precision_at_5))
            : null,
        targeted_recall_at_5: recallValues.length > 0 ? average(recallValues) : null,
        targeted_mrr: reciprocalRankValues.length > 0 ? average(reciprocalRankValues) : null,
        targeted_hit_rate: hitValues.length > 0 ? average(hitValues) : null,
        stale_suppression_rate: staleSuppressionValues.length > 0
            ? average(staleSuppressionValues)
            : null,
        archived_suppression_rate: archivedSuppressionValues.length > 0
            ? average(archivedSuppressionValues)
            : null,
        misconception_recall: misconceptionValues.length > 0
            ? average(misconceptionValues)
            : null,
        expected_empty_success_rate: expectedEmptyValues.length > 0
            ? average(expectedEmptyValues)
            : null,
        average_returned_memory_count: average(results.map((result) => result.returned_memory_count)),
        error_count: results.filter((result) => Boolean(result.error)).length,
    };
}

export function buildScenarioBreakdown(
    results: MemoryRetrievalCaseResult[],
): ScenarioAggregateSummary[] {
    return SCENARIO_TAGS.map((scenarioTag) => {
        const scenarioResults = results.filter((result) => result.scenario_tag === scenarioTag);
        return {
            scenario_tag: scenarioTag,
            aggregate: buildAggregateMetrics(scenarioResults),
        };
    }).filter((summary) => summary.aggregate.case_count > 0);
}

function toMemoryItemPayload(
    caseId: number,
    memory: SeededMemoryItemInput,
    referenceTime: Date,
): MemoryItemPayload {
    const state = memory.state ?? MemoryItemState.ACTIVE;
    const lastSeenDaysAgo = memory.lastSeenDaysAgo ?? 14;

    return {
        entity_type: MEMORY_VECTOR_ENTITY_ITEM,
        id: memory.id,
        user_id: `benchmark-user-${caseId}`,
        source_episode_id: `benchmark-episode-${caseId}`,
        kind: memory.kind,
        state,
        theme_key: memory.themeKey,
        content: memory.content,
        dedupe_key: `benchmark:${caseId}:${memory.id}`,
        confidence: memory.confidence ?? 60,
        salience: memory.salience ?? 60,
        reinforcement_count: memory.reinforcementCount ?? 1,
        first_seen_at: toIsoFromDaysAgo(referenceTime, memory.firstSeenDaysAgo ?? lastSeenDaysAgo),
        last_seen_at: toIsoFromDaysAgo(referenceTime, lastSeenDaysAgo),
        last_retrieved_at: memory.lastRetrievedDaysAgo === null || memory.lastRetrievedDaysAgo === undefined
            ? null
            : toIsoFromDaysAgo(referenceTime, memory.lastRetrievedDaysAgo),
        retrieval_count: memory.retrievalCount ?? 0,
        last_reviewed_at: memory.lastReviewedDaysAgo === null || memory.lastReviewedDaysAgo === undefined
            ? null
            : toIsoFromDaysAgo(referenceTime, memory.lastReviewedDaysAgo),
        forget_reason: memory.forgetReason ?? null,
        archived_at: memory.archivedDaysAgo === null || memory.archivedDaysAgo === undefined
            ? null
            : toIsoFromDaysAgo(referenceTime, memory.archivedDaysAgo),
        content_text: buildMemoryContentText(memory.kind, memory.themeKey, memory.content),
    };
}

function toIsoFromDaysAgo(referenceTime: Date, daysAgo: number): string {
    return new Date(referenceTime.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString();
}

function buildMemoryContentText(
    kind: MemoryItemKind,
    themeKey: string,
    content: string,
): string {
    return [
        `Tipo: ${kind}`,
        `Tema: ${themeKey}`,
        `Conteudo: ${content}`,
    ].join("\n");
}

function average(values: number[]): number {
    if (values.length === 0) {
        return 0;
    }

    const total = values.reduce((sum, value) => sum + value, 0);
    return total / values.length;
}
