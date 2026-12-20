import path from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
	resolve: {
		alias: {
			"@": path.resolve(import.meta.dirname, "apps/src"),
		},
	},
	test: {
		include: ["apps/src/**/*.test.{ts,tsx}", "scripts/**/*.test.js"],
		environment: "jsdom",
		setupFiles: ["./apps/src/test/setup.ts"],
	},
	fmt: {
		useTabs: true,
		tabWidth: 2,
		printWidth: 80,
		singleQuote: false,
		jsxSingleQuote: false,
		quoteProps: "as-needed",
		trailingComma: "all",
		semi: true,
		arrowParens: "always",
		bracketSameLine: false,
		bracketSpacing: true,
		ignorePatterns: [
			// 記事のコードブロックは見せたい形そのもの（minify の出力など）なので整形しない
			"content/blog",
			"**/.next",
			"**/dist",
			"**/dev-dist",
			"**/.zed",
			"**/.vscode",
			"**/.claude",
			"**/routeTree.gen.ts",
			"**/worker-configuration.d.ts",
			"**/src-tauri",
			"**/.nuxt",
			"**/.expo",
			"**/.wrangler",
			"**/.alchemy",
			"**/.svelte-kit",
			"**/.source",
			"**/node_modules",
			"**/.git",
			"**/coverage",
			"**/build",
			"**/.cache",
			"**/.env*",
			"**/drizzle",
			"**/migrations",
		],
	},
	lint: {
		plugins: ["react", "typescript", "unicorn", "oxc", "import", "jsx-a11y"],
		categories: {
			correctness: "error",
		},
		env: {
			builtin: true,
			browser: true,
			node: true,
			es2024: true,
		},
		settings: {
			react: {
				version: "19.1.0",
			},
		},
		rules: {
			"no-unused-vars": [
				"error",
				{
					ignoreRestSiblings: true,
					argsIgnorePattern: "^_",
					varsIgnorePattern: "^_",
					caughtErrorsIgnorePattern: "^_",
					destructuredArrayIgnorePattern: "^_",
				},
			],
			"react/exhaustive-deps": "warn",
			"react/self-closing-comp": "error",
			"no-param-reassign": "error",
			"default-param-last": "error",
			"no-else-return": "error",
			"no-useless-concat": "error",
			"typescript/prefer-as-const": "error",
			"typescript/prefer-enum-initializers": "error",
			"typescript/no-inferrable-types": "error",
			"unicorn/prefer-number-properties": "error",
		},
		ignorePatterns: [
			"**/.next",
			"**/dist",
			"**/dev-dist",
			"**/.zed",
			"**/.vscode",
			"**/.claude",
			"**/routeTree.gen.ts",
			"**/worker-configuration.d.ts",
			"**/src-tauri",
			"**/.nuxt",
			"**/.expo",
			"**/.wrangler",
			"**/.alchemy",
			"**/.svelte-kit",
			"**/.source",
			"**/node_modules",
			"**/.git",
			"**/coverage",
			"**/build",
			"**/.cache",
			"**/.env*",
			"**/drizzle",
			"**/migrations",
		],
		// Void は pages の .server.ts 以外を自動でサーバー専用にしないため、server とそれ以外の境界を lint で守る。型だけの import は bundle に残らないので許可する
		overrides: [
			{
				files: [
					"apps/src/pages/**/*.tsx",
					"apps/src/features/*/*.{ts,tsx}",
					"apps/src/features/*/components/**",
					"apps/src/features/*/hooks/**",
					"apps/src/features/*/utils/**",
					"apps/src/components/**",
					"apps/src/hooks/**",
					"apps/src/utils/**",
					"apps/src/lib/**",
				],
				rules: {
					"no-restricted-imports": [
						"error",
						{
							patterns: [
								{
									regex: "^(@/|\\.\\.?/)(.+/)?server(/|$)",
									allowTypeImports: true,
									message:
										"server はサーバー専用です。pages の .server.ts か routes から呼んでください",
								},
							],
						},
					],
				},
			},
			{
				files: ["apps/src/features/*/server/**"],
				rules: {
					"no-restricted-imports": [
						"error",
						{
							patterns: [
								{
									group: ["@/features/**", "!@/features/*/server/**"],
									allowTypeImports: true,
									message:
										"features/*/server から server 以外の features は読めません。両側で使うものは utils に置いてください",
								},
								{
									regex: "^(\\.\\./)+(components|hooks|utils|types)(/|$)",
									allowTypeImports: true,
									message:
										"features/*/server から server 以外の features は読めません。両側で使うものは utils に置いてください",
								},
							],
						},
					],
				},
			},
			{
				files: ["apps/src/routes/**"],
				rules: {
					"no-restricted-imports": [
						"error",
						{
							patterns: [
								{
									group: ["@/features/**", "!@/features/*/server/**"],
									allowTypeImports: true,
									message:
										"routes から読める features は features/*/server だけです",
								},
							],
						},
					],
				},
			},
		],
		options: {
			typeAware: true,
			typeCheck: true,
		},
	},
	staged: {
		"*.{js,ts,cjs,mjs,d.cts,d.mts,d.ts,jsx,tsx}": "vp lint --fix",
		"*.{js,ts,cjs,mjs,d.cts,d.mts,d.ts,jsx,tsx,json,jsonc,css}": "vp fmt",
	},
});
