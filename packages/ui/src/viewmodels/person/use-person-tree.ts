import type { Person, UpdatePersonInput } from "@bogo/shared";
import { useCallback, useMemo, useState } from "react";
import {
	buildChildrenMap,
	type ChartFieldRow,
	computeCollapseAllIds,
	computeTreeLayout,
	findDropTarget,
	type PersonEdge,
	type PersonNode,
	wouldCreateCycle,
} from "./person-tree-layout.js";
import { usePersonList } from "./use-person-list.js";

export interface PersonTreeVM {
	nodes: PersonNode[];
	edges: PersonEdge[];
	persons: Person[];
	isLoading: boolean;
	error: Error | null;

	selectedPersonId: string | null;
	selectPerson: (id: string | null) => void;

	collapsedIds: ReadonlySet<string>;
	collapseStarred: boolean;
	setCollapseStarred: (value: boolean) => void;
	toggleCollapse: (id: string) => void;
	expandAll: () => void;
	collapseAll: () => void;
	hasCollapsedNodes: boolean;
	hasCollapsibleNodes: boolean;
	starredCount: number;
	toggleStar: (id: string, nextStarred: boolean) => void;

	handleDrop: (draggedId: string, dropPosition: { x: number; y: number }) => void;
	dropError: string | null;
	clearDropError: () => void;

	create: (name: string, managerId: string | null) => void;
	update: (id: string, fields: UpdatePersonInput) => void;
	move: (id: string, newManagerId: string | null) => void;
	remove: (id: string) => void;

	isCreating: boolean;
	isMoving: boolean;
	isRemoving: boolean;
	mutationError: Error | null;
	clearMutationError: () => void;
}

export function usePersonTree(fieldsByPerson?: Map<string, ChartFieldRow[]>): PersonTreeVM {
	const vm = usePersonList();
	const [selectedPersonId, setSelectedPersonId] = useState<string | null>(null);
	const [dropError, setDropError] = useState<string | null>(null);
	const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() => new Set());
	const [collapseStarred, setCollapseStarred] = useState(false);

	const toggleCollapse = useCallback((id: string) => {
		setCollapsedIds((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}, []);

	const expandAll = useCallback(() => {
		setCollapsedIds(new Set());
	}, []);

	const collapseAll = useCallback(() => {
		setCollapsedIds(computeCollapseAllIds(vm.persons, collapseStarred));
	}, [vm.persons, collapseStarred]);

	const toggleStar = useCallback(
		(id: string, nextStarred: boolean) => {
			vm.update(id, { isStarred: nextStarred });
		},
		[vm],
	);

	const { nodes, edges } = useMemo(
		() =>
			computeTreeLayout(vm.persons, fieldsByPerson, {
				collapsedIds,
				onToggleCollapse: toggleCollapse,
				onToggleStar: toggleStar,
			}),
		[vm.persons, fieldsByPerson, collapsedIds, toggleCollapse, toggleStar],
	);

	const visibleIds = useMemo(() => new Set(nodes.map((n) => n.id)), [nodes]);
	const activeSelectedPersonId =
		selectedPersonId && visibleIds.has(selectedPersonId) ? selectedPersonId : null;

	const hasCollapsibleNodes = useMemo(() => buildChildrenMap(vm.persons).size > 0, [vm.persons]);

	const starredCount = useMemo(() => vm.persons.filter((p) => p.isStarred).length, [vm.persons]);

	const handleDrop = useCallback(
		(draggedId: string, dropPosition: { x: number; y: number }) => {
			setDropError(null);

			const person = vm.persons.find((p) => p.id === draggedId);
			if (!person) {
				return;
			}
			if (person.isRoot) {
				setDropError("Cannot move the root node");
				return;
			}

			const targetId = findDropTarget(draggedId, dropPosition, nodes);
			if (!targetId) {
				return;
			}
			if (targetId === person.managerId) {
				return;
			}

			if (wouldCreateCycle(draggedId, targetId, vm.persons)) {
				setDropError("Cannot move: would create a cycle");
				return;
			}

			vm.move(draggedId, targetId);
		},
		[vm, nodes],
	);

	const selectPerson = useCallback((id: string | null) => setSelectedPersonId(id), []);
	const clearDropError = useCallback(() => setDropError(null), []);

	return {
		nodes,
		edges,
		persons: vm.persons,
		isLoading: vm.isLoading,
		error: vm.error,
		selectedPersonId: activeSelectedPersonId,
		selectPerson,
		collapsedIds,
		collapseStarred,
		setCollapseStarred,
		toggleCollapse,
		expandAll,
		collapseAll,
		hasCollapsedNodes: collapsedIds.size > 0,
		hasCollapsibleNodes,
		starredCount,
		toggleStar,
		handleDrop,
		dropError,
		clearDropError,
		create: vm.create,
		update: vm.update,
		move: vm.move,
		remove: vm.remove,
		isCreating: vm.isCreating,
		isMoving: vm.isMoving,
		isRemoving: vm.isRemoving,
		mutationError: vm.mutationError,
		clearMutationError: vm.clearMutationError,
	};
}
