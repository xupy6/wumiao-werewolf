let standaloneCache: boolean | null = null

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false
  if (standaloneCache !== null) return standaloneCache
  // v1.0.2 起只保留单 App 形态：游戏引擎和 Qwen3-TTS 都在客户端，
  // 不再区分“独立版 / 本机服务版”。
  standaloneCache = true
  return true
}

export function hasNativeBridge(): boolean {
  return typeof window !== 'undefined' && Boolean((window as any).WumiaoNative)
}

export function isAndroidApk(): boolean {
  if (typeof window === 'undefined') return false
  return Boolean((window as any).__WUMIAO_APK__) || /appassets\.local$/.test(window.location.hostname) || window.location.protocol === 'file:'
}
