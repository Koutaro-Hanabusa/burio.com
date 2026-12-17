---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 17日目]tsrs はどのくらいすごいのか計測してみる"
tags: ["voidzero", "oxc", "typescript", "tsrs"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」17日目の記事です。

16日目では、tsrs が何なのか、なぜ・どうやって作られたのかを見ました。
今日は、実際にどのくらい速く、どのくらいメモリが少ないのかを測ってみます。
9日目では Oxlint の type-aware linting のバックエンドとして tsgolint と比べましたが、今日は `tsc` の代わりとして、型チェックそのものを測ります。

また16日目で、最初の Rust 版は Go 版より速かったものの、メモリはむしろ多く使っていた、と書きました。
そこからどうやってメモリを減らしたのかも、後半で見ていきます。

先に結果を書くと、手元の計測では、移植元の TypeScript 7.1 RC と比べて tsrs は約2.2〜2.4倍速く、メモリは約1.7〜2.0倍少なくなりました。

![プロダクトマップ上の Type Checker の位置](./images/voidzero-tsrs-benchmark-map.png)

## 公式のベンチ

まずは、tsrs のリポジトリにある公式のベンチを見てみます([bench/RESULTS.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/bench/RESULTS.md?plain=1#L5-L7))。

- 2026年10月28日に計測
- Apple M3 Max(14コア・36GB)
- TypeScript 7.1 beta と、tsrs 0.20.1(デフォルト / `--fast`)
- vscode、webpack、next など19のプロジェクト
- コマンドは `-p <project> --noEmit --incremental false --pretty false`
- hyperfine で10回(TypeScript は5回)測った中央値

19のプロジェクトの結果を、TypeScript 7.1 beta と比べてまとめると次のとおりです([同](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/bench/RESULTS.md?plain=1#L15-L61))。

|        | tsrs               | tsrs --fast        |
| ------ | ------------------ | ------------------ |
| 時間   | 1.77〜4.17倍速い   | 1.71〜6.62倍速い   |
| メモリ | 1.81〜2.64倍少ない | 1.70〜2.75倍少ない |

`--fast` を付けるとさらに速くなりますが、メモリは19のうち13のプロジェクトで、デフォルトより多くなっています。
また、小さいプロジェクトほど差が縮んでいて、いちばん小さい Compiler では、tsrs も `--fast` も1.7倍ほどの差でした。
どのプロジェクトでも、TypeScript と tsrs、tsrs `--fast` のエラーの出力(ファイル・位置・コード)は同じだったそうです([同](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/bench/RESULTS.md?plain=1#L65))。

ほかにも、いくつか数字が出ています。

- 16日目で見た Owner の社内コード([Owner のブログ](https://building.owner.com/tsrs))
  - リード文には「80秒が7秒になった」とあります。ただ、80秒は TypeScript 7.0 を1スレッドで動かしたとき、7秒は CI での数字なので、条件は同じではありません
  - 同じ4チェッカーでそろえた表では、TypeScript 7.0.2 で 61.4秒・36.0GiB だったものが、tsrs 0.14.0 で 8.75秒・6.1GiB になっています
  - 公開されていないコードなので、手元では再現できません
- [Cloudflare のブログ](https://blog.cloudflare.com/typescript-rust-port/)では、TypeScript 7.0 と同じ数のワーカーで比べて、最大8倍速く、メモリは約70%少ないとされています

## 測ってみる

### 計測環境

- Apple M4(10コア)、メモリ 16GB、macOS 27.0.1、Node.js 26.15.0
- TypeScript 7.0.2(今 `npm i typescript` で入るもの)、TypeScript 7.1.1-rc、tsrs 7.1.0-rc.4(デフォルト / `--fast`)
- コマンドは公式のベンチと同じ `-p <project> --noEmit --incremental false --pretty false`
- hyperfine 2.0.0 で、warmup 2回・本計測10回。時間は中央値と最小〜最大、メモリは最大 RSS の中央値
- node の起動時間を含めないように、3つともネイティブのバイナリを直接実行

tsrs の版は、公式のベンチの 0.20.1 とは番号の付け方が変わり、今は `7.1.0-rc.x` という番号で出ています(移植元は TypeScript 7.1 RC です)。

tsrs は TypeScript 7.1 RC の移植なので、7.0.2 とだけ比べると、7.0 から 7.1 で速くなった分も混ざってしまいます。
そこで、移植元と同じ TypeScript 7.1.1-rc も並べて、Rust にした分を分けて見られるようにしました。
なお、公式のベンチのようにほかのプロセスが落ち着くのを待つことはしていないので、条件はそこまでそろっていません。

3つは同じディレクトリに入れて(TypeScript の2つの版は npm のエイリアスで分けています)、ネイティブのバイナリのパスを変数にしました。
TypeScript は2つの版が入るので、どちらが `node_modules` の直下に来るかは入れ方で変わります(手元では 7.0.2 が直下でした)。

```sh
npm i ts70@npm:typescript@7.0.2 ts71@npm:typescript@7.1.1-rc tsrs@7.1.0-rc.4
tsc70=node_modules/@typescript/typescript-darwin-arm64/lib/tsc
tsc71=node_modules/ts71/node_modules/@typescript/typescript-darwin-arm64/lib/tsc
tsrs=node_modules/@tsrs/darwin-arm64/tsrs
```

計測には、次のコマンドを使いました。

```sh
args="--noEmit --incremental false --pretty false"
hyperfine --ignore-failure=1,2 --warmup 2 --runs 10 --export-json result.json \
  -n "TypeScript 7.0.2" "$tsc70 -p $project $args" \
  -n "TypeScript 7.1.1-rc" "$tsc71 -p $project $args" \
  -n "tsrs" "$tsrs -p $project $args" \
  -n "tsrs --fast" "$tsrs -p $project $args --fast"
```

型エラーがあると終了コードが1か2になるので、`--ignore-failure=1,2` で失敗として扱わないようにしています。
表の数字は、書き出した JSON の `measurements` にある1回ごとの時間と最大 RSS から計算しました。

### tacos

まずは9日目と同じ tacos のうち、Web のフロントエンドの `apps/web` を測りました。
型定義も含めて約770ファイル・約30万行で、型エラーはありません。

| コンパイラ          | 時間   | 最小〜最大   | メモリ  |
| ------------------- | ------ | ------------ | ------- |
| TypeScript 7.0.2    | 151 ms | 141〜160 ms | 337 MiB |
| TypeScript 7.1.1-rc | 110 ms | 104〜120 ms | 200 MiB |
| tsrs                | 51 ms  | 50〜56 ms   | 117 MiB |
| tsrs --fast         | 46 ms  | 45〜48 ms   | 114 MiB |

移植元の 7.1 RC と比べると、tsrs は約2.2倍速く、メモリは約1.7倍少なくなりました。
一方で、`--fast` はデフォルトより約5ms(約1割)速いだけでした。
`--fast` では、チェックするファイルが少ないとチェッカーの数を減らす(最低4つ)ので([USAGE.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/USAGE.md?plain=1#L114-L117))、このくらいの規模だとチェッカーの数はデフォルトの4つとあまり変わらず、残りの差はキャッシュなどの分なのかなと思います。
公式のベンチで、小さいプロジェクトほど `--fast` とデフォルトの差が縮んでいたのと同じですね。

### webpack

もう少し大きいものとして、公式のベンチにもある webpack を、同じコミット(`b54c5e2`)と同じ手順で用意して測りました([projects.json](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/bench/projects.json#L34-L39))。
型定義も含めて約1,600ファイル・約66万行です。

| コンパイラ          | 時間   | 最小〜最大     | メモリ    |
| ------------------- | ------ | -------------- | --------- |
| TypeScript 7.0.2    | 937 ms | 885〜1,206 ms | 1,192 MiB |
| TypeScript 7.1.1-rc | 558 ms | 536〜577 ms   | 678 MiB   |
| tsrs                | 229 ms | 226〜244 ms   | 347 MiB   |
| tsrs --fast         | 167 ms | 161〜171 ms   | 399 MiB   |

7.0.2 は1回だけ 1,206ms かかった回があり、幅が大きくなっています。

7.1 RC と比べると、tsrs は約2.4倍速く、メモリは約2.0倍少なくなりました。
`--fast` は約3.3倍速いですが、メモリはデフォルトより多く、7.1 RC の約1.7倍少ないにとどまります。
速くなる代わりにメモリが増えるのは、公式のベンチと同じ傾向です。

公式のベンチの webpack(2.60倍・4.69倍速い)と比べると、とくに `--fast` の伸びが小さめです。
tsrs の版(0.20.1 と 7.1.0-rc.4)が違うのに加えて、公式の M3 Max は14コア、手元の M4 は10コアなので、`--fast` で増やせるチェッカーの数の差が出ているのかなと思います。

また webpack には型エラーがあり、TypeScript 7.1 RC と tsrs、tsrs `--fast` はどれも839件でした。
出力を比べてみると、3つとも順番まで含めてまったく同じです。
16日目で見た「本家と同じ結果を出す」が、ここではちゃんと守られていました。
ちなみに 7.0.2 は848件で、7.0 と 7.1 の違いで結果が少し変わっています。

### 7.0.2 から見ると

今 `npm i typescript` で入る 7.0.2 から tsrs に変えると、webpack では約4.1倍速く、メモリは約3.4倍少なくなります。
ただ、そのうち 7.0.2 から 7.1 RC にするだけで約1.7倍速くなっているので、Rust にした分は残りの約2.4倍です。
16日目で見たように、7.1 の最適化の一部は tsrs から取り込まれたものなので、TypeScript を使い続けるだけでも、その恩恵は受けられます。

## なぜ速く、軽いのか

16日目で書いたとおり、最初の Rust 版はメモリをむしろ多く使っていました。
Owner のブログによると、そこから Claude に Rust でメモリを減らすよくある方法を挙げさせて、方法ごとにサブエージェントを立てて試させたそうです。
今のリポジトリでも、性能やメモリの変更では、先に notes で同じことを試していないかを探し、命令数とピークメモリの変更前後の数字を付けるルールになっています([AGENTS.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/AGENTS.md?plain=1#L45-L61))。

試したことは notes に残っているので、そのうちいくつかを、デフォルトでも効いているもの、`--fast` で足されるもの、TypeScript 本体にも入ったもの、に分けて見ていきます。

### デフォルトでも効いているもの

#### pointer compression

ポインタは普通8バイトのアドレスですが、tsrs は最初に大きなメモリの塊を1つ確保して、その中にオブジェクトを置いています。
そのため、ポインタは「塊の先頭からどのくらい離れているか」だけを持てばよく、4バイトで足ります。
Owner のブログでは、これでピークメモリが14〜15%減り、代わりに CPU の仕事が約6%増えたとされています。
たとえば Symbol は1つ40バイトから32バイトになり、1,281万個で 489MB から 391MB に減っています([notes](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/mem-pointer-compression.md?plain=1#L201-L203))。
今は Unix では自動で有効です([同](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/mem-pointer-compression.md?plain=1#L6-L7))。

8日目で見たように、Rust には GC がなく、メモリをどう置くかを自分で決められます。
オブジェクトを全部1つの塊に置く、という前提があるからこそできる工夫です。

#### チェックが終わったファイルを捨てる

`--noEmit` で1回だけ型チェックするときは、チェックが終わったファイルの構文木などを、その場で捨てています。
ただし全部ではなく、パスに `.test.` や `/__tests__/`、`.stories.` などが入っていて、どこからも import されないファイルだけです。
vscode では2,289ファイル・321MB 分を捨てられて、ピークメモリが11〜14%減ったそうです([notes](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/mem-free-leaf-files.md?plain=1#L10-L13))。
0.20.0 で一度 `--fast` のほうに移りましたが、今はデフォルトでも有効になっています([同](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/mem-free-leaf-files.md?plain=1#L3-L5))。

#### ビルドの最適化とメモリの確保の仕方

ここまでの2つはメモリの話でしたが、デフォルトの4チェッカーでも 7.1 RC より2倍以上速かったので、速さのほうでデフォルトでも効いているものも探してみました。
tsrs のドキュメントには、ビルドの最適化やメモリの置き方の工夫は、デフォルトでも `--fast` でも有効だと書かれています([RUST.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/RUST.md?plain=1#L159-L162))。

- **PGO と fat LTO**: PGO は実際にコードを動かして取ったプロファイルをもとにコンパイラに最適化させる方法で、fat LTO はリンクのときにクレートをまたいでまとめて最適化する方法です。tsrs 同士で比べて、CPU 時間が7〜14%、命令数が13〜14%減ったとされています([notes](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/perf-pgo.md?plain=1#L3-L4))
- **mimalloc**: メモリを確保する仕組み(アロケータ)を、標準のものから mimalloc に替えています([RUST.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/RUST.md?plain=1#L171))
- **スレッドごとのアリーナ**: オブジェクトは、pointer compression で見た1つの大きな塊の中に、スレッドごとの置き場(アリーナ)を作って置いています。確実に使われなくなったもの以外は、1つずつ解放しません([RUST.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/RUST.md?plain=1#L172))。Go 版と違って、GC が後から片付ける仕事もありません

ただ、PGO の数字は tsrs 同士で比べたもので、7.1 RC との2倍以上の差のうち、どれがどのくらい効いているかの内訳までは追えませんでした。
16日目で書いたように、最初の Rust 版の時点で Go 版より速かったので、Rust に書き換えたこと自体の効果も大きいのだと思います。

### `--fast` で足されるもの

`--fast` を付けると、主に次のところが変わります([USAGE.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/USAGE.md?plain=1#L41-L52))。

- **チェッカーの数**: デフォルトは TypeScript と同じ4つ。`--fast` では CPU とプロジェクトの大きさに合わせて、最大32まで増やします
- **work stealing**: TypeScript はファイルを最初にチェッカーへ配ったら、そのまま全部終わるのを待つので、いちばん遅いチェッカーが全体の時間を決めてしまいます。`--fast` では、手が空いたチェッカーが、ほかのチェッカーのまだ始めていないファイルをもらいます([notes](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/perf-checker-stealing.md?plain=1#L8-L19))
- **キャッシュなど**: キャッシュを増やしたり、`keyof` の mapped type のメンバーを必要になってから作ったりします

これをデフォルトにしない理由も書かれています([USAGE.md](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/docs/USAGE.md?plain=1#L68-L74))。
チェックの順番が変わるので、エラーが増えたり減ったり、終了コードが変わったりすることがあるからです。
また、チェッカーとキャッシュが増えるぶん、メモリの節約が打ち消されることもあるとされています。
webpack で `--fast` のほうがメモリが多かったのは、これですね。

### TypeScript 本体にも入ったもの

#### lazy members

Owner の社内コードでは、TypeScript はジェネリックな型のメンバーのシンボルを1,570万個作っていたのに、実際に読まれたのは295万個だけだったそうです(Owner のブログ)。
たとえば ORM の型で `user.id` しか使わなくても、ほかの何百ものプロパティまで作っていた、ということです。
そこで、メンバーは必要になったときに作るようにしました。

この考え方は、もともと Max さんが Rust に移植する前に、TypeScript 本体へ出していた PR([#64475](https://github.com/microsoft/TypeScript/pull/64475)、9月27日)のものです。
tsrs では、それを Rust に持ち込んで使っていました。
その後 TypeScript チームの Jake Bailey さんが、#64475 などに続く3回目の試みとして作り直し([#64765](https://github.com/microsoft/TypeScript/pull/64765))、それをもとにした Anders Hejlsberg さんの [#64915](https://github.com/microsoft/TypeScript/pull/64915) が TypeScript 本体に入りました。
今は tsrs も、デフォルトでその TypeScript のコードをそのまま使っています([notes](https://github.com/oxc-project/tsrs/blob/64069089a91403a21f5e40e246a00acb9f03ef57/notes/lazy-members.md?plain=1#L5-L9))。
tsrs と TypeScript の間で、アイデアが行き来している様子が見えて面白いですね。
#64915 は 7.1 の開発中に入ったものなので、7.0.2 から 7.1 RC で速く、軽くなった分にも、これが効いていそうです。

## まとめ

手元の計測では、tsrs は移植元の TypeScript 7.1 RC と比べて2倍以上速く、メモリは1.7〜2倍ほど少なくなりました。公式のベンチと比べると、速さは範囲の下のほうで、メモリは tacos で公式の範囲を少し下回りました。
`--fast` を付けるとさらに速くなりますが、メモリが増えることがあり、エラーが変わる可能性もあるので、デフォルトではオフになっています。
また、今 `npm i typescript` で入る 7.0.2 と比べると、7.1 にするだけでもかなり速くなっていて、Rust にした分はそこからさらに2倍以上、という見え方でした。

使い分けとしては、エラーの結果を TypeScript とそろえたい CI ではデフォルト、手元で速く回したいときは `--fast`、というのがよさそうです。
ただ、tsrs はまだ正式版ではないので、まずは手元で `tsc` と並べて試してみるくらいから始めるのがいいと思います。

とくに軽さは、Rust に書き換えただけで出たものではなく、pointer compression やファイルを捨てる工夫のように、メモリの置き方を自分で決められる Rust だからこそできる工夫を積み重ねた結果でした。
速さのほうは、PGO などのビルドの最適化も効いているものの、内訳までは追えなかったので、ここは引き続き見ていきたいです。
