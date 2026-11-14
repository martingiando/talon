// shortcut: "hoy" fijo en Buenos Aires; Hoy (Plan 3) usa la hora del lugar del viaje
export const ZONA = 'America/Argentina/Buenos_Aires'

const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MESES_LARGO = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const partes = (iso: string) => {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return { a, m: m - 1, d }
}
const utc = (iso: string) => { const p = partes(iso); return Date.UTC(p.a, p.m, p.d) }

export const hoyISO = (ahora = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(ahora)

export const diasEntre = (desde: string, hasta: string) => Math.round((utc(hasta) - utc(desde)) / 86400000)
export const sumarDias = (iso: string, n: number) => new Date(utc(iso) + n * 86400000).toISOString().slice(0, 10)

const DIAS_LARGO = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']
/** "Martes 7 de septiembre", sin el año. */
export const diaLargo = (iso: string) => `${DIAS_LARGO[new Date(utc(iso)).getUTCDay()]} ${partes(iso).d} de ${MESES_LARGO[partes(iso).m]}`

/** Fecha local del dispositivo como 'YYYY-MM-DD' (no la de Buenos Aires). */
export const hoyDispositivo = (ahora = new Date()) =>
  `${ahora.getFullYear()}-${String(ahora.getMonth() + 1).padStart(2, '0')}-${String(ahora.getDate()).padStart(2, '0')}`

export const fechaLarga = (iso: string) => { const p = partes(iso); return `${p.d} de ${MESES_LARGO[p.m]} de ${p.a}` }
export const fechaCorta = (iso: string) => { const p = partes(iso); return `${p.d} ${MESES[p.m]} ${p.a}` }
export const diaCorto = (iso: string) => {
  const p = partes(iso)
  return `${DIAS[new Date(utc(iso)).getUTCDay()]} ${p.d} de ${MESES[p.m]}`
}

export function rango(inicio: string, fin: string) {
  const i = partes(inicio), f = partes(fin)
  if (i.a !== f.a) return `${i.d} de ${MESES_LARGO[i.m]} de ${i.a} al ${f.d} de ${MESES_LARGO[f.m]} de ${f.a}`
  if (i.m !== f.m) return `${i.d} de ${MESES_LARGO[i.m]} al ${f.d} de ${MESES_LARGO[f.m]} de ${f.a}`
  return `${i.d} al ${f.d} de ${MESES_LARGO[f.m]} de ${f.a}`
}

export function rangoCorto(inicio: string, fin: string) {
  const i = partes(inicio), f = partes(fin)
  if (inicio.slice(0, 10) === fin.slice(0, 10)) return `${i.d} de ${MESES[i.m]}`
  if (i.m !== f.m || i.a !== f.a) return `${i.d} de ${MESES[i.m]} al ${f.d} de ${MESES[f.m]}`
  return `${i.d} al ${f.d} de ${MESES[f.m]}`
}

/** Un solo día lleva su día de la semana ("jue 16 de sep"); si no, el rango corto. */
export const diaORango = (inicio: string, fin: string) =>
  inicio.slice(0, 10) === fin.slice(0, 10) ? diaCorto(inicio) : rangoCorto(inicio, fin)

/** "mié 8 de sep"; con el año ("... de 2028") solo si no es el del viaje. */
export const fechaNatural = (iso: string, anioViaje: number) =>
  `${diaCorto(iso)}${partes(iso).a === anioViaje ? '' : ` de ${partes(iso).a}`}`

/** Un dato no se corta por la mitad ("18 de / sep") y cada "·" queda pegado al dato que sigue. */
export const juntas = (items: string[]) => items.map((s) => s.replaceAll(' ', ' ')).join(' · ')

export function cuentaRegresiva(hoy: string, inicio: string, fin: string): string | null {
  const falta = diasEntre(hoy, inicio)
  if (falta > 0) return falta === 1 ? 'Falta 1 día' : `Faltan ${falta} días`
  if (falta === 0) return 'Empieza hoy'
  return diasEntre(hoy, fin) >= 0 ? 'En curso' : null
}

export function plazo(hoy: string, fechaLimite: string) {
  const d = diasEntre(hoy, fechaLimite)
  if (d === 0) return 'Vence hoy'
  if (d === 1) return 'Vence mañana'
  if (d > 1) return `Vence en ${d} días`
  return d === -1 ? 'Venció ayer' : `Venció hace ${-d} días`
}

export const hora = (ts: string) => (ts.length > 10 ? ts.slice(11, 16) : null)

/** Fecha y hora de ahora en la ZONA, como 'YYYY-MM-DD' y 'HH:MM'. */
export function ahoraLocal(ahora = new Date()) {
  const hora = new Intl.DateTimeFormat('en-GB', { timeZone: ZONA, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ahora)
  return { fecha: hoyISO(ahora), hora }
}
