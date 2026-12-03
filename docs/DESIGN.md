# Design System: pig 工作台

只记偏好与规则。token 取值、组件外观与整页效果以 design-lab（`/design`）为准，本文不抄数值。新规则须用户提出或确认，每条不超过两行，先合并已有条目。design-lab 业务场景只维护整页 demo（`features/design-lab/demos/FullPageDemo.vue`），新场景加进它的 fixture。

## 偏好

克制、安静。表面、文字取 Linear 的冷灰，强调色 `#5E6AD2`，按钮悬停与强调文字色由它派生；选中底色固定为浅 `#EDEFF9`、深 `#1A2143`，行悬停取选中色的一半；cyan 只给链接与进行中。

优先级：解决问题 > 易于使用 > 简洁美观。UI 不抢注意力，靠布局和控件本身说话，不靠说明文字和装饰。

## Token 与样式写法

- `packages/ui/src/styles/tokens.css`（设计系统）与 `apps/web/src/style/tokens.css`（应用）分三层：原色阶 → 语义层（`fg`、`bg`、`border`、`accent`、状态 `-text` / `-subtle`）→ 组件层（以组件名开头）。组件只读后两层，能用语义档就不进组件层。
- 新 token 写进对应分区注释下，`/design` 按这些注释分组。
- 基础件用平铺、最小的 `:where([data-slot=…])` 写默认外观，颜色经 `data-tone` 读 `--tone-*`。
- 业务微调写 SFC scoped 样式，选择器带 data 属性压过 `:where()`；不用 `!important`，模板里不堆工具类。
- SFC 不声明 `--*`，不写裸 hex / rgb / `color-mix`，不写非零 `z-index`；动画只用 `motion.css` 的类与 `@keyframes`。缺档先补 token 再写组件。
- 不加同值或纯别名 token，直接读目标（指向原色阶或运行时覆写的除外，`css-tokens` 检查）；表面由 `--bg` 按派生比例算。
  动效时长只取 `fast` / `normal` / `slow` / `slower`，曲线只取 `out` / `in-out` / `spring` / `smooth`；循环动画可写字面周期。
- 尺寸不写死：高度、行高、间距读 `--control-*`、`--space-*`、`--text-*`，图标读 `--icon-*`。

## 规则

1. **一页一个强调色。** 强调色只给主操作、焦点、选中底；活动态走 cyan；卡片、区块不铺强调色。
2. **最多 5 种字号。** 层级靠字重（400 / 500 / 600）和三级文字色；`--text-ui`（13px）只给菜单、下拉、Toast、通知的主文字。对话区 Markdown 不受此约束。
3. **默认扁平，边框用原生 border。** 卡片、表格、输入框等静态容器与控件直接写 `border`（配 `background-clip: padding-box` 防止底色渗角）；只有浮起来的层才有阴影和毛玻璃。
4. **不卡片套卡片。** 卡片里分组用标题加分割线；分行卡片用 `CardList` + `CardRow`。
5. **圆角同心。** 内边距小于外层圆角时，内层 = 外层 − 内边距，取整到 4px，不低于 `--radius-min`；内边距不小于外层圆角时内层用自身圆角。同层同圆角。对话框内边距 `--space-md`。
   连续圆角由全局 `corner-shape: superellipse(1.25)` 提供，药丸、圆形写 `corner-shape: round`。
6. **规范只有一套。** 业务组件用基础件时不补外观（圆形、描边、阴影、毛玻璃），尺寸只取组件自带的 `s` / `m`。
   Why：补出来的外观让同一种控件在不同地方长得不一样。
7. **能用产品表达的，不加文案。** tooltip 只补图标说不了的信息：快捷键、状态、路径，不复述名字，也不重复可见文字。

## 颜色

- 基础件 `color` 取 `accent` / `neutral` / `info` / `success` / `warning` / `danger`，项目图标与首字母徽章另可取 7 个标识色。
- 悬停、按下不另定色，叠 `--bg-hover` / `--bg-emphasis`。分割线只用 `--border-subtle`。
- 发送键强调色实心，停止键 `--danger-solid`；不可用时换 `--bg-emphasis` 底配 `--fg-secondary`，不降透明度。
- 默认不加脉冲，`StatusIndicator` 需要引起注意时才开 `pulse`。
- 例外：`--language-*`、Mermaid 深色配色、`--favorite`与强度滑条渐变可以直接写色。

## 表面

- 拖拽卡与拖拽中的行：`--shadow-popover`；对话框、抽屉、图片预览：`--shadow-dialog`。
- 菜单、下拉、悬停卡、浮卡与 Notification：`--bg-raised` + `--float-shadow` + `--glass-filter`；Toast（叠加扫光）：`--bg-raised` 实底、`--border` 描边配 `--float-elevation`；警告框用 `--float-shadow` + `--glass-filter`；输入卡照 Card：`--border` 描边、`--bg-surface` 实底（同命令卡片），无阴影、毛玻璃与聚焦抬升；命令面板：`--glass-*`。
- 提示卡片（tooltip）：`--bg-inverse` 实底、`--fg-inverse` 文字，同回到最新按钮，不加阴影或毛玻璃。
- 输入卡上方的状态条与提问板同输入卡表面（`--bg-surface` + `--border`）；状态条上圆角 `--radius-dialog`，底部伸进输入卡。状态条只承接重试、压缩等系统事件；回合进行中的发送、思考、工具、耗时与 token 只在该回合末尾的摘要行显示。
- 命令、文件浮板按菜单表面挂 body，离输入卡 8px；浮板打开时隐藏状态条，二者不叠放。
- 静态卡片：`--bg-surface` 或 `border: var(--border-width) solid var(--border)`（配 `background-clip: padding-box`），不加阴影。
- 菜单、下拉、浮卡、提示挂 body，取 `--z-popover`。

## 控件

- 按钮四变体：`solid` 主操作（一页一个）、`secondary`、`outline`、`ghost`（悬停才铺底）。
- **可交互的行、触发器、图标按钮：常态 `--fg-secondary` 或 `--fg-muted`，悬停、展开、选中时文字和图标提亮到 `--fg`，状态色绝不与常态同色。侧栏行整行悬停只提亮标题，meta 与行内按钮等到自己被悬停才提亮。**
  Why：状态色与常态一样，就看不出能点、已展开或已选中。
- **显示模型名的地方，前面一律加 `VendorMark`。**
  Why：和模型选择器一致，一眼认出供应商。
- **轻量状态、可撤销、进度反馈走顶部居中单条替换的 `Toast`（`toastStatus` / `toastAction` / `toastProgress`）；跨会话完成、待决策与持久化异常走右上角堆叠的 `Notification`，留存铃铛历史且仅窗口失焦时发系统通知；页面内看得见的校验与重试就地用 `Banner` 或行内文案。**
  Why：单行瞬时反馈与跨会话决策分层承接，避免顶栏冲突及页面与浮层双份报错。
- 关闭按钮与吐司、通知卡、横幅里的按钮用 `s`；确认弹窗（AlertDialog）按钮用 `m`。`TextFieldRoot` 用 `invalid` 表达错误态。
- 图片预览用看图器（深色遮罩、无外框、两侧翻页、同组图片可翻）；文档、表格、图表预览用带标题栏的 `PreviewDialog`。
- 设置行 = 标题 + 一行说明 + 控件。项目缩写用灰色 soft Badge。

## 动画

浮层只动透明度与位移，对话框加轻微 `scale`。动效只表达在跑、层级变化、状态切换，遵守 `prefers-reduced-motion`。

## 不要

- 不加第二个强调色、装饰色、渐变、光晕。
- 不给静止的卡片、侧栏、工具栏加阴影或毛玻璃。
- 不加第 6 种字号、第 4 级文字灰；组件只留业务实际用到的尺寸档。
- 不写产品本身已经说清楚的文案。
