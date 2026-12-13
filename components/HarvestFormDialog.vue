<script setup lang="ts">
import { useCropsStore } from '~/stores/crops'
import { useHarvestsStore } from '~/stores/harvests'
import type { NewHarvest } from '~/stores/harvests'
import { validateHarvestDetails, validateNewHarvestForm } from '~/utils/formValidation'

const crops = useCropsStore()
const harvests = useHarvestsStore()
const { readError } = useApi()
const { request, close, openCropCreate } = useRecordDialogs()
const harvestRequest = computed(() => request.value?.kind === 'harvest' ? request.value : null)
const isOpen = computed(() => harvestRequest.value !== null)
const form = reactive({ crop_id: '', harvest_date: todayISO(), quantity_kg: '', notes: '' })
const errors = reactive({ crop_id: '', harvest_date: '', quantity_kg: '' })
const loading = ref(false)
const saving = ref(false)
const saved = ref(false)
const discardOpen = ref(false)
const formError = ref('')
const loadError = ref('')
const successMessage = ref('')
const refreshError = ref('')
const cropId = ref<number | null>(null)
const cropName = ref('')
let initialValues = ''

const cropOptions = computed(() => crops.items.map((crop) => ({ value: String(crop.id), label: crop.name })))

function resetForm() {
  Object.assign(form, { crop_id: '', harvest_date: todayISO(), quantity_kg: '', notes: '' })
  Object.assign(errors, { crop_id: '', harvest_date: '', quantity_kg: '' })
  cropId.value = null
  cropName.value = ''
  loading.value = false
  saving.value = false
  saved.value = false
  discardOpen.value = false
  formError.value = ''
  loadError.value = ''
  successMessage.value = ''
  refreshError.value = ''
}

function waitForCropLoad(): Promise<void> {
  if (!crops.loading) return Promise.resolve()
  return new Promise((resolve) => {
    const stop = watch(() => crops.loading, (loadingCrops) => {
      if (!loadingCrops) {
        stop()
        resolve()
      }
    })
  })
}

async function ensureCrops() {
  await waitForCropLoad()
  if (!crops.items.length || crops.error) await crops.fetchAll()
  return crops.error
}

watch(
  () => harvestRequest.value?.requestId,
  async (requestId) => {
    if (requestId === undefined) return
    resetForm()
    const currentRequest = harvestRequest.value
    if (!currentRequest) return
    if (currentRequest.mode === 'create') {
      initialValues = JSON.stringify(form)
      loading.value = true
      loadError.value = (await ensureCrops()) || ''
      if (harvestRequest.value?.requestId === requestId) loading.value = false
      return
    }

    await loadHarvest(currentRequest.recordId, requestId)
  },
  { immediate: true }
)

async function loadHarvest(recordId: number, requestId: number) {
  loading.value = true
  loadError.value = ''
  try {
    const cropError = await ensureCrops()
    if (harvestRequest.value?.requestId !== requestId) return
    if (cropError) {
      loadError.value = cropError
      return
    }
    const cachedHarvest = harvests.items.find((item) => item.id === recordId)
    const harvest = cachedHarvest ?? await harvests.getOne(recordId)
    if (harvestRequest.value?.requestId !== requestId) return
    cropId.value = harvest.crop_id
    cropName.value = harvest.crop_name
    Object.assign(form, {
      crop_id: String(harvest.crop_id),
      harvest_date: (harvest.harvest_date || '').slice(0, 10),
      quantity_kg: String(harvest.quantity_kg),
      notes: harvest.notes || ''
    })
    initialValues = JSON.stringify(form)
  } catch (error) {
    if (harvestRequest.value?.requestId === requestId) loadError.value = readError(error).message
  } finally {
    if (harvestRequest.value?.requestId === requestId) loading.value = false
  }
}

const isDirty = computed(() => initialValues !== '' && JSON.stringify(form) !== initialValues)

async function focusFirstInvalidField() {
  await nextTick()
  document.querySelector<HTMLElement>('.form-dialog[open] [aria-invalid="true"]')?.focus()
}

function requestClose() {
  if (saving.value) return
  if (isDirty.value && !saved.value) {
    discardOpen.value = true
    return
  }
  close()
}

function confirmDiscard() {
  discardOpen.value = false
  close()
}

async function saveHarvest() {
  const currentRequest = harvestRequest.value
  if (!currentRequest || saving.value || loading.value || saved.value) return
  formError.value = ''
  const valid = currentRequest.mode === 'create'
    ? validateNewHarvestForm(form, errors, crops.items)
    : validateHarvestDetails(form, errors, crops.items.find((crop) => crop.id === cropId.value))
  if (!valid) {
    await focusFirstInvalidField()
    return
  }

  const payload: NewHarvest = {
    crop_id: Number(form.crop_id),
    harvest_date: form.harvest_date,
    quantity_kg: Number(form.quantity_kg),
    notes: form.notes.trim()
  }

  saving.value = true
  try {
    if (currentRequest.mode === 'create') {
      const harvest = await harvests.add(payload)
      successMessage.value = `Logged ${formatKg(harvest.quantity_kg)} of ${harvest.crop_name}.`
    } else {
      await harvests.update(currentRequest.recordId, {
        harvest_date: payload.harvest_date,
        quantity_kg: payload.quantity_kg,
        notes: payload.notes
      })
      successMessage.value = 'Harvest updated.'
    }
    saved.value = true
  } catch (error) {
    formError.value = readError(error).message
  } finally {
    saving.value = false
  }

  if (saved.value) {
    await harvests.fetchAll()
    if (harvests.error) refreshError.value = 'The harvest was saved, but the harvest list could not be refreshed.'
  }
}

async function retryRefresh() {
  refreshError.value = ''
  await harvests.fetchAll()
  if (harvests.error) refreshError.value = 'The harvest list could not be refreshed. Try again.'
}

async function retryLoad() {
  const currentRequest = harvestRequest.value
  if (currentRequest?.mode === 'edit') await loadHarvest(currentRequest.recordId, currentRequest.requestId)
  else if (currentRequest?.mode === 'create') {
    loading.value = true
    loadError.value = (await ensureCrops()) || ''
    if (harvestRequest.value?.requestId === currentRequest.requestId) loading.value = false
  }
}
</script>

<template>
  <FormDialog :open="isOpen" labelledby="harvest-form-title" @request-close="requestClose">
    <div class="form-dialog__content">
      <h2 id="harvest-form-title">{{ harvestRequest?.mode === 'edit' ? 'Edit harvest' : 'Log harvest' }}</h2>
      <p v-if="loading" class="muted" role="status">Loading harvest details…</p>
      <div v-else-if="loadError">
        <p class="alert error" role="alert">{{ loadError }}</p>
        <button type="button" class="btn secondary" @click="retryLoad">Try again</button>
      </div>
      <div v-else-if="saved">
        <p class="alert success" role="status">{{ successMessage }}</p>
        <p v-if="refreshError" class="alert error" role="alert">{{ refreshError }}</p>
        <div class="form-dialog__actions">
          <button v-if="refreshError" type="button" class="btn secondary" @click="retryRefresh">Try again</button>
          <button type="button" class="btn" @click="close">Done</button>
        </div>
      </div>
      <div v-else-if="harvestRequest?.mode === 'create' && !crops.items.length" class="alert info">
        <p>You need a crop first.</p>
        <button type="button" class="btn secondary" @click="openCropCreate">Add crop</button>
      </div>
      <form v-else novalidate :aria-busy="saving" @submit.prevent="saveHarvest">
        <p v-if="formError" class="alert error" role="alert">{{ formError }}</p>
        <SelectField
          v-if="harvestRequest?.mode === 'create'"
          id="dialog-harvest-crop"
          v-model="form.crop_id"
          label="Crop"
          required
          :options="cropOptions"
          placeholder="Choose a crop"
          :error="errors.crop_id"
        />
        <p v-else class="muted">Crop: <strong>{{ cropName }}</strong></p>
        <FormField
          id="dialog-harvest-date"
          v-model="form.harvest_date"
          label="Harvest date"
          type="date"
          required
          :max="todayISO()"
          :error="errors.harvest_date"
        />
        <FormField
          id="dialog-harvest-quantity"
          v-model="form.quantity_kg"
          label="Quantity (kg)"
          type="number"
          step="0.01"
          required
          :error="errors.quantity_kg"
        />
        <FormField
          id="dialog-harvest-notes"
          v-model="form.notes"
          label="Notes"
          hint="For example: second picking"
        />
        <div class="form-dialog__actions">
          <button type="submit" class="btn" :disabled="saving || !crops.items.length">
            {{ saving ? 'Saving…' : (harvestRequest?.mode === 'edit' ? 'Save changes' : 'Save harvest') }}
          </button>
          <button type="button" class="btn secondary" :disabled="saving" @click="requestClose">Cancel</button>
        </div>
      </form>
    </div>
  </FormDialog>
  <DeleteConfirmDialog
    id="harvest-discard-confirmation"
    :open="discardOpen"
    title="Discard changes?"
    description="Your unsaved harvest changes will be lost."
    confirm-label="Discard changes"
    @confirm="confirmDiscard"
    @cancel="discardOpen = false"
  />
</template>
