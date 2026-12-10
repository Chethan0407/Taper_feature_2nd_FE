<template>
  <section class="settings-card" data-testid="settings-team">
    <div class="settings-card-body space-y-5">
      <div>
        <h2 class="text-lg font-semibold text-slate-900 dark:text-white">Team</h2>
        <p class="text-sm text-slate-500 dark:text-gray-400">
          Everyone with your company email domain works in the same workspace.
          Admins and PMs approve sign-offs, specs, waivers and checklists; engineers do the work.
        </p>
      </div>

      <p v-if="msg" :class="msgErr ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'" class="text-sm">
        {{ msg }}
      </p>

      <!-- Invite -->
      <form v-if="canManage" class="flex flex-wrap items-end gap-2" @submit.prevent="onInvite">
        <div class="min-w-[16rem] flex-1">
          <label class="mb-1 block text-sm text-slate-700 dark:text-gray-300">Invite a colleague</label>
          <input v-model="inviteEmail" type="email" required class="input-field w-full" placeholder="name@yourcompany.com" />
        </div>
        <select v-model="inviteRole" class="input-field">
          <option v-for="r in roles" :key="r.value" :value="r.value">{{ r.label }}</option>
        </select>
        <button type="submit" class="btn-primary px-4 py-2 text-sm" :disabled="busy">Send invite</button>
      </form>

      <div v-if="lastLink" class="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-dark-600 dark:bg-dark-800">
        <p class="text-slate-700 dark:text-gray-300">
          {{ lastLinkSent ? 'Email sent. You can also share this link:' : 'Email isn\'t set up on this server — share this link with them:' }}
        </p>
        <div class="mt-2 flex gap-2">
          <input :value="lastLink" readonly class="input-field w-full font-mono text-xs" @focus="($event.target as HTMLInputElement).select()" />
          <button type="button" class="btn-secondary px-3 text-xs" @click="copy(lastLink)">Copy</button>
        </div>
      </div>

      <!-- Pending invites -->
      <div v-if="canManage && invites.length">
        <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-gray-100">Pending invites</h3>
        <ul class="divide-y divide-slate-200 dark:divide-dark-700">
          <li v-for="inv in invites" :key="inv.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
            <span class="text-slate-800 dark:text-gray-200">{{ inv.email }} · <span class="text-slate-500">{{ roleLabel(inv.role) }}</span></span>
            <span class="flex gap-2">
              <button type="button" class="btn-secondary px-2 py-1 text-xs" @click="copy(inv.link)">Copy link</button>
              <button type="button" class="btn-secondary px-2 py-1 text-xs" @click="onRevoke(inv)">Revoke</button>
            </span>
          </li>
        </ul>
      </div>

      <!-- Members -->
      <div>
        <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-gray-100">Members ({{ members.length }})</h3>
        <p v-if="loading" class="text-sm text-slate-500">Loading…</p>
        <ul v-else class="divide-y divide-slate-200 dark:divide-dark-700">
          <li v-for="m in members" :key="m.id" class="flex flex-wrap items-center justify-between gap-2 py-2">
            <div>
              <p class="text-sm font-medium text-slate-900 dark:text-white">{{ m.full_name || m.email }}</p>
              <p class="text-xs text-slate-500">{{ m.email }}<span v-if="m.is_active === false"> · not verified yet</span></p>
            </div>
            <select
              v-if="canManage"
              class="input-field py-1 text-xs"
              :value="m.role || 'engineer'"
              :disabled="busy"
              @change="onRole(m, ($event.target as HTMLSelectElement).value)"
            >
              <option v-for="r in roles" :key="r.value" :value="r.value">{{ r.label }}</option>
            </select>
            <span v-else class="text-xs text-slate-600 dark:text-gray-400">{{ roleLabel(m.role) }}</span>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  createInvite,
  fetchInvites,
  fetchTeam,
  revokeInvite,
  setMemberRole,
  type TeamInvite,
  type TeamMember,
} from '@/api/team'

const roles = [
  { value: 'engineer', label: 'Engineer' },
  { value: 'pm', label: 'PM (approver)' },
  { value: 'admin', label: 'Admin (approver)' },
]
const roleLabel = (r?: string | null) => roles.find((x) => x.value === r)?.label || r || 'Engineer'

const members = ref<TeamMember[]>([])
const invites = ref<TeamInvite[]>([])
const canManage = ref(false)
const loading = ref(true)
const busy = ref(false)
const msg = ref('')
const msgErr = ref(false)
const inviteEmail = ref('')
const inviteRole = ref('engineer')
const lastLink = ref('')
const lastLinkSent = ref(false)

function say(text: string, err = false) {
  msg.value = text
  msgErr.value = err
  window.setTimeout(() => {
    if (msg.value === text) msg.value = ''
  }, 5000)
}

async function load() {
  try {
    const t = await fetchTeam()
    members.value = t.members
    canManage.value = t.can_manage
    invites.value = t.can_manage ? await fetchInvites() : []
  } catch (e: any) {
    say(e?.message || 'Failed to load team', true)
  } finally {
    loading.value = false
  }
}

async function onInvite() {
  busy.value = true
  try {
    const inv = await createInvite(inviteEmail.value.trim(), inviteRole.value)
    lastLink.value = inv.link
    lastLinkSent.value = !!inv.email_sent
    inviteEmail.value = ''
    say(`Invited ${inv.email}`)
    await load()
  } catch (e: any) {
    say(e?.message || 'Invite failed', true)
  } finally {
    busy.value = false
  }
}

async function onRole(m: TeamMember, role: string) {
  busy.value = true
  try {
    await setMemberRole(m.id, role)
    say(`${m.email} is now ${roleLabel(role)}`)
  } catch (e: any) {
    say(e?.message || 'Role change failed', true)
  } finally {
    busy.value = false
    await load()
  }
}

async function onRevoke(inv: TeamInvite) {
  try {
    await revokeInvite(inv.id)
    await load()
  } catch (e: any) {
    say(e?.message || 'Revoke failed', true)
  }
}

async function copy(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    say('Link copied')
  } catch {
    say('Copy failed — select the link and copy it', true)
  }
}

onMounted(load)
</script>
