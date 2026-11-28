import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameEvent } from '../types'
import { getSharedAudio } from './audio'
import { hasNativeBridge, isStandaloneMode } from './runtime'
import { getStoredTtsKey } from './apiKey'
import { synthesizeQwen } from './qwenTts'

function rateValue(rate?: string) {
  const m = /^([+-]?)(\d+)%$/.exec(rate || '')
  if (!m) return 1
  const delta = Number(m[2]) / 100 * (m[1] === '-' ? -1 : 1)
  return Math.max(0.6, Math.min(1.5, 1 + delta))
}

function pitchValue(pitch?: string) {
  const m = /^([+-]?)(\d+)Hz$/.exec(pitch || '')
  if (!m) return 1
  const delta = Number(m[2]) / 100 * (m[1] === '-' ? -1 : 1)
  return Math.max(0.6, Math.min(1.4, 1 + delta))
}

function pickChineseVoice() {
  const voices = window.speechSynthesis?.getVoices?.() || []
  return voices.find((v) => /zh[-_]CN/i.test(v.lang) && /Yun|Xiao|Ting|Mei|Huihui|Kangkang/i.test(v.name))
    || voices.find((v) => /zh[-_]CN/i.test(v.lang))
    || voices.find((v) => /^zh/i.test(v.lang))
    || null
}

export interface VoiceController {
  speaking: boolean
  preparing: boolean
  preparingSeq: number | null
  activeSeq: number | null
  audibleSeq: number | null
  blocked: boolean
  play: (event: GameEvent) => Promise<void>
  stop: () => void
}

export function useVoice(enabled: boolean): VoiceController {
  const [speaking, setSpeaking] = useState(false)
  const [preparing, setPreparing] = useState(false)
  const [preparingSeq, setPreparingSeq] = useState<number | null>(null)
  const [activeSeq, setActiveSeq] = useState<number | null>(null)
  const [audibleSeq, setAudibleSeq] = useState<number | null>(null)
  const [blocked, setBlocked] = useState(false)
  const enabledRef = useRef(enabled)
  const tokenRef = useRef(0)
  const finishRef = useRef<(() => void) | null>(null)
  const utterRef = useRef<SpeechSynthesisUtterance | null>(null)

  useEffect(() => { enabledRef.current = enabled }, [enabled])

  const settle = useCallback(() => {
    setSpeaking(false)
    setPreparing(false)
    setPreparingSeq(null)
    setActiveSeq(null)
    const fn = finishRef.current
    finishRef.current = null
    fn?.()
  }, [])

  const stop = useCallback(() => {
    tokenRef.current += 1
    const audio = getSharedAudio()
    audio.onended = null
    audio.onerror = null
    audio.pause()
    try { audio.currentTime = 0 } catch { /* noop */ }
    try { window.speechSynthesis?.cancel() } catch { /* noop */ }
    try { window.WumiaoNative?.stopSpeak?.() } catch { /* noop */ }
    setPreparing(false)
    setPreparingSeq(null)
    settle()
  }, [settle])

  useEffect(() => {
    if (!enabled) stop()
    return () => stop()
  }, [enabled, stop])

  const play = useCallback(async (event: GameEvent) => {
    if (!enabledRef.current) return
    stop()
    const token = tokenRef.current
    const text = String(event.data?.speech || event.text || '').trim()
    if (!text) return
    setPreparing(true)
    setPreparingSeq(event.seq)
    setSpeaking(false)
    setActiveSeq(event.seq)
    setBlocked(false)

    const done = new Promise<void>((resolve) => {
      finishRef.current = resolve
    })

    const markAudible = () => {
      if (token !== tokenRef.current) return
      setPreparing(false)
      setPreparingSeq(null)
      setSpeaking(true)
      setAudibleSeq(event.seq)
    }

    const nativeSpeak = (): Promise<void> => new Promise((resolve, reject) => {
      const native = window.WumiaoNative
      if (!native?.speak) return reject(new Error('无 Android TTS'))
      const id = `tts-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`
      window.__wumiaoNativeTTSDone = (doneId, ok) => {
        if (doneId !== id) return
        if (ok) resolve()
        else reject(new Error('Android TTS 朗读失败'))
      }
      try {
        native.speak(id, text, String(event.data?.localVoice || ''), String(event.data?.rate || '0%'), String(event.data?.pitch || '0Hz'))
      } catch (e) { reject(e) }
    })

    const fallback = () => {
      if (token !== tokenRef.current) return
      markAudible()
      try {
        window.speechSynthesis.cancel()
        const u = new SpeechSynthesisUtterance(text)
        u.lang = 'zh-CN'
        u.rate = rateValue(event.data?.rate)
        u.pitch = pitchValue(event.data?.pitch)
        const voice = pickChineseVoice()
        if (voice) u.voice = voice
        u.onend = () => {
          if (token === tokenRef.current) settle()
        }
        u.onerror = () => {
          if (token === tokenRef.current) {
            setBlocked(true)
            setSpeaking(false)
            setPreparing(false)
            setPreparingSeq(null)
            setActiveSeq(null)
            setAudibleSeq(event.seq)
            const fn = finishRef.current
            finishRef.current = null
            fn?.()
          }
        }
        utterRef.current = u
        window.speechSynthesis.speak(u)
      } catch {
        setBlocked(true)
        setPreparingSeq(null)
        setAudibleSeq(event.seq)
        settle()
      }
    }

    if (isStandaloneMode() && hasNativeBridge()) {
      try {
        markAudible()
        await nativeSpeak()
        if (token === tokenRef.current) settle()
      } catch {
        fallback()
      }
      return done
    }

    const ttsKey = getStoredTtsKey()
    if (ttsKey) {
      try {
        // Qwen3-TTS-Flash 2026：用户自己的 DashScope Key，只在浏览器/App 内直连官方接口。
        const url = await synthesizeQwen(text, String(event.data?.qwenVoice || 'Serena'), ttsKey)
        if (token !== tokenRef.current) return
        const audio = getSharedAudio()
        audio.src = url
        audio.volume = 1
        audio.onplaying = () => {
          if (token === tokenRef.current) markAudible()
        }
        audio.onended = () => {
          if (token === tokenRef.current) settle()
        }
        audio.onerror = () => {
          if (token === tokenRef.current) fallback()
        }
        await audio.play()
        markAudible()
        return done
      } catch (e) {
        console.warn('[Qwen3-TTS] 失败，回退系统语音：', e instanceof Error ? e.message : e)
      }
    }

    // 没有可用的在线语音时，回退到 Android 原生 TTS → 浏览器语音。
    if (hasNativeBridge()) {
      try {
        markAudible()
        await nativeSpeak()
        if (token === tokenRef.current) settle()
        return done
      } catch { /* fall through */ }
    }
    try { fallback() } catch { setBlocked(true); setAudibleSeq(event.seq); settle() }
    return done
  }, [settle, stop])

  return { speaking, preparing, preparingSeq, activeSeq, audibleSeq, blocked, play, stop }
}
