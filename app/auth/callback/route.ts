import { NextResponse, type NextRequest } from 'next/server'
import { destinoSeguro } from '@/lib/destino'
import { crearClienteServidor } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl
  const code = searchParams.get('code')
  if (code) {
    const supabase = await crearClienteServidor()
    const { error } = await supabase.auth.exchangeCodeForSession(code)
    if (!error) return NextResponse.redirect(new URL(destinoSeguro(searchParams.get('next')), origin))
  }
  return NextResponse.redirect(new URL('/login?error=google', origin))
}
