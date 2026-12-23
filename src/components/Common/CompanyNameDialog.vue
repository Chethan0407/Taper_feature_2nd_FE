<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" @mousedown.self="close(false)" @keydown.esc="close(false)">
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="company-name-title"
        class="w-full max-w-md rounded-xl border border-zinc-200 bg-white p-6 shadow-xl dark:border-zinc-800 dark:bg-zinc-900"
        data-testid="company-name-dialog"
        @submit.prevent="save"
      >
        <h2 id="company-name-title" class="text-lg font-semibold text-zinc-900 dark:text-white">What is your company called?</h2>
        <p class="mt-1 text-sm text-zinc-500">Your projects and team belong to it. You are asked only once, and can change the name later.</p>
        <label for="company-name" class="mb-1.5 mt-5 block text-sm font-medium text-zinc-700 dark:text-zinc-300">Company name</label>
        <input id="company-name" ref="input" v-model="name" type="text" maxlength="120" autocomplete="organization" class="input-field w-full" required />
        <p v-if="error" role="alert" class="mt-2 text-sm text-red-600 dark:text-red-400">{{ error }}</p>
        <div class="mt-6 flex justify-end gap-2">
          <button type="button" class="btn-secondary" @click="close(false)">Cancel</button>
          <button type="submit" class="btn-primary" :disabled="saving || !name.trim()">{{ saving ? 'Saving…' : 'Continue' }}</button>
        </div>
      </form>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useBrandingStore } from '@/stores/branding'
import { useCompaniesStore } from '@/stores/companies'
import { companyPrompt } from '@/utils/ensure-company'

const name = ref('')
const saving = ref(false)
const error = ref('')
const input = ref<HTMLInputElement | null>(null)

const close = (created: boolean) => {
  if (created || !saving.value) companyPrompt.value?.(created)
}

async function save() {
  if (saving.value || !name.value.trim()) return
  saving.value = true
  error.value = ''
  try {
    await useCompaniesStore().createCompany({ name: name.value.trim() })
    void useBrandingStore().fetchBranding() // the menu shows the new name
    close(true)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'The company could not be saved. Please try again.'
  } finally {
    saving.value = false
  }
}
onMounted(() => input.value?.focus())
// Leaving the page answers the question with "no".
onBeforeUnmount(() => companyPrompt.value?.(false))
</script>
