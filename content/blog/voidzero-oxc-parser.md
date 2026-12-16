---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 10日目]parser をさわる"
tags: ["voidzero", "oxc"]
published: true
publishedAt: "2026-12-10T16:26:24+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」10日目の記事です。

昨日は Oxlint、Oxfmt を扱いました。そこでは oxc-parser というツールを使用して処理をしていたと思います。
今日はその oxc-parser とは何かを理解したいと思います。

![プロダクトマップ上の Parser の位置](./images/voidzero-oxc-parser-map.png)

## parser ってなんだ？

parser とはソースコードを AST に変換する処理を行うツールです。

AST（Abstract Syntax Tree、抽象構文木）は、コードの意味の構造を木の形で表したものです。たとえば次のコードがあるとします。

```js
const a = 1 + 2;
console.log(a);
```

これを parser に通すと、次のようになります。

```
Program
├─ VariableDeclaration (kind: "const")
│  └─ VariableDeclarator
│     ├─ id: Identifier (name: "a")
│     └─ init: BinaryExpression (operator: "+")
│        ├─ left:  Literal (value: 1)
│        └─ right: Literal (value: 2)
└─ ExpressionStatement
   └─ CallExpression
      ├─ callee: MemberExpression
      │  ├─ object:   Identifier (name: "console")
      │  └─ property: Identifier (name: "log")
      └─ arguments: [ Identifier (name: "a") ]
```

実際の出力は [Oxc Playground](https://playground.oxc.rs/?t=ast&options=%7B%22run%22%3A%7B%22lint%22%3Atrue%2C%22formatter%22%3Afalse%2C%22transform%22%3Afalse%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Afalse%2C%22mangle%22%3Afalse%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Afalse%2C%22scope%22%3Atrue%2C%22symbol%22%3Atrue%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22tsx%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22es2015%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=+const+a+%3D+1+%2B+2%3B%0A+console.log%28a%29%3B) の ESTree AST タブで見られます。

「抽象」と呼ぶのは、空白や改行、`;` のような書き方の細かい違いを捨てて、意味の構造だけを残すからです。
Oxlint や Oxfmt は、コードを文字列のまま扱わずに、この木をたどって処理しています。

## さわってみる

Oxc Playground には ESTree AST タブと Rust AST タブがあります。さっきと同じコードで2つを見比べてみます。

Rust AST タブを開くと、ESTree よりずっと長く見えます。ただ、これは中身が多いからというより、Rust の構造体をデバッグ用の形式でそのまま出しているからのようです。

```
VariableDeclaration(
    VariableDeclaration {
        span: Span {
            start: 0,
            end: 16,
        },
        node_id: Cell {
            value: NodeId(1),
        },
        kind: Const,
        ...
```

- `VariableDeclaration(VariableDeclaration { ... })` と、enum の種類と構造体の中身で二段になっている
- `Cell { value: ... }` や `Some(...)`、`None` のフィールドまで全部出る
- ESTree では `start` / `end` の2行だった位置が、`span: Span { ... }` で4行になる

ESTree AST タブも、ノードを全部展開すれば同じくらい縦に伸びます。

<details><summary>ESTree AST の全文（102 行）</summary>

```json
{
  "type": "Program",
  "body": [
    {
      "type": "VariableDeclaration",
      "kind": "const",
      "declarations": [
        {
          "type": "VariableDeclarator",
          "id": {
            "type": "Identifier",
            "decorators": [],
            "name": "a",
            "optional": false,
            "typeAnnotation": null,
            "start": 6,
            "end": 7
          },
          "init": {
            "type": "BinaryExpression",
            "left": {
              "type": "Literal",
              "value": 1,
              "raw": "1",
              "start": 10,
              "end": 11
            },
            "operator": "+",
            "right": {
              "type": "Literal",
              "value": 2,
              "raw": "2",
              "start": 14,
              "end": 15
            },
            "start": 10,
            "end": 15
          },
          "definite": false,
          "start": 6,
          "end": 15
        }
      ],
      "declare": false,
      "start": 0,
      "end": 16
    },
    {
      "type": "ExpressionStatement",
      "expression": {
        "type": "CallExpression",
        "callee": {
          "type": "MemberExpression",
          "object": {
            "type": "Identifier",
            "decorators": [],
            "name": "console",
            "optional": false,
            "typeAnnotation": null,
            "start": 17,
            "end": 24
          },
          "property": {
            "type": "Identifier",
            "decorators": [],
            "name": "log",
            "optional": false,
            "typeAnnotation": null,
            "start": 25,
            "end": 28
          },
          "optional": false,
          "computed": false,
          "start": 17,
          "end": 28
        },
        "typeArguments": null,
        "arguments": [
          {
            "type": "Identifier",
            "decorators": [],
            "name": "a",
            "optional": false,
            "typeAnnotation": null,
            "start": 29,
            "end": 30
          }
        ],
        "optional": false,
        "start": 17,
        "end": 31
      },
      "directive": null,
      "start": 17,
      "end": 32
    }
  ],
  "sourceType": "module",
  "hashbang": null,
  "start": 0,
  "end": 32
}
```

</details>

<details><summary>Rust AST の全文（178 行）</summary>

```rust
Vec(
    [
        VariableDeclaration(
            VariableDeclaration {
                span: Span {
                    start: 0,
                    end: 16,
                },
                node_id: Cell {
                    value: NodeId(1),
                },
                kind: Const,
                declare: false,
                declarations: Vec(
                    [
                        VariableDeclarator {
                            span: Span {
                                start: 6,
                                end: 15,
                            },
                            node_id: Cell {
                                value: NodeId(2),
                            },
                            definite: false,
                            id: BindingIdentifier(
                                BindingIdentifier {
                                    span: Span {
                                        start: 6,
                                        end: 7,
                                    },
                                    node_id: Cell {
                                        value: NodeId(3),
                                    },
                                    symbol_id: Cell {
                                        value: Some(
                                            SymbolId(0),
                                        ),
                                    },
                                    name: "a",
                                },
                            ),
                            type_annotation: None,
                            init: Some(
                                BinaryExpression(
                                    BinaryExpression {
                                        span: Span {
                                            start: 10,
                                            end: 15,
                                        },
                                        node_id: Cell {
                                            value: NodeId(4),
                                        },
                                        operator: Addition,
                                        left: NumericLiteral(
                                            NumericLiteral {
                                                span: Span {
                                                    start: 10,
                                                    end: 11,
                                                },
                                                node_id: Cell {
                                                    value: NodeId(5),
                                                },
                                                raw: Some(
                                                    "1",
                                                ),
                                                value: 1.0,
                                            },
                                        ),
                                        right: NumericLiteral(
                                            NumericLiteral {
                                                span: Span {
                                                    start: 14,
                                                    end: 15,
                                                },
                                                node_id: Cell {
                                                    value: NodeId(6),
                                                },
                                                raw: Some(
                                                    "2",
                                                ),
                                                value: 2.0,
                                            },
                                        ),
                                    },
                                ),
                            ),
                        },
                    ],
                ),
            },
        ),
        ExpressionStatement(
            ExpressionStatement {
                span: Span {
                    start: 17,
                    end: 32,
                },
                node_id: Cell {
                    value: NodeId(7),
                },
                expression: CallExpression(
                    CallExpression {
                        span: Span {
                            start: 17,
                            end: 31,
                        },
                        node_id: Cell {
                            value: NodeId(8),
                        },
                        optional: false,
                        pure: false,
                        callee: StaticMemberExpression(
                            StaticMemberExpression {
                                span: Span {
                                    start: 17,
                                    end: 28,
                                },
                                node_id: Cell {
                                    value: NodeId(9),
                                },
                                optional: false,
                                object: Identifier(
                                    IdentifierReference {
                                        span: Span {
                                            start: 17,
                                            end: 24,
                                        },
                                        node_id: Cell {
                                            value: NodeId(10),
                                        },
                                        reference_id: Cell {
                                            value: Some(
                                                ReferenceId(0),
                                            ),
                                        },
                                        name: "console",
                                    },
                                ),
                                property: IdentifierName {
                                    span: Span {
                                        start: 25,
                                        end: 28,
                                    },
                                    node_id: Cell {
                                        value: NodeId(11),
                                    },
                                    name: "log",
                                },
                            },
                        ),
                        type_arguments: None,
                        arguments: Vec(
                            [
                                Identifier(
                                    IdentifierReference {
                                        span: Span {
                                            start: 29,
                                            end: 30,
                                        },
                                        node_id: Cell {
                                            value: NodeId(12),
                                        },
                                        reference_id: Cell {
                                            value: Some(
                                                ReferenceId(1),
                                            ),
                                        },
                                        name: "a",
                                    },
                                ),
                            ],
                        ),
                    },
                ),
            },
        ),
    ],
)
```

</details>

## どこで使われてる？

Oxc の parser は、VoidZero のツールの中で部品として使われています。ここでは、実際に `Parser::new(...)` を呼んでいる場所を見てみます（oxc は main の `b3802e5`、rolldown は main の `ea389b4` で確認）。

### Oxlint

https://github.com/oxc-project/oxc/blob/b3802e53616567c37dc57dcdf55ebd87dc2d1282/crates/oxc_linter/src/service/runtime.rs#L1414-L1421

### Oxfmt

https://github.com/oxc-project/oxc/blob/b3802e53616567c37dc57dcdf55ebd87dc2d1282/crates/oxc_formatter/src/lib.rs#L218-L227

### Rolldown（→ Vite）

Rolldown はバンドルのためにモジュールを parse します。

https://github.com/rolldown/rolldown/blob/ea389b4c605792e009c229f65afc0f01192c51e9/crates/rolldown_ecmascript/src/ecma_compiler.rs#L37-L42

TS を JS に変換する transform でも、プラグインに渡ってきたコードを parse してから `Transformer` にかけています。

https://github.com/rolldown/rolldown/blob/ea389b4c605792e009c229f65afc0f01192c51e9/crates/rolldown_plugin_vite_transform/src/lib.rs#L70-L86

minify では、出力し終わったチャンクの文字列をもう一度 parse しています。

https://github.com/rolldown/rolldown/blob/ea389b4c605792e009c229f65afc0f01192c51e9/crates/rolldown_ecmascript/src/ecma_compiler.rs#L136-L138

パースされた AST 自体を共有しているわけではなく、parser という部品を共有しているだけのようです。Rolldown の中でも、段階ごとに文字列から parse し直しています。
Vue Fes Japan 2026 のキーノートで、このへんも共有して一度で済むような仕組みを開発しようとしていると話していた記憶があるので、これからに期待です！

## 計測してみる

### 公式のベンチマーク

Oxc の [ドキュメント](https://oxc.rs/docs/guide/usage/parser.html) には、parser は SWC の parser より3倍速いと書かれています。根拠になっているのが、公式で公開されているこちらのベンチマークです。

https://github.com/oxc-project/bench-javascript-parser-written-in-rust

README に載っている最新の結果（2026-11-17、MacBook Pro M3 Max）から、`typescript.js` を parse した結果を抜き出すとこうなります。かっこ内は、一番速いものとの比です。

|               | oxc               | swc                | swc-next          |
| ------------- | ----------------- | ------------------ | ----------------- |
| no-drop       | `17.9 ms` (1.25x) | `39.8 ms` (2.77x)  | `14.4 ms` (1.00x) |
| parallel      | `29.0 ms` (1.32x) | `106.0 ms` (4.83x) | `21.9 ms` (1.00x) |
| single-thread | `17.5 ms` (1.20x) | `48.8 ms` (3.36x)  | `14.5 ms` (1.00x) |

SWC と比べると 2.2〜3.7 倍速く、ドキュメントのとおりおおむね3倍速いようです。一方で、新しく出てきた SWC Next には 1.2〜1.3 倍ほど遅く、負けてしまっています。README の Summary でも、すべてのケースで SWC Next が最速とされています。

なお、このベンチマークは Rust の中だけで parse する時間を測っています。Oxlint や Rolldown も Rust の中で parse しているので、ツールの速さに直結する部分です。

### おまけ：JS から呼ぶと？

npm に公開されている方の `oxc-parser` を JS から呼んでみました。
公式ベンチマークと同じ [`typescript.js`](https://github.com/oxc-project/bench-javascript-parser-written-in-rust/blob/086a3c60bf7b22847047dfe9174ec962b81b9ee4/files/typescript.js)（TypeScript 5.1 のビルド済みファイル、約 8MB）を、JS 製の parser とも並べて測ってみました。

> TypeScript は 7 から Go で書き直されたため、最新版にはこの `typescript.js` がありません。題材は古い版ですが、公式の数字と比べやすいように同じファイルを使っています。

- 環境：Apple M4、Node v26.14.0
- 各 parser でウォームアップ3回のあと10回 parse し、その中央値

| parser                                          | 中央値      |
| ----------------------------------------------- | ----------- |
| oxc-parser 0.161.0（`experimentalRawTransfer`） | **44.9 ms** |
| @babel/parser 8.1.5                             | 183.4 ms    |
| acorn 8.19.0                                    | 190.5 ms    |
| oxc-parser 0.161.0（標準）                      | 292.6 ms    |
| @swc/core 1.16.22                               | 612.1 ms    |

標準の設定だと、oxc-parser は JS 製の Babel や [acorn](https://github.com/acornjs/acorn) より遅くなってしまいました。Rust の中だけなら 20ms 弱で終わるはずなので、時間のほとんどは parse そのものではなく、AST を Rust から JS に渡すところにかかっていそうです。

ですが、raw transfer というものを使用するとかなり速くなりました。Oxc の [Oxlint の JS プラグインを紹介するブログ](https://oxc.rs/blog/2025-10-09-oxlint-js-plugins) の「Raw transfer」の節では、raw transfer を次のように説明しています。

> cuts out serialization altogether, by using Rust's native memory layout as the serialization format
>
> — [Oxlint JS Plugins Preview | Oxc](https://oxc.rs/blog/2025-10-09-oxlint-js-plugins)

（訳：Rust のメモリ上の並びそのものをシリアライズの形式として使うことで、シリアライズを丸ごとなくす）

同じ節の内容をまとめると、

- AST はソースコードよりずっと大きい
- よくあるやり方は、AST を JSON の文字列にして JS に渡し、`JSON.parse` で組み立て直すもの。ただ、これはとても遅く、Rust で書いて速くした分を打ち消してしまうことも多い
- raw transfer は、Rust のメモリ上の並びをそのまま受け渡しの形式として使い、この変換をなくす

とのことです（仕組みの詳細は [oxc#2409](https://github.com/oxc-project/oxc/issues/2409)）。Oxlint の JS プラグインも、この raw transfer の上に作られています。
これが、Oxlint で JS プラグインを使用してもそこまで速度が気にならない理由だったのかと思いました。

実際に `experimentalRawTransfer: true` を付けると、受け取れる AST は同じまま、約6倍速くなりました。

## まとめ

oxc-parser は SWC よりおおむね3倍速い。ただ、SWC Next には少し負けていて、改善合戦が起きそうと感じましたw
VoidZero のツールが今共有しているのは AST 自体ではなく parser という部品ですが、今後は AST も共有する仕組みが出る可能性もあるので楽しみにしています。
「Rust で書けば速い」と単純に思っていましたが、実際は Rust から JS に変換する処理が速さを大きく左右していて、そこに raw transfer のような遅さを解決する工夫が詰まっているのが面白かったです。
