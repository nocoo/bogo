import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const rootDir = import.meta.dirname;

export default defineConfig({
	plugins: [
		react(),
		tailwindcss(),
		{
			name: "restore-static-gitkeep",
			closeBundle() {
				writeFileSync(resolve(rootDir, "../worker/static/.gitkeep"), "");
			},
		},
	],
	resolve: {
		alias: {
			"@": resolve(rootDir, "./src"),
		},
	},
	build: {
		outDir: "../worker/static",
		emptyOutDir: true,
	},
	server: {
		host: "127.0.0.1",
		port: 7036,
		strictPort: true,
		allowedHosts: ["bogo.dev.hexly.ai"],
		proxy: {
			"/api": {
				target: "http://127.0.0.1:37036",
				changeOrigin: true,
			},
		},
	},
});
