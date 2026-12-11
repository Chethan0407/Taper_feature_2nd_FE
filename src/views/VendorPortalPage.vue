<template>
  <div class="mx-auto max-w-4xl space-y-6 p-6">
    <div>
      <h1 class="text-2xl font-semibold text-slate-900 dark:text-white">Shared with you</h1>
      <p v-if="me" class="text-sm text-slate-500 dark:text-gray-400">
        {{ me.vendor.name }} · guest access from {{ me.company_domain }}
      </p>
    </div>

    <p v-if="error" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
      {{ error }}
    </p>
    <p v-else-if="me && !me.nda_active" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
      Your NDA with this company isn't active, so nothing is shared right now.
    </p>

    <p v-if="loading" class="text-sm text-slate-500">Loading…</p>
    <p v-else-if="!specs.length && !error" class="text-sm text-slate-500">Nothing has been shared with you yet.</p>
    <ul v-else class="divide-y divide-slate-200 rounded-xl border border-slate-200 dark:divide-dark-700 dark:border-dark-600">
      <li v-for="s in specs" :key="s.id" class="flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p class="font-medium text-slate-900 dark:text-white">{{ s.name || s.file_name }}</p>
          <p class="text-xs text-slate-500">{{ s.file_name }} · {{ s.status }}</p>
        </div>
        <div class="flex gap-2">
          <button type="button" class="btn-secondary px-3 py-1.5 text-xs" @click="download(s)">Download</button>
          <span v-if="s.acknowledged" class="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">Acknowledged</span>
          <button v-else type="button" class="btn-primary px-3 py-1.5 text-xs" @click="acknowledge(s)">Acknowledge</button>
        </div>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { resolveApiUrl } from '@/config/api'
import { authenticatedFetch } from '@/utils/auth-requests'

type Spec = { id: string; name?: string; file_name: string; status: string; acknowledged: boolean }
type Me = { email: string; vendor: { id: number; name: string }; company_domain: string; nda_active: boolean }

const me = ref<Me | null>(null)
const specs = ref<Spec[]>([])
const loading = ref(true)
const error = ref('')

async function api(path: string, init?: RequestInit) {
  const res = await authenticatedFetch(resolveApiUrl(`/api/v1/vendor-portal${path}`), init)
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    throw new Error(body.detail || res.statusText)
  }
  return res
}

async function load() {
  try {
    me.value = await (await api('/me')).json()
    specs.value = await (await api('/specs')).json()
  } catch (e: any) {
    error.value = e?.message || 'Could not load what is shared with you'
  } finally {
    loading.value = false
  }
}

async function download(s: Spec) {
  try {
    const blob = await (await api(`/specs/${s.id}/download`)).blob()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = s.file_name
    a.click()
    URL.revokeObjectURL(a.href)
  } catch (e: any) {
    error.value = e?.message || 'Download failed'
  }
}

async function acknowledge(s: Spec) {
  try {
    await api(`/specs/${s.id}/acknowledge`, { method: 'POST' })
    s.acknowledged = true
  } catch (e: any) {
    error.value = e?.message || 'Acknowledge failed'
  }
}

onMounted(load)
</script>
