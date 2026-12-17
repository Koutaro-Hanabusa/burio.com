---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 19日目]Vite Task のキャッシュを理解する"
tags: ["voidzero", "viteplus"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」19日目の記事です。

18日目では、Vite+ がどんなものなのかを見ました。
今日はその中でも目玉になりうる、Vite Task を見ていきたいと思います。

Vite Task のいちばんの特徴は、タスクが何を読むのかを書かなくても、キャッシュが効くことだと思います。
今日は、そのキャッシュのしくみと、それを支えている fspy を、実際にフォークして動かしながら見ていきます。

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

## 入力を書かなくていい

タスクのキャッシュで難しいのは、そのタスクが何を読んで、何を書くのかを正しく知ることです。
読むものを書き漏らすと、ファイルを変えたのにキャッシュが当たり、古い結果が返ってきます。
逆に広く書きすぎると、関係のない変更でもキャッシュが外れます。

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
記録するのは、読んだファイル、存在を確かめたパス、一覧を取ったディレクトリ、書いたファイルの4つです。
存在を確かめたパスには、なかったものも含まれます。あとからそのファイルが作られれば、キャッシュは外れます。
書いたファイルは出力として保存され、キャッシュが当たったときに戻されます。

実際に、このブログの `build` を `vp run --cache` で一度実行し、キャッシュの中身を見てみました。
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

## fspy でファイルアクセスを横取りする

- 記録しているのは vite-task の `fspy` crate(https://github.com/voidzero-dev/vite-task/blob/b414705dcbf3ab92ea192326ffc7cce225a3952a/crates/fspy/README.md)

### OS ごとのやり方

| OS | やり方 |
| --- | --- |
| Linux | 自前の launcher と ELF ローダーでプログラムを読み込み、seccomp の `SIGSYS` でファイル系のシステムコールをトラップする。static も glibc も musl も同じように追える |
| macOS | `DYLD_INSERT_LIBRARIES` で dylib を差し込み、ファイル系の関数呼び出しを横取りする |
| Windows | Detours で API 呼び出しを横取りする |

- システムコールそのものを見ているのは Linux だけ。macOS と Windows はその手前の関数呼び出し
- 追いきれないときは `TrackingIncomplete` を返す
  - seccomp が使えない(`SeccompInstallFailed`)、アーキテクチャが違うプロセス(`UnsupportedProcessArchitecture`)
  - 別アーキテクチャはキャッシュしない、と README にある。seccomp のときも同じか(要確認)

### 動かしてみる

- フォーク(https://github.com/Koutaro-Hanabusa/vite-task)して、`crates/fspy/examples/cli.rs` をビルド。渡したコマンドのファイルアクセスを1行ずつ出す
  - nightly 固定(`-Z bindeps` が要る)。`cargo build -p fspy --example cli` で16秒ほど
- 本物の node で、読む・ディレクトリ一覧・書く・ないファイルを読む → `Read`・`ReadDir`・`Write` が残る。ないファイルも `Read` として残る
- vite-plus の `node` シム経由で `package.json` を1回読む → 56件
  - シムが Node のバージョンを決めるために `.node-version`・`package.json`・`.nvmrc` を `/` まで探す分と、本物の node の分
  - 子プロセスの分もまとめて追える
- 環境: Apple M4、macOS 27.0.1、Node.js 26.15.0、vite-task b414705d

### macOS の SIP をどうかわしているか

- SIP で守られた `/bin` と `/usr/bin` のバイナリには `DYLD_INSERT_LIBRARIES` が効かない(要確認: Apple の一次資料)
- fspy は `sh` と `bash` を oils-for-unix に、`cat` や `ls` などを uutils coreutils に差し替えて実行する(https://github.com/voidzero-dev/vite-task/blob/b414705dcbf3ab92ea192326ffc7cce225a3952a/crates/fspy_shared_unix/src/spawn/macos.rs#L13-L71)
  - 差し替え先のバイナリは build.rs でダウンロードしている(https://github.com/voidzero-dev/vite-task/blob/b414705dcbf3ab92ea192326ffc7cce225a3952a/crates/fspy/build.rs#L71)
  - `/bin/cat` を追うと、差し替え先の `$TMPDIR/vp_run-501/` のパスが出てくる
- どちらにもない `/usr/bin` のバイナリは、差し込まずに実行する。キャッシュしない扱いになるか(要確認)
- Linux の seccomp 版も Docker で動かすか(要確認)

## fspy でもわからないもの

- 環境変数の読み取りは追えない
  - タスクは決まった変数(`PATH`・`HOME`・`CI` など)だけを渡したクリーンな環境で動く。それ以外は `cache.env`(キーに入れる)か `cache.untrackedEnv`(渡すだけ)に書く
- 読んだ理由まではわからない。入力なのか、ツールの一時ファイルなのか
  - `vp build` と `vp test` は自分から伝える(協調トラッキング)。`VITE_*`・`NODE_ENV`、`node_modules/.vite-temp` など
  - ほかのツールは `@voidzero-dev/vite-task-client` で伝えられる
- 出典: https://viteplus.dev/guide/automatic-data-tracking

## このブログで試す

- 今のこのブログは `vp run --dry-run build` で `⊘ cache disabled`(`build` が `package.json` の script なので)
- `build` を `run.tasks` に移して、入力を何も書かずに2回目で hit するか(要計測)
- ファイルを1つ変えて、miss の理由を見る(要計測)
- `dist` を消しても hit で戻るか(rebuildable)(要計測)
- 罠: ルートの `check`(`vp lint --fix && vp fmt`)はキャッシュしない
  - ソースを書き換えるタスクをキャッシュすると、`src` が rebuildable 扱いになり、消しても hit で戻ってしまう

## まとめ
