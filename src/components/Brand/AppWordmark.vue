<template>
  <span
    class="font-display font-semibold tracking-tight"
    :class="onDark ? 'text-white' : 'text-zinc-900 dark:text-white'"
  >TapeOut<span class="text-emerald-500">Ops</span></span>
</template>

<script setup lang="ts">
// Solid two-tone wordmark: "TapeOut" in ink/white, "Ops" in the logo's emerald.
withDefaults(defineProps<{ onDark?: boolean }>(), { onDark: false })
</script>
