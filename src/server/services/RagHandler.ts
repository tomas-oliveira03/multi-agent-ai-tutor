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
        const trimmedQuery = queryText.trim();
        if (!trimmedQuery) {
            return [];
        }

        await this.ensureInitialized(collectionName);

        const queryEmbedding = await this.createEmbedding(trimmedQuery);
        if (!queryEmbedding) {
            return [];
        }

        const points = await queryPoints<{ text?: string }>(
            collectionName,
            queryEmbedding,
            {
                limit: RAG_TOP_K,
                scoreThreshold: RAG_MINIMUM_SCORE,
            },
        );

        const finalResults = points
            .slice()
            .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
            .filter((point) => (point.score ?? 0) >= RAG_MINIMUM_SCORE);

        console.log(`Found ${finalResults.length} relevant documents for the query.`);

        return finalResults
            .map((point) => point.payload?.text)
            .filter((t): t is string => Boolean(t));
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
