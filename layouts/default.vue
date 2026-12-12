<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()
const online = ref(true)

function updateOnlineStatus() {
  online.value = navigator.onLine
}

onMounted(() => {
  updateOnlineStatus()
  window.addEventListener('online', updateOnlineStatus)
  window.addEventListener('offline', updateOnlineStatus)
})

onBeforeUnmount(() => {
  window.removeEventListener('online', updateOnlineStatus)
  window.removeEventListener('offline', updateOnlineStatus)
})
</script>

<template>
  <div :class="{ 'farmer-layout': auth.isFarmer }">
    <a class="skip-link" href="#main">Skip to main content</a>
    <AppHeader />
    <CropFormDialog v-if="auth.isFarmer" />
    <HarvestFormDialog v-if="auth.isFarmer" />
    <main id="main" class="container" tabindex="-1">
      <p v-if="!online" class="alert info offline-banner" role="status">
        You are offline. Check your connection before trying again.
      </p>
      <slot />
    </main>
    <footer class="container project-footer">
      <small>AgriTrack <span aria-hidden="true">·</span> ITE 18 Midterm Project</small>
    </footer>
  </div>
</template>
