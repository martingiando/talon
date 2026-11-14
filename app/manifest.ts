import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Talón',
    short_name: 'Talón',
    start_url: '/',
    display: 'standalone',
    background_color: '#E3E6E4',
    theme_color: '#161616',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
