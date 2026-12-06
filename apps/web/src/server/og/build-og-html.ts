import { html } from "void/html";

const BG_IMAGE_URL = "https://burio16.com/burio.com_ogp.png";

interface BuildOgImageHtmlOptions {
	title: string;
	excerpt: string | null | undefined;
	tags: string[];
}

export function truncateText(text: string, maxLength: number): string {
	if (text.length <= maxLength) return text;
	return `${text.slice(0, maxLength)}...`;
}

export function buildOgImageHtml({
	title,
	excerpt,
	tags,
}: BuildOgImageHtmlOptions) {
	const visibleTags = tags.slice(0, 3);

	return html`<div
		style="display:flex;flex-direction:column;width:1200px;height:630px;position:relative;"
	>
		<img
			src="${BG_IMAGE_URL}"
			alt=""
			style="position:absolute;top:0;left:0;width:1200px;height:630px;"
		/>
		<div
			style="display:flex;position:absolute;top:0;left:0;width:1200px;height:630px;background-color:rgba(0,0,0,0.6);"
		></div>
		<div
			style="display:flex;flex-direction:column;width:100%;height:100%;padding:80px;box-sizing:border-box;position:relative;"
		>
			<div
				style="display:flex;margin-bottom:40px;font-size:36px;font-weight:bold;color:#ffffff;"
			>
				burio16.com
			</div>
			<div
				style="display:flex;flex-direction:column;flex:1;justify-content:center;"
			>
				<h1
					style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:56px;font-weight:bold;color:#ffffff;line-height:1.4;margin:0 0 30px;"
				>
					${truncateText(title, 50)}
				</h1>
				${
					excerpt
						? html`<p
								style="display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-size:32px;color:#cccccc;line-height:1.5;margin:0 0 40px;"
							>
								${truncateText(excerpt, 80)}
							</p>`
						: ""
				}
				${
					visibleTags.length > 0
						? html`<div style="display:flex;gap:16px;flex-wrap:wrap;">
								${visibleTags.map(
									(tag) =>
										html`<span
											style="display:flex;font-size:24px;color:#ffffff;background-color:rgba(255,255,255,0.2);padding:12px 24px;border-radius:8px;border:1px solid rgba(255,255,255,0.3);"
											>${tag}</span
										>`,
								)}
							</div>`
						: ""
				}
			</div>
		</div>
	</div>`;
}
