// 領域核心的測試共用的時刻。只有測試用，不放進 index.js。

// '12:25' → 規格行為表開工當天的時刻；第二個參數是過了幾天
export const at = (clock, days = 0) => {
  const [hours, minutes] = clock.split(':').map(Number)
  return Date.UTC(2026, 0, 5 + days, hours, minutes)
}
