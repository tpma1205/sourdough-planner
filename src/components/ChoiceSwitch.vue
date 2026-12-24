<script setup>
// 兩個選一個的切換。options 是 { 值: 顯示的名稱 }；用 aria-label 或 aria-labelledby 說明在選什麼。
// locked 時只能維持目前選的。
import { useId } from 'vue'

defineProps({
  options: { type: Object, required: true },
  locked: { type: Boolean, default: false },
})
const chosen = defineModel({ type: String, required: true })
const id = useId()
</script>

<template>
  <div role="radiogroup" class="switch">
    <label v-for="(name, value) in options" :key="value">
      <input v-model="chosen" type="radio" :name="id" :value="value" :disabled="locked && chosen !== value">
      <span>{{ name }}</span>
    </label>
  </div>
</template>

<style scoped>
.switch { display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid var(--field-line); }
label { position: relative; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
span {
  display: grid;
  place-items: center;
  min-height: calc(var(--tap) + 1px);
  margin-bottom: -1px; /* 選中的粗線蓋在底線上 */
  border-block: 3px solid transparent;
  color: var(--ink-soft);
  letter-spacing: 0.06em;
}
input:checked + span { border-bottom-color: var(--accent); color: var(--accent); font-weight: 600; }
input:focus-visible + span { outline: 3px solid var(--focus); outline-offset: 2px; }
label:has(:disabled) { cursor: default; }
label:has(:disabled) span { opacity: 0.8; }
</style>
