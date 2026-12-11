<script setup lang="ts">
type IconName = 'dashboard' | 'crops' | 'harvests' | 'calendar' | 'plus' | 'reports' | 'edit' | 'delete'

const props = withDefaults(defineProps<{ name: IconName; size?: number }>(), { size: 22 })

const paths: Record<IconName, string[]> = {
  dashboard: ['M4 13h7V4H4v9Zm0 7h7v-4H4v4Zm11 0h5V11h-5v9Zm0-16v4h5V4h-5Z'],
  crops: ['M12 21v-9', 'M12 12c0-4 2.8-6.5 7-6.5 0 4-2.8 6.5-7 6.5Z', 'M12 15c0-3-2.2-5-6-5 0 3 2.2 5 6 5Z'],
  harvests: ['M4 9h16l-1.6 9.6a2 2 0 0 1-2 1.7H7.6a2 2 0 0 1-2-1.7L4 9Z', 'M3 6h18', 'M8.5 9 11 4', 'M15.5 9 13 4'],
  calendar: ['M7 3v3m10-3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13H4V6a1 1 0 0 1 1-1Z'],
  plus: ['M12 5v14', 'M5 12h14'],
  reports: ['M4 19V5m0 14h17M8 15l4-4 3 2 5-6'],
  edit: ['m14 5 5 5M4 20l4.5-1 11-11a2.1 2.1 0 0 0-3-3l-11 11L4 20Z'],
  delete: ['M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3']
}
</script>

<template>
  <svg
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="1.8"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    <path v-for="path in paths[props.name]" :key="path" :d="path" />
  </svg>
</template>
