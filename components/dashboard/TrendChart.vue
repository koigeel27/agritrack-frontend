<script setup lang="ts">
import type { TrendPoint } from '~/composables/useHarvestInsights'
import { formatKg } from '~/utils/format'

const props = defineProps<{ points: TrendPoint[]; label: string }>()

const MARGIN = { top: 14, right: 14, bottom: 30, left: 50 }
const uid = `trend-${Math.random().toString(36).slice(2, 8)}`

const wrap = ref<HTMLElement | null>(null)
const width = ref(720)
const active = ref<number | null>(null)

let observer: ResizeObserver | null = null
onMounted(() => {
  if (!wrap.value) return
  width.value = Math.max(260, Math.round(wrap.value.clientWidth))
  observer = new ResizeObserver(([entry]) => {
    width.value = Math.max(260, Math.round(entry.contentRect.width))
  })
  observer.observe(wrap.value)
})
onBeforeUnmount(() => observer?.disconnect())

const height = computed(() => (width.value < 480 ? 210 : 250))
const plotW = computed(() => width.value - MARGIN.left - MARGIN.right)
const plotH = computed(() => height.value - MARGIN.top - MARGIN.bottom)

// Round the top of the axis up to a tidy step so gridlines land on clean numbers.
const scale = computed(() => {
  const max = Math.max(0, ...props.points.map((p) => p.kg))
  if (max <= 0) return { top: 1, ticks: [0, 1] }
  const rough = max / 4
  const pow = 10 ** Math.floor(Math.log10(rough))
  const f = rough / pow
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow
  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= top + step / 1000; v += step) ticks.push(v)
  return { top, ticks }
})

const xs = computed(() =>
  props.points.map((_, i) =>
    props.points.length === 1 ? MARGIN.left + plotW.value / 2 : MARGIN.left + (i * plotW.value) / (props.points.length - 1)
  )
)
const ys = computed(() => props.points.map((p) => MARGIN.top + plotH.value - (p.kg / scale.value.top) * plotH.value))
const baseline = computed(() => MARGIN.top + plotH.value)

// Monotone cubic curve: smooth, but never dips below zero or overshoots a peak.
const linePath = computed(() => {
  const n = xs.value.length
  if (n < 2) return ''
  const x = xs.value
  const y = ys.value
  const slope: number[] = []
  for (let i = 0; i < n - 1; i++) slope.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]))
  const t: number[] = new Array(n)
  t[0] = slope[0]
  t[n - 1] = slope[n - 2]
  for (let i = 1; i < n - 1; i++) {
    if (slope[i - 1] * slope[i] <= 0) t[i] = 0
    else {
      const avg = (slope[i - 1] + slope[i]) / 2
      const limit = 3 * Math.min(Math.abs(slope[i - 1]), Math.abs(slope[i]))
      t[i] = Math.sign(avg) * Math.min(Math.abs(avg), limit)
    }
  }
  let d = `M${x[0]},${y[0]}`
  for (let i = 0; i < n - 1; i++) {
    const dx = (x[i + 1] - x[i]) / 3
    d += ` C${x[i] + dx},${y[i] + t[i] * dx} ${x[i + 1] - dx},${y[i + 1] - t[i + 1] * dx} ${x[i + 1]},${y[i + 1]}`
  }
  return d
})

const areaPath = computed(() => {
  if (!linePath.value) return ''
  const x = xs.value
  return `${linePath.value} L${x[x.length - 1]},${baseline.value} L${x[0]},${baseline.value} Z`
})

const labelStep = computed(() => {
  const fit = Math.max(1, Math.floor(plotW.value / 64))
  return Math.ceil(props.points.length / fit)
})

function anchor(i: number): 'start' | 'middle' | 'end' {
  if (props.points.length === 1) return 'middle'
  if (i === 0) return 'start'
  if (i === props.points.length - 1) return 'end'
  return 'middle'
}

function onPointer(event: PointerEvent) {
  const el = event.currentTarget as SVGElement
  const rect = el.getBoundingClientRect()
  const px = event.clientX - rect.left
  const n = props.points.length
  if (n === 1) {
    active.value = 0
    return
  }
  const i = Math.round(((px - MARGIN.left) / plotW.value) * (n - 1))
  active.value = Math.min(n - 1, Math.max(0, i))
}

const tip = computed(() => {
  const i = active.value
  if (i === null || !props.points[i]) return null
  const p = props.points[i]
  const left = Math.min(width.value - 80, Math.max(80, xs.value[i]))
  return { left, top: ys.value[i], title: p.title, value: formatKg(p.kg), count: p.count }
})

// Spoken summary for assistive tech; the hidden table below carries every value.
const ariaLabel = computed(() => {
  const peak = props.points.reduce((best, p) => (p.kg > best.kg ? p : best), props.points[0])
  return peak ? `${props.label}. Highest: ${formatKg(peak.kg)} (${peak.title}).` : props.label
})

const tickLabel = (v: number) => v.toLocaleString('en-PH', { maximumFractionDigits: 1 })
const showDots = computed(() => props.points.length <= 24)
</script>

<template>
  <div>
    <div ref="wrap" class="trend" role="img" :aria-label="ariaLabel">
      <svg
        :width="width"
        :height="height"
        :viewBox="`0 0 ${width} ${height}`"
        class="trend__svg"
        @pointermove="onPointer"
        @pointerdown="onPointer"
        @pointerleave="active = null"
      >
        <defs>
          <linearGradient :id="uid" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#16a34a" stop-opacity="0.3" />
            <stop offset="100%" stop-color="#16a34a" stop-opacity="0.02" />
          </linearGradient>
        </defs>

        <g class="trend__grid">
          <template v-for="v in scale.ticks" :key="v">
            <line :x1="MARGIN.left" :x2="width - MARGIN.right" :y1="MARGIN.top + plotH - (v / scale.top) * plotH" :y2="MARGIN.top + plotH - (v / scale.top) * plotH" />
            <text :x="MARGIN.left - 10" :y="MARGIN.top + plotH - (v / scale.top) * plotH + 4" text-anchor="end">{{ tickLabel(v) }}</text>
          </template>
        </g>

        <path v-if="areaPath" :d="areaPath" :fill="`url(#${uid})`" />
        <path v-if="linePath" :d="linePath" class="trend__line" />

        <line v-if="tip" :x1="xs[active!]" :x2="xs[active!]" :y1="MARGIN.top" :y2="baseline" class="trend__guide" />

        <g v-if="showDots">
          <circle
            v-for="(p, i) in points"
            :key="p.key"
            :cx="xs[i]"
            :cy="ys[i]"
            :r="active === i ? 5.5 : 3.5"
            :class="['trend__dot', { 'trend__dot--on': active === i }]"
          />
        </g>

        <g class="trend__x">
          <template v-for="(p, i) in points" :key="`x-${p.key}`">
            <text v-if="i % labelStep === 0" :x="xs[i]" :y="height - 8" :text-anchor="anchor(i)">{{ p.label }}</text>
          </template>
        </g>
      </svg>

      <div v-if="tip" class="trend__tip" :style="{ left: `${tip.left}px`, top: `${tip.top}px` }">
        <strong>{{ tip.value }}</strong>
        <span>{{ tip.title }}</span>
        <span>{{ tip.count }} {{ tip.count === 1 ? 'harvest' : 'harvests' }}</span>
      </div>
    </div>

    <div class="sr-only">
      <table>
        <caption>{{ ariaLabel }}</caption>
        <thead>
          <tr><th scope="col">Period</th><th scope="col">Harvested</th><th scope="col">Harvests</th></tr>
        </thead>
        <tbody>
          <tr v-for="p in points" :key="p.key">
            <th scope="row">{{ p.title }}</th>
            <td>{{ formatKg(p.kg) }}</td>
            <td>{{ p.count }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.trend {
  position: relative;
  width: 100%;
  touch-action: pan-y;
}

.trend__svg {
  display: block;
  max-width: 100%;
  overflow: visible;
}

.trend__grid line {
  stroke: #e3ebe5;
  stroke-width: 1;
}

.trend__grid text,
.trend__x text {
  fill: #5f6d64;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.trend__line {
  fill: none;
  stroke: var(--brand);
  stroke-width: 2.5;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.trend__guide {
  stroke: var(--brand-deep);
  stroke-dasharray: 3 4;
  stroke-opacity: 0.55;
}

.trend__dot {
  fill: #fff;
  stroke: var(--brand);
  stroke-width: 2;
}

.trend__dot--on {
  fill: var(--brand);
  stroke: #fff;
}

.trend__tip {
  position: absolute;
  z-index: 2;
  display: flex;
  flex-direction: column;
  gap: 1px;
  padding: 8px 12px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: #fff;
  box-shadow: 0 8px 24px rgba(23, 53, 38, 0.16);
  font-size: 0.8rem;
  line-height: 1.4;
  color: #46544b;
  white-space: nowrap;
  pointer-events: none;
  transform: translate(-50%, calc(-100% - 12px));
}

.trend__tip strong {
  color: var(--green-950);
  font-size: 0.95rem;
}
</style>
