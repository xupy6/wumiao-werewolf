import { PERSONAS, ROLES, GAME_SIZES, getGameSize, DIFFICULTIES, ATMOSPHERE } from './personas.js'
import { analyzeSpeech, summarizeNlp } from './nlp.js'
import {
  initMind, applySpeechToMinds, chooseWolfKill, seerPickTarget,
  witchDecision, chooseVote, chooseHunterShot, publicRoleUpdate, mindSnapshot,
} from './gameTheory.js'
import { generateAiSpeech } from './agents.js'

const rand = (n) => Math.floor(Math.random() * n)
const shuffle = (arr) => {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = rand(i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
const pick = (arr) => arr[rand(arr.length)]
const humanAvatar = {
  skin: '#E3CFB2', hair: '#29251F', hairStyle: 'short', robe: '#4B4238', accent: '#C6A15B', brow: 'calm',
}

function emit(game, type, text, opts = {}) {
  const event = {
    seq: ++game.seq,
    type,
    day: game.day,
    phase: game.phase,
    text,
    tone: opts.tone || 'neutral',
    actorId: opts.actorId ?? null,
    targetId: opts.targetId ?? null,
    data: opts.data || {},
    privateFor: opts.privateFor ?? null,
    ts: Date.now(),
  }
  game.events.push(event)
  return event
}

function checkWin(game) {
  const wolves = game.players.filter((p) => p.alive && p.role === 'werewolf').length
  const good = game.players.filter((p) => p.alive && p.role !== 'werewolf').length
  if (wolves === 0) return { winner: 'good', reason: '所有狼人已离场，村子熬到了天亮。' }
  if (wolves >= good) return { winner: 'wolf', reason: '狼人数量已不少于好人，灯灭之前，村子被狼影吞没。' }
  return null
}

function finish(game, result) {
  game.status = 'over'
  game.phase = 'over'
  game.pending = null
  game.winner = result.winner
  game.endReason = result.reason
  for (const p of game.players) if (!p.alive) p.revealedRole = p.revealedRole || p.role
  emit(game, 'game_over', result.reason, {
    tone: result.winner === 'good' ? 'good' : 'bad',
    data: { winner: result.winner, reason: result.reason },
  })
  game.summary = buildSummary(game)
}

function markDead(game, player, cause) {
  if (!player || !player.alive) return false
  player.alive = false
  player.deathDay = game.day
  player.deathCause = cause
  player.revealedRole = player.role
  return true
}

function maybeHunter(game, dead, cause) {
  if (!dead || dead.role !== 'hunter' || dead.hunterShotUsed) return false
  // 被毒杀不能开枪；被狼人击杀、被放逐可以
  if (cause === 'poison') return false
  game.hunterTrigger = { hunterId: dead.id, cause }
  return true
}

function makePlayer(p, seat, isHuman) {
  return {
    ...p,
    id: seat - 1,
    seat,
    isHuman,
    alive: true,
    revealedRole: null,
    deathDay: null,
    deathCause: null,
    seerChecks: [],
    witchSaveUsed: false,
    witchPoisonUsed: false,
    hunterShotUsed: false,
    mind: null,
  }
}

export function createGame(options = {}) {
  const difficulty = DIFFICULTIES[options.difficulty] || DIFFICULTIES.deep
  const gameSize = getGameSize(options.playerCount)
  const count = gameSize.players
  const preferred = ROLES[options.preferredRole] && (gameSize.roles[options.preferredRole] || 0) > 0
    ? options.preferredRole
    : null
  const pool = []
  for (const [role, n] of Object.entries(gameSize.roles)) {
    for (let i = 0; i < n; i++) pool.push(role)
  }
  let humanRole
  if (preferred) {
    const idx = pool.indexOf(preferred)
    if (idx >= 0) { humanRole = preferred; pool.splice(idx, 1) }
  }
  if (!humanRole) humanRole = pool.splice(rand(pool.length), 1)[0]

  const personaDeck = shuffle(PERSONAS)
  const positions = shuffle([...Array(count).keys()])
  const humanSeat = positions[0] + 1
  const players = []
  let pi = 0
  for (let seat = 1; seat <= count; seat++) {
    if (seat === humanSeat) {
      players.push(makePlayer({
        name: options.playerName?.trim()?.slice(0, 8) || '外乡人',
        title: '外乡人',
        persona: { key: 'human', name: '你', trait: '未定', bio: '你是刚到雾灯村的外乡人。', style: '说你想说的话。', voice: null, bias: {} },
        avatar: humanAvatar,
        voice: null,
        rate: '0%',
        pitch: '0Hz',
        role: humanRole,
      }, seat, true))
    } else {
      const persona = personaDeck[pi++]
      players.push(makePlayer({
        ...persona,
        persona: {
          key: persona.key, name: persona.name, trait: persona.trait,
          bio: persona.bio, style: persona.style, bias: persona.bias,
        },
        role: pool.shift(),
      }, seat, false))
    }
  }
  const game = {
    id: (globalThis.crypto?.randomUUID?.() || `game-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`),
    createdAt: Date.now(),
    seq: 0,
    day: 0,
    phase: 'role',
    status: 'playing',
    config: {
      difficulty,
      preferredRole: preferred,
      playerName: options.playerName?.trim()?.slice(0, 8) || '外乡人',
      playerCount: count,
      gameSize: gameSize.name,
    },
    players,
    humanId: players.find((p) => p.isHuman).id,
    night: null,
    pending: null,
    hunterTrigger: null,
    votes: {},
    voteHistory: [],
    speeches: [],
    claims: {},
    publicAccusations: {},
    events: [],
    suspicionSnapshots: [],
    lastKilledId: null,
    winner: null,
    endReason: null,
    summary: null,
  }
  for (const p of game.players) if (!p.isHuman) initMind(game, p)
  // 初始心证快照
  snapshotSuspicion(game)
  emit(game, 'village_waits', `雾灯村又少了一夜。${count}个人围桌坐下，桌上的灯芯只够烧到天亮。`, {
    data: { seats: game.players.map((p) => ({ seat: p.seat, name: p.name })), playerCount: count },
  })
  return game
}

function humanPrivate(game) {
  const human = game.players[game.humanId]
  return {
    id: human.id,
    seat: human.seat,
    name: human.name,
    role: human.role,
    roleInfo: ROLES[human.role],
    alive: human.alive,
    deathCause: human.deathCause,
    teammates: human.role === 'werewolf'
      ? game.players.filter((p) => p.role === 'werewolf' && p.id !== human.id).map((p) => ({ id: p.id, seat: p.seat, name: p.name }))
      : [],
    checks: human.role === 'seer' ? human.seerChecks : [],
    witch: human.role === 'witch' ? {
      saveAvailable: !human.witchSaveUsed,
      poisonAvailable: !human.witchPoisonUsed,
    } : null,
    hunterShotUsed: human.hunterShotUsed,
  }
}

function visibleEvents(game, since = 0) {
  return game.events.filter((e) => e.seq > since && (!e.privateFor || e.privateFor === game.humanId))
}

function snapshotSuspicion(game) {
  const values = {}
  for (const p of game.players.filter((x) => x.alive)) {
    const wolves = game.players.filter((b) => b.mind && b.alive && b.id !== p.id)
    if (!wolves.length) { values[p.id] = 0.5; continue }
    // 集体心证：村民玩家对 p 的平均“狼面”
    values[p.id] = +(wolves.reduce((sum, b) => sum + (b.mind.suspicion[p.id] ?? 0.5), 0) / wolves.length).toFixed(3)
  }
  game.suspicionSnapshots.push({ day: game.day || 1, phase: game.phase, values })
}

function publicPending(game) {
  if (!game.pending) return null
  const p = game.pending
  const allowed = (ids) => ids.map((id) => {
    const x = game.players[id]
    return { id, seat: x.seat, name: x.name }
  })
  const base = { type: p.type, prompt: p.prompt, createdAt: p.createdAt }
  if (p.type === 'night_kill') {
    return { ...base, allowedTargets: allowed(game.players.filter((x) => x.alive && x.role !== 'werewolf').map((x) => x.id)) }
  }
  if (p.type === 'seer_check') {
    const human = game.players[game.humanId]
    const checked = new Set(human.seerChecks.map((c) => c.targetId))
    return { ...base, allowedTargets: allowed(game.players.filter((x) => x.alive && x.id !== human.id && !checked.has(x.id)).map((x) => x.id)) }
  }
  if (p.type === 'witch') {
    const human = game.players[game.humanId]
    const victim = game.night?.wolfTarget != null ? game.players[game.night.wolfTarget] : null
    return {
      ...base,
      canSave: !human.witchSaveUsed && !!victim,
      canPoison: !human.witchPoisonUsed,
      victim: victim ? { id: victim.id, seat: victim.seat, name: victim.name } : null,
      allowedPoison: allowed(game.players.filter((x) => x.alive && x.id !== human.id).map((x) => x.id)),
    }
  }
  if (p.type === 'hunter_shot') {
    return { ...base, allowedTargets: allowed(game.players.filter((x) => x.alive && x.id !== game.humanId).map((x) => x.id)), canPass: true }
  }
  if (p.type === 'vote') {
    return { ...base, allowedTargets: allowed(game.players.filter((x) => x.alive && x.id !== game.humanId).map((x) => x.id)) }
  }
  if (p.type === 'speech') {
    return { ...base, remaining: game.speakerQueue?.length ?? 0 }
  }
  return base
}

export function publicState(game) {
  const over = game.status === 'over'
  return {
    id: game.id,
    day: game.day,
    phase: game.phase,
    status: game.status,
    winner: game.winner,
    endReason: game.endReason,
    config: {
      difficulty: { key: game.config.difficulty.key, name: game.config.difficulty.name, label: game.config.difficulty.label, level: game.config.difficulty.level },
      playerCount: game.config.playerCount,
      gameSize: game.config.gameSize,
    },
    players: game.players.map((p) => ({
      id: p.id,
      seat: p.seat,
      name: p.name,
      isHuman: p.isHuman,
      alive: p.alive,
      title: p.title,
      trait: p.persona?.trait,
      avatar: p.avatar,
      voice: p.voice,
      localVoice: p.localVoice,
      vitsModel: p.vitsModel,
      vitsSid: p.vitsSid,
      qwenVoice: p.qwenVoice,
      deathDay: p.deathDay,
      deathCause: p.deathCause,
      revealedRole: p.revealedRole,
      role: over || p.isHuman ? p.role : undefined,
      roleInfo: over || p.isHuman ? ROLES[p.role] : undefined,
      claim: game.claims[p.id] || null,
    })),
    human: humanPrivate(game),
    aliveCount: game.players.filter((p) => p.alive).length,
    pending: publicPending(game),
    claims: Object.fromEntries(Object.entries(game.claims).map(([id, role]) => [game.players[+id]?.seat, role])),
    speeches: game.speeches.map((s) => ({
      playerId: s.playerId, day: s.day, text: s.text, claim: s.claim, emotion: s.emotion, source: s.source,
    })),
    summary: over ? (game.summary || buildSummary(game)) : null,
    revealAll: over,
    seq: game.seq,
    canSpectate: !game.players[game.humanId].alive,
  }
}

export function getVisibleEvents(game, since = 0) {
  return visibleEvents(game, since)
}

function setPending(game, type, prompt, extra = {}) {
  game.pending = { type, prompt, createdAt: Date.now(), ...extra }
}

async function nightTick(game) {
  const night = game.night
  if (!night) { game.phase = 'night'; game.night = {}; return false }

  if (night.step === 'wolves') {
    const human = game.players[game.humanId]
    if (human.alive && human.role === 'werewolf' && night.wolfTarget == null) {
      const mate = game.players.find((p) => p.alive && p.role === 'werewolf' && !p.isHuman)
      const suggestion = chooseWolfKill(game)
      const target = suggestion != null ? game.players[suggestion] : null
      emit(game, 'wolf_whisper', mate
        ? `${mate.name}压低声音：“${target ? `${target.seat}号${target.name}` : '今晚先不动'}，你看呢？”`
        : '你和狼队交换了一个眼神。', {
        tone: 'secret', privateFor: game.humanId, data: { suggestionId: suggestion },
      })
      setPending(game, 'night_kill', '今夜要带走谁？', { allowedTargets: game.players.filter((p) => p.alive && p.role !== 'werewolf').map((p) => p.id) })
      return true
    }
    if (night.wolfTarget == null) {
      night.wolfTarget = chooseWolfKill(game)
    }
    night.step = 'seer'
    return false
  }

  if (night.step === 'seer') {
    const seer = game.players.find((p) => p.role === 'seer' && p.alive)
    if (!seer) { night.step = 'witch'; return false }
    if (seer.isHuman) {
      setPending(game, 'seer_check', '今夜要查验谁的身份？', { allowedTargets: game.players.filter((p) => p.alive && p.id !== seer.id && !seer.seerChecks.some((c) => c.targetId === p.id)).map((p) => p.id) })
      emit(game, 'seer_prompt', '你披上外衣，走到祠堂后的窗下。今夜的月光很薄。', { privateFor: seer.id, tone: 'secret' })
      return true
    }
    const targetId = seerPickTarget(game, seer.id)
    if (targetId != null) {
      const target = game.players[targetId]
      const result = target.role === 'werewolf' ? 'wolf' : 'good'
      seer.seerChecks.push({ day: game.day, targetId, result })
      seer.mind.suspicion[targetId] = result === 'wolf' ? 0.98 : 0.035
      seer.mind.notes.push({ day: game.day, type: 'check', targetId, result })
    }
    night.step = 'witch'
    return false
  }

  if (night.step === 'witch') {
    const witch = game.players.find((p) => p.role === 'witch' && p.alive)
    if (!witch) { night.step = 'resolve'; return false }
    if (witch.isHuman) {
      const victim = game.night.wolfTarget != null ? game.players[game.night.wolfTarget] : null
      emit(game, 'witch_prompt', victim ? `今夜狼刀落在了${victim.seat}号${victim.name}身上。` : '今夜没有狼刀。', { privateFor: witch.id, tone: 'secret' })
      setPending(game, 'witch', '药瓶在你手里。', {
        victimId: game.night.wolfTarget,
        canSave: !witch.witchSaveUsed && !!victim,
        canPoison: !witch.witchPoisonUsed,
      })
      return true
    }
    const d = witchDecision(game)
    if (d.save) { night.witchSaved = true; witch.witchSaveUsed = true }
    if (d.poison != null) { night.poisonTarget = d.poison; witch.witchPoisonUsed = true }
    night.step = 'resolve'
    return false
  }

  // resolve night
  const deaths = []
  const wolfTarget = night.wolfTarget != null ? game.players[night.wolfTarget] : null
  if (wolfTarget && !night.witchSaved && wolfTarget.alive) {
    markDead(game, wolfTarget, 'wolf')
    deaths.push(wolfTarget)
  }
  const poisonTarget = night.poisonTarget != null ? game.players[night.poisonTarget] : null
  if (poisonTarget && poisonTarget.alive) {
    markDead(game, poisonTarget, 'poison')
    deaths.push(poisonTarget)
  }
  if (night.wolfTarget != null) game.lastKilledId = night.wolfTarget
  game.phase = 'dawn'
  if (!deaths.length) {
    emit(game, 'dawn', '天亮了。门一扇扇打开，昨夜没有人死去。', { tone: 'good', data: { deaths: [] } })
  } else {
    const names = deaths.map((p) => `${p.seat}号${p.name}`).join('、')
    emit(game, 'dawn', `天亮了。昨夜，${names}没有再醒来。`, {
      tone: 'bad',
      data: { deaths: deaths.map((p) => ({ id: p.id, seat: p.seat, name: p.name, role: p.role, roleName: ROLES[p.role].name, cause: p.deathCause })) },
    })
  }
  // 猎人被狼刀可以开枪（毒杀不可）
  const hunter = deaths.find((p) => p.role === 'hunter' && p.deathCause === 'wolf')
  if (hunter) maybeHunter(game, hunter, 'wolf')
  const win = checkWin(game)
  if (win) { finish(game, win); return true }
  return true
}

async function dawnTick(game) {
  if (game.hunterTrigger) {
    const hunter = game.players[game.hunterTrigger.hunterId]
    if (hunter?.alive) { game.hunterTrigger = null }
    else if (hunter?.isHuman) {
      setPending(game, 'hunter_shot', '你的枪还在。要带走谁？', { allowedTargets: game.players.filter((p) => p.alive && p.id !== hunter.id).map((p) => p.id) })
      emit(game, 'hunter_prompt', '你倒下之前，手还按着枪。', { privateFor: hunter.id, tone: 'secret' })
      return true
    } else {
      const targetId = chooseHunterShot(game, hunter)
      if (targetId != null) {
        const target = game.players[targetId]
        markDead(game, target, 'hunter')
        hunter.hunterShotUsed = true
        emit(game, 'hunter_shot', `猎人${hunter.seat}号${hunter.name}在倒下前开了一枪，带走了${target.seat}号${target.name}（${ROLES[target.role].name}）。`, { tone: 'bad', actorId: hunter.id, targetId, data: { role: target.role } })
        const win = checkWin(game)
        if (win) { finish(game, win); return true }
      }
      game.hunterTrigger = null
      return false
    }
  }
  game.phase = 'discussion'
  game.speakerQueue = game.players.filter((p) => p.alive).sort((a, b) => a.seat - b.seat).map((p) => p.id)
  // 从死亡座次的下一位开始，让每天的发言顺序略有变化
  const alive = game.speakerQueue
  if (alive.length) {
    const start = (game.day * 2) % alive.length
    game.speakerQueue = [...alive.slice(start), ...alive.slice(0, start)]
  }
  game.speakerIndex = 0
  emit(game, 'day_opens', `第${game.day}天。活着的${alive.length}人重新围桌坐下，灯芯被挑亮了一点。`, {
    data: { alive: game.players.filter((p) => p.alive).map((p) => ({ id: p.id, seat: p.seat, name: p.name })) },
  })
  return false
}

function recordSpeech(game, player, speech, source) {
  const entry = {
    playerId: player.id,
    day: game.day,
    text: speech.speech,
    accuse: speech.accuse ?? null,
    trust: speech.trust ?? null,
    claim: speech.claim || 'none',
    emotion: speech.emotion || 'calm',
    nlp: speech.nlp,
    source: source || speech.source || 'unknown',
  }
  game.speeches.push(entry)
  if (entry.claim !== 'none') game.claims[player.id] = entry.claim
  if (entry.accuse != null) game.publicAccusations[entry.accuse] = (game.publicAccusations[entry.accuse] || 0) + 1
  applySpeechToMinds(game, entry)
  emit(game, 'speech', entry.text, {
    actorId: player.id,
    targetId: entry.accuse,
    data: {
      speech: entry.text,
      accuse: entry.accuse,
      trust: entry.trust,
      claim: entry.claim,
      emotion: entry.emotion,
      voice: player.voice,
      localVoice: player.localVoice,
      vitsModel: player.vitsModel,
      vitsSid: player.vitsSid,
      qwenVoice: player.qwenVoice,
      rate: player.rate,
      pitch: player.pitch,
      day: game.day,
      source,
      nlpLabels: entry.nlp?.labels || [],
    },
  })
  return entry
}

async function discussionTick(game) {
  if (!game.speakerQueue || game.speakerIndex >= game.speakerQueue.length) {
    game.phase = 'voting'
    game.votes = {}
    game.pending = null
    snapshotSuspicion(game)
    emit(game, 'vote_start', `发言结束。桌上只剩${game.players.filter((p) => p.alive).length}只碗、几截烧短的灯芯，和每个人心里那票。`, { tone: 'tense' })
    if (game.players[game.humanId].alive) {
      setPending(game, 'vote', '投出你的一票。')
      return true
    }
    return false
  }
  const player = game.players[game.speakerQueue[game.speakerIndex]]
  if (!player.alive) { game.speakerIndex++; return false }
  if (player.isHuman) {
    setPending(game, 'speech', '轮到你说话。')
    emit(game, 'your_turn', `轮到你发言了。${pick(ATMOSPHERE)}`, { privateFor: player.id, tone: 'secret' })
    return true
  }
  const speech = await generateAiSpeech(game, player)
  recordSpeech(game, player, speech, speech.source)
  game.speakerIndex++
  return true
}

async function votingTick(game) {
  if (!game.votes || Object.keys(game.votes).length === 0) {
    // 人类如果还活着，先等待人类投票；已投则继续。
    const human = game.players[game.humanId]
    if (human.alive && game.votes[human.id] == null) {
      setPending(game, 'vote', '投出你的一票。')
      return true
    }
  }
  const alive = game.players.filter((p) => p.alive)
  for (const p of alive) {
    if (p.isHuman) continue
    if (game.votes[p.id] == null) game.votes[p.id] = chooseVote(game, p)
  }
  // 人类已死时不会出现在 pending，但也不能投票
  const voteList = Object.entries(game.votes)
    .filter(([id]) => game.players[+id]?.alive)
    .map(([id, target]) => ({ voter: +id, target }))
  const tally = {}
  for (const v of voteList) if (v.target != null) tally[v.target] = (tally[v.target] || 0) + 1
  const ranked = Object.entries(tally).map(([id, n]) => ({ id: +id, n })).sort((a, b) => b.n - a.n)
  const max = ranked[0]?.n || 0
  const top = ranked.filter((r) => r.n === max)
  game.voteHistory.push(voteList.map((v) => ({ ...v, day: game.day })))
  const votePublic = voteList.map((v) => ({
    voter: game.players[v.voter].seat,
    voterName: game.players[v.voter].name,
    target: v.target != null ? game.players[v.target].seat : null,
    targetName: v.target != null ? game.players[v.target].name : null,
  }))
  if (!top.length) {
    emit(game, 'vote_result', '没有人投出有效票。', { data: { votes: votePublic, tally: {} } })
    game.phase = 'result'
    return true
  }
  if (top.length > 1) {
    const names = top.map((x) => `${game.players[x.id].seat}号${game.players[x.id].name}`).join('、')
    emit(game, 'vote_result', `平票：${names}。没有人被放逐。`, { tone: 'tense', data: { votes: votePublic, tally: Object.fromEntries(ranked.map((r) => [game.players[r.id].seat, r.n])), tie: true } })
    game.phase = 'result'
    snapshotSuspicion(game)
    return true
  }
  const exiled = game.players[top[0].id]
  markDead(game, exiled, 'exile')
  emit(game, 'vote_result', `票数落定。${exiled.seat}号${exiled.name}被放逐，身份是${ROLES[exiled.role].name}。`, {
    tone: exiled.role === 'werewolf' ? 'good' : 'bad',
    data: {
      votes: votePublic,
      tally: Object.fromEntries(ranked.map((r) => [game.players[r.id].seat, r.n])),
      exiled: { id: exiled.id, seat: exiled.seat, name: exiled.name, role: exiled.role, roleName: ROLES[exiled.role].name },
    },
  })
  publicRoleUpdate(game, exiled)
  if (maybeHunter(game, exiled, 'exile')) {
    // 下一拍处理猎人
  } else if (exiled.role === 'hunter') {
    exiled.hunterShotUsed = true
  }
  game.phase = 'result'
  snapshotSuspicion(game)
  const win = checkWin(game)
  if (win) { finish(game, win); return true }
  return true
}

async function resultTick(game) {
  if (game.hunterTrigger) {
    const hunter = game.players[game.hunterTrigger.hunterId]
    if (hunter?.isHuman && !hunter.alive) {
      setPending(game, 'hunter_shot', '你的枪还在。要带走谁？', { allowedTargets: game.players.filter((p) => p.alive && p.id !== hunter.id).map((p) => p.id) })
      emit(game, 'hunter_prompt', '你倒下之前，手还按着枪。', { privateFor: hunter.id, tone: 'secret' })
      return true
    }
    if (hunter && !hunter.isHuman) {
      const targetId = chooseHunterShot(game, hunter)
      if (targetId != null) {
        const target = game.players[targetId]
        markDead(game, target, 'hunter')
        hunter.hunterShotUsed = true
        emit(game, 'hunter_shot', `猎人${hunter.seat}号${hunter.name}倒下前开了一枪，带走了${target.seat}号${target.name}（${ROLES[target.role].name}）。`, {
          tone: 'bad', actorId: hunter.id, targetId, data: { role: target.role },
        })
      }
      game.hunterTrigger = null
      const win = checkWin(game)
      if (win) { finish(game, win); return true }
      return false
    }
    game.hunterTrigger = null
  }
  const win = checkWin(game)
  if (win) { finish(game, win); return true }
  game.day += 1
  game.phase = 'night'
  game.night = { step: 'wolves', wolfTarget: null, poisonTarget: null, witchSaved: false }
  game.votes = {}
  game.speakerQueue = null
  game.speakerIndex = 0
  emit(game, 'night_falls', `第${game.day}夜。雾从河面漫上来，桌上的灯又被吹暗了一寸。`, { tone: 'night' })
  return true
}

/**
 * 每次调用推进一个“节拍”：可能处理 AI 行动，生成一段 AI 发言，
 * 或停在人类需要操作的 pending 上。这样前端可以边听边推进。
 */
export async function advance(game) {
  let stop = false
  let guard = 0
  while (!stop && guard++ < 18) {
    if (game.status === 'over' || game.pending) break
    try {
      switch (game.phase) {
        case 'night': stop = await nightTick(game); break
        case 'dawn': stop = await dawnTick(game); break
        case 'discussion': stop = await discussionTick(game); break
        case 'voting': stop = await votingTick(game); break
        case 'result': stop = await resultTick(game); break
        case 'role': stop = true; break
        default: stop = true
      }
    } catch (e) {
      console.error('[engine] advance error', e)
      emit(game, 'system_error', '更夫敲错了更。这一拍没有走完，可以继续。', { tone: 'bad', data: { message: e.message } })
      stop = true
    }
    if (game.status === 'over') break
  }
  return { state: publicState(game), events: [] }
}

function validTarget(game, id, pool) {
  return pool.some((p) => p.id === id)
}

function takeHumanAction(game, action) {
  const human = game.players[game.humanId]
  if (game.pending && action.type === 'advance') {
    throw new Error('需要先完成当前选择')
  }
  if (!game.pending) {
    if (action.type === 'begin') {
      if (game.phase !== 'role') throw new Error('游戏已经开始')
      game.day = 1
      game.phase = 'night'
      game.night = { step: 'wolves', wolfTarget: null, poisonTarget: null, witchSaved: false }
      emit(game, 'night_falls', '第1夜。你吹灭桌上的灯，听见村口那口钟被人敲了一下。', { tone: 'night' })
      return
    }
    if (action.type === 'advance') return
    throw new Error('当前没有需要你做的选择')
  }
  const p = game.pending
  if (action.type !== p.type) throw new Error(`当前需要：${p.type}`)
  if (p.type === 'night_kill') {
    const allowed = game.players.filter((x) => x.alive && x.role !== 'werewolf').map((x) => x.id)
    if (!validTarget(game, action.targetId, allowed.map((id) => game.players[id]))) throw new Error('不能选择这个目标')
    game.night.wolfTarget = action.targetId
    game.night.step = 'seer'
    emit(game, 'wolf_choice', `你与狼队选中了${game.players[action.targetId].seat}号${game.players[action.targetId].name}。`, { privateFor: human.id, tone: 'secret' })
  } else if (p.type === 'seer_check') {
    const allowed = game.players.filter((x) => x.alive && x.id !== human.id && !human.seerChecks.some((c) => c.targetId === x.id)).map((x) => x.id)
    if (!allowed.includes(action.targetId)) throw new Error('不能查验这个目标')
    const target = game.players[action.targetId]
    const result = target.role === 'werewolf' ? 'wolf' : 'good'
    human.seerChecks.push({ day: game.day, targetId: action.targetId, result })
    emit(game, 'seer_result', `${target.seat}号${target.name}的身份是：${result === 'wolf' ? '狼人' : '好人'}。`, {
      privateFor: human.id, tone: result === 'wolf' ? 'bad' : 'good',
      data: { targetId: action.targetId, result },
    })
    game.night.step = 'witch'
  } else if (p.type === 'witch') {
    if (action.save && !p.canSave) throw new Error('解药已用或今夜无人可救')
    if (action.poisonId != null) {
      if (!p.canPoison) throw new Error('毒药已用完')
      const allowed = game.players.filter((x) => x.alive && x.id !== human.id).map((x) => x.id)
      if (!allowed.includes(action.poisonId)) throw new Error('不能毒这个目标')
      game.night.poisonTarget = action.poisonId
      human.witchPoisonUsed = true
    }
    if (action.save && p.canSave) { game.night.witchSaved = true; human.witchSaveUsed = true }
    game.night.witchSaved = !!action.save
    game.night.step = 'resolve'
    emit(game, 'witch_choice', action.save ? '你把解药倒进了灯下的碗里。' : action.poisonId != null ? '你把毒粉弹进了袖口。' : '你收起药瓶，决定再等一夜。', { privateFor: human.id, tone: 'secret' })
  } else if (p.type === 'hunter_shot') {
    if (action.targetId != null) {
      const allowed = game.players.filter((x) => x.alive && x.id !== human.id).map((x) => x.id)
      if (!allowed.includes(action.targetId)) throw new Error('不能选择这个目标')
      const target = game.players[action.targetId]
      markDead(game, target, 'hunter')
      human.hunterShotUsed = true
      emit(game, 'hunter_shot', `你倒下前开了一枪，带走了${target.seat}号${target.name}（${ROLES[target.role].name}）。`, { tone: 'bad', actorId: human.id, targetId, data: { role: target.role } })
    } else {
      human.hunterShotUsed = true
      emit(game, 'hunter_shot', '你放下了枪。', { actorId: human.id })
    }
    game.hunterTrigger = null
    game.phase = game.phase === 'result' ? 'result' : 'dawn'
  } else if (p.type === 'speech') {
    const text = String(action.text || '').trim().slice(0, 240)
    if (text.length < 2) throw new Error('请说点什么，或直接过麦')
    const nlp = analyzeSpeech(text, { players: game.players, recentSpeeches: game.speeches.slice(-8).map((s) => s.text) })
    const claim = nlp.claims[0] || 'none'
    const accuse = nlp.accuses[0] ?? null
    const trust = nlp.trusts[0] ?? null
    recordSpeech(game, human, { speech: text, accuse, trust, claim, emotion: nlp.aggression > 0.5 ? 'tense' : 'calm', nlp }, 'human')
    game.speakerIndex++
  } else if (p.type === 'vote') {
    const allowed = game.players.filter((x) => x.alive && x.id !== human.id).map((x) => x.id)
    if (!allowed.includes(action.targetId)) throw new Error('不能投这个目标')
    game.votes[human.id] = action.targetId
    emit(game, 'human_vote', `你把票投给了${game.players[action.targetId].seat}号${game.players[action.targetId].name}。`, { privateFor: human.id, tone: 'tense' })
  }
  game.pending = null
  const win = checkWin(game)
  if (win && !game.status.includes?.('over')) { /* 由 advance 处理 */ }
  if (win) {
    // 放逐后立即结束；猎人不处理，避免已结束还开枪
    finish(game, win)
  }
}

export async function submitAction(game, action) {
  if (game.status === 'over') return { state: publicState(game), events: [] }
  takeHumanAction(game, action)
  if (game.status !== 'over') await advance(game)
  return { state: publicState(game), events: [] }
}

export async function autoAdvance(game) {
  if (game.status !== 'over' && !game.pending) await advance(game)
  return { state: publicState(game), events: [] }
}

function buildSummary(game) {
  const human = game.players[game.humanId]
  const speechRecords = game.players.map((p) => {
    const speeches = game.speeches.filter((s) => s.playerId === p.id)
    const nlp = summarizeNlp(speeches)
    return {
      id: p.id,
      seat: p.seat,
      name: p.name,
      role: p.role,
      roleName: ROLES[p.role].name,
      alive: p.alive,
      isHuman: p.isHuman,
      speechCount: speeches.length,
      nlp,
      claim: game.claims[p.id] || 'none',
      deathCause: p.deathCause,
      deathDay: p.deathDay,
    }
  })
  const humanVotes = game.voteHistory.flat().filter((v) => v.voter === game.humanId)
  const correctVotes = humanVotes.filter((v) => game.players[v.target]?.role === 'werewolf').length
  const allNlp = summarizeNlp(game.speeches)
  const highlights = []
  for (const e of game.events) {
    if (e.type === 'vote_result' && e.data?.exiled?.role === 'werewolf') highlights.push(`第${e.day}天，${e.data.exiled.seat}号${e.data.exiled.name}被放逐，翻牌为狼人。`)
    if (e.type === 'hunter_shot' && e.data?.role === 'werewolf') highlights.push(`第${e.day}天，猎人开枪带走了一只狼。`)
    if (e.type === 'dawn' && e.data?.deaths?.some((d) => d.role === 'seer')) highlights.push(`第${e.day}天，预言家倒在了夜里。`)
  }
  if (!highlights.length) highlights.push('这一局没有留下决定性的枪声，胜负藏在每一张票里。')
  return {
    winner: game.winner,
    endReason: game.endReason,
    human: {
      role: human.role,
      roleName: ROLES[human.role].name,
      won: (human.role === 'werewolf' ? 'wolf' : 'good') === game.winner,
      alive: human.alive,
      votes: humanVotes.length,
      correctVotes,
    },
    days: game.day,
    speechCount: game.speeches.length,
    nlp: allNlp,
    players: speechRecords,
    suspicionTimeline: game.suspicionSnapshots,
    minds: mindSnapshot(game),
    highlights: highlights.slice(0, 4),
    claims: Object.fromEntries(Object.entries(game.claims).map(([id, role]) => [game.players[+id]?.name, role])),
  }
}
