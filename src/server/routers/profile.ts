import { AppDataSource } from "@/db";
import { ProfileHistory } from "@/db/entities/ProfileHistory";
import { User } from "@/db/entities/User";
import express, { Request, Response } from "express";

const router = express.Router();

router.get("/user/:userId/history", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                id: userId
            },
        });
        if (!userExists) {
            return res.status(404).json({ message: "User not found" });
        }

        const profileHistory = await AppDataSource.getRepository(ProfileHistory).find({
            where: {
                userId,
            },
            order: {
                createdAt: "ASC",
            },
        });

        const finalPayload = profileHistory.map(ph => ({
            id: ph.id,
            globalLevel: ph.globalLevel,
            confidence: ph.confidence,
            topicLevels: ph.topicLevels,
            strengths: ph.strengths,
            preferedStyle: ph.preferedStyle,
            preferedDetail: ph.preferedDetail,
            preferedTone: ph.preferedTone,
            summary: ph.summary,
            createdAt: ph.createdAt
        }));

        return res.status(200).json(finalPayload);
    }
    catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

export default router;
