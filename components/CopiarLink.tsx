'use client'

import { useState } from 'react'

export function CopiarLink({ link, solido }: { link: string; solido?: boolean }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <button type="button" className={solido ? 'btn solid alto' : 'btn'} onClick={async () => {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }}>{copiado ? 'Copiado' : 'Copiá el link'}</button>
  )
}
