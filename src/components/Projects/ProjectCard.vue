<template>
  <div
    :style="{ '--accent': cardAccent }"
    class="tone card group relative flex h-full cursor-pointer flex-col overflow-hidden rounded-xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md"
    :class="isLate ? 'border-red-300 bg-white dark:border-red-500/40 dark:bg-zinc-900/70' : 'border-zinc-200 bg-white hover:border-zinc-300 dark:border-zinc-800 dark:bg-zinc-900/70 dark:hover:border-zinc-700'"
    @click="handleCardClick"
  >
    <!-- Name + stage -->
    <div class="flex items-start justify-between gap-3">
      <div class="flex min-w-0 items-center gap-2.5">
        <h3 class="min-w-0 truncate text-base font-semibold text-slate-900 dark:text-white" :title="project.name">
          {{ project.name }}
        </h3>
      </div>
      <span :class="statusBadgeClass(stage)" class="shrink-0" data-testid="project-card-status">{{ stageLabel }}</span>
    </div>

    <!-- Foundry · node · PDK -->
    <p v-if="techLine" class="mt-1 truncate text-sm text-slate-600 dark:text-gray-300">{{ techLine }}</p>
    <p v-else class="mt-1 truncate text-sm text-slate-500 dark:text-gray-400">{{ project.description || 'No foundry / node set' }}</p>

    <!-- Readiness -->
    <div v-if="score !== null" class="mt-3" :title="`Tape-out readiness ${score}%`">
      <div class="flex items-center justify-between text-xs">
        <span class="text-zinc-500">Readiness</span>
        <span class="font-semibold tabular-nums text-zinc-700 dark:text-zinc-200">{{ score }}%</span>
      </div>
      <div class="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">
        <div class="h-full rounded-full transition-all duration-700" :class="score >= 90 ? 'bg-emerald-500' : score >= 50 ? 'bg-amber-500' : 'bg-red-500'" :style="{ width: `${barWidth}%` }" />
      </div>
    </div>

    <!-- Footer: countdown / created + actions -->
    <div class="mt-auto flex items-center justify-between gap-2 pt-3 text-xs">
      <span v-if="project.target_tapeout_date" :class="countdownClass" class="truncate">
        Tapeout {{ formatDate(project.target_tapeout_date) }} · {{ countdown }}
      </span>
      <span v-else class="truncate text-slate-500 dark:text-gray-400">
        No tapeout date · created {{ getDaysAgo(project.createdAt) }}
      </span>
      <div class="flex shrink-0 gap-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
        <button
          type="button"
          class="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-dark-700 dark:hover:text-white"
          title="Edit project"
          @click.stop="$emit('edit', project)"
        >
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
          </svg>
        </button>
        <button
          type="button"
          class="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30"
          title="Delete project"
          @click.stop="$emit('delete', project)"
        >
          <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
          </svg>
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { type Project } from '@/stores/projects'
import { statusBadgeClass } from '@/utils/status-badge'
import { fetchProjectReadiness } from '@/utils/readiness-api'

interface Props {
  project: Project
}

const props = defineProps<Props>()
const ACCENTS = ['#10b981', '#0ea5e9', '#8b5cf6', '#f59e0b', '#d946ef', '#14b8a6']
/** Each project keeps its own colour; late projects go red. */
const cardAccent = computed(() => (isLate.value ? '#ef4444' : ACCENTS[Math.abs(Number(props.project?.id) || 0) % ACCENTS.length]))


const emit = defineEmits<{
  click: [project: Project]
  edit: [project: Project]
  delete: [project: Project]
}>()

const handleCardClick = (event: MouseEvent) => {
  // Only emit if the click wasn't on a button
  const target = event.target as HTMLElement
  if (target.closest('button')) {
    console.log('🛑 Click was on a button, ignoring')
    return // Let the button handle its own click
  }
  console.log('🖱️ Card clicked, emitting project:', props.project)
  console.log('🖱️ Project ID:', props.project?.id)
  if (props.project && props.project.id) {
    emit('click', props.project)
  } else {
    console.error('❌ Cannot emit click - project or project.id is missing:', props.project)
  }
}

const STAGE_LABELS: Record<string, string> = {
  planning: 'Planning',
  in_progress: 'In progress',
  frozen: 'Design frozen',
  submitted: 'Submitted',
  under_review: 'Foundry review',
  accepted: 'Foundry accepted',
  in_fab: 'In fab',
  done: 'Done',
}
const stage = computed(() => (props.project.tapeout_status || 'planning').toLowerCase())

const stageLabel = computed(() => STAGE_LABELS[stage.value] || stage.value.replace(/_/g, ' '))
const techLine = computed(() =>
  [props.project.foundry, props.project.process_node, props.project.pdk_version && `PDK ${props.project.pdk_version}`]
    .filter(Boolean)
    .join(' · '),
)
const daysLeft = computed(() => {
  const d = props.project.target_tapeout_date
  if (!d) return null
  return Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000)
})
const countdown = computed(() => {
  const n = daysLeft.value
  if (n == null) return ''
  if (['submitted', 'under_review', 'accepted', 'in_fab', 'done'].includes(stage.value)) return 'taped out'
  if (n < 0) return `${-n} day${n === -1 ? '' : 's'} late`
  if (n === 0) return 'today'
  return `${n} day${n === 1 ? '' : 's'} left`
})
const isLate = computed(() => (daysLeft.value ?? 1) < 0 && countdown.value !== 'taped out')

// Readiness score, fetched per card so the list shows progress at a glance.
const score = ref<number | null>(null)
const barWidth = ref(0)
onMounted(async () => {
  try {
    const r = await fetchProjectReadiness(props.project.id)
    score.value = Math.round(Number(r.readiness_score ?? 0))
    requestAnimationFrame(() => (barWidth.value = score.value ?? 0))
  } catch {
    score.value = null
  }
})
const countdownClass = computed(() => {
  const n = daysLeft.value
  if (n == null || countdown.value === 'taped out') return 'text-slate-500 dark:text-gray-400'
  if (n < 0) return 'font-semibold text-red-600 dark:text-red-400'
  if (n <= 14) return 'font-semibold text-amber-700 dark:text-amber-300'
  return 'text-slate-500 dark:text-gray-400'
})

const getStatusClass = (status: string) => {
  switch (status) {
    case 'active':
      return 'bg-green-500/20 text-green-400 border border-green-500/30'
    case 'planning':
      return 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
    case 'completed':
      return 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
    case 'archived':
      return 'bg-red-500/20 text-red-400 border border-red-500/30'
    default:
      return 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
  }
}

const getTypeClass = (type: string) => {
  switch (type) {
    case 'LintOnly':
      return 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30'
    case 'TapeOut':
      return 'bg-purple-500/20 text-purple-400 border border-purple-500/30'
    default:
      return 'bg-gray-500/20 text-gray-400 border border-gray-500/30'
  }
}

const formatDate = (dateString: string | undefined) => {
  if (!dateString) return '—';
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

const getDaysAgo = (dateString: string | undefined) => {
  if (!dateString) return '—';
  const now = new Date();
  const created = new Date(dateString);
  if (isNaN(created.getTime())) return '—';
  
  const diffTime = Math.abs(now.getTime() - created.getTime());
  const diffSeconds = Math.floor(diffTime / 1000);
  const diffMinutes = Math.floor(diffSeconds / 60);
  const diffHours = Math.floor(diffMinutes / 60);
  const diffDays = Math.floor(diffHours / 24);
  
  // Handle very recent items (less than 1 minute)
  if (diffSeconds < 60) return 'Just now';
  
  // Handle items created in the last hour
  if (diffMinutes < 60) {
    if (diffMinutes === 1) return '1 minute ago';
    return `${diffMinutes} minutes ago`;
  }
  
  // Handle items created today (less than 24 hours)
  if (diffHours < 24) {
    if (diffHours === 1) return '1 hour ago';
    return `${diffHours} hours ago`;
  }
  
  // Handle days
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;
  
  // Handle weeks
  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks === 1) return '1 week ago';
  if (diffDays < 30) return `${diffWeeks} weeks ago`;
  
  // Handle months
  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return '1 month ago';
  if (diffDays < 365) return `${diffMonths} months ago`;
  
  // Handle years
  const diffYears = Math.floor(diffDays / 365);
  if (diffYears === 1) return '1 year ago';
  return `${diffYears} years ago`;
}
</script>

<style scoped>
.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style> 