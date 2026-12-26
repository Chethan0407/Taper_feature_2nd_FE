<template>
  <div class="min-h-screen app-page">
    <Sidebar />

    <div class="lg:ml-64">
      <Header />

      <main class="p-4 sm:p-6 lg:p-8">
        <router-link to="/companies" class="page-subtitle hover:underline">← Companies</router-link>
        <p v-if="loading" class="page-subtitle mt-4">Loading...</p>
        <p v-else-if="error" class="mt-4 text-red-600 dark:text-red-400">{{ error }}</p>
        <div v-else-if="company" class="mt-3 page-enter">
          <div class="flex flex-wrap items-center gap-3">
            <h1 class="page-title-gradient">{{ company.name }}</h1>
            <span :class="getStatusClass(company.status)">{{ company.status }}</span>
          </div>
          <p v-if="company.description" class="page-subtitle mt-1">{{ company.description }}</p>
          <div class="module-panel mt-6 grid max-w-3xl gap-4 p-6 sm:grid-cols-2">
            <div>
              <p class="page-subtitle">Created by</p>
              <p class="mt-1 break-words">{{ company.created_by || '—' }}</p>
            </div>
            <div>
              <p class="page-subtitle">Created on</p>
              <p class="mt-1">{{ createdOn }}</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import Header from '@/components/Layout/Header.vue'
import Sidebar from '@/components/Layout/Sidebar.vue'
import { useAuthStore } from '@/stores/auth'
import { statusBadgeClass } from '@/utils/status-badge'

const route = useRoute()
const authStore = useAuthStore()
const company = ref<any>(null)
const loading = ref(true)
const error = ref('')
const createdOn = computed(() =>
  company.value?.created_at
    ? new Date(company.value.created_at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
    : '—',
)

function getStatusClass(status: string) {
  return statusBadgeClass(status)
}

async function load() {
  loading.value = true
  error.value = ''
  try {
    const res = await fetch(`/api/v1/companies/${route.params.id}`, {
      headers: authStore.token ? { 'Authorization': `Bearer ${authStore.token}` } : undefined
    })
    if (!res.ok) throw new Error(res.status === 403 || res.status === 404 ? 'Company not found, or you do not have access to it.' : 'The company did not load. Refresh the page to try again.')
    company.value = await res.json()
  } catch (e: any) {
    error.value = e.message || 'Failed to load company'
  } finally {
    loading.value = false
  }
}

watch(() => route.params.id, (id) => id && void load(), { immediate: true })
</script> 