<script setup>
// primary：畫面上最主要的一個動作，實心；quiet：次要，只有外框；danger：會清掉資料。
// 有 href 時是連結，樣子一樣。arrow 在後面加上箭頭，表示會往下一步或別的畫面。
defineProps({
  variant: { type: String, default: 'primary' },
  href: { type: String, default: null },
  arrow: { type: Boolean, default: false },
})
</script>

<template>
  <component :is="href ? 'a' : 'button'" class="button" :class="variant" :href="href" :type="href ? null : 'button'">
    <slot />
    <svg v-if="arrow" viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6h22M17 1l5 5-5 5" /></svg>
  </component>
</template>

<style scoped>
.button {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 0.6em;
  min-height: var(--tap);
  padding: var(--space-2) var(--space-4);
  border: 1px solid transparent;
  border-radius: var(--pill);
  background: transparent;
  font-weight: 500;
  letter-spacing: 0.04em;
  text-decoration: none;
  cursor: pointer;
  touch-action: manipulation; /* 連點兩下不放大畫面 */
  transition: background-color 0.15s, opacity 0.15s;
}
svg { flex: none; width: 1.3em; fill: none; stroke: currentColor; stroke-width: 1.2; }
.primary {
  width: 100%;
  min-height: calc(var(--tap) * 1.3);
  background: var(--primary, var(--accent));
  color: var(--on-primary, var(--page));
  font: 400 var(--text-button) / 1.3 var(--font-heading);
  letter-spacing: 0.12em;
}
.quiet { border-color: var(--field-line); }
.danger { border-color: currentColor; color: var(--danger); }
@media (hover: hover) {
  .button:not(.primary, :disabled):hover { background: color-mix(in srgb, currentColor 8%, transparent); }
  .primary:not(:disabled):hover { opacity: 0.9; }
}
.button:active { opacity: 0.8; }
.button:disabled { background: transparent; border-color: var(--line); color: var(--ink-soft); cursor: default; opacity: 1; }
@media (prefers-reduced-motion: reduce) { .button { transition: none; } }
</style>
