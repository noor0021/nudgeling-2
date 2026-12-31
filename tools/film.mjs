// Records the moving pictures of the README. Needs the finished site (npm run build, npm run preview) and ffmpeg.
// node tools/film.mjs        Biscuit comes, and shows how it works: docs/biscuit.gif
// node tools/film.mjs pile   how big it looks, how big it was, and where somebody stopped: docs/pile.gif
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'

const URL = process.env.URL ?? 'http://localhost:4180/'
const WHAT = process.argv[2] ?? 'biscuit'
const OUT = `docs/${WHAT}.gif`
const dir = mkdtempSync(join(tmpdir(), 'nudgeling-'))
const browser = await chromium.launch({ executablePath: process.env.CHROME })
// The site allows no styles from outside. This tool hides the buttons of the sample day with one.
const page = await browser.newPage({ viewport: { width: 960, height: 600 }, bypassCSP: true })
// The page to sign up is not part of it.
await page.route('**/api/account*', (r) => r.fulfill({ json: { ready: false, who: null } }))
const press = (name) => page.locator('.screen:not(.ghost)').getByRole('button', { name, exact: true }).click()
/** Shows where the finger is. */
const finger = () =>
  page.evaluate(() => {
    const dot = document.body.appendChild(document.createElement('div'))
    Object.assign(dot.style, { position: 'fixed', left: '-20px', top: '-20px', width: '40px', height: '40px', borderRadius: '50%', background: 'rgb(61 64 91 / .2)', border: '2px solid rgb(255 253 248 / .9)', zIndex: 99, pointerEvents: 'none', opacity: 0, transition: 'opacity .2s, scale .15s' })
    addEventListener('pointermove', (e) => (dot.style.translate = `${e.clientX}px ${e.clientY}px`), true)
    addEventListener('pointerdown', () => ((dot.style.opacity = 1), (dot.style.scale = 0.85)), true)
    addEventListener('pointerup', () => ((dot.style.opacity = 0), (dot.style.scale = 1)), true)
  })
/** The pile of books, pulled up or down as a hand would do it. */
const pull = async (books, ms) => {
  const [x, y, each] = await page.locator('.screen:not(.ghost) .books').evaluate((el) => {
    const b = el.querySelector('.books-grip').getBoundingClientRect()
    return [b.x + b.width / 2, b.y + b.height / 2, Math.max(14, 22 * Number(el.style.getPropertyValue('--k')))]
  })
  await page.mouse.move(x, y)
  await page.mouse.down()
  const from = Date.now()
  for (let u = 0; u < 1; ) {
    u = Math.min(1, (Date.now() - from) / ms)
    await page.mouse.move(x, y - books * each * (u < 0.5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2))
    await page.waitForTimeout(12)
  }
  await page.mouse.up()
}
const SCENES = {
  biscuit: {
    from: async () => {
      await page.goto(`${URL}?light=day`)
      await page.getByRole('button', { name: 'Call Biscuit' }).waitFor({ timeout: 8000 })
      await page.waitForTimeout(900)
    },
    play: async () => {
      for (const [name, ms] of [['Call Biscuit', 3700], ['Start', 2400], ['Hi, Biscuit', 2600], ['Make it tiny', 3000], ['Start and fetch a bone', 4300]]) {
        await press(name)
        await page.waitForTimeout(ms)
      }
    },
  },
  pile: {
    from: async () => {
      await page.goto(`${URL}?demo&light=day#/energy`)
      await page.getByRole('button', { name: /^Low/ }).click()
      // The buttons of the sample day are not part of it.
      await page.addStyleTag({ content: '.demo { display: none !important }' })
      await page.waitForTimeout(1200)
      await page.locator('.task-main').first().click()
      await finger()
      await page.waitForTimeout(2600)
    },
    play: async () => {
      await page.waitForTimeout(500)
      await pull(6, 1500)
      await page.waitForTimeout(1500)
      await press('Start and fetch a bone')
      await page.waitForTimeout(2300)
      await press('Did it')
      await page.waitForTimeout(2300)
      await pull(-6, 1300)
      await page.waitForTimeout(2300)
      await press('Stop here')
      await page.waitForTimeout(900)
      await page.getByLabel('Where were you?').pressSequentially('Page 3, second paragraph', { delay: 45 })
      await page.waitForTimeout(700)
      await press('Keep my place')
      await page.waitForTimeout(2600)
    },
  },
}
await SCENES[WHAT].from()

// Every picture the browser draws, with the moment it was drawn.
const frames = []
const camera = await page.context().newCDPSession(page)
camera.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
  frames.push({ data, at: metadata.timestamp })
  void camera.send('Page.screencastFrameAck', { sessionId })
})
await camera.send('Page.startScreencast', { format: 'png' })
await SCENES[WHAT].play()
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
