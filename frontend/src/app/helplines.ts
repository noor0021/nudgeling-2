/**
 * Who to call, by the time zone of the device. Only numbers that were checked on the helpline's
 * own page or a government page (29 December 2026). Everyone else gets findahelpline.com, which
 * covers most countries.
 */
type Help = { lines: { label: string; href: string }[]; note: string | null; urgent: string }

const URGENT = 'In danger right now? Call your local emergency number.'

const INDIA: Help = { lines: [{ label: 'Call Tele-MANAS, 14416', href: 'tel:14416' }], note: 'Free, day and night, in many languages.', urgent: 'In danger right now? Call 112.' }
const US: Help = { lines: [{ label: 'Call or text 988', href: 'tel:988' }], note: 'Free and confidential, day and night.', urgent: 'In danger right now? Call 911.' }
const CANADA: Help = { lines: [{ label: 'Call or text 988', href: 'tel:988' }], note: 'Day and night, every day of the year.', urgent: URGENT }
const UK: Help = { lines: [{ label: 'Call Samaritans, 116 123', href: 'tel:116123' }], note: 'Free, day or night, every day of the year.', urgent: 'In danger right now? Call 999 or 112.' }
const AUSTRALIA: Help = { lines: [{ label: 'Call Lifeline, 13 11 14', href: 'tel:131114' }], note: 'Day and night. You can also text 0477 13 11 14.', urgent: 'In danger right now? Call 000.' }
const NEW_ZEALAND: Help = { lines: [{ label: 'Call or text 1737', href: 'tel:1737' }], note: 'Any time, with a trained counsellor or peer support worker.', urgent: 'In danger right now? Call 111.' }
const ANYWHERE: Help = { lines: [], note: null, urgent: URGENT }

const CANADIAN = /^America\/(Toronto|Vancouver|Edmonton|Winnipeg|Halifax|St_Johns|Regina|Moncton|Montreal|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay|Thunder_Bay|Dawson)/
const AMERICAN = /^(America\/(New_York|Chicago|Denver|Los_Angeles|Phoenix|Detroit|Boise|Anchorage|Juneau|Indiana|Kentucky|Menominee|North_Dakota)|Pacific\/Honolulu|US\/)/

export function helpNear(zone = Intl.DateTimeFormat().resolvedOptions().timeZone): Help {
  if (/^Asia\/(Kolkata|Calcutta)$/.test(zone)) return INDIA
  if (CANADIAN.test(zone)) return CANADA
  if (AMERICAN.test(zone)) return US
  if (/^Europe\/(London|Belfast|Dublin|Isle_of_Man|Jersey|Guernsey)$/.test(zone)) return UK
  if (/^Australia\//.test(zone)) return AUSTRALIA
  if (/^Pacific\/(Auckland|Chatham)$/.test(zone)) return NEW_ZEALAND
  return ANYWHERE
}
