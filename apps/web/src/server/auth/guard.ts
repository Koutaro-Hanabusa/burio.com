import { createHash, timingSafeEqual } from "node:crypto";
import type { CloudContext } from "void";
import { getSession } from "void/auth";
import { env } from "void/env";

export function requireAdmin(c: CloudContext, redirectToLogin = false) {
	if (getSession()) return null;
	return redirectToLogin
		? c.redirect("/admin/login")
		: c.text("Unauthorized", 401);
}

const digest = (value: string) => createHash("sha256").update(value).digest();

export function requireAdminOrSyncToken(c: CloudContext) {
	const token = env.BLOG_SYNC_TOKEN;
	const header = c.req.header("Authorization") ?? "";
	if (token && timingSafeEqual(digest(header), digest(`Bearer ${token}`)))
		return null;
	return requireAdmin(c);
}
