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

export async function previewImport(file: File): Promise<ImportBatch> {
  const body = new FormData()
  body.append('file', file)
  return (await call('/preview', { method: 'POST', body, timeoutMs: LONG })).json()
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
