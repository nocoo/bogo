import type { TagScope } from "@bogo/shared";
import { Button } from "@nocoo/basalt";
import { Filter } from "@nocoo/basalt/icons";
import { useQuery } from "@tanstack/react-query";
import { useWorkspaceContext } from "../contexts/workspace-context.js";
import { tagModel } from "../models/tag.model.js";

interface TagFilterProps {
	scope: TagScope;
	selected: string[];
	onChange: (tagIds: string[]) => void;
}

export function TagFilter({ scope, selected, onChange }: TagFilterProps) {
	const { workspaceId } = useWorkspaceContext();
	const wid = workspaceId ?? "";
	const { data: allTags } = useQuery(tagModel.queryOptions(wid, scope));

	if (!allTags || allTags.length === 0) {
		return null;
	}

	const toggle = (tagId: string) => {
		if (selected.includes(tagId)) {
			onChange(selected.filter((id) => id !== tagId));
		} else {
			onChange([...selected, tagId]);
		}
	};

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Filter className="h-3.5 w-3.5 shrink-0 text-basalt-muted-foreground" />
			{allTags.map((tag) => {
				const isActive = selected.includes(tag.id);
				return (
					<Button
						key={tag.id}
						variant="outline"
						size="sm"
						onClick={() => toggle(tag.id)}
						aria-label={`${isActive ? "Remove" : "Add"} filter ${tag.name}`}
						aria-pressed={isActive}
					>
						<span
							className="h-2 w-2 shrink-0 rounded-basalt-full bg-basalt-muted-foreground"
							style={tag.color ? { backgroundColor: tag.color } : undefined}
							aria-hidden="true"
						/>
						<span className="max-w-30 truncate">{tag.name}</span>
					</Button>
				);
			})}
			{selected.length > 0 && (
				<Button
					variant="ghost"
					size="sm"
					onClick={() => onChange([])}
					aria-label="Clear tag filter"
				>
					Clear
				</Button>
			)}
		</div>
	);
}
