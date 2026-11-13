import type { Page } from '@playwright/test'

const MAILPIT = 'http://127.0.0.1:55324'

export function mailNuevo(): string {
  return `p${Date.now()}${Math.random().toString(36).slice(2, 8)}@talon.test`
}

/** Espera el mail en Mailpit y devuelve el link con token_hash. */
export async function linkDelMail(email: string): Promise<string> {
  for (let i = 0; i < 40; i++) {
    const busqueda = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)
    const { messages } = (await busqueda.json()) as { messages: { ID: string }[] }
    if (messages?.length) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${messages[0].ID}`)).json()) as { HTML: string; Text: string }
      const link = /http\S+token_hash=\S+?(?=["\s)])/.exec(msg.HTML || msg.Text)?.[0]
      if (link) return link.replaceAll('&amp;', '&')
    }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`No llegó el mail a ${email}`)
}

/** Pide el link desde /login y lo abre en la misma página. */
export async function entrar(page: Page, email: string, next?: string): Promise<void> {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : '/login')
  await page.getByLabel('Tu mail').fill(email)
  await page.getByRole('button', { name: 'Mandame el link' }).click()
  await page.getByText('Listo. Revisá tu mail').waitFor()
  await page.goto(await linkDelMail(email))
}
