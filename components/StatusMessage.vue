<script setup lang="ts">
// Shows the loading, error, or empty state of a list in one place.
defineProps<{
  loading: boolean
  error: string | null
  empty: boolean
  emptyText: string
  retryable?: boolean
}>()
const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <p v-if="loading" role="status" class="muted">Loading…</p>
  <div v-else-if="error">
    <p class="alert error" role="alert">{{ error }}</p>
    <button v-if="retryable" type="button" class="btn secondary" @click="emit('retry')">Try again</button>
  </div>
  <div v-else-if="empty" class="card empty" role="status">
    <p>{{ emptyText }}</p>
    <slot />
  </div>
</template>
