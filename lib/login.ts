/** Qué decir cuando Supabase Auth devuelve un error al pedir el código o al validarlo. */
export function mensajeAuth(e: { status?: number; code?: string }, paso: 'pedir' | 'entrar'): string {
  if (e.status === 429 || (e.code ?? '').includes('rate_limit')) return 'Esperá un minuto y pedí otro código.'
  if (paso === 'pedir') {
    return e.code === 'captcha_failed'
      ? 'No pudimos comprobar que no seas un robot. Probá de nuevo.'
      : 'No pudimos mandar el código. Probá de nuevo.'
  }
  // status 0 es sin red: decir "venció" haría pedir otro código sin motivo
  if (e.status === 0 || (e.status ?? 0) >= 500) return 'No pudimos comprobar el código. Probá de nuevo.'
  return 'Ese código no es o ya venció.'
}
