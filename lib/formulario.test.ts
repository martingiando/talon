import { describe, expect, it } from 'vitest'
import { filas, lineas } from './formulario'
import { fd } from './pruebas'

describe('formulario', () => {
  it('lineas recorta y saca vacías', () => {
    expect(lineas('Desayuno\n\n  Valija 23 kg ')).toEqual(['Desayuno', 'Valija 23 kg'])
    expect(lineas(null)).toEqual([])
  })
  it('filas ordena por N y saca las vacías', () => {
    const f = fd({ 'tramos.1.origen': 'Miami', 'tramos.0.origen': 'Buenos Aires', 'tramos.2.origen': ' ' })
    expect(filas(f, 'tramos')).toEqual([{ origen: 'Buenos Aires' }, { origen: 'Miami' }])
  })
})
