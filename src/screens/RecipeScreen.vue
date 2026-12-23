<script setup>
import { computed } from 'vue'
import { newRecipe } from '../domain/index.js'
import { useDocument } from '../sync/useDocument.js'
import RecipeEditor from '../components/recipeEditor/RecipeEditor.vue'

const props = defineProps({ recipeId: { type: String, required: true } })

const { doc } = useDocument()
const isNew = computed(() => props.recipeId === 'new')
const recipe = computed(() => (
  isNew.value ? newRecipe(crypto.randomUUID()) : doc.value.recipes.find(({ id }) => id === props.recipeId)
))
</script>

<template>
  <RecipeEditor v-if="recipe" :key="recipeId" :recipe="recipe" :is-new="isNew" />
  <p v-else class="missing">找不到這份配方，<a href="#/recipes">回到配方清單</a>。</p>
</template>

<style scoped>
.missing { padding: var(--space-5) var(--space-4); }
</style>
