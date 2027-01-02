import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
	await page.route("**/api/**", async (route) => {
		const path = new URL(route.request().url()).pathname;
		const document = {
			id: "layout-doc",
			workspaceId: "layout-workspace",
			title: "Layout regression",
			content: "A long document.\n\n".repeat(60),
			version: 1,
			tags: [],
			updatedAt: "2026-09-10T08:00:00Z",
		};
		const person = {
			id: "layout-person-root",
			workspaceId: "layout-workspace",
			name: "Ada Lovelace",
			title: "Chief Executive Officer",
			avatarUrl: null,
			managerId: null,
			dottedManagerId: null,
			isRoot: true,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		};
		let data: unknown = [];
		if (path === "/api/workspaces") {
			data = [{ id: document.workspaceId, name: "Layout workspace" }];
		} else if (path === `/api/w/${document.workspaceId}/documents`) {
			data = [document];
		} else if (path === `/api/w/${document.workspaceId}/persons`) {
			data = [person];
		} else if (path === `/api/w/${document.workspaceId}/persons/${person.id}/documents`) {
			data = [document];
		} else if (path.endsWith(`/documents/${document.id}`)) {
			data = document;
		} else if (path.endsWith("/versions")) {
			data = [
				{ id: "version-1", version: 1, title: document.title, createdAt: document.updatedAt },
			];
		}
		await route.fulfill({ json: { data } });
	});
});

test("sidebar logo and navigation follow the shared rail geometry", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/documents");
	await expect(page.getByRole("button", { name: "Collapse sidebar", exact: true })).toBeVisible();

	const geometry = () =>
		page.evaluate(() => {
			const rail = document.querySelector("[data-basalt-sidebar]")?.getBoundingClientRect();
			const sidebar = document.querySelector("[data-basalt-sidebar]");
			const mark =
				sidebar?.querySelector('[data-slot="sidebar-brand-logo"] img') ??
				sidebar?.querySelector('[data-slot="sidebar-brand-logo"]');
			const logo = mark?.getBoundingClientRect();
			const row = sidebar?.querySelector("nav [data-sidebar-row]")?.getBoundingClientRect();
			if (!rail || !logo || !row) throw new Error("Sidebar geometry is missing");
			return {
				railWidth: Math.round(rail.width),
				logoLeft: Math.round(logo.x - rail.x),
				logoCentre: logo.x + logo.width / 2 - rail.x,
				rowLeft: Math.round(row.x - rail.x),
			};
		});

	const expanded = await geometry();
	expect(expanded.railWidth).toBe(240);
	expect(expanded.logoLeft - expanded.rowLeft).toBe(6);

	await page.getByRole("button", { name: "Collapse sidebar", exact: true }).click();
	await expect(page.getByRole("button", { name: "Expand sidebar", exact: true })).toBeVisible();
	await page.waitForTimeout(400);

	const collapsed = await geometry();
	expect(collapsed.railWidth).toBe(68);
	expect(Math.abs(collapsed.logoCentre - collapsed.railWidth / 2)).toBeLessThanOrEqual(1);
});

test("expanded sidebar exposes Cloudflare Access sign out", async ({ page }) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/");
	await expect(page.getByRole("link", { name: "Sign out", exact: true })).toHaveAttribute(
		"href",
		"/cdn-cgi/access/logout",
	);
});

test("mobile navigation drawer opens, dismisses, and returns focus to the menu button", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/documents");
	const menu = page.getByRole("button", { name: "Open navigation menu", exact: true });
	await menu.click();
	const drawer = page.getByRole("dialog");
	await expect(drawer).toBeVisible();
	await expect(drawer.getByRole("button", { name: "Close navigation", exact: true })).toBeVisible();
	await drawer.getByRole("button", { name: "Close navigation", exact: true }).click();
	await expect(drawer).toBeHidden();
	await expect(menu).toBeFocused();
});

test("long mobile documents use document scrolling with sticky header and keep details reachable", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/documents/layout-doc");
	await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue(
		"Layout regression",
	);
	await expect(page.getByRole("heading", { name: "Version History", exact: true })).toBeAttached();
	expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeGreaterThan(844);

	const details = page.getByRole("complementary", { name: "Document details" });
	await details.scrollIntoViewIfNeeded();
	await expect(details.getByLabel("Event date")).toBeInViewport();
	expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
	const island = page.locator("main [data-basalt-surface-root]");
	expect(await island.evaluate((element) => element.scrollTop)).toBe(0);
	const headerTop = await page
		.locator("[data-basalt-header]")
		.evaluate((element) => Math.round(element.getBoundingClientRect().top));
	expect(headerTop).toBe(0);
});

test("people chart detail panels leave unclipped clearance for floating shadows", async ({
	page,
}) => {
	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/people");
	await page.getByText("Ada Lovelace", { exact: true }).click();

	const editPanel = page.locator('[data-slot="edit-person-panel"]');
	const docTimeline = page.locator('[data-slot="person-doc-timeline"]');
	await expect(editPanel).toBeVisible();
	await expect(docTimeline).toBeVisible();

	const desktop = await page.evaluate(() => {
		const canvas = document.querySelector(".person-tree")?.getBoundingClientRect();
		const wrapper = document.querySelector('[data-slot="person-detail-panels"]');
		const edit = document.querySelector('[data-slot="edit-person-panel"]')?.getBoundingClientRect();
		const docs = document
			.querySelector('[data-slot="person-doc-timeline"]')
			?.getBoundingClientRect();
		if (!canvas || !wrapper || !edit || !docs) throw new Error("People detail panels missing");
		const style = getComputedStyle(wrapper);
		return {
			overflowX: style.overflowX,
			overflowY: style.overflowY,
			editTopInset: edit.top - canvas.top,
			editLeftInset: edit.left - canvas.left,
			editBottomInset: canvas.bottom - edit.bottom,
			docsTopInset: docs.top - canvas.top,
			docsRightInset: canvas.right - docs.right,
			docsBottomInset: canvas.bottom - docs.bottom,
		};
	});

	expect(desktop.overflowX).toBe("visible");
	expect(desktop.overflowY).toBe("visible");
	expect(desktop.editTopInset).toBeGreaterThanOrEqual(16);
	expect(desktop.editLeftInset).toBeGreaterThanOrEqual(20);
	expect(desktop.editBottomInset).toBeGreaterThanOrEqual(28);
	expect(desktop.docsTopInset).toBeGreaterThanOrEqual(16);
	expect(desktop.docsRightInset).toBeGreaterThanOrEqual(20);
	expect(desktop.docsBottomInset).toBeGreaterThanOrEqual(28);

	await page.setViewportSize({ width: 768, height: 800 });
	const narrow = await page.evaluate(() => {
		const wrapper = document.querySelector('[data-slot="person-detail-panels"]');
		if (!wrapper) throw new Error("People detail wrapper missing");
		const style = getComputedStyle(wrapper);
		return {
			paddingTop: Number.parseFloat(style.paddingTop),
			paddingRight: Number.parseFloat(style.paddingRight),
			paddingBottom: Number.parseFloat(style.paddingBottom),
			paddingLeft: Number.parseFloat(style.paddingLeft),
		};
	});

	expect(narrow.paddingTop).toBeGreaterThanOrEqual(12);
	expect(narrow.paddingRight).toBeGreaterThanOrEqual(20);
	expect(narrow.paddingBottom).toBeGreaterThanOrEqual(28);
	expect(narrow.paddingLeft).toBeGreaterThanOrEqual(20);
});

test("documents list shows skeleton during load and supports inline search", async ({ page }) => {
	let releaseDocs!: () => void;
	const docsGate = new Promise<void>((resolve) => {
		releaseDocs = resolve;
	});

	await page.route("**/api/w/layout-workspace/documents", async (route) => {
		await docsGate;
		await route.fulfill({
			json: {
				data: [
					{
						id: "layout-doc",
						workspaceId: "layout-workspace",
						title: "Layout regression",
						typeId: null,
						eventDate: "2026-09-10",
						version: 2,
						tags: [],
						personIds: [],
						updatedAt: "2026-09-10T08:00:00Z",
					},
				],
			},
		});
	});

	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/documents");
	await expect(page.getByRole("heading", { name: "Documents", exact: true })).toBeVisible();
	await expect(page.locator('[data-slot="documents-skeleton"]')).toBeVisible();

	releaseDocs();
	await expect(page.getByRole("link", { name: "Open Layout regression" })).toBeVisible();

	const search = page.getByRole("textbox", { name: "Search documents" });
	await search.fill("nonexistent");
	await expect(page.getByText("No matching documents")).toBeVisible();
	await page.getByRole("button", { name: "Clear filters" }).click();
	await expect(page.getByRole("link", { name: "Open Layout regression" })).toBeVisible();
});

test("document editor anchors back button left of title, shows skeleton, and fills desktop viewport height", async ({
	page,
}) => {
	let releaseDoc!: () => void;
	const docGate = new Promise<void>((resolve) => {
		releaseDoc = resolve;
	});

	await page.route("**/api/w/layout-workspace/documents/layout-doc", async (route) => {
		await docGate;
		await route.fulfill({
			json: {
				data: {
					id: "layout-doc",
					workspaceId: "layout-workspace",
					title: "Layout regression",
					content: "# Heading\n\n".concat("Long paragraph content.\n\n".repeat(40)),
					typeId: null,
					eventDate: "2026-09-10",
					version: 1,
					tags: [],
					updatedAt: "2026-09-10T08:00:00Z",
				},
			},
		});
	});

	await page.setViewportSize({ width: 1440, height: 900 });
	await page.goto("/documents/layout-doc");
	await expect(page.locator('[data-slot="document-editor-skeleton"]')).toBeVisible();

	releaseDoc();
	await expect(page.getByRole("textbox", { name: "Document title" })).toHaveValue(
		"Layout regression",
	);

	const metrics = await page.evaluate(() => {
		const island = document.querySelector("main [data-basalt-surface-root]") as HTMLElement | null;
		const back = document
			.querySelector('button[aria-label="Back to documents"]')
			?.getBoundingClientRect();
		const title = document
			.querySelector('input[aria-label="Document title"]')
			?.getBoundingClientRect();
		const markdown = document.querySelector('[data-slot="markdown-pane"]')?.getBoundingClientRect();
		const preview = document.querySelector('[data-slot="preview-pane"]')?.getBoundingClientRect();
		if (!island || !back || !title || !markdown || !preview) {
			throw new Error("Document editor geometry is missing");
		}
		const islandRect = island.getBoundingClientRect();
		const padBottom = Number.parseFloat(getComputedStyle(island).paddingBottom);
		return {
			backRight: back.right,
			titleLeft: title.left,
			markdownHeight: Math.round(markdown.height),
			previewHeight: Math.round(preview.height),
			markdownBottomGap: Math.round(islandRect.bottom - padBottom - markdown.bottom),
			previewBottomGap: Math.round(islandRect.bottom - padBottom - preview.bottom),
			islandOverflow: island.scrollHeight - island.clientHeight,
		};
	});

	expect(metrics.backRight).toBeLessThanOrEqual(metrics.titleLeft);
	expect(Math.abs(metrics.markdownHeight - metrics.previewHeight)).toBeLessThanOrEqual(2);
	expect(metrics.markdownHeight).toBeGreaterThan(500);
	expect(Math.abs(metrics.markdownBottomGap)).toBeLessThanOrEqual(2);
	expect(Math.abs(metrics.previewBottomGap)).toBeLessThanOrEqual(2);
	expect(metrics.islandOverflow).toBeLessThanOrEqual(2);

	await page.getByRole("radio", { name: "Read" }).click();
	await expect(page.locator('[data-slot="markdown-pane"]')).toBeHidden();
	await expect(page.locator('[data-slot="preview-pane"]')).toBeVisible();

	await page.getByRole("radio", { name: "Write" }).click();
	await expect(page.locator('[data-slot="markdown-pane"]')).toBeVisible();
	await expect(page.locator('[data-slot="preview-pane"]')).toBeHidden();
});

test("people chart supports one-click star, node collapse, keyboard shortcuts, and starred-path option", async ({
	page,
}) => {
	const peopleState = [
		{
			id: "p-root",
			workspaceId: "layout-workspace",
			name: "Wei Chen",
			title: "CEO",
			avatarUrl: null,
			managerId: null,
			dottedManagerId: null,
			isRoot: true,
			isStarred: false,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		},
		{
			id: "p-eng",
			workspaceId: "layout-workspace",
			name: "Mina Park",
			title: "VP Engineering",
			avatarUrl: null,
			managerId: "p-root",
			dottedManagerId: null,
			isRoot: false,
			isStarred: false,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		},
		{
			id: "p-star",
			workspaceId: "layout-workspace",
			name: "Aiko Tanaka",
			title: "Staff Engineer",
			avatarUrl: null,
			managerId: "p-eng",
			dottedManagerId: null,
			isRoot: false,
			isStarred: false,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		},
		{
			id: "p-prod",
			workspaceId: "layout-workspace",
			name: "Lina Rossi",
			title: "VP Product",
			avatarUrl: null,
			managerId: "p-root",
			dottedManagerId: null,
			isRoot: false,
			isStarred: false,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		},
		{
			id: "p-pm",
			workspaceId: "layout-workspace",
			name: "Harper Quinn",
			title: "Product Manager",
			avatarUrl: null,
			managerId: "p-prod",
			dottedManagerId: null,
			isRoot: false,
			isStarred: false,
			tags: [],
			createdAt: "2026-09-10T08:00:00Z",
			updatedAt: "2026-09-10T08:00:00Z",
		},
	];

	await page.route("**/api/w/layout-workspace/persons**", async (route) => {
		const req = route.request();
		const url = new URL(req.url());
		if (req.method() === "PUT" && url.pathname.endsWith("/p-star")) {
			const body = req.postDataJSON() as { isStarred?: boolean };
			const target = peopleState.find((p) => p.id === "p-star");
			if (target && body.isStarred !== undefined) {
				target.isStarred = body.isStarred;
			}
			await route.fulfill({ json: { data: target } });
			return;
		}
		if (url.pathname === "/api/w/layout-workspace/persons") {
			await route.fulfill({ json: { data: peopleState } });
			return;
		}
		await route.fulfill({ json: { data: [] } });
	});

	await page.setViewportSize({ width: 1280, height: 800 });
	await page.goto("/people");
	await expect(page.getByText("Aiko Tanaka", { exact: true })).toBeVisible();
	await expect(page.getByText("Harper Quinn", { exact: true })).toBeVisible();

	// One-click star Aiko Tanaka without opening edit panel
	await page.getByRole("button", { name: "Star Aiko Tanaka" }).click({ force: true });
	await expect(page.getByRole("button", { name: "Unstar Aiko Tanaka" })).toBeVisible();
	await expect(page.locator('[data-slot="edit-person-panel"]')).toBeHidden();

	// Press C (Collapse all) with default unchecked "Collapse starred":
	// Aiko Tanaka stays visible while unstarred Product report Harper Quinn collapses
	await page.keyboard.press("c");
	await expect(page.getByText("Aiko Tanaka", { exact: true })).toBeVisible();
	await expect(page.getByText("Harper Quinn", { exact: true })).toBeHidden();

	// Check "Collapse starred" and press C: collapses everything into Wei Chen
	await page.getByRole("checkbox", { name: "Collapse starred" }).click();
	await page.keyboard.press("c");
	await expect(page.getByText("Wei Chen", { exact: true })).toBeVisible();
	await expect(page.getByText("Aiko Tanaka", { exact: true })).toBeHidden();

	// Press E (Expand all): restores every node
	await page.keyboard.press("e");
	await expect(page.getByText("Aiko Tanaka", { exact: true })).toBeVisible();
	await expect(page.getByText("Harper Quinn", { exact: true })).toBeVisible();
});
