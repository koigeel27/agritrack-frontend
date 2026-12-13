<script setup lang="ts">
const props = defineProps<{ open: boolean; labelledby: string }>()
const emit = defineEmits<{ 'request-close': [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const hasInitialFocus = ref(false)
const returnFocusTo = ref<HTMLElement | null>(null)

function focusFirstAvailable() {
  const element = dialog.value
  if (!props.open || !element?.open) return
  if (hasInitialFocus.value && document.activeElement !== element && document.activeElement !== document.body) return

  const target = element.querySelector<HTMLElement>(
    'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])'
  )
  if (!target) return
  target.focus()
  hasInitialFocus.value = true
}

watch(
  () => props.open,
  async (open) => {
    await nextTick()
    const element = dialog.value
    if (!element) return

    if (open && !element.open) {
      returnFocusTo.value = document.activeElement instanceof HTMLElement ? document.activeElement : null
      hasInitialFocus.value = false
      element.showModal()
      focusFirstAvailable()
    } else if (!open && element.open) {
      element.close()
      hasInitialFocus.value = false
      await nextTick()
      if (returnFocusTo.value?.isConnected) returnFocusTo.value.focus()
      returnFocusTo.value = null
    }
  },
  { immediate: true }
)

onUpdated(focusFirstAvailable)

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
