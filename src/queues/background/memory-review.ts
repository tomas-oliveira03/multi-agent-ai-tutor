import { Job } from "bullmq";
import { logger } from "@/lib/logger";
import { BackgroundWork } from "../types";
import { CronExpression } from "../utils";
import MemoryReviewService from "@/server/services/MemoryReviewService";

const MEMORY_REVIEW = "memory-review" as const;

const handleMemoryReview = async (_job: Job) => {
    const result = await MemoryReviewService.processDueMemories();

    logger.info("Processed dynamic memory review job", result);

    return result;
};

export const memoryReview: BackgroundWork = {
    name: MEMORY_REVIEW,
    handler: handleMemoryReview,
    repeat: {
        pattern: CronExpression.EVERY_6_HOURS,
    },
};
