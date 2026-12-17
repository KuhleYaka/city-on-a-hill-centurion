// Dates are plain YYYY-MM-DD strings in church time, so a service never moves to another day.
export const TZ = 'Africa/Johannesburg'
const pad = (n: number) => String(n).padStart(2, '0')
export const parse = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)) }
export const iso = (d: Date) => `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`
export const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
export const addDays = (s: string, n: number) => { const d = parse(s); d.setUTCDate(d.getUTCDate() + n); return iso(d) }
export const daysBetween = (a: string, b: string) => Math.round((parse(b).getTime() - parse(a).getTime()) / 864e5)
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
export const short = (s?: string | null) => s ? `${Number(s.slice(8, 10))} ${MON[Number(s.slice(5, 7)) - 1]}` : 'Not recorded'
export const long = (s?: string | null) => s ? `${short(s)} ${s.slice(0, 4)}` : 'Not recorded'
export const monthName = (s: string) => MON[Number(s.slice(5, 7)) - 1]
export const monthLabel = (s: string) => `${monthName(s)} ${s.slice(2, 4)}`
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false })
export const time = (isoTime: string) => clock.format(new Date(isoTime))
export const isSunday = (s: string) => parse(s).getUTCDay() === 0
/** The last `n` months as YYYY-MM, oldest first. */
export const lastMonths = (from: string, n: number) => Array.from({ length: n }, (_, i) => {
  const d = new Date(Date.UTC(Number(from.slice(0, 4)), Number(from.slice(5, 7)) - n + i, 1)); return iso(d).slice(0, 7)
})
