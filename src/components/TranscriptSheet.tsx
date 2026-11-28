import { useEffect, useMemo, useState } from 'react'
import { X, ScrollText, Eye, ShieldQuestion } from 'lucide-react'
import type { GameEvent, GameState } from '../types'
import { CLAIM_SHORT, ROLE_NAME, causeText } from '../lib/labels'
import { RoleGlyph, Seal } from './Brand'

const PUBLIC_TYPES = new Set(['night_falls', 'dawn', 'day_opens', 'speech', 'vote_start', 'vote_result', 'hunter_shot', 'game_over', 'village_waits'])
const TYPE_LABEL: Record<string, string> = {
  night_falls: '入夜', dawn: '天光', day_opens: '重新落座', vote_start: '开始归票',
  vote_result: '票落', hunter_shot: '枪响', game_over: '夜尽', village_waits: '入局',
}

export default function TranscriptSheet({
  open, initialTab, state, events, onClose,
}: {
  open: boolean
  initialTab: 'public' | 'private'
  state: GameState | null
  events: GameEvent[]
  onClose: () => void
}) {
  const [tab, setTab] = useState<'public' | 'private'>(initialTab)
  useEffect(() => { if (open) setTab(initialTab) }, [open, initialTab])

  const groups = useMemo(() => {
    const filtered = events.filter((e) => PUBLIC_TYPES.has(e.type) && !e.privateFor)
    const map = new Map<number, GameEvent[]>()
    filtered.forEach((e) => {
      const d = Math.max(1, e.day)
      if (!map.has(d)) map.set(d, [])
      map.get(d)!.push(e)
    })
    return [...map.entries()].sort((a, b) => a[0] - b[0])
  }, [events])

  const privateEvents = useMemo(() => events.filter((e) => e.privateFor === state?.human.id), [events, state?.human.id])

  if (!open || !state) return null
  const h = state.human

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="夜谈笔录" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className="sheet transcript-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div>
            <p className="hand-note">所有说过的话都会留下</p>
            <h2>夜谈笔录</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        </header>
        <div className="segmented tabs">
          <button className={tab === 'public' ? 'is-on' : ''} onClick={() => setTab('public')}><ScrollText size={15} />场上笔录</button>
          <button className={tab === 'private' ? 'is-on' : ''} onClick={() => setTab('private')}><Eye size={15} />我的私记</button>
        </div>

        {tab === 'public' ? (
          <div className="transcript-scroll">
            {groups.length === 0 && <p className="sheet-empty">还没人开口。灯芯刚刚点亮。</p>}
            {groups.map(([day, list]) => (
              <section key={day} className="transcript-day">
                <div className="transcript-day-head"><span>第 {day} 天</span><i /></div>
                {list.map((e) => {
                  if (e.type === 'speech') {
                    const p = state.players.find((x) => x.id === e.actorId)
                    const claim = e.data?.claim && e.data.claim !== 'none' ? CLAIM_SHORT[e.data.claim] : ''
                    return (
                      <article key={e.seq} className={`transcript-speech ${p?.isHuman ? 'is-you' : ''}`}>
                        <div className="transcript-speaker">
                          <b>{p?.seat}号 {p?.isHuman ? '你' : p?.name}</b>
                          {p?.trait && <span>{p.trait}</span>}
                          {claim && <em>{claim}</em>}
                        </div>
                        <p>{e.data?.speech || e.text}</p>
                      </article>
                    )
                  }
                  return (
                    <article key={e.seq} className={`transcript-event event-${e.type}`}>
                      <span>{TYPE_LABEL[e.type] || '夜话'}</span>
                      <p>{e.text}</p>
                      {e.type === 'vote_result' && e.data?.votes?.length > 0 && (
                        <div className="transcript-votes">
                          {e.data.votes.map((v: any, i: number) => <i key={i}>{v.voterName} → {v.targetName || '弃票'}</i>)}
                        </div>
                      )}
                    </article>
                  )
                })}
              </section>
            ))}
          </div>
        ) : (
          <div className="transcript-scroll private-notes">
            <div className={`private-role-card role-${h.role}`}>
              <span className="private-role-icon"><RoleGlyph role={h.role} size={32} /></span>
              <div>
                <small>你的身份</small>
                <h3>{h.roleInfo.name}</h3>
                <p>{h.roleInfo.blurb}</p>
              </div>
              <Seal text={h.roleInfo.team === 'wolf' ? '狼' : '好'} tone={h.roleInfo.team === 'wolf' ? 'red' : 'gold'} />
            </div>
            {h.role === 'werewolf' && (
              <div className="private-section">
                <h4><ShieldQuestion size={15} />狼队</h4>
                <p>{h.teammates.length ? h.teammates.map((t) => `${t.seat}号${t.name}`).join('、') : '只剩你一个了。'}</p>
              </div>
            )}
            {h.role === 'seer' && (
              <div className="private-section">
                <h4><Eye size={15} />验人记录</h4>
                {h.checks.length === 0 ? <p>还没有查验过任何人。</p> : (
                  <ul className="check-list">
                    {h.checks.map((c) => {
                      const t = state.players.find((p) => p.id === c.targetId)
                      return <li key={`${c.day}-${c.targetId}`}><span>第{c.day}夜</span><b>{t?.seat}号 {t?.name}</b><em className={c.result}>{c.result === 'wolf' ? '狼人' : '好人'}</em></li>
                    })}
                  </ul>
                )}
              </div>
            )}
            {h.role === 'witch' && (
              <div className="private-section">
                <h4>药瓶</h4>
                <p>解药：{h.witch?.saveAvailable ? '还在' : '已用完'}　毒药：{h.witch?.poisonAvailable ? '还在' : '已用完'}</p>
              </div>
            )}
            {h.role === 'hunter' && (
              <div className="private-section"><h4>猎枪</h4><p>{h.hunterShotUsed ? '枪声已经响过。' : '枪还在手里。'}</p></div>
            )}
            <div className="private-section">
              <h4>夜里的动静</h4>
              {privateEvents.length === 0 ? <p>还没有只写给你的笔录。</p> : (
                <ul className="private-event-list">
                  {privateEvents.map((e) => <li key={e.seq}><span>第{e.day}天</span>{e.text}</li>)}
                </ul>
              )}
            </div>
            {!h.alive && <p className="private-death">你在第{h.deathDay || state.day}天离席，死因：{causeText(h.deathCause) || '未知'}。</p>}
          </div>
        )}
      </section>
    </div>
  )
}
