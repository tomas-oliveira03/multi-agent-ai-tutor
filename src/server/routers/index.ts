import express from "express";
import healthRouter from "./health";
import userRouter from "./user";
import chatRouter from "./chat";
import testRouter from "./test";

const router = express.Router();

// Mount sub-routers
router.use("/health", healthRouter);
router.use("/user", userRouter);
router.use("/chat", chatRouter);
router.use("/test", testRouter);


export default router;
