<script setup>
// 時間表：預估出爐時間，和每個階段的動作在幾點做完，依日期分段。slot 放在標題旁邊
import { computed } from 'vue'
import { estimateBatch, formatClock, formatDay, formatMoment } from '../domain/index.js'

const props = defineProps({
  batch: { type: Object, required: true },
  now: { type: Number, required: true },
})

const STATUS_LABELS = { done: '已完成', current: '目前階段' }

const estimate = computed(() => estimateBatch(props.batch, props.now))

const momentOf = (at) => formatMoment(at, props.now)

// 預估和目標只差幾秒時，畫面上看不出不同，就不列出原訂
const bakedTimes = computed(() => {
  const { bakedAt, isBaked, targetAt } = estimate.value
  const row = (label, at) => ({ label, day: formatDay(at, props.now), clock: formatClock(at) })
  const rows = [row(isBaked ? '實際出爐時間' : '預估出爐時間', bakedAt)]
  if (momentOf(bakedAt) !== momentOf(targetAt)) rows.push(row('原訂', targetAt))
  return rows
})

const days = computed(() => {
  const groups = []
  for (const stage of estimate.value.stages) {
    const day = formatDay(stage.at, props.now)
    if (groups.at(-1)?.day !== day) groups.push({ day, rows: [] })
    groups.at(-1).rows.push({
      action: stage.action,
      status: stage.status,
      clock: formatClock(stage.at),
      range: rangeOf(stage, day),
    })
  }
  return groups
})

// 已完成的不再需要時間範圍；有一端和這一列不同天時，兩端都標示哪一天
function rangeOf({ status, hasRange, minAt, maxAt }, day) {
  if (status === 'done' || !hasRange) return null
  const sameDay = [minAt, maxAt].every((at) => formatDay(at, props.now) === day)
  return [minAt, maxAt].map(sameDay ? formatClock : momentOf).join('–')
}
</script>

<template>
  <section>
    <header>
      <h2>時間表</h2>
      <slot />
    </header>
    <dl>
      <div v-for="{ label, day, clock } in bakedTimes" :key="label">
        <dt>{{ label }}</dt>
        <dd>{{ day }} <span class="figure">{{ clock }}</span></dd>
      </div>
    </dl>

    <template v-for="{ day, rows } in days" :key="day">
      <h3>{{ day }}</h3>
      <ol>
        <li v-for="(row, index) in rows" :key="index" :class="row.status" :aria-current="row.status === 'current' ? 'step' : null">
          <span class="figure">{{ row.clock }}</span>
          <span>{{ row.action }}<span v-if="row.range" class="note range">時間範圍 {{ row.range }}</span></span>
          <span v-if="STATUS_LABELS[row.status]" class="note status">{{ STATUS_LABELS[row.status] }}</span>
        </li>
      </ol>
    </template>
  </section>
</template>

<style scoped>
header { display: flex; justify-content: space-between; align-items: center; gap: var(--space-3); min-height: var(--tap); }

dl div {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: var(--space-3);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
dl div + div, dl div + div .figure { color: var(--warn); }

h3 {
  margin: 0;
  padding: var(--space-3) 0 var(--space-2);
  border-top: 1px solid var(--line);
  font-size: var(--text-note);
  font-weight: 600;
}
ol { margin: 0; padding: 0; list-style: none; }
li {
  display: grid;
  grid-template-columns: 4rem 1fr auto;
  align-items: baseline;
  gap: var(--space-2);
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
.range { display: block; font-weight: 400; }
.done, .done .figure { color: var(--ink-soft); }
/* 目前階段墊一條底色，左右各多出一點，字仍對齊 */
.current { margin: 0 -12px; padding-inline: 12px; border-color: transparent; border-radius: var(--radius); background: var(--wash); font-weight: 600; }
.current + li { border-color: transparent; }
.current .status { color: var(--accent); }
</style>
