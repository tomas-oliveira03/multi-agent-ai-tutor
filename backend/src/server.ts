import express from "express";
import { envs } from "./config";
import { logger } from "./lib/logger";
import apiRouter from "./server/routers";
import { appInitialization } from "./helpers/initialize";
import swaggerUi from "swagger-ui-express";
import { swaggerSpec } from "./lib/swagger";
import cors from "cors";
import { webSocketManager } from "./server/services/WebsocketManager";
import { setLogLevel } from "@/baml/baml_client/config";
import queueRouter from "./server/routers/queue";

const app = express();

let server: ReturnType<typeof app.listen>;

const startServer = async () => {
    try {

        // if (envs.OMMIT_BAML_LOGS) {
        //     setLogLevel("off");
        // }

        await appInitialization()
        // create logger middleware
        app.use((req, _, next) => {
            logger.info(`${req.method} ${req.url}`);
            next();
        });

        // Middleware to parse JSON
        app.use(cors());
        app.use(express.json());
        app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
        app.use("/queue/ui", queueRouter);
        app.use("/api", apiRouter);

        server = app.listen(envs.PORT, () => {
            logger.info(`Server is running at http://localhost:${envs.PORT}`);
            logger.info(`Swagger docs at http://localhost:${envs.PORT}/api/docs`);
            logger.info(`Queue UI at http://localhost:${envs.PORT}/queue/ui`);
        });
        webSocketManager.initialize(server);

        /*
		  Graceful shutdown
		*/
        const signals = ["SIGINT", "SIGTERM"];
        for (const signal of signals) {
            process.on(signal, async () => {
                logger.info(`Received signal ${signal}, shutting down.`);

                try {
                    // Stop the server
                    if (server) {
                        webSocketManager.close();
                        await new Promise<void>((resolve, reject) => {
                            server.close((err) => {
                                if (err) {
                                    logger.error(
                                        "Error closing Express server:",
                                        err,
                                    );
                                    reject(err);
                                } else {
                                    logger.info("Express server closed.");
                                    resolve();
                                }
                            });
                        });
                    }

                    process.exit(0); // Exit the process cleanly
                } catch (err) {
                    logger.error("Error during shutdown:", err);
                    logger.flush();
                    process.exit(1); // Exit with failure
                }
            });
        }
    } catch (error) {
        console.log(error);
        logger.error("Error during startup:", error);
        logger.flush();
        process.exit(1);
    }
};

startServer();
