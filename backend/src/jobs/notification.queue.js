import { Queue, Worker } from "bullmq";
import { env } from "../config/env.js";
import { getRedisClient } from "../config/redis.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";

export const NOTIFICATION_QUEUE_NAME = "nia-notifications";

let notificationQueue = null;
let notificationWorker = null;

export function initNotificationQueue() {
  const connection = getRedisClient();
  if (!env.REDIS_ENABLED || !connection) {
    return null;
  }

  notificationQueue = new Queue(NOTIFICATION_QUEUE_NAME, {
    connection,
    defaultJobOptions: {
      attempts: 3,
      backoff: {
        type: "exponential",
        delay: 2000,
      },
      removeOnComplete: 500,
      removeOnFail: 1000,
    },
  });

  notificationWorker = new Worker(
    NOTIFICATION_QUEUE_NAME,
    async (job) => {
      const { notificationId, channel, type } = job.data;
      // Placeholder delivery adapter: mark SENT in DB (replace with SMS/SMTP provider in production)
      await prisma.notification.update({
        where: { id: notificationId },
        data: {
          status: "SENT",
          attempts: { increment: 1 },
          sentAt: new Date(),
        },
      });
      logger.info({ notificationId, channel, type }, "Notification job processed");
    },
    { connection },
  );

  notificationWorker.on("failed", async (job, err) => {
    logger.warn({ jobId: job?.id, err: err.message }, "Notification job failed");
    if (job?.data?.notificationId) {
      await prisma.notification
        .update({
          where: { id: job.data.notificationId },
          data: {
            status: "FAILED",
            attempts: { increment: 1 },
            lastError: err.message,
          },
        })
        .catch(() => {});
    }
  });

  return notificationQueue;
}

export async function enqueueNotificationJob(payload) {
  if (!notificationQueue) return false;
  try {
    await notificationQueue.add("send-notification", payload);
    return true;
  } catch (err) {
    logger.warn({ err: err.message }, "Failed to enqueue notification job");
    return false;
  }
}

export async function closeNotificationQueue() {
  if (notificationWorker) await notificationWorker.close();
  if (notificationQueue) await notificationQueue.close();
}
