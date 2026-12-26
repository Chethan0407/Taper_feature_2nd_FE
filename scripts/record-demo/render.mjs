// Render film.html to numbered JPEG frames. Usage: node scripts/record-demo/render.mjs <outDir> [part] [parts]
// Run three parts at once for speed: `for k in 0 1 2; do node … /tmp/film $k 3 & done; wait`
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const FPS = 30
const FRAMES = Math.round(75.6 * FPS)
const [out, part = '0', parts = '1'] = process.argv.slice(2)
if (!out) throw new Error('usage: render.mjs <outDir> [part] [parts]')
const dir = path.join(out, 'frames')
fs.mkdirSync(dir, { recursive: true })
const file = (f) => `f${String(f).padStart(5, '0')}.jpg`

const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files'] })
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
await page.goto('file://' + path.join(path.dirname(fileURLToPath(import.meta.url)), 'film.html'))
await page.evaluate(async () => {
  await document.fonts.ready
  await Promise.all([...document.images].map((i) => i.decode()))
})
const cdp = await page.context().newCDPSession(page)
for (let f = Math.floor((FRAMES * part) / parts); f < Math.floor((FRAMES * (+part + 1)) / parts); f++) {
  await page.evaluate((t) => new Promise((done) => { window.render(t); requestAnimationFrame(() => done()) }), f / FPS)
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 94 })
  fs.writeFileSync(path.join(dir, file(f)), Buffer.from(data, 'base64'))
}
// encode.swift holds the last frame for one second, so stop one second early
if (part === '0') {
  fs.writeFileSync(path.join(dir, 'frames.txt'), Array.from({ length: FRAMES - FPS + 1 }, (_, i) => `${(i / FPS).toFixed(4)} ${file(i)}`).join('\n') + '\n')
}
await browser.close()
