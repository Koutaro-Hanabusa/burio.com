import { ContentLayout } from "@/components/layouts/ContentLayout";
import { AdminBlogForm } from "@/features/blog/web/components/AdminBlogForm";

export default function NewBlogPage() {
	return (
		<ContentLayout className="px-4 md:px-6 lg:px-8">
			<AdminBlogForm mode="new" headingText="新しい記事を作成" />
		</ContentLayout>
	);
}
