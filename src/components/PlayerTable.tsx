import { useMemo } from 'react'
import type { GameEvent, GameState } from '../types'
import { CLAIM_SHORT, ROLE_NAME } from '../lib/labels'
import { MoonMark, Waveform } from './Brand'
import Portrait from './Portrait'

const positionFor = (index: number, count: number) => {
  const angle = -Math.PI / 2 + (index * Math.PI * 2) / count
  const rx = count <= 6 ? 37 : 38.5
  const ry = count <= 6 ? 33 : 34.5
  return {
    x: 50 + Math.cos(angle) * rx,
    y: 51 + Math.sin(angle) * ry,
  }
}

export default function PlayerTable({
  state, latestSpeech, speaking, selectedTargetId, onSelectTarget, allowedTargets, latestVote,
}: {
  state: GameState
  latestSpeech: GameEvent | null
  speaking: boolean
  selectedTargetId: number | null
  onSelectTarget: (id: number) => void
  allowedTargets: Set<number>
  latestVote: GameEvent | null
}) {
  const positions = useMemo(() => state.players.map((_, i) => positionFor(i, state.players.length)), [state.players.length])
  const talkingId = latestSpeech?.actorId ?? null
  const accusedId = latestSpeech?.targetId ?? null
  const selectable = allowedTargets.size > 0
  const tally = latestVote?.type === 'vote_result' ? latestVote.data?.tally || {} : {}
  const voteLines = latestVote?.type === 'vote_result' ? (latestVote.data?.votes || []) : []

  const speakerPos = talkingId != null ? positions[state.players.findIndex((p) => p.id === talkingId)] : null
  const targetPos = accusedId != null ? positions[state.players.findIndex((p) => p.id === accusedId)] : null

  const phaseLabel = state.phase === 'night' ? '月隐' : state.phase === 'dawn' ? '天光' : state.phase === 'voting' ? '归票' : state.phase === 'result' ? '落定' : state.phase === 'over' ? '夜尽' : '夜谈'
  const moonSize = 74

  return (
    <div className={`player-table ${state.phase}`}>
      <div className="table-orbit orbit-one" aria-hidden="true" />
      <div className="table-orbit orbit-two" aria-hidden="true" />
      <svg className="thread-layer" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {speakerPos && targetPos && targetPos !== speakerPos && (
          <>
            <path
              className="accuse-thread"
              d={`M ${speakerPos.x} ${speakerPos.y} Q 50 50 ${targetPos.x} ${targetPos.y}`}
              fill="none"
            />
            <circle cx={targetPos.x} cy={targetPos.y} r=".8" className="thread-knot" />
          </>
        )}
        {latestVote?.type === 'vote_result' && voteLines.map((v: any, i: number) => {
          const from = positions[v.voter - 1]
          const to = v.target != null ? positions[v.target - 1] : null
          if (!from || !to) return null
          return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} className="vote-thread" opacity=".25" />
        })}
      </svg>

      <div className="table-center">
        <div className="table-halo" />
        <MoonMark size={moonSize} eclipse={state.phase === 'night'} />
        <div className="table-center-copy">
          <span className="table-phase">{phaseLabel}</span>
          <span className="table-day">{state.phase === 'night' ? `第 ${state.day} 夜` : state.phase === 'over' ? '天已亮' : `第 ${state.day} 天`}</span>
          {speaking ? <Waveform active /> : <span className="table-hint">{state.human.alive ? '听着' : '灵息旁听'}</span>}
        </div>
      </div>

      {state.players.map((p, i) => {
        const pos = positions[i]
        const isSelectable = selectable && allowedTargets.has(p.id) && !p.isHuman
        const isSelected = selectedTargetId === p.id
        const isTalking = talkingId === p.id || (speaking && latestSpeech?.actorId === p.id)
        const claim = p.claim ? CLAIM_SHORT[p.claim] : ''
        const deadRole = !p.alive && p.revealedRole ? ROLE_NAME[p.revealedRole] : ''
        return (
          <div
            key={p.id}
            className={`seat ${!p.alive ? 'is-dead' : ''} ${isTalking ? 'is-talking' : ''} ${isSelectable ? 'is-selectable' : ''} ${isSelected ? 'is-selected' : ''} ${p.isHuman ? 'is-you' : ''}`}
            style={{ left: `${pos.x}%`, top: `${pos.y}%` }}
          >
            <button
              className="seat-touch"
              onClick={() => isSelectable && onSelectTarget(p.id)}
              disabled={!isSelectable}
              aria-label={`${p.seat}号${p.name}${isSelectable ? '，可选择' : ''}`}
            >
              <span className="seat-avatar-wrap">
                <span className="seat-ring" />
                <Portrait avatar={p.avatar} name={p.name} size={44} dead={!p.alive} speaking={isTalking} />
                <span className="seat-number">{p.seat}</span>
                {tally[p.seat] && <span className="vote-count">{tally[p.seat]}票</span>}
                {claim && <span className={`claim-mark claim-${p.claim}`}>{claim}</span>}
                {p.isHuman && <span className="you-mark">你</span>}
              </span>
              <span className="seat-name">{p.name}</span>
              <span className="seat-sub">
                {!p.alive ? (deadRole ? `${deadRole} · 已离席` : '已离席') : isTalking ? '正在说话' : p.trait || ''}
              </span>
            </button>
          </div>
        )
      })}
    </div>
  )
}
