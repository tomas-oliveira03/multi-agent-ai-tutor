import { initializeDatabase, AppDataSource } from "@/db";
import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { OPENAI_EMBEDDING_DIMENSION } from "@/lib/openaiEmbeddings";
import {
    createCollectionIfMissing,
    extractVectorSize,
    getCollection,
} from "@/lib/qdrant";
import MemoryVectorIndexService from "@/server/services/MemoryVectorIndexService";
import { QDRANT_MEMORY_COLLECTION } from "@/server/services/vectorCollections";

const PAGE_SIZE = 100;

async function main(): Promise<void> {
    await initializeDatabase();

    try {
        await ensureMemoryCollection();
        await backfillEpisodes();
        await backfillMemoryItems();
    } finally {
        await AppDataSource.destroy();
    }
}

async function ensureMemoryCollection(): Promise<void> {
    await createCollectionIfMissing(
        QDRANT_MEMORY_COLLECTION,
        OPENAI_EMBEDDING_DIMENSION,
    );

    const collection = await getCollection(QDRANT_MEMORY_COLLECTION);
    if (!collection) {
        throw new Error(`Failed to load Qdrant collection '${QDRANT_MEMORY_COLLECTION}'.`);
    }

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

async function backfillEpisodes(): Promise<void> {
    let offset = 0;

    while (true) {
        const episodes = await AppDataSource.getRepository(MemoryEpisode).find({
            order: { createdAt: "ASC", id: "ASC" },
            skip: offset,
            take: PAGE_SIZE,
        });

        if (episodes.length === 0) {
            return;
        }

        await MemoryVectorIndexService.upsertEpisodes(episodes);
        offset += episodes.length;
        console.log(`Backfilled ${offset} memory episodes.`);
    }
}

async function backfillMemoryItems(): Promise<void> {
    let offset = 0;

    while (true) {
        const memoryItems = await AppDataSource.getRepository(MemoryItem).find({
            order: { createdAt: "ASC", id: "ASC" },
            skip: offset,
            take: PAGE_SIZE,
        });

        if (memoryItems.length === 0) {
            return;
        }

        await MemoryVectorIndexService.upsertMemoryItems(memoryItems);
        offset += memoryItems.length;
        console.log(`Backfilled ${offset} memory items.`);
    }
}

main().catch((error) => {
    const message = error instanceof Error ? error.message : String(error);
    console.error(`Memory backfill failed: ${message}`);
    process.exit(1);
});
