import { dragOntoPanel as drag, expect, seedWorkspace, test } from "../support/fixtures.js"
import type { Page } from "@playwright/test"
import { COMPLEX_SESSION_ID, COMPLEX_SESSION_NAME } from "../support/prebuild-session.js"
import { installTurnBridge } from "../support/sim-turn.js"

const TILE = ".attach-tray .tile"
const INLINE_CHIP = "[data-attachment-chip]"

async function openComplex(page: Page, entryUrl: string) {
  await page.goto(entryUrl)

  const card = page.locator(".session-card", {
    has: page.getByText(COMPLEX_SESSION_NAME, { exact: true }),
  })

  await expect(card).toBeVisible({ timeout: 30_000 })
  await card.click()
  await expect(page).toHaveURL(new RegExp(`/sessions/${COMPLEX_SESSION_ID}$`))
}

async function typeInto(page: Page, text: string) {
  await page.getByRole("textbox", { name: "Prompt" }).focus()
  await page.keyboard.press("Control+End")
  await page.keyboard.type(text)
}

test("附件随 Prompt 发送：逐个 stage 后由 WS prompt 带 batch 提交", async ({
  page,
  complexGateway,
}) => {
  test.setTimeout(120_000)
  await seedWorkspace(page, complexGateway.workspaceId)
  const bridge = await installTurnBridge(page)
  const stages: URL[] = []

  page.on("response", (response) => {
    if (response.url().includes("/attachments/stage")) stages.push(new URL(response.url()))
  })

  await openComplex(page, complexGateway.entryUrl)
  await drag(page, "drop")
  await expect(page.locator(TILE)).toHaveCount(1)
  await expect(page.locator(INLINE_CHIP)).toHaveCount(1)

  await typeInto(page, "附件一轮")
  await page.locator("button.send").click()

  await expect.poll(() => stages.length).toBe(2)
  expect(stages.map((url) => url.searchParams.get("name")).sort()).toEqual(["note.md", "shot.png"])

  const batch = stages[0]!.searchParams.get("batch")

  expect(new Set(stages.map((url) => url.searchParams.get("batch"))).size).toBe(1)
  await expect.poll(() => bridge.promptBatches.length).toBe(1)
  expect(bridge.promptBatches).toEqual([batch])
  await expect(page.locator(".row-user").filter({ hasText: "附件一轮" }).first()).toBeVisible()
  await expect(page.locator(".attach-tray")).toHaveCount(0)
  await expect(page.locator(INLINE_CHIP)).toHaveCount(0)
})

test("发送中被中止：不再发 prompt，丢弃批次且保留附件", async ({ page, complexGateway }) => {
  test.setTimeout(120_000)
  await seedWorkspace(page, complexGateway.workspaceId)
  const bridge = await installTurnBridge(page)
  let releaseStage = () => {}
  const stageGate = new Promise<void>((resolve) => {
    releaseStage = resolve
  })

  await page.route(/\/attachments\/stage/, async (route) => {
    await stageGate
    await route.continue()
  })

  await openComplex(page, complexGateway.entryUrl)
  await drag(page, "drop")
  await expect(page.locator(TILE)).toHaveCount(1)
  await expect(page.locator(INLINE_CHIP)).toHaveCount(1)

  const staged = page.waitForRequest((request) => request.url().includes("/attachments/stage"))
  const discarded = page.waitForResponse((response) =>
    response.url().includes("/attachments/discard"),
  )

  await typeInto(page, "会被中止的一轮")
  await page.locator("button.send").click()
  const stageRequest = await staged

  await page.keyboard.press("Escape")
  releaseStage()

  const discard = await discarded
  const batch = new URL(stageRequest.url()).searchParams.get("batch")

  expect(discard.status()).toBe(200)
  expect(discard.request().postDataJSON()).toEqual({ batch })
  expect(bridge.promptBatches).toEqual([])
  await expect(page.locator(TILE)).toHaveCount(1)
  await expect(page.locator(".attach-tray .file")).toHaveCount(1)
})

test("单个附件上传失败：报错可重试，其他附件与草稿保留", async ({ page, complexGateway }) => {
  test.setTimeout(120_000)
  await seedWorkspace(page, complexGateway.workspaceId)
  const bridge = await installTurnBridge(page)
  let failOnce = true

  await page.route(/\/attachments\/stage/, async (route) => {
    const name = new URL(route.request().url()).searchParams.get("name")

    if (name === "shot.png" && failOnce) {
      failOnce = false
      await route.fulfill({ status: 500, json: { code: "SERVER_ERROR" } })
      return
    }

    await route.continue()
  })

  await openComplex(page, complexGateway.entryUrl)
  await drag(page, "drop")
  await expect(page.locator(TILE)).toHaveCount(1)
  await expect(page.locator(INLINE_CHIP)).toHaveCount(1)

  const prompt = page.getByRole("textbox", { name: "Prompt" })
  const failed = page.waitForResponse(
    (response) => response.url().includes("/attachments/stage") && response.status() === 500,
  )

  await typeInto(page, "上传失败的一轮")
  await page.locator("button.send").click()
  await failed

  const shot = page.locator(TILE)

  await expect(shot).toHaveAttribute("data-status", "error")
  await expect(shot.getByRole("button", { name: "重试" })).toBeVisible()
  await expect(page.locator(INLINE_CHIP)).toHaveCount(1)
  await expect(page.getByRole("button", { name: "移除 shot.png" })).toBeVisible()
  await expect(prompt).toContainText("上传失败的一轮")
  expect(bridge.promptBatches).toEqual([])

  const retried = page.waitForResponse(
    (response) => response.url().includes("/attachments/stage") && response.status() === 200,
  )

  await shot.getByRole("button", { name: "重试" }).click()
  await retried
  await expect(shot).toHaveAttribute("data-status", "ready")
  await expect(shot.getByRole("button", { name: "重试" })).toHaveCount(0)

  const restaged = page.waitForRequest((request) => request.url().includes("/attachments/stage"))

  await page.locator("button.send").click()

  const stage = await restaged
  const batch = new URL(stage.url()).searchParams.get("batch")

  await expect.poll(() => bridge.promptBatches.length).toBe(1)
  expect(bridge.promptBatches).toEqual([batch])
  await expect(
    page.locator(".row-user").filter({ hasText: "上传失败的一轮" }).first(),
  ).toBeVisible()
  await expect(page.locator(".attach-tray")).toHaveCount(0)
  await expect(page.locator(INLINE_CHIP)).toHaveCount(0)
})
