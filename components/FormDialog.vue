<script setup lang="ts">
const props = defineProps<{ open: boolean; labelledby: string }>()
const emit = defineEmits<{ 'request-close': [] }>()
const dialog = ref<HTMLDialogElement | null>(null)

watch(
  () => props.open,
  async (open) => {
    await nextTick()
    const element = dialog.value
    if (!element) return

    if (open && !element.open) {
      element.showModal()
      element.querySelector<HTMLElement>('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])')?.focus()
    } else if (!open && element.open) {
      element.close()
    }
  },
  { immediate: true }
)

function requestClose() {
  emit('request-close')
}

function handleCancel(event: Event) {
  event.preventDefault()
  requestClose()
}

function handleEscape(event: KeyboardEvent) {
  event.preventDefault()
  requestClose()
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === dialog.value) requestClose()
}
</script>

<template>
  <dialog
    ref="dialog"
    class="form-dialog"
    :aria-labelledby="labelledby"
    @cancel="handleCancel"
    @keydown.esc="handleEscape"
    @click="handleBackdropClick"
  >
    <slot />
  </dialog>
</template>
