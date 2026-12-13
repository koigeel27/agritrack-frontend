<script setup lang="ts">
import type { PillTone } from '~/composables/useHarvestInsights'

defineProps<{
  label: string
  value: string | number
  icon: 'sprout' | 'records' | 'weight' | 'calendar'
  hint?: string | null
  trend?: { text: string; tone: PillTone; title?: string } | null
}>()
</script>

<template>
  <article class="kpi">
    <span class="kpi__icon" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <template v-if="icon === 'sprout'">
          <path d="M12 21v-8" />
          <path d="M12 13c0-3.3-2.4-5.5-6-5.5 0 3.6 2.4 5.5 6 5.5Z" />
          <path d="M12 11c0-3.6 2.6-6 6.5-6 0 3.9-2.6 6-6.5 6Z" />
        </template>
        <template v-else-if="icon === 'records'">
          <rect x="5" y="3.5" width="14" height="17" rx="2" />
          <path d="M9 8.5h6M9 12h6M9 15.5h3.5" />
        </template>
        <template v-else-if="icon === 'weight'">
          <path d="M6.5 8.5h11l2 11h-15l2-11Z" />
          <circle cx="12" cy="5.5" r="2" />
          <path d="M9.5 14h5" />
        </template>
        <template v-else>
          <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
          <path d="M3.5 10h17M8 3v4M16 3v4" />
        </template>
      </svg>
    </span>

    <div class="kpi__body">
      <p class="kpi__label">{{ label }}</p>
      <p class="kpi__row">
        <span class="kpi__value">{{ value }}</span>
        <span v-if="trend" class="kpi__trend" :class="`kpi__trend--${trend.tone}`" :title="trend.title">{{ trend.text }}</span>
      </p>
      <p v-if="hint" class="kpi__hint">{{ hint }}</p>
    </div>
  </article>
</template>

<style scoped>
.kpi {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  min-width: 0;
  min-height: 132px;
  padding: 20px 22px;
  border: 1px solid var(--border);
  border-radius: var(--radius);
  background: #fff;
  box-shadow: 0 3px 12px rgba(28, 54, 35, 0.045);
}

.kpi__icon {
  display: grid;
  flex: 0 0 auto;
  width: 44px;
  height: 44px;
  place-items: center;
  border: 1px solid var(--ok-line);
  border-radius: 50%;
  background: var(--sage-100);
  color: var(--brand-deep);
}

.kpi__body {
  flex: 1;
  min-width: 0;
}

.kpi__label,
.kpi__row,
.kpi__hint {
  margin: 0;
}

.kpi__label {
  color: #55645a;
  font-size: 0.86rem;
  font-weight: 600;
}

.kpi__row {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-top: 2px;
}

.kpi__value {
  color: var(--green-950);
  font-size: clamp(1.4rem, 2.2vw, 1.85rem);
  font-weight: 750;
  letter-spacing: -0.04em;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  overflow-wrap: anywhere;
}

.kpi__trend {
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 0.78rem;
  font-weight: 700;
  white-space: nowrap;
}

.kpi__trend--success {
  background: var(--ok-bg);
  color: var(--ok-ink);
}

.kpi__trend--warning {
  background: var(--warn-bg);
  color: var(--warn-ink);
}

.kpi__trend--danger {
  background: var(--crit-bg);
  color: var(--crit-ink);
}

.kpi__trend--neutral {
  background: #f1f4f0;
  color: #46544b;
}

.kpi__hint {
  margin-top: 2px;
  color: #5f6d64;
  font-size: 0.84rem;
  line-height: 1.4;
}

@media (max-width: 520px) {
  .kpi {
    min-height: 0;
    flex-direction: column;
    gap: 10px;
    padding: 15px;
  }

  .kpi__icon {
    width: 38px;
    height: 38px;
  }

  .kpi__label {
    font-size: 0.78rem;
  }

  .kpi__value {
    font-size: clamp(1.15rem, 5vw, 1.45rem);
  }

  .kpi__hint {
    font-size: 0.76rem;
  }

  .kpi__trend {
    padding-inline: 6px;
    font-size: 0.7rem;
  }
}

@media (max-width: 360px) {
  .kpi {
    padding: 12px;
  }
}
</style>
