<template>
  <section data-testid="vendor-performance" class="module-panel p-6">
    <div class="mb-5 flex items-start justify-between gap-3">
      <div>
        <h2 class="module-section-title">Vendor performance</h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-gray-400">
          NDAs, shared specs and recent activity. Layout files stay in your EDA vault.
        </p>
      </div>
      <button
        type="button"
        class="shrink-0 text-sm font-medium text-neon-blue hover:underline disabled:opacity-50"
        :disabled="loading"
        @click="load"
      >
        {{ loading && rows.length ? 'Refreshing…' : 'Refresh' }}
      </button>
    </div>

    <p v-if="error" class="mb-3 text-sm text-amber-700 dark:text-amber-300">
      {{ error }}
      <button type="button" class="ml-2 font-medium text-neon-blue hover:underline" @click="load">Try again</button>
    </p>

    <div v-if="loading && !rows.length" class="py-8 text-center text-sm text-slate-400 dark:text-gray-400">
      Loading performance…
    </div>
    <div
      v-else-if="!rows.length"
      class="rounded-xl border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-dark-600 dark:text-gray-400"
    >
      Add a vendor to see NDAs and activity here.
    </div>
    <div v-else :class="{ 'opacity-80': loading }">
      <div class="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div
          v-for="tile in tiles"
          :key="tile.label"
          class="stat-tile !text-left rounded-xl border border-slate-200 px-4 py-3 dark:border-dark-700"
          :style="{ '--accent': tile.accent }"
        >
          <p class="text-xs font-medium text-slate-500 dark:text-gray-400">{{ tile.label }}</p>
          <p class="mt-1 font-display text-2xl font-bold" :class="tile.text">{{ tile.value }}</p>
        </div>
      </div>

      <!-- Fixed layout: a long vendor name is cut with "…" and never pushes the other columns away -->
      <table class="w-full table-fixed text-left text-sm text-slate-800 dark:text-gray-200">
        <thead>
          <tr>
            <th class="py-2 pr-4 font-medium">Vendor</th>
            <th class="w-28 py-2 pr-2 font-medium sm:w-36">NDA</th>
            <th class="hidden w-20 py-2 pr-4 font-medium md:table-cell">Specs</th>
            <th class="hidden w-32 py-2 pr-4 font-medium lg:table-cell">Acknowledged</th>
            <th class="hidden w-40 py-2 font-medium sm:table-cell">Last activity</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="String(row.vendor_id)">
            <td class="py-3 pr-4">
              <div class="flex min-w-0 items-center gap-3" :style="{ '--accent': vendorAccent(row.type) }">
                <span class="tone-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sm font-semibold">
                  {{ (row.name || 'V').charAt(0).toUpperCase() }}
                </span>
                <div class="min-w-0">
                  <p class="truncate font-medium text-slate-900 dark:text-white" :title="row.name">{{ row.name }}</p>
                  <p class="truncate text-xs text-slate-500 dark:text-gray-400">
                    {{ typeLabel(row.type) }}<template v-if="row.status && row.status !== 'active'"> · {{ row.status }}</template>
                  </p>
                </div>
              </div>
            </td>
            <td class="py-3 pr-2">
              <span class="whitespace-nowrap" :class="nda(row).class" :title="nda(row).title">{{ nda(row).label }}</span>
            </td>
            <td class="hidden py-3 pr-4 tabular-nums md:table-cell" :class="count(row.linked_specifications, 'text-sky-700 dark:text-sky-300')">
              {{ row.linked_specifications ?? 0 }}
            </td>
            <td class="hidden py-3 pr-4 tabular-nums lg:table-cell" :class="count(row.acknowledgements, 'text-emerald-700 dark:text-emerald-400')">
              {{ row.acknowledgements ?? 0 }}
            </td>
            <td class="hidden whitespace-nowrap py-3 sm:table-cell" :title="fullDate(row.last_activity_at)">
              <span class="inline-flex items-center gap-2">
                <span class="h-2 w-2 shrink-0 rounded-full" :class="activityDot(row)" aria-hidden="true" />
                {{ ago(row.last_activity_at) }}
              </span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { fetchVendorPerformance, type VendorPerformanceRow } from '@/api/product-surfaces'
import { isAbortError } from '@/utils/request-coordinator'
import { statusBadgeClass } from '@/utils/status-badge'
import { vendorAccent } from '@/utils/vendor-accent'

const LIMIT = 50
const DAY = 24 * 60 * 60 * 1000

const rows = ref<VendorPerformanceRow[]>([])
const loading = ref(false)
const error = ref('')

const ndaStatus = (row: VendorPerformanceRow) => String(row.nda_scope?.status || 'none').toLowerCase()

function daysSince(v?: string | null): number | null {
  const ms = v ? Date.now() - new Date(v).getTime() : NaN
  return Number.isNaN(ms) ? null : Math.max(0, ms / DAY)
}

const activeThisWeek = (row: VendorPerformanceRow) => {
  const days = daysSince(row.last_activity_at)
  return days !== null && days <= 7
}

const tiles = computed(() => {
  const all = rows.value
  const withoutNda = all.filter((r) => ndaStatus(r) !== 'active').length
  return [
    { label: 'Vendors', value: all.length >= LIMIT ? `${LIMIT}+` : all.length, accent: '#0ea5e9', text: 'text-sky-700 dark:text-sky-300' },
    { label: 'Active this week', value: all.filter(activeThisWeek).length, accent: '#10b981', text: 'text-emerald-700 dark:text-emerald-400' },
    { label: 'NDA needed', value: withoutNda, accent: '#f59e0b', text: withoutNda ? 'text-amber-700 dark:text-amber-300' : 'text-slate-500' },
    { label: 'Specs shared', value: all.reduce((sum, r) => sum + (r.linked_specifications ?? 0), 0), accent: '#8b5cf6', text: 'text-violet-700 dark:text-violet-300' },
  ]
})

function typeLabel(type?: string) {
  return type ? type.charAt(0).toUpperCase() + type.slice(1) : 'Vendor'
}

function nda(row: VendorPerformanceRow) {
  const status = ndaStatus(row)
  if (status === 'active') {
    const until = row.nda_scope?.expires_at
    return { label: 'On file', class: statusBadgeClass('active'), title: until ? `Valid until ${new Date(until).toLocaleDateString()}` : 'NDA on file' }
  }
  if (status === 'expired') return { label: 'Expired', class: statusBadgeClass('rejected'), title: 'Upload a new NDA to share specs' }
  return { label: 'Needed', class: statusBadgeClass('pending'), title: 'Specs can be shared once an NDA is on file' }
}

const count = (n: number | undefined, tone: string) => (n ? `font-semibold ${tone}` : 'text-slate-500 dark:text-gray-500')

function activityDot(row: VendorPerformanceRow) {
  const days = daysSince(row.last_activity_at)
  if (days === null) return 'bg-slate-300 dark:bg-dark-600'
  if (days <= 7) return 'bg-emerald-500'
  return days <= 30 ? 'bg-amber-500' : 'bg-slate-400 dark:bg-dark-500'
}

function ago(v?: string | null) {
  const days = daysSince(v)
  if (days === null) return 'No activity yet'
  if (days < 1 / 24) return 'Just now'
  if (days < 1) return `${Math.floor(days * 24)}h ago`
  if (days < 2) return 'Yesterday'
  if (days < 31) return `${Math.floor(days)} days ago`
  return new Date(v as string).toLocaleDateString()
}

const fullDate = (v?: string | null) => (v ? new Date(v).toLocaleString() : '')

async function load() {
  loading.value = true
  error.value = ''
  try {
    const data = await fetchVendorPerformance(LIMIT)
    rows.value = Array.isArray(data.vendors) ? data.vendors : []
  } catch (e: any) {
    if (isAbortError(e)) return
    error.value = e?.message || 'Failed to load vendor performance'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  void load()
})
</script>
