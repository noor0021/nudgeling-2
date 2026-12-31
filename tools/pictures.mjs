// Draws the icons, the picture for shared links and the two in the README: node tools/pictures.mjs
// `node tools/pictures.mjs readme` draws only the last two.
// Needs the dev server (npm run dev). URL and CHROME can point somewhere else.
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const URL = process.env.URL ?? 'http://localhost:5180/'
const browser = await chromium.launch({ executablePath: process.env.CHROME })

const ALL = process.argv[2] !== 'readme'

const icon = readFileSync('frontend/public/icon.svg', 'utf8')
const square = icon.replace('rx="116"', 'rx="0"')
// Android cuts any shape out of this one, so Biscuit stays in the middle four fifths.
const safe = square.replace('scale(3.75)', 'scale(3)').replace('translate(256 238)', 'translate(256 246)')
for (const [file, size, svg] of !ALL ? [] : [
  ['icon-180.png', 180, square],
  ['icon-192.png', 192, icon],
  ['icon-512.png', 512, icon],
  ['icon-maskable.png', 512, safe],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await page.screenshot({ path: `frontend/public/${file}`, omitBackground: true })
  await page.close()
}

if (ALL) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' })
  await page.goto(`${URL}?light=day`)
  await page.locator('.door-start').waitFor()
  await page.evaluate(() => {
    const line = document.createElement('p')
    line.textContent = 'For the moment you can’t start.'
    Object.assign(line.style, { font: '700 32px "Nunito Sans"', paddingBottom: '14px' })
    document.querySelector('.door-start').replaceWith(line)
  })
  await page.waitForTimeout(700)
  await page.screenshot({ path: 'frontend/public/share.png' })
  await page.close()
}

/** Four phones side by side. */
async function draw(path, moments) {
  const shots = await Promise.all(
    moments.map(async ([light, act]) => {
      const p = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
      p.setDefaultTimeout(4000)
      await p.goto(`${URL}?demo&light=${light}#/energy`)
      await p.getByRole('button', { name: /^Low/ }).click()
      await p.waitForTimeout(700)
      await act(p)
      // No button is lit by the mouse, and no butterfly is caught from the side.
      await p.mouse.move(1, 1)
      await p.addStyleTag({ content: '.w-fly { display: none }' })
      await p.waitForTimeout(3000)
      const shot = (await p.screenshot()).toString('base64')
      await p.close()
      return shot
    }),
  )
  const wall = await browser.newPage({ viewport: { width: 1480, height: 800 }, deviceScaleFactor: 1.5 })
  await wall.setContent(`<style>
    body { margin: 0; height: 800px; display: flex; align-items: center; justify-content: center; gap: 34px; background: #dcebd9 }
    img { width: 318px; border-radius: 30px; display: block }
  </style>${shots.map((x) => `<img src="data:image/png;base64,${x}">`).join('')}`)
  await wall.waitForTimeout(300)
  await wall.screenshot({ path })
  await wall.close()
}

const PILE = 'History essay for Friday, call mum, the room is a mess, am I even good at this'
const press = async (p, name) => {
  // Anything faster on a new button counts as a double tap (frontend/src/ui/tap.ts).
  await p.waitForTimeout(500)
  await p.locator('.screen:not(.ghost), dialog[open]').getByRole('button', { name, exact: true }).click()
}
const open = (p) => p.locator('.task-main').first().click()
/** The pile of books beside Biscuit, pulled to this height with the keys. */
const pile = async (p, books) => {
  const it = p.locator('.screen:not(.ghost)').getByRole('slider')
  await it.press('Home')
  for (let i = 1; i < books; i++) await it.press('ArrowUp')
  await p.evaluate(() => document.activeElement.blur())
}

await draw('docs/pile.png', [
  ['day', async (p) => {
    await open(p)
    await pile(p, 9)
  }],
  ['day', async (p) => {
    await open(p)
    await pile(p, 9)
    await press(p, 'Start and fetch a bone')
    await press(p, 'Did it')
    await pile(p, 3)
  }],
  ['day', async (p) => {
    await open(p)
    await press(p, 'Start and fetch a bone')
    await press(p, 'Stop here, that’s fine')
    await p.getByLabel('Where were you?').fill('Page 3, second paragraph')
    await p.evaluate(() => document.activeElement.blur())
  }],
  ['day', async (p) => {
    // Days later, as another tab would tell it.
    await p.evaluate(() => {
      const s = JSON.parse(localStorage.getItem('nudgeling2.demo'))
      s.tasks[0].spot = 'Page 3, second paragraph'
      const newValue = JSON.stringify({ ...s, back: true })
      localStorage.setItem('nudgeling2.demo', newValue)
      dispatchEvent(new StorageEvent('storage', { key: 'nudgeling2.demo', newValue }))
    })
  }],
])

await draw('docs/nudgeling.png', [
  ['day', async (p) => {
    await p.evaluate(() => (location.hash = '#/empty'))
    await p.getByLabel('What’s in there?').fill(PILE)
    await press(p, 'Sort it for me')
    await press(p, 'Keep it on my phone').catch(() => {})
  }],
  ['day', open],
  ['evening', async (p) => {
    await open(p)
    await press(p, 'Start and fetch a bone')
  }],
  ['night', async (p) => {
    await p.evaluate(() => (location.hash = '#/bones'))
    await press(p, 'Dress up')
    await press(p, 'Sunglasses Put it on')
    await press(p, 'Close')
    await p.evaluate(() => (location.hash = '#/buddy'))
    await press(p, 'Invite')
    await press(p, 'Start 25 minutes')
    await press(p, 'Close')
  }],
])
await browser.close()
