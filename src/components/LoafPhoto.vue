<script setup>
// 裝飾用的麵包照片，寬高由外層決定。來源見 README 的「字型和照片」
import loaf from '../assets/loaf.webp'
</script>

<template>
  <img :src="loaf" alt="" width="1400" height="1150">
</template>

<style scoped>
img {
  display: block;
  width: 100%;
  object-fit: cover;
  object-position: 50% 62%;
  filter: brightness(var(--photo-brightness));
}
</style>
