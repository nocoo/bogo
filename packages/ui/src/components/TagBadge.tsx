import { cva } from "class-variance-authority";
import type { CSSProperties } from "react";
import { getTagColors } from "../lib/tag-colors.js";
import { cn } from "../lib/utils.js";

const badgeVariants = cva(
	"bogo-tag inline-flex items-center rounded-basalt-full border font-medium truncate",
	{
		variants: {
			size: {
				sm: "px-2 py-0.5 text-basalt-sm max-w-[120px]",
				md: "px-2.5 py-0.5 text-basalt-md max-w-[160px]",
			},
		},
		defaultVariants: {
			size: "sm",
		},
	},
);

interface TagBadgeProps {
	name: string;
	color: string | null;
	size?: "sm" | "md";
	className?: string;
}

export function TagBadge({ name, color, size, className }: TagBadgeProps) {
	const light = getTagColors(color, "light");
	const dark = getTagColors(color, "dark");

	const style = {
		"--bogo-tag-bg": light.bg,
		"--bogo-tag-fg": light.text,
		"--bogo-tag-border": light.border,
		"--bogo-tag-bg-dark": dark.bg,
		"--bogo-tag-fg-dark": dark.text,
		"--bogo-tag-border-dark": dark.border,
	} as CSSProperties;

	return (
		<span className={cn(badgeVariants({ size }), className)} style={style} title={name}>
			{name}
		</span>
	);
}
