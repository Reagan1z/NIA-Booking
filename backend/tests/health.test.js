import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../src/app.js";

describe("Health and API Docs", () => {
  it("GET /health returns 200 with service status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.service).toBe("nia-aams-backend");
    expect(typeof res.body.uptimeSeconds).toBe("number");
  });

  it("GET /api/docs.json returns OpenAPI 3.0 specification", async () => {
    const res = await request(app).get("/api/docs.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.0.3");
    expect(res.body.paths["/appointments"]).toBeDefined();
  });

  it("GET /unknown-route returns structured 404 error", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
  });

  it("POST /api/v1/appointments without Authorization returns 401", async () => {
    const res = await request(app).post("/api/v1/appointments").send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe("UNAUTHORIZED");
  });
});
