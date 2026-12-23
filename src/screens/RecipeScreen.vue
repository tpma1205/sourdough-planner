<script setup>
import { computed } from 'vue'
import { useDocument } from '../sync/useDocument.js'
import RecipeOverview from '../components/RecipeOverview.vue'

const props = defineProps({ recipeId: { type: String, required: true } })

const { doc } = useDocument()
const recipe = computed(() => doc.value.recipes.find(({ id }) => id === props.recipeId))
</script>

<template>
  <RecipeOverview v-if="recipe" :recipe="recipe" />
  <p v-else class="missing">找不到這份配方，<a href="#/recipes">回到配方清單</a>。</p>
</template>

<style scoped>
.missing { padding: var(--space-5) var(--space-4); }
</style>
