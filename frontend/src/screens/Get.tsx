import { useEffect, useState } from 'react'
import { useApp } from '../app/store.ts'
import { Bubble } from '../ui/Bubble.tsx'
import { Code } from '../ui/Code.tsx'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { install, onComputer, useInstall } from '../ui/install.ts'
import { go, href, lastPage } from '../ui/route.ts'
import { biscuit } from '../world/stage.ts'

/** A phone cannot open a page that is only on the computer beside it. Then the code leads to the real site. */
const SITE = /^(localhost|127\.)/.test(location.hostname) ? 'https://nudgeling-2.vercel.app/' : `${location.origin}${location.pathname}`

type Tap = { icon: string; what: string; where: string }
const PLUS = 'M8 4.5H16A3.5 3.5 0 0 1 19.5 8V16A3.5 3.5 0 0 1 16 19.5H8A3.5 3.5 0 0 1 4.5 16V8A3.5 3.5 0 0 1 8 4.5ZM12 8.5V15.5M8.5 12H15.5'
const IPHONE: Tap[] = [
  { icon: 'M12 15V3.5M7.8 7.5L12 3.5L16.2 7.5M8 10.5H6.5A2 2 0 0 0 4.5 12.5V18.5A2 2 0 0 0 6.5 20.5H17.5A2 2 0 0 0 19.5 18.5V12.5A2 2 0 0 0 17.5 10.5H16', what: 'Tap Share', where: 'On newer iPhones it is behind the three dots.' },
  { icon: PLUS, what: 'Tap “Add to Home Screen”', where: 'A little further down. Then tap “Add”.' },
]
const ANDROID: Tap[] = [
  { icon: 'M12 5V5.01M12 12V12.01M12 19V19.01', what: 'Open the menu', where: 'The three dots beside the address.' },
  { icon: PLUS, what: 'Tap “Add to Home screen”', where: 'Some phones call it “Install”.' },
]

/**
 * Where the code on a poster or a slide leads (docs/qr.png). There is no app store in between: Chrome can
 * install Nudgeling for us, on an iPhone people do it themselves, and a computer shows the code for the phone.
 */
export function Get() {
  const way = useInstall()
  const behind = useApp((s) => lastPage(s) > 0)
  // Chrome needs half a minute until it can ask. Whoever is faster gets the way through its menu.
  const [asked, setAsked] = useState(false)
  const [there] = useState(way === 'inside' && !onComputer)
  // Opened in the app itself: then nothing is left to do here.
  useEffect(() => {
    if (there) go('door', null, { replace: true })
  }, [])
  const moved = way === 'inside' && !onComputer
  const taps = onComputer || moved ? null : way === 'show' ? IPHONE : asked ? ANDROID : null
  return (
    <Page
      scene="get"
      nav={false}
      title={moved ? 'Biscuit is moving in' : 'Get Nudgeling'}
      sub={moved ? 'In a moment his face is on your home screen.' : onComputer ? 'Point the camera of your phone at the code.' : 'For the moment you can’t start. No app store needed.'}
      home={behind ? 'today' : undefined}
      className="hello get"
    >
      {onComputer && (
        <>
          <Code link={`${SITE}${href('get')}`} />
          <p className="note center">
            Or type <b>{new URL(SITE).host}</b>
          </p>
        </>
      )}
      <div role="status">
        {taps && (
          <section className="card taps">
            <h2>A few taps, and it’s there</h2>
            <ol>
              {taps.map((t) => (
                <li key={t.what}>
                  <svg viewBox="0 0 24 24" aria-hidden="true" data-dots={taps === ANDROID && t.icon !== PLUS ? '' : undefined}>
                    <path d={t.icon} />
                  </svg>
                  <span>
                    <b>{t.what}</b>
                    <span className="note">{t.where}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
      <Stage>
        <Bubble key={String(moved)}>{moved ? 'See you there!' : 'I fit in your pocket!'}</Bubble>
      </Stage>
      {!onComputer && (way === 'ask' || way === 'none') && (
        <Button
          onClick={() => {
            if (way === 'ask') return install()
            setAsked(true)
            void biscuit('hop')
          }}
        >
          Install Nudgeling
        </Button>
      )}
      {!behind && (
        <Button look={onComputer || moved ? 'main' : way === 'show' ? 'paper' : 'text'} className={onComputer || moved || way === 'show' ? '' : 'gap-12'} onClick={() => go('door', null, { replace: true, way: 1 })}>
          Just open it here
        </Button>
      )}
      {onComputer && way === 'ask' && (
        <Button look="text" className="gap-12" onClick={install}>
          Install it on this computer
        </Button>
      )}
    </Page>
  )
}
