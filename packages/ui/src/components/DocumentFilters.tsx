import type { DocumentType, Person, Tag } from "@bogo/shared";
import { Button, Input, LayerCard } from "@nocoo/basalt";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@nocoo/basalt/components/select";
import { X } from "@nocoo/basalt/icons";
import { useCallback, useMemo } from "react";
import { PersonAvatar } from "./person/PersonAvatar.js";
import { PersonHover } from "./person/PersonHover.js";
import { TagBadge } from "./TagBadge.js";

export interface DocumentFiltersValue {
	keyword: string;
	typeId: string | "all";
	dateFrom: string;
	dateTo: string;
	tagIds: string[];
	personIds: string[];
}

export const EMPTY_FILTERS: DocumentFiltersValue = {
	keyword: "",
	typeId: "all",
	dateFrom: "",
	dateTo: "",
	tagIds: [],
	personIds: [],
};

interface DocumentFiltersProps {
	value: DocumentFiltersValue;
	onChange: (next: DocumentFiltersValue) => void;
	docTypes: DocumentType[];
	allTags: Tag[];
	allPersons: Person[];
}

export function DocumentFilters({
	value,
	onChange,
	docTypes,
	allTags,
	allPersons,
}: DocumentFiltersProps) {
	const advancedCount = useMemo(() => countAdvancedActive(value), [value]);

	const patch = useCallback(
		(p: Partial<DocumentFiltersValue>) => onChange({ ...value, ...p }),
		[value, onChange],
	);

	const clearAdvanced = useCallback(
		() =>
			onChange({
				...EMPTY_FILTERS,
				keyword: value.keyword,
			}),
		[onChange, value.keyword],
	);

	const toggleTag = useCallback(
		(tagId: string) => {
			const next = value.tagIds.includes(tagId)
				? value.tagIds.filter((id) => id !== tagId)
				: [...value.tagIds, tagId];
			patch({ tagIds: next });
		},
		[value.tagIds, patch],
	);

	const togglePerson = useCallback(
		(personId: string) => {
			const next = value.personIds.includes(personId)
				? value.personIds.filter((id) => id !== personId)
				: [...value.personIds, personId];
			patch({ personIds: next });
		},
		[value.personIds, patch],
	);

	return (
		<LayerCard id="document-filters-panel" className="space-y-4">
			<div className="flex items-center justify-between gap-2">
				<span className="text-basalt-sm font-medium text-basalt-foreground">Advanced filters</span>
				{advancedCount > 0 && (
					<Button
						variant="ghost"
						size="sm"
						onClick={clearAdvanced}
						className="h-7 gap-1 px-2 text-basalt-sm text-basalt-muted-foreground hover:text-basalt-foreground"
						aria-label="Clear advanced filters"
					>
						<X className="h-3.5 w-3.5" />
						Reset
					</Button>
				)}
			</div>

			<div className="grid gap-4 md:grid-cols-[220px_minmax(0,1fr)]">
				<div className="space-y-1.5">
					<FieldLabel htmlFor="filter-type" label="Type" />
					<Select value={value.typeId} onValueChange={(typeId) => patch({ typeId })}>
						<SelectTrigger id="filter-type" className="w-full">
							<SelectValue />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">All types</SelectItem>
							<SelectItem value="none">No type</SelectItem>
							{docTypes.map((dt) => (
								<SelectItem key={dt.id} value={dt.id}>
									{dt.name}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				</div>

				<div className="space-y-1.5">
					<FieldLabel label="Event date" />
					<div className="flex items-center gap-2">
						<Input
							type="date"
							value={value.dateFrom}
							onChange={(e) => patch({ dateFrom: e.target.value })}
							className="min-w-0 flex-1"
							aria-label="Date from"
						/>
						<span className="shrink-0 text-basalt-sm text-basalt-muted-foreground">to</span>
						<Input
							type="date"
							value={value.dateTo}
							onChange={(e) => patch({ dateTo: e.target.value })}
							className="min-w-0 flex-1"
							aria-label="Date to"
						/>
					</div>
				</div>

				<div className="space-y-1.5 md:col-span-2">
					<FieldLabel label="Tags" />
					{allTags.length === 0 ? (
						<p className="text-basalt-sm text-basalt-muted-foreground">No tags defined</p>
					) : (
						<div className="flex flex-wrap items-center gap-1.5">
							{allTags.map((tag) => {
								const isActive = value.tagIds.includes(tag.id);
								return (
									<button
										key={tag.id}
										type="button"
										onClick={() => toggleTag(tag.id)}
										className={`rounded-full transition-shadow ${isActive ? "ring-2 ring-basalt-link ring-offset-2 ring-offset-basalt-secondary" : "hover:ring-2 hover:ring-basalt-border"}`}
										aria-pressed={isActive}
										aria-label={`${isActive ? "Remove" : "Add"} tag filter ${tag.name}`}
									>
										<TagBadge name={tag.name} color={tag.color} size="sm" />
									</button>
								);
							})}
						</div>
					)}
				</div>

				<div className="space-y-1.5 md:col-span-2">
					<FieldLabel label="People" />
					{allPersons.length === 0 ? (
						<p className="text-basalt-sm text-basalt-muted-foreground">No people defined</p>
					) : (
						<div className="flex flex-wrap items-center gap-1.5">
							{allPersons.map((p) => {
								const isActive = value.personIds.includes(p.id);
								return (
									<PersonHover key={p.id} personId={p.id}>
										<button
											type="button"
											onClick={() => togglePerson(p.id)}
											className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-basalt-sm transition-colors ${
												isActive
													? "border-basalt-link bg-basalt-link/10 text-basalt-foreground"
													: "border-basalt-border bg-basalt-control text-basalt-muted-foreground hover:border-basalt-link/40 hover:text-basalt-foreground"
											}`}
											aria-pressed={isActive}
											aria-label={`${isActive ? "Remove" : "Add"} person filter ${p.name}`}
										>
											<PersonAvatar name={p.name} avatarUrl={p.avatarUrl} size="xs" />
											<span className="max-w-[120px] truncate">{p.name}</span>
										</button>
									</PersonHover>
								);
							})}
						</div>
					)}
				</div>
			</div>
		</LayerCard>
	);
}

function FieldLabel({ label, htmlFor }: { label: string; htmlFor?: string }) {
	return (
		<label
			htmlFor={htmlFor}
			className="block text-basalt-xs font-medium uppercase tracking-wider text-basalt-muted-foreground"
		>
			{label}
		</label>
	);
}

export function countAdvancedActive(v: DocumentFiltersValue): number {
	let n = 0;
	if (v.typeId !== "all") n++;
	if (v.dateFrom !== "") n++;
	if (v.dateTo !== "") n++;
	if (v.tagIds.length > 0) n += v.tagIds.length;
	if (v.personIds.length > 0) n += v.personIds.length;
	return n;
}

export function countActive(v: DocumentFiltersValue): number {
	return (v.keyword.trim() !== "" ? 1 : 0) + countAdvancedActive(v);
}
