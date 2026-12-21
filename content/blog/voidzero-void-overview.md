---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 22日目]Void の概要を理解する"
tags: ["voidzero", "void"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」22日目の記事です。

![プロダクトマップ上の Void の位置](./images/voidzero-void-overview-map.png)

- 21日目の Vinext は、Next.js の API を Vite の上に作り直すものだった
- 今日は、VoidZero 自身が Vite の上に作ったフルスタックの Void を見る
- このサイトも Void で動いている(5日目で少し触れた)。移行の話は23日目
- 要確認: 22日目は最新の 1.18.1 で書く(このサイトは 1.13.1)

## Void ってなんだ？

- 「Build with Vite. Deploy with Void.」。CLI・Platform・SDK の3つでできている
- 流れ
  - npm に 0.7.0 が出たのが 2026-05-07
  - 2026-06 に VoidZero が Cloudflare に加わると発表(1日目)
  - 1.0.3 と 1.1.0 が 2026-10-15
  - 2026-12-19 時点の最新は 1.18.1
- 小ネタ: npm の `void` には 2014〜2017年の別のパッケージがあり、`1.0.0`〜`1.0.2` が使われていたので、新しい Void は 1.0.3 から始まっている
- 出典: https://void.cloud/guide 、https://voidzero.dev/posts/voidzero-cloudflare 、https://www.npmjs.com/package/void
- 読む: https://blog.cloudflare.com/deploy-with-void
- 要確認: 発表日と 1.0 の日付は、公式の告知で裏を取る。npm の日付だけで決めない
- 要確認: 0.7.0 が新しい Void の最初の版か

## 3つの部品

- SDK: `void/db`・`void/kv`・auth・jobs・queues などを import して使う
- CLI: `void init`・`void prepare`・`void deploy` など
- Platform: チームで使うための管理画面と CLI。コーディングエージェントにデプロイさせつつ、Cloudflare の権限は管理者が持つ
- 出典: https://void.cloud/ 、https://void.cloud/reference/cli
- 読む: https://void.cloud/guide/self-hosted-platform 、https://void.cloud/guide/platform-administration
- 要確認: Platform は自分の Cloudflare に立てるもの(self-hosted)だけか、Void がホストするものもあるのか

## アプリの形

- Void app: `routes/` だけの API、SPA と API、`pages/` で SSR する pages モード
  - pages モードには React・Vue・Svelte・Solid のアダプターがある
- 既存のフレームワークに `voidPlugin()` を足す形: TanStack Start・React Router・SvelteKit・Nuxt・Analog・Astro
- 静的サイト: `void deploy --dir`
- 出典: https://void.cloud/guide/app-types

## import からリソースを推論する

- `void/db` などを import すると、使っているリソースを推論して、ローカルでは用意し、デプロイのときに作ってバインディングまで設定する
- このサイトでは、既存の D1 と R2 につなぐため、`void.config.ts` の `inference.bindings` で名前を指定している
- 出典: https://void.cloud/reference/resource-inference
- 要確認: 推論がコードのどこを見ているか(import だけか、使い方まで見るか)

## Vite とのつながり

- `voidPlugin()` は Vite のプラグイン。このサイトの `vite.config.ts` は、`vite-plus` の `defineConfig` に `voidPlugin()` と `voidReact()` を並べている
- `void init` は Vite+ を標準で入れる(18日目)
- サーバー側のルーティングは Hono(24日目)
- 出典: https://void.cloud/guide/server-routing 、https://void.cloud/integrations/hono

## 21日目の3つと並べる

- ここは本人が書く

## まとめ

- 23日目は、このサイトを Void に移した話
