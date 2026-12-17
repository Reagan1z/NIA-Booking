import app from "./app.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { disconnectDatabase } from "./config/prisma.js";
import { disconnectRedis, getRedisClient } from "./config/redis.js";
import { closeNotificationQueue, initNotificationQueue } from "./jobs/notification.queue.js";

let server;

async function start() {
  if (env.REDIS_ENABLED) {
    const redis = getRedisClient();
    if (redis) {
      await redis.connect().catch((err) => {
        logger.warn({ err: err.message }, "Redis unavailable on startup; continuing without cache/queue");
      });
      initNotificationQueue();
    }
  }

  server = app.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, redisEnabled: env.REDIS_ENABLED },
      "NIA AAMS backend server listening",
    );
  });
}

let isShuttingDown = false;

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  logger.info({ signal }, "Graceful shutdown initiated");

  if (server) {
    await new Promise((resolve) => {
      server.close(() => {
        logger.info("HTTP server closed");
        resolve();
      });
    });
  }

  await closeNotificationQueue().catch((err) => logger.warn({ err: err.message }, "Error closing queue"));
  await disconnectDatabase().catch((err) => logger.warn({ err: err.message }, "Error disconnecting DB"));
  await disconnectRedis().catch((err) => logger.warn({ err: err.message }, "Error disconnecting Redis"));

  logger.info("Shutdown complete");
  process.exit(0);
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));

start().catch((err) => {
  logger.fatal({ err }, "Failed to start server");
  process.exit(1);
});
