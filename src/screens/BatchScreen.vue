<script setup>
// 首頁就是批次。目前還不能開始批次，先顯示第一份配方。
import { computed } from 'vue'
import { useDocument } from '../sync/useDocument.js'
import RecipeOverview from '../components/RecipeOverview.vue'

const { doc } = useDocument()
const recipe = computed(() => doc.value.recipes[0])
</script>

<template>
  <RecipeOverview v-if="recipe" :recipe="recipe" />
</template>
