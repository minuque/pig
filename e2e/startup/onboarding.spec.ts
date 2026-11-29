import { readFile } from "node:fs/promises"
import { join } from "node:path"

import { checkpoint } from "../support/checkpoint.js"
import { expect, test } from "../support/fixtures.js"

const AVATAR = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
  "base64",
)

test(
  "首启引导：名字头像、外观、收藏模型、选目录后进入工作台，之后不再弹出",
  {
    tag: "@evidence",
    annotation: [
      { type: "covers", description: "apps/web/src/features/onboarding/" },
      { type: "covers", description: "apps/web/src/client/preferences.ts" },
      { type: "covers", description: "packages/gateway/src/system/preferences.ts" },
      { type: "covers", description: "e2e/startup/onboarding.spec.ts" },
    ],
  },
  async ({ page, firstRunGateway }) => {
    test.setTimeout(120_000)
    await page.goto(firstRunGateway.entryUrl)

    const dialog = page.getByRole("dialog", { name: "欢迎使用 pig" })

    await expect(dialog).toBeVisible({ timeout: 30_000 })
    await checkpoint(page, "1-welcome", "首次启动直接进入引导，logo 与启动画面同尺寸")

    await page.getByRole("button", { name: "开始" }).click()
    await page.getByLabel("你的名字").fill("小 Q")
    await page.locator(".onboarding-avatar input[type=file]").setInputFiles({
      name: "avatar.png",
      mimeType: "image/png",
      buffer: AVATAR,
    })
    await expect(page.getByRole("button", { name: "用回默认头像" })).toBeVisible()
    await checkpoint(page, "2-profile", "填名字、换头像，点继续后飞进预览的头像栏")

    await page.getByRole("button", { name: "继续" }).click()
    await page
      .locator(".onboarding-theme")
      .filter({ has: page.getByRole("radio", { name: /^深色/ }) })
      .click()
    await expect(page.locator("html")).toHaveClass(/dark/)
    await checkpoint(page, "3-appearance", "选深色立即生效，卡片是对应配色的缩小工作台")

    await page.getByRole("button", { name: "继续" }).click()
    await page.locator('.onboarding-pick-row[data-pick="local/e2e-model"] label').click()
    await expect(page.getByText("已收藏 1 个。输入框里随时能换。")).toBeVisible()
    await expect(page.locator(".onboarding-flyer")).toHaveCount(0)
    await checkpoint(page, "4-models", "列出已连接供应商的模型，选中的写进收藏模型")

    await page.getByRole("button", { name: "继续" }).click()
    await expect(page.getByRole("heading", { name: "打开你的第一个项目" })).toBeVisible()
    await checkpoint(page, "5-project", "最后一步选工作目录，也可以先跳过")

    await page.getByRole("button", { name: "选择文件夹" }).click()
    await expect(page.locator(".onboarding")).toHaveCount(0)
    await expect(page.locator(".footer-name")).toHaveText("小 Q")
    await expect(page.locator(".footer-logo")).toHaveAttribute("src", /^data:image\//)
    await checkpoint(page, "6-workbench", "选完目录变形进工作台，侧栏底部是新名字和头像")

    const saved = JSON.parse(
      await readFile(join(firstRunGateway.pigHome, "preferences.json"), "utf8"),
    ) as Record<string, unknown>

    expect(saved).toMatchObject({
      onboarded: true,
      userName: "小 Q",
      theme: "dark",
      favoriteModels: ["local/e2e-model"],
    })
    expect(saved.userAvatar).toMatch(/^data:image\//)

    await page.reload()
    await expect(page.locator("nav.session-list")).toBeVisible({ timeout: 30_000 })
    await expect(page.locator(".onboarding")).toHaveCount(0)

    await page.locator(".nav-footer").getByRole("button", { name: "设置" }).click()
    await page.locator(".settings-nav").getByRole("button", { name: "关于" }).click()
    await page.locator("#setting-onboarding").getByRole("button", { name: "打开" }).click()
    await expect(dialog).toBeVisible()
    await checkpoint(page, "7-reopen", "关于页可以重新打开引导")
  },
)
