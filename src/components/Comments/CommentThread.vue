<template>
  <section data-testid="comments" aria-label="Comments">
    <p v-if="loading" class="py-4 text-sm text-zinc-500">Loading comments…</p>
    <div v-else-if="loadError" class="py-4 text-sm text-zinc-500">
      {{ loadError }}
      <button type="button" class="ml-1 font-medium text-zinc-900 underline dark:text-white" @click="load()">Try again</button>
    </div>
    <p v-else-if="!comments.length" class="py-4 text-sm text-zinc-500">
      No comments yet.<template v-if="canWrite"> Start the conversation. Type @ to alert a teammate.</template>
    </p>
    <ol v-else ref="listEl" class="space-y-5">
      <li v-for="c in comments" :key="c.id" class="flex gap-3" data-testid="comment">
        <img v-if="avatarOf(c)" :src="avatarOf(c)!" alt="" class="h-8 w-8 shrink-0 rounded-full object-cover" />
        <span v-else class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold" :class="avatarTone(c.author_id)" aria-hidden="true">{{ initials(nameOf(c)) }}</span>
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-baseline gap-x-2">
            <span class="text-sm font-medium text-zinc-900 dark:text-white" :title="c.user_email || undefined">{{ nameOf(c) }}</span>
            <time class="text-xs text-zinc-500" :datetime="c.created_at" :title="new Date(c.created_at).toLocaleString()">{{ relativeTime(c.created_at, now) }}</time>
            <span v-if="c.updated_at" class="text-xs text-zinc-500">edited</span>
          </div>
          <form v-if="editing === c.id && secondsLeft(c)" class="mt-1.5" @submit.prevent="saveEdit(c)">
            <textarea v-model="editText" rows="3" maxlength="5000" class="input-field w-full resize-y text-sm" aria-label="Edit comment" @keydown.esc.stop="editing = null" />
            <div class="mt-2 flex gap-2">
              <button type="submit" class="btn-primary" :disabled="busy || !editText.trim()">Save</button>
              <button type="button" class="btn-secondary" @click="editing = null">Cancel</button>
              <span class="self-center text-xs tabular-nums text-zinc-500">{{ secondsLeft(c) }}s left</span>
            </div>
          </form>
          <template v-else>
            <p class="mt-0.5 whitespace-pre-wrap break-words text-sm leading-relaxed text-zinc-700 dark:text-zinc-300"><template v-for="(part, i) in parts(c.content)" :key="i"><span v-if="part.name" class="rounded bg-zinc-100 px-1 font-medium text-zinc-900 dark:bg-zinc-800 dark:text-white" :title="part.text">@{{ part.name }}</span><template v-else>{{ part.text }}</template></template></p>
            <div v-if="canWrite && c.author_id === myId && secondsLeft(c)" class="mt-1 flex items-center gap-3 text-xs text-zinc-500">
              <template v-if="deleting === c.id">
                <span>Delete this comment?</span>
                <button type="button" class="font-medium text-red-600 hover:underline dark:text-red-400" :disabled="busy" @click="remove(c)">Delete</button>
                <button type="button" class="hover:text-zinc-900 dark:hover:text-white" @click="deleting = null">Keep</button>
              </template>
              <template v-else>
                <button type="button" class="hover:text-zinc-900 dark:hover:text-white" @click="startEdit(c)">Edit</button>
                <button type="button" class="hover:text-zinc-900 dark:hover:text-white" @click="deleting = c.id">Delete</button>
                <span class="tabular-nums text-zinc-400 dark:text-zinc-600" title="A comment can be changed in its first 60 seconds">{{ secondsLeft(c) }}s</span>
              </template>
            </div>
          </template>
        </div>
      </li>
    </ol>

    <form v-if="canWrite && !loading && !loadError" class="mt-5" @submit.prevent="post">
      <textarea
        ref="box"
        v-model="draft"
        rows="3"
        maxlength="5000"
        class="input-field w-full resize-y text-sm"
        placeholder="Write a comment. Type @ to alert a teammate."
        aria-label="Write a comment"
        data-testid="comment-input"
        @input="findMention"
        @click="findMention"
        @blur="query = null"
        @keydown="onKey"
      />
      <ul
        v-if="suggestions.length"
        ref="menu"
        class="mt-1 max-h-44 w-72 max-w-full overflow-y-auto rounded-lg border border-zinc-200 bg-white py-1 shadow-sm dark:border-zinc-700 dark:bg-zinc-900"
        role="listbox"
        aria-label="Teammates"
        data-testid="mention-list"
      >
        <li
          v-for="(p, i) in suggestions"
          :key="p.id"
          role="option"
          :aria-selected="i === picked"
          class="cursor-pointer px-3 py-1.5"
          :class="i === picked ? 'bg-zinc-100 dark:bg-zinc-800' : ''"
          @mousedown.prevent="mention(p)"
          @mousemove="picked = i"
        >
          <span class="block truncate text-sm text-zinc-900 dark:text-white">{{ p.name }}</span>
          <span class="block truncate text-xs text-zinc-500">{{ p.email }}</span>
        </li>
      </ul>
      <p v-if="nobody" class="mt-1 rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-500 dark:border-zinc-700" role="status" data-testid="mention-none">{{ nobody }}</p>
      <div class="mt-2 flex items-center gap-3">
        <button type="submit" class="btn-primary" :disabled="busy || !draft.trim()">{{ busy ? 'Saving…' : 'Comment' }}</button>
        <span class="hidden text-xs text-zinc-500 sm:inline">{{ isMac ? '⌘' : 'Ctrl' }} + Enter to send</span>
      </div>
    </form>
    <p v-else-if="!canWrite && !loading" class="mt-4 text-xs text-zinc-500">Your account is view only, so you can read comments but not write them.</p>
    <p v-if="notice" class="mt-2 text-sm text-amber-700 dark:text-amber-400" role="status">{{ notice }}</p>
    <p v-if="actionError" class="mt-2 text-sm text-red-600 dark:text-red-400" role="alert">{{ actionError }}</p>
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { avatarTone, initials } from '@/components/Chat/chatFormat'
import { useAuthStore } from '@/stores/auth'
import { deleteComment, editComment, fetchComments, fetchPeople, postComment, type CommentTarget, type MentionPerson, type TeamComment } from '@/utils/comments-api'
import { relativeTime } from '@/utils/tapeout-live'

const props = defineProps<{ type: CommentTarget; id: string | number }>()
const emit = defineEmits<{ count: [n: number] }>()

const REFRESH_MS = 15_000
const auth = useAuthStore()
const myId = computed(() => Number(auth.user?.id))
const canWrite = computed(() => !auth.isViewer)
const isMac = /Mac|iPhone|iPad/.test(navigator.platform)

const comments = ref<TeamComment[]>([])
const people = ref<MentionPerson[]>([])
const loading = ref(true)
const loadError = ref('')
const actionError = ref('')
const notice = ref('')
const busy = ref(false)
const now = ref(Date.now())
const tick = ref(Date.now())
const draft = ref('')
const box = ref<HTMLTextAreaElement | null>(null)
const listEl = ref<HTMLElement | null>(null)
const editing = ref<number | null>(null)
const editText = ref('')
const deleting = ref<number | null>(null)

const nameOf = (c: TeamComment) => (c.author_name && c.author_name !== 'Unknown' ? c.author_name : c.user_email || 'Former teammate')
const avatarOf = (c: TeamComment) => people.value.find((p) => p.id === c.author_id)?.avatar_url

/** Editing and deleting are possible for a short time only. Counted from when the server told us, so a wrong clock here doesn't matter. */
const secondsLeft = (c: TeamComment) => Math.max(0, Math.ceil(((c.changeUntil || 0) - tick.value) / 1000))
const received = (c: TeamComment): TeamComment => ({ ...c, changeUntil: Date.now() + (c.change_seconds_left || 0) * 1000 })

/** quiet: a background refresh; keep what is on screen if it fails. */
async function load(quiet = false) {
  const { type, id } = props
  if (!quiet) {
    loading.value = true
    loadError.value = ''
  }
  try {
    const rows = await fetchComments(type, id)
    if (type !== props.type || id !== props.id || (quiet && busy.value)) return
    comments.value = rows.map(received)
    tick.value = Date.now()
    now.value = Date.now()
  } catch (e) {
    if (!quiet && id === props.id) loadError.value = e instanceof Error ? e.message : 'Comments could not be loaded.'
  } finally {
    if (!quiet && id === props.id) loading.value = false
  }
}
const peopleReady = ref(false)
async function loadPeople() {
  const { type, id } = props
  people.value = []
  peopleReady.value = false
  try {
    const found = await fetchPeople(type, id)
    if (type !== props.type || id !== props.id) return
    people.value = found
    peopleReady.value = true
  } catch {
    /* comments still work; typed @names are resolved by the server */
  }
}
watch(
  () => [props.type, props.id],
  () => {
    comments.value = []
    draft.value = ''
    editing.value = deleting.value = null
    notice.value = actionError.value = ''
    void load()
    void loadPeople()
  },
  { immediate: true },
)
watch([loading, () => comments.value.length], () => !loading.value && !loadError.value && emit('count', comments.value.length))

let timer = 0
let ticker = 0
onMounted(() => {
  ticker = window.setInterval(() => comments.value.some(secondsLeft) && (tick.value = Date.now()), 1000)
  timer = window.setInterval(() => document.visibilityState === 'visible' && !loading.value && void load(true), REFRESH_MS)
})
onBeforeUnmount(() => {
  window.clearInterval(timer)
  window.clearInterval(ticker)
})

async function act(work: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  actionError.value = notice.value = ''
  try {
    await work()
  } catch (e) {
    actionError.value = e instanceof Error ? e.message : 'Something went wrong. Please try again.'
  } finally {
    busy.value = false
  }
}

const post = () => {
  const text = draft.value.trim()
  if (!text) return
  void act(async () => {
    const made = await postComment(props.type, props.id, text)
    comments.value.push(received(made))
    tick.value = Date.now()
    now.value = Date.now()
    draft.value = ''
    query.value = null
    if (made.not_alerted?.length) {
      notice.value = `${made.not_alerted.join(', ')} can't open this ${props.type}, so no alert was sent.`
    }
    await nextTick()
    listEl.value?.lastElementChild?.scrollIntoView({ block: 'nearest' })
  })
}
function startEdit(c: TeamComment) {
  editing.value = c.id
  editText.value = c.content
}
const saveEdit = (c: TeamComment) =>
  act(async () => {
    const text = editText.value.trim()
    if (text !== c.content) Object.assign(c, received(await editComment(c.id, text)))
    editing.value = null
  })
const remove = (c: TeamComment) =>
  act(async () => {
    await deleteComment(c.id)
    comments.value = comments.value.filter((x) => x.id !== c.id)
    deleting.value = null
  })

/* ---- @name ---- */
const handleOf = (p: { email: string }) => p.email.split('@')[0]
/** @priya inside my company; the full email for anyone else. */
const mentionOf = (p: { email: string }) =>
  p.email.split('@')[1]?.toLowerCase() === auth.user?.email?.split('@')[1]?.toLowerCase() ? handleOf(p) : p.email
const query = ref<string | null>(null)
/** Never leave an @ unanswered: say why no name shows. */
const nobody = computed(() => {
  if (query.value === null || !peopleReady.value || suggestions.value.length) return ''
  if (!people.value.length) return `No teammate can open this ${props.type} yet. Invite your team in Settings, under Team & access.`
  if (people.value.some((p) => mentionOf(p).toLowerCase() === query.value!.toLowerCase())) return ''
  return `No teammate named “${query.value}” can open this ${props.type}.`
})
const picked = ref(0)
const suggestions = computed(() => {
  if (query.value === null) return []
  const q = query.value.toLowerCase()
  return people.value.filter((p) => handleOf(p).toLowerCase().startsWith(q) || p.name.toLowerCase().split(/\s+/).some((w) => w.startsWith(q))).slice(0, 6)
})
function findMention() {
  const el = box.value
  const m = el && el.value.slice(0, el.selectionStart).match(/(?:^|[\s(])@([\w.%+-]*)$/)
  query.value = m ? m[1] : null
  picked.value = 0
}
const menu = ref<HTMLElement | null>(null)
watch([picked, suggestions], async () => {
  await nextTick()
  menu.value?.scrollIntoView({ block: 'nearest' })
  menu.value?.children[picked.value]?.scrollIntoView({ block: 'nearest' })
})
async function mention(p: MentionPerson) {
  const el = box.value
  if (!el || query.value === null) return
  const end = el.selectionStart
  const start = end - query.value.length
  const before = `${draft.value.slice(0, start)}${mentionOf(p)} `
  draft.value = before + draft.value.slice(end).replace(/^ /, '')
  query.value = null
  await nextTick()
  el.focus()
  el.setSelectionRange(before.length, before.length)
}
function onKey(e: KeyboardEvent) {
  if (e.isComposing) return
  if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
    e.preventDefault()
    return post()
  }
  const n = suggestions.value.length
  if (!n) return
  if (e.key === 'ArrowDown') picked.value = (picked.value + 1) % n
  else if (e.key === 'ArrowUp') picked.value = (picked.value + n - 1) % n
  else if (e.key === 'Enter' || e.key === 'Tab') void mention(suggestions.value[picked.value])
  else if (e.key === 'Escape') query.value = null
  else return
  e.preventDefault()
  e.stopPropagation()
}

/** Splits a comment into plain text and @names of people we know. */
function parts(text: string): Array<{ text: string; name?: string }> {
  const known = new Map(people.value.flatMap((p) => [[handleOf(p).toLowerCase(), p.name], [p.email.toLowerCase(), p.name]]))
  if (auth.user?.email) {
    const me = auth.user.name || handleOf(auth.user)
    known.set(handleOf(auth.user).toLowerCase(), me).set(auth.user.email.toLowerCase(), me)
  }
  return text.split(/(@[\w.%+-]+(?:@[\w-]+(?:\.[\w-]+)+)?)/).flatMap((t) => {
    if (!t.startsWith('@')) return t ? [{ text: t }] : []
    const bare = t.replace(/\.+$/, '')
    const name = known.get(bare.slice(1).toLowerCase())
    return name ? [{ text: bare, name }, ...(bare === t ? [] : [{ text: t.slice(bare.length) }])] : [{ text: t }]
  })
}
</script>
