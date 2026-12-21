import { Job } from "bullmq";
import { logger } from "@/lib/logger";
import { BASE_OPTIONS, tasksQueue } from "../queue";
import { TaskWork } from "@/queues/types";
import MemoryConsolidationService from "@/server/services/MemoryConsolidationService";

const MEMORY_CONSOLIDATION = "memory-consolidation" as const;

type MemoryConsolidationJob = {
    chatId: string;
    userId: string;
};

export const sendMemoryConsolidation = async (payload: MemoryConsolidationJob) => {
    await tasksQueue.add(
        MEMORY_CONSOLIDATION,
        payload,
        BASE_OPTIONS,
    );
};

const handleMemoryConsolidation = async (job: Job<MemoryConsolidationJob>) => {
    const { chatId, userId } = job.data;
    const consolidated = await MemoryConsolidationService.consolidateChat(chatId, userId);

    logger.info("Processed memory consolidation job", {
        chatId,
        consolidated,
    });

    return { consolidated };
};

export const memoryConsolidation: TaskWork = {
    name: MEMORY_CONSOLIDATION,
    handler: handleMemoryConsolidation,
};
