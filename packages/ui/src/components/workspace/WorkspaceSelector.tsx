import type { Workspace } from "@bogo/shared";
import {
	Button,
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@nocoo/basalt";
import { AlertCircle, ArrowUpRight, Building2, Check, ChevronDown } from "@nocoo/basalt/icons";
import { useEffect } from "react";
import { useNavigate } from "react-router";
import { useWorkspaceContext } from "../../contexts/workspace-context.js";
import { useWorkspaceList } from "../../viewmodels/workspace/use-workspace-list.js";

export function WorkspaceSelector() {
	const { workspace, switchWorkspace, hydrate } = useWorkspaceContext();
	const { workspaces, isLoading, error } = useWorkspaceList();
	const navigate = useNavigate();

	useEffect(() => {
		if (!isLoading && workspaces.length > 0) {
			hydrate(workspaces);
		}
	}, [isLoading, workspaces, hydrate]);

	const handleSelect = (ws: Workspace) => {
		switchWorkspace(ws);
	};

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button
					variant="outline"
					size="sm"
					className="max-w-[140px] shrink-0 sm:max-w-[200px]"
					aria-label="Select workspace"
				>
					{error ? (
						<AlertCircle className="size-basalt-icon shrink-0 text-basalt-danger" />
					) : (
						<Building2 className="size-basalt-icon shrink-0 text-basalt-muted-foreground" />
					)}
					<span className="truncate">
						{error ? "Error" : isLoading ? "Loading…" : (workspace?.name ?? "Select workspace")}
					</span>
					<ChevronDown className="size-basalt-icon-sm shrink-0 text-basalt-muted-foreground" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-56">
				{error && (
					<p className="px-2 py-1.5 text-basalt-sm text-basalt-danger">Failed to load workspaces</p>
				)}
				{!error && workspaces.length === 0 && !isLoading && (
					<p className="px-2 py-1.5 text-basalt-sm text-basalt-muted-foreground">No workspaces</p>
				)}
				{!error &&
					workspaces.map((ws) => {
						const active = ws.id === workspace?.id;
						return (
							<DropdownMenuItem
								key={ws.id}
								role="menuitemradio"
								aria-checked={active}
								onSelect={() => handleSelect(ws)}
							>
								<Building2 className="size-basalt-icon shrink-0 text-basalt-muted-foreground" />
								<span className="min-w-0 flex-1 truncate">{ws.name}</span>
								{active && <Check className="size-basalt-icon shrink-0 text-basalt-link" />}
							</DropdownMenuItem>
						);
					})}
				<DropdownMenuSeparator />
				<DropdownMenuItem onSelect={() => navigate("/workspaces")}>
					<ArrowUpRight className="size-basalt-icon shrink-0 text-basalt-muted-foreground" />
					<span>Manage workspaces</span>
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
