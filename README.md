# 酸種排程

個人用的酸種麵包工具。設定配方，自動算出總含水率、粉配比和麵團總重；開始批次後，照實際進度倒數，告訴你接下來做什麼、幾點出爐。電腦和手機看到的是同一份資料。

網頁：<https://tpma1205.github.io/sourdough-planner/>

## 怎麼用

**配方**　在「配方」新增或打開一份，填材料、顆數和流程。材料可以用克數或百分比輸入，改了顆數，重量會跟著縮放。按「儲存」才會存起來。

**批次**　在「批次」選好配方，有兩種開始方式：

- **現在開始**：粉和水混勻後按「現在開始」，從這一刻開始自解。
- **指定出爐時間**：填好目標出爐時間，會算出最早、建議和最晚的開工時間。按「排定」後畫面會顯示離開工還有多久，實際開工時再按「開始」。

開工以後：

- 畫面上的大字是目前階段的倒數。做完畫面寫的動作，按「完成」，才會進入下一個階段；時間到不會自己前進。
- 早做或晚做都沒關係，後面的時間會重算，落差先由冷藏發酵吸收。
- 麵團發得快或慢，用「減 5 分鐘」「加 5 分鐘」調整。按錯完成時，用「復原上一次的完成」。
- 出爐冷卻後可以填每顆實際重量，配方的失重率會跟著更新，下次的預估出爐重更準。

要知道的幾件事：

- 同一時間只有一個批次，結束後不留歷史。
- 不會響鈴，也不會跳通知，要自己打開來看。
- 沒有網路時仍可打開，看得到倒數和上次讀到的資料，但不能儲存、也不能按完成。
- 兩台裝置同時改時，先存的算數。另一台會顯示最新資料，請你看過再按一次。

## 第一次設定密碼

1. 先想好用哪一台裝置設定：這台裝置上的配方和批次會上傳，之後每台裝置用的都是這一份。
2. 用那台裝置打開網頁，在「設定同步密碼」輸入至少 8 個字的密碼，按「設定密碼」。**網頁上線後請馬上做**，在那之前，知道網址的人都能搶先設定。
3. 把密碼記在安全的地方，畫面上沒有「忘記密碼」可以按。
4. 其他裝置打開網頁，輸入同一個密碼。每台只要輸入一次，90 天沒有打開才要再輸入。

連續輸錯 5 次會暫停登入，等 15 分鐘再試。真的忘記時，請會操作 Cloudflare 的人照[忘記密碼](docs/sync-service.md#忘記密碼)清除，配方和批次會保留。

## 加到 iPhone 主畫面

1. 用 Safari 打開上面的網址。
2. 點「分享」，選「加入主畫面」。看不到「分享」時，先點網址列旁的選單按鈕；清單裡沒看到時往下捲。各版本 iOS 的位置不太一樣。
3. 如果看到「以網頁 App 打開」，把它打開，再點「加入」。
4. 從主畫面的圖示打開，輸入同步密碼。

**主畫面的 App 和 Safari 不共用資料。** 在 Safari 登入過，從主畫面打開時還是要再輸入一次密碼；登出也是各自登出。登入同一個密碼後，兩邊看到的配方和批次是一樣的。建議固定從主畫面打開。

加好後，可以照 [iPhone 檢查](docs/iphone-check.md)確認一遍。

## 字型和照片

- 標題的中文字型是 [Noto Serif TC](https://github.com/google/fonts/tree/main/ofl/notoseriftc)，英文和數字是 [Playfair Display](https://github.com/google/fonts/tree/main/ofl/playfairdisplay)。兩個都是 SIL Open Font License 1.1，授權全文和字型檔一起放在 `src/assets/fonts/`。檔案只留下用得到的字，由 `tools/fonts.py` 產生。
- 照片都取自 WordPress Photo Directory，CC0，裁切、縮小並調成同一種暖色調，放在 `src/assets/photos/`：
  - `crust.webp`：[Alina Kakshapati](https://wordpress.org/photos/photo/96468a2130/)
  - `loaf.webp`：[Mary Jane Duford](https://wordpress.org/photos/photo/576654da75/)
  - `dough.webp`：[Tawhid Sadman](https://wordpress.org/photos/photo/99169d2662/)
  - `pans.webp`：[Roy Tanck](https://wordpress.org/photos/photo/7686351746/)

## 開發

需要 Node.js 24。網頁是 Vue 3 加 Vite，資料服務在 `worker/`，兩邊各自安裝套件。

```bash
npm ci && npm --prefix worker ci   # 第一次
npm --prefix worker run dev        # 本機的資料服務
npm run dev                        # 另開一個終端機跑網頁
npm test                           # 網頁的測試
npm --prefix worker test           # 資料服務的測試
```

push 到 `main` 後，測試都通過就會發布網頁。資料服務要另外部署，做法和本機檢查正式版的注意事項都在[資料服務](docs/sync-service.md)。

- [規格](docs/spec.md)：完整的行為和不做的事
- [用語表](GLOSSARY.md)：畫面、文件和程式註解共用的詞
- [架構決策](docs/adr)
- [CLAUDE.md](CLAUDE.md)：程式的分層與慣例
- [工作票](https://github.com/tpma1205/sourdough-planner/issues)
