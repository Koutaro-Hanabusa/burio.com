import type React from "react";
import { insertTextAtCursor, type useImageUpload } from "./use-image-upload";

function toMarkdownLink(selected: string, pasted: string): string | null {
	const url = pasted.trim();
	if (!selected.trim() || !/^https?:\/\/\S+$/.test(url)) return null;
	// URL や coverImage のパスを選んでいるときは、リンクではなく差し替えたい
	if (/^(https?:\/)?\/\S+$/.test(selected.trim())) return null;
	return `[${selected}](${url})`;
}

function pasteLink(
	textarea: HTMLTextAreaElement,
	link: string,
	setContent: React.Dispatch<React.SetStateAction<string>>,
) {
	// value を直接書き換えると Cmd+Z で本文が壊れるため、取り消し履歴に残る execCommand を優先する
	if (!document.execCommand?.("insertText", false, link))
		insertTextAtCursor(textarea, link, setContent);
}

export function usePaste(
	setContent: React.Dispatch<React.SetStateAction<string>>,
	uploadImages: ReturnType<typeof useImageUpload>["uploadImages"],
) {
	return (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
		const textarea = e.currentTarget;
		const imageItems = Array.from(e.clipboardData.items).filter((item) =>
			item.type.startsWith("image/"),
		);
		if (imageItems.length > 0) {
			e.preventDefault();
			const files = imageItems
				.map((item) => item.getAsFile())
				.filter((f): f is File => f !== null);
			void uploadImages(files, textarea);
			return;
		}

		const link = toMarkdownLink(
			textarea.value.substring(textarea.selectionStart, textarea.selectionEnd),
			e.clipboardData.getData("text/plain"),
		);
		if (link) {
			e.preventDefault();
			pasteLink(textarea, link, setContent);
		}
	};
}
