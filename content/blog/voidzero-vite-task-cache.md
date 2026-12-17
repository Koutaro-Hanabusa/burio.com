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
どれも変わっていなければキャッシュヒットで、保存しておいた出力を再生し、ファイルを戻して、コマンド自体は実行しません。

ここでいう環境変数は、すべての環境変数ではなく、`cache.env` に書いたものと、`vp build` のようなツールが自分から伝えたものだけです。
これは後半の「fspy でもわからないもの」で見ます。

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

- ふつうのタスクランナーは、何を読むかを glob で書く(要確認: Turborepo と Nx の `inputs` / `outputs` を公式ドキュメントで確かめる)
  - 書き漏らすと、変えたのにキャッシュが当たる。書きすぎると、関係ない変更で外れる
- Vite Task は、コマンドが実際に読んだものを記録して、それを入力にする(ファイルシステムトラッキング)
  - 読んだファイル、存在を確かめたパス(なかったものも)、一覧を取ったディレクトリ、書いたファイル
  - 書いたファイルは出力として保存し、キャッシュが当たったら戻す
- 出典: https://viteplus.dev/guide/automatic-data-tracking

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
