<script setup>
// 首頁和配方共用的版面：主面板放現在最重要的一個數字，下面可以接一條橫幅（#band），其餘內容接在後面。
// 手機上下排列；電腦左右並排，主面板和橫幅固定在左邊，視窗太矮放不下時可以自己捲動，右邊最上面是照片。
// pinned：手機上最上面也有照片，主面板釘在頂端，內容要排得夠矮。
// tone：主面板換底色，check、due 或 overdue；只靠顏色看不出意思，內容也要寫出來。
import ActionBand from './ActionBand.vue'
import LoafPhoto from './LoafPhoto.vue'
import OrnateFrame from './OrnateFrame.vue'

defineProps({ pinned: { type: Boolean, default: false }, tone: { type: String, default: '' } })
</script>

<template>
  <div class="layout" :class="{ pinned }">
    <LoafPhoto class="photo" />
    <div class="lead">
      <header class="panel" :class="tone">
        <OrnateFrame class="ornament" />
        <div class="readout"><slot name="panel" /></div>
      </header>
      <ActionBand v-if="$slots.band" class="actions"><slot name="band" /></ActionBand>
    </div>
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.panel {
  --frame: var(--gold);
  position: relative;
  padding: calc(var(--space-2) + var(--safe-top)) var(--space-2) var(--space-2);
  background:
    repeating-linear-gradient(0deg, var(--weave) 0 1px, transparent 1px 3px),
    repeating-linear-gradient(90deg, var(--weave) 0 1px, transparent 1px 3px),
    var(--panel);
}
.ornament { inset: calc(var(--space-2) + var(--safe-top)) var(--space-2) var(--space-2); }
.readout { container-type: inline-size; padding: 20px 20px 36px; }
/* 時間到了的深底色，字和線都要換 */
.check, .due, .overdue {
  --accent: var(--on-tone);
  --ink: var(--on-tone);
  --ink-soft: var(--on-tone-soft);
  --focus: var(--on-tone);
  --frame: var(--on-tone-line);
  --surface: transparent; /* 按鈕只剩外框 */
  --field-line: var(--on-tone-line);
  --line: var(--on-tone-line);
  --weave: var(--on-tone-weave);
  color: var(--ink);
}
.check { --panel: var(--panel-check); }
.due { --panel: var(--panel-due); }
.overdue { --panel: var(--panel-overdue); }

.content {
  --gutter: var(--space-4);
  --gutter-top: var(--space-3);
  display: grid;
  gap: var(--space-5);
  max-width: 640px;
  margin: 0 auto;
  padding: var(--gutter-top) var(--gutter) var(--space-5);
}

@media (max-width: 899px) {
  .layout:not(.pinned) .photo { display: none; }
  .pinned .photo { height: 190px; margin-top: var(--safe-top); }
  .pinned .lead {
    position: sticky;
    top: calc(var(--notice-height) + var(--safe-top)); /* 頂端說明的下緣，見 App.vue */
    z-index: 1;
  }
  /* 往下捲時，內容不從狀態列後面露出來 */
  .pinned::before { content: ''; position: fixed; inset: 0 0 auto; z-index: 1; height: var(--safe-top); background: var(--page); }
  .pinned .panel { padding: 0; border-bottom: 1px solid var(--line); }
  .pinned .ornament { display: none; }
  .pinned .readout { padding: var(--space-2) var(--space-4); }
}

@media (min-width: 900px) {
  .layout {
    display: grid;
    grid-template: auto 1fr / minmax(0, 5fr) minmax(400px, 3fr);
    min-height: calc(100dvh - var(--nav-height) - var(--notice-height));
  }
  .lead {
    position: sticky;
    top: calc(var(--nav-height) + var(--notice-height));
    grid-area: 1 / 1 / -1;
    display: grid;
    grid-template-rows: 1fr auto;
    height: calc(100dvh - var(--nav-height) - var(--notice-height));
    overflow: hidden auto;
    scrollbar-color: var(--gold) transparent;
  }
  .actions { position: sticky; bottom: 0; }
  .panel { display: grid; align-items: center; padding: 14px; }
  .ornament { inset: 14px; }
  .readout { padding: var(--space-4) var(--space-5); }
  .photo { grid-area: 1 / 2; height: 172px; }
  .content { grid-area: 2 / 2; width: 100%; max-width: none; margin: 0; align-content: start; }
}
/* 筆電的視窗常常只有六百多高：排緊一點，盡量不必捲動 */
@media (min-width: 900px) and (max-height: 720px) {
  .panel { padding: var(--space-2); }
  .ornament { inset: var(--space-2); }
  .readout { padding-block: 12px 20px; }
}
</style>
