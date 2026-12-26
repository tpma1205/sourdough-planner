<script setup>
// 還沒登入時只看得到這個畫面：第一次使用時設定密碼，之後每台裝置輸入一次。
import { computed, ref } from 'vue'
import { useAccess } from '../sync/useAccess.js'
import { useConfirm } from '../composables/useConfirm.js'
import { useKeptInput } from '../composables/useKeptInput.js'
import { confirmLeave } from '../composables/useRoute.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionButton from '../components/ActionButton.vue'
import PhotoLayout from '../components/PhotoLayout.vue'

const TEXTS = {
  setup: {
    title: '設定同步密碼',
    explanation: '第一次設定會上傳這台裝置的配方和批次。之後每台裝置輸入一次密碼，看到的都是同一份。',
    hint: '至少 8 個字。忘記時無法在這裡重設，請先記好。',
    autocomplete: 'new-password',
    action: '設定密碼',
  },
  login: {
    title: '輸入同步密碼',
    explanation: '這台裝置只要輸入一次。',
    hint: '',
    autocomplete: 'current-password',
    action: '登入',
  },
}

const { access, message, lost, check, setUp, logIn, replaceOwn, keepOwn } = useAccess()

const texts = computed(() => TEXTS[access.value])
const password = ref('')
useUnsaved(() => password.value !== '')

// 編輯配方途中登入失效時留下的輸入，離開前要先確認
const { hasKept, drop } = useKeptInput()
confirmLeave(() => hasKept.value, { abandon: drop })
const isVisible = ref(false)
const isBusy = ref(false)
const canAddToHomeScreen = 'standalone' in navigator // 只有 iPhone 和 iPad 有這個屬性

async function submit() {
  isBusy.value = true
  await (access.value === 'setup' ? setUp : logIn)(password.value)
  isBusy.value = false
  if (lost.value) confirmReplacing(lost.value)
}

const ask = useConfirm()
async function confirmReplacing({ recipes, batch }) {
  const confirmed = await ask({
    title: '這台裝置的資料會換掉',
    text: '登入後改用同步的資料。以下是這台裝置自己的內容，換掉後無法復原：',
    items: [...recipes.map(({ name }) => `配方「${name}」`), ...(batch ? [`目前的批次「${batch.recipe.name}」`] : [])],
    cancel: '先不登入',
    action: '換掉並登入',
  })
  if (confirmed) replaceOwn()
  else keepOwn()
}
</script>

<template>
  <PhotoLayout photo="loaf" class="screen">
    <main>
      <p class="brand">酸種排程</p>

      <p v-if="access === 'checking'">正在連線…</p>

      <template v-else-if="access === 'unreachable'">
        <h1>連不上資料服務</h1>
        <p>請確認網路後再試一次。</p>
        <ActionButton @click="check">再試一次</ActionButton>
      </template>

      <form v-else @submit.prevent="submit">
        <h1>{{ texts.title }}</h1>
        <p>{{ texts.explanation }}</p>
        <p v-if="hasKept">配方還沒儲存的變更先留著，登入後接著編輯。登入前不要關掉這個網頁。</p>
        <p v-if="canAddToHomeScreen">從主畫面開啟和從 Safari 開啟是分開記住的，兩邊都要輸入一次。</p>

        <div>
          <label class="name" for="password">同步密碼</label>
          <input
            id="password"
            v-model="password"
            class="input"
            :type="isVisible ? 'text' : 'password'"
            :autocomplete="texts.autocomplete"
            :aria-invalid="message !== ''"
            aria-describedby="password-hint password-problem"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            required
          />
          <p v-if="texts.hint" id="password-hint" class="note">{{ texts.hint }}</p>
          <label class="visible"><input v-model="isVisible" type="checkbox" />顯示密碼</label>
        </div>

        <p v-if="message" id="password-problem" class="problem" role="alert">{{ message }}</p>
        <ActionButton type="submit" arrow :disabled="isBusy">{{ texts.action }}</ActionButton>
      </form>
    </main>
  </PhotoLayout>
</template>

<style scoped>
.screen { --nav-height: 0px; } /* 還沒登入時沒有導覽列 */
main, form { display: grid; gap: var(--space-3); }
main { padding-bottom: env(safe-area-inset-bottom); }
.brand { color: var(--ink-soft); font-family: var(--font-heading); letter-spacing: 0.3em; }
h1 { font-size: var(--text-heading); letter-spacing: 0.04em; }
.input { width: 100%; margin: var(--space-2) 0; }
.visible { display: flex; align-items: center; gap: var(--space-2); min-height: var(--tap); }
.visible input { width: 1.5rem; height: 1.5rem; margin: 0; accent-color: var(--accent); }
@media (min-width: 900px) {
  main { padding-top: 12vh; }
}
</style>
