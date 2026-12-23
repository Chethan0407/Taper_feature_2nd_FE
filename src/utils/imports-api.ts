import { authenticatedFetch } from '@/utils/auth-requests'

export type ImportKind = 'projects' | 'specs' | 'checklists' | 'vendors'

export type ImportRecord = {
  name: string
  action: 'new' | 'exists'
  detail?: string
  note?: string
  project?: string
  file?: string
}

/** One sheet or CSV, and what we take it for. */
export type ImportTable = {
  id: string
  source: string
  title: string
  kind: ImportKind | 'skip'
  rows: number
  columns: Array<{ heading: string; use: string; samples: string[] }>
}

/** A file, with its place in the folder that was dropped. */
export type PickedFile = { file: File; path: string }

export type ImportBatch = {
  id: number
  status: 'previewed' | 'importing' | 'done' | 'undone'
  file_name: string
  created_by: string
  created_at: string
  completed_at?: string | null
  undone_at?: string | null
  undone_by?: string | null
  company?: string
  counts: Record<ImportKind, { new: number; exists: number }>
  problem_count: number
  problems?: Array<{ where: string; what: string }>
  notes?: string[]
  ignored_count?: number
  ignored?: string[]
  records?: Record<ImportKind, ImportRecord[]>
  tables?: ImportTable[]
  /** Per kind of record: the fields a column can be, with their names. */
  fields?: Record<ImportKind, Record<string, string>>
  /** New specs that belong to no project. */
  loose_specs?: number
  created?: Record<ImportKind, number>
  speclint?: { total: number; checked: number; blocked: number; warnings: number; unreadable: number }
  undo?: { removed: Record<ImportKind, number>; kept: Array<{ kind: string; name: string; why: string }> }
}

const BASE = '/api/v1/imports'
const LONG = 10 * 60_000 // large ZIPs on slow office connections

async function call(path: string, options: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const res = await authenticatedFetch(`${BASE}${path}`, options)
  if (res.ok) return res
  if (res.status === 413) throw new Error('That file is too large. Split it, for example one ZIP per project.')
  if (res.status === 403) throw new Error('Only company admins can import data.')
  const body = await res.json().catch(() => null)
  throw new Error(typeof body?.detail === 'string' ? body.detail : "That didn't work. Please try again.")
}

export async function previewImport(files: PickedFile[]): Promise<ImportBatch> {
  const body = new FormData()
  for (const f of files) body.append('file', f.file)
  body.append('paths', JSON.stringify(files.map((f) => f.path)))
  return (await call('/preview', { method: 'POST', body, timeoutMs: LONG })).json()
}

/** What the person changed on the preview; the answer is a fresh preview. */
export async function arrangeImport(id: number, tables: ImportTable[], defaultProject: string): Promise<ImportBatch> {
  const mapping = Object.fromEntries(tables.map((t) => [t.id, { kind: t.kind, uses: t.columns.map((c) => c.use) }]))
  return (
    await call(`/${id}/mapping`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mapping, default_project: defaultProject }),
      timeoutMs: LONG,
    })
  ).json()
}

/** Everything in a drop, including the files inside folders. */
export async function filesFromDrop(data: DataTransfer): Promise<PickedFile[]> {
  const entries = [...data.items].map((i) => i.webkitGetAsEntry?.()).filter((e): e is FileSystemEntry => !!e)
  if (!entries.length) return [...data.files].map((file) => ({ file, path: file.name }))
  const out: PickedFile[] = []
  async function walk(e: FileSystemEntry): Promise<void> {
    if (e.isFile) {
      const file = await new Promise<File>((ok, no) => (e as FileSystemFileEntry).file(ok, no))
      out.push({ file, path: e.fullPath.replace(/^\//, '') })
      return
    }
    const reader = (e as FileSystemDirectoryEntry).createReader()
    // Chrome hands over at most 100 at a time.
    for (;;) {
      const some = await new Promise<FileSystemEntry[]>((ok, no) => reader.readEntries(ok, no))
      if (!some.length) return
      for (const child of some) await walk(child)
    }
  }
  for (const e of entries) await walk(e)
  return out
}
export const confirmImport = async (id: number): Promise<ImportBatch> =>
  (await call(`/${id}/confirm`, { method: 'POST', timeoutMs: LONG })).json()
export const undoImport = async (id: number): Promise<ImportBatch> =>
  (await call(`/${id}/undo`, { method: 'POST', timeoutMs: LONG })).json()
export const cancelImport = async (id: number): Promise<void> => void (await call(`/${id}`, { method: 'DELETE' }))
export const getImport = async (id: number): Promise<ImportBatch> => (await call(`/${id}`)).json()
export const listImports = async (): Promise<ImportBatch[]> => (await call('')).json()

export async function downloadImportTemplate(): Promise<void> {
  const url = URL.createObjectURL(await (await call('/template')).blob())
  const a = document.createElement('a')
  a.href = url
  a.download = 'tapeoutops-import-template.xlsx'
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 500)
}
