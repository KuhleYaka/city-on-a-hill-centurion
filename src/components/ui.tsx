'use client'
import { useEffect, useRef, type ReactNode } from 'react'
import { STATUS, initials, type Person } from '@/lib/types'
const PATHS = {
  home: 'M4 20V9l8-5 8 5v11M9 20v-6h6v6', scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M4 12h16', people: 'M9 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7M2.500 20c0-3.500 2.800-6 6.500-6s6.500 2.500 6.500 6M16 4.300a3.500 3.500 0 0 1 0 6.400M18 14.500c2.200.8 3.500 2.900 3.500 5.500',
  follow: 'M21 11.500a8.500 8.500 0 0 1-12.300 7.600L3 21l1.900-5.700A8.500 8.500 0 1 1 21 11.500z', chart: 'M4 20V10M10 20V4M16 20v-8M21 20H3', calendar: 'M5 6h14a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1M8 3v5M16 3v5M4 11h16', shield: 'M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', down: 'M12 4v11M7 11l5 5 5-5M5 20h14', up: 'M12 16V5M7 9l5-5 5 5M5 20h14', camera: 'M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M12 16.500a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7', search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M20 20l-4-4', out: 'M14 5H6a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h8M11 12h10M18 8l4 4-4 4', arrow: 'M7 17L17 7M9 7h8v8', print: 'M7 8V4h10v4M7 17H4v-7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v7h-3M7 14h10v6H7z',
} as const
export type IconName = keyof typeof PATHS
export const Icon = ({ n }: { n: IconName }) => <svg className="i" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[n]} /></svg>
export const Tag = ({ p }: { p: Person }) => <span className={`tag ${p.status}`}>{STATUS[p.status]}</span>
export const Avatar = ({ p }: { p: Person }) => <span className="av" aria-hidden="true">{initials(p)}</span>
export const Empty = ({ title, children }: { title: string; children?: ReactNode }) => <div className="empty"><h3>{title}</h3>{children}</div>
export function Segmented<T extends string | number>({ label, value, options, onChange }: { label: string; value: T; options: [NoInfer<T>, string][]; onChange: (v: NoInfer<T>) => void }) {
  return <div className="seg" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>)}</div>
}
export function PageHead({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) {
  return <div className="head"><div><h1>{title}</h1>{text && <p>{text}</p>}</div>{children && <div className="acts">{children}</div>}</div>
}
export function Modal({ title, side, onClose, children }: { title: string; side?: boolean; onClose(): void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const d = ref.current!; if (!d.open) d.showModal(); return () => d.close() }, [])
  return <dialog ref={ref} className={side ? 'side-panel' : ''} aria-labelledby="dialog-title" onCancel={e => { e.preventDefault(); onClose() }} onMouseDown={e => { if (e.target === ref.current) onClose() }}>
    <div className="dialog-head"><h2 id="dialog-title">{title}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon n="x" /></button></div><div className="dialog-body">{children}</div></dialog>
}
export function download(name: string, data: string | Blob, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(typeof data === 'string' ? new Blob([data], { type }) : data), a = document.createElement('a')
  a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000)
}
