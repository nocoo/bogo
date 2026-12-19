import { readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { setup, teardown } from "./global-setup";

const e2eDir = import.meta.dirname;
const workerDir = resolve(e2eDir, "../..");
const files = readdirSync(e2eDir)
	.filter((name) => name.endsWith(".test.ts"))
	.sort();

if (files.length === 0) {
	throw new Error(`No E2E test files found in ${e2eDir}`);
}

await setup();
let exitCode = 0;
try {
	for (const file of files) {
		const proc = Bun.spawn(["bun", "test", "--timeout=60000", join("test/e2e", file)], {
			cwd: workerDir,
			env: process.env,
			stdin: "inherit",
			stdout: "inherit",
			stderr: "inherit",
		});
		const code = await proc.exited;
		if (code !== 0) {
			exitCode = code;
			break;
		}
	}
} finally {
	await teardown();
}

process.exit(exitCode);
