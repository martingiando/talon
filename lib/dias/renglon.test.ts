import { describe, expect, it } from 'vitest'
import { parsearRenglon } from './renglon'

describe('parsearRenglon', () => {
  it('una hora al principio es la hora del plan, con cero adelante', () => {
    expect(parsearRenglon('10:00 Magic Kingdom')).toEqual({ ok: true, hora: '10:00', titulo: 'Magic Kingdom' })
    expect(parsearRenglon('9:30 Desayuno')).toEqual({ ok: true, hora: '09:30', titulo: 'Desayuno' })
    expect(parsearRenglon('10 h Magic Kingdom')).toEqual({ ok: true, hora: '10:00', titulo: 'Magic Kingdom' })
    expect(parsearRenglon('10hs Shopping')).toEqual({ ok: true, hora: '10:00', titulo: 'Shopping' })
  })
  it('lo que no es una hora válida queda en el título', () => {
    expect(parsearRenglon('2 parques')).toEqual({ ok: true, hora: null, titulo: '2 parques' })
    expect(parsearRenglon('25:00 algo')).toEqual({ ok: true, hora: null, titulo: '25:00 algo' })
    expect(parsearRenglon('10:60 algo')).toEqual({ ok: true, hora: null, titulo: '10:60 algo' })
    expect(parsearRenglon('10:00')).toEqual({ ok: true, hora: null, titulo: '10:00' })
  })
  it('limpia los espacios', () => {
    expect(parsearRenglon('  Shopping  ')).toEqual({ ok: true, hora: null, titulo: 'Shopping' })
  })
  it('vacío o muy largo es un error', () => {
    expect(parsearRenglon('')).toEqual({ ok: false, error: 'Escribí qué van a hacer.' })
    expect(parsearRenglon('   ')).toEqual({ ok: false, error: 'Escribí qué van a hacer.' })
    expect(parsearRenglon('x'.repeat(201))).toEqual({ ok: false, error: 'Es muy largo: hasta 200 caracteres.' })
    expect(parsearRenglon(`10:00 ${'x'.repeat(200)}`)).toEqual({ ok: true, hora: '10:00', titulo: 'x'.repeat(200) })
  })
})
