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
});
