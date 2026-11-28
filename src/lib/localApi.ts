import type { GameResponse, Health, SetupOptions } from '../types'
import { createGame as engineCreate, submitAction, autoAdvance, publicState, getVisibleEvents } from '../../server/engine.js'
import { getStoredApiKey } from './apiKey'
import { hasNativeBridge } from './runtime'

type EngineGame = Parameters<typeof publicState>[0]
const games = new Map<string, EngineGame>()

function snapshot(game: EngineGame, since = 0): GameResponse {
  return { state: publicState(game) as any, events: getVisibleEvents(game, since) as any }
}

export async function getLocalHealth(): Promise<Health> {
  const native = hasNativeBridge()
  return {
    ok: true,
    version: '1.0.0-standalone',
    deepseek: { model: 'deepseek-chat', configured: getStoredApiKey().startsWith('sk-') },
    tts: {
      available: native || (typeof window !== 'undefined' && 'speechSynthesis' in window),
      engine: native ? 'android-native' : 'browser',
      local: true,
      edge: false,
      model: native ? 'Android System TTS' : 'browser speechSynthesis',
    },
    asr: native ? 'android-native' : 'browser-web-speech',
  }
}

export async function createLocalGame(opts: SetupOptions): Promise<GameResponse> {
  const game = engineCreate({ ...opts } as Record<string, unknown>) as EngineGame
  games.set((game as any).id, game)
  return snapshot(game, 0)
}

export async function getLocalGame(id: string, since = 0): Promise<GameResponse> {
  const game = games.get(id)
  if (!game) throw new Error('独立版对局只保存在当前页面内。重新开一局即可。')
  return snapshot(game, since)
}

export async function actLocal(
  id: string,
  body: Record<string, unknown> & { type: string },
  since: number,
): Promise<GameResponse> {
  const game = games.get(id)
  if (!game) throw new Error('这局已经散场了，请重新开局。')
  await submitAction(game, body)
  return snapshot(game, since)
}

export async function advanceLocal(id: string, since: number): Promise<GameResponse> {
  const game = games.get(id)
  if (!game) throw new Error('这局已经散场了，请重新开局。')
  await autoAdvance(game)
  return snapshot(game, since)
}

export async function fetchLocalTts(): Promise<string> {
  throw new Error('独立版使用 Android 原生语音，不走服务端。')
}
