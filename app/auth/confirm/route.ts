import type { EmailOtpType } from '@supabase/supabase-js'
import { NextResponse, type NextRequest } from 'next/server'
import { destinoSeguro } from '@/lib/destino'
import { crearClienteServidor } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const { searchParams, origin } = req.nextUrl
  const token_hash = searchParams.get('token_hash')
  const type = (searchParams.get('type') ?? 'email') as EmailOtpType
  if (token_hash) {
    const supabase = await crearClienteServidor()
    const { error } = await supabase.auth.verifyOtp({ type, token_hash })
    if (!error) return NextResponse.redirect(new URL(destinoSeguro(searchParams.get('next')), origin))
  }
  return NextResponse.redirect(new URL('/login?error=link', origin))
}
