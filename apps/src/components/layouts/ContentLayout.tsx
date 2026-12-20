import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type ContentLayoutProps = {
	children: ReactNode;
	className?: string;
};

export const ContentLayout = ({ children, className }: ContentLayoutProps) => {
	return (
		<main
			className={cn("min-h-screen px-6 py-20 md:px-12 lg:px-24", className)}
		>
			{children}
		</main>
	);
};
