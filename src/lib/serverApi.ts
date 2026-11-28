import type { GameResponse, Health, SetupOptions } from '../types'

async function parse<T>(res: Response): Promise<T> {
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `请求失败（${res.status}）`)
  return data as T
}

export async function getHealth(): Promise<Health> {
  const res = await fetch('/api/health')
  return parse<Health>(res)
}

export async function createGame(opts: SetupOptions): Promise<GameResponse> {
  const res = await fetch('/api/games', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(opts),
  })
  return parse<GameResponse>(res)
}

export async function getGame(id: string, since = 0): Promise<GameResponse> {
  const res = await fetch(`/api/games/${id}?since=${since}`)
  return parse<GameResponse>(res)
}

export async function act(
  id: string,
  body: Record<string, unknown> & { type: string },
  since: number,
): Promise<GameResponse> {
  const res = await fetch(`/api/games/${id}/action`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...body, since }),
  })
  return parse<GameResponse>(res)
}

export async function advance(id: string, since: number): Promise<GameResponse> {
  const res = await fetch(`/api/games/${id}/advance`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ since }),
  })
  return parse<GameResponse>(res)
}

export async function fetchTts(text: string, voice?: string | null, rate?: string, pitch?: string, localVoice?: string | null, vitsModel?: string | null, vitsSid?: number | null): Promise<string> {
  const res = await fetch('/api/tts', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, voice, localVoice, vitsModel, vitsSid, rate, pitch }),
  })
  const data = await parse<{ url: string }>(res)
  return data.url
}
