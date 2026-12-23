<script setup>
// 編輯配方時的一列：左邊名稱和附註，右邊數字，不能儲存的原因接在下面。
// 名稱可以用 #label 換成輸入框，#action 放這一列的操作（例如移除）。
defineProps({
  label: { type: String, default: '' },
  labelFor: { type: String, default: null },
  note: { type: String, default: '' },
  unit: { type: String, default: '' },
  problems: { type: Array, default: () => [] }, // 不能儲存的原因
  problemsId: { type: String, default: null },
})
</script>

<template>
  <div class="row">
    <div class="name">
      <slot name="label"><label :for="labelFor">{{ label }}</label></slot>
      <span v-if="note" class="note">{{ note }}</span>
    </div>
    <div class="value"><slot /></div>
    <span class="unit figure">{{ unit }}</span>
    <div class="action"><slot name="action" /></div>
    <p v-if="problems.length" :id="problemsId" class="problem">
      <span v-for="problem in problems" :key="problem">{{ problem }}</span>
    </p>
  </div>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 1fr 6.5rem 1.25rem 2rem;
  align-items: center;
  column-gap: var(--space-2);
  min-height: calc(var(--tap) + 2 * var(--space-2));
  padding: var(--space-2) 0;
  border-top: 1px solid var(--line);
}
label { display: block; }
.note { display: block; }
.value { text-align: right; }
.unit { font-size: var(--text-note); font-weight: 500; white-space: nowrap; }
.action { margin-right: calc(-1 * var(--space-4)); } /* 欄寬加上頁面留白等於 --tap，剛好放下按鈕 */
.problem { grid-column: 1 / -1; }
.problem span { display: block; }
</style>
