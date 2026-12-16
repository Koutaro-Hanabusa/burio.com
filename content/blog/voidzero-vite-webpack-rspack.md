---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 4日目]Vite・webpack・Rspack を比較してみる"
tags: ["voidzero", "vite", "webpack", "rspack", "rsbuild"]
published: true
publishedAt: "2026-12-04T19:59:11+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」4日目の記事です。
2日目では Vite、3日目では Rolldown について、その歴史と実際の動きを理解しました。
今回は、Vite より前から使われてきた webpack と、webpack と互換性のある Rspack を Vite と比べて、Vite は本当に速いのかを確かめてみます。

![プロダクトマップ上の Vite の位置](./images/voidzero-what-is-vite-map.png)

## 3つの立ち位置

### webpack

- バンドル型の標準。
- 変換は Babel、minify は Terser(どちらも JS 製)が定番だった

### Rspack

- webpack 互換の API を Rust で作り直したバンドラー
- 変換と minify は SWC

### Vite

- Rollup 互換の API を持つ Rolldown を中心にしたビルドツール
- 変換と minify は Oxc

## 公式のベンチマークを動かす

- rolldown/benchmarks
  - https://github.com/rolldown/benchmarks

### 公式の結果

- README に載っている CI の結果(apps/10000、約 19,000 モジュール、Ubuntu、2026-11-08 更新)

| ツール   | Version |    時間(平均) | 倍率   |
| -------- | ------- | ------------: | ------ |
| bun      | 1.4.4   |     996.77 ms | 1.0x   |
| rolldown | 1.2.14  |   1,978.39 ms | 2.0x   |
| vite     | 8.3.4   |   2,551.27 ms | 2.6x   |
| esbuild  | 0.28.2  |   2,579.24 ms | 2.6x   |
| rspack   | 2.2.8   |   4,267.92 ms | 4.3x   |
| rsbuild  | 2.2.12  |   4,672.19 ms | 4.7x   |
| rollup   | 4.64.5  | 572,839.32 ms | 574.7x |

1位は Rust 製になった Bunでした！

### 手元でミニマルに動かした結果

apps/10000 は Rollup が遅すぎるので、小さい apps/1000(約 2,400 モジュール)で確認しています。

- 環境: Apple M4、Node.js v26.13.1、hyperfine 2.0.0、ウォームアップ 1 回

| ツール   | Version |          時間(平均 ± σ) | 倍率   | Sourcemaps |
| -------- | ------- | ----------------------: | ------ | ---------- |
| bun      | 1.4.4   |         90.52 ± 1.51 ms | 1.0x   | 2.38 MB    |
| rolldown | 1.2.14  |        178.91 ± 7.94 ms | 2.0x   | 2.64 MB    |
| vite     | 8.3.4   |        227.91 ± 3.88 ms | 2.5x   | not found  |
| esbuild  | 0.28.2  |       236.06 ± 10.58 ms | 2.6x   | 2.72 MB    |
| rspack   | 2.2.8   |        273.99 ± 9.09 ms | 3.0x   | 2.40 MB    |
| rsbuild  | 2.2.12  |        317.58 ± 8.38 ms | 3.5x   | 2.38 MB    |
| rollup   | 4.64.5  | 35,174.38 ± 5,183.18 ms | 388.6x | 2.47 MB    |

順位は公式と同じでした。ローカルなのでCI より速くはなっていますが、大差は無いです

## 自分のアプリで比べる

### 注意点

Rspack はバンドラー、Vite はビルドツールです
Vite と同じ扱いになるのは Rsbuild なので、計測は Rsbuild で行います。

| 系統       | バンドラー | ビルドツール  |
| ---------- | ---------- | ------------- |
| webpack 系 | webpack    | (自分で組む ) |
| Rspack 系  | Rspack     | Rsbuild       |
| Vite 系    | Rolldown   | Vite          |

### 設定を並べてみる

計測の前に、自分のアプリを 3 つのツールでビルドできるようにしました。
React と TanStack Router、Tailwind CSS で作った SPA で、もともとは Vite でビルドしています。

このアプリを同じようにビルドするために、それぞれのツールで必要になったものは次のとおりです。

| やること                     | Vite                    | Rsbuild                    | webpack                                   |
| ---------------------------- | ----------------------- | -------------------------- | ----------------------------------------- |
| TypeScript と JSX の変換     | `@vitejs/plugin-react`  | `@rsbuild/plugin-react`    | `swc-loader`                              |
| TanStack Router のルート生成 | Vite 用プラグイン       | Rspack 用プラグイン        | webpack 用プラグイン                      |
| Tailwind CSS                 | `@tailwindcss/vite`     | `@tailwindcss/postcss`     | `postcss-loader` + `@tailwindcss/postcss` |
| CSS の読み込みと書き出し     | 標準                    | 標準                       | `css-loader` + `mini-css-extract-plugin`  |
| CSS の minify                | 標準                    | 標準                       | `css-minimizer-webpack-plugin`            |
| HTML の生成                  | `index.html` をそのまま | 標準                       | `html-webpack-plugin`                     |
| 環境変数(`import.meta.env`)  | 標準                    | `source.define` で埋め込む | `DefinePlugin` で埋め込む                 |

#### Vite

もとの設定です。
プラグインを 3 つ並べて、エイリアスを書いているだけです。

**vite.config.ts**

```ts
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite-plus";

export default defineConfig({
  plugins: [tailwindcss(), tanstackRouter({}), react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "../../shared"),
    },
  },
  server: {
    port: 3011,
    strictPort: true,
  },
});
```

#### Rsbuild

Rsbuild も、React の変換や CSS の扱い、HTML の生成は最初から入っています。
Vite と違うのは、Tailwind CSS を PostCSS のプラグインとして足すところと、TanStack Router のプラグインを中の Rspack の設定に渡すところです。

**rsbuild.config.ts**

```ts
import { defineConfig } from "@rsbuild/core";
import { pluginReact } from "@rsbuild/plugin-react";
import tailwindcss from "@tailwindcss/postcss";
import { tanstackRouter } from "@tanstack/router-plugin/rspack";
import path from "node:path";

// packages/env が import.meta.env を丸ごと読むので、VITE_ の変数をオブジェクトとして埋め込む
process.loadEnvFile(".env");
const viteEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key.startsWith("VITE_")),
);

export default defineConfig({
  plugins: [pluginReact()],
  source: {
    entry: { index: "./src/main.tsx" },
    define: { "import.meta.env": JSON.stringify(viteEnv) },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
      "@shared": path.resolve(__dirname, "../../shared"),
    },
  },
  html: { title: "tacos", mountId: "app" },
  output: { distPath: { root: "dist-rsbuild" } },
  server: { port: 3011, strictPort: true },
  tools: {
    postcss: (_, { addPlugins }) => addPlugins(tailwindcss()),
    rspack: { plugins: [tanstackRouter({})] },
  },
});
```

環境変数の部分は、tacos が Vite 前提で `VITE_` で始まる変数を `import.meta.env` から丸ごと読んでいるために足したものです。
最初から Rsbuild で作るなら、Rsbuild の流儀に合わせればこの部分はいりません。

#### webpack

webpack では、Vite や Rsbuild が標準でやってくれることを、ローダーとプラグインで 1 つずつ組み立てる必要があります。

- TypeScript と JSX の変換を `swc-loader` に任せる
- CSS を `postcss-loader` → `css-loader` → `mini-css-extract-plugin` の順に通す
- CSS の minify は標準では入っていないので、`css-minimizer-webpack-plugin` を足す
- HTML を `html-webpack-plugin` で生成する
- `import.meta.env` を `DefinePlugin` で埋め込む
- 開発用と本番用で、ソースマップや CSS の扱いを切り替える

<details><summary>webpack.config.mjs(76 行)</summary>


**webpack.config.mjs**

```js
import tailwindcss from "@tailwindcss/postcss";
import { tanstackRouter } from "@tanstack/router-plugin/webpack";
import CssMinimizerPlugin from "css-minimizer-webpack-plugin";
import HtmlWebpackPlugin from "html-webpack-plugin";
import MiniCssExtractPlugin from "mini-css-extract-plugin";
import path from "node:path";
import webpack from "webpack";

const dirname = import.meta.dirname;

// packages/env が import.meta.env を丸ごと読むので、VITE_ の変数をオブジェクトとして埋め込む
process.loadEnvFile(".env");
const viteEnv = Object.fromEntries(
  Object.entries(process.env).filter(([key]) => key.startsWith("VITE_")),
);

export default (_env, argv) => {
  const isDev = argv.mode !== "production";

  return {
    entry: "./src/main.tsx",
    output: {
      path: path.resolve(dirname, "dist-webpack"),
      filename: "assets/[name].[contenthash:8].js",
      publicPath: "/",
      clean: true,
    },
    devtool: isDev ? "eval-cheap-module-source-map" : false,
    resolve: {
      extensions: [".tsx", ".ts", ".jsx", ".js"],
      alias: {
        "@": path.resolve(dirname, "./src"),
        "@shared": path.resolve(dirname, "../../shared"),
      },
    },
    module: {
      rules: [
        // "type": "module" のパッケージで拡張子なしの import を許す
        { test: /\.m?js$/, resolve: { fullySpecified: false } },
        {
          test: /\.[jt]sx?$/,
          exclude: /node_modules/,
          use: {
            loader: "swc-loader",
            options: {
              jsc: {
                parser: { syntax: "typescript", tsx: true },
                transform: { react: { runtime: "automatic", development: isDev } },
              },
            },
          },
        },
        {
          test: /\.css$/,
          use: [
            isDev ? "style-loader" : MiniCssExtractPlugin.loader,
            { loader: "css-loader", options: { importLoaders: 1 } },
            { loader: "postcss-loader", options: { postcssOptions: { plugins: [tailwindcss()] } } },
          ],
        },
      ],
    },
    plugins: [
      tanstackRouter({}),
      new webpack.DefinePlugin({ "import.meta.env": JSON.stringify(viteEnv) }),
      new HtmlWebpackPlugin({
        templateContent:
          '<!doctype html><html lang="en"><head><meta charset="UTF-8" /><meta name="viewport" content="width=device-width, initial-scale=1.0" /><title>tacos</title></head><body><div id="app"></div></body></html>',
      }),
      new MiniCssExtractPlugin({ filename: "assets/[name].[contenthash:8].css" }),
    ],
    optimization: { minimizer: ["...", new CssMinimizerPlugin()] },
    devServer: { port: 3011, historyApiFallback: true },
    performance: { hints: false },
  };
};
```


</details>

#### 並べてみると

| ツール  | 設定の行数 |   追加したパッケージ |
| ------- | ---------: | -------------------: |
| Vite    |      19 行 | (もとから入っている) |
| Rsbuild |      32 行 |                    3 |
| webpack |      76 行 |                   12 |

Vite と Rsbuild は足りない分だけ書くような作りで、行数もそれほど変わりません。
webpack は、同じことをするのに必要なものを自分で選んで組み合わせる必要があり、行数も追加するパッケージも大きく増えました。
やはり、Laphさんもいっていた通り、バンドラーを直接使用するのは合理的ではないのかもしれませんね。

https://x.com/R0u9h/status/2121502391446970655

### 計測結果

- tacos(TanStack Router + Tailwind + React の SPA)を 3 つのツールで本番ビルド

| ツール  |                  平均 | Vite との比較 |
| ------- | --------------------: | ------------- |
| vite    |       582 ms(± 14 ms) | -             |
| rsbuild |       720 ms(± 44 ms) | 1.24 倍遅い   |
| webpack | 10,806 ms(± 2,673 ms) | 18.6 倍遅い   |

webpack、遅いですね。
設定の手間も含めて、Vite 以前の開発は大変だったんだなと再確認しました。

## まとめ

公式のベンチマークでは、1 位は Bun でした。Rolldown(Vite) よりも速いのは知らなかったです。
自分のアプリで比べると、webpack は設定の行数も追加するパッケージも多いうえに、ビルドは Vite の 18.6 倍遅かったです。
Rsbuild もかなり速く、Vite よりも 1.24 倍遅い程度でかなり優秀でした。
ただ、Vite にはテストやリント、フォーマットまで 1 つにまとめた Vite+ もあるので、モダンな環境においては、Vite よりも Rsbuild を採用する理由は特にないかもしれないなというのが私の考えです。
