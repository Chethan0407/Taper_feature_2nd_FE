<template>
  <section
    v-if="canTransfer"
    id="data"
    class="settings-card scroll-mt-8"
    data-testid="settings-export-section"
  >
    <div class="settings-card-body !gap-10">
      <div>
        <h2 class="module-section-title text-lg">Move your data in</h2>
        <p class="mb-4 mt-1 text-sm text-slate-500 dark:text-gray-400">
          Bring your existing projects, spec files, checklists and vendors. Records already here are never changed.
        </p>
        <MoveDataIn />
      </div>

      <div class="border-t border-slate-200 pt-8 dark:border-white/10">
        <h2 class="module-section-title text-lg">Export</h2>
        <p class="mt-1 text-sm text-slate-500 dark:text-gray-400">
          Take a copy of your records at any time. The ZIP includes your spec files. Sign-off evidence files and NDAs are not included.
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" class="btn-primary" data-testid="download-complete-zip" :disabled="busy" @click="runComplete('zip')">
            {{ busy ? 'Downloading…' : 'Download records and specs (ZIP)' }}
          </button>
          <button type="button" class="btn-secondary" data-testid="download-complete-json" :disabled="busy" @click="runComplete('json')">
            Records only (JSON)
          </button>
          <AdminExportsMenu />
        </div>
        <p v-if="busy" class="mt-3 text-sm text-slate-500 dark:text-gray-400" role="status">Many spec files can take a few minutes. Keep this page open.</p>
        <p v-if="error" class="mt-3 text-sm text-red-600 dark:text-red-400" role="alert" data-testid="data-transfer-error">{{ error }}</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAuthStore } from '@/stores/auth'
import AdminExportsMenu from '@/components/Common/AdminExportsMenu.vue'
import MoveDataIn from '@/components/Common/MoveDataIn.vue'
import { downloadCompleteExport } from '@/utils/exports-api'

const authStore = useAuthStore()
const authReady = ref(false)
const canTransfer = computed(() => authReady.value && authStore.canManageDataTransfer === true)
const busy = ref(false)
const error = ref('')

async function runComplete(format: 'json' | 'zip') {
  busy.value = true
  error.value = ''
  try {
    await downloadCompleteExport(format)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'The export failed. Please try again.'
  } finally {
    busy.value = false
  }
}

onMounted(async () => {
  try {
    if (authStore.token && !authStore.user) await authStore.checkAuth()
  } finally {
    authReady.value = true
  }
})
</script>
