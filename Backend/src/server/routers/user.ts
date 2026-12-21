import { AppDataSource } from "@/db";
import express, { Request, Response } from "express";
import { User } from "@/db/entities/User";
import { z } from "zod";
import { UpdateUserProfileSchema } from "../schemas/auth";

const router = express.Router();

router.get("/", async (req: Request, res: Response) => {
    try {
        const users = await AppDataSource.getRepository(User).find();

        return res.status(200).json(users);
    }
    catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

router.get("/:userId", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;

        const user = await AppDataSource.getRepository(User).findOne({
            where: {
                id: userId
            }
        });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        return res.status(200).json(user);
    }
    catch (error) {
        return res.status(500).json({ message: error instanceof Error ? error.message : String(error) });
    }
});

router.put("/:userId", async (req: Request, res: Response) => {
    try {
        const userId = req.params.userId as string;

        const validatedData = UpdateUserProfileSchema.parse(req.body);

        const user = await AppDataSource.getRepository(User).findOne({
            where: {
                id: userId
            }
        });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        if (validatedData.name !== undefined) {
            user.name = validatedData.name;
        }
        if (validatedData.dateOfBirth !== undefined) {
            user.dateOfBirth = validatedData.dateOfBirth;
        }

        await AppDataSource.getRepository(User).update({
            id: userId, 
        }, {
            name: user.name,
            dateOfBirth: user.dateOfBirth,
            updatedAt: new Date()
        });

        return res.status(200).json({
            id: user.id,
            email: user.email,
            name: user.name,
            dateOfBirth: user.dateOfBirth,
            createdAt: user.createdAt,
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

export default router;
