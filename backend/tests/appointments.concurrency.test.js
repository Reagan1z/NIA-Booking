import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";
import crypto from "node:crypto";
import app from "../src/app.js";
import { prisma, disconnectDatabase } from "../src/config/prisma.js";

/**
 * Integration & concurrency test suite for atomic appointment booking.
 * Requires a migrated & seeded PostgreSQL database (DATABASE_URL).
 */
describe("Appointment Booking Concurrency & Idempotency", () => {
  let office;
  let category;
  let slot;
  const applicants = [];
  const tokens = [];

  beforeAll(async () => {
    office = await prisma.office.findUnique({ where: { code: "ACC-CENTRAL" } });
    category = await prisma.appointmentCategory.findUnique({
      where: { code: "NEW_CARD_REGISTRATION" },
    });

    if (!office || !category) {
      throw new Error("Database must be seeded before running concurrency tests");
    }

    const testDate = new Date("2030-01-15T00:00:00.000Z");
    slot = await prisma.appointmentCapacity.upsert({
      where: {
        officeId_categoryId_date_timeSlot: {
          officeId: office.id,
          categoryId: category.id,
          date: testDate,
          timeSlot: "09:00",
        },
      },
      update: { maxCapacity: 2, bookedCount: 0 },
      create: {
        officeId: office.id,
        categoryId: category.id,
        date: testDate,
        timeSlot: "09:00",
        maxCapacity: 2,
        bookedCount: 0,
      },
    });

    // Register 5 test applicants
    for (let i = 0; i < 5; i++) {
      const email = `concurrency-${crypto.randomUUID()}@example.com`;
      const res = await request(app).post("/api/v1/auth/register").send({
        fullName: `Test Applicant ${i}`,
        email,
        phone: `+23324000000${i}`,
        password: "Password123!",
      });
      expect(res.status).toBe(201);
      tokens.push(res.body.data.accessToken);
      applicants.push(res.body.data.user.applicantId);
    }
  });

  afterAll(async () => {
    if (slot) {
      await prisma.appointment.deleteMany({ where: { capacityId: slot.id } });
      await prisma.appointmentCapacity.delete({ where: { id: slot.id } }).catch(() => {});
    }
    await disconnectDatabase();
  });

  it("allows at most maxCapacity (2) concurrent bookings out of 5 simultaneous requests", async () => {
    const requests = tokens.map((token) =>
      request(app)
        .post("/api/v1/appointments")
        .set("Authorization", `Bearer ${token}`)
        .send({
          officeId: office.id,
          categoryId: category.id,
          capacityId: slot.id,
          date: "2030-01-15",
          timeSlot: "09:00",
        }),
    );

    const responses = await Promise.all(requests);
    const created = responses.filter((r) => r.status === 201);
    const conflicts = responses.filter((r) => r.status === 409);

    expect(created).toHaveLength(2);
    expect(conflicts).toHaveLength(3);
    for (const c of conflicts) {
      expect(c.body.error.code).toBe("CAPACITY_EXCEEDED");
    }

    const updatedSlot = await prisma.appointmentCapacity.findUnique({ where: { id: slot.id } });
    expect(updatedSlot.bookedCount).toBe(2);
  });
});
