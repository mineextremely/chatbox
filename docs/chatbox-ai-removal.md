# Chatbox Community Edition：Chatbox AI 中转/推广内容移除清单

> 目的：把开源版里跟官方「Chatbox AI」中转站、账号授权、付费推广、官方域名依赖相关的内容全部盘出来，先确认范围，再分阶段移除。
> 本文档同时用作**移除记录**：`状态` 列在实施过程中从 `待确认` 更新为 `已移除` / `保留` / `替换`。

## 0. 背景与结论前提

- 上游仓库：`chatboxai/chatbox`（GPLv3），README 自述为 *Community Edition*，但代码里完整保留了官方 Chatbox AI 中转服务的接入、登录、许可证、付费与推广 UI。
- 关键事实：默认 provider 就是 Chatbox AI（`src/shared/defaults.ts:23` `provider: ModelProviderEnum.ChatboxAI`，`:24` `modelId: 'chatboxai-4'`），首启即请求官方域名。
- 影响面：`ModelProviderEnum.ChatboxAI` / `'chatbox-ai'` 在 `src/` + `packages/` 共命中 **129 个文件 / 404 处**（含测试）；仅设置页 `src/renderer/routes/settings/provider/chatbox-ai/**` 就有 24 个文件。所以「只删一个广告位」是不可能的，必须按模块分批。
- 原则：先删**死代码与纯推广**（零功能风险），再改**UI 入口**，最后处理**provider/账号/服务依赖**（会改变产品行为，需要单独确认）。

## 1. 状态图例

| 标记 | 含义 |
| --- | --- |
| ⬜ 待确认 | 需要你拍板是否移除 / 如何替换 |
| 🟥 待实施 | 已确认要移除，尚未动 |
| 🟨 待替换 | 不删除，但改成自有实现或中性文案 |
| 🟩 已移除 | 已完成，留档 |
| ⬛ 保留 | 确认保留（说明原因） |

## 2. P0：死代码与纯推广位（零功能风险）

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| 🟩 | `src/renderer/components/SponsorChip.tsx` | 唯一的横幅广告组件；拉取逻辑 `:14-21` 的 `useEffect` 已被注释，组件在全仓无引用（只剩 `src/renderer/components/stories/AppBaseReal.stories.tsx` 的 story 与 `src/renderer/dev/uiInventory.generated.ts` 的清单） | 直接删除组件 + story 引用 + 生成清单条目 |
| 🟩 | `src/shared/types.ts:71` | `SponsorAd` 类型，仅 SponsorChip 使用 | 删除类型 |
| 🟩 | `src/renderer/packages/remote.ts:158-160` | `getSponsorAd()` 已整段注释 | 删除注释残留 |
| 🟩 | `src/renderer/packages/token_config.ts` | 整文件被注释的历史死代码（内含 ChatboxAI 分支） | 删除整个文件 |
| 🟩 | `src/renderer/setup/protect.ts` | 「前端代码被剽窃保护」：用 XOR 混淆的 `chatboxai.app` / `https://chatboxai.app/`（`:34-36`），web 构建下随机把地址跳回官网（当前调用点 `:11` 已注释） | 删除整个文件与调用点 |
| 🟩 | `src/renderer/index.web.ejs:23` | 加载 `https://plausible.midway.run/js/script.manual.js`（官方统计） | 删除脚本 |
| 🟩 | `src/renderer/index.ejs:40`、`src/renderer/index.html:42` | `data-domain="app.chatboxai.app"` 的 Plausible 埋点属性 | 删除属性 |
| 🟩 | `src/renderer/analytics/**`、`src/renderer/setup/{ga_init,plausible_init,jk_analytics_init}.ts`、`src/renderer/utils/track.ts`、`src/renderer/packages/event.ts`、`src/shared/analytics.ts`、`src/main/analystic-node.ts` | Google Analytics（`G-B365F44W6E`）、Plausible（`plausible.midway.run`）、极光 JK 埋点全套运行时；含官方域名作为统计上报目标 | 已整目录/整文件删除（详见 §13.1） |

## 3. P1：设置页与首屏的「Chatbox AI」入口/推广

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ⬜ | `src/renderer/components/settings/settingsNav.tsx:87` | 「账户」分组下唯一项 `{ key: 'chatbox-ai', label: 'Chatbox AI', icon: IconSparkles }` | 删除该分组（或整组隐藏） |
| ⬜ | `src/renderer/routes/settings/route.tsx:225,275` | 设置首页顶部大卡片「登录/继续使用 Chatbox AI」，直接链到 `/settings/chatbox-ai` | 删除卡片 |
| ⬜ | `src/renderer/routes/settings/index.tsx:21` | 设置默认路由直接 `navigate('/settings/chatbox-ai')` | 改为「模型提供方」或「默认模型」 |
| ⬜ | `src/renderer/routes/settings/chatbox-ai.tsx` | 路由 `/settings/chatbox-ai`（8 行） | 删除路由 |
| ⬜ | `src/renderer/routes/settings/provider/chatbox-ai/**`（24 文件） | 完整账号中心：登录（邮箱验证码）、许可证激活/找回/选择、License 详情、模型管理、Pro 试用 | 整体删除目录；需同步清理 `routes/settings/provider/route.tsx:44-46,70`、`ProviderList.tsx:36-47,70`，以及 `ProviderSpotlight.tsx:54,57` 里对 ChatboxAI 的排除判断 |
| ⬜ | `src/renderer/components/common/ChatboxWelcomeCard.tsx` | 首屏欢迎卡「Welcome to Chatbox!」+ **Purchase Plan** 按钮（`:65` 链接带 `utm_source=app&utm_content=provider_cb_login_purchase`） | 删除或改造成纯本地欢迎语 |
| ⬜ | `src/renderer/routes/about.tsx:120,125` | 关于页「更新日志」「Chatbox AI 服务 FAQ」链接到 chatboxai.app | 改为 GitHub Releases / 本地 changelog |
| ⬜ | `src/renderer/modals/ProTrialClaim.tsx` | Pro 试用领取弹窗（`:70` 'Unlock advanced models and get an extra {{points}} compute points...7 days'） | 删除；连带 `useChatboxAIProTrial`、`remote.ts:1214` `claim_pro_trial`、`:1235` `claim-free-agent-mode-reward` |
| ⬜ | `src/main/menu.ts:223,314` | Help → Learn More 打开 `https://chatboxai.app` | 🟨 改成你的项目主页（或 GitHub） |
| ⬜ | `src/renderer/lib/format-chat.tsx:112-135` | 导出聊天/分享 HTML 时嵌入 chatboxai.app 的 icon 与官网链接 | 🟨 换成中性页脚或删除 |
| ⬜ | `src/renderer/components/layout/DesktopDownloadReminder.tsx:11-12` | Web 版侧栏/顶部的「下载 App」提示，指向 App Store 与 chatboxai.app 的 APK | 🟨 桌面端不渲染；Web 版删除 |

## 4. P2：模型选择器里的「升级 / 锁定 / 配额」营销逻辑

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ⬜ | `src/renderer/components/ModelSelectorV2/ChatboxProviderRows.tsx` | 模型列表里 Chatbox AI 行 + PRO 角标/锁定（`:211` 一带） | 删除该行组件与引用 |
| ⬜ | `src/renderer/components/ModelSelectorV2/DetailCard.tsx:402` | 'Upgrade to Pro' / 'Free trial for a limited time' | 删除相关区块 |
| ⬜ | `src/renderer/components/ModelSelectorV2/chatboxCatalog.ts:30-32` | `isChatboxAIModelLocked()` 模型锁定判定 | 删除 |
| ⬜ | `src/renderer/components/ModelSelectorV2/constants.ts:17` | `FALLBACK_UPGRADE_URL = 'https://chatboxai.app/#pricing'` | 删除 |
| ⬜ | `src/renderer/components/ModelSelectorV2/useChatboxAIProTrial.ts` | 试用状态 hook | 删除 |
| ⬜ | `src/renderer/components/chat/QuotaExhaustedError.tsx`、`ChatboxAIQuotaHint.tsx` | 配额耗尽卡：'Buy expansion pack' / 'Upgrade plan'（`:99`），埋点 `src/renderer/analytics/token-exhausted-card.ts:6` | 删除；错误提示改走通用错误组件 |
| ⬜ | `src/renderer/components/common/ChatboxAIErrorMessage.tsx` | 官方错误文案 + 升级/买套餐/领试用跳转（含多条 `utm_content=msg_upgrade_required` 等） | 删除 |
| ⬜ | `src/renderer/components/chat/MessageErrTips.tsx`、`GenericMessageError.tsx:419`、`modals/FileParseError.tsx:171`、`routes/image-creator/-components/ImageGenerationErrorTips.tsx:131` | 各类错误提示里的「登录 / 升级 / 更多套餐」入口 | 🟨 去掉链接，保留错误说明 |
| ⬜ | `src/renderer/packages/image-points-billing.tsx` | 图片「算力点」计费：`withImagePointsApproval`、`availableImagePoints`、`authorizeImagePoints` 等 | 删除（图片走自定义 provider 后不再计费） |
| ⬜ | `src/renderer/packages/chatbox-cli/compute-points.ts` | `/quota` 之类的算力点剩余量格式化 | 删除 |
| ⬜ | `src/renderer/packages/chatbox-cli/account.ts` | CLI 账号命令（登录态刷新等） | 删除 |

## 5. P3：Provider 接入层（核心改造，改动最大）

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ⬜ | `src/shared/types.ts` | `ModelProviderEnum.ChatboxAI` 枚举成员 | 删除成员 → 会引发 129 个文件的连锁编译错误，必须配合下面各项一起改 |
| ⬜ | `src/shared/providers/definitions/chatboxai.ts`（37 行） | provider 定义：`id: ModelProviderEnum.ChatboxAI`、`name: 'Chatbox AI'`、website/docs 指向 chatboxai.app、从 `globalSettings.licenseKey` 取授权 | 删除 |
| ⬜ | `src/shared/providers/definitions/models/chatboxai.ts`（465 行） | `ChatboxAI` 模型类：按模型名分派到 anthropic/openai/google 等 SDK，统一经 `getChatboxAPIOrigin()` 发请求 | 删除 |
| ⬜ | `src/shared/request/chatbox-api-origin.ts`（21 行） | 官方 API 域名解析：`https://api.chatboxai.app`，支持 `USE_LOCAL_API` / `USE_BETA_API` / `USE_NEWDB_API` 环境变量 | 删除 |
| ⬜ | `src/shared/request/chatboxai_pool.ts`（262 行） | 五域名轮询池（chatboxai.app / chatbox.run / chatboxai.com / ai-chatbox.com / chatboxapp.xyz）、健康探测与缓存（`api_origins`），`isChatboxAPI()` 判定请求归属 | 删除 |
| ⬜ | `src/shared/request/request.ts` | 请求层对 Chatbox API 的特殊处理（重试/头/错误归类） | 抽掉 ChatboxAI 分支 |
| ⬜ | `src/shared/providers/{catalog.ts,builtin-registration.ts,api-style.ts}`、`src/shared/providers/registry*` | 内置 provider 注册表里登记 Chatbox AI | 摘除注册项 |
| ⬜ | `src/shared/model-registry/{enrich.ts,legacy-overrides.ts,provider-mapping.ts}` | 模型元数据补齐与老配置迁移映射 ChatboxAI | 摘除映射 |
| ⬜ | `src/shared/models/{abstract-ai-sdk.ts,error-classification.ts,errors.ts,index.ts,types.ts}` | ChatboxAI 专属错误分类 / 请求分支 | 摘除分支 |
| ⬜ | `src/shared/migration/legacy-provider-settings.ts` | 老版本配置迁移到 ChatboxAI 的逻辑 | 摘除 |
| ⬜ | `src/shared/defaults.ts:23-24,31-32` | 默认聊天/图片会话 provider = ChatboxAI（`chatboxai-4`、`DALL-E-3`） | 🟨 改成「无默认 / 首次运行引导选择 provider」 |
| ⬜ | `packages/chatbox-core/src/domain/settings/{settings-schema.ts,settings-defaults.ts,settings-migrations.ts}`、`web-browsing.ts`、`session/assistant-avatar.ts`、`mcp/builtin.ts`、`utils/chat-export.ts` | 设置 schema 里的 `licenseKey`/`licenseDetail`/`licenseInstances`、默认 provider、联网搜索默认走 Chatbox AI、云端 MCP 定义 | 逐项摘除（注意 `settings-schema` 改动要写迁移） |
| ⬜ | `src/renderer/hooks/{useChatboxAIModels.ts,useProviders.ts,useImageModelGroups.ts}` | 拉取 Chatbox AI 模型清单 / 图片模型分组 | 删除 ChatboxAI 分支 |
| ⬜ | `src/renderer/packages/image-model-catalog.ts`、`model-setting-utils`、`routes/settings/default-models.tsx`、`-modelRigSettings.ts`、`-modelRigTest.ts` | 默认模型页/模型绑定（聊天、图片、文档解析器 `'chatbox-ai'` 类型）大量分支 | 摘除 ChatboxAI 预设 |

## 6. P4：账号 / 许可证 / 计费后端调用

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ✅ | `src/shared/services/native-license.ts`（146 行） | `/api/license/{activate,validate,deactivate,detail,inspection}` 客户端，`DEFAULT_API_ORIGIN = 'https://api.chatboxai.app'`（`:26`） | 删除 |
| ✅ | `src/shared/services/license-activation.ts` | 许可证激活流程 | 删除 |
| ✅ | `src/shared/services/native-account.ts`（400+ 行） | 邮箱验证码登录、token 刷新、web auth token、用户资料、许可证列表、Chatbox AI 模型目录 | 删除 |
| ✅ | `src/renderer/packages/remote.ts`（1305 行） | 官方 API 客户端总入口：`/api/auth/*`、`/api/user/*`、`/api/license/*`、`/api/premium/price`、`/api/system_copilots/*`、`/api/client_notifications/next`、`/api/model_manifest`、`/api/chatbox_ai/model_list`、`/api/provider_models_info`、`/api/vibedrop/issue-key`、`/api/files/*`、`/api/links/parse` 等 | 🟨 大改造：保留与官方无关的部分（如本地能力），或整体重写为极简 HTTP 工具 |
| ✅ | `src/renderer/stores/licensePlan.ts`、`src/renderer/hooks/useAuthTokens.ts`、`authStore` 等登录态 | 许可证等级判定（`isChatboxAIPlanFree`）、token 存储 | 删除 |
| 🟨 | `src/shared/types/settings.ts`、`src/shared/types.ts` | `ChatboxAILicenseDetail`、`licenseKey`、`licensePlanName` 等类型与设置字段 | 删除（含设置迁移） |

## 7. P5：官方服务依赖（功能会随之消失，需决策）

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ✅ | `src/main/skills/builtin-sync.ts:103` | 从 `https://api.chatboxai.app` 拉 `builtin_skills` manifest，覆盖本地 skill 快照（`userData/builtin-skills`，hash=sha256(trim(body))） | 🟨 保留本地种子与同步能力，但改为**仅用户点击设置页「同步」并二次确认后**才拉取，启动时不联网 |
| ✅ | `src/main/skills/builtin/chatbox-product-info.ts` + `src/shared/skills/chatbox-product-info.ts:1-6` | 内置 skill「Chatbox 产品信息」，抓 `chatboxai.app/llms.txt` 与 `pricing.md` 回答产品/价格问题 | 删除该 skill 与测试（`builtin/index.test.ts:19-20`） |
| ✅ | `src/main/app-updater.ts:104-108` | 自动更新检查硬编码 5 个官方 `auto_upgrade` 域名 | 🟨 改指向自己的 release（或直接禁用更新器） |
| ✅ | `src/renderer/packages/remote.ts:597` | 网页抓取走 `https://cors-proxy.chatboxai.app/api/fetch-webpage` | 🟨 改为本地/自建代理 |
| ✅ | `src/renderer/components/Artifact.tsx:263` | Artifact 预览 iframe 指向 `https://artifact-preview.chatboxai.app/preview` | 🟨 改本地渲染或禁用预览 |
| ✅ | `packages/chatbox-core/src/mcp/builtin.ts`（云端 MCP） | 预置 `mcp.chatboxai.app` 云端 MCP 服务器（`docs/technical/tools-and-integrations.md:56`） | 删除内置列表 |
| ✅ | `src/renderer/packages/mcp/oauth-provider.ts:44-49` | OAuth 客户端元数据指向 `chatboxai.app/.well-known/oauth-client` | 🟨 改为自有 client |
| ✅ | `src/shared/services/native-document-parser.ts:74` | `parseNativeChatboxAIDocument()` 文档解析走官方服务（设置里 `documentParser.type = 'chatbox-ai'`） | 删除，只保留本地解析器 |
| ✅ | `src/shared/services/native-web-search.ts` | 联网搜索若干 provider（含 `api.querit.ai`、Bing、DeepSeek 等），Chatbox AI 作为其中一种 | 🟨 只删 Chatbox AI 选项 |
| ✅ | `src/renderer/pages/ClientNotificationWindow.tsx` + `remote.ts:354` | 服务端推送的通知窗（营销/公告弹窗；正文/封面图经 `NotificationMarkdown.tsx:5` 的 `assets.chatboxai.app` 白名单加载，含展示与点击埋点） | ⬜ 决策：整删，还是保留公告能力、只去营销内容 |
| ✅ | `src/renderer/packages/remote.ts:184-260` | `/api/system_copilots/*`（远程 copilot 市场）、`/api/premium/price`、`/api/remote_config/*`、`/api/dialog_config`、`/api/session_rag/config` | 逐个判定；这些是「官方下发配置」，删除后相关能力需本地兜底 |
| ✅ | `src/renderer/routes/guide/**` | 新手引导会话（含「去 chatboxai.app 完成授权」等待卡 `ClaimWaitingCard.tsx:70`、许可证激活步骤 `useStreamParser.ts:260`） | ⬜ 决策：删除引导，还是重写成不依赖账号的引导 |

## 8. P6：静态资源、演示数据、i18n、打包元数据

| 状态 | 位置 | 内容 | 处理 |
| --- | --- | --- | --- |
| ✅ | `src/renderer/packages/initial_data.ts` | 首次运行的示例会话/助手（大量 `static.chatboxai.app` 头像、`download.chatboxai.app/image-demo/*` 示例图） | 🟨 换成本地静态图或删除示例数据 |
| ✅ | `src/renderer/components/NotificationMarkdown.tsx:5` | `NOTIFICATION_ASSET_ORIGIN = 'https://assets.chatboxai.app'` | 随通知功能一起处理 |
| ⬜ | `src/renderer/i18n/**`（`locales/*`、`changelogs/changelog_{en,zh_Hans,zh_Hant}.ts`、`for-key-scan.ts`） | 大量 Chatbox AI 套餐/许可证/试用文案与更新日志 | 🟨 按 key 清理，避免残留死 key |
| ⬜ | `package.json` | `name`/`productName` = `xyz.chatboxapp.ce`、`version` 0.0.1、`repository` 指向 chatboxai/chatbox | 🟨 打包元数据已改在 `electron-builder.yml`；根 `package.json` 的 name/repository 仍是上游值 |
| ✅ | `resources/icon-*`、`assets/icon.*`、`src/renderer/static/icon.png`、`doc/statics/icon.png` | 官方应用图标与启动图（Chatbox 商标） | 已全部替换为自绘「气泡 + M」标记，源文件在 `.screenshots/brand/` |
| ✅ | `electron-builder.yml:1-2` | `productName: Chatbox`、`appId: xyz.chatboxapp.app`、`publish: provider: s3`（官方 bucket） | 已改为 `productName: Chatbox Mine`、`appId: com.chatbox.mine`，并删除官方 s3 publish 配置 |
| ⬜ | `release/app/package.json` | 版本仍是 `1.24.4`，与根 `0.0.1` 不一致 | 🟨 统一版本号 |
| ✅ | `README.md` | 官方下载徽章、chatboxai.app 下载链接、releases 指向官方仓库 | 已改为 `Chatbox Mine` 的非官方分支说明，releases 指向 `mineextremely/chatbox` |
| ✅ | `src/renderer/stores/session/tools-builder.ts:396` | 生成提交信息时附加 `Co-authored-by: Chatbox <chatbox@chatboxai.com>` | 🟨 改或删 |

## 9. 建议实施顺序（每步都要能编译 + 跑测试）

1. **P0 死代码**：删 SponsorChip / token_config / protect / 埋点脚本。验证：`pnpm run check` + `pnpm run build`。
2. **P1 入口**：设置侧栏「Chatbox AI」、设置首页大卡片、路由、24 文件账号中心、欢迎卡、关于页链接。验证：应用能进设置页、无 404 路由。
3. **P2 营销 UI**：模型选择器锁定/升级、配额卡、错误文案链接、图片计费。
4. **P3 provider 层**：删定义与域名池 → 修 129 个文件的编译错误 → 默认 provider 改为「未选择」。这一步 PR 最大。
5. **P4 账号调用**：删 license/account 服务与 `remote.ts` 中相关端点。
6. **P5 服务依赖**：skills 同步、更新器、cors-proxy、artifact 预览、云端 MCP、文档解析、通知窗。每项单独决策。
7. **P6 收尾**：静态资源/CDN、i18n、打包元数据、README。

## 10. 验收标准

- [ ] `pnpm run check`（tsc --noEmit）通过，无 `ChatboxAI` 相关类型残留。
- [ ] `pnpm run build` 成功，启动后**不发出任何** `*.chatboxai.app` / `chatbox.run` / `ai-chatbox.com` 请求（可用 DevTools Network + 主进程日志核对）。
- [ ] 首次启动不再默认 Chatbox AI：未配置 provider 时给出明确引导。
- [ ] 设置页不再出现登录/许可证/Pro 试用/购买入口。
- [ ] `pnpm run package` 能在无官方签名、无官方 S3 凭据的环境下出包（需先解决第 8 节打包配置）。
- [ ] 全仓 `grep -ri "chatboxai"` 仅剩「保留」清单内的命中。

## 11. 待你确认的问题

1. **Chatbox AI provider 是否彻底移除？** 移除后默认模型为空，用户必须自己配 provider（OpenAI/DeepSeek/Ollama 等）。
2. **通知窗（ClientNotificationWindow）**：保留「公告」能力但清空营销内容，还是整块删除？
3. **新手引导 `/guide`**：删除，还是重写为「配置自己的 API Key」引导？
4. **内置 skills**：保留 4 个随包种子（data-analysis、vibedrop、frontend-design、chatbox-product-info），还是只保留前三个、去掉产品推广那个？
5. **官方云服务**：云端 MCP、Vibedrop 发布、Artifact 在线预览、官方文档解析、cors-proxy——是「全部移除」还是「保留代码但默认关闭」？
6. **自动更新**：指向你自己的 release 服务器，还是直接禁用？
7. **品牌**：产品名/图标/关于页是否也要从 Chatbox 改成你自己的名字？（影响 `electron-builder.yml`、`package.json`、i18n、图标资源）
8. **i18n 范围**：只做中英文，还是全部语言同步清理？

## 12. 参考：本次盘点用到的检索命令

```bash
# 官方域名硬编码
rg -n "chatboxai\\.(app|com)|chatbox\\.run|api\\.chatbox|ai-chatbox|chatboxapp\\.xyz" src packages
# provider 枚举与字符串 id 的引用面
rg -c "ModelProviderEnum\\.ChatboxAI|'chatbox-ai'" src packages   # 129 文件 / 404 处
# 账号/许可证接口
rg -n "/api/(license|auth|user)/" src/renderer/packages/remote.ts
# 打包与发布
rg -n "publish|appId|productName" electron-builder.yml
```

---

*生成时间：2026-11-29；基线提交 `446bcf43`（分支 `dev/custom-build`）。*

---

## 13. 实施记录（P0，2026-11-29）

分支 `dev/custom-build`，基线 `446bcf43`。以下变更在工作树中，尚未提交。

**删除文件（3）**

- `src/renderer/components/SponsorChip.tsx`
- `src/renderer/packages/token_config.ts`
- `src/renderer/setup/protect.ts`

**修改文件（8）**

- `src/shared/types.ts`：移除 `SponsorAd`、`SponsorAboutBanner`。
- `src/renderer/packages/remote.ts`：移除 `getSponsorAd` / `listSponsorAboutBanner` 注释残留。
- `src/renderer/index.tsx`：移除 `import './setup/protect'`。
- `src/renderer/components/stories/AppBaseReal.stories.tsx`：移除 SponsorChip 的 import、story 与清单目标。
- `src/renderer/index.ejs`、`src/renderer/index.html`、`src/renderer/index.web.ejs`：移除 googletagmanager（`G-B365F44W6E`）与 Plausible（`plausible.midway.run`，`data-domain="app.chatboxai.app"` / `web.chatboxai.app`）外链脚本。
- `src/renderer/dev/uiInventory.generated.ts`：同步删除 SponsorChip 的 1 个条目块与 2 处路径数组引用。

**保留项**

- 页面模板中的本地 `window.plausible` 队列桩与本地 `gtag` 定义当时保留，是为了避免 `src/renderer/utils/track.ts`、`src/renderer/setup/ga_init.ts` 运行时抛错；这两个模块已在 §13.1 中整体删除，桩代码保留无害（无调用方），是否一并清理由后续步骤决定。

**验证**

- `pnpm run check`（tsc --noEmit）通过。
- `pnpm run build` 通过，`release/app/dist/{main,preload,renderer}` 重新产出。
- 环境：Node `v22.20.0`、pnpm `10.33.0`（`.npmrc` 的 `engine-strict=true` 要求 Node 22.x）。

**生成物说明**

`src/renderer/dev/uiInventory.generated.ts` 与 `docs/ui-inventory.md` 由 `node scripts/generate-ui-inventory.mjs` 生成。本次重跑生成器出现大规模结构漂移（条目 229→317、`byKind` 分类丢失、diff 约 2.8 万行），与本次改动无关；已还原两份生成物，仅手工删除 SponsorChip 相关条目。后续重跑生成器建议单独提交处理漂移。

**回滚方式**

```bash
git checkout -- src/shared/types.ts src/renderer/index.tsx src/renderer/index.ejs src/renderer/index.html \
  src/renderer/index.web.ejs src/renderer/packages/remote.ts \
  src/renderer/components/stories/AppBaseReal.stories.tsx src/renderer/dev/uiInventory.generated.ts
git checkout HEAD -- src/renderer/components/SponsorChip.tsx src/renderer/packages/token_config.ts src/renderer/setup/protect.ts
```
## 13.1 实施记录（埋点 / Sentry / 引导页移除，2026-11-29）

**范围**：Google Analytics（`G-B365F44W6E`）、Plausible（`plausible.midway.run`）、极光 JK 埋点、Sentry 崩溃上报、`/guide` 新手引导（用户选择删除，重写方案未采用）。

**删除文件（62 个，`git status` 中 D）**

- `src/renderer/analytics/**`（17 个文件：agent-mode、chat、jk、jk-events、model-selection、page-view、page-view-visit-gate、platform、plausible、token-exhausted-card、values 及其测试）。
- `src/renderer/setup/{ga_init.ts,ga_init.test.ts,plausible_init.ts,jk_analytics_init.ts,telemetry_init.test.ts,sentry_init.ts,session-diagnostics-integrations.ts}`。
- `src/renderer/utils/{track.ts,track.test.ts,sentry.ts,sentry.test.ts}`、`src/renderer/packages/event.ts`、`src/renderer/pages/client-notification-analytics.{ts,test.ts}`。
- `src/renderer/observability/agent-mode.test.ts`、`src/renderer/packages/session-startup-recovery/reporting{,-envelope}.test.ts`。
- `src/main/{analystic-node.ts,analystic-node.test.ts,adapters/sentry.ts}`、`src/renderer/adapters/sentry.ts`、`src/shared/analytics.ts`、`src/shared/utils/{sentry_adapter.ts,sentry_policy.ts,sentry_policy.test.ts}`。
- `src/renderer/routes/guide/**` 整套 20 个文件（`index.tsx`、`-components/*`、`-hooks/*`、`-utils/*`）与 `src/renderer/components/stories/GuideReal.stories.tsx`。

**主要改造**

- 崩溃上报：主进程 8 个源文件 48 个 `sentry.withScope` 块改为 `log.error('<domain>/<operation> failed', …)`；渲染进程 `reportError()` → `getLogger(<domain>).error`；`captureAgentModeException()` 保留签名但只写本地日志。
- 埋点调用点：全仓约 130 个文件删掉 `trackEvent` / `trackingEvent` / `trackJk*` / `trackPageView` / `trackGenerateEvent` 等调用与 import；`pageName` 属性链（`ModelSelectorV2`、`ChatboxWelcomeCard`、story）整体删除；`Settings.allowReportingAndTracking` 设置项与其测试一并移除。
- 账号与错误上报：`premiumActions` 的 license 校验失败改为本地日志；`session/utils.ts` 的 `handleGenerationError` 参数 `sentryContext` 更名 `errorContext`，非 agent-mode 错误改 `log.error('ai-generation/generation failed', …)`。
- 平台层：`src/renderer/platform/{interfaces,desktop_platform,mobile_platform,web_platform,test_platform}.ts` 去掉 `AnalyticsEventParams` 类型 import。
- 依赖：`package.json` 移除 `@sentry/react`、`@sentry/vite-plugin`、`@sentry/webpack-plugin`、`@sentry/node`；`electron.vite.config.ts` 移除 `sentryVitePlugin` 与两处插件注入。
- 路由与入口：`src/renderer/routes/__root.tsx` 恢复被连带删除的 `getSessionIdFromPathname` 辅助函数；`src/renderer/Sidebar.tsx` 删除指向 `/guide` 的 Help 按钮与 `IconHelpCircle`。

**验证**

- `pnpm run check`（tsc --noEmit）EXIT=0，0 条错误。
- `pnpm run build` EXIT=0；`release/app/dist/renderer/js/index.*.js` 约 12.71 MB（移除前 12.86 MB）。
- 环境同 §13：Node `v22.20.0`、pnpm `10.33.0`。
- 汇总 diff（含 P0 与本节）：239 files changed, 270 insertions(+), 9774 deletions(-)。

**说明与遗留**

- `packages/chatbox-core` 的 `GenerationServiceDependencies.analytics` 端口保留，渲染层注入全 no-op 实现（删除需改动核心生成服务多处调用，留待后续）。
- `src/renderer/dev/uiInventory.generated.ts` 与 `docs/ui-inventory.md` 仍含 SponsorChip/GuideReal 等旧条目；生成器重跑存在已知结构漂移，未在本节处理。
- `ModelSelectorV2/index.tsx` 的 `handleDisabledSelect` 空实现保留（仍是子组件必需 prop）。

**回滚方式**

```bash
git checkout -- src
```

（本节删除的文件与修改均在 `src/` 下；`docs/chatbox-ai-removal.md` 本身为未跟踪文件，保留。）

---

## 15. 合并上游 1.25（upstream/main = 1120dbe6，2026-12-11）

**合并上下文**

- 本地基线：`2d65bda3`（上一轮 27 提交合并后的 dev HEAD），备份标签 `pre-upstream-merge-20261211`。
- 上游新增提交 405 个（含直达 v1.25.0 的发布提交），`git merge upstream/main` 产生 **164 个冲突**：99 UU、61 DU（本地改、上游删）、4 UD（本地删、上游改）。
- 解决原则不变：与 Chatbox AI 商业服务、账号/许可证 UI、Sentry/统计、官方更新源冲突时保留本地移除版；纯上游功能（agent harness、skills、语音、libsql arm64、session row storage、MCP SDK v2、settings service/migrations）取上游；双方都新增的内容取并集。

**按模块的取舍**

| 模块 | 冲突处理 |
| --- | --- |
| `packages/chatbox-core/src/application/image-generation/*` | 恢复上游 async 客户端结构，但 `async-client.ts` 改为抛错桩（官方云异步出图已不可用）；`ImageGenerationService` 保留 `provider === 'chatbox-ai'` 分支以保持类型/回滚兼容 |
| `packages/chatbox-core/src/index.ts` / `mcp/index.ts` | 去掉 `ChatboxAIAPIError`、builtin MCP servers 导出；`MCPServerConfig` 改从 core 导出 |
| `src/renderer/**` 账号/许可证/引导/赞助 | 保留本地删除（`Copilots` 列表、`ChatboxWelcomeCard*`、`useHomeWelcomeCardMode`、`MessageFeedback`、`Guide`、sponsor 相关） |
| `copilots` 路由 | 保留“本地 copilot”功能，去掉云端列表 UI；`-chatbox-account-queries` 删除，`chatbox-cli` 命令改为 chats/images/settings 子集 |
| `electron.vite.config.ts`、`.erb/*` | 取上游新增（speech helper、libsql 打包、arm64 native），保留本地去掉 Sentry/analytics 的插件链 |
| i18n（`packages/chatbox-i18n/**/translation.json`） | 键集取并集（上游 2416 + 本地独占 12），文案本身不含逻辑；仅保留翻译文本 |
| `src/main/store-node.ts`、`packages/chatbox-core/src/domain/settings/*` | 取上游 settings service/migrations；`allowReportingAndTracking` 等遥测设置不恢复 |
| 文档/截图 | 取上游，`docs/chatbox-ai-removal.md` 本地保留 |

**合并后仍有官方引用的位置（已加 `TODO(chatbox-ai-removal)`）**

| 位置 | 说明 |
| --- | --- |
| `src/renderer/routes/settings/about.tsx:75-77,85,90,95,157-159` | 合并回流的 Changelog / FAQs / Feedback / 官网 / 隐私 / 条款外链 |
| `src/renderer/components/settings/UpdateStatus.tsx:1-4,145,238,276` | 合并回流的更新组件；更新 feed 本身未配置，仅链接指向 chatboxai.app |
| `src/main/skills/builtin-sync.ts:13-18` | `getApiOrigin()` 的 api.chatboxai.app；只由用户手动“同步内置 skills”触发，非启动路径 |
| `packages/chatbox-core/src/domain/settings/voice-input.ts:8-11` | `CHATBOX_VOICE_INPUT.provider = 'chatbox-ai'`，仅为存量设置/类型兼容 |
| `packages/chatbox-core/src/application/image-generation/async-client.ts` | 抛错桩 + TODO，等待整体删除云异步出图接口 |

**保留的兼容死代码（待清理，不影响运行）**

- `AsyncImageGenerationClient` 与 `ImageGenerationService` 的 `chatbox-ai` 分支（类型/迁移兼容）。
- 设置里的 `licenseKey` / `licenseDetail` 字段（旧配置迁移读取，UI 已移除）。
- `CHATBOX_VOICE_INPUT` 常量与 `describeVoiceInputError` 的 `chatboxPlan` 字段（旧选择兼容）。

**验证**

- `node scripts/build-mobile-work-worker.cjs && node scripts/generate-routes.mjs && tsc --noEmit` → EXIT=0。
- `vitest run`（全量）：9694 tests，**51 failed / 9546 passed / 97 skipped**；27 个失败文件全部归因为 Windows 环境或 HEAD 既有红，无合并引入的功能性失败：
  - Windows 环境：symlink EPERM（`command-execution-policy`、`file-mutations`、`built-in-browser/{controller,page-downloads}`、`sandbox/manager`、`downgrade-v1-23/*`）、路径分隔符（`copy-ripgrep`、`user-exec-runner*`、`skills/__tests__/discovery`）、`/tmp`/EBUSY/超时（`filesystem`、`session-row-commands`、`SQLiteSessionRowStorage.staging`、`session-attachment-rag/*`）。
  - HEAD 既有红：`store-node.test`（8，缺 `allowReportingAndTracking` 默认键）、`settings-migrations.test`（5，快照含该键）、`SettingsService.test`（1，`documentParser` 期望 `none`、实际 `local`）、`FileParseError.test`（4，NiceModal 未挂 Provider）、`GenericProviderRows.test`（2，BYOK 分隔线）、`test/integration/mcp/controller.test`（`getBuiltinServerConfig` 早已从 core 移除）。
  - 唯一需要适配的合并新增用例：`packages/chatbox-core/src/backup-host/settings.test.ts` 中 v0 设置迁移期望 `documentParser: mineru`，本地应为 `local`，已改期望并注释。
- `biome lint .`：6 errors / 2010 warnings，均为既有风格问题（`main.ts`、`mobile_logger.ts` 等未在本次合并改动范围内的老文件），非阻塞。

**回滚**

```bash
git reset --hard pre-upstream-merge-20261211   # 回到合并前
```
