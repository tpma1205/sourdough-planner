<script setup>
// 放棄批次的按鈕，按下後先跳出確認
import { ref } from 'vue'
import ActionButton from './ActionButton.vue'

const emit = defineEmits(['abandon'])
const dialog = ref(null)

function abandon() {
  dialog.value.close()
  emit('abandon')
}
</script>

<template>
  <div>
    <ActionButton variant="danger" @click="dialog.showModal()">放棄批次</ActionButton>

    <dialog ref="dialog" aria-labelledby="abandon-title">
      <h2 id="abandon-title">要放棄這個批次嗎？</h2>
      <p>目前的進度會清掉，無法復原。</p>
      <div class="choices">
        <ActionButton variant="quiet" @click="dialog.close()">繼續批次</ActionButton>
        <ActionButton variant="danger" @click="abandon">放棄批次</ActionButton>
      </div>
    </dialog>
  </div>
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
dialog p { margin-top: var(--space-2); }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); margin-top: var(--space-4); }
</style>
