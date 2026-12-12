import type { Crop } from '~/stores/crops'
import { todayISO } from '~/utils/format'

export interface CropFormValues {
  name: string
  category: string
  planted_on: string
  field_location: string
}

export interface CropFormErrors {
  name: string
  category: string
  planted_on: string
}

export function validateCropForm(form: CropFormValues, errors: CropFormErrors): boolean {
  errors.name = form.name.trim().length >= 2 ? '' : 'Crop name must be at least 2 characters.'
  errors.category = form.category ? '' : 'Choose a category.'
  if (!form.planted_on) errors.planted_on = 'Enter the planting date.'
  else if (form.planted_on > todayISO()) errors.planted_on = 'Planting date cannot be in the future.'
  else errors.planted_on = ''
  return !errors.name && !errors.category && !errors.planted_on
}

export interface HarvestDetailsFormValues {
  harvest_date: string
  quantity_kg: string
}

export interface HarvestDetailsFormErrors {
  harvest_date: string
  quantity_kg: string
}

export function validateHarvestDetails(
  form: HarvestDetailsFormValues,
  errors: HarvestDetailsFormErrors,
  crop?: Pick<Crop, 'planted_on'> | null
): boolean {
  if (!form.harvest_date) errors.harvest_date = 'Enter the harvest date.'
  else if (form.harvest_date > todayISO()) errors.harvest_date = 'Harvest date cannot be in the future.'
  else if (crop && form.harvest_date < crop.planted_on.slice(0, 10)) {
    errors.harvest_date = 'Harvest date cannot be before the planting date.'
  } else errors.harvest_date = ''
  errors.quantity_kg = Number(form.quantity_kg) > 0 ? '' : 'Quantity must be greater than 0 kg.'
  return !errors.harvest_date && !errors.quantity_kg
}

export interface NewHarvestFormValues extends HarvestDetailsFormValues {
  crop_id: string
}

export interface NewHarvestFormErrors extends HarvestDetailsFormErrors {
  crop_id: string
}

export function validateNewHarvestForm(
  form: NewHarvestFormValues,
  errors: NewHarvestFormErrors,
  crops: readonly Crop[]
): boolean {
  const crop = crops.find((item) => String(item.id) === form.crop_id)
  errors.crop_id = crop ? '' : 'Choose a crop.'
  const detailsValid = validateHarvestDetails(form, errors, crop)
  return !errors.crop_id && detailsValid
}
