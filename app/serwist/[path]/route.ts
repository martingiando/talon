import { spawnSync } from 'node:child_process'
import { createSerwistRoute } from '@serwist/turbopack'

// la copia de /sin-conexion se renueva con cada commit; en Vercel, con cada deploy: un redeploy del mismo
// commit con otras variables cambia los chunks y la copia vieja quedaría apuntando a archivos que ya no están
const revision = (!process.env.VERCEL && spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).stdout?.trim()) || crypto.randomUUID()
const distDir = process.env.TALON_DIST || '.next' // el mismo de next.config.ts

export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: 'app/sw.ts',
  useNativeEsbuild: true,
  additionalPrecacheEntries: [{ url: '/sin-conexion', revision }],
  // los de Serwist más woff2: sin eso las fuentes de next/font no se guardan y sin conexión el código sale en otra letra
  globPatterns: [`${distDir}/static/**/*.{js,css,html,ico,apng,png,avif,jpg,jpeg,jfif,pjpeg,pjp,gif,svg,webp,json,webmanifest,woff2}`, 'public/**/*'],
})
