# Worklog: 選択テキストへの URL ペーストでリンクにする

> Plan: ./plan.md
> Period: 2026-12-27 〜

---

## 2026-12-27

### Events

- 22:56 plan.md を作成
- 23:00 実装とテストを追加。ローカルの Chromium で、リンク化・カーソル位置・取り消し・やり直しを確認

### Findings / Risks

- `vp test run` の 3 件失敗と `vp run check-types` の TS2321 は、ローカルの bun 1.2.23 で入れた依存が原因。リポジトリ指定の 1.3.14 で入れ直すと両方通る
- 新しい worktree では、`vp run check-types`（`void prepare` を含む）の前に `vp test run` を走らせると全ファイルが失敗する
- 画像の挿入は今も `value` を直接書き換えるため、同じ取り消しの問題が起きる可能性がある（未確認）
- ブラウザ確認のペーストは合成イベント。実際のクリップボードからの Cmd+V と、Safari・Firefox は未確認

### Decision Candidates

- なし
