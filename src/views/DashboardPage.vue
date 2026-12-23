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
        <section class="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p class="text-sm text-zinc-500">{{ todayLabel }}</p>
            <h1 class="mt-1 text-2xl font-semibold tracking-tight text-zinc-900 dark:text-white">{{ greeting }}, {{ firstName }}</h1>
          </div>
          <div class="flex items-center gap-2 text-xs text-zinc-500" data-testid="live-status">
            <span class="relative flex h-2 w-2">
              <span v-if="!error" class="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span class="relative inline-flex h-2 w-2 rounded-full" :class="error ? 'bg-amber-500' : 'bg-emerald-500'" />
            </span>
            <span v-if="error">{{ error }}</span>
            <span v-else-if="lastUpdated">Live</span>
            <span v-else>Connecting…</span>
          </div>
        </section>

        <!-- Loading skeleton -->
        <div v-if="loading && !live.length" class="space-y-4" aria-busy="true">
          <div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <div class="h-72 animate-pulse rounded-2xl bg-zinc-200/60 lg:col-span-2 dark:bg-zinc-800/50" />
            <div class="h-72 animate-pulse rounded-2xl bg-zinc-200/60 dark:bg-zinc-800/50" />
          </div>
        </div>

        <!-- Nothing could be loaded: never shown as "no projects" or 0% -->
        <section v-else-if="error && !live.length" class="rounded-2xl border border-zinc-200 bg-white p-10 text-center dark:border-zinc-800 dark:bg-zinc-900/70" data-testid="dashboard-error">
          <h2 class="text-lg font-semibold text-zinc-900 dark:text-white">Couldn't load your tape-outs</h2>
          <p class="mx-auto mt-1 max-w-md text-sm text-zinc-500">The server isn't answering. Your data is safe, and this page keeps trying.</p>
          <button type="button" class="btn-primary mt-5" @click="load">Try again</button>
        </section>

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
          <p v-if="sampleError" role="alert" class="mt-3 text-sm text-red-600 dark:text-red-400">{{ sampleError }}</p>
        </section>

        <div v-else data-testid="tapeouts">
          <div class="grid grid-cols-1 gap-5 lg:grid-cols-3">
            <!-- The next tape-out -->
            <section v-if="focus" class="card flex flex-col justify-between gap-6 p-6 sm:p-8 lg:col-span-2" data-testid="next-tapeout">
              <div class="flex items-start justify-between gap-6">
                <div class="min-w-0">
                  <p class="text-sm text-zinc-500">{{ daysLeft(focus) === null || isSent(focus) ? 'Latest project' : 'Next tape-out' }}</p>
                  <h2 class="mt-1 truncate text-xl font-semibold text-zinc-900 dark:text-white" :title="focus.name">{{ focus.name }}</h2>
                  <p class="mt-6 font-semibold tracking-tight" :class="[countdown(focus).tone, daysLeft(focus) === null ? 'text-2xl' : 'text-4xl sm:text-5xl']">{{ countdown(focus).text }}</p>
                  <p class="mt-2 text-sm text-zinc-500">{{ [countdown(focus).sub, techLabel(focus)].filter(Boolean).join(' · ') }}</p>
                </div>
                <GateRing v-if="focus.readiness" :gates="focus.gates" :size="132" :stroke="7"><span class="mt-1 text-xs text-zinc-500">gates</span></GateRing>
              </div>
              <ul v-if="focus.gates.length" class="flex flex-wrap gap-x-5 gap-y-2" aria-label="Sign-off gates" data-testid="focus-gates">
                <li v-for="c in gateChips" :key="c.key" class="flex min-w-0 items-center gap-2 text-[13px] text-zinc-600 dark:text-zinc-400" :title="c.title">
                  <span class="h-2 w-2 shrink-0 rounded-full" :class="GATE_DOT[c.tone]" /><span class="truncate">{{ c.label }}</span><span class="sr-only">: {{ c.title }}</span>
                </li>
                <li v-if="hiddenGates">
                  <router-link :to="`/projects/${focus.id}?tab=signoffs`" class="text-[13px] font-medium text-neon-blue hover:underline">{{ hiddenGates }} more</router-link>
                </li>
              </ul>
              <div class="flex flex-wrap items-center justify-between gap-4">
                <p class="min-w-0 flex-1 text-sm text-zinc-600 dark:text-zinc-400">{{ statusLine(focus) }}</p>
                <router-link :to="focusAction.to" class="btn-primary shrink-0 px-4 py-2 text-sm">{{ focusAction.label }}</router-link>
              </div>
            </section>

            <!-- Needs you -->
            <section class="card p-6" data-testid="needs-you">
              <h2 class="text-base font-semibold text-zinc-900 dark:text-white">Needs you</h2>
              <ul v-if="needGroups.length" class="-mx-3 mt-3 space-y-1">
                <li v-for="g in needGroups.slice(0, showAllNeeds ? undefined : 3)" :key="g.projectId">
                  <button type="button" class="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-zinc-100 dark:hover:bg-zinc-800/60" @click="openProject(g.projectId, g.tab)">
                    <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="SEVERITY_DOT[g.severity]" />
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-sm font-medium text-zinc-900 dark:text-zinc-100">{{ g.projectName }}</span>
                      <span class="mt-0.5 block truncate text-[13px] text-zinc-500" :title="g.all">{{ g.text }}</span>
                    </span>
                  </button>
                </li>
              </ul>
              <button v-if="needGroups.length > 3" type="button" class="mt-2 text-[13px] font-medium text-neon-blue hover:underline" @click="showAllNeeds = !showAllNeeds">
                {{ showAllNeeds ? 'Show less' : `Show ${needGroups.length - 3} more` }}
              </button>
              <p v-if="!needGroups.length" class="mt-4 text-sm text-zinc-500">
                {{ anyFailed ? "Some projects didn't load, so this may be incomplete." : "You're all caught up." }}
              </p>
            </section>
          </div>

          <!-- Other tape-outs -->
          <section v-if="others.length" class="mt-10">
            <div class="mb-4 flex items-baseline justify-between">
              <h2 class="text-base font-semibold text-zinc-900 dark:text-white">Other tape-outs</h2>
              <router-link to="/projects" class="text-sm text-zinc-500 hover:text-neon-blue">{{ hiddenCount ? `View all ${totalProjects}` : 'All projects' }}</router-link>
            </div>
            <div class="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <router-link v-for="p in others" :key="p.id" :to="`/projects/${p.id}`" class="card card-link flex items-center gap-4 p-5" data-testid="tapeout-row">
                <GateRing v-if="p.readiness" :gates="p.gates" :size="60" :stroke="8" />
                <span v-else class="flex h-[60px] w-[60px] shrink-0 items-center justify-center rounded-full border-4 border-zinc-200 text-zinc-400 dark:border-zinc-800">–</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-semibold text-zinc-900 dark:text-white" :title="p.name">{{ p.name }}</span>
                  <span class="mt-1 block truncate text-[13px] text-zinc-500">
                    <span class="font-medium" :class="countdown(p).tone">{{ countdown(p).text }}</span><template v-if="techLabel(p)"> · {{ techLabel(p) }}</template>
                  </span>
                  <span v-if="!p.readiness" class="mt-1 block text-[13px] text-amber-700 dark:text-amber-300">Couldn't load its status</span>
                  <span v-else-if="failedNames(p)" class="mt-1 block truncate text-[13px] text-red-600 dark:text-red-400">{{ failedNames(p) }} failed</span>
                </span>
              </router-link>
            </div>
          </section>

          <!-- Activity -->
          <section class="mt-10" data-testid="activity">
            <div class="mb-4 flex items-baseline justify-between">
              <h2 class="text-base font-semibold text-zinc-900 dark:text-white">Recent activity</h2>
              <router-link to="/activity" class="text-sm text-zinc-500 hover:text-neon-blue">Audit log</router-link>
            </div>
            <div class="card p-6">
              <ul v-if="feed.length" class="grid grid-cols-1 gap-x-10 gap-y-4 lg:grid-cols-2">
                <li v-for="e in feed.slice(0, 6)" :key="e.key" class="flex items-start gap-3">
                  <span class="mt-1.5 h-2 w-2 shrink-0 rounded-full" :class="e.tone === 'good' ? 'bg-emerald-500' : e.tone === 'bad' ? 'bg-red-500' : 'bg-zinc-400'" />
                  <span class="min-w-0">
                    <span class="block text-sm text-zinc-800 dark:text-zinc-200">{{ e.text }}</span>
                    <span class="mt-0.5 block truncate text-[13px] text-zinc-500">{{ [projectName(e.projectId), relativeTime(e.at, now)].filter(Boolean).join(' · ') }}</span>
                  </span>
                </li>
              </ul>
              <p v-else class="text-sm text-zinc-500">Uploads, reviews and waivers will show up here.</p>
            </div>
          </section>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import GateRing from '@/components/Live/GateRing.vue'
import { useAuthStore } from '@/stores/auth'
import { useProjectsStore } from '@/stores/projects'
import { ensureCompany } from '@/utils/ensure-company'
import { createSampleProject, fetchProjectReadiness, fetchWaivers, type SignoffGate } from '@/utils/readiness-api'
import {
  GATE_TONE_WORD, daysUntil, gateLabel, gateTone, isCleared, needsYou, personName, projectFeed, relativeTime, shortDate, sortGates,
  type GateTone, type NeedItem, type ProjectLive, type Severity,
} from '@/utils/tapeout-live'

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

const GATE_DOT: Record<GateTone, string> = {
  pass: 'bg-emerald-500',
  waived: 'bg-violet-500',
  review: 'bg-sky-500',
  stale: 'bg-amber-500',
  fail: 'bg-red-500',
  pending: 'bg-zinc-300 dark:bg-zinc-700',
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
const daysLeft = (p: ProjectLive) => daysUntil(p.targetDate, now.value)
const techLabel = (p: ProjectLive) => [p.readiness?.foundry, p.readiness?.process_node].filter(Boolean).join(' ')
const isSent = (p: ProjectLive) => ['submitted', 'fab'].includes(String(p.readiness?.tapeout_status || '').toLowerCase())

function failedNames(p: ProjectLive) {
  const names = p.gates.filter((g) => gateTone(g) === 'fail').map(gateLabel)
  return names.length > 2 ? `${names.length} gates` : names.join(', ')
}

function countdown(p: ProjectLive) {
  const d = daysLeft(p)
  const plain = 'text-zinc-900 dark:text-white'
  if (isSent(p)) return { text: 'Sent', sub: 'to the foundry', tone: 'text-emerald-600 dark:text-emerald-400' }
  if (d === null) return { text: 'Set a tape-out date', sub: '', tone: 'text-zinc-500' }
  const sub = shortDate(p.targetDate)
  if (d < 0) return { text: `${plural(-d, 'day')} late`, sub, tone: 'text-red-600 dark:text-red-400' }
  if (d === 0) return { text: 'Today', sub, tone: 'text-amber-600 dark:text-amber-400' }
  return { text: plural(d, 'day'), sub, tone: d <= 7 ? 'text-amber-600 dark:text-amber-400' : plain }
}

const totalProjects = ref(0)
const hiddenCount = computed(() => Math.max(0, totalProjects.value - live.value.length))
const anyFailed = computed(() => live.value.some((p) => p.failed))
const needs = computed(() => needsYou(live.value, now.value))

/** One line per project instead of one per problem: "IR/EM failed + 2 more". */
const showAllNeeds = ref(false)
const needGroups = computed(() => {
  const groups = new Map<string | number, NeedItem[]>()
  for (const n of needs.value) groups.set(n.projectId, [...(groups.get(n.projectId) ?? []), n])
  return [...groups.values()].map((all) => {
    // Lead with a failed gate: it is the thing somebody has to fix.
    const items = [...all].sort((a, b) => Number(b.key.endsWith('-fail')) - Number(a.key.endsWith('-fail')))
    const more = items.length - 1
    return {
      projectId: items[0].projectId,
      projectName: items[0].projectName,
      severity: all[0].severity, // needs are sorted, most urgent first
      tab: items[0].tab,
      text: items[0].title + (more ? ` + ${more} more` : ''),
      all: items.map((n) => n.title).join('\n'),
    }
  })
})
const feed = computed(() => projectFeed(live.value))

const nextUp = computed(() => {
  const dated = live.value.filter((p) => !isSent(p) && daysLeft(p) !== null)
  const soonest = dated.find((p) => (daysLeft(p) as number) >= 0) ?? dated[0]
  if (!soonest) return null
  // Several on the same day: lead with the one furthest along.
  const done = (p: ProjectLive) => p.gates.filter(isCleared).length
  return dated.filter((p) => daysLeft(p) === daysLeft(soonest)).reduce((best, p) => (done(p) > done(best) ? p : best))
})
const projectName = (id: string | number) => live.value.find((p) => p.id === id)?.name ?? ''
/** The project in the big card: the next to tape out, or the first one when no date is set. */
const focus = computed(() => nextUp.value ?? live.value[0] ?? null)

const focusAction = computed(() => {
  const p = focus.value
  if (!p) return { label: 'Open project', to: '/projects' }
  const failed = p.gates.filter((g) => gateTone(g) === 'fail').length
  return failed
    ? { label: failed === 1 ? 'Fix failed gate' : 'Fix failed gates', to: `/projects/${p.id}?tab=signoffs` }
    : { label: 'Open project', to: `/projects/${p.id}` }
})
/** Names of every gate when there are few. With many, only those that need work, and a count of the rest. */
const MAX_GATE_NAMES = 10
const MAX_OPEN_NAMES = 6
const gateChips = computed(() => {
  const gates = sortGates(focus.value?.gates ?? [])
  const named = (g: SignoffGate) => ({ key: String(g.id), tone: gateTone(g), label: gateLabel(g), title: GATE_TONE_WORD[gateTone(g)] })
  if (gates.length <= MAX_GATE_NAMES) return gates.map(named)
  const done = (['pass', 'waived'] as GateTone[]).flatMap((tone) => {
    const n = gates.filter((g) => gateTone(g) === tone).length
    return n ? [{ key: tone, tone, label: `${n} ${GATE_TONE_WORD[tone].toLowerCase()}`, title: GATE_TONE_WORD[tone] }] : []
  })
  const urgency: GateTone[] = ['fail', 'stale', 'review', 'pending']
  const open = gates.filter((g) => !isCleared(g)).sort((a, b) => urgency.indexOf(gateTone(a)) - urgency.indexOf(gateTone(b)))
  return [...done, ...open.slice(0, MAX_OPEN_NAMES).map(named)]
})
const hiddenGates = computed(() => {
  const gates = focus.value?.gates ?? []
  return gates.length <= MAX_GATE_NAMES ? 0 : Math.max(0, gates.filter((g) => !isCleared(g)).length - MAX_OPEN_NAMES)
})
const others = computed(() => live.value.filter((p) => p !== focus.value))

function statusLine(p: ProjectLive) {
  if (!p.readiness) return "Couldn't load its sign-off status. Trying again soon."
  const failed = p.gates.filter((g) => gateTone(g) === 'fail').length
  if (failed) return `${failedNames(p)} failed. Fix and upload a new report.`
  if (!p.gates.length) return 'No sign-off gates yet.'
  const left = p.gates.filter((g) => !isCleared(g)).length
  if (!p.readiness.is_design_frozen) return 'The design is not frozen yet.'
  return left ? `${plural(left, 'gate')} still to clear.` : 'Every gate is cleared.'
}

const creatingSample = ref(false)
const sampleError = ref('')
async function trySample() {
  creatingSample.value = true
  sampleError.value = ''
  try {
    if (!(await ensureCompany())) return
    const res = await createSampleProject()
    router.push({ path: `/projects/${res.project_id}`, query: { tab: 'readiness' } })
  } catch (e) {
    sampleError.value = e instanceof Error ? e.message : 'The sample project could not be created. Please try again.'
  } finally {
    creatingSample.value = false
  }
}

function openProject(id: string | number, tab?: string) {
  router.push({ path: `/projects/${id}`, query: tab && tab !== 'readiness' ? { tab } : {} })
}

const targetTime = (v?: string | null) => (v && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : Infinity)

async function load() {
  try {
    await projectsStore.loadProjects()
    // The store keeps its old list when loading fails; that must not look like fresh data.
    if (projectsStore.error) throw new Error(projectsStore.error)
    totalProjects.value = projectsStore.projects.length
    const projects = [...projectsStore.projects]
      .sort((a, b) => {
        const x = targetTime(a.target_tapeout_date)
        const y = targetTime(b.target_tapeout_date)
        return x === y ? 0 : x - y
      })
      .slice(0, MAX_PROJECTS)
    const before = new Map(live.value.map((p) => [p.id, p]))
    live.value = await Promise.all(
      projects.map(async (p): Promise<ProjectLive> => {
        const base = { id: p.id, name: p.name, targetDate: p.target_tapeout_date || null }
        try {
          const [readiness, waivers] = await Promise.all([fetchProjectReadiness(p.id), fetchWaivers(p.id)])
          return { ...base, readiness, gates: (readiness?.gates as SignoffGate[] | undefined) || [], waivers }
        } catch {
          const old = before.get(p.id)
          return { ...base, readiness: old?.readiness ?? null, gates: old?.gates ?? [], waivers: old?.waivers ?? [], failed: true }
        }
      }),
    )
    if (anyFailed.value) {
      error.value = "Some projects didn't load · retrying"
      return
    }
    error.value = ''
    lastUpdated.value = Date.now()
  } catch {
    error.value = "Can't reach the server · retrying"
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
  clockTimer = setInterval(() => (now.value = Date.now()), 60_000)
  document.addEventListener('visibilitychange', onVisible)
})
onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  clearInterval(clockTimer)
  document.removeEventListener('visibilitychange', onVisible)
})
</script>

<style scoped>
/* One quiet surface for the whole page: no stripes, colour only where it means something. */
.card {
  border-radius: 1.25rem;
  background: #fff;
  box-shadow: 0 0 0 1px rgb(24 24 27 / 0.06), 0 1px 3px rgb(24 24 27 / 0.05);
}
html.dark .card {
  background: #141416;
  box-shadow: 0 0 0 1px rgb(255 255 255 / 0.05);
}
.card-link {
  transition: background-color 0.15s ease, box-shadow 0.15s ease;
}
.card-link:hover {
  box-shadow: 0 0 0 1px rgb(24 24 27 / 0.12), 0 4px 12px rgb(24 24 27 / 0.07);
}
html.dark .card-link:hover {
  background: #1a1a1d;
}
</style>
