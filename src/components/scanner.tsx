'use client'
import { useEffect, useRef, useState } from 'react'
import { Icon } from './ui'
type Reader = (v: HTMLVideoElement) => Promise<string | null>
declare global { interface Window { BarcodeDetector?: { new(o: { formats: string[] }): { detect(v: HTMLVideoElement): Promise<{ rawValue: string }[]> }; getSupportedFormats(): Promise<string[]> } } }

/** The phone's own reader where there is one, otherwise jsQR. */
async function reader(): Promise<Reader> {
  const B = window.BarcodeDetector
  if (B && (await B.getSupportedFormats().catch(() => [] as string[])).includes('qr_code')) { const d = new B({ formats: ['qr_code'] }); return async v => (await d.detect(v))[0]?.rawValue ?? null }
  const { default: jsQR } = await import('jsqr'), c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true })!
  return async v => {
    const k = Math.min(1, 720 / Math.max(v.videoWidth, v.videoHeight)); c.width = v.videoWidth * k; c.height = v.videoHeight * k
    if (!c.width) return null
    x.drawImage(v, 0, 0, c.width, c.height); const i = x.getImageData(0, 0, c.width, c.height); return jsQR(i.data, i.width, i.height, { inversionAttempts: 'dontInvert' })?.data ?? null
  }
}
export function Scanner({ onCode, onClose }: { onCode(text: string): void; onClose(): void }) {
  const video = useRef<HTMLVideoElement>(null), send = useRef(onCode), [error, setError] = useState(''), [flash, setFlash] = useState(0)
  useEffect(() => { send.current = onCode })
  useEffect(() => {
    let stop = false, stream: MediaStream | undefined, timer: ReturnType<typeof setTimeout>, last = '', lastAt = 0
    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError')
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        if (stop) return stream.getTracks().forEach(t => t.stop())
        const v = video.current!; v.srcObject = stream; await v.play(); const read = await reader()
        const loop = async () => {
          if (stop) return
          const text = v.readyState >= 2 ? await read(v).catch(() => null) : null
          // The same card held in front of the camera is read once, then again only after three seconds.
          if (text && !stop && (text !== last || Date.now() - lastAt > 3000)) { send.current(text); setFlash(n => n + 1); last = text }
          if (text) lastAt = Date.now()
          timer = setTimeout(loop, 120)
        }
        void loop()
      } catch (e) {
        const n = e instanceof DOMException ? e.name : ''
        setError(n === 'NotAllowedError' ? 'Camera access is blocked. Allow the camera for this site in your browser settings, then try again.' : n === 'NotFoundError' ? 'No camera was found on this device. Use a handheld scanner or type a name.' : 'The camera could not start. It needs a secure (https) address and may be in use by another app.')
      }
    })()
    return () => { stop = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()) }
  }, [])
  return <div className="camera">{error ? <p role="alert">{error}</p> : <><video ref={video} muted playsInline aria-label="Camera view" /><div className="frame" key={flash} data-hit={flash > 0} /></>}<button className="btn" onClick={onClose}><Icon n="x" />Close camera</button></div>
}
