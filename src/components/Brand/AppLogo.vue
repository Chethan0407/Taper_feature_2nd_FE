<template>
  <svg
    :width="size"
    :height="size"
    viewBox="0 0 64 64"
    xmlns="http://www.w3.org/2000/svg"
    role="img"
    aria-label="TapeOutOps"
    class="shrink-0"
  >
    <rect x="6" y="20" width="36" height="36" rx="6" fill="none" stroke="#10b981" stroke-width="3" stroke-opacity=".4" />
    <rect x="14" y="13" width="36" height="36" rx="6" fill="none" stroke="#10b981" stroke-width="3" stroke-opacity=".7" />
    <rect x="22" y="6" width="36" height="36" rx="6" fill="#10b981" />
    <path
      d="M31 24.5l5.5 5.5 11-12"
      fill="none"
      stroke="#fff"
      stroke-width="4.5"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script setup lang="ts">
// TapeOutOps mark: stacked mask layers, the top layer signed off.
// Flat and single-colour (emerald), so it reads on light and dark backgrounds alike.
withDefaults(defineProps<{ size?: number | string }>(), { size: 36 })
</script>
