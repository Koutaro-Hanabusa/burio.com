import { ContentLayout } from "@/components/layouts/ContentLayout";
import { AdminBlogForm } from "@/features/blog/components/AdminBlogForm";
import {
	postToInput,
	stringifyPostMarkdown,
} from "@/features/blog/utils/frontmatter";
import type { Props } from "./edit.server";

export default function EditBlogPage({ post }: Props) {
	return (
		<ContentLayout>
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
