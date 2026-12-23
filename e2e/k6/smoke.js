import http from "k6/http";
import { check, sleep } from "k6";

/**
 * Нагрузочный smoke ключевых конечных точек AI Coach API.
 * Запуск (Docker): docker run --rm -i -v "$PWD:/scripts" -w /scripts grafana/k6 \
 *   run -e API_URL=http://host.docker.internal:8000 --summary-export=results/smoke-summary.json smoke.js
 * Пороговые значения: p95 < 500 мс, доля ошибок < 1 %, успешных проверок > 99 %.
 */
export const options = {
  scenarios: {
    smoke: {
      executor: "constant-vus",
      vus: Number(__ENV.VUS || 10),
      duration: __ENV.DURATION || "30s",
    },
  },
  thresholds: {
    http_req_failed: ["rate<0.01"],
    http_req_duration: ["p(95)<500"],
    checks: ["rate>0.99"],
  },
  summaryTrendStats: ["avg", "min", "med", "p(90)", "p(95)", "max"],
};

const BASE_URL = __ENV.API_URL || "http://localhost:8000";

export default function () {
  const health = http.get(`${BASE_URL}/health`);
  check(health, {
    "health: status 200": (response) => response.status === 200,
    "health: status ok": (response) => {
      try {
        return response.json("status") === "ok";
      } catch (_error) {
        return false;
      }
    },
  });

  const exercises = http.get(`${BASE_URL}/api/exercises?skip=0&limit=12`);
  check(exercises, {
    "exercises: status 200": (response) => response.status === 200,
    "exercises: 12 items": (response) => {
      try {
        const body = response.json();
        return Array.isArray(body) && body.length === 12;
      } catch (_error) {
        return false;
      }
    },
    "exercises: Content-Range 0-11/2909": (response) => {
      const header = response.headers["Content-Range"] || response.headers["content-range"] || "";
      return /^exercises 0-11\/2909$/.test(header.trim());
    },
  });

  const formData = http.get(`${BASE_URL}/api/workouts/form-data`);
  check(formData, {
    "form-data: status 200": (response) => response.status === 200,
    "form-data: muscles present": (response) => {
      try {
        const body = response.json();
        return Array.isArray(body.muscles) && body.muscles.length > 0;
      } catch (_error) {
        return false;
      }
    },
  });

  sleep(Number(__ENV.SLEEP || 0.1));
}
