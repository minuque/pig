# AGENTS.md

## 索引

- 代码库结构、领域边界、单测与 e2e 准入：[`docs/CODEBASE.md`](docs/CODEBASE.md)
- 设计偏好与规则，改 UI 前读：[`docs/DESIGN.md`](docs/DESIGN.md)
- 产品定位与约束：[`docs/PRODUCT.md`](docs/PRODUCT.md)

## 工作方式

- 直接在 main 开发、提交、push，不开分支或 PR，用户点名时除外。
- 一个逻辑任务通过检查后做一次原子 commit；工作区可能有别的会话在改，只 add 本会话路径，只修本次引入的失败。
- 代码改动跑 `pnpm check:touched`；主进程、preload、窗口改动加跑 `pnpm test:electron`，耗时、滚动、流式改动加跑 `pnpm test:bench`；e2e 在 push 后由 CI 跑。
- 测试与调试不打扰用户：不连接、不操作用户的 dev 实例（默认 Vite 5555、CDP 9999），用户要求时只读；自己起实例按 CODEBASE 的 e2e 一节隔离，清理按 PID 或 `user-data-dir`，不匹配命令行 `--dev`。
- 发版：版本号问用户 → `pnpm release:bump` → 写中英 CHANGELOG（关于页可见）→ commit、push → `pnpm release:publish`（对外发布，用户明确要求才跑）。

## 约束

- 功能代码（`.ts`、`.vue`）不超过 1000 行，样式表与 i18n 不限；导入能用别名就不写 `../`。
- 已有依赖能表达就复用，不自写组件和行为，不引入功能重复的依赖；依赖缺陷不打本地补丁（`patchedDependencies`、`patch-package`、vendor）。
- 用 ui-sdk 先走 ui-sdk skill；没有 skill 时读 `node_modules/@ui-sdk/vue/docs/llms.txt`。
