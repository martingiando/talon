import { useSyncExternalStore } from 'react'
import { hoyDispositivo } from '@/lib/fechas'

// al volver a la app (otra pestaña, el celu bloqueado toda la noche) puede ser otro día
const suscribir = (avisar: () => void) => {
  document.addEventListener('visibilitychange', avisar)
  window.addEventListener('focus', avisar)
  return () => {
    document.removeEventListener('visibilitychange', avisar)
    window.removeEventListener('focus', avisar)
  }
}

/** La fecha del reloj del dispositivo ('YYYY-MM-DD'). En el servidor y al hidratar vale `servidor`: con null no se muestra ningún día. */
export const useHoy = (servidor: string | null) => useSyncExternalStore(suscribir, () => hoyDispositivo(), () => servidor)
