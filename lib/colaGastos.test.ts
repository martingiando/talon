import { afterEach, describe, expect, it, vi } from 'vitest'
import { aSubir, avisoSinSubir, conTope, limpiarSubidos, motivoDe, resultadoAGuardar, subirUno, type ApiSubida } from '@/lib/colaGastos'
import type { Pendiente } from '@/lib/gastosViaje'

const foto = new Blob(['x'], { type: 'image/jpeg' })
const pend = (o: Partial<Pendiente> = {}): Pendiente => ({
  id: 'g1', usuarioId: 'u', viajeId: 'v', foto, error: null, subidoEn: null, creadoEn: 1,
  fila: { id: 'g1', dia: '2027-09-14', concepto: 'Café', monto_cents: 500, moneda: 'USD', pagado_por: null, categoria: 'comida', ticket_ruta: 'v/gastos/g1/f.jpg' }, ...o,
})
type Resp = { foto?: { statusCode?: string; message: string }; insertar?: { code?: string; message: string } }
// una respuesta por vuelta de subirUno; la vuelta avanza al llamar a insertar
const falsa = (vueltas: Resp[] = [{}]) => {
  const llamadas: string[] = []
  let n = 0
  const r = () => vueltas[Math.min(n, vueltas.length - 1)]
  const api: ApiSubida = {
    subirFoto: async (ruta, f) => { llamadas.push(`foto:${ruta}:${f === foto}`); return { error: r().foto ?? null } },
    insertar: async (f) => { llamadas.push(`insertar:${f.viaje_id}:${f.creado_en}`); const e = r().insertar ?? null; n++; return { error: e } },
    actualizar: async (f) => { llamadas.push(`actualizar:${f.viaje_id}:${f.id}:${'creado_en' in f}`); return { error: null } },
  }
  return { api, llamadas }
}

describe('subirUno', () => {
  it('sube la foto y después inserta', async () => {
    const { api, llamadas } = falsa()
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'subido' })
    expect(llamadas).toEqual(['foto:v/gastos/g1/f.jpg:true', 'insertar:v:1970-01-01T00:00:00.001Z'])
  })
  it('foto que ya existe (409) sigue con insertar', async () => {
    const { api, llamadas } = falsa([{ foto: { statusCode: '409', message: 'The resource already exists' } }])
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'subido' })
    expect(llamadas[1]).toBe('insertar:v:1970-01-01T00:00:00.001Z')
  })
  it('23505 en insertar actualiza con la misma fila', async () => {
    const { api, llamadas } = falsa([{ insertar: { code: '23505', message: 'dup' } }])
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'subido' })
    expect(llamadas).toEqual(['foto:v/gastos/g1/f.jpg:true', 'insertar:v:1970-01-01T00:00:00.001Z', 'actualizar:v:g1:false'])
  })
  it('dos veces seguidas da subido las dos', async () => {
    const { api } = falsa([{}, { foto: { statusCode: '409', message: 'x' }, insertar: { code: '23505', message: 'dup' } }])
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'subido' })
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'subido' })
  })
  it('sin red reintenta', async () => {
    const { api } = falsa([{ insertar: { message: 'TypeError: Failed to fetch' } }])
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'reintentar' })
  })
  it('un rechazo trae el motivo', async () => {
    const { api } = falsa([{ insertar: { code: '23503', message: 'fk' } }])
    expect(await subirUno(pend(), api)).toEqual({ tipo: 'rechazado', motivo: 'Quien pagó ya no está en el viaje.' })
  })
})

describe('conTope', () => {
  afterEach(() => vi.useRealTimers())
  it('un pedido que no contesta se corta a los 20 s y se reintenta', async () => {
    vi.useFakeTimers()
    const nunca = () => new Promise<never>(() => {})
    const r = subirUno(pend(), conTope({ subirFoto: nunca, insertar: nunca, actualizar: nunca }))
    await vi.advanceTimersByTimeAsync(19_999)
    expect(await Promise.race([r, Promise.resolve('esperando')])).toBe('esperando')
    await vi.advanceTimersByTimeAsync(1)
    expect(await r).toEqual({ tipo: 'reintentar' })
    expect(vi.getTimerCount()).toBe(0)
  })
  it('si contesta antes, no deja el reloj andando', async () => {
    vi.useFakeTimers()
    const { api } = falsa()
    expect(await subirUno(pend(), conTope(api))).toEqual({ tipo: 'subido' })
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('motivoDe', () => {
  it('traduce', () => {
    expect(motivoDe({ code: '42501', message: '' })).toBe('Ya no tenés permiso en este viaje.')
    expect(motivoDe({ statusCode: '403', message: '' })).toBe('Ya no tenés permiso en este viaje.')
    expect(motivoDe({ code: '23503', message: '' })).toBe('Quien pagó ya no está en el viaje.')
    expect(motivoDe({ code: '23514', message: '' })).toBe('Algún dato no es válido. Revisalo.')
    expect(motivoDe({ code: '22P02', message: '' })).toBe('Algún dato no es válido. Revisalo.')
    expect(motivoDe({ statusCode: '413', message: '' })).toBe('La foto es muy pesada.')
    expect(motivoDe({ code: 'PGRST301', message: '' })).toBeNull()
    expect(motivoDe({ message: 'Failed to fetch' })).toBeNull()
  })
})

describe('aSubir', () => {
  it('solo sube lo de la cuenta abierta que espera, del más viejo al más nuevo', () => {
    const ps = [
      pend({ id: 'nuevo', creadoEn: 3 }), pend({ id: 'viejo', creadoEn: 2 }),
      pend({ id: 'otra', usuarioId: 'otra' }), pend({ id: 'subido', subidoEn: 5 }), pend({ id: 'rechazado', error: 'X' }), pend({ id: 'intentado' }),
    ]
    expect(aSubir(ps, 'u', new Set(['intentado'])).map((p) => p.id)).toEqual(['viejo', 'nuevo'])
    expect(aSubir(ps, 'u').map((p) => p.id)).toEqual(['intentado', 'viejo', 'nuevo'])
    expect(aSubir(ps, 'otra').map((p) => p.id)).toEqual(['otra'])
  })
})

describe('limpiarSubidos', () => {
  it('quita lo subido antes de la última copia', () => {
    expect(limpiarSubidos([pend({ subidoEn: 100 })], 200)).toEqual(['g1'])
    expect(limpiarSubidos([pend({ subidoEn: 300 })], 200)).toEqual([])
    expect(limpiarSubidos([pend({ subidoEn: 100 })], null)).toEqual([])
    expect(limpiarSubidos([pend()], 200)).toEqual([])
  })
})

describe('resultadoAGuardar', () => {
  const ok = { tipo: 'subido' } as const
  it('si la borraron, no escribe', () => expect(resultadoAGuardar(pend(), undefined, ok)).toBeNull())
  it('si la editaron mientras subía, no escribe', () => {
    const editada = pend({ fila: { ...pend().fila, monto_cents: 999 } })
    expect(resultadoAGuardar(pend(), editada, ok)).toBeNull()
  })
  it('sin cambios y subida, la marca', () => {
    expect(resultadoAGuardar(pend(), pend(), ok)).toMatchObject({ foto: null, subidoEn: expect.any(Number) })
  })
  it('sin cambios y rechazada, guarda el error', () => {
    expect(resultadoAGuardar(pend(), pend(), { tipo: 'rechazado', motivo: 'X' })).toMatchObject({ error: 'X', subidoEn: null })
  })
})

describe('avisoSinSubir', () => {
  it('singular y plural', () => {
    expect(avisoSinSubir(1)).toBe('Tenés 1 gasto que todavía no se subió. Esperá a tener buena señal y probá de nuevo.')
    expect(avisoSinSubir(3)).toBe('Tenés 3 gastos que todavía no se subieron. Esperá a tener buena señal y probá de nuevo.')
  })
})
