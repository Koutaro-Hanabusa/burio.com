---
title: "[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー 25日目]プロダクトマップを描き直す"
tags: ["voidzero", "vite", "rolldown", "vitest", "oxc"]
published: false
---

## はじめに

こちらは「[ぶりおのVoidZeroめっちゃ理解アドベントカレンダー](https://adventar.org/calendars/12738)」25日目の記事です。

![VoidZero プロダクトマップ](./images/voidzero-product-map.png)

- 最終日。1日目のマップを、24日間でわかったことで描き直す

## 1日目のマップ

- 2026年10月時点で描いたもの
- Void が Vite+ を標準のツールチェーンとして使う
- Vite+ の中に Vitest・Vite・tsdown・Vite Task・Oxlint・Oxfmt
- Vite と tsdown が Rolldown を使い、Rolldown が Oxc の部品を使う
- Oxc の部品は Parser・Transformer・Minifier・Resolver・TypeScript Runner

## 途中で足したもの

- napi-rs(15日目): Rust を Node.js から呼ぶ
- Type Checker の tsrs(16・17日目): Oxc の中
- 要確認: ほかの回の画像で、ほかに足したものがないか

## まだマップにないもの

- Void の中身: SDK・CLI・Platform、サーバー側の Hono(22〜24日目)
- 線
  - Oxlint の type-aware linting が tsrs を使う(9日目)
  - Void が Vite のプラグインとして入る(22日目)
  - napi-rs がどこをつないでいるか(15日目)
- 要決定: Vinext を枠の外に点線で置くか。Cloudflare 製で、VoidZero のものではない(21日目)
- 要決定: Cloudflare をマップに入れるか

## 描き直したマップ

- 要確認: 1日目のマップの元データ。リポジトリには PNG しかない
- 要確認: 新しい画像は別の名前にして、1日目の画像を上書きしない
- 要確認: 「2026年10月時点」を「2026年12月時点」にする

## 振り返り

- ここは本人が書く
