---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 9日目]Oxlint・Oxfmt を実際に計測してみる"
tags: ["voidzero", "oxc", "oxlint", "oxfmt"]
published: true
publishedAt: "2026-12-09T17:30:36+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」9日目の記事です。
ここではOxcの代表ともいえる、OxlintやOxfmtについて扱います。

公式は「ESLint より 50〜100倍速い」「Prettier より約30倍速い」とうたっていますが、手元の小さなリポジトリでも本当にそこまで速いのでしょうか。公式のベンチマークを読み、自分のリポジトリで計測し、最後にソースコードをのぞいて速さの理由を探ります。

![プロダクトマップ上の Oxlint・Oxfmt の位置](./images/voidzero-oxlint-oxfmt-benchmark-map.png)

## Oxlint・Oxfmt ってなんだ？

Oxlint と Oxfmt は、どちらも Oxc の上に作られたツールです。Oxlint は ESLint の、Oxfmt は Prettier の代わりになります。

### Oxlint

Oxlint は JavaScript / TypeScript 向けのリンターです。公式では「ESLint より 50〜100倍速い」とうたっています。

ESLint からの乗り換えをかなり意識して作られていて、ESLint のコアルールに加えて、TypeScript、React、Jest、Vitest、Import、Unicorn、jsx-a11y などのよく使うプラグインのルールも Rust で実装されています。ルールの数は 650 を超えます。ESLint の設定ファイルを Oxlint 用に変換するツールもあり、JS で書かれた ESLint プラグインを読み込む仕組み（JS plugins）もあります。

もう1つの特徴が type-aware linting です。Promise の await 忘れ（floating promises）のように、型情報がないと判断できないルールも動かせます。
型情報を作る部分には tsgolint(Go)が使われてきましたが、最近さらに速い tsrs(Rust)に変更されています。

参考:

- [Oxlint | Oxc](https://oxc.rs/docs/guide/usage/linter.html)
- [Type-Aware Linting | Oxc](https://oxc.rs/docs/guide/usage/linter/type-aware.html)
- [JS Plugins | Oxc](https://oxc.rs/docs/guide/usage/linter/js-plugins.html)
- [oxc-project/oxlint-migrate | GitHub](https://github.com/oxc-project/oxlint-migrate)

### Oxfmt

Oxfmt は Prettier 互換のフォーマッターです。公式では「Prettier より約30倍速い」とうたっています。

Prettier の出力を基準にしているので、最近の Prettier から乗り換えても差分はほとんど出ません。想定外の差分はバグとして扱われます。ただし、Prettier 側の挙動がバグだったり、似たケースで一貫していなかったりする部分は、あえて Prettier と違う出力にしていたりします。

Prettier ではプラグインが必要だった機能が、最初から入っているのも特徴です。

- import の並び替え
- Tailwind CSS のクラスの並び替え
- package.json のフィールドの並び替え

参考:

- [Oxfmt | Oxc](https://oxc.rs/docs/guide/usage/formatter.html)

## 公式のベンチマークをみてみる

GitHubに公開しているベンチマークを見てみます。Oxlint と Oxfmt それぞれにベンチマーク用のリポジトリがあり、どちらも [hyperfine](https://github.com/sharkdp/hyperfine) で計測しています。

### Oxfmt

[oxc-project/bench-formatter](https://github.com/oxc-project/bench-formatter) では、Prettier・Prettier + oxc-parser・Biome・Oxfmt の4つを比べています。
このリポジトリは、毎週 GitHub Actions(ubuntu-latest)でベンチマークを回し、README の結果を自動で更新しています。ここでは 2026/12/01 時点の結果(Oxfmt 0.81.0、Prettier 3.10.1、Biome 2.6.9)を載せます。

| 対象                                  | Prettier | Prettier + oxc-parser | Biome  | Oxfmt  |
| ------------------------------------- | -------- | --------------------- | ------ | ------ |
| parser.ts(約 540KB の 1 ファイル)     | 1.09 s   | 704 ms                | 108 ms | 71 ms  |
| Outline(JS/TS のみ)                   | 20.95 s  | 16.32 s               | 986 ms | 356 ms |
| Storybook(埋め込み言語あり)           | -        | 61.74 s               | -      | 4.73 s |
| Continue(import・Tailwind ソートあり) | -        | 34.99 s               | -      | 3.36 s |

Prettier と比べると、1 ファイルだと約15倍、Outline だと約59倍速くなっています。公式ドキュメントの「約30倍」は、このあいだくらいの数字ということになります。
ファイル数が多いほど差が開くのは、8日目で見たマルチスレッドの効果が大きそうです。1 ファイルだと並列化の余地がありません。

もう1つおもしろいのが、Prettier + oxc-parser の列です。Prettier のパーサーを Oxc のものに差し替えると、parser.ts では 1.09 s → 704 ms と速くなっています。しかし、フォーマット自体を Rust でやっているわけではないので、Oxfmt よりは遅いです。
parse 処理を Rust でやるだけでもかなりの恩恵ですが、フォーマットまで Rust でやることにもかなりの意味があるようです。

### Oxlint(参考記録)

[oxc-project/bench-linter](https://github.com/oxc-project/bench-linter) も同じように Oxlint・ESLint・Biome を比べています。
README の結果は手動で書かれたもので、見出しが「ESLint v9」のままなど、少し前の計測のようです。なので、ここは参考記録として見ます。

| 対象                 | 環境   | ESLint  | Oxlint | 倍率    |
| -------------------- | ------ | ------- | ------ | ------- |
| VS Code(通常ルール)  | M2 Max | 31.03 s | 500 ms | 約62倍  |
| VS Code(通常ルール)  | M4 Max | 20.96 s | 177 ms | 約118倍 |
| VS Code(通常ルール)  | M3 Air | 28.68 s | 477 ms | 約60倍  |
| Vue Core(type-aware) | M2 Max | 20.80 s | 2.53 s | 約8倍   |
| Sentry(type-aware)   | M2 Max | 55.07 s | 4.45 s | 約12倍  |

通常ルールでは、公式の「50〜100倍」どおりの数字です。M2 Max ではシングルスレッドでも計測していて、1.82 s とマルチスレッドの約3.7倍かかっています。シングルスレッドでも ESLint よりは十分速いので、並列化だけが速さの理由ではないことが分かります。

一方で type-aware になると、差は8〜12倍まで縮みます。型情報を作る部分(tsgolint)のコストが大きいためだと考えられます。
ただ、最近は tsgolint の代わりに TypeScript の Rust 移植である tsrs も使えるようになっていて、Oxc のブログでは tsgolint より最大5倍速いとされています。今はこの差ももっと開いている気もします。

参考:

- [oxc-project/bench-formatter | GitHub](https://github.com/oxc-project/bench-formatter)
- [oxc-project/bench-linter | GitHub](https://github.com/oxc-project/bench-linter)
- [Faster type-aware linting with tsrs | Oxc](https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs.html)
- [sharkdp/hyperfine | GitHub](https://github.com/sharkdp/hyperfine)

## さわってみる

tacos.burio16.comのソースコードをコピーして、ESLint + Prettier と、Vite+ の `vp lint` / `vp fmt` を比べてみました。

### 計測環境

- Apple M4(10 コア)、メモリ 16GB、macOS 27.0.1、Node.js 26.14.0
- 対象:tacos(pnpm workspace の monorepo、JS/TS 75 ファイル・約5,200行)
- Vite+ 1.8.0(Oxlint 1.94.0、Oxfmt 0.79.0)
- type-aware のバックエンド:tsrs 7.1.0-beta.tsrs4 / oxlint-tsgolint 7.0.2009
- ESLint 10.16.0 + typescript-eslint 8.74.0、Prettier 3.10.1
- hyperfine で warmup 2回、本計測 10回

条件はできるだけそろえましたが、完全に同じではありません。

- ルール:Oxlint はデフォルト(correctness)+ tacos の設定、ESLint は `@eslint/js` と typescript-eslint の recommended(type-aware のときは recommendedTypeChecked)
- Oxlint の `typeCheck`(TypeScript の型エラーも出す機能)は ESLint にないので切っています
- Prettier は `printWidth` を Oxfmt のデフォルトの 100 にそろえました。そろえると、差分が出るファイルは両方とも同じになりました
- type-aware の tsrs / tsgolint の切り替えは、環境変数 `OXLINT_TSGOLINT_PATH` で実行ファイルを指定しています

### lint(type-aware なし)

| ツール  | 時間   | メモリ |
| ------- | ------ | ------ |
| vp lint | 145 ms | 130 MB |
| ESLint  | 452 ms | 312 MB |

約3.1倍です。公式ベンチの「50〜100倍」と比べると、だいぶ控えめです。

### lint(type-aware あり)

| ツール            | 時間    | メモリ  |
| ----------------- | ------- | ------- |
| vp lint(tsrs)     | 360 ms  | 564 MB  |
| vp lint(tsgolint) | 729 ms  | 1134 MB |
| ESLint            | 22.70 s | 4674 MB |

こちらは一気に差が開いて、tsrs だと ESLint の約63倍です。
ESLint は型情報を作るのが重く、Node のデフォルトのヒープ上限ではメモリが足りずにクラッシュしたので、`--max-old-space-size` を上げて計測しています。

tsrs と tsgolint では、tsrs が約2倍速く、メモリも約半分でした。ブログの「最大5倍、約70%減」ほどではありませんが、ちゃんと速くなっています。

参考:

- [Faster type-aware linting with tsrs | Oxc](https://oxc.rs/blog/2026-11-17-faster-type-aware-linting-with-tsrs.html)

### format

| ツール   | 時間   | メモリ |
| -------- | ------ | ------ |
| vp fmt   | 137 ms | 128 MB |
| Prettier | 428 ms | 216 MB |

こちらも約3.1倍です。

小さいプロジェクトだと、type-aware なしの lint と format は約3倍の差にとどまりました。

type-aware は、プロジェクト全体の型情報を作るので、小さいプロジェクトでも重い処理です。ここは Rust / Go で書かれた型チェッカーの差がそのまま出て、60倍以上の差になりました。
個人開発の規模でも、type-aware linting を使うなら Oxlint に乗り換えて、さらにtsrsを導入する価値はかなり大きそうです。

## 中身をのぞく:処理の流れ

最後に、Oxlint と Oxfmt が中でどう動いているのかを、計測で使った Oxlint 1.94.0 / Oxfmt 0.79.0 のコードを読みながら見ていきます(どちらも同じコミットです)。

### Oxlint の流れ

![Oxlint が lint する流れ](./images/voidzero-oxlint-oxfmt-benchmark-oxlint-flow.png)
※ キャッシュや JS プラグイン、`--fix` などを省略した概略です。

⑥ のルール実行は、ノードの種類ごとに「このノードを見たいルール」をあらかじめ振り分けておき、AST を1周するあいだに全ルールを動かす作りになっています。

```rust
for node in semantic.nodes() {
    // このノードの種類を見たいルールだけ実行する
    for &rule_index in &buckets.by_type[node.kind().ty() as usize] {
        let (rule, ctx) = &rules[rule_index];
        rule.run::<TIMINGS>(node, ctx, timing_stat);
    }
    // ノードの種類を問わないルールも実行する
    for &rule_index in &buckets.any_type {
        let (rule, ctx) = &rules[rule_index];
        rule.run::<TIMINGS>(node, ctx, timing_stat);
    }
}
```

https://github.com/oxc-project/oxc/blob/229b69bf10a9c876f84287123fdf9d5e0747c96b/crates/oxc_linter/src/lib.rs#L233-L244

ただし、すべてのルールがノード単位で動くわけではありません。たとえば no-unused-vars は、ノードを見る `run` ではなく、1ファイルに1回だけ呼ばれる `run_once` で、⑤ の semantic が集めた変数(シンボル)を1つずつ見て、使われているかどうかを判定しています。

https://github.com/oxc-project/oxc/blob/229b69bf10a9c876f84287123fdf9d5e0747c96b/crates/oxc_linter/src/rules/eslint/no_unused_vars/mod.rs#L229-L238

この semantic の情報は、Oxc の Playground の Scoping タブで見ることができます。次のリンクでは、no-unused-vars と no-debugger を有効にしています。

[unused と debugger の警告を見る | Oxc Playground](https://playground.oxc.rs/?t=scoping&lintRules=no-unused-vars%2Cno-debugger&code=const+used+%3D+1%3B%0Aconst+unused+%3D+2%3B%0A%0Aconsole.log%28used%29%3B%0Adebugger%3B%0A)

Scoping タブでは、変数ごとに参照の数が「◯ refs」と表示されます。`used` は1回参照されているので 1 refs、`unused` は一度も使われていないので 0 refs です。no-unused-vars は、大まかにはこの参照の情報を見て、使われていない変数に警告を出しています(実際は、自分自身への代入だけの参照を除くなど、もう少し細かく判定しています)。

type-aware のルールだけは、この流れの外にあります。型情報は Oxlint 自身では作らず、② で tsrs や tsgolint を別プロセスとして先に起動し、通常の lint と並行して型チェッカーを動かしてもらいます。コードにも「Start type-aware linting first so it runs alongside the regular pass」とコメントがあります。

### Oxfmt の流れ

![Oxfmt がフォーマットする流れ](./images/voidzero-oxlint-oxfmt-benchmark-oxfmt-flow.png)
※ JS / TS の場合の概略です。CSS や Markdown などは、それぞれ別のフォーマッターで処理されます。
③ では、AST から「ここはグループ」「ここで改行してもよい」といった情報を持つ中間表現を作ります。④ の printer は、それを見ながら `printWidth` に収まるように改行する場所を決めて、文字列として出力します。

この中間表現は、Oxc の Playground で実際に見ることができます。Formatter タブで「IR」にチェックを入れると Oxfmt の中間表現が、「Prettier Doc」にチェックを入れると Prettier の中間表現(Doc)が表示されます。

[短い配列と長い配列の IR を見る | Oxc Playground](https://playground.oxc.rs/?t=formatter&formatterPanels=output%2Cir%2CprettierDoc&code=const+short+%3D+%5B1%2C+2%2C+3%5D%3B%0Aconst+long+%3D+%5B%22oxlint%22%2C+%22oxfmt%22%2C+%22oxc-parser%22%2C+%22oxc-transform%22%2C+%22oxc-minify%22%2C+%22oxc-resolver%22%5D%3B%0A)

`short` は1行に収まるのでそのまま、`long` は `printWidth`(100)を超えるので、同じ `group` が改行するモードに切り替わって要素が1行ずつ並びます。中間表現は同じ形でも、収まるかどうかで出力が変わるわけです。

### oxc parser

こうして見ると、Oxlint も Oxfmt も、最初にやることは「parser でコードを読んで AST を作る」です。速さの土台もここにあって、parse が遅ければ、そのあとのルール実行やフォーマットがいくら速くても全体は速くなりません。
ここで登場するのが oxc-parser で、lint・fmt だけでなく Rolldown の内部などでも使われています。
詳しくはまたあとの記事でみたいと思います。

参考:

- [oxc_linter | GitHub](https://github.com/oxc-project/oxc/tree/229b69bf10a9c876f84287123fdf9d5e0747c96b/crates/oxc_linter)
- [oxc_formatter | GitHub](https://github.com/oxc-project/oxc/tree/229b69bf10a9c876f84287123fdf9d5e0747c96b/crates/oxc_formatter)
- [Technical Details | Prettier](https://prettier.io/docs/technical-details)

## まとめ

Oxlint・Oxfmt が速いことは知っていましたが、実際に計測してみると印象が少し変わりました。

- 小さいプロジェクトでは、type-aware なしの lint と format は約3倍。公式の数字ほどの差は出ませんでした
- type-aware linting では ESLint の約63倍と、一気に差が開きました
- 型チェッカーを tsgolint から tsrs に替えると、さらに約2倍速く、メモリも約半分になりました

Oxlint の bulk suppression 機能はまだ正式には公開されていないのですが、1.94.0 の時点で `--suppress-all` / `--prune-suppressions` というフラグがすでに実装中(`--help` やドキュメントにはまだ出ていません)で、[Oxc の 2026 Q4 の計画](https://github.com/oxc-project/oxc/issues/28275)でも P0 として「安定化してドキュメントを整える」と書かれています。なので、思い切って移行してみてもいいのではないかなと思いました。
あと、playgroundめっちゃ便利すね...
