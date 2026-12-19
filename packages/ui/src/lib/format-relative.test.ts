import { describe, expect, it } from "bun:test";
import { formatRelativeTime } from "./format-relative.js";

describe("formatRelativeTime", () => {
	const now = new Date("2026-12-14T10:00:00Z");

	it("returns empty string for invalid timestamps", () => {
		expect(formatRelativeTime("not-a-date", now)).toBe("");
	});

	it("returns just now within one minute or future skew", () => {
		expect(formatRelativeTime("2026-12-14T09:59:30Z", now)).toBe("just now");
		expect(formatRelativeTime("2026-12-14T10:01:00Z", now)).toBe("just now");
	});

	it("formats minutes, hours, and days within a week", () => {
		expect(formatRelativeTime("2026-12-14T09:42:00Z", now)).toBe("18m ago");
		expect(formatRelativeTime("2026-12-14T07:00:00Z", now)).toBe("3h ago");
		expect(formatRelativeTime("2026-12-11T10:00:00Z", now)).toBe("3d ago");
	});

	it("formats older timestamps as short month and day", () => {
		expect(formatRelativeTime("2026-12-01T10:00:00Z", now)).toBe("Dec 1");
	});
});
