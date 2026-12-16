---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 17日目]tsrs はどのくらいすごいのか計測してみる"
tags: ["voidzero", "oxc", "typescript", "tsrs"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」17日目の記事です。

- 16日目で tsrs が何かを見たので、今日は実際にさわって、どのくらい速いのかを測る
- 9日目は Oxlint の type-aware linting として tsgolint と比べた(tacos で約2倍速く、メモリ約半分)
- 今日は `tsc` の代わりとして、型チェックそのものを測る

![プロダクトマップ上の Type Checker の位置](./images/voidzero-tsrs-benchmark-map.png)

## 公式のベンチ

- bench/RESULTS.md(https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/bench/RESULTS.md)
  - 2026-10-28 計測、Apple M3 Max(14コア・36GB)、TypeScript 7.1 beta と tsrs 0.20.1 / tsrs 0.20.1 `--fast`
  - 19 プロジェクト(vscode、webpack、mui-docs、next など)
  - 時間: tsrs で 1.8〜4.2倍、`--fast` で 1.7〜6.6倍速い
  - メモリ: どちらも約2倍少ない。`--fast` のほうがメモリが多いプロジェクトもある
- 測り方: `-p <project> --noEmit --incremental false --pretty false`、hyperfine で中央値(bench/README.md)
  - `--checkers` は渡さず、それぞれのデフォルトに任せている
- ほかの数字
  - Owner の monorepo(約37,000ファイル): tsgo 7.0.2 の 61.4秒・36.0GiB が、tsrs 0.14.0 で 8.75秒・6.1GiB(どちらも4チェッカー)。公開されていないコードなので、再現はできない(https://building.owner.com/tsrs)
  - Cloudflare: TypeScript 7.0 と同じ数のワーカーで、最大8倍速く、メモリ約70%減(https://blog.cloudflare.com/typescript-rust-port/)

## つかってみる

### 入れて動かす

- `pnpm add -D tsrs` → `pnpm exec tsrs --noEmit` で、9日目の tacos を型チェック
- `--fast` を付けると、チェッカーの数をマシンに合わせて決めたり、キャッシュを増やしたりする。`tsrs` コマンドではデフォルトでオフ(README の Fast mode)
- `tsrs --init` は未対応なので、tsconfig.json は手で作る(typechecker のドキュメント)

### 測ってみる

- TypeScript 7.0.2(今の `npm i typescript`、Go の `tsc`)と、tsrs 7.1.0-rc.4(デフォルト / `--fast`)の時間とメモリを、1つのプロジェクトで比べる
- 測り方は公開ベンチにそろえる: `-p <project> --noEmit --incremental false --pretty false`、hyperfine、メモリは最大 RSS
- 環境は9日目と同じマシン: Apple M4(10コア)、メモリ 16GB、macOS 27.0.1、Node.js 26.14.0
- 対象(要確認)
  - tacos(9日目と同じ、75ファイル)。数十 ms で終わって差が見えないかも
  - 見えなければ、公開ベンチの projects.json から1つ(vscode か webpack)。16GB で動くか

## エディタに入れる

- VS Code の TypeScript Native Preview 拡張で、`"js/ts.experimental.useTsgo": true` と `"js/ts.tsdk.path": "./node_modules/tsrs/tsdk"` を設定する(typechecker のドキュメント)
  - macOS と Linux のみ。ほかのエディタは LSP.md
- 読む: https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/docs/LSP.md(未読)

## なぜ速いのか

- 最初の Rust 版は、速いけどメモリは多かった → エージェントにメモリを減らす変更を重ねさせた(Owner のブログ)
- Owner のブログの表から、効いたものを3つくらい拾う
  - lazy members: TypeScript は 1,570万個のメンバーのシンボルを作っていたが、読まれたのは 295万個だけ → 必要になってから作る
  - pointer compression: Symbol を小さくする。1,280万個あるので 489MB 減る
  - 型チェックが終わったファイルのメモリを先に解放する
  - work stealing: 手が空いたチェッカーが、ほかのチェッカーの仕事をもらう
- 変更を入れる基準: 1スレッドの命令数が1%減る・時間が2%減る・最大メモリが5%減る のどれか、しかも出力はバイト単位で同じ(AGENTS.md)
- 8日目の「Rust だとなぜ速いのか」の GC・メモリ配置の話とつなげる
- 読む: https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/notes/lazy-members.md 、https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/notes/mem-pointer-compression.md 、https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/notes/mem-free-leaf-files.md 、https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/notes/perf-checker-stealing.md 、https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/AGENTS.md(未読)

## まとめ
