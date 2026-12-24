import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "./client";
import type { Exercise, ExerciseSort } from "./types";

function mockResponse(
  body: unknown,
  init: { status?: number; headers?: Record<string, string> } = {},
): Response {
  const status = init.status ?? 200;
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers(init.headers ?? {}),
    text: async () =>
      body === undefined ? "" : typeof body === "string" ? body : JSON.stringify(body),
  } as Response;
}

const sampleExercise: Exercise = {
  id: 1,
  title: "Приседания",
  body_part: "Quadriceps",
  equipment: "Body Only",
  level: "Beginner",
  type: "Strength",
  is_compound: 1,
};

describe("searchExercises: параметр sort", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    delete process.env.NEXT_PUBLIC_API_URL;
    fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each<ExerciseSort>(["title_asc", "title_desc", "id_asc", "id_desc"])(
    "передаёт sort=%s в query и сохраняет парсинг ответа",
    async (sort) => {
      fetchMock.mockResolvedValue(
        mockResponse([sampleExercise], {
          headers: { "Content-Range": "exercises 0-0/1" },
        }),
      );

      const result = await api.searchExercises({ sort, skip: 0, limit: 12 });

      expect(result.items).toEqual([sampleExercise]);
      expect(result.total).toBe(1);
      expect(result.contentRange).toBe("exercises 0-0/1");
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const url = new URL(String(fetchMock.mock.calls[0][0]));
      expect(url.pathname).toBe("/api/exercises");
      expect(url.searchParams.get("sort")).toBe(sort);
      expect(url.searchParams.get("skip")).toBe("0");
      expect(url.searchParams.get("limit")).toBe("12");
    },
  );

  it("без sort не добавляет параметр sort в URL", async () => {
    fetchMock.mockResolvedValue(mockResponse([], { headers: { "Content-Range": "exercises 0-0/0" } }));

    const result = await api.searchExercises({
      q: "мост",
      body_part: "Back",
      equipment: "Body Only",
      level: "Beginner",
      type: "Strength",
      skip: 0,
      limit: 12,
    });

    expect(result).toEqual({
      items: [],
      total: 0,
      contentRange: "exercises 0-0/0",
    });
    const rawUrl = String(fetchMock.mock.calls[0][0]);
    const url = new URL(rawUrl);
    expect(url.pathname).toBe("/api/exercises");
    expect(url.searchParams.has("sort")).toBe(false);
    expect(rawUrl).not.toContain("sort=");
    expect(url.searchParams.get("q")).toBe("мост");
    expect(url.searchParams.get("body_part")).toBe("Back");
    expect(url.searchParams.get("equipment")).toBe("Body Only");
    expect(url.searchParams.get("level")).toBe("Beginner");
    expect(url.searchParams.get("type")).toBe("Strength");
  });

  it("sort: undefined и пустые фильтры не ломают пустой query", async () => {
    fetchMock.mockResolvedValue(mockResponse([]));

    const result = await api.searchExercises({ sort: undefined });

    expect(result).toEqual({ items: [], total: null, contentRange: null });
    const url = new URL(String(fetchMock.mock.calls[0][0]));
    expect(url.pathname).toBe("/api/exercises");
    expect(url.search).toBe("");
  });

  it("sort комбинируется с фильтрами, токеном и пагинацией", async () => {
    fetchMock.mockResolvedValue(
      mockResponse([sampleExercise], {
        headers: { "Content-Range": "exercises 12-12/13" },
      }),
    );

    await api.searchExercises(
      {
        q: "присед",
        equipment: "Dumbbell",
        sort: "title_desc",
        skip: 12,
        limit: 12,
      },
      { token: "jwt-token" },
    );

    const [url, init] = fetchMock.mock.calls[0];
    const parsed = new URL(String(url));
    expect(parsed.searchParams.get("q")).toBe("присед");
    expect(parsed.searchParams.get("equipment")).toBe("Dumbbell");
    expect(parsed.searchParams.get("sort")).toBe("title_desc");
    expect(parsed.searchParams.getAll("sort")).toEqual(["title_desc"]);
    expect(parsed.searchParams.get("skip")).toBe("12");
    expect(parsed.searchParams.get("limit")).toBe("12");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer jwt-token");
  });
});
