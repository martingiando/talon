import type { Metadata, Viewport } from 'next'
import { Barlow, Barlow_Condensed, Red_Hat_Mono } from 'next/font/google'
import { SerwistProvider } from '@serwist/turbopack/react'
import { Guardado } from '@/components/Guardado'
import { SubirGastos } from '@/components/SubirGastos'
import './talon.css'

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' })
const cond = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-cond' })
const mono = Red_Hat_Mono({ subsets: ['latin'], weight: ['500'], variable: '--font-mono' })

const DESCRIPCION = 'Reservas, pagos y el día a día, en un lugar. Lo de hoy y los vouchers, también sin conexión.'

export const metadata: Metadata = {
  title: { template: '%s · Talón', default: 'Talón' },
  description: DESCRIPCION,
  // al compartir un link (WhatsApp, iMessage): "Talón", la frase y app/opengraph-image.png (se arma desde brand/og.html)
  metadataBase: process.env.SITE_URL ? new URL(process.env.SITE_URL) : undefined,
  openGraph: { title: 'Talón', description: DESCRIPCION, siteName: 'Talón', locale: 'es_AR', type: 'website' },
  appleWebApp: { capable: true, title: 'Talón', statusBarStyle: 'default' },
}

// sin "cover", iOS da 0 en env(safe-area-inset-*) y las pestañas quedan bajo la barrita de inicio
export const viewport: Viewport = { viewportFit: 'cover' }

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    // suppressHydrationWarning: el script de abajo pone data-sin-red antes de hidratar
    <html lang="es" className={`${body.variable} ${cond.variable} ${mono.variable}`} suppressHydrationWarning>
      <head>
        {/* sin red, lo que edita (.solo-red) ya no se pinta; después lo sigue AvisoSinRed */}
        <script dangerouslySetInnerHTML={{ __html: `(function(){try{if(!navigator.onLine)document.documentElement.setAttribute("data-sin-red","")}catch(e){}})()` }} />
      </head>
      <body>
        {/* reloadOnOnline recargaría y perdería lo que se está escribiendo; cacheOnNavigation guardaría páginas que no van sin conexión */}
        <SerwistProvider swUrl="/serwist/sw.js" disable={process.env.NODE_ENV === 'development'} cacheOnNavigation={false} reloadOnOnline={false}>
          {children}
          <Guardado />
          <SubirGastos />
        </SerwistProvider>
      </body>
    </html>
  )
}
