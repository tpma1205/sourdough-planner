<script setup>
// 沒有主面板的畫面（配方清單、密碼、還沒有配方）：手機的照片在最上面，電腦的照片固定在左邊，欄寬和 ReadoutLayout 一樣。
import LoafPhoto from './LoafPhoto.vue'
</script>

<template>
  <div class="layout">
    <LoafPhoto class="photo" />
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.layout { padding-top: var(--safe-top); }
.photo { height: 190px; }
.content { max-width: 640px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-5); }

@media (min-width: 900px) {
  .layout { --top: calc(var(--nav-height, 0px) + var(--notice-height, 0px)); display: grid; grid-template-columns: minmax(0, 5fr) minmax(400px, 3fr); }
  .photo { position: sticky; top: var(--top); height: calc(100dvh - var(--top)); }
  .content { width: 100%; max-width: none; }
}
</style>
