import { describe, expect, it } from "vite-plus/test";
import { buildOgImageHtml } from "./build-og-html";

describe("buildOgImageHtml", () => {
	it("タイトル・抜粋・タグをエスケープして埋め込む", async () => {
		const html = String(
			await buildOgImageHtml({
				title: "<script>",
				excerpt: "a & b",
				tags: ["x", "<y>", "z", "fourth"],
			}),
		);
		expect(html).toContain("&lt;script&gt;");
		expect(html).toContain("a &amp; b");
		expect(html).toContain(">x</span");
		expect(html).toContain(">&lt;y&gt;</span");
		expect(html).not.toContain("fourth");
	});

	it("抜粋とタグがなければ出力しない", async () => {
		const html = String(
			await buildOgImageHtml({ title: "t", excerpt: null, tags: [] }),
		);
		expect(html).not.toContain("<p");
		expect(html).not.toContain("<span");
	});
});
