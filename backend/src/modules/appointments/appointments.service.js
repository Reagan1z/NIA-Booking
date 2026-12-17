import { prisma } from "../../config/prisma.js";
import { env } from "../../config/env.js";
import { STAFF_ROLES } from "../../middleware/auth.js";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../utils/errors.js";
import { generateApplicantCode, generateBookingReference, normalizePhone } from "../../utils/reference.js";
import { recordAuditLog } from "../audit/audit.service.js";
import { queueNotification } from "../notifications/notifications.service.js";

const ACTIVE_STATUSES = ["SCHEDULED", "RESCHEDULED"];

const appointmentInclude = {
  applicant: {
    select: {
      id: true,
      applicantCode: true,
      fullName: true,
      phone: true,
      email: true,
    },
  },
  office: {
    select: {
      id: true,
      code: true,
      name: true,
      location: true,
    },
  },
  category: {
    select: {
      id: true,
      code: true,
      name: true,
      dateType: true,
    },
  },
  attendance: {
    select: {
      id: true,
      status: true,
      checkedInAt: true,
      notes: true,
    },
  },
};

function isStaff(user) {
  return user?.roles?.some((role) => STAFF_ROLES.includes(role));
}

function parseAppointmentDateTime(dateObj, timeSlot) {
  const dateStr = dateObj instanceof Date ? dateObj.toISOString().slice(0, 10) : String(dateObj).slice(0, 10);
  const startPart = String(timeSlot).split("-")[0].trim();
  const timeMatch = startPart.match(/^(\d{1,2}):(\d{2})/);
  const hours = timeMatch ? timeMatch[1].padStart(2, "0") : "08";
  const mins = timeMatch ? timeMatch[2] : "00";
  return new Date(`${dateStr}T${hours}:${mins}:00.000Z`);
}

function assertWithinCutoff(appointment, cutoffHours, actionName) {
  if (cutoffHours <= 0) return;
  const apptDateTime = parseAppointmentDateTime(appointment.appointmentDate, appointment.timeSlot);
  const diffMs = apptDateTime.getTime() - Date.now();
  const diffHours = diffMs / (1000 * 60 * 60);
  if (diffHours < cutoffHours) {
    throw new ConflictError(
      `Cannot ${actionName} appointment less than ${cutoffHours} hours before the scheduled time`,
      "CUTOFF_WINDOW_PASSED",
    );
  }
}

export async function createAppointment(payload, requestingUser, idempotencyKey = null, ipAddress = null) {
  const callerIsStaff = isStaff(requestingUser);
  let resolvedApplicantId = callerIsStaff
    ? payload.applicantId || requestingUser.applicantId
    : requestingUser.applicantId;

  if (!resolvedApplicantId && !(callerIsStaff && payload.applicantName)) {
    throw new ValidationError("applicantId (or applicantName for staff walk-in booking) is required");
  }

  if (idempotencyKey) {
    const existing = await prisma.appointment.findUnique({
      where: { idempotencyKey },
      include: appointmentInclude,
    });
    if (existing) {
      if (!callerIsStaff && existing.applicantId !== resolvedApplicantId) {
        throw new ForbiddenError("You do not have permission to access this booking");
      }
      return { appointment: existing, deduplicated: true };
    }
  }

  const targetDate = new Date(`${payload.date}T00:00:00.000Z`);

  const created = await prisma.$transaction(async (tx) => {
    if (!resolvedApplicantId && callerIsStaff && payload.applicantName) {
      const normalizedPhone = payload.applicantPhone ? normalizePhone(payload.applicantPhone) : "";
      let existingApplicant = normalizedPhone
        ? await tx.applicant.findFirst({
            where: { phone: normalizedPhone },
            select: { id: true },
          })
        : null;

      if (!existingApplicant) {
        existingApplicant = await tx.applicant.create({
          data: {
            applicantCode: generateApplicantCode(),
            fullName: payload.applicantName.trim(),
            phone: normalizedPhone || "+233000000000",
            status: "ACTIVE",
          },
          select: { id: true },
        });
      }
      resolvedApplicantId = existingApplicant.id;
    }

    const [applicant, office, category] = await Promise.all([
      tx.applicant.findUnique({
        where: { id: resolvedApplicantId },
        select: { id: true, fullName: true, phone: true, email: true, status: true },
      }),
      tx.office.findUnique({
        where: { id: payload.officeId },
        select: { id: true, name: true, isActive: true },
      }),
      tx.appointmentCategory.findUnique({
        where: { id: payload.categoryId },
        select: { id: true, code: true, name: true, dateType: true, isActive: true },
      }),
    ]);

    if (!applicant) {
      throw new NotFoundError("Applicant profile not found");
    }
    if (applicant.status === "INACTIVE") {
      throw new ForbiddenError("Inactive applicant profiles cannot book appointments");
    }
    if (!office || !office.isActive) {
      throw new NotFoundError("Selected NIA office was not found or is inactive");
    }
    if (!category || !category.isActive) {
      throw new NotFoundError("Selected appointment category was not found or is inactive");
    }

    // Prevent duplicate active bookings for the same category (and optionally across categories)
    const duplicateWhere = env.ALLOW_MULTI_CATEGORY_BOOKINGS
      ? { applicantId: resolvedApplicantId, categoryId: payload.categoryId, status: { in: ACTIVE_STATUSES } }
      : { applicantId: resolvedApplicantId, status: { in: ACTIVE_STATUSES } };

    const duplicate = await tx.appointment.findFirst({
      where: duplicateWhere,
      select: { id: true, bookingReference: true },
    });

    if (duplicate) {
      throw new ConflictError(
        `Applicant already has an active appointment (${duplicate.bookingReference})`,
        "DUPLICATE_BOOKING",
      );
    }

    // Atomic capacity reservation in PostgreSQL (prevents race conditions & overbooking)
    const updatedCapacity = await tx.$queryRaw`
      UPDATE appointment_capacities
      SET booked_count = booked_count + 1, updated_at = NOW()
      WHERE id = ${payload.capacityId}
        AND office_id = ${payload.officeId}
        AND category_id = ${payload.categoryId}
        AND date = ${targetDate}::date
        AND time_slot = ${payload.timeSlot}
        AND booked_count < max_capacity
      RETURNING id, max_capacity, booked_count
    `;

    if (!updatedCapacity || updatedCapacity.length === 0) {
      const slot = await tx.appointmentCapacity.findUnique({
        where: { id: payload.capacityId },
        select: {
          id: true,
          officeId: true,
          categoryId: true,
          date: true,
          timeSlot: true,
          maxCapacity: true,
          bookedCount: true,
        },
      });

      if (!slot) {
        throw new NotFoundError("Selected appointment capacity slot was not found");
      }

      const slotDateStr = slot.date.toISOString().slice(0, 10);
      if (
        slot.officeId !== payload.officeId ||
        slot.categoryId !== payload.categoryId ||
        slotDateStr !== payload.date ||
        slot.timeSlot !== payload.timeSlot
      ) {
        throw new ValidationError("Capacity slot does not match the specified office, category, date, or time slot");
      }

      throw new ConflictError("Selected appointment slot is at full capacity", "CAPACITY_EXCEEDED");
    }

    const bookingReference = generateBookingReference(category.code);

    const appointment = await tx.appointment.create({
      data: {
        bookingReference,
        applicantId: resolvedApplicantId,
        officeId: payload.officeId,
        categoryId: payload.categoryId,
        capacityId: payload.capacityId,
        createdByUserId: requestingUser.id,
        dateType: category.dateType,
        appointmentDate: targetDate,
        timeSlot: payload.timeSlot,
        status: "SCHEDULED",
        idempotencyKey: idempotencyKey || null,
        notes: payload.notes || null,
      },
      include: appointmentInclude,
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: appointment.id,
        previousStatus: null,
        newStatus: "SCHEDULED",
        changedByUserId: requestingUser.id,
        reason: "Appointment booked",
      },
    });

    await recordAuditLog(
      {
        actorUserId: requestingUser.id,
        action: "APPOINTMENT_CREATED",
        entityType: "Appointment",
        entityId: appointment.id,
        category: "APPOINTMENT",
        metadata: {
          bookingReference: appointment.bookingReference,
          categoryCode: category.code,
          dateType: category.dateType,
          officeId: payload.officeId,
          date: payload.date,
          timeSlot: payload.timeSlot,
        },
        ipAddress,
      },
      tx,
    );

    return appointment;
  });

  // Non-blocking notification dispatch (never fails booking)
  const dateLabel = created.dateType === "ASSIGNED" ? "assigned date" : "estimated date";
  await queueNotification({
    appointmentId: created.id,
    applicantId: created.applicantId,
    channel: "SMS",
    type: "APPOINTMENT_CONFIRMED",
    message: `NIA Appointment Confirmed (${created.bookingReference}): ${created.category.name} at ${created.office.name} on ${payload.date} (${payload.timeSlot}, ${dateLabel}).`,
  });

  return { appointment: created, deduplicated: false };
}

export async function listAppointments(filters, requestingUser) {
  const { page = 1, limit = 20, officeId, categoryId, date, status, search } = filters;
  const callerIsStaff = isStaff(requestingUser);

  const where = {
    ...(callerIsStaff ? {} : { applicantId: requestingUser.applicantId || "__NONE__" }),
    ...(officeId ? { officeId } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(date ? { appointmentDate: new Date(`${date}T00:00:00.000Z`) } : {}),
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { bookingReference: { contains: search, mode: "insensitive" } },
            { applicant: { fullName: { contains: search, mode: "insensitive" } } },
            { applicant: { phone: { contains: search, mode: "insensitive" } } },
            { applicant: { applicantCode: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ appointmentDate: "desc" }, { createdAt: "desc" }],
      include: appointmentInclude,
    }),
    prisma.appointment.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function getAppointmentById(id, requestingUser) {
  const appointment = await prisma.appointment.findUnique({
    where: { id },
    include: {
      ...appointmentInclude,
      statusHistory: {
        orderBy: { changedAt: "asc" },
        select: {
          id: true,
          previousStatus: true,
          newStatus: true,
          reason: true,
          changedAt: true,
        },
      },
    },
  });

  if (!appointment) {
    throw new NotFoundError("Appointment not found");
  }

  if (!isStaff(requestingUser) && appointment.applicantId !== requestingUser.applicantId) {
    throw new ForbiddenError("You do not have permission to view this appointment");
  }

  return appointment;
}

export async function rescheduleAppointment(id, payload, requestingUser, ipAddress = null) {
  const callerIsStaff = isStaff(requestingUser);
  const newDateObj = new Date(`${payload.newDate}T00:00:00.000Z`);

  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.appointment.findUnique({
      where: { id },
      include: { category: true, office: true },
    });

    if (!existing) {
      throw new NotFoundError("Appointment not found");
    }

    if (!callerIsStaff && existing.applicantId !== requestingUser.applicantId) {
      throw new ForbiddenError("You do not have permission to reschedule this appointment");
    }

    if (!ACTIVE_STATUSES.includes(existing.status)) {
      throw new ConflictError(
        `Appointments with status ${existing.status} cannot be rescheduled`,
        "INVALID_APPOINTMENT_STATE",
      );
    }

    if (!callerIsStaff) {
      assertWithinCutoff(existing, env.RESCHEDULE_CUTOFF_HOURS, "reschedule");
    }

    // Reserve new slot atomically first
    const reservedNew = await tx.$queryRaw`
      UPDATE appointment_capacities
      SET booked_count = booked_count + 1, updated_at = NOW()
      WHERE id = ${payload.newCapacityId}
        AND office_id = ${existing.officeId}
        AND category_id = ${existing.categoryId}
        AND date = ${newDateObj}::date
        AND time_slot = ${payload.newTimeSlot}
        AND booked_count < max_capacity
      RETURNING id
    `;

    if (!reservedNew || reservedNew.length === 0) {
      const slot = await tx.appointmentCapacity.findUnique({
        where: { id: payload.newCapacityId },
      });
      if (!slot) {
        throw new NotFoundError("Target capacity slot not found");
      }
      if (slot.officeId !== existing.officeId || slot.categoryId !== existing.categoryId) {
        throw new ValidationError("Target slot must belong to the same office and appointment category");
      }
      if (slot.date.toISOString().slice(0, 10) !== payload.newDate || slot.timeSlot !== payload.newTimeSlot) {
        throw new ValidationError("Target capacity slot does not match newDate or newTimeSlot");
      }
      throw new ConflictError("Target appointment slot is at full capacity", "CAPACITY_EXCEEDED");
    }

    // Release old slot atomically
    await tx.$queryRaw`
      UPDATE appointment_capacities
      SET booked_count = GREATEST(booked_count - 1, 0), updated_at = NOW()
      WHERE id = ${existing.capacityId}
    `;

    const appointment = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        capacityId: payload.newCapacityId,
        appointmentDate: newDateObj,
        timeSlot: payload.newTimeSlot,
        status: "RESCHEDULED",
      },
      include: appointmentInclude,
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: existing.id,
        previousStatus: existing.status,
        newStatus: "RESCHEDULED",
        changedByUserId: requestingUser.id,
        reason: payload.reason || "Appointment rescheduled",
      },
    });

    await recordAuditLog(
      {
        actorUserId: requestingUser.id,
        action: "APPOINTMENT_RESCHEDULED",
        entityType: "Appointment",
        entityId: existing.id,
        category: "APPOINTMENT",
        metadata: {
          bookingReference: existing.bookingReference,
          previousDate: existing.appointmentDate.toISOString().slice(0, 10),
          previousTimeSlot: existing.timeSlot,
          newDate: payload.newDate,
          newTimeSlot: payload.newTimeSlot,
          reason: payload.reason || null,
        },
        ipAddress,
      },
      tx,
    );

    return appointment;
  });

  await queueNotification({
    appointmentId: updated.id,
    applicantId: updated.applicantId,
    channel: "SMS",
    type: "APPOINTMENT_RESCHEDULED",
    message: `NIA Appointment Rescheduled (${updated.bookingReference}): New date ${payload.newDate} (${payload.newTimeSlot}) at ${updated.office.name}.`,
  });

  return updated;
}

export async function cancelAppointment(id, payload, requestingUser, ipAddress = null) {
  const callerIsStaff = isStaff(requestingUser);

  const cancelled = await prisma.$transaction(async (tx) => {
    const existing = await tx.appointment.findUnique({
      where: { id },
      include: { office: true, category: true },
    });

    if (!existing) {
      throw new NotFoundError("Appointment not found");
    }

    if (!callerIsStaff && existing.applicantId !== requestingUser.applicantId) {
      throw new ForbiddenError("You do not have permission to cancel this appointment");
    }

    if (!ACTIVE_STATUSES.includes(existing.status)) {
      throw new ConflictError(
        `Appointments with status ${existing.status} cannot be cancelled`,
        "INVALID_APPOINTMENT_STATE",
      );
    }

    if (!callerIsStaff) {
      assertWithinCutoff(existing, env.CANCEL_CUTOFF_HOURS, "cancel");
    }

    // Release capacity slot
    await tx.$queryRaw`
      UPDATE appointment_capacities
      SET booked_count = GREATEST(booked_count - 1, 0), updated_at = NOW()
      WHERE id = ${existing.capacityId}
    `;

    const appointment = await tx.appointment.update({
      where: { id: existing.id },
      data: {
        status: "CANCELLED",
      },
      include: appointmentInclude,
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId: existing.id,
        previousStatus: existing.status,
        newStatus: "CANCELLED",
        changedByUserId: requestingUser.id,
        reason: payload.reason || "Appointment cancelled",
      },
    });

    await recordAuditLog(
      {
        actorUserId: requestingUser.id,
        action: "APPOINTMENT_CANCELLED",
        entityType: "Appointment",
        entityId: existing.id,
        category: "APPOINTMENT",
        metadata: {
          bookingReference: existing.bookingReference,
          reason: payload.reason || null,
        },
        ipAddress,
      },
      tx,
    );

    return appointment;
  });

  await queueNotification({
    appointmentId: cancelled.id,
    applicantId: cancelled.applicantId,
    channel: "SMS",
    type: "APPOINTMENT_CANCELLED",
    message: `NIA Appointment Cancelled (${cancelled.bookingReference}): Your ${cancelled.category.name} appointment has been cancelled.`,
  });

  return cancelled;
}
