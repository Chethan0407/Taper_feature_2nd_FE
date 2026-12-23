<template>
  <section
    style="--accent: #10b981" class="tone mb-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900/70"
    data-testid="project-live-header"
  >
    <div v-if="!readiness && loading" class="h-24 animate-pulse rounded-xl bg-zinc-200/60 dark:bg-zinc-800/50" />
    <template v-else-if="readiness">
      <div class="flex flex-wrap items-center justify-between gap-5">
        <div class="flex items-center gap-4">
          <ReadinessRing :value="Number(readiness.readiness_score ?? 0)" :size="72" />
          <div>
            <p class="text-sm font-semibold text-zinc-900 dark:text-white">Tape-out readiness</p>
            <p class="mt-0.5 max-w-md text-sm text-zinc-500">{{ nextStep }}</p>
            <p class="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
              <span class="h-1.5 w-1.5 rounded-full" :class="stale ? 'bg-amber-500' : 'bg-emerald-500'" />
              {{ stale ? `Last updated ${stale}` : 'Live' }}
            </p>
          </div>
        </div>
        <div class="text-right">
          <template v-if="left !== null">
            <p class="text-3xl font-semibold leading-none tabular-nums" :class="left < 0 ? 'text-red-600 dark:text-red-400' : left <= 7 ? 'text-amber-600 dark:text-amber-400' : 'text-zinc-900 dark:text-white'">
              {{ Math.abs(left) }}<span class="ml-1 text-sm font-medium text-zinc-400">{{ Math.abs(left) === 1 ? 'day' : 'days' }}</span>
            </p>
            <p class="mt-1 text-xs text-zinc-500">{{ left < 0 ? 'past the tape-out date' : 'to tape-out' }} · {{ shortDate(targetDate) }}</p>
          </template>
          <p v-else class="text-xs text-zinc-500">No tape-out date set</p>
        </div>
      </div>

      <GateStrip v-if="gates.length" class="mt-4" :gates="gates" />

      <div v-if="blockers.length" class="mt-4 border-t border-zinc-100 pt-3 dark:border-zinc-800" data-testid="readiness-blockers">
        <p class="mb-1.5 text-xs font-semibold text-zinc-500">Blocking tape-out</p>
        <ul class="space-y-1">
          <li v-for="b in blockers.slice(0, showAll ? blockers.length : 3)" :key="b" class="flex items-start gap-2 text-sm text-zinc-700 dark:text-zinc-300">
            <span class="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-red-500" />
            {{ b }}
          </li>
        </ul>
        <button v-if="blockers.length > 3" type="button" class="mt-1 text-xs font-medium text-neon-blue hover:underline" @click="showAll = !showAll">
          {{ showAll ? 'Show fewer' : `Show all ${blockers.length}` }}
        </button>
      </div>
    </template>
  </section>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import ReadinessRing from '@/components/Live/ReadinessRing.vue'
import GateStrip from '@/components/Live/GateStrip.vue'
import { fetchProjectReadiness, type ProjectReadiness, type SignoffGate } from '@/utils/readiness-api'
import { daysUntil, gateLabel, gateTone, liveCounts, relativeTime, shortDate } from '@/utils/tapeout-live'

const props = defineProps<{ projectId: string | number; targetDate?: string | null }>()

const readiness = ref<ProjectReadiness | null>(null)
const loading = ref(true)
const lastUpdated = ref(0)
const now = ref(Date.now())
const showAll = ref(false)

const gates = computed(() => (readiness.value?.gates as SignoffGate[] | undefined) || [])
const left = computed(() => daysUntil(props.targetDate, now.value))

/** Backend blockers name gates by their code (IR_EM); show the same labels as the gate strip. */
const blockers = computed(() =>
  ((readiness.value?.blockers as unknown[]) || []).map((b) => {
    const text = typeof b === 'string' ? b : String((b as any)?.message || (b as any)?.title || '')
    return text
      .replace(/\b(IR_EM|PACKAGING|FOUNDRY|ANTENNA)\b/g, (m) => gateLabel({ gate_type: m }))
      .replace(/^(.+?) gate is pending$/, '$1 has no report yet')
      .replace(/(\d+) (\w+)\(s\)/g, (_, n, w) => `${n} ${w}${Number(n) === 1 ? '' : 's'}`)
  }).filter(Boolean),
)
const nextStep = computed(() =>
  String(readiness.value?.next_step || '')
    .replace(/\s*below\.?$/i, '')
    .replace(/(\d+) (\w+)\(s\)/g, (_, n, w) => `${n} ${w}${Number(n) === 1 ? '' : 's'}`),
)
/** Only worth saying when refreshing has stalled; otherwise the page is simply live. */
const stale = computed(() =>
  now.value - lastUpdated.value > 90_000 ? relativeTime(new Date(lastUpdated.value).toISOString(), now.value) : '',
)

async function load() {
  try {
    readiness.value = await fetchProjectReadiness(props.projectId)
    lastUpdated.value = Date.now()
    const r = readiness.value
    liveCounts.projectId = String(props.projectId)
    liveCounts.openGates = ((r?.gates as SignoffGate[] | undefined) || []).filter((g) => !['pass', 'waived'].includes(gateTone(g))).length
    liveCounts.openWaivers = Number((r?.waivers_summary as Record<string, unknown> | undefined)?.open || 0)
    liveCounts.expiredWaivers = ((r?.blockers as unknown[] | undefined) || []).filter((b) => /expired/i.test(String(typeof b === 'string' ? b : (b as any)?.title || ''))).length
  } catch {
    /* keep the last good data; the next tick retries */
  } finally {
    loading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | undefined
let clockTimer: ReturnType<typeof setInterval> | undefined
// Readiness changes elsewhere on this page (gate uploads, waivers) announce themselves.
const onChanged = () => {
  if (Date.now() - lastUpdated.value > 1500) void load()
}

onMounted(() => {
  void load()
  refreshTimer = setInterval(() => document.visibilityState === 'visible' && void load(), 30_000)
  clockTimer = setInterval(() => (now.value = Date.now()), 60_000)
  window.addEventListener('project-content-updated', onChanged)
  window.addEventListener('readiness-updated', onChanged)
})
onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  clearInterval(clockTimer)
  window.removeEventListener('project-content-updated', onChanged)
  window.removeEventListener('readiness-updated', onChanged)
})
watch(() => props.projectId, () => void load())

defineExpose({ reload: load })
</script>
