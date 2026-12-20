import { defineHandler, defineHead } from "void";
import { z } from "zod";
import { requireAdmin } from "@/features/admin/server/guard";
import { createPost } from "@/features/blog/server/posts";
import { parsePostMarkdown } from "@/features/blog/utils/frontmatter";
import { sitePageHead } from "@/utils/site-head";

export const head = defineHead(() =>
	sitePageHead({
		title: "新しい記事 | burio16.com",
		path: "/admin/blog/new",
		description: "burio16.com の新しいブログ記事",
		noIndex: true,
	}),
);

export const editorSchema = z
	.object({ markdown: z.string() })
	.transform(({ markdown }, ctx) => {
		const parsed = parsePostMarkdown(markdown);
		if (parsed.ok) return parsed.post;
		ctx.addIssue({ code: "custom", message: parsed.error, path: ["markdown"] });
		return z.NEVER;
	});

export const loader = defineHandler(async (c) => {
	const denied = requireAdmin(c, true);
	if (denied) return denied;
	return {};
});

export const action = defineHandler.withValidator({ body: editorSchema })(
	async (c, { body }) => {
		const denied = requireAdmin(c);
		if (denied) return denied;
		await createPost(c.env, body);
		return c.redirect("/admin/blog");
	},
);
