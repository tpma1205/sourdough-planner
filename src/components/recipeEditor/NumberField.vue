<script setup>
// 一列數字輸入。游標在欄位裡時照打的樣子顯示，離開後才換成取位後的數字，值在途中更新也一樣；
// 只有真的打字才會改到值，取位不會。空白或不是數字時，值是 NaN。
import { ref, useId } from 'vue'
import FieldRow from './FieldRow.vue'

const props = defineProps({
  label: { type: String, required: true },
  note: { type: String, default: '' },
  unit: { type: String, default: '' },
  problems: { type: Array, default: () => [] },
  format: { type: Function, required: true }, // 數字 → 顯示的文字
  parse: { type: Function, required: true }, // 輸入的文字 → 數字
})
const value = defineModel({ type: Number, required: true })

const id = useId()
const typed = ref(null) // null：游標不在欄位裡

const formatted = () => (Number.isNaN(value.value) ? '' : props.format(value.value))

function onFocus(event) {
  typed.value = formatted()
  event.target.select()
}

function onInput(event) {
  typed.value = event.target.value
  value.value = props.parse(typed.value)
}
</script>

<template>
  <FieldRow
    :label="label" :label-for="id" :note="note" :unit="unit"
    :problems="problems" :problems-id="`${id}-problems`"
  >
    <template v-if="$slots.label" #label><slot name="label" /></template>
    <input
      :id="id" class="input figure" type="text" inputmode="decimal" autocomplete="off"
      :value="typed ?? formatted()"
      :aria-label="$slots.label ? label : null"
      :aria-invalid="problems.length > 0"
      :aria-describedby="problems.length ? `${id}-problems` : null"
      @input="onInput" @focus="onFocus" @blur="typed = null"
    >
    <template #action><slot name="action" /></template>
  </FieldRow>
</template>

<style scoped>
.input { width: 100%; font-size: var(--text-title); text-align: right; }
</style>
