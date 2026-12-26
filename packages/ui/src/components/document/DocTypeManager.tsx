import type { DocumentType } from "@bogo/shared";
import {
	Button,
	Input,
	LayerCard,
	Popover,
	PopoverClose,
	PopoverContent,
	PopoverTrigger,
} from "@nocoo/basalt";
import { Banner } from "@nocoo/basalt/components/banner";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import {
	ChevronDown,
	ChevronUp,
	FileType,
	Loader2,
	Pencil,
	Plus,
	Trash2,
	X,
} from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";
import type { DocTypesVM } from "../../viewmodels/document/use-doc-types.js";

const PRESET_COLORS = [
	"#3b82f6",
	"#ef4444",
	"#10b981",
	"#f59e0b",
	"#8b5cf6",
	"#ec4899",
	"#06b6d4",
	"#84cc16",
];

export function DocTypeManager({ vm }: { vm: DocTypesVM }) {
	const [showCreate, setShowCreate] = useState(false);

	if (vm.isLoading) {
		return (
			<div className="flex items-center justify-center py-8">
				<Loader2 className="h-5 w-5 animate-spin text-basalt-muted-foreground" />
			</div>
		);
	}

	if (vm.error) {
		return (
			<Banner
				tone="danger"
				role="alert"
				title="Failed to load document types"
				description={vm.error.message}
			/>
		);
	}

	return (
		<div className="space-y-4">
			<PageHeader
				title="Document Types"
				description="Classify documents with reusable types and colors."
				actions={
					<Button
						onClick={() => setShowCreate(true)}
						disabled={showCreate}
						aria-label="Add document type"
					>
						<Plus className="h-4 w-4" strokeWidth={1.5} />
						Add Type
					</Button>
				}
			/>
			{vm.types.length === 0 && !showCreate ? (
				<LayerCard>
					<LayerCard.Empty
						icon={<FileType />}
						title="No document types yet"
						description="Add reusable types to classify your documents."
					/>
				</LayerCard>
			) : (
				<LayerCard className="space-y-4">
					{showCreate && (
						<CreateDocTypeForm
							onSubmit={(input) => {
								vm.create(input);
								setShowCreate(false);
							}}
							onCancel={() => setShowCreate(false)}
							isCreating={vm.isCreating}
						/>
					)}

					{vm.types.length > 0 && (
						<div className="divide-y divide-basalt-border/60">
							{vm.types.map((dt, idx) => (
								<DocTypeRow
									key={dt.id}
									docType={dt}
									isFirst={idx === 0}
									isLast={idx === vm.types.length - 1}
									onMoveUp={() => {
										if (idx > 0) {
											const prev = vm.types[idx - 1];
											vm.reorder(dt.id, prev.sortOrder);
											vm.reorder(prev.id, dt.sortOrder);
										}
									}}
									onMoveDown={() => {
										if (idx < vm.types.length - 1) {
											const next = vm.types[idx + 1];
											vm.reorder(dt.id, next.sortOrder);
											vm.reorder(next.id, dt.sortOrder);
										}
									}}
									onUpdate={vm.update}
									onRemove={vm.remove}
									isRemoving={vm.isRemoving}
								/>
							))}
						</div>
					)}
				</LayerCard>
			)}
		</div>
	);
}

function CreateDocTypeForm({
	onSubmit,
	onCancel,
	isCreating,
}: {
	onSubmit: (input: { name: string; color?: string | null }) => void;
	onCancel: () => void;
	isCreating: boolean;
}) {
	const [name, setName] = useState("");
	const [color, setColor] = useState<string>(PRESET_COLORS[0]);

	const handleSubmit = useCallback(() => {
		const trimmed = name.trim();
		if (!trimmed) {
			return;
		}
		onSubmit({ name: trimmed, color });
	}, [name, color, onSubmit]);

	return (
		<LayerCard.Well outlined className="space-y-3">
			<div className="flex items-center justify-between">
				<span className="text-basalt-sm font-medium text-basalt-foreground">New Document Type</span>
				<Button variant="ghost" size="icon-sm" onClick={onCancel} aria-label="Cancel create">
					<X className="size-basalt-icon" />
				</Button>
			</div>
			<div>
				<label htmlFor="doctype-name" className="text-xs text-basalt-muted-foreground">
					Name
				</label>
				<Input
					id="doctype-name"
					type="text"
					value={name}
					onChange={(e) => setName(e.target.value)}
					placeholder="Type name"
					className="mt-1 w-full"
					autoFocus={true}
				/>
			</div>
			<div>
				<span className="text-xs text-basalt-muted-foreground">Color</span>
				<div className="mt-1 flex flex-wrap gap-2" role="radiogroup" aria-label="Color selection">
					{PRESET_COLORS.map((c) => (
						<Button
							key={c}
							variant={color === c ? "secondary" : "ghost"}
							size="icon-sm"
							onClick={() => setColor(c)}
							aria-label={`Color ${c}`}
							aria-checked={color === c}
							role="radio"
						>
							<span
								className="h-5 w-5 rounded-basalt-full border border-basalt-border"
								style={{ backgroundColor: c }}
							/>
						</Button>
					))}
				</div>
			</div>
			<div className="flex items-center gap-2">
				<Button
					onClick={handleSubmit}
					disabled={!name.trim() || isCreating}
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
		</LayerCard.Well>
	);
}

function DocTypeRow({
	docType,
	isFirst,
	isLast,
	onMoveUp,
	onMoveDown,
	onUpdate,
	onRemove,
	isRemoving,
}: {
	docType: DocumentType;
	isFirst: boolean;
	isLast: boolean;
	onMoveUp: () => void;
	onMoveDown: () => void;
	onUpdate: (id: string, input: { name?: string; color?: string | null }) => void;
	onRemove: (id: string) => void;
	isRemoving: boolean;
}) {
	const [editing, setEditing] = useState(false);
	const [editName, setEditName] = useState(docType.name);

	useEffect(() => {
		setEditName(docType.name);
	}, [docType.name]);

	const handleSave = useCallback(() => {
		const trimmed = editName.trim();
		if (trimmed && trimmed !== docType.name) {
			onUpdate(docType.id, { name: trimmed });
		}
		setEditing(false);
	}, [editName, docType, onUpdate]);

	return (
		<div className="group flex items-center gap-2 rounded-basalt-md px-2 py-2 transition-colors hover:bg-basalt-hover">
			<div className="flex items-center gap-1">
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={onMoveUp}
					disabled={isFirst}
					aria-label={`Move ${docType.name} up`}
				>
					<ChevronUp className="size-basalt-icon" />
				</Button>
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={onMoveDown}
					disabled={isLast}
					aria-label={`Move ${docType.name} down`}
				>
					<ChevronDown className="size-basalt-icon" />
				</Button>
			</div>
			<Popover>
				<PopoverTrigger asChild>
					<Button variant="ghost" size="icon-sm" aria-label={`Change color for ${docType.name}`}>
						<span
							className="h-4 w-4 rounded-basalt-full border border-basalt-border"
							style={{ backgroundColor: docType.color ?? "hsl(var(--basalt-muted-foreground))" }}
						/>
					</Button>
				</PopoverTrigger>
				<PopoverContent
					align="start"
					className="grid grid-cols-4 gap-2"
					aria-label={`Color for ${docType.name}`}
				>
					{PRESET_COLORS.map((c) => (
						<PopoverClose key={c} asChild>
							<Button
								variant={docType.color === c ? "secondary" : "ghost"}
								size="icon-sm"
								onClick={() => onUpdate(docType.id, { color: c })}
								aria-label={`Select color ${c}`}
								aria-pressed={docType.color === c}
							>
								<span
									className="h-5 w-5 rounded-basalt-full border border-basalt-border"
									style={{ backgroundColor: c }}
								/>
							</Button>
						</PopoverClose>
					))}
				</PopoverContent>
			</Popover>
			<div className="flex-1 min-w-0">
				{editing ? (
					<Input
						type="text"
						size="sm"
						value={editName}
						onChange={(e) => setEditName(e.target.value)}
						onBlur={handleSave}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								handleSave();
							}
							if (e.key === "Escape") {
								setEditName(docType.name);
								setEditing(false);
							}
						}}
						className="w-full"
						autoFocus={true}
						aria-label={`Edit name for ${docType.name}`}
					/>
				) : (
					<span className="text-basalt-base text-basalt-foreground truncate">{docType.name}</span>
				)}
			</div>
			{!editing && (
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => setEditing(true)}
					className="shrink-0 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100"
					aria-label={`Edit ${docType.name}`}
				>
					<Pencil className="size-basalt-icon" />
				</Button>
			)}
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => onRemove(docType.id)}
				disabled={isRemoving}
				className="shrink-0 text-basalt-muted-foreground hover:text-basalt-danger"
				aria-label={`Delete ${docType.name}`}
			>
				{isRemoving ? (
					<Loader2 className="size-basalt-icon animate-spin" />
				) : (
					<Trash2 className="size-basalt-icon" />
				)}
			</Button>
		</div>
	);
}
