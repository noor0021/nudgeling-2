/**
 * Some words are not a task. Someone who types "hurt myself" must never read "Do the easiest
 * part first". They get kind words and a way to a real person instead: see screens/Care.tsx.
 *
 * It looks on the device, only at what is about to become a task, a habit or a parked thought.
 * It is a safety net and not a diagnosis: when it is wrong, "I meant something else" goes on.
 */

/** Finds free, real helplines for the country of the reader. */
export const HELPLINE = 'https://findahelpline.com'

/** In first person, or about hurting someone. Matched without capitals, accents and apostrophes. */
const HEAVY = [
  /\b(kill|killing|hurt|hurting|harm|harming|hang|hanging|drown|drowning|stab|stabbing|shoot|shooting|poison|poisoning|starve|starving|cutting) my ?self\b/,
  /\bcut my ?self\b(?! (some|a) )/, // but "cut myself some slack" is good advice
  /\bend(ing)? (my (own )?life|it all)\b/,
  /\btak(e|ing) my (own )?life\b(?! (sciences?|insurance|skills|drawing|story|jacket))/,
  /\b(want|wanna|need|ready|going|gonna|plan|planning|wish|hope) (to )?(just )?(die|be dead)\b/,
  /\bi (will|should|must|could|might) (just )?die\b/,
  /\bwish i (was|were) (dead|never born)\b/,
  /\b(dont|do not|never) (want to|wanna) (live|be alive|exist|wake up)\b(?! (early|at|so|before|for|in|with|on|near|off|alone|there|here with))/,
  /\b(no|any) (reason|point) (to live|to be alive|in living|living)\b|\bnothing to live for\b/,
  /\bsuicid(e|al) (notes?|plans?|methods?|pills)\b|\bways? to (die|kill my ?self)\b/,
  /\bjump(ing)? (off|from|in front of) (a |the |my )?(bridge|roof|building|balcony|window|cliff|train|metro|car)\b/,
  /\bmak(e|ing) my ?self (sick|vomit|throw up|puke)\b/,
  /\b(kill|killing|murder|stab|poison) (him|her|them|someone|somebody|everyone|people|my (mom|mum|mother|dad|father|parents|brother|sister|family|wife|husband|boyfriend|girlfriend|ex|teacher|professor|roommate|flatmate|classmates?|boss|friends?))\b(?! with kindness)/,
  /\bkys\b/,
  // the same in Hindi, typed in English letters
  /\b(khud ?kushi|aa?tma? ?hatya)\b|\bmar (jaa?na|jaun?|jaunga|jaungi)\b|\bmarna (hai|chah\w+)\b|\bjee?na nahi\b/,
]
const HEAVY_HINDI = /आत्महत्या|खुदकुशी|ख़ुदकुशी|मरना है|मरना चाहत|मर जाना|जीना नहीं/

/** These are also subjects at school. */
const HEAVY_UNLESS_STUDIED = /\bsuicid(e|al)\b|\bself ?-?harm(ing)?\b|\boverdos(e|ed|ing)\b/
const STUDIED =
  /\b(essays?|papers?|reports?|read|reading|chapters?|notes|lectures?|presentation|slides?|posters?|prevention|awareness|research|articles?|books?|novel|play|films?|movie|seminar|assignment|project|quiz|exams?|revise|revision|sociology|psychology|pharmacology|durkheim|hamlet|squad)\b/

export function heavy(text: string): boolean {
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’']/g, '').replace(/\s+/g, ' ').trim()
  if (HEAVY.some((r) => r.test(t)) || HEAVY_HINDI.test(text)) return true
  if (/\bkms\b/.test(t) && !/\d ?kms\b/.test(t)) return true // "kill myself", unless it is a distance
  return HEAVY_UNLESS_STUDIED.test(t) && !STUDIED.test(t)
}
