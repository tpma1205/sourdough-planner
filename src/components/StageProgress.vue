<script setup>
// 進度：每個階段一顆菱形，已完成的填滿，目前階段的大一點。階段多時一起縮小，仍排成一行
defineProps({ number: { type: Number, required: true }, total: { type: Number, required: true } })
</script>

<template>
  <div class="progress">
    <ol :style="{ '--total': total }" aria-hidden="true">
      <li v-for="index in total" :key="index" :class="{ done: index < number, current: index === number }" />
    </ol>
    <p>第 {{ number }} 階段，共 {{ total }} 階段</p>
  </div>
</template>

<style scoped>
.progress { margin: var(--space-3) 0; color: var(--ink-soft); font-size: var(--text-note); text-align: center; }
ol {
  --pitch: min(1.4rem, 100cqi / var(--total));
  display: grid;
  grid-template-columns: repeat(var(--total), var(--pitch));
  place-content: center;
  place-items: center;
  height: var(--space-4);
  margin: 0;
  padding: 0;
  list-style: none;
}
li { width: 42%; aspect-ratio: 1; border: 1px solid currentColor; transform: rotate(45deg); }
.done { border-color: var(--accent); background: var(--accent); }
.current { width: 64%; border-color: var(--frame); background: var(--frame); }
@media (min-width: 900px) { p { display: none; } } /* 旁邊的時間表已經標出目前階段 */
@media (max-height: 720px) { .progress { margin-block: var(--space-2); } }
</style>
