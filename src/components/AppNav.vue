<script setup>
defineProps({ screen: { type: String, required: true } })
</script>

<template>
  <nav aria-label="主要畫面">
    <span class="name">酸種排程</span>
    <a href="#/" :aria-current="screen === 'batch' ? 'page' : null">批次</a>
    <a href="#/recipes" :aria-current="screen === 'batch' ? null : 'page'">配方</a>
  </nav>
</template>

<style scoped>
/* 手機：固定在底部，單手按得到 */
nav {
  position: fixed;
  inset: auto 0 0;
  z-index: 1;
  display: flex;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--surface);
  border-top: 1px solid var(--line);
}
.name { display: none; }
a {
  flex: 1;
  display: grid;
  place-items: center;
  height: var(--nav-height);
  color: var(--ink-soft);
  text-decoration: none;
}
a[aria-current] {
  color: var(--accent);
  font-weight: 600;
  box-shadow: inset 0 4px 0 var(--accent);
}
a:focus-visible { outline-offset: -4px; }

/* 電腦：移到頂端 */
@media (min-width: 900px) {
  nav {
    position: sticky;
    inset: 0 0 auto;
    align-items: center;
    padding: 0 var(--space-4);
    border-top: 0;
    border-bottom: 1px solid var(--line);
  }
  .name { display: block; margin-right: auto; font-weight: 600; }
  a { flex: 0 0 112px; }
  a[aria-current] { box-shadow: inset 0 -4px 0 var(--accent); }
}
</style>
