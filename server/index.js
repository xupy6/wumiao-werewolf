import 'dotenv/config'
import express from 'express'
import path from 'node:path'
import { existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createGame, submitAction, autoAdvance, publicState, getVisibleEvents } from './engine.js'
import { requestMeta, isConfigured } from './deepseek.js'
import { synthesize, ttsAvailable, providerInfo, warmupTts } from './tts.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const PORT = Number(process.env.PORT || 4173)
const HOST = process.env.HOST || '127.0.0.1'
const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '64kb' }))
app.use('/audio', express.static(path.resolve(ROOT, '.cache/tts'), { maxAge: '7d', immutable: true }))
app.use(express.static(path.resolve(ROOT, 'dist'), { maxAge: '1h', index: false }))

const games = new Map()
const queues = new Map()
const MAX_GAMES = 80

function withLock(gameId, fn) {
  const prev = queues.get(gameId) || Promise.resolve()
  const next = prev.then(fn, fn)
  queues.set(gameId, next.catch(() => {}))
  return next
}

function eventsSince(game, since) {
  return getVisibleEvents(game, Number(since) || 0)
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    name: '雾灯村 · 狼人杀',
    version: '1.0.1',
    deepseek: requestMeta(),
    tts: providerInfo(),
    asr: 'browser-web-speech',
    time: new Date().toISOString(),
  })
})

app.post('/api/games', (req, res) => {
  try {
    if (games.size >= MAX_GAMES) {
      const oldest = [...games.entries()].sort((a, b) => a[1].createdAt - b[1].createdAt)[0]
      if (oldest) games.delete(oldest[0])
    }
    const game = createGame({
      difficulty: req.body?.difficulty,
      preferredRole: req.body?.preferredRole,
      playerName: req.body?.playerName,
      playerCount: req.body?.playerCount,
    })
    games.set(game.id, game)
    res.json({ state: publicState(game), events: eventsSince(game, 0) })
  } catch (e) {
    console.error('[api] create game', e)
    res.status(500).json({ error: '开局失败，请再试一次。' })
  }
})

app.get('/api/games/:id', (req, res) => {
  const game = games.get(req.params.id)
  if (!game) return res.status(404).json({ error: '这局已经散场了。' })
  res.json({ state: publicState(game), events: eventsSince(game, req.query.since) })
})

app.post('/api/games/:id/advance', (req, res) => {
  const game = games.get(req.params.id)
  if (!game) return res.status(404).json({ error: '这局已经散场了。' })
  withLock(game.id, async () => {
    await autoAdvance(game)
    res.json({ state: publicState(game), events: eventsSince(game, req.body?.since) })
  }).catch((e) => {
    console.error('[api] advance', e)
    if (!res.headersSent) res.status(500).json({ error: '这一拍没走完，可以重试。' })
  })
})

app.post('/api/games/:id/action', (req, res) => {
  const game = games.get(req.params.id)
  if (!game) return res.status(404).json({ error: '这局已经散场了。' })
  withLock(game.id, async () => {
    try {
      await submitAction(game, req.body || {})
      res.json({ state: publicState(game), events: eventsSince(game, req.body?.since) })
    } catch (e) {
      res.status(400).json({ error: e.message || '这个操作没有生效。' })
    }
  }).catch((e) => {
    console.error('[api] action', e)
    if (!res.headersSent) res.status(500).json({ error: '这一拍没走完，可以重试。' })
  })
})

app.post('/api/tts', async (req, res) => {
  try {
    const { text, voice, vitsModel, vitsSid, rate, pitch } = req.body || {}
    if (!text || String(text).length > 220) return res.status(400).json({ error: '语音文本为空或过长。' })
    const result = await synthesize({ text, voice, vitsModel, vitsSid, rate, pitch })
    res.json({ url: result.url, cached: result.cached, engine: result.provider, model: result.model, seconds: result.seconds, sampleRate: result.sampleRate })
  } catch (e) {
    console.error('[api] tts', e.message)
    res.status(503).json({ error: '语音合成暂不可用，请使用阅读模式。' })
  }
})

app.get('/api/config', (_req, res) => {
  res.json({
    deepseekConfigured: isConfigured(),
    model: requestMeta().model,
    tts: providerInfo(),
    asr: typeof globalThis !== 'undefined',
  })
})

// SPA fallback
app.use((req, res, next) => {
  if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/audio')) return next()
  const indexFile = path.resolve(ROOT, 'dist/index.html')
  if (!existsSync(indexFile)) return res.status(503).type('text/plain').send('界面还没有构建。请先运行 npm run build。')
  res.sendFile(indexFile)
})

// cleanup old games
setInterval(() => {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000
  for (const [id, game] of games) if (game.createdAt < cutoff) games.delete(id)
}, 60 * 60 * 1000).unref?.()

app.listen(PORT, HOST, () => {
  console.log(`雾灯村 · 狼人杀服务运行在 http://${HOST === '0.0.0.0' ? '127.0.0.1' : HOST}:${PORT}`)
  if (!isConfigured()) console.warn('⚠️ 未配置 DEEPSEEK_API_KEY，AI 玩家会使用本地人格回退。')
  if (!ttsAvailable()) console.warn('⚠️ 语音模型不可用，前端会回退到浏览器朗读。')
  // 预热 VITS，避免第一句台词多等一个模型加载时间。
  setTimeout(() => { warmupTts().then((ok) => { if (ok) console.log('VITS 本地语音已预热') }) }, 600)
})
