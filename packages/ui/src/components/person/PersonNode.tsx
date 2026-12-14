import { LayerCard } from "@nocoo/basalt";
import { ChevronDown, ChevronUp, GripVertical, Star } from "@nocoo/basalt/icons";
import { Handle, type NodeProps, Position } from "@xyflow/react";
import { memo } from "react";
import { PersonAvatar } from "@/components/person/PersonAvatar";
import { PersonHover } from "@/components/person/PersonHover";
import { TagBadge } from "@/components/TagBadge.js";
import { cn } from "@/lib/utils";
import type { PersonNodeData } from "@/viewmodels/person/person-tree-layout.js";

export const PersonNode = memo(function PersonNode({
	data,
	selected,
}: NodeProps & { data: PersonNodeData }) {
	const handleTone = selected ? "!bg-basalt-link" : "!bg-basalt-chart-8";
	const isStarred = Boolean(data.person.isStarred);
	const descendantCount = data.descendantCount ?? 0;
	const hasChildren = descendantCount > 0;
	const isCollapsed = Boolean(data.isCollapsed);

	return (
		<div className="group relative">
			<Handle
				type="target"
				position={Position.Top}
				className={cn("!h-2 !w-2 !border-2 !border-basalt-secondary", handleTone)}
			/>

			<LayerCard
				className={cn(
					"flex w-[240px] items-center gap-3 px-4 py-3 transition-shadow",
					data.person.isRoot && "border-t-2 border-t-basalt-link/70",
					selected
						? "ring-2 ring-basalt-link shadow-basalt-floating"
						: isStarred
							? "ring-1 ring-amber-500/45 hover:ring-basalt-link/55"
							: "hover:ring-1 hover:ring-basalt-link/45",
				)}
			>
				<PersonHover personId={data.person.id}>
					<PersonAvatar name={data.person.name} avatarUrl={data.person.avatarUrl} size="lg" />
				</PersonHover>

				<div className="min-w-0 flex-1">
					<p className="truncate text-basalt-base font-medium text-basalt-foreground">
						{data.person.name}
					</p>
					{data.person.title && (
						<p className="truncate text-basalt-sm text-basalt-muted-foreground">
							{data.person.title}
						</p>
					)}
					{data.person.tags.length > 0 && (
						<div className="mt-1 flex flex-wrap gap-1">
							{data.person.tags.map((tag) => (
								<TagBadge key={tag.id} name={tag.name} color={tag.color} size="sm" />
							))}
						</div>
					)}
					{data.fields.length > 0 && (
						<ul className="mt-1 space-y-0.5">
							{data.fields.map((f) => (
								<li
									key={f.fieldDefId}
									className="truncate text-basalt-xs text-basalt-muted-foreground"
								>
									<span className="text-basalt-foreground/75">{f.name}:</span>{" "}
									{f.value || <span className="italic opacity-60">—</span>}
								</li>
							))}
						</ul>
					)}
				</div>

				<div className="flex shrink-0 flex-col items-center gap-1">
					{data.onToggleStar && (
						<button
							type="button"
							onClick={(event) => {
								event.stopPropagation();
								data.onToggleStar?.(data.person.id, !isStarred);
							}}
							aria-label={isStarred ? `Unstar ${data.person.name}` : `Star ${data.person.name}`}
							aria-pressed={isStarred}
							title={isStarred ? "Remove star" : "Star person"}
							className={cn(
								"nodrag nopan inline-flex h-6 w-6 items-center justify-center rounded-basalt-sm transition-all",
								isStarred
									? "text-amber-500 opacity-100 hover:bg-amber-500/10 dark:text-amber-400"
									: "text-basalt-muted-foreground opacity-0 hover:bg-basalt-hover hover:text-amber-500 group-hover:opacity-100 focus-visible:opacity-100",
							)}
						>
							<Star
								className={cn("h-3.5 w-3.5", isStarred && "fill-current")}
								strokeWidth={1.75}
								aria-hidden="true"
							/>
						</button>
					)}
					<div
						className="cursor-grab text-basalt-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
						aria-hidden="true"
					>
						<GripVertical className="h-3.5 w-3.5" />
					</div>
				</div>
			</LayerCard>

			{hasChildren && data.onToggleCollapse && (
				<button
					type="button"
					onClick={(event) => {
						event.stopPropagation();
						data.onToggleCollapse?.(data.person.id);
					}}
					aria-label={
						isCollapsed
							? `Expand ${data.person.name} reports (${descendantCount} hidden)`
							: `Collapse ${data.person.name} reports`
					}
					aria-expanded={!isCollapsed}
					data-slot="node-collapse-toggle"
					className={cn(
						"nodrag nopan absolute -bottom-3 left-1/2 z-10 inline-flex h-5 -translate-x-1/2 items-center gap-0.5 rounded-basalt-full border px-1.5 text-basalt-xs font-medium shadow-basalt-control transition-colors tabular-nums",
						isCollapsed
							? "border-basalt-link/45 bg-basalt-selected text-basalt-selected-foreground hover:border-basalt-link"
							: "border-basalt-border bg-basalt-control text-basalt-muted-foreground opacity-90 hover:border-basalt-link/45 hover:text-basalt-foreground group-hover:opacity-100",
					)}
				>
					{isCollapsed ? (
						<>
							<ChevronDown className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
							<span>+{descendantCount}</span>
						</>
					) : (
						<ChevronUp className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
					)}
				</button>
			)}

			<Handle
				type="source"
				position={Position.Bottom}
				className={cn(
					"!h-2 !w-2 !border-2 !border-basalt-secondary",
					hasChildren && "!opacity-0",
					handleTone,
				)}
			/>
		</div>
	);
});
