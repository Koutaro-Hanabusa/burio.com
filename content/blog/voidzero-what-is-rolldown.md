---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 3日目]Rolldown ってなんだ？"
tags: ["voidzero", "vite", "rolldown", "rollup"]
published: true
publishedAt: "2026-12-03T19:00:40+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」3日目の記事です。
2日目では、Vite が開発中は esbuild、本番ビルドでは Rollup を使い分けてきたこと、そしてその後継として Rolldown が生まれたことを紹介しました。
今回は、その Rolldown がなぜ必要だったのか、どんなバンドラーなのかを、実際にさわりながら理解していきます。

![プロダクトマップ上の Rolldown の位置](./images/voidzero-what-is-rolldown-map.png)

### 開発と本番で挙動がズレる

esbuild と Rollup は別々のツールなので、同じコードでも、開発中と本番ビルドでは処理する仕組みが異なります。
Vite 8 の発表記事では、次のように説明されています。

> Two separate transformation pipelines meant two separate plugin systems, and an increasing amount of glue code needed to keep the two pipelines in sync. Edge cases around inconsistent module handling accumulated over time, and every alignment fix in one pipeline risked introducing differences in the other.

変換の仕組みが 2 つあれば、プラグインの仕組みも 2 つになり、両者をそろえるためのコードが増えていきます。
さらに、モジュールの扱いの細かな違いが積み重なり、片方を直すと、もう片方との新たなズレを生むおそれもありました。
開発中は動くのに本番ビルドでは壊れる、といった問題が起こりうる構成だったということです。

### 本番ビルドが遅い

開発中の処理は esbuild によって速くなった一方で、本番ビルドは Rollup のままでした。
そのため、アプリケーションが大きくなるほど、本番ビルドに時間がかかっていました。

Rolldown に置き換わった Vite 8 の発表記事では、Rolldown は Rollup より 10〜30 倍速く、esbuild に匹敵する性能だと紹介されています。
実際の事例として、Linear では本番ビルドの時間が 46 秒から 6 秒に短縮されたそうです。

> In benchmarks, it is 10-30x faster than Rollup matching esbuild's performance level.

https://vite.dev/blog/announcing-vite8

## Rolldown ってなんだ？

Rolldown は、Rust で書かれた JavaScript / TypeScript 向けのバンドラーです。
Vite の基盤となるバンドラーとして設計されていますが、Vite の外で単体のバンドラーとしても使えます。

https://rolldown.rs/guide/introduction

### Rollup 互換のプラグイン API

Rolldown は、Rollup や Vite と同じプラグイン API をサポートしています。
そのため、これまで Rollup や Vite 向けに作られてきたプラグインの資産を、そのまま活かせます。
中身は Rust でも、プラグインは JavaScript / TypeScript で書けるのがポイントです。

### 組み込みの機能

Rollup ではプラグインを追加して実現していた機能の多くが、Rolldown には最初から組み込まれています。

| 機能                     | Rolldown の設定             | Rollup で必要なプラグイン        |
| ------------------------ | --------------------------- | -------------------------------- |
| npm パッケージの解決     | `resolve`(デフォルトで有効) | `@rollup/plugin-node-resolve`    |
| CommonJS の読み込み      | 不要(デフォルトで有効)      | `@rollup/plugin-commonjs`        |
| TypeScript / JSX の変換  | `transform`                 | `@rollup/plugin-typescript` など |
| 値の置き換え             | `transform.define`          | `@rollup/plugin-replace`         |
| グローバル変数の差し込み | `transform.inject`          | `@rollup/plugin-inject`          |
| ミニファイ               | `output.minify`             | `@rollup/plugin-terser` など     |

さらに、ブラウザ向けか Node.js 向けかでデフォルトを切り替える `platform` や、チャンクの分け方を細かく制御できる `output.codeSplitting` など、Rollup にはない機能もあります。

https://rolldown.rs/guide/notable-features

### 中身は Oxc

これらの組み込み機能の多くは、同じく VoidZero が開発している [Oxc](https://oxc.rs/docs/guide/what-is-oxc.html) の部品で実現されています。

| 処理                                                            | 担当                                                                                    |
| --------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| モジュールの解決                                                | Oxc の [Resolver](https://oxc.rs/docs/guide/usage/resolver.html)(`oxc-resolver`)        |
| パース                                                          | Oxc の [Parser](https://oxc.rs/docs/guide/usage/parser.html)(`oxc-parser`)              |
| TypeScript / JSX の変換、値の置き換え、グローバル変数の差し込み | Oxc の [Transformer](https://oxc.rs/docs/guide/usage/transformer.html)(`oxc-transform`) |
| ミニファイ                                                      | Oxc の [Minifier](https://oxc.rs/docs/guide/usage/minifier.html)(`oxc-minify`)          |
| モジュール同士をつなぐ、チャンクに分ける                        | Rolldown 本体                                                                           |

1 つのファイルに閉じた処理は Oxc が、ファイル同士の関係を扱う処理は Rolldown 本体が担当している、と考えるとわかりやすいです。
たとえば Rolldown のソースコードでは、ファイルごとの前処理で、Oxc の Transformer を使って TypeScript や JSX を変換しています。

https://github.com/rolldown/rolldown/blob/40d8d81ba0ccfda208f86a25df253392396bed6b/crates/rolldown/src/utils/pre_process_ecma_ast.rs#L166-L192

## さわってみる

### Rollup と速さを比べる

同じ入力を Rollup と Rolldown でバンドルし、ビルドにかかる時間を比べました。

| 入力                         | 規模                 | Rollup   | Rolldown | 倍率      |
| ---------------------------- | -------------------- | -------- | -------- | --------- |
| lodash-es をまるごと書き出す | 600 以上のモジュール | 403 ms   | 72 ms    | 約 5.6 倍 |
| three.js の src を 10 個複製 | 約 7,500 ファイル    | 4,497 ms | 453 ms   | 約 9.9 倍 |

計測の条件は次のとおりです。

- 環境: Apple M4、Node.js v26.13.1、Rollup v4.68.3、Rolldown v1.3.2
- 各 10 回実行した中央値(1 回目はウォームアップとして除外)
- 時間はコマンドの起動(Node.js の起動や設定ファイルの読み込み)を含む
- どちらもミニファイなし、出力形式は ES Modules
- Rollup は npm パッケージを解決するために `@rollup/plugin-node-resolve` を使用

計測に使ったコードは、次のリポジトリに置いています。

https://github.com/Koutaro-Hanabusa/rolldown-vs-rollup-bench

## まとめ

Rolldown は、esbuild と Rollup の 2 本立てが抱えていた「開発と本番のズレ」と「本番ビルドの遅さ」を解消するために作られた、Rust 製のバンドラーです。
Rollup と同じプラグイン API を持ちながら、モジュールの解決や TypeScript の変換、ミニファイなどを最初から備えていて、その多くは Oxc の部品で実現されているということもわかりました。
実際に計測してみると、入力が大きくなるほど Rollup との差が開き、three.js を 10 個複製した入力では約 10 倍速くなりました。

また、Rolldown には REPL(プレイグラウンド)があります。
本来は不具合を再現して報告するためのものだとは思いますが、数行のコードを書くだけで出力がすぐに見られ、モジュールグラフとチャンクグラフも図で確認できるので、バンドラーのそもそもの仕組みを理解するのにもおすすめです。

https://repl.rolldown.rs/#eNptUk1Lw0AQ/SvDUmgLJQW9BXryb+TgNpm0q+luSDZ+EAKm9aR4UBBBBD2K4MlrsT9m8eNnOJsPtaWwh51582be29mchczNmZABnjg6tXfJ3L94wHwbzmKVaMiBTxAKCBM1g64zpIhqup70pK9kqiJ0IjXp7dsqkUInp0ux37f4cAhm8WDmK7N4M/Obz4ulKe9M+WjKZ1NemfLJlNffL6+mXH2/L838rPdxeft1fw715H49wCqQfGYljIAfc6EbvEdiLGDV9DfEdHKLFOuCyBcyVycZFgNW22itN1FtHE8q4/Vwa2sEO7tEJ1Yzr6W14RZeJXkE3XGWCNWt2YmKokAdS4dKQjH512gLsrGEAEMhca+Cf7fR0qptNOOpkGeRXiP0ck8CCBln2m1ez5mh5k6VGgAtSk8RQhFhCilG6GsMYHxaZceZ1koCHeT+FDQf22ZEUbEW5NWTRb/2F3P/0L7kQapk62wtV3uqxHgswBjpx0lfYOoxF/KCOtlG1OmIyiKuMdWs+AF01vob
