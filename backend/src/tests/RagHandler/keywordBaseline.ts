import { HistoryChunk } from "./shared";

interface IndexedChunk {
    chunk: HistoryChunk;
    length: number;
    termFrequencies: Map<string, number>;
}

export interface KeywordBaselineResult {
    chunkId: string;
    source: string;
    text: string;
    score: number;
}

const BM25_K1 = 1.2;
const BM25_B = 0.75;
const PORTUGUESE_STOPWORDS = new Set([
    "a", "ao", "aos", "aquela", "aquele", "aqueles", "as", "com", "como", "da", "das",
    "de", "do", "dos", "e", "em", "entre", "era", "eram", "essa", "esse", "esta", "este",
    "foi", "mais", "mas", "na", "nas", "no", "nos", "o", "os", "ou", "para", "pela",
    "pelas", "pelo", "pelos", "por", "qual", "que", "quem", "se", "sem", "sobre", "sua",
    "suas", "são", "um", "uma", "uns", "umas",
]);

export class KeywordBaselineRanker {
    private readonly indexedChunks: IndexedChunk[];
    private readonly inverseDocumentFrequency = new Map<string, number>();
    private readonly averageChunkLength: number;

    constructor(chunks: HistoryChunk[]) {
        this.indexedChunks = chunks.map((chunk) => {
            const tokens = tokenize(chunk.text);
            const termFrequencies = new Map<string, number>();

            for (const token of tokens) {
                termFrequencies.set(token, (termFrequencies.get(token) ?? 0) + 1);
            }

            return {
                chunk,
                length: tokens.length,
                termFrequencies,
            };
        });

        const documentFrequencies = new Map<string, number>();
        for (const indexedChunk of this.indexedChunks) {
            for (const token of indexedChunk.termFrequencies.keys()) {
                documentFrequencies.set(token, (documentFrequencies.get(token) ?? 0) + 1);
            }
        }

        const totalDocuments = Math.max(this.indexedChunks.length, 1);
        for (const [token, documentFrequency] of documentFrequencies.entries()) {
            const idf = Math.log(1 + (totalDocuments - documentFrequency + 0.5) / (documentFrequency + 0.5));
            this.inverseDocumentFrequency.set(token, idf);
        }

        const totalLength = this.indexedChunks.reduce((sum, chunk) => sum + chunk.length, 0);
        this.averageChunkLength = totalLength / Math.max(this.indexedChunks.length, 1);
    }

    public rank(query: string, limit: number): KeywordBaselineResult[] {
        const queryTokens = Array.from(new Set(tokenize(query)));
        if (queryTokens.length === 0 || limit <= 0) {
            return [];
        }

        const scoredResults = this.indexedChunks
            .map((indexedChunk) => ({
                indexedChunk,
                score: this.scoreChunk(indexedChunk, queryTokens),
            }))
            .filter((result) => result.score > 0)
            .sort((left, right) => {
                if (right.score !== left.score) {
                    return right.score - left.score;
                }

                return left.indexedChunk.chunk.chunk_id.localeCompare(right.indexedChunk.chunk.chunk_id);
            })
            .slice(0, limit);

        return scoredResults.map(({ indexedChunk, score }) => ({
            chunkId: indexedChunk.chunk.chunk_id,
            source: indexedChunk.chunk.source,
            text: indexedChunk.chunk.text,
            score,
        }));
    }

    private scoreChunk(indexedChunk: IndexedChunk, queryTokens: string[]): number {
        let score = 0;

        for (const token of queryTokens) {
            const termFrequency = indexedChunk.termFrequencies.get(token) ?? 0;
            if (termFrequency === 0) {
                continue;
            }

            const idf = this.inverseDocumentFrequency.get(token) ?? 0;
            const numerator = termFrequency * (BM25_K1 + 1);
            const denominator = termFrequency + BM25_K1 * (
                1 - BM25_B + BM25_B * indexedChunk.length / Math.max(this.averageChunkLength, 1)
            );

            score += idf * (numerator / denominator);
        }

        return score;
    }
}

function tokenize(text: string): string[] {
    return normalizeText(text)
        .split(/[^a-z0-9]+/u)
        .filter((token) => token.length >= 3 && !PORTUGUESE_STOPWORDS.has(token));
}

function normalizeText(text: string): string {
    return text
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase();
}
