// @vitest-environment node
import { expect, it, vi } from "vite-plus/test";
import { putImage } from "./images";

it("同じ画像は同じキーになり、既にあれば書き込まない", async () => {
	const stored = new Set<string>();
	const put = vi.fn(async (key: string) => {
		stored.add(key);
	});
	const bucket = {
		head: async (key: string) => (stored.has(key) ? {} : null),
		put,
	} as unknown as R2Bucket;
	const file = () => new File(["same"], "a.png", { type: "image/png" });
	const first = await putImage(bucket, file());
	const second = await putImage(bucket, file());
	expect(first).toMatch(/^images\/[0-9a-f]{64}\.png$/);
	expect(second).toBe(first);
	expect(put).toHaveBeenCalledTimes(1);
});
