<template>
  <div class="min-h-screen app-page">
    <Sidebar />
    <div class="lg:ml-64">
      <Header />
      <main class="p-4 sm:p-6 lg:p-8">
        <div class="mb-8 flex flex-wrap items-end justify-between gap-4 page-enter">
          <div>
            <p class="mb-2 text-xs font-semibold text-fuchsia-700 dark:text-fuchsia-400">
              SpecLint Console
            </p>
            <h1 class="page-title-gradient mb-1">Prevent tapeout blockers before they ship</h1>
            <p class="page-subtitle max-w-2xl">
              Check a spec for risky clock speeds, confidential markings, unfinished values and your company's own rules.
            </p>
          </div>
          <router-link
            to="/speclint"
            class="rounded-lg border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-800/80 px-4 py-2 text-sm text-slate-700 dark:text-gray-300 hover:border-fuchsia-500/40 hover:text-slate-900 dark:hover:text-white"
          >
            Rule Engine →
          </router-link>
        </div>

        <div class="grid grid-cols-1 gap-6 xl:grid-cols-12 page-enter">
          <!-- Upload -->
          <section class="xl:col-span-4">
            <div
              v-if="canUpload"
              class="relative flex min-h-[280px] cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-colors"
              :class="dropActive
                ? 'border-fuchsia-400 bg-fuchsia-500/10'
                : 'border-slate-200 dark:border-dark-600 bg-slate-50 dark:bg-dark-900/60 hover:border-fuchsia-500/40'"
              @dragenter.prevent="dropActive = true"
              @dragover.prevent="dropActive = true"
              @dragleave.prevent="dropActive = false"
              @drop.prevent="onDrop"
              @click="fileInput?.click()"
            >
              <input
                ref="fileInput"
                type="file"
                class="hidden"
                data-testid="speclint-file"
                accept=".pdf,.docx,.pptx,.xlsx,.txt,.md,.csv,.json,.yaml,.yml,.xml,.v,.sv,.vhd"
                @change="onFileInput"
              />
              <div class="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-fuchsia-500/15 text-fuchsia-700 dark:text-fuchsia-300">
                <svg class="h-7 w-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.75" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                </svg>
              </div>
              <p class="text-lg font-semibold text-slate-900 dark:text-white">Drop specification here</p>
              <p class="mt-2 text-sm text-slate-500 dark:text-gray-400">or click to browse · PDF, Word, Excel, text, YAML</p>
              <p v-if="selectedFile" class="mt-4 max-w-full truncate rounded-lg bg-white dark:bg-dark-800 px-3 py-1.5 font-mono text-xs text-fuchsia-700 dark:text-fuchsia-200">
                {{ selectedFile.name }}
              </p>
              <label v-if="reviewers.length" class="mt-5 block w-full max-w-xs text-left text-xs text-slate-500 dark:text-gray-400" @click.stop>
                Reviewer
                <select v-model="reviewer" class="input-field mt-1 w-full" data-testid="speclint-reviewer">
                  <option value="">Any reviewer</option>
                  <option v-for="person in reviewers" :key="person.id" :value="person.email">{{ person.name }}</option>
                </select>
              </label>
              <button
                type="button"
                class="btn-primary mt-6 px-6 py-2.5 text-sm disabled:opacity-50"
                :disabled="!selectedFile || running"
                @click.stop="runConsole"
              >
                {{ running ? 'Checking…' : 'Run SpecLint' }}
              </button>
              <p class="mt-3 text-xs text-slate-500 dark:text-gray-400">The file is also saved to Specs, waiting for review.</p>
            </div>

            <div
              v-else
              data-testid="speclint-no-upload"
              class="rounded-2xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600 dark:border-dark-600 dark:bg-dark-900/60 dark:text-gray-300"
            >
              <p class="text-base font-semibold text-slate-900 dark:text-white">Your role can't upload specs</p>
              <p class="mt-2">Ask an Engineer or Tapeout Manager to run the check. You can see the result on the spec.</p>
              <router-link to="/specs" class="mt-4 inline-block font-medium text-neon-blue hover:underline">Open Specs</router-link>
            </div>

            <router-link
              v-if="savedSpecId"
              :to="`/specs/${savedSpecId}`"
              data-testid="speclint-open-spec"
              class="mt-4 block rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm font-medium text-neon-blue hover:underline dark:border-dark-700 dark:bg-dark-900/50"
            >
              Open the saved spec →
            </router-link>
          </section>

          <!-- Terminal -->
          <section class="xl:col-span-8">
            <div class="overflow-hidden rounded-2xl border border-dark-700 bg-[#0a0c10] shadow-2xl shadow-black/40">
              <div class="flex items-center gap-2 border-b border-dark-700 bg-dark-900/90 px-4 py-3">
                <span class="h-3 w-3 rounded-full bg-red-500/80" />
                <span class="h-3 w-3 rounded-full bg-amber-400/80" />
                <span class="h-3 w-3 rounded-full bg-emerald-500/80" />
                <span class="ml-3 font-mono text-xs text-[#9ca3af]">speclint</span>
                <span
                  class="ml-auto rounded px-2 py-0.5 font-mono text-[11.5px]"
                  data-testid="speclint-status"
                  :class="STATUS_TONE[status]"
                >
                  {{ status }}
                </span>
              </div>

              <div
                ref="terminalEl"
                data-testid="speclint-terminal"
                class="h-[min(520px,60vh)] overflow-y-auto px-4 py-4 font-mono text-[13px] leading-relaxed"
              >
                <div v-if="lines.length === 0" class="text-[#9ca3af]">
                  <p>$ speclint</p>
                  <p class="mt-2 text-[#9ca3af]">{{ canUpload ? 'Choose a spec, then press Run SpecLint.' : 'Results show here when a spec is checked.' }}</p>
                </div>
                <div
                  v-for="(line, idx) in lines"
                  :key="idx"
                  class="whitespace-pre-wrap break-words"
                  :class="LINE_CLASS[line.kind]"
                >
                  {{ line.text }}
                </div>
                <span v-if="running" class="inline-block h-4 w-2 animate-pulse bg-emerald-400/80 align-middle" />
              </div>

              <div class="flex flex-wrap items-center gap-4 border-t border-dark-700 bg-dark-900/50 px-4 py-3 text-xs">
                <span class="text-[#9ca3af]">
                  Errors
                  <strong class="ml-1 text-[#f87171]">{{ errorCount }}</strong>
                </span>
                <span class="text-[#9ca3af]">
                  Warnings
                  <strong class="ml-1 text-[#fcd34d]">{{ warningCount }}</strong>
                </span>
                <span class="text-[#9ca3af]">
                  Spec
                  <strong class="ml-1 text-[#e5e7eb]">{{ activeSpecLabel }}</strong>
                </span>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import { useAuthStore } from '@/stores/auth'
import { authenticatedFetch } from '@/utils/auth-requests'

type LineKind = 'info' | 'ok' | 'warn' | 'error' | 'dim'
type TermLine = { text: string; kind: LineKind }
type RunStatus = 'idle' | 'running' | 'blocked' | 'review' | 'passed' | 'not checked'
type LintIssue = { severity?: string; message?: string; line?: number | null }
type LintReport = {
  issues?: LintIssue[]
  unreadable?: string
  line_count?: number
  process_node?: string | null
  company_rules?: number
}

const authStore = useAuthStore()
const canUpload = computed(() => authStore.can('upload_evidence'))
const fileInput = ref<HTMLInputElement | null>(null)
const terminalEl = ref<HTMLElement | null>(null)
const dropActive = ref(false)
const selectedFile = ref<File | null>(null)
const status = ref<RunStatus>('idle')
const running = computed(() => status.value === 'running')
const lines = ref<TermLine[]>([])
const activeSpecLabel = ref('—')
const errorCount = ref(0)
const warningCount = ref(0)
const savedSpecId = ref('')
const reviewer = ref('')
const reviewers = ref<{ id: number; name: string; email: string }[]>([])

onMounted(async () => {
  if (!canUpload.value) return
  // Optional: without this list the check still runs and any reviewer can pick the spec up.
  const res = await authenticatedFetch('/api/v1/specifications/reviewers').catch(() => null)
  const people = res?.ok ? await res.json().catch(() => []) : []
  reviewers.value = Array.isArray(people) ? people : []
})

const STATUS_TONE: Record<RunStatus, string> = {
  idle: 'bg-dark-700 text-[#d1d5db]',
  running: 'bg-sky-500/20 text-[#7dd3fc]',
  blocked: 'bg-red-500/20 text-[#fca5a5]',
  review: 'bg-amber-500/20 text-[#fcd34d]',
  passed: 'bg-emerald-500/20 text-[#6ee7b7]',
  'not checked': 'bg-dark-700 text-[#fcd34d]',
}

// Fixed colours: the terminal is dark in both themes, and the light theme darkens text-gray-* etc.
const LINE_CLASS: Record<LineKind, string> = {
  error: 'font-bold text-[#f87171]',
  warn: 'text-[#fcd34d]',
  ok: 'text-[#34d399]',
  dim: 'text-[#9ca3af]',
  info: 'text-[#d1d5db]',
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function print(text: string, kind: LineKind = 'info') {
  lines.value.push({ text, kind })
  void nextTick(() => {
    if (terminalEl.value) terminalEl.value.scrollTop = terminalEl.value.scrollHeight
  })
}

function onDrop(e: DragEvent) {
  dropActive.value = false
  const file = e.dataTransfer?.files?.[0]
  if (file && !running.value) selectedFile.value = file
}

function onFileInput(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (file && !running.value) selectedFile.value = file
  input.value = ''
}

/** FastAPI errors are { detail: string | [{ msg }] }; never show raw JSON to people. */
async function errorText(res: Response): Promise<string> {
  const detail = (await res.json().catch(() => null))?.detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
  return `The server couldn't take this file (${res.status}). Please try again.`
}

function notChecked(reason: string) {
  print(`[STOPPED] ${reason}`, 'warn')
  print('[result] NOT CHECKED. This is not a pass.', 'warn')
  status.value = 'not checked'
}

async function runConsole() {
  const file = selectedFile.value
  if (!file || running.value) return
  status.value = 'running'
  errorCount.value = 0
  warningCount.value = 0
  savedSpecId.value = ''
  lines.value = []
  activeSpecLabel.value = file.name

  print(`$ speclint "${file.name}"`, 'dim')
  if (file.size === 0) {
    notChecked('The file is empty, so it was not saved.')
    return
  }
  print(`[file]  ${formatBytes(file.size)}, uploading…`)

  try {
    const formData = new FormData()
    formData.append('file', file)
    formData.append('name', file.name.replace(/\.[^.]+$/, '') || file.name)
    formData.append('version', '1.0')
    formData.append('description', 'Uploaded from SpecLint')
    if (reviewer.value) formData.append('assigned_to', reviewer.value)

    // The upload saves the spec, runs SpecLint on it and returns what was found.
    const res = await authenticatedFetch('/api/v1/specifications/upload-spec', { method: 'POST', body: formData })
    if (!res.ok) {
      notChecked(await errorText(res))
      return
    }
    const spec = await res.json()
    savedSpecId.value = String(spec.id || '')
    selectedFile.value = null // pressing Run again would save the same spec twice
    print('[saved] Added to Specs, waiting for review', 'ok')
    if (!spec.lint) notChecked('The server returned no check result.')
    else if (spec.lint.unreadable) notChecked(spec.lint.unreadable)
    else printReport(spec.lint)
  } catch {
    notChecked("Couldn't reach the server. Check your connection and try again.")
  }
}

function printReport(report: LintReport) {
  if (report.line_count != null) print(`[text]  ${plural(report.line_count, 'line')} read`)
  print(
    report.process_node
      ? `[node]  ${report.process_node}, named in the file`
      : '[node]  The file does not name one supported node, so typical clock limits were not checked',
    report.process_node ? 'info' : 'dim',
  )
  print(`[rules] ${plural(report.company_rules ?? 0, 'company rule')} + built-in checks (clock speed, confidential markings, unfinished values)`)

  const issues = [...(report.issues ?? [])].sort((a, b) => (a.line ?? 0) - (b.line ?? 0))
  for (const issue of issues) {
    const isError = String(issue.severity).toLowerCase() === 'error'
    if (isError) errorCount.value += 1
    else warningCount.value += 1
    const where = issue.line != null ? `line ${issue.line}: ` : ''
    print(`${isError ? '[ERROR]' : '[WARN] '} ${where}${issue.message || 'Problem found'}`, isError ? 'error' : 'warn')
  }

  if (errorCount.value) {
    print(`[result] BLOCKED. ${plural(errorCount.value, 'error')}, ${plural(warningCount.value, 'warning')}. Fix the errors before sign-off.`, 'error')
    status.value = 'blocked'
  } else if (warningCount.value) {
    print(`[result] REVIEW. ${plural(warningCount.value, 'warning')}, no errors.`, 'warn')
    status.value = 'review'
  } else {
    print('[result] PASS. These checks found nothing. A reviewer still needs to approve the spec.', 'ok')
    status.value = 'passed'
  }
}

function formatBytes(n: number) {
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}
</script>
