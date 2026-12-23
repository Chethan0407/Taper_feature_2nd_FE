<template>
  <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }" role="img" :aria-label="`${cleared} of ${gates.length} gates cleared`">
    <svg :width="size" :height="size" viewBox="0 0 100 100" class="-rotate-90" aria-hidden="true">
      <circle v-if="!gates.length" cx="50" cy="50" :r="R" fill="none" :stroke-width="stroke" class="stroke-zinc-200 dark:stroke-zinc-800" />
      <circle
        v-for="a in arcs"
        :key="a.key"
        cx="50"
        cy="50"
        :r="R"
        fill="none"
        :stroke-width="stroke"
        stroke-linecap="round"
        pathLength="360"
        :stroke-dasharray="`${a.length} ${360 - a.length}`"
        :stroke-dashoffset="-a.start"
        :class="RING_TONE[a.tone]"
        data-testid="gate-arc"
      >
        <title>{{ a.title }}</title>
      </circle>
    </svg>
    <span class="absolute inset-0 flex flex-col items-center justify-center">
      <span class="font-semibold tabular-nums leading-none text-zinc-900 dark:text-white" :style="{ fontSize: `${fontSize}px` }">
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

/** One segment per sign-off gate, coloured by its status. With many gates, one arc per status instead. */
const props = withDefaults(defineProps<{ gates: SignoffGate[]; size?: number; stroke?: number }>(), { size: 56, stroke: 8 })

const R = 44
const MAX_SEGMENTS = 10
const RING_TONE: Record<GateTone, string> = {
  pass: 'stroke-emerald-500',
  waived: 'stroke-violet-500',
  review: 'stroke-sky-500',
  stale: 'stroke-amber-500',
  fail: 'stroke-red-500',
  pending: 'stroke-zinc-200 dark:stroke-zinc-800',
}
const cleared = computed(() => props.gates.filter(isCleared).length)

/** "99/120" has to fit inside the ring as well as "5/7". */
const fontSize = computed(() => {
  const chars = `${cleared.value}/${props.gates.length}`.length
  return Math.round(props.size * Math.min(0.22, 1.05 / chars))
})

type Arc = { key: string; tone: GateTone; start: number; length: number; title: string }
const arcs = computed<Arc[]>(() => {
  const ordered = sortGates(props.gates)
  const parts =
    ordered.length <= MAX_SEGMENTS
      ? ordered.map((g) => ({ key: String(g.id), tone: gateTone(g), count: 1, title: `${gateLabel(g)}: ${GATE_TONE_WORD[gateTone(g)]}` }))
      : [...new Set(ordered.map(gateTone))].map((tone) => {
          const count = ordered.filter((g) => gateTone(g) === tone).length
          return { key: tone, tone, count, title: `${count} ${GATE_TONE_WORD[tone].toLowerCase()}` }
        })
  if (parts.length === 1) return [{ ...parts[0], start: 0, length: 360 }]
  // Round caps stick out by half a stroke at each end, so leave room for them.
  const gap = props.stroke * 1.3 + 6
  // One failed gate in a hundred must still be visible, so every arc gets a small minimum.
  const min = 4
  const spare = 360 - parts.length * (gap + min)
  const total = ordered.length
  let at = gap / 2
  return parts.map((part) => {
    const length = min + (spare * part.count) / total
    const arc = { ...part, start: at, length }
    at += length + gap
    return arc
  })
})
</script>
