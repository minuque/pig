import { expect, test } from "@playwright/test"

import { launchDesktop } from "../support/desktop.js"

test.skip(process.platform === "darwin", "macOS 用原生红绿灯，不渲染自画窗控")

test("自画窗控经 IPC 操作真实窗口", async () => {
  const { app, close } = await launchDesktop({ dev: true })
  const isMaximized = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isMaximized() ?? false)

  try {
    const page = await app.firstWindow()
    const maximize = page.locator('[data-window-control="maximize"]')
    const restore = page.locator('[data-window-control="restore"]')

    await expect(page.locator('[data-window-control="minimize"]')).toBeVisible()
    await expect(maximize.or(restore)).toBeVisible()
    await expect(page.locator('[data-window-control="close"]')).toBeVisible()

    const close = (await page.locator('[data-window-control="close"]').boundingBox())!
    await page.mouse.move(close.x + close.width / 2, close.y + close.height * 2)
    await page.mouse.move(close.x + close.width / 2, close.y + close.height / 2, { steps: 5 })
    await expect(page.locator('[data-slot="tooltip-content"][data-open]')).toContainText("关闭")

    const before = await isMaximized()

    await (before ? restore : maximize).click()
    await expect.poll(isMaximized).toBe(!before)

    await (before ? maximize : restore).click()
    await expect.poll(isMaximized).toBe(before)

    const closed = page.waitForEvent("close")
    await page.locator('[data-window-control="close"]').click()
    await closed
  } finally {
    await close()
  }
})
