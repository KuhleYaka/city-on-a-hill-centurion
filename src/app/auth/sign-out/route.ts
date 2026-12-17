import { NextResponse, type NextRequest } from 'next/server'
import { SAMPLE } from '@/lib/env'
import { serverClient } from '@/lib/supabase/server'
export async function POST(request: NextRequest) {
  if (!SAMPLE) await (await serverClient()).auth.signOut({ scope: 'local' })
  return NextResponse.redirect(new URL('/login', request.url), 303)
}
