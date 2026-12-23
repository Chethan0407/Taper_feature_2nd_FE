<template>
  <details class="mt-5 rounded-lg bg-slate-100 px-4 py-3 dark:bg-white/5" :open="shown" data-testid="import-arrange" @toggle="shown = ($event.target as HTMLDetailsElement).open">
    <summary class="cursor-pointer text-sm font-medium text-slate-900 dark:text-white">Review column matching</summary>

    <section v-for="t in tables" :key="t.id" class="mt-5" data-testid="import-table">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <h5 class="min-w-0 break-words text-sm font-medium text-slate-900 dark:text-white">
          {{ t.title }} <span class="font-normal text-slate-500 dark:text-gray-400">{{ where(t) }}</span>
        </h5>
        <label class="flex items-center gap-2 text-sm text-slate-600 dark:text-gray-300">
          contains
          <select v-model="t.kind" class="input-field w-auto rounded-lg py-1.5 text-sm" :aria-label="`What ${t.title} contains`" :disabled="busy" data-testid="import-kind" @change="onKind(t)">
            <option value="projects">Projects</option>
            <option value="specs">Specs</option>
            <option value="checklists">Checklists</option>
            <option value="vendors">Vendors</option>
            <option value="skip">Not a list (skip)</option>
          </select>
        </label>
      </div>

      <details v-if="t.kind !== 'skip' && !fresh.has(t.id)" class="mt-2" :open="opened.has(t.id)" data-testid="import-columns">
        <summary class="cursor-pointer text-sm text-slate-600 dark:text-gray-300">{{ t.columns.length }} {{ t.columns.length === 1 ? 'column' : 'columns' }}</summary>
      <ul class="mt-1 divide-y divide-slate-200 dark:divide-white/10">
        <li v-for="(c, i) in t.columns" :key="i" class="grid grid-cols-1 items-center gap-x-4 gap-y-1 py-2 sm:grid-cols-[minmax(0,1fr)_14rem]">
          <span class="min-w-0">
            <span class="block break-words text-sm text-slate-900 dark:text-gray-100">{{ c.heading }}</span>
            <span class="block truncate text-xs text-slate-500 dark:text-gray-400">{{ c.samples.join(', ') || 'Empty' }}</span>
          </span>
          <select v-model="c.use" class="input-field w-full rounded-lg py-1.5 text-sm" :aria-label="`${c.heading} is`" :disabled="busy" data-testid="import-use" @change="onUse(t, i)">
            <option v-for="(label, key) in batch.fields![t.kind]" :key="key" :value="key">{{ label }}</option>
            <option v-if="t.kind !== 'vendors'" value="keep">Keep in the description</option>
            <option value="skip">Do not import</option>
          </select>
        </li>
      </ul>
      </details>
    </section>

    <div v-if="batch.loose_specs || defaultProject" class="mt-5" data-testid="import-loose">
      <label class="block text-sm text-slate-900 dark:text-white" for="import-default-project">
        {{ batch.loose_specs ? `${batch.loose_specs} ${batch.loose_specs === 1 ? 'spec has' : 'specs have'} no project. Assign ${batch.loose_specs === 1 ? 'it' : 'them'} to:` : 'Specs without a project are assigned to:' }}
      </label>
      <input
        id="import-default-project"
        class="input-field mt-1.5 w-full max-w-sm rounded-lg py-1.5 text-sm"
        list="import-projects"
        placeholder="Existing or new project name"
        :value="defaultProject"
        :disabled="busy"
        data-testid="import-default-project"
        @change="setProject(($event.target as HTMLInputElement).value)"
      />
      <datalist id="import-projects"><option v-for="p in batch.records?.projects" :key="p.name" :value="p.name" /></datalist>
    </div>
  </details>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import type { ImportBatch, ImportTable } from '@/utils/imports-api'

/** What each sheet and column is. The person corrects our guesses; nothing is saved here. */
const props = defineProps<{ batch: ImportBatch; defaultProject: string; open: boolean; busy: boolean }>()
const emit = defineEmits<{ change: [tables: ImportTable[]]; 'update:defaultProject': [name: string] }>()

const tables = ref<ImportTable[]>([])
const fresh = ref(new Set<string>()) // the kind just changed: the server guesses the columns again
const shown = ref(props.open)
const opened = ref(new Set<string>()) // sheets whose columns are unfolded
let shownId = 0
let order: string[] = []
watch(
  () => props.batch,
  (b) => {
    const all: ImportTable[] = JSON.parse(JSON.stringify(b.tables ?? []))
    // Sheets we couldn't place come first, and stay there while the person works on them.
    if (b.id !== shownId) {
      shownId = b.id
      opened.value = new Set()
      order = [...all].sort((x, y) => Number(y.kind === 'skip') - Number(x.kind === 'skip')).map((t) => t.id)
    }
    tables.value = all.sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id))
    fresh.value = new Set()
  },
  { immediate: true },
)

const where = (t: ImportTable) => `${t.source.split('/').pop()} · ${t.rows} ${t.rows === 1 ? 'row' : 'rows'}`

/** Every change updates the preview at once, so what is imported is always what is shown. */
function apply() {
  // Without column choices the server makes its own guess for the new kind.
  emit('change', tables.value.map((t) => (fresh.value.has(t.id) ? { ...t, columns: [] } : t)))
}
function onKind(t: ImportTable) {
  opened.value.add(t.id)
  fresh.value = new Set([...fresh.value, t.id])
  apply()
}
function onUse(t: ImportTable, index: number) {
  opened.value.add(t.id)
  // A field can be filled by one column only.
  const use = t.columns[index].use
  if (use !== 'keep' && use !== 'skip') {
    t.columns.forEach((c, i) => {
      if (i !== index && c.use === use) c.use = t.kind === 'vendors' ? 'skip' : 'keep'
    })
  }
  apply()
}
function setProject(name: string) {
  emit('update:defaultProject', name)
  void nextTick(apply)
}
</script>
