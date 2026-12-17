---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 16日目]tsrs ってなに？"
tags: ["voidzero", "oxc", "typescript", "tsrs"]
published: true
publishedAt: "2026-12-16T18:10:09+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」16日目の記事です。

9日目で、Oxlint の type-aware linting のバックエンドとして tsrs をさわったと思います。
手元の計測では tsgolint の約2倍速く、メモリも約半分と、かなり優秀だった印象です。
今日はそんな tsrs がなんなのか、なぜ・どうやって作られたのか、いまどうなっているのかを見ていきたいと思います。

![プロダクトマップ上の Type Checker の位置](./images/voidzero-what-is-tsrs-map.png)

## tsrs ってなんだ？

tsrs は、TypeScript 7 のコンパイラと言語サーバーを Rust に移植したものです。
本家 TypeScript とまったく同じ結果を出しつつ、より速い型チェックと少ないメモリ使用量を目指しています([README](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/README.md?plain=1#L6-L7))。
README では、そのまま置き換えて使える「drop-in replacement」とされています。

TypeScript のコンパイラは、6.x までは TypeScript 自身で書かれていました。
それが TypeScript 7 で Go に移植され([TypeScript のブログ](https://devblogs.microsoft.com/typescript/typescript-native-port/))、14日目で見たように、今 `npm i typescript` で入る 7.0.2 も Go 版です。
tsrs は、この Go 版をさらに Rust に移植したものです([PORTING.md](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/docs/PORTING.md?plain=1#L3-L5))。

中身は、以下のようになっています。

| 中身                       | 使い方                                                                             |
| -------------------------- | ---------------------------------------------------------------------------------- |
| `tsc` と同じコマンドライン | `tsrs --noEmit` のように使う。型チェック、JS と d.ts の出力、`--build`、watch など |
| 言語サーバー               | `tsrs --lsp`。エディタの補完やエラー表示に使う                                     |
| `tsrs-lint`                | Oxlint の type-aware linting のバックエンド。9日目で比べた tsgolint の代わりになる |
| `@tsrs/wasm`               | WebAssembly 版。Node.js やブラウザの中で動かせる                                   |

コマンドラインと言語サーバーは [PORTING.md](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/docs/PORTING.md?plain=1#L5-L9)、`tsrs-lint` と `@tsrs/wasm` は README([tsrs-lint](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/README.md?plain=1#L82-L84)、[@tsrs/wasm](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/README.md?plain=1#L101-L102))に書かれています。

執筆時点の最新は `7.1.0-rc.4` で、移植元は TypeScript 7.1 RC(`7.1.1-rc`)です。

## なんで作られた？

tsrs は、VoidZero が一から作ったものではありません。
もとは Owner.com の Max Schwenk さんが、自社の課題を解決するために作ったものです([Owner のブログ](https://building.owner.com/tsrs))。

Owner では、コーディングエージェントが自分の作業をすぐに確かめられるように、lint・型チェック・フォーマットをどこでも動かせる必要がありました。
ところが、約37,000ファイルあるバックエンドを TypeScript 7.0 で型チェックすると、1スレッドで 19GiB のメモリと 80秒かかっていました。
Oxlint の type-aware linting に使う tsgolint も中で別の型チェッカーを動かすので、一緒に動かすとメモリは倍になります。
言語サーバーや開発サーバーも足すと 50GiB を超え、36GiB の MacBook では、エージェントをいくつか並べて動かすだけでマシンが固まるおそれがあったそうです。

クラウドのサンドボックスに逃がす、エージェントに順番に動くようお願いする、tsconfig を分ける、Go 版の TypeScript にメモリを減らす PR を出す、なども試したものの、根本的な解決にはならなかったようです。
そこで出てきたのが、TypeScript のコンパイラを丸ごと Rust に移植するという選択肢です。

### なぜ Rust？

Owner のブログでは、Go 版のメモリの大部分は、GC が管理するヒープにある大量の小さいオブジェクトだと書かれています。
Rust ならオブジェクトの大きさと寿命を自分で決められるので、メモリを減らせる見込みがありました。
8日目で見た、GC を使わない所有権の仕組みの話ですね。

[Cloudflare のブログ](https://blog.cloudflare.com/typescript-rust-port/)では、もう1つの理由として WebAssembly が挙げられています。
Go のプログラムを Wasm にすると、Go の GC も一緒に入れることになります。
Rust ならその必要がないので、メモリを少なく保ったまま、Cloudflare Workers のサンドボックスやブラウザの中で開発環境を丸ごと動かせる、という話です。

## どうやって作られた？

2026年9月30日、Max さんは「Claude Opus 5.5 なら、TypeScript のコンパイラを Rust に一発で移植できるのでは？」と思いつきます。
同じ年に Bun が Zig から Rust に移植されていたことも、頭にあったようです([Owner のブログ](https://building.owner.com/tsrs))。

驚くのは、本人が「I wrote zero code. Not "barely any". Zero.」と書いていることです。
コードは Claude がすべて書いていて、Max さんは「Go 版を忠実に Rust に移植して」と頼み、そのためのルールを決めています([Owner のブログ](https://building.owner.com/tsrs))。

- **Same everything**: Go 版と同じアルゴリズム、同じ関数の分け方、同じ処理の順番、同じエラーメッセージにする。作り直しはしない
  - PORTING.md では、「改善」はバグとして扱うとまで書かれています([PORTING.md](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/docs/PORTING.md?plain=1#L11-L14))
- **Go のパッケージ1つに Rust の crate を1つ**: 先に関数の形だけを決めて中身は仮にしておき、エージェントが別々の worktree で並んで作業できるようにする
- **テストを仕様にする**: TypeScript チームが Go 移植のときに残した 15,197件の conformance テストを、そのまま正解として使う

20個以上のサブエージェントを並べて一晩動かすと、朝には動く型チェッカーができていたそうです。
最初に動かしたとき、エラーの出力が TypeScript とバイト単位で一致したのは 78% でした。
残りのほとんどは、型を文字列にする部分(type printer)がまだなかっただけで、それを足すと、比べたエラーの出力 13,462件のうち4件以外、99.97% が一致しました。
ちなみに、この最初の Rust 版は Go 版より速かったものの、メモリはむしろ多く使っていました。そこからどうメモリを減らしたかは、17日目で見ます。

とはいえ、速いのは「エラーを出さなくなったから」かもしれません。
そこで、TypeScript のテストを CI で TypeScript と tsrs の両方に流してエラーや型を比べたり、わざとエラーを入れたプロジェクトでちゃんとエラーになるかを確かめたりと、壊れたら気づける仕組みをたくさん用意しています。
Owner の社内コードでも、ビルドのたびに tsgo と tsrs の両方で型チェックして、何万回動かしても結果は食い違わなかったそうです。
それでも本人は、「同じ結果になる証明はまだない。あるのは、壊れたら気づくための方法がたくさんあることだけ」と書いています。

## いまどうなっている？

2026年10月からは、Cloudflare と VoidZero が Max さんと一緒に tsrs を開発しています([Cloudflare のブログ](https://blog.cloudflare.com/typescript-rust-port/))。
1日目で見たように、VoidZero は 2026年6月に Cloudflare に参加しています。
リポジトリも oxc-project/tsrs に移り、Oxc の一部として育てられています([Oxc のドキュメント](https://github.com/oxc-project/website/blob/06fc237de0b1cf0bd2b62f33f039cd01aa445f45/src/docs/guide/usage/typechecker.md?plain=1#L13))。
Owner のブログによると、公開から23日で npm の週間ダウンロード数が500万に届いたそうです。

ここで大事なのは、TypeScript のフォークではないということです。
Cloudflare のブログでは、言語の設計と方向性は TypeScript チームが決めるもので、tsrs はそれに厳密に従う、と書かれています。
実際に TypeScript チームと協力して進めていて、TypeScript 7.1 beta は 7.0 より最大2.5倍速くなりましたが、その最適化の一部は tsrs から取り込まれたものだそうです([Cloudflare のブログ](https://blog.cloudflare.com/typescript-rust-port/))。
今後も、性能の改善を見つけたら TypeScript の Go 版に返していくとしています。

Oxlint との組み合わせも進んでいます。
Oxlint 1.92.0 以降では、tsrs を入れておくだけで、type-aware linting に tsrs が使われます([Oxc のドキュメント](https://github.com/oxc-project/website/blob/06fc237de0b1cf0bd2b62f33f039cd01aa445f45/src/docs/guide/usage/typechecker.md?plain=1#L47))。
9日目では環境変数 `OXLINT_TSGOLINT_PATH` で切り替えていましたが、今はその必要もありません。
`--type-check` を付ければ、Oxlint が lint するファイルの型エラーもまとめて出せます。

まだ正式版ではなく、TypeScript 7.1 に対して 100% の互換性で安定版を出すことを目指しています([README](https://github.com/oxc-project/tsrs/blob/fd68df6ab5f767989240d66581fd70ce6de4279b/README.md?plain=1#L28))。

## まとめ

tsrs は、TypeScript 7 のコンパイラと言語サーバーを Rust に移植したもので、もとは Owner.com が、エージェントを動かすときのメモリ不足を解決するために作ったものでした。
コードは Claude がすべて書いていて、「Same everything」のルールと TypeScript 自身のテストで、TypeScript と同じ結果になるように作られているというのもAI時代ゆえの成果物な気もしました。
今は Cloudflare と VoidZero が引き取り、TypeScript チームと協力しながら Oxc の一部として開発が進んでいます。

型チェックのメモリまわりに課題があることは知っていましたが、Rust にするとここまで良くできるのかと驚きました。
しかも、最初の Rust 版はむしろメモリを多く使っていて、Rust だからこそ打てる手を1つずつ重ねて減らしていったようです。

あと、VoidZero が Owner のこのプロジェクトにどう気づいて、興味を持ったのかも知りたくなりました。
Owner のブログには、「Rust の開発ツールを本業でメンテナンスしている人たちに任せたかった」という Max さん側の理由は書かれていましたが、VoidZero 側の話は見つけられませんでした。
ちなみに、エージェントに良い Rust の書き方を学ばせるときには Oxc や Rolldown のコードを読ませていたそうで、引き取られる前から、コードの上では Oxc を参考にしていたというのも面白いですね。
