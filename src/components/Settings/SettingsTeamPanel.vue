<template>
  <section class="settings-card" data-testid="settings-team">
    <div class="settings-card-body space-y-5">
      <div>
        <h2 class="text-lg font-semibold text-slate-900 dark:text-white">Organization</h2>
        <p class="text-sm text-slate-500 dark:text-gray-400">
          Seat, role, project, domain and sign-off authority are set separately. One paid seat per person — however
          many roles or projects they have. Viewers and external vendors are free. Only people you invite can join.
        </p>
      </div>

      <!-- Seats -->
      <div v-if="seats" class="rounded-xl border border-slate-200 p-4 dark:border-dark-600" data-testid="team-seats">
        <div class="flex flex-wrap items-baseline justify-between gap-2">
          <p class="text-sm font-semibold text-slate-900 dark:text-white">
            {{ PLAN_LABELS[seats.plan] || seats.plan }} plan
          </p>
          <p class="text-xs text-slate-500 dark:text-gray-400">{{ seats.utilization }}% utilization</p>
        </div>
        <div class="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div v-for="s in seatStats" :key="s.label" class="rounded-lg bg-slate-50 px-3 py-2 dark:bg-dark-800">
            <p class="text-[11px] uppercase tracking-wide text-slate-400">{{ s.label }}</p>
            <p class="text-lg font-semibold" :class="s.cls || 'text-slate-900 dark:text-white'">{{ s.value }}</p>
          </div>
        </div>
        <div class="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-dark-700">
          <div class="h-full rounded-full transition-all" :class="seatBarClass" :style="{ width: Math.min(100, seats.utilization) + '%' }"></div>
        </div>
        <p class="mt-2 text-xs text-slate-500 dark:text-gray-400">
          {{ seats.viewers }} viewer{{ seats.viewers === 1 ? '' : 's' }} · {{ seats.vendors }} vendor guest{{ seats.vendors === 1 ? '' : 's' }} (free)
          <span v-if="seats.pending_invites"> · {{ seats.pending_invites }} pending invite{{ seats.pending_invites === 1 ? '' : 's' }} hold a seat</span>
          <span v-if="seats.deactivated"> · {{ seats.deactivated }} deactivated</span>
        </p>
        <p v-if="seats.available <= 0" class="mt-2 text-xs font-medium text-amber-700 dark:text-amber-300">
          All seats are in use. Deactivate a leaver or revoke a seat to reassign it, invite people as free Viewers, or
          contact TapeOutOps to add seats.
        </p>
      </div>

      <p v-if="msg" :class="msgErr ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400'" class="text-sm">
        {{ msg }}
      </p>

      <!-- Tabs -->
      <div class="flex gap-1 overflow-x-auto overflow-y-hidden border-b border-slate-200 dark:border-dark-600">
        <button
          v-for="t in tabs"
          :key="t.key"
          type="button"
          class="-mb-px whitespace-nowrap border-b-2 px-3 py-2 text-sm font-medium"
          :class="tab === t.key
            ? 'border-emerald-500 text-emerald-700 dark:text-emerald-400'
            : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-gray-400 dark:hover:text-gray-200'"
          @click="openTab(t.key)"
        >
          {{ t.label }}
        </button>
      </div>

      <!-- ================= Members ================= -->
      <div v-if="tab === 'members'" class="space-y-5">
        <div v-if="canManage" class="flex flex-wrap gap-2">
          <button type="button" class="btn-primary px-4 py-2 text-sm" @click="showInvite = !showInvite; showBulk = false">
            {{ showInvite ? 'Close' : 'Invite people' }}
          </button>
          <button type="button" class="btn-secondary px-4 py-2 text-sm" @click="showBulk = !showBulk; showInvite = false">
            {{ showBulk ? 'Close' : 'Bulk invite' }}
          </button>
        </div>

        <!-- Invite -->
        <form v-if="showInvite" class="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-dark-600" @submit.prevent="onInvite">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-gray-300">Email</label>
            <input v-model="inv.email" type="email" required class="input-field w-full"
              :placeholder="inv.roles.includes('vendor') ? 'contact@vendor.com' : 'name@yourcompany.com'" />
          </div>
          <div>
            <p class="mb-1 text-sm font-medium text-slate-700 dark:text-gray-300">Roles</p>
            <RolePicker v-model="inv.roles" :options="grantableRoles" :vendor-locked="!feature('external_vendor_access')" />
          </div>
          <div v-if="inv.roles.includes('vendor')">
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-gray-300">Vendor company</label>
            <select v-model="inv.vendor_id" class="input-field" required>
              <option :value="null" disabled>Pick a vendor…</option>
              <option v-for="v in vendors" :key="v.id" :value="v.id">{{ v.name }}</option>
            </select>
            <p class="mt-1 text-xs text-slate-500">They'll only see specifications you share with this vendor while its NDA is active.</p>
          </div>
          <template v-else>
            <div>
              <p class="mb-1 text-sm font-medium text-slate-700 dark:text-gray-300">Project access</p>
              <ProjectPicker v-model:all="inv.all_projects" v-model:ids="inv.project_ids" :projects="projects" />
            </div>
            <div>
              <p class="mb-1 text-sm font-medium text-slate-700 dark:text-gray-300">
                Engineering domains <span class="font-normal text-slate-400">(none = all domains)</span>
              </p>
              <DomainPicker v-model="inv.eng_domains" :options="domains" />
            </div>
          </template>
          <div class="flex flex-wrap items-center justify-between gap-2">
            <p class="text-xs" :class="invitePaid && seats && seats.available <= 0 ? 'text-red-600' : 'text-slate-500'">
              {{ invitePaid
                ? `Uses 1 paid seat (${seats?.available ?? 0} available)`
                : inv.roles.includes('vendor') ? 'Free guest access — no seat' : 'Free — no seat' }}
            </p>
            <button type="submit" class="btn-primary px-4 py-2 text-sm" :disabled="busy || !inv.roles.length">Send invite</button>
          </div>
        </form>

        <!-- Bulk invite -->
        <form v-if="showBulk" class="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-dark-600" @submit.prevent="onBulk">
          <div>
            <label class="mb-1 block text-sm font-medium text-slate-700 dark:text-gray-300">People — one per line</label>
            <textarea v-model="bulk.text" rows="6" class="input-field w-full font-mono text-xs"
              placeholder="ana@yourcompany.com&#10;raj@yourcompany.com, reviewer&#10;lee@yourcompany.com, engineer, reviewer"></textarea>
            <p class="mt-1 text-xs text-slate-500">Lines without roles get the default roles below.</p>
          </div>
          <div>
            <p class="mb-1 text-sm font-medium text-slate-700 dark:text-gray-300">Default roles</p>
            <RolePicker v-model="bulk.roles" :options="grantableRoles.filter((r) => r.value !== 'vendor')" />
          </div>
          <div>
            <p class="mb-1 text-sm font-medium text-slate-700 dark:text-gray-300">Project access</p>
            <ProjectPicker v-model:all="bulk.all_projects" v-model:ids="bulk.project_ids" :projects="projects" />
          </div>
          <div class="flex items-center justify-between">
            <p class="text-xs text-slate-500">{{ bulkCount }} {{ bulkCount === 1 ? 'person' : 'people' }} · {{ seats?.available ?? 0 }} seats available</p>
            <button type="submit" class="btn-primary px-4 py-2 text-sm" :disabled="busy || !bulkCount">Invite all</button>
          </div>
          <ul v-if="bulkSkipped.length" class="text-xs text-red-600">
            <li v-for="s in bulkSkipped" :key="s.email">{{ s.email }} — {{ s.reason }}</li>
          </ul>
        </form>

        <InviteLink v-if="lastLink" :link="lastLink" :sent="lastLinkSent" @copy="copy(lastLink)" />

        <!-- People who joined before invites were required -->
        <div v-if="canManage && toReview.length" class="rounded-xl border border-amber-300 p-4 dark:border-amber-700/60" data-testid="team-review">
          <h3 class="text-sm font-semibold text-slate-800 dark:text-gray-100">Joined without an invite ({{ toReview.length }})</h3>
          <p class="mt-0.5 text-xs text-slate-500 dark:text-gray-400">Keep the people who belong here and remove the rest. Removed people can't sign in.</p>
          <ul class="mt-2 divide-y divide-slate-200 dark:divide-dark-700">
            <li v-for="m in toReview" :key="m.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span class="min-w-0 break-words text-slate-800 dark:text-gray-200">
                {{ m.email }} · <span class="text-slate-500 dark:text-gray-400">{{ m.role_labels.join(', ') }}</span>
              </span>
              <span class="flex gap-2">
                <button type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy" @click="act(() => keepMember(m.id), `Kept ${m.email}`)">Keep</button>
                <button type="button" class="btn-secondary px-2 py-1 text-xs text-red-600" :disabled="busy" @click="onDeactivate(m)">Remove</button>
              </span>
            </li>
          </ul>
        </div>

        <!-- Pending invites -->
        <div v-if="canManage && invites.length">
          <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-gray-100">Pending invites ({{ invites.length }})</h3>
          <ul class="divide-y divide-slate-200 dark:divide-dark-700">
            <li v-for="i in invites" :key="i.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span class="text-slate-800 dark:text-gray-200">
                {{ i.email }} · <span class="text-slate-500">{{ i.role_labels.join(', ') }}</span>
                <span class="ml-1 text-xs text-slate-400">{{ i.all_projects ? 'all projects' : `${i.project_ids.length} project(s)` }}</span>
              </span>
              <span class="flex gap-2">
                <button type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy" title="Makes a fresh link (the old one stops working) and re-sends the email" @click="onNewLink(i)">New link</button>
                <button type="button" class="btn-secondary px-2 py-1 text-xs" @click="act(() => revokeInvite(i.id), 'Invite revoked')">Revoke</button>
              </span>
            </li>
          </ul>
        </div>

        <!-- Members -->
        <div>
          <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-sm font-semibold text-slate-800 dark:text-gray-100">Members ({{ activeMembers.length }})</h3>
            <input v-model="search" class="input-field py-1 text-xs" placeholder="Search people…" />
          </div>
          <p v-if="loading" class="text-sm text-slate-500">Loading…</p>
          <ul v-else class="divide-y divide-slate-100 dark:divide-dark-700">
            <li v-for="m in filteredMembers" :key="m.id" class="py-3" :class="m.deactivated && 'opacity-60'">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="font-medium text-slate-900 dark:text-white">
                    {{ m.full_name || m.email }}
                    <span class="ml-1 rounded-full px-2 py-0.5 text-[11px] font-medium" :class="seatBadge(m)">{{ seatText(m) }}</span>
                  </p>
                  <p class="text-xs text-slate-500">
                    {{ m.email }}<span v-if="m.is_active === false && !m.deactivated"> · not verified yet</span>
                    · {{ m.all_projects ? 'all projects' : `${m.projects.filter((p) => p.access).length} project(s)` }}
                    <span v-if="m.eng_domains.length"> · {{ m.eng_domains.map(domainLabel).join(', ') }}</span>
                  </p>
                  <div class="mt-1 flex flex-wrap gap-1">
                    <span v-for="r in m.roles" :key="r" class="rounded-md px-1.5 py-0.5 text-[11px] font-medium" :class="roleChip(r)">
                      {{ ROLE_LABELS[r] || r }}
                    </span>
                  </div>
                </div>
                <div v-if="canManage && !m.is_superuser" class="flex flex-wrap gap-1.5">
                  <button v-if="!m.deactivated" type="button" class="btn-secondary px-2 py-1 text-xs" @click="toggleEdit(m)">
                    {{ editing?.id === m.id ? 'Cancel' : 'Edit access' }}
                  </button>
                  <button v-if="!m.deactivated && !m.licensed && m.seat !== 'guest'" type="button" class="btn-secondary px-2 py-1 text-xs"
                    :disabled="busy" @click="act(() => assignSeat(m.id), `Seat assigned to ${m.email}`)">Assign seat</button>
                  <button v-if="m.licensed && m.id !== myId" type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy"
                    @click="confirmAct(`Revoke ${m.email}'s seat? They become read-only.`, () => revokeSeat(m.id), 'Seat revoked')">Revoke seat</button>
                  <button v-if="!m.deactivated && m.id !== myId" type="button" class="btn-secondary px-2 py-1 text-xs text-red-600" :disabled="busy"
                    @click="onDeactivate(m)">Deactivate</button>
                  <button v-if="m.deactivated" type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy"
                    @click="act(() => reactivateMember(m.id), 'Reactivated (read-only until a seat is assigned)')">Reactivate</button>
                </div>
              </div>

              <!-- inline editor -->
              <div v-if="editing?.id === m.id" class="mt-3 space-y-3 rounded-lg bg-slate-50 p-3 dark:bg-dark-800">
                <div>
                  <p class="mb-1 text-xs font-medium text-slate-600 dark:text-gray-300">Roles</p>
                  <RolePicker v-model="editing.roles" :options="grantableRoles.filter((r) => r.value !== 'vendor' || m.seat === 'guest')" />
                </div>
                <div>
                  <p class="mb-1 text-xs font-medium text-slate-600 dark:text-gray-300">Engineering domains <span class="font-normal text-slate-400">(none = all)</span></p>
                  <DomainPicker v-model="editing.eng_domains" :options="domains" />
                </div>
                <label class="flex items-center gap-2 text-xs text-slate-700 dark:text-gray-300">
                  <input v-model="editing.all_projects" type="checkbox" class="accent-emerald-600" />
                  Access to all projects (off = only projects they're added to on the Projects tab)
                </label>
                <div class="flex justify-end gap-2">
                  <button type="button" class="btn-primary px-3 py-1.5 text-xs" :disabled="busy || !editing.roles.length" @click="saveEdit(m)">Save</button>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>

      <!-- ================= New companies (TapeOutOps staff) ================= -->
      <div v-else-if="tab === 'companies'" class="space-y-5" data-testid="team-companies">
        <form class="space-y-2" @submit.prevent="onInviteCompany">
          <label for="company-email" class="block text-sm font-medium text-slate-700 dark:text-gray-300">Who will run the new company's workspace?</label>
          <div class="flex flex-wrap gap-2">
            <input id="company-email" v-model="companyEmail" type="email" required class="input-field min-w-0 flex-1" placeholder="name@newcompany.com" />
            <button type="submit" class="btn-primary px-4 py-2 text-sm" :disabled="busy">Invite company</button>
          </div>
          <p class="text-xs text-slate-500 dark:text-gray-400">This person becomes the owner and invites their own team.</p>
        </form>
        <InviteLink v-if="lastLink" :link="lastLink" :sent="lastLinkSent" @copy="copy(lastLink)" />
        <div>
          <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-gray-100">Waiting to join ({{ companies.invites.length }})</h3>
          <p v-if="!companies.invites.length" class="text-sm text-slate-500 dark:text-gray-400">No company invites are open.</p>
          <ul class="divide-y divide-slate-200 dark:divide-dark-700">
            <li v-for="i in companies.invites" :key="i.id" class="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
              <span class="min-w-0 break-words text-slate-800 dark:text-gray-200">{{ i.email }}
                <span class="text-xs text-slate-500 dark:text-gray-400">{{ inviteExpiry(i) }}</span></span>
              <span class="flex gap-2">
                <button type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy" @click="onNewLink(i)">New link</button>
                <button type="button" class="btn-secondary px-2 py-1 text-xs" :disabled="busy" @click="act(() => revokeInvite(i.id), 'Invite revoked')">Revoke</button>
              </span>
            </li>
          </ul>
        </div>
        <div v-if="companies.refused.length">
          <h3 class="mb-2 text-sm font-semibold text-slate-800 dark:text-gray-100">Tried to sign up without an invite</h3>
          <ul class="divide-y divide-slate-200 dark:divide-dark-700">
            <li v-for="r in companies.refused" :key="r.email + r.when" class="flex flex-wrap justify-between gap-2 py-2 text-sm text-slate-800 dark:text-gray-200">
              <span class="min-w-0 break-words">{{ r.email }}</span>
              <span class="text-xs text-slate-500 dark:text-gray-400">{{ new Date(r.when).toLocaleString() }}</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- ================= Roles ================= -->
      <div v-else-if="tab === 'roles'" class="space-y-4">
        <div class="grid gap-2 sm:grid-cols-2">
          <div v-for="r in ROLE_ORDER" :key="r" class="rounded-lg border border-slate-200 p-3 dark:border-dark-600">
            <p class="text-sm font-semibold text-slate-900 dark:text-white">
              <span class="rounded-md px-1.5 py-0.5 text-[11px]" :class="roleChip(r)">{{ ROLE_LABELS[r] }}</span>
              <span class="ml-2 text-xs font-normal text-slate-400">{{ ['viewer', 'vendor'].includes(r) ? 'free' : 'paid seat' }}</span>
              <span v-if="r === 'vendor'" class="ml-1 rounded bg-violet-100 px-1.5 text-[10px] font-medium text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">Professional+</span>
            </p>
            <p class="mt-1 text-xs text-slate-500 dark:text-gray-400">{{ ROLE_HINTS[r] }}</p>
          </div>
        </div>
        <div class="overflow-x-auto">
          <table class="min-w-full text-left text-xs">
            <thead class="uppercase tracking-wide text-slate-400">
              <tr>
                <th class="py-1.5 pr-3">Permission</th>
                <th v-for="r in ROLE_ORDER" :key="r" class="px-1 py-1.5 text-center" :title="ROLE_LABELS[r]">{{ SHORT[r] }}</th>
              </tr>
            </thead>
            <tbody class="text-slate-700 dark:text-gray-300">
              <tr v-for="row in ROLE_MATRIX" :key="row.label" class="border-t border-slate-100 dark:border-dark-700">
                <td class="py-1.5 pr-3">{{ row.label }}</td>
                <td v-for="r in ROLE_ORDER" :key="r" class="px-1 py-1.5 text-center">
                  <span v-if="row.roles.includes(r)" class="text-emerald-600">✓</span><span v-else class="text-slate-300">—</span>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul class="list-disc space-y-1 pl-5 text-xs text-slate-500 dark:text-gray-400">
          <li>Nobody approves their own work — not even admins.</li>
          <li>Reviewers and engineers only act inside their engineering domains (DRC/LVS, STA, DFT…).</li>
          <li>Changing evidence after approval re-opens the approval; a submitted tapeout is locked.</li>
          <li>Admins manage people but approve nothing unless they also hold a reviewer or sign-off role.</li>
        </ul>
        <div class="rounded-xl border border-slate-200 p-4 dark:border-dark-600">
          <p class="mb-2 text-sm font-semibold text-slate-900 dark:text-white">Plan features</p>
          <ul class="grid gap-1.5 sm:grid-cols-2">
            <li v-for="(tier, f) in FEATURE_TIER" :key="f" class="flex items-center justify-between gap-2 text-xs">
              <span class="text-slate-700 dark:text-gray-300">{{ seats?.feature_labels?.[f] || f }}</span>
              <span v-if="feature(f)" class="rounded bg-emerald-100 px-1.5 py-0.5 font-medium text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">On</span>
              <span v-else class="rounded bg-violet-100 px-1.5 py-0.5 font-medium text-violet-700 dark:bg-violet-900/40 dark:text-violet-300">{{ tier }}</span>
            </li>
          </ul>
        </div>
      </div>

      <!-- ================= Projects ================= -->
      <div v-else-if="tab === 'projects'" class="space-y-4">
        <div class="flex flex-wrap items-center gap-2">
          <select v-model="projectId" class="input-field" @change="loadProject">
            <option :value="null" disabled>Pick a project…</option>
            <option v-for="p in projects" :key="p.id" :value="p.id">{{ p.name }}</option>
          </select>
          <span v-if="pa && !pa.can_manage" class="text-xs text-slate-500">Read-only — Tapeout Managers and admins change project members.</span>
        </div>
        <template v-if="pa">
          <div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            <div v-for="d in pa.domain_leads" :key="d.domain" class="rounded-lg border border-slate-200 p-2 text-xs dark:border-dark-600">
              <p class="font-semibold text-slate-800 dark:text-gray-100">{{ d.label }}</p>
              <p :class="d.reviewers.length ? 'text-slate-500' : 'text-amber-600'">{{ d.reviewers.join(', ') || 'No reviewer' }}</p>
            </div>
          </div>
          <p class="text-xs text-slate-500">Sign-off authority: <b>{{ pa.signoff_authorities.join(', ') || 'nobody yet' }}</b></p>
          <div class="overflow-x-auto">
            <table class="min-w-full text-left text-sm">
              <thead class="text-xs uppercase tracking-wide text-slate-400">
                <tr><th class="py-2 pr-3">Person</th><th class="py-2 pr-3">Access</th><th class="py-2 pr-3">Role on this project</th><th class="py-2">Domains</th></tr>
              </thead>
              <tbody>
                <tr v-for="p in pa.people" :key="p.user_id" class="border-t border-slate-100 align-top dark:border-dark-700">
                  <td class="py-2 pr-3">
                    <p class="font-medium text-slate-900 dark:text-white">{{ p.full_name || p.email }}</p>
                    <p class="text-xs text-slate-500">{{ viaText(p) }}</p>
                  </td>
                  <td class="py-2 pr-3">
                    <input type="checkbox" class="h-4 w-4 accent-emerald-600" :checked="p.access"
                      :disabled="!pa.can_manage || busy || p.via === 'admin'"
                      @change="saveProject(p, { access: ($event.target as HTMLInputElement).checked })" />
                  </td>
                  <td class="py-2 pr-3">
                    <select v-if="pa.can_manage && p.access && p.via !== 'admin'" class="input-field py-1 text-xs" :value="p.project_roles[0] || ''"
                      :disabled="busy" @change="saveProject(p, { roles: pick($event) })">
                      <option value="">Organization roles ({{ p.roles.map((r) => SHORT[r]).join(', ') || '—' }})</option>
                      <option v-for="r in projectRoles" :key="r" :value="r">{{ ROLE_LABELS[r] }}</option>
                    </select>
                    <span v-else class="text-xs text-slate-600 dark:text-gray-300">{{ p.access ? p.roles.map((r) => ROLE_LABELS[r]).join(', ') : '—' }}</span>
                  </td>
                  <td class="py-2">
                    <DomainPicker v-if="pa.can_manage && p.access && p.via !== 'admin'" :model-value="p.eng_domains" :options="domains" small
                      @update:model-value="(v: string[]) => saveProject(p, { eng_domains: v })" />
                    <span v-else class="text-xs text-slate-500">{{ p.eng_domains.map(domainLabel).join(', ') || 'all' }}</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </template>
      </div>

      <!-- ================= History ================= -->
      <div v-else-if="tab === 'history'">
        <p v-if="!history.length" class="text-sm text-slate-500">No permission changes yet.</p>
        <ul class="divide-y divide-slate-100 dark:divide-dark-700">
          <li v-for="h in history" :key="h.id" class="py-2 text-sm">
            <p class="text-slate-800 dark:text-gray-200">{{ h.action }}</p>
            <p class="text-xs text-slate-500">{{ h.who }} · {{ new Date(h.when).toLocaleString() }}</p>
          </li>
        </ul>
        <p class="mt-3 text-xs text-slate-400">Append-only — entries can't be edited or deleted.</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, defineComponent, h, onMounted, reactive, ref, type PropType } from 'vue'
import {
  assignSeat,
  bulkInvite,
  createInvite,
  deactivateMember,
  fetchInvites,
  fetchNewCompanies,
  fetchPermissionHistory,
  fetchProjectAccess,
  fetchTeam,
  listProjects,
  listVendors,
  inviteCompany,
  keepMember,
  newInviteLink,
  reactivateMember,
  resetProjectAccess,
  revokeInvite,
  revokeSeat,
  setProjectAccess,
  updateMember,
  FEATURE_TIER,
  PLAN_LABELS,
  ROLE_HINTS,
  ROLE_LABELS,
  ROLE_MATRIX,
  ROLE_ORDER,
  type AuditEntry,
  type Option,
  type ProjectAccess,
  type ProjectPerson,
  type Role,
  type Seats,
  type NewCompanies,
  type TeamInvite,
  type TeamMember,
} from '@/api/team'
import { useAuthStore } from '@/stores/auth'

const SHORT: Record<string, string> = {
  owner: 'Owner', org_admin: 'Admin', manager: 'Manager', engineer: 'Eng', reviewer: 'Reviewer',
  signoff: 'Sign-off', viewer: 'Viewer', vendor: 'Vendor',
}
const CHIP: Record<string, string> = {
  owner: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
  org_admin: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
  manager: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
  engineer: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
  reviewer: 'bg-violet-100 text-violet-800 dark:bg-violet-900/40 dark:text-violet-300',
  signoff: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
  viewer: 'bg-slate-100 text-slate-700 dark:bg-dark-700 dark:text-gray-300',
  vendor: 'bg-pink-100 text-pink-800 dark:bg-pink-900/40 dark:text-pink-300',
}
const roleChip = (r: string) => CHIP[r] || CHIP.viewer

/* ---- small pickers ---- */
const chipCls = (on: boolean, small = false) =>
  `cursor-pointer select-none rounded-full border ${small ? 'px-1.5 py-0 text-[10px]' : 'px-2.5 py-1 text-xs'} ${
    on
      ? 'border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300'
      : 'border-slate-200 text-slate-600 hover:border-slate-400 dark:border-dark-600 dark:text-gray-300'
  }`

const RolePicker = defineComponent({
  props: {
    modelValue: { type: Array as PropType<string[]>, required: true },
    options: { type: Array as PropType<Option[]>, required: true },
    vendorLocked: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const toggle = (v: string) => {
      let next = props.modelValue.includes(v) ? props.modelValue.filter((x) => x !== v) : [...props.modelValue, v]
      if (v === 'vendor' && next.includes('vendor')) next = ['vendor']
      else if (v !== 'vendor') next = next.filter((x) => x !== 'vendor')
      if (v !== 'viewer' && next.length > 1) next = next.filter((x) => x !== 'viewer')
      if (v === 'viewer' && next.includes('viewer')) next = ['viewer']
      emit('update:modelValue', next)
    }
    return () =>
      h('div', { class: 'flex flex-wrap gap-1.5' }, props.options.map((o) => {
        const locked = o.value === 'vendor' && props.vendorLocked
        return h('button', {
          type: 'button', title: ROLE_HINTS[o.value], disabled: locked,
          class: chipCls(props.modelValue.includes(o.value)) + (locked ? ' opacity-50 cursor-not-allowed' : ''),
          onClick: () => toggle(o.value),
        }, [o.label, o.paid === false ? ' · free' : '', locked ? ' · Professional' : ''])
      }))
  },
})

const DomainPicker = defineComponent({
  props: {
    modelValue: { type: Array as PropType<string[]>, required: true },
    options: { type: Array as PropType<Option[]>, required: true },
    small: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const toggle = (v: string) =>
      emit('update:modelValue', props.modelValue.includes(v) ? props.modelValue.filter((x) => x !== v) : [...props.modelValue, v])
    return () =>
      h('div', { class: 'flex flex-wrap gap-1' }, props.options.map((o) =>
        h('button', { type: 'button', class: chipCls(props.modelValue.includes(o.value), props.small), onClick: () => toggle(o.value) }, o.label),
      ))
  },
})

const ProjectPicker = defineComponent({
  props: {
    all: { type: Boolean, required: true },
    ids: { type: Array as PropType<number[]>, required: true },
    projects: { type: Array as PropType<{ id: number; name: string }[]>, required: true },
  },
  emits: ['update:all', 'update:ids'],
  setup(props, { emit }) {
    const toggle = (id: number) =>
      emit('update:ids', props.ids.includes(id) ? props.ids.filter((x) => x !== id) : [...props.ids, id])
    return () => h('div', { class: 'space-y-2' }, [
      h('div', { class: 'flex flex-wrap gap-1' }, [false, true].map((v) =>
        h('button', { type: 'button', 'aria-pressed': props.all === v, class: chipCls(props.all === v), onClick: () => emit('update:all', v) },
          v ? 'All projects' : 'Only chosen projects'))),
      props.all ? null : h('div', { class: 'flex max-h-40 flex-wrap gap-1 overflow-y-auto' }, props.projects.map((p) =>
        h('button', { type: 'button', 'aria-pressed': props.ids.includes(p.id), class: chipCls(props.ids.includes(p.id), true), onClick: () => toggle(p.id) }, p.name))),
      props.all || props.ids.length ? null : h('p', { class: 'text-xs text-slate-500 dark:text-gray-400' },
        'No project picked: they can sign in but see no projects until you add them.'),
    ])
  },
})
const InviteLink = defineComponent({
  props: { link: { type: String, required: true }, sent: { type: Boolean, required: true } },
  emits: ['copy'],
  setup(props, { emit }) {
    return () => h('div', { class: 'rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs dark:border-dark-600 dark:bg-dark-800' }, [
      h('p', { class: 'text-slate-700 dark:text-gray-300' },
        props.sent ? 'Email sent. You can also share this link:' : 'Email isn\'t set up on this server. Share this link with them:'),
      h('div', { class: 'mt-2 flex gap-2' }, [
        h('input', { value: props.link, readonly: true, 'aria-label': 'Invite link', class: 'input-field w-full font-mono text-xs',
          onFocus: (e: Event) => (e.target as HTMLInputElement).select() }),
        h('button', { type: 'button', class: 'btn-secondary px-3 text-xs', onClick: () => emit('copy') }, 'Copy'),
      ]),
    ])
  },
})

/* ---- state ---- */
const authStore = useAuthStore()
const myId = computed(() => Number(authStore.user?.id))

const isStaff = computed(() => !!authStore.user?.is_superuser)

const tab = ref<'members' | 'companies' | 'roles' | 'projects' | 'history'>('members')
const members = ref<TeamMember[]>([])
const invites = ref<TeamInvite[]>([])
const seats = ref<Seats | null>(null)
const roleOptions = ref<Option[]>([])
const domains = ref<Option[]>([])
const canManage = ref(false)
const canManageAdmins = ref(false)
const loading = ref(true)
const busy = ref(false)
const msg = ref('')
const msgErr = ref(false)
const search = ref('')
const projects = ref<{ id: number; name: string }[]>([])
const vendors = ref<{ id: number; name: string }[]>([])
const history = ref<AuditEntry[]>([])
const projectId = ref<number | null>(null)
const pa = ref<ProjectAccess | null>(null)

const showInvite = ref(false)
const showBulk = ref(false)
const inv = reactive({ email: '', roles: ['engineer'] as Role[], all_projects: false, project_ids: [] as number[], eng_domains: [] as string[], vendor_id: null as number | null })
const bulk = reactive({ text: '', roles: ['engineer'] as Role[], all_projects: false, project_ids: [] as number[] })
const companyEmail = ref('')
const companies = ref<NewCompanies>({ invites: [], refused: [] })
const bulkSkipped = ref<{ email: string; reason: string }[]>([])
const lastLink = ref('')
const lastLinkSent = ref(false)
const editing = ref<{ id: number; roles: Role[]; eng_domains: string[]; all_projects: boolean } | null>(null)

const tabs = computed(() => [
  { key: 'members' as const, label: 'Members' },
  ...(isStaff.value ? [{ key: 'companies' as const, label: 'New companies' }] : []),
  { key: 'roles' as const, label: 'Roles' },
  { key: 'projects' as const, label: 'Projects' },
  ...(canManage.value ? [{ key: 'history' as const, label: 'History' }] : []),
])

const projectRoles: Role[] = ['manager', 'engineer', 'reviewer', 'signoff', 'viewer']
const grantableRoles = computed(() =>
  roleOptions.value.filter((r) => canManageAdmins.value || !['owner', 'org_admin'].includes(r.value)),
)
const activeMembers = computed(() => members.value.filter((m) => !m.deactivated))
const toReview = computed(() => members.value.filter((m) => m.needs_review && m.id !== myId.value))
const inviteExpiry = (i: TeamInvite) =>
  new Date(i.expires_at) < new Date() ? 'Expired. Make a new link.' : `Valid until ${new Date(i.expires_at).toLocaleDateString()}`
const filteredMembers = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = q ? members.value.filter((m) => `${m.email} ${m.full_name || ''} ${m.role_labels.join(' ')}`.toLowerCase().includes(q)) : members.value
  return [...list].sort((a, b) => Number(a.deactivated) - Number(b.deactivated))
})
const invitePaid = computed(() => inv.roles.some((r) => !['viewer', 'vendor'].includes(r)))
const bulkCount = computed(() => bulk.text.split('\n').filter((l) => l.trim()).length)

const seatStats = computed(() => {
  const s = seats.value
  if (!s) return []
  return [
    { label: 'Purchased', value: s.seat_limit },
    { label: 'Assigned', value: s.assigned ?? s.used },
    { label: 'Pending', value: s.pending_invites },
    { label: 'Available', value: Math.max(0, s.available), cls: s.available <= 0 ? 'text-red-600' : 'text-emerald-600' },
  ]
})
const seatBarClass = computed(() => {
  const u = seats.value?.utilization ?? 0
  return u >= 100 ? 'bg-red-500' : u >= 80 ? 'bg-amber-500' : 'bg-emerald-500'
})

const feature = (f: string) => !!seats.value?.features?.[f]
const domainLabel = (d: string) => domains.value.find((o) => o.value === d)?.label || d
const seatText = (m: TeamMember) => (m.deactivated ? 'Deactivated' : m.seat === 'paid' ? 'Paid seat' : m.seat === 'guest' ? 'Guest' : 'Free')
const seatBadge = (m: TeamMember) =>
  m.deactivated ? 'bg-slate-200 text-slate-600' : m.seat === 'paid'
    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
    : 'bg-slate-100 text-slate-600 dark:bg-dark-700 dark:text-gray-300'
const viaText = (p: ProjectPerson) =>
  ({ admin: 'Organization admin', project: 'Added to this project', all_projects: 'All projects', none: 'No access' })[p.via]
const pick = (e: Event) => {
  const v = (e.target as HTMLSelectElement).value
  return v ? [v as Role] : []
}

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
    members.value = t.members || []
    canManage.value = t.can_manage
    canManageAdmins.value = t.can_manage_admins
    seats.value = t.seats
    roleOptions.value = t.roles || []
    domains.value = t.domains
    invites.value = t.can_manage ? await fetchInvites().catch(() => []) : []
    if (isStaff.value) companies.value = await fetchNewCompanies().catch(() => companies.value)
  } catch (e: any) {
    say(e?.message || 'Failed to load the organization', true)
  } finally {
    loading.value = false
  }
}

async function act(fn: () => Promise<unknown>, ok: string) {
  busy.value = true
  try {
    await fn()
    say(ok)
  } catch (e: any) {
    say(e?.message || 'That didn’t work', true)
  } finally {
    busy.value = false
    await load()
  }
}
function confirmAct(question: string, fn: () => Promise<unknown>, ok: string) {
  if (window.confirm(question)) void act(fn, ok)
}

async function openTab(t: typeof tab.value) {
  tab.value = t
  lastLink.value = ''
  if ((t === 'projects' || showInvite.value) && !projects.value.length) projects.value = await listProjects().catch(() => [])
  if (t === 'projects' && !projectId.value && projects.value.length) {
    projectId.value = projects.value[0].id
    await loadProject()
  }
  if (t === 'history') history.value = await fetchPermissionHistory().catch(() => [])
}

async function onInvite() {
  busy.value = true
  try {
    const out = await createInvite({
      email: inv.email.trim(),
      roles: inv.roles,
      all_projects: inv.all_projects,
      project_ids: inv.all_projects ? [] : inv.project_ids,
      eng_domains: inv.eng_domains,
      vendor_id: inv.roles.includes('vendor') ? inv.vendor_id : null,
    })
    lastLink.value = out.link || ''
    lastLinkSent.value = !!out.email_sent
    inv.email = ''
    say(`Invited ${out.email} as ${out.role_labels.join(', ')}`)
    await load()
  } catch (e: any) {
    say(e?.message || 'Invite failed', true)
  } finally {
    busy.value = false
  }
}

function onDeactivate(m: TeamMember) {
  confirmAct(`Deactivate ${m.email}? They can't sign in; their seat is freed and their history is kept.`, () => deactivateMember(m.id), 'Deactivated — seat freed')
}

async function onInviteCompany() {
  busy.value = true
  try {
    const out = await inviteCompany(companyEmail.value.trim())
    lastLink.value = out.link || ''
    lastLinkSent.value = !!out.email_sent
    companyEmail.value = ''
    say(`Invited ${out.email} to run their workspace`)
    await load()
  } catch (e: any) {
    say(e?.message || 'Invite failed', true)
  } finally {
    busy.value = false
  }
}

async function onNewLink(i: TeamInvite) {
  busy.value = true
  try {
    const out = await newInviteLink(i.id)
    lastLink.value = out.link || ''
    lastLinkSent.value = !!out.email_sent
    say(`New link for ${i.email}${out.email_sent ? ' — emailed' : ''}`)
  } catch (e: any) {
    say(e?.message || 'Could not make a new link', true)
  } finally {
    busy.value = false
  }
}

async function onBulk() {
  busy.value = true
  try {
    const out = await bulkInvite({ text: bulk.text, roles: bulk.roles, all_projects: bulk.all_projects, project_ids: bulk.all_projects ? [] : bulk.project_ids })
    bulkSkipped.value = out.skipped
    say(`Invited ${out.invited.length} ${out.invited.length === 1 ? 'person' : 'people'}${out.skipped.length ? ` · ${out.skipped.length} skipped` : ''}`)
    if (!out.skipped.length) bulk.text = ''
    await load()
  } catch (e: any) {
    say(e?.message || 'Bulk invite failed', true)
  } finally {
    busy.value = false
  }
}

function toggleEdit(m: TeamMember) {
  editing.value = editing.value?.id === m.id ? null
    : { id: m.id, roles: [...m.roles], eng_domains: [...m.eng_domains], all_projects: m.all_projects }
}
async function saveEdit(m: TeamMember) {
  const e = editing.value
  if (!e) return
  await act(() => updateMember(m.id, { roles: e.roles, eng_domains: e.eng_domains, all_projects: e.all_projects }), `Updated ${m.email}`)
  editing.value = null
  if (m.id === myId.value) await authStore.checkAuth?.()
}

async function loadProject() {
  if (!projectId.value) return
  try {
    pa.value = await fetchProjectAccess(projectId.value)
  } catch (e: any) {
    pa.value = null
    say(e?.message || 'Could not load project members', true)
  }
}
async function saveProject(p: ProjectPerson, patch: { access?: boolean; roles?: Role[]; eng_domains?: string[] }) {
  if (!projectId.value) return
  busy.value = true
  try {
    const body = {
      access: patch.access ?? p.access,
      roles: patch.roles ?? p.project_roles,
      eng_domains: patch.eng_domains ?? (p.via === 'project' ? p.eng_domains : []),
    }
    const same = body.access && !body.roles.length && !body.eng_domains.length && p.via !== 'none'
    pa.value = same ? await resetProjectAccess(projectId.value, p.user_id) : await setProjectAccess(projectId.value, p.user_id, body)
    say(`Updated ${p.email} on ${pa.value.project_name}`)
  } catch (e: any) {
    say(e?.message || 'Update failed', true)
  } finally {
    busy.value = false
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

onMounted(async () => {
  await load()
  projects.value = await listProjects().catch(() => [])
  if (feature('external_vendor_access') && canManage.value) vendors.value = await listVendors().catch(() => [])
})
</script>

<style scoped>
.chip {
  @apply cursor-pointer select-none rounded-full border border-slate-200 px-2.5 py-1 text-xs text-slate-600 dark:border-dark-600 dark:text-gray-300;
}
.chip-on {
  @apply border-emerald-500 bg-emerald-50 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300;
}
</style>
