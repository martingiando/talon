import type { Metadata, Viewport } from 'next'
import { Barlow, Barlow_Condensed, Red_Hat_Mono } from 'next/font/google'
import { SerwistProvider } from '@serwist/turbopack/react'
import { Guardado } from '@/components/Guardado'
import './talon.css'

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' })
const cond = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-cond' })
const mono = Red_Hat_Mono({ subsets: ['latin'], weight: ['500'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: { template: '%s · Talón', default: 'Talón' },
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
        </SerwistProvider>
      </body>
    </html>
  )
}
