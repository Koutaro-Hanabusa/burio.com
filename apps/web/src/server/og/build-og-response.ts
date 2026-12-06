import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/d1";
import { OgImageResponse } from "void/image";
import { posts } from "../schema";
import { buildOgImageHtml } from "./build-og-html";

interface BuildOgResponseOptions {
	d1: D1Database;
	id: number;
}

export async function buildOgResponse({
	d1,
	id,
}: BuildOgResponseOptions): Promise<Response> {
	try {
		const rows = await drizzle(d1)
			.select({
				title: posts.title,
				excerpt: posts.excerpt,
				tags: posts.tags,
				published: posts.published,
			})
			.from(posts)
			.where(eq(posts.id, id))
			.limit(1);

		const row = rows[0];
		if (!row || row.published !== 1) {
			return new Response("Not Found", { status: 404 });
		}

		const tags: string[] = row.tags ? JSON.parse(row.tags) : [];

		return new OgImageResponse(
			buildOgImageHtml({ title: row.title, excerpt: row.excerpt, tags }),
			{ lang: "ja", font: ["Noto Sans CJK JP", "sans-serif"] },
		);
	} catch (error) {
		console.error("OG image generation error:", error);
		return new Response("Internal Server Error", { status: 500 });
	}
}
