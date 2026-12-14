import type {
	DocumentType,
	DocumentVersionSummary,
	Person,
	UpdateDocumentInput,
} from "@bogo/shared";
import { Button, Input, LayerCard, SegmentControl, Skeleton } from "@nocoo/basalt";
import { Banner } from "@nocoo/basalt/components/banner";
import { Empty } from "@nocoo/basalt/components/empty";
import { Textarea } from "@nocoo/basalt/components/textarea";
import {
	Columns2,
	Eye,
	FileText,
	GitCompareArrows,
	PanelRight,
	Pencil,
	Save,
} from "@nocoo/basalt/icons";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatRelativeTime } from "../../lib/format-relative.js";
import { renderMarkdown } from "../../lib/markdown.js";
import { cn } from "../../lib/utils.js";
import type { DocumentVM } from "../../viewmodels/document/use-document.js";
import { PageBackLink } from "../layout/PageBackLink.js";
import { TagPicker } from "../TagPicker.js";
import { DocTypePicker } from "./DocTypePicker.js";
import { DocumentPersons } from "./DocumentPersons.js";
import { VersionDiff } from "./VersionDiff.js";

type ViewMode = "split" | "preview" | "write";

const VIEW_MODE_OPTIONS = [
	{
		value: "split",
		label: (
			<span className="inline-flex items-center gap-1.5">
				<Columns2 className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
				Split
			</span>
		),
	},
	{
		value: "preview",
		label: (
			<span className="inline-flex items-center gap-1.5">
				<Eye className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
				Read
			</span>
		),
	},
	{
		value: "write",
		label: (
			<span className="inline-flex items-center gap-1.5">
				<Pencil className="h-3.5 w-3.5" strokeWidth={1.5} aria-hidden="true" />
				Write
			</span>
		),
	},
] as const;

export function DocumentEditor({
	vm,
	allPersons,
	allPersonsLoading,
	allPersonsError,
	docTypes = [],
	onBack,
}: {
	vm: DocumentVM;
	allPersons: Person[];
	allPersonsLoading?: boolean;
	allPersonsError?: Error | null;
	docTypes?: DocumentType[];
	onBack: () => void;
}) {
	const [title, setTitle] = useState("");
	const [content, setContent] = useState("");
	const [eventDate, setEventDate] = useState(() => new Date().toISOString().slice(0, 10));
	const [dirty, setDirty] = useState(false);
	const [viewMode, setViewMode] = useState<ViewMode>("split");
	const [detailsOpen, setDetailsOpen] = useState(true);

	useEffect(() => {
		if (vm.document && !dirty) {
			setTitle(vm.document.title);
			setContent(vm.document.content);
			setEventDate(vm.document.eventDate ?? "");
		}
	}, [vm.document, dirty]);

	const handleTitleChange = useCallback((value: string) => {
		setTitle(value);
		setDirty(true);
	}, []);

	const handleContentChange = useCallback((value: string) => {
		setContent(value);
		setDirty(true);
	}, []);

	const handleEventDateChange = useCallback(
		(value: string) => {
			setEventDate(value);
			vm.update({ eventDate: value || null });
		},
		[vm],
	);

	const handleTypeChange = useCallback(
		(typeId: string | null) => {
			vm.update({ typeId });
		},
		[vm],
	);

	const handleSave = useCallback(() => {
		if (!dirty || !title.trim() || vm.isUpdating) {
			return;
		}
		const input: UpdateDocumentInput = {};
		if (title !== vm.document?.title) {
			input.title = title;
		}
		if (content !== vm.document?.content) {
			input.content = content;
		}
		if (Object.keys(input).length > 0) {
			vm.update(input, { onSuccess: () => setDirty(false) });
		}
	}, [dirty, title, content, vm]);

	useEffect(() => {
		const onKeyDown = (event: KeyboardEvent) => {
			if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
				event.preventDefault();
				handleSave();
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [handleSave]);

	const contentStats = useMemo(() => {
		const trimmed = content.trim();
		if (!trimmed) return { words: 0, lines: 0, readMin: 0 };
		const words = trimmed.split(/\s+/).length;
		const lines = content.split("\n").length;
		const readMin = Math.max(1, Math.ceil(words / 220));
		return { words, lines, readMin };
	}, [content]);

	if (vm.isLoading) {
		return <DocumentEditorSkeleton onBack={onBack} />;
	}

	if (vm.error) {
		return (
			<div className="space-y-4">
				<PageBackLink onClick={onBack} ariaLabel="Back to documents">
					Documents
				</PageBackLink>
				<Banner
					tone="danger"
					role="alert"
					title="Failed to load document"
					description={vm.error.message}
				/>
			</div>
		);
	}

	if (!vm.document) {
		return (
			<div className="space-y-4">
				<PageBackLink onClick={onBack} ariaLabel="Back to documents">
					Documents
				</PageBackLink>
				<Empty
					icon={<FileText />}
					title="Document not found"
					description="This document may have been deleted or belongs to another workspace."
					action={
						<Button variant="outline" size="sm" onClick={onBack}>
							Back to documents
						</Button>
					}
				/>
			</div>
		);
	}

	const showMarkdown = viewMode !== "preview";
	const showPreview = viewMode !== "write";

	return (
		<div className="flex min-w-0 flex-col gap-4 xl:h-full xl:min-h-[28rem]">
			<header
				data-slot="document-header"
				className="flex min-w-0 shrink-0 flex-col gap-3 md:flex-row md:items-start md:justify-between"
			>
				<div className="flex min-w-0 flex-1 items-start gap-3">
					<PageBackLink onClick={onBack} ariaLabel="Back to documents" className="mt-0.5" />
					<div className="min-w-0 flex-1 space-y-1">
						<h1 className="min-w-0">
							<TitleField title={title} onChange={handleTitleChange} />
						</h1>
						<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-basalt-sm text-basalt-muted-foreground tabular-nums">
							<DirtyChip dirty={dirty} />
							<span aria-hidden="true">·</span>
							<span>v{vm.document.version}</span>
							<span aria-hidden="true">·</span>
							<span>Updated {formatRelativeTime(vm.document.updatedAt)}</span>
						</div>
					</div>
				</div>

				<div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
					<SegmentControl
						value={viewMode}
						onValueChange={(value) => setViewMode(value as ViewMode)}
						options={VIEW_MODE_OPTIONS}
						aria-label="Document view mode"
					/>
					<Button
						variant="outline"
						size="icon"
						onClick={() => setDetailsOpen((open) => !open)}
						className={cn(
							"hidden xl:inline-flex",
							detailsOpen && "bg-basalt-selected text-basalt-selected-foreground",
						)}
						aria-label={detailsOpen ? "Hide document details" : "Show document details"}
						aria-pressed={detailsOpen}
					>
						<PanelRight className="h-4 w-4" strokeWidth={1.5} />
					</Button>
					<Button
						onClick={handleSave}
						disabled={!dirty || !title.trim() || vm.isUpdating}
						loading={vm.isUpdating}
						aria-label="Save document"
					>
						<Save className="h-4 w-4" strokeWidth={1.5} />
						Save
					</Button>
				</div>
			</header>

			<div
				className={cn(
					"grid min-w-0 gap-4 xl:min-h-0 xl:flex-1 xl:grid-rows-[minmax(0,1fr)]",
					detailsOpen ? "xl:grid-cols-[minmax(0,1fr)_276px]" : "xl:grid-cols-1",
				)}
			>
				<div
					className={cn(
						"grid min-w-0 gap-4 xl:h-full xl:min-h-0 xl:grid-rows-[minmax(0,1fr)]",
						viewMode === "split" ? "lg:grid-cols-2" : "grid-cols-1",
					)}
				>
					{showMarkdown && (
						<LayerCard
							padding="none"
							data-slot="markdown-pane"
							className="flex min-w-0 flex-col overflow-hidden transition-shadow focus-within:ring-1 focus-within:ring-basalt-link/60 lg:h-[calc(100dvh-13rem)] lg:min-h-[24rem] xl:h-full xl:min-h-0"
						>
							<div className="flex shrink-0 items-center justify-between border-b border-basalt-border/60 px-4 py-2.5 text-basalt-sm text-basalt-muted-foreground">
								<span className="font-medium">Markdown</span>
								<span className="text-basalt-xs tabular-nums">
									{contentStats.lines} {contentStats.lines === 1 ? "line" : "lines"} ·{" "}
									{contentStats.words} {contentStats.words === 1 ? "word" : "words"}
								</span>
							</div>
							<Textarea
								value={content}
								onChange={(e) => handleContentChange(e.target.value)}
								className="block min-h-[22rem] w-full flex-1 resize-none rounded-none border-0 bg-transparent p-4 font-mono text-basalt-md leading-relaxed shadow-none focus-visible:outline-none focus-visible:ring-0 lg:min-h-0"
								placeholder="Write document content in Markdown…"
								aria-label="Document content"
							/>
						</LayerCard>
					)}

					{showPreview && (
						<LayerCard
							padding="none"
							data-slot="preview-pane"
							className="flex min-w-0 flex-col overflow-hidden lg:h-[calc(100dvh-13rem)] lg:min-h-[24rem] xl:h-full xl:min-h-0"
						>
							<div className="flex shrink-0 items-center justify-between border-b border-basalt-border/60 px-4 py-2.5 text-basalt-sm text-basalt-muted-foreground">
								<span className="font-medium">Preview</span>
								{contentStats.readMin > 0 && (
									<span className="text-basalt-xs tabular-nums">
										~{contentStats.readMin} min read
									</span>
								)}
							</div>
							<MarkdownPreview content={content} />
						</LayerCard>
					)}
				</div>

				{detailsOpen && (
					<LayerCard
						className="min-w-0 space-y-5 xl:h-full xl:min-h-0 xl:overflow-y-auto"
						role="complementary"
						aria-label="Document details"
					>
						<SidebarSection label="Type">
							<DocTypePicker
								types={docTypes}
								value={vm.document.typeId}
								onChange={handleTypeChange}
								disabled={vm.isUpdating}
							/>
						</SidebarSection>

						<SidebarSection label="Tags">
							<TagPicker
								scope="document"
								entityId={vm.document.id}
								assignedTags={vm.document.tags}
							/>
						</SidebarSection>

						<SidebarSection label="People">
							<DocumentPersons
								persons={vm.persons}
								allPersons={allPersons}
								isLoading={vm.isLoadingPersons}
								personsError={vm.personsError}
								allPersonsLoading={allPersonsLoading ?? false}
								allPersonsError={allPersonsError ?? null}
								onAdd={vm.addPerson}
								isAdding={vm.isAddingPerson}
								onRemove={vm.removePerson}
								isRemoving={vm.isRemovingPerson}
								compact={true}
							/>
						</SidebarSection>

						<SidebarSection label="Event date">
							<Input
								id="event-date"
								type="date"
								value={eventDate}
								onChange={(e) => handleEventDateChange(e.target.value)}
								className="w-full"
								aria-label="Event date"
							/>
						</SidebarSection>

						{vm.versions.length > 0 && (
							<SidebarSection label="History">
								<VersionList
									wid={vm.document.workspaceId}
									documentId={vm.document.id}
									versions={vm.versions}
									currentVersion={vm.document.version}
								/>
							</SidebarSection>
						)}
					</LayerCard>
				)}
			</div>
		</div>
	);
}

export function DocumentEditorSkeleton({ onBack }: { onBack: () => void }) {
	return (
		<div
			role="status"
			aria-busy="true"
			aria-label="Loading document"
			data-slot="document-editor-skeleton"
			className="flex min-w-0 flex-col gap-4 xl:h-full xl:min-h-[28rem]"
		>
			<header className="flex min-w-0 shrink-0 flex-col gap-3 md:flex-row md:items-start md:justify-between">
				<div className="flex min-w-0 flex-1 items-start gap-3">
					<PageBackLink onClick={onBack} ariaLabel="Back to documents" className="mt-0.5" />
					<div className="min-w-0 flex-1 space-y-2.5 pt-1">
						<Skeleton variant="line" width="52%" height={26} />
						<Skeleton variant="line" width={220} height={12} />
					</div>
				</div>
				<div className="flex shrink-0 items-center gap-2">
					<Skeleton variant="block" width={196} height={34} />
					<Skeleton variant="block" width={34} height={34} className="hidden xl:block" />
					<Skeleton variant="block" width={84} height={34} />
				</div>
			</header>

			<div className="grid min-w-0 gap-4 xl:min-h-0 xl:flex-1 xl:grid-cols-[minmax(0,1fr)_276px] xl:grid-rows-[minmax(0,1fr)]">
				<div className="grid min-w-0 gap-4 lg:grid-cols-2 xl:h-full xl:min-h-0 xl:grid-rows-[minmax(0,1fr)]">
					<LayerCard
						padding="none"
						className="flex min-w-0 flex-col overflow-hidden lg:h-[calc(100dvh-13rem)] lg:min-h-[24rem] xl:h-full xl:min-h-0"
					>
						<div className="flex shrink-0 items-center justify-between border-b border-basalt-border/60 px-4 py-3">
							<Skeleton variant="line" width={68} height={12} />
							<Skeleton variant="line" width={92} height={10} />
						</div>
						<div className="space-y-3 p-5">
							<Skeleton variant="line" width="42%" height={14} />
							<Skeleton variant="line" width="92%" height={12} />
							<Skeleton variant="line" width="84%" height={12} />
							<Skeleton variant="line" width="76%" height={12} />
							<Skeleton variant="block" width="100%" height={84} className="my-2" />
							<Skeleton variant="line" width="88%" height={12} />
							<Skeleton variant="line" width="64%" height={12} />
						</div>
					</LayerCard>

					<LayerCard
						padding="none"
						className="flex min-w-0 flex-col overflow-hidden lg:h-[calc(100dvh-13rem)] lg:min-h-[24rem] xl:h-full xl:min-h-0"
					>
						<div className="flex shrink-0 items-center justify-between border-b border-basalt-border/60 px-4 py-3">
							<Skeleton variant="line" width={58} height={12} />
							<Skeleton variant="line" width={72} height={10} />
						</div>
						<div className="space-y-3.5 p-5">
							<Skeleton variant="line" width="54%" height={20} />
							<Skeleton variant="line" width="96%" height={12} />
							<Skeleton variant="line" width="88%" height={12} />
							<Skeleton variant="line" width="38%" height={16} className="mt-4" />
							<Skeleton variant="line" width="90%" height={12} />
							<Skeleton variant="line" width="78%" height={12} />
							<Skeleton variant="block" width="100%" height={68} />
						</div>
					</LayerCard>
				</div>

				<LayerCard className="min-w-0 space-y-6 xl:h-full xl:min-h-0">
					{["sk-type", "sk-tags", "sk-people", "sk-date"].map((key) => (
						<div key={key} className="space-y-2">
							<Skeleton variant="line" width={64} height={10} />
							<Skeleton variant="block" width="100%" height={36} />
						</div>
					))}
					<div className="space-y-2">
						<Skeleton variant="line" width={56} height={10} />
						<Skeleton variant="line" width="100%" height={24} />
						<Skeleton variant="line" width="100%" height={24} />
					</div>
				</LayerCard>
			</div>
		</div>
	);
}

function SidebarSection({ label, children }: { label: string; children: React.ReactNode }) {
	return (
		<section className="flex flex-col gap-2">
			<h3 className="text-basalt-xs font-medium uppercase tracking-wider text-basalt-muted-foreground">
				{label}
			</h3>
			{children}
		</section>
	);
}

function DirtyChip({ dirty }: { dirty: boolean }) {
	if (!dirty) {
		return (
			<span className="inline-flex items-center gap-1.5 text-basalt-muted-foreground">
				<span className="h-1.5 w-1.5 rounded-full bg-basalt-success" aria-hidden="true" />
				All changes saved
			</span>
		);
	}
	return (
		<span className="inline-flex items-center gap-1.5 font-medium text-basalt-warning">
			<span className="h-1.5 w-1.5 rounded-full bg-basalt-warning" aria-hidden="true" />
			Unsaved changes
		</span>
	);
}

function TitleField({ title, onChange }: { title: string; onChange: (value: string) => void }) {
	return (
		<span className="group flex min-w-0 items-center gap-2">
			<Input
				type="text"
				value={title}
				onChange={(e) => onChange(e.target.value)}
				className="-mx-1.5 h-auto min-w-0 flex-1 rounded-basalt-md border-transparent bg-transparent px-1.5 py-0.5 font-basalt-display text-basalt-xl font-semibold leading-basalt-tight tracking-tight shadow-none hover:bg-basalt-hover focus:bg-basalt-control md:text-basalt-3xl"
				aria-label="Document title"
				placeholder="Untitled document"
			/>
			<Pencil
				className="h-3.5 w-3.5 shrink-0 text-basalt-muted-foreground opacity-0 transition-opacity group-hover:opacity-60"
				aria-hidden="true"
			/>
		</span>
	);
}

function MarkdownPreview({ content }: { content: string }) {
	const html = useMemo(() => renderMarkdown(content), [content]);

	if (!content.trim()) {
		return (
			<article
				className="markdown-surface flex min-h-[22rem] w-full flex-1 items-center justify-center lg:min-h-0"
				aria-label="Markdown preview"
			>
				<p className="text-basalt-sm text-basalt-muted-foreground">
					Nothing to preview yet — start writing Markdown to see a live preview.
				</p>
			</article>
		);
	}

	return (
		<article
			className="markdown-surface min-h-[22rem] w-full flex-1 overflow-y-auto lg:min-h-0"
			aria-label="Markdown preview"
			// biome-ignore lint/security/noDangerouslySetInnerHtml: trusted markdown from user input only
			dangerouslySetInnerHTML={{ __html: html }}
		/>
	);
}

function VersionList({
	wid,
	documentId,
	versions,
	currentVersion,
}: {
	wid: string;
	documentId: string;
	versions: DocumentVersionSummary[];
	currentVersion: number;
}) {
	const [diffIndex, setDiffIndex] = useState<number | null>(null);

	const sorted = useMemo(() => [...versions].sort((a, b) => b.version - a.version), [versions]);

	return (
		<div className="space-y-2">
			<h3 className="sr-only">Version History</h3>
			<div className="space-y-0.5">
				{sorted.map((v, i) => (
					<div
						key={v.id}
						aria-current={v.version === currentVersion ? "true" : undefined}
						className={`grid grid-cols-[28px_1fr_auto_auto] items-center gap-2 rounded-basalt-md px-2 py-1 text-basalt-sm ${
							v.version === currentVersion
								? "bg-basalt-selected text-basalt-selected-foreground"
								: "text-basalt-muted-foreground"
						}`}
					>
						<span
							className={
								v.version === currentVersion
									? "font-semibold text-basalt-link tabular-nums"
									: "font-semibold tabular-nums"
							}
						>
							v{v.version}
						</span>
						<span className="truncate">{v.title}</span>
						<span className="text-basalt-xs tabular-nums">{formatRelativeTime(v.createdAt)}</span>
						{i < sorted.length - 1 ? (
							<Button
								variant="ghost"
								size="icon-sm"
								onClick={() => setDiffIndex(diffIndex === i ? null : i)}
								aria-pressed={diffIndex === i}
								className={
									diffIndex === i
										? "text-basalt-link"
										: "text-basalt-muted-foreground hover:text-basalt-foreground"
								}
								aria-label={`Compare v${sorted[i + 1].version} to v${v.version}`}
							>
								<GitCompareArrows className="size-basalt-icon" />
							</Button>
						) : (
							<span className="w-7" aria-hidden="true" />
						)}
					</div>
				))}
			</div>
			{diffIndex !== null && diffIndex < sorted.length - 1 && (
				<VersionDiff
					wid={wid}
					documentId={documentId}
					oldVersion={sorted[diffIndex + 1].version}
					newVersion={sorted[diffIndex].version}
				/>
			)}
		</div>
	);
}
