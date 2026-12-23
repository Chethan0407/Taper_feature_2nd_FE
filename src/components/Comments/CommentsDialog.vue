<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" @mousedown.self="$emit('close')">
      <div
        ref="panel"
        role="dialog"
        aria-modal="true"
        :aria-label="`Comments on ${title}`"
        tabindex="-1"
        class="flex max-h-[85vh] w-full max-w-xl flex-col rounded-t-xl border border-zinc-200 bg-white shadow-xl outline-none dark:border-zinc-800 dark:bg-zinc-900 sm:rounded-xl"
        data-testid="comments-dialog"
        @keydown.esc="$emit('close')"
      >
        <header class="flex items-start gap-3 border-b border-zinc-200 px-5 py-4 dark:border-zinc-800">
          <div class="min-w-0 flex-1">
            <h2 class="text-base font-semibold text-zinc-900 dark:text-white">Comments</h2>
            <p class="truncate text-sm text-zinc-500">{{ title }}</p>
          </div>
          <button type="button" class="rounded-md p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white" aria-label="Close" @click="$emit('close')">
            <svg class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="overflow-y-auto p-5">
          <CommentThread :id="id" :type="type" @count="$emit('count', $event)" />
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import CommentThread from './CommentThread.vue'
import type { CommentTarget } from '@/utils/comments-api'

defineProps<{ type: CommentTarget; id: string | number; title: string }>()
defineEmits<{ close: []; count: [n: number] }>()

const panel = ref<HTMLElement | null>(null)
const before = document.activeElement as HTMLElement | null
onMounted(() => panel.value?.focus())
onBeforeUnmount(() => before?.focus?.())
</script>
