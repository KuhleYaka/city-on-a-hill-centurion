import type { Person } from './types'
// No 0, O, 1, I or L, so a code can be read aloud at the door.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const PREFIX = 'COH-'
export function newCode() {
  let out = ''
  while (out.length < 8) for (const b of crypto.getRandomValues(new Uint8Array(12))) if (b < 248 && out.length < 8) out += ALPHABET[b % 31]
  return out
}
export const readCode = (text: string) => text.toUpperCase().match(/COH-([A-Z0-9]{7,12})/)?.[1] ?? null
export function searchPeople(people: Person[], q: string) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return people.filter(p => { const t = `${p.first_name} ${p.last_name} ${p.phone.replace(/\s/g, '')} ${p.phone} ${p.code}`.toLowerCase(); return words.every(w => t.includes(w)) })
}
