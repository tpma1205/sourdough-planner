<script setup>
// rows 來自領域核心的 listIngredients()
defineProps({ rows: { type: Array, required: true } })
</script>

<template>
  <dl>
    <div v-for="(row, index) in rows" :key="index">
      <dt>{{ row.name }}</dt>
      <dd class="figure">{{ row.grams }}<span class="unit"> g</span></dd>
    </div>
  </dl>
</template>

<style scoped>
div {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: var(--space-3);
  min-height: var(--tap);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
dd { flex: none; }
</style>
