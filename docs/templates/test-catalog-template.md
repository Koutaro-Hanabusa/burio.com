# Test Catalog

> Source: {path/to/plan.md}
> Generated: YYYY-MM-DD

## Summary

| Metric                | Count |
| --------------------- | ----- |
| DoD items             | 0     |
| Behaviors (automated) | 0     |
| Behaviors (manual)    | 0     |
| Behaviors (negative)  | 0     |

## DoD → Behavior マップ

| DoD | DoD 文言（要約） | Behaviors | Negative | Layer   | Planned test path |
| --- | ---------------- | --------- | -------- | ------- | ----------------- |
| D-1 |                  | B-1       |          | Service |                   |

> **Negative 列**: その DoD の negative Behavior の ID を記載。導出できない場合のみ `exempt（理由）`。空欄は Phase 0 未完了とみなす。
> **整合条件**: Negative 列の ID は同じ DoD の Behaviors 列に含まれ、かつ `Polarity: negative` であること。Summary の `Behaviors (negative)` は `Polarity: negative` の Behavior 総数と一致させる（`exempt（理由）` は件数に数えない）。

## Behaviors

### B-1: {振る舞いを一文で}

- **DoD**: D-1
- **Kind**: automated | manual
- **Polarity**: positive | negative
- **Layer**: Domain Model | Domain Event | Service | View | Persistence | Response | HTTP | Other
- **Test**: `テストフル実行方法や手順をここに記載`
- **Red command**: `テスト単体実行コマンドをここに記載`（`Kind: manual` は `N/A（manual）`。manual は Red を記録せず、手順完了と worklog 証跡をもって `green` とする）
- **Status**: pending | red | green
- **Notes**:
