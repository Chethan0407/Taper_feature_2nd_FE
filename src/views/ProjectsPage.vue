<template>
  <div class="min-h-screen app-page">
    <Sidebar />
    
    <div class="lg:ml-64">
      <Header />
      
      <main class="p-4 sm:p-6 lg:p-8">
        <!-- Page Header -->
        <div class="mb-8 flex items-center justify-between page-enter">
          <div>
            <h1 class="page-title-gradient mb-1">Projects</h1>
            <p class="page-subtitle">Manage your tapeout projects and configurations</p>
          </div>
          <div class="flex items-center gap-3">
            <button
              v-if="!showCreateForm && !hasSample"
              class="btn-secondary"
              :disabled="sampleBusy"
              data-testid="try-sample-project"
              @click="openSampleProject"
            >
              {{ sampleBusy ? 'Setting up…' : 'Try sample project' }}
            </button>
            <button
              v-if="!showCreateForm && authStore.canCreateProjects"
              class="btn-primary"
              title="Project leads and admins create projects"
              @click="handleOpenCreate"
            >
              + New Project
            </button>
          </div>
        </div>
        <div v-if="showCreateForm" class="fixed inset-0 z-50 flex items-center justify-center bg-black bg-opacity-60 p-4">
          <div class="mx-auto max-h-[90vh] w-full max-w-2xl overflow-y-auto">
            <CreateProjectInline @project-created="handleProjectCreated" @cancel="handleCloseCreate" />
          </div>
        </div>
        <div v-else>
        <!-- Loading State -->
        <div v-if="projectsStore.loading && projectsStore.projects.length === 0" class="flex justify-center items-center py-12">
          <div class="text-center">
            <svg class="w-12 h-12 text-neon-blue animate-spin mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
            <p class="text-gray-400">Loading projects...</p>
          </div>
        </div>

        <!-- Error State -->
        <div v-else-if="projectsStore.error && projectsStore.projects.length === 0" class="text-center py-12">
          <svg class="w-16 h-16 text-red-400 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <h3 class="text-xl font-semibold text-red-400 mb-2">Failed to Load Projects</h3>
          <p class="text-gray-400 mb-4">{{ projectsStore.error }}</p>
          <button @click="projectsStore.loadProjects()" class="btn-primary">
            Try Again
          </button>
        </div>

        <!-- Projects Grid -->
        <div v-else-if="filteredProjects.length > 0" class="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          <ProjectCard 
            v-for="project in filteredProjects" 
            :key="project.id" 
            :project="project"
            @click="handleProjectClick"
            @edit="handleProjectEdit"
            @delete="handleProjectDelete"
          />
        </div>

        <!-- Empty State -->
        <div v-else class="text-center py-12">
            <svg class="w-16 h-16 text-gray-400 dark:text-gray-600 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
          </svg>
          <h3 class="text-xl font-semibold text-gray-400 mb-2">No Projects Yet</h3>
          <p class="text-gray-500 mb-6">Create your first project — or open a ready-made sample tapeout to see sign-off gates, waivers and the sign-off PDF in action.</p>
          <div class="flex flex-wrap justify-center gap-3">
            <button class="btn-primary" :disabled="sampleBusy" @click="openSampleProject">
              {{ sampleBusy ? 'Setting up…' : 'Open sample project' }}
            </button>
            <button class="btn-secondary" @click="handleOpenCreate">+ New Project</button>
          </div>
          <p v-if="sampleError" class="mt-4 text-sm text-red-500">{{ sampleError }}</p>
          </div>
        </div>

        <!-- Success Toast -->
        <div v-if="showSuccessToast" class="fixed bottom-4 right-4 bg-green-500/90 backdrop-blur-sm text-white px-6 py-3 rounded-xl shadow-2xl z-50">
          <div class="flex items-center space-x-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7"/>
            </svg>
            <span>{{ successMessage }}</span>
          </div>
        </div>

        <!-- Error Toast -->
        <div v-if="showErrorToast" class="fixed bottom-4 right-4 bg-red-500/90 backdrop-blur-sm text-white px-6 py-3 rounded-xl shadow-2xl z-50">
          <div class="flex items-center space-x-2">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
            </svg>
            <span>{{ errorMessage }}</span>
          </div>
        </div>

        <ProjectEditModal
          v-if="showEditModal && editingProject"
          :project="editingProject"
          @close="closeEditModal"
          @updated="handleProjectUpdated"
        />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import Sidebar from '@/components/Layout/Sidebar.vue'
import Header from '@/components/Layout/Header.vue'
import CreateProjectInline from '@/components/Projects/CreateProjectInline.vue'
import { useAuthStore } from '@/stores/auth'
import ProjectCard from '@/components/Projects/ProjectCard.vue'
import ProjectEditModal from '@/components/Projects/ProjectEditModal.vue'
import { onMounted, ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { useProjectsStore, type Project } from '@/stores/projects'
import { ensureCompany } from '@/utils/ensure-company'
import { createSampleProject } from '@/utils/readiness-api'

const authStore = useAuthStore()
const router = useRouter()

const SAMPLE_PREFIX = 'Demo · 28nm Edge-AI SoC'
const sampleBusy = ref(false)
const sampleError = ref('')
const hasSample = computed(() => projectsStore.projects.some((p) => String(p.name || '').startsWith(SAMPLE_PREFIX)))

async function openSampleProject() {
  sampleBusy.value = true
  sampleError.value = ''
  try {
    if (!(await ensureCompany())) return
    const res = await createSampleProject()
    await projectsStore.loadProjects()
    router.push({ path: `/projects/${res.project_id}`, query: { tab: 'readiness' } })
  } catch (e: any) {
    sampleError.value = e?.message || 'Could not create the sample project'
    alert(sampleError.value)
  } finally {
    sampleBusy.value = false
  }
}
const projectsStore = useProjectsStore()
const showSuccessToast = ref(false)
const successMessage = ref('Project created successfully!')
const showErrorToast = ref(false)
const errorMessage = ref('')
const showEditModal = ref(false)
const editingProject = ref<Project | null>(null)
const showCreateForm = ref(false)

onMounted(async () => {
  await projectsStore.loadProjects()
})

const filteredProjects = computed(() =>
  projectsStore.projects
)

const handleOpenCreate = async () => {
  if (await ensureCompany()) showCreateForm.value = true
}
const handleCloseCreate = () => {
  showCreateForm.value = false
}
const handleProjectCreated = async (_project: Project) => {
  showCreateForm.value = false
  successMessage.value = 'Project created successfully!'
  showSuccessToast.value = true;
  await projectsStore.loadProjects();
  setTimeout(() => {
    showSuccessToast.value = false;
  }, 3000);
};

const handleProjectClick = (project: Project) => {
  console.log('🔍 handleProjectClick called with project:', project)
  console.log('🔍 Project type:', typeof project)
  console.log('🔍 Project ID:', project?.id)
  console.log('🔍 Project ID type:', typeof project?.id)
  
  if (!project) {
    console.error('❌ No project provided')
    return
  }
  
  if (!project.id) {
    console.error('❌ Project has no ID:', project)
    return
  }
  
  const projectId = String(project.id)
  console.log('🚀 Navigating to project:', projectId)
  console.log('🚀 Navigation path:', `/projects/${projectId}`)
  
  // Use router.push with explicit path
  router.push({ 
    name: 'ProjectDetails',
    params: { id: projectId }
  }).then(() => {
    console.log('✅ Navigation successful to project:', projectId)
  }).catch((error) => {
    console.error('❌ Navigation failed:', error)
    // Fallback: try direct path navigation
    window.location.href = `/projects/${projectId}`
  })
}

const handleProjectEdit = (project: Project) => {
  editingProject.value = project;
  showEditModal.value = true;
}

const handleProjectDelete = async (project: Project) => {
  if (confirm(`Are you sure you want to delete "${project.name}"?`)) {
    try {
      await projectsStore.deleteProject(project.id)
      // Reload projects list to ensure we have the latest data from backend
      await projectsStore.loadProjects()
      // Show success toast with correct message
      successMessage.value = 'Project deleted successfully!'
      showSuccessToast.value = true
      setTimeout(() => {
        showSuccessToast.value = false
      }, 3000)
    } catch (error: any) {
      console.error('Failed to delete project:', error)
      // Reload projects list even on error to sync with backend
      await projectsStore.loadProjects()
      // Show error toast
      errorMessage.value = error.message || 'Failed to delete project'
      showErrorToast.value = true
      setTimeout(() => {
        showErrorToast.value = false
      }, 3000)
    }
  }
}

const closeEditModal = () => {
  showEditModal.value = false;
  editingProject.value = null;
}

const handleProjectUpdated = async () => {
  showEditModal.value = false;
  editingProject.value = null;
  await projectsStore.loadProjects();
  successMessage.value = 'Project updated successfully!'
  showSuccessToast.value = true;
  setTimeout(() => { showSuccessToast.value = false; }, 3000);
}
</script> 