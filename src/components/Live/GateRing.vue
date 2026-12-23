<template>
  <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }" role="img" :aria-label="`${cleared} of ${gates.length} gates cleared`">
    <svg :width="size" :height="size" viewBox="0 0 100 100" class="-rotate-90" aria-hidden="true">
      <circle v-if="!gates.length" cx="50" cy="50" :r="R" fill="none" :stroke-width="stroke" class="stroke-zinc-200 dark:stroke-zinc-800" />
      <circle
        v-for="(g, i) in ordered"
        :key="g.id"
        cx="50"
        cy="50"
        :r="R"
        fill="none"
        :stroke-width="stroke"
        stroke-linecap="round"
        pathLength="360"
        :stroke-dasharray="`${arc} ${360 - arc}`"
        :stroke-dashoffset="-(i * step + gap / 2)"
        :class="RING_TONE[gateTone(g)]"
      >
        <title>{{ gateLabel(g) }}: {{ GATE_TONE_WORD[gateTone(g)] }}</title>
      </circle>
    </svg>
    <span class="absolute inset-0 flex flex-col items-center justify-center">
      <span class="font-semibold tabular-nums leading-none text-zinc-900 dark:text-white" :style="{ fontSize: `${Math.round(size * 0.22)}px` }">
        {{ cleared }}<span class="text-zinc-400 dark:text-zinc-500">/{{ gates.length }}</span>
      </span>
      <slot />
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { SignoffGate } from '@/utils/readiness-api'
import { GATE_TONE_WORD, gateLabel, gateTone, isCleared, sortGates, type GateTone } from '@/utils/tapeout-live'

/** One segment per sign-off gate, coloured by its status. */
const props = withDefaults(defineProps<{ gates: SignoffGate[]; size?: number; stroke?: number }>(), { size: 56, stroke: 8 })

const R = 44
const RING_TONE: Record<GateTone, string> = {
  pass: 'stroke-emerald-500',
  waived: 'stroke-violet-500',
  review: 'stroke-sky-500',
  stale: 'stroke-amber-500',
  fail: 'stroke-red-500',
  pending: 'stroke-zinc-200 dark:stroke-zinc-800',
}
const ordered = computed(() => sortGates(props.gates))
const cleared = computed(() => props.gates.filter(isCleared).length)
const step = computed(() => 360 / Math.max(1, props.gates.length))
// Round caps stick out by half a stroke at each end, so leave room for them.
const gap = computed(() => (props.gates.length > 1 ? Math.min(step.value * 0.6, props.stroke * 1.3 + 6) : 0))
const arc = computed(() => step.value - gap.value)
</script>
