---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 2日目]そもそも Vite ってなんだ？"
tags: ["voidzero", "vite"]
published: true
publishedAt: "2026-12-02T11:30:30+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」2日目の記事です。
今回は、VoidZero のすべてのはじまりともいえる Vite について、その歴史と解決してきた課題を見ていきます。

## Vite

Vite は、複雑になった Web アプリ開発の待ち時間を減らすために生まれたビルドツール兼開発サーバーです。
名前はフランス語で「速い」を意味します。
2020年に登場し、1.0 が RC の段階で内部を全面的に作り直したため、2021年2月16日にリリースされた Vite 2.0 が最初の安定版になりました。

> Since we decided to completely refactor the internals before 1.0 got out of RC, this is in fact the first stable release of Vite.

https://vite.dev/blog/announcing-vite2

1.0 を飛ばして 2.0 が最初の安定版だったのは、調べるまで知りませんでした。

VoidZero ができた理由の一つでもあり、すべてのはじまりのようなプロダクトです。

![プロダクトマップ上の Vite の位置](./images/voidzero-what-is-vite-map.png)

## Viteが解決した課題

従来のバンドラーベースの開発サーバーは、アプリ全体をバンドルしてから配信するため、規模が大きくなるほど起動や更新が遅くなっていました。
Vite は開発中、ブラウザのネイティブ ESMを活かして必要なファイルだけを配信することで、これを解決しています。

### バンドルベースとネイティブESM

バンドルベースの開発サーバーは、エントリーポイントから依存関係をたどってアプリケーション全体を処理し、1 つ以上のバンドルにまとめてから配信します。
そのため、アプリケーションの規模が大きくなるほど、起動や更新に時間がかかるようになります。

![バンドルベースの開発サーバーの図](./images/voidzero-what-is-vite-bundle-dev-server.png)
_出典: [Vite を使う理由 | Vite](https://ja.vite.dev/guide/why)（MIT License / Copyright (c) 2019-present, VoidZero Inc. and Vite contributors）_

この問題を解決するために、Vite はネイティブ ESM を活用しました。
公式ドキュメントによると、Vite が作られた頃は、ちょうどブラウザが ESM を広くサポートし始めたばかりの時期でした。

ネイティブ ESM では、アプリケーション全体をまとめるのではなく、ブラウザのリクエストに応じてモジュールを配信します。
Vite はリクエストされたファイルをその場で変換するため、アプリケーションの規模にかかわらず、開発サーバーをほぼ一瞬で起動できます。
ファイルを編集したときも、HMR で変更されたモジュールだけを更新できるので、開発体験も改善されました。

![ネイティブ ESM ベースの開発サーバーの図](./images/voidzero-what-is-vite-esm-dev-server.png)
_出典: [Vite を使う理由 | Vite](https://ja.vite.dev/guide/why)（MIT License / Copyright (c) 2019-present, VoidZero Inc. and Vite contributors）_

参考:

- [Why Vite | Vite](https://vite.dev/guide/why)
- [Concepts | webpack](https://webpack.js.org/concepts/)
- [JavaScript モジュール | MDN](https://developer.mozilla.org/ja/docs/Web/JavaScript/Guide/Modules)
- [Vite 1.0.0-rc.13 の README | GitHub](https://github.com/vitejs/vite/blob/v1.0.0-rc.13/README.md)

### esbuildとRollup

ネイティブ ESM で配信するとはいえ、依存関係までそのまま読み込むと、リクエスト数が増えてしまいます。
また、ブラウザは CommonJS で書かれたパッケージをそのまま ESM として読み込めません。
そこで Vite 2.0 から、依存関係の事前バンドルに esbuild が使われるようになりました。

> Since Vite is a native ESM dev server, it pre-bundles dependencies to reduce the number browser requests and handle CommonJS to ESM conversion. Previously Vite did this using Rollup, and in 2.0 it now uses `esbuild` which results in 10-100x faster dependency pre-bundling. As a reference, cold-booting a test app with heavy dependencies like React Material UI previously took 28 seconds on an M1-powered MacBook Pro and now takes ~1.5 seconds. Expect similar improvements if you are switching from a traditional bundler based setup.

https://vite.dev/blog/announcing-vite2

esbuild は Go で書かれたバンドラーで、JavaScript 製のバンドラーより 10〜100 倍高速に事前バンドルできるとされています。
依存関係は頻繁に変わらないので、最初に一度バンドルすれば、以降は再利用できます。
ソースコードはネイティブ ESM で配信し、変更の少ない依存関係は esbuild で素早く処理することで、起動の速さを保てるようになりました。

一方、本番環境でもネイティブ ESM のまま配信するのは効率が悪くなります。
そのため、Vite の本番ビルドでは Rollup というバンドラーが使われていました。

Rollup は、2015 年に公開された ES Modules を前提にしたバンドラーです。

Vite 2.0 の時点で、esbuild はかなり高速でしたが、アプリケーションのバンドルに必要なコード分割や CSS の扱いが発展途上でした。
一方、Rollup はこれらの点で成熟していて柔軟だったため、本番ビルドには Rollup が使われ続けました。
Vite 5.0 のドキュメントでは、Vite のプラグイン API は esbuild をバンドラーとして使う構成と互換性がなく、Rollup の柔軟なプラグイン API と基盤が Vite の成功に大きく貢献したとも説明されています。
esbuild がこれだけ速いのに、なぜ本番では使わないのかと疑問でしたが、速さだけでなくプラグイン API との相性が理由だったわけです。

参考:

- [Announcing Vite 2.0 | Vite](https://vite.dev/blog/announcing-vite2)
- [Dependency Pre-Bundling（Vite 2.0） | GitHub](https://github.com/vitejs/vite/blob/v2.0.0/docs/guide/dep-pre-bundling.md)
- [Why Vite（Vite 2.0） | GitHub](https://github.com/vitejs/vite/blob/v2.0.0/docs/guide/why.md)
- [Why Vite（Vite 5.0） | GitHub](https://github.com/vitejs/vite/blob/v5.0.0/docs/guide/why.md)
- [FAQ | esbuild](https://esbuild.github.io/faq/)
- [Introduction | Rollup](https://rollupjs.org/introduction/)

### Rolldownへの転換

しかし、esbuild と Rollup の 2 つを使い分ける構成には課題がありました。
そこで、これらの後継として VoidZero が開発しているのが Rolldown です。
Rolldown は Rollup と高い互換性を持ちながら、esbuild に匹敵する速度を目指しています。
Vite 8 からは、Rolldown が正式に Vite のバンドラーとして採用されました。

参考:

- [Announcing Vite 8 | Vite](https://vite.dev/blog/announcing-vite8)

## まとめ

Vite は、ネイティブ ESM を活用することで起動と更新の時間を大きく減らし、開発体験を向上させたツールです。
一番の収穫は、開発は esbuild、本番は Rollup という使い分けが、速さとプラグイン API のどちらも手放せなかった結果だと分かったことでした。
その使い分けで生まれた課題を解決するために Rolldown への移行が進んだ、という流れで見ると、VoidZero のプロダクトがつながって見えてきます。
