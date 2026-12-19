# burio.com

ぶりお（[@Koutaro-Hanabusa](https://github.com/Koutaro-Hanabusa)）の個人サイト。自己紹介と、登壇資料・ブログを置いている。

- 登壇資料: <https://slide.burio16.com>

## 技術スタック

### モノレポ

- [Bun](https://bun.sh) workspaces
- [Vite+](https://viteplus.dev)（`vp` CLI で Vite / Rolldown / Vitest / tsdown / Oxlint / Oxfmt / Vite Task をまとめて扱う）

### `apps/web`（Void アプリ）

- [Void Pages](https://void.cloud/guide/pages-routing/overview) + [React 19](https://react.dev)
- [Tailwind CSS v4](https://tailwindcss.com) + [Radix UI](https://www.radix-ui.com)
- [Framer Motion](https://www.framer.com/motion/) / [React Three Fiber](https://r3f.docs.pmnd.rs)
- [Drizzle ORM](https://orm.drizzle.team) + [Cloudflare D1](https://developers.cloudflare.com/d1/)
- [Cloudflare R2](https://developers.cloudflare.com/r2/)（ブログ本文の Markdown ストレージ）
- [Void の OG 画像](https://void.cloud/guide/og-images)（`void/image`、記事ごとの OG 画像生成）

開発は `vp run dev`、検証は `vp check`、`vp test run`、`vp run check-types`、`vp run build`。Void の型は型検査前に `void prepare` で生成する。

D1/R2 のリソース ID とスキーマは `apps/web/void.config.ts`、`apps/web/drizzle/migrations` に保持する。認証用 migration は `apps/web/src/db/migrations` で管理し、既存テーブル用の旧 migration は自動適用しない。Void への移行の経緯は `docs/void-migration-plan.md` と `worklog.md` に残している。

## 記事の管理

記事は2通りで書ける。

- `content/blog/<slug>.md` に置いて main へマージすると、GitHub Actions が本番へ同期する。書式と注意点は [content/README.md](content/README.md) を参照
- `/admin/blog` の Web エディタで作成・編集する

本文は R2、記事情報と閲覧数は D1 に保存する。運用スクリプトは [scripts/README.md](scripts/README.md) を参照。

## 管理者ログイン

[Void 標準認証](https://void.cloud/guide/auth)で、サーバー側の `ADMIN_GITHUB_ID` に設定した GitHub アカウントだけログインできる。`/admin/login` からログインし、管理画面からログアウトする。メール・パスワード登録、IP・Cookie によるログインは受け付けない。`vp dev` ではローカルの D1/R2 しか触らないため、認証を省いて管理画面を開ける。

本番用の GitHub OAuth App の callback URL は `https://burio16.com/api/auth/callback/github`。Worker の Secret に次を設定する。秘密値と許可する ID はリポジトリへ保存しない。

- `ADMIN_GITHUB_ID`: ログインを許可する GitHub アカウントの数値 ID
- `AUTH_GITHUB_CLIENT_ID`、`AUTH_GITHUB_CLIENT_SECRET`: OAuth App の値
- `BETTER_AUTH_SECRET`: セッション署名用。32文字以上のランダム値
- `BLOG_SYNC_TOKEN`: `content/blog` の同期用。GitHub Actions の Secret にも同じ値を設定する

認証用 migration を本番へ適用するときは、`apps/web` で `./node_modules/.bin/void db migrate --remote` を実行してから配信する。既存の記事・作者テーブルは変更しない。

## ローカルの初期化

Node.js 24.21 以降と Bun 1.3.14 を使用する。`vp install` 後、初回の空のローカル DB を現在のブログスキーマから初期化する。以下はローカル D1/R2 だけを操作する。

```sh
vp run build
cd apps/web
./node_modules/.bin/drizzle-kit export --config drizzle.config.ts > /tmp/burio-local-schema.sql
./node_modules/.bin/wrangler d1 execute DB --local --config dist/ssr/wrangler.json --persist-to .void --file /tmp/burio-local-schema.sql
./node_modules/.bin/wrangler r2 object put burio-com-blog/burio.com_ogp.png --local --file public/burio.com_ogp.png --persist-to .void --content-type image/png
```

既存データベースへ旧 SQL migration を再適用しない。上記の初期化後、または認証移行前の既存ローカル DB には、`apps/web` で次を一度だけ実行する。認証テーブルの追加と履歴記録を1つの transaction で行い、Void が既存ブログテーブルを移行履歴のない DB として拒否するのを防ぐ。

```sh
{
  printf '%s\n' 'BEGIN IMMEDIATE;'
  cat src/db/migrations/20261025060620_same_ultimates.sql
  printf '\n%s\n' \
    'CREATE TABLE IF NOT EXISTS _void_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL);' \
    "INSERT INTO _void_migrations (name, applied_at) VALUES ('20261025060620_same_ultimates.sql', CURRENT_TIMESTAMP);" \
    'COMMIT;'
} > /tmp/burio-local-auth.sql
./node_modules/.bin/void db execute --file /tmp/burio-local-auth.sql
vp run dev
```

## リリース

作業ブランチは staging へマージする。staging が更新されると GitHub Actions が staging → main の PR を作り、main へのマージで Cloudflare Workers Builds が Worker `burio-com` を本番へ配信する。
