<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'
import { useCropsStore } from '~/stores/crops'

useHead({ title: 'Crops' })

const auth = useAuthStore()
const crops = useCropsStore()
const { readError } = useApi()
const { openCropCreate, openCropEdit } = useRecordDialogs()
const deleteMode = useState('agritrack-delete-mode', () => false)
const searchQuery = ref('')
const categoryFilter = ref('all')
const actionError = ref('')
const actionOk = ref('')
const deletingId = ref<number | null>(null)
const cropToDelete = ref<{ id: number; name: string } | null>(null)
const deleteError = ref('')

onMounted(() => crops.fetchAll())

const categoryOptions = [
  { value: 'all', label: 'All categories' },
  { value: 'Vegetable', label: 'Vegetable' },
  { value: 'Fruit', label: 'Fruit' },
  { value: 'Grain', label: 'Grain' },
  { value: 'Root crop', label: 'Root crop' }
]

const visibleCrops = computed(() => {
  const query = searchQuery.value.trim().toLocaleLowerCase()
  return crops.items.filter((crop) => {
    const matchesCategory = categoryFilter.value === 'all' || crop.category === categoryFilter.value
    const searchableText = `${crop.name} ${crop.field_location}`.toLocaleLowerCase()
    return matchesCategory && (!query || searchableText.includes(query))
  })
})

const hasActiveFilters = computed(() => Boolean(searchQuery.value.trim()) || categoryFilter.value !== 'all')

function retryCrops() {
  crops.fetchAll()
}

function clearFilters() {
  searchQuery.value = ''
  categoryFilter.value = 'all'
}

const columns = computed(() => [
  { key: 'name', label: 'Crop' },
  { key: 'category', label: 'Category' },
  { key: 'planted_on', label: 'Planted on' },
  { key: 'field_location', label: 'Field' },
  ...(auth.isAdmin ? [{ key: 'owner_name', label: 'Farmer' }] : []),
  ...(auth.isFarmer ? [{ key: 'actions', label: 'Actions' }] : [])
])

function requestCropDelete(id: number, name: string) {
  actionError.value = ''
  actionOk.value = ''
  deleteError.value = ''
  cropToDelete.value = { id, name }
}

function cancelCropDelete() {
  if (deletingId.value !== null) return
  cropToDelete.value = null
  deleteError.value = ''
}

async function removeCrop() {
  const crop = cropToDelete.value
  if (!crop || deletingId.value !== null) return
  actionError.value = ''
  actionOk.value = ''
  deleteError.value = ''
  deletingId.value = crop.id
  try {
    await crops.remove(crop.id)
    actionOk.value = `"${crop.name}" was deleted.`
    cropToDelete.value = null
  } catch (e: any) {
    const message = readError(e).message
    if ((e?.statusCode ?? e?.response?.status) === 404) {
      await crops.fetchAll()
      cropToDelete.value = null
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
  <div class="crops-page">
    <header class="crops-header">
      <div>
        <h1>Crops</h1>
        <p>Keep track of what you’re growing and where it’s planted.</p>
      </div>
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openCropCreate">Add crop</button>
    </header>
    <p v-if="deleteMode && auth.isFarmer" class="alert info" role="status">
      Delete mode is on. Choose a delete icon to remove a crop. Edit actions remain available.
    </p>
    <StatusMessage
      class="crop-status"
      :loading="crops.loading"
      :error="crops.error"
      :empty="!crops.items.length"
      empty-text="No crops yet."
      retryable
      @retry="retryCrops"
    >
      <button v-if="auth.isFarmer" type="button" class="btn" @click="openCropCreate">Add your first crop</button>
    </StatusMessage>
    <p v-if="actionOk" class="alert success" role="status">{{ actionOk }}</p>
    <p v-if="actionError" class="alert error" role="alert">{{ actionError }}</p>
    <section v-if="!crops.loading && !crops.error && crops.items.length" class="crop-results" aria-label="Crop records">
      <div class="crop-controls">
        <div class="field crop-search">
          <label for="crop-search">Search crops</label>
          <input
            id="crop-search"
            v-model="searchQuery"
            type="search"
            placeholder="Name or field location"
            autocomplete="off"
          >
        </div>
        <SelectField
          id="crop-category-filter"
          v-model="categoryFilter"
          label="Category"
          :options="categoryOptions"
        />
      </div>

      <p v-if="hasActiveFilters && visibleCrops.length" class="crop-result-count" role="status">
        Showing {{ visibleCrops.length }} of {{ crops.items.length }} crops
      </p>

      <div v-if="!visibleCrops.length" class="card crop-filter-empty" role="status">
        <h2>No crops match your search</h2>
        <p>Try a different name, field location, or category.</p>
        <button type="button" class="btn secondary" @click="clearFilters">Clear filters</button>
      </div>

      <DataTable
        v-else
        class="crop-table"
        caption="List of crops"
        :columns="columns"
        :rows="visibleCrops"
      >
        <template #planted_on="{ row }">{{ formatDate(row.planted_on) }}</template>
        <template #field_location="{ row }">{{ row.field_location || '—' }}</template>
        <template #actions="{ row }">
          <div class="row-actions">
            <button
              type="button"
              class="btn secondary icon-action"
              :aria-label="`Edit ${row.name}`"
              :title="`Edit ${row.name}`"
              @click="openCropEdit(row.id)"
            ><AppIcon name="edit" /></button>
            <button
              type="button"
              class="btn danger icon-action"
              :class="{ 'delete-action--highlighted': deleteMode }"
              :disabled="deletingId !== null"
              :aria-label="`Delete ${row.name}`"
              :title="`Delete ${row.name}`"
              @click="requestCropDelete(row.id, row.name)"
            >
              <span v-if="deletingId === row.id" class="sr-only">Deleting…</span>
              <AppIcon v-else name="delete" />
            </button>
          </div>
        </template>
      </DataTable>

      <ul v-if="visibleCrops.length" class="crop-cards" aria-label="Crop list">
        <li v-for="crop in visibleCrops" :key="crop.id" class="crop-card">
          <div class="crop-card__header">
            <div class="crop-card__identity">
              <h2>{{ crop.name }}</h2>
              <span class="crop-category">{{ crop.category }}</span>
            </div>
            <div v-if="auth.isFarmer" class="row-actions">
              <button
                type="button"
                class="btn secondary icon-action"
                :aria-label="`Edit ${crop.name}`"
                :title="`Edit ${crop.name}`"
                @click="openCropEdit(crop.id)"
              ><AppIcon name="edit" /></button>
              <button
                type="button"
                class="btn danger icon-action"
                :class="{ 'delete-action--highlighted': deleteMode }"
                :disabled="deletingId !== null"
                :aria-label="`Delete ${crop.name}`"
                :title="`Delete ${crop.name}`"
                @click="requestCropDelete(crop.id, crop.name)"
              >
                <span v-if="deletingId === crop.id" class="sr-only">Deleting…</span>
                <AppIcon v-else name="delete" />
              </button>
            </div>
          </div>
          <dl class="crop-card__details">
            <div>
              <dt>Planted</dt>
              <dd>{{ formatDate(crop.planted_on) }}</dd>
            </div>
            <div>
              <dt>Field location</dt>
              <dd>{{ crop.field_location || '—' }}</dd>
            </div>
            <div v-if="auth.isAdmin">
              <dt>Farmer</dt>
              <dd>{{ crop.owner_name || '—' }}</dd>
            </div>
          </dl>
        </li>
      </ul>
    </section>

    <DeleteConfirmDialog
      id="crop-delete-confirmation"
      :open="cropToDelete !== null"
      :title="`Delete ${cropToDelete?.name || 'crop'}?`"
      description="This permanently removes the crop record. Crops with harvest records cannot be deleted."
      :pending="deletingId !== null"
      :error="deleteError"
      @confirm="removeCrop"
      @cancel="cancelCropDelete"
    />
  </div>
</template>

<style scoped>
.crops-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
  margin-bottom: 24px;
}

.crops-header h1 {
  margin-bottom: 5px;
}

.crops-header p {
  margin: 0;
  color: var(--muted);
  font-size: 0.98rem;
}

.crops-header > .btn {
  flex: 0 0 auto;
  min-height: 48px;
}

.crop-status :deep(.muted[role='status']) {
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

.crop-status :deep(.muted[role='status']::before) {
  width: 18px;
  height: 18px;
  flex: 0 0 auto;
  border: 2px solid var(--sage-200);
  border-top-color: var(--brand);
  border-radius: 50%;
  animation: crop-loading-spin 750ms linear infinite;
  content: '';
}

.crop-status :deep(.card.empty) {
  border-color: var(--border);
  background: #fff;
}

.crop-controls {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(220px, 0.42fr);
  align-items: end;
  gap: 14px;
  margin-bottom: 16px;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
}

.crop-search {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 7px;
  color: var(--ink);
  font-size: 0.91rem;
  font-weight: 650;
}

.crop-search input {
  width: 100%;
  min-height: 48px;
}

.crop-controls :deep(.field) {
  min-width: 0;
  margin: 0;
}

.crop-controls :deep(.field select) {
  min-height: 48px;
}

.crop-result-count {
  margin: 0 0 12px;
  color: var(--muted);
  font-size: 0.88rem;
}

.crop-table :deep(table) {
  min-width: 640px;
}

.crop-table :deep(th),
.crop-table :deep(td) {
  padding: 14px 16px;
}

.crop-table :deep(td:first-child) {
  color: var(--green-950);
  font-weight: 650;
}

.crop-table :deep(td:nth-child(3)),
.crop-table :deep(td:nth-child(4)) {
  white-space: nowrap;
}

.crop-table :deep(td:last-child) {
  white-space: nowrap;
}

.crop-cards {
  display: none;
  margin: 0;
  padding: 0;
  list-style: none;
}

.crop-card {
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: 0 3px 12px rgba(28, 54, 35, 0.045);
}

.crop-card + .crop-card {
  margin-top: 12px;
}

.crop-card__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.crop-card__identity {
  min-width: 0;
}

.crop-card__identity h2 {
  margin: 0 0 5px;
  font-size: 1.08rem;
  overflow-wrap: anywhere;
}

.crop-category {
  display: inline-flex;
  min-height: 28px;
  align-items: center;
  padding: 3px 10px;
  border: 1px solid var(--ok-line);
  border-radius: 999px;
  background: var(--sage-50);
  color: var(--green-950);
  font-size: 0.8rem;
  font-weight: 650;
}

.crop-card__details {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
  margin: 18px 0 0;
  padding-top: 15px;
  border-top: 1px solid #e8ede6;
}

.crop-card__details div {
  min-width: 0;
}

.crop-card__details dt {
  margin-bottom: 3px;
  color: var(--muted);
  font-size: 0.76rem;
  font-weight: 600;
}

.crop-card__details dd {
  margin: 0;
  color: var(--ink);
  font-size: 0.9rem;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.crop-filter-empty {
  text-align: center;
}

.crop-filter-empty h2 {
  margin: 0 0 8px;
  font-size: 1.08rem;
}

.crop-filter-empty p {
  margin-bottom: 16px;
  color: var(--muted);
}

.crop-filter-empty .btn {
  min-height: 48px;
}

@keyframes crop-loading-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .crop-status :deep(.muted[role='status']::before) {
    animation: none;
  }
}

@media (max-width: 640px) {
  .crops-header {
    align-items: stretch;
    flex-direction: column;
    gap: 14px;
  }

  .crops-header > .btn {
    width: 100%;
  }

  .crop-controls {
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
    padding: 15px;
  }

  .crop-table {
    display: none;
  }

  .crop-cards {
    display: grid;
    gap: 12px;
  }

  .crop-card + .crop-card {
    margin-top: 0;
  }
}

@media (max-width: 360px) {
  .crop-card {
    padding: 15px;
  }

  .crop-card__details {
    gap: 12px;
  }
}
</style>