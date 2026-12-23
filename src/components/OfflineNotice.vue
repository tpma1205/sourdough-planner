<script setup>
// 離線時一直看得到的標示，說明畫面上的資料是什麼時候讀到的
import { computed } from 'vue'
import { formatClock, formatDay } from '../domain/index.js'
import { useNow } from '../composables/useNow.js'

const props = defineProps({ readAt: { type: Number, required: true } })

const { now } = useNow()
const moment = computed(() => `${formatDay(props.readAt, now.value)} ${formatClock(props.readAt)}`)
</script>

<template>
  <p role="status">離線，這是 {{ moment }} 讀到的資料</p>
</template>

<style scoped>
/* 高度要和 --notice-height 一致，釘在頂端的主面板才不會被蓋住 */
p {
  display: grid;
  align-items: center;
  box-sizing: content-box;
  min-height: var(--notice-height);
  padding: env(safe-area-inset-top) var(--space-4) 0;
  background: var(--ink);
  color: var(--page);
  font-size: var(--text-note);
  font-weight: 600;
}
</style>
