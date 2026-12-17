import { prisma } from "../../config/prisma.js";
import { logger } from "../../config/logger.js";

/**
 * Persists an audit trail entry. Designed to be called inside a transaction (`tx`)
 * for critical state changes, or standalone for secondary/auth events.
 */
export async function recordAuditLog(
  { actorUserId = null, action, entityType, entityId, category, metadata = null, ipAddress = null },
  tx = prisma,
) {
  try {
    return await tx.auditLog.create({
      data: {
        actorUserId,
        action,
        entityType,
        entityId: String(entityId),
        category,
        metadata: metadata ?? undefined,
        ipAddress,
      },
    });
  } catch (err) {
    // Never crash business operation if standalone audit logging encounters a transient error
    if (tx === prisma) {
      logger.error({ err: err.message, action, entityType, entityId }, "Failed to write audit log");
      return null;
    }
    throw err;
  }
}
