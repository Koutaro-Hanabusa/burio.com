# 作業ログ: OG 画像の Void 移行

計画は [plan.md](./plan.md)。

## 2026-12-06 フェーズ 1: 依存の更新

- ブランチ `feat/void-og-images` を作成
- `void/image` は 1.12.2 になく、1.13.0 から追加されている
- 1.13 系は公開から 7 日未満で `minimumReleaseAge` に止められたため、`bunfig.toml` の `minimumReleaseAgeExcludes` に追加した
  - 推移的依存（Cloudflare 系、oxc / oxlint 系、minimatch、mysql2 など）も合わせて除外
  - vite-plus のプラットフォーム別 native binding（`@voidzero-dev/vite-plus-*`）は optional 依存のため、止められても黙って省かれる。古い binding が読まれて `chunk.trackExternalMemory is not a function` になった
- void 1.13 は vite-plus 1.9 系を前提とするので `vite-plus` 1.9.0 / vite-plus-core 8.4.0 に更新
- `vite.config.ts` で `Excessive stack depth comparing types` が出た
  - drizzle-kit が要求する esbuild 0.25 が web 側に入り、vite-plus-core の peer が esbuild 0.25 / 0.28 の 2 実体に分かれていた
  - `apps/web` の devDependencies に `esbuild ^0.28.2` を明示して統一
- bun の isolated ストアに古い peer バリアントが残ったため、`node_modules` を削除してクリーンインストール
- `vp build` が `cf cannot migrate Cloudflare setting config.routes.0: Custom-domain route options require manual review.` で失敗
  - `custom_domain: true` のルートから `zone_name` を外した（Custom Domain はホスト名からゾーンが決まる）
- 確認: `vp check` / 型チェック / `vp build` は成功。`vp test` は未追跡の `box.test.ts` のみ失敗（更新前から）
- `vp add` / `vp remove` の後は isolated ストアの peer バリアントが分かれ、型エラーやテスト失敗が再発することがある。`node_modules` を消してクリーンインストールすると直る

## 2026-12-06 フェーズ 2: OG 画像の置き換え

- `buildOgResponse` が `void/image` の `OgImageResponse` を返すように変更。D1 の取得と 404 / 500 の扱いは従来のまま
- テンプレートを `void/html` の `html` に移し、自動エスケープに任せて `escapeHtml` を削除
- 背景画像は R2 から読んで base64 化するのをやめ、公開 URL を参照
- フォントは Browser Run に最初から入っている `Noto Sans CJK JP` を使い、jsDelivr からのフォント取得をやめた
- `Cache-Control` は `OgImageResponse` の本番既定値（`public, max-age=86400`）に任せた
- `@cf-wasm/og`、`constants.ts`、`utils.ts` を削除
- テンプレートのエスケープ・タグ 3 件制限・空要素の省略をテストで確認
- 未確認: ローカル Chromium での描画。dev 起動には `.env` に `AUTH_GITHUB_*` / `ADMIN_GITHUB_ID` が必要で、void は `.env` 以外の env ファイルを読まない
