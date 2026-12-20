/**
 * DB に格納された tags（JSON 文字列 or null）を string[] 配列に変換する。
 * 公開側の表示・検索などで利用。パース失敗時や非配列は空配列を返す。
 */
export function parseTagsFromJson(
	jsonTags: string | null | undefined,
): string[] {
	if (!jsonTags) return [];
	try {
		const parsed = JSON.parse(jsonTags);
		if (Array.isArray(parsed)) {
			return parsed.filter((tag): tag is string => typeof tag === "string");
		}
		return [];
	} catch {
		return [];
	}
}
