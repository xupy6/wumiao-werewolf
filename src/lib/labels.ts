import type { Phase, RoleKey } from '../types'

export const ROLE_NAME: Record<RoleKey, string> = {
  werewolf: '狼人', seer: '预言家', witch: '女巫', hunter: '猎人', villager: '村民',
}

export const CLAIM_SHORT: Record<string, string> = {
  seer: '跳预', witch: '跳巫', hunter: '跳猎', villager: '认民',
}

export const PHASE_NAME: Record<Phase, string> = {
  role: '看牌', night: '夜幕', dawn: '天光', discussion: '夜谈', voting: '归票', result: '落定', over: '夜尽',
}

export function phaseLine(phase: Phase, day: number) {
  if (phase === 'night') return `第 ${day} 夜`
  if (phase === 'role') return '入局'
  if (phase === 'over') return '夜尽'
  return `第 ${day} 天`
}

export function causeText(cause?: string | null) {
  if (cause === 'wolf') return '狼刀'
  if (cause === 'poison') return '毒杀'
  if (cause === 'exile') return '放逐'
  if (cause === 'hunter') return '枪杀'
  return ''
}
