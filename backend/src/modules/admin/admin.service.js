import bcrypt from "bcryptjs";
import { prisma } from "../../config/prisma.js";
import { deleteCachePattern } from "../../config/redis.js";
import { ConflictError, NotFoundError } from "../../utils/errors.js";
import { recordAuditLog } from "../audit/audit.service.js";

export async function getDashboardStats() {
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayDate = new Date(`${todayStr}T00:00:00.000Z`);

  const [totalApplicants, totalAppointments, todayStats, categoryStats] = await Promise.all([
    prisma.applicant.count(),
    prisma.appointment.count(),
    prisma.appointment.groupBy({
      by: ["status"],
      where: { appointmentDate: todayDate },
      _count: { _all: true },
    }),
    prisma.appointment.groupBy({
      by: ["categoryId"],
      _count: { _all: true },
    }),
  ]);

  const categories = await prisma.appointmentCategory.findMany({
    select: { id: true, code: true, name: true },
  });
  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));

  const today = { total: 0, scheduled: 0, present: 0, noShow: 0, cancelled: 0 };
  for (const row of todayStats) {
    today.total += row._count._all;
    if (row.status === "SCHEDULED" || row.status === "RESCHEDULED") today.scheduled += row._count._all;
    else if (row.status === "PRESENT") today.present += row._count._all;
    else if (row.status === "NO_SHOW") today.noShow += row._count._all;
    else if (row.status === "CANCELLED") today.cancelled += row._count._all;
  }

  return {
    date: todayStr,
    totalApplicants,
    totalAppointments,
    today,
    byCategory: categoryStats.map((row) => ({
      category: catMap[row.categoryId] || { id: row.categoryId },
      count: row._count._all,
    })),
  };
}

export async function listApplicants({ page = 1, limit = 20, search }) {
  const where = search
    ? {
        OR: [
          { fullName: { contains: search, mode: "insensitive" } },
          { applicantCode: { contains: search, mode: "insensitive" } },
          { phone: { contains: search, mode: "insensitive" } },
          { email: { contains: search, mode: "insensitive" } },
        ],
      }
    : {};

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.applicant.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { appointments: true } },
      },
    }),
    prisma.applicant.count({ where }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function listStaff({ page = 1, limit = 20, search }) {
  const where = {
    roles: {
      some: {
        role: {
          name: { not: "APPLICANT" },
        },
      },
    },
    ...(search
      ? {
          OR: [
            { fullName: { contains: search, mode: "insensitive" } },
            { email: { contains: search, mode: "insensitive" } },
            { staffId: { contains: search, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        staffId: true,
        email: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        roles: {
          select: { role: { select: { name: true } } },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  const items = users.map((u) => ({
    id: u.id,
    staffId: u.staffId,
    email: u.email,
    fullName: u.fullName,
    isActive: u.isActive,
    createdAt: u.createdAt,
    roles: u.roles.map((r) => r.role.name),
  }));

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function createStaffAccount({ fullName, email, staffId, password, role }, actorUserId, ipAddress = null) {
  const existing = await prisma.user.findFirst({
    where: { OR: [{ email }, { staffId }] },
    select: { id: true, email: true, staffId: true },
  });

  if (existing) {
    throw new ConflictError("A staff account with this email or staffId already exists", "STAFF_EXISTS");
  }

  const passwordHash = await bcrypt.hash(password, 12);

  return prisma.$transaction(async (tx) => {
    const roleRecord = await tx.role.upsert({
      where: { name: role },
      update: {},
      create: { name: role },
    });

    const user = await tx.user.create({
      data: {
        fullName,
        email,
        staffId,
        passwordHash,
        isActive: true,
        roles: {
          create: { roleId: roleRecord.id },
        },
      },
      select: {
        id: true,
        staffId: true,
        email: true,
        fullName: true,
        isActive: true,
        createdAt: true,
        roles: { select: { role: { select: { name: true } } } },
      },
    });

    await recordAuditLog(
      {
        actorUserId,
        action: "STAFF_CREATED",
        entityType: "User",
        entityId: user.id,
        category: "ADMIN",
        metadata: { staffId, email, role },
        ipAddress,
      },
      tx,
    );

    return {
      ...user,
      roles: user.roles.map((r) => r.role.name),
    };
  });
}

export async function updateStaffStatus(targetUserId, isActive, actorUserId, ipAddress = null) {
  const user = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: { id: true, staffId: true, isActive: true },
  });

  if (!user) {
    throw new NotFoundError("Staff account not found");
  }

  const updated = await prisma.user.update({
    where: { id: targetUserId },
    data: { isActive },
    select: {
      id: true,
      staffId: true,
      email: true,
      fullName: true,
      isActive: true,
      roles: { select: { role: { select: { name: true } } } },
    },
  });

  await recordAuditLog({
    actorUserId,
    action: isActive ? "STAFF_ACTIVATED" : "STAFF_DEACTIVATED",
    entityType: "User",
    entityId: updated.id,
    category: "ADMIN",
    metadata: { staffId: updated.staffId, isActive },
    ipAddress,
  });

  return {
    ...updated,
    roles: updated.roles.map((r) => r.role.name),
  };
}

export async function getAuditLogs({ page = 1, limit = 20, category, action, entityType, search }) {
  const where = {
    ...(category ? { category } : {}),
    ...(action ? { action } : {}),
    ...(entityType ? { entityType } : {}),
    ...(search
      ? {
          OR: [
            { action: { contains: search, mode: "insensitive" } },
            { entityId: { contains: search, mode: "insensitive" } },
            { actor: { fullName: { contains: search, mode: "insensitive" } } },
            { actor: { staffId: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const skip = (page - 1) * limit;
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        actor: { select: { id: true, fullName: true, staffId: true, email: true } },
      },
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    items,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  };
}

export async function getSettings() {
  const [offices, categories] = await Promise.all([
    prisma.office.findMany({ orderBy: { name: "asc" } }),
    prisma.appointmentCategory.findMany({ orderBy: { name: "asc" } }),
  ]);
  return { offices, categories };
}

export async function updateOfficeSettings({ officeId, ...updates }, actorUserId, ipAddress = null) {
  const office = await prisma.office.findUnique({ where: { id: officeId } });
  if (!office) {
    throw new NotFoundError("Office not found");
  }

  const updated = await prisma.office.update({
    where: { id: officeId },
    data: updates,
  });

  await deleteCachePattern("public:offices:");

  await recordAuditLog({
    actorUserId,
    action: "OFFICE_SETTINGS_UPDATED",
    entityType: "Office",
    entityId: officeId,
    category: "ADMIN",
    metadata: updates,
    ipAddress,
  });

  return updated;
}

export async function upsertCapacity({ officeId, categoryId, date, timeSlot, maxCapacity }, actorUserId, ipAddress = null) {
  const targetDate = new Date(`${date}T00:00:00.000Z`);

  const slot = await prisma.appointmentCapacity.upsert({
    where: {
      officeId_categoryId_date_timeSlot: {
        officeId,
        categoryId,
        date: targetDate,
        timeSlot,
      },
    },
    update: { maxCapacity },
    create: {
      officeId,
      categoryId,
      date: targetDate,
      timeSlot,
      maxCapacity,
    },
  });

  await recordAuditLog({
    actorUserId,
    action: "CAPACITY_UPSERTED",
    entityType: "AppointmentCapacity",
    entityId: slot.id,
    category: "ADMIN",
    metadata: { officeId, categoryId, date, timeSlot, maxCapacity },
    ipAddress,
  });

  return slot;
}
