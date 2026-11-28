import { useMemo, useState } from 'react'
import { Copy, Home, RotateCcw, ScrollText, Check } from 'lucide-react'
import type { GameState, Summary } from '../types'
import { ROLE_NAME } from '../lib/labels'
import { RoleGlyph, Seal, WolfMark } from './Brand'
import Portrait from './Portrait'
import { isStandaloneMode } from '../lib/runtime'

function Stat({ value, label, sub }: { value: string; label: string; sub?: string }) {
  return (
    <div className="result-stat">
      <span className="result-stat-value">{value}</span>
      <span className="result-stat-label">{label}</span>
      {sub && <span className="result-stat-sub">{sub}</span>}
    </div>
  )
}

function SuspicionChart({ summary, state }: { summary: Summary; state: GameState }) {
  const chart = useMemo(() => {
    const days = [...new Set(summary.suspicionTimeline.map((s) => s.day))].sort((a, b) => a - b)
    if (!days.length) return null
    const latestByDay = days.map((day) => {
      const snaps = summary.suspicionTimeline.filter((s) => s.day === day)
      return snaps[snaps.length - 1]
    })
    const candidates = state.players
      .filter((p) => !p.isHuman)
      .map((p) => {
        const vals = latestByDay.map((s) => s.values[String(p.id)] ?? null)
        return { p, vals, max: Math.max(0, ...vals.filter((v): v is number => v != null)) }
      })
      .filter((x) => x.max > 0)
      .sort((a, b) => b.max - a.max)
      .slice(0, 3)
    const colors = ['#B84A32', '#C6A15B', '#7F9C8B']
    const W = 330, H = 160, padX = 30, padTop = 16, padBottom = 30
    const xFor = (i: number) => padX + (days.length === 1 ? (W - padX * 2) / 2 : (i * (W - padX * 2)) / (days.length - 1))
    const yFor = (v: number) => padTop + (1 - v) * (H - padTop - padBottom)
    const series = candidates.map((c, i) => ({
      ...c,
      color: colors[i],
      points: c.vals.map((v, idx) => v == null ? null : { x: xFor(idx), y: yFor(v), v }).filter(Boolean) as Array<{ x: number; y: number; v: number }>,
    }))
    return { days, series, W, H, padX, padTop, padBottom, yFor, xFor }
  }, [summary, state.players])

  if (!chart) return <p className="result-empty">这一局太短，没有留下足够的心证曲线。</p>

  return (
    <div className="suspicion-chart">
      <div className="chart-legend">
        {chart.series.map((s) => <span key={s.p.id}><i style={{ background: s.color }} />{s.p.seat}号 {s.p.name}</span>)}
      </div>
      <svg viewBox={`0 0 ${chart.W} ${chart.H}`} role="img" aria-label="AI 对主要玩家的平均怀疑度走势">
        {[0, 0.5, 1].map((v) => (
          <g key={v}>
            <line x1={chart.padX} x2={chart.W - chart.padX} y1={chart.yFor(v)} y2={chart.yFor(v)} stroke="#E8DEC4" strokeOpacity={v === 0 ? .22 : .1} strokeDasharray={v === 0 ? '' : '3 4'} />
            <text x={chart.padX - 7} y={chart.yFor(v) + 3} textAnchor="end">{Math.round(v * 100)}</text>
          </g>
        ))}
        {chart.days.map((d, i) => (
          <text key={d} x={chart.xFor(i)} y={chart.H - 9} textAnchor="middle">第{d}天</text>
        ))}
        {chart.series.map((s) => (
          <g key={s.p.id}>
            {s.points.length > 1 && <polyline fill="none" stroke={s.color} strokeWidth="1.8" strokeLinejoin="round" points={s.points.map((pt) => `${pt.x},${pt.y}`).join(' ')} />}
            {s.points.map((pt, i) => <circle key={i} cx={pt.x} cy={pt.y} r="2.6" fill={s.color} />)}
          </g>
        ))}
      </svg>
      <p className="chart-note">这张图不是测谎。它记录的是 AI 村民在每天归票前，对三位玩家的平均怀疑度（0–100）。</p>
    </div>
  )
}

export default function ResultScreen({
  state, summary, onReplay, onHome, onOpenTranscript, onOpenRules,
}: {
  state: GameState
  summary: Summary
  onReplay: () => void
  onHome: () => void
  onOpenTranscript: (tab: 'public' | 'private') => void
  onOpenRules: () => void
}) {
  const [copied, setCopied] = useState(false)
  const winnerGood = summary.winner === 'good'
  const profiles = summary.players
    .filter((p) => !p.isHuman && p.speechCount > 0 && p.nlp)
    .sort((a, b) => (b.nlp?.deception || 0) - (a.nlp?.deception || 0))
    .slice(0, 4)

  const copySummary = async () => {
    const text = [
      `雾灯村 · 狼人杀｜${winnerGood ? '好人胜' : '狼人胜'}`,
      summary.endReason,
      `你拿的是${summary.human.roleName}，${summary.human.won ? '赢了这一局' : '这一局输了'}。`,
      ...summary.highlights,
      `共 ${summary.days} 天、${summary.speechCount} 段发言。`,
    ].join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch { /* clipboard may be blocked */ }
  }

  return (
    <div className="screen result-screen">
      <div className="grain" aria-hidden="true" />
      <div className="result-moon" aria-hidden="true"><WolfMark size={230} /></div>
      <header className="result-top">
        <div className="brand-lockup"><WolfMark size={28} /><div><div className="brand-name">雾灯村</div><div className="brand-sub">终局笔录</div></div></div>
        <button className="icon-button" onClick={onHome} aria-label="回村口"><Home size={19} /></button>
      </header>

      <div className="result-scroll">
        <section className="result-hero">
          <div className="result-verdict">
            <Seal text={winnerGood ? '好人胜' : '狼人胜'} tone={winnerGood ? 'gold' : 'red'} className="big-seal" />
            <div>
              <p className="result-kicker">第 {summary.days} 天 · 天光落定</p>
              <h1>{winnerGood ? '夜尽，天明' : '灯灭之后'}</h1>
              <p className="result-reason">{summary.endReason}</p>
            </div>
          </div>
          <div className={`human-verdict ${summary.human.won ? 'won' : 'lost'}`}>
            <span>你的身份是</span>
            <b><RoleGlyph role={summary.human.role} size={18} />{summary.human.roleName}</b>
            <em>{summary.human.won ? '你活到了自己想要的结局' : '这一夜，你没能改写结局'}</em>
          </div>
        </section>

        <section className="result-stats">
          <Stat value={String(summary.days)} label="熬过的天数" />
          <Stat value={String(summary.speechCount)} label="段夜谈" />
          <Stat value={summary.human.votes ? `${summary.human.correctVotes}/${summary.human.votes}` : '0'} label="你投中狼" sub={summary.human.votes ? '每一票都有回声' : '没有投出有效票'} />
          <Stat value={summary.nlp ? `${Math.round(summary.nlp.deception * 100)}%` : '—'} label="平均语用可疑" sub="不是真相，只是语言侧写" />
        </section>

        <section className="result-block">
          <div className="block-head"><h2>翻开桌面</h2><span>所有牌都已照亮</span></div>
          <div className="reveal-grid">
            {state.players.map((p) => (
              <div key={p.id} className={`reveal-card ${!p.alive ? 'is-dead' : ''} ${p.isHuman ? 'is-human' : ''}`}>
                <Portrait avatar={p.avatar} name={p.name} size={42} dead={!p.alive} />
                <div className="reveal-meta">
                  <span>{p.seat}号 {p.isHuman ? '你' : p.name}</span>
                  <b className={`role-${p.role}`}><RoleGlyph role={p.role!} size={14} />{ROLE_NAME[p.role!]}</b>
                </div>
                {p.deathDay && <small>第{p.deathDay}天离席</small>}
              </div>
            ))}
            {Array.from({ length: (3 - (state.players.length % 3)) % 3 }).map((_, i) => (
              <div key={`filler-${i}`} className="reveal-filler">
                <WolfMark size={32} />
                <span>夜尽</span>
              </div>
            ))}
          </div>
        </section>

        <section className="result-block split-block">
          <div>
            <div className="block-head"><h2>胜负手</h2><span>回看关键的一步</span></div>
            <ul className="highlight-list">
              {summary.highlights.map((h, i) => <li key={i}>{h}</li>)}
            </ul>
          </div>
          <div>
            <div className="block-head"><h2>AI 会怎么看你</h2><span>它们的心证不是真相</span></div>
            <div className="profile-list">
              {profiles.map((p) => (
                <div key={p.id} className="profile-row">
                  <span className="profile-name">{p.seat}号 {p.name}</span>
                  <span className="profile-tags">{(p.nlp?.labels || []).slice(0, 2).map((l) => <em key={l.label}>{l.label}</em>)}</span>
                  <span className="profile-bar"><i style={{ width: `${Math.round((p.nlp?.deception || 0) * 100)}%` }} /></span>
                  <span className="profile-pct">{Math.round((p.nlp?.deception || 0) * 100)}%</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="result-block">
          <div className="block-head"><h2>心证曲线</h2><span>它们怎样慢慢改口</span></div>
          <SuspicionChart summary={summary} state={state} />
        </section>

        <section className="result-block result-quote">
          <p>“{summary.highlights[0] || summary.endReason}”</p>
          <span>雾灯村 · 本局笔录</span>
        </section>

        <div className="result-actions">
          <button className="primary-button" onClick={onReplay}><RotateCcw size={17} />再开一局</button>
          <button className="quiet-button" onClick={() => onOpenTranscript('public')}><ScrollText size={16} />翻完整笔录</button>
          <button className="quiet-button" onClick={copySummary}>{copied ? <Check size={16} /> : <Copy size={16} />}{copied ? '已复制' : '复制复盘'}</button>
          <button className="quiet-button" onClick={onOpenRules}>引擎与规则</button>
        </div>
        <footer className="result-foot">{isStandaloneMode() ? '雾灯村 · 狼人杀　|　AI 村民由 DeepSeek 驱动，语音由 Android 原生 TTS 朗读' : '雾灯村 · 狼人杀　|　AI 村民由 DeepSeek 驱动，语音优先由本机 Kokoro 开源模型合成'}</footer>
      </div>
    </div>
  )
}
