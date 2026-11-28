/**
 * 可解释的博弈层：
 * 1. 贝叶斯心证：发言信号改变“某人是狼”的后验概率。
 * 2. 威胁评估：狼队依据影响力、票型、身份宣称选择刀口。
 * 3. 票型预判（level-k）：投票时不仅看怀疑值，还预估别人会投谁。
 * 4. 收益函数：狼人混票、好人找狼、神职保信息，目标不同。
 */
import { analyzeSpeech } from './nlp.js'

const clamp = (x, a = 0.02, b = 0.98) => Math.max(a, Math.min(b, x))
const jitter = (scale = 0.06) => (Math.random() * 2 - 1) * scale

export function initMind(game, bot) {
  const isWolf = bot.role === 'werewolf'
  const teammates = new Set(isWolf ? game.players.filter((p) => p.role === 'werewolf').map((p) => p.id) : [])
  bot.mind = {
    suspicion: {},
    credibility: {},
    notes: [],
    claims: {},
    lastAccusation: null,
    threatSeen: {},
    updatedAt: 0,
  }
  for (const p of game.players) {
    if (p.id === bot.id) continue
    let prior = 0.38 + Math.random() * 0.16
    // 沈砚等逻辑型角色先验更接近 0.5，情绪型角色波动更大
    prior += (0.5 - prior) * (bot.persona.bias.logic || 0.5) * 0.6
    if (isWolf && teammates.has(p.id)) prior = 0.035
    bot.mind.suspicion[p.id] = +clamp(prior, 0.05, 0.9).toFixed(3)
    bot.mind.credibility[p.id] = +(0.45 + Math.random() * 0.1).toFixed(3)
  }
  // 预言家知道自己的验人结果
  if (bot.role === 'seer') {
    for (const check of bot.seerChecks || []) {
      bot.mind.suspicion[check.targetId] = check.result === 'wolf' ? 0.98 : 0.035
    }
  }
}

export function bayesUpdate(prior, likelihoodRatio) {
  const p = clamp(prior, 0.001, 0.999)
  const odds = p / (1 - p)
  const next = odds * likelihoodRatio
  return clamp(next / (1 + next))
}

function influenceScore(game, playerId) {
  let n = 0
  for (const s of game.speeches) {
    n += s.nlp?.mentions?.filter((m) => m.id === playerId).length || 0
    if (s.accuse === playerId) n += 1.2
    if (s.trust === playerId) n += 0.6
  }
  n += (game.claims[playerId] ? 1.6 : 0)
  return n
}

function accusationCounts(game) {
  const counts = {}
  for (const s of game.speeches) {
    if (s.accuse != null) counts[s.accuse] = (counts[s.accuse] || 0) + 1
    for (const id of s.nlp?.accuses || []) counts[id] = (counts[id] || 0) + 0.65
  }
  return counts
}

/**
 * 发言后的多主体信念更新。所有活着的 AI 都听见了公开发言。
 */
export function applySpeechToMinds(game, speech) {
  const speaker = game.players[speech.playerId]
  if (!speaker) return
  const counts = accusationCounts(game)
  const nSpeak = Math.max(1, game.speeches.length)
  const repeated = (counts[speech.accuse] || 0) / nSpeak

  for (const bot of game.players) {
    if (!bot.mind || !bot.alive) continue
    if (bot.id === speech.playerId) continue
    const mind = bot.mind
    const listenerIsWolf = bot.role === 'werewolf'
    const speakerIsKnownWolf = listenerIsWolf && speaker.role === 'werewolf'

    // 1) 对说话者本身的语用信号。狼队友不会因信号怀疑队友。
    if (!speakerIsKnownWolf && bot.id !== speech.playerId) {
      const signal = speech.nlp?.deception ?? 0.35
      const prior = mind.suspicion[speaker.id] ?? 0.5
      const lr = 0.78 + signal * 0.85
      mind.suspicion[speaker.id] = +clamp(bayesUpdate(prior, lr), 0.03, 0.96).toFixed(3)
      mind.credibility[speaker.id] = +clamp(1 - signal * 0.65, 0.15, 0.95).toFixed(3)
    }

    // 2) 指控的社会证明：越可信的发言者，越能带动听众。
    if (speech.accuse != null && speech.accuse !== bot.id && speech.accuse !== speaker.id) {
      const target = game.players[speech.accuse]
      if (target?.alive) {
        const cred = speakerIsKnownWolf ? 0.15 : (mind.credibility[speaker.id] ?? 0.4)
        const prior = mind.suspicion[target.id] ?? 0.5
        const lr = 1 + (0.16 + repeated * 0.32 + (speech.nlp?.evidence || 0) * 0.12) * cred
        let next = bayesUpdate(prior, lr)
        if (listenerIsWolf && target.role === 'werewolf') next = 0.03
        mind.suspicion[target.id] = +clamp(next).toFixed(3)
        mind.lastAccusation = { day: game.day, by: speaker.id, target: target.id }
      }
    }

    // 3) 身份宣称改变可信度与威胁。
    if (speech.claim && speech.claim !== 'none') {
      mind.claims[speaker.id] = speech.claim
      const realSeer = bot.role === 'seer'
      if (speech.claim === 'seer') {
        if (realSeer && !speakerIsKnownWolf) {
          mind.suspicion[speaker.id] = 0.97 // 悍跳狼，只有自己知道
        } else if (listenerIsWolf) {
          mind.threatSeen[speaker.id] = 0.98
        } else {
          const claimers = Object.entries(mind.claims).filter(([, v]) => v === 'seer')
          const discount = claimers.length > 1 ? 0.72 : 1
          const prior = mind.suspicion[speaker.id] ?? 0.5
          mind.suspicion[speaker.id] = +clamp(prior * discount, 0.06, 0.9).toFixed(3)
          mind.credibility[speaker.id] = +clamp((mind.credibility[speaker.id] || 0.4) + 0.12, 0.2, 0.95).toFixed(3)
        }
      }
    }

    // 4) 记一笔带有日期的心证变化，供终局解释与曲线。
    if (speech.accuse != null) {
      mind.notes.push({
        day: game.day,
        by: speaker.id,
        target: speech.accuse,
        signal: speech.nlp?.deception ?? 0.3,
        credibility: mind.credibility[speaker.id] ?? 0.4,
      })
    }
    mind.updatedAt = game.day
  }
}

export function publicRoleUpdate(game, deadPlayer) {
  // 公开翻牌后，给投票支持/反对死者的人一次声誉修正。
  if (!deadPlayer.revealedRole) return
  const wasWolf = deadPlayer.revealedRole === 'werewolf'
  for (const bot of game.players) {
    if (!bot.mind || !bot.alive) continue
    for (const vote of game.voteHistory.flat()) {
      if (vote.day !== game.day) continue
      if (vote.voter === bot.id || vote.target === bot.id) continue
      if (vote.target !== deadPlayer.id) continue
      const consistent = wasWolf ? 1 : -1
      bot.mind.credibility[vote.voter] = +clamp((bot.mind.credibility[vote.voter] || 0.4) + consistent * 0.08, 0.1, 0.95).toFixed(3)
    }
  }
}

export function chooseWolfKill(game) {
  const wolves = game.players.filter((p) => p.role === 'werewolf' && p.alive)
  const candidates = game.players.filter((p) => p.alive && p.role !== 'werewolf')
  if (!candidates.length) return null
  const claims = game.claims
  const scored = candidates.map((p) => {
    const threat = (influenceScore(game, p.id) * 0.16)
      + (claims[p.id] === 'seer' ? 1.5 : claims[p.id] === 'witch' ? 0.8 : 0)
      + ((game.publicAccusations[p.id] || 0) * 0.12)
      + (game.players[p.id]?.alive ? 0.1 : 0)
    // 避免连续刀同一个人（防御性逻辑），并让高威胁优先
    const lastNightSaved = game.lastKilledId === p.id ? -0.8 : 0
    return { p, score: threat + lastNightSaved + jitter(0.27) }
  }).sort((a, b) => b.score - a.score)
  // 若首夜没有身份信息，随机性更强，避免每局同一刀口
  if (game.day <= 1 && Math.random() < 0.35) return candidates[Math.floor(Math.random() * candidates.length)].id
  return scored[0].p.id
}

export function seerPickTarget(game, seerId) {
  const seer = game.players[seerId]
  const checked = new Set((seer.seerChecks || []).map((c) => c.targetId))
  const candidates = game.players.filter((p) => p.alive && p.id !== seerId && !checked.has(p.id))
  if (!candidates.length) return null
  // 优先查可疑且信息价值高的人；不查已公开翻牌的好人。
  const scored = candidates.map((p) => ({
    p,
    score: (seer.mind?.suspicion[p.id] ?? 0.5) * 0.7
      + (influenceScore(game, p.id) > 2 ? 0.25 : 0)
      + (p.revealedRole ? -2 : 0)
      + Math.random() * 0.3,
  })).sort((a, b) => b.score - a.score)
  return scored[0].p.id
}

export function witchDecision(game) {
  const witch = game.players.find((p) => p.role === 'witch' && p.alive)
  if (!witch) return { save: false, poison: null, note: '' }
  const victimId = game.night.wolfTarget
  const victim = victimId != null ? game.players[victimId] : null
  const top = Object.entries(witch.mind?.suspicion || {})
    .filter(([id]) => game.players[+id]?.alive)
    .sort((a, b) => b[1] - a[1])[0]
  const healAvailable = !witch.witchSaveUsed
  const poisonAvailable = !witch.witchPoisonUsed
  let save = false
  let poison = null
  let note = ''
  if (victim && healAvailable) {
    const trust = witch.mind?.credibility[victim.id] ?? 0.4
    const isClaimedSeer = game.claims[victim.id] === 'seer'
    const likelyGood = (witch.mind?.suspicion[victim.id] ?? 0.5) < 0.4
    if (victim.id === witch.id) save = true
    else if (game.day === 1 && likelyGood && Math.random() < 0.55) save = true
    else if (isClaimedSeer && trust > 0.45) save = true
    else if (game.day >= 3 && likelyGood && Math.random() < 0.35) save = true
  }
  if (!save && poisonAvailable && top && game.day >= 2) {
    const [id, score] = top
    if (score > 0.62 + Math.random() * 0.08 && +id !== victimId) poison = +id
  }
  if (save) note = '女巫用了解药'
  if (poison != null) note += (note ? '，' : '女巫') + '用毒'
  return { save, poison, note }
}

export function estimateBandwagon(game, voterId) {
  const counts = accusationCounts(game)
  const alive = game.players.filter((p) => p.alive && p.id !== voterId)
  const total = Math.max(1, alive.length)
  const map = {}
  for (const p of alive) map[p.id] = (counts[p.id] || 0) / total
  return map
}

export function chooseVote(game, voter) {
  const alive = game.players.filter((p) => p.alive && p.id !== voter.id)
  if (!alive.length) return null
  const bandwagon = estimateBandwagon(game, voter.id)
  const isWolf = voter.role === 'werewolf'
  const teammates = new Set(game.players.filter((p) => p.role === 'werewolf').map((p) => p.id))
  const claims = game.claims
  const scored = alive.map((p) => {
    let utility
    const susp = voter.mind?.suspicion[p.id] ?? 0.45
    if (isWolf) {
      // 狼人：优先混入多数票、顺手除掉神职；绝不出队友（除非队友必被出且需要切割）
      const teammate = teammates.has(p.id)
      utility = 0.45 * (bandwagon[p.id] || 0)
        + 0.30 * (susp > 0.75 ? 0.4 : 0.2)
        + (claims[p.id] === 'seer' ? 0.5 : claims[p.id] === 'witch' ? 0.25 : 0)
        + (teammate ? -2.2 : 0)
        + jitter(0.3)
    } else {
      // 好人：找狼 + 跟随可信的多数，但保留一点独立判断
      utility = 0.52 * susp
        + 0.24 * (bandwagon[p.id] || 0)
        + (claims[p.id] === 'seer' ? -0.12 : 0)
        + jitter(0.22)
    }
    return { p, utility }
  }).sort((a, b) => b.utility - a.utility)
  return scored[0].p.id
}

export function chooseHunterShot(game, hunter) {
  const alive = game.players.filter((p) => p.alive && p.id !== hunter.id)
  if (!alive.length) return null
  const sorted = alive.map((p) => ({
    p,
    score: (hunter.mind?.suspicion[p.id] ?? 0.5) + (game.claims[p.id] === 'seer' ? -0.2 : 0) + Math.random() * 0.15,
  })).sort((a, b) => b.score - a.score)
  return sorted[0].p.id
}

export function mindSnapshot(game) {
  return game.players.filter((p) => p.mind).map((p) => ({
    id: p.id,
    seat: p.seat,
    name: p.name,
    role: p.role,
    suspicion: Object.fromEntries(Object.entries(p.mind.suspicion).map(([k, v]) => [game.players[+k]?.name || k, +v.toFixed(2)])),
    notes: p.mind.notes.slice(-6),
  }))
}
