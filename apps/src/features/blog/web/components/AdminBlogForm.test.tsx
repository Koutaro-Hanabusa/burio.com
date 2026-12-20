import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { RouterContext } from "@void/react";
import { VoidActionError } from "void/pages-client";
import { afterEach, describe, expect, it, vi } from "vite-plus/test";
import { AdminBlogForm } from "./AdminBlogForm";

afterEach(() => vi.unstubAllGlobals());

function pendingUpload() {
	let resolve: (response: Response) => void = () => {};
	const response = new Promise<Response>((done) => {
		resolve = done;
	});
	vi.stubGlobal(
		"fetch",
		vi.fn(() => response),
	);
	vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => {
		callback(0);
		return 1;
	});
	return resolve;
}

function pasteImage(textarea: HTMLTextAreaElement) {
	const file = new File(["image"], "sample.png", { type: "image/png" });
	fireEvent.paste(textarea, {
		clipboardData: {
			items: [{ type: "image/png", getAsFile: () => file }],
		},
	});
}

describe("AdminBlogForm image upload", () => {
	it.each([
		["success", true],
		["failure", false],
	])("keeps text typed during delayed upload (%s)", async (_case, success) => {
		const resolve = pendingUpload();
		render(<AdminBlogForm mode="new" headingText="新しい記事" />);
		const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", {
			name: /本文/,
		});
		fireEvent.change(textarea, { target: { value: "before " } });
		textarea.setSelectionRange(7, 7);
		pasteImage(textarea);
		const placeholder = "![Uploading sample.png...]()";
		await waitFor(() => expect(textarea.value).toBe(`before ${placeholder}`));
		fireEvent.change(textarea, {
			target: { value: `before ${placeholder} after` },
		});
		resolve(
			new Response(
				JSON.stringify(success ? { url: "/image.png" } : { error: "failed" }),
				{ status: success ? 200 : 500 },
			),
		);
		await waitFor(() =>
			expect(textarea.value).toBe(
				success ? "before ![sample.png](/image.png) after" : "before  after",
			),
		);
	});
});

describe("AdminBlogForm preview", () => {
	it("frontmatter と本文を横のプレビューに反映する", async () => {
		render(<AdminBlogForm mode="new" headingText="新しい記事" />);
		const preview = screen.getByRole("region", { name: "プレビュー" });
		expect(preview).toHaveTextContent("title は必須です");
		fireEvent.change(screen.getByRole("textbox", { name: /本文/ }), {
			target: {
				value: "---\ntitle: 横並び\ntags: [React]\n---\n# 見出し",
			},
		});
		await waitFor(() =>
			expect(
				screen.getByRole("heading", { name: "横並び" }),
			).toBeInTheDocument(),
		);
		expect(screen.getByRole("heading", { name: "見出し" })).toBeInTheDocument();
		expect(preview).toHaveTextContent("React");
		expect(preview).not.toHaveTextContent("title は必須です");
		fireEvent.click(screen.getByRole("button", { name: "プレビューを隠す" }));
		expect(screen.queryByRole("region", { name: "プレビュー" })).toBeNull();
		fireEvent.click(screen.getByRole("button", { name: "プレビューを表示" }));
		expect(screen.getByRole("heading", { name: "横並び" })).toBeInTheDocument();
	});
});

describe("AdminBlogForm save failure", () => {
	it("500 で保存に失敗しても、フォームを作り直さずに入力を残す", async () => {
		const visit = vi.fn(() =>
			Promise.reject(
				new VoidActionError({
					body: null,
					status: 500,
					statusText: "Internal Server Error",
					url: "/admin/blog/new",
				}),
			),
		);
		render(
			<RouterContext.Provider value={{ visit } as never}>
				<AdminBlogForm mode="new" headingText="新しい記事" />
			</RouterContext.Provider>,
		);
		const textarea = screen.getByRole<HTMLTextAreaElement>("textbox", {
			name: /本文/,
		});
		fireEvent.change(textarea, { target: { value: "書きかけの本文" } });
		fireEvent.click(screen.getByRole("button", { name: "記事を作成" }));
		expect(await screen.findByRole("alert")).toHaveTextContent(
			"記事の保存に失敗しました (500)。入力内容は保持しています。",
		);
		expect(visit).toHaveBeenCalledOnce();
		expect(screen.getByRole("textbox", { name: /本文/ })).toBe(textarea);
		expect(textarea.value).toBe("書きかけの本文");
	});
});
