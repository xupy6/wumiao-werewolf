import { useEffect, useMemo, useState } from 'react'
import { Mic, MicOff, Send, FlaskConical, Crosshair, Volume2, SkipForward, Ghost, ScrollText } from 'lucide-react'
import type { GameState } from '../types'
import type { VoiceController } from '../lib/useVoice'
import { useAsr } from '../lib/useAsr'
import Portrait from './Portrait'

export default function ActionDock({
  state, busy, selectedTargetId, onSelectTarget, onAction, onSkip, onReplay, onShowResult, onOpenTranscript, narration, voiceOn,
}: {
  state: GameState
  busy: boolean
  selectedTargetId: number | null
  onSelectTarget: (id: number) => void
  onAction: (action: Record<string, unknown>) => void
  onSkip: () => void
  onReplay: () => void
  onShowResult: () => void
  onOpenTranscript: (tab: 'public' | 'private') => void
  narration: VoiceController
  voiceOn: boolean
}) {
  const pending = state.pending
  const [draft, setDraft] = useState('')
  const [save, setSave] = useState(false)
  const [poisonId, setPoisonId] = useState<number | null>(null)
  const [notice, setNotice] = useState('')

  const asr = useAsr((text) => setDraft((d) => (d ? `${d} ${text}` : text)))

  useEffect(() => {
    setDraft('')
    setSave(false)
    setPoisonId(null)
    setNotice('')
    asr.stop()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending?.type, pending?.createdAt])

  useEffect(() => {
    if (pending?.type === 'witch' && selectedTargetId != null) setPoisonId(selectedTargetId)
  }, [selectedTargetId, pending?.type])

  const selected = useMemo(() => state.players.find((p) => p.id === selectedTargetId) || null, [state.players, selectedTargetId])
  const human = state.human

  if (state.status === 'over') {
    return (
      <div className="action-dock dock-over">
        <div className="dock-note"><span>灯已经灭了。</span><small>这一局的笔录、心证与发言侧写都留了下来。</small></div>
        <button className="primary-button compact" onClick={onShowResult}>查看复盘</button>
      </div>
    )
  }

  if (!pending) {
    const dead = !human.alive
    if (narration.preparing) {
      return (
        <div className="action-dock dock-auto">
          <div className="auto-state">
            <span className="auto-pulse thinking" />
            <div><b>正在备声</b><small>声音准备好后会与这句台词一起出现，不再出现字幕先跑。</small></div>
          </div>
          <div className="auto-actions">
            <button className="quiet-button" onClick={onSkip}><SkipForward size={15} />跳过</button>
          </div>
        </div>
      )
    }
    if (narration.speaking) {
      return (
        <div className="action-dock dock-auto">
          <div className="auto-state">
            <span className="auto-pulse" />
            <div><b>有人正在说话</b><small>{narration.blocked ? '浏览器拦下了自动朗读，可点喇叭重试。' : '声音落下后，笔录会自动续写。'}</small></div>
          </div>
          <div className="auto-actions">
            {voiceOn && <button className="quiet-button" onClick={onReplay}><Volume2 size={15} />重听</button>}
            <button className="quiet-button" onClick={onSkip}><SkipForward size={15} />跳过</button>
          </div>
        </div>
      )
    }
    return (
      <div className={`action-dock dock-wait ${dead ? 'is-ghost' : ''}`}>
        <div className="auto-state">
          {dead ? <Ghost size={17} /> : <span className={`auto-pulse ${busy ? 'thinking' : ''}`} />}
          <div>
            <b>{busy ? '更夫在添灯' : dead ? '你已离席，灵息仍在旁听' : '笔录在继续'}</b>
            <small>{busy ? 'AI 村民正在斟酌下一句话。' : dead ? '剩下的村民会继续把这一夜走完。' : '下一位村民即将开口。'}</small>
          </div>
        </div>
        <button className="quiet-button" onClick={() => onOpenTranscript('public')}><ScrollText size={15} />回看</button>
      </div>
    )
  }

  if (pending.type === 'speech') {
    const sendText = (text: string) => {
      const s = text.trim()
      if (s.length < 2) { setNotice('至少说两个字，或者直接过麦。'); return }
      onAction({ type: 'speech', text: s })
    }
    return (
      <div className="action-dock dock-speech">
        <div className="dock-head">
          <div>
            <span className="dock-kicker">轮到你说话</span>
            <b>别急着证明自己，先说清你信谁、疑谁。</b>
          </div>
          <span className="char-count">{draft.length}/240</span>
        </div>
        <div className={`speech-input-wrap ${asr.listening ? 'is-listening' : ''}`}>
          <textarea
            className="speech-input"
            value={draft + (asr.interim ? ` ${asr.interim}` : '')}
            onChange={(e) => { if (asr.listening) asr.stop(); setDraft(e.target.value.slice(0, 240)) }}
            placeholder="比如：我记着三号刚才改了口。今天我先投他。"
            rows={2}
            disabled={busy}
          />
          {asr.listening && <span className="listening-badge"><i />正在听</span>}
        </div>
        {(asr.error || notice) && <p className="dock-error" role="alert">{asr.error || notice}</p>}
        <div className="speech-actions">
          <button
            type="button"
            className={`mic-button ${asr.listening ? 'is-listening' : ''}`}
            onClick={() => { asr.clearError(); asr.start() }}
            disabled={busy || !asr.supported}
            title={asr.supported ? '用语音说' : '浏览器不支持语音识别，请打字'}
          >
            {asr.listening ? <MicOff size={18} /> : <Mic size={18} />}
            <span>{asr.supported ? (asr.listening ? '停下' : '语音') : '仅打字'}</span>
          </button>
          <button type="button" className="quiet-button pass-button" onClick={() => sendText('我这一轮先过麦，听听后面的人怎么说。')} disabled={busy}>
            过麦
          </button>
          <button type="button" className="primary-button send-button" onClick={() => sendText(draft)} disabled={busy || draft.trim().length < 2}>
            {busy ? '记下中' : <><Send size={16} /><span>发言</span></>}
          </button>
        </div>
      </div>
    )
  }

  const targetTypes = ['night_kill', 'seer_check', 'vote', 'hunter_shot'] as const
  const isTargetType = (targetTypes as readonly string[]).includes(pending.type)

  if (pending.type === 'witch') {
    const victim = pending.victim
    return (
      <div className="action-dock dock-choice dock-witch">
        <div className="dock-head">
          <div>
            <span className="dock-kicker">女巫的夜</span>
            <b>{pending.prompt}</b>
          </div>
          <FlaskConical size={22} className="dock-glyph" />
        </div>
        {victim && <p className="witch-victim">狼刀落在 <b>{victim.seat}号 {victim.name}</b></p>}
        <div className="witch-options">
          <button
            className={`witch-option ${save ? 'is-on' : ''}`}
            disabled={!pending.canSave || busy}
            onClick={() => setSave((s) => !s)}
          >
            <span className="potion-mark red" />
            <span><b>解药</b><small>{pending.canSave ? `救下 ${victim?.name || ''}` : '已用完或今夜无人可救'}</small></span>
          </button>
          <button
            className={`witch-option ${poisonId != null ? 'is-on' : ''}`}
            disabled={!pending.canPoison || busy}
            onClick={() => setPoisonId((id) => id == null ? (pending.allowedPoison?.[0]?.id ?? null) : null)}
          >
            <span className="potion-mark green" />
            <span><b>毒药</b><small>{pending.canPoison ? (poisonId != null ? `给 ${state.players.find((p) => p.id === poisonId)?.name}` : '挑一个人') : '已用完'}</small></span>
          </button>
        </div>
        {poisonId != null && (
          <div className="target-row">
            {(pending.allowedPoison || []).map((t) => (
              <button key={t.id} className={`target-pill ${poisonId === t.id ? 'is-selected' : ''}`} onClick={() => setPoisonId(t.id)}>
                <span>{t.seat}</span>{t.name}
              </button>
            ))}
          </div>
        )}
        <div className="choice-actions">
          <button className="quiet-button" onClick={() => onAction({ type: 'witch', save: false, poisonId: null })} disabled={busy}>都不用</button>
          <button className="primary-button" onClick={() => onAction({ type: 'witch', save, poisonId })} disabled={busy}>
            {busy ? '收瓶中' : '收好药瓶'}
          </button>
        </div>
      </div>
    )
  }

  if (isTargetType) {
    const allowed = pending.allowedTargets || []
    const labels: Record<string, string> = {
      night_kill: '今夜，要带走谁？',
      seer_check: '今夜，要查谁？',
      vote: '把票投给谁？',
      hunter_shot: '倒下前，枪口对准谁？',
    }
    const submitLabel: Record<string, string> = {
      night_kill: '落刀', seer_check: '查验', vote: '投出这一票', hunter_shot: '开枪',
    }
    const actionType = pending.type
    return (
      <div className={`action-dock dock-choice dock-${actionType}`}>
        <div className="dock-head">
          <div>
            <span className="dock-kicker">{pending.type === 'vote' ? '归票时刻' : pending.type === 'seer_check' ? '月下查验' : pending.type === 'hunter_shot' ? '最后一声' : '夜行'}</span>
            <b>{labels[pending.type]}</b>
          </div>
          {pending.type === 'seer_check' ? <Crosshair size={22} className="dock-glyph" /> : null}
        </div>
        <div className="target-row">
          {allowed.map((t) => {
            const p = state.players.find((x) => x.id === t.id)
            return (
              <button
                key={t.id}
                className={`target-chip ${selectedTargetId === t.id ? 'is-selected' : ''}`}
                onClick={() => onSelectTarget(t.id)}
                disabled={busy}
              >
                {p && <Portrait avatar={p.avatar} name={p.name} size={30} />}
                <span>{t.seat}号<br /><b>{t.name}</b></span>
              </button>
            )
          })}
        </div>
        <div className="choice-actions">
          <span className="selected-hint">{selected ? `已选 ${selected.seat}号 ${selected.name}` : '也可以点桌上的人'}</span>
          {pending.type === 'hunter_shot' && <button className="quiet-button" onClick={() => onAction({ type: 'hunter_shot', targetId: null })} disabled={busy}>不开枪</button>}
          <button
            className="primary-button"
            onClick={() => {
              if (selectedTargetId == null) { setNotice('先选一个人。'); return }
              onAction({ type: actionType, targetId: selectedTargetId })
            }}
            disabled={busy || selectedTargetId == null}
          >
            {busy ? '落笔中' : submitLabel[pending.type]}
          </button>
        </div>
        {(notice || asr.error) && <p className="dock-error">{notice}</p>}
      </div>
    )
  }

  return null
}
