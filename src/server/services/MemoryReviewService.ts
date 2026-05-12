import { AppDataSource } from "@/db";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { MemoryItemState } from "@/helpers/types";
import { logger } from "@/lib/logger";
import { Brackets, In, IsNull } from "typeorm";
import MemoryRetentionPolicy from "./MemoryRetentionPolicy";
import MemoryVectorIndexService from "./MemoryVectorIndexService";

const DEFAULT_REVIEW_BATCH_SIZE = 100;

type ReviewBatchResult = {
    reviewed: number;
    activated: number;
    weakened: number;
    archived: number;
};

class MemoryReviewService {
    async processDueMemories(batchSize = DEFAULT_REVIEW_BATCH_SIZE): Promise<ReviewBatchResult> {
        const candidates = await this.getReviewCandidates(batchSize);
        if (candidates.length === 0) {
            return {
                reviewed: 0,
                activated: 0,
                weakened: 0,
                archived: 0,
            };
        }

        const reviewTime = new Date();
        const changedMemoryItemIds: string[] = [];
        let activated = 0;
        let weakened = 0;
        let archived = 0;

        for (const memoryItem of candidates) {
            const decision = MemoryRetentionPolicy.evaluateMemoryItem(memoryItem);
            const nextArchivedAt = decision.shouldArchive ? reviewTime : null;
            const nextReviewAt = decision.shouldArchive
                ? null
                : MemoryRetentionPolicy.getNextReviewAt(
                    {
                        ...memoryItem,
                        archivedAt: null,
                    },
                    {
                        decision,
                        reviewTime,
                    },
                );

            const stateChanged = memoryItem.state !== decision.nextState;
            const archiveChanged = (
                memoryItem.archivedAt?.getTime() ?? null
            ) !== (nextArchivedAt?.getTime() ?? null);
            const reasonChanged = (memoryItem.forgetReason ?? null) !== (decision.reason ?? null);
            await AppDataSource.getRepository(MemoryItem).update(
                { id: memoryItem.id },
                {
                    state: decision.nextState,
                    archivedAt: nextArchivedAt,
                    forgetReason: decision.reason,
                    lastReviewedAt: reviewTime,
                    nextReviewAt,
                    updatedAt: stateChanged || archiveChanged || reasonChanged ? reviewTime : memoryItem.updatedAt,
                },
            );

            if (decision.nextState === MemoryItemState.ACTIVE) {
                activated += 1;
            } else if (decision.nextState === MemoryItemState.WEAK) {
                weakened += 1;
            } else {
                archived += 1;
            }

            if (stateChanged || archiveChanged || reasonChanged) {
                changedMemoryItemIds.push(memoryItem.id);
            }
        }

        if (changedMemoryItemIds.length > 0) {
            await this.reindexMemoryItems(changedMemoryItemIds);
        }

        return {
            reviewed: candidates.length,
            activated,
            weakened,
            archived,
        };
    }

    async markMemoriesRetrieved(memoryItemIds: string[]): Promise<void> {
        const uniqueIds = Array.from(new Set(memoryItemIds.filter(Boolean)));
        if (uniqueIds.length === 0) {
            return;
        }

        const repository = AppDataSource.getRepository(MemoryItem);
        const memoryItems = await repository.find({
            where: {
                id: In(uniqueIds),
                archivedAt: IsNull(),
            },
        });

        if (memoryItems.length === 0) {
            return;
        }

        const now = new Date();
        for (const memoryItem of memoryItems) {
            const nextRetrievalCount = memoryItem.retrievalCount + 1;
            const nextReviewAt = MemoryRetentionPolicy.getNextReviewAt({
                ...memoryItem,
                lastRetrievedAt: now,
                retrievalCount: nextRetrievalCount,
            }, {
                effectiveState: memoryItem.state,
            });

            await repository.update(
                { id: memoryItem.id },
                {
                    lastRetrievedAt: now,
                    retrievalCount: nextRetrievalCount,
                    nextReviewAt,
                    updatedAt: memoryItem.updatedAt,
                },
            );
        }
    }

    private async getReviewCandidates(limit: number): Promise<MemoryItem[]> {
        const now = new Date();

        return AppDataSource.getRepository(MemoryItem)
            .createQueryBuilder("memoryItem")
            .where("memoryItem.archivedAt IS NULL")
            .andWhere(new Brackets((qb) => {
                qb.where("memoryItem.nextReviewAt IS NULL")
                    .orWhere("memoryItem.nextReviewAt <= :now", { now });
            }))
            .orderBy("COALESCE(memoryItem.nextReviewAt, memoryItem.createdAt)", "ASC")
            .addOrderBy("memoryItem.lastSeenAt", "ASC")
            .limit(limit)
            .getMany();
    }

    private async reindexMemoryItems(memoryItemIds: string[]): Promise<void> {
        try {
            const memoryItems = await AppDataSource.getRepository(MemoryItem).find({
                where: { id: In(memoryItemIds) },
            });

            await MemoryVectorIndexService.upsertMemoryItems(memoryItems);
        } catch (error) {
            logger.error("Failed to reindex reviewed memory items", {
                memoryItemIds,
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }
}

export default new MemoryReviewService();
