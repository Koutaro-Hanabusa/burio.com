---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 19日目]Vite Task のキャッシュを理解する"
tags: ["voidzero", "viteplus"]
published: true
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」19日目の記事です。

18日目では、Vite+ がどんなものなのかを見ました。
今日はその中でも目玉になりうる、Vite Task を見ていきたいと思います。

Vite Task のいちばんの特徴は、タスクが何を読むのかを書かなくても、キャッシュが効くことだと思います。
今日は、そのキャッシュのしくみと、それを支えている fspy を、実際にフォークして動かしながら見ていきます。
最後に、Turborepo と速さも比べてみます。

![プロダクトマップ上の Vite Task の位置](./images/voidzero-vite-task-cache-map.png)

## キャッシュのしくみ

Vite Task は、タスクが成功すると(exit code 0)、ターミナルの出力と、書き込んだファイルを保存します([Task Caching](https://viteplus.dev/guide/cache))。
次に実行するときは、引数、環境変数、入力ファイルの3つが前回から変わっていないかを確かめます。
どれも変わっていなければキャッシュヒットで、保存しておいた出力をリプレイし、ファイルを戻して、コマンド自体は実行しません。

ここでいう環境変数は、すべての環境変数ではなく、`cache.env` に書いたものと、`vp build` のようなツールが自分から伝えたものだけです。

外れたときは、実行しつつ、なぜキャッシュにヒットしなかったのかを表示してくれます。

```
$ vp lint ○ cache miss: 'src/utils.ts' modified, executing
$ vp build ○ cache miss: env 'VITE_GREETING' changed, executing
$ vp test ○ cache miss: args changed, executing
```

なお、キャッシュされるのは `vite.config.ts` の `run.tasks` に書いたタスクだけで、`package.json` の scripts はデフォルトではキャッシュされません(`run.cache.scripts` で変えられます)。

キャッシュは `node_modules/.vite/task-cache` に保存されます。
手元の `v24/cache.db` をのぞいてみると、中身は SQLite で、`cache_entries` と `task_fingerprints` の2つのテーブルがありました。

## 自動キャッシュ

Vite Task では、設定時に input と output を記述する必要が無く、Vite Task 側がよしなに判定してくれるという便利機能付きです。

### Turborepo の場合

たとえば Turborepo では、`turbo.json` にタスクごとの `inputs` と `outputs` を書きます([Configuring tasks | Turborepo](https://turborepo.dev/docs/crafting-your-repository/configuring-tasks))。

```json
{
  "tasks": {
    "build": {
      "outputs": ["dist/**"]
    },
    "spell-check": {
      "inputs": ["**/*.md", "**/*.mdx"]
    }
  }
}
```

`inputs` を省くと、そのパッケージの中で Git の管理下にあるファイルすべてが入力になります。
ただ、パッケージの外にあるファイル、たとえばリポジトリのルートの `tsconfig.json` は入らないので、`$TURBO_ROOT$/tsconfig.json` のように自分で書き足す必要があります([Configuration | Turborepo](https://turborepo.dev/docs/reference/configuration#inputs))。

`outputs` はもっと大事で、書かなければファイルを何もキャッシュしません。
キャッシュが当たってもログが再生されるだけで、`dist` は戻ってきません。

### Vite Task の場合

Vite Task では、どちらも書かなくてかまいません。

```ts
import { defineConfig } from "vite-plus";

export default defineConfig({
  run: {
    tasks: {
      build: "vp build",
    },
  },
});
```

Vite Task は、コマンドが実行中に実際に触ったファイルを記録し、それを入力にします([Automatic Data Tracking | Vite+](https://viteplus.dev/guide/automatic-data-tracking))。
読んだファイル、存在を確かめたパス、一覧を取ったディレクトリ、書いたファイルを記録します。
存在を確かめたパスには、なかったものも含まれます。あとからそのファイルが作られれば、キャッシュは外れます。
書いたファイルは出力として保存され、キャッシュが当たったときに戻されます。

ただし、自動の記録にも限界があります([Limitations](https://viteplus.dev/guide/automatic-data-tracking#limitations))。
環境変数の読み取りは記録できず、記録したパスが入力なのか、生成された出力なのか、ツールのキャッシュなのかを見分けられないこともあります。
そういうときは `cache.input` と `cache.output` で上書きでき、`input: [{ auto: true }, '!dist/**']` のように書けば、自動の記録を残したままパスを足したり外したりできます。
`vp build` は Vite が必要な情報を自分から伝えるので、この限界は当てはまらず、上のように何も書かなくてかまいません。

実際に、このブログの `build` を `vp run --cache` で一度実行し、キャッシュの中身を見てみました。
`build` は `package.json` の scripts に書いてあるので、`--cache` を付けてキャッシュを有効にしています。
記録されていたパスは 12,255 件で、内訳は次のとおりです。

| 種類 | 件数 |
| --- | --- |
| 中身のハッシュを持つファイル | 5,906 |
| なかったパス | 3,950 |
| フォルダ | 2,399 |

なかったパスは、`.postcssrc.json` や `postcss.config.ts` のように、設定ファイルを探して見つからなかったものです。
また、9,810 件は `node_modules` の中のファイルで、ほかにもリポジトリのルートの `tsconfig.json`・`package.json`・`bun.lock` が入っていました。
どれも `apps/web` パッケージの外にあるファイルです。

出力も、`dist` だけでなく `.cloudflare` と `.void` の中まで、合わせて 352 ファイルがアーカイブされていました。
Turborepo で `outputs` に `dist/**` とだけ書いていたら、`.cloudflare` の中身はキャッシュから戻らないところでした。
これだけのものを手で書くのは現実的ではないので、自動で記録してくれるのはかなりありがたいです。

もう一度実行すると、キャッシュが当たって、2.61秒かかっていた `build` が0.22秒で終わりました。

## fspy でファイルアクセスを横取りする

ここまで見てきた自動キャッシュを支えているのが、`fspy` という crate です。

プログラムがファイルを読むとき、最後は OS(カーネル)にファイルを開く命令をします。
fspy は、その命令の途中に割り込んで、どのパスを触ったかを記録することで自動でのキャッシュを実現しています。

Linux ではカーネルへの頼みごと(システムコール)そのものを、macOS と Windows ではその手前のライブラリの関数呼び出しを横取りしています。
fspy はこの違いを吸収して、どの OS でも「触ったファイルの一覧」を同じ形で返してくれます。

くわしい説明は [fspy の README](https://github.com/voidzero-dev/vite-task/blob/b414705dcbf3ab92ea192326ffc7cce225a3952a/crates/fspy/README.md) にまとまっています。

### 動かしてみる

fspy が実際に何を記録するのかを、vite-task を[フォーク](https://github.com/Koutaro-Hanabusa/vite-task)して確かめてみました。
vite-task には、渡したコマンドを fspy の下で実行し、触ったパスを1行ずつ出す CLI(`crates/fspy/examples/cli.rs`)が入っているので、これを使います。

手順は [vite-task-cache-playground](https://github.com/Koutaro-Hanabusa/vite-task-cache-playground) にまとめました。
ビルドには nightly の Rust が要るので(`-Z bindeps` を使うため)、rustup を用意します。
手元には rustup を入れていないので、nix で一時的に用意して動かしました。

```sh
git clone https://github.com/Koutaro-Hanabusa/vite-task-cache-playground.git
cd vite-task-cache-playground/fspy
nix shell nixpkgs#rustup -c ./build-fspy.sh # rustup が入っていれば ./build-fspy.sh だけでよい
./run.sh
```

`build-fspy.sh` は vite-task を b414705d で取ってきて CLI をビルドし、`run.sh` は実験を流して結果を `results/` に保存します。
ビルドは14秒ほどで終わりました。

まず、本物の node で、ファイルを読む・ディレクトリの一覧を取る・書く・ないファイルを読む・子プロセスで読む、を順に実行しました。
記録は48件で、それぞれの操作は次のように残りました。

| 操作 | fspy の記録 |
| --- | --- |
| `readFileSync("fixtures/input.txt")` | `Read("…/fixtures/input.txt")` |
| `readdirSync("fixtures")` | `ReadDir("…/fixtures")` |
| `writeFileSync("out/output.txt", …)` | `Write("…/out/output.txt")` |
| `readFileSync("fixtures/missing.txt")`(ないファイル) | `Read("…/fixtures/missing.txt")` |
| 子プロセスの node で `readFileSync("fixtures/child.txt")` | `Read("…/fixtures/child.txt")` |

ないファイルを読もうとした分も、`Read` として残っています。
fspy が記録するのは「どのパスを、どう触ったか」だけで、ファイルがあったかどうかまでは記録しません。
それを調べて「なかったパス」として扱っているのは、Vite Task の側です。
また、子プロセスが読んだファイルも、同じ記録にまとめて入りました。

次に、vite-plus の `node` シム経由で `package.json` を1回だけ読んでみると、記録は89件に増えました。
シムが Node.js のバージョンを決めるために、`.node-version`・`package.json`・`.nvmrc` を今いるディレクトリから `/` まで探していて、その分も記録に入るためです。
探すディレクトリの数が変わるので、件数は実行する場所によって変わります。

確かめた環境は、Apple M4、macOS 27.0.1、Node.js 26.15.1、vite-task b414705d です。
件数には、macOS がプロセスの起動時に読むファイル(`Info.plist` や `~/.CFUserTextEncoding` など)も入るので、実行する環境によって変わります。
ここの件数は、ターミナルから実行したときのものです。
キャッシュが当たる・外れる・ファイルが戻る様子も、同じリポジトリの `cache/` で確かめられるようにしてあります。

## Turborepo と速さを比べる

設定の手間は Vite Task のほうが少ないですが、速さはどうなのかも気になったので、測ってみました。
計測に使ったリポジトリは [turborepo-vite-task-benchmark](https://github.com/Koutaro-Hanabusa/turborepo-vite-task-benchmark) です。

### 計測環境

- Apple M4、macOS 27.0.1、Node.js 24.20.0
- 対象: pnpm ワークスペース(`packages/core` → `packages/ui` → `apps/web` の3パッケージ、どれも Vite)
- Turborepo 2.11.5、Vite+ 1.9.0
- lint・fmt・test・build の4つを、キャッシュが当たったときと当たらないときの両方で実行
- hyperfine 2.0.0 で、warmup 2回・本計測10回。時間は中央値と最小〜最大、メモリは最大 RSS の中央値

Vite Task は Node の上で動くので、そろえるために、どちらも `node_modules/.bin` から実行しています(Node の起動時間も含みます)。
測ったあとに、当たったときは3パッケージすべてでキャッシュが当たっていること、当たらないときは3パッケージすべてが実行されていることを確かめました。

計測には、次のコマンドを使いました(lint の場合)。

```sh
# キャッシュが当たったとき
hyperfine --warmup 2 --runs 10 --export-json lint.json \
  -n turbo "node_modules/.bin/turbo run lint --cache=local:rw --cache-dir=.cache/turbo" \
  -n "Vite Task" "node_modules/.bin/vp run -r --parallel --cache lint"

# キャッシュが当たらないとき
hyperfine --warmup 2 --runs 10 --export-json lint-miss.json \
  --prepare true --prepare "node_modules/.bin/vp cache clean" \
  -n turbo "node_modules/.bin/turbo run lint --cache=local:w --cache-dir=.cache/turbo" \
  -n "Vite Task" "node_modules/.bin/vp run -r --parallel --cache lint"
```

キャッシュが当たらないときは、Turborepo には `--cache=local:w` で、キャッシュを読まずに実行して書き込みだけをさせています。
Vite Task には同じオプションがないので、実行の前に毎回 `vp cache clean` でキャッシュを消しています(`--prepare` で行うので、この時間は含みません)。
`--prepare` は `-n` で並べたコマンドと同じ順に対応するので、turbo の前には何もしない `true` を、Vite Task の前には `vp cache clean` を実行しています。
どちらも、タスクを実行してキャッシュに書き込むところまでの時間です。

### キャッシュが当たったとき

| タスク | ランナー  | 時間   | 最小〜最大  | メモリ |
| ------ | --------- | ------ | ----------- | ------ |
| lint   | Turborepo | 61 ms  | 59〜72 ms   | 42 MiB |
|        | Vite Task | 100 ms | 92〜113 ms  | 68 MiB |
| fmt    | Turborepo | 63 ms  | 60〜69 ms   | 42 MiB |
|        | Vite Task | 94 ms  | 93〜110 ms  | 68 MiB |
| test   | Turborepo | 65 ms  | 61〜74 ms   | 42 MiB |
|        | Vite Task | 100 ms | 95〜111 ms  | 69 MiB |
| build  | Turborepo | 64 ms  | 60〜100 ms  | 42 MiB |
|        | Vite Task | 97 ms  | 94〜108 ms  | 68 MiB |

どのタスクでも Vite Task のほうが遅く、Turborepo の1.5〜1.6倍の時間がかかりました。
時間の差にすると、31〜39 ms です。
メモリも、Turborepo の約42 MiB に対して、Vite Task は約68 MiB でした。

### キャッシュが当たらないとき

| タスク | ランナー  | 時間   | 最小〜最大  | メモリ  |
| ------ | --------- | ------ | ----------- | ------- |
| lint   | Turborepo | 295 ms | 292〜320 ms | 112 MiB |
|        | Vite Task | 242 ms | 235〜252 ms | 112 MiB |
| fmt    | Turborepo | 293 ms | 291〜311 ms | 111 MiB |
|        | Vite Task | 241 ms | 236〜301 ms | 112 MiB |
| test   | Turborepo | 457 ms | 451〜505 ms | 111 MiB |
|        | Vite Task | 409 ms | 397〜423 ms | 113 MiB |
| build  | Turborepo | 678 ms | 674〜710 ms | 110 MiB |
|        | Vite Task | 460 ms | 453〜494 ms | 112 MiB |

こちらは逆に、どのタスクでも Vite Task のほうが速く、Turborepo は Vite Task の1.1〜1.5倍の時間がかかりました。
キャッシュが当たらないときの Vite Task は、fspy でファイルアクセスを記録しながら実行していますが、それでも速い結果になりました。
メモリはどちらも約110 MiB で、差はほとんどありませんでした。
リモートキャッシュは比べていません。
また、3パッケージの小さなワークスペースを macOS で測っただけなので、規模や OS が違えば結果も変わるかもしれません。

## まとめ

Vite Task の魔法の部分を、少しは理解できたのかなと思いました。

速さだけで比べると、実はキャッシュが当たったときは Turborepo のほうが速かったですw
それでも、input を書く手間が減って、よしなにやってくれるのはかなり楽だなと思っています。
Vite+ という統合されたツールチェインの中で、ほかに設定ファイルを作らずに使えることも考えると、十分だと思います。
ちなみに、最近の VoidZero はパフォーマンス改善のスピードが驚くほど速いので、すぐに追い抜くかもしれませんね！

しっかりとした説明は、作者の wan9chi さんの [Vue Fes Japan 2026 での登壇](https://vuefes.jp/2026/speaker/wan9chi)を見るのがいいかもしれません。
まだアーカイブは公開されていないので、楽しみにしておきましょう！
