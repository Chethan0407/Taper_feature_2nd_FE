import { ref } from 'vue'

/**
 * Shared open/closed state for the mobile sidebar drawer.
 * On lg+ screens the sidebar is always visible and this flag is ignored.
 */
export const sidebarOpen = ref(false)

export function toggleSidebar() {
  sidebarOpen.value = !sidebarOpen.value
}

export function closeSidebar() {
  sidebarOpen.value = false
}
