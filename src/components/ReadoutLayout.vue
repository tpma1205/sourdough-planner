<script setup>
// 首頁和配方共用的版面：主面板放現在最重要的一個數字，其餘內容接在後面。
// 手機上下排列；電腦左右並排，主面板固定在旁邊，視窗太矮放不下時可以自己捲動。
// pinned：手機上主面板也釘在頂端，內容要排得夠矮。
// tone：主面板換底色，check、due 或 overdue；只靠顏色看不出意思，內容也要寫出來。
defineProps({ pinned: { type: Boolean, default: false }, tone: { type: String, default: '' } })
</script>

<template>
  <div class="layout">
    <header class="panel" :class="[tone, { pinned }]"><slot name="panel" /></header>
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.panel {
  padding: calc(var(--space-4) + var(--safe-top)) var(--space-4) var(--space-4);
  background: var(--panel);
  color: var(--on-panel);
  --focus: var(--on-panel);
}
.check { --panel: var(--panel-check); }
.due { --panel: var(--panel-due); }
.overdue { --panel: var(--panel-overdue); }
.pinned {
  position: sticky;
  top: var(--notice-height); /* 頂端說明的下緣，見 App.vue */
  z-index: 1;
  padding: calc(var(--space-3) + var(--safe-top)) var(--space-4) var(--space-3);
}
.content {
  display: grid;
  gap: var(--space-5);
  max-width: 640px;
  margin: 0 auto;
  padding: var(--space-4) var(--space-4) var(--space-5);
}

@media (min-width: 900px) {
  .layout { display: grid; grid-template-columns: 2fr 3fr; }
  .panel {
    position: sticky;
    top: calc(var(--nav-height) + var(--notice-height));
    height: calc(100dvh - var(--nav-height) - var(--notice-height));
    padding: var(--space-5);
    overflow: hidden auto;
    scrollbar-color: var(--on-panel-soft) transparent;
  }
  .content { width: 100%; align-content: start; padding: var(--space-5); }
}
/* 筆電的視窗常常只有六百多高：排緊一點，盡量不必捲動 */
@media (min-width: 900px) and (max-height: 720px) {
  .panel { --text-clock-compact: min(9rem, 36cqi, 12dvh); padding-block: var(--space-4); }
}
</style>
