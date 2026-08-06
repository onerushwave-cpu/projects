import { google, type sheets_v4 } from 'googleapis'
import { config, features } from './config.js'
import { logger } from './logger.js'
import { normalizePhone } from './phone.js'
import type { Lead, LeadStatus } from './types.js'

const log = logger('sheets')

/** Columns the dialer writes back into. Created automatically if absent. */
export const OUTPUT_COLUMNS = {
  status: 'Call Status',
  attempts: 'Attempts',
  lastCalled: 'Last Called',
  summary: 'Call Summary',
  appointment: 'Appointment',
  recording: 'Recording',
} as const

type OutputKey = keyof typeof OUTPUT_COLUMNS

/** Header aliases we accept on input, so nobody has to rename their sheet. */
const INPUT_ALIASES: Record<string, string[]> = {
  name: ['name', 'fullname', 'full name', 'lead', 'leadname', 'contact', 'contactname', 'customer', 'client', 'business name'],
  firstName: ['first', 'firstname', 'first name', 'given name'],
  lastName: ['last', 'lastname', 'last name', 'surname', 'family name'],
  phone: ['phone', 'phonenumber', 'phone number', 'mobile', 'mobile number', 'cell', 'cellphone', 'telephone', 'tel', 'number', 'contact number', 'whatsapp'],
  email: ['email', 'e-mail', 'email address', 'mail'],
  company: ['company', 'business', 'organisation', 'organization', 'shop', 'account'],
  timezone: ['timezone', 'time zone', 'tz'],
  notes: ['notes', 'note', 'comment', 'comments', 'details', 'context'],
  country: ['country', 'country code', 'region'],
} as const

function slug(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_]+/g, ' ').replace(/[^a-z0-9 ]/g, '')
}

function columnLetter(index0: number): string {
  let n = index0 + 1
  let out = ''
  while (n > 0) {
    const rem = (n - 1) % 26
    out = String.fromCharCode(65 + rem) + out
    n = Math.floor((n - 1) / 26)
  }
  return out
}

function quoteTab(tab: string): string {
  return /^[A-Za-z0-9_]+$/.test(tab) ? tab : `'${tab.replace(/'/g, "''")}'`
}

let client: sheets_v4.Sheets | null = null

function sheetsClient(): sheets_v4.Sheets {
  if (client) return client
  const sa = config.sheets.serviceAccount
  if (!sa) throw new Error('Google service account is not configured')
  const auth = new google.auth.JWT({
    email: sa.client_email,
    key: sa.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  })
  client = google.sheets({ version: 'v4', auth })
  return client
}

export interface SheetLoad {
  leads: Lead[]
  headers: string[]
  /** Rows we could not dial, with the reason — surfaced in the dashboard. */
  rejected: { rowNumber: number; name: string; reason: string }[]
}

interface HeaderIndex {
  headers: string[]
  /** logical field -> 0-based column index */
  input: Partial<Record<keyof typeof INPUT_ALIASES, number>>
  output: Partial<Record<OutputKey, number>>
}

function indexHeaders(headers: string[]): HeaderIndex {
  const slugs = headers.map(slug)
  const input: HeaderIndex['input'] = {}
  for (const [field, aliases] of Object.entries(INPUT_ALIASES)) {
    const idx = slugs.findIndex((h) => aliases.includes(h))
    if (idx >= 0) input[field as keyof typeof INPUT_ALIASES] = idx
  }
  const output: HeaderIndex['output'] = {}
  for (const [key, label] of Object.entries(OUTPUT_COLUMNS)) {
    const idx = slugs.indexOf(slug(label))
    if (idx >= 0) output[key as OutputKey] = idx
  }
  return { headers, input, output }
}

const headerCache = new Map<string, HeaderIndex>()

function cacheKey(spreadsheetId: string, tabName: string) {
  return `${spreadsheetId}::${tabName}`
}

/** Reads every row of the tab and maps it into dialable leads. */
export async function readLeads(
  spreadsheetId = config.sheets.spreadsheetId,
  tabName = config.sheets.tabName,
): Promise<SheetLoad> {
  if (!features.sheets) throw new Error('Google Sheets is not configured')
  const api = sheetsClient()
  const range = `${quoteTab(tabName)}!A1:ZZ`
  const res = await api.spreadsheets.values.get({ spreadsheetId, range, valueRenderOption: 'FORMATTED_VALUE' })
  const rows = (res.data.values ?? []) as string[][]
  if (rows.length === 0) return { leads: [], headers: [], rejected: [] }

  const headers = (rows[0] ?? []).map((h) => String(h ?? '').trim())
  let index = indexHeaders(headers)

  // Make sure the write-back columns exist before the first call completes.
  if (config.sheets.writeBack) {
    const missing = (Object.keys(OUTPUT_COLUMNS) as OutputKey[]).filter((k) => index.output[k] === undefined)
    if (missing.length) {
      const startCol = headers.length
      const added = missing.map((k) => OUTPUT_COLUMNS[k])
      await api.spreadsheets.values.update({
        spreadsheetId,
        range: `${quoteTab(tabName)}!${columnLetter(startCol)}1`,
        valueInputOption: 'RAW',
        requestBody: { values: [added] },
      })
      headers.push(...added)
      index = indexHeaders(headers)
      log.info('added dialer columns to sheet', { added })
    }
  }
  headerCache.set(cacheKey(spreadsheetId, tabName), index)

  const leads: Lead[] = []
  const rejected: SheetLoad['rejected'] = []

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r] ?? []
    const rowNumber = r + 1
    const cell = (i: number | undefined) => (i === undefined ? '' : String(row[i] ?? '').trim())

    const name =
      cell(index.input.name) ||
      [cell(index.input.firstName), cell(index.input.lastName)].filter(Boolean).join(' ') ||
      cell(index.input.company)
    const rawPhone = cell(index.input.phone)

    // A row with nothing in it is just spreadsheet padding, not a bad lead.
    if (!rawPhone && !name) continue

    const fields: Record<string, string> = {}
    headers.forEach((h, i) => {
      const value = String(row[i] ?? '').trim()
      if (h && value) fields[h] = value
    })

    const countryHint = cell(index.input.country).toUpperCase()
    const normalized = normalizePhone(rawPhone, (countryHint.length === 2 ? countryHint : 'JM') as 'JM')

    if (!normalized.valid) {
      rejected.push({ rowNumber, name: name || '(no name)', reason: rawPhone ? 'unreadable phone number' : 'no phone number' })
      continue
    }

    const sheetStatus = slug(cell(index.output.status))
    const attempts = Number(cell(index.output.attempts)) || 0

    leads.push({
      id: `r${rowNumber}`,
      rowNumber,
      name: name || 'Unknown',
      phone: normalized.e164,
      rawPhone,
      email: cell(index.input.email) || undefined,
      company: cell(index.input.company) || undefined,
      timezone: cell(index.input.timezone) || normalized.timezone,
      fields,
      status: statusFromSheet(sheetStatus),
      attempts,
      notes: cell(index.input.notes) || undefined,
    })
  }

  log.info('sheet loaded', { rows: rows.length - 1, dialable: leads.length, rejected: rejected.length })
  return { leads, headers, rejected }
}

const SHEET_STATUS_MAP: Record<string, LeadStatus> = {
  booked: 'booked',
  appointment: 'booked',
  interested: 'interested',
  'not interested': 'not_interested',
  'no answer': 'no_answer',
  voicemail: 'voicemail',
  callback: 'callback',
  'bad number': 'bad_number',
  'do not call': 'do_not_call',
  dnc: 'do_not_call',
  contacted: 'contacted',
  skipped: 'skipped',
  failed: 'failed',
}

function statusFromSheet(value: string): LeadStatus {
  if (!value) return 'new'
  return SHEET_STATUS_MAP[value] ?? 'new'
}

const SHEET_STATUS_LABEL: Record<LeadStatus, string> = {
  new: '',
  queued: 'Queued',
  calling: 'Calling',
  contacted: 'Contacted',
  interested: 'Interested',
  booked: 'Booked',
  not_interested: 'Not interested',
  callback: 'Callback',
  voicemail: 'Voicemail',
  no_answer: 'No answer',
  bad_number: 'Bad number',
  do_not_call: 'Do not call',
  failed: 'Failed',
  skipped: 'Skipped',
}

export interface WriteBackPatch {
  status?: LeadStatus
  attempts?: number
  lastCalled?: string
  summary?: string
  appointment?: string
  recording?: string
}

/* Writes are queued and flushed as one batch — Sheets rate limits per-user writes,
 * and a busy campaign would otherwise fire one request per finished call. */
interface PendingWrite {
  spreadsheetId: string
  tabName: string
  rowNumber: number
  patch: WriteBackPatch
}

const pending: PendingWrite[] = []
let flushTimer: NodeJS.Timeout | null = null

export function queueWriteBack(
  rowNumber: number,
  patch: WriteBackPatch,
  spreadsheetId = config.sheets.spreadsheetId,
  tabName = config.sheets.tabName,
) {
  if (!features.sheets || !config.sheets.writeBack) return
  pending.push({ spreadsheetId, tabName, rowNumber, patch })
  if (flushTimer) return
  flushTimer = setTimeout(() => {
    flushTimer = null
    void flushWriteBacks()
  }, 2000)
  flushTimer.unref?.()
}

export async function flushWriteBacks(): Promise<void> {
  if (pending.length === 0) return
  const batch = pending.splice(0, pending.length)
  const bySheet = new Map<string, PendingWrite[]>()
  for (const item of batch) {
    const key = cacheKey(item.spreadsheetId, item.tabName)
    const arr = bySheet.get(key) ?? []
    arr.push(item)
    bySheet.set(key, arr)
  }

  for (const [key, items] of bySheet) {
    const first = items[0]
    if (!first) continue
    const index = headerCache.get(key)
    if (!index) {
      log.warn('no cached headers, skipping write-back', { key })
      continue
    }
    const data: sheets_v4.Schema$ValueRange[] = []
    for (const item of items) {
      const cells: { col: number; value: string }[] = []
      const push = (col: number | undefined, value: string | undefined) => {
        if (col === undefined || value === undefined) return
        cells.push({ col, value })
      }
      push(index.output.status, item.patch.status ? SHEET_STATUS_LABEL[item.patch.status] : undefined)
      push(index.output.attempts, item.patch.attempts?.toString())
      push(index.output.lastCalled, item.patch.lastCalled)
      push(index.output.summary, item.patch.summary)
      push(index.output.appointment, item.patch.appointment)
      push(index.output.recording, item.patch.recording)
      for (const cell of cells) {
        data.push({
          range: `${quoteTab(first.tabName)}!${columnLetter(cell.col)}${item.rowNumber}`,
          values: [[cell.value]],
        })
      }
    }
    if (data.length === 0) continue
    try {
      await sheetsClient().spreadsheets.values.batchUpdate({
        spreadsheetId: first.spreadsheetId,
        requestBody: { valueInputOption: 'RAW', data },
      })
      log.debug('wrote back to sheet', { cells: data.length })
    } catch (err) {
      log.error('write-back failed', { err: String(err) })
    }
  }
}

/** Connectivity probe used by the dashboard's setup panel. */
export async function describeSheet(
  spreadsheetId = config.sheets.spreadsheetId,
): Promise<{ title: string; tabs: string[] }> {
  const res = await sheetsClient().spreadsheets.get({ spreadsheetId, fields: 'properties.title,sheets.properties.title' })
  return {
    title: res.data.properties?.title ?? 'Untitled',
    tabs: (res.data.sheets ?? []).map((s) => s.properties?.title ?? '').filter(Boolean),
  }
}
