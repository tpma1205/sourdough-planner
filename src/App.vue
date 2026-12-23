<script setup>
import { computed, watch } from 'vue'
import { useAccess } from './sync/useAccess.js'
import { useDocument } from './sync/useDocument.js'
import { useRoute } from './composables/useRoute.js'
import AppNav from './components/AppNav.vue'
import BatchScreen from './screens/BatchScreen.vue'
import PasswordScreen from './screens/PasswordScreen.vue'
import RecipeListScreen from './screens/RecipeListScreen.vue'
import RecipeScreen from './screens/RecipeScreen.vue'

const screens = { batch: BatchScreen, recipes: RecipeListScreen, recipe: RecipeScreen }

const { access, check } = useAccess()
const { doc, error, dismissError } = useDocument()
const route = useRoute()
const screen = computed(() => screens[route.value.screen])

watch(route, () => {
  dismissError()
  scrollTo(0, 0)
}, { flush: 'post' })
if (access.value === 'checking') check()
</script>

<template>
  <PasswordScreen v-if="access !== 'granted'" />
  <template v-else>
    <AppNav :screen="route.screen" />
    <main>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <component :is="screen" v-if="doc" :recipe-id="route.recipeId" />
    </main>
  </template>
</template>

<style scoped>
main { padding-bottom: calc(var(--nav-height) + env(safe-area-inset-bottom)); }
.error {
  position: sticky; /* 捲到下面按儲存時也看得到 */
  top: 0;
  z-index: 2;
  padding: calc(var(--space-3) + env(safe-area-inset-top)) var(--space-4) var(--space-3);
  background: var(--danger);
  color: var(--surface);
  font-weight: 600;
}
@media (min-width: 900px) {
  main { padding-bottom: 0; }
  .error { top: var(--nav-height); }
}
</style>
