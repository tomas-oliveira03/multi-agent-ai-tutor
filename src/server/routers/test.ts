import express, { Request, Response } from "express";
import OrchestratorAgent from "@/agents/OrchestratorAgent";
import { AppDataSource } from "@/db";
import { Chat } from "@/db/entities/Chat";

const router = express.Router();

// Test route: run orchestrator on recent chat history and return the result
router.post("/orchestrator/:chatId", async (req: Request, res: Response) => {
    try {
        const chatId = req.params.chatId as string;

        const chatExists = await AppDataSource.getRepository(Chat).findOne({
            where: {
                id: chatId
            }
        });
        if (!chatExists) {
            return res.status(404).json({ message: "Chat not found" });
        }

        const result = await OrchestratorAgent.handleRequest(chatId);

        return res.status(200).json({ chatId, result });
    } catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

export default router;
