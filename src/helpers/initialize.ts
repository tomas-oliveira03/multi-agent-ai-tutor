import { initializeDatabase } from "@/db";
import { logger } from "@/lib/logger";

export const appInitialization = async () => {
	logger.info("Initializing resources...");

	await initializeDatabase()

}