<script setup>
// 兩個選一個的切換。options 是 { 值: 顯示的名稱 }；用 aria-label 或 aria-labelledby 說明在選什麼。
// locked 時只能維持目前選的；onPanel 是放在主面板上的配色。
import { useId } from 'vue'

defineProps({
  options: { type: Object, required: true },
  locked: { type: Boolean, default: false },
  onPanel: { type: Boolean, default: false },
})
const chosen = defineModel({ type: String, required: true })
const id = useId()
</script>

<template>
  <div role="radiogroup" class="switch" :class="{ 'on-panel': onPanel }">
    <label v-for="(name, value) in options" :key="value">
      <input v-model="chosen" type="radio" :name="id" :value="value" :disabled="locked && chosen !== value">
      <span>{{ name }}</span>
    </label>
  </div>
</template>

<style scoped>
.switch {
  --chosen: var(--accent);
  --on-chosen: var(--surface);
  display: grid;
  grid-template-columns: 1fr 1fr;
  border: 1px solid var(--field-line);
  border-radius: var(--radius);
}
.on-panel { --chosen: var(--on-panel); --on-chosen: var(--panel); border-color: var(--on-panel-soft); }
label { position: relative; cursor: pointer; }
input { position: absolute; inset: 0; width: 100%; height: 100%; margin: 0; opacity: 0; cursor: inherit; }
span {
  display: grid;
  place-items: center;
  min-height: var(--tap);
  border-radius: calc(var(--radius) - 1px);
  font-weight: 600;
}
input:checked + span { background: var(--chosen); color: var(--on-chosen); }
input:focus-visible + span { outline: 3px solid var(--chosen); outline-offset: 2px; }
label:has(:disabled) { color: var(--ink-soft); cursor: default; }
</style>
