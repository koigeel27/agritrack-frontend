<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCropsStore } from '~/stores/crops'
import { useHarvestsStore } from '~/stores/harvests'

useHead({ title: 'Harvests' })

const auth = useAuthStore()
const crops = useCropsStore()
const harvests = useHarvestsStore()
const { readError } = useApi()
const { openHarvestCreate, openHarvestEdit } = useRecordDialogs()
const deleteMode = useState('agritrack-delete-mode', () => false)
const actionError = ref('')
const actionOk = ref('')
const deletingId = ref<number | null>(null)
const harvestToDelete = ref<{ id: number; label: string } | null>(null)
const deleteError = ref('')

onMounted(() => {
  crops.fetchAll()
  harvests.fetchAll()
})

function retryHarvests() {
  crops.fetchAll()
  harvests.fetchAll()
}

const cropOptions = computed(() => [
  { value: 'all', label: 'All crops' },
  ...crops.items.map((c) => ({ value: String(c.id), label: auth.isAdmin ? `${c.name} (${c.owner_name})` : c.name }))
])
const columns = computed(() => [
  { key: 'harvest_date', label: 'Date' },
  { key: 'crop_name', label: 'Crop' },
  ...(auth.isAdmin ? [{ key: 'owner_name', label: 'Farmer' }] : []),
  { key: 'quantity_kg', label: 'Quantity', align: 'right' as const },
  { key: 'notes', label: 'Notes' },
  ...(auth.isFarmer ? [{ key: 'actions', label: 'Actions' }] : [])
])

function requestHarvestDelete(id: number, label: string) {
  actionError.value = ''
  actionOk.value = ''
  deleteError.value = ''
  harvestToDelete.value = { id, label }
}

function cancelHarvestDelete() {
  if (deletingId.value !== null) return
  harvestToDelete.value = null
  deleteError.value = ''
}

async function removeHarvest() {
  const harvest = harvestToDelete.value
  if (!harvest || deletingId.value !== null) return
  actionError.value = ''
  actionOk.value = ''
  deleteError.value = ''
  deletingId.value = harvest.id
  try {
    await harvests.remove(harvest.id)
    actionOk.value = 'Harvest was deleted.'
    harvestToDelete.value = null
  } catch (e: any) {
    const message = readError(e).message
    if ((e?.statusCode ?? e?.response?.status) === 404) {
      await harvests.fetchAll()
      harvestToDelete.value = null
      actionError.value = message
    } else {
      deleteError.value = message
    }
  } finally {
    deletingId.value = null
  }
}
</script>

<template>
  <div class="harvests-page">
    <header class="harvests-header">
      <div>
        <h1>Harvests</h1>
        <p>Review your harvest records and the quantities collected.</p>
      </div>
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openHarvestCreate">Log harvest</button>
    </header>
    <div class="harvest-controls">
      <SelectField id="crop-filter" v-model="harvests.cropFilter" label="Filter by crop" :options="cropOptions" />
    </div>
    <p v-if="deleteMode && auth.isFarmer" class="alert info" role="status">
      Delete mode is on. Choose a delete icon to remove a harvest. Edit actions remain available.
    </p>
    <StatusMessage
      class="harvest-status"
      :loading="harvests.loading"
      :error="harvests.error"
      :empty="!harvests.items.length"
      empty-text="No harvests recorded yet."
      retryable
      @retry="retryHarvests"
    >
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openHarvestCreate">Log a harvest</button>
    </StatusMessage>
    <p v-if="actionOk" class="alert success" role="status">{{ actionOk }}</p>
    <p v-if="actionError" class="alert error" role="alert">{{ actionError }}</p>
    <div
      v-if="!harvests.loading && !harvests.error && harvests.items.length && !harvests.filtered.length"
      class="card harvest-filter-empty"
      role="status"
    >
      <h2>No harvests for this crop</h2>
      <p>Choose another crop or view all harvest records.</p>
      <button type="button" class="btn secondary" @click="harvests.cropFilter = 'all'">Show all harvests</button>
    </div>
    <template v-if="harvests.filtered.length">
      <div class="harvest-summary" role="status">
        <span>Total shown</span>
        <strong>{{ formatKg(harvests.totalKg) }}</strong>
      </div>
      <DataTable class="harvest-table" caption="List of harvests" :columns="columns" :rows="harvests.filtered">
        <template #harvest_date="{ row }">{{ formatDate(row.harvest_date) }}</template>
        <template #crop_name="{ row }"><strong class="harvest-crop-name">{{ row.crop_name }}</strong></template>
        <template #quantity_kg="{ row }"><span class="harvest-quantity">{{ formatKg(row.quantity_kg) }}</span></template>
        <template #notes="{ row }">{{ row.notes || '—' }}</template>
        <template #actions="{ row }">
          <div class="row-actions">
            <button
              type="button"
              class="btn secondary icon-action"
              :aria-label="`Edit ${row.crop_name} harvest of ${formatDate(row.harvest_date)}`"
              :title="`Edit ${row.crop_name} harvest`"
              @click="openHarvestEdit(row.id)"
            ><AppIcon name="edit" /></button>
            <button
              type="button"
              class="btn danger icon-action"
              :class="{ 'delete-action--highlighted': deleteMode }"
              :disabled="deletingId !== null"
              :aria-label="`Delete ${row.crop_name} harvest of ${formatDate(row.harvest_date)}`"
              :title="`Delete ${row.crop_name} harvest`"
              @click="requestHarvestDelete(row.id, `${row.crop_name}, ${formatDate(row.harvest_date)}`)"
            >
              <span v-if="deletingId === row.id" class="sr-only">Deleting…</span>
              <AppIcon v-else name="delete" />
            </button>
          </div>
        </template>
      </DataTable>
      <ul class="harvest-cards" aria-label="Harvest records">
        <li v-for="harvest in harvests.filtered" :key="harvest.id" class="harvest-card">
          <div class="harvest-card__header">
            <div class="harvest-card__identity">
              <p class="harvest-card__date">{{ formatDate(harvest.harvest_date) }}</p>
              <h2>{{ harvest.crop_name }}</h2>
            </div>
            <span class="harvest-quantity">{{ formatKg(harvest.quantity_kg) }}</span>
          </div>
          <dl class="harvest-card__details">
            <div v-if="auth.isAdmin">
              <dt>Farmer</dt>
              <dd>{{ harvest.owner_name || '—' }}</dd>
            </div>
            <div class="harvest-card__notes">
              <dt>Notes</dt>
              <dd>{{ harvest.notes || '—' }}</dd>
            </div>
          </dl>
          <div v-if="auth.isFarmer" class="row-actions harvest-card__actions">
            <button
              type="button"
              class="btn secondary icon-action"
              :aria-label="`Edit ${harvest.crop_name} harvest of ${formatDate(harvest.harvest_date)}`"
              :title="`Edit ${harvest.crop_name} harvest`"
              @click="openHarvestEdit(harvest.id)"
            ><AppIcon name="edit" /></button>
            <button
              type="button"
              class="btn danger icon-action"
              :class="{ 'delete-action--highlighted': deleteMode }"
              :disabled="deletingId !== null"
              :aria-label="`Delete ${harvest.crop_name} harvest of ${formatDate(harvest.harvest_date)}`"
              :title="`Delete ${harvest.crop_name} harvest`"
              @click="requestHarvestDelete(harvest.id, `${harvest.crop_name}, ${formatDate(harvest.harvest_date)}`)"
            >
              <span v-if="deletingId === harvest.id" class="sr-only">Deleting…</span>
              <AppIcon v-else name="delete" />
            </button>
          </div>
        </li>
      </ul>
    </template>
    <DeleteConfirmDialog
      id="harvest-delete-confirmation"
      :open="harvestToDelete !== null"
      title="Delete this harvest?"
      :description="`Permanently delete the ${harvestToDelete?.label || 'selected'} harvest record? This action cannot be undone.`"
      :pending="deletingId !== null"
      :error="deleteError"
      @confirm="removeHarvest"
      @cancel="cancelHarvestDelete"
    />
  </div>
</template>

<style scoped>
.harvests-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
}

.harvests-header h1 {
  margin-bottom: 5px;
}

.harvests-header p {
  margin: 0;
  color: var(--muted);
  font-size: 0.98rem;
}

.harvests-header > .btn {
  flex: 0 0 auto;
  min-height: 48px;
}

.harvest-controls {
  max-width: 480px;
  margin-bottom: 16px;
  padding: 16px 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
}

.harvest-controls :deep(.field) {
  margin: 0;
}

.harvest-controls :deep(.field select) {
  min-height: 48px;
}

.harvest-status :deep(.muted[role='status']) {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 76px;
  margin: 0;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
}

.harvest-status :deep(.muted[role='status']::before) {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  border: 2px solid var(--sage-200);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: harvest-loading-spin 750ms linear infinite;
  content: '';
}

.harvest-status :deep(.card.empty) {
  border-color: var(--border);
  background: #fff;
}

.harvest-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 14px;
  padding: 16px 18px;
  border: 1px solid var(--ok-line);
  border-radius: var(--radius);
  background: var(--sage-50);
  color: var(--green-950);
}

.harvest-summary span {
  font-size: 0.9rem;
  font-weight: 650;
}

.harvest-summary strong {
  font-size: clamp(1.05rem, 2.2vw, 1.35rem);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.harvest-table :deep(table) {
  min-width: 720px;
}

.harvest-table :deep(th),
.harvest-table :deep(td) {
  padding: 14px 16px;
}

.harvest-table :deep(td:first-child) {
  white-space: nowrap;
}

.harvest-table :deep(td:nth-child(2)) {
  color: var(--green-950);
}

.harvest-crop-name {
  font-weight: 650;
}

.harvest-quantity {
  color: var(--green-950);
  font-size: 0.96rem;
  font-weight: 750;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.harvest-cards {
  display: none;
  margin: 0;
  padding: 0;
  list-style: none;
}

.harvest-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: 0 3px 12px rgba(28, 54, 35, 0.045);
}

.harvest-card + .harvest-card {
  margin-top: 12px;
}

.harvest-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.harvest-card__identity {
  min-width: 0;
}

.harvest-card__date {
  margin: 0 0 4px;
  color: var(--muted);
  font-size: 0.8rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.harvest-card__identity h2 {
  margin: 0;
  font-size: 1.08rem;
  overflow-wrap: anywhere;
}

.harvest-card__header > .harvest-quantity {
  display: inline-flex;
  min-height: 36px;
  flex: 0 0 auto;
  align-items: center;
  padding: 5px 10px;
  border: 1px solid var(--ok-line);
  border-radius: 999px;
  background: var(--sage-50);
  font-size: 0.88rem;
}

.harvest-card__details {
  display: grid;
  gap: 13px;
  margin: 16px 0 0;
  padding-top: 14px;
  border-top: 1px solid #e8ede6;
}

.harvest-card__details div {
  min-width: 0;
}

.harvest-card__details dt {
  margin-bottom: 3px;
  color: var(--muted);
  font-size: 0.76rem;
  font-weight: 600;
}

.harvest-card__details dd {
  margin: 0;
  color: var(--ink);
  font-size: 0.9rem;
  overflow-wrap: anywhere;
}

.harvest-card__actions {
  justify-content: flex-end;
  margin-top: 14px;
}

.harvest-filter-empty {
  text-align: center;
}

.harvest-filter-empty h2 {
  margin: 0 0 8px;
  font-size: 1.08rem;
}

.harvest-filter-empty p {
  margin-bottom: 16px;
  color: var(--muted);
}

.harvest-filter-empty .btn {
  min-height: 48px;
}

@keyframes harvest-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .harvest-status :deep(.muted[role='status']::before) {
    animation: none;
  }
}

@media (max-width: 640px) {
  .harvests-header {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
  }

  .harvests-header > .btn {
    width: 100%;
  }

  .harvest-controls {
    max-width: none;
    padding: 14px 15px;
  }

  .harvest-table {
    display: none;
  }

  .harvest-cards {
    display: grid;
    gap: 12px;
  }

  .harvest-card + .harvest-card {
    margin-top: 0;
  }
}

@media (max-width: 360px) {
  .harvest-card {
    padding: 15px;
  }

  .harvest-card__header {
    gap: 8px;
  }

  .harvest-card__header > .harvest-quantity {
    padding-inline: 8px;
    font-size: 0.82rem;
  }
}
</style>