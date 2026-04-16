import http from "node:http";

import { createApp } from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";

const app = createApp();
const server = http.createServer(app);

server.listen(env.port, () => {
  logger.info(
    {
      port: env.port,
      environment: env.nodeEnv,
    },
    "Vormex LMS backend started",
  );
});

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down backend");

  server.close((error) => {
    if (error) {
      logger.error({ err: error }, "Error while closing the server");
      process.exit(1);
    }

    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
