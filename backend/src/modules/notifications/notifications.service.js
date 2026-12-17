import { prisma } from "../../config/prisma.js";
import { logger } from "../../config/logger.js";
import { enqueueNotificationJob } from "../../jobs/notification.queue.js";

/**
 * Queues a notification record asynchronously.
 * Guaranteed never to throw or fail an appointment booking if Redis/SMS/Email is down.
 */
export async function queueNotification({ appointmentId = null, applicantId, channel = "SMS", type, message }) {
  try {
    const notification = await prisma.notification.create({
      data: {
        appointmentId,
        applicantId,
        channel,
        type,
        message,
        status: "PENDING",
      },
    });

    await enqueueNotificationJob({
      notificationId: notification.id,
      channel,
      type,
    });

    return notification;
  } catch (err) {
    logger.warn({ err: err.message, appointmentId, type }, "Non-fatal error creating notification");
    return null;
  }
}
