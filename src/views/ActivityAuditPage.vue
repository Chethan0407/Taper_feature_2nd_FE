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
          <div class="flex items-center gap-2">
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

        <!-- Quick filters -->
        <div class="mb-2 flex flex-wrap items-center gap-2">
          <div class="flex overflow-hidden rounded-md border border-zinc-200 text-sm dark:border-zinc-800" role="tablist">
            <button
              v-for="k in KINDS"
              :key="k.key"
              type="button"
              role="tab"
              class="px-3 py-1.5 transition-colors"
              :class="kind === k.key ? 'bg-zinc-100 text-zinc-900 dark:bg-zinc-800 dark:text-white' : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-200'"
              :aria-selected="kind === k.key"
              @click="kind = k.key"
            >{{ k.label }}</button>
          </div>
          <label class="ml-auto flex cursor-pointer items-center gap-2 text-sm text-zinc-500">
            <input v-model="showLogins" type="checkbox" class="rounded border-zinc-300 dark:border-zinc-700" />
            Show sign-ins
          </label>
          <button type="button" class="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white" @click="showMore = !showMore">
            {{ showMore ? 'Fewer filters' : 'More filters' }}
          </button>
        </div>

        <form v-if="showMore" class="mb-4 mt-3 grid gap-3 rounded-xl border border-zinc-200 p-4 dark:border-zinc-800 sm:grid-cols-2 lg:grid-cols-3" @submit.prevent="load">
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
          <div v-if="loading && !rows.length" class="space-y-3">
            <div v-for="i in 6" :key="i" class="flex animate-pulse items-center gap-3 py-2">
              <div class="h-7 w-7 rounded-full bg-zinc-200 dark:bg-zinc-800" />
              <div class="h-3 flex-1 rounded bg-zinc-200 dark:bg-zinc-800" />
            </div>
          </div>
          <div v-else-if="!visible.length" class="rounded-xl border border-dashed border-zinc-300 py-12 text-center text-sm text-zinc-500 dark:border-zinc-800">
            {{ rows.length ? 'Nothing of this kind yet.' : 'No activity matches these filters.' }}
            <button v-if="rows.length && !showLogins && hiddenLogins" type="button" class="ml-1 text-zinc-900 underline dark:text-white" @click="showLogins = true">Show {{ hiddenLogins }} sign-ins</button>
          </div>
          <div v-else>
            <div v-for="group in grouped" :key="group.day">
              <p class="pb-1 pt-5 text-xs text-zinc-500 first:pt-0">{{ group.day }}</p>
              <div
                v-for="row in group.rows"
                :key="String(row.id)"
                class="group flex gap-3 border-b border-zinc-100 py-3 last:border-0 dark:border-zinc-800/70"
              >
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold text-zinc-900" :style="{ background: avatarColor(row.user) }">{{ initials(row.user) }}</span>
                <div class="min-w-0 flex-1">
                  <p class="text-sm text-zinc-600 dark:text-zinc-400">
                    <span class="font-medium text-zinc-900 dark:text-white">{{ who(row.user) }}</span>
                    {{ ' ' }}{{ sentence(row) }}
                  </p>
                  <p v-if="changeText(row)" class="mt-0.5 text-xs text-zinc-500">{{ changeText(row) }}</p>
                  <p v-if="(row as any).reason" class="mt-0.5 text-xs italic text-zinc-500">“{{ (row as any).reason }}”</p>
                  <details v-if="hasDetails(row)" class="mt-1 text-xs text-zinc-500">
                    <summary class="cursor-pointer select-none opacity-0 transition-opacity hover:text-zinc-900 group-hover:opacity-100 dark:hover:text-white">Details</summary>
                    <pre class="mt-1 overflow-x-auto rounded-md bg-zinc-50 p-2 font-mono text-[11px] dark:bg-zinc-900">{{ detailPretty(row) }}</pre>
                  </details>
                </div>
                <span class="shrink-0 text-xs tabular-nums text-zinc-400" :title="formatWhen(row.timestamp)">{{ timeOf(row.timestamp) }}</span>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { personName } from '@/utils/tapeout-live'
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import { fetchActivity, type ActivityLogRow } from '@/api/product-surfaces'
import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

type Row = ActivityLogRow & { before?: Record<string, unknown> | null; after?: Record<string, unknown> | null; reason?: string | null }
const integrity = ref<{ ok: boolean; checked: number; broken_at?: number } | null>(null)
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
function changeText(r: ActivityLogRow) {
  const row = r as Row
  const before = row.before && typeof row.before === 'object' ? row.before : {}
  const after = row.after && typeof row.after === 'object' ? row.after : {}
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return keys
    .filter((k) => show(before[k]) !== show(after[k]))
    .map((k) => `${k.replace(/_/g, ' ')}: ${show(before[k])} → ${show(after[k])}`)
    .join('; ')
}

const rows = ref<ActivityLogRow[]>([])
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

function detailText(row: ActivityLogRow) {
  if (!row.details || typeof row.details !== 'object') return '—'
  try {
    return JSON.stringify(row.details)
  } catch {
    return '—'
  }
}

// ── Feed presentation ──
const KINDS = [
  { key: 'all', label: 'Everything' },
  { key: 'signoffs', label: 'Sign-offs' },
  { key: 'waivers', label: 'Waivers' },
  { key: 'specs', label: 'Specs' },
  { key: 'people', label: 'People' },
] as const
type Kind = (typeof KINDS)[number]['key']
const kind = ref<Kind>('all')
const showLogins = ref(false)
const showMore = ref(false)

const isLogin = (r: ActivityLogRow) => /login|logout|sign.?in|session/i.test(`${r.action || ''}`) || r.entity === 'auth'
function kindOf(r: ActivityLogRow): Kind {
  const t = `${r.action || ''} ${r.entity || ''}`
  if (/waiver/i.test(t)) return 'waivers'
  if (/gate|sign.?off|freeze|ci hook/i.test(t)) return 'signoffs'
  if (/spec|lint|checklist|requirement/i.test(t)) return 'specs'
  if (/user|member|invite|role|mfa|access|auth|company/i.test(t)) return 'people'
  return 'all'
}
const hiddenLogins = computed(() => rows.value.filter(isLogin).length)
const visible = computed(() =>
  rows.value.filter((r) => (showLogins.value || !isLogin(r)) && (kind.value === 'all' || kindOf(r) === kind.value)),
)
const grouped = computed(() => {
  const out: Array<{ day: string; rows: ActivityLogRow[] }> = []
  for (const r of visible.value) {
    const day = dayLabel(r.timestamp)
    const last = out[out.length - 1]
    if (last && last.day === day) last.rows.push(r)
    else out.push({ day, rows: [r] })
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
/** Backend actions are mostly sentences ("Approved DRC gate"); tidy the few that are codes. */
function sentence(r: ActivityLogRow) {
  const a = String(r.action || '').trim()
  if (!a) return `changed ${r.entity || 'something'}${r.entity_id != null ? ` #${r.entity_id}` : ''}`
  if (/^login_success$/i.test(a)) return 'signed in'
  if (/^login_fail/i.test(a)) return 'failed to sign in'
  if (/^[a-z0-9_.]+$/.test(a)) {
    const words = a.replace(/[._]/g, ' ')
    return `${words}${r.entity ? ` · ${r.entity}${r.entity_id != null ? ` #${r.entity_id}` : ''}` : ''}`
  }
  return a.charAt(0).toLowerCase() + a.slice(1)
}
function hasDetails(r: ActivityLogRow) {
  return !!r.details && typeof r.details === 'object' && Object.keys(r.details).length > 0
}
function detailPretty(r: ActivityLogRow) {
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

async function load() {
  loading.value = true
  error.value = ''
  try {
    rows.value = await fetchActivity({
      entity: filters.entity || undefined,
      user: filters.user || undefined,
      action: filters.action || undefined,
      q: filters.q || undefined,
      since: toIsoLocal(filters.since),
      until: toIsoLocal(filters.until),
      limit: 100,
    })
  } catch (e: any) {
    error.value = e?.message || 'Failed to load activity'
    rows.value = []
  } finally {
    loading.value = false
  }
}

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
