# デバッグ設定

`debug-issue` スキルが参照する。

- コード探索の手段と優先順位: `apps/src/features/<domain>/{web,server}` から見る。`pages` と `routes` は薄い入口
- 再現に使うコマンド: アプリ起動は `vp run dev`（ポート 3001）、単体テストは `vp test run <ファイル>`
- ログ・スタックトレースの取得元: dev サーバーの端末出力、ブラウザの console
- 回帰確認に使うテスト: `vp test run` と `vp check`
