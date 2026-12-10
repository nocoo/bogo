import { bindings, defineConfig } from "cf/config";

export default defineConfig((ctx) => {
	if (ctx.mode === "test") {
		return {
			worker: {
				name: "bogo-test",
				compatibilityDate: "2025-03-14",
				entrypoint: process.env.BOGO_TEST_ENTRYPOINT || "src/index.ts",
				workersDev: false,
				previewUrls: false,
				assets: {
					notFoundHandling: "single-page-application",
					runWorkerFirst: ["/api/*"],
				},
				env: {
					ENVIRONMENT: bindings.text("test"),
					CF_ACCESS_TEAM_DOMAIN: bindings.text("test.cloudflareaccess.com"),
					CF_ACCESS_AUD: bindings.text("bogo-local-test"),
					DB: bindings.d1({
						name: "bogo",
						id: "11111111-1111-4111-8111-111111111111",
					}),
					ASSETS: bindings.assets(),
				},
			},
		};
	}

	const isProd = ctx.mode === "production";
	return {
		worker: {
			name: "bogo",
			compatibilityDate: "2025-03-14",
			entrypoint: "src/index.ts",
			workersDev: false,
			previewUrls: false,
			assets: {
				notFoundHandling: "single-page-application",
				runWorkerFirst: ["/api/*"],
			},
			...(isProd
				? {
						domains: ["bogo.hexly.ai", "api.bogo.hexly.ai"],
					}
				: {}),
			env: {
				ENVIRONMENT: bindings.text(isProd ? "production" : "development"),
				DB: bindings.d1({
					name: "bogo",
					id: "128a2c4f-1819-4747-9704-e296b905a8ef",
				}),
				ASSETS: bindings.assets(),
			},
		},
	};
});
