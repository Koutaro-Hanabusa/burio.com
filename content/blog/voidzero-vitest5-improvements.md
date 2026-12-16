---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 6日目]Vitest 5 で何が改善されたのか"
tags: ["voidzero", "vitest"]
published: true
publishedAt: "2026-12-06T11:33:17+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」6日目の記事です。
5日目では Vitest の仕組みを見てみました。今回は Vitest の中でも、Vitest 5 で大幅に改善されたと噂の Browser Mode を理解したいと思います。
Vue Fes Japan 2026 After Talk では、Vitest 5 を試したことをきっかけに VRT を改善した話をしましたが、Browser Mode の何が改善されたのかまでは理解できていませんでした。

- [Vitest 5を使ってみようとしたらVRTがめちゃくちゃ改善しちゃった](https://slide.burio16.com/vitest5-vrt/)

![プロダクトマップ上の Vitest の位置](./images/voidzero-vitest5-improvements-map.png)

## Browser Mode ってなんだ？

Browser Mode は、テストを実ブラウザ上で動かすモードです。
jsdom / happy-dom は、ブラウザの API を Node.js 上に生やしてシミュレートしているだけで、実際に画面へ描画しているわけではありません。
そのため、5日目で試したように要素の幅(`getBoundingClientRect()`)は 0 になり、本物のブラウザとの差からテストが誤って通ったり落ちたりすることがあります。

https://zenn.dev/burio16/articles/voidzero-what-is-vitest

Browser Mode は、この差をなくして本物のブラウザで正確な結果を得るために作られました。

https://vitest.dev/guide/browser/why

### Browser Mode の処理

ここからは、5日目と同じ Vitest v5.0.5 のコードを読みながら、Browser Mode でテストがどう動くのかを見ていきます。
以下は、Playwright provider を使ってテストを動かすときの流れです。番号は5日目の forks の流れ(①〜⑧)に合わせています。

![Browser Mode でテストを実行する流れ](./images/voidzero-vitest5-improvements-browser-flow.png)
※オレンジの部分が、5日目の forks の流れと違うところです。キャッシュや外部モジュールの読み込みは省略しています。

forks と並べると、違いはこうなります。

| 段階           | forks(5日目)                                | Browser Mode                                              |
| -------------- | ------------------------------------------- | --------------------------------------------------------- |
| ③ 起動するもの | 子プロセス(Node.js)                         | Playwright で起動した普通のブラウザ                       |
| 並列の単位     | 子プロセスを複数                            | 1つのブラウザの中でページを複数                           |
| ファイルの分離 | プロセス                                    | ページの中の iframe(ファイルごとに作り直す)               |
| ④ 準備         | jsdom などの環境を用意する                  | テストを動かす準備だけ(本物のブラウザなので jsdom は不要) |
| ⑤ setupFiles   | `collect.ts`                                | 同じ                                                      |
| ⑥ import       | Module Runner がメインに `rpc.fetch` で頼む | ブラウザの `import()` で Vite から HTTP で取得            |
| ⑦ 実行         | `startTests`                                | 同じ                                                      |
| クリック・撮影 | なし                                        | メインにコマンドを頼み、Playwright が実行する             |

各段階のコードは次の場所です。

| 段階                                              | どこで | コード                                                                                                                                                                                                   |
| ------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ① Vite サーバーを立てる                           | メイン | [`node/core.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/core.ts#L309-L326)                                                          |
| ② テストファイルを探す                            | メイン | [`node/project.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/project.ts#L284-L300)                                                    |
| ③ ブラウザを起動する                              | メイン | [`browser-playwright/.../playwright.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser-playwright/src/playwright.ts#L442)                          |
| ③ ページを開く                                    | メイン | [`node/project.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/project.ts#L483-L512)                                                    |
| ③ ファイルを割り振る                              | メイン | [`node/pools/browser.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/pools/browser.ts#L640-L728)                                        |
| iframe を作り、prepare → execute → cleanup を指示 | ページ | [`client/orchestrator.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/orchestrator.ts#L194-L228)                                     |
| ④ runner を用意する(prepare)                      | iframe | [`client/tester/tester.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/tester.ts#L259-L288)                                   |
| execute を受け取る                                | iframe | [`client/tester/tester.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/tester.ts#L76-L94)                                     |
| ⑤ setupFiles を実行する                           | iframe | [`runtime/runner/collect.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/runtime/runner/collect.ts#L58-L66)                                  |
| ⑥ テストファイルを import する                    | iframe | [`client/tester/runner.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/runner.ts#L327-L352)                                   |
| ⑦ テストを実行する                                | iframe | [`client/tester/tester.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/tester.ts#L246)                                        |
| 操作・撮影をメインに頼む                          | iframe | [`client/tester/expect/toMatchScreenshot.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/expect/toMatchScreenshot.ts#L68-L69) |
| 頼まれた操作を provider で実行する                | メイン | [`node/rpc.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/node/rpc.ts#L441-L467)                                                           |
| ⑧ 結果を受け取る                                  | メイン | [`node/rpc.ts`](https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/node/rpc.ts#L332-L338)                                                           |

#### 普通にブラウザを起動している

forks では子プロセスを起動していましたが、Browser Mode では Playwright でブラウザを起動しています。
Playwright で E2E テストを書くときの `chromium.launch()` と同じです。

**packages/browser-playwright/src/playwright.ts**

```ts
this.browser = await playwright[this.browserName].launch(launchOptions)
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser-playwright/src/playwright.ts#L442

起動したブラウザで、Vite サーバーの `/__vitest_test__/` を開きます。
このページは orchestrator と呼ばれていて、WebSocket でメインプロセスとつながり、テストの実行を取りまとめます。

**packages/vitest/src/node/project.ts**

```ts
const url = new URL('/__vitest_test__/', origin)
url.searchParams.set('sessionId', sessionId)
// ...
const sessionPromise = this.vitest._browserSessions.createSession(sessionId, this, pool, {
  otelCarrier,
})
const pagePromise = provider.openPage(sessionId, url.toString(), {
  parallel: pool.parallel ?? false,
})
await Promise.all([sessionPromise, pagePromise])
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/project.ts#L483-L512

#### テストファイルごとに iframe を作る

orchestrator は、割り振られたテストファイルごとに iframe を作ります。
iframe の中では tester というスクリプトが動いていて、orchestrator から届く `prepare` → `execute` → `cleanup` の指示でテストを動かします。

**packages/browser/src/client/orchestrator.ts**

```ts
private async runIsolatedTestInIframe(/* ... */) {
  // ...
  await this.prepareIframe(container, file, startTime, otelContext)
  await setIframeViewport(width, height)
  // running tests after the "prepare" event
  await this.sendEventToIframe({
    event: 'execute',
    files: [spec],
    // ...
  })
  // perform "cleanup" to cleanup resources and calculate the coverage
  await this.sendEventToIframe({
    event: 'cleanup',
    iframeId: file,
  })
}
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/orchestrator.ts#L194-L228

`prepare` では、メインプロセスとの RPC や `vi.mock` の仕組み、ブラウザ用の runner などを用意します。
5日目の④では jsdom を用意していましたが、ここは本物のブラウザなので必要ありません。

ファイルごとに iframe を作り直すので、iframe の読み込み → `prepare` → `execute` → `cleanup` が毎回入ります。

#### メインプロセスで撮影

`userEvent.click()` や `toMatchScreenshot` は、ブラウザの中では処理していません。
コマンド名と引数を RPC でメインプロセスに送り、メインプロセスが Playwright でページを操作します。

**packages/browser/src/client/tester/expect/toMatchScreenshot.ts**

```ts
const result = await getBrowserState().commands.triggerCommand<ScreenshotMatcherOutput>(
  '__vitest_screenshotMatcher',
  [
    name,
    this.currentTestName,
    // ...
  ] satisfies ScreenshotMatcherArguments,
)
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/tester/expect/toMatchScreenshot.ts#L67-L78

ブラウザの中の JavaScript からは、スクリーンショットを撮ったりファイルに保存したりできないためです。
VRT の撮影や基準画像との比較、画像の書き込みもすべてメインプロセス側で行われます。

## 使ってみた振り返り

ここからは、Vue Fes Japan 2026 After Talk で話した内容のふりかえりです。

### 元の VRT

デザインシステムをやることになり、コンポーネントの見た目が崩れていないかを確かめる VRT が必要になりました。
最初は、Docker の中の Playwright で Astro のページ(コンポーネントを並べたカタログ)を開き、表示されたコンポーネントを撮影して基準画像と比べる構成にしていました。

```ts
await page.goto("/catalog/{コンポーネント名}", { waitUntil: "load" });
await page.waitForFunction(() => document.querySelectorAll("astro-island[ssr]").length === 0);
await expect(page).toHaveScreenshot({ fullPage: true });
```

ページの load に加えて、Astro island の描画が終わる(`astro-island[ssr]` がなくなる)まで待ってから撮影しています。
実装した当時はコンポーネントも少なく、速度は気になりませんでした。ところがコンポーネントが増えるにつれて、遅すぎて話にならなくなってきました。

### Vitest 5 の Browser Mode に乗り換えた

ちょうどそのころ Vitest 5 が出て、Browser Mode が大幅に改善されたと知りました。
せっかくなので使ってみたいとAIに指示していたら、そもそも最初のVRTの仕組みの筋が悪く、Astro自体を経路から外せることに気付きました...

https://x.com/voidzerodev/status/2095599577005211929

Playwright にも Component Testing があり、こちらでも Astro を撮影経路から外せますが、今回は Vitest の Browser Mode を採用しました。

```tsx
import { expect, test } from "vitest";
import { page } from "vitest/browser";
import { render } from "vitest-browser-react";
import { Button } from "./Button";

test("ボタンの見た目", async () => {
  await render(<Button>保存</Button>);
  await expect(page.getByRole("button")).toMatchScreenshot();
});
```

https://vitest.dev/guide/browser/visual-regression-testing

### 結果

PR のマージ前後で、通常の CI の VRT(Run VRT)の時間を比べました。

![マージ前の Run VRT は 4分21秒](./images/voidzero-vitest5-improvements-ci-before.png)
![マージ後の Run VRT は 1分51秒](./images/voidzero-vitest5-improvements-ci-after.png)

マージ前が 4分21秒、マージ後が 1分51秒で、VRT の実行が 2分30秒短くなりました。どちらも 183 テストすべて成功しています。
なお、この PR では Vitest 5 への乗り換えと同時に、撮影の構成(Astro のページを開く → コンポーネントを直接描画する)も変えています。

そこで、撮影の構成と Browser Mode の効果を分けるために、次の 3 つの構成で同じ VRT(共通の React カタログ 60 ケース × 3 ブラウザ = 180 件)の時間を測りました。

| 構成                                         | 1回目    | 2回目    | 平均     |
| -------------------------------------------- | -------- | -------- | -------- |
| A: Astro のページを開く + Playwright         | 237.3 秒 | 237.7 秒 | 237.5 秒 |
| B: React を直接描画 + Playwright             | 190.4 秒 | 190.7 秒 | 190.6 秒 |
| C: React を直接描画 + Vitest の Browser Mode | 126.6 秒 | 120.1 秒 | 123.4 秒 |

同じ GitHub Actions の runner で、Vitest 5.0.1・Playwright 1.64.1、Desktop Chrome・Desktop Safari・iPhone 15 の 3 ブラウザ、最大 2 ワーカーで揃えています。

A → B の Astro を経路から外す変更で約 20%、B → C の Playwright から Browser Mode への変更でさらに約 35% 短くなりました。
同じ React のカタログを撮影していても、Browser Mode の構成のほうが速かったことになります。

## Vitest 5 で Browser Mode の何が速くなったのか

ここでは、Vitest 5 で Browser Mode のどこが速くなったのかを見ていきます。
スライドを作ったときは、Vitest 5 のリリースノートから次の3つの改善を紹介していました。

- ランタイムを事前にバンドル([#10713](https://github.com/vitest-dev/vitest/pull/10713))
- Vite 起動とブラウザの準備を並行([#10727](https://github.com/vitest-dev/vitest/pull/10727))
- ファイルごとの余分な往復を削減([#10730](https://github.com/vitest-dev/vitest/pull/10730))

https://github.com/vitest-dev/vitest/releases/tag/v5.0.0-beta.7

### Vitest 5 の Browser Mode の改善

#### ランタイムを事前にバンドルする

図でいうと、orchestrator や tester が Vitest 自身のコードを読み込む部分(③④)と、テストファイルが `vitest` を import する部分(⑥)です。
Vite は `node_modules` のライブラリを事前にバンドル(optimizeDeps)して、ブラウザのリクエスト数を減らしています。2日目で見た Vite の基本の動きです。
これまで Vitest は、ブラウザで動かす自分のランタイム(`vitest`、`vitest/internal/browser`、`@vitest/browser/client`)を事前バンドルの対象外にしていました。

[#10713](https://github.com/vitest-dev/vitest/pull/10713) では、この3つを事前バンドルの対象にしています。
PR の説明によると、約20個のチャンクを別々に取りに行っていたのが、数個のチャンクで済むようになったそうです。

> Pre-bundles the vitest runtime for browser mode so the browser fetches a few optimized chunks instead of ~20 separately-served dist chunks (faster startup, fewer module requests).

https://github.com/vitest-dev/vitest/pull/10713

**packages/browser/src/node/index.ts**

```diff
   const include = [
     'vitest > expect-type',
     'vitest > magic-string',
     'vitest > chai',
+    'vitest',
+    'vitest/internal/browser',
+    '@vitest/browser/client',
   ]
```

https://github.com/vitest-dev/vitest/pull/10713/changes

テストファイルの `import { test } from 'vitest'` と tester の中の runner は、別々にバンドルすると `@vitest/runner` が2つできてしまい、テストが失敗してしまうので、一緒にバンドルしています。

一方で、`vitest/browser` などはサーバーごとに中身を生成する仮想モジュールで、事前バンドルで固定してしまうと古い中身や空の中身のままになってしまうので事前バンドルはされてないです。

#### Vite の起動とブラウザの準備を同時に進める

図でいうと、①と③を重ねる改善です。
[#10727](https://github.com/vitest-dev/vitest/pull/10727) では、Vite サーバーを起動する前にブラウザを起動する関数を呼んでおき、完了は待たずに Vite サーバーの起動へ進むようにしています。
Vite サーバーの起動後は、先に起動しておいたブラウザを引き継いでテストし、起動オプションが本来の起動と食い違った場合は、そのブラウザを捨てて通常どおり起動し直します。

**packages/vitest/src/node/plugins/browserLoader.ts**

```ts
  // Start browser launches now so their latency overlaps Vite server creation.
  // ...
  for (const child of children) {
    // ...
    const prewarm = projectConfig.browser.provider?.prewarm
    // ...
    prewarm({ config: projectConfig, vitest })
  }

  const server = await createViteServer(viteConfig)
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/vitest/src/node/plugins/browserLoader.ts#L185-L210

`prewarm` は `await` せずに呼んでいるので、ブラウザの起動を待たずに次の行の `createViteServer` に進みます。

#### テストファイルごとの往復を減らす

図でいうと、テストファイルごとのループ(iframe を作る〜⑦)の中の待ちです。
[#10730](https://github.com/vitest-dev/vitest/pull/10730) では、テストファイルごとに毎回発生していた待ちを3つ減らしています。

1つ目は tester の HTML の変換です。iframe を作るたびに、Vite サーバーは tester の HTML を `transformIndexHtml` に通していましたが、中身は毎回同じなので、最初の1回の結果を使い回すようにしています。
2つ目はソースマップの取得です。これまではテストを実行する直前にメインプロセスへ取りに行っていましたが、テストファイルの import が終わった時点でリクエストだけ先に送っておき、`describe` や `it` を集めている間に届くようにしています。
3つ目はビューポートの設定です。iframe を作るたびに、メインプロセスへ `__vitest_viewport` コマンドを送ってページのサイズを設定していましたが、前回と同じサイズなら送らないようにしています。この省略は Playwright provider のときだけです(コードの `cacheable`)。

**packages/browser/src/client/orchestrator.ts**

```ts
    const cacheable = getBrowserState().provider === 'playwright'
    if (cacheable && currentViewport?.width === width && currentViewport?.height === height) {
      return
    }

    await client.rpc.triggerCommand(getBrowserState().sessionId, '__vitest_viewport', undefined, [
      { width, height },
    ])
    currentViewport = cacheable ? { width, height } : undefined
```

https://github.com/vitest-dev/vitest/blob/7a825db43e2beca0b219d2eadaec334cb81af0c7/packages/browser/src/client/orchestrator.ts#L626-L651

参考:

- [Vitest 5 | Vitest](https://vitest.dev/blog/vitest-5#performance-improvements)
- [Vitest 5.0.0-beta.7 リリースノート | GitHub](https://github.com/vitest-dev/vitest/releases/tag/v5.0.0-beta.7)

## まとめ

Browser Mode は、Playwright で起動した本物のブラウザの中で、テストファイルごとに iframe を作ってテストを動かしていました。
中身を読んでみると、テストを集めて実行する部分は5日目の forks と同じコードで、テストファイルの読み込みはブラウザが Vite から直接取ってきていて、撮影などブラウザの外の操作はメインプロセスに任せていることがわかりました。

スライドを作ったときは理解しきれていなかった Vitest 5 の改善も、この流れに当てはめると、ランタイムの読み込み、起動、テストファイルごとの往復と、Browser Mode で時間がかかっていたところを削っていました。
もちろん撮影方法の変更もありますが、Vitest 5 の改善のおかげもあり、VRT の実行は 4分21秒から 1分51秒になり、PR 作成後の待ち時間も改善されたと思います。

ViteConf 2026 や、Vue Fes Japan 2026 の keynote で Evan You が話していたように、フィードバックが速いと、人もエージェントも検証を回しやすくなるので、この改善は素晴らしいですね。

https://www.youtube.com/watch?v=PfyIEgLzNYI&t=554s
