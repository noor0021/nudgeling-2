// The idea of Nudgeling in one picture for the README: wide for computers, two by two for phones.
// Nothing is drawn a second time here. Biscuit, the books, the flowers and the clouds are taken out
// of the running app as they are. tools/pictures.mjs calls this.

/** Goes once through the app, in the order of the picture, and brings back what stands there. */
async function take(browser, url) {
  const p = await browser.newPage({ viewport: { width: 1200, height: 740 }, reducedMotion: 'reduce' })
  p.setDefaultTimeout(5000)
  const here = p.locator('.screen:not(.ghost)')
  const html = (q) => p.evaluate((q) => document.querySelector(q).outerHTML, q)
  const press = async (name) => {
    // Anything faster on a new button counts as a double tap (frontend/src/ui/tap.ts).
    await p.waitForTimeout(500)
    await here.getByRole('button', { name, exact: true }).click()
    await p.waitForTimeout(700)
  }
  const books = async (n) => {
    await here.getByRole('slider').press('Home')
    for (let i = 1; i < n; i++) await here.getByRole('slider').press('ArrowUp')
    await p.evaluate(() => document.activeElement.blur())
    await p.waitForTimeout(700)
    return html('.screen:not(.ghost) .books')
  }
  const dog = () => html('.w-actor .biscuit')

  await p.goto(`${url}?demo&light=day#/energy`)
  await p.getByRole('button', { name: /^Low/ }).click()
  await p.waitForTimeout(700)
  const it = { cloud: await html('.w-clouds svg') }
  for (const kind of ['grass', 'daisy', 'tulip', 'bell']) it[kind] = await html(`.w-is-${kind} svg`)
  await p.locator('.task-main').first().click()
  await p.waitForTimeout(700)
  it.big = await books(9)
  it.listens = await dog()
  await press('Start and fetch a bone')
  it.starts = await dog()
  await press('Did it')
  it.small = await books(3)
  it.glad = await dog()
  await press('Stop here')
  it.asks = await dog()
  await p.close()
  return it
}

const paw = (x, y, turn) => `<g transform="translate(${x} ${y}) rotate(${turn}) scale(.92)"><ellipse cx="-2" rx="8.5" ry="9.5"/>${[-60, -21, 21, 60].map((a) => `<ellipse rx="4.8" ry="3.6" transform="rotate(${a}) translate(14)"/>`).join('')}</g>`
/** The way from one scene to the next. */
const trail = (x, much = 4) => Array.from({ length: much }, (_, i) => paw(x + i * 34, i % 2 ? 659 : 641, i % 2 ? 6 : -6)).join('')
const sun = (x, y) => `<i class="sun" style="left:${x}px;top:${y}px"></i>`
const AGAIN = '<b>Come back any day, nothing is overdue.</b><br>Next time, Biscuit tells you your own numbers.'

/** One piece of land with its scenes, each 400 wide. `sky` and `way` are what belongs only to this one. */
function land(it, { w, h, far, near, clouds, plants, scenes, first, sky = '', way, again }) {
  const pile = (html, n, word) => `<div class="pile">${html}</div><p class="count"><b>${n}</b>${word}</p>`
  const all = [
    ['Before you start', 'How big<br>does it look?', 'The bigger the pile, the smaller the first step.', `${pile(it.big, 9, 'books')}<div class="dog">${it.listens}</div>`],
    ['You start', 'One tiny step,<br>one bone', 'The bone is for starting, not for finishing.', `<div class="says"><b>Look at it<br>for ten seconds</b></div><div class="dog mid">${it.starts}</div>`],
    ['Right after', 'How big<br>is it now?', 'The dashed books were never there.', `${pile(it.small, 3, 'now')}<div class="dog">${it.glad}</div>`],
    ['You stop', 'Where<br>were you?', 'One line keeps your place.', `<div class="says card" data-kept><small>You were here:</small><b>Page 3,<br>second paragraph</b></div><div class="dog mid">${it.asks}</div>`],
  ]
  return `<section style="width:${w}px;height:${h}px">${sky}
    ${clouds.map(([x, y, wide]) => `<span class="cloud" style="left:${x}px;top:${y}px;width:${wide}px">${it.cloud}</span>`).join('')}
    <svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><path fill="#dcebd9" d="${far}V${h}H0Z"/><path fill="#c9dfc8" d="${near}V${h}H0Z"/></svg>
    ${plants.map(([kind, x, y, size]) => `<span class="plant" style="left:${x}px;top:${y}px;scale:${size}">${it[kind]}</span>`).join('')}
    ${all.slice(first, first + scenes).map(([when, title, why, cast], i) => `<article style="left:${i * 400}px"><p class="when"><i>${first + i + 1}</i>${when}</p><h2>${title}</h2><p class="why">${why}</p>${cast}</article>`).join('')}
    <svg class="way" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${way}</svg>
    ${again ? `<p class="again" style="${again}">${AGAIN}</p>` : ''}</section>`
}

const wide = (it) => land(it, {
  w: 1600, h: 780, first: 0, scenes: 4, sky: sun(1524, 90),
  far: 'M0 470C150 415 320 402 520 440C700 474 820 486 980 450C1130 416 1290 394 1430 416C1510 428 1560 440 1600 452',
  near: 'M0 566C210 602 420 596 640 562C830 532 1010 522 1200 542C1370 560 1490 582 1600 570',
  clouds: [[1462, 122, 124], [286, 34, 128], [1010, 58, 150]],
  plants: [['grass', 22, 468, 1.5], ['daisy', 396, 446, 1.3], ['grass', 424, 432, 1.2], ['grass', 772, 478, 1.5], ['tulip', 806, 498, 1.3], ['grass', 1190, 414, 1.3], ['bell', 1216, 440, 1.3], ['grass', 1572, 448, 1.5], ['grass', 402, 604, 1.9], ['tulip', 26, 646, 1.8], ['daisy', 774, 592, 1.7], ['grass', 806, 548, 1.6], ['grass', 1206, 554, 1.8], ['daisy', 1572, 640, 1.8], ['grass', 1546, 586, 1.7], ['bell', 640, 646, 1.6], ['daisy', 60, 760, 2], ['grass', 24, 772, 2.4], ['grass', 1570, 776, 2.4], ['tulip', 1532, 768, 1.9]],
  way: `${trail(352)}${trail(748)}${trail(1150)}<path class="back" d="M1400 668C1400 710 1376 722 1340 722H1130M470 722H236C206 722 196 710 196 684"/><path class="head" d="M182 696L196 680L210 696"/>`,
  again: 'left:480px;width:640px;top:690px',
})

const phone = (it) => `<div class="phone">${land(it, {
  w: 800, h: 690, first: 0, scenes: 2,
  far: 'M0 470C150 415 320 402 520 440C640 464 720 470 800 462',
  near: 'M0 566C210 602 420 596 640 562C700 552 750 548 800 546',
  clouds: [[296, 38, 104], [640, 34, 128]],
  plants: [['grass', 22, 468, 1.5], ['daisy', 396, 446, 1.3], ['grass', 424, 432, 1.2], ['grass', 774, 470, 1.5], ['grass', 402, 604, 1.9], ['tulip', 26, 646, 1.8], ['daisy', 772, 606, 1.8], ['bell', 560, 672, 1.6]],
  way: `${trail(352)}${trail(700, 3)}`,
})}${land(it, {
  w: 800, h: 800, first: 2, scenes: 2, sky: sun(722, 92),
  far: 'M0 462C130 440 300 400 480 404C610 408 720 436 800 452',
  near: 'M0 548C180 524 330 530 480 556C620 580 720 578 800 566',
  clouds: [[664, 124, 122], [262, 60, 124]],
  plants: [['grass', 20, 462, 1.5], ['grass', 398, 410, 1.3], ['bell', 424, 436, 1.3], ['grass', 772, 450, 1.5], ['grass', 404, 556, 1.8], ['daisy', 770, 620, 1.8], ['tulip', 40, 780, 2], ['grass', 764, 790, 2.4]],
  way: `${trail(20, 2)}${trail(352)}`,
  again: 'left:60px;width:680px;top:696px',
})}</div>`

const LOOK = `
  html, body { background: none !important; transition: none !important; overflow: visible !important; height: auto !important }
  #root { display: none !important }
  #idea { position: absolute; left: 0; top: 0; width: max-content; color: #3d405b; font-family: 'Nunito Sans'; --grass: #8fb99a }
  #idea * { animation: none !important; transition: none !important; box-sizing: border-box }
  #idea section { position: relative; overflow: hidden; border-radius: 40px; background: linear-gradient(#e3f1f8, #fbf6e9 58%) }
  #idea section > svg, #idea .cloud, #idea .plant, #idea .sun { position: absolute }
  #idea section > svg { left: 0; top: 0 }
  #idea .sun { width: 88px; height: 88px; margin: -44px; border-radius: 50%; background: #f8e3a1; box-shadow: 0 0 0 26px rgb(251 240 204 / .75) }
  #idea .cloud svg { display: block; width: 100%; fill: #fffdf8; opacity: .8 }
  #idea .sun + .cloud svg { opacity: .95 }
  #idea .plant svg { position: absolute; left: -13px; bottom: -2px; overflow: visible }
  #idea article { position: absolute; top: 0; width: 400px; --left: 44px }
  #idea article > *, #idea .again { position: absolute; margin: 0 }
  #idea .when, #idea h2, #idea .why, #idea .says { left: var(--left) }
  #idea .when { top: 42px; display: flex; align-items: center; gap: 12px; font-weight: 700; font-size: 23px; line-height: 38px; white-space: nowrap }
  #idea .when i { width: 38px; height: 38px; border-radius: 50%; background: #4f6f5a; color: #fffdf8; display: grid; place-items: center; font: 600 22px/1 Fraunces }
  #idea h2 { top: 92px; font: 600 41px/46px Fraunces; letter-spacing: -.01em; white-space: nowrap }
  #idea .why { top: 196px; width: 320px; font-weight: 500; font-size: 24px; line-height: 31px }
  #idea .says { top: 280px; width: calc(400px - 2 * var(--left)); padding: 24px 20px; border-radius: 28px; background: #fffdf8; text-align: center }
  #idea .says.card { --ear: 40px; top: 258px; padding: 20px; border-top-right-radius: 0 }
  #idea .says b { display: block; font: 600 27px/33px Fraunces }
  #idea .says small { display: block; font-weight: 700; font-size: 20px; line-height: 26px }
  #idea .count { left: 118px; top: 330px; width: 86px; text-align: center; font-weight: 700; font-size: 24px; line-height: 26px }
  #idea .count b { display: block; font: 600 58px/52px Fraunces }
  #idea .dog { left: 112px; top: 600px }
  #idea .dog.mid { left: 200px }
  #idea .dog::before { content: ''; position: absolute; left: -66px; top: -9px; width: 132px; height: 17px; border-radius: 50%; background: rgb(61 64 91 / .11) }
  #idea .dog svg { position: absolute; left: -113px; top: -214px; width: 226px; height: 226px }
  #idea .pile { left: 286px; top: 602px }
  #idea .books { position: absolute !important; left: 0 !important; top: 0 !important; --k: 1.24 !important }
  #idea .books-words { display: none }
  #idea .way g { fill: #6e9479; opacity: .62 }
  #idea .way > path { fill: none; stroke: #6e9479; stroke-width: 5; stroke-linecap: round; stroke-linejoin: round }
  #idea .way > .back { stroke-dasharray: .1 13 }
  #idea .again { text-align: center; font-weight: 500; font-size: 24px; line-height: 33px }
  #idea .again b { font-weight: 700 }
  /* on a phone the picture is small, so its words are larger */
  #idea .phone { display: grid; gap: 14px }
  #idea .phone article { --left: 38px }
  #idea .phone .when { font-size: 26px }
  #idea .phone .why { width: 330px; font-size: 27px; line-height: 34px }
  #idea .phone .again { font-size: 28px; line-height: 38px }
`

export async function idea(browser, url) {
  const it = await take(browser, url)
  await Promise.all([['docs/idea.png', wide(it)], ['docs/idea-phone.png', phone(it)]].map(async ([path, html]) => {
    const p = await browser.newPage({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce', deviceScaleFactor: 1.5 })
    // The app lends its colours and its letters.
    await p.goto(`${url}?demo&light=day#/today`)
    await p.locator('.screen').first().waitFor()
    await p.evaluate(async ([look, html]) => {
      const style = document.createElement('style')
      style.textContent = look
      document.head.append(style)
      const el = document.createElement('div')
      el.id = 'idea'
      el.innerHTML = html
      document.body.append(el)
      await document.fonts.ready
    }, [LOOK, html])
    await p.waitForTimeout(400)
    await p.locator('#idea > *').screenshot({ path, omitBackground: true })
    await p.close()
  }))
}
