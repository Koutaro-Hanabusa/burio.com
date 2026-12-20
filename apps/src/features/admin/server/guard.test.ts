import type { CloudContext } from "void";
import { describe, expect, it, vi } from "vite-plus/test";
import { getSession } from "void/auth";
import { env } from "void/env";
import { requireAdmin, requireAdminOrSyncToken } from "./guard";

vi.mock("void/auth", () => ({ getSession: vi.fn() }));
vi.mock("void/env", () => ({ env: {} }));

function context(authorization?: string) {
	return {
		req: { header: () => authorization },
		redirect: (url: string) =>
			new Response(null, { status: 302, headers: { Location: url } }),
		text: (body: string, status: number) => new Response(body, { status }),
	} as unknown as CloudContext;
}

describe("admin guard", () => {
	it("rejects requests without a verified session, including old cookie or IP only", async () => {
		vi.mocked(getSession).mockReturnValue(null);
		const denied = requireAdmin(context());
		expect(denied?.status).toBe(401);
		expect(requireAdmin(context(), true)?.headers.get("Location")).toBe(
			"/admin/login",
		);
	});

	it("allows a verified session", () => {
		vi.mocked(getSession).mockReturnValue({} as ReturnType<typeof getSession>);
		expect(requireAdmin(context())).toBeNull();
	});
});

describe("sync token guard", () => {
	it.each([
		["正しいトークン", "secret", "Bearer secret", null],
		["違うトークン", "secret", "Bearer other", 401],
		["ヘッダーなし", "secret", undefined, 401],
		["secret 未設定で空の Bearer", undefined, "Bearer ", 401],
		["secret が空文字", "", "Bearer ", 401],
	])("%s", (_case, token, header, status) => {
		vi.mocked(getSession).mockReturnValue(null);
		Object.assign(env, { BLOG_SYNC_TOKEN: token });
		expect(requireAdminOrSyncToken(context(header))?.status ?? null).toBe(
			status,
		);
	});
});
