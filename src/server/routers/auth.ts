import { AppDataSource } from "@/db";
import { envs } from "@/config";
import express, { Request, Response } from "express";
import { z } from "zod";
import { User } from "@/db/entities/User";
import { Profile } from "@/db/entities/Profile";
import { Detail, Style, Tone } from "@/helpers/types";
import { LoginUserSchema, RegisterUserSchema } from "../schemas/auth";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { ProfileHistory } from "@/db/entities/ProfileHistory";

const router = express.Router();
const SALT_ROUNDS = 12;



router.post("/login", async (req: Request, res: Response) => {
    try {
        const validatedData = LoginUserSchema.parse(req.body);

        const user = await AppDataSource.getRepository(User)
            .createQueryBuilder("user")
            .addSelect("user.passwordHash")
            .where("user.email = :email", { email: validatedData.email })
            .getOne();

        if (!user) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const passwordMatch = await bcrypt.compare(validatedData.password, user.passwordHash);
        if (!passwordMatch) {
            return res.status(401).json({ message: "Invalid credentials" });
        }

        const token = jwt.sign(
            { userId: user.id, email: user.email },
            envs.JWT_SECRET,
            { expiresIn: "7d" }
        );

        return res.status(200).json({ 
            token: token,
            ws: "ws://localhost:3001/ws?token=" + token,
            user: {
                id: user.id,
                email: user.email,
                name: user.name,
                dateOfBirth: user.dateOfBirth,
                createdAt: user.createdAt,
                updatedAt: user.updatedAt
            }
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


router.post("/register", async (req: Request, res: Response) => {
    try {
        const validatedData = RegisterUserSchema.parse(req.body);

        const userExists = await AppDataSource.getRepository(User).findOne({
            where: {
                email: validatedData.email
            }
        });
        if (userExists) {
            return res.status(409).json({ message: "Email already exists" });
        }

        const currentDate = new Date();

        const passwordHash = await bcrypt.hash(validatedData.password, SALT_ROUNDS);

        const user = await AppDataSource.getRepository(User).insert({
            email: validatedData.email,
            passwordHash,
            name: validatedData.name,
            dateOfBirth: validatedData.dateOfBirth,
            createdAt: currentDate,
            updatedAt: currentDate
        });

        const userId = user.identifiers[0]!.id;

        const dateNow = new Date()
        const profileInitialPayload = {
            globalLevel: 1,
            confidence: 1,
            topicLevels: {},
            strengths: [],
            difficulties: [],
            preferedStyle: Style.DIRECT,
            preferedDetail: Detail.MEDIUM,
            preferedTone: Tone.NEUTRAL,
            summary: "Perfil inicial. Ainda não existe dados sobre o aluno.",
        }

        await AppDataSource.getRepository(Profile).insert({
            userId: userId,
            ...profileInitialPayload,
            createdAt: dateNow,
            updatedAt: dateNow
        });

        await AppDataSource.getRepository(ProfileHistory).insert({
            userId: userId,
            ...profileInitialPayload,
            createdAt: dateNow,
        });
            
        return res.status(201).json({
            message: "User registered successfully",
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