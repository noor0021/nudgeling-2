import { useEffect, useId, useRef, useState, type FormEvent, type InputHTMLAttributes, type ReactNode, type RefObject } from 'react'
import { get } from '../app/store.ts'
import { enter, goWithout, lastWho, lookUp, useAccount, type Trouble } from '../app/account.ts'
import { Button, Page, Stage } from '../ui/kit.tsx'
import { Bubble } from '../ui/Bubble.tsx'
import { go } from '../ui/route.ts'
import { say } from '../ui/toast.ts'
import { biscuit } from '../world/stage.ts'
import type { Mood } from '../world/Biscuit.tsx'

type How = 'signup' | 'login'
const WORDS: Record<How, { title: string; sub: string; says: string; button: string; other: string; note: string }> = {
  signup: { title: 'Sign up', sub: 'Your tasks and bones, on every device.', says: 'I’ll look after them for you.', button: 'Sign up', other: 'Log in', note: 'At least 8 characters. Remember it well: there’s no email to reset it.' },
  login: { title: 'Log in', sub: 'Your day is waiting for you.', says: 'There you are! I missed you.', button: 'Log in', other: 'Sign up', note: '' },
}

/** What went wrong, and what helps. Where it says it: at the field it is about, or above the button. */
const NO: Record<Trouble, { at: 'name' | 'age' | 'password' | 'all'; says: string }> = {
  name: { at: 'name', says: 'A name has 2 to 40 letters or numbers.' },
  age: { at: 'age', says: 'How old are you, in whole years? Like 19.' },
  taken: { at: 'name', says: 'This name is taken. If it’s yours, tap “Log in” at the top. If not, add a number.' },
  password: { at: 'password', says: 'At least 8 characters, and not the same as your name.' },
  wrong: { at: 'password', says: 'This name and this password don’t belong together.' },
  busy: { at: 'all', says: 'Those were many tries. Take a short break, then try again.' },
  away: { at: 'all', says: 'Biscuit can’t reach your account right now. Try again, or continue without one.' },
}

/**
 * The page to sign up or to log in, between the first page and the app. Nobody has to: everything
 * works without an account too, only on this device alone. Biscuit does not look at passwords.
 */
export function Enter({ arg }: { arg: string | null }) {
  const [how, setHow] = useState<How>(arg === 'login' || lastWho() ? 'login' : 'signup')
  const [name, setName] = useState(lastWho)
  const [age, setAge] = useState('')
  const [password, setPassword] = useState('')
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState<'name' | 'password' | null>(null)
  const [busy, setBusy] = useState(false)
  const [no, setNo] = useState<Trouble | null>(null)
  const fields = { name: useRef<HTMLInputElement>(null), age: useRef<HTMLInputElement>(null), password: useRef<HTMLInputElement>(null) }
  const { ready, who } = useAccount()
  const w = WORDS[how]

  const on = () => go(get().met ? 'today' : 'hello', null, { replace: true, way: 1 })
  useEffect(() => void lookUp(), [])
  // There are no accounts here, or somebody is logged in already: then this page is not needed.
  useEffect(() => {
    if (!busy && (who || ready === false)) on()
  }, [ready, who])

  const trouble = (t: Trouble) => {
    setNo(t)
    const { at } = NO[t]
    if (at !== 'all') fields[at].current?.focus()
  }
  const send = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    if ([...name.trim()].length < 2) return trouble('name')
    if (how === 'signup' && !(Number(age) >= 5 && Number(age) <= 120)) return trouble('age')
    if (how === 'signup' ? [...password].length < 8 : !password) return trouble(how === 'signup' ? 'password' : 'wrong')
    setNo(null)
    setBusy(true)
    const t = await enter(how, name, password, how === 'signup' ? Number(age) : undefined)
    setBusy(false)
    if (t) return trouble(t)
    void biscuit('hop')
    if (get().met) say(how === 'login' ? 'Welcome back! Everything is here.' : 'Your day is safe in your account now.')
    on()
  }
  const turn = () => {
    setHow(how === 'signup' ? 'login' : 'signup')
    setNo(null)
  }

  const hides = at === 'password' && !busy
  const mood: Mood = hides ? (open ? 'peek' : 'shy') : busy || name ? 'listen' : 'happy'
  const says = hides ? (open ? 'Oops, only one eye!' : 'I’m not looking!') : w.says
  // The field for the age is too narrow for a sentence, so that one stands above the button too.
  const all = no && (NO[no].at === 'all' || NO[no].at === 'age') ? NO[no].says : null
  return (
    <Page scene="hello" nav={false} title={w.title} sub={w.sub} home="door" biscuit={{ mood }} className="hello enter" action={<button type="button" className="head-action enter-other" onClick={turn}>{w.other}</button>}>
      <form
        id="enter"
        className={how === 'signup' ? 'with-age' : undefined}
        onSubmit={(e) => void send(e)}
        onFocus={(e) => setAt(e.target instanceof HTMLInputElement ? (e.target.name === 'password' ? 'password' : 'name') : at)}
        onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setAt(null)}
        noValidate
      >
        <Field label="Name" field={fields.name} no={no && NO[no].at === 'name' ? NO[no].says : null} name="username" value={name} onText={setName} maxLength={40} autoComplete="username" autoCapitalize="none" enterKeyHint="next" placeholder="Any name you like" />
        {how === 'signup' && (
          <Field label="Age" field={fields.age} no={no && NO[no].at === 'age' ? NO[no].says : null} noAt="enter-no" name="age" value={age} onText={(v) => setAge(v.replace(/\D/g, ''))} maxLength={3} inputMode="numeric" autoComplete="off" enterKeyHint="next" />
        )}
        <Field
          label="Password"
          field={fields.password}
          no={no && NO[no].at === 'password' ? NO[no].says : null}
          note={w.note}
          name="password"
          type={open ? 'text' : 'password'}
          value={password}
          onText={setPassword}
          maxLength={200}
          autoComplete={how === 'signup' ? 'new-password' : 'current-password'}
          enterKeyHint="go"
        >
          <button type="button" className="field-eye" aria-label={open ? 'Hide the password' : 'Show the password'} onClick={() => (setOpen(!open), fields.password.current?.focus())}>
            {open ? 'Hide' : 'Show'}
          </button>
        </Field>
      </form>
      <Stage>
        <Bubble key={says}>{says}</Bubble>
      </Stage>
      <p id="enter-no" className="note enter-no" role="alert">
        {all}
      </p>
      <Button type="submit" form="enter" aria-disabled={busy || undefined}>
        {busy ? 'One moment…' : w.button}
      </Button>
      <Button look="text" className="gap-12" onClick={() => (goWithout(), on())}>
        Continue without an account
      </Button>
    </Page>
  )
}

type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & { label: string; field: RefObject<HTMLInputElement | null>; onText: (v: string) => void; note?: string; no: string | null; noAt?: string; children?: ReactNode }

/** One line to type in. What is wrong with it takes the place of its note, unless it is said elsewhere (`noAt`). */
export function Field({ label, field, onText, note, no, noAt, children, ...rest }: FieldProps) {
  const id = useId()
  const words = noAt ? note : (no ?? note)
  return (
    <div className="field">
      <label htmlFor={id} className="label">
        {label}
      </label>
      <div className="field-in">
        <input id={id} ref={field} spellCheck={false} autoCorrect="off" aria-invalid={no ? true : undefined} aria-describedby={no && noAt ? noAt : words ? `${id}-note` : undefined} onChange={(e) => onText(e.target.value)} {...rest} />
        {children}
      </div>
      {words && (
        <p key={no} id={`${id}-note`} className="note field-note" role={no ? 'alert' : undefined} data-no={no ? '' : undefined}>
          {words}
        </p>
      )}
    </div>
  )
}
