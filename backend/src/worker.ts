import { appInitialization } from "./helpers/initialize";
import { logger } from "./lib/logger";
import { createBackgroundWorker, createTaskWorker } from "./queues";
import { envs } from "./config";

const startWorker = async () => {
	try {
		/*
		Server start listening
		*/

		await appInitialization()

		const bWorker = await createBackgroundWorker()
		const tWorker = await createTaskWorker()
		const workers = [bWorker, tWorker]

		/*
			Graceful shutdown		*/
		const signals = ['SIGINT', 'SIGTERM'];
		for (const signal of signals) {
			process.on(signal, async () => {
				logger.info(`Received signal ${signal}, shutting down.`);
				// Close all workers
				for (const worker of workers) {
					await worker.close();
				}
				process.exit(0);
			});

		}
	} catch (err) {
		logger.error(err);
		process.exit(1);
	}


}
startWorker()