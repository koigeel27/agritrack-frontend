
<script setup lang="ts">
import { useAuthStore } from '~/stores/auth'

const auth = useAuthStore()

const { openCropCreate, openHarvestCreate } = useRecordDialogs()

const route = useRoute()

const open = ref(false)
const actionMenuOpen = ref(false)

const actionMenuRoot = ref<HTMLElement | null>(null)
const actionButton = ref<HTMLButtonElement | null>(null)
const navToggleButton = ref<HTMLButtonElement | null>(null)
const mainNav = ref<HTMLElement | null>(null)

const deleteMode = useState(
  'agritrack-delete-mode',
  () => false
)

const signedOut = computed(() => !auth.isLoggedIn)

const firstName = computed(
  () => auth.user?.full_name.trim().split(/\s+/)[0] || 'farmer'
)

const greeting = ref('')

let greetingTimer: number | undefined

let preserveDeleteModeOnNavigation = false

// Farmer bottom navigation.
const bottomLinks = [
  { label: 'Dashboard', to: '/', icon: 'dashboard' },
  { label: 'Crops', to: '/crops', icon: 'crops' },
  { label: 'Harvests', to: '/harvests', icon: 'harvests' },
  { label: 'Calendar', to: '/calendar', icon: 'calendar' }
] as const

function getGreeting() {
  const hour = new Date().getHours()

  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'

  return 'Good evening'
}

function updateGreeting() {
  greeting.value = getGreeting()
}

function isActive(path: string) {
  return path === '/'
    ? route.path === '/'
    : route.path === path || route.path.startsWith(`${path}/`)
}

function closeActionMenu() {
  actionMenuOpen.value = false
}

async function toggleDeleteMode() {
  const nextMode = !deleteMode.value

  closeActionMenu()

  if (nextMode && route.path === '/') {
    preserveDeleteModeOnNavigation = true

    await navigateTo('/crops')
  }

  deleteMode.value = nextMode
}

function handleOutsidePointer(event: PointerEvent) {
  if (!(event.target instanceof Node)) return

  if (
    actionMenuRoot.value &&
    !actionMenuRoot.value.contains(event.target)
  ) {
    closeActionMenu()
  }

  if (
    open.value &&
    !mainNav.value?.contains(event.target) &&
    !navToggleButton.value?.contains(event.target)
  ) {
    open.value = false
  }
}

function handleEscape(event: KeyboardEvent) {
  if (event.key !== 'Escape') return

  if (actionMenuOpen.value) {
    closeActionMenu()
    actionButton.value?.focus()
  } else if (open.value) {
    open.value = false
    navToggleButton.value?.focus()
  }
}

watch(
  () => route.path,
  () => {
    open.value = false
    actionMenuOpen.value = false

    if (preserveDeleteModeOnNavigation) {
      preserveDeleteModeOnNavigation = false
    } else {
      deleteMode.value = false
    }
  }
)

async function logout() {
  auth.logout()
  await navigateTo('/login')
}

onMounted(() => {
  updateGreeting()

  greetingTimer = window.setInterval(
    updateGreeting,
    60_000
  )

  document.addEventListener(
    'pointerdown',
    handleOutsidePointer
  )

  document.addEventListener(
    'keydown',
    handleEscape
  )
})

onBeforeUnmount(() => {
  if (greetingTimer !== undefined) {
    window.clearInterval(greetingTimer)
  }

  document.removeEventListener(
    'pointerdown',
    handleOutsidePointer
  )

  document.removeEventListener(
    'keydown',
    handleEscape
  )
})
</script>

<template>
  <header
    class="site-header"
    :class="{ 'site-header--farmer': auth.isFarmer }"
  >
    <div class="container bar">
      <NuxtLink
        to="/"
        class="brand"
        :class="{ 'brand--signed-out': signedOut }"
      >
        <img
          class="brand-logo"
          src="/agritrack-mark.png"
          alt="AgriTrack logo"
        >

        <span>AgriTrack</span>
      </NuxtLink>

      <button
        v-if="auth.isFarmer"
        type="button"
        class="farmer-mobile-signout"
        @click="logout"
      >
        Sign out
      </button>

      <template v-if="auth.isLoggedIn">
        <button
          v-if="!auth.isFarmer"
          ref="navToggleButton"
          class="nav-toggle"
          type="button"
          :aria-expanded="open"
          aria-controls="main-nav"
          @click="open = !open"
        >
          Menu
        </button>

        <nav
          ref="mainNav"
          id="main-nav"
          class="nav"
          :class="{
            open,
            'nav--farmer': auth.isFarmer
          }"
          aria-label="Main navigation"
        >
          <NuxtLink to="/">Dashboard</NuxtLink>

          <NuxtLink to="/crops">Crops</NuxtLink>

          <NuxtLink to="/harvests">Harvests</NuxtLink>

          <NuxtLink to="/calendar">Calendar</NuxtLink>

          <button
            type="button"
            class="nav-logout"
            @click="logout"
          >
            Sign out<span v-if="!auth.isFarmer">
              ({{ auth.user?.full_name }}, {{ auth.user?.role }})
            </span>
          </button>
        </nav>
      </template>
    </div>

    <!-- Farmer greeting and actions -->
    <div
      v-if="auth.isFarmer"
      class="container farmer-greeting-row"
    >
      <p class="farmer-greeting">
        {{ greeting }}, {{ firstName }}
      </p>

      <div
        ref="actionMenuRoot"
        class="farmer-actions"
      >
        <button
          ref="actionButton"
          type="button"
          class="farmer-add-button"
          aria-label="Open actions"
          aria-controls="farmer-action-menu"
          :aria-expanded="actionMenuOpen"
          @click="actionMenuOpen = !actionMenuOpen"
        >
          <AppIcon name="plus" :size="26" />
        </button>

        <div
          v-if="actionMenuOpen"
          id="farmer-action-menu"
          class="farmer-action-menu"
        >
          <button
            type="button"
            class="farmer-action-menu__item"
            @click="openCropCreate(); closeActionMenu()"
          >
            <AppIcon name="crops" :size="20" />
            Add crop
          </button>

          <button
            type="button"
            class="farmer-action-menu__item"
            @click="openHarvestCreate(); closeActionMenu()"
          >
            <AppIcon name="harvests" :size="20" />
            Log harvest
          </button>

          <button
            type="button"
            class="farmer-action-menu__item"
            :class="{ 'is-active': deleteMode }"
            :aria-pressed="deleteMode"
            @click="toggleDeleteMode"
          >
            <AppIcon name="delete" :size="20" />
            Delete
          </button>
        </div>
      </div>
    </div>
  </header>

  <!-- Farmer bottom navigation -->
  <nav
    v-if="auth.isFarmer"
    class="farmer-bottom-nav"
    aria-label="Farmer navigation"
  >
    <NuxtLink
      v-for="item in bottomLinks"
      :key="item.to"
      class="farmer-bottom-nav__link"
      :class="{
        'is-active': isActive(item.to)
      }"
      :to="item.to"
      :aria-current="isActive(item.to) ? 'page' : undefined"
    >
      <AppIcon :name="item.icon" />

      <span>{{ item.label }}</span>
    </NuxtLink>
  </nav>
</template>
