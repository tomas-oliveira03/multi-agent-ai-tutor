import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import {
    OPENAI_EMBEDDING_DIMENSION,
    OPENAI_EMBEDDING_MODEL,
    createEmbeddings,
} from "@/lib/openaiEmbeddings";
import {
    countPoints,
    createCollectionIfMissing,
    extractVectorSize,
    getCollection,
    upsertPoints,
} from "@/lib/qdrant";
import {
    QDRANT_MEMORY_COLLECTION,
    QDRANT_SUBJECT_COLLECTION,
} from "@/server/services/vectorCollections";

type RagCollectionName =
    | typeof QDRANT_SUBJECT_COLLECTION
    | typeof QDRANT_MEMORY_COLLECTION;

const QDRANT_COLLECTIONS: RagCollectionName[] = [
    QDRANT_SUBJECT_COLLECTION,
    QDRANT_MEMORY_COLLECTION,
];
const HISTORY_CHUNKS_PATH = path.resolve(
    process.cwd(),
    "docs",
    "history-chunks.json",
);
const EMBEDDING_BATCH_SIZE = 50;

type HistoryChunk = {
    chunk_id: string;
    source: string;
    hierarchy_level: number;
    word_count: number;
    text: string;
};

async function hydrateCollection(collectionName: RagCollectionName): Promise<boolean> {
    const created = await createCollectionIfMissing(
        collectionName,
        OPENAI_EMBEDDING_DIMENSION,
    );

    const collection = await getCollection(collectionName);
    if (!collection) {
        throw new Error(`Failed to load Qdrant collection '${collectionName}' after hydration.`);
    }

    const configuredVectorSize = extractVectorSize(collection);
    if (
        configuredVectorSize !== undefined &&
        configuredVectorSize !== OPENAI_EMBEDDING_DIMENSION
    ) {
        throw new Error(
            `Qdrant collection '${collectionName}' uses vector size ${configuredVectorSize}, expected ${OPENAI_EMBEDDING_DIMENSION} for ${OPENAI_EMBEDDING_MODEL}.`,
        );
    }

    if (created) {
        console.log(`Created Qdrant collection '${collectionName}'.`);
        return true;
    }

    console.log(`Qdrant collection '${collectionName}' already exists.`);
    return false;
}

async function ensureSubjectCollectionHasData(wasCreated: boolean): Promise<void> {
    if (wasCreated) {
        await insertSubjectCollectionData();
        return;
    }

    const pointCount = await countPoints(QDRANT_SUBJECT_COLLECTION);
    if (pointCount === 0) {
        await insertSubjectCollectionData();
        return;
    }

    console.log(
        `Qdrant collection '${QDRANT_SUBJECT_COLLECTION}' already has ${pointCount} points.`,
    );
}

async function insertSubjectCollectionData(): Promise<void> {
    const chunks = await loadHistoryChunks();
    console.log(
        `Inserting ${chunks.length} history chunks into '${QDRANT_SUBJECT_COLLECTION}'.`,
    );

    // Batch embeddings to stay within request size limits.
    for (let start = 0; start < chunks.length; start += EMBEDDING_BATCH_SIZE) {
        const batch = chunks.slice(start, start + EMBEDDING_BATCH_SIZE);
        const embeddings = await createEmbeddings(batch.map((chunk) => chunk.text));

        await upsertPoints(
            QDRANT_SUBJECT_COLLECTION,
            batch.map((chunk, index) => ({
                id: crypto.randomUUID(),
                vector: embeddings[index]!,
                payload: {
                    chunk_id: chunk.chunk_id,
                    source: chunk.source,
                    hierarchy_level: chunk.hierarchy_level,
                    word_count: chunk.word_count,
                    text: chunk.text,
                },
            })),
        );

        console.log(
            `Inserted ${start + batch.length}/${chunks.length} history chunks into '${QDRANT_SUBJECT_COLLECTION}'.`,
        );
    }
}

async function loadHistoryChunks(): Promise<HistoryChunk[]> {
    const rawJson = await fs.readFile(HISTORY_CHUNKS_PATH, "utf-8");
    const parsed = JSON.parse(rawJson);

    if (!Array.isArray(parsed)) {
        throw new Error("History chunks JSON must be an array.");
    }

    return parsed.map((item, index) => normalizeHistoryChunk(item, index));
}

function normalizeHistoryChunk(raw: unknown, index: number): HistoryChunk {
    if (!raw || typeof raw !== "object") {
        throw new Error(`Invalid history chunk at index ${index}.`);
    }

    const chunk = raw as Partial<HistoryChunk>;
    if (
        typeof chunk.chunk_id !== "string" ||
        typeof chunk.source !== "string" ||
        typeof chunk.hierarchy_level !== "number" ||
        typeof chunk.word_count !== "number" ||
        typeof chunk.text !== "string"
    ) {
        throw new Error(`Invalid history chunk shape at index ${index}.`);
    }

    return chunk as HistoryChunk;
}

async function main(): Promise<void> {
    let subjectCollectionWasCreated = false;

    for (const collectionName of QDRANT_COLLECTIONS) {
        const created = await hydrateCollection(collectionName);
        if (collectionName === QDRANT_SUBJECT_COLLECTION) {
            subjectCollectionWasCreated = created;
        }
    }

    await ensureSubjectCollectionHasData(subjectCollectionWasCreated);
}

main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Collection hydration failed: ${message}`);
    process.exit(1);
});
