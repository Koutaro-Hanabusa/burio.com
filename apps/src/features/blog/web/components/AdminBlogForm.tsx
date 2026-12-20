import { Form, Link } from "@void/react";
import { motion } from "framer-motion";
import { useId, useState } from "react";
import {
	RiArrowLeftLine,
	RiEyeLine,
	RiEyeOffLine,
	RiSaveLine,
} from "react-icons/ri";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import {
	type PostForm,
	type PostFormValues,
	useEditPostForm,
	useNewPostForm,
	usePostEditor,
} from "../hooks/use-post-form";
import { AdminBlogPreview } from "./AdminBlogPreview";

type Props = { headingText: string } & (
	| { mode: "new" }
	| { mode: "edit"; id: number; initialData: PostFormValues }
);

export function AdminBlogForm(props: Props) {
	return props.mode === "new" ? (
		<NewBlogForm headingText={props.headingText} />
	) : (
		<EditBlogForm {...props} />
	);
}

function NewBlogForm({ headingText }: { headingText: string }) {
	const form = useNewPostForm();
	return <BlogFormView mode="new" headingText={headingText} form={form} />;
}

function EditBlogForm({
	id,
	initialData,
	headingText,
}: Extract<Props, { mode: "edit" }>) {
	const form = useEditPostForm(id, initialData);
	return <BlogFormView mode="edit" headingText={headingText} form={form} />;
}

function BlogFormView({
	mode,
	headingText,
	form,
}: {
	mode: Props["mode"];
	headingText: string;
	form: PostForm;
}) {
	const { setMarkdown, textareaProps, parsed, htmlContent, contentRef } =
		usePostEditor(form);
	const markdownId = useId();
	const [showPreview, setShowPreview] = useState(true);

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
			<Form
				form={form}
				className="space-y-6"
				renderError={(error) =>
					`記事の保存に失敗しました (${error.status})。入力内容は保持しています。`
				}
			>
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
