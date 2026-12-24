<script setup>
import { computed, onBeforeUnmount, ref } from 'vue'
import { calculateRecipe, copyRecipe, formatGrams, formatPercent, removeRecipe } from '../domain/index.js'
import { useConfirm } from '../composables/useConfirm.js'
import { useDocument } from '../sync/useDocument.js'
import LogOut from '../components/LogOut.vue'
import PhotoLayout from '../components/PhotoLayout.vue'

const { doc, update } = useDocument()
const ask = useConfirm()

const rows = computed(() => doc.value.recipes.map((recipe) => {
  const { hydration, doughWeight } = calculateRecipe(recipe)
  return {
    id: recipe.id,
    name: recipe.name,
    hydration: formatPercent(hydration),
    doughWeight: formatGrams(doughWeight),
  }
}))

// 複製多半是為了微調，所以直接打開複本。存好之前已經離開清單的，就不再換畫面
const copyingId = ref(null) // 正在複製的，存好之前不能再按
let hasLeft = false
onBeforeUnmount(() => { hasLeft = true })

async function copy(id) {
  const copyId = crypto.randomUUID()
  copyingId.value = id
  const saved = await update((current) => copyRecipe(current, id, copyId))
  copyingId.value = null
  if (saved && !hasLeft) location.hash = `#/recipes/${copyId}`
}

async function remove({ id, name }) {
  const confirmed = await ask({
    title: `要刪除「${name}」嗎？`, text: '刪除後無法復原。', cancel: '保留配方', action: '刪除配方',
  })
  if (confirmed) update((current) => removeRecipe(current, id))
}
</script>

<template>
  <PhotoLayout>
    <header>
      <h1>配方</h1>
      <a class="add text-link" href="#/recipes/new">＋ 新增配方</a>
    </header>
    <ul v-if="rows.length">
      <li v-for="row in rows" :key="row.id">
        <a class="recipe" :href="`#/recipes/${row.id}`">
          <span><span class="name">{{ row.name }}</span><span class="note">麵團總重 {{ row.doughWeight }} g</span></span>
          <span class="hydration"><span class="note">總含水率</span><span class="figure">{{ row.hydration }}<span class="unit"> %</span></span></span>
        </a>
        <div class="actions">
          <button
            type="button" class="text-link" :aria-label="`${copyingId === row.id ? '正在複製' : '複製'}${row.name}`"
            :disabled="copyingId !== null" @click="copy(row.id)"
          >
            {{ copyingId === row.id ? '複製中' : '複製' }}
          </button>
          <button type="button" class="text-link" :aria-label="`刪除${row.name}`" @click="remove(row)">刪除</button>
        </div>
      </li>
    </ul>
    <p v-else class="empty">還沒有配方。新增一份，就能算出含水率和重量，也才能開始批次。</p>
    <LogOut />
  </PhotoLayout>
</template>

<style scoped>
header { display: flex; justify-content: space-between; align-items: center; margin-bottom: var(--space-2); }
h1 { font-size: var(--text-heading); letter-spacing: 0.08em; }
.add { display: grid; align-items: center; }
li, .empty { border-top: 1px solid var(--line); }
.empty { padding-top: var(--space-3); }
.recipe {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap);
  padding-top: var(--space-3);
  text-decoration: none;
}
.note { display: block; }
.recipe .name { color: var(--accent); }
.hydration { flex: none; text-align: right; }
.hydration .figure { font-size: var(--text-title); }

.actions { display: flex; gap: var(--space-4); }
.actions button { min-width: var(--tap); font-weight: 400; text-align: left; }
</style>
