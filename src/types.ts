export type RoleKey = 'werewolf' | 'seer' | 'witch' | 'hunter' | 'villager'
export type Phase = 'role' | 'night' | 'dawn' | 'discussion' | 'voting' | 'result' | 'over'

export interface RoleInfo {
  key: RoleKey
  name: string
  team: 'wolf' | 'good'
  short: string
  blurb: string
  icon: string
  accent: string
}

export interface AvatarConfig {
  skin: string
  hair: string
  hairStyle: string
  robe: string
  accent: string
  brow: string
}

export interface Player {
  id: number
  seat: number
  name: string
  isHuman: boolean
  alive: boolean
  title?: string
  trait?: string
  avatar: AvatarConfig
  voice?: string | null
  deathDay?: number | null
  deathCause?: string | null
  revealedRole?: RoleKey | null
  role?: RoleKey
  roleInfo?: RoleInfo
  claim?: string | null
}

export interface HumanPrivate {
  id: number
  seat: number
  name: string
  role: RoleKey
  roleInfo: RoleInfo
  alive: boolean
  deathCause?: string | null
  deathDay?: number | null
  teammates: Array<{ id: number; seat: number; name: string }>
  checks: Array<{ day: number; targetId: number; result: 'wolf' | 'good' }>
  witch: { saveAvailable: boolean; poisonAvailable: boolean } | null
  hunterShotUsed: boolean
}

export interface Pending {
  type: 'night_kill' | 'seer_check' | 'witch' | 'hunter_shot' | 'speech' | 'vote'
  prompt: string
  createdAt?: number
  allowedTargets?: Array<{ id: number; seat: number; name: string }>
  canSave?: boolean
  canPoison?: boolean
  victim?: { id: number; seat: number; name: string } | null
  allowedPoison?: Array<{ id: number; seat: number; name: string }>
  canPass?: boolean
  remaining?: number
}

export interface SpeechSummary {
  playerId: number
  day: number
  text: string
  claim: string
  emotion: string
  source: string
}

export interface NlpSummary {
  count: number
  deception: number
  hedging: number
  aggression: number
  evidence: number
  labels: Array<{ label: string; n: number }>
}

export interface SummaryPlayer {
  id: number
  seat: number
  name: string
  role: RoleKey
  roleName: string
  alive: boolean
  isHuman: boolean
  speechCount: number
  nlp: NlpSummary | null
  claim: string
  deathCause?: string | null
  deathDay?: number | null
}

export interface Summary {
  winner: 'good' | 'wolf'
  endReason: string
  human: { role: RoleKey; roleName: string; won: boolean; alive: boolean; votes: number; correctVotes: number }
  days: number
  speechCount: number
  nlp: NlpSummary | null
  players: SummaryPlayer[]
  suspicionTimeline: Array<{ day: number; phase: string; values: Record<string, number> }>
  minds: Array<{ id: number; seat: number; name: string; role: RoleKey; suspicion: Record<string, number>; notes: Array<Record<string, unknown>> }>
  highlights: string[]
  claims: Record<string, string>
}

export interface GameState {
  id: string
  day: number
  phase: Phase
  status: 'playing' | 'over'
  winner: 'good' | 'wolf' | null
  endReason: string | null
  config: { difficulty: { key: string; name: string; label: string; level: number }; playerCount: number; gameSize: string }
  players: Player[]
  human: HumanPrivate
  aliveCount: number
  pending: Pending | null
  claims: Record<string, string>
  speeches: SpeechSummary[]
  summary: Summary | null
  revealAll: boolean
  seq: number
  canSpectate: boolean
}

export interface GameEvent {
  seq: number
  type: string
  day: number
  phase: Phase
  text: string
  tone: string
  actorId?: number | null
  targetId?: number | null
  privateFor?: number | null
  data: Record<string, any>
  ts: number
}

export interface Health {
  ok: boolean
  version: string
  deepseek: { model: string; configured: boolean }
  tts: { available: boolean; engine: string; local?: boolean; edge?: boolean; model?: string | null }
  asr: string
}

export interface GameResponse {
  state: GameState
  events: GameEvent[]
}

export interface SetupOptions {
  difficulty: string
  preferredRole: RoleKey | 'random'
  playerName: string
  playerCount: number
}
