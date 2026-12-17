import http from "k6/http";
import { check, sleep } from "k6";

export const options = {
  stages: [
    { duration: "15s", target: 20 },
    { duration: "30s", target: 50 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    http_req_duration: ["p(95)<500"],
    http_req_failed: ["rate<0.05"],
  },
};

const BASE_URL = __ENV.BASE_URL || "http://localhost:4000";

export default function () {
  const healthRes = http.get(`${BASE_URL}/health`);
  check(healthRes, {
    "health is 200": (r) => r.status === 200,
  });

  const officesRes = http.get(`${BASE_URL}/api/v1/availability/offices`);
  check(officesRes, {
    "offices is 200": (r) => r.status === 200,
  });

  const categoriesRes = http.get(`${BASE_URL}/api/v1/availability/categories`);
  check(categoriesRes, {
    "categories is 200": (r) => r.status === 200,
  });

  sleep(0.5);
}
