import express from "express";
import healthRouter from "./health";
import userRouter from "./user";
import chatRouter from "./chat";

const router = express.Router();

// Mount sub-routers
router.use("/health", healthRouter);
router.use("/user", userRouter);
router.use("/chat", chatRouter);


export default router;
