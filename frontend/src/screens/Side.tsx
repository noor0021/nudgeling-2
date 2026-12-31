import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { DEMO, get, isSaving, set, startOver, useApp } from '../app/store.ts'
import * as r from '../app/rules.ts'
import { ROUNDS, SKIES, clean, isWinter, type Sky } from '../app/state.ts'
import { TOOLS } from '../app/tools.ts'
import { dayOf, now } from '../app/time.ts'
import { Button, Choices, Sheet, Switch, arrows } from '../ui/kit.tsx'
import { Minutes, Typed } from '../ui/Minutes.tsx'
import { closeSide, go, sidePart, useSide } from '../ui/route.ts'
import { useQuiet, wait, onePicture } from '../ui/motion.ts'
import { Toasts } from '../ui/Toasts.tsx'
import { offerUndo, say } from '../ui/toast.ts'
import { stop } from '../ui/music.ts'
import { unlock } from '../ui/sounds.ts'
import { install, useInstall } from '../ui/install.ts'
import { askNotify, mayNotify } from '../ui/notify.ts'
import { Biscuit } from '../world/Biscuit.tsx'
import { biscuit } from '../world/stage.ts'
import { Edge } from '../world/Edge.tsx'
import { useLight } from '../world/light.ts'
import { helper, openConsent, useAi } from './Ai.tsx'
import { aiReady } from '../app/ask.ts'
import { logOut, lookUp, removeAccount, useAccount, type Trouble } from '../app/account.ts'
import { Field } from './Enter.tsx'

/**
 * The settings. They slide over whatever screen is there, and everything in them shows at once what
 * it does: the sky changes, he barks, a tool leaves the Toolbox. Where they are open is part of the
 * address (ui/route.ts), so the Back button of a phone closes them. `tour`: Biscuit shows them. Then
 * they lie over the page like a picture, below his paw.
 */
export function Side({ tour = false }: { tour?: boolean }) {
  const open = useSide() || tour
  // It stays for a moment after closing, to slide out.
  const [here, setHere] = useState(open)
  if (open && !here) setHere(true)
  return here ? <Panel open={open} tour={tour} onGone={() => setHere(false)} /> : null
}

const TITLE = 'Settings · Nudgeling'

function Panel({ open, tour, onGone }: { open: boolean; tour: boolean; onGone: () => void }) {
  const el = useRef<HTMLDialogElement>(null)
  const [asking, setAsking] = useState<'over' | 'out' | 'gone' | null>(null)
  const shut = () => setAsking(null)
  const { who } = useAccount()
  const [answer, setAnswer] = useState<Answer | null>(null)
  const turn = useRef(0)
  const light = useLight()
  const winter = useApp(isWinter)
  const again = `${light}${winter}`
  useSwipe(el)

  const reply = async (a: Answer) => {
    const mine = ++turn.current
    for (const [i, ms] of ANSWER[a].entries()) {
      setAnswer(i % 2 ? null : a)
      await wait(ms)
      if (mine !== turn.current) return
    }
    setAnswer(null)
  }

  useEffect(() => {
    const d = el.current!
    if (open) {
      const before = document.title
      document.title = TITLE
      if (!d.open) tour ? d.show() : d.showModal()
      const part = sidePart()
      if (part) document.getElementById(`side-${part}`)?.scrollIntoView()
      // A tool that was put away took its screen with it. Then the new one has its own title already.
      return () => void (document.title === TITLE && (document.title = before))
    }
    // From here on the styles take over, also from the place where a finger let go of it.
    d.style.transition = d.style.transform = ''
    if (d.open) d.close()
    const t = setTimeout(onGone, 300)
    return () => clearTimeout(t)
  }, [open])

  return (
    <>
      <dialog
        ref={el}
        className="side"
        aria-labelledby="side-title"
        onCancel={(e) => {
          e.preventDefault()
          closeSide()
        }}
        onClick={(e) => e.target === el.current && closeSide()}
      >
        <Top answer={answer} onOut={() => setAsking('out')} />
        <div className="side-list">
          <World reply={reply} />
          <Toolbox />
          <Day />
          <Yours onLeave={setAsking} />
          <Things onStartOver={() => setAsking('over')} />
        </div>
        {open && !tour && (
          <>
            <Toasts />
            <Edge at="top" colour="var(--side-top)" again={again} late={450} />
            <Edge at="bottom" colour="var(--near)" again={again} late={450} />
          </>
        )}
      </dialog>
      {asking === 'out' && <LogOut onClose={shut} />}
      {asking === 'gone' && <Remove onClose={shut} />}
      {asking === 'over' && (
        <Sheet title="Start over?" onClose={shut}>
          <p>Your tasks, bones, habits and notes leave {who ? 'this device and your account' : 'this device'}. There is no copy anywhere else, so save one first if you’re not sure.</p>
          <div className="pair gap-m">
            <Button look="line" onClick={shut}>
              Keep it all
            </Button>
            <Button
              className="btn-small"
              onClick={() => {
                const old = get()
                shut()
                stop()
                startOver()
                go('door', null, { replace: true, way: -1 })
                offerUndo('A fresh start', () => old)
              }}
            >
              Start over
            </Button>
          </div>
        </Sheet>
      )}
    </>
  )
}

/* ---------- the top: a small piece of his world ---------- */

const STARS = [[4, 11, 2], [27, 7, 2], [43, 17, 3], [54, 9, 2], [61, 33, 2], [68, 13, 3], [95, 34, 2]]
const AIR = 'M0 0H390V128C340 118 306 122 268 124C190 128 110 150 0 134Z'

/** On phones the sidebar hides Biscuit, so the small one at the top answers too: on, off, on, in ms. */
const ANSWER = { bark: [230, 130, 230], hop: [620], talk: [1300] }
type Answer = keyof typeof ANSWER

/** The list runs under the sky, so everything that is scrolled away goes over the hill. */
function Top({ answer, onOut }: { answer: Answer | null; onOut: () => void }) {
  const ai = useAi()
  const { who } = useAccount()
  const wears = useApp((s) => s.wears)
  const winter = useApp(isWinter)
  const sky = useApp((s) => s.sky)
  return (
    <header className="side-top">
      <svg className="side-sky" viewBox="0 0 390 150" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="dusk" x2="0" y2="1">
            <stop stopColor="#a492d6" stopOpacity=".62" />
            <stop offset=".55" stopColor="#f6b2aa" stopOpacity=".3" />
            <stop offset="1" stopColor="#ffdeb4" stopOpacity=".7" />
          </linearGradient>
          <linearGradient id="dark" x2="0" y2="1">
            <stop stopColor="#1e214e" stopOpacity=".5" />
            <stop offset="1" stopColor="#8680be" stopOpacity=".34" />
          </linearGradient>
        </defs>
        <path className="side-air" d={AIR} />
        <path className="side-dusk" fill="url(#dusk)" d={AIR} />
        <path className="side-dark" fill="url(#dark)" d={AIR} />
        <path className="side-far" d="M0 112C70 92 128 106 190 112C262 119 320 98 390 92V128C340 118 306 122 268 124C190 128 110 150 0 134Z" />
      </svg>
      <div className="side-stars" aria-hidden="true">
        {STARS.map(([x, y, size]) => (
          <i key={x} style={{ left: `${x}%`, top: `${y}%`, width: size, height: size }} />
        ))}
      </div>
      <i className="side-sun" aria-hidden="true" />
      <Biscuit className={`side-dog ${answer === 'hop' ? 'hops' : ''}`} size={winter ? 74 : 88} wears={wears} winter={winter} mood={sky === 'night' ? 'calm' : 'happy'} barking={answer === 'bark'} talking={answer === 'talk'} />
      <div className="side-head">
        <h2 id="side-title">Settings</h2>
        <div className="side-acts">
          {/* First, because the keyboard begins here when the settings open. */}
          <button key="close" type="button" className="head-action" onClick={closeSide}>
            Close
          </button>
          {/* Always in sight, however far somebody has scrolled. It asks before it does anything. */}
          {who && (
            <button key="out" type="button" className="head-action" onClick={onOut}>
              Log out
            </button>
          )}
        </div>
        <p className="note">{who ? 'Saved in your account.' : ai === 'on' ? 'Kept on this device.' : 'Everything stays on this device.'}
          {ai === 'on' && ' The AI sees only what you ask it.'}</p>
      </div>
    </header>
  )
}

/* ---------- how it looks and sounds ---------- */

const SKY: Record<Sky, string> = { outside: 'Auto', day: 'Day', evening: 'Evening', night: 'Night' }

/** The longest thing the line under the skies says. It always has the room for that, so that nothing below it moves. */
const AUTO = 'Goes with the real time: day, evening, night.'

function World({ reply }: { reply: (a: Answer) => void }) {
  const sounds = useApp((s) => s.sounds)
  const moves = useApp((s) => s.moves)
  const hints = useApp((s) => s.hints)
  const large = useApp((s) => s.large)
  const sky = useApp((s) => s.sky)
  const winter = useApp(isWinter)
  const quiet = useQuiet()
  const pick = (to: Sky) => set((s) => ({ ...s, sky: to }))
  return (
    <Group name="Biscuit’s world" id="world">
      <ul className="settings card">
        <li>
          <div className="skies" role="radiogroup" aria-label="The sky">
            {SKIES.map((x, i) => (
              <button key={x} type="button" role="radio" aria-checked={sky === x} tabIndex={sky === x ? 0 : -1} className="sky" onClick={() => pick(x)} onKeyDown={(e) => arrows(e, i, SKIES.length, (n) => pick(SKIES[n]))}>
                <Picture of={x} winter={winter} />
                <span>{SKY[x]}</span>
              </button>
            ))}
          </div>
          <p className="note skies-note" data-longest={AUTO}>
            <span>{sky === 'outside' ? AUTO : `Always ${SKY[sky].toLowerCase()}. Auto follows the clock.`}</span>
          </p>
        </li>
        <li>
          <Switch
            on={winter}
            label="Winter world"
            hint="Snow, a tree and a Santa cap"
            onChange={(on) => {
              set((s) => ({ ...s, winter: on }))
              // First the snow, and then he is happy about it.
              if (on)
                void onePicture().then(() => {
                  void biscuit('hop')
                  reply('hop')
                })
            }}
          />
        </li>
        <li>
          <Switch
            on={sounds}
            label="Sounds"
            hint="Barks, bells and bright notes"
            onChange={(on) => {
              set((s) => ({ ...s, sounds: on }))
              if (!on) return
              unlock()
              void biscuit('bark')
              reply('bark')
            }}
          />
        </li>
        <li>
          <Switch
            on={moves && !quiet}
            off={quiet}
            label="Movement"
            hint={quiet ? 'Your device asks for less of it' : `Walking, wagging, falling ${winter ? 'snow' : 'petals'}`}
            onChange={(on) => {
              set((s) => ({ ...s, moves: on }))
              if (!on) return
              void biscuit('hop')
              reply('hop')
            }}
          />
        </li>
        <li>
          {/* Switched on again, they start from the beginning. */}
          <Switch
            on={hints}
            label="Hints from Biscuit"
            hint="Each one is shown only once"
            onChange={(on) => {
              set((s) => ({ ...s, hints: on, tips: on ? [] : s.tips }))
              if (on) reply('talk')
            }}
          />
        </li>
        <li>
          <Switch on={large} label="Larger letters" hint="Everything a little easier to read" onChange={(on) => set((s) => ({ ...s, large: on }))} />
        </li>
      </ul>
    </Group>
  )
}

const HILL = 'M0 41C13 33 28 34 42 39C54 43 63 39 72 35V56H0Z'
const FAR = 'M0 33C16 28 30 31 44 34C56 36 64 32 72 29V56H0Z'

/** the two hills under each sky, and the same in the snow */
const LAND = { day: ['#dcebd9', '#bcd8bb'], evening: ['#b9c3ad', '#9db39b'], night: ['#4e6a7d', '#3f5b6b'] }
const SNOW: typeof LAND = { day: ['#dfe9f4', '#f7fafd'], evening: ['#cbb7d6', '#efd6df'], night: ['#4a5f9a', '#6a80b4'] }

/** The four skies. The first one is half and half: it goes with the hour. */
function Picture({ of, winter }: { of: Sky; winter: boolean }) {
  const land = winter ? SNOW : LAND
  const bright = land[of === 'evening' ? 'evening' : 'day']
  return (
    <svg className={`sky-${of}`} viewBox="0 0 72 56" aria-hidden="true">
      {of !== 'night' && (
        <g>
          <path fill={of === 'evening' ? '#f3b9ab' : winter ? '#bcd5ec' : '#d9ebf6'} d="M0 0H72V56H0Z" />
          {of === 'evening' && <path fill="#ffdcb0" opacity=".8" d="M0 24H72V56H0Z" />}
          <circle cx={of === 'outside' ? 18 : 50} cy={of === 'evening' ? 30 : 17} r="12" fill={of === 'evening' ? '#fcd9b0' : '#fbf0cc'} />
          <circle cx={of === 'outside' ? 18 : 50} cy={of === 'evening' ? 30 : 17} r="7.5" fill={of === 'evening' ? '#f3a469' : '#f3d678'} />
          <path fill={bright[0]} d={FAR} />
          <path fill={bright[1]} d={HILL} />
        </g>
      )}
      {(of === 'night' || of === 'outside') && (
        <g className="sky-dark">
          <path fill="#414670" d="M0 0H72V56H0Z" />
          <circle cx={of === 'outside' ? 55 : 50} cy="17" r="7.5" fill="#fdf6dc" />
          <circle cx={of === 'outside' ? 51.5 : 46.5} cy="14.5" r="6" fill="#414670" />
          <path fill="#fffdf8" d={of === 'night' ? 'M12 10a1.3 1.3 0 1 0 .01 0ZM25 20a1 1 0 1 0 .01 0ZM31 8a1 1 0 1 0 .01 0ZM64 9a1 1 0 1 0 .01 0Z' : 'M43 26a1 1 0 1 0 .01 0ZM65 27a1.2 1.2 0 1 0 .01 0Z'} />
          <path fill={land.night[0]} d={FAR} />
          <path fill={land.night[1]} d={HILL} />
        </g>
      )}
    </svg>
  )
}

/* ---------- which tools there are ---------- */

/** The Toolbox once more, small enough to rearrange. An empty place looks like a bone that is still to come. */
function Toolbox() {
  const s = useApp((x) => x)
  const tap = (id: (typeof TOOLS)[number]['id'], name: string) => {
    const old = get()
    if (!r.has(old, id)) return set((x) => r.takeOut(x, id))
    if (id === 'music') stop()
    set((x) => r.putAway(x, id))
    if (old.timer && !get().timer) offerUndo(`${name} is put away, and its clock stopped`, (x) => ({ ...r.takeOut(x, id), timer: old.timer, seat: old.seat }))
  }
  return (
    <Group name="Your toolbox" id="toolbox">
      <div className="shelf">
        <p className="note">Tap away what you don’t use. Whatever is in it stays safe.</p>
        <div className="slots-2" role="group" aria-label="Tools">
          {TOOLS.map((t) => (
            <button key={t.id} type="button" role="switch" aria-checked={r.has(s, t.id)} className={`slot pressable tile-${t.tile}`} onClick={() => tap(t.id, t.name)}>
              <b>{t.name}</b>
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                <circle cx="12" cy="12" r="11" />
                <path d="M7 12.6L10.4 16L17 8.8" />
              </svg>
            </button>
          ))}
        </div>
      </div>
    </Group>
  )
}

/* ---------- how a day goes ---------- */

function Day() {
  const asks = useApp((s) => s.asks)
  const round = useApp((s) => s.round)
  const tells = useApp((s) => s.tells)
  const [leave, setLeave] = useState(mayNotify)
  const ai = useAi(true)
  const [looking, setLooking] = useState(false)
  const pick = (n: number) => set((s) => ({ ...s, round: n }))
  const lookAgain = async () => {
    setLooking(true)
    // Long enough to be seen, even if the answer comes at once.
    await Promise.all([aiReady(true), wait(500)])
    setLooking(false)
  }
  return (
    <Group name="Your day" id="day">
      <ul className="settings card">
        <li>
          <Switch on={asks} label="Ask about my energy" hint={asks ? 'Once a day, so the list fits' : 'Not asked. Five tasks, every day'} onChange={(on) => set((s) => r.askEnergy(s, on))} />
        </li>
        <li>
          <div className="setting setting-more">
            <span>
              <b>Focus rounds</b>
              <span className="note">Also for studying together</span>
            </span>
            <Minutes value={round} onPick={pick}>
              <Typed value={round} face={`${round} min`} onPick={pick}>
                <b>{round}</b> min
              </Typed>
            </Minutes>
            <Choices label="Focus rounds" options={ROUNDS.map((n) => ({ name: `${n} min`, value: n }))} value={round} onPick={pick} />
          </div>
        </li>
        {leave !== 'none' && (
          <li>
            <Switch
              on={tells && leave === 'yes'}
              off={leave === 'no'}
              label="Tell me when time is up"
              hint={leave === 'no' ? 'Your browser blocks its notes for this page' : 'A note from your browser, while this page is open'}
              onChange={async (on) => {
                const now = on ? await askNotify() : leave
                setLeave(now)
                set((s) => ({ ...s, tells: on && now === 'yes' }))
              }}
            />
          </li>
        )}
        {ai !== 'never' && <li>
          {ai === 'none' ? (
            <Action label="Help from an AI" hint={looking ? 'One moment, Biscuit is looking for it…' : 'Not reachable right now. Tap to try again. Until then Biscuit does it all by himself.'} onClick={() => !looking && void lookAgain()} />
          ) : (
            <Switch on={ai === 'on'} label="Help from an AI" hint={`${helper().name === 'Claude' ? 'Claude' : 'It'} sorts, shrinks and listens. Off unless you say so`} onChange={(on) => (on ? void openConsent() : set((s) => ({ ...s, ai: 'off' })))} />
          )}
        </li>}
      </ul>
    </Group>
  )
}

/* ---------- an account ---------- */

/** Only there where the site has a database. While nobody knows yet, it can be tried. */
function Yours({ onLeave }: { onLeave: (how: 'out' | 'gone') => void }) {
  const { ready, who, saved } = useAccount()
  useEffect(() => void lookUp(), [])
  if (ready === false) return null
  return (
    <Group name="Your account" id="account">
      <ul className="settings card">
        {who ? (
          <>
            <li>
              <div className="setting">
                <span>
                  <b>{who}</b>
                  <span className="note">{saved ? 'Everything is saved, for all your devices.' : 'Something new is on its way to your account…'}</span>
                </span>
              </div>
            </li>
            <li>
              <Action label="Log out" hint="Your day stays in your account" onClick={() => onLeave('out')} />
            </li>
            <li>
              <Action label="Delete my account" hint="This device keeps its copy" onClick={() => onLeave('gone')} />
            </li>
          </>
        ) : (
          <li>
            <Action label="Sign up or log in" hint="Your tasks and bones, on every device" onClick={() => go('enter')} />
          </li>
        )}
      </ul>
    </Group>
  )
}

function LogOut({ onClose }: { onClose: () => void }) {
  const note = useApp((s) => s.note.trim() !== '')
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState(false)
  const leave = async () => {
    if (busy) return
    setBusy(true)
    setNo(false)
    stop()
    const t = await logOut()
    setBusy(false)
    if (t) return setNo(true)
    onClose()
    go('door', null, { replace: true, way: -1 })
    say('Logged out. Your day waits in your account.')
  }
  return (
    <Sheet title="Log out?" onClose={onClose}>
      <p>Your day stays safe in your account and leaves this device.{note && ' What you wrote in the Safe Corner is only here. It goes too, so copy it first if you want to keep it.'}</p>
      {no && (
        <p className="note gap-s" role="alert">
          <b>Biscuit can’t reach your account right now, and nothing should get lost. Try again in a moment.</b>
        </p>
      )}
      <div className="pair gap-m">
        <Button look="line" onClick={onClose}>
          Stay
        </Button>
        <Button className="btn-small" aria-disabled={busy || undefined} onClick={() => void leave()}>
          {busy ? 'One moment…' : 'Log out'}
        </Button>
      </div>
    </Sheet>
  )
}

const GONE: Partial<Record<Trouble, string>> = { wrong: 'That’s not your password.', busy: 'Those were many tries. Take a short break, then try again.' }

function Remove({ onClose }: { onClose: () => void }) {
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<string | null>(null)
  const field = useRef<HTMLInputElement>(null)
  const remove = async () => {
    if (busy) return
    setBusy(true)
    const t = password ? await removeAccount(password) : 'wrong'
    setBusy(false)
    if (t) {
      setNo(GONE[t] ?? 'Biscuit can’t reach your account right now. Try again in a moment.')
      return field.current?.focus()
    }
    onClose()
    say('Your account is gone. Your day is still here.')
  }
  return (
    <Sheet title="Delete your account?" onClose={onClose}>
      <p>Your name, your password and your saved day leave the server for good. What is on this device stays here.</p>
      <form
        className="gap-m"
        onSubmit={(e) => {
          e.preventDefault()
          void remove()
        }}
      >
        <Field label="Your password" field={field} no={no} name="password" type="password" value={password} onText={setPassword} maxLength={200} autoComplete="current-password" enterKeyHint="done" />
        <div className="pair gap-m">
          <Button look="line" onClick={onClose}>
            Keep it
          </Button>
          <Button type="submit" className="btn-small" aria-disabled={busy || undefined}>
            {busy ? 'One moment…' : 'Delete it'}
          </Button>
        </div>
      </form>
    </Sheet>
  )
}

/* ---------- what belongs to you ---------- */

function save() {
  const blob = new Blob([JSON.stringify({ nudgeling: 2, saved: new Date().toISOString(), state: get() }, null, 1)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `nudgeling-${dayOf(Date.now())}.json`
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  say('Saved. Keep the file somewhere safe.')
}

async function bringBack(f: File) {
  try {
    const raw = JSON.parse(await f.text())
    if (raw?.nudgeling !== 2 || typeof raw.state !== 'object') throw new Error('other file')
    const old = get()
    set(() => r.arrive({ ...clean(raw.state, dayOf(now())), ahead: old.ahead, met: true }, now()))
    offerUndo('Your copy is back', () => old)
    closeSide()
  } catch {
    say('That file isn’t a Nudgeling copy.')
  }
}

function Things({ onStartOver }: { onStartOver: () => void }) {
  const phone = useInstall()
  const { who } = useAccount()
  const file = useRef<HTMLInputElement>(null)
  return (
    <Group name="Your things" id="things">
      <ul className="settings card">
        <li>
          <Action label="How it works" hint="Biscuit shows you around" onClick={() => go('hello', 'around')} />
        </li>
        {phone === 'ask' && (
          <li>
            <Action label="Keep it like an app" hint="On your home screen, and it opens offline" onClick={install} />
          </li>
        )}
        {phone === 'show' && (
          <li>
            <div className="setting">
              <span>
                <b>Keep it like an app</b>
                <span className="note">Tap Share, then “Add to Home Screen”. Safari forgets websites after a week away, but not apps.</span>
              </span>
            </div>
          </li>
        )}
        <li>
          <Action label="Save a copy" hint="A file with everything, to keep or move" onClick={save} />
        </li>
        <li>
          <Action label="Bring back a copy" hint="From a file you saved before" onClick={() => file.current?.click()} />
          <input ref={file} type="file" accept="application/json,.json" className="sr" tabIndex={-1} aria-hidden="true" onChange={(e) => (e.target.files?.[0] && void bringBack(e.target.files[0]), (e.target.value = ''))} />
        </li>
        <li>
          <Action label="Start over" hint={who ? 'Empties this device and your account' : 'Empties everything on this device'} onClick={onStartOver} />
        </li>
      </ul>
      <p className="note side-end">
        {isSaving() ? `No tracking. Your list lives in this browser${who ? ' and in your account. The Safe Corner stays only here.' : ', and nowhere else.'}` : 'This browser doesn’t keep anything, so your list is gone when you close it.'}
      </p>
      <p className="note side-end">
        <a href={DEMO ? './#/today' : './?demo#/today'}>{DEMO ? 'Leave the sample day' : 'Look at a sample day'}</a>
      </p>
    </Group>
  )
}

/* ---------- the parts ---------- */

function Group({ name, id, children }: { name: string; id?: string; children: ReactNode }) {
  return (
    <section className="side-group" id={id && `side-${id}`}>
      <h3 className="label">{name}</h3>
      {children}
    </section>
  )
}

/** `off`: it cannot be switched here, and the hint says why. */
const Action = ({ label, hint, onClick }: { label: string; hint: string; onClick: () => void }) => (
  <button type="button" className="setting" onClick={onClick}>
    <span>
      <b>{label}</b>
      <span className="note">{hint}</span>
    </span>
  </button>
)

/* ---------- pushed away with a finger ---------- */

/** To the left, the way it came. Up and down still scrolls, and a tap is still a tap. */
function useSwipe(el: RefObject<HTMLDialogElement | null>) {
  useEffect(() => {
    const d = el.current!
    let finger = -1
    let from = { x: 0, y: 0, t: 0 }
    let by = 0
    let pulling = false
    let until = 0

    const down = (e: PointerEvent) => {
      if (finger !== -1 || e.pointerType === 'mouse') return
      finger = e.pointerId
      from = { x: e.clientX, y: e.clientY, t: e.timeStamp }
      by = 0
      pulling = false
    }
    const move = (e: PointerEvent) => {
      if (e.pointerId !== finger) return
      const x = e.clientX - from.x
      const y = e.clientY - from.y
      if (!pulling) {
        if (Math.hypot(x, y) < 10) return
        if (x > 0 || -x < 1.2 * Math.abs(y)) return void (finger = -1)
        pulling = true
        from = { x: e.clientX, y: e.clientY, t: e.timeStamp }
        d.setPointerCapture(finger)
        d.style.transition = 'none'
        return
      }
      by = Math.min(0, x)
      d.style.transform = `translateX(${by}px)`
    }
    const up = (e: PointerEvent) => {
      if (e.pointerId !== finger) return
      finger = -1
      if (!pulling) return
      pulling = false
      until = e.timeStamp + 80
      const quick = -by / Math.max(1, e.timeStamp - from.t) > 0.11 && by < -20
      if (e.type === 'pointerup' && (quick || -by > d.offsetWidth * 0.35)) closeSide()
      else d.style.transition = d.style.transform = ''
    }
    // The end of a push is not a tap on whatever is under the finger.
    const tap = (e: MouseEvent) => {
      if (e.timeStamp > until) return
      e.stopPropagation()
      e.preventDefault()
    }
    d.addEventListener('pointerdown', down)
    d.addEventListener('pointermove', move)
    d.addEventListener('pointerup', up)
    d.addEventListener('pointercancel', up)
    d.addEventListener('click', tap, true)
    return () => {
      d.removeEventListener('pointerdown', down)
      d.removeEventListener('pointermove', move)
      d.removeEventListener('pointerup', up)
      d.removeEventListener('pointercancel', up)
      d.removeEventListener('click', tap, true)
    }
  }, [el])
}
