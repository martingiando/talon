// "10:00 …", "9:30 …", "10 h …", "10hs …": una hora al principio y después el título
const HORA = /^(\d{1,2})(?::(\d{2})|\s?hs?)\s+(.+)$/

export function parsearRenglon(texto: string): { ok: true; hora: string | null; titulo: string } | { ok: false; error: string } {
  const s = texto.trim()
  if (!s) return { ok: false, error: 'Escribí qué van a hacer.' }
  const m = HORA.exec(s)
  const h = Number(m?.[1]), min = Number(m?.[2] ?? 0)
  const conHora = m && h <= 23 && min <= 59
  const titulo = conHora ? m[3] : s
  if (titulo.length > 200) return { ok: false, error: 'Es muy largo: hasta 200 caracteres.' }
  return { ok: true, hora: conHora ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null, titulo }
}
