<script setup>
import { computed, watch } from 'vue'
import { useAccess } from './sync/useAccess.js'
import { useDocument } from './sync/useDocument.js'
import { useRoute } from './composables/useRoute.js'
import AppNav from './components/AppNav.vue'
import OfflineNotice from './components/OfflineNotice.vue'
import BatchScreen from './screens/BatchScreen.vue'
import PasswordScreen from './screens/PasswordScreen.vue'
import RecipeListScreen from './screens/RecipeListScreen.vue'
import RecipeScreen from './screens/RecipeScreen.vue'

const screens = { batch: BatchScreen, recipes: RecipeListScreen, recipe: RecipeScreen }

const { access, check } = useAccess()
const { doc, error, offline, readAt, dismissError } = useDocument()
const route = useRoute()
const screen = computed(() => screens[route.value.screen])
const showsOffline = computed(() => Boolean(offline.value && doc.value))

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
    <main :class="{ offline: showsOffline }">
      <div class="notices">
        <OfflineNotice v-if="showsOffline" :read-at="readAt" />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </div>
      <component :is="screen" v-if="doc" :recipe-id="route.recipeId" />
    </main>
  </template>
</template>

<style scoped>
main {
  padding-bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  overflow-anchor: none; /* 不然標示出現時 Chrome 可能自己往下捲，蓋住第一行 */
}
.offline { --notice-height: 2.5rem; }
.notices {
  position: sticky; /* 捲到下面按儲存時也看得到 */
  top: 0;
  z-index: 2;
}
.error {
  padding: calc(var(--space-3) + env(safe-area-inset-top)) var(--space-4) var(--space-3);
  background: var(--danger);
  color: var(--surface);
  font-weight: 600;
}
@media (min-width: 900px) {
  main { padding-bottom: 0; }
  .notices { top: var(--nav-height); }
}
</style>
