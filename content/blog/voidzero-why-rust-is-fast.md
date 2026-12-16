---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 8日目]Rust だとなぜ速いのか"
tags: ["voidzero", "oxc", "rust"]
published: true
publishedAt: "2026-12-08T12:07:54+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」8日目の記事です。

Oxc、Rolldown と、VoidZero のツールは Rust で書かれていて「速い」と言われます。でも、なぜ Rust だと速いのでしょうか。
この記事では、次の3つを見ていきます。

1. 言語仕様として、Rust が速いとされる理由
2. VoidZero が Rust を採用した理由
3. Rust で書いたツールを、JS からいつも通り使えるようにしている仕組み

![プロダクトマップ上の Rolldown と Oxc の位置](./images/voidzero-why-rust-is-fast-map.png)

## Rust が速いとされる理由

大前提、私は Rust ミリ知らです。
ですが、公式ドキュメントやAIを駆使してちょっとだけ理解したいと思います。

### AOT コンパイルと静的型付け

JS で書かれたツールは、実行時に V8 などのエンジンが JIT（Just In Time）コンパイルを行います。最初はインタプリタで動かし、段階的に機械語へ最適化していきます。そのため、速度が出るまでに時間がかかります。
さらに JS は動的型付けなので、V8 は「この変数はたぶん数値だろう」と実行中の型を観察して推測し、最適化します。推測が外れると、最適化したコードを捨ててやり直します。

対して Rust は、ビルドの時点で AOT（Ahead Of Time）コンパイルを行い、機械語にしておきます。型もすべてコンパイル時に決まっているので、推測もやり直しもいりません。実行した瞬間から最適化済みのネイティブコードが動きます。

参考:

- [Sparkplug — a non-optimizing JavaScript compiler | V8](https://v8.dev/blog/sparkplug)
- [Maglev - V8’s Fastest Optimizing JIT | V8](https://v8.dev/blog/maglev)
- [Why is esbuild fast? | esbuild](https://esbuild.github.io/faq/#why-is-esbuild-fast)

### 所有権と GC

JS では、使われなくなったオブジェクトを GC が実行中に探して回収します。
Rust では、値には必ず1つの「所有者（変数）」がいて、所有者がスコープを抜けるとその値が破棄されます。どこで破棄するかはコンパイラがコンパイル時に決めるので、実行中に GC を動かす必要がありません。

コードで見ると、次のようになります。

```rust
fn main() {
    {
        let s = String::from("hello"); // s が "hello" の所有者になる
        println!("{s}");
    } // s がスコープを抜けたので、ここで "hello" のメモリが解放される

    let a = String::from("world");
    let b = a; // 所有権が a から b に移る
    // println!("{a}"); // ← コンパイルエラー。a はもう所有者ではない
    println!("{b}");
} // b がスコープを抜けて、"world" のメモリが解放される
```

参考:

- [What Is Ownership? | The Rust Programming Language](https://doc.rust-lang.org/book/ch04-01-what-is-ownership.html)

### ライフタイムとアリーナ（Oxc の例）

Oxc の作者 Boshen さんの記事 [Pursuit of Performance on Building a JavaScript Compiler](https://oxc.rs/docs/learn/performance.html) に、ちょうどこの話が出てきます。
最初の Oxc の AST は、ノードを1つずつヒープに確保していました。プロファイルを取ってみると、`drop` の呼び出しに多くの時間がかかっていたそうです。ノードを1個ずつ確保しているので、解放も1個ずつになるためです。

そこで使ったのがメモリアリーナ（[bumpalo](https://docs.rs/bumpalo/latest/bumpalo/)）です。大きなメモリをまとめて確保して AST をそこに詰め、使い終わったらまとめて捨てます。さらに、ノードが作られた順にメモリ上に並ぶので、AST をたどるときに CPU キャッシュに乗りやすくなります。この変更で約20%速くなったそうです。

参考:

- [Pursuit of Performance on Building a JavaScript Compiler | Oxc](https://oxc.rs/docs/learn/performance.html)

### マルチスレッドと並列処理

JS の実行は基本的にシングルスレッドです。
対して、Rust はスレッド間でメモリを共有でき、所有権のルールによって、複数スレッドが同じデータを同時に書き換える事故をコンパイル時に防げます。

```rust
paths.par_iter().for_each(|path| {
    let output =
        self.process_path(file_system, paths, path, check_syntax_errors, tx_error);
    // ...
});
```

https://github.com/oxc-project/oxc/blob/b4f2f4dfd38d710ae806bd0af7bf20969a4b369b/crates/oxc_linter/src/service/runtime.rs#L509

ファイルパスの一覧（`paths`）を `par_iter()` で回すだけで、ファイルごとの読み込み・パース・lint が各スレッドで同時に実行されます。ファイルごとの処理を、CPU のコア数ぶん並べて動かせるということです。

参考:

- [Fearless Concurrency | The Rust Programming Language](https://doc.rust-lang.org/book/ch16-00-concurrency.html)

## なぜ VoidZero は Rust を選んだのか

AOT やマルチスレッドは Go でも実現できます（Go には GC があるので、所有権やライフタイムの話は Rust ならではです）。
Evan You は [Syntax のポッドキャスト](https://syntax.fm/show/939/creator-of-vite-evan-you/transcript)で、純粋に技術的な判断ではないとしたうえで、次の3つを挙げています。

1. Rust を書けるメンバーがすでにいた
2. SWC や Oxc など、JS ツール向けの Rust エコシステムが成熟していた
3. ブラウザで動かすための WebAssembly 対応が Go より優れている

2 の Oxc については、[VoidZero の設立発表](https://voidzero.dev/posts/announcing-voidzero-inc)の時点で、Oxc を含む OSS の作者やコアコントリビューターがチームにいることが明かされていました（Oxc の作者は [Boshen](https://github.com/Boshen) です）。
また Evan You は、速さだけでなく SWC との根本的な設計の違いから、ツールチェインの土台として Oxc の方が適していると述べています。

参考:

- [Creator of Vite: Evan You（文字起こし） | Syntax](https://syntax.fm/show/939/creator-of-vite-evan-you/transcript)（09:29 NAPI-RS / 10:02 Go ではなく Rust を選んだ理由 / 12:04 Rolldown の性能）
- [Announcing VoidZero - Next Generation Toolchain for JavaScript | VoidZero](https://voidzero.dev/posts/announcing-voidzero-inc)

## NAPI-RS と既存の JavaScript エコシステムとの互換性

Node.js には、C/C++ で書いたネイティブコードを JS から呼ぶための Node-API という仕組みがあります。NAPI-RS は、これを Rust から使いやすくするフレームワークです。Rust の関数に `#[napi]` を付けるだけで、JS から呼び出せるようになります。

```rust
use napi_derive::napi;

#[napi]
pub fn sum(a: u32, b: u32) -> u32 {
    a + b
}
```

`napi build` でビルドすると、次のファイルが自動生成されます。

- `napi-sum.darwin-arm64.node`：Rust をコンパイルしたネイティブバイナリ
- `index.js`：実行環境に合ったバイナリを読み込むローダー
- `index.d.ts`：TypeScript の型定義（`sum(a: number, b: number): number`）

JS からは、普通のモジュールとして呼び出せます。

```js
import { sum } from "./index.js";
sum(1, 2); // 3
```

生成された `index.js` の中身は、OS・CPU ごとにバイナリを選んで読み込む処理です。手元にビルドした `.node` がなければ、`napi-sum-darwin-arm64` のような環境別の npm パッケージから読み込みます。oxlint をインストールすると入る `@oxlint/binding-darwin-arm64` も、まさにこの仕組みです。ユーザーは `npm install` するだけで、中身が Rust のツールを使えます。
oxc-parser などの `package.json` では、Node.js からはネイティブバイナリを、ブラウザからは WebAssembly 版を読み込むように分岐しています。Evan You が挙げた「WebAssembly 対応」が、実際の配布形態にも表れています。

NAPI-RS では、逆に Rust から JS を呼ぶこともできます。Rolldown はこれを使って、Rust で動くバンドラーの中から JS で書かれた Rollup プラグインを呼び出しているようです。そのため、既存の Rollup プラグインがそのまま動きます。

参考:

- [NAPI-RS](https://napi.rs/)
- [Why Plugin Hook Filters? | Rolldown](https://rolldown.rs/in-depth/why-plugin-hook-filter)

## まとめ

これまでは「Rust は速いらしい」と漠然と思っていただけで、なぜ速いのかまでは理解していませんでした。
今回調べてみて、AOT コンパイルと静的型付け、GC を使わない所有権の仕組み、安全に書けるマルチスレッドといった要素が速さにつながっていることがわかりました。

また、VoidZero が Rust を選んだのは速さだけが理由ではなく、Rust を書けるメンバーがいたこと、Rust 製 JS ツールのエコシステムが育っていたこと、WebAssembly 対応なども踏まえた判断だったことも見えてきました。
そして、Rust で書いたツールを npm パッケージとして JS から呼べるようにしているのが NAPI-RS です。実際に少しさわってみて、かなり手軽に Rust と JS をつなげられて便利だなと感じました。

もちろん、ここで取り上げきれなかった Rust の要素もまだあると思うので、引き続き学んでいきたいと思います。
