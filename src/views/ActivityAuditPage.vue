<template>
  <div class="min-h-screen app-page">
    <Sidebar />
    <div class="lg:ml-64">
      <Header />
      <main class="p-4 sm:p-6 lg:p-8">
        <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 class="page-title">Activity</h1>
            <p class="page-subtitle">Who changed what, and why. Nothing here can be edited or deleted.</p>
          </div>
          <div v-if="allowed" class="flex items-center gap-2">
            <span
              v-if="integrity"
              data-testid="audit-integrity"
              class="text-xs"
              :class="integrity.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'"
            >
              {{ integrity.ok ? `✓ Verified · ${integrity.checked} events intact` : `Tampering detected at event #${integrity.broken_at}` }}
            </span>
            <button type="button" class="btn-secondary" :disabled="verifying" @click="verify">
              {{ verifying ? 'Verifying…' : 'Verify log' }}
            </button>
          </div>
        </div>

        <div v-if="!allowed" data-testid="activity-no-access" class="rounded-xl border border-dashed border-zinc-300 px-6 py-12 text-center dark:border-zinc-800">
          <p class="text-sm font-medium text-zinc-900 dark:text-white">You don't have access to the activity log</p>
          <p class="mt-1 text-sm text-zinc-500">Managers, reviewers and admins can see it. Ask your Organization Admin if you need it.</p>
        </div>
        <template v-else>
        <!-- Quick filters: calm chips with a colour dot and count -->
        <div class="mb-2 flex flex-wrap items-center gap-2" data-testid="activity-summary">
          <button
            v-for="k in KINDS"
            :key="k.key"
            type="button"
            role="tab"
            :aria-selected="kind === k.key"
            class="flex items-center gap-2 rounded-full border px-3 py-1.5 text-sm transition-colors"
            :class="kind === k.key
              ? 'border-zinc-900 bg-zinc-900 text-white dark:border-white dark:bg-white dark:text-zinc-900'
              : 'border-zinc-200 text-zinc-600 hover:border-zinc-300 hover:text-zinc-900 dark:border-zinc-800 dark:text-zinc-400 dark:hover:border-zinc-700 dark:hover:text-zinc-100'"
            @click="kind = k.key"
          >
            <span class="h-2 w-2 rounded-full" :style="{ background: k.color }"></span>
            {{ k.label }}
            <span class="tabular-nums" :class="kind === k.key ? 'opacity-70' : 'text-zinc-400 dark:text-zinc-500'">{{ counts ? counts[k.key].toLocaleString() : '' }}</span>
          </button>
          <label class="ml-auto flex cursor-pointer items-center gap-2 text-sm text-zinc-500">
            <input v-model="showNoise" type="checkbox" class="rounded border-zinc-300 dark:border-zinc-700" />
            Show sign-ins &amp; website visits
          </label>
          <button type="button" class="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white" @click="showMore = !showMore">
            {{ showMore ? 'Fewer filters' : 'More filters' }}
          </button>
        </div>

        <form v-if="showMore" class="mb-4 mt-3 grid gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="load()">
          <div>
            <label class="mb-1 block text-xs text-zinc-500">Entity</label>
            <input v-model="filters.entity" class="input-field w-full" placeholder="project, vendor…" />
          </div>
          <div>
            <label class="mb-1 block text-xs text-zinc-500">Person</label>
            <input v-model="filters.user" class="input-field w-full" placeholder="email or name" />
          </div>
          <div>
            <label class="mb-1 block text-xs text-zinc-500">Action</label>
            <input v-model="filters.action" class="input-field w-full" placeholder="approve, update…" />
          </div>
          <div>
            <label class="mb-1 block text-xs text-zinc-500">Text</label>
            <input v-model="filters.q" class="input-field w-full" placeholder="free text" />
          </div>
          <div>
            <label class="mb-1 block text-xs text-zinc-500">From</label>
            <input v-model="filters.since" type="datetime-local" class="input-field w-full" />
          </div>
          <div>
            <label class="mb-1 block text-xs text-zinc-500">To</label>
            <input v-model="filters.until" type="datetime-local" class="input-field w-full" />
          </div>
          <div class="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
            <button type="submit" class="btn-primary" :disabled="loading">{{ loading ? 'Loading…' : 'Apply filters' }}</button>
            <button type="button" class="btn-secondary" @click="resetFilters">Reset</button>
          </div>
        </form>

        <section data-testid="activity-audit" class="mt-4">
          <p v-if="error" class="mb-3 text-sm text-amber-600 dark:text-amber-400">{{ error }}</p>
          <div v-if="loading && !rows.length" class="space-y-3" data-testid="activity-loading">
            <div v-for="i in 6" :key="i" class="flex animate-pulse items-center gap-3 py-2">
              <div class="h-7 w-7 rounded-full bg-zinc-200 dark:bg-zinc-800" />
              <div class="h-3 flex-1 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </div>
          <div v-else-if="!rows.length && !error" class="rounded-xl border border-dashed border-zinc-300 px-4 py-12 text-center text-sm text-zinc-500 dark:border-zinc-800">
            {{ filtered ? 'No activity matches these filters.' : EMPTY[kind] }}
          </div>
          <div v-else-if="rows.length" class="space-y-5" :class="loading ? 'opacity-60' : ''">
            <div v-for="(group, gi) in grouped" :key="group.day" class="surface-card overflow-hidden rounded-xl">
              <div class="flex items-center justify-between border-b border-zinc-100 px-4 py-2.5 dark:border-zinc-800/80">
                <p class="text-sm font-semibold text-zinc-900 dark:text-white">{{ group.day }}</p>
                <p v-if="!more || gi < grouped.length - 1" class="text-xs text-zinc-500">{{ group.total }} {{ group.total === 1 ? 'event' : 'events' }}</p>
              </div>
              <div
                v-for="item in group.items"
                :key="String(item.row.id)"
                class="group relative flex items-start gap-3 border-b border-zinc-100 px-4 py-2.5 transition-colors last:border-0 hover:bg-zinc-50 dark:border-zinc-800/60 dark:hover:bg-white/[0.02]"
              >
                <span class="relative mt-0.5 shrink-0">
                  <span class="flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-semibold text-zinc-900" :style="{ background: avatarColor(item.row.user) }">{{ initials(item.row.user) }}</span>
                  <span
                    class="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-white dark:ring-[#111113]"
                    :style="{ background: kindMeta(item.row).color }"
                  >
                    <component :is="kindMeta(item.row).icon" class="h-2.5 w-2.5 text-white" />
                  </span>
                </span>
                <div class="min-w-0 flex-1">
                  <p class="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                    <span class="font-medium text-zinc-900 dark:text-white">{{ who(item.row.user) }}</span>
                    {{ ' ' }}{{ sentence(item.row) }}
                    <span
                      v-if="item.count > 1"
                      class="ml-1 rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                      :title="`${item.count} times, ${timeOf(item.last)}–${timeOf(item.row.timestamp)}`"
                    >×{{ item.count }}</span>
                  </p>
                  <p v-if="changeText(item.row)" class="text-xs text-zinc-500">{{ changeText(item.row) }}</p>
                  <p v-if="item.row.reason" class="text-xs italic text-zinc-500">“{{ item.row.reason }}”</p>
                  <pre v-if="open[String(item.row.id)]" class="mt-1.5 overflow-x-auto rounded-md bg-zinc-50 p-2 font-mono text-[11px] text-zinc-600 dark:bg-zinc-900 dark:text-zinc-400">{{ detailPretty(item.row) }}</pre>
                </div>
                <div class="flex shrink-0 items-center gap-2">
                  <button
                    v-if="hasDetails(item.row)"
                    type="button"
                    class="rounded px-1.5 text-xs text-zinc-400 opacity-0 transition-opacity hover:text-zinc-900 focus:opacity-100 group-hover:opacity-100 dark:hover:text-white"
                    :class="open[String(item.row.id)] ? '!opacity-100' : ''"
                    @click="open[String(item.row.id)] = !open[String(item.row.id)]"
                  >{{ open[String(item.row.id)] ? 'Hide' : 'Details' }}</button>
                  <span class="text-xs tabular-nums text-zinc-400" :title="formatWhen(item.row.timestamp)">{{ timeOf(item.row.timestamp) }}</span>
                </div>
              </div>
            </div>
            <div v-if="more" class="text-center">
              <button type="button" class="btn-secondary" :disabled="loading" data-testid="activity-more" @click="load(true)">{{ loading ? 'Loading…' : 'Load more' }}</button>
            </div>
          </div>
        </section>
        </template>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useAuthStore } from '@/stores/auth'
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { personName } from '@/utils/tapeout-live'
import { Activity, FileText, FileWarning, Globe, LogIn, ShieldCheck, Users } from 'lucide-vue-next'
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import { fetchActivityFeed, type ActivityFeed } from '@/api/product-surfaces'
import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

type Row = ActivityFeed['items'][number]
const integrity = ref<{ ok: boolean; checked: number; broken_at?: number } | null>(null)
const authStore = useAuthStore()
const allowed = computed(() => authStore.canViewAudit)
const verifying = ref(false)

async function verify() {
  verifying.value = true
  try {
    const res = await authenticatedFetch(resolveApiUrl('/api/v1/activity/verify'))
    if (!res.ok) throw new Error((await res.json().catch(() => ({}))).detail || res.statusText)
    integrity.value = await res.json()
  } catch (e: any) {
    error.value = e?.message || 'Verification failed'
  } finally {
    verifying.value = false
  }
}

const show = (v: unknown) => (v === null || v === undefined || v === '' ? '∅' : typeof v === 'object' ? JSON.stringify(v) : String(v))

/** "status: approved → open; rule_id: M1 → M1.*" */
function changeText(row: Row) {
  const before = row.before && typeof row.before === 'object' ? row.before : {}
  const after = row.after && typeof row.after === 'object' ? row.after : {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return keys
    .filter((k) => show(before[k]) !== show(after[k]))
    .map((k) => `${k.replace(/_/g, ' ')}: ${show(before[k])} → ${show(after[k])}`)
    .join('; ')
}

const rows = ref<Row[]>([])
const counts = ref<ActivityFeed['counts'] | null>(null)
const more = ref(false)
const filtered = ref(false) // the list on screen was narrowed with "More filters"
const loading = ref(false)
const error = ref('')

const filters = reactive({
  entity: '',
  user: '',
  action: '',
  q: '',
  since: '',
  until: '',
})

function formatWhen(v?: string | null) {
  if (!v) return '—'
  try {
    return new Date(v).toLocaleString()
  } catch {
    return v
  }
}


// ── Feed presentation ──
const KINDS = [
  { key: 'all', label: 'Everything', color: '#0ea5e9', icon: Activity },
  { key: 'signoffs', label: 'Sign-offs', color: '#10b981', icon: ShieldCheck },
  { key: 'waivers', label: 'Waivers', color: '#f59e0b', icon: FileWarning },
  { key: 'specs', label: 'Specs', color: '#8b5cf6', icon: FileText },
  { key: 'people', label: 'People', color: '#d946ef', icon: Users },
] as const
type Kind = (typeof KINDS)[number]['key']
const EMPTY: Record<Kind, string> = {
  all: 'Nothing has happened yet.',
  signoffs: 'No sign-offs yet. Gate approvals and results show up here.',
  waivers: 'No waivers yet.',
  specs: 'No spec approvals or checklist changes yet.',
  people: 'No changes to people or access yet.',
}
const kind = ref<Kind>('all')
const showNoise = ref(false)
const open = reactive<Record<string, boolean>>({})
const showMore = ref(false)

function kindMeta(r: Row) {
  if (r.kind === 'hidden') return { color: '#71717a', icon: r.entity === 'auth' ? LogIn : Globe }
  return KINDS.find((x) => x.key === r.kind) || KINDS[0]
}

type FeedItem = { row: Row; count: number; last: string | null | undefined }
const grouped = computed(() => {
  const out: Array<{ day: string; items: FeedItem[]; total: number }> = []
  for (const r of rows.value) {
    const day = dayLabel(r.timestamp)
    let g = out[out.length - 1]
    if (!g || g.day !== day) {
      g = { day, items: [], total: 0 }
      out.push(g)
    }
    g.total++
    // Same person doing the same thing back to back → one row "×N"
    const prev = g.items[g.items.length - 1]
    if (prev && prev.row.user === r.user && sentence(prev.row) === sentence(r) && !changeText(r) && !r.reason) {
      prev.count++
      prev.last = r.timestamp
    } else {
      g.items.push({ row: r, count: 1, last: r.timestamp })
    }
  }
  return out
})
function dayLabel(v?: string | null) {
  if (!v) return 'Earlier'
  const d = new Date(v)
  const today = new Date()
  const y = new Date(today)
  y.setDate(today.getDate() - 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === y.toDateString()) return 'Yesterday'
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'short', year: d.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
}
function timeOf(v?: string | null) {
  if (!v) return ''
  return new Date(v).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
}
function who(u?: string | null) {
  if (!u) return 'System'
  return u.includes('@') ? personName(u) : u
}
function initials(u?: string | null) {
  const n = who(u).trim().split(/\s+/)
  return ((n[0]?.[0] || '?') + (n[1]?.[0] || '')).toUpperCase()
}
const PALETTE = ['#a7f3d0', '#bfdbfe', '#fbcfe8', '#fde68a', '#ddd6fe', '#fecaca', '#bae6fd']
function avatarColor(u?: string | null) {
  const s = u || 'system'
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
  return PALETTE[h % PALETTE.length]
}
/** "imported 2 projects and 8 specs from acme.zip" */
function importSentence(r: Row) {
  const d = (r.details ?? {}) as { file?: string; created?: Record<string, number>; removed?: Record<string, number> }
  const undo = r.action === 'undo_import'
  const parts = Object.entries((undo ? d.removed : d.created) ?? {})
    .filter(([, n]) => n > 0)
    .map(([k, n]) => `${n} ${n === 1 ? k.replace(/s$/, '') : k}`)
  const what = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0]
  const file = d.file || 'a file'
  if (undo) return `undid the import of ${file}${what ? ` (removed ${what})` : ''}`
  return what ? `imported ${what} from ${file}` : `imported ${file}`
}
/** Backend actions are mostly sentences ("Approved DRC gate"); tidy the few that are codes. */
function sentence(r: Row) {
  const a = String(r.action || '').trim()
  if (!a) return `changed ${r.entity || 'something'}${r.entity_id != null ? ` #${r.entity_id}` : ''}`
  if (r.entity === 'import') return importSentence(r)
  if (/^bulk-invited 0 people$/i.test(a)) {
    const no = (r.details as { skipped?: Array<{ email: string }> } | null)?.skipped ?? []
    return `tried to invite ${no.map((x) => x.email).slice(0, 3).join(', ') || 'people'}, but nobody could be added`
  }
  if (/^login_success$/i.test(a)) return 'signed in'
  if (/^login_fail/i.test(a)) return 'failed to sign in'
  if (/^[a-z0-9_.]+$/.test(a)) {
    const words = a.replace(/[._]/g, ' ')
    return `${words}${r.entity ? ` · ${r.entity}${r.entity_id != null ? ` #${r.entity_id}` : ''}` : ''}`
  }
  return /^[A-Z]{2}/.test(a) ? a : a.charAt(0).toLowerCase() + a.slice(1) // "DRC gate" keeps its capitals
}
function hasDetails(r: Row) {
  return !!r.details && typeof r.details === 'object' && Object.keys(r.details).length > 0
}
function detailPretty(r: Row) {
  try {
    return JSON.stringify(r.details, null, 2)
  } catch {
    return ''
  }
}

function toIsoLocal(v: string) {
  if (!v) return undefined
  const d = new Date(v)
  if (Number.isNaN(d.getTime())) return undefined
  return d.toISOString()
}

let latest = 0
/** older: add the next page below. Otherwise start again from the newest. */
async function load(older = false) {
  if (!allowed.value) return
  const mine = ++latest
  loading.value = true
  error.value = ''
  const narrow = {
    entity: filters.entity.trim(), user: filters.user.trim(), action: filters.action.trim(), q: filters.q.trim(),
    since: toIsoLocal(filters.since), until: toIsoLocal(filters.until),
  }
  try {
    const page = await fetchActivityFeed({
      ...narrow,
      kind: kind.value === 'all' ? undefined : kind.value,
      hidden: showNoise.value || undefined,
      before_id: older ? Number(rows.value[rows.value.length - 1]?.id) : undefined,
      limit: 50,
    })
    if (mine !== latest) return // a newer choice was made meanwhile
    rows.value = older ? [...rows.value, ...page.items] : page.items
    more.value = page.more
    counts.value = page.counts
    filtered.value = Object.values(narrow).some(Boolean)
  } catch (e: any) {
    if (mine !== latest) return
    error.value = e?.message || 'Failed to load activity'
    if (!older) rows.value = []
  } finally {
    if (mine === latest) loading.value = false
  }
}
watch([kind, showNoise], () => void load())

function resetFilters() {
  filters.entity = ''
  filters.user = ''
  filters.action = ''
  filters.q = ''
  filters.since = ''
  filters.until = ''
  void load()
}

onMounted(() => {
  void load()
})
</script>
