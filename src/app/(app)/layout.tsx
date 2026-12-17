import { redirect } from 'next/navigation'
import type { ReactNode } from 'react'
import { DataProvider } from '@/components/data'
import { Shell } from '@/components/shell'
import { SAMPLE } from '@/lib/env'
import { currentStaff } from '@/lib/supabase/server'
import type { Me } from '@/lib/types'

export default async function AppLayout({ children }: { children: ReactNode }) {
  let me: Me = { name: 'Sample admin', email: '', role: 'admin' }
  if (!SAMPLE) {
    const staff = await currentStaff()
    if (!staff.signedIn) redirect('/login')
    if (!staff.me) return <main className="auth"><div className="auth-card"><h1>No access yet</h1><p>You are signed in, but nobody has added you to the Centurion team. Ask an admin to invite you.</p><form action="/auth/sign-out" method="post"><button className="btn primary">Sign out</button></form></div></main>
    me = staff.me
  }
  return <DataProvider me={me}><Shell>{children}</Shell></DataProvider>
}
