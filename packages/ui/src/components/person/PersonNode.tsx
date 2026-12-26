import { Button, LayerCard } from "@nocoo/basalt";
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

			<div
				className={cn(
					"rounded-basalt-card transition-shadow",
					selected && "ring-2 ring-basalt-link",
				)}
			>
				<LayerCard
					padding="sm"
					outlined={selected || isStarred}
					className="relative flex w-60 items-center gap-3"
				>
					{data.person.isRoot && (
						<span
							className="pointer-events-none absolute inset-x-0 top-0 h-0.5 bg-basalt-link"
							aria-hidden="true"
						/>
					)}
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
							<ul className="mt-1 space-y-1">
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
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={(event) => {
									event.stopPropagation();
									data.onToggleStar?.(data.person.id, !isStarred);
								}}
								aria-label={isStarred ? `Unstar ${data.person.name}` : `Star ${data.person.name}`}
								aria-pressed={isStarred}
								title={isStarred ? "Remove star" : "Star person"}
								className={cn(
									"nodrag nopan",
									isStarred
										? "text-basalt-warning opacity-100"
										: "text-basalt-muted-foreground opacity-0 hover:text-basalt-warning group-hover:opacity-100 focus-visible:opacity-100",
								)}
							>
								<Star
									className={cn("h-3.5 w-3.5", isStarred && "fill-current")}
									strokeWidth={1.75}
									aria-hidden="true"
								/>
							</Button>
						)}
						<div
							className="cursor-grab text-basalt-muted-foreground opacity-0 transition-opacity group-hover:opacity-100"
							aria-hidden="true"
						>
							<GripVertical className="h-3.5 w-3.5" />
						</div>
					</div>
				</LayerCard>
			</div>

			{hasChildren && data.onToggleCollapse && (
				<Button
					variant={isCollapsed ? "secondary" : "outline"}
					size="sm"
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
					className="nodrag nopan absolute -bottom-3 left-1/2 z-10 h-6 -translate-x-1/2 px-2 text-basalt-xs tabular-nums"
				>
					{isCollapsed ? (
						<>
							<ChevronDown className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
							<span>+{descendantCount}</span>
						</>
					) : (
						<ChevronUp className="h-3 w-3 shrink-0" strokeWidth={2} aria-hidden="true" />
					)}
				</Button>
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
