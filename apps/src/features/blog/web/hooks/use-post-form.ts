import { useForm } from "@void/react";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { newPostMarkdown, parsePostMarkdown } from "@/utils/frontmatter";
import { useImageUpload } from "./use-image-upload";
import { usePaste } from "./use-paste";
import { useRenderedMarkdown } from "./use-rendered-markdown";

export type PostFormValues = { markdown: string };

const emptyPost: PostFormValues = { markdown: newPostMarkdown };

// 500 や 401 でもフォームを作り直さず、入力を残したまま form.error に出す
export const useNewPostForm = () =>
	useForm("/admin/blog/new", emptyPost, { throwOnError: false });

export const useEditPostForm = (id: number, initialData: PostFormValues) =>
	useForm("/admin/blog/:id/edit", initialData, {
		params: { id: String(id) },
		throwOnError: false,
	});

export type PostForm = ReturnType<typeof useNewPostForm>;

export function usePostEditor(form: PostForm) {
	// form.setData は更新関数を受け取れないため、アップロード完了時に最新の本文を ref から読む
	const markdownRef = useRef(form.data.markdown);
	useEffect(() => {
		markdownRef.current = form.data.markdown;
	}, [form.data.markdown]);
	const setMarkdown: React.Dispatch<React.SetStateAction<string>> = (value) => {
		const next =
			typeof value === "function" ? value(markdownRef.current) : value;
		markdownRef.current = next;
		form.setData("markdown", next);
	};
	const { uploadImages, textareaProps } = useImageUpload(setMarkdown);
	const onPaste = usePaste(setMarkdown, uploadImages);

	// キー入力ごとに描画とリンクカードの OGP 取得が走らないよう遅らせる
	const [previewMarkdown, setPreviewMarkdown] = useState(form.data.markdown);
	useEffect(() => {
		const timer = setTimeout(() => setPreviewMarkdown(form.data.markdown), 300);
		return () => clearTimeout(timer);
	}, [form.data.markdown]);
	const parsed = useMemo(
		() => parsePostMarkdown(previewMarkdown),
		[previewMarkdown],
	);
	const { htmlContent, contentRef } = useRenderedMarkdown(
		parsed.ok ? parsed.post.content : parsed.body,
	);

	return {
		setMarkdown,
		textareaProps: { ...textareaProps, onPaste },
		parsed,
		htmlContent,
		contentRef,
	};
}
