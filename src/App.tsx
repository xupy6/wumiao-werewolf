import { useCallback, useEffect, useRef, useState } from 'react'
import type { GameEvent, GameState, Health, SetupOptions } from './types'
import { act, advance, createGame, getGame, getHealth } from './lib/api'
import { useVoice } from './lib/useVoice'
import { primeAudio } from './lib/audio'
import HomeScreen from './components/HomeScreen'
import SetupSheet from './components/SetupSheet'
import GameScreen from './components/GameScreen'
import ResultScreen from './components/ResultScreen'
import TranscriptSheet from './components/TranscriptSheet'
import RulesSheet from './components/RulesSheet'
import SettingsSheet from './components/SettingsSheet'
import ApiKeySheet from './components/ApiKeySheet'
import { X } from 'lucide-react'
import { isStandaloneMode } from './lib/runtime'
import { getStoredApiKey, getStoredTtsKey } from './lib/apiKey'

type Screen = 'home' | 'game' | 'result'
type SheetTab = 'public' | 'private'

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function latestAiSpeech(events: GameEvent[], humanId: number) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    if (e.type === 'speech' && e.actorId != null && e.actorId !== humanId) return e
  }
  return null
}

export default function App() {
  const [health, setHealth] = useState<Health | null>(null)
  const [screen, setScreen] = useState<Screen>('home')
  const [state, setState] = useState<GameState | null>(null)
  const [events, setEvents] = useState<GameEvent[]>([])
  const [busy, setBusy] = useState(false)
  const [setupBusy, setSetupBusy] = useState(false)
  const [setupOpen, setSetupOpen] = useState(false)
  const [setupError, setSetupError] = useState<string | null>(null)
  const [transcriptOpen, setTranscriptOpen] = useState(false)
  const [transcriptTab, setTranscriptTab] = useState<SheetTab>('public')
  const [rulesOpen, setRulesOpen] = useState(false)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [apiKeyOpen, setApiKeyOpen] = useState(false)
  const [keyThenSetup, setKeyThenSetup] = useState(false)
  const [voiceOn, setVoiceOn] = useState(() => {
    try { return localStorage.getItem('wumiao.voice') !== 'off' } catch { return true }
  })
  const [toast, setToast] = useState<{ message: string; retry?: boolean } | null>(null)

  const narration = useVoice(voiceOn)
  const narrationRef = useRef(narration)
  narrationRef.current = narration

  const stateRef = useRef<GameState | null>(null)
  const eventsRef = useRef<GameEvent[]>([])
  const voiceOnRef = useRef(voiceOn)
  const busyRef = useRef(false)
  const screenRef = useRef<Screen>(screen)
  const autoTokenRef = useRef(0)
  const pendingReplayRef = useRef<GameEvent | null>(null)

  useEffect(() => { voiceOnRef.current = voiceOn }, [voiceOn])
  useEffect(() => { screenRef.current = screen }, [screen])
  useEffect(() => {
    try { localStorage.setItem('wumiao.voice', voiceOn ? 'on' : 'off') } catch { /* noop */ }
  }, [voiceOn])

  useEffect(() => {
    getHealth().then(setHealth).catch(() => setHealth(null))
  }, [])

  // 刷新或从分享链接返回时，恢复上一局未走完的牌局。
  useEffect(() => {
    let cancelled = false
    const param = new URLSearchParams(window.location.search).get('game')
    const saved = (() => { try { return localStorage.getItem('wumiao.game') } catch { return null } })()
    const id = param || saved
    if (!id) return
    getGame(id, 0).then((resp) => {
      if (cancelled) return
      eventsRef.current = []
      merge(resp)
      try { localStorage.setItem('wumiao.game', resp.state.id) } catch { /* noop */ }
      screenRef.current = resp.state.status === 'over' ? 'result' : 'game'
      setScreen(screenRef.current)
      if (resp.state.phase !== 'role' && !resp.state.pending && resp.state.status !== 'over') {
        setTimeout(() => runAutoLoop(), 700)
      }
    }).catch(() => {
      try { localStorage.removeItem('wumiao.game') } catch { /* noop */ }
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(null), toast.retry ? 9000 : 4500)
      return () => clearTimeout(t)
    }
  }, [toast])

  useEffect(() => {
    if (state?.status === 'over' && screen === 'game') {
      const t = setTimeout(() => setScreen('result'), 3200)
      return () => clearTimeout(t)
    }
  }, [state?.status, screen])

  useEffect(() => {
    if (!voiceOn || !pendingReplayRef.current) return
    const event = pendingReplayRef.current
    pendingReplayRef.current = null
    const t = setTimeout(() => { narrationRef.current.play(event) }, 60)
    return () => clearTimeout(t)
  }, [voiceOn])

  const merge = useCallback((resp: { state: GameState; events: GameEvent[] }) => {
    stateRef.current = resp.state
    setState(resp.state)
    const next = [...eventsRef.current, ...resp.events]
    eventsRef.current = next
    setEvents(next)
    return resp
  }, [])

  const handleFatal = useCallback((message: string) => {
    setToast({ message, retry: true })
    setBusy(false)
    busyRef.current = false
  }, [])

  const runAutoLoop = useCallback(async () => {
    const token = ++autoTokenRef.current
    await wait(450)
    while (token === autoTokenRef.current) {
      const current = stateRef.current
      if (!current || current.status === 'over' || current.pending || current.phase === 'role') return
      if (screenRef.current !== 'game') return
      await wait(current.phase === 'discussion' ? 500 : 650)
      if (token !== autoTokenRef.current) return
      const now = stateRef.current
      if (!now || now.pending || now.status === 'over' || screenRef.current !== 'game') return
      busyRef.current = true
      setBusy(true)
      let resp
      try {
        resp = await advance(now.id, now.seq)
      } catch (e) {
        handleFatal(e instanceof Error ? e.message : '下一拍没有走完。')
        return
      }
      busyRef.current = false
      setBusy(false)
      if (token !== autoTokenRef.current) return
      merge(resp)
      const speech = latestAiSpeech(resp.events, resp.state.human.id)
      if (speech) {
        if (voiceOnRef.current) await narrationRef.current.play(speech)
        else await wait(3300)
      } else {
        await wait(1050)
      }
      if (token !== autoTokenRef.current) return
      if (resp.state.status === 'over') {
        await wait(1200)
        if (token === autoTokenRef.current) setScreen('result')
        return
      }
      if (resp.state.pending) return
    }
  }, [handleFatal, merge])

  const requestStart = () => {
    setSetupError(null)
    if (!getStoredApiKey().startsWith('sk-') || !getStoredTtsKey()) {
      setKeyThenSetup(true)
      setApiKeyOpen(true)
      return
    }
    setSetupOpen(true)
  }

  const handleKeySaved = async () => {
    try { setHealth(await getHealth()) } catch { /* noop */ }
    setApiKeyOpen(false)
    if (keyThenSetup) {
      setKeyThenSetup(false)
      setSetupOpen(true)
    }
  }

  const handleStart = async (opts: SetupOptions) => {
    primeAudio()
    setSetupBusy(true)
    setSetupError(null)
    autoTokenRef.current += 1
    narration.stop()
    try {
      const resp = await createGame(opts)
      eventsRef.current = []
      stateRef.current = null
      merge(resp)
      try { localStorage.setItem('wumiao.game', resp.state.id) } catch { /* noop */ }
      if (window.location.search) {
        const u = new URL(window.location.href)
        u.searchParams.delete('game')
        window.history.replaceState(null, '', u.pathname + (u.search || ''))
      }
      screenRef.current = 'game'
      setScreen('game')
      setSetupOpen(false)
      setToast(null)
    } catch (e) {
      setSetupError(e instanceof Error ? e.message : '开局失败，再试一次。')
    } finally {
      setSetupBusy(false)
    }
  }

  const handleBegin = async () => {
    const current = stateRef.current
    if (!current || busyRef.current) return
    primeAudio()
    autoTokenRef.current += 1
    setBusy(true)
    busyRef.current = true
    try {
      const resp = await act(current.id, { type: 'begin' }, current.seq)
      merge(resp)
      setBusy(false)
      busyRef.current = false
      if (!resp.state.pending && resp.state.status !== 'over') runAutoLoop()
    } catch (e) {
      handleFatal(e instanceof Error ? e.message : '灯没有点着，再试一次。')
    }
  }

  const handleAction = async (action: Record<string, unknown>) => {
    const current = stateRef.current
    if (!current || busyRef.current) return
    autoTokenRef.current += 1
    narration.stop()
    primeAudio()
    setBusy(true)
    busyRef.current = true
    try {
      const resp = await act(current.id, action as { type: string }, current.seq)
      merge(resp)
      setBusy(false)
      busyRef.current = false
      const speech = latestAiSpeech(resp.events, resp.state.human.id)
      if (speech && voiceOnRef.current) await narrationRef.current.play(speech)
      if (resp.state.status === 'over') return
      if (resp.state.pending) return
      runAutoLoop()
    } catch (e) {
      handleFatal(e instanceof Error ? e.message : '这一步没有生效，再试一次。')
    }
  }

  const handleSkip = () => narration.stop()

  const handleReplay = () => {
    const speech = latestAiSpeech(eventsRef.current, stateRef.current?.human.id ?? -1)
    if (!speech) return
    if (!voiceOn) {
      pendingReplayRef.current = speech
      setVoiceOn(true)
      return
    }
    narrationRef.current.play(speech)
  }

  const toggleVoice = () => {
    if (voiceOn) narration.stop()
    setVoiceOn((v) => !v)
  }

  const openTranscript = (tab: SheetTab) => {
    setTranscriptTab(tab)
    setTranscriptOpen(true)
  }

  const stopAndReset = () => {
    autoTokenRef.current += 1
    narration.stop()
    setBusy(false)
    busyRef.current = false
    setSettingsOpen(false)
    setTranscriptOpen(false)
    setRulesOpen(false)
    setSetupOpen(false)
    setToast(null)
  }

  const goHome = () => {
    stopAndReset()
    try { localStorage.removeItem('wumiao.game') } catch { /* noop */ }
    if (window.location.search) window.history.replaceState(null, '', window.location.pathname)
    screenRef.current = 'home'
    setScreen('home')
    setState(null)
    stateRef.current = null
    setEvents([])
    eventsRef.current = []
  }

  const replayToSetup = () => {
    stopAndReset()
    setScreen('home')
    setSetupOpen(true)
  }

  const gameOver = state?.status === 'over'

  return (
    <>
      {screen === 'home' && (
        <HomeScreen
          health={health}
          onStart={requestStart}
          onRules={() => setRulesOpen(true)}
          onSettings={() => setSettingsOpen(true)}
        />
      )}

      {screen === 'game' && state && (
        <GameScreen
          state={state}
          events={events}
          busy={busy}
          narration={narration}
          voiceOn={voiceOn}
          onToggleVoice={toggleVoice}
          onBegin={handleBegin}
          onAction={handleAction}
          onSkip={handleSkip}
          onOpenTranscript={openTranscript}
          onOpenSettings={() => setSettingsOpen(true)}
          onReplay={handleReplay}
          onShowResult={() => setScreen('result')}
        />
      )}

      {screen === 'result' && state?.summary && (
        <ResultScreen
          state={state}
          summary={state.summary}
          onReplay={replayToSetup}
          onHome={goHome}
          onOpenTranscript={openTranscript}
          onOpenRules={() => setRulesOpen(true)}
        />
      )}

      {screen === 'home' && (
        <SetupSheet
          open={setupOpen}
          health={health}
          busy={setupBusy}
          error={setupError}
          voiceOn={voiceOn}
          onToggleVoice={toggleVoice}
          onClose={() => { if (!setupBusy) setSetupOpen(false) }}
          onStart={handleStart}
        />
      )}

      <TranscriptSheet
        open={transcriptOpen}
        initialTab={transcriptTab}
        state={state}
        events={events}
        onClose={() => setTranscriptOpen(false)}
      />
      <RulesSheet open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <SettingsSheet
        open={settingsOpen}
        health={health}
        voiceOn={voiceOn}
        onToggleVoice={toggleVoice}
        onClose={() => setSettingsOpen(false)}
        onHome={goHome}
        onReplay={replayToSetup}
        onRules={() => { setSettingsOpen(false); setRulesOpen(true) }}
        standalone={isStandaloneMode()}
        onEditKey={() => { setSettingsOpen(false); setKeyThenSetup(false); setApiKeyOpen(true) }}
      />

      <ApiKeySheet
        open={apiKeyOpen}
        onClose={() => { setApiKeyOpen(false); setKeyThenSetup(false) }}
        onSaved={handleKeySaved}
      />

      {toast && (
        <div className={`app-toast ${toast.retry ? 'is-error' : ''}`} role="alert">
          <span>{toast.message}</span>
          {toast.retry && (
            <button onClick={() => { setToast(null); if (!gameOver && screen === 'game') runAutoLoop() }}>继续</button>
          )}
          <button className="toast-close" onClick={() => setToast(null)} aria-label="关闭提示"><X size={14} /></button>
        </div>
      )}
    </>
  )
}
