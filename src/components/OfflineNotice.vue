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
  <p role="status">離線，資料讀取時間：{{ moment }}</p>
</template>

<style scoped>
p {
  padding: var(--space-2) var(--space-4);
  background: var(--ink);
  color: var(--page);
  font-size: var(--text-note);
  font-weight: 600;
}
</style>
