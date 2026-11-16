'use client'

import { useSyncExternalStore } from 'react'
import { CopiarLink } from './CopiarLink'

const nada = () => () => {}

/** "Compartí el link" abre el menú de compartir del teléfono, y solo aparece donde ese menú existe y se toca con el dedo
 *  (Chrome y Edge en Windows también tienen navigator.share). Sin él, "Copiá el link" pasa a ser el botón sólido.
 *  En el servidor y al hidratar, no hay menú. */
export function CompartirLink({ link, titulo }: { link: string; titulo: string }) {
  const hay = useSyncExternalStore(nada, () => typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches, () => false)
  return (
    <>
      {hay && (
        <button type="button" className="btn solid alto" onClick={() => navigator.share({ title: titulo, url: link }).catch(() => {})}>
          <svg className="ico" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
            <path d="m16 6-4-4-4 4" />
            <path d="M12 2v13" />
          </svg>
          Compartí el link
        </button>
      )}
      <CopiarLink link={link} solido={!hay} />
    </>
  )
}
