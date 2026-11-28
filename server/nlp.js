/**
 * 轻量中文语用分析器。
 * 不宣称“测谎”。它提取可解释的语言信号，作为 AI 村民更新心证的输入，
 * 也用于终局复盘中的发言侧写。
 */
const LEX = {
  hedge: ['可能', '也许', '或许', '大概', '好像', '感觉', '应该', '估计', '不太确定', '说不好', '似乎', '我猜'],
  accuse: ['狼', '狼人', '可疑', '有问题', '投', '出他', '出她', '悍跳', '心虚', '解释不清', '对不上', '带节奏', '可疑', '不做好'],
  evidence: ['因为', '所以', '票型', '投票', '昨晚', '第一轮', '第二轮', '顺序', '矛盾', '逻辑', '验', '查', '记着', '时间线', '前后', '原话'],
  defense: ['我是好人', '不是狼', '信我', '冤枉', '底牌', '村民', '我没有', '别投我', '真的是', '可以查我'],
  pressure: ['你说', '回答', '解释', '别绕', '给个', '凭什么', '说清楚', '现在就', '到底'],
  emotionNeg: ['急', '怕', '恨', '蠢', '恶心', '闭嘴', '滚', '疯了', '阴', '毒'],
  emotionPos: ['放心', '相信', '谢', '辛苦', '稳', '安心', '一起'],
  authority: ['我吃的盐', '我早就', '听我的', '肯定', '一定', '绝对', '不可能'],
  claimPatterns: [
    { role: 'seer', re: /(我是|我拿|我的?底牌是|我这张是).{0,4}(预言家|预言)/ },
    { role: 'witch', re: /(我是|我拿|我的?底牌是).{0,4}(女巫|药师)/ },
    { role: 'hunter', re: /(我是|我拿|我的?底牌是).{0,4}(猎人|猎户)/ },
    { role: 'villager', re: /(我是|我只是|我拿).{0,4}(村民|平民|好人)/ },
  ],
}

const STOP = new Set('的了是在和就都而及与着或一个没有我们你们他们这那什么怎么不是'.split(''))
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x))
const countHits = (text, words) => words.reduce((n, w) => n + (text.includes(w) ? 1 : 0), 0)
const ratio = (n, len, scale = 24) => clamp(n / Math.max(1, len / scale))

function bigrams(text) {
  const clean = text.replace(/[^\u4e00-\u9fa5a-zA-Z0-9]/g, '')
  const set = new Set()
  for (let i = 0; i < clean.length - 1; i++) {
    const bg = clean.slice(i, i + 2)
    if (!STOP.has(bg[0]) && !STOP.has(bg[1])) set.add(bg)
  }
  return set
}

function jaccard(a, b) {
  if (!a.size || !b.size) return 0
  let inter = 0
  for (const x of a) if (b.has(x)) inter++
  return inter / (a.size + b.size - inter)
}

export function extractMentions(text, players = []) {
  const hits = []
  for (const p of players) {
    const idx = text.indexOf(p.name)
    if (idx >= 0) {
      const around = text.slice(Math.max(0, idx - 9), idx + p.name.length + 12)
      const hostile = /(狼|可疑|投|出|怀疑|有问题|不对|带节奏|心虚)/.test(around)
      const friendly = /(信|好人|保|跟|站|不像狼)/.test(around)
      hits.push({ id: p.id, seat: p.seat, name: p.name, hostile, friendly })
    }
  }
  return hits
}

/**
 * @param {string} text
 * @param {{ players?: Array, recentSpeeches?: string[] }} ctx
 */
export function analyzeSpeech(text, ctx = {}) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  const len = clean.length
  const players = ctx.players || []
  const sentences = clean.split(/[。！？!?；;\n]+/).filter(Boolean)
  const hedgeN = countHits(clean, LEX.hedge)
  const accuseN = countHits(clean, LEX.accuse)
  const evidenceN = countHits(clean, LEX.evidence)
  const defenseN = countHits(clean, LEX.defense)
  const pressureN = countHits(clean, LEX.pressure)
  const negN = countHits(clean, LEX.emotionNeg)
  const posN = countHits(clean, LEX.emotionPos)
  const authorityN = countHits(clean, LEX.authority)
  const claims = LEX.claimPatterns.filter((c) => c.re.test(clean)).map((c) => c.role)
  const mentions = extractMentions(clean, players)
  const accuses = mentions.filter((m) => m.hostile && !m.friendly).map((m) => m.id)
  const trusts = mentions.filter((m) => m.friendly && !m.hostile).map((m) => m.id)

  const hedging = ratio(hedgeN, len, 30)
  const aggression = clamp(ratio(accuseN + pressureN * 0.8, len, 34) + (negN > 0 ? 0.06 : 0))
  const defensiveness = ratio(defenseN, len, 26)
  const evidence = ratio(evidenceN, len, 28)
  const certainty = clamp(ratio(authorityN, len, 24) + (len < 24 ? 0.1 : 0) + 0.2)
  const emotion = clamp(0.35 + (negN + posN) / 5 + (clean.match(/[！!]/g)?.length || 0) * 0.04)
  const echo = ctx.recentSpeeches?.length
    ? Math.max(...ctx.recentSpeeches.map((s) => jaccard(bigrams(clean), bigrams(s))))
    : 0

  // 语用可疑度：含糊、过度自证、缺乏可核验事实、以及高攻击性会抬高分数。
  // 这不是事实判断，只是供智能体参考的弱信号。
  let suspicion = 0.28
  suspicion += hedging * 0.2
  suspicion += defensiveness * 0.18
  suspicion += echo * 0.14
  suspicion += Math.max(0, aggression - 0.5) * 0.2
  suspicion -= evidence * 0.22
  suspicion -= claims.length && evidence > 0.25 ? 0.08 : 0
  suspicion += len < 16 ? 0.1 : 0
  suspicion = clamp(suspicion, 0.05, 0.95)

  const labels = []
  if (evidence > 0.45) labels.push('证据型')
  if (hedging > 0.4) labels.push('留白型')
  if (defensiveness > 0.45) labels.push('自证型')
  if (aggression > 0.55) labels.push('施压型')
  if (echo > 0.34) labels.push('跟随型')
  if (!labels.length) labels.push('观望型')

  return {
    len,
    sentences: sentences.length,
    hedging: +hedging.toFixed(3),
    aggression: +aggression.toFixed(3),
    defensiveness: +defensiveness.toFixed(3),
    evidence: +evidence.toFixed(3),
    certainty: +certainty.toFixed(3),
    emotion: +emotion.toFixed(3),
    echo: +echo.toFixed(3),
    deception: +suspicion.toFixed(3),
    claims: [...new Set(claims)],
    accuses: [...new Set(accuses)],
    trusts: [...new Set(trusts)],
    mentions,
    labels,
  }
}

export function summarizeNlp(records = []) {
  if (!records.length) return null
  const avg = (k) => +(records.reduce((s, r) => s + (r.nlp?.[k] || 0), 0) / records.length).toFixed(3)
  const labelCount = {}
  records.forEach((r) => (r.nlp?.labels || []).forEach((l) => (labelCount[l] = (labelCount[l] || 0) + 1)))
  return {
    count: records.length,
    deception: avg('deception'),
    hedging: avg('hedging'),
    aggression: avg('aggression'),
    evidence: avg('evidence'),
    labels: Object.entries(labelCount).sort((a, b) => b[1] - a[1]).map(([k, n]) => ({ label: k, n })),
  }
}
