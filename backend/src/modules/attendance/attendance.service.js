import { prisma } from "../../config/prisma.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import { recordAuditLog } from "../audit/audit.service.js";

function resolveDate(dateStr) {
  const target = dateStr || new Date().toISOString().slice(0, 10);
  return new Date(`${target}T00:00:00.000Z`);
}

export async function listDailyRegister({
  officeId,
  date,
  categoryId,
  status,
  search,
  page = 1,
  limit = 50,
}) {
  const targetDate = resolveDate(date);
  const where = {
    appointmentDate: targetDate,
    status: status ? status : { in: ["SCHEDULED", "PRESENT", "NO_SHOW", "RESCHEDULED"] },
    ...(officeId ? { officeId } : {}),
    ...(categoryId ? { categoryId } : {}),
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
  const [items, total, summaryRows] = await Promise.all([
    prisma.appointment.findMany({
      where,
      skip,
      take: limit,
      orderBy: [{ timeSlot: "asc" }, { createdAt: "asc" }],
      include: {
        applicant: {
          select: { id: true, applicantCode: true, fullName: true, phone: true, email: true },
        },
        office: { select: { id: true, code: true, name: true } },
        category: { select: { id: true, code: true, name: true, dateType: true } },
        attendance: {
          include: {
            markedBy: { select: { id: true, fullName: true, staffId: true } },
          },
        },
      },
    }),
    prisma.appointment.count({ where }),
    prisma.appointment.groupBy({
      by: ["status"],
      where: {
        appointmentDate: targetDate,
        ...(officeId ? { officeId } : {}),
        status: { in: ["SCHEDULED", "PRESENT", "NO_SHOW", "RESCHEDULED"] },
      },
      _count: { _all: true },
    }),
  ]);

  const counts = { expected: 0, present: 0, scheduled: 0, noShow: 0 };
  for (const row of summaryRows) {
    counts.expected += row._count._all;
    if (row.status === "PRESENT") counts.present += row._count._all;
    if (row.status === "SCHEDULED" || row.status === "RESCHEDULED") counts.scheduled += row._count._all;
    if (row.status === "NO_SHOW") counts.noShow += row._count._all;
  }

  return {
    date: targetDate.toISOString().slice(0, 10),
    summary: counts,
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
}

export async function markAttendance({ appointmentId, status, notes }, markedByUserId, ipAddress = null) {
  return prisma.$transaction(async (tx) => {
    const appointment = await tx.appointment.findUnique({
      where: { id: appointmentId },
      include: {
        attendance: true,
        applicant: { select: { id: true, fullName: true, applicantCode: true } },
        office: { select: { id: true, name: true } },
        category: { select: { id: true, name: true } },
      },
    });

    if (!appointment) {
      throw new NotFoundError("Appointment not found");
    }

    if (appointment.status === "CANCELLED") {
      throw new ConflictError("Cannot mark attendance for a cancelled appointment", "INVALID_APPOINTMENT_STATE");
    }

    if (appointment.attendance) {
      throw new ConflictError(
        `Attendance has already been marked as ${appointment.attendance.status}`,
        "ATTENDANCE_ALREADY_MARKED",
      );
    }

    const attendance = await tx.attendance.create({
      data: {
        appointmentId,
        markedByUserId,
        status,
        notes: notes || null,
      },
      include: {
        markedBy: { select: { id: true, fullName: true, staffId: true } },
      },
    });

    const updatedAppointment = await tx.appointment.update({
      where: { id: appointmentId },
      data: { status },
    });

    await tx.appointmentStatusHistory.create({
      data: {
        appointmentId,
        previousStatus: appointment.status,
        newStatus: status,
        changedByUserId: markedByUserId,
        reason: notes || `Marked as ${status}`,
      },
    });

    await recordAuditLog(
      {
        actorUserId: markedByUserId,
        action: status === "PRESENT" ? "ATTENDANCE_CHECK_IN" : "ATTENDANCE_NO_SHOW",
        entityType: "Attendance",
        entityId: attendance.id,
        category: "ATTENDANCE",
        metadata: {
          appointmentId,
          bookingReference: appointment.bookingReference,
          applicantCode: appointment.applicant.applicantCode,
          status,
        },
        ipAddress,
      },
      tx,
    );

    return {
      attendance,
      appointment: updatedAppointment,
    };
  });
}

export async function getDailyAttendanceReport({ officeId, date }) {
  const targetDate = resolveDate(date);
  const where = {
    appointmentDate: targetDate,
    ...(officeId ? { officeId } : {}),
  };

  const [byStatus, byCategory, records] = await Promise.all([
    prisma.appointment.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.appointment.groupBy({
      by: ["categoryId", "status"],
      where,
      _count: { _all: true },
    }),
    prisma.attendance.findMany({
      where: {
        appointment: where,
      },
      orderBy: { checkedInAt: "desc" },
      include: {
        appointment: {
          select: {
            id: true,
            bookingReference: true,
            timeSlot: true,
            applicant: { select: { fullName: true, applicantCode: true } },
            category: { select: { name: true, code: true } },
            office: { select: { name: true, code: true } },
          },
        },
        markedBy: { select: { id: true, fullName: true, staffId: true } },
      },
    }),
  ]);

  const categories = await prisma.appointmentCategory.findMany({
    select: { id: true, code: true, name: true },
  });
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  const totals = { totalScheduled: 0, present: 0, noShow: 0, pending: 0, cancelled: 0 };
  for (const row of byStatus) {
    totals.totalScheduled += row._count._all;
    if (row.status === "PRESENT") totals.present += row._count._all;
    else if (row.status === "NO_SHOW") totals.noShow += row._count._all;
    else if (row.status === "CANCELLED") totals.cancelled += row._count._all;
    else totals.pending += row._count._all;
  }

  const attendanceRate =
    totals.present + totals.noShow > 0
      ? Number(((totals.present / (totals.present + totals.noShow)) * 100).toFixed(1))
      : 0;

  return {
    date: targetDate.toISOString().slice(0, 10),
    totals: {
      ...totals,
      attendanceRatePercent: attendanceRate,
    },
    categoryBreakdown: byCategory.map((item) => ({
      category: catMap[item.categoryId] || { id: item.categoryId },
      status: item.status,
      count: item._count._all,
    })),
    attendanceHistory: records,
  };
}
