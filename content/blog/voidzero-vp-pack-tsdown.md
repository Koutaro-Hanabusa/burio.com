---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 20日目]vp pack の中身、tsdown ってなんだ？"
tags: ["voidzero", "viteplus", "tsdown"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」20日目の記事です。

![プロダクトマップ上の tsdown の位置](./images/voidzero-vp-pack-tsdown-map.png)

Vite+ を使う前はデザインシステムを Vite のライブラリモードでビルドしていました。そして Vite+ を導入して少しの間も `vp build`(Library Mode)を使っていました。
ですが、ドキュメントをみると、ライブラリ用のコマンド `vp pack` が用意されていました。
そこでこの記事では、vp pack の中身の tsdown がどこから来たのかと、型定義を作る4つのツールを実際に測った結果を見ていきます。

## vp pack ってなに？

`vp build` はアプリ用、`vp pack` はライブラリと単体の実行ファイル用として記載されています([Pack](https://viteplus.dev/guide/pack))。
設定は lint や fmt たちと同じように `vite.config.ts` の `pack` ブロックに書くことができます。
たとえば今回の計測では、こう書いています。

```ts
import { defineConfig } from "vite-plus";

export default defineConfig({
  pack: {
    entry: ["src/index.ts"],
    dts: true,
  },
});
```

pack コマンドの中身は tsdown で、その tsdown は中で Rolldown を使っています。アプリケーション用に最適化されているのが Vite だとしたときに、tsdown はライブラリ用に最適化されているということができます。

## tsdown ってなんだ？

tsdown は、ライブラリを作るためのバンドラーです。
ドキュメントでは「The Elegant Library Bundler」と名乗っています([Introduction](https://tsdown.dev/guide/))。

### どこから来た？

tsdown は、はじめから VoidZero のものだったわけではありません。
2024年3月8日に、Kevin Deng(sxzz)さんの個人リポジトリ `sxzz/tsdown` として始まりました([feat: init](https://github.com/rolldown/tsdown/commit/dac30f0c8a03934059fc16f89e624a1d2b9b52e0))。

それが2025年4月15日に `rolldown/tsdown` へ移り([chore: update repo url](https://github.com/rolldown/tsdown/commit/421ebbd10e91e6fc1d015a7c0a79251ecaf61ae2))、同じ日に LICENSE の著作権者も Kevin Deng さんから「VoidZero Inc. & Contributors」に変わっています([chore: change license owner](https://github.com/rolldown/tsdown/commit/26472aca007361b0efc4ea21ee129a5ab4e54586))。
2日後の4月17日には v0.8.0 が latest として公開され([release v0.8.0](https://github.com/rolldown/tsdown/commit/716548e98512a4f54652f510b1107988e0064007))、今のロゴもこの日に入りました([#98](https://github.com/rolldown/tsdown/commit/6c1c5a23f483f3e16b8695a4086d7410c187a00b))。

今のドキュメントでは「Rolldown の公式プロジェクト」とされていて([Introduction](https://tsdown.dev/guide/))、トップページには「Brought to you by VoidZero」とあります([tsdown.dev](https://tsdown.dev/))。
そして今は Vite+ に同梱されて、`vp pack` の中身になっています。

### 何をしてくれる？

Rolldown はなんにでも使えるバンドラーですが、tsdown はライブラリを作るのに要るものを最初からそろえています([Introduction](https://tsdown.dev/guide/))。
たとえば、型定義(`.d.ts`)の生成、`esm`・`cjs`・`iife`・`umd` での出力、tree shaking、minify、source map です。
単体の実行ファイル(`exe`)や CSS のバンドルも、Vite+ では追加でインストールしなくても使えます([Pack](https://viteplus.dev/guide/pack))。

似たツールに tsup があります。
tsup は esbuild の上に、tsdown は Rolldown の上に作られていて、tsdown は tsup の主なオプションと互換があります([Migrate from tsup](https://tsdown.dev/guide/migrate-from-tsup))。
`npx tsdown-migrate` を実行すれば、tsup の設定から移すこともできます。

このへんは Rolldown が Rollup との互換性をもっているところと似ていますね。

## 型定義はどうやって作っている？

tsdown は、型定義の生成を [rolldown-plugin-dts](https://github.com/sxzz/rolldown-plugin-dts) に任せています([Declaration Files](https://tsdown.dev/options/dts))。
型定義を作るツールは1つではなく、プロジェクトの状態を見て、次の4つから選ばれます。

| ツール | なにか | 選ばれるとき |
| --- | --- | --- |
| Oxc | Oxc の oxc-transform(7日目) | tsconfig で `isolatedDeclarations` が有効 |
| tsc | TypeScript 5・6 のコンパイラ | typescript 5・6 が入っている |
| tsgo | TypeScript 7 のコンパイラ(Go) | typescript 7 が入っている |
| tsrs | TypeScript 7.1 を Rust に移植したもの(16・17日目) | typescript が入っていない(`vp pack` のみ)、または `generator: 'tsrs'` |

Oxc と残りの3つでは、生成方法が違います。
`isolatedDeclarations` は、export するものの型を、そのファイルを見るだけでわかるように書いておくよう求めるオプションです([TSConfig Reference](https://www.typescriptlang.org/tsconfig/#isolatedDeclarations))。
これが守られていれば、Oxc はファイルを1つずつ見て、oxc-transform を使用することで型定義を作れます。
tsc・tsgo・tsrs は、プロジェクト全体を読み込んで、型をチェックしながら型定義を作ります。
tsdown のドキュメントでも、Oxc のほうがとても速いので、速さが大事なら有効にするのがおすすめとされています([Declaration Files](https://tsdown.dev/options/dts))。

tsrs は、typescript が入っていないときに Vite+ が選ぶツールで、`vp lint` と `vp check` のために同梱している tsrs をそのまま使います([#3433](https://github.com/voidzero-dev/vite-plus/pull/3433))。
上流の rolldown-plugin-dts は tsrs を自分からは選ばないので、Vite+ 側で足したデフォルトです([RFC](https://github.com/voidzero-dev/vite-plus/blob/203c3d7be8c5272e4431f71a848d485376055cf0/rfcs/tsdown-native-declarations.md?plain=1#L7-L11))。

### さわってみる

題材には、Gugustinette さんの [bundler-benchmark](https://github.com/Gugustinette/bundler-benchmark) にある `thousand-functions` を使いました。
型を書いた関数のファイルが1000個ある題材です([generate.ts](https://github.com/Gugustinette/bundler-benchmark/blob/fd57519e01a3a31b005678d87e384a0502cedb43/src/generate.ts))。

このベンチは、tsdown のドキュメントの [Benchmark](https://tsdown.dev/advanced/benchmark) からリンクされていて、tsdown と tsup などのバンドラーを比べています。
ドキュメントには、型定義ありのビルドで tsup より最大約8倍速いとありますが、これは2025年6月の結果で([benchmark-results.json](https://github.com/Gugustinette/bundler-benchmark/blob/6b08c97a773f35af2b121570fef46256f2237193/docs/public/results/benchmark-results.json))、最新の11月の結果では約6倍です([同](https://github.com/Gugustinette/bundler-benchmark/blob/fd57519e01a3a31b005678d87e384a0502cedb43/docs/public/results/benchmark-results.json))。
今回はこの題材を借りて、tsdown の中のツールどうしを比べます。

まず、条件を変えたプロジェクトで `vp pack` を動かして、どのツールが選ばれるかを確かめました。

| tsconfig の `isolatedDeclarations` | typescript | `pack.dts` | 選ばれたツール |
| --- | --- | --- | --- |
| `true` | なし | `true` | Oxc |
| 書かない | なし | `true` | tsrs |
| 書かない | 7.1.2 | `{ generator: 'tsrs' }` | tsrs |
| 書かない | 7.1.2 | `true` | tsgo |
| 書かない | 6.0.3 | `true` | tsc |

typescript がないときは、Vite+ が tsrs を選んだことを知らせてくれます。

```text
ℹ Generating declarations with bundled tsrs v7.1.0-rc.5 (experimental) because `typescript` is not installed
ℹ Emit types with tsrs
```

#### 計測環境

- Apple M4(10コア)、メモリ 16GB、macOS 27.0.1、Node.js 26.15.1
- vite-plus 1.11.1(tsdown 0.23.10、tsrs 7.1.0-rc.5)、TypeScript 7.1.2・7.1.1-rc・6.0.3
- hyperfine 2.0.0 で、warmup 2回・本計測10回。時間は `vp pack` 全体の中央値と最小〜最大
- 計測に使ったリポジトリ: https://github.com/Koutaro-Hanabusa/vp-pack-dts-benchmark

tsrs 7.1.0-rc.5 は TypeScript 7.1.1-rc の移植なので、17日目と同じように、tsgo は 7.1.1-rc も並べて、Rust にした分を分けて見られるようにしました。

#### 結果

| ツール | 中央値 | 最小〜最大 | 型定義なしとの差 |
| --- | ---: | ---: | ---: |
| 型定義なし(`dts: false`) | 177ms | 174〜191ms | — |
| Oxc | 573ms | 563〜583ms | +396ms |
| tsrs | 728ms | 692〜824ms | +552ms |
| tsgo(TypeScript 7.1.1-rc) | 796ms | 774〜811ms | +619ms |
| tsgo(TypeScript 7.1.2) | 809ms | 791〜874ms | +633ms |
| tsc(TypeScript 6.0.3) | 1271ms | 1262〜1301ms | +1094ms |

Oxc がいちばん速く、tsrs、tsgo、tsc の順でした。
tsc と比べると、型定義の分は、ネイティブの tsgo で6割ほど、tsrs で半分ほどになっています。
tsrs と tsgo の差は70〜80msほどで、移植元と同じ TypeScript 7.1.1-rc の tsgo と比べても、tsrs のほうが速かったです。
Oxc は `isolatedDeclarations` が前提なので、型チェックしながら作る3つの中で比べると、tsrs がいちばん速い結果でした。

なお、出力された型定義(`index.d.mts`)の sha256 は、どのツールでも同じでした。
ただ、tsrs はまだ experimental な RC で、題材も型の単純な関数1000個なので、実際のライブラリだと差は変わるかもしれません。

## まとめ

tsdown について、歴史だけでなく型の生成の仕方なども理解することができてよかったです。
tsdown が sxzz さんの個人のプロジェクトから始まって、1年ちょっとで VoidZero のものになり、今では Vite+ の中身になっているのは、なかなかのスピード感ですね。
Rolldown が Rollup と互換性をもっているのと同じように、tsup との互換性があるところも思想が一貫していますね。
lint のために入っている tsrs が、そのまま pack の型定義にも使われているのは、統合されたツールチェインならではだなと思いました。
そして [Vue Fes で登壇した時](https://slide.burio16.com/vite-plus-retro-v2/#/1)のものより、かなり改善されている気がするのでデザインシステム側のビルドもいじってみたくなりました。Oxc は export するもの全部にちゃんと型を書いておく必要があるので、使うなら tsrs かなと思っています。
