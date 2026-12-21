import express from "express";
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { backgroundQueue } from "@/queues/background/queue";
import { tasksQueue } from "@/queues/tasks/queue";

const router = express.Router();
const serverAdapter = new ExpressAdapter();

serverAdapter.setBasePath("/queue/ui");

createBullBoard({
    queues: [
        new BullMQAdapter(backgroundQueue),
        new BullMQAdapter(tasksQueue),
    ],
    serverAdapter,
});

router.use("/", serverAdapter.getRouter());

export default router;
