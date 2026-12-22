<template>
  <div class="min-h-screen app-page">
    <Sidebar />
    <div class="lg:ml-64">
      <Header />

      <main class="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <div
          v-if="adminAccessNotice"
          class="mb-6 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-amber-800 dark:text-amber-100"
          role="status"
        >
          <p class="font-semibold">System usage is superuser-only</p>
          <p class="mt-1 text-sm opacity-90">You were redirected because this account is not a superuser.</p>
          <button type="button" class="mt-3 text-sm font-medium text-neon-blue hover:underline" @click="dismissAdminNotice">Dismiss</button>
        </div>

        <!-- Greeting + live status -->
        <section class="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="text-sm text-zinc-500">{{ todayLabel }}</p>
            <h1 class="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">{{ greeting }}, {{ firstName }}</h1>
          </div>
          <div class="flex items-center gap-2 text-xs text-zinc-500" data-testid="live-status">
            <span class="relative flex h-2 w-2">
              <span v-if="!error" class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span class="relative inline-flex h-2 w-2 rounded-full" :class="error ? 'bg-amber-500' : 'bg-emerald-500'" />
            </span>
            <span v-if="error">Can't reach the server · retrying</span>
            <span v-else-if="lastUpdated">Live · updated {{ updatedAgo }}</span>
            <span v-else>Connecting…</span>
          </div>
        </section>

        <!-- Loading skeleton -->
        <div v-if="loading && !live.length" class="space-y-4" aria-busy="true">
          <div class="h-44 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/50" />
          <div class="grid gap-4 lg:grid-cols-5">
            <div class="h-64 animate-pulse rounded-2xl bg-zinc-200/60 lg:col-span-3 dark:bg-zinc-800/50" />
            <div class="h-64 animate-pulse rounded-2xl bg-zinc-200/60 lg:col-span-2 dark:bg-zinc-800/50" />
          </div>
        </div>

        <!-- No projects yet -->
        <section v-else-if="!live.length" class="rounded-2xl border border-dashed border-zinc-300 p-10 text-center dark:border-zinc-700">
          <h2 class="text-lg font-semibold text-zinc-900 dark:text-white">Start your first tape-out</h2>
          <p class="mx-auto mt-1 max-w-md text-sm text-zinc-500">
            Create a project with its foundry, node and tape-out date. Its sign-off gates, waivers and countdown show up here.
          </p>
          <div class="mt-5 flex justify-center gap-3">
            <button type="button" class="btn-primary" @click="router.push('/projects')">Create project</button>
            <button type="button" class="btn-secondary" :disabled="creatingSample" @click="trySample">{{ creatingSample ? 'Creating…' : 'Try a sample project' }}</button>
          </div>
        </section>

        <template v-else>
          <!-- Tape-outs -->
          <section class="mb-6 space-y-3" data-testid="tapeouts">
            <article
              v-for="p in sortedLive"
              :key="p.id"
              style="--accent: #10b981" class="tone rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm transition hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700"
            >
              <div class="flex flex-wrap items-start justify-between gap-4">
                <div class="min-w-0 flex-1">
                  <div class="flex flex-wrap items-center gap-2">
                    <router-link :to="`/projects/${p.id}`" class="truncate text-base font-semibold text-zinc-900 hover:text-neon-blue dark:text-white">{{ p.name }}</router-link>
                    <span v-if="p.readiness?.foundry || p.readiness?.process_node" class="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                      {{ [p.readiness?.foundry, p.readiness?.process_node].filter(Boolean).join(' ') }}
                    </span>
                    <span
                      class="rounded-md px-2 py-0.5 text-xs font-medium"
                      :class="p.readiness?.is_design_frozen ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'"
                    >{{ p.readiness?.is_design_frozen ? 'Design frozen' : 'Design open' }}</span>
                  </div>
                  <p v-if="p.readiness?.next_step" class="mt-1.5 text-sm text-zinc-500">
                    <span class="font-medium text-zinc-700 dark:text-zinc-300">Next:</span> {{ tidyStep(p.readiness.next_step) }}
                  </p>
                </div>
                <div class="flex items-center gap-5">
                  <div class="text-right">
                    <template v-if="daysLeft(p) !== null">
                      <p class="text-3xl font-semibold leading-none tabular-nums" :class="countdownTone(p)">
                        {{ Math.abs(daysLeft(p) as number) }}<span class="ml-1 text-sm font-medium text-zinc-400">{{ Math.abs(daysLeft(p) as number) === 1 ? 'day' : 'days' }}</span>
                      </p>
                      <p class="mt-1 text-xs text-zinc-500">{{ (daysLeft(p) as number) < 0 ? 'late' : 'to tape-out' }} · {{ shortDate(p.targetDate) }}</p>
                    </template>
                    <p v-else class="text-xs text-zinc-500">No tape-out date set</p>
                  </div>
                  <ReadinessRing :value="Number(p.readiness?.readiness_score ?? 0)" :size="64" />
                </div>
              </div>
              <GateStrip v-if="p.gates.length" class="mt-4" :gates="p.gates" :link-to="`/projects/${p.id}?tab=signoffs`" />
            </article>
          </section>

          <div class="grid gap-4 lg:grid-cols-5">
            <!-- Needs you -->
            <section style="--accent: #f59e0b" class="tone rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-3 dark:border-zinc-800 dark:bg-zinc-900/70" data-testid="needs-you">
              <div class="mb-2 flex items-center justify-between">
                <h2 class="text-sm font-semibold text-zinc-900 dark:text-white">Needs you</h2>
                <span v-if="needs.length" class="rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums" :class="criticalCount ? 'bg-red-500/10 text-red-600 dark:text-red-300' : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300'">{{ needs.length }}</span>
              </div>
              <TransitionGroup v-if="needs.length" tag="ul" name="row" class="divide-y divide-zinc-100 dark:divide-zinc-800">
                <li v-for="n in needs.slice(0, showAllNeeds ? needs.length : 6)" :key="n.key" class="flex items-start gap-3 py-3">
                  <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="SEVERITY_DOT[n.severity]" />
                  <div class="min-w-0 flex-1">
                    <p class="text-sm text-zinc-800 dark:text-zinc-100">{{ n.title }}</p>
                    <p class="mt-0.5 truncate text-xs text-zinc-500">{{ n.detail }}<span v-if="live.length > 1"> · {{ n.projectName }}</span></p>
                  </div>
                  <button type="button" class="shrink-0 rounded-lg border border-zinc-200 px-2.5 py-1 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800" @click="openProject(n.projectId, n.tab)">
                    {{ n.action }}
                  </button>
                </li>
              </TransitionGroup>
              <button v-if="needs.length > 6" type="button" class="mt-1 text-xs font-medium text-neon-blue hover:underline" @click="showAllNeeds = !showAllNeeds">
                {{ showAllNeeds ? 'Show fewer' : `Show all ${needs.length}` }}
              </button>
              <div v-if="!needs.length" class="flex items-center gap-3 py-6 text-sm text-zinc-500">
                <svg class="h-5 w-5 text-emerald-500" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 10.5l3 3 7-7" stroke-linecap="round" stroke-linejoin="round" /></svg>
                Nothing needs you right now.
              </div>
            </section>

            <!-- Activity -->
            <section style="--accent: #0ea5e9" class="tone rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm lg:col-span-2 dark:border-zinc-800 dark:bg-zinc-900/70" data-testid="activity">
              <div class="mb-2 flex items-center justify-between">
                <h2 class="text-sm font-semibold text-zinc-900 dark:text-white">Activity</h2>
                <router-link to="/activity" class="text-xs font-medium text-zinc-500 hover:text-neon-blue">Audit log</router-link>
              </div>
              <ul v-if="feed.length" class="space-y-3">
                <li v-for="e in feed.slice(0, 8)" :key="e.key" class="flex gap-3">
                  <span class="w-14 shrink-0 pt-px text-right text-xs tabular-nums text-zinc-400">{{ relativeTime(e.at, now) }}</span>
                  <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" :class="e.tone === 'good' ? 'bg-emerald-500' : e.tone === 'bad' ? 'bg-red-500' : 'bg-zinc-400'" />
                  <p class="min-w-0 text-sm text-zinc-700 dark:text-zinc-300">{{ e.text }}</p>
                </li>
              </ul>
              <p v-else class="py-6 text-sm text-zinc-500">No activity yet. Uploads, reviews and waivers show up here.</p>
            </section>
          </div>
        </template>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import ReadinessRing from '@/components/Live/ReadinessRing.vue'
import GateStrip from '@/components/Live/GateStrip.vue'
import { useAuthStore } from '@/stores/auth'
import { useProjectsStore } from '@/stores/projects'
import { createSampleProject, fetchProjectReadiness, fetchWaivers, type SignoffGate } from '@/utils/readiness-api'
import { daysUntil, needsYou, personName, projectFeed, relativeTime, shortDate, type ProjectLive, type Severity } from '@/utils/tapeout-live'

const REFRESH_MS = 30_000
const MAX_PROJECTS = 8

const authStore = useAuthStore()
const projectsStore = useProjectsStore()
const route = useRoute()
const router = useRouter()

const live = ref<ProjectLive[]>([])
const loading = ref(true)
const error = ref('')
const lastUpdated = ref(0)
const now = ref(Date.now())
const showAllNeeds = ref(false)

const SEVERITY_DOT: Record<Severity, string> = { critical: 'bg-red-500', warning: 'bg-amber-500', info: 'bg-zinc-400' }

const adminAccessNotice = computed(() => route.query.notice === 'admin_required')
function dismissAdminNotice() {
  router.replace({ path: '/dashboard' })
}

const firstName = computed(() => {
  const n = String(authStore.user?.name || '').trim()
  return n ? n.split(/\s+/)[0] : personName(authStore.user?.email)
})
const greeting = computed(() => {
  const h = new Date(now.value).getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
})
const todayLabel = computed(() => new Date(now.value).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' }))
const updatedAgo = computed(() => {
  const s = Math.max(0, Math.round((now.value - lastUpdated.value) / 1000))
  return s < 5 ? 'just now' : s < 60 ? `${s}s ago` : relativeTime(new Date(lastUpdated.value).toISOString(), now.value)
})

/** "Clear 9 blocker(s) below." reads oddly away from the readiness board. */
function tidyStep(step: string) {
  return step
    .replace(/\s*below\.?$/i, '')
    .replace(/(\d+) (\w+)\(s\)/g, (_, n, w) => `${n} ${w}${Number(n) === 1 ? '' : 's'}`)
}

function daysLeft(p: ProjectLive) {
  return daysUntil(p.targetDate, now.value)
}
function countdownTone(p: ProjectLive) {
  const d = daysLeft(p)
  if (d === null) return 'text-zinc-900 dark:text-white'
  if (d < 0) return 'text-red-600 dark:text-red-400'
  if (d <= 7) return 'text-amber-600 dark:text-amber-400'
  return 'text-zinc-900 dark:text-white'
}

const sortedLive = computed(() =>
  [...live.value].sort((a, b) => (daysLeft(a) ?? 1e6) - (daysLeft(b) ?? 1e6)),
)
const needs = computed(() => needsYou(live.value, now.value))
const criticalCount = computed(() => needs.value.filter((n) => n.severity === 'critical').length)
const feed = computed(() => projectFeed(live.value))

const creatingSample = ref(false)
async function trySample() {
  creatingSample.value = true
  try {
    const res = await createSampleProject()
    router.push({ path: `/projects/${res.project_id}`, query: { tab: 'readiness' } })
  } finally {
    creatingSample.value = false
  }
}

function openProject(id: string | number, tab?: string) {
  router.push({ path: `/projects/${id}`, query: tab && tab !== 'readiness' ? { tab } : {} })
}

async function load() {
  try {
    await projectsStore.loadProjects()
    const projects = projectsStore.projects.slice(0, MAX_PROJECTS)
    live.value = await Promise.all(
      projects.map(async (p) => {
        const [readiness, waivers] = await Promise.all([
          fetchProjectReadiness(p.id).catch(() => null),
          fetchWaivers(p.id).catch(() => []),
        ])
        return {
          id: p.id,
          name: p.name,
          targetDate: p.target_tapeout_date || null,
          readiness,
          gates: (readiness?.gates as SignoffGate[] | undefined) || [],
          waivers,
        }
      }),
    )
    error.value = ''
    lastUpdated.value = Date.now()
  } catch (e: any) {
    error.value = e?.message || 'Failed to load'
  } finally {
    loading.value = false
  }
}

let refreshTimer: ReturnType<typeof setInterval> | undefined
let clockTimer: ReturnType<typeof setInterval> | undefined
function onVisible() {
  if (document.visibilityState === 'visible') void load()
}

onMounted(() => {
  if (!authStore.user) void authStore.checkAuth()
  void load()
  refreshTimer = setInterval(() => {
    if (document.visibilityState === 'visible') void load()
  }, REFRESH_MS)
  clockTimer = setInterval(() => (now.value = Date.now()), 1000)
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<style scoped>
.row-enter-active,
.row-leave-active {
  transition: all 300ms ease;
}
.row-enter-from,
.row-leave-to {
  opacity: 0;
  transform: translateY(-4px);
}
</style>
