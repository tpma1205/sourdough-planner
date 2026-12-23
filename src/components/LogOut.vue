<script setup>
// 登出這台裝置。資料留在資料服務上，所以只需要簡單確認。
import { useAccess } from '../sync/useAccess.js'
import ActionButton from './ActionButton.vue'

const { message, logOut } = useAccess()

function confirmLogOut() {
  if (confirm('要登出這台裝置嗎？配方和批次會保留，下次使用要再輸入同步密碼。')) logOut()
}
</script>

<template>
  <section>
    <ActionButton variant="quiet" @click="confirmLogOut">登出這台裝置</ActionButton>
    <p v-if="message" class="problem" role="alert">{{ message }}</p>
  </section>
</template>

<style scoped>
section { margin-top: var(--space-5); }
.problem { margin-top: var(--space-2); }
</style>
