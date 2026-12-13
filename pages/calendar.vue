
<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCropsStore } from '~/stores/crops'
import { useHarvestsStore } from '~/stores/harvests'

useHead({ title: 'Calendar' })

type EventType = 'planting' | 'harvest'
type EventFilter = 'all' | EventType

interface CalendarEvent {
  id: string
  type: EventType
  date: string
  title: string
  description: string
  owner?: string
}

interface CalendarDay {
  key: string
  date: Date
  dayNumber: number
  isCurrentMonth: boolean
  isToday: boolean
  events: CalendarEvent[]
}

const auth = useAuthStore()
const crops = useCropsStore()
const harvests = useHarvestsStore()

function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// Parse date-only values as local dates to avoid timezone shifts.
function parseDateKey(value: string): Date | null {
  const parts = value.slice(0, 10).split('-').map(Number)

  if (parts.length !== 3) return null

  const [year, month, day] = parts

  if (!year || !month || !day) return null

  const date = new Date(year, month - 1, day)

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null
  }

  return date
}

const today = new Date()
const todayKey = dateKey(today)

const visibleMonth = ref(
  new Date(today.getFullYear(), today.getMonth(), 1)
)

const selectedDate = ref(todayKey)
const eventFilter = ref<EventFilter>('all')

const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const monthTitle = computed(() =>
  new Intl.DateTimeFormat('en-PH', {
    month: 'long',
    year: 'numeric'
  }).format(visibleMonth.value)
)

const allEvents = computed<CalendarEvent[]>(() => {
  const plantingEvents: CalendarEvent[] = crops.items.flatMap((crop) => {
    const date = (crop.planted_on || '').slice(0, 10)

    if (!parseDateKey(date)) return []

    return [{
      id: `crop-${crop.id}`,
      type: 'planting',
      date,
      title: `${crop.name} planted`,
      description: crop.field_location
        ? `Field: ${crop.field_location}`
        : 'Recorded crop planting date',
      owner: crop.owner_name
    }]
  })

  const harvestEvents: CalendarEvent[] = harvests.items.flatMap((harvest) => {
    const date = (harvest.harvest_date || '').slice(0, 10)

    if (!parseDateKey(date)) return []

    const quantity = Number(harvest.quantity_kg)
    const formattedQuantity = Number.isFinite(quantity)
      ? `${quantity.toLocaleString('en-PH')} kg`
      : 'Quantity unavailable'

    return [{
      id: `harvest-${harvest.id}`,
      type: 'harvest',
      date,
      title: `${harvest.crop_name} harvest`,
      description: `${formattedQuantity} harvested`,
      owner: harvest.owner_name
    }]
  })

  return [...plantingEvents, ...harvestEvents].sort((a, b) =>
    a.date.localeCompare(b.date) || a.title.localeCompare(b.title)
  )
})

const filteredEvents = computed(() => {
  if (eventFilter.value === 'all') return allEvents.value

  return allEvents.value.filter(
    (event) => event.type === eventFilter.value
  )
})

const calendarDays = computed<CalendarDay[]>(() => {
  const year = visibleMonth.value.getFullYear()
  const month = visibleMonth.value.getMonth()

  const firstDay = new Date(year, month, 1)
  const mondayOffset = (firstDay.getDay() + 6) % 7

  const gridStart = new Date(year, month, 1 - mondayOffset)

  return Array.from({ length: 42 }, (_, index) => {
    const date = new Date(gridStart)
    date.setDate(gridStart.getDate() + index)

    const key = dateKey(date)

    return {
      key,
      date,
      dayNumber: date.getDate(),
      isCurrentMonth: date.getMonth() === month,
      isToday: key === todayKey,
      events: filteredEvents.value.filter(
        (event) => event.date === key
      )
    }
  })
})

const selectedEvents = computed(() =>
  filteredEvents.value.filter(
    (event) => event.date === selectedDate.value
  )
)

const selectedDateLabel = computed(() => {
  const date = parseDateKey(selectedDate.value)

  if (!date) return selectedDate.value

  return new Intl.DateTimeFormat('en-PH', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric'
  }).format(date)
})

const plantingCount = computed(() =>
  allEvents.value.filter((event) => event.type === 'planting').length
)

const harvestCount = computed(() =>
  allEvents.value.filter((event) => event.type === 'harvest').length
)

const isLoading = computed(() => crops.loading || harvests.loading)

const loadError = computed(() => crops.error || harvests.error)

function changeMonth(amount: number) {
  visibleMonth.value = new Date(
    visibleMonth.value.getFullYear(),
    visibleMonth.value.getMonth() + amount,
    1
  )

  selectedDate.value = dateKey(visibleMonth.value)
}

function changeYear(amount: number) {
  visibleMonth.value = new Date(
    visibleMonth.value.getFullYear() + amount,
    visibleMonth.value.getMonth(),
    1
  )

  selectedDate.value = dateKey(visibleMonth.value)
}

function goToToday() {
  visibleMonth.value = new Date(
    today.getFullYear(),
    today.getMonth(),
    1
  )

  selectedDate.value = todayKey
}

function retryCalendar() {
  crops.fetchAll()
  harvests.fetchAll()
}

function formatEventType(type: EventType) {
  return type === 'planting' ? 'Planting' : 'Harvest'
}

onMounted(() => {
  crops.fetchAll()
  harvests.fetchAll()
})
</script>

<template>
  <main class="calendar-page">
    <header class="calendar-header">
      <div>
        <h1>Calendar</h1>
        <p>View your recorded crop planting and harvest dates.</p>
      </div>

      <button type="button" class="today-button" @click="goToToday">
        Today
      </button>
    </header>

    <div v-if="auth.isAdmin" class="calendar-notice">
      You are viewing every farmer's records. Admin access is read-only.
    </div>

    <section class="calendar-summary" aria-label="Calendar summary">
      <div class="summary-card">
        <span class="summary-label">Planting records</span>
        <strong>{{ plantingCount }}</strong>
      </div>

      <div class="summary-card">
        <span class="summary-label">Harvest records</span>
        <strong>{{ harvestCount }}</strong>
      </div>

      <div class="summary-card">
        <span class="summary-label">Total recorded events</span>
        <strong>{{ allEvents.length }}</strong>
      </div>
    </section>

    <section class="calendar-card" aria-label="Monthly calendar">
      <div class="calendar-toolbar">
        <div class="month-navigation">
          <button
            type="button"
            class="month-button year-button"
            aria-label="Previous year"
            @click="changeYear(-1)"
          >
            «
          </button>

          <button
            type="button"
            class="month-button"
            aria-label="Previous month"
            @click="changeMonth(-1)"
          >
            ‹
          </button>

          <h2>{{ monthTitle }}</h2>

          <button
            type="button"
            class="month-button"
            aria-label="Next month"
            @click="changeMonth(1)"
          >
            ›
          </button>

          <button
            type="button"
            class="month-button year-button"
            aria-label="Next year"
            @click="changeYear(1)"
          >
            »
          </button>
        </div>

        <div class="event-filters" aria-label="Filter calendar events">
          <button
            type="button"
            :class="{ active: eventFilter === 'all' }"
            :aria-pressed="eventFilter === 'all'"
            @click="eventFilter = 'all'"
          >
            All
          </button>

          <button
            type="button"
            :class="{ active: eventFilter === 'planting' }"
            :aria-pressed="eventFilter === 'planting'"
            @click="eventFilter = 'planting'"
          >
            Planting
          </button>

          <button
            type="button"
            :class="{ active: eventFilter === 'harvest' }"
            :aria-pressed="eventFilter === 'harvest'"
            @click="eventFilter = 'harvest'"
          >
            Harvest
          </button>
        </div>
      </div>

      <div v-if="isLoading" class="calendar-status" role="status">
        Loading calendar records...
      </div>

      <div v-if="loadError" class="calendar-error" role="alert">
        <p>{{ loadError }}</p>
        <button type="button" class="retry-button" @click="retryCalendar">
          Try again
        </button>
      </div>

      <p
        v-if="(crops.stale && crops.items.length) || (harvests.stale && harvests.items.length)"
        class="alert info"
        role="status"
      >
        Showing previously loaded calendar records. The latest refresh failed.
      </p>

      <div class="calendar-grid">
        <div
          v-for="day in weekDays"
          :key="day"
          class="weekday-heading"
        >
          {{ day }}
        </div>

        <button
          v-for="day in calendarDays"
          :key="day.key"
          type="button"
          class="calendar-day"
          :class="{
            'outside-month': !day.isCurrentMonth,
            'selected-day': selectedDate === day.key,
            'today-day': day.isToday
          }"
          :aria-label="`${day.key}, ${day.events.length} recorded events`"
          :aria-pressed="selectedDate === day.key"
          @click="selectedDate = day.key"
        >
          <span class="day-number">{{ day.dayNumber }}</span>

          <span
            v-if="day.events.length"
            class="event-dots"
            aria-hidden="true"
          >
            <span
              v-for="event in day.events.slice(0, 3)"
              :key="event.id"
              class="event-dot"
              :class="`event-dot--${event.type}`"
            />
            <span v-if="day.events.length > 3" class="more-events">
              +{{ day.events.length - 3 }}
            </span>
          </span>
        </button>
      </div>

      <div class="calendar-legend">
        <span>
          <i class="legend-dot legend-dot--planting" />
          Planting
        </span>
        <span>
          <i class="legend-dot legend-dot--harvest" />
          Harvest
        </span>
      </div>
    </section>

    <section class="selected-events" aria-live="polite">
      <div class="selected-events-heading">
        <div>
          <h2>Events</h2>
          <p>{{ selectedDateLabel }}</p>
        </div>

        <span class="event-count">
          {{ selectedEvents.length }}
          {{ selectedEvents.length === 1 ? 'event' : 'events' }}
        </span>
      </div>

      <div v-if="isLoading" class="loading-events" role="status">
        Loading events…
      </div>

      <div v-else-if="loadError" class="empty-events" role="alert">
        <h3>Events unavailable</h3>
        <p>Calendar records could not be loaded. Try refreshing the page.</p>
      </div>

      <div v-else-if="selectedEvents.length" class="event-list">
        <article
          v-for="event in selectedEvents"
          :key="event.id"
          class="event-item"
        >
          <span
            class="event-type-indicator"
            :class="`event-type-indicator--${event.type}`"
          />

          <div class="event-information">
            <span
              class="event-type-label"
              :class="`event-type-label--${event.type}`"
            >
              {{ formatEventType(event.type) }}
            </span>

            <h3>{{ event.title }}</h3>
            <p>{{ event.description }}</p>

            <small v-if="auth.isAdmin && event.owner">
              Farmer: {{ event.owner }}
            </small>
          </div>
        </article>
      </div>

      <div v-else class="empty-events">
        <h3>No recorded events</h3>
        <p>There are no planting or harvest records for this date.</p>
      </div>
    </section>

    <p class="calendar-footnote">
      This calendar displays recorded planting and harvest dates from your
      AgriTrack records. It does not generate projected harvest dates or
      automatic reminders.
    </p>
  </main>
</template>

<style scoped>
.calendar-page {
  width: 100%;
  max-width: 1100px;
  margin: 0 auto;
  padding-bottom: 30px;
}

.calendar-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
}

.calendar-header h1 {
  margin: 0 0 5px;
}

.calendar-header p {
  margin: 0;
  color: var(--muted);
}

.today-button,
.retry-button {
  min-height: 42px;
  padding: 9px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: white;
  color: var(--green-950);
  font-weight: 650;
  cursor: pointer;
}

.today-button:hover,
.retry-button:hover {
  background: var(--green-50);
}

.calendar-notice {
  margin-bottom: 18px;
  padding: 13px 16px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--green-50);
  color: var(--green-950);
}

.calendar-summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}

.summary-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: white;
}

.summary-label {
  color: var(--muted);
  font-size: 0.85rem;
}

.summary-card strong {
  color: var(--green-950);
  font-size: 1.65rem;
}

.calendar-card,
.selected-events {
  padding: 22px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: white;
  box-shadow: 0 2px 8px rgba(28, 54, 35, 0.04);
}

.calendar-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
  margin-bottom: 22px;
}

.month-navigation {
  display: flex;
  align-items: center;
  gap: 14px;
}

.month-navigation h2 {
  min-width: 155px;
  margin: 0;
  text-align: center;
  font-size: 1.2rem;
}

.month-button {
  width: 38px;
  height: 38px;
  border: 1px solid var(--border);
  border-radius: 9px;
  background: white;
  color: var(--green-950);
  font-size: 1.6rem;
  cursor: pointer;
}

.month-button:hover {
  background: var(--green-50);
}

.year-button {
  font-size: 1.15rem;
}

.event-filters {
  display: flex;
  gap: 5px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: #f7faf7;
}

.event-filters button {
  min-height: 36px;
  padding: 7px 12px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #526057;
  font-size: 0.84rem;
  font-weight: 650;
  cursor: pointer;
}

.event-filters button.active {
  background: var(--green-900);
  color: white;
}

.calendar-grid {
  display: grid;
  grid-template-columns: repeat(7, minmax(0, 1fr));
  border-top: 1px solid var(--border);
  border-left: 1px solid var(--border);
}

.weekday-heading {
  padding: 12px 4px;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: #f7faf7;
  color: var(--muted);
  font-size: 0.82rem;
  font-weight: 700;
  text-align: center;
}

.calendar-day {
  position: relative;
  display: flex;
  min-width: 0;
  min-height: 92px;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
  padding: 10px;
  border: 0;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  background: white;
  color: #26352b;
  text-align: left;
  cursor: pointer;
}

.calendar-day:hover {
  background: var(--green-50);
}

.calendar-day.outside-month {
  background: #fafbfa;
  color: #a0aaa2;
}

.calendar-day.selected-day {
  background: #ecfdf5;
  box-shadow: inset 0 0 0 2px var(--green-700);
}

.day-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 27px;
  height: 27px;
  border-radius: 50%;
  font-size: 0.9rem;
  font-weight: 600;
}

.calendar-day.today-day .day-number {
  background: var(--green-900);
  color: white;
}

.event-dots {
  display: flex;
  align-items: center;
  gap: 5px;
}

.event-dot,
.legend-dot {
  display: inline-block;
  width: 9px;
  height: 9px;
  flex: 0 0 auto;
  border-radius: 50%;
}

.event-dot--planting,
.legend-dot--planting {
  background: #16a34a;
}

.event-dot--harvest,
.legend-dot--harvest {
  background: #d97706;
}

.more-events {
  color: var(--muted);
  font-size: 0.72rem;
}

.calendar-legend {
  display: flex;
  gap: 20px;
  margin-top: 18px;
  color: var(--muted);
  font-size: 0.84rem;
}

.calendar-legend span {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.calendar-status,
.calendar-error {
  margin-bottom: 14px;
  color: var(--muted);
}

.calendar-error {
  padding: 12px;
  border: 1px solid #e7b7b7;
  border-radius: 9px;
  background: #fff7f7;
  color: #9b2929;
}

.selected-events {
  margin-top: 20px;
}

.selected-events-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
}

.selected-events-heading h2 {
  margin: 0 0 4px;
  font-size: 1.15rem;
}

.selected-events-heading p {
  margin: 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.event-count {
  padding: 6px 10px;
  border-radius: 20px;
  background: var(--green-50);
  color: var(--green-950);
  font-size: 0.8rem;
  font-weight: 650;
}

.event-list {
  display: grid;
  gap: 12px;
}

.loading-events {
  padding: 24px 12px;
  border: 1px dashed var(--border);
  border-radius: 10px;
  color: var(--muted);
  text-align: center;
}

.event-item {
  display: flex;
  gap: 13px;
  padding: 15px;
  border: 1px solid var(--border);
  border-radius: 10px;
}

.event-type-indicator {
  width: 4px;
  flex: 0 0 4px;
  border-radius: 5px;
}

.event-type-indicator--planting {
  background: #16a34a;
}

.event-type-indicator--harvest {
  background: #d97706;
}

.event-type-label {
  font-size: 0.75rem;
  font-weight: 700;
}

.event-type-label--planting {
  color: #15803d;
}

.event-type-label--harvest {
  color: #b45309;
}

.event-information h3 {
  margin: 5px 0;
  font-size: 0.98rem;
}

.event-information p {
  margin: 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.event-information small {
  display: block;
  margin-top: 7px;
  color: var(--muted);
}

.empty-events {
  padding: 24px 12px;
  border: 1px dashed var(--border);
  border-radius: 10px;
  text-align: center;
}

.empty-events h3 {
  margin: 0 0 6px;
  font-size: 0.98rem;
}

.empty-events p {
  margin: 0;
  color: var(--muted);
  font-size: 0.88rem;
}

.calendar-footnote {
  margin: 15px 2px 0;
  color: var(--muted);
  font-size: 0.82rem;
  line-height: 1.6;
}

@media (max-width: 650px) {
  .calendar-header {
    align-items: flex-start;
  }

  .calendar-summary {
    gap: 8px;
  }

  .summary-card {
    padding: 12px;
  }

  .summary-label {
    font-size: 0.75rem;
  }

  .summary-card strong {
    font-size: 1.3rem;
  }

  .calendar-card,
  .selected-events {
    padding: 12px;
  }

  .calendar-toolbar {
    align-items: flex-start;
    flex-direction: column;
  }

  .month-navigation {
    width: 100%;
    justify-content: center;
    gap: 6px;
  }

  .month-navigation h2 {
    min-width: 120px;
  }

  .month-button {
    width: 34px;
    height: 34px;
  }

  .event-filters {
    width: 100%;
  }

  .event-filters button {
    flex: 1;
    padding-inline: 5px;
  }

  .calendar-day {
    min-height: 65px;
    padding: 5px;
    gap: 7px;
  }

  .weekday-heading {
    padding: 9px 2px;
    font-size: 0.72rem;
  }

  .day-number {
    width: 24px;
    height: 24px;
    font-size: 0.8rem;
  }

  .event-dots {
    gap: 3px;
  }

  .event-dot {
    width: 6px;
    height: 6px;
  }

  .more-events {
    font-size: 0.65rem;
  }
}

@media (max-width: 360px) {
  .month-navigation h2 {
    min-width: 104px;
  }

  .calendar-day {
    min-height: 56px;
    padding: 3px;
  }

  .calendar-card {
    padding: 8px;
  }
}
</style>
