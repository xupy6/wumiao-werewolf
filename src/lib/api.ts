import type { GameResponse, Health, SetupOptions } from '../types'
import * as server from './serverApi'
import * as local from './localApi'
import { isStandaloneMode } from './runtime'

export function standalone(): boolean { return isStandaloneMode() }

export async function getHealth(): Promise<Health> {
  return isStandaloneMode() ? local.getLocalHealth() : server.getHealth()
}

export async function createGame(opts: SetupOptions): Promise<GameResponse> {
  return isStandaloneMode() ? local.createLocalGame(opts) : server.createGame(opts)
}

export async function getGame(id: string, since = 0): Promise<GameResponse> {
  return isStandaloneMode() ? local.getLocalGame(id, since) : server.getGame(id, since)
}

export async function act(
  id: string,
  body: Record<string, unknown> & { type: string },
  since: number,
): Promise<GameResponse> {
  return isStandaloneMode() ? local.actLocal(id, body, since) : server.act(id, body, since)
}

export async function advance(id: string, since: number): Promise<GameResponse> {
  return isStandaloneMode() ? local.advanceLocal(id, since) : server.advance(id, since)
}

export async function fetchTts(text: string, voice?: string | null, rate?: string, pitch?: string, localVoice?: string | null, vitsModel?: string | null, vitsSid?: number | null): Promise<string> {
  if (isStandaloneMode()) return local.fetchLocalTts()
  return server.fetchTts(text, voice, rate, pitch, localVoice, vitsModel, vitsSid)
}
