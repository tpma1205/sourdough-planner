<script setup>
// 沒有主面板的畫面（配方清單、密碼、還沒有配方）：手機的照片在最上面；電腦的內容在左邊，照片固定在右邊。
import BakeryPhoto from './BakeryPhoto.vue'

defineProps({ photo: { type: String, default: 'dough' } }) // 見 BakeryPhoto
</script>

<template>
  <div class="layout">
    <BakeryPhoto :name="photo" class="photo" />
    <div class="content"><slot /></div>
  </div>
</template>

<style scoped>
.layout { padding-top: var(--safe-top); }
.photo { height: 190px; }
.content { max-width: 640px; margin: 0 auto; padding: var(--space-4) var(--space-4) var(--space-5); }

@media (min-width: 900px) {
  .layout {
    --top: calc(var(--nav-height, 0px) + var(--notice-height, 0px));
    display: grid;
    grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
    gap: var(--space-5);
    max-width: 1440px;
    margin: 0 auto;
    padding: var(--space-5);
  }
  .photo {
    grid-area: 1 / 2;
    position: sticky;
    top: calc(var(--top) + var(--space-5));
    height: calc(100dvh - var(--top) - 2 * var(--space-5));
    border-radius: var(--radius);
  }
  .content { grid-area: 1 / 1; width: 100%; max-width: 760px; padding: 0; }
}
</style>
