export {}
declare global {
  interface Window {
    WumiaoNative?: {
      speak: (id: string, text: string, voice: string, rate: string, pitch: string) => void
      stopSpeak: () => void
      startListening: (id: string) => void
      stopListening: () => void
    }
    __wumiaoNativeTTSDone?: (id: string, ok: boolean) => void
    __wumiaoNativeAsrResult?: (text: string, final: boolean) => void
    __wumiaoNativeAsrError?: (message: string) => void
    __wumiaoNativeAsrEnd?: () => void
    __WUMIAO_STANDALONE__?: boolean
    __WUMIAO_APK__?: boolean
  }
}
