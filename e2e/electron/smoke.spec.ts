import { expect, test } from "@playwright/test"

import { launchDesktop } from "../support/desktop.js"

type PreloadBridge = { setThemeColor?: unknown }

test("桌面壳启动：preload、网关与渲染进程都就位", async () => {
  const { app, vitePort, close } = await launchDesktop({ dev: true })

  try {
    const page = await app.firstWindow()

    await expect(page).toHaveURL(new RegExp(`^http://127\\.0\\.0\\.1:${vitePort}/`))
    await expect(page).toHaveTitle("pig")
    expect(await page.evaluate(() => document.documentElement.dataset.pigDesktopPlatform)).toBe(
      process.platform,
    )
    expect(
      await page.evaluate(
        () =>
          typeof (window as unknown as { pigDesktop?: PreloadBridge }).pigDesktop?.setThemeColor,
      ),
    ).toBe("function")
    await expect(page.locator("#app")).not.toBeEmpty()
    expect(
      await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isFocused()),
    ).toBe(false)
  } finally {
    await close()
  }
})
