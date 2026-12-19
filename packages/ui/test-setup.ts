import { afterEach } from "bun:test";
import { cleanup } from "@testing-library/react";
import { GlobalWindow } from "happy-dom";

const win = new GlobalWindow({ url: "http://localhost/" });
const skipKeys = new Set([
	"undefined",
	"NaN",
	"Infinity",
	"globalThis",
	"Function",
	"Object",
	"Array",
	"String",
	"Number",
	"Boolean",
	"Symbol",
	"Error",
	"TypeError",
	"RangeError",
	"SyntaxError",
	"ReferenceError",
	"URIError",
	"EvalError",
	"Map",
	"Set",
	"WeakMap",
	"WeakSet",
	"Promise",
	"RegExp",
	"Date",
	"Math",
	"JSON",
	"Reflect",
	"Proxy",
	"ArrayBuffer",
	"DataView",
	"Int8Array",
	"Uint8Array",
	"Uint8ClampedArray",
	"Int16Array",
	"Uint16Array",
	"Int32Array",
	"Uint32Array",
	"Float32Array",
	"Float64Array",
	"BigInt64Array",
	"BigUint64Array",
	"BigInt",
	"parseInt",
	"parseFloat",
	"isNaN",
	"isFinite",
	"decodeURI",
	"decodeURIComponent",
	"encodeURI",
	"encodeURIComponent",
	"fetch",
	"Headers",
	"Request",
	"Response",
	"AbortController",
	"AbortSignal",
	"URL",
	"URLSearchParams",
	"FormData",
	"Blob",
	"File",
	"crypto",
	"TextEncoder",
	"TextDecoder",
	"setTimeout",
	"clearTimeout",
	"setInterval",
	"clearInterval",
	"queueMicrotask",
	"console",
	"performance",
	"structuredClone",
	"atob",
	"btoa",
]);

for (const key of Object.getOwnPropertyNames(win)) {
	if (skipKeys.has(key)) continue;
	if (key in globalThis) continue;
	const desc = Object.getOwnPropertyDescriptor(win, key);
	if (!desc) continue;
	try {
		Object.defineProperty(globalThis, key, desc);
	} catch {
		// Ignore non-configurable host globals.
	}
}

for (const key of [
	"document",
	"navigator",
	"location",
	"history",
	"localStorage",
	"sessionStorage",
	"HTMLElement",
	"Element",
	"Node",
	"Text",
	"Comment",
	"DocumentFragment",
	"Event",
	"CustomEvent",
	"MutationObserver",
	"DOMParser",
	"NodeFilter",
	"Range",
	"Selection",
	"getComputedStyle",
	"matchMedia",
	"requestAnimationFrame",
	"cancelAnimationFrame",
	"innerWidth",
	"innerHeight",
] as const) {
	const value = (win as unknown as Record<string, unknown>)[key];
	if (value === undefined) continue;
	try {
		Object.defineProperty(globalThis, key, {
			value:
				typeof value === "function" && key[0] === key[0].toLowerCase() ? value.bind(win) : value,
			writable: true,
			configurable: true,
		});
	} catch {
		// Ignore non-configurable host globals.
	}
}
Object.defineProperty(globalThis, "window", {
	value: globalThis,
	writable: true,
	configurable: true,
});
Object.defineProperty(globalThis, "self", {
	value: globalThis,
	writable: true,
	configurable: true,
});

class MemoryStorage implements Storage {
	private store = new Map<string, string>();
	get length(): number {
		return this.store.size;
	}
	clear(): void {
		this.store.clear();
	}
	getItem(key: string): string | null {
		return this.store.get(key) ?? null;
	}
	key(index: number): string | null {
		return Array.from(this.store.keys())[index] ?? null;
	}
	removeItem(key: string): void {
		this.store.delete(key);
	}
	setItem(key: string, value: string): void {
		this.store.set(key, String(value));
	}
}

if (typeof globalThis.localStorage === "undefined") {
	Object.defineProperty(globalThis, "localStorage", {
		value: new MemoryStorage(),
		writable: true,
		configurable: true,
	});
}
if (typeof globalThis.sessionStorage === "undefined") {
	Object.defineProperty(globalThis, "sessionStorage", {
		value: new MemoryStorage(),
		writable: true,
		configurable: true,
	});
}
if (!globalThis.HTMLElement.prototype.hasPointerCapture) {
	globalThis.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!globalThis.HTMLElement.prototype.setPointerCapture) {
	globalThis.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!globalThis.HTMLElement.prototype.releasePointerCapture) {
	globalThis.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!globalThis.HTMLElement.prototype.scrollIntoView) {
	globalThis.HTMLElement.prototype.scrollIntoView = () => {};
}

afterEach(() => {
	cleanup();
});
