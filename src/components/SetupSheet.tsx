import { useEffect, useState } from 'react'
import { X, Volume2, VolumeX, Shuffle, ArrowRight } from 'lucide-react'
import type { Health, RoleKey, SetupOptions } from '../types'
import { RoleGlyph } from './Brand'

const roles: Array<{ key: RoleKey | 'random'; name: string; note: string }> = [
  { key: 'random', name: '随机', note: '把身份交给命' },
  { key: 'werewolf', name: '狼人', note: '藏进人群' },
  { key: 'seer', name: '预言家', note: '看见真相' },
  { key: 'witch', name: '女巫', note: '一药一人' },
  { key: 'hunter', name: '猎人', note: '倒下也开枪' },
  { key: 'villager', name: '村民', note: '只靠耳朵' },
]

const countMeta: Record<number, { name: string; blurb: string; facts: string[] }> = {
  6: { name: '六人局', blurb: '2 狼 · 2 神 · 2 民（无猎人）', facts: ['六人局', '2 狼', '2 神', '2 民'] },
  8: { name: '八人局', blurb: '3 狼 · 3 神 · 2 民', facts: ['八人局', '3 狼', '3 神', '2 民'] },
  9: { name: '九人局', blurb: '3 狼 · 3 神 · 3 民', facts: ['九人局', '3 狼', '3 神', '3 民'] },
}

const difficulties = [
  { key: 'awake', name: '初醒', note: 'AI 更直白，偶尔露破绽', tag: '初次进村' },
  { key: 'deep', name: '深算', note: '会藏身份、带节奏、顺票自保', tag: '各怀心事' },
  { key: 'eclipse', name: '月蚀', note: '更擅长编造与反咬，狼队会做身份', tag: '没有人清白' },
]

export default function SetupSheet({ open, health, busy, error, voiceOn, onToggleVoice, onClose, onStart }: {
  open: boolean
  health: Health | null
  busy: boolean
  error: string | null
  voiceOn: boolean
  onToggleVoice: () => void
  onClose: () => void
  onStart: (opts: SetupOptions) => void
}) {
  const [name, setName] = useState('')
  const [difficulty, setDifficulty] = useState('deep')
  const [role, setRole] = useState<RoleKey | 'random'>('random')
  const [playerCount, setPlayerCount] = useState(9)

  useEffect(() => {
    if (open) {
      setName('')
      setDifficulty('deep')
      setRole('random')
      setPlayerCount(9)
    }
  }, [open])

  useEffect(() => {
    // 六人局没有猎人，选中时退回随机。
    if (playerCount === 6 && role === 'hunter') setRole('random')
  }, [playerCount, role])

  if (!open) return null

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="入局设置" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <section className="sheet setup-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div>
            <p className="hand-note">入夜之前</p>
            <h2>定一盏灯，写一个名字</h2>
          </div>
          <button className="icon-button" onClick={onClose} disabled={busy} aria-label="关闭"><X size={19} /></button>
        </header>

        <div className="setup-scroll">
          <label className="field">
            <span className="field-label">他们怎么称呼你</span>
            <input
              className="text-input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={8}
              placeholder="外乡人"
              autoComplete="off"
            />
          </label>

          <div className="field">
            <span className="field-label">这一桌坐几个人</span>
            <div className="count-options">
              {[6, 8, 9].map((n) => (
                <button key={n} type="button" className={`count-option ${playerCount === n ? 'is-selected' : ''}`} onClick={() => setPlayerCount(n)}>
                  <b>{n}</b>
                  <span>{countMeta[n].name}</span>
                  <small>{countMeta[n].blurb}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">AI 的分寸</span>
            <div className="difficulty-list">
              {difficulties.map((d) => (
                <button
                  key={d.key}
                  className={`difficulty-option ${difficulty === d.key ? 'is-selected' : ''}`}
                  onClick={() => setDifficulty(d.key)}
                  type="button"
                >
                  <span className="radio-mark" />
                  <span className="difficulty-main">
                    <span className="difficulty-top"><b>{d.name}</b><em>{d.tag}</em></span>
                    <small>{d.note}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <span className="field-label">你想拿什么牌 <small>狼人杀中，知道身份才有私心</small></span>
            <div className="role-grid">
              {roles.map((r) => (
                <button
                  key={r.key}
                  type="button"
                  className={`role-choice ${role === r.key ? 'is-selected' : ''} ${r.key === 'hunter' && playerCount === 6 ? 'is-disabled' : ''}`}
                  onClick={() => setRole(r.key)}
                  disabled={r.key === 'hunter' && playerCount === 6}
                >
                  <span className="role-choice-icon">
                    {r.key === 'random' ? <Shuffle size={20} strokeWidth={1.4} /> : <RoleGlyph role={r.key} size={22} />}
                  </span>
                  <span><b>{r.name}</b><small>{r.note}</small></span>
                </button>
              ))}
            </div>
          </div>

          <button type="button" className="voice-row" onClick={onToggleVoice}>
            <span className="voice-row-icon">{voiceOn ? <Volume2 size={19} /> : <VolumeX size={19} />}</span>
            <span><b>AI 村民的声音</b><small>{health?.tts.engine === 'android-native' ? 'Android 系统语音；关掉后只看笔录' : 'VITS 多说话人 22kHz 中文语音；关掉后只看笔录'}</small></span>
            <span className={`switch ${voiceOn ? 'on' : ''}`}><i /></span>
          </button>

          {health && !health.deepseek.configured && (
            <p className="inline-warning">DeepSeek 密钥未接通，AI 会退到本地人格发言；游戏仍可进行。</p>
          )}
          {error && <p className="inline-error" role="alert">{error}</p>}
        </div>

        <footer className="setup-foot">
          <div className="setup-fact">
            {countMeta[playerCount].facts.map((fact) => <span key={fact}>{fact}</span>)}
          </div>
          <button className="primary-button setup-start" onClick={() => onStart({ difficulty, preferredRole: role, playerName: name.trim() || '外乡人', playerCount })} disabled={busy}>
            {busy ? <span className="busy-label"><i className="ink-dot" />正在摆桌</span> : <><span>落座开局</span><ArrowRight size={18} /></>}
          </button>
        </footer>
      </section>
    </div>
  )
}
