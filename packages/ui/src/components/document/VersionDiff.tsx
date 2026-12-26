import type { DocumentVersion } from "@bogo/shared";
import { Skeleton } from "@nocoo/basalt";
import { useTheme } from "@nocoo/basalt/providers/theme";
import { useQuery } from "@tanstack/react-query";
import { lazy, Suspense } from "react";
import { api } from "../../lib/api/index.js";
import { documentKeys } from "../../models/document.model.js";

const LazyMultiFileDiff = lazy(() =>
	import("@pierre/diffs/react").then((m) => ({ default: m.MultiFileDiff })),
);

/**
 * Diff view between two document versions. The list endpoint
 * `GET /documents/:id/versions` is a summary (no `content`), so this
 * component fetches each version's body on demand via
 * `GET /documents/:id/versions/:version`. Pass version numbers, not
 * full DocumentVersion objects.
 */
export function VersionDiff({
	wid,
	documentId,
	oldVersion,
	newVersion,
}: {
	wid: string;
	documentId: string;
	oldVersion: number;
	newVersion: number;
}) {
	const { theme } = useTheme();
	const oldQ = useQuery({
		queryKey: documentKeys.version(wid, documentId, oldVersion),
		queryFn: () => api.documents.getVersion(wid, documentId, oldVersion),
	});
	const newQ = useQuery({
		queryKey: documentKeys.version(wid, documentId, newVersion),
		queryFn: () => api.documents.getVersion(wid, documentId, newVersion),
	});

	if (oldQ.isLoading || newQ.isLoading) {
		return (
			<div className="space-y-2 py-2" role="status" aria-busy="true" aria-label="Loading diff">
				<Skeleton variant="line" width="55%" height={11} />
				<Skeleton variant="block" width="100%" height={72} />
			</div>
		);
	}

	if (oldQ.error || newQ.error || !oldQ.data || !newQ.data) {
		return (
			<div
				role="alert"
				className="rounded-basalt-md border border-basalt-danger/25 bg-basalt-danger-tint p-3 text-basalt-sm text-basalt-danger"
			>
				Failed to load version content.
			</div>
		);
	}

	const oldV: DocumentVersion = oldQ.data;
	const newV: DocumentVersion = newQ.data;

	return (
		<div className="space-y-3">
			<div className="flex items-center gap-2 text-xs text-basalt-muted-foreground">
				<span>
					Comparing v{oldV.version} → v{newV.version}
				</span>
			</div>
			{oldV.title !== newV.title && (
				<div className="rounded-basalt-md border border-basalt-border p-2 text-xs">
					<span className="text-basalt-muted-foreground">Title: </span>
					<span className="line-through text-basalt-danger">{oldV.title}</span>
					<span className="mx-1">→</span>
					<span className="text-basalt-success">{newV.title}</span>
				</div>
			)}
			<Suspense
				fallback={
					<div className="space-y-2 py-2" role="status" aria-busy="true" aria-label="Loading diff">
						<Skeleton variant="block" width="100%" height={72} />
					</div>
				}
			>
				<LazyMultiFileDiff
					oldFile={{ name: "document.md", contents: oldV.content, lang: "markdown" }}
					newFile={{ name: "document.md", contents: newV.content, lang: "markdown" }}
					options={{
						diffStyle: "unified",
						themeType: theme,
						theme: { dark: "github-dark", light: "github-light" },
					}}
				/>
			</Suspense>
		</div>
	);
}
