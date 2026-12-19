---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 21日目]番外編: Vinext ってなんだ？OpenNext・Upwind との違い"
tags: ["voidzero", "vite", "nextjs", "vinext", "opennext", "upwind"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」21日目の記事です。

今日はすこし番外編ぽく、VinextやNext.jsにまつわるものを扱います。
Vinextについては、Cloudflare のプロダクト(`cloudflare/vinext`)で、VoidZero のものではない認識です。
最近、Arkor の Upwind というのが熱いということを教えてもらったので、Upwind、OpenNext、Vinext あたりと比べてみたいと思いました。

Laphさんスペシャルサンクス
https://x.com/R0u9h/status/2131701029809033640

## そもそも何が問題なのか

Next.js は Vercel なら `next build` をそのまま動かせます。Vercel が `next build` の結果を、どのページが静的か、どこでサーバーが要るか、キャッシュをどこに置くか、middleware をどう動かすかに読み替えてくれます。
Vercel 以外では、動作するように何かしらの手を入れる必要があります。これが Vercel へのロックインと言われるところでもあると思っています。
それを読み替えるのが OpenNext と Upwind です。一方 Vinext は、Next.js そのものを作り直しています。
- 出典: https://github.com/arkorlab/upwind#what-is-it-for

### 公式の Adapter API

この読み替えを、Next.js 公式の仕組みとして用意したのが Adapter API です。
2025年4月に RFC が出て([RFC: Deployment Adapters API](https://github.com/vercel/next.js/discussions/77740))、2025年10月の Next.js 16 で alpha になり([Next.js 16](https://nextjs.org/blog/next-16))、2026年3月の Next.js 16.2 で stable になりました([Next.js 16.2](https://nextjs.org/blog/next-16-2))。
OpenNext のメンテナーと、Netlify・Cloudflare・AWS Amplify・Google Cloud のエンジニアと一緒に作ったものです([Next.js Across Platforms](https://nextjs.org/blog/nextjs-across-platforms))。

`next build` のときに、Next.js がアプリの中身を、型が付いていてバージョンのある形で書き出します。
中身は、ルート、prerender、静的ファイル、どのランタイムで動かすか、依存、キャッシュのルール、ルーティングです。
アダプターはこれを受け取って、それぞれのホストの仕組みに当てはめます。

アダプターは `next.config` の `adapterPath` で指定し、設定を読み込むときの `modifyConfig` や、ビルドが終わって出力がそろったときの `onBuildComplete` などのフックで受け取ります([Adapters](https://nextjs.org/docs/app/api-reference/adapters))。
API を壊す変更は、Next.js のメジャーバージョンを上げるときにしか入れないとしています([Next.js Across Platforms](https://nextjs.org/blog/nextjs-across-platforms))。

Vercel 自身のアダプターも同じ API を使っていて、Vercel だけの特別な口はありません([Next.js Across Platforms](https://nextjs.org/blog/nextjs-across-platforms))。Vercel のアダプターも OSS で公開されています([nextjs/adapter-vercel](https://github.com/nextjs/adapter-vercel))。


## どこに介入するか

3つは、Next.js の流れのどこに手を入れるかが違います。

![OpenNext・Vinext・Upwind が Next.js の流れのどこに介入するか](./images/voidzero-vinext-intervention.png)

### OpenNext: ビルドの後

OpenNext は、2023年に SST のコミュニティが、Next.js を AWS Lambda で動かすために始めたプロジェクトです([OpenNext](https://opennext.js.org/))。
今は Cloudflare と Netlify も加わっていて、AWS 版は SST のコミュニティ、Cloudflare 版は Cloudflare のチーム、Netlify 版は Netlify のチームがメンテしています。
Cloudflare 向けの `@opennextjs/cloudflare` は 2024年9月からで([npm](https://www.npmjs.com/package/@opennextjs/cloudflare?activeTab=versions))、中で AWS 版の `@opennextjs/aws` を使っています。

やっていることは、`next build` の出力(`.next/`)を、Workers で動く形に作り替えることです。
ただ、この出力は Next.js が仕様として公開しているものではないので、中身を逆算してリバースエンジニアリング的に作り替えるしかありませんでした。
Cloudflare のブログでも、Next.js のバージョンが変わるたびに壊れて直す「もぐら叩き」になると書かれています([How we rebuilt Next.js with AI in one week](https://blog.cloudflare.com/vinext/))。

OpenNext は、Adapter API を一緒に作った側でもあります。
16.2 で stable になり、出力を逆算しなくてよくなったので、Adapter API に乗った AWS・Cloudflare・Netlify 向けの新しいアダプターを作っています([3 Years of OpenNext](https://opennext.js.org/news/2026-03-25-3-years-of-opennext))。
2026年中に出す予定と書かれていましたが、この記事を書いている時点(2026年12月)で npm に出ている `@opennextjs/cloudflare`(1.21.2)は、まだ今までの作り替えるやり方です。
新しいアダプターは [`opennextjs/adapters-api`](https://github.com/opennextjs/adapters-api) で作られています。

そして今の Cloudflare のドキュメントでは、新しく作る Next.js のアプリには OpenNext ではなく vinext を勧めていて、OpenNext のガイドは今あるアプリを保守するためのもの、という位置づけになっています([OpenNext adapter · Cloudflare Workers docs](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/))。


### Vinext: フレームワークごと置き換える

Cloudflare が作った Vite プラグインです。
Next.js の公開 API(ルーティング、SSR、RSC、Server Actions、middleware、`next/*`、CLI)を Vite の上に作り直しています。
OpenNext は変更により壊れやすい、Adapter API は当時まだ初期で Turbopack に依存し、dev は Node.js でしか動かないという段階で、cloudflare側はAIも活用しながらがっと作ったようです。
最初はジョークのように思えましたが、そんなことは無く9月にはv1がリリースされました([Next.js applications, powered by Vite: introducing Vinext 1.0](https://blog.cloudflare.com/vinext-nextjs-on-vite/))。

どうやって Vite の上で動かしているのか、コードを見てみます(2026年12月18日時点の [`f2d6eed`](https://github.com/cloudflare/vinext/tree/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9))。

`next build` は、`app/` を読んでルートを組み立て、サーバー向けとブラウザ向けにビルドしています。
vinext はこれを、Vite の仕組みに分けて置き換えています。

まず、`vinext()` は Vite のプラグインの配列を返す関数です([index.ts L2258](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/index.ts#L2258))。
その中で、Vite の environments を `rsc`・`ssr`・`client` の3つに分けています([L5148](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/index.ts#L5148))。
それぞれ、Server Components を描く環境、HTML を作る環境、ブラウザで動く環境です。
RSC まわりは自前で書かず、`@vitejs/plugin-rsc` に3つの環境の入口を渡して任せています([L2677](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/index.ts#L2677))。

この入口は実在するファイルではなく、`virtual:vinext-rsc-entry` のような仮想モジュールです。
Vite がこの仮想モジュールを読みに来たときに([L6216](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/index.ts#L6216))、`app/` を走査してルートの一覧を作り([routing/app-router.ts L87](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/routing/app-router.ts#L87))、そこからサーバーの入口になるコードを文字列で組み立てて返します([entries/app-rsc-entry.ts L844](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/entries/app-rsc-entry.ts#L844))。

最後に、`next/*` の import を差し替えます。
どの `next/*` をどのファイルに置き換えるかは、26行の JSON にまとまっています([shims/public-shim-map.json](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/shims/public-shim-map.json))。

```jsonc
// 抜粋
"next/link": { "shim": "link", "types": "upstream" },
"next/router": { "shim": "router", "types": "upstream" },
"next/image": { "shim": "image", "types": "upstream" },
```

vinext はこれを Vite の alias に入れて([index.ts L4468](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/index.ts#L4468))、`next/link` を import すると vinext の `shims/link.tsx` が読まれるようにしています。
なので、アプリが `next/*` を import していても、`next` パッケージ自体は動いてないことになります。
JSON の `"types": "upstream"` は、型だけは本家の `next` パッケージの型定義を写して使う、という指定です([scripts/sync-next-types.mjs](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/scripts/sync-next-types.mjs))。

- 出典: https://blog.cloudflare.com/vinext/ 、https://blog.cloudflare.com/vinext-nextjs-on-vite/ 、https://github.com/cloudflare/vinext

### Upwind: ビルドの中

Upwind は、Arkor(株式会社Romanark、札幌)が作っている OSS です([arkorlab/upwind](https://github.com/arkorlab/upwind))。
2026年9月にリポジトリができたばかりで、今は 0.6.0(2026年12月16日)と、まだ 1.0 前です。

使い方は、`next.config` の `adapterPath` に Upwind の adapter を指定するだけです。
すると、自分の `next build` の中で adapter が動き、デプロイに必要なものを `.arkor/` に全部書き出します。
中身は、ルーティングや prerender、Function の一覧を持つ `bundle.json` と、内容のハッシュで名前を付けた静的ファイル、アプリを動かす Function です。

この `.arkor/` を配る runtime も自前で持っています。
静的ファイルや PPR の shell は edge がストレージから返し、動的な部分だけを Function が返します。
デプロイ先は、自分の Cloudflare アカウント、Arkor のホスティング(アルファ版)も使用可能です。

Upwind がいちばん大事にしているのは、Next.js を Next.js のまま動かすことだと思います。
README の「Why Upwind」の最初の項目は「It is still your Next.js.」で、フォークもラッパーもなく、ページの中で Upwind を import する必要もないと書いています([README.md L259](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/README.md?plain=1#L259))。
`upwind dev` も、自分のプロジェクトの Next.js をそのまま動かします。
Next.js を動かさずに API だけをそろえる Vinext とは、ちょうど逆の考え方になっていそうです。

コードも見てみます(2026年12月19日時点の [`e986425`](https://github.com/arkorlab/upwind/tree/e986425b56b986ae213aeaf3b133dccff801ce32))。

Upwind の adapter は、Adapter API の3つのフックを実装しています([index.ts L744](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/index.ts#L744))。

- `getCapabilities`: 対応している機能を Next.js に伝える(Next.js 16.5 から)
- `modifyConfig`: `next build` が設定を読むときに、設定を書き換える
- `onBuildComplete`: ビルドが終わったときに、Next.js から出力の一覧を受け取る

`onBuildComplete` では、受け取った出力から Function を Rolldown でバンドルし直し([function.ts L265](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/function.ts#L265))、最後に `bundle.json` を書きます([index.ts L407](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/index.ts#L407))。
ここで Rolldown が出てくるのは、このカレンダー的にはうれしいところで、adapter は `rolldown` と `oxc-parser` に依存しています([package.json](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/package.json))。

Adapter API だけでは足りないところは、Next.js が出力したファイルにパッチを当てて直しています([patches/](https://github.com/arkorlab/upwind/tree/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/patches))。
パッチは、ファイルの中身を受け取って、書き換えた中身を返すだけの関数で、Rolldown のプラグインから当てます。
おもしろいのは、パッチが何か所書き換えるはずかを知っていて、数が合わなければビルドを落とすところです([patches/types.ts](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/patches/types.ts))。
Next.js 側のコードが変わっても、デプロイした後ではなく、ビルドの時点で気づけます。
さらに、対応している一番古い Next.js から canary まで、毎日パッチを当てて確かめています([next-matrix.yaml](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/.github/workflows/next-matrix.yaml))。
canary は、落ちても CI を失敗にしない予報として回しています。

具体的な例として、`next/og` のパッチ([patches/vercel-og.ts](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/patches/vercel-og.ts))を見てみます。
Turbopack が `next/og` のために出す chunk は、`externalImport("next/dist/compiled/@vercel/og/index.node.js")` の1行で、Workers ではこれを読めません。
そこでパッチで、edge 向けにビルドされた `index.edge.js` を `import()` する形に書き換えています([L66](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/packages/adapter/src/patches/vercel-og.ts#L66))。
また、`@vercel/og` はフォントを `import.meta.url` から fetch するので、Workers では開けません。
Upwind はフォントを Function に同梱して、仮想ファイルシステムから読ませています。

このフォントの問題は Vinext でも起きていて、Vinext は Vite のプラグインで、ビルドするときにフォントを埋め込んで直しています([plugins/og-assets.ts](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/plugins/og-assets.ts))。
同じ問題でも、Vinext は `next/og` ごと自前のものに差し替えたうえで直し、Upwind は Next.js が出したものを使いながら中身を書き換えて直しています。
介入する場所の違いが、そのまま直し方の違いになっています。

- 出典: https://github.com/arkorlab/upwind 、https://www.stayingupwind.com/docs/concepts/how-it-works 、https://www.arkor.dev/ja/about

## できることの違い

介入する場所が違うので、できることも違います。
OpenNext と Upwind は、ビルドそのものは Next.js がやるので、機能は Next.js の実装がそのまま使われます。
ただし、Workers で動く形にする作り替えやパッチが、Next.js の変更に追いつけるかどうかにかかっています。
Vinext は Next.js を動かさないので、作り直した分しか動きません。
その代わり、ビルドは Vite でやるので、Vite のプラグインが使えます。

### やり方の表

|                  | OpenNext                                  | Vinext                         | Upwind                                 |
| ---------------- | ----------------------------------------- | ------------------------------ | -------------------------------------- |
| 介入する場所     | ビルドの後                                | フレームワークごと             | ビルドの中                             |
| ビルド           | `next build`                              | Vite                           | `next build`                           |
| dev              | `next dev`(Workers で試すのは `preview`) | Vite                           | `next dev` + 前段の層                  |
| 対応する Next.js | 15 の最新マイナーと 16                    | 16.x の API                    | 16.2 以降の 16.x                       |
| デプロイ先       | Cloudflare(AWS 版もある)                 | Cloudflare、Nitro を通してほか | 自分の Cloudflare、Node.js、対応ホスト |

OpenNext は、変換に時間がかかるので、開発中は変換せずに `next dev` を使うよう勧めています([Develop and deploy](https://opennext.js.org/cloudflare/howtos/dev-deploy))。
`next.config` で `initOpenNextCloudflareForDev()` を呼ぶと、`next dev` の中から Cloudflare のバインディングが使えます。
Workers のランタイムで動くかを確かめるのは、ビルドしてから `opennextjs-cloudflare preview` で、という流れです。

16 系に限ると、対応する Next.js は OpenNext がいちばん狭いです。
ドキュメントでは「16 のすべてと 15 の最新マイナー」ですが、セキュリティ修正のたびに下限が上がり、今の 1.21.2 では `>=15.5.31 <16 || >=16.5.2` です([OpenNext Cloudflare](https://opennext.js.org/cloudflare))。
Vinext は `next` パッケージを使わないので、「Next.js 16.x の API に合わせている」という意味での 16.x です。

### 機能の表

それぞれのドキュメントに書いてあることを並べると、こうなります。

|                                   | OpenNext                  | Vinext                                | Upwind                       |
| --------------------------------- | ------------------------- | ------------------------------------- | ---------------------------- |
| PPR・Cache Components             | PPR は対応一覧にある      | まだ不完全                            | 対応(shell を edge から返す) |
| `"use cache"`                     | 対応                      | 対応                                  | 対応                         |
| ISR                               | 対応                      | 対応                                  | 対応                         |
| `next/og`                         | 対応一覧にない            | 対応(shim)                            | 対応(パッチ)                 |
| Node.js の middleware(`proxy.ts`) | experimental(1.20.3 から) | 対応                                  | 対応(別の Function にもなる) |

出典は、OpenNext が [OpenNext Cloudflare](https://opennext.js.org/cloudflare) の Supported Next.js features、Vinext が [README](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/README.md) と [differences.mdx](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/docs/reference/differences.mdx)、Upwind が [README](https://github.com/arkorlab/upwind/blob/e986425b56b986ae213aeaf3b133dccff801ce32/README.md) です。
どれも書いてあるだけで、今回は実際に動くかまでは確かめていません。

表に出ない違いもあります。
Vinext は `next build` をしないので、ページが静的か動的かを、ビルドのときではなくリクエストのときに決めています。
描画中に `headers()` や `cookies()` が呼ばれるとフラグを立て([shims/headers.ts L893](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/shims/headers.ts#L893))、描き終わったときにフラグが立っていたらキャッシュに書きません([server/app-page-cache-finalizer.ts L596](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/packages/vinext/src/server/app-page-cache-finalizer.ts#L596))。
そのため、RSC だけを描くクライアントナビゲーションでは、`"use client"` のページが `searchParams` を読んでいても気づけない、といったズレがあります([differences.mdx の Caching](https://github.com/cloudflare/vinext/blob/f2d6eed97c8aa780e0a94b0a5b328083eddb07a9/docs/reference/differences.mdx))。

互換性の数字もそれぞれ出していますが、測っているものが違うので並べません。
Vinext は、2月の時点で Next.js 16 の API の 94%([How we rebuilt Next.js with AI in one week](https://blog.cloudflare.com/vinext/))、1.0 では要望の多い機能のテストで 99% 超(Cache Components を除く)としています([Next.js applications, powered by Vite: introducing Vinext 1.0](https://blog.cloudflare.com/vinext-nextjs-on-vite/))。
Arkor は、Next.js のデプロイテストのアサーションの 99.90% としていますが、自分たちで測った数字で、スキップした 5,868 件は分母に入っていません([Next.js Adapter API のテスト通過状況](https://www.arkor.dev/ja/adapter-api)、2026年11月5日の実行)。

## さわってみる

デプロイまでするのは大変なので、同じ Next.js アプリを4通りにビルドして、ビルド時間と成果物を比べてみました。
OpenNext・Vinext・Upwind に加えて、基準として素の Next.js(`next build`)も入れています。
OpenNext と Upwind は中で `next build` を走らせていて、Vinext はそれを置き換えているので、素の `next build` と比べるとそれぞれの差が見えるはずです。

検証に使ったリポジトリはこちらです。

https://github.com/Koutaro-Hanabusa/nextjs-workers-build-benchmark

### 条件

題材は、静的なページ、`cookies()` を読むページ、動的な OG 画像(`next/og`)の3つだけの小さなアプリです([shared/app](https://github.com/Koutaro-Hanabusa/nextjs-workers-build-benchmark/tree/main/shared/app))。
OG 画像には `generateStaticParams` を付けていないので、リクエストのたびに描かれ、`@vercel/og` がサーバー側に入ります。

- Next.js は 16.5.2(`@opennextjs/cloudflare` 1.21.2 が受け付ける 16 系で一番低い版)
- `next build` の型チェックは切る(Vinext は型チェックをしないので)
- OpenNext はキャッシュなし、Vinext は `vinext init` でキャッシュなし・画像最適化なし・prerender なし、Upwind は初期設定のまま
- Apple M4 で、hyperfine で5回測った平均(ウォームアップ1回)。毎回ビルドの出力とキャッシュを消してから測る

Vinext だけは prerender なしなので、ほかの3つと違って静的なページをビルドのときに描いていません。

### ビルド時間

|          | ビルド時間 | 素の Next.js と比べて |
| -------- | ---------: | --------------------: |
| Next.js  |     1.76 秒 |                  1.00 |
| OpenNext |     6.44 秒 |               3.65 倍 |
| Vinext   |     2.31 秒 |               1.31 倍 |
| Upwind   |     6.95 秒 |               3.94 倍 |

OpenNext と Upwind は、素の `next build` よりおおよそ5秒長くかかりました。
この差が、OpenNext では出力の作り替え、Upwind では Function のバンドルにかかった時間だと思います。

意外だったのは、Vinext が素の `next build` より少し遅かったことです。
ただ、このアプリは5ルートしかないので、時間の大半は起動などの決まった部分だと思います。
アプリが大きくなったときにどうなるかは、今回は測れていません。

### 成果物

|          | 出力                  | ファイル数 | Worker のサイズ(gzip) |
| -------- | --------------------- | ---------: | --------------------: |
| Next.js  | `.next/`              |        207 |  (参考)314.5 KiB |
| OpenNext | `.open-next/`         |      1,130 |          1,740.3 KiB |
| Vinext   | `.cloudflare/output/` |        181 |          1,266.5 KiB |
| Upwind   | `.arkor/`             |         58 |          1,448.2 KiB |

Worker のサイズは、Worker としてアップロードするものを、ファイルごとに gzip して足したものです。
OpenNext は `wrangler deploy --dry-run` の出力、Vinext は Worker のバンドル、Upwind は `bundle.json` に書かれた Function のモジュールを数えています。
素の Next.js は Worker ではなく、`@vercel/og` も実行時に `node_modules` から読むので、参考の値です([results/inspect.md](https://github.com/Koutaro-Hanabusa/nextjs-workers-build-benchmark/blob/main/results/inspect.md))。

OpenNext の `.open-next/` は 1,130 ファイルと、ほかより桁がひとつ多くなりました。
`node_modules` をコピーしたうえで作り替えていて、`@vercel/og` も node 版と edge 版の両方が入っていました。
Upwind の `.arkor/` は、内容のハッシュで名前を付けたファイルが並んでいるだけで、ファイル数がいちばん少ないです。
ファイル名は中身の SHA-256 で、どの URL のファイルかは `bundle.json` が対応表として持っています。
中身が変わらなければ名前も変わらないので、次のデプロイで上げ直さなくて済む、という作りです。
静的ファイルは Next.js が出したままのもの、Function は Upwind がバンドルし直してパッチを当てたあとのものの、ハッシュになっていました。
Worker のサイズは、Vinext がいちばん小さくなりました。

## まとめ

今日は OpenNext・Vinext・Upwind と Next.js をいろんなところで動かすアプローチをとっているものたちを見てみました。

介入する場所が違うと、何を手放すかも違うと感じました。
Vinext は Next.js そのものを手放す代わりに Vite に乗れて、OpenNext と Upwind は Next.js を手放さない代わりに、ビルドの後処理(今回は約5秒)と、Next.js の変更を追いかけ続ける手間を引き受けています。
同じ `next/og` のフォントの問題でも、Vinext は Vite のプラグインで、Upwind は Next.js の出力へのパッチで直していたのが、その違いをよく表していると思います。

ビルド時間は、今回の小さいアプリでは、Vinext も素の `next build` より速くはなりませんでした。
Vite に乗る良さが速さにも出てくるのかは、もう少し大きいアプリで試してみたいなと思いました。

そして、Upwind を開発している Arkor はこれから流行るのではないかと思いました！
Laphさんが目を付ける理由もなんとなくわかった気がします。私もこれからの動きをウォッチしておきたいです。
