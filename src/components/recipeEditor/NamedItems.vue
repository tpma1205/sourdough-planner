<script setup>
// 可以增減的材料：多種粉或多種配料，每列有名稱和克數。
import { nextTick, ref } from 'vue'
import { formatGrams, parseNumber } from '../../domain/index.js'
import NumberField from './NumberField.vue'

const props = defineProps({
  what: { type: String, required: true }, // 粉、配料
  field: { type: String, required: true }, // 不能儲存的原因用的欄位名稱
  notes: { type: Array, required: true }, // 每列的附註
  problemsOf: { type: Function, required: true },
})
const items = defineModel({ type: Array, required: true })

const list = ref(null)

async function add() {
  items.value.push({ name: '', grams: 0 })
  await nextTick()
  list.value.querySelector('li:last-child input').focus()
}

const problemsAt = (index) => props.problemsOf(`${props.field}.${index}.name`, `${props.field}.${index}.grams`)
</script>

<template>
  <div>
    <ul ref="list">
      <li v-for="(item, index) in items" :key="index">
        <NumberField
          v-model="item.grams" :label="`${item.name || what}的重量`" :note="notes[index]" unit="g"
          :format="formatGrams" :parse="parseNumber" :problems="problemsAt(index)"
        >
          <template #label>
            <input
              v-model="item.name" class="input name" type="text" autocomplete="off" :aria-label="`${what}的名稱`"
              :aria-invalid="problemsOf(`${field}.${index}.name`).length > 0"
            >
          </template>
          <template #action>
            <button type="button" class="remove" :aria-label="`移除${item.name || what}`" @click="items.splice(index, 1)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </template>
        </NumberField>
      </li>
    </ul>
    <p v-if="problemsOf(field).length" class="problem">{{ problemsOf(field)[0] }}</p>
    <button type="button" class="add" @click="add">＋ 加一種{{ what }}</button>
  </div>
</template>

<style scoped>
.name { width: 100%; }
.remove {
  display: grid;
  place-items: center;
  width: var(--tap);
  height: var(--tap);
  padding: 0;
  background: none;
  border: 0;
  color: var(--ink-soft);
  cursor: pointer;
}
.remove svg { width: 24px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
.add {
  width: 100%;
  min-height: var(--tap);
  padding: 0;
  background: none;
  border: 0;
  border-top: 1px solid var(--line);
  color: var(--accent);
  font-weight: 600;
  text-align: left;
  cursor: pointer;
}
</style>
