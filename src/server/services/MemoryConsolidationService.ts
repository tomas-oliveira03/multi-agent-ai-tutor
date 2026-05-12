import { b } from "@/baml/baml_client";
import type { MemoryDistillerInput } from "@/baml/baml_client";
import { ChatRole } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { MemoryCheckpoint } from "@/db/entities/MemoryCheckpoint";
import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { MemoryItemKind, MemoryItemState, SenderType } from "@/helpers/types";
import { logger } from "@/lib/logger";
import { createHash } from "crypto";
import { Brackets, EntityManager, In } from "typeorm";
import MemoryRetentionPolicy from "./MemoryRetentionPolicy";
import MemoryVectorIndexService from "./MemoryVectorIndexService";

const MIN_MESSAGES_TO_CONSOLIDATE = 4;
const MAX_MESSAGES_PER_EPISODE = 8;
const VALID_MEMORY_ITEM_KINDS = new Set(Object.values(MemoryItemKind));

type DistilledMemoryItem = {
    kind: string;
    content: string;
    confidence: number;
    salience: number;
};

class MemoryConsolidationService {
    async consolidateChat(chatId: string, userId: string): Promise<boolean> {
        const checkpointRepository = AppDataSource.getRepository(MemoryCheckpoint);
        const checkpoint = await checkpointRepository.findOne({
            where: { userId, chatId },
        });

        const messages = await this.getPendingMessages(chatId, checkpoint);
        if (messages.length < MIN_MESSAGES_TO_CONSOLIDATE) {
            return false;
        }

        const profile = await AppDataSource.getRepository(Profile).findOne({
            where: { userId },
        });

        const distillation = await this.distillMessages(messages, profile?.summary ?? null);
        const startMessage = messages[0]!;
        const endMessage = messages[messages.length - 1]!;
        const themeKey = this.normalizeThemeKey(distillation.theme_key, distillation.theme_label);
        const themeLabel = this.normalizeThemeLabel(distillation.theme_label, distillation.theme_key);
        let sourceEpisodeId: string | undefined;
        let indexedMemoryItemIds: string[] = [];

        await AppDataSource.transaction(async (manager) => {
            const insertedEpisode = await manager.getRepository(MemoryEpisode).insert({
                userId,
                chatId,
                startMessageId: startMessage.id,
                endMessageId: endMessage.id,
                summaryShort: distillation.summary_short.trim(),
                summaryLong: distillation.summary_long?.trim() || null,
                themeKey,
                themeLabel,
                importance: this.clampScore(distillation.importance),
                confidence: this.clampScore(distillation.confidence),
                sourceMessageCount: messages.length,
            });
            sourceEpisodeId = insertedEpisode.identifiers[0]?.id as string | undefined;

            if (sourceEpisodeId) {
                indexedMemoryItemIds = await this.upsertMemoryItems(manager, {
                    userId,
                    sourceEpisodeId,
                    themeKey,
                    memoryItems: distillation.memory_items ?? [],
                    referenceTime: endMessage.createdAt,
                });
            }

            if (!checkpoint) {
                await manager.getRepository(MemoryCheckpoint).insert({
                    userId,
                    chatId,
                    lastProcessedMessageId: endMessage.id,
                    lastProcessedMessageCreatedAt: endMessage.createdAt,
                    updatedAt: new Date(),
                });
                return;
            }

            await manager.getRepository(MemoryCheckpoint).update(
                { id: checkpoint.id },
                {
                    lastProcessedMessageId: endMessage.id,
                    lastProcessedMessageCreatedAt: endMessage.createdAt,
                    updatedAt: new Date(),
                },
            );
        });

        if (sourceEpisodeId) {
            await this.indexConsolidatedMemory(sourceEpisodeId, indexedMemoryItemIds);
        }

        return true;
    }

    private async getPendingMessages(chatId: string, checkpoint: MemoryCheckpoint | null): Promise<Message[]> {
        const query = AppDataSource.getRepository(Message)
            .createQueryBuilder("message")
            .where("message.chatId = :chatId", { chatId })
            .orderBy("message.createdAt", "ASC")
            .addOrderBy("message.id", "ASC")
            .take(MAX_MESSAGES_PER_EPISODE);

        if (checkpoint?.lastProcessedMessageCreatedAt && checkpoint.lastProcessedMessageId) {
            query.andWhere(new Brackets((qb) => {
                qb.where("message.createdAt > :createdAt", {
                    createdAt: checkpoint.lastProcessedMessageCreatedAt,
                }).orWhere(
                    "message.createdAt = :createdAt AND message.id > :messageId",
                    {
                        createdAt: checkpoint.lastProcessedMessageCreatedAt,
                        messageId: checkpoint.lastProcessedMessageId,
                    },
                );
            }));
        }

        return query.getMany();
    }

    private async distillMessages(messages: Message[], profileSummary: string | null) {
        const payload: MemoryDistillerInput = {
            chatHistory: messages.map((message) => ({
                role: message.senderType === SenderType.STUDENT ? ChatRole.Student : ChatRole.Tutor,
                content: message.content,
            })),
            profile_summary: profileSummary,
        };

        return b.MemoryDistillerRequest(payload);
    }

    private async upsertMemoryItems(
        manager: EntityManager,
        params: {
            userId: string;
            sourceEpisodeId: string;
            themeKey: string;
            memoryItems: DistilledMemoryItem[];
            referenceTime: Date;
        },
    ): Promise<string[]> {
        const { userId, sourceEpisodeId, themeKey, memoryItems, referenceTime } = params;
        const memoryItemRepository = manager.getRepository(MemoryItem);
        const affectedIds: string[] = [];

        for (const memoryItem of memoryItems) {
            const normalized = this.normalizeMemoryItem(memoryItem, themeKey);
            if (!normalized) {
                continue;
            }

            const existing = await memoryItemRepository.findOne({
                where: {
                    userId,
                    dedupeKey: normalized.dedupeKey,
                },
            });

            if (!existing) {
                const nextReviewAt = MemoryRetentionPolicy.getNextReviewAt({
                    archivedAt: null,
                    confidence: normalized.confidence,
                    kind: normalized.kind,
                    lastRetrievedAt: null,
                    lastSeenAt: referenceTime,
                    reinforcementCount: 1,
                    retrievalCount: 0,
                    salience: normalized.salience,
                    state: MemoryItemState.ACTIVE,
                });

                const insertedMemoryItem = await memoryItemRepository.insert({
                    userId,
                    sourceEpisodeId,
                    kind: normalized.kind,
                    themeKey: normalized.themeKey,
                    content: normalized.content,
                    dedupeKey: normalized.dedupeKey,
                    confidence: normalized.confidence,
                    salience: normalized.salience,
                    reinforcementCount: 1,
                    state: MemoryItemState.ACTIVE,
                    firstSeenAt: referenceTime,
                    lastSeenAt: referenceTime,
                    lastRetrievedAt: null,
                    retrievalCount: 0,
                    lastReviewedAt: null,
                    nextReviewAt,
                    forgetReason: null,
                    updatedAt: new Date(),
                    archivedAt: null,
                });
                const insertedId = insertedMemoryItem.identifiers[0]?.id as string | undefined;
                if (insertedId) {
                    affectedIds.push(insertedId);
                }
                continue;
            }

            const nextReinforcementCount = existing.reinforcementCount + 1;
            const nextConfidence = Math.max(existing.confidence, normalized.confidence);
            const nextSalience = Math.max(existing.salience, normalized.salience);
            const nextReviewAt = MemoryRetentionPolicy.getNextReviewAt({
                archivedAt: null,
                confidence: nextConfidence,
                kind: normalized.kind,
                lastRetrievedAt: existing.lastRetrievedAt,
                lastSeenAt: referenceTime,
                reinforcementCount: nextReinforcementCount,
                retrievalCount: existing.retrievalCount,
                salience: nextSalience,
                state: MemoryItemState.ACTIVE,
            });

            await memoryItemRepository.update(
                { id: existing.id },
                {
                    sourceEpisodeId,
                    kind: normalized.kind,
                    themeKey: normalized.themeKey,
                    content: normalized.content,
                    confidence: nextConfidence,
                    salience: nextSalience,
                    reinforcementCount: nextReinforcementCount,
                    state: MemoryItemState.ACTIVE,
                    lastSeenAt: referenceTime,
                    forgetReason: null,
                    nextReviewAt,
                    updatedAt: new Date(),
                    archivedAt: null,
                },
            );
            affectedIds.push(existing.id);
        }

        return affectedIds;
    }

    private normalizeThemeKey(themeKey: string, themeLabel: string): string {
        const base = (themeKey || themeLabel || "chat_memory")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "_")
            .replace(/^_+|_+$/g, "");

        return base || "chat_memory";
    }

    private normalizeThemeLabel(themeLabel: string, themeKey: string): string {
        const value = (themeLabel || themeKey || "Memoria da conversa").trim();
        return value.slice(0, 200);
    }

    private normalizeMemoryItem(memoryItem: DistilledMemoryItem, themeKey: string) {
        const kind = this.normalizeMemoryItemKind(memoryItem.kind);
        if (!kind) {
            return null;
        }

        const content = memoryItem.content.trim().replace(/\s+/g, " ").slice(0, 400);
        if (content.length < 12) {
            return null;
        }

        return {
            kind,
            themeKey,
            content,
            dedupeKey: this.buildMemoryItemDedupeKey(kind, themeKey, content),
            confidence: this.clampScore(memoryItem.confidence),
            salience: this.clampScore(memoryItem.salience),
        };
    }

    private normalizeMemoryItemKind(value: string): MemoryItemKind | null {
        const normalized = value.trim().toLowerCase() as MemoryItemKind;
        if (!VALID_MEMORY_ITEM_KINDS.has(normalized)) {
            return null;
        }

        return normalized;
    }

    private buildMemoryItemDedupeKey(kind: MemoryItemKind, themeKey: string, content: string): string {
        const normalizedContent = content
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, " ")
            .trim();

        return createHash("sha1")
            .update(`${kind}:${themeKey}:${normalizedContent}`)
            .digest("hex");
    }

    private clampScore(value: number): number {
        if (!Number.isFinite(value)) {
            return 50;
        }

        return Math.max(0, Math.min(100, Math.round(value)));
    }

    private async indexConsolidatedMemory(
        sourceEpisodeId: string,
        memoryItemIds: string[],
    ): Promise<void> {
        try {
            const episode = await AppDataSource.getRepository(MemoryEpisode).findOne({
                where: { id: sourceEpisodeId },
            });
            if (!episode) {
                return;
            }

            const memoryItems = memoryItemIds.length > 0
                ? await AppDataSource.getRepository(MemoryItem).find({
                    where: { id: In(memoryItemIds) },
                })
                : [];

            await MemoryVectorIndexService.upsertEpisodeAndItems(episode, memoryItems);
        } catch (error) {
            logger.error("Failed to index consolidated memory in Qdrant", {
                sourceEpisodeId,
                memoryItemIds,
                error: error instanceof Error ? error.message : String(error),
            });
        }
    }
}

export default new MemoryConsolidationService();
