import { ArrowRight, EyeOff, Users } from 'lucide-react'
import type { GameState } from '../types'
import { RoleGlyph, Seal, WolfMark } from './Brand'

export default function RoleReveal({ state, busy, onBegin }: { state: GameState; busy: boolean; onBegin: () => void }) {
  const h = state.human
  const isWolf = h.role === 'werewolf'
  return (
    <div className="role-reveal">
      <div className="role-reveal-veil" />
      <div className="role-reveal-inner">
        <div className="role-reveal-top">
          <div className="secret-line"><EyeOff size={14} /><span>只有你知道</span></div>
          <span>第 {h.seat} 号座</span>
        </div>

        <div className={`role-card role-${h.role}`}>
          <div className="role-card-corner tl" /><div className="role-card-corner tr" />
          <div className="role-card-corner bl" /><div className="role-card-corner br" />
          <div className="role-card-top">
            <span className="role-card-seat">{h.seat}</span>
            <span className="role-card-hand">你的身份</span>
          </div>
          <div className="role-emblem">
            <span className="role-emblem-ring" />
            <span className="role-emblem-icon"><RoleGlyph role={h.role} size={54} /></span>
            {isWolf && <span className="role-wolf-mini"><WolfMark size={26} /></span>}
          </div>
          <h1>{h.roleInfo.name}</h1>
          <p className="role-blurb">{h.roleInfo.blurb}</p>
          <div className="role-rule">
            {isWolf ? '夜里与狼队共同选人；白天藏好你的獠牙。' : '与好人一起找出混在桌上的三只狼。'}
          </div>

          {isWolf && h.teammates.length > 0 && (
            <div className="teammates">
              <div className="teammate-head"><Users size={14} /><span>你的狼队友</span></div>
              <div className="teammate-list">
                {h.teammates.map((t) => <span key={t.id}><b>{t.seat}号</b>{t.name}</span>)}
              </div>
            </div>
          )}
          {h.role === 'seer' && <div className="role-tip">每夜可以查验一个人。你的验人结果只会出现在私记里。</div>}
          {h.role === 'witch' && <div className="role-tip">解药与毒药各一次。解药能挡下狼刀，毒药能带走一人。</div>}
          {h.role === 'hunter' && <div className="role-tip">被狼刀或被放逐时可以开枪，被毒杀时不能。</div>}
          <Seal text={h.roleInfo.team === 'wolf' ? '夜' : '生'} tone={h.roleInfo.team === 'wolf' ? 'red' : 'gold'} className="role-card-seal" />
        </div>

        <p className="role-caution">记住这张牌。桌上的人不会知道它，直到你开口，或者倒下。</p>
        <button className="primary-button begin-button" onClick={onBegin} disabled={busy}>
          {busy ? <span className="busy-label"><i className="ink-dot" />正在吹灯</span> : <><span>吹灯，入夜</span><ArrowRight size={18} /></>}
        </button>
        <p className="role-footnote">本局为单人模式：你与{state.players.length - 1}位 AI 村民。语音会在你点下按钮后开始。</p>
      </div>
    </div>
  )
}
