---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 13日目]resolver をさわる"
tags: ["voidzero", "oxc"]
published: true
publishedAt: "2026-12-13T22:59:29+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」13日目の記事です。

今日は resolver です。dev server でも本番ビルドでも、import を見つけるたびに「それ、どのファイル？」と探すツールです。

![プロダクトマップ上の Resolver の位置](./images/voidzero-oxc-resolver-map.png)

## resolver ってなんだ？

resolver は、import に書かれた文字列(指定子)から、実際に読み込むファイルのパスを決める処理です。

```js
import { useState } from "react";
// → /…/node_modules/.pnpm/react@19.2.3/node_modules/react/index.js
```

書いてあるのは `"react"` だけですが、実際には拡張子を補ったり、node_modules をさかのぼって探したり、package.json の `exports` を読んだり、エイリアスを置き換えたりしています。

Vite 7 までは、Vite が JS で書いた自前の resolver([`tryNodeResolve`](https://github.com/vitejs/vite/blob/dd44573ca4df1546d8da17b6956d6a8b1e4cf821/packages/vite/src/node/plugins/resolve.ts#L706-L712))がこの役割を担っていました。`exports` の解釈には [resolve.exports](https://github.com/lukeed/resolve.exports) というライブラリを使っています([v7.3.8 で確認](https://github.com/vitejs/vite/blob/dd44573ca4df1546d8da17b6956d6a8b1e4cf821/packages/vite/src/node/plugins/resolve.ts#L932-L936))。

一方 webpack では、enhanced-resolve という resolver が使われています。oxc-resolver は [README](https://github.com/oxc-project/oxc-resolver/blob/7ba4ae692c1f55d5b20bcb0e06ad1f13ad338950/README.md?plain=1#L33) で、自分のことを「enhanced-resolve(と tsconfig-paths-webpack-plugin、tsconfck)の Rust 移植」と説明しています。

また、これまでの回で見てきた Oxc の linter や formatter、transformer、minifier は parser でコードを AST にしてから処理しますが、oxc-resolver は parser に依存していません。[Cargo.toml の依存](https://github.com/oxc-project/oxc-resolver/blob/7ba4ae692c1f55d5b20bcb0e06ad1f13ad338950/Cargo.toml#L99-L115)に `oxc_parser` はなく、扱うのはパスと package.json・tsconfig.json だけです(v11.24.2 で確認)。

## さわってみる

npm の `oxc-resolver`(11.24.2)を `npm i oxc-resolver` で入れて Node.js から呼び、4日目と12日目でも使った tacos の Web アプリ(`apps/web`)の import を解決してみます。

まず、解決する import を集めます。`src` 以下のファイル(テストを除く32ファイル)を10日目の oxc-parser で parse して、import を集めたところ、91件ありました。実行時には消える `import type` の9件は除いています。

| 種類                         | 件数 |
| ---------------------------- | ---: |
| 相対パス                     |   18 |
| パッケージ(node_modules)     |   47 |
| workspace(`@tacos/*`)        |    2 |
| エイリアス(`@/`・`@shared/`) |   24 |

resolver には、Vite のクライアント向けビルドに近い設定を渡します。

```js
import { ResolverFactory } from "oxc-resolver";

const tacos = "/path/to/tacos"; // 試すプロジェクトの場所(この記事では tacos)
const web = `${tacos}/apps/web`;

const resolver = new ResolverFactory({
  extensions: [".mjs", ".js", ".mts", ".ts", ".jsx", ".tsx", ".json"],
  mainFields: ["browser", "module", "jsnext:main", "jsnext", "main"],
  conditionNames: ["module", "browser", "production", "import", "default"],
  alias: { "@": [`${web}/src`], "@shared": [`${tacos}/shared`] },
});

// import 元のファイルがあるディレクトリと、指定子を渡す
resolver.sync(`${web}/src/features/restaurants/api`, "./client");
```

拡張子と mainFields、conditions は Vite 8 のデフォルト([`DEFAULT_EXTENSIONS` など](https://github.com/vitejs/vite/blob/6e585dcb05a3b159fba7ae57f7faf0b1eca7a390/packages/vite/src/node/constants.ts#L42-L81))に合わせ、エイリアスは tacos の `vite.config.ts` の `resolve.alias` と同じにしています。この設定で、91件すべてが解決できました。

Vite で「この import、どのファイルが読まれているんだろう？」と気になったときも、こうして近い設定で解決してみると見当がつけられます。

### 相対パスと拡張子の補完

`src/features/restaurants/api/mutations.ts` にある `import ... from "./client"` を解決すると、こうなります。

```
"./client" → apps/web/src/features/restaurants/api/client.ts
```

`client` という名前のファイルはないので、`extensions` の拡張子を順に付けてみて、存在する `client.ts` を見つけています。

### node_modules をさかのぼる

`src/components/theme-provider.tsx` の `"react"` は、パッケージ名なので node_modules から探します。探し方は Node.js と同じで、import 元のディレクトリから親に向かって、`node_modules/react` があるかを順に見ていく仕組みです。tacos の場合は、次の順に探して `apps/web/node_modules/react` で見つかることになります。

```
apps/web/src/components/node_modules/react  → ない
apps/web/src/node_modules/react             → ない
apps/web/node_modules/react                 → ある
```

tacos は pnpm を使っているので、`apps/web/node_modules/react` は、`node_modules/.pnpm` の中にある実体へのシンボリックリンクです。oxc-resolver はデフォルトでリンクをたどり、実体のパスを返します。`symlinks` オプションで切り替えると、違いがわかります。

| `symlinks`         | 結果                                                          |
| ------------------ | ------------------------------------------------------------- |
| `false`            | `apps/web/node_modules/react/index.js`                        |
| `true`(デフォルト) | `node_modules/.pnpm/react@19.2.3/node_modules/react/index.js` |

### package.json の exports と conditions

node_modules でパッケージのフォルダが見つかったら、次は「そのフォルダの中のどのファイルを読むか」です。ここからは、使っているライブラリの package.json の話になります。

どのファイルを読むかは、ライブラリの package.json の `exports` で決まります。`exports` は、ライブラリの作者が「こう import されたら、このファイルを渡す」と書いておく対応表です。条件(conditions)ごとに別のファイルを書けるので、同じ import でも、使う側が resolver に渡す `conditionNames` によって結果が変わります。

tacos の import のうち、パッケージと workspace の 18 種類を、条件を変えて解決してみました。15種類で結果が変わり、いちばんわかりやすかったのが `@tanstack/react-router` です。

**@tanstack/react-router の package.json(exports の "." の部分)**

```json
{
  "react-server": {
    "types": "./dist/esm/index.rsc.d.ts",
    "default": "./dist/esm/index.rsc.js"
  },
  "import": {
    "types": "./dist/esm/index.d.ts",
    "development": "./dist/esm/index.dev.js",
    "default": "./dist/esm/index.js"
  },
  "require": {
    "types": "./dist/cjs/index.d.cts",
    "development": "./dist/cjs/index.dev.cjs",
    "default": "./dist/cjs/index.cjs"
  }
}
```

| `conditionNames`                              | 結果                    |
| --------------------------------------------- | ----------------------- |
| `import`, `default`                           | `dist/esm/index.js`     |
| `require`, `default`                          | `dist/cjs/index.cjs`    |
| `browser`, `import`, `development`, `default` | `dist/esm/index.dev.js` |
| `browser`, `import`, `production`, `default`  | `dist/esm/index.js`     |

`import` か `require` かで ESM と CJS が切り替わり、さらに `development` があると開発用のファイルになります。

resolver は、`exports` を上から順に見て、自分の `conditionNames` に入っている条件が出てきたら、そこを選びます。たとえば3行目は、こう進みます。

1. `"react-server"`:持っていないので飛ばす
2. `"import"`:持っているので中に入る
3. `"types"`:持っていないので飛ばす
4. `"development"`:持っているので `dist/esm/index.dev.js` に決まる

`development` を持っていない4行目は、4で飛ばして `"default"` まで進むので、`dist/esm/index.js` になります。

Vite のデフォルトの conditions には `development|production` が入っていて、NODE_ENV に応じて `development` か `production` に置き換わります(ふつうは dev で `development`、本番ビルドで `production`)。つまり同じ `import "@tanstack/react-router"` でも、dev と本番で違うファイルが読まれているということですね。

workspace の `@tacos/env/web` も `exports` で解決されています。こちらは tacos の中のパッケージなので、`exports` を書いているのは自分たちです。`packages/env/package.json` に `"./web": "./src/web.ts"` と書いてあるので、ビルド済みの JS ではなく、TS のソースがそのまま読まれます。

```
"@tacos/env/web" → packages/env/src/web.ts
```

### tsconfig の paths

tacos は `@/` を Vite の `resolve.alias` で設定していますが、`tsconfig.json` の `paths` にも同じものを書いています。oxc-resolver は `tsconfig` オプションで、この `paths` を直接読めます。

```js
const resolver = new ResolverFactory({
  // …(上と同じ設定。alias は外す)
  tsconfig: { configFile: `${web}/tsconfig.json`, references: "auto" },
});
```

`@/lib/utils` などエイリアスの24件をこれで解決すると、すべて alias のときと同じパスになりました。

Vite 8 にも、この機能を使う `resolve.tsconfigPaths` オプションがあります(デフォルトは `false`)。vite-tsconfig-paths プラグインを入れていると、「ネイティブに対応したので、プラグインを外して `resolve.tsconfigPaths: true` にしてね」という[警告](https://github.com/vitejs/vite/blob/6e585dcb05a3b159fba7ae57f7faf0b1eca7a390/packages/vite/src/node/config.ts#L1470-L1482)が出るようになっています。

## Vite / Rolldown では？

Rolldown は、モジュールを1つ読み込むたびに、parse と resolve をくり返しています(Rolldown は main の `98fdfcc`、Vite は v8.0.8 で確認)。読み込んだコードを parse して import を集め、[それぞれを resolve して](https://github.com/rolldown/rolldown/blob/98fdfccc06050198bc4b6888f1b6c28e70dbfff5/crates/rolldown/src/module_loader/module_task.rs#L279-L289)、見つかったファイルをまた読み込んで parse して…と、import をたどってモジュールのグラフを作っていきます。

Vite 8 では、Vite の resolve プラグイン自体も Rust になりました。Rolldown が用意している `viteResolvePlugin` を、dev でも本番ビルドでも使っています。「さわってみる」で渡した `mainFields` や `conditions`、`extensions` も、ここで渡されています。

https://github.com/vitejs/vite/blob/6e585dcb05a3b159fba7ae57f7faf0b1eca7a390/packages/vite/src/node/plugins/resolve.ts#L261-L279

このプラグインの Rust 側(`rolldown_plugin_vite_resolve`)は、[依存に oxc_resolver を持っています](https://github.com/rolldown/rolldown/blob/98fdfccc06050198bc4b6888f1b6c28e70dbfff5/crates/rolldown_plugin_vite_resolve/Cargo.toml#L22)。Vite 7 までは JS で書かれていた resolve が、Vite 8 では中で oxc_resolver を使うようになった、ということですね。

## 計測してみる

### 公開ベンチを見る

公式サイトでは、[resolver のページ](https://github.com/oxc-project/website/blob/0440997c28a164f7153eb2207ceed7b8a4bd5fbc/src/docs/guide/usage/resolver.md?plain=1#L18)に「28x faster」、[ベンチマークのページ](https://github.com/oxc-project/website/blob/0440997c28a164f7153eb2207ceed7b8a4bd5fbc/src/docs/guide/benchmarks.md?plain=1#L35-L39)に「30x faster」と書かれています。どちらも、計測は別リポジトリの [bench-resolver](https://github.com/oxc-project/bench-resolver) を見てね、というリンクだけです。

ところが、今の bench-resolver の README には「8x faster」とあります。履歴をたどると、公式サイトの数字はどちらも古いままでした。

- 28x は、2023年12月に resolver のページが[できたとき](https://github.com/oxc-project/website/blob/494518922ecce6043206d0e30fe036800c394bfa/src/docs/guide/usage/resolver.md?plain=1#L18)からの数字です
- 30x は、[2025年11月の時点](https://github.com/oxc-project/bench-resolver/blob/6cfc13812dd2adbb054ace14ebe4bc94b1264efc/README.md?plain=1#L9)の README の数字です。その後、[Node.js を 22 から 24 に上げた](https://github.com/oxc-project/bench-resolver/commit/bee5d1d5a55cc6dcc2bf57a01670393d7b979c80)直後に 17x に下がり、今は 8x です

今の README の 8x は、「oxc-resolver を sync で呼んだとき」と「enhanced-resolve を async で呼んだとき」の比です([README を書き換えるスクリプト](https://github.com/oxc-project/bench-resolver/blob/3cce0f3ba8f83532c5d7983b5f894cd0dc083fc6/scripts/update-readme-bench.js#L29-L37)で確認)。同じ4件・同じ設定で手元でも測ってみると 8.2x で、ほぼ同じでした。

### tacos で比べてみる

4件だけでは実際のアプリに近いとはいえないので、「さわってみる」で集めた tacos の91件でも比べてみました。両方に同じ設定を渡し、91件すべてで同じパスが返ることを確かめてから測っています。

| 91件を解決する                  | oxc-resolver | enhanced-resolve |
| ------------------------------- | -----------: | ---------------: |
| 初回(resolver のキャッシュなし) |        0.7ms |       5.2ms(7倍) |
| 2回目以降                       |       0.08ms |      1.2ms(15倍) |

- 計測環境:Apple M4 / Node.js 24.14.0 / oxc-resolver 11.24.2 / enhanced-resolve 5.25.1、tacos は `f5e5fb8` の時点
- どちらも sync で呼んでいます。初回は、毎回新しい resolver を作って1回解決したときの中央値(300回)、2回目以降は、同じ resolver でくり返し解決したときの平均(2,000回)です
- async 同士で比べると差は縮み、初回で約5倍、2回目以降では1.3倍でした
- Mac 1台、tacos 1つでの結果です。また、Node.js から npm の oxc-resolver を呼んで測っているので、Vite の中で動くときの速さそのものではありません

<details><summary>計測に使ったコード(抜粋)</summary>


```js
import fs from "node:fs";
import { ResolverFactory } from "oxc-resolver";
import enhancedResolve from "enhanced-resolve";

// options は「さわってみる」と同じ extensions・mainFields・conditionNames
const newOxc = () =>
  new ResolverFactory({
    ...options,
    alias: { "@": [`${web}/src`], "@shared": [`${tacos}/shared`] },
  });
const newEnh = () =>
  enhancedResolve.ResolverFactory.createResolver({
    ...options,
    alias: { "@": `${web}/src`, "@shared": `${tacos}/shared` },
    fileSystem: new enhancedResolve.CachedInputFileSystem(fs, 4000),
    useSyncFileSystemCalls: true, // resolveSync を使うのに必要
  });

// pairs は [import 元のディレクトリ, 指定子] の91件
const runOxc = (r) => {
  for (const [dir, s] of pairs) r.sync(dir, s);
};
const runEnh = (r) => {
  for (const [dir, s] of pairs) r.resolveSync({}, dir, s);
};

// 2回目以降:同じ resolver で200回解決してから、2,000回の平均をとる
// 初回:毎回 newOxc() / newEnh() で作り直して1回だけ解決し、300回の中央値をとる
```


</details>

## まとめ

resolver は `"react"` のような文字列からファイルを探すだけかと思っていましたが、拡張子を補ったり、node_modules をさかのぼったり、package.json の `exports` を条件で読み分けたりと、思ったより色々やっていました。
特に、同じ `import "@tanstack/react-router"` でも dev と本番で違うファイルが読まれているのは、さわってみて初めて知りました。

速さについては、ドキュメントでは28倍や30倍とされていましたが、調べてみるとどちらも古い数字でした。今の公開ベンチは8倍で、手元の検証でもほぼ同じ結果でした。tacos の91件で sync 同士を比べると、初回で7倍、2回目以降で15倍の差がつきました。
Vite 8 からは、この oxc_resolver が dev でも本番ビルドでも使われています。
enhanced-resolve でも91件で1〜5msと、もともとそこまで時間のかかる処理ではないのに、さらに速くしているのはすごいですね。
とはいえ、Vite や Rolldown の中で動くものなので、import の解決の速さを日頃から意識することはあんまりないのかもと思いましたw
