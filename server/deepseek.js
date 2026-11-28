// 自建 DeepSeek 客户端：服务端读取 .env；独立 APK/PWA 读取用户在本机填写的 Key。
// 不依赖 DeepSeek Harness。

const isBrowser = typeof window !== 'undefined'

function readLocal(key, fallback = '') {
  try { return (typeof localStorage !== 'undefined' && localStorage.getItem(key)) || fallback } catch { return fallback }
}

export function getBaseUrl() {
  if (isBrowser) return readLocal('wumiao.deepseekBase', 'https://api.deepseek.com')
  return process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com'
}
export function getModel() {
  if (isBrowser) return readLocal('wumiao.deepseekModel', 'deepseek-flash')
  return process.env.DEEPSEEK_MODEL || 'deepseek-flash'
}
export function getApiKey() {
  if (isBrowser) return readLocal('wumiao.deepseekKey')
  return process.env.DEEPSEEK_API_KEY || ''
}
export function saveBrowserApiKey(key) {
  if (!isBrowser) return false
  localStorage.setItem('wumiao.deepseekKey', String(key || '').trim())
  return true
}

export function isConfigured() {
  const key = getApiKey()
  return Boolean(key && key.startsWith('sk-'))
}

async function once(messages, { temperature = 0.8, maxTokens = 600, json = true, timeoutMs = 50000 } = {}) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${getBaseUrl()}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${getApiKey()}`,
      },
      body: JSON.stringify({
        model: getModel(),
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(json ? { response_format: { type: 'json_object' } } : {}),
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      const body = await res.text().catch(() => '')
      const err = new Error(`DeepSeek HTTP ${res.status}: ${body.slice(0, 240)}`)
      err.status = res.status
      throw err
    }
    const data = await res.json()
    return data.choices?.[0]?.message?.content || ''
  } finally {
    clearTimeout(timer)
  }
}

export async function chat(messages, opts = {}) {
  if (!isConfigured()) throw new Error('DEEPSEEK_API_KEY 未配置')
  let lastErr
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await once(messages, opts)
    } catch (e) {
      lastErr = e
      const retryable = e.name === 'AbortError' || e.status === 429 || e.status >= 500
      if (!retryable || attempt === 1) break
      await new Promise((r) => setTimeout(r, 700 + attempt * 900))
    }
  }
  throw lastErr
}

export function parseJsonObject(text) {
  if (!text) throw new Error('空响应')
  const trimmed = String(text).trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '')
  try {
    return JSON.parse(trimmed)
  } catch {
    const start = trimmed.indexOf('{')
    const end = trimmed.lastIndexOf('}')
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1))
    throw new Error('响应中找不到 JSON')
  }
}

export function requestMeta() {
  return { model: getModel(), configured: isConfigured() }
}
