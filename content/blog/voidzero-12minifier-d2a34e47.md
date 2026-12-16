---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 12日目]minifier をさわる"
excerpt: "Oxc の minifier を compress・mangle・whitespace の3段階に分けてさわり、Vite / Rolldown での使われ方と、esbuild・Terser との比較まで見ていきます。"
tags: ["VoidZero", "Oxc"]
published: true
publishedAt: "2026-12-12T20:13:00+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」12日目の記事です。

昨日は TS や JSX を JS に変換する transformer を扱いました。
変換されたコードはバンドルされたあと、本番ビルドの最後に minify されます。
今日はその minify を担う oxc-minifier をさわっていきます。

![プロダクトマップ上の Minifier の位置](./images/voidzero-oxc-minifier-map.png)

## minifier ってなんだ？

minify は、動作を変えずにコードを小さくする処理です。それを行うツールを minifier と呼びます。
ブラウザに届けるファイルが小さいほどダウンロードが速くなるので、本番ビルドの最後に minify をかけます。
minifier は主に3つのことをします。

- whitespace:空白・改行・コメントを消す
- mangle:変数名を `e` や `t` のような短い名前に置き換える
- compress:使われていないコードを消したり、より短い書き方に直したりする

どれも、人間には読みにくくなるけれどマシンにとっては同じ意味、という変換です。

Vite では、この役割を Terser や esbuild が担ってきました。

| Vite        | `build.minify` のデフォルト |
| ----------- | --------------------------- |
| 2.5 まで    | Terser                      |
| 2.6 〜 7    | esbuild                     |
| 8(Rolldown) | Oxc                         |

2.5 までは Terser でした([v2.5.10 の build.ts](https://github.com/vitejs/vite/blob/v2.5.10/packages/vite/src/node/build.ts#L116-L118))。
2.6 で esbuild に変わり([v2.6.0 の CHANGELOG](https://github.com/vitejs/vite/blob/v2.6.0/packages/vite/CHANGELOG.md) の「default build.minify to esbuild([#5041](https://github.com/vitejs/vite/pull/5041))」)、8 で Oxc に変わりました([Vite 8 の移行ガイド「JavaScript Minification by Oxc」](https://vite.dev/guide/migration#javascript-minification-by-oxc))。

Vite 8 から、デフォルトが Oxc の minifier(npm では `oxc-minify`)に変わりました。

## さわってみる

Oxc Playground で、compress → mangle → whitespace を1つずつ ON にしていきます。
出力は手元の `oxc-minify`(0.162.0)とも同じでした。

コメント・`debugger`・使われていない変数 `unused` をわざと入れています。

**calcTotal.js**

```js
export function calcTotal(items, taxRate) {
  // 合計金額を計算する
  const unused = "never used";
  debugger;
  let subtotal = 0;
  for (const item of items) {
    subtotal += item.price * item.quantity;
  }
  const tax = subtotal * taxRate;
  return { subtotal, tax, total: subtotal + tax };
}
```

<details><summary>手元の oxc-minify で試すコード</summary>


```js
import { readFileSync } from "node:fs";
import { minifySync } from "oxc-minify";

const source = readFileSync("calcTotal.js", "utf8");

// compress だけ ON にする
const { code } = minifySync("calcTotal.js", source, {
  compress: true,
  mangle: false,
  codegen: { removeWhitespace: false },
});
console.log(code);
```

`mangle` を `true` にすると mangle の出力に、さらに `codegen.removeWhitespace` を `true` にすると whitespace の出力になります。
なお npm の oxc-minify は、whitespace を OFF にしていてもコメントを出力しません([options.rs](https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/napi/minify/src/options.rs#L436-L441))。


</details>

### compress

[compress だけ ON にした Playground](https://playground.oxc.rs/?options=%7B%22run%22%3A%7B%22lint%22%3Afalse%2C%22formatter%22%3Afalse%2C%22transform%22%3Afalse%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Afalse%2C%22mangle%22%3Afalse%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Atrue%2C%22scope%22%3Afalse%2C%22symbol%22%3Afalse%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22js%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22esnext%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=export+function+calcTotal%28items%2C+taxRate%29+%7B%0A++%2F%2F+%E5%90%88%E8%A8%88%E9%87%91%E9%A1%8D%E3%82%92%E8%A8%88%E7%AE%97%E3%81%99%E3%82%8B%0A++const+unused+%3D+%22never+used%22%3B%0A++debugger%3B%0A++let+subtotal+%3D+0%3B%0A++for+%28const+item+of+items%29+%7B%0A++++subtotal+%2B%3D+item.price+%2A+item.quantity%3B%0A++%7D%0A++const+tax+%3D+subtotal+%2A+taxRate%3B%0A++return+%7B+subtotal%2C+tax%2C+total%3A+subtotal+%2B+tax+%7D%3B%0A%7D%0A)

**compress の出力**

```js
export function calcTotal(items, taxRate) {
	let subtotal = 0;
	for (let item of items) subtotal += item.price * item.quantity;
	let tax = subtotal * taxRate;
	return {
		subtotal,
		tax,
		total: subtotal + tax
	};
}
```

コメントと `debugger`、使われていない `unused` が消えました。for の `{}` が外れ、`const` も `let` になっています。

このうちコメントは、compress がコメントを狙って消したわけではありません。すぐ下にあった `unused` の宣言が消えたので、一緒に消えています。[コメントを `let subtotal = 0;` の上に移して試す](https://playground.oxc.rs/?options=%7B%22run%22%3A%7B%22lint%22%3Afalse%2C%22formatter%22%3Afalse%2C%22transform%22%3Afalse%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Afalse%2C%22mangle%22%3Afalse%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Atrue%2C%22scope%22%3Afalse%2C%22symbol%22%3Afalse%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22js%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22esnext%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=export+function+calcTotal%28items%2C+taxRate%29+%7B%0A++const+unused+%3D+%22never+used%22%3B%0A++debugger%3B%0A++%2F%2F+%E5%90%88%E8%A8%88%E9%87%91%E9%A1%8D%E3%82%92%E8%A8%88%E7%AE%97%E3%81%99%E3%82%8B%0A++let+subtotal+%3D+0%3B%0A++for+%28const+item+of+items%29+%7B%0A++++subtotal+%2B%3D+item.price+%2A+item.quantity%3B%0A++%7D%0A++const+tax+%3D+subtotal+%2A+taxRate%3B%0A++return+%7B+subtotal%2C+tax%2C+total%3A+subtotal+%2B+tax+%7D%3B%0A%7D%0A)と、compress を ON にしてもコメントは残りました。

`unused` が消えたのは、Oxc の minifier が compress の前に semantic を作り、変数の宣言とそれを使っている場所(参照)を結びつけているからです。

https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/crates/oxc_minifier/src/lib.rs#L161-L165

宣言を消してよいかは、その変数への参照が1つもないかで判断しています([remove_unused_declaration.rs](https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/crates/oxc_minifier/src/peephole/remove_unused_declaration.rs#L22-L25)、[scoping.rs](https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/crates/oxc_semantic/src/scoping.rs#L769-L771))。

`const` は再代入を防ぐためのものと考えると、再代入がないと分かれば、2文字短い `let` で十分というわけです。
Oxc は「トップレベルではない」「直接の `eval` がない」「参照がすべて読み取りだけ」の3つを満たす `const` を `let` に変えています([normalize.rs](https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/crates/oxc_minifier/src/peephole/normalize.rs#L322-L342))。

### mangle

[compress + mangle を ON にした Playground](https://playground.oxc.rs/?options=%7B%22run%22%3A%7B%22lint%22%3Afalse%2C%22formatter%22%3Afalse%2C%22transform%22%3Afalse%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Afalse%2C%22mangle%22%3Atrue%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Atrue%2C%22scope%22%3Afalse%2C%22symbol%22%3Afalse%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22js%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22esnext%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=export+function+calcTotal%28items%2C+taxRate%29+%7B%0A++%2F%2F+%E5%90%88%E8%A8%88%E9%87%91%E9%A1%8D%E3%82%92%E8%A8%88%E7%AE%97%E3%81%99%E3%82%8B%0A++const+unused+%3D+%22never+used%22%3B%0A++debugger%3B%0A++let+subtotal+%3D+0%3B%0A++for+%28const+item+of+items%29+%7B%0A++++subtotal+%2B%3D+item.price+%2A+item.quantity%3B%0A++%7D%0A++const+tax+%3D+subtotal+%2A+taxRate%3B%0A++return+%7B+subtotal%2C+tax%2C+total%3A+subtotal+%2B+tax+%7D%3B%0A%7D%0A)

**compress + mangle の出力**

```js
export function calcTotal(e, t) {
	let n = 0;
	for (let t of e) n += t.price * t.quantity;
	let r = n * t;
	return {
		subtotal: n,
		tax: r,
		total: n + r
	};
}
```

引数とローカル変数が `e` `t` `n` `r` になりました。
一方で、export 名の `calcTotal` と、プロパティ名の `subtotal` などはそのままです。外から使われる名前は変えられないからです。
そのため、`{ subtotal, tax }` という省略記法は `{ subtotal: n, tax: r }` に展開されています。変数名は短くしても、プロパティ名は残す必要があるためです。
また、ループ変数 `item` にも `t` が使われています。外側の `taxRate` と同じ名前ですが、ループの中では `taxRate` を使っていないので、同じ名前で上書き(シャドーイング)しても動きは変わりません。

### whitespace

[compress + mangle + whitespace を ON にした Playground](https://playground.oxc.rs/?options=%7B%22run%22%3A%7B%22lint%22%3Afalse%2C%22formatter%22%3Afalse%2C%22transform%22%3Afalse%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Atrue%2C%22mangle%22%3Atrue%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Atrue%2C%22scope%22%3Afalse%2C%22symbol%22%3Afalse%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22js%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22esnext%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=export+function+calcTotal%28items%2C+taxRate%29+%7B%0A++%2F%2F+%E5%90%88%E8%A8%88%E9%87%91%E9%A1%8D%E3%82%92%E8%A8%88%E7%AE%97%E3%81%99%E3%82%8B%0A++const+unused+%3D+%22never+used%22%3B%0A++debugger%3B%0A++let+subtotal+%3D+0%3B%0A++for+%28const+item+of+items%29+%7B%0A++++subtotal+%2B%3D+item.price+%2A+item.quantity%3B%0A++%7D%0A++const+tax+%3D+subtotal+%2A+taxRate%3B%0A++return+%7B+subtotal%2C+tax%2C+total%3A+subtotal+%2B+tax+%7D%3B%0A%7D%0A)

**compress + mangle + whitespace の出力**

```js
export function calcTotal(e,t){let n=0;for(let t of e)n+=t.price*t.quantity;let r=n*t;return{subtotal:n,tax:r,total:n+r}}
```

空白と改行が消えて1行になりました。これで、ふだん目にする minify 後のコードになります。

## Vite / Rolldown では？

Vite 8 では、本番ビルドの `build.minify` のデフォルトが `'oxc'` です。SSR などのサーバー向けビルドでは `false` になります(Vite は v8.0.8、Rolldown は main の `98fdfcc`、Oxc は main の `519e9a0` で確認)。

https://github.com/vitejs/vite/blob/6e585dcb05a3b159fba7ae57f7faf0b1eca7a390/packages/vite/src/node/build.ts#L441-L446

Vite はこの値を Rolldown の `output.minify` に置き換えて渡しています。`'oxc'` なら `true`(全部入りの minify)、`false` なら `'dce-only'` です。`'terser'` や `'esbuild'` を選んだときは、Rolldown には minify させず、Vite のプラグインが minify します。

https://github.com/vitejs/vite/blob/6e585dcb05a3b159fba7ae57f7faf0b1eca7a390/packages/vite/src/node/build.ts#L754-L767

`'dce-only'` は、Rolldown を単体で使ったときのデフォルトでもあります([output-options.ts](https://github.com/rolldown/rolldown/blob/98fdfccc06050198bc4b6888f1b6c28e70dbfff5/packages/rolldown/src/options/output-options.ts#L437-L449))。使われていないコードを消すだけで、圧縮はしません。

つまり `build.minify` を `false` にしても、使われていないコードの削除までは行われます。あとの計測で「minify なし」としているのも、この状態です。

Rolldown の中では、minify はモジュール単位ではなく、バンドルしたあとのチャンク単位で行われます。チャンクごとに `renderChunk` フックが終わったら、rayon(Rust の並列処理ライブラリ)で並列に minify しています。

https://github.com/rolldown/rolldown/blob/98fdfccc06050198bc4b6888f1b6c28e70dbfff5/crates/rolldown/src/utils/render_chunks.rs#L78-L88

compress が有効なら全部入りの `minifier.minify()`、`'dce-only'` なら不要コードの削除だけの `minifier.dce()` を呼び分けています。

https://github.com/rolldown/rolldown/blob/98fdfccc06050198bc4b6888f1b6c28e70dbfff5/crates/rolldown_ecmascript/src/ecma_compiler.rs#L152-L157

## 計測してみる

### 公開ベンチを見る

minifier の公開ベンチとして、[privatenumber/minification-benchmarks](https://github.com/privatenumber/minification-benchmarks/tree/141209bf2ccc8a146265f8b7e4b2f2104b063e6b) があります。11 個の minifier を12ファイルで比べているベンチで(2026-11-20 更新、oxc-minify 0.159.0)、Oxc 本体の [tasks/minsize](https://github.com/oxc-project/oxc/blob/519e9a0d0790262862fa0c258050f8a7f1934877/tasks/minsize/README.md) もこのベンチを基準にしています。
計測条件は、各ツールほぼデフォルト設定(sourcemap・コメントは無効)で、1ファイル10秒でタイムアウトです。

4ツールだけ抜粋すると、gzip 後のサイズと時間は次のとおりです。ベンチには uglify-js・bun・cminify なども載っています。

| ファイル   | oxc-minify         | @swc/core            | esbuild            | Terser               |
| ---------- | ------------------ | -------------------- | ------------------ | -------------------- |
| react v17  | 8.29 KB / 3 ms     | 8.19 KB / 11 ms      | 8.54 KB / 15 ms    | 8.26 KB / 252 ms     |
| lodash     | 25.21 KB / 11 ms   | 25.26 KB / 52 ms     | 26.20 KB / 37 ms   | 25.15 KB / 842 ms    |
| antd       | 450.94 KB / 197 ms | 452.47 KB / 756 ms   | 488.41 KB / 324 ms | 457.35 KB / 6,455 ms |
| typescript | 846.30 KB / 459 ms | 859.03 KB / 1,543 ms | 915.54 KB / 537 ms | タイムアウト         |

総合では @swc/core が12ラウンド中7勝で1位、oxc-minify は5勝で2位でした(README の総評は AI 生成と明記されています)。
サイズは esbuild より毎回小さく、terser・antd・typescript のファイルでは最小でした(この terser はツールではなくファイル名です)。ほかのファイルでは swc や uglify-js がわずかに小さいです。
速さは react・moment で最速でした。d3 以降の大きいファイルでは cminify が最速ですが、サイズはかなり大きくなります(antd で 623 KB 対 oxc 451 KB)。

抜粋した4ファイルで見ると、oxc-minify はサイズでは swc とほぼ互角で esbuild より小さく、時間は swc の3〜5倍速い、という結果です。

### tacos でビルドしてみる

公開ベンチは1ファイルを直接 minify した結果なので、実際のアプリを Vite でビルドしたときも比べてみました。
題材は、4日目でビルド比較に使った tacos の Web アプリ(TanStack Router + Tailwind + React の SPA)です。

`build.minify` だけを切り替えて、本番ビルドします。設定ファイルは書き換えず、CLI の `--minify` で指定しました。

```sh
vp build --minify false    # minify なし
vp build --minify oxc      # Vite 8 のデフォルト
vp build --minify esbuild  # Vite 2.6〜7 のデフォルト
vp build --minify terser   # Vite 2.5 までのデフォルト
```

計測環境は Apple M4 / Node v26.14.0 / Vite 8.0.8(vite-plus-core 0.1.18)です。各設定で warmup 1回のあと10回ビルドし、中央値をとりました。サイズは、出力された JS(3ファイル)の合計です。

| minify  |     JS 合計 |      gzip | ビルド時間 | minify なしとの差 |
| ------- | ----------: | --------: | ---------: | ----------------: |
| なし    | 2,589,963 B | 560,662 B |     509 ms |                 - |
| oxc     | 1,552,887 B | 429,331 B |     529 ms |            +20 ms |
| esbuild | 1,588,097 B | 449,017 B |     582 ms |            +73 ms |
| terser  | 1,579,252 B | 434,572 B |   2,709 ms |         +2,200 ms |

サイズは Oxc がいちばん小さく、gzip 後で minify なしから約23%減りました。esbuild より約20 KB 小さいです。
時間は、Oxc を ON にしてもほぼ変わりません(+20 ms)。Terser だとビルドが5倍以上遅くなります。
少なくとも tacos では、Vite 8 でデフォルトが Oxc になったことで、何も設定しなくても「速くて小さい」状態になっている、ということですね。

## まとめ

minifier は空白を消して変数名を短くするだけかと思っていましたが、再代入のない `const` を2文字短い `let` に変えたり、semantic で参照を調べて使われていない変数を消したりと、1文字でも削るための工夫が細かくて面白かったです。
tacos のビルドでも、Oxc は esbuild や Terser より小さく、ビルド時間もほとんど増えませんでした。Terser だとビルドが5倍以上かかっていたことを考えると、デフォルトのままでこの速さとサイズが手に入るのはうれしいですね！
