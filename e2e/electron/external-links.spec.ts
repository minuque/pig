import { expect, test } from "@playwright/test"

import { launchDesktop } from "../support/desktop.js"

test("window.open 被主进程拒绝，不新开 Electron 窗口", async () => {
  const { app, vitePort, close } = await launchDesktop({ dev: true })

  try {
    const page = await app.firstWindow()
    await expect(page).toHaveURL(new RegExp(`^http://127\\.0\\.0\\.1:${vitePort}/`))

    const opened = await page.evaluate(() => window.open("about:blank", "_blank"))

    expect(opened).toBeNull()
    expect(app.windows()).toHaveLength(1)
  } finally {
    await close()
  }
})
