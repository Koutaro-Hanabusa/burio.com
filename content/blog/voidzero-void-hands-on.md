---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 23日目]Void をさわってみた"
tags: ["voidzero", "void"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」23日目の記事です。

![プロダクトマップ上の Void の位置](./images/voidzero-void-hands-on-map.png)

- このサイトは Void で動いている(5日目で少し触れた)
- 今日は、2026-10-25 にこのサイトを Void に移した話
- 23日目と24日目は、このサイトで動いている 1.13.1 で書く

## 移行前の構成

- `apps/web`: TanStack Router・Query・Form、tRPC のクライアント、`@cloudflare/vite-plugin`
- `apps/server`: Hono と tRPC。別の Worker(`burio-com-server`)
- 記事の情報は D1、本文は R2 の Markdown
- 要確認: 計画(`docs/void-migration-plan.md`)には TanStack Start と書いたが、移行前の `apps/web/package.json` に `@tanstack/react-start` はない

## 移行後の構成

- Worker 1つ(`burio-com`)が、画面・API・管理者の認証・画像のアップロードを持つ
- 何を何に置き換えたか

| 移行前                         | Void                                    |
| ------------------------------ | --------------------------------------- |
| ページ(TanStack Router)        | `pages/`                                |
| データ取得(tRPC と TanStack Query) | loader(`*.server.ts`)               |
| 更新とフォーム(tRPC と TanStack Form) | Actions と `Form`・`useForm`     |
| API(Hono)                      | `routes/` と `defineHandler`            |
| 管理者の認証(IP 制限)          | GitHub ログイン(#267)                   |
| OG 画像                        | `void/image` の `OgImageResponse`(#269) |

- Hono は直接使わなくなったが、Void の中で使われている(24日目)
- 要確認: OG 画像は移行前に何で作っていたか
- 要確認: loader のファイル名の規則

## PR の分け方

| PR         | 日付       | 中身                                                     | 行数                      |
| ---------- | ---------- | -------------------------------------------------------- | ------------------------- |
| #258       | 2026-10-25 | 全部入り(分けたので閉じた)                               | +2,215 / −32,440          |
| #259〜#264 | 2026-10-25 | 画面ごとに6本に分けた移行                                | 合わせて +3,347 / −33,467 |
| #267       | 2026-10-25 | 管理者の認証を Void の GitHub ログインにした             | +701 / −491               |
| #269       | 2026-12-06 | OG 画像を `void/image` で作るようにした、1.13.1 に上げた | +736 / −1,088             |

- 1本で作ったあと、画面と、その画面に要る loader・API・テストを1本ずつに分け、同じ日にマージした
- 要確認: #264 の −32,596 行には、自動生成された型の削除が入っている。コードの量を書くなら分けて数える

## つまずいたところ

- minimumReleaseAge(公開から7日はインストールしない設定)で最新の 1.2.1 が入らず、1.1.11 から始めた
- Void が、古い `.dev.vars`・`.env.production` と Wrangler の設定を受け付けなかった
- 1.1.11 で、開発サーバーが `app.head is not a function` で落ちた
- Vite+ の版が混ざって、native binding のエラーになった
- Workers Builds で、デプロイのコマンドに `--config dist/ssr/wrangler.json` が要った
- 保存が 500 で失敗すると `Form` が unmount されて、書きかけの原稿が消えた
- 1.13 で、`custom_domain` のルートから `zone_name` を外す必要があり、Node.js 24.22.3 以上が必要になった
- 出典: `worklog.md`、コミット `0bf2104`・`2d8f5f2`
- 要確認: `worklog.md` は作業の記録なので、記事では自分の言葉で書き直す
- 要確認: `app.head is not a function` が今の版で直っているか

## よかったところ・気になったところ

- ここは本人が書く

## まとめ

- 要確認: 認証の許可 ID や Secret の名前をどこまで出すか(値は出さない)
- 24日目は、移行で使った `defineHandler` を Hono 5 のものと比べる
