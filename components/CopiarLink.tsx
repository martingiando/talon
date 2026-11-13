'use client'

import { useState } from 'react'

export function CopiarLink({ link }: { link: string }) {
  const [copiado, setCopiado] = useState(false)
  return (
    <button type="button" className="btn" onClick={async () => {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2000)
    }}>{copiado ? 'Copiado' : 'Copiá el link'}</button>
  )
}
