---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 20日目]vp pack の中身、tsdown ってなんだ？"
tags: ["voidzero", "viteplus", "tsdown"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」20日目の記事です。

![プロダクトマップ上の tsdown の位置](./images/voidzero-vp-pack-tsdown-map.png)

- 18日目で Vite+ の全体、19日目で Vite Task を見たので、今日は `vp pack` と、その中身の tsdown
- 自分はデザインシステムのライブラリビルドを `vp build`(Library Mode)から `vp pack` に移した(https://slide.burio16.com/vite-plus-retro-v2/)

## vp pack ってなに？

- `vp build` はアプリ用、`vp pack` はライブラリと単体の実行ファイル用
- 設定は `vite.config.ts` の `pack` ブロックに書く。`tsdown.config.ts` は Vite+ では推奨しない
- 中身は tsdown。手元の vite-plus 1.9.0 は tsdown 0.23.8 を同梱している(`vp toolchain tsdown`)
- 出典: https://viteplus.dev/guide/pack

## tsdown ってなんだ？

### どこから来た？

- 2024-03-08 に Kevin Deng(sxzz)さんの個人リポジトリ `sxzz/tsdown` として始まる([feat: init](https://github.com/rolldown/tsdown/commit/dac30f0c8a03934059fc16f89e624a1d2b9b52e0))
- 2025-04-15 に `rolldown/tsdown` へ移る([chore: update repo url](https://github.com/rolldown/tsdown/commit/421ebbd10e91e6fc1d015a7c0a79251ecaf61ae2))
- 同じ日に LICENSE の著作権者が Kevin Deng さんから「VoidZero Inc. & Contributors」に変わる([chore: change license owner](https://github.com/rolldown/tsdown/commit/26472aca007361b0efc4ea21ee129a5ab4e54586))
- 2025-04-17 に v0.8.0 を latest で公開([release v0.8.0](https://github.com/rolldown/tsdown/commit/716548e98512a4f54652f510b1107988e0064007))。同じ日に今のロゴが入る([#98](https://github.com/rolldown/tsdown/commit/6c1c5a23f483f3e16b8695a4086d7410c187a00b))
- ドキュメントのトップに「Brought to you by VoidZero」
- 今は Vite+ に同梱されて `vp pack` の中身になっている
- 要確認: sxzz さんが VoidZero の社員かどうか(voidzero-dev org の公開メンバーにはいない)

### 何をしてくれる？

- 型定義(`dts`)、複数の出力フォーマット、watch、単体の実行ファイル(`exe`)、CSS
- Rolldown の上に作られている(3日目)。Oxc とのつながりは次の節で(7日目)
- 要確認: tsup との関係(`tsdown migrate` で tsup から移せる?)

## 型定義はどうやって作っている？

- `dts` を有効にすると、tsdown が型定義を作る道具を選ぶ
  - プロジェクトの typescript
  - tsconfig で `isolatedDeclarations` が有効なら Oxc
  - typescript が入っていなければ tsrs(experimental)。`dts: { generator: 'tsrs' }` で明示もできる(16・17日目)
- 出典: https://viteplus.dev/guide/pack#declaration-files

### さわってみる

- 題材は tsdown 自身。tsconfig が `isolatedDeclarations: true` なので、コードを変えずに3つを比べられる
- tsdown は自分を tsdown でビルドしている(`tsdown.config.ts` で `dts: true`)。`src` の `.ts` は67ファイル
- 3つで型定義を作って、時間と出力を比べる
- 要確認: どのコミットで測るか(手元の clone は 0.23.10、Vite+ 同梱は 0.23.8)。CLI から道具を切り替えられるか

## Library Mode から移した話

- スライドの Before/After
  - gzip ESM 117KB → 36KB、gzip CJS 102KB → 36KB、ビルド 約1.59s → 約1.0s(4月時点)
  - `dts: true` だけで型定義が出るので `vite-plugin-dts` がいらなくなった
- 注意書き: `minify` や `deps.alwaysBundle` などの設定も一緒に変えているので、サイズが減った分が全部 tsdown の効果ではない

## まとめ
