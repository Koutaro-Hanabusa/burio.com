import { Form, Link, useForm } from "@void/react";
import { motion } from "framer-motion";
import type React from "react";
import {
	Component,
	useCallback,
	useEffect,
	useId,
	useMemo,
	useRef,
	useState,
} from "react";
import {
	RiArrowLeftLine,
	RiEyeLine,
	RiEyeOffLine,
	RiSaveLine,
} from "react-icons/ri";
import { VoidActionError } from "void/pages-client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useImageUpload } from "../hooks/use-image-upload";
import { cn } from "@/lib/utils";
import { useRenderedMarkdown } from "../hooks/use-rendered-markdown";
import { newPostMarkdown, parsePostMarkdown } from "../utils/frontmatter";
import { AdminBlogPreview } from "./AdminBlogPreview";

const empty = { markdown: newPostMarkdown };

type Props = {
	mode: "new" | "edit";
	id?: number;
	initialData?: typeof empty;
	headingText: string;
};

class ActionFailureBoundary extends Component<{
	children: React.ReactNode;
	onActionFailure: (error: VoidActionError) => void;
}> {
	state: { error: Error | null } = { error: null };

	static getDerivedStateFromError(error: Error) {
		return { error };
	}

	componentDidCatch(error: Error) {
		if (error instanceof VoidActionError) this.props.onActionFailure(error);
	}

	render() {
		if (this.state.error)
			return <p role="alert">フォームを復元しています...</p>;
		return this.props.children;
	}
}

export function AdminBlogForm(props: Props) {
	const draftRef = useRef(props.initialData ?? empty);
	const [recoveryData, setRecoveryData] = useState(props.initialData ?? empty);
	const [attempt, setAttempt] = useState(0);
	const [failure, setFailure] = useState<string | null>(null);
	const rememberDraft = useCallback((values: typeof empty) => {
		draftRef.current = values;
	}, []);
	const recover = useCallback((error: VoidActionError) => {
		setRecoveryData(draftRef.current);
		setFailure(
			`記事の保存に失敗しました (${error.status})。入力内容は保持しています。`,
		);
		setAttempt((current) => current + 1);
	}, []);

	return (
		<>
			{failure && (
				<p role="alert" className="text-destructive">
					{failure}
				</p>
			)}
			<ActionFailureBoundary key={attempt} onActionFailure={recover}>
				{props.mode === "new" ? (
					<NewBlogForm
						{...props}
						initialData={recoveryData}
						onDraft={rememberDraft}
					/>
				) : (
					<EditBlogForm
						{...props}
						initialData={recoveryData}
						onDraft={rememberDraft}
					/>
				)}
			</ActionFailureBoundary>
		</>
	);
}

type DraftProps = Props & { onDraft: (values: typeof empty) => void };

function NewBlogForm({ initialData = empty, ...props }: DraftProps) {
	const form = useForm("/admin/blog/new", initialData);
	return <BlogFormFields {...props} initialData={initialData} form={form} />;
}

function EditBlogForm({ initialData = empty, id, ...props }: DraftProps) {
	const form = useForm("/admin/blog/:id/edit", initialData, {
		params: { id: String(id ?? "") },
	});
	return (
		<BlogFormFields {...props} id={id} initialData={initialData} form={form} />
	);
}

function BlogFormFields({
	mode,
	id,
	initialData,
	headingText,
	form,
	onDraft,
}: DraftProps & {
	initialData: typeof empty;
	form: ReturnType<typeof useForm<"/admin/blog/new">>;
}) {
	useEffect(() => onDraft(form.data), [form.data, onDraft]);
	const markdownRef = useRef(initialData.markdown);
	useEffect(() => {
		markdownRef.current = initialData.markdown;
	}, [id, initialData.markdown]);
	const markdownId = useId();
	const setMarkdown: React.Dispatch<React.SetStateAction<string>> = (value) => {
		const next =
			typeof value === "function" ? value(markdownRef.current) : value;
		markdownRef.current = next;
		form.setData("markdown", next);
	};
	const { textareaProps } = useImageUpload(setMarkdown);
	const [showPreview, setShowPreview] = useState(true);

	// キー入力ごとに描画とリンクカードの OGP 取得が走らないよう遅らせる
	const [previewMarkdown, setPreviewMarkdown] = useState(initialData.markdown);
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

	return (
		<motion.div
			className="mx-auto max-w-screen-2xl"
			initial={{ opacity: 0, y: 30 }}
			animate={{ opacity: 1, y: 0 }}
			transition={{ duration: 0.8 }}
		>
			<div className="mb-8 flex items-center justify-between">
				<h1 className="font-bold text-3xl">{headingText}</h1>
				<div className="flex gap-2">
					<Button
						type="button"
						variant="outline"
						aria-pressed={showPreview}
						onClick={() => setShowPreview((current) => !current)}
					>
						{showPreview ? (
							<RiEyeOffLine className="mr-2 h-4 w-4" />
						) : (
							<RiEyeLine className="mr-2 h-4 w-4" />
						)}
						{showPreview ? "プレビューを隠す" : "プレビューを表示"}
					</Button>
					<Button variant="outline" asChild>
						<Link href="/admin/blog">
							<RiArrowLeftLine className="mr-2 h-4 w-4" />
							戻る
						</Link>
					</Button>
				</div>
			</div>
			<Form form={form} className="space-y-6">
				{form.error && (
					<p role="alert" className="text-destructive">
						{form.error.message}
					</p>
				)}
				<div className={cn("grid gap-6", showPreview && "lg:grid-cols-2")}>
					<div className="flex flex-col gap-2">
						<Label htmlFor={markdownId}>
							本文（frontmatter 付き Markdown）
						</Label>
						<textarea
							id={markdownId}
							name="markdown"
							value={form.data.markdown}
							onChange={(e) => setMarkdown(e.target.value)}
							spellCheck={false}
							className="h-[70vh] w-full resize-y rounded-md border bg-background p-3 font-mono text-foreground text-sm"
							placeholder="画像をペーストまたはドラッグ&ドロップできます"
							{...textareaProps}
						/>
					</div>
					{showPreview && (
						<section
							aria-label="プレビュー"
							className="flex h-[70vh] flex-col gap-4 overflow-y-auto lg:mt-7"
						>
							{!parsed.ok && (
								<output className="block rounded-md border border-destructive/50 p-3 text-destructive text-sm">
									{parsed.error}
								</output>
							)}
							<AdminBlogPreview
								title={parsed.ok ? parsed.post.title : ""}
								excerpt={parsed.ok ? parsed.post.excerpt : ""}
								coverImage={parsed.ok ? parsed.post.coverImage : ""}
								htmlContent={htmlContent}
								tags={parsed.ok ? parsed.post.tags : []}
								previewRef={contentRef}
							/>
						</section>
					)}
				</div>
				<Button type="submit" disabled={form.pending}>
					<RiSaveLine className="mr-2 h-4 w-4" />
					{form.pending
						? "保存中..."
						: mode === "new"
							? "記事を作成"
							: "記事を更新"}
				</Button>
			</Form>
		</motion.div>
	);
}
