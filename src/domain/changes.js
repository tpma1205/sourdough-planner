// 修改：「舊的資料文件 → 新的資料文件」的純函式。前一次還在存的時候按下的修改要排隊，
// 等存好後才套用在最新的資料文件上，所以輪到它時，批次可能已經不是按下時看到的樣子。

// 依序套用排隊的修改。都不需要改時，資料文件不變
export const applyChanges = (document, changes) => changes.reduce((latest, change) => change(latest), document)

// 兩份批次是不是在同一個階段。待開工、開工後和每次完成都算不同的階段；沒有批次時是 null
export const isSameStage = (one, other) => (
  one?.startedAt === other?.startedAt && one?.completions.length === other?.completions.length
)

// 對批次的修改只算在按下時看到的那個階段：輪到時已經換了階段或批次，資料文件不變。
// 所以快按三次加 5 分鐘每次都算，連按兩下完成仍然只前進一個階段。seen 是按下時的批次，沒有時是 null
export const onSeenStage = (seen, change) => (document) => (
  isSameStage(seen, document.batch) ? change(document) : document
)

// 已經確認過的放棄批次：在別處剛換了階段也算，但只算在看到的那個批次，不會放棄後來開始的另一個
export const onSeenBatch = (seen, change) => (document) => (
  seen.startedAt === document.batch?.startedAt ? change(document) : document
)
