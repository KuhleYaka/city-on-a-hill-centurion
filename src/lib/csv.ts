import { newCode } from './codes'
import { AGES, STATUS, fullName, type Person, type Status } from './types'
import type { PersonRow } from './analytics'

export const COLUMNS: [string, keyof Person][] = [['First name', 'first_name'], ['Surname', 'last_name'], ['Phone', 'phone'], ['Email', 'email'], ['Area', 'area'], ['Age', 'age_band'], ['Household', 'household'], ['Status', 'status'], ['Community group', 'group_name'], ['First visit', 'first_visit'], ['Member since', 'joined_on'], ['Heard from', 'source'], ['Guardian', 'guardian'], ['Agreed', 'consent']]
const ALSO: Record<string, keyof Person> = { 'last name': 'last_name', name: 'first_name', cell: 'phone', cellphone: 'phone', 'cell number': 'phone', mobile: 'phone', 'e-mail': 'email', suburb: 'area', family: 'household', group: 'group_name', joined: 'joined_on', source: 'source', consent: 'consent' }

export function parseCsv(text: string) {
  const t = text.replace(/^﻿/, ''), head = t.split('\n')[0]
  const sep = (head.match(/;/g) ?? []).length > (head.match(/,/g) ?? []).length ? ';' : ','
  const rows: string[][] = []; let row: string[] = [], cell = '', quoted = false
  for (let i = 0; i < t.length; i++) {
    const c = t[i]
    if (quoted) { if (c !== '"') cell += c; else if (t[i + 1] === '"') { cell += '"'; i++ } else quoted = false }
    else if (c === '"') quoted = true
    else if (c === sep) { row.push(cell); cell = '' }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = '' }
    else if (c !== '\r') cell += c
  }
  if (cell || row.length) { row.push(cell); rows.push(row) }
  return rows.filter(r => r.some(x => x.trim()))
}
/** Reads 2026-12-13, 2026/12/13 and 13/12/2026 (day first). Anything else is left blank. */
export function readDate(s: string) {
  const a = s.trim().match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/), b = s.trim().match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/)
  const [y, m, d] = a ? [a[1], a[2], a[3]] : b ? [b[3], b[2], b[1]] : ['', '', '']
  if (!y) return null
  const out = `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`, v = new Date(out + 'T00:00:00Z')
  return !isNaN(v.getTime()) && v.toISOString().startsWith(out) ? out : null
}
function readAge(s: string) {
  const t = s.trim().toLowerCase(), hit = AGES.find(([k, l]) => k === t || l.toLowerCase() === t)
  if (hit) return hit[0]
  const n = /^\d{1,3}$/.test(t) ? Number(t) : NaN
  return isNaN(n) ? '' : n < 13 ? 'child' : n < 18 ? 'teen' : n < 30 ? '18-29' : n < 50 ? '30-49' : '50+'
}
const identity = (p: Pick<Person, 'first_name' | 'last_name' | 'phone'>) => `${fullName(p)}|${p.phone.replace(/\D/g, '').slice(-9)}`.toLowerCase()

export function readPeople(text: string, existing: Person[]) {
  const [head = [], ...rows] = parseCsv(text)
  const names = new Map<string, keyof Person>([...COLUMNS.map(([l, k]) => [l.toLowerCase(), k] as const), ...Object.entries(ALSO)])
  const keys = head.map(x => names.get(x.trim().toLowerCase()))
  if (!keys.includes('first_name') || !keys.includes('last_name')) return { error: 'The first row needs a First name column and a Surname column.', people: [], duplicates: 0, skipped: 0 }
  const seen = new Set(existing.map(identity)); let duplicates = 0, skipped = 0; const people: Person[] = []
  for (const r of rows) {
    const v: Partial<Record<keyof Person, string>> = {}; keys.forEach((k, i) => { if (k) v[k] = (r[i] ?? '').trim() })
    if (!v.first_name || !v.last_name) { skipped++; continue }
    const p: Person = {
      id: crypto.randomUUID(), code: newCode(), first_name: v.first_name.slice(0, 100), last_name: v.last_name.slice(0, 100), phone: (v.phone ?? '').slice(0, 40), email: (v.email ?? '').slice(0, 200),
      area: (v.area ?? '').slice(0, 120), age_band: readAge(v.age_band ?? ''), household: (v.household ?? '').slice(0, 120), status: (Object.keys(STATUS).find(k => k === v.status?.toLowerCase()) ?? 'visitor') as Status,
      stage: 'done', first_visit: readDate(v.first_visit ?? ''), joined_on: readDate(v.joined_on ?? ''), source: (v.source ?? '').slice(0, 120), group_name: (v.group_name ?? '').slice(0, 120), guardian: (v.guardian ?? '').slice(0, 200), consent: /^(y|yes|true|1)$/i.test(v.consent ?? ''), last_contacted: null,
    }
    if (seen.has(identity(p))) { duplicates++; continue }
    seen.add(identity(p)); people.push(p)
  }
  return { error: '', people, duplicates, skipped }
}
/** Cells that a spreadsheet would run as a formula are made plain text. */
const cell = (v: unknown) => { let s = String(v ?? ''); if (/^[=@\t\r]|^[+-](?![\d\s])/.test(s)) s = "'" + s; return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s }
export function writePeople(rows: PersonRow[]) {
  const age = Object.fromEntries(AGES)
  return '﻿' + [[...COLUMNS.map(c => c[0]), 'Code', 'Visits in the last year', 'Last seen'].join(','), ...rows.map(({ p, visits, seen }) => [...COLUMNS.map(([, k]) => k === 'consent' ? (p.consent ? 'Yes' : 'No') : k === 'status' ? STATUS[p.status] : k === 'age_band' ? age[p.age_band] ?? '' : p[k]), 'COH-' + p.code, visits, seen].map(cell).join(','))].join('\r\n')
}
