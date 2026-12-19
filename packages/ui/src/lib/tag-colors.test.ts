import { describe, expect, it } from "bun:test";
import { getTagColors, PRESET_HEX_VALUES } from "./tag-colors.js";

describe("getTagColors", () => {
	it("returns fallback gray for null color", () => {
		const tokens = getTagColors(null);
		expect(tokens).toEqual({ bg: "#f3f4f6", text: "#374151", border: "#d1d5db" });
	});

	it("returns preset tokens for known hex", () => {
		const tokens = getTagColors("#3b82f6");
		expect(tokens).toEqual({ bg: "#eff6ff", text: "#1e40af", border: "#bfdbfe" });
	});

	it("is case-insensitive for preset lookup", () => {
		const tokens = getTagColors("#3B82F6");
		expect(tokens).toEqual({ bg: "#eff6ff", text: "#1e40af", border: "#bfdbfe" });
	});

	it("computes tokens for custom hex not in preset", () => {
		const tokens = getTagColors("#ff00ff");
		expect(tokens.bg).toMatch(/^rgb\(/);
		expect(tokens.text).toMatch(/^rgb\(/);
		expect(tokens.border).toMatch(/^rgb\(/);
	});

	it("computes accessible contrast for light colors", () => {
		const tokens = getTagColors("#ffff00");
		expect(tokens.text).toMatch(/^rgb\(/);
		const match = tokens.text.match(/rgb\((\d+),(\d+),(\d+)\)/);
		expect(match).not.toBeNull();
		const r = Number(match?.[1]);
		const g = Number(match?.[2]);
		const b = Number(match?.[3]);
		expect(r + g + b).toBeLessThan(255 * 3);
	});

	it("exposes 12 preset hex values", () => {
		expect(PRESET_HEX_VALUES).toHaveLength(12);
		for (const hex of PRESET_HEX_VALUES) {
			expect(hex).toMatch(/^#[0-9a-f]{6}$/);
		}
	});

	it("returns dark-mode fallback and preset tokens", () => {
		expect(getTagColors(null, "dark")).toEqual({
			bg: "hsl(0 0% 18%)",
			text: "hsl(0 0% 84%)",
			border: "hsl(0 0% 28%)",
		});
		const blue = getTagColors("#3b82f6", "dark");
		expect(blue.bg).toContain("hsl(");
		expect(blue.text).toContain("hsl(");
		expect(blue.border).toContain("hsl(");
	});

	it("computes high-contrast dark tokens for dark custom colors", () => {
		const darkCustom = getTagColors("#111133", "dark");
		expect(darkCustom.bg).toMatch(/^rgb\(/);
		expect(darkCustom.text).toMatch(/^rgb\(/);
		expect(darkCustom.border).toMatch(/^rgb\(/);
		const match = darkCustom.text.match(/rgb\((\d+),(\d+),(\d+)\)/);
		expect(match).not.toBeNull();
		const sum = Number(match?.[1]) + Number(match?.[2]) + Number(match?.[3]);
		expect(sum).toBeGreaterThan(255);

		const brightCustom = getTagColors("#ffff00", "dark");
		expect(brightCustom.text).toBe("rgb(255,255,0)");
	});
});
