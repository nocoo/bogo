import type { Person } from "@bogo/shared";
import { describe, expect, it } from "bun:test";
import {
	computeCollapseAllIds,
	computeTreeLayout,
	computeVisiblePersons,
	countDescendants,
	findDropTarget,
	getProtectedAncestorIds,
	wouldCreateCycle,
} from "./person-tree-layout.js";

const ROOT: Person = {
	id: "p-root",
	workspaceId: "ws-1",
	name: "Org",
	title: "Root",
	managerId: null,
	dottedManagerId: null,
	avatarUrl: null,
	isRoot: true,
	sortOrder: 0,
	createdAt: "2026-01-01",
	updatedAt: "2026-01-01",
	tags: [],
};

const ALICE: Person = {
	id: "p-alice",
	workspaceId: "ws-1",
	name: "Alice",
	title: "Engineer",
	managerId: "p-root",
	dottedManagerId: null,
	avatarUrl: null,
	isRoot: false,
	sortOrder: 1,
	createdAt: "2026-01-02",
	updatedAt: "2026-01-02",
	tags: [],
};

const BOB: Person = {
	id: "p-bob",
	workspaceId: "ws-1",
	name: "Bob",
	title: "Designer",
	managerId: "p-alice",
	dottedManagerId: "p-root",
	avatarUrl: null,
	isRoot: false,
	sortOrder: 2,
	createdAt: "2026-01-03",
	updatedAt: "2026-01-03",
	tags: [],
};

describe("computeTreeLayout", () => {
	it("returns empty arrays for empty input", () => {
		const result = computeTreeLayout([]);
		expect(result.nodes).toEqual([]);
		expect(result.edges).toEqual([]);
	});

	it("computes positions for a single root node", () => {
		const { nodes, edges } = computeTreeLayout([ROOT]);
		expect(nodes).toHaveLength(1);
		expect(nodes[0].id).toBe("p-root");
		expect(nodes[0].type).toBe("person");
		expect(nodes[0].data.person).toEqual(ROOT);
		expect(typeof nodes[0].position.x).toBe("number");
		expect(typeof nodes[0].position.y).toBe("number");
		expect(edges).toHaveLength(0);
	});

	it("creates solid edges for managerId relationships", () => {
		const { nodes, edges } = computeTreeLayout([ROOT, ALICE]);
		expect(nodes).toHaveLength(2);
		expect(edges).toHaveLength(1);
		expect(edges[0]).toEqual({
			id: "e-p-root-p-alice",
			source: "p-root",
			target: "p-alice",
			type: "smoothstep",
			className: "person-edge-direct",
		});
	});

	it("creates dashed edges for dottedManagerId relationships", () => {
		const { edges } = computeTreeLayout([ROOT, ALICE, BOB]);
		const dottedEdge = edges.find((e) => e.id.startsWith("d-"));
		expect(dottedEdge).toEqual({
			id: "d-p-root-p-bob",
			source: "p-root",
			target: "p-bob",
			className: "person-edge-dotted",
			style: { strokeDasharray: "6 4" },
		});
	});

	it("produces hierarchical y positions (root above children)", () => {
		const { nodes } = computeTreeLayout([ROOT, ALICE, BOB]);
		const rootNode = nodes.find((n) => n.id === "p-root");
		const aliceNode = nodes.find((n) => n.id === "p-alice");
		const bobNode = nodes.find((n) => n.id === "p-bob");
		expect(rootNode?.position.y).toBeLessThan(aliceNode?.position.y ?? 0);
		expect(aliceNode?.position.y).toBeLessThan(bobNode?.position.y ?? 0);
	});
});

describe("findDropTarget", () => {
	const nodes = [
		{
			id: "n1",
			position: { x: 0, y: 0 },
			data: { person: ROOT, fields: [] },
			type: "person" as const,
		},
		{
			id: "n2",
			position: { x: 300, y: 0 },
			data: { person: ALICE, fields: [] },
			type: "person" as const,
		},
	];

	it("returns closest node within threshold", () => {
		const target = findDropTarget("n2", { x: 120, y: 40 }, nodes);
		expect(target).toBe("n1");
	});

	it("returns null when no node within threshold", () => {
		const target = findDropTarget("n2", { x: 1000, y: 1000 }, nodes);
		expect(target).toBeNull();
	});

	it("does not return the dragged node itself", () => {
		const target = findDropTarget("n1", { x: 120, y: 40 }, nodes);
		expect(target).not.toBe("n1");
	});

	it("respects custom threshold", () => {
		const target = findDropTarget("n2", { x: 200, y: 40 }, nodes, 50);
		expect(target).toBeNull();
	});
});

describe("wouldCreateCycle", () => {
	it("detects direct cycle (moving parent under child)", () => {
		expect(wouldCreateCycle("p-root", "p-alice", [ROOT, ALICE, BOB])).toBe(true);
	});

	it("detects indirect cycle (moving grandparent under grandchild)", () => {
		expect(wouldCreateCycle("p-root", "p-bob", [ROOT, ALICE, BOB])).toBe(true);
	});

	it("returns false for valid move (no cycle)", () => {
		expect(wouldCreateCycle("p-bob", "p-root", [ROOT, ALICE, BOB])).toBe(false);
	});

	it("returns false when new manager has no parent chain to person", () => {
		const charlie: Person = {
			...ALICE,
			id: "p-charlie",
			name: "Charlie",
			managerId: "p-root",
		};
		expect(wouldCreateCycle("p-alice", "p-charlie", [ROOT, ALICE, BOB, charlie])).toBe(false);
	});
});

describe("tree collapse and starred path preservation", () => {
	const CAROL: Person = {
		...ALICE,
		id: "p-carol",
		name: "Carol",
		managerId: "p-root",
	};
	const DAVE: Person = {
		...ALICE,
		id: "p-dave",
		name: "Dave",
		managerId: "p-carol",
	};
	const STARRED_BOB: Person = {
		...BOB,
		isStarred: true,
	};
	const EVE: Person = {
		...ALICE,
		id: "p-eve",
		name: "Eve",
		managerId: "p-bob",
	};

	it("counts recursive descendants for each person", () => {
		const counts = countDescendants([ROOT, ALICE, STARRED_BOB, EVE, CAROL, DAVE]);
		expect(counts.get("p-root")).toBe(5);
		expect(counts.get("p-alice")).toBe(2);
		expect(counts.get("p-bob")).toBe(1);
		expect(counts.get("p-carol")).toBe(1);
		expect(counts.get("p-dave")).toBe(0);
	});

	it("protects ancestors of starred people when collapseStarred is false", () => {
		const org = [ROOT, ALICE, STARRED_BOB, EVE, CAROL, DAVE];
		const protectedIds = getProtectedAncestorIds(org);
		expect(protectedIds).toEqual(new Set(["p-root", "p-alice"]));

		const collapsed = computeCollapseAllIds(org, false);
		expect(collapsed).toEqual(new Set(["p-bob", "p-carol"]));

		const visible = computeVisiblePersons(org, collapsed).map((p) => p.id);
		expect(visible).toEqual(["p-root", "p-alice", "p-bob", "p-carol"]);
	});

	it("collapses every parent including starred ancestors when collapseStarred is true", () => {
		const org = [ROOT, ALICE, STARRED_BOB, EVE, CAROL, DAVE];
		const collapsed = computeCollapseAllIds(org, true);
		expect(collapsed).toEqual(new Set(["p-root", "p-alice", "p-bob", "p-carol"]));
		expect(computeVisiblePersons(org, collapsed).map((p) => p.id)).toEqual(["p-root"]);
	});

	it("omits hidden descendants and dangling dotted edges from layout", () => {
		const org = [ROOT, ALICE, BOB];
		const { nodes, edges } = computeTreeLayout(org, undefined, {
			collapsedIds: new Set(["p-alice"]),
		});
		expect(nodes.map((n) => n.id)).toEqual(["p-root", "p-alice"]);
		expect(nodes.find((n) => n.id === "p-alice")?.data.isCollapsed).toBe(true);
		expect(nodes.find((n) => n.id === "p-alice")?.data.descendantCount).toBe(1);
		expect(edges.map((e) => e.id)).toEqual(["e-p-root-p-alice"]);
	});
});
