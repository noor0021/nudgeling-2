import { suggest } from './steps.ts'

/**
 * Sorting a messy pile of words on the phone itself. It cannot read between the lines like a
 * person would, but it can cut the pile into pieces and find a first step for each.
 */
export type Pile = { tasks: { title: string; step: string; note: string; due: string | null }[]; thoughts: string[]; say: string }

const OPENING = /^(?:(?:and|also|then|plus|oh|ok|so|but|um|maybe|ugh)\b[\s,]*)*(?:(?:i|we)(?:'ve| have)? (?:still )?(?:need|needs|have|got|want|ought|gotta|must|should|forgot|keep forgetting)(?: got)?(?: to)?\s+|(?:i|we) (?:should|must|gotta)(?: really)?\s+|gotta\s+|need to\s+|have to\s+|must\s+|remember to\s+|don't forget to\s+|don't forget\s+|to ?do:?\s+)?/i
/** Things people think rather than do. */
const THOUGHT = /^(i(?:'m| am| feel| think| hate| wish| wonder| can't| never| always| don't| didn't| haven't)\b|(?:am|do|does|will|would|can|could|should) (?:i|we|it|they|he|she)\b|is (?:it|this|that)\b|what if\b|why\b|how\b|everything\b|nothing\b|it(?:'s| is)\b|my (?:head|brain|mind)\b)/i
/** "I never answered Sam" is something to do, in disguise. */
const UNDONE = /^(?:\W*(?:and|but|also|ugh|oh|plus)\b[\s,]*)*(?:i|we) (?:still )?(?:never|haven't|have not|didn't|did not)(?: even)? (\w+)\b(.*?)(?: yet| at all| either)?$/i
const AGAIN: Record<string, string> = {
  answered: 'answer', replied: 'reply', called: 'call', texted: 'text', emailed: 'email', messaged: 'message', sent: 'send', written: 'write', wrote: 'write',
  finished: 'finish', started: 'start', done: 'do', submitted: 'submit', handed: 'hand', read: 'read', studied: 'study', printed: 'print', paid: 'pay', booked: 'book',
  bought: 'buy', returned: 'return', cleaned: 'clean', tidied: 'tidy', washed: 'wash', packed: 'pack', opened: 'open', fixed: 'fix', applied: 'apply', registered: 'register',
}
const DO = new Set(Object.values(AGAIN))
const hidden = (words: string): string | null => {
  const m = UNDONE.exec(words)
  const verb = m && (AGAIN[m[1].toLowerCase()] ?? (DO.has(m[1].toLowerCase()) ? m[1].toLowerCase() : null))
  return m && verb && m[2].trim() ? `${verb}${m[2]}` : null
}
const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday']

const two = (n: number) => String(n).padStart(2, '0')
/** "friday", "tomorrow": the next one from `today`. */
export function dayIn(words: string, today: string): string | null {
  const at = new Date(`${today}T12:00`)
  const plus = (n: number) => {
    const d = new Date(at)
    d.setDate(d.getDate() + n)
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
  }
  const t = words.toLowerCase()
  if (/\b(today|tonight)\b/.test(t)) return today
  if (/\btomorrow\b/.test(t)) return plus(1)
  const m = /\b(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/.exec(t)
  return m ? plus((DAYS.indexOf(m[1]) - at.getDay() + 7) % 7 || 7) : null
}

const WHEN = /[\s,]*\(?\b(?:is |it's |that's )?(?:due|by|until|before|for|on)?\s*(?:this |next |on )?(?:today|tonight|tomorrow|(?:sun|mon|tues|wednes|thurs|fri|satur)day)\b\)?\s*$/i

export function sortHere(text: string, today: string): Pile {
  const pieces = text
    .replace(/[’`]/g, "'")
    .split(/[\n;•·]+|(?<=[.!?])\s+|,\s*(?:and\s+)?|\s+(?:and then|and also|then i|also i|plus i)\s+|\s+and\s+(?=(?:i|call|email|text|write|read|do|clean|buy|finish|start|pay|book|wash|reply|send|study|fix|get|go)\b)/i)
    .map((x) => x.replace(/^[\s\-*–—\d.)]+(?=\D)/, '').replace(/[\s.!,…]+$/, '').trim())
    .filter((x) => x.length > 1)
  const tasks: Pile['tasks'] = []
  const thoughts: string[] = []
  const said = new Set<string>()
  for (const raw of pieces) {
    const due = dayIn(raw, today)
    const found = hidden(raw)
    let title = found ?? raw.replace(OPENING, '').trim()
    if (!found && (THOUGHT.test(title) || title.endsWith('?'))) {
      if (thoughts.length < 6) thoughts.push(raw[0].toUpperCase() + raw.slice(1))
      continue
    }
    if (due) title = title.replace(WHEN, '').trim() || title
    title = title[0]?.toUpperCase() + title.slice(1)
    const key = title.toLowerCase()
    if (title.length < 2 || said.has(key)) continue
    said.add(key)
    if (tasks.length < 8) tasks.push({ title: title.slice(0, 80), step: suggest(title)[0], note: '', due })
    else if (thoughts.length < 12) thoughts.push(title)
  }
  return { tasks, thoughts, say: tasks.length ? 'Out of your head and onto paper. Pick what you like.' : 'Nothing here has to be done. It’s good that it’s out.' }
}
