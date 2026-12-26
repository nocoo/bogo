import { LayerCard } from "@nocoo/basalt";
import { Empty } from "@nocoo/basalt/components/empty";
import { PageHeader } from "@nocoo/basalt/components/page-header";
import { Network } from "@nocoo/basalt/icons";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Link } from "react-router";
import { PersonAvatar } from "@/components/person/PersonAvatar";
import { PersonHover } from "@/components/person/PersonHover";
import { PersonTree } from "@/components/person/PersonTree";
import { TagBadge } from "@/components/TagBadge";
import { TagFilter } from "@/components/TagFilter";
import { useWorkspaceContext } from "@/contexts/workspace-context";
import { personModel } from "@/models/person.model";

export function PeoplePage() {
	const [selectedTags, setSelectedTags] = useState<string[]>([]);
	const { workspaceId } = useWorkspaceContext();
	const wid = workspaceId ?? "";

	const { data: filteredPersons } = useQuery({
		...personModel.listQueryOptions(wid, selectedTags),
		enabled: !!wid && selectedTags.length > 0,
	});

	return (
		<div className="flex h-full min-h-144 min-w-0 flex-col gap-4">
			<PageHeader
				title="People"
				description="Organization chart, reporting lines, and personnel directory."
			/>
			<div className="shrink-0 pb-1">
				<TagFilter scope="person" selected={selectedTags} onChange={setSelectedTags} />
			</div>
			{selectedTags.length > 0 ? (
				<div className="-mx-1 flex-1 overflow-y-auto px-1 pt-1 pb-4">
					{(filteredPersons ?? []).length === 0 ? (
						<Empty
							icon={<Network />}
							title="No matching people"
							description="No people match the selected tags."
						/>
					) : (
						<div className="space-y-2">
							{(filteredPersons ?? []).map((person) => (
								<LayerCard
									key={person.id}
									padding="sm"
									className="flex flex-wrap items-center gap-3"
								>
									<PersonHover personId={person.id}>
										<Link
											to={`/people/${person.id}`}
											className="group flex min-w-0 flex-1 items-center gap-3"
										>
											<PersonAvatar name={person.name} avatarUrl={person.avatarUrl} size="lg" />
											<div className="flex-1 min-w-0">
												<p className="truncate text-sm font-medium text-basalt-foreground transition-colors group-hover:text-basalt-link">
													{person.name}
												</p>
												{person.title && (
													<p className="text-xs text-basalt-muted-foreground truncate">
														{person.title}
													</p>
												)}
											</div>
										</Link>
									</PersonHover>
									{person.tags.length > 0 && (
										<div className="flex gap-1 flex-wrap">
											{person.tags.map((tag) => (
												<TagBadge key={tag.id} name={tag.name} color={tag.color} size="sm" />
											))}
										</div>
									)}
								</LayerCard>
							))}
						</div>
					)}
				</div>
			) : (
				<div className="flex-1 min-h-0">
					<PersonTree />
				</div>
			)}
		</div>
	);
}
