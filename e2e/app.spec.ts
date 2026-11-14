import { expect, test } from '@playwright/test'

test('el manifest y los íconos se ven sin sesión', async ({ request, page }) => {
  const m = await (await request.get('/manifest.webmanifest')).json()
  expect(m).toMatchObject({ name: 'Talón', short_name: 'Talón', start_url: '/', display: 'standalone', background_color: '#E3E6E4', theme_color: '#161616' })
  expect(m.icons.map((i: { sizes: string }) => i.sizes)).toEqual(['192x192', '512x512'])
  for (const i of m.icons) expect((await request.get(i.src)).status()).toBe(200)
  await page.goto('/login')
  await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveCount(1)
  await expect(page.locator('meta[name="apple-mobile-web-app-title"]')).toHaveAttribute('content', 'Talón')
})
