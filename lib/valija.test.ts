import { describe, expect, it } from 'vitest'
import { cuantoFalta, faltaEnSeccion, limpiarNombre, limpiarTexto } from '@/lib/valija'

describe('valija', () => {
  it('limpia el texto y acepta de 1 a 80 caracteres', () => {
    expect(limpiarTexto('  Lentes ')).toBe('Lentes')
    expect(limpiarTexto('x'.repeat(80))).toHaveLength(80)
    expect(limpiarTexto('   ')).toBeNull()
    expect(limpiarTexto('x'.repeat(81))).toBeNull()
    expect(limpiarTexto(3)).toBeNull()
    expect(limpiarTexto('Cargador\n de la  cámara')).toBe('Cargador de la cámara') // lo pegado de varias líneas queda en una
  })

  it('dice cuánto falta', () => {
    const de = (sin: number, total: number) => Array.from({ length: total }, (_, i) => ({ hecho: i >= sin }))
    expect(cuantoFalta([])).toBe('')
    expect(cuantoFalta(de(3, 6))).toBe('Te faltan 3 de 6')
    expect(cuantoFalta(de(1, 6))).toBe('Te falta 1 de 6')
    expect(cuantoFalta(de(0, 6))).toBe('Está todo')
  })

  it('limpia el nombre de una sección y acepta de 1 a 40 caracteres', () => {
    expect(limpiarNombre('  Bolso de ski ')).toBe('Bolso de ski')
    expect(limpiarNombre('x'.repeat(40))).toHaveLength(40)
    expect(limpiarNombre('x'.repeat(41))).toBeNull()
    expect(limpiarNombre('   ')).toBeNull()
    expect(limpiarNombre(null)).toBeNull()
    expect(limpiarNombre('Valija\n  2')).toBe('Valija 2')
  })

  it('dice cuánto falta en una sección', () => {
    const de = (sin: number, total: number) => Array.from({ length: total }, (_, i) => ({ hecho: i >= sin }))
    expect(faltaEnSeccion([])).toBe('')
    expect(faltaEnSeccion(de(2, 4))).toBe('Faltan 2 de 4')
    expect(faltaEnSeccion(de(1, 3))).toBe('Falta 1 de 3')
    expect(faltaEnSeccion(de(0, 3))).toBe('Está todo')
  })
})
