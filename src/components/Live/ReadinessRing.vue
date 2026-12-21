<template>
  <div class="relative shrink-0" :style="{ width: `${size}px`, height: `${size}px` }" :title="`Readiness ${shown}%`">
    <svg :width="size" :height="size" viewBox="0 0 64 64" class="-rotate-90" aria-hidden="true">
      <circle cx="32" cy="32" r="27" fill="none" stroke-width="6" class="stroke-zinc-200 dark:stroke-zinc-800" />
      <circle
        cx="32" cy="32" r="27" fill="none" stroke-width="6" stroke-linecap="round"
        :class="toneClass"
        :stroke-dasharray="C"
        :stroke-dashoffset="C - (C * animated) / 100"
        style="transition: stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)"
      />
    </svg>
    <span class="absolute inset-0 flex items-center justify-center font-semibold tabular-nums text-zinc-900 dark:text-white" :style="{ fontSize: `${Math.round(size * 0.24)}px` }">
      {{ shown }}<span class="text-[0.6em] font-medium text-zinc-400">%</span>
    </span>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'

const props = withDefaults(defineProps<{ value: number; size?: number }>(), { size: 64 })
const C = 2 * Math.PI * 27
const animated = ref(0)
const shown = ref(0)

function animateTo(target: number) {
  const from = shown.value
  const start = performance.now()
  animated.value = target
  const step = (t: number) => {
    const k = Math.min(1, (t - start) / 900)
    const e = 1 - Math.pow(1 - k, 3)
    shown.value = Math.round(from + (target - from) * e)
    if (k < 1) requestAnimationFrame(step)
  }
  requestAnimationFrame(step)
}

onMounted(() => animateTo(Math.max(0, Math.min(100, props.value || 0))))
watch(() => props.value, (v) => animateTo(Math.max(0, Math.min(100, v || 0))))

const toneClass = computed(() => {
  const v = props.value || 0
  if (v >= 90) return 'stroke-emerald-500'
  if (v >= 50) return 'stroke-amber-500'
  return 'stroke-red-500'
})
</script>
