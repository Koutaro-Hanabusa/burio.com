// @vitest-environment node
import { resolve } from "node:path";
import { expect, it, vi } from "vite-plus/test";
import { rewriteImages } from "./sync-blog.js";

const root = resolve("/repo/content/blog");
const file = resolve(root, "post.md");

it("相対パスの画像だけをアップロードして URL を差し替える", async () => {
	const upload = vi.fn(async (path) => `/r2/images/${path.split("/").pop()}`);
	const markdown = [
		"![a](./images/a.png)",
		'![a again](images/a.png "title")',
		"![b](./images/my%20b.JPG)",
		"![remote](https://example.com/x.png)",
		"![uploaded](/r2/images/x.png)",
	].join("\n");
	expect(await rewriteImages(markdown, file, root, upload)).toBe(
		[
			"![a](/r2/images/a.png)",
			'![a again](/r2/images/a.png "title")',
			"![b](/r2/images/my b.JPG)",
			"![remote](https://example.com/x.png)",
			"![uploaded](/r2/images/x.png)",
		].join("\n"),
	);
	expect(upload).toHaveBeenCalledTimes(3);
	expect(upload).toHaveBeenCalledWith(
		resolve(root, "images/a.png"),
		"image/png",
	);
	expect(upload).toHaveBeenCalledWith(
		resolve(root, "images/my b.JPG"),
		"image/jpeg",
	);
});

it.each([
	["content/blog の外", "![x](../../secret.png)", "外の画像"],
	["画像以外の拡張子", "![x](./notes.txt)", "未対応"],
])("%s は拒否する", async (_case, markdown, message) => {
	await expect(rewriteImages(markdown, file, root, vi.fn())).rejects.toThrow(
		message,
	);
});
