'use client'
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { long, monthName, short } from '@/lib/dates'
import { mean, percent, type ServiceStats } from '@/lib/analytics'

interface Hit { x: number; w: number; tip: string }
const stepFor = (m: number) => [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000].find(s => m / s <= 4.2) ?? 2000
const tipFor = (s: ServiceStats, extra = '') => `${long(s.service_date)}\n${s.total} people\nMembers ${s.members}\nRegulars and returning ${s.returning}\nFirst-time ${s.firstTime}${s.extra_count ? `\nNot scanned ${s.extra_count}` : ''}${extra}`
const bar = (x: number, y: number, w: number, h: number, r: number) => { const q = Math.min(r, h, w / 2); return h <= 0 ? '' : `M${x} ${y + h}V${y + q}q0-${q} ${q}-${q}h${w - 2 * q}q${q} 0 ${q} ${q}V${y + h}z` }

/** Draws at the size it is given. Hover, tap or use the arrow keys to read a value. */
function Plot({ height, label, draw }: { height: number; label: string; draw(w: number, h: number): { body: ReactNode; hits: Hit[] } }) {
  const box = useRef<HTMLDivElement>(null), [w, setW] = useState(0), [on, setOn] = useState(-1)
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width))); ro.observe(box.current!); return () => ro.disconnect() }, [])
  const { body, hits } = w > 40 ? draw(w, height) : { body: null, hits: [] }, hit = hits[on]
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOn(-1); if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return; e.preventDefault(); setOn(i => i < 0 ? hits.length - 1 : Math.max(0, Math.min(hits.length - 1, i + (e.key === 'ArrowLeft' ? -1 : 1)))) }
  return <div className={"plot"} ref={box} style={{ height }} onPointerLeave={() => setOn(-1)}>
    {w > 40 && <svg width={w} height={height} tabIndex={0} role="img" aria-label={`${label}. Use the left and right arrow keys to read each value.`} onKeyDown={key} onBlur={() => setOn(-1)}>{body}{hits.map((h, i) => <rect key={i} className={`hit ${i === on ? 'on' : ''}`} x={h.x} y={0} width={h.w} height={height} onPointerEnter={() => setOn(i)} onPointerDown={() => setOn(i)} />)}</svg>}
    {hit && <div className="tip" role="status" style={{ left: Math.max(96, Math.min(w - 96, hit.x + hit.w / 2)) }}>{hit.tip}</div>}</div>
}
const Grid = ({ from, to, base, top, max }: { from: number; to: number; base: number; top: number; max: number }) => { const k = stepFor(max); return <>{Array.from({ length: Math.floor(max / k) }, (_, i) => (i + 1) * k).map(v => { const y = base - (base - top) * v / max; return <g key={v}><path className="grid" d={`M${from} ${y}H${to}`} /><text x={from - 7} y={y + 4} textAnchor="end">{v}</text></g> })}</> }
function months(list: ServiceStats[], x: (i: number) => number, y: number, gap: number, end: number) { let prev = '', last = -99; return list.flatMap((s, i) => { const m = s.service_date.slice(0, 7); if (m === prev) return []; prev = m; if (x(i) - last < gap || x(i) > end) return []; last = x(i); return [<text key={m} x={x(i)} y={y}>{monthName(s.service_date)}</text>] }) }

const Hatch = ({ id }: { id: string }) => <defs><pattern id={id} width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" className="hatch-bg" /><path d="M0 0V7" className="hatch-line" /></pattern></defs>

/** One pill for each Sunday, filled by who was there. */
export function Pills({ list }: { list: ServiceStats[] }) {
  return <Plot height={236} label="Attendance each Sunday" draw={(W, H) => {
    const base = H - 28, top = 26, w = W / list.length, bw = Math.min(64, w - (w > 30 ? 12 : 3)), max = Math.max(10, ...list.map(s => s.total)), X = (i: number) => i * w + (w - bw) / 2, skip = Math.ceil(50 / w)
    return { hits: list.map((s, i) => ({ x: i * w, w, tip: tipFor(s) })), body: <><Hatch id="hatch" />{list.map((s, i) => { const h = Math.max(bw, (base - top) * s.total / max), y0 = base - h; let y = base; return <g key={s.id}><clipPath id={`pill-${i}`}><rect x={X(i)} y={y0} width={bw} height={h} rx={Math.min(bw / 2, 24)} /></clipPath><g clipPath={`url(#pill-${i})`}>{([[s.members, 'members'], [s.returning, 'returning'], [s.firstTime, 'first'], [s.extra_count, 'extra']] as const).filter(p => p[0]).map(([v, c]) => { const k = h * v / s.total; y -= k; return <rect key={c} className={c} x={X(i)} y={y} width={bw} height={k + .6} /> })}</g>{(w > 34 || i === list.length - 1) && <text className="strong" x={w > 34 ? X(i) + bw / 2 : X(i) + bw} y={y0 - 8} textAnchor={w > 34 ? 'middle' : 'end'}>{s.total}</text>}{(list.length - 1 - i) % skip === 0 && <text x={w < 34 && i === list.length - 1 ? X(i) + bw : X(i) + bw / 2} y={H - 6} textAnchor={i === list.length - 1 && w < 34 ? 'end' : 'middle'}>{short(s.service_date)}</text>}</g> })}</> }
  }} />
}
/** Half ring for parts of one group. */
export function Gauge({ parts, value, label }: { parts: [string, number, string][]; value: string; label: string }) {
  const sum = parts.reduce((n, p) => n + p[1], 0) || 1, L = Math.PI * 84; let at = 0
  return <div className="gauge"><svg viewBox="0 0 220 122" role="img" aria-label={`${value} ${label}. ${parts.map(p => `${p[0]} ${p[1]}`).join(', ')}`}><Hatch id="hatch-g" />{parts.map(([l, n, c]) => { const len = L * n / sum, o = at; at += len; return n > 0 && <path key={l} className={c} d="M26 110A84 84 0 0 1 194 110" strokeDasharray={`${Math.max(0, len - 3)} ${L * 2}`} strokeDashoffset={-o} /> })}</svg><p><strong>{value}</strong>{label}</p><ul>{parts.map(([l, n, c]) => <li key={l}><i className={c} />{l}<b>{n}</b></li>)}</ul></div>
}
export function Trend({ list }: { list: ServiceStats[] }) {
  return <Plot height={260} label="Attendance over time" draw={(W, H) => {
    const base = H - 28, top = 14, x0 = 42, end = W - 52, max = Math.max(10, ...list.map(s => s.total)) * 1.06, w = (end - x0) / Math.max(1, list.length - 1), X = (i: number) => x0 + i * w, Y = (v: number) => base - (base - top) * v / max, avg = list.map((_, i) => mean(list.slice(Math.max(0, i - 3), i + 1).map(s => s.total)))
    return { hits: list.map((s, i) => ({ x: X(i) - w / 2, w: Math.max(6, w), tip: tipFor(s, `\nFour-service average ${Math.round(avg[i])}`) })), body: <><Grid from={x0 - 6} to={end} {...{ base, top, max }} /><path className="axis" d={`M${x0 - 6} ${base}H${end}`} />{list.map((s, i) => <circle key={s.id} className="dot" cx={X(i)} cy={Y(s.total)} r={4} />)}<path className="line" d={avg.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join('')} /><text className="strong" x={end + 8} y={Y(avg.at(-1)!) + 4}>{Math.round(avg.at(-1)!)}</text>{months(list, X, H - 8, 46, end)}</> }
  }} />
}
export function Columns({ data, label, tone }: { data: [string, number][]; label: string; tone: 'slate' | 'sage' }) {
  return <Plot height={230} label={label} draw={(W, H) => {
    const base = H - 26, top = 22, w = (W - 12) / data.length, bw = Math.min(44, w - 6), max = Math.max(4, ...data.map(d => d[1])), skip = Math.ceil(54 / w)
    return { hits: data.map(([l, v], i) => ({ x: 6 + i * w, w, tip: `${l}\n${v}` })), body: <><path className="axis" d={`M0 ${base}H${W}`} />{data.map(([l, v], i) => { const h = (base - top) * v / max, x = 6 + i * w + (w - bw) / 2; return <g key={l}><path className={tone} d={bar(x, base - h, bw, h, 4)} />{v > 0 && <text className="strong" x={x + bw / 2} y={base - h - 6} textAnchor="middle">{v}</text>}{(data.length - 1 - i) % skip === 0 && <text x={x + bw / 2} y={H - 7} textAnchor="middle">{l}</text>}</g> })}</> }
  }} />
}
export function Bars({ data, total }: { data: [string, number][]; total?: number }) {
  const max = Math.max(1, ...data.map(d => d[1])), sum = total ?? data.reduce((n, d) => n + d[1], 0)
  return data.length ? <div className="bars">{data.map(([l, v]) => <div key={l}><span>{l}</span><i style={{ width: `${v / max * 100}%` }} /><b>{v}<small> {percent(v, sum)}%</small></b></div>)}</div> : <p className="empty">Nothing recorded yet.</p>
}
export const Attendance = ({ row, n = 8, list }: { row: string; n?: number; list: ServiceStats[] }) => { const a = list.slice(-n), c = a.filter(s => s.set.has(row)).length; return <span className="ticks" role="img" aria-label={`${c} of the last ${a.length} Sundays`}>{a.map(s => <i key={s.id} className={s.set.has(row) ? 'y' : ''} title={short(s.service_date)} />)}</span> }
