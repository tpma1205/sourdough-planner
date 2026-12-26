<script setup>
// 首頁和配方共用的版面：主面板放現在最重要的一個數字，下面可以接一條橫幅（#band），其餘內容接在後面。
// 主面板是深咖啡底，照片墊在後面並壓暗，字放在哪裡都看得清楚。
// 手機上下排列；電腦左右並排，主面板和橫幅固定在左邊，視窗太矮放不下時可以自己捲動。
// pinned：用在內容比主面板重要的畫面。手機的主面板釘在頂端，內容要排得夠矮；電腦的內容拿較寬的一邊。
// tone：主面板換底色，check、due 或 overdue；只靠顏色看不出意思，內容也要寫出來。
import ActionBand from './ActionBand.vue'
import BakeryPhoto from './BakeryPhoto.vue'

defineProps({
  photo: { type: String, default: 'crust' }, // 見 BakeryPhoto
  pinned: { type: Boolean, default: false },
  tone: { type: String, default: '' },
})
</script>

<template>
  <div class="layout" :class="{ pinned }">
    <div class="lead">
      <header class="panel on-dark" :class="tone">
        <BakeryPhoto :name="photo" class="photo" />
        <div class="readout"><slot name="panel" /></div>
      </header>
      <ActionBand v-if="$slots.band" class="actions"><slot name="band" /></ActionBand>
    </div>
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.panel {
  position: relative;
  isolation: isolate;
  padding-top: var(--safe-top);
  background: var(--panel);
}
.photo { position: absolute; inset: 0; z-index: -1; height: 100%; opacity: 0.3; }
/* 時間到了整塊換色，照片收掉，遠遠就看得出來 */
.check { --panel: var(--panel-check); }
.due { --panel: var(--panel-due); }
.overdue { --panel: var(--panel-overdue); }
:is(.check, .due, .overdue) .photo { display: none; }

.readout { container-type: inline-size; padding: var(--space-4); }

.content {
  --gutter: var(--space-4);
  --gutter-top: var(--space-4);
  display: grid;
  gap: var(--space-5);
  max-width: 640px;
  margin: 0 auto;
  padding: var(--gutter-top) var(--gutter) var(--space-5);
}

@media (max-width: 899px) {
  .pinned { padding-top: var(--safe-top); }
  .pinned .lead {
    position: sticky;
    top: calc(var(--notice-height) + var(--safe-top)); /* 頂端說明的下緣，見 App.vue */
    z-index: 1;
  }
  /* 往下捲時，內容不從狀態列後面露出來 */
  .pinned::before { content: ''; position: fixed; inset: 0 0 auto; z-index: 1; height: var(--safe-top); background: var(--panel); }
  .pinned .panel { padding: 0; }
  .pinned .readout { padding: var(--space-3) var(--space-4); }
}

@media (min-width: 900px) {
  .layout {
    display: grid;
    grid-template-columns: minmax(0, 5fr) minmax(400px, 3fr);
    min-height: calc(100dvh - var(--nav-height) - var(--notice-height));
  }
  .layout.pinned { grid-template-columns: minmax(0, 2fr) minmax(0, 3fr); }
  .lead {
    position: sticky;
    top: calc(var(--nav-height) + var(--notice-height));
    display: grid;
    grid-template-rows: 1fr auto;
    height: calc(100dvh - var(--nav-height) - var(--notice-height));
    overflow: hidden auto;
    scrollbar-color: var(--field-line) transparent;
  }
  .actions { position: sticky; bottom: 0; }
  .panel { display: grid; align-items: center; padding: 0; }
  /* 字在左邊，照片往右邊漸漸清楚；最亮的地方仍然夠暗，字壓上去也看得清楚 */
  .photo { opacity: 0.5; mask-image: linear-gradient(90deg, rgb(0 0 0 / 0.25) 30%, #000); }
  .readout { padding: var(--space-4) var(--space-6); }
  .content { width: 100%; margin: 0; align-content: start; }
  .layout:not(.pinned) .content { max-width: none; }
  .pinned .content { --gutter: var(--space-5); --gutter-top: var(--space-5); max-width: 800px; }
}
/* 筆電的視窗常常只有六百多高：排緊一點，盡量不必捲動 */
@media (min-width: 900px) and (max-height: 720px) {
  .readout { padding-block: var(--space-3); }
}
</style>
