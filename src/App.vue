<script setup>
import { computed, ref, watch, watchEffect } from 'vue'
import { useAccess } from './sync/useAccess.js'
import { useDocument } from './sync/useDocument.js'
import { useRoute } from './composables/useRoute.js'
import AppNav from './components/AppNav.vue'
import ConfirmDialog from './components/ConfirmDialog.vue'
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

// 頂端的說明有多高，會隨內容和畫面寬度改變。釘住的主面板從它的下緣開始，才不會被蓋住
const notices = ref(null)
const noticeHeight = ref(0)
const observer = new ResizeObserver(([entry]) => { noticeHeight.value = entry.borderBoxSize[0].blockSize })
watchEffect((onCleanup) => {
  const element = notices.value
  if (!element) return
  observer.observe(element)
  onCleanup(() => observer.unobserve(element))
})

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
    <main :class="{ noticed: showsOffline || error }" :style="{ '--notice-height': `${noticeHeight}px` }">
      <div ref="notices" class="notices">
        <OfflineNotice v-if="showsOffline" :read-at="readAt" />
        <p v-if="error" class="error" role="alert">{{ error }}</p>
      </div>
      <component :is="screen" v-if="doc" :recipe-id="route.recipeId" />
    </main>
  </template>
  <ConfirmDialog />
</template>

<style scoped>
main {
  padding-bottom: calc(var(--nav-height) + env(safe-area-inset-bottom));
  overflow-anchor: none; /* 不然標示出現時 Chrome 可能自己往下捲，蓋住第一行 */
}
.noticed > :not(.notices) { --safe-top: 0px; } /* 說明在最上面，由它避開 */
.notices {
  position: sticky; /* 捲到下面按儲存時也看得到 */
  top: 0;
  z-index: 2;
}
.notices > :first-child { border-top: var(--safe-top) solid transparent; }
.error {
  padding: var(--space-2) var(--space-4);
  background: var(--danger);
  color: var(--surface);
  font-weight: 600;
}
@media (min-width: 900px) {
  main { padding-bottom: 0; }
  .notices { top: var(--nav-height); }
}
</style>
