<script setup lang="ts">
const props = defineProps<{
  id: string
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  pending?: boolean
  error?: string
}>()

const emit = defineEmits<{
  confirm: []
  cancel: []
}>()

const dialog = ref<HTMLDialogElement | null>(null)
const returnFocusTo = ref<HTMLElement | null>(null)

watch(
  () => props.open,
  async (open) => {
    await nextTick()
    const element = dialog.value
    if (!element) return

    if (open && !element.open) {
      returnFocusTo.value = document.activeElement instanceof HTMLElement ? document.activeElement : null
      element.showModal()
      element.querySelector<HTMLElement>('.confirm-dialog__actions .btn.secondary')?.focus()
    } else if (!open && element.open) {
      element.close()
      await nextTick()
      if (returnFocusTo.value?.isConnected) returnFocusTo.value.focus()
      returnFocusTo.value = null
    }
  },
  { immediate: true }
)

function handleCancel(event: Event) {
  if (props.pending) {
    event.preventDefault()
    return
  }
  emit('cancel')
}

function handleEscape(event: KeyboardEvent) {
  event.preventDefault()
  if (!props.pending) emit('cancel')
}

function handleBackdropClick(event: MouseEvent) {
  if (event.target === dialog.value) handleCancel(event)
}
</script>

<template>
  <dialog
    ref="dialog"
    class="confirm-dialog"
    :aria-labelledby="`${id}-title`"
    :aria-describedby="`${id}-description`"
    @cancel="handleCancel"
    @keydown.esc="handleEscape"
    @click="handleBackdropClick"
  >
    <div class="confirm-dialog__content">
      <span class="confirm-dialog__icon" aria-hidden="true">!</span>
      <h2 :id="`${id}-title`">{{ title }}</h2>
      <p :id="`${id}-description`">{{ description }}</p>
      <p v-if="error" class="alert error confirm-dialog__error" role="alert">{{ error }}</p>
      <div class="confirm-dialog__actions">
        <button type="button" class="btn secondary" :disabled="pending" @click="emit('cancel')">
          Cancel
        </button>
        <button type="button" class="btn danger" :disabled="pending" @click="emit('confirm')">
          {{ pending ? 'Deleting…' : (confirmLabel || 'Delete') }}
        </button>
      </div>
    </div>
  </dialog>
</template>
