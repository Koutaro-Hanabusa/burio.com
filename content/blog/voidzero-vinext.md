---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 21日目]番外編: Vinext ってなんだ？OpenNext・Upwind との違い"
tags: ["voidzero", "vite", "nextjs", "vinext", "opennext", "upwind"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」21日目の記事です。

- 今日は番外編。Vinext は Cloudflare のプロダクト(`cloudflare/vinext`)で、VoidZero のものではない
  - 1日目のプロダクトマップにも入れていない
- それでも書く理由: Vinext は Next.js を Vite の上で動かしている。ほかのやり方と比べると、Vite に乗る意味が見える
- 比べるのは Vinext・OpenNext・Upwind の3つ。Upwind は教えてもらって知った
- 自分は mySlides を、18日目で書いたとおり `next build` のまま Vite+ に移し(PR #220)、6月に OpenNext から vinext に移した([PR #231](https://github.com/Koutaro-Hanabusa/myslides/pull/231))

## そもそも何が問題なのか

- Next.js は Vercel なら `next build` をそのまま動かせる。Vercel が `next build` の結果を、どのページが静的か、どこでサーバーが要るか、キャッシュをどこに置くか、middleware をどう動かすかに読み替えてくれる
- Vercel 以外では、その読み替えを誰かがやらないといけない。ここが Vercel へのロックインと言われるところ
- 読み替えるのが OpenNext と Upwind。Vinext は読み替えずに作り直す
- 出典: https://github.com/arkorlab/upwind#what-is-it-for

### 公式の Adapter API

- 2026-03-18 の Next.js 16.2 で stable になった
- OpenNext・Netlify・Cloudflare・AWS Amplify・Google Cloud と一緒に作った。Vercel 自身のアダプターも同じ API で公開している
- ビルド時に、ルート・prerender・静的ファイル・ランタイム・キャッシュのルールを、型付きでバージョンのある形で渡してくれる
- `next.config` の `adapterPath` で指定し、`modifyConfig` や `onBuildComplete` などのフックで受け取る
- 出典: https://nextjs.org/blog/next-16-2 、https://nextjs.org/blog/nextjs-across-platforms 、https://nextjs.org/docs/app/api-reference/adapters
- 読む: Adapter API のサブページ(Creating an Adapter、API Reference、Use Cases、Implementing PPR in an Adapter)、https://nextjs.org/docs/app/api-reference/config/next-config-js/adapterPath
- 要確認: 2025-03 に RFC、2025-10 の Next.js 16 で alpha という流れは Netlify と OpenNext の記事から(https://opennext.js.org/news/2026-03-25-3-years-of-opennext)。Next.js 側で裏を取る

## どこに介入するか

- 3つは、Next.js の流れのどこに手を入れるかが違う

```text
自分のコード
   │  next/* の API          ← Vinext: ここから下を全部作り直す
next dev / next build(Turbopack)
   │  Adapter API            ← Upwind: 公式の差し込み口に乗る
.next/ の出力
   │                         ← OpenNext: できあがった出力を作り替える
Workers で配る
```

- 要確認: 図は描き直す

### OpenNext: ビルドの後

- 2023 年に SST のコミュニティが AWS Lambda 向けに始めた(リポジトリは 2022-11 にできた `sst/open-next`、今の `opennextjs/opennextjs-aws`)。今は Cloudflare と Netlify も加わり、Cloudflare アダプターは Cloudflare のチームがメンテしている
- Cloudflare 向けの `@opennextjs/cloudflare` は 2024-09 から。中で `@opennextjs/aws` を使っている
- `next build` の出力(`.next/`)を、Workers で動く形に作り替える
- Cloudflare のブログは、非公開の出力を逆算するので Next.js が変わるたびに壊れる(もぐら叩き)と書いている
- OpenNext は Adapter API を一緒に作った側。16.2 で stable になり「出力を逆算しなくてよくなった」として、AWS・Cloudflare・Netlify 向けに Adapter API に乗った新しいアダプターを作っている(`opennextjs/adapters-api`)
- 今の Cloudflare のドキュメントでは、既存アプリを保守するためのもので、新しく作るなら vinext を勧めている(2026-10-12 更新)
- 出典: https://opennext.js.org/ 、https://opennext.js.org/news/2026-03-25-3-years-of-opennext 、https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/ 、https://blog.cloudflare.com/vinext/
- 読む: https://opennext.js.org/cloudflare/howtos/dev-deploy (dev の仕組み)、https://opennext.js.org/cloudflare/known-issues
- 要確認: Adapter API 版がいつ `@opennextjs/cloudflare` に入るか

### Upwind: ビルドの中

- Arkor(株式会社Romanark、札幌)が作っている OSS。2026-09-24 にリポジトリができ、今は 0.6.0(2026-12-16)で 1.0 前
- `next.config` に `adapterPath` を1行足すと、自分の `next build` の中で adapter が動き、`.arkor/` を書く
  - `bundle.json`(ルーティング・prerender・cron・Function の一覧)、内容のハッシュで名前を付けたファイル、Function(`app`、`proxy.ts` があれば `middleware`)
- Adapter API で足りないところは、Next.js の出力にパッチを当てる。パッチは毎日、対応範囲の Next.js と canary で確かめている
- 出力を配る runtime も自前。静的ファイルや PPR の shell は edge がストレージから返し、動的な部分だけ Function が返す
- デプロイ先は、自分の Cloudflare アカウント、Node.js、バンドルの仕様を実装したホスト。Arkor Hosting はそのひとつ(アルファ版)
- `upwind dev` は、自分の `next dev` の前に薄い層を置くだけ
- 出典: https://github.com/arkorlab/upwind 、https://www.stayingupwind.com/docs/concepts/how-it-works 、https://www.arkor.dev/ja/about
- 読む: https://github.com/arkorlab/upwind/blob/main/packages/adapter/README.md の「What the adapter reads」「Capabilities declared to Next.js」「What the adapter reaches into」「Not supported」(Adapter API で足りずにパッチを当てている範囲)、https://github.com/arkorlab/upwind/blob/main/packages/adapter/src/patches/index.ts

### Vinext: フレームワークごと置き換える

- Cloudflare が作った Vite プラグイン。Next.js の公開 API(ルーティング、SSR、RSC、Server Actions、middleware、`next/*`、CLI)を Vite の上に作り直した。Next.js のフォークでもラッパーでもない
- `next build` も Turbopack も使わない。RSC は `@vitejs/plugin-rsc`
- 作った理由(Cloudflare のブログ): OpenNext は壊れやすい。Adapter API は当時まだ初期で Turbopack に依存し、dev は Node.js でしか動かない
- 2026-02-13 に最初のコミット、02-24 に公開。エンジニア1人が AI に指示して1週間、約 $1,100
- 2026-09-28 に 1.0
- 対象は Next.js 16.x だけ。Workers には `@vinext/cloudflare`、ほかのホストには Nitro を通して出す
- VoidZero とのつながり
  - Vite 8(Rolldown)でビルドが速くなる(3日目)
  - リポジトリが `vp check`・`vp test`・`vp run` を使っている(18・19日目)
  - Vite の ecosystem-ci に `vinext.ts` がある
- 出典: https://blog.cloudflare.com/vinext/ 、https://blog.cloudflare.com/vinext-nextjs-on-vite/ 、https://github.com/cloudflare/vinext
- 読む: https://github.com/cloudflare/vinext/blob/main/docs/reference/differences.mdx (Next.js との違い)、https://github.com/cloudflare/vinext/blob/main/docs/getting-started/migrating-from-opennext.mdx 、https://github.com/cloudflare/vinext/tree/main/docs/deploying 、https://github.com/cloudflare/vinext/blob/main/docs/caching.mdx
- 要確認: コントリビューターに VoidZero の人がいるか(断定しない)

## できることの違い

- 介入する場所が違うので、できることも違う
  - `next build` を使う OpenNext と Upwind は、Next.js の機能が基本そのまま動く
  - 作り直す Vinext は、作り直した分しか動かない。その代わりビルドが速く、Vite のプラグインが使える

### やり方の表

|                  | OpenNext                  | Upwind                                 | Vinext                         |
| ---------------- | ------------------------- | -------------------------------------- | ------------------------------ |
| 介入する場所     | ビルドの後                | ビルドの中                             | フレームワークごと             |
| ビルド           | `next build`              | `next build`                           | Vite                           |
| dev              | 要確認                    | `next dev` + 前段の層                  | Vite                           |
| 対応する Next.js | 要確認                    | 16.2 以降の 16.x                       | 16.x                           |
| デプロイ先       | Cloudflare(AWS 版もある) | 自分の Cloudflare、Node.js、対応ホスト | Cloudflare、Nitro を通してほか |

- 要確認: `@opennextjs/cloudflare` の対応する Next.js(`package.json` では `>=15.5.31 <16 || >=16.5.2`)

### 機能の表

- PPR・Cache Components、`"use cache"`、ISR、`next/og`、Node.js の middleware を並べる
- 各ドキュメントの記述から
  - OpenNext: PPR と `"use cache"` は experimental、Node.js の middleware は未対応
  - Upwind: PPR・Cache Components・`"use cache"`・`next/og`・WebAssembly まで動くと書いている。未対応は edge runtime のルートの再検証、`experimental.optimizeCss` など
  - Vinext: `"use cache"` は限定的、Cache Components は後回し
- 互換性の数字は並べない。測っているものが違う
  - Vinext: Next.js 16 の API の 94%(2月)、要望の多い機能のテストで 99% 超(1.0、Cache Components を除く)
  - Arkor: Next.js のデプロイテストのアサーションの 99.90%(自分たちで測った数字で、スキップの 5,868 件は分母に入れていない)

## さわってみる

- 同じ Next.js アプリを3つでビルドして、Cloudflare にデプロイする
- 要確認: 題材。候補は mySlides の vinext 移行前(PR #231 の base `c07d293`)。OpenNext 構成で、`opengraph-image.tsx` がある
- 測るもの
  - ビルド時間
  - 出力と Worker のサイズ
  - `next/og` が Workers で動くか(6月に vinext 0.1.8 で 500 になったところ)
  - dev サーバーの起動
- 要確認: Next.js のバージョンをそろえる必要がある。いちばんきついのは `@opennextjs/cloudflare` の 16.5.2 以降(Upwind は 16.2 以降、今の mySlides は 16.3.7)
- 要確認: 計測の回数とマシン。6月の数字(OpenNext 13.68s、vinext 6.71s)とは条件がそろわない

## まとめ

- 介入する場所で、速さと互換性のどちらを取るかが決まる
- 22日目は、VoidZero 自身が Cloudflare で Vite のフルスタックを動かす答え、Void
