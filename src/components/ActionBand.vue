<script setup>
// 深咖啡橫幅：現在要按的按鈕放在上面。按鈕和說明的顏色由 .on-dark 換成適合深底的。
// 放在 ReadoutLayout 的內容裡時撐滿左右留白（--gutter 和 --gutter-top）。
</script>

<template>
  <div class="band on-dark"><slot /></div>
</template>

<style scoped>
.band {
  margin-inline: calc(-1 * var(--gutter, 0px));
  padding: var(--space-4) var(--gutter, var(--space-4));
  background: var(--band);
}
.band:first-child { margin-top: calc(-1 * var(--gutter-top, 0px)); } /* 和上面的主面板相連 */
</style>
