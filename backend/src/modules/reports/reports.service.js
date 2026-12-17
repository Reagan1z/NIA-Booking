import { prisma } from "../../config/prisma.js";

function buildDateFilter(startDate, endDate) {
  if (!startDate && !endDate) return undefined;
  return {
    ...(startDate ? { gte: new Date(`${startDate}T00:00:00.000Z`) } : {}),
    ...(endDate ? { lte: new Date(`${endDate}T23:59:59.999Z`) } : {}),
  };
}

export async function getSummaryReport({ officeId, startDate, endDate }) {
  const dateFilter = buildDateFilter(startDate, endDate);
  const where = {
    ...(officeId ? { officeId } : {}),
    ...(dateFilter ? { appointmentDate: dateFilter } : {}),
  };

  const [statusGroups, categoryGroups, categories] = await Promise.all([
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
    prisma.appointmentCategory.findMany({
      select: { id: true, code: true, name: true, dateType: true },
    }),
  ]);

  const catMap = Object.fromEntries(categories.map((c) => [c.id, c]));
  const totals = {
    totalBookings: 0,
    scheduled: 0,
    present: 0,
    noShow: 0,
    rescheduled: 0,
    cancelled: 0,
  };

  for (const row of statusGroups) {
    totals.totalBookings += row._count._all;
    if (row.status === "SCHEDULED") totals.scheduled += row._count._all;
    else if (row.status === "PRESENT") totals.present += row._count._all;
    else if (row.status === "NO_SHOW") totals.noShow += row._count._all;
    else if (row.status === "RESCHEDULED") totals.rescheduled += row._count._all;
    else if (row.status === "CANCELLED") totals.cancelled += row._count._all;
  }

  const attendanceRatePercent =
    totals.present + totals.noShow > 0
      ? Number(((totals.present / (totals.present + totals.noShow)) * 100).toFixed(1))
      : 0;

  return {
    filters: {
      officeId: officeId || null,
      startDate: startDate || null,
      endDate: endDate || null,
    },
    totals: {
      ...totals,
      attendanceRatePercent,
    },
    outcomesByCategory: categoryGroups.map((row) => ({
      category: catMap[row.categoryId] || { id: row.categoryId },
      status: row.status,
      count: row._count._all,
    })),
  };
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function exportAppointmentsReport({ officeId, startDate, endDate }) {
  const dateFilter = buildDateFilter(startDate, endDate);
  const where = {
    ...(officeId ? { officeId } : {}),
    ...(dateFilter ? { appointmentDate: dateFilter } : {}),
  };

  const rows = await prisma.appointment.findMany({
    where,
    orderBy: [{ appointmentDate: "asc" }, { timeSlot: "asc" }],
    take: 5000,
    include: {
      applicant: { select: { applicantCode: true, fullName: true, phone: true } },
      office: { select: { code: true, name: true } },
      category: { select: { code: true, name: true } },
    },
  });

  const header = [
    "Booking Reference",
    "Applicant Code",
    "Applicant Name",
    "Phone",
    "Office",
    "Category",
    "Date Type",
    "Appointment Date",
    "Time Slot",
    "Status",
    "Created At",
  ];

  const lines = [header.join(",")];
  for (const row of rows) {
    lines.push(
      [
        row.bookingReference,
        row.applicant.applicantCode,
        row.applicant.fullName,
        row.applicant.phone,
        row.office.name,
        row.category.name,
        row.dateType,
        row.appointmentDate.toISOString().slice(0, 10),
        row.timeSlot,
        row.status,
        row.createdAt.toISOString(),
      ]
        .map(escapeCsvCell)
        .join(","),
    );
  }

  return {
    csv: lines.join("\n"),
    rows,
  };
}
