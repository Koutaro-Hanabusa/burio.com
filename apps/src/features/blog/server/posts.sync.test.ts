import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { syncPost, type BlogEnv, type PostInput } from "./posts";

const db = vi.hoisted(() => ({
	rows: [] as unknown[],
	inserted: [] as Record<string, unknown>[],
	updated: [] as Record<string, unknown>[],
}));

vi.mock("drizzle-orm/d1", () => ({
	drizzle: () => ({
		select: () => ({
			from: () => ({ where: () => ({ limit: async () => db.rows }) }),
		}),
		insert: () => ({
			values: (values: Record<string, unknown>) => {
				db.inserted.push(values);
				return { returning: async () => [{ id: 7, ...values }] };
			},
		}),
		update: () => ({
			set: (values: Record<string, unknown>) => ({
				where: async () => {
					db.updated.push(values);
				},
			}),
		}),
	}),
}));

const input: PostInput = {
	title: "同期",
	content: "# 本文",
	excerpt: "",
	coverImage: "",
	tags: ["a"],
	published: true,
};

function env() {
	const put = vi.fn(async () => {});
	const bindings: BlogEnv = {
		DB: {} as D1Database,
		R2_BUCKET: {
			get: async () => ({ text: async () => "# 本文", body: null }),
			put,
		} as unknown as R2Bucket,
	};
	return { bindings, put };
}

beforeEach(() => {
	db.rows = [];
	db.inserted = [];
	db.updated = [];
});

describe("syncPost", () => {
	it("slug の記事がなければその slug で作る", async () => {
		const { bindings, put } = env();
		expect(await syncPost(bindings, "my-post", input)).toEqual({
			id: 7,
			status: "created",
		});
		expect(db.inserted[0]).toMatchObject({ slug: "my-post", published: 0 });
		expect(put).toHaveBeenCalledWith("blog/7.md", "# 本文", expect.anything());
		expect(db.updated).toEqual([{ published: 1 }]);
	});

	it("内容が同じなら書き込まない", async () => {
		db.rows = [
			{
				id: 3,
				title: "同期",
				slug: "my-post",
				content: "old",
				excerpt: null,
				coverImage: null,
				tags: '["a"]',
				published: 1,
			},
		];
		const { bindings, put } = env();
		expect(await syncPost(bindings, "my-post", input)).toEqual({
			id: 3,
			status: "unchanged",
		});
		expect(put).not.toHaveBeenCalled();
		expect(db.updated).toEqual([]);
	});

	it("publishedAt を作成日にする", async () => {
		const publishedAt = new Date("2026-12-01T00:41:32.019+09:00");
		await syncPost(env().bindings, "my-post", { ...input, publishedAt });
		expect(db.inserted[0]).toMatchObject({ createdAt: publishedAt });
	});

	it.each([
		["同じ秒なら書き込まない", "2026-12-01T00:41:32.999+09:00", "unchanged"],
		["違えば作成日を直す", "2026-12-02T00:00:00+09:00", "updated"],
	])("publishedAt が %s", async (_case, publishedAt, status) => {
		db.rows = [
			{
				id: 3,
				title: "同期",
				slug: "my-post",
				tags: '["a"]',
				published: 1,
				createdAt: new Date("2026-12-01T00:41:32+09:00"),
			},
		];
		const date = new Date(publishedAt);
		expect(
			await syncPost(env().bindings, "my-post", {
				...input,
				publishedAt: date,
			}),
		).toEqual({ id: 3, status });
		expect(db.updated).toEqual(
			status === "updated"
				? [expect.objectContaining({ createdAt: date })]
				: [],
		);
	});

	it("内容が違えば更新する", async () => {
		db.rows = [
			{ id: 3, title: "旧", slug: "my-post", tags: "[]", published: 0 },
		];
		const { bindings, put } = env();
		expect(await syncPost(bindings, "my-post", input)).toEqual({
			id: 3,
			status: "updated",
		});
		expect(put).toHaveBeenCalledWith("blog/3.md", "# 本文", expect.anything());
		expect(db.updated[0]).toMatchObject({ title: "同期", published: 1 });
	});

	it.each([
		["下書きを公開したら公開日を今にする", 0, true],
		["公開済みの記事を直しても公開日は変えない", 1, false],
	])("%s", async (_case, published, stamped) => {
		db.rows = [{ id: 3, title: "旧", slug: "my-post", tags: "[]", published }];
		await syncPost(env().bindings, "my-post", input);
		expect("createdAt" in db.updated[0]).toBe(stamped);
	});
});
