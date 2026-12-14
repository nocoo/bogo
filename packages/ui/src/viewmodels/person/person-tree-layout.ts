import type { Person } from "@bogo/shared";
import Dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";

const NODE_WIDTH = 240;
const NODE_HEIGHT_BASE = 80;
const FIELD_ROW_HEIGHT = 16;

/** Chart-visible custom field row rendered under a person's name/title.
 * Rows arrive in the order the caller wants them shown (usually the
 * field def's `sortOrder`). Empty values are the caller's call to
 * include or omit — layout treats every entry as a rendered row. */
export interface ChartFieldRow {
	fieldDefId: string;
	name: string;
	value: string;
}

export interface PersonNodeData extends Record<string, unknown> {
	person: Person;
	fields: ChartFieldRow[];
	descendantCount?: number;
	isCollapsed?: boolean;
	onToggleCollapse?: (id: string) => void;
	onToggleStar?: (id: string, nextStarred: boolean) => void;
}

export interface TreeLayoutOptions {
	collapsedIds?: ReadonlySet<string>;
	onToggleCollapse?: (id: string) => void;
	onToggleStar?: (id: string, nextStarred: boolean) => void;
}

export type PersonNode = Node<PersonNodeData, "person">;
export type PersonEdge = Edge;

/** Height Dagre reserves for a node. Kept in sync with the DOM height
 * PersonNode actually renders — otherwise edges land in the middle of
 * text. Base = avatar row; each extra field row adds FIELD_ROW_HEIGHT. */
export function computeNodeHeight(fieldRowCount: number): number {
	return NODE_HEIGHT_BASE + fieldRowCount * FIELD_ROW_HEIGHT;
}

export function buildChildrenMap(persons: Person[]): Map<string, string[]> {
	const map = new Map<string, string[]>();
	for (const p of persons) {
		if (!p.managerId) continue;
		const list = map.get(p.managerId);
		if (list) {
			list.push(p.id);
		} else {
			map.set(p.managerId, [p.id]);
		}
	}
	return map;
}

export function countDescendants(persons: Person[]): Map<string, number> {
	const childrenMap = buildChildrenMap(persons);
	const counts = new Map<string, number>();

	for (const p of persons) {
		const direct = childrenMap.get(p.id);
		if (!direct || direct.length === 0) {
			counts.set(p.id, 0);
			continue;
		}
		const visited = new Set<string>([p.id]);
		const stack = [...direct];
		let total = 0;
		while (stack.length > 0) {
			const curr = stack.pop();
			if (!curr || visited.has(curr)) continue;
			visited.add(curr);
			total += 1;
			const kids = childrenMap.get(curr);
			if (kids) {
				for (const kid of kids) stack.push(kid);
			}
		}
		counts.set(p.id, total);
	}

	return counts;
}

/**
 * Returns every strict ancestor of any starred person. Keeping these nodes
 * expanded guarantees every starred person stays visible when Collapse All
 * runs with `collapseStarred = false`.
 */
export function getProtectedAncestorIds(persons: Person[]): Set<string> {
	const byId = new Map(persons.map((p) => [p.id, p]));
	const protectedIds = new Set<string>();

	for (const p of persons) {
		if (!p.isStarred) continue;
		let curr = p.managerId;
		const visited = new Set<string>([p.id]);
		while (curr && !visited.has(curr)) {
			visited.add(curr);
			protectedIds.add(curr);
			curr = byId.get(curr)?.managerId ?? null;
		}
	}

	return protectedIds;
}

export function computeCollapseAllIds(persons: Person[], collapseStarred: boolean): Set<string> {
	const childrenMap = buildChildrenMap(persons);
	const protectedIds = collapseStarred ? new Set<string>() : getProtectedAncestorIds(persons);
	const collapsed = new Set<string>();

	for (const p of persons) {
		const hasChildren = (childrenMap.get(p.id)?.length ?? 0) > 0;
		if (hasChildren && !protectedIds.has(p.id)) {
			collapsed.add(p.id);
		}
	}

	return collapsed;
}

export function computeVisiblePersons(
	persons: Person[],
	collapsedIds?: ReadonlySet<string>,
): Person[] {
	if (!collapsedIds || collapsedIds.size === 0) {
		return persons;
	}
	const byId = new Map(persons.map((p) => [p.id, p]));
	return persons.filter((p) => {
		let curr = p.managerId;
		const visited = new Set<string>([p.id]);
		while (curr && !visited.has(curr)) {
			if (collapsedIds.has(curr)) {
				return false;
			}
			visited.add(curr);
			curr = byId.get(curr)?.managerId ?? null;
		}
		return true;
	});
}

export function computeTreeLayout(
	persons: Person[],
	fieldsByPerson?: Map<string, ChartFieldRow[]>,
	options?: TreeLayoutOptions,
): {
	nodes: PersonNode[];
	edges: PersonEdge[];
} {
	if (persons.length === 0) {
		return { nodes: [], edges: [] };
	}

	const collapsedIds = options?.collapsedIds;
	const descendantCounts = countDescendants(persons);
	const visiblePersons = computeVisiblePersons(persons, collapsedIds);
	const visibleIds = new Set(visiblePersons.map((p) => p.id));

	const g = new Dagre.graphlib.Graph().setDefaultEdgeLabel(() => ({}));
	g.setGraph({ rankdir: "TB", nodesep: 60, ranksep: 100 });

	const heights = new Map<string, number>();
	for (const p of visiblePersons) {
		const rows = fieldsByPerson?.get(p.id) ?? [];
		const h = computeNodeHeight(rows.length);
		heights.set(p.id, h);
		g.setNode(p.id, { width: NODE_WIDTH, height: h });
	}
	for (const p of visiblePersons) {
		if (p.managerId && visibleIds.has(p.managerId)) {
			g.setEdge(p.managerId, p.id);
		}
	}

	Dagre.layout(g);

	const nodes: PersonNode[] = visiblePersons.map((p) => {
		const pos = g.node(p.id);
		const h = heights.get(p.id) ?? NODE_HEIGHT_BASE;
		return {
			id: p.id,
			position: { x: pos.x - NODE_WIDTH / 2, y: pos.y - h / 2 },
			data: {
				person: p,
				fields: fieldsByPerson?.get(p.id) ?? [],
				descendantCount: descendantCounts.get(p.id) ?? 0,
				isCollapsed: collapsedIds?.has(p.id) ?? false,
				onToggleCollapse: options?.onToggleCollapse,
				onToggleStar: options?.onToggleStar,
			},
			type: "person",
		};
	});

	const edges: PersonEdge[] = [];
	for (const p of visiblePersons) {
		if (p.managerId && visibleIds.has(p.managerId)) {
			edges.push({
				id: `e-${p.managerId}-${p.id}`,
				source: p.managerId,
				target: p.id,
				type: "smoothstep",
				className: "person-edge-direct",
			});
		}
		if (p.dottedManagerId && visibleIds.has(p.dottedManagerId)) {
			edges.push({
				id: `d-${p.dottedManagerId}-${p.id}`,
				source: p.dottedManagerId,
				target: p.id,
				className: "person-edge-dotted",
				style: { strokeDasharray: "6 4" },
			});
		}
	}

	return { nodes, edges };
}

export function findDropTarget(
	draggedId: string,
	dropPosition: { x: number; y: number },
	nodes: PersonNode[],
	threshold = 100,
): string | null {
	let closest: { id: string; distance: number } | null = null;

	for (const node of nodes) {
		if (node.id === draggedId) {
			continue;
		}
		const cx = node.position.x + NODE_WIDTH / 2;
		const cy = node.position.y + computeNodeHeight(node.data.fields.length) / 2;
		const dx = dropPosition.x - cx;
		const dy = dropPosition.y - cy;
		const distance = Math.sqrt(dx * dx + dy * dy);
		if (distance < threshold && (!closest || distance < closest.distance)) {
			closest = { id: node.id, distance };
		}
	}

	return closest?.id ?? null;
}

export function wouldCreateCycle(
	personId: string,
	newManagerId: string,
	persons: Person[],
): boolean {
	const personMap = new Map(persons.map((p) => [p.id, p]));
	let current = newManagerId;
	const visited = new Set<string>();
	while (current) {
		if (current === personId) {
			return true;
		}
		if (visited.has(current)) {
			return false;
		}
		visited.add(current);
		const person = personMap.get(current);
		current = person?.managerId ?? "";
	}
	return false;
}
