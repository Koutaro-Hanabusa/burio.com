---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 1日目]プロダクトマップ編"
tags: ["voidzero", "vite", "rolldown", "vitest", "oxc"]
published: true
publishedAt: "2026-12-01T00:41:32+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」1日目の記事です。
この記事は、そもそもVoidZeroはどのようなプロダクトを世にOSSとして提供しているかの概観を扱います。

## VoidZero

VoidZero は、Vue.js や Vite の作者である Evan You 氏が 2023年に設立した会社で、「高速で統一された JavaScriptツールチェーン」の開発を掲げています。
2026 年 6 月には Cloudflare による買収が発表され、ますます注目を集めています。

Vite,Vitestなど複数のプロダクトがありますが、それぞれの役割や関係というのを完全に理解しているわけではないので、ここで全体図を理解するのがこの記事の目的です

参考:

- [Announcing VoidZero - Next Generation Toolchain for JavaScript | VoidZero](https://voidzero.dev/posts/announcing-voidzero-inc)
- [VoidZero is Joining Cloudflare | VoidZero](https://voidzero.dev/posts/voidzero-cloudflare)

## Vite

Vite は、複雑になったWebアプリ開発の待ち時間を減らすために生まれたビルドツール兼開発サーバーです。
従来のバンドラーベースの開発サーバーは、アプリ全体をバンドルしてから配信するため、規模が大きくなるほど起動や更新が遅くなっていました。
Vite は開発中、ブラウザのネイティブ ESMを活かして必要なファイルだけを配信することで、これを解決している。
VoidZero ができた理由の一つでもあり、すべてのはじまりのようなプロダクトです。

参考:

- [Vite を使う理由 | Vite](https://ja.vite.dev/guide/why)

## Rolldown

Rolldown は Vite の内部でも使われている、Rust 製のバンドラーです。
以前の Vite は、開発中は esbuild、本番ビルドには Rollup と 2 つのツールを使い分けていたため、開発と本番で挙動がズレるという苦しみがありました。
Rolldown は esbuild 並みに高速で、しかも Rollup と高い互換性を持つプラグイン API を備えているので、この 2 つの役割を 1つにまとめ、その苦しみを減らしてくれるツールです。

参考:

- [Introduction | Rolldown](https://rolldown.rs/guide/introduction)
- [Plugin API | Rolldown](https://rolldown.rs/apis/plugin-api)
- [Vite を使う理由 | Vite](https://ja.vite.dev/guide/why)

## Vitest

Vitest は、Vite という資産を最大限活かすために作られたテストランナーです。
内部で Vite を使っているので、Vite のプロジェクトならアプリと同じ設定がそのまま効きますし、Vite を使っていないプロジェクトでも導入できます。
また、広く普及している Jest とほぼ同じ書き方ができるため、既存のテストからも乗り換えやすくなっています。

ちなみに私は Vitest 5 を試したことをきっかけに VRT を改善した話を、Vue Fes Japan 2026 After Talk で発表しました。

https://slide.burio16.com/vitest5-vrt/

参考:

- [Why Vitest | Vitest](https://vitest.dev/guide/why)

## Oxc

Oxc(The Oxidation Compiler)は、Rust 製の JavaScript・TypeScript ツール群で、Rolldown などを支える共通基盤です。
パフォーマンスを製品要件の一つとしており、かなり気合が入っていることもわかります。

- Oxlint(`oxlint`):リンター
  - ESLint からの移行サポート、type-aware lintingが可能な、強力なリンター
- Oxfmt(`oxfmt`):フォーマッター
  - Prettier と互換性があり、はるかに性能が良く、import や Tailwind クラスのソート機能も備えたフォーマッター
- Parser(`oxc-parser`):コードを AST に変換する
  - SWC よりも3倍高速とされ、Test262 の parser テストも通過しているパーサー
- Transformer(`oxc-transform`):TS・JSX などを JS に変換する
  - 目的のランタイムにあわせてサポートされていない構文をトランスパイルすることもできるトランスパイラー
- Minifier(`oxc-minify`):コードを圧縮する
  - 空白やコメントの削除に加え、使われていないコードの削除や変数名の短縮まで行うミニファイアー
- Resolver(`oxc-resolver`):import 先のファイルを特定する
- TypeScript Runner(`oxc-node`):TS を Node.js でそのまま実行する
  - 中に Transformer を持っていて、Node.js 標準の型除去だけでは扱えない enum や JSX も変換してから実行できるランナー

参考:

- [What is Oxc? | Oxc](https://oxc.rs/docs/guide/what-is-oxc.html)
- [Oxlint | Oxc](https://oxc.rs/docs/guide/usage/linter.html)
- [Formatter | Oxc](https://oxc.rs/docs/guide/usage/formatter.html)
- [Parser | Oxc](https://oxc.rs/docs/guide/usage/parser.html)
- [Transformer | Oxc](https://oxc.rs/docs/guide/usage/transformer.html)
- [Minifier | Oxc](https://oxc.rs/docs/guide/usage/minifier.html)
- [Resolver | Oxc](https://oxc.rs/docs/guide/usage/resolver.html)
- [oxc-node | Oxc](https://oxc.rs/docs/guide/usage/oxc-node.html)
- [Modules: TypeScript | Node.js 24](https://nodejs.org/docs/latest-v24.x/api/typescript.html#typescript-features)

## Vite+

Vite+ は、ここまで紹介したツールに tsdown や Vite Task を加え、`vp` という 1 つのコマンドにまとめた統合ツールチェーンです。
JavaScript のツールは断片化していて、プロジェクトやチームが大きくなるほど、依存関係のズレや設定ファイルのちらばりなどが起きていました。
Vite+ なら、共通のコマンドで全部のツールを使えて、設定も `vite.config.ts` 1 つにまとまります。

私はVite+をアルファ版の時から使っていて、デザインシステムに導入した話を、TSKaigi 2026 事後勉強会と Vue Fes Japan 2026 で発表しました。

https://slide.burio16.com/vite-plus-retro-v2/

参考:

- [Why Vite+? | Vite+](https://viteplus.dev/guide/why)

## Void

Void は、Cloudflare 向けのフルスタックフレームワークで、SDK・CLI・Platform の 3 つで構成されています。
SDK で `void/db` や `void/kv` を import するだけで、必要な Cloudflare のリソースを推論し、デプロイ時に自動で作ってバインディングまで設定してくれます。
`pages/` に置いたコンポーネントがそのままルートになり、サーバー側の loader で取得したデータを props として受け取れるなど、SSR もシンプルに書けます。

参考:

- [voidzero-dev/void | GitHub](https://github.com/voidzero-dev/void)
- [ドキュメント | Void](https://void.cloud/guide)
- [Pages Routing | Void](https://void.cloud/guide/pages-routing/overview)

ここまでのプロダクトをマップにまとめてみるとこんな感じ！
![VoidZero プロダクトマップ](./images/voidzero-product-map.png)

## 感想

Viteなどは、実際に導入していたりするので知っていましたが、Oxc周りは馴染みの無いものが多かったのでここで全体像を理解できてよかったです。
詳細な部分はこの後に続く記事たちで深掘りしていければと思っています。
