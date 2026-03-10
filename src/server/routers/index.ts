import express from "express";
import healthRouter from "./health";
import userRouter from "./user";
import chatRouter from "./chat";
import testRouter from "./test";
import authRouter from "./auth";
import profileRouter from "./profile";

const router = express.Router();

// Mount sub-routers
router.use("/health", healthRouter);
router.use("/user", userRouter);
router.use("/chat", chatRouter);
router.use("/test", testRouter);
router.use("/auth", authRouter);
router.use("/profile", profileRouter);


export default router;
