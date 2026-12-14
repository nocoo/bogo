import { Button, LayerCard } from "@nocoo/basalt";
import { Banner } from "@nocoo/basalt/components/banner";
import { useTheme } from "@nocoo/basalt/providers/theme";
import { useQuery } from "@tanstack/react-query";
import {
	Background,
	BackgroundVariant,
	Controls,
	ReactFlow,
	ReactFlowProvider,
	useReactFlow,
} from "@xyflow/react";
import { useWorkspaceContext } from "@/contexts/workspace-context.js";
import { personModel } from "@/models/person.model.js";
import { useFieldDefs } from "@/viewmodels/field/use-field-defs.js";
import { useAllFieldValues, useFieldValues } from "@/viewmodels/field/use-field-values.js";
import type { ChartFieldRow } from "@/viewmodels/person/person-tree-layout.js";
import { usePersonTree } from "@/viewmodels/person/use-person-tree.js";
import "@xyflow/react/dist/style.css";
import { Loader2, Plus, X } from "@nocoo/basalt/icons";
import { useCallback, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { CreatePersonDialog, EmptyPersonState } from "./CreatePersonDialog.js";
import { EditPersonPanel } from "./EditPersonPanel.js";
import { PersonDocTimeline } from "./PersonDocTimeline.js";
import { PersonNode } from "./PersonNode.js";

const nodeTypes = { person: PersonNode };

export function getNodeCenter(nodeId: string): { x: number; y: number } | null {
	const el = document.querySelector(`[data-id="${nodeId}"]`) as HTMLElement | null;
	if (!el) {
		return null;
	}
	const rect = el.getBoundingClientRect();
	return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
}

function PersonTreeInner() {
	const { theme } = useTheme();
	const { workspaceId } = useWorkspaceContext();
	const wid = workspaceId ?? "";
	const fieldDefsVm = useFieldDefs();
	const chartDefs = useMemo(
		// The list endpoint already returns defs ordered by sortOrder, but
		// optimistic post-create cache updates can prepend a fresh def with
		// sortOrder=0 in front of existing rows, so re-sort explicitly to
		// keep chart rows stable regardless of cache mutations. Stable
		// numeric sort — no in-place mutation of the vm array.
		() =>
			fieldDefsVm.defs
				.filter((d) => d.showOnChart)
				.slice()
				.sort((a, b) => a.sortOrder - b.sortOrder),
		[fieldDefsVm.defs],
	);
	// Skip the bulk fetch when no field is opted-in — avoids a wasted
	// GET on every workspace where showOnChart hasn't been enabled.
	const allValuesVm = useAllFieldValues(chartDefs.length > 0);

	// Peek at the person list from the same query cache that usePersonTree
	// consumes below. Reading it here lets us build one row per person even
	// when they have zero saved values yet — without this, a person with no
	// custom_field_values rows would fall out of the map and the em-dash
	// placeholder wouldn't render, so the tree would jump vertically the
	// first time each person gets their first value saved.
	const personListQuery = useQuery(personModel.listQueryOptions(wid));
	const persons = personListQuery.data;

	const chartFieldsByPerson = useMemo(() => {
		if (chartDefs.length === 0 || !persons) {
			return undefined;
		}
		const result = new Map<string, ChartFieldRow[]>();
		for (const p of persons) {
			const values = allValuesVm.valuesByPerson.get(p.id) ?? [];
			const valueByDef = new Map(values.map((v) => [v.fieldDefId, v.value]));
			const rows: ChartFieldRow[] = chartDefs.map((d) => ({
				fieldDefId: d.id,
				name: d.name,
				value: valueByDef.get(d.id) ?? "",
			}));
			result.set(p.id, rows);
		}
		return result;
	}, [chartDefs, persons, allValuesVm.valuesByPerson]);

	const vm = usePersonTree(chartFieldsByPerson);
	const { screenToFlowPosition } = useReactFlow();
	const [showCreate, setShowCreate] = useState(false);
	const fieldValuesVm = useFieldValues(vm.selectedPersonId ?? "");

	const handleNodeClick = useCallback(
		(_: React.MouseEvent, node: { id: string }) => {
			vm.selectPerson(node.id);
		},
		[vm],
	);

	const handlePaneClick = useCallback(() => {
		vm.selectPerson(null);
	}, [vm]);

	const handleNodeDragStop = useCallback(
		(_: MouseEvent | TouchEvent, node: { id: string }, _nodes: unknown[]) => {
			const screenCenter = getNodeCenter(node.id);
			if (!screenCenter) {
				return;
			}
			const flowPos = screenToFlowPosition(screenCenter);
			vm.handleDrop(node.id, flowPos);
		},
		[vm, screenToFlowPosition],
	);

	const handleCreate = useCallback(
		(name: string, managerId: string) => {
			vm.create(name, managerId);
			setShowCreate(false);
		},
		[vm],
	);

	const selectedPerson = useMemo(
		() => vm.persons.find((p) => p.id === vm.selectedPersonId) ?? null,
		[vm.persons, vm.selectedPersonId],
	);

	const displayEdges = useMemo(() => {
		if (!vm.selectedPersonId) {
			return vm.edges;
		}
		return vm.edges.map((edge) => {
			const connected = edge.source === vm.selectedPersonId || edge.target === vm.selectedPersonId;
			return {
				...edge,
				zIndex: connected ? 1 : 0,
				className: cn(edge.className, connected ? "person-edge-active" : "person-edge-dimmed"),
			};
		});
	}, [vm.edges, vm.selectedPersonId]);

	const hasDottedEdges = useMemo(
		() => vm.edges.some((edge) => edge.id.startsWith("d-")),
		[vm.edges],
	);

	if (!workspaceId) {
		return (
			<div className="flex items-center justify-center h-full min-h-[400px]">
				<p className="text-sm text-basalt-muted-foreground">Select a workspace first</p>
			</div>
		);
	}

	if (vm.isLoading) {
		return (
			<div className="flex items-center justify-center h-full min-h-[400px]">
				<Loader2 className="h-6 w-6 animate-spin text-basalt-muted-foreground" />
			</div>
		);
	}

	if (vm.error) {
		return (
			<div className="p-4">
				<Banner
					tone="danger"
					role="alert"
					title="Failed to load people"
					description={vm.error.message}
				/>
			</div>
		);
	}

	if (vm.persons.length === 0) {
		return <EmptyPersonState />;
	}

	return (
		<LayerCard padding="none" className="person-tree relative h-full min-h-[500px] overflow-hidden">
			<ReactFlow
				forceColorMode={theme === "system" ? undefined : theme}
				nodes={vm.nodes}
				edges={displayEdges}
				nodeTypes={nodeTypes}
				onNodeClick={handleNodeClick}
				onPaneClick={handlePaneClick}
				onNodeDragStop={handleNodeDragStop}
				fitView={true}
				nodesDraggable={true}
				nodesConnectable={false}
				proOptions={{ hideAttribution: true }}
			>
				<Background variant={BackgroundVariant.Dots} gap={20} size={1} />
				<Controls showInteractive={false} />
			</ReactFlow>

			<div className="absolute top-4 left-4 z-10 flex items-center gap-2">
				<Button onClick={() => setShowCreate(true)} variant="outline" aria-label="Add person">
					<Plus className="h-4 w-4" />
					Add
				</Button>
				<div
					role="note"
					aria-label="Reporting line legend"
					className="hidden sm:flex items-center gap-3 rounded-basalt-widget border border-basalt-border bg-basalt-control px-2.5 py-1.5 text-basalt-xs text-basalt-muted-foreground shadow-basalt-control"
				>
					<span className="inline-flex items-center gap-1.5">
						<span className="h-0.5 w-4 rounded-full bg-basalt-chart-8" aria-hidden="true" />
						Direct
					</span>
					{hasDottedEdges && (
						<span className="inline-flex items-center gap-1.5">
							<span
								className="w-4 border-t-2 border-dashed border-basalt-chart-3"
								aria-hidden="true"
							/>
							Dotted
						</span>
					)}
				</div>
			</div>

			{showCreate && (
				<div className="absolute top-16 inset-x-4 z-20 sm:right-auto">
					<CreatePersonDialog
						persons={vm.persons}
						onSubmit={handleCreate}
						onClose={() => setShowCreate(false)}
						isCreating={vm.isCreating}
					/>
				</div>
			)}

			{selectedPerson && (
				<div
					data-slot="person-detail-panels"
					className="absolute inset-x-0 top-13 bottom-0 z-10 flex flex-col items-end gap-4 overflow-y-auto px-5 pt-3 pb-8 sm:left-auto lg:pointer-events-none lg:top-4 lg:right-5 lg:bottom-8 lg:flex-row lg:items-start lg:overflow-visible lg:p-0"
				>
					<EditPersonPanel
						person={selectedPerson}
						persons={vm.persons}
						onUpdate={vm.update}
						onMove={vm.move}
						onRemove={vm.remove}
						onClose={() => vm.selectPerson(null)}
						isRemoving={vm.isRemoving}
						fieldDefs={fieldDefsVm.defs}
						fieldValuesVm={fieldValuesVm}
					/>
					<PersonDocTimeline personId={selectedPerson.id} onClose={() => vm.selectPerson(null)} />
				</div>
			)}

			{vm.dropError && (
				<div className="absolute bottom-3 left-3 right-3 z-10">
					<Banner
						tone="danger"
						size="sm"
						role="alert"
						description={vm.dropError}
						action={
							<Banner.Action
								variant="ghost"
								onClick={() => vm.clearDropError()}
								aria-label="Dismiss error"
							>
								<X className="size-basalt-icon-sm" />
							</Banner.Action>
						}
					/>
				</div>
			)}
		</LayerCard>
	);
}

export function PersonTree() {
	return (
		<ReactFlowProvider>
			<PersonTreeInner />
		</ReactFlowProvider>
	);
}
