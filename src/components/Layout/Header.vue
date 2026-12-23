<template>
  <header class="sticky top-0 z-20 flex h-16 items-center border-b border-zinc-300/80 bg-white/95 px-4 backdrop-blur-xl dark:border-dark-700/80 dark:bg-dark-900/80 lg:px-6">
    <div class="flex w-full items-center justify-between">
      <!-- Mobile menu toggle -->
      <button
        type="button"
        class="mr-3 rounded-lg p-2 text-slate-600 hover:bg-slate-200 hover:text-slate-900 dark:text-gray-300 dark:hover:bg-dark-800 dark:hover:text-white lg:hidden"
        aria-label="Open menu"
        @click="toggleSidebar"
      >
        <svg class="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      <!-- Branding Logo and Name -->
      <div class="mr-4 flex min-w-0 items-center lg:hidden">
        <img
          v-if="branding.logo_url"
          :src="branding.logo_src"
          alt="Logo"
          class="mr-3 box-border h-8 w-8 shrink-0 rounded-lg border border-gray-200 bg-white object-contain p-1.5 dark:border-dark-600 dark:bg-dark-800"
          width="40"
          height="40"
        />
        <span class="truncate text-base font-semibold text-gray-900 dark:text-white">{{ branding.company_name }}</span>
      </div>
      <!-- Left side - Search -->
      <div class="hidden max-w-lg flex-1 md:block">
        <div class="relative">
          <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
            <svg class="h-5 w-5 text-gray-500 dark:text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"/>
            </svg>
          </div>
          <input
            ref="searchInput"
            v-model="searchQuery"
            type="text"
            class="input-field w-full py-2 pl-10 pr-4 text-sm"
            placeholder="Search projects and companies…"
            @focus="showDropdown = !!(searchResults?.length)"
            @blur="handleSearchBlur"
            @keydown="handleKeydown"
          />
          <div class="absolute inset-y-0 right-0 pr-3 flex items-center">
            <kbd class="inline-flex items-center rounded border border-gray-200 bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-500 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-400">
              ⌘K
            </kbd>
          </div>
          <!-- Results Dropdown -->
          <div
            v-if="showDropdown"
            class="absolute left-0 right-0 z-50 mt-1 max-h-96 overflow-y-auto rounded-lg border border-gray-200 bg-white shadow-lg dark:border-dark-700 dark:bg-dark-900"
          >
            <div v-if="searchLoading" class="p-4 text-gray-500 dark:text-gray-400">Searching...</div>
            <div v-else-if="searchError" class="p-4 text-red-600 dark:text-red-400">{{ searchError }}</div>
            <div v-else-if="!searchResults?.length" class="p-4 text-sm text-gray-500 dark:text-gray-400">Nothing matches “{{ searchQuery }}”</div>
            <div v-else>
              <ul>
                <li v-for="(item, idx) in (searchResults || [])" :key="`${item.kind}-${item.id}`"
                  class="flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 hover:bg-gray-100 dark:hover:bg-dark-800"
                  :class="{ 'bg-gray-100 dark:bg-dark-700': idx === highlightedIndex }"
                  @mousedown.prevent="handleResultClick(item)"
                  @mouseenter="handleResultMouseEnter(idx)"
                >
                  <span class="min-w-0">
                    <span class="block truncate text-sm font-medium text-gray-900 dark:text-white">{{ item.name }}</span>
                    <span v-if="item.sub" class="block truncate text-xs text-gray-500">{{ item.sub }}</span>
                  </span>
                  <span class="shrink-0 rounded bg-gray-100 px-1.5 py-0.5 text-[10.5px] font-medium text-gray-500 dark:bg-dark-800 dark:text-gray-400">{{ item.kind === 'project' ? 'Project' : 'Company' }}</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </div>
      <!-- Right side - Actions -->
      <div class="ml-auto flex shrink-0 items-center space-x-2 sm:space-x-4 md:ml-6">
        <span
          v-if="authStore.isViewer"
          class="hidden rounded-full border border-slate-300 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-300 sm:inline"
          title="You have a free Viewer seat: you can see everything, but an admin has to give you a paid role to make changes."
          data-testid="viewer-badge"
        >Viewer · read-only</span>
        <!-- Light / dark switch -->
        <button
          type="button"
          class="rounded-lg p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-gray-400 dark:hover:bg-dark-800 dark:hover:text-white"
          :aria-label="currentTheme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'"
          :title="currentTheme === 'dark' ? 'Light theme' : 'Dark theme'"
          @click="toggleTheme"
        >
          <svg v-if="currentTheme === 'dark'" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="4" />
            <path stroke-linecap="round" d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
          <svg v-else class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24" aria-hidden="true">
            <path stroke-linecap="round" stroke-linejoin="round" d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
          </svg>
        </button>

        <!-- Notifications -->
        <NotificationBell />

        <!-- Smart Suggestions (Light-bulb) -->
        <button
          class="p-2 text-gray-500 dark:text-gray-400 hover:text-neon-blue transition-colors relative"
          title="Smart Suggestions"
          @click.stop="toggleSmartSuggestions"
        >
          <svg class="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M11 3a1 1 0 011-1 9 9 0 019 9 9.003 9.003 0 01-7 8.717V21a1 1 0 01-1 1h-2a1 1 0 01-1-1v-1.283A9.003 9.003 0 013 11a9 9 0 018-9z" />
          </svg>
        </button>

        <!-- Profile Section with Dropdown -->
        <div 
          class="relative flex items-center space-x-3 cursor-pointer"
          ref="profileDropdownRef"
          @click.stop="toggleProfileDropdown"
        >
          <img
            v-if="userAvatarUrl"
            :src="userAvatarUrl"
            alt="Profile photo"
            class="h-8 w-8 shrink-0 rounded-full border border-gray-200 object-cover dark:border-dark-600"
            width="32"
            height="32"
            aria-hidden="true"
          />
          <div
            v-else
            class="flex h-8 w-8 items-center justify-center rounded-full bg-primary-500/20 text-xs font-semibold text-primary-600 dark:bg-primary-500/25 dark:text-primary-400"
            aria-hidden="true"
          >
            {{ profileInitials }}
          </div>
          <span class="hidden text-sm font-medium text-gray-900 dark:text-gray-100 sm:inline">
            {{ userProfile?.full_name || authStore.user?.name || 'User' }}
          </span>
          <svg 
            class="ml-1 h-4 w-4 text-gray-600 transition-transform dark:text-white"
            :class="{ 'rotate-180': showProfileDropdown }"
            fill="none" 
            stroke="currentColor" 
            viewBox="0 0 24 24"
          >
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
          </svg>
          <div 
            v-if="showProfileDropdown" 
            class="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-dark-900 border border-slate-200 dark:border-dark-700 rounded-2xl shadow-2xl z-50 py-2 overflow-hidden"
          >
            <ul>
              <li>
                <router-link 
                  to="/settings?section=profile" 
                  class="block px-4 py-3 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors" 
                  @click="closeProfileDropdown"
                >
                  Profile
                </router-link>
              </li>
              <li>
                <router-link 
                  to="/settings?section=security" 
                  class="block px-4 py-3 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors" 
                  @click="closeProfileDropdown"
                >
                  Security
                </router-link>
              </li>
              <li>
                <router-link
                  to="/settings?section=integrations"
                  class="block px-4 py-3 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                  @click="closeProfileDropdown"
                >
                  Integrations
                </router-link>
              </li>
              <li>
                <router-link 
                  to="/settings?section=organization" 
                  class="block px-4 py-3 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors" 
                  @click="closeProfileDropdown"
                >
                  Organization
                </router-link>
              </li>
              <li v-if="authStore.canManageDataTransfer">
                <router-link
                  to="/settings?section=data"
                  class="block px-4 py-3 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-dark-800 transition-colors"
                  data-testid="header-nav-data"
                  @click="closeProfileDropdown"
                >
                  Data
                </router-link>
              </li>
              <li class="border-t border-dark-700 mt-1">
                <button 
                  @click.stop="handleLogout" 
                  class="block w-full text-left px-4 py-3 text-red-400 hover:bg-dark-800 transition-colors"
                >
                  Logout
                </button>
              </li>
              <!-- The customer's brand has the screen; ours signs off the account menu -->
              <li class="flex items-center gap-1.5 border-t border-zinc-200 px-4 py-2.5 font-display text-[11px] font-medium text-zinc-500 dark:border-dark-700" data-testid="tapeoutops-mark">
                <AppLogo :size="14" />TapeOutOps
              </li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  </header>

  <!-- Smart Suggestions Panel -->
  <SmartSuggestionsPanel
    :is-open="showSmartSuggestions"
    @close="showSmartSuggestions = false"
  />
</template>

<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useBrandingStore } from '@/stores/branding'
import { useAuthStore } from '@/stores/auth'
import { useCompaniesStore } from '@/stores/companies'
import { useProjectsStore } from '@/stores/projects'
import AppLogo from '@/components/Brand/AppLogo.vue'
import NotificationBell from './NotificationBell.vue'
import { currentTheme, toggleTheme } from '@/utils/theme'
import { toggleSidebar } from '@/utils/sidebarState'
import { authenticatedFetch } from '@/utils/auth-requests'
import SmartSuggestionsPanel from '@/components/Common/SmartSuggestionsPanel.vue'


const router = useRouter()
const authStore = useAuthStore()
const companiesStore = useCompaniesStore()
const projectsStore = useProjectsStore()

const searchQuery = ref('')
const profileDropdownRef = ref<HTMLElement | null>(null)

const branding = useBrandingStore()

const searchResults = ref<any[]>([])
const searchLoading = ref(false)
const searchError = ref('')
const showDropdown = ref(false)
const highlightedIndex = ref(-1)
let searchTimeout: any = null

// User profile state
const userProfile = ref<{ full_name?: string; email?: string; role?: string } | null>(null)
const showProfileDropdown = ref(false)

const profileInitials = computed(() => {
  const name = String(userProfile.value?.full_name || authStore.user?.name || authStore.user?.email || 'U')
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return name.slice(0, 2).toUpperCase()
})

const userAvatarUrl = computed(
  () => authStore.user?.avatar || authStore.user?.avatar_url || ''
)

// Smart Suggestions
const showSmartSuggestions = ref(false)

// Optionally, you can add a status filter for global search
// const statusFilter = ref('')

watch(searchQuery, (newVal) => {
  clearTimeout(searchTimeout)
  highlightedIndex.value = -1
  if (!newVal) {
    searchResults.value = []
    showDropdown.value = false
    return
  }
  searchTimeout = setTimeout(() => {
    doCompanySearch(newVal)
  }, 300)
})

async function doCompanySearch(query: string) {
  searchLoading.value = true
  searchError.value = ''
  showDropdown.value = true
  const normalized = query.trim().toLowerCase()
  try {
    if (!projectsStore.projects.length) await projectsStore.loadProjects().catch(() => undefined)
    const projects = projectsStore.projects
      .filter((p) => [p.name, p.foundry, p.process_node].some((v) => String(v || '').toLowerCase().includes(normalized)))
      .slice(0, 6)
      .map((p) => ({ kind: 'project', id: p.id, name: p.name, sub: [p.foundry, p.process_node].filter(Boolean).join(' '), to: `/projects/${p.id}` }))
    let companies: any[] = []
    try {
      const list = await companiesStore.searchCompanies(query)
      companies = (Array.isArray(list) ? list : [])
        .filter((c: any) => {
          const name = (c.name || c.company_name || '').toLowerCase()
          const domain = (c.domain || c.website || '').toLowerCase()
          return (name && name.includes(normalized)) || (domain && domain.includes(normalized))
        })
        .slice(0, 5)
        .map((c: any) => ({ kind: 'company', id: c.id, name: c.name || c.company_name, sub: c.domain || '', to: `/companies/${c.id}` }))
    } catch {
      /* company search is admin-only for some roles; projects still show */
    }
    searchResults.value = [...projects, ...companies]
  } catch (e) {
    searchError.value = 'Search failed. Try again.'
    searchResults.value = []
  } finally {
    searchLoading.value = false
  }
}

function handleResultClick(item: any) {
  router.push(item.to)
  showDropdown.value = false
  searchQuery.value = ''
}

function handleKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape') {
    showDropdown.value = false
    ;(e.target as HTMLInputElement).blur()
    return
  }
  if (!showDropdown.value || searchResults.value.length === 0) return
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    const n = searchResults.value.length
    highlightedIndex.value = (highlightedIndex.value + (e.key === 'ArrowDown' ? 1 : -1) + n) % n
  } else if (e.key === 'Enter') {
    const item = searchResults.value[Math.max(0, highlightedIndex.value)]
    if (item) handleResultClick(item)
  }
}

const searchInput = ref<HTMLInputElement | null>(null)
function onGlobalKey(e: KeyboardEvent) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    searchInput.value?.focus()
    searchInput.value?.select()
  }
}
onMounted(() => window.addEventListener('keydown', onGlobalKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey))

function handleResultMouseEnter(idx: number) {
  highlightedIndex.value = idx
}

function handleSearchBlur() {
  setTimeout(() => {
    showDropdown.value = false
  }, 200)
}


// Load user profile
const loadUserProfile = async () => {
  try {
    const res = await authenticatedFetch('/api/v1/users/user/profile')
    if (res.ok) {
      userProfile.value = await res.json()
    }
  } catch (e) {
    console.error('Failed to load user profile:', e)
  }
}

// Toggle profile dropdown
const toggleProfileDropdown = () => {
  showProfileDropdown.value = !showProfileDropdown.value
  if (showProfileDropdown.value && !userProfile.value) {
    loadUserProfile()
  }
}

// Close profile dropdown
const closeProfileDropdown = () => {
  showProfileDropdown.value = false
}

// Handle click outside dropdown
const handleClickOutside = (event: MouseEvent) => {
  if (profileDropdownRef.value && !profileDropdownRef.value.contains(event.target as Node)) {
    showProfileDropdown.value = false
  }
}

const toggleSmartSuggestions = () => {
  showSmartSuggestions.value = !showSmartSuggestions.value
}

// Handle logout
const handleLogout = async () => {
  try {
    closeProfileDropdown()
    await authStore.logout()
  } catch (e) {
    console.error('Logout failed:', e)
    closeProfileDropdown()
    await authStore.logout()
  }
}

onMounted(() => {
  if (!branding.company_name) branding.fetchBranding()
  loadUserProfile()
  document.addEventListener('mousedown', handleClickOutside)
})

onUnmounted(() => {
  document.removeEventListener('mousedown', handleClickOutside)
})
</script> 