<template>
  <div>
    <Transition
      enter-active-class="transition-all duration-300 ease-out"
      enter-from-class="opacity-0 transform -translate-y-4 scale-95"
      enter-to-class="opacity-100 transform translate-y-0 scale-100"
      leave-active-class="transition-all duration-200 ease-in"
      leave-from-class="opacity-100 transform translate-y-0 scale-100"
      leave-to-class="opacity-0 transform -translate-y-4 scale-95"
    >
      <div class="rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl dark:border-dark-600/50 dark:bg-dark-900/95 dark:backdrop-blur-sm">
        <form @submit.prevent="handleSubmit" class="space-y-4">
          <!-- Project Name -->
          <div>
            <label class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Project name</label>
            <input 
              v-model="form.name"
              type="text"
              placeholder="Enter project name"
              class="input-field w-full"
              required
            />
            <p v-if="nameError" class="mt-1 text-xs text-red-400">
              {{ nameError }}
            </p>
          </div>

          <div v-show="companiesStore.companies.length !== 1">
            <CompanySelector v-model="form.companyId" label="Company" required />
          </div>

          <div class="grid grid-cols-1 gap-4 md:grid-cols-2">
            <div>
              <label for="project-foundry" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Foundry</label>
              <select id="project-foundry" :disabled="!listsReady" v-model="form.foundry" class="input-field w-full" required>
                <option value="">Select foundry</option>
                <option v-for="f in (metadataStore.platforms.length ? metadataStore.platforms : ['TSMC', 'Samsung', 'GlobalFoundries', 'Intel'])" :key="f" :value="f">{{ f }}</option>
              </select>
            </div>
            <div>
              <label for="project-node" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Process node</label>
              <select id="project-node" :disabled="!listsReady" v-model="form.process_node" class="input-field w-full">
                <option value="">Select node</option>
                <option v-for="n in (metadataStore.processNodes.length ? metadataStore.processNodes : ['N3', 'N5', 'N7', 'N16', 'N28'])" :key="n" :value="n">{{ n }}</option>
              </select>
            </div>
            <div>
              <label for="project-eda" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">EDA tool</label>
              <select id="project-eda" :disabled="!listsReady" v-model="form.edaTool" class="input-field w-full" required>
                <option value="">Select EDA tool</option>
                <option v-for="e in (metadataStore.edaTools.length ? metadataStore.edaTools : ['Synopsys', 'Cadence', 'Mentor'])" :key="e" :value="e">{{ e }}</option>
              </select>
            </div>
            <div>
              <label for="project-type" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Main check</label>
              <select id="project-type" :disabled="!listsReady" v-model="form.type" class="input-field w-full" required>
                <option value="">Select type</option>
                <option v-for="t in (metadataStore.types.length ? metadataStore.types : ['TapeOut', 'LintOnly'])" :key="t" :value="t">{{ t }}</option>
              </select>
            </div>
            <div>
              <label for="project-date" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Target tapeout date</label>
              <input id="project-date" v-model="form.target_tapeout_date" type="date" class="input-field w-full" />
            </div>
          </div>

          <details class="rounded-xl border border-slate-200 px-4 py-3 dark:border-dark-600">
            <summary class="cursor-pointer text-sm font-medium text-slate-700 dark:text-gray-300">More details (optional)</summary>
            <div class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div class="md:col-span-2">
                <label for="project-description" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">Description</label>
                <textarea id="project-description" v-model="form.description" placeholder="Project description" rows="3" class="input-field w-full resize-none"></textarea>
              </div>
              <div>
                <label for="project-pdk" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">PDK version</label>
                <input id="project-pdk" v-model="form.pdk_version" type="text" placeholder="e.g. 1.2.3" class="input-field w-full" />
              </div>
              <div>
                <label for="project-eda-version" class="mb-2 block text-sm font-medium text-gray-700 dark:text-gray-300">EDA tool version</label>
                <input id="project-eda-version" v-model="form.eda_tool_version" type="text" placeholder="e.g. 2024.1" class="input-field w-full" />
              </div>
            </div>
          </details>

          <p v-if="submitError" role="alert" class="text-sm text-red-600 dark:text-red-400">{{ submitError }}</p>

          <!-- Submit Button -->
          <div class="flex justify-end space-x-3 pt-4">
            <button 
              type="button"
              @click="emit('cancel')"
              class="btn-secondary px-6 py-3 rounded-lg"
            >
              Cancel
            </button>
            <button 
              type="submit"
              :disabled="submitting"
              class="btn-primary rounded-lg px-8 py-3 font-semibold"
            >
              <svg v-if="submitting" class="w-5 h-5 mr-2 animate-spin inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
              </svg>
              {{ submitting ? 'Creating...' : 'Create Project' }}
            </button>
          </div>
        </form>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { useProjectsStore, type Project } from '@/stores/projects'
import CompanySelector from '@/components/Common/CompanySelector.vue'
import { useCompaniesStore } from '@/stores/companies'
import { useMetadataStore } from '@/stores/metadata'

interface Props {
  onProjectCreated?: (project: Project) => void
}

const props = defineProps<Props>()

const projectsStore = useProjectsStore()
const showForm = ref(true)
const submitting = ref(false)
const nameError = ref('')
const submitError = ref('')
const companiesStore = useCompaniesStore()

const metadataStore = useMetadataStore()

const form = reactive({
  name: '',
  description: '',
  edaTool: '' as string,
  type: '' as string,
  companyId: '' as string,
  foundry: '',
  process_node: '',
  pdk_version: '',
  eda_tool_version: '',
  target_tapeout_date: '',
})

const emit = defineEmits(['project-created', 'cancel'])

/** Lists swap from built-in to real values when loaded; choosing earlier would lose the choice. */
const listsReady = ref(metadataStore.platforms.length > 0)
onMounted(async () => {
  try {
    if (!listsReady.value) await metadataStore.fetchMetadata()
  } finally {
    listsReady.value = true
  }
})

const toggleForm = () => {
  showForm.value = !showForm.value
  if (!showForm.value) {
    resetForm()
    emit('cancel')
  }
}

const resetForm = () => {
  form.name = ''
  form.description = ''
  form.edaTool = ''
  form.type = ''
  form.companyId = ''
  form.foundry = ''
  form.process_node = ''
  form.pdk_version = ''
  form.eda_tool_version = ''
  form.target_tapeout_date = ''
  nameError.value = ''
}

const handleSubmit = async () => {
  submitting.value = true
  nameError.value = ''
  submitError.value = ''

  try {
    const trimmedName = form.name.trim()

    if (!trimmedName) {
      throw new Error('Project name is required')
    }

    const existing = projectsStore.projects?.some(
      (p) => p.name.trim().toLowerCase() === trimmedName.toLowerCase(),
    )
    if (existing) {
      nameError.value = 'A project with this name already exists. Please choose a different name.'
      submitting.value = false
      return
    }

    if (!form.companyId || !parseInt(form.companyId)) {
      throw new Error('Please select a company')
    }

    const targetIso = form.target_tapeout_date
      ? new Date(`${form.target_tapeout_date}T00:00:00Z`).toISOString()
      : undefined

    const projectData = {
      name: trimmedName,
      description: form.description,
      platform: form.foundry, // platform and foundry are the same list; ask once
      edaTool: form.edaTool,
      type: form.type,
      status: 'active' as const,
      company_id: parseInt(form.companyId),
      foundry: form.foundry || undefined,
      process_node: form.process_node || undefined,
      pdk_version: form.pdk_version || undefined,
      eda_tool_version: form.eda_tool_version || undefined,
      target_tapeout_date: targetIso,
      created_at: '',
      updated_at: '',
    }

    const newProject = await projectsStore.createProject(projectData as any)

    emit('project-created', newProject)
    if (props.onProjectCreated) {
      props.onProjectCreated(newProject)
    }

    resetForm()
    showForm.value = false
  } catch (error: any) {
    let msg = error?.message || 'Could not create the project'
    try {
      const d = JSON.parse(msg).detail
      msg = typeof d === 'string' ? d : 'Some details are not valid. Check the form and try again.'
    } catch {
      /* already plain text */
    }
    submitError.value = msg
  } finally {
    submitting.value = false
  }
}
</script> 