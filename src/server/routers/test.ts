import express, { Request, Response } from "express";
import OrchestratorAgent from "@/agents/OrchestratorAgent";
import ExplanationAgent from "@/agents/ExplanationAgent";
import QuestionAgent from "@/agents/QuestionAgent";
import ProfilingAgent from "@/agents/ProfilingAgent";
import GraderAgent from "@/agents/GraderAgent";
import { AppDataSource } from "@/db";
import { Chat } from "@/db/entities/Chat";
import { Profile } from "@/db/entities/Profile";
import { User } from "@/db/entities/User";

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

// Test route: run explanation agent on recent chat history and return the result
router.post("/explanation/:userId/:chatId", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;
        const chatId = req.params.chatId as string;

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                id: userId
            },
            relations: {
                profile: true
            }
        });
        if (!userExists) {
            return res.status(404).json({ message: "User not found" });
        }
        if (!userExists.profile) {
            return res.status(404).json({ message: "Profile not found" });
        }

        const chatExists = await AppDataSource.getRepository(Chat).findOne({
            where: {
                id: chatId
            }
        });
        if (!chatExists) {
            return res.status(404).json({ message: "Chat not found" });
        }

        const result = await ExplanationAgent.handleRequest(userExists.profile.id, chatId);

        return res.status(200).json({ profileId: userExists.profile.id, chatId, result });
    } catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

// Test route: run question agent for a user's profile
router.post("/question/:userId", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: { id: userId },
            relations: { profile: true },
        });
        if (!userExists) {
            return res.status(404).json({ message: "User not found" });
        }
        if (!userExists.profile) {
            return res.status(404).json({ message: "Profile not found" });
        }

        const result = await QuestionAgent.handleRequest(userExists.profile.id, userExists.profile.id, null, null);

        return res.status(200).json({ profileId: userExists.profile.id, result });
    } catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

// Test route: run profiling agent on recent chat history and update profile
router.post("/profiling/:userId/:chatId", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;
        const chatId = req.params.chatId as string;

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                id: userId
            },
            relations: {
                profile: true
            }
        });
        if (!userExists) {
            return res.status(404).json({ message: "User not found" });
        }
        if (!userExists.profile) {
            return res.status(404).json({ message: "Profile not found" });
        }

        const chatExists = await AppDataSource.getRepository(Chat).findOne({
            where: {
                id: chatId
            }
        });
        if (!chatExists) {
            return res.status(404).json({ message: "Chat not found" });
        }

        await ProfilingAgent.handleRequest(userExists.profile.id, chatId);

        return res.status(200).json({ profileId: userExists.profile.id, chatId });
    } catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

// Test route: run grader agent on recent chat history and return the result
router.post("/grader/:chatId", async (req: Request, res: Response) => {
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

        const result = await GraderAgent.handleRequest(chatId);

        return res.status(200).json({ chatId, result });
    } catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

export default router;
