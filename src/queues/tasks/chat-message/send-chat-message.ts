import { Job } from "bullmq";
import { Message } from "@/db/entities/Message";
import { Chat } from "@/db/entities/Chat";
import { AppDataSource } from "@/db";
import { SenderType } from "@/helpers/types";
import { logger } from "@/lib/logger";
import { TaskWork } from "@/queues/types";
import TaskDispatcher from "@/server/services/TaskDispatcher";
import { refreshChatPreview } from "@/server/services/chatPreview";
import { sendQueueWebhook } from "@/server/services/QueueWebhookClient";
import { BASE_OPTIONS, tasksQueue } from "../queue";
import { sendMemoryConsolidation } from "../memory";

const CHAT_MESSAGE = "chat-message" as const;

type ChatMessageJob = {
    chatId: string;
    userId: string;
    profileId: string;
    studentMessageId: string;
    shouldRefreshPreview: boolean;
};

export const sendChatMessage = async (payload: ChatMessageJob) => {
    return tasksQueue.add(
        CHAT_MESSAGE,
        payload,
        BASE_OPTIONS,
    );
};

const handleChatMessage = async (job: Job<ChatMessageJob>) => {
    const { chatId, userId, profileId, studentMessageId, shouldRefreshPreview } = job.data;

    try {
        const response = await TaskDispatcher.dispatchOrchestratorTask(chatId, profileId);

        const tutorMessage = await AppDataSource.transaction(async (tx) => {
            const insertResult = await tx.getRepository(Message).insert({
                chatId,
                senderType: SenderType.TUTOR,
                content: response,
            });

            await tx.getRepository(Chat).update(chatId, {
                messageCount: () => "messageCount + 1",
                updatedAt: new Date(),
            });

            return tx.getRepository(Message).findOneByOrFail({
                id: insertResult.identifiers[0]!.id,
            });
        });

        try {
            await TaskDispatcher.checkProfilingTaskTrigger(chatId, profileId);
            await sendMemoryConsolidation({
                chatId,
                userId,
            });

            const previewText = shouldRefreshPreview
                ? await refreshChatPreview(chatId)
                : undefined;

            await sendQueueWebhook({
                status: "completed",
                jobId: job.id ?? "",
                userId,
                chatId,
                studentMessageId,
                tutorMessageId: tutorMessage.id,
                content: tutorMessage.content,
                createdAt: tutorMessage.createdAt.toISOString(),
                previewText,
            });
        }
        catch (postPersistError) {
            logger.error("Chat message post-processing failed", {
                chatId,
                userId,
                studentMessageId,
                tutorMessageId: tutorMessage.id,
                error: postPersistError instanceof Error ? postPersistError.message : String(postPersistError),
            });
        }

        logger.info("Processed chat message job", {
            chatId,
            userId,
            studentMessageId,
            tutorMessageId: tutorMessage.id,
        });

        return {
            tutorMessageId: tutorMessage.id,
        };
    }
    catch (error) {
        const attempts = job.opts.attempts ?? 1;
        const isFinalAttempt = job.attemptsMade + 1 >= attempts;

        if (isFinalAttempt) {
            try {
                await sendQueueWebhook({
                    status: "failed",
                    jobId: job.id ?? "",
                    userId,
                    chatId,
                    studentMessageId,
                    error: error instanceof Error ? error.message : String(error),
                });
            }
            catch (webhookError) {
                logger.error("Failed to send chat message failure webhook", {
                    chatId,
                    userId,
                    studentMessageId,
                    error: webhookError instanceof Error ? webhookError.message : String(webhookError),
                });
            }
        }

        throw error;
    }
};

export const chatMessage: TaskWork = {
    name: CHAT_MESSAGE,
    handler: handleChatMessage,
};
