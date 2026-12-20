import { defineHandler } from "void";
import { z } from "zod";
import { parsePostMarkdown } from "@/features/blog/utils/frontmatter";
import { requireAdminOrSyncToken } from "@/features/admin/server/guard";
import { syncPost } from "@/features/blog/server/posts";

export const PUT = defineHandler.withValidator({
	body: z.object({
		slug: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/),
		markdown: z.string(),
	}),
})(async (c, { body }) => {
	const denied = requireAdminOrSyncToken(c);
	if (denied) return denied;
	const parsed = parsePostMarkdown(body.markdown);
	if (!parsed.ok) return c.json({ error: parsed.error }, 400);
	return c.json(await syncPost(c.env, body.slug, parsed.post));
});
