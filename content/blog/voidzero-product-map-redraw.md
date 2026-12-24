---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 25日目]プロダクトマップを描き直す"
tags: ["voidzero", "vite", "rolldown", "vitest", "oxc"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」25日目の記事です。

![VoidZero プロダクトマップ](./images/voidzero-product-map.png)

- 最終日。1日目の記事を読み返して、24日間でわかった「1日目に書いていなかったこと」をふりかえる
- 最後に、わかったことを足したマップを見せる

## 1日目に書いていなかったこと

### Vite・Rolldown(2〜4日目)

- 1日目: 開発は esbuild、本番は Rollup で挙動がズレる、とだけ書いた
- 使い分けていたのは、速さとプラグイン API のどちらも手放せなかったから(2日目)
- Rolldown の変換・解決・ミニファイの多くは Oxc の部品(3日目)
- 公式のベンチマークの1位は Bun だった(4日目)

### Vitest(5・6日目)

- 1日目: 内部で Vite を使っている、とだけ書いた
- 変換はメインプロセスの Vite に任せ、ワーカーは受け取ったコードを実行するだけ(5日目)
- Browser Mode は本物のブラウザの中で、テストファイルごとに iframe を作って動かす(6日目)

### Oxc(7〜14日目)

- 1日目: ツールの一覧と、ひとことの説明だけ
- そもそも Rust だとなぜ速いのか(8日目)
- 小さいプロジェクトの lint と format は約3倍で、公式の数字ほどは出ない。type-aware linting は約63倍(9日目)
- 1日目に「SWC よりも3倍高速」と書いた parser は、SWC Next には少し負けていた。共有しているのは AST ではなく parser という部品(10日目)
- transformer に Rust 版の React Compiler が入ってきた(11日目)
- minifier は `const` を `let` に変えてまで1文字を削る(12日目)
- 同じ import でも、dev と本番で違うファイルが読まれることがある(13日目)
- oxc-node は `vpx` の中で動いている(14日目)

### 1日目に名前すら出ていなかったもの

- napi-rs(15日目): Rust を Node.js から呼ぶ。oxlint や rolldown など9つのパッケージがこれで作られていた
- tsrs(16・17日目): TypeScript 7 を Rust に移植したもの。TypeScript 7.1 RC より2倍以上速い
- Hono(24日目): Void のサーバー側のルーティング。VoidZero のものではない
- OpenNext・Vinext・Upwind(21日目): Next.js をいろんなところで動かすもの。VoidZero のものではない

### Vite+(18〜20日目)

- 1日目: 1つのコマンドと1つの設定にまとまる、と書いた。tsdown と Vite Task は名前だけ
- 最初は有料の製品になる予定だった(18日目)
- Vite Task は、読んだファイルを自動で見つけてキャッシュする。当たったときの速さは Turborepo が上(19日目)
- tsdown は sxzz さんの個人のプロジェクトから始まった。typescript が入っていなければ、lint 用の tsrs が型定義も作る(20日目)

### Void(22〜24日目)

- 1日目: リソースを推論してくれる、と書いた
- 推論は import と env の名前を見ているだけ。拾えないものは `inference.bindings` で書ける(22日目)
- このサイトを移したら、TanStack Query と Form まで剥がせた(23日目)
- `defineHandler` は Void が先で、Hono 5 があとから形を合わせた(24日目)

## 最終的にはこういう感じでした

- 描き直したマップをここに置く
- 足すもの: napi-rs、tsrs(Oxc の中)、Hono(Void の中)
- 足す線: Oxlint → tsrs(9日目)、tsdown → tsrs(typescript が入っていないとき。20日目)、Vite+ の `vpx` → oxc-node(14日目)
- 要決定: Vinext と Cloudflare を枠の外に置くか
- 要確認: 1日目のマップの元データ。リポジトリには PNG しかない
- 新しい画像は別の名前にして、「2026年12月時点」にする

## 感想

- ここは本人が書く
