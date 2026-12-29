import { afterEach, describe, expect, it, vi } from "bun:test";
import type { LiveResponse } from "@bogo/shared";
import type { AppEnv } from "../types.js";
import { handleLive, liveRoute } from "./live.js";

function createMockEnv(dbProbeResult: unknown = { ok: 1 }): AppEnv["Bindings"] {
	const db = {
		prepare: vi.fn().mockReturnValue({
			first: vi.fn().mockImplementation(() => {
				if (dbProbeResult instanceof Promise) return dbProbeResult;
				if (dbProbeResult instanceof Error) return Promise.reject(dbProbeResult);
				return Promise.resolve(dbProbeResult);
			}),
		}),
	};
	return { ENVIRONMENT: "test", DB: db } as unknown as AppEnv["Bindings"];
}

afterEach(() => {
	vi.restoreAllMocks();
});

describe("liveRoute", () => {
	it("returns 200 with contract headers and checks when DB probe succeeds", async () => {
		const env = createMockEnv({ ok: 1 });
		const res = await liveRoute({ env } as unknown as Parameters<typeof liveRoute>[0]);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		const payload = (await res.json()) as LiveResponse;
		expect(payload).toMatchObject({
			status: "ok",
			component: "worker",
			checks: { db: "ok" },
			version: expect.any(String),
			timestamp: expect.any(String),
		});
		expect(payload.uptime).toBeGreaterThanOrEqual(0);
	});

	it("returns 503 down when DB binding is missing", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const res = await handleLive({ ENVIRONMENT: "test" } as unknown as AppEnv["Bindings"]);
		expect(res.status).toBe(503);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		const payload = (await res.json()) as LiveResponse;
		expect(payload).toMatchObject({
			status: "down",
			component: "worker",
			checks: { db: "error" },
		});
		expect(errSpy).toHaveBeenCalledWith("live_check_missing_binding", "DB");
	});

	it("returns 503 down without leaking error details when DB probe fails", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const env = createMockEnv(new Error("secret internal d1 failure"));
		const res = await handleLive(env);
		expect(res.status).toBe(503);
		const text = await res.text();
		expect(text).not.toContain("secret internal d1 failure");
		const payload = JSON.parse(text) as LiveResponse;
		expect(payload).toMatchObject({
			status: "down",
			component: "worker",
			checks: { db: "error" },
		});
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "secret internal d1 failure");
	});

	it("returns 503 down when DB probe returns unexpected result", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const env = createMockEnv({ ok: 0 });
		const res = await handleLive(env);
		expect(res.status).toBe(503);
		const payload = (await res.json()) as LiveResponse;
		expect(payload.status).toBe("down");
		expect(payload.checks.db).toBe("error");
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "unexpected_result");
	});

	it("returns 503 down when DB probe exceeds shared deadline", async () => {
		const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const never = new Promise(() => {});
		const env = createMockEnv(never);
		const res = await handleLive(env, 25);
		expect(res.status).toBe(503);
		const payload = (await res.json()) as LiveResponse;
		expect(payload.status).toBe("down");
		expect(payload.checks.db).toBe("error");
		expect(errSpy).toHaveBeenCalledWith("live_check_db_failed", "live_timeout");
	});
});
