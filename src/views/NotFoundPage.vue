<template>
  <div class="app-page flex min-h-screen items-center justify-center px-4">
    <div class="glass-effect w-full max-w-md rounded-2xl p-8 text-center">
      <p class="text-sm font-semibold uppercase tracking-wider text-neon-blue">404</p>
      <h1 class="mt-2 text-2xl font-bold text-slate-900 dark:text-white">Page not found</h1>
      <p class="mt-2 text-slate-600 dark:text-gray-400">
        TapeOutOps couldn't find <span class="break-all font-mono text-sm">{{ route.fullPath }}</span>.
        It may have moved, or the link may be wrong.
      </p>
      <div class="mt-6 flex flex-wrap items-center justify-center gap-3">
        <router-link :to="homePath" class="btn-primary">
          {{ isSignedIn ? 'Go to dashboard' : 'Go to home' }}
        </router-link>
        <button type="button" class="btn-secondary" @click="goBack">Go back</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/auth'

const route = useRoute()
const router = useRouter()
const authStore = useAuthStore()

const isSignedIn = computed(() => {
  const t = authStore.token
  return !!t && t !== 'undefined' && t !== 'null' && t.trim() !== ''
})

const homePath = computed(() => (isSignedIn.value ? '/dashboard' : '/'))

function goBack() {
  if (window.history.length > 1) router.back()
  else void router.push(homePath.value)
}
</script>
