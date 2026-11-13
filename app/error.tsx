'use client'

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  console.error(error)
  return (
    <main className="wrap">
      <div className="pass"><div className="main">
        <h2 className="title">No pudimos cargar esto.</h2>
        <p className="mute">Revisá tu conexión y probá de nuevo.</p>
        <button className="btn solid" onClick={() => retry()}>Reintentá</button>
      </div></div>
    </main>
  )
}
