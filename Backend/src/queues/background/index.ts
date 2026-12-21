import Redis from "ioredis";
import { envs } from "@/config";
import { logger } from "@/lib/logger";
import { BackgroundWork } from "../types";
import { buildHandler, useWorker } from "../utils";
import { BACKGROUND_QUEUE_NAME, backgroundQueue } from "./queue";
import { memoryReview } from "./memory-review";


// for all jobs that need to be processed in the background (housekeeping, etc...)
export const createBackgroundWorker = async () => {
	logger.info('Creating background worker');

	const workers: BackgroundWork[] = [
		// Add your background jobs here
		memoryReview,
	]

	// enqueue tasks to be processed in the background
	for (const worker of workers) {
		if (!worker.repeat) {
			continue
		}
		await backgroundQueue.add(worker.name, {}, {
			repeat: worker.repeat
		})
	}

	// create a worker to process the background jobs
	const mainHandler = buildHandler(workers)

	// create a worker to process the background jobs
	const bWorker = useWorker(BACKGROUND_QUEUE_NAME, mainHandler, {
		connection: new Redis(envs.REDIS_URL, { maxRetriesPerRequest: null }),
		concurrency: 30,
		removeOnComplete: { count: 500 },
		removeOnFail: { count: 2000 }
	});

	bWorker.on('completed', (job: any) => {
		logger.info(`Job ${job.name} - ${job.id} completed`);
	});

	bWorker.on('failed', (job: any, err: any) => {
		logger.error(`Job ${job?.name} - ${job?.id} failed with ${err.message}`);
	});

	return bWorker
}
