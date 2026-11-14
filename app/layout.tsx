import type { Metadata } from 'next'
import { Barlow, Barlow_Condensed, Red_Hat_Mono } from 'next/font/google'
import './talon.css'

const body = Barlow({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-body' })
const cond = Barlow_Condensed({ subsets: ['latin'], weight: ['600', '700'], variable: '--font-cond' })
const mono = Red_Hat_Mono({ subsets: ['latin'], weight: ['500'], variable: '--font-mono' })

export const metadata: Metadata = {
  title: { template: '%s · Talón', default: 'Talón' },
  appleWebApp: { capable: true, title: 'Talón', statusBarStyle: 'default' },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${body.variable} ${cond.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  )
}
