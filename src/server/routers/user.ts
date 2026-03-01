import { AppDataSource } from "@/db";
import express, { Request, Response } from "express";
import { User } from "@/db/entities/User";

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




export default router;