<script setup lang="ts">
import type { CategorySlice } from '~/composables/useHarvestInsights'
import { formatKg } from '~/utils/format'

const props = defineProps<{ slices: CategorySlice[]; total: number }>()

const SIZE = 176
const RADIUS = 66
const STROKE = 26
const C = 2 * Math.PI * RADIUS

// Each slice is a dashed arc on one circle. A small gap separates neighbours.
const arcs = computed(() => {
  const gap = props.slices.length > 1 ? 2.5 : 0
  let offset = 0
  return props.slices.map((s) => {
    const len = s.share * C
    const arc = { key: s.key, color: s.color, dash: `${Math.max(0, len - gap)} ${C - Math.max(0, len - gap)}`, offset: -offset }
    offset += len
    return arc
  })
})

const share = (n: number) => `${Math.round(n * 100)}%`
</script>

<template>
  <div class="donut">
    <svg :width="SIZE" :height="SIZE" :viewBox="`0 0 ${SIZE} ${SIZE}`" class="donut__svg" aria-hidden="true">
      <g :transform="`rotate(-90 ${SIZE / 2} ${SIZE / 2})`">
        <circle :cx="SIZE / 2" :cy="SIZE / 2" :r="RADIUS" fill="none" :stroke-width="STROKE" stroke="#ecfdf5" />
        <circle
          v-for="a in arcs"
          :key="a.key"
          :cx="SIZE / 2"
          :cy="SIZE / 2"
          :r="RADIUS"
          fill="none"
          :stroke="a.color"
          :stroke-width="STROKE"
          :stroke-dasharray="a.dash"
          :stroke-dashoffset="a.offset"
        />
      </g>
      <text :x="SIZE / 2" :y="SIZE / 2 - 2" text-anchor="middle" class="donut__total">{{ formatKg(total) }}</text>
      <text :x="SIZE / 2" :y="SIZE / 2 + 16" text-anchor="middle" class="donut__caption">harvested</text>
    </svg>

    <ul class="donut__legend">
      <li v-for="s in slices" :key="s.key">
        <span class="donut__swatch" :style="{ background: s.color }" aria-hidden="true" />
        <span class="donut__name">{{ s.label }}</span>
        <span class="donut__num">
          <strong>{{ formatKg(s.kg) }}</strong>
          <span>{{ share(s.share) }}</span>
        </span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.donut {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 22px 28px;
}

.donut__svg {
  flex: 0 0 auto;
  max-width: 100%;
}

.donut__total {
  fill: var(--green-950);
  font-size: 17px;
  font-weight: 750;
  letter-spacing: -0.02em;
}

.donut__caption {
  fill: #5f6d64;
  font-size: 12px;
}

.donut__legend {
  display: grid;
  flex: 1 1 200px;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.donut__legend li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 0.92rem;
}

.donut__swatch {
  width: 12px;
  height: 12px;
  flex: 0 0 auto;
  border-radius: 4px;
}

.donut__name {
  flex: 1;
  min-width: 0;
  color: var(--ink);
  font-weight: 600;
}

.donut__num {
  display: inline-flex;
  align-items: baseline;
  gap: 8px;
  color: var(--green-950);
  font-variant-numeric: tabular-nums;
}

.donut__num span {
  min-width: 2.6em;
  color: #5f6d64;
  font-size: 0.84rem;
  text-align: right;
}
</style>
