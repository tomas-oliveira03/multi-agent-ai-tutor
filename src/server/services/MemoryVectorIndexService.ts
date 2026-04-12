import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { OPENAI_EMBEDDING_DIMENSION, createEmbedding, createEmbeddings } from "@/lib/openaiEmbeddings";
import {
    assertCollectionExists,
    extractVectorSize,
    queryPoints,
    upsertPoints,
} from "@/lib/qdrant";
import {
    buildEpisodeEmbeddingText,
    buildMemoryItemEmbeddingText,
    MEMORY_VECTOR_ENTITY_EPISODE,
    MEMORY_VECTOR_ENTITY_ITEM,
    MemoryEpisodePayload,
    MemoryItemPayload,
    toEpisodePoint,
    toMemoryItemPoint,
} from "./memoryVectorMapper";
import { QDRANT_MEMORY_COLLECTION } from "./RagHandler";

const DEFAULT_CANDIDATE_LIMIT = 12;

export type MemoryEpisodeVectorCandidate = {
    payload: MemoryEpisodePayload;
    vectorScore: number;
};

export type MemoryItemVectorCandidate = {
    payload: MemoryItemPayload;
    vectorScore: number;
};

class MemoryVectorIndexService {
    private initPromise?: Promise<void>;

    async upsertEpisodeAndItems(
        episode: MemoryEpisode,
        memoryItems: MemoryItem[],
    ): Promise<void> {
        await this.ensureInitialized();
        await this.upsertEpisodes([episode]);
        await this.upsertMemoryItems(memoryItems);
    }

    async upsertEpisodes(episodes: MemoryEpisode[]): Promise<void> {
        if (episodes.length === 0) {
            return;
        }

        await this.ensureInitialized();

        const vectors = await createEmbeddings(
            episodes.map((episode) => buildEpisodeEmbeddingText(episode)),
        );

        await upsertPoints(
            QDRANT_MEMORY_COLLECTION,
            episodes.map((episode, index) => toEpisodePoint(episode, vectors[index]!)),
        );
    }

    async upsertMemoryItems(memoryItems: MemoryItem[]): Promise<void> {
        if (memoryItems.length === 0) {
            return;
        }

        await this.ensureInitialized();

        const vectors = await createEmbeddings(
            memoryItems.map((memoryItem) => buildMemoryItemEmbeddingText(memoryItem)),
        );

        await upsertPoints(
            QDRANT_MEMORY_COLLECTION,
            memoryItems.map((memoryItem, index) => toMemoryItemPoint(memoryItem, vectors[index]!)),
        );
    }

    async searchEpisodes(params: {
        userId: string;
        query: string;
        candidateLimit?: number;
    }): Promise<MemoryEpisodeVectorCandidate[]> {
        const { userId, query, candidateLimit = DEFAULT_CANDIDATE_LIMIT } = params;
        const embedding = await this.createQueryEmbedding(query);
        if (!embedding) {
            return [];
        }

        const points = await queryPoints<MemoryEpisodePayload>(
            QDRANT_MEMORY_COLLECTION,
            embedding,
            {
                limit: candidateLimit,
                filter: {
                    must: [
                        { key: "user_id", match: { value: userId } },
                        { key: "entity_type", match: { value: MEMORY_VECTOR_ENTITY_EPISODE } },
                    ],
                },
            },
        );

        return points
            .map((point) => {
                if (!point.payload) {
                    return null;
                }

                return {
                    payload: point.payload,
                    vectorScore: point.score ?? 0,
                };
            })
            .filter((candidate): candidate is MemoryEpisodeVectorCandidate => candidate !== null);
    }

    async searchMemoryItems(params: {
        userId: string;
        query: string;
        candidateLimit?: number;
    }): Promise<MemoryItemVectorCandidate[]> {
        const { userId, query, candidateLimit = DEFAULT_CANDIDATE_LIMIT } = params;
        const embedding = await this.createQueryEmbedding(query);
        if (!embedding) {
            return [];
        }

        const points = await queryPoints<MemoryItemPayload>(
            QDRANT_MEMORY_COLLECTION,
            embedding,
            {
                limit: candidateLimit,
                filter: {
                    must: [
                        { key: "user_id", match: { value: userId } },
                        { key: "entity_type", match: { value: MEMORY_VECTOR_ENTITY_ITEM } },
                        { is_null: { key: "archived_at" } },
                    ],
                },
            },
        );

        return points
            .map((point) => {
                if (!point.payload) {
                    return null;
                }

                return {
                    payload: point.payload,
                    vectorScore: point.score ?? 0,
                };
            })
            .filter((candidate): candidate is MemoryItemVectorCandidate => candidate !== null);
    }

    private async createQueryEmbedding(query: string): Promise<number[] | null> {
        const trimmed = query.trim();
        if (!trimmed) {
            return null;
        }

        await this.ensureInitialized();
        return createEmbedding(trimmed);
    }

    private async ensureInitialized(): Promise<void> {
        if (!this.initPromise) {
            this.initPromise = this.assertCollectionIsReady();
        }

        await this.initPromise;
    }

    private async assertCollectionIsReady(): Promise<void> {
        const collection = await assertCollectionExists(QDRANT_MEMORY_COLLECTION);
        const configuredVectorSize = extractVectorSize(collection);
        if (
            configuredVectorSize !== undefined &&
            configuredVectorSize !== OPENAI_EMBEDDING_DIMENSION
        ) {
            throw new Error(
                `Qdrant collection '${QDRANT_MEMORY_COLLECTION}' uses vector size ${configuredVectorSize}, expected ${OPENAI_EMBEDDING_DIMENSION}.`,
            );
        }
    }
}

export default new MemoryVectorIndexService();
