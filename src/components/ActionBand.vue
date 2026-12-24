<script setup>
// 墨綠橫幅：現在要按的按鈕放在上面，按鈕和說明在這裡換成適合深底的顏色。
// 放在 ReadoutLayout 的內容裡時撐滿左右留白（--gutter 和 --gutter-top）。
</script>

<template>
  <div class="band"><slot /></div>
</template>

<style scoped>
.band {
  --accent: var(--on-band);
  --focus: var(--on-band);
  --ink-soft: var(--on-band-soft);
  --line: var(--on-band-line);
  --danger: var(--on-band-problem);
  --warn: var(--on-band-warn);
  --primary: var(--on-band-button);
  --on-primary: var(--band);
  margin-inline: calc(-1 * var(--gutter, 0px));
  padding: var(--space-3) var(--gutter, var(--space-4)) var(--space-3);
  background: var(--band);
  color: var(--on-band);
}
.band:first-child { margin-top: calc(-1 * var(--gutter-top, 0px)); } /* 和上面的主面板或照片相連 */
.band::before { content: ''; display: block; height: 1px; margin-bottom: var(--space-3); background: var(--line); }
</style>
