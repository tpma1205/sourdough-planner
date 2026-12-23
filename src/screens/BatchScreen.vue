<script setup>
// 首頁就是批次：沒有批次時選配方開始，待開工時等按下開始，進行中顯示目前階段，冷卻完成後收尾。
import { computed, shallowRef, watch } from 'vue'
import {
  adjustStage, batchStatus, completeStage, endBatch, finishBatch, isSameStage, onSeenBatch, onSeenStage,
  originalRecipe, scheduleBatch, startBatch, startScheduledBatch, undoStage,
} from '../domain/index.js'
import { useNow } from '../composables/useNow.js'
import { useDocument } from '../sync/useDocument.js'
import BatchFinishing from '../components/BatchFinishing.vue'
import BatchRunning from '../components/BatchRunning.vue'
import BatchStart from '../components/BatchStart.vue'
import BatchWaiting from '../components/BatchWaiting.vue'

const { doc, update } = useDocument()
const { now, tick } = useNow()

const status = computed(() => (doc.value.batch ? batchStatus(doc.value.batch) : 'none'))
watch(status, () => scrollTo(0, 0), { flush: 'post' })

// 換了階段，同一個位置的按鈕就是另一個動作。畫面剛換階段的半秒內不理會按下，手滑連按兩下完成，
// 或另一台裝置剛好先按了，都不會多跳過一個階段
let changedAt = -Infinity
watch(() => doc.value.batch, (batch, previous) => {
  if (!isSameStage(batch, previous)) changedAt = performance.now()
})

// 倒數等存好才會變，連線慢時先讓畫面說明按下的有收到。每次按下一項，minutes 是它要加的分鐘
const saving = shallowRef([])
async function save(change, minutes = 0) {
  const press = { minutes }
  saving.value = [...saving.value, press]
  await update(change)
  saving.value = saving.value.filter((other) => other !== press)
}

// 存檔中按下的會排隊，onSeenStage 讓它只算在按下時的階段
function act(change, minutes) {
  if (performance.now() - changedAt < 500) return
  tick() // 以按下的那一刻為準
  const at = now.value
  save(onSeenStage(doc.value.batch, (document) => change(document, at)), minutes)
}

const start = (recipeId) => act((document, at) => startBatch(document, recipeId, at))
const schedule = (recipeId, targetAt) => act((document, at) => scheduleBatch(document, recipeId, targetAt, at))
const startScheduled = () => act(startScheduledBatch)
const complete = () => act(completeStage)
const adjust = (minutes) => act((document, at) => adjustStage(document, minutes, at), minutes)
const undo = () => act((document) => undoStage(document))
const cancel = () => act(endBatch)
const abandon = () => save(onSeenBatch(doc.value.batch, endBatch)) // 確認過了，不是手滑，剛換階段也算
const finish = (bakedPerLoaf) => act((document) => finishBatch(document, bakedPerLoaf))
</script>

<template>
  <BatchStart v-if="status === 'none'" :recipes="doc.recipes" :now="now" @start="start" @schedule="schedule" />
  <BatchWaiting v-else-if="status === 'waiting'" :batch="doc.batch" :now="now" @start="startScheduled" @cancel="cancel" />
  <BatchRunning
    v-else-if="status === 'running'" :key="doc.batch.startedAt" :batch="doc.batch" :now="now" :saving="saving"
    @complete="complete" @adjust="adjust" @undo="undo" @abandon="abandon"
  />
  <BatchFinishing v-else :batch="doc.batch" :original="originalRecipe(doc)" @finish="finish" @undo="undo" />
</template>
