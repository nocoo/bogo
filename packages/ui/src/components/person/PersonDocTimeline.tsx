import type { Document } from "@bogo/shared";
import { Button, LayerCard } from "@nocoo/basalt";
import { Loader2, X } from "@nocoo/basalt/icons";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { useNavigate } from "react-router";
import { useWorkspaceContext } from "@/contexts/workspace-context.js";
import { personModel } from "@/models/person.model.js";
import { useDocTypes } from "@/viewmodels/document/use-doc-types.js";
import { TagBadge } from "../TagBadge.js";

export function PersonDocTimeline({
	personId,
	onClose,
}: {
	personId: string;
	onClose: () => void;
}) {
	const { workspaceId } = useWorkspaceContext();
	const wid = workspaceId ?? "";
	const navigate = useNavigate();

	const { data: documents, isLoading } = useQuery(personModel.documentsQueryOptions(wid, personId));
	const docTypesVm = useDocTypes();

	const typeById = useMemo(() => {
		const map = new Map<string, { name: string; color: string | null }>();
		for (const t of docTypesVm.types) map.set(t.id, { name: t.name, color: t.color ?? null });
		return map;
	}, [docTypesVm.types]);

	const { undated, dated } = useMemo(() => {
		if (!documents) {
			return { undated: [] as Document[], dated: [] as Document[] };
		}
		const undated: Document[] = [];
		const dated: Document[] = [];
		for (const doc of documents) {
			if (doc.eventDate) {
				dated.push(doc);
			} else {
				undated.push(doc);
			}
		}
		return { undated, dated };
	}, [documents]);

	return (
		<LayerCard
			data-slot="person-doc-timeline"
			className="pointer-events-auto flex w-full shrink-0 flex-col p-4 shadow-basalt-floating sm:w-72 lg:max-h-full"
		>
			<div className="mb-4 flex shrink-0 items-center justify-between">
				<h3 className="text-basalt-base font-semibold text-basalt-foreground">Documents</h3>
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={onClose}
					className="text-basalt-muted-foreground hover:text-basalt-foreground"
					aria-label="Close timeline"
				>
					<X className="size-basalt-icon" />
				</Button>
			</div>

			<div className="min-h-0 flex-1 max-h-[480px] overflow-y-auto -mr-2 pr-2">
				{isLoading && (
					<div className="flex justify-center py-6">
						<Loader2 className="h-4 w-4 animate-spin text-basalt-muted-foreground" />
					</div>
				)}

				{!isLoading && documents?.length === 0 && (
					<p className="text-sm text-basalt-muted-foreground text-center py-6">No documents</p>
				)}

				{!isLoading && documents && documents.length > 0 && (
					<div className="space-y-2">
						{undated.length > 0 && (
							<div className="space-y-2">
								<SectionLabel label="No date" />
								{undated.map((doc) => (
									<DocCard
										key={doc.id}
										doc={doc}
										type={doc.typeId ? typeById.get(doc.typeId) : undefined}
										onClick={() => navigate(`/documents/${doc.id}`)}
									/>
								))}
							</div>
						)}

						{dated.length > 0 && (
							<div className="space-y-2">
								{dated.map((doc, i) => (
									<div key={doc.id} className="space-y-2">
										{(i === 0 || dated[i - 1].eventDate !== doc.eventDate) && (
											<SectionLabel label={doc.eventDate ?? ""} />
										)}
										<DocCard
											doc={doc}
											type={doc.typeId ? typeById.get(doc.typeId) : undefined}
											onClick={() => navigate(`/documents/${doc.id}`)}
										/>
									</div>
								))}
							</div>
						)}
					</div>
				)}
			</div>
		</LayerCard>
	);
}

function SectionLabel({ label }: { label: string }) {
	return (
		<div className="text-basalt-xs font-medium uppercase tracking-wider text-basalt-muted-foreground pt-1">
			{label}
		</div>
	);
}

function DocCard({
	doc,
	type,
	onClick,
}: {
	doc: Document;
	type?: { name: string; color: string | null };
	onClick: () => void;
}) {
	return (
		<button
			type="button"
			onClick={onClick}
			className="group w-full text-left rounded-basalt-md border border-basalt-border bg-basalt-control px-3 py-2.5 hover:border-basalt-link/40 hover:bg-basalt-hover transition-colors space-y-1.5"
		>
			<h4 className="text-basalt-base font-medium text-basalt-foreground line-clamp-2 leading-snug group-hover:text-basalt-link transition-colors">
				{doc.title}
			</h4>
			<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-basalt-xs text-basalt-muted-foreground">
				{type && (
					<span className="inline-flex items-center gap-1">
						<span
							className="inline-block h-1.5 w-1.5 rounded-full"
							style={{ backgroundColor: type.color ?? "currentColor" }}
							aria-hidden="true"
						/>
						{type.name}
					</span>
				)}
				<span>v{doc.version}</span>
				{doc.tags.length > 0 && (
					<span className="flex items-center gap-1 flex-wrap">
						{doc.tags.map((tag) => (
							<TagBadge key={tag.id} name={tag.name} color={tag.color} size="sm" />
						))}
					</span>
				)}
			</div>
		</button>
	);
}
