<script setup>
// 裝飾用的照片，寬高和圓角由外層決定。來源見 README 的「字型和照片」。
// 每張各自設定裁切位置，不管裁成多寬多高，主角都留在畫面裡。
import crust from '../assets/photos/crust.webp'
import dough from '../assets/photos/dough.webp'
import loaf from '../assets/photos/loaf.webp'
import pans from '../assets/photos/pans.webp'

const PHOTOS = {
  crust: { src: crust, position: '50% 40%' },
  dough: { src: dough, position: '45% 45%' },
  loaf: { src: loaf, position: '55% 57%' },
  pans: { src: pans, position: '50% 60%' },
}
defineProps({ name: { type: String, required: true } }) // PHOTOS 的其中一個
</script>

<template>
  <img :src="PHOTOS[name].src" alt="" :style="{ objectPosition: PHOTOS[name].position }">
</template>

<style scoped>
img { display: block; width: 100%; object-fit: cover; filter: brightness(var(--photo-brightness)); }
</style>
