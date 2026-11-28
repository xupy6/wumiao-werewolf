import { useEffect, useMemo, useState } from 'react'
import { ScrollText, Settings2, Volume2, VolumeX, Eye, Moon } from 'lucide-react'
import type { GameEvent, GameState } from '../types'
import { PHASE_NAME, phaseLine } from '../lib/labels'
import type { VoiceController } from '../lib/useVoice'
import { RoleGlyph } from './Brand'
import PlayerTable from './PlayerTable'
import DialoguePanel from './DialoguePanel'
import ActionDock from './ActionDock'
import RoleReveal from './RoleReveal'

export default function GameScreen({
  state, events, busy, narration, voiceOn, onToggleVoice, onBegin, onAction, onSkip,
  onOpenTranscript, onOpenSettings, onReplay, onShowResult,
}: {
  state: GameState
  events: GameEvent[]
  busy: boolean
  narration: VoiceController
  voiceOn: boolean
  onToggleVoice: () => void
  onBegin: () => void
  onAction: (action: Record<string, unknown>) => void
  onSkip: () => void
  onOpenTranscript: (tab: 'public' | 'private') => void
  onOpenSettings: () => void
  onReplay: () => void
  onShowResult: () => void
}) {
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null)
  const pending = state.pending

  useEffect(() => {
    setSelectedTargetId(null)
  }, [pending?.type, pending?.createdAt])

  const latestSpeech = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i--) {
      const e = events[i]
      if (e.type !== 'speech') continue
      // 当前正在等语音的 AI 台词先不点亮座位；声音开始时再同步。
      if (voiceOn && narration.preparingSeq != null && e.seq === narration.preparingSeq) continue
      return e
    }
    return null
  }, [events, voiceOn, narration.preparingSeq])

  const latestVote = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i--) if (events[i].type === 'vote_result') return events[i]
    return null
  }, [events])

  const allowedTargets = useMemo(() => {
    if (!pending) return new Set<number>()
    if (pending.type === 'witch') return new Set((pending.allowedPoison || []).map((t) => t.id))
    return new Set((pending.allowedTargets || []).map((t) => t.id))
  }, [pending])

  const privateText = useMemo(() => {
    const h = state.human
    if (h.role === 'seer') {
      const last = h.checks[h.checks.length - 1]
      if (!last) return '尚未验人'
      const t = state.players.find((p) => p.id === last.targetId)
      return `验 ${t?.seat}号${t?.name}：${last.result === 'wolf' ? '狼人' : '好人'}`
    }
    if (h.role === 'witch') return `解药${h.witch?.saveAvailable ? '在' : '已用'} · 毒药${h.witch?.poisonAvailable ? '在' : '已用'}`
    if (h.role === 'werewolf') {
      return h.teammates.length ? `狼队 ${h.teammates.map((t) => `${t.seat}号${t.name}`).join('、')}` : ''
    }
    if (h.role === 'hunter') return h.hunterShotUsed ? '枪已响过' : '枪还在'
    return '没有夜间信息'
  }, [state.human, state.players])

  if (state.phase === 'role') {
    return <RoleReveal state={state} busy={busy} onBegin={onBegin} />
  }

  return (
    <div className={`screen game-screen phase-${state.phase}`}>
      <div className="grain" aria-hidden="true" />
      <header className="game-top">
        <div className="game-brand">
          <span className={`phase-moon ${state.phase}`}><Moon size={16} /></span>
          <div>
            <span className="game-brand-name">雾灯村</span>
            <span className="game-brand-sub">{phaseLine(state.phase, state.day)}</span>
          </div>
        </div>
        <div className="phase-info">
          <b>{PHASE_NAME[state.phase]}</b>
          <span>余 {state.aliveCount} 人</span>
        </div>
        <div className="game-tools">
          <button className="icon-button" onClick={() => onOpenTranscript('public')} aria-label="查看笔录"><ScrollText size={18} /></button>
          <button className="icon-button" onClick={onToggleVoice} aria-label={voiceOn ? '关闭声音' : '打开声音'}>
            {voiceOn ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="icon-button" onClick={onOpenSettings} aria-label="设置"><Settings2 size={18} /></button>
        </div>
      </header>

      <div className="private-ribbon">
        <span className="private-role"><RoleGlyph role={state.human.role} size={15} />{state.human.roleInfo.name}</span>
        <span className="private-sep" />
        <span className="private-text">{privateText}</span>
        <button className="private-link" onClick={() => onOpenTranscript('private')}><Eye size={13} />私记</button>
      </div>

      <main className="game-stage">
        <PlayerTable
          state={state}
          latestSpeech={latestSpeech}
          speaking={narration.speaking}
          selectedTargetId={selectedTargetId}
          onSelectTarget={setSelectedTargetId}
          allowedTargets={allowedTargets}
          latestVote={latestVote}
        />
        {!state.human.alive && (
          <div className="ghost-note"><span>你已离席</span><small>剩下的村民会继续走完这一夜</small></div>
        )}
      </main>

      <DialoguePanel state={state} events={events} narration={narration} voiceOn={voiceOn} onReplay={onReplay} />

      <ActionDock
        state={state}
        busy={busy}
        selectedTargetId={selectedTargetId}
        onSelectTarget={setSelectedTargetId}
        onAction={onAction}
        onSkip={onSkip}
        onReplay={onReplay}
        onShowResult={onShowResult}
        onOpenTranscript={onOpenTranscript}
        narration={narration}
        voiceOn={voiceOn}
      />
    </div>
  )
}
