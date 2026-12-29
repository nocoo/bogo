import { BOGO_VERSION, type LiveResponse } from "@bogo/shared";
import { describe, expect, it } from "bun:test";
import app from "./index";

describe("worker app", () => {
	it("GET /api/live returns status ok with correct version when DB is healthy and bypasses accessAuth", async () => {
		const mockEnv = {
			DB: {
				prepare: () => ({
					first: async () => ({ ok: 1 }),
				}),
			},
		};
		const res = await app.request(
			"/api/live",
			{
				headers: { host: "bogo.hexly.ai" },
			},
			mockEnv,
		);
		expect(res.status).toBe(200);
		expect(res.headers.get("content-type")).toBe("application/json; charset=utf-8");
		expect(res.headers.get("cache-control")).toBe("no-store");
		expect(res.headers.get("x-content-type-options")).toBe("nosniff");
		expect(res.headers.get("x-robots-tag")).toBe("noindex");
		const body = (await res.json()) as LiveResponse;
		expect(body.status).toBe("ok");
		expect(body.version).toBe(BOGO_VERSION);
		expect(body.component).toBe("worker");
		expect(body.checks).toEqual({ db: "ok" });
	});
});
