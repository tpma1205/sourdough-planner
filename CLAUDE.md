# CLAUDE.md

酸種麵包的配方計算與批次排程，單人使用，繁體中文介面。

- `GLOSSARY.md`：畫面文字、註解、文件和 commit 訊息都用這裡的詞，避開列在 _Avoid_ 的詞。
- `docs/spec.md`：完整規格與範圍外清單。規格沒寫到的，取最簡單的解讀並在回報時說明。
- `docs/adr/`：架構決策。要換掉既有技術或資料存放方式之前先讀。
- `docs/sync-service.md`：資料服務的本機開發、部署、每天的用量上限，以及暫停登入和忘記密碼時怎麼辦。
- `docs/iphone-check.md`：要在真的 iPhone 上由使用者確認的項目。改到主畫面、離線、鍵盤或日期欄位時，請使用者再照著檢查。

## 指令

```bash
npm run dev                       # 開發伺服器，網址要帶 /sourdough-planner/
npm test                          # 網頁的全部測試，跑完就結束
npx vitest run -t "總含水率"       # 只跑名稱符合的測試
VITE_SYNC_URL=http://localhost:8787 npm run build && npm run preview  # 檢查正式版；不加網址會連到正式的資料

npm --prefix worker ci            # 資料服務有自己的套件，第一次要另外安裝
npm --prefix worker run dev       # 本機的資料服務，開發網頁時要同時開著
npm --prefix worker test          # 資料服務的全部測試
```

push 到 `main` 會測試網頁和資料服務，都通過才發布到 GitHub Pages；資料服務要另外部署。`vite.config.js` 的 `base` 要和 repo 名稱一致。

## 三層與界線

1. **領域核心 `src/domain/`**：純函式，所有重量與時間的計算都在這裡，包括顯示取位。「現在」和新的 id 由呼叫端傳入；這一層只 import 同層的檔案。外部一律從 `index.js` 取用。一個主題一個檔案，配上同名的 `*.test.js`，並在 `index.js` 加一行 `export *`。
2. **同步層 `src/sync/`**：`useDocument.js` 讀寫資料文件，`useAccess.js` 管理設定密碼、登入和登出。`serviceStore.js` 開頭寫明儲存介面（`read`／`write`），換儲存方式時實作同樣的介面，並在 `useDocument.js` 換上。裝置上保存的東西都在 `device.js`，連不連得上由 `connection.js` 判斷。
3. **畫面 `src/screens/`、`src/components/`、`src/composables/`**：只透過 `useDocument()` 讀寫資料，用 `useAccess()` 登入和登出，數字都向領域核心要，自己只負責排版和單位。`#/` 是批次，`#/start/:id` 是先選好那份配方的批次畫面，`#/recipes` 是配方清單，`#/recipes/new` 是新增配方，`#/recipes/:id` 是編輯配方；還沒登入時一律是密碼畫面。

**網頁快取 `src/pwa/`** 讓網頁離線也能開啟：`sw.js` 是 service worker，`plugin.js` 在建置時填入檔案清單和版本，`register.js` 讓開著的網頁換到新版。

- 只處理網頁自己的檔案，資料服務的請求不能經過它，也不能存進快取。
- 開啟網頁時，它的每一次等待都要有短的期限，到期就用快取。快取自己太慢時，和網路一起等，不能只剩網路：離線時快取是唯一的來源。新版的檔案湊齊了才換，不會新舊混用。
- 換新版會重新載入網頁。元件裡有還沒存的輸入時，用 `useUnsaved(check)` 登記（`confirmLeave` 已經包含），會等存好或離開後再換。
- 只有建置出來的正式版才有。檢查離線或換版時用正式版；其他瀏覽器檢查用 Playwright 的 `serviceWorkers: 'block'`，免得看到舊的檔案。
- `public/` 的檔案都會存進快取，不要放子資料夾。圖示的原稿是 `icon.svg`，改了要用瀏覽器重新截成 `apple-touch-icon.png`（180）、`icon-192.png` 和 `icon-512.png`，不留透明，也不切圓角。

**資料服務 `worker/`** 獨立安裝、測試和部署。`src/index.js` 是 HTTP 介面，規則在 `src/store.js`；寫入規則直接用領域核心的 `commitDocument`。網址是公開的，任何人都能送請求來：新增操作時放進 `loginRoutes`（要登入，沒帶憑證就不動用 `Store`）或 `openRoutes`，內容一律由 `readBody` 讀，超過 1 MB 就拒絕。憑證 90 天沒有用就失效，使用時間一天最多記一次，免得每 15 秒的讀取都變成寫入。

## 資料文件

- 所有配方和目前批次是同一份：`{ version, recipes, batch }`，沒有批次時 `batch` 是 `null`。
- 修改一律用 `update((doc) => 新的 doc)`，傳入純函式，`version` 由寫入規則遞增。不需要改時回傳原本的 doc，就不會送出。回傳 `false` 表示沒有存成功。
- 送出過的修改不自動重送：版本不符時改顯示最新資料，提示「另一台裝置剛更新過」，由使用者看過再按。
- 存檔中按下的修改還沒送出，由 `update` 排隊，存好後合成一次，套用在最新的 doc。前一次沒有存成（版本不符或連不上），排隊的一起放棄，因為那些是看著舊資料按的。
- 對批次的修改一律包在 `onSeenStage(按下時的批次, change)`（`src/domain/changes.js`）：輪到時已經換了階段就不套用。所以快按三次加 5 分鐘都算，連按兩下完成只前進一個階段。另外，畫面剛換階段的半秒內不理會按下（`BatchScreen.vue` 的 `act`），唯一的例外是自己剛按完成就按復原。復原退回的是按下時看到的那個完成，自己剛按的還在存時就是它，用 `undoTarget` 決定；要不要先問由 `undoWarning` 決定。放棄批次已經在對話框確認過，兩者都不適用，改用 `onSeenBatch`：只要還是同一個批次就算。
- 存好之前，畫面上的倒數不會先動，只在完成旁邊說明「正在儲存：加 15 分鐘」。沒有存成功時會立刻再讀一次，所以其實已經存進去、只是回應弄丟的，畫面會跟上。
- 網頁開著時每 15 秒讀一次，回到前景立即讀，所以 `doc` 隨時會換成較新的一份。畫面上還沒儲存的輸入放在元件自己的狀態裡，不能因為 `doc` 換掉而重設。讀取失敗不是版本不符，不顯示那個提示。
- 開啟時先顯示裝置上最後一次讀到的，再換成最新的。請求失敗，或 3 秒沒有回應，`offline` 就是 `true`：畫面標示讀到的時間，`update` 不送出也不留著補送，直接說明沒有存成功。之後讀到資料就恢復。不要用 `navigator.onLine` 判斷。
- 配方存比例，不存克數，形狀見 `sampleRecipe()`。比例是小數（0.75 就是 75%），不先四捨五入。
- 裝置上保存的那一份只是離線用的副本，存不下也不能影響畫面：先換上新的 `doc`，再保存。
- 新增欄位時，裝置上既有的文件不會有它，讀取的地方要給預設值。
- `recipes` 可以是空的：最後一份配方也能刪除，用到配方的畫面都要處理。
- 批次只存配方副本、時刻和調整量，形狀寫在 `src/domain/batch.js` 開頭。配方副本的流程設定是完整的（`withStageSettings`），改了預設流程也不影響進行中的批次；倒數與預估一律現算，不存回去。時刻和時間長度是毫秒，流程設定的時間是分鐘。
- 每個階段的時刻和出爐時間一律向 `estimateBatch(batch, now)` 要（`src/domain/estimate.js`），還沒開工的批次也可以。目標出爐時間讀它回傳的 `targetAt`，不直接讀 `batch.targetAt`，舊批次沒有存。
- 來不及時建議的時間用 `soonestTarget`，取到 5 分鐘並留有餘裕，照著填才不會又來不及；`bakedAt` 是現在開工的準確時刻。
- 待開工的批次 `startedAt` 是 `null`，也佔用唯一的批次位置；最早、建議、最晚開工時間、離開工還有多久，以及來不來得及（`status`、`message`）一律向 `startTimes(batch, now)` 要（`src/domain/startTimes.js`）。批次用的是按下開始當下的配方，所以待開工時 `saveRecipe` 會連同批次的配方副本一起更新，修改配方都要經過它。
- 目前階段的調整量只用 `adjustStage` 改（`src/domain/countdown.js`），它負責「最多減到現在」、「超時後從現在起算」和「可以檢查了之後只移最長時間」。倒數的狀態和文字讀 `currentStage` 的 `timing`、`message`、`countsTo`，畫面不自己判斷。寫在句子裡的時刻用 `formatMoment`。
- 階段的預設時間、溫度和折疊次數只寫在 `src/domain/stages.js`，讀取一律用 `stageSettings(recipe)`，寫成一行摘要用 `stageSummary`；配方只存改過的部分（`recipe.stages`），編輯中的草稿則是完整的設定。折疊次數和時間都有上限，因為折疊幾次就會產生幾個階段。

## 測試

只有兩個接縫，都從公開介面驗證行為，期望值取自規格：

1. 領域核心的 `src/domain/index.js`。時刻用 `testing.js` 的 `at('12:25')` 寫，第二個參數是過了幾天。
2. 資料服務的 HTTP 介面（`worker/test/`，用 `service.js` 裡的函式呼叫）。只有開發者下 SQL 的維護動作沒有 HTTP 介面，用同一個檔案的 `clearItem` 和 `clearTokens` 執行 `docs/sync-service.md` 裡的那一句。

畫面和同步層用真的瀏覽器檢查：手機直式 390×844 與電腦 1280×800，深色與淺色都看。

## 慣例

- Vue 3 `<script setup>`、一般 JavaScript。能自己寫幾行解決的就不加套件。
- 識別字用英文，沿用現有名稱：魯邦種 `levain`、總含水率 `hydration`、粉配比 `share`、配料 `addIns`、麵團總重 `doughWeight`、失重率 `lossRate`、批次 `batch`、階段 `stage`、基礎發酵 `bulk`、完成 `completion`、目標出爐時間 `targetAt`、預估出爐時間 `bakedAt`。
- 顏色、字級、間距用 `src/styles/tokens.css` 的變數（主面板的大字和對話框的背景也是），深淺色在同一行用 `light-dark()` 定義。可以按的東西至少 `--tap` 高，會改到批次的按鈕彼此至少隔 `--space-3`。單獨顯示的重量和時間加上 `.figure`，寫在句子裡的照一般文字。
- 外觀是「烘焙坊」：暖米白和深咖啡交替，按鈕是膠囊形（`--pill`），照片和輸入框是小圓角（`--radius`），沒有陰影，用細線和留白分區。裝飾只有照片，一律用 `BakeryPhoto`；主面板的照片要夠暗，字壓上去對比至少 4.5。有主面板的畫面用 `ReadoutLayout`，沒有的用 `PhotoLayout`。
- 有主面板的畫面，現在最該按的按鈕放在深咖啡橫幅 `ActionBand` 裡，一個畫面只有一條。主面板、橫幅和導覽列都加上 `.on-dark`（`src/styles/base.css`），它會改掉裡面的顏色變數，元件照常用 `--accent`、`--line` 就好；主面板的 `tone` 只換底色。實心的 `primary` 按鈕只給最主要的動作，其他用外框。
- 標題、名稱和主要按鈕用 `--font-heading`，內文用裝置的字型。標題字型只有常用字，畫面多了新的字以後執行 `tools/fonts.py`，沒有的字會用裝置的字型顯示。數字的寬度在字型檔裡已經調成一樣，不必再加 `tabular-nums`。
- 有還沒儲存的輸入時，離開前用 `confirmLeave` 先問。正在儲存的用 `settled` 交給它，等有結果再決定要不要問。存好後才換畫面的動作，要先確認使用者還在原來的畫面。
- 編輯配方途中登入失效時，編輯畫面會收掉，輸入由 `useKeptInput` 留在記憶體，登入後接回去。
- 要確認的動作一律用 `useConfirm()`，不用瀏覽器的 `confirm()`；兩個選一個用 `ChoiceSwitch`。
- 釘在頂端的東西用 `--notice-height` 讓出離線和沒有存成功的說明，畫面最上面的東西用 `--safe-top` 避開 iPhone 的狀態列，不直接寫 `env(safe-area-inset-top)`。鍵盤焦點的外框顏色是 `--focus`，放在別的底色上時改這個變數。
- 主面板（`ReadoutLayout`）只有當下最重要的一個數字用大字，其他的是說明它的小字，例如麵團總重、最早和最晚開工時間。
- 編輯配方時改的是草稿（`src/domain/recipeDraft.js`），按下儲存才寫入。材料可以用克數或百分比輸入（`draft.mode`），`draft.grams` 和 `draft.recipe` 只有正在輸入的那一份是準的，要用配方時一律呼叫 `recipeFromDraft`。編輯途中配方在另一台裝置改了，用 `receiveRecipe` 讓沒改過的項目跟上，兩邊都改了的由 `clashingParts` 列出，儲存列要說明；項目列在 `src/domain/recipeMerge.js` 的 `PART_NAMES`，互相影響的算同一項（顆數和材料），配方增加欄位時要加進去，否則改了也不能儲存。`src/components/recipeEditor/` 裡一個區塊一個元件；不能儲存的原因一律加在 `draftProblems`，畫面用 `problemsOf(欄位)` 取用。只是提醒、仍可儲存的不放進去，例如 `foldTimeWarning`。粉配比的合計以畫面上看到的數字為準，看不見的差額由 `recipeFromDraft` 消掉。
- repo 是公開的：密碼、金鑰、email、個人配方都不進 repo，測試資料也一樣。
