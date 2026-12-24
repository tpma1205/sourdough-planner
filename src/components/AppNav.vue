<script setup>
defineProps({ screen: { type: String, required: true } })
</script>

<template>
  <nav aria-label="主要畫面">
    <span class="name">酸種排程</span>
    <div class="links">
      <a href="#/" :aria-current="screen === 'batch' ? 'page' : null"><span>批次</span></a>
      <a href="#/recipes" :aria-current="screen === 'batch' ? null : 'page'"><span>配方</span></a>
    </div>
  </nav>
</template>

<style scoped>
/* 手機：固定在底部，單手按得到 */
nav {
  position: fixed;
  inset: auto 0 0;
  z-index: 1;
  padding-bottom: env(safe-area-inset-bottom);
  background: var(--page);
  border-top: 1px solid var(--line);
}
.name { display: none; }
.links { display: flex; }
a {
  flex: 1;
  display: grid;
  place-items: center;
  height: var(--nav-height);
  color: var(--ink-soft);
  letter-spacing: 0.1em;
  text-decoration: none;
}
a[aria-current] { color: var(--accent); font-weight: 600; }
a span { padding: 2px 0; border-bottom: 2px solid transparent; }
a[aria-current] span { border-color: currentColor; }
a:focus-visible { outline-offset: -4px; }

/* 電腦：移到頂端，名稱置中 */
@media (min-width: 900px) {
  nav {
    position: sticky;
    inset: 0 0 auto;
    display: grid;
    grid-template-columns: 1fr auto 1fr;
    align-items: center;
    padding: 0 var(--space-3);
    background: var(--surface);
    border-top: 0;
    border-bottom: 1px solid var(--line);
  }
  .name {
    display: block;
    grid-column: 2;
    margin-right: -0.42em; /* 最後一個字後面的字距不算，才會置中 */
    color: var(--accent);
    font: 500 var(--text-title) / 1.3 var(--font-heading);
    letter-spacing: 0.42em;
  }
  .links { justify-self: end; }
  a { flex: none; width: 88px; height: calc(var(--nav-height) - 1px); }
}
</style>
