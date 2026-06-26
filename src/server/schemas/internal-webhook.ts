import { z } from "zod";

export const QueueMessageCompletedWebhookSchema = z.object({
    status: z.literal("completed"),
    jobId: z.string(),
    userId: z.string(),
    chatId: z.string(),
    studentMessageId: z.string(),
    tutorMessageId: z.string(),
    content: z.string(),
    createdAt: z.string().datetime(),
    previewText: z.string().optional(),
});

export const QueueMessageFailedWebhookSchema = z.object({
    status: z.literal("failed"),
    jobId: z.string(),
    userId: z.string(),
    chatId: z.string(),
    studentMessageId: z.string(),
    error: z.string(),
});

export const QueueMessageWebhookSchema = z.discriminatedUnion("status", [
    QueueMessageCompletedWebhookSchema,
    QueueMessageFailedWebhookSchema,
]);
