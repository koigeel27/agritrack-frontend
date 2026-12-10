import { useAuthStore } from '~/stores/auth'
import { useCropsStore } from '~/stores/crops'
import { useHarvestsStore } from '~/stores/harvests'
import { formatDate, formatKg } from '~/utils/format'

// Read-only aggregation over the existing crops and harvests stores.
// Nothing here writes to a store or calls the API: every value is derived
// from data the stores already hold, so the dashboard can never disagree
// with the Crops and Harvests pages.

export type TrendPeriod = 'weekly' | 'monthly'
export type PillTone = 'success' | 'warning' | 'danger' | 'neutral'

export interface TrendPoint {
  key: string
  /** Short label for the x axis. */
  label: string
  /** Full label for tooltips and screen readers. */
  title: string
  kg: number
  count: number
}

export interface ShareRow {
  key: string
  label: string
  kg: number
  count: number
  /** 0 to 1 */
  share: number
}

export interface CategorySlice extends ShareRow {
  color: string
}

export interface CropRow {
  id: number
  name: string
  category: string
  planted_on: string
  owner_name?: string
  harvest_count: number
  total_kg: number
  last_harvest: string | null
  status: 'harvested' | 'awaiting'
}

export interface Trend {
  text: string
  tone: PillTone
  title: string
}

// Category colors stay in the green family, with the existing soil brown
// for root crops. The donut legend always prints values, so color is never
// the only way to read a slice.
const CATEGORY_ORDER = ['Grain', 'Vegetable', 'Fruit', 'Root crop'] as const
const CATEGORY_COLORS: Record<string, string> = {
  Grain: '#065f46',
  Vegetable: '#16a34a',
  Fruit: '#65a30d',
  'Root crop': '#8b5e3c'
}
const FALLBACK_COLOR = '#94a3a0'
const TOP_CROPS = 6

/** Parses 'YYYY-MM-DD' as a local date (same approach as formatDate). */
function parseISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

function toISO(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mm}-${dd}`
}

/** Monday of the week that contains the given date. */
function weekStart(date: Date): Date {
  const offset = (date.getDay() + 6) % 7
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() - offset)
}

function monthKey(iso: string): string {
  return iso.slice(0, 7)
}

function monthLabel(key: string, withYear = false): string {
  const [y, m] = key.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', withYear ? { month: 'short', year: 'numeric' } : { month: 'short' })
}

function previousMonthKey(key: string): string {
  const [y, m] = key.split('-').map(Number)
  const d = new Date(y, m - 2, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

function plural(n: number, one: string, many = `${one}s`): string {
  return `${n.toLocaleString('en-PH')} ${n === 1 ? one : many}`
}

export function useHarvestInsights() {
  const auth = useAuthStore()
  const crops = useCropsStore()
  const harvests = useHarvestsStore()

  const hasHarvests = computed(() => harvests.items.length > 0)

  const totalKg = computed(() => harvests.allTotalKg)

  const cropById = computed(() => new Map(crops.items.map((c) => [c.id, c])))

  // Newest record, using the same date-then-id order the store sorts by.
  const latestHarvest = computed(() => {
    let best: (typeof harvests.items)[number] | null = null
    for (const h of harvests.items) {
      if (!best || h.harvest_date > best.harvest_date || (h.harvest_date === best.harvest_date && h.id > best.id)) best = h
    }
    return best
  })

  // ---- KPI hints --------------------------------------------------------

  const cropsHint = computed(() => {
    const categories = new Set(crops.items.map((c) => c.category))
    return categories.size ? plural(categories.size, 'category', 'categories') : null
  })

  const recordsHint = computed(() => {
    const harvested = new Set(harvests.items.map((h) => h.crop_id))
    return harvested.size ? `from ${plural(harvested.size, 'crop')}` : null
  })

  const totalHint = computed(() => {
    const n = harvests.items.length
    return n ? `Avg. ${formatKg(totalKg.value / n)} per harvest` : null
  })

  const latestHint = computed(() => {
    const h = latestHarvest.value
    return h ? `${h.crop_name}, ${formatKg(h.quantity_kg)}` : null
  })

  // Latest month of data compared with the calendar month before it.
  // Anchored to the data, not to today's date, so it stays meaningful
  // when the newest harvest is a few weeks old.
  const monthTrend = computed<Trend | null>(() => {
    const latest = latestHarvest.value
    if (!latest) return null
    const byMonth = new Map<string, number>()
    for (const h of harvests.items) byMonth.set(monthKey(h.harvest_date), (byMonth.get(monthKey(h.harvest_date)) ?? 0) + h.quantity_kg)
    const currentKey = monthKey(latest.harvest_date)
    const previousKey = previousMonthKey(currentKey)
    const previous = byMonth.get(previousKey) ?? 0
    if (previous <= 0) return null
    const current = byMonth.get(currentKey) ?? 0
    const pct = Math.round(((current - previous) / previous) * 100)
    return {
      text: `${pct > 0 ? '+' : ''}${pct}% vs ${monthLabel(previousKey)}`,
      tone: pct > 0 ? 'success' : pct < 0 ? 'warning' : 'neutral',
      title: `Harvested in ${monthLabel(currentKey, true)} compared with ${monthLabel(previousKey, true)}`
    }
  })

  // ---- Yield over time --------------------------------------------------

  const periodChoice = ref<TrendPeriod | null>(null)

  const spanDays = computed(() => {
    if (!harvests.items.length) return 0
    const dates = harvests.items.map((h) => h.harvest_date).sort()
    return Math.round((parseISO(dates[dates.length - 1]).getTime() - parseISO(dates[0]).getTime()) / 86_400_000)
  })

  // Until the person chooses, short histories read better by week
  // and long ones by month.
  const period = computed<TrendPeriod>({
    get: () => periodChoice.value ?? (spanDays.value > 112 ? 'monthly' : 'weekly'),
    set: (value) => { periodChoice.value = value }
  })

  const trend = computed<TrendPoint[]>(() => {
    if (!harvests.items.length) return []
    const sums = new Map<string, { kg: number; count: number }>()
    const sorted = [...harvests.items].map((h) => h.harvest_date).sort()
    const first = parseISO(sorted[0])
    const last = parseISO(sorted[sorted.length - 1])

    if (period.value === 'weekly') {
      for (const h of harvests.items) {
        const key = toISO(weekStart(parseISO(h.harvest_date)))
        const cur = sums.get(key) ?? { kg: 0, count: 0 }
        sums.set(key, { kg: cur.kg + h.quantity_kg, count: cur.count + 1 })
      }
      const points: TrendPoint[] = []
      const end = weekStart(last)
      for (let d = weekStart(first); d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7)) {
        const key = toISO(d)
        const cur = sums.get(key) ?? { kg: 0, count: 0 }
        points.push({
          key,
          label: d.toLocaleDateString('en-PH', { day: 'numeric', month: 'short' }),
          title: `Week of ${formatDate(key)}`,
          ...cur
        })
      }
      return points
    }

    for (const h of harvests.items) {
      const key = monthKey(h.harvest_date)
      const cur = sums.get(key) ?? { kg: 0, count: 0 }
      sums.set(key, { kg: cur.kg + h.quantity_kg, count: cur.count + 1 })
    }
    const points: TrendPoint[] = []
    const endKey = monthKey(toISO(last))
    let cursor = new Date(first.getFullYear(), first.getMonth(), 1)
    for (let i = 0; i < 600; i++) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`
      const cur = sums.get(key) ?? { kg: 0, count: 0 }
      points.push({
        key,
        label: monthLabel(key, i === 0 || cursor.getMonth() === 0),
        title: monthLabel(key, true),
        ...cur
      })
      if (key >= endKey) break
      cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)
    }
    return points
  })

  const trendRange = computed(() => {
    const dates = harvests.items.map((h) => h.harvest_date).sort()
    if (!dates.length) return ''
    const a = formatDate(dates[0])
    const b = formatDate(dates[dates.length - 1])
    return a === b ? a : `${a} to ${b}`
  })

  // ---- Yield by crop ----------------------------------------------------

  const byCrop = computed<ShareRow[]>(() => {
    const total = totalKg.value
    const groups = new Map<number, ShareRow>()
    for (const h of harvests.items) {
      const owner = auth.isAdmin && h.owner_name ? ` (${h.owner_name})` : ''
      const cur = groups.get(h.crop_id) ?? { key: String(h.crop_id), label: `${h.crop_name}${owner}`, kg: 0, count: 0, share: 0 }
      cur.kg += h.quantity_kg
      cur.count += 1
      groups.set(h.crop_id, cur)
    }
    const rows = [...groups.values()].sort((a, b) => b.kg - a.kg || a.label.localeCompare(b.label))
    const top = rows.slice(0, TOP_CROPS)
    const rest = rows.slice(TOP_CROPS)
    if (rest.length) {
      top.push({
        key: 'other',
        label: `Other (${plural(rest.length, 'crop')})`,
        kg: rest.reduce((s, r) => s + r.kg, 0),
        count: rest.reduce((s, r) => s + r.count, 0),
        share: 0
      })
    }
    return top.map((r) => ({ ...r, share: total > 0 ? r.kg / total : 0 }))
  })

  // ---- Yield by category ------------------------------------------------

  const byCategory = computed<CategorySlice[]>(() => {
    const total = totalKg.value
    const groups = new Map<string, { kg: number; count: number }>()
    for (const h of harvests.items) {
      const category = cropById.value.get(h.crop_id)?.category ?? 'Other'
      const cur = groups.get(category) ?? { kg: 0, count: 0 }
      groups.set(category, { kg: cur.kg + h.quantity_kg, count: cur.count + 1 })
    }
    const rank = (c: string) => {
      const i = (CATEGORY_ORDER as readonly string[]).indexOf(c)
      return i === -1 ? CATEGORY_ORDER.length : i
    }
    return [...groups.entries()]
      .sort(([a], [b]) => rank(a) - rank(b))
      .map(([category, v]) => ({
        key: category,
        label: category,
        kg: v.kg,
        count: v.count,
        share: total > 0 ? v.kg / total : 0,
        color: CATEGORY_COLORS[category] ?? FALLBACK_COLOR
      }))
  })

  // ---- Crop overview ----------------------------------------------------

  const cropRows = computed<CropRow[]>(() => {
    const stats = new Map<number, { count: number; kg: number; last: string | null }>()
    for (const h of harvests.items) {
      const cur = stats.get(h.crop_id) ?? { count: 0, kg: 0, last: null }
      cur.count += 1
      cur.kg += h.quantity_kg
      if (!cur.last || h.harvest_date > cur.last) cur.last = h.harvest_date
      stats.set(h.crop_id, cur)
    }
    const rows = crops.items.map<CropRow>((c) => {
      const s = stats.get(c.id)
      return {
        id: c.id,
        name: c.name,
        category: c.category,
        planted_on: c.planted_on,
        owner_name: c.owner_name,
        harvest_count: s?.count ?? 0,
        total_kg: s?.kg ?? 0,
        last_harvest: s?.last ?? null,
        status: s ? 'harvested' : 'awaiting'
      }
    })
    // Crops still waiting for a first harvest come first; the rest by most recent harvest.
    return rows.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'awaiting' ? -1 : 1
      return (b.last_harvest ?? '').localeCompare(a.last_harvest ?? '') || a.name.localeCompare(b.name)
    })
  })

  return {
    hasHarvests,
    cropsHint,
    recordsHint,
    totalHint,
    latestHint,
    monthTrend,
    period,
    trend,
    trendRange,
    byCrop,
    byCategory,
    cropRows
  }
}
