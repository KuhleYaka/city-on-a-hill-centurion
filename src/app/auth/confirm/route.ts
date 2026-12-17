import { NextResponse, type NextRequest } from 'next/server'
import { SAMPLE } from '@/lib/env'
import { serverClient } from '@/lib/supabase/server'
/** Where invitation and password-reset emails land. */
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams, token_hash = q.get('token_hash'), type = q.get('type')
  if (!SAMPLE && token_hash && (type === 'invite' || type === 'recovery')) {
    const { error } = await (await serverClient()).auth.verifyOtp({ token_hash, type })
    if (!error) return NextResponse.redirect(new URL('/set-password', request.url))
  }
  return NextResponse.redirect(new URL('/login', request.url))
}
