import { envs } from "@/config";
import {
    assertCollectionExists,
    extractVectorSize,
} from "@/lib/qdrant";

export const RAG_EMBEDDING_MODEL = "text-embedding-3-small";
export const RAG_EMBEDDING_DIMENSION = 1536;
export const RAG_TOP_K = 5;
export const RAG_MINIMUM_SCORE = 0.2;
export const QDRANT_SUBJECT_COLLECTION = "QDRANT_SUBJECT_COLLECTION";
export const QDRANT_MEMORY_COLLECTION = "QDRANT_MEMORY_COLLECTION";

export type RagCollectionName =
    | typeof QDRANT_SUBJECT_COLLECTION
    | typeof QDRANT_MEMORY_COLLECTION;

type OpenAIEmbeddingResponse = {
    data?: Array<{
        embedding?: number[];
    }>;
};

type QdrantQueryResponse = {
    result?: {
        points?: Array<{
            score?: number;
            payload?: {
                text?: string;
            };
        }>;
    };
};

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

        const response = await this.fetchJson<QdrantQueryResponse>(
            `/collections/${encodeURIComponent(collectionName)}/points/query`,
            {
                method: "POST",
                body: JSON.stringify({
                    query: queryEmbedding,
                    limit: RAG_TOP_K,
                    score_threshold: RAG_MINIMUM_SCORE,
                    with_payload: true,
                    with_vector: false,
                }),
            },
        );

        const finalResults = (response.result?.points ?? [])
            .slice()
            .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
            .filter((point) => (point.score ?? 0) >= RAG_MINIMUM_SCORE);

        console.log(`Found ${finalResults.length} relevant documents for the query.`);

        return finalResults
            .map((point) => point.payload?.text)
            .filter((t): t is string => Boolean(t));
    }

    private async createEmbedding(input: string): Promise<number[] | null> {
        if (!envs.OPENAI_API_KEY) {
            throw new Error("OPENAI_API_KEY is required for RAG embeddings.");
        }

        const response = await this.fetchJson<OpenAIEmbeddingResponse>(
            "https://api.openai.com/v1/embeddings",
            {
                method: "POST",
                headers: {
                    Authorization: `Bearer ${envs.OPENAI_API_KEY}`,
                },
                body: JSON.stringify({
                    input,
                    model: RAG_EMBEDDING_MODEL,
                    encoding_format: "float",
                }),
            },
        );

        const embedding = response.data?.[0]?.embedding;
        if (!embedding?.length) {
            return null;
        }

        return embedding;
    }

    private async assertCollectionIsReady(collectionName: RagCollectionName): Promise<void> {
        const collection = await assertCollectionExists(collectionName);
        const configuredVectorSize = extractVectorSize(collection);
        if (
            configuredVectorSize !== undefined &&
            configuredVectorSize !== RAG_EMBEDDING_DIMENSION
        ) {
            throw new Error(
                `Qdrant collection '${collectionName}' uses vector size ${configuredVectorSize}, expected ${RAG_EMBEDDING_DIMENSION} for ${RAG_EMBEDDING_MODEL}.`,
            );
        }
    }

    private async fetchJson<T>(
        url: string,
        init: RequestInit,
    ): Promise<T> {
        const isAbsoluteUrl = url.startsWith("http://") || url.startsWith("https://");
        const targetUrl = isAbsoluteUrl
            ? url
            : new URL(url, this.normalizeBaseUrl(envs.QDRANT_URL)).toString();

        const response = await fetch(targetUrl, {
            ...init,
            signal: AbortSignal.timeout(15_000),
            headers: {
                "Content-Type": "application/json",
                ...(!isAbsoluteUrl && envs.QDRANT_API_KEY
                    ? { "api-key": envs.QDRANT_API_KEY }
                    : {}),
                ...(init.headers ?? {}),
            },
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(
                `Request to ${targetUrl} failed with ${response.status}: ${errorText}`,
            );
        }

        return (await response.json()) as T;
    }

    private normalizeBaseUrl(url: string): string {
        return url.endsWith("/") ? url : `${url}/`;
    }
}

export default new RagHandler();
