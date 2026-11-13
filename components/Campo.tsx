import type { InputHTMLAttributes } from 'react'

export function Campo({ etiqueta, error, ...props }: { etiqueta: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="field">
      <span>{etiqueta}</span>
      <input {...props} aria-invalid={error ? true : undefined} />
      {error && <small role="alert">{error}</small>}
    </label>
  )
}
