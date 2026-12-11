<template>
  <section class="settings-card" data-testid="settings-team">
    <div class="settings-card-body space-y-6">
      <div>
        <h2 class="text-lg font-semibold text-slate-900 dark:text-white">Team & seats</h2>
        <p class="text-sm text-slate-500 dark:text-gray-400">
          Everyone with your company email domain shares this workspace. Paid seats are for people who create,
          do, review or approve tapeout work — Viewers are free and read-only.
        </p>
      </div>

      <!-- Seats -->
      <div v-if="seats" class="rounded-xl border border-slate-200 p-4 dark:border-dark-600" data-testid="team-seats">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            {{ planName }} plan · {{ seats.used + seats.pending_invites }} of {{ seats.seat_limit }} seats used
          </p>
          <p class="text-xs text-slate-500 dark:text-gray-400">
            {{ seats.viewers }} viewer{{ seats.viewers === 1 ? '' : 's' }} (free)
            <span v-if="seats.pending_invites"> · {{ seats.pending_invites }} pending invite{{ seats.pending_invites === 1 ? '' : 's' }} hold a seat</span>
          </p>
        </div>
        <div class="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-dark-700">
          <div class="h-full rounded-full transition-all" :class="seatBarClass" :style="{ width: seatPct + '%' }"></div>
        </div>
        <p v-if="seats.available === 0" class="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
          All seats are in use. Add people as Viewers (free), free up a seat, or contact us to upgrade.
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
          <option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}{{ r.paid ? '' : ' (free)' }}</option>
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
            <span class="text-slate-800 dark:text-gray-200">{{ inv.email }} · <span class="text-slate-500">{{ ROLE_LABELS[inv.role] || inv.role }}</span></span>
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
        <div v-else class="overflow-x-auto">
          <table class="min-w-full text-left text-sm">
            <thead class="text-xs uppercase tracking-wide text-slate-400">
              <tr>
                <th class="py-2 pr-3">Person</th>
                <th class="py-2 pr-3">Role</th>
                <th class="py-2 pr-3" title="Manage people, roles and seats. Grants no approval rights.">Admin</th>
                <th class="py-2" title="Final tapeout sign-off: the FOUNDRY gate and submitting to the foundry.">Final sign-off</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in members" :key="m.id" class="border-t border-slate-100 dark:border-dark-700">
                <td class="py-2 pr-3">
                  <p class="font-medium text-slate-900 dark:text-white">{{ m.full_name || m.email }}</p>
                  <p class="text-xs text-slate-500">
                    {{ m.email }}<span v-if="m.is_active === false"> · not verified yet</span>
                    <span v-if="!m.paid_seat"> · free seat</span>
                  </p>
                </td>
                <td class="py-2 pr-3">
                  <select
                    v-if="canManage && !m.is_superuser"
                    class="input-field py-1 text-xs"
                    :value="m.role"
                    :disabled="busy"
                    @change="onUpdate(m, { role: ($event.target as HTMLSelectElement).value as WorkRole })"
                  >
                    <option v-for="r in roleOptions" :key="r.value" :value="r.value">{{ r.label }}</option>
                  </select>
                  <span v-else class="text-xs text-slate-700 dark:text-gray-300">{{ ROLE_LABELS[m.role] || m.role }}</span>
                </td>
                <td class="py-2 pr-3">
                  <input
                    type="checkbox"
                    class="h-4 w-4 accent-emerald-600"
                    :checked="m.is_org_admin"
                    :disabled="!canManage || busy || m.is_superuser"
                    @change="onUpdate(m, { is_org_admin: ($event.target as HTMLInputElement).checked })"
                  />
                </td>
                <td class="py-2">
                  <input
                    type="checkbox"
                    class="h-4 w-4 accent-emerald-600"
                    :checked="m.final_signoff"
                    :disabled="!canManage || busy || m.is_superuser || !['lead', 'approver'].includes(m.role)"
                    :title="['lead', 'approver'].includes(m.role) ? '' : 'Only a Project lead or Approver can hold final sign-off'"
                    @change="onUpdate(m, { final_signoff: ($event.target as HTMLInputElement).checked })"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- What each role can do -->
      <details class="rounded-xl border border-slate-200 p-4 text-sm dark:border-dark-600">
        <summary class="cursor-pointer font-semibold text-slate-800 dark:text-gray-100">What each role can do</summary>
        <div class="mt-3 overflow-x-auto">
          <table class="min-w-full text-left text-xs">
            <thead class="uppercase tracking-wide text-slate-400">
              <tr>
                <th class="py-1.5 pr-3">Permission</th>
                <th class="py-1.5 pr-3">Admin</th>
                <th class="py-1.5 pr-3">Project lead</th>
                <th class="py-1.5 pr-3">Engineer</th>
                <th class="py-1.5 pr-3">Approver</th>
                <th class="py-1.5">Viewer</th>
              </tr>
            </thead>
            <tbody class="text-slate-700 dark:text-gray-300">
              <tr v-for="row in matrix" :key="row[0]" class="border-t border-slate-100 dark:border-dark-700">
                <td class="py-1.5 pr-3">{{ row[0] }}</td>
                <td v-for="(c, i) in row.slice(1)" :key="i" class="py-1.5 pr-3">{{ c }}</td>
              </tr>
            </tbody>
          </table>
          <p class="mt-2 text-xs text-slate-500 dark:text-gray-400">
            * only when the Final sign-off switch is on. Admin is a switch on top of a role — it never grants approvals
            by itself. Nobody approves their own work unless they're the company's only approver (then it's flagged in the audit trail).
          </p>
        </div>
      </details>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  createInvite,
  fetchInvites,
  fetchTeam,
  revokeInvite,
  updateMember,
  ROLE_LABELS,
  type RoleOption,
  type Seats,
  type TeamInvite,
  type TeamMember,
  type WorkRole,
} from '@/api/team'
import { useAuthStore } from '@/stores/auth'

const authStore = useAuthStore()

const members = ref<TeamMember[]>([])
const invites = ref<TeamInvite[]>([])
const seats = ref<Seats | null>(null)
const roleOptions = ref<RoleOption[]>([
  { value: 'lead', label: 'Project lead', paid: true },
  { value: 'engineer', label: 'Engineer', paid: true },
  { value: 'approver', label: 'Approver', paid: true },
  { value: 'viewer', label: 'Viewer', paid: false },
])
const canManage = ref(false)
const loading = ref(true)
const busy = ref(false)
const msg = ref('')
const msgErr = ref(false)
const inviteEmail = ref('')
const inviteRole = ref<WorkRole>('engineer')
const lastLink = ref('')
const lastLinkSent = ref(false)

const matrix = [
  ['Manage users & seats', '✓', '—', '—', '—', '—'],
  ['Create projects', '✓', '✓', '—', '—', '—'],
  ['Assign checklists', '✓', '✓', '—', '—', '—'],
  ['Submit check results', '—', '✓', '✓', '—', '—'],
  ['Upload evidence', '—', '✓', '✓', '—', '—'],
  ['Approve checks', '—', '✓', '—', '✓', '—'],
  ['Final tapeout sign-off', '—', '✓*', '—', '✓*', '—'],
  ['View project status', '✓', '✓', '✓', '✓', '✓'],
]

const planName = computed(() => {
  const p = seats.value?.plan || 'team'
  return p.charAt(0).toUpperCase() + p.slice(1)
})
const seatPct = computed(() => {
  const s = seats.value
  if (!s || !s.seat_limit) return 0
  return Math.min(100, Math.round(((s.used + s.pending_invites) / s.seat_limit) * 100))
})
const seatBarClass = computed(() =>
  seatPct.value >= 100 ? 'bg-red-500' : seatPct.value >= 80 ? 'bg-amber-500' : 'bg-emerald-500',
)

function say(text: string, err = false) {
  msg.value = text
  msgErr.value = err
  window.setTimeout(() => {
    if (msg.value === text) msg.value = ''
  }, 6000)
}

async function load() {
  try {
    const t = await fetchTeam()
    members.value = t.members
    canManage.value = t.can_manage
    seats.value = t.seats
    if (t.roles?.length) roleOptions.value = t.roles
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
    say(`Invited ${inv.email} as ${ROLE_LABELS[inv.role] || inv.role}`)
    await load()
  } catch (e: any) {
    say(e?.message || 'Invite failed', true)
  } finally {
    busy.value = false
  }
}

async function onUpdate(m: TeamMember, patch: { role?: WorkRole; is_org_admin?: boolean; final_signoff?: boolean }) {
  busy.value = true
  try {
    const out = await updateMember(m.id, patch)
    say(`Updated ${m.email}: ${ROLE_LABELS[out.role] || out.role}${out.is_org_admin ? ' · admin' : ''}${out.final_signoff ? ' · final sign-off' : ''}`)
    if (m.id === Number(authStore.user?.id)) await authStore.checkAuth?.()
  } catch (e: any) {
    say(e?.message || 'Update failed', true)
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
