import type { DocumentPerson, Person } from "@bogo/shared";
import { Button, Skeleton } from "@nocoo/basalt";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@nocoo/basalt/components/select";
import { Loader2, Plus } from "@nocoo/basalt/icons";
import { useCallback, useState } from "react";
import { PersonChip } from "../../components/person/PersonChip.js";
import type { AddPersonInput } from "../../viewmodels/document/use-document.js";

export function DocumentPersons({
	persons,
	allPersons,
	isLoading,
	personsError,
	allPersonsLoading,
	allPersonsError,
	onAdd,
	isAdding,
	onRemove,
	isRemoving,
	compact = false,
}: {
	persons: DocumentPerson[];
	allPersons: Person[];
	isLoading: boolean;
	personsError: Error | null;
	allPersonsLoading: boolean;
	allPersonsError: Error | null;
	onAdd: (input: AddPersonInput, opts?: { onSuccess?: () => void }) => void;
	isAdding: boolean;
	onRemove: (personId: string, opts?: { onSuccess?: () => void }) => void;
	isRemoving: boolean;
	/** When true, omits the built-in "Associated People" heading — useful when
	 * embedded under an external section label. */
	compact?: boolean;
}) {
	const [selectedPersonId, setSelectedPersonId] = useState("");

	const linkedIds = new Set(persons.map((p) => p.personId));
	const available = allPersons.filter((p) => !linkedIds.has(p.id));

	const handleAdd = useCallback(() => {
		if (!selectedPersonId) {
			return;
		}
		onAdd({ personId: selectedPersonId }, { onSuccess: () => setSelectedPersonId("") });
	}, [selectedPersonId, onAdd]);

	if (isLoading) {
		return (
			<div className="space-y-2 py-1" role="status" aria-busy="true" aria-label="Loading persons">
				<div className="flex items-center gap-2">
					<Skeleton variant="circle" width={24} height={24} />
					<Skeleton variant="line" width="68%" height={12} />
				</div>
				<div className="flex items-center gap-2">
					<Skeleton variant="circle" width={24} height={24} />
					<Skeleton variant="line" width="52%" height={12} />
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-2">
			{!compact && (
				<h3 className="text-sm font-semibold text-basalt-foreground">Associated People</h3>
			)}

			{personsError && (
				<div
					role="alert"
					className="rounded-basalt-md border border-basalt-danger/25 bg-basalt-danger-tint p-2 text-basalt-sm text-basalt-danger"
				>
					Failed to load associations: {personsError.message}
				</div>
			)}

			{allPersonsError && (
				<div
					role="alert"
					className="rounded-basalt-md border border-basalt-danger/25 bg-basalt-danger-tint p-2 text-basalt-sm text-basalt-danger"
				>
					Failed to load people: {allPersonsError.message}
				</div>
			)}

			{!personsError && persons.length === 0 && (
				<p className="text-xs text-basalt-muted-foreground">No people associated yet.</p>
			)}

			<div className="flex flex-col gap-1.5">
				{persons.map((dp) => {
					const person = allPersons.find((p) => p.id === dp.personId);
					return (
						<PersonChip
							key={dp.personId}
							personId={dp.personId}
							name={person?.name ?? dp.personId}
							avatarUrl={person?.avatarUrl}
							subtitle={person?.title || undefined}
							onRemove={() => onRemove(dp.personId)}
							isRemoving={isRemoving}
						/>
					);
				})}
			</div>

			{!personsError &&
				(allPersonsLoading ? (
					<div className="py-1" role="status" aria-busy="true" aria-label="Loading people">
						<Skeleton variant="block" width="100%" height={34} />
					</div>
				) : (
					available.length > 0 && (
						<div className="flex items-center gap-2">
							<Select
								value={selectedPersonId === "" ? "\u0000" : selectedPersonId}
								onValueChange={(value) => setSelectedPersonId(value === "\u0000" ? "" : value)}
							>
								<SelectTrigger className="min-w-0 flex-1" aria-label="Select person to add">
									<SelectValue />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value={"\u0000"}>Select person…</SelectItem>
									{available.map((p) => (
										<SelectItem key={p.id} value={p.id}>
											{p.name}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<Button
								type="button"
								onClick={handleAdd}
								disabled={!selectedPersonId || isAdding}
								size="sm"
								aria-label="Add person"
							>
								{isAdding ? (
									<Loader2 className="h-3.5 w-3.5 animate-spin" />
								) : (
									<Plus className="h-3.5 w-3.5" />
								)}
								Add
							</Button>
						</div>
					)
				))}
		</div>
	);
}
