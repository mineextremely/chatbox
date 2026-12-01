import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'com.chatbox.mine',
  appName: 'Chatbox Mine',
  webDir: 'release/app/dist/renderer',
  android: {
    // 本地后端调试时可临时改成 true，正式包保持 false
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 0,
      launchAutoHide: true,
      backgroundColor: '#ffffff',
      androidScaleType: 'CENTER_CROP',
      showSpinner: false,
    },
  },
}

export default config
