// Records the moving picture of the README: node tools/film.mjs
// Biscuit comes, and shows how it works. Needs the finished site (npm run build, npm run preview) and ffmpeg.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const URL = process.env.URL ?? 'http://localhost:4180/'
const OUT = process.argv[2] ?? 'docs/biscuit.gif'
const dir = mkdtempSync(join(tmpdir(), 'nudgeling-'))
const browser = await chromium.launch({ executablePath: process.env.CHROME })
const page = await browser.newPage({ viewport: { width: 960, height: 600 } })
// The page to sign up is not part of it.
await page.route('**/api/account*', (r) => r.fulfill({ json: { ready: false, who: null } }))
await page.goto(`${URL}?light=day`)
await page.getByRole('button', { name: 'Call Biscuit' }).waitFor({ timeout: 8000 })
await page.waitForTimeout(900)

// Every picture the browser draws, with the moment it was drawn.
const frames = []
const camera = await page.context().newCDPSession(page)
camera.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ data, at: metadata.timestamp })
  void camera.send('Page.screencastFrameAck', { sessionId })
})
await camera.send('Page.startScreencast', { format: 'png' })
const press = (name) => page.locator('.screen:not(.ghost)').getByRole('button', { name, exact: true }).click()
for (const [name, ms] of [['Call Biscuit', 3700], ['Start', 2400], ['Hi, Biscuit', 2600], ['Make it tiny', 3000], ['Start and fetch a bone', 4300]]) {
  await press(name)
  await page.waitForTimeout(ms)
}
await camera.send('Page.stopScreencast')
await browser.close()

const list = frames.map((f, i) => {
  const file = join(dir, `${String(i).padStart(5, '0')}.png`)
  writeFileSync(file, Buffer.from(f.data, 'base64'))
  return `file '${file}'\nduration ${Math.max(0.001, (frames[i + 1]?.at ?? f.at + 1) - f.at).toFixed(4)}`
})
writeFileSync(join(dir, 'list.txt'), list.join('\n'))
const look = 'fps=15,scale=720:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=full[p];[b][p]paletteuse=dither=none:diff_mode=rectangle'
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', join(dir, 'list.txt'), '-filter_complex', look, OUT])
rmSync(dir, { recursive: true })
console.log(`${OUT}: ${frames.length} pictures, ${(statSync(OUT).size / 1e6).toFixed(1)} MB`)
