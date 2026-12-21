import { Job } from "bullmq";
import { logger } from "@/lib/logger";
import { BASE_OPTIONS, tasksQueue } from "../queue";
import { TaskWork } from "@/queues/types";
import ProfilingAgent from "@/agents/ProfilingAgent";

const PROFILING = "profiling" as const;

type ProfilingJob = {
    chatId: string;
    profileId: string;
};

export const sendProfiling = async (payload: ProfilingJob) => {
    await tasksQueue.add(
        PROFILING,
        payload,
        BASE_OPTIONS,
    );
};

const handleProfiling = async (job: Job<ProfilingJob>) => {
    const { chatId, profileId } = job.data;
    await ProfilingAgent.handleRequest(profileId, chatId);

    logger.info("Processed profiling job", {
        chatId,
        profileId,
    });

    return { profiled: true };
};

export const profiling: TaskWork = {
    name: PROFILING,
    handler: handleProfiling,
};
