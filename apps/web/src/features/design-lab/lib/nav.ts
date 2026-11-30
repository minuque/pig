import { defineAsyncComponent, h, type Component } from "vue"
import TokenCategory from "@features/design-lab/components/TokenCategory.vue"
import { CATEGORIES } from "@features/design-lab/lib/tokens.js"

export type Label = { zh: string; en: string }

export type NavItem = { path: string; title: Label; view: Component }

export type NavGroup = { id: string; title: Label; items: NavItem[] }

const same = (name: string): Label => ({ zh: name, en: name })
const DEMOS = import.meta.glob<{ default: Component }>("../demos/*Demo.vue")
const LAYOUT: { id: string; title: Label; items: (string | [string, Label])[] }[] = [
  {
    id: "actions",
    title: { zh: "操作", en: "Actions" },
    items: ["Button", "IconButton", "Toggle", "Toolbar", "Link", "Kbd"],
  },
  {
    id: "forms",
    title: { zh: "表单", en: "Forms" },
    items: [
      "Field",
      "TextField",
      "Textarea",
      "Select",
      "Checkbox",
      "Switch",
      "Slider",
      "RadioGroup",
      "RadioCards",
    ],
  },
  {
    id: "feedback",
    title: { zh: "反馈", en: "Feedback" },
    items: [
      "Banner",
      "EmptyState",
      "Toast",
      "Notification",
      "Badge",
      "StatusIndicator",
      "RollText",
      "FlowNumber",
      "Spinner",
      "Meter",
      "Progress",
      "Skeleton",
      "Tooltip",
      "OverflowTooltip",
    ],
  },
  {
    id: "overlays",
    title: { zh: "弹层", en: "Overlays" },
    items: [
      "Dialog",
      "AlertDialog",
      "Drawer",
      "Popover",
      "CommandPalette",
      "Command",
      "TriggerMenu",
      "DropdownMenu",
      "ContextMenu",
      "HoverCard",
    ],
  },
  {
    id: "layout",
    title: { zh: "布局", en: "Layout" },
    items: [
      "Card",
      "Collapsible",
      "Table",
      "Tabs",
      "ResizeHandle",
      "SortableList",
      "TransferLists",
    ],
  },
  {
    id: "business",
    title: { zh: "业务", en: "Product" },
    items: [["FullPage", { zh: "整页", en: "Full page" }]],
  },
]
const loaders = new Map(
  Object.entries(DEMOS).map(([path, load]) => [
    path.slice("../demos/".length, -"Demo.vue".length),
    load,
  ]),
)

function demo(name: string, title = same(name)): NavItem[] {
  const load = loaders.get(name)
  const path = name.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase()
  return load ? [{ path, title, view: defineAsyncComponent(load) }] : []
}

const DEMO_GROUPS = demoGroups()

export const NAV: NavGroup[] = [
  ...DEMO_GROUPS.filter((group) => group.id === "business"),
  {
    id: "tokens",
    title: { zh: "设计变量", en: "Tokens" },
    items: CATEGORIES.map((category) => ({
      path: `tokens/${category.id}`,
      title: category.title,
      view: () => h(TokenCategory, { category }),
    })),
  },
  ...DEMO_GROUPS.filter((group) => group.id !== "business"),
]

function demoGroups(): NavGroup[] {
  const listed = new Set(
    LAYOUT.flatMap((group) => group.items.map((item) => (Array.isArray(item) ? item[0] : item))),
  )
  const rest = [...loaders.keys()].filter((name) => !listed.has(name)).sort()
  const groups = LAYOUT.map((group) => ({
    id: group.id,
    title: group.title,
    items: group.items.flatMap((item) => (Array.isArray(item) ? demo(...item) : demo(item))),
  }))
  const other = {
    id: "other",
    title: { zh: "其他", en: "Other" },
    items: rest.flatMap((name) => demo(name)),
  }
  return [...groups, other].filter((group) => group.items.length > 0)
}
