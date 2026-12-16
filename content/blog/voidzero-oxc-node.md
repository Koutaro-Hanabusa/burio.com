---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 14日目]oxc-node をさわる"
tags: ["voidzero", "oxc", "typescript"]
published: true
publishedAt: "2026-12-15T00:06:01+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」14日目の記事です。

今日は oxc-node です。7日目の表で「TS の実行」として挙げた、TypeScript のファイルを Node.js でそのまま実行するツールです。
中では、11日目の transformer と13日目の resolver が組み合わさって動いています。

正直なところ、最初は「今の Node.js はそのまま TS を実行できるし、いらなくない？」と思っていました。
今日は、Node.js 標準と何が違うのかを実際に動かして確かめていきます。

なお、oxc-node は[公式ドキュメント](https://github.com/oxc-project/website/blob/08277935acad56f565f767ae00471931cb12abe8/src/docs/guide/usage/oxc-node.md?plain=1#L9-L11)で experimental とされていて、API や挙動はリリースごとに変わる可能性があります。

![プロダクトマップ上の TypeScript Runner の位置](./images/voidzero-oxc-node-map.png)

## oxc-node ってなんだ？

oxc-node は、TS のファイルをビルドせずに、Node.js でそのまま実行するためのツールです。

- `@oxc-node/cli`: `oxnode` コマンドのパッケージ。`node` の代わりに `oxnode ./src/index.ts` のように使う
- `@oxc-node/core`: Node.js に登録するフック。`node --import @oxc-node/core/register ./src/index.ts` のように使う

使い方に合わせて、`npm i -D @oxc-node/cli` か `npm i -D @oxc-node/core` で入れます。

型は実行時に消されるだけで、チェックはされないようです([README](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/README.md?plain=1#L32-L33))。
型が正しいかを確かめたいときは、16日目で扱う tsrs や tsc などで、別に型チェックをする必要があります。

TS を Node.js でそのまま実行するツールは、oxc-node の前からいくつかあります。

| ツール   | 変換に使うもの          | 型チェック       |
| -------- | ----------------------- | ---------------- |
| ts-node  | TypeScript のコンパイラ | する(デフォルト) |
| tsx      | esbuild                 | しない           |
| swc-node | swc                     | しない           |
| oxc-node | Oxc                     | しない           |

ts-node は、デフォルトでは型チェックもします([README](https://github.com/TypeStrong/ts-node/blob/ddb05ef23be92a90c3ecac5a0220435c65ebbd2a/README.md?plain=1#L491-L499))。tsx と swc-node は型チェックをしません([tsx の FAQ](https://github.com/privatenumber/tsx/blob/4473971f4b3261de253209b148d8fdc43269fcc4/docs/faq.md?plain=1#L240)、[swc-node の README](https://github.com/swc-project/swc-node/blob/633fddb97786cbcb6e48c441d4d195647f123efb/README.md?plain=1#L15))。

swc-node と oxc-node は、どちらも Brooooooklyn(LongYinan)さんが中心になって作っています。

### Node.js 標準での TS 実行

Node.js は v23.6.0 と v22.18.0 から、フラグなしで型を消して実行できるようになっています([Node.js のドキュメント](https://github.com/nodejs/node/blob/d818f1a89471e73fe9d139b743784b7a9d24224c/doc/api/typescript.md?plain=1#L18-L22))。
ですが、基本的に型を消すだけなので、enum や namespace のように JS への書き換えが必要な構文([同](https://github.com/nodejs/node/blob/d818f1a89471e73fe9d139b743784b7a9d24224c/doc/api/typescript.md?plain=1#L147-L155))や、tsconfig の paths([同](https://github.com/nodejs/node/blob/d818f1a89471e73fe9d139b743784b7a9d24224c/doc/api/typescript.md?plain=1#L234-L236))、`.tsx` のファイル(JSX)はそのまま実行することができません。
以前は `--experimental-transform-types` というフラグで enum なども変換できましたが、v26.0.0 で削除されていて([同](https://github.com/nodejs/node/blob/d818f1a89471e73fe9d139b743784b7a9d24224c/doc/api/typescript.md?plain=1#L5-L7))、Node.js 26.15.0 で付けると `bad option` になります。
そこで oxc-node は、Node.js にモジュールの解決と変換のフックを足して、この課題を解決しています([README](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/README.md?plain=1#L9-L16))。
Node.js がファイルを読み込むときに、import を13日目の oxc-resolver で解決し、ソースを11日目の transformer で JS に変換して、インラインの source map 付きで Node.js に返します。
実行するのはあくまで Node.js で、oxc-node 自体はランタイムでもバンドラーでもありません。変換した結果をファイルに書き出すこともしません。

## さわってみる

使うスクリプトはこちらです。

https://github.com/Koutaro-Hanabusa/oxc-node-playground/tree/a41b2b119335bbc3e17075d82d8ec14de1810cdd

Node.js 26.15.0、oxc-node 1.0.4 で試しました。
`npm run compare` で、`src` のファイルを node と oxnode で実行して、結果を表にします。

```sh
git clone https://github.com/Koutaro-Hanabusa/oxc-node-playground.git
cd oxc-node-playground
npm install
npm run compare
```

1つずつ試すときは、次のように実行します。

```sh
node src/enum.ts
npx oxnode src/enum.ts
node --import @oxc-node/core/register src/enum.ts
```

`src` には、enum や namespace、parameter properties など、型を消すだけでは動かないものを置いています。
`paths.ts` は、tsconfig.json の `"paths": { "@/*": ["./src/*"] }` を使って `@/lib/color.ts` を import しています。
`jsx.tsx` は、React の `renderToStaticMarkup` で JSX を HTML の文字列にして出力しています。

| ファイル                  | node                                  | oxnode                   |
| ------------------------- | ------------------------------------- | ------------------------ |
| `enum.ts`                 | NG: ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX | OK: 1 Green              |
| `jsx.tsx`                 | NG: ERR_UNKNOWN_FILE_EXTENSION        | OK: `<p>hello, buri</p>` |
| `namespace.ts`            | NG: ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX | OK: hello                |
| `parameter-properties.ts` | NG: ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX | OK: 3                    |
| `paths.ts`                | NG: ERR_MODULE_NOT_FOUND              | OK: red                  |
| `types-only.ts`           | OK: hello, buri                       | OK: hello, buri          |

結果は上記のようになっていて、node 単体の場合はエラーになるものがほとんどでした。
逆に oxnode のほうは全て実行することができました！

ただ、ここで比べているのは Node.js 標準との差です。
tsx も tsconfig の paths や JSX に対応しているので([tsx の FAQ](https://github.com/privatenumber/tsx/blob/4473971f4b3261de253209b148d8fdc43269fcc4/docs/faq.md?plain=1#L235)、[tsx のドキュメント](https://github.com/privatenumber/tsx/blob/4473971f4b3261de253209b148d8fdc43269fcc4/docs/typescript.md?plain=1#L73-L80))、できること自体は tsx とあまり変わらず、違うのは変換に使っているもの(esbuild か Oxc か)だと思います。
速さの比較は、今回はしていません。

### ts-node と比べると

ts-node(10.9.2)は、変換や型チェックに TypeScript の JS の API を使っています。
そのため、今 `npm i typescript` で入る 7.0.2 と組み合わせると、`TypeError: Cannot read properties of undefined (reading 'fileExists')` で起動することができません(`-T` で型チェックを切っても同じです)。
Go で書き直された TypeScript 7 では、`require("typescript")` で取れるのが `version` と `versionMajorMinor` の2つだけになっていて([package.json の exports](https://unpkg.com/typescript@7.0.2/package.json))、ts-node が使っている `ts.sys` などがありません。
7.1 の rc(7.1.1-rc)でも同じエラーになり、6.0.3 に下げると動きました。
oxc-node は変換を Oxc で行うので、TypeScript のパッケージ自体が必要ありません。

そして、ts-node の最後のリリースは 10.9.2(2023年12月)で、GitHub への最後の push は2024年7月になっています。
2024年10月には、作者の blakeembrey さんが「しばらく定期的にメンテナンスする人がいない」として、開発を再開するためのスポンサーを募る Issue を立てています([#2140](https://github.com/TypeStrong/ts-node/issues/2140))。
同じ Issue の中で代わりのツールとして tsx を勧めているので、今はメンテされていないと見てよさそうです🥲

逆に ts-node にしかないのは、デフォルトで型チェックまでしてくれるところです。
oxc-node で型を確かめたいときは、上で書いたとおり、`tsc --noEmit` のような型チェックだけのコマンドを、実行とは別に動かします。

## どうやって動いている？

上で書いた「解決と変換のフック」には、Node.js の module customization hooks という仕組みが使われています。
`node --import @oxc-node/core/register` で読み込まれる [register.mjs](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/packages/core/register.mjs#L1165-L1200) を見ると、Node.js のバージョンによって2つの API を使い分けていました(oxc-node 1.0.4 で確認)。

- Node.js 26.2.0 以降: `module.registerHooks()`。フックが同じスレッドで同期的に動く
- それより前: `module.register()`。フックが別のスレッドで動く。v25.9.0 から非推奨(DEP0205)

`registerHooks()` 自体は v22.15.0 と v23.5.0 で入っていますが、不具合が直りきったのが v26.2.0 なので、それより前では `register()` を使い続けている、とコメントに書かれています([register.mjs](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/packages/core/register.mjs#L1132-L1163))。
また、`require()` で読み込まれる CommonJS のファイルは、どちらの場合も pirates というライブラリのフックで変換しています([register.mjs](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/packages/core/register.mjs#L1027-L1031))。

source map も、同じファイルで Node.js の source map のサポートを有効にしています([register.mjs](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/packages/core/register.mjs#L964-L968))。
変換するときに付けたインラインの source map が、エラーのスタックトレースに使われるということです。
enum と parameter properties を書いたあと、14行目で例外を投げる[ファイル](https://github.com/Koutaro-Hanabusa/oxc-node-playground/blob/a41b2b119335bbc3e17075d82d8ec14de1810cdd/stack/throw.ts)で試すと、変換で行数が変わっても、スタックトレースは元の `.ts` の14行目を指していました。

```sh
$ npx oxnode stack/throw.ts
/…/stack/throw.ts:14
throw new Error("ここは14行目");
```

ちなみに、解決や変換そのもの(`OxcTransformer` や `createResolve`)は、`index.js` から読み込むネイティブモジュール、つまり Rust で書かれた処理です。
この `index.js` の先頭には「auto-generated by NAPI-RS」と書かれていて([index.js](https://github.com/oxc-project/oxc-node/blob/41c81c3d543446724507d60415b98d5bc137e8db/packages/core/index.js#L3))、Rust の処理を Node.js から呼ぶところは napi-rs が担っています。
napi-rs については、明日の15日目で見ていきます。

## どこで使われている？

いちばん大きいのは Vite+ です。
Vite+ 1.4 から、`vpx <file>` で TS のファイルを直接実行できるようになりました([リリースノート](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.4.0))。この中身が oxc-node です([vpx のドキュメント](https://github.com/voidzero-dev/vite-plus/blob/7c4814b211c0a529ecafafd6691c6922ec654765/docs/guide/vpx.md?plain=1#L55))。
oxc-node の crate は、Vite+ のネイティブバインディングに Rolldown と一緒にビルドされています([BUNDLING.md](https://github.com/voidzero-dev/vite-plus/blob/7c4814b211c0a529ecafafd6691c6922ec654765/packages/cli/BUNDLING.md?plain=1#L281-L283))。
1.5 からは、`node --import vite-plus/register` でも同じローダーを使えます([リリースノート](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.5.0))。

さらに `vp migrate` は、tsx・oxnode・型チェックをしない ts-node のスクリプトを `vpx` に書き換えます([migrate-rules](https://github.com/voidzero-dev/vite-plus/blob/7c4814b211c0a529ecafafd6691c6922ec654765/docs/guide/migrate-rules.md?plain=1#L351-L427))。型チェックをする ts-node のスクリプトは、警告を出してそのまま残します。
Vite+ を使っていれば、oxc-node を自分で入れなくても、中で使っていることになります。

単体の oxc-node も、napi-rs のパッケージテンプレート([package.json](https://github.com/napi-rs/package-template/blob/24b3c4367b2a0a6ca2d1870cc2c9064d0c10db19/package.json#L53))や、Vite のプラグインレジストリ([package.json](https://github.com/vitejs/vite-plugin-registry/blob/3bc23fd35ba6dbe9b6be224dda4542b5b3a1e409/package.json#L11-L12))などで、スクリプトの実行に使われています。
ただ、npm の週間ダウンロード数は `@oxc-node/core` が約28万なのに対して、tsx は約1.6億です(2026年12月12日時点)。単体で使われている数は、まだかなり少なそうです。

## まとめ

はじめに書いた「いらなくない？」への答えとしては、oxc-node は enum や `.tsx` のファイル(JSX)、tsconfig の paths など、Node.js 標準だけでは届かないところに手が届くツールでした。

ほかのツールと比べても、ts-node はメンテナンスが止まっていて、10.9.2 は TypeScript 7 と組み合わせると起動しませんでした。
tsx は esbuild で変換していますが、Vite 8 ではビルドの変換も esbuild から Oxc に置き換わっています(7日目)。
スクリプトの実行も同じ Oxc にそろえられると考えると、oxc-node を使う価値はかなりあるのかなと思いました。

そして何より、Vite+ の `vpx` にもう組み込まれているのがいいですね。Vite+ を使っていれば、意識しなくても oxc-node で TS を実行していることになります。
まだ experimental なので、これからどう変わっていくかも追いかけていきたいです。
