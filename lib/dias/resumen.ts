import { diasEntre, rangoCorto } from '@/lib/fechas'
import { enLista } from '@/lib/resumen'
import type { Dia } from './armar'

/** Días del viaje sin nada, seguidos y de la misma ciudad, juntos. */
export function diasLibres(dias: Dia[]) {
  const grupos: { fechas: string[]; ciudad: string | null }[] = []
  let anterior: Dia | undefined
  for (const d of dias) {
    if (d.dentro && d.items.length === 0) {
      const g = grupos.at(-1)
      if (g && anterior && !anterior.items.length && anterior.ciudad === d.ciudad && diasEntre(anterior.fecha, d.fecha) === 1) g.fechas.push(d.fecha)
      else grupos.push({ fechas: [d.fecha], ciudad: d.ciudad })
    }
    anterior = d
  }
  return grupos
}

/** El primer ítem que todavía no pasó; null si el viaje ya terminó. */
export function proximo(dias: Dia[], fuera: Dia[], ahora: { fecha: string; hora: string }) {
  if (dias.length && ahora.fecha > dias.at(-1)!.fecha) return null
  for (const d of [...dias, ...fuera].sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    for (const i of d.items) {
      const hora = i.tipo === 'evento' ? i.evento.hora : i.plan.hora
      if (d.fecha > ahora.fecha || (d.fecha === ahora.fecha && (!hora || hora >= ahora.hora)))
        return { fecha: d.fecha, hora, texto: i.tipo === 'evento' ? i.evento.texto : i.plan.titulo }
    }
  }
  return null
}

/** "15, 16 y 17 de sep" (mismo mes) o "30 de sep y 1 de oct"; con 4 o más (siempre seguidos), el rango: "4 al 18 de sep". */
export function diasSueltos(fechas: string[]) {
  if (fechas.length >= 4) return rangoCorto(fechas[0], fechas.at(-1)!)
  const mes = (f: string) => f.slice(0, 7)
  const corto = (f: string) => rangoCorto(f, f) // "15 de sep"
  if (fechas.every((f) => mes(f) === mes(fechas[0]))) return `${enLista(fechas.map((f) => String(Number(f.slice(8)))))} de ${corto(fechas[0]).split(' de ')[1]}`
  return enLista(fechas.map(corto))
}
