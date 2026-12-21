import { envs } from "@/config";
import Redis from "ioredis";
import { useQueue } from "../utils";
export const TASK_QUEUE_NAME = 'task-queue';
export const tasksQueue = useQueue(TASK_QUEUE_NAME, {
	connection: new Redis(envs.REDIS_URL, {
		maxRetriesPerRequest: null
	}),
});


export const BASE_OPTIONS = {
	removeOnComplete: true,
	removeOnFail: true,
	attempts: 3,
	backoff: {
		type: 'exponential',
		delay: 1000,
	}
}
