import { createHash } from "node:crypto";

export const imageExtensions = new Map([
	["image/png", "png"],
	["image/jpeg", "jpg"],
	["image/gif", "gif"],
	["image/webp", "webp"],
	["image/svg+xml", "svg"],
]);

export async function putImage(bucket: R2Bucket, file: File) {
	const bytes = new Uint8Array(await file.arrayBuffer());
	const hash = createHash("sha256").update(bytes).digest("hex");
	const key = `images/${hash}.${imageExtensions.get(file.type)}`;
	if (!(await bucket.head(key)))
		await bucket.put(key, bytes, { httpMetadata: { contentType: file.type } });
	return key;
}
