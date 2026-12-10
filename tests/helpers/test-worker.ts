import { type ChildProcess, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

interface SqliteDb {
	prepare(sql: string): { get(): unknown };
	exec(sql: string): void;
	close(): void;
}

const require = createRequire(import.meta.url);

function openSqlite(path: string): SqliteDb {
	if ("Bun" in globalThis) {
		const { Database } = require("bun:sqlite") as {
			Database: new (file: string) => SqliteDb;
		};
		return new Database(path);
	}
	const { DatabaseSync } = require("node:sqlite") as {
		DatabaseSync: new (file: string) => SqliteDb;
	};
	return new DatabaseSync(path);
}

const root = resolve(import.meta.dirname, "../..");
const workerDir = join(root, "packages/worker");
const cfBin = join(root, "node_modules/.bin/cf");
const TEST_D1_ID = "11111111-1111-4111-8111-111111111111";

export function testEnvironment(home: string): NodeJS.ProcessEnv {
	return {
		PATH: process.env.PATH,
		HOME: home,
		TMPDIR: tmpdir(),
		CI: "1",
		BUN_CONFIG_REGISTRY: process.env.BUN_CONFIG_REGISTRY,
		NPM_CONFIG_REGISTRY: process.env.NPM_CONFIG_REGISTRY,
	};
}

export function findLocalD1Sqlite(persistDir: string): string {
	const d1Dir = join(persistDir, "v3/d1/miniflare-D1DatabaseObject");
	if (!existsSync(d1Dir)) {
		throw new Error(`Local D1 directory missing: ${d1Dir}`);
	}
	const files = readdirSync(d1Dir).filter(
		(name) => name.endsWith(".sqlite") && name !== "metadata.sqlite",
	);
	if (files.length !== 1) {
		throw new Error(`Expected one local D1 sqlite in ${d1Dir}, found ${files.length}`);
	}
	return join(d1Dir, files[0]);
}

export function assertTestMarker(persistDir: string): void {
	const db = openSqlite(findLocalD1Sqlite(persistDir));
	try {
		const row = db.prepare("SELECT value FROM _test_marker WHERE key='env'").get() as
			| { value?: string }
			| undefined;
		if (row?.value !== "test") {
			throw new Error("Test database marker mismatch");
		}
	} finally {
		db.close();
	}
}

export function execTestDatabase(persistDir: string, sql: string): void {
	assertTestMarker(persistDir);
	const db = openSqlite(findLocalD1Sqlite(persistDir));
	try {
		db.exec(sql);
	} finally {
		db.close();
	}
}

export async function availablePort(): Promise<number> {
	const server = createServer();
	await new Promise<void>((done, reject) => {
		server.once("error", reject);
		server.listen(0, "127.0.0.1", done);
	});
	const address = server.address();
	if (!address || typeof address === "string") throw new Error("Missing test port");
	const port = address.port;
	await new Promise<void>((done, reject) =>
		server.close((error) => (error ? reject(error) : done())),
	);
	return port;
}

export async function waitForHealthyWorker(
	base: string,
	process: ChildProcess,
	logs: () => string,
	timeoutMs = 30_000,
): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	let last = "No HTTP response";
	while (Date.now() < deadline) {
		if (process.exitCode !== null || process.signalCode !== null) {
			throw new Error(`Test Worker exited (${process.exitCode ?? process.signalCode}): ${logs()}`);
		}
		try {
			const response = await fetch(`${base}/api/live`, { signal: AbortSignal.timeout(1000) });
			const body = (await response.json()) as { status?: string; component?: string };
			if (response.status === 200 && body.status === "ok" && body.component === "worker") return;
			last = `HTTP ${response.status}: ${JSON.stringify(body)}`;
		} catch (error) {
			last = String(error);
		}
		await sleep(100);
	}
	throw new Error(`Test Worker unhealthy at ${base}: ${last}\n${logs()}`);
}

export function createTestWorker() {
	const directory = mkdtempSync(join(tmpdir(), "bogo-test-worker-"));
	const persist = join(directory, "state");
	let entrypoint: string | undefined;
	const env = testEnvironment(directory);
	let child: ChildProcess | undefined;
	let output = "";
	let stopped = false;
	let initialized = false;

	function runCf(commandArgs: string[]): string {
		const result = spawnSync(cfBin, commandArgs, {
			cwd: workerDir,
			env: {
				...env,
				BOGO_PERSIST_STATE: persist,
				...(entrypoint ? { BOGO_TEST_ENTRYPOINT: entrypoint } : {}),
			},
			stdio: ["ignore", "pipe", "pipe"],
			encoding: "utf8",
		});
		if (result.error || result.status !== 0) {
			throw new Error(
				`Test cf failed: ${result.error ?? result.status}\n${result.stdout}\n${result.stderr}`,
			);
		}
		return result.stdout;
	}

	async function stop() {
		if (stopped) return;
		stopped = true;
		writeFileSync(join(directory, "worker.log"), output);
		if (child?.pid && child.exitCode === null && child.signalCode === null) {
			const exited = new Promise<void>((done) => child?.once("exit", () => done()));
			process.kill(-child.pid, "SIGTERM");
			await exited;
		}
		if (!initialized) return;
		assertTestMarker(persist);
		rmSync(directory, { recursive: true });
	}

	return {
		directory,
		persist,
		env,
		setEntrypoint(nextEntrypoint: string) {
			entrypoint = nextEntrypoint;
		},
		async start(port: number) {
			try {
				runCf([
					"d1",
					"migrations",
					"apply",
					TEST_D1_ID,
					"--mode",
					"test",
					"--local",
					"--persist-to",
					persist,
				]);
				const db = openSqlite(findLocalD1Sqlite(persist));
				try {
					db.exec(
						"CREATE TABLE _test_marker (key TEXT PRIMARY KEY, value TEXT NOT NULL); INSERT INTO _test_marker VALUES ('env','test')",
					);
				} finally {
					db.close();
				}
				assertTestMarker(persist);
				initialized = true;
				child = spawn(
					cfBin,
					[
						"dev",
						"--mode",
						"test",
						"--",
						"--host",
						"127.0.0.1",
						"--port",
						String(port),
						"--strictPort",
					],
					{
						cwd: workerDir,
						env: {
							...env,
							BOGO_PERSIST_STATE: persist,
							...(entrypoint ? { BOGO_TEST_ENTRYPOINT: entrypoint } : {}),
						},
						detached: true,
						stdio: ["ignore", "pipe", "pipe"],
					},
				);
				for (const stream of [child.stdout, child.stderr]) {
					stream?.on("data", (data) => {
						output = `${output}${String(data)}`.slice(-20_000);
					});
				}
				child.on("error", (error) => {
					output += String(error);
				});
				await waitForHealthyWorker(`http://127.0.0.1:${port}`, child, () => output);
			} catch (error) {
				await stop();
				throw error;
			}
		},
		execute(sql: string) {
			execTestDatabase(persist, sql);
		},
		stop,
	};
}

if (import.meta.main) {
	const fixture = createTestWorker();
	for (const signal of ["SIGTERM", "SIGINT"] as const) {
		process.once(signal, async () => {
			await fixture.stop();
			process.exit();
		});
	}
	await fixture.start(Number(process.argv[2]));
}
