#!/bin/bash
# Coverage runner: run unit tests with coverage across shared, worker, and ui,
# then merge LCOV reports with repo-relative SF paths into ./coverage/lcov.info.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
MERGED="$ROOT/coverage/lcov.info"

mkdir -p "$ROOT/coverage"
rm -f "$MERGED"

run_pkg() {
	local pkg="$1"
	shift
	echo "━━━ coverage: $pkg ━━━"
	(
		cd "$ROOT/packages/$pkg"
		rm -rf coverage
		bun test --coverage --coverage-reporter=text --coverage-reporter=lcov --coverage-dir=coverage "$@" 2>&1
	)
}

run_pkg shared
run_pkg worker src test/e2e/helpers test/seeds
run_pkg ui src

bun -e '
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

const root = process.argv[1];
const pkgs = ["shared", "worker", "ui"];
const records: string[] = [];

for (const pkg of pkgs) {
	const pkgRoot = resolve(root, "packages", pkg);
	const file = resolve(pkgRoot, "coverage/lcov.info");
	if (!existsSync(file)) {
		throw new Error(`Missing coverage report: ${file}`);
	}
	const raw = readFileSync(file, "utf8");
	let cur: string[] = [];
	let keep = false;
	for (const line of raw.split(/\r?\n/)) {
		if (line.startsWith("TN:")) {
			cur = [line];
			keep = false;
		} else if (line.startsWith("SF:")) {
			const sf = line.slice(3);
			const abs = resolve(pkgRoot, sf);
			const rel = relative(root, abs).split(sep).join("/");
			keep = rel.startsWith(`packages/${pkg}/`);
			cur.push(`SF:${rel}`);
		} else if (line === "end_of_record") {
			cur.push(line);
			if (keep) records.push(cur.join("\n"));
			cur = [];
			keep = false;
		} else if (cur.length > 0) {
			cur.push(line);
		}
	}
}

writeFileSync(resolve(root, "coverage/lcov.info"), `${records.join("\n")}\n`);
' "$ROOT"

echo "✔ Merged LCOV written to coverage/lcov.info"
