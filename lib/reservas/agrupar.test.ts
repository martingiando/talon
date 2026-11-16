import { describe, expect, it } from 'vitest'
import type { GastoRow, PagoRow, ReservaRow } from '@/lib/supabase/filas'
import { agruparReservas, filasComparacion, porDiaYTipo } from './agrupar'

const res = (o: Partial<ReservaRow>): ReservaRow => ({
  id: o.titulo ?? 'x', viaje_id: 'v', tipo: 'alquiler_auto', estado: 'opcion', titulo: 'T', grupo: null, incluida_en: null,
  precio_cents: null, moneda: 'USD', inicio: null, fin: null, ciudad: null, detalles: {}, incluye: [], link: null, notas: null,
  proveedor: null, codigo: null, ...o,
}) as ReservaRow
const gasto = (reserva_id: string): GastoRow & { pagos: PagoRow[] } =>
  ({ id: 'g' + reserva_id, reserva_id, total_cents: 100, moneda: 'USD', pagos: [] }) as unknown as GastoRow & { pagos: PagoRow[] }

describe('agruparReservas', () => {
  it('agrupa opciones por grupo, ordenadas por precio y sin precio al final', () => {
    const { porDecidir } = agruparReservas([
      res({ titulo: 'B', grupo: 'Auto', precio_cents: 26800 }), res({ titulo: 'N', grupo: 'Auto' }),
      res({ titulo: 'A', grupo: 'Auto', precio_cents: 31200 }),
    ], [])
    expect(porDecidir).toHaveLength(1)
    expect(porDecidir[0].nombre).toBe('Auto')
    expect(porDecidir[0].tipo).toBe('alquiler_auto')
    expect(porDecidir[0].opciones.map((o) => o.titulo)).toEqual(['B', 'A', 'N'])
  })
  it('una opción sin grupo es su propio grupo', () => {
    const { porDecidir } = agruparReservas([res({ titulo: 'A' }), res({ titulo: 'B' })], [])
    expect(porDecidir.map((g) => g.nombre)).toEqual([null, null])
  })
  it('Extras va al final', () => {
    const { secciones } = agruparReservas([
      res({ titulo: 'E', tipo: 'extra', estado: 'reservada' }), res({ titulo: 'P', tipo: 'parque', estado: 'reservada' }),
    ], [])
    expect(secciones.map((s) => s.titulo).at(-1)).toBe('Extras')
  })
  it('secciones en orden, sin vacías, ordenadas por inicio y título; une el gasto', () => {
    const { secciones } = agruparReservas([
      res({ titulo: 'Z', tipo: 'parque', estado: 'reservada' }),
      res({ titulo: 'B', tipo: 'transporte', estado: 'reservada', inicio: '2027-09-05' }),
      res({ titulo: 'A', tipo: 'transporte', estado: 'reservada', inicio: '2027-09-04' }),
      res({ titulo: 'C', tipo: 'transporte', estado: 'reservada' }),
      res({ titulo: 'P', tipo: 'paquete', estado: 'reservada' }),
    ], [gasto('A')])
    expect(secciones.map((s) => s.tipo)).toEqual(['paquete', 'transporte', 'parque'])
    const t = secciones[1].reservas
    expect(t.map((r) => r.titulo)).toEqual(['A', 'B', 'C'])
    expect(t[0].gasto?.id).toBe('gA')
    expect(t[1].gasto).toBeNull()
  })
  it('las incluidas van en su paquete y las descartadas en su sección', () => {
    const { secciones } = agruparReservas([
      res({ id: 'p', titulo: 'Disney', tipo: 'paquete', estado: 'reservada' }),
      res({ titulo: 'Cena', tipo: 'excursion', estado: 'reservada', incluida_en: 'p' }),
      res({ titulo: 'Viejo', tipo: 'alojamiento', estado: 'descartada' }),
    ], [])
    expect(secciones.map((s) => s.tipo)).toEqual(['paquete', 'alojamiento'])
    expect(secciones[0].reservas[0].incluidas.map((i) => i.titulo)).toEqual(['Cena'])
    expect(secciones[1].reservas).toEqual([])
    expect(secciones[1].descartadas.map((d) => d.titulo)).toEqual(['Viejo'])
  })
})

describe('porDiaYTipo', () => {
  const r = [
    res({ titulo: 'Universal Endless Summer', tipo: 'alojamiento', inicio: '2027-09-11T16:00:00' }),
    res({ titulo: '2-Day Park-to-Park', tipo: 'parque', inicio: '2027-09-11T00:00:00' }),
    res({ titulo: 'Vuelo', tipo: 'transporte', inicio: '2027-09-11T20:00:00' }),
    res({ titulo: 'Seguro', tipo: 'extra', inicio: null }),
    res({ titulo: 'Express Pass', tipo: 'parque', inicio: '2027-09-11T00:00:00' }),
  ]
  const esperado = ['Vuelo', 'Universal Endless Summer', '2-Day Park-to-Park', 'Express Pass', 'Seguro']
  it('ordena por día, tipo y título, con los sin fecha al final', () => {
    expect([...r].sort(porDiaYTipo).map((x) => x.titulo)).toEqual(esperado)
  })
  it('las incluidas de un paquete salen en ese orden', () => {
    const p = res({ id: 'p', titulo: 'Paq', tipo: 'paquete', estado: 'reservada' })
    const { secciones } = agruparReservas([p, ...r.map((x) => ({ ...x, estado: 'reservada' as const, incluida_en: 'p' }))], [])
    expect(secciones[0].reservas[0].incluidas.map((i) => i.titulo)).toEqual(esperado)
  })
})

describe('filasComparacion', () => {
  const autos = [312, 268, 405].map((p) => res({ precio_cents: p * 100 }))
  it('marca el mejor precio', () => {
    expect(filasComparacion('alquiler_auto', autos)[0]).toEqual({
      rotulo: 'Precio total', valores: ['USD 312,00', 'USD 268,00', 'USD 405,00'], mejor: 1,
    })
  })
  it('sin mejor si hay monedas distintas; sin precio dice Sin precio', () => {
    const f = filasComparacion('alquiler_auto', [autos[0], res({ precio_cents: 100, moneda: 'ARS' }), res({})])[0]
    expect(f.mejor).toBeUndefined()
    expect(f.valores[2]).toBe('Sin precio')
  })
  it('un extra compara precio y fechas', () => {
    const f = filasComparacion('extra', [res({ titulo: 'A', tipo: 'extra', inicio: '2027-09-04', fin: '2027-09-18' }), res({ titulo: 'B', tipo: 'extra' })])
    expect(f.map((x) => x.rotulo)).toEqual(['Precio total', 'Fechas'])
  })
  it('rótulos por tipo (con datos en cada uno)', () => {
    const lleno = res({
      ciudad: 'Miami', inicio: '2027-09-14T10:00:00', fin: '2027-09-18T11:00:00', incluye: ['x'],
      detalles: { tramos: [{ origen: 'A', destino: 'B' }], escalas: '1', cancelacion_politica: 'x', seguro: 'x', tipo_entrada: 'x', duracion: 'x', retiro_lugar: 'x', devolucion_lugar: 'x', punto_encuentro: 'x' },
    })
    const r = (t: Parameters<typeof filasComparacion>[0]) => filasComparacion(t, [lleno]).map((f) => f.rotulo)
    expect(r('transporte')).toEqual(['Precio total', 'Salida', 'Llegada', 'Escalas', 'Incluye'])
    expect(r('alojamiento')).toEqual(['Precio total', 'Ciudad', 'Fechas', 'Cancelación', 'Incluye'])
    expect(r('alquiler_auto')).toEqual(['Precio total', 'Retiro', 'Devolución', 'Seguro', 'Incluye'])
    expect(r('parque')).toEqual(['Precio total', 'Entrada', 'Validez', 'Incluye'])
    expect(r('excursion')).toEqual(['Precio total', 'Encuentro', 'Duración', 'Incluye'])
    expect(r('paquete')).toEqual(['Precio total', 'Fechas', 'Incluye'])
  })
  it('en un ida y vuelta, Llegada es la de la ida', () => {
    const t = (origen: string, destino: string, salida: string, llegada: string) => ({ origen, destino, salida, llegada })
    const f = filasComparacion('transporte', [res({ tipo: 'transporte', detalles: { ida_y_vuelta: true, tramos: [t('BA', 'Miami', '2027-09-04T08:10:00', '2027-09-04T15:40:00'), t('Miami', 'BA', '2027-09-18T17:00:00', '2027-09-19T05:00:00')] } })])
    expect(f.find((x) => x.rotulo === 'Llegada')!.valores[0]).toContain('Miami')
  })
  it('oculta las filas donde todas las opciones dan —', () => {
    expect(filasComparacion('alquiler_auto', [res({}), res({})]).map((f) => f.rotulo)).toEqual(['Precio total'])
    const f = filasComparacion('alquiler_auto', [res({}), res({ detalles: { seguro: 'Total' } })])
    expect(f.map((x) => x.rotulo)).toEqual(['Precio total', 'Seguro'])
    expect(f[1].valores).toEqual(['—', 'Total'])
  })
  it('las horas llevan su fecha', () => {
    const f = filasComparacion('alquiler_auto', [res({ inicio: '2027-09-15T10:00:00', detalles: { retiro_lugar: 'Aeropuerto' } })])
    expect(f.find((x) => x.rotulo === 'Retiro')!.valores[0]).toBe('Aeropuerto, mié 15 de sep, 10:00')
  })
})
