---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 7日目]Oxc ってなんだ？"
tags: ["voidzero", "oxc"]
published: true
publishedAt: "2026-12-07T19:52:38+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」7日目の記事です。
1日目のプロダクトマップでは、Oxc のツールを一覧で紹介しました。

https://zenn.dev/burio16/articles/voidzero-product-map

一覧で並べただけでは、それぞれのツールが何をしていて、どこで使われているのかまでは分からないので、TypeScript のコードが動くまでにどんな処理を通るのかを整理しながら、その中で Oxc の各ツールがどこを担当しているのかを見ていきます。

![プロダクトマップ上の Oxc の位置](./images/voidzero-what-is-oxc-map.png)

## TS のコードは動くまでに何をされているのか

### 開発中

開発中に TypeScript のコードを扱う場面は、大きく2つあります。

1つ目は、エディタや CI で動く lint・format・型チェックです。
これらはコードを書き換えて実行するためではなく、コードの問題を見つけたり見た目を整えたりするための処理です。
それぞれのツールは、自分でファイルを読み込んで parse してから処理します。

2つ目は、Vite の dev server です。
ブラウザがファイルを要求すると、dev server はその URL がどのファイルを指すのかを resolve で特定し、読み込んで parse し、TypeScript や JSX をブラウザが実行できる JS に transform して返します。
2日目で見たように、Vite の dev server はネイティブ ESM でファイルを1つずつ配信するので、ファイル同士をまとめる bundle や、コードを小さくする minify はしません。

https://zenn.dev/burio16/articles/voidzero-what-is-vite

### 本番ビルド

本番ビルドでは、アプリ全体を配信用のファイルにまとめます。
まず、設定に書かれたエントリのパスを resolve して読み込み、parse して transform します。
そのファイルの中に import があれば、import 先を resolve して、同じように読み込み・parse・transform を繰り返します。
import 先は parse しないと分からないので、parse と resolve を行き来しながら、アプリが使っているファイルをたどっていくことになります。

すべてのファイルを処理し終えたら、それらを bundle でまとめ、最後に minify して出力します。

## Oxc のツールと担当する処理

ここまでで挙げた処理を担当するのが、Oxc のツールたちです。
公式サイトでは、Linter(Oxlint)・Formatter(Oxfmt)・Parser・Transformer・Minifier・Resolver・TypeScript Runner・Type Checker の8つが紹介されています。
どれも Rust で書かれていて、速さを売りにしています。

https://oxc.rs/docs/guide/what-is-oxc.html

### 処理とツールの対応

| 処理       | ツール                      | 何をするか                                         |
| ---------- | --------------------------- | -------------------------------------------------- |
| lint       | Linter(Oxlint)              | コードの問題を見つけて警告する                     |
| format     | Formatter(Oxfmt)            | インデントや改行など、コードの見た目を整える       |
| parse      | Parser                      | ソースコードを AST に変換する                      |
| transform  | Transformer                 | TypeScript や JSX を、実行できる JS に変換する     |
| minify     | Minifier                    | 空白の削除や変数名の短縮で、コードを小さくする     |
| resolve    | Resolver                    | import に書かれた文字列から、実際のファイルを探す  |
| 型チェック | Type Checker(tsrs)          | 型が正しいかをチェックする                         |
| TS の実行  | TypeScript Runner(oxc-node) | TypeScript のファイルを Node.js でそのまま実行する |

公式サイトの Tools に載っているのはこの8つですが、Oxc の中には、ツールの内部で使用されているものもあります。
semantic(`oxc_semantic`)は、AST をたどって「どの変数がどこで宣言され、どこで使われているか」を表にまとめるツールで、codegen(`oxc_codegen`)は AST をコードに戻すツールです。
Linter や Transformer、Minifier などは、どれも Parser が作った AST と semantic の結果を使って動いています。

![Oxc の各ツールが AST を使う流れ](./images/voidzero-what-is-oxc-flow.png)
※Type Checker と TypeScript Runner は省略しています

### Oxc はどこで使われているか

Oxlint と Oxfmt は、それ自体が独立したツールとして使えます。
一方で、Parser・Transformer・Minifier・Resolver は、基本的にほかのツールの中で使われています。
代表的なのが Rolldown です。
本番ビルドで見た resolve・parse・transform・minify を Oxc が担当し、Rolldown 自身はそれらをつないで bundle しています。
これらは npm パッケージとしても公開されていますが、中身は Rust の crate で、crates.io にも `oxc_~` という名前で公開されています。
oxc リポジトリには crate が 71 個あり、そのうち 35 個が crates.io に公開されていました(2026年12月7日時点)。
`oxc_parser`・`oxc_transformer`・`oxc_minifier` のほかに、先ほどの `oxc_semantic` や、AST を置くメモリを管理する `oxc_allocator` のように、crate としてのみ公開されているものもあります。
Rolldown も npm パッケージではなく、これらの crate を Rust から直接使っています。
一方で、Oxlint・Oxfmt の中身である `oxc_linter`・`oxc_formatter` は crate としては公開されておらず、npm のパッケージとしてのみ配られています。

https://github.com/oxc-project/oxc/tree/39af8657c596c4b288dc767e3982ffb699313c34/crates

開発中の dev server でも Oxc が使われています。
Vite 8 では、TypeScript や JSX の transform が esbuild から Oxc の Transformer に置き換わりました。

https://github.com/vitejs/vite/blob/3567471998e3da315675086f44368e266c9c0e33/docs/guide/migration.md#javascript-transforms-by-oxc

## まとめ

Oxc は、TypeScript のコードを扱う処理を1つずつ担当するツールの集まりでした。
lint・format・parse・transform・minify・resolve のそれぞれに、対応するツールがあります。
Oxlint と Oxfmt は単体のツールとして使われています。
Parser・Transformer・Minifier・Resolver は Rolldown や Vite の中で、本番ビルドと dev server の流れを支えていることがわかりました。
また、npm パッケージだけでなく crate 側にもたくさんの Oxc のツールがあるのもわかって面白かったです。

公式サイトでは、どのツールも Rust で書かれていて速いことを売りにしていました。
これまでも色んなツールがあったと思いますが、そもそも Rust だとなぜ速いのかというのが気になりました。
これもこのカレンダーの間に理解できればと思います。
