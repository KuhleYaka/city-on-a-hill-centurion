import type { Person } from './types'
export function searchPeople(people: Person[], q: string) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return people.filter(p => { const t = `${p.first_name} ${p.last_name} ${p.phone.replace(/\s/g, '')} ${p.phone}`.toLowerCase(); return words.every(w => t.includes(w)) })
}
