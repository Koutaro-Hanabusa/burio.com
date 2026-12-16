---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 5日目]Vitest ってなんだ？"
tags: ["voidzero", "vitest"]
published: true
publishedAt: "2026-12-05T14:15:59+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」5日目の記事です。
今回は、個人サイトの設定と Vitest のコードを見ながら、テストが動くまでの流れを追ってみます。

![プロダクトマップ上の Vitest の位置](./images/voidzero-what-is-vitest-map.png)

## Vitest ってなんだ？

Vitest は、Vite をベースにしたテストランナーです。
Evan You 氏が作った Vite によって開発中の体験は大きく改善されましたが、テストについては Jest などを別に使う必要があり、Vite と Jest の両方で変換の設定を用意しなければなりませんでした。

> There is a lot of duplication between Jest and Vite, forcing users to configure two different pipelines.

https://vitest.dev/guide/why

Vitest なら Vite の設定をテストにも使えるので、変換の設定を二重に持たずに済みます。
また、広く使われている Jest と互換性のある API を持っていて、多くのプロジェクトではそのまま置き換えられます。
Vite を使っていないプロジェクトでも使えるようになっています。

## Vitest が解決した課題

### Vite と Jest で設定が二重になる

Vite のプロジェクトで Jest を使うと、Vite で設定した変換やエイリアスの内容を、Jest の書き方でもう一度用意する必要がありました。
筆者の個人サイト(React + Tailwind CSS、Vite+ と Void を使用)を例にします。
今は Vitest でテストしていて、`vite.config.ts` のうちテストに関係する部分はこれだけです。

**vite.config.ts**

```ts
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { voidReact } from "@void/react/plugin";
import { defineConfig } from "vite-plus";
import { voidPlugin } from "void";

export default defineConfig(({ mode }) => ({
  plugins:
    mode === "test"
      ? [tailwindcss()]
      : [voidPlugin(), voidReact(), tailwindcss()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    globals: true,
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    css: true,
  },
}));
```

`resolve.alias` の `@` は、アプリでもテストでもそのまま有効です。
テストでは不要な Void のプラグインは、`mode` を見て外しています。

これを Jest にしたら、と考えてみます。
ロジックだけのテストなら `preset: "ts-jest"` くらいで済みますが、コンポーネントのテストまで Jest でやろうとすると、エイリアスや CSS の扱いを、Jest の書き方でもう一度用意することになります。

**jest.config.js**

```js
export default {
  testEnvironment: "jsdom",
  // TS・JSX の変換(Vite では組み込み)
  transform: {
    "^.+\\.tsx?$": "ts-jest",
  },
  moduleNameMapper: {
    // エイリアス(vite.config.ts の resolve.alias と同じ内容)
    "^@/(.*)$": "<rootDir>/src/$1",
    // CSS の import(Vite では組み込み)
    "\\.css$": "identity-obj-proxy",
  },
  // setupFiles に相当
  setupFilesAfterEnv: ["<rootDir>/src/test/setup.ts"],
};
```

設定ファイル以外にも、手を入れるところが出てきます。

- `ts-jest`・`jest-environment-jsdom`・`identity-obj-proxy` を追加でインストールする
- 型のテストで使っている `expectTypeOf` は Jest にないので、別のライブラリを入れる
- `import.meta` を使っているファイルは、ts-jest の CommonJS 変換ではそのまま動かない

`vite.config.ts` にすでに書いてあることを、Jest のためにもう一度書くことになるのがわかります。

参考:

- [Why Vitest | Vitest](https://vitest.dev/guide/why)

## Vitest の仕組み

ここからは、Vitest がテストをどう動かしているのかを、Vitest v5.0.5 のコードを読みながら見ていきます。
個人のサイトで `vp test run` を実行すると、最後にこんな出力が出ます。

```
 Test Files  9 passed (9)
      Tests  59 passed (59)
   Duration  1.25s (environment 58%, setup 24%, transform 8%, import 7%, tests 2%, worker 1%)
```

`Duration` の括弧内は、各ワーカーで計測した時間の合計に対する、各段階の割合です。並列実行されるため、全体の実行時間とは単純に対応しません。
以下は、`pool: "forks"` でテストを動かすときの流れです(【】が `Duration` の括弧内の項目に対応します)。

![Vitest がテストを実行する流れ](./images/voidzero-what-is-vitest-flow.png)
※キャッシュや外部モジュールの読み込みを省略した概略です。`import` のたびに必ずメインプロセスと通信するわけではありません。

それぞれの段階は、コードでいうと次の場所です。

| 段階                           | どこで   | コード                                                                                                                                                                              |
| ------------------------------ | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ① Vite サーバーを立てる        | メイン   | [`node/core.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/core.ts#L309-L326)                                     |
| ② テストファイルを探す         | メイン   | [`node/project.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/project.ts#L284-L300)                               |
| ③ ワーカーを起動する           | メイン   | [`node/pools/workers/forksWorker.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/pools/workers/forksWorker.ts#L61) |
| ④ 環境を用意する               | ワーカー | [`runtime/workers/base.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/runtime/workers/base.ts#L125-L132)               |
| ⑤ setupFiles を実行する        | ワーカー | [`runtime/runner/collect.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/runtime/runner/collect.ts#L58-L66)             |
| ⑥ テストファイルを import する | ワーカー | [`runtime/runner/collect.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/runtime/runner/collect.ts#L76)                 |
| ⑦ テストを実行する             | ワーカー | [`runtime/runner/run.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/runtime/runner/run.ts#L1059-L1070)                 |
| ⑧ 結果を受け取る               | メイン   | [`node/pools/rpc.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/pools/rpc.ts#L374-L380)                           |

### テストの実行環境

Node.js はブラウザではないので、標準では `document` や `window` がなく、`document.querySelector()` などをそのまま呼ぶことはできません。
jsdom や happy-dom は、そうしたブラウザの API を Node.js 上で再現するツールです。
Vitest では `environment` に `jsdom` や `happy-dom` を指定すると、テストを実行する前にそれらの API を Node.js のグローバルに生やしてくれます。

| environment        | 中身                                       | 使いどころ                       |
| ------------------ | ------------------------------------------ | -------------------------------- |
| `node`(デフォルト) | 何も足さない                               | ロジックのテスト、バックエンド   |
| `jsdom`            | JavaScript で書かれたブラウザの DOM の再現 | コンポーネントのテスト           |
| `happy-dom`        | jsdom と同じ役割の別実装                   | コンポーネントのテスト(軽さ重視) |

`new JSDOM(html)` で作られる [`dom.window`](https://github.com/jsdom/jsdom/blob/v27.0.1/lib/jsdom/browser/Window.js#L70-L105) は、`document` などのブラウザ API を JavaScript で再現したオブジェクトです。
この時点では `dom.window.document` と書けば使えますが、Node.js のグローバルにはまだ `document` はありません。
Vitest はテストの実行前に `populateGlobal` を呼び、これらをグローバルから使えるようにしています。
なかなかハックな気が....?笑

**packages/vitest/src/integrations/env/jsdom.ts**

```ts
async setup(global, { jsdom = {} }) {
  // delay initialization because it takes ~1s
  const jsdomModule = await import('jsdom')
  // ...
  const dom = new JSDOM(html, { /* ... */ })

  const { keys, originals } = populateGlobal(global, dom.window, {
    bindFunctions: true,
  })
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/integrations/env/jsdom.ts#L177-L245

[`populateGlobal`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/integrations/env/utils.ts#L37-L121) は、getter(プロパティを読むときに動く関数)を使い、テストで `document` を読むと jsdom 側の `document` を返すようにしています。

#### Browser Mode

jsdom は DOM を再現しているだけで、画面には描画していません。
試しに、個人サイト(`environment: "jsdom"`)で、`width: 200px` の要素の幅が 200 になることを確かめるテストを書いてみました。

**src/box.test.ts**

```ts
import { expect, it } from "vite-plus/test";

it("width: 200px の要素は幅が 200 になる", () => {
  document.body.innerHTML =
    '<div id="box" style="width:200px;height:100px">hi</div>';
  const el = document.getElementById("box")!;

  expect(el.textContent).toBe("hi");
  expect(el.style.width).toBe("200px");
  expect(el.getBoundingClientRect().width).toBe(200);
});
```

`document` は import していませんが、jsdom の `window.document` をグローバルから参照できるので、そのまま使えます。
実行すると、最後の 1 行で失敗します。

```
 FAIL  src/box.test.ts > width: 200px の要素は幅が 200 になる
AssertionError: expected +0 to be 200 // Object.is equality

- Expected
+ Received

- 200
+ 0

 ❯ src/box.test.ts:10:43
      8|  expect(el.textContent).toBe("hi");
      9|  expect(el.style.width).toBe("200px");
     10|  expect(el.getBoundingClientRect().width).toBe(200);
       |                                           ^
     11| });
```

テキストやスタイルの値(`"200px"`)は読めるのに、実際の幅は 0 です。
jsdom はレイアウトを計算していないので、`getBoundingClientRect()` が返す幅や高さは 0 になります。

Vitest の公式ドキュメントは、Browser Mode を作った動機として、まさにこの点を挙げています。

> However, it is crucial to keep in mind that these tools only simulate a browser environment and not an actual browser, which may result in some discrepancies between the simulated environment and the real environment. Therefore, false positives or negatives in test results may occur.

https://vitest.dev/guide/browser/why

jsdom や happy-dom はブラウザをシミュレートしているだけなので、本物との差から、テストが誤って通ったり落ちたりすることがあります。
本物のブラウザで動かす Browser Mode なら、スクリーンショットを比べる VRTもできます。

## コントリビュートしたことがある

余談ですが、実は Vitest に PR を出して、マージされたことがあります。

[fix: allow hyphens in project config file name pattern #9760](https://github.com/vitest-dev/vitest/pull/9760)(2026年3月マージ)

当時のドキュメントでは、プロジェクトの設定ファイル名は `(vite|vitest).*.config.*` に一致すればよいと書いてあるんですが、実際には `vitest.unit-test.config.ts` のように名前にハイフン(`-`)を含めると、設定ファイルとして認識されない問題がありました。
レビュー中にこれを見つけて、まずはドキュメント修正のイシューを立ててみました。
後日、React Tokyo Fes で偶然 VoidZero 所属の方にお会いしてこの話をしたところ、すぐにトリアージしてくれて、しかもコードのほうを直すことになりました！

https://github.com/vitest-dev/vitest/pull/9760/changes#diff-51d6f27a5e734d98478ba8adee8f251fa17f5ad3928bb942de23bf2fe054c5e3R26

見てみるとわかるのですが、なんと正規表現に `-` を足すだけ。世界で一番地味な OSS コントリビュートデビューでしたとさ。

## まとめ

Vitest は、Vite の設定をそのままテストにも使えるようにしたテストランナーでした。
中身を読んでみると、変換はメインプロセスの Vite に任せて、ワーカーは必要に応じてメインプロセスにモジュールを要求し、取得したコードを実行しているだけで、思った以上に Vite の上に乗っかっていることがわかりました。

また、jsdom では CSS に幅を指定しても、レイアウト上の幅は 0 のままでした。
DOM を再現する環境と本物のブラウザには差があり、それが Browser Mode を作る動機になっていたこともわかりました。
Vitest 5 では Browser Mode の VRT に改善が入っているので、6日目はその変更を追ってみたいと思います。
