import { Volume2 } from 'lucide-react'
import type { GameEvent, GameState } from '../types'
import { CLAIM_SHORT, ROLE_NAME } from '../lib/labels'
import { Seal, Waveform } from './Brand'
import type { VoiceController } from '../lib/useVoice'

const IGNORE = new Set(['wolf_whisper', 'seer_prompt', 'witch_prompt', 'hunter_prompt', 'your_turn', 'human_vote', 'wolf_choice', 'seer_result', 'witch_choice', 'village_waits'])

function significant(events: GameEvent[], hideSeq: number | null) {
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i]
    if (IGNORE.has(e.type)) continue
    // 声音尚未真正开始前，不显示这句 AI 台词，避免字幕先跑。
    if (hideSeq != null && e.seq === hideSeq) continue
    return e
  }
  return null
}

export default function DialoguePanel({
  state, events, narration, voiceOn, onReplay,
}: {
  state: GameState
  events: GameEvent[]
  narration: VoiceController
  voiceOn: boolean
  onReplay: () => void
}) {
  const event = significant(events, voiceOn ? narration.preparingSeq : null)
  const isSpeech = event?.type === 'speech'
  const actor = isSpeech && event.actorId != null ? state.players.find((p) => p.id === event.actorId) : null
  const active = narration.speaking && narration.activeSeq === event?.seq
  const claim = isSpeech ? (event.data?.claim && event.data.claim !== 'none' ? CLAIM_SHORT[event.data.claim] : '') : ''

  let kicker = '笔录'
  if (event?.type === 'dawn') kicker = '天光'
  if (event?.type === 'vote_result') kicker = '票落'
  if (event?.type === 'night_falls') kicker = '入夜'
  if (event?.type === 'day_opens') kicker = '开席'
  if (event?.type === 'hunter_shot') kicker = '枪响'
  if (event?.type === 'game_over') kicker = '夜尽'
  if (event?.type === 'vote_start') kicker = '归票'
  if (isSpeech) kicker = '夜谈'

  return (
    <section className={`ledger-panel ${isSpeech ? 'is-speech' : 'is-narrative'}`} aria-live="polite">
      <div className="ledger-binding" aria-hidden="true"><span /><span /><span /><span /></div>
      <div className="ledger-top">
        <span className="ledger-kicker">{kicker}</span>
        <span className="ledger-date">{state.phase === 'night' ? `第${state.day}夜` : `第${state.day}天`}</span>
        {isSpeech && actor ? (
          <div className="speaker-line">
            <span className="speaker-seat">{actor.seat}号</span>
            <strong>{actor.isHuman ? '你' : actor.name}</strong>
            {claim && <span className="claim-tag">{claim}</span>}
            {!actor.isHuman && <span className="speaker-trait">{actor.trait}</span>}
          </div>
        ) : <div className="speaker-line"><strong>{event ? KICKERS[event.type] || '夜话' : '静候'}</strong></div>}
      </div>

      {event ? (
        <>
          <blockquote className={isSpeech ? 'speech-text' : 'narrative-text'}>
            {isSpeech ? <><span className="quote-mark">“</span>{event.data?.speech || event.text}<span className="quote-mark end">”</span></> : event.text}
          </blockquote>

          {event.type === 'vote_result' && event.data?.votes?.length > 0 && (
            <div className="vote-strip">
              {event.data.votes.map((v: any, i: number) => (
                <span key={i}>{v.voterName} → {v.targetName || '弃票'}</span>
              ))}
            </div>
          )}

          {isSpeech && actor && (
            <div className="ledger-bottom">
              <div className="voice-status">
                {active ? <Waveform active /> : <span className="voice-rule" />}
                <span>{actor.isHuman ? '你的发言已记下' : active ? '声音从桌上传来' : '笔录已落'}</span>
              </div>
              {!actor.isHuman && (
                <button className="replay-button" onClick={onReplay} aria-label="再听一遍" disabled={!voiceOn}>
                  <Volume2 size={15} />
                  <span>{active ? '正在读' : voiceOn ? '再听' : '声音已关'}</span>
                </button>
              )}
            </div>
          )}
          {!isSpeech && event.type === 'game_over' && (
            <div className="ledger-bottom">
              <div className="voice-status"><span className="voice-rule" /><span>{event.data?.winner === 'good' ? '好人阵营守住了灯' : '狼影吹灭了灯'}</span></div>
              <Seal text={event.data?.winner === 'good' ? '好人胜' : '狼人胜'} tone={event.data?.winner === 'good' ? 'gold' : 'red'} />
            </div>
          )}
        </>
      ) : (
        <blockquote className="narrative-text waiting-text">{narration.preparing ? '声音还在路上。等灯芯爆一下，台词就会和声音一起落下。' : '灯芯还很长。桌上的人正在等你先开口。'}</blockquote>
      )}
    </section>
  )
}

const KICKERS: Record<string, string> = {
  night_falls: '夜幕落下',
  dawn: '天光乍现',
  day_opens: '重新落座',
  vote_start: '开始归票',
  vote_result: '票已落定',
  hunter_shot: '最后一声枪响',
  game_over: '故事到此',
  speech: '夜谈',
}
