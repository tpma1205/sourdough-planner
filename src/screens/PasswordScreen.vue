<script setup>
// 還沒登入時只看得到這個畫面：第一次使用時設定密碼，之後每台裝置輸入一次。
import { computed, ref } from 'vue'
import { useAccess } from '../sync/useAccess.js'
import { useUnsaved } from '../composables/useUnsaved.js'
import ActionButton from '../components/ActionButton.vue'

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
const isVisible = ref(false)
const isBusy = ref(false)
const canAddToHomeScreen = 'standalone' in navigator // 只有 iPhone 和 iPad 有這個屬性

async function submit() {
  isBusy.value = true
  await (access.value === 'setup' ? setUp : logIn)(password.value)
  isBusy.value = false
}
</script>

<template>
  <main>
    <p class="note">酸種排程</p>

    <p v-if="access === 'checking'">正在連線…</p>

    <template v-else-if="access === 'unreachable'">
      <h1>連不上資料服務</h1>
      <p>請確認網路後再試一次。</p>
      <ActionButton @click="check">再試一次</ActionButton>
    </template>

    <template v-else-if="access === 'replacing'">
      <h1>這台裝置的資料會換掉</h1>
      <p>登入後改用同步的資料。以下是這台裝置自己的內容，換掉後無法復原：</p>
      <ul>
        <li v-for="recipe in lost.recipes" :key="recipe.id">配方「{{ recipe.name }}」</li>
        <li v-if="lost.batch">目前的批次「{{ lost.batch.recipe.name }}」</li>
      </ul>
      <div class="choices">
        <ActionButton variant="quiet" @click="keepOwn">先不登入</ActionButton>
        <ActionButton variant="danger" @click="replaceOwn">換成同步的資料</ActionButton>
      </div>
    </template>

    <form v-else @submit.prevent="submit">
      <h1>{{ texts.title }}</h1>
      <p>{{ texts.explanation }}</p>
      <p v-if="canAddToHomeScreen">從主畫面開啟和從 Safari 開啟是分開記住的，兩邊都要輸入一次。</p>

      <div>
        <label for="password">同步密碼</label>
        <input
          id="password"
          v-model="password"
          class="input"
          :type="isVisible ? 'text' : 'password'"
          :autocomplete="texts.autocomplete"
          :aria-invalid="message !== ''"
          aria-describedby="password-hint password-problem"
          autocapitalize="off"
          spellcheck="false"
          required
        />
        <p v-if="texts.hint" id="password-hint" class="note">{{ texts.hint }}</p>
        <label class="visible"><input v-model="isVisible" type="checkbox" />顯示密碼</label>
      </div>

      <p v-if="message" id="password-problem" class="problem" role="alert">{{ message }}</p>
      <ActionButton type="submit" :disabled="isBusy">{{ texts.action }}</ActionButton>
    </form>
  </main>
</template>

<style scoped>
main, form { display: grid; gap: var(--space-3); }
main {
  max-width: 480px;
  margin: 0 auto;
  padding: calc(var(--space-5) + env(safe-area-inset-top)) var(--space-4) calc(var(--space-5) + env(safe-area-inset-bottom));
}
label { font-weight: 600; }
.input { width: 100%; margin: var(--space-2) 0; }
.visible { display: flex; align-items: center; gap: var(--space-2); min-height: var(--tap); font-weight: 400; }
.visible input { width: 1.5rem; height: 1.5rem; margin: 0; accent-color: var(--accent); }
li { padding: var(--space-3) 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
.choices { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-2); }
@media (min-width: 900px) {
  main { padding-top: 15vh; }
}
</style>
