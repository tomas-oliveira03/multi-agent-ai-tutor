import { AppDataSource } from "@/db";
import express, { Request, Response } from "express";
import { CreateUserSchema } from "../schemas/user";
import { z } from "zod";
import { User } from "@/db/entities/User";
import { Profile } from "@/db/entities/Profile";
import { Detail, Style, Tone } from "@/helpers/types";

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

router.post("/", async (req: Request, res: Response) => {
    try {
        const validatedData = CreateUserSchema.parse(req.body);

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                email: validatedData.email
            }
        });
        if (userExists) {
            return res.status(409).json({ message: "Email already exists" });
        }

        const user = await AppDataSource.getRepository(User).insert({
            email: validatedData.email,
            passwordHash: validatedData.password,
            name: validatedData.name,
            dateOfBirth: validatedData.dateOfBirth
        });

        const userId = user.identifiers[0]!.id;

        await AppDataSource.getRepository(Profile).insert({
            userId: userId,
            studentMessageCount: 0,
            globalLevel: 1,
            confidence: 0,
            topicLevels: {},
            strengths: [],
            difficulties: [],
            preferedStyle: Style.DIRECT,
            preferedDetail: Detail.MEDIUM,
            preferedTone: Tone.NEUTRAL,
            summary: "Perfil inicial. Ainda não existe dados sobre o aluno."
        });
            

        return res.status(201).json({ 
            id: userId,
            email: validatedData.email,
            name: validatedData.name,
            dateOfBirth: validatedData.dateOfBirth,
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



export default router;