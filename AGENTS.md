# AGENTS.md

- 改 UI 前读 [`docs/DESIGN.md`](docs/DESIGN.md)；架构取舍与测试准入见 [`docs/CODEBASE.md`](docs/CODEBASE.md)；产品定位见 [`docs/PRODUCT.md`](docs/PRODUCT.md)。

## 工作方式

- 直接在 main 开发、提交、push，不开分支或 PR，用户点名时除外。
- 一个逻辑任务通过检查后做一次原子 commit；工作区可能有别的会话在改，只 add 本会话路径，只修本次引入的失败。
- 代码改动跑 `pnpm check:touched`；主进程、preload、窗口改动加跑 `pnpm test:electron`，耗时、滚动、流式改动加跑 `pnpm test:bench`。
- 不连接、不操作用户的 dev 实例（Vite 5555、CDP 9999），用户要求时只读；自己起的实例清理按 PID 或 `user-data-dir`，不匹配命令行 `--dev`。
- 发版的版本号问用户；`pnpm release:publish` 对外发布，用户明确要求才跑。

## 约束

- 已有依赖能表达就复用，不自写组件和行为，不引入功能重复的依赖；依赖缺陷不打本地补丁。
- 用 ui-sdk 先走 ui-sdk skill；没有 skill 时读 `apps/web/node_modules/@ui-sdk/vue/docs/llms.txt`。
