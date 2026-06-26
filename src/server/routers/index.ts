import express from "express";
import healthRouter from "./health";
import userRouter from "./user";
import chatRouter from "./chat";
import authRouter from "./auth";
import profileRouter from "./profile";
import internalRouter from "./internal";
import { authenticate } from "../middleware/auth";

const router = express.Router();

// Mount sub-routers
router.use("/health", healthRouter);
router.use("/auth", authRouter);
router.use("/internal", internalRouter);

router.use("/user", authenticate, userRouter);
router.use("/chat", authenticate, chatRouter);
router.use("/profile", authenticate, profileRouter);


export default router;
