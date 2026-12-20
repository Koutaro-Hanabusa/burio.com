import { defineEnv, string } from "void/env";

export default defineEnv({
	AUTH_GITHUB_CLIENT_ID: string().optional(),
	AUTH_GITHUB_CLIENT_SECRET: string().optional(),
	ADMIN_GITHUB_ID: string().optional(),
	BETTER_AUTH_SECRET: string().optional(),
	BLOG_SYNC_TOKEN: string().optional(),
});
