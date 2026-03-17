import { b } from "@/baml/baml_client";
import type { MemoryDistillerInput } from "@/baml/baml_client";
import { ChatRole } from "@/baml/baml_client";
import { AppDataSource } from "@/db";
import { MemoryCheckpoint } from "@/db/entities/MemoryCheckpoint";
import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { Message } from "@/db/entities/Message";
import { Profile } from "@/db/entities/Profile";
import { SenderType } from "@/helpers/types";
import { Brackets } from "typeorm";

const MIN_MESSAGES_TO_CONSOLIDATE = 4;
const MAX_MESSAGES_PER_EPISODE = 8;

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

        await AppDataSource.transaction(async (manager) => {
            await manager.getRepository(MemoryEpisode).insert({
                userId,
                chatId,
                startMessageId: startMessage.id,
                endMessageId: endMessage.id,
                summaryShort: distillation.summary_short.trim(),
                summaryLong: distillation.summary_long?.trim() || null,
                themeKey: this.normalizeThemeKey(distillation.theme_key, distillation.theme_label),
                themeLabel: this.normalizeThemeLabel(distillation.theme_label, distillation.theme_key),
                importance: this.clampScore(distillation.importance),
                confidence: this.clampScore(distillation.confidence),
                sourceMessageCount: messages.length,
            });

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

    private clampScore(value: number): number {
        if (!Number.isFinite(value)) {
            return 50;
        }

        return Math.max(0, Math.min(100, Math.round(value)));
    }
}

export default new MemoryConsolidationService();
