import { envs } from "@/config";

const REQUEST_TIMEOUT_MS = 15_000;

type QdrantVectorConfig = { size?: number } | Record<string, { size?: number }>;
type QdrantCountResponse = {
    result?: {
        count?: number;
    };
};

export type QdrantPoint = {
    id: string | number;
    vector: number[];
    payload?: Record<string, unknown>;
};

type QdrantMatchValue = string | number | boolean;

type QdrantFieldCondition = {
    key: string;
    match?: {
        value?: QdrantMatchValue;
        any?: QdrantMatchValue[];
    };
    range?: {
        gt?: number | string;
        gte?: number | string;
        lt?: number | string;
        lte?: number | string;
    };
};

type QdrantIsNullCondition = {
    is_null: {
        key: string;
    };
};

export type QdrantCondition = QdrantFieldCondition | QdrantIsNullCondition;

export type QdrantFilter = {
    must?: QdrantCondition[];
    must_not?: QdrantCondition[];
    should?: QdrantCondition[];
};

export type QdrantScoredPoint<TPayload extends Record<string, unknown>> = {
    id: string | number;
    score?: number;
    payload?: TPayload;
};

type QdrantQueryResponse<TPayload extends Record<string, unknown>> = {
    result?: {
        points?: Array<QdrantScoredPoint<TPayload>>;
    };
};

export type QdrantCollectionInfoResponse = {
    result?: {
        config?: {
            params?: {
                vectors?: QdrantVectorConfig;
            };
        };
    };
};

export async function getCollection(
    collectionName: string,
): Promise<QdrantCollectionInfoResponse | null> {
    return fetchQdrantJson<QdrantCollectionInfoResponse | null>(
        `/collections/${encodeURIComponent(collectionName)}`,
        { method: "GET" },
        true,
    );
}

export async function assertCollectionExists(collectionName: string): Promise<QdrantCollectionInfoResponse> {
    const collection = await getCollection(collectionName);
    if (!collection) {
        throw new Error(
            `Qdrant collection '${collectionName}' does not exist. Run the collection hydration script before using RAG.`,
        );
    }

    return collection;
}

export async function createCollection(
    collectionName: string,
    vectorSize: number,
): Promise<void> {
    await fetchQdrantJson(
        `/collections/${encodeURIComponent(collectionName)}`,
        {
            method: "PUT",
            body: JSON.stringify({
                vectors: {
                    size: vectorSize,
                    distance: "Cosine",
                },
            }),
        },
    );
}

export async function createCollectionIfMissing(
    collectionName: string,
    vectorSize: number,
): Promise<boolean> {
    const collection = await getCollection(collectionName);
    if (collection) {
        return false;
    }

    await createCollection(collectionName, vectorSize);
    return true;
}

export async function countPoints(collectionName: string): Promise<number> {
    const response = await fetchQdrantJson<QdrantCountResponse>(
        `/collections/${encodeURIComponent(collectionName)}/points/count`,
        {
            method: "POST",
            body: JSON.stringify({
                exact: true,
            }),
        },
    );

    return response.result?.count ?? 0;
}

export async function upsertPoints(
    collectionName: string,
    points: QdrantPoint[],
): Promise<void> {
    if (points.length === 0) {
        return;
    }

    await fetchQdrantJson(
        `/collections/${encodeURIComponent(collectionName)}/points?wait=true`,
        {
            method: "PUT",
            body: JSON.stringify({ points }),
        },
    );
}

export async function queryPoints<TPayload extends Record<string, unknown>>(
    collectionName: string,
    vector: number[],
    params: {
        limit: number;
        filter?: QdrantFilter;
        scoreThreshold?: number;
        withPayload?: boolean;
        withVector?: boolean;
    },
): Promise<Array<QdrantScoredPoint<TPayload>>> {
    const response = await fetchQdrantJson<QdrantQueryResponse<TPayload>>(
        `/collections/${encodeURIComponent(collectionName)}/points/query`,
        {
            method: "POST",
            body: JSON.stringify({
                query: vector,
                limit: params.limit,
                filter: params.filter,
                score_threshold: params.scoreThreshold,
                with_payload: params.withPayload ?? true,
                with_vector: params.withVector ?? false,
            }),
        },
    );

    return response.result?.points ?? [];
}

export function extractVectorSize(collection: QdrantCollectionInfoResponse): number | undefined {
    const vectors = collection.result?.config?.params?.vectors;
    if (!vectors) {
        return undefined;
    }

    if ("size" in vectors && typeof vectors.size === "number") {
        return vectors.size;
    }

    for (const vectorConfig of Object.values(vectors)) {
        if (vectorConfig && typeof vectorConfig.size === "number") {
            return vectorConfig.size;
        }
    }

    return undefined;
}

async function fetchQdrantJson<T>(
    url: string,
    init: RequestInit,
    allowNotFound = false,
): Promise<T> {
    const response = await fetch(new URL(url, normalizeBaseUrl(envs.QDRANT_URL)).toString(), {
        ...init,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
            "Content-Type": "application/json",
            ...(envs.QDRANT_API_KEY ? { "api-key": envs.QDRANT_API_KEY } : {}),
            ...(init.headers ?? {}),
        },
    });

    if (allowNotFound && response.status === 404) {
        return null as T;
    }

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            `Request to ${response.url} failed with ${response.status}: ${errorText}`,
        );
    }

    return (await response.json()) as T;
}

function normalizeBaseUrl(url: string): string {
    return url.endsWith("/") ? url : `${url}/`;
}
