import { X, Moon, Brain, AudioLines, Mic, Volume2, ShieldCheck } from 'lucide-react'
import { ROLE_NAME } from '../lib/labels'
import { isStandaloneMode } from '../lib/runtime'

export default function RulesSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  if (!open) return null
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="玩法与引擎说明" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className="sheet rules-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div>
            <p className="hand-note">先看灯，再上桌</p>
            <h2>怎么玩，谁在说话</h2>
          </div>
          <button className="icon-button" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        </header>
        <div className="rules-scroll">
          <section className="rule-block">
            <div className="rule-title"><Moon size={18} /><h3>六至九人局</h3></div>
            <p>开局可选六人、八人或九人。六人局是 2 狼、预言家、女巫、2 村民；八人局是 3 狼、预言家、女巫、猎人、2 村民；九人局再加一名村民。你随机或指定身份，其余座位由 AI 村民落座。</p>
            <div className="role-line">
              {(['werewolf', 'seer', 'witch', 'hunter', 'villager'] as const).map((r) => <span key={r} className={`role-${r}`}>{ROLE_NAME[r]}</span>)}
            </div>
            <p className="rule-small">夜里：狼人刀人 → 预言家验人 → 女巫用药。白天：公布死讯 → 依次发言 → 全员投票放逐。狼人杀光所有好人，或好人找出所有狼人，游戏结束。</p>
          </section>

          <section className="rule-block">
            <div className="rule-title"><Brain size={18} /><h3>它们不是念台词</h3></div>
            <p>每个 AI 村民都有自己的身份、性格、记忆和“心证”。发言时，它拿到的是自己知道的私密信息、公开笔录、当前怀疑值；它不会知道你的底牌。</p>
            <ul>
              <li><b>博弈论：</b>用贝叶斯更新怀疑度，用票型预判和收益函数决定投谁；狼队会评估威胁与混票收益。</li>
              <li><b>NLP：</b>本地分析发言里的含糊、自证、攻击性、证据密度和复读程度，作为心证变化的弱信号。</li>
              <li><b>Agent：</b>DeepSeek 根据人格与局势生成公开发言，并输出指控、信任、身份宣称等结构化意图。</li>
              <li><b>ASR：</b>发言时可用浏览器语音识别；不支持时会明确提示改用打字。</li>
              <li><b>声音：</b>{isStandaloneMode() ? '独立版使用 Android 系统 TTS（需系统安装中文语音）；失败时回退浏览器朗读。' : '本机 VITS 多说话人中文模型为每个村民分配不同男/女声与音色，模型与推理完全在手机本地；失败时才回退 Edge TTS 或系统朗读。'}</li>
            </ul>
          </section>

          <section className="rule-block">
            <div className="rule-title"><AudioLines size={18} /><h3>操作</h3></div>
            <p>轮到发言时，点麦克风说，或直接打字；也可以“过麦”。夜里根据身份选择查验、用药或刀人。投票时点桌上的人或下方目标。</p>
            <p className="rule-small">右上角的“笔录”保存整局发言与票型；私记里能看到自己的身份和夜间信息。</p>
          </section>

          <section className="rule-block">
            <div className="rule-title"><ShieldCheck size={18} /><h3>边界与隐私</h3></div>
            <p>DeepSeek API Key 只保存在本机服务端，不会下发到浏览器。对局中公开的发言会作为提示词发给 DeepSeek 以生成回应；{isStandaloneMode() ? '独立版台词由 Android 系统语音朗读，不经过第三方语音服务。' : '语音优先由本机 VITS 多说话人模型合成，不需要把台词发给第三方语音服务。'}这是一局单人游戏，没有在线匹配。</p>
            <p className="rule-small">AI 的“怀疑度”和 NLP 侧写是游戏机制，不是对人的测谎；终局数据仅用于复盘。</p>
          </section>

          <section className="rule-block tech-block">
            <div className="rule-title"><Mic size={18} /><Volume2 size={18} /><h3>技术组成</h3></div>
            <p>React + Vite 前端 / Node + Express 状态机 / DeepSeek Chat / {isStandaloneMode() ? 'Android 原生 TTS' : 'VITS 多说话人本地开源语音'} / 浏览器 Web Speech / CSS + SVG 视觉。</p>
          </section>
        </div>
      </section>
    </div>
  )
}
