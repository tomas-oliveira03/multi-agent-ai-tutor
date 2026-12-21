import { envs } from "@/config";

const REQUEST_TIMEOUT_MS = 30_000;

export const OPENAI_EMBEDDING_MODEL = "text-embedding-3-small";
export const OPENAI_EMBEDDING_DIMENSION = 1536;

type OpenAIEmbeddingResponse = {
    data?: Array<{
        index: number;
        embedding?: number[];
    }>;
};

export async function createEmbedding(input: string): Promise<number[] | null> {
    const embeddings = await createEmbeddings([input]);
    return embeddings[0] ?? null;
}

export async function createEmbeddings(inputs: string[]): Promise<number[][]> {
    if (inputs.length === 0) {
        return [];
    }

    if (!envs.OPENAI_API_KEY) {
        throw new Error("OPENAI_API_KEY is required for embeddings.");
    }

    const response = await fetch("https://api.openai.com/v1/embeddings", {
        method: "POST",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${envs.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
            input: inputs,
            model: OPENAI_EMBEDDING_MODEL,
            encoding_format: "float",
        }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
            `Embedding request failed with ${response.status}: ${errorText}`,
        );
    }

    const body = (await response.json()) as OpenAIEmbeddingResponse;
    const embeddings = (body.data ?? [])
        .slice()
        .sort((a, b) => a.index - b.index)
        .map((item) => item.embedding)
        .filter((embedding): embedding is number[] => Array.isArray(embedding));

    if (embeddings.length !== inputs.length) {
        throw new Error(
            `Expected ${inputs.length} embeddings, received ${embeddings.length}.`,
        );
    }

    return embeddings;
}
