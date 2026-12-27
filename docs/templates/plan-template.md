# Plan: {Feature Name}

> Created: YYYY-MM-DD
> Owner: {name} <!-- 'id -F' or 'git config user.name' の結果 -->
> PR/Issue: #1234 <!-- 任意 -->

---

## Goal

<!-- このタスクで実現すること。1-2行で簡潔に -->

## Constraints

<!-- やらないこと・守るべきルール・変更禁止の領域 -->
<!-- 各項目は「〜しない」「〜を変更しない」の形式で書く -->

-
-

## Definition of Done

<!-- 完了とみなす条件。検証可能・客観的に判定できる形で書く -->
<!-- plan-execute-tdd 利用時: 「条件 → 観測可能な結果」形式だとテスト抽出しやすい（例: 未認可なら 403） -->
<!-- D-1 形式の ID は test-catalog.md からの対応付けに使う -->

- [ ] D-1: {条件 → 観測可能な結果}
- [ ] D-2: {条件 → 観測可能な結果}

---

## Test Catalog (optional)

<!-- plan-execute-tdd 利用時のみ。空でも可（実行時に test-catalog.md を自動生成） -->
<!-- 人間が先に書く場合: 重要な正常系・異常系・手動確認を箇条書き -->

-

---

## Assumptions

<!-- 人間の承認なしで進める前提。後から変更可能なもののみ -->
<!-- Risk が High の場合は Decision Required に昇格すること -->

- A-001: {仮定} / Reason: {理由} / Risk: Low | Medium

---

## Decision Required

<!-- 人間の判断が必要な事項。人間はここだけ確認すればよい -->
<!-- ルール: ブロッカーのみ記載 / 選択肢は A/B または Yes/No / 未解決は最大3件 -->

### DR-001: {タイトル}

- Priority: P0（ブロッカー） | P1（24時間以内）
- Context: {何が起きているか：前提・制約・発生事象}
- Options:
  - A: {選択肢A}
  - B: {選択肢B}
- Recommendation: {推奨案}
- Reason: {推奨理由}
- Impact: {影響範囲：データ・API・UX・性能・セキュリティ等}
- Decision: <!-- 人間が記入: A / B / Yes / No -->
- Decided By: <!-- 人間が記入 -->
- Decided At: <!-- 人間が記入 -->

---

## References

<!-- 任意：関連する実装・ドキュメント・Issue へのリンク -->

-
