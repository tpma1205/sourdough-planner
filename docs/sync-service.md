# 資料服務：開發、部署與維護

程式在 `worker/`：一個 Cloudflare Worker 加上單一 Durable Object，選用原因見 [ADR-0001](adr/0001-cloudflare-for-sync.md)。操作列表在 `worker/src/index.js` 開頭。

## 本機開發

```bash
npm --prefix worker ci         # 第一次
npm --prefix worker run dev    # http://localhost:8787，資料存在 worker/.cloudflare/（不進 repo）
npm --prefix worker test       # 從 HTTP 介面測試
npm run dev                    # 另開一個終端機跑網頁
```

網頁連到哪裡由 `VITE_SYNC_URL` 決定：開發時是本機，建置時是正式網址，見 `.env.development` 和 `.env.production`。要暫時換掉就設同名的環境變數，不必改檔案。在本機檢查正式版時一定要換，否則會連到正式的資料：

```bash
VITE_SYNC_URL=http://localhost:8787 npm run build && npm run preview
```

要從頭來過：停掉資料服務，刪除 `worker/.cloudflare/`。

## 部署

由開發者直接部署，GitHub 沒有 Cloudflare 金鑰，push 到 `main` 只會發布網頁。資料服務和網頁都有改時，先部署資料服務。

**電腦上已登入 Cloudflare：**

```bash
cd worker && npx cf deploy
```

**沒有登入，改用 Cloudflare API：**

1. `npm --prefix worker run build`，成品是單一檔案 `worker/.cloudflare/output/v1/workers/default/bundle/index.js`。
2. `PUT /accounts/{account_id}/workers/scripts/sourdough-planner`，multipart 表單有兩個部分：
   - `index.js`：上面的成品，檔名 `index.js`，類型 `application/javascript+module`。
   - `metadata`：類型 `application/json`，內容如下，要和 `worker/cloudflare.config.ts` 一致，每次部署都要整份送出。

     ```json
     {
       "main_module": "index.js",
       "compatibility_date": "2026-12-17",
       "bindings": [{ "type": "durable_object_namespace", "name": "STORE", "class_name": "Store" }],
       "exports": { "Store": { "type": "durable-object", "storage": "sqlite" } }
     }
     ```
3. 第一次部署才需要：`POST /accounts/{account_id}/workers/scripts/sourdough-planner/subdomain`，內容 `{ "enabled": true, "previews_enabled": false }`，開啟 workers.dev 網址。

不要移除或改名 `Store`，那會連同所有配方一起刪掉。

**部署後檢查：**

```bash
URL=https://sourdough-planner.tpma1205.workers.dev
curl -i -X OPTIONS -H 'Origin: https://tpma1205.github.io' $URL/document   # 204，有 Access-Control-Allow-Origin
curl -i $URL/document                                                     # 401
curl $URL/status                                                          # 第一次部署後是 {"configured":false}
```

第一次部署後立刻打開網頁設定密碼。在那之前，知道網址的人都能搶先設定。

如果設定密碼或登入時出現 Cloudflare 錯誤 1102（運算時間超過上限），把 `worker/src/password.js` 的 `p` 降成 1 再部署。舊的雜湊帶著自己的參數，不受影響。

## 已知限制：每天的用量上限

Cloudflare 免費方案每天可以處理 100,000 個請求，同一個帳號的所有 Worker 一起算，UTC 午夜（台灣早上 8 點）重新計算；Durable Object 另外有自己的每日上限。網址是公開的，別人送來的請求也算在內。資料服務會盡早拒絕沒有登入的請求和超過 1 MB 的內容，但每個請求還是算一次。

用完時網頁連不上資料服務，和離線一樣：看得到最後一次讀到的資料，不能修改，已經存好的資料不受影響，重新計算後會自己恢復。如果真的發生，由開發者決定要不要改用沒有每日上限的付費方案。

## 已知限制：同網域的其他專案

登入憑證存在瀏覽器的 `localStorage`，由整個 `tpma1205.github.io` 共用：同一個帳號用 GitHub Pages 發布的其他專案，在同一個瀏覽器打開時都讀得到，拿到的人可以讀寫配方和批次。所以那些專案也不要載入來路不明的第三方程式。

憑證 90 天沒有用就失效，但一直在用的不會過期。懷疑外流時，[讓所有裝置登出](#讓所有裝置登出)。

## 讓所有裝置登出

做法和[忘記密碼](#忘記密碼)的第 1、2 步相同，SQL 換成 `DELETE FROM tokens`。每台裝置會在下一次讀取時回到密碼畫面，用原本的密碼重新登入。密碼和資料都不變。懷疑密碼也外流時，連同密碼一起清除。

## 不能登入：暫停登入

連續輸錯 5 次就暫停登入 15 分鐘，次數不分裝置，整個資料服務一起算。知道網址的人都能輸入密碼，所以別人也可能讓新的裝置登不進來。這是用「不讓人一直猜密碼」換來的，不會洩漏資料：

- 已登入的裝置不受影響，照樣讀寫。先用那一台就好，不要登出。
- 平常等 15 分鐘再登入。畫面會寫還要幾分鐘，暫停期間再輸入不會延長。
- 等了又被暫停，就由開發者清除次數，然後馬上登入。做法和[忘記密碼](#忘記密碼)的第 1、2 步相同，SQL 換成 `DELETE FROM items WHERE name = 'attempts'`。密碼和資料都不變。

## 忘記密碼

清除密碼後重新設定，配方和批次會保留。已登入的裝置不受影響。

1. `GET /accounts/{account_id}/workers/durable_objects/namespaces`，找出 `class` 是 `Store` 的 `id`。
2. `POST /accounts/{account_id}/workers/durable_objects/namespaces/{id}/query/v2`：

   ```json
   {
     "durable_object_name": "main",
     "jurisdiction": "none",
     "queries": [{ "sql": "DELETE FROM items WHERE name = 'password'" }]
   }
   ```

   要讓所有裝置都重新登入，再加一句 `{ "sql": "DELETE FROM tokens" }`。
3. 立刻打開網頁設定新密碼，還登入著的裝置要先登出。在那之前，知道網址的人都能搶先設定並看到資料。原有的配方和批次優先，不會被設定密碼的那台裝置蓋掉。
