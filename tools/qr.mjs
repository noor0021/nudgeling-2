// The code that brings Nudgeling to a phone, for the README, slides and posters: docs/qr.png.
// Biscuit is taken out of the running app. He looks over the edge and covers nothing of the code.
// tools/pictures.mjs calls this.
import { qr } from '../frontend/src/app/qr.ts'

/** The page "Get Nudgeling" (frontend/src/screens/Get.tsx). It knows what to do on each device. */
const ADDRESS = 'https://nudgeling-2.vercel.app/#/get'
/** The size of one square, and the light edge around all of them, which a camera needs. */
const DOT = 14
const EDGE = 4

const LOOK = `
  html, body { background: none !important; transition: none !important; overflow: visible !important; height: auto !important }
  #root { display: none !important }
  #qr { position: absolute; left: 0; top: 0; width: 596px; padding: 172px 26px 26px; color: #3d405b }
  #qr * { animation: none !important; transition: none !important }
  #qr .qr-card { position: relative; padding: 24px 0 26px; border-radius: 52px; background: #fff; box-shadow: 0 0 0 14px #dcebd9; text-align: center }
  #qr .qr-dots { display: block; margin: 0 auto }
  #qr b { display: block; margin-top: -14px; font: 600 54px/62px Fraunces; letter-spacing: -.01em }
  #qr .biscuit { position: absolute; left: 50%; top: -20px; width: 344px; height: 344px; margin-left: -172px }
  #qr .qr-paws { position: absolute; left: 50%; top: 154px; margin-left: -100px }
`

export async function code(browser, url) {
  const p = await browser.newPage({ viewport: { width: 1200, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 2 })
  // The app lends its letters and its dog.
  await p.goto(`${url}?demo&light=day#/bones`)
  await p.locator('.w-actor .biscuit').first().waitFor()
  await p.waitForTimeout(900)
  const dots = qr(ADDRESS)
  const wide = (dots.length + 2 * EDGE) * DOT
  const path = dots.flatMap((row, y) => row.flatMap((on, x) => (on ? [`M${x + EDGE} ${y + EDGE}h1v1h-1z`] : []))).join('')
  await p.evaluate(async ([look, card]) => {
    const dog = document.querySelector('.w-actor .biscuit').outerHTML
    const style = document.createElement('style')
    style.textContent = look
    document.head.append(style)
    const el = document.createElement('div')
    el.id = 'qr'
    el.innerHTML = dog + card
    document.body.append(el)
    await document.fonts.ready
  }, [LOOK, `<div class="qr-card"><svg class="qr-dots" width="${wide}" height="${wide}" viewBox="0 0 ${dots.length + 2 * EDGE} ${dots.length + 2 * EDGE}" shape-rendering="crispEdges"><path fill="#3d405b" d="${path}"/></svg><b>Get Nudgeling</b></div>
    <svg class="qr-paws" width="200" height="44" viewBox="-100 -22 200 44"><g fill="#d9a97a"><ellipse cx="-62" rx="29" ry="18"/><ellipse cx="62" rx="29" ry="18"/></g></svg>`])
  await p.waitForTimeout(300)
  await p.locator('#qr').screenshot({ path: 'docs/qr.png', omitBackground: true })
  await p.close()
}
