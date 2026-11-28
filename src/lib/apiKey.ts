export const KEY_STORAGE = 'wumiao.deepseekKey'
export const TTS_KEY_STORAGE = 'wumiao.qwenTtsKey'

export function getStoredApiKey(): string {
  try { return localStorage.getItem(KEY_STORAGE) || '' } catch { return '' }
}

export function getStoredTtsKey(): string {
  try { return localStorage.getItem(TTS_KEY_STORAGE) || '' } catch { return '' }
}

export function saveStoredTtsKey(key: string) {
  try { localStorage.setItem(TTS_KEY_STORAGE, key.trim()) } catch { /* noop */ }
}

export function saveStoredApiKey(key: string) {
  try { localStorage.setItem(KEY_STORAGE, key.trim()) } catch { /* noop */ }
}

export function clearStoredApiKey() {
  try { localStorage.removeItem(KEY_STORAGE) } catch { /* noop */ }
}

/** 独立 App 仅直连 DeepSeek 官方接口，用户自己的 Key 保存在本机 localStorage。 */
export async function testDeepSeekKey(key: string, timeoutMs = 30000): Promise<{ ok: true; model: string }> {
  if (!key.startsWith('sk-')) throw new Error('Key 应以 sk- 开头。')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch('https://api.deepseek.com/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [{ role: 'user', content: '只回复两个字：在线' }],
        max_tokens: 8,
        temperature: 0,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      if (res.status === 401) throw new Error('DeepSeek 拒绝了这把 Key，请检查是否复制完整。')
      throw new Error(`DeepSeek 返回 ${res.status}：${text.slice(0, 120)}`)
    }
    const data = await res.json()
    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) throw new Error('DeepSeek 没有返回内容，请稍后再试。')
    return { ok: true, model: 'deepseek-chat' }
  } finally {
    clearTimeout(timer)
  }
}
