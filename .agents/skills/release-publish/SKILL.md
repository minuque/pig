---
name: release-publish
description: 发版：跑 pnpm release:bump 自增版本号并收集上一个 tag 之后的 commit，按清单把两份 CHANGELOG 的新节写成人话，再提交并跑 pnpm release:publish 打包上传。用于「发版」「发布新版本」「bump 版本」「release」。
---

# /release-publish

`pnpm release:publish` 不自增版本号，也不生成日志内容。版本号、两份 CHANGELOG 和提交由这里完成，脚本只做确定性的事：算版本、改版本号、插空节、列 commit。

## 1. 自增

`pnpm release:bump` 默认 patch，也可以 `pnpm release:bump minor` 或 `major`。它依次做四件事：改 `package.json` 与 `apps/desktop/package.json` 的版本号；在 `CHANGELOG.md` 和 `CHANGELOG.en.md` 顶部各插一个 `## X.Y.Z` 空节；用 `git log v<当前版本>..HEAD` 收集提交；把提交按类型列到终端。

分类规则：`feat` 进新增，`fix`、`perf`、`refactor`、`style` 进改进，`chore`、`docs`、`ci`、`build`、`test` 与 merge 提交跳过。终端清单只是素材，不要照抄，也不要原样粘进 CHANGELOG。

脚本会拒绝两种情况：本地没有 `v<当前版本>` 标签（说明上一版没打 tag，改动范围说不清），以及某个 CHANGELOG 里已经有同版本节。

## 2. 写日志

中文 `CHANGELOG.md` 用 `### 新增` 和 `### 改进`，英文 `CHANGELOG.en.md` 用 `### Added` 和 `### Improved`。两份条目一一对应、顺序一致，英文是翻译不是另写一套。

每条写用户在界面上能看到或感受到的变化，说清改之前怎样、改之后怎样。不写文件名、组件名、函数名、scope 和 commit hash。同一件事拆成几个 commit 的合成一条；纯内部重构、没有可见变化的不写，宁缺毋滥。没有新增就删掉整个「新增」节，只留「改进」。

两份都写完再往下走。`apps/web/src/features/settings/components/ChangelogDialog.vue` 把这两份文件 `?raw` 打进应用，写进去的每个字用户都会在关于页看到；`pnpm release:publish` 遇到空节会直接报错。

## 3. 提交

先 `pnpm fix:touched`，再 `pnpm check:touched`。只 add 这四个文件，提交说明用 `chore(release): 发布 vX.Y.Z`。

## 4. 发布

`pnpm release:publish` 读根 `package.json` 的版本号，切出两份 CHANGELOG 的对应节做 Release 说明，跑 `release-win.mjs` 打 NSIS 安装包并上传，最后用 `gh release edit` 把草稿发成 latest。

只能在 Windows 上跑，需要 `gh` 已登录。它要求两份 CHANGELOG 里都已写好同版本节，否则第一步就退出。
