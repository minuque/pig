# 代码库

结构以源码为准。导入边界、文件行数、测试目录镜像、依赖锁版等规则写在 `.oxlintrc.json`、`stylelint.config.js` 与 `scripts/check/`，`pnpm check` 报错信息就是规则。本文只记检查抓不到的取舍。

## apps/web

- 组合根是 `shell/WorkbenchShell.vue`；子树只用 `useSession()` / `useNav()`，视图里不写创建、发送、重命名等领域规则。`features/session` 要知道输入卡的选择时，由 composer 经 `setPresetPort` 注册进来。
- feature 目录：有视图的以 `index.vue` 为入口，`index.ts` 放模块级 provide / use；`components/` 放私有视图，`hooks/` 放私有 composable，`lib/` 放多处消费、有单测或被同模块 lib 引用的逻辑，单点消费且没有单测的函数放回调用处；`type.ts` 放本目录多文件用的类型。
- 一个 feature 只做一件领域事，新领域先归既有模块，边界不清再拆。
- 跨模块用到的类型放 `types/xxx-type.ts`（design-lab 演示可直接引用各模块的 `type.ts`），只被一个文件用的类型留在该文件。`client/` 自己的类型留在 `client/`：`client/` 引用 `types/`，反过来转出会成环。

## 测试

单测只验证产品假设和数据路径（编排与状态转换），不测实现细节，不写恒真断言（已删除的类名、路由、属性不存在）；删功能时连同针对它的负断言一起删。

e2e 只收失败会破坏产品核心形态、本机资产持久化、多会话/外部协作或安全边界的旅程；微交互、排版、控件细节、单测已覆盖的规则与历史 bug 像素回归不进来。新验证先并入已有主干旅程，用例放进它测的界面区域目录。起桌面实例一律用 `e2e/support/desktop.ts` 的 `launchDesktop`。

## gateway 与扩展

- 内置扩展只用 pi 公开的 Extension API；不够用时不在 gateway 给扩展开私有接口。
- 用户在 pi 里装的扩展默认不加载，设置页打开且 pi 里也启用才加载；`packages` 里的包 pig 不加载也不替用户安装。
- SDK 跟版：本机 pi 可以比仓库锁定的版本新，兼容底线是两边 `CURRENT_SESSION_VERSION` 一致。本机 pi 升级后，比一次两边 `dist/core/session-manager.js` 里的这个常量。

## worktree 与架构看板

需要隔离时 `git worktree add ../<name> -b <branch>`，再在源仓库跑 `pnpm setup:worktree ../<name>`；在 worktree 里跑 bench/e2e 时 cwd 必须是它。

改数据流时同步 `docs/architecture/flows.ts`（手写，`ref` 失效会被检查拦下）；新模块在 `docs/architecture/layers.ts` 归层。
