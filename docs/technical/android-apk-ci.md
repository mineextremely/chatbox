# 安卓 APK 构建

本仓库（Community Edition）原本只包含 Electron 桌面端，没有 Capacitor 原生壳，也没有任何 CI 流水线。
为了能产出可安装的安卓包，补上了 Capacitor 工程与一条 GitHub Actions 流水线；日常构建完全在 CI 完成，本地不需要 JDK/Android SDK。

## 新增内容

| 路径 | 作用 |
| --- | --- |
| `capacitor.config.ts` | Capacitor 配置：`appId: com.chatbox.mine`、`appName: Chatbox Mine`、`webDir: release/app/dist/renderer`、SplashScreen 插件参数 |
| `android/` | Capacitor 生成的原生工程（AGP 8.7.2 / Gradle 8.11.1 / compileSdk 35 / minSdk 23） |
| `android/app/build.gradle` | 版本号与签名配置：读 `android/keystore.properties`，支持 `-PchatboxVersionName` / `-PchatboxVersionCode` 与 `CHATBOX_VERSION_NAME` / `CHATBOX_VERSION_CODE` |
| `android/app/src/main/AndroidManifest.xml` | 加 `usesCleartextTraffic`（本地 Ollama/LM Studio 走 http）、`chatboxmine://` 与 `chatbox-dev://` 深链 |
| `.github/workflows/android-release.yml` | 手动触发的 APK 流水线 |
| `package.json` 的 `mobile:*` 脚本 | 本地构建/同步辅助命令 |

渲染端的移动判断来自 `src/renderer/variables.ts` 的 `CHATBOX_BUILD_TARGET=mobile_app` 与 `CHATBOX_BUILD_PLATFORM=android`，
构建产物仍然输出到 `release/app/dist/renderer`，再由 `cap sync` 拷进 `android/app/src/main/assets/public`。

## 用 GitHub Actions 构建（推荐）

1. 打开仓库的 **Actions → Android APK → Run workflow**。
2. 参数：
   - `version_name`：版本名，例如 `1.25.0`；留空则读取 `release/app/package.json` 的版本。
   - `version_code`：整数版本号，必须比上一次发布大；留空则使用 GitHub 的递增运行序号。
   - `build_type`：`release` 或 `debug`。
3. 运行结束后：
   - **Artifacts** 里有 `chatbox-mine-android-<version>`（保留 30 天），APK 名为 `Chatbox-Mine-<version>-<type>.apk`。
   - 当 `build_type=release` 或推送了 `android-v*` 标签时，还会创建一个 **draft GitHub Release**，APK 已挂在上面。

推送标签也能触发：

```bash
git tag android-v1.25.0
git push origin android-v1.25.0
```

## 安装到手机

- 包名 `com.chatbox.mine`、应用名 `Chatbox Mine`，与官方版 `xyz.chatboxapp.ce` 互不冲突，可以同时安装。
- debug APK 用调试证书签名，首次安装需在系统里允许「安装未知来源应用」；debug 与 release（若以后配了签名）数据不互通。

## 签名（可选）

没有配置签名密钥时，流水线会自动降级构建 **debug APK**（用 Android 默认 debug 证书，可以安装，但不适合分发/上架）。
要产出正式签名的 release APK，需要 4 个仓库 Secret：

| Secret | 说明 |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | keystore 文件的 base64 |
| `ANDROID_KEYSTORE_PASSWORD` | keystore 密码 |
| `ANDROID_KEY_ALIAS` | 密钥别名 |
| `ANDROID_KEY_PASSWORD` | 密钥密码 |

生成 keystore 并转成 base64（在本地执行一次即可，密钥文件不要提交）：

```bash
keytool -genkeypair -v -keystore chatbox-release.jks \
  -alias chatbox -keyalg RSA -keysize 2048 -validity 10000

# Linux / macOS
base64 -w 0 chatbox-release.jks > chatbox-release.jks.b64
# Windows PowerShell
# [Convert]::ToBase64String([IO.File]::ReadAllBytes("chatbox-release.jks")) > chatbox-release.jks.b64
```

把 base64 文本贴进 `ANDROID_KEYSTORE_BASE64`，另外三项填 `keytool` 过程中输入的口令与别名。

## 本地构建（可选，仅用于调试）

需要 JDK 21 与 Android SDK（platform 35、build-tools 35.0.0）。

```bash
pnpm install
pnpm mobile:sync                 # 构建移动端 renderer 并 cap sync 到 android/
cd android && ./gradlew assembleDebug    # Windows 用 gradlew.bat
# 产物：android/app/build/outputs/apk/debug/app-debug.apk
```

安装到设备：`adb install -r android/app/build/outputs/apk/debug/app-debug.apk`。

## 已知限制

- 桌面端独有的能力（本地文件系统桥、Electron IPC、自动更新、沙箱执行器等）在移动端不可用，走的是 `src/renderer/platform/mobile_platform.ts` 的 Capacitor 实现。
- 首次 CI 运行需要下载 Gradle 发行包与 SDK 依赖，耗时约 5–10 分钟；之后有缓存会快很多。
- 本 fork 的包名是 `com.chatbox.mine`（应用名 `Chatbox Mine`），与官方 `xyz.chatboxapp.ce` 完全独立，可并存安装；深链用 `chatboxmine://` 而非 `chatbox://`，不会抢占官方版的链接。
- 当前 CI 只产出 APK，不产出 AAB（Google Play 需要 AAB，可另行加一条 `bundleRelease`）。
