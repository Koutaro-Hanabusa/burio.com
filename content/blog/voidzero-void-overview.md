---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 22日目]Void の概要を理解する"
tags: ["voidzero", "void"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」22日目の記事です。

![プロダクトマップ上の Void の位置](./images/voidzero-void-overview-map.png)

21日目の Vinext は、フルスタックともいっていい Next.js の API を Vite の上に作り直すものでした。
今日は、VoidZero 自身が Vite の上に作ったフルスタックの Void を見たいと思います。

## Void ってなんだ？

「Build with Vite. Deploy with Void.」を掲げる、フルスタックのフレームワークです。Cloudflare の上に作られていて、D1 や R2 などもそのまま使えます。

クローズドベータの段階ではマネタイズの構想もありましたが、VoidZero が Cloudflare に買収されたことがきっかけのひとつになり、OSS になりました([VoidZero is Joining Cloudflare](https://voidzero.dev/posts/voidzero-cloudflare)、[Deploy with Void](https://blog.cloudflare.com/deploy-with-void/))。

中身は CLI・Platform・SDK の3つでできています。

### CLI

`void` コマンドです([CLI Reference](https://void.cloud/reference/cli))。
`void init` で新しいプロジェクトや今あるプロジェクトに Void を入れ、`void deploy` でデプロイします。
`void deploy` は、ビルドして、使っているリソースを用意し、DB のマイグレーションを当てて、公開するところまでを1つのコマンドでやります([Deployment](https://void.cloud/guide/deployment))。
ほかにも、Vite を起動せずに `.void` の生成物を作る `void prepare` などがあります。

### Platform

チームで使うための仕組みで、管理画面と CLI(`void platform`)でユーザー・プロジェクト・デプロイを管理することができます([Platform Administration](https://void.cloud/guide/platform-administration))。
コーディングエージェントにデプロイさせつつ、Cloudflare の権限は管理者が持つ、という使い方を想定しているようです。[Cloudflare OS](https://blog.cloudflare.com/cloudflare-os/) っぽさも感じます。
メンバーは Cloudflare の認証情報を持たずに、自分のログインで `void deploy` できます([Install a Void Platform](https://void.cloud/guide/self-hosted-platform))。

ドキュメントで案内されているデプロイ先は、自分の Cloudflare に直接デプロイするか、チームが自分の Cloudflare に立てた Platform にデプロイするかの2つです。
Platform を立てるには、Cloudflare の Workers for Platforms が必要です。
どちらもアプリ側の API は同じで、Platform にするとアクセスの管理やデプロイの履歴などが加わります([What is Void?](https://void.cloud/guide/))。

### SDK

アプリのコードから import して使う部分です。
`void/db`・`void/kv`・`void/storage`・`void/ai`・`void/queues`・`void/auth` などがあり、import するだけで Void が必要なリソースを用意してくれます(あとで詳しく見ます)。

ルーティングも SDK に入っています。
`routes/` に置いたファイルがそのまま API のパスになり(`routes/api/hello.ts` → `/api/hello`)、`defineHandler` でハンドラーを記述することができます([Server Routing](https://void.cloud/guide/server-routing))。

```ts
// routes/api/hello.ts
import { defineHandler } from "void";

export const GET = defineHandler((c) => {
  return { message: "Hello!", timestamp: Date.now() };
});
```

`pages/` にコンポーネントを置くとページになり、横に置いた `.server.ts` の loader でデータを渡します([Pages Routing](https://void.cloud/guide/pages-routing/overview))。
既存のフレームワークと組み合わせることもできます。
その場合は Void の SDK のルーティングなどは使わずに、使用するフレームワーク側のものを使うことになるでしょう。

## アプリの形

Void で作れるアプリの形は、大きく3つあります([Supported App Types](https://void.cloud/guide/app-types))。
どの形かはプロジェクトから自動で判定され、`void.config.ts` の `inference.appType` で固定することもできます。

### Void app

ルーティングもデプロイも Void に任せる形です。
`routes/` だけの API、`src/` のフロントエンドと API を組み合わせた SPA、`pages/` でサーバーで描画する pages モードの3通りがあります。
pages モードには React・Vue・Svelte・Solid のアダプターがあります。
`output: 'static'` にすると、ビルド時に全ページを書き出して、Worker なしで配信することもできます([SSG](https://void.cloud/guide/ssg))。

このサイトもこの形で、`appType: "void"` にして、`voidReact()` で pages モードを React で使っています。

### 既存のフレームワークに足す

フレームワークの Vite の設定に `voidPlugin()` を足す形です。
ルーティングと描画はフレームワークに任せて、Void の DB やストレージ、デプロイ部分だけを活用します([Meta-Frameworks](https://void.cloud/integrations/frameworks/overview))。
対応しているのは TanStack Start・React Router v7・SvelteKit・Nuxt・Analog・Astro(v7 以上)です。
対応表には載っていませんが、Vinext についての記述もあり、[Deploy with Void](https://blog.cloudflare.com/deploy-with-void/) でも組み合わせられるフレームワークの1つに挙がっているので、対応しているはずです。
ただし、Void のドキュメントの [Cloudflare](https://void.cloud/integrations/cloudflare) のページでは「The vinext adapters are experimental.」とされています。

### 静的サイト

ビルド済みのファイルを `void deploy --dir <path>` でそのままデプロイする形です。
どのパスにも `index.html` を返す SPA と、ページごとに HTML がある静的サイト(VitePress など)とで、見つからないパスの扱いが変わります。

## Cloudflare リソースの推論

`void/db` などを import すると、Void がコードから使っているリソースを推論します([Resource Inference](https://void.cloud/reference/resource-inference))。
ローカルではそのリソースを用意し、デプロイのときには Cloudflare に作ってバインディングまで設定してくれます。

見ているのは import だけではなく、`env.DB` や `c.env.DB` のように env から読んでいるところも見ます。
`c.env['KV']` や `const { DB } = c.env` のような書き方も拾います。

### コードではどうしているか

どうやって推論しているのか、コードを見てみます(2026年12月19日時点の [`08ef507`](https://github.com/voidzero-dev/void/tree/08ef507a3bae73cfeac1553480f44604c0e00e67))。

本体は [`inference/walk.ts` の `inferBindingsFromSource`](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L55-L239) で、ファイルを1つずつ読んで、D1・KV・R2 などが要るかどうかを true / false で返します。
パースには `vite` の `parseSync` を使っています。Vite 8 では Rolldown から再エクスポートされているもので、中身は Oxc のパーサーです。

import の判定は、import 先の文字列を見て、`void/db` なら D1、`void/storage` なら R2 と `switch` で振り分けているだけでした([L88-L124](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L88-L124))。
推論と聞いて身構えていましたが、かなり愚直です。
基本は AST を見るわけではなく、パーサーが返す import の一覧を見ていて、`import type` だけの import は数えません。

env のほうは AST を見て、`env.DB` のようなプロパティの参照や、`const { DB } = c.env` のような分割代入を拾っています([L189-L234](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L189-L234))。
ただし、先に正規表現で `env` と `DB`・`KV` などの名前が両方あるファイルだけに絞ってから歩きます([L32-L34](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L32-L34)、[L190-L193](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L190-L193))。

見ているのは import しているかと、env のどの名前に触っているかだけで、呼び出しの中身までは追っていません。
env から拾う名前も、`DB`・`KV`・`STORAGE`・`AI`・`SANDBOX` と `QUEUE_` で始まるもの、と決め打ちです([L144-L166](https://github.com/voidzero-dev/void/blob/08ef507a3bae73cfeac1553480f44604c0e00e67/packages/void/src/inference/walk.ts#L144-L166))。
実行時に決まるキーや、決め打ち以外の名前のように拾えないものは、`inference.bindings` で指定します。

このサイトでは R2 を `env.R2_BUCKET` で読んでいて、`STORAGE` ではないので拾われません。移行のあれこれの関係です。
そこで `void.config.ts` で次のように指定しています。

```ts
// void.config.ts(抜粋)
inference: {
  appType: "void",
  bindings: { db: "DB", storage: "R2_BUCKET" },
},
```

## まとめ

VoidZero はツールチェインのイメージがかなり強いですが、それらのアセットやナレッジをもってフルスタックフレームワークを提供するのはとても良いなと思いました。
しかも OSS。

一方、ベンダーロックインなのでは？という意見もあると思いますが、これは良い意味でロックインされていると思っています。
Cloudflare を存分に活用するためだけにできていて、ブラックボックスになっているところが無いと感じているためです。
いちばん魔法っぽく見えるリソースの推論も、コードを読むと import と env の名前を見ているだけで、拾えないものは `inference.bindings` で明示できます。
暗黙に動くところはあっても、読めば分かる範囲に収まっています。

個人開発の範囲では Cloudflare を使わない理由も無いのと同時に Void を使わない理由も無いのかなと思います。実際このブログサイトも Void に移行しています(移行の話は23日目で書きます)。
