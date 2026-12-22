<template>
  <div class="grid gap-4 lg:grid-cols-5" data-testid="project-needs">
    <!-- What this tape-out needs from people -->
    <section style="--accent: #f59e0b" class="tone rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60 lg:col-span-3">
      <div class="mb-1 flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-900 dark:text-white">Waiting on someone</h2>
        <span v-if="needs.length" class="text-xs tabular-nums text-zinc-400">{{ needs.length }}</span>
      </div>
      <div v-if="loading" class="space-y-3 pt-2">
        <div v-for="i in 3" :key="i" class="h-9 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
      <p v-else-if="!needs.length" class="py-6 text-sm text-zinc-500">Nothing is waiting. Every gate and waiver is in order.</p>
      <ul v-else>
        <li v-for="n in needs.slice(0, 5)" :key="n.key" class="flex items-center gap-3 border-b border-zinc-100 py-3 last:border-0 dark:border-zinc-800/70">
          <span class="h-2 w-2 shrink-0 rounded-full" :class="n.severity === 'critical' ? 'bg-red-500' : n.severity === 'warning' ? 'bg-amber-400' : 'bg-zinc-400'" />
          <div class="min-w-0 flex-1">
            <p class="truncate text-sm text-zinc-900 dark:text-white">{{ n.title }}</p>
            <p class="truncate text-xs text-zinc-500">{{ n.detail }}</p>
          </div>
          <router-link
            :to="{ path: `/projects/${projectId}`, query: n.tab && n.tab !== 'readiness' ? { tab: n.tab } : {} }"
            class="btn-secondary shrink-0 !px-2.5 !py-1 !text-xs"
          >{{ n.action }}</router-link>
        </li>
      </ul>
    </section>

    <!-- What happened on this tape-out -->
    <section style="--accent: #0ea5e9" class="tone rounded-xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900/60 lg:col-span-2">
      <div class="mb-1 flex items-center justify-between">
        <h2 class="text-sm font-semibold text-zinc-900 dark:text-white">Recent</h2>
        <router-link to="/activity" class="text-xs text-zinc-500 hover:text-zinc-900 dark:hover:text-white">All activity →</router-link>
      </div>
      <div v-if="loading" class="space-y-3 pt-2">
        <div v-for="i in 3" :key="i" class="h-6 animate-pulse rounded-md bg-zinc-100 dark:bg-zinc-800/70" />
      </div>
      <p v-else-if="!feed.length" class="py-6 text-sm text-zinc-500">No sign-off or waiver events yet.</p>
      <ul v-else>
        <li v-for="e in feed.slice(0, 6)" :key="e.key" class="flex gap-3 py-2">
          <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" :class="e.tone === 'good' ? 'bg-emerald-500' : e.tone === 'bad' ? 'bg-red-500' : 'bg-zinc-400'" />
          <p class="min-w-0 flex-1 text-sm text-zinc-700 dark:text-zinc-300">{{ e.text }}</p>
          <span class="shrink-0 text-xs text-zinc-400">{{ relativeTime(e.at) }}</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { fetchProjectReadiness, fetchWaivers, type SignoffGate } from '@/utils/readiness-api'
import { needsYou, projectFeed, relativeTime, type ProjectLive } from '@/utils/tapeout-live'

const props = defineProps<{ projectId: string; projectName?: string; targetDate?: string | null }>()

const live = ref<ProjectLive | null>(null)
const loading = ref(true)

async function load() {
  try {
    const [readiness, waivers] = await Promise.all([
      fetchProjectReadiness(props.projectId).catch(() => null),
      fetchWaivers(props.projectId).catch(() => []),
    ])
    live.value = {
      id: props.projectId,
      name: props.projectName || '',
      targetDate: props.targetDate || null,
      readiness,
      gates: (readiness?.gates as SignoffGate[] | undefined) || [],
      waivers,
    }
  } finally {
    loading.value = false
  }
}

const needs = computed(() => (live.value ? needsYou([live.value]) : []))
// The project name is already in the top bar; drop it from each line here.
const feed = computed(() =>
  live.value
    ? projectFeed([live.value]).map((e) => ({ ...e, text: e.text.replace(` of ${props.projectName}`, '').replace(` on ${props.projectName}`, '') }))
    : [],
)

let lastLoad = 0
const onUpdated = () => {
  if (Date.now() - lastLoad < 1500) return
  lastLoad = Date.now()
  void load()
}
onMounted(() => {
  void load()
  window.addEventListener('readiness-updated', onUpdated)
  window.addEventListener('project-content-updated', onUpdated)
})
onBeforeUnmount(() => {
  window.removeEventListener('readiness-updated', onUpdated)
  window.removeEventListener('project-content-updated', onUpdated)
})
watch(() => props.projectId, () => void load())
</script>
