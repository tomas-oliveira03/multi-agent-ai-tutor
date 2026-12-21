import {
    OPENAI_EMBEDDING_DIMENSION,
    OPENAI_EMBEDDING_MODEL,
    createEmbedding,
} from "@/lib/openaiEmbeddings";
import {
    assertCollectionExists,
    extractVectorSize,
    queryPoints,
} from "@/lib/qdrant";

export const RAG_TOP_K = 5;
export const RAG_MINIMUM_SCORE = 0.2;

export const QDRANT_SUBJECT_COLLECTION = "QDRANT_SUBJECT_COLLECTION";
export const QDRANT_MEMORY_COLLECTION = "QDRANT_MEMORY_COLLECTION";

export type RagCollectionName =
    | typeof QDRANT_SUBJECT_COLLECTION
    | typeof QDRANT_MEMORY_COLLECTION;

export interface RagQueryOptions {
    limit?: number;
    scoreThreshold?: number;
}

export interface RagQueryResult {
    chunkId: string;
    source: string | null;
    hierarchyLevel: number | null;
    wordCount: number | null;
    text: string;
    score: number;
}

export class RagHandler {
    private initPromises = new Map<RagCollectionName, Promise<void>>();

    private async ensureInitialized(collectionName: RagCollectionName): Promise<void> {
        const existingPromise = this.initPromises.get(collectionName);
        if (existingPromise) {
            await existingPromise;
            return;
        }

        const initPromise = this.assertCollectionIsReady(collectionName);
        this.initPromises.set(collectionName, initPromise);
        await initPromise;
    }

    public async query(
        queryText: string,
        collectionName: RagCollectionName,
    ): Promise<string[]> {
        const results = await this.queryDetailed(queryText, collectionName);

        return results.map((result) => result.text);
    }

    public async queryDetailed(
        queryText: string,
        collectionName: RagCollectionName,
        options: RagQueryOptions = {},
    ): Promise<RagQueryResult[]> {
        const trimmedQuery = queryText.trim();
        if (!trimmedQuery) {
            return [];
        }

        await this.ensureInitialized(collectionName);

        const queryEmbedding = await this.createEmbedding(trimmedQuery);
        if (!queryEmbedding) {
            return [];
        }

        const limit = options.limit ?? RAG_TOP_K;
        const scoreThreshold = options.scoreThreshold ?? RAG_MINIMUM_SCORE;

        const points = await queryPoints<{
            chunk_id?: string;
            source?: string;
            hierarchy_level?: number;
            word_count?: number;
            text?: string;
        }>(
            collectionName,
            queryEmbedding,
            {
                limit,
                scoreThreshold,
            },
        );

        const finalResults = points
            .slice()
            .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
            .filter((point) => (point.score ?? 0) >= scoreThreshold);

        console.log(`Found ${finalResults.length} relevant documents for the query.`);

        return finalResults
            .map((point) => {
                const text = point.payload?.text;
                if (!text) {
                    return null;
                }

                return {
                    chunkId: point.payload?.chunk_id ?? String(point.id),
                    source: point.payload?.source ?? null,
                    hierarchyLevel: point.payload?.hierarchy_level ?? null,
                    wordCount: point.payload?.word_count ?? null,
                    text,
                    score: point.score ?? 0,
                };
            })
            .filter((result): result is RagQueryResult => Boolean(result));
    }

    private async createEmbedding(input: string): Promise<number[] | null> {
        return createEmbedding(input);
    }

    private async assertCollectionIsReady(collectionName: RagCollectionName): Promise<void> {
        const collection = await assertCollectionExists(collectionName);
        const configuredVectorSize = extractVectorSize(collection);
        if (
            configuredVectorSize !== undefined &&
            configuredVectorSize !== OPENAI_EMBEDDING_DIMENSION
        ) {
            throw new Error(
                `Qdrant collection '${collectionName}' uses vector size ${configuredVectorSize}, expected ${OPENAI_EMBEDDING_DIMENSION} for ${OPENAI_EMBEDDING_MODEL}.`,
            );
        }
    }
}

export default new RagHandler();
