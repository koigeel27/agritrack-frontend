<script setup lang="ts">
import type { CropRow } from '~/composables/useHarvestInsights'
import { formatDate, formatKg } from '~/utils/format'

const props = withDefaults(defineProps<{ rows: CropRow[]; showOwner?: boolean; limit?: number }>(), {
  showOwner: false,
  limit: 8
})

const visible = computed(() => props.rows.slice(0, props.limit))
const hiddenCount = computed(() => Math.max(0, props.rows.length - props.limit))

const columns = computed(() => [
  { key: 'name', label: 'Crop' },
  ...(props.showOwner ? [{ key: 'owner_name', label: 'Farmer' }] : []),
  { key: 'category', label: 'Category' },
  { key: 'planted_on', label: 'Planted' },
  { key: 'total_kg', label: 'Total harvested', align: 'right' as const },
  { key: 'last_harvest', label: 'Last harvest' },
  { key: 'status', label: 'Status' }
])
</script>

<template>
  <div>
    <!-- Reuses the existing DataTable so the table keeps one look across the app. -->
    <DataTable caption="Crops and their harvest status" :columns="columns" :rows="visible">
      <template #name="{ row }"><strong class="crop-name">{{ row.name }}</strong></template>
      <template #planted_on="{ row }">{{ formatDate(row.planted_on) }}</template>
      <template #total_kg="{ row }">{{ row.harvest_count ? formatKg(row.total_kg) : '—' }}</template>
      <template #last_harvest="{ row }">{{ formatDate(row.last_harvest) }}</template>
      <template #status="{ row }">
        <DashboardStatusPill v-if="row.status === 'harvested'" tone="success">Harvested</DashboardStatusPill>
        <DashboardStatusPill v-else tone="warning">Awaiting first harvest</DashboardStatusPill>
      </template>
    </DataTable>
    <p v-if="hiddenCount" class="more">
      Showing {{ visible.length }} of {{ rows.length }} crops. <NuxtLink to="/crops">View all crops</NuxtLink>
    </p>
  </div>
</template>

<style scoped>
.crop-name {
  color: var(--green-950);
}

.more {
  margin: 12px 0 0;
  color: #fff;
  font-size: 0.9rem;
  text-shadow: 0 1px 3px rgba(10, 28, 19, 0.9), 0 2px 9px rgba(10, 28, 19, 0.55);
}

.more a {
  color: #fff;
  font-weight: 650;
}

.more a:hover {
  color: var(--sage-200);
}
</style>
