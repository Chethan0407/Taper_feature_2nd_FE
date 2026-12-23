<template>
  <div class="app-page min-h-screen">
    <Sidebar />
    <div class="lg:ml-64">
      <Header />
      <main class="p-4 sm:p-6 lg:p-8">
        <div class="max-w-4xl">
          <router-link to="/specs" class="text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white">← Specifications</router-link>
          <p v-if="loading" class="mt-6 text-sm text-zinc-500">Loading…</p>
          <div v-else-if="error" class="surface-card mt-6 rounded-xl p-6">
            <h1 class="text-lg font-semibold text-zinc-900 dark:text-white">Couldn't open this spec</h1>
            <p class="mt-1 text-sm text-zinc-500">{{ error }}</p>
          </div>
          <template v-else-if="spec">
            <div class="mt-3 flex flex-wrap items-center gap-3">
              <h1 class="break-words text-2xl font-semibold text-zinc-900 dark:text-white">{{ spec.name || spec.file_name }}</h1>
              <span v-if="spec.version" class="text-sm text-zinc-500">v{{ spec.version }}</span>
              <span :class="statusBadgeClass(spec.status)">{{ spec.status }}</span>
              <button type="button" class="btn-secondary ml-auto" @click="store.downloadSpecification(spec.id)">Download</button>
            </div>
            <p v-if="spec.description" class="mt-3 whitespace-pre-line text-sm text-zinc-600 dark:text-zinc-300">{{ spec.description }}</p>
            <dl class="surface-card mt-6 rounded-xl grid gap-5 p-6 text-sm sm:grid-cols-2">
              <div v-for="[label, value] in facts" :key="label">
                <dt class="text-xs text-zinc-500">{{ label }}</dt>
                <dd class="mt-0.5 break-words text-zinc-900 dark:text-zinc-100">{{ value }}</dd>
              </div>
            </dl>
            <div id="comments" class="surface-card mt-6 rounded-xl scroll-mt-24 p-6">
              <h2 class="mb-4 text-base font-semibold text-zinc-900 dark:text-white">Comments</h2>
              <CommentThread :id="spec.id" type="spec" @count.once="showComments" />
            </div>
          </template>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Header from '@/components/Layout/Header.vue'
import Sidebar from '@/components/Layout/Sidebar.vue'
import CommentThread from '@/components/Comments/CommentThread.vue'
import { useSpecificationsStore } from '@/stores/specifications'
import { authenticatedFetch } from '@/utils/auth-requests'
import { oldSystemHistory } from '@/utils/spec-history'
import { statusBadgeClass } from '@/utils/status-badge'

const route = useRoute()
const store = useSpecificationsStore()
const spec = ref<any>(null)
const loading = ref(true)
const error = ref('')

/** Links from alerts end in #comments: go straight to the conversation. */
async function showComments() {
  if (route.hash !== '#comments') return
  await nextTick()
  document.getElementById('comments')?.scrollIntoView({ block: 'start' })
}

const facts = computed<[string, string][]>(() => {
  const s = spec.value
  const rows: [string, string | undefined][] = [
    ['Uploaded by', s.uploaded_by],
    ['Uploaded on', new Date(s.uploaded_on).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })],
    ['Reviewer', s.assigned_to || 'Not assigned'],
    ['File', s.file_name],
    ['Approved by', s.approved_by],
    ['Rejected by', s.rejected_by],
    ['Before TapeOutOps', oldSystemHistory(s)],
    ['Platform', s.platform],
    ['EDA tool', s.eda_tool],
    ['Type', s.type],
  ]
  return rows.filter((r): r is [string, string] => !!r[1])
})

async function load(id: string) {
  loading.value = true
  error.value = ''
  spec.value = null
  try {
    const res = await authenticatedFetch(`/api/v1/specifications/${encodeURIComponent(id)}`)
    if (!res.ok) throw new Error(res.status === 403 ? "You don't have access to this spec." : 'It may have been deleted, or the link is old.')
    spec.value = await res.json()
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'Please try again.'
  } finally {
    loading.value = false
  }
}
watch(() => route.params.id, (id) => id && void load(String(id)), { immediate: true })
</script>
