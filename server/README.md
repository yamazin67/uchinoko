# うちの子ノートの預かり所

家族のスマホで内容をそろえるために、アプリが鍵をかけた文字列を預かるだけの小さなサーバーです。
Cloudflare Workers と Durable Objects で動きます。

- 鍵はここには届きません。預かった中身は、だれにも読めません。
- 会員登録、名前、メールアドレスはありません。アクセスの記録も取りません。
- 400日使われなかった家族の分は、自動で消えます。

## 置き方

1. Cloudflareで「Create application」→「GitHub」とすすみ、このリポジトリを選ぶ
2. 名前は `uchinoko` のまま、設定は変えずに「Save and Deploy」を押す（設定は、いちばん上の `wrangler.jsonc` にあります）
3. 決まった `https://….workers.dev` のアドレスを、アプリの `src/config.js` に入れる
