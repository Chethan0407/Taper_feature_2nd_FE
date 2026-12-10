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
    <defs>
      <linearGradient :id="ids.pin" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#fbe3a1" /><stop offset=".5" stop-color="#d9a842" /><stop offset="1" stop-color="#9c6d1e" />
      </linearGradient>
      <linearGradient :id="ids.body" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#3a3d45" /><stop offset="1" stop-color="#121317" />
      </linearGradient>
      <linearGradient :id="ids.die" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#5eead4" /><stop offset=".45" stop-color="#10b981" /><stop offset="1" stop-color="#047857" />
      </linearGradient>
      <linearGradient :id="ids.shine" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#fff" stop-opacity=".35" /><stop offset=".5" stop-color="#fff" stop-opacity="0" />
      </linearGradient>
    </defs>
    <g :fill="`url(#${ids.pin})`">
      <template v-for="p in PINS" :key="p">
        <rect :x="p" y="4" width="4" height="9" rx="1" />
        <rect :x="p" y="51" width="4" height="9" rx="1" />
        <rect x="4" :y="p" width="9" height="4" rx="1" />
        <rect x="51" :y="p" width="9" height="4" rx="1" />
      </template>
    </g>
    <rect x="11" y="11" width="42" height="42" rx="6" :fill="`url(#${ids.body})`" />
    <rect x="11.5" y="11.5" width="41" height="41" rx="5.5" fill="none" stroke="#fff" stroke-opacity=".14" />
    <circle cx="16.5" cy="16.5" r="1.6" fill="#5b606b" />
    <rect x="20" y="20" width="24" height="24" rx="3.5" :fill="`url(#${ids.die})`" />
    <rect x="20" y="20" width="24" height="24" rx="3.5" :fill="`url(#${ids.shine})`" />
    <path
      d="M25.5 32.5l4.5 4.5 8.5-9.5"
      fill="none"
      stroke="#fff"
      stroke-width="3.4"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </svg>
</template>

<script setup lang="ts">
// TapeOutOps mark: a chip package (gold pins, graphite body) with an emerald die carrying a sign-off check.
withDefaults(defineProps<{ size?: number | string }>(), { size: 36 })

const PINS = [18, 26, 34, 42]
const uid = Math.random().toString(36).slice(2, 8)
const ids = { pin: `tp-pin-${uid}`, body: `tp-body-${uid}`, die: `tp-die-${uid}`, shine: `tp-shine-${uid}` }
</script>
