<template>
  <div data-testid="move-data-in">
    <!-- 1. Choose a file -->
    <template v-if="step === 'choose'">
      <label
        class="block cursor-pointer rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors focus-within:border-teal-500"
        :class="dragging ? 'border-teal-500 bg-teal-500/5' : 'border-slate-300 hover:border-slate-400 dark:border-slate-700 dark:hover:border-slate-500'"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="onDrop"
      >
        <input
          type="file"
          multiple
          class="sr-only"
          data-testid="import-file-input"
          :disabled="!!busy"
          @change="onPick"
        />
        <span class="block text-sm font-medium text-slate-900 dark:text-white">
          {{ busy || 'Drop files or folders here, or click to browse' }}
        </span>
        <span class="mt-1 block text-xs text-slate-500 dark:text-gray-400">
          {{ busy ? 'Large files can take a few minutes.' : 'Review a preview before anything is saved.' }}
        </span>
      </label>
      <ul class="mt-4 space-y-1.5 text-sm text-slate-600 dark:text-gray-300">
        <li><strong class="font-medium text-slate-900 dark:text-white">Use your existing files.</strong> Excel, CSV, PDF, Word, ZIP files and folders are supported. TapeOutOps matches your columns automatically, and you can adjust the matches before importing.</li>
        <li>
          <label class="cursor-pointer underline underline-offset-2 focus-within:text-slate-900 hover:text-slate-900 dark:focus-within:text-white dark:hover:text-white">
            Select a folder<input type="file" webkitdirectory class="sr-only" data-testid="import-folder-input" :disabled="!!busy" @change="onPick" />
          </label>
          · Prefer a set format? Download the
          <button type="button" class="underline underline-offset-2 hover:text-slate-900 dark:hover:text-white" data-testid="download-import-template" @click="getTemplate">Excel template</button>.
        </li>
      </ul>
    </template>

    <!-- 2. Preview -->
    <div v-else-if="step === 'preview' && batch" data-testid="import-preview">
      <h4 class="text-base font-semibold text-slate-900 dark:text-white">
        {{ newTotal ? `${newTotal} ${newTotal === 1 ? 'record' : 'records'} ready to import` : 'No new records to import' }}{{ newTotal && batch.company ? ` into ${batch.company}` : '' }}
      </h4>
      <p class="mt-0.5 break-words text-sm text-slate-500 dark:text-gray-400">{{ batch.file_name }}. Nothing is saved yet.</p>

      <p v-if="unsure" class="mt-3 text-sm text-amber-700 dark:text-amber-300" data-testid="import-unsure">
        {{ unsure === 1 ? '1 sheet was' : `${unsure} sheets were` }} not recognized. Select what {{ unsure === 1 ? 'it contains' : 'they contain' }} below.
      </p>

      <dl class="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="k in KINDS" :key="k" class="rounded-lg bg-slate-100 p-3 dark:bg-white/5">
          <dt class="text-xs text-slate-500 dark:text-gray-400">{{ LABEL[k] }}</dt>
          <dd class="text-lg font-semibold text-slate-900 dark:text-white">{{ batch.counts[k].new }} new</dd>
          <dd v-if="batch.counts[k].exists" class="text-xs text-slate-500 dark:text-gray-400">{{ batch.counts[k].exists }} already in TapeOutOps</dd>
        </div>
      </dl>

      <div v-if="batch.problem_count" class="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/5 p-4" data-testid="import-problems">
        <p class="text-sm font-medium text-slate-900 dark:text-white">
          {{ batch.problem_count }} {{ batch.problem_count === 1 ? 'row' : 'rows' }} will not be imported
        </p>
        <ul class="mt-2 max-h-56 space-y-1 overflow-y-auto text-sm text-slate-600 dark:text-gray-300">
          <li v-for="(p, i) in batch.problems" :key="i" class="break-words"><span class="font-medium">{{ p.where }}:</span> {{ p.what }}</li>
        </ul>
        <p v-if="batch.problem_count > (batch.problems?.length || 0)" class="mt-2 text-xs text-slate-500">
          Showing the first {{ batch.problems?.length }}.
        </p>
      </div>

      <ul v-if="batch.notes?.length" class="mt-4 list-disc space-y-1 pl-5 text-sm text-slate-600 dark:text-gray-300" data-testid="import-notes">
        <li v-for="n in batch.notes" :key="n">{{ n }}</li>
      </ul>

      <ImportArrange v-if="batch.fields && (batch.tables?.length || batch.loose_specs || defaultProject)" v-model:default-project="defaultProject" :batch="batch" :open="!!unsure" :busy="!!busy" @change="arrange" />

      <div class="mt-4 divide-y divide-slate-200 dark:divide-white/10">
        <details v-for="k in KINDS.filter((x) => batch?.records?.[x]?.length)" :key="k" class="py-2">
          <summary class="cursor-pointer text-sm font-medium text-slate-900 dark:text-white">View {{ LABEL[k].toLowerCase() }}</summary>
          <ul class="mt-2 max-h-72 space-y-2 overflow-y-auto text-sm">
            <li v-for="(r, i) in batch.records?.[k]" :key="i" class="flex items-start gap-3">
              <div class="min-w-0 flex-1">
                <p class="break-words text-slate-900 dark:text-gray-100">{{ r.name }}</p>
                <p class="break-words text-xs text-slate-500 dark:text-gray-400">{{ [r.project, r.file, r.detail].filter(Boolean).join(' · ') }}</p>
                <p v-if="r.note" class="break-words text-xs text-amber-700 dark:text-amber-300">{{ r.note }}</p>
              </div>
              <span class="shrink-0 text-xs" :class="r.action === 'new' ? 'text-teal-700 dark:text-teal-300' : 'text-slate-500 dark:text-gray-400'">
                {{ r.action === 'new' ? 'New' : 'Existing' }}
              </span>
            </li>
          </ul>
          <p v-if="total(k) > (batch.records?.[k]?.length || 0)" class="mt-2 text-xs text-slate-500">
            Showing the first {{ batch.records?.[k]?.length }} of {{ total(k) }}.
          </p>
        </details>
      </div>

      <div class="mt-5 flex flex-wrap gap-3">
        <button v-if="newTotal" type="button" class="btn-primary" data-testid="import-confirm" :disabled="!!busy" @click="confirm">
          {{ busy || `Import ${newTotal} ${newTotal === 1 ? 'record' : 'records'}` }}
        </button>
        <button type="button" class="btn-secondary" data-testid="import-cancel" :disabled="!!busy" @click="cancel">
          {{ newTotal ? 'Cancel' : 'Choose another file' }}
        </button>
      </div>
    </div>

    <!-- 3. Done -->
    <div v-else-if="step === 'done' && batch" data-testid="import-results">
      <h4 class="text-base font-semibold text-slate-900 dark:text-white">
        {{ batch.status === 'undone' ? 'Import undone' : 'Import complete' }}
      </h4>
      <p class="mt-1 text-sm text-slate-600 dark:text-gray-300">
        {{ batch.status === 'undone' ? `Removed ${say(batch.undo?.removed)}.` : `Added ${say(batch.created)}.` }}
      </p>
      <template v-if="batch.status === 'done' && batch.speclint?.total">
        <p class="mt-2 text-sm text-slate-600 dark:text-gray-300" role="status" data-testid="import-speclint">{{ lintLine }}</p>
        <p class="mt-1 text-sm text-slate-600 dark:text-gray-300">Imported specs start as Pending. Previous approvals are kept as history.</p>
      </template>
      <div v-if="batch.undo?.kept.length" class="mt-3 text-sm text-slate-600 dark:text-gray-300" data-testid="import-kept">
        <p class="font-medium text-slate-900 dark:text-white">Kept because they were changed after the import:</p>
        <ul class="mt-1 list-disc space-y-1 pl-5">
          <li v-for="(k, i) in batch.undo.kept" :key="i">{{ k.name }}. {{ k.why }}</li>
        </ul>
      </div>
      <div class="mt-5 flex flex-wrap gap-3">
        <router-link v-if="batch.status === 'done'" :to="batch.created?.specs ? '/specs' : '/projects'" class="btn-primary">
          {{ batch.created?.specs ? 'View specs' : 'View projects' }}
        </router-link>
        <button type="button" class="btn-secondary" @click="reset">Import more data</button>
      </div>
    </div>

    <p v-if="error" class="mt-4 text-sm text-red-600 dark:text-red-400" role="alert" data-testid="import-error">{{ error }}</p>

    <!-- Past imports -->
    <div v-if="past.length && step !== 'preview'" class="mt-8" data-testid="past-imports">
      <h4 class="text-sm font-semibold text-slate-900 dark:text-white">Past imports</h4>
      <ul class="mt-2 divide-y divide-slate-200 dark:divide-white/10">
        <li v-for="b in past" :key="b.id" class="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 text-sm">
          <div class="min-w-0 flex-1 basis-56">
            <p class="break-words text-slate-900 dark:text-gray-100">{{ b.file_name }}</p>
            <p class="text-xs text-slate-500 dark:text-gray-400">
              {{ day(b.completed_at || b.created_at) }} by {{ b.created_by }} · {{ b.status === 'undone' ? `undone by ${b.undone_by}` : say(b.created) }}
            </p>
          </div>
          <template v-if="b.status === 'done'">
            <button v-if="asking !== b.id" type="button" class="btn-secondary px-3 py-1.5 text-xs" data-testid="import-undo" :disabled="!!busy" @click="asking = b.id">Undo</button>
            <div v-else class="flex basis-full flex-wrap items-center gap-3">
              <span class="text-slate-600 dark:text-gray-300">Remove all records added by this import? Records changed since then are kept.</span>
              <button type="button" class="btn-primary px-3 py-1.5 text-xs" data-testid="import-undo-confirm" :disabled="!!busy" @click="undo(b.id)">{{ busy || 'Undo import' }}</button>
              <button type="button" class="btn-secondary px-3 py-1.5 text-xs" :disabled="!!busy" @click="asking = null">Cancel</button>
            </div>
          </template>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { ensureCompany } from '@/utils/ensure-company'
import ImportArrange from '@/components/Common/ImportArrange.vue'
import {
  arrangeImport, cancelImport, confirmImport, downloadImportTemplate, filesFromDrop, getImport, listImports, previewImport, undoImport,
  type ImportBatch, type ImportKind, type ImportTable, type PickedFile,
} from '@/utils/imports-api'

const KINDS: ImportKind[] = ['projects', 'specs', 'checklists', 'vendors']
const LABEL: Record<ImportKind, string> = { projects: 'Projects', specs: 'Specs', checklists: 'Checklists', vendors: 'Vendors' }
const MAX_BYTES = 95 * 1024 * 1024

const step = ref<'choose' | 'preview' | 'done'>('choose')
const batch = ref<ImportBatch | null>(null)
const past = ref<ImportBatch[]>([])
const asking = ref<number | null>(null)
const busy = ref('')
const error = ref('')
const dragging = ref(false)
const defaultProject = ref('')
let timer: ReturnType<typeof setTimeout> | undefined

const newTotal = computed(() => KINDS.reduce((n, k) => n + (batch.value?.counts[k].new || 0), 0))
const total = (k: ImportKind) => (batch.value ? batch.value.counts[k].new + batch.value.counts[k].exists : 0)
const day = (d: string) => new Date(d).toLocaleDateString(undefined, { dateStyle: 'medium' })

function say(c?: Record<ImportKind, number>): string {
  const parts = KINDS.filter((k) => c?.[k]).map((k) => `${c![k]} ${c![k] === 1 ? LABEL[k].toLowerCase().slice(0, -1) : LABEL[k].toLowerCase()}`)
  return parts.length ? parts.join(', ') : 'nothing'
}

const lintLine = computed(() => {
  const s = batch.value?.speclint
  if (!s) return ''
  if (s.checked < s.total) return `SpecLint is checking the specs: ${s.checked} of ${s.total} done. You can leave this page.`
  const found = [
    s.blocked && `${s.blocked} with blocking issues`,
    s.warnings && `${s.warnings} with warnings`,
    s.unreadable && `${s.unreadable} it couldn't read`,
  ].filter(Boolean)
  return `SpecLint checked ${s.total} ${s.total === 1 ? 'spec' : 'specs'}: ${found.length ? found.join(', ') : 'no issues found'}.`
})

async function run(label: string, fn: () => Promise<void>) {
  if (busy.value) return
  busy.value = label
  error.value = ''
  try {
    await fn()
  } catch (e) {
    error.value = e instanceof Error ? e.message : "That didn't work. Please try again."
  } finally {
    busy.value = ''
  }
}

function load(files: PickedFile[]) {
  if (!files.length) return
  if (files.length > 900) {
    error.value = 'Too many files selected. Compress the folder into a ZIP file, or import one project at a time.'
    return
  }
  if (files.reduce((n, f) => n + f.file.size, 0) > MAX_BYTES) {
    error.value = 'The selection is larger than 95 MB. Import it in smaller parts, for example one project at a time.'
    return
  }
  void run(files.length === 1 ? `Reading ${files[0].file.name}…` : `Reading ${files.length} files…`, async () => {
    if (!(await ensureCompany())) return
    batch.value = await previewImport(files)
    defaultProject.value = ''
    step.value = 'preview'
  })
}
function onPick(e: Event) {
  const input = e.target as HTMLInputElement
  load([...(input.files ?? [])].map((file) => ({ file, path: file.webkitRelativePath || file.name })))
  input.value = ''
}
async function onDrop(e: DragEvent) {
  dragging.value = false
  if (!e.dataTransfer || busy.value) return
  try {
    load(await filesFromDrop(e.dataTransfer))
  } catch {
    error.value = "Your browser could not read the folder. Compress it into a ZIP file and upload that."
  }
}

/** Sheets nobody has placed yet. A spreadsheet that is itself a spec is listed under specs, so it isn't one of them. */
const unsure = computed(() => {
  const specFiles = new Set(batch.value?.records?.specs.map((r) => r.file))
  return (batch.value?.tables ?? []).filter((t) => t.kind === 'skip' && !specFiles.has(t.source) && !placed.value.has(t.id)).length
})
const placed = ref(new Set<string>()) // sheets the person chose to leave out
const arrange = (tables: ImportTable[]) =>
  run('Updating the preview…', async () => {
    placed.value = new Set(tables.filter((t) => t.kind === 'skip').map((t) => t.id))
    batch.value = await arrangeImport(batch.value!.id, tables, defaultProject.value.trim())
  })

const getTemplate = () => run('Getting the template…', downloadImportTemplate)
const refreshPast = async () => {
  past.value = await listImports()
}

const confirm = () =>
  run('Importing…', async () => {
    batch.value = await confirmImport(batch.value!.id)
    step.value = 'done'
    watchLint()
    await refreshPast().catch(() => undefined)
  })

/** Nothing was saved, so there is nothing to wait for; the server also clears old previews itself. */
function cancel() {
  const id = batch.value?.id
  error.value = ''
  reset()
  if (id) cancelImport(id).catch(() => undefined)
}

const undo = (id: number) =>
  run('Undoing…', async () => {
    clearTimeout(timer)
    batch.value = await undoImport(id)
    asking.value = null
    step.value = 'done'
    await refreshPast().catch(() => undefined)
  })

/** SpecLint runs after the import finishes; follow it until every spec is checked. */
function watchLint() {
  clearTimeout(timer)
  const b = batch.value
  if (b?.status !== 'done' || !b.speclint || b.speclint.checked >= b.speclint.total) return
  timer = setTimeout(async () => {
    const fresh = await getImport(b.id).catch(() => null)
    if (batch.value?.id !== b.id || batch.value.status !== 'done') return
    if (fresh) batch.value = fresh
    watchLint()
  }, 2000)
}

function reset() {
  clearTimeout(timer)
  batch.value = null
  step.value = 'choose'
}

onMounted(() => refreshPast().catch(() => undefined))
onUnmounted(() => clearTimeout(timer))
</script>
