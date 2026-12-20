import type { Post, PostInput } from "@/features/blog/server/posts";
import { parseTagsFromJson } from "./parse-tags";

export type ParsedPostMarkdown =
	| { ok: true; post: PostInput }
	| { ok: false; error: string; body: string };

const keys = new Set([
	"title",
	"excerpt",
	"coverImage",
	"tags",
	"published",
	"publishedAt",
]);
const fence = /^---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

// shortcut: YAML のサブセット（key: value、引用符、[a, b]、- のリスト、true/false）だけ読む。入れ子やアンカーが要るなら yaml パッケージへ置き換える
function scalar(raw: string): unknown {
	const value = raw.trim();
	if (value.startsWith('"')) return JSON.parse(value);
	if (value.startsWith("'") && value.endsWith("'") && value.length > 1)
		return value.slice(1, -1).replaceAll("''", "'");
	if (value.startsWith("[") && value.endsWith("]")) {
		try {
			return JSON.parse(value);
		} catch {
			const inner = value.slice(1, -1).trim();
			return inner ? inner.split(",").map(scalar) : [];
		}
	}
	if (value === "true") return true;
	if (value === "false") return false;
	if (value === "" || value === "null" || value === "~") return null;
	return value;
}

function readFields(source: string) {
	const fields: Record<string, unknown> = {};
	let listKey: string | null = null;
	for (const line of source.split(/\r?\n/)) {
		if (!line.trim() || line.trimStart().startsWith("#")) continue;
		const item = /^\s*-\s+(.*)$/.exec(line);
		if (item && listKey) {
			const list = Array.isArray(fields[listKey]) ? fields[listKey] : [];
			fields[listKey] = [...(list as unknown[]), scalar(item[1])];
			continue;
		}
		const pair = /^([A-Za-z]+):(?:\s+(.*))?$/.exec(line);
		if (!pair) throw new Error(`frontmatter の行を読めません: ${line}`);
		if (!keys.has(pair[1]))
			throw new Error(`frontmatter に未対応のキーがあります: ${pair[1]}`);
		try {
			fields[pair[1]] = scalar(pair[2] ?? "");
		} catch {
			throw new Error(`${pair[1]} の値を読めません: ${pair[2]}`);
		}
		listKey = fields[pair[1]] === null ? pair[1] : null;
	}
	return fields;
}

function optionalString(value: unknown, key: string) {
	if (value == null) return "";
	if (typeof value !== "string")
		throw new Error(`${key} は文字列で書いてください`);
	return value.trim();
}

export function parsePostMarkdown(markdown: string): ParsedPostMarkdown {
	const match = fence.exec(markdown);
	if (!match)
		return {
			ok: false,
			error: "先頭に --- で囲んだ frontmatter が必要です",
			body: markdown,
		};
	const body = markdown.slice(match[0].length).replace(/^\r?\n/, "");
	try {
		const fields = readFields(match[1]);
		const title = optionalString(fields.title, "title");
		if (!title) throw new Error("title は必須です");
		const tags = fields.tags ?? [];
		if (!Array.isArray(tags) || tags.some((tag) => typeof tag !== "string"))
			throw new Error("tags は [a, b] か - のリストで書いてください");
		if (fields.published != null && typeof fields.published !== "boolean")
			throw new Error("published は true か false で書いてください");
		const publishedAt =
			fields.publishedAt == null
				? undefined
				: new Date(optionalString(fields.publishedAt, "publishedAt"));
		if (publishedAt && Number.isNaN(publishedAt.getTime()))
			throw new Error(
				"publishedAt は 2026-12-01T00:41:32+09:00 の形式で書いてください",
			);
		return {
			ok: true,
			post: {
				title,
				content: body,
				excerpt: optionalString(fields.excerpt, "excerpt"),
				coverImage: optionalString(fields.coverImage, "coverImage"),
				tags: tags.map((tag: string) => tag.trim()).filter(Boolean),
				published: fields.published === true,
				...(publishedAt && { publishedAt }),
			},
		};
	} catch (error) {
		return {
			ok: false,
			error: error instanceof Error ? error.message : String(error),
			body,
		};
	}
}

export function stringifyPostMarkdown(post: PostInput) {
	return [
		"---",
		`title: ${JSON.stringify(post.title)}`,
		`excerpt: ${JSON.stringify(post.excerpt)}`,
		`coverImage: ${JSON.stringify(post.coverImage)}`,
		`tags: ${JSON.stringify(post.tags)}`,
		`published: ${post.published}`,
		...(post.publishedAt
			? [`publishedAt: ${JSON.stringify(post.publishedAt.toISOString())}`]
			: []),
		"---",
		"",
		post.content,
	].join("\n");
}

export const postToInput = (post: Post): PostInput => ({
	title: post.title,
	content: post.content || "",
	excerpt: post.excerpt || "",
	coverImage: post.coverImage || "",
	tags: parseTagsFromJson(post.tags),
	published: post.published === 1,
});

export const newPostMarkdown = stringifyPostMarkdown({
	title: "",
	content: "",
	excerpt: "",
	coverImage: "",
	tags: [],
	published: false,
});
