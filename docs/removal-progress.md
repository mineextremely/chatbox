# Chatbox CE 定制分支：中转站/推广内容移除进度

> 快照时间：2026-11-29（Asia/Shanghai）  
> 分支：`dev/custom-build`（基于 `446bcf43 test: match DeepSeek defaults to the open client`）  
> 远端：`git@github.com:mineextremely/chatbox.git`

本文件是**进度存档**，用于中断后快速恢复上下文。完整的分项清单、状态图例与验收标准见
[`docs/chatbox-ai-removal.md`](./chatbox-ai-removal.md)。

## 1. 当前验证状态

| 检查 | 命令 | 结果 |
| --- | --- | --- |
| 类型检查 | `pnpm run check`（`tsc --noEmit`） | 通过，0 error |
| 生产构建 | `pnpm run build` | 通过，`release/app/dist/renderer/js/index.*.js` 约 12,522 kB |
| 打包 | `electron-builder --config .builder-local.yml --win --x64 --dir` | 通过，产出 `release/build/win-unpacked/Chatbox.exe`（`.builder-local.yml` 为本地配置，绕过 `beforePack` 依赖校验与缺失的 `custom_win_sign.js`） |
| 实机验证 | 上述 `Chatbox.exe` + 全新 profile | 通过：空会话列表、空提供方列表、无 Chatbox AI 入口、MCP 页无内置服务器、Skills 页内置 3 个种子 |

本轮改动规模：`git status` 共 505 条（149 删除、355 修改、1 新增文档）。

## 2. 已完成阶段

### P0 死代码、埋点、Sentry、新手引导（已完成）

- 删除 `SponsorChip`、`token_config`、`setup/protect`、整包 `analytics/`（17 文件）、`setup/{ga,plausible,jk}` 初始化、`utils/track.ts`、`packages/event.ts`、`shared/analytics.ts`、`main/analystic-node.ts`。
- 移除 `@sentry/*` 依赖与全部上报调用（主进程 48 处改本地 `log.error`）。
- 删除 `/guide` 引导路由整套（`src/renderer/routes/guide/**`，用户选择「删除」）。

### P1 设置页与首屏入口（已完成）

- 删除 `routes/settings/chatbox-ai.tsx` 与 `routes/settings/provider/chatbox-ai/**`（24 文件）、`ChatboxWelcomeCard`、`ProTrialClaim`。
- 设置页移除 Account 分组与 Chatbox AI 登录大卡片、Activated 徽标；默认页改 `/settings/provider`。
- `about` 页改为 GitHub Releases 更新日志，Help 菜单指向 GitHub 仓库。

### P2 模型选择器营销（已完成，随 P3 落地）

- 删除 `ModelSelectorV2/{ChatboxProviderRows,chatboxCatalog,useChatboxAIProTrial}`、`DetailCard` 的 Upgrade/ProTrial/points 区块。
- 删除额度/奖励卡片：`QuotaExhaustedCard`、`QuotaExhaustedError`、`AgentModeRewardError`、`AgentModeRewardQuotaCard`、`ChatboxAIQuotaHint`、`LowQuotaReminder`。

### P3 Chatbox AI provider 移除（已完成）

注册与默认值：

- `src/shared/providers/builtin-registration.ts` 不再注册 `chatboxai`；删除 `definitions/chatboxai.ts` 与 `definitions/models/chatboxai.ts`。
- `src/shared/types/provider.ts` 删除 `ModelProviderEnum.ChatboxAI` / `ModelProviderType.ChatboxAI`。
- `src/shared/defaults.ts`：新会话不再默认 Chatbox AI（`chatSessionSettings()` 只留 `maxContextMessageCount`）。

请求层与错误：

- 删除 `src/shared/request/chatboxai_pool.ts`、`chatbox-api-origin.ts`。
- `request.ts` 去掉 `CHATBOX-PLATFORM/-TYPE/-OS/-VERSION` 头、`parseChatboxRemoteError`、quota 重试特判。
- `src/shared/models/errors.ts` 删除 `ChatboxAIAPIError`/`codeNameMap` 与全部 `CHATBOX_AI_*` 错误码。

官方云服务（提前于 P5 完成的部分）：

- 图片：core 删除 `image-generation/async-client.ts`、`presentation.ts`，`ImageGenerationService` 仅剩 direct 生成；`packages/image-points-billing` 删除。
- 文档解析：删除 `main/knowledge-base/remote-file-parser.ts`、`parsers/chatbox-parser.ts`，只留 local/MinerU；`utils/file-parse-error.ts` 删除。
- 内置技能：删除 `shared/skills/chatbox-product-info.ts`、`main/skills/builtin/chatbox-product-info.ts`；`builtin-sync.ts` 保留远端同步能力，但**启动时不再自动联网**，只在设置页「同步」按钮二次确认后拉取（`skills:sync-builtin`）。
- 自动更新：`app-updater` 移除 chatboxai.app 的 5 个更新源，无 feed 时不检查更新。
- 内置联网搜索：`packages/web-search/chatbox-search.ts` 删除，`build-in` 档位直接提示不可用。
- 客户端通知窗：`pages/ClientNotificationWindow.tsx` 与 `remote.ts` 的通知拉取删除；`routes/__root.tsx` 不再挂载。

账号与计费：

- 删除 `routes/settings/provider/chatbox-ai/**` 全套登录/许可证 UI、`stores/defaultChatModel.ts`、`stores/licensePlan.ts`、`packages/chatbox-cli/{account,compute-points}.ts`。
- `packages/remote.ts` 删除 Chatbox 模型 schema/列表、license 激活/详情、云文件上传解析、`buildChatboxUrl`、cors-proxy。
- `stores/premiumActions.ts` 删除 `activate/deactivate`；`stores/session/ocr-helper.ts` 不再回退官方 OCR 模型。

## 3. 剩余工作（下一步从这里继续）

### P4 账号/许可证域

- `src/shared/services/native-account.ts`、`native-license.ts`、`license-activation.ts` 及测试。
- settings schema 的 `licenseKey`/`licenseDetail`/`licensePlanName`/`hasExpiredLicense` 与 `ChatboxAIPlanType`/`ChatboxAILicenseDetailSchema`。
- `src/renderer/stores/premiumActions.ts` 剩余 `reconcileLoginLicenseState`/`useAutoValidate`。
- `src/shared/services/native-document-parser.ts`、`native-web-search.ts`（官方云解析/搜索的宿主侧实现）。

### P5 官方云依赖与文案

- `src/renderer/components/Artifact.tsx:263` 的 `artifact-preview.chatboxai.app` 预览域。
- `src/renderer/components/NotificationMarkdown.tsx:5` 的 `assets.chatboxai.app`。
- `src/renderer/packages/mcp/oauth-provider.ts:44/49` 的 `https://chatboxai.app/.well-known/oauth-client` 与 `client_uri`。
- `src/renderer/packages/remote.ts:100-111` 的 `getChatboxOrigin()` 与 `openLinkWithAuth`（`https://chatboxai.app` / `beta.chatboxai.app`）。
- `src/renderer/i18n/for-key-scan.ts:69/72` 的 `hi@chatboxai.com` 支持邮箱文案；`i18n/changelogs/changelog_{en,zh_Hans,zh_Hant}.ts` 历史文案。
- `src/renderer/stores/session/tools-builder.ts:395` 的 `Co-authored-by: Chatbox <chatbox@chatboxai.com>` 提交署名。
- `src/renderer/packages/initial_data.ts` 中 48 条 `static.chatboxai.app` / `download.chatboxai.app` 演示图（7 个 copilot 头像 + 41 张 image-demo），需替换为本地或中立图源。
- `src/renderer/dev/uiInventory.generated.ts` 仍列已删组件/story（dev 工具数据，重跑 `scripts/generate-ui-inventory.mjs` 会整体漂移，需单独提交）。

### P3.5 后续追加（已提交，未推送）

- `913dfbb2` 删除「Chatbox 内置 MCP 服务器」整块与自定义 MCP 里的两张官方推荐卡（威克先行 / 东方财富妙想），并移除 `packages/chatbox-core/src/mcp/builtin.ts`。
- `c878017e` 首启不再注入官方示例会话（`setup/init_data.ts` 变空实现）、窗口标题改为 `Chatbox`、拉黑并删除内置 skill `chatbox-product-info`。
- `fefdd55f` 模型提供方列表默认空（只剩已配置/自定义的提供方，未配置的预设不再常驻）。
- `6658becd` 内置 skill 同步改为设置页「同步」按钮 + 二次确认后才联网；`syncBuiltinSkills` 返回 `{ changed, fetched }`，15 个语言包补齐 6 个 key。

### 代码卫生

- `stores/imageGenerationActions.ts` 仍有 `asyncClient` 抛错 shim；把 core 的 `ImageGenerationServiceOptions.asyncClient` 改为可选后可删除。
- `src/renderer/variables.ts` 的 `USE_LOCAL_API`/`USE_BETA_API`/`USE_NEWDB_API`/`USE_LOCAL_CHATBOX`/`USE_BETA_CHATBOX` 已无人使用（`electron.vite.config.ts:201-205/331-335` 仍在注入），可随 P5 清理。
- `src/main/menu.ts` 与 `routes/about.tsx` 的 `github.com/chatboxai/chatbox` 属项目身份链接，保留。

## 4. 本地环境与命令

```bash
export PATH="/d/Tools/node-v22.20.0-win-x64:$PATH"   # 需要 Node 22.x（engines 要求）
cd /d/Tools/chatbox
pnpm run check    # tsc --noEmit
pnpm run build    # electron-vite 三目标，产物在 release/app/dist/
```

注意：

- 系统默认 Node 24 不满足 `engines`，必须用上面的 22.x；`pnpm` 通过 `D:/Tools/node-v22.20.0-win-x64/pnpm.cmd` 垫片调用。
- 本会话环境注入了 `ELECTRON_RUN_AS_NODE=1`，用 `env -u ELECTRON_RUN_AS_NODE pnpm start` 启动 Electron。
- `pnpm run package` 仍需处理：`.erb/scripts/ensure-app-deps.cjs` 要求 `.npmrc` 有 registry、`release/app` 的依赖解析、`electron-builder.yml` 的 `channel` env 与 `custom_win_sign.js`、winCodeSign 符号链接权限。

## 5. 回滚

```bash
# 仅丢弃工作区改动（保留本分支提交）
git checkout -- .
# 回到 P3 之前的基线
git reset --hard 446bcf43
```
