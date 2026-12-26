<script setup>
defineProps({ screen: { type: String, required: true } })
</script>

<template>
  <nav class="on-dark" aria-label="主要畫面">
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
  background: var(--nav);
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
a[aria-current] { color: var(--accent); font-weight: 500; }
a span { padding: 2px 0; border-bottom: 1px solid transparent; }
a[aria-current] span { border-color: currentColor; }
a:focus-visible { outline-offset: -4px; }

/* 電腦：移到頂端，名稱在左邊 */
@media (min-width: 900px) {
  nav {
    position: sticky;
    inset: 0 0 auto;
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0 var(--space-5) 0 var(--space-6);
  }
  .name {
    display: block;
    color: var(--accent);
    font: 400 var(--text-title) / 1.3 var(--font-heading);
    letter-spacing: 0.3em;
  }
  a { flex: none; width: 88px; height: var(--nav-height); }
}
</style>
