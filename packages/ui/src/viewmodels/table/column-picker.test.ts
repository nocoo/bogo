import { describe, expect, it } from "bun:test";
import {
	addColumn,
	ensureNameColumn,
	isLockedColumn,
	LOCKED_COLUMN_KEY,
	nudgeColumn,
	removeColumn,
	reorderSelected,
} from "./column-picker.js";

describe("column-picker", () => {
	it("locks name column", () => {
		expect(isLockedColumn(LOCKED_COLUMN_KEY)).toBe(true);
		expect(isLockedColumn("builtin:title")).toBe(false);
	});

	it("ensureNameColumn prepends when missing", () => {
		expect(ensureNameColumn(["builtin:title"])).toEqual(["builtin:name", "builtin:title"]);
		expect(ensureNameColumn(["builtin:name", "builtin:title"])).toEqual([
			"builtin:name",
			"builtin:title",
		]);
	});

	it("reorders selected by key to index (insert-before)", () => {
		const keys = ["builtin:name", "builtin:title", "builtin:managerId"] as const;
		// manager onto title (index 1) → before title
		expect(reorderSelected([...keys], "builtin:managerId", 1)).toEqual([
			"builtin:name",
			"builtin:managerId",
			"builtin:title",
		]);
		// title onto name (index 0)
		expect(reorderSelected([...keys], "builtin:title", 0)).toEqual([
			"builtin:title",
			"builtin:name",
			"builtin:managerId",
		]);
	});

	it("adjusts index when dragging right onto a later chip", () => {
		// name(0) dropped on manager(2) → insert before manager, not after
		expect(
			reorderSelected(["builtin:name", "builtin:title", "builtin:managerId"], "builtin:name", 2),
		).toEqual(["builtin:title", "builtin:name", "builtin:managerId"]);

		// name → end
		expect(
			reorderSelected(["builtin:name", "builtin:title", "builtin:managerId"], "builtin:name", 3),
		).toEqual(["builtin:title", "builtin:managerId", "builtin:name"]);
	});

	it("adds and removes columns; name cannot be removed", () => {
		const base = ["builtin:name", "builtin:title"] as const;
		expect(addColumn([...base], "builtin:tags")).toEqual([
			"builtin:name",
			"builtin:title",
			"builtin:tags",
		]);
		expect(addColumn([...base], "builtin:title")).toEqual([...base]);
		expect(removeColumn([...base], "builtin:title")).toEqual(["builtin:name"]);
		expect(removeColumn([...base], "builtin:name")).toEqual([...base]);
	});

	it("nudges left and right", () => {
		const keys = ["builtin:name", "builtin:title", "builtin:tags"] as const;
		expect(nudgeColumn([...keys], "builtin:title", "left")).toEqual([
			"builtin:title",
			"builtin:name",
			"builtin:tags",
		]);
		expect(nudgeColumn([...keys], "builtin:title", "right")).toEqual([
			"builtin:name",
			"builtin:tags",
			"builtin:title",
		]);
		expect(nudgeColumn([...keys], "builtin:name", "left")).toEqual([...keys]);
		expect(nudgeColumn([...keys], "builtin:tags", "right")).toEqual([...keys]);
	});
});
