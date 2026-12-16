---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 11日目]transformer と React Compiler をさわる"
tags: ["voidzero", "oxc", "react"]
published: true
publishedAt: "2026-12-11T19:44:14+09:00"
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」11日目の記事です。

今回はTSやJSXをJSに変換する部分を担う、transformerです。
それにプラスして今回はoxc-transform-react、react-compilerのRust移行版についても触れていきたいと思います。

![プロダクトマップ上の Transformer の位置](./images/voidzero-oxc-transformer-react-compiler-map.png)

## transformer ってなんだ？

transformer は TS・JSX などを、ブラウザや Node.js がそのまま実行できる JS に変換する工程です。
Babel や tsc、esbuild が担ってきた部分を、Oxc では `oxc_transformer`(npm パッケージは `oxc-transform`)が実行します。

実際に `oxc-transform`(0.161.0)で次のコードを変換してみます。

**App.tsx**

```tsx
import type { ReactNode } from "react";

type Props = { title: string; children?: ReactNode };

export const App = ({ title, children }: Props) => {
  const label = title ?? "untitled";
  return (
    <section>
      <h1>{label}</h1>
      {children}
    </section>
  );
};
```

**target: esnext の出力**

```js
import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
export const App = ({ title, children }) => {
	const label = title ?? "untitled";
	return /* @__PURE__ */ _jsxs("section", { children: [/* @__PURE__ */ _jsx("h1", { children: label }), children] });
};
```

やっていることは大きく3つです。

- `import type` や `type Props`、`: Props` といった型の情報を消す
- JSX を `_jsx()` / `_jsxs()` の関数呼び出しに置き換え、`react/jsx-runtime` の import を足す
- target に合わせて新しい構文を古い書き方に直す

上の例は target が esnext なので、3つ目は起きていません。target を es2019 にすると、ES2020 で入った `??` が古い書き方に直されます。

**target: es2019 の出力(該当行のみ)**

```js
const label = title !== null && title !== void 0 ? title : "untitled";
```

注意したいのは、transformer は型情報を「消す」だけで、型が正しいかはチェックしないことです。
`const n: number = "not a number"` も、エラーにならずに `const n = "not a number"` へ変換されます。型チェックは tsc などの型チェッカーの担当です。

[参考にしたplayground](https://playground.oxc.rs/?options=%7B%22run%22%3A%7B%22lint%22%3Afalse%2C%22formatter%22%3Afalse%2C%22transform%22%3Atrue%2C%22isolatedDeclarations%22%3Afalse%2C%22whitespace%22%3Afalse%2C%22mangle%22%3Afalse%2C%22mangleProps%22%3Afalse%2C%22compress%22%3Afalse%2C%22scope%22%3Afalse%2C%22symbol%22%3Afalse%2C%22cfg%22%3Afalse%7D%2C%22parser%22%3A%7B%22extension%22%3A%22tsx%22%2C%22sourceType%22%3A%22module%22%2C%22allowReturnOutsideFunction%22%3Atrue%2C%22preserveParens%22%3Atrue%2C%22allowV8Intrinsics%22%3Atrue%2C%22semanticErrors%22%3Atrue%7D%2C%22linter%22%3A%7B%7D%2C%22formatter%22%3A%7B%22useTabs%22%3Afalse%2C%22tabWidth%22%3A2%2C%22endOfLine%22%3A%22lf%22%2C%22printWidth%22%3A80%2C%22singleQuote%22%3Afalse%2C%22jsxSingleQuote%22%3Afalse%2C%22quoteProps%22%3A%22as-needed%22%2C%22trailingComma%22%3A%22all%22%2C%22semi%22%3Atrue%2C%22arrowParens%22%3A%22always%22%2C%22bracketSpacing%22%3Atrue%2C%22bracketSameLine%22%3Afalse%2C%22objectWrap%22%3A%22preserve%22%2C%22singleAttributePerLine%22%3Afalse%7D%2C%22transformer%22%3A%7B%22target%22%3A%22esnext%22%2C%22useDefineForClassFields%22%3Atrue%2C%22experimentalDecorators%22%3Atrue%2C%22emitDecoratorMetadata%22%3Atrue%2C%22optimizeEnums%22%3Atrue%2C%22optimizeConstEnums%22%3Atrue%7D%2C%22isolatedDeclarations%22%3A%7B%22stripInternal%22%3Afalse%7D%2C%22codegen%22%3A%7B%22normal%22%3Atrue%2C%22jsdoc%22%3Atrue%2C%22annotation%22%3Atrue%2C%22legal%22%3Atrue%7D%2C%22compress%22%3A%7B%22dropDebugger%22%3Atrue%2C%22dropConsole%22%3Afalse%2C%22joinVars%22%3Atrue%2C%22sequences%22%3Atrue%2C%22unused%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangle%22%3A%7B%22topLevel%22%3Atrue%2C%22keepNames%22%3Afalse%7D%2C%22mangleProps%22%3A%7B%22include%22%3A%22_%24%22%2C%22reserved%22%3A%5B%5D%2C%22quoted%22%3Afalse%2C%22debug%22%3Afalse%7D%2C%22controlFlow%22%3A%7B%22verbose%22%3Afalse%7D%2C%22inject%22%3A%7B%22inject%22%3A%7B%7D%7D%2C%22define%22%3A%7B%22define%22%3A%7B%7D%7D%7D&code=import+type+%7B+ReactNode+%7D+from+%22react%22%3B%0A%0Atype+Props+%3D+%7B+title%3A+string%3B+children%3F%3A+ReactNode+%7D%3B%0A%0Aexport+const+App+%3D+%28%7B+title%2C+children+%7D%3A+Props%29+%3D%3E+%7B%0A++const+label+%3D+title+%3F%3F+%22untitled%22%3B%0A++return+%28%0A++++%3Csection%3E%0A++++++%3Ch1%3E%7Blabel%7D%3C%2Fh1%3E%0A++++++%7Bchildren%7D%0A++++%3C%2Fsection%3E%0A++%29%3B%0A%7D%3B%0A)

## Transform options をさわる

Playground の Transform optionsで色々みれるのでやってみました。

### Optimize enums

enum は TypeScript 独自の構文で、JS には存在しないので transformer は、enum を JS のオブジェクトを作るコードに書き換えます。

```ts
enum Size {
  S,
  M,
}

console.log(Size.M);
```

Optimize enums がオフのときの出力はこうなります。

```js
var Size = /* @__PURE__ */ (function (Size) {
  Size[(Size["S"] = 0)] = "S";
  Size[(Size["M"] = 1)] = "M";
  return Size;
})(Size || {});
console.log(Size.M);
```

`Size[Size["M"] = 1] = "M"` の1行で、`Size.M = 1` と `Size[1] = "M"` を同時に代入しています。キーから値も、値からキーも引けるオブジェクトを作っておき、`Size.M` は実行時にそこから値を引きます。

オンにすると、出力はこれだけになります。

```js
console.log(1);
```

変換する時点で参照を調べ、`Size.M` が `1` に決まることを前もって計算して埋め込んでいます。オブジェクトを使う参照が1つも残らないので、定義ごと消えます。

ただし、いつでも消えるわけではありません。

- `console.log(Size)` や `Size[k]` のように、オブジェクトそのものが必要な参照が1つでもあると、定義は残る
- export した enum は、ほかのファイルから使われるかもしれないので、ファイル内の参照は埋め込みつつ定義は残る

const enum も同じで、Optimize const enums をオンにしたときだけ埋め込まれます。tsc はプロジェクト全体を見るので、ほかのファイルの const enum も参照先に埋め込めます。いっぽう Oxc の transformer はファイルを1つずつ変換するので、ほかのファイルの const enum の値は分かりません。import した側で値を埋め込めない以上、実行時に参照できるオブジェクトが必要になるので、デフォルトではふつうの enum と同じオブジェクトとして残します。

## `/* @__PURE__ */` ってなんだ？

ここまでの出力に、`/* @__PURE__ */` というコメントが何度も出てきました。JSX の `_jsx()` 呼び出しや、enum のオブジェクトを作る関数の前に付いています。

```js
return /* @__PURE__ */ _jsxs("section", {
  children: [/* @__PURE__ */ _jsx("h1", { children: label }), children],
});
```

これは minifier やバンドラーに向けた目印で、「この関数呼び出しには副作用がないので、結果が使われていなければ呼び出しごと消してよい」と伝えています。

`oxc-minify` で、目印があるときとないときを比べてみます。

```js
// 目印あり
const unused = /* @__PURE__ */ f();
// → export{};(呼び出しごと消える)

// 目印なし
const unused = f();
// → f();export{};(呼び出しは残る)
```

目印がないと、minifier には `f()` の中で何が起きているか分かりません。消してよいか判断できないので、結果を使っていなくても呼び出しだけは残します。

JSX は要素のデータを作って返すだけで副作用がありません。enum のオブジェクトを作る関数も同じです。transformer はそれを知っているので、目印を付けて minifier に教えています。作ったのに使われていない `<Foo />` や enum は、これのおかげで本番ビルドの minify や tree shaking で消せます。

## React Compiler も transformer に入ってきた

### React Compiler ってなんだ？

React Compiler は、コンポーネントを解析してメモ化のコードを自動で書き足してくれるツールです。`useMemo` や `useCallback`、`React.memo` を自分で書かなくてもよくなります。

ちいさいコンポーネントで見てみます。

**Greeting.jsx**

```jsx
export function Greeting({ name }) {
  const message = "Hello, " + name;
  return <p>{message}</p>;
}
```

React Compiler なしで変換すると、最初に見た JSX の変換だけです。

**React Compiler なし**

```js
import { jsx as _jsx } from "react/jsx-runtime";
export function Greeting({ name }) {
	const message = "Hello, " + name;
	return /* @__PURE__ */ _jsx("p", { children: message });
}
```

`oxc-transform-react`(0.158.0)で React Compiler ありで変換すると、こうなります。

**React Compiler あり**

```js
import { c as _c } from "react/compiler-runtime";
import { jsx as _jsx } from "react/jsx-runtime";
export function Greeting(t0) {
	const $ = _c(2);
	const { name } = t0;
	const message = "Hello, " + name;
	let t1;
	if ($[0] !== message) {
		t1 = /* @__PURE__ */ _jsx("p", { children: message });
		$[0] = message;
		$[1] = t1;
	} else {
		t1 = $[1];
	}
	return t1;
}
```

`useMemo` が差し込まれるわけではありません。`_c` の正体は、`react/compiler-runtime` が提供する `useMemoCache` というフックです([ソース](https://github.com/react/react/blob/b5cdbc463b4b45680bad4fec214bf58ccad2323d/packages/react/src/ReactCompilerRuntime.js#L10))。`_c(2)` でキャッシュ用の箱を2マス用意して、`$[0]` に入力の `message`、`$[1]` に結果の `<p>` を保存しています。`message` が前回と同じなら、`<p>` を作り直さずに前回のものを返します。

|                        | React Compiler なし      | React Compiler あり            |
| ---------------------- | ------------------------ | ------------------------------ |
| `<p>` を作るタイミング | レンダリングのたびに毎回 | `message` が変わったときだけ   |
| キャッシュ             | なし                     | `_c(2)` の箱に入力と結果を保存 |

前回と同じ要素が返ってくれば、React はその下の比較を省けます。

[React Compiler Playground で見る](https://playground.react.dev/#N4Igzg9grgTgxgUxALhAgHgBwjALgAgDMoA7OXASwhPwHEYEFKSBzACmHxIEMBbBfAF8AlPmAAdGvjjUwBfmDDcWAgLz5xIABIIANrogAaDSHwBqLnwQBuSfnwNcsGgB5MAPmAKlKwS4D0HrYkgpIghiAyJIQULCggElL+-jK8mBS63JTUALIQACYIyCbc+pqSguHgABYQAO4AkiS4CDA8umAohKVgCIJAA)

人が `useMemo` や `useCallback` で手作業でやっていた最適化を、コードを解析して書き込む。やっていることはファイルごとのコードの書き換えなので、transform 工程の仕事です。

### 公式プラグイン

React 公式の React Compiler は Babel プラグイン(`babel-plugin-react-compiler`)として提供されています。そのため、TS や JSX の変換を Oxc に移しても、React Compiler を使う場合はここだけ Babel を通す必要がありました。

そんな中、React 本体のリポジトリに React Compiler を Rust に移植する PR がマージされました。

https://github.com/react/react/pull/36173

PR では experimental・work-in-progress と明記されていて、ビルドはまだ配布されていません。npm の `babel-plugin-react-compiler` も、現時点では TypeScript 製のままです。

### oxc-transform-react

Oxc はこの Rust 移植版をフォークして取り込み、Oxc の AST の上で直接動くようにしました([ブログ](https://oxc.rs/blog/2026-08-18-react-compiler-support)・[ドキュメント](https://oxc.rs/docs/guide/usage/transformer/react-compiler.html))。transformer の一機能という扱いで、`oxc-transform-react` として配布されています。

```js
import { transformSync } from "oxc-transform-react";

transformSync("Greeting.jsx", code, { reactCompiler: { target: "19" } });
```

React Compiler はほかの変換より前に元の JSX を見る必要があるので、Oxc の JSX 変換より先に走ります([ドキュメント](https://oxc.rs/docs/guide/usage/transformer/react-compiler.html))。

同じ `Greeting.jsx` を本家の `babel-plugin-react-compiler`(1.0.0)でも変換してみると、メモ化の部分は `_c(2)` や `t0` `t1` といった変数名まで一致しました。違ったのは、整形や `/*#__PURE__*/` の書き方といった、コード生成の癖だけです。

Oxc のブログでは、Babel 比で 10 倍以上速いとしています([Oxc による暫定ベンチ](https://oxc.rs/blog/2026-08-18-react-compiler-support#benchmark))。

Vite 8 では、`@vitejs/plugin-react` v6.1.0 以上と `oxc-transform-react` を入れて、`compiler` オプションで有効になります。

```sh
pnpm add -D @vitejs/plugin-react@^6.1.0 oxc-transform-react
```

**vite.config.js**

```js
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react({ compiler: true })],
});
```

Vite や Rolldown 本体ではなく plugin-react 側に置いているのは、コアのツールチェーンを特定のフレームワークに寄せないためだそうです([ブログ](https://oxc.rs/blog/2026-08-18-react-compiler-support#vite))。

ただし、こちらもまだ experimental です。ブログ執筆時点で、Oxc 版のコードにも `TODO` コメントが 10 か所、未対応を表す `Todo` 診断を作る箇所が 57 か所残っているそうです([ブログ](https://oxc.rs/blog/2026-08-18-react-compiler-support#future-work)・[該当コード](https://github.com/oxc-project/oxc/tree/794891d93afabfb4a61dbf4b7ada4cca984b7190/crates/oxc_react_compiler))。

## まとめ

transformer は TS や JSX を JS に変換するだけかと思っていましたが、enum の値を埋め込んで定義ごと消したり、`/* @__PURE__ */` の目印で minifier に消してよい呼び出しを教えたりと、使われないコードを減らす仕事もしていました。
特に enum は、最適化なしだと対応表のオブジェクトを作り、ありだと変換時に値を前もって計算して埋め込むという違いがあったのは面白かったです。

React 本体では Rust 移植版がマージされたもののまだ配布されていない中で、Oxc がフォークして先に使える形で出しているのはさすがのスピード感だなと思いましたw
高速で統一された JavaScriptツールチェーンを提供することを掲げているのがVoidZeroなのでさすがですね。
Babel 版と変数名まで一致する出力が Rust で出てくるので、まだ experimental とはいえ、Babel を通さずに React Compiler を試せるところまではもう来ていますね！
