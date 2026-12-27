# Plan: 選択テキストへの URL ペーストでリンクにする

> Created: 2026-12-27
> Owner: buri1126

---

## Goal

管理画面の記事エディタで、テキストを選択して URL をペーストすると `[選択テキスト](URL)` になるようにする。

## Constraints

- 記事の新規作成と編集で共通の本文欄以外は変更しない
- 画像のペーストとドラッグ&ドロップの動きを変更しない
- リンクカードの表示（`linkPreviewExtension`）を変更しない
- 依存パッケージを追加しない
- コンポーネントにロジックを書かない（hooks に置く）

## Definition of Done

- [ ] D-1: テキストを選択して http(s) の URL をペースト → `[選択テキスト](URL)` に置き換わり、カーソルがその末尾に来る
- [ ] D-2: 選択なしで URL をペースト → 今までどおり URL がそのまま入る
- [ ] D-3: テキストを選択して URL 以外をペースト → 今までどおり選択範囲が置き換わる
- [ ] D-4: URL を選択して別の URL をペースト → リンクにならず、URL が置き換わる
- [ ] D-5: 画像をペースト → 今までどおりアップロードされる
- [ ] D-6: D-1 から D-5 のテストが通り、`vp check` が成功する
- [ ] D-7: ブラウザの記事エディタで D-1 の動作を確認する

---

## Assumptions

- A-001: 前後の空白を除いた全体が 1 つの http(s) URL のときだけ URL とみなす / Reason: 文章に URL が混ざったペーストを変換しないため / Risk: Low
- A-002: 変換後に Cmd+Z で戻せることは完了条件に含めない / Reason: 戻せるかは未確認。D-7 のときに確かめて worklog に残す / Risk: Medium
- A-003: 選択範囲が `/` で始まるパスのときも D-4 と同じく置き換える / Reason: frontmatter の `coverImage: /r2/images/...` を差し替えるときに壊さないため / Risk: Low

---

## Decision Required

### DR-001: リンクだけの段落がカードになる動きを変えるか

- Priority: P1
- Context: 管理画面のプレビューでは、`[テキスト](URL)` だけの段落がリンクカードになり、選択したテキストは表示されない
- Options:
  - A: カードの動きは変えず、ペーストだけ対応する
  - B: テキスト付きリンクはカードにせず、普通のリンクで表示する
- Recommendation: A
- Reason: B は既存記事の見た目も変わる可能性がある
- Impact: 記事の表示
- Decision: A
- Decided By: buri1126
- Decided At: 2026-12-27

---

## References

- `apps/src/features/blog/web/hooks/use-image-upload.ts`: 今のペースト処理（画像専用）
- `apps/src/features/blog/web/hooks/use-post-form.ts`: 本文欄の状態管理
- `apps/src/features/blog/web/components/AdminBlogForm.test.tsx`: 画像ペーストの既存テスト
