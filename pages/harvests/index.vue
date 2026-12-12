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
  <div>
    <div class="toolbar">
      <h1>Harvests</h1>
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openHarvestCreate">Log harvest</button>
    </div>
    <div class="filter">
      <SelectField id="crop-filter" v-model="harvests.cropFilter" label="Filter by crop" :options="cropOptions" />
    </div>
    <p v-if="deleteMode && auth.isFarmer" class="alert info" role="status">
      Delete mode is on. Choose a delete icon to remove a harvest. Edit actions remain available.
    </p>
    <StatusMessage
      :loading="harvests.loading"
      :error="harvests.error"
      :empty="!harvests.filtered.length"
      empty-text="No harvests found."
      retryable
      @retry="retryHarvests"
    >
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openHarvestCreate">Log a harvest</button>
    </StatusMessage>
    <p v-if="actionOk" class="alert success" role="status">{{ actionOk }}</p>
    <p v-if="actionError" class="alert error" role="alert">{{ actionError }}</p>
    <template v-if="harvests.filtered.length">
      <p class="total" role="status">Total shown: <strong>{{ formatKg(harvests.totalKg) }}</strong></p>
      <DataTable caption="List of harvests" :columns="columns" :rows="harvests.filtered">
        <template #harvest_date="{ row }">{{ formatDate(row.harvest_date) }}</template>
        <template #quantity_kg="{ row }">{{ formatKg(row.quantity_kg) }}</template>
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