/** Qwen3-TTS-Flash (Alibaba Cloud Model Studio) direct-from-app TTS.
 * The user's own DashScope key is stored in this device's localStorage and
 * sent only to dashscope.aliyuncs.com. No project server is involved.
 */
export const QWEN_TTS_ENDPOINT = 'https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation'

export const QWEN_VOICES = [
  'Cherry', 'Serena', 'Ethan', 'Chelsie', 'Momo', 'Vivian', 'Moon', 'Maia',
  'Kai', 'Bella', 'Vincent', 'Arthur', 'Eldric Sage', 'Neil', 'Jada', 'Dylan',
]

export async function synthesizeQwen(text: string, voice = 'Serena', apiKey: string, timeoutMs = 45000): Promise<string> {
  if (!apiKey) throw new Error('还没有填 Qwen-TTS Key。')
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(QWEN_TTS_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: 'qwen3-tts-flash',
        input: { text: text.slice(0, 580), voice, language_type: 'Chinese' },
      }),
      signal: controller.signal,
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      const msg = data?.message || data?.code || `Qwen3-TTS HTTP ${res.status}`
      throw new Error(msg)
    }
    const audio = data?.output?.audio
    if (!audio) throw new Error(data?.message || 'Qwen3-TTS 没有返回音频。')
    if (audio.data) return `data:audio/wav;base64,${audio.data}`
    if (audio.url) return String(audio.url).replace(/^http:\/\//, 'https://')
    throw new Error('Qwen3-TTS 返回了空音频。')
  } finally {
    clearTimeout(timer)
  }
}

export async function testQwenTts(apiKey: string): Promise<void> {
  await synthesizeQwen('点灯。', 'Cherry', apiKey, 30000)
}
