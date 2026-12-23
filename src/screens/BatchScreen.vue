<script setup>
// 首頁就是批次：沒有批次時選配方開始，待開工時等按下開始，進行中顯示目前階段，冷卻完成後收尾。
import { computed, watch } from 'vue'
import {
  batchStatus, completeStage, endBatch, finishBatch, originalRecipe, scheduleBatch, startBatch, startScheduledBatch,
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

// 存檔中和剛存完的半秒內不理會下一次按下，手滑連按兩下才不會跳過一個階段
let busy = false
async function act(change) {
  if (busy) return
  busy = true
  tick() // 以按下的那一刻為準
  await update((document) => change(document, now.value))
  setTimeout(() => { busy = false }, 500)
}

const start = (recipeId) => act((document, at) => startBatch(document, recipeId, at))
const schedule = (recipeId, targetAt) => act((document, at) => scheduleBatch(document, recipeId, targetAt, at))
const startScheduled = () => act(startScheduledBatch)
const complete = () => act(completeStage)
const end = () => act((document) => endBatch(document))
const finish = (bakedPerLoaf) => act((document) => finishBatch(document, bakedPerLoaf))
</script>

<template>
  <BatchStart v-if="status === 'none'" :recipes="doc.recipes" :now="now" @start="start" @schedule="schedule" />
  <BatchWaiting v-else-if="status === 'waiting'" :batch="doc.batch" :now="now" @start="startScheduled" @cancel="end" />
  <BatchRunning v-else-if="status === 'running'" :batch="doc.batch" :now="now" @complete="complete" @abandon="end" />
  <BatchFinishing v-else :batch="doc.batch" :original="originalRecipe(doc)" @finish="finish" />
</template>
