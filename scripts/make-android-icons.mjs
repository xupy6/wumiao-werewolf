import sharp from 'sharp'
import { readFileSync } from 'node:fs'
const svg = readFileSync('public/icon.svg')
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 }
for (const [dpi, size] of Object.entries(sizes)) {
  await sharp(svg).resize(size, size).png().toFile(`android/res/mipmap-${dpi}/ic_launcher.png`)
}
console.log('android icons ready')
