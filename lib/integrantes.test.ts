import { describe, expect, it } from 'vitest'
import type { IntegranteRow } from '@/lib/supabase/filas'
import { activo, alIrme, armarSucesores, nombreVisible, puedePagar, quienesDe, type AlIrme, type FilaIntegrante } from './integrantes'

const FUE = '2026-11-19T00:00:00Z'
const fila = (id: string, nombre: string, o: Partial<FilaIntegrante> = {}): FilaIntegrante => ({
  id, nombre, rol: 'integrante', creado_en: '2026-01-01T00:00:00Z', usuario_id: `u-${id}`, se_fue_en: null, ...o,
})

describe('activo y nombreVisible', () => {
  it('activo si tiene cuenta y no se fue', () => {
    expect(activo({ usuario_id: 'u', se_fue_en: null })).toBe(true)
    expect(activo({ usuario_id: 'u', se_fue_en: FUE })).toBe(false)
    expect(activo({ usuario_id: null, se_fue_en: null })).toBe(false)
  })
  it('marca al que ya no está', () => {
    expect(nombreVisible({ nombre: 'Sofi', usuario_id: 'u', se_fue_en: FUE })).toBe('Sofi (ya no está)')
    expect(nombreVisible({ nombre: 'Sofi', usuario_id: 'u', se_fue_en: null })).toBe('Sofi')
  })
})

describe('quienesDe', () => {
  it('yo primero y el que se fue marcado', () => {
    const filas = [fila('d', 'Dani'), fila('c', 'Caro'), fila('s', 'Sofi', { se_fue_en: FUE })] as IntegranteRow[]
    const q = quienesDe(filas, 'u-c')
    expect(q[0]).toMatchObject({ nombre: 'Caro', soyYo: true, activo: true })
    expect(q[1].nombre).toBe('Dani')
    expect(q[2]).toMatchObject({ nombre: 'Sofi (ya no está)', activo: false, soyYo: false })
  })
})

describe('alIrme', () => {
  const hoy = '2026-11-19'
  const pasado = { inicio: '2026-01-01', fin: '2026-01-10' }
  const proximo = { inicio: '2027-01-01', fin: '2027-01-10' }
  const enCurso = { inicio: '2026-11-15', fin: '2026-11-25' }
  const org = (id: string, nombre: string, o: Partial<FilaIntegrante> = {}) => fila(id, nombre, { rol: 'organizador', ...o })

  it('se borra si todos los demás se fueron', () => {
    expect(alIrme(proximo, [org('c', 'Caro'), fila('s', 'Sofi', { se_fue_en: FUE })], 'c', hoy)).toEqual({ tipo: 'se-borra' })
  })
  it('te vas si no organizo', () => {
    expect(alIrme(proximo, [org('h', 'Chiara'), fila('c', 'Caro')], 'c', hoy)).toEqual({ tipo: 'te-vas', organiza: 'Chiara' })
  })
  it('pasa al activo más antiguo en un viaje pasado', () => {
    const fs = [org('c', 'Caro'), fila('d', 'Dani', { creado_en: '2026-03-01T00:00:00Z' }), fila('h', 'Chiara', { creado_en: '2026-02-01T00:00:00Z' })]
    expect(alIrme(pasado, fs, 'c', hoy)).toEqual({ tipo: 'pasa', a: 'Chiara' })
  })
  it('saltea al más viejo si se fue', () => {
    const fs = [org('c', 'Caro'), fila('s', 'Sofi', { creado_en: '2026-01-15T00:00:00Z', se_fue_en: FUE }), fila('d', 'Dani', { creado_en: '2026-03-01T00:00:00Z' })]
    expect(alIrme(pasado, fs, 'c', hoy)).toEqual({ tipo: 'pasa', a: 'Dani' })
  })
  it('empate de creado_en: gana el id menor', () => {
    const fs = [org('c', 'Caro'), fila('b', 'Dani'), fila('a', 'Chiara')]
    expect(alIrme(pasado, fs, 'c', hoy)).toEqual({ tipo: 'pasa', a: 'Chiara' })
  })
  it.each([['en curso', enCurso], ['próximo', proximo]])('elige sucesor si el viaje está %s', (_n, v) => {
    const fs = [org('c', 'Caro'), fila('d', 'Dani'), fila('h', 'Chiara'), fila('s', 'Sofi', { se_fue_en: FUE })]
    expect(alIrme(v, fs, 'c', hoy)).toEqual({
      tipo: 'elegir', candidatos: [{ id: 'h', nombre: 'Chiara' }, { id: 'd', nombre: 'Dani' }],
    })
  })
})

describe('armarSucesores', () => {
  const uno: AlIrme = { tipo: 'elegir', candidatos: [{ id: 'h', nombre: 'Chiara' }] }
  const dos: AlIrme = { tipo: 'elegir', candidatos: [{ id: 'h', nombre: 'Chiara' }, { id: 'd', nombre: 'Dani' }] }
  it('un solo candidato entra solo', () => {
    expect(armarSucesores([{ id: 'v1', nombre: 'Salta', al: uno }], {})).toEqual({ ok: true, sucesores: { v1: 'h' } })
  })
  it('sin elegido avisa qué viaje falta', () => {
    expect(armarSucesores([{ id: 'v2', nombre: 'Bariloche', al: dos }], {})).toEqual({ ok: false, falta: 'Bariloche' })
  })
  it('con elegido entra', () => {
    expect(armarSucesores([{ id: 'v2', nombre: 'Bariloche', al: dos }], { v2: 'd' })).toEqual({ ok: true, sucesores: { v2: 'd' } })
  })
  it('los otros tipos no van', () => {
    const vs = [
      { id: 'a', nombre: 'Orlando + Miami', al: { tipo: 'pasa', a: 'Chiara' } as AlIrme },
      { id: 'b', nombre: 'Salta', al: { tipo: 'te-vas', organiza: null } as AlIrme },
      { id: 'c', nombre: 'Bariloche', al: { tipo: 'se-borra' } as AlIrme },
    ]
    expect(armarSucesores(vs, {})).toEqual({ ok: true, sucesores: {} })
  })
})

describe('puedePagar', () => {
  const activa = { usuario_id: 'u', se_fue_en: null }
  const fue = { usuario_id: 'u', se_fue_en: FUE }
  it('quien está activo puede', () => expect(puedePagar(activa, 'i1')).toBe(true))
  it('quien se fue, solo si ya figuraba', () => {
    expect(puedePagar(fue, 'i1', 'i1')).toBe(true)
    expect(puedePagar(fue, 'i1', 'i2')).toBe(false)
    expect(puedePagar(fue, 'i1')).toBe(false)
  })
  it('alguien que no es del viaje no puede', () => expect(puedePagar(null, 'i1', 'i1')).toBe(false))
  it('sin quién, vale', () => expect(puedePagar(null, null)).toBe(true))
})
