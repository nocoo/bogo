import { BOGO_VERSION, type LiveResponse } from "@bogo/shared";
import type { Context } from "hono";
import type { AppEnv } from "../types.js";

export const LIVE_TIMEOUT_MS = 2_000;
const bootedAt = Date.now();

async function withDeadline<T>(promise: Promise<T>, deadline: number): Promise<T> {
	const remaining = deadline - Date.now();
	if (remaining <= 0) throw new Error("live_timeout");
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			promise,
			new Promise<never>((_, reject) => {
				timer = setTimeout(() => reject(new Error("live_timeout")), remaining);
			}),
		]);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
	}
}

export async function handleLive(env: AppEnv["Bindings"], timeoutMs = LIVE_TIMEOUT_MS) {
	const deadline = Date.now() + timeoutMs;
	const timestamp = new Date().toISOString();
	const uptime = Math.round((Date.now() - bootedAt) / 1000);
	let dbHealthy = false;

	if (!env.DB) {
		console.error("live_check_missing_binding", "DB");
	} else {
		try {
			const row = await withDeadline(
				env.DB.prepare("SELECT 1 AS ok").first<{ ok: number }>(),
				deadline,
			);
			if (row?.ok !== 1) throw new Error("unexpected_result");
			dbHealthy = true;
		} catch (err) {
			console.error("live_check_db_failed", err instanceof Error ? err.message : String(err));
		}
	}

	const response: LiveResponse = {
		status: dbHealthy ? "ok" : "down",
		version: BOGO_VERSION,
		component: "worker",
		checks: { db: dbHealthy ? "ok" : "error" },
		timestamp,
		uptime,
	};

	return Response.json(response, {
		status: dbHealthy ? 200 : 503,
		headers: {
			"content-type": "application/json; charset=utf-8",
			"cache-control": "no-store",
			"x-content-type-options": "nosniff",
			"x-robots-tag": "noindex",
		},
	});
}

export async function liveRoute(c: Context<AppEnv>) {
	return handleLive(c.env);
}
