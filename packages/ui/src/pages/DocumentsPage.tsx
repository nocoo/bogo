import type { DocumentSummary, Tag } from "@bogo/shared";
import { Badge, Button, Input, LayerCard, Skeleton } from "@nocoo/basalt";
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
import {
	ArrowUpDown,
	Calendar,
	FileText,
	Filter,
	Loader2,
	Plus,
	Search,
	Trash2,
	X,
} from "@nocoo/basalt/icons";
import { useQuery } from "@tanstack/react-query";
import { useCallback, useMemo, useState } from "react";
import { Link } from "react-router";
import {
	countActive,
	countAdvancedActive,
	DocumentFilters,
	EMPTY_FILTERS,
} from "../components/DocumentFilters.js";
import { PersonAvatarCluster } from "../components/person/PersonAvatarCluster.js";
import { TagBadge } from "../components/TagBadge.js";
import { useWorkspaceContext } from "../contexts/workspace-context.js";
import { formatRelativeTime } from "../lib/format-relative.js";
import { cn } from "../lib/utils.js";
import { tagModel } from "../models/tag.model.js";
import { useDocTypes } from "../viewmodels/document/use-doc-types.js";
import { useDocuments } from "../viewmodels/document/use-documents.js";
import { usePersonList } from "../viewmodels/person/use-person-list.js";
import { useWorkspaceList } from "../viewmodels/workspace/use-workspace-list.js";

type DocumentSort = "updated" | "eventDate" | "title";

const SKELETON_ROWS = [
	{ id: "sk-1", title: "58%", meta: "34%", avatars: ["a", "b"] },
	{ id: "sk-2", title: "44%", meta: "28%", avatars: ["a"] },
	{ id: "sk-3", title: "66%", meta: "40%", avatars: ["a", "b", "c"] },
	{ id: "sk-4", title: "48%", meta: "24%", avatars: ["a"] },
	{ id: "sk-5", title: "54%", meta: "32%", avatars: ["a", "b"] },
	{ id: "sk-6", title: "40%", meta: "22%", avatars: [] },
] as const;

export function DocumentsPage() {
	const { workspaceId } = useWorkspaceContext();
	const { isLoading: workspacesLoading } = useWorkspaceList();
	const wid = workspaceId ?? "";
	const vm = useDocuments();
	const docTypesVm = useDocTypes();
	const personListVM = usePersonList();
	const { data: allTags } = useQuery(tagModel.queryOptions(wid, "document"));
	const [showCreate, setShowCreate] = useState(false);
	const [filters, setFilters] = useState(EMPTY_FILTERS);
	const [filtersOpen, setFiltersOpen] = useState(false);
	const [sortBy, setSortBy] = useState<DocumentSort>("updated");

	const activeFilterCount = useMemo(() => countActive(filters), [filters]);
	const advancedFilterCount = useMemo(() => countAdvancedActive(filters), [filters]);

	const filteredDocs = useMemo(() => {
		const matched = applyFilters(vm.documents, filters);
		return sortDocuments(matched, sortBy);
	}, [vm.documents, filters, sortBy]);

	const docTypesById = useMemo(
		() => new Map(docTypesVm.types.map((t) => [t.id, t])),
		[docTypesVm.types],
	);
	const personsById = useMemo(
		() => new Map(personListVM.persons.map((p) => [p.id, p])),
		[personListVM.persons],
	);

	if (!workspaceId && !workspacesLoading) {
		return (
			<div className="flex items-center justify-center py-12 text-basalt-muted-foreground">
				Select a workspace to manage documents
			</div>
		);
	}

	const isLoading = !workspaceId || vm.isLoading;
	const hasActiveFilters = activeFilterCount > 0;

	return (
		<div className="space-y-4">
			<PageHeader
				title="Documents"
				description="Notes, conversations, proposals, and the decisions worth keeping."
				actions={
					<Button
						onClick={() => setShowCreate(true)}
						disabled={showCreate || isLoading}
						aria-label="Create document"
					>
						<Plus className="h-4 w-4" strokeWidth={1.5} />
						New Document
					</Button>
				}
				filters={
					<div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center">
						<div className="relative min-w-0 flex-1 sm:max-w-sm">
							<Search
								className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-basalt-muted-foreground"
								strokeWidth={1.5}
								aria-hidden="true"
							/>
							<Input
								type="text"
								value={filters.keyword}
								onChange={(e) => setFilters((prev) => ({ ...prev, keyword: e.target.value }))}
								placeholder="Search documents…"
								className="w-full pl-9 pr-8"
								aria-label="Search documents"
								disabled={isLoading}
							/>
							{filters.keyword && (
								<button
									type="button"
									onClick={() => setFilters((prev) => ({ ...prev, keyword: "" }))}
									className="absolute top-1/2 right-2 -translate-y-1/2 rounded-basalt-sm p-1 text-basalt-muted-foreground hover:text-basalt-foreground"
									aria-label="Clear search"
								>
									<X className="h-3.5 w-3.5" />
								</button>
							)}
						</div>

						<div className="flex flex-wrap items-center gap-2 sm:ml-auto">
							<Select
								value={sortBy}
								onValueChange={(value) => setSortBy(value as DocumentSort)}
								disabled={isLoading}
							>
								<SelectTrigger className="w-48" aria-label="Sort documents">
									<span className="inline-flex min-w-0 items-center gap-1.5 truncate">
										<ArrowUpDown
											className="h-3.5 w-3.5 shrink-0 text-basalt-muted-foreground"
											strokeWidth={1.5}
											aria-hidden="true"
										/>
										<SelectValue />
									</span>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="updated">Recently updated</SelectItem>
									<SelectItem value="eventDate">Event date</SelectItem>
									<SelectItem value="title">Title (A–Z)</SelectItem>
								</SelectContent>
							</Select>

							<Button
								variant="outline"
								onClick={() => setFiltersOpen((o) => !o)}
								disabled={isLoading}
								className={cn(filtersOpen && "bg-basalt-selected text-basalt-selected-foreground")}
								aria-label="Filter documents"
								aria-pressed={filtersOpen}
								aria-expanded={filtersOpen}
								aria-controls="document-filters-panel"
							>
								<Filter className="h-4 w-4" strokeWidth={1.5} />
								Filters
								{advancedFilterCount > 0 && (
									<Badge tone="info" className="ml-1 tabular-nums">
										{advancedFilterCount}
									</Badge>
								)}
							</Button>
						</div>
					</div>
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

			{filtersOpen && !isLoading && (
				<DocumentFilters
					value={filters}
					onChange={setFilters}
					docTypes={docTypesVm.types}
					allTags={(allTags ?? []) as Tag[]}
					allPersons={personListVM.persons}
				/>
			)}

			{isLoading ? (
				<DocumentsListSkeleton />
			) : vm.error ? (
				<Banner
					tone="danger"
					role="alert"
					title="Failed to load documents"
					description={vm.error.message}
				/>
			) : filteredDocs.length === 0 && !showCreate ? (
				<Empty
					icon={<FileText />}
					title={hasActiveFilters ? "No matching documents" : "No documents yet"}
					description={
						hasActiveFilters
							? "No documents match your current search or filters."
							: "Create your first note, decision, or conversation."
					}
					action={
						hasActiveFilters ? (
							<Button variant="outline" size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
								Clear filters
							</Button>
						) : (
							<Button size="sm" onClick={() => setShowCreate(true)}>
								<Plus className="h-4 w-4" strokeWidth={1.5} />
								New Document
							</Button>
						)
					}
				/>
			) : filteredDocs.length > 0 ? (
				<div className="space-y-2">
					{hasActiveFilters && (
						<div className="flex items-center justify-between gap-2 text-basalt-sm text-basalt-muted-foreground tabular-nums">
							<span>
								Showing {filteredDocs.length} of {vm.documents.length} documents
							</span>
							<Button
								variant="ghost"
								size="sm"
								onClick={() => setFilters(EMPTY_FILTERS)}
								className="h-7 px-2 text-basalt-sm text-basalt-muted-foreground hover:text-basalt-foreground"
							>
								Clear all
							</Button>
						</div>
					)}

					<LayerCard padding="none">
						<ul className="divide-y divide-basalt-border/60">
							{filteredDocs.map((doc) => {
								const docType = doc.typeId ? docTypesById.get(doc.typeId) : undefined;
								return (
									<DocumentRow
										key={doc.id}
										doc={doc}
										typeName={docType?.name ?? null}
										typeColor={docType?.color ?? null}
										people={(doc.personIds ?? [])
											.map((id) => personsById.get(id))
											.filter((p): p is NonNullable<typeof p> => Boolean(p))}
										onRemove={vm.remove}
										isRemoving={vm.isRemoving}
									/>
								);
							})}
						</ul>
					</LayerCard>
				</div>
			) : null}
		</div>
	);
}

function DocumentsListSkeleton() {
	return (
		<LayerCard
			padding="none"
			role="status"
			aria-busy="true"
			aria-label="Loading documents"
			data-slot="documents-skeleton"
		>
			<ul className="divide-y divide-basalt-border/60">
				{SKELETON_ROWS.map((row) => (
					<li key={row.id} className="flex items-center gap-3 px-4 py-3.5">
						<Skeleton
							variant="block"
							width={36}
							height={36}
							className="shrink-0 rounded-basalt-md"
						/>
						<div className="min-w-0 flex-1 space-y-2">
							<Skeleton variant="line" width={row.title} height={15} />
							<div className="flex items-center gap-3">
								<Skeleton variant="line" width={row.meta} height={11} />
								<Skeleton variant="line" width={48} height={16} className="rounded-basalt-full" />
							</div>
						</div>
						<div className="hidden shrink-0 items-center gap-4 sm:flex">
							{row.avatars.length > 0 && (
								<div className="flex -space-x-1.5">
									{row.avatars.map((slot) => (
										<Skeleton
											key={`${row.id}-${slot}`}
											variant="circle"
											width={24}
											height={24}
											className="ring-2 ring-basalt-secondary"
										/>
									))}
								</div>
							)}
							<Skeleton variant="line" width={52} height={12} />
						</div>
					</li>
				))}
			</ul>
		</LayerCard>
	);
}

function sortDocuments(docs: DocumentSummary[], sortBy: DocumentSort): DocumentSummary[] {
	if (sortBy === "updated") {
		return [...docs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
	}
	if (sortBy === "eventDate") {
		return [...docs].sort((a, b) => {
			if (a.eventDate && b.eventDate) {
				const cmp = b.eventDate.localeCompare(a.eventDate);
				if (cmp !== 0) return cmp;
			} else if (a.eventDate) {
				return -1;
			} else if (b.eventDate) {
				return 1;
			}
			return b.updatedAt.localeCompare(a.updatedAt);
		});
	}
	return [...docs].sort((a, b) => a.title.localeCompare(b.title));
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
				<span className="text-basalt-base font-medium text-basalt-foreground">New Document</span>
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={onCancel}
					className="text-basalt-muted-foreground hover:text-basalt-foreground"
					aria-label="Cancel create"
				>
					<X className="size-basalt-icon" />
				</Button>
			</div>
			<div
				className={cn("grid gap-3", docTypes.length > 0 && "sm:grid-cols-[minmax(0,1fr)_220px]")}
			>
				<div>
					<label htmlFor="doc-title" className="text-basalt-sm text-basalt-muted-foreground">
						Title
					</label>
					<Input
						id="doc-title"
						type="text"
						value={title}
						onChange={(e) => setTitle(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								e.preventDefault();
								handleSubmit();
							} else if (e.key === "Escape") {
								onCancel();
							}
						}}
						placeholder="Document title"
						className="mt-1 w-full"
						autoFocus={true}
					/>
				</div>
				{docTypes.length > 0 && (
					<div>
						<label
							htmlFor="doc-type-select"
							className="text-basalt-sm text-basalt-muted-foreground"
						>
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
			</div>
			<div className="flex items-center gap-2">
				<Button
					onClick={handleSubmit}
					disabled={!title.trim() || isCreating}
					loading={isCreating}
					size="sm"
				>
					<Plus className="h-3.5 w-3.5" strokeWidth={2} />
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
	const updatedLabel = formatRelativeTime(doc.updatedAt);

	return (
		<li className="group transition-colors hover:bg-basalt-hover">
			<div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3.5 sm:flex">
				<Link
					to={`/documents/${doc.id}`}
					className="flex min-w-0 flex-1 items-center gap-3"
					aria-label={`Open ${doc.title}`}
				>
					<div
						className="flex h-9 w-9 shrink-0 items-center justify-center rounded-basalt-md bg-basalt-link/10 text-basalt-link"
						aria-hidden="true"
					>
						<FileText className="h-4 w-4" strokeWidth={1.5} />
					</div>
					<div className="min-w-0 flex-1 space-y-1">
						<h3 className="line-clamp-1 text-basalt-base font-medium leading-snug text-basalt-foreground transition-colors group-hover:text-basalt-link">
							{doc.title}
						</h3>
						<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-basalt-sm text-basalt-muted-foreground tabular-nums">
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
								<span className="inline-flex items-center gap-1">
									<Calendar className="h-3 w-3 shrink-0" strokeWidth={1.5} aria-hidden="true" />
									{doc.eventDate}
								</span>
							)}
							<span>v{doc.version}</span>
							{updatedLabel && <span className="sm:hidden">Updated {updatedLabel}</span>}
							{doc.tags.length > 0 && (
								<span className="flex flex-wrap items-center gap-1">
									{doc.tags.map((tag) => (
										<TagBadge key={tag.id} name={tag.name} color={tag.color} size="sm" />
									))}
								</span>
							)}
						</div>
					</div>
				</Link>

				<div className="col-start-1 row-start-2 flex shrink-0 items-center gap-4 pl-12 sm:pl-0">
					{people.length > 0 && (
						<span>
							<span className="sr-only">People on {doc.title}</span>
							<PersonAvatarCluster people={people} max={4} size="sm" />
						</span>
					)}
					{updatedLabel && (
						<time
							dateTime={doc.updatedAt}
							title={`Updated ${new Date(doc.updatedAt).toLocaleString()}`}
							className="hidden w-16 text-right text-basalt-sm text-basalt-muted-foreground tabular-nums sm:inline-block"
						>
							{updatedLabel}
						</time>
					)}
				</div>

				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => onRemove(doc.id)}
					disabled={isRemoving}
					className="col-start-2 row-start-1 shrink-0 text-basalt-muted-foreground hover:text-basalt-danger sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
					aria-label={`Delete ${doc.title}`}
				>
					{isRemoving ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						<Trash2 className="h-4 w-4" strokeWidth={1.5} />
					)}
				</Button>
			</div>
		</li>
	);
}
