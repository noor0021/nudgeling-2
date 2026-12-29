// Draws the icons and the picture for shared links: node tools/pictures.mjs
// Needs the dev server (npm run dev). URL and CHROME can point somewhere else.
import { readFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const URL = process.env.URL ?? 'http://localhost:5180/'
const browser = await chromium.launch({ executablePath: process.env.CHROME })

const icon = readFileSync('public/icon.svg', 'utf8')
const square = icon.replace('rx="116"', 'rx="0"')
// Android cuts any shape out of this one, so Biscuit stays in the middle four fifths.
const safe = square.replace('scale(3.75)', 'scale(3)').replace('translate(256 238)', 'translate(256 246)')
for (const [file, size, svg] of [
  ['icon-180.png', 180, square],
  ['icon-192.png', 192, icon],
  ['icon-512.png', 512, icon],
  ['icon-maskable.png', 512, safe],
]) {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await page.screenshot({ path: `public/${file}`, omitBackground: true })
  await page.close()
}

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
await page.screenshot({ path: 'public/share.png' })
await browser.close()
