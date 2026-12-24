---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 25日目]プロダクトマップを描き直す"
tags: ["voidzero", "vite", "rolldown", "vitest", "oxc"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」25日目の記事です。
最終日！！

この記事ではこれまでの記事であつかった内容を整理し、VoidZeroのプロダクトマップを再確認しようと思います。

## 振り返り

[1日目](https://burio16.com/blog/33)では、VoidZero のプロダクトを1つずつ紹介して、マップにまとめました。
ただ、そのときは整理しきれていなかったことや、そもそも名前すら出していなかったものもけっこうありました。

### ビルドとテスト(2〜6日目)

- [2日目: そもそも Vite ってなんだ？](https://burio16.com/blog/46)
- [3日目: Rolldown ってなんだ？](https://burio16.com/blog/44)
- [4日目: Vite・webpack・Rspack を比較してみる](https://burio16.com/blog/36)
- [5日目: Vitest ってなんだ？](https://burio16.com/blog/47)
- [6日目: Vitest 5 で何が改善されたのか](https://burio16.com/blog/37)

Vite・Rolldown・Vitest の話です。

このセクションは、歴史を振り返ることが多かったかなと思います。
なぜ Vite や Vitest が誕生したのか、内部の技術がどう変わってきたのかを、改めて知ることができてよかったです。
Vitest の記事で、内部実装を読みながら Browser Mode のパフォーマンス改善を追えたのもおもしろかったです。

### Oxc と Rust(7〜17日目)

- [7日目: Oxc ってなんだ？](https://burio16.com/blog/43)
- [8日目: Rust だとなぜ速いのか](https://burio16.com/blog/48)
- [9日目: Oxlint・Oxfmt を実際に計測してみる](https://burio16.com/blog/31)
- [10日目: parser をさわる](https://burio16.com/blog/28)
- [11日目: transformer と React Compiler をさわる](https://burio16.com/blog/30)
- [12日目: minifier をさわる](https://burio16.com/blog/24)
- [13日目: resolver をさわる](https://burio16.com/blog/29)
- [14日目: oxc-node をさわる](https://burio16.com/blog/27)
- [15日目: napi-rs ってなに？](https://burio16.com/blog/26)
- [16日目: tsrs ってなに？](https://burio16.com/blog/45)
- [17日目: tsrs はどのくらいすごいのか計測してみる](https://burio16.com/blog/34)

いちばん整理しきれていなかったのがここです。
1つずつさわってみると、それぞれに発見がありました。

transformer は、TS や JSX を JS に変換するだけでなく、enum の値を埋め込むような最適化もしていました。
一部に独自の実装が入った、Rust 版の React Compiler も入ってきています。
ちなみにこの Rust 版は、つい先日 React の org の [react/compiler](https://github.com/react/compiler) に移り、そこで開発されるようになりました！

minifier は、「使っていないものとか空白を消すんだよな〜」くらいの認識でしたが、`const` を `let` に変えるなど、1文字でも削るための工夫がいろいろありました。
この辺りは、Oxc のプレイグラウンドにとてもお世話になりました...

そして、なにより Rust の理解が進んだのが収穫でした。
なんとなく速いというイメージでしたが、所有権のような言語レベルの仕組みが速さにつながっているのだと理解できました。
これまでもバイブコーディングで書いたことはありますが、ちゃんと自分で Rust を書いてみたくなっています。

また、次の2つは1日目では触れられていませんでした。

napi-rs は、Rust で書いたものを Node.js から呼べるようにするものです。
なぜ開発されたのかを歴史から知ることができ、実際にさわってみて便利さも感じました。

tsrs は、TypeScript のコンパイラを Rust に移植したものです。
10/20に [Cloudflare のブログ](https://blog.cloudflare.com/typescript-rust-port/)で発表され、型チェックの速さとメモリの少なさで話題になりました。
1日目の記事を書いたのは11月なので、もう発表されていたのに、マップに入れそびれていましたw

### Vite+(18〜20日目)

- [18日目: Vite+ ってなんだ？](https://burio16.com/blog/50)
- [19日目: Vite Task のキャッシュを理解する](https://burio16.com/blog/35)
- [20日目: vp pack の中身、tsdown ってなんだ？](https://burio16.com/blog/41)

Vite+ は、私が最近愛しているツールです。
ただ、Vite Task まわりや tsdown については、しっかりと理解しきれていなかったので、ここで整理することができました。

Vite Task は、タスクがどのファイルを読んだのかを、fspy で横取りして記録していました。
input を書かなくても自動でキャッシュが効くのは、このおかげだとわかりました。

tsdown でいちばんおもしろかったのは、型定義の生成です。
型定義を作るツールは1つではなく、プロジェクトの状態を見て Oxc・tsc・tsgo・tsrs の中から選ばれていました。
`isolatedDeclarations` を有効にしていれば、Oxc がファイルを1つずつ見るだけで作れるので、測ってみてもいちばん速かったです。
typescript が入っていなければ、lint のために同梱している tsrs がそのまま使われるのも、統合されたツールチェインならではだなと思いました。

ふだん使っているものの中身を知っていくのは、たのしかったです！

### Void(21〜24日目)

- [21日目: 流行りの Upwind ってなんだ？OpenNext・Vinext との違い](https://burio16.com/blog/49)
- [22日目: Void の概要を理解する](https://burio16.com/blog/39)
- [23日目: Void をさわってみた](https://burio16.com/blog/38)
- [24日目: Hono の defineHandler ってなんだ？](https://burio16.com/blog/25)

Void は、このサイトを実際に移行してみたのが大きかったです。
ルーティングだけでなく、データ取得やフォームまわりの機能もそろっているので、TanStack Query や Form まで剥がすことができました。
個人開発なら、本当にこれでいい感があります。

1日目で「必要な Cloudflare のリソースを推論してくれる」と書いたところも、コードを読んでみると、import と env の名前を見ているだけでした。
魔法っぽく見えても、読めばわかる範囲に収まっているのがいいなと思っています。

`defineHandler` は、Hono の機能を Void が先取りしているのかと思っていたら、実際は Evan さんが先に作っていて、あとから Hono が形を合わせていました。
しかも、同じものだと思って調べていたら違うところに気付いて、[Issue](https://github.com/voidzero-dev/void/issues/1463) と [PR](https://github.com/voidzero-dev/void/pull/1469) を出すところまでいきました。記事を書いていなかったら、気付いていなかったと思いますw

番外編では、Next.js をいろんなところで動かす OpenNext・Vinext・Upwind も見ました。
どこに介入するかで何を手放すかも変わる、というのがおもしろかったです。Upwind はこれからもウォッチしていきたいです。

## プロダクトマップ

これらをふまえて、プロダクトマップを新しくしてみました！

![VoidZero プロダクトマップ(2026年12月時点)](./images/voidzero-product-map-2026-12.png)

1日目のマップから変わったのは、次のところです。

- napi-rs・tsrs・Hono を足した
- Oxlint と tsdown から tsrs への線を足した
- oxc-node のところに `vpx` を足した
- Oxc の説明を「全ツールが同じ Parser を共有する土台」から「JavaScript・TypeScript を扱う Rust 製のツール群」に変えた

もちろんここに表現されていない、内部で使用されているcratesがいっぱいありますが、VoidZeroのプロダクトとしてはこんな感じの整理になりました。
ちなみに Hono は VoidZero のプロダクトではないですが、Void のサーバー側のルーティングを支えているので載せています。

## 感想

シンプルに大変でした！！！！
11月から着手していたんですが、12月突入時点でストックが1週間分しかなく、途中からかなり自転車操業でした。
しかし、やってみてかなり自分の力になったのかなと思います。
OSSのコードを読んでみたり、仕様をよく見てみたりとこのアドカレをやらなければやらなかったことをやれたと思います。
Cloudflare所属の人から反応を貰ったり、自分よりもフロントに詳しい人にも見ていただけていたのは嬉しかった反面、マサカリ飛んでこないかヒヤヒヤしましたね...w

ちなみにひとりアドカレはフロカン福岡の二次会にて、[saji](https://x.com/sajikix)さんと[syumai](https://x.com/__syumai)さんから一回はやった方がいいよと言われたことがきっかけでした。
あそこで二人に言われなかったらやっていなかったのでとても感謝です。

25日間、ぶりおのVoidZeroめっちゃ理解アドベントカレンダーを読んでくださった皆様、本当にありがとうございました！
次はあなたのひとりアドカレを楽しみにしておりますよ！！w

