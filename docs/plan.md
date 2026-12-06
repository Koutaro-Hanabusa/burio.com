# OG 画像生成を Void へ移行

## 方針

記事 OG 画像の生成を `@cf-wasm/og`（Satori + WASM）から [Void の OG 画像機能](https://void.cloud/guide/og-images)（`void/image` の `OgImageResponse`）に置き換える。描画は Cloudflare Browser Run（`BROWSER` バインディング）で行う。

URL・見た目・キャッシュ方針は変えない。

## フェーズ

### 1. 依存の更新

- `void` / `@void/react` 1.1.11 → 1.13.1（`void/image`・`void/html` は 1.13.0 から）
- `vite-plus` 1.3.0 → 1.9.0、`vite`（vite-plus-core）→ 8.4.0
- `bunfig.toml` の `minimumReleaseAge`（7 日）に、上記と推移的依存の除外を追加。lock 固定後に外す
- void 1.13 の `cf` 設定移行に合わせて `void.config.ts` を調整

### 2. OG 画像の置き換え

- `src/routes/og/blog/[id].ts` で `OgImageResponse` を返す。`/api/og/blog/[id]` の再エクスポートは残す
- テンプレートは `void/html` の `html` タグに移す（自動エスケープになるので `escapeHtml` は不要）
- 背景画像は R2 から base64 化せず、公開 URL `https://burio16.com/burio.com_ogp.png` を `<img>` で参照
- フォントは `fonts: [{ name: "Noto Sans JP", data: { url } }]` と `lang: "ja"` で指定
- 非公開・存在しない記事は 404 のまま
- `Cache-Control: public, max-age=86400` は `OgImageResponse` の本番既定値と同じなので、明示指定を外す
- `@cf-wasm/og`、`arrayBufferToBase64`、`escapeHtml`、`OG_BG_IMAGE_KEY` など不要になったものを削除

### 3. 確認

- `vp check` / 型チェック / `vp test` / `vp build`
- `vp dev` でローカル Chromium の描画を目視確認（日本語・タグ・長いタイトルの省略）
- staging デプロイ後、`/api/og/blog/:id` と X・Slack のカードプレビューを確認

## 懸念

- Browser Run の無料枠・レート制限。エッジキャッシュ（[revalidation](https://void.cloud/guide/edge/revalidation)）で再描画を抑えるかは、フェーズ 3 の様子を見て判断する
- Satori 前提の `display:flex` 指定は Chromium でもそのまま動く想定。崩れたら CSS を素直な書き方に直す
