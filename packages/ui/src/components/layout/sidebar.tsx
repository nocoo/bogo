import { BOGO_VERSION } from "@bogo/shared";
import {
	Avatar,
	AvatarFallback,
	AvatarImage,
	Sidebar as BasaltSidebar,
	CommandEmpty,
	CommandGroup,
	CommandInput,
	CommandItem,
	CommandList,
	CommandPalette,
	SidebarBrand,
	SidebarFooter,
	SidebarGroup,
	SidebarHeader,
	SidebarItem,
	SidebarNav,
	SidebarSearch,
	SidebarToggle,
	SidebarUser,
} from "@nocoo/basalt";
import {
	FileText,
	FileType,
	LayoutDashboard,
	ListTree,
	type LucideIcon,
	Network,
	Settings,
	Table2,
	Tags,
} from "@nocoo/basalt/icons";
import { useCallback, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import { useUserInfo } from "@/hooks/use-user-info";
import { ACCESS_LOGOUT_URL } from "@/lib/access";
import { avatarInitial } from "@/lib/avatar";

export const SIDEBAR_COLLAPSED_KEY = "bogo:sidebar-collapsed";

interface NavItem {
	title: string;
	icon: LucideIcon;
	path: string;
}

const WORKSPACE_ITEMS: NavItem[] = [
	{ title: "Overview", icon: LayoutDashboard, path: "/" },
	{ title: "Documents", icon: FileText, path: "/documents" },
	{ title: "People", icon: Network, path: "/people" },
	{ title: "Table", icon: Table2, path: "/table" },
];

const SETTINGS_ITEMS: NavItem[] = [
	{ title: "General", icon: Settings, path: "/settings" },
	{ title: "Doc Types", icon: FileType, path: "/settings/doc-types" },
	{ title: "Fields", icon: ListTree, path: "/settings/fields" },
	{ title: "Tags", icon: Tags, path: "/settings/tags" },
];

const ALL_NAV_ITEMS: NavItem[] = [...WORKSPACE_ITEMS, ...SETTINGS_ITEMS];

const NAV_GROUPS: { label: string; items: NavItem[]; defaultOpen?: boolean }[] = [
	{ label: "Workspace", items: WORKSPACE_ITEMS, defaultOpen: true },
	{ label: "Settings", items: SETTINGS_ITEMS, defaultOpen: true },
];

function isNavActive(itemPath: string, currentPath: string): boolean {
	return (
		currentPath === itemPath ||
		(itemPath !== "/" && itemPath !== "/settings" && currentPath.startsWith(`${itemPath}/`))
	);
}

interface SidebarProps {
	ariaLabel: string;
	variant?: "desktop" | "mobile";
	onNavigate?: () => void;
	onDismiss?: () => void;
}

function SidebarCommandPalette({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const navigate = useNavigate();
	const handleSelect = useCallback(
		(path: string) => {
			onOpenChange(false);
			navigate(path);
		},
		[navigate, onOpenChange],
	);

	return (
		<CommandPalette open={open} onOpenChange={onOpenChange}>
			<CommandInput placeholder="Search pages..." />
			<CommandList>
				<CommandEmpty>No results found.</CommandEmpty>
				<CommandGroup heading="Navigation">
					{ALL_NAV_ITEMS.map((item) => (
						<CommandItem
							key={item.path}
							value={item.title}
							onSelect={() => handleSelect(item.path)}
						>
							<item.icon className="mr-2 h-4 w-4" strokeWidth={1.5} />
							<span>{item.title}</span>
						</CommandItem>
					))}
				</CommandGroup>
			</CommandList>
		</CommandPalette>
	);
}

function BogoSidebarBody({
	variant,
	onNavigate,
	onDismiss,
}: {
	variant?: SidebarProps["variant"];
	onNavigate?: () => void;
	onDismiss?: () => void;
}) {
	const { pathname } = useLocation();
	const userInfo = useUserInfo();
	const [searchOpen, setSearchOpen] = useState(false);

	const avatar = (
		<Avatar role="img" aria-label={`Avatar for ${userInfo.displayName}`}>
			<AvatarImage
				{...(userInfo.avatarUrl ? { src: userInfo.avatarUrl } : {})}
				alt=""
				className="object-cover"
			/>
			<AvatarFallback>{avatarInitial(userInfo.displayName)}</AvatarFallback>
		</Avatar>
	);

	return (
		<>
			<SidebarHeader>
				<SidebarBrand
					logo={<img src="/logo-24.png" alt="" width={24} height={24} />}
					name="bogo"
					version={`v${BOGO_VERSION}`}
					action={
						variant === "mobile" ? (
							<SidebarToggle
								mode="dismiss"
								dismissLabel="Close navigation"
								{...(onDismiss ? { onDismiss } : {})}
							/>
						) : (
							<SidebarToggle expandLabel="Expand sidebar" collapseLabel="Collapse sidebar" />
						)
					}
				/>
			</SidebarHeader>
			<SidebarNav aria-label="Main navigation">
				<SidebarSearch
					shortcut="⌘K"
					registerShortcut={variant !== "mobile"}
					onClick={(event) => {
						event.preventDefault();
						setSearchOpen(true);
					}}
				>
					Search pages…
				</SidebarSearch>
				{NAV_GROUPS.map((group) => (
					<SidebarGroup
						key={group.label}
						label={group.label}
						defaultOpen={group.defaultOpen ?? true}
					>
						{group.items.map((item) => {
							const Icon = item.icon;
							const active = isNavActive(item.path, pathname);
							return (
								<SidebarItem
									key={item.path}
									icon={<Icon className="h-4 w-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />}
									label={item.title}
									href={item.path}
									active={active}
									onClick={onNavigate}
								/>
							);
						})}
					</SidebarGroup>
				))}
			</SidebarNav>
			<SidebarFooter>
				<SidebarUser
					name={userInfo.displayName}
					email={userInfo.email ?? "CF Access"}
					avatar={avatar}
					tooltip={userInfo.displayName}
					signOutHref={ACCESS_LOGOUT_URL}
					signOutLabel="Sign out"
				/>
			</SidebarFooter>
			<SidebarCommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
		</>
	);
}

export function Sidebar({ ariaLabel, variant = "desktop", onNavigate, onDismiss }: SidebarProps) {
	return (
		<BasaltSidebar aria-label={ariaLabel} resizable={false}>
			<BogoSidebarBody
				variant={variant}
				{...(onNavigate ? { onNavigate } : {})}
				{...(onDismiss ? { onDismiss } : {})}
			/>
		</BasaltSidebar>
	);
}
