import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, X, ExternalLink, ShieldCheck, AudioLines } from 'lucide-react'
import { getStoredApiKey, getStoredTtsKey, saveStoredApiKey, saveStoredTtsKey, testDeepSeekKey } from '../lib/apiKey'
import { testQwenTts } from '../lib/qwenTts'

export default function ApiKeySheet({ open, onClose, onSaved }: {
  open: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [llmKey, setLlmKey] = useState('')
  const [ttsKey, setTtsKey] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (open) {
      setLlmKey(getStoredApiKey())
      setTtsKey(getStoredTtsKey())
      setError(null)
      setSaved(false)
      setBusy(false)
    }
  }, [open])

  if (!open) return null

  const persist = (notify = true) => {
    saveStoredApiKey(llmKey)
    saveStoredTtsKey(ttsKey)
    setSaved(true)
    if (notify) onSaved()
  }

  const testAndSave = async () => {
    setError(null)
    setSaved(false)
    if (!llmKey.trim()) { setError('先填入你自己的 DeepSeek API Key。'); return }
    if (!ttsKey.trim()) { setError('再填入 Qwen3-TTS（阿里云百炼）API Key，语音才能说话。'); return }
    setBusy(true)
    try {
      await testDeepSeekKey(llmKey.trim())
      await testQwenTts(ttsKey.trim())
      persist(false)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接失败，请检查网络和 Key。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="接入 API" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <section className="sheet apikey-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div><p className="hand-note">单版本 · 两把钥匙</p><h2>让村民开口之前</h2></div>
          <button className="icon-button" onClick={onClose} disabled={busy} aria-label="关闭"><X size={19} /></button>
        </header>
        <div className="apikey-scroll">
          <div className="key-intro">
            <span className="key-icon"><KeyRound size={22} /></span>
            <p>App 没有自建服务器。DeepSeek 负责生成发言，<b>Qwen3-TTS</b> 负责把台词读出来。两把 Key 都只保存在这台手机上，直接请求各自的官方接口。</p>
          </div>

          <label className="field">
            <span className="field-label">DeepSeek API Key <small>写台词</small></span>
            <div className="key-input-wrap">
              <input
                className="text-input key-input"
                type={show ? 'text' : 'password'}
                value={llmKey}
                onChange={(e) => { setLlmKey(e.target.value.trim()); setSaved(false); setError(null) }}
                placeholder="sk-..."
                autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                disabled={busy}
              />
            </div>
          </label>

          <label className="field">
            <span className="field-label">Qwen3-TTS API Key <small>念台词 · 阿里云百炼</small></span>
            <div className="key-input-wrap">
              <input
                className="text-input key-input"
                type={show ? 'text' : 'password'}
                value={ttsKey}
                onChange={(e) => { setTtsKey(e.target.value.trim()); setSaved(false); setError(null) }}
                placeholder="sk-..."
                autoComplete="off" autoCapitalize="off" autoCorrect="off" spellCheck={false}
                disabled={busy}
              />
              <button type="button" className="key-eye" onClick={() => setShow((s) => !s)} aria-label={show ? '隐藏 Key' : '显示 Key'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>

          <p className="key-help">
            DeepSeek Key 在 <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">DeepSeek 开放平台 <ExternalLink size={11} /></a> 创建；
            Qwen-TTS Key 在 <a href="https://bailian.console.aliyun.com/" target="_blank" rel="noreferrer">阿里云百炼 <ExternalLink size={11} /></a> 创建。两边的费用各自结算。
          </p>

          {error && <p className="inline-error" role="alert">{error}</p>}
          {saved && <p className="key-saved"><ShieldCheck size={15} />已保存在这台手机上。两个 Key 都不会进入 GitHub 或源码。</p>}

          <div className="key-note">
            <AudioLines size={14} />
            <span>语音使用 Qwen3-TTS-Flash（2026），这比手机本地小模型清晰得多；首次测试需要联网。</span>
          </div>

          <div className="key-actions">
            <button className="quiet-button" onClick={() => { persist(); onClose() }} disabled={busy || !llmKey.trim() || !ttsKey.trim()}>仅保存</button>
            <button className="primary-button" onClick={testAndSave} disabled={busy}>
              {busy ? <span className="busy-label"><i className="ink-dot" />正在测试两把钥匙</span> : '保存并测试'}
            </button>
          </div>
          <p className="key-foot">服务端不会接触你的 Key；这是一台手机上直接连接 DeepSeek 与阿里云百炼。AI 角色与博弈逻辑仍由本项目自建。</p>
        </div>
      </section>
    </div>
  )
}
