import { envs } from "@/config";
import { Pinecone } from "@pinecone-database/pinecone";

const INDEX_NAME = "project";
const DIMENSION = 1024;
const NAMESPACE = "ns1";
const TOP_K = 5;
const TARGET_THRESHOLD = 0.6;
const MINIMUM_THRESHOLD = 0.2;

export class RagHandler {
    private pc: Pinecone;
    private index!: ReturnType<Pinecone["Index"]>;
    private initPromise: Promise<void>;

    constructor() {
        const apiKey = envs.PINECONE_API_KEY;

        this.pc = new Pinecone({ apiKey });

        this.initPromise = this.init();
    }

    private async init(): Promise<void> {
        const { index, hasJustBeenCreated } = await this.getIndex();
        this.index = index;

        if (hasJustBeenCreated) {
            await this.insertDataInBatches();
        }
    }

    private async getIndex(): Promise<{ index: ReturnType<Pinecone["Index"]>; hasJustBeenCreated: boolean }> {
        const existingIndexes = await this.pc.listIndexes();
        const indexNames = existingIndexes.indexes?.map((i) => i.name) ?? [];
        const created = false;

        if (!indexNames.includes(INDEX_NAME)) {
            throw new Error(
                `Index '${INDEX_NAME}' does not exist. Please create the index before proceeding.`,
            );
        }

        return { index: this.pc.Index(INDEX_NAME), hasJustBeenCreated: created };
    }

    public async query(queryText: string): Promise<string[]> {
        await this.initPromise;

        const embeddings = await this.pc.inference.embed({
            model: "llama-text-embed-v2",
            inputs: [queryText],
            parameters: { inputType: "query" },
        });

        const firstEmbedding = embeddings.data[0];
        const queryEmbedding =
            firstEmbedding && "values" in firstEmbedding
                ? firstEmbedding.values
                : undefined;
        if (!queryEmbedding) {
            return [];
        }

        const results = await this.index
            .namespace(NAMESPACE)
            .query({
                vector: queryEmbedding,
                topK: TOP_K,
                includeValues: false,
                includeMetadata: true,
            });

        const finalResults = (results.matches ?? [])
            .slice()
            .sort((a, b) => (b.score ?? 0) - (a.score ?? 0))
            .filter((m) => (m.score ?? 0) >= MINIMUM_THRESHOLD);

        // eslint-disable-next-line no-console
        console.log(`Found ${finalResults.length} relevant documents for the query.`);

        return finalResults
            .map((m) => (m.metadata as { text?: string } | undefined)?.text)
            .filter((t): t is string => Boolean(t));
    }

    private async insertDataInBatches(): Promise<void> {
        // TODO: Implement data ingestion when the index is created.
    }
}

export default new RagHandler();
