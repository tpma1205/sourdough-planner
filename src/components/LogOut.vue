<script setup>
// 登出這台裝置。資料留在資料服務上，所以只需要簡單確認。
import { useConfirm } from '../composables/useConfirm.js'
import { useAccess } from '../sync/useAccess.js'

const { message, logOut } = useAccess()
const ask = useConfirm()

async function confirmLogOut() {
  const confirmed = await ask({
    title: '要登出這台裝置嗎？',
    text: '配方和批次會保留，下次使用要再輸入同步密碼。',
    cancel: '先不登出',
    action: '登出',
  })
  if (confirmed) logOut()
}
</script>

<template>
  <section>
    <button type="button" class="text-link" @click="confirmLogOut">登出這台裝置</button>
    <p v-if="message" class="problem" role="alert">{{ message }}</p>
  </section>
</template>

<style scoped>
section { margin-top: var(--space-5); }
.text-link { color: var(--ink-soft); font-weight: 400; }
.problem { margin-top: var(--space-2); }
</style>
