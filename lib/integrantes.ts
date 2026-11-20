import type { IntegranteRow } from '@/lib/supabase/filas'

type Estado = { usuario_id: string | null; se_fue_en: string | null }

// activo = tiene cuenta y no se fue del viaje
export const activo = (i: Estado) => i.se_fue_en === null && i.usuario_id !== null

/** Quien paga tiene que estar en el viaje y activo, salvo que ya fuera quien figuraba. */
export function puedePagar(fila: Estado | null, quien: string | null, actual?: string | null): boolean {
  if (!quien) return true
  return !!fila && (activo(fila) || quien === actual)
}

export const nombreVisible = (i: Estado & { nombre: string }) => (activo(i) ? i.nombre : `${i.nombre} (ya no está)`)

export type Quien = { id: string; nombre: string; soyYo: boolean; activo: boolean }

export function quienesDe(integrantes: IntegranteRow[], usuarioId: string | undefined): Quien[] {
  return integrantes
    .map((i) => ({ id: i.id, nombre: nombreVisible(i), soyYo: usuarioId !== undefined && i.usuario_id === usuarioId, activo: activo(i) }))
    .sort((a, b) => Number(b.soyYo) - Number(a.soyYo))
}

export type AlIrme =
  | { tipo: 'se-borra' }
  | { tipo: 'elegir'; candidatos: { id: string; nombre: string }[] }
  | { tipo: 'pasa'; a: string }
  | { tipo: 'te-vas'; organiza: string | null }

export type FilaIntegrante = Pick<IntegranteRow, 'id' | 'nombre' | 'rol' | 'creado_en' | 'usuario_id' | 'se_fue_en'>

// yo = id de integrante del que se va
export function alIrme(viaje: { inicio: string; fin: string }, integrantes: FilaIntegrante[], yo: string, hoy: string): AlIrme {
  const otros = integrantes.filter((i) => i.id !== yo && activo(i))
  if (otros.length === 0) return { tipo: 'se-borra' }
  if (integrantes.find((i) => i.id === yo)?.rol !== 'organizador') {
    return { tipo: 'te-vas', organiza: otros.find((i) => i.rol === 'organizador')?.nombre ?? null }
  }
  if (viaje.fin < hoy) {
    const [mas] = [...otros].sort((a, b) => a.creado_en.localeCompare(b.creado_en) || a.id.localeCompare(b.id))
    return { tipo: 'pasa', a: mas.nombre }
  }
  const candidatos = otros.map((i) => ({ id: i.id, nombre: i.nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
  return { tipo: 'elegir', candidatos }
}

export function armarSucesores(
  viajes: { id: string; nombre: string; al: AlIrme }[],
  elegidos: Record<string, string>,
): { ok: true; sucesores: Record<string, string> } | { ok: false; falta: string } {
  const sucesores: Record<string, string> = {}
  for (const v of viajes) {
    if (v.al.tipo !== 'elegir') continue
    const id = v.al.candidatos.length === 1 ? v.al.candidatos[0].id : elegidos[v.id]
    if (!id) return { ok: false, falta: v.nombre }
    sucesores[v.id] = id
  }
  return { ok: true, sucesores }
}
