import { describe, expect, it } from "vite-plus/test";
import {
	newPostMarkdown,
	parsePostMarkdown,
	stringifyPostMarkdown,
} from "./frontmatter";

const post = {
	title: 'React: "入門" と It\'s',
	content: "\n# 見出し\n\n---\n本文",
	excerpt: "概要",
	coverImage: "/r2/images/a.png",
	tags: ["React", "a, b"],
	published: true,
};

describe("parsePostMarkdown", () => {
	it("stringify した md を同じ値に戻す", () => {
		expect(parsePostMarkdown(stringifyPostMarkdown(post))).toEqual({
			ok: true,
			post,
		});
	});

	it("手書きの YAML サブセットを読む", () => {
		const parsed = parsePostMarkdown(
			[
				"---",
				"title: React: 入門",
				"excerpt: 'It''s'",
				"tags:",
				"  - React",
				"  - TypeScript",
				"published: true",
				"---",
				"# 本文",
			].join("\r\n"),
		);
		expect(parsed).toEqual({
			ok: true,
			post: {
				title: "React: 入門",
				content: "# 本文",
				excerpt: "It's",
				coverImage: "",
				tags: ["React", "TypeScript"],
				published: true,
			},
		});
	});

	it("publishedAt を日時として読み、stringify で戻す", () => {
		const parsed = parsePostMarkdown(
			'---\ntitle: t\npublishedAt: "2026-12-01T00:41:32+09:00"\n---\n',
		);
		expect(parsed.ok && parsed.post.publishedAt).toEqual(
			new Date("2026-11-30T15:41:32Z"),
		);
		if (!parsed.ok) throw new Error(parsed.error);
		expect(parsePostMarkdown(stringifyPostMarkdown(parsed.post))).toEqual(
			parsed,
		);
	});

	it("インラインのタグ配列を読む", () => {
		const parsed = parsePostMarkdown("---\ntitle: t\ntags: [a, 'b']\n---\n");
		expect(parsed.ok && parsed.post.tags).toEqual(["a", "b"]);
	});

	it.each([
		["欠落", ""],
		["false", "published: false\n"],
	])("published が %s なら下書き", (_case, line) => {
		const parsed = parsePostMarkdown(`---\ntitle: t\n${line}---\n`);
		expect(parsed.ok && parsed.post.published).toBe(false);
	});

	it.each([
		["frontmatter なし", "# 本文", "先頭に"],
		["title なし", "---\nexcerpt: x\n---\n", "title は必須"],
		[
			"published が文字列",
			'---\ntitle: t\npublished: "true"\n---\n',
			"published",
		],
		["published が yes", "---\ntitle: t\npublished: yes\n---\n", "published"],
		[
			"publishedAt が日時でない",
			"---\ntitle: t\npublishedAt: 昨日\n---\n",
			"publishedAt",
		],
		["未対応のキー", "---\ntitle: t\npublised: true\n---\n", "publised"],
		["壊れた引用符", '---\ntitle: "t\n---\n', "title の値"],
	])("%s はエラー", (_case, markdown, message) => {
		const parsed = parsePostMarkdown(markdown);
		expect(parsed.ok).toBe(false);
		expect(!parsed.ok && parsed.error).toContain(message);
	});

	it("新規テンプレートは title 未入力のエラーになる", () => {
		expect(parsePostMarkdown(newPostMarkdown)).toMatchObject({
			ok: false,
			error: "title は必須です",
		});
	});
});
