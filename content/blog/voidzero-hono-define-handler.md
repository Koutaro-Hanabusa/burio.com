---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 24日目]Hono の define handler ってなんだ？"
tags: ["voidzero", "void", "hono"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」24日目の記事です。

![プロダクトマップ上の Void の位置](./images/voidzero-hono-define-handler-map.png)

- このサイトの閲覧数の API(`routes/api/blog/[id]/` の `POST`)は、Void の `defineHandler` で書いている
- 12月に、Hono 5 にも同じ名前の `defineHandler` が入った
- 今日は2つを読み比べる

## Void のサーバーは Hono

- `routes/` のファイルが Hono のルートになる。`c` は Hono の Context で、`c.env` に Cloudflare のバインディングが入る
- Void は 2026-12-19 時点の最新 1.18.1 でも hono `^4.13.26` に依存していて、Hono 5 ではない
- 出典: https://void.cloud/guide/server-routing 、https://void.cloud/integrations/hono

## Void の defineHandler

- 引数が1つなら、受け取った関数をそのまま返す。型を付けるためだけ
- 引数が複数なら、前に並べた Hono の middleware とつないで、1つのハンドラにする
- 戻り値を変換する
  - オブジェクト・配列・数値・真偽値は JSON
  - 文字列は `text/html`
  - `null`・`undefined` は 204
  - `Response` はそのまま
- `defineHandler.withValidator()` で body・query・params を検証する。Drizzle のスキーマから作るのがおすすめ
- 読む: `voidzero-dev/void` の `packages/void/src/runtime/handler/index.ts`・`response.ts`・`runtime/routing/index.ts`(`7209588`、2026-12-19)、`docs/reference/api/handlers.md`

## Hono の defineHandler

- Hono 5.0.0(2026-12-08)で新しく入った入口 `hono/handler` に、`defineHandler`・`defineMiddleware`・`composeHandlers` がある
- `composeHandlers()` は、middleware とハンドラを1つの値にまとめる。`createHandlers()` と違って、スプレッドしなくていい
- `defineHandler()` は `composeHandlers()` を使う。ハンドラが throw したときに、middleware の `await next()` より後ろが動くようになった(#5689)
- バリデーションは、Standard Schema か関数を渡す。レスポンスも検証できる
- 出典: https://github.com/honojs/hono/pull/5693 、https://github.com/honojs/hono/issues/5689 、https://github.com/honojs/hono/releases/tag/v5.0.0
- 読む: `honojs/hono` の `src/helper/handler/define-handler.ts`・`compose-handlers.ts`・`define-handler.test.ts`(`e85c476`、2026-12-19)
- 要確認: Hono に `defineHandler` が最初に入った時期。#5693 に「`hono/factory` から外した」とあるので、v5 のブランチで先に factory に入っていたようだ
- 要確認: レスポンスを検証するときは `c.json()` ではなく値を返す、と型のコメントにある。動かして確かめる
- 要確認: Hono のドキュメントのページ

## 並べる

|                       | Void                  | Hono 5          |
| --------------------- | --------------------- | --------------- |
| 入口                  | `void`                | `hono/handler`  |
| middleware のつなぎ方 | 引数に前から並べる    | 要確認          |
| 戻り値                | JSON・HTML・204 に変換 | 要確認          |
| バリデーション        | `.withValidator()`    | Standard Schema |
| throw したとき        | 要確認                | #5689 で直った  |

- 要確認: Void が Hono 5 に上げる予定があるか、同じ名前の関数をどうするか(Issue と PR を探す)

## まとめ

- 25日目で、プロダクトマップを描き直す
