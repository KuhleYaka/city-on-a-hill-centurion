import type { Metadata, Viewport } from 'next'
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import './globals.css'
export const metadata: Metadata = { title: 'City on a Hill Centurion', description: 'Check-in, people and growth for City on a Hill Church, Centurion.', robots: { index: false, follow: false }, icons: { icon: '/icon-192.png', apple: '/icon-192.png' } }
export const viewport: Viewport = { themeColor: '#001c38', width: 'device-width', initialScale: 1, viewportFit: 'cover' }
export default function Root({ children }: { children: React.ReactNode }) { return <html lang="en-ZA"><body>{children}</body></html> }
