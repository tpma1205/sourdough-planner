<script setup>
// 進度：目前是第幾個階段，和一條依進度填滿的細線
defineProps({ number: { type: Number, required: true }, total: { type: Number, required: true } })
</script>

<template>
  <p class="progress">
    <span><span class="hidden">第 </span><span class="number">{{ String(number).padStart(2, '0') }}</span><span class="hidden"> 階段，</span></span>
    <span class="track" aria-hidden="true"><span :style="{ width: `${number / total * 100}%` }" /></span>
    <span>共 {{ total }} 階段</span>
  </p>
</template>

<style scoped>
.progress { display: flex; align-items: center; gap: var(--space-3); color: var(--ink-soft); font-size: var(--text-note); white-space: nowrap; }
.number { color: var(--accent); font-family: var(--font-figure); font-size: var(--text-body); }
.track { flex: 0 1 11rem; height: 1px; background: var(--line); }
.track span { display: block; height: 3px; margin-top: -1px; border-radius: var(--pill); background: var(--accent); }
.hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
