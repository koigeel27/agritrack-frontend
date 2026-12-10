<script setup lang="ts">
import type { ShareRow } from '~/composables/useHarvestInsights'
import { formatKg } from '~/utils/format'

const props = defineProps<{ rows: ShareRow[] }>()

const max = computed(() => Math.max(0, ...props.rows.map((r) => r.kg)))
const pct = (kg: number) => (max.value > 0 ? Math.max(2, (kg / max.value) * 100) : 0)
const share = (n: number) => `${Math.round(n * 100)}%`
</script>

<template>
  <ul class="bars">
    <li v-for="r in rows" :key="r.key" class="bars__row">
      <div class="bars__text">
        <span class="bars__label">{{ r.label }}</span>
        <span class="bars__value">
          <strong>{{ formatKg(r.kg) }}</strong>
          <span class="bars__share">{{ share(r.share) }}</span>
        </span>
      </div>
      <div class="bars__track" aria-hidden="true">
        <div class="bars__fill" :class="{ 'bars__fill--other': r.key === 'other' }" :style="{ width: `${pct(r.kg)}%` }" />
      </div>
      <span class="sr-only">{{ r.count }} {{ r.count === 1 ? 'harvest' : 'harvests' }}</span>
    </li>
  </ul>
</template>

<style scoped>
.bars {
  display: grid;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bars__text {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 6px;
  font-size: 0.92rem;
}

.bars__label {
  min-width: 0;
  color: var(--ink);
  font-weight: 600;
  overflow-wrap: anywhere;
}

.bars__value {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  flex: 0 0 auto;
  color: var(--green-950);
  font-variant-numeric: tabular-nums;
}

.bars__share {
  min-width: 2.6em;
  color: #5f6d64;
  font-size: 0.84rem;
  text-align: right;
}

.bars__track {
  height: 10px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--sage-100);
}

.bars__fill {
  height: 100%;
  border-radius: 999px;
  background: var(--brand);
}

.bars__fill--other {
  background: #94a3a0;
}
</style>
