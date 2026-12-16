# ブログ記事

`content/blog/<slug>.md` に置いた記事は、main へのマージ時に GitHub Actions（`.github/workflows/sync-blog.yml`）が本番へ同期する。

- ファイル名が slug になり、同じ slug の記事があれば更新、なければ作成する。ファイル名を変えると別の記事として作られる
- 同期のたびに `content/blog` の全ファイルを送る。内容が変わっていない記事は書き込まない
- ファイルを消しても記事は消えない。非公開にするなら `published: false` にする
- ここにある記事は git が正。Web エディタや管理画面で変えた内容は、次の同期（どの記事の変更でも）で md の内容に戻る
- 同期に失敗したら Actions の「Sync Blog」を `workflow_dispatch` で再実行する

## frontmatter

```md
---
title: 記事タイトル
excerpt: 一覧に出す概要
coverImage: https://example.com/cover.png
tags: [React, TypeScript]
published: false
publishedAt: "2026-12-01T00:41:32+09:00"
---

本文
```

- `publishedAt` は任意。書くと一覧や記事に出る日付（作成日）をその日時にする。他のサービスから移した記事の元の公開日を残すためのもの。書かなければ作成日は同期した日時のままで、あとから消しても戻らない
- `title` は必須。`published` は `true` のときだけ公開し、書かなければ下書きになる
- 読めるのは YAML の一部だけ: `key: value`、引用符付き文字列、`[a, b]` か `- a` のリスト、`true` / `false`
- 上記以外のキーはエラーになる（typo で公開状態が変わるのを防ぐため）
- Web エディタ（`/admin/blog/new`）も同じ形式で書ける

## 画像

`![説明](./images/foo.png)` のように `content/blog` 配下の画像を相対パスで書くと、同期時に R2 へアップロードして URL を差し替える。リポジトリの md は相対パスのまま残る。

- 対応形式: png / jpg / jpeg / gif / webp / svg（10MB まで）
- 画像は内容のハッシュで保存するので、同じ画像を何度同期しても重複しない
- `coverImage` は URL で書く（相対パスは変換しない）

## 手元から同期する

```sh
BLOG_SYNC_URL=http://localhost:3001 BLOG_SYNC_TOKEN=... vp run blog:sync
```
