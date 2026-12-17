import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { SAMPLE, SUPABASE_KEY, SUPABASE_URL } from './lib/env'

const OPEN = ['/login', '/auth/', '/welcome']

export async function proxy(request: NextRequest) {
  if (SAMPLE) return NextResponse.next()
  let response = NextResponse.next({ request })
  const db = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: list => {
        list.forEach(c => request.cookies.set(c.name, c.value))
        response = NextResponse.next({ request })
        list.forEach(c => response.cookies.set(c.name, c.value, c.options))
      },
    },
  })
  const { data: { user } } = await db.auth.getUser()
  if (!user && !OPEN.some(p => request.nextUrl.pathname.startsWith(p))) {
    const away = NextResponse.redirect(new URL('/login', request.url))
    response.cookies.getAll().forEach(c => away.cookies.set(c))
    return away
  }
  return response
}
export const config = { matcher: ['/((?!_next/static|_next/image|.*\\.(?:png|svg|ico|webmanifest)$).*)'] }
