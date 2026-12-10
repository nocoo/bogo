import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

const persistPath = process.env.BOGO_PERSIST_STATE || ".cloudflare/state";

export default defineConfig({
	publicDir: "static",
	plugins: [
		cloudflare({
			persistState: { path: persistPath },
			...(process.env.BOGO_PERSIST_STATE ? { inspectorPort: false } : {}),
		}),
	],
});
