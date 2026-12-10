<script setup lang="ts">
// Status label that never relies on color alone: every tone has a dot and text.
withDefaults(defineProps<{ tone?: 'success' | 'warning' | 'danger' | 'neutral' }>(), { tone: 'neutral' })
</script>

<template>
  <span class="pill" :class="`pill--${tone}`">
    <span class="pill__dot" aria-hidden="true" />
    <slot />
  </span>
</template>

<style scoped>
.pill {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 3px 10px;
  border: 1px solid var(--border);
  border-radius: 999px;
  font-size: 0.82rem;
  font-weight: 650;
  line-height: 1.5;
  white-space: nowrap;
}

.pill__dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.pill--success {
  border-color: var(--ok-line);
  background: var(--ok-bg);
  color: var(--ok-ink);
}

.pill--success .pill__dot {
  background: var(--brand);
}

.pill--warning {
  border-color: var(--warn-line);
  background: var(--warn-bg);
  color: var(--warn-ink);
}

.pill--warning .pill__dot {
  background: var(--warn);
}

.pill--danger {
  border-color: var(--crit-line);
  background: var(--crit-bg);
  color: var(--crit-ink);
}

.pill--danger .pill__dot {
  background: var(--crit);
}

.pill--neutral {
  background: #f4f6f3;
  color: #46544b;
}
</style>
