import { useCallback, useEffect, useRef, useState } from 'react'
import { hasNativeBridge } from './runtime'

type RecognitionCtor = new () => any

function getCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  return (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null
}

export function useAsr(onFinal: (text: string) => void) {
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [error, setError] = useState<string | null>(null)
  const recRef = useRef<any>(null)
  const finalRef = useRef(onFinal)
  finalRef.current = onFinal
  const supported = Boolean(getCtor()) || hasNativeBridge()

  const stop = useCallback(() => {
    try { window.WumiaoNative?.stopListening?.() } catch { /* noop */ }
    try { recRef.current?.stop?.() } catch { /* noop */ }
    recRef.current = null
    setListening(false)
    setInterim('')
  }, [])

  const start = useCallback(() => {
    const Ctor = getCtor()
    if (!Ctor) {
      setError('这台设备的浏览器不支持语音识别，可以改用打字。')
      return
    }
    if (listening) { stop(); return }
    setError(null)
    setInterim('')
    if (hasNativeBridge() && window.WumiaoNative?.startListening) {
      const id = `asr-${Date.now()}`
      window.__wumiaoNativeAsrResult = (text, final) => {
        if (final) {
          setInterim('')
          finalRef.current(text)
          setListening(false)
        } else {
          setInterim(text)
        }
      }
      window.__wumiaoNativeAsrError = (message) => {
        setError(message || '没有听清，请再说一次。')
        setListening(false)
        setInterim('')
      }
      window.__wumiaoNativeAsrEnd = () => setListening(false)
      try {
        window.WumiaoNative.startListening(id)
        setListening(true)
      } catch {
        setError('无法启动 Android 语音识别。')
      }
      return
    }
    try {
      const rec = new Ctor()
      rec.lang = 'zh-CN'
      rec.continuous = false
      rec.interimResults = true
      rec.maxAlternatives = 1
      rec.onresult = (e: any) => {
        let finalText = ''
        let interimText = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          const t = e.results[i][0].transcript
          if (e.results[i].isFinal) finalText += t
          else interimText += t
        }
        setInterim(interimText)
        if (finalText.trim()) finalRef.current(finalText.trim())
      }
      rec.onerror = (e: any) => {
        const map: Record<string, string> = {
          'not-allowed': '麦克风权限被拒绝。请在浏览器设置里允许本页使用麦克风。',
          'no-speech': '没有听到声音，再靠近一点试试。',
          'network': '语音识别需要网络，当前没有连上。',
          'service-not-allowed': '当前页面无法使用语音识别，请用打字。',
        }
        setError(map[e.error] || '语音识别没有听清，请再试一次。')
        setListening(false)
      }
      rec.onend = () => setListening(false)
      recRef.current = rec
      rec.start()
      setListening(true)
    } catch {
      setError('无法启动麦克风，请检查权限或改用打字。')
      setListening(false)
    }
  }, [listening, stop])

  useEffect(() => () => { try { recRef.current?.abort?.() } catch { /* noop */ } }, [])
  return { supported, listening, interim, error, start, stop, clearError: () => setError(null) }
}
