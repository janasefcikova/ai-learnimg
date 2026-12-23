import { createServerClient, type CookieOptions } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'

const PROTECTED_PREFIXES = ['/dashboard', '/contracts', '/chat', '/settings', '/profile']
const AUTH_ROUTES = ['/login', '/signup']

const isProtectedPage = (pathname: string) => PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix))
const isProtectedApi = (pathname: string) => pathname.startsWith('/api/') && !pathname.startsWith('/api/auth/')

export async function updateSession(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  // CSRF defence in depth: a state-changing API request that carries an Origin header must come from this site.
  if (pathname.startsWith('/api/') && !['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin')
    const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
    if (origin && host) {
      let originHost = ''
      try {
        originHost = new URL(origin).host
      } catch {
        originHost = ''
      }
      if (originHost !== host) {
        return NextResponse.json({ error: { code: 'FORBIDDEN', message: 'Cross-site requests are not allowed.' } }, { status: 403 })
      }
    }
  }

  let response = NextResponse.next({ request })
  let user: User | null = null

  // Without credentials the app still renders; protected routes simply redirect to /login.
  if (url && anonKey) {
    const supabase = createServerClient(url, anonKey, {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    })
    const { data } = await supabase.auth.getUser()
    user = data.user
  }

  if (!user && isProtectedApi(pathname)) {
    return NextResponse.json({ error: { code: 'UNAUTHORIZED', message: 'Please sign in to continue.' } }, { status: 401 })
  }

  if (!user && isProtectedPage(pathname)) {
    const loginUrl = new URL('/login', request.url)
    loginUrl.searchParams.set('next', `${pathname}${search}`)
    return NextResponse.redirect(loginUrl)
  }

  if (user && AUTH_ROUTES.some((route) => pathname.startsWith(route))) {
    return NextResponse.redirect(new URL('/dashboard', request.url))
  }

  return response
}
