/**
 * A first step for the things students put off, found on the phone itself. It answers at once,
 * without the internet, and stands in whenever Claude is off, slow or not needed.
 *
 * Every first step is something the hands can do in under two minutes, with nothing to decide.
 */
type Detail = { where: string | null; who: string | null }
type Kind = { is: RegExp; steps: (d: Detail) => string[] }

/** Without capitals and accents, so "Résumé" is found too. */
export const plain = (t: string) => t.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/[’`]/g, "'").trim()

export const WRITING = /\b(essays?|papers?|thesis|dissertation|reports?|drafts?|paragraphs?|introduction|conclusion|article|blog|speech|coursework|write|writing|journal)\b/

const NOT_A_NAME = /^(one|two|all|some|someone|people|back|about|for|to|the|a|my|that|this|them|him|her|it|everyone|messages?|emails?|texts?)$/i

/** "chapter 4" and "Priya", when the title says so. */
export function detail(title: string): Detail {
  const where = /\b(chapter|page|unit|section|lesson|question|problem|exercise|part|week|lecture) ?(\d+[a-z]?)\b/i.exec(title)
  // A second word belongs to the name only when it has a capital: "Priya Shah", not "Priya about".
  const who = /(?:^|\s)(?:[Ee]-?mail|[Tt]ext|[Cc]all|[Rr]ing|[Pp]hone|[Mm]essage|[Rr]eply to|[Ww]rite to|[Aa]sk|[Aa]nswer) (?:back )?((?:my |the |our )?[\p{L}.'’-]+(?: \p{Lu}[\p{L}'’-]+)?)/u.exec(title)?.[1] ?? null
  const last = who?.split(' ').at(-1) ?? ''
  return { where: where ? `${where[1].toLowerCase()} ${where[2]}` : null, who: who && !NOT_A_NAME.test(last) ? who : null }
}

/** Tried from top to bottom: the exact ones come before the broad ones. */
const KINDS: Kind[] = [
  { is: /\b(get up|out of bed|wake up)\b/, steps: () => ['Sit up', 'Put both feet on the floor', 'Let some light in', 'Drink a glass of water'] },
  { is: /\b(sleep|bedtime|to bed|nap|wind down)\b/, steps: () => ['Plug in your phone, away from the bed', 'Turn off the big light', 'Brush your teeth', 'Lie down. That is all'] },
  { is: /\b(go to|get to|attend|walk to|head to)\b.*\b(class|lecture|seminar|tutorial|lab|school|college|campus|library|office hours)\b/, steps: () => ['Look up the time and the room', 'Put your bag by the door', 'Put on your shoes', 'Walk out. The rest follows'] },
  { is: /\b(group (project|work|chat|meeting)|teammates?)\b/, steps: () => ['Open the group chat', 'Read the last five messages', 'Say which part you will take', 'Do five minutes of it'] },
  { is: /\b(cover letter|cv|resume|internships?|jobs?|scholarships?|apply|applications?|personal statement|linkedin|portfolio)\b/, steps: () => ['Open the page and look for the date', 'Fill in your name and email', 'Answer the shortest question', 'List what is still missing'] },
  { is: /\b(e-?mails?|reply|respond|text|dms?|whatsapp|messages?|inbox|answer (to )?\w+)\b/, steps: (d) => [d.who ? `Open a message to ${d.who}` : 'Open the message you have in mind', 'Type only the hello', 'Say the one thing that matters', 'Send it before you polish it'] },
  { is: /\b(call|phone|ring|appointment|dentist|doctor|gp|therapist|haircut)\b/, steps: (d) => [d.who ? `Find ${d.who}${/s$/i.test(d.who) ? '’' : '’s'} number` : 'Find the number', 'Write down your first sentence', 'Press call, or book it online', 'Write down what they said'] },
  { is: /\b(lab reports?|experiments?|lab write-?up)\b/, steps: () => ['Open your lab notes', 'Type the title and the aim', 'Copy your numbers into one table', 'Write one line about what surprised you'] },
  { is: /\b(slides?|presentation|powerpoint|deck|poster|pitch)\b/, steps: () => ['Open a blank presentation', 'Type a title nobody will see', 'Give three slides a heading', 'Put one line on the first one'] },
  { is: /\b(code|coding|program(ming)?|debug|bugs?|app|website|python|java(script)?|sql|leetcode|github|algorithms?|hackathon)\b/, steps: () => ['Open the project folder', 'Run it once, just as it is', 'Note in a comment what you want to change', 'Change one line and run it again'] },
  { is: /\b(problem sets?|psets?|problems?|equations?|exercises? \d*|worksheets?|past papers?|maths?|calculus|algebra|geometry|statistics|physics|chemistry)\b/, steps: (d) => [d.where ? `Turn to ${d.where}` : 'Turn to the first question', 'Copy it out by hand', 'Write down what you already know', 'Try one line, right or wrong'] },
  { is: /^(finish |start |do |my |the )*read(ing)?\b/, steps: (d) => [`Open it to ${d.where ?? 'the right page'}`, 'Read just the first paragraph', 'Read to the end of the page', 'Say one thing you remember'] },
  { is: WRITING, steps: () => ['Open a blank page and type the title', 'Write the worst first sentence you can', 'List three things you already know', 'Turn one of them into a paragraph'] },
  { is: /\b(exams?|tests?|quiz(zes)?|midterms?|finals?|revis(e|ion)|study(ing)?|memori[sz]e|notes|flash ?cards?|vocab(ulary)?)\b/, steps: () => ['Put your notes on the table', 'Choose one topic, the smallest', 'Read one page of it', 'Cover it and say it back'] },
  { is: /\b(read(ing)?|chapters?|book|textbook|novel|pages?)\b/, steps: (d) => [`Open it to ${d.where ?? 'the right page'}`, 'Read just the first paragraph', 'Read to the end of the page', 'Say one thing you remember'] },
  { is: /\b(lectures?|recording|video|webinar|podcast)\b/, steps: () => ['Open it and press pause', 'Write today’s date on a page', 'Play the first five minutes', 'Write down one thing you heard'] },
  { is: /\b(piano|guitar|violin|drums|sing(ing)?|practi[sc]e|rehearse|duolingo|spanish|french|german|hindi|japanese|language)\b/, steps: () => ['Get it out and in front of you', 'Do the easiest bit once', 'Pick one tricky spot', 'Do that spot slowly, three times'] },
  { is: /\b(laundry|washing|clothes|bed ?sheets|ironing)\b/, steps: () => ['Pick up one piece of clothing', 'Put one armful in the machine', 'Press start', 'Set a timer for when it ends'] },
  { is: /\b(dishes|dishwasher|washing up|kitchen|sink)\b/, steps: () => ['Put one plate in the sink', 'Turn on the warm tap', 'Wash just the cups', 'Stop after one song'] },
  { is: /\b(cook(ing)?|meal|dinner|lunch|breakfast|eat|food|bake)\b/, steps: () => ['Open the fridge and look', 'Choose the easiest thing', 'Put one pan or plate out', 'Eat it sitting down'] },
  { is: /\b(shower|bath|teeth|hair|get dressed|get ready|skincare)\b/, steps: () => ['Stand up', 'Turn on the tap', 'Stay for one song', 'Put on something soft'] },
  { is: /\b(clean(ing)?|tidy|room|bedroom|desk|declutter|vacuum|hoover|bathroom|wardrobe|closet|unpack|trash|bins?|bed)\b/, steps: () => ['Throw away one thing', 'Clear a spot as big as your hand', 'Put five things where they live', 'Open a window. Done'] },
  { is: /\b(gym|run(ning)?|jog|walk|work ?out|exercise|yoga|stretch(ing)?|swim|cycling|football|outside|fresh air)\b/, steps: () => ['Put on your shoes', 'Step outside, or onto the mat', 'Move for two minutes', 'Turn around whenever you like'] },
  { is: /\b(pay|bills?|bank|fees?|rent|tax(es)?|budget|forms?|paperwork|register|registration|enrol(l|ment)?|visa|passport|renew|insurance)\b/, steps: () => ['Open the page or find the letter', 'Read only what it asks for', 'Fill in the first box', 'Leave the rest where you can see it'] },
  { is: /\b(buy|shop(ping)?|groceries|order|return|parcel|pick up|collect)\b/, steps: () => ['Write down the one thing you need', 'Look in one shop', 'Put it in the basket', 'Pay, or choose a day for it'] },
  { is: /\b(pack(ing)?|suitcase|luggage|trip|travel|moving)\b/, steps: () => ['Put the open bag on the bed', 'Drop in your charger', 'Add clothes for one day', 'Write down what is missing'] },
  { is: /\b(plan(ning)?|organi[sz]e|schedule|timetable|calendar|decide|choose|research|look up|sort out)\b/, steps: () => ['Take one blank page', 'Write down everything, messy', 'Circle one thing', 'Do only that one'] },
  { is: /\b(assignment|homework|project|module|course|class|lab)\b/, steps: () => ['Open the instructions', 'Read them once, slowly', 'Underline what has to be handed in', 'Do the smallest part of it'] },
]

const ANYTHING: string[][] = [
  ['Put it in front of you', 'Look at it for one minute', 'Do the easiest bit', 'Decide if you want more'],
  ['Make a little space for it', 'Say out loud what comes first', 'Do only that', 'Write down what comes next'],
  ['Find the one thing you need for it', 'Leave it where you can see it', 'Work on it for one song', 'Set it out for next time'],
]

/** Four tiny steps. `again` counts how often another idea was wanted. */
export function suggest(title: string, again = 0): string[] {
  const t = plain(title)
  const d = detail(title)
  const sets = [...KINDS.filter((k) => k.is.test(t)).map((k) => k.steps(d)), ...ANYTHING]
  return [...sets[again % sets.length]]
}

/** For when even the first step is too much. Each one is smaller than the last. */
const SMALLER = ['Sit down where you would do it', 'Put it in front of you. Nothing else', 'Look at it for ten seconds', 'Put one hand on it']

export const smaller = (step: string, again = 0): string => {
  const others = SMALLER.filter((s) => s !== step)
  return others[again % others.length]
}
