import { describe, expect, it } from 'vitest'
import { mensajeAuth } from './login'

describe('mensajeAuth', () => {
  const esperar = 'Esperá un minuto y pedí otro código.'

  it('un límite pide esperar, al pedir y al validar', () => {
    expect(mensajeAuth({ status: 429, code: 'over_email_send_rate_limit' }, 'pedir')).toBe(esperar)
    expect(mensajeAuth({ status: 429, code: 'over_request_rate_limit' }, 'entrar')).toBe(esperar)
    expect(mensajeAuth({ code: 'over_email_send_rate_limit' }, 'pedir')).toBe(esperar) // sin status
  })

  it('el captcha que falla lo dice', () => {
    expect(mensajeAuth({ status: 400, code: 'captcha_failed' }, 'pedir')).toBe('No pudimos comprobar que no seas un robot. Probá de nuevo.')
  })

  it('sin red o con el servidor caído no dice que el código venció', () => {
    expect(mensajeAuth({ status: 0 }, 'pedir')).toBe('No pudimos mandar el código. Probá de nuevo.')
    expect(mensajeAuth({ status: 0 }, 'entrar')).toBe('No pudimos comprobar el código. Probá de nuevo.')
    expect(mensajeAuth({ status: 502 }, 'entrar')).toBe('No pudimos comprobar el código. Probá de nuevo.')
  })

  it('un código vencido o equivocado', () => {
    expect(mensajeAuth({ status: 403, code: 'otp_expired' }, 'entrar')).toBe('Ese código no es o ya venció.')
  })
})
