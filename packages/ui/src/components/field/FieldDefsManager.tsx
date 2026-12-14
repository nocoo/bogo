import type { CustomFieldDefinition, FieldType, UpdateFieldDefInput } from "@bogo/shared";
import { Button, Checkbox, Input, LayerCard } from "@nocoo/basalt";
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
	ChevronDown,
	ChevronUp,
	ListTree,
	Loader2,
	Pencil,
	Plus,
	Trash2,
	X,
} from "@nocoo/basalt/icons";
import { useCallback, useEffect, useState } from "react";
import type { FieldDefsVM } from "../../viewmodels/field/use-field-defs.js";

const FIELD_TYPE_LABELS: Record<FieldType, string> = {
	text: "Text",
	number: "Number",
	date: "Date",
	select: "Select",
	boolean: "Boolean",
};

export function FieldDefsManager({ vm }: { vm: FieldDefsVM }) {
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
				title="Failed to load field definitions"
				description={vm.error.message}
			/>
		);
	}

	return (
		<div className="space-y-4">
			<PageHeader
				title="Custom Fields"
				description="Define profile fields and choose what appears on the organization chart."
				actions={
					<Button
						onClick={() => setShowCreate(true)}
						disabled={showCreate}
						aria-label="Add field definition"
					>
						<Plus className="h-4 w-4" strokeWidth={1.5} />
						Add Field
					</Button>
				}
			/>
			<LayerCard className="space-y-4">
				{showCreate && (
					<CreateFieldForm
						onSubmit={(input) => {
							vm.create(input);
							setShowCreate(false);
						}}
						onCancel={() => setShowCreate(false)}
						isCreating={vm.isCreating}
					/>
				)}

				{vm.defs.length === 0 && !showCreate && (
					<Empty
						icon={<ListTree />}
						title="No custom fields yet"
						description="Create custom fields to capture profile attributes."
					/>
				)}

				<div className="divide-y divide-basalt-border/60">
					{vm.defs.map((def, idx) => (
						<FieldDefRow
							key={def.id}
							def={def}
							isFirst={idx === 0}
							isLast={idx === vm.defs.length - 1}
							onMoveUp={() => {
								if (idx > 0) {
									const prev = vm.defs[idx - 1];
									vm.reorder(def.id, prev.sortOrder);
									vm.reorder(prev.id, def.sortOrder);
								}
							}}
							onMoveDown={() => {
								if (idx < vm.defs.length - 1) {
									const next = vm.defs[idx + 1];
									vm.reorder(def.id, next.sortOrder);
									vm.reorder(next.id, def.sortOrder);
								}
							}}
							onUpdate={vm.update}
							onRemove={vm.remove}
							isRemoving={vm.isRemoving}
						/>
					))}
				</div>
			</LayerCard>
		</div>
	);
}

function CreateFieldForm({
	onSubmit,
	onCancel,
	isCreating,
}: {
	onSubmit: (input: {
		name: string;
		fieldType: FieldType;
		options?: string[];
		required: boolean;
		showOnChart: boolean;
	}) => void;
	onCancel: () => void;
	isCreating: boolean;
}) {
	const [name, setName] = useState("");
	const [fieldType, setFieldType] = useState<FieldType>("text");
	const [options, setOptions] = useState("");
	const [required, setRequired] = useState(false);
	const [showOnChart, setShowOnChart] = useState(false);

	const handleSubmit = useCallback(() => {
		const trimmed = name.trim();
		if (!trimmed) {
			return;
		}
		const parsedOptions = options
			.split(",")
			.map((o) => o.trim())
			.filter(Boolean);
		if (fieldType === "select" && parsedOptions.length === 0) {
			return;
		}
		const input: {
			name: string;
			fieldType: FieldType;
			options?: string[];
			required: boolean;
			showOnChart: boolean;
		} = {
			name: trimmed,
			fieldType,
			required,
			showOnChart,
		};
		if (fieldType === "select") {
			input.options = parsedOptions;
		}
		onSubmit(input);
	}, [name, fieldType, options, required, showOnChart, onSubmit]);

	return (
		<LayerCard.Well className="p-3 space-y-3">
			<div className="flex items-center justify-between">
				<span className="text-basalt-sm font-medium text-basalt-foreground">New Field</span>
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
			<div className="grid gap-3 sm:grid-cols-2">
				<div>
					<label htmlFor="field-name" className="text-xs text-basalt-muted-foreground">
						Name
					</label>
					<Input
						id="field-name"
						type="text"
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="Field name"
						className="mt-1 w-full"
						autoFocus={true}
					/>
				</div>
				<div>
					<label htmlFor="field-type" className="text-xs text-basalt-muted-foreground">
						Type
					</label>
					<Select value={fieldType} onValueChange={(value) => setFieldType(value as FieldType)}>
						<SelectTrigger id="field-type" className="mt-1 w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							{Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => (
								<SelectItem key={k} value={k}>
									{v}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>
			</div>
			{fieldType === "select" && (
				<div>
					<label htmlFor="field-options" className="text-xs text-basalt-muted-foreground">
						Options (comma-separated)
					</label>
					<Input
						id="field-options"
						type="text"
						value={options}
						onChange={(e) => setOptions(e.target.value)}
						placeholder="Option 1, Option 2, ..."
						className="mt-1 w-full"
					/>
				</div>
			)}
			<div className="flex items-center gap-4">
				<label
					htmlFor="create-field-required"
					className="flex items-center gap-2 text-basalt-sm text-basalt-muted-foreground cursor-pointer"
				>
					<Checkbox
						id="create-field-required"
						size="sm"
						checked={required}
						onCheckedChange={(checked) => setRequired(checked === true)}
					/>
					Required
				</label>
				<label
					htmlFor="create-field-chart"
					className="flex items-center gap-2 text-basalt-sm text-basalt-muted-foreground cursor-pointer"
				>
					<Checkbox
						id="create-field-chart"
						size="sm"
						checked={showOnChart}
						onCheckedChange={(checked) => setShowOnChart(checked === true)}
					/>
					Show on chart
				</label>
			</div>
			<div className="flex items-center gap-2">
				<Button
					onClick={handleSubmit}
					disabled={
						!name.trim() ||
						isCreating ||
						(fieldType === "select" && !options.split(",").some((o) => o.trim()))
					}
					loading={isCreating}
					size="sm"
				>
					<Plus className="size-basalt-icon-sm" />
					{isCreating ? "Creating..." : "Create"}
				</Button>
				<Button variant="ghost" size="sm" onClick={onCancel}>
					Cancel
				</Button>
			</div>
		</LayerCard.Well>
	);
}

function FieldDefRow({
	def,
	isFirst,
	isLast,
	onMoveUp,
	onMoveDown,
	onUpdate,
	onRemove,
	isRemoving,
}: {
	def: CustomFieldDefinition;
	isFirst: boolean;
	isLast: boolean;
	onMoveUp: () => void;
	onMoveDown: () => void;
	onUpdate: (id: string, input: UpdateFieldDefInput) => void;
	onRemove: (id: string) => void;
	isRemoving: boolean;
}) {
	const [editing, setEditing] = useState(false);
	const [editName, setEditName] = useState(def.name);
	const [editOptions, setEditOptions] = useState(def.options?.join(", ") ?? "");

	useEffect(() => {
		setEditName(def.name);
	}, [def.name]);

	useEffect(() => {
		setEditOptions(def.options?.join(", ") ?? "");
	}, [def.options]);

	const handleSave = useCallback(() => {
		const trimmed = editName.trim();
		if (trimmed && trimmed !== def.name) {
			onUpdate(def.id, { name: trimmed });
		}
		setEditing(false);
	}, [editName, def, onUpdate]);

	const handleTypeChange = useCallback(
		(newType: FieldType) => {
			onUpdate(def.id, { fieldType: newType });
		},
		[def.id, onUpdate],
	);

	const handleRequiredToggle = useCallback(() => {
		onUpdate(def.id, { required: !def.required });
	}, [def.id, def.required, onUpdate]);

	const handleShowOnChartToggle = useCallback(() => {
		onUpdate(def.id, { showOnChart: !def.showOnChart });
	}, [def.id, def.showOnChart, onUpdate]);

	const handleOptionsBlur = useCallback(() => {
		const parsed = editOptions
			.split(",")
			.map((o) => o.trim())
			.filter(Boolean);
		const current = def.options ?? [];
		if (JSON.stringify(parsed) !== JSON.stringify(current)) {
			onUpdate(def.id, { options: parsed });
		}
	}, [editOptions, def.id, def.options, onUpdate]);

	return (
		<div className="group rounded-basalt-md px-2 py-2.5 space-y-2 transition-colors hover:bg-basalt-hover">
			<div className="flex items-center gap-2">
				<div className="flex items-center gap-0.5">
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={onMoveUp}
						disabled={isFirst}
						className="text-basalt-muted-foreground hover:text-basalt-foreground"
						aria-label={`Move ${def.name} up`}
					>
						<ChevronUp className="size-basalt-icon" />
					</Button>
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={onMoveDown}
						disabled={isLast}
						className="text-basalt-muted-foreground hover:text-basalt-foreground"
						aria-label={`Move ${def.name} down`}
					>
						<ChevronDown className="size-basalt-icon" />
					</Button>
				</div>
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
									setEditName(def.name);
									setEditing(false);
								}
							}}
							className="w-full"
							autoFocus={true}
							aria-label={`Edit name for ${def.name}`}
						/>
					) : (
						<span className="text-basalt-base text-basalt-foreground truncate">{def.name}</span>
					)}
				</div>
				{!editing && (
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={() => setEditing(true)}
						className="shrink-0 text-basalt-muted-foreground hover:text-basalt-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity"
						aria-label={`Edit ${def.name}`}
					>
						<Pencil className="size-basalt-icon" />
					</Button>
				)}
				<Button
					variant="ghost"
					size="icon-sm"
					onClick={() => onRemove(def.id)}
					disabled={isRemoving}
					className="shrink-0 text-basalt-muted-foreground hover:text-basalt-danger"
					aria-label={`Delete ${def.name}`}
				>
					{isRemoving ? (
						<Loader2 className="size-basalt-icon animate-spin" />
					) : (
						<Trash2 className="size-basalt-icon" />
					)}
				</Button>
			</div>
			<div className="flex flex-wrap items-center gap-x-4 gap-y-2 pl-2">
				<Select
					value={def.fieldType}
					onValueChange={(value) => handleTypeChange(value as FieldType)}
				>
					<SelectTrigger size="sm" aria-label={`Type for ${def.name}`}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						{Object.entries(FIELD_TYPE_LABELS).map(([k, v]) => (
							<SelectItem key={k} value={k}>
								{v}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<label
					htmlFor={`field-required-${def.id}`}
					className="flex items-center gap-1.5 text-basalt-sm text-basalt-muted-foreground cursor-pointer"
				>
					<Checkbox
						id={`field-required-${def.id}`}
						size="sm"
						checked={def.required}
						onCheckedChange={handleRequiredToggle}
						aria-label={`Required for ${def.name}`}
					/>
					Required
				</label>
				<label
					htmlFor={`field-chart-${def.id}`}
					className="flex items-center gap-1.5 text-basalt-sm text-basalt-muted-foreground cursor-pointer"
				>
					<Checkbox
						id={`field-chart-${def.id}`}
						size="sm"
						checked={def.showOnChart}
						onCheckedChange={handleShowOnChartToggle}
						aria-label={`Show on chart for ${def.name}`}
					/>
					Show on chart
				</label>
				{def.options && (
					<span className="text-basalt-sm text-basalt-muted-foreground">
						{def.options.length} options
					</span>
				)}
			</div>
			{def.fieldType === "select" && (
				<div className="pl-2">
					<Input
						type="text"
						size="sm"
						value={editOptions}
						onChange={(e) => setEditOptions(e.target.value)}
						onBlur={handleOptionsBlur}
						placeholder="Option 1, Option 2, ..."
						className="w-full"
						aria-label={`Options for ${def.name}`}
					/>
				</div>
			)}
		</div>
	);
}
