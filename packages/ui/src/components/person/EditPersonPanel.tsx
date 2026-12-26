import type { CustomFieldDefinition, Person, UpdatePersonInput } from "@bogo/shared";
import { Button, LayerCard } from "@nocoo/basalt";
import { X } from "@nocoo/basalt/icons";
import type { FieldValuesVM } from "../../viewmodels/field/use-field-values.js";
import { PersonEditorForm } from "./PersonEditorForm.js";

/**
 * Compact floating editor used on the org chart. Full-page editing lives at
 * `/people/:id` via PersonEditorPage.
 */
export function EditPersonPanel({
	person,
	persons,
	onUpdate,
	onMove,
	onRemove,
	onClose,
	isRemoving,
	fieldDefs,
	fieldValuesVm,
}: {
	person: Person;
	persons: Person[];
	onUpdate: (id: string, fields: UpdatePersonInput) => void;
	onMove: (id: string, newManagerId: string | null) => void;
	onRemove: (id: string) => void;
	onClose: () => void;
	isRemoving: boolean;
	fieldDefs?: CustomFieldDefinition[];
	fieldValuesVm?: FieldValuesVM;
}) {
	return (
		<LayerCard
			data-slot="edit-person-panel"
			className="pointer-events-auto flex w-full shrink-0 flex-col sm:w-80 lg:max-h-full"
		>
			<div className="mb-3 flex shrink-0 items-center justify-between">
				<h3 className="text-basalt-base font-semibold text-basalt-foreground">Edit Person</h3>
				<Button variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close edit panel">
					<X className="size-basalt-icon" />
				</Button>
			</div>

			<div className="-mx-2 min-h-0 flex-1 overflow-y-auto px-2 py-1">
				<PersonEditorForm
					person={person}
					persons={persons}
					onUpdate={onUpdate}
					onMove={onMove}
					onRemove={onRemove}
					isRemoving={isRemoving}
					fieldDefs={fieldDefs}
					fieldValuesVm={fieldValuesVm}
					variant="panel"
				/>
			</div>
		</LayerCard>
	);
}
