<script setup>
import ActionButton from './ActionButton.vue'
import ReadoutLayout from './ReadoutLayout.vue'

defineProps({ batch: { type: Object, required: true } })
const emit = defineEmits(['end'])
</script>

<template>
  <ReadoutLayout>
    <template #panel>
      <h1>冷卻完成</h1>
      <p class="recipe">{{ batch.recipe.name }}，{{ batch.recipe.loaves }} 顆</p>
    </template>

    <div>
      <ActionButton @click="emit('end')">結束批次</ActionButton>
      <p class="note hint">結束後清掉這個批次，不留歷史。</p>
    </div>
  </ReadoutLayout>
</template>

<style scoped>
.recipe { margin-top: var(--space-3); color: var(--on-panel-soft); }
.hint { margin-top: var(--space-2); }
</style>
