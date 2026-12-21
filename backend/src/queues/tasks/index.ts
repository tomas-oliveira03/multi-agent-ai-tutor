import { TaskWork } from "../types";
import { buildHandler, useWorker } from "../utils";
import { TASK_QUEUE_NAME } from "./queue";
import { logger } from "@/lib/logger";
import { envs } from "@/config";
import Redis from "ioredis";
import { chatMessage, sendChatMessage } from "./chat-message";
import { memoryConsolidation, sendMemoryConsolidation } from "./memory";
import { profiling, sendProfiling } from "./profiling";

export { tasksQueue, TASK_QUEUE_NAME } from './queue'

export const createTaskWorker = async () => {
	logger.info('Creating task worker');

	const tasks: TaskWork[] = [
		chatMessage,
		memoryConsolidation,
		profiling,
	]

	const mainHandler = buildHandler(tasks)

	const worker = useWorker(TASK_QUEUE_NAME, mainHandler, {
		connection: new Redis(envs.REDIS_URL, {
			maxRetriesPerRequest: null
		}),
		concurrency: 10,
		removeOnComplete: { count: 500 },
		removeOnFail: { count: 2000 }
	});

	worker.on('completed', (job: any) => {
		logger.info(`Job completed with result ${job.returnvalue}`);
	});

	worker.on('failed', (job: any, err: any) => {
		logger.error(`Job failed with ${err.message}`);
	});

	return worker
}
export { sendMemoryConsolidation } from "./memory"
export { sendProfiling } from "./profiling"
export { sendChatMessage } from "./chat-message"
