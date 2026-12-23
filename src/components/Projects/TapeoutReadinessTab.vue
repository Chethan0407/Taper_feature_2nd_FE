<template>
  <div data-testid="tapeout-readiness-tab" class="space-y-8">
    <div v-if="loading" class="py-16 text-center text-sm text-slate-500 dark:text-gray-400">
      Loading tapeout readiness…
    </div>

    <div v-else-if="fatalError" class="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6">
      <h3 class="text-lg font-semibold text-amber-100">Readiness board unavailable</h3>
      <p class="mt-2 text-sm text-amber-100/80">{{ fatalError }}</p>
      <p class="mt-2 text-xs text-amber-100/60">
        This tracks program readiness (gates, freeze, gaps). It does not run DRC/LVS or submit to a foundry MES.
      </p>
      <button type="button" class="btn-secondary mt-4 px-4 py-2 text-sm" @click="reload">Retry</button>
    </div>

    <template v-else>
      <!-- Header strip -->
      <section v-if="show('readiness', 'signoffs')" class="settings-card">
        <div class="settings-card-body !gap-6">
          <div class="flex flex-wrap items-center justify-between gap-4">
            <p class="text-sm text-slate-500 dark:text-gray-400">
              Upload DRC, LVS and STA reports and TapeOutOps reads the result. The tools themselves run outside TapeOutOps.
            </p>
            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                class="btn-secondary px-4 py-2 text-sm disabled:opacity-50"
                :disabled="pdfBusy"
                data-testid="readiness-signoff-pdf"
                @click="downloadPdf"
              >
                {{ pdfBusy ? 'Building PDF…' : 'Download sign-off PDF' }}
              </button>
              <p v-if="confirmUnfreeze" class="w-full text-right text-xs text-orange-700 dark:text-orange-300">
                Unfreezing means the design is changing: DRC, LVS, STA, IR/EM and DFT sign-offs go back to pending.
              </p>
              <button
                v-if="canFreeze"
                type="button"
                class="btn-primary px-4 py-2 text-sm disabled:opacity-50"
                :disabled="freezeBusy"
                data-testid="readiness-freeze-btn"
                @click="toggleFreeze"
              >
                {{ freezeBusy ? 'Working…' : isFrozen ? (confirmUnfreeze ? 'Confirm: reset sign-offs' : 'Unfreeze design') : 'Freeze design' }}
              </button>
            </div>
          </div>

        </div>
      </section>

      <!-- Blockers -->
      <section v-if="section === 'all'" class="settings-card" data-testid="readiness-blockers">
        <div class="settings-card-body">
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">All blockers</h3>
          <p v-if="!blockers.length" class="text-sm text-slate-500 dark:text-gray-400">No blockers reported.</p>
          <ul v-else class="divide-y divide-slate-200 dark:divide-dark-700">
            <li v-for="(b, idx) in blockers" :key="b.id ?? idx" class="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
              <div class="min-w-0">
                <p class="flex items-center gap-2 font-medium text-slate-900 dark:text-white">
                  <span class="h-2 w-2 shrink-0 rounded-full bg-red-500"></span>
                  {{ itemText(b) }}
                </p>
                <p v-if="itemDetail(b)" class="mt-0.5 pl-4 text-sm text-slate-600 dark:text-gray-400">{{ itemDetail(b) }}</p>
              </div>
              <span v-if="b.severity" :class="severityBadgeClass(String(b.severity))">{{ b.severity }}</span>
            </li>
          </ul>
        </div>
      </section>

      <!-- Gaps -->
      <section v-if="show('readiness') && (extraGaps.length || gapsError)" class="settings-card" data-testid="readiness-gaps">
        <div class="settings-card-body">
          <h3 class="text-lg font-semibold text-slate-900 dark:text-white">Other gaps</h3>
          <p class="text-sm text-slate-500 dark:text-gray-400">Not blocking, but still incomplete.</p>
          <p v-if="gapsError" class="text-sm text-amber-400">{{ gapsError }}</p>
          <ul v-else class="mt-2 space-y-2">
            <li
              v-for="(g, idx) in extraGaps"
              :key="g.id ?? idx"
              class="rounded-xl border border-slate-200 px-3 py-2 dark:border-dark-600"
            >
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="font-medium text-slate-900 dark:text-white">{{ itemText(g) }}</p>
                  <p v-if="itemDetail(g)" class="text-sm text-slate-600 dark:text-gray-400">{{ itemDetail(g) }}</p>
                </div>
                <span v-if="g.severity" :class="severityBadgeClass(String(g.severity))">{{ g.severity }}</span>
                <span v-else-if="g.category" class="text-xs text-slate-500">{{ g.category }}</span>
              </div>
            </li>
          </ul>
        </div>
      </section>

      <!-- Gate cards -->
      <section v-if="show('signoffs')" data-testid="readiness-gates">
        <div class="mb-4 flex items-end justify-between gap-3">
          <div>
            <h3 class="text-lg font-semibold text-slate-900 dark:text-white">Sign-offs</h3>
            <p class="text-sm text-slate-500 dark:text-gray-400">
              {{ matrixLocked
                ? 'This tapeout was sent to the foundry, so its sign-offs are locked.'
                : 'Upload the tool report, then a reviewer approves it. Every decision is recorded.' }}
            </p>
          </div>
          <button type="button" class="text-sm font-medium text-neon-blue hover:underline" @click="reloadGates">
            Refresh
          </button>
        </div>

        <p v-if="gatesError || matrixError" class="mb-3 text-sm text-amber-600 dark:text-amber-400">{{ gatesError || matrixError }}</p>

        <div v-if="!displayGates.length" class="rounded-2xl border border-dashed border-slate-300 py-10 text-center text-sm text-slate-500 dark:border-dark-600">
          No sign-offs for this project yet.
        </div>

        <div v-else class="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          <article
            v-for="gate in displayGates"
            :key="String(gate.id)"
            class="settings-card"
            :data-testid="`signoff-gate-${gateLabel(gate)}`"
          >
            <div class="settings-card-body !gap-3">
              <div class="flex items-start justify-between gap-2">
                <div>
                  <h4 class="font-semibold text-slate-900 dark:text-white">{{ gateLabel(gate).replace('IR_EM', 'IR/EM') }}</h4>
                  <p v-if="rowFor(gate)?.owner" class="text-xs text-slate-500">{{ rowFor(gate)!.owner }}</p>
                </div>
                <span v-if="gate.is_stale" class="status-badge status-badge--warning">re-run needed</span>
                <span v-else :class="statusBadgeClass(gate.status || 'pending')">{{ gate.status || 'pending' }}</span>
              </div>
              <p
                v-if="gate.is_stale"
                class="rounded-lg border border-orange-300 bg-orange-50 px-3 py-2 text-xs text-orange-900 dark:border-orange-500/30 dark:bg-orange-500/10 dark:text-orange-200"
              >
                This {{ gate.status }} result is from before the design freeze. Re-run on the frozen design and upload the new report.
              </p>
              <p
                v-else-if="gate.report_summary?.invalidated && (gate.status || 'pending') === 'pending'"
                class="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-700 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-300"
              >
                Reset because the {{ gate.report_summary.invalidated.replace('design ', 'design was ') }} — previous result no longer counts.
              </p>
              <p class="text-xs text-slate-500">
                Tool: {{ gate.tool_name || '—' }}
                <span v-if="gate.tool_version"> · {{ gate.tool_version }}</span>
              </p>

              <div
                v-if="gate.report_summary"
                class="rounded-lg border px-3 py-2 text-sm"
                :class="summaryBoxClass(gate.report_summary.verdict)"
                data-testid="gate-report-summary"
              >
                <p class="font-medium">
                  {{ gate.report_summary.headline || gate.report_summary.reason || 'Report stored' }}
                </p>
                <ul
                  v-if="gate.report_summary.failing_rules?.length"
                  class="mt-1.5 space-y-0.5 font-mono text-xs"
                >
                  <li
                    v-for="r in gate.report_summary.failing_rules.slice(0, 5)"
                    :key="r.rule"
                    class="flex justify-between gap-3"
                  >
                    <span :class="r.waived ? 'line-through opacity-60' : ''">{{ r.rule }}</span>
                    <span>{{ r.count }}<span v-if="r.waived" class="ml-1 not-italic">waived</span></span>
                  </li>
                  <li v-if="gate.report_summary.failing_rules.length > 5" class="opacity-70">
                    +{{ gate.report_summary.failing_rules.length - 5 }} more rules
                  </li>
                </ul>
                <p class="mt-1 text-xs opacity-75">
                  <template v-if="gateEvidence(gate.id)">
                    <button
                      type="button"
                      class="underline decoration-dotted hover:opacity-100"
                      :title="`SHA-256 ${gateEvidence(gate.id)!.sha256}`"
                      @click="onDownloadEvidence(gate.id)"
                    >{{ gate.report_name || gateEvidence(gate.id)!.file_name }}</button>
                    <span class="font-mono"> · {{ gateEvidence(gate.id)!.sha256.slice(0, 10) }}</span> ·
                  </template>
                  <span v-else-if="gate.report_name">{{ gate.report_name }} · </span>
                  {{ gate.reviewed_by === AUTO_REVIEWER ? 'Status read from report' : isCleared(gate) ? 'Report attached' : gate.reviewed_by ? `Set by ${personName(gate.reviewed_by)}` : 'Not reviewed' }}
                </p>
              </div>

              <p v-if="isCleared(gate) && gate.reviewed_by" class="text-xs text-slate-500">
                {{ gate.reviewed_by === AUTO_REVIEWER ? 'Passed by the report' : `Signed off by ${personName(gate.reviewed_by)}` }}<template v-if="rowFor(gate)?.when"> · {{ fmtWhen(rowFor(gate)!.when) }}</template>
              </p>

              <div class="mt-auto flex flex-wrap items-center gap-x-3 gap-y-2 pt-1">
                <button
                  v-if="canApproveNow(gate)"
                  type="button"
                  class="btn-primary !px-3 !py-1.5 text-xs disabled:opacity-50"
                  :disabled="gateBusyId === gate.id"
                  @click="approveGate(gate)"
                >
                  Approve
                </button>
                <label
                  v-if="may(gate, 'can_upload')"
                  class="cursor-pointer rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                >
                  {{ gate.report_name ? 'Replace report' : 'Upload report' }}
                  <input
                    type="file"
                    class="hidden"
                    :disabled="gateBusyId === gate.id"
                    @change="onUpload($event, gate)"
                  />
                </label>
                <button
                  v-if="may(gate, 'can_mark_fail') && gate.status !== 'fail'"
                  type="button"
                  class="text-xs text-slate-500 hover:text-red-600 hover:underline disabled:opacity-50 dark:hover:text-red-400"
                  :disabled="gateBusyId === gate.id"
                  @click="setGateStatus(gate, 'fail')"
                >
                  Mark fail
                </button>
                <button
                  v-if="may(gate, 'can_approve') && !gate.report_name && !isCleared(gate)"
                  type="button"
                  class="text-xs text-slate-500 hover:text-slate-900 hover:underline disabled:opacity-50 dark:hover:text-white"
                  :disabled="gateBusyId === gate.id"
                  @click="approveWithoutReport(gate)"
                >
                  {{ confirmNoReport === gate.id ? 'Click again to confirm' : 'Approve without a report' }}
                </button>
              </div>
              <p v-if="gateHint(gate)" class="text-xs text-slate-500">{{ gateHint(gate) }}</p>
            </div>
          </article>
        </div>
      </section>

      <p v-if="actionMessage" class="text-sm" :class="actionIsError ? 'text-red-400' : 'text-emerald-400'">
        {{ actionMessage }}
      </p>
    </template>

    <TapeoutOpsExtras
      v-if="!loading && extrasParts.length"
      :class="section === 'all' ? 'mt-8' : ''"
      :parts="extrasParts"
      :project-id="projectId"
      @changed="onExtrasChanged"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { statusBadgeClass, severityBadgeClass } from '@/utils/status-badge'
import { personName } from '@/utils/tapeout-live'
import { useAuthStore } from '@/stores/auth'
import TapeoutOpsExtras from '@/components/Projects/TapeoutOpsExtras.vue'
import {
  fetchProjectReadiness,
  fetchProjectGaps,
  fetchSignoffGates,
  freezeProject,
  unfreezeProject,
  patchSignoffGate,
  uploadSignoffGateReport,
  downloadSignoffReport,
  fetchProjectEvidence,
  downloadEvidence,
  type EvidenceFile,
  type ProjectReadiness,
  type ProjectGap,
  type SignoffGate,
  type ReadinessBlocker,
} from '@/utils/readiness-api'
import {
  fetchSignoffMatrix,
  approveSignoffGate,
  type SignoffMatrixRow,
} from '@/api/product-surfaces'

const props = defineProps<{
  projectId: string | number
  foundry?: string
  processNode?: string
  pdkVersion?: string
  projectTapeoutStatus?: string
  projectName?: string
  /** Which part of the board to show; each tape-out tab shows one. */
  section?: 'all' | 'readiness' | 'signoffs' | 'waivers' | 'foundry'
}>()

const section = computed(() => props.section || 'all')
function show(...parts: string[]) {
  return section.value === 'all' || parts.includes(section.value)
}
const extrasParts = computed<string[]>(() => {
  if (section.value === 'all') return ['waivers', 'packages', 'submissions', 'fab-lots']
  if (section.value === 'waivers') return ['waivers']
  if (section.value === 'foundry') return ['packages', 'submissions', 'fab-lots']
  return []
})

const authStore = useAuthStore()
const loading = ref(true)
const fatalError = ref('')
const readiness = ref<ProjectReadiness | null>(null)
const gaps = ref<ProjectGap[]>([])
/** Gaps that aren't already listed as blockers (the API returns the same items). */
const extraGaps = computed(() => {
  const shown = new Set(blockers.value.map((b) => itemText(b).toLowerCase()))
  return gaps.value.filter((g) => !shown.has(itemText(g).toLowerCase()))
})

/** Who owns the gate, when it was signed off, and what this person may do with it. */
const matrixById = computed(() => new Map(matrixRows.value.map((r) => [String(r.gate_id), r])))
function rowFor(gate: SignoffGate) {
  return matrixById.value.get(String(gate.id))
}
const FALLBACK_PERM = { can_upload: 'upload_evidence', can_mark_fail: 'execute_checks', can_approve: 'approve_checks' } as const
/** The server decides per project and gate; older servers don't say, so fall back to the person's role. */
function may(gate: SignoffGate, action: keyof typeof FALLBACK_PERM) {
  if (matrixLocked.value) return false
  return rowFor(gate)?.[action] ?? authStore.can(FALLBACK_PERM[action])
}
function isCleared(gate: SignoffGate) {
  return ['pass', 'waived'].includes(String(gate.status || '').toLowerCase()) && !gate.is_stale
}
function canApproveNow(gate: SignoffGate) {
  return may(gate, 'can_approve') && !!gate.report_name && !gate.is_stale && !isCleared(gate) && !rowFor(gate)?.approve_blocked_reason
}
function gateHint(gate: SignoffGate) {
  if (matrixLocked.value || isCleared(gate) || gate.is_stale || !gate.report_name) return ''
  if (may(gate, 'can_approve')) return rowFor(gate)?.approve_blocked_reason || ''
  return gate.status === 'fail' ? '' : 'Waiting for a reviewer to approve.'
}
function fmtWhen(v?: string | null) {
  if (!v) return '—'
  const d = new Date(v)
  return isNaN(d.getTime()) ? v : d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
}
const gapsError = ref('')
const gates = ref<SignoffGate[]>([])
const gatesError = ref('')
const freezeBusy = ref(false)
const pdfBusy = ref(false)
const AUTO_REVIEWER = 'TapeOutOps (read from report)'
const gateBusyId = ref<string | number | null>(null)
const actionMessage = ref('')
const actionIsError = ref(false)

const matrixRows = ref<SignoffMatrixRow[]>([])
const matrixLocked = ref(false)
const canFreeze = ref(authStore.can('manage_readiness'))
const matrixError = ref('')
const confirmNoReport = ref<string | number | null>(null)

const isFrozen = computed(() => Boolean(readiness.value?.is_design_frozen))

const scoreLabel = computed(() => {
  const s = readiness.value?.readiness_score
  if (s == null || Number.isNaN(Number(s))) return '—'
  return `${Number(s)}%`
})

const blockers = computed<ReadinessBlocker[]>(() => {
  const list = readiness.value?.blockers
  return Array.isArray(list) ? list : []
})

const profile = computed(() => ({
  foundry: readiness.value?.foundry || props.foundry || '',
  node: readiness.value?.process_node || readiness.value?.node || props.processNode || '',
  pdk: readiness.value?.pdk_version || props.pdkVersion || '',
}))

const DEFAULT_GATE_TYPES = ['DRC', 'LVS', 'STA', 'IR_EM', 'DFT']

const displayGates = computed(() => {
  if (gates.value.length) return gates.value
  // Fall back to readiness.gates summary if list endpoint empty
  const summary = readiness.value?.gates
  if (Array.isArray(summary) && summary.length) {
    return summary.map((g, i) => ({
      id: g.id ?? `summary-${i}`,
      gate_type: g.gate_type || g.type || g.name,
      status: g.status,
      tool_name: g.tool_name,
      tool_version: g.tool_version,
    })) as SignoffGate[]
  }
  return []
})

function gateLabel(gate: SignoffGate) {
  return String(gate.gate_type || gate.type || gate.name || gate.id || 'Gate')
}

/** Blockers/gaps come back either as plain strings or as {title, message} objects. */
function tidyBlocker(t: string): string {
  return t
    .replace(/\bIR_EM\b/g, 'IR/EM')
    .replace(/\bPACKAGING\b/g, 'Packaging')
    .replace(/\bFOUNDRY\b/g, 'Foundry')
    .replace(/^(.+?) gate is pending$/, '$1 has no report yet')
    .replace(/(\d+) (\w+)\(s\)/g, (_, n, w) => `${n} ${w}${Number(n) === 1 ? '' : 's'}`)
}
function itemText(item: unknown): string {
  if (typeof item === 'string') return tidyBlocker(item)
  const o = (item || {}) as Record<string, unknown>
  return tidyBlocker(String(o.title || o.message || o.description || o.code || '—'))
}
function itemDetail(item: unknown): string {
  if (typeof item === 'string') return ''
  const o = (item || {}) as Record<string, unknown>
  const main = itemText(item)
  const d = String(o.message || o.description || '')
  return d && d !== main ? d : ''
}

function flash(msg: string, isError = false) {
  actionMessage.value = msg
  actionIsError.value = isError
  window.setTimeout(() => {
    if (actionMessage.value === msg) actionMessage.value = ''
  }, 4000)
}

async function loadReadiness() {
  readiness.value = await fetchProjectReadiness(props.projectId)
  // Lets the live header above the tabs pick up gate and waiver changes made here.
  window.dispatchEvent(new Event('readiness-updated'))
}

async function loadGaps() {
  gapsError.value = ''
  try {
    gaps.value = await fetchProjectGaps(props.projectId)
  } catch (e: any) {
    gapsError.value = e?.message || 'Failed to load gaps'
    gaps.value = []
  }
}

const evidence = ref<EvidenceFile[]>([])

function gateEvidence(gateId: number): EvidenceFile | undefined {
  return evidence.value.find((e) => e.owner_type === 'signoff_gate' && e.owner_id === gateId && !e.superseded)
}

async function onDownloadEvidence(gateId: number) {
  const ev = gateEvidence(gateId)
  if (!ev) return
  try {
    await downloadEvidence(ev)
  } catch (e: any) {
    gatesError.value = e?.message || 'Download failed'
  }
}

async function loadGates() {
  gatesError.value = ''
  fetchProjectEvidence(props.projectId).then((r) => (evidence.value = r)).catch(() => (evidence.value = []))
  try {
    gates.value = await fetchSignoffGates(props.projectId)
  } catch (e: any) {
    gatesError.value = e?.message || 'Failed to load gates'
    gates.value = []
  }
}

async function loadMatrix() {
  matrixError.value = ''
  try {
    const data = await fetchSignoffMatrix(props.projectId)
    matrixRows.value = Array.isArray(data.gates) ? data.gates : []
    matrixLocked.value = data.locked === true
    canFreeze.value = data.can_freeze ?? authStore.can('manage_readiness')
  } catch (e: any) {
    matrixError.value = e?.message || 'Failed to load sign-off matrix'
    matrixRows.value = []
  }
}

async function approveGate(gate: SignoffGate) {
  gateBusyId.value = gate.id
  try {
    await approveSignoffGate(props.projectId, gate.id)
    flash(`${gateLabel(gate)} approved`)
    await Promise.all([loadMatrix(), loadGates(), loadReadiness()])
  } catch (e: any) {
    flash(e?.message || 'Approve failed', true)
  } finally {
    gateBusyId.value = null
  }
}

/** Some checks have no tool report; ask twice so it's never an accident. */
function approveWithoutReport(gate: SignoffGate) {
  if (confirmNoReport.value === gate.id) {
    confirmNoReport.value = null
    void approveGate(gate)
    return
  }
  confirmNoReport.value = gate.id
  window.setTimeout(() => {
    if (confirmNoReport.value === gate.id) confirmNoReport.value = null
  }, 5000)
}

async function reload() {
  loading.value = true
  fatalError.value = ''
  try {
    await Promise.all([loadReadiness(), loadGaps(), loadGates(), loadMatrix()])
  } catch (e: any) {
    fatalError.value = e?.message || 'Failed to load readiness board'
  } finally {
    loading.value = false
  }
}

async function reloadGates() {
  await loadGates()
}

const confirmUnfreeze = ref(false)

async function toggleFreeze() {
  if (isFrozen.value && !confirmUnfreeze.value) {
    confirmUnfreeze.value = true
    window.setTimeout(() => (confirmUnfreeze.value = false), 6000)
    return
  }
  confirmUnfreeze.value = false
  freezeBusy.value = true
  try {
    if (isFrozen.value) {
      const res: any = await unfreezeProject(props.projectId)
      const reset: string[] = res?.reset_gates || []
      flash(reset.length ? `Design unfrozen — ${reset.join(', ')} reset to pending` : 'Design unfrozen')
      await loadGates()
    } else {
      await freezeProject(props.projectId)
      flash('Design frozen — sign-offs from before now need a re-run on the frozen design')
    }
    await Promise.all([loadReadiness(), loadGates(), loadMatrix()])
  } catch (e: any) {
    flash(e?.message || 'Freeze action failed', true)
  } finally {
    freezeBusy.value = false
  }
}

async function setGateStatus(gate: SignoffGate, status: string) {
  gateBusyId.value = gate.id
  try {
    await patchSignoffGate(props.projectId, gate.id, {
      status,
      tool_name: gate.tool_name || undefined,
    })
    flash(`${gateLabel(gate)} marked ${status}`)
    await Promise.all([loadGates(), loadMatrix(), loadReadiness()])
  } catch (e: any) {
    flash(e?.message || 'Failed to update gate', true)
  } finally {
    gateBusyId.value = null
  }
}

async function onUpload(ev: Event, gate: SignoffGate) {
  const input = ev.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file) return
  gateBusyId.value = gate.id
  try {
    const updated = await uploadSignoffGateReport(props.projectId, gate.id, file, {
      tool_name: gate.tool_name || undefined,
    })
    const s = updated?.report_summary
    flash(
      s && s.verdict !== 'unknown'
        ? `${gateLabel(gate)}: ${s.headline} → ${updated.status}`
        : `Report saved for ${gateLabel(gate)} — couldn't read a result, a reviewer has to check it`,
      Boolean(s && s.verdict === 'fail'),
    )
    await Promise.all([loadGates(), loadMatrix(), loadReadiness()])
  } catch (e: any) {
    flash(e?.message || 'Upload failed', true)
  } finally {
    gateBusyId.value = null
  }
}

function summaryBoxClass(verdict?: string) {
  if (verdict === 'pass') return 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
  if (verdict === 'fail') return 'border-red-500/30 bg-red-500/10 text-red-800 dark:text-red-200'
  if (verdict === 'waived') return 'border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-200'
  return 'border-slate-300 bg-slate-50 text-slate-700 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-300'
}

async function downloadPdf() {
  pdfBusy.value = true
  try {
    const savedTo = await downloadSignoffReport(props.projectId, props.projectName || `project_${props.projectId}`)
    if (savedTo) flash(`Sign-off PDF saved to ${savedTo.replace(/^.*\/(Downloads\/)/, '$1')}`)
  } catch (e: any) {
    flash(e?.message || 'Could not build the sign-off PDF', true)
  } finally {
    pdfBusy.value = false
  }
}

async function onExtrasChanged() {
  try {
    await loadReadiness()
  } catch {
    /* ignore */
  }
}

watch(
  () => props.projectId,
  () => {
    if (props.projectId != null && props.projectId !== '') reload()
  },
)

onMounted(() => {
  void DEFAULT_GATE_TYPES
  reload()
})
</script>
