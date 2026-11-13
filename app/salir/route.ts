import { NextResponse, type NextRequest } from 'next/server'
import { crearClienteServidor } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  const supabase = await crearClienteServidor()
  await supabase.auth.signOut()
  // 303: el navegador sigue con GET a /login
  return NextResponse.redirect(new URL('/login', req.nextUrl.origin), 303)
}
