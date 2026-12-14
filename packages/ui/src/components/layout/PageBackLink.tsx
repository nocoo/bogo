import { Button } from "@nocoo/basalt";
import { ArrowLeft } from "@nocoo/basalt/icons";
import type { ReactNode } from "react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

/**
 * Standard back control for detail / editor pages.
 *
 * - Icon-only (no children): outlined square button anchored left of the title row.
 * - With children: low-weight ghost link (`← Label`).
 *
 * Prefer `to` (Link) for list parents. Use `onClick` only when navigation is
 * custom (tests, conditional history).
 */
export function PageBackLink({
	to,
	onClick,
	ariaLabel,
	children,
	className,
}: {
	to?: string;
	onClick?: () => void;
	ariaLabel: string;
	children?: ReactNode;
	className?: string;
}) {
	const withLabel = children != null && children !== false;
	const variant = withLabel ? "ghost" : "outline";
	const classes = cn(
		"shrink-0 text-basalt-muted-foreground hover:text-basalt-foreground",
		!withLabel && "h-9 w-9",
		className,
	);
	const content = (
		<>
			<ArrowLeft
				className={cn("shrink-0", withLabel ? "h-3.5 w-3.5" : "h-4 w-4")}
				strokeWidth={1.75}
				aria-hidden="true"
			/>
			{withLabel ? <span>{children}</span> : null}
		</>
	);

	if (to) {
		return (
			<Button asChild variant={variant} size={withLabel ? "sm" : "icon"} className={classes}>
				<Link to={to} aria-label={ariaLabel}>
					{content}
				</Link>
			</Button>
		);
	}

	return (
		<Button
			variant={variant}
			size={withLabel ? "sm" : "icon"}
			onClick={onClick}
			aria-label={ariaLabel}
			className={classes}
		>
			{content}
		</Button>
	);
}
