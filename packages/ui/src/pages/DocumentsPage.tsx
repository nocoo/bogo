import type { DocumentSummary, Tag } from "@bogo/shared";
import { Badge, Button, Input, LayerCard } from "@nocoo/basalt";
import { Banner } from "@nocoo/basalt/components/banner";
import { Empty } from "@nocoo/basalt/components/empty";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@nocoo/basalt/components/select";
import { FileText, Filter, Loader2, Plus, Trash2, X } from "@nocoo/basalt/icons";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router";
import { countActive, DocumentFilters, EMPTY_FILTERS } from "../components/DocumentFilters.js";
import { PersonAvatarCluster } from "../components/person/PersonAvatarCluster.js";
import { TagBadge } from "../components/TagBadge.js";
import { useWorkspaceContext } from "../contexts/workspace-context.js";
import { cn } from "../lib/utils.js";
import { tagModel } from "../models/tag.model.js";
import { useDocTypes } from "../viewmodels/document/use-doc-types.js";
import { useDocuments } from "../viewmodels/document/use-documents.js";
import { usePersonList } from "../viewmodels/person/use-person-list.js";

export function DocumentsPage() {
	const { workspaceId } = useWorkspaceContext();
	const wid = workspaceId ?? "";
	const vm = useDocuments();
	const docTypesVm = useDocTypes();
	const personListVM = usePersonList();
	const { data: allTags } = useQuery(tagModel.queryOptions(wid, "document"));
	const [showCreate, setShowCreate] = useState(false);
	const [filters, setFilters] = useState(EMPTY_FILTERS);
	const [filtersOpen, setFiltersOpen] = useState(false);

	const activeFilterCount = useMemo(() => countActive(filters), [filters]);

	const filteredDocs = useMemo(() => applyFilters(vm.documents, filters), [vm.documents, filters]);
	const personsById = useMemo(
		() => new Map(personListVM.persons.map((p) => [p.id, p])),
		[personListVM.persons],
	);

	if (!workspaceId) {
		return (
			<div className="flex items-center justify-center py-12 text-basalt-muted-foreground">
				Select a workspace to manage documents
			</div>
		);
	}

	if (vm.isLoading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-6 w-6 animate-spin text-basalt-muted-foreground" />
			</div>
		);
	}

	if (vm.error) {
		return (
			<Banner
				tone="danger"
				role="alert"
				title="Failed to load documents"
				description={vm.error.message}
			/>
		);
	}

	const hasActiveFilters = activeFilterCount > 0;

	return (
		<div className="space-y-4">
			<PageHeader
				title="Documents"
				description="Notes, conversations, proposals, and the decisions worth keeping."
				actions={
					<>
						<Button
							variant="outline"
							onClick={() => setFiltersOpen((o) => !o)}
							className={cn(filtersOpen && "bg-basalt-selected text-basalt-selected-foreground")}
							aria-label="Filter documents"
							aria-pressed={filtersOpen}
							aria-expanded={filtersOpen}
							aria-controls="document-filters-panel"
						>
							<Filter className="h-4 w-4" />
							Filters
							{activeFilterCount > 0 && (
								<Badge tone="info" className="ml-1">
									{activeFilterCount}
								</Badge>
							)}
						</Button>
						<Button
							onClick={() => setShowCreate(true)}
							disabled={showCreate}
							aria-label="Create document"
						>
							<Plus className="h-4 w-4" />
							New Document
						</Button>
					</>
				}
			/>

			{showCreate && (
				<CreateDocumentForm
					onSubmit={(title, typeId) => {
						vm.create({ title, content: "", personIds: [], typeId });
						setShowCreate(false);
					}}
					onCancel={() => setShowCreate(false)}
					isCreating={vm.isCreating}
					docTypes={docTypesVm.types}
				/>
			)}

			{filtersOpen && (
				<DocumentFilters
					value={filters}
					onChange={setFilters}
					docTypes={docTypesVm.types}
					allTags={(allTags ?? []) as Tag[]}
					allPersons={personListVM.persons}
				/>
			)}

			{filteredDocs.length === 0 && !showCreate && (
				<Empty
					icon={<FileText />}
					title={hasActiveFilters ? "No matching documents" : "No documents yet"}
					description={
						hasActiveFilters
							? "No documents match your filters."
							: "Create your first note, decision, or conversation."
					}
				/>
			)}

			<div className="space-y-3">
				{filteredDocs.map((doc) => (
					<DocumentRow
						key={doc.id}
						doc={doc}
						typeName={docTypesVm.types.find((t) => t.id === doc.typeId)?.name ?? null}
						typeColor={docTypesVm.types.find((t) => t.id === doc.typeId)?.color ?? null}
						people={(doc.personIds ?? [])
							.map((id) => personsById.get(id))
							.filter((p): p is NonNullable<typeof p> => Boolean(p))}
						onRemove={vm.remove}
						isRemoving={vm.isRemoving}
					/>
				))}
			</div>
		</div>
	);
}

/**
 * Client-side filtering for the document list. The list payload already
 * carries everything we need (title, eventDate, typeId, tags, personIds);
 * this avoids a server round-trip for each filter change.
 */
export function applyFilters(docs: DocumentSummary[], f: typeof EMPTY_FILTERS): DocumentSummary[] {
	const kw = f.keyword.trim().toLowerCase();
	return docs.filter((d) => {
		if (kw && !d.title.toLowerCase().includes(kw)) return false;

		if (f.typeId === "none") {
			if (d.typeId !== null) return false;
		} else if (f.typeId !== "all") {
			if (d.typeId !== f.typeId) return false;
		}

		if (f.dateFrom && (!d.eventDate || d.eventDate < f.dateFrom)) return false;
		if (f.dateTo && (!d.eventDate || d.eventDate > f.dateTo)) return false;

		if (f.tagIds.length > 0) {
			const docTagIds = new Set(d.tags.map((t) => t.id));
			if (!f.tagIds.every((id) => docTagIds.has(id))) return false;
		}

		if (f.personIds.length > 0) {
			const docPersonIds = new Set(d.personIds ?? []);
			if (!f.personIds.every((id) => docPersonIds.has(id))) return false;
		}

		return true;
	});
}

function CreateDocumentForm({
	onSubmit,
	onCancel,
	isCreating,
	docTypes,
}: {
	onSubmit: (title: string, typeId?: string | null) => void;
	onCancel: () => void;
	isCreating: boolean;
	docTypes: { id: string; name: string; color: string | null }[];
}) {
	const [title, setTitle] = useState("");
	const [typeId, setTypeId] = useState<string>("");

	const handleSubmit = useCallback(() => {
		const trimmed = title.trim();
		if (!trimmed) {
			return;
		}
		onSubmit(trimmed, typeId || null);
	}, [title, typeId, onSubmit]);

	return (
		<LayerCard className="space-y-3">
			<div className="flex items-center justify-between">
				<span className="text-sm font-medium text-basalt-foreground">New Document</span>
				<Button
					variant="ghost"
					size="icon"
					onClick={onCancel}
					className="h-7 w-7 text-basalt-muted-foreground hover:text-basalt-foreground"
					aria-label="Cancel create"
				>
					<X className="h-4 w-4" />
				</Button>
			</div>
			<div>
				<label htmlFor="doc-title" className="text-xs text-basalt-muted-foreground">
					Title
				</label>
				<Input
					id="doc-title"
					type="text"
					value={title}
					onChange={(e) => setTitle(e.target.value)}
					placeholder="Document title"
					className="mt-1 w-full"
					autoFocus={true}
				/>
			</div>
			{docTypes.length > 0 && (
				<div>
					<label htmlFor="doc-type-select" className="text-xs text-basalt-muted-foreground">
						Type
					</label>
					<Select
						value={typeId === "" ? "\u0000" : typeId}
						onValueChange={(value) => setTypeId(value === "\u0000" ? "" : value)}
					>
						<SelectTrigger id="doc-type-select" className="mt-1 w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value={"\u0000"}>None</SelectItem>
							{docTypes.map((dt) => (
								<SelectItem key={dt.id} value={dt.id}>
									{dt.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			)}
			<div className="flex items-center gap-2">
				<Button
					onClick={handleSubmit}
					disabled={!title.trim() || isCreating}
					loading={isCreating}
					size="sm"
				>
					<Plus className="h-3 w-3" strokeWidth={2} />
					{isCreating ? "Creating..." : "Create"}
				</Button>
				<Button variant="ghost" size="sm" onClick={onCancel}>
					Cancel
				</Button>
			</div>
		</LayerCard>
	);
}

function DocumentRow({
	doc,
	typeName,
	typeColor,
	people,
	onRemove,
	isRemoving,
}: {
	doc: DocumentSummary;
	typeName: string | null;
	typeColor: string | null;
	people: { id: string; name: string; avatarUrl?: string | null }[];
	onRemove: (id: string) => void;
	isRemoving: boolean;
}) {
	return (
		<LayerCard className="group transition-shadow hover:ring-1 hover:ring-basalt-border">
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 sm:flex">
				<Link
					to={`/documents/${doc.id}`}
					className="flex flex-1 items-center gap-3 min-w-0"
					aria-label={`Open ${doc.title}`}
				>
					<div
						className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-link/10 text-basalt-link"
						aria-hidden="true"
					>
						<FileText className="h-4 w-4" />
					</div>
					<div className="flex-1 min-w-0 space-y-1.5">
						<h3 className="text-sm font-semibold text-basalt-foreground line-clamp-2 leading-snug">
							{doc.title}
						</h3>
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-basalt-muted-foreground">
							{typeName && (
								<span className="inline-flex items-center gap-1.5">
									<span
										className="inline-block h-2 w-2 rounded-full"
										style={{ backgroundColor: typeColor ?? "currentColor" }}
										aria-hidden="true"
									/>
									{typeName}
								</span>
							)}
							{doc.eventDate && (
								<span className="inline-flex items-center gap-1">{doc.eventDate}</span>
							)}
							<span className="inline-flex items-center gap-1">v{doc.version}</span>
							{doc.tags.length > 0 && (
								<span className="flex items-center gap-1.5 flex-wrap">
									{doc.tags.map((tag) => (
										<TagBadge key={tag.id} name={tag.name} color={tag.color} size="sm" />
									))}
								</span>
							)}
						</div>
					</div>
				</Link>
				{people.length > 0 && (
					<span className="col-start-1 row-start-2 shrink-0 pl-12 sm:pl-0">
						<span className="sr-only">People on {doc.title}</span>
						<PersonAvatarCluster people={people} max={4} size="sm" />
					</span>
				)}
				<Button
					variant="ghost"
					size="icon"
					onClick={() => onRemove(doc.id)}
					disabled={isRemoving}
					className="col-start-2 row-start-1 h-8 w-8 shrink-0 text-basalt-muted-foreground hover:text-basalt-danger sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
					aria-label={`Delete ${doc.title}`}
				>
					{isRemoving ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<Trash2 className="h-4 w-4" strokeWidth={1.5} />
					)}
				</Button>
			</div>
		</LayerCard>
	);
}
