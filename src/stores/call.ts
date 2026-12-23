/**
 * 1:1 voice calls inside team chat.
 * Audio goes peer-to-peer between the two browsers (WebRTC); the server only relays
 * ring / accept / offer / answer / ICE / hang-up signals. Nothing is recorded.
 */
import { defineStore } from 'pinia'
import { computed, ref, shallowRef } from 'vue'
import { fetchCallSignals, sendCallSignal, type CallSignal, type CallSignalKind } from '@/utils/chat-api'
import { isPrivateServer } from '@/utils/platform'

export type CallStatus = 'idle' | 'outgoing' | 'incoming' | 'connecting' | 'active' | 'ended'

const RING_TIMEOUT_MS = 30000
// Finds a route between two different networks. On a company's own server nothing may go to an outside
// service, so calls there work between people on the same office network or VPN.
const ICE_SERVERS: RTCIceServer[] = isPrivateServer ? [] : [{ urls: 'stun:stun.l.google.com:19302' }]

export const useCallStore = defineStore('call', () => {
  const status = ref<CallStatus>('idle')
  const peerId = ref<number | null>(null)
  const callId = ref<string | null>(null)
  const isCaller = ref(false)
  const muted = ref(false)
  const startedAt = ref<number | null>(null)
  const now = ref(Date.now())
  const endedReason = ref('')
  const remoteStream = shallowRef<MediaStream | null>(null)

  /** newest signal id we've handled (shared with the chat poll) */
  let sigAfter: number | null = null
  let pc: RTCPeerConnection | null = null
  let local: MediaStream | null = null
  let pendingIce: RTCIceCandidateInit[] = []
  let fastTimer: ReturnType<typeof setInterval> | null = null
  let ringTimer: ReturnType<typeof setTimeout> | null = null
  let clock: ReturnType<typeof setInterval> | null = null
  let endTimer: ReturnType<typeof setTimeout> | null = null
  let tone: { stop: () => void } | null = null
  /** set by the chat store so the call can leave a line in the conversation */
  let postToChat: ((userId: number, body: string) => void) | null = null

  const inCall = computed(() => status.value !== 'idle' && status.value !== 'ended')
  const duration = computed(() => (startedAt.value ? Math.max(0, Math.floor((now.value - startedAt.value) / 1000)) : 0))

  function setChatPoster(fn: (userId: number, body: string) => void) {
    postToChat = fn
  }
  function getSigAfter() {
    return sigAfter
  }
  function setSigAfter(v: number) {
    sigAfter = Math.max(sigAfter ?? 0, v)
  }

  // ---- tones (WebAudio, no files) -------------------------------------------------
  function playTone(kind: 'ring' | 'ringback') {
    stopTone()
    try {
      const Ctx = window.AudioContext || (window as any).webkitAudioContext
      const ctx: AudioContext = new Ctx()
      const beep = () => {
        const freqs = kind === 'ring' ? [660, 880] : [440]
        freqs.forEach((f, i) => {
          const o = ctx.createOscillator()
          const g = ctx.createGain()
          o.type = 'sine'
          o.frequency.value = f
          const t = ctx.currentTime + i * 0.22
          g.gain.setValueAtTime(0, t)
          g.gain.linearRampToValueAtTime(kind === 'ring' ? 0.12 : 0.06, t + 0.03)
          g.gain.linearRampToValueAtTime(0, t + (kind === 'ring' ? 0.2 : 0.9))
          o.connect(g).connect(ctx.destination)
          o.start(t)
          o.stop(t + 1)
        })
      }
      beep()
      const iv = setInterval(beep, kind === 'ring' ? 2200 : 3000)
      tone = { stop: () => { clearInterval(iv); void ctx.close() } }
    } catch {
      tone = null
    }
  }
  function stopTone() {
    tone?.stop()
    tone = null
  }

  // ---- signalling --------------------------------------------------------------------
  async function signal(kind: CallSignalKind, data?: unknown) {
    if (peerId.value == null || !callId.value) return
    try {
      await sendCallSignal(peerId.value, callId.value, kind, data == null ? undefined : JSON.stringify(data))
    } catch {
      /* the other side times out */
    }
  }

  function startFastPoll() {
    if (fastTimer) return
    fastTimer = setInterval(async () => {
      if (sigAfter == null) return
      try {
        const r = await fetchCallSignals(sigAfter)
        handleSignals(r.signals)
      } catch {
        /* keep trying */
      }
    }, 700)
  }
  function stopFastPoll() {
    if (fastTimer) clearInterval(fastTimer)
    fastTimer = null
  }

  // ---- WebRTC -----------------------------------------------------------------------
  async function getMic() {
    if (local) return local
    local = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false })
    return local
  }

  function makePeer() {
    pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
    pendingIce = []
    for (const t of local?.getTracks() || []) pc.addTrack(t, local!)
    pc.onicecandidate = (e) => {
      if (e.candidate) void signal('ice', e.candidate.toJSON())
    }
    pc.ontrack = (e) => {
      remoteStream.value = e.streams[0] || new MediaStream([e.track])
    }
    pc.onconnectionstatechange = () => {
      const s = pc?.connectionState
      if (s === 'connected' && status.value !== 'active') {
        status.value = 'active'
        startedAt.value = Date.now()
        stopTone()
        if (ringTimer) clearTimeout(ringTimer)
      } else if (s === 'failed') {
        void hangup('Call dropped: connection failed')
      }
    }
    return pc
  }

  async function flushIce() {
    if (!pc?.remoteDescription) return
    for (const c of pendingIce.splice(0)) {
      try { await pc.addIceCandidate(c) } catch { /* ignore */ }
    }
  }

  // ---- actions ------------------------------------------------------------------------
  async function startCall(userId: number) {
    if (inCall.value) return
    reset()
    peerId.value = userId
    callId.value = (crypto as any).randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`
    isCaller.value = true
    status.value = 'outgoing'
    startClock()
    try {
      await getMic()
    } catch {
      return finish('Microphone is blocked. Allow it in your browser to call.')
    }
    startFastPoll()
    playTone('ringback')
    await signal('ring')
    ringTimer = setTimeout(() => {
      if (status.value === 'outgoing') {
        void signal('hangup')
        postToChat?.(userId, '📞 Missed voice call')
        finish('No answer')
      }
    }, RING_TIMEOUT_MS)
  }

  async function accept() {
    if (status.value !== 'incoming') return
    stopTone()
    status.value = 'connecting'
    try {
      await getMic()
    } catch {
      await signal('decline')
      return finish('Microphone is blocked. Allow it in your browser to answer.')
    }
    makePeer()
    await signal('accept')
  }

  async function decline() {
    if (status.value !== 'incoming') return
    await signal('decline')
    finish('Declined')
  }

  async function hangup(reason = 'Call ended') {
    if (!inCall.value) return
    const wasActive = status.value === 'active'
    const secs = duration.value
    const peer = peerId.value
    const caller = isCaller.value
    const wasOutgoing = status.value === 'outgoing'
    await signal('hangup')
    if (caller && peer != null) {
      if (wasActive) postToChat?.(peer, `📞 Voice call · ${fmt(secs)}`)
      else if (wasOutgoing) postToChat?.(peer, '📞 Missed voice call')
    }
    finish(reason)
  }

  function toggleMute() {
    muted.value = !muted.value
    for (const t of local?.getAudioTracks() || []) t.enabled = !muted.value
  }

  /** Signals from the chat poll (every few seconds) or the fast call poll. */
  function handleSignals(list: CallSignal[] = []) {
    for (const s of list) {
      if (sigAfter != null && s.id <= sigAfter) continue
      setSigAfter(s.id)
      void onSignal(s)
    }
  }

  async function onSignal(s: CallSignal) {
    const data = s.data ? safeParse(s.data) : null
    if (s.kind === 'ring') {
      const age = s.created_at ? Date.now() - new Date(s.created_at).getTime() : 0
      if (age > RING_TIMEOUT_MS) return
      if (inCall.value) {
        if (s.call_id !== callId.value) void sendCallSignal(s.from_id, s.call_id, 'busy').catch(() => undefined)
        return
      }
      reset()
      peerId.value = s.from_id
      callId.value = s.call_id
      isCaller.value = false
      status.value = 'incoming'
      startClock()
      startFastPoll()
      playTone('ring')
      notify(s.from_id)
      ringTimer = setTimeout(() => {
        if (status.value === 'incoming') finish('Missed call')
      }, RING_TIMEOUT_MS)
      return
    }
    if (s.call_id !== callId.value || s.from_id !== peerId.value) return
    switch (s.kind) {
      case 'accept':
        if (!isCaller.value || status.value !== 'outgoing') return
        stopTone()
        status.value = 'connecting'
        makePeer()
        {
          const offer = await pc!.createOffer()
          await pc!.setLocalDescription(offer)
          await signal('offer', { type: offer.type, sdp: offer.sdp })
        }
        break
      case 'offer':
        if (!pc || !data) return
        await pc.setRemoteDescription(data)
        await flushIce()
        {
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          await signal('answer', { type: answer.type, sdp: answer.sdp })
        }
        break
      case 'answer':
        if (!pc || !data) return
        await pc.setRemoteDescription(data)
        await flushIce()
        break
      case 'ice':
        if (!data) return
        if (pc?.remoteDescription) {
          try { await pc.addIceCandidate(data) } catch { /* ignore */ }
        } else {
          pendingIce.push(data)
        }
        break
      case 'decline':
        if (isCaller.value && status.value === 'outgoing') postToChat?.(s.from_id, '📞 Missed voice call')
        finish('Declined')
        break
      case 'busy':
        finish('On another call')
        break
      case 'hangup':
        finish(status.value === 'incoming' ? 'Missed call' : 'Call ended')
        break
    }
  }

  // ---- helpers ------------------------------------------------------------------------
  function notify(fromId: number) {
    try {
      if (document.visibilityState === 'visible' || !('Notification' in window)) return
      if (Notification.permission === 'granted') {
        const n = new Notification('Incoming voice call', { body: 'Open TapeOutOps to answer', tag: 'tapeout-call' })
        n.onclick = () => window.focus()
      }
    } catch {
      /* ignore */
    }
    void fromId
  }

  function startClock() {
    if (clock) clearInterval(clock)
    clock = setInterval(() => (now.value = Date.now()), 1000)
  }

  function teardown() {
    stopTone()
    stopFastPoll()
    if (ringTimer) clearTimeout(ringTimer)
    ringTimer = null
    if (clock) clearInterval(clock)
    clock = null
    try { pc?.close() } catch { /* ignore */ }
    pc = null
    for (const t of local?.getTracks() || []) t.stop()
    local = null
    pendingIce = []
    remoteStream.value = null
  }

  function finish(reason: string) {
    teardown()
    endedReason.value = reason
    status.value = 'ended'
    if (endTimer) clearTimeout(endTimer)
    endTimer = setTimeout(() => {
      if (status.value === 'ended') reset()
    }, 2500)
  }

  function reset() {
    teardown()
    if (endTimer) clearTimeout(endTimer)
    endTimer = null
    status.value = 'idle'
    peerId.value = null
    callId.value = null
    isCaller.value = false
    muted.value = false
    startedAt.value = null
    endedReason.value = ''
  }

  return {
    status, peerId, callId, isCaller, muted, startedAt, duration, endedReason, remoteStream, inCall,
    startCall, accept, decline, hangup, toggleMute, handleSignals, getSigAfter, setSigAfter, setChatPoster, reset,
  }
})

function safeParse(s: string) {
  try { return JSON.parse(s) } catch { return null }
}

export function fmt(secs: number) {
  const m = Math.floor(secs / 60)
  const s = secs % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
