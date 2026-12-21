import { defineHandler } from "void";
import { requireAdminOrSyncToken } from "@/features/admin/server/guard";
import { imageExtensions, putImage } from "@/features/blog/server/images";

export const POST = defineHandler(async (c) => {
	const denied = requireAdminOrSyncToken(c);
	if (denied) return denied;
	const file = (await c.req.formData()).get("file");
	if (!(file instanceof File))
		return c.json({ error: "No file provided" }, 400);
	if (!imageExtensions.has(file.type))
		return c.json({ error: "Unsupported image type" }, 400);
	if (file.size > 10 * 1024 * 1024)
		return c.json({ error: "File too large (max 10MB)" }, 400);
	const key = await putImage(c.env.R2_BUCKET, file);
	return c.json({ url: `/r2/${key}`, key });
});
