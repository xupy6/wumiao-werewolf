import { useState } from 'react'
import { X, Volume2, VolumeX, ExternalLink, LogOut, RotateCcw, ScrollText, KeyRound } from 'lucide-react'
import type { Health } from '../types'

export default function SettingsSheet({
  open, health, voiceOn, onToggleVoice, onClose, onHome, onReplay, onRules, standalone, onEditKey,
}: {
  open: boolean
  health: Health | null
  voiceOn: boolean
  onToggleVoice: () => void
  onClose: () => void
  onHome: () => void
  onReplay: () => void
  onRules: () => void
  standalone: boolean
  onEditKey: () => void
}) {
  const [confirmHome, setConfirmHome] = useState(false)
  if (!open) return null
  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="设置" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <section className="sheet settings-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div><p className="hand-note">灯与声音</p><h2>设置</h2></div>
          <button className="icon-button" onClick={onClose} aria-label="关闭"><X size={19} /></button>
        </header>
        <div className="settings-scroll">
          <button className="settings-row" onClick={onToggleVoice}>
            <span className="settings-icon">{voiceOn ? <Volume2 size={19} /> : <VolumeX size={19} />}</span>
            <span><b>AI 村民朗读</b><small>开启后在每段发言落下时自动播放</small></span>
            <span className={`switch ${voiceOn ? 'on' : ''}`}><i /></span>
          </button>
          <button className="settings-row" onClick={onRules}>
            <span className="settings-icon"><ScrollText size={19} /></span>
            <span><b>玩法与引擎</b><small>六至九人局规则、AI 如何思考与说话</small></span>
            <ExternalLink size={15} />
          </button>
          {standalone && (
            <button className="settings-row" onClick={onEditKey}>
              <span className="settings-icon"><KeyRound size={19} /></span>
              <span><b>DeepSeek 密钥</b><small>{health?.deepseek.configured ? '已保存在本机；可更换' : '还没填，AI 村民需要它'}</small></span>
              <ExternalLink size={15} />
            </button>
          )}

          <div className="settings-section">
            <h3>本机状态</h3>
            <div className="status-table">
              <div><span>DeepSeek</span><b className={health?.deepseek.configured ? 'ok' : 'warn'}>{health?.deepseek.configured ? `已接通 · ${health.deepseek.model}` : '未配置'}</b></div>
              <div><span>{standalone ? 'Android 语音' : '开源语音'}</span><b className={health?.tts.available ? 'ok' : 'warn'}>{standalone ? '系统 TTS' : health?.tts.available ? (health.tts.local ? 'Kokoro 本地就绪' : 'Edge TTS 就绪') : '使用浏览器朗读'}</b></div>
              <div><span>{standalone ? 'Android 识别' : '语音识别'}</span><b className={(standalone && (window as any).WumiaoNative) || (typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)) ? 'ok' : 'warn'}>
                {standalone ? ((window as any).WumiaoNative ? 'Android 原生支持' : '仅文字输入') : (typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)) ? '浏览器支持' : '仅文字输入'}
              </b></div>
            </div>
          </div>

          <div className="settings-section">
            <h3>本局</h3>
            <button className="settings-action" onClick={onReplay}><RotateCcw size={16} />重新开一局</button>
            <button
              className={`settings-action danger ${confirmHome ? 'is-confirming' : ''}`}
              onClick={() => { if (!confirmHome) { setConfirmHome(true); setTimeout(() => setConfirmHome(false), 2400); return } onHome() }}
            >
              <LogOut size={16} />{confirmHome ? '再按一次，离开本局' : '离开本局'}
            </button>
          </div>

          <p className="settings-note">独立版没有云端中转：DeepSeek Key 只保存在本机 WebView，AI 文字直接请求 DeepSeek 官方接口；声音使用 Android 系统 TTS。自建 Agent、博弈、NLP 与界面图形均在本项目内，图标来自 Lucide。</p>
          <p className="settings-version">雾灯村 · 狼人杀 v1.0</p>
        </div>
      </section>
    </div>
  )
}
