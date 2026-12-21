import { useQueue } from "../utils";
import Redis from "ioredis";
import { envs } from "@/config";

export const BACKGROUND_QUEUE_NAME = 'background-queue';
export const backgroundQueue = useQueue(BACKGROUND_QUEUE_NAME, {
	connection: new Redis(envs.REDIS_URL, {
		maxRetriesPerRequest: null
	}),
})
