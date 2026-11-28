import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, statSync } from 'node:fs'
import path from 'node:path'

const EDGE_BIN = process.env.EDGE_TTS_BIN || '/opt/python/bin/edge-tts'
const PYTHON = process.env.PYTHON_BIN || 'python3'
const WORKER = path.resolve('server/vits_worker.py')
const MODELS = {
  theresa: {
    dir: path.resolve('models/vits-zh-theresa'),
    file: 'theresa.onnx',
  },
  fanchen: {
    dir: path.resolve('models/vits-zh-fanchen'),
    file: 'vits-zh-hf-fanchen-C.onnx',
  },
}
const DIR = path.resolve('.cache/tts')
mkdirSync(DIR, { recursive: true })

const EDGE_VOICES = new Set([
  'zh-CN-XiaoxiaoNeural', 'zh-CN-XiaoyiNeural', 'zh-CN-YunjianNeural',
  'zh-CN-YunxiNeural', 'zh-CN-YunxiaNeural', 'zh-CN-YunyangNeural',
  'zh-CN-liaoning-XiaobeiNeural', 'zh-CN-shaanxi-XiaoniNeural',
])

export function vitsModelAvailable(name) {
  const m = MODELS[name]
  return Boolean(m && existsSync(path.join(m.dir, m.file)) && existsSync(path.join(m.dir, 'lexicon.txt')) && existsSync(path.join(m.dir, 'tokens.txt')))
}
export function vitsAvailable() {
  return existsSync(WORKER) && (vitsModelAvailable('theresa') || vitsModelAvailable('fanchen'))
}
export function edgeAvailable() {
  return existsSync(EDGE_BIN)
}
export function ttsAvailable() {
  return vitsAvailable() || edgeAvailable()
}
export function warmupTts() {
  if (!vitsAvailable()) return Promise.resolve(false)
  return startWorker().then(() => true).catch(() => false)
}

export function providerInfo() {
  const local = vitsAvailable()
  const edge = edgeAvailable()
  const models = Object.keys(MODELS).filter(vitsModelAvailable)
  return {
    available: local || edge,
    engine: local ? 'vits' : edge ? 'edge' : 'none',
    local,
    edge,
    models,
    model: local ? 'VITS 多说话人中文模型（Theresa 22kHz / Fanchen 16kHz）' : null,
  }
}

let worker = null
let workerReady = null
let workerSeq = 0
let stdoutBuffer = ''
const pending = new Map()

function rejectAll(err) {
  for (const [, item] of pending) {
    clearTimeout(item.timer)
    item.reject(err)
  }
  pending.clear()
}

function startWorker() {
  if (worker && workerReady) return workerReady
  if (!vitsAvailable()) return Promise.reject(new Error('本地 VITS 语音模型未安装'))
  workerReady = new Promise((resolve, reject) => {
    let settled = false
    const child = spawn(PYTHON, [WORKER], {
      cwd: path.resolve('.'),
      env: { ...process.env, PYTHONUNBUFFERED: '1' },
      stdio: ['pipe', 'pipe', 'pipe'],
    })
    worker = child
    const bootTimer = setTimeout(() => {
      if (!settled) { settled = true; reject(new Error('本地语音模型加载超时')); try { child.kill('SIGKILL') } catch { /* noop */ } }
    }, 60000)
    const fail = (err) => {
      clearTimeout(bootTimer)
      if (!settled) { settled = true; reject(err) }
      rejectAll(err)
      workerReady = null
      worker = null
    }
    child.on('error', fail)
    child.on('exit', (code) => {
      if (!settled) fail(new Error(`本地语音进程退出（${code}）`))
      else { rejectAll(new Error(`本地语音进程退出（${code}）`)); workerReady = null; worker = null }
    })
    child.stderr.on('data', (chunk) => {
      const line = chunk.toString()
      if (/error|traceback|failed/i.test(line)) console.warn('[vits]', line.slice(0, 400))
    })
    child.stdout.on('data', (chunk) => {
      stdoutBuffer += chunk.toString()
      const lines = stdoutBuffer.split('\n')
      stdoutBuffer = lines.pop() || ''
      for (const line of lines) {
        if (!line.trim()) continue
        let msg
        try { msg = JSON.parse(line) } catch { continue }
        if (msg.ready !== undefined) {
          clearTimeout(bootTimer)
          if (msg.ready) { if (!settled) { settled = true; resolve(msg) } }
          else if (!settled) { settled = true; reject(new Error(msg.error || '模型加载失败')) }
          continue
        }
        const item = pending.get(msg.id)
        if (!item) continue
        clearTimeout(item.timer)
        pending.delete(msg.id)
        if (msg.ok) item.resolve(msg)
        else item.reject(new Error(msg.error || '本地语音合成失败'))
      }
    })
  }).catch((err) => {
    workerReady = null
    throw err
  })
  return workerReady
}

function localRequest(text, model, sid, speed, outFile) {
  return new Promise(async (resolve, reject) => {
    try {
      await startWorker()
      const id = ++workerSeq
      const timer = setTimeout(() => {
        pending.delete(id)
        reject(new Error('本地语音推理超时'))
      }, 90000)
      pending.set(id, { resolve: (msg) => resolve({ ...msg, outFile }), reject, timer })
      worker.stdin.write(JSON.stringify({ id, text, model, sid, speed, out: outFile }) + '\n')
    } catch (e) { reject(e) }
  })
}

function edgeRequest(text, voice, rate, pitch) {
  return new Promise((resolve, reject) => {
    const safeRate = /^[+-]?\d{1,2}%$/.test(rate) ? rate : '0%'
    const safePitch = /^[+-]?\d{1,2}Hz$/.test(pitch) ? pitch : '0Hz'
    const key = createHash('sha256').update(JSON.stringify([text, voice, safeRate, safePitch])).digest('hex').slice(0, 24)
    const file = path.join(DIR, `${key}.mp3`)
    if (existsSync(file) && statSync(file).size > 1000) return resolve({ file, provider: 'edge' })
    const child = spawn(EDGE_BIN, [
      '--voice', voice,
      '--text', text,
      `--rate=${safeRate}`,
      `--pitch=${safePitch}`,
      '--write-media', file,
    ], { stdio: ['ignore', 'ignore', 'pipe'] })
    let err = ''
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('语音合成超时')) }, 40000)
    child.stderr.on('data', (chunk) => { err += chunk.toString() })
    child.on('error', (e) => { clearTimeout(timer); reject(e) })
    child.on('close', (code) => {
      clearTimeout(timer)
      if (code === 0 && existsSync(file)) resolve({ file, provider: 'edge' })
      else reject(new Error(`Edge 语音合成失败（${code}）${err.slice(0, 200)}`))
    })
  })
}

export async function synthesize({ text, voice, vitsModel, vitsSid, rate = '0%', pitch = '0Hz' }) {
  const clean = String(text || '').replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 200)
  if (clean.length < 1) throw new Error('文本为空')
  const speed = Math.max(0.72, Math.min(1.3, 1 + (parseInt(rate, 10) || 0) / 100))
  const model = vitsModel === 'fanchen' && vitsModelAvailable('fanchen') ? 'fanchen'
    : vitsModel === 'theresa' && vitsModelAvailable('theresa') ? 'theresa'
      : vitsModelAvailable('theresa') ? 'theresa' : 'fanchen'
  const sid = Math.max(0, Math.min(2000, Number(vitsSid) || 0))

  if (vitsAvailable() && vitsModelAvailable(model)) {
    const cacheKey = createHash('sha256').update(JSON.stringify(['vits', clean, model, sid, speed])).digest('hex').slice(0, 24)
    const cacheFile = path.join(DIR, `vits-${cacheKey}.wav`)
    if (existsSync(cacheFile) && statSync(cacheFile).size > 1000) {
      return { url: `/audio/${path.basename(cacheFile)}`, provider: 'vits', model, cached: true }
    }
    try {
      const res = await localRequest(clean, model, sid, speed, cacheFile)
      return { url: `/audio/${path.basename(cacheFile)}`, provider: 'vits', model, cached: false, seconds: res.seconds, sampleRate: res.sampleRate }
    } catch (e) {
      console.warn('[tts] VITS 失败，回退 Edge：', e.message)
    }
  }

  if (!edgeAvailable()) throw new Error('VITS 与 Edge TTS 均不可用')
  let lastErr
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const edgeVoice = EDGE_VOICES.has(voice) ? voice : 'zh-CN-XiaoxiaoNeural'
      const res = await edgeRequest(clean, edgeVoice, rate, pitch)
      return { url: `/audio/${path.basename(res.file)}`, provider: 'edge', cached: false }
    } catch (e) {
      lastErr = e
      await new Promise((r) => setTimeout(r, 600))
    }
  }
  throw lastErr
}
