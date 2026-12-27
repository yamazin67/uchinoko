# うちの子ノートの預かり所

家族のスマホで内容をそろえるために、アプリが鍵をかけた文字列を預かるだけの小さなサーバーです。
Cloudflare Workers と Durable Objects で動きます。

- 鍵はここには届きません。預かった中身は、だれにも読めません。
- 会員登録、名前、メールアドレスはありません。アクセスの記録も取りません。
- 400日使われなかった家族の分は、自動で消えます。

[![Cloudflareに置く](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/yamazin67/uchinoko/tree/main/server)

置いたあとに決まる `https://….workers.dev` のアドレスを、アプリの `src/config.js` に入れます。
