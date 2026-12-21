import { ContentLayout } from "@/components/layouts/ContentLayout";
import { AdminBlogForm } from "@/features/blog/web/components/AdminBlogForm";
import { postToInput, stringifyPostMarkdown } from "@/utils/frontmatter";
import type { Props } from "./edit.server";

export default function EditBlogPage({ post }: Props) {
	return (
		<ContentLayout className="px-4 md:px-6 lg:px-8">
			<AdminBlogForm
				key={post.id}
				mode="edit"
				id={post.id}
				headingText="記事を編集"
				initialData={{ markdown: stringifyPostMarkdown(postToInput(post)) }}
			/>
		</ContentLayout>
	);
}
