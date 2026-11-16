import { describe, expect, it } from 'vitest'
import { fd } from '@/lib/pruebas'
import { categoriaDe, errorMoneda, leerGasto, puedeTenerGasto } from './leer'

const errs = (campos: Record<string, string>) => { const r = leerGasto(fd(campos), 'USD'); return r.ok ? {} as Record<string, string> : r.errores }

describe('leerGasto', () => {
  it('valida total y concepto', () => {
    expect(errs({ concepto: 'X' }).total).toBe('Poné el total.')
    expect(errs({ concepto: 'X', total: '450,000' }).total).toMatch(/Quisiste decir 450.000/)
    expect(errs({ concepto: 'X', total: '0' }).total).toBe('El total tiene que ser mayor que cero.')
    expect(errs({ total: '10' }).concepto).toBe('Poné qué es.')
  })
  it('fecha vacía es null y categoría vacía es otros', () => {
    expect(leerGasto(fd({ concepto: ' Taxi ', total: '1.200', fecha_limite: '', categoria: '' }), 'USD'))
      .toEqual({ ok: true, fila: { concepto: 'Taxi', categoria: 'otros', total_cents: 120000, moneda: 'USD', fecha_limite: null, en_alojamiento: false } })
    expect(leerGasto(fd({ concepto: 'Casa', total: '1', en_alojamiento: 'on' }), 'USD')).toMatchObject({ ok: true, fila: { en_alojamiento: true } })
  })
})

describe('leerGasto sin precio', () => {
  it('sin_precio no pide total y lo deja en null', () => {
    expect(leerGasto(fd({ concepto: 'Seguro de viaje', sin_precio: 'on', total: '' }), 'USD'))
      .toEqual({ ok: true, fila: { concepto: 'Seguro de viaje', categoria: 'otros', total_cents: null, moneda: 'USD', fecha_limite: null, en_alojamiento: false } })
  })
  it('sin sin_precio y sin total sigue pidiendo el total', () => {
    expect(errs({ concepto: 'Seguro de viaje', total: '' }).total).toBe('Poné el total.')
  })
})

describe('categoriaDe', () => {
  it('espeja privado.categoria_de', () => {
    expect([categoriaDe('parque'), categoriaDe('excursion'), categoriaDe('paquete')]).toEqual(['parques', 'actividades', 'paquete'])
    expect(categoriaDe('extra')).toBe('otros')
  })
})

describe('errorMoneda', () => {
  it('con pagos no deja cambiar la moneda', () => {
    expect(errorMoneda(true, 'USD', 'ARS')).toBe('Tiene pagos cargados: no se puede cambiar la moneda.')
    expect(errorMoneda(true, 'USD', 'USD')).toBeNull()
    expect(errorMoneda(false, 'USD', 'ARS')).toBeNull()
  })
})

describe('puedeTenerGasto', () => {
  it('solo reservada y no incluida', () => {
    expect(puedeTenerGasto({ estado: 'reservada', incluida_en: null })).toBe(true)
    expect(puedeTenerGasto({ estado: 'opcion', incluida_en: null })).toBe(false)
    expect(puedeTenerGasto({ estado: 'descartada', incluida_en: null })).toBe(false)
    expect(puedeTenerGasto({ estado: 'reservada', incluida_en: 'p1' })).toBe(false)
  })
})
