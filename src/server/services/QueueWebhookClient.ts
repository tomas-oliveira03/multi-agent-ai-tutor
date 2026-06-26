import { envs } from "@/config";
import { logger } from "@/lib/logger";

type QueueWebhookPayload =
    {
        status: "completed";
        jobId: string;
        userId: string;
        chatId: string;
        studentMessageId: string;
        tutorMessageId: string;
        content: string;
        createdAt: string;
        previewText?: string;
    }
    |
    {
        status: "failed";
        jobId: string;
        userId: string;
        chatId: string;
        studentMessageId: string;
        error: string;
    };

const QUEUE_WEBHOOK_PATH = "/api/internal/queue/message";

export async function sendQueueWebhook(payload: QueueWebhookPayload): Promise<void> {
    const response = await fetch(`${envs.BACKEND_BASE_URL}${QUEUE_WEBHOOK_PATH}`, {
        method: "POST",
        headers: {
            "content-type": "application/json",
            "x-internal-webhook-secret": envs.INTERNAL_WEBHOOK_SECRET,
        },
        body: JSON.stringify(payload),
    });

    if (!response.ok) {
        const body = await response.text().catch(() => "");
        logger.error("Queue webhook failed", {
            status: response.status,
            body,
            payload,
        });

        throw new Error(`Queue webhook failed with status ${response.status}`);
    }
}
