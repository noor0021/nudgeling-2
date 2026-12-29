import { useRef, useState } from 'react'
import { DEMO, get, isSaving, set, startOver, useApp } from '../app/store.ts'
import { arrive } from '../app/rules.ts'
import { clean } from '../app/state.ts'
import { dayOf, now } from '../app/time.ts'
import { Button, Page, Sheet, Stage } from '../ui/kit.tsx'
import { go } from '../ui/route.ts'
import { offerUndo, say } from '../ui/toast.ts'
import { stop } from '../ui/music.ts'
import { bark, unlock } from '../ui/sounds.ts'
import { install, useInstall } from '../ui/install.ts'
import { helper, openConsent, useAi } from './Ai.tsx'

export function Settings() {
  const sounds = useApp((s) => s.sounds)
  const ai = useAi()
  const phone = useInstall()
  const [asking, setAsking] = useState(false)
  const file = useRef<HTMLInputElement>(null)

  const save = () => {
    const blob = new Blob([JSON.stringify({ nudgeling: 2, saved: new Date().toISOString(), state: get() }, null, 1)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `nudgeling-${dayOf(Date.now())}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    say('Saved. Keep the file somewhere safe.')
  }
  const restore = async (f: File) => {
    try {
      const raw = JSON.parse(await f.text())
      if (raw?.nudgeling !== 2 || typeof raw.state !== 'object') throw new Error('other file')
      const old = get()
      set(() => arrive({ ...clean(raw.state, dayOf(now())), ahead: old.ahead, met: true }, now()))
      offerUndo('Your copy is back', () => old)
    } catch {
      say('That file isn’t a Nudgeling copy.')
    }
  }
  return (
    <Page scene="plain" cards home="tools" title="Settings" sub={ai === 'on' ? 'Kept on this device. The AI sees only what you ask it.' : 'Everything stays on this device.'}>
      <ul className="settings card">
        <li>
          <Switch
            on={sounds}
            label="Sounds"
            hint="Barks, bells and a bright note for a bone"
            onChange={(on) => {
              set((s) => ({ ...s, sounds: on }))
              if (on) {
                unlock()
                void bark()
              }
            }}
          />
        </li>
        <li>
          {ai === 'none' ? (
            <div className="setting">
              <span>
                <b>Help from an AI</b>
                <span className="note">Not reachable right now. Biscuit does it all on your phone.</span>
              </span>
            </div>
          ) : (
            <Switch on={ai === 'on'} label="Help from an AI" hint={`${helper().name === 'Claude' ? 'Claude' : 'It'} sorts, shrinks and listens. Off unless you say so`} onChange={(on) => (on ? void openConsent() : set((s) => ({ ...s, ai: 'off' })))} />
          )}
        </li>
        <li>
          <button type="button" className="setting" onClick={() => go('hello')}>
            <span>
              <b>How it works</b>
              <span className="note">Meet Biscuit again</span>
            </span>
          </button>
        </li>
      </ul>
      <ul className="settings card gap-12">
        {phone === 'ask' && (
          <li>
            <button type="button" className="setting" onClick={install}>
              <span>
                <b>Keep it like an app</b>
                <span className="note">On your home screen, and it opens offline</span>
              </span>
            </button>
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
          <button type="button" className="setting" onClick={save}>
            <span>
              <b>Save a copy</b>
              <span className="note">A file with everything, to keep or move</span>
            </span>
          </button>
        </li>
        <li>
          <button type="button" className="setting" onClick={() => file.current?.click()}>
            <span>
              <b>Bring back a copy</b>
              <span className="note">From a file you saved before</span>
            </span>
          </button>
          <input ref={file} type="file" accept="application/json,.json" className="sr" tabIndex={-1} aria-hidden="true" onChange={(e) => (e.target.files?.[0] && void restore(e.target.files[0]), (e.target.value = ''))} />
        </li>
        <li>
          <button type="button" className="setting" onClick={() => setAsking(true)}>
            <span>
              <b>Start over</b>
              <span className="note">Empties everything on this device</span>
            </span>
          </button>
        </li>
      </ul>
      <p className="note center gap-m">{isSaving() ? 'No account and no tracking. Your list lives in this browser.' : 'This browser doesn’t keep anything, so your list is gone when you close it.'}</p>
      <p className="note center gap-s">
        <a href={DEMO ? './#/today' : './?demo#/today'}>{DEMO ? 'Leave the sample day' : 'Look at a sample day'}</a>
      </p>
      <Stage />
      {asking && (
        <Sheet title="Start over?" onClose={() => setAsking(false)}>
          <p>Your tasks, bones, habits and notes leave this device. There is no copy anywhere else, so save one first if you’re not sure.</p>
          <div className="pair gap-m">
            <Button look="line" onClick={() => setAsking(false)}>
              Keep it all
            </Button>
            <Button
              className="btn-small"
              onClick={() => {
                const old = get()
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
    </Page>
  )
}

function Switch({ on, label, hint, onChange }: { on: boolean; label: string; hint: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} className="setting" onClick={() => onChange(!on)}>
      <span>
        <b>{label}</b>
        <span className="note">{hint}</span>
      </span>
      <i className="switch" aria-hidden="true" />
    </button>
  )
}
