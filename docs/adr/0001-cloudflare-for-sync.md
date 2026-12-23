# 同步資料放 Cloudflare Durable Object，不沿用 Supabase

電腦和 iPhone 要看到同一份配方與批次進度，而 GitHub Pages 只能放靜態網頁，所以需要一個存資料的地方。我們用一個 Cloudflare Worker 加上單一 Durable Object 存整份資料，因為它在免費方案內、讀寫強一致，而且不佔用 Supabase 名額。其他專案都用 Supabase，這裡刻意不同。

## Considered Options

- **Supabase**：免費方案只能有 2 個啟用中的專案，已被 family-ledger 和 gift-exchange 用滿。另外，專案低活動 7 天會被暫停，雖然可以像 family-ledger 用排程維持活動，但名額問題無解。
- **借用 family-ledger 的 Supabase 專案**：不必新增服務，但會把麵包資料和家庭帳務放在同一個資料庫與權限邊界裡。
- **GitHub 私密 Gist**：不需要 GitHub 以外的服務，但每台裝置都要保存 GitHub 存取金鑰，過期還要重做。
- **Cloudflare Workers KV**：同樣免費，但屬最終一致，其他地點可能 60 秒以上才看到更新，會讓兩台裝置對「目前在哪個階段」看法不同。

## Consequences

- 網頁和資料服務分開部署：網頁由 GitHub Actions 發布，Worker 另外部署到 Cloudflare。
- 沒有現成的帳號系統，存取邊界是一組自訂的同步密碼。
