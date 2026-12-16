import { readdir, readFile } from "node:fs/promises";
import { basename, dirname, extname, resolve, sep } from "node:path";

const imageTypes = {
	".png": "image/png",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".gif": "image/gif",
	".webp": "image/webp",
	".svg": "image/svg+xml",
};
// shortcut: Markdown の ![alt](path "title") だけを見る。コードブロック内も対象になり、<img src> は見ない。必要になったら marked の lexer で辿る
const imagePattern = /(!\[[^\]]*\]\()([^)\s]+)((?:\s+"[^"]*")?\))/g;

export async function rewriteImages(markdown, file, root, upload) {
	const urls = new Map();
	for (const [, , src] of markdown.matchAll(imagePattern)) {
		if (/^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(src) || urls.has(src)) continue;
		const path = resolve(dirname(file), decodeURI(src));
		if (!path.startsWith(root + sep))
			throw new Error(`${root} の外の画像は使えません: ${src}`);
		const type = imageTypes[extname(path).toLowerCase()];
		if (!type) throw new Error(`未対応の画像形式です: ${src}`);
		urls.set(src, await upload(path, type));
	}
	return markdown.replace(imagePattern, (match, open, src, close) =>
		urls.has(src) ? `${open}${urls.get(src)}${close}` : match,
	);
}

async function main() {
	const root = resolve(process.argv[2] ?? "content/blog");
	const { BLOG_SYNC_URL: baseUrl, BLOG_SYNC_TOKEN: token } = process.env;
	if (!baseUrl || !token) {
		console.error("BLOG_SYNC_URL と BLOG_SYNC_TOKEN を設定してください");
		process.exit(1);
	}
	const request = async (path, init) => {
		const response = await fetch(new URL(path, baseUrl), {
			...init,
			headers: { ...init.headers, Authorization: `Bearer ${token}` },
		});
		const text = await response.text();
		if (!response.ok) throw new Error(`${response.status} ${text}`);
		return JSON.parse(text);
	};
	// shortcut: 毎回すべての画像を送り、重複はサーバー側のハッシュキーで弾く。枚数が増えて遅くなったら送信前にハッシュで存在確認する
	const upload = async (path, type) => {
		const body = new FormData();
		body.append(
			"file",
			new Blob([await readFile(path)], { type }),
			basename(path),
		);
		return (await request("/upload/image", { method: "POST", body })).url;
	};

	const names = (await readdir(root)).filter((name) => name.endsWith(".md"));
	let failed = 0;
	for (const name of names.sort()) {
		const file = resolve(root, name);
		try {
			const markdown = await rewriteImages(
				await readFile(file, "utf8"),
				file,
				root,
				upload,
			);
			const result = await request("/api/blog/sync", {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ slug: basename(name, ".md"), markdown }),
			});
			console.log(`${result.status}: ${name} (id ${result.id})`);
		} catch (error) {
			failed++;
			console.error(`failed: ${name}: ${error.message}`);
		}
	}
	if (failed) process.exit(1);
}

if (import.meta.main) await main();
