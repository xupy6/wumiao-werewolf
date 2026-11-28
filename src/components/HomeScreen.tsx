import { ScrollText, Settings2, Volume2, Sparkle } from 'lucide-react'
import type { Health } from '../types'
import { HomeBackdrop, MoonMark, WolfMark, Seal, Waveform } from './Brand'
import Portrait from './Portrait'

const sample = [
  {
    name: '沈砚', trait: '棋手',
    avatar: { skin: '#D9C6A5', hair: '#2A2B26', hairStyle: 'scholar', robe: '#3C4B43', accent: '#B84A32', brow: 'calm' },
  },
  {
    name: '白露', trait: '记者',
    avatar: { skin: '#E1CDAE', hair: '#3A2A23', hairStyle: 'bob', robe: '#5A4C4A', accent: '#C6A15B', brow: 'sharp' },
  },
  {
    name: '江照', trait: '猎户',
    avatar: { skin: '#C9A97F', hair: '#24211C', hairStyle: 'wild', robe: '#4E4435', accent: '#A8553B', brow: 'angry' },
  },
]

export default function HomeScreen({ health, onStart, onRules, onSettings }: {
  health: Health | null
  onStart: () => void
  onRules: () => void
  onSettings: () => void
}) {
  return (
    <div className="screen home-screen">
      <HomeBackdrop />
      <div className="grain" aria-hidden="true" />
      <header className="home-top">
        <div className="brand-lockup">
          <WolfMark size={34} className="brand-wolf" />
          <div>
            <div className="brand-name">雾灯村</div>
            <div className="brand-sub">夜话 · 狼人杀</div>
          </div>
        </div>
        <div className="home-tools">
          <button className="icon-button" onClick={onRules} aria-label="玩法与引擎说明"><ScrollText size={19} /></button>
          <button className="icon-button" onClick={onSettings} aria-label="设置"><Settings2 size={19} /></button>
        </div>
      </header>

      <main className="home-main">
        <div className="home-moon-seal">
          <MoonMark size={196} eclipse />
          <span className="moon-caption">月蚀 · 六至九人</span>
        </div>

        <div className="title-lockup">
          <h1 className="vertical-title" aria-label="雾灯村">
            <span>雾</span><span>灯</span><span>村</span>
          </h1>
          <div className="title-aside">
            <Seal text="狼" tone="red" />
            <p className="title-small">六至九人<br />各怀心事</p>
          </div>
        </div>

        <div className="home-copy">
          <p className="home-lead">月蚀照不进的地方，<br />人心里点着灯。</p>
          <p className="home-body">五到八位 AI 村民，各有脾气、秘密和票。他们会听你说话，记住你的犹豫，也会在你的注视下撒谎。</p>
        </div>

        <div className="home-whisper">
          <p>“九号话头最生，先听他怎么说。头一日我多半投个最说不清的。”</p>
          <div className="home-whisper-meta"><span>沈砚 · 棋手 · 第 1 天</span><Waveform /></div>
        </div>

        <div className="home-cast">
          <div className="cast-portraits">
            {sample.map((p, i) => (
              <div key={p.name} className="cast-portrait" style={{ zIndex: 3 - i }}>
                <Portrait avatar={p.avatar} name={p.name} size={38} />
              </div>
            ))}
            <span className="cast-more">AI</span>
          </div>
          <p><b>沈砚</b>在等你的第一句话。<br /><span>五到八位村民都由 DeepSeek 驱动，带着自己的心证入局。</span></p>
        </div>
      </main>

      <footer className="home-foot">
        <button className="enter-button" onClick={onStart}>
          <span className="enter-mark"><WolfMark size={24} /></span>
          <span className="enter-label"><strong>点灯入局</strong><small>六至九人 · 一局约 6–15 分钟</small></span>
          <span className="enter-turn">入座</span>
        </button>

        <div className="engine-line">
          <span className={`status-dot ${health?.deepseek.configured ? 'ok' : 'warn'}`} />
          {health?.deepseek.configured ? (
            <span>DeepSeek 已接通 · {health.deepseek.model}</span>
          ) : health ? (
            <span className="warn-text">{health.tts.engine === 'android-native' ? '填入你的 DeepSeek Key 后开局' : 'DeepSeek 未接通，将使用本地人格'}</span>
          ) : <span>正在确认灯火…</span>}
          <span className="engine-sep" />
          <Volume2 size={13} />
          <span>{health?.tts.available ? (health.tts.engine === 'android-native' ? 'Android 原生语音' : health.tts.engine === 'browser' ? '浏览器朗读' : health.tts.local ? 'Kokoro 开源语音就绪' : '云端语音就绪') : '浏览器朗读'}</span>
        </div>
      </footer>
    </div>
  )
}
