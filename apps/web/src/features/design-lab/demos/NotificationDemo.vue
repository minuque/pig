<template>
  <Story title="Notification">
    <Variant title="Push cards">
      <div class="demo-row">
        <Button variant="secondary" color="neutral" @click="pushDone">Turn Complete</Button>
        <Button variant="secondary" color="neutral" @click="pushWaiting">Waiting Decision</Button>
        <Button variant="secondary" color="neutral" @click="pushFailure">Background Error</Button>
        <Button variant="secondary" color="neutral" @click="pushStack">Push 3 (stack)</Button>
        <Button variant="ghost" color="neutral" @click="clearScreenNotifications">
          Clear Screen
        </Button>
      </div>
    </Variant>

    <Variant title="Bell & Unread">
      <div class="demo-row demo-bell-bar">
        <NotificationBell>
          <template #avatar="{ item }">
            <ProjectIcon
              v-if="item.avatar?.kind === 'project'"
              :path="item.avatar.cwd"
              fallback="monogram"
            />

            <img
              v-else-if="item.avatar?.kind === 'brand'"
              src="/icon-192.png"
              alt=""
              class="notif-brand-icon"
            />
          </template>
        </NotificationBell>

        <span class="demo-meta">Unread: {{ unreadNotificationCount }}</span>
        <Button variant="ghost" color="neutral" @click="resolveAllDemo">Resolve All</Button>
      </div>
    </Variant>

    <Variant title="Cards">
      <div class="demo-cards">
        <NotificationCard
          :item="FLOATING_CARD"
          @action="(action) => action.run()"
          @close="toastStatus('Closed card', { tone: 'info' })"
        >
          <template #avatar="{ item }">
            <ProjectIcon
              v-if="item.avatar?.kind === 'project'"
              :path="item.avatar.cwd"
              fallback="monogram"
            />
          </template>
        </NotificationCard>

        <div class="demo-flat-list">
          <NotificationCard
            v-for="card in HISTORY_CARDS"
            :key="card.id"
            :item="card"
            flat
            @action="(action) => action.run()"
          >
            <template #avatar="{ item }">
              <ProjectIcon
                v-if="item.avatar?.kind === 'project'"
                :path="item.avatar.cwd"
                fallback="monogram"
              />
            </template>
          </NotificationCard>
        </div>
      </div>
    </Variant>

    <NotificationStack>
      <template #avatar="{ item }">
        <ProjectIcon
          v-if="item.avatar?.kind === 'project'"
          :path="item.avatar.cwd"
          fallback="monogram"
        />

        <img
          v-else-if="item.avatar?.kind === 'brand'"
          src="/icon-192.png"
          alt=""
          class="notif-brand-icon"
        />
      </template>
    </NotificationStack>

    <Toaster />
  </Story>
</template>

<script setup lang="ts">
import { onBeforeUnmount } from "vue"
import Story from "@features/design-lab/components/DemoStory.vue"
import Variant from "@features/design-lab/components/DemoVariant.vue"
import { ProjectIcon } from "@features/session-nav/index.js"
import { Button } from "@pig/ui/button"
import {
  NotificationBell,
  NotificationCard,
  NotificationStack,
  clearScreenNotifications,
  pushNotification,
  resetNotifications,
  resolveNotification,
  unreadNotificationCount,
  type NotificationItem,
} from "@pig/ui/notification"
import { Toaster, dismissToast, toastStatus } from "@pig/ui/toast"

const NOW = Date.now()
const FLOATING_CARD: NotificationItem = {
  id: "demo-card-floating",
  title: "pig · 等你确认",
  body: "是否应用本次样式调整到设置面板",
  tone: "warning",
  createdAt: NOW - 45_000,
  avatar: { kind: "project", cwd: "G:/AICode/pig" },
  actions: [
    { label: "忽略", run: () => toastStatus("已忽略", { tone: "info" }) },
    { label: "查看", primary: true, run: () => toastStatus("已跳转到确认页", { tone: "info" }) },
  ],
  keepUntilResolved: true,
  onScreen: true,
  read: false,
  resolved: false,
}
const HISTORY_CARDS: NotificationItem[] = [
  {
    id: "demo-card-success",
    title: "pig",
    body: "构建并运行检查完成",
    tone: "success",
    createdAt: NOW - 120_000,
    avatar: { kind: "project", cwd: "G:/AICode/pig" },
    keepUntilResolved: false,
    onScreen: false,
    read: true,
    resolved: true,
  },
  {
    id: "demo-card-warning",
    title: "kumo",
    body: "仍有未确认的审批项",
    tone: "warning",
    createdAt: NOW - 300_000,
    avatar: { kind: "project", cwd: "G:/AICode/kumo" },
    actions: [{ label: "打开", primary: true, run: () => toastStatus("已打开", { tone: "info" }) }],
    keepUntilResolved: true,
    onScreen: false,
    read: false,
    resolved: false,
  },
  {
    id: "demo-card-error",
    title: "pi-cc-extensions",
    body: "后台测试运行失败",
    tone: "error",
    createdAt: NOW - 600_000,
    avatar: { kind: "project", cwd: "G:/AICode/pig" },
    keepUntilResolved: true,
    onScreen: false,
    read: false,
    resolved: false,
  },
]
let demoSeq = 0

function pushDone() {
  demoSeq += 1
  pushNotification({
    id: `demo-done-${demoSeq}`,
    title: "Issue Tiers and Completion Status",
    body: "这一轮已完成",
    tone: "success",
    avatar: { kind: "project", cwd: "G:/AICode/pig" },
    actions: [
      {
        label: "打开",
        primary: true,
        run: () => {
          toastStatus("已跳转到会话", { tone: "info" })
        },
      },
    ],
  })
}

function pushWaiting() {
  pushNotification({
    id: "demo-waiting",
    title: "等你确认",
    body: "Banner 文案收敛",
    tone: "warning",
    keepUntilResolved: true,
    avatar: { kind: "project", cwd: "G:/AICode/kumo" },
    actions: [
      {
        label: "忽略",
        run: () => resolveNotification("demo-waiting"),
      },
      {
        label: "打开",
        primary: true,
        run: () => {
          resolveNotification("demo-waiting")
          toastStatus("已打开待确认会话", { tone: "info" })
        },
      },
    ],
  })
}

function pushFailure() {
  pushNotification({
    id: "demo-error",
    title: "pi-cc-extensions",
    body: "后台命令失败：测试退出码 1",
    tone: "error",
    keepUntilResolved: true,
    avatar: { kind: "project", cwd: "G:/AICode/pig" },
    actions: [
      {
        label: "查看",
        primary: true,
        run: () => {
          resolveNotification("demo-error")
          toastStatus("已定位到失败任务", { tone: "info" })
        },
      },
    ],
  })
}

function pushStack() {
  pushDone()
  pushWaiting()
  pushFailure()
}

function resolveAllDemo() {
  resolveNotification("demo-waiting")
  resolveNotification("demo-error")
}

onBeforeUnmount(() => {
  dismissToast()
  resetNotifications()
})
</script>

<style scoped>
.demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--space-xs);
}

.demo-bell-bar {
  justify-content: flex-start;
}

.demo-meta {
  color: var(--fg-secondary);
  font-size: var(--text-meta);
  font-variant-numeric: tabular-nums;
}

.demo-cards {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
  max-inline-size: var(--notification-width);
}

.demo-flat-list {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: var(--border-width) solid var(--border);
  border-radius: var(--radius-card);
  background: var(--bg-surface);
  background-clip: padding-box;
}

.notif-brand-icon {
  inline-size: var(--icon-xl);
  block-size: var(--icon-xl);
  object-fit: cover;
}
</style>
