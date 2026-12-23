<template>
  <div class="min-h-screen app-page">
    <Sidebar />
    <div class="lg:ml-64">
      <Header />
    
    <!-- Main Content -->
      <main class="p-4 sm:p-6 lg:p-8">
        <div class="max-w-4xl mx-auto">
          <!-- Page Header -->
          <div class="mb-8 page-enter">
            <h1 class="page-title-gradient mb-1">Branding & Organization</h1>
            <p class="page-subtitle">Customize your company logo and organization details</p>
          </div>

          <!-- Settings Form -->
          <div class="module-panel module-panel-accent p-8">
            <form @submit.prevent="saveBranding" class="space-y-8">
              <!-- Company Information Section -->
              <div>
                <h2 class="text-2xl font-semibold text-gray-900 dark:text-white mb-6">Company Information</h2>
              
                <!-- Company Name (read-only - managed by Companies) -->
                <div class="mb-6">
                  <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Company Name
                  </label>
                  <input
                    v-model="form.company_name"
                    type="text"
                    readonly
                    class="input-field w-full rounded-xl px-4 py-3 text-lg bg-gray-100 dark:bg-dark-800 text-gray-500 dark:text-gray-400 cursor-not-allowed"
                    placeholder="Company name is managed in Companies"
                  />
                  <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
                    Company name is managed in the Companies module and cannot be changed here.
                  </p>
                </div>

                <!-- Logo Upload Section -->
                <div class="mb-6">
                  <label class="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Company Logo
                  </label>
                
                  <!-- Current Logo Display -->
                  <div v-if="currentLogo || logoPreview" class="mb-4">
                    <div class="flex items-center space-x-4">
                      <img 
                        :src="logoPreview || currentLogo" 
                        alt="Logo" 
                        class="h-16 w-16 object-contain rounded-lg border border-gray-200 dark:border-dark-600"
                      />
                      <div>
                        <p class="text-sm text-gray-600 dark:text-gray-400">
                          {{ logoPreview ? 'New logo (will be saved)' : 'Current logo' }}
                        </p>
                        <button 
                          v-if="canEdit"
                          type="button"
                          @click="removeLogo"
                          :disabled="loading"
                          class="text-sm text-red-500 hover:text-red-600 transition-colors"
                        >
                          {{ logoPreview ? 'Cancel' : 'Remove logo' }}
                        </button>
                      </div>
                    </div>
                  </div>

                  <p
                    v-if="!canEdit"
                    class="rounded-lg border border-gray-200 bg-gray-50 p-4 text-sm text-gray-600 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-400"
                    data-testid="logo-admin-only"
                  >
                    Only your company admin can change the logo. Everyone in your company sees it in the top-left of the app.
                  </p>

                  <!-- Logo Upload Zone -->
                  <div 
                    v-else
                    class="border-2 border-dashed border-gray-300 dark:border-dark-600 rounded-xl p-8 text-center hover:border-neon-blue transition-colors cursor-pointer"
                    :class="{ 'border-neon-blue bg-blue-50 dark:bg-blue-900/20': isDragOver }"
                    @click="triggerFileInput"
                    @dragover.prevent="isDragOver = true"
                    @dragleave.prevent="isDragOver = false"
                    @drop.prevent="handleFileDrop"
                  >
                    <div class="space-y-4">
                      <div class="mx-auto w-12 h-12 bg-gray-100 dark:bg-dark-800 rounded-full flex items-center justify-center">
                        <svg class="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"/>
                        </svg>
                      </div>
                      <div>
                        <p class="text-lg font-medium text-gray-900 dark:text-white">
                          {{ logoUploadText }}
                        </p>
                        <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">
                          PNG, JPG, or SVG up to 5MB · a transparent background looks best
                        </p>
                      </div>
                    </div>
                  </div>

                  <!-- Hidden File Input -->
                  <input
                    ref="fileInput"
                    type="file"
                    accept="image/png,image/jpeg,image/svg+xml"
                    class="hidden"
                    @change="handleFileSelect"
                  />

                  <!-- Upload Progress -->
                  <div v-if="uploading" class="mt-4">
                    <div class="flex items-center space-x-3">
                      <div class="animate-spin w-5 h-5 border-2 border-neon-blue border-t-transparent rounded-full"></div>
                      <span class="text-sm text-gray-600 dark:text-gray-400">Uploading logo...</span>
                    </div>
                  </div>

                  <!-- Upload Error -->
                  <div v-if="uploadError" class="mt-4 p-3 bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-lg">
                    <p class="text-sm text-red-600 dark:text-red-400">{{ uploadError }}</p>
                  </div>
                </div>
              </div>

              <!-- Save Button -->
              <div class="flex items-center justify-between pt-6 border-t border-gray-200 dark:border-dark-700">
                <div class="flex items-center space-x-4">
                  <button
                    type="submit"
                    v-if="canEdit"
                    :disabled="loading || !hasChanges"
                    class="btn-primary px-8 py-3 text-base font-semibold flex items-center space-x-2 transition-transform active:scale-95"
                  >
                    <span v-if="loading" class="animate-spin">⏳</span>
                    <span v-else>💾</span>
                    <span>{{ loading ? 'Saving...' : 'Save Changes' }}</span>
                  </button>
                
                  <button
                    v-if="hasChanges"
                    type="button"
                    @click="resetForm"
                    :disabled="loading"
                    class="px-6 py-3 text-gray-600 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
                  >
                    Reset
                  </button>
                </div>
              </div>

              <!-- Success/Error Messages — only after Save Changes -->
              <transition name="fade">
                <div v-if="success" class="p-4 bg-green-100 dark:bg-green-900/30 border border-green-200 dark:border-green-800 rounded-xl">
                  <p class="text-green-600 dark:text-green-400 font-medium">✅ Branding settings saved successfully!</p>
                </div>
              </transition>

              <transition name="fade">
                <div v-if="error" class="p-4 bg-red-100 dark:bg-red-900/30 border border-red-200 dark:border-red-800 rounded-xl">
                  <p class="text-red-600 dark:text-red-400 font-medium">❌ {{ error }}</p>
                </div>
              </transition>
            </form>
          </div>
        </div>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import Header from '@/components/Layout/Header.vue'
import Sidebar from '@/components/Layout/Sidebar.vue'

import { apiClient } from '@/utils/api-client'
import { useBrandingStore } from '@/stores/branding'
import { applyBrandTheme } from '@/utils/brand-theme'

interface BrandingSettings {
  company_name: string
  logo_url?: string
  primary_color: string
  secondary_color: string
}

const brandingStore = useBrandingStore()

// Form state
const form = ref<BrandingSettings>({
  company_name: '',
  logo_url: '',
  primary_color: '#10b981',
  secondary_color: '#34d399'
})

// UI state
const loading = ref(false)
const uploading = ref(false)
const error = ref('')
const success = ref(false)
const uploadError = ref('')
const isDragOver = ref(false)
const fileInput = ref<HTMLInputElement>()

// Track selected logo file (not yet uploaded)
const selectedLogoFile = ref<File | null>(null)
const logoPreview = ref<string | null>(null) // Preview URL for selected file

// Original values for change detection
const originalValues = ref<BrandingSettings | null>(null)
const currentLogo = ref('')
const canEdit = ref(true)

// Computed properties
const hasChanges = computed(() => {
  if (!originalValues.value) return false
  return (
    selectedLogoFile.value !== null ||
    form.value.logo_url !== (originalValues.value.logo_url || '')
  )
})

const logoUploadText = computed(() => {
  if (uploading.value) return 'Uploading...'
  if (currentLogo.value) return 'Click or drag to replace logo'
  return 'Click or drag to upload logo'
})

// Methods
const fetchBrandingSettings = async () => {
  loading.value = true
  error.value = ''
  
  try {
    const response = await apiClient('/settings/branding/')
    
    if (!response.ok) {
      if (response.status === 401 && (response as any).isAuthError) {
        error.value = 'Authentication failed. Please refresh the page or log in again.'
        return
      }
      const errorText = await response.text()
      let errorMsg = 'Failed to load branding settings'
      try {
        const errorData = JSON.parse(errorText)
        errorMsg = errorData.detail || errorData.message || errorMsg
      } catch {
        errorMsg = errorText || errorMsg
      }
      throw new Error(errorMsg)
    }
    
    const data = await response.json()
    form.value = {
      company_name: data.company_name || '',
      logo_url: data.logo_url || '',
      primary_color: data.primary_color || '#10b981',
      secondary_color: data.secondary_color || '#34d399'
    }
    
    originalValues.value = { ...form.value }
    currentLogo.value = data.logo_url || ''
    canEdit.value = data.can_edit !== false
    
    // Apply branding to UI on load
    applyBrandingToUI(form.value)
    updateGlobalBranding(form.value)
    
  } catch (e: any) {
    error.value = e.message || 'Failed to load branding settings'
  } finally {
    loading.value = false
  }
}

const saveBranding = async () => {
  loading.value = true
  error.value = ''
  success.value = false
  uploadError.value = ''
  
  try {
    let logoUrl = form.value.logo_url // Keep existing logo if not changed
    
    // Step 1: Upload logo first if a new file was selected
    if (selectedLogoFile.value) {
      try {
        uploading.value = true
        const formData = new FormData()
        formData.append('file', selectedLogoFile.value)
        
        const logoResponse = await apiClient('/settings/branding/logo', {
          method: 'POST',
          body: formData
        })
        
        if (!logoResponse.ok) {
          const errorText = await logoResponse.text()
          let errorMsg = 'Logo upload failed'
          try {
            const errorData = JSON.parse(errorText)
            errorMsg = errorData.detail || errorData.message || errorMsg
          } catch {
            errorMsg = errorText || errorMsg
          }
          throw new Error(errorMsg)
        }
        
        const logoData = await logoResponse.json()
        logoUrl = logoData.logo_url
        form.value.logo_url = logoUrl || ''
        currentLogo.value = logoUrl || ''
        selectedLogoFile.value = null // Clear selected file after successful upload
        logoPreview.value = null // Clear preview after successful upload
        
      } catch (e: any) {
        uploadError.value = e.message || 'Logo upload failed'
        // Don't throw - allow saving other fields even if logo upload fails
        console.error('Logo upload error:', e)
      } finally {
        uploading.value = false
      }
    }
    
    // Step 2: Update branding settings (logo only — color scheme UI removed)
    const updateData: Record<string, string> = {}
    
    // Include logo_url if we have one (either existing or newly uploaded)
    if (logoUrl) {
      updateData.logo_url = logoUrl
    }
    
    const response = await apiClient('/settings/branding/', {
      method: 'PUT',
      body: JSON.stringify(updateData)
    })
    
    if (!response.ok) {
      const errorText = await response.text()
      let errorMsg = 'Failed to save branding settings'
      try {
        const errorData = JSON.parse(errorText)
        errorMsg = errorData.detail || errorData.message || errorMsg
      } catch {
        errorMsg = errorText || errorMsg
      }
      throw new Error(errorMsg)
    }
    
    const updatedData = await response.json()
    
    // Step 3: Update form with response data
    form.value = {
      company_name: form.value.company_name,
      logo_url: updatedData.logo_url || form.value.logo_url,
      primary_color: updatedData.primary_color || form.value.primary_color,
      secondary_color: updatedData.secondary_color || form.value.secondary_color
    }
    
    // Update current logo display
    if (updatedData.logo_url) {
      currentLogo.value = updatedData.logo_url
    }
    
    // Update original values to reflect saved state
    originalValues.value = { ...form.value }
    
    // Step 4: Apply branding to UI immediately
    applyBrandingToUI(updatedData)
    
    // Step 5: Update global store
    updateGlobalBranding(updatedData)
    
    // Step 6: Show success message
    success.value = true
    
    // Hide success message after 5 seconds
    setTimeout(() => {
      success.value = false
    }, 5000)
    
  } catch (e: any) {
    error.value = e.message || 'Failed to save branding settings'
    // Keep form data on error - don't clear inputs
  } finally {
    loading.value = false
  }
}

// Apply branding changes to UI immediately
const applyBrandingToUI = (branding: BrandingSettings) => {
  applyBrandTheme({
    primary_color: branding.primary_color,
    secondary_color: branding.secondary_color,
  })

  if (branding.company_name) {
    document.title = `${branding.company_name} - TapeOutOps`
  }
}

// Update global branding store
const updateGlobalBranding = (branding: BrandingSettings) => {
  if (brandingStore) {
    brandingStore.company_name = branding.company_name
    brandingStore.logo_url = branding.logo_url || ''
    if (branding.primary_color) {
      brandingStore.brand_color = branding.primary_color
      brandingStore.primary_color = branding.primary_color
    }
    if (branding.secondary_color) {
      brandingStore.secondary_color = branding.secondary_color
    }
    brandingStore.syncTheme()
  }
}

const triggerFileInput = () => {
  fileInput.value?.click()
}

const handleFileSelect = (event: Event) => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) {
    handleLogoFileSelection(file)
  }
}

const handleFileDrop = (event: DragEvent) => {
  isDragOver.value = false
  const files = event.dataTransfer?.files
  if (files && files.length > 0) {
    handleLogoFileSelection(files[0])
  }
}

const handleLogoFileSelection = (file: File) => {
  // Validate file
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml', 'image/gif', 'image/webp']
  const maxSize = 5 * 1024 * 1024 // 5MB
  
  uploadError.value = ''
  
  if (!allowedTypes.includes(file.type)) {
    uploadError.value = 'Invalid file type. Allowed: PNG, JPG, JPEG, GIF, SVG, WEBP'
    return
  }
  
  if (file.size > maxSize) {
    uploadError.value = 'File size must be less than 5MB'
    return
  }
  
  // Store the file for upload when "Save Changes" is clicked
  selectedLogoFile.value = file
  
  // Show preview immediately for better UX
  const reader = new FileReader()
  reader.onload = (e) => {
    logoPreview.value = e.target?.result as string
  }
  reader.readAsDataURL(file)
  
  // Clear file input to allow selecting the same file again
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

const removeLogo = () => {
  // If there's a preview, just clear the selection
  if (logoPreview.value) {
    selectedLogoFile.value = null
    logoPreview.value = null
  } else {
    // Otherwise, remove the current logo
    currentLogo.value = ''
    form.value.logo_url = ''
  }
  uploadError.value = ''
  // Clear file input
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

const resetForm = () => {
  if (originalValues.value) {
    form.value = { ...originalValues.value }
    currentLogo.value = originalValues.value.logo_url || ''
  }
  selectedLogoFile.value = null
  logoPreview.value = null
  error.value = ''
  uploadError.value = ''
  // Clear file input
  if (fileInput.value) {
    fileInput.value.value = ''
  }
}

// Lifecycle
onMounted(() => {
  fetchBrandingSettings()
})
</script>

<style scoped>
.fade-enter-active, .fade-leave-active {
  transition: opacity 0.3s ease;
}
.fade-enter-from, .fade-leave-to {
  opacity: 0;
}
</style> 