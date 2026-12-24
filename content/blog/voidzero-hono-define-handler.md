---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 24日目]Hono の defineHandler ってなんだ？"
tags: ["voidzero", "void", "hono"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」24日目の記事です。

本日はHonoです。VoidZeroのプロダクトではないですが、作者のyusukebeさんはCloudflare所属ですし、なによりVoidの実装に使用されています。
routes配下に定義したAPIも、Honoの上で動いています。

私は最初、Void の `defineHandler` は、Hono の experimental な機能を先取りして実装しているのかと思っていました。Void が Hono を使っているという話もあったので、そう思い込んでいましたが、勘違いでしたw
この記事では、2つの `defineHandler` がそれぞれどう生まれて、どこが違うのかを見ていきます。

![プロダクトマップ上の Hono の位置](./images/voidzero-hono-define-handler-map.png)

## Voidの内部実装に使用されるHono 

Void は、ビルドするときに、ファイルの置き場所から Hono のアプリにルートを登録するコードを作ります。そのコードは Void のランタイムといっしょに Worker に入ります。リクエストが来ると、Hono が振り分け、Void のランタイムが戻り値の変換やページの SSR を行います。

このサイトで、記事の閲覧数を数える API を例に確かめます。もとのコードは次のとおりです。

```ts
// apps/src/routes/api/blog/[id]/views.ts
import { defineHandler } from "void";
import { trackPostView } from "@/features/blog/server/posts";

export const POST = defineHandler(async (c) => {
	const id = Number(c.req.param("id"));
	if (!Number.isSafeInteger(id) || id < 1)
		return c.json({ tracked: false }, 404);
	return c.json({ tracked: await trackPostView(c.env, c.req.raw, id) });
});
```

`apps/` で `vp build --minify false` を実行し、minify せずにビルドしました(void 1.13.1)。Void が作ったコードは `dist/ssr/assets/virtual_void-routes-*.js` に出てきます。該当するところを抜き出すと、次のようになります。

```js
// dist/ssr/assets/virtual_void-routes-BH5r0grj.js(抜粋)
var app = new Hono();
// …
var _load_api_blog__id__views_ts = createModuleLoader(() => import("./views-_hjsMyAE.js"), true);
app.post("/api/blog/:id/views", createHttpRouteHandler(_load_api_blog__id__views_ts, "POST"));
```

ファイルのパスの `[id]` が Hono のパスの `:id` に、export した `POST` が `app.post()` になっています。ハンドラのファイルは、最初のリクエストが来たときに読み込まれ、そのあとは使い回されます。

読み込まれる `views-_hjsMyAE.js` には、書いたハンドラがそのまま入っています。

```js
// dist/ssr/assets/views-_hjsMyAE.js
// src/routes/api/blog/[id]/views.ts
var POST = defineHandler(async (c) => {
	const id = Number(c.req.param("id"));
	if (!Number.isSafeInteger(id) || id < 1) return c.json({ tracked: false }, 404);
	return c.json({ tracked: await trackPostView(c.env, c.req.raw, id) });
});
export { POST };
```

ハンドラの中身は Hono のままです。`c` は Hono の Context で、`c.env` には D1 や R2 などの Cloudflare のバインディングが入ります。ハンドラが値を返したときに Response へ変えるのは、ルートを登録する側の `createHttpRouteHandler` です。

Void のソースでは、[`compileRouteTable`](https://github.com/voidzero-dev/void/blob/v1.13.1/packages/void/src/router/compile.ts#L165) がこのコードを作り、[`createHttpRouteHandler`](https://github.com/voidzero-dev/void/blob/v1.13.1/packages/void/src/runtime/routing/index.ts#L573) がリクエストのたびにハンドラを呼んでいます。

参考: https://void.cloud/guide/server-routing

## Void の defineHandler

Void の `defineHandler` は、2026-02-14 に Evan You さんが Void(当時の名前は Vite Cloud)を作り始めた[最初のコミット](https://github.com/voidzero-dev/void/commit/8d76c2d)からあります。最初は、受け取った関数をそのまま返すだけの関数でした。ハンドラに型を付けるためのものです。

```ts
// packages/vite-plugin-cloud/src/runtime/handler.ts(8d76c2d)
export function defineHandler(handler: HandlerFn): HandlerFn {
  return handler;
}
```

2日後の 2026-02-16 に、ハンドラの前に middleware を並べられるようになり([`95b9794`](https://github.com/voidzero-dev/void/commit/95b9794))、`defineHandler.withValidator()` で入力を検証できるようになりました([`2c9c80e`](https://github.com/voidzero-dev/void/commit/2c9c80e))。

v1.13.1 の[実装](https://github.com/voidzero-dev/void/blob/v1.13.1/packages/void/src/runtime/handler/index.ts#L298)は次のとおりです(型は省きました)。引数が1つなら、今も受け取った関数をそのまま返します。引数が複数なら、前に並べた middleware とハンドラをつないで、1つのハンドラにします。

```ts
// packages/void/src/runtime/handler/index.ts(v1.13.1)
export function defineHandler(...args) {
  if (args.length === 1) {
    return args[0];
  }
  const middlewares = args.slice(0, -1);
  const handler = args.at(-1);
  const composed = setHandlerComposition(
    async (c) =>
      executeComposedHandler(c, middlewares, async () => convertReturnValue(await handler(c))),
    middlewares,
    handler,
  );
  return composed;
}
```

ハンドラが返した値は、[`convertReturnValue`](https://github.com/voidzero-dev/void/blob/v1.13.1/packages/void/src/runtime/handler/response.ts#L21) で Response に変わるようになっています。

- オブジェクト・配列・数値・真偽値は JSON
- 文字列は `text/html`
- `null`・`undefined` は 204
- `Response` はそのまま

入力を検証するときは、`defineHandler.withValidator()` を使います。body・query・params に Zod や Valibot などの Standard Schema を渡すと、検証した値がハンドラの2つ目の引数に入ります。検証に失敗したときは、Void が 400 を返します。このサイトでは、記事を同期する API で使っています。

```ts
// apps/src/routes/api/blog/sync.ts
export const PUT = defineHandler.withValidator({
	body: z.object({
		slug: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,99}$/),
		markdown: z.string(),
	}),
})(async (c, { body }) => {
	const denied = requireAdminOrSyncToken(c);
	if (denied) return denied;
	const parsed = parsePostMarkdown(body.markdown);
	if (!parsed.ok) return c.json({ error: parsed.error }, 400);
	return c.json(await syncPost(c.env, body.slug, parsed.post));
});
```

`defineHandler` は、`routes/` の API だけでなく、ページの loader と Actions にも使います。loader が返したオブジェクトはページの props になり、`InferProps` で型が付きます。

```ts
// apps/src/pages/blog/[id].server.ts(抜粋)
export const loader = defineHandler(async (c) => {
	const id = Number(c.req.param("id"));
	if (!Number.isSafeInteger(id) || id < 1) return c.text("Not Found", 404);
	const post = await getPost(c.env, id, true);
	if (!post) return c.text("Not Found", 404);
	return { post };
});

export type Props = InferProps<typeof loader>;
```

このサイトでは、`defineHandler` を18か所で使っています(loader 8・Actions 4・API 6)。そのうち `withValidator` は5か所で、middleware を前に並べているところはありません。

参考: https://void.cloud/guide/server-routing#definehandler

## Hono の defineHandler

Hono の `defineHandler` の出発点は、レスポンスも検証したいという 2024-03 の要望([#2439](https://github.com/honojs/hono/issues/2439))です。

2026-10-06 に、yusukebe さんが [#5531](https://github.com/honojs/hono/pull/5531) を出しました。最初の名前は `validatedHandler` で、リクエストとレスポンスの検証を1か所に書くための関数でした。PR の本文には、検証を書き忘れたコードをよく見るので、書き忘れないようにしたい、AI エージェントにも同じことが言える、と書かれています。

```ts
// #5531 の最初の案(本文の例を短くしたもの)
import { validatedHandler } from 'hono/validator'

const handler = validatedHandler({
  json: UserSchema,
  response: ResponseSchema,
  handle: async (c) => {
    const { name, age } = c.req.valid('json')
    c.status(201)
    return { ok: true }
  },
})
```

翌日の 10-07 に、ashunar0 さんが試した感想と、middleware を渡せるようにするプロトタイプを送りました。yusukebe さんはそれを受けて、名前を `defineHandler` に変えました。そのときのコメントに、Void に形を合わせたと書かれています。

> The shape is aligned with `defineHandler` in Void, which is built on Hono, so handlers can move between the two.

middleware の渡し方も、オプションではなく、Void と同じく引数に前から並べる形になりました。

そのあとは、次のように進みました。

- 10-08: v5 のブランチの `hono/factory` へ experimental として入る
- 12-03: 入口が `hono/handler` に移る([#5693](https://github.com/honojs/hono/pull/5693))
- 12-08: [5.0.0](https://github.com/honojs/hono/releases/tag/v5.0.0) で出る(この時点でも、まだ experimental)

#5693 では `composeHandlers()` も入り、ハンドラが throw したときも、middleware の `await next()` より後ろが動くようになりました。この問題を報告した [#5689](https://github.com/honojs/hono/issues/5689) には、Void の `routes/` でも同じことが起きると書かれています。

使い方は、ドキュメントの [Handler Helper](https://hono.dev/docs/helpers/handler) にあります。値を返すと Response に変わり、middleware はハンドラの前に並べます。

```ts
import { defineHandler, defineMiddleware } from 'hono/handler'

app.get('/ping', defineHandler(() => ({ pong: true })))

const auth = defineMiddleware<{ Variables: { user: User } }>(async (c, next) => {
  c.set('user', await getUser(c))
  await next()
})

app.get('/me', defineHandler(auth, (c) => c.get('user')))
```

検証するときは、先にオプションを渡します。param・query・header・cookie・form・json・body のそれぞれに、Standard Schema か関数を渡せます。`response` を足すと、返した値も検証されます。失敗すると `HTTPException` が throw されるので、`onError` で扱えます(リクエストは 400、レスポンスは 500)。

```ts
app.post(
  '/users/:id',
  defineHandler({
    param: z.object({ id: z.string() }),
    json: z.object({ name: z.string() }),
  })((c, { param, json }) => {
    return { id: param.id, name: json.name }
  })
)
```

v5.0.0 の[実装](https://github.com/honojs/hono/blob/v5.0.0/src/helper/handler/define-handler.ts#L257)で、戻り値を Response に変える `toResponse` は次のとおりです。規則は Void とほぼ同じですが、JSX と `html` タグも HTML として返します。また、Response は `c.json()` や `c.html()` で作ります。

```ts
// src/helper/handler/define-handler.ts(v5.0.0)
const toResponse = (c: Context, result: unknown): Response | Promise<Response> => {
  if (result instanceof Response) {
    return result
  }
  if (result === null || result === undefined) {
    return c.body(null, 204)
  }
  // JSX and `html` tagged templates are HtmlEscaped objects
  return typeof result === 'string' || (result as HtmlEscaped).isEscaped
    ? c.html(result as string)
    : c.json(result as never)
}
```

## 同じところ・違うところ

この記事を書いたことで、2つは形が似ているものの、別のものだと気づくことができました。違いを表にまとめます。

|                      | Void                                   | Hono 5                                         |
| -------------------- | -------------------------------------- | ---------------------------------------------- |
| 始まり               | 2026-02、型を付けるため                | 2026-10、検証のため                            |
| middleware           | 引数に前から並べる                     | 同じ                                           |
| 戻り値の変換         | JSON・HTML・204                        | ほぼ同じ(JSX も HTML になる)                   |
| 返した値のステータス | 200 になる                             | `c.status()` が効く                            |
| 検証の書き方         | `defineHandler.withValidator({…})(fn)` | `defineHandler({…})(fn)`                       |
| 検証できる場所       | body・query・params                    | param・query・header・cookie・form・json・body |
| レスポンスの検証     | なし                                   | あり                                           |
| throw したとき       | `routes/` は `next()` の後ろが動かない | 動く                                           |
| ページの loader      | 使える                                 | 機能がない                                     |
| 動く Hono            | 4・5(1.19.0 から)                      | 5                                              |

## 動かしてみる: c.status() が効かない

`c.status()` と `c.header()` のあとで値を返すと、Void と Hono 5 で結果が変わります。

```ts
// routes/api/maintenance.ts
import { defineHandler } from 'void';

export const GET = defineHandler((c) => {
  c.status(503);
  c.header('Retry-After', '120');
  return { message: 'Down for maintenance' };
});
```

void 1.18.1 のアプリで試すと、次のようになりました。dev でも preview でも同じです。

| 書き方                           | ステータス | Retry-After |
| -------------------------------- | ---------- | ----------- |
| ページの loader で値を返す       | 503        | 120         |
| `routes/` で値を返す             | 200        | なし        |
| `routes/` で `c.json()` を返す   | 503        | 120         |

Hono 5 の `defineHandler` では、503 になり、ヘッダーも残ります。

Void は `Response.json()` で新しく Response を作っていて、`c` を見ていません。Hono は `c.json()` で作るので、`c.status()` と `c.header()` が効きます。ページの loader は [#788](https://github.com/voidzero-dev/void/pull/788) で `c.status()` を見るようになりましたが、`routes/` は 1.19.0 のソースでもそのままです。

今は `return c.json(data, 503)` と書けば効きます。ただ、そう書くと、型付きのクライアントでこのルートのレスポンスの型がなくなります。

Issue([#1463](https://github.com/voidzero-dev/void/issues/1463))を立てて、直す PR([#1469](https://github.com/voidzero-dev/void/pull/1469))を draft で出しています。再現用のリポジトリは https://github.com/Koutaro-Hanabusa/void-routes-status-repro です。

## Void で Hono 5 の defineHandler を使える？

2026-12-20 に [#1417](https://github.com/voidzero-dev/void/pull/1417) がマージされ、2026-12-22 の 1.19.0 から、Void は Hono 4 と 5 のどちらでも動くようになりました。peer dependencies の範囲は `^4.13.26 || ^5.0.3` です。

Void の `createHttpRouteHandler` に Hono 5.0.4 の `defineHandler` を渡して試した範囲では、Hono 5 の `defineHandler` も動きました。返ってくるのは Hono が `c.json()` で作った Response なので、さきほどの `c.status(503)` も効きます。

ただ、[ドキュメント](https://void.cloud/integrations/hono#hono-4-and-hono-5)には、`defineHandler` と `defineMiddleware` は `void` から import し続けるように書かれています。型付きの fetch クライアントとページの props は、Void の `defineHandler` から型を取るためです。

## まとめ

今日は、Void と Hono 5 の `defineHandler` を見てきました。

Void の `defineHandler` は、2026-02 に型を付けるために生まれ、middleware と検証を足しながら、`routes/`・loader・Actions で使われるようになりました。
Hono の `defineHandler` は、2026-10 に検証の書き忘れをなくすために生まれ、名前と形を Void に合わせて、5.0.0 で experimental として入りました。

形は同じでも、中身には違いがあります。値を返したときに `c.status()` と `c.header()` が効くかどうかと、throw したときに middleware の `next()` の後ろが動くかどうかです。前者は Issue を立てて、直す PR を出しています。
Void のアプリでは、ドキュメントのとおり `void` から import するのがよさそうです。

先取りどころか、実際は Evan さんが先に作っていて、あとから Hono が形を合わせていたのがおもしろかったです。
同じものだと思っていましたが、この記事を書いたおかげで違うところに気付き、コントリビュートのチャンス？が転がってきたのもおもしろいですw

明日はなんと最終日です！
