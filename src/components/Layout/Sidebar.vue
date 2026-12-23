<template>
  <!-- Mobile backdrop (drawer open) -->
  <div
    v-if="sidebarOpen"
    class="fixed inset-0 z-30 bg-black/50 backdrop-blur-sm lg:hidden"
    aria-hidden="true"
    @click="closeSidebar"
  />
  <div
    class="fixed left-0 top-0 z-40 flex h-full w-64 flex-col border-r border-zinc-300/80 bg-white transition-transform duration-200 ease-out dark:border-dark-700/80 dark:bg-dark-900 dark:shadow-none lg:translate-x-0"
    :class="sidebarOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'"
  >

    <!-- Logo -->
    <div class="relative flex h-16 shrink-0 items-center border-b border-slate-200 px-5 dark:border-dark-700/80">
      <div class="flex w-full items-center space-x-3">
        <!-- Customer's own logo takes our icon's place; wide wordmarks get room -->
        <span v-if="branding.logo_url && logoWide" class="flex min-w-0 flex-1 flex-col items-start leading-tight">
          <img
            :src="branding.logo_src"
            :alt="branding.company_name || 'Company logo'"
            class="h-7 max-w-[10rem] object-contain object-left"
          />
          <span class="mt-1 text-[11px] tracking-wide text-slate-400 dark:text-zinc-500" data-testid="powered-by">Powered by <span class="font-medium text-slate-500 dark:text-zinc-400">TapeOutOps</span></span>
        </span>
        <img
          v-else-if="branding.logo_url"
          :src="branding.logo_src"
          :alt="branding.company_name || 'Company logo'"
          class="h-9 w-9 shrink-0 rounded-lg object-contain"
          width="36"
          height="36"
          @load="onLogoLoad"
        />
        <AppLogo v-else :size="36" />
        <span v-if="!(branding.logo_url && logoWide)" class="min-w-0 flex-1 leading-tight">
          <span
            class="block truncate font-display text-lg font-semibold text-slate-900 dark:text-white"
          >{{ branding.company_name || 'TapeOutOps' }}</span>
          <!-- Customer branding keeps our name visible too -->
          <span
            v-if="isCustomBrand || branding.logo_url"
            class="mt-0.5 block truncate text-[11px] tracking-wide text-slate-400 dark:text-zinc-500"
            data-testid="powered-by"
          >Powered by <span class="font-medium text-slate-500 dark:text-zinc-400">TapeOutOps</span></span>
        </span>
        <button
          type="button"
          class="rounded-lg p-1.5 text-slate-500 hover:bg-slate-200 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-dark-800 dark:hover:text-white lg:hidden"
          aria-label="Close menu"
          @click="closeSidebar"
        >
          <X class="h-5 w-5" />
        </button>
      </div>
    </div>

    <!-- Navigation -->
    <nav class="relative flex-1 overflow-y-auto px-3 py-4">
      <div v-for="(section, i) in navSections" :key="section.label" :class="i > 0 ? 'mt-6' : ''">
        <p class="mb-2 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-gray-500">
          {{ section.label }}
        </p>
        <div class="space-y-0.5">
          <button
            v-for="item in section.items"
            :key="item.name"
            type="button"
            class="group relative flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm font-medium transition-colors duration-150"
            :style="{ '--accent': item.accent }"
            :class="isActive(item.path)
              ? 'nav-active text-slate-900 dark:text-white'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-dark-800 dark:hover:text-gray-100'"
            :aria-current="isActive(item.path) ? 'page' : undefined"
            @click="navigate(item.path)"
          >
            <span
              v-if="isActive(item.path)"
              class="absolute -left-3 top-1/2 h-5 w-1 -translate-y-1/2 rounded-r-full bg-[var(--accent)]"
              aria-hidden="true"
            />
            <span class="tone-icon flex h-7 w-7 shrink-0 items-center justify-center rounded-md">
              <component :is="item.icon" class="h-4 w-4" />
            </span>
            <span>{{ item.name }}</span>
            <span
              v-if="item.path === CHAT && chat.unreadTotal"
              class="ml-auto rounded-full bg-emerald-600 px-1.5 text-[11px] font-semibold tabular-nums text-white"
              data-testid="sidebar-chat-unread"
            >{{ chat.unreadTotal }}</span>
          </button>
        </div>
      </div>
    </nav>

    <!-- User Profile -->
    <div class="relative border-t border-slate-200 p-3 dark:border-dark-700/80">
      <div class="flex items-center space-x-3 rounded-lg p-2 transition-colors hover:bg-slate-100 dark:hover:bg-dark-800">
        <img
          v-if="userAvatarUrl"
          :src="userAvatarUrl"
          alt="Profile photo"
          class="h-9 w-9 shrink-0 rounded-full object-cover"
          width="36"
          height="36"
        />
        <div
          v-else
          class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-500/20 dark:bg-primary-500/25"
        >
          <span class="text-xs font-semibold text-primary-600 dark:text-primary-400">
            {{ userInitials }}
          </span>
        </div>
        <div class="min-w-0 flex-1">
          <p class="truncate text-sm font-medium text-slate-800 dark:text-gray-200">
            {{ authStore.user?.name }}
          </p>
          <p class="truncate text-xs text-slate-500 dark:text-gray-400">
            {{ authStore.user?.email }}
          </p>
        </div>
        <button
          @click="handleLogout"
          class="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-red-50 hover:text-red-500 dark:text-gray-400 dark:hover:bg-red-950/40 dark:hover:text-red-300"
          title="Logout"
        >
          <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import AppLogo from '@/components/Brand/AppLogo.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useBrandingStore } from '@/stores/branding'
import {
  LayoutDashboard,
  FileText,
  CheckSquare,
  Search,
  Users,
  Settings,
  Folder,
  Building2,
  BarChart3,
  Activity,
  History,
  MessageCircle,
  X,
} from 'lucide-vue-next'
import { useChatStore } from '@/stores/chat'
import { sidebarOpen, closeSidebar } from '@/utils/sidebarState'

const router = useRouter()
const route = useRoute()
const authStore = useAuthStore()
const branding = useBrandingStore()
// A wide wordmark (e.g. "SYNOPSYS") already spells the name, so it replaces the text.
const logoWide = ref(false)
const onLogoLoad = (e: Event) => {
  const img = e.target as HTMLImageElement
  logoWide.value = img.naturalHeight > 0 && img.naturalWidth / img.naturalHeight > 1.8
}
watch(() => branding.logo_url, () => { logoWide.value = false })
const isCustomBrand = computed(() => {
  const n = (branding.company_name || '').trim().toLowerCase().replace(/\s+/g, '')
  return !!n && n !== 'tapeoutops'
})
const chat = useChatStore()
/** Not a page: opens the chat dock at the bottom of the screen. */
const CHAT = '#chat'

onMounted(() => {
  if (!branding.logo_url && !branding.company_name) {
    void branding.fetchBranding()
  }
})

/** accent: icon colour; the Tapeout pages match their cards on Stats */
type NavItem = { name: string; path: string; icon: unknown; accent: string }

const workspaceItems: NavItem[] = [
  { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, accent: '#14b8a6' },
  { name: 'Stats', path: '/stats', icon: Activity, accent: '#eab308' },
  { name: 'Activity', path: '/activity', icon: History, accent: '#f97316' },
  { name: 'Chat', path: CHAT, icon: MessageCircle, accent: '#22c55e' },
]

const tapeoutItems: NavItem[] = [
  { name: 'Projects', path: '/projects', icon: Folder, accent: '#0ea5e9' },
  { name: 'Specs', path: '/specs', icon: FileText, accent: '#10b981' },
  { name: 'Checklists', path: '/checklists', icon: CheckSquare, accent: '#f59e0b' },
  { name: 'SpecLint', path: '/speclint/console', icon: Search, accent: '#d946ef' },
  { name: 'Vendors', path: '/vendors', icon: Users, accent: '#8b5cf6' },
]

const navSections = computed(() => {
  const admin: NavItem[] = [
    { name: 'Companies', path: '/companies', icon: Building2, accent: '#3b82f6' },
    { name: 'Settings', path: '/settings', icon: Settings, accent: '#8493ab' },
  ]
  if (authStore.isSuperuser === true) {
    admin.push({ name: 'System Usage', path: '/admin/usage', icon: BarChart3, accent: '#06b6d4' })
  }
  if (authStore.isVendor) {
    return [{ label: 'Vendor', items: [{ name: 'Shared with you', path: '/vendor-portal', icon: FileText, accent: '#10b981' }] }]
  }
  return [
    { label: 'Workspace', items: authStore.canViewAudit ? workspaceItems : workspaceItems.filter((i) => i.path !== '/activity') },
    { label: 'Tapeout', items: tapeoutItems },
    { label: 'Admin', items: admin },
  ]
})

/** SpecLint console + rule engine share one nav highlight */
function isActive(path: string) {
  if (path === CHAT) return false // opens the chat box; not a page, so never "selected"
  if (path === '/speclint/console') {
    return route.path === '/speclint' || route.path.startsWith('/speclint/')
  }
  return route.path === path || route.path.startsWith(`${path}/`)
}

function navigate(path: string) {
  closeSidebar()
  if (path === CHAT) {
    chat.toggleList()
    return
  }
  if (route.path !== path) void router.push(path)
}

const userAvatarUrl = computed(
  () => authStore.user?.avatar || authStore.user?.avatar_url || ''
)

const userInitials = computed(() => {
  const name = (authStore.user?.name || '').trim()
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean)
    if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
    return name.slice(0, 2).toUpperCase()
  }
  const email = authStore.user?.email || ''
  return (email.slice(0, 2) || '?').toUpperCase()
})

const handleLogout = async () => {
  await authStore.logout()
}
</script>

<style scoped>
.nav-active {
  background: color-mix(in srgb, var(--accent) 12%, transparent);
}
</style>
