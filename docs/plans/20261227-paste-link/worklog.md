# Worklog: 選択テキストへの URL ペーストでリンクにする

> Plan: ./plan.md
> Period: 2026-12-27 〜

---

## 2026-12-27

### Events

- 22:56 plan.md を作成

### Findings / Risks

- `vp test run` の 3 件失敗と `vp run check-types` の TS2321 は、ローカルの bun 1.2.23 で入れた依存が原因。リポジトリ指定の 1.3.14 で入れ直すと両方通る
- 新しい worktree では、`vp run check-types`（`void prepare` を含む）の前に `vp test run` を走らせると全ファイルが失敗する

### Decision Candidates

- なし
