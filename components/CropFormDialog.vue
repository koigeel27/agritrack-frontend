<script setup lang="ts">
import { useCropsStore } from '~/stores/crops'
import type { Crop, NewCrop } from '~/stores/crops'
import { validateCropForm } from '~/utils/formValidation'

const crops = useCropsStore()
const { readError } = useApi()
const { request, close } = useRecordDialogs()
const cropRequest = computed(() => request.value?.kind === 'crop' ? request.value : null)
const isOpen = computed(() => cropRequest.value !== null)
const form = reactive({ name: '', category: '', planted_on: '', field_location: '' })
const errors = reactive({ name: '', category: '', planted_on: '' })
const categories = ['Vegetable', 'Fruit', 'Grain', 'Root crop'].map((category) => ({ value: category, label: category }))
const loading = ref(false)
const saving = ref(false)
const saved = ref(false)
const discardOpen = ref(false)
const formError = ref('')
const loadError = ref('')
const successMessage = ref('')
const refreshError = ref('')
let initialValues = ''

function resetForm() {
  Object.assign(form, { name: '', category: '', planted_on: '', field_location: '' })
  Object.assign(errors, { name: '', category: '', planted_on: '' })
  loading.value = false
  saving.value = false
  saved.value = false
  discardOpen.value = false
  formError.value = ''
  loadError.value = ''
  successMessage.value = ''
  refreshError.value = ''
}

watch(
  () => cropRequest.value?.requestId,
  async (requestId) => {
    if (requestId === undefined) return
    resetForm()
    const currentRequest = cropRequest.value
    if (!currentRequest || currentRequest.mode === 'create') {
      initialValues = JSON.stringify(form)
      return
    }

    await loadCrop(currentRequest.recordId, requestId)
  },
  { immediate: true }
)

async function loadCrop(recordId: number, requestId: number) {
  loading.value = true
  loadError.value = ''
  try {
    const cachedCrop = crops.items.find((item) => item.id === recordId)
    const crop = cachedCrop ?? await crops.getOne(recordId)
    if (cropRequest.value?.requestId !== requestId) return
    Object.assign(form, {
      name: crop.name,
      category: crop.category,
      planted_on: (crop.planted_on || '').slice(0, 10),
      field_location: crop.field_location || ''
    })
    initialValues = JSON.stringify(form)
  } catch (error) {
    if (cropRequest.value?.requestId === requestId) loadError.value = readError(error).message
  } finally {
    if (cropRequest.value?.requestId === requestId) loading.value = false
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

async function saveCrop() {
  const currentRequest = cropRequest.value
  if (!currentRequest || saving.value || loading.value || saved.value) return
  formError.value = ''
  if (!validateCropForm(form, errors)) {
    await focusFirstInvalidField()
    return
  }

  const payload: NewCrop = {
    name: form.name.trim(),
    category: form.category,
    planted_on: form.planted_on,
    field_location: form.field_location.trim()
  }

  saving.value = true
  try {
    if (currentRequest.mode === 'create') {
      await crops.add(payload)
      successMessage.value = 'Crop added.'
    } else {
      await crops.update(currentRequest.recordId, payload)
      successMessage.value = 'Crop updated.'
    }
    saved.value = true
  } catch (error) {
    formError.value = readError(error).message
  } finally {
    saving.value = false
  }

  if (saved.value) {
    await crops.fetchAll()
    if (crops.error) refreshError.value = 'The crop was saved, but the crops list could not be refreshed.'
  }
}

async function retryRefresh() {
  refreshError.value = ''
  await crops.fetchAll()
  if (crops.error) refreshError.value = 'The crops list could not be refreshed. Try again.'
}

async function retryLoad() {
  const currentRequest = cropRequest.value
  if (currentRequest?.mode === 'edit') await loadCrop(currentRequest.recordId, currentRequest.requestId)
}
</script>

<template>
  <FormDialog :open="isOpen" labelledby="crop-form-title" @request-close="requestClose">
    <div class="form-dialog__content">
      <h2 id="crop-form-title">{{ cropRequest?.mode === 'edit' ? 'Edit crop' : 'Add crop' }}</h2>
      <p v-if="loading" class="muted" role="status">Loading crop…</p>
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
      <form v-else novalidate :aria-busy="saving" @submit.prevent="saveCrop">
        <p v-if="formError" class="alert error" role="alert">{{ formError }}</p>
        <FormField id="dialog-crop-name" v-model="form.name" label="Crop name" required :error="errors.name" />
        <SelectField
          id="dialog-crop-category"
          v-model="form.category"
          label="Category"
          required
          :options="categories"
          placeholder="Choose a category"
          :error="errors.category"
        />
        <FormField
          id="dialog-crop-planted-on"
          v-model="form.planted_on"
          label="Planted on"
          type="date"
          required
          :max="todayISO()"
          :error="errors.planted_on"
        />
        <FormField
          id="dialog-crop-field"
          v-model="form.field_location"
          label="Field location"
          hint="For example: North plot"
        />
        <div class="form-dialog__actions">
          <button type="submit" class="btn" :disabled="saving">
            {{ saving ? 'Saving…' : (cropRequest?.mode === 'edit' ? 'Save changes' : 'Save crop') }}
          </button>
          <button type="button" class="btn secondary" :disabled="saving" @click="requestClose">Cancel</button>
        </div>
      </form>
    </div>
  </FormDialog>
  <DeleteConfirmDialog
    id="crop-discard-confirmation"
    :open="discardOpen"
    title="Discard changes?"
    description="Your unsaved crop changes will be lost."
    confirm-label="Discard changes"
    @confirm="confirmDiscard"
    @cancel="discardOpen = false"
  />
</template>
