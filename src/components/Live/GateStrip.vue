<template>
  <div class="flex flex-wrap gap-1.5">
    <component
      :is="linkTo ? 'router-link' : 'div'"
      v-for="g in gates"
      :key="g.id"
      :to="linkTo"
      class="group flex min-w-[4.5rem] flex-1 flex-col items-center rounded-lg px-2 py-1.5 text-center ring-1 ring-inset transition hover:-translate-y-px"
      :class="GATE_TONE_CLASS[gateTone(g)]"
      :title="`${gateLabel(g)}: ${GATE_TONE_WORD[gateTone(g)]}`"
    >
      <span class="flex items-center gap-1 text-xs font-semibold">
        <svg v-if="gateTone(g) === 'pass'" class="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M2.5 6.5l2.2 2.2L9.5 3.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
        <svg v-else-if="gateTone(g) === 'fail'" class="h-3 w-3" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 3l6 6M9 3l-6 6" stroke-linecap="round" /></svg>
        <span v-else-if="gateTone(g) === 'review'" class="h-1.5 w-1.5 animate-pulse rounded-full bg-current" />
        {{ gateLabel(g) }}
      </span>
      <span v-if="!compact" class="mt-0.5 text-[10.5px] font-medium opacity-80">{{ GATE_TONE_WORD[gateTone(g)] }}</span>
    </component>
  </div>
</template>

<script setup lang="ts">
import type { SignoffGate } from '@/utils/readiness-api'
import { GATE_TONE_CLASS, GATE_TONE_WORD, gateLabel, gateTone } from '@/utils/tapeout-live'

withDefaults(defineProps<{ gates: SignoffGate[]; compact?: boolean; linkTo?: string }>(), { compact: false, linkTo: undefined })
</script>
