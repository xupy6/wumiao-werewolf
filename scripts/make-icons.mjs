import sharp from 'sharp'
import { readFileSync, mkdirSync } from 'node:fs'
mkdirSync('public/icons', { recursive: true })
const svg = readFileSync('public/icon.svg')
for (const [file, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180], ['favicon-32.png', 32]]) {
  await sharp(svg).resize(size, size).png().toFile(`public/icons/${file}`)
  console.log('wrote', file, size)
}
