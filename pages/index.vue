
<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCropsStore } from '~/stores/crops'
import { useHarvestsStore } from '~/stores/harvests'

useHead({ title: 'Dashboard' })

const auth = useAuthStore()
const crops = useCropsStore()
const harvests = useHarvestsStore()

const { openCropCreate, openHarvestCreate } = useRecordDialogs()

const insights = reactive(useHarvestInsights())
const cropDataAvailable = ref(false)
const harvestDataAvailable = ref(false)

watch(
  () => auth.token,
  () => {
    cropDataAvailable.value = false
    harvestDataAvailable.value = false
  }
)

async function refreshDashboardData() {
  const accountToken = auth.token
  await Promise.all([crops.fetchAll(), harvests.fetchAll()])

  if (auth.token === accountToken) {
    cropDataAvailable.value = crops.items.length > 0 || (!crops.loading && !crops.error)
    harvestDataAvailable.value = harvests.items.length > 0 || (!harvests.loading && !harvests.error)
  }
}

onMounted(() => {
  refreshDashboardData()
})

const recent = computed(
  () => harvests.items.slice(0, 5)
)

const columns = computed(() => [
  { key: 'harvest_date', label: 'Date' },
  { key: 'crop_name', label: 'Crop' },
  ...(auth.isAdmin
    ? [{ key: 'owner_name', label: 'Farmer' }]
    : []),
  {
    key: 'quantity_kg',
    label: 'Quantity',
    align: 'right' as const
  }
])

function retryDashboard() {
  refreshDashboardData()
}
</script>

<template>
  <div class="dashboard-page">

    <!-- Dashboard introduction -->
    <header class="dashboard-intro">
      <h1>Dashboard</h1>

      <p>
        Your crops and harvests at a glance.
      </p>
    </header>

    <!-- Admin information -->
    <p
      v-if="auth.isAdmin"
      class="alert info"
    >
      You are viewing every farmer's records.
      Admin access is read-only.
    </p>

    <!-- Farmer quick actions -->
    <nav
      v-if="auth.isFarmer"
      class="quick-actions"
      aria-label="Quick actions"
    >
      <button
        type="button"
        class="quick-action"
        @click="openHarvestCreate"
      >
        <AppIcon name="harvests" />

        <span>Log harvest</span>
      </button>

      <button
        type="button"
        class="quick-action"
        @click="openCropCreate"
      >
        <AppIcon name="crops" />

        <span>Add crop</span>
      </button>

      <!-- Enabled Calendar link -->
      <NuxtLink
        class="quick-action"
        to="/calendar"
      >
        <AppIcon name="calendar" />

        <span>Calendar</span>
      </NuxtLink>

      <NuxtLink
        class="quick-action"
        to="/#analytics"
      >
        <AppIcon name="reports" />

        <span>Reports</span>
      </NuxtLink>
    </nav>

    <!-- Summary cards -->
    <div
      v-if="cropDataAvailable || harvestDataAvailable"
      class="kpi-strip"
      role="group"
      aria-label="Summary"
    >
      <DashboardKpiCard
        v-if="cropDataAvailable"
        label="Crops"
        icon="sprout"
        :value="crops.total"
        :hint="insights.cropsHint"
      />

      <DashboardKpiCard
        v-if="harvestDataAvailable"
        label="Harvest records"
        icon="records"
        :value="harvests.items.length"
        :hint="insights.recordsHint"
      />

      <DashboardKpiCard
        v-if="harvestDataAvailable"
        label="Total harvested"
        icon="weight"
        :value="formatKg(harvests.allTotalKg)"
        :hint="insights.totalHint"
        :trend="insights.monthTrend"
      />

      <DashboardKpiCard
        v-if="harvestDataAvailable"
        label="Latest harvest"
        icon="calendar"
        :value="formatDate(harvests.latestDate)"
        :hint="insights.latestHint"
      />
    </div>

    <!-- Analytics -->
    <div id="analytics">

      <!-- Harvest trend -->
      <section
        v-if="insights.hasHarvests"
        aria-labelledby="trend-title"
      >
        <h2 id="trend-title">
          Harvest yield over time
        </h2>

        <div class="card trend-card">
          <div class="trend-card__head">
            <div>
              <p class="trend-card__value">
                {{ formatKg(harvests.allTotalKg) }}
              </p>

              <p class="trend-card__range">
                {{ insights.trendRange }}
              </p>
            </div>

            <div
              class="seg"
              role="group"
              aria-label="Group harvests by"
            >
              <button
                type="button"
                class="seg__btn"
                :aria-pressed="insights.period === 'weekly'"
                @click="insights.period = 'weekly'"
              >
                Weekly
              </button>

              <button
                type="button"
                class="seg__btn"
                :aria-pressed="insights.period === 'monthly'"
                @click="insights.period = 'monthly'"
              >
                Monthly
              </button>
            </div>
          </div>

          <DashboardTrendChart
            v-if="insights.trend.length > 1"
            :points="insights.trend"
            :label="`Harvest yield by ${
              insights.period === 'weekly' ? 'week' : 'month'
            }`"
          />

          <p
            v-else
            class="muted trend-card__empty"
          >
            Harvests logged in two or more
            {{ insights.period === 'weekly' ? 'weeks' : 'months' }}
            will appear here as a trend.
          </p>
        </div>
      </section>

      <!-- Crop analytics -->
      <section
        v-if="insights.hasHarvests"
        aria-labelledby="mix-title"
      >
        <h2 id="mix-title">
          Where the harvest comes from
        </h2>

        <div class="insight-grid">
          <div class="card">
            <h3 class="card-title">
              Yield by crop
            </h3>

            <DashboardBarList
              :rows="insights.byCrop"
            />
          </div>

          <div class="card">
            <h3 class="card-title">
              Yield by category
            </h3>

            <DashboardDonutChart
              :slices="insights.byCategory"
              :total="harvests.allTotalKg"
            />
          </div>
        </div>
      </section>
    </div>

    <!-- Recent harvests -->
    <section aria-labelledby="recent-title">
      <h2 id="recent-title">
        Recent harvests
      </h2>
      <p v-if="harvests.stale && harvests.items.length" class="alert info" role="status">
        Showing previously loaded harvest records. The latest refresh failed.
      </p>

      <StatusMessage
        :loading="harvests.loading"
        :error="harvests.error"
        :empty="!harvests.items.length"
        empty-text="No harvests recorded yet."
        retryable
        @retry="retryDashboard"
      >
        <button
          v-if="auth.isFarmer"
          type="button"
          class="btn"
          @click="openHarvestCreate"
        >
          Log your first harvest
        </button>
      </StatusMessage>

      <DataTable
        v-if="recent.length"
        caption="Five most recent harvests"
        :columns="columns"
        :rows="recent"
      >
        <template #harvest_date="{ row }">
          {{ formatDate(row.harvest_date) }}
        </template>

        <template #quantity_kg="{ row }">
          {{ formatKg(row.quantity_kg) }}
        </template>
      </DataTable>
    </section>

    <!-- Crop status -->
    <section aria-labelledby="status-title">
      <h2 id="status-title">
        Crop status
      </h2>
      <p v-if="crops.stale && crops.items.length" class="alert info" role="status">
        Showing previously loaded crop records. The latest refresh failed.
      </p>

      <StatusMessage
        :loading="crops.loading"
        :error="crops.error"
        :empty="!crops.items.length"
        empty-text="No crops recorded yet."
        retryable
        @retry="retryDashboard"
      >
        <button
          v-if="auth.isFarmer"
          type="button"
          class="btn"
          @click="openCropCreate"
        >
          Add your first crop
        </button>
      </StatusMessage>

      <DashboardCropOverview
        v-if="crops.items.length"
        :rows="insights.cropRows"
        :show-owner="auth.isAdmin"
      />
    </section>

  </div>
</template>

<style scoped>
.kpi-strip {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 14px;
}

.dashboard-intro {
  margin-bottom: 4px;
}

.dashboard-intro h1 {
  margin-bottom: 5px;
}

.dashboard-intro p {
  margin: 0;
  color: var(--muted);
  font-size: 0.98rem;
}

.quick-actions {
  gap: 14px;
  margin: 22px 0 28px;
}

.quick-action {
  min-height: 86px;
  gap: 7px;
  border-radius: 16px;
  box-shadow: 0 2px 8px rgba(28, 54, 35, 0.045);
  font-size: 0.84rem;
  transition:
    border-color 150ms ease,
    background 150ms ease,
    box-shadow 150ms ease;
}

.quick-action:hover:not(:disabled) {
  box-shadow: 0 5px 14px rgba(28, 54, 35, 0.09);
}

.quick-action :deep(svg) {
  width: 25px;
  height: 25px;
}

.trend-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px 20px;
  margin-bottom: 14px;
}

.trend-card__value,
.trend-card__range {
  margin: 0;
}

.trend-card__value {
  color: var(--green-950);
  font-size: 1.9rem;
  font-weight: 750;
  letter-spacing: -0.045em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}

.trend-card__range {
  margin-top: 2px;
  color: #5f6d64;
  font-size: 0.86rem;
}

.trend-card__empty {
  margin: 0;
}

.trend-card {
  padding: clamp(18px, 2.8vw, 28px);
}

/* Weekly / Monthly switch */
.seg {
  display: inline-flex;
  padding: 3px;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  background: var(--sage-100);
}

.seg__btn {
  min-height: 48px;
  padding: 6px 14px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  color: #3b5141;
  font-size: 0.88rem;
  font-weight: 650;
}

.seg__btn:hover {
  background: rgba(22, 163, 74, 0.1);
  transform: none;
}

.seg__btn[aria-pressed='true'] {
  background: var(--brand-deep);
  color: #fff;
}

.insight-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 14px;
}

.insight-grid > .card {
  height: 100%;
  padding: 24px;
}

.card-title {
  margin: 0 0 18px;
  font-size: 1rem;
}

@media (max-width: 1020px) {
  .kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 860px) {
  .insight-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 520px) {
  .kpi-strip {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }

  .trend-card__value {
    font-size: 1.6rem;
  }

  .insight-grid > .card {
    padding: 20px;
  }
}

@media (max-width: 360px) {
  .quick-actions {
    gap: 6px;
  }

  .quick-action {
    padding-inline: 2px;
    font-size: 0.76rem;
  }
}
</style>
