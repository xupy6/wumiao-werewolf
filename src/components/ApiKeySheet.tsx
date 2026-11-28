import { useEffect, useState } from 'react'
import { Eye, EyeOff, KeyRound, X, ExternalLink, ShieldCheck } from 'lucide-react'
import { getStoredApiKey, saveStoredApiKey, testDeepSeekKey } from '../lib/apiKey'

export default function ApiKeySheet({ open, onClose, onSaved }: {
  open: boolean
  onClose: () => void
  onSaved: () => void
}) {
  const [key, setKey] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (open) {
      setKey(getStoredApiKey())
      setError(null)
      setSaved(false)
      setBusy(false)
    }
  }, [open])

  if (!open) return null

  const persist = (notify = true) => {
    saveStoredApiKey(key)
    setSaved(true)
    if (notify) onSaved()
  }

  const testAndSave = async () => {
    setError(null)
    setSaved(false)
    if (!key.trim()) { setError('先填入你自己的 DeepSeek API Key。'); return }
    setBusy(true)
    try {
      await testDeepSeekKey(key.trim())
      persist(false)
      onSaved()
    } catch (e) {
      setError(e instanceof Error ? e.message : '连接失败，请检查网络和 Key。')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="sheet-backdrop" role="dialog" aria-modal="true" aria-label="接入 DeepSeek" onClick={(e) => { if (e.target === e.currentTarget && !busy) onClose() }}>
      <section className="sheet apikey-sheet">
        <div className="sheet-ruler" />
        <header className="sheet-head">
          <div><p className="hand-note">独立版 · 接入 AI 村民</p><h2>把你的钥匙放进灯里</h2></div>
          <button className="icon-button" onClick={onClose} disabled={busy} aria-label="关闭"><X size={19} /></button>
        </header>
        <div className="apikey-scroll">
          <div className="key-intro">
            <span className="key-icon"><KeyRound size={22} /></span>
            <p>独立版没有云端中转。你的 DeepSeek API Key 只保存在这台手机的 App 本地，用来直接请求 <b>deepseek-chat</b> 生成村民发言。</p>
          </div>
          <label className="field">
            <span className="field-label">DeepSeek API Key</span>
            <div className="key-input-wrap">
              <input
                className="text-input key-input"
                type={show ? 'text' : 'password'}
                value={key}
                onChange={(e) => { setKey(e.target.value.trim()); setSaved(false); setError(null) }}
                placeholder="sk-..."
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                disabled={busy}
              />
              <button type="button" className="key-eye" onClick={() => setShow((s) => !s)} aria-label={show ? '隐藏 Key' : '显示 Key'}>
                {show ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </div>
          </label>
          <p className="key-help">
            还没有 Key？到 <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">DeepSeek 开放平台 <ExternalLink size={11} /></a> 创建。费用由你自己的 DeepSeek 账户承担。
          </p>
          {error && <p className="inline-error" role="alert">{error}</p>}
          {saved && <p className="key-saved"><ShieldCheck size={15} />已保存在这台手机上。Key 不会进入 GitHub 或源码。</p>}
          <div className="key-actions">
            <button className="quiet-button" onClick={() => { persist(); onClose() }} disabled={busy || !key.trim()}>仅保存</button>
            <button className="primary-button" onClick={testAndSave} disabled={busy}>
              {busy ? <span className="busy-label"><i className="ink-dot" />正在点灯</span> : '保存并测试'}
            </button>
          </div>
          <p className="key-foot">AI 会直接连接 DeepSeek 官方接口。本 App 没有自建服务器，也不会收集你的 Key。</p>
        </div>
      </section>
    </div>
  )
}
