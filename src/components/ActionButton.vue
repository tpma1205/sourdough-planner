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
  border-radius: var(--radius);
  background: transparent;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation; /* 連點兩下不放大畫面 */
}
.primary {
  width: 100%;
  min-height: calc(var(--tap) + var(--space-3));
  background: var(--accent);
  color: var(--surface);
  font-size: var(--text-title);
}
.quiet { border-color: var(--field-line); }
.danger { border-color: currentColor; color: var(--danger); }
button:active { opacity: 0.8; }
button:disabled { background: var(--line); color: var(--ink-soft); cursor: default; opacity: 1; }
</style>
