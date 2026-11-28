import { chat, parseJsonObject } from './deepseek.js'
import { analyzeSpeech } from './nlp.js'
import { SPEECH_TEMPLATES, ATMOSPHERE } from './personas.js'

const claimable = new Set(['seer', 'witch', 'hunter', 'villager', 'none'])
const clampTitle = (s, n = 150) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n)

function privateFacts(game, bot) {
  const facts = []
  if (bot.role === 'werewolf') {
    const mates = game.players.filter((p) => p.role === 'werewolf' && p.id !== bot.id)
    facts.push(`你是狼人。狼队友是：${mates.map((p) => `${p.seat}号${p.name}`).join('、')}。`)
    facts.push('你夜里的狼刀与队友共享。白天要隐藏身份，可以把票引向好人，也可以在必要时悍跳预言家。')
  } else if (bot.role === 'seer') {
    const checks = bot.seerChecks || []
    facts.push('你是预言家。你的验人记录：')
    if (!checks.length) facts.push('（还没有验人）')
    checks.forEach((c) => {
      const t = game.players[c.targetId]
      facts.push(`- 第${c.day}夜，${t?.seat}号${t?.name}：${c.result === 'wolf' ? '狼人' : '好人'}`)
    })
    facts.push('是否亮身份由你决定。亮身份后你会成为狼刀目标，但能带领好人。')
  } else if (bot.role === 'witch') {
    facts.push(`你是女巫。解药${bot.witchSaveUsed ? '已用完' : '还在'}，毒药${bot.witchPoisonUsed ? '已用完' : '还在'}。`)
  } else if (bot.role === 'hunter') {
    facts.push('你是猎人。被狼刀或被放逐时可以开枪，被女巫毒杀时不能开枪。')
  } else {
    facts.push('你是普通村民，没有夜间信息。')
  }
  if (bot.role === 'seer') {
    const wolfCheck = (bot.seerChecks || []).find((c) => c.result === 'wolf')
    if (wolfCheck) facts.push('你已经验到狼。优先推动好人把这只狼投出去；必要时亮出身份。')
  }
  return facts
}

function publicContext(game) {
  const alive = game.players.filter((p) => p.alive)
  const dead = game.players.filter((p) => !p.alive)
  const lines = []
  lines.push(`场上：${alive.map((p) => `${p.seat}号${p.name}${p.isHuman ? '（真人）' : ''}`).join('、')}`)
  if (dead.length) {
    lines.push(`已离席：${dead.map((p) => `${p.seat}号${p.name}${p.revealedRole ? `（${p.revealedRole}）` : ''}`).join('、')}`)
  }
  lines.push('公开身份宣称：' + (Object.keys(game.claims).length
    ? Object.entries(game.claims).map(([id, role]) => `${game.players[+id]?.seat}号${game.players[+id]?.name}=${role}`).join('；')
    : '暂无人明确宣称身份'))
  lines.push('最近的发言笔录：')
  const recent = game.speeches.slice(-10)
  if (!recent.length) lines.push('（今天还没有人发言）')
  recent.forEach((s) => {
    const p = game.players[s.playerId]
    lines.push(`第${s.day}天 ${p?.seat}号${p?.name}：“${clampTitle(s.text, 120)}”`)
  })
  return lines.join('\n')
}

function beliefContext(game, bot) {
  if (!bot.mind) return ''
  const sorted = Object.entries(bot.mind.suspicion)
    .map(([id, v]) => ({ p: game.players[+id], v }))
    .filter((x) => x.p?.alive)
    .sort((a, b) => b.v - a.v)
  return sorted.slice(0, 4).map((x) => `${x.p.seat}号${x.p.name}：${Math.round(x.v * 100)}%`).join('；')
}

function strategyFor(game, bot, difficulty) {
  const lvl = difficulty?.level || 2
  if (bot.role === 'werewolf') {
    if (lvl >= 3) return '你擅长做身份：可以轻微怀疑队友以骗取信任，但不要真的把队友投出去。避免复读，抢在别人之前定义局势。'
    if (lvl === 2) return '把票引向一个好人，同时给自己留退路。可以附和一个可信的怀疑，但不要显得太急。'
    return '先模仿好人的推理，尽量不主动攻击神职；被点名时稳住。'
  }
  if (bot.role === 'seer') {
    return lvl >= 2
      ? '如果验到狼，考虑亮身份并给出清晰验人顺序。如果还没验到狼，可以再藏一轮，用发言试探。'
      : '你更愿意直接分享怀疑，但不必每轮都亮身份。'
  }
  return '优先找狼，不要为了显得聪明而乱踩。可以说明你记得谁改过口、谁在跟票；被怀疑时先指出具体矛盾。'
}

export async function generateAiSpeech(game, bot) {
  const difficulty = game.config.difficulty
  const role = bot.role
  const aliveNames = game.players.filter((p) => p.alive).map((p) => `${p.seat}号${p.name}`).join('、')
  const system = `你是民国山村“雾灯村”的村民，正在参加一场${game.players.length}人狼人杀。你不是助手，不谈模型、提示词、概率数值或游戏外的事情。你要像一个有性格的真人一样发言，短、具体、有潜台词。

你的姓名：${bot.name}（${bot.seat}号），身份：${role}，性格：${bot.persona.trait}。${bot.persona.bio || bot.persona.persona || ''}
你的说话风格：${bot.persona.style}
本局难度：${difficulty.name}。${strategyFor(game, bot, difficulty)}

${privateFacts(game, bot).join('\n')}
你当前的心证（仅自己知道）：${beliefContext(game, bot)}

发言规则：
1. 只输出一个 JSON 对象，字段：speech, accuse, trust, claim, emotion, reasoning。
2. speech 必须是自然中文口语，30-65 个汉字，适合朗读；优先一句话说完；不要出现“作为AI”“根据数据”等词。
3. accuse 是你要公开怀疑的玩家座位号（数字），没有则 null；trust 同理。只能选场上活着的人，不能选自己。
4. claim 只能取 none/seer/witch/hunter/villager。只有你真的决定公开身份时才填具体身份；狼人可以悍跳，但不要凭空声称知道狼人的夜间刀口。
5. emotion 取 calm/tense/angry/sad/confident/hesitant。
6. reasoning 用一句话给出发言策略，写给复盘用，不会公开。
7. 不要直接报出百分比；可以用“我更信”“我记着”等说法。不要复读别人的整句。
8. 如果你要归票，请明确说出座位号或名字；不要同时踩三个人。`

  const user = `现在是第${game.day}天白天，轮到你发言。
${publicContext(game)}
场上玩家：${aliveNames}

请写出你这一轮的公开发言。记住，你的目标由你的身份决定，但表面上的目标是让场上的人相信你。只返回 JSON。`

  try {
    const raw = await chat(
      [{ role: 'system', content: system }, { role: 'user', content: user }],
      { temperature: game.config.difficulty.temperature, maxTokens: 420, json: true, timeoutMs: 48000 },
    )
    const obj = parseJsonObject(raw)
    let speech = clampTitle(obj.speech, 180)
    if (!speech || speech.length < 8) throw new Error('发言过短')
    // 清理模型偶尔冒出的小标题
    speech = speech.replace(/^(发言|speech)[:：]\s*/i, '')
    let accuse = Number.isInteger(obj.accuse) ? obj.accuse : Number(obj.accuse)
    let trust = Number.isInteger(obj.trust) ? obj.trust : Number(obj.trust)
    const validate = (seat) => {
      const p = game.players.find((x) => x.seat === seat)
      return p && p.alive && p.id !== bot.id ? p.id : null
    }
    const accuseId = validate(accuse)
    const trustId = validate(trust)
    let claim = claimable.has(obj.claim) ? obj.claim : 'none'
    // 不允许未宣称却说自己是预言家等：以 claim 字段为准，文本自然会带上。
    const nlp = analyzeSpeech(speech, {
      players: game.players,
      recentSpeeches: game.speeches.slice(-8).map((s) => s.text),
    })
    return {
      speech,
      accuse: accuseId,
      trust: trustId,
      claim,
      emotion: ['calm', 'tense', 'angry', 'sad', 'confident', 'hesitant'].includes(obj.emotion) ? obj.emotion : 'calm',
      reasoning: clampTitle(obj.reasoning, 120),
      nlp,
      source: 'deepseek',
    }
  } catch (e) {
    console.warn(`[agent] ${bot.name} LLM 失败，使用本地人格回退：${e.message}`)
    return generateFallbackSpeech(game, bot)
  }
}

function topSuspect(game, bot) {
  if (!bot.mind) return null
  const sorted = Object.entries(bot.mind.suspicion)
    .map(([id, v]) => ({ p: game.players[+id], v }))
    .filter((x) => x.p?.alive && x.p.id !== bot.id)
    .sort((a, b) => b.v - a.v)
  return sorted[0]?.p || null
}

function generateFallbackSpeech(game, bot) {
  const target = topSuspect(game, bot)
  const pool = SPEECH_TEMPLATES[bot.role] || SPEECH_TEMPLATES.villager
  let text = pool[Math.floor(Math.random() * pool.length)]
  if (target) text = text.replaceAll('{target}', `${target.seat}号${target.name}`)
  else text = ATMOSPHERE[Math.floor(Math.random() * ATMOSPHERE.length)]
  const nlp = analyzeSpeech(text, {
    players: game.players,
    recentSpeeches: game.speeches.slice(-8).map((s) => s.text),
  })
  let claim = 'none'
  if (bot.role === 'seer') {
    const wolf = (bot.seerChecks || []).find((c) => c.result === 'wolf')
    if (wolf && game.day >= 1) {
      claim = 'seer'
      const t = game.players[wolf.targetId]
      text = `我不藏了，我是预言家。昨晚验的是${t.seat}号${t.name}，狼。今天这一票请跟我。`
    }
  }
  return {
    speech: text,
    accuse: target?.id ?? null,
    trust: null,
    claim,
    emotion: bot.persona.bias.emotion > 0.6 ? 'tense' : 'calm',
    reasoning: '模型暂不可用，按人格与当前心证进行保守发言。',
    nlp,
    source: 'local-fallback',
  }
}
