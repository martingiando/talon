import { describe, expect, it } from 'vitest'
import { clasificarViajes, leerViaje } from './viajes'
import { fd } from './pruebas'

const ok = { nombre: 'Orlando', destino: 'Orlando', inicio: '2027-09-04', fin: '2027-09-18', moneda: 'USD' }
const errores = (o: Record<string, string>) => {
  const r = leerViaje(fd({ ...ok, ...o }))
  return r.ok ? {} : r.errores
}

describe('leerViaje', () => {
  it('valida', () => {
    expect(leerViaje(fd({ ...ok, nombre: '' }))).toEqual({ ok: false, errores: { nombre: 'Poné un nombre.' } })
    expect(errores({ destino: ' ' }).destino).toBe('Poné el destino.')
    expect(errores({ inicio: '' }).inicio).toBe('Poné la fecha.')
    expect(errores({ fin: '' }).fin).toBe('Poné la fecha.')
    expect(errores({ inicio: '2027-09-18', fin: '2027-09-04' }).fin).toBe('El viaje no puede terminar antes de empezar.')
    expect(errores({ inicio: '2027-09-04', fin: '2027-09-04', moneda: 'XXX' }).moneda).toBe('Elegí una moneda de la lista.')
  })
  it('devuelve la fila', () => {
    expect(leerViaje(fd(ok))).toEqual({ ok: true, fila: ok })
  })
})

describe('clasificarViajes', () => {
  it('separa y ordena', () => {
    const v = (id: string, inicio: string, fin: string) => ({ id, inicio, fin })
    const r = clasificarViajes(
      [v('d', '2027-12-01', '2027-12-10'), v('c', '2027-10-01', '2027-10-05'), v('a', '2027-09-04', '2027-09-18'), v('p1', '2026-01-01', '2026-01-05'), v('p2', '2026-06-01', '2026-06-05')],
      '2027-09-10',
    )
    expect(r.enCurso.map((x) => x.id)).toEqual(['a'])
    expect(r.proximos.map((x) => x.id)).toEqual(['c', 'd'])
    expect(r.pasados.map((x) => x.id)).toEqual(['p2', 'p1'])
  })
})
