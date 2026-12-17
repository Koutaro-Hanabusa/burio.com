---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 18日目]Vite+ ってなんだ？"
tags: ["voidzero", "viteplus"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」18日目の記事です。

今日からの3日間は Vite+ を見ていきます。
1日目でも少し書きましたが、私は Vite+ をアルファ版のときから使っていて、Vue Fes Japan 2026 で発表もしました。スライドはこちらです。

https://slide.burio16.com/vite-plus-retro-v2/

今日は、Vite+ がなんなのか、なんで作られたのかを見たあと、使っていて気になった2つのことを調べてみます。

![プロダクトマップ上の Vite+ の位置](./images/voidzero-what-is-vp-map.png)

## Vite+ ってなんだ？

Vite+ は、Web 開発に使うツールを `vp` という1つのコマンドにまとめた統合ツールチェーンです。
2026年3月13日にアルファ版が公開され([Announcing Vite+ Alpha](https://voidzero.dev/posts/announcing-vite-plus-alpha))、7月2日にベータ版([Announcing Vite+ Beta](https://voidzero.dev/posts/announcing-vite-plus-beta))、9月28日に 1.0 になりました([Announcing Vite+ 1.0](https://voidzero.dev/posts/announcing-vite-plus-1-0))。
執筆時点の最新は [v1.11.0](https://github.com/voidzero-dev/vite-plus/releases/tag/v1.11.0) です。

実は、2025年10月に発表されたときの Vite+ は、有料の製品になる予定でした。
個人や OSS、小さな会社は無料で、スタートアップは年額の定額、大企業は個別の料金にして、得たお金を Vite+ を支える OSS に回す、という計画です([Announcing Vite+](https://voidzero.dev/posts/announcing-vite-plus))。
ですが、アルファ版の公開とあわせて MIT ライセンスの OSS になりました。
どの機能を有料にするかを議論するのに疲れた、とも書かれています([Announcing Vite+ Alpha](https://voidzero.dev/posts/announcing-vite-plus-alpha))。

`vp` のコマンドと、中で動いているツールは次のとおりです([Getting Started](https://viteplus.dev/guide/))。
ほとんどがここまでの回で見てきたツールなので、対応する回も並べておきます。

| コマンド                | 中で動いているもの                    | 回           |
| ----------------------- | ------------------------------------- | ------------ |
| `vp dev` / `vp build`   | Vite(Rolldown・Oxc)                   | 2・3日目     |
| `vp test`               | Vitest                                | 5・6日目     |
| `vp lint` / `vp fmt`    | Oxlint / Oxfmt                        | 9日目        |
| `vpx`                   | oxc-node(TS のファイルを実行する)     | 14日目       |
| `vp run`                | Vite Task                             | 19日目       |
| `vp pack`               | tsdown                                | 20日目(予定) |
| `vp install` / `vp env` | パッケージマネージャと Node.js の管理 | —            |

`vp check` を使うと、フォーマット・lint・型チェックを1回でまとめて実行することもできます。

設定も `vite.config.ts` 1つにまとまります。
このブログのリポジトリでは、次のように書いています(中身は省略しています)。

```ts
import { defineConfig } from "vite-plus";

export default defineConfig({
	test: { ... }, // Vitest
	fmt: { ... }, // Oxfmt
	lint: { ... }, // Oxlint
});
```

ちなみに、Vite+ という名前ですが、アプリのビルドが Vite でなくても入れられます。
`vp build` などの組み込みのコマンドとは別に、`package.json` の scripts は `vp run <script>` で動かせるからです([Built-in Commands vs Scripts](https://viteplus.dev/guide/run#built-in-commands-vs-scripts))。
私のスライドのリポジトリも、Next.js の `next build` はそのままで Vite+ に移行しました([PR #220](https://github.com/Koutaro-Hanabusa/myslides/pull/220))。

なので、Vite+ という名前は少し分かりにくいと思っています。
Vite+ Beta が Hacker News に出たときも、「名前に + が付いているとサブスクを連想する」「Vite がよくなったものではないので紛らわしい」といったコメントが付いていました([Hacker News](https://news.ycombinator.com/item?id=48760325))。
最初の発表では `vite test` や `vite lint` のように `vite` コマンドを広げる形で紹介されていたので([Announcing Vite+](https://voidzero.dev/posts/announcing-vite-plus))、そのころは Vite+ という名前がしっくりきていたのかもしれません。
今は VoidZero から Void も出ているので、社名に合わせて Zero のような名前にしたほうがかっこよかったのでは、とたまに思います w(GitHub で検索すると出てくるので、既出っぽいです)
命名についての議論などご存知のかたがいたら是非教えてください！

## なんで作られた？

[Why Vite+?](https://viteplus.dev/guide/why) によると、今の JavaScript の開発では、Node.js のようなランタイム、パッケージマネージャ、開発サーバー、リンター、フォーマッター、テストランナー、バンドラー、タスクランナー、そしてどんどん増える設定ファイルが必要になります。
しかも、チームごとに違う組み合わせを使っていることも多く、依存関係のバージョンがずれたり、ビルドが遅くなったり、コードの品質が落ちたりする、と書かれています。

そこで Vite+ は、これらを1つのパッケージにまとめ、`vp dev`・`vp check`・`vp test`・`vp build` という同じ入口から使えるようにしています。
Vite がフロントエンドのツールのしくみを考え直して大きく速くしたように、同じ考え方を開発の流れ全体に広げる、というのが Vite+ の考え方のようです。

同じページには、Rust で書かれたツールチェーンの多くは、速い一方で既存のツールと互換性がなかったり、JavaScript で拡張できなかったりする、とも書かれています。
Vite+ は、15日目で見た napi-rs で Rust と JavaScript をつなぐことで、設定や拡張は JavaScript のまま書けるようにしています。

開発に使うツールを1つにまとめようとした例としては、以前に Rome がありました。
Rome は formatter・linter・bundler などをまとめることを目指していましたが([rome/tools](https://github.com/rome/tools))、2023年にリポジトリがアーカイブされ、今は公式のフォークである Biome が引き継いでいます([Announcing Biome](https://biomejs.dev/blog/annoucing-biome))。

## 気になったこと

使っていて気になったことが2つあったので、調べてみました。

### `vpr` が `vp run` として動くしくみ

Vite+ では、`package.json` の scripts を `vp run <script>` で動かします。
`vpr` はその短縮形で、`vpr build` と書くと `vp run build` と同じになります([Run](https://viteplus.dev/guide/run))。
名前が違うだけで、なぜ `run` が付いたことになるのかが気になりました。

手元で `vpr` の場所を見ると、2つ出てきます。

```sh
$ which -a vpr
~/.vite-plus/bin/vpr
./node_modules/.bin/vpr
```

1つめはグローバルに入れた `vp` のもの、2つめはプロジェクトに入れた `vite-plus` パッケージのものです。
ふだんターミナルで打っているのは、先に見つかる1つめです。

#### グローバルの `vpr`

グローバルの `vpr` は、Rust で書かれた `vp` 本体へのシンボリックリンクでした。

```sh
$ ls -l ~/.vite-plus/bin
node -> ~/.vite-plus/current/bin/vp
npm -> ~/.vite-plus/current/bin/vp
npx -> ~/.vite-plus/current/bin/vp
vp -> ~/.vite-plus/current/bin/vp
vpr -> ~/.vite-plus/current/bin/vp
vpx -> ~/.vite-plus/current/bin/vp
```

`vp` は起動すると、まず `argv[0]`、つまり自分がどの名前で呼ばれたかを見ます([main.rs#L540-L549](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/crates/vp_global_cli/src/main.rs#L540-L549))。
名前が `vpr` なら([shim/mod.rs#L187-L189](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/crates/vp_global_cli/src/shim/mod.rs#L187-L189))、`vpr` 用の処理に進みます([shim/dispatch.rs#L957-L966](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/crates/vp_global_cli/src/shim/dispatch.rs#L957-L966))。

```rust
// `vpr` is a shim, not a subcommand, so no subcommand was written.
match super::delegate::execute(cwd_buf, "run", args, None).await {
```

そこでは、`run` というコマンド名を付けて、プロジェクトに入っている `vite-plus`(なければグローバルのもの)に処理を渡しています([vpr.rs#L31-L32](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/crates/vp_global_cli/src/commands/vpr.rs#L31-L32))。

1つのプログラムを `ls` や `cp` などいろいろな名前で呼び出せるようにしている、BusyBox と同じやり方ですね。
上の一覧のとおり、`node`・`npm`・`npx` も同じ `vp` へのリンクになっていて、同じしくみでプロジェクトに合ったバージョンの Node.js や npm を起動しています([Environment](https://viteplus.dev/guide/env))。

#### プロジェクトの `vpr`

プロジェクトの `vite-plus` パッケージでも、`package.json` の `bin` に `vp`・`vpr`・`vpx` の3つが並んでいます([package.json](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/packages/cli/package.json#L16-L20))。

```json
"bin": {
  "vp": "./bin/vp",
  "vpr": "./bin/vpr",
  "vpx": "./bin/vpx"
},
```

ところが、`bin/vpr` は `bin/vp` と同じ `dist/bin.js` を読み込むだけです([bin/vpr](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/packages/cli/bin/vpr))。
`vpx` だけは、別の `dist/vpx-bin.js` を読み込んでいます。

```js
await import('../dist/bin.js');
```

見分けているのは、読み込まれた先の `bin.ts` です([bin.ts#L124-L131](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/packages/cli/src/bin.ts#L124-L131))。

```ts
// `vpr` is shorthand for `vp run`: the bin/vpr shim imports this file
// unchanged (argv0 tells them apart, like the Rust shim dispatch), and the
// rewrite happens here, after -C consumption, so `vpr -C <dir> <task>`
// orders itself correctly by construction.
if (path.basename(process.argv[1] ?? '') === 'vpr') {
  args = ['run', ...args];
  process.argv = process.argv.slice(0, 2).concat(args);
}
```

起動したファイルの名前が `vpr` なら、引数の先頭に `run` を足しているだけでした。
コメントにあるとおり、Rust 側と同じ考え方です。

ただ、コメントでは「argv0 で見分ける」と書かれていますが、Node.js では `process.argv[0]` は `node` 自体のパスです。
`node_modules/.bin/vpr` から起動すると、`process.argv[1]` に `.../.bin/vpr` が入るので、実際に見ているのはこちらです。
Rust の `vp` はそれ自体が実行ファイルなので、`argv[0]` に `vpr` が入ります。

また、コメントによると、この書き換えは作業ディレクトリを指定する `-C <dir>` を取り除いたあとに行われています。
先に `run` を足すと `run -C <dir> <task>` という並びになってしまうので、順番に意味があるようです。

#### その先

どちらの入口から来ても、最後は `dist/bin.js` の中で `run` 付きの引数になります。
`bin.ts` の冒頭のコメントにも、グローバルの `vp` はプロジェクトの `vite-plus` を探して、その `dist/bin.js` を直接実行すると書かれています([bin.ts#L1-L11](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/packages/cli/src/bin.ts#L1-L11))。

ここで `create` や `migrate` などいくつかのコマンドは JavaScript 側で処理し、それ以外は Rust 側に任せる、という分担になっています。
`run` は Rust 側の担当で、引数は `rustCliArgs` として napi-rs のバインディングの `run()` に渡されます([bin.ts#L181-L199](https://github.com/voidzero-dev/vite-plus/blob/5f9a1148b4d59414dd658a3725914171a8478706/packages/cli/src/bin.ts#L181-L199))。
`vp run` の中で動いている Vite Task は、明日見ていきます。

ソースは v1.11.0 のものを読みました。
手元の v1.9.0 でも、`dist/bin.js` に同じ書き換えがあり、グローバルの `vpr --help` が `vp run` のヘルプを出すことを確認しています。

### 気になっている機能：`vp release`

Vite+ にも、`vp pm publish` でパッケージマネージャの publish を呼ぶコマンドはあります([publish](https://viteplus.dev/guide/package-management/publish))。
ただ、バージョンを決めて changelog や git tag を作るところまでまとめて面倒を見るコマンドはまだありません。
手元の v1.9.0 で `vp release` を実行すると `Command 'release' not found` になり、v1.10.0・v1.11.0 のリリースノートにもそれらしい追加はありませんでした。

2026年3月27日に、[Issue #1169](https://github.com/voidzero-dev/vite-plus/issues/1169) で「nx release のように、dry-run や publish のスキップができるリリース管理が欲しい」という要望が出ました。
その翌日、ubugeeei さんが [PR #1180](https://github.com/voidzero-dev/vite-plus/pull/1180) を出しています。

PR の `vp release` では、次のようなことができます。

- Conventional Commits のコミット履歴から、バージョンの上げ幅を決める
- changelog と git tag を作る
- パッケージマネージャの publish を使って公開する
- `--dry-run` で、公開する前に試せる
- trusted publishing の設定をチェックする

追加は 9,867行と大きく、PR の説明にも「かなり大きいので、参考実装として扱って範囲を絞ってほしい」と書かれています。

PR 上では、Issue を立てた alvarosabu さんが nx release のドキュメントを紹介したのに対し、cpojer さんが「Vite+ でどう動くのかを説明する、独自のドキュメントが必要」と返しています。
9月12日には fengmk2 さんが「この機能を Q4 のロードマップに入れる予定」「モノレポの npm パッケージの公開にとても便利」とコメントしていますが、執筆時点(12月17日)ではまだ draft のままです。

今のところ、バージョン上げや changelog を自動でやりたければ、changesets などを別に用意することになります。
Vite+ がまとめているのは開発からビルド、publish の呼び出しまでで、リリースの準備はまだ外にある、という見方ができそうです。
私はデザインシステムで changesets を使っていて、major などの上げ幅を手で判断して changeset のファイルを作り、パッケージを更新しています。
`vp release` が入ったら、こちらに乗り換えたいと思っています。
Conventional Commits から上げ幅を自動で決めるとなると、人がコミットメッセージを書く場合は `feat!:` の付け忘れのような漏れがありそうです。
ただ、AI にコミットを書かせることが増えた今なら、そこまで心配しなくてもよいのかもしれません。

## まとめ

Vite+ は、ここまでの回で見てきた Vite・Vitest・Oxc・tsdown・Vite Task を `vp` という1つのコマンドから使えるようにした統合ツールチェーンでした。
以前 Rome が目指していた「開発に使うツールを1つにまとめる」という道を、VoidZero が形にしつつあるのはとても素晴らしいと思います。
`vpr` は、グローバルの Rust の `vp` でも、プロジェクトの JavaScript の入口でも、起動した名前を見て `vp run` に読み替えているだけで、そこから先は napi-rs を通して Rust 側に渡っていました。

`vp release` はまだ PR の段階ですが、入れば公開まで `vp` で完結しそうなので楽しみです。
明日は、`vp run` の中で動いている Vite Task のキャッシュを見ていきます。
