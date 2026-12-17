'use client'
import qrcode from 'qrcode-generator'
import { PREFIX } from '@/lib/codes'
import { fullName, type Person } from '@/lib/types'
import { download } from './ui'
export function qrPath(code: string) {
  const q = qrcode(0, 'M'); q.addData(PREFIX + code); q.make(); const n = q.getModuleCount(); let d = ''
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`
  return { n, d }
}
export const Qr = ({ code }: { code: string }) => { const { n, d } = qrPath(code); return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} role="img" aria-label={`QR code ${PREFIX}${code}`}><path fill="#fff" d={`M-2 -2h${n + 4}v${n + 4}h-${n + 4}z`} /><path fill="#001c38" d={d} /></svg> }
export async function saveCard(p: Person) {
  const c = document.createElement('canvas'); c.width = 1000; c.height = 600; const x = c.getContext('2d')!, { n, d } = qrPath(p.code)
  x.fillStyle = '#001c38'; x.fillRect(0, 0, 1000, 600)
  x.fillStyle = '#9ccdb9'; x.beginPath(); x.moveTo(0, 600); x.bezierCurveTo(60, 580, 50, 500, 130, 500); x.lineTo(1000, 500); x.lineTo(1000, 600); x.fill()
  x.fillStyle = '#fff'; x.fillRect(590, 80, 360, 360); x.fillStyle = '#001c38'; x.save(); x.translate(614, 104); x.scale(312 / n, 312 / n); x.fill(new Path2D(d)); x.restore()
  const logo = new Image(); logo.src = '/logo-white.png'; if (await logo.decode().then(() => true, () => false)) x.drawImage(logo, 60, 50, 190, 122)
  x.fillStyle = '#abffd9'; x.font = '600 30px Poppins, sans-serif'; x.fillText('Centurion', 275, 125)
  x.fillStyle = '#fff'; x.font = '700 60px Poppins, sans-serif'; x.fillText(p.first_name, 60, 290, 500); x.fillText(p.last_name, 60, 360, 500)
  x.fillStyle = '#001c38'; x.font = '600 28px Poppins, sans-serif'; x.fillText(PREFIX + p.code, 60, 560)
  c.toBlob(b => { if (b) download(`Card ${fullName(p)}.png`.replace(/[^\p{L}\d ._-]/gu, ''), b) })
}
