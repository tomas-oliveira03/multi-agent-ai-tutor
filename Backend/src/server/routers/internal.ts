import express, { Request, Response } from "express";
import { z } from "zod";
import { envs } from "@/config";
import { QueueMessageWebhookSchema } from "../schemas/internal-webhook";
import { webSocketEvents } from "../services/WebSocketEvents";

const router = express.Router();

router.post("/queue/message", async (req: Request, res: Response) => {
    try {
        const secretHeader = req.headers["x-internal-webhook-secret"];
        const secret = Array.isArray(secretHeader) ? secretHeader[0] : secretHeader;

        if (secret !== envs.INTERNAL_WEBHOOK_SECRET) {
            return res.status(401).json({ message: "Invalid webhook secret" });
        }

        const payload = QueueMessageWebhookSchema.parse(req.body);

        if (payload.status === "completed") {
            webSocketEvents.chatMessageCompleted(
                payload.userId,
                payload.chatId,
                payload.studentMessageId,
                payload.tutorMessageId,
                payload.content,
                payload.createdAt,
            );

            if (payload.previewText !== undefined) {
                webSocketEvents.chatPreviewTextUpdated(
                    payload.userId,
                    payload.chatId,
                    payload.previewText,
                );
            }
        } else {
            webSocketEvents.chatMessageFailed(
                payload.userId,
                payload.chatId,
                payload.studentMessageId,
                payload.error,
            );
        }

        return res.status(204).send();
    }
    catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                message: "Validation error",
                errors: error.issues,
            });
        }

        return res.status(500).json({
            message: error instanceof Error ? error.message : String(error),
        });
    }
});

export default router;
