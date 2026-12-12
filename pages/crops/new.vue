<script setup lang="ts">
import { useCropsStore } from '~/stores/crops'
import { validateCropForm } from '~/utils/formValidation'

useHead({ title: 'Add crop' })
definePageMeta({ roles: ['farmer'] })

const crops = useCropsStore()
const { readError } = useApi()

const form = reactive({ name: '', category: '', planted_on: '', field_location: '' })
const errors = reactive<Record<string, string>>({ name: '', category: '', planted_on: '' })
const banner = reactive({ ok: '', fail: '' })
const saving = ref(false)
const categories = ['Vegetable', 'Fruit', 'Grain', 'Root crop'].map((c) => ({ value: c, label: c }))

async function submit() {
  banner.ok = ''
  banner.fail = ''
  if (!validateCropForm(form, errors)) return
  saving.value = true
  try {
    const crop = await crops.add({ ...form, name: form.name.trim(), field_location: form.field_location.trim() })
    banner.ok = `"${crop.name}" was added.`
    Object.assign(form, { name: '', category: '', planted_on: '', field_location: '' })
  } catch (e) {
    const info = readError(e)
    Object.assign(errors, info.fields)
    banner.fail = info.message
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="narrow">
    <h1>Add crop</h1>
    <form class="card" novalidate @submit.prevent="submit">
      <p v-if="banner.ok" class="alert success" role="status">{{ banner.ok }} <NuxtLink to="/crops">View crops</NuxtLink></p>
      <p v-if="banner.fail" class="alert error" role="alert">{{ banner.fail }}</p>
      <FormField id="name" v-model="form.name" label="Crop name" required :error="errors.name" />
      <SelectField id="category" v-model="form.category" label="Category" required :options="categories" placeholder="Choose a category" :error="errors.category" />
      <FormField id="planted_on" v-model="form.planted_on" label="Planted on" type="date" required :max="todayISO()" :error="errors.planted_on" />
      <FormField id="field_location" v-model="form.field_location" label="Field location" hint="For example: North plot" />
      <div class="actions">
        <button class="btn" type="submit" :disabled="saving">{{ saving ? 'Saving…' : 'Save crop' }}</button>
        <NuxtLink class="btn secondary" to="/crops">Cancel</NuxtLink>
      </div>
    </form>
  </div>
</template>
