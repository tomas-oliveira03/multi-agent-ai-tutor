import { AppDataSource } from "@/db";
import express, { Request, Response } from "express";
import { z } from "zod";
import { User } from "@/db/entities/User";
import { Chat } from "@/db/entities/Chat";
import { CreateChatSchema } from "../schemas/chat";
import { CreateMessageSchema } from "../schemas/message";
import { Message } from "@/db/entities/Message";
import { SenderType } from "@/helpers/types";
import TaskDispatcher from "../services/TaskDispatcher";
import { updateChatPreview } from "../services/chatPreview";
import { logger } from "@/lib/logger";
import { sendMemoryConsolidation } from "@/queues/tasks";

const router = express.Router();

router.get("/user/:userId", async (req: Request, res: Response) => {
    try {
        const user = await AppDataSource.getRepository(User).findOne({
            where: {
                    id: req.params.userId   
            },
            relations: {
                chats: true
            }
        });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.status(200).json(user.chats);
    }
    catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

router.get("/:chatId", async (req: Request, res: Response) => {
    try {
        const chatId = req.params.chatId as string;
    
        const chat = await AppDataSource.getRepository(Chat).findOne({ 
            where: {
                id: chatId
            },
            relations: {
                messages: true
            }
        });
        if (!chat) {
            return res.status(404).json({ message: "Chat not found" });
        }

        return res.status(200).json({
            id: chat.id,
            userId: chat.userId,
            previewText: chat.previewText,
            createdAt: chat.createdAt,
            updatedAt: chat.updatedAt,
            messages: chat.messages.map(m => ({
                id: m.id,
                senderType: m.senderType,
                content: m.content,
                createdAt: m.createdAt
            })).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
        });
    }
    catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

router.post("/", async (req: Request, res: Response) => {
    try {
        const validatedData = CreateChatSchema.parse(req.body);

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                id: validatedData.userId
            }
        });
        if (!userExists) {
            return res.status(409).json({ message: "User does not exist" });
        }

        const chat = await AppDataSource.getRepository(Chat).insert({
            userId: validatedData.userId,
            previewText: "New Chat",
            messageCount: 0
        });

        const chatId = chat.identifiers[0]!.id;

        return res.status(201).json({ 
            id: chatId,
            userId: validatedData.userId,
            previewText: "New Chat",
            createdAt: new Date(),
            updatedAt: new Date()
        });
    }
    catch (error) {

        if (error instanceof z.ZodError) {
            return res.status(400).json({
                message: "Validation error",
                errors: error.issues
            });
        }

        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }   
});


router.post("/message", async (req: Request, res: Response) => {
    try {
        const validatedData = CreateMessageSchema.parse(req.body);

        const chat = await AppDataSource.getRepository(Chat).findOne({
            where: {
                id: validatedData.chatId
            }
        });
        if (!chat) {
            return res.status(404).json({ message: "Chat not found" });
        }

        await AppDataSource.transaction(async (tx) => {
            await tx.getRepository(Message).insert({
                chatId: validatedData.chatId,
                senderType: SenderType.STUDENT,
                content: validatedData.content
            });

            await tx.getRepository(Chat).update(validatedData.chatId, {
                messageCount: () => "messageCount + 1",
                updatedAt: new Date()
            });
        });


        const user = await AppDataSource.getRepository(User).findOne({
            where: {
                id: chat.userId
            },
            relations: {
                profile: true
            }
        });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const response = await TaskDispatcher.dispatchOrchestratorTask(validatedData.chatId, user.profile.id);

        const newMessage = await AppDataSource.transaction(async (tx) => {
            const insertedMessage = await tx.getRepository(Message).insert({
                chatId: validatedData.chatId,
                senderType: SenderType.TUTOR,
                content: response
            });

            await tx.getRepository(Chat).update(validatedData.chatId, {
                messageCount: () => "messageCount + 1",
                updatedAt: new Date()
            });

            return insertedMessage;
        });

        TaskDispatcher.checkProfilingTaskTrigger(validatedData.chatId, user.profile.id);
        await sendMemoryConsolidation({
            chatId: validatedData.chatId,
            userId: chat.userId,
        });

        const newMesageId = newMessage.identifiers[0]!.id;

        // Refresh the placeholder preview only for the chat's first exchange.
        const shouldRefreshPreview = chat.messageCount === 0;
        if (shouldRefreshPreview) {
            updateChatPreview(chat.userId, validatedData.chatId);
        }

        return res.status(201).json({ 
            id: newMesageId,
            content: response,
            createdAt: new Date()
        });
    }
    catch (error) {
        if (error instanceof z.ZodError) {
            return res.status(400).json({
                message: "Validation error",
                errors: error.issues
            });
        }

        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});



export default router;
