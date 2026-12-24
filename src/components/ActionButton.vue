<script setup>
// primary：畫面上最主要的一個動作；quiet：次要；danger：會清掉資料
defineProps({ variant: { type: String, default: 'primary' } })
</script>

<template>
  <button type="button" :class="variant"><slot /></button>
</template>

<style scoped>
button {
  min-height: var(--tap);
  padding: var(--space-2) var(--space-3);
  border: 1px solid transparent;
  background: var(--surface);
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
  touch-action: manipulation; /* 連點兩下不放大畫面 */
}
.primary {
  width: 100%;
  min-height: calc(var(--tap) * 1.5);
  background: var(--primary, var(--accent));
  color: var(--on-primary, var(--page));
  font: 500 var(--text-button) / 1.3 var(--font-heading);
  letter-spacing: 0.2em;
  text-indent: 0.2em; /* 最後一個字後面也有字距，補回來才會置中 */
}
.quiet { border-color: var(--field-line); }
.danger { border-color: currentColor; color: var(--danger); }
button:active { opacity: 0.8; }
button:disabled { background: transparent; border-color: var(--line); color: var(--ink-soft); cursor: default; opacity: 1; }
</style>
