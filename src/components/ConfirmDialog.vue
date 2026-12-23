<script setup>
// 確認用的對話框，內容來自 useConfirm()。打開時游標在取消，按 Esc 也是取消
import { ref, watch } from 'vue'
import { useQuestion } from '../composables/useConfirm.js'
import ActionButton from './ActionButton.vue'

const question = useQuestion()
const dialog = ref(null)

watch(question, (asked) => {
  if (!asked) dialog.value.close()
  else if (!dialog.value.open) dialog.value.showModal()
}, { flush: 'post' })

function onClose() {
  if (!dialog.value.open) question.value?.answer(false)
}
</script>

<template>
  <dialog ref="dialog" aria-labelledby="confirm-title" aria-describedby="confirm-text" @close="onClose">
    <template v-if="question">
      <h2 id="confirm-title">{{ question.title }}</h2>
      <p id="confirm-text">{{ question.text }}</p>
      <div class="choices">
        <ActionButton variant="quiet" @click="question.answer(false)">{{ question.cancel }}</ActionButton>
        <ActionButton variant="danger" @click="question.answer(true)">{{ question.action }}</ActionButton>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
dialog {
  width: min(400px, calc(100% - 2 * var(--space-4)));
  padding: var(--space-4);
  border: 1px solid var(--line);
  border-radius: var(--radius);
  background: var(--surface);
  color: var(--ink);
}
dialog::backdrop { background: rgb(0 0 0 / 0.5); }
p { margin-top: var(--space-2); }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); margin-top: var(--space-4); }
.choices button { padding-inline: var(--space-2); } /* 最窄的手機上四個字也排成一行 */
</style>
