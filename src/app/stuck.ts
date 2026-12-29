import { WRITING, plain, smaller, suggest } from './steps.ts'

/**
 * What can be in the way of starting, and the way in that fits it. Putting things off is mostly
 * about how a task feels (scary, boring, endless), not about planning. So Biscuit asks that first.
 */
export const WHY_IDS = ['big', 'where', 'scared', 'boring', 'tired', 'drift', 'later', 'low'] as const
export type Why = (typeof WHY_IDS)[number]

type Reason = {
  id: Why
  /** what the person says */
  name: string
  hint: string
  tile: string
  /** what Biscuit says back */
  title: string
  sub: string
  /** in "Looking back": what got them going */
  helped: string
}

export const WHYS: Reason[] = [
  { id: 'big', name: 'It’s too big', hint: 'I can’t see the end', tile: 'lavender', title: 'Then we cut it smaller', sub: 'You don’t need to see the end to begin.', helped: 'a smaller step' },
  { id: 'where', name: 'Where do I start?', hint: 'It’s all a blur', tile: 'yellow', title: 'Here’s a way in', sub: 'There is no wrong place to begin.', helped: 'a clear first step' },
  { id: 'scared', name: 'What if it’s bad?', hint: 'Scared to fail', tile: 'pink', title: 'Make it bad on purpose', sub: 'A bad page can be fixed. An empty one can’t.', helped: 'a messy version' },
  { id: 'boring', name: 'It’s so boring', hint: 'Anything but this', tile: 'blue', title: 'Boring is allowed', sub: 'We make it nicer, not longer.', helped: 'something to listen to' },
  { id: 'tired', name: 'I’m too tired', hint: 'Nothing left today', tile: 'green', title: 'Tired is a real reason', sub: 'Go gently, or let it rest. Both count.', helped: 'going gently' },
  { id: 'drift', name: 'I keep drifting off', hint: 'Phone, tabs, snacks', tile: 'paper', title: 'Company helps', sub: 'Biscuit watches the clock with you.', helped: 'company' },
  { id: 'later', name: 'Not the moment', hint: 'Later would be better', tile: 'yellow', title: 'When is a good moment?', sub: 'Tie it to something you do anyway.', helped: 'a better moment' },
  { id: 'low', name: 'I feel low', hint: 'It’s not the task', tile: 'lavender', title: 'Then the task can wait', sub: 'You come first. Biscuit agrees.', helped: 'a break first' },
]

export const reason = (id: string | null | undefined) => WHYS.find((w) => w.id === id) ?? null

/** Moments that come by themselves every day, so there is nothing to remember. */
export const MOMENTS = ['After I eat', 'When I get home', 'At my desk', 'After class', 'Before bed']

/**
 * The step for a reason: something the hands can do at once. `step` is where the task is now.
 * `asked` counts how often another idea was wanted.
 */
export function wayIn(why: Why, title: string, step: string, asked = 0): string {
  switch (why) {
    case 'big':
      return smaller(step, asked)
    case 'where': {
      // Not the step they are already looking at.
      const ideas = [0, 1, 2, 3].map((n) => suggest(title, n)[0]).filter((s, i, all) => s !== step && all.indexOf(s) === i)
      return ideas[asked % ideas.length]
    }
    case 'scared':
      return WRITING.test(plain(title)) ? ['Write the worst first line you can', 'Write it like a text to a friend'][asked % 2] : ['Do two messy minutes of it', 'Do it badly, on purpose'][asked % 2]
    case 'boring':
      return step
    case 'tired':
      return ['Drink some water, then just look at it', 'Do it sitting down, slowly'][asked % 2]
    case 'drift':
      return ['Close everything you don’t need for it', 'Put your phone in another room'][asked % 2]
    default:
      return step
  }
}
