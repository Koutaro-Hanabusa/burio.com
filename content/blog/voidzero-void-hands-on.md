---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 23日目]Void をさわってみた"
tags: ["voidzero", "void"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」23日目の記事です。
先日の記事でも書いたように、このサイトはVoidで開発されています。
TanStack Router→TanStack Start→Voidと移行してきた所感などを話せればと思います。

![プロダクトマップ上の Void の位置](./images/voidzero-void-hands-on-map.png)

## 移行前

このサイトは、2025年10月に TanStack Router の SPA として作り始め、2026年5月に SSR するために TanStack Start へ移しました。Void に移す直前の構成は次のとおりです。

フロントエンドは、TanStack Start(`@tanstack/react-start` 1.154.14。Router・Query・Form)を使用していて、ブログ画面などでserverFnを使用していました。
バックエンドはHonoで書かれていました。それぞれ別の Worker にデプロイしていました。
記事の情報は D1、本文は R2 の Markdown、OG 画像はバックエンドで `@cf-wasm/og` の `ImageResponse` を使って作っていた構成です。

```
apps/
├── web/                       # TanStack Start
│   └── src/
│       ├── routes/            # 画面
│       │   ├── __root.tsx
│       │   ├── index.tsx
│       │   ├── blog/
│       │   │   ├── index.tsx
│       │   │   └── $id/index.tsx
│       │   ├── admin/
│       │   └── api/og/blog/$id.ts   # OG 画像を server へ中継
│       ├── features/
│       │   ├── blog/
│       │   │   ├── api/       # serverFn(getBlogPosts・getBlogPost)
│       │   │   ├── components/
│       │   │   ├── hooks/
│       │   │   └── utils/
│       │   ├── admin/
│       │   └── home/
│       ├── utils/             # tRPC のクライアント
│       └── router.tsx
└── server/                    # Hono
    └── src/
        ├── index.ts
        ├── routers/           # tRPC(blog・admin)
        ├── middleware/        # 管理者の認証・IP
        ├── features/og/       # OG 画像(@cf-wasm/og)
        └── db/                # D1 のスキーマ・マイグレーション
```

## 移行後

2026-10-25 に Void へ移し、画面・API・管理者の認証・画像のアップロードを、1つの Worker(`burio-com`)にまとめました。`apps/server` はなくなり、今は `apps/` の下にアプリが1つあるだけです。

```
apps/                          # Void(Worker: burio-com)
├── void.config.ts
└── src/
    ├── pages/                 # フロントエンド側
    │   ├── layout.tsx
    │   ├── index.tsx
    │   ├── index.server.ts
    │   ├── blog/
    │   │   ├── index.tsx
    │   │   ├── index.server.ts
    │   │   ├── [id].tsx
    │   │   └── [id].server.ts
    │   └── admin/
    ├── routes/                # バックエンド側 API(defineHandler)
    │   ├── api/
    │   ├── og/blog/[id].ts
    │   ├── r2/images/[filename].ts
    │   └── upload/image.ts
    ├── features/
    │   ├── blog/
    │   │   ├── web/           # 画面から使う
    │   │   │   ├── components/
    │   │   │   ├── hooks/
    │   │   │   └── utils/
    │   │   └── server/        # D1・R2 の読み書き、OG 画像
    │   ├── admin/
    │   │   ├── web/
    │   │   └── server/        # 管理者かどうかの確認
    │   └── home/
    │       └── web/
    ├── auth.ts                # GitHub ログイン(defineAuth)
    └── db/migrations/         # 認証のテーブル
```

ざっくり言うと、`routes/` がバックエンド、`pages/` がフロントエンドです。`pages/` の中でも、`.server.ts` で終わるファイルはサーバーで動きます。移行前に serverFn で書いていたところは、ここに置き換わりました。
`features/` は、ドメインごとに `web/` と `server/` に分けています。`web/` には画面から使う部品や hooks を、`server/` には `routes/` と `.server.ts` の両方から使う、D1・R2 の読み書きなどを置いています。
この分け方は、Oxlint の `no-restricted-imports` で守っています。`pages/` の `.tsx` や `features/*/web/` から `server/` を import したり、`routes/` や `features/*/server/` から `web/` を import したりするとエラーになります(型の import だけは通します)。

設定はこんな形です。同じ形のルールを、`features/*/server/` と `routes/` にも置いています。

```ts
// vite.config.ts の lint.overrides(3つのうちの1つ)
{
  files: [
    "apps/src/pages/**/*.tsx",
    "apps/src/features/*/web/**",
    "apps/src/components/**",
    "apps/src/hooks/**",
    "apps/src/utils/**",
    "apps/src/lib/**",
  ],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: [
          {
            regex: "^(@/|\\.\\.?/)(.+/)?server(/|$)",
            allowTypeImports: true,
            message: "server はサーバー専用です。pages の .server.ts か routes から呼んでください",
          },
        ],
      },
    ],
  },
},
```

比較表みたいな感じにしておくとこうです。

| 移行前                                       | Void                                 |
| -------------------------------------------- | ------------------------------------ |
| ページ(TanStack Router)                      | `pages/`                             |
| データ取得(serverFn、tRPC と TanStack Query) | loader(`*.server.ts`)                |
| 更新とフォーム(tRPC と TanStack Form)        | Actions と `Form`・`useForm`         |
| API(Hono)                                    | `routes/` と `defineHandler`         |
| 管理者の認証(IP と署名付き Cookie)           | Void の GitHub ログイン(Better Auth) |
| OG 画像(`@cf-wasm/og`)                       | `@cf-wasm/og` のまま(あとで変えた)   |

Pages・loader・Actions のしくみは22日目に書いたので、ここではこのサイトで何をどこに置いたかを書きます。

### ページとデータの取得

画面は `pages/` に置き、データの取得は画面の隣の `.server.ts` に書きます。たとえば記事のページは、`pages/blog/[id].tsx` と `pages/blog/[id].server.ts` が組になっていて、`.server.ts` に loader と head を書いています。
移行前は、ブログの画面は serverFn から tRPC で `apps/server` を呼び、管理画面は tRPC と TanStack Query で同じく `apps/server` を呼んでいました。今は loader から D1 と R2 を直接読むので、間に API を挟まなくなりました。
serverFn との違いは、`.server.ts` がそのページ専用なところです。serverFn は関数としてどこからでも呼べますが、loader の結果はそのページに props で渡され、action には `Form`・`useForm` から送ります。このサイトでは serverFn をブログのページの loader の中でだけ呼んでいたので、そのまま loader に置き換えられました。

### 記事の作成・更新・削除

記事の作成・更新・削除は Actions で書き、フォームは TanStack Form から Void の `Form` と `useForm` に替えました。送信先や入力の型は action から決まるので、画面とサーバーで同じ型を別々に書かなくてよくなりました。

### API

画像のアップロードや閲覧数、OG 画像のように、画面ではなく HTTP のレスポンスをそのまま返すものは `routes/` に置き、`defineHandler` で書いています。Hono は直接使わなくなりましたが、`defineHandler` の中では Hono の context を使っています。ここは24日目で詳しく見ます。

### 管理者の認証

管理者の認証は、許可した IP と自前の署名付き Cookie から、Void の GitHub ログイン(中身は Better Auth)に替えました。`auth.ts` で管理者として許可する GitHub のアカウントを決め、管理画面の loader と action、画像のアップロードでセッションを確かめています。

### 記事の保存先

記事の保存先は、D1 と R2 のまま変えていません。ブラウザで書いて、画像を貼って、保存したらすぐ出る、という今の書き方を残したかったからです。
Void には Markdown をページにする `@void/md` もありますが、これはソースに置いた Markdown ファイルをページにする機能です。ブラウザで編集する使い方とは違うので、使っていません。

## `void/image`

移したとき(1.1.11)の Void には、OG 画像を作る機能がなかったので、`@cf-wasm/og` を使ったままでした。

その後、1.13.0(2026-12-03)で `void/image` が入ったので、2026-12-06 に 1.13.1 に上げて、OG 画像を `void/image` の `OgImageResponse` で作るようにしました。

`@cf-wasm/og` では Satori が自前でレイアウトを計算しますが、`void/image` では Cloudflare の Browser Run が使われます。
フォントを取ってくる、背景画像を base64 にする、手でエスケープする、といった処理がいらなくなったのも楽です。
テンプレートは `void/html` の `html` タグで書き、埋め込んだ値は自動でエスケープされます。(Hono JSXでの記述も可能ですが、`@cf-wasm/og` の時点でhtmlになっていたので採用せず)

OG 画像の話は中野.dev #1 のスライドにまとめたので、詳しくはそちらを見てください。

[オレオレサイトOG画像冒険記](https://slide.burio16.com/void-og-image/)

## まとめ

VoidZero側がフレームワークを用意してくれるのは本当にでかいなと思いました。
ルーティングの部分だけでなく、データ取得や、フォーム制御周りの機能まで提供しているため、TanStack QueryやFormまで剥がすことができました。
使い始めはTanStack系の方が書きやすいと感じる場面もありましたが、Voidの機能をちゃんと使うようになってからは、書きにくさは感じなくなりました。
OG画像の機能が追加されたのもとても助かっています。

前の記事でも書きましたが、本当にこれでいい感はあります。もちろんプロダクションレベルになると課題は見つかってくるのかもしれませんが、個人の範疇であればVoidをフレームワークとして使うか、またはプラグインとしてTanStackと合体させるのを選ぶと思いました。

24日目は、移行で使った `defineHandler` を Hono 5 のものと比べてみます。
