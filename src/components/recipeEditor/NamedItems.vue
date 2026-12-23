<script setup>
// 可以增減的材料：多種粉或多種配料，每列有名稱，以及克數或百分比。
import { nextTick, ref } from 'vue'
import { formatGrams, formatPercent, parseNumber, parsePercent } from '../../domain/index.js'
import NumberField from './NumberField.vue'

const AMOUNTS = {
  grams: { name: '重量', unit: 'g', format: formatGrams, parse: parseNumber },
  share: { name: '粉配比', unit: '%', format: formatPercent, parse: parsePercent },
  ratio: { name: '百分比', unit: '%', format: formatPercent, parse: parsePercent },
}

const props = defineProps({
  what: { type: String, required: true }, // 粉、配料
  amount: { type: String, default: 'grams' }, // 每列輸入哪個數字，AMOUNTS 的其中一個
  field: { type: String, required: true }, // 不能儲存的原因用的欄位名稱
  notes: { type: Array, required: true }, // 每列的附註
  problemsOf: { type: Function, required: true },
})
const items = defineModel({ type: Array, required: true })

const list = ref(null)
const addButton = ref(null)

async function add() {
  items.value.push({ name: '', [props.amount]: 0 })
  await nextTick()
  list.value.querySelector('li:last-child input').focus()
}

// 移除最後一列時按鈕跟著不見，游標改到「加一種」，用鍵盤才接得下去
async function remove(index) {
  items.value.splice(index, 1)
  await nextTick()
  if (document.activeElement === document.body) addButton.value.focus()
}

const problemsAt = (index) => (
  props.problemsOf(`${props.field}.${index}.name`, `${props.field}.${index}.${props.amount}`)
)
</script>

<template>
  <div>
    <ul ref="list">
      <li v-for="(item, index) in items" :key="index">
        <NumberField
          v-model="item[amount]" :label="`${item.name || what}的${AMOUNTS[amount].name}`" :note="notes[index]"
          :unit="AMOUNTS[amount].unit" :format="AMOUNTS[amount].format" :parse="AMOUNTS[amount].parse"
          :problems="problemsAt(index)"
        >
          <template #label>
            <input
              v-model="item.name" class="input name" type="text" autocomplete="off" :aria-label="`${what}的名稱`"
              :aria-invalid="problemsOf(`${field}.${index}.name`).length > 0"
            >
          </template>
          <template #action>
            <button type="button" class="remove" :aria-label="`移除${item.name || what}`" @click="remove(index)">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </template>
        </NumberField>
      </li>
    </ul>
    <p v-if="problemsOf(field).length" class="problem">{{ problemsOf(field)[0] }}</p>
    <button ref="addButton" type="button" class="add" @click="add">＋ 加一種{{ what }}</button>
  </div>
</template>

<style scoped>
.name { width: 100%; }
@media (max-width: 374px) { .name { padding: 0 var(--space-2); } } /* 放得下四個字 */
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
