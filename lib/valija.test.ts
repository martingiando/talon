import { describe, expect, it } from 'vitest'
import { cuantoFalta, limpiarTexto } from '@/lib/valija'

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
})
