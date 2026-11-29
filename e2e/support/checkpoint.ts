import { test, type Page } from "@playwright/test"

export async function checkpoint(page: Page, name: string, caption?: string) {
  const body = await page.screenshot({ animations: "disabled" })
  await test.info().attach(name, { body, contentType: "image/png" })

  if (caption)
    test.info().annotations.push({ type: "checkpoint", description: `${name}\t${caption}` })
}
